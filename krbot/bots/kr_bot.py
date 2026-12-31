#!/usr/bin/env python3
"""국내 3칸 봇 (KST 08:45~15:30) · dry-run(모의 체결) 전용 · 주문 API 를 부르지 않음.

실전 주문은 서버 앱만 냅니다 (core/lock.py 잠금 · 토큰 충돌 방지). --live 는 코드 2 로 끝납니다.

칸 (config/settings_kr.json)
- breakout (A 돌파): 목표가 = 오늘 시가 + 전일 범위 × K · 현재가 ≥ 목표가면 매수 (하루 1번) · 15:20 전량 매도
- ma20_swing (B 스윙): 어제 종가가 20MA 위로 올라섬 → 오늘 시가 매수 · 장중 익절/손절 · 어제 종가 < 20MA → 오늘 시가 매도
- 1주도 못 살 돈이면 에러 아님 → trades 에 event='skip', reason_tag='skipped_insufficient_cash' 로 정상 기록
- 매달 첫 거래일 장 전: 주식이 없는(현금인) 칸끼리만 현금을 비중대로 다시 나눔 · 주식을 든 칸은 건드리지 않음
- 안전 모드: 시세·API 오류 3번 연속 → 새 매수만 멈춤 (reason_tag='safe_mode_buy_halt' 로 기록) · 매도는 계속 · 알림 1번
- 통합 로그 trade_log (market='kr'): 신호가·체결가·슬리피지·수수료·20일선 위 여부·MFE/MAE

실행
  python3 -m bots.kr_bot                       # dry-run, 오늘 장 (야후 시세)
  python3 -m bots.kr_bot --replay 2026-12-28   # dry-run, 그날 일봉으로 장중을 흉내 (네트워크: 야후만 · 장부는 db/replay.db 로 따로)
  python3 -m bots.kr_bot --data toss           # dry-run, 토스 시세 (전용 키 필요)
  python3 -m bots.kr_bot --safe-reset          # 안전 모드 풀기 (사람이)
"""
import argparse
import datetime as dt
import json
import math
import os
import sys
import time
import urllib.request
from zoneinfo import ZoneInfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

from core import lock, notify as tg  # noqa: E402
from core.db import DB  # noqa: E402
from core.safety import SafeMode  # noqa: E402
from core.toss_client import TossClient, TossError, currency_of, load_keys  # noqa: E402

KST = ZoneInfo('Asia/Seoul')
SKIP_CASH = 'skipped_insufficient_cash'
SKIP_SAFE = 'safe_mode_buy_halt'
BOT = 'kr_bot'


def hm(s):
    h, m = s.split(':')
    return dt.time(int(h), int(m))


def log(msg):
    print(dt.datetime.now(KST).strftime('%H:%M:%S'), msg, flush=True)


# ── 시세 ──────────────────────────────────────────────
class YahooFeed:
    """야후 일봉·현재가 (.KS). 실시간이 아닐 수 있음 → dry-run 전용."""
    URL = 'https://query1.finance.yahoo.com/v8/finance/chart/{s}.KS?interval={i}&range={r}'

    def __init__(self, opener=None):
        self._open = opener or urllib.request.urlopen

    def _get(self, sym, interval, rng):
        req = urllib.request.Request(self.URL.format(s=sym, i=interval, r=rng), headers={'User-Agent': 'Mozilla/5.0'})
        with self._open(req, timeout=10) as r:
            return json.loads(r.read().decode())['chart']['result'][0]

    def daily(self, sym, before):
        j = self._get(sym, '1d', '6mo')
        q = j['indicators']['quote'][0]
        out = []
        for t, o, h, l, c in zip(j['timestamp'], q['open'], q['high'], q['low'], q['close']):
            d = dt.datetime.fromtimestamp(t, KST).date().isoformat()
            if None not in (o, h, l, c) and d < before:
                out.append((d, o, h, l, c))
        return out

    def price(self, sym, now):
        m = self._get(sym, '1m', '1d')['meta']
        if now is not None and dt.datetime.fromtimestamp(m['regularMarketTime'], KST).date() != now.date():
            return None  # 오늘 값이 아직 없음 (장 전 · 휴장) → 어제 값을 오늘 시가로 착각하지 않게
        return float(m['regularMarketPrice'])

    def open_px(self, sym, day):
        j = self._get(sym, '1d', '5d')
        for t, o in zip(j.get('timestamp') or [], j['indicators']['quote'][0].get('open') or []):
            if o and dt.datetime.fromtimestamp(t, KST).date().isoformat() == day:
                return float(o)
        return None


class TossFeed:
    def __init__(self, client):
        self.c = client

    def daily(self, sym, before):
        return [r for r in self.c.daily_candles(sym, 60) if r[0] < before]

    def price(self, sym, now):
        return self.c.prices([sym])[sym]

    def open_px(self, sym, day):
        return next((r[1] for r in self.c.daily_candles(sym, 5) if r[0] == day and r[1]), None)


class ReplayFeed:
    """하루 일봉(O,H,L,C)으로 장중 경로를 만듦: 09:00 시가 → (양봉: 저가→고가 / 음봉: 고가→저가) → 15:20 종가."""

    def __init__(self, base, day, bars=None):
        self.base, self.day = base, day
        self.bars = bars or {}

    def daily(self, sym, before):
        return [r for r in self.base.daily(sym, '9999-12-31') if r[0] < before]

    def _bar(self, sym):
        if sym not in self.bars:
            b = [r for r in self.base.daily(sym, '9999-12-31') if r[0] == self.day]
            if not b:
                raise RuntimeError(f'{sym} {self.day} 일봉 없음')
            self.bars[sym] = b[0]
        return self.bars[sym]

    def price(self, sym, now):
        _, o, h, l, c = self._bar(sym)
        t = now.time()
        a, b = (l, h) if c >= o else (h, l)
        if t < dt.time(10, 0):
            return o
        if t < dt.time(11, 30):
            return a
        if t < dt.time(13, 30):
            return b
        return c


# ── 체결 ──────────────────────────────────────────────
class PaperBroker:
    """모의 체결: 시장가를 현재가 ± 슬리피지로 즉시 체결 · 수수료·거래세 반영 · 네트워크 없음."""
    live = False

    def __init__(self, costs):
        self.fee = costs['fee_side_pct'] / 100
        self.slip = costs['slippage_side_pct'] / 100

    def execute(self, ticker, side, qty, px, tax_pct, client_order_id):
        fill = px * (1 + self.slip) if side == 'BUY' else px * (1 - self.slip)
        gross = fill * qty
        comm = gross * self.fee
        tax = gross * tax_pct / 100 if side == 'SELL' else 0.0
        return {'status': 'FILLED', 'filled_qty': qty, 'avg_px': fill, 'commission': comm, 'tax': tax, 'toss_order_id': None}


class LiveBroker:
    live = True

    def __init__(self, client, timeout):
        if lock.locked():  # 실전 주문은 서버 앱만
            raise RuntimeError(lock.LOCK_MSG)
        self.c, self.timeout = client, timeout

    def execute(self, ticker, side, qty, px, tax_pct, client_order_id):
        oid = self.c.place_order(ticker, side, qty, 'KRW', client_order_id)
        t0 = time.time()
        st = {'status': 'SENT'}
        while time.time() - t0 < self.timeout:
            st = self.c.order(oid)
            if st['status'] in ('FILLED', 'CANCELED', 'REJECTED'):
                break
            time.sleep(1)
        st['toss_order_id'] = oid
        return st


# ── 봇 ────────────────────────────────────────────────
class KrBot:
    def __init__(self, cfg, db, feed, broker, mode, clock, safe=None, notify=None):
        if lock.locked() and (mode != 'dry' or getattr(broker, 'live', False)):
            raise RuntimeError(lock.LOCK_MSG)
        self.cfg, self.db, self.feed, self.broker, self.mode, self.clock = cfg, db, feed, broker, mode, clock
        self.safe = safe or SafeMode(db, BOT, notify or (lambda t: log('🔔 ' + str(t))), now=clock)
        self.sch = {k: hm(v) for k, v in cfg['schedule_kst'].items() if k != 'poll_sec'}
        self.fee = cfg['costs']['fee_side_pct'] / 100
        self.slip = cfg['costs']['slippage_side_pct'] / 100
        self.sleeves = {}
        saved = db.load_sleeves(mode)
        for s in cfg['sleeves']:
            t = s['ticker']
            st = saved.get(t) or {'ticker': t, 'cash_krw': cfg['seed_krw'] * s['weight'], 'qty': 0, 'entry_px': None, 'cost_krw': None, 'pending': None, 'last_close': None}
            st['cfg'] = s
            st['_trk'] = db.track_get(BOT, mode, t) if st['qty'] > 0 else None
            self.sleeves[t] = st
        self._retire(saved)
        self.run_id = None
        self.day = None
        self.today = {}
        self.late = False      # 장 시작 뒤에 켜짐
        self.seen = False      # 오늘 값을 한 번이라도 받음 (끝까지 못 받으면 휴장)
        self._bad = {}         # 종목별 연속 시세 오류
        self._fault_at = None  # 안전 모드에 센 마지막 시각 (1분에 한 번만)

    def _retire(self, saved):
        """설정에서 뺀 칸(한미반도체 · 2026-12-29)의 모의 돈을 주식 없는 칸끼리 비중대로 나눔 (모의 주식이 남았으면 마지막 값으로 정리한 것으로 침)."""
        gone = [s for t, s in saved.items() if t not in self.sleeves and (s['cash_krw'] or s['qty'])]
        if not gone:
            return
        cash = sum(s['cash_krw'] + s['qty'] * (s.get('last_close') or s.get('entry_px') or 0) for s in gone)
        to = [s for s in self.sleeves.values() if s['qty'] == 0]
        pool, base = (cash + sum(s['cash_krw'] for s in to), 0) if to else (cash, 1)
        to = to or list(self.sleeves.values())
        w = sum(s['cfg']['weight'] for s in to)
        with self.db.c:  # 한 번에 (중간에 꺼져도 돈이 두 번 안 더해짐)
            for s in to:
                s['cash_krw'] = s['cash_krw'] * base + pool * s['cfg']['weight'] / w
                self.db.c.execute('INSERT OR IGNORE INTO sleeve_state (ticker, mode, cash_krw, qty, updated_at) VALUES (?,?,0,0,?)', (s['ticker'], self.mode, self.ts()))
                self.db.c.execute('UPDATE sleeve_state SET cash_krw=? WHERE ticker=? AND mode=?', (s['cash_krw'], s['ticker'], self.mode))
            for s in gone:
                self.db.c.execute('DELETE FROM sleeve_state WHERE ticker=? AND mode=?', (s['ticker'], self.mode))
                self.db.c.execute('DELETE FROM pos_track WHERE bot=? AND mode=? AND symbol=?', (BOT, self.mode, s['ticker']))
        log(f"뺀 칸 {', '.join(s['ticker'] for s in gone)} 의 모의 돈 {cash:,.0f}원 → 남은 칸으로")

    # 공통
    def now(self):
        return self.clock()

    def ts(self):
        return self.now().isoformat(timespec='seconds')

    def tax_pct(self, s):
        return float(s['cfg'].get('sell_tax_pct', 0.0))

    def save(self, t):
        self.db.save_sleeve(self.mode, self.sleeves[t], self.ts())

    def need_for_one(self, px):
        return px * (1 + self.slip) * (1 + self.fee)

    # 안전 모드 · 통합 로그 (매매 규칙은 안 바꿈)
    def _fault(self, e, quote=False):
        try:
            if quote:  # 시세가 통째로 끊긴 것은 1분에 한 번만 셈 → 3분 이어지면 정지 (잠깐 끊김에 안 멈춤)
                if self._fault_at and (self.now() - self._fault_at).total_seconds() < 60:
                    return
                self._fault_at = self.now()
            self.safe.error(e)
        except Exception:
            pass

    def _ok(self):
        try:
            self.safe.ok()
        except Exception:
            pass

    def _tl(self, t, event, reason, **kw):
        try:
            s = self.sleeves[t]
            self.db.log_trade(ts=self.ts(), trade_date=self.day, market='kr', bot=BOT, mode=self.mode, symbol=t, currency='KRW', event=event,
                              strategy=s['cfg']['strategy']['type'], reason_tag=reason, **kw)
        except Exception as e:  # 로그 실패가 매매를 막으면 안 됨
            log(f'{t} trade_log 못 적음: {type(e).__name__}')

    def _track(self, t, px):
        """보유 중 최고/최저 수익 % (체결 진입가 기준)."""
        s = self.sleeves[t]
        k = s.get('_trk')
        if s['qty'] <= 0 or not k or not k.get('entry_px') or not px:
            return
        r = (px / k['entry_px'] - 1) * 100
        if r > k['mfe_pct'] or r < k['mae_pct']:
            k['mfe_pct'], k['mae_pct'] = max(k['mfe_pct'], r), min(k['mae_pct'], r)
            self.db.track_set(BOT, self.mode, t, k['entry_px'], k['mfe_pct'], k['mae_pct'], k.get('is_above_20ma'), k.get('entry_date'), self.ts())

    def _order(self, t, side, qty, px, reason):
        s = self.sleeves[t]
        lim = self.cfg['limits']
        n = self.db.orders_today(self.day, self.mode)
        if side == 'BUY' and n >= lim['max_orders_per_day']:  # 매도는 한도로 막지 않음
            log(f'{t} 하루 주문 한도 → 안 삼'); return None
        if side == 'BUY' and qty * px > lim['max_order_krw']:
            log(f'{t} 1회 주문 한도 초과 → 안 냄'); return None
        cid = f"kr{self.mode[0]}-{self.day.replace('-', '')}-{t}-{side[0]}{n + 1:02d}-{self.run_id}"[:36]
        oid = self.db.add_order(run_id=self.run_id, ts=self.ts(), mode=self.mode, ticker=t, side=side, order_type='MARKET', qty=qty,
                                client_order_id=cid, status='SENT', reason=reason)
        try:
            f = self.broker.execute(t, side, qty, px, self.tax_pct(s), cid)
        except TossError as e:
            self.db.update_order(oid, status='UNKNOWN'); log(f'{t} 주문 오류 {e.status} {e.code}'); self._fault(e); return None
        self.db.update_order(oid, status=f['status'], toss_order_id=f.get('toss_order_id'), filled_qty=f.get('filled_qty', 0), avg_px=f.get('avg_px'),
                             commission_krw=f.get('commission', 0), tax_krw=f.get('tax', 0))
        if not f.get('filled_qty'):
            return None
        f['order_id'] = oid
        return f

    def buy(self, t, px, reason):
        s = self.sleeves[t]
        if s['qty'] > 0:  # 이미 들고 있으면 안 삼 (장부 수량을 덮어쓰지 않게)
            return False
        if not self.safe.can_buy():  # 안전 모드: 새 매수만 멈춤 (매도는 계속)
            if not self.db.has_trade(self.day, self.mode, t, 'skip', SKIP_SAFE):
                self.db.add_trade(run_id=self.run_id, ts=self.ts(), trade_date=self.day, mode=self.mode, ticker=t, strategy=s['cfg']['strategy']['type'],
                                  event='skip', reason_tag=SKIP_SAFE, qty=0, price=px, cash_krw=s['cash_krw'])
                self._tl(t, 'skip', SKIP_SAFE, side='BUY', signal_px=px, is_above_20ma=self.today.get(t, {}).get('above_ma'), note=reason)
                log(f'{t} 안전 모드 → 매수 안 함 ({SKIP_SAFE})')
            return False
        qty = int(s['cash_krw'] // self.need_for_one(px))
        if qty <= 0:
            if not self.db.has_trade(self.day, self.mode, t, 'skip', SKIP_CASH):
                self.db.add_trade(run_id=self.run_id, ts=self.ts(), trade_date=self.day, mode=self.mode, ticker=t, strategy=s['cfg']['strategy']['type'],
                                  event='skip', reason_tag=SKIP_CASH, qty=0, price=px, cash_krw=s['cash_krw'], need_krw=self.need_for_one(px))
                self._tl(t, 'skip', SKIP_CASH, side='BUY', signal_px=px, is_above_20ma=self.today.get(t, {}).get('above_ma'), note=reason)
                log(f'{t} 현금 {s["cash_krw"]:,.0f}원 < 1주 {self.need_for_one(px):,.0f}원 → {SKIP_CASH}')
            return False
        f = self._order(t, 'BUY', qty, px, reason)
        if not f:
            return False
        q = f['filled_qty']
        cost = f['avg_px'] * q + f['commission']
        s.update(qty=q, entry_px=f['avg_px'], cost_krw=cost, cash_krw=s['cash_krw'] - cost)
        self.db.add_trade(run_id=self.run_id, ts=self.ts(), trade_date=self.day, mode=self.mode, ticker=t, strategy=s['cfg']['strategy']['type'],
                          event='entry', reason_tag=reason, qty=q, price=f['avg_px'], cash_krw=s['cash_krw'], order_id=f['order_id'])
        self.save(t)
        above = self.today.get(t, {}).get('above_ma')
        r0 = (px / f['avg_px'] - 1) * 100 if f['avg_px'] else 0.0
        s['_trk'] = {'entry_px': f['avg_px'], 'mfe_pct': r0, 'mae_pct': r0, 'is_above_20ma': above, 'entry_date': self.day}
        self.db.track_set(BOT, self.mode, t, f['avg_px'], r0, r0, above, self.day, self.ts())
        self._tl(t, 'entry', reason, side='BUY', qty=q, signal_px=px, fill_px=f['avg_px'], fee=f['commission'], is_above_20ma=above)
        log(f'{t} 매수 {q}주 @ {f["avg_px"]:,.0f} ({reason})')
        return True

    def sell(self, t, px, reason):
        s = self.sleeves[t]
        if s['qty'] <= 0:
            return False
        self._track(t, px)
        f = self._order(t, 'SELL', s['qty'], px, reason)
        if not f:
            return False
        q = f['filled_qty']
        got = f['avg_px'] * q - f['commission'] - f['tax']
        part = q / s['qty']
        cost = (s['cost_krw'] or 0) * part
        pnl = got - cost
        s['cash_krw'] += got
        s['qty'] -= q
        s['cost_krw'] = (s['cost_krw'] or 0) - cost
        if s['qty'] == 0:
            s.update(entry_px=None, cost_krw=None)
        self.db.add_trade(run_id=self.run_id, ts=self.ts(), trade_date=self.day, mode=self.mode, ticker=t, strategy=s['cfg']['strategy']['type'],
                          event='exit', reason_tag=reason, qty=q, price=f['avg_px'], cash_krw=s['cash_krw'], pnl_krw=pnl,
                          pnl_pct=(pnl / cost * 100) if cost else None, order_id=f['order_id'])
        self.save(t)
        k = s.get('_trk') or {}
        self._tl(t, 'exit', reason, side='SELL', qty=q, signal_px=px, fill_px=f['avg_px'], fee=f['commission'] + f['tax'], pnl=pnl,
                 pnl_pct=(pnl / cost * 100) if cost else None, mfe_pct=k.get('mfe_pct'), mae_pct=k.get('mae_pct'), is_above_20ma=k.get('is_above_20ma'))
        if s['qty'] == 0:
            s['_trk'] = None
            self.db.track_del(BOT, self.mode, t)
        log(f'{t} 매도 {q}주 @ {f["avg_px"]:,.0f} ({reason}) 손익 {pnl:+,.0f}원')
        return True

    # 장 전
    def preopen(self):
        self.day = self.now().date().isoformat()
        self.run_id = self.db.start_run(self.ts(), self.mode, self.day)
        self.late = self.now().time() > (dt.datetime.combine(self.now().date(), self.sch['open']) + dt.timedelta(minutes=2)).time()
        old = self.db.kv_get(f'kr_today:{self.mode}', {}) or {}
        self._old = old.get('t') or {} if old.get('day') == self.day else {}
        for t in self.sleeves:
            self._prep(t)
        self.rebalance()
        log(f'장 전 준비 끝 ({self.day}, {self.mode}{" · 장중에 켜짐" if self.late else ""})')

    def _save_today(self):
        self.db.kv_set(f'kr_today:{self.mode}', {'day': self.day, 't': {t: {k: d[k] for k in ('done', 'target', 'opened')} for t, d in self.today.items() if not d.get('noday')}})

    def _prep(self, t):
        """한 칸의 장 전 준비. 일봉을 못 받으면 그 칸만 매수 없이 두고 1분마다 다시 (매도는 그대로 됨)."""
        s = self.sleeves[t]
        try:
            bars = self.feed.daily(t, self.day)
            if len(bars) < 21:
                raise RuntimeError(f'일봉 부족 ({len(bars)})')
        except Exception as e:
            if t not in self.today:
                log(f'{t} 일봉 못 받음: {type(e).__name__} → 이 칸은 매수 없이 두고 다시 시도')
            self.today[t] = {'range': 0, 'above_ma': None, 'done': True, 'target': None, 'opened': False, 'noday': self.now()}
            return False
        closes = [b[4] for b in bars]
        ma = sum(closes[-20:]) / 20
        prev = bars[-1]
        self.today[t] = {'range': prev[2] - prev[3], 'above_ma': prev[4] > ma, 'done': False, 'target': None, 'opened': False, **self._old.get(t, {})}  # 장중에 다시 켜면 오늘 것 이어서
        s['last_close'] = prev[4]
        if s['cfg']['strategy']['type'] == 'ma20_swing':  # B 신호는 일봉에서 매번 다시 계산 (재시작·첫 실행에도 안 놓침)
            ma_prev = sum(closes[-21:-1]) / 20
            above, above_prev = prev[4] > ma, closes[-2] > ma_prev
            s['pending'] = 'sell_open' if s['qty'] > 0 and not above else 'buy_open' if s['qty'] == 0 and above and not above_prev else None
        self.save(t)
        return True

    def rebalance(self):
        mon = self.day[:7]
        if self.db.rebalanced(self.mode, mon):
            return
        flat = [s for s in self.sleeves.values() if s['qty'] == 0]
        pool = sum(s['cash_krw'] for s in flat)
        wsum = sum(s['cfg']['weight'] for s in flat)
        if not flat or wsum <= 0:
            return
        detail = {}
        for s in flat:
            new = pool * s['cfg']['weight'] / wsum
            detail[s['ticker']] = [round(s['cash_krw']), round(new)]
            s['cash_krw'] = new
            self.save(s['ticker'])
        self.db.add_rebalance(self.ts(), self.mode, mon, detail)
        log(f'월 리밸런싱 {mon}: {detail}')

    # 장중
    def tick(self):
        now = self.now().time()
        if now < self.sch['open']:
            return
        errs, good = [], 0
        P = {}
        for t in self.sleeves:  # 시세를 먼저 모두 받음 → 안전 모드는 틱마다 한 번만 셈
            try:
                P[t] = self.feed.price(t, self.now())
                good += 1
                if self._bad.pop(t, 0) >= 3:
                    log(f'{t} 시세 돌아옴')
            except Exception as e:
                errs.append(e)
                self._bad[t] = self._bad.get(t, 0) + 1
                log(f'{t} 시세 오류: {type(e).__name__}')
        if good:
            self._ok()
            for t, n in self._bad.items():  # 한 종목만 계속 안 됨 → 그 칸만 못 사고 못 팖 (알림 한 번 · 다른 칸은 그대로)
                if n == 3:
                    self.safe.notify(f'⚠ {BOT} {t} 시세가 3번 연속 안 옴 → 이 칸은 값이 돌아올 때까지 쉼' + (' · 들고 있음' if self.sleeves[t]['qty'] > 0 else ''))
        elif errs:
            self._fault(errs[-1], quote=True)
        for t, s in self.sleeves.items():
            st = s['cfg']['strategy']
            px = P.get(t)
            if px is None or px <= 0:
                continue
            self.seen = True
            if self.today[t].get('noday') and (self.now() - self.today[t]['noday']).total_seconds() >= 60:
                self.late = self.late or now > self.sch['open']
                self._prep(t)
            d = self.today[t]
            s['last_px'] = px
            self._track(t, px)
            if not d['opened'] and not d.get('noday'):
                d['opened'] = True
                if st['type'] == 'breakout':
                    o = None
                    try:
                        f = getattr(self.feed, 'open_px', None)
                        o = f(t, self.day) if f else None
                    except Exception as e:
                        log(f'{t} 시가 못 받음: {type(e).__name__}')
                    if o is None and self.late:
                        d['done'] = True  # 장중에 켰는데 오늘 시가를 모름 → 지금 값을 시가로 치지 않고 오늘은 안 삼
                    d['target'] = (o or px) + d['range'] * st['k']
                    if self.late and px >= d['target']:
                        d['done'] = True  # 켜기 전에 이미 넘음 → 늦게 따라 사지 않음
                    if st.get('ma20_filter') and not d['above_ma']:
                        d['done'] = True
                elif s.get('pending') == 'sell_open' and s['qty'] > 0:
                    s['pending'] = None; self.sell(t, px, 'ma20_break')
                elif s.get('pending') == 'buy_open' and s['qty'] == 0 and self.late:
                    s['pending'] = None  # 시가를 놓침 → 안 삼
                elif s.get('pending') == 'buy_open' and s['qty'] == 0:
                    s['pending'] = None
                    self._save_today()  # 산 뒤 적기 전에 꺼져도 다시 안 사게 먼저 적음
                    if not self.buy(t, px, 'ma20_cross_up'):
                        self.save(t)
            if st['type'] == 'breakout':
                if s['qty'] > 0 and now >= self.sch['breakout_exit']:
                    self.sell(t, px, 'close_1520')
                elif not d['done'] and now < self.sch['breakout_exit'] and d['range'] > 0 and px >= d['target']:
                    d['done'] = True
                    self._save_today()
                    self.buy(t, px, 'breakout_entry')
            elif s['qty'] > 0 and s.get('entry_px'):
                stop = s['entry_px'] * (1 - st['stop_loss_pct'] / 100)
                take = s['entry_px'] * (1 + st['take_profit_pct'] / 100)
                if px <= stop:
                    self.sell(t, px, 'stop_loss')
                elif px >= take:
                    self.sell(t, px, 'take_profit')
        self._save_today()

    # 장 마감 뒤
    def close(self, closes=None):
        """closes: {ticker: 오늘 종가} (없으면 현재가). 다음 날 B 신호를 만들고 하루 자산을 기록."""
        tot = 0.0
        for t, s in self.sleeves.items():
            c = (closes or {}).get(t)
            if not c:
                try:
                    c = self.feed.price(t, self.now())
                except Exception as e:  # 한 칸 시세가 안 돼도 하루 자산 줄은 남김
                    log(f'{t} 종가 못 받음: {type(e).__name__} → 마지막 값으로')
            c = c or s.get('last_px') or s.get('last_close') or s.get('entry_px') or 0.0
            st = s['cfg']['strategy']
            if st['type'] == 'breakout' and s['qty'] > 0:  # 15:20 못 판 경우 안전하게 정리
                self.sell(t, c, 'close_1520')
            prev_closes = []
            if st['type'] == 'ma20_swing':
                try:
                    prev_closes = [b[4] for b in self.feed.daily(t, self.day)][-20:]
                except Exception as e:  # 다음 날 장 전에 일봉으로 다시 셈
                    log(f'{t} 일봉 못 받음: {type(e).__name__}')
            if len(prev_closes) == 20:
                closes_all = prev_closes[1:] + [c]
                ma_today = sum(closes_all) / 20
                ma_prev = sum(prev_closes) / 20
                above_today, above_prev = c > ma_today, prev_closes[-1] > ma_prev
                s['pending'] = None
                if s['qty'] > 0 and c < ma_today:
                    s['pending'] = 'sell_open'
                elif s['qty'] == 0 and above_today and not above_prev:
                    s['pending'] = 'buy_open'
            s['last_close'] = c
            eq = s['cash_krw'] + s['qty'] * c
            tot += eq
            self.db.set_equity(self.day, self.mode, t, eq)
            self.save(t)
        self.db.set_equity(self.day, self.mode, '*', tot)
        self.db.end_run(self.run_id, self.ts())
        log(f'마감: 합계 {tot:,.0f}원 · 다음 날 대기 ' + ', '.join(f"{t}:{s['pending']}" for t, s in self.sleeves.items() if s.get('pending')))
        return tot


# ── 실행 ──────────────────────────────────────────────
def load_cfg(path):
    cfg = json.load(open(path, encoding='utf-8'))
    w = sum(s['weight'] for s in cfg['sleeves'])
    if abs(w - 1) > 1e-6:
        raise ValueError(f'비중 합이 1이 아님 ({w})')
    for s in cfg['sleeves']:
        if currency_of(s['ticker']) != 'KRW':
            raise ValueError('kr_bot 은 국내(원화) 종목만')
    return cfg


def replay(cfg, db, day, base_feed=None):
    """dry-run 하루 흉내: 08:45 → 15:30 을 poll 간격으로 빠르게 돌림."""
    feed = ReplayFeed(base_feed or YahooFeed(), day)
    t = [dt.datetime.combine(dt.date.fromisoformat(day), dt.time(8, 45), KST)]
    bot = KrBot(cfg, db, feed, PaperBroker(cfg['costs']), 'dry', lambda: t[0])
    bot.preopen()
    end = dt.datetime.combine(t[0].date(), hm(cfg['schedule_kst']['end']), KST)
    while t[0] < end:
        bot.tick()
        t[0] += dt.timedelta(minutes=5)
    return bot, bot.close({k: feed._bar(k)[4] for k in bot.sleeves})


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument('--config', default=os.path.join(ROOT, 'config', 'settings_kr.json'))
    ap.add_argument('--db', help='기본 db/trades.db (--replay 는 db/replay.db)')
    ap.add_argument('--data', choices=['yahoo', 'toss'], default='yahoo')
    ap.add_argument('--replay', metavar='YYYY-MM-DD')
    ap.add_argument('--live', action='store_true', help='쓸 수 없음 (실전 주문은 서버 앱만)')
    ap.add_argument('--safe-reset', action='store_true', help='안전 모드 풀기')
    a = ap.parse_args(argv)
    if a.live:
        log('--live 는 쓸 수 없음: ' + lock.LOCK_MSG); return 2
    cfg = load_cfg(a.config)
    if cfg.get('mode') != 'dry':
        log(f"settings mode '{cfg.get('mode')}' 는 무시 → dry (모의) 로만 돕니다. " + lock.LOCK_MSG)
    main_db = os.path.join(ROOT, 'db', 'trades.db')
    if a.replay and a.db and os.path.realpath(a.db) == os.path.realpath(main_db):
        log('재생은 매일 쓰는 장부(trades.db)에 적을 수 없음 → 다른 --db 를 쓰세요'); return 2
    db = DB(a.db or (os.path.join(ROOT, 'db', 'replay.db') if a.replay else main_db))
    if a.safe_reset:
        SafeMode(db, BOT, tg.send).reset(); return 0
    if a.replay:
        replay(cfg, db, a.replay)
        return 0
    client = None  # 실전 주문 길 없음 (잠금 · 환경변수로도 못 켬) · 토스는 조회만
    if a.data == 'toss':
        keys = load_keys()
        if not keys:
            log('토스 키 없음 → 종료'); return 2
        client = TossClient(keys, allow_orders=False)  # 조회만
        cal = client.kr_calendar()
        today = dt.datetime.now(KST).date().isoformat()
        if cal.get('date') != today or not cal.get('integrated'):
            log('오늘 휴장 → 종료'); return 0
    elif dt.datetime.now(KST).weekday() >= 5:
        log('주말 → 종료'); return 0
    today = dt.datetime.now(KST).date().isoformat()
    if db.kv_get('kr_holiday') == today or db.kv_get('kr_closed') == today:
        log('오늘은 끝남 (휴장 또는 마감) → 종료'); return 0
    feed = TossFeed(client) if a.data == 'toss' else YahooFeed()
    broker = PaperBroker(cfg['costs'])
    bot = KrBot(cfg, db, feed, broker, 'dry', lambda: dt.datetime.now(KST), notify=tg.send)
    sch = bot.sch
    while dt.datetime.now(KST).time() < sch['start']:
        time.sleep(20)
    if dt.datetime.now(KST).time() >= sch['end']:
        log('장 끝난 뒤 → 종료'); return 0
    bot.preopen()
    while dt.datetime.now(KST).time() < sch['end']:
        try:
            bot.tick()
        except Exception as e:  # 시세 일시 오류는 다음 틱에 다시
            log(f'틱 오류: {type(e).__name__}')
        if not bot.seen and not bot.late and dt.datetime.now(KST).time() >= dt.time(10, 0) and not bot._bad:
            db.kv_set('kr_holiday', today)  # 시세 서버는 답하는데 오늘 값이 10시까지 없음 = 휴장
            db.end_run(bot.run_id, bot.ts()); log('오늘 휴장으로 봄 → 종료'); return 0
        time.sleep(cfg['schedule_kst']['poll_sec'])
    if not bot.seen:
        db.end_run(bot.run_id, bot.ts()); log('오늘 값을 한 번도 못 받음 → 기록 없이 종료'); return 0
    bot.close()
    db.kv_set('kr_closed', today)
    return 0


if __name__ == '__main__':
    sys.exit(main())
