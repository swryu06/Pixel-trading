"""매매 판단 규칙. 엔진(core.py)과 백테스트(backtest.py)가 똑같이 이 파일을 쓴다.

투자 기간: 며칠~2주 (스윙). 그래서 신호도, 손절·목표도, 보유 기간도 모두 '일봉' 기준이다.
- 신호: 5일선, 20일 수익률, 거래량, 오늘 장중 흐름 (모두 일봉으로 계산 가능 → 백테스트와 같은 값)
- 손절·목표: ATR(최근 14일 평균 하루 변동폭)의 배수. 변동이 큰 종목은 넓게, 작은 종목은 좁게.
- 수량: 손절까지 갔을 때 잃는 돈이 트레이더별 위험 한도(자본 대비 %)를 넘지 않게 계산.
- 보유 기간: MAX_HOLD_DAYS 가 지나면 정리 (계획한 기간을 넘겨 들고 있지 않음).

STYLE=day (단타, 당일 매매)는 아래 '단타' 부분의 규칙을 쓴다. 신호·손절·목표를 모두 오늘 1분봉으로 계산하고,
장 마감 전에 전부 정리해 다음 날로 넘기지 않는다.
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


def make_plan(name, p0, a, cap, budget, stop_mode="atr", clamp=(MIN_STOP, MAX_STOP)):
    """트레이더 한 명의 계획. budget = min(비중 한도, 종목당 남은 한도, 매수 가능 금액). 수량 0이면 None.
    clamp = 손절폭 하한·상한 (가격 대비 비율). 단타는 DAY_MIN_STOP~DAY_MAX_STOP."""
    t = TRADERS[name]
    if stop_mode == "pct" or a <= 0:
        sp, tp = t["pct"]
        d, up = p0 * sp, p0 * tp
    else:
        d = min(max(t["sm"] * a, p0 * clamp[0]), p0 * clamp[1])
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


# ======================= 단타 (당일 매매, STYLE=day) =======================
# 투자 기간: 몇 분~몇 시간. 장이 열리고 시가 범위가 생긴 뒤에만 들어가고, 마감 전에 전부 판다.
# - 신호: VWAP 위·아래, 시가 범위(처음 N분) 돌파, 최근 5분 거래량 급증, 1분봉 EMA 9/21 정배열
# - 진입: 점수가 DAY_MIN_SCORE 이상이고 VWAP 위일 때만 (추세를 따라가는 매수만, 공매도 없음)
# - 손절·목표: 5분봉 ATR 배수. 손절폭은 0.3%~3% 사이로 제한
# - 비용 문턱: 목표 수익이 왕복 비용(수수료+세금)의 DAY_EDGE 배가 안 되면 계획을 버린다
# - 본전·추적 손절: 1R(처음 손절폭)만큼 오르면 손절을 본전(+비용) 위로 올리고, 그 뒤로는 고점-1R 을 따라 올린다
DAY_MIN_STOP, DAY_MAX_STOP = .003, .03


def agg(bars, n):
    """1분봉을 n분봉으로 (앞에서부터 n개씩)."""
    out = []
    for i in range(0, len(bars), n):
        g = bars[i:i + n]
        out.append({"o": g[0]["o"], "h": max(k["h"] for k in g), "l": min(k["l"] for k in g),
                    "c": g[-1]["c"], "v": sum(k["v"] for k in g)})
    return out


def vwap(bars):
    v = sum(k["v"] for k in bars)
    if v <= 0:
        return sum(k["c"] for k in bars) / len(bars)
    return sum((k["h"] + k["l"] + k["c"]) / 3 * k["v"] for k in bars) / v


def ema(vals, n):
    a, e = 2 / (n + 1), vals[0]
    for x in vals[1:]:
        e = a * x + (1 - a) * e
    return e


def day_atr(bars):
    """장중 변동폭: 5분봉 ATR (5분봉이 3개 미만이면 1분봉 ATR×√5 로 어림)."""
    b5 = agg(bars, 5)
    if len(b5) >= 3:
        return atr(b5)
    return atr(bars) * math.sqrt(5)


def day_signals(bars, p0, or_min=15, forming=False):
    """애널리스트 4명의 단타 의견. bars = 오늘 정규장 1분봉(오래된 순).
    forming=True 면 마지막 봉이 아직 진행 중이다. 시가 범위 돌파는 '닫힌 봉의 종가'로만 인정한다
    (봉 중간에 잠깐 찌른 것은 돌파가 아님 — day-trader-skill trader-entry 규칙)."""
    done = bars[:-1] if forming and len(bars) > 1 else bars
    confirm = done[-1]["c"] if not forming or len(bars) > 1 else p0
    bars = [dict(k) for k in bars]
    bars[-1]["c"] = p0
    closes = [k["c"] for k in bars]
    vw = vwap(bars)
    rng = bars[:or_min]
    or_h, or_l = max(k["h"] for k in rng), min(k["l"] for k in rng)
    if len(done) <= or_min:  # 시가 범위가 아직 안 끝남
        orb, orb_msg = 0, f"시가 범위({or_min}분) 만드는 중"
    else:
        orb = 1 if confirm > or_h else -1 if confirm < or_l else 0
        orb_msg = (f"시가 {or_min}분 범위 {'위로 돌파' if orb > 0 else '아래로 이탈' if orb < 0 else '안쪽'}"
                   f" (닫힌 봉 종가 기준)")
    last5 = bars[-5:]
    v_now = sum(k["v"] for k in last5) / len(last5)
    prev = bars[:-5]
    v_avg = (sum(k["v"] for k in prev) / len(prev)) if prev else v_now
    vr = v_now / v_avg if v_avg else 1.0
    up5 = p0 >= last5[0]["o"]
    fast, slow = ema(closes, 9), ema(closes, 21)
    gap = (fast / slow - 1) * 100 if slow else 0.0
    return {
        "TARO": (1 if p0 > vw else -1, f"VWAP {'위' if p0 > vw else '아래'} ({(p0 / vw - 1) * 100:+.2f}%)"),
        "DIANA": (orb, orb_msg),
        "NOVA": ((1 if up5 else -1) if vr > 1.5 else 0, f"최근 5분 거래량 평소의 {vr:.1f}배, {'상승' if up5 else '하락'} 중"),
        "VIBE": (1 if gap > .05 else -1 if gap < -.05 else 0, f"1분봉 EMA9/21 {'정배열' if gap > .05 else '역배열' if gap < -.05 else '엇갈림'} ({gap:+.2f}%)"),
    }


def day_entry_ok(sig, score, min_score):
    """단타 진입 조건: 점수 min_score 이상 + VWAP 위."""
    return score >= min_score and sig["TARO"][0] > 0


def round_trip_cost_pct(fee_pct, sell_tax_pct):
    """사고팔 때 드는 비용 (가격 대비 %)."""
    return fee_pct * 2 + sell_tax_pct


def day_cost_ok(pl, p0, cost_pct, edge):
    """목표 수익률이 왕복 비용의 edge 배 이상인지."""
    return (pl["tp"] / p0 - 1) * 100 >= cost_pct * edge


def day_trail(entry, stop, risk0, high, cost_pct, be_r=1.0):
    """본전·추적 손절. high = 진입 뒤 최고가. 새 손절가(올리기만 함)를 돌려준다."""
    if risk0 <= 0 or high - entry < risk0 * be_r:
        return stop
    return max(stop, entry * (1 + cost_pct / 100), high - risk0)
