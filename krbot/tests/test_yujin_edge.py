"""유진 주문 실행기 경계값 + 월 리밸런싱 경계값 (네트워크 없음)."""
import copy
import json
import os
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from bots import kr_bot as K, us_bot as U  # noqa: E402
from core.db import DB  # noqa: E402
from core.safety import SafeMode  # noqa: E402
from core.toss_client import TossError  # noqa: E402
from tests._unlock import unlocked_for_test  # noqa: E402
from tests.test_us_bot import CFG, IN, Fake, K as T_  # noqa: E402


def ex(now=IN, cfg=None, notes=None, **k):
    clock = [now]
    e = U.UsExecutor(cfg or CFG, notify=(notes if notes is not None else []).append, now=lambda: clock[0], **k)
    e.clock = clock
    return e


INT = dict(CFG, fractional=False)


class Money(unittest.TestCase):
    def test_min_order_boundary(self):
        e = ex()
        self.assertEqual([e.submit('AAPL', 'BUY', u, 200)['status'] for u in (0.99, 0.999, 1, 1.0, 100, 100.01, True)],
                         ['rejected', 'rejected', 'filled', 'filled', 'filled', 'rejected', 'rejected'])

    def test_cents_are_floored_like_toss(self):
        self.assertEqual(ex().submit('AAPL', 'BUY', 5.129, 200)['usd'], 5.12)

    def test_dust_can_always_be_closed_but_not_partly(self):
        e = ex(); e.submit('AAPL', 'BUY', 1, 200)
        self.assertEqual(e.submit('AAPL', 'SELL', 0.3, 150)['status'], 'rejected')
        self.assertEqual(e.submit('AAPL', 'SELL', 0.75, 150)['status'], 'filled')  # 남은 것 전부 = $0.75
        self.assertEqual(e.pos('AAPL'), (0.0, 0.0))

    def test_cash_short_is_skip_not_error(self):
        d = DB(':memory:'); e = ex(cfg=dict(CFG, paper_cash_usd=100), logdb=d)
        self.assertEqual(e.submit('AAPL', 'BUY', 100, 200)['status'], 'filled')  # 딱 맞는 돈
        self.assertAlmostEqual(e.cash(), 0.0)
        r = e.submit('MSFT', 'BUY', 1, 200)
        self.assertEqual(r['status'], 'skipped'); self.assertIn(U.SKIP_CASH, r['note']); self.assertEqual(e.pos('MSFT')[0], 0.0)
        self.assertEqual(d.c.execute("SELECT event, reason_tag FROM trade_log WHERE symbol='MSFT'").fetchone()[:], ('skip', U.SKIP_CASH))
        e.submit('AAPL', 'SELL', 100, 200)
        self.assertTrue(99 < e.cash() < 100)  # 판 돈이 돌아옴 (비용 뺌)

    def test_cash_never_negative_in_integer_mode(self):
        c = dict(INT, paper_cash_usd=100); px = 100 / 2 / 1.0005  # 수수료를 빼먹으면 2주로 100달러를 넘김
        e = ex(cfg=c); r = e.submit('AAPL', 'BUY', 100, px)
        self.assertEqual(r['qty'], 1); self.assertGreaterEqual(e.cash(), 0)

    @unlocked_for_test()
    def test_live_balance_short_or_unreadable_never_orders(self):
        for f_cash, st in ((lambda: 4.99, 'skipped'), (self._boom, 'rejected')):
            f = Fake(); f.usd_cash = f_cash
            e = ex(client=f, live=True)
            self.assertEqual(e.submit('AAPL', 'BUY', 5, 200)['status'], st); self.assertEqual(f.calls, [])

    @staticmethod
    def _boom():
        raise TossError(500, 'x', '')


class Fraction(unittest.TestCase):
    def test_partial_sell_quantity_has_no_double_fee(self):
        e = ex(); e._apply('AAPL', 'BUY', 1.0, 100)
        self.assertAlmostEqual(e.submit('AAPL', 'SELL', 50, 100)['qty'], 50 / (100 * 0.9995), places=5)

    def test_integer_sell_never_more_than_asked(self):
        e = ex(cfg=INT); e._apply('AAPL', 'BUY', 2.0, 80)
        self.assertEqual(e.submit('AAPL', 'SELL', 24, 40)['status'], 'skipped'); self.assertEqual(e.pos('AAPL')[0], 2.0)
        self.assertEqual(e.submit('AAPL', 'SELL', 40, 40)['qty'], 1)

    def test_integer_mode_can_still_close_fraction(self):
        e = ex(cfg=INT); e._apply('AAPL', 'BUY', 2.5, 100)
        self.assertEqual(e.submit('AAPL', 'SELL', 100, 40)['qty'], 2.5); self.assertEqual(e.pos('AAPL')[0], 0.0)

    @unlocked_for_test()
    def test_refusal_scope(self):
        for code, whole, sym in (('order-type-not-allowed', False, set()), ('market-not-supported-for-stock', True, {'AAPL'}), ('invalid-request', True, set())):
            e = ex(client=Fake(err_amount=TossError(422, code, '')), live=True)
            e.submit('AAPL', 'BUY', 50, 200)
            self.assertEqual((e.fractional, e.int_syms), (whole, sym), code)


class Queue(unittest.TestCase):
    @unlocked_for_test()
    def test_refused_hours_does_not_multiply_queue(self):
        f = Fake(err_amount=TossError(422, 'amount-order-outside-regular-hours', '')); e = ex(client=f, live=True)
        e.submit('AAPL', 'BUY', 5, 200)
        for _ in range(4):
            e.tick()
        self.assertEqual(len(e.waiting()), 1)
        f.err_amount = None
        self.assertEqual(len(e.tick()), 1); self.assertEqual(e.waiting(), [])

    def test_weekend_order_survives_to_monday(self):
        notes = []; e = ex(T_('2026-12-19T06:30'), notes=notes)  # 토요일 아침
        e.submit('AAPL', 'BUY', 5, 200)
        self.assertIn('12-21 23:30', notes[0])
        e.clock[0] = T_('2026-12-21T23:31')
        self.assertEqual([r['status'] for r in e.tick()], ['filled'])

    def test_fresh_price_and_fallback(self):
        for q, px in ((lambda s: 250.0, 250.0), (lambda s: 1 / 0, 200), (lambda s: None, 200)):
            e = ex(T_('2026-12-29T15:00'), quote=q); e.submit('AAPL', 'BUY', 5, 200); e.clock[0] = IN
            self.assertAlmostEqual(e.tick()[0]['px'], px * 1.0005)

    def test_crash_while_sending_does_not_resend(self):
        e = ex(T_('2026-12-29T15:00')); e.submit('AAPL', 'BUY', 5, 200); e.clock[0] = IN
        good, e.submit = e.submit, lambda *a, **k: 1 / 0
        with self.assertRaises(ZeroDivisionError):
            e.tick()
        e.submit = good
        self.assertEqual(e.tick(), [])


class Unsure(unittest.TestCase):
    @unlocked_for_test()
    def test_no_answer_is_unknown_and_blocks_rebuy(self):
        notes = []; f = Fake(err_amount=TossError(0, 'network', '')); e = ex(client=f, live=True, notes=notes)
        self.assertEqual(e.submit('AAPL', 'BUY', 5, 200)['status'], 'unknown')
        f.err_amount = None
        self.assertEqual(e.submit('AAPL', 'BUY', 5, 200)['status'], 'rejected'); self.assertEqual(len(f.calls), 1)
        self.assertEqual(e.submit('MSFT', 'BUY', 5, 200)['status'], 'filled'); self.assertTrue(any('토스 앱' in n for n in notes))

    @unlocked_for_test()
    def test_late_fill_is_booked_once(self):
        f = Fake(status='PARTIAL_FILLED'); steps = [(0.01, 2.0, 'PARTIAL_FILLED'), (0.01, 2.0, 'PARTIAL_FILLED'), (0.025, 5.0, 'FILLED'), (0.025, 5.0, 'FILLED')]
        f.order_f = lambda oid: dict(zip(('filled_qty', 'filled_usd', 'status'), steps.pop(0)), avg_px=200.0)
        c = dict(CFG, limits=dict(CFG['limits'], order_fill_timeout_sec=0)); e = ex(client=f, live=True, cfg=c)
        self.assertEqual(e.submit('AAPL', 'BUY', 5, 200)['status'], 'pending')
        for _ in range(3):
            e.tick()
        self.assertAlmostEqual(e.pos('AAPL')[0], 0.025); self.assertAlmostEqual(e.pos('AAPL')[1], 5.0)

    @unlocked_for_test()
    def test_cancel_after_partial_is_partial(self):
        e = ex(client=Fake(status='CANCELED'), live=True)
        self.assertEqual(e.submit('AAPL', 'BUY', 5, 200)['status'], 'partial'); self.assertGreater(e.pos('AAPL')[0], 0)


class Limits(unittest.TestCase):
    def test_daily_limit_never_blocks_sell(self):
        c = dict(CFG, limits=dict(CFG['limits'], max_orders_per_day=1)); e = ex(cfg=c); e.submit('AAPL', 'BUY', 5, 200)
        self.assertEqual(e.submit('AAPL', 'BUY', 5, 200)['status'], 'rejected'); self.assertEqual(e.submit('AAPL', 'SELL', 5, 200)['status'], 'filled')

    def test_limit_counts_one_us_session(self):
        c = dict(CFG, limits=dict(CFG['limits'], max_orders_per_day=1)); e = ex(T_('2026-12-29T23:40'), cfg=c); e.submit('AAPL', 'BUY', 5, 200)
        e.clock[0] = T_('2026-12-30T00:10')  # 한국 자정이 지나도 같은 미국 장
        self.assertEqual(e.submit('AAPL', 'BUY', 5, 200)['status'], 'rejected')
        e.clock[0] = T_('2026-12-30T23:40')
        self.assertEqual(e.submit('AAPL', 'BUY', 5, 200)['status'], 'filled')

    def test_trade_log_same_shape_as_team(self):
        d = DB(':memory:'); e = ex(logdb=d, safe=SafeMode(d, U.BOT)); e.submit('AAPL', 'BUY', 10, 200); e.submit('AAPL', 'SELL', 100, 220)
        a, b = [dict(r) for r in d.c.execute('SELECT * FROM trade_log ORDER BY id')]
        self.assertEqual((a['market'], a['bot'], a['currency'], a['event'], a['mode']), ('us', 'yujin_us', 'USD', 'entry', 'dry'))
        self.assertTrue(b['pnl'] > 0 and 9 < b['pnl_pct'] < 10 and b['slippage_pct'] < 0 and b['fee'] > 0)
        self.assertTrue(b['client_order_id'].startswith('yj-'))


class Rebalance(unittest.TestCase):
    """주식이 없는 칸끼리만 비중대로 다시 나눔."""
    def bot(self, **cash_qty):
        cfg = copy.deepcopy(K.load_cfg(os.path.join(ROOT, 'config', 'settings_kr.json')))
        b = K.KrBot(cfg, DB(':memory:'), None, K.PaperBroker(cfg['costs']), 'dry', lambda: K.dt.datetime(2027, 1, 4, 8, 45, tzinfo=K.KST))
        b.day = '2027-01-04'
        for t, (c, q) in cash_qty.items():
            b.sleeves[t[1:]].update(cash_krw=c, qty=q)
        return b, {t: s for t, s in b.sleeves.items()}

    def test_held_sleeves_untouched_and_money_conserved(self):
        b, S = self.bot(_091160=(1, 0), _229200=(7777, 3), _069500=(300000, 0), _042700=(99, 0))
        b.rebalance()
        self.assertEqual((S['229200']['cash_krw'], S['229200']['qty']), (7777, 3))
        self.assertAlmostEqual(sum(s['cash_krw'] for s in S.values()), 307877)
        self.assertAlmostEqual(S['091160']['cash_krw'], 300100 * .35 / .75); self.assertAlmostEqual(S['069500']['cash_krw'], 300100 * .15 / .75)

    def test_one_flat_keeps_its_cash(self):
        b, S = self.bot(_091160=(5, 1), _229200=(6, 1), _069500=(12345, 0), _042700=(7, 1))
        b.rebalance(); self.assertEqual([s['cash_krw'] for s in S.values()], [5, 6, 12345, 7])

    def test_all_held_does_nothing(self):
        b, S = self.bot(_091160=(5, 1), _229200=(6, 1), _069500=(8, 1), _042700=(7, 1))
        b.rebalance(); self.assertEqual([s['cash_krw'] for s in S.values()], [5, 6, 8, 7])

    def test_zero_cash_and_once_a_month(self):
        b, S = self.bot(_091160=(0, 0), _229200=(0, 0), _069500=(0, 0), _042700=(0, 0))
        b.rebalance(); self.assertEqual(sum(s['cash_krw'] for s in S.values()), 0)
        S['091160']['cash_krw'] = 1000; b.rebalance(); self.assertEqual(S['091160']['cash_krw'], 1000)


if __name__ == '__main__':
    unittest.main()
