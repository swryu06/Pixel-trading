#!/bin/bash
# 🐍 파이썬봇 설치 (모의 · 기록 · 제안 · 텔레그램 보고 — 주문 없음):
#   curl -fsSL https://swryu06.github.io/Pixel-trading/relay/krbot-install.sh | sudo bash
# 실전 매매 서버(pt-srv)는 건드리지 않음: 멈추거나 다시 켜지 않음 · 따로 된 사용자(krbot) · 메모리 200MB 까지 · 모자라면 이쪽이 먼저 꺼짐
# 다시 돌리면 새 파일로 바뀜 (기록은 그대로) · 지우기: ... | sudo bash -s remove
{
set -eu
SRC=${KRBOT_SRC:-https://swryu06.github.io/Pixel-trading}
DIR=/opt/krbot; DATA=/var/lib/krbot; PUB=/var/lib/krbot-pub; UD=/etc/systemd/system
[ "$(id -u)" = 0 ] || { echo "sudo 로 돌려 주세요: curl -fsSL $SRC/relay/krbot-install.sh | sudo bash"; exit 1; }
if [ "${1:-}" = remove ]; then
  systemctl disable --now krbot-day.timer krbot-tick.timer >/dev/null 2>&1 || true
  systemctl stop krbot-day.service krbot-tick.service >/dev/null 2>&1 || true
  rm -f $UD/krbot-day.service $UD/krbot-day.timer $UD/krbot-tick.service $UD/krbot-tick.timer /usr/local/bin/krbot-status
  systemctl daemon-reload; rm -rf "$DIR" "$DIR.old" "$PUB"
  echo "✅ 파이썬봇을 지웠어요 (기록은 $DATA 에 남김 · 실전 서버는 그대로)"; exit 0
fi
python3 -c 'import sys, sqlite3, zoneinfo; assert sys.version_info >= (3, 9); zoneinfo.ZoneInfo("Asia/Seoul"); zoneinfo.ZoneInfo("America/New_York")' 2>/dev/null || { echo "❌ 파이썬 3.9 이상과 시간대 자료가 필요해요 → 바꾸지 않았어요 (이 글을 보내 주세요: $(python3 -V 2>&1 | head -n 1))"; exit 1; }
FREE=$(df -Pm /opt | awk 'NR==2{print $4}'); [ "${FREE:-0}" -ge 200 ] || { echo "❌ 디스크 빈자리가 200MB 보다 적어요 → 바꾸지 않았어요"; exit 1; }
T=$(mktemp -d /opt/.krbot-new.XXXXXX); trap 'rm -rf "$T"' EXIT
V=$(date +%s)
get() { curl -fsSL --retry 5 --max-time 60 "$SRC/$1?v=$V" -o "$2"; }
get relay/krbot-files.txt "$T/files.txt" || { echo "❌ 파일 목록을 못 받았어요 → 바꾸지 않았어요 · 1분 뒤 다시"; exit 1; }
N=0
while read -r H F; do
  [ -n "$F" ] || continue
  case "$F" in /*|*..*|*[!A-Za-z0-9_./-]*) echo "❌ 파일 이름이 이상해요 → 멈춤"; exit 1 ;; esac
  mkdir -p "$T/app/$(dirname "$F")"
  : > "$T/app/$F"; get "krbot/$F" "$T/app/$F" || { echo "❌ $F 를 못 받았어요 → 바꾸지 않았어요 · 1분 뒤 다시"; exit 1; }
  [ "$(sha256sum "$T/app/$F" | cut -d' ' -f1)" = "$H" ] || { echo "❌ $F 가 목록과 달라요 (새 버전이 올라오는 중) → 바꾸지 않았어요 · 3분 뒤 다시"; exit 1; }
  N=$((N + 1))
done < "$T/files.txt"
[ "$N" -ge 10 ] || { echo "❌ 받은 파일이 모자라요 ($N) → 바꾸지 않았어요"; exit 1; }
python3 -m compileall -q "$T/app" >/dev/null || { echo "❌ 받은 파일이 이 서버 파이썬에서 안 열려요 → 바꾸지 않았어요"; exit 1; }
id krbot >/dev/null 2>&1 || useradd --system --home-dir "$DATA" --shell /usr/sbin/nologin krbot
mkdir -p "$DATA"; chown krbot:krbot "$DATA"; chmod 700 "$DATA"
mkdir -p "$PUB"; chown krbot:krbot "$PUB"; chmod 755 "$PUB" # 앱이 읽는 상태 쪽지 (개수·시각만)
chown -R root:root "$T/app"; chmod -R u=rwX,go=rX "$T/app"
systemctl stop krbot-day.service krbot-tick.service >/dev/null 2>&1 || true
rm -rf "$DIR.old"; if [ -d "$DIR" ]; then mv "$DIR" "$DIR.old"; fi; mv "$T/app" "$DIR"; rm -rf "$DIR.old"

unit() { # 이름 · 설명 · 종류 · 실행 · 더
cat > "$UD/$1.service" <<UNIT
[Unit]
Description=$2
After=network-online.target
Wants=network-online.target
[Service]
Type=$3
User=krbot
WorkingDirectory=$DIR
Environment=PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 KRBOT_TG_FILE=/run/$1/tg.json
RuntimeDirectory=$1
RuntimeDirectoryMode=0700
# root 로 잠깐: 정한 칸만 골라 옮김 (빗썸·토스·Claude 키는 안 옮김) · 실패해도 봇은 돎
ExecStartPre=-+/usr/bin/python3 -I $DIR/analyzer/app_import.py feed /run/$1 krbot
ExecStart=$4
$5
Nice=10
CPUWeight=20
MemoryMax=200M
OOMScoreAdjust=900
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
ProtectKernelTunables=yes
ProtectControlGroups=yes
RestrictSUIDSGID=yes
ReadWritePaths=$DATA $PUB
InaccessiblePaths=-/etc/pt-srv -/var/lib/pt-srv -/var/lib/pt-fence
UNIT
}
unit krbot-day "Pixel Trading krbot (KR paper bot, no orders)" simple "/usr/bin/python3 -m bots.kr_bot --db $DATA/trades.db" "Restart=on-failure
RestartSec=60"
unit krbot-tick "Pixel Trading krbot jobs (records, proposals, telegram)" oneshot "/usr/bin/python3 -m analyzer.jobs --data $DATA --in /run/krbot-tick --pub $PUB" "TimeoutStartSec=240"
# 평일 08:40 에 켬 · 중간에 서버가 다시 켜지면 10분 안에 이어서 (이미 돌면 아무 일 없음 · 마감·휴장이면 바로 끝남)
cat > $UD/krbot-day.timer <<UNIT
[Unit]
Description=Pixel Trading krbot weekdays 08:40 KST
[Timer]
OnCalendar=Mon..Fri 08:40 Asia/Seoul
OnCalendar=Mon..Fri 09..14:03/10 Asia/Seoul
OnCalendar=Mon..Fri 15:03,13,23 Asia/Seoul
AccuracySec=10s
[Install]
WantedBy=timers.target
UNIT
cat > $UD/krbot-tick.timer <<UNIT
[Unit]
Description=Pixel Trading krbot jobs every 5 minutes
[Timer]
OnCalendar=*:0/5
AccuracySec=10s
[Install]
WantedBy=timers.target
UNIT
get relay/krbot-status "$T/st" && head -n 1 "$T/st" | grep -q '^#!/bin/sh' && install -m 755 "$T/st" /usr/local/bin/krbot-status || echo "⚠ 상태 명령을 못 받았어요 (봇은 돎)"
systemctl daemon-reload
systemctl enable --now krbot-day.timer krbot-tick.timer >/dev/null 2>&1 || { echo "❌ 자동 켜기를 못 했어요 → sudo journalctl -u krbot-tick -n 20"; exit 1; }
if systemctl start krbot-tick.service; then echo "✅ 파이썬봇 설치 끝 (모의·기록·제안·보고 · 진짜 주문 없음)"; else echo "⚠ 깔렸지만 첫 실행에 문제가 있어요 → 아래 상태를 보내 주세요"; fi
/usr/local/bin/krbot-status 2>/dev/null || true
exit 0
}
