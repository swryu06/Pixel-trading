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
if [ "${RAM:-0}" -lt 1500 ] && [ "${SWAP:-0}" -eq 0 ] && [ ! -f /swapfile ]; then
  echo "스왑 1GB 만드는 중"
  fallocate -l 1G /swapfile 2>/dev/null || dd if=/dev/zero of=/swapfile bs=1M count=1024 status=none
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
if [ "${RAM:-0}" -lt 900 ]; then echo "⚠ 메모리가 작습니다. 1GB 이상 요금제를 권장합니다 (느리거나 꺼질 수 있음)."; fi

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
[ -f /etc/pt-srv/secrets.json ] && chown pt-srv:pt-srv /etc/pt-srv/secrets.json && chmod 600 /etc/pt-srv/secrets.json

# 4) 프로그램 받기
say "프로그램 받기"
for f in runner.mjs lib.mjs package.json; do
  curl -fsSL --retry 5 "$SRC/server/$f" -o "$DIR/$f.new" && mv "$DIR/$f.new" "$DIR/$f"
done
for f in pt-keys pt-srv-status; do
  curl -fsSL --retry 5 "$SRC/relay/$f" -o "/usr/local/bin/$f.new" && mv "/usr/local/bin/$f.new" "/usr/local/bin/$f"
  chmod 755 "/usr/local/bin/$f"
done

say "크롬 설치 (몇 분 걸림)"
cd "$DIR"
npm install --omit=dev --no-audit --no-fund
if [ "$PKG" = apt ]; then
  npx playwright install --with-deps chromium
else
  # Amazon Linux 등: 필요한 라이브러리 직접 설치 후 크롬만
  $PKG install -y nss atk at-spi2-atk cups-libs libdrm libxkbcommon libXcomposite libXdamage libXrandr libXfixes mesa-libgbm pango alsa-lib libXScrnSaver gtk3 2>/dev/null || true
  npx playwright install chromium
fi
chmod -R a+rX "$DIR"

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
RestartSec=10
MemoryMax=900M
TimeoutStopSec=20
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full
ProtectHome=true
[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable pt-srv.service >/dev/null 2>&1

# 6) 전달 서버 설정 새로 받기 (/srv 경로 추가)
say "전달 서버 설정 새로 받기"
cp /opt/pt-relay/Caddyfile /opt/pt-relay/Caddyfile.old 2>/dev/null || true  # 예전 설정은 .old 로 남김
curl -fsSL --retry 5 "$SRC/relay/Caddyfile" -o /opt/pt-relay/Caddyfile.new
mv /opt/pt-relay/Caddyfile.new /opt/pt-relay/Caddyfile
systemctl restart pt-relay

if [ -s /etc/pt-srv/secrets.json ]; then systemctl restart pt-srv; START='켜짐'; else START='키를 넣으면 켜짐'; fi

IP=$(cat /var/lib/pt-relay/ip 2>/dev/null || echo '서버 IP')
cat <<EOF

✅ 24시간 매매 서버 설치 끝 ($START)

다음 할 일:
 1. sudo pt-keys            ← 빗썸 키 넣기 (화면에 안 보임)
 2. 빗썸 → API 관리 → 허용 IP 에 $IP 등록 (출금 권한은 끄기)
    (라이트세일 고정 IP 를 붙여 두면 IP 가 안 바뀜)
 3. 폰 앱 ⚙ → ☁️ 서버 보기 켜기
 4. 폰에서는 실전 근무 끄기 (두 곳에서 동시에 사면 안 됨)

상태 보기: sudo pt-srv-status
끄기:     sudo systemctl stop pt-srv
EOF
