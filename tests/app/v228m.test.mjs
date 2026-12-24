// ☁️ v228 합치기 (서버 쪽 + 폰 쪽) 계약 맞춤 시험: 서버와 같은 계산 · 서버가 보내는 모양 · 끊긴 뒤 순서
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { makeFakeSrv, CFG, memLS, until, tick } = await import('./fakesrv.mjs');
const SM = await import('../../app/js/srvmode.js');
const VW = await import('../../app/js/viewer.js');
const H = await import('../../app/js/srvhost.js');
const MD = await import('../../server/mode.mjs');
const ST = await import('../../server/stream.mjs');

test('끄기 확정 manifestH: 폰 계산 = 서버 manifestHash (run 뺌 · 객체·글자 지문 모두)', () => {
  const m = { state: { h: 'aaaaaaaaaaaaaaaa:10', size: 10, n: 1 }, run: { h: 'bbbbbbbbbbbbbbbb:3', size: 3, n: 1 }, preds: { h: 'cccccccccccccccc:99', size: 99, n: 2 }, settings: { h: 'dddddddddddddddd:5', size: 5, n: 1 } };
  assert.equal(SM.manifestH(m), MD.manifestHash(m));
  assert.equal(SM.manifestH({ ...m, run: { h: 'eeeeeeeeeeeeeeee:4' } }), SM.manifestH(m), 'run 은 셈에서 뺌 (얼리면 바뀜)');
  assert.notEqual(SM.manifestH({ ...m, preds: { h: 'ffffffffffffffff:99' } }), SM.manifestH(m));
  const flat = Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.h]));
  assert.equal(SM.manifestH(flat), MD.manifestHash(flat));
});

test('서버 앱 ui 글 {t:ui, d:{f,a}} → runner 스트림이 받아 폰으로 (예전엔 버려짐)', () => {
  const hub = new ST.Hub({ noTimer: true });
  const sent = [];
  const emit = H.makeEmit({ send: s => sent.push(s) });
  const ui = { say: () => {}, stage: () => {}, render: () => {} };
  H.wrapUi(ui, emit);
  ui.say('ACE', '회의 시작'); ui.stage('ACE', 1); ui.render();
  for (const s of sent) hub.ingest(s);
  const lines = hub.ring.map(r => JSON.parse(r.line));
  assert.deepEqual(lines.map(l => [l.t, l.d.f]), [['ui', 'say'], ['ui', 'stage']]);
  assert.deepEqual(lines[0].d.a, ['ACE', '회의 시작']);
  // 예전 모양 {t:'ui', f, a} 도 그대로
  hub.ingest(JSON.stringify({ t: 'ui', f: 'note', a: ['x'] }));
  assert.equal(JSON.parse(hub.ring.at(-1).line).d.f, 'note');
});

function srvEngine() {
  return { cfg: { mode: 'live' }, st: { positions: [{ id: 'a', market: 'KRW-XRP', name: '리플', qty: 10, entry: 1000, stop: 980, target: 1050, openedAt: 5, via: 'meet' }], day: {}, kill: false, auto: null, orderIntents: [] }, timer: 1, prices: {}, tick: async () => {}, equity: () => 1e6, reload() {}, toggleKill() { this.st.kill = !this.st.kill; }, start() { this.timer = 1; }, stop() { this.timer = null; }, block: () => '' };
}
test('서버 앱: runner auditHold {ms} → 그 코인만 새 매수 쉼 · 목록에서 빠지면 다시', async () => {
  const e = srvEngine();
  const h = H.makeSrvHost({ engine: e, S: { settings: () => ({}), rawOf: () => '{}', storeIssue: {} }, ls: memLS({ 'pt.srvHost': '1' }), emit: () => {}, ui: {}, setI: () => 0 });
  assert.equal((await h.api.cmd('auditHold', { ms: ['KRW-XRP'] })).ok, true);
  assert.deepEqual(h.api.status().mism, ['KRW-XRP']);
  assert.match(e.block('buy', 'KRW-XRP'), /잔고가 달라/);
  assert.equal(e.block('buy', 'KRW-BTC'), '');
  await h.api.cmd('auditHold', { ms: [] });
  assert.deepEqual(h.api.status().mism, []);
});

test('서버 앱: 얼린 뒤 되돌림(unfreeze) → 주문 막기 풀고 근무 다시 (보유 없어도 얼리기 전에 근무 중이었으면)', async () => {
  const e = srvEngine(); e.st.positions = [];
  const h = H.makeSrvHost({ engine: e, S: { settings: () => ({}), rawOf: () => '{}', storeIssue: {} }, ls: memLS({ 'pt.srvHost': '1' }), emit: () => {}, ui: {}, setI: () => 0 });
  h.api.mode(true); e.timer = 1;
  await h.api.cmd('freeze');
  assert.equal(e.timer, null); assert.equal(h.api.status().frozen, true);
  await h.api.cmd('unfreeze');
  assert.equal(e.timer, 1, '얼리기 전 근무 → 다시 켬'); assert.equal(h.api.status().frozen, false);
  e.timer = null; await h.api.cmd('freeze'); await h.api.cmd('unfreeze');
  assert.equal(e.timer, null, '쉬던 앱은 그대로 쉼');
});

test('끊긴 뒤: 밀린 장면을 보여 주는 동안 새로 온 st 가 이김 (예전 st 가 덮지 않음)', async () => {
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' }; F.pos = [{ m: 'KRW-XRP', n: '리플', q: 10, e: 1000, s: 980, tg: 1050, via: 'meet', o: 1 }];
  const said = [];
  const ui = { say: (w, t) => said.push(t), busy: () => {}, stage: () => {}, fx: () => {}, alert: () => {} };
  const engine = { cfg: { ...CFG, mode: 'live' }, st: { positions: [], day: {}, kill: false, auto: null }, prices: {}, timer: null, stop() { this.timer = null; }, start() { this.timer = 1; }, api: null };
  const v = VW.makeViewer({ engine, ui, doc: null, ls: memLS(), dev: 'd1-y', fetchImpl: F.fetch, setI: () => 0, LP: null, toast: () => {}, tgMute: () => {}, pushLog: () => {} });
  try {
    v.enter('s1');
    assert.ok(await until(() => engine.st.positions.length === 1));
    v.link.sleep();
    const P = m => ({ m, n: m.slice(4), q: 1, e: 1000, s: 980, tg: 1050, via: 'meet', o: 1 });
    const old = Date.now() - 10e3;
    for (let i = 0; i < 4; i++) F.push('ui', { f: 'say', a: ['ACE', '밀린 말 ' + i] }, old + i);
    F.push('st', { pos: [P('KRW-XRP'), P('KRW-BTC')] }, old + 10); // 말풍선 뒤의 st (예전엔 말풍선 다 보인 뒤에야 적용)
    v.link.kick();
    assert.ok(await until(() => said.includes('밀린 말 0'), 3000), '밀린 장면 보여 주기 시작');
    assert.equal(engine.st.positions.length, 2, '밀린 st 는 말풍선을 기다리지 않고 바로');
    F.push('st', { pos: [P('KRW-XRP'), P('KRW-BTC'), P('KRW-ETH')] }); // 보여 주는 중에 새 st
    assert.ok(await until(() => engine.st.positions.length === 3, 3000));
    await tick(2500); // 밀린 말풍선이 다 지나감
    assert.equal(engine.st.positions.length, 3, '예전 st 가 새 st 를 덮지 않음');
    assert.ok(said.includes('밀린 말 3'), '밀린 장면은 차례대로');
  } finally { v.leave?.(); v.link.stop(); F.drop(); }
});
