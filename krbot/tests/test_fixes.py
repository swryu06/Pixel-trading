"""🔧 2026-12-29 검사에서 찾은 21가지 고침 (네트워크 없음)."""
import datetime as dt
import io
import json
import os
import sqlite3
import sys
import tempfile
import subprocess
import unittest
import urllib.error
from contextlib import redirect_stdout
from unittest import mock

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from analyzer import app_import as A, jobs as J, notifier as N, param_advisor as P  # noqa: E402
from bots import kr_bot as K, us_bot as U  # noqa: E402
from core import notify, toss_client as T  # noqa: E402
from core.db import DB  # noqa: E402
from tests.test_kr_bot import CFG, FakeBase  # noqa: E402

KST = dt.timezone(dt.timedelta(hours=9))


class Feed:
    def __init__(self, base, px, opens=None):
        self.base, self.px, self.o, self.err, self.derr = base, dict(px), opens or {}, set(), set()

    def daily(self, s, before):
        if s in self.derr:
            raise OSError('daily')
        return self.base.daily(s, before)

    def price(self, s, now):
        if s in self.err or '*' in self.err:
            raise OSError('px')
        return self.px[s]

    def open_px(self, s, day):
        return self.o.get(s)


class Kr(unittest.TestCase):
    def setUp(self):
        self.out = redirect_stdout(io.StringIO()); self.out.__enter__()
        self.db = DB(':memory:'); self.base = FakeBase(); self.notes = []
        self.t = [dt.datetime(2026, 12, 14, 8, 45, tzinfo=K.KST)]
        self.f = Feed(self.base, {'091160': 10000, '229200': 10000, '069500': 30000})

    def tearDown(self):
        self.out.__exit__(None, None, None)

    def bot(self):
        return K.KrBot(CFG, self.db, self.f, K.PaperBroker(CFG['costs']), 'dry', lambda: self.t[0], notify=self.notes.append)

    def go(self, b, h, m, **px):
        self.t[0] = self.t[0].replace(hour=h, minute=m, second=0)
        self.f.px.update({k[1:]: v for k, v in px.items()}); b.tick()

    def test_one_bad_tick_counts_once_and_dead_symbol_is_told(self):
        b = self.bot(); b.preopen(); self.f.err = {'*'}
        self.go(b, 9, 1); self.assertEqual(b.safe.state()['errors'], 1); self.assertTrue(b.safe.can_buy())
        for m in (2, 3):
            self.go(b, 9, m)
        self.assertFalse(b.safe.can_buy()); self.assertEqual(len(self.notes), 1)
        self.f.err = set(); self.db = DB(':memory:'); self.notes = []; b = self.bot(); self.t[0] = self.t[0].replace(hour=8); b.preopen(); self.f.err = {'069500'}
        for m in range(1, 9):
            self.go(b, 9, m)
        self.assertTrue(b.safe.can_buy()); self.assertEqual(sum('069500' in x for x in self.notes), 1)

    def test_preopen_error_keeps_sells(self):
        b = self.bot(); b.preopen(); self.go(b, 9, 0); self.go(b, 9, 5, _091160=10500); self.assertEqual(b.sleeves['091160']['qty'], 23)
        self.t[0] += dt.timedelta(days=1); self.t[0] = self.t[0].replace(hour=8, minute=45); self.f.derr = {'091160'}
        b = self.bot(); b.preopen(); self.go(b, 9, 0); self.assertTrue(b.today['091160'].get('noday')); self.go(b, 15, 20); self.assertEqual(b.sleeves['091160']['qty'], 0)
        self.f.derr = set(); self.go(b, 15, 22); self.assertFalse(b.today['091160'].get('noday'))

    def test_close_error_still_writes_equity(self):
        b = self.bot(); b.preopen(); self.go(b, 9, 0); self.f.err = {'*'}; self.f.derr = {'229200', '069500'}; tot = b.close()
        self.assertAlmostEqual(tot, 500000, delta=2000); self.assertIsNotNone(self.db.c.execute("SELECT 1 FROM equity_daily WHERE ticker='*'").fetchone())

    def test_daily_limit_blocks_only_buys(self):
        b = self.bot(); b.preopen(); self.go(b, 9, 0); self.go(b, 9, 5, _091160=10500)
        with mock.patch.object(self.db, 'orders_today', return_value=99):
            b.sleeves['069500']['qty'] = 0; self.assertFalse(b.buy('069500', 30000, 'x')); self.assertTrue(b.sell('091160', 10000, 'close_1520'))

    def test_midday_restart(self):
        b = self.bot(); b.preopen(); self.go(b, 9, 0); tgt = b.today['091160']['target']; self.go(b, 9, 5, _091160=10500); q = b.sleeves['091160']['qty']; self.go(b, 9, 6)
        b = self.bot(); self.t[0] = self.t[0].replace(hour=11); b.preopen(); self.assertEqual(b.today['091160']['target'], tgt); self.go(b, 11, 1); self.assertEqual(b.sleeves['091160']['qty'], q)
        self.assertFalse(b.buy('091160', 10500, 'x')); self.assertEqual(b.sleeves['091160']['qty'], q)
        self.assertTrue(b.sell('091160', 10500, 'close_1520')); b = self.bot(); b.preopen(); self.go(b, 11, 5); self.assertEqual(b.sleeves['091160']['qty'], 0, '같은 날 다시 안 삼')
        # 처음부터 늦게 켬: 시가를 모르면 안 삼 · 알면 시가 기준 · 이미 넘었으면 안 따라감
        for opens, seq, want in (({}, (10000, 10900), 0), ({'091160': 10000}, (10050, 10500), 23), ({'091160': 10000}, (10500, 10500), 0)):
            self.db = DB(':memory:'); self.f.o = opens; self.f.px['229200'] = 10000; b = self.bot(); self.t[0] = self.t[0].replace(hour=11); b.preopen()
            for i, p in enumerate(seq):
                self.go(b, 11, i + 1, _091160=p)
            self.assertEqual(b.sleeves['091160']['qty'], want); self.assertEqual(b.sleeves['229200']['qty'], 0, '늦으면 시가 매수 없음')

    def test_yahoo_stale_day_is_not_today(self):
        f = K.YahooFeed(); now = dt.datetime(2026, 12, 31, 10, 0, tzinfo=K.KST)
        with mock.patch.object(f, '_get', return_value={'meta': {'regularMarketPrice': 5, 'regularMarketTime': now.timestamp() - 86400}}):
            self.assertIsNone(f.price('x', now))
        self.f.px = {k: None for k in self.f.px}; b = self.bot(); b.preopen(); self.go(b, 9, 30); self.assertFalse(b.seen); self.assertEqual(b.safe.state()['errors'], 0)

    def test_replay_never_touches_daily_book(self):
        self.assertEqual(K.main(['--replay', '2026-12-28', '--db', os.path.join(ROOT, 'db', 'trades.db')]), 2)
        got = []
        with mock.patch.object(K, 'DB', side_effect=lambda p: got.append(p)), mock.patch.object(K, 'replay'):
            K.main(['--replay', '2026-12-28'])
        self.assertTrue(got[0].endswith('replay.db'))


class Lock(unittest.TestCase):
    def test_low_level_post_blocked(self):
        sent = []

        class R:
            def __enter__(s): return s
            def __exit__(s, *a): return False
            def read(s): return b'{"access_token":"t","expires_in":600,"result":[]}'
        c = T.TossClient({'k1': 'a', 'k2': 'b'}, opener=lambda r, timeout=0: (sent.append((r.get_method(), r.full_url)), R())[1])
        for m, p in (('POST', '/api/v1/orders'), ('DELETE', '/api/v1/orders/1'), ('PUT', '/x'), ('POST', '/api/v1/orders/1/cancel'), ('get', '/x')):
            for f in (c._call, c._http):
                with self.assertRaises(T.TossError) as e:
                    f(m, p, body={})
                self.assertEqual(e.exception.code, 'orders-locked')
        self.assertEqual(sent, []); c.prices(['005930']); self.assertEqual([x[0] for x in sent], ['POST', 'GET'])

    def test_runner_key_refused_everywhere(self):
        p = os.path.join(tempfile.mkdtemp(), 's.json')
        with open(p, 'w') as f:
            json.dump({'toss': {'k1': 'same', 'k2': 'x'}, 'krbotToss': {'k1': 'same', 'k2': 'x'}}, f)
        os.chmod(p, 0o600)
        with self.assertRaises(PermissionError):
            T.load_keys(p)
        with mock.patch.dict(os.environ, {'KRBOT_TOSS_K1': 'same', 'KRBOT_TOSS_K2': 'x'}), self.assertRaises(PermissionError):
            T.load_keys(p)


def bars(n, d0='2025-11-03', px=100.0, step=0.2):
    d, out = dt.date.fromisoformat(d0), []
    while len(out) < n:
        if d.weekday() < 5:
            c = px + step * len(out); out.append({'d': d.isoformat(), 'o': c, 'h': c, 'l': c, 'c': c, 'ac': c})
        d += dt.timedelta(days=1)
    return out


class Us(unittest.TestCase):
    CFG = json.load(open(os.path.join(ROOT, 'config', 'settings_us.json'), encoding='utf-8'))

    def mk(self, db, file, notes=None):
        return U.UsV1(self.CFG, db, notify=(notes if notes is not None else []).append, file=file)

    def test_split_keeps_value(self):
        B = {s: bars(260) for s in ('VOO', 'SPXL', 'TQQQ', 'NVDL')}; ds = [b['d'] for b in B['VOO']]; f = os.path.join(tempfile.mkdtemp(), 'v.db'); db = DB(':memory:'); notes = []
        v = self.mk(db, f); v.run(B, ds[205], ds[230]); v.save(); a = v.value()['tot']; q = v.b('core', 'TQQQ')['qty']; self.assertGreater(q, 0)
        for b in B['TQQQ']:
            for k in 'ohlc':
                b[k] /= 2
            b['ac'] /= 2
        v = self.mk(db, f, notes); v.run(B, ds[205], ds[230]); self.assertAlmostEqual(v.value()['tot'], a, places=6); self.assertAlmostEqual(v.b('core', 'TQQQ')['qty'], q * 2); v.save(); v.fix_log(v.sp)
        self.assertTrue(any('분할' in x for x in notes)); self.assertAlmostEqual(db.c.execute("SELECT fill_px FROM trade_log WHERE symbol='TQQQ' AND bot='us_v1'").fetchone()[0], B['TQQQ'][205]['o'], places=6)
        v = self.mk(db, f, notes); v.run(B, ds[205], ds[240]); self.assertEqual(v.sp, []); self.assertAlmostEqual(v.ex.pos('TQQQ')[0], v.b('core', 'TQQQ')['qty'], places=6)

    def test_crash_before_save_is_replayed_once(self):
        B = {s: bars(260) for s in ('VOO', 'SPXL', 'TQQQ', 'NVDL')}; ds = [b['d'] for b in B['VOO']]; f = os.path.join(tempfile.mkdtemp(), 'v.db'); db = DB(':memory:')
        v = self.mk(db, f); v.run(B, ds[205], ds[204]); v.save(); v = self.mk(db, f); v.run(B, ds[205], ds[215]); n = db.c.execute('SELECT COUNT(*) FROM trade_log').fetchone()[0]; self.assertGreater(n, 0); a = v.value()['tot']
        v = self.mk(db, f); self.assertEqual(v.st['last_d'], ds[204]); self.assertEqual(db.c.execute('SELECT COUNT(*) FROM trade_log').fetchone()[0], 0); v.run(B, ds[205], ds[215]); v.save()
        self.assertEqual(db.c.execute('SELECT COUNT(*) FROM trade_log').fetchone()[0], n); self.assertAlmostEqual(v.value()['tot'], a); self.assertEqual([x for x in os.listdir(os.path.dirname(f))], ['v.db'])

    def test_v1_safe_reset_and_notify(self):
        d = tempfile.mkdtemp(); p = os.path.join(d, 't.db'); a = ['--v1', '--log-db', p, '--v1-db', os.path.join(d, 'v.db')]; sent = []
        with mock.patch.object(notify, 'send', sent.append), mock.patch.object(U.YahooUS, 'bars', side_effect=OSError('x')), redirect_stdout(io.StringIO()):
            for _ in range(3):
                self.assertEqual(U.main(a), 1)
            self.assertEqual(sum('안전 모드' in x for x in sent), 1); self.assertEqual(U.main(a + ['--safe-reset']), 0)
        self.assertFalse(DB(p).safe_get('us_v1')['halted'])

    def test_yujin_trades_have_mfe_mae_20ma(self):
        db, px = DB(':memory:'), [200.0]; at = dt.datetime(2026, 12, 29, 1, 0, tzinfo=KST).timestamp()
        e = U.UsExecutor(self.CFG, ':memory:', notify=lambda t: None, now=lambda: at, logdb=db, quote=lambda s: px[0], above=lambda s: True)
        self.assertEqual(e.submit('AAPL', 'BUY', 50, 200)['status'], 'filled'); px[0] = 210; e.track(); px[0] = 190; e.track(); e.submit('AAPL', 'SELL', e.pos('AAPL')[0] * 200, 200)
        r = db.c.execute("SELECT mfe_pct, mae_pct, is_above_20ma FROM trade_log WHERE event='exit'").fetchone(); self.assertGreater(r[0], 4); self.assertLess(r[1], -4); self.assertEqual(r[2], 1); self.assertIsNone(db.track_get('yujin_us', 'dry', 'AAPL'))


NOW = dt.datetime(2026, 12, 29, 16, 30, tzinfo=KST)


class Advisor(unittest.TestCase):
    def imp(self, n=0, days=10, settings=True, asof=None, last_h=60, **x):
        db = DB(':memory:'); T0 = [{'id': str(i), 'ts': (NOW - dt.timedelta(days=days) + dt.timedelta(hours=i * (days * 24 - last_h) / max(1, n - 1))).isoformat(), 'symbol': 'BTC', 'event': 'exit', 'side': 'SELL', 'reason_tag': 'stop', 'pnl': 1, 'pnl_pct': 1.0, 'conf': 70, **x} for i in range(n)]
        P.import_crypto(db, {'trades': T0, 'settings': {'conf_min': 60} if settings else {}, 'asof': (asof or NOW).isoformat()}); return P.crypto_section(db, NOW)

    def test_no_proposal_from_thin_or_stale_data(self):
        for s in (self.imp(5), self.imp(60, asof=NOW - dt.timedelta(days=3)), self.imp(60, days=3)):
            for i in s['items']:
                self.assertEqual((i['status'], i['proposed_value']), (P.NODATA, None), i)
        s = self.imp(60); c = next(i for i in s['items'] if i['param'] == 'confidence_threshold'); self.assertEqual((c['status'], c['proposed_value']), (P.PENDING, 55))
        self.assertEqual(next(i for i in s['items'] if i['target'] == 'cost')['status'], P.NODATA)

    def test_times(self):
        db = DB(':memory:'); P.import_crypto(db, {'trades': [{'id': 'a', 'ts': '2026-12-28T16:30:00.123Z', 'symbol': 'BTC', 'event': 'exit', 'pnl_pct': 1}, {'id': 'b', 'ts': '2026-12-29T01:00:00', 'symbol': 'BTC', 'event': 'exit', 'pnl_pct': 1}], 'asof': NOW.isoformat()})
        self.assertEqual([tuple(r) for r in db.c.execute('SELECT ts, trade_date FROM trade_log ORDER BY id')], [('2026-12-29T01:30:00+09:00', '2026-12-29'), ('2026-12-29T01:00:00+09:00', '2026-12-29')]); P.crypto_section(db, NOW)

    def test_us_span_is_days_watched(self):
        db = DB(':memory:'); cfg = json.load(open(os.path.join(ROOT, 'config', 'settings_us.json'), encoding='utf-8'))
        db.log_trade(ts='2026-06-01T00:00:00+09:00', trade_date='2026-06-01', market='us', bot='us_v1', mode='dry', symbol='VOO', currency='USD', event='entry', strategy='v1_vault', reason_tag='x')
        for d in ('2026-05-29', '2026-12-28'):
            db.c.execute('INSERT INTO us_equity VALUES (?,?,1,1,1,1,?)', ('us_v1', d, '{}'))
        self.assertEqual(P.us_section(db, cfg, '2026-12-29')['span_days'], 213)

    def test_write_does_not_follow_links(self):
        d = tempfile.mkdtemp(); s = os.path.join(d, 'settings_kr.json'); open(s, 'w').write('keep')
        for n in ('proposal.json', 'proposal.json.tmp'):
            os.symlink(s, os.path.join(d, n))
        P.write_proposal({'a': 1}, os.path.join(d, 'proposal.json')); self.assertEqual(open(s).read(), 'keep'); self.assertFalse(os.path.islink(os.path.join(d, 'proposal.json')))


class Notify(unittest.TestCase):
    def at(self, h, m, d=29, mo=12):
        return dt.datetime(2026, mo, d, h, m, tzinfo=KST)

    def test_retry_until_sent_once(self):
        db, got, r = DB(':memory:'), [], ['fail', 'boom', 'sent']

        def send(t):
            got.append(t); x = r.pop(0)
            if x == 'boom':
                raise OSError('x')
            return x
        with redirect_stdout(io.StringIO()):
            for m in (35, 40, 45, 50):
                N.step(db, self.at(15, m), send)
        self.assertEqual(len(got), 3); self.assertEqual(N.due(db, self.at(15, 55)), [])
        self.assertEqual(N.step(DB(':memory:'), self.at(16, 25), send), [])

    def test_two_loops_send_once(self):
        p = os.path.join(tempfile.mkdtemp(), 't.db'); a, b, got = DB(p), DB(p), []
        with mock.patch.object(N, 'due', return_value=['kr_close']):
            N.step(a, self.at(15, 35), got.append); N.step(b, self.at(15, 35), got.append)
        self.assertEqual(len(got), 1)

    def test_locked_db_does_not_kill_loop(self):
        n = []
        with mock.patch.object(N, 'step', side_effect=lambda *a: n.append(1) or (_ for _ in ()).throw(sqlite3.OperationalError('locked'))), redirect_stdout(io.StringIO()):
            N.loop(DB(':memory:'), sleep=lambda s: None, rounds=3)
        self.assertEqual(len(n), 3)

    def test_us_time_winter_summer(self):
        db = DB(':memory:'); self.assertEqual(N.due(db, self.at(6, 10)), []); self.assertEqual(N.due(db, self.at(6, 25)), ['us_close']); self.assertEqual(N.due(db, self.at(6, 10, 15, 7)), ['us_close'])

    def test_lines_have_yujin_and_real(self):
        db = DB(':memory:'); base = dict(ts='2026-12-29T01:00:00+09:00', trade_date='2026-12-28', market='us', symbol='AAPL', currency='USD', event='exit', side='SELL', reason_tag='x', qty=1, fill_px=10)
        db.log_trade(bot='yujin_us', mode='dry', **base); db.log_trade(bot='app_us', mode='live', pnl=2, **base); s = '\n'.join(N.us_lines(db, '2026-12-28')); self.assertIn('· 유진', s); self.assertIn('🔴 실전: 매수 0건 · 매도 1건 · 손익 $+2.00', s)
        db.log_trade(bot='app_kr', mode='live', pnl=500, **{**base, 'market': 'kr', 'currency': 'KRW'}); self.assertEqual(N.kr_lines(db, '2026-12-28')[1], '🔴 실전: 매수 0건 · 매도 1건 · 손익 +500원')

    def test_token_file(self):
        p = os.path.join(tempfile.mkdtemp(), 'tg.json'); json.dump({'token': 'TOK', 'chat': '1'}, open(p, 'w')); seen = []

        def op(r, timeout=0):
            seen.append(r.full_url); raise urllib.error.URLError('botTOK')
        b = io.StringIO()
        with redirect_stdout(b):
            self.assertEqual(notify.send('x', op, {'KRBOT_TG_FILE': p}), 'fail'); self.assertEqual(notify.send('x', op, {'KRBOT_TG_FILE': p + 'z'}), 'log')
        self.assertIn('/botTOK/', seen[0]); self.assertNotIn('TOK', b.getvalue())


class Import(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp(); self.m = os.path.join(self.d, 'mirror'); os.makedirs(os.path.join(self.m, 'v')); self.meta = {'head': 1, 'keys': {}}
        t = int(NOW.timestamp() * 1000)
        self.put('journal', [{'at': '2026-12-29T01:00:00.000Z', 'opened': '2026-12-29T00:30:00.000Z', 'pid': 'p1', 'market': 'KRW-BTC', 'entry': 1, 'exit': 2, 'pnl': 100, 'pct': 1.5, 'why': 'target', 'conf': 71, 'holdMin': 30, 'mode': 'live', 'maxPct': 2.1, 'thesis': 'SECRETTEXT'}, {'at': '2026-12-29T02:00:00.000Z', 'pct': 1, 'gone': True}, 'x', None], t)
        self.put('state', {'positions': [{'id': 'p2', 'market': 'KRW-ETH', 'entry': 5, 'openedAt': t - 1000, 'mode': 'live'}]}, t); self.put('settings', {'minConfidence': 50, 'timeStopMin': 150, 'claudeKey': 'SECRETKEY'}, t)
        self.put('stockLive', {'trades': [{'id': 'core.SPXL:2026-12-28:buy:live', 'd': '2026-12-28', 't': t, 'wal': 'core', 'sym': 'SPXL', 'side': 'buy', 'why': 'in', 'px': 200, 'qty': .5, 'cost': .1, 'live': True}]}, t)
        self.put('stockKr', {'journal': [{'at': t, 'd': '2026-12-29', 'mode': 'live', 't': '091160', 'strat': 'breakout', 'ev': 'exit', 'tag': 'close_1520', 'side': 'SELL', 'qty': 3, 'px': 100, 'comm': 1, 'tax': 0, 'pnl': 5, 'pnlPct': .1, 'cid': 'c1'}, {'at': t, 'mode': 'shadow', 't': '091160', 'ev': 'exit'}]}, t)
        self.sec = os.path.join(self.d, 'secrets.json'); json.dump({'bithumbKey': 'SECRETKEY', 'toss': {'k1': 'SECRETKEY'}, 'tgToken': 'TG', 'tgChat': 7}, open(self.sec, 'w'))
        self.out = os.path.join(self.d, 'out'); os.mkdir(self.out)

    def put(self, k, v, t):
        json.dump(v, open(os.path.join(self.m, 'v', f'{k}.1.json'), 'w')); self.meta['keys'][k] = {'file': f'{k}.1.json', 'rev': 1, 'at': t}; json.dump(self.meta, open(os.path.join(self.m, 'meta.json'), 'w'))

    def test_feed_only_whitelisted_then_import_once(self):
        self.assertEqual(A.feed(self.out, self.m, self.sec), {'app': True, 'tg': True}); s = open(os.path.join(self.out, 'app.json')).read(); self.assertNotIn('SECRET', s); self.assertEqual(json.load(open(os.path.join(self.out, 'tg.json'))), {'token': 'TG', 'chat': '7'})
        self.assertEqual(sorted(os.listdir(self.out)), ['app.json', 'tg.json']); self.assertEqual(os.stat(os.path.join(self.out, 'tg.json')).st_mode & 0o777, 0o400)
        db = DB(':memory:'); self.assertEqual(A.run(db, json.loads(s)), {'crypto': 3, 'us': 1, 'kr': 1}); self.assertEqual(A.run(db, json.loads(s)), {'crypto': 0, 'us': 0, 'kr': 0})
        self.assertEqual(db.kv_get('crypto_settings'), {'conf_min': 50, 'time_stop_min': 150}); self.assertEqual(tuple(db.c.execute("SELECT symbol, mfe_pct, trade_date FROM trade_log WHERE bot='crypto' AND event='exit'").fetchone()), ('BTC', 2.1, '2026-12-29'))
        self.put('state', {'positions': []}, 1); self.put('journal', [{'at': '2026-12-29T09:00:00.000Z', 'opened': 'x', 'pid': 'p2', 'market': 'KRW-ETH', 'pct': 1, 'mode': 'live'}], 1); A.run(db, A.read_mirror(self.m)); self.assertEqual(db.c.execute("SELECT COUNT(*) FROM trade_log WHERE symbol='ETH' AND event='entry'").fetchone()[0], 1, '들고 있던 매수가 팔린 뒤 두 번 안 셈')

    def test_hunt_reject_tags_as_skip_rows(self):
        t = 1767000000000; r = {'id': f'{t}-KRW-H-btc', 't': t, 'm': 'KRW-H', 'tag': 'btc', 'net': -0.4, 'win': 0, 'px': 1005, 'md': 'live', 'set': 'btc+few', 'x': 'SECRET'}
        self.put('huntSt', {'hot': [], 'trows': [r, {**r, 'id': f'{t}-KRW-H-few', 'tag': 'few'}, {**r, 'id': 'z', 'tag': 'evil'}, {**r, 'id': 'y', 'net': None}, None]}, t); self.put('journal', [], t); self.put('state', {}, t)
        m = A.read_mirror(self.m); self.assertNotIn('SECRET', json.dumps(m)); db = DB(':memory:'); self.assertEqual(A.run(db, m)['crypto'], 2); self.assertEqual(A.run(db, m)['crypto'], 0)
        self.assertEqual([tuple(x) for x in db.c.execute("SELECT bot, event, strategy, reason_tag, symbol, pnl_pct, mode, side FROM trade_log WHERE market='crypto' ORDER BY id")],
                         [('app_hunt', 'skip', 'hunt', 'hunt_btc', 'H', -0.4, 'live', None), ('app_hunt', 'skip', 'hunt', 'hunt_few30', 'H', -0.4, 'live', None)])
        s = P.crypto_section(db, NOW); self.assertEqual((s['trades'], s['buys_48h']), (0, 0), '산 거래로 안 셈')

    def test_links_not_followed_and_missing_ok(self):
        f = os.path.join(self.m, 'v', 'journal.1.json'); os.remove(f); os.symlink(self.sec, f); self.assertEqual(A.read_mirror(self.m)['journal'], [])
        self.meta['keys']['journal']['file'] = '../meta.json'; json.dump(self.meta, open(os.path.join(self.m, 'meta.json'), 'w')); self.assertEqual(A.read_mirror(self.m)['journal'], []); self.assertEqual(A.feed(self.out, '/nope', '/nope'), {'app': False, 'tg': False})

    def test_jobs_order_and_isolation(self):
        db = DB(os.path.join(self.d, 'trades.db')); calls = []; now = dt.datetime(2026, 12, 29, 6, 25, tzinfo=KST).timestamp()
        self.assertEqual(J.us_due(db, now), '2026-12-28'); self.assertEqual(J.us_due(db, now - 600), '2026-12-25'); db.close(); json.dump({'journal': 5}, open(os.path.join(self.out, 'app.json'), 'w'))
        run = lambda t, rc=0: J.main(['--data', self.d, '--in', self.out], v1=lambda a: calls.append('v1') or rc, step=lambda *a, **k: calls.append('step'), now=t)  # noqa: E731
        with redirect_stdout(io.StringIO()):
            self.assertEqual(run(now, 1), 1); self.assertEqual(calls, ['v1', 'step']); run(now + 300); self.assertEqual(calls.count('v1'), 1); run(now + 1300); run(now + 9000); self.assertEqual(calls.count('v1'), 2); self.assertEqual(calls[-2:], ['step', 'step'])

    def test_status_note(self):
        now = dt.datetime(2026, 12, 29, 15, 40, tzinfo=KST).timestamp(); pub = os.path.join(self.d, 'pub'); os.mkdir(pub); db = DB(os.path.join(self.d, 'trades.db')); db.kv_set('us_v1_job', {'day': '2026-12-28'})
        db.c.execute("INSERT INTO notify_sent VALUES ('kr_close','2026-12-29','2026-12-29T15:35:10+09:00')"); db.c.commit(); db.close(); json.dump({'pending_count': 2, 'generated_at': '2026-12-28T16:30:00+09:00'}, open(os.path.join(self.d, 'proposal.json'), 'w'))
        run = lambda: J.main(['--data', self.d, '--in', self.out, '--pub', pub], step=lambda *a, **k: None, now=now, running=lambda: True)  # noqa: E731
        with redirect_stdout(io.StringIO()):
            self.assertEqual(run(), 0)
        p = os.path.join(pub, 'status.json'); j = json.load(open(p)); self.assertEqual(os.stat(p).st_mode & 0o777, 0o644); self.assertEqual(os.listdir(pub), ['status.json'])
        self.assertEqual((j['at'], j['bad'], j['kr'], j['rows'], j['prop']['n'], j['safe']), (int(now * 1000), 0, True, 0, 2, 0)); self.assertEqual(j['rep']['kr_close'], int((now - 290) * 1000)); self.assertEqual(set(j), {'v', 'at', 'bad', 'kr', 'rows', 'newAt', 'rep', 'prop', 'safe'})
        json.dump({'journal': 5}, open(os.path.join(self.out, 'app.json'), 'w'))
        with redirect_stdout(io.StringIO()):
            self.assertEqual(run(), 1)
        self.assertEqual(json.load(open(p))['bad'], 1, '한 가지가 실패해도 쪽지는 씀')


class Install(unittest.TestCase):
    R = os.path.dirname(ROOT)

    def test_file_list_is_current(self):
        sys.path.insert(0, os.path.join(self.R, 'scripts')); m = __import__('krbot-files')
        with open(os.path.join(self.R, 'relay', 'krbot-files.txt'), encoding='utf-8') as f:
            s = f.read()
        self.assertEqual(s, m.make(), 'python3 scripts/krbot-files.py 를 돌릴 것'); self.assertIn(' core/lock.py', s); self.assertNotIn('tests/', s)

    def test_scripts_never_touch_live_server(self):
        for f in ('krbot-install.sh', 'krbot-status'):
            p = os.path.join(self.R, 'relay', f); self.assertEqual(subprocess.run(['bash', '-n', p]).returncode, 0)
            with open(p, encoding='utf-8') as h:
                s = '\n'.join(x for x in h.read().split('\n') if not x.strip().startswith('#'))
            self.assertNotRegex(s, r'systemctl[^\n]*pt-(srv|relay)'); self.assertNotRegex(s, r'(rm|mv|cp|chown|chmod)[^\n]*pt-srv')


if __name__ == '__main__':
    unittest.main()
