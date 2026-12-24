import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, PH_A } from './harness.mjs';
import { fnv2 } from '../../server/synccore.mjs';
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
test('🔁 반복1: multi-chunk state push committed >60s after its first chunk hides a fence-passed phone sell', async () => {
  const w = makeWorld({ policy: 'handoff' });
  // phone A takes the lease
  await w.srvCall('POST', '/lease/hb', { dev: PH_A, visible: true, proto: 1 });
  const g = await w.srvCall('POST', '/lease/request', { dev: PH_A, rev: 0 });
  assert.equal(g.json.state, 'granted');
  const E = w.ctl.lease.epoch;
  const H = { 'x-pt-owner': 'phone', 'x-pt-epoch': String(E), 'x-pt-dev': PH_A };
  // older state commit (single request) long ago
  const st0 = JSON.stringify({ positions: [{ id: 'p1', market: 'KRW-XRP', qty: 10, mode: 'live' }] });
  let r = await w.srvCall('POST', '/sync/push', { items: [{ k: 'state', e: E, s: 1, kind: 'full', raw: st0, h: fnv2(st0) }] }, H);
  w.clk.add(30e3);
  // T1: phone snapshots state (still holding p1) and starts a 2-chunk batch
  const raw = st0, half = Math.floor(raw.length / 2);
  r = await w.srvCall('POST', '/sync/push', { batch: 'bigbatch1', i: 0, n: 2, items: [{ k: 'state', e: E, s: 2, kind: 'full', raw: raw.slice(0, half), h: fnv2(raw), part: 0, parts: 2 }] }, H);
  assert.equal(r.json.done, false);
  // T1+5s: phone stop-loss sell passes the fence (journaled)
  w.clk.add(5e3);
  const f = w.ctl.fence({ ...H, 'x-pt-side': 'ask', 'x-forwarded-method': 'POST', 'x-forwarded-uri': '/v1/orders', 'x-pt-ord': b64({ s: 'ask', m: 'KRW-XRP', t: 'market', v: 10, ct: w.clk.now(), i: 'sellit1' }) });
  assert.equal(f.code, 200);
  // slow network / brief suspension: last chunk lands 70s after the first
  w.clk.add(65e3);
  r = await w.srvCall('POST', '/sync/push', { batch: 'bigbatch1', i: 1, n: 2, items: [{ k: 'state', e: E, s: 2, kind: 'full', raw: raw.slice(half), h: fnv2(raw), part: 1, parts: 2 }] }, H);
  assert.equal(r.json.done, true);
  // phone dies now; what the server would hand its app on takeover
  const fi = w.ctl.journalIntents(E + 1);
  assert.ok(fi.some(j => j.ord?.s === 'ask'), 'the sell that passed the fence after the snapshot must be handed over');
});

// 🔁 반복1: 채팅 번호(숫자만)·서버 주소로 거울 값을 가리면 숫자 속이 *** 가 되어 보유 기록이 깨진 JSON 이 됨
test('🔁 반복1: mirror masking never breaks JSON numbers (tgChat/relayIP are not masks; masking only inside strings)', async () => {
  const L = await import('../../server/lib.mjs');
  const { Mirror } = await import('../../server/mirror.mjs');
  const { mkdtempSync, readFileSync } = await import('node:fs');
  const os = await import('node:os'); const path = await import('node:path');
  const o = { bithumbKey: 'k'.repeat(32), bithumbSecret: 's'.repeat(32), tgToken: '123456:' + 'A'.repeat(35), tgChat: '81234567', relayKey: 'r'.repeat(20), relayIP: '3.35.12.40' };
  const masks = L.maskValues(o);
  assert.ok(!masks.includes('81234567') && !masks.includes('3.35.12.40'));
  assert.ok(masks.includes('k'.repeat(32)) && masks.includes('123456:' + 'A'.repeat(35)));
  // 겹방어: 숫자만 된 값까지 가리는 redact 를 줘도 JSON 은 그대로 (글자 칸 안만 가림)
  const all = L.secretValues(o);
  const m = new Mirror(mkdtempSync(path.join(os.tmpdir(), 'mr1-')), { strip: x => L.stripSecrets(x), redact: s => L.redactValues(s, all.flatMap(v => [v, JSON.stringify(v).slice(1, -1)])) }).load();
  const state = JSON.stringify({ positions: [{ id: 'p1', market: 'KRW-XRP', entry: 812.34567, volume: 0.81234567, openedAt: 1766581234567, note: 'key ' + 'k'.repeat(32) }] });
  const r = m.commit([{ k: 'state', e: 1, s: 1, kind: 'full', raw: state, h: fnv2(state) }], { owner: 'phone', epoch: 1 });
  assert.equal(r.acked.state, 1);
  const got = JSON.parse(m.get('state'));
  assert.equal(got.positions[0].volume, 0.81234567);
  assert.equal(got.positions[0].openedAt, 1766581234567);
  assert.ok(!m.get('state').includes('k'.repeat(32)), 'real key still masked');
  assert.equal(fnv2(m.get('state')), m.info('state').h);
  // 상태 응답: 숫자에 채팅 번호가 들어 있어도 안 깨짐
  const st = L.sanitizeStatus({ ok: true, krw: 81234567, msg: 'x ' + 'k'.repeat(32) }, all);
  assert.equal(st.krw, 81234567);
  assert.ok(!JSON.stringify(st).includes('k'.repeat(32)));
  // runner 는 거울·상태에 maskValues 를 씀
  const run = readFileSync(new URL('../../server/runner.mjs', import.meta.url), 'utf8');
  assert.match(run, /redact: s => redactValues\(s, masks\.flatMap/);
  assert.match(run, /values: masks, token/);
});

// 🔁 반복1: 넘겨 달라던 폰이 받아 넣기 전에 잠듦 (pending) → 서버가 멈춤을 풀거나, 이미 얼려 넘겼으면 바로 다시 받음
test('🔁 반복1: pending sleep while draining → undrain; while freezing → grant then immediate retake (no 60s gap)', async () => {
  const { PH_A: D } = await import('./harness.mjs');
  // (1) 멈춤 중
  let w = makeWorld({ policy: 'handoff' });
  try {
    w.clk.add(120e3); w.srv.write('state', { positions: [], orderIntents: [] }); assert.equal(await w.ctl.takeover('test'), true);
    const ph = w.phone(); await ph.hb();
    const r = await w.srvCall('POST', '/lease/request', { dev: D, rev: 0 });
    assert.equal(r.json.state, 'draining'); assert.equal(w.ctl.lease.phase, 'draining');
    const s = await w.srvCall('POST', '/lease/sleep', { dev: D, epoch: 0, idle: true, busy: false, pending: true });
    assert.equal(s.json.counted, true);
    await w.ctl.serial(async () => {});
    assert.equal(w.ctl.lease.holder, 'server'); assert.equal(w.ctl.lease.phase, 'held');
    assert.ok(w.srv.leaseCalls.at(-1).me, '서버 앱이 계속 매매');
    // 깨어 다시 부탁하면 막히지 않음
    const r2 = await w.srvCall('POST', '/lease/request', { dev: D, rev: 0 });
    assert.equal(r2.json.state, 'draining');
  } finally { w.done(); }
  // (2) 얼리는 중 (넘겨주기가 이미 줄에 있음)
  w = makeWorld({ policy: 'handoff' });
  try {
    w.clk.add(120e3); w.srv.write('state', { positions: [{ id: 'p1', market: 'KRW-XRP', qty: 10, mode: 'live' }], orderIntents: [] }); w.srv.write('run', { run: true, auto: false, kill: false }); assert.equal(await w.ctl.takeover('test'), true);
    const E0 = w.ctl.lease.epoch;
    const ph = w.phone(); await ph.hb();
    await w.srvCall('POST', '/lease/request', { dev: D, rev: 0 });
    const p = w.ctl.serial(() => w.ctl.freezeAndGrant());
    await w.srvCall('POST', '/lease/sleep', { dev: D, epoch: E0, idle: true, busy: false, pending: true });
    await p; await w.ctl.serial(async () => {});
    assert.equal(w.ctl.lease.holder, 'phone', '이미 넘겨줌');
    let back = null;
    for (let s = 1; s <= 30; s++) { await w.tick(1e3); if (w.ctl.lease.holder === 'server') { back = s; break; } }
    assert.ok(back != null && back <= 7, `서버가 다시 받기까지 ${back}초`);
    assert.match(w.ctl.lease.grants.at(-1).why, /T2-sleep/);
  } finally { w.done(); }
});

// 🔁 반복1: 설치 다시 돌리기 · pt-keys 가 ☁️ 서버가 주인일 때 서버 프로그램을 다시 켜지 않음 (켜는 동안 손절이 안 나감)
test('🔁 반복1: srv-install stops when the server holds (fence on) · pt-keys only restarts when the runner does not answer, never while the server holds', async () => {
  const { readFileSync, mkdtempSync, writeFileSync, chmodSync, mkdirSync } = await import('node:fs');
  const { spawnSync } = await import('node:child_process');
  const os = await import('node:os'); const path = await import('node:path');
  const ROOT = new URL('../../', import.meta.url).pathname;
  const read = f => readFileSync(path.join(ROOT, f), 'utf8');
  const d = mkdtempSync(path.join(os.tmpdir(), 'ptr1-')), bin = path.join(d, 'bin');
  mkdirSync(bin);
  const fake = (name, body) => { writeFileSync(path.join(bin, name), '#!/bin/sh\n' + body + '\n'); chmodSync(path.join(bin, name), 0o755); };
  // curl: /status → $STATUS · /cmd → $CMD (비면 답 없음)
  fake('curl', `case "$*" in *8790/status*) [ -n "\${STATUS:-}" ] && printf '%s' "$STATUS" && exit 0; exit 7 ;; *8790/cmd*) [ -n "\${CMD:-}" ] && printf '%s' "$CMD" && exit 0; exit 7 ;; esac; exit 7`);
  fake('systemctl', `echo "systemctl $*" >> "${d}/calls"; [ "$1" = is-active ] && exit 0; exit 0`);
  const nodeDir = path.dirname(process.execPath);
  const fsMod = await import('node:fs');
  const calls = path.join(d, 'calls');
  const run = (script, env) => {
    if (fsMod.existsSync(calls)) fsMod.unlinkSync(calls);
    const r = spawnSync('sh', ['-c', script], { env: { PATH: `${bin}:${nodeDir}:/usr/bin:/bin`, ...env }, encoding: 'utf8' });
    return { code: r.status, out: r.stdout + r.stderr, calls: fsMod.existsSync(calls) ? fsMod.readFileSync(calls, 'utf8') : '' };
  };
  const st = h => JSON.stringify({ ok: true, lease: { holder: h, ...(h === 'phone' ? { on: true, policy: 'handoff', beatAgoS: 3 } : {}) } }); // 🔁 반복3: 폰 주인은 살아 있음 (10초 소식)
  // srv-install 앞부분 (멈추기 검사)
  const si = read('relay/srv-install.sh');
  const a = si.indexOf('# 🔁 v227 반복 검사: ☁️ 서버가 매매 주인이면 멈춤'), b = si.indexOf('# 🧰 기다리기(sleep)로 막지 않음');
  assert.ok(a > 0 && b > a && a < si.indexOf('# 0) 공인 IP'), '설치 검사는 무엇이든 바꾸기 전에');
  const flag = path.join(d, 'fence-on'); writeFileSync(flag, '');
  const guard = 'SRC=x\n' + si.slice(a, b).replaceAll('/etc/pt-relay/fence-on', flag) + '\necho PASSED';
  let r = run(guard, { STATUS: st('server') });
  assert.equal(r.code, 1); assert.match(r.out, /서버가 매매 주인이에요/); assert.doesNotMatch(r.out, /PASSED/);
  assert.match(run(guard, { STATUS: st('server'), PT_FORCE: '1' }).out, /PASSED/, 'PT_FORCE=1 이면 진행');
  assert.match(run(guard, { STATUS: st('phone') }).out, /PASSED/);
  assert.match(run(guard, {}).out, /PASSED/, '서버 프로그램이 답이 없으면 진행 (어차피 아무도 안 봄)');
  fsMod.unlinkSync(flag);
  assert.match(run(guard, { STATUS: st('server') }).out, /PASSED/, '펜스 꺼짐 → v226 그대로');
  // pt-keys 끝부분
  const pk = read('relay/pt-keys');
  const tail = pk.slice(pk.indexOf('TOK=$(cat /etc/pt-srv/srv-token'), pk.lastIndexOf('esac') + 4);
  r = run(tail, { CMD: '{"ok":true,"msg":"키 다시 읽음"}', STATUS: st('server') });
  assert.doesNotMatch(r.calls, /restart/); assert.match(r.out, /새 키를 읽음/);
  r = run(tail, { CMD: '{"ok":true,"msg":"앱이 켜지면 넣어요"}', STATUS: st('server') });
  assert.doesNotMatch(r.calls, /restart/, '앱이 다시 열리는 중 → 다시 켜지 않음');
  r = run(tail, { CMD: '{"ok":true,"msg":"앱이 답 없음"}', STATUS: st('server') });
  assert.doesNotMatch(r.calls, /restart/, '☁️ 서버가 주인 → 다시 켜지 않음'); assert.match(r.out, /넘겨받은 뒤/);
  r = run(tail, { CMD: '{"ok":true,"msg":"앱이 답 없음"}', STATUS: st('phone') });
  assert.match(r.calls, /restart pt-srv/);
  r = run(tail, {});
  assert.match(r.calls, /restart pt-srv/, '서버 프로그램이 답이 없을 때만 다시 켬');
});
