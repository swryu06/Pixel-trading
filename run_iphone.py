#!/usr/bin/env python3
"""아이폰에서 엔진 돌리기 (무료 앱 a-Shell 안에서): python3 run_iphone.py

- 처음 실행하면 설정을 묻고 저장합니다. 다시 바꾸려면: python3 run_iphone.py --setup
- 토스 연결이 안 되면: python3 run_iphone.py --check  (키·IP·토큰을 단계별로 진단)
- 설정(.env)과 기록(data/)은 코드 폴더 밖 ~/Documents/pixel-trading-data/ 에 둡니다.
  그래서 코드를 새로 내려받아 덮어써도 설정·거래 기록이 남습니다.
- 화면에는 매수·청산·경고 같은 중요한 줄과 1분마다 상태 요약만 보여 줍니다. 전체 로그는 data/engine.log.
- 끄기: Ctrl+C (a-Shell 키보드 위 'ctrl' 누르고 c). 보유 종목이 있으면 팔지 물어봅니다.

아이폰은 앱이 화면에서 내려가거나 화면이 잠기면 엔진이 멈춥니다. a-Shell 을 띄워 두고, 자동 잠금 '안 함',
충전기 연결, 가능하면 '사용법 유도(Guided Access)'로 a-Shell 에 고정해 두세요.
"""
import logging
import os
import sys
import threading
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT))
DOCS = Path.home() / "Documents"
HOME = Path(os.environ.get("PIXEL_HOME") or ((DOCS if DOCS.is_dir() else Path.home()) / "pixel-trading-data"))
ENV = HOME / ".env"

IMPORTANT = ("⚠", "⛔", "🟢", "📈", "📉", "🛡", "🛑", "엔진 시작", "결재합니다", "결재 요청", "손절가를 올립니다",
             "멈춰 있었습니다", "청산", "AI 리서치")


def read_env():
    out = {}
    if ENV.exists():
        for line in ENV.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                out[k.strip()] = v.strip()
    return out


def read_secret(prompt):
    """비밀값은 화면(과 스크린샷)에 남지 않게 받는다. Pythonista → console.secure_input, 그 외 → getpass."""
    try:
        import console
        return console.secure_input(prompt) or ""
    except (ImportError, AttributeError):
        pass
    try:
        import getpass
        return getpass.getpass(prompt)
    except Exception:
        return input(prompt)


def ask(label, cur="", secret=False, choices=None):
    hint = f" ({'/'.join(choices)})" if choices else ""
    shown = ("저장됨" if cur else "") if secret else cur
    while True:
        try:
            v = (read_secret if secret else input)(f"  {label}{hint} [{shown}]: ").strip()
        except EOFError:
            v = ""
        if secret and v:  # 화면에 안 보이게 받고, 맞게 붙었는지 끝 4자리와 길이만 보여 준다
            print(f"    입력됨: …{v[-4:]} ({len(v)}자)")
        v = v or cur
        if choices and v not in choices:
            print(f"    {', '.join(choices)} 중에서 골라 주세요")
            continue
        return v


def setup():
    cur = read_env()
    print("\n=== 픽셀 트레이딩 설정 (엔터 = 지금 값 그대로) ===")
    v = dict(cur)
    v["MODE"] = ask("실행 모드: demo=가상 시세·가상 주문, dry=토스 실제 시세·가상 주문, live=실제 주문",
                    cur.get("MODE", "demo"), choices=["demo", "dry", "live"])
    v["STYLE"] = ask("매매 스타일: day=단타(마감 전 전부 청산), swing=며칠~2주", cur.get("STYLE", "day"), choices=["day", "swing"])
    if v["MODE"] != "demo":
        print("  토스증권 WTS > 설정 > Open API 에서 발급한 키")
        v["TOSS_CLIENT_ID"] = ask("client_id", cur.get("TOSS_CLIENT_ID", ""))
        v["TOSS_CLIENT_SECRET"] = ask("client_secret", cur.get("TOSS_CLIENT_SECRET", ""), secret=True)
    v["SYMBOLS"] = ask("종목 (코드=이름, 콤마)", cur.get("SYMBOLS", "005930=삼성전자,000660=SK하이닉스,NVDA=NVDA,TSLA=TSLA"))
    v["CAPITAL_KRW"] = ask("엔진에 맡길 원화", cur.get("CAPITAL_KRW", "1000000"))
    v["CAPITAL_USD"] = ask("엔진에 맡길 달러", cur.get("CAPITAL_USD", "700"))
    v["DAILY_LOSS_PCT"] = ask("일일 최대 손실 %", cur.get("DAILY_LOSS_PCT", "2"))
    if ask("텔레그램 알림 쓰기", "y" if cur.get("TELEGRAM_BOT_TOKEN") else "n", choices=["y", "n"]) == "y":
        v["TELEGRAM_BOT_TOKEN"] = ask("봇 토큰", cur.get("TELEGRAM_BOT_TOKEN", ""), secret=True)
        v["TELEGRAM_CHAT_ID"] = ask("chat id", cur.get("TELEGRAM_CHAT_ID", ""))
    else:
        v.pop("TELEGRAM_BOT_TOKEN", None)
        v.pop("TELEGRAM_CHAT_ID", None)
    v.pop("LIVE_CONFIRM", None)
    if v["MODE"] == "live":
        print("\n  💰 LIVE 는 실제 돈으로 주문합니다. DRY 로 충분히 지켜본 뒤에만 켜세요.")
        if ask("계속하려면 I_UNDERSTAND_REAL_MONEY 를 그대로 입력", "") == "I_UNDERSTAND_REAL_MONEY":
            v["LIVE_CONFIRM"] = "I_UNDERSTAND_REAL_MONEY"
        else:
            print("  입력이 달라 DRY 로 저장합니다")
            v["MODE"] = "dry"
    HOME.mkdir(parents=True, exist_ok=True)
    ENV.write_text("".join(f"{k}={val}\n" for k, val in v.items() if val != ""), encoding="utf-8")
    print(f"  저장했습니다: {ENV}\n")


def set_env(key, val, Config=None):
    """.env 의 한 줄만 바꾸고, 지금 실행 중인 설정에도 바로 반영."""
    lines = [l for l in (ENV.read_text(encoding="utf-8").splitlines() if ENV.exists() else [])
             if not l.strip().startswith(key + "=")]
    lines.append(f"{key}={val}")
    HOME.mkdir(parents=True, exist_ok=True)
    ENV.write_text("\n".join(lines) + "\n", encoding="utf-8")
    os.environ[key] = val
    if Config is not None:
        setattr(Config, key.replace("TOSS_", ""), val)


def auth_problem(msg):
    """build() 실패 메시지 → 'secret' / 'id' / 'ip' / None"""
    if "invalid_client" in msg:
        return "id" if msg.rstrip().split("→")[0].strip().endswith("client_id") else "secret"
    if "[403]" in msg or "허용되지 않은 IP" in msg:
        return "ip"
    return None


def https_ok():
    try:
        urllib.request.urlopen("https://api.ipify.org", timeout=8).read()
        return True
    except Exception as e:
        if "CERTIFICATE" in str(e).upper():
            print("⚠ HTTPS 인증서 확인에 실패했습니다. a-Shell 에서 'pip install certifi' 를 한 번 실행한 뒤 다시 켜세요.")
        else:
            print(f"⚠ 인터넷 연결을 확인하세요 ({e})")
        return False


def public_ip():
    try:
        return urllib.request.urlopen("https://api.ipify.org", timeout=8).read().decode().strip()
    except Exception:
        return None


def quiet_console():
    """화면에는 중요한 줄만 (파일 로그는 전부)."""
    class Important(logging.Filter):
        def filter(self, r):
            m = r.getMessage()
            return r.levelno >= logging.WARNING or any(k in m for k in IMPORTANT)
    for h in logging.getLogger().handlers:
        if type(h) is logging.StreamHandler:
            h.addFilter(Important())
            h.setFormatter(logging.Formatter("%(asctime)s %(message)s", "%H:%M:%S"))


def status_loop(eng, stop):
    while not stop.wait(60):
        try:
            print("\n── 상태 " + time.strftime("%H:%M") + " ──\n" + eng.status_text() + f"\n· 지금: {eng.view['stage']}\n")
        except Exception:
            pass


def prepare(check=False):
    """설정 확인 → 환경변수 준비. a-Shell 과 Pythonista 실행기가 같이 쓴다. Config 를 돌려준다."""
    if "--setup" in sys.argv or not ENV.exists():
        setup()
    os.environ["ENV_FILE"] = str(ENV)
    os.environ["DATA_DIR"] = str(HOME / "data")
    os.environ.setdefault("DASHBOARD_HOST", "127.0.0.1")
    try:
        import certifi
        os.environ.setdefault("SSL_CERT_FILE", certifi.where())
    except ImportError:
        pass
    https_ok()
    if check:
        return None

    from engine.config import Config
    if Config.TA_ENABLED:
        Config.TA_ENABLED = False
        print("※ 아이폰에서는 TradingAgents AI 리서치(Node 프로그램)를 쓸 수 없어 끄고 시작합니다")
    if Config.MODE != "demo":
        ip = public_ip()
        print(f"※ 이 폰의 공인 IP: {ip or '확인 실패'} → 토스증권 WTS > 설정 > Open API > 허용 IP 관리에 등록돼 있어야 합니다.")
        print("  와이파이가 바뀌거나 모바일 데이터로 바뀌면 IP 가 달라져 토스가 막습니다(403). 집 와이파이에서 쓰세요.")
    return Config


def main():
    if "--check" in sys.argv:  # 토스 연결 진단만 하고 끝
        prepare(check=True)
        from engine import doctor
        doctor.main()
        return
    Config = prepare()
    print("※ a-Shell 을 화면에 띄워 둔 동안만 매매합니다. 자동 잠금 '안 함' + 충전기 연결을 권합니다. 끄기: Ctrl+C\n")

    import signal
    from engine import __main__ as M
    for _ in range(3):
        try:
            eng = M.build()
            break
        except SystemExit as e:
            kind = auth_problem(str(e))
            print(f"\n⚠ {e}")
            if kind in ("secret", "id"):
                what = "client_secret" if kind == "secret" else "client_id"
                print(f"  {what} 가 틀렸습니다. WTS > 설정 > Open API 에서 {'재발급한 ' if kind == 'secret' else ''}값을 복사해 붙여넣으세요 (엔터 = 그만)")
                v = (read_secret if kind == "secret" else input)(f"  새 {what}: ").strip()
                if not v:
                    return
                set_env("TOSS_CLIENT_SECRET" if kind == "secret" else "TOSS_CLIENT_ID", v, Config)
                print(f"    저장: …{v[-4:]} ({len(v)}자). 다시 연결합니다")
                continue
            if kind == "ip":
                print(f"  이 폰의 공인 IP {public_ip() or '(확인 실패)'} 를 토스 WTS > 설정 > Open API > 허용 IP 관리에 등록한 뒤 다시 실행하세요")
            else:
                print("  다시 설정: python3 run_iphone.py --setup\n  연결 진단: python3 run_iphone.py --check")
            return
    else:
        return
    quiet_console()
    stop = threading.Event()
    try:
        signal.signal(signal.SIGINT, lambda *_: stop.set())
    except (ValueError, OSError, AttributeError):
        pass  # 신호를 못 쓰는 환경이면 Ctrl+C 가 KeyboardInterrupt 로 온다
    threading.Thread(target=status_loop, args=(eng, stop), daemon=True).start()
    try:
        eng.run_forever(stop)
    except KeyboardInterrupt:
        stop.set()
    shutdown(eng, Config, ask_sell)
    print("엔진을 멈췄습니다.")


def ask_sell(names, live):
    print(f"\n보유 중: {names}"
          + ("\n  끄면 손절·마감 전 청산 감시가 멈춥니다 (LIVE 는 토스 조건주문이 손절·익절만 계속 지킵니다)." if live else ""))
    try:
        return input("  지금 모두 시장가로 팔까요? (y/n) [n]: ").strip().lower() == "y"
    except (EOFError, KeyboardInterrupt):
        return False


def shutdown(eng, Config, ask_fn):
    """끄기 전: 보유가 있으면 팔지 묻고, 저장하고, 알린다."""
    held = list(eng.s["positions"])
    if held and ask_fn(", ".join(eng.names.get(p["symbol"], p["symbol"]) for p in held), Config.MODE == "live"):
        eng.flatten_all("엔진 종료 전 정리")
    eng.save()
    if eng.tg:
        eng.notify("🛑 아이폰 엔진을 멈췄습니다." + (" 남은 보유의 손절·익절은 토스 조건주문이 지킵니다"
                                                if Config.MODE == "live" and eng.s["positions"] else ""))
        eng.tg.stop()


if __name__ == "__main__":
    main()
