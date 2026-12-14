"""성적 기록과 예측 채점.

1. 거래 일지 (data/journal.jsonl): 청산된 거래를 한 줄씩 영구 기록. 모드(demo/dry/live)별로 따로 집계한다.
2. 예측 채점 (data/predictions.json): AI 리서치(TA)와 규칙 신호(RULES)의 의견을 그때 가격과 함께 적어 두고,
   5·10 거래일 뒤 실제 종가로 맞았는지 채점한다. 매수하지 않은 종목도 채점하므로 거래보다 훨씬 빨리 쌓인다.
   - BUY 후 올랐으면 맞음, AVOID 후 내렸으면 맞음. HOLD 는 맞고 틀림을 따지지 않는다.
   - '그냥 올랐던 비율'(기준선)과 'BUY 뒤 평균 수익 - AVOID 뒤 평균 수익'(차이)을 함께 본다.
     상승장에서는 아무렇게나 BUY 해도 맞히므로, 기준선보다 나은지가 중요하다.
3. 실거래 준비도: 위 기록과 백테스트로 live 전환 전에 확인할 항목. 참고용이며 강제하지 않는다.
"""
import datetime as dt
import json
import threading
from pathlib import Path

try:
    from zoneinfo import ZoneInfo
    NY = ZoneInfo("America/New_York")
except Exception:  # tzdata 가 없는 환경
    NY = dt.timezone(dt.timedelta(hours=-5))
KST = dt.timezone(dt.timedelta(hours=9))
HORIZONS = (5, 10)  # 거래일


def market_date(symbol, when=None):
    """그 종목 시장의 현지 날짜 (일봉 날짜와 맞추기 위해)."""
    when = when or dt.datetime.now(KST)
    is_kr = len(symbol) == 6 and symbol[0].isdigit()
    return when.astimezone(KST if is_kr else NY).date().isoformat()


def ta_action(score):
    return "BUY" if score >= 2 else "AVOID" if score <= -2 else "HOLD"


def exit_kind(t):
    w = t["why"]
    return "손절" if "손절" in w else "목표" if ("목표" in w or "익절" in w) else \
        "기간만료" if ("보유" in w or "기간" in w) else "기타"


def _pf(gain, loss):
    return gain / loss if loss else (99.0 if gain else 0.0)


class Tracker:
    def __init__(self, data_dir, mode):
        self.dir = Path(data_dir)
        self.dir.mkdir(parents=True, exist_ok=True)
        self.mode = mode
        self.jf = self.dir / "journal.jsonl"
        self.pf = self.dir / "predictions.json"
        self.lock = threading.Lock()
        self._cache = {}

    # ---------- 거래 일지 ----------
    def record_trade(self, t):
        t = {"mode": self.mode, "at": dt.datetime.now(KST).isoformat(timespec="seconds"), **t}
        with self.lock, open(self.jf, "a", encoding="utf-8") as f:
            f.write(json.dumps(t, ensure_ascii=False) + "\n")

    def trades(self, mode=None):
        if not self.jf.exists():
            return []
        out = []
        for line in self.jf.read_text(encoding="utf-8").splitlines():
            try:
                t = json.loads(line)
            except ValueError:
                continue
            if t.get("mode") == (mode or self.mode):
                out.append(t)
        return out

    @staticmethod
    def trade_stats(trades, capital_krw):
        wins = [t for t in trades if t["pnl_krw"] > 0]
        loss = [t for t in trades if t["pnl_krw"] <= 0]
        cum, peak, mdd, curve = 0.0, 0.0, 0.0, []
        for t in trades:
            cum += t["pnl_krw"]
            peak = max(peak, cum)
            mdd = min(mdd, cum - peak)
            curve.append([t["at"][:10], round(cum)])

        def group(key):
            g = {}
            for t in trades:
                k = key(t)
                x = g.setdefault(k, {"trades": 0, "wins": 0, "pnl_krw": 0.0})
                x["trades"] += 1
                x["wins"] += t["pnl_krw"] > 0
                x["pnl_krw"] += t["pnl_krw"]
            return g

        return {
            "trades": len(trades),
            "win_rate": len(wins) / len(trades) * 100 if trades else 0.0,
            "avg_win_pct": sum(t["ret_pct"] for t in wins) / len(wins) if wins else 0.0,
            "avg_loss_pct": sum(t["ret_pct"] for t in loss) / len(loss) if loss else 0.0,
            "profit_factor": _pf(sum(t["pnl_krw"] for t in wins), -sum(t["pnl_krw"] for t in loss)),
            "pnl_krw": cum,
            "pnl_pct": cum / capital_krw * 100 if capital_krw else 0.0,
            "mdd_krw": mdd,
            "mdd_pct": mdd / capital_krw * 100 if capital_krw else 0.0,
            "avg_days": sum(t.get("days", 0) for t in trades) / len(trades) if trades else 0.0,
            "by_trader": group(lambda t: t["by"]),
            "by_symbol": group(lambda t: t.get("name") or t["symbol"]),
            "by_exit": group(exit_kind),
            "curve": curve[-200:],
            "recent": list(reversed(trades[-15:])),
        }

    # ---------- 예측 ----------
    def _load_preds(self):
        if not self.pf.exists():
            return []
        try:
            return json.loads(self.pf.read_text(encoding="utf-8"))
        except ValueError:
            return []

    def _save_preds(self, ps):
        tmp = self.pf.with_suffix(".tmp")
        tmp.write_text(json.dumps(ps, ensure_ascii=False), encoding="utf-8")
        tmp.replace(self.pf)

    def predict(self, source, symbol, action, price, conf=None, score=None, when=None):
        """하루에 출처·종목당 하나만 남긴다 (같은 날 다시 오면 첫 의견 유지)."""
        if not price:
            return False
        d = market_date(symbol, when)
        with self.lock:
            ps = self._load_preds()
            if any(p["src"] == source and p["symbol"] == symbol and p["d"] == d for p in ps):
                return False
            ps.append({"src": source, "symbol": symbol, "d": d, "action": action, "conf": conf, "score": score,
                       "price": price, "mode": self.mode, "out": {}})
            self._save_preds(ps)
        return True

    def evaluate(self, candles_of):
        """채점이 덜 된 예측을 일봉으로 채점. candles_of(symbol) → 오래된 순 일봉(t 포함). 채점한 개수."""
        with self.lock:
            ps = self._load_preds()
        todo = [p for p in ps if len(p["out"]) < len(HORIZONS)]
        n, cache = 0, {}
        for p in todo:
            if p["symbol"] not in cache:
                try:
                    cache[p["symbol"]] = [k for k in candles_of(p["symbol"]) if k.get("t")]
                except Exception:
                    cache[p["symbol"]] = []
            after = [k for k in cache[p["symbol"]] if str(k["t"])[:10] > p["d"]]
            for h in HORIZONS:
                if str(h) not in p["out"] and len(after) >= h:
                    p["out"][str(h)] = round((after[h - 1]["c"] / p["price"] - 1) * 100, 3)
                    n += 1
        if n:
            with self.lock:
                cur = {(p["src"], p["symbol"], p["d"]): p for p in self._load_preds()}
                for p in todo:
                    k = (p["src"], p["symbol"], p["d"])
                    if k in cur:
                        cur[k]["out"] = p["out"]
                self._save_preds(list(cur.values()))
        return n

    def predictions(self):
        return [p for p in self._load_preds() if p.get("mode") == self.mode]

    @staticmethod
    def pred_stats(preds, min_conf=60):
        """출처별·기간별 채점 결과."""
        out = {}
        for src in sorted({p["src"] for p in preds}):
            mine = [p for p in preds if p["src"] == src]
            s = {"total": len(mine), "h": {}}
            for h in HORIZONS:
                done = [p for p in mine if str(h) in p["out"]]
                r = lambda ps: [p["out"][str(h)] for p in ps]  # noqa: E731
                buy = [p for p in done if p["action"] == "BUY"]
                strong = [p for p in buy if src != "TA" or (p.get("conf") or 0) >= min_conf]
                avoid = [p for p in done if p["action"] == "AVOID"]
                scored = buy + avoid
                hits = sum(1 for p in buy if p["out"][str(h)] > 0) + sum(1 for p in avoid if p["out"][str(h)] < 0)
                avg = lambda xs: sum(xs) / len(xs) if xs else None  # noqa: E731
                s["h"][str(h)] = {
                    "n": len(done), "scored": len(scored),
                    "hit_rate": hits / len(scored) * 100 if scored else None,
                    "base_up": sum(1 for x in r(done) if x > 0) / len(done) * 100 if done else None,
                    "buy_n": len(buy), "buy_avg": avg(r(buy)),
                    "strong_n": len(strong), "strong_avg": avg(r(strong)),
                    "strong_hit": sum(1 for x in r(strong) if x > 0) / len(strong) * 100 if strong else None,
                    "avoid_n": len(avoid), "avoid_avg": avg(r(avoid)),
                    "all_avg": avg(r(done)),
                }
                b, a = s["h"][str(h)]["buy_avg"], s["h"][str(h)]["avoid_avg"]
                s["h"][str(h)]["spread"] = b - a if b is not None and a is not None else None
            out[src] = s
        return out

    # ---------- 실거래 준비도 ----------
    @staticmethod
    def readiness(dry, preds, backtest, ta_enabled, style="swing"):
        """(항목, 통과 여부, 현재 값) 목록. dry = dry 모드 trade_stats."""
        items = [
            ("dry 모드 거래 30회 이상", dry["trades"] >= 30, f"{dry['trades']}회"),
            ("dry 손익비(PF) 1.2 이상", dry["trades"] >= 10 and dry["profit_factor"] >= 1.2,
             f"{dry['profit_factor']:.2f}" if dry["trades"] else "-"),
            ("dry 누적 손익 플러스", dry["trades"] > 0 and dry["pnl_krw"] > 0, f"{dry['pnl_krw']:+,.0f}원"),
            ("dry 최대 낙폭 자본의 5% 이내", dry["trades"] > 0 and dry["mdd_pct"] > -5, f"{dry['mdd_pct']:.1f}%"),
        ]
        bt = None
        if backtest:
            bt = next((r for r in backtest.get("results", []) if r.get("stop_mode") == ("day" if style == "day" else "atr")), None)
        items.append(("토스 데이터 백테스트 PF 1.1 이상 (거래 30회+)",
                      bool(bt and backtest.get("source") == "toss" and bt["trades"] >= 30 and bt["profit_factor"] >= 1.1),
                      f"{bt['profit_factor']:.2f} ({backtest.get('source')}, {bt['trades']}회)" if bt else "실행 전"))
        if ta_enabled:
            h = (preds.get("TA") or {}).get("h", {}).get("10") or {}
            ok = (h.get("strong_n") or 0) >= 20 and h.get("strong_avg") is not None and h.get("all_avg") is not None \
                and h["strong_avg"] > h["all_avg"]
            items.append(("AI 매수 의견 20건+ 이 평균보다 나음 (10일)", ok,
                          f"{h.get('strong_n') or 0}건" + (f", {h['strong_avg']:+.2f}% vs 평균 {h['all_avg']:+.2f}%"
                                                         if h.get("strong_avg") is not None else "")))
        return items
