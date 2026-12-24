// 🔁 v227 반복 검사 5회차 (진짜 Caddy · 장애 시험 장치)
import test from 'node:test';
import assert from 'node:assert/strict';
import { World, SKIP, sleep } from './chaos-rig.mjs';

test('🔁 반복5 #2: runner 가 deadMs 보다 오래 멈췄다 깨어나도(SIGSTOP) 살아 있는 폰을 죽음(T2-dead)으로 보고 빼앗지 않음 · 멈춘 동안 매수는 막힘', { skip: SKIP, timeout: 120e3 }, async () => {
  const w = await new World().start();
  let ph;
  try {
    await sleep(w.cfg.bootGraceMs + 500);
    ph = w.phone(); await ph.hb(); await ph.request();
    ph.write('run', { run: true }); ph.write('state', { positions: [], orderIntents: [] }); await ph.pushAll();
    ph.startBeat(); await sleep(1500);
    const ep0 = w.lease().epoch;
    w.stopRunner();
    const b = await ph.buy('KRW-SOL', 'I-stall');
    assert.equal(b.why, 'pt_nobuy');
    await sleep(w.cfg.deadMs + 2000);
    w.contRunner();
    await sleep(3000);
    const l = w.lease();
    assert.equal(l.holder, 'phone', JSON.stringify(l.grants.slice(-2)));
    assert.equal(l.epoch, ep0);
    assert.ok(!l.grants.some(g => /^T2/.test(g.why)), JSON.stringify(l.grants));
    assert.deepEqual(w.bit.log.filter(x => x.market === 'KRW-SOL'), []);
  } finally { if (ph) ph.beating = false; await w.stop(); }
});

// ── 설치 스크립트 (셸)
import { readFileSync, mkdtempSync, mkdirSync, rmSync, readdirSync, existsSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

test('🔁 반복5 #6: srv-install — SSH 가 끊겨도(HUP · 화면 없어짐) 끝까지 돌고 기록 파일에 남김 (curl | bash 처럼 입력으로 읽어도)', async () => {
  const si = read('relay/srv-install.sh');
  const d = mkdtempSync(path.join(os.tmpdir(), 'ptr5h-')), log = path.join(d, 'i.log');
  try {
    const blk = si.slice(si.indexOf('INSTLOG=/var/log'), si.indexOf('echo "ℹ SSH 가 끊겨도')).replace('INSTLOG=/var/log/pt-srv-install.log', 'INSTLOG=' + log);
    assert.ok(si.indexOf('INSTLOG=/var/log') < si.indexOf('srv_guard "${PT_WAIT:-0}"'), '맨 앞에서');
    for (const sh of ['sh', 'bash']) {
      for (const guard of [true, false]) {
        rmSync(log, { force: true });
        const body = 'set -eu\n' + (guard ? blk : '') + 'echo STEP1\nsleep 1\necho STEP2\nsleep 1\necho DONE\n';
        const p = spawn(sh, [], { stdio: ['pipe', 'pipe', 'pipe'], detached: true });
        p.stdin.end(body); let out = ''; p.stdout.on('data', x => { out += x; });
        const ex = new Promise(r => p.on('exit', (c, s) => r({ c, s })));
        await new Promise(r => setTimeout(r, 400));
        p.stdout.destroy(); p.stderr.destroy(); try { process.kill(-p.pid, 'SIGHUP'); } catch { /* 이미 끝 */ }
        const { c, s } = await ex;
        if (guard) {
          assert.equal(c, 0, `${sh}: ${s}`); assert.match(readFileSync(log, 'utf8'), /STEP1\nSTEP2\nDONE/); assert.match(out, /STEP1/, '화면에도 보여 줌');
        } else assert.equal(s, 'SIGHUP', '대조: 없으면 끊김');
      }
    }
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('🔁 반복5 #5: srv-install — 준비 폴더에서 크롬을 받을 때 Playwright 가 지금 도는 크롬을 지우지 않음 (GC 끔) · 바꾼 뒤 지금 프로그램을 크롬 목록에 적고 나서만 정리', () => {
  const si = read('relay/srv-install.sh');
  const iGc = si.indexOf('export PLAYWRIGHT_SKIP_BROWSER_GC=1'), iInst = si.indexOf('npx playwright install'), iChrome = si.indexOf('크롬 켜지는지 시험');
  assert.ok(iGc > 0 && iGc < iInst && iGc < iChrome, 'GC 끄기가 크롬 받기·시험보다 먼저');
  const iOk = si.indexOf('rm -rf "$DIR/.prev"\n'), iLink = si.indexOf('browsers/.links'), iGcOn = si.indexOf('env -u PLAYWRIGHT_SKIP_BROWSER_GC');
  assert.ok(iOk > 0 && iOk < iLink && iLink < iGcOn, '켜진 걸 확인한 뒤 · 목록에 적고 · 정리');
  assert.ok(!/PLAYWRIGHT_SKIP_BROWSER_GC/.test(si.slice(iOk + 1, iLink)));
  // 목록 파일 이름 = Playwright 의 sha1(패키지 경로)
  const d = mkdtempSync(path.join(os.tmpdir(), 'ptr5g-'));
  try {
    const DIR = path.join(d, 'pt-srv'); mkdirSync(path.join(DIR, 'node_modules', 'playwright-core'), { recursive: true }); mkdirSync(path.join(DIR, 'browsers'));
    const blk = si.slice(si.indexOf('if PWP="$DIR/node_modules/playwright-core"'), si.indexOf('if [ -s /etc/pt-srv/secrets.json ]'));
    const bin = path.join(d, 'bin'); mkdirSync(bin); spawnSync('sh', ['-c', `printf '#!/bin/sh\\necho "$PLAYWRIGHT_SKIP_BROWSER_GC" > ${d}/gcenv\\n' > ${bin}/npx; chmod +x ${bin}/npx`]);
    const r = spawnSync('sh', ['-c', `set -eu\nDIR=${DIR}\nexport PLAYWRIGHT_SKIP_BROWSER_GC=1\n` + blk + 'echo OK'], { encoding: 'utf8', env: { PATH: `${bin}:/usr/bin:/bin` } });
    assert.match(r.stdout, /OK/, r.stderr);
    const pkg = path.join(DIR, 'node_modules', 'playwright-core');
    const name = createHash('sha1').update(pkg).digest('hex');
    assert.deepEqual(readdirSync(path.join(DIR, 'browsers', '.links')), [name]);
    assert.equal(readFileSync(path.join(DIR, 'browsers', '.links', name), 'utf8'), pkg);
    assert.equal(readFileSync(path.join(d, 'gcenv'), 'utf8').trim(), '', '정리할 때만 GC 켬');
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('🔁 반복5 #7: srv-install — 처음 검사에서 멈출 때 아이폰 하나뿐인 대표님이 실제로 할 수 있는 방법(PT_WAIT=180 로 돌리고 앱으로)을 알려 줌', () => {
  const si = read('relay/srv-install.sh');
  const g = si.slice(si.indexOf('srv_guard() {'), si.indexOf('srv_guard "${PT_WAIT:-0}"'));
  assert.equal((g.match(/sudo PT_WAIT=180 bash/g) || []).length, 4, '폰 · 서버 · 서버(보기만 · 반복 12) · 모름(반복 7) 모두');
  assert.doesNotMatch(g, /폰에서 앱을 연 채로 두면\(넘겨받은 뒤 설치가 끝날 때까지 1~2분\) 진행해요/);
  const rd = read('server/README.md');
  assert.match(rd, /PT_WAIT=180/); assert.doesNotMatch(rd, /폰을 열어 넘겨받은 뒤\(📱 폰\) 다시 돌리세요/);
});
