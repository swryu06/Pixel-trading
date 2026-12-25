// ☁️ v228 ModeCtl: 켜기(ON)·끄기(OFF) 두 절차 · 실패 하나하나 · 다시 켜짐 · 바깥에서 비트가 바뀜 · 예전 설치
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { makeWorld, partsOf, ST, POS, SID, SID2, SID3, KEYS, FENCE_TOK } from './harness.mjs';
import { stateFlat, phoneLogEntry } from '../../server/mode.mjs';
import { fnv2 } from '../../server/synccore.mjs';

const items = (pos = [POS('KRW-XRP')]) => ({ state: ST(pos), run: JSON.stringify({ run: true, auto: true, kill: false }), settings: JSON.stringify({ mode: 'live', minConfidence: 71 }), journal: JSON.stringify([{ at: 1, m: 'KRW-BTC', pnl: 10 }]), preds: JSON.stringify([{ id: 1 }]) });
const modeJson = w => JSON.parse(readFileSync(path.join(w.lib, 'mode.json'), 'utf8'));
const staging = w => { try { return readdirSync(path.join(w.mirror.dir, 'staging')).filter(x => x.startsWith('mig-')); } catch { return []; } };

test('ON: 준비 → 조각 → 확정 → 비트 · mode.json · 앱 받기·근무 · 사본 · 같은 sid 두 번은 그대로 · 🔧 서버는 보유 0 으로 시작', async () => {
  const w = makeWorld();
  const r = await w.phoneOn(SID, items([]));
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.mode, 'on');
  assert.ok(existsSync(w.flag));
  assert.deepEqual(JSON.parse(readFileSync(w.flag, 'utf8')).sid, SID);
  assert.equal(modeJson(w).mode, 'on'); assert.equal(modeJson(w).phase, 'idle');
  assert.equal(w.app.modeOn, true); assert.equal(w.app.running, true); assert.equal(w.app.auto, true);
  assert.deepEqual(w.app.state().positions, [], '보유 0 으로 시작 (코인 넘기기 없음)');
  assert.equal(JSON.parse(w.app.store.get('settings')).bithumbKey, KEYS.bithumbKey, '서버 키는 그대로');
  assert.equal(JSON.parse(w.app.store.get('settings')).minConfidence, 71, '폰 설정 받음');
  assert.equal(w.mirror.get('state'), items([]).state, '서버 사본');
  assert.ok(!w.mirror.get('settings').includes(KEYS.bithumbKey));
  assert.deepEqual(staging(w), [], '조각 정리');
  assert.ok(w.frames.some(f => f.t === 'mode' && f.d.on === true));
  const again = await w.ctl.commitOn({ sid: SID, manifest: { state: fnv2(items([]).state) }, stateH: fnv2(items([]).state) });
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
  assert.equal((await w.ctl.prep({ dir: 'off', sid: SID2 })).why, 'old', '예전 끄기 준비 길은 없음 (srv-5.1)');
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
  const st = ST([]);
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
  const it = items([]);
  const r = await w.phoneOn(SID, it);
  assert.equal(r.why, 'mismatch'); assert.ok(r.need.includes('state'));
  assert.ok(!existsSync(w.flag)); assert.equal(w.app.running, false); assert.equal(modeJson(w).mode, 'off');
  w.app.fail.adopt = 'throw';
  const r2 = await w.ctl.commitOn({ sid: SID, manifest: Object.fromEntries(Object.entries(it).map(([k, v]) => [k, fnv2(v)])), stateH: fnv2(it.state) });
  assert.equal(r2.why, 'mismatch'); assert.ok(!existsSync(w.flag));
  w.app.fail.adopt = null;
  const r3 = await w.ctl.commitOn({ sid: SID, manifest: Object.fromEntries(Object.entries(it).map(([k, v]) => [k, fnv2(v)])), stateH: fnv2(it.state) });
  assert.equal(r3.ok, true, '조각이 남아 있어 바로 다시');
  const r4 = await makeWorld().ctl.commitOn({ sid: SID, manifest: { state: 'x' }, stateH: 'y' });
  assert.equal(r4.why, 'badsid', '준비 없이 확정 = 거절');
});

test('ON-4: 비트 쓰기 실패(EIO) → busy · 비트 없음 · 앱 쉼 / 비트 뒤 근무 켜기 실패 → ok + warn + 알림 (비트 그대로)', async () => {
  const w = makeWorld();
  const blocker = path.join(w.root, 'notadir'); writeFileSync(blocker, 'x');
  const realFlag = w.ctl.d.flagFile;
  w.ctl.d.flagFile = path.join(blocker, 'mode-on');
  const it = items([]);
  const r = await w.phoneOn(SID, it);
  assert.equal(r.why, 'busy'); assert.match(r.msg, /디스크/);
  assert.equal(w.app.running, false); assert.equal(w.ctl.m.mode, 'off');
  w.ctl.d.flagFile = realFlag;
  w.app.fail.start = 'throw';
  const r2 = await w.ctl.commitOn({ sid: SID, manifest: Object.fromEntries(Object.entries(it).map(([k, v]) => [k, fnv2(v)])), stateH: fnv2(it.state) });
  assert.equal(r2.ok, true); assert.match(r2.warn, /근무를 켜지 못했/);
  assert.ok(existsSync(w.flag));
  assert.ok(w.alerts.some(([k]) => k === 'start-fail'));
});

test('🔧 ON=0개: 폰이 보유·주문 기록을 올리면 확정 거절 (held) · 비트 없음 · 앱 안 받음 · 서버는 꺼짐 그대로', async () => {
  for (const st of [ST([POS('KRW-XRP')]), JSON.stringify({ positions: [], orderIntents: [{ market: 'KRW-XRP' }] }), JSON.stringify({ positions: [], waits: [{ market: 'KRW-XRP' }] }), JSON.stringify({ positions: [], pending: { market: 'KRW-XRP' } })]) {
    const w = makeWorld();
    await w.ctl.prep({ dir: 'on', sid: SID });
    for (const p of partsOf(SID, 'state', st)) assert.equal((await w.ctl.put(p)).ok, true);
    const r = await w.ctl.commitOn({ sid: SID, manifest: { state: fnv2(st) }, stateH: fnv2(st) });
    assert.equal(r.ok, false); assert.equal(r.why, 'held', st); assert.match(r.msg, /0개일 때만/);
    assert.ok(!existsSync(w.flag)); assert.equal(w.ctl.m.mode, 'off'); assert.equal(w.app.running, false);
    assert.ok(!w.app.calls.some(([k]) => k === 'adopt'), '앱에 안 넣음');
  }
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

// ── ☁️ 끄기 = 전부 팔고 끄기 (srv-5.1 · 대표님 결정): 보유·주문 기록을 폰에 넘기지 않음 · 확인 못 하면 서버가 계속 주인
const deferred = () => { let ok; const p = new Promise(r => { ok = r; }); return { p, ok }; };
test('끄기: 보유 2개 + 먼지 1개 · 미체결 취소 → 전부 매도 → 빗썸 0 확인 → 비트 지움 · 쉼 · 보유 0 · 기록만 받음 (폰 답 없이 서버 혼자)', async () => {
  const w = makeWorld();
  await w.phoneOn(SID, items([POS('KRW-XRP', 100, 100), POS('KRW-SOL', 50, 200), POS('KRW-DOGE', 10, 100)]));
  w.app.bit.waits.push({ uuid: 'w1', market: 'KRW-XRP' }, { uuid: 'own', market: 'KRW-ETH' });
  const t0 = w.clk.now();
  const r = await w.ctl.off({ sid: SID2, dev: 'ph1' });
  assert.deepEqual([r.ok, r.phase], [true, 'flatten'], '바로 답함 (끝을 기다리지 않음)');
  assert.equal(modeJson(w).phase, 'flatten'); assert.equal(modeJson(w).sid2, SID2, '꺼져도 이어 가게 디스크에');
  await w.ctl.flatP; // 폰은 아무것도 안 부름 (답을 잃었거나 LTE 끊김)
  assert.ok(!existsSync(w.flag), '비트 지움');
  const m = modeJson(w);
  assert.deepEqual([m.mode, m.sid, m.phase, m.parked, m.held, m.intents], ['off', SID2, 'idle', true, 0, 0]);
  assert.deepEqual(m.dust, [{ m: 'KRW-DOGE', krw: 1000 }], '먼지는 장부만 닫고 알림');
  assert.deepEqual(w.app.bit.sells.sort(), ['KRW-SOL', 'KRW-XRP'], '코인마다 한 번만 팖');
  assert.deepEqual(w.app.bit.cancels, ['w1'], '맡은 코인 주문만 취소 (대표님 ETH 주문은 그대로)');
  assert.equal(w.app.state().positions.length, 0);
  assert.equal(w.app.modeOn, false); assert.equal(w.app.running, false);
  const order = w.app.calls.map(c => c[0] === 'cmd' ? c[1] : c[0]).filter(n => ['exitOnly', 'offPos', 'offCancel', 'offSell', 'offVerify', 'mode', 'park'].includes(n));
  assert.deepEqual(order.slice(order.indexOf('exitOnly')), ['exitOnly', 'offPos', 'offCancel', 'offSell', 'offSell', 'offSell', 'offVerify', 'mode', 'park'], 'F1 새 매수 멈춤 → F3 → F4 → F5 → F6');
  const s = w.ctl.summary();
  assert.deepEqual([s.on, s.parked, s.held, s.intents], [false, true, 0, 0]);
  assert.ok(w.alerts.some(([, x]) => /전부 팔았어요/.test(x)));
  assert.ok(w.frames.some(f => f.t === 'mode' && f.d.phase === 'flatten' && f.d.step === 'sell'), '진행을 스트림으로');
  // 같은 sid 다시 = 끝난 결과 · 기록(일지)만 받음 · 키 없음 · 상태·설정은 못 받음
  const again = await w.call('POST', '/mode/off', { sid: SID2 });
  assert.deepEqual([again.ok, again.mode, again.parked], [true, 'off', true]);
  const g = await w.call('GET', `/mode/records?sid=${SID2}&k=journal&since=${t0 - 1}&i=0`);
  assert.equal(g.ok, true, JSON.stringify(g));
  const rows = JSON.parse((await import('node:zlib')).gunzipSync(Buffer.from(g.b, 'base64url')).toString());
  assert.deepEqual(rows.map(x => x.market).sort(), ['KRW-DOGE', 'KRW-SOL', 'KRW-XRP'], 'since 뒤 닫은 거래만 (예전 일지 줄은 빠짐)');
  for (const k of ['state', 'settings', 'run', 'preds']) assert.equal((await w.call('GET', `/mode/records?sid=${SID2}&k=${k}&i=0`)).why, 'need', k + ' 는 안 줌');
  assert.equal((await w.call('GET', `/mode/records?sid=${SID3}&k=journal&i=0`)).why, 'mode', '다른 sid 거절');
  assert.equal((await w.call('POST', '/mode/freeze', { sid: SID2 })).why, 'old', '예전 끄기 길 없음');
  assert.equal((await w.call('GET', `/migr/get?sid=${SID2}&k=state&i=0`)).why, 'old');
  // 꺼진 뒤 서버는 못 삼
  assert.equal((await w.call('POST', '/cmd', { cmd: 'start', cid: 'c1' })).why, 'mode');
});

test('끄기 멈춤: 취소가 안 됨 → 서버가 계속 주인 (비트 그대로 · 새 매수 원래대로 · 이유) · 매도 하나 확인 못 함 → 판 것은 판 대로 · 나머지 서버가 계속', async () => {
  let w = makeWorld();
  await w.phoneOn(SID, items([POS('KRW-XRP', 100, 100)]));
  w.app.bit.waits.push({ uuid: 'w1', market: 'KRW-XRP' }); w.app.bit.stuck.add('w1');
  await w.phoneOff(SID2);
  assert.ok(existsSync(w.flag), '비트 그대로');
  let m = modeJson(w);
  assert.deepEqual([m.mode, m.phase, m.offFail?.why], ['on', 'idle', 'cancel']);
  assert.match(m.offFail.msg, /취소를 확인 못 했어요.*서버가 계속 관리/);
  assert.equal(w.ctl.shouldTrade(), true); assert.equal(w.app.exitOnly, false, '새 매수 원래대로 (undrain)');
  assert.equal(w.app.state().positions.length, 1, '안 팖'); assert.deepEqual(w.app.bit.sells, []);
  assert.ok(w.frames.some(f => f.t === 'mode' && f.d.offFail?.why === 'cancel'));
  assert.ok(w.alerts.some(([, x]) => /끄기 멈춤/.test(x)));
  assert.equal((await w.call('GET', '/mode')).offFail.why, 'cancel', '폰이 /srv/mode 로도 봄');
  // 다시 누르면 다시 (취소가 풀린 뒤)
  w.app.bit.stuck.clear();
  assert.equal((await w.phoneOff(SID3)).end.parked, true);
  // 매도 하나 확인 못 함
  w = makeWorld();
  await w.phoneOn(SID, items([POS('KRW-XRP', 100, 100), POS('KRW-SOL', 100, 100)]));
  w.app.bit.failSell.add('KRW-SOL');
  await w.phoneOff(SID2);
  m = modeJson(w);
  assert.deepEqual([m.mode, m.offFail?.why, m.offFail?.markets], ['on', 'sell', ['KRW-SOL']]);
  assert.ok(existsSync(w.flag));
  assert.deepEqual(w.app.state().positions.map(p => p.market), ['KRW-SOL'], 'XRP 는 판 대로 · SOL 은 서버가 계속');
  assert.equal(w.app.calls.filter(c => c[0] === 'offSell' && c[1] === 'KRW-SOL').length, 2, '한 번 더 해 봄');
  // 빗썸에 남음 (잔고) → verify 멈춤
  w = makeWorld();
  await w.phoneOn(SID, items([POS('KRW-XRP', 100, 100)]));
  const sell0 = w.app.offSell.bind(w.app);
  w.app.offSell = async a => { const r = await sell0(a); w.app.bit.bal['KRW-XRP'] = 100; return r; };
  await w.phoneOff(SID2);
  assert.deepEqual([modeJson(w).offFail?.why, existsSync(w.flag)], ['verify', true]);
  // 주문이 안 끝남 → intent
  w = makeWorld();
  await w.phoneOn(SID, items());
  w.app.busyN = 1;
  await w.phoneOff(SID2);
  assert.equal(modeJson(w).offFail?.why, 'intent'); assert.ok(existsSync(w.flag));
});

test('끄기 중: 같은 sid 다시 = 진행 · 다른 sid = busy · 비트가 바깥에서 없어져도 tick 은 끼어들지 않음 · 서버 매수 명령 거절', async () => {
  const w = makeWorld();
  await w.phoneOn(SID, items([POS('KRW-XRP', 100, 100)]));
  const d = deferred(); w.app.bit.hang = { m: 'KRW-XRP', p: d.p };
  await w.ctl.off({ sid: SID2 });
  for (let i = 0; i < 20 && w.ctl.m.step !== 'sell'; i++) await new Promise(r => setImmediate(r));
  assert.equal(w.ctl.m.step, 'sell');
  const same = await Promise.race([w.ctl.off({ sid: SID2 }), new Promise(r => setTimeout(() => r('blocked'), 50))]);
  assert.equal(same, 'blocked', '같은 줄(serial)에서 끄기가 도는 동안은 기다림');
  assert.equal((await w.call('GET', '/mode')).offing, SID2, '/srv/mode 는 바로 답함');
  assert.equal((await w.call('POST', '/cmd', { cmd: 'auto', arg: { on: true }, cid: 'c2' })).why, 'busy', '끄는 중 매수 시작 거절');
  (await import('node:fs')).unlinkSync(w.flag);
  await w.ctl.tick();
  assert.notEqual(w.ctl.m.forced, true, 'flatten 중 tick 은 바깥 일로 안 봄');
  d.ok();
  await w.ctl.flatP;
  assert.equal(w.ctl.summary().parked, true);
  const later = await w.ctl.off({ sid: SID3 });
  assert.equal(later.why, 'mode');
});

test('끄기 중간에 서버가 꺼짐: 비트 + flatten → 다시 켜지면 서버가 이어서 끝냄 · 비트 지운 직후(mode.json 전) → 빗썸 다시 확인 뒤에만 쉼', async () => {
  let w = makeWorld();
  await w.phoneOn(SID, items([POS('KRW-XRP', 100, 100), POS('KRW-SOL', 100, 100)]));
  const d = deferred(); w.app.bit.hang = { m: 'KRW-SOL', p: d.p };
  await w.ctl.off({ sid: SID2 });
  for (let i = 0; i < 40 && !w.app.bit.sells.includes('KRW-XRP'); i++) await new Promise(r => setImmediate(r));
  assert.deepEqual(w.app.bit.sells, ['KRW-XRP']);
  w.app.bit.hang = null; // 크롬·runner 가 죽음 (옛 약속은 버림)
  w.boot();
  assert.equal(w.ctl.resumeFlatten, SID2, '끄기를 이어야 함');
  assert.equal(w.ctl.m.phase, 'flatten'); assert.equal(w.ctl.shouldTrade(), true, '그동안 비트는 서버 것 (손절 감시)');
  await w.ctl.resumeOff();
  assert.ok(!existsSync(w.flag));
  assert.deepEqual(w.app.bit.sells, ['KRW-XRP', 'KRW-SOL'], 'XRP 는 다시 안 팖');
  assert.equal(w.ctl.summary().parked, true);
  d.ok();
  // 비트를 지운 직후 꺼짐
  w = makeWorld();
  await w.phoneOn(SID, items([POS('KRW-XRP', 100, 100)]));
  const mj = { ...modeJson(w), phase: 'flatten', sid2: SID2, offMk: ['KRW-XRP'] };
  writeFileSync(path.join(w.lib, 'mode.json'), JSON.stringify(mj));
  (await import('node:fs')).unlinkSync(w.flag);
  w.app.store.set('state', ST([]));
  w.app.bit.bal['KRW-XRP'] = 100; // 아직 빗썸에 있음
  w.boot();
  let s = w.ctl.summary();
  assert.deepEqual([s.on, s.parked, s.held], [false, false, -1], '확인 전엔 폰이 주인 안 됨');
  await w.ctl.reverify();
  s = w.ctl.summary();
  assert.equal(s.parked, false); assert.ok(s.held > 0);
  assert.ok(w.alerts.some(([k]) => k === 'held'));
  // 빗썸이 비었으면 쉼
  w.boot(); w.app.bit.bal['KRW-XRP'] = 0;
  writeFileSync(path.join(w.lib, 'mode.json'), JSON.stringify(mj));
  w.boot();
  await w.ctl.reverify();
  assert.deepEqual([w.ctl.summary().parked, w.ctl.summary().held], [true, 0]);
});

test('끄기 거절: 꺼짐 · 모양 · 예전 앱 · 모르는 비트는 서버 것이 아닐 수 있는 보유를 안 팖 (보유 0 이면 쉼)', async () => {
  const w = makeWorld();
  assert.equal((await w.ctl.off({ sid: 'x' })).why, 'badsid');
  assert.equal((await w.ctl.off({ sid: SID })).why, 'mode');
  await w.phoneOn(SID, items());
  w.app.proto = 1;
  assert.equal((await w.ctl.off({ sid: SID2 })).why, 'old');
  w.app.proto = 2;
  writeFileSync(path.join(w.lib, 'mode.json'), JSON.stringify({ ...modeJson(w), unknown: true }));
  w.boot();
  await w.phoneOff(SID2);
  assert.equal(modeJson(w).offFail?.why, 'unknown'); assert.ok(existsSync(w.flag)); assert.deepEqual(w.app.bit.sells, []);
  w.app.store.set('state', ST([]));
  assert.equal((await w.phoneOff(SID3)).end.parked, true);
});

test('다시 켜짐: 켜기 준비 중 → 꺼짐(조각 남음 · 같은 sid 로 이어감) · 비트 뒤·mode.json 전 → 켜짐', async () => {
  let w = makeWorld();
  await w.ctl.prep({ dir: 'on', sid: SID });
  await w.ctl.put(partsOf(SID, 'state', ST())[0]);
  w.boot();
  assert.equal(w.ctl.m.phase, 'idle'); assert.equal(w.ctl.m.mode, 'off');
  assert.equal((await w.ctl.prep({ dir: 'on', sid: SID })).have.state, fnv2(ST()), '조각 그대로');
  // 비트를 쓴 직후 꺼짐 (mode.json 은 아직 arming)
  w = makeWorld();
  await w.ctl.prep({ dir: 'on', sid: SID });
  writeFileSync(w.flag, JSON.stringify({ sid: SID }));
  w.boot();
  assert.equal(w.ctl.m.mode, 'on'); assert.equal(w.ctl.m.sid, SID); assert.equal(w.ctl.shouldTrade(), true);
  // 같은 폰이 켜기를 다시 시작 (앱이 죽었다 켜짐) → 30분 안 기다림 (critic #12)
  w = makeWorld();
  await w.ctl.prep({ dir: 'on', sid: SID, dev: 'ph1' });
  assert.equal((await w.ctl.prep({ dir: 'on', sid: SID2, dev: 'ph2' })).why, 'busy', '다른 폰은 기다림');
  assert.equal((await w.ctl.prep({ dir: 'on', sid: SID3, dev: 'ph1' })).ok, true, '같은 폰은 바로');
  assert.equal((await w.ctl.put(partsOf(SID, 'state', ST())[0])).why, 'aborted', '죽은 준비는 취소');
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
  // 모르는 비트도 끄기로 정리 (서버 보유 0 이면 쉼)
  w.app.store.set('state', ST([]));
  const { end } = await w.phoneOff(SID3);
  assert.equal(end.parked, true, JSON.stringify(end)); assert.ok(!existsSync(w.flag));
});

test('🔧 ON=0개: 처음 깐 서버 (mode.json·비트 없음) → 꺼짐으로 시작 · 예전(v227) 판단 없음 · stateFlat 표', () => {
  const w = makeWorld();
  assert.equal(w.ctl.needLegacy, undefined); assert.equal(w.ctl.legacy, undefined);
  assert.equal(w.ctl.m.mode, 'off'); assert.ok(!existsSync(w.flag)); assert.equal(w.ctl.shouldTrade(), false);
  assert.equal(modeJson(w).mode, 'off'); assert.equal('legacy' in modeJson(w), false);
  assert.equal(stateFlat(ST([])), true);
  assert.equal(stateFlat(JSON.stringify({ positions: [], orderIntents: [], waits: [], pending: null, day: { real: 5 } })), true);
  for (const bad of [ST([{ market: 'KRW-XRP', qty: 1 }]), JSON.stringify({ positions: [], orderIntents: [{ market: 'KRW-XRP' }] }), JSON.stringify({ waits: [{}] }), JSON.stringify({ pending: { market: 'KRW-XRP' } }), 'x', '[]', ''])
    assert.equal(stateFlat(bad), false, bad);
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

// ── 🔧 v228 1회차 고침
test('1회차: 끄기 중 페이지가 죽음 (F1 직후) → 90초 기다리지 않고 바로 멈춤 (why=page · 서버가 계속 주인)', async () => {
  const w = makeWorld({ cfg: { offSettleMs: 90e3, pollMs: 500 } });
  await w.phoneOn(SID, items([POS('KRW-XRP', 100, 100)]));
  w.app.intents = 1; // 주문이 안 끝난 채 (예전엔 90초를 다 기다리고 'intent' 로 멈춤)
  let dead = false;
  const ad = w.ctl.d.app, c0 = ad.cmd;
  ad.cmd = async (n, a) => { const r = await c0(n, a); if (n === 'exitOnly') dead = true; return r; };
  w.ctl.d.pageOk = () => !dead; // runner: pageAlive()
  const t0 = w.clk.now();
  await w.ctl.off({ sid: SID2 }); await w.ctl.flatP;
  assert.ok(w.clk.now() - t0 < 5e3, `바로 멈춤 (${w.clk.now() - t0}ms)`);
  assert.equal(w.ctl.m.offFail.why, 'page');
  assert.ok(existsSync(w.flag), '비트 그대로'); assert.equal(w.ctl.m.phase, 'idle');
  assert.match(w.ctl.m.offFail.msg, /서버 앱이 답이 없어요 · 서버가 계속 관리해요/);
});

test('1회차: 끄기 중 페이지가 멈춤 (매도가 시간 넘김) → 첫 코인에서 멈춤 (코인마다 2번 × 120초를 돌지 않음) · 남은 코인 모두 알림', async () => {
  const w = makeWorld({ cfg: { offCancelWaitMs: 2e3 } });
  await w.phoneOn(SID, items([POS('KRW-XRP', 100, 100), POS('KRW-SOL', 50, 200), POS('KRW-ADA', 100, 100), POS('KRW-ETH', 1, 9000)]));
  let n = 0;
  w.ctl.d.app.offSell = async () => { n++; w.clk.add(120e3); throw new Error('앱 응답 없음'); }; // makeBridge offSell 120초
  const t0 = w.clk.now();
  await w.ctl.off({ sid: SID2 }); await w.ctl.flatP;
  assert.equal(n, 1, '한 번만');
  assert.ok(w.clk.now() - t0 < 3 * 60e3);
  assert.equal(w.ctl.m.offFail.why, 'page');
  assert.deepEqual(w.ctl.m.offFail.markets, ['KRW-XRP', 'KRW-SOL', 'KRW-ADA', 'KRW-ETH']);
  assert.ok(existsSync(w.flag));
  // 앱이 {ok:false} 로 답함 (페이지는 살아 있음) → 예전처럼 다음 코인도 팔아 봄 ('sell')
  const w2 = makeWorld();
  await w2.phoneOn(SID, items([POS('KRW-XRP', 100, 100), POS('KRW-SOL', 100, 100)]));
  w2.app.bit.failSell.add('KRW-XRP');
  await w2.ctl.off({ sid: SID2 }); await w2.ctl.flatP;
  assert.equal(w2.ctl.m.offFail.why, 'sell'); assert.deepEqual(w2.app.bit.sells, ['KRW-SOL']);
});

test('1회차: 감시가 페이지 죽음을 알림 (stopFlat) → 기다리던 끄기가 바로 멈춤 · 이어서 하는 끄기 전에는 무시', async () => {
  const w = makeWorld({ cfg: { offSettleMs: 90e3, pollMs: 500 } });
  await w.phoneOn(SID, items([POS('KRW-XRP', 100, 100)]));
  w.app.intents = 1;
  const g = deferred(), ad = w.ctl.d.app;
  let calls = 0; ad.idle = async () => { calls++; await g.p; return false; }; // 페이지가 멈춰 답이 늦음
  await w.ctl.off({ sid: SID2 });
  for (let i = 0; i < 20 && !calls; i++) await new Promise(r => setImmediate(r));
  assert.equal(w.ctl.m.step, 'settle');
  w.ctl.stopFlat('page'); g.ok();
  await w.ctl.flatP;
  assert.equal(w.ctl.m.offFail.why, 'page'); assert.equal(w.ctl.flatStop, '', '다음 끄기를 막지 않음');
  assert.equal(w.app.exitOnly, false, '새 매수 원래대로 (undrain)');
});

test('1회차: 다시 켜진 뒤 이어서 한 끄기가 멈춤 → 끄기 전 근무(오토·새 매수)로 되돌림 · 못 되돌리면 runFix · 모르면 멈춤이라고 알림', async () => {
  const setup = async () => {
    const w = makeWorld();
    await w.phoneOn(SID, items([POS('KRW-XRP', 100, 100), POS('KRW-SOL', 100, 100)]));
    const d = deferred(); w.app.bit.hang = { m: 'KRW-XRP', p: d.p };
    await w.ctl.off({ sid: SID2 });
    assert.deepEqual(modeJson(w).run0, { run: true, auto: true, kill: false }, '끄기 전 근무를 적어 둠');
    w.app.bit.hang = null; d.ok();
    w.boot(); // runner 다시 켜짐 → afterOpen 이 새 매수 멈춤 · 오토 끔으로 엔진만 켬
    assert.equal(w.ctl.resumeFlatten, SID2);
    w.app.mode(true); w.app.start({ run: true, auto: false, kill: true });
    w.app.bit.failSell.add('KRW-SOL');
    return w;
  };
  let w = await setup();
  await w.ctl.resumeOff();
  assert.equal(w.ctl.m.offFail.why, 'sell');
  assert.deepEqual([w.app.kill, w.app.auto, w.app.running], [false, true, true], '끄기 전 근무로');
  assert.ok(!('run0' in w.ctl.m)); assert.ok(!w.ctl.m.runFix);
  assert.doesNotMatch(w.ctl.m.offFail.msg, /새 매수는 멈춤/);
  // 되돌리기가 실패 (페이지가 그새 죽음) → runFix 로 남김 (runner afterOpen 이 그걸로 근무)
  w = await setup();
  w.app.fail.start = 'throw';
  await w.ctl.resumeOff();
  assert.deepEqual(modeJson(w).runFix, { run: true, auto: true, kill: false });
  // 끄기 전 근무를 모름 (예전 mode.json) → 알림에 '새 매수는 멈춤'
  w = await setup();
  const mj = modeJson(w); delete mj.run0; writeFileSync(path.join(w.lib, 'mode.json'), JSON.stringify(mj));
  w.boot(); w.app.start({ run: true, auto: false, kill: true });
  await w.ctl.resumeOff();
  assert.match(w.ctl.m.offFail.msg, /서버가 계속 관리해요 · 새 매수는 멈춤 \(폰에서 재개\)/);
  assert.equal(w.app.kill, true, '모르면 멈춤 그대로 (돈은 안전)');
});

test('1회차: 끄기 끝 → 판 코인 수(sold)를 mode.json·요약에 (폰 "N개 팔고 꺼졌어요") · 다시 켜면 지움', async () => {
  const w = makeWorld();
  await w.phoneOn(SID, items([POS('KRW-XRP', 100, 100), POS('KRW-SOL', 100, 100), POS('KRW-ADA', 1, 100)]));
  const { end } = await w.phoneOff(SID2);
  assert.equal(end.parked, true); assert.equal(end.sold, 2); assert.equal(end.dust.length, 1);
  assert.equal(modeJson(w).sold, 2);
  w.boot(); assert.equal(w.ctl.summary().sold, 2, '다시 켜져도');
  await w.phoneOn(SID3, items());
  assert.equal(w.ctl.summary().sold, undefined);
});

// ── 🔧 v228 2회차 고침
const sosLine = (ts, port, m = 'KRW-XRP', u = '') => JSON.stringify({ ts, status: 200, request: { remote_port: String(port), headers: { 'X-Pt-Ord': [Buffer.from(JSON.stringify({ s: 'ask', m, t: 'market', ...(u ? { u } : {}) })).toString('base64url')], 'X-Pt-Side': ['ask'], 'X-Pt-Dev': ['ph1abc'], 'X-Forwarded-Method': ['POST'], 'X-Forwarded-Uri': ['/v1/orders'] } } });
test('2회차: 서버 앱이 꺼진 동안 🆘 매도 → sos-pending 에 남음 · runner 가 다시 켜져도 남음 · extsell 이 ok 일 때만 지움', async () => {
  const w = makeWorld();
  assert.equal((await w.phoneOn(SID, items([POS('KRW-XRP'), POS('KRW-BTC')]))).ok, true);
  const log = path.join(w.root, 'phone.log'); w.ctl.d.phoneLog = log;
  const c0 = w.app.cmd.bind(w.app); let down = true, n = 0;
  w.app.cmd = async (name, arg) => { if (name === 'extsell') { n++; if (down) throw new Error('서버 앱이 열리는 중'); } return c0(name, arg); };
  writeFileSync(log, sosLine(1800000000.1, 5001) + '\n');
  assert.equal(w.ctl.mergePhoneLog().length, 1);
  assert.equal(await w.ctl.applySos(), 1, '페이지가 없으면 남음');
  w.boot(); w.ctl.d.phoneLog = log; // runner 다시 켜짐 (fbKeys 는 일지에서)
  assert.equal(w.ctl.mergePhoneLog().length, 0, '같은 줄은 다시 안 읽음');
  assert.equal(w.ctl.sosLeft().length, 1, '그래도 맞출 일은 남아 있음');
  w.app.cmd = async (name, arg) => { if (name === 'extsell') { n++; return { ok: false, msg: '처리 중 · 잠시 뒤 다시' }; } return c0(name, arg); };
  assert.equal(await w.ctl.applySos(), 1, '처리 중이면 남음');
  down = false; w.app.cmd = async (name, arg) => { if (name === 'extsell') n++; return c0(name, arg); };
  assert.equal(await w.ctl.applySos(), 0);
  assert.deepEqual(w.app.extsold, ['KRW-XRP']);
  assert.deepEqual(w.app.state().positions.map(p => p.market), ['KRW-BTC'], '장부에서 XRP 빠짐');
  assert.equal(await w.ctl.applySos(), 0, '한 번만'); assert.deepEqual(w.app.extsold, ['KRW-XRP']);
  assert.ok(n >= 3);
});
test('2회차: 새로 켠 서버 모드(sid 바뀜)는 예전 🆘 맞출 일을 버림 · 꺼진 동안엔 안 부름', async () => {
  const w = makeWorld();
  assert.equal((await w.phoneOn(SID, items())).ok, true);
  const log = path.join(w.root, 'phone.log'); w.ctl.d.phoneLog = log;
  writeFileSync(log, sosLine(1800000000.1, 5001) + '\n');
  w.ctl.m.sid = 'ffffffffffffffff'; // 다른 켜기에서 생긴 것처럼
  w.ctl.mergePhoneLog(); w.ctl.m.sid = SID;
  assert.equal(await w.ctl.applySos(), 0); assert.equal(w.app.extsold, undefined, '버림 · extsell 안 부름');
});
test('2회차: 끄기(전부 팔기)는 🆘 매도를 먼저 장부에 맞춤 → 그 코인은 다시 안 팖 · 못 맞추면 why=sos 로 멈춤 (서버가 계속 주인)', async () => {
  const w = makeWorld();
  assert.equal((await w.phoneOn(SID, items([POS('KRW-XRP'), POS('KRW-BTC')]))).ok, true);
  const log = path.join(w.root, 'phone.log'); w.ctl.d.phoneLog = log;
  writeFileSync(log, sosLine(1800000000.1, 5001) + '\n');
  const c0 = w.app.cmd.bind(w.app);
  w.app.cmd = async (name, arg) => (name === 'extsell' ? { ok: false, msg: '빗썸 잔고를 못 읽었어요 · 다음에 다시' } : c0(name, arg));
  let { end } = await w.phoneOff(SID2);
  assert.equal(end.on, true); assert.equal(end.offFail?.why, 'sos'); assert.deepEqual(end.offFail.markets, ['KRW-XRP']);
  assert.ok(!w.app.calls.some(c => c[0] === 'offSell'), '하나도 안 팖');
  w.app.cmd = c0;
  ({ end } = await w.phoneOff(SID3));
  assert.equal(end.on, false, JSON.stringify(end)); assert.equal(end.parked, true);
  assert.deepEqual(w.app.extsold, ['KRW-XRP']);
  assert.deepEqual(w.app.calls.filter(c => c[0] === 'offSell').map(c => c[1]), ['KRW-BTC'], 'XRP(대표님이 🆘 로 판 것)는 다시 안 팖');
  assert.equal(w.ctl.sosLeft().length, 0);
});

// 🔧 v228 빠진 것 #23: 스냅샷에서 되살아난 서버는 예전 켜짐 비트로 매매하지 않음
test('#23 스냅샷 되살림: 켤 때 상자 정체를 적음 · 다른 상자에서 켜지면 모름(매매 안 함)+알림 · 같은 상자 다시 켜짐은 그대로 · 예전 mode.json 은 적어 둠', async () => {
  const { readInstanceId } = await import('../../server/mode.mjs');
  const w = makeWorld();
  assert.equal((await w.phoneOn(SID, items())).ok, true);
  assert.equal(modeJson(w).inst, 'i-box1', 'commitOn 이 정체를 적음');
  w.boot();
  assert.equal(w.ctl.shouldTrade(), true, '같은 상자 다시 켜짐 = 그대로 매매');
  // 스냅샷 → 새 상자 (instance-id 바뀜) · 비트·mode.json 은 예전 그대로
  w.inst = 'i-box2'; w.alerts.length = 0;
  w.boot();
  assert.equal(w.ctl.shouldTrade(), false, '되살아난 상자는 매매 안 함');
  const s = w.ctl.summary();
  assert.equal(s.on, true); assert.equal(s.unknown, true); assert.equal(s.restored, true);
  assert.ok(w.alerts.some(([k, t]) => k === 'restored' && /스냅샷에서 되살아난 서버/.test(t) && /pt-fence off --force/.test(t)), JSON.stringify(w.alerts));
  w.boot();
  assert.equal(w.ctl.shouldTrade(), false, '한 번 더 켜져도 모름 그대로');
  assert.equal(w.ctl.resumeFlatten, '');
  // pt-fence off --force → 꺼짐 · 다시 켜기(ON)는 새 상자 정체로
  const { unlinkSync } = await import('node:fs');
  unlinkSync(w.flag); await w.ctl.tick();
  assert.equal(w.ctl.summary().on, false); assert.ok(!w.ctl.summary().restored);
  assert.equal((await w.phoneOn(SID2, items())).ok, true);
  assert.equal(modeJson(w).inst, 'i-box2'); assert.equal(w.ctl.shouldTrade(), true);
  // 예전 mode.json (정체 없음) → 지금 상자로 적고 매매 그대로
  const mj = modeJson(w); delete mj.inst; writeFileSync(path.join(w.lib, 'mode.json'), JSON.stringify(mj));
  w.inst = 'i-box3'; w.boot();
  assert.equal(w.ctl.shouldTrade(), true); assert.equal(modeJson(w).inst, 'i-box3');
  // 정체를 못 읽는 곳(개발 PC) → 확인 안 함
  w.inst = ''; w.boot(); assert.equal(w.ctl.shouldTrade(), true);
  assert.equal(readInstanceId([path.join(w.root, 'none')]), '');
  writeFileSync(path.join(w.root, 'iid'), 'i-0abc123\n'); assert.equal(readInstanceId([path.join(w.root, 'iid')]), 'i-0abc123');
});
