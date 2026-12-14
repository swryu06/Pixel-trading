"""브로커 계층: 엔진은 이 인터페이스만 사용한다.

- DemoBroker: 가상 시세 + 가상 체결 (API 키 없이 동작 확인용)
- TossBroker(dry): 토스증권 실제 시세 + 가상 체결
- TossBroker(live): 토스증권 실제 시세 + 실제 주문
"""
import datetime as dt
import logging
import random
import time

from .config import market_of
from .toss import TossClient, TossError

log = logging.getLogger("broker")
KST = dt.timezone(dt.timedelta(hours=9))


class DemoBroker:
    live = False

    def __init__(self, symbols):
        base = {"005930": 71200, "000660": 182000, "NVDA": 138.4, "TSLA": 248.9}
        self.px = {s: base.get(s, 100.0) for s in symbols}
        self.hist = {s: self._seed(self.px[s]) for s in symbols}

    def _seed(self, p):
        out = []
        for _ in range(60):
            o = p
            p *= 1 + (random.random() - .5) * .012
            out.append({"o": o, "h": max(o, p) * 1.002, "l": min(o, p) * .998, "c": p, "v": random.randint(1000, 9000)})
        return out

    def _step(self, s):
        p = self.px[s] * (1 + (random.random() - .5) * .006)
        self.px[s] = p
        k = self.hist[s][-1]
        k["c"], k["h"], k["l"] = p, max(k["h"], p), min(k["l"], p)
        if random.random() < .3:
            self.hist[s].append({"o": p, "h": p, "l": p, "c": p, "v": random.randint(1000, 9000)})
            self.hist[s] = self.hist[s][-60:]

    def market_open(self, symbol):
        return True

    def prices(self, symbols):
        for s in symbols:
            self._step(s)
        return {s: self.px[s] for s in symbols}

    def candles(self, symbol, interval, count):
        return [dict(k) for k in self.hist[symbol][-count:]]

    def usd_krw(self):
        return 1400.0

    def buy(self, symbol, qty, price):
        return qty, price

    def sell_market(self, symbol, qty):
        return qty, self.px[symbol]

    def holdings(self):
        return None  # 가상 모드는 대조하지 않음

    def buying_power(self, currency):
        return float("inf")


class TossBroker:
    def __init__(self, cfg, live):
        self.live = live
        self.api = TossClient(cfg.BASE_URL, cfg.CLIENT_ID, cfg.CLIENT_SECRET, cfg.ACCOUNT_SEQ or None)
        self.fill_timeout = cfg.FILL_TIMEOUT_SEC
        self._cal = {}      # (market, date) -> (start, end)
        self._fx = (0.0, 0.0)

    # ---- 장 운영 시간 ----
    def _session(self, market):
        today = dt.datetime.now(KST).date().isoformat()
        key = (market, today)
        if key not in self._cal:
            r = self.api.market_calendar(market)
            sessions = []
            for day in ("previousBusinessDay", "today", "nextBusinessDay"):
                d = r.get(day) or {}
                reg = (d.get("integrated") or {}).get("regularMarket") if market == "KR" else d.get("regularMarket")
                if reg:
                    sessions.append((dt.datetime.fromisoformat(reg["startTime"]),
                                     dt.datetime.fromisoformat(reg["endTime"])))
            self._cal = {k: v for k, v in self._cal.items() if k[1] == today}
            self._cal[key] = sessions
        return self._cal[key]

    def market_open(self, symbol):
        now = dt.datetime.now(KST)
        try:
            return any(a <= now < b for a, b in self._session(market_of(symbol)))
        except TossError as e:
            log.warning("장 운영시간 조회 실패: %s", e)
            return False

    # ---- 시세 ----
    def prices(self, symbols):
        return self.api.prices(symbols)

    def candles(self, symbol, interval, count):
        return self.api.candles(symbol, interval, count)

    def usd_krw(self):
        if time.time() - self._fx[1] > 300:
            self._fx = (self.api.usd_krw(), time.time())
        return self._fx[0]

    # ---- 주문 ----
    def _wait_fill(self, order_id, timeout):
        """체결을 기다린다. 시간 안에 다 안 되면 남은 수량을 취소한다. (체결수량, 평균가) 반환"""
        end = time.time() + timeout
        o = None
        while time.time() < end:
            o = self.api.get_order(order_id)
            if o["status"] in ("FILLED", "CANCELED", "REJECTED"):
                break
            time.sleep(3)
        if o and o["status"] not in ("FILLED", "CANCELED", "REJECTED"):
            try:
                self.api.cancel_order(order_id)
            except TossError as e:
                log.warning("주문 취소 실패 %s: %s", order_id, e)
            time.sleep(2)
            o = self.api.get_order(order_id)
        ex = (o or {}).get("execution") or {}
        q = float(ex.get("filledQuantity") or 0)
        p = float(ex.get("averageFilledPrice") or 0)
        return q, p

    def buy(self, symbol, qty, price):
        if not self.live:
            return qty, price
        price = int(round(price)) if market_of(symbol) == "KR" else f"{price:.2f}"  # 현재가 그대로라 호가단위에 맞음
        oid = self.api.place_order(symbol, "BUY", qty, "LIMIT", price)
        log.info("실주문 매수 접수 %s %s주 @%s (%s)", symbol, qty, price, oid)
        return self._wait_fill(oid, self.fill_timeout)

    def sell_market(self, symbol, qty):
        if not self.live:
            return qty, self.api.prices([symbol])[symbol]
        oid = self.api.place_order(symbol, "SELL", qty, "MARKET")
        log.info("실주문 시장가 매도 접수 %s %s주 (%s)", symbol, qty, oid)
        return self._wait_fill(oid, 120)

    def holdings(self):
        return self.api.holdings() if self.live else None

    def buying_power(self, currency):
        return self.api.buying_power(currency) if self.live else float("inf")
