"""매매 판단 규칙. 엔진(core.py)과 백테스트(backtest.py)가 똑같이 이 파일을 쓴다.

투자 기간: 며칠~2주 (스윙). 그래서 신호도, 손절·목표도, 보유 기간도 모두 '일봉' 기준이다.
- 신호: 5일선, 20일 수익률, 거래량, 오늘 장중 흐름 (모두 일봉으로 계산 가능 → 백테스트와 같은 값)
- 손절·목표: ATR(최근 14일 평균 하루 변동폭)의 배수. 변동이 큰 종목은 넓게, 작은 종목은 좁게.
- 수량: 손절까지 갔을 때 잃는 돈이 트레이더별 위험 한도(자본 대비 %)를 넘지 않게 계산.
- 보유 기간: MAX_HOLD_DAYS 가 지나면 정리 (계획한 기간을 넘겨 들고 있지 않음).
"""
import math

# 이름: 최대 비중(자본 대비), 1회 위험(자본 대비 %), 손절 ATR 배수, 목표 ATR 배수, 예전 고정 손절·목표 비율
TRADERS = {
    "ACE":   {"w": .20, "risk": .20, "sm": 1.5, "tm": 3.0, "pct": (.008, .016)},
    "BLITZ": {"w": .35, "risk": .25, "sm": 1.0, "tm": 1.8, "pct": (.006, .012)},
    "ZEN":   {"w": .10, "risk": .12, "sm": 2.0, "tm": 4.5, "pct": (.012, .024)},
}
RISK = {"GUARD": .15, "SHIELD": .25, "LOCK": .40}  # 계획당 허용 손실 (해당 통화 자본 대비 %)
MIN_STOP, MAX_STOP = .005, .10  # 손절폭은 0.5% ~ 10% 사이로 제한


def atr(day, n=14):
    """평균 진폭(ATR). day 는 오래된 순 일봉, 마지막이 오늘(진행 중이어도 됨)."""
    if len(day) < 2:
        return 0.0
    tr = []
    for prev, k in zip(day[:-1], day[1:]):
        tr.append(max(k["h"] - k["l"], abs(k["h"] - prev["c"]), abs(k["l"] - prev["c"])))
    tr = tr[-n:]
    return sum(tr) / len(tr)


def signals(day, p0):
    """애널리스트 4명의 의견: {이름: (점수 -1/0/1, 설명)}. day 의 마지막 봉이 오늘."""
    closes = [k["c"] for k in day[:-1]] + [p0]
    ma5 = sum(closes[-5:]) / 5
    r20 = (closes[-1] / closes[-21] - 1) * 100
    vol5 = sum(k["v"] for k in day[-6:-1]) / 5 or 1
    vr = day[-1]["v"] / vol5
    o = day[-1]["o"] or p0
    intraday = (p0 / o - 1) * 100
    up = p0 >= o
    return {
        "TARO": (1 if p0 > ma5 else -1, f"5일선 {'위' if p0 > ma5 else '아래'}, 단기 {'상승' if p0 > ma5 else '하락'} 흐름"),
        "DIANA": (1 if r20 > 3 else -1 if r20 < -3 else 0, f"20일 수익률 {r20:+.1f}%"),
        "NOVA": ((1 if up else -1) if vr > 1.3 else 0, f"거래량 5일 평균의 {vr:.1f}배, 오늘 {'양봉' if up else '음봉'}"),
        "VIBE": (1 if intraday > .3 else -1 if intraday < -.3 else 0, f"오늘 시가 대비 {intraday:+.2f}%"),
    }


def make_plan(name, p0, a, cap, budget, stop_mode="atr"):
    """트레이더 한 명의 계획. budget = min(비중 한도, 종목당 남은 한도, 매수 가능 금액). 수량 0이면 None."""
    t = TRADERS[name]
    if stop_mode == "pct" or a <= 0:
        sp, tp = t["pct"]
        d, up = p0 * sp, p0 * tp
    else:
        d = min(max(t["sm"] * a, p0 * MIN_STOP), p0 * MAX_STOP)
        up = d * t["tm"] / t["sm"]
    by_money = min(cap * t["w"], budget) / p0
    by_risk = cap * t["risk"] / 100 / d if stop_mode != "pct" else by_money
    q = math.floor(min(by_money, by_risk)) if by_money > 0 else 0
    if q < 1:
        return None
    return {"n": name, "q": q, "stop": p0 - d, "tp": p0 + up, "loss": q * d / cap * 100, "rr": up / d, "v": []}


def review(plans):
    """리스크팀 3명 심사. 각 계획에 찬반을 적고, 반대한 사람 목록을 돌려준다. 3명 중 2명 찬성이면 통과."""
    out = {}
    for r, lim in RISK.items():
        no = []
        for pl in plans:
            ok = pl["loss"] <= lim
            pl["v"].append(ok)
            if not ok:
                no.append(pl["n"])
        out[r] = (lim, no)
    return out, [pl for pl in plans if sum(pl["v"]) >= 2]


def fit_of(score):
    return {"BLITZ": score >= 2, "ACE": -2 < score < 2, "ZEN": score <= -2}


def pick(live, score):
    """대표 결재: 위험 대비 보상 + 지금 시장에 맞는 성향 - 손실위험. 없으면 None."""
    if not live or score <= -3:
        return None
    fit = fit_of(score)
    return max(live, key=lambda pl: pl["rr"] + (1 if fit[pl["n"]] else 0) - pl["loss"] * 2)
