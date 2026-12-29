"""us_bot (유진 미국 주문 실행) 시험: python3 -m unittest tests.test_us_bot  (krbot/ 에서)"""
import datetime as dt
import json
import os
import sys
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from bots.us_bot import UsExecutor, frac_window, us_dst, regular_open, main  # noqa: E402
from core.toss_client import TossClient, TossError  # noqa: E402
from tests._unlock import unlocked_for_test  # noqa: E402

CFG = json.load(open(os.path.join(ROOT, 'config', 'settings_us.json'), encoding='utf-8'))


def K(s):
    return dt.datetime.fromisoformat(s + ':00+09:00').timestamp()


IN, OUT = K('2026-12-30T00:30'), K('2026-12-29T15:00')


class Fake:
    """가짜 토스: 부른 것을 적음."""
    allow_orders = True
    _k = None

    def __init__(self, err_amount=None, status='FILLED'):
        self.calls, self.err_amount, self.status = [], err_amount, status

    def place_order_amount(self, symbol, side, usd, cid):
        self.calls.append(('amount', symbol, side, round(usd, 2), cid))
        if self.err_amount:
            raise self.err_amount
        return 'o1'

    def place_order_us_qty(self, symbol, side, qty, cid):
        self.calls.append(('qty', symbol, side, qty, cid)); return 'o2'

    def order_f(self, oid):
        last = self.calls[-1]
        if last[0] == 'amount':
            return {'status': self.status, 'filled_qty': last[3] / 200, 'avg_px': 200.0, 'filled_usd': last[3]}
        return {'status': self.status, 'filled_qty': float(last[3]), 'avg_px': 200.0, 'filled_usd': last[3] * 200.0}


def ex(now, client=None, live=False, cfg=None, notes=None):
    clock = [now]
    e = UsExecutor(cfg or CFG, ':memory:', client=client, live=live, notify=(notes.append if notes is not None else (lambda t: None)), now=lambda: clock[0])
    e.clock = clock
    return e


class T(unittest.TestCase):
    def test_window_kst(self):
        self.assertFalse(us_dst(IN))
        self.assertFalse(frac_window(K('2026-12-29T23:29'))[2]); self.assertTrue(frac_window(K('2026-12-29T23:30'))[2])
        self.assertTrue(frac_window(K('2026-12-30T04:59'))[2]); self.assertFalse(frac_window(K('2026-12-30T05:00'))[2])
        self.assertTrue(regular_open(K('2026-12-30T05:30'))); self.assertFalse(regular_open(K('2026-12-30T06:00')))
        self.assertTrue(us_dst(K('2026-07-01T23:00')))
        self.assertTrue(frac_window(K('2026-07-01T22:30'))[2]); self.assertFalse(frac_window(K('2026-07-02T04:00'))[2])
        self.assertFalse(frac_window(K('2026-12-27T00:30'))[2])  # 뉴욕 토요일
        half = {'date': '2026-12-24', 'regularMarket': {'startTime': '2026-12-24T23:30:00+09:00', 'endTime': '2026-12-25T03:00:00+09:00'}}
        self.assertTrue(frac_window(K('2026-12-25T01:59'), half)[2]); self.assertFalse(frac_window(K('2026-12-25T02:00'), half)[2])
        self.assertFalse(frac_window(IN, {'date': '2026-12-25', 'regularMarket': None})[2])  # 휴장

    def test_dry_amount_buy_sell(self):
        e = ex(IN)
        r = e.submit('AAPL', 'BUY', 5, 200)
        self.assertEqual((r['status'], r['kind']), ('filled', 'amount'))
        self.assertTrue(0.024 < r['qty'] < 0.025)  # 소수 주
        self.assertTrue(r['cid'].startswith('yj-'))
        r2 = e.submit('AAPL', 'SELL', 2, 200)
        self.assertEqual((r2['status'], r2['kind']), ('filled', 'amount'))
        r3 = e.submit('AAPL', 'SELL', 100, 200)  # 남은 것보다 큼 → 전량 (소수 수량 매도)
        self.assertEqual(r3['kind'], 'fraction_sell'); self.assertEqual(e.pos('AAPL')[0], 0.0)

    def test_outside_hours_waits_then_sends(self):
        notes = []
        e = ex(OUT, notes=notes)
        r = e.submit('AAPL', 'BUY', 5, 200)
        self.assertEqual(r['status'], 'waiting'); self.assertEqual(len(e.waiting()), 1)
        self.assertTrue(any('대기' in n and '23:30' in n for n in notes))
        self.assertEqual(e.tick(), []); self.assertEqual(len(notes), 1)  # 다시 알리지 않음
        e.clock[0] = IN
        out = e.tick()
        self.assertEqual([x['status'] for x in out], ['filled']); self.assertEqual(e.waiting(), [])
        self.assertEqual(e.tick(), [])  # 두 번 안 보냄

    def test_queue_expires(self):
        notes = []
        e = ex(OUT, notes=notes); e.submit('AAPL', 'BUY', 5, 200)
        e.clock[0] = OUT + 31 * 3600
        self.assertEqual(e.tick(), []); self.assertEqual(e.waiting(), []); self.assertTrue(any('버림' in n for n in notes))

    def test_rejects(self):
        e = ex(IN)
        for sym, side, usd, px, word in [('005930', 'BUY', 5, 70000, '국내'), ('VOO', 'BUY', 5, 500, '주식팀'), ('TQQQ', 'BUY', 5, 80, '주식팀'),
                                         ('AAPL', 'BUY', 500, 200, '한도'), ('AAPL', 'BUY', 0.5, 200, '최소'), ('AAPL', 'HOLD', 5, 200, 'side'),
                                         ('AAPL', 'BUY', float('nan'), 200, '금액'), ('AAPL', 'BUY', 5, 0, '가격'), ('AAPL', 'SELL', 5, 200, '보유 없음')]:
            r = e.submit(sym, side, usd, px)
            self.assertEqual(r['status'], 'rejected', (sym, side)); self.assertIn(word, r['note'])

    def test_daily_cap(self):
        cfg = dict(CFG, limits=dict(CFG['limits'], max_orders_per_day=2))
        e = ex(IN, cfg=cfg)
        self.assertEqual([e.submit('AAPL', 'BUY', 5, 200)['status'] for _ in range(3)], ['filled', 'filled', 'rejected'])

    def test_integer_fallback_config(self):
        notes = []
        e = ex(IN, cfg=dict(CFG, fractional=False), notes=notes)
        r = e.submit('AAPL', 'BUY', 90, 40)
        self.assertEqual((r['kind'], r['qty'], r['status']), ('integer', 2, 'filled')); self.assertIn('잔돈', r['note'])
        r2 = e.submit('MSFT', 'BUY', 50, 400)  # 1주 못 삼 → 건너뜀 · 현금 유지
        self.assertEqual(r2['status'], 'skipped'); self.assertIn('skipped_insufficient_cash', r2['note']); self.assertEqual(e.pos('MSFT')[0], 0.0)

    @unlocked_for_test()
    def test_live_amount_order(self):
        f = Fake(); e = ex(IN, client=f, live=True)
        self.assertTrue(e.live)
        r = e.submit('AAPL', 'BUY', 5.129, 200)
        self.assertEqual(r['status'], 'filled')
        self.assertEqual(f.calls[0][:4], ('amount', 'AAPL', 'BUY', 5.13)); self.assertTrue(f.calls[0][4].startswith('yj-'))
        self.assertAlmostEqual(e.pos('AAPL')[0], 5.13 / 200)

    @unlocked_for_test()
    def test_live_unsupported_switches_to_integer(self):
        notes = []
        f = Fake(err_amount=TossError(422, 'order-type-not-allowed', ''))
        e = ex(IN, client=f, live=True, notes=notes)
        r = e.submit('AAPL', 'BUY', 90, 40)
        self.assertEqual((r['kind'], r['qty']), ('integer', 2)); self.assertEqual([c[0] for c in f.calls], ['amount', 'qty'])
        self.assertFalse(e.fractional); self.assertTrue(any('정수 주로 전환' in n for n in notes))
        e.submit('AAPL', 'BUY', 90, 40)
        self.assertEqual([c[0] for c in f.calls], ['amount', 'qty', 'qty'])  # 다시 금액 주문 안 두드림

    @unlocked_for_test()
    def test_live_outside_hours_error_waits(self):
        f = Fake(err_amount=TossError(422, 'amount-order-outside-regular-hours', ''))
        e = ex(IN, client=f, live=True)
        r = e.submit('AAPL', 'BUY', 5, 200)
        self.assertEqual(r['status'], 'waiting'); self.assertEqual(len(e.waiting()), 1); self.assertTrue(e.fractional)

    @unlocked_for_test()
    def test_live_other_error_alerts_no_retry(self):
        notes = []
        f = Fake(err_amount=TossError(422, 'insufficient-buying-power', ''))
        e = ex(IN, client=f, live=True, notes=notes)
        r = e.submit('AAPL', 'BUY', 5, 200)
        self.assertEqual(r['status'], 'rejected'); self.assertEqual(len(f.calls), 1); self.assertTrue(any('🚨' in n for n in notes))

    def test_no_live_without_gate(self):
        e = UsExecutor(CFG, ':memory:', client=None, live=True)
        self.assertFalse(e.live)
        self.assertEqual(CFG['mode'], 'dry')
        self.assertEqual(main(['--live', '--buy', 'AAPL', '--usd', '5', '--px', '200', '--db', ':memory:']), 2)

    @unlocked_for_test()
    def test_client_bodies_match_spec(self):
        sent = []
        c = TossClient({'k1': 'a', 'k2': 'b'}, allow_orders=True)
        c._call = lambda method, path, **kw: (sent.append((method, path, kw.get('body'))) or {'result': {'orderId': 'x'}})
        c.place_order_amount('AAPL', 'BUY', 100.509, 'yj-1')
        c.place_order_us_qty('AAPL', 'SELL', 0.5, 'yj-2')
        c.place_order_us_qty('AAPL', 'BUY', 3, 'yj-3')
        self.assertEqual(sent[0], ('POST', '/api/v1/orders', {'clientOrderId': 'yj-1', 'symbol': 'AAPL', 'side': 'BUY', 'orderType': 'MARKET', 'orderAmount': '100.50'}))
        self.assertEqual(sent[1][2]['quantity'], '0.5'); self.assertEqual(sent[2][2]['quantity'], '3')
        self.assertNotIn('price', sent[0][2]); self.assertNotIn('quantity', sent[0][2])
        with self.assertRaises(ValueError):
            c.place_order_us_qty('AAPL', 'BUY', 0.5, 'yj-4')  # 소수 수량 매수 금지
        with self.assertRaises(TossError):
            c.place_order_amount('005930', 'BUY', 5, 'yj-5')  # 국내는 금액 주문 없음
        with self.assertRaises(TossError):
            TossClient({'k1': 'a', 'k2': 'b'}).place_order_amount('AAPL', 'BUY', 5, 'yj-6')  # dry 클라이언트


if __name__ == '__main__':
    unittest.main()
