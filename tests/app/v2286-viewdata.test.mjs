// ☁️ v228.6 '모든 내용을 폰에도': 서버 모드에서 폰 화면이 서버 앱의 기록을 보여 줌 (보기만 · 메모리만 · 바뀐 것만)
import test from 'node:test';
import assert from 'node:assert/strict';
const pm = new Map();
const phoneLS = { getItem: k => (pm.has(k) ? pm.get(k) : null), setItem: (k, v) => pm.set(k, String(v)), removeItem: k => pm.delete(k), clear: () => pm.clear(), key: i => [...pm.keys()][i] ?? null, get length() { return pm.size; }, _m: pm };
globalThis.localStorage = phoneLS; // store.js 보다 먼저 (fakesrv → migrate → store)
const { memLS, makeFakeSrv, CFG, until, tick } = await import('./fakesrv.mjs');
const S = await import('../../app/js/store.js');
const VDm = await import('../../app/js/viewdata.js');
const { makeVdHost, makeViewData, mMan, mPart, parseM, tag6, viewOk, VD } = VDm;
const { joinItem } = await import('../../app/js/migrate.js');
const { makeLink } = await import('../../app/js/srvlink.js');
const { makeDataUse, dataLine } = await import('../../app/js/datause.js');
const { parseCmd } = await import('../../server/lib.mjs');
const fs = await import('node:fs');

const SECRET = 'sk-ant-REALKEY-abcdefgh12345678';
// 서버 앱 저장소 (폰과 따로) · store.js 와 같은 모양의 함수만
function srvStore(init = {}) {
  const ls = memLS(Object.fromEntries(Object.entries(init).map(([k, v]) => ['pt.' + k, typeof v === 'string' ? v : JSON.stringify(v)])));
  const ver = {};
  const calls = [];
  const SS = {
    IDB_KEYS: S.IDB_KEYS, LS_CAP: S.LS_CAP, capBySource: S.capBySource,
    rawOf: k => ls.getItem('pt.' + k), keyVer: k => ver[k] || 0,
    put(k, v) { ls.setItem('pt.' + k, typeof v === 'string' ? v : JSON.stringify(v)); ver[k] = (ver[k] || 0) + 1; },
  };
  const spy = new Proxy(SS, { get(t, p) { if (['save', 'importRaw', 'remove', 'saveState', 'appendMany', 'setViewData'].includes(p)) { calls.push(p); return () => { throw new Error('쓰면 안 됨 ' + String(p)); }; } return t[p]; } });
  return { S: spy, ls, calls, raw: SS };
}
const SRCS = ['TEAM', 'TEAM', 'TEAM', 'TARO', 'NOVA', 'VIBE', 'DIANA', 'TAPE', 'TARO_CODE', 'LEVI', 'ZEN', 'ACE', 'SIM'];
const preds = n => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, src: SRCS[i % SRCS.length], ...(i % 7 === 0 ? { ai0: 1 } : {}), market: 'KRW-C' + (i % 40), at: 1.7e12 + i * 60e3, score: (i * 37) % 100, dir: i % 2 ? 'up' : 'down', hit: i % 3 === 0, why: '근거 ' + 'ㄱ'.repeat(i % 30) }));
function fixture() {
  return {
    preds: preds(20000), meetings: Array.from({ length: 100 }, (_, i) => ({ id: 'M-' + i, at: i, talk: '회의 ' + i })),
    levels: { TARO: { lv: 3, title: '대리', hit: 61, n: 80 } }, aicost: { day: '2026-12-25', TARO: 1200, NOVA: 300 },
    cnModel: { w: [0.1, 0.2], n: 33 }, lessons: Array.from({ length: 50 }, (_, i) => ({ t: i, text: '교훈 ' + i })),
    settings: { mode: 'live', claudeKey: SECRET }, state: { positions: [{ market: 'KRW-BTC' }] }, journal: [{ at: 1, market: 'KRW-BTC' }],
    console: [{ who: 'SYS', text: 'x', t: 1 }], chartSel: { market: 'KRW-BTC' }, srvSeq: { q: 1 }, leaky: { note: `키 ${SECRET} 섞임` },
  };
}
const engine0 = () => ({ cfg: { claudeKey: SECRET, tgChat: '123456789', relayKey: CFG.relayKey }, st: { orderIntents: [] }, busy: false });

test('터널 글: 빗썸 코인 이름 모양 (A-Z0-9 · 20자 이하) · runner parseCmd 가 받음 · 되읽기', () => {
  const m1 = mMan(''), m2 = mMan('A1B2C3'), m3 = mPart(1295, 'ZZZZZZ', 46655), m4 = mPart(3, tag6('x'), 7);
  for (const m of [m1, m2, m3, m4]) {
    assert.match(m, /^KRW-[A-Z0-9]{1,20}$/);
    assert.deepEqual(parseCmd({ cmd: 'ackAudit', arg: { m } }), { cmd: 'ackAudit', arg: { m } });
  }
  assert.deepEqual(parseM(m1), { op: 'M', mt: '' });
  assert.deepEqual(parseM(m2), { op: 'M', mt: 'A1B2C3' });
  assert.deepEqual(parseM(m3), { op: 'P', kk: 1295, tag: 'ZZZZZZ', i: 46655 });
  assert.equal(parseM('KRW-BTC'), null); assert.equal(parseM('KRW-ZZVDX'), null);
  assert.equal(mPart(1296, 'AAAAAA', 0), null); assert.equal(mPart(0, 'bad', 0), null);
  assert.match(tag6('hello'), /^[0-9A-Z]{6}$/); assert.notEqual(tag6('a'), tag6('b'));
});

test('허용 목록: 보유·설정·일지·대화·장치마다 다른 것·SKIP 은 안 보냄', () => {
  for (const k of ['state', 'run', 'settings', 'journal', 'console', 'lastTick', 'chartSel', 'srvSeq', 'dataUse', 'devId', 'lastResult', 'aicache', 'newsCache', 'settings.bad', 'a.b', '']) assert.equal(viewOk(k), false, k);
  for (const k of ['preds', 'levels', 'aicost', 'cnModel', 'cnbDaily', 'cnbState', 'voteState', 'lessons', 'outcomes', 'iftrail', 'eqsnap', 'meetings', 'notes']) assert.equal(viewOk(k), true, k);
});

test('서버 페이지: 목록(지문) · 같으면 짧은 답 · 예측은 폰 한도(출처별) · 회의 30 · 키 섞인 기록 거절 · 저장 안 함', async () => {
  const st = srvStore(fixture());
  const H = makeVdHost({ S: st.S, ls: st.ls, engine: engine0() });
  const m = H.man({});
  assert.equal(m.vd, 1); assert.ok(Array.isArray(m.ks));
  for (const k of ['state', 'settings', 'journal', 'console', 'chartSel', 'srvSeq']) assert.ok(!m.ks.includes(k), k);
  for (const k of ['preds', 'meetings', 'levels', 'aicost', 'cnModel', 'lessons', 'leaky']) assert.ok(m.ks.includes(k), k);
  assert.ok(JSON.stringify(m).length < 4000);
  const same = H.man({ mt: m.mt });
  assert.deepEqual(same, { vd: 1, op: 'M', same: 1, mt: m.mt });
  // 예측: 한 기록씩 조각으로
  const get = async k => {
    const kk = m.ks.indexOf(k); let r = await H.tunnel(mPart(kk, m.tg[kk], 0));
    for (let w = 0; r.run.wait && w < 20; w++) { await tick(5); r = await H.tunnel(mPart(kk, m.tg[kk], 0)); }
    const p0 = r.run, parts = [{ ...p0 }];
    for (let i = 1; i < p0.n; i++) parts.push((await H.tunnel(mPart(kk, p0.tag, i))).run);
    return { raw: await joinItem(parts), p0 };
  };
  const pr = await get('preds');
  const a = JSON.parse(pr.raw);
  assert.ok(a.length <= S.LS_CAP.preds.max && a.length > 3000, String(a.length));
  const n = s => a.filter(x => (x.src === 'TEAM' && x.ai0 ? 'TEAM0' : x.src) === s).length;
  assert.ok(n('TARO') <= S.LS_CAP.preds.bySrc.TARO && n('TEAM0') <= S.LS_CAP.preds.bySrc.TEAM0);
  assert.equal(a.at(-1).id, 'p19999', '최신 것은 남음');
  const b64 = pr.p0.n > 1 ? null : pr.p0.b.length;
  console.log(`preds: 원본 ${st.raw.rawOf('preds').length} · 화면용 ${pr.raw.length} · gzip ${pr.p0.z} · 조각 ${pr.p0.n}${b64 ? ` · b64 ${b64}` : ''}`);
  assert.ok(pr.p0.z * 4 / 3 <= 350 * 1024, '예측 base64 350KB 이하');
  assert.equal(JSON.parse((await get('meetings')).raw).length, 30);
  assert.deepEqual(JSON.parse((await get('levels')).raw), fixture().levels);
  // 키가 섞인 기록 → 거절 · 목록에 sec
  const kk = H.man({}).ks.indexOf('leaky');
  const lr = await H.tunnel(mPart(kk, H.man({}).tg[kk], 0));
  assert.equal(lr.run.err, 'secret'); assert.ok(!JSON.stringify(lr).includes(SECRET));
  const m2 = H.man({}); assert.equal(m2.sec[m2.ks.indexOf('leaky')], 1);
  assert.equal(H.raw({ k: 'leaky' }).err, 'secret');
  assert.equal(H.raw({ k: 'settings' }).err, 'deny');
  assert.deepEqual(st.calls, [], '서버 앱 기록을 쓰지 않음');
});

test('서버 페이지: 바뀌어도 만들던 사본 3분 그대로 · 모르는 tag 의 다음 조각은 need · 주문 중이면 기다림', async () => {
  let t = 1e6; const now = () => t;
  const st = srvStore({ lessons: Array.from({ length: 3000 }, (_, i) => ({ t: i, text: '교훈 내용 ' + i + ' ' + Math.random().toString(36) })) });
  const eng = engine0();
  const H = makeVdHost({ S: st.S, ls: st.ls, engine: eng, now });
  const m = H.man({}), kk = m.ks.indexOf('lessons');
  const p0 = (await H.tunnel(mPart(kk, m.tg[kk], 0))).run;
  assert.ok(p0.b && p0.tag === m.tg[kk]);
  st.raw.put('lessons', [{ t: 1, text: '새것' }]); t += 30e3;
  const again = (await H.tunnel(mPart(kk, p0.tag, 0))).run;
  assert.equal(again.tag, p0.tag, '고정된 사본');
  assert.equal((await H.tunnel(mPart(kk, 'AAAAAA', 1))).run.err, 'need');
  const fresh = (await H.tunnel(mPart(kk, 'AAAAAA', 0))).run;
  assert.notEqual(fresh.tag, p0.tag, '처음 조각은 지금 것으로');
  eng.st.orderIntents = [{ id: 'x' }]; st.raw.put('lessons', [{ t: 2 }]); t += 60e3;
  assert.equal((await H.tunnel(mPart(kk, 'BBBBBB', 0))).run.wait, 3000, '주문 중: 기다림');
  t += 200e3;
  assert.equal((await H.tunnel(mPart(kk, p0.tag, 0))).run.wait, 3000, '3분 지난 사본은 안 씀');
  assert.deepEqual(st.calls, []);
});

test('서버 페이지 ackAudit 터널: 잔고 대조 상태 그대로 · 예전 확인 길은 그대로 · 저장·그림 없음', async () => {
  const H = await import('../../app/js/srvhost.js');
  const st = srvStore(fixture());
  let saved = 0, rendered = 0;
  const engine = { ...engine0(), st: { positions: [], orderIntents: [], day: {} }, prices: {}, timer: null, tick: async () => {}, start() {}, stop() {}, reload() {} };
  const host = H.makeSrvHost({ engine, S: st.S, ls: st.ls, render: () => { rendered++; }, setI: () => 0 });
  await host.api.cmd('mismatch', { m: 'KRW-BTC' });
  const before = host.api.status().mism;
  const r = await host.api.cmd('ackAudit', { m: mMan('') });
  assert.equal(r.ok, true); assert.equal(r.run.vd, 1); assert.ok(Array.isArray(r.run.ks));
  assert.deepEqual(host.api.status().mism, before, '대조 상태 그대로');
  assert.equal(rendered, 0);
  const r2 = await host.api.cmd('ackAudit', { m: 'KRW-BTC' });
  assert.equal(r2.msg, '확인했어요'); assert.deepEqual(host.api.status().mism, []);
  assert.equal(host.api.vdMan({}).vd, 1); assert.equal(typeof host.api.vdRaw({ k: 'levels' }).raw, 'string');
  assert.equal(saved, 0); assert.deepEqual(st.calls, []);
});

test('store: 보기만일 때만 읽은 이름 · 서버 기록 위에 쓰기는 메모리만 · 나오면 이 폰 기록 그대로', () => {
  localStorage.clear();
  S.save('levels', { mine: 1 }); S.save('lessons', [{ t: 1, text: '폰' }]); S.save('aicost', { mine: 5 });
  const snap0 = new Map(phoneLS._m);
  const seen = [];
  S.onViewRead(k => seen.push(k));
  S.load('levels', {}); assert.deepEqual(seen, [], '보기만이 아니면 안 셈');
  S.setLeaseHold('srv');
  S.load('levels', {}); assert.deepEqual(seen, ['levels']);
  S.setViewData('levels', JSON.stringify({ srv: 9 })); S.setViewData('lessons', JSON.stringify([{ t: 2, text: '서버' }]));
  assert.deepEqual(S.load('levels', {}), { srv: 9 });
  S.save('levels', { srv: 10 }); S.appendMany('lessons', [{ t: 3, text: '새' }]); S.remove('lessons');
  assert.deepEqual(S.load('levels', {}), { srv: 10 }); assert.equal(S.load('lessons', []).length, 2);
  S.save('aicost', { mine: 6 }); // 서버 기록이 아닌 것은 평소대로
  const v1 = S.shared(() => { S.setViewData('preds', JSON.stringify([{ id: 1 }])); const a = S.load('preds', []), b = S.load('preds', []); return [a, b]; });
  assert.equal(v1[0], v1[1], '같은 글은 한 번만 풂');
  assert.deepEqual([...phoneLS._m].filter(([k]) => k !== 'pt.aicost'), [...snap0].filter(([k]) => k !== 'pt.aicost'), '폰 저장소 그대로');
  S.onViewRead(null); S.clearViewData(); S.setLeaseHold('');
  assert.deepEqual(S.load('levels', {}), { mine: 1 }); assert.deepEqual(S.load('lessons', []), [{ t: 1, text: '폰' }]); assert.deepEqual(S.load('aicost', {}), { mine: 6 });
  assert.deepEqual(S.load('preds', []), []);
});

// 폰 ↔ 가짜 서버 (진짜 srvlink · 진짜 viewdata · 가짜 서버 안에 진짜 makeVdHost)
function rig({ route = false, old = false, now = () => Date.now(), want = ['levels', 'aicost', 'lessons', 'preds', 'cnModel', 'leaky', 'meetings'] } = {}) {
  localStorage.clear(); S.clearViewData(); S.setLeaseHold('srv');
  const F = makeFakeSrv();
  const st = srvStore(fixture());
  F.vdHost = makeVdHost({ S: st.S, ls: st.ls, engine: engine0() }); F.dataRoute = route; F.oldPage = old; F.masks = [SECRET];
  const du = makeDataUse({ ls: memLS(), setI: () => 0, now });
  const link = makeLink({ cfg: () => CFG, fetchImpl: F.fetch, du, setI: () => 0, ls: memLS(), hidden: () => false });
  const got = [];
  const vd = makeViewData({ link, S: { ...S, setViewData: (k, r) => { got.push(k); S.setViewData(k, r); } }, du, now, setI: () => 0, hidden: () => false, wait: () => tick(25) });
  vd.start(); for (const k of want) vd.want(k);
  return { F, st, du, link, vd, got };
}

test('폰: 터널로 받아 화면용 칸에 · 원한 것만 · 키 섞인 것·설정은 안 옴 · 📶 기록(d) · cid 없음', async () => {
  const { F, vd, got, du, link, st } = rig();
  const r = await vd.pull('enter');
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(new Set(got), new Set(['levels', 'aicost', 'lessons', 'cnModel', 'preds', 'meetings']));
  assert.deepEqual(S.load('levels', {}), fixture().levels);
  assert.equal(S.load('meetings', []).length, 30);
  assert.ok(!got.includes('leaky') && !got.includes('settings') && !got.includes('state'));
  assert.equal(F.vdCid, false, 'cid 를 안 보냄');
  assert.equal(F.cmdLog.length, 0, '평소 명령 길을 안 탐');
  const g = du.get(); assert.ok(g.today.d > 20e3 && g.today.c === 0, JSON.stringify(g.today));
  assert.match(dataLine(g), /기록 \d/);
  assert.ok(Number.isNaN(link.L.rtt), '속도 칩에 안 넣음');
  console.log(`첫 받기 (터널) ${(g.today.d / 1024).toFixed(0)}KB · 요청 ${F.vdCalls}`);
  assert.ok(g.today.d <= 1.6 * 1024 * 1024);
  // 바뀐 것 없음 → 목록 짧은 답 하나
  const c0 = F.vdCalls; got.length = 0;
  await vd.pull('poll');
  assert.equal(F.vdCalls - c0, 1); assert.deepEqual(got, []);
  // 하나만 바뀜 → 그것만
  st.raw.put('levels', { TARO: { lv: 4, title: '과장', hit: 70, n: 90 } });
  await vd.pull('poll');
  assert.deepEqual(got, ['levels']); assert.equal(S.load('levels', {}).TARO.lv, 4);
  vd.stop(); S.clearViewData(); S.setLeaseHold('');
});

test('폰: 큰 기록은 10분에 한 번 (탭 2분 · 매매 5분) · 하루 한도 · 끝난 뒤 늦은 답은 버림', async () => {
  let t = Date.now(); const now = () => t;
  const { vd, got, st, du } = rig({ now, want: ['preds', 'levels'] });
  vd.want = vd.want; // 그대로
  await vd.pull('enter'); assert.ok(got.includes('preds'));
  st.raw.put('preds', preds(20010)); got.length = 0;
  t += 30e3; vd.want('preds'); await vd.pull('poll'); assert.ok(!got.includes('preds'), '방금 받은 큰 기록');
  t += 100e3; vd.want('preds'); await vd.pull('tab'); assert.ok(got.includes('preds'), '탭을 열면 2분 뒤');
  st.raw.put('preds', preds(20020)); got.length = 0;
  t += 60e3; vd.want('preds'); await vd.pull('trade'); assert.ok(!got.includes('preds'));
  t += 250e3; vd.want('preds'); await vd.pull('trade'); assert.ok(got.includes('preds'));
  // 하루 한도
  du.add('d', VD.dayCap + 1); st.raw.put('levels', { x: 1 }); got.length = 0; vd.want('levels');
  assert.equal((await vd.pull('poll')).skip, 'cap'); assert.deepEqual(got, []);
  assert.equal((await vd.pull('manual')).ok, true); assert.ok(got.includes('levels'), '🔄 는 한도와 상관없이');
  // 원하지 않은 것(3분 넘게 안 읽음)은 안 받음
  st.raw.put('levels', { x: 2 }); got.length = 0; t += 200e3;
  await vd.pull('manual'); assert.deepEqual(got, []);
  // 끝 → 늦은 답 버림
  vd.want('levels'); st.raw.put('levels', { x: 3 }); got.length = 0;
  const p = vd.pull('manual'); vd.stop(); await p;
  assert.deepEqual(got, []);
  S.clearViewData(); S.setLeaseHold('');
});

test('폰: 끊김·조각 깨짐은 다시 · 서버 목록이 바뀌면 목록부터', async () => {
  const { F, vd, got } = rig({ want: ['levels', 'lessons'] });
  F.fail.vdNet = true;
  let r = await vd.pull('enter');
  assert.equal(r.ok, true, JSON.stringify(r)); assert.deepEqual(new Set(got), new Set(['levels', 'lessons']));
  F.fail.vdNet = false;
  // 조각이 한 번 깨짐 → 다시 받음
  let bad = 1; F.vdMut = run => { if (bad && run?.b) { bad = 0; run.b = run.b.slice(0, -4) + 'AAAA'; } };
  F.vdHost = makeVdHost({ S: srvStore({ ...fixture(), levels: { y: 1 } }).S, ls: srvStore({ ...fixture(), levels: { y: 1 } }).ls, engine: engine0() });
  got.length = 0; vd.D.mt = '';
  r = await vd.pull('manual');
  assert.equal(r.ok, true); assert.deepEqual(S.load('levels', {}), { y: 1 });
  F.vdMut = null;
  // 목록 순서가 바뀜 (k 다름) → 목록부터 다시
  const st2 = srvStore({ ...fixture(), aaa: { z: 1 }, levels: { y: 2 } });
  F.vdHost = makeVdHost({ S: st2.S, ls: st2.ls, engine: engine0() });
  got.length = 0;
  r = await vd.pull('manual'); await until(() => S.load('levels', {}).y === 2, 3000);
  assert.deepEqual(S.load('levels', {}), { y: 2 });
  vd.stop(); S.clearViewData(); S.setLeaseHold('');
});

test('폰: 다시 깐 서버(/srv/data)를 먼저 · 없으면 터널 · 예전 서버 앱이면 조용히 이 폰 기록', async () => {
  const a = rig({ route: true, want: ['levels', 'preds'] });
  assert.equal((await a.vd.pull('enter')).ok, true);
  assert.equal(a.vd.D.route, 'data'); assert.equal(a.F.vdCalls || 0, 0); assert.ok(a.F.dataCalls > 1);
  assert.deepEqual(S.load('levels', {}), fixture().levels);
  console.log(`첫 받기 (새 길) ${(a.du.get().today.d / 1024).toFixed(0)}KB`);
  a.vd.stop(); S.clearViewData();
  const b = rig({ route: false, want: ['levels'] });
  assert.equal((await b.vd.pull('enter')).ok, true); assert.equal(b.vd.D.route, 'tunnel');
  b.vd.stop(); S.clearViewData();
  const c = rig({ route: false, old: true, want: ['levels'] });
  const r = await c.vd.pull('enter');
  assert.ok(r.err); assert.equal(c.vd.D.route, 'off'); assert.deepEqual(c.got, []);
  assert.match(c.vd.line(), /예전 버전/);
  assert.equal((await c.vd.pull('poll')).err, 'off', '10분 쉼');
  c.vd.stop(); S.clearViewData(); S.setLeaseHold('');
});

test('보기만 폰 전체: 들어가 받기 → 화면은 서버 값 → 끄기 끝(기록 덧붙이기) → 이 폰 기록 + 덧붙인 줄만', async () => {
  const VW = await import('../../app/js/viewer.js');
  localStorage.clear(); S.clearViewData(); S.setLeaseHold('');
  S.save('levels', { mine: 1 }); S.save('lessons', [{ id: 'l0', t: 1, text: '폰 교훈' }]); S.save('outcomes', []);
  const before = new Map(phoneLS._m);
  const F = makeFakeSrv(); const st = srvStore(fixture());
  F.vdHost = makeVdHost({ S: st.S, ls: st.ls, engine: engine0() }); F.fence = 'on'; F.mode = { mode: 'on', sid: 'a'.repeat(16), phase: 'idle' };
  const engine = { cfg: { ...CFG, mode: 'live' }, st: { positions: [], day: {}, waits: [] }, prices: {}, timer: null, stop() {}, start() {}, reload() {}, stopRt() {} };
  let views = 0;
  const v = VW.makeViewer({ engine, ui: {}, doc: null, ls: phoneLS, dev: 'ph-vd', fetchImpl: F.fetch, setI: () => 0, LP: null, toast: () => {}, tgMute: () => {}, pushLog: () => {}, confirm: () => true, onViewData: () => { views++; } });
  v.enter('a'.repeat(16));
  for (const k of ['levels', 'lessons', 'aicost']) S.load(k, null); // 화면이 읽음
  await until(() => S.hasViewData('levels') && S.hasViewData('aicost'), 5000);
  assert.deepEqual(S.load('levels', {}), fixture().levels);
  S.save('levels', { touched: 1 }); // 보기만 중 화면이 써도 폰 저장소는 그대로
  await until(() => views > 0, 2000);
  assert.ok(F.calls.every(c => c.p !== '/srv/cmd' || c.body?.arg?.m?.startsWith?.('KRW-ZZVD')), '매매 명령 없음');
  // 끄기 끝 → 기록 덧붙이기
  F.recs = { lessons: [{ id: 'l9', t: 9, text: '서버 교훈' }], journal: [], outcomes: [] };
  F.mode = { mode: 'off', on: false, sid: 'a'.repeat(16), phase: 'idle', parked: true, held: 0, intents: 0, day: { d: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), t: 0, real: 0 } }; F.fence = 'off';
  await v.finishOff(F.mode);
  assert.equal(v.on, false); assert.equal(S.srvView(), false); assert.deepEqual(S.viewDataKeys(), []);
  assert.deepEqual(S.load('levels', {}), { mine: 1 }, '이 폰 기록 그대로');
  assert.deepEqual(S.load('lessons', []).map(x => x.id), ['l0', 'l9'], '서버 교훈은 덧붙이기로만');
  assert.equal(S.load('aicost', null), null, '서버에서 받은 것은 남지 않음');
  for (const [k, val] of before) if (!['pt.lessons', 'pt.state', 'pt.srvOn'].includes(k)) assert.equal(phoneLS.getItem(k), val, k);
  for (const k of phoneLS._m.keys()) assert.ok(!['pt.aicost', 'pt.preds', 'pt.cnModel', 'pt.meetings'].includes(k), '받은 화면용 기록이 폰 저장소에 없음 ' + k);
  // 늦게 와도 안 들어감
  v.vd.kick('manual'); await tick(30); assert.deepEqual(S.viewDataKeys(), []);
});

test('파일: 서비스 워커에 viewdata.js · 판 번호', () => {
  const sw = fs.readFileSync(new URL('../../app/sw.js', import.meta.url), 'utf8');
  assert.match(sw, /'js\/viewdata\.js'/);
  assert.match(sw, /^const V = 'pt-v228\.220';$/m);
  assert.match(fs.readFileSync(new URL('../../app/js/update.js', import.meta.url), 'utf8'), /APP_V = 'v228\.220'/);
  const m = fs.readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(m, /viewer\.vd\?\.kick\('tab', 300\)/);
  assert.match(fs.readFileSync(new URL('../../app/index.html', import.meta.url), 'utf8'), /id="vd-line"/);
});
