#!/bin/bash
# AWS Lightsail 인스턴스 만들기 화면 > "Add launch script" 에 이 파일 내용을 그대로 붙여넣기.
# 비밀값은 없습니다. 서버가 처음 켜질 때 한 번 실행되어 기본 환경을 설치하고 pixel-setup 을 준비합니다.
set -e
export DEBIAN_FRONTEND=noninteractive
timedatectl set-timezone Asia/Seoul || true

# 작은 플랜에서도 TradingAgents 빌드가 메모리 부족으로 죽지 않도록 스왑 2GB
if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

apt-get update -y
apt-get install -y python3 git curl ca-certificates
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt-get install -y nodejs

cat > /usr/local/bin/pixel-setup <<'PIXELSETUP_EOF'
#!/bin/bash
# 픽셀 트레이딩 펌 서버 설치기. 서버에서 `sudo pixel-setup` 으로 한 번 실행한다.
# 하는 일: 코드 내려받기 → .env 작성(키 입력) → TradingAgents 빌드 → 상시 실행 등록 → 서버 IP 안내
# 비밀값은 화면에 보이지 않게 입력받고 .env(권한 600)에만 저장한다.
set -euo pipefail
[ "$(id -u)" = 0 ] || exec sudo -E bash "$0" "$@"

RUN_USER="${PIXEL_USER:-${SUDO_USER:-ubuntu}}"
HOME_DIR="$(getent passwd "$RUN_USER" | cut -d: -f6)"
APP="${PIXEL_APP:-$HOME_DIR/pixel-trading-engine}"
as_user() { if [ "$(id -un)" = "$RUN_USER" ]; then "$@"; else sudo -u "$RUN_USER" "$@"; fi; }

say()  { printf '\n\033[1;33m▶ %s\033[0m\n' "$*"; }
ask()  { local v; read -rp "  $1 [${2:-}]: " v; echo "${v:-${2:-}}"; }
asks() { local v; read -rsp "  $1 (입력이 보이지 않음): " v; echo >&2; echo "$v"; }

say "픽셀 트레이딩 펌 서버 설치 (사용자: $RUN_USER, 위치: $APP)"

# ---- 1. 코드 ----
if [ ! -f "$APP/engine/core.py" ]; then
  say "1/5 GitHub 에서 코드 내려받기"
  echo "  비공개 저장소라 읽기 전용 토큰이 필요합니다."
  echo "  GitHub > Settings > Developer settings > Fine-grained tokens > 이 저장소만, Contents: Read-only"
  REPO="$(ask 'GitHub 저장소 (아이디/저장소이름)' 'swryu06/Pixel-trading')"
  GHT="$(asks 'GitHub 토큰')"
  as_user git clone -q "https://x-access-token:${GHT}@github.com/${REPO}.git" "$APP"
  as_user git -C "$APP" remote set-url origin "https://github.com/${REPO}.git"  # 토큰을 디스크에 남기지 않음
  unset GHT
else
  say "1/5 코드가 이미 있습니다 ($APP)"
fi

# ---- 2. .env ----
ENV="$APP/.env"
setkv() {  # setkv KEY VALUE : .env 의 KEY= 줄을 바꾸거나 추가
  python3 - "$ENV" "$1" "$2" <<'PY'
import sys, pathlib
p, k, v = pathlib.Path(sys.argv[1]), sys.argv[2], sys.argv[3]
lines = p.read_text(encoding="utf-8").splitlines()
for i, l in enumerate(lines):
    if l.split("=", 1)[0].strip() == k:
        lines[i] = f"{k}={v}"; break
else:
    lines.append(f"{k}={v}")
p.write_text("\n".join(lines) + "\n", encoding="utf-8")
PY
}
if [ ! -f "$ENV" ]; then
  say "2/5 설정 입력 (.env)"
  as_user cp "$APP/.env.example" "$ENV"; chmod 600 "$ENV"
  echo "  토스증권 WTS > 설정 > Open API 에서 발급한 값"
  setkv TOSS_CLIENT_ID "$(ask 'TOSS_CLIENT_ID' '')"
  setkv TOSS_CLIENT_SECRET "$(asks 'TOSS_CLIENT_SECRET')"
  echo "  처음에는 dry(실제 시세, 가상 주문)를 권장합니다. live 는 나중에 .env 에서 바꾸세요."
  MODE="$(ask '실행 모드 demo/dry' 'dry')"; [ "$MODE" = live ] && { echo "  live 는 여기서 켤 수 없습니다. dry 로 설정합니다"; MODE=dry; }
  setkv MODE "$MODE"
  STYLE="$(ask '매매 스타일 day(단타: 당일 매매, 마감 전 전부 청산)/swing(며칠~2주)' 'day')"
  [ "$STYLE" = swing ] || STYLE=day
  setkv STYLE "$STYLE"
  setkv CAPITAL_KRW "$(ask '엔진에 맡길 원화 자본' '1000000')"
  setkv CAPITAL_USD "$(ask '엔진에 맡길 달러 자본' '700')"
  if [ "$(ask 'AI 리서치(TradingAgents) 켜기 y/n' 'y')" = y ]; then
    setkv TA_ENABLED true
    setkv ANTHROPIC_API_KEY "$(asks 'ANTHROPIC_API_KEY (다른 회사 키를 쓰면 비워 두고 나중에 .env 수정)')"
    TK="$(asks 'TAURIC_API_KEY (없으면 엔터)')"; [ -n "$TK" ] && setkv TAURIC_API_KEY "$TK"
  fi
  TOKEN="$(python3 -c 'import secrets;print(secrets.token_urlsafe(24))')"
  setkv DASHBOARD_TOKEN "$TOKEN"
  if [ "$(ask '폰 브라우저로 대시보드 바로 보기 y/n (서버 방화벽에서 8787 포트를 열어야 함)' 'y')" = y ]; then
    setkv DASHBOARD_HOST 0.0.0.0
  fi
  chown "$RUN_USER" "$ENV"; chmod 600 "$ENV"
else
  say "2/5 .env 가 이미 있습니다 (수정: nano $ENV)"
fi

# ---- 2b. 텔레그램 알림 (아직 설정 안 했으면) ----
if ! grep -q '^TELEGRAM_CHAT_ID=.' "$ENV" && [ "$(ask '텔레그램으로 알림 받기 y/n' 'y')" = y ]; then
  echo "  ① 텔레그램 앱에서 @BotFather 를 찾아 /newbot 을 보내고, 봇 이름과 아이디(끝이 bot)를 정합니다"
  echo "  ② BotFather 가 준 토큰(숫자:영문 섞인 긴 글자)을 아래에 붙여 넣습니다"
  TGT="$(asks '봇 토큰')"
  echo "  ③ 방금 만든 봇과의 대화창을 열고 아무 말이나 보내세요 (2분 기다립니다)..."
  if CHAT="$(TG_TOKEN="$TGT" PIXEL_TG_API="${PIXEL_TG_API:-https://api.telegram.org}" python3 - <<'PY'
import json, os, sys, time, urllib.request
base = os.environ.get("PIXEL_TG_API", "https://api.telegram.org") + "/bot" + os.environ["TG_TOKEN"] + "/"
def call(m, p):
    req = urllib.request.Request(base + m, json.dumps(p).encode(), {"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req, timeout=40).read())["result"]
try:
    call("getMe", {})
except Exception:
    sys.exit("  토큰이 맞지 않습니다")
end = time.time() + 120
while time.time() < end:
    for u in call("getUpdates", {"timeout": 25}):
        c = (u.get("message") or {}).get("chat") or {}
        if c.get("type") == "private":
            call("sendMessage", {"chat_id": c["id"], "text": "✅ 픽셀 트레이딩 펌 연결 완료! 엔진 알림이 여기로 옵니다. /help"})
            print(c["id"]); sys.exit(0)
sys.exit("  메시지를 받지 못했습니다")
PY
)"; then
    setkv TELEGRAM_BOT_TOKEN "$TGT"; setkv TELEGRAM_CHAT_ID "$CHAT"
    chown "$RUN_USER" "$ENV"; chmod 600 "$ENV"
    echo "  연결 완료 (텔레그램에 확인 메시지를 보냈습니다)"
  else
    echo "  텔레그램 연결은 건너뜁니다. 나중에 sudo pixel-setup 을 다시 실행하면 이 단계만 다시 합니다"
  fi
  unset TGT
fi

# ---- 3. TradingAgents ----
if grep -q '^TA_ENABLED=true' "$ENV"; then
  say "3/5 TradingAgents 빌드 (몇 분 걸립니다)"
  as_user sh "$APP/scripts/setup_tradingagents.sh"
else
  say "3/5 AI 리서치 꺼짐: TradingAgents 빌드 생략"
fi

# ---- 4. 상시 실행 ----
say "4/5 상시 실행 등록 (재부팅해도 자동 시작)"
if [ -z "${PIXEL_NO_SYSTEMD:-}" ]; then
  cat > /etc/systemd/system/pixel-trading.service <<EOF
[Unit]
Description=Pixel Trading Firm engine
After=network-online.target
Wants=network-online.target

[Service]
User=$RUN_USER
WorkingDirectory=$APP
ExecStart=/usr/bin/python3 -m engine
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
EOF
  systemctl daemon-reload
  systemctl enable --now pixel-trading
  systemctl restart pixel-trading
  sleep 3
  systemctl --no-pager --lines=5 status pixel-trading || true
else
  echo "  (PIXEL_NO_SYSTEMD 설정됨: 건너뜀)"
fi

# ---- 5. 안내 ----
IP="$(curl -fsS --max-time 5 https://checkip.amazonaws.com || echo '확인 실패')"
TOKEN="$(grep '^DASHBOARD_TOKEN=' "$ENV" | cut -d= -f2-)"
if grep -q '^DASHBOARD_HOST=0.0.0.0' "$ENV"; then
  DASH="  ② 대시보드: 폰 브라우저에서 아래 주소를 열고 즐겨찾기 하세요 (토큰은 비밀번호처럼 보관)
       http://$IP:8787/?token=$TOKEN
     → 서버 방화벽에서 TCP 8787 포트를 열어야 보입니다 (Lightsail: 네트워킹 탭 > 규칙 추가)"
else
  DASH="  ② 대시보드: 서버 안에서만 열립니다. 내 PC 에서 아래 명령으로 연결한 뒤 브라우저로 여세요
       ssh -L 8787:localhost:8787 $RUN_USER@$IP   →   http://localhost:8787/?token=$TOKEN"
fi
say "5/5 완료!"
cat <<EOF

  ① 서버 공인 IP: $IP
     → 토스증권 WTS > 설정 > Open API > 허용 IP 관리 에 이 IP 를 등록하세요.
       (등록 전에는 로그에 '허용되지 않은 IP' 오류가 납니다. 등록 후 자동으로 풀립니다)

$DASH

  ③ 자주 쓰는 명령:
       journalctl -u pixel-trading -f     실시간 로그
       sudo systemctl restart pixel-trading   .env 수정 후 재시작
       nano $ENV                         설정 수정
EOF
PIXELSETUP_EOF
chmod 755 /usr/local/bin/pixel-setup
echo '준비 완료: sudo pixel-setup 을 실행하세요' > /etc/motd
