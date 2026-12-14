"""AI 리서치 데스크: Tauric Research 의 TradingAgents CLI 를 호출해 종목별 매수 의견을 받는다.

TradingAgents(Apache-2.0, https://github.com/TauricResearch/TradingAgents)는 Node 로 된 별도 프로그램이다.
이 엔진은 그것을 `tradingagents -p "<질문>"` 으로 실행하고, 답의 마지막 줄 VERDICT 를 읽는다.
분석에는 몇 분이 걸리고 LLM 비용이 들기 때문에 종목당 하루 한 번(TA_REFRESH_HOURS)만 돌리고 결과를 저장해 둔다.
"""
import datetime as dt
import json
import logging
import queue
import re
import shlex
import subprocess
import threading
import time

from .config import market_of

log = logging.getLogger("research")
VERDICT_RE = re.compile(r"VERDICT\s*:?\s*(\{.*?\})", re.S)
DEPTH = {
    "snapshot": "a quick company snapshot (use the company-snapshot skill) plus a short technical check",
    "full": "a full analysis (use the full-analysis skill: every specialist, weighed into a view)",
}


HORIZON = {
    "swing": "for a swing trade held from a few days to two weeks",
    # 단타: AI 는 장중 타이밍이 아니라 '오늘 이 종목으로 당일 매수(롱) 단타를 해도 되나'를 정하는 하루 방향 필터
    "day": ("as today's directional filter for intraday long-only day trades (bought and sold within today's "
            "session; entries are timed by separate intraday rules). Use AVOID when news, earnings, events or "
            "the trend make long day trades in it risky today"),
}


class Research:
    def __init__(self, cfg, engine):
        self.cfg, self.e = cfg, engine
        self.cmd = shlex.split(cfg.TA_CMD)
        self.q = queue.Queue()
        self.pending = set()
        self.dir = cfg.DATA_DIR / "research"
        self.dir.mkdir(parents=True, exist_ok=True)
        threading.Thread(target=self._worker, daemon=True).start()

    # ---- 조회 ----
    def get(self, sym):
        """신선한 의견이 있으면 돌려주고, 없으면 백그라운드 분석을 예약하고 None."""
        r = self.e.s.setdefault("research", {}).get(sym)
        fresh = r and time.time() - r.get("ts", 0) < self.cfg.TA_REFRESH_HOURS * 3600 and not r.get("error")
        if not fresh:
            retry_ok = not r or not r.get("error") or time.time() - r.get("ts", 0) > 1800  # 실패 후 30분 뒤 재시도
            if retry_ok:
                self.request(sym)
            return None
        return r

    def request(self, sym):
        if sym in self.pending:
            return
        self.pending.add(sym)
        self.q.put(sym)

    # ---- 실행 ----
    def _question(self, sym):
        name = self.e.names.get(sym, sym)
        if market_of(sym) == "KR":
            ysym = sym + (".KQ" if sym in self.cfg.TA_KOSDAQ else ".KS")
            what = f"{name}, a Korean stock (KRX code {sym}, Yahoo ticker {ysym})"
        else:
            what = f"{name} (ticker {sym})"
        return (
            f"Do {DEPTH.get(self.cfg.TA_DEPTH, DEPTH['snapshot'])} of {what}. "
            f"Then decide, {HORIZON.get(self.cfg.STYLE, HORIZON['swing'])}, whether to BUY now, "
            "HOLD (open no new position) or AVOID. Weigh the bull and the bear case and the main risks. "
            "End your answer with exactly one line in this form and nothing after it:\n"
            'VERDICT {"action":"BUY|HOLD|AVOID","confidence":<0-100>,'
            '"summary":"<two sentences in Korean explaining the decision>"}'
        )

    def _worker(self):
        while True:
            sym = self.q.get()
            try:
                self._run(sym)
            except RuntimeError as ex:
                self._store(sym, {"error": str(ex)})
            except Exception as ex:
                log.exception("리서치 실패")
                self._store(sym, {"error": str(ex)})
            finally:
                self.pending.discard(sym)

    def _run(self, sym):
        name = self.e.names.get(sym, sym)
        self.e.st("TA", f"{name} 분석 중", "on")
        self.e.say("TA", f"{name} 리서치를 시작합니다 (TradingAgents, 몇 분 걸립니다)")
        day = dt.date.today().isoformat()
        runs = self.e.s.setdefault("ta_runs", {})
        if runs.get("d") != day:
            runs.clear(); runs.update({"d": day, "n": 0})
        if runs["n"] >= self.cfg.TA_MAX_RUNS_PER_DAY:
            raise RuntimeError(f"오늘 AI 리서치 횟수 상한({self.cfg.TA_MAX_RUNS_PER_DAY}회)에 닿았습니다 (비용 보호)")
        runs["n"] += 1
        args = [*self.cmd, "-p", self._question(sym),
                "--limit", f"question.time={max(1, self.cfg.TA_TIMEOUT_SEC // 60)}m",
                "--limit", f"question.tokens={self.cfg.TA_MAX_TOKENS}"]
        if self.cfg.TA_MODEL:
            args += ["--model", self.cfg.TA_MODEL]
        t0 = time.time()
        try:
            p = subprocess.run(args, capture_output=True, text=True, timeout=self.cfg.TA_TIMEOUT_SEC + 120)
        except FileNotFoundError:
            raise RuntimeError(f"'{self.cmd[0]}' 명령을 찾을 수 없습니다. scripts/setup_tradingagents.sh 를 실행하세요")
        except subprocess.TimeoutExpired:
            raise RuntimeError("시간 초과")
        out = p.stdout or ""
        stamp = dt.datetime.now().strftime("%Y%m%d-%H%M")
        (self.dir / f"{sym}-{stamp}.md").write_text(out + ("\n\n---\n" + p.stderr if p.stderr else ""), encoding="utf-8")
        if p.returncode == 2:
            raise RuntimeError("TradingAgents 에 모델이 설정되지 않았습니다 (ANTHROPIC_API_KEY 등 필요)")
        if p.returncode not in (0, 3):
            raise RuntimeError(f"TradingAgents 종료 코드 {p.returncode}: {(p.stderr or '').strip()[-200:]}")
        v = self.parse(out)
        if not v:
            raise RuntimeError("답에서 VERDICT 줄을 찾지 못했습니다")
        v["secs"] = round(time.time() - t0)
        v["partial"] = p.returncode == 3
        self._store(sym, v)
        try:  # 채점용 기록: 의견을 낸 시점의 가격
            px = self.e.s["last"].get(sym) or self.e.b.prices([sym]).get(sym)
            self.e.track.predict("TA", sym, v["action"], px, conf=v["confidence"])
        except Exception:
            pass
        self.e.say("TA", f"{name}: {v['action']} (확신 {v['confidence']}) · {v['summary']}")
        self.e.st("TA", f"{name} {v['action']}", "done" if v["action"] == "BUY" else "no")

    @staticmethod
    def parse(text):
        m = VERDICT_RE.findall(text or "")
        if not m:
            return None
        try:
            d = json.loads(m[-1])
        except json.JSONDecodeError:
            return None
        action = str(d.get("action", "")).upper()
        if action not in ("BUY", "HOLD", "AVOID"):
            return None
        try:
            conf = max(0, min(100, int(float(d.get("confidence", 0)))))
        except (TypeError, ValueError):
            conf = 0
        summary = re.sub(r"\s+", " ", re.sub(r"(\*\*|__|`)", "", str(d.get("summary", "")))).strip()
        return {"action": action, "confidence": conf, "summary": summary[:300]}

    def _store(self, sym, v):
        with self.e.lock:
            self.e.s.setdefault("research", {})[sym] = {
                **v, "ts": time.time(), "at": dt.datetime.now().strftime("%m-%d %H:%M")}
        if v.get("error"):
            self.e.say("TA", f"⚠ {self.e.names.get(sym, sym)} 리서치 실패: {v['error']}")
            self.e.st("TA", "실패", "no")
        self.e.save()
