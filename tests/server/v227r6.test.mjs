// 🔁 v227 반복 검사 6회차: 설치 스크립트 (셸)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, rmSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

test('🔁 반복6 #7: srv-install — 설치는 한 번에 하나만 (기록 파일을 비우기 전에 잠금 · flock 없어도 · 끝나면 풀림)', async () => {
  const si = read('relay/srv-install.sh');
  assert.ok(si.indexOf('INSTLOCK=') < si.indexOf(': > "$INSTLOG"'), '기록 파일을 비우기 전에 잠금');
  const blk = si.slice(si.indexOf('INSTLOG=/var/log'), si.indexOf('echo "ℹ SSH 가 끊겨도'));
  for (const sh of ['sh', 'bash']) {
    for (const noFlock of [false, true]) {
      const d = mkdtempSync(path.join(os.tmpdir(), 'ptr6l-')), log = path.join(d, 'i.log');
      try {
        let b = blk.replace('INSTLOG=/var/log/pt-srv-install.log', 'INSTLOG=' + log).replace('INSTLOCK=/var/log/pt-srv-install.lock', 'INSTLOCK=' + path.join(d, 'i.lock'));
        if (noFlock) b = b.replace('command -v flock', 'command -v no-such-flock');
        const body = n => 'set -eu\n' + b + `echo ${n}-START\nsleep ${n === 'A' ? 2 : 0}\necho ${n}-DONE\n`;
        const run = n => new Promise(r => { const p = spawn(sh, [], { stdio: ['pipe', 'pipe', 'pipe'] }); let out = ''; p.stdout.on('data', x => { out += x; }); p.on('exit', c => r({ c, out })); p.stdin.end(body(n)); });
        const A = run('A'); await new Promise(r => setTimeout(r, 600));
        const B = await run('B');
        assert.equal(B.c, 1, `${sh} ${noFlock}`); assert.match(B.out, /이미 설치가 돌고 있어요/);
        const a = await A; assert.equal(a.c, 0);
        assert.match(readFileSync(log, 'utf8'), /A-START\n[\s\S]*A-DONE/, '첫 설치 기록이 지워지지 않음');
        const C = await run('C'); assert.equal(C.c, 0, '끝나면 잠금이 풀림'); assert.match(readFileSync(log, 'utf8'), /C-DONE/);
        if (noFlock) assert.ok(!existsSync(path.join(d, 'i.lock.d')), '폴더 잠금 지움');
      } finally { rmSync(d, { recursive: true, force: true }); }
    }
  }
});

test('🔁 반복6 #7: srv-install srv_swap — 새 프로그램이 덜 준비됐거나 바꾸다 실패하면 예전 것을 그대로 두고 한국어로 알림', () => {
  const si = read('relay/srv-install.sh');
  const fn = si.slice(si.indexOf('srv_swap() {'), si.indexOf('for f in pt-keys pt-srv-status pt-fence pt-srv-stop; do'));
  const PT = 'runner.mjs lib.mjs lease.mjs mirror.mjs synccore.mjs package.json package-lock.json';
  for (const kase of ['missing', 'mvfail', 'ok']) {
    const d = mkdtempSync(path.join(os.tmpdir(), 'ptr6s-'));
    try {
      const DIR = path.join(d, 'pt-srv'), NEXT = DIR + '.next', bin = path.join(d, 'bin');
      mkdirSync(path.join(DIR, 'node_modules'), { recursive: true }); mkdirSync(path.join(NEXT, 'node_modules', 'playwright'), { recursive: true }); mkdirSync(bin);
      for (const f of PT.split(' ')) { writeFileSync(path.join(DIR, f), 'OLD'); writeFileSync(path.join(NEXT, f), 'NEW'); }
      writeFileSync(path.join(DIR, 'node_modules', 'OLD'), '');
      if (kase === 'missing') rmSync(path.join(NEXT, 'runner.mjs'));
      // mv 가 새 node_modules 를 옮기다 실패 (다른 설치가 지움 등)
      if (kase === 'mvfail') writeFileSync(path.join(bin, 'mv'), `#!/bin/sh\ncase "$1" in ${NEXT}/node_modules) echo "mv: cannot stat" >&2; exit 1;; esac\nexec /bin/mv "$@"\n`, { mode: 0o755 });
      const r = spawnSync('sh', ['-c', `set -eu\nDIR=${DIR}\nNEXT=${NEXT}\nPT_FILES="${PT}"\n${fn}\nsrv_swap\necho SWAPPED`], { encoding: 'utf8', env: { PATH: `${bin}:/usr/bin:/bin` } });
      if (kase === 'ok') { assert.match(r.stdout, /SWAPPED/, r.stderr); assert.equal(readFileSync(path.join(DIR, 'runner.mjs'), 'utf8'), 'NEW'); assert.ok(existsSync(path.join(DIR, 'node_modules', 'playwright'))); continue; }
      assert.equal(r.status, 1, kase); assert.doesNotMatch(r.stdout, /SWAPPED/); assert.match(r.stdout, /❌/);
      for (const f of PT.split(' ')) assert.equal(readFileSync(path.join(DIR, f), 'utf8'), 'OLD', `${kase} ${f}`);
      assert.ok(existsSync(path.join(DIR, 'node_modules', 'OLD')), kase);
    } finally { rmSync(d, { recursive: true, force: true }); }
  }
});

test('🔁 반복6 #8: srv-install — 우분투 needrestart 가 pt-srv·pt-relay 를 몰래 다시 켜지 않게 (설정 파일 · 이번 설치의 --with-deps 도 목록만)', () => {
  const si = read('relay/srv-install.sh');
  const blk = si.slice(si.indexOf('if [ -d /etc/needrestart ]'), si.indexOf('nh env NEEDRESTART_MODE=l npx playwright install --with-deps')); // 🔁 반복 7: setsid -w (nh) 안에서
  assert.ok(blk.length > 0 && si.indexOf('if [ -d /etc/needrestart ]') < si.indexOf('NEEDRESTART_MODE=l npx playwright install --with-deps chromium'));
  assert.doesNotMatch(si, /\n\s*npx playwright install --with-deps/, '모든 --with-deps 에 NEEDRESTART_MODE=l');
  const d = mkdtempSync(path.join(os.tmpdir(), 'ptr6n-'));
  try {
    mkdirSync(path.join(d, 'etc', 'needrestart'), { recursive: true });
    const r = spawnSync('sh', ['-c', 'set -eu\n' + blk.replaceAll('/etc/needrestart', path.join(d, 'etc', 'needrestart')) + 'echo OK'], { encoding: 'utf8' });
    assert.match(r.stdout, /OK/, r.stderr);
    const conf = path.join(d, 'etc', 'needrestart', 'conf.d', 'pt.conf');
    assert.deepEqual(readdirSync(path.dirname(conf)), ['pt.conf']);
    const perl = spawnSync('perl', ['-e', `our %nrconf; eval do { local(@ARGV, $/) = '${conf}'; <> }; die "Error parsing: $@" if $@; for my $u ('pt-srv.service','pt-relay.service','other.service') { my $v = 1; for my $k (keys %{$nrconf{override_rc}}) { $v = $nrconf{override_rc}{$k} if $u =~ $k; } print "$u=$v\\n"; }`], { encoding: 'utf8' });
    if (perl.error) return; // perl 없음 (글만 봄)
    assert.equal(perl.status, 0, perl.stderr);
    assert.match(perl.stdout, /pt-srv\.service=0\npt-relay\.service=0\nother\.service=1/);
  } finally { rmSync(d, { recursive: true, force: true }); }
});
