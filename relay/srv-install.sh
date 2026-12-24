#!/bin/sh
# ☁️ 픽셀 트레이딩 24시간 매매 서버 설치 (이미 전달 서버가 깔린 라이트세일 서버에서)
#   curl -fsSL https://swryu06.github.io/Pixel-trading/relay/srv-install.sh | sudo bash
# 화면 없는 크롬으로 앱을 24시간 켜 둡니다. 빗썸 키는 설치 뒤 'sudo pt-keys' 로 따로 넣습니다.
# sh(dash)·bash 둘 다 돌아가게 bash 전용 문법을 쓰지 않습니다. 여러 번 돌려도 됩니다.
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
  trap 'sleep 2; kill "$TAILP" 2>/dev/null || true; [ -n "${PT_LOCKD:-}" ] && rm -rf "$PT_LOCKD"; true' EXIT
  exec >>"$INSTLOG" 2>&1  # 표준 입력은 그대로 (curl | bash 는 스크립트를 입력으로 읽음)
fi
echo "ℹ SSH 가 끊겨도 설치는 계속돼요 · 다시 접속해 결과 보기: sudo tail -n 40 $INSTLOG"
# 🔁 v227 반복 검사 7: node 는 켜질 때 무시된 끊김 신호(HUP)를 다시 받게 되돌림 → npm·크롬 받기·크롬 시험·매매 주인 보기 같은 node 단계는
#  새 세션(setsid -w)에서 돌려 SSH 가 끊겨도 안 죽게 (setsid 가 없거나 -w 를 모르면 그대로)
if command -v setsid >/dev/null 2>&1 && setsid --help 2>&1 | grep -q -- '--wait'; then nh() { setsid -w "$@"; }; else nh() { "$@"; }; fi
VER=srv-4  # runner.mjs · lib.mjs · lease.mjs · mirror.mjs · synccore.mjs · package.json 의 pt-srv-ver 와 같아야 함

# 🔁 v227 반복 검사: ☁️ 서버가 매매 주인이면 멈춤 (다시 깔면 서버 프로그램을 다시 켜서 그동안 손절이 안 나감)
#  서버 프로그램이 답할 때만 봄 (답이 없으면 어차피 아무도 안 보므로 다시 까는 게 나음) · 꼭 필요하면 PT_FORCE=1
#  🔁 반복 검사 2: 서버가 주인이어도 보유가 없고 근무가 꺼져 있으면 진행 (지킬 손절이 없음) · 다시 켜기 바로 앞에서도 다시 봄 (npm·크롬 받는 몇 분 사이에 서버가 넘겨받을 수 있음)
#   PT_WAIT 초만큼 5초마다 다시 봄 (처음엔 0 · 다시 켜기 앞에서는 180) → 그래도 서버면 멈춤 (다시 돌리면 새 파일을 처음부터 다시 준비해요 · 몇 분)
#  🔁 반복 검사 3: 주인 폰이 잠들어 있어도 멈춤 (다시 켜면 켜진 뒤 60초는 넘겨받지 않아 손절 공백이 15초 → 1분 넘게) · 앱을 연 채로 두면 진행
#   펜스가 없는 예전(v226) 서버가 실전 매매 중(근무·보유)이어도 멈춤 (v226 '서버 보기'는 서버만 매매 → 다시 켜는 동안 손절이 안 나감)
srv_busy() {  # 0 = 지금 다시 켜면 손절이 빔 (BUSY = server · phone · v226)
  BUSY=''; NH=''; command -v nh >/dev/null 2>&1 && NH=nh  # 🔁 v227 반복 검사 7: SSH 가 끊겨도 node 가 안 죽게 (위 nh)
  [ "${PT_FORCE:-}" != 1 ] && command -v node >/dev/null 2>&1 || return 1
  if [ -f /etc/pt-relay/fence-on ]; then FON=1; else FON=0; fi
  TOK0=$(cat /etc/pt-srv/srv-token 2>/dev/null || true)
  RC0=0; J0=$(printf 'X-PT-Srv: %s\n' "$TOK0" | curl -fsS --max-time 10 -H @- http://127.0.0.1:8790/status 2>/dev/null) || RC0=$?
  # 🔁 v227 반복 검사 4: 답이 늦음(28 = 시간 넘김)은 꺼짐이 아님 → 임대 파일로 판단 (서버·잠든 주인 폰이면 멈춤)
  if [ -z "$J0" ] && [ "$RC0" = 28 ] && [ "$FON" = 1 ]; then J0=$($NH node -e 'try { const l = JSON.parse(require("fs").readFileSync("/var/lib/pt-srv/lease.json", "utf8")); process.stdout.write(JSON.stringify({ ok: false, slow: true, lease: { holder: l.holder, epoch: l.epoch, on: true, policy: l.policy, beatAgoS: null } })); } catch {}' 2>/dev/null || true); fi
  # 🔁 v227 반복 검사 9: 펜스 꺼짐(예전 v226 · 펜스를 안 켠 v227)에서 서버 프로그램이 붙었는데 답이 늦거나(28) 끊김(52·56) → 모름 (v226 이 실전 매매 중일 수 있음 · 다시 켜면 손절 공백) · 연결 안 됨(7)은 꺼짐
  if [ -z "$J0" ] && [ "$FON" = 0 ] && { [ "$RC0" = 28 ] || [ "$RC0" = 52 ] || [ "$RC0" = 56 ]; }; then BUSY=unknown; return 0; fi
  [ -n "$J0" ] || return 1
  #  🔁 v227 반복 검사 7: 판단하는 node 가 죽으면(끊김 등) '모름' = 바쁨으로 (다시 켜서 손절이 비지 않게 · 5초 뒤 다시 봄)
  BUSY=$(printf '%s' "$J0" | PT_FON="$FON" $NH node -e 'let s = ""; process.stdin.on("data", d => s += d).on("end", () => { try { const j = JSON.parse(s), l = j.lease, fon = process.env.PT_FON === "1"; const pos = Array.isArray(j.positions) && j.positions.length > 0; const idle = j.ok === true && !j.running && Array.isArray(j.positions) && !pos; let o = ""; if (fon) { if (l && l.holder === "server" && !idle) o = l.policy === "view" ? "server-view" : "server"; else if (l && l.holder === "phone" && l.on !== false && l.policy !== "off" && !idle && (l.beatAgoS == null || l.beatAgoS > 15)) o = "phone"; } else if (j.ok !== true) { if (!(l && l.holder === "phone" && l.appCan !== true && l.srvOff !== true)) o = "unknown"; } else if (j.running && j.mode === "live" && pos && !(l && l.holder === "phone" && l.appCan !== true && l.srvOff !== true)) o = "v226"; process.stdout.write(o); } catch {} });' 2>/dev/null) || BUSY=unknown
  [ -n "$BUSY" ]
}
srv_guard() {  # $1 = 기다릴 초
  W0=${1:-0}; T0=0
  while srv_busy; do
    if [ "$T0" -ge "$W0" ]; then
      if [ "$BUSY" = v226 ]; then
        echo "❌ 예전(v226) 서버가 실전 매매 중이에요 (근무·보유 있음) → 지금 다시 깔면 서버가 다시 켜지는 1~2분 동안 아무도 손절을 안 내요."
        echo "   서버 카드에서 보유를 팔고 서버 근무를 끈 뒤 다시 돌려 주세요."
      elif [ "$BUSY" = unknown ]; then
        echo "❌ 매매 주인을 확인하지 못했어요 → 손절이 빌 수 있어 서버 프로그램을 다시 켜지 않았어요 (다시 돌리면 새 파일을 처음부터 다시 준비해요 · 몇 분)."
        echo "   다시: curl -fsSL $SRC/relay/srv-install.sh | sudo PT_WAIT=180 bash  · 결과는: sudo tail -n 40 /var/log/pt-srv-install.log"
      elif [ "$BUSY" = phone ]; then
        echo "❌ 📱 매매 주인 폰이 잠들어 있어요 → 지금 다시 깔면 서버가 다시 켜진 뒤 1분 넘게 아무도 손절을 안 내요."
        echo "   이렇게 다시 돌리고 바로 폰 앱으로 가서 설치가 끝날 때까지(새로 준비하느라 몇 분) 연 채로 두세요 (폰이 깨면 진행 · SSH 가 끊겨도 설치는 계속):"
        echo "     curl -fsSL $SRC/relay/srv-install.sh | sudo PT_WAIT=180 bash"
        echo "   결과는 다시 접속해서: sudo tail -n 40 /var/log/pt-srv-install.log"
      elif [ "$BUSY" = server-view ]; then
        # 🔁 v227 반복 검사 12: '보기만' 정책이면 폰은 넘겨받지 않음 → 먼저 정책을 바꾸라고
        echo "❌ ☁️ 서버가 매매 주인이에요 (보유·근무 있음 · 폰 ⚙ ☁️ 서버 모드가 '보기만') → 지금 다시 깔면 서버 프로그램이 다시 켜지는 1~2분 동안 손절이 안 나가요."
        echo "   '보기만'이면 폰이 넘겨받지 않아요 → 폰 ⚙ ☁️ 서버 모드를 🔁 이어 매매(또는 off)로 바꾸고 저장한 뒤 앱을 연 채로 두세요 (폰이 넘겨받으면 진행 · SSH 가 끊겨도 설치는 계속):"
        echo "     curl -fsSL $SRC/relay/srv-install.sh | sudo PT_WAIT=180 bash"
        echo "   결과는 다시 접속해서: sudo tail -n 40 /var/log/pt-srv-install.log · 다 끝나면 ⚙ 를 다시 '보기만'으로 · 아니면 보유를 다 팔고 근무를 끈 뒤 돌리세요."
      else
        echo "❌ ☁️ 서버가 매매 주인이에요 (보유·근무 있음) → 지금 다시 깔면 서버 프로그램이 다시 켜지는 1~2분 동안 손절이 안 나가요."
        echo "   폰이 하나 더 있으면: 그 폰에서 근무를 켜서 넘겨받은 뒤(📱 폰) 다시 돌려 주세요."
        echo "   아이폰 하나뿐이면: 이렇게 다시 돌리고 바로 폰 앱으로 가서 설치가 끝날 때까지(새로 준비하느라 몇 분) 연 채로 두세요 (폰이 넘겨받으면 진행 · SSH 가 끊겨도 설치는 계속):"
        echo "     curl -fsSL $SRC/relay/srv-install.sh | sudo PT_WAIT=180 bash"
        echo "   결과는 다시 접속해서: sudo tail -n 40 /var/log/pt-srv-install.log · 아니면 보유를 다 팔고 근무를 끈 뒤 돌리세요."
      fi
      echo "   조용한 시간에 1~2분 손절 공백을 감수하고: curl -fsSL $SRC/relay/srv-install.sh | sudo PT_FORCE=1 bash"
      exit 1
    fi
    [ "$T0" = 0 ] && [ "$BUSY" = server-view ] && echo "⏳ 폰 ⚙ ☁️ 서버 모드가 '보기만'이면 폰이 넘겨받지 않아요 → 🔁 이어 매매(또는 off)로 바꾸고 저장하세요"
    [ "$T0" = 0 ] && [ "$BUSY" != v226 ] && echo "⏳ 매매 주인이 손절을 보고 있어요 · 폰에서 앱을 연 채로 두세요 (설치가 끝날 때까지 몇 분 · 매매 주인 확인은 ${W0}초까지 기다려요)"
    [ "$BUSY" = v226 ] && T0=$W0 && continue
    sleep 5; T0=$((T0 + 5))
  done
}
srv_guard "${PT_WAIT:-0}"

# 🧰 기다리기(sleep)로 막지 않음: 펜스는 v227 폰이 보일 때만 켜짐 (8번) · 전달 서버를 다시 켜는 몇 초는 폰이 다시 시도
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
# 🔁 Caddy 예비 기록 폴더: 전달 서버(Caddy, pt-relay)가 쓰고 runner(pt-srv)는 읽기만 (새 파일도 pt-srv 무리 · 2750)
mkdir -p /var/lib/pt-relay/fence-log
chmod a+x /var/lib/pt-relay
chown -R pt-relay:pt-srv /var/lib/pt-relay/fence-log && chmod 2750 /var/lib/pt-relay/fence-log
find /var/lib/pt-relay/fence-log -type f -exec chmod 640 {} + 2>/dev/null || true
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
# 🔁 v227 반복 검사 4: 새 프로그램은 옆 폴더($DIR.next)에서 먼저 준비 (npm ci · 크롬 시험) → 다 되면 서버 프로그램을 다시 켜기 바로 앞에서 바꿈
#  중간에 실패하면 지금 프로그램(과 node_modules)은 그대로 · 다음 다시 켜기(재부팅·멈춤)에도 예전 것으로 켜짐
NEXT="$DIR.next"
PT_FILES="runner.mjs lib.mjs lease.mjs mirror.mjs synccore.mjs package.json package-lock.json"
rm -rf "$NEXT"; mkdir -p "$NEXT"
for f in $PT_FILES; do mv "$TMPD/$f" "$NEXT/$f"; done
stage_fail() { rm -rf "$NEXT"; echo "❌ $1 → 새 프로그램으로 바꾸지 않았어요 (지금 서버 프로그램은 그대로 · 인터넷 확인 뒤 다시 돌려 주세요)"; exit 1; }
srv_swap() {  # 준비된 새 프로그램으로 바꿈 · 예전 것은 $DIR/.prev 에 (켜지지 않으면 되돌림)
  [ -d "$NEXT" ] || return 0
  # 🔁 v227 반복 검사 6: 바꾸기 전에 새 프로그램이 다 있는지 봄 · 중간에 실패하면 예전 것을 되돌리고 한국어로 알림 (set -e 로 반쯤 바꾼 채 끝나지 않게)
  for f in $PT_FILES node_modules/playwright; do
    [ -e "$NEXT/$f" ] || { echo "❌ 새 프로그램 준비가 덜 됐어요 ($f 없음) → 바꾸지 않았어요 (지금 서버 프로그램은 그대로 · 다시 돌려 주세요)"; exit 1; }
  done
  rm -rf "$DIR/.prev"; mkdir -p "$DIR/.prev"
  SWAP_OK=1
  for f in $PT_FILES node_modules; do
    if [ -e "$DIR/$f" ]; then mv "$DIR/$f" "$DIR/.prev/$f" || { SWAP_OK=''; break; }; fi
    mv "$NEXT/$f" "$DIR/$f" || { SWAP_OK=''; break; }
  done
  if [ -z "$SWAP_OK" ]; then
    for f in $PT_FILES node_modules; do if [ -e "$DIR/.prev/$f" ]; then rm -rf "$DIR/$f"; mv "$DIR/.prev/$f" "$DIR/$f" || true; fi; done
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
  # 🔁 v227 반복 검사 6: 우분투 needrestart 가 라이브러리 업데이트(이 설치의 --with-deps · 매일 자동 업데이트) 뒤 pt-srv 를 몰래 다시 켜지 않게
  #  (서버가 매매 주인일 때 다시 켜지면 그동안 손절이 안 나감 · 다시 켜기는 대표님이 폰으로 넘겨받은 뒤 직접)
  if [ -d /etc/needrestart ] || command -v needrestart >/dev/null 2>&1; then
    mkdir -p /etc/needrestart/conf.d
    printf '%s\n' '# 픽셀 트레이딩: 서버가 매매 주인일 때 손절이 비지 않게 자동으로 다시 켜지 않음' '$nrconf{override_rc}{qr(^pt-srv\.service$)} = 0;' '$nrconf{override_rc}{qr(^pt-relay\.service$)} = 0;' > /etc/needrestart/conf.d/pt.conf
  fi
  nh env NEEDRESTART_MODE=l npx playwright install --with-deps chromium || stage_fail "크롬을 못 받았어요"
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
  echo "❌ 크롬이 안 켜져요. 위 글을 캡처해서 보여 주세요. (Ubuntu 22.04 이상 · 1GB 이상 요금제 권장) · 지금 서버 프로그램은 그대로예요"; exit 1
fi

cd /  # 준비 폴더는 다시 켜기 앞에서 옮겨짐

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
if ! grep -q "respond \"$VER\"" /opt/pt-relay/Caddyfile.new || ! HOME="$CK" XDG_DATA_HOME="$CK" XDG_CONFIG_HOME="$CK" SITE="$(echo "$RIP" | tr . -).sslip.io" RELAY_KEY="$(cat /etc/pt-relay/key)" APP_ORIGIN=https://swryu06.github.io UPSTREAM=https://api.bithumb.com \
    PT_FLAG_DIR=/etc/pt-relay PT_FENCE_DIR=/var/lib/pt-fence PT_RUNNER=127.0.0.1:8790 PT_FB_PORT=8791 PT_TOKEN_FILE=/etc/pt-relay/srv-token PT_FB_LOG="$CK/fallback.log" \
    /opt/pt-relay/caddy validate --config /opt/pt-relay/Caddyfile.new --adapter caddyfile >/dev/null 2>&1; then
  rm -rf "$CK" /opt/pt-relay/Caddyfile.new
  echo "❌ 새 전달 서버 설정이 맞지 않아 예전 설정을 그대로 둡니다 (10분 뒤 다시 돌려 주세요)"; exit 1
fi
rm -rf "$CK"
if cmp -s /opt/pt-relay/Caddyfile.new /opt/pt-relay/Caddyfile; then
  rm -f /opt/pt-relay/Caddyfile.new; echo "설정 그대로"
else
  srv_guard 180  # 🔁 반복 검사 2: 다시 켜기 바로 앞에서 다시 봄
  cp /opt/pt-relay/Caddyfile /opt/pt-relay/Caddyfile.old  # 예전 설정은 .old 로 남김 (못 남기면 여기서 멈춤)
  mv /opt/pt-relay/Caddyfile.new /opt/pt-relay/Caddyfile
  # 진짜 켜졌는지: 40초 안에 펜스 예비(127.0.0.1:8791, 새 설정에만 있음)가 409 로 답하고 · 저절로 다시 켜진 횟수가 늘지 않아야 함
  #  (start.sh 가 IP 를 읽은 뒤 Caddy 를 켜므로 is-active 만으로는 모름)
  systemctl restart pt-relay
  NR0=$(systemctl show -p NRestarts --value pt-relay 2>/dev/null || echo 0)
  UP=''
  for i in $(seq 1 40); do
    sleep 1
    C=$(curl -s -o /dev/null -w '%{http_code}' --max-time 2 http://127.0.0.1:8791/ 2>/dev/null || true)
    NR=$(systemctl show -p NRestarts --value pt-relay 2>/dev/null || echo "$NR0")
    [ "$NR" = "$NR0" ] || break
    if [ "$C" = 409 ] && systemctl is-active --quiet pt-relay; then UP=1; break; fi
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
srv_guard 180  # 🔁 반복 검사 2: 다시 켜기 바로 앞에서 다시 봄 (npm·크롬 받는 사이 서버가 넘겨받았을 수 있음)
srv_swap
systemctl restart pt-srv
OK=''
for i in $(seq 1 40); do
  sleep 3
  if printf 'X-PT-Srv: %s\n' "$TOK" | curl -fsS --max-time 5 -H @- http://127.0.0.1:8790/status >/dev/null 2>&1; then OK=1; break; fi
done
if [ -z "$OK" ]; then
  echo "❌ 서버 프로그램이 안 켜져요. 최근 기록:"; journalctl -u pt-srv -n 15 --no-pager -o cat 2>/dev/null || true
  # 🔁 v227 반복 검사 4: 예전 프로그램이 있으면 되돌려 켬 (손절이 오래 비지 않게)
  if [ -d "$DIR/.prev" ] && [ -f "$DIR/.prev/runner.mjs" ]; then
    for f in $PT_FILES node_modules; do if [ -e "$DIR/.prev/$f" ]; then rm -rf "$DIR/$f"; mv "$DIR/.prev/$f" "$DIR/$f"; fi; done
    systemctl restart pt-srv
    echo "예전 서버 프로그램으로 되돌려 다시 켰어요 · 'sudo pt-srv-status' 로 확인하세요"
  fi
  exit 1
fi
rm -rf "$DIR/.prev"
# 🔁 v227 반복 검사 5: 지금 도는 프로그램의 Playwright 를 크롬 목록(.links)에 적어 둠 (다음 설치의 정리가 이 크롬을 지우지 않게) → 그 뒤 예전 크롬만 정리
if PWP="$DIR/node_modules/playwright-core" && [ -d "$PWP" ] && [ -d "$DIR/browsers" ]; then
  mkdir -p "$DIR/browsers/.links"
  printf '%s' "$PWP" > "$DIR/browsers/.links/$(printf '%s' "$PWP" | sha1sum | cut -c1-40)"
  (cd "$DIR" && env -u PLAYWRIGHT_SKIP_BROWSER_GC timeout 300 npx playwright install chromium >/dev/null 2>&1) || true
fi
if [ -s /etc/pt-srv/secrets.json ]; then START='켜짐'; else START='켜짐 · 키를 넣어야 실전 가능'; fi

# 8) 🔁 펜스 켜기 (서버 프로그램이 답한 뒤 · v227 폰이 보일 때만) · 켜지면 예전 앱(v226 까지)은 주문이 막힘
#  폰 v227 은 펜스가 꺼져 있어도 1분마다 서버에 인사함 → 그걸 본 뒤에만 켬 (최대 5분 기다림 · 못 보면 안 켬)
#  켜지는 순간 아무도 매매 주인이 아니면: 근무·보유가 있는 폰이 바로 받음 · 서버 앱에 보유가 있으면 서버가 받음 (손절이 비지 않게)
say "펜스 켜기 (두 곳에서 같은 계좌로 사지 않게)"
FENCE=''
if [ -f /etc/pt-relay/fence-on ]; then FENCE=1; echo "펜스 이미 켜짐"
else
  echo "📱 폰 앱을 새로 고침(v227 이상)해 5초 보고 바로 이 SSH 화면으로 돌아오세요. 폰이 보이면 펜스를 켭니다 (최대 5분)."
  echo "   (SSH 가 끊기면 다시 접속해서 먼저 결과 보기: sudo tail -n 40 /var/log/pt-srv-install.log → ✅ 가 보이면 sudo pt-fence on → sudo pt-keys → sudo pt-srv-status · ❌ 면 그 글대로)"
  if /usr/local/bin/pt-fence on --wait 300; then FENCE=1; fi
fi
[ -n "$FENCE" ] && echo "급할 때 펜스 끄기: 먼저 폰으로 넘겨받고(📱 폰 표시) 폰·서버 근무를 끈 뒤 → sudo pt-fence off → 매매할 한 곳만 근무 켜기"
echo "서버 프로그램을 끌 땐(다시 시작 포함): 폰 ⚙ ☁️ 서버 모드를 off 로 저장 → 근무 켜기로 넘겨받기(📱 폰 표시) → sudo pt-srv-stop (다시 시작은 --reboot) → 다시 켠 뒤 폰 서버 모드를 🔁 이어 매매로 되돌리기 (off 그대로면 화면을 끄면 아무도 손절을 안 봄)"
echo "   (이어 매매 그대로면 SSH 로 오는 동안 앱이 잠들어 15초 뒤 서버가 다시 넘겨받아요 → 그때 끄면 아무도 손절을 못 내요)"

IP=$(cat /var/lib/pt-relay/ip 2>/dev/null || echo '서버 IP')
if [ -n "$FENCE" ]; then FTXT='펜스 켜짐'; else FTXT='펜스 아직 꺼짐 (폰 혼자 매매)'; fi
cat <<EOF

✅ 24시간 매매 서버 설치 끝 ($START · $FTXT)
서버 IP: $IP

다음 할 일 (순서대로):
 1. sudo pt-keys            ← 빗썸 키 넣기 (이미 넣었으면 건너뜀 · 화면에 안 보임)
 2. 빗썸 → API 관리 → 허용 IP 에 $IP 가 있는지 확인 (출금 권한은 끄기)
 3. 폰 ⚙ 서버 고정 IP 가 $IP 인지 확인
EOF
if [ -z "$FENCE" ]; then echo " 4. 폰 앱 새로 고침(v227 이상) → 앱을 켠 채로 1분 → sudo pt-fence on"; N=5; else N=4; fi
cat <<EOF
 $N. 폰 ⚙ ☁️ 서버 모드 → '🔁 이어 매매 (추천)' → 저장
    (폰 화면이 켜져 있으면 폰이, 꺼지면 1분 뒤 서버가 이어서 매매해요)
EOF
if [ -n "$IPCHANGED" ]; then
  cat <<EOF

⚠ 서버 IP 가 바뀌었어요 ($IP). 이어 매매를 고르기 전에 꼭:
   폰 ⚙ 서버 고정 IP 와 빗썸 허용 IP 를 $IP 로 바꾸세요 (안 바꾸면 서버 주문이 막혀요)
EOF
fi
cat <<EOF

⚠ 라이트세일 고정 IP 는 붙인 채로 두세요 (IP 가 바뀌면 빗썸 주문이 막힘).
⚠ 라이트세일 스냅샷에는 키가 들어 있어요. 남에게 주지 마세요.

상태 보기: sudo pt-srv-status
끄기:     sudo pt-srv-stop  (폰 서버 모드 off + 📱 폰 일 때만 · 다시 시작은 --reboot)
펜스:     sudo pt-fence  (켜기 on · 급할 때 끄기 off)
⚠ 서버가 매매 중(☁️)일 때 끄면 다시 켤 때까지 손절이 안 나가요. 🔁 이어 매매 그대로면 SSH 로 오는 동안 서버가 다시 넘겨받으니 폰 서버 모드를 off 로 바꾼 뒤 끄세요 (sudo reboot 도 같음).
EOF
