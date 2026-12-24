// ☁️ v228 ModeCtl: 켜기(ON)·끄기(OFF) 두 절차 · 실패 하나하나 · 다시 켜짐 · 바깥에서 비트가 바뀜 · 예전 설치
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { makeWorld, partsOf, ST, POS, SID, SID2, SID3, KEYS, FENCE_TOK } from './harness.mjs';
import { legacyDecide, manifestHash, phoneLogEntry } from '../../server/mode.mjs';
import { fnv2 } from '../../server/synccore.mjs';

const items = (pos = [POS('KRW-XRP')]) => ({ state: ST(pos), run: JSON.stringify({ run: true, auto: true, kill: false }), settings: JSON.stringify({ mode: 'live', minConfidence: 71 }), journal: JSON.stringify([{ at: 1, m: 'KRW-BTC', pnl: 10 }]), preds: JSON.stringify([{ id: 1 }]) });
const modeJson = w => JSON.parse(readFileSync(path.join(w.lib, 'mode.json'), 'utf8'));
const staging = w => { try { return readdirSync(path.join(w.mirror.dir, 'staging')).filter(x => x.startsWith('mig-')); } catch { return []; } };

test('ON: 준비 → 조각 → 확정 → 비트 · mode.json · 앱 받기·근무 · 사본 · 같은 sid 두 번은 그대로', async () => {
  const w = makeWorld();
  const r = await w.phoneOn(SID, items());
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.mode, 'on');
  assert.ok(existsSync(w.flag));
  assert.deepEqual(JSON.parse(readFileSync(w.flag, 'utf8')).sid, SID);
  assert.equal(modeJson(w).mode, 'on'); assert.equal(modeJson(w).phase, 'idle');
  assert.equal(w.app.modeOn, true); assert.equal(w.app.running, true); assert.equal(w.app.auto, true);
  assert.equal(w.app.state().positions[0].market, 'KRW-XRP');
  assert.equal(JSON.parse(w.app.store.get('settings')).bithumbKey, KEYS.bithumbKey, '서버 키는 그대로');
  assert.equal(JSON.parse(w.app.store.get('settings')).minConfidence, 71, '폰 설정 받음');
  assert.ok(w.mirror.get('state').includes('KRW-XRP'), '서버 사본');
  assert.ok(!w.mirror.get('settings').includes(KEYS.bithumbKey));
  assert.deepEqual(staging(w), [], '조각 정리');
  assert.ok(w.frames.some(f => f.t === 'mode' && f.d.on === true));
  const again = await w.ctl.commitOn({ sid: SID, manifest: { state: fnv2(items().state) }, stateH: fnv2(items().state) });
  assert.deepEqual([again.ok, again.mode], [true, 'on']);
  assert.equal((await w.ctl.prep({ dir: 'on', sid: SID })).ok, true, '같은 sid 다시 준비 = 켜짐 그대로');
  assert.equal((await w.ctl.prep({ dir: 'on', sid: SID2 })).why, 'mode');
});

test('ON-1 거절: 모양 틀림 · 예전 앱(proto) · 키 없음 · 너무 큼 · 다른 sid 진행 중 = busy (아무것도 안 바뀜)', async () => {
  const w = makeWorld();
  assert.equal((await w.ctl.prep({ dir: 'on', sid: 'xyz' })).why, 'badsid');
  w.app.proto = 1;
  assert.equal((await w.ctl.prep({ dir: 'on', sid: SID })).why, 'old');
  w.app.proto = 2;
  w.ctl.d.hasKeys = () => false;
  const nk = await w.ctl.prep({ dir: 'on', sid: SID });
  assert.equal(nk.why, 'nokeys'); assert.match(nk.msg, /키/);
  w.ctl.d.hasKeys = () => true;
  assert.equal((await w.ctl.prep({ dir: 'on', sid: SID, est: 300 << 20 })).why, 'toolarge');
  assert.equal(w.ctl.m.phase, 'idle'); assert.ok(!existsSync(w.flag));
  assert.equal((await w.ctl.prep({ dir: 'on', sid: SID })).ok, true);
  assert.equal((await w.ctl.prep({ dir: 'on', sid: SID2 })).why, 'busy');
  assert.equal((await w.ctl.prep({ dir: 'off', sid: SID2 })).why, 'mode', '꺼짐에서 끄기 준비는 거절');
  w.clk.add(31 * 60e3);
  assert.equal((await w.ctl.prep({ dir: 'on', sid: SID2 })).ok, true, '30분 지난 준비는 새 sid 가 가져감');
});

test('ON-2: 지문 틀림 → mismatch(need) · 빠진 조각 → 확정 need · have 로 이어 보내기 · 키 값이 섞이면 멈춤', async () => {
  const w = makeWorld();
  await w.ctl.prep({ dir: 'on', sid: SID });
  const big = JSON.stringify(Array.from({ length: 6000 }, (_, i) => ({ id: i, x: Math.random().toString(36) })));
  const parts = partsOf(SID, 'preds', big);
  assert.ok(parts.length >= 2, '여러 조각');
  assert.ok(parts.every(p => Buffer.byteLength(JSON.stringify(p)) <= 48 * 1024), '조각 본문 ≤ 48KB');
  const bad = await w.ctl.put({ ...parts[0], n: 1, h: fnv2('other') });
  assert.equal(bad.why, 'mismatch'); assert.deepEqual(bad.need, ['preds']);
  await w.ctl.put(parts[0]);
  const st = ST([POS('KRW-ETH')]);
  for (const p of partsOf(SID, 'state', st)) await w.ctl.put(p);
  const c = await w.ctl.commitOn({ sid: SID, manifest: { state: fnv2(st), preds: fnv2(big) }, stateH: fnv2(st) });
  assert.equal(c.why, 'need'); assert.deepEqual(c.need, ['preds']);
  assert.ok(!existsSync(w.flag));
  assert.deepEqual(w.ctl.have({ sid: SID }).have, { state: fnv2(st) });
  for (const p of parts.slice(1)) await w.ctl.put(p);
  assert.equal(w.ctl.have({ sid: SID }).have.preds, fnv2(big));
  const leak = JSON.stringify({ note: 'key ' + KEYS.bithumbSecret });
  const lr = await w.ctl.put(partsOf(SID, 'notes', leak)[0]);
  assert.equal(lr.why, 'mismatch'); assert.match(lr.msg, /키가 섞여/);
  const ftl = await w.ctl.put(partsOf(SID, 'notes2', JSON.stringify({ t: FENCE_TOK }))[0]);
  assert.match(ftl.msg, /키가 섞여/, 'fenceTok 도');
  assert.equal((await w.ctl.put({ ...partsOf(SID, 'srvOn', '{}')[0] })).why, 'mismatch', '장치마다 다른 키는 안 받음');
  assert.equal((await w.ctl.put({ ...partsOf(SID2, 'state', st)[0] })).why, 'badsid');
  assert.equal((await w.ctl.commitOn({ sid: SID, manifest: { state: fnv2(st), preds: fnv2(big) }, stateH: fnv2(st) })).ok, true);
  assert.equal(w.app.store.get('preds'), big);
});

test('ON-4 실패: 앱 받은 지문 다름 · 앱 죽음 → 비트 없음 · 앱 쉼 · 폰은 그대로 주인 (다시 보내면 됨)', async () => {
  const w = makeWorld();
  w.app.fail.adopt = 'bad';
  const r = await w.phoneOn(SID, items());
  assert.equal(r.why, 'mismatch'); assert.ok(r.need.includes('state'));
  assert.ok(!existsSync(w.flag)); assert.equal(w.app.running, false); assert.equal(modeJson(w).mode, 'off');
  w.app.fail.adopt = 'throw';
  const r2 = await w.ctl.commitOn({ sid: SID, manifest: Object.fromEntries(Object.entries(items()).map(([k, v]) => [k, fnv2(v)])), stateH: fnv2(items().state) });
  assert.equal(r2.why, 'mismatch'); assert.ok(!existsSync(w.flag));
  w.app.fail.adopt = null;
  const r3 = await w.ctl.commitOn({ sid: SID, manifest: Object.fromEntries(Object.entries(items()).map(([k, v]) => [k, fnv2(v)])), stateH: fnv2(items().state) });
  assert.equal(r3.ok, true, '조각이 남아 있어 바로 다시');
  const r4 = await makeWorld().ctl.commitOn({ sid: SID, manifest: { state: 'x' }, stateH: 'y' });
  assert.equal(r4.why, 'badsid', '준비 없이 확정 = 거절');
});

test('ON-4: 비트 쓰기 실패(EIO) → busy · 비트 없음 · 앱 쉼 / 비트 뒤 근무 켜기 실패 → ok + warn + 알림 (비트 그대로)', async () => {
  const w = makeWorld();
  const blocker = path.join(w.root, 'notadir'); writeFileSync(blocker, 'x');
  const realFlag = w.ctl.d.flagFile;
  w.ctl.d.flagFile = path.join(blocker, 'mode-on');
  const r = await w.phoneOn(SID, items());
  assert.equal(r.why, 'busy'); assert.match(r.msg, /디스크/);
  assert.equal(w.app.running, false); assert.equal(w.ctl.m.mode, 'off');
  w.ctl.d.flagFile = realFlag;
  w.app.fail.start = 'throw';
  const r2 = await w.ctl.commitOn({ sid: SID, manifest: Object.fromEntries(Object.entries(items()).map(([k, v]) => [k, fnv2(v)])), stateH: fnv2(items().state) });
  assert.equal(r2.ok, true); assert.match(r2.warn, /근무를 켜지 못했/);
  assert.ok(existsSync(w.flag));
  assert.ok(w.alerts.some(([k]) => k === 'start-fail'));
});

test('ON 취소 (abort) → 조각 지움 · 늦은 put·commit 은 aborted · 다시 준비하면 새 sid', async () => {
  const w = makeWorld();
  await w.ctl.prep({ dir: 'on', sid: SID });
  await w.ctl.put(partsOf(SID, 'state', ST())[0]);
  assert.equal(staging(w).length, 1);
  assert.equal((await w.ctl.abort({ sid: SID })).ok, true);
  assert.equal((await w.ctl.abort({ sid: SID })).ok, true, '두 번 = 그대로');
  assert.deepEqual(staging(w), []);
  assert.equal((await w.ctl.put(partsOf(SID, 'state', ST())[0])).why, 'aborted');
  assert.equal((await w.ctl.commitOn({ sid: SID, manifest: { state: fnv2(ST()) }, stateH: fnv2(ST()) })).why, 'aborted');
  assert.equal((await w.ctl.prep({ dir: 'on', sid: SID2 })).ok, true);
});

test('OFF: 준비 → 받기 → 얼리기 → 확정 → 비트 지움 · 앱 쉼 · 폰이 받은 state 가 서버 것과 같음 · 같은 sid 두 번 = 그대로', async () => {
  const w = makeWorld();
  await w.phoneOn(SID, items([POS('KRW-XRP'), POS('KRW-SOL', 3)]));
  w.app.store.set('preds', JSON.stringify(Array.from({ length: 4000 }, (_, i) => ({ id: i, v: 'x'.repeat(20) + i }))));
  const { r, got } = await w.phoneOff(SID2);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.ok(!existsSync(w.flag)); assert.equal(modeJson(w).mode, 'off'); assert.equal(modeJson(w).sid, SID2);
  assert.equal(w.app.running, false); assert.equal(w.app.modeOn, false);
  assert.equal(got.state, w.app.store.get('state'));
  assert.equal(got.preds, w.app.store.get('preds'));
  assert.ok(!got.settings.includes(KEYS.bithumbKey) && !got.settings.includes(FENCE_TOK), '설정은 키 빼고');
  assert.equal(JSON.parse(got.settings).minConfidence, 71);
  const again = await w.ctl.commitOff({ sid2: SID2, stateH: fnv2(got.state) });
  assert.deepEqual([again.ok, again.mode], [true, 'off']);
  assert.ok(w.app.calls.some(c => c[0] === 'cmd' && c[1] === 'exitOnly'), 'OFF-3 은 새 매수만 막음 (손절은 계속)');
  assert.ok(w.app.calls.some(c => c[0] === 'cmd' && c[1] === 'freeze'), 'OFF-5 에서 얼림');
});

test('OFF-5: 얼린 뒤 서버가 팔면 changed → 다시 받기 → 판 뒤 state 로 끝남 · manifestH 다르면 changed', async () => {
  const w = makeWorld();
  await w.phoneOn(SID, items([POS('KRW-XRP'), POS('KRW-SOL')]));
  let sold = false;
  const { r, got } = await w.phoneOff(SID2, { beforeCommit: async () => { const st = w.app.state(); st.positions = st.positions.filter(p => p.market !== 'KRW-SOL'); w.app.setState(st); sold = true; } });
  assert.ok(sold);
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(JSON.parse(got.state).positions.map(p => p.market), ['KRW-XRP'], '판 뒤 것');
  const w2 = makeWorld();
  await w2.phoneOn(SID, items());
  const p = await w2.ctl.prep({ dir: 'off', sid: SID2 });
  const f = await w2.ctl.freeze({ sid2: SID2 });
  const bad = await w2.ctl.commitOff({ sid2: SID2, stateH: f.stateH, manifestH: 'nope' });
  assert.equal(bad.why, 'changed'); assert.ok(existsSync(w2.flag));
  assert.equal(w2.app.exitOnly, true, 'changed 뒤 다시 손절·매도는 함');
  assert.equal(w2.app.frozen, false, 'changed 뒤 얼림 풀림 (unfreeze)'); assert.equal(w2.app.running, true, '엔진 다시 (손절 감시)');
  const good = await w2.ctl.commitOff({ sid2: SID2, stateH: f.stateH, manifestH: manifestHash(f.manifest) });
  assert.equal(good.ok, true, JSON.stringify(good)); assert.ok(p.ok);
});

test('OFF-3: 주문이 안 끝나면 busy + 되돌림 · 얼린 뒤 폰이 60초 말이 없으면 되돌림 → 늦은 확정 aborted · 다른 sid 는 busy', async () => {
  const w = makeWorld();
  await w.phoneOn(SID, items());
  await w.ctl.prep({ dir: 'off', sid: SID2 });
  assert.equal((await w.ctl.prep({ dir: 'off', sid: SID3 })).why, 'busy');
  w.app.intents = 1;
  const f = await w.ctl.freeze({ sid2: SID2 });
  assert.equal(f.why, 'busy'); assert.equal(w.app.exitOnly, false, '되돌림');
  w.app.intents = 0;
  const f2 = await w.ctl.freeze({ sid2: SID2 });
  assert.equal(f2.ok, true);
  w.clk.add(61e3);
  await w.ctl.tick();
  assert.equal(w.ctl.m.phase, 'idle'); assert.equal(w.app.exitOnly, false); assert.equal(w.app.frozen, false); assert.equal(w.app.running, true, '얼린 뒤 되돌리면 근무 다시 (손절 감시)');
  assert.ok(w.frames.some(x => x.t === 'mode' && x.d.abort));
  assert.equal((await w.ctl.commitOff({ sid2: SID2, stateH: f2.stateH })).why, 'aborted');
  assert.ok(existsSync(w.flag), '서버 모드 그대로');
  assert.equal((await w.ctl.get({ sid: SID2, k: 'state', i: 0 })).why, 'aborted');
  assert.equal((await w.ctl.prep({ dir: 'off', sid: SID3 })).ok, true, '새 sid 로 다시');
});

test('다시 켜짐: 켜기 준비 중 → 꺼짐(조각 남음 · 같은 sid 로 이어감) · 끄기 중 → 켜짐 · 비트 뒤·mode.json 전 → 켜짐 · 지운 뒤·mode.json 전 → 꺼짐(sid2)', async () => {
  let w = makeWorld();
  await w.ctl.prep({ dir: 'on', sid: SID });
  await w.ctl.put(partsOf(SID, 'state', ST())[0]);
  w.boot();
  assert.equal(w.ctl.m.phase, 'idle'); assert.equal(w.ctl.m.mode, 'off');
  assert.equal((await w.ctl.prep({ dir: 'on', sid: SID })).have.state, fnv2(ST()), '조각 그대로');
  w = makeWorld();
  await w.phoneOn(SID, items());
  await w.ctl.prep({ dir: 'off', sid: SID2 });
  await w.ctl.freeze({ sid2: SID2 });
  w.boot();
  assert.equal(w.ctl.m.mode, 'on'); assert.equal(w.ctl.m.phase, 'idle'); assert.equal(w.ctl.shouldTrade(), true);
  assert.equal((await w.ctl.commitOff({ sid2: SID2, stateH: 'x' })).why, 'aborted', '꺼지기 전 sid2 확정은 거절');
  // 비트를 쓴 직후 꺼짐 (mode.json 은 아직 arming)
  w = makeWorld();
  await w.ctl.prep({ dir: 'on', sid: SID });
  writeFileSync(w.flag, JSON.stringify({ sid: SID }));
  w.boot();
  assert.equal(w.ctl.m.mode, 'on'); assert.equal(w.ctl.m.sid, SID); assert.equal(w.ctl.shouldTrade(), true);
  // 비트를 지운 직후 꺼짐 (mode.json 은 아직 handing)
  w = makeWorld();
  await w.phoneOn(SID, items());
  await w.ctl.prep({ dir: 'off', sid: SID2 });
  await w.ctl.freeze({ sid2: SID2 });
  (await import('node:fs')).unlinkSync(w.flag);
  w.boot();
  assert.equal(w.ctl.m.mode, 'off'); assert.equal(w.ctl.m.sid, SID2, '폰이 sid2 로 확인 가능');
  assert.deepEqual((await w.ctl.commitOff({ sid2: SID2, stateH: 'x' })).mode, 'off', '늦은 확정 = 이미 꺼짐 ok');
});

test('바깥에서: pt-fence off --force (비트 지움) → 바로 쉼·알림·forced · 모르는 비트가 생김 → 매매 안 함 (unknown)', async () => {
  const w = makeWorld();
  await w.phoneOn(SID, items());
  (await import('node:fs')).unlinkSync(w.flag);
  await w.ctl.tick();
  assert.equal(w.ctl.m.mode, 'off'); assert.equal(w.ctl.m.forced, true);
  assert.equal(w.app.running, false); assert.equal(w.app.modeOn, false);
  assert.ok(w.alerts.some(([k]) => k === 'forced'));
  writeFileSync(w.flag, '{}');
  await w.ctl.tick();
  assert.equal(w.ctl.m.unknown, true); assert.equal(w.ctl.shouldTrade(), false);
  w.boot();
  assert.equal(w.ctl.shouldTrade(), false, '다시 켜져도 모르는 비트는 매매 안 함');
  // 모르는 비트도 끄기 절차로 폰이 가져올 수 있음
  const { r } = await w.phoneOff(SID3);
  assert.equal(r.ok, true, JSON.stringify(r)); assert.ok(!existsSync(w.flag));
});

test('예전 설치: legacyDecide 표 · v227 임대 · 서버 앱 보유/주문/실전 근무 → 켜짐 · 아니면 꺼짐 · 모르면 기다림', () => {
  const T = (status, lease) => legacyDecide({ status, lease });
  assert.equal(T(null, { holder: 'server' }), 'on');
  assert.equal(T({ positions: [{}] }, { holder: 'phone' }), 'off', 'v227 은 임대 주인대로');
  assert.equal(T(null, { holder: 'none' }), 'off');
  assert.equal(T(null, null), 'wait');
  assert.equal(T({ positions: [{ m: 1 }] }), 'on');
  assert.equal(T({ positions: [], intents: 2 }), 'on');
  assert.equal(T({ positions: [], running: true, mode: 'live' }), 'on');
  assert.equal(T({ positions: [], running: true, mode: 'paper' }), 'off');
  assert.equal(T({ ok: true, positions: [{ market: 'KRW-XRP', mode: 'paper' }], running: false, mode: 'paper' }), 'off', '가상 보유만 남음 → 꺼짐 (v228 검사 1회차)');
  assert.equal(T({ positions: [{ m: 1 }], intents: 1, mode: 'paper' }), 'off');
  assert.equal(T({ positions: [{ m: 1 }], mode: 'hand' }), 'on');
  assert.equal(T({ positions: [] }), 'off');
  const w = makeWorld();
  assert.equal(w.ctl.needLegacy, true);
  assert.equal(w.ctl.legacy({ status: null }), null);
  assert.equal(w.ctl.legacy({ status: { positions: [{}] } }), 'on');
  assert.ok(existsSync(w.flag)); assert.equal(modeJson(w).legacy, true); assert.equal(w.ctl.shouldTrade(), true);
  assert.ok(w.alerts.some(([, s]) => /이어서 해요/.test(s)));
  assert.equal(w.ctl.legacy({ status: { positions: [] } }), null, '한 번만');
  w.boot();
  assert.equal(w.ctl.needLegacy, false); assert.equal(w.ctl.m.sid, 'legacy');
});

test('🆘 폰 기록 (Caddy phone.log) → fence.jsonl · 같은 줄 한 번 · 키·토큰 없음', async () => {
  const w = makeWorld();
  const log = path.join(w.root, 'phone.log');
  w.ctl.d.phoneLog = log;
  const ord = Buffer.from(JSON.stringify({ s: 'ask', m: 'KRW-XRP', t: 'market' })).toString('base64url');
  const line = (ts, port) => JSON.stringify({ ts, status: 200, request: { remote_port: String(port), headers: { 'X-Pt-Ord': [ord], 'X-Pt-Side': ['ask'], 'X-Pt-Dev': ['ph1abc'], 'X-Forwarded-Method': ['POST'], 'X-Forwarded-Uri': ['/v1/orders'] } } });
  writeFileSync(log, line(1800000000.1, 5001) + '\n' + line(1800000000.2, 5002) + '\n' + '{"status":409}\n');
  const got = w.ctl.mergePhoneLog();
  assert.equal(got.length, 2); assert.equal(got[0].ord.m, 'KRW-XRP'); assert.equal(got[0].mth, 'POST');
  assert.equal(w.ctl.mergePhoneLog().length, 0, '바뀐 게 없으면 안 읽음');
  w.boot(); w.ctl.d.phoneLog = log;
  assert.equal(w.ctl.mergePhoneLog().length, 0, '다시 켜져도 같은 줄은 한 번');
  const j = readFileSync(path.join(w.lib, 'fence.jsonl'), 'utf8');
  assert.equal(j.trim().split('\n').length, 2);
  assert.equal(phoneLogEntry(JSON.stringify({ ts: 1, status: 200, request: { headers: { 'X-Forwarded-Method': ['GET'] } } })), null);
});
