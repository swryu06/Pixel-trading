"""엔진 본체: 사무실 에이전트 파이프라인 + 안전장치 + 상태 저장."""
import datetime as dt
import json
import logging
import math
import threading
import time
import os
import re
import traceback
import uuid
from pathlib import Path

from .breaker import LABEL, Breaker
from .notify import HELP, Telegram
from .perf import Tracker, ta_action
from .broker import KST
from .config import currency_of
from .orders import OrdersMixin
from .redact import redact, register
from .retention import sweep
from .toss import TossError

from . import strategy as S
from . import timemachine as TM
from .strategy import RISK, TRADERS

log = logging.getLogger("engine")

AGENTS = ["TA", "TARO", "DIANA", "NOVA", "VIBE", "BULL", "BEAR", "CEO", *TRADERS, *RISK, "TIME"]


def plain(text):
    """말풍선·로그용: 마크다운 기호(**, __, `, # 머리말)를 지우고 공백을 한 칸으로."""
    t = re.sub(r"(\*\*|__|`)", "", str(text))
    t = re.sub(r"(?m)^\s*#{1,6}\s*", "", t)
    return re.sub(r"\s+", " ", t).strip()


def eun(word):
    """은/는 조사: 받침이 있으면 '은', 없으면 '는', 한글이 아니면 '은(는)'."""
    c = word[-1] if word else ""
    if "가" <= c <= "힣":
        return word + ("은" if (ord(c) - 0xAC00) % 28 else "는")
    return word + "은(는)"


def _ts(t):
    """봉 시각 문자열 → 시간대가 있는 datetime (시간대가 없으면 KST 로 본다)."""
    d = dt.datetime.fromisoformat(str(t))
    return d if d.tzinfo else d.replace(tzinfo=KST)


def today():
    return dt.datetime.now(KST).date().isoformat()


class Engine(OrdersMixin):
    def __init__(self, cfg, broker):
        self.cfg, self.b = cfg, broker
        self.symbols = cfg.symbols()
        self.day = cfg.STYLE == "day"  # 단타 (당일 매매)
        self.names = dict(self.symbols)
        self.lock = threading.RLock()
        self.file = cfg.DATA_DIR / "state.json"
        cfg.DATA_DIR.mkdir(parents=True, exist_ok=True)
        self.s = {
            "day": {"d": today(), "orders": 0, "realized_krw": 0.0, "trip": False},
            "positions": [], "orders": [], "log": [], "last": {},
            "kill": False, "rr": 0, "research": {}, "asks": [], "pending": [],
        }
        self._load()
        # 로그·대시보드에 비밀값이 나가지 않도록 등록 (Munder Difflin redactSecrets 이식)
        register(cfg.CLIENT_SECRET, cfg.DASHBOARD_TOKEN,
                 *(os.environ.get(k, "") for k in ("ANTHROPIC_API_KEY", "OPENAI_API_KEY", "GEMINI_API_KEY",
                                                   "DEEPSEEK_API_KEY", "OPENROUTER_API_KEY", "TAURIC_API_KEY")))
        self.track = Tracker(cfg.DATA_DIR, cfg.MODE)  # 거래 일지 + 예측 채점
        self._evaluated = None
        self.breaker = Breaker(cfg.BREAKER_ERROR_LIMIT, cfg.BREAKER_REPEAT_LIMIT, cfg.BREAKER_HARD_STOP)
        self._swept = None
        # 화면용 (저장 안 함)
        self.view = {"stage": "시작 중", "cur": self.symbols[0][0], "chart": [],
                     "agents": {a: ["대기", ""] for a in AGENTS}}
        self.tg = None
        if cfg.TELEGRAM_BOT_TOKEN and cfg.TELEGRAM_CHAT_ID:
            self.tg = Telegram(cfg.TELEGRAM_BOT_TOKEN, cfg.TELEGRAM_CHAT_ID, cfg.TELEGRAM_API,
                               cfg.TELEGRAM_POLL_SEC).start(self, cfg.TELEGRAM_COMMANDS)
        self._daily_sent = set()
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
    def say(self, who, msg, notify=None, bubble=True):
        """사무실 로그. notify=None 이면 경고(⚠)·차단(⛔)만 텔레그램으로도 보낸다.
        bubble=False 는 로그에만 남기고 그 직원의 말풍선(심사 의견 등)은 덮어쓰지 않는다."""
        msg = plain(redact(str(msg)))
        t = dt.datetime.now(KST).strftime("%m-%d %H:%M:%S")
        if bubble:
            self.view.setdefault("said", {})[who] = msg  # 말풍선: 그 직원의 마지막 보고 (잘라내지 않음)
        with self.lock:
            self.s["log"].append([t, who, msg])
            self.s["log"] = self.s["log"][-200:]
        log.info("%s %s", who, msg)
        if notify is None:
            notify = "⚠" in msg or "⛔" in msg
        if notify:
            self.notify(f"{who} · {msg}")

    def _sys(self, msg, notify=None):
        """체결·복구·오류 같은 업무 안내: 로그와 알림에는 남기되 GUARD 의 심사 말풍선은 그대로 둔다."""
        self.say("GUARD", msg, notify, bubble=False)

    def notify(self, text, buttons=None):
        if self.tg:
            tag = {"live": "💰실거래", "dry": "🧪DRY", "demo": "🎮DEMO"}[self.cfg.MODE]
            self.tg.send(f"[{tag}] {text}", buttons)

    # ---------- 텔레그램 명령 ----------
    def status_text(self):
        with self.lock:
            d = self.s["day"]
            lines = [f"모드 {self.cfg.MODE.upper()} · {'단타' if self.day else '스윙'} · {'⛔ 긴급정지' if self.s['kill'] else '작동 중'} · 브레이커 {LABEL[self.breaker.level]}",
                     f"오늘 손익 {self.day_pnl_pct():+.2f}% (한도 -{self.cfg.DAILY_LOSS_PCT}%){' ⛔' if d['trip'] else ''}"
                     f" · 주문 {d['orders']}/{self.cfg.MAX_ORDERS_PER_DAY}회"]
            why = self.blocked()
            if why:
                lines.append(f"신규 매수 멈춤: {why}")
            if self.s["positions"]:
                lines.append("보유")
                for p in self.s["positions"]:
                    last = self.s["last"].get(p["symbol"], p["entry"])
                    lines.append(f" · {self.names.get(p['symbol'], p['symbol'])} {p['qty']:g}주 {(last / p['entry'] - 1) * 100:+.2f}%"
                                 f" (손절 {self.fmt(p['stop'], p['cur'])} / 목표 {self.fmt(p['tp'], p['cur'])})"
                                 f"{' 🛡' if p.get('prot') else ''}")
            else:
                lines.append("보유 없음")
            asks = self.open_asks()
            if asks:
                lines.append(f"승인 대기 {len(asks)}건")
        return "\n".join(lines)

    def report_text(self):
        P = self.perf_summary(0)
        t = P["trades"]
        lines = [f"성적 ({self.cfg.MODE}) · 거래 {t['trades']}회"]
        if t["trades"]:
            lines.append(f"승률 {t['win_rate']:.1f}% · PF {t['profit_factor']:.2f} · 누적 {t['pnl_krw']:+,.0f}원 · 낙폭 {t['mdd_pct']:.2f}%")
        for src, o in P["preds"].items():
            h = o["h"]["10"]
            if h["n"]:
                lines.append(f"{'AI' if src == 'TA' else '규칙'} 10일 채점 {h['n']}건 · 맞힘 {h['hit_rate'] or 0:.0f}% "
                             f"(그냥 오름 {h['base_up']:.0f}%) · BUY−AVOID {h['spread'] if h['spread'] is not None else 0:+.2f}%p")
        ok = sum(r["ok"] for r in P["ready"])
        lines.append(f"실거래 준비도 {ok}/{len(P['ready'])}")
        lines += [f" {'✓' if r['ok'] else '✗'} {r['item']} ({r['val']})" for r in P["ready"]]
        return "\n".join(lines)

    def on_command(self, cmd):
        if cmd in ("/status", "/s"):
            return self.status_text()
        if cmd in ("/report", "/r"):
            return self.report_text()
        if cmd == "/kill":
            self.set_kill(True)
            return "⛔ 긴급정지했습니다. 신규 매수를 멈추고 손절·익절 감시는 계속합니다. 해제: /resume"
        if cmd == "/resume":
            self.set_kill(False)
            return "긴급정지를 해제했습니다"
        return HELP

    def on_button(self, data):
        parts = data.split(":")
        if len(parts) == 3 and parts[0] == "ask" and parts[2] in ("approve", "reject"):
            ok = self.answer_ask(parts[1], parts[2] == "approve")
            if not ok:
                return "이미 처리됐거나 만료된 요청입니다"
            return "승인했습니다. 가격을 다시 확인한 뒤 주문합니다" if parts[2] == "approve" else "반려했습니다"
        return "알 수 없는 버튼입니다"

    def daily_summary(self, now=None):
        """NOTIFY_DAILY_AT 시각이 지나면 하루 한 번 요약을 보낸다."""
        if not self.tg or not self.cfg.NOTIFY_DAILY_AT.strip():
            return False
        now = now or dt.datetime.now(KST)
        sent = False
        for hm in self.cfg.NOTIFY_DAILY_AT.split(","):
            hm = hm.strip()
            key = f"{now.date()} {hm}"
            try:
                h, m = map(int, hm.split(":"))
            except ValueError:
                continue
            if key in self._daily_sent or (now.hour, now.minute) < (h, m):
                continue
            self._daily_sent.add(key)
            if (now.hour * 60 + now.minute) - (h * 60 + m) > 60:  # 한참 지나서 켜졌으면 건너뜀
                continue
            today_trades = [t for t in self.track.trades() if t["at"][:10] == now.date().isoformat()]
            body = [f"📋 하루 요약 {now:%m-%d %H:%M}", self.status_text()]
            if today_trades:
                body.append("오늘 청산")
                body += [f" · {t['name']} {t['why']} {t['ret_pct']:+.2f}% ({t['pnl_krw']:+,.0f}원)" for t in today_trades]
            self.notify("\n".join(body))
            sent = True
        return sent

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
            self._sys("날짜가 바뀌어 일일 한도를 초기화했습니다")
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
        if getattr(self, "_flatten_req", False):
            return "앱을 끄기 전에 보유를 정리하는 중입니다"
        if getattr(self, "_stop_event", None) is not None and self._stop_event.is_set():
            return "엔진을 끄는 중입니다"
        if self.breaker.level in ("constrained", "stopped"):
            return f"서킷 브레이커 {LABEL[self.breaker.level]} ({self.breaker.reason})"
        if not d["trip"] and self.day_pnl_pct() <= -lim:
            d["trip"] = True
            self._sys(f"⛔ 오늘 손실이 한도 -{lim}% 에 닿았습니다. 오늘은 신규 매수를 막습니다")
            self.save()
        if d["trip"]:
            return f"오늘 손실이 한도 -{lim}% 에 닿았습니다"
        if d["orders"] >= self.cfg.MAX_ORDERS_PER_DAY:
            return f"하루 주문 {self.cfg.MAX_ORDERS_PER_DAY}회를 모두 썼습니다"
        return ""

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
        self.view["deal"] = {"sym": sym}  # 화면용: 이번 분석의 최종 계획 (진입·손절·목표)
        for a in AGENTS:
            if a != "TA":
                self.st(a, "대기")
                self.view.setdefault("said", {}).pop(a, None)  # 새 분석: 지난 종목 말풍선 지우기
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
        if self.day:
            wait = self._day_window(sym)
            if wait:
                self.stage(f"{name} · {wait}")
                if self.research:
                    self.research.get(sym)  # 기다리는 동안 AI 리서치를 미리 시작해 둔다
                if self.cfg.TM_ENABLED and "시가 범위" in wait:
                    try:
                        self.tm_days(sym)  # 타임머신 재료(지난 장중 봉)도 미리 받아 둔다
                    except Exception as e:
                        log.warning("타임머신 자료 미리 받기 실패: %s", e)
                return

        # 0) AI 리서치 데스크 (TradingAgents) 의견
        ta = self.research.get(sym) if self.research else None
        if self.research and not ta:
            self.say("TA", f"{name} AI 리서치가 아직 없어 준비 중입니다. 결과가 나오기 전엔 매수하지 않습니다")

        # 1) 애널리스트
        self.stage(f"{name} · 애널리스트 자료 수집")
        for a in ("TARO", "DIANA", "NOVA", "VIBE"):
            self.st(a, "수집 중", "on")
        got = self._read_day(sym) if self.day else self._read_swing(sym)
        if not got:
            self.say("TARO", f"{name} 데이터가 부족해 이번엔 건너뜁니다")
            return
        p0, a14, sig = got
        for a, (_, msg) in sig.items():
            self.pause(.4)
            self.say(a, msg)
            self.st(a, "보고 완료", "done")
        score = sum(v for v, _ in sig.values())
        if not self.day:  # 단타 신호는 분 단위라 5·10일 채점 대상이 아니다
            self.track.predict("RULES", sym, ta_action(score), p0, score=score)  # 규칙 신호도 채점 대상 (하루 1건)
        if ta:
            # 단타: AI 의견은 '오늘 이 종목을 해도 되나'를 정하는 하루 방향 필터라 가산점은 +1 만
            buy = 1 if self.day else 2
            tv = buy if ta["action"] == "BUY" and ta["confidence"] >= self.cfg.TA_MIN_CONF else -2 if ta["action"] == "AVOID" else 0
            score += tv
            sig["TA"] = (tv, f"AI 리서치 {ta['action']} (확신 {ta['confidence']}): {ta['summary']}")
            self.say("TA", f"{ta['at']} 리서치 의견 {ta['action']} · 확신 {ta['confidence']} → 점수 {tv:+d}")

        # 2) 토론
        self.stage("강세 vs 약세 토론")
        pros = [f"{a} 보고: {m}. 사야 할 이유입니다" for a, (v, m) in sig.items() if v > 0] \
            or ["뚜렷한 상승 근거는 없지만, 많이 빠진 만큼 반등 여지는 있습니다"]
        cons = [f"{a} 보고: {m}. 그래서 조심해야 합니다" for a, (v, m) in sig.items() if v < 0] \
            or ["지표는 괜찮지만, 이미 올라온 만큼 되돌림 위험이 있습니다"]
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
            self._sys(f"매수 가능 금액 조회 실패: {e}")
            return
        plans = []
        for n in TRADERS:
            self.st(n, "계획 작성", "on"); self.pause(.5)
            if self.day:
                pl = S.make_plan(n, p0, a14, cap, min(room_pos, bp), "atr", (S.DAY_MIN_STOP, S.DAY_MAX_STOP))
            else:
                pl = S.make_plan(n, p0, a14, cap, min(room_pos, bp), self.cfg.STOP_MODE)
            if not pl:
                self.say(n, "종목당 한도나 매수 가능 금액 때문에 살 수 있는 수량이 없습니다")
                self.st(n, "계획 없음", "no")
                continue
            if self.day and not S.day_cost_ok(pl, p0, self.rt_cost(sym), self.cfg.DAY_EDGE):
                self.say(n, f"목표 수익 {(pl['tp'] / p0 - 1) * 100:.2f}% 가 왕복 비용 {self.rt_cost(sym):.2f}%의 "
                            f"{self.cfg.DAY_EDGE:g}배가 안 돼 계획을 내지 않습니다")
                self.st(n, "비용 대비 작음", "no")
                continue
            plans.append(pl)
            self.say(n, f"매수 {pl['q']}주 · 손절 {self.fmt(pl['stop'], cur)} · 목표 {self.fmt(pl['tp'], cur)}"
                        f" (위험 {pl['loss']:.2f}%)")
            self.st(n, "제출 완료", "done")

        # 4) 리스크 심사
        self.stage("리스크 심사")
        votes, live = S.review(plans)
        if not plans:  # 트레이더가 낸 계획이 없으면 심사할 것도 없다
            for r in RISK:
                self.st(r, "심사할 계획 없음", "no")
            self.say("GUARD", "트레이더가 낸 매수 계획이 없어 리스크 심사를 건너뜁니다")
            votes = {}
        for r, (lim, no) in votes.items():
            self.st(r, "심사 중", "on"); self.pause(.5)
            self.say(r, f"{', '.join(no)} 계획 반대 (손실위험 한도 {lim}% 초과)" if no else "모든 계획 통과")
            self.st(r, f"반대 {len(no)}건" if no else "전원 통과", "no" if no else "done")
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
            if self.day and ta["action"] == "AVOID":
                self.say("CEO", f"AI 리서치가 오늘 이 종목을 피하라(AVOID, 확신 {ta['confidence']})고 해서 단타도 하지 않습니다")
                self.st("CEO", "리서치 반대", "no"); return
            if not self.day and (ta["action"] != "BUY" or ta["confidence"] < self.cfg.TA_MIN_CONF):
                self.say("CEO", f"AI 리서치가 {ta['action']}(확신 {ta['confidence']}) 의견이라 매수하지 않습니다")
                self.st("CEO", "리서치 반대", "no"); return
        if self.day and not S.day_entry_ok(sig, score, self.cfg.DAY_MIN_SCORE):
            self.say("CEO", f"단타 진입 조건 미달 (점수 {score:+d}, 필요 {self.cfg.DAY_MIN_SCORE:+d} 이상 + VWAP 위). 관망합니다")
            self.st("CEO", "관망", "no"); return
        if score <= -3:
            self.say("CEO", "분석이 전부 부정적이라 매수하지 않고 관망합니다"); self.st("CEO", "관망", "no"); return
        if not live:
            self.say("CEO", "안전한 계획이 없어 전원 반려합니다. 관망합니다"); self.st("CEO", "전원 반려", "no"); return
        why = self.blocked()
        if why:
            self.say("CEO", f"{why}. 결재하지 않습니다"); self.st("CEO", "한도 반려", "no"); return
        fit = S.fit_of(score)
        w = S.pick(live, score)
        tag = "실주문" if self.b.live else "가상"
        plan = {k: w[k] for k in ("n", "q", "stop", "tp", "loss", "rr")}
        self.view["deal"] = {"sym": sym, "n": w["n"], "entry": p0, "stop": w["stop"], "tp": w["tp"], "q": w["q"]}
        plan["ctx"] = {"score": score, "ta": ta["action"] if ta else None, "ta_conf": ta["confidence"] if ta else None}
        if self.day and not self.time_machine(sym, p0, plan):
            self.say("CEO", f"타임머신 재생에서 비용을 빼면 기대값이 플러스가 아니라 {w['n']}의 계획을 결재하지 않습니다")
            self.st("CEO", "재생 반대", "no"); return
        if self.cfg.APPROVAL_MODE == "ask":
            self.ask_human(sym, plan, p0)
            return
        if self.blocked():  # 분석하는 사이에 막혔으면 (정리 요청 등)
            self.say("CEO", f"{self.blocked()}. 결재하지 않습니다"); self.st("CEO", "보류", "no"); return
        self.say("CEO", f"{w['n']}의 계획을 결재합니다{' (지금 시장에 맞는 성향)' if fit[w['n']] else ''}. [{tag}]")
        self.st("CEO", "결재 완료", "done")
        self.execute(sym, plan, p0)

    # ---------- 시세 읽기 ----------
    def _read_swing(self, sym):
        day = self.b.candles(sym, "1d", 30)
        mins = self.b.candles(sym, "1m", 32)
        self.view["chart"] = mins[-32:]
        if len(day) < 22:
            return None
        p0 = self.b.prices([sym]).get(sym) or mins[-1]["c"]  # 실시간 현재가
        with self.lock:
            self.s["last"][sym] = p0
        return p0, S.atr(day), S.signals(day, p0)

    def _read_day(self, sym):
        """단타: 오늘 정규장 1분봉만 (어제 봉은 VWAP·시가 범위를 망친다)."""
        mins = self.b.candles(sym, "1m", 400)
        ses = self.b.session(sym)
        if ses:
            mins = [k for k in mins if "t" not in k or _ts(k["t"]) >= ses[0]]
        self.view["chart"] = mins[-32:]
        if len(mins) < 5:
            return None
        p0 = self.b.prices([sym]).get(sym) or mins[-1]["c"]
        with self.lock:
            self.s["last"][sym] = p0
        self._today_bars = len(mins)
        return p0, S.day_atr(mins), S.day_signals(mins, p0, self.cfg.DAY_OPEN_RANGE_MIN, forming=True)

    # ---------- 타임머신 (day-trader-skill 이식) ----------
    def tm_days(self, sym):
        """최근 TM_DAYS 거래일의 5분봉 (오늘 제외). 하루 한 번 받아 두고 다시 쓴다."""
        cache = getattr(self, "_tm", None)
        if cache is None:
            cache = self._tm = {}
        got = cache.get(sym)
        if got and got[0] == today():
            return got[1], got[2]
        ses = self.b.session(sym)
        bars = self.b.candles(sym, "1m", self.cfg.TM_DAYS * 400)
        past = [d for d in TM.sessions(bars) if not ses or d[0]["_t"] < ses[0]] if bars and "t" in bars[0] else []
        days, n = TM.full_days([TM.five_min(d) for d in past[-self.cfg.TM_DAYS:]])
        cache[sym] = (today(), days, n)
        return days, n

    def time_machine(self, sym, p0, plan):
        """결재 전 재생. 반대면 False, 통과·자료 부족이면 True."""
        if not self.cfg.TM_ENABLED:
            return True
        self.st("TIME", "재생 중", "on")
        try:
            days, n = self.tm_days(sym)
        except Exception as e:  # 자료를 못 받으면 막지 않고 알린다
            self.say("TIME", f"지난 장중 자료를 받지 못해 재생을 건너뜁니다 ({e})")
            self.st("TIME", "건너뜀", "no")
            return True
        ses = self.b.session(sym)
        now = dt.datetime.now(KST)
        since = (now - ses[0]).total_seconds() / 60 if ses else getattr(self, "_today_bars", 0)
        until = (n * 5 - self.cfg.DAY_FLATTEN_MIN) if ses else n * 5
        if self.cfg.DAY_MAX_HOLD_MIN > 0:
            until = min(until, since + self.cfg.DAY_MAX_HOLD_MIN)
        k, last = int(since // 5) - 1, int(until // 5) - 1
        r = TM.judge(days, n, p0, plan["stop"], plan["tp"], k, last, self.rt_cost(sym), self.cfg.TM_MIN_R,
                     self.cfg.TM_REPLAYS, min_sessions=self.cfg.TM_MIN_SESSIONS)
        self.say("TIME", r["msg"])
        self.st("TIME", {True: "통과", False: "반대", None: "건너뜀"}[r["ok"]], "no" if r["ok"] is False else "done")
        if r["mc"]:
            plan.setdefault("ctx", {})["tm_r"] = round(r["mc"]["avg_R_net"], 3)
        return r["ok"] is not False

    # ---------- 단타 시간 규칙 ----------
    def rt_cost(self, sym):
        """왕복 비용 추정 (%)."""
        tax = self.cfg.SIM_SELL_TAX_KR_PCT if currency_of(sym) == "KRW" else 0.0
        return S.round_trip_cost_pct(self.cfg.SIM_FEE_PCT, tax)

    def _day_window(self, sym):
        """지금 이 종목을 새로 사면 안 되는 이유 (시간·횟수). 괜찮으면 빈 문자열."""
        n = self.s["day"].get("ent", {}).get(sym, 0)
        if n >= self.cfg.DAY_MAX_ENTRIES_PER_SYMBOL:
            return f"오늘 이 종목 매수 {n}회를 다 썼습니다"
        ses = self.b.session(sym)
        if not ses:
            return ""
        now = dt.datetime.now(KST)
        since, left = (now - ses[0]).total_seconds() / 60, (ses[1] - now).total_seconds() / 60
        if since < self.cfg.DAY_OPEN_RANGE_MIN:
            return f"시가 범위 만드는 중 ({self.cfg.DAY_OPEN_RANGE_MIN - since:.0f}분 뒤 매수 시작)"
        if left < self.cfg.DAY_ENTRY_CUTOFF_MIN:
            return f"마감 {self.cfg.DAY_ENTRY_CUTOFF_MIN}분 전이라 신규 매수 마감"
        return ""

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
        self.say("CEO", f"결재 요청을 올렸습니다: {a['q']}. {self.cfg.APPROVAL_TIMEOUT_SEC // 60}분 안에 대시보드에서 승인해 주세요",
                 notify=False)
        self.notify(f"🙋 결재 요청\n{a['q']}\n{self.cfg.APPROVAL_TIMEOUT_SEC // 60}분 안에 답이 없으면 취소됩니다",
                    [[("✔ 승인", f"ask:{a['id']}:approve"), ("✘ 반려", f"ask:{a['id']}:reject")]])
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
                    self.say("CEO", f"{a['name']} 결재 요청이 시간 안에 승인되지 않아 취소했습니다", notify=True)
                    self.save()
                continue
            a["done"] = True
            self.save()
            if a.get("a") != "approve":
                self.say("CEO", f"{a['name']} 매수 요청이 반려됐습니다")
                continue
            why = self.blocked()
            if why or not self.b.market_open(a["symbol"]):
                self.say("CEO", f"승인됐지만 {why or '장이 닫혀'} 매수하지 않습니다", notify=True)
                continue
            px = self.b.prices([a["symbol"]]).get(a["symbol"], a["p0"])
            drift = abs(px / a["p0"] - 1) * 100
            if drift > self.cfg.APPROVAL_MAX_DRIFT_PCT:
                self.say("CEO", f"승인 사이 가격이 {drift:.2f}% 움직여 계획이 낡았습니다. 매수하지 않습니다", notify=True)
                continue
            self.say("CEO", f"사장님 승인: {a['q']}")
            self.execute(a["symbol"], a["plan"], px)

    # ---------- 루프 ----------
    def run_forever(self, stop_event):
        mode = {"demo": "데모 (가상 시세·가상 주문)", "dry": "DRY-RUN (실제 시세·가상 주문)", "live": "LIVE (실제 주문)"}[self.cfg.MODE]
        self.say("CEO", f"엔진 시작 · 모드 {mode}", notify=True)
        if self.cfg.MODE == "live":
            try:
                bad = [r["item"] for r in self.perf_summary(0)["ready"] if not r["ok"]]
            except Exception:
                bad = []
            if bad:
                self._sys(f"⚠ 실거래 준비 점검 {len(bad)}개 미통과: {', '.join(bad)}. 대시보드 '성적'을 확인하세요")
        next_cycle = 0.0
        self._beat = time.time()
        self._stop_event = stop_event
        while not stop_event.is_set():
            self.check_pause()
            try:
                if self._swept != today():  # 하루 한 번 보관 정리 (Munder Difflin retention 이식)
                    self._swept = today()
                    sweep(self.cfg.DATA_DIR / "research", "*.md", self.cfg.RESEARCH_KEEP, 30)
                self.evaluate_predictions()
                self.daily_summary()
                self.monitor()
                if getattr(self, "_flatten_req", False):
                    self.flatten_all()
                self.process_asks()
                if time.time() >= next_cycle:
                    sym = self.symbols[self.s["rr"] % len(self.symbols)][0]
                    self.s["rr"] += 1
                    self.analyze(sym)
                    if self.view["stage"] not in ("한도 도달 · 신규 매수 중단",) and "장 마감" not in self.view["stage"]:
                        self.stage("다음 분석 대기")
                    slow = 2 if self.breaker.level != "healthy" else 1  # 주의 단계: 분석 간격 2배
                    next_cycle = time.time() + (self.cfg.DAY_CYCLE_SEC if self.day else self.cfg.CYCLE_SEC) * slow
                self.breaker.record_ok()
            except Exception as e:
                self.breaker.record_error()
                self._sys(f"⚠ 오류: {e}")
                log.error(redact(traceback.format_exc()))
                stop_event.wait(30)
            level, _, msg = self.breaker.beat()
            if msg:
                self._sys(msg, notify=True)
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
                "mode": self.cfg.MODE, "style": self.cfg.STYLE, "flattening": getattr(self, "_flatten_req", False),
                "stage": self.view["stage"], "cur": self.view["cur"],
                "curName": self.names.get(self.view["cur"], self.view["cur"]),
                "curCcy": currency_of(self.view["cur"]),
                "last": self.s["last"].get(self.view["cur"]), "chart": self.view["chart"],
                "deal": dict(self.view.get("deal") or {}),
                "agents": self.view["agents"], "said": dict(self.view.get("said", {})), "log": self.s["log"][-60:], "positions": pos,
                "orders": self.s["orders"][:20], "kill": self.s["kill"],
                "taEnabled": bool(self.research),
                "breaker": {"level": self.breaker.level, "label": LABEL[self.breaker.level], "reason": self.breaker.reason},
                "approval": self.cfg.APPROVAL_MODE,
                "asks": [{k: a[k] for k in ("id", "q", "askedAt", "expires")} for a in self.open_asks()],
                "research": [{"symbol": k, "name": self.names.get(k, k), **v}
                             for k, v in self.s.get("research", {}).items() if k in self.names],
                "backtest": self._backtest_summary(),
                "perf": self.perf_summary(),
                "limits": {"orders": self.s["day"]["orders"], "maxOrders": self.cfg.MAX_ORDERS_PER_DAY,
                           "pnlPct": self.day_pnl_pct(), "lossPct": self.cfg.DAILY_LOSS_PCT,
                           "posPct": self.cfg.MAX_POSITION_PCT, "trip": self.s["day"]["trip"]},
            }

    def evaluate_predictions(self, force=False):
        """하루 한 번: 지난 예측(AI·규칙)을 실제 종가로 채점."""
        if not force and self._evaluated == today():
            return
        self._evaluated = today()
        n = self.track.evaluate(lambda sym: self.b.candles(sym, "1d", 60))
        if n:
            self.say("CEO", f"지난 예측 {n}건을 실제 주가로 채점했습니다 (대시보드 '성적')")

    def _backtest_raw(self):
        f = Path(self.cfg.DATA_DIR) / "backtest" / "latest.json"
        try:
            return json.loads(f.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return None

    def perf_summary(self, max_age=60):
        """성적·예측 정확도·실거래 준비도. 계산이 무거워 max_age 초마다 갱신."""
        c = getattr(self, "_perf", None)
        if c and time.time() - c[1] < max_age:
            return c[0]
        cap = self.capital_krw()
        mine = self.track.trade_stats(self.track.trades(), cap)
        dry = mine if self.cfg.MODE == "dry" else self.track.trade_stats(self.track.trades("dry"), cap)
        preds = self.track.pred_stats(self.track.predictions(), self.cfg.TA_MIN_CONF)
        ready = self.track.readiness(dry, preds, self._backtest_raw(), bool(self.research), self.cfg.STYLE)
        out = {"mode": self.cfg.MODE, "trades": mine, "preds": preds,
               "ready": [{"item": a, "ok": b, "val": v} for a, b, v in ready]}
        self._perf = (out, time.time())
        return out

    def _backtest_summary(self):
        """python3 -m engine.backtest 의 마지막 결과 요약 (파일이 바뀔 때만 다시 읽음)."""
        f = Path(self.cfg.DATA_DIR) / "backtest" / "latest.json"
        try:
            mt = f.stat().st_mtime
        except OSError:
            return None
        if getattr(self, "_bt", (None, 0))[1] != mt:
            try:
                d = json.loads(f.read_text(encoding="utf-8"))
                pf = lambda v: v if isinstance(v, (int, float)) and v < 1e9 else 99.0  # noqa: E731
                res = [{"mode": r["stop_mode"], "ret": r["return_pct"], "bh": r["buy_hold_pct"], "trades": r["trades"],
                        "win": r["win_rate"], "pf": pf(r["profit_factor"]), "mdd": r["max_drawdown_pct"]}
                       for r in d["results"]]
                r0 = d["results"][0]
                self._bt = ({"at": d["at"], "source": d["source"], "from": r0["from"], "to": r0["to"], "results": res}, mt)
            except (OSError, ValueError, KeyError):
                self._bt = (None, mt)
        return self._bt[0]

    def check_pause(self, now=None, limit=180):
        """폰이 잠기거나 앱이 화면에서 내려가 엔진이 멈춰 있었으면 알린다 (아이폰 a-Shell 등). 멈춘 분을 돌려준다."""
        now = now or time.time()
        gap = now - getattr(self, "_beat", now)
        self._beat = now
        if gap < limit:
            return 0
        held = len(self.s["positions"])
        self._sys(f"⚠ 엔진이 {gap / 60:.0f}분 동안 멈춰 있었습니다 (화면 잠금·다른 앱 전환 등). 그사이 매매와 손절 감시가 없었습니다"
                  + (f". 보유 {held}개를 지금 다시 확인합니다" if held else ""), notify=True)
        return gap / 60

    def request_flatten(self):
        """보유 전부 정리 요청. 실제 매도는 엔진 루프가 한다 (감시와 겹쳐 두 번 파는 일을 막기 위해)."""
        self._flatten_req = True

    def flatten_all(self, why="앱 종료 전 정리"):
        self._flatten_req = False
        for p in list(self.s["positions"]):
            if not self.b.market_open(p["symbol"]):
                self._sys(f"{self.names.get(p['symbol'], p['symbol'])} 장이 닫혀 있어 지금은 팔 수 없습니다"
                          + (" (토스 조건주문이 손절·익절을 지킵니다)" if p.get("prot") else ""), notify=True)
                continue
            self._sell(p, why)

    def set_kill(self, on):
        with self.lock:
            self.s["kill"] = bool(on)
            if not on and self.breaker.level == "stopped":  # 사람이 풀면 브레이커도 처음부터
                self.breaker = Breaker(self.cfg.BREAKER_ERROR_LIMIT, self.cfg.BREAKER_REPEAT_LIMIT, self.cfg.BREAKER_HARD_STOP)
        self._sys("⛔ 긴급정지: 신규 매수를 멈춥니다 (보유 포지션의 손절·익절 감시는 계속)" if on else "긴급정지 해제",
                 notify=True)
        self.save()
