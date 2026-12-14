"""서킷 브레이커: 엔진이 고장 난 채로 계속 주문하지 않게 막는 장치.

Munder Difflin (MIT, Copyright (c) 2026 Chaitanya Giri)의 src/main/breaker.ts 정책을 매매 엔진에 맞게 옮겼다.
원본에서 가져온 규칙:
  - 단계: healthy → steering → constrained → stopped
  - 한 번에 한 단계씩만 올라감 (바로 정지로 뛰지 않음), 정상인 박동마다 한 단계씩 회복
  - 오류 폭주(error storm): 연속 오류가 한도(기본 5)에 닿으면 발동. '새' 오류가 쌓일 때만 단계를 올림
  - 조용해진 증거는 STALE_EVIDENCE 동안 단계를 유지(올리지도 내리지도 않음), 지나면 카운트 초기화
  - 반복 루프(repeat loop): 같은 거절이 같은 이유로 반복되면 발동
  - hard_stop 은 기본 꺼짐: 꺼져 있으면 constrained 에서 멈추고 스스로 '정지'까지 가지 않음
  - 같은 경고는 RESEND_COOLDOWN 안에 다시 보내지 않음
매매 엔진에서 각 단계의 뜻:
  steering    경고 + 분석 간격 2배로 늦춤
  constrained 신규 매수 중단 (손절·익절 감시는 계속)
  stopped     긴급정지를 켬 → 사람이 대시보드에서 풀어야 재개 (BREAKER_HARD_STOP=true 일 때만)
"""
import time

LEVELS = ["healthy", "steering", "constrained", "stopped"]
STALE_EVIDENCE_SEC = 300
RESEND_COOLDOWN_SEC = 600
LABEL = {"healthy": "정상", "steering": "주의", "constrained": "매수 중단", "stopped": "정지"}


class Breaker:
    def __init__(self, error_storm_limit=5, repeat_limit=3, hard_stop=False):
        self.err_limit, self.rep_limit, self.hard_stop = error_storm_limit, repeat_limit, hard_stop
        self.level, self.reason = "healthy", ""
        self.err_count = self.err_judged = 0
        self.last_err = 0.0
        self.rep_key, self.rep_count, self.rep_judged, self.last_rep = None, 0, 0, 0.0
        self.last_sent = {}

    # ---- 신호 ----
    def record_error(self, now=None):
        self.err_count += 1
        self.last_err = now or time.time()

    def record_ok(self):
        """한 바퀴가 오류 없이 끝남: 연속 오류는 끊긴다."""
        if self.err_count and self.err_count < self.err_limit:
            self.err_count = self.err_judged = 0

    def record_reject(self, key, now=None):
        """주문/분석이 같은 이유로 거절됨 (예: 'BUY:005930:insufficient-buying-power')."""
        if key == self.rep_key:
            self.rep_count += 1
        else:
            self.rep_key, self.rep_count, self.rep_judged = key, 1, 0
        self.last_rep = now or time.time()

    # ---- 판단 (박동마다 한 번) ----
    def _evaluate(self, now):
        holding = False
        if self.rep_count >= self.rep_limit:
            if self.rep_count > self.rep_judged:
                self.rep_judged = self.rep_count
                return True, f"같은 거절 {self.rep_count}회 반복 ({self.rep_key})", False
            if now - self.last_rep < STALE_EVIDENCE_SEC:
                holding = True
            else:
                self.rep_count = self.rep_judged = 0
        if self.err_count >= self.err_limit:
            if self.err_count > self.err_judged:
                self.err_judged = self.err_count
                return True, f"오류 폭주: 연속 {self.err_count}회 실패", False
            if now - self.last_err < STALE_EVIDENCE_SEC:
                holding = True
            else:
                self.err_count = self.err_judged = 0
        return False, "", holding

    def beat(self, now=None):
        """(새 단계, 바뀌었는지, 알릴 메시지 또는 None)"""
        now = now or time.time()
        tripping, reason, holding = self._evaluate(now)
        ceiling = "stopped" if self.hard_stop else "constrained"
        i = LEVELS.index(self.level)
        if tripping:
            target = LEVELS[min(i + 1, LEVELS.index(ceiling))]
        elif not holding:
            target = LEVELS[max(i - 1, 0)]
        else:
            target = self.level
        changed, up = target != self.level, LEVELS.index(target) > i
        self.level = target
        if tripping:
            self.reason = reason
        elif changed:
            self.reason = "회복 중: 신호가 잦아들었습니다" if target != "healthy" else ""
        msg = None
        if changed:
            key = (target, up)
            if target == "stopped" or now - self.last_sent.get(key, 0) >= RESEND_COOLDOWN_SEC:
                self.last_sent[key] = now
                msg = (f"⚠ 서킷 브레이커 {LABEL[target]} 단계: {self.reason}" if up
                       else f"서킷 브레이커 {LABEL[target]} 단계로 회복")
        return target, changed, msg
