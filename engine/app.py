"""안드로이드 앱 진입점 (Chaquopy). 앱의 엔진 서비스가 start() 를 부르고, 끌 때 stop() 을 부른다.

- 설정: 앱 저장공간의 .env (앱 설정 화면이 쓴다)
- 기록: 앱 저장공간의 data/ (state.json, 거래 일지, engine.log)
- 상태: 앱 저장공간의 status.json (앱 화면이 읽는다. 설정 오류 같은 시작 실패 이유도 여기에)
- 대시보드: http://127.0.0.1:8787 (앱 화면의 WebView 가 연다)
"""
import json
import os
import threading
import time
import traceback
from pathlib import Path

_stop = threading.Event()
_status_file = None


def _status(state, msg=""):
    if _status_file:
        tmp = _status_file.with_suffix(".tmp")
        tmp.write_text(json.dumps({"state": state, "msg": msg, "ts": time.time()}, ensure_ascii=False), encoding="utf-8")
        tmp.replace(_status_file)


def start(files_dir):
    """엔진을 돌린다. stop() 이 불릴 때까지 돌아오지 않는다."""
    global _status_file
    base = Path(files_dir)
    _status_file = base / "status.json"
    os.environ["ENV_FILE"] = str(base / ".env")
    os.environ["DATA_DIR"] = str(base / "data")
    os.environ["DASHBOARD_HOST"] = "127.0.0.1"  # 폰 안에서만 연다
    try:
        import certifi  # 안드로이드용 파이썬에 HTTPS 인증서 묶음을 알려 준다
        os.environ.setdefault("SSL_CERT_FILE", certifi.where())
    except ImportError:
        pass
    _status("starting", "엔진을 켜는 중입니다")
    try:
        from .config import Config
        if Config.TA_ENABLED:
            Config.TA_ENABLED = False  # TradingAgents 는 Node 프로그램이라 폰에서는 돌릴 수 없다
            note = " (폰에서는 TradingAgents AI 리서치를 쓸 수 없어 껐습니다)"
        else:
            note = ""
        from . import __main__ as M
        eng = M.build()
        if note:
            eng.say("CEO", "폰 앱에서는 TradingAgents AI 리서치를 쓸 수 없어 끄고 시작합니다", notify=False)
        _status("running", f"작동 중 · {Config.MODE.upper()} · {'단타' if Config.STYLE == 'day' else '스윙'}{note}")
        M.run(eng, _stop)
        _status("stopped", "멈춤")
    except SystemExit as e:  # 설정 오류 (Config.validate)
        _status("error", f"설정을 확인하세요: {e}")
    except Exception as e:
        _status("error", f"엔진 오류: {e}")
        traceback.print_exc()


def stop():
    _stop.set()
