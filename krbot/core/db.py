"""trades.db 접근 (SQLite, 표준 라이브러리만)."""
import json
import os
import sqlite3

SCHEMA = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'db', 'schema.sql')


class DB:
    def __init__(self, path):
        d = os.path.dirname(os.path.abspath(path))
        os.makedirs(d, exist_ok=True)
        self.c = sqlite3.connect(path, timeout=30)
        self.c.row_factory = sqlite3.Row
        self.c.executescript(open(SCHEMA, encoding='utf-8').read())
        self.c.commit()

    def close(self):
        self.c.close()

    # runs
    def start_run(self, ts, mode, day, note=None):
        cur = self.c.execute('INSERT INTO runs (started_at, mode, trade_date, note) VALUES (?,?,?,?)', (ts, mode, day, note))
        self.c.commit()
        return cur.lastrowid

    def end_run(self, run_id, ts):
        self.c.execute('UPDATE runs SET ended_at=? WHERE id=?', (ts, run_id))
        self.c.commit()

    # sleeves
    def load_sleeves(self, mode):
        return {r['ticker']: dict(r) for r in self.c.execute('SELECT * FROM sleeve_state WHERE mode=?', (mode,))}

    def save_sleeve(self, mode, s, ts):
        self.c.execute('''INSERT INTO sleeve_state (ticker, mode, cash_krw, qty, entry_px, cost_krw, pending, last_close, updated_at)
                          VALUES (?,?,?,?,?,?,?,?,?)
                          ON CONFLICT(ticker) DO UPDATE SET mode=excluded.mode, cash_krw=excluded.cash_krw, qty=excluded.qty,
                          entry_px=excluded.entry_px, cost_krw=excluded.cost_krw, pending=excluded.pending,
                          last_close=excluded.last_close, updated_at=excluded.updated_at''',
                       (s['ticker'], mode, s['cash_krw'], s['qty'], s.get('entry_px'), s.get('cost_krw'), s.get('pending'), s.get('last_close'), ts))
        self.c.commit()

    # orders / trades
    def add_order(self, **o):
        k = list(o)
        cur = self.c.execute(f"INSERT INTO orders ({','.join(k)}) VALUES ({','.join('?' * len(k))})", [o[x] for x in k])
        self.c.commit()
        return cur.lastrowid

    def update_order(self, oid, **o):
        self.c.execute(f"UPDATE orders SET {','.join(f'{k}=?' for k in o)} WHERE id=?", [*o.values(), oid])
        self.c.commit()

    def add_trade(self, **t):
        k = list(t)
        cur = self.c.execute(f"INSERT INTO trades ({','.join(k)}) VALUES ({','.join('?' * len(k))})", [t[x] for x in k])
        self.c.commit()
        return cur.lastrowid

    def orders_today(self, day, mode):
        return self.c.execute("SELECT COUNT(*) FROM orders WHERE substr(ts,1,10)=? AND mode=?", (day, mode)).fetchone()[0]

    def has_trade(self, day, mode, ticker, event, reason_tag=None):
        q = 'SELECT 1 FROM trades WHERE trade_date=? AND mode=? AND ticker=? AND event=?'
        a = [day, mode, ticker, event]
        if reason_tag:
            q += ' AND reason_tag=?'; a.append(reason_tag)
        return self.c.execute(q, a).fetchone() is not None

    def set_equity(self, day, mode, ticker, eq):
        self.c.execute('INSERT OR REPLACE INTO equity_daily VALUES (?,?,?,?)', (day, mode, ticker, eq))
        self.c.commit()

    def add_rebalance(self, ts, mode, month, detail):
        try:
            self.c.execute('INSERT INTO rebalances (ts, mode, month, detail) VALUES (?,?,?,?)', (ts, mode, month, json.dumps(detail, ensure_ascii=False)))
            self.c.commit()
            return True
        except sqlite3.IntegrityError:
            return False

    def rebalanced(self, mode, month):
        return self.c.execute('SELECT 1 FROM rebalances WHERE mode=? AND month=?', (mode, month)).fetchone() is not None

    # ── 3개 시장 통합 로그 (trade_log) ──
    def log_trade(self, **t):
        """signal_px·fill_px 가 있으면 slippage_pct 를 채움. 돌려줌: 줄 번호."""
        if t.get('slippage_pct') is None and t.get('signal_px') and t.get('fill_px'):
            t['slippage_pct'] = round((t['fill_px'] / t['signal_px'] - 1) * 100, 4)
        if isinstance(t.get('is_above_20ma'), bool):
            t['is_above_20ma'] = int(t['is_above_20ma'])
        k = list(t)
        cur = self.c.execute(f"INSERT INTO trade_log ({','.join(k)}) VALUES ({','.join('?' * len(k))})", [t[x] for x in k])
        self.c.commit()
        return cur.lastrowid

    # ── 안전 모드 ──
    def safe_get(self, bot):
        r = self.c.execute('SELECT errors, halted, last_code, since FROM safe_mode WHERE bot=?', (bot,)).fetchone()
        return {'errors': r[0], 'halted': bool(r[1]), 'last_code': r[2], 'since': r[3]} if r else {'errors': 0, 'halted': False, 'last_code': None, 'since': None}

    def safe_set(self, bot, errors, halted, last_code, since, ts):
        self.c.execute('INSERT OR REPLACE INTO safe_mode (bot, errors, halted, last_code, since, updated_at) VALUES (?,?,?,?,?,?)', (bot, errors, int(halted), last_code, since, ts))
        self.c.commit()

    # ── 보유 중 MFE/MAE ──
    def track_get(self, bot, mode, symbol):
        r = self.c.execute('SELECT entry_px, mfe_pct, mae_pct, is_above_20ma, entry_date FROM pos_track WHERE bot=? AND mode=? AND symbol=?', (bot, mode, symbol)).fetchone()
        return dict(r) if r else None

    def track_set(self, bot, mode, symbol, entry_px, mfe, mae, above, entry_date, ts):
        self.c.execute('INSERT OR REPLACE INTO pos_track VALUES (?,?,?,?,?,?,?,?,?)',
                       (bot, mode, symbol, entry_px, mfe, mae, None if above is None else int(bool(above)), entry_date, ts))
        self.c.commit()

    def track_del(self, bot, mode, symbol):
        self.c.execute('DELETE FROM pos_track WHERE bot=? AND mode=? AND symbol=?', (bot, mode, symbol))
        self.c.commit()

    # ── 작은 값 ──
    def kv_get(self, k, default=None):
        r = self.c.execute('SELECT v FROM kv WHERE k=?', (k,)).fetchone()
        return json.loads(r[0]) if r else default

    def kv_set(self, k, v):
        self.c.execute('INSERT OR REPLACE INTO kv VALUES (?,?)', (k, json.dumps(v, ensure_ascii=False)))
        self.c.commit()
