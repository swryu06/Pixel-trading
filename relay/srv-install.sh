#!/bin/sh
# ☁️ 픽셀 트레이딩 24시간 매매 서버 설치 (이미 전달 서버가 깔린 라이트세일 서버에서)
#   curl -fsSL https://swryu06.github.io/Pixel-trading/relay/srv-install.sh | sudo bash
# 화면 없는 크롬으로 앱을 24시간 켜 둡니다. 빗썸 키는 설치 뒤 'sudo pt-keys' 로 따로 넣습니다.
# sh(dash)·bash 둘 다 돌아가게 bash 전용 문법을 쓰지 않습니다. 여러 번 돌려도 됩니다.
# 🔧 v228 리허설 3: 전체를 { } 한 묶음으로 → 'curl | bash' 받는 중에 연결이 끊겨 뒷부분이 잘려도 셸이 끝까지 읽기 전에는 한 줄도 안 돌림
#  (잘린 채로 돌면 서비스 파일이 반만 써져(Restart·보안 설정 없음) 다음 재부팅부터 꺼지면 다시 안 켜지고, 화면은 ✅·❌ 없이 멈췄음)
{
set -eu
SRC="${PT_SRC:-https://swryu06.github.io/Pixel-trading}"
DIR=/opt/pt-srv
export PLAYWRIGHT_BROWSERS_PATH="$DIR/browsers"
# 🔁 v227 반복 검사 5: 준비 폴더(.next)에서 크롬을 받을 때 Playwright 가 '안 쓰는 크롬'을 지우지 않게
#  (지금 도는 서버 프로그램(/opt/pt-srv)의 크롬을 지우면 실패·되돌리기 뒤에도 크롬이 없어 다시 켤 때 안 켜짐) · 다 바꾼 뒤에만 정리
export PLAYWRIGHT_SKIP_BROWSER_GC=1

say() { printf '\n== %s\n' "$1"; }
[ "$(id -u)" = 0 ] || { echo "sudo 로 돌려 주세요: curl -fsSL $SRC/relay/srv-install.sh | sudo bash"; exit 1; }
[ -d /opt/pt-relay ] || { echo "전달 서버(pt-relay)가 없습니다. 먼저 앱 ⚙ 의 전달 서버 설치 스크립트로 서버를 만드세요."; exit 1; }

# 🔁 v227 반복 검사 5: SSH 가 끊겨도(브라우저 SSH 를 두고 폰 앱으로 감) 설치는 끝까지 (다시 켜기·확인·되돌리기가 중간에 끊기지 않게)
#  끊김 신호(HUP)는 무시 · 글은 기록 파일에만 쓰고 화면에는 따라 보여 줌 (화면이 사라져도 스크립트는 안 멈춤)
#  결과 보기: sudo tail -n 40 /var/log/pt-srv-install.log
INSTLOG=/var/log/pt-srv-install.log
# 🔁 v227 반복 검사 6: 설치는 한 번에 하나만 (SSH 가 끊겨 뒤에서 도는 설치가 있는데 다시 붙여 넣으면 두 설치가 서로 파일을 지워 서버 프로그램이 다음에 안 켜짐)
#  기록 파일을 비우기 전에 잠금 · 잠금은 이 스크립트가 끝나면 저절로 풀림 (flock 이 없으면 폴더로)
INSTLOCK=/var/log/pt-srv-install.lock
if [ -z "${PT_INST_LOCKED:-}" ]; then
  if command -v flock >/dev/null 2>&1; then
    exec 9>"$INSTLOCK"
    flock -n 9 || { echo "❌ 이미 설치가 돌고 있어요 (SSH 가 끊겨도 설치는 계속돼요) · 결과 보기: sudo tail -n 40 $INSTLOG"; exit 1; }
  else
    if ! mkdir "$INSTLOCK.d" 2>/dev/null; then
      LP=$(cat "$INSTLOCK.d/pid" 2>/dev/null || echo '')
      if [ -n "$LP" ] && kill -0 "$LP" 2>/dev/null; then echo "❌ 이미 설치가 돌고 있어요 (SSH 가 끊겨도 설치는 계속돼요) · 결과 보기: sudo tail -n 40 $INSTLOG"; exit 1; fi
      rm -rf "$INSTLOCK.d"; mkdir "$INSTLOCK.d" || { echo "❌ 설치 잠금을 못 만들었어요 · 다시 돌려 주세요"; exit 1; }
    fi
    echo $$ > "$INSTLOCK.d/pid"; PT_LOCKD="$INSTLOCK.d"
  fi
  export PT_INST_LOCKED=1
fi
if [ -z "${PT_INST_BG:-}" ]; then
  export PT_INST_BG=1
  trap '' HUP PIPE
  umask 077; : > "$INSTLOG"; umask 022
  if tail --help 2>&1 | grep -q -- --pid; then tail -n +1 -f --pid=$$ "$INSTLOG" 2>/dev/null 9>&- & else tail -n +1 -f "$INSTLOG" 2>/dev/null 9>&- & fi
  TAILP=$!
  exec >>"$INSTLOG" 2>&1  # 표준 입력은 그대로 (curl | bash 는 스크립트를 입력으로 읽음)
fi
# 끝날 때: 🔧 v228 4회차 다시 켜기 전에 멈춘 새 매수를 되돌림 (다시 켜지 못하고 멈춘 경우) → 화면 따라 보기 끝 → 잠금 풀기
pt_exit() {
  if command -v srv_unhold >/dev/null 2>&1; then srv_unhold || true; fi
  if [ -n "${TAILP:-}" ]; then sleep 2; kill "$TAILP" 2>/dev/null || true; fi
  [ -n "${PT_APTCONF:-}" ] && rm -f "$PT_APTCONF"
  [ -n "${PT_LOCKD:-}" ] && rm -rf "$PT_LOCKD"; true
}
trap 'pt_exit' EXIT
echo "ℹ SSH 가 끊겨도 설치는 계속돼요 · 다시 접속해 결과 보기: sudo tail -n 40 $INSTLOG"
# 🔁 v227 반복 검사 7: node 는 켜질 때 무시된 끊김 신호(HUP)를 다시 받게 되돌림 → npm·크롬 받기·크롬 시험·매매 주인 보기 같은 node 단계는
#  새 세션(setsid -w)에서 돌려 SSH 가 끊겨도 안 죽게 (setsid 가 없거나 -w 를 모르면 그대로)
if command -v setsid >/dev/null 2>&1 && setsid --help 2>&1 | grep -q -- '--wait'; then nh() { setsid -w "$@"; }; else nh() { "$@"; }; fi
# 🔧 v228 설치 리허설: apt 가 잠겨 있으면(처음 켠 우분투의 자동 업데이트) 바로 영어 오류로 멈추지 않고 10분까지 기다림
#  APT_CONFIG 로 이 설치 안의 apt-get 에만 (playwright --with-deps 가 부르는 apt-get 도) · 시스템 설정은 안 바꿈
if command -v apt-get >/dev/null 2>&1; then
  PT_APTCONF=$(mktemp); printf 'DPkg::Lock::Timeout "600";\n' > "$PT_APTCONF"; export APT_CONFIG="$PT_APTCONF"
fi
apt_fail() { echo "❌ 우분투 패키지 설치(apt-get $1)가 안 됐어요 → 우분투 자동 업데이트 중이거나 인터넷 문제일 수 있어요 · 5~10분 뒤 다시 돌려 주세요 (계속 안 되면 이 화면을 캡처해 보여 주세요)"; exit 1; }
apt_run() { apt-get -o DPkg::Lock::Timeout=600 "$@" || apt_fail "$1"; }
# 강제로 끊긴 설치(재부팅·메모리 부족) 뒤 남은 'dpkg was interrupted' 를 먼저 끝냄 · 잠겨 있으면 10분까지 기다림
apt_fix() {
  command -v dpkg >/dev/null 2>&1 || return 0
  AF=0
  while ! dpkg --configure -a >/dev/null 2>"$INSTLOG.dpkg"; do
    if grep -qi lock "$INSTLOG.dpkg" && [ "$AF" -lt 60 ]; then
      [ "$AF" = 0 ] && echo "⏳ 우분투 자동 업데이트가 끝나길 기다려요 (10분까지)"
      AF=$((AF + 1)); sleep 10
    else
      echo "⚠ 끊겼던 우분투 패키지 설치를 마저 끝내지 못했어요 (계속 진행 · 아래에서 멈추면 이 화면을 캡처)"; break
    fi
  done
  rm -f "$INSTLOG.dpkg"
}
VER=srv-5.1  # runner.mjs · lib.mjs · mode.mjs · stream.mjs · mirror.mjs · synccore.mjs · package.json 의 pt-srv-ver 와 같아야 함
FDIR=/var/lib/pt-fence

# ☁️ v228: 서버 모드가 켜져 있고(비트 파일) 서버에 보유·주문이 있으면 멈춤 (다시 깔면 서버 프로그램을 다시 켜서 1~2분 손절 공백)
#  서버 모드 꺼짐 = 폰이 매매 주인 → 그대로 다시 깔아도 됨 · 꼭 필요하면 PT_FORCE=1
#  예전 설치도 봄: v227 (/etc/pt-relay/fence-on + lease.json 주인 server) · v226 (서버 앱이 실전 근무·보유)
#  보유를 알 수 없으면(답이 늦음·앱 준비 중) 켜진 비트만으로 멈춤 · 서버 프로그램이 아예 안 돌면(연결 안 됨) 진행 (어차피 아무도 손절을 안 봄 · 다시 켜야 봄)
#  🔧 리허설: 비트가 꺼져 있고 서버 프로그램(srv-5.x)이 '서버 모드 꺼짐' 이라고 답하면 앱이 준비 중이어도 진행 (서버는 매매 안 함 · 앱이 안 열리는 문제를 다시 깔기로 고칠 수 있게)
srv_busy() {  # 0 = 지금 다시 켜면 손절이 빔 (BUSY = on · legacy · v226 · unknown)
  BUSY=''; NH=''; command -v nh >/dev/null 2>&1 && NH=nh
  [ "${PT_FORCE:-}" != 1 ] && command -v node >/dev/null 2>&1 || return 1
  ON=0; [ -f "$FDIR/mode-on" ] && ON=1
  LG=0; [ -f /etc/pt-relay/fence-on ] && LG=1
  TOK0=$(cat /etc/pt-srv/srv-token 2>/dev/null || true)
  RC0=0; J0=$(printf 'X-PT-Srv: %s\n' "$TOK0" | curl -fsS --max-time 10 -H @- http://127.0.0.1:8790/status 2>/dev/null) || RC0=$?
  # 판단 (install.test.mjs 가 이 node 부분을 떼서 표대로 돌려 봄) · node 가 죽으면 모름 = 멈춤
  BUSY=$(printf '%s' "$J0" | PT_ON="$ON" PT_LG="$LG" PT_RC="$RC0" PT_LEASE=/var/lib/pt-srv/lease.json $NH node -e 'let s = ""; process.stdin.on("data", d => s += d).on("end", () => { let j = null; try { j = JSON.parse(s); } catch {} let l = null; try { l = JSON.parse(require("fs").readFileSync(process.env.PT_LEASE, "utf8")); } catch {} const on = process.env.PT_ON === "1", lg = process.env.PT_LG === "1", rc = +process.env.PT_RC || 0; const ok = !!(j && j.ok === true); const pos = ok && Array.isArray(j.positions) && j.positions.length > 0; const busy = ok && (pos || (Number.isInteger(j.intents) && j.intents > 0)); const iu = ok && !Number.isInteger(j.intents); const odd = (!j && rc !== 0 && rc !== 7) || (j && !ok); let o = ""; if (on) { if (busy || odd || iu) o = "on"; } else if (lg) { if (l && l.holder === "server" && (busy || odd)) o = "legacy"; } else if (ok) { if (j.running && (j.tradeMode || j.mode) === "live" && pos) o = "v226"; } else if (odd && !(j && /^srv-/.test(String(j.v || "")) && j.mode && j.mode.on === false)) o = "unknown"; process.stdout.write(o); });' 2>/dev/null) || BUSY=unknown
  [ -n "$BUSY" ]
}
srv_guard() {  # $1 = 기다릴 초 (5초마다 다시 봄 · 그사이 보유가 0 이 되면 진행)
  W0=${1:-0}; T0=0
  while srv_busy; do
    if [ "$T0" -ge "$W0" ]; then
      if [ "$BUSY" = v226 ]; then
        echo "❌ 예전(v226) 서버가 실전 매매 중이에요 (근무·보유 있음) → 지금 다시 깔면 서버가 다시 켜지는 1~2분 동안 아무도 손절을 안 내요."
        echo "   서버 카드에서 보유를 팔고 서버 근무를 끈 뒤 다시 돌려 주세요."
      elif [ "$BUSY" = unknown ]; then
        echo "❌ 서버 앱이 답이 늦어 보유를 확인하지 못했어요 → 손절이 빌 수 있어 서버 프로그램을 다시 켜지 않았어요."
        echo "   잠시 뒤 다시: curl -fsSL $SRC/relay/srv-install.sh | sudo bash  · 결과는: sudo tail -n 40 /var/log/pt-srv-install.log"
      else
        echo "❌ ☁️ 서버 모드가 켜져 있고 서버가 보유를 갖고 있어요 → 지금 다시 깔면 서버 프로그램이 다시 켜지는 1~2분 동안 손절이 안 나가요."
        echo "   보유가 0 이 될 때까지 기다렸다가 다시 돌리세요 (빨리 하려면 폰에서 '새 매수 멈춤' 을 누르고 기다림 · 서버 모드는 켜진 채로 깔아도 돼요)"
        echo "   (폰 ☁️ 서버 모드 끄기 = 보유 전부 매도 · 서버 모드를 아예 그만둘 때만)"
      fi
      echo "   조용한 시간에 1~2분 손절 공백을 감수하고: curl -fsSL $SRC/relay/srv-install.sh | sudo PT_FORCE=1 bash"
      exit 1
    fi
    [ "$T0" = 0 ] && echo "⏳ 서버가 보유를 갖고 매매 중이에요 · 보유가 0 이 되면 이어서 깔아요 (${W0}초까지 기다려요)"
    [ "$BUSY" = v226 ] && T0=$W0 && continue
    sleep 5; T0=$((T0 + 5))
  done
}
# 🔧 v228 4회차: 다시 켜기 바로 앞: 보유 0 확인 → 새 매수 멈춤(hold · 주문이 끝나길 30초까지) → 다시 확인 → 다시 켜기 (pt-srv-stop 과 같게)
#  (확인과 다시 켜기 사이에 산 코인이 손절 감시 없이 1~2분 남지 않게) · 멈춤은 저장되지 않음 → 다시 켜진 서버 프로그램은 원래대로
#  다시 켜지 못하고 멈추면(확인 실패·바꾸기 실패) pt_exit 가 되돌림 · 서버 프로그램이 안 돌면(연결 안 됨) 아무도 안 사니 그대로
HELD=''
srv_hold() {  # $1 = true|false → HJ (서버 답) · HRC (curl 결과 · 7 = 서버 프로그램 안 돎)
  TOKH=$(cat /etc/pt-srv/srv-token 2>/dev/null || true)
  HRC=0; HJ=$(printf 'X-PT-Srv: %s\n' "$TOKH" | curl -fsS --max-time 45 -H @- -H 'content-type: application/json' --data-raw "{\"cmd\":\"hold\",\"arg\":{\"on\":$1}}" http://127.0.0.1:8790/cmd 2>/dev/null) || HRC=$?
}
srv_unhold() { if [ -n "${HELD:-}" ]; then HELD=''; srv_hold false || true; echo "☁️ 멈췄던 새 매수를 되돌렸어요"; fi; }
srv_hold_guard() {  # $1 = 기다릴 초 · 서버 모드 켜짐일 때만 새 매수를 멈춤
  srv_guard "$1"
  [ "${PT_FORCE:-}" = 1 ] && return 0
  [ -f "$FDIR/mode-on" ] || return 0
  [ -n "$HELD" ] && return 0
  srv_hold true
  [ "$HRC" = 7 ] && return 0
  HELD=1
  HOK=$(printf '%s' "$HJ" | node -e 'let s = ""; process.stdin.on("data", d => s += d).on("end", () => { let o = null; try { o = JSON.parse(s); } catch {} process.stdout.write(o && o.ok === true && o.idle !== false ? "1" : "0"); });' 2>/dev/null || echo 0)
  if [ "$HOK" != 1 ]; then
    srv_unhold
    echo "❌ ☁️ 서버의 새 매수를 멈추지 못했거나 주문이 아직 안 끝났어요 → 서버 프로그램을 다시 켜지 않았어요 (손절 공백 방지 · 새 매수는 되돌림)"
    echo "   잠시 뒤 다시: curl -fsSL $SRC/relay/srv-install.sh | sudo bash  · 결과는: sudo tail -n 40 /var/log/pt-srv-install.log"
    exit 1
  fi
  echo "☁️ 다시 켜기 전 새 매수 멈춤 (손절·매도는 계속 · 다시 켜지면 원래대로)"
  srv_guard "$1"  # 멈추기 직전에 산 코인이 있으면 여기서 기다리거나 멈춤
}
srv_guard "${PT_WAIT:-0}"

echo "ℹ 설치 중 전달 서버가 몇 초 다시 켜질 수 있어요 (폰 주문은 다시 시도됨)."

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

# 0) 공인 IP: 고정 IP 를 방금 붙였으면 전달 서버를 새 IP 로 먼저 다시 켬 (2분 기다리지 않게)
say "서버 IP 확인"
OLDIP=$(cat /var/lib/pt-relay/ip 2>/dev/null || true)
NOWIP=$(curl -fsS --max-time 10 --retry 3 https://checkip.amazonaws.com 2>/dev/null | tr -d '[:space:]' || true)
IPCHANGED=''
if echo "$NOWIP" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$' && [ "$NOWIP" != "$OLDIP" ]; then
  echo "IP 바뀜: ${OLDIP:-없음} → $NOWIP · 전달 서버를 새 IP 로 다시 켭니다"
  systemctl restart pt-relay
  for i in $(seq 1 30); do [ "$(cat /var/lib/pt-relay/ip 2>/dev/null)" = "$NOWIP" ] && break; sleep 1; done
  IPCHANGED=1
fi
echo "서버 IP: $(cat /var/lib/pt-relay/ip 2>/dev/null || echo '모름')"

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
# 앱 메모리 한도: 메모리의 50% 부터 느리게 · 70% 에서 끊김 (적어도 700MB · 850MB = 1GB 서버) · 4GB 서버면 약 1.9GB · 2.7GB
#  RAM 한도는 실제 메모리만 (스왑은 MemorySwapMax 로 따로) · 1GB 서버에서도 전달 서버(Caddy)가 쓸 몫을 남김
MEMHIGH=$((${RAM:-0} * 50 / 100)); [ "$MEMHIGH" -ge 700 ] || MEMHIGH=700
MEMMAX=$((${RAM:-0} * 70 / 100)); [ "$MEMMAX" -ge 850 ] || MEMMAX=850
echo "앱 메모리 한도: ${MEMHIGH}MB 부터 느리게 · ${MEMMAX}MB 에서 끊김"

# 🔁 v227 반복 검사 6: 우분투 needrestart 가 라이브러리 업데이트(이 설치의 Node·--with-deps · 매일 자동 업데이트) 뒤 pt-srv 를 몰래 다시 켜지 않게
#  (서버가 매매 주인일 때 다시 켜지면 그동안 손절이 안 나감 · 다시 켜기는 대표님이 폰으로 넘겨받은 뒤 직접) · 🔧 리허설: Node 단계 앞으로 (첫 apt 부터)
if [ "$PKG" = apt ] && { [ -d /etc/needrestart ] || command -v needrestart >/dev/null 2>&1; }; then
  mkdir -p /etc/needrestart/conf.d
  printf '%s\n' '# 픽셀 트레이딩: 서버가 매매 주인일 때 손절이 비지 않게 자동으로 다시 켜지 않음' '$nrconf{override_rc}{qr(^pt-srv\.service$)} = 0;' '$nrconf{override_rc}{qr(^pt-relay\.service$)} = 0;' > /etc/needrestart/conf.d/pt.conf
fi

# 2) Node 20 이상 + npm (새로 깔 때는 Node 22 · NodeSource)
#  🔧 v228 설치 리허설: 'curl | bash' 는 curl 이 실패해도 0 → 우분투의 옛 nodejs(12·18, npm 없음)가 몰래 깔리고 엉뚱한 'npm ci 못 받음' 으로 멈췄음
#   → 설치 스크립트를 파일로 받아 확인 · NodeSource 저장소가 생겼을 때만 nodejs 설치 · 끝나면 주 버전 20 이상과 npm 을 확인 · 아니면 한국어로 멈춤
NODE_SETUP=22
node_fail() { echo "❌ Node 설치 실패 ($1) → 10분 뒤 다시 돌려 주세요 · 계속 안 되면 이 화면을 캡처해 보여 주세요"; exit 1; }
node_major() { if command -v node >/dev/null 2>&1; then node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0; else echo 0; fi; }
say "Node 설치 확인"
NODE_MAJOR=$(node_major)
if [ "$NODE_MAJOR" -lt 20 ] || ! command -v npm >/dev/null 2>&1; then
  NSF=$(mktemp)
  case "$PKG" in
    apt)
      apt_fix
      apt_run update -y
      apt_run install -y ca-certificates curl gnupg
      curl -fsSL --retry 3 "https://deb.nodesource.com/setup_${NODE_SETUP}.x" -o "$NSF" || { rm -f "$NSF"; node_fail "NodeSource 에 연결이 안 돼요"; }
      bash "$NSF" || { rm -f "$NSF"; node_fail "NodeSource 설정 스크립트가 실패했어요"; }
      rm -f "$NSF"
      grep -rqs 'deb.nodesource.com' "${PT_APT_SRC:-/etc/apt/sources.list.d}" || node_fail "NodeSource 저장소가 안 생겼어요"
      # 우분투의 옛 nodejs (12·18) 와 그 라이브러리를 먼저 지움 (NodeSource nodejs 와 파일이 겹쳐 dpkg 오류가 나지 않게)
      OLDN=$(dpkg-query -W -f='${Package} ${Status}\n' nodejs nodejs-doc libnode-dev 'libnode[0-9]*' 2>/dev/null | awk '/ installed$/{print $1}' | tr '\n' ' ')
      if [ -n "$OLDN" ] && [ "$NODE_MAJOR" -lt 20 ]; then echo "옛 Node 지움: $OLDN"; apt_run remove -y $OLDN; fi
      apt_run install -y nodejs ;;
    dnf|yum)
      curl -fsSL --retry 3 "https://rpm.nodesource.com/setup_${NODE_SETUP}.x" -o "$NSF" || { rm -f "$NSF"; node_fail "NodeSource 에 연결이 안 돼요"; }
      bash "$NSF" || { rm -f "$NSF"; node_fail "NodeSource 설정 스크립트가 실패했어요"; }
      rm -f "$NSF"
      $PKG install -y nodejs || node_fail "nodejs 패키지를 못 깔았어요" ;;
    *) rm -f "$NSF"; echo "패키지 관리자를 못 찾음. Node 20 이상을 직접 설치한 뒤 다시 돌려 주세요."; exit 1 ;;
  esac
  hash -r 2>/dev/null || true
  NODE_MAJOR=$(node_major)
  [ "$NODE_MAJOR" -ge 20 ] || node_fail "깔린 Node 가 $(node -v 2>/dev/null || echo 없음) 이에요 (20 이상 필요)"
  command -v npm >/dev/null 2>&1 || node_fail "npm 이 없어요"
fi
NODE=$(command -v node)
echo "Node $($NODE -v) · npm $(npm -v 2>/dev/null || echo '?')"

# 3) 사용자 · 폴더 (키 폴더·앱 저장소는 pt-srv 만 읽음)
say "폴더 만들기"
id pt-srv >/dev/null 2>&1 || useradd --system --home-dir /var/lib/pt-srv --shell /sbin/nologin pt-srv
mkdir -p "$DIR" /var/lib/pt-srv /etc/pt-srv
chown pt-srv:pt-srv /var/lib/pt-srv && chmod 700 /var/lib/pt-srv
chown root:pt-srv /etc/pt-srv && chmod 750 /etc/pt-srv
# ☁️ 서버 모드 비트 폴더: runner(pt-srv)가 쓰고 전달 서버(Caddy, pt-relay)는 읽기만 (mode-on 이 있으면 서버가 매매)
#  🔧 v228 설치 리허설: setgid(2750) → runner 가 새로 쓰는 mode-on 도 pt-relay 무리 (없으면 pt-srv 무리 640 이라 Caddy 가 못 읽어
#   비트가 '꺼짐'으로 보임 → 폰 매수는 통과 · 서버 주문·손절 매도는 409)
mkdir -p "$FDIR"
chown pt-srv:pt-relay "$FDIR" && chmod 2750 "$FDIR"
if [ -f "$FDIR/mode-on" ]; then chown pt-srv:pt-relay "$FDIR/mode-on" && chmod 640 "$FDIR/mode-on"; fi
# 🔁 Caddy 예비 기록 폴더: 전달 서버(Caddy, pt-relay)가 쓰고 runner(pt-srv)는 읽기만 (새 파일도 pt-srv 무리 · 2750)
mkdir -p /var/lib/pt-relay/fence-log
chmod a+x /var/lib/pt-relay
chown -R pt-relay:pt-srv /var/lib/pt-relay/fence-log && chmod 2750 /var/lib/pt-relay/fence-log
find /var/lib/pt-relay/fence-log -type f -exec chmod 640 {} + 2>/dev/null || true
[ -f /etc/pt-srv/secrets.json ] && chown pt-srv:pt-srv /etc/pt-srv/secrets.json && chmod 600 /etc/pt-srv/secrets.json

# 4) 프로그램 받기 (한 묶음으로: 세 파일의 버전이 다르면 Pages 가 아직 바뀌는 중 → 멈춤)
say "프로그램 받기"
TMPD=$(mktemp -d)
for f in runner.mjs lib.mjs mode.mjs stream.mjs mirror.mjs synccore.mjs package.json package-lock.json; do
  # 🔧 리허설 3: 못 받으면 영어 'curl: (22)' 만 남기고 끝났음 (set -e) → 한국어 안내 · 임시 폴더 지움
  curl -fsSL --retry 5 "$SRC/server/$f?v=$(date +%s)" -o "$TMPD/$f" || { rm -rf "$TMPD"; echo "❌ 서버 프로그램($f)을 못 받았어요 → 바꾸지 않았어요 ($([ -f "$DIR/runner.mjs" ] && echo '지금 서버 프로그램은 그대로' || echo '아직 서버 프로그램 없음')) · 10분 뒤 다시 돌려 주세요 (계속 안 되면 이 화면을 캡처)"; exit 1; }
done
for f in runner.mjs lib.mjs mode.mjs stream.mjs mirror.mjs synccore.mjs package.json; do
  grep -q "$VER" "$TMPD/$f" || { echo "❌ $f 버전이 $VER 가 아니에요 (방금 올라온 앱이면 10분 뒤 다시 돌려 주세요)"; rm -rf "$TMPD"; exit 1; }
done
# 🔁 v227 반복 검사 4: 새 프로그램은 옆 폴더($DIR.next)에서 먼저 준비 (npm ci · 크롬 시험) → 다 되면 서버 프로그램을 다시 켜기 바로 앞에서 바꿈
#  중간에 실패하면 지금 프로그램(과 node_modules)은 그대로 · 다음 다시 켜기(재부팅·멈춤)에도 예전 것으로 켜짐
NEXT="$DIR.next"
PT_FILES="runner.mjs lib.mjs mode.mjs stream.mjs mirror.mjs synccore.mjs package.json package-lock.json"
rm -rf "$NEXT"; mkdir -p "$NEXT"
for f in $PT_FILES; do mv "$TMPD/$f" "$NEXT/$f"; done
# 처음 설치면 '지금 서버 프로그램은 그대로' 대신 '아직 서버 프로그램 없음'
keep_txt() { if [ -f "$DIR/runner.mjs" ]; then echo '지금 서버 프로그램은 그대로'; else echo '아직 서버 프로그램 없음'; fi; }
stage_fail() { rm -rf "$NEXT"; echo "❌ $1 → 새 프로그램으로 바꾸지 않았어요 ($(keep_txt) · 인터넷 확인 뒤 다시 돌려 주세요)"; exit 1; }
srv_swap() {  # 준비된 새 프로그램으로 바꿈 · 예전 것은 $DIR/.prev 에 (켜지지 않으면 되돌림)
  [ -d "$NEXT" ] || return 0
  # 🔁 v227 반복 검사 6: 바꾸기 전에 새 프로그램이 다 있는지 봄 · 중간에 실패하면 예전 것을 되돌리고 한국어로 알림 (set -e 로 반쯤 바꾼 채 끝나지 않게)
  for f in $PT_FILES node_modules/playwright; do
    [ -e "$NEXT/$f" ] || { echo "❌ 새 프로그램 준비가 덜 됐어요 ($f 없음) → 바꾸지 않았어요 (지금 서버 프로그램은 그대로 · 다시 돌려 주세요)"; exit 1; }
  done
  # 🔧 리허설 4회차 fresh22: 지난 설치가 바꾼 뒤 · 새 프로그램이 켜지는지 확인하기 전에 끊겼으면(.swap-pending 남음) 지금 것은 확인 안 된 것
  #  → 확인된 예전 것(.prev)을 지우지 않고 되돌릴 몫으로 남김 (예전엔 .prev 를 지워 새 것도 안 켜지면 '예전 것' 으로 같은 안 켜지는 것을 되돌렸음)
  #  파일마다: .prev 에 있으면 그게 예전 것 (지금 자리의 것은 버림) · 없으면 지금 자리의 것이 예전 것 (바꾸다 끊긴 경우도 같음)
  KEEP=''
  if [ -f "$DIR/.swap-pending" ] && [ -f "$DIR/.prev/runner.mjs" ]; then KEEP=1; echo "ℹ 지난 설치가 새 프로그램을 확인하기 전에 끊겼어요 → 확인된 예전 프로그램을 되돌릴 몫으로 남겨요"
  else rm -rf "$DIR/.prev"; mkdir -p "$DIR/.prev"; fi
  : > "$DIR/.swap-pending"
  SWAP_OK=1
  for f in $PT_FILES node_modules; do
    if [ -n "$KEEP" ] && [ -e "$DIR/.prev/$f" ]; then rm -rf "$DIR/$f" || { SWAP_OK=''; break; }
    elif [ -e "$DIR/$f" ]; then mv "$DIR/$f" "$DIR/.prev/$f" || { SWAP_OK=''; break; }; fi
    mv "$NEXT/$f" "$DIR/$f" || { SWAP_OK=''; break; }
  done
  if [ -z "$SWAP_OK" ]; then
    for f in $PT_FILES node_modules; do if [ -e "$DIR/.prev/$f" ]; then rm -rf "$DIR/$f"; mv "$DIR/.prev/$f" "$DIR/$f" || true; fi; done
    rm -f "$DIR/.swap-pending"
    echo "❌ 새 프로그램으로 바꾸다 실패해 예전 프로그램으로 되돌렸어요 (서버 프로그램은 다시 켜지 않았어요 · 다시 돌려 주세요)"; exit 1
  fi
  rm -rf "$NEXT"
}
for f in pt-keys pt-srv-status pt-fence pt-srv-stop; do
  # 못 받으면 멈춤 (예전 것을 몰래 쓰지 않게)
  if ! curl -fsSL --retry 5 "$SRC/relay/$f?v=$(date +%s)" -o "/usr/local/bin/$f.new" || ! head -n 1 "/usr/local/bin/$f.new" | grep -q '^#!/bin/sh'; then
    rm -f "/usr/local/bin/$f.new"; rm -rf "$TMPD"
    echo "❌ $f 를 못 받았어요 (인터넷 확인 뒤 다시 돌려 주세요)"; exit 1
  fi
  chmod 755 "/usr/local/bin/$f.new"
  mv -f "/usr/local/bin/$f.new" "/usr/local/bin/$f"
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
# ☁️ v228 펜스 토큰: 서버 앱이 자기 주문에 붙이는 표시 (X-PT-Fence) · Caddy 와 서버 프로그램만 앎 · 이미 있으면 그대로
#  (끝에 줄바꿈 없이 씀 · 43자 base64url · 값은 화면·로그에 안 나옴)
if ! grep -Eq '^[A-Za-z0-9_-]{32,128}$' /etc/pt-srv/fence-token 2>/dev/null; then
  umask 077
  head -c 32 /dev/urandom | base64 | tr '+/' '-_' | tr -d '=\n' > /etc/pt-srv/fence-token
  umask 022
fi
cp /etc/pt-srv/fence-token /etc/pt-relay/fence-token
chown pt-srv:pt-srv /etc/pt-srv/fence-token && chmod 600 /etc/pt-srv/fence-token
chown root:pt-relay /etc/pt-relay/fence-token && chmod 640 /etc/pt-relay/fence-token
cmp -s /etc/pt-srv/fence-token /etc/pt-relay/fence-token || { echo "❌ 펜스 토큰 두 벌이 달라요. 설치 스크립트를 다시 돌려 주세요."; exit 1; }
# 🔁 v227 반복 검사 12: 전달 서버 비밀번호(/etc/pt-relay/key)를 바꿨으면 서버 앱의 사본(secrets.json relayKey)도 맞춤
#  (안 맞으면 서버가 매매 주인이 된 뒤 모든 주문·손절이 전달 서버에서 403 · 값은 환경 변수로만 넘기고 출력하지 않음)
if [ -s /etc/pt-relay/key ] && [ -s /etc/pt-srv/secrets.json ]; then
  RKC=0; PT_RK="$(cat /etc/pt-relay/key)" PT_SF=/etc/pt-srv/secrets.json "$NODE" -e '
const fs = require("fs"), F = process.env.PT_SF, k = String(process.env.PT_RK || "").trim();
let o; try { o = JSON.parse(fs.readFileSync(F, "utf8")); } catch { process.exit(0); }
if (!o || typeof o !== "object" || !k || o.relayKey === k) process.exit(0);
o.relayKey = k; const T = F + ".rk." + process.pid;
fs.writeFileSync(T, JSON.stringify(o, null, 2), { mode: 0o600 }); fs.renameSync(T, F); process.exit(3);' || RKC=$?
  chown pt-srv:pt-srv /etc/pt-srv/secrets.json && chmod 600 /etc/pt-srv/secrets.json
  if [ "$RKC" = 3 ]; then
    echo "🔑 전달 서버 비밀번호가 바뀌어 서버 앱 사본도 맞췄어요"
    if systemctl is-active --quiet pt-srv 2>/dev/null; then printf 'X-PT-Srv: %s\n' "$TOK" | curl -fsS --max-time 40 -X POST -H 'content-type: application/json' -H @- -d '{"cmd":"keys"}' http://127.0.0.1:8790/cmd >/dev/null 2>&1 || true; fi
  elif [ "$RKC" != 0 ]; then echo "⚠ 서버 앱의 전달 서버 비밀번호 사본을 못 맞췄어요 → sudo pt-keys (Enter 만)"; fi
fi

say "크롬 설치 (몇 분 걸림)"
cd "$NEXT"
nh npm ci --omit=dev --no-audit --no-fund || stage_fail "프로그램 묶음(npm ci)을 못 받았어요"
if [ "$PKG" = apt ]; then
  apt_fix
  nh env NEEDRESTART_MODE=l npx playwright install --with-deps chromium || stage_fail "크롬(또는 크롬에 필요한 우분투 패키지)을 못 받았어요 · 우분투 자동 업데이트 중이면 5~10분 뒤"
else
  # Amazon Linux 2023 등: 필요한 라이브러리를 하나씩 (이름 하나가 없어도 나머지는 깔리게)
  for p in nss atk at-spi2-atk cups-libs libdrm libxkbcommon libXcomposite libXdamage libXrandr libXfixes mesa-libgbm pango alsa-lib libXScrnSaver gtk3; do
    $PKG install -y "$p" >/dev/null 2>&1 || echo "  (못 깔음: $p)"
  done
  nh npx playwright install chromium || stage_fail "크롬을 못 받았어요"
fi

chmod -R a+rX "$DIR" "$NEXT"

# 크롬이 진짜 켜지는지 한 번 시험 (pt-srv 사용자로)
say "크롬 켜지는지 시험"
if ! nh runuser -u pt-srv -- env HOME=/var/lib/pt-srv PLAYWRIGHT_BROWSERS_PATH="$DIR/browsers" "$NODE" -e '
import("playwright").then(async ({ chromium }) => { const b = await chromium.launch({ args: ["--disable-gpu", "--disable-dev-shm-usage"] }); await b.close(); console.log("크롬 OK"); }).catch(e => { console.error(String(e.message || e).split("\n").slice(0, 6).join("\n")); process.exit(1); });' ; then
  rm -rf "$NEXT"
  echo "❌ 크롬이 안 켜져요. 위 글을 캡처해서 보여 주세요. (Ubuntu 22.04 이상 · 1GB 이상 요금제 권장) · $(keep_txt)"; exit 1
fi

cd /  # 준비 폴더는 다시 켜기 앞에서 옮겨짐

# 5) 서비스
say "서비스 등록"
cat > /etc/systemd/system/pt-srv.service <<UNIT
[Unit]
Description=Pixel Trading 24h trading server (headless app)
After=network-online.target pt-relay.service
Wants=network-online.target
# 프로그램 파일이 없으면(첫 설치가 옮기기 전에 끊김) 5초마다 실패하며 다시 켜지 않음 · pt-srv-status 가 '설치 다시' 를 알려 줌
ConditionPathExists=$DIR/runner.mjs
[Service]
User=pt-srv
Group=pt-srv
WorkingDirectory=$DIR
Environment=HOME=/var/lib/pt-srv
Environment=PLAYWRIGHT_BROWSERS_PATH=$DIR/browsers
Environment=NODE_ENV=production
ExecStart=$NODE $DIR/runner.mjs
Restart=always
# 꺼져도 5초 뒤 다시 켬 (서버 모드 비트는 그대로 → 켜지면 이어서 매매)
RestartSec=5
# 메모리: ${MEMHIGH}MB 부터 느리게 · ${MEMMAX}MB 에서 끊김 (RAM 만 셈 · 스왑은 따로 1GB 까지) · 크롬 화면 하나가 죽어도 서비스 전체는 안 끔 (앱이 다시 켬)
# 메모리가 모자라면 전달 서버(Caddy)보다 이 서비스가 먼저 꺼짐 (전달 서버가 살아 있어야 폰이 매매)
MemoryHigh=${MEMHIGH}M
MemoryMax=${MEMMAX}M
MemorySwapMax=1G
OOMPolicy=continue
OOMScoreAdjust=300
# 끌 때: node 에 먼저 알림 → 주문이 끝나길 기다림 → 마지막 기록 → 크롬을 차분히 닫아 앱 저장소를 디스크에 씀 → 그래도 안 꺼지면 40초 뒤 강제
KillMode=mixed
TimeoutStopSec=40
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ReadWritePaths=/var/lib/pt-srv /var/lib/pt-fence
ProtectHome=true
ProtectKernelTunables=true
ProtectKernelModules=true
ProtectControlGroups=true
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX AF_NETLINK
# 클라우드 메타데이터 주소(169.254.169.254) 막음 · 거기엔 시작 스크립트(전달 서버 비밀번호 포함)가 있어서 서버 앱·크롬이 못 읽게
IPAddressDeny=169.254.169.254
[Install]
WantedBy=multi-user.target
UNIT
# 🔁 전달 서버(Caddy)는 메모리가 모자라도 마지막까지 (꺼지면 폰 주문도 막힘)
mkdir -p /etc/systemd/system/pt-relay.service.d
printf '[Service]\nOOMScoreAdjust=-900\n' > /etc/systemd/system/pt-relay.service.d/oom.conf
# 끌 때 오래 기다리지 않음 (Caddy grace_period 3s · 예전 Caddyfile 이어도 10초에 끝냄 → 그동안 주문이 막히는 시간을 짧게)
printf '[Service]\nTimeoutStopSec=10\n' > /etc/systemd/system/pt-relay.service.d/stop.conf
# ☁️ v228 감시: 1분마다 /ping · 3번 연속 답이 없으면 다시 켬 (멈춘 프로그램) · 꺼 둔 서비스(pt-srv-stop)는 안 건드림
cat > /etc/systemd/system/pt-srv-watch.service <<UNIT
[Unit]
Description=Pixel Trading server watch (restart if stuck)
[Service]
Type=oneshot
ExecStart=/usr/local/bin/pt-srv-status --probe
UNIT
cat > /etc/systemd/system/pt-srv-watch.timer <<UNIT
[Unit]
Description=Pixel Trading server watch every minute
[Timer]
OnBootSec=3min
OnUnitActiveSec=1min
AccuracySec=10s
[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
# pt-srv 는 서버 프로그램을 옮기고 /status 가 답한 뒤에 enable (아래 7) · 감시 타이머는 꺼진 서비스는 안 건드림
systemctl enable --now pt-srv-watch.timer >/dev/null 2>&1 || echo "⚠ 감시 타이머를 못 켰어요 (서버는 그대로 돎)"

# ☁️ v228 보안 업데이트만 자동 (자동 다시 시작은 안 함 · 크롬·node·Caddy 는 빼고) · 다시 시작이 필요하면 서버가 텔레그램으로 알림
if [ "$PKG" = apt ]; then
  [ -x /usr/bin/unattended-upgrade ] || apt-get -o DPkg::Lock::Timeout=600 install -y unattended-upgrades >/dev/null 2>&1 || echo "⚠ 자동 보안 업데이트를 못 깔았어요"
  cat > /etc/apt/apt.conf.d/52pt-unattended <<'APT'
// 픽셀 트레이딩: 보안 업데이트만 · 자동 다시 시작 안 함 (서버가 매매 중이면 손절 공백) · 크롬·node·Caddy 는 설치 스크립트로만
Unattended-Upgrade::Allowed-Origins { "${distro_id}:${distro_codename}-security"; "${distro_id}ESMApps:${distro_codename}-apps-security"; "${distro_id}ESM:${distro_codename}-infra-security"; };
Unattended-Upgrade::Automatic-Reboot "false";
Unattended-Upgrade::Package-Blacklist { "caddy"; "google-chrome.*"; "nodejs"; };
APT
  printf '%s\n' 'APT::Periodic::Update-Package-Lists "1";' 'APT::Periodic::Unattended-Upgrade "1";' > /etc/apt/apt.conf.d/20auto-upgrades
fi

# ☁️ v227 개발판(펜스 켜짐 · lease.json 주인 server)에서 올라오면: 새 전달 서버 설정을 켜기 전에 서버 모드 비트를 미리 켬
#  (새 설정은 /var/lib/pt-fence/mode-on 만 봄 → 비트가 없으면 폰도 사게 됨 · 서버가 하던 매매는 서버가 이어서)
#  주인이 폰·없음이면 비트를 안 켬 (폰이 매매) · mode.json 이 이미 있으면(이미 srv-5.1) 건드리지 않음
if [ -f /etc/pt-relay/fence-on ] && [ ! -f /var/lib/pt-srv/mode.json ] && [ ! -f "$FDIR/mode-on" ]; then
  LH=$(PT_LEASE=/var/lib/pt-srv/lease.json "$NODE" -e 'try { const l = JSON.parse(require("fs").readFileSync(process.env.PT_LEASE, "utf8")); process.stdout.write(l && l.holder === "server" ? "server" : "other"); } catch { process.stdout.write("none"); }' 2>/dev/null || echo none)
  if [ "$LH" = server ]; then
    PT_FL="$FDIR/mode-on" PT_MJ=/var/lib/pt-srv/mode.json "$NODE" -e '
const fs = require("fs"), path = require("path"), at = Date.now();
const put = (F, s, mode) => { const T = F + ".i" + process.pid, fd = fs.openSync(T, "w", mode); fs.writeSync(fd, s); fs.fsyncSync(fd); fs.closeSync(fd); fs.renameSync(T, F); const d = fs.openSync(path.dirname(F), "r"); try { fs.fsyncSync(d); } finally { fs.closeSync(d); } };
put(process.env.PT_MJ, JSON.stringify({ mode: "on", sid: "legacy", dev: "", at, phase: "idle", step: "", err: "", legacy: true }), 0o600);
put(process.env.PT_FL, JSON.stringify({ sid: "legacy", at }), 0o640);' || { echo "❌ 서버 모드 비트를 못 썼어요 · 다시 돌려 주세요"; exit 1; }
    chown pt-srv:pt-srv /var/lib/pt-srv/mode.json && chown pt-srv:pt-relay "$FDIR/mode-on" && chmod 640 "$FDIR/mode-on"
    echo "예전(v227) 서버가 매매 주인 → ☁️ 서버 모드 켜짐으로 이어서 (폰은 보기·🆘 매도만)"
  fi
fi

# 6) 전달 서버 설정 새로 받기 (/srv 경로) · 검사해서 맞을 때만 바꿈 · 같으면 다시 켜지 않음
say "전달 서버 설정 새로 받기"
curl -fsSL --retry 5 "$SRC/relay/Caddyfile?v=$(date +%s)" -o /opt/pt-relay/Caddyfile.new || { rm -f /opt/pt-relay/Caddyfile.new; echo "❌ 새 전달 서버 설정을 못 받았어요 → 예전 설정을 그대로 둡니다 (서버 프로그램은 다시 켜지 않았어요 · 10분 뒤 다시 돌려 주세요)"; exit 1; }
CK=$(mktemp -d)
RIP=$(cat /var/lib/pt-relay/ip 2>/dev/null || echo 127.0.0.1)
if ! grep -q "respond \"$VER\"" /opt/pt-relay/Caddyfile.new || ! HOME="$CK" XDG_DATA_HOME="$CK" XDG_CONFIG_HOME="$CK" SITE="$(echo "$RIP" | tr . -).sslip.io" RELAY_KEY="$(cat /etc/pt-relay/key)" APP_ORIGIN=https://swryu06.github.io UPSTREAM=https://api.bithumb.com \
    PT_FLAG_DIR="$FDIR" PT_FENCE_TOKEN_FILE=/etc/pt-relay/fence-token PT_RUNNER=127.0.0.1:8790 PT_FB_PORT=8791 PT_TOKEN_FILE=/etc/pt-relay/srv-token PT_FB_LOG="$CK/phone.log" \
    /opt/pt-relay/caddy validate --config /opt/pt-relay/Caddyfile.new --adapter caddyfile >/dev/null 2>&1; then
  rm -rf "$CK" /opt/pt-relay/Caddyfile.new
  echo "❌ 새 전달 서버 설정이 맞지 않아 예전 설정을 그대로 둡니다 (10분 뒤 다시 돌려 주세요)"; exit 1
fi
rm -rf "$CK"
RELAYBAD=''
if cmp -s /opt/pt-relay/Caddyfile.new /opt/pt-relay/Caddyfile; then
  rm -f /opt/pt-relay/Caddyfile.new; echo "설정 그대로"
  # 🔧 리허설 5회차 fresh24: 전달 서버(Caddy)가 꺼져 있어도(멈춤·실패) '설정 그대로' 뒤 ✅ 로 끝났음 → 폰·서버 주문(손절 포함)이 빗썸에 안 가는데 아무 말 없음
  #  꺼져 있으면 지금도 아무 주문이 안 지나가니 다시 켜도 잃을 것 없음 → 켜고 확인 · 안 켜지면 끝 줄을 ⚠ 로
  if ! systemctl is-active --quiet pt-relay || [ "$(curl -s -o /dev/null -w '%{http_code}' --max-time 3 http://127.0.0.1:8791/j 2>/dev/null || true)" != 200 ]; then
    echo "⚠ 전달 서버(pt-relay)가 답이 없어요 ($(systemctl is-active pt-relay 2>/dev/null | sed 's/^inactive$/꺼짐/;s/^failed$/실패로 멈춤/;s/^activating$/켜지는 중/;s/^active$/켜져 있지만 답 없음/')) → 다시 켭니다 (그동안은 폰·서버 주문이 빗썸에 안 가요)"
    systemctl restart pt-relay || true
    RUP=''
    for i in $(seq 1 40); do
      sleep 1
      if [ "$(curl -s -o /dev/null -w '%{http_code}' --max-time 2 http://127.0.0.1:8791/j 2>/dev/null || true)" = 200 ] && systemctl is-active --quiet pt-relay; then RUP=1; break; fi
    done
    if [ -n "$RUP" ]; then echo "전달 서버 다시 켜짐"
    else
      RELAYBAD=1
      echo "❌ 전달 서버가 안 켜져요 (서버 프로그램 설치는 계속해요). 최근 기록:"
      journalctl -u pt-relay -n 10 --no-pager -o cat 2>/dev/null | grep -v -i -e 'x-relay-key' -e 'authorization' || true
    fi
  fi
else
  srv_hold_guard 180  # 🔁 반복 검사 2: 다시 켜기 바로 앞에서 다시 봄 · 🔧 4회차: 새 매수 멈춤 → 다시 확인
  cp /opt/pt-relay/Caddyfile /opt/pt-relay/Caddyfile.old  # 예전 설정은 .old 로 남김 (못 남기면 여기서 멈춤)
  mv /opt/pt-relay/Caddyfile.new /opt/pt-relay/Caddyfile
  # 진짜 켜졌는지: 40초 안에 폰 기록 받기(127.0.0.1:8791 /j, 새 설정에만 있음)가 200 으로 답하고 · 저절로 다시 켜진 횟수가 늘지 않아야 함
  #  (start.sh 가 IP 를 읽은 뒤 Caddy 를 켜므로 is-active 만으로는 모름)
  systemctl restart pt-relay
  NR0=$(systemctl show -p NRestarts --value pt-relay 2>/dev/null || echo 0)
  UP=''
  for i in $(seq 1 40); do
    sleep 1
    C=$(curl -s -o /dev/null -w '%{http_code}' --max-time 2 http://127.0.0.1:8791/j 2>/dev/null || true)
    NR=$(systemctl show -p NRestarts --value pt-relay 2>/dev/null || echo "$NR0")
    [ "$NR" = "$NR0" ] || break
    if [ "$C" = 200 ] && systemctl is-active --quiet pt-relay; then UP=1; break; fi
  done
  if [ -z "$UP" ]; then
    echo "❌ 새 설정으로 전달 서버가 안 켜져서 예전 설정으로 되돌립니다. 최근 기록:"
    journalctl -u pt-relay -n 10 --no-pager -o cat 2>/dev/null | grep -v -i -e 'x-relay-key' -e 'authorization' || true
    cp /opt/pt-relay/Caddyfile.old /opt/pt-relay/Caddyfile
    systemctl restart pt-relay
    sleep 5
    if systemctl is-active --quiet pt-relay; then echo "예전 설정으로 다시 켰어요 (폰은 예전처럼 매매)"; else echo "❌ 예전 설정으로도 안 켜져요. 이 화면을 캡처해서 보여 주세요."; fi
    exit 1
  fi
  echo "전달 서버 새 설정으로 켜짐"
fi

# 7) 서버 프로그램 켜기 + 제어 API 가 답하는지 확인 (키가 없어도 켜짐 · 키 없으면 가상으로만 돎)
say "서버 프로그램 켜기 (1~2분)"
srv_hold_guard 180  # 🔁 반복 검사 2: 다시 켜기 바로 앞에서 다시 봄 (npm·크롬 받는 사이 서버가 넘겨받았을 수 있음) · 🔧 4회차: 새 매수 멈춤 → 다시 확인
srv_swap
systemctl restart pt-srv
HELD=''  # 다시 켜진 서버 프로그램은 멈춤 없이 시작 (멈춤은 저장 안 됨)
OK=''
# 🔧 리허설: 새 프로그램이 켜지자마자 죽기를 되풀이하면(저절로 다시 켜짐 3번) 2분을 다 기다리지 않고 바로 되돌림
SR0=$(systemctl show -p NRestarts --value pt-srv 2>/dev/null || echo 0); case "$SR0" in ''|*[!0-9]*) SR0=0 ;; esac
for i in $(seq 1 40); do
  sleep 3
  if printf 'X-PT-Srv: %s\n' "$TOK" | curl -fsS --max-time 5 -H @- http://127.0.0.1:8790/status >/dev/null 2>&1; then OK=1; break; fi
  SR=$(systemctl show -p NRestarts --value pt-srv 2>/dev/null || echo 0); case "$SR" in ''|*[!0-9]*) SR=$SR0 ;; esac
  if [ $((SR - SR0)) -ge 3 ]; then echo "새 서버 프로그램이 켜지자마자 꺼져요 (${SR}번째 다시 켜짐)"; break; fi
done
if [ -z "$OK" ]; then
  echo "❌ 서버 프로그램이 안 켜져요. 최근 기록:"; journalctl -u pt-srv -n 15 --no-pager -o cat 2>/dev/null || true
  # 🔁 v227 반복 검사 4: 예전 프로그램이 있으면 되돌려 켬 (손절이 오래 비지 않게)
  if [ -d "$DIR/.prev" ] && [ -f "$DIR/.prev/runner.mjs" ]; then
    for f in $PT_FILES node_modules; do if [ -e "$DIR/.prev/$f" ]; then rm -rf "$DIR/$f"; mv "$DIR/.prev/$f" "$DIR/$f"; fi; done
    rm -rf "$DIR/.prev" "$DIR/.swap-pending"
    systemctl restart pt-srv
    # 🔧 리허설 4회차: 되돌린 것이 진짜 켜지는지도 봄 (예전엔 확인 없이 '다시 켰어요')
    RB=''
    for i in $(seq 1 30); do
      sleep 3
      if printf 'X-PT-Srv: %s\n' "$TOK" | curl -fsS --max-time 5 -H @- http://127.0.0.1:8790/status >/dev/null 2>&1; then RB=1; break; fi
    done
    if [ -n "$RB" ]; then echo "예전 서버 프로그램으로 되돌려 다시 켰어요 (서버 모드는 그대로 이어서) · 'sudo pt-srv-status' 로 확인하세요"
    else echo "❌ 예전 서버 프로그램으로 되돌렸는데 그것도 답이 없어요 → 이 화면과 'sudo pt-srv-status' 를 캡처해 보여 주세요$([ -f "$FDIR/mode-on" ] && echo ' (☁️ 서버 모드 켜짐 · 지금은 아무도 손절을 못 내요 → 폰 🆘 나 빗썸 앱에서 직접 팔기)')"; fi
  fi
  exit 1
fi
rm -rf "$DIR/.prev" "$DIR/.swap-pending"
systemctl enable pt-srv.service >/dev/null 2>&1 || echo "⚠ 서버를 다시 켤 때 저절로 켜지게 못 했어요 (sudo systemctl enable pt-srv)"
# 🔁 v227 반복 검사 5: 지금 도는 프로그램의 Playwright 를 크롬 목록(.links)에 적어 둠 (다음 설치의 정리가 이 크롬을 지우지 않게) → 그 뒤 예전 크롬만 정리
if PWP="$DIR/node_modules/playwright-core" && [ -d "$PWP" ] && [ -d "$DIR/browsers" ]; then
  mkdir -p "$DIR/browsers/.links"
  printf '%s' "$PWP" > "$DIR/browsers/.links/$(printf '%s' "$PWP" | sha1sum | cut -c1-40)"
  (cd "$DIR" && env -u PLAYWRIGHT_SKIP_BROWSER_GC timeout 300 npx playwright install chromium >/dev/null 2>&1) || true
fi
if [ -s /etc/pt-srv/secrets.json ]; then START='켜짐'; else START='켜짐 · 키를 넣어야 실전 가능'; fi

# 8) ☁️ v227 개발판에서 올라온 경우: 예전 펜스 표시(/etc/pt-relay/fence-on)는 지움
#  (누가 매매할지는 서버 프로그램이 처음 켜질 때 lease.json 으로 정함: 주인 server → ☁️ 서버 모드 켜짐 · 아니면 꺼짐 · 그 뒤 lease.json 지움)
#  서버 프로그램이 답한 뒤라 비트(/var/lib/pt-fence/mode-on)는 이미 정해짐 → 예전 표시는 이제 필요 없음
if [ -f /etc/pt-relay/fence-on ]; then
  rm -f /etc/pt-relay/fence-on
  echo "예전(v227) 펜스 표시를 지웠어요 · 서버 모드: $([ -f "$FDIR/mode-on" ] && echo '☁️ 켜짐 (서버가 하던 매매를 이어서)' || echo '📱 꺼짐 (폰이 매매)')"
fi
rm -f /usr/local/bin/pt-fence.old 2>/dev/null || true

IP=$(cat /var/lib/pt-relay/ip 2>/dev/null || echo '서버 IP')
if [ -f "$FDIR/mode-on" ]; then MTXT='☁️ 서버 모드 켜짐 (서버가 매매)'; else MTXT='📱 서버 모드 꺼짐 (폰이 매매)'; fi
# 🔧 리허설(업그레이드): 비트는 있는데 서버 앱 저장소가 없으면(지우기를 여러 줄로 붙여 넣음 등) 서버는 '모르는 비트' 로 매매 안 함 → '서버가 매매' 라고 하지 않음
SJ=$(printf 'X-PT-Srv: %s\n' "$TOK" | curl -fsS --max-time 10 -H @- http://127.0.0.1:8790/status 2>/dev/null || true)
case "$SJ" in *'"unknown":true'*) [ -f "$FDIR/mode-on" ] && MTXT='⚠ 서버가 모르는 서버 모드 비트 (서버도 폰도 안 삼 · sudo pt-srv-status 를 보세요)' ;; esac
if [ -f "$FDIR/mode-on" ]; then S6='(이미 켜져 있으면 건너뜀)'; else S6='(폰의 보유·기록을 서버로 옮기고 서버가 매매해요)'; fi
DONE='✅ 24시간 매매 서버 설치 끝'
[ -n "$RELAYBAD" ] && DONE='⚠ 서버 프로그램 설치는 끝 · 전달 서버(pt-relay)가 안 켜져요 → 폰·서버 주문이 빗썸에 안 가요 · 위 최근 기록을 캡처해 보여 주세요 · 5분 뒤 sudo systemctl restart pt-relay → sudo pt-srv-status'
cat <<EOT

$DONE ($START · $MTXT)
서버 IP: $IP

다음 할 일 (순서대로):
 1. sudo pt-keys            ← 빗썸 키 넣기 (이미 넣었으면 건너뜀 · 화면에 안 보임)
 2. 빗썸 → API 관리 → 허용 IP 에 $IP 가 있는지 확인 (출금 권한은 끄기)
 3. 폰 ⚙ 서버 고정 IP 가 $IP 인지 확인
 4. 라이트세일 → 서버 → 스냅샷 → 자동 스냅샷 켜기 (매일 · 시간은 새벽)
 5. 1~2분 뒤 sudo pt-srv-status → '앱 ... 켜진 지' 줄이 보이면 앱 켜짐 (⚠ 앱을 못 열어요 가 보이면 10분 뒤 다시 확인)
 6. 폰 앱 새로 고침 → ⚙ ☁️ 서버 모드 켜기 $S6
EOT
if [ -n "$IPCHANGED" ]; then
  cat <<EOT

⚠ 서버 IP 가 바뀌었어요 ($IP). 서버 모드를 켜기 전에 꼭:
   폰 ⚙ 서버 고정 IP 와 빗썸 허용 IP 를 $IP 로 바꾸세요 (안 바꾸면 서버 주문이 막혀요)
EOT
fi
cat <<EOT

⚠ 라이트세일 고정 IP 는 붙인 채로 두세요 (IP 가 바뀌면 빗썸 주문이 막힘).
⚠ 라이트세일 스냅샷에는 키가 들어 있어요 (/etc/pt-srv/secrets.json · 서버 앱 저장소 /var/lib/pt-srv). 남에게 주지 마세요.

상태 보기: sudo pt-srv-status
다시 시작·업데이트: 서버 보유가 0 일 때 sudo pt-srv-stop --reboot · 설치 다시 (서버 모드는 켜진 채 · 빨리 하려면 폰에서 '새 매수 멈춤' 을 누르고 기다림)
서버 모드 그만두기: 폰 ⚙ ☁️ 서버 모드 끄기 = 서버가 보유를 전부 팔고 끔 (폰이 보유 0 으로 주인) · 드물게만
급할 때:   sudo pt-fence off --force  (팔지 않고 끔 · 서버 코인은 빗썸에 남고 아무도 손절을 안 봐요 · 폰도 넘겨받지 않음 → 폰 🆘 나 빗썸 앱에서 직접 팔기)
⚠ ☁️ 서버 모드가 켜진 채 끄면(sudo reboot 도) 다시 켤 때까지 손절이 안 나가요 (다시 켜지면 서버가 이어서 매매).
EOT
[ -z "$RELAYBAD" ] || exit 1
}  # ← 이 줄까지 받아야 설치가 시작됨 (위 🔧 리허설 3)
