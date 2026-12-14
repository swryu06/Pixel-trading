"""브로커 계층: 엔진은 이 인터페이스만 사용한다.

- DemoBroker: 가상 시세 + 가상 체결 (API 키 없이 동작 확인용)
- TossBroker(dry): 토스증권 실제 시세 + 가상 체결
- TossBroker(live): 토스증권 실제 시세 + 실제 주문 + 토스 조건주문(OCO)으로 손절·익절 보호

체결 결과는 dict: {"q": 체결수량, "avg": 평균가, "cost": 수수료+세금(해당 통화), "order_id": ..., "status": ...}
"""
import datetime as dt
import logging
import random
import time

from .config import currency_of, market_of
from .ticks import align, fmt_price
from .toss import TossClient, TossError

log = logging.getLogger("broker")
KST = dt.timezone(dt.timedelta(hours=9))


def est_cost(cfg, symbol, side, amount):
    """가상 체결용 비용 추정 (실계좌는 토스가 알려주는 실제 수수료·세금을 쓴다)."""
    fee = amount * cfg.SIM_FEE_PCT / 100
    tax = amount * cfg.SIM_SELL_TAX_KR_PCT / 100 if (side == "SELL" and market_of(symbol) == "KR") else 0.0
    return fee + tax


class _Sim:
    """가상 체결 공통"""
    protects = False

    def _fill(self, symbol, side, qty, price):
        return {"q": qty, "avg": price, "cost": est_cost(self.cfg, symbol, side, qty * price),
                "order_id": None, "status": "FILLED"}

    def protect(self, *a, **k):
        return None

    def unprotect(self, cid):
        return True

    def protection(self, cid):
        return None

    def find_order(self, *a, **k):
        return None

    def fill_of(self, order_id):
        return None


class DemoBroker(_Sim):
    live = False

    def __init__(self, symbols, cfg=None):
        from .config import Config
        self.cfg = cfg or Config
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

    def session(self, symbol):
        return None  # 가상 시세는 장 시간이 없다

    def prices(self, symbols):
        for s in symbols:
            self._step(s)
        return {s: self.px[s] for s in symbols}

    def candles(self, symbol, interval, count):
        return [dict(k) for k in self.hist[symbol][-count:]]

    def usd_krw(self):
        return 1400.0

    def buy(self, symbol, qty, price, coid=None, on_placed=None):
        return self._fill(symbol, "BUY", qty, price)

    def sell_market(self, symbol, qty, coid=None, on_placed=None):
        return self._fill(symbol, "SELL", qty, self.px[symbol])

    def holdings(self):
        return None  # 가상 모드는 대조하지 않음

    def buying_power(self, currency):
        return float("inf")


class TossBroker(_Sim):
    def __init__(self, cfg, live):
        self.cfg, self.live = cfg, live
        self.protects = live
        self.api = TossClient(cfg.BASE_URL, cfg.CLIENT_ID, cfg.CLIENT_SECRET, cfg.ACCOUNT_SEQ or None)
        self.fill_timeout = cfg.FILL_TIMEOUT_SEC
        self._cal = {}      # (market, date) -> [(start, end)]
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
        return self.session(symbol) is not None

    def session(self, symbol):
        """지금 열려 있는 정규장 (시작, 끝). 닫혀 있거나 조회 실패면 None."""
        now = dt.datetime.now(KST)
        try:
            return next(((a, b) for a, b in self._session(market_of(symbol)) if a <= now < b), None)
        except TossError as e:
            log.warning("장 운영시간 조회 실패: %s", e)
            return None

    # ---- 시세 ----
    def prices(self, symbols):
        return self.api.prices(symbols)

    def candles(self, symbol, interval, count):
        if count > 200:  # 한 번에 200개까지라 넘겨 가며 모은다 (단타: 오늘 1분봉 전체)
            return self.api.candle_history(symbol, interval, count)
        return self.api.candles(symbol, interval, count)

    def usd_krw(self):
        if time.time() - self._fx[1] > 300:
            self._fx = (self.api.usd_krw(), time.time())
        return self._fx[0]

    # ---- 주문 ----
    def fill_of(self, order_id):
        o = self.api.get_order(order_id)
        ex = o.get("execution") or {}
        return {"q": float(ex.get("filledQuantity") or 0), "avg": float(ex.get("averageFilledPrice") or 0),
                "cost": float(ex.get("commission") or 0) + float(ex.get("tax") or 0),
                "order_id": order_id, "status": o["status"]}

    def _wait_fill(self, order_id, timeout):
        """체결을 기다리고, 시간 안에 다 안 되면 남은 수량을 취소한다."""
        end = time.time() + timeout
        f = None
        while time.time() < end:
            f = self.fill_of(order_id)
            if f["status"] in ("FILLED", "CANCELED", "REJECTED"):
                return f
            time.sleep(3)
        try:
            self.api.cancel_order(order_id)
        except TossError as e:
            log.warning("주문 취소 실패 %s: %s", order_id, e)
        for _ in range(5):  # 취소가 반영될 때까지 잠깐 기다린다 (그사이 체결될 수도 있음)
            time.sleep(2)
            f = self.fill_of(order_id)
            if f["status"] in ("FILLED", "CANCELED", "REJECTED"):
                break
        return f

    def buy(self, symbol, qty, price, coid=None, on_placed=None):
        if not self.live:
            return self._fill(symbol, "BUY", qty, price)
        p = fmt_price(symbol, align(symbol, price, "near"))
        oid = self.api.place_order(symbol, "BUY", qty, "LIMIT", p, client_order_id=coid)
        if on_placed:
            on_placed(oid)  # 체결을 기다리기 전에 주문번호부터 저장 (도중에 죽어도 복구 가능)
        log.info("실주문 매수 접수 %s %s주 @%s (%s)", symbol, qty, p, oid)
        return self._wait_fill(oid, self.fill_timeout)

    def sell_market(self, symbol, qty, coid=None, on_placed=None):
        if not self.live:
            return self._fill(symbol, "SELL", qty, self.api.prices([symbol])[symbol])
        oid = self.api.place_order(symbol, "SELL", qty, "MARKET", client_order_id=coid)
        if on_placed:
            on_placed(oid)
        log.info("실주문 시장가 매도 접수 %s %s주 (%s)", symbol, qty, oid)
        return self._wait_fill(oid, 120)

    def find_order(self, symbol, side, qty, since_iso):
        """복구용: 기록을 남긴 뒤 주문번호를 받기 전에 죽었을 때, 그 시각 이후의 같은 주문을 찾는다.
        정확히 하나일 때만 돌려준다 (애매하면 None → 사람이 확인)."""
        since = dt.datetime.fromisoformat(since_iso)
        day = since.date().isoformat()
        cands = []
        for st in ("OPEN", "CLOSED"):
            for o in self.api.list_orders(st, symbol=symbol, date_from=day):
                try:
                    t = dt.datetime.fromisoformat(o["orderedAt"])
                except (KeyError, ValueError):
                    continue
                if o.get("side") == side and float(o.get("quantity") or 0) == float(qty) and t >= since - dt.timedelta(seconds=5):
                    cands.append(o["orderId"])
        return cands[0] if len(set(cands)) == 1 else None

    # ---- 토스 조건주문(OCO)으로 손절·익절 보호 ----
    def protect(self, symbol, qty, stop, tp, last_price):
        """손절가·목표가를 토스 서버에 맡긴다. 반환: 조건주문 ID (실주문 모드에서만)."""
        if not self.live:
            return None
        tp_trig = align(symbol, tp, "up")
        st_trig = align(symbol, stop, "down")
        if not (tp_trig > last_price > st_trig):
            raise ValueError(f"OCO 조건 불가: 익절 {tp_trig} > 현재 {last_price} > 손절 {st_trig} 이어야 함")
        # 손절은 지정가만 되므로, 급락에도 체결되게 감시가보다 STOP_SLIPPAGE_PCT 낮은 가격으로 주문
        st_px = align(symbol, st_trig * (1 - self.cfg.STOP_SLIPPAGE_PCT / 100), "down")
        tp_px = align(symbol, tp_trig, "down")
        expire = (dt.datetime.now(KST).date() + dt.timedelta(days=self.cfg.PROTECT_DAYS)).isoformat()
        cid = self.api.create_oco_sell(symbol, qty, fmt_price(symbol, tp_trig), fmt_price(symbol, tp_px),
                                       fmt_price(symbol, st_trig), fmt_price(symbol, st_px), expire)
        log.info("OCO 보호 등록 %s %s주 익절 %s / 손절 %s (주문가 %s) → %s", symbol, qty, tp_trig, st_trig, st_px, cid)
        return cid

    def protection(self, cid):
        """{"status": 그룹상태, "leg": "tp"/"stop"/None, "order_id": 발동된 주문 ID}"""
        r = self.api.get_conditional(cid)
        leg, oid = None, None
        for name, key in (("tp", "first"), ("stop", "second")):
            l = r.get(key) or {}
            if l.get("triggeredOrderId"):
                leg, oid = name, l["triggeredOrderId"]
        return {"status": r["status"], "leg": leg, "order_id": oid, "expire": r.get("expireDate")}

    def unprotect(self, cid):
        """취소 성공(또는 이미 끝남)이면 True, 이미 발동돼 주문이 나가는 중이면 False."""
        try:
            st = self.protection(cid)
        except TossError as e:
            if e.status == 404:
                return True
            raise
        if st["order_id"] or st["status"] in ("ORDERING", "ORDERED"):
            return False
        if st["status"] in ("COMPLETED", "EXPIRED"):
            return True
        try:
            self.api.cancel_conditional(cid)
        except TossError as e:
            if e.status != 404:
                raise
        st = self.protection(cid)
        return not st["order_id"]

    def holdings(self):
        return self.api.holdings() if self.live else None

    def buying_power(self, currency):
        return self.api.buying_power(currency) if self.live else float("inf")
