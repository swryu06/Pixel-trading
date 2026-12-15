"""토스증권 Open API 연결 진단:  python3 -m engine.doctor

어디서 막히는지 단계별로 확인하고, 실패하면 원인과 고칠 방법을 알려 준다.
  1) .env 의 키 값 점검 (공백·따옴표·보이지 않는 문자·한글 섞임)
  2) 이 기기의 공인 IP 확인 (토스 허용 IP 에 등록돼 있어야 함)
  3) 토큰 발급 (POST /oauth2/token)
  4) 계좌 조회 / 시세 조회 (허용 IP 는 보통 여기서 걸린다)
주문은 넣지 않는다. 주의: 토큰은 client 당 1개라 이 진단을 돌리면 실행 중인 엔진의 토큰이 무효가 된다.
"""
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request

from .config import Config, ROOT
from .toss import _body, clean_key

HINTS = {
    "invalid_client": ("클라이언트 ID/시크릿이 틀렸습니다.",
                       ["WTS > 설정 > Open API 에서 ID 를 다시 복사하세요(앞뒤 공백 없이).",
                        "시크릿은 발급할 때 한 번만 보입니다. 기억이 안 나면 재발급 후 새 값으로 넣으세요.",
                        "재발급했다면 예전 시크릿은 더 이상 안 됩니다.",
                        "ID 와 시크릿을 서로 바꿔 넣지 않았는지 보세요."]),
    "unauthorized_client": ("이 클라이언트는 client_credentials 발급 권한이 없습니다.",
                            ["Open API 이용 신청/약관 동의가 끝났는지 WTS 에서 확인하세요."]),
    "invalid_grant": ("발급 요청이 거부됐습니다.", ["시크릿을 재발급해서 다시 넣어 보세요."]),
    "access_denied": ("허용되지 않은 IP 입니다.",
                      ["WTS > 설정 > Open API > 허용 IP 관리에 아래 '이 기기의 공인 IP' 를 등록하세요.",
                       "와이파이/모바일 데이터가 바뀌거나 서버를 재시작하면 IP 가 바뀝니다(클라우드는 고정 IP 를 붙이세요)."]),
}


def say(ok, msg):
    print(("  ✅ " if ok is True else "  ❌ " if ok is False else "  ⚠️ ") + msg)


def check_value(name, v):
    """복사·붙여넣기 실수 찾기. 문제 목록을 돌려준다."""
    probs = []
    if not v:
        return ["비어 있음"]
    if v != v.strip():
        probs.append("앞뒤에 공백/줄바꿈이 있음")
    if v[:1] in "\"'" or v[-1:] in "\"'":
        probs.append("따옴표가 남아 있음")
    bad = [c for c in v if ord(c) > 126 or ord(c) < 33]
    if bad:
        kinds = sorted({"공백" if c.isspace() else "보이지 않는 문자" if not c.isprintable() or ord(c) in (0x200b, 0xfeff, 0xa0)
                        else "한글/전각 문자" for c in bad})
        probs.append("이상한 문자 섞임: " + ", ".join(kinds))
    if v.startswith("your") or v in ("xxx", "changeme"):
        probs.append("예시 값 그대로임")
    return probs


def env_source(name):
    """.env 보다 셸 환경변수가 먼저 적용된다(config 가 setdefault 로 읽음) → 어디서 온 값인지 알려 준다."""
    f = os.environ.get("ENV_FILE") or str(ROOT / ".env")
    try:
        txt = open(f, encoding="utf-8-sig").read()
    except OSError:
        return f, None
    for line in txt.splitlines():
        s = line.strip()
        if s.startswith(name + "="):
            return f, s.split("=", 1)[1].strip().strip('"').strip("'")
    return f, None


def public_ip():
    for url in ("https://api.ipify.org", "https://checkip.amazonaws.com", "https://ifconfig.me/ip"):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "curl/8"}), timeout=8) as r:
                ip = r.read().decode().strip()
                if ip and len(ip) < 60:
                    return ip
        except Exception:
            continue
    return None


def http(method, url, data=None, headers=None):
    req = urllib.request.Request(url, data=data, method=method, headers=headers or {})
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status, _body(r)
    except urllib.error.HTTPError as e:
        return e.code, _body(e)


def parse(raw):
    try:
        return json.loads(raw)
    except Exception:
        return {"_raw": raw[:300].decode("utf-8", "replace") if isinstance(raw, bytes) else str(raw)[:300]}


def err_of(d):
    """OAuth2 형식 {"error": "x", "error_description": ".."} 과 API 형식 {"error": {"code", "message"}} 모두 처리."""
    e = d.get("error")
    if isinstance(e, dict):
        return e.get("code", ""), e.get("message", "")
    return (e or ""), d.get("error_description") or d.get("_raw", "")


def explain(code, ip):
    head, steps = HINTS.get(code, (None, []))
    if head:
        print("     → " + head)
        for s in steps:
            print("       · " + s)
    if code == "access_denied" or code == "ip":
        print(f"       · 이 기기의 공인 IP: {ip or '확인 실패'}")


def main(argv=None):
    base = Config.BASE_URL.rstrip("/")
    print("토스증권 Open API 연결 진단\n")
    ok_all = True

    # 1) 키 값
    print("1) 키 값 점검")
    raw_id, raw_sec = Config.CLIENT_ID, Config.CLIENT_SECRET
    for name, v in (("TOSS_CLIENT_ID", raw_id), ("TOSS_CLIENT_SECRET", raw_sec)):
        f, fv = env_source(name)
        probs = check_value(name, v)
        if fv is not None and v and fv != v:
            probs.append(f"셸 환경변수 값이 {f} 의 값보다 우선 적용 중 (서로 다름) — `unset {name}` 후 다시 실행")
        shown = (v[:4] + "…" + v[-2:] + f" ({len(v)}자)") if len(v) > 8 else f"({len(v)}자)"
        if probs:
            ok_all = False
            say(False, f"{name} {shown}: " + " / ".join(probs))
        else:
            say(True, f"{name} {shown}")
    if raw_id and raw_id == raw_sec:
        say(False, "ID 와 시크릿이 같습니다 — 둘 중 하나를 잘못 넣었습니다")
    if not (raw_id and raw_sec):
        print("\n  .env 에 TOSS_CLIENT_ID / TOSS_CLIENT_SECRET 를 넣고 다시 실행하세요.")
        return 1
    cid, sec = clean_key(raw_id), clean_key(raw_sec)

    # 2) 공인 IP
    print("\n2) 이 기기의 공인 IP")
    ip = public_ip()
    if ip:
        say(True, f"{ip}  ← 토스 WTS > 설정 > Open API > 허용 IP 관리 목록과 똑같아야 합니다")
        if ":" in ip:
            say(None, "IPv6 주소입니다. 토스에 IPv4 를 등록했다면 맞지 않을 수 있습니다")
    else:
        say(None, "확인 실패 (인터넷 또는 확인 사이트 차단) — 토스 연결은 계속 시도합니다")

    # 3) 토큰
    print("\n3) 토큰 발급")
    body = urllib.parse.urlencode({"grant_type": "client_credentials", "client_id": cid, "client_secret": sec}).encode()
    try:
        st, raw = http("POST", base + "/oauth2/token", body, {"Content-Type": "application/x-www-form-urlencoded",
                                                              "Accept": "application/json"})
    except Exception as e:
        say(False, f"토스 서버에 접속 못 함: {e}")
        print("     → 인터넷 연결, 또는 인증서 문제(아이폰 a-Shell 이면 `pip install certifi`)를 확인하세요.")
        return 1
    d = parse(raw)
    if st != 200 or "access_token" not in d:
        err, desc = err_of(d)
        say(False, f"HTTP {st} {err or ''} {desc or d.get('_raw', '')}".strip())
        if st == 403 and not err:
            err = "access_denied"
        explain(err or ("access_denied" if st == 403 else ""), ip)
        if cid != raw_id or sec != raw_sec:
            print("       · (참고: 공백/따옴표를 떼고 시도한 결과입니다)")
        return 1
    if cid != raw_id or sec != raw_sec:
        say(None, "공백/따옴표를 떼니 발급됐습니다 — .env 값을 깨끗하게 고치세요 (엔진도 자동으로 떼지만 정리 권장)")
    say(True, f"발급 성공 (유효 {d.get('expires_in', '?')}초)")
    tok = d["access_token"]
    print("     ※ 토큰은 client 당 1개 → 지금 다른 곳(서버/폰/PC)에서 엔진이 돌고 있다면 그쪽 토큰은 방금 무효가 됐습니다.")

    # 4) 계좌·시세
    print("\n4) API 호출")
    hdr = {"Authorization": "Bearer " + tok, "Accept": "application/json"}
    for label, path in (("계좌 목록", "/api/v1/accounts"), ("시세", "/api/v1/prices?symbols=005930")):
        try:
            st, raw = http("GET", base + path, headers=hdr)
        except Exception as e:
            say(False, f"{label}: 접속 실패 {e}")
            ok_all = False
            continue
        d = parse(raw)
        if st == 200:
            res = d.get("result")
            n = len(res) if isinstance(res, list) else "?"
            say(True, f"{label}: OK ({n}건)")
            if label == "계좌 목록" and isinstance(res, list):
                for a in res:
                    print(f"       · accountSeq={a.get('accountSeq')} {a.get('accountType', '') or a.get('name', '')}")
                if Config.ACCOUNT_SEQ and not any(str(a.get("accountSeq")) == str(Config.ACCOUNT_SEQ) for a in res):
                    say(False, f"TOSS_ACCOUNT_SEQ={Config.ACCOUNT_SEQ} 가 목록에 없습니다 — 비우거나 위 번호로 바꾸세요")
                    ok_all = False
                if not res:
                    say(False, "종합매매 계좌가 없습니다")
                    ok_all = False
        else:
            ok_all = False
            code, msg = err_of(d)
            say(False, f"{label}: HTTP {st} {code} {msg}".strip())
            if st == 403:
                explain("access_denied", ip)
            elif st == 401:
                print("     → 토큰이 바로 거부됐습니다. 다른 곳에서 동시에 토큰을 발급받고 있을 수 있습니다(엔진 2개 실행 금지).")

    print("\n" + ("✅ 모두 통과 — dry/live 로 돌릴 수 있습니다." if ok_all else "❌ 위 ❌ 항목을 고친 뒤 다시 실행하세요."))
    return 0 if ok_all else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
