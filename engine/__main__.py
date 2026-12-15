"""실행: python -m engine"""
import logging
import logging.handlers
import signal
import threading

from .config import Config
from .redact import redact


def setup_logging():
    Config.DATA_DIR.mkdir(parents=True, exist_ok=True)

    class RedactFilter(logging.Filter):  # 모든 로그 줄에서 비밀값 제거
        def filter(self, record):
            record.msg, record.args = redact(record.getMessage()), ()
            return True
    handlers = [logging.StreamHandler(),
                logging.handlers.RotatingFileHandler(Config.DATA_DIR / "engine.log", maxBytes=5_000_000,
                                                     backupCount=3, encoding="utf-8")]
    for h in handlers:
        h.addFilter(RedactFilter())
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s",
                        handlers=handlers, force=True)


def check_auth(api):
    """시작할 때 한 번 토큰·계좌를 확인한다. 키/IP 문제면 매 주기 오류를 쏟는 대신 바로 이유를 알려 주고 멈춘다."""
    from .toss import TossError
    try:
        api._auth()
        api.get_account_seq()
        logging.info("토스 인증 OK (계좌 %s)", api.account_seq)
    except TossError as e:
        if e.status in (400, 401, 403) or e.code == "no-account":
            raise SystemExit(f"토스 인증 실패: {e}\n  원인 진단: python3 -m engine.doctor")
        logging.warning("토스 확인 실패(일시적일 수 있어 계속 시도): %s", e)
    except OSError as e:  # 인터넷 끊김 등 → 엔진이 계속 재시도
        logging.warning("토스 서버 접속 실패(계속 시도): %s", e)


def build():
    """설정 검사 → 브로커·엔진 생성 → 대시보드 시작. 엔진을 돌려준다."""
    from .broker import DemoBroker, TossBroker
    from .core import Engine
    from .dashboard import serve
    Config.validate()
    setup_logging()
    syms = [s for s, _ in Config.symbols()]
    broker = DemoBroker(syms) if Config.MODE == "demo" else TossBroker(Config, live=Config.MODE == "live")
    if Config.MODE != "demo":
        check_auth(broker.api)
    eng = Engine(Config, broker)
    threading.Thread(target=serve, args=(eng, Config.DASHBOARD_HOST, Config.DASHBOARD_PORT, Config.DASHBOARD_TOKEN),
                     daemon=True).start()
    return eng


def run(eng, stop):
    eng.run_forever(stop)
    eng.save()
    logging.info("엔진 종료")
    if eng.tg:
        eng.notify("🛑 엔진이 멈췄습니다." + (" 보유 종목의 손절·익절은 토스 조건주문이 계속 지킵니다"
                                            if Config.MODE == "live" and eng.s["positions"] else ""))
        eng.tg.stop()


def main():
    eng = build()
    stop = threading.Event()
    for sig in (signal.SIGINT, signal.SIGTERM):
        signal.signal(sig, lambda *_: stop.set())
    run(eng, stop)


if __name__ == "__main__":
    main()
