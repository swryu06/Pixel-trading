"""유진 미국 주문 실행 모듈 (전략 없음 · 주문 실행만) · 표준 라이브러리만.

토스증권 Open API 공식 문서 (POST /api/v1/orders) 로 확인한 규칙:
- 소수점 매수 = orderAmount (달러 금액) · MARKET 전용 · 미국 전용. 소수 수량 매수는 400.
- 소수점 매도 = orderAmount 또는 quantity 소수 (6자리) · MARKET 전용.
- 접수 시간 = 정규장 시작 ~ 정규장 종료 1시간 전 (KST 표준시 23:30~05:00 · 서머타임 22:30~04:00).
  밖이면 422 amount-order-outside-regular-hours / fractional-quantity-outside-regular-hours.
- 최소 주문 금액·orderAmount 자릿수는 문서에 없음 → 추측 안 함 (설정 min_order_usd · 센트 2자리로 보수적으로).

이 모듈이 하는 일:
- 주문 요청(intent)을 받아 접수 창 안이면 달러 금액 주문, 밖이면 대기열에 넣고 알림 (tick 이 창이 열리면 보냄).
- 금액 주문을 못 쓰면 (설정 fractional=false · 토스가 지원 안 함으로 거부) 정수 주로 자동 전환, 잔돈은 현금.
- 기본 dry (모의 체결 · 주문 API 안 부름). live 는 --live + mode=live + USBOT_LIVE_CONFIRM=yes 셋 다.
- 주식팀 종목·국내 종목은 받지 않음. 주문 번호는 'yj-' 로 시작.
- 기존 kr_bot.py (정수 주만) · 태민/지훈 전략은 건드리지 않음.

쓰는 법 (krbot/ 에서):
  python3 -m bots.us_bot --window                      # 지금 소수점 주문 접수 창 (KST)
  python3 -m bots.us_bot --buy AAPL --usd 5 --px 200   # 모의 매수 (dry)
  python3 -m bots.us_bot --sell AAPL --usd 5 --px 200  # 모의 매도
  python3 -m bots.us_bot --flush                       # 대기열 처리
"""
import argparse
import datetime as dt
import json
import math
import os
import sqlite3
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from core.toss_client import TossClient, TossError, load_keys, market_of  # noqa: E402

KST = dt.timezone(dt.timedelta(hours=9))
OUT_HOURS = ('amount-order-outside-regular-hours', 'fractional-quantity-outside-regular-hours', 'order-hours-closed')
NOT_SUPPORTED = ('order-type-not-allowed', 'market-not-supported-for-stock', 'invalid-request')  # 금액 주문 자체가 안 됨 → 정수 주로
SCHEMA = """
CREATE TABLE IF NOT EXISTS us_orders (
  cid TEXT PRIMARY KEY, ts REAL, day TEXT, symbol TEXT, side TEXT, mode TEXT,
  kind TEXT,            -- amount (달러 금액) | integer (정수 주) | fraction_sell (소수 수량 매도)
  usd REAL, qty REAL, px REAL, status TEXT, order_id TEXT, note TEXT
);
CREATE TABLE IF NOT EXISTS us_queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT, ts REAL, symbol TEXT, side TEXT, usd REAL, px REAL, state TEXT, note TEXT
);
CREATE TABLE IF NOT EXISTS us_pos (symbol TEXT PRIMARY KEY, qty REAL, cost REAL);
CREATE TABLE IF NOT EXISTS us_cash (k TEXT PRIMARY KEY, v REAL);
"""


def log(*a):
    print(dt.datetime.now(KST).strftime('%m-%d %H:%M:%S'), *a, flush=True)


def us_dst(ts):
    """미국 서머타임 (3월 둘째 일요일 02:00 ~ 11월 첫째 일요일 02:00 뉴욕)."""
    y = dt.datetime.fromtimestamp(ts, dt.timezone.utc).year

    def nth_sun(month, n):
        d = dt.datetime(y, month, 1, tzinfo=dt.timezone.utc)
        return d + dt.timedelta(days=(6 - d.weekday()) % 7 + 7 * (n - 1))
    a = nth_sun(3, 2) + dt.timedelta(hours=7)
    b = nth_sun(11, 1) + dt.timedelta(hours=6)
    return a.timestamp() <= ts < b.timestamp()


def frac_window(ts, cal=None):
    """소수점·금액 주문 접수 창 → (start_ts, end_ts, open). cal = 토스 미국 장 달력 today (있으면 그 정규장 · 반일장·휴장 반영)."""
    reg = (cal or {}).get('regularMarket') if isinstance(cal, dict) else None
    if cal is not None and isinstance(cal, dict) and cal.get('date') and not reg:
        return (0.0, 0.0, False)  # 휴장 (정규장 null)
    if reg and reg.get('startTime') and reg.get('endTime'):
        s = dt.datetime.fromisoformat(reg['startTime']).timestamp()
        e = dt.datetime.fromisoformat(reg['endTime']).timestamp()
        return (s, e - 3600, s <= ts < e - 3600)
    off = 4 if us_dst(ts) else 5
    ny = dt.datetime.fromtimestamp(ts, dt.timezone.utc) - dt.timedelta(hours=off)
    d0 = dt.datetime(ny.year, ny.month, ny.day, tzinfo=dt.timezone.utc) + dt.timedelta(hours=off)
    s = (d0 + dt.timedelta(hours=9, minutes=30)).timestamp()
    e = (d0 + dt.timedelta(hours=16)).timestamp()
    return (s, e - 3600, ny.weekday() < 5 and s <= ts < e - 3600)


def regular_open(ts, cal=None):
    """정수 주 시장가는 정규장 전체에서만 보냄 (프리·애프터·데이마켓 안 씀)."""
    s, e1, _ = frac_window(ts, cal)
    if not s:
        return False
    off = 4 if us_dst(ts) else 5
    wd = (dt.datetime.fromtimestamp(ts, dt.timezone.utc) - dt.timedelta(hours=off)).weekday()
    return (cal is not None or wd < 5) and s <= ts < e1 + 3600


def kst_s(ts):
    return dt.datetime.fromtimestamp(ts, KST).strftime('%m-%d %H:%M') if ts else '—'


class UsExecutor:
    """주문 실행기. client=None 이면 dry (모의). notify(text) 로 알림."""

    def __init__(self, cfg, db_path=':memory:', client=None, live=False, notify=None, now=time.time, calendar=None, safe=None):
        self.safe = safe  # core.safety.SafeMode (없으면 안 씀) · API 오류 3번 연속 → 이 봇만 매수 정지
        self.cfg = cfg
        self.lim = cfg.get('limits') or {}
        self.live = bool(live and client is not None and getattr(client, 'allow_orders', False))
        self.client = client
        self.notify = notify or (lambda t: log('🔔', t))
        self.now = now
        self._cal = calendar  # 시험용: today 달력 dict 를 돌려주는 함수
        self.fractional = bool(cfg.get('fractional', True))
        self.db = sqlite3.connect(db_path)
        self.db.executescript(SCHEMA)
        self.db.commit()

    # ── 작은 도구 ──
    def _calendar(self):
        try:
            if self._cal:
                return self._cal()
            if self.client is not None and getattr(self.client, '_k', None):
                return self.client.us_calendar()
        except Exception:
            return None
        return None

    def _day(self):
        return dt.datetime.fromtimestamp(self.now(), KST).strftime('%Y-%m-%d')

    def _count_today(self):
        return self.db.execute("SELECT COUNT(*) FROM us_orders WHERE day=? AND status NOT IN ('rejected','skipped')", (self._day(),)).fetchone()[0]

    def _cid(self, symbol, side):
        n = self.db.execute('SELECT COUNT(*) FROM us_orders').fetchone()[0] + 1
        return f"{self.cfg.get('client_order_prefix', 'yj-')}{self._day().replace('-', '')[2:]}-{symbol}-{side[0]}{n:04d}"[:36]

    def pos(self, symbol):
        r = self.db.execute('SELECT qty, cost FROM us_pos WHERE symbol=?', (symbol,)).fetchone()
        return (r[0], r[1]) if r else (0.0, 0.0)

    def _apply(self, symbol, side, qty, usd):
        q, c = self.pos(symbol)
        if side == 'BUY':
            q, c = q + qty, c + usd
        else:
            c = c * max(0.0, (q - qty)) / q if q > 0 else 0.0
            q = max(0.0, q - qty)
        if q < 1e-9:
            self.db.execute('DELETE FROM us_pos WHERE symbol=?', (symbol,))
        else:
            self.db.execute('INSERT OR REPLACE INTO us_pos VALUES (?,?,?)', (symbol, q, c))

    def _rec(self, cid, symbol, side, kind, usd, qty, px, status, order_id='', note=''):
        self.db.execute('INSERT OR REPLACE INTO us_orders VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
                        (cid, self.now(), self._day(), symbol, side, 'live' if self.live else 'dry', kind, usd, qty, px, status, order_id or '', note))
        self.db.commit()
        return {'cid': cid, 'symbol': symbol, 'side': side, 'kind': kind, 'usd': usd, 'qty': qty, 'px': px, 'status': status, 'note': note}

    def _check(self, symbol, side, usd, px):
        if side not in ('BUY', 'SELL'):
            return 'side 는 BUY/SELL'
        try:
            if market_of(symbol) != 'US':
                return '국내 종목은 us_bot 이 받지 않음 (kr_bot 정수 주만)'
        except ValueError:
            return '종목 형식 아님'
        if symbol in (self.cfg.get('banned_symbols') or []):
            return '주식팀 종목은 유진이 주문하지 않음'
        if not (isinstance(usd, (int, float)) and math.isfinite(usd) and usd > 0):
            return '금액이 이상함'
        if not (isinstance(px, (int, float)) and math.isfinite(px) and px > 0):
            return '기준 가격 없음'
        if side == 'BUY' and self.safe is not None and not self.safe.can_buy():
            return '안전 모드: 매수 정지 (API 오류 3번 연속 · 사람이 풀어야 함)'
        if side == 'BUY' and usd > float(self.lim.get('max_order_usd', 100)) + 1e-9:
            return f"한 건 한도 ${self.lim.get('max_order_usd', 100)} 넘음"
        if usd < float(self.lim.get('min_order_usd', 1)) - 1e-9:
            return f"최소 ${self.lim.get('min_order_usd', 1)} 미만"
        if self._count_today() >= int(self.lim.get('max_orders_per_day', 10)):
            return '하루 주문 수 한도'
        return ''

    # ── 주문 ──
    def submit(self, symbol, side, usd, px, _queued=False):
        """주문 요청. usd = 달러 금액 · px = 기준 가격 (모의 체결·정수 주 계산용). 돌려줌: dict(status=filled|waiting|skipped|rejected|pending)."""
        symbol = str(symbol or '').upper()
        why = self._check(symbol, side, usd, px)
        if why:
            return self._rec(self._cid(symbol or 'X', side if side in ('BUY', 'SELL') else 'X'), symbol, str(side), 'none', usd if isinstance(usd, (int, float)) else 0, 0, px if isinstance(px, (int, float)) else 0, 'rejected', note=why)
        ts, cal = self.now(), self._calendar()
        if side == 'SELL':
            have, _ = self.pos(symbol)
            if have <= 0:
                return self._rec(self._cid(symbol, side), symbol, side, 'none', usd, 0, px, 'rejected', note='장부에 보유 없음 (유진이 산 것만 팖)')
        if self.fractional:
            s, e, op = frac_window(ts, cal)
            if not op:
                return self._wait(symbol, side, usd, px, s, e, _queued)
            return self._amount(symbol, side, usd, px)
        if not regular_open(ts, cal):
            s, e, _ = frac_window(ts, cal)
            return self._wait(symbol, side, usd, px, s, e + 3600 if e else 0, _queued)
        return self._integer(symbol, side, usd, px, '설정 fractional=false')

    def _wait(self, symbol, side, usd, px, s, e, queued):
        if not queued:
            self.db.execute('INSERT INTO us_queue (ts, symbol, side, usd, px, state, note) VALUES (?,?,?,?,?,?,?)', (self.now(), symbol, side, usd, px, 'waiting', ''))
            self.db.commit()
            nxt = f'다음 접수 창 KST {kst_s(s)} ~ {kst_s(e)}' if s and s > self.now() else '다음 정규장 접수 창에서 보냄'
            self.notify(f'⏳ 유진 미국 주문 대기: {symbol} {side} ${usd:.2f} · 소수점 주문 접수 시간 밖 · {nxt}')
        return {'symbol': symbol, 'side': side, 'usd': usd, 'status': 'waiting', 'note': '접수 시간 밖 → 대기열'}

    def _amount(self, symbol, side, usd, px):
        cid = self._cid(symbol, side)
        fee = float((self.cfg.get('costs') or {}).get('fee_side_pct', 0)) / 100
        slip = float((self.cfg.get('costs') or {}).get('slippage_side_pct', 0)) / 100
        if side == 'SELL':
            have, _ = self.pos(symbol)
            if usd >= have * px * 0.995:  # 거의 전부 → 소수 수량 전량 매도 (잔량 안 남김)
                return self._sell_all(symbol, have, px, cid)
        if not self.live:
            fpx = px * (1 + slip if side == 'BUY' else 1 - slip)
            qty = math.floor(usd * (1 - fee) / fpx * 1e6) / 1e6
            self._apply(symbol, side, qty, usd)
            return self._rec(cid, symbol, side, 'amount', usd, qty, fpx, 'filled', note='모의 체결 (달러 금액)')
        try:
            oid = self.client.place_order_amount(symbol, side, usd, cid)
        except TossError as e:
            return self._on_error(e, cid, symbol, side, usd, px, 'amount')
        return self._settle(cid, symbol, side, 'amount', usd, px, oid)

    def _sell_all(self, symbol, have, px, cid):
        qty = math.floor(have * 1e6 + 1e-6) / 1e6
        if not self.live:
            slip = float((self.cfg.get('costs') or {}).get('slippage_side_pct', 0)) / 100
            self._apply(symbol, 'SELL', have, 0)
            return self._rec(cid, symbol, 'SELL', 'fraction_sell', qty * px * (1 - slip), qty, px * (1 - slip), 'filled', note='모의 체결 (소수 수량 전량 매도)')
        try:
            oid = self.client.place_order_us_qty(symbol, 'SELL', qty, cid)
        except TossError as e:
            return self._on_error(e, cid, symbol, 'SELL', qty * px, px, 'fraction_sell')
        return self._settle(cid, symbol, 'SELL', 'fraction_sell', qty * px, px, oid)

    def _integer(self, symbol, side, usd, px, why):
        """안전장치: 정수 주(1주 단위)로 전환 · 남는 잔돈은 현금으로 둠."""
        cid = self._cid(symbol, side)
        slip = float((self.cfg.get('costs') or {}).get('slippage_side_pct', 0)) / 100
        if side == 'BUY':
            qty = int(usd // (px * (1 + slip)))
        else:
            have, _ = self.pos(symbol)
            qty = min(int(have), int(round(usd / px)))
        if qty < 1:
            self.notify(f'⏭ 유진 미국 {symbol} {side}: ${usd:.2f} 로는 1주(${px:.2f})를 못 채움 → 건너뜀 · 현금 유지 ({why})')
            return self._rec(cid, symbol, side, 'integer', usd, 0, px, 'skipped', note=f'skipped_insufficient_cash · {why}')
        left = usd - qty * px if side == 'BUY' else 0.0
        note = f'정수 주 전환 ({why}) · 잔돈 ${max(0.0, left):.2f} 현금'
        if not self.live:
            fpx = px * (1 + slip if side == 'BUY' else 1 - slip)
            self._apply(symbol, side, qty, qty * fpx)
            return self._rec(cid, symbol, side, 'integer', qty * fpx, qty, fpx, 'filled', note='모의 체결 · ' + note)
        try:
            oid = self.client.place_order_us_qty(symbol, side, qty, cid)
        except TossError as e:
            return self._on_error(e, cid, symbol, side, usd, px, 'integer')
        return self._settle(cid, symbol, side, 'integer', qty * px, px, oid, note=note)

    def _on_error(self, e, cid, symbol, side, usd, px, kind):
        code = str(getattr(e, 'code', '') or '')
        if self.safe is not None:
            self.safe.error(e)
        if code in OUT_HOURS:  # 우리 시계와 토스가 다름 (반일장 등) → 대기
            self._rec(cid, symbol, side, kind, usd, 0, px, 'rejected', note=f'토스: 접수 시간 밖 ({code})')
            s, en, _ = frac_window(self.now(), self._calendar())
            return self._wait(symbol, side, usd, px, s, en, False)
        if kind == 'amount' and code in NOT_SUPPORTED:  # 금액 주문 미지원 → 억지로 우회 안 하고 정수 주로
            self._rec(cid, symbol, side, kind, usd, 0, px, 'rejected', note=f'토스: 금액 주문 거부 ({code}) → 정수 주 전환')
            self.fractional = False
            self.notify(f'⚠ 유진 미국: 토스가 달러 금액 주문을 거부 ({code}) → 이번 실행부터 정수 주로 전환 · 잔돈은 현금')
            if not regular_open(self.now(), self._calendar()):
                s, en, _ = frac_window(self.now(), self._calendar())
                return self._wait(symbol, side, usd, px, s, en + 3600 if en else 0, False)
            return self._integer(symbol, side, usd, px, f'토스 거부 {code}')
        why = f"토스 거절 {getattr(e, 'status', 0)} {code}"
        self.notify(f'🚨 유진 미국 {symbol} {side} ${usd:.2f}: {why}')
        return self._rec(cid, symbol, side, kind, usd, 0, px, 'rejected', note=why)

    def _settle(self, cid, symbol, side, kind, usd, px, oid, note=''):
        end = self.now() + float(self.lim.get('order_fill_timeout_sec', 30))
        st = {}
        while True:
            try:
                st = self.client.order_f(oid)
            except TossError:
                st = {}
            if st.get('status') in ('FILLED', 'CANCELED', 'REJECTED') or self.now() >= end:
                break
            time.sleep(1)
        if self.safe is not None and st:
            self.safe.ok()
        q, apx = float(st.get('filled_qty') or 0), st.get('avg_px') or px
        if q > 0:
            self._apply(symbol, side, q, float(st.get('filled_usd') or q * apx))
        status = 'filled' if st.get('status') == 'FILLED' else 'pending' if st.get('status') not in ('CANCELED', 'REJECTED') else 'rejected'
        if status != 'filled':
            self.notify(f"⚠ 유진 미국 {symbol} {side}: 체결 확인 안 됨 ({st.get('status') or '답 없음'}) · 주문 번호 끝 {cid[-6:]}")
        return self._rec(cid, symbol, side, kind, float(st.get('filled_usd') or usd), q, apx, status, order_id=oid, note=note)

    # ── 대기열 ──
    def tick(self):
        """대기 주문을 접수 창이 열렸으면 보냄. 너무 오래된 것은 버리고 알림."""
        out = []
        maxw = float(self.lim.get('queue_max_wait_hours', 30)) * 3600
        for qid, ts, symbol, side, usd, px in self.db.execute("SELECT id, ts, symbol, side, usd, px FROM us_queue WHERE state='waiting' ORDER BY id").fetchall():
            if self.now() - ts > maxw:
                self.db.execute("UPDATE us_queue SET state='expired' WHERE id=?", (qid,))
                self.db.commit()
                self.notify(f'🗑 유진 미국 대기 주문 버림: {symbol} {side} ${usd:.2f} (너무 오래 기다림)')
                continue
            r = self.submit(symbol, side, usd, px, _queued=True)
            if r['status'] != 'waiting':
                self.db.execute('UPDATE us_queue SET state=?, note=? WHERE id=?', ('sent', r['status'], qid))
                self.db.commit()
                out.append(r)
        return out

    def waiting(self):
        return self.db.execute("SELECT symbol, side, usd FROM us_queue WHERE state='waiting' ORDER BY id").fetchall()


def main(argv=None):
    ap = argparse.ArgumentParser(description='유진 미국 주문 실행 (소수점·달러 금액) · 기본 dry')
    ap.add_argument('--config', default=os.path.join(ROOT, 'config', 'settings_us.json'))
    ap.add_argument('--db', default=os.path.join(ROOT, 'db', 'us_trades.db'))
    ap.add_argument('--window', action='store_true')
    ap.add_argument('--buy'); ap.add_argument('--sell')
    ap.add_argument('--usd', type=float); ap.add_argument('--px', type=float)
    ap.add_argument('--flush', action='store_true')
    ap.add_argument('--live', action='store_true')
    ap.add_argument('--share-runner-key', action='store_true', help='pt-srv 러너와 같은 토스 키 (토큰 충돌 위험)')
    a = ap.parse_args(argv)
    cfg = json.load(open(a.config, encoding='utf-8'))
    if a.window:
        s, e, op = frac_window(time.time())
        log(f"소수점·금액 주문 접수 창 KST {kst_s(s)} ~ {kst_s(e)} · 지금 {'접수 가능' if op else '접수 불가'} · 미국 {'서머타임' if us_dst(time.time()) else '표준시'}")
        return 0
    live = a.live and cfg.get('mode') == 'live' and os.environ.get('USBOT_LIVE_CONFIRM') == 'yes'
    if a.live and not live:
        log('실전 조건 안 맞음 (--live + settings mode=live + USBOT_LIVE_CONFIRM=yes) → 종료'); return 2
    client = TossClient(load_keys(share_runner_key=a.share_runner_key), allow_orders=True) if live else None
    os.makedirs(os.path.dirname(a.db), exist_ok=True)
    ex = UsExecutor(cfg, a.db, client=client, live=live)
    log(f"모드: {'🔴 실전' if ex.live else '🟢 dry (모의 · 주문 API 안 부름)'}")
    if a.flush:
        for r in ex.tick():
            log(r)
    sym, side = (a.buy, 'BUY') if a.buy else (a.sell, 'SELL') if a.sell else (None, None)
    if sym:
        if a.usd is None or a.px is None:
            log('--usd 와 --px 가 필요'); return 2
        log(ex.submit(sym, side, a.usd, a.px))
    w = ex.waiting()
    if w:
        log(f'대기 주문 {len(w)}건: ' + ', '.join(f'{s} {d} ${u:.2f}' for s, d, u in w))
    return 0


if __name__ == '__main__':
    sys.exit(main())
