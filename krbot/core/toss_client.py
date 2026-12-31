"""토스증권 Open API 클라이언트 (표준 라이브러리만) · 원화(KRW)/달러(USD) 분리.

안전 규칙
- 출금·이체·환전 API 는 만들지 않음 (토스 Open API 에도 없음). 환전 주문 없음.
- 키는 파일/환경변수에서 읽어 메모리에만 둠. repr·로그·예외 메시지에 키·토큰·계좌번호를 넣지 않음.
- 주문(place_order/place_order_amount/place_order_us_qty/cancel)은 core/lock.py 잠금 때문에 언제나 TossError('orders-locked').
  실전 주문은 서버 앱만 낸다 (토큰 충돌 방지). allow_orders=True 를 줘도 잠금이 먼저다. 조회는 그대로 된다.
- 원화/달러 분리: 국내 종목(6자리 코드)은 KRW 만, 미국 티커는 USD 만. 섞이면 주문 거부.
- 토스는 클라이언트(앱 키)당 토큰 1개: 같은 키로 토큰을 새로 받으면 다른 프로그램(pt-srv 러너)의 토큰이 끊김.
  → 전용 키(krbotToss)만 씀. 러너와 같은 키는 거부 (실전 서버의 토큰이 끊기면 매도가 멈춤) · 기본 시세는 야후.
- 잠금 중에는 저수준(_http)에서도 GET 과 토큰 받기 말고는 아무것도 안 보냄 (주문 함수를 돌아가는 길 차단).
"""
import json
import os
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

from core import lock

BASE = 'https://openapi.tossinvest.com'
SECRETS_FILE = '/etc/pt-srv/secrets.json'
KR_SYM = re.compile(r'^[0-9A-Z]{6}$')
US_SYM = re.compile(r'^[A-Z][A-Z.\-]{0,9}$')


class TossError(Exception):
    def __init__(self, status, code, why=''):
        super().__init__(f'toss {status} {code} {why}'.strip())
        self.status, self.code, self.why = status, code, why


def market_of(symbol):
    """'KR' / 'US' — 6자리 국내 코드면 KR."""
    s = str(symbol).upper()
    if KR_SYM.match(s) and any(ch.isdigit() for ch in s):
        return 'KR'
    if US_SYM.match(s):
        return 'US'
    raise ValueError('종목 심볼 형식이 이상함')


def currency_of(symbol):
    return 'KRW' if market_of(symbol) == 'KR' else 'USD'


def load_keys(path=None):
    """전용 키 읽기: 환경변수 KRBOT_TOSS_K1/K2 → secrets.json 의 krbotToss. 러너(toss)와 같은 키면 거부."""
    k1, k2 = os.environ.get('KRBOT_TOSS_K1'), os.environ.get('KRBOT_TOSS_K2')
    env = {'k1': k1, 'k2': k2} if k1 and k2 else None
    p = path or os.environ.get('KRBOT_SECRETS', SECRETS_FILE)
    try:
        st = os.stat(p)
        if st.st_mode & 0o077:
            raise PermissionError('키 파일 권한이 너무 열림 (chmod 600 필요)')
        j = json.load(open(p, encoding='utf-8'))
    except FileNotFoundError:
        return env
    except PermissionError:
        if env:
            return env
        raise
    t, run = j.get('krbotToss'), j.get('toss')
    if env is None and isinstance(t, dict) and isinstance(t.get('k1'), str) and isinstance(t.get('k2'), str):
        env = {'k1': t['k1'], 'k2': t['k2']}
    if env and isinstance(run, dict) and run.get('k1') == env['k1']:
        raise PermissionError('서버 앱과 같은 토스 키는 쓸 수 없음 (실전 토큰이 끊김) → 전용 키를 따로')
    return env


def _num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


class TossClient:
    def __init__(self, keys, allow_orders=False, timeout=10, opener=None):
        self._k = dict(keys) if keys else None
        self.allow_orders = bool(allow_orders) and not lock.locked()  # 잠금 중엔 언제나 off
        self.timeout = timeout
        self._tok, self._tok_exp = None, 0.0
        self._lock = threading.Lock()
        self._acct = None
        self._open = opener or urllib.request.urlopen

    def __repr__(self):
        return f'<TossClient keys={"yes" if self._k else "no"} orders={"on" if self.allow_orders else "off"}>'

    # ── 저수준 ──
    def _http(self, method, path, query=None, body=None, form=None, auth=True, acct=False):
        if lock.locked() and method != 'GET' and not (method == 'POST' and path == '/oauth2/token'):
            raise TossError(0, 'orders-locked', lock.LOCK_MSG)
        url = BASE + path + ('?' + urllib.parse.urlencode(query) if query else '')
        h = {'Accept': 'application/json'}
        data = None
        if form is not None:
            data = urllib.parse.urlencode(form).encode(); h['Content-Type'] = 'application/x-www-form-urlencoded'
        elif body is not None:
            data = json.dumps(body).encode(); h['Content-Type'] = 'application/json'
        if auth:
            h['Authorization'] = 'Bearer ' + self._token()
        if acct:
            h['X-Tossinvest-Account'] = str(self.account_seq())
        req = urllib.request.Request(url, data=data, headers=h, method=method)
        try:
            with self._open(req, timeout=self.timeout) as r:
                txt = r.read().decode('utf-8') or '{}'
                return json.loads(txt)
        except urllib.error.HTTPError as e:
            code, why = '', ''
            try:
                j = json.loads(e.read().decode('utf-8') or '{}')
                err = j.get('error') if isinstance(j.get('error'), dict) else j
                code = str(err.get('code') or err.get('error') or '')
                why = str(err.get('message') or err.get('error_description') or '')[:120]
            except Exception:
                pass
            raise TossError(e.code, code, why) from None
        except (urllib.error.URLError, TimeoutError) as e:
            raise TossError(0, 'network', type(e).__name__) from None

    def _call(self, method, path, retries=3, **kw):
        last = None
        for i in range(retries):
            try:
                return self._http(method, path, **kw)
            except TossError as e:
                last = e
                if e.code == 'orders-locked':
                    raise
                if e.status == 401 and kw.get('auth', True) and i == 0:
                    self._tok = None; continue
                if e.status in (429,) or e.status >= 500 or e.status == 0:
                    time.sleep(min(10, 2 ** i)); continue
                raise
        raise last

    def _token(self):
        with self._lock:
            if self._tok and time.time() < self._tok_exp - 60:
                return self._tok
            if not self._k:
                raise TossError(0, 'no-keys', '토스 키 없음')
            j = self._http('POST', '/oauth2/token', form={'grant_type': 'client_credentials', 'client_id': self._k['k1'], 'client_secret': self._k['k2']}, auth=False)
            self._tok = j['access_token']
            self._tok_exp = time.time() + float(j.get('expires_in') or 600)
            return self._tok

    def account_seq(self):
        if self._acct is None:
            j = self._call('GET', '/api/v1/accounts')
            a = [x for x in (j.get('result') or []) if x.get('accountType') == 'BROKERAGE']
            if len(a) != 1:
                raise TossError(0, 'account', '증권 계좌가 1개가 아님')
            self._acct = int(a[0]['accountSeq'])
        return self._acct

    # ── 조회 (원화/달러 분리) ──
    def buying_power(self, currency):
        if currency not in ('KRW', 'USD'):
            raise ValueError('currency 는 KRW/USD')
        j = self._call('GET', '/api/v1/buying-power', query={'currency': currency}, acct=True)
        return _num((j.get('result') or {}).get('cashBuyingPower')) or 0.0

    def krw_cash(self):
        return self.buying_power('KRW')

    def usd_cash(self):
        return self.buying_power('USD')

    def holdings(self, currency=None):
        """보유 종목. currency='KRW' 면 국내만, 'USD' 면 미국만."""
        j = self._call('GET', '/api/v1/holdings', acct=True)
        out = []
        for x in (j.get('result') or {}).get('items') or []:
            sym = str(x.get('symbol') or '')
            try:
                cur = currency_of(sym)
            except ValueError:
                continue
            if currency and cur != currency:
                continue
            out.append({'symbol': sym, 'currency': cur, 'qty': _num(x.get('quantity')) or 0, 'avg_px': _num(x.get('averagePurchasePrice')), 'last': _num(x.get('lastPrice'))})
        return out

    def prices(self, symbols):
        j = self._call('GET', '/api/v1/prices', query={'symbols': ','.join(symbols)})
        return {x['symbol']: _num(x.get('lastPrice')) for x in (j.get('result') or [])}

    def daily_candles(self, symbol, count=60):
        j = self._call('GET', '/api/v1/candles', query={'symbol': symbol, 'interval': '1d', 'count': min(int(count), 200), 'adjusted': 'true'})
        rows = [(c['timestamp'][:10], _num(c['openPrice']), _num(c['highPrice']), _num(c['lowPrice']), _num(c['closePrice'])) for c in (j.get('result') or {}).get('candles') or []]
        return sorted(rows)  # 오래된 → 최신

    def kr_calendar(self, date=None):
        j = self._call('GET', '/api/v1/market-calendar/KR', query={'date': date} if date else None)
        return (j.get('result') or {}).get('today') or {}

    # ── 주문 (잠금 중: 언제나 orders-locked) ──
    def _guard(self, symbol, currency):
        if lock.locked():
            raise TossError(0, 'orders-locked', lock.LOCK_MSG)
        if not self.allow_orders:
            raise TossError(0, 'orders-off', 'dry-run 클라이언트는 주문 불가')
        if currency_of(symbol) != currency:
            raise TossError(0, 'currency-mismatch', '원화/달러 섞인 주문 거부')

    def place_order(self, symbol, side, qty, currency, client_order_id, order_type='MARKET', price=None):
        self._guard(symbol, currency)
        if side not in ('BUY', 'SELL') or int(qty) <= 0 or int(qty) != qty:
            raise ValueError('주문 값이 이상함')
        body = {'clientOrderId': client_order_id, 'symbol': symbol, 'side': side, 'orderType': order_type, 'quantity': str(int(qty))}
        if order_type == 'LIMIT':
            body['price'] = str(price)
        j = self._call('POST', '/api/v1/orders', body=body, acct=True)  # clientOrderId 로 10분 멱등 → 재시도 안전
        return (j.get('result') or {}).get('orderId')

    def order(self, order_id):
        j = self._call('GET', f'/api/v1/orders/{urllib.parse.quote(order_id)}', acct=True)
        o = j.get('result') or {}
        x = o.get('execution') or {}
        return {'status': o.get('status'), 'filled_qty': int(_num(x.get('filledQuantity')) or 0), 'avg_px': _num(x.get('averageFilledPrice')),
                'commission': _num(x.get('commission')) or 0.0, 'tax': _num(x.get('tax')) or 0.0}

    def cancel(self, order_id):
        if lock.locked():
            raise TossError(0, 'orders-locked', lock.LOCK_MSG)
        if not self.allow_orders:
            raise TossError(0, 'orders-off', 'dry-run 클라이언트는 취소 불가')
        self._call('POST', f'/api/v1/orders/{urllib.parse.quote(order_id)}/cancel', body={}, acct=True)

    # ── 미국 전용 (us_bot.py 주문 실행 · 공식 문서 POST /api/v1/orders · 기존 place_order 는 그대로) ──
    def us_calendar(self, date=None):
        j = self._call('GET', '/api/v1/market-calendar/US', query={'date': date} if date else None)
        return (j.get('result') or {}).get('today') or {}

    def place_order_amount(self, symbol, side, usd, client_order_id):
        """미국 소수점(달러 금액) 시장가 주문. orderAmount 는 US MARKET 전용 · 정규장 시작 ~ 종료 1시간 전만 접수."""
        self._guard(symbol, 'USD')
        amt = int(float(usd) * 100 + 1e-6) / 100.0  # 센트 아래 버림 (자릿수는 문서에 없어 2자리로 보수적으로)
        if side not in ('BUY', 'SELL') or not amt > 0:
            raise ValueError('주문 값이 이상함')
        body = {'clientOrderId': client_order_id, 'symbol': symbol, 'side': side, 'orderType': 'MARKET', 'orderAmount': f'{amt:.2f}'}
        j = self._call('POST', '/api/v1/orders', body=body, acct=True)  # clientOrderId 10분 멱등 → 재시도 안전
        return (j.get('result') or {}).get('orderId')

    def place_order_us_qty(self, symbol, side, qty, client_order_id):
        """미국 수량 시장가 주문. 소수 수량은 매도만 (6자리) · 매수는 정수만."""
        self._guard(symbol, 'USD')
        q = float(qty)
        if side not in ('BUY', 'SELL') or not q > 0:
            raise ValueError('주문 값이 이상함')
        if side == 'BUY' and q != int(q):
            raise ValueError('소수 수량 매수는 불가 (금액 주문을 쓸 것)')
        qs = str(int(q)) if q == int(q) else f'{int(q * 1e6 + 1e-6) / 1e6:.6f}'.rstrip('0')
        body = {'clientOrderId': client_order_id, 'symbol': symbol, 'side': side, 'orderType': 'MARKET', 'timeInForce': 'DAY', 'quantity': qs}
        j = self._call('POST', '/api/v1/orders', body=body, acct=True)
        return (j.get('result') or {}).get('orderId')

    def order_f(self, order_id):
        """주문 상태 (소수 체결 수량 그대로)."""
        j = self._call('GET', f'/api/v1/orders/{urllib.parse.quote(order_id)}', acct=True)
        o = j.get('result') or {}
        x = o.get('execution') or {}
        return {'status': o.get('status'), 'filled_qty': _num(x.get('filledQuantity')) or 0.0, 'avg_px': _num(x.get('averageFilledPrice')),
                'filled_usd': _num(x.get('filledAmount')) or 0.0, 'commission': _num(x.get('commission')) or 0.0, 'tax': _num(x.get('tax')) or 0.0}
