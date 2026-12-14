"""타임머신: 단타 계획을 사기 전에, 그 종목의 최근 장중 봉으로 남은 장을 수천 번 다시 돌려 본다.

day-trader-skill 의 trader-timemachine (https://github.com/Jakeschincariol/day-trader-skill,
MIT, Copyright (c) 2026 Jake Schincariol) 의 재생 방식을 옮겼다 (licenses/day-trader-skill-LICENSE).

방법 (원본과 같음)
1. 최근 거래일들의 5분봉을 모은다. 봉 수가 다 찬 날(정규장 전체)만 쓴다. 오늘은 뺀다.
2. 재료: 하루의 i번째 5분봉마다, 지난 날들의 i번째 봉을 '앞 봉 종가 대비 비율'(시가·고가·저가·종가)로 모은다.
3. 재생 한 번: 진입가에서 출발해 남은 봉을 하나씩 만든다. i번째 봉은 i±window 자리의 지난 봉 하나를 무작위로 골라
   지금 가격에 곱한다. 한 봉에서 손절가와 목표가에 모두 닿으면 손절로 친다 (보수적).
4. 결과: 목표 먼저 / 손절 먼저 / 둘 다 아님(청산 시각 가격으로 끝). R = 목표면 목표 R, 손절이면 -1,
   아니면 (청산 시각 가격 - 진입가) / 손절폭.

이 엔진에서 더한 것
- 데이터는 토스 1분봉을 5분봉으로 묶어서 쓴다 (토스가 확실히 주는 간격이 1분·1일이라서).
- 평균 R 에서 왕복 비용(수수료·세금)을 R 단위로 빼서, 비용을 빼고도 기대값이 플러스인지 본다. 이것이 결재 조건이다.
- 추적 손절과 보유 시간 한도는 재생에 넣지 않는다 (재생은 처음 계획의 손절·목표·청산 시각만 본다).

재생은 그 종목의 최근 봉으로 만든 시뮬레이션일 뿐 예측이 아니다. 실적 발표, 뉴스, 거래정지는 최근 며칠에 없던 일을 만든다.
"""
import datetime as dt
import random
from collections import Counter

COIN_FLIP, STRONG = .05, .15


def _ts(t):
    d = dt.datetime.fromisoformat(str(t))
    if d.tzinfo is None:
        d = d.replace(tzinfo=dt.timezone(dt.timedelta(hours=9)))
    return d


def sessions(bars, gap_min=120):
    """1분봉을 날(세션)별로 나눈다: 봉 사이가 gap_min 분 넘게 비면 새 세션. 각 봉에 _t(datetime)를 붙인다."""
    out, cur, prev = [], [], None
    for k in bars:
        t = _ts(k["t"])
        if prev is not None and (t - prev).total_seconds() > gap_min * 60:
            out.append(cur)
            cur = []
        cur.append({**k, "_t": t})
        prev = t
    if cur:
        out.append(cur)
    return out


def five_min(session):
    """세션 1분봉 → 장 시작 기준 5분 칸별 5분봉 목록 (빈 칸이 있으면 None)."""
    t0 = session[0]["_t"]
    slots = {}
    for k in session:
        slots.setdefault(int((k["_t"] - t0).total_seconds() // 300), []).append(k)
    n = max(slots) + 1
    if len(slots) != n:
        return None
    out = []
    for i in range(n):
        g = slots[i]
        out.append({"o": g[0]["o"], "h": max(k["h"] for k in g), "l": min(k["l"] for k in g), "c": g[-1]["c"]})
    return out


def full_days(sess5):
    """봉 수가 가장 흔한 길이(정규장 전체)인 날만. (반나절 장, 빠진 날은 뺀다)"""
    days = [d for d in sess5 if d]
    if not days:
        return [], 0
    n = Counter(len(d) for d in days).most_common(1)[0][0]
    return [d for d in days if len(d) == n], n


def build_pool(days, n):
    """pool[i] = 지난 날들의 i번째 5분봉 (시가, 고가, 저가, 종가) / (i-1)번째 봉 종가."""
    pool = [[] for _ in range(n)]
    for D in days:
        for i in range(1, n):
            pc = D[i - 1]["c"]
            if pc > 0:
                pool[i].append((D[i]["o"] / pc, D[i]["h"] / pc, D[i]["l"] / pc, D[i]["c"] / pc))
    return pool


def simulate(pool, entry, stop, target, k, last, replays=2000, seed=19, window=2):
    """k번째 봉이 끝난 시점에 진입, k+1..last 봉을 재생. 매수(롱)만."""
    n = len(pool)
    risk = entry - stop
    r_target = (target - entry) / risk
    rng = random.Random(seed)
    cnt = {"target": 0, "stop": 0, "close": 0}
    total_r, green = 0.0, 0
    for _ in range(replays):
        p, outcome = entry, None
        for i in range(k + 1, last + 1):
            j = i if window == 0 else min(n - 1, max(1, i + rng.randint(-window, window)))
            o, h, l, c = rng.choice(pool[j])
            if outcome is None:
                if p * l <= stop:
                    outcome = "stop"
                elif p * h >= target:
                    outcome = "target"
            p *= c
            if outcome:
                break
        outcome = outcome or "close"
        cnt[outcome] += 1
        r = r_target if outcome == "target" else -1.0 if outcome == "stop" else (p - entry) / risk
        total_r += r
        green += r > 0
    return {"replays": replays, "bars_left": last - k, "r_at_target": r_target,
            "p_target": cnt["target"] / replays, "p_stop": cnt["stop"] / replays,
            "p_neither": cnt["close"] / replays, "p_green": green / replays, "avg_R": total_r / replays}


def lean(mc):
    """(차이, 목표 비율, 본전 비율): 한쪽에 닿은 재생 중 목표가 먼저인 비율 - 목표 R 에서 본전이 되는 비율."""
    pt, ps = mc["p_target"], mc["p_stop"]
    if pt + ps <= 0:
        return None
    share, even = pt / (pt + ps), 1 / (1 + mc["r_at_target"])
    return share - even, share, even


def verdict(mc):
    lv = lean(mc)
    odds = f"목표 먼저 {mc['p_target'] * 100:.0f}% · 손절 먼저 {mc['p_stop'] * 100:.0f}% · 둘 다 아님 {mc['p_neither'] * 100:.0f}%"
    if lv is None:
        return f"남은 시간 안에 목표·손절 어느 쪽에도 닿지 않습니다 ({odds})"
    d = lv[0]
    head = ("동전 던지기에 가깝습니다" if abs(d) < COIN_FLIP else
            ("목표 쪽으로 기웁니다" if d > 0 else "손절 쪽으로 기웁니다") if abs(d) < STRONG else
            ("목표 쪽으로 강하게 기웁니다" if d > 0 else "손절 쪽으로 강하게 기웁니다"))
    return f"{head} ({odds})"


def judge(days5, n, entry, stop, target, k, last, cost_pct, min_r=0.0, replays=2000, seed=19, min_sessions=10):
    """결재용 판단. 돌아오는 dict: ok(True/False/None=자료 부족), msg, mc(재생 결과)."""
    if len(days5) < min_sessions:
        return {"ok": None, "msg": f"지난 장중 자료가 {len(days5)}일뿐이라(필요 {min_sessions}일) 재생을 건너뜁니다", "mc": None}
    k, last = max(0, min(k, n - 1)), min(last, n - 1)
    if last <= k or entry <= stop:
        return {"ok": None, "msg": "남은 장 시간이 없어 재생을 건너뜁니다", "mc": None}
    mc = simulate(build_pool(days5, n), entry, stop, target, k, last, replays, seed)
    cost_r = entry * cost_pct / 100 / (entry - stop)  # 왕복 비용을 R 단위로
    mc["avg_R_net"] = mc["avg_R"] - cost_r
    ok = mc["avg_R_net"] > min_r
    msg = (f"{len(days5)}일치 봉으로 남은 {last - k}칸(5분)을 {replays:,}번 재생: {verdict(mc)}. "
           f"평균 {mc['avg_R']:+.2f}R, 비용 빼면 {mc['avg_R_net']:+.2f}R → {'통과' if ok else '반대'}")
    return {"ok": ok, "msg": msg, "mc": mc}
