"""백테스트: 엔진과 같은 판단 규칙(strategy.py)을 과거 일봉에 돌려 본다.

  python3 -m engine.backtest                       # 토스 과거 일봉 (dry/live 키 필요)
  python3 -m engine.backtest --compare             # ATR 손절 vs 예전 고정 비율 손절
  python3 -m engine.backtest --source csv --csv 폴더  # 폴더/<종목코드>.csv (date,open,high,low,close,volume)
  python3 -m engine.backtest --source synthetic    # 가짜 시세 (프로그램 점검용, 결과에 의미 없음)

가정 (실제보다 약간 보수적으로)
- 판단은 매일 장 마감 무렵 한 번, 그 종가에 산다. 엔진은 장중에 여러 번 보지만 여기서는 하루 한 번.
- AI 리서치(TradingAgents) 의견은 과거 시점으로 되돌릴 수 없어 빼고 돌린다. → 규칙만의 성적이다.
- 손절·목표는 다음 날부터 고가·저가로 확인한다. 같은 날 둘 다 닿으면 손절로 친다.
  시가가 이미 손절가 아래면(갭 하락) 시가에 판다. 목표가 위로 갭 상승이면 시가에 판다.
- 수수료·세금(SIM_FEE_PCT, SIM_SELL_TAX_KR_PCT)과 미끄러짐(--slip, 기본 0.05%)을 뺀다.
- 일일 손실 한도, 하루 주문 횟수, 종목당 비중, 리스크팀 심사, 남은 손실 여유 검사, 보유 기간 한도를 엔진과 똑같이 적용한다.

단타 (--style day, 1분봉)
  python3 -m engine.backtest --style day                 # 토스 과거 1분봉 (--bars, 기본 3000개 ≈ 8거래일)
  python3 -m engine.backtest --style day --source csv --csv 폴더   # 폴더/<종목코드>.csv (datetime,open,high,low,close,volume)
  python3 -m engine.backtest --style day --source synthetic
- 타임머신(TM_ENABLED)도 엔진처럼 매수 직전에 돌린다. 재료는 그날 이전 날들의 봉만 쓴다(미래를 보지 않음). --tm-replays 0 이면 끈다.
- 봉이 끝날 때 판단하고 그 종가(+미끄러짐)에 산다. 엔진처럼 종목마다 DAY_CYCLE_SEC×종목 수 간격으로만 본다(--every).
- 시가 범위 대기, 마감 전 신규 매수 금지, 마감 전 강제 청산, 보유 시간 한도, 비용 문턱, 본전·추적 손절을 엔진과 똑같이 적용한다.
- 다음 봉부터 고가·저가로 손절·목표를 확인한다. 같은 봉에 둘 다 닿으면 손절로 친다. 추적 손절은 봉이 끝난 뒤에 올린다.
- 장 마감 시각은 그날 마지막 봉 시각으로 본다. 봉 사이가 2시간 넘게 비면 다른 날(세션)으로 나눈다.
"""
import argparse
import csv
import datetime as dt
import json
import math
import random
import sys
import unicodedata
from pathlib import Path

from . import strategy as S
from . import timemachine as TM
from .broker import KST, est_cost
from .config import Config, currency_of


# ---------------- 데이터 ----------------
def load_toss(cfg, symbols, days):
    from .toss import TossClient
    api = TossClient(cfg.BASE_URL, cfg.CLIENT_ID, cfg.CLIENT_SECRET, cfg.ACCOUNT_SEQ or None)
    data = {s: api.candle_history(s, "1d", days) for s in symbols}
    fx = api.usd_krw() if any(currency_of(s) == "USD" for s in symbols) else 1400.0
    return data, fx


def load_csv(folder, symbols):
    data = {}
    for s in symbols:
        f = Path(folder) / f"{s}.csv"
        if not f.exists():
            print(f"  {f} 없음, 건너뜀", file=sys.stderr)
            continue
        rows = []
        with open(f, newline="", encoding="utf-8-sig") as fh:
            for r in csv.DictReader(fh):
                r = {k.strip().lower(): v for k, v in r.items() if k}
                try:
                    rows.append({"t": r["date"][:10], "o": float(r["open"]), "h": float(r["high"]),
                                 "l": float(r["low"]), "c": float(r["close"]), "v": float(r.get("volume") or 0)})
                except (KeyError, ValueError):
                    continue
        rows.sort(key=lambda k: k["t"])
        data[s] = rows
    return data


def synthetic(symbols, days, seed=7):
    """국면이 바뀌는 가짜 시세. 프로그램이 도는지 확인하는 용도일 뿐이다."""
    rnd = random.Random(seed)
    dates, d = [], dt.date(2025, 1, 2)
    while len(dates) < days:
        if d.weekday() < 5:
            dates.append(d.isoformat())
        d += dt.timedelta(days=1)
    data = {}
    for s in symbols:
        p = 70000.0 if currency_of(s) == "KRW" else 150.0
        drift, vol, rows = 0.0, .018, []
        for t in dates:
            if rnd.random() < .03:
                drift, vol = rnd.gauss(0, .002), rnd.uniform(.01, .03)
            o = p * math.exp(rnd.gauss(0, vol / 3))
            c = o * math.exp(drift + rnd.gauss(0, vol))
            h, l = max(o, c) * (1 + abs(rnd.gauss(0, vol / 2))), min(o, c) * (1 - abs(rnd.gauss(0, vol / 2)))
            rows.append({"t": t, "o": o, "h": h, "l": l, "c": c, "v": rnd.lognormvariate(13, .4)})
            p = c
        data[s] = rows
    return data


def load_toss_minutes(cfg, symbols, bars):
    from .toss import TossClient
    api = TossClient(cfg.BASE_URL, cfg.CLIENT_ID, cfg.CLIENT_SECRET, cfg.ACCOUNT_SEQ or None)
    data = {s: api.candle_history(s, "1m", bars) for s in symbols}
    fx = api.usd_krw() if any(currency_of(s) == "USD" for s in symbols) else 1400.0
    return data, fx


def load_csv_minutes(folder, symbols):
    """폴더/<종목>.csv: datetime(또는 timestamp, 또는 date+time),open,high,low,close,volume"""
    data = {}
    for s in symbols:
        f = Path(folder) / f"{s}.csv"
        if not f.exists():
            print(f"  {f} 없음, 건너뜀", file=sys.stderr)
            continue
        rows = []
        with open(f, newline="", encoding="utf-8-sig") as fh:
            for r in csv.DictReader(fh):
                r = {k.strip().lower(): v for k, v in r.items() if k}
                t = r.get("datetime") or r.get("timestamp") or (f"{r.get('date', '')} {r.get('time', '')}".strip())
                try:
                    rows.append({"t": _ts(t).isoformat(), "o": float(r["open"]), "h": float(r["high"]),
                                 "l": float(r["low"]), "c": float(r["close"]), "v": float(r.get("volume") or 0)})
                except (KeyError, ValueError):
                    continue
        rows.sort(key=lambda k: k["t"])
        data[s] = rows
    return data


def synthetic_minutes(symbols, days, seed=7):
    """가짜 1분봉 (KRX 09:00~15:30, 하루 390개). 프로그램 점검용일 뿐 수익률에 의미 없다."""
    rnd = random.Random(seed)
    data = {s: [] for s in symbols}
    d, n = dt.date(2025, 1, 2), 0
    px = {s: 70000.0 if currency_of(s) == "KRW" else 150.0 for s in symbols}
    while n < days:
        if d.weekday() < 5:
            n += 1
            t0 = dt.datetime(d.year, d.month, d.day, 9, 0, tzinfo=KST)
            for s in symbols:
                p = px[s] * math.exp(rnd.gauss(0, .01))  # 갭
                drift, vol = rnd.gauss(0, .0003), rnd.uniform(.0008, .002)
                for i in range(390):
                    if rnd.random() < .02:
                        drift = rnd.gauss(0, .0003)
                    o = p
                    c = o * math.exp(drift + rnd.gauss(0, vol))
                    h, l = max(o, c) * (1 + abs(rnd.gauss(0, vol / 2))), min(o, c) * (1 - abs(rnd.gauss(0, vol / 2)))
                    v = rnd.lognormvariate(8, .5) * (3 if i < 30 or i > 360 else 1)
                    data[s].append({"t": (t0 + dt.timedelta(minutes=i)).isoformat(), "o": o, "h": h, "l": l, "c": c, "v": v})
                    p = c
                px[s] = p
        d += dt.timedelta(days=1)
    return data


# ---------------- 시뮬레이션 ----------------
_ts = TM._ts
sessions = TM.sessions


def simulate_day(cfg, data, fx=1400.0, slip=.05, every=None, tm_replays=300):
    """단타 백테스트. 엔진의 단타 규칙(strategy.py 단타 부분 + core/orders 의 시간 규칙)을 1분봉에 돌린다."""
    syms = [s for s in data if len(data[s]) >= 30]
    every = every or max(1, round(cfg.DAY_CYCLE_SEC * max(1, len(syms)) / 60))
    used = {currency_of(s) for s in syms}
    cap = {c: v for c, v in (("KRW", cfg.CAPITAL_KRW), ("USD", cfg.CAPITAL_USD)) if c in used}
    total0 = sum(v * (fx if c == "USD" else 1) for c, v in cap.items())
    to_krw = lambda v, cur: v * fx if cur == "USD" else v  # noqa: E731
    cash = dict(cap)
    sl = slip / 100
    by_day = {}
    for s in syms:
        for ses in sessions(data[s]):
            by_day.setdefault(ses[0]["_t"].date().isoformat(), {})[s] = ses
    trades, curve, fees = [], [], 0.0
    past5 = {s: [] for s in syms}  # 타임머신 재료: 그날 이전 날들의 5분봉
    tm_stats = {"checked": 0, "blocked": 0, "skipped": 0}

    def rt(s):
        return S.round_trip_cost_pct(cfg.SIM_FEE_PCT, cfg.SIM_SELL_TAX_KR_PCT if currency_of(s) == "KRW" else 0.0)

    for d in sorted(by_day):
        day = by_day[d]
        pos, last, ent = {}, {}, {}
        orders, realized, trip = 0, 0.0, False

        def close(s, px, why, t):
            nonlocal fees, realized
            p = pos.pop(s)
            cost = est_cost(cfg, s, "SELL", p["q"] * px)
            fees += to_krw(cost, p["cur"])
            cash[p["cur"]] += p["q"] * px - cost
            pnl = to_krw((px - p["entry"]) * p["q"] - cost - p["buy_cost"], p["cur"])
            realized += pnl
            trades.append({"symbol": s, "by": p["by"], "in": p["t"].isoformat(), "out": t.isoformat(),
                           "entry": p["entry"], "exit": px, "q": p["q"], "pnl_krw": pnl,
                           "ret_pct": (px / p["entry"] - 1) * 100, "why": why, "days": 0,
                           "mins": (t - p["t"]).total_seconds() / 60})

        events = sorted((k["_t"], s, i) for s, bars in day.items() for i, k in enumerate(bars))
        for t, s, i in events:
            bars = day[s]
            k, start, end = bars[i], bars[0]["_t"], bars[-1]["_t"]
            last[s] = k["c"]
            left = (end - t).total_seconds() / 60 + 1  # 이 봉이 끝난 뒤 마감까지 남은 분
            # 1) 보유: 손절·목표 → 시간 규칙 → 추적 손절 올리기
            p = pos.get(s)
            if p and p["i"] < i:
                if k["o"] <= p["stop"]:
                    close(s, k["o"] * (1 - sl), "손절(갭)", t)
                elif k["l"] <= p["stop"]:
                    close(s, p["stop"] * (1 - sl), "추적 손절" if p["trailed"] else "손절", t)
                elif k["o"] >= p["tp"]:
                    close(s, k["o"], "목표(갭)", t)
                elif k["h"] >= p["tp"]:
                    close(s, p["tp"], "목표", t)
                elif left <= cfg.DAY_FLATTEN_MIN or i == len(bars) - 1:
                    close(s, k["c"] * (1 - sl), "마감 전 청산", t)
                elif cfg.DAY_MAX_HOLD_MIN > 0 and (t - p["t"]).total_seconds() >= cfg.DAY_MAX_HOLD_MIN * 60:
                    close(s, k["c"] * (1 - sl), "보유시간 만료", t)
                else:
                    p["hi"] = max(p["hi"], k["h"])
                    if cfg.DAY_BREAKEVEN_R > 0:
                        new = S.day_trail(p["entry"], p["stop"], p["risk0"], p["hi"], rt(s), cfg.DAY_BREAKEVEN_R)
                        if new > p["stop"] and k["c"] > new and \
                                (not p["trailed"] or new - p["stop"] >= p["risk0"] * .25):
                            p["stop"], p["trailed"] = new, True
            # 2) 오늘 손실 한도
            un = sum(to_krw((last[x] - q["entry"]) * q["q"], q["cur"]) for x, q in pos.items())
            day_pct = (realized + un) / total0 * 100
            if day_pct <= -cfg.DAILY_LOSS_PCT:
                trip = True
            # 3) 신규 매수 (엔진처럼 every 분마다 한 번씩 본다)
            since = (t - start).total_seconds() / 60 + 1
            if trip or s in pos or orders >= cfg.MAX_ORDERS_PER_DAY or i % every \
                    or ent.get(s, 0) >= cfg.DAY_MAX_ENTRIES_PER_SYMBOL \
                    or since < cfg.DAY_OPEN_RANGE_MIN or left < cfg.DAY_ENTRY_CUTOFF_MIN:
                continue
            seen = bars[:i + 1]
            p0, cur = k["c"], currency_of(s)
            sig = S.day_signals(seen, p0, cfg.DAY_OPEN_RANGE_MIN)
            score = sum(v for v, _ in sig.values())
            if not S.day_entry_ok(sig, score, cfg.DAY_MIN_SCORE):
                continue
            c = cap[cur]
            plans = [pl for n in S.TRADERS
                     if (pl := S.make_plan(n, p0, S.day_atr(seen), c, min(c * cfg.MAX_POSITION_PCT / 100, cash[cur]),
                                           "atr", (S.DAY_MIN_STOP, S.DAY_MAX_STOP)))
                     and S.day_cost_ok(pl, p0, rt(s), cfg.DAY_EDGE)]
            _, live = S.review(plans)
            budget = cfg.DAILY_LOSS_PCT + day_pct
            live = [pl for pl in live if pl["loss"] * to_krw(c, cur) / total0 <= budget]
            w = S.pick(live, score)
            if not w:
                continue
            if cfg.TM_ENABLED and tm_replays:
                days5, n5 = TM.full_days(past5[s][-cfg.TM_DAYS:])
                until = (end - start).total_seconds() / 60 + 1 - cfg.DAY_FLATTEN_MIN
                if cfg.DAY_MAX_HOLD_MIN > 0:
                    until = min(until, since + cfg.DAY_MAX_HOLD_MIN)
                j = TM.judge(days5, n5, p0, w["stop"], w["tp"], int(since // 5) - 1, int(until // 5) - 1, rt(s),
                             cfg.TM_MIN_R, tm_replays, seed=len(trades), min_sessions=cfg.TM_MIN_SESSIONS)
                if j["ok"] is None:
                    tm_stats["skipped"] += 1
                else:
                    tm_stats["checked"] += 1
                    if not j["ok"]:
                        tm_stats["blocked"] += 1
                        continue
            px = p0 * (1 + sl)
            q = min(w["q"], math.floor(cash[cur] / (px * (1 + cfg.SIM_FEE_PCT / 100))))
            if q < 1:
                continue
            cost = est_cost(cfg, s, "BUY", q * px)
            fees += to_krw(cost, cur)
            cash[cur] -= q * px + cost
            orders += 1
            ent[s] = ent.get(s, 0) + 1
            stop = w["stop"] * px / p0
            pos[s] = {"q": q, "entry": px, "stop": stop, "tp": w["tp"] * px / p0, "risk0": px - stop, "hi": px,
                      "trailed": False, "by": w["n"], "cur": cur, "t": t, "i": i, "buy_cost": cost}
        for s in list(pos):  # 데이터가 마감 전에 끊긴 경우
            close(s, last[s], "마감 전 청산", day[s][-1]["_t"])
        for s, bars in day.items():
            past5[s].append(TM.five_min(bars))
        curve.append((d, sum(to_krw(cash[c], c) for c in cash), 0))

    r = report(cfg, data, syms, trades, curve, total0, fees, "day")
    r["avg_min"] = sum(t["mins"] for t in trades) / len(trades) if trades else 0.0
    r["every_min"] = every
    r["tm"] = tm_stats if cfg.TM_ENABLED and tm_replays else None
    first = {s: data[s][0]["o"] for s in syms}
    r["buy_hold_pct"] = sum(data[s][-1]["c"] / first[s] - 1 for s in syms) / len(syms) * 100 if syms else 0.0
    return r
def _day(t):
    return dt.date.fromisoformat(str(t)[:10])


def simulate(cfg, data, fx=1400.0, stop_mode="atr", slip=.05):
    syms = [s for s in data if len(data[s]) >= 23]
    used = {currency_of(s) for s in syms}  # 거래하는 통화의 자본만 센다 (안 쓰는 통화가 수익률을 희석하지 않게)
    cap = {c: v for c, v in (("KRW", cfg.CAPITAL_KRW), ("USD", cfg.CAPITAL_USD)) if c in used}
    total0 = sum(v * (fx if c == "USD" else 1) for c, v in cap.items())
    to_krw = lambda v, cur: v * fx if cur == "USD" else v  # noqa: E731
    cash = dict(cap)
    idx = {s: {str(k["t"])[:10]: i for i, k in enumerate(data[s])} for s in syms}
    dates = sorted({d for s in syms for d in idx[s]})
    last = {}
    pos, trades, curve = {}, [], []
    fees = 0.0
    sl = slip / 100

    def equity():
        return sum(to_krw(cash[c], c) for c in cash) + sum(
            to_krw(p["q"] * last[s], p["cur"]) for s, p in pos.items())

    def close(s, px, why, d):
        nonlocal fees
        p = pos.pop(s)
        cost = est_cost(cfg, s, "SELL", p["q"] * px)
        fees += to_krw(cost, p["cur"])
        cash[p["cur"]] += p["q"] * px - cost
        pnl = to_krw((px - p["entry"]) * p["q"] - cost - p["buy_cost"], p["cur"])
        trades.append({"symbol": s, "by": p["by"], "in": p["d"], "out": d, "entry": p["entry"], "exit": px,
                       "q": p["q"], "pnl_krw": pnl, "ret_pct": (px / p["entry"] - 1) * 100, "why": why,
                       "days": (_day(d) - _day(p["d"])).days})

    prev_eq = total0
    for d in dates:
        # 1) 보유 종목: 손절·목표·보유 기간
        for s in list(pos):
            i = idx[s].get(d)
            if i is None:
                continue
            k, p = data[s][i], pos[s]
            last[s] = k["c"]
            if k["o"] <= p["stop"]:
                close(s, k["o"] * (1 - sl), "손절(갭)", d)
            elif k["l"] <= p["stop"]:
                close(s, p["stop"] * (1 - sl), "손절", d)
            elif k["o"] >= p["tp"]:
                close(s, k["o"], "목표(갭)", d)
            elif k["h"] >= p["tp"]:
                close(s, p["tp"], "목표", d)
            elif cfg.MAX_HOLD_DAYS > 0 and (_day(d) - _day(p["d"])).days >= cfg.MAX_HOLD_DAYS:
                close(s, k["c"] * (1 - sl), "기간만료", d)
        for s in syms:
            i = idx[s].get(d)
            if i is not None:
                last[s] = data[s][i]["c"]

        # 2) 오늘 손실 한도 (엔진: 오늘 실현 + 평가손익이 -DAILY_LOSS_PCT% 면 신규 매수 중단)
        day_pct = (equity() - prev_eq) / total0 * 100
        orders = 0
        if day_pct > -cfg.DAILY_LOSS_PCT:
            # 3) 신규 매수 (종가 무렵)
            for s in syms:
                i = idx[s].get(d)
                if i is None or i < 22 or s in pos or orders >= cfg.MAX_ORDERS_PER_DAY:
                    continue
                cur = currency_of(s)
                day = data[s][max(0, i - 29):i + 1]
                p0 = day[-1]["c"]
                score = sum(v for v, _ in S.signals(day, p0).values())
                c = cap[cur]
                room = c * cfg.MAX_POSITION_PCT / 100
                plans = [pl for n in S.TRADERS
                         if (pl := S.make_plan(n, p0, S.atr(day), c, min(room, cash[cur]), stop_mode))]
                _, live = S.review(plans)
                left = cfg.DAILY_LOSS_PCT + day_pct
                scale = to_krw(c, cur) / total0
                live = [pl for pl in live if pl["loss"] * scale <= left]
                w = S.pick(live, score)
                if not w:
                    continue
                px = p0 * (1 + sl)
                q = min(w["q"], math.floor(cash[cur] / (px * (1 + cfg.SIM_FEE_PCT / 100))))
                if q < 1:
                    continue
                cost = est_cost(cfg, s, "BUY", q * px)
                fees += to_krw(cost, cur)
                cash[cur] -= q * px + cost
                orders += 1
                pos[s] = {"q": q, "entry": px, "stop": w["stop"] * px / p0, "tp": w["tp"] * px / p0,
                          "by": w["n"], "cur": cur, "d": d, "buy_cost": cost}
        prev_eq = equity()
        curve.append((d, prev_eq, len(pos)))

    for s in list(pos):  # 끝까지 들고 있던 것은 마지막 종가로 평가 청산
        close(s, last[s], "기간끝", dates[-1])
    if curve:
        curve[-1] = (curve[-1][0], equity(), 0)
    return report(cfg, data, syms, trades, curve, total0, fees, stop_mode)


def report(cfg, data, syms, trades, curve, total0, fees, stop_mode):
    eq = [e for _, e, _ in curve] or [total0]
    peak, mdd = eq[0], 0.0
    for e in eq:
        peak = max(peak, e)
        mdd = min(mdd, (e / peak - 1) * 100)
    wins = [t for t in trades if t["pnl_krw"] > 0]
    loss = [t for t in trades if t["pnl_krw"] <= 0]
    gw, gl = sum(t["pnl_krw"] for t in wins), -sum(t["pnl_krw"] for t in loss)
    half = len(eq) // 2

    def group(key):
        g = {}
        for t in trades:
            x = g.setdefault(t[key], {"trades": 0, "wins": 0, "pnl_krw": 0.0})
            x["trades"] += 1
            x["wins"] += t["pnl_krw"] > 0
            x["pnl_krw"] += t["pnl_krw"]
        return g

    bh = [data[s][-1]["c"] / data[s][22]["c"] - 1 for s in syms if len(data[s]) > 23]
    return {
        "stop_mode": stop_mode,
        "from": curve[0][0] if curve else None, "to": curve[-1][0] if curve else None, "days": len(curve),
        "symbols": syms,
        "return_pct": (eq[-1] / total0 - 1) * 100,
        "first_half_pct": (eq[half] / total0 - 1) * 100 if half else 0.0,
        "second_half_pct": (eq[-1] / eq[half] - 1) * 100 if half else 0.0,
        "max_drawdown_pct": mdd,
        "trades": len(trades),
        "win_rate": len(wins) / len(trades) * 100 if trades else 0.0,
        "avg_win_pct": sum(t["ret_pct"] for t in wins) / len(wins) if wins else 0.0,
        "avg_loss_pct": sum(t["ret_pct"] for t in loss) / len(loss) if loss else 0.0,
        "profit_factor": gw / gl if gl else (math.inf if gw else 0.0),
        "avg_days": sum(t["days"] for t in trades) / len(trades) if trades else 0.0,
        "exposure_pct": sum(1 for *_, n in curve if n) / len(curve) * 100 if curve else 0.0,
        "fees_krw": fees,
        "buy_hold_pct": sum(bh) / len(bh) * 100 if bh else 0.0,
        "by_trader": group("by"), "by_symbol": group("symbol"),
        "exits": {w: sum(1 for t in trades if t["why"] == w) for w in sorted({t["why"] for t in trades})},
        "trade_list": trades[-200:],
        "curve": [(d, round(e)) for d, e, _ in curve],
    }


# ---------------- 출력 ----------------
ROWS = [("기간", lambda r: f"{r['from']} ~ {r['to']} ({r['days']}거래일)"),
        ("총수익률", lambda r: f"{r['return_pct']:+.2f}%"),
        ("  앞 절반 / 뒤 절반", lambda r: f"{r['first_half_pct']:+.2f}% / {r['second_half_pct']:+.2f}%"),
        ("단순 보유(동일 비중)", lambda r: f"{r['buy_hold_pct']:+.2f}%"),
        ("최대 낙폭", lambda r: f"{r['max_drawdown_pct']:.2f}%"),
        ("거래 수", lambda r: f"{r['trades']}회"),
        ("승률", lambda r: f"{r['win_rate']:.1f}%"),
        ("평균 이익 / 손실", lambda r: f"{r['avg_win_pct']:+.2f}% / {r['avg_loss_pct']:+.2f}%"),
        ("손익비(PF)", lambda r: f"{r['profit_factor']:.2f}"),
        ("평균 보유", lambda r: f"{r['avg_min']:.0f}분" if r["stop_mode"] == "day" else f"{r['avg_days']:.1f}일"),
        ("투자 중인 날", lambda r: "-" if r["stop_mode"] == "day" else f"{r['exposure_pct']:.0f}%"),
        ("수수료·세금", lambda r: f"{r['fees_krw']:,.0f}원")]
LABEL = {"atr": "ATR 손절(현재)", "pct": "고정 비율(예전)", "day": "단타(당일 매매)"}


def _pad(s, w):
    """한글은 두 칸으로 쳐서 맞춘다."""
    width = sum(2 if unicodedata.east_asian_width(ch) in "WF" else 1 for ch in s)
    return s + " " * max(1, w - width)


def show(results):
    cells = [[f(r) for r in results] for _, f in ROWS]
    w = max(max(len(c) for row in cells for c in row), 16) + 4
    print("\n" + _pad("", 24) + "".join(_pad(LABEL[r["stop_mode"]], w) for r in results))
    for (name, _), row in zip(ROWS, cells):
        print(_pad(name, 24) + "".join(_pad(c, w) for c in row))
    for r in results:
        print(f"\n[{LABEL[r['stop_mode']]}] 청산 사유: " + (", ".join(f"{k} {v}" for k, v in r["exits"].items()) or "-"))
        print("  트레이더별")
        for k, v in r["by_trader"].items():
            print(f"  {k:<6} {v['trades']:>3}회  승률 {v['wins'] / v['trades'] * 100:5.1f}%  손익 {v['pnl_krw']:+,.0f}원")
        print("  종목별")
        for k, v in r["by_symbol"].items():
            print(f"  {k:<7} {v['trades']:>3}회  승률 {v['wins'] / v['trades'] * 100:5.1f}%  손익 {v['pnl_krw']:+,.0f}원")
    r = results[0]
    if r["trades"] < 30:
        print(f"\n⚠ 거래가 {r['trades']}회뿐이라 우연일 수 있습니다. 기간(--days)이나 종목을 늘려 보세요.")
    print("※ AI 리서치 의견은 빠진 결과입니다. 과거 성적이 앞으로를 보장하지 않습니다.")


def main(argv=None):
    ap = argparse.ArgumentParser(description="픽셀 트레이딩 펌 백테스트")
    ap.add_argument("--source", choices=["toss", "csv", "synthetic"], default="toss")
    ap.add_argument("--csv", help="CSV 폴더 (--source csv)")
    ap.add_argument("--symbols", help="종목코드 콤마 구분 (기본: .env 의 SYMBOLS)")
    ap.add_argument("--days", type=int, default=500, help="일봉 개수 (기본 500 ≈ 2년) / 단타 synthetic 은 거래일 수")
    ap.add_argument("--style", choices=["swing", "day"], default=Config.STYLE, help="swing(일봉) / day(단타, 1분봉)")
    ap.add_argument("--bars", type=int, default=3000, help="단타: 토스 1분봉 개수 (기본 3000 ≈ 8거래일)")
    ap.add_argument("--every", type=int, default=0, help="단타: 종목마다 몇 분에 한 번 판단 (기본 DAY_CYCLE_SEC×종목 수)")
    ap.add_argument("--tm-replays", type=int, default=300, help="단타: 타임머신 재생 횟수 (0이면 타임머신 끔, 기본 300)")
    ap.add_argument("--stop", choices=["atr", "pct"], default=Config.STOP_MODE)
    ap.add_argument("--compare", action="store_true", help="ATR 과 고정 비율을 나란히 비교")
    ap.add_argument("--slip", type=float, default=.05, help="미끄러짐 %% (기본 0.05)")
    ap.add_argument("--fx", type=float, default=1400.0, help="원/달러 (csv·synthetic 용)")
    ap.add_argument("--seed", type=int, default=7)
    a = ap.parse_args(argv)
    symbols = [s.strip() for s in a.symbols.split(",")] if a.symbols else [s for s, _ in Config.symbols()]
    fx = a.fx
    if a.style == "day":
        return main_day(a, symbols)
    if a.source == "toss":
        if not (Config.CLIENT_ID and Config.CLIENT_SECRET):
            raise SystemExit("토스 키가 없습니다. .env 에 TOSS_CLIENT_ID/SECRET 를 넣거나 --source csv 를 쓰세요")
        data, fx = load_toss(Config, symbols, a.days)
    elif a.source == "csv":
        if not a.csv:
            raise SystemExit("--csv 폴더를 지정하세요")
        data = load_csv(a.csv, symbols)
    else:
        print("⚠ 가짜 시세입니다. 프로그램 점검용이며 수익률에 의미가 없습니다.")
        data = synthetic(symbols, a.days, a.seed)
    if not any(len(v) >= 23 for v in data.values()):
        raise SystemExit("일봉이 부족합니다 (종목당 23개 이상 필요)")
    modes = ["atr", "pct"] if a.compare else [a.stop]
    results = [simulate(Config, data, fx, m, a.slip) for m in modes]
    show(results)
    save(results, a.source)


def main_day(a, symbols):
    fx = a.fx
    if a.source == "toss":
        if not (Config.CLIENT_ID and Config.CLIENT_SECRET):
            raise SystemExit("토스 키가 없습니다. .env 에 TOSS_CLIENT_ID/SECRET 를 넣거나 --source csv 를 쓰세요")
        data, fx = load_toss_minutes(Config, symbols, a.bars)
    elif a.source == "csv":
        if not a.csv:
            raise SystemExit("--csv 폴더를 지정하세요")
        data = load_csv_minutes(a.csv, symbols)
    else:
        print("⚠ 가짜 시세입니다. 프로그램 점검용이며 수익률에 의미가 없습니다.")
        data = synthetic_minutes(symbols, min(a.days, 60), a.seed)
    if not any(len(v) >= 30 for v in data.values()):
        raise SystemExit("1분봉이 부족합니다 (종목당 30개 이상 필요)")
    r = simulate_day(Config, data, fx, a.slip, a.every or None, a.tm_replays)
    show([r])
    if r["tm"]:
        t = r["tm"]
        print(f"※ 타임머신: {t['checked']}번 재생해 {t['blocked']}번 막음, 자료 부족으로 {t['skipped']}번 건너뜀")
    print(f"※ 종목마다 {r['every_min']}분에 한 번 판단했습니다. 같은 봉 안의 움직임 순서는 알 수 없어 불리한 쪽으로 쳤습니다.")
    save([r], a.source)


def save(results, source):
    out = Path(Config.DATA_DIR) / "backtest"
    out.mkdir(parents=True, exist_ok=True)
    body = json.dumps({"at": dt.datetime.now(KST).strftime("%Y-%m-%d %H:%M"), "source": source,
                       "results": results}, ensure_ascii=False, default=str)
    (out / "latest.json").write_text(body, encoding="utf-8")
    (out / f"{dt.datetime.now(KST):%Y%m%d-%H%M%S}.json").write_text(body, encoding="utf-8")
    print(f"\n저장: {out / 'latest.json'} (대시보드 '백테스트' 칸에 표시)")


if __name__ == "__main__":
    main()
