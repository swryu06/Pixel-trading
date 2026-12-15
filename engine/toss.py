"""토스증권 Open API REST 클라이언트 (공식 OpenAPI 명세 v1.2.32 기준, 표준 라이브러리만 사용)."""
import gzip
import json
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid


def _body(r):
    """토스는 Accept-Encoding 없이도 오류 응답을 gzip 으로 보낼 때가 있다 → 풀어서 읽는다."""
    raw = r.read()
    if raw[:2] == b"\x1f\x8b" or (r.headers.get("Content-Encoding") or "").lower() == "gzip":
        try:
            raw = gzip.decompress(raw)
        except OSError:
            pass
    return raw


def clean_key(v):
    """복사·붙여넣기로 섞인 공백, 따옴표, 보이지 않는 문자(줄바꿈·제로폭 공백·BOM·nbsp) 제거."""
    v = re.sub(r"[\s\u200b-\u200f\u2060\ufeff\u00a0]", "", v or "")
    return v.strip("\"'")


class TossError(Exception):
    def __init__(self, status, code, message, request_id=None):
        super().__init__(f"[{status}] {code}: {message}")
        self.status, self.code, self.message, self.request_id = status, code, message, request_id


class TossClient:
    def __init__(self, base_url, client_id, client_secret, account_seq=None):
        self.base = base_url.rstrip("/")
        self.cid, self.secret = clean_key(client_id), clean_key(client_secret)
        self.account_seq = int(account_seq) if account_seq else None
        self._token, self._exp = None, 0.0
        self._lock = threading.Lock()

    # ---- 인증 ----
    def _issue_token(self):
        # client 당 유효 토큰은 1개, 재발급 시 이전 토큰은 즉시 무효 → 한 프로세스에서만 발급
        body = urllib.parse.urlencode({
            "grant_type": "client_credentials",
            "client_id": self.cid,
            "client_secret": self.secret,
        }).encode()
        req = urllib.request.Request(self.base + "/oauth2/token", data=body, method="POST",
                                     headers={"Content-Type": "application/x-www-form-urlencoded"})
        try:
            with urllib.request.urlopen(req, timeout=15) as r:
                data = json.loads(_body(r))
        except urllib.error.HTTPError as e:
            try:
                d = json.loads(_body(e))
            except Exception:
                d = {}
            if e.code == 403:
                raise TossError(403, d.get("error", "access_denied"),
                                "허용되지 않은 IP 입니다. 토스증권 WTS 설정 > Open API > 허용 IP 관리 에 서버 IP 를 등록하세요")
            code = d.get("error", "auth_failed")
            msg = d.get("error_description", str(e))
            if code == "invalid_client":
                msg += " → 클라이언트 ID/시크릿이 틀렸습니다"
            raise TossError(e.code, code, msg)
        self._token = data["access_token"]
        self._exp = time.time() + int(data.get("expires_in", 600)) - 30

    def _auth(self):
        with self._lock:
            if not self._token or time.time() >= self._exp:
                self._issue_token()
            return self._token

    # ---- 공통 요청 ----
    def request(self, method, path, params=None, body=None, account=False, _retry=3):
        url = self.base + path
        if params:
            url += "?" + urllib.parse.urlencode({k: v for k, v in params.items() if v is not None})
        headers = {"Authorization": "Bearer " + self._auth(), "Accept": "application/json"}
        data = None
        if body is not None:
            data = json.dumps(body).encode()
            headers["Content-Type"] = "application/json"
        if account:
            headers["X-Tossinvest-Account"] = str(self.get_account_seq())
        req = urllib.request.Request(url, data=data, method=method, headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=15) as r:
                raw = _body(r)
                return json.loads(raw).get("result") if raw else None
        except urllib.error.HTTPError as e:
            try:
                err = json.loads(_body(e)).get("error") or {}
            except Exception:
                err = {}
            if isinstance(err, str):  # OAuth2 형식 오류
                err = {"code": err}
            if e.code == 401 and _retry:
                self._token = None
                return self.request(method, path, params, body, account, _retry - 1)
            if e.code == 429 and _retry:
                time.sleep(float(e.headers.get("Retry-After") or 1))
                return self.request(method, path, params, body, account, _retry - 1)
            raise TossError(e.code, err.get("code", "http-error"), err.get("message", str(e)), err.get("requestId"))

    # ---- 계좌 ----
    def get_account_seq(self):
        if self.account_seq is None:
            accts = self.request("GET", "/api/v1/accounts") or []
            if not accts:
                raise TossError(0, "no-account", "종합매매 계좌가 없습니다")
            self.account_seq = int(accts[0]["accountSeq"])
        return self.account_seq

    # ---- 시세 ----
    def prices(self, symbols):
        res = self.request("GET", "/api/v1/prices", {"symbols": ",".join(symbols)}) or []
        return {p["symbol"]: float(p["lastPrice"]) for p in res}

    def _candle_page(self, symbol, interval, count, before=None):
        res = self.request("GET", "/api/v1/candles",
                           {"symbol": symbol, "interval": interval, "count": count, "before": before}) or {}
        out = [{"t": c["timestamp"], "o": float(c["openPrice"]), "h": float(c["highPrice"]),
                "l": float(c["lowPrice"]), "c": float(c["closePrice"]), "v": float(c["volume"] or 0)}
               for c in res.get("candles", [])]
        out.reverse()  # API 는 최신순 → 오래된 순으로
        return out, res.get("nextBefore")

    def candles(self, symbol, interval, count):
        return self._candle_page(symbol, interval, min(count, 200))[0]

    def candle_history(self, symbol, interval, count):
        """count 개까지 과거로 넘겨 가며 모은다 (오래된 순, 중복 없음)."""
        out, before = [], None
        while len(out) < count:
            page, before = self._candle_page(symbol, interval, min(200, count - len(out)), before)
            seen = {k["t"] for k in out}
            page = [k for k in page if k["t"] not in seen]
            if not page:
                break
            out = page + out
            if not before:
                break
        return out[-count:]

    def market_calendar(self, market):
        return self.request("GET", f"/api/v1/market-calendar/{market}")

    def usd_krw(self):
        r = self.request("GET", "/api/v1/exchange-rate", {"baseCurrency": "USD", "quoteCurrency": "KRW"})
        return float(r["midRate"])

    # ---- 자산 ----
    def holdings(self):
        r = self.request("GET", "/api/v1/holdings", account=True) or {}
        return {i["symbol"]: float(i["quantity"]) for i in r.get("items", [])}

    def buying_power(self, currency):
        r = self.request("GET", "/api/v1/buying-power", {"currency": currency}, account=True)
        return float(r["cashBuyingPower"])

    # ---- 주문 ----
    def place_order(self, symbol, side, quantity, order_type="LIMIT", price=None, client_order_id=None):
        """client_order_id: 멱등성 키. 같은 값으로 10분 안에 다시 보내면 새 주문 대신 이전 결과가 돌아온다."""
        body = {
            "clientOrderId": client_order_id or uuid.uuid4().hex,
            "symbol": symbol,
            "side": side,
            "orderType": order_type,
            "timeInForce": "DAY",
            "quantity": f"{float(quantity):g}",  # 14.0 → "14" (정수 수량만 허용)
        }
        if order_type == "LIMIT":
            body["price"] = str(price)
        r = self.request("POST", "/api/v1/orders", body=body, account=True)  # clientOrderId 덕분에 재시도해도 중복 주문 안 됨
        return r["orderId"]

    def list_orders(self, status, symbol=None, date_from=None):
        """status: OPEN(전량) / CLOSED(페이지 넘기며 전부)"""
        out, cursor = [], None
        while True:
            r = self.request("GET", "/api/v1/orders", {"status": status, "symbol": symbol, "from": date_from,
                                                      "cursor": cursor, "limit": 100 if status == "CLOSED" else None},
                             account=True) or {}
            out += r.get("orders", [])
            cursor = r.get("nextCursor")
            if status == "OPEN" or not r.get("hasNext") or not cursor:
                return out

    # ---- 조건주문 (토스 서버가 감시) ----
    def create_oco_sell(self, symbol, quantity, tp_trigger, tp_price, stop_trigger, stop_price, expire_date, client_order_id=None):
        """OCO: 위(익절)와 아래(손절) 두 감시가 중 먼저 닿는 쪽이 지정가 매도로 나가고 나머지는 자동 취소.
        규칙: first(익절) 감시가 > 현재가 > second(손절) 감시가, 둘 다 SELL, LIMIT 만."""
        body = {
            "clientOrderId": client_order_id or uuid.uuid4().hex,
            "symbol": symbol, "type": "OCO", "quantity": f"{float(quantity):g}", "orderType": "LIMIT",
            "expireDate": expire_date,
            "first": {"orderSide": "SELL", "triggerPrice": str(tp_trigger), "orderPrice": str(tp_price)},
            "second": {"orderSide": "SELL", "triggerPrice": str(stop_trigger), "orderPrice": str(stop_price)},
        }
        r = self.request("POST", "/api/v1/conditional-orders", body=body, account=True)
        return r["conditionalOrderId"]

    def get_conditional(self, cid):
        return self.request("GET", f"/api/v1/conditional-orders/{cid}", account=True)

    def cancel_conditional(self, cid):
        return self.request("DELETE", f"/api/v1/conditional-orders/{cid}", account=True)

    def get_order(self, order_id):
        return self.request("GET", f"/api/v1/orders/{order_id}", account=True)

    def cancel_order(self, order_id):
        return self.request("POST", f"/api/v1/orders/{order_id}/cancel", account=True)
