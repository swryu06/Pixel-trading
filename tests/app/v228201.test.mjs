// 🏫 v228.201 유진 새 기능 성적표
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i], get length() { return mem.size; } };
const Y = await import('../../app/js/yjscore.js'), V = await import('../../app/js/viewdata.js'), P = await import('../../app/js/proofboard.js'), T = await import('../../app/js/techlanes.js');
const T0 = Date.parse('2026-12-20T00:00:00Z');
const tr = (i, pct, o = {}) => ({ pid: `p${i}`, via: 'desk', mode: 'dry', pct, pnl: pct * 100, opened: new Date(T0 + i * 6e4).toISOString(), at: new Date(T0 + i * 6e4 + 3e4).toISOString(), ...o });
const none = (k, d) => d;
test('🏫 기능마다 따로 셈 · 모드/정리/다른 길 뺌 · 비교는 시작 뒤 매매만', () => {
  const L = [tr(0, -9)]; // 단골 시작 전 → 비교에서 뺌
  for (let i = 1; i <= 12; i++) L.push(tr(i, i % 4 ? 0.6 : -0.2, { ai: { dg: 1 } }), tr(i + 20, i % 2 ? -0.5 : 0.1));
  L.push(tr(50, 5, { ai: { dg: 1 }, mode: 'live' }), tr(51, 5, { ai: { dg: 1 }, gone: 1 }), tr(52, 5, { ai: { dg: 1 }, via: 'hunt' }), tr(53, null, { ai: { dg: 1 } }));
  const v = Y.yscView({}, L, null, none), r = v.rows.find(x => x.id === 'dangol');
  assert.equal(r.n, 12); assert.equal(r.win, 75); assert.equal(r.sum, 480); assert.deepEqual(r.g, ['👍', '잘함']);
  assert.ok(Math.abs(r.gap - (0.4 + 0.2)) < 1e-9); assert.equal(v.base.n, 13); assert.equal(v.all.n, 25);
});
test('🏫 10번 전엔 판단 안 함 · 애매하면 조금 +/−', () => {
  assert.equal(Y.yscGrade(Y.yscStat([1, 2, 3].map(tr)))[1], '아직 적음');
  const mix = s => Y.yscStat(Array.from({ length: 12 }, (_, i) => tr(i, (i % 2 ? 1 : -1) + s)));
  assert.equal(Y.yscGrade(mix(0.05))[1], '조금 +'); assert.equal(Y.yscGrade(mix(-0.05))[1], '조금 −'); assert.equal(Y.yscGrade(mix(-2))[1], '못함');
});
test('🏫 기술 길 · 상태(현황판) · 연습 기록 줄 · 빈 값·깨진 값에도 그려짐', () => {
  const id = T.TECH[0].id, st = { yjComboSt: { rd: 2, c: { rsi: {} }, L: {}, lr: [] }, tkTgSlSt: { w: Array.from({ length: 12 }, () => [1, 'A', -0.2]) }, yjlLog: [{ id: 'p1', ap: ['gk'] }] };
  const pb = { p: [['yjCombo', 's', 5, 30, 0, 0, 0, null, null, 0.1, null, null]], s: { r: ['dangol'], l: ['yjSeat'] } };
  const L = [tr(1, -0.3, { via: `tk:${id}`, ai: { yc: { k: 0.5 } } }), tr(2, 0.3, { ai: { dg: 1, yc: { k: 1 } } })];
  const v = Y.yscView({}, L, pb, (k, d) => st[k] ?? d);
  assert.equal(v.rows.find(x => x.id === `tk${T.TECH[0].fam}`).n, 1); assert.equal(v.rows.find(x => x.id === 'dangol').st, 'r');
  const h = Y.yscCard({}, L, pb, { get: (k, d) => st[k] ?? d, sw: { ready: true, st: { n: 0 }, pos: null } });
  for (const s of ['시험 2번 돎', 'n 5/30', '안 사길 잘함', '줄여 산 1번', '반박 있던 1번', '스스로 쉬는 중', '아직 끝난 거래 없음']) assert.ok(h.includes(s), s);
  for (const bad of [[undefined, null, null], [{}, [null, {}, { via: 'desk' }], { p: 'x', s: null }]]) { const x = Y.yscCard(bad[0], bad[1], bad[2], { get: () => 'x' }); assert.ok(!/undefined|NaN/.test(x)); }
});
test('🏫 읽는 기록은 서버 → 폰으로 옴 · 현황판 이름이 진짜 있음', () => {
  for (const k of Y.YSC.keys) assert.equal(V.viewOk(k), true, k);
  const ids = new Set(P.pbLanes().map(l => l.id)); for (const id of [...Y.YSC_F.map(f => f[4]).filter(Boolean), ...Y.YSC_P.map(p => p[0])]) assert.ok(ids.has(id), id);
});
