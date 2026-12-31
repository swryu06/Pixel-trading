"""봇별 안전 모드: 허용 IP 오류나 API 오류가 3번 연속이면 그 봇만 매수 정지 + 알림 1번.

- 봇마다 따로 셈 (kr_bot 이 멈춰도 us_bot 은 계속).
- 매도는 막지 않음 (보유를 못 파는 게 더 위험).
- 성공 1번이면 연속 수는 0 으로. 하지만 한번 정지되면 사람이 풀 때까지 유지 (reset()).
- 상태는 trades.db safe_mode 표에 남아 다시 켜도 이어짐.
"""
import datetime as dt

KST = dt.timezone(dt.timedelta(hours=9))
LIMIT = 3
# 주문 내용이 틀려서 난 거절(잔고 부족·시간 밖 등)은 고장이 아님 → 세지 않음
NOT_FAULT = ('insufficient-buying-power', 'order-hours-closed', 'amount-order-outside-regular-hours', 'fractional-quantity-outside-regular-hours',
             'invalid-request', 'price-out-of-range', 'stock-restricted', 'max-order-amount-exceeded', 'order-type-not-allowed',
             'market-not-supported-for-stock', 'opposite-pending-order-exists', 'request-in-progress', 'idempotency-key-conflict',
             'orders-off', 'orders-locked', 'currency-mismatch')


def is_fault(err):
    """TossError → 고장으로 셀지. 401·403(허용 IP·키)·429·5xx·네트워크는 고장."""
    code, status = str(getattr(err, 'code', '') or ''), int(getattr(err, 'status', 0) or 0)
    if code in NOT_FAULT:
        return False
    return status in (0, 401, 403, 429) or status >= 500 or status in (400, 404, 409, 422)


class SafeMode:
    def __init__(self, db, bot, notify=None, limit=LIMIT, now=None):
        self.db, self.bot, self.limit = db, bot, int(limit)
        self.notify = notify or (lambda t: None)
        self._now = now or (lambda: dt.datetime.now(KST))

    def _ts(self):
        return self._now().isoformat(timespec='seconds')

    def state(self):
        return self.db.safe_get(self.bot)

    def halted(self):
        return self.state()['halted']

    def can_buy(self):
        return not self.halted()

    def ok(self):
        s = self.state()
        if s['errors']:
            self.db.safe_set(self.bot, 0, s['halted'], s['last_code'], s['since'], self._ts())

    def error(self, err):
        """오류 1번 기록. 돌려줌: 이번에 정지로 바뀌었으면 True."""
        if not is_fault(err):
            return False
        s = self.state()
        n = s['errors'] + 1
        code = f"{getattr(err, 'status', 0)} {getattr(err, 'code', '') or type(err).__name__}".strip()
        trip = n >= self.limit and not s['halted']
        self.db.safe_set(self.bot, n, s['halted'] or trip, code, self._ts() if trip else s['since'], self._ts())
        if trip:
            hint = ' (허용 IP·키 확인)' if str(code).startswith(('401', '403')) else ''
            self.notify(f'🚨 {self.bot} 안전 모드: API 오류 {n}번 연속 ({code}){hint} → 이 봇만 매수 정지 · 매도는 계속 · 다른 봇은 그대로')
        return trip

    def reset(self):
        self.db.safe_set(self.bot, 0, False, None, None, self._ts())
        self.notify(f'✅ {self.bot} 안전 모드 풀림 (사람이 풂)')
