#!/bin/sh
# ☁️ 픽셀 트레이딩 24시간 매매 서버 설치 (이미 전달 서버가 깔린 라이트세일 서버에서)
#   curl -fsSL https://swryu06.github.io/Pixel-trading/relay/srv-install.sh | sudo bash
# 화면 없는 크롬으로 앱을 24시간 켜 둡니다. 빗썸 키는 설치 뒤 'sudo pt-keys' 로 따로 넣습니다.
# sh(dash)·bash 둘 다 돌아가게 bash 전용 문법을 쓰지 않습니다. 여러 번 돌려도 됩니다.
set -eu
SRC="${PT_SRC:-https://swryu06.github.io/Pixel-trading}"
DIR=/opt/pt-srv
export PLAYWRIGHT_BROWSERS_PATH="$DIR/browsers"

say() { printf '\n== %s\n' "$1"; }
[ "$(id -u)" = 0 ] || { echo "sudo 로 돌려 주세요: curl -fsSL $SRC/relay/srv-install.sh | sudo bash"; exit 1; }
[ -d /opt/pt-relay ] || { echo "전달 서버(pt-relay)가 없습니다. 먼저 앱 ⚙ 의 전달 서버 설치 스크립트로 서버를 만드세요."; exit 1; }
VER=srv-3  # runner.mjs · lib.mjs · lease.mjs · mirror.mjs · synccore.mjs · package.json 의 pt-srv-ver 와 같아야 함

echo "⚠ 폰에서 실전 근무 중이면 먼저 끄세요 (설치 중 전달 서버가 잠깐 다시 켜질 수 있음). 10초 기다립니다…"
sleep 10

# 크롬이 안 도는 서버는 여기서 멈춤
if [ -r /etc/os-release ]; then
  OS_ID=$(. /etc/os-release && echo "${ID:-}")
  OS_VER=$(. /etc/os-release && echo "${VERSION_ID:-}")
  if [ "$OS_ID" = amzn ] && [ "$OS_VER" = 2 ]; then
    echo "❌ Amazon Linux 2 에서는 크롬이 안 돕니다. 라이트세일에서 Ubuntu 22.04 이상 서버를 새로 만들어 주세요 (고정 IP 는 옮겨 붙이면 됨)."; exit 1
  fi
fi

PKG=''
if command -v apt-get >/dev/null 2>&1; then PKG=apt
elif command -v dnf >/dev/null 2>&1; then PKG=dnf
elif command -v yum >/dev/null 2>&1; then PKG=yum
fi

# 1) 메모리: 1.5GB 보다 적고 스왑이 없으면 1GB 스왑 파일
say "메모리 확인"
RAM=$(free -m | awk '/^Mem:/{print $2}')
SWAP=$(free -m | awk '/^Swap:/{print $2}')
echo "메모리 ${RAM}MB · 스왑 ${SWAP}MB"
# 1GB 요금제의 free 값은 약 900MB · 512MB 요금제는 크롬이 못 버팀
if [ "${RAM:-0}" -lt 700 ]; then
  echo "❌ 메모리가 너무 작아요 (${RAM}MB). 라이트세일에서 1GB 이상 요금제로 올려 주세요 (스냅샷 → 큰 요금제로 새 서버 → 고정 IP 옮기기)."; exit 1
fi
if [ "${RAM:-0}" -lt 1500 ] && [ "${SWAP:-0}" -eq 0 ] && [ ! -f /swapfile ]; then
  echo "스왑 1GB 만드는 중"
  fallocate -l 1G /swapfile 2>/dev/null || dd if=/dev/zero of=/swapfile bs=1M count=1024 status=none
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# 2) Node 20 이상
say "Node 설치 확인"
NODE_MAJOR=0
if command -v node >/dev/null 2>&1; then NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0); fi
if [ "$NODE_MAJOR" -lt 20 ]; then
  case "$PKG" in
    apt)
      apt-get update -y
      apt-get install -y ca-certificates curl gnupg
      curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
      apt-get install -y nodejs ;;
    dnf|yum)
      curl -fsSL https://rpm.nodesource.com/setup_20.x | bash -
      $PKG install -y nodejs ;;
    *) echo "패키지 관리자를 못 찾음. Node 20 을 직접 설치한 뒤 다시 돌려 주세요."; exit 1 ;;
  esac
fi
NODE=$(command -v node)
echo "Node $($NODE -v)"

# 3) 사용자 · 폴더 (키 폴더·앱 저장소는 pt-srv 만 읽음)
say "폴더 만들기"
id pt-srv >/dev/null 2>&1 || useradd --system --home-dir /var/lib/pt-srv --shell /sbin/nologin pt-srv
mkdir -p "$DIR" /var/lib/pt-srv /etc/pt-srv
chown pt-srv:pt-srv /var/lib/pt-srv && chmod 700 /var/lib/pt-srv
chown root:pt-srv /etc/pt-srv && chmod 750 /etc/pt-srv
# 🔁 펜스 표시 파일 폴더: runner(pt-srv)가 쓰고 전달 서버(Caddy, pt-relay)는 있는지만 봄
mkdir -p /var/lib/pt-fence
chown pt-srv:pt-relay /var/lib/pt-fence && chmod 750 /var/lib/pt-fence
[ -f /etc/pt-srv/secrets.json ] && chown pt-srv:pt-srv /etc/pt-srv/secrets.json && chmod 600 /etc/pt-srv/secrets.json

# 4) 프로그램 받기 (한 묶음으로: 세 파일의 버전이 다르면 Pages 가 아직 바뀌는 중 → 멈춤)
say "프로그램 받기"
TMPD=$(mktemp -d)
for f in runner.mjs lib.mjs lease.mjs mirror.mjs synccore.mjs package.json package-lock.json; do
  curl -fsSL --retry 5 "$SRC/server/$f?v=$(date +%s)" -o "$TMPD/$f"
done
for f in runner.mjs lib.mjs lease.mjs mirror.mjs synccore.mjs package.json; do
  grep -q "$VER" "$TMPD/$f" || { echo "❌ $f 버전이 $VER 가 아니에요 (방금 올라온 앱이면 10분 뒤 다시 돌려 주세요)"; rm -rf "$TMPD"; exit 1; }
done
for f in runner.mjs lib.mjs lease.mjs mirror.mjs synccore.mjs package.json package-lock.json; do mv "$TMPD/$f" "$DIR/$f"; done
for f in pt-keys pt-srv-status; do
  curl -fsSL --retry 5 "$SRC/relay/$f?v=$(date +%s)" -o "/usr/local/bin/$f.new" && mv "/usr/local/bin/$f.new" "/usr/local/bin/$f"
  chmod 755 "/usr/local/bin/$f"
done
rm -rf "$TMPD"

# 서버 프로그램 토큰 (Caddy 와 서버 프로그램만 앎 · 같은 서버의 다른 프로그램이 명령 못 보내게)
if [ ! -s /etc/pt-srv/srv-token ]; then
  umask 077
  head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n' > /etc/pt-srv/srv-token
  umask 022
fi
cp /etc/pt-srv/srv-token /etc/pt-relay/srv-token
chown root:pt-srv /etc/pt-srv/srv-token && chmod 640 /etc/pt-srv/srv-token
chown root:pt-relay /etc/pt-relay/srv-token && chmod 640 /etc/pt-relay/srv-token
cmp -s /etc/pt-srv/srv-token /etc/pt-relay/srv-token || { echo "❌ 서버 토큰 두 벌이 달라요. 설치 스크립트를 다시 돌려 주세요."; exit 1; }
TOK=$(cat /etc/pt-srv/srv-token)

say "크롬 설치 (몇 분 걸림)"
cd "$DIR"
npm ci --omit=dev --no-audit --no-fund
if [ "$PKG" = apt ]; then
  npx playwright install --with-deps chromium
else
  # Amazon Linux 2023 등: 필요한 라이브러리를 하나씩 (이름 하나가 없어도 나머지는 깔리게)
  for p in nss atk at-spi2-atk cups-libs libdrm libxkbcommon libXcomposite libXdamage libXrandr libXfixes mesa-libgbm pango alsa-lib libXScrnSaver gtk3; do
    $PKG install -y "$p" >/dev/null 2>&1 || echo "  (못 깔음: $p)"
  done
  npx playwright install chromium
fi

chmod -R a+rX "$DIR"

# 크롬이 진짜 켜지는지 한 번 시험 (pt-srv 사용자로)
say "크롬 켜지는지 시험"
if ! runuser -u pt-srv -- env HOME=/var/lib/pt-srv PLAYWRIGHT_BROWSERS_PATH="$DIR/browsers" "$NODE" -e '
import("playwright").then(async ({ chromium }) => { const b = await chromium.launch({ args: ["--disable-gpu", "--disable-dev-shm-usage"] }); await b.close(); console.log("크롬 OK"); }).catch(e => { console.error(String(e.message || e).split("\n").slice(0, 6).join("\n")); process.exit(1); });' ; then
  echo "❌ 크롬이 안 켜져요. 위 글을 캡처해서 보여 주세요. (Ubuntu 22.04 이상 · 1GB 이상 요금제 권장)"; exit 1
fi

# 5) 서비스
say "서비스 등록"
cat > /etc/systemd/system/pt-srv.service <<UNIT
[Unit]
Description=Pixel Trading 24h trading server (headless app)
After=network-online.target pt-relay.service
Wants=network-online.target
[Service]
User=pt-srv
Group=pt-srv
WorkingDirectory=$DIR
Environment=HOME=/var/lib/pt-srv
Environment=PLAYWRIGHT_BROWSERS_PATH=$DIR/browsers
Environment=NODE_ENV=production
ExecStart=$NODE $DIR/runner.mjs
Restart=always
# 임대·펜스를 맡으므로 빨리 다시 켬 (꺼진 동안은 Caddy 가 표시 파일로 판단)
RestartSec=3
# 메모리 (1GB 서버): 700MB 부터 느리게 · 실제 메모리 850MB 에서 끊김 (스왑은 따로 1GB 까지) · 크롬 화면 하나가 죽어도 서비스 전체는 안 끔 (앱이 다시 켬)
# 메모리가 모자라면 전달 서버(Caddy)보다 이 서비스가 먼저 꺼짐 (전달 서버가 살아 있어야 폰이 매매)
MemoryHigh=700M
MemoryMax=850M
MemorySwapMax=1G
OOMPolicy=continue
OOMScoreAdjust=300
# 끌 때: node 에 먼저 알림 → 크롬을 차분히 닫아 앱 저장소를 디스크에 씀 → 그래도 안 꺼지면 30초 뒤 강제
KillMode=mixed
TimeoutStopSec=30
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ReadWritePaths=/var/lib/pt-srv /var/lib/pt-fence
ProtectHome=true
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectControlGroups=true
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX AF_NETLINK
[Install]
WantedBy=multi-user.target
UNIT
# 🔁 전달 서버(Caddy)는 메모리가 모자라도 마지막까지 (꺼지면 폰 주문도 막힘)
mkdir -p /etc/systemd/system/pt-relay.service.d
printf '[Service]\nOOMScoreAdjust=-900\n' > /etc/systemd/system/pt-relay.service.d/oom.conf
systemctl daemon-reload
systemctl enable pt-srv.service >/dev/null 2>&1

# 6) 전달 서버 설정 새로 받기 (/srv 경로) · 검사해서 맞을 때만 바꿈 · 같으면 다시 켜지 않음
say "전달 서버 설정 새로 받기"
curl -fsSL --retry 5 "$SRC/relay/Caddyfile?v=$(date +%s)" -o /opt/pt-relay/Caddyfile.new
CK=$(mktemp -d)
RIP=$(cat /var/lib/pt-relay/ip 2>/dev/null || echo 127.0.0.1)
if ! grep -q "respond \"$VER\"" /opt/pt-relay/Caddyfile.new || ! env HOME="$CK" XDG_DATA_HOME="$CK" XDG_CONFIG_HOME="$CK" SITE="$(echo "$RIP" | tr . -).sslip.io" RELAY_KEY="$(cat /etc/pt-relay/key)" APP_ORIGIN=https://swryu06.github.io UPSTREAM=https://api.bithumb.com \
    PT_FLAG_DIR=/etc/pt-relay PT_FENCE_DIR=/var/lib/pt-fence PT_RUNNER=127.0.0.1:8790 PT_FB_PORT=8791 PT_TOKEN_FILE=/etc/pt-relay/srv-token \
    /opt/pt-relay/caddy validate --config /opt/pt-relay/Caddyfile.new --adapter caddyfile >/dev/null 2>&1; then
  rm -rf "$CK" /opt/pt-relay/Caddyfile.new
  echo "❌ 새 전달 서버 설정이 맞지 않아 예전 설정을 그대로 둡니다 (10분 뒤 다시 돌려 주세요)"; exit 1
fi
rm -rf "$CK"
if cmp -s /opt/pt-relay/Caddyfile.new /opt/pt-relay/Caddyfile; then
  rm -f /opt/pt-relay/Caddyfile.new; echo "설정 그대로"
else
  cp /opt/pt-relay/Caddyfile /opt/pt-relay/Caddyfile.old 2>/dev/null || true  # 예전 설정은 .old 로 남김
  mv /opt/pt-relay/Caddyfile.new /opt/pt-relay/Caddyfile
  systemctl restart pt-relay
  # 🔁 v227 최종: 켜졌다고만 보지 않고 Caddy 가 진짜 답하는지 (예비 확인 8791 이 409) 45초까지 봄
  RUP=''
  for i in $(seq 1 15); do
    sleep 3
    if [ "$(curl -s -o /dev/null -w '%{http_code}' --max-time 2 http://127.0.0.1:8791/ 2>/dev/null || true)" = 409 ]; then RUP=1; break; fi
  done
  if [ -z "$RUP" ]; then
    echo "❌ 새 설정으로 전달 서버가 안 켜져서 예전 설정으로 되돌립니다"
    cp /opt/pt-relay/Caddyfile.old /opt/pt-relay/Caddyfile && systemctl restart pt-relay; exit 1
  fi
fi

# 7) 서버 프로그램 켜기 + 제어 API 가 답하는지 확인 (키가 없어도 켜짐 · 키 없으면 가상으로만 돎)
say "서버 프로그램 켜기 (1~2분)"
systemctl restart pt-srv
OK=''
for i in $(seq 1 40); do
  sleep 3
  if curl -fsS --max-time 5 -H "X-PT-Srv: $TOK" http://127.0.0.1:8790/status >/dev/null 2>&1; then OK=1; break; fi
done
if [ -z "$OK" ]; then
  echo "❌ 서버 프로그램이 안 켜져요. 최근 기록:"; journalctl -u pt-srv -n 15 --no-pager -o cat 2>/dev/null || true; exit 1
fi
if [ -s /etc/pt-srv/secrets.json ]; then START='켜짐'; else START='켜짐 · 키를 넣어야 실전 가능'; fi

# 8) 🔁 펜스 켜기 (서버 프로그램이 답한 뒤에만) · 켜지면 예전 앱(v226 까지)은 주문이 막힘
say "펜스 켜기 (두 곳에서 같은 계좌로 사지 않게)"
if [ ! -f /etc/pt-relay/fence-on ]; then
  echo "⚠ 폰 앱을 먼저 새로 고침(v227)하세요 — 예전 앱은 주문이 막혀요. 10초 기다립니다…"
  sleep 10
  : > /etc/pt-relay/fence-on
  chmod 644 /etc/pt-relay/fence-on
fi
echo "펜스 켜짐 (급할 때 끄기: 먼저 폰 근무와 서버 근무를 끄고 → sudo rm /etc/pt-relay/fence-on → 매매할 한 곳만 근무 켜기)"
echo "서버 프로그램을 끌 땐: 먼저 폰을 열어 매매를 넘겨받은 뒤(📱 폰 표시) sudo systemctl stop pt-srv"

IP=$(cat /var/lib/pt-relay/ip 2>/dev/null || echo '서버 IP')
cat <<EOF

✅ 24시간 매매 서버 설치 끝 ($START)

다음 할 일:
 1. sudo pt-keys            ← 빗썸 키 넣기 (화면에 안 보임)
 2. 라이트세일 고정 IP 가 붙어 있는지 확인 (지금 IP: $IP · 바뀌면 폰 ⚙ 서버 IP 와 빗썸 허용 IP 도 바꾸기)
 3. 빗썸 → API 관리 → 허용 IP 에 $IP 등록 (출금 권한은 끄기)
 4. 폰 앱 새로 고침 (v227 이상) → ⚙ ☁️ 서버 모드 '🔁 이어 매매 (추천)'
 5. 폰 화면이 켜져 있으면 폰이, 꺼지면 1분 뒤 서버가 이어서 매매해요

⚠ 라이트세일 스냅샷에는 키가 들어 있어요. 남에게 주지 마세요.

상태 보기: sudo pt-srv-status
끄기:     sudo systemctl stop pt-srv
EOF
