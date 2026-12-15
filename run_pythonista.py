#!/usr/bin/env python3
"""아이폰에서 '픽셀 사무실 화면'과 함께 엔진 돌리기 (Pythonista 3 앱 안에서).

a-Shell 은 화면이 글자뿐이고, 사파리로 대시보드를 열면 a-Shell 이 뒤로 가서 엔진이 멈춥니다.
Pythonista 는 앱 안에 웹 화면을 띄울 수 있어서, 엔진과 사무실 화면이 한 앱 안에서 같이 돕니다.

쓰는 법
  1. 앱스토어에서 Pythonista 3 설치 (유료)
  2. 이 저장소 폴더를 Pythonista 의 This iPhone 폴더(또는 iCloud)에 넣기
  3. run_pythonista.py 를 열고 ▶ 실행. 처음엔 콘솔에서 설정을 묻습니다 (a-Shell 과 같은 설정 파일을 씀)
  4. 사무실 화면이 전체 화면으로 뜹니다. 끄려면 왼쪽 위 ✕ → 보유가 있으면 팔지 물어봅니다

설정을 다시 하려면 콘솔에서 run_iphone.py 를 '--setup' 인자로 실행하세요 (▶ 길게 누르기 → Run with Arguments).
토스 연결 진단은 같은 방법으로 '--check'.
앱이 화면에 떠 있는 동안만 매매합니다: 자동 잠금 끄기(이 스크립트가 켜 있는 동안 자동으로 막음) + 충전기 연결.
"""
import threading
import time

import run_iphone as R


def fix(msg, Config, console):
    """토스 인증 실패를 앱 안에서 바로 고친다. 다시 시도하면 True."""
    kind = R.auth_problem(msg)
    try:
        if kind in ("secret", "id"):
            what = "client_secret" if kind == "secret" else "client_id"
            how = "토스 WTS > 설정 > Open API 에서 시크릿을 재발급하고, 복사해서 붙여넣으세요." if kind == "secret" \
                else "토스 WTS > 설정 > Open API 의 client_id 를 복사해서 붙여넣으세요."
            ask = console.password_alert if kind == "secret" else console.input_alert
            v = ask(f"{what} 가 틀렸어요", how, "", "저장하고 다시 연결", hide_cancel_button=False).strip()
            if not v:
                return False
            R.set_env("TOSS_CLIENT_SECRET" if kind == "secret" else "TOSS_CLIENT_ID", v, Config)
            console.hud_alert(f"저장됨 …{v[-4:]} ({len(v)}자)")
            return True
        if kind == "ip":
            ip = R.public_ip()
            if ip:
                try:
                    import clipboard
                    clipboard.set(ip)
                except ImportError:
                    pass
            return console.alert("토스가 이 IP 를 막았어요",
                                 f"이 폰의 공인 IP: {ip or '확인 실패'} (복사됨)\n토스 WTS > 설정 > Open API > 허용 IP 관리에 "
                                 "등록한 뒤 '다시 시도'를 누르세요.\n모바일 데이터는 IP 가 자주 바뀝니다.",
                                 "다시 시도", hide_cancel_button=False) == 1
        console.alert("설정을 확인하세요", msg + "\n\nrun_iphone.py 를 --setup 으로 실행해 보세요", "확인",
                      hide_cancel_button=True)
    except KeyboardInterrupt:  # 취소
        pass
    return False


def main():
    try:
        import console
        import ui
    except ImportError:
        raise SystemExit("Pythonista 앱 안에서 실행하세요. a-Shell 이면: python3 run_iphone.py")

    Config = R.prepare()
    from engine import __main__ as M
    eng = None
    for _ in range(3):  # 키가 틀리면 그 자리에서 다시 넣고 재시도
        try:
            eng = M.build()
            break
        except SystemExit as e:
            if not fix(str(e), Config, console):
                return
    if eng is None:
        return
    R.quiet_console()
    stop = threading.Event()
    th = threading.Thread(target=eng.run_forever, args=(stop,), daemon=True)
    th.start()

    class Office(ui.View):
        def will_close(self):  # ✕ 눌러 닫을 때
            stop.set()

    v = Office(name="픽셀 트레이딩", background_color="#121633")
    web = ui.WebView(frame=v.bounds, flex="WH")
    v.add_subview(web)
    url = f"http://127.0.0.1:{Config.DASHBOARD_PORT}/"
    if Config.DASHBOARD_TOKEN:
        url += "?token=" + Config.DASHBOARD_TOKEN
    time.sleep(1)  # 대시보드 서버가 뜰 시간
    web.load_url(url)
    console.set_idle_timer_disabled(True)  # 화면 자동 잠금 막기
    try:
        v.present("fullscreen")
        v.wait_modal()
    finally:
        stop.set()
        console.set_idle_timer_disabled(False)
    th.join(timeout=60)

    def ask(names, live):
        note = "\n끄면 손절·마감 전 청산 감시가 멈춥니다" + (" (토스 조건주문이 손절·익절만 계속 지킴)" if live else "")
        try:
            return console.alert("보유 중: " + names, "지금 모두 시장가로 팔까요?" + note, "팔기", "그대로 두기",
                                 hide_cancel_button=True) == 1
        except KeyboardInterrupt:
            return False

    R.shutdown(eng, Config, ask)
    print("엔진을 멈췄습니다.")


if __name__ == "__main__":
    main()
