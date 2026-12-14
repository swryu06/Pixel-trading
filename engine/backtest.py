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


# ---------------- 시뮬레이션 ----------------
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
        ("평균 보유", lambda r: f"{r['avg_days']:.1f}일"),
        ("투자 중인 날", lambda r: f"{r['exposure_pct']:.0f}%"),
        ("수수료·세금", lambda r: f"{r['fees_krw']:,.0f}원")]
LABEL = {"atr": "ATR 손절(현재)", "pct": "고정 비율(예전)"}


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
    ap.add_argument("--days", type=int, default=500, help="일봉 개수 (기본 500 ≈ 2년)")
    ap.add_argument("--stop", choices=["atr", "pct"], default=Config.STOP_MODE)
    ap.add_argument("--compare", action="store_true", help="ATR 과 고정 비율을 나란히 비교")
    ap.add_argument("--slip", type=float, default=.05, help="미끄러짐 %% (기본 0.05)")
    ap.add_argument("--fx", type=float, default=1400.0, help="원/달러 (csv·synthetic 용)")
    ap.add_argument("--seed", type=int, default=7)
    a = ap.parse_args(argv)
    symbols = [s.strip() for s in a.symbols.split(",")] if a.symbols else [s for s, _ in Config.symbols()]
    fx = a.fx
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
    out = Path(Config.DATA_DIR) / "backtest"
    out.mkdir(parents=True, exist_ok=True)
    body = json.dumps({"at": dt.datetime.now(KST).strftime("%Y-%m-%d %H:%M"), "source": a.source,
                       "results": results}, ensure_ascii=False, default=str)
    (out / "latest.json").write_text(body, encoding="utf-8")
    (out / f"{dt.datetime.now(KST):%Y%m%d-%H%M%S}.json").write_text(body, encoding="utf-8")
    print(f"\n저장: {out / 'latest.json'} (대시보드 '백테스트' 칸에 표시)")


if __name__ == "__main__":
    main()
