"""엔진 본체: 사무실 에이전트 파이프라인 + 안전장치 + 상태 저장."""
import datetime as dt
import json
import logging
import math
import threading
import time
import os
import traceback
import uuid

from .breaker import LABEL, Breaker
from .broker import KST
from .config import currency_of
from .redact import redact, register
from .retention import sweep
from .toss import TossError

log = logging.getLogger("engine")

TRADERS = {  # 이름: (자본 대비 기본 비중, 손절폭, 목표폭)
    "ACE": (.20, .008, .016),
    "BLITZ": (.35, .006, .012),
    "ZEN": (.10, .012, .024),
}
RISK = {"GUARD": .15, "SHIELD": .25, "LOCK": .40}  # 계획당 허용 손실 (해당 통화 자본 대비 %)
AGENTS = ["TA", "TARO", "DIANA", "NOVA", "VIBE", "BULL", "BEAR", "CEO", *TRADERS, *RISK]


def eun(word):
    """은/는 조사: 받침이 있으면 '은', 없으면 '는', 한글이 아니면 '은(는)'."""
    c = word[-1] if word else ""
    if "가" <= c <= "힣":
        return word + ("은" if (ord(c) - 0xAC00) % 28 else "는")
    return word + "은(는)"


def today():
    return dt.datetime.now(KST).date().isoformat()


class Engine:
    def __init__(self, cfg, broker):
        self.cfg, self.b = cfg, broker
        self.symbols = cfg.symbols()
        self.names = dict(self.symbols)
        self.lock = threading.RLock()
        self.file = cfg.DATA_DIR / "state.json"
        cfg.DATA_DIR.mkdir(parents=True, exist_ok=True)
        self.s = {
            "day": {"d": today(), "orders": 0, "realized_krw": 0.0, "trip": False},
            "positions": [], "orders": [], "log": [], "last": {},
            "kill": False, "rr": 0, "research": {}, "asks": [],
        }
        self._load()
        # 로그·대시보드에 비밀값이 나가지 않도록 등록 (Munder Difflin redactSecrets 이식)
        register(cfg.CLIENT_SECRET, cfg.DASHBOARD_TOKEN,
                 *(os.environ.get(k, "") for k in ("ANTHROPIC_API_KEY", "OPENAI_API_KEY", "GEMINI_API_KEY",
                                                   "DEEPSEEK_API_KEY", "OPENROUTER_API_KEY", "TAURIC_API_KEY")))
        self.breaker = Breaker(cfg.BREAKER_ERROR_LIMIT, cfg.BREAKER_REPEAT_LIMIT, cfg.BREAKER_HARD_STOP)
        self._swept = None
        # 화면용 (저장 안 함)
        self.view = {"stage": "시작 중", "cur": self.symbols[0][0], "chart": [],
                     "agents": {a: ["대기", ""] for a in AGENTS}}
        self.research = None
        if cfg.TA_ENABLED:
            from .research import Research
            self.research = Research(cfg, self)

    # ---------- 저장 ----------
    def _load(self):
        if self.file.exists():
            try:
                self.s.update(json.loads(self.file.read_text(encoding="utf-8")))
            except Exception:
                log.exception("state.json 을 읽지 못했습니다. 새로 시작합니다")

    def save(self):
        with self.lock:
            tmp = self.file.with_suffix(".tmp")
            tmp.write_text(json.dumps(self.s, ensure_ascii=False, indent=1), encoding="utf-8")
            tmp.replace(self.file)

    # ---------- 화면/로그 ----------
    def say(self, who, msg):
        msg = redact(str(msg))
        t = dt.datetime.now(KST).strftime("%m-%d %H:%M:%S")
        with self.lock:
            self.s["log"].append([t, who, msg])
            self.s["log"] = self.s["log"][-200:]
        log.info("%s %s", who, msg)

    def st(self, who, text, cls=""):
        self.view["agents"][who] = [text, cls]

    def stage(self, t):
        self.view["stage"] = t

    def pause(self, sec=.8):
        time.sleep(sec)  # 대시보드에서 진행 모습이 보이도록

    # ---------- 손익/한도 ----------
    def fx(self):
        try:
            return self.b.usd_krw()
        except Exception:
            return 1400.0

    def to_krw(self, v, cur):
        return v if cur == "KRW" else v * self.fx()

    def capital_krw(self):
        return self.cfg.CAPITAL_KRW + self.cfg.CAPITAL_USD * self.fx()

    def cap(self, cur):
        return self.cfg.CAPITAL_KRW if cur == "KRW" else self.cfg.CAPITAL_USD

    def roll_day(self):
        d = self.s["day"]
        if d["d"] != today():
            self.s["day"] = {"d": today(), "orders": 0, "realized_krw": 0.0, "trip": False}
            for p in self.s["positions"]:
                p["base"] = self.s["last"].get(p["symbol"], p["entry"])
            self.say("GUARD", "날짜가 바뀌어 일일 한도를 초기화했습니다")
            self.save()

    def day_pnl_krw(self):
        un = 0.0
        for p in self.s["positions"]:
            last = self.s["last"].get(p["symbol"], p["entry"])
            un += self.to_krw((last - p["base"]) * p["qty"], p["cur"])
        return self.s["day"]["realized_krw"] + un

    def day_pnl_pct(self):
        return self.day_pnl_krw() / self.capital_krw() * 100

    def blocked(self):
        """신규 매수를 막아야 하면 이유를, 아니면 빈 문자열."""
        self.roll_day()
        d, lim = self.s["day"], self.cfg.DAILY_LOSS_PCT
        if self.s["kill"]:
            return "긴급정지 중입니다"
        if self.breaker.level in ("constrained", "stopped"):
            return f"서킷 브레이커 {LABEL[self.breaker.level]} ({self.breaker.reason})"
        if not d["trip"] and self.day_pnl_pct() <= -lim:
            d["trip"] = True
            self.say("GUARD", f"⛔ 오늘 손실이 한도 -{lim}% 에 닿았습니다. 오늘은 신규 매수를 막습니다")
            self.save()
        if d["trip"]:
            return f"오늘 손실이 한도 -{lim}% 에 닿았습니다"
        if d["orders"] >= self.cfg.MAX_ORDERS_PER_DAY:
            return f"하루 주문 {self.cfg.MAX_ORDERS_PER_DAY}회를 모두 썼습니다"
        return ""

    # ---------- 시세 감시 (손절/익절) ----------
    def monitor(self):
        syms = sorted({p["symbol"] for p in self.s["positions"]} | {self.view["cur"]})
        px = self.b.prices(syms)
        with self.lock:
            self.s["last"].update(px)
            ch, c = self.view["chart"], px.get(self.view["cur"])
            if ch and c:
                k = ch[-1]
                k["c"], k["h"], k["l"] = c, max(k["h"], c), min(k["l"], c)
        self._sync_holdings()
        for p in list(self.s["positions"]):
            last = px.get(p["symbol"])
            if last is None or not self.b.market_open(p["symbol"]):
                continue
            hit = "손절" if last <= p["stop"] else "익절" if last >= p["tp"] else ""
            if not hit:
                continue
            self.say(p["by"], f"{self.names.get(p['symbol'], p['symbol'])} {hit}가 도달 ({self.fmt(last, p['cur'])}). 시장가 매도합니다")
            try:
                q, avg = self.b.sell_market(p["symbol"], p["qty"])
            except TossError as e:
                self.breaker.record_reject(f"SELL:{p['symbol']}:{e.code}")
                self.say("GUARD", f"⚠ 매도 주문 거절: {e}. 다음 감시 때 다시 시도합니다")
                continue
            if q <= 0:
                self.say("GUARD", "⚠ 매도 체결이 확인되지 않았습니다. 다음 감시 때 다시 시도합니다")
                continue
            pnl = self.to_krw((avg - p["base"]) * q, p["cur"])
            with self.lock:
                self.s["day"]["realized_krw"] += pnl
                p["qty"] -= q
                if p["qty"] <= 1e-9:
                    self.s["positions"].remove(p)
                self.s["orders"].insert(0, self._order_row("매도", p["symbol"], q, avg, p["by"], hit))
            self.say(p["by"], f"{hit} 청산 {q:g}주 @{self.fmt(avg, p['cur'])} (오늘 손익 반영 {pnl:+,.0f}원)")
            self.save()
        self.blocked()

    def _sync_holdings(self):
        """실계좌 모드: 사용자가 직접 팔았으면 엔진 포지션도 줄인다."""
        h = self.b.holdings()
        if h is None:
            return
        for p in list(self.s["positions"]):
            have = h.get(p["symbol"], 0.0)
            if have + 1e-9 < p["qty"]:
                self.say("GUARD", f"{p['symbol']} 계좌 보유수량({have:g})이 엔진 기록({p['qty']:g})보다 적어 맞춥니다")
                with self.lock:
                    if have <= 0:
                        self.s["positions"].remove(p)
                    else:
                        p["qty"] = have
                self.save()

    # ---------- 분석 → 결재 파이프라인 ----------
    def fmt(self, v, cur):
        return f"{v:,.0f}" if cur == "KRW" else f"{v:,.2f}"

    def _order_row(self, side, sym, q, p, by, note=""):
        return {"t": dt.datetime.now(KST).strftime("%m-%d %H:%M"), "side": side, "symbol": sym,
                "name": self.names.get(sym, sym), "qty": q, "price": p, "by": by,
                "cur": currency_of(sym), "note": note, "mode": self.cfg.MODE}

    def analyze(self, sym):
        name, cur = self.names[sym], currency_of(sym)
        self.view["cur"] = sym
        for a in AGENTS:
            if a != "TA":
                self.st(a, "대기")
        why = self.blocked()
        if why:
            self.stage("한도 도달 · 신규 매수 중단")
            if why != getattr(self, "_last_block", None):  # 같은 사유는 한 번만 알림
                self.say("GUARD", f"⛔ {why}. 신규 매수 분석을 쉽니다")
            self._last_block = why
            return
        self._last_block = None
        if not self.b.market_open(sym):
            self.stage(f"{name} 장 마감")
            return

        # 0) AI 리서치 데스크 (TradingAgents) 의견
        ta = self.research.get(sym) if self.research else None
        if self.research and not ta:
            self.say("TA", f"{name} AI 리서치가 아직 없어 준비 중입니다. 결과가 나오기 전엔 매수하지 않습니다")

        # 1) 애널리스트
        self.stage(f"{name} · 애널리스트 자료 수집")
        for a in ("TARO", "DIANA", "NOVA", "VIBE"):
            self.st(a, "수집 중", "on")
        day = self.b.candles(sym, "1d", 30)
        mins = self.b.candles(sym, "1m", 60)
        self.view["chart"] = mins[-32:]
        if len(day) < 21 or len(mins) < 31:
            self.say("TARO", f"{name} 데이터가 부족해 이번엔 건너뜁니다")
            return
        p0 = self.b.prices([sym]).get(sym) or mins[-1]["c"]  # 실시간 현재가
        with self.lock:
            self.s["last"][sym] = p0
        closes = [k["c"] for k in day]
        ma5 = sum(closes[-5:]) / 5
        r20 = (closes[-1] / closes[-21] - 1) * 100
        vol5 = sum(k["v"] for k in day[-6:-1]) / 5 or 1
        vr = day[-1]["v"] / vol5
        day_up = day[-1]["c"] >= day[-1]["o"]
        mom = (mins[-1]["c"] / mins[-31]["c"] - 1) * 100

        sig = {
            "TARO": (1 if p0 > ma5 else -1, f"5일선 {'위' if p0 > ma5 else '아래'}, 단기 {'상승' if p0 > ma5 else '하락'} 흐름"),
            "DIANA": (1 if r20 > 3 else -1 if r20 < -3 else 0, f"20일 수익률 {r20:+.1f}%"),
            "NOVA": ((1 if day_up else -1) if vr > 1.3 else 0, f"거래량 5일 평균의 {vr:.1f}배, 오늘 {'양봉' if day_up else '음봉'}"),
            "VIBE": (1 if mom > .3 else -1 if mom < -.3 else 0, f"최근 30분 {mom:+.2f}%"),
        }
        for a, (_, msg) in sig.items():
            self.pause(.4)
            self.say(a, msg)
            self.st(a, "보고 완료", "done")
        score = sum(v for v, _ in sig.values())
        if ta:
            tv = 2 if ta["action"] == "BUY" and ta["confidence"] >= self.cfg.TA_MIN_CONF else -2 if ta["action"] == "AVOID" else 0
            score += tv
            sig["TA"] = (tv, f"AI 리서치 {ta['action']} (확신 {ta['confidence']}): {ta['summary']}")
            self.say("TA", f"{ta['at']} 리서치 의견 {ta['action']} · 확신 {ta['confidence']} → 점수 {tv:+d}")

        # 2) 토론
        self.stage("강세 vs 약세 토론")
        pros = [m for a, (v, m) in sig.items() if v > 0] or ["많이 빠진 만큼 반등 여지도 있습니다"]
        cons = [m for a, (v, m) in sig.items() if v < 0] or ["올라온 만큼 되돌림 위험이 있습니다"]
        for i in range(2):
            self.st("BULL", "주장 중", "on"); self.pause(); self.say("BULL", pros[i % len(pros)]); self.st("BULL", "대기")
            self.st("BEAR", "반박 중", "on"); self.pause(); self.say("BEAR", cons[i % len(cons)]); self.st("BEAR", "대기")
        self.st("BULL", "토론 끝", "done"); self.st("BEAR", "토론 끝", "done")
        mood = "공격적으로" if score >= 2 else "보수적으로" if score <= -2 else "균형 있게"
        self.say("CEO", f"토론 정리: 시장 점수 {score:+d} → {mood} 갑니다")

        # 3) 트레이더 계획
        self.stage("트레이더 매매 계획")
        cap = self.cap(cur)
        held = sum(p["qty"] * p["entry"] for p in self.s["positions"] if p["symbol"] == sym)
        room_pos = cap * self.cfg.MAX_POSITION_PCT / 100 - held
        try:
            bp = self.b.buying_power(cur)
        except Exception as e:
            self.say("GUARD", f"매수 가능 금액 조회 실패: {e}")
            return
        plans = []
        for n, (base, s, t) in TRADERS.items():
            self.st(n, "계획 작성", "on"); self.pause(.5)
            budget = min(cap * base, room_pos, bp)
            q = math.floor(budget / p0) if budget > 0 else 0
            if q < 1:
                self.say(n, "종목당 한도나 매수 가능 금액 때문에 살 수 있는 수량이 없습니다")
                self.st(n, "계획 없음", "no")
                continue
            stop, tp = p0 * (1 - s), p0 * (1 + t)
            loss = q * (p0 - stop) / cap * 100
            plans.append({"n": n, "q": q, "stop": stop, "tp": tp, "loss": loss, "rr": t / s, "v": []})
            self.say(n, f"매수 {q}주 · 손절 {self.fmt(stop, cur)} · 목표 {self.fmt(tp, cur)}")
            self.st(n, "제출 완료", "done")

        # 4) 리스크 심사
        self.stage("리스크 심사")
        for r, lim in RISK.items():
            self.st(r, "심사 중", "on"); self.pause(.5)
            no = []
            for pl in plans:
                ok = pl["loss"] <= lim
                pl["v"].append(ok)
                if not ok:
                    no.append(pl["n"])
            self.say(r, f"{', '.join(no)} 계획 반대 (손실위험 한도 {lim}% 초과)" if no else "모든 계획 통과")
            self.st(r, f"반대 {len(no)}건" if no else "전원 통과", "no" if no else "done")
        live = [pl for pl in plans if sum(pl["v"]) >= 2]
        budget_left = self.cfg.DAILY_LOSS_PCT + self.day_pnl_pct()
        # 계획 손실(통화 자본 대비 %)을 전체 자본 대비 %로 환산해 남은 여유와 비교
        scale = self.to_krw(cap, cur) / self.capital_krw()
        cut = [pl for pl in live if pl["loss"] * scale > budget_left]
        if cut:
            live = [pl for pl in live if pl not in cut]
            self.say("GUARD", f"{', '.join(pl['n'] for pl in cut)} 계획 제외 (오늘 남은 손실 여유 {max(0, budget_left):.2f}%)")

        # 5) 대표 결재
        self.stage("대표 결재")
        self.st("CEO", "검토 중", "on"); self.pause(1)
        if any(a["symbol"] == sym for a in self.open_asks()):
            self.say("CEO", f"{eun(name)} 이미 승인 대기 중인 요청이 있습니다"); self.st("CEO", "승인 대기", "on"); return
        if any(p["symbol"] == sym for p in self.s["positions"]):
            self.say("CEO", f"{eun(name)} 이미 보유 중이라 추가 매수하지 않습니다"); self.st("CEO", "보류", "no"); return
        if self.research:
            if not ta:
                self.say("CEO", "AI 리서치 결과를 기다리는 중이라 결재를 보류합니다"); self.st("CEO", "리서치 대기", "no"); return
            if ta["action"] != "BUY" or ta["confidence"] < self.cfg.TA_MIN_CONF:
                self.say("CEO", f"AI 리서치가 {ta['action']}(확신 {ta['confidence']}) 의견이라 매수하지 않습니다")
                self.st("CEO", "리서치 반대", "no"); return
        if score <= -3:
            self.say("CEO", "분석이 전부 부정적이라 매수하지 않고 관망합니다"); self.st("CEO", "관망", "no"); return
        if not live:
            self.say("CEO", "안전한 계획이 없어 전원 반려합니다. 관망합니다"); self.st("CEO", "전원 반려", "no"); return
        why = self.blocked()
        if why:
            self.say("CEO", f"{why}. 결재하지 않습니다"); self.st("CEO", "한도 반려", "no"); return
        fit = {"BLITZ": score >= 2, "ACE": -2 < score < 2, "ZEN": score <= -2}
        live.sort(key=lambda pl: pl["rr"] + (1 if fit[pl["n"]] else 0) - pl["loss"] * 2, reverse=True)
        w = live[0]
        tag = "실주문" if self.b.live else "가상"
        plan = {k: w[k] for k in ("n", "q", "stop", "tp", "loss", "rr")}
        if self.cfg.APPROVAL_MODE == "ask":
            self.ask_human(sym, plan, p0)
            return
        self.say("CEO", f"{w['n']}의 계획을 결재합니다{' (지금 시장에 맞는 성향)' if fit[w['n']] else ''}. [{tag}]")
        self.st("CEO", "결재 완료", "done")
        self.execute(sym, plan, p0)

    # ---------- 체결 ----------
    def execute(self, sym, w, p0):
        name, cur = self.names[sym], currency_of(sym)
        with self.lock:
            self.s["day"]["orders"] += 1  # 접수 시점에 횟수 차감 (미체결이어도 1회)
        self.save()
        try:
            q, avg = self.b.buy(sym, w["q"], p0)
        except TossError as e:
            self.breaker.record_reject(f"BUY:{sym}:{e.code}")
            self.say("GUARD", f"⚠ {name} 매수 주문 거절: {e}")
            return
        if q <= 0:
            self.say("GUARD", f"{name} 매수가 시간 안에 체결되지 않아 취소했습니다")
            return
        with self.lock:
            self.s["positions"].append({"symbol": sym, "qty": q, "entry": avg, "base": avg,
                                        "stop": w["stop"], "tp": w["tp"], "by": w["n"], "cur": cur,
                                        "opened": dt.datetime.now(KST).isoformat(timespec="seconds")})
            self.s["orders"].insert(0, self._order_row("매수", sym, q, avg, w["n"]))
            self.s["orders"] = self.s["orders"][:50]
        self.say("GUARD", f"{name} {q:g}주 @{self.fmt(avg, cur)} 체결 · 오늘 주문 {self.s['day']['orders']}/{self.cfg.MAX_ORDERS_PER_DAY}회")
        self.save()

    # ---------- 결재 요청 (Munder Difflin 'Ask me' 방식) ----------
    # 열린 요청 = 질문이 있고, 답(a)이나 기각(dismissedAt)이 '문자열로' 적히지 않은 것. 처리된 요청(done)은 기록일 뿐이다.
    @staticmethod
    def _ask_closed(a):
        return (isinstance(a.get("a"), str) and a["a"] != "") or (isinstance(a.get("dismissedAt"), str) and a["dismissedAt"] != "")

    def open_asks(self):
        return [a for a in self.s["asks"] if not a.get("done") and not self._ask_closed(a)]

    def ask_human(self, sym, plan, p0):
        cur = currency_of(sym)
        a = {"id": uuid.uuid4().hex[:8], "symbol": sym, "name": self.names[sym], "cur": cur, "plan": plan, "p0": p0,
             "q": f"{self.names[sym]} {plan['q']}주 매수 (@{self.fmt(p0, cur)}, 손절 {self.fmt(plan['stop'], cur)}, 목표 {self.fmt(plan['tp'], cur)}, 작성 {plan['n']})",
             "askedAt": dt.datetime.now(KST).isoformat(timespec="seconds"),
             "expires": time.time() + self.cfg.APPROVAL_TIMEOUT_SEC}
        with self.lock:
            self.s["asks"] = [x for x in self.s["asks"] if not x.get("done")][-20:] + [a]
        self.say("CEO", f"결재 요청을 올렸습니다: {a['q']}. {self.cfg.APPROVAL_TIMEOUT_SEC // 60}분 안에 대시보드에서 승인해 주세요")
        self.st("CEO", "승인 대기", "on")
        self.save()

    def answer_ask(self, ask_id, approve):
        with self.lock:
            for a in self.s["asks"]:
                if a["id"] == ask_id and not a.get("done") and not self._ask_closed(a):
                    a["a"] = "approve" if approve else "reject"
                    a["answeredAt"] = dt.datetime.now(KST).isoformat(timespec="seconds")
                    self.save()
                    return True
        return False

    def process_asks(self):
        for a in list(self.s["asks"]):
            if a.get("done"):
                continue
            if not self._ask_closed(a):
                if time.time() > a["expires"]:
                    a["dismissedAt"] = dt.datetime.now(KST).isoformat(timespec="seconds")
                    a["done"] = True
                    self.say("CEO", f"{a['name']} 결재 요청이 시간 안에 승인되지 않아 취소했습니다")
                    self.save()
                continue
            a["done"] = True
            self.save()
            if a.get("a") != "approve":
                self.say("CEO", f"{a['name']} 매수 요청이 반려됐습니다")
                continue
            why = self.blocked()
            if why or not self.b.market_open(a["symbol"]):
                self.say("CEO", f"승인됐지만 {why or '장이 닫혀'} 매수하지 않습니다")
                continue
            px = self.b.prices([a["symbol"]]).get(a["symbol"], a["p0"])
            drift = abs(px / a["p0"] - 1) * 100
            if drift > self.cfg.APPROVAL_MAX_DRIFT_PCT:
                self.say("CEO", f"승인 사이 가격이 {drift:.2f}% 움직여 계획이 낡았습니다. 매수하지 않습니다")
                continue
            self.say("CEO", f"사장님 승인: {a['q']}")
            self.execute(a["symbol"], a["plan"], px)

    # ---------- 루프 ----------
    def run_forever(self, stop_event):
        mode = {"demo": "데모 (가상 시세·가상 주문)", "dry": "DRY-RUN (실제 시세·가상 주문)", "live": "LIVE (실제 주문)"}[self.cfg.MODE]
        self.say("CEO", f"엔진 시작 · 모드 {mode}")
        next_cycle = 0.0
        while not stop_event.is_set():
            try:
                if self._swept != today():  # 하루 한 번 보관 정리 (Munder Difflin retention 이식)
                    self._swept = today()
                    sweep(self.cfg.DATA_DIR / "research", "*.md", self.cfg.RESEARCH_KEEP, 30)
                self.monitor()
                self.process_asks()
                if time.time() >= next_cycle:
                    sym = self.symbols[self.s["rr"] % len(self.symbols)][0]
                    self.s["rr"] += 1
                    self.analyze(sym)
                    if self.view["stage"] not in ("한도 도달 · 신규 매수 중단",) and "장 마감" not in self.view["stage"]:
                        self.stage("다음 분석 대기")
                    slow = 2 if self.breaker.level != "healthy" else 1  # 주의 단계: 분석 간격 2배
                    next_cycle = time.time() + self.cfg.CYCLE_SEC * slow
                self.breaker.record_ok()
            except Exception as e:
                self.breaker.record_error()
                self.say("GUARD", f"⚠ 오류: {e}")
                log.error(redact(traceback.format_exc()))
                stop_event.wait(30)
            level, _, msg = self.breaker.beat()
            if msg:
                self.say("GUARD", msg)
            if level == "stopped" and not self.s["kill"]:
                self.set_kill(True)
            stop_event.wait(self.cfg.MONITOR_SEC)

    # ---------- 대시보드용 ----------
    def snapshot(self):
        with self.lock:
            pos = []
            for p in self.s["positions"]:
                last = self.s["last"].get(p["symbol"], p["entry"])
                pos.append({**p, "name": self.names.get(p["symbol"], p["symbol"]), "last": last,
                            "ret": (last / p["entry"] - 1) * 100})
            return {
                "mode": self.cfg.MODE, "stage": self.view["stage"], "cur": self.view["cur"],
                "curName": self.names.get(self.view["cur"], self.view["cur"]),
                "curCcy": currency_of(self.view["cur"]),
                "last": self.s["last"].get(self.view["cur"]), "chart": self.view["chart"],
                "agents": self.view["agents"], "log": self.s["log"][-60:], "positions": pos,
                "orders": self.s["orders"][:20], "kill": self.s["kill"],
                "taEnabled": bool(self.research),
                "breaker": {"level": self.breaker.level, "label": LABEL[self.breaker.level], "reason": self.breaker.reason},
                "approval": self.cfg.APPROVAL_MODE,
                "asks": [{k: a[k] for k in ("id", "q", "askedAt", "expires")} for a in self.open_asks()],
                "research": [{"symbol": k, "name": self.names.get(k, k), **v}
                             for k, v in self.s.get("research", {}).items() if k in self.names],
                "limits": {"orders": self.s["day"]["orders"], "maxOrders": self.cfg.MAX_ORDERS_PER_DAY,
                           "pnlPct": self.day_pnl_pct(), "lossPct": self.cfg.DAILY_LOSS_PCT,
                           "posPct": self.cfg.MAX_POSITION_PCT, "trip": self.s["day"]["trip"]},
            }

    def set_kill(self, on):
        with self.lock:
            self.s["kill"] = bool(on)
            if not on and self.breaker.level == "stopped":  # 사람이 풀면 브레이커도 처음부터
                self.breaker = Breaker(self.cfg.BREAKER_ERROR_LIMIT, self.cfg.BREAKER_REPEAT_LIMIT, self.cfg.BREAKER_HARD_STOP)
        self.say("GUARD", "⛔ 긴급정지: 신규 매수를 멈춥니다 (보유 포지션의 손절·익절 감시는 계속)" if on else "긴급정지 해제")
        self.save()
