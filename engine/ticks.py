"""호가 단위 맞추기. 지정가·감시가가 호가 단위에 맞지 않으면 거래소가 주문을 거절한다."""
import math

from .config import market_of

# KRX 주식 호가 단위 (2023-01-25 개편, 코스피·코스닥 공통): (이 가격 미만, 단위)
KR_TICKS = [(2_000, 1), (5_000, 5), (20_000, 10), (50_000, 50), (200_000, 100), (500_000, 500), (float("inf"), 1_000)]


def kr_tick(price):
    for limit, tick in KR_TICKS:
        if price < limit:
            return tick
    return 1_000


def align(symbol, price, mode="down"):
    """mode: down(내림) / up(올림) / near(가까운 쪽). KR 은 정수, US 는 1센트 단위(1달러 미만은 0.0001)."""
    if market_of(symbol) == "KR":
        t = kr_tick(price)
        f = {"down": math.floor, "up": math.ceil, "near": round}[mode]
        v = f(price / t) * t
        # 단위 경계에서 내림 결과가 더 작은 단위 구간으로 넘어가면 그 구간 단위로 다시 맞춘다
        t2 = kr_tick(v)
        if t2 != t:
            v = f(price / t2) * t2
        return int(v)
    step = 0.01 if price >= 1 else 0.0001
    f = {"down": math.floor, "up": math.ceil, "near": round}[mode]
    return round(f(round(price / step, 6)) * step, 4)


def fmt_price(symbol, price):
    """API 로 보낼 문자열."""
    return str(int(price)) if market_of(symbol) == "KR" else f"{price:.4f}".rstrip("0").rstrip(".")
