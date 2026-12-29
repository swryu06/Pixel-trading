"""krbot 테스트 (네트워크 없음): python3 -m unittest discover -s tests -v  (krbot 폴더에서)"""
import datetime as dt
import json
import os
import sqlite3
import sys
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from bots import kr_bot as K  # noqa: E402
from core import toss_client as T  # noqa: E402
from core.db import DB  # noqa: E402
from tests._unlock import unlocked_for_test  # noqa: E402

CFG = K.load_cfg(os.path.join(ROOT, 'config', 'settings_kr.json'))


class FakeBase:
    """30일 일봉: 091160 1만원대, 229200 1만원대(마지막 날 20MA 위로), 069500 3만원대, 042700 30만원대(10만원 칸으로 1주 못 삼)."""

    def __init__(self):
        self.b = {}
        days = [(dt.date(2026, 11, 2) + dt.timedelta(days=i)) for i in range(60)]
        days = [d for d in days if d.weekday() < 5][:31]
        self.days = [d.isoformat() for d in days]
        for t, base in (('091160', 10000), ('229200', 10000), ('069500', 30000), ('042700', 300000)):
            rows = []
            for i, d in enumerate(self.days):
                c = base * (1 - 0.002 * i) if t == '229200' and i < 29 else base
                if t == '229200' and i == 29:
                    c = base * 1.05  # 어제 종가가 20MA 위로
                rows.append((d, c, c * 1.01, c * 0.99, c))
            self.b[t] = rows

    def daily(self, sym, before):
        return [r for r in self.b[sym] if r[0] < before]


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.db = DB(os.path.join(self.tmp, 'trades.db'))

    def tearDown(self):
        self.db.close()


class TestSchema(Base):
    def test_tables(self):
        names = {r[0] for r in self.db.c.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        self.assertTrue({'runs', 'sleeve_state', 'orders', 'trades', 'equity_daily', 'rebalances'} <= names)

    def test_settings(self):
        w = {s['ticker']: s['weight'] for s in CFG['sleeves']}
        self.assertEqual(w, {'091160': 0.35, '229200': 0.25, '069500': 0.15, '042700': 0.25})
        self.assertEqual(CFG['mode'], 'dry')


class TestReplay(Base):
    def run_day(self):
        base = FakeBase()
        day = base.days[-1]  # 마지막 날을 재생 (그날 봉은 일봉에 있음)
        bars = {t: base.b[t][-1] for t in base.b}
        # 091160 은 그날 돌파가 나오도록 고가를 올림
        d, o, h, l, c = bars['091160']; bars['091160'] = (d, o, o * 1.05, o * 0.99, o * 1.02)
        d, o, h, l, c = bars['042700']; bars['042700'] = (d, o, o * 1.05, o * 0.99, o * 1.02)
        feed = K.ReplayFeed(base, day, bars)
        t = [dt.datetime.combine(dt.date.fromisoformat(day), dt.time(8, 45), K.KST)]
        bot = K.KrBot(CFG, self.db, feed, K.PaperBroker(CFG['costs']), 'dry', lambda: t[0])
        bot.preopen()
        while t[0].time() < dt.time(15, 30):
            bot.tick(); t[0] += dt.timedelta(minutes=5)
        bot.close({k: bars[k][4] for k in bars})
        return bot

    def test_skip_insufficient_cash_is_recorded_not_error(self):
        self.run_day()
        r = self.db.c.execute("SELECT * FROM trades WHERE ticker='042700'").fetchall()
        self.assertEqual(len(r), 1)
        self.assertEqual(r[0]['event'], 'skip')
        self.assertEqual(r[0]['reason_tag'], 'skipped_insufficient_cash')
        self.assertGreater(r[0]['need_krw'], r[0]['cash_krw'])
        self.assertEqual(self.db.c.execute("SELECT COUNT(*) FROM orders WHERE ticker='042700'").fetchone()[0], 0)

    def test_breakout_buys_and_closes_1520(self):
        self.run_day()
        ev = [(r['event'], r['reason_tag']) for r in self.db.c.execute("SELECT * FROM trades WHERE ticker='091160' ORDER BY id")]
        self.assertEqual(ev, [('entry', 'breakout_entry'), ('exit', 'close_1520')])
        ex = self.db.c.execute("SELECT ts FROM trades WHERE ticker='091160' AND event='exit'").fetchone()[0]
        self.assertGreaterEqual(ex[11:16], '15:20')

    def test_swing_signal_next_day(self):
        bot = self.run_day()
        self.assertIsNone(bot.sleeves['229200']['pending'])  # 어제 신호는 오늘 시가에 썼음
        r = self.db.c.execute("SELECT event, reason_tag FROM trades WHERE ticker='229200'").fetchall()
        self.assertEqual([tuple(x) for x in r], [('entry', 'ma20_cross_up')])

    def test_equity_and_state_saved(self):
        self.run_day()
        tot = self.db.c.execute("SELECT equity_krw FROM equity_daily WHERE ticker='*'").fetchone()[0]
        self.assertAlmostEqual(tot, 500000, delta=20000)
        self.assertEqual(len(self.db.load_sleeves('dry')), 4)

    def test_rebalance_once_per_month(self):
        self.run_day()
        self.assertEqual(self.db.c.execute('SELECT COUNT(*) FROM rebalances').fetchone()[0], 1)


class TestClientSafety(unittest.TestCase):
    def test_dry_client_cannot_order(self):
        c = T.TossClient({'k1': 'a' * 10, 'k2': 'b' * 10}, allow_orders=False, opener=self.fail_open)
        with self.assertRaises(T.TossError) as e:
            c.place_order('091160', 'BUY', 1, 'KRW', 'x')
        self.assertEqual(e.exception.code, 'orders-locked')  # 잠금이 먼저
        with unlocked_for_test():
            with self.assertRaises(T.TossError) as e:
                c.place_order('091160', 'BUY', 1, 'KRW', 'x')
            self.assertEqual(e.exception.code, 'orders-off')

    @unlocked_for_test()
    def test_currency_split(self):
        self.assertEqual(T.currency_of('091160'), 'KRW')
        self.assertEqual(T.currency_of('SPXL'), 'USD')
        c = T.TossClient({'k1': 'a' * 10, 'k2': 'b' * 10}, allow_orders=True, opener=self.fail_open)
        with self.assertRaises(T.TossError) as e:
            c.place_order('091160', 'BUY', 1, 'USD', 'x')
        self.assertEqual(e.exception.code, 'currency-mismatch')

    def test_repr_hides_keys(self):
        c = T.TossClient({'k1': 'SECRETKEY1', 'k2': 'SECRETKEY2'})
        self.assertNotIn('SECRET', repr(c))

    def test_no_withdraw_or_fx_methods(self):
        names = ' '.join(dir(T.TossClient)).lower()
        for bad in ('withdraw', 'transfer', 'exchange', 'fx'):
            self.assertNotIn(bad, names)

    def test_key_file_permission(self):
        d = tempfile.mkdtemp(); p = os.path.join(d, 's.json')
        json.dump({'krbotToss': {'k1': 'x' * 10, 'k2': 'y' * 10}, 'toss': {'k1': 'r' * 10, 'k2': 'r' * 10}}, open(p, 'w'))
        os.chmod(p, 0o644)
        with self.assertRaises(PermissionError):
            T.load_keys(path=p)
        os.chmod(p, 0o600)
        self.assertEqual(T.load_keys(path=p)['k1'], 'x' * 10)
        json.dump({'toss': {'k1': 'r' * 10, 'k2': 'r' * 10}}, open(p, 'w'))
        self.assertIsNone(T.load_keys(path=p))  # 러너 키는 명시할 때만
        self.assertEqual(T.load_keys(True, path=p)['k1'], 'r' * 10)

    @staticmethod
    def fail_open(*a, **k):
        raise AssertionError('네트워크 호출 금지')


class TestLiveGuard(unittest.TestCase):
    def test_live_flag_always_refused(self):
        d = tempfile.mkdtemp()
        self.assertEqual(K.main(['--live', '--db', os.path.join(d, 't.db')]), 2)


if __name__ == '__main__':
    unittest.main()
