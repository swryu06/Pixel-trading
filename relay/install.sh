#!/bin/bash
# 픽셀 트레이딩 전달 서버 설치 스크립트 (AWS Lightsail / EC2, Ubuntu·Debian·Amazon Linux)
# 서버를 만들 때 "시작 스크립트(Launch script / User data)" 칸에 통째로 붙여 넣으면
# 처음 켜질 때 자동으로 설치됩니다. 빗썸 키는 이 서버에 저장하지 않습니다.
# Lightsail은 앞에 자기 줄을 붙여 sh(dash)로 돌리므로 bash 전용 문법을 쓰지 않습니다.
set -eu
RELAY_KEY='__RELAY_KEY__'
CADDY_VER=2.10.2
SRC='https://swryu06.github.io/Pixel-trading/relay'

case "$(uname -m)" in x86_64) ARCH=amd64 ;; aarch64|arm64) ARCH=arm64 ;; *) echo "지원하지 않는 CPU: $(uname -m)"; exit 1 ;; esac
mkdir -p /opt/pt-relay /var/lib/pt-relay /etc/pt-relay
curl -fsSL --retry 5 "https://github.com/caddyserver/caddy/releases/download/v${CADDY_VER}/caddy_${CADDY_VER}_linux_${ARCH}.tar.gz" | tar xz --no-same-owner -C /opt/pt-relay caddy
curl -fsSL --retry 5 "$SRC/Caddyfile" -o /opt/pt-relay/Caddyfile
id pt-relay >/dev/null 2>&1 || useradd --system --home-dir /var/lib/pt-relay --shell /sbin/nologin pt-relay
chown pt-relay /var/lib/pt-relay
printf '%s' "$RELAY_KEY" > /etc/pt-relay/key
chown root:pt-relay /etc/pt-relay/key && chmod 640 /etc/pt-relay/key

# 켤 때마다 지금 공인 IP로 주소(IP.sslip.io)를 정하고 HTTPS 인증서를 자동으로 받음
cat > /opt/pt-relay/start.sh <<'SH'
#!/bin/sh
set -e
IP=$(curl -fsS --retry 10 --retry-delay 3 https://checkip.amazonaws.com | tr -d '[:space:]')
echo "$IP" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$' || { echo "공인 IP를 못 읽음: '$IP'"; exit 1; }  # systemd가 10초 뒤 다시 시도
echo "$IP" > /var/lib/pt-relay/ip
export SITE="$(echo "$IP" | tr . -).sslip.io"
export RELAY_KEY="$(cat /etc/pt-relay/key)"
export APP_ORIGIN=https://swryu06.github.io UPSTREAM=https://api.bithumb.com
export XDG_DATA_HOME=/var/lib/pt-relay XDG_CONFIG_HOME=/var/lib/pt-relay HOME=/var/lib/pt-relay
exec /opt/pt-relay/caddy run --config /opt/pt-relay/Caddyfile
SH
# 고정 IP를 나중에 붙여도 2분 안에 새 IP로 다시 시작
cat > /opt/pt-relay/ipwatch.sh <<'SH'
#!/bin/sh
NOW=$(curl -fsS https://checkip.amazonaws.com | tr -d '[:space:]') || exit 0
[ -n "$NOW" ] && [ "$NOW" != "$(cat /var/lib/pt-relay/ip 2>/dev/null)" ] && systemctl restart pt-relay
exit 0
SH
chmod 755 /opt/pt-relay/start.sh /opt/pt-relay/ipwatch.sh /opt/pt-relay/caddy

cat > /etc/systemd/system/pt-relay.service <<'UNIT'
[Unit]
Description=Pixel Trading relay (phone app -> Bithumb)
After=network-online.target
Wants=network-online.target
[Service]
User=pt-relay
AmbientCapabilities=CAP_NET_BIND_SERVICE
ExecStart=/opt/pt-relay/start.sh
Restart=always
RestartSec=10
TimeoutStopSec=10
[Install]
WantedBy=multi-user.target
UNIT
cat > /etc/systemd/system/pt-relay-ip.service <<'UNIT'
[Unit]
Description=Restart relay when public IP changes
[Service]
Type=oneshot
ExecStart=/opt/pt-relay/ipwatch.sh
UNIT
cat > /etc/systemd/system/pt-relay-ip.timer <<'UNIT'
[Unit]
Description=Check public IP every 2 minutes
[Timer]
OnBootSec=2min
OnUnitActiveSec=2min
[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
systemctl enable --now pt-relay.service pt-relay-ip.timer
echo "pixel-trading relay installed"
# 🔧 리허설 5회차 upgrade: 이미 돌던 전달 서버는 'enable --now' 로 다시 켜지지 않아 바꾼 비밀번호가 다음 다시 시작부터 먹음 · 서버 모드 앱의 사본도 그대로
#  → 서버 모드가 깔려 있으면 할 일을 알려 줌 (sudo pt-keys 가 사본을 맞춤 · 그다음 전달 서버 다시 켜기)
if [ -s /etc/pt-srv/secrets.json ]; then
  echo "⚠ ☁️ 서버 모드가 깔려 있어요 → 전달 서버 비밀번호를 바꿨다면 지금: sudo pt-keys (Enter 만 5번) → sudo systemctl restart pt-relay (안 하면 서버 주문·손절이 막히거나 폰이 403)"
fi
