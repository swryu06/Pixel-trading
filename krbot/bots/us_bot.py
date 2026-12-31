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
- dry 전용 (모의 체결 · 주문 API 안 부름). 실전 주문은 서버 앱만 (core/lock.py 잠금 · --live 는 코드 2).
- 주식팀 종목·국내 종목은 받지 않음. 주문 번호는 'yj-' 로 시작.
- 기존 kr_bot.py (정수 주만) 은 건드리지 않음.

아래쪽 UsV1 = 미국 v1.0 전략 (태민 매수 · 지훈 매도) 모의판. 앱 app/js/stockmock.js 와 같은 규칙.
- 유진 실행기와 장부·설정·주문 번호(sim-us-)를 따로 씀. 유진의 금지 종목 목록은 그대로.

쓰는 법 (krbot/ 에서):
  python3 -m bots.us_bot --window                      # 지금 소수점 주문 접수 창 (KST)
  python3 -m bots.us_bot --buy AAPL --usd 5 --px 200   # 모의 매수 (dry)
  python3 -m bots.us_bot --sell AAPL --usd 5 --px 200  # 모의 매도
  python3 -m bots.us_bot --flush                       # 대기열 처리
  python3 -m bots.us_bot --v1-replay 2026-01-02 2026-12-24   # 미국 v1.0 백테스트 (야후 일봉)
  python3 -m bots.us_bot --v1                          # 미국 v1.0 오늘 모의 한 번 (마감 20분 뒤 판단 · 다음 시가 체결)
"""
import argparse
import datetime as dt
import json
import math
import os
import sqlite3
import sys
import tempfile
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from core import lock  # noqa: E402
from core.toss_client import TossClient, TossError, load_keys, market_of  # noqa: E402

KST = dt.timezone(dt.timedelta(hours=9))
OUT_HOURS = ('amount-order-outside-regular-hours', 'fractional-quantity-outside-regular-hours', 'order-hours-closed')
NOT_SUPPORTED = ('order-type-not-allowed', 'market-not-supported-for-stock', 'invalid-request')  # 금액 주문이 안 됨 → 정수 주로
ALL_INTEGER = ('order-type-not-allowed',)  # 이것만 이번 실행 전체를 정수 주로 · 종목 문제는 그 종목만 · 요청 모양 문제는 그 주문만
BOT = 'yujin_us'  # trade_log · safe_mode 이름 (주식팀 us_v1 과 안 섞임)
SKIP_CASH = 'skipped_insufficient_cash'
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
    return (bool(cal) or wd < 5) and s <= ts < e1 + 3600


def next_window(ts):
    """아직 안 끝난 가장 가까운 평일 접수 창 (start_ts, end_ts). 휴장일은 달력이 있어야 알 수 있음."""
    for i in range(5):
        t = ts + i * 86400
        s, e, _ = frac_window(t)
        off = 4 if us_dst(t) else 5
        if ts < e and (dt.datetime.fromtimestamp(s, dt.timezone.utc) - dt.timedelta(hours=off)).weekday() < 5:
            return s, e
    return 0.0, 0.0


def open_hours_waited(a, b):
    """a~b 사이 시간(시) 중 뉴욕 토·일은 뺌 (주말에 넣은 주문이 월요일 창 전에 버려지지 않게)."""
    n, t = 0.0, a
    while t < b:
        step = min(900.0, b - t)
        off = 4 if us_dst(t) else 5
        if (dt.datetime.fromtimestamp(t, dt.timezone.utc) - dt.timedelta(hours=off)).weekday() < 5:
            n += step
        t += step
    return n / 3600


def kst_s(ts):
    return dt.datetime.fromtimestamp(ts, KST).strftime('%m-%d %H:%M') if ts else '—'


class UsExecutor:
    """주문 실행기. client=None 이면 dry (모의). notify(text) 로 알림."""

    def __init__(self, cfg, db_path=':memory:', client=None, live=False, notify=None, now=time.time, calendar=None, safe=None, logdb=None, quote=None, above=None):
        self.above = above  # above(종목) → 지금 20일선 위인지 (모르면 None) · 기록용
        self.safe = safe  # core.safety.SafeMode (없으면 안 씀) · API 오류 3번 연속 → 이 봇만 매수 정지
        self.logdb = logdb  # core.db.DB (없으면 trade_log 에 안 적음)
        self.quote = quote  # quote(종목) → 지금 가격 (대기 주문을 보낼 때 낡은 가격 대신 · REST)
        self.int_syms, self._q = set(), False
        self.cfg = cfg
        self.lim = cfg.get('limits') or {}
        self.live = bool(live and client is not None and getattr(client, 'allow_orders', False) and not lock.locked())  # 잠금 중엔 언제나 dry
        self.client = client
        self.notify = notify or (lambda t: log('🔔', t))
        self.now = now
        self._cal = calendar  # 시험용: today 달력 dict 를 돌려주는 함수
        self.fractional = bool(cfg.get('fractional', True))
        self.db = sqlite3.connect(db_path)
        self.db.executescript(SCHEMA)
        if cfg.get('paper_cash_usd') is not None:  # 모의 현금 (처음 한 번만 넣음)
            self.db.execute("INSERT OR IGNORE INTO us_cash VALUES ('usd', ?)", (float(cfg['paper_cash_usd']),))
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

    def _ny0(self):
        return ny_ts(ny_date(self.now()), 0, 0)

    def _count_today(self):
        """뉴욕 날짜로 셈 (한국 자정이 장 중간이라 한국 날짜로 세면 한도가 두 배가 됨)."""
        return self.db.execute("SELECT COUNT(*) FROM us_orders WHERE ts>=? AND status NOT IN ('rejected','skipped')", (self._ny0(),)).fetchone()[0]

    def _unsure(self, symbol):
        """오늘 (뉴욕) 결과를 아직 모르는 주문이 있나 → 같은 종목을 또 사지 않음."""
        return self.db.execute("SELECT 1 FROM us_orders WHERE symbol=? AND ts>=? AND status IN ('pending','unknown') LIMIT 1", (symbol, self._ny0())).fetchone() is not None

    def cash(self):
        """쓸 수 있는 달러. None = 잔고를 따지지 않음 (설정 없음). 실전은 토스 매수 가능 금액 (못 읽으면 TossError)."""
        if self.live:
            f = getattr(self.client, 'usd_cash', None)
            return f() if f else None
        r = self.db.execute("SELECT v FROM us_cash WHERE k='usd'").fetchone()
        return r[0] if r else None

    def _pay(self, d):
        if not self.live:
            self.db.execute("UPDATE us_cash SET v=v+? WHERE k='usd'", (d,))

    def _log(self, symbol, side, event, reason, **kw):
        """통합 로그 (kr_bot · us_v1 과 같은 칸). 로그 실패가 주문을 막지 않음."""
        if self.logdb is None:
            return
        try:
            t = dt.datetime.fromtimestamp(self.now(), KST)
            self.logdb.log_trade(ts=t.isoformat(timespec='seconds'), trade_date=ny_date(self.now()), market='us', bot=BOT, mode='live' if self.live else 'dry',
                                 symbol=symbol, currency='USD', side=side, event=event, strategy='yujin_exec', reason_tag=reason, **kw)
        except Exception as e:
            log(f'{symbol} trade_log 못 적음: {type(e).__name__}')

    def _fill(self, symbol, side, qty, usd, fee, sig_px, px, cid, kind):
        """체결 반영: 장부 · 현금 · 통합 로그. usd = 수수료 뺀 값(매도는 받은 돈, 매수는 든 돈)."""
        q0, c0 = self.pos(symbol)
        self._apply(symbol, side, qty, usd)
        self._pay(-usd if side == 'BUY' else usd)
        kw = {}
        try:
            kw = self._mark(symbol, side, px, q0, usd / qty if qty > 0 else 0)
        except Exception as e:  # 기록 실패가 주문을 막지 않음
            log(f'{symbol} MFE/MAE 못 적음: {type(e).__name__}')
        if side == 'SELL':
            basis = c0 * min(1.0, qty / q0) if q0 > 0 else 0.0
            kw.update(pnl=usd - basis, pnl_pct=(usd - basis) / basis * 100 if basis > 0 else None)
        self._log(symbol, side, 'entry' if side == 'BUY' else 'exit', 'yujin_' + side.lower(), qty=qty, signal_px=sig_px, fill_px=px, fee=fee, client_order_id=cid, note=kind, **kw)

    # ── 보유 중 MFE/MAE · 20일선 위 여부 (기록용 · 주문 판단에는 안 씀)
    def _mark(self, symbol, side, px, q0, unit):
        if self.logdb is None or not px:
            return {}
        mode, ts = 'live' if self.live else 'dry', dt.datetime.fromtimestamp(self.now(), KST).isoformat(timespec='seconds')
        k = self.logdb.track_get(BOT, mode, symbol)
        if side == 'BUY':
            up = None
            if self.above:
                try:
                    up = self.above(symbol)
                except Exception:
                    up = None
            if not k or q0 <= 0:
                self.logdb.track_set(BOT, mode, symbol, px, 0.0, 0.0, up, ny_date(self.now()), ts)
            else:  # 더 삼 → 평균 진입가로
                q, c = self.pos(symbol)
                self.logdb.track_set(BOT, mode, symbol, c / q if q > 0 else px, k['mfe_pct'], k['mae_pct'], k['is_above_20ma'], k['entry_date'], ts)
            return {'is_above_20ma': up}
        if not k:
            return {}
        r = (px / k['entry_px'] - 1) * 100
        out = {'mfe_pct': max(k['mfe_pct'], r), 'mae_pct': min(k['mae_pct'], r), 'is_above_20ma': k['is_above_20ma']}
        if self.pos(symbol)[0] <= 0:
            self.logdb.track_del(BOT, mode, symbol)
        return out

    def track(self):
        """들고 있는 종목의 지금 가격으로 MFE/MAE 갱신 (시세 함수가 있을 때만)."""
        if self.logdb is None or not self.quote:
            return
        mode = 'live' if self.live else 'dry'
        for (sym,) in self.db.execute('SELECT symbol FROM us_pos').fetchall():
            k = self.logdb.track_get(BOT, mode, sym)
            try:
                px = float(self.quote(sym)) if k else 0
            except Exception:
                continue
            if px > 0:
                r = (px / k['entry_px'] - 1) * 100
                self.logdb.track_set(BOT, mode, sym, k['entry_px'], max(k['mfe_pct'], r), min(k['mae_pct'], r), k['is_above_20ma'], k['entry_date'], dt.datetime.fromtimestamp(self.now(), KST).isoformat(timespec='seconds'))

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
        if isinstance(usd, bool) or not (isinstance(usd, (int, float)) and math.isfinite(usd) and usd > 0):
            return '금액이 이상함'
        if not (isinstance(px, (int, float)) and math.isfinite(px) and px > 0):
            return '기준 가격 없음'
        if side == 'BUY' and self.safe is not None and not self.safe.can_buy():
            return '안전 모드: 매수 정지 (API 오류 3번 연속 · 사람이 풀어야 함)'
        if side == 'BUY' and usd > float(self.lim.get('max_order_usd', 100)) + 1e-9:
            return f"한 건 한도 ${self.lim.get('max_order_usd', 100)} 넘음"
        if usd < float(self.lim.get('min_order_usd', 1)) - 1e-9 and not (side == 'SELL' and self._is_all(symbol, usd, px)):  # 남은 것 전부 팔기는 최소 금액 아래도 됨
            return f"최소 ${self.lim.get('min_order_usd', 1)} 미만"
        if side == 'BUY' and self._count_today() >= int(self.lim.get('max_orders_per_day', 10)):  # 매도는 한도로 막지 않음
            return '하루 주문 수 한도'
        if side == 'BUY' and self._unsure(symbol):
            return '앞 주문 결과 확인 중 → 같은 종목 매수 안 함 (두 번 사기 방지)'
        return ''

    def _is_all(self, symbol, usd, px):
        have, _ = self.pos(symbol)
        return have > 0 and usd >= have * px * 0.995

    # ── 주문 ──
    def submit(self, symbol, side, usd, px, _queued=False):
        """주문 요청. usd = 달러 금액 · px = 기준 가격 (모의 체결·정수 주 계산용). 돌려줌: dict(status=filled|waiting|skipped|rejected|pending)."""
        symbol, self._q = str(symbol or '').upper(), bool(_queued)
        if self.cfg.get('round_cents') and isinstance(usd, float) and math.isfinite(usd):
            usd = math.floor(usd * 100 + 1e-6) / 100  # 토스에 보내는 값과 같게 센트 아래 버림
        why = self._check(symbol, side, usd, px)
        if why:
            if _queued:
                self.notify(f'🚫 유진 미국 대기 주문 안 보냄: {symbol} {side} · {why}')
            return self._rec(self._cid(symbol or 'X', side if side in ('BUY', 'SELL') else 'X'), symbol, str(side), 'none', usd if isinstance(usd, (int, float)) else 0, 0, px if isinstance(px, (int, float)) else 0, 'rejected', note=why)
        ts, cal = self.now(), self._calendar()
        if side == 'SELL':
            have, _ = self.pos(symbol)
            if have <= 0:
                return self._rec(self._cid(symbol, side), symbol, side, 'none', usd, 0, px, 'rejected', note='장부에 보유 없음 (유진이 산 것만 팖)')
        whole = side == 'SELL' and self._is_all(symbol, usd, px) and abs(have - round(have)) > 1e-6  # 소수 주를 든 채 전량 매도 → 정수로는 다 못 팖
        if (self.fractional and symbol not in self.int_syms) or whole:
            s, e, op = frac_window(ts, cal)
            if not op:
                return self._wait(symbol, side, usd, px, s, e, _queued)
            short = self._short(symbol, side, usd, px)
            return short or self._amount(symbol, side, usd, px)
        if not regular_open(ts, cal):
            s, e, _ = frac_window(ts, cal)
            return self._wait(symbol, side, usd, px, s, e + 3600 if e else 0, _queued)
        return self._short(symbol, side, usd, px) or self._integer(symbol, side, usd, px, '토스가 이 종목 금액 주문을 거부' if symbol in self.int_syms else '정수 주 모드')

    def _short(self, symbol, side, usd, px):
        """매수인데 현금이 모자라면 건너뜀 (줄여서 사지 않음). 괜찮으면 None."""
        if side != 'BUY':
            return None
        try:
            have = self.cash()
        except TossError as e:
            if self.safe is not None:
                self.safe.error(e)
            self.notify(f'⚠ 유진 미국 {symbol}: 달러 잔고를 못 읽음 → 이번 매수 안 함')
            return self._rec(self._cid(symbol, side), symbol, side, 'none', usd, 0, px, 'rejected', note='잔고 조회 실패')
        if have is None or have + 1e-9 >= usd:
            return None
        self.notify(f'⏭ 유진 미국 {symbol} 매수 ${usd:.2f}: 현금 ${have:.2f} 뿐 → 건너뜀')
        self._log(symbol, side, 'skip', SKIP_CASH, signal_px=px, note=f'cash {have:.2f} < {usd:.2f}')
        return self._rec(self._cid(symbol, side), symbol, side, 'none', usd, 0, px, 'skipped', note=f'{SKIP_CASH} · 현금 ${have:.2f}')

    def _wait(self, symbol, side, usd, px, s, e, queued):
        if not queued:
            self.db.execute('INSERT INTO us_queue (ts, symbol, side, usd, px, state, note) VALUES (?,?,?,?,?,?,?)', (self.now(), symbol, side, usd, px, 'waiting', ''))
            self.db.commit()
            if not (self._cal or self.live):  # 달력이 없으면 평일 기준 (주말 창을 알려 주지 않게)
                s, e = next_window(self.now())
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
            qty = math.floor(usd * ((1 - fee) if side == 'BUY' else 1) / fpx * 1e6) / 1e6  # 매도 수수료는 받은 돈에서 뺌 (수량에서 또 빼지 않음)
            if side == 'SELL':
                qty = min(qty, have)
            if not qty > 0:
                return self._rec(cid, symbol, side, 'amount', usd, 0, fpx, 'skipped', note='소수 6자리로도 0주')
            f = usd * fee if side == 'BUY' else qty * fpx * fee
            self._fill(symbol, side, qty, usd if side == 'BUY' else qty * fpx - f, f, px, fpx, cid, 'amount')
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
            fpx = px * (1 - slip)
            f = qty * fpx * float((self.cfg.get('costs') or {}).get('fee_side_pct', 0)) / 100
            self._fill(symbol, 'SELL', have, qty * fpx - f, f, px, fpx, cid, 'fraction_sell')
            return self._rec(cid, symbol, 'SELL', 'fraction_sell', qty * fpx, qty, fpx, 'filled', note='모의 체결 (소수 수량 전량 매도)')
        try:
            oid = self.client.place_order_us_qty(symbol, 'SELL', qty, cid)
        except TossError as e:
            return self._on_error(e, cid, symbol, 'SELL', qty * px, px, 'fraction_sell')
        return self._settle(cid, symbol, 'SELL', 'fraction_sell', qty * px, px, oid)

    def _integer(self, symbol, side, usd, px, why):
        """안전장치: 정수 주(1주 단위)로 전환 · 남는 잔돈은 현금으로 둠."""
        cid = self._cid(symbol, side)
        slip = float((self.cfg.get('costs') or {}).get('slippage_side_pct', 0)) / 100
        fee = float((self.cfg.get('costs') or {}).get('fee_side_pct', 0)) / 100
        if side == 'BUY':
            qty = int(usd / (px * (1 + slip) * (1 + fee)) + 1e-9)  # 수수료까지 넣어도 금액을 안 넘게
        else:
            have, _ = self.pos(symbol)
            qty = int(have + 1e-6) if self._is_all(symbol, usd, px) else min(int(have + 1e-6), int(usd / px + 1e-9))  # 요청 금액보다 많이 팔지 않음
        if qty < 1:
            self.notify(f'⏭ 유진 미국 {symbol} {side}: ${usd:.2f} 로는 1주(${px:.2f})를 못 채움 → 건너뜀 · 현금 유지 ({why})')
            tag = SKIP_CASH if side == 'BUY' else 'skipped_less_than_one_share'
            self._log(symbol, side, 'skip', tag, signal_px=px, note=why)
            return self._rec(cid, symbol, side, 'integer', usd, 0, px, 'skipped', note=f'{tag} · {why}')
        left = usd - qty * px if side == 'BUY' else 0.0
        note = f'정수 주 전환 ({why}) · 잔돈 ${max(0.0, left):.2f} 현금'
        if not self.live:
            fpx = px * (1 + slip if side == 'BUY' else 1 - slip)
            f = qty * fpx * fee
            self._fill(symbol, side, qty, qty * fpx + (f if side == 'BUY' else -f), f, px, fpx, cid, 'integer')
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
            return self._wait(symbol, side, usd, px, s, en, self._q)  # 대기열에서 온 주문이면 새 줄을 또 만들지 않음
        if kind == 'amount' and code in NOT_SUPPORTED:  # 금액 주문 미지원 → 억지로 우회 안 하고 정수 주로
            self._rec(cid, symbol, side, kind, usd, 0, px, 'rejected', note=f'토스: 금액 주문 거부 ({code}) → 정수 주 전환')
            if code in ALL_INTEGER:
                self.fractional = False
            elif code == 'market-not-supported-for-stock':
                self.int_syms.add(symbol)
            who = '이번 실행부터' if code in ALL_INTEGER else f'{symbol} 만' if symbol in self.int_syms else '이 주문만'
            self.notify(f'⚠ 유진 미국: 토스가 달러 금액 주문을 거부 ({code}) → {who} 정수 주로 전환 · 잔돈은 현금')
            if not regular_open(self.now(), self._calendar()):
                s, en, _ = frac_window(self.now(), self._calendar())
                return self._wait(symbol, side, usd, px, s, en + 3600 if en else 0, self._q)
            return self._integer(symbol, side, usd, px, f'토스 거부 {code}')
        st = int(getattr(e, 'status', 0) or 0)
        if (st == 0 and code == 'network') or st >= 500 or code in ('request-in-progress', 'idempotency-key-conflict'):  # 주문이 들어갔는지 모름 → 거절로 적으면 두 번 사게 됨
            self.notify(f'🚨 유진 미국 {symbol} {side} ${usd:.2f}: 답을 못 받음 → 들어갔을 수 있음 · 토스 앱에서 확인 필요 · 오늘 이 종목 새 매수는 멈춤')
            return self._rec(cid, symbol, side, kind, usd, 0, px, 'unknown', note=f'답 못 받음 {st} {code}')
        why = f"토스 거절 {st} {code}"
        self.notify(f'🚨 유진 미국 {symbol} {side} ${usd:.2f}: {why}')
        return self._rec(cid, symbol, side, kind, usd, 0, px, 'rejected', note=why)

    def _settle(self, cid, symbol, side, kind, usd, px, oid, note=''):
        end = self.now() + float(self.lim.get('order_fill_timeout_sec', 30))
        st, err = {}, None
        while True:
            try:
                st = self.client.order_f(oid) or {}
            except TossError as e:
                st, err = {}, e
            if st.get('status') in ('FILLED', 'CANCELED', 'REJECTED') or self.now() >= end:
                break
            time.sleep(1)
        if self.safe is not None:
            if st:
                self.safe.ok()
            elif err is not None:
                self.safe.error(err)
        return self._book(cid, symbol, side, kind, usd, px, oid, st, note)

    def _book(self, cid, symbol, side, kind, usd, px, oid, st, note='', done=(0.0, 0.0), quiet=False):
        """토스가 알려 준 누적 체결에서 아직 안 적은 만큼만 장부에 넣음. done = (이미 적은 수량, 금액)."""
        q, apx = float(st.get('filled_qty') or 0), st.get('avg_px') or px
        amt = float(st.get('filled_usd') or q * apx)
        if q - done[0] > 1e-9:
            fee = 0.0 if done[0] else float(st.get('commission') or 0) + float(st.get('tax') or 0)
            net = amt - done[1] + (fee if side == 'BUY' else -fee)
            self._fill(symbol, side, q - done[0], net, fee, px, apx, cid, kind)
        state = st.get('status')
        status = 'filled' if state == 'FILLED' else 'pending' if state not in ('CANCELED', 'REJECTED') else 'partial' if q > 0 else 'rejected'
        if status != 'filled' and not (quiet and status == 'pending'):
            self.notify(f"⚠ 유진 미국 {symbol} {side}: {'일부만 체결' if status == 'partial' else '체결 확인 안 됨'} ({state or '답 없음'}) · 주문 번호 끝 {cid[-6:]}")
        if done != (0.0, 0.0) or quiet:  # 다시 확인: 처음 적은 시각은 그대로
            self.db.execute('UPDATE us_orders SET qty=?, usd=?, px=?, status=? WHERE cid=?', (max(q, done[0]), amt or usd, apx, status, cid))
            self.db.commit()
            return {'cid': cid, 'symbol': symbol, 'side': side, 'kind': kind, 'usd': amt or usd, 'qty': max(q, done[0]), 'px': apx, 'status': status, 'note': note}
        return self._rec(cid, symbol, side, kind, amt or usd, q, apx, status, order_id=oid, note=note)

    def recheck(self):
        """'pending' 주문을 다시 물어 늦은 체결을 장부에 넣음 (실전만 · 조회만)."""
        out = []
        if not self.live:
            return out
        for cid, symbol, side, kind, usd, qty, px, oid in self.db.execute("SELECT cid, symbol, side, kind, usd, qty, px, order_id FROM us_orders WHERE status='pending' AND order_id<>''").fetchall():
            try:
                st = self.client.order_f(oid) or {}
            except TossError as e:
                if self.safe is not None:
                    self.safe.error(e)
                continue
            r = self._book(cid, symbol, side, kind, usd, px, oid, st, done=(qty, usd if qty > 0 else 0.0), quiet=True)
            if r['status'] != 'pending':
                out.append(r)
        return out

    # ── 대기열 ──
    def tick(self):
        """대기 주문을 접수 창이 열렸으면 보냄. 너무 오래된 것은 버리고 알림."""
        out = self.recheck()
        maxw = float(self.lim.get('queue_max_wait_hours', 30))
        for qid, ts, symbol, side, usd, px in self.db.execute("SELECT id, ts, symbol, side, usd, px FROM us_queue WHERE state='waiting' ORDER BY id").fetchall():
            if open_hours_waited(ts, self.now()) > maxw:
                self.db.execute("UPDATE us_queue SET state='expired' WHERE id=?", (qid,))
                self.db.commit()
                self.notify(f'🗑 유진 미국 대기 주문 버림: {symbol} {side} ${usd:.2f} (너무 오래 기다림)')
                continue
            px2 = self._fresh(symbol, px)
            self.db.execute("UPDATE us_queue SET state='sending' WHERE id=?", (qid,))  # 먼저 적음 (보내다 꺼져도 두 번 안 보냄)
            self.db.commit()
            r = self.submit(symbol, side, usd, px2, _queued=True)
            self.db.execute('UPDATE us_queue SET state=?, note=? WHERE id=?', ('waiting' if r['status'] == 'waiting' else 'sent', r['status'], qid))
            self.db.commit()
            if r['status'] != 'waiting':
                out.append(r)
        return out

    def _fresh(self, symbol, px):
        """보낼 때의 가격 (못 받으면 넣을 때 가격). 접수 창이 닫혀 있으면 묻지 않음."""
        if self.quote is None or not regular_open(self.now(), self._calendar()):
            return px
        try:
            p = self.quote(symbol)
            return float(p) if p and math.isfinite(float(p)) and float(p) > 0 else px
        except Exception as e:
            log(f'{symbol} 지금 가격 못 받음 ({type(e).__name__}) → 넣을 때 가격으로 계산')
            return px

    def waiting(self):
        return self.db.execute("SELECT symbol, side, usd FROM us_queue WHERE state='waiting' ORDER BY id").fetchall()


# ══════════════════════════════════════════════════════════════════════
# 미국 v1.0 전략 모의판 (태민 = 매수 · 지훈 = 매도) · 앱 app/js/stockmock.js 와 같은 규칙
#   금고 30% VOO: 사서 안 팖 · 본진 50% SPXL 3 : TQQQ 2 · 스윙 20% NVDL · 버퍼 0%
#   하루 체크 (미국 마감 20분 뒤 · 체결은 다음 정규장 시가):
#     ① 지훈: 수정 종가 < 200일선 → 전량 매도 (NVDL 은 SPXL 의 200일선을 봄)
#     ② 태민: 수정 종가 ≥ 200일선 (같아도 보유) → 그 칸 대기 현금으로 매수
#     ③ 지훈: ①·② 뒤 모습에서 레버리지(SPXL+TQQQ+NVDL) ≥ 전체 80% → 70% 까지 줄여 차액을 VOO 로
#   모의 전용. 주문은 따로 만든 실행기(sim-us-)의 달러 금액 규칙(접수 창)을 그대로 지남.
# ══════════════════════════════════════════════════════════════════════
V1_BOT = 'us_v1'
V1_STRAT = {'vault': 'v1_vault', 'core': 'v1_core200', 'swing': 'v1_swing_spxl'}
TAG_IN, TAG_OUT, TAG_LOCK, TAG_DCA, TAG_SAFE = 'ma200_above_entry', 'ma200_break', 'lock_80_70', 'vault_dca', 'safe_mode_buy_halt'


def ny_ts(d, h, m):
    """뉴욕 날짜 d 의 h:m (뉴욕 시각) → epoch."""
    y, mo, dd = (int(x) for x in d.split('-'))
    noon = dt.datetime(y, mo, dd, 17, tzinfo=dt.timezone.utc).timestamp()
    off = 4 if us_dst(noon) else 5
    return dt.datetime(y, mo, dd, h, m, tzinfo=dt.timezone.utc).timestamp() + off * 3600


def ny_date(ts):
    off = 4 if us_dst(ts) else 5
    return (dt.datetime.fromtimestamp(ts, dt.timezone.utc) - dt.timedelta(hours=off)).strftime('%Y-%m-%d')


def sma_at(bars, i, n=200, buffer_pct=0.0):
    """앱 smaAt 과 같음: 수정 종가 n일 평균 · 종가 ≥ 평균 (같아도) 이면 보유."""
    if not isinstance(bars, list) or i < n - 1 or i >= len(bars):
        return None
    s = 0.0
    for k in range(i - n + 1, i + 1):
        v = bars[k].get('ac')
        if not (isinstance(v, (int, float)) and v > 0):
            return None
        s += v
    sma, close = s / n, bars[i]['ac']
    line = sma * (1 + buffer_pct / 100) if buffer_pct else sma
    return {'hold': close >= line, 'close': close, 'sma': sma, 'dist_pct': (close / sma - 1) * 100}


def above_ma20(bars, i):
    if i < 19:
        return None
    v = [b.get('ac') for b in bars[i - 19:i + 1]]
    return None if any(not x for x in v) else bars[i]['ac'] > sum(v) / 20


class YahooUS:
    """야후 미국 일봉 (수정 종가 포함). 모의·백테스트 전용."""
    URL = 'https://query1.finance.yahoo.com/v8/finance/chart/{s}?interval=1d&period1={a}&period2={b}'

    def __init__(self, opener=None):
        self._open = opener or urllib.request.urlopen

    def bars(self, sym, start, end):
        a = int(ny_ts(start, 0, 0)) - 320 * 86400  # 200일선용으로 앞쪽을 넉넉히
        b = int(ny_ts(end, 23, 59)) + 86400
        req = urllib.request.Request(self.URL.format(s=sym, a=a, b=b), headers={'User-Agent': 'Mozilla/5.0'})
        with self._open(req, timeout=15) as r:
            j = json.loads(r.read().decode())['chart']['result'][0]
        q = j['indicators']['quote'][0]
        ac = ((j['indicators'].get('adjclose') or [{}])[0] or {}).get('adjclose') or []
        out = {}
        for i, t in enumerate(j.get('timestamp') or []):
            o, c = q['open'][i], q['close'][i]
            if not (o and c and o > 0 and c > 0):
                continue
            d = ny_date(t)
            adj = ac[i] if i < len(ac) and ac[i] and ac[i] > 0 else c
            out[d] = {'d': d, 'o': o, 'h': q['high'][i] or max(o, c), 'l': q['low'][i] or min(o, c), 'c': c, 'ac': adj}
        return [out[d] for d in sorted(out)]


def yahoo_quote(sym, opener=None):
    """지금 가격 하나 (야후 REST · 모의용)."""
    req = urllib.request.Request(f'https://query1.finance.yahoo.com/v8/finance/chart/{sym}?interval=1d&range=1d', headers={'User-Agent': 'Mozilla/5.0'})
    with (opener or urllib.request.urlopen)(req, timeout=10) as r:
        return float(json.loads(r.read().decode())['chart']['result'][0]['meta']['regularMarketPrice'])


def yahoo_above(sym):
    """마지막 확정 종가가 20일선 위인지 (기록용)."""
    d = ny_date(time.time())
    b = [x for x in YahooUS().bars(sym, d, d) if ny_ts(x['d'], 16, 0) <= time.time()]
    return above_ma20(b, len(b) - 1)


class UsV1:
    def __init__(self, cfg, db=None, exec_db=':memory:', notify=None, bot=V1_BOT, safe=None, state=None, file=None):
        # file = 장부 파일. 메모리에서 돌리고 다 끝난 뒤 save() 에서 통째로 바꿔 끼움 → 중간에 꺼져도 장부는 예전 그대로 (반쯤 쓴 장부 없음)
        v = cfg['v1']
        self.v, self.db, self.bot = v, db, bot
        self.notify = notify or (lambda t: log('🔔', t))
        self.split = v['wallets']
        self.ratio = {'vault': v.get('vault') or {'VOO': 1.0}, 'core': v['core'], 'swing': v['swing']}
        self.keys = [(w, s) for w in ('vault', 'core', 'swing') for s in self.ratio[w]]
        self.syms = [s for _, s in self.keys]
        self.lev = [s for w, s in self.keys if w != 'vault']
        self.C = float(v['cost_side_pct']) / 100
        self.min = float(v.get('min_usd', 1))
        self.clock = [0.0]
        # 주식팀 전략용 실행기: 유진 것과 설정·장부·주문 번호가 다름 (유진의 금지 목록은 유진 설정에 그대로)
        self.ex = UsExecutor({'mode': 'dry', 'fractional': True, 'banned_symbols': [], 'client_order_prefix': v.get('client_order_prefix', 'sim-us-'),
                              'limits': {'max_order_usd': 1e9, 'min_order_usd': self.min, 'max_orders_per_day': 10000},
                              'costs': {'fee_side_pct': float(v['cost_side_pct']), 'slippage_side_pct': 0}},
                             exec_db, client=None, live=False, notify=self.notify, now=lambda: self.clock[0], safe=safe)
        self.file = file
        if file and os.path.exists(file):
            src = sqlite3.connect(file)
            try:
                src.backup(self.ex.db)
            finally:
                src.close()
        self.ex.db.execute('CREATE TABLE IF NOT EXISTS us_v1_state (k TEXT PRIMARY KEY, v TEXT)')
        self.st = state or self._load() or self._blank()
        self.events = []
        if file and db is not None:  # 장부가 진실: 장부에 없는 날의 기록(지난번에 저장 전에 꺼짐)은 지우고 다시 만듦 → 두 번 안 적힘
            db.c.execute('DELETE FROM trade_log WHERE bot=? AND trade_date>?', (bot, self.st['last_d']))
            db.c.execute('DELETE FROM us_equity WHERE bot=? AND day>?', (bot, self.st['last_d']))
            db.c.commit()

    # ── 상태 ──
    def _blank(self):
        return {'w': {w: {s: {'cash': 0.0, 'qty': 0.0, 'avg': 0.0} for s in self.ratio[w]} for w in self.ratio}, 'pend': {}, 'px': {}, 'dec': {}, 'a20': {},
                'bh': {s: {'cash': 0.0, 'qty': 0.0} for s in self.syms}, 'deps': 0.0, 'dca_since': '', 'dca_done': [], 'lock': {'n': 0, 'usd': 0.0, 'last': None},
                'trk': {}, 'last_d': '', 'skip_d': {}}

    def _load(self):
        r = self.ex.db.execute("SELECT v FROM us_v1_state WHERE k=?", (self.bot,)).fetchone()
        return json.loads(r[0]) if r else None

    def save(self):
        self.ex.db.execute('INSERT OR REPLACE INTO us_v1_state VALUES (?,?)', (self.bot, json.dumps(self.st)))
        self.ex.db.commit()
        if self.file:
            fd, tmp = tempfile.mkstemp(dir=os.path.dirname(os.path.abspath(self.file)), prefix='.v1-')
            os.close(fd)
            try:
                dst = sqlite3.connect(tmp)
                try:
                    self.ex.db.backup(dst)
                finally:
                    dst.close()
                with open(tmp, 'rb') as f:
                    os.fsync(f.fileno())
                os.replace(tmp, self.file)
            except BaseException:
                if os.path.exists(tmp):
                    os.unlink(tmp)
                raise

    # ── 주식 분할: 야후 옛 값이 통째로 바뀜 → 장부에 적힌 마지막 날 종가와 비교해 수량·평단을 맞춤 ──
    def splits(self, bars_by, idx):
        d, out = self.st['last_d'], []
        for s in self.syms:
            i, old = (idx.get(s) or {}).get(d), self.P(s)
            if i is None or not old > 0:
                continue
            r = old / bars_by[s][i]['c']
            f = next((x for n in range(1, 51) for m in (1, 2, 3) if n != m for x in (n / m, m / n) if abs(r / x - 1) < 0.01), None)
            if abs(r - 1) < 0.15 or f is None:  # 분할 비율(2:1 · 3:2 · 1:10 …)과 딱 맞을 때만
                if abs(r - 1) >= 0.15:
                    self.notify(f'⚠ 미국 v1.0 모의: {s} {d} 종가가 장부와 {(1 / r - 1) * 100:+.0f}% 다름 (분할 비율 아님) → 확인 필요')
                continue
            for w, x in self.keys:
                if x == s:
                    b = self.b(w, s)
                    b['qty'] *= f
                    b['avg'] /= f
            self.st['bh'][s]['qty'] *= f
            for m in (self.st['px'], self.st.get('sig_px') or {}):
                if m.get(s):
                    m[s] /= f
            if self.st['trk'].get(s, {}).get('entry'):
                self.st['trk'][s]['entry'] /= f
            self.ex.db.execute('UPDATE us_pos SET qty=qty*? WHERE symbol=?', (f, s))
            self.ex.db.commit()
            out.append((s, f))
            self.notify(f'✂️ 미국 v1.0 모의: {s} 주식 분할 {f:g}배 → 수량·평단을 맞춤 (자산은 그대로)')
        return out

    def fix_log(self, sp):
        """분할 전 기록을 분할 뒤 단위로 (장부 저장이 끝난 뒤 한 번)."""
        if self.db is None:
            return
        for s, f in sp:
            self.db.c.execute('UPDATE trade_log SET qty=qty*?, signal_px=signal_px/?, fill_px=fill_px/? WHERE bot=? AND symbol=? AND trade_date<=?', (f, f, f, self.bot, s, self.sp_d))
            for r in self.db.c.execute('SELECT day, px FROM us_equity WHERE bot=? AND day<=?', (self.bot, self.sp_d)).fetchall():
                j = json.loads(r[1] or '{}')
                if j.get(s):
                    j[s] /= f
                    self.db.c.execute('UPDATE us_equity SET px=? WHERE bot=? AND day=?', (json.dumps(j), self.bot, r[0]))
        self.db.c.commit()

    def b(self, w, s):
        return self.st['w'][w][s]

    def P(self, s):
        return float(self.st['px'].get(s) or 0)

    def wants(self, w, s):
        if w == 'vault':
            return True
        ref = s if w == 'core' else 'SPXL'  # 스윙은 SPXL 의 200일선만 봄
        return (self.st['dec'].get(ref) or {}).get('hold') is True

    def value(self):
        tot = lev = 0.0
        for w, s in self.keys:
            b = self.b(w, s)
            v = b['qty'] * self.P(s)
            tot += b['cash'] + v
            if s in self.lev:
                lev += v
        bh = sum(h['cash'] + h['qty'] * self.P(s) for s, h in self.st['bh'].items())
        return {'tot': tot, 'lev': lev, 'lev_pct': lev / tot * 100 if tot > 0 else 0.0, 'bh': bh, 'deps': self.st['deps']}

    # ── 입금 (30/50/20 → 본진 3:2) ──
    def deposit(self, usd, sig_d):
        if not usd > 0:
            return
        for w in ('vault', 'core', 'swing'):
            for s, x in self.ratio[w].items():
                a = usd * self.split[w] * x
                self.b(w, s)['cash'] += a
                self.st['bh'][s]['cash'] += a
        self.st['deps'] += usd
        for w, s in self.keys:
            if self.wants(w, s) and self.b(w, s)['cash'] >= self.min:
                self._pend_buy(w, s, sig_d)

    def _pend_buy(self, w, s, sig_d):
        k, p = f'{w}.{s}', self.st['pend'].get(f'{w}.{s}')
        if p and p['act'] == 'sell':
            return
        if p and p['act'] == 'trim':
            p['buy'] = True
            return
        if p and p['act'] == 'buy':
            return
        self.st['pend'][k] = {'act': 'buy', 'sig': sig_d}

    # ── 통합 로그 ──
    def _log(self, d, w, s, side, event, reason, **kw):
        self.events.append({'d': d, 'sym': s, 'side': side, 'event': event, 'reason': reason, **kw})
        if self.db is None:
            return
        try:
            ts = dt.datetime.fromtimestamp(self.clock[0], KST).isoformat(timespec='seconds')
            self.db.log_trade(ts=ts, trade_date=d, market='us', bot=self.bot, mode='dry', symbol=s, currency='USD', side=side, event=event,
                              strategy=V1_STRAT[w], reason_tag=reason, **kw)
        except Exception as e:
            log(f'{s} trade_log 못 적음: {type(e).__name__}')

    # ── 체결 (다음 정규장 시가 · 팔기·줄이기 먼저 → 확정 돈은 금고로 → 사기) ──
    def _sell(self, w, s, qty, px, d, reason, trim=False):
        b = self.b(w, s)
        qty = min(qty, b['qty'])
        if not qty > 0:
            return 0.0
        r = self.ex.submit(s, 'SELL', qty * px, px)
        if r.get('status') != 'filled' or not r.get('qty'):
            return None if r.get('status') == 'waiting' else 0.0
        q = min(float(r['qty']), b['qty'])
        got, basis = q * px * (1 - self.C), b['avg'] * q
        full = r.get('kind') == 'fraction_sell' or b['qty'] - q <= 1e-8
        k = self.st['trk'].get(s) or {}
        self._log(d, w, s, 'SELL', 'exit', reason, qty=q, signal_px=(self.st['sig_px'].get(s) if self.st.get('sig_px') else None) or px, fill_px=px, fee=q * px * self.C,
                  pnl=got - basis, pnl_pct=(got - basis) / basis * 100 if basis > 0 else None, mfe_pct=k.get('mfe'), mae_pct=k.get('mae'),
                  is_above_20ma=k.get('a20'), client_order_id=r.get('cid'))
        b['qty'] = 0.0 if full else b['qty'] - q
        if full:
            b['avg'] = 0.0
            self.st['trk'].pop(s, None)
        b['cash'] += got
        return got

    def _buy(self, w, s, px, d, reason):
        b = self.b(w, s)
        spend = b['cash']
        r = self.ex.submit(s, 'BUY', spend, px)
        if r.get('status') == 'waiting':
            return None
        if r.get('status') != 'filled' or not r.get('qty'):
            if '안전 모드' in str(r.get('note', '')) and self.st['skip_d'].get(s) != d:
                self.st['skip_d'][s] = d
                self._log(d, w, s, 'BUY', 'skip', TAG_SAFE, signal_px=px)
            return False
        q = float(r['qty'])
        if b['qty'] <= 0:
            self.st['trk'][s] = {'entry': px, 'mfe': 0.0, 'mae': 0.0, 'a20': self.st['a20'].get(s), 'd': d}
        b['avg'] = (b['avg'] * b['qty'] + spend) / (b['qty'] + q)
        b['qty'] += q
        b['cash'] = 0.0
        self._log(d, w, s, 'BUY', 'entry', reason, qty=q, signal_px=(self.st.get('sig_px') or {}).get(s) or px, fill_px=px, fee=spend * self.C,
                  is_above_20ma=self.st['a20'].get(s), client_order_id=r.get('cid'))
        return True

    def fill_day(self, d, O):
        """d 날 시가에 체결. O(sym) = 그날 시가 (없으면 None → 그 종목은 다음 장 날로)."""
        self.clock[0] = ny_ts(d, 9, 30) + float(self.v.get('fill_after_open_min', 5)) * 60
        pend, locked, waited = self.st['pend'], 0.0, False
        for k, p in list(pend.items()):
            if p['sig'] >= d or p['act'] not in ('sell', 'trim'):
                continue
            w, s = k.split('.')
            px, b = O(s), self.b(w, s)
            if not (px and px > 0):
                continue
            if p['act'] == 'sell':
                got = self._sell(w, s, b['qty'], px, d, TAG_OUT) if b['qty'] > 0 else 0.0
                if got is None:
                    waited = True
                    continue
                del pend[k]
                continue
            if b['qty'] > 0 and p.get('frac', 0) > 0:
                got = self._sell(w, s, b['qty'] * min(1.0, p['frac']), px, d, TAG_LOCK, trim=True)
                if got is None:
                    waited = True
                    continue
                if got > 0:  # 🔒 확정 돈은 금고로만
                    b['cash'] -= got
                    self.st['w']['vault']['VOO']['cash'] += got
                    locked += got
            if p.get('buy'):
                pend[k] = {'act': 'buy', 'sig': p['sig']}
            else:
                del pend[k]
        if locked > 0:
            L = self.st['lock']
            L['n'] += 1
            L['usd'] += locked
            L['last_fill'] = {'d': d, 'usd': locked}
        for k, p in list(pend.items()):
            if p['act'] != 'buy' or p['sig'] >= d:
                continue
            w, s = k.split('.')
            px = O(s)
            if not (px and px > 0):
                continue
            if self.b(w, s)['cash'] >= self.min:
                r = self._buy(w, s, px, d, (TAG_LOCK if p.get('lock') else TAG_DCA) if w == 'vault' else TAG_IN)
                if r is None:
                    waited = True
                    continue
            del pend[k]
        for s, h in self.st['bh'].items():  # 비교용: 규칙 없이 같은 시가에 사서 들고만
            px = O(s)
            if h['cash'] >= self.min and px and px > 0:
                h['qty'] += h['cash'] * (1 - self.C) / px
                h['cash'] = 0.0
        if waited and self.st.get('wait_d') != d:
            self.st['wait_d'] = d
            self.notify(f'⏳ 미국 v1.0 모의: {d} 주문 접수 시간 밖 → 다음 접수 창까지 대기')

    # ── 마감 판단 ──
    def _plan_bucket(self, w, s, d):
        k, b, pend = f'{w}.{s}', self.b(w, s), self.st['pend']
        p = pend.get(k)
        if not self.wants(w, s):  # ① 200일선 아래 → 전량 매도
            if b['qty'] > 0:
                pend[k] = {'act': 'sell', 'sig': d}
            else:
                pend.pop(k, None)
            return
        if p and p['act'] == 'trim':
            p['buy'] = b['cash'] >= self.min
            return
        if b['cash'] >= self.min:  # ② 위 → 대기 현금으로 매수
            pend[k] = {'act': 'buy', 'sig': p['sig'] if p and p['act'] == 'buy' else d, **({'lock': True} if p and p.get('lock') else {})}
        elif p and p.get('lock'):
            pass
        else:
            pend.pop(k, None)

    def proj(self):
        """다음 시가 뒤 모습 (① 매도 · ② 매수 · 이미 잡힌 줄이기 반영)."""
        tot = lev = 0.0
        for w, s in self.keys:
            b, p = self.b(w, s), self.st['pend'].get(f'{w}.{s}') or {}
            v = b['qty'] * self.P(s)
            tot += b['cash'] + v
            if s not in self.lev:
                continue
            a = p.get('act')
            pv = 0.0 if a == 'sell' else v * (1 - min(1.0, p.get('frac', 0))) if a == 'trim' else v
            if (a == 'buy' or (a == 'trim' and p.get('buy'))) and b['cash'] >= self.min:
                pv += b['cash']
            lev += pv
        return tot, lev

    def lock_plan(self, d):
        """③ 레버리지 ≥ 전체 × 80% (딱 80% 도) → 넘친 돈 = 레버리지 − 전체 × 70%. VOO 는 절대 안 팖."""
        tot, lev = self.proj()
        at, to = float(self.v['lock_at']), float(self.v['lock_to'])
        if not tot > 0 or lev < at * tot - 1e-6:
            return None
        ex = lev - to * tot
        if not ex > 0:
            return None
        pend = self.st['pend']
        lk = [(w, s) for w, s in self.keys if s in self.lev]
        buys = [(w, s) for w, s in lk if (pend.get(f'{w}.{s}') or {}).get('act') == 'buy' and self.b(w, s)['cash'] >= self.min]
        bsum = sum(self.b(w, s)['cash'] for w, s in buys)
        net = min(ex, bsum)
        cut = {f'{w}.{s}': self.b(w, s)['cash'] * net / bsum for w, s in buys} if net > 0 else {}
        rest = ex - net
        keep = [(w, s) for w, s in lk if self.b(w, s)['qty'] > 0 and (pend.get(f'{w}.{s}') or {}).get('act') not in ('sell', 'trim')]
        kv = sum(self.b(w, s)['qty'] * self.P(s) for w, s in keep)
        frac = min(1.0, rest / kv) if rest > 0.005 and kv > 0 else 0.0
        if not frac > 0 and not net > 0:
            return None
        return {'d': d, 'tot': tot, 'lev': lev, 'lev_pct': lev / tot * 100, 'ex': ex, 'net': net, 'cut': cut, 'frac': frac,
                'ks': [f'{w}.{s}' for w, s in keep] if frac > 0 else [], 'parts': {f'{w}.{s}': self.b(w, s)['qty'] * self.P(s) * frac for w, s in keep} if frac > 0 else {}}

    def apply_lock(self, plan, d):
        pend, vault, moved, trims = self.st['pend'], self.st['w']['vault']['VOO'], 0.0, 0
        for k, c in plan['cut'].items():  # ② 매수 줄임 → 그 돈은 금고로
            w, s = k.split('.')
            b, p = self.b(w, s), pend.get(k)
            if not p or p['act'] != 'buy':
                continue
            a = min(c, b['cash'])
            b['cash'] -= a
            vault['cash'] += a
            moved += a
            if b['cash'] < self.min:
                del pend[k]
        for k in plan['ks']:
            w, s = k.split('.')
            b, p = self.b(w, s), pend.get(k)
            if not b['qty'] > 0 or (p and p['act'] in ('sell', 'trim')):
                continue
            pend[k] = {'act': 'trim', 'frac': plan['frac'], 'sig': d, 'buy': False}
            trims += 1
            if p and p['act'] == 'buy' and b['cash'] >= self.min:  # 줄이는 칸은 안 삼 → 남은 매수 돈도 금고로
                vault['cash'] += b['cash']
                moved += b['cash']
                b['cash'] = 0.0
        p = pend.get('vault.VOO')
        pend['vault.VOO'] = {'act': 'buy', 'sig': p['sig'] if p and p['act'] == 'buy' else d, **({'lock': True} if trims > 0 else {})}
        self.st['lock']['last'] = {'d': d, 'ex': plan['ex'], 'lev_pct': plan['lev_pct']}

    def decide(self, d, bars_by, idx):
        st = self.st
        st['sig_px'] = st.get('sig_px') or {}
        for s in self.syms:
            i = (idx.get(s) or {}).get(d)
            if i is None:
                continue
            bar = bars_by[s][i]
            st['px'][s] = bar['c']
            st['sig_px'][s] = bar['c']
            dc = sma_at(bars_by[s], i, int(self.v.get('sma', 200)), float(self.v.get('buffer_pct', 0)))
            if dc:
                st['dec'][s] = {'d': d, **dc}
            st['a20'][s] = above_ma20(bars_by[s], i)
            k = st['trk'].get(s)
            if k and k.get('entry'):
                r = (bar['c'] / k['entry'] - 1) * 100
                k['mfe'], k['mae'] = max(k['mfe'], r), min(k['mae'], r)
        m = float(self.v.get('monthly_deposit_usd') or 0)  # 매달 입금 (켠 뒤부터 · 그달 한 번)
        if m > 0:
            st['dca_since'] = st['dca_since'] or d
            ym = d[:7]
            td = f"{ym}-{int(self.v.get('deposit_day', 1)):02d}"
            if st['dca_since'] < td <= d and ym not in st['dca_done']:
                st['dca_done'] = (st['dca_done'] + [ym])[-36:]
                self.deposit(m, d)
        for w, s in self.keys:  # ① 이탈 매도 · ② 재진입/입금 매수
            self._plan_bucket(w, s, d)
        plan = self.lock_plan(d)  # ③ 가장 나중
        if plan:
            self.apply_lock(plan, d)
        st['last_d'] = d
        v = self.value()
        if self.db is not None:
            self.db.c.execute('INSERT OR REPLACE INTO us_equity VALUES (?,?,?,?,?,?,?)', (self.bot, d, v['tot'], v['bh'], v['deps'], v['lev_pct'], json.dumps(st['px'])))
            self.db.c.commit()
        return {'d': d, 'hold': {s: (st['dec'].get(s) or {}).get('hold') for s in self.syms}, 'pend': {k: p['act'] for k, p in st['pend'].items()}, 'lock': plan, **v}

    # ── 돌리기 ──
    def run(self, bars_by, start, end, now=None, seed=None):
        """start~end (뉴욕 날짜) 의 확정된 일봉을 차례로: 그날 시가 체결 → 마감 판단. 처음이면 시작 돈을 넣음."""
        idx = {s: {b['d']: i for i, b in enumerate(bars_by.get(s) or [])} for s in self.syms}
        final = lambda d: now is None or ny_ts(d, 16, 0) + float(self.v.get('decide_after_close_min', 20)) * 60 <= now  # noqa: E731
        alld = sorted({b['d'] for s in self.syms for b in bars_by.get(s) or [] if final(b['d'])})
        st, out = self.st, []
        self.sp_d, self.sp = st['last_d'], (self.splits(bars_by, idx) if st['last_d'] else [])
        if not st['last_d']:  # 처음: 시작 전 마지막 확정 일봉으로 판단만 하고 시작 돈을 넣음 (지난 날 소급 없음)
            prev = [d for d in alld if d < start]
            if not prev:
                raise RuntimeError('시작 날 앞의 일봉이 없음')
            d0 = prev[-1]
            for s in self.syms:
                i = idx[s].get(d0)
                if i is None:
                    continue
                st['px'][s] = bars_by[s][i]['c']
                st.setdefault('sig_px', {})[s] = bars_by[s][i]['c']
                dc = sma_at(bars_by[s], i, int(self.v.get('sma', 200)), float(self.v.get('buffer_pct', 0)))
                if dc:
                    st['dec'][s] = {'d': d0, **dc}
                st['a20'][s] = above_ma20(bars_by[s], i)
            st['last_d'] = d0
            if float(self.v.get('monthly_deposit_usd') or 0) > 0:
                st['dca_since'] = d0
            self.deposit(float(self.v['seed_usd'] if seed is None else seed), d0)
        for d in alld:
            if d <= st['last_d'] or d < start or d > end:
                continue
            self.fill_day(d, lambda s, d=d: (bars_by[s][idx[s][d]]['o'] if d in idx.get(s, {}) else None))
            out.append(self.decide(d, bars_by, idx))
        return out


def v1_main(a, cfg):
    from core import notify as tg
    from core.db import DB
    from core.safety import SafeMode
    cfg = dict(cfg, v1=dict(cfg['v1']))
    if cfg['v1'].get('mode') != 'dry':
        log('v1 mode 는 dry 만 됩니다 → dry 로 돕니다.')
    if a.seed is not None:
        cfg['v1']['seed_usd'] = a.seed
    if a.monthly is not None:
        cfg['v1']['monthly_deposit_usd'] = a.monthly
    db = DB(a.log_db)
    feed = YahooUS()
    replay = bool(a.v1_replay)
    bot = 'us_v1_replay' if replay else V1_BOT
    safe = SafeMode(db, bot, None if replay else tg.send)
    if a.safe_reset:
        safe.reset(); return 0
    if replay:
        start, end = a.v1_replay
        db.c.execute("DELETE FROM trade_log WHERE bot=?", (bot,))  # 백테스트 줄은 매번 새로 (모의 운영 줄 us_v1 은 안 건드림)
        db.c.execute("DELETE FROM us_equity WHERE bot=?", (bot,))
        db.c.execute("DELETE FROM safe_mode WHERE bot=?", (bot,))
        db.c.commit()
        v1 = UsV1(cfg, db, ':memory:', notify=lambda t: None, bot=bot, safe=safe)
    else:
        now = time.time()
        end = ny_date(now)
        start = ny_date(now - 10 * 86400)
        os.makedirs(os.path.dirname(os.path.abspath(a.v1_db)), exist_ok=True)
        v1 = UsV1(cfg, db, notify=tg.send, bot=bot, safe=safe, file=a.v1_db)
        if v1.st['last_d']:
            start = v1.st['last_d']
    try:
        bars = {s: feed.bars(s, start, end) for s in v1.syms}
        safe.ok()
    except Exception as e:
        safe.error(e)
        log(f'시세 못 받음: {type(e).__name__} → 종료'); return 1
    if not replay and not v1.st['last_d']:
        fin = [b['d'] for b in bars['SPXL'] if ny_ts(b['d'], 16, 20) <= time.time()]
        start = (dt.date.fromisoformat(fin[-1]) + dt.timedelta(days=1)).isoformat() if fin else start
    rows = v1.run(bars, start, end, now=time.time())
    v = v1.value()
    if not replay:
        v1.save()
        v1.fix_log(v1.sp)
        log(f"미국 v1.0 모의 · 마지막 판단 {v1.st['last_d']} · 새로 본 날 {len(rows)}일")
        for w, s in v1.keys:
            dc = v1.st['dec'].get('SPXL' if w == 'swing' else s) or {}
            b = v1.b(w, s)
            log(f"  {s:5s} {'보유' if b['qty'] > 0 else '현금'} ${b['cash'] + b['qty'] * v1.P(s):,.2f}" + (f" · 200일선 {'위' if dc.get('hold') else '아래'} ({dc.get('dist_pct', 0):+.1f}%)" if w != 'vault' and dc else ''))
        for k, p in v1.st['pend'].items():
            log(f"  다음 시가 계획: {k.split('.')[1]} {p['act']}")
    else:
        log(f'미국 v1.0 백테스트 {start} ~ {end} · {len(rows)}거래일 · 시작 ${cfg["v1"]["seed_usd"]:,.0f}' + (f' · 매달 ${cfg["v1"]["monthly_deposit_usd"]:,.0f}' if cfg['v1'].get('monthly_deposit_usd') else ''))
    dep = v['deps'] or 1
    n = lambda tag: sum(1 for e in v1.events if e['reason'] == tag)  # noqa: E731
    log(f"  자산 ${v['tot']:,.2f} ({(v['tot'] / dep - 1) * 100:+.2f}%) · 그냥 들고 있었으면 ${v['bh']:,.2f} ({(v['bh'] / dep - 1) * 100:+.2f}%) · 넣은 돈 ${v['deps']:,.2f}")
    log(f"  레버리지 비중 {v['lev_pct']:.1f}% · 200일선 매수 {n(TAG_IN)} · 이탈 매도 {n(TAG_OUT)} · 🔒 80→70 {v1.st['lock']['n']}번 (${v1.st['lock']['usd']:,.2f} → VOO)")
    return 0


def main(argv=None):
    ap = argparse.ArgumentParser(description='유진 미국 주문 실행 (소수점·달러 금액) · 기본 dry')
    ap.add_argument('--config', default=os.path.join(ROOT, 'config', 'settings_us.json'))
    ap.add_argument('--db', default=os.path.join(ROOT, 'db', 'us_trades.db'))
    ap.add_argument('--window', action='store_true')
    ap.add_argument('--buy'); ap.add_argument('--sell')
    ap.add_argument('--usd', type=float); ap.add_argument('--px', type=float)
    ap.add_argument('--flush', action='store_true')
    ap.add_argument('--safe-reset', action='store_true', help='유진 안전 모드 풀기 (사람이)')
    ap.add_argument('--live', action='store_true', help='쓸 수 없음 (실전 주문은 서버 앱만)')
    ap.add_argument('--v1', action='store_true', help='미국 v1.0 모의 한 번')
    ap.add_argument('--v1-replay', nargs=2, metavar=('START', 'END'), help='미국 v1.0 백테스트 (YYYY-MM-DD 두 개)')
    ap.add_argument('--seed', type=float, help='v1 시작 돈 (달러)')
    ap.add_argument('--monthly', type=float, help='v1 매달 입금 (달러)')
    ap.add_argument('--log-db', default=os.path.join(ROOT, 'db', 'trades.db'), help='통합 로그 trade_log 가 있는 DB')
    ap.add_argument('--v1-db', default=os.path.join(ROOT, 'db', 'us_v1.db'), help='v1 모의 장부')
    a = ap.parse_args(argv)
    if a.live:
        log('--live 는 쓸 수 없음: ' + lock.LOCK_MSG); return 2
    cfg = json.load(open(a.config, encoding='utf-8'))
    if cfg.get('mode') != 'dry':
        log(f"settings mode '{cfg.get('mode')}' 는 무시 → dry (모의) 로만 돕니다.")
    if a.v1 or a.v1_replay:
        return v1_main(a, cfg)
    if a.window:
        s, e, op = frac_window(time.time())
        if not op:
            s, e = next_window(time.time())
        log(f"소수점·금액 주문 접수 창 KST {kst_s(s)} ~ {kst_s(e)} · 지금 {'접수 가능' if op else '접수 불가'} · 미국 {'서머타임' if us_dst(time.time()) else '표준시'}")
        return 0
    if a.db != ':memory:':
        os.makedirs(os.path.dirname(os.path.abspath(a.db)), exist_ok=True)
    from core.db import DB
    from core.safety import SafeMode
    from core import notify as tg
    logdb = DB(':memory:' if a.db == ':memory:' else a.log_db)
    safe = SafeMode(logdb, BOT, tg.send)
    if a.safe_reset:
        safe.reset(); return 0
    ex = UsExecutor(cfg, a.db, client=None, live=False, notify=tg.send, safe=safe, logdb=logdb, quote=yahoo_quote, above=yahoo_above)  # 잠금: 실전 주문 길 없음
    log(f"모드: {'🔴 실전' if ex.live else '🟢 dry (모의 · 주문 API 안 부름)'}")
    if a.flush:
        for r in ex.tick():
            log(r)
        ex.track()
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
