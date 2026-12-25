#!/bin/bash
# 🧪 서버 설치 리허설 (도커 · 가짜 키 · 막힌 호스트는 가짜 서버) — 개발용. 대표님 서버와는 상관없음.
#
# 라이트세일 4GB 우분투를 systemd 가 도는 도커 컨테이너로 흉내 내고, 대표님이 브라우저 SSH 에 붙여 넣는 순서
#   (relay/install.sh → relay/srv-install.sh → sudo pt-keys) 를 그대로 돌립니다.
# 진짜로 도는 것: 우분투 apt(프록시), npm ci(registry.npmjs.org), systemd, Caddy, needrestart, 크롬(Playwright), runner, pt-* 도구
# 가짜(stub)로 바꾼 것 (이 환경에서 막힌 호스트 · 한 컨테이너 'REH-stub' 의 HTTPS 서버 · 가짜 CA 를 대상 컨테이너가 믿음):
#   swryu06.github.io   → 이 작업 폴더(또는 REH_PAGES)를 Pages 처럼 보여 줌
#   deb.nodesource.com  → setup_22.x 흉내 (저장소 하나 추가) + nodejs.org 공식 tar 로 만든 nodejs .deb (npm 포함)
#   cdn.playwright.dev  → REH_CDN 폴더 (builds/cft/<ver>/linux64/*.zip · builds/ffmpeg/<n>/ffmpeg-linux.zip)
#   api.bithumb.com     → /v1/accounts 만 (모드: ok · 401 · ip · down) · 그 밖은 빈 답
#   checkip.amazonaws.com → 13.124.119.8 (라이트세일 고정 IP 흉내)
# 키는 모두 가짜: FAKEKEY_REHEARSAL_123 / FAKESECRET_REHEARSAL_789 / FAKETG_REHEARSAL_555 / FAKECLAUDE_REHEARSAL_777 / 전달 FAKERELAY_REHEARSAL_456
#
# 쓰는 법 (root · docker):
#   REH_CDN=/path/to/cdn scripts/rehearse-install.sh up          # 이미지 · 가짜 서버 · 컨테이너 · 전달 서버 설치(install.sh)
#   scripts/rehearse-install.sh install [PT_FORCE=1 …]           # 브라우저 SSH 처럼(as ubuntu · pty) srv-install 한 줄 → 종료 코드 · 화면
#   scripts/rehearse-install.sh keys [AK SK CLAUDE TG CHAT]      # sudo pt-keys 숨김 입력 (빈 칸 = Enter)
#   scripts/rehearse-install.sh trust-chrome                     # 서버 크롬(pt-srv)이 가짜 CA 를 믿게 (실제 서버는 진짜 인증서라 필요 없음)
#   scripts/rehearse-install.sh stub ns ok|403|refuse            # NodeSource 흉내 바꾸기 · stub bithumb ok|401|ip|down
#   scripts/rehearse-install.sh aptlock SEC                      # dpkg lock-frontend 를 SEC 초 동안 잡음 (처음 켠 우분투의 자동 업데이트 흉내)
#   scripts/rehearse-install.sh leak                             # 가짜 키를 파일·저널·/proc·기록 전체에서 찾음
#   scripts/rehearse-install.sh sh 'CMD'                         # 컨테이너 안에서 root 로
#   scripts/rehearse-install.sh down                             # 컨테이너·네트워크·프록시 중계 지우기
# 환경 변수: REH_NAME(pt-reh) · REH_UBUNTU(24.04) · REH_WORK(/tmp/pt-rehearse) · REH_PAGES(이 저장소) · REH_CDN · REH_NODE(v22.x, 기본: 이 컴퓨터 node -v)
#   REH_PROXY(이 컴퓨터의 HTTPS 프록시 · 기본 $HTTPS_PROXY) · REH_PROXY_CA(/root/.ccr/ca-bundle.crt)
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
NAME=${REH_NAME:-pt-reh}
UB=${REH_UBUNTU:-24.04}
WORK=${REH_WORK:-/tmp/pt-rehearse}
PAGES=${REH_PAGES:-$ROOT}
NET=$NAME-net
SUB=${REH_SUBNET:-172.31.77}
STUBIP=$SUB.10 BOXIP=$SUB.20
HOSTS="swryu06.github.io api.bithumb.com deb.nodesource.com rpm.nodesource.com cdn.playwright.dev playwright.download.prss.microsoft.com checkip.amazonaws.com"
PROXY=${REH_PROXY:-${HTTPS_PROXY:-}}
PCA=${REH_PROXY_CA:-/root/.ccr/ca-bundle.crt}
FWDPORT=${REH_FWDPORT:-14077}
mkdir -p "$WORK"
X() { docker exec "$NAME" bash -c "umask 022; $1"; }  # SSH 처럼 umask 022 (docker exec 는 0000)

fwd_up() {  # 컨테이너 → 이 컴퓨터의 프록시 (127.0.0.1 에만 열려 있어 docker 망 입구에 중계)
  [ -n "$PROXY" ] || { echo "REH_PROXY 없음 (apt·npm 이 밖으로 못 나감)"; return 0; }
  local hp=${PROXY#http://}; hp=${hp%/}; local ph=${hp%:*} pp=${hp##*:}
  if [ -f "$WORK/fwd.pid" ] && kill -0 "$(cat "$WORK/fwd.pid")" 2>/dev/null; then return 0; fi
  cat > "$WORK/fwd.cjs" <<JS
const net=require('net');net.createServer(c=>{const u=net.connect($pp,'$ph');c.pipe(u);u.pipe(c);c.on('error',()=>u.destroy());u.on('error',()=>c.destroy());}).listen($FWDPORT,'$SUB.1');
JS
  nohup node "$WORK/fwd.cjs" > "$WORK/fwd.log" 2>&1 & echo $! > "$WORK/fwd.pid"; sleep 0.5
}
CPROXY=http://$SUB.1:$FWDPORT

mk_ca() {  # 가짜 CA + 막힌 호스트들 인증서 (컨테이너만 믿음)
  [ -f "$WORK/ca/leaf.crt" ] && return 0
  mkdir -p "$WORK/ca"; cd "$WORK/ca"
  openssl req -x509 -newkey rsa:2048 -nodes -days 30 -subj "/CN=PT rehearsal fake CA" -keyout ca.key -out ca.crt 2>/dev/null
  openssl req -newkey rsa:2048 -nodes -subj "/CN=rehearsal-stub" -keyout leaf.key -out leaf.csr 2>/dev/null
  printf 'subjectAltName=%s\nbasicConstraints=CA:FALSE\nextendedKeyUsage=serverAuth\n' "$(for h in $HOSTS; do printf 'DNS:%s,' "$h"; done | sed 's/,$//')" > ext
  openssl x509 -req -in leaf.csr -CA ca.crt -CAkey ca.key -CAcreateserial -days 30 -extfile ext -out leaf.crt 2>/dev/null
  cd - >/dev/null
}

mk_nodesource() {  # NodeSource 흉내: setup_22.x + nodejs .deb (nodejs.org 공식 tar · npm 포함)
  local V=${REH_NODE:-$(node -v)} D="$WORK/stub/nodesource"
  [ -f "$D/node_22.x/Packages" ] && return 0
  mkdir -p "$D/node_22.x" "$WORK/nodepkg"
  local T="$WORK/node-$V-linux-x64.tar.xz"
  [ -f "$T" ] || curl -fsSL "https://nodejs.org/dist/$V/node-$V-linux-x64.tar.xz" -o "$T"
  rm -rf "$WORK/nodepkg"; mkdir -p "$WORK/nodepkg/DEBIAN" "$WORK/nodepkg/usr"
  tar xJf "$T" -C "$WORK/nodepkg/usr" --strip-components=1 --exclude='*/README.md' --exclude='*/LICENSE' --exclude='*/CHANGELOG.md'
  local DV="${V#v}-1nodesource1"
  printf 'Package: nodejs\nVersion: %s\nArchitecture: amd64\nMaintainer: rehearsal-stub\nProvides: nodejs-dev, nodejs-doc, nodejs-legacy, npm\nConflicts: nodejs-dev, nodejs-doc, nodejs-legacy, npm\nReplaces: nodejs-dev, nodejs-doc, nodejs-legacy, npm\nDepends: libc6 (>= 2.28), python3-minimal, ca-certificates\nDescription: rehearsal stub of nodesource nodejs\n' "$DV" > "$WORK/nodepkg/DEBIAN/control"
  dpkg-deb --root-owner-group -Zxz -b "$WORK/nodepkg" "$D/node_22.x/nodejs_${DV}_amd64.deb" >/dev/null
  (cd "$D/node_22.x" && dpkg-scanpackages -m . /dev/null > Packages 2>/dev/null || {
    f=$(ls nodejs_*.deb); { dpkg-deb -f "$f"; printf 'Filename: ./%s\nSize: %s\nMD5sum: %s\nSHA256: %s\n\n' "$f" "$(stat -c%s "$f")" "$(md5sum "$f" | cut -d' ' -f1)" "$(sha256sum "$f" | cut -d' ' -f1)"; } > Packages; })
  cat > "$D/setup_22.x" <<'SH'
#!/bin/bash
# REHEARSAL STUB of NodeSource setup_22.x (진짜는 GPG 키도 넣음)
set -e
apt-get update -y >/dev/null
apt-get install -y ca-certificates curl gnupg >/dev/null
echo "deb [trusted=yes] https://deb.nodesource.com/node_22.x ./" > /etc/apt/sources.list.d/nodesource.list
printf 'Package: nodejs\nPin: origin deb.nodesource.com\nPin-Priority: 600\n' > /etc/apt/preferences.d/nodejs
apt-get update -y >/dev/null
echo "[stub nodesource] repo configured"
SH
}

mk_stub_js() {
  cat > "$WORK/stub/stub.cjs" <<'JS'
// 리허설 가짜 서버 (막힌 호스트만) · 모드 파일: /stub/mode/{ns,bithumb}
const https = require('https'), fs = require('fs'), path = require('path');
const S = '/stub', LOG = '/stub/log/stub.log';
const log = s => fs.appendFileSync(LOG, new Date().toISOString() + ' ' + s + '\n');
const mode = (k, d) => { try { return fs.readFileSync('/stub/mode/' + k, 'utf8').trim() || d; } catch { return d; } };
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2', '.sh': 'text/plain' };
const send = (res, c, b, t = 'application/json') => { res.writeHead(c, { 'content-type': t }); res.end(b); };
const file = (res, p) => fs.stat(p, (e, st) => { if (e || !st.isFile()) return send(res, 404, 'not found', 'text/plain'); res.writeHead(200, { 'content-length': st.size, 'content-type': T[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); });
const srv = https.createServer({ key: fs.readFileSync('/stub/ca/leaf.key'), cert: fs.readFileSync('/stub/ca/leaf.crt') }, (req, res) => {
  const host = (req.headers.host || '').split(':')[0], p = decodeURIComponent(new URL(req.url, 'https://x').pathname);
  res.on('finish', () => log(`${req.method} ${host} ${p} -> ${res.statusCode}`));
  if (p.includes('..')) return send(res, 400, 'bad');
  if (host === 'checkip.amazonaws.com') return send(res, 200, '13.124.119.8\n', 'text/plain');
  if (host === 'swryu06.github.io') { const q = p.replace(/^\/Pixel-trading/, ''); let f = path.join(S, 'pages', q); if (q.endsWith('/') || !q) f = path.join(f, 'index.html'); return file(res, f); }
  if (host === 'deb.nodesource.com' || host === 'rpm.nodesource.com') { const m = mode('ns', 'ok'); if (m === '403') return send(res, 403, 'Forbidden', 'text/plain'); if (m === 'refuse') return req.socket.destroy(); return file(res, path.join(S, 'nodesource', p)); }
  if (host === 'cdn.playwright.dev' || host === 'playwright.download.prss.microsoft.com') return file(res, path.join(S, 'cdn', p.replace(/^\/dbazure\/download\/playwright/, '')));
  if (host === 'api.bithumb.com') {
    const m = mode('bithumb', 'ok');
    if (m === 'down') return req.socket.destroy();
    if (p === '/v1/accounts') { if (m === '401') return send(res, 401, JSON.stringify({ error: { name: 'invalid_access_key', message: 'bad key' } })); if (m === 'ip') return send(res, 401, JSON.stringify({ error: { name: 'NotAllowIP', message: 'ip not allowed' } })); return send(res, 200, JSON.stringify([{ currency: 'KRW', balance: '1000000', locked: '0', avg_buy_price: '0', unit_currency: 'KRW' }])); }
    if (p.startsWith('/v1/') || p.startsWith('/public/')) return send(res, 200, p.startsWith('/public/') ? JSON.stringify({ status: '0000', data: {} }) : '[]');
    return send(res, 404, '{}');
  }
  send(res, 404, 'unknown host ' + host, 'text/plain');
});
srv.listen(443, '0.0.0.0', () => log('stub up'));
JS
}

cmd_up() {
  command -v docker >/dev/null || { echo "docker 없음"; exit 1; }
  docker network inspect "$NET" >/dev/null 2>&1 || docker network create --subnet "$SUB.0/24" --gateway "$SUB.1" "$NET" >/dev/null
  fwd_up; mk_ca; mk_nodesource; mkdir -p "$WORK/stub/mode" "$WORK/stub/log"; mk_stub_js
  echo ok > "$WORK/stub/mode/ns"; echo ok > "$WORK/stub/mode/bithumb"
  # 이미지: 라이트세일 우분투 흉내 (systemd · sudo · needrestart · unattended-upgrades · ubuntu 사용자 NOPASSWD)
  mkdir -p "$WORK/img"; cp "$PCA" "$WORK/img/proxy-ca.crt"
  cat > "$WORK/img/Dockerfile" <<DF
FROM ubuntu:$UB
ARG https_proxy
ENV DEBIAN_FRONTEND=noninteractive
COPY proxy-ca.crt /usr/local/share/ca-certificates/zz-proxy.crt
RUN (sed -i 's#http://#https://#g' /etc/apt/sources.list.d/ubuntu.sources 2>/dev/null; sed -i 's#http://#https://#g' /etc/apt/sources.list 2>/dev/null; true) \\
 && printf 'Acquire::https::CAInfo "/usr/local/share/ca-certificates/zz-proxy.crt";\nAcquire::https::Proxy "%s";\n' "\$https_proxy" > /etc/apt/apt.conf.d/99reh-proxy \\
 && apt-get update && apt-get install -y --no-install-recommends ca-certificates && update-ca-certificates \\
 && printf 'Acquire::https::Proxy "%s";\nAcquire::https::Proxy::deb.nodesource.com "DIRECT";\n' "\$https_proxy" > /etc/apt/apt.conf.d/99reh-proxy \\
 && apt-get install -y --no-install-recommends systemd systemd-sysv dbus sudo curl needrestart unattended-upgrades cron iproute2 procps util-linux less python3 xz-utils libnss3-tools gnupg psmisc \\
 && rm -rf /var/lib/apt/lists/* \\
 && (id ubuntu >/dev/null 2>&1 || useradd -m -s /bin/bash ubuntu) && usermod -aG sudo ubuntu && echo 'ubuntu ALL=(ALL) NOPASSWD:ALL' > /etc/sudoers.d/90-cloud-init-users \\
 && systemctl mask getty@.service console-getty.service systemd-logind.service systemd-resolved.service 2>/dev/null; true
STOPSIGNAL SIGRTMIN+3
CMD ["/sbin/init"]
DF
  docker build -q --build-arg https_proxy="$CPROXY" -t "$NAME-img:$UB" "$WORK/img" >/dev/null
  docker rm -f "$NAME" "$NAME-stub" >/dev/null 2>&1 || true
  [ -n "${REH_CDN:-}" ] || echo "⚠ REH_CDN 없음 → 크롬 받기 단계에서 멈춤 (Node·apt·npm 단계 시험만 가능)"
  docker run -d --name "$NAME-stub" --network "$NET" --ip "$STUBIP" -v "$(command -v node)":/usr/local/bin/node:ro \
    -v "$WORK/stub":/stub -v "$WORK/ca":/stub/ca:ro -v "$PAGES":/stub/pages:ro ${REH_CDN:+-v "$REH_CDN":/stub/cdn:ro} \
    --entrypoint /usr/local/bin/node "${REH_STUB_IMG:-ubuntu:24.04}" /stub/stub.cjs >/dev/null  # 이 컴퓨터의 node 를 빌려 씀 (glibc 2.38+ 이미지)
  local H=''; for h in $HOSTS; do H="$H --add-host $h:$STUBIP"; done
  # Caddy 의 인증서 받기(ACME)는 이 환경에서 막힌 호스트 → 프록시로 나가지 않고 바로 실패하게
  for h in acme-v02.api.letsencrypt.org acme-staging-v02.api.letsencrypt.org acme.zerossl.com; do H="$H --add-host $h:127.0.0.2"; done
  H="$H --add-host 13-124-119-8.sslip.io:127.0.0.1"
  docker run -d --name "$NAME" --hostname ip-172-26-7-7 --privileged --cgroupns=host -v /sys/fs/cgroup:/sys/fs/cgroup:rw \
    --memory=4g --memory-swap=4g --tmpfs /run --tmpfs /run/lock --network "$NET" --ip "$BOXIP" $H "$NAME-img:$UB" >/dev/null
  for i in $(seq 1 40); do s=$(docker exec "$NAME" systemctl is-system-running 2>/dev/null || true); case "$s" in running|degraded) break;; esac; sleep 0.5; done
  docker cp "$WORK/ca/ca.crt" "$NAME":/usr/local/share/ca-certificates/zz-rehearsal-fake-ca.crt
  local NP="localhost,127.0.0.1,::1,$(echo $HOSTS | tr ' ' ,),13-124-119-8.sslip.io,acme-v02.api.letsencrypt.org,acme-staging-v02.api.letsencrypt.org,acme.zerossl.com"  # ACME 는 프록시로 안 나가게 · 서버 앱 → 같은 서버의 전달 서버는 프록시 없이 (인증서는 못 받아 연결만 실패)
  X "update-ca-certificates >/dev/null 2>&1
printf 'https_proxy=$CPROXY\nHTTPS_PROXY=$CPROXY\nno_proxy=$NP\nNO_PROXY=$NP\nNODE_EXTRA_CA_CERTS=/etc/ssl/certs/ca-certificates.crt\n' >> /etc/environment
mkdir -p /etc/systemd/system.conf.d
printf '[Manager]\nDefaultEnvironment=\"https_proxy=$CPROXY\" \"HTTPS_PROXY=$CPROXY\" \"no_proxy=$NP\" \"NO_PROXY=$NP\" \"NODE_EXTRA_CA_CERTS=/etc/ssl/certs/ca-certificates.crt\"\n' > /etc/systemd/system.conf.d/zz-reh-proxy.conf
systemctl daemon-reexec"
  # 전달 서버 (앱 ⚙ 의 설치 스크립트 = relay/install.sh · 가짜 전달 비밀번호) · Caddy 는 github.com 에서 진짜로 받음
  sed "s/__RELAY_KEY__/FAKERELAY_REHEARSAL_456/" "$PAGES/relay/install.sh" > "$WORK/relay-install.sh"
  docker cp "$WORK/relay-install.sh" "$NAME":/root/relay-install.sh
  X 'set -a; . /etc/environment; set +a; sh /root/relay-install.sh > /var/log/reh-relay-install.log 2>&1; echo "relay install exit=$?"; sleep 3; systemctl is-active pt-relay; cat /var/lib/pt-relay/ip'
  rm -f "$WORK/relay-install.sh"
}

cmd_install() {  # 대표님처럼: ubuntu 사용자 · pty (script) · curl | sudo bash
  local T=${REH_TAG:-run$(date +%H%M%S)}
  X "cd /home/ubuntu && su ubuntu -c 'set -a; . /etc/environment; set +a; script -qfec \"curl -fsSL https://swryu06.github.io/Pixel-trading/relay/srv-install.sh | sudo $* bash; echo EXIT=\\\$?\" /tmp/reh-$T.tty < /dev/null > /dev/null 2>&1'; cat /tmp/reh-$T.tty | tr -d '\r'" | tee "$WORK/$T.out" | tail -n "${REH_TAIL:-40}"
  echo "(전체: $WORK/$T.out)"
}

cmd_keys() {  # sudo pt-keys 숨김 입력 흉내 (빈 칸 = Enter)
  local A=("${@}"); [ ${#A[@]} -gt 0 ] || A=(FAKEKEY_REHEARSAL_123 FAKESECRET_REHEARSAL_789 FAKECLAUDE_REHEARSAL_777 FAKETG_REHEARSAL_555 12345678)
  printf '%s\n' "${A[@]}" > "$WORK/keys.in"; docker cp "$WORK/keys.in" "$NAME":/tmp/reh-keys.in; rm -f "$WORK/keys.in"
  X "cd /home/ubuntu && su ubuntu -c 'set -a; . /etc/environment; set +a; ( sleep 2; while IFS= read -r v; do printf \"%s\n\" \"\$v\"; sleep 1.2; done < /tmp/reh-keys.in; sleep 20 ) | script -qfec \"sudo pt-keys; echo PTKEYS_EXIT=\\\$?\" /tmp/reh-keys.tty > /dev/null 2>&1'; rm -f /tmp/reh-keys.in; tr -d '\r' < /tmp/reh-keys.tty"
}

cmd_trust_chrome() {  # 가짜 CA 를 서버 크롬(pt-srv 의 NSS)에 (진짜 서버는 GitHub Pages 인증서라 필요 없음 · 리허설에서만)
  X 'D=/var/lib/pt-srv/.pki/nssdb; runuser -u pt-srv -- mkdir -p $D; runuser -u pt-srv -- certutil -d sql:$D -N --empty-password 2>/dev/null || true
cp /usr/local/share/ca-certificates/zz-rehearsal-fake-ca.crt /tmp/rehca.crt; chmod 644 /tmp/rehca.crt
runuser -u pt-srv -- certutil -d sql:$D -A -t "C,," -n reh-fake-ca -i /tmp/rehca.crt; rm -f /tmp/rehca.crt; echo trusted'
}

cmd_leak() {  # 가짜 키 찾기 (파일 · tmpfs · 저널 · /proc cmdline·environ · 셸 기록)
  # 찾는 글자를 쪼개 씀 (이 명령 자신의 명령줄이 /proc 검사에 걸리지 않게)
  X 'PAT="FAKE""KEY_REHEARSAL_123|FAKE""SECRET_REHEARSAL_789|FAKE""TG_REHEARSAL_555|FAKE""CLAUDE_REHEARSAL_777"
echo "--- 파일 (/proc /sys /dev 빼고) ---"; grep -rlaE "$PAT" / --exclude-dir=proc --exclude-dir=sys --exclude-dir=dev 2>/dev/null | while read f; do echo "$f ($(stat -c "%U:%G %a" "$f"))"; done
echo "--- 저널 ---"; journalctl --no-pager -o cat 2>/dev/null | grep -caE "$PAT" || true
echo "--- /proc cmdline·environ ---"; for p in /proc/[0-9]*; do tr "\0" " " < $p/cmdline 2>/dev/null | grep -qaE "$PAT" && echo "CMDLINE $p"; tr "\0" "\n" < $p/environ 2>/dev/null | grep -qaE "$PAT" && echo "ENVIRON $p $(tr "\0" " " < $p/cmdline | cut -c1-60)"; done; true
echo "--- 상태 API ---"; T=$(cat /etc/pt-srv/srv-token 2>/dev/null); printf "X-PT-Srv: %s\n" "$T" | curl -s -H @- --max-time 10 http://127.0.0.1:8790/status | grep -cE "$PAT" || true
echo "--- 전달 비밀번호 (key 파일·secrets.json·Caddy 환경 변수는 설계상) ---"; grep -rlaE "FAKE""RELAY_REHEARSAL_456" / --exclude-dir=proc --exclude-dir=sys --exclude-dir=dev 2>/dev/null | grep -v "^/root/relay-install.sh"
for p in /proc/[0-9]*; do tr "\0" "\n" < $p/environ 2>/dev/null | grep -q "FAKE""RELAY" && echo "RK ENVIRON $p $(tr "\0" " " < $p/cmdline | cut -c1-60)"; done; true'
}

cmd_aptlock() {  # dpkg 잠금 잡기 (unattended-upgrades 흉내)
  X "nohup python3 -c 'import fcntl,time,os; f=open(\"/var/lib/dpkg/lock-frontend\",\"w\"); fcntl.lockf(f,fcntl.LOCK_EX); g=open(\"/var/lib/dpkg/lock\",\"w\"); fcntl.lockf(g,fcntl.LOCK_EX); time.sleep(${1:-60})' >/dev/null 2>&1 & echo lock-held-${1:-60}s"
}

case "${1:-}" in
  up) cmd_up ;;
  install) shift; cmd_install "$@" ;;
  keys) shift; cmd_keys "$@" ;;
  trust-chrome) cmd_trust_chrome ;;
  stub) echo "$3" > "$WORK/stub/mode/$2"; echo "stub $2 = $3" ;;
  aptlock) cmd_aptlock "${2:-60}" ;;
  leak) cmd_leak ;;
  sh) X "$2" ;;
  down) docker rm -f "$NAME" "$NAME-stub" >/dev/null 2>&1 || true; docker network rm "$NET" >/dev/null 2>&1 || true
        [ -f "$WORK/fwd.pid" ] && kill "$(cat "$WORK/fwd.pid")" 2>/dev/null; rm -f "$WORK/fwd.pid"; echo down ;;
  *) sed -n '2,30p' "$0"; exit 1 ;;
esac
