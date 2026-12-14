"""실행: python -m engine"""
import logging
import logging.handlers
import signal
import threading

from .broker import DemoBroker, TossBroker
from .config import Config
from .core import Engine
from .dashboard import serve
from .redact import redact


def main():
    Config.validate()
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
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s", handlers=handlers)

    syms = [s for s, _ in Config.symbols()]
    broker = DemoBroker(syms) if Config.MODE == "demo" else TossBroker(Config, live=Config.MODE == "live")
    eng = Engine(Config, broker)

    stop = threading.Event()
    for sig in (signal.SIGINT, signal.SIGTERM):
        signal.signal(sig, lambda *_: stop.set())
    threading.Thread(target=serve, args=(eng, Config.DASHBOARD_HOST, Config.DASHBOARD_PORT, Config.DASHBOARD_TOKEN),
                     daemon=True).start()
    eng.run_forever(stop)
    eng.save()
    logging.info("엔진 종료")
    if eng.tg:
        eng.notify("🛑 엔진이 멈췄습니다." + (" 보유 종목의 손절·익절은 토스 조건주문이 계속 지킵니다"
                                            if Config.MODE == "live" and eng.s["positions"] else ""))
        eng.tg.stop()


if __name__ == "__main__":
    main()
