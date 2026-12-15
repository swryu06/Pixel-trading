"""설정. 환경변수 또는 프로젝트 폴더의 .env 파일에서 읽는다."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def _load_dotenv():
    f = Path(os.environ.get("ENV_FILE") or ROOT / ".env")  # 안드로이드 앱은 앱 저장공간의 .env 를 쓴다
    if not f.exists():
        return
    for line in f.read_text(encoding="utf-8-sig").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        v = v.strip().strip('"').strip("'")
        if v:  # 빈 값은 넘기지 않음 (TradingAgents 에 저장된 키를 가리지 않도록)
            os.environ.setdefault(k.strip(), v)


_load_dotenv()


def _f(name, default):
    return float(os.environ.get(name, default))


def _i(name, default):
    return int(os.environ.get(name, default))


class Config:
    # 실행 모드: demo(가상 시세+가상 주문) / dry(실제 시세+가상 주문) / live(실제 주문)
    MODE = os.environ.get("MODE", "demo").lower()
    LIVE_CONFIRM = os.environ.get("LIVE_CONFIRM", "")

    CLIENT_ID = os.environ.get("TOSS_CLIENT_ID", "")
    CLIENT_SECRET = os.environ.get("TOSS_CLIENT_SECRET", "")
    ACCOUNT_SEQ = os.environ.get("TOSS_ACCOUNT_SEQ", "")  # 비우면 첫 번째 계좌
    BASE_URL = os.environ.get("TOSS_BASE_URL", "https://openapi.tossinvest.com")

    # 종목: 코드=표시이름 (콤마 구분)
    SYMBOLS = os.environ.get("SYMBOLS", "005930=삼성전자,000660=SK하이닉스,NVDA=NVDA,TSLA=TSLA")

    # 이 엔진이 굴릴 수 있는 돈 (계좌 전체가 아님)
    CAPITAL_KRW = _f("CAPITAL_KRW", 10_000_000)
    CAPITAL_USD = _f("CAPITAL_USD", 7_000)

    # 안전장치
    MAX_POSITION_PCT = _f("MAX_POSITION_PCT", 30)   # 종목당 최대 투자금 (자본 대비 %)
    DAILY_LOSS_PCT = _f("DAILY_LOSS_PCT", 2)        # 일일 최대 손실 (전체 자본 대비 %)
    MAX_ORDERS_PER_DAY = _i("MAX_ORDERS_PER_DAY", 10)  # 하루 신규 매수 주문 횟수

    # 토스 조건주문(OCO) 보호 (실주문 모드)
    STOP_SLIPPAGE_PCT = _f("STOP_SLIPPAGE_PCT", 1.0)  # 손절 지정가를 감시가보다 이만큼 낮게 (급락 시 체결용)
    PROTECT_DAYS = _i("PROTECT_DAYS", 90)             # 조건주문 만료일 (만료 3일 전 자동 갱신)
    PROTECT_CHECK_SEC = _i("PROTECT_CHECK_SEC", 30)   # 조건주문 발동 여부 확인 간격
    RECONCILE_SEC = _i("RECONCILE_SEC", 600)          # 계좌 대조 복구 점검 간격 (시작할 때 한 번 + 이 간격)

    # 가상 체결(demo/dry) 비용 추정치. 실계좌는 토스가 알려주는 실제 수수료·세금을 쓴다.
    # 정확한 값은 토스 앱의 수수료 안내와 현재 증권거래세율을 확인해 고치세요.
    SIM_FEE_PCT = _f("SIM_FEE_PCT", 0.015)
    SIM_SELL_TAX_KR_PCT = _f("SIM_SELL_TAX_KR_PCT", 0.2)

    # 텔레그램 알림 (notify.py). 둘 다 있어야 켜짐
    TELEGRAM_BOT_TOKEN = os.environ.get("TELEGRAM_BOT_TOKEN", "")
    TELEGRAM_CHAT_ID = os.environ.get("TELEGRAM_CHAT_ID", "")
    TELEGRAM_API = os.environ.get("TELEGRAM_API", "https://api.telegram.org")
    TELEGRAM_COMMANDS = os.environ.get("TELEGRAM_COMMANDS", "true").lower() == "true"  # /kill 등 명령·결재 버튼 받기
    TELEGRAM_POLL_SEC = _i("TELEGRAM_POLL_SEC", 50)
    NOTIFY_TRADES = os.environ.get("NOTIFY_TRADES", "true").lower() == "true"   # 매수·청산 알림
    NOTIFY_DAILY_AT = os.environ.get("NOTIFY_DAILY_AT", "15:40")                # 하루 요약 시각 (KST, 콤마로 여러 개, 비우면 끔)

    # 전략 (strategy.py)
    STOP_MODE = os.environ.get("STOP_MODE", "atr").lower()   # atr: 변동성 기준 손절 / pct: 예전 고정 비율
    MAX_HOLD_DAYS = _i("MAX_HOLD_DAYS", 14)                   # 보유 기간 한도 (달력 일수, 0이면 없음)

    # 매매 스타일: swing(며칠~2주, 일봉) / day(단타: 당일 매매, 1분봉, 마감 전 전부 청산)
    STYLE = os.environ.get("STYLE", "swing").lower()
    DAY_CYCLE_SEC = _i("DAY_CYCLE_SEC", 60)              # 단타: 종목 하나를 분석하는 간격
    DAY_OPEN_RANGE_MIN = _i("DAY_OPEN_RANGE_MIN", 15)    # 장 시작 후 이 시간은 시가 범위만 보고 사지 않음
    DAY_ENTRY_CUTOFF_MIN = _i("DAY_ENTRY_CUTOFF_MIN", 60)  # 마감 이 시간 전부터 신규 매수 안 함
    DAY_FLATTEN_MIN = _i("DAY_FLATTEN_MIN", 15)          # 마감 이 시간 전에 보유 전부 시장가 청산
    DAY_MAX_HOLD_MIN = _i("DAY_MAX_HOLD_MIN", 120)       # 한 번 산 것을 들고 있는 최대 시간 (0이면 끔)
    DAY_MIN_SCORE = _i("DAY_MIN_SCORE", 2)               # 진입에 필요한 애널리스트 점수 (최대 4)
    DAY_EDGE = _f("DAY_EDGE", 3)                         # 목표 수익 ≥ 왕복 비용 × 이 배수
    DAY_BREAKEVEN_R = _f("DAY_BREAKEVEN_R", 1.0)         # 손절폭의 이 배수만큼 오르면 본전·추적 손절 시작 (0이면 끔)
    DAY_MAX_ENTRIES_PER_SYMBOL = _i("DAY_MAX_ENTRIES_PER_SYMBOL", 2)  # 같은 종목 하루 매수 횟수
    # 타임머신 (day-trader-skill 이식): 사기 전에 최근 장중 봉으로 남은 장을 재생해 기대값 확인
    TM_ENABLED = os.environ.get("TM_ENABLED", "true").lower() in ("1", "true", "yes")
    TM_DAYS = _i("TM_DAYS", 20)              # 재생 재료로 쓸 최근 거래일 수 (토스 1분봉, 하루 한 번 받아 둠)
    TM_REPLAYS = _i("TM_REPLAYS", 2000)
    TM_MIN_R = _f("TM_MIN_R", 0.0)           # 비용 뺀 평균 R 이 이 값보다 커야 결재
    TM_MIN_SESSIONS = _i("TM_MIN_SESSIONS", 10)  # 자료가 이보다 적으면 재생을 건너뜀 (막지 않음)

    CYCLE_SEC = _i("CYCLE_SEC", 300)      # 종목 하나를 분석하는 간격
    MONITOR_SEC = _i("MONITOR_SEC", 15)   # 손절/익절 감시 간격
    FILL_TIMEOUT_SEC = _i("FILL_TIMEOUT_SEC", 60)  # 지정가 매수 미체결 시 취소까지

    DASHBOARD_HOST = os.environ.get("DASHBOARD_HOST", "127.0.0.1")
    DASHBOARD_PORT = _i("DASHBOARD_PORT", 8787)
    DASHBOARD_TOKEN = os.environ.get("DASHBOARD_TOKEN", "")

    # AI 리서치 데스크 (Tauric Research TradingAgents)
    TA_ENABLED = os.environ.get("TA_ENABLED", "false").lower() in ("1", "true", "yes")
    # 기본: 프로젝트에 포함된 vendor/TradingAgents 빌드본, 없으면 전역 설치된 tradingagents
    _VENDOR_TA = ROOT / "vendor" / "TradingAgents" / "dist" / "cli" / "main.js"
    TA_CMD = os.environ.get("TA_CMD") or (f'node "{_VENDOR_TA}"' if _VENDOR_TA.exists() else "tradingagents")
    TA_MODEL = os.environ.get("TA_MODEL", "")            # 예: anthropic/claude-sonnet-5-5 (비우면 TradingAgents 기본값)
    TA_DEPTH = os.environ.get("TA_DEPTH", "snapshot")    # snapshot(빠름) / full(깊지만 느리고 비쌈)
    TA_MIN_CONF = _i("TA_MIN_CONF", 60)                  # 이 확신도 이상의 BUY 만 결재
    TA_REFRESH_HOURS = _f("TA_REFRESH_HOURS", 24)        # 같은 종목을 다시 분석하기까지
    TA_TIMEOUT_SEC = _i("TA_TIMEOUT_SEC", 900)
    TA_MAX_TOKENS = _i("TA_MAX_TOKENS", 1_500_000)        # 분석 1회 토큰 상한
    TA_MAX_RUNS_PER_DAY = _i("TA_MAX_RUNS_PER_DAY", 8)    # 하루 분석 횟수 상한 (비용 상한)
    TA_KOSDAQ = {s.strip() for s in os.environ.get("TA_KOSDAQ", "").split(",") if s.strip()}  # 코스닥 종목코드

    # 결재 방식: auto(CEO 가 바로 결재) / ask(대시보드에서 사람이 승인해야 매수) — Munder Difflin 'Ask me' 방식
    APPROVAL_MODE = os.environ.get("APPROVAL_MODE", "auto").lower()
    APPROVAL_TIMEOUT_SEC = _i("APPROVAL_TIMEOUT_SEC", 600)
    APPROVAL_MAX_DRIFT_PCT = _f("APPROVAL_MAX_DRIFT_PCT", 1.0)  # 승인 사이 가격이 이만큼 넘게 움직이면 취소

    # 서킷 브레이커 (Munder Difflin breaker 이식)
    BREAKER_ERROR_LIMIT = _i("BREAKER_ERROR_LIMIT", 5)     # 연속 오류
    BREAKER_REPEAT_LIMIT = _i("BREAKER_REPEAT_LIMIT", 3)   # 같은 주문 거절 반복
    BREAKER_HARD_STOP = os.environ.get("BREAKER_HARD_STOP", "false").lower() in ("1", "true", "yes")

    RESEARCH_KEEP = _i("RESEARCH_KEEP", 200)  # AI 리서치 보고서 보관 개수 (+최근 30일은 하루 1개씩 더)

    DATA_DIR = Path(os.environ.get("DATA_DIR", ROOT / "data"))

    @classmethod
    def symbols(cls):
        out = []
        for part in cls.SYMBOLS.split(","):
            part = part.strip()
            if not part:
                continue
            code, _, name = part.partition("=")
            out.append((code.strip(), (name or code).strip()))
        return out

    @classmethod
    def validate(cls):
        if cls.STYLE not in ("swing", "day"):
            raise SystemExit("STYLE 은 swing 또는 day 여야 합니다")
        if cls.STYLE == "day" and cls.DAY_FLATTEN_MIN >= cls.DAY_ENTRY_CUTOFF_MIN:
            raise SystemExit("DAY_FLATTEN_MIN 은 DAY_ENTRY_CUTOFF_MIN 보다 작아야 합니다")
        if cls.STOP_MODE not in ("atr", "pct"):
            raise SystemExit("STOP_MODE 는 atr 또는 pct 여야 합니다")
        if cls.MODE not in ("demo", "dry", "live"):
            raise SystemExit(f"MODE 는 demo / dry / live 중 하나여야 합니다 (지금: {cls.MODE})")
        if cls.MODE in ("dry", "live") and not (cls.CLIENT_ID and cls.CLIENT_SECRET):
            raise SystemExit("dry/live 모드에는 TOSS_CLIENT_ID, TOSS_CLIENT_SECRET 가 필요합니다")
        if cls.APPROVAL_MODE not in ("auto", "ask"):
            raise SystemExit("APPROVAL_MODE 는 auto / ask 중 하나여야 합니다")
        if cls.MODE == "live" and cls.LIVE_CONFIRM != "I_UNDERSTAND_REAL_MONEY":
            raise SystemExit("실제 주문을 내려면 LIVE_CONFIRM=I_UNDERSTAND_REAL_MONEY 를 설정하세요")
        if cls.DASHBOARD_HOST not in ("127.0.0.1", "localhost") and len(cls.DASHBOARD_TOKEN) < 16:
            raise SystemExit("대시보드를 외부에 열려면 16자 이상의 DASHBOARD_TOKEN 이 필요합니다")


def market_of(symbol: str) -> str:
    """KRX 종목은 숫자로 시작하는 6자리 코드, 그 외는 미국 티커로 본다."""
    return "KR" if len(symbol) == 6 and symbol[0].isdigit() else "US"


def currency_of(symbol: str) -> str:
    return "KRW" if market_of(symbol) == "KR" else "USD"
