// 🚶 v228.45 복기·매도실 뒤로 안 다님: 모든 직원 × 모든 갈 곳 (쉬는 곳·수다·고양이·복기·매도 회의·메모·보고서) 길이
//  방 서쪽 틈 (x < −12.7 · 1.2 < z < 4.6) · 방 북쪽 유리 바로 뒤 (z 1.0~1.5) 를 안 지남 · 방 안은 문으로 들어가는 길만 · 고양이 길도
import test from 'node:test';
import assert from 'node:assert/strict';

function el() {
  const cls = new Set();
  return { style: { setProperty() {} }, classList: { add: c => cls.add(c), remove: c => cls.delete(c), contains: c => cls.has(c), toggle() {} }, appendChild: k => k, remove() {}, addEventListener() {}, querySelector: () => null, getContext: () => ({}) };
}
globalThis.document = { createElement: () => el(), addEventListener() {}, removeEventListener() {} };
const LF = await import('../../app/js/life3d.js');
const O3 = await import('../../app/js/office3d.js');

const [X0, Z0, X1, Z1, DAT, DW] = O3.RVR;
const KEYS = Object.keys(O3.SEAT3).filter(k => !O3.GONE3.has(k));
const west = q => q.x < X0 && q.z > 1.2 && q.z < 4.6; // 방 서쪽 벽과 바깥벽 사이 틈
const north = q => q.x > X0 - 0.5 && q.x < X1 && q.z > Z0 - 0.5 && q.z < Z0; // 방 북쪽 유리 바로 뒤
const inRoom = q => q.x > X0 && q.x < X1 && q.z > Z0 && q.z < Z1;
const bad = (pts, roomOk, tag) => {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.05));
    for (let j = 0; j <= n; j++) {
      const t = j / n, q = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
      assert.ok(!west(q), `${tag}: 방 서쪽 틈 ${JSON.stringify(q)} (${i})`);
      assert.ok(!north(q), `${tag}: 방 북쪽 뒤 ${JSON.stringify(q)} (${i})`);
      if (!roomOk) assert.ok(!inRoom(q), `${tag}: 방 안 ${JSON.stringify(q)} (${i})`);
    }
    // 방 남쪽 벽은 문으로만 넘음
    if ((a.z - Z1) * (b.z - Z1) < 0) { const x = a.x + (b.x - a.x) * (Z1 - a.z) / (b.z - a.z); if (x > X0 && x < X1) assert.ok(x > X0 + DAT && x < X0 + DAT + DW, `${tag}: 문 말고 벽 (${x})`); }
  }
};
// 자리 → 갈 곳 → 자리 (돌아오는 길은 trail3: 걸어온 점을 되짚음)
const both = (k, sp, roomOk, tag) => {
  const s = O3.seatSpot(k), go = [{ x: s.x, z: s.z }, ...sp.way, { x: sp.x, z: sp.z }];
  bad(go, roomOk, tag);
  const cs = []; for (const q of go.slice(1)) O3.crumb3(cs, q); // 걸어온 점 (자리에서 나와 걸으면 aim3 이 되짚어 옴)
  bad([{ x: sp.x, z: sp.z }, ...O3.trail3(k, cs, { x: s.x, z: s.z }, { key: 'seat', ...s })], roomOk, tag + ' (돌아옴)');
};
const petDefs = Object.entries(O3.CAT3).filter(([, d]) => d.pet).map(([n, d]) => [n, d.pet]);

test('🚶 그물: 왼쪽 통로가 방 서쪽 틈으로 안 내려감 · 문 앞 RD 는 동쪽(G)으로만 · 모든 점이 이어짐', () => {
  const { nodes, adj } = O3.NET3;
  for (const u of Object.keys(nodes)) for (const v of adj[u]) bad([{ x: nodes[u][0], z: nodes[u][1] }, { x: nodes[v][0], z: nodes[v][1] }], false, `${u}-${v}`);
  assert.deepEqual(adj.RD, ['G']);
  const seen = new Set(['A0']), todo = ['A0'];
  while (todo.length) for (const v of adj[todo.pop()]) if (!seen.has(v)) { seen.add(v); todo.push(v); }
  assert.equal(seen.size, Object.keys(nodes).length, '다 이어짐');
});

test('🚶 모든 직원 × 쉬는 곳·수다·고양이 쓰다듬기·자리 쉬러: 방 뒤·서쪽 틈·방 안을 안 지남', () => {
  let n = 0;
  for (const k of KEYS) for (const spot of LF.lifeSpots(k)) {
    const runs = spot === 'chat' ? KEYS.filter(w => w !== k && !O3.MEET3[w]).map(w => [w, null]) : spot === 'pet' ? petDefs.map(([, d]) => [null, d]) : [[spot === 'chief' ? 'CHIEF' : null, null]];
    for (const [w, cat] of runs) { const a = O3.lifeSpot3(k, spot, w, cat); if (!a) continue; both(k, a, false, `${k} → ${spot}${w ? ':' + w : ''}`); n++; }
  }
  for (const k of KEYS) for (const spot of ['water', 'coffee', 'window', 'wc']) { const a = O3.spotOf(k, { away: { spot, phase: 'go' } }); if (a.key === 'seat') continue; both(k, a, false, `${k} → away:${spot}`); n++; }
  for (const k of KEYS) for (const slot of [0, 1]) { const a = O3.spotOf(k, { carry: { slot, ph: 'go' } }); if (a.key === 'away:carry') { both(k, a, false, `${k} → 보고서 ${slot}`); n++; } }
  assert.ok(n > 300, n);
});

test('🚶 복기·매도 회의·메모: 문 앞 RD 로만 들어감 · 방 뒤·서쪽 틈 안 지남 · 왼쪽 직원도 방 동쪽으로 돌아옴', () => {
  let n = 0;
  for (const k of KEYS) {
    for (let i = 0; i < 6; i++) { both(k, O3.spotOf(k, { atReview: { i } }), true, `${k} 복기 ${i}`); n++; }
    for (let i = 0; i < O3.MEMO3.length; i++) { const m = O3.memoSpot(k, i); if (m) { both(k, m, true, `${k} 메모 ${i}`); n++; } }
    if (O3.SELL3[k]) { both(k, O3.spotOf(k, { atSell: true }), true, `${k} 매도 회의`); n++; }
  }
  assert.ok(n > 100, n);
  for (const k of ['NOVA', 'DIANA']) { const w = O3.spotOf(k, { atReview: { i: 0 } }).way; assert.ok(w.some(q => Math.abs(q.x + 5.7) < 1e-9), `${k} 방 동쪽 길목 G 로`); }
});

test('🐈 고양이 길 (모든 자리 → 모든 자리 · 빈 책상·다리 옆): 방 뒤·서쪽 틈·방 안 안 지남', () => {
  const names = [...Object.keys(O3.CAT3), ...['NOVA', 'TARO', 'VIBE', 'DIANA', 'LEVI', 'SIM', 'TAPE', 'WATCH'].flatMap(k => ['desk:' + k, 'rub:' + k])];
  const world = { net: O3.NET3, spot: O3.catSpot3 };
  let n = 0;
  for (const a of names) for (const b of names) {
    if (a === b) continue;
    const c = LF.mkCat(1, world, a), p = LF.catRoute(c, world, O3.catSpot3(b)); assert.ok(p, `${a} → ${b}`);
    bad([{ x: c.x, z: c.z }, ...p], false, `🐈 ${a} → ${b}`); n++;
  }
  assert.ok(n > 300, n);
});
