// 🧭 v228.202 회의 점수 다시 맞추기
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i], get length() { return mem.size; } };
const R = await import('../../app/js/rescore.js'), E = await import('../../app/js/evgate.js'), V = await import('../../app/js/viewdata.js');
const D0 = Date.parse('2026-12-01T00:00:00+09:00'), DAY = 864e5;
let sd = 7; const rnd = () => { sd = (sd * 1103515245 + 12345) & 0x7fffffff; return sd / 0x7fffffff; }, g = () => rnd() + rnd() + rnd() + rnd() - 2;
// 민재: 거꾸로 · 재윤: 맞음 · 헌재: 상관없음 · 합계는 민재 위주
function mk(days = 16, per = 60, sig = 0.5) { sd = 7; const L = []; for (let d = 0; d < days; d++) for (let i = 0; i < per; i++) {
  const T = g(), Dd = g(), Lv = g(), total = 1.6 * T + 0.3 * Dd + 0.3 * Lv;
  L.push({ src: 'TEAM', at: new Date(D0 + d * DAY + i * 20 * 60e3).toISOString(), market: `KRW-C${i}`, total, need: 1.5, needBase: 1.5, parts: { TARO: T, DIANA: Dd, LEVI: Lv, Q: 0 }, xr: -0.3 + sig * Dd - sig * 0.6 * T + g() * 0.4 }); } return L; }
const NOW = D0 + 16 * DAY + 3600e3, all = L => R.sfxRoll(L, [], null, NOW, 99);
test('🧭 맞은 직원만 남김 · 거꾸로·상관없음은 뺌 · 고르는 비율은 지금과 같음', () => {
  const rows = E.evRows(mk()), m = R.sfxTrain(rows); assert.deepEqual(m.w.map(x => x[0]).filter(k => k !== 'LEVI'), ['DIANA']); assert.ok(m.ts.TARO < -2); assert.ok(m.ts.DIANA > 2);
  const now = rows.filter(r => r.pass).length, nw = rows.filter(r => R.sfxPick(m, r.x, r.pass)).length; assert.ok(Math.abs(nw - now) <= now * 0.05, `${nw}/${now}`);
});
test('🧭 신호가 있으면 증명 · 2번 연속이라야 실전 · 심판이 막으면 그대로', () => {
  const r = all(mk()), p = R.sfxProof(r.days); assert.equal(p.ok, true, JSON.stringify(p)); assert.ok(p.n.n >= 0.8 * p.b.n && p.n.n <= 1.25 * p.b.n);
  const yes = () => true; let a = R.sfxStep({}, r.days.slice(0, -1), r.days.at(-2).d, NOW, 'auto', yes); assert.equal(a.change, null);
  assert.equal(R.sfxStep(a.s, r.days.slice(0, -1), r.days.at(-2).d, NOW, 'auto', yes).change, null); // 같은 날 두 번은 안 셈
  const b = R.sfxStep(a.s, r.days, r.days.at(-1).d, NOW, 'auto', yes); assert.equal(b.change.k, 'open'); assert.equal(b.s.live, 1);
  assert.equal(R.sfxStep(a.s, r.days, r.days.at(-1).d, NOW, 'auto', () => false).change, null);
  assert.equal(R.sfxStep(a.s, r.days, r.days.at(-1).d, NOW, 'shadow', yes).change, null);
});
test('🧭 신호가 없으면 안 열림', () => { let n = 0; const L = mk(16, 60, 0); assert.equal(R.sfxProof(all(L).days).ok, false); });
test('🧭 엿보기 없음: 뒤 날짜 결과를 바꿔도 앞 날짜 요약은 같음', () => {
  const L = mk(), a = all(L).days, c = L.map(p => (Date.parse(p.at) >= D0 + 10 * DAY ? { ...p, xr: -p.xr } : p)), b = all(c).days;
  const cut = '2026-12-11'; assert.deepEqual(a.filter(x => x.d < cut), b.filter(x => x.d < cut)); assert.notDeepEqual(a.filter(x => x.d >= cut), b.filter(x => x.d >= cut));
});
test('🧭 채점 중인 날은 기다림 · 한 번에 2일 · 이어서', () => {
  const L = mk(), a = R.sfxRoll(L, [], null, NOW); assert.equal(a.more, true); const b = R.sfxRoll(L, a.days, a.last, NOW); assert.ok(b.last > a.last);
  const P = L.map((p, i) => (i === L.length - 1 ? { ...p, xr: null } : p)); assert.equal(R.sfxRoll(P, [], null, NOW, 99).last, '2026-12-15');
});
test('🧭 실전 뒤 5일 못하면 되돌림 · 그 뒤 날짜로만 다시 · 나으면 보통 크기', () => {
  const day = (i, dn) => ({ d: `2026-12-${String(i).padStart(2, '0')}`, b: [5, -2, 1], n: [5, -2 + dn * 5, 2], a: [2, 0, 1], h: [2, -1, 0], k: 1 });
  const up = Array.from({ length: 10 }, (_, i) => day(i + 1, 0.3 + i % 2 * 0.05)), s = { live: 1, from: '2026-12-10', seen: '2026-12-10' };
  const bad = [...up, ...Array.from({ length: 5 }, (_, i) => day(i + 11, -0.2))], x = R.sfxStep(s, bad, '2026-12-15'); assert.equal(x.change.k, 'close'); assert.equal(x.s.live, 0); assert.equal(R.sfxProof(bad, x.s.cut).D, 0);
  const ok = [...up, ...Array.from({ length: 5 }, (_, i) => day(i + 11, 0.2))], y = R.sfxStep(s, ok, '2026-12-15'); assert.equal(y.change.k, 'full'); assert.equal(R.sfxSize({ g: y.s }), 1);
  assert.equal(R.sfxStep(s, ok, '2026-12-15', NOW, 'shadow').s.live, 0);
});
test('🧭 회의 연결: 연습이면 null · 실전이면 들임·보류 · AI 안 본 후보 뺌 · 🏆 먼저 · 오류는 예전 그대로', () => {
  mem.clear(); const m = { ...R.sfxTrain(E.evRows(mk())), at: Date.now() }, B = [{ market: 'A', total: 2, parts: { TARO: 1.5, DIANA: -1.5 } }, { market: 'B', total: 0.5, parts: { TARO: -1, DIANA: 1.9 } }, { market: 'C', total: 3, ai0: 1, parts: {} }];
  const o = { need: 1.5, needBase: 1.5, m }; assert.equal(R.sfxBoard({}, B, { ...o, st: {} }), null); assert.equal(R.sfxBoard({ reScore: 'shadow' }, B, { ...o, st: { g: { live: 1 } } }), null);
  const r = R.sfxBoard({}, B, { ...o, st: { g: { live: 1 } } }); assert.equal(r.map.get('A').act, 'hold'); assert.equal(r.map.get('B').act, 'in'); assert.equal(r.map.has('C'), false); assert.equal(r.size, 0.5);
  assert.equal(R.sfxBoard({}, B, { ...o, m: { ...m, at: Date.now() - 3 * DAY }, st: { g: { live: 1 } } }), null);
  const mkE = tn => ({ cfg: {}, tnTick: () => 'T', pickGateFor: () => () => tn, pickLive: () => true, pickSizeX: () => 0.7 });
  const e = mkE(null); R.sfxInstall(e); assert.equal(e.tnTick(), 'T'); assert.equal(e.pickGateFor()(B, 'n', 1.5, 1.5, null), null); assert.equal(e.pickLive(), true); assert.equal(e.pickSizeX(), 0.7);
  mem.set('pt.sfxState', JSON.stringify({ g: { live: 1 } })); mem.set('pt.sfxModel', JSON.stringify(m));
  const h = mkE(null); R.sfxInstall(h, { on: () => false }); assert.equal(h.pickGateFor()(B, 'n', 1.5, 1.5, null)?.w, 'rs'); assert.equal(h.pickLive(), true); assert.equal(h.pickSizeX(), 0.5);
  assert.equal(h.pickGateFor()(B, 'n', 1.5, 1.5, { open: true }), null); h.cfg = { reScore: 'off' }; assert.equal(h.pickLive(), false);
  const w = mkE({ w: 'cons' }); R.sfxInstall(w); assert.equal(w.pickGateFor()(B)?.w, 'cons'); assert.equal(w.pickSizeX(), 0.7);
});
test('🧭 틱·저장·카드 · 폰으로 가는 기록', () => {
  mem.clear(); const L = mk(); for (let i = 0; i < 12; i++) R.sfxTick({}, NOW + i * 6e5, { list: L }); assert.ok(R.sfxDays().length >= 10); assert.ok(R.sfxModel().w.length); assert.equal(R.sfxTick({}, NOW + 12 * 6e5, { list: L }), null);
  assert.equal(R.sfxTick({ reScore: 'off' }, NOW, { list: L }), null); const h = R.sfxCard({}); assert.match(h, /연습 중/); assert.match(h, /거꾸로였던 점수: 민재 차트/); assert.ok(!/undefined|NaN/.test(h));
  for (const k of ['sfxState', 'sfxDaily', 'sfxModel']) assert.equal(V.viewOk(k), true); mem.clear(); assert.match(R.sfxCard({}, String, true), /아직 계산 전/);
  mem.set('pt.sfxModel', '{"w":[["X",1]]}'); mem.set('pt.sfxDaily', '"x"'); assert.ok(R.sfxCard({})); assert.equal(R.sfxPhase({}), 'shadow');
});
