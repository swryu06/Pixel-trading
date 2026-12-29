"""통합 로그·안전 모드·알림 시험: python3 -m unittest tests.test_core_safety  (krbot/ 에서)"""
import inspect
import io
import json
import os
import sys
import tempfile
import unittest
from contextlib import redirect_stdout

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from core.db import DB  # noqa: E402
from core.safety import SafeMode, is_fault  # noqa: E402
from core import notify, toss_client  # noqa: E402
from core.toss_client import TossClient, TossError  # noqa: E402
from bots.us_bot import UsExecutor  # noqa: E402
from tests.test_us_bot import Fake, IN, CFG  # noqa: E402
from tests._unlock import unlocked_for_test  # noqa: E402


def db():
    return DB(os.path.join(tempfile.mkdtemp(), 't.db'))


class T(unittest.TestCase):
    def test_trade_log_columns_and_slippage(self):
        d = db()
        cols = [r[1] for r in d.c.execute('PRAGMA table_info(trade_log)')]
        for c in ('market', 'signal_px', 'fill_px', 'slippage_pct', 'fee', 'mfe_pct', 'mae_pct', 'reason_tag', 'is_above_20ma'):
            self.assertIn(c, cols)
        d.log_trade(ts='2026-12-30T09:05:00+09:00', trade_date='2026-12-30', market='kr', bot='kr_bot', mode='dry', symbol='091160', currency='KRW',
                    side='BUY', event='entry', strategy='breakout', reason_tag='breakout_entry', qty=2, signal_px=80000, fill_px=80040, fee=24, is_above_20ma=True)
        d.log_trade(ts='x', trade_date='2026-12-30', market='us', bot='us_bot', mode='dry', symbol='SPXL', currency='USD', event='skip', reason_tag='skipped_insufficient_cash')
        d.log_trade(ts='x', trade_date='2026-12-30', market='crypto', bot='crypto', mode='live', symbol='BTC', currency='KRW', event='exit', reason_tag='stop_loss', mfe_pct=1.2, mae_pct=-0.8)
        r = d.c.execute("SELECT slippage_pct, is_above_20ma FROM trade_log WHERE market='kr'").fetchone()
        self.assertAlmostEqual(r[0], 0.05); self.assertEqual(r[1], 1)
        with self.assertRaises(Exception):
            d.log_trade(ts='x', trade_date='x', market='fx', bot='b', mode='dry', symbol='X', currency='KRW', event='entry', reason_tag='r')
        with self.assertRaises(Exception):  # 통화는 KRW/USD 만
            d.log_trade(ts='x', trade_date='x', market='us', bot='b', mode='dry', symbol='X', currency='EUR', event='entry', reason_tag='r')

    def test_safe_mode_three_in_a_row_per_bot(self):
        d, notes = db(), []
        kr, us = SafeMode(d, 'kr_bot', notes.append), SafeMode(d, 'us_bot', notes.append)
        e = TossError(403, 'forbidden', '')
        self.assertFalse(kr.error(e)); self.assertFalse(kr.error(e)); self.assertTrue(kr.can_buy())
        self.assertTrue(kr.error(e))
        self.assertFalse(kr.can_buy()); self.assertTrue(us.can_buy())  # 그 봇만
        self.assertEqual(len(notes), 1); self.assertIn('kr_bot', notes[0]); self.assertIn('허용 IP', notes[0])
        kr.error(e); self.assertEqual(len(notes), 1)  # 알림은 1번
        kr.ok(); self.assertFalse(kr.can_buy())  # 성공해도 사람이 풀 때까지 정지
        self.assertFalse(SafeMode(d, 'kr_bot').can_buy())  # 다시 켜도 이어짐
        kr.reset(); self.assertTrue(kr.can_buy())

    def test_success_resets_streak_and_rejections_do_not_count(self):
        d = db(); s = SafeMode(d, 'us_bot')
        e = TossError(500, 'internal-error', '')
        s.error(e); s.error(e); s.ok(); s.error(e); s.error(e)
        self.assertTrue(s.can_buy())  # 연속이 아님
        for code in ('insufficient-buying-power', 'amount-order-outside-regular-hours', 'order-hours-closed'):
            for _ in range(5):
                s.error(TossError(422, code, ''))
        self.assertTrue(s.can_buy())
        self.assertTrue(is_fault(TossError(0, 'network', ''))); self.assertTrue(is_fault(TossError(401, '', ''))); self.assertTrue(is_fault(TossError(429, '', '')))

    @unlocked_for_test()
    def test_us_bot_buy_halts_sell_continues(self):
        d, notes = db(), []
        safe = SafeMode(d, 'us_bot', notes.append)
        f = Fake()
        e = UsExecutor(CFG, ':memory:', client=f, live=True, notify=notes.append, now=lambda: IN, safe=safe)
        self.assertEqual(e.submit('AAPL', 'BUY', 5, 200)['status'], 'filled')
        f.err_amount = TossError(403, 'forbidden', '')
        for _ in range(3):
            self.assertEqual(e.submit('AAPL', 'BUY', 5, 200)['status'], 'rejected')
        n = len(f.calls)
        r = e.submit('AAPL', 'BUY', 5, 200)
        self.assertIn('안전 모드', r['note']); self.assertEqual(len(f.calls), n)  # 토스를 더 안 두드림
        self.assertTrue(any('안전 모드' in x for x in notes))
        f.err_amount = None
        self.assertEqual(e.submit('AAPL', 'SELL', 2, 200)['status'], 'filled')  # 매도는 계속

    def test_notify_no_token_logs_and_never_leaks(self):
        buf = io.StringIO()
        with redirect_stdout(buf):
            self.assertEqual(notify.send('hi', env={}), 'log')
        self.assertIn('hi', buf.getvalue())
        seen = {}

        class R:
            def __enter__(s): return s
            def __exit__(s, *a): return False
            def read(s): return b'{"ok":true}'

        def op(req, timeout=0):
            seen['url'], seen['data'] = req.full_url, req.data.decode(); return R()
        self.assertEqual(notify.send('hello', opener=op, env={'KRBOT_TG_TOKEN': 'SECRET', 'KRBOT_TG_CHAT': '1'}), 'sent')
        self.assertIn('text=hello', seen['data'])

        def boom(req, timeout=0):
            raise OSError('https://api.telegram.org/botSECRET/x')
        buf = io.StringIO()
        with redirect_stdout(buf):
            self.assertEqual(notify.send('x', opener=boom, env={'KRBOT_TG_TOKEN': 'SECRET', 'KRBOT_TG_CHAT': '1'}), 'fail')
        self.assertNotIn('SECRET', buf.getvalue())

    @unlocked_for_test()
    def test_client_has_no_fx_or_withdraw_and_splits_currency(self):
        src = inspect.getsource(toss_client).lower()
        for bad in ('exchange-rate', 'withdraw', 'transfer', '/fx', 'deposit'):
            self.assertNotIn(bad, src)
        c = TossClient({'k1': 'a', 'k2': 'b'}, allow_orders=True)
        with self.assertRaises(TossError):
            c.place_order('AAPL', 'BUY', 1, 'KRW', 'x')  # 미국 종목을 원화로 → 거부
        with self.assertRaises(TossError):
            c.place_order('005930', 'BUY', 1, 'USD', 'x')
        with self.assertRaises(ValueError):
            c.place_order('005930', 'BUY', 0.5, 'KRW', 'x')  # 국내는 정수 주만
        asked = []
        c._call = lambda m, p, **kw: (asked.append(kw.get('query')) or {'result': {'cashBuyingPower': '1'}})
        c.krw_cash(); c.usd_cash()
        self.assertEqual(asked, [{'currency': 'KRW'}, {'currency': 'USD'}])

    def test_settings_kr_matches_spec(self):
        j = json.load(open(os.path.join(ROOT, 'config', 'settings_kr.json'), encoding='utf-8'))
        self.assertEqual((j['mode'], j['seed_krw'], j['currency']), ('dry', 500000, 'KRW'))
        s = {x['ticker']: x for x in j['sleeves']}
        self.assertEqual([s[t]['weight'] for t in ('091160', '229200', '069500', '042700')], [0.35, 0.25, 0.15, 0.25])
        self.assertEqual((s['091160']['strategy']['k'], s['042700']['strategy']['k']), (0.6, 0.5))
        self.assertEqual((s['229200']['strategy']['take_profit_pct'], s['229200']['strategy']['stop_loss_pct']), (10.0, 5.0))
        self.assertEqual((s['069500']['strategy']['take_profit_pct'], s['069500']['strategy']['stop_loss_pct']), (7.0, 3.5))
        self.assertEqual([s[t]['sell_tax_pct'] for t in ('091160', '229200', '069500', '042700')], [0.0, 0.0, 0.0, 0.2])
        self.assertFalse(s['091160']['strategy']['ma20_filter']); self.assertEqual(s['042700']['strategy']['exit_time'], '15:20')


if __name__ == '__main__':
    unittest.main()
