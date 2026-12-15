"""토스증권 Open API 모의 서버 (공식 OpenAPI 명세 v1.2.32 의 요청·응답 모양을 따름).

테스트에서 가격을 움직이고(set_price), 조건주문 발동, 부분 체결, 주문 지연 같은 상황을 만든다.
"""
import datetime as dt
import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

KST = dt.timezone(dt.timedelta(hours=9))
KR_TICKS = [(2_000, 1), (5_000, 5), (20_000, 10), (50_000, 50), (200_000, 100), (500_000, 500), (float("inf"), 1_000)]


def kr_tick(p):
    return next(t for lim, t in KR_TICKS if p < lim)


class MockToss:
    COMMISSION = 0.00015   # 0.015%
    KR_SELL_TAX = 0.002    # 0.2%

    def __init__(self):
        self.t0 = dt.datetime.now(dt.timezone(dt.timedelta(hours=9))).replace(second=0, microsecond=0)
        self.history = 450          # 과거 봉 개수 (페이지 넘김 시험용)
        self.price = {}
        self.orders = {}            # orderId -> dict
        self.coids = {}             # clientOrderId -> orderId
        self.conds = {}             # cid -> dict
        self.hold = {}              # symbol -> qty
        self.seq = 0
        self.fill_buys = True       # False: 매수 지정가가 체결되지 않고 대기
        self.oco_watch = True       # False: 토스가 조건을 감시하지 않는 시간(예: NXT 세션)인 것처럼
        self.requests = []
        self.token_error = None     # (HTTP 코드, OAuth2 error) — 실제 토스처럼 gzip 으로 보냄
        self.lock = threading.RLock()

    # ---- 시장 흉내 ----
    def _id(self, p):
        self.seq += 1
        return f"{p}{self.seq}"

    def _fill(self, o, px):
        q = float(o["quantity"])
        amt = q * px
        tax = amt * self.KR_SELL_TAX if (o["side"] == "SELL" and o["symbol"][0].isdigit()) else 0.0
        o.update(status="FILLED", execution={"filledQuantity": f"{q:g}", "averageFilledPrice": str(px),
                                            "filledAmount": str(amt), "commission": str(round(amt * self.COMMISSION, 4)),
                                            "tax": str(round(tax, 4)), "filledAt": dt.datetime.now(KST).isoformat(),
                                            "settlementDate": None})
        self.hold[o["symbol"]] = self.hold.get(o["symbol"], 0) + (q if o["side"] == "BUY" else -q)

    def set_price(self, sym, px):
        with self.lock:
            self.price[sym] = px
            if not self.oco_watch:
                return
            for c in self.conds.values():
                if c["symbol"] != sym or c["status"] != "WATCHING":
                    continue
                for key, cond in (("first", lambda: px >= c["first"]["tp"]), ("second", lambda: px <= c["second"]["tp"])):
                    if cond():
                        leg = c[key]
                        oid = self._id("o")
                        o = {"orderId": oid, "symbol": sym, "side": "SELL", "orderType": "LIMIT", "quantity": c["quantity"],
                             "price": leg["orderPrice"], "status": "PENDING", "orderedAt": dt.datetime.now(KST).isoformat(),
                             "execution": {"filledQuantity": "0", "averageFilledPrice": None, "filledAmount": None,
                                           "commission": None, "tax": None, "filledAt": None, "settlementDate": None}}
                        self.orders[oid] = o
                        lim = float(leg["orderPrice"])
                        if (key == "first" and px >= lim) or (key == "second" and px >= lim):
                            self._fill(o, px)
                        leg["status"], leg["triggeredOrderId"] = "ORDERED", oid
                        other = c["second" if key == "first" else "first"]
                        other["status"] = "CANCELED"
                        c["status"] = "COMPLETED" if o["status"] == "FILLED" else "ORDERED"
                        break

    def start(self, port):
        mock = self

        class H(BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def _j(self, code, obj):
                b = json.dumps(obj).encode()
                self.send_response(code)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(b)

            def _err(self, code, ecode, msg):
                self._j(code, {"error": {"requestId": "mock", "code": ecode, "message": msg}})

            def do_POST(self):
                u = urlparse(self.path)
                body = self.rfile.read(int(self.headers.get("Content-Length") or 0)).decode()
                mock.requests.append(("POST", u.path, body))
                if u.path == "/oauth2/token" and mock.token_error:
                    import gzip
                    code, err = mock.token_error
                    b = gzip.compress(json.dumps({"error": err, "error_description": "Client authentication failed"}).encode())
                    self.send_response(code)
                    self.send_header("Content-Type", "application/json")
                    self.end_headers()
                    self.wfile.write(b)
                    return
                if u.path == "/oauth2/token":
                    return self._j(200, {"access_token": "tok", "token_type": "Bearer", "expires_in": 600})
                with mock.lock:
                    if u.path == "/api/v1/orders":
                        b = json.loads(body)
                        if b["clientOrderId"] in mock.coids:
                            oid = mock.coids[b["clientOrderId"]]
                            return self._j(200, {"result": {"orderId": oid, "clientOrderId": b["clientOrderId"]}})
                        if b["side"] == "SELL" and mock.hold.get(b["symbol"], 0) < float(b["quantity"]) - 1e-9:
                            return self._err(422, "insufficient-sellable-quantity", "매도 가능 수량 부족")
                        if b["symbol"][0].isdigit() and b.get("price") and int(b["price"]) % kr_tick(int(b["price"])):
                            return self._err(422, "price-out-of-range", "호가 단위 오류")
                        oid = mock._id("o")
                        o = {"orderId": oid, "symbol": b["symbol"], "side": b["side"], "orderType": b["orderType"],
                             "quantity": b["quantity"], "price": b.get("price"), "status": "PENDING",
                             "orderedAt": dt.datetime.now(KST).isoformat(),
                             "execution": {"filledQuantity": "0", "averageFilledPrice": None, "filledAmount": None,
                                           "commission": None, "tax": None, "filledAt": None, "settlementDate": None}}
                        mock.orders[oid] = o
                        mock.coids[b["clientOrderId"]] = oid
                        if b["orderType"] == "MARKET" or (b["side"] == "BUY" and mock.fill_buys):
                            mock._fill(o, float(b.get("price") or mock.price[b["symbol"]]))
                        return self._j(200, {"result": {"orderId": oid, "clientOrderId": b["clientOrderId"]}})
                    if u.path.endswith("/cancel"):
                        o = mock.orders[u.path.split("/")[-2]]
                        if o["status"] == "PENDING":
                            o["status"] = "CANCELED"
                        return self._j(200, {"result": {"orderId": o["orderId"]}})
                    if u.path == "/api/v1/conditional-orders":
                        b = json.loads(body)
                        cur = mock.price[b["symbol"]]
                        tp, st = float(b["first"]["triggerPrice"]), float(b["second"]["triggerPrice"])
                        if not (b["type"] == "OCO" and b["orderType"] == "LIMIT" and tp > cur > st):
                            return self._err(400, "invalid-request", "OCO 조건 오류")
                        for k in ("first", "second"):
                            for f in ("triggerPrice", "orderPrice"):
                                v = float(b[k][f])
                                if b["symbol"][0].isdigit() and (v != int(v) or int(v) % kr_tick(v)):
                                    return self._err(400, "invalid-request", f"호가 단위 오류 {k}.{f}={v}")
                        if mock.hold.get(b["symbol"], 0) < float(b["quantity"]) - 1e-9:
                            return self._err(422, "insufficient-sellable-quantity", "보유 수량 부족")
                        cid = mock._id("c")
                        mock.conds[cid] = {"conditionalOrderId": cid, "type": "OCO", "status": "WATCHING", "symbol": b["symbol"],
                                           "market": "KR" if b["symbol"][0].isdigit() else "US", "quantity": b["quantity"],
                                           "orderType": "LIMIT", "expireDate": b["expireDate"],
                                           "first": {"type": "STOP", "status": "WATCHING", "orderSide": "SELL",
                                                     "triggerPrice": b["first"]["triggerPrice"], "orderPrice": b["first"]["orderPrice"],
                                                     "tp": tp, "triggeredOrderId": None},
                                           "second": {"type": "STOP", "status": "WATCHING", "orderSide": "SELL",
                                                      "triggerPrice": b["second"]["triggerPrice"], "orderPrice": b["second"]["orderPrice"],
                                                      "tp": st, "triggeredOrderId": None}}
                        return self._j(200, {"result": {"conditionalOrderId": cid, "clientOrderId": b.get("clientOrderId")}})
                self._err(404, "not-found", u.path)

            def do_DELETE(self):
                u = urlparse(self.path)
                mock.requests.append(("DELETE", u.path, ""))
                with mock.lock:
                    c = mock.conds.get(u.path.split("/")[-1])
                    if not c:
                        return self._err(404, "conditional-order-not-found", "없음")
                    if c["status"] == "WATCHING":
                        c["status"] = "COMPLETED"
                        c["first"]["status"] = c["second"]["status"] = "CANCELED"
                    return self._j(200, {"result": {"conditionalOrderId": c["conditionalOrderId"]}})

            def do_GET(self):
                u = urlparse(self.path)
                q = parse_qs(u.query)
                p = u.path
                mock.requests.append(("GET", p, u.query))
                now = dt.datetime.now(KST)
                with mock.lock:
                    if p == "/api/v1/accounts":
                        return self._j(200, {"result": [{"accountNo": "1", "accountSeq": 7, "accountType": "BROKERAGE"}]})
                    if p == "/api/v1/prices":
                        return self._j(200, {"result": [{"symbol": s, "lastPrice": str(mock.price[s]), "currency": "KRW",
                                                         "timestamp": now.isoformat()} for s in q["symbols"][0].split(",")]})
                    if p == "/api/v1/candles":
                        s, n = q["symbol"][0], int(q["count"][0])
                        base, t0 = mock.price[s], mock.t0
                        step = dt.timedelta(days=1) if q["interval"][0] == "1d" else dt.timedelta(minutes=1)
                        if step.days:
                            t0 = t0.replace(hour=0, minute=0)
                        off = 0  # before 가 있으면 그 시각(포함)부터 과거로
                        if "before" in q:
                            off = int((t0 - dt.datetime.fromisoformat(q["before"][0])) / step)
                        idx = [i for i in range(off, off + n) if i < mock.history]
                        out = [{"timestamp": (t0 - step * i).isoformat(), "openPrice": str(base * (1 - .002 * (i + 1))),
                                "highPrice": str(base * (1 - .002 * i) * 1.001), "lowPrice": str(base * (1 - .002 * (i + 1)) * .999),
                                "closePrice": str(base * (1 - .002 * i)), "volume": str(1000 + (500 if i == 0 else 0)), "currency": "KRW"}
                               for i in idx]
                        nxt = (t0 - step * (off + n)).isoformat() if off + n < mock.history else None
                        return self._j(200, {"result": {"candles": out, "nextBefore": nxt}})
                    if p.startswith("/api/v1/market-calendar/"):
                        reg = {"startTime": (now - dt.timedelta(hours=1)).isoformat(), "endTime": (now + dt.timedelta(hours=1)).isoformat()}
                        day = {"date": now.date().isoformat(), "integrated": {"regularMarket": reg}, "regularMarket": reg}
                        return self._j(200, {"result": {"today": day, "previousBusinessDay": {"date": "x", "integrated": None},
                                                        "nextBusinessDay": {"date": "y", "integrated": None}}})
                    if p == "/api/v1/exchange-rate":
                        return self._j(200, {"result": {"midRate": "1400", "rate": "1410"}})
                    if p == "/api/v1/buying-power":
                        return self._j(200, {"result": {"currency": q["currency"][0], "cashBuyingPower": "100000000"}})
                    if p == "/api/v1/holdings":
                        return self._j(200, {"result": {"items": [{"symbol": k, "quantity": f"{v:g}"} for k, v in mock.hold.items() if v > 0]}})
                    if p == "/api/v1/orders":
                        st = q["status"][0]
                        sel = [o for o in mock.orders.values() if (o["status"] in ("PENDING", "PARTIAL_FILLED")) == (st == "OPEN")
                               and (not q.get("symbol") or o["symbol"] == q["symbol"][0])]
                        return self._j(200, {"result": {"orders": sel, "nextCursor": None, "hasNext": False}})
                    if p.startswith("/api/v1/orders/"):
                        o = mock.orders.get(p.split("/")[-1])
                        return self._j(200, {"result": o}) if o else self._err(404, "order-not-found", "없음")
                    if p.startswith("/api/v1/conditional-orders/"):
                        c = mock.conds.get(p.split("/")[-1])
                        if not c:
                            return self._err(404, "conditional-order-not-found", "없음")
                        out = json.loads(json.dumps(c))
                        for k in ("first", "second"):
                            out[k].pop("tp", None)
                        return self._j(200, {"result": out})
                self._err(404, "not-found", p)

        self.srv = ThreadingHTTPServer(("127.0.0.1", port), H)
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        return self

    def stop(self):
        self.srv.shutdown()
        self.srv.server_close()
