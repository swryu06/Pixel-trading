// 🔁 v227 반복 검사 2회차 (서버 쪽): '끔'(기본) 정책에서도 받아 넣지 못한 폰에게 넘긴 보유를 아무도 안 보는 일이 없게
//  · 서버가 가진 쪽인데 서버 앱이 주인이 아니라고 알면 runner 가 다시 알림 (Caddy 예비 409 등)
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, PH_A as D } from './harness.mjs';
import { takeoverDue, LEASE } from '../../server/lease.mjs';

async function serverHoldsThenGrants(policy) {
  const w = makeWorld({ policy });
  w.clk.add(120e3);
  w.srv.write('state', { positions: [{ id: 'p1', market: 'KRW-XRP', qty: 10, mode: 'live' }], orderIntents: [] });
  w.srv.write('run', { run: true, auto: false, kill: false });
  assert.equal(await w.ctl.takeover('test'), true);
  const r = await w.srvCall('POST', '/lease/request', { dev: D, rev: 0 });
  assert.equal(r.json.state, 'draining');
  await w.ctl.serial(() => w.ctl.freezeAndGrant());
  assert.equal(w.ctl.lease.holder, 'phone');
  return w;
}

for (const policy of ['off', 'handoff']) {
  test(`🔁 반복2: 넘겨받은 폰이 한 번도 받아 넣지 못하고 조용해짐 (${policy}) → 서버가 60초쯤 뒤 다시 받음`, async () => {
    const w = await serverHoldsThenGrants(policy);
    try {
      let back = null;
      for (let s = 1; s <= 600; s++) { await w.tick(1e3); if (w.ctl.lease.holder === 'server') { back = s; break; } }
      assert.ok(back != null && back <= 70, `아무도 손절을 안 본 시간 ${back ?? '>600'}초`);
      if (policy === 'off') assert.equal(w.srv.takeovers.at(-1).scope, 'exit', "'끔' 이면 손절·매도만");
    } finally { w.done(); }
  });

  test(`🔁 반복2: 넘겨받은 폰이 살아 있지만 계속 못 받아 넣음 (${policy}) → 서버가 다시 받음`, async () => {
    const w = await serverHoldsThenGrants(policy);
    try {
      let back = null;
      for (let s = 1; s <= 600; s++) {
        if (s % 10 === 0) await w.srvCall('POST', '/lease/hb', { dev: D, epoch: w.ctl.lease.epoch, visible: true, ready: false, proto: 1 });
        await w.tick(1e3); if (w.ctl.lease.holder === 'server') { back = s; break; }
      }
      assert.ok(back != null && back <= 120, `못 받아 넣은 폰이 손절 주인인 시간 ${back ?? '>600'}초`);
    } finally { w.done(); }
  });
}

test("🔁 반복2: '끔' 에서 받는 중에 잠든 폰 (pending) → 곧바로 다시 받음 · 받아 넣은(ready) 폰은 '끔' 이면 잠들어도 그대로", async () => {
  let w = await serverHoldsThenGrants('off');
  try {
    const s = await w.srvCall('POST', '/lease/sleep', { dev: D, epoch: w.ctl.lease.epoch, idle: true, busy: false, pending: true });
    assert.equal(s.json.counted, true);
    let back = null;
    for (let i = 1; i <= 30; i++) { await w.tick(1e3); if (w.ctl.lease.holder === 'server') { back = i; break; } }
    assert.ok(back != null && back <= 7, `서버가 다시 받기까지 ${back}초`);
  } finally { w.done(); }
  w = await serverHoldsThenGrants('off');
  try {
    await w.srvCall('POST', '/lease/hb', { dev: D, epoch: w.ctl.lease.epoch, visible: true, ready: true, proto: 1 });
    await w.srvCall('POST', '/lease/sleep', { dev: D, epoch: w.ctl.lease.epoch, idle: true, busy: false });
    await w.run(600e3);
    assert.equal(w.ctl.lease.holder, 'phone', "'끔': 받아 넣은 폰은 잠들어도 폰이 주인 (예전 그대로)");
  } finally { w.done(); }
});

test('🔁 반복2: takeoverDue 표 — 끔·보기는 받아 넣은 적 없는 폰만 · 다시 켠 runner 는 가진 폰을 받아 넣었다고 봄', () => {
  const base = { now: 1e9, bootAt: 0, beatAt: 1e9 - LEASE.deadMs - 1, sleepAt: 0, notReadyAt: null, lastHbAt: 1e9, fenceOn: true };
  const l = { holder: 'phone', phase: 'held', policy: 'off', epoch: 3 };
  assert.equal(takeoverDue({ ...base, lease: l, readySeen: false }), 'dead');
  assert.equal(takeoverDue({ ...base, lease: l, readySeen: true }), '');
  assert.equal(takeoverDue({ ...base, lease: l }), '', '모름 (예전 호출) → 예전 그대로');
  assert.equal(takeoverDue({ ...base, beatAt: 1e9, notReadyAt: 1e9 - LEASE.readyMs - 1, lease: l, readySeen: false }), 'notready');
  assert.equal(takeoverDue({ ...base, beatAt: 1e9, sleepAt: 1e9 - 1, sleepPending: true, lease: l, readySeen: false }), 'sleep');
  const w = makeWorld({ policy: 'off' });
  // 🔁 반복4: 받아 넣은 적이 있는 번호(ready.json)만 그대로 봄 · 한 번도 ready 를 못 들은 폰은 아님
  try { w.ctl.persist({ ...w.ctl.lease, holder: 'phone', dev: D, epoch: 5 }); w.ctl.markReady(5); w.ctl.boot(); assert.equal(w.ctl.readyEp, 5); w.ctl.persist({ ...w.ctl.lease, epoch: 6 }); w.ctl.boot(); assert.equal(w.ctl.readyEp, -1); } finally { w.done(); }
});

test('🔁 반복2: 서버가 가진 쪽인데 서버 앱이 주인을 놓음 → runner 가 15초 안에 다시 알림 · 알림 한 번', async () => {
  const w = makeWorld({ policy: 'handoff' });
  try {
    w.clk.add(120e3); w.srv.write('state', { positions: [{ id: 'p1', market: 'KRW-XRP', qty: 1, mode: 'live' }], orderIntents: [] });
    assert.equal(await w.ctl.takeover('test'), true);
    const E = w.ctl.lease.epoch;
    let st = { me: false, canOrder: false };
    w.ctl.app.status = async () => ({ ok: true, lease: { holder: 'server', epoch: E, phase: 'held', ...st } });
    const n0 = w.srv.leaseCalls.length, a0 = w.alerts.length;
    await w.run(16e3);
    const c = w.srv.leaseCalls.slice(n0);
    assert.ok(c.some(x => x.me === true && x.holder === 'server' && x.epoch === E && x.phase === 'held'), '다시 알림');
    assert.equal(w.alerts.length - a0, 1, '알림 한 번');
    st = { me: true, canOrder: true };
    const n1 = w.srv.leaseCalls.length; await w.run(60e3);
    assert.equal(w.srv.leaseCalls.length, n1, '맞으면 아무것도 안 함');
    assert.equal(w.ctl.lease.epoch, E, '번호는 그대로');
  } finally { w.done(); }
});

test('🔁 반복2: srv-install 은 다시 켜기 바로 앞에서도 서버 주인을 다시 봄 · 서버가 주인이어도 보유·근무가 없으면 진행 · 기다리다 폰이 받으면 진행', async () => {
  const { readFileSync, mkdtempSync, writeFileSync, chmodSync, mkdirSync, existsSync, rmSync } = await import('node:fs');
  const { spawnSync } = await import('node:child_process');
  const os = await import('node:os'); const path = await import('node:path');
  const si = readFileSync(new URL('../../relay/srv-install.sh', import.meta.url), 'utf8');
  const d = mkdtempSync(path.join(os.tmpdir(), 'ptr2-')), bin = path.join(d, 'bin'); mkdirSync(bin);
  try {
    const fake = (name, body) => { writeFileSync(path.join(bin, name), '#!/bin/sh\n' + body + '\n'); chmodSync(path.join(bin, name), 0o755); };
    // curl /status: $STATUS 파일 (n 번째 부르면 $STATUS2 로)
    fake('curl', `case "$*" in *8790/status*) n=$(cat "${d}/n" 2>/dev/null || echo 0); n=$((n+1)); echo $n > "${d}/n"; if [ -n "\${STATUS2:-}" ] && [ $n -gt 2 ]; then printf '%s' "$STATUS2"; else printf '%s' "$STATUS"; fi; exit 0 ;; esac; exit 7`);
    fake('sleep', 'exit 0');
    const flag = path.join(d, 'fence-on'); writeFileSync(flag, '');
    const a = si.indexOf('srv_busy() {'), b = si.indexOf('srv_guard "${PT_WAIT:-0}"');
    const fns = 'set -eu\nSRC=x\n' + si.slice(a, b).replaceAll('/etc/pt-relay/fence-on', flag);
    const run = (tail, env) => { if (existsSync(path.join(d, 'n'))) rmSync(path.join(d, 'n')); const r = spawnSync('sh', ['-c', fns + tail + '\necho PASSED'], { env: { PATH: `${bin}:${path.dirname(process.execPath)}:/usr/bin:/bin`, ...env }, encoding: 'utf8' }); return r.stdout + r.stderr; };
    const st = (h, extra = {}) => JSON.stringify({ ok: true, running: true, positions: [{ m: 'KRW-BTC' }], lease: { holder: h, ...(h === 'phone' ? { on: true, policy: 'handoff', beatAgoS: 3 } : {}) }, ...extra }); // 🔁 반복3: 폰 주인은 살아 있음
    assert.doesNotMatch(run('srv_guard 0', { STATUS: st('server') }), /PASSED/);
    assert.match(run('srv_guard 0', { STATUS: st('server') }), /아이폰 하나뿐이면/);
    assert.match(run('srv_guard 0', { STATUS: st('server', { running: false, positions: [] }) }), /PASSED/, '지킬 보유·근무 없음 → 진행');
    assert.doesNotMatch(run('srv_guard 0', { STATUS: st('server', { running: false, positions: [{ m: 'X' }] }) }), /PASSED/);
    assert.match(run('srv_guard 180', { STATUS: st('server'), STATUS2: st('phone') }), /기다려요[\s\S]*PASSED/, '기다리는 사이 폰이 넘겨받음 → 진행');
    assert.doesNotMatch(run('srv_guard 10', { STATUS: st('server') }), /PASSED/, '끝까지 서버 → 멈춤');
    assert.match(run('srv_guard 0', { STATUS: st('server'), PT_FORCE: '1' }), /PASSED/);
  } finally { rmSync(d, { recursive: true, force: true }); }
  // 다시 켜기 바로 앞에서 다시 봄
  const g7 = si.indexOf('srv_guard 180', si.indexOf('# 7)')), r7 = si.indexOf('systemctl restart pt-srv');
  assert.ok(g7 > 0 && g7 < r7 && si.slice(g7, r7).split('\n').length <= 3, '서버 프로그램 다시 켜기 바로 앞');
  const g6 = si.indexOf('srv_guard 180'), m6 = si.indexOf('mv /opt/pt-relay/Caddyfile.new /opt/pt-relay/Caddyfile');
  assert.ok(g6 > 0 && g6 < m6 && m6 - g6 < 300, '전달 서버 새 설정 앞');
});

test('🔁 반복2: 서버에 텔레그램이 없으면 /status 에 tg:false (값은 없음) → 폰 서버 카드·pt-srv-status·pt-keys 가 알림', async () => {
  const L = await import('../../server/lib.mjs');
  const { readFileSync } = await import('node:fs');
  const V = await import('../../app/js/srvview.js');
  const TOKEN = 'T'.repeat(40), SECRET = 'tg-secret-123456789';
  const ctx = tg => ({ token: TOKEN, values: [SECRET], up: () => 5, leaseAt: () => 0, tg: () => tg, bridge: { status: async () => ({ ok: true, running: true, positions: [] }) } });
  for (const tg of [true, false]) {
    const r = await L.handle({ method: 'GET', path: '/status', headers: { 'x-pt-srv': TOKEN } }, ctx(tg));
    assert.equal(r.code, 200); assert.equal(r.json.tg, tg);
    assert.doesNotMatch(JSON.stringify(r.json), new RegExp(SECRET));
  }
  const now = Date.now();
  assert.match(V.srvCardHtml({ ok: true, beatAt: now, tg: false }, { lastOk: now, now }), /서버에 텔레그램이 없어/);
  assert.match(V.srvCardHtml({ ok: true, beatAt: now, tg: true }, { lastOk: now, now }), /텔레그램은 서버가 보내요/);
  assert.match(V.srvCardHtml({ ok: true, beatAt: now }, { lastOk: now, now }), /텔레그램은 서버가 보내요/, '예전 서버 (tg 모름) 는 그대로');
  const rd = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
  assert.match(rd('relay/pt-srv-status'), /o\.tg === false/);
  assert.match(rd('relay/pt-keys'), /텔레그램이 없어 서버가 매매하는 동안/);
  assert.match(rd('server/runner.mjs'), /tg: \(\) => !!tg,/);
});
