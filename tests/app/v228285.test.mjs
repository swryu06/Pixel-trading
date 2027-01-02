// 🔁 v228.285 끝나지 않는 분석: ① 폰이 다시 이을 때 끝난 회의를 '대기 중' 으로 ② 답 없는 바이낸스 연결이 회의를 못 붙잡게
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const VW = await import('../../app/js/viewer.js'), B = await import('../../app/js/bithumb.js');

test('🔁 폰: 끊긴 사이 끝난 회의 → 대기 중 · 아직 도는 회의 → 단계와 시작 시각', () => {
  const st = [], busy = [];
  const engine = { cfg: { relayIP: '1.2.3.4', relayKey: 'k'.repeat(20), mode: 'live' }, st: { positions: [], day: {}, watch: { coins: [] } }, prices: {}, timer: null, stop() {}, start() {}, reload() {}, save() {} };
  const v = VW.makeViewer({ engine, ui: { stage: (...a) => st.push(a), busy: (...a) => busy.push(a) }, doc: null, ls: globalThis.localStorage, dev: 'ph-7', fetchImpl: async () => ({ ok: false, status: 404, text: async () => '{}' }), setI: () => 0, setT: () => 0, LP: null, toast: () => {}, tgMute: () => {} });
  v.V.on = true;
  const id = Date.now() - 5e3; // 방금 시작한 회의 (v228.295 3분 넘으면 끝난 것으로 봄)
  const snap = (q, office) => v.frame({ t: 'snap', q, d: { pos: [], run: {}, day: {}, office } });
  snap(1, { meet: { on: true, m: '', id }, stage: { n: '시장 스캔', s: 0 }, busy: ['SIM'], sell: false });
  assert.deepEqual(st.at(-1), ['시장 스캔', 0, id]); assert.deepEqual(busy.at(-1), ['SIM', true]);
  snap(2, { meet: null, stage: { n: '', s: -1 }, busy: [], sell: false });
  assert.deepEqual(st.at(-1), ['', -1]); assert.deepEqual(busy.at(-1), ['SIM', false]);
});

test('⏱ 답 없는 연결: 머리말이 안 오거나 본문이 안 와도 끊고 · 끊기 신호도 보냄', async () => {
  let sig = null; const never = () => new Promise(() => {});
  await assert.rejects(B.pubJson('u', (u, o) => { sig = o.signal; return never(); }, 20), /시간 초과/); assert.equal(sig.aborted, true);
  await assert.rejects(B.pubJson('u', async () => ({ ok: true, json: never }), 20), /시간 초과/);
  await assert.rejects(B.pubJson('u', async () => ({ ok: false, status: 451 }), 20), /451/);
  assert.deepEqual(await B.pubJson('u', async () => ({ ok: true, json: async () => ({ a: 1 }) }), 1000), { a: 1 });
  assert.ok(B.PUB_MS <= 6000);
});

test('⏱ 시세·선물: 모두 답이 없어도 빈 값으로 끝남 (회의는 이어짐)', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); B._resetFutTab();
  const never = () => new Promise(() => {}), flush = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
  const p = Promise.all([B.binancePrices(['BTC', 'ETH'], never), B.binanceDerivs(['BTC', 'ETH'], never)]);
  await flush(); t.mock.timers.tick(B.PUB_MS); await flush(); t.mock.timers.tick(B.PUB_MS);
  assert.deepEqual(await p, [{}, {}]); B._resetFutTab();
});
