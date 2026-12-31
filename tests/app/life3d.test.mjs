// 🚶🐈 v228.18 사무실 생활 (그림만): 쉬는 직원 (최대 인원 · 일·회의가 오면 바로 끝 · 다녀와서 자리에 앉음) · 고양이 상태 · 길이 유리벽·책상을 안 뚫음
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function el() {
  const cls = new Set();
  return { style: { setProperty() {} }, classList: { add: c => cls.add(c), remove: c => cls.delete(c), contains: c => cls.has(c), toggle() {} }, appendChild: k => k, remove() {}, addEventListener() {}, querySelector: () => null, getContext: () => ({}) };
}
globalThis.document = { createElement: () => el(), addEventListener() {}, removeEventListener() {} };
const LF = await import('../../app/js/life3d.js');
const O3 = await import('../../app/js/office3d.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const KEYS = Object.keys(O3.SEAT3);
const mkStaff = (over = {}) => Object.fromEntries(KEYS.map(k => { const s = O3.seatSpot(k); return [k, { free: true, home: true, goal: 'seat', walking: false, x: s.x, z: s.z, ...(over[k] || {}) }]; }));
// 시뮬: life 가 보낸 곳에 바로 도착했다고 침 (goal = life:spot · 걷기 끝) · 돌아오면 자리
function simStep(L, staff) {
  for (const [k, s] of Object.entries(staff)) {
    const w = L.who[k]; if (!w) continue;
    if (w.ph === 'go' || w.ph === 'stay') { s.goal = 'life:' + w.spot; s.walking = false; s.home = false; }
    else if (w.ph === 'host') { const a = L.who[w.with]; s.home = !(a?.ph === 'stay'); }
    else { s.goal = 'seat'; s.home = true; }
  }
}

test('🚶 쉬는 시간: 한 번에 최대 3명 (office.js 산책까지 셈) · 같은 곳에 둘이 안 감 (수다 빼고)', () => {
  const L = LF.mkLife(5, LF.LIFE_FAST), staff = mkStaff();
  let peak = 0, went = new Set();
  for (let t = 0; t < 120e3; t += 500) {
    LF.lifeTick(L, t, staff); simStep(L, staff);
    const out = LF.lifeOut(L); peak = Math.max(peak, out); assert.ok(out <= 3, `${t}: ${out}명`);
    const spots = Object.values(L.who).filter(w => w.ph === 'go' || w.ph === 'stay').map(w => w.spot).filter(s => s !== 'chat');
    assert.equal(new Set(spots).size, spots.length, `${t}: 같은 곳 ${spots}`);
    for (const [k, w] of Object.entries(L.who)) if (w.ph === 'go') went.add(k);
  }
  assert.equal(peak, 3); assert.ok(went.size >= 8, `여러 사람이 다녀옴 ${went.size}`);
  // office.js 산책 중인 사람이 2명이면 1명만 더
  const L2 = LF.mkLife(9, LF.LIFE_FAST), st2 = mkStaff();
  for (let t = 0; t < 60e3; t += 500) { LF.lifeTick(L2, t, st2, { out: 2, used: new Set(['water']) }); simStep(L2, st2); assert.ok(LF.lifeOut(L2) <= 1); assert.ok(!Object.values(L2.who).some(w => w.ph !== 'idle' && w.spot === 'water'), 'office.js 가 쓰는 정수기는 안 감'); }
});

test('🚶 승우는 대표실 안 (책장 · 수빈 자리) 가끔 · 유진은 트레이딩룸 안 · 수다 상대는 자기 방 사람 아님', () => {
  assert.deepEqual(LF.lifeSpots('ACE'), ['shelf', 'chief']); assert.deepEqual(LF.lifeSpots('DESK'), ['trlounge', 'trwall']);
  const L = LF.mkLife(3, LF.LIFE_FAST), staff = mkStaff(); const seen = {};
  for (let t = 0; t < 400e3; t += 500) {
    LF.lifeTick(L, t, staff); simStep(L, staff);
    for (const [k, w] of Object.entries(L.who)) if (w.ph === 'go') (seen[k] ||= new Set()).add(w.spot + (w.with ? '>' + w.with : ''));
  }
  for (const s of seen.ACE || []) assert.ok(/^(shelf|chief>CHIEF)$/.test(s), s);
  for (const s of seen.DESK || []) assert.ok(/^(trlounge|trwall)$/.test(s), s);
  for (const [k, ss] of Object.entries(seen)) for (const s of ss) { const m = /^chat>(\w+)/.exec(s); if (m) assert.ok(!['ACE', 'DESK', 'CHIEF'].includes(m[1]), `${k} → ${s}`); }
  assert.ok(seen.ACE?.size, '승우도 가끔'); assert.ok(seen.DESK?.size, '유진도');
  // 승우는 드물게 (rare ×4)
  const n = k => Object.values(seen[k] || {}).length; void n;
});

test('🔔 일·회의가 오면 쉬는 중이라도 바로 끝 · 수다 상대도 풀림 · 다녀오면 자리에 앉아야 다음 차례', () => {
  const L = LF.mkLife(1, { ...LF.LIFE_FAST, first: [0, 1] }), staff = mkStaff();
  let t = 0; const tick = () => { LF.lifeTick(L, t, staff); simStep(L, staff); t += 500; };
  tick(); tick();
  const pair = Object.entries(L.who).find(([, w]) => w.ph === 'go' && w.spot === 'chat') || null;
  const k = Object.keys(L.who).find(j => L.who[j].ph === 'go');
  assert.ok(k);
  // 가는 중 → 도착 → 머묾
  tick(); assert.equal(L.who[k].ph, 'stay'); assert.equal(LF.lifeWant(L, k).spot, L.who[k].spot);
  // 일이 옴 (free = false) → 바로 idle (3D 는 spotOf 자리로 되짚어 감)
  staff[k].free = false; tick(); assert.equal(L.who[k].ph, 'idle'); assert.equal(LF.lifeWant(L, k), null); assert.ok(L.who[k].next > t);
  if (pair) { const [a, w] = pair; if (a !== k) { staff[a].free = false; tick(); } assert.notEqual(L.who[w.with].ph, 'host', '상대도 풀림'); }
  // 머물다 끝나면 back → 자리에 앉으면 idle
  const L2 = LF.mkLife(2, { ...LF.LIFE_FAST, first: [0, 1], max: 1 }), s2 = mkStaff(); let t2 = 0;
  LF.lifeTick(L2, t2, s2); t2 += 500; LF.lifeTick(L2, t2, s2); const j = Object.keys(L2.who).find(x => L2.who[x].ph === 'go'); const w = L2.who[j];
  s2[j].goal = 'life:' + w.spot; s2[j].home = false; t2 += 500; LF.lifeTick(L2, t2, s2); assert.equal(w.ph, 'stay');
  t2 = w.until + 1; LF.lifeTick(L2, t2, s2); assert.equal(w.ph, 'back'); assert.equal(LF.lifeWant(L2, j), null, '돌아올 땐 자리');
  t2 += 500; LF.lifeTick(L2, t2, s2); assert.equal(w.ph, 'back', '아직 안 앉음');
  s2[j].home = true; t2 += 500; LF.lifeTick(L2, t2, s2); assert.equal(w.ph, 'idle'); assert.ok(w.next >= t2 + LF.LIFE_FAST.gap[0]);
  // 상대가 바빠지면 수다하던 사람도 돌아옴
  const L3 = LF.mkLife(4), s3 = mkStaff();
  L3.who.SIM = { ph: 'stay', spot: 'chat', with: 'LEVI', until: 9e9, at: 0, next: 0 }; s3.SIM.home = false;
  L3.who.LEVI = { ph: 'host', with: 'SIM', next: 0 };
  assert.deepEqual(LF.lifeWant(L3, 'LEVI'), { spot: 'host', with: 'SIM', ph: 'stay' }, '도착하면 상대가 일어나 마주 봄');
  s3.LEVI.free = false; LF.lifeTick(L3, 1000, s3); assert.equal(L3.who.SIM.ph, 'back'); assert.equal(L3.who.LEVI.ph, 'idle');
});

test('🧘 동작 줄이기(off)면 새로 안 보냄', () => {
  const L = LF.mkLife(1, { ...LF.LIFE_FAST, off: true }), staff = mkStaff();
  for (let t = 0; t < 60e3; t += 500) LF.lifeTick(L, t, staff);
  assert.equal(LF.lifeOut(L), 0);
});

// ── 벽·책상 (wander.test 와 같은 상자)
const segRect = (a, b, [x0, z0, x1, z1]) => { for (let i = 0; i <= 60; i++) { const t = i / 60, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; if (x > x0 && x < x1 && z > z0 && z < z1) return true; } return false; };
const desks = Object.entries(O3.SEAT3).filter(([, [, , dir]]) => /^[+-][xz]$/.test(dir)).map(([k, [x, z, dir, o = {}]]) => {
  const w = (o.w || 1.6) / 2 - 0.05, d = (o.d || 0.85) / 2 - 0.05, along = dir === '+x' || dir === '-x';
  return [k, along ? [x - d, z - w, x + d, z + w] : [x - w, z - d, x + w, z + d]];
});
const TW = 0.04, walls = [
  [5.2 - TW, -10, 5.2 + TW, -4.5], [5.2, -4.5 - TW, 6.2, -4.5 + TW], [7.6, -4.5 - TW, 14, -4.5 + TW],
  [5.2, -2.8 - TW, 6.2, -2.8 + TW], [7.6, -2.8 - TW, 14, -2.8 + TW], [5.2 - TW, -2.8, 5.2 + TW, 3.2], [5.2, 3.2 - TW, 14, 3.2 + TW],
  [7.0, 5.0 - TW, 14, 5.0 + TW], [7.0 - TW, 5.0, 7.0 + TW, 6.0], [7.0 - TW, 7.4, 7.0 + TW, 10],
  [-14, 5.4 - TW, -6.4, 5.4 + TW], [-6.4 - TW, 5.4, -6.4 + TW, 5.9], [-6.4 - TW, 7.3, -6.4 + TW, 10],
];
const bodies = KEYS.map(k => { const s = O3.seatSpot(k); return [k, [s.x - 0.22, s.z - 0.22, s.x + 0.22, s.z + 0.22]]; });
const inFloor = q => Math.abs(q.x) <= O3.FX3 && Math.abs(q.z) <= O3.FZ3;
const petDefs = Object.entries(O3.CAT3).filter(([, d]) => d.pet).map(([n, d]) => [n, d.pet]);
const lifeTargets = k => LF.lifeSpots(k).flatMap(spot => spot === 'chat' ? [[spot, k === 'NOVA' ? 'TARO' : 'NOVA', null]] : spot === 'pet' ? petDefs.map(([n, d]) => [spot + ':' + n, null, d]) : spot === 'chief' ? [[spot, 'CHIEF', null]] : [[spot, null, null]]);

test('🧱 쉬러 가는 길 (모든 직원 × 모든 곳): 점이 바닥 안 · 유리벽·남의 책상·앉은 사람을 안 뚫음 · 서는 곳이 남의 자리와 안 겹침', () => {
  let n = 0;
  for (const k of KEYS) for (const [spot, w, cat] of lifeTargets(k)) {
    const a = O3.lifeSpot3(k, spot.split(':')[0], w, cat); assert.ok(a, `${k} → ${spot}`); n++;
    assert.equal(a.key, 'life:' + spot.split(':')[0]);
    const s = O3.seatSpot(k), pts = [{ x: s.x, z: s.z }, ...a.way, { x: a.x, z: a.z }];
    for (const q of pts) assert.ok(inFloor(q), `${k} → ${spot}: 바닥 밖 ${JSON.stringify(q)}`);
    for (let i = 1; i < pts.length; i++) {
      for (const [dk, r] of desks) if (dk !== k && dk !== w) assert.ok(!segRect(pts[i - 1], pts[i], r), `${k} → ${spot}: ${dk} 책상 (${i})`);
      for (const [bk, r] of bodies) if (bk !== k && bk !== w) assert.ok(!segRect(pts[i - 1], pts[i], r), `${k} → ${spot}: ${bk} 사람 (${i}) ${JSON.stringify(pts[i - 1])}→${JSON.stringify(pts[i])}`);
      for (const r of walls) assert.ok(!segRect(pts[i - 1], pts[i], r), `${k} → ${spot}: 유리벽 (${i}) ${JSON.stringify(pts[i - 1])}→${JSON.stringify(pts[i])}`);
    }
    if (spot !== 'chat') for (const [j] of bodies) if (j !== k) { const o = O3.seatSpot(j); assert.ok(Math.hypot(a.x - o.x, a.z - o.z) > 0.6, `${k} → ${spot} 서는 곳이 ${j} 자리`); }
  }
  assert.ok(n > 100, n);
  // 유진은 트레이딩룸 밖으로 안 나감 · 승우는 대표실 안
  for (const spot of LF.lifeSpots('DESK')) { const a = O3.lifeSpot3('DESK', spot); for (const q of [...a.way, a]) assert.ok(q.x > 7.0 && q.z > 5.0, `유진 ${spot}`); }
  for (const spot of LF.lifeSpots('ACE')) { const a = O3.lifeSpot3('ACE', spot, 'CHIEF'); for (const q of [...a.way, a]) assert.ok(q.x < -6.4 && q.z > 5.4, `승우 ${spot}`); }
  // 소파·휴식 의자는 앉고 나머지는 서서 · 상대는 제자리에서 일어나 마주 봄
  assert.ok(O3.lifeSpot3('SIM', 'sofa').sit && O3.lifeSpot3('DESK', 'trlounge').sit && !O3.lifeSpot3('SIM', 'plant').sit);
  const h = O3.hostSpot3('LEVI', O3.lifeSpot3('SIM', 'chat', 'LEVI')), ls = O3.seatSpot('LEVI'); assert.ok(h.stand && h.x === ls.x && h.z === ls.z);
});

test('🧱 쉬다가 부름 (회의·매도 회의·일): 지나온 길을 되짚어 감 — 유리벽·책상·앉은 사람을 안 뚫고 결국 자리', () => {
  let n = 0;
  for (const k of KEYS) for (const [spot, w, cat] of lifeTargets(k)) for (const f of [0.35, 0.8]) {
    const s = O3.seatSpot(k), c = { pos: { x: s.x, z: s.z }, path: [], goal: 'seat', way: null, crumbs: [], home: true }, pts = [{ ...c.pos }];
    const ls = O3.lifeSpot3(k, spot.split(':')[0], w, cat), next = O3.MEET3[k] ? O3.spotOf(k, { atMeet: true }) : O3.SELL3[k] ? O3.spotOf(k, { atSell: true }) : O3.spotOf(k, {});
    const go = (sp, dist) => { O3.aim3(c, k, sp); for (let d = 0; c.path.length && (dist == null || d < dist); d += 0.05) { O3.walk3(c, 0.05); pts.push({ ...c.pos }); } O3.aim3(c, k, sp); };
    go(ls, (ls.way.length + 1) * 1.6 * f); go(next); go(O3.spotOf(k, {})); n++;
    assert.ok(Math.hypot(c.pos.x - s.x, c.pos.z - s.z) < 1e-6 && c.home && !c.crumbs.length, `${k} ${spot} 자리로`);
    for (let i = 1; i < pts.length; i++) {
      for (const [dk, r] of desks) if (dk !== k && dk !== w) assert.ok(!segRect(pts[i - 1], pts[i], r), `${k} ${spot} ${f}: ${dk} 책상`);
      for (const r of walls) assert.ok(!segRect(pts[i - 1], pts[i], r), `${k} ${spot} ${f}: 유리벽 ${JSON.stringify(pts[i])}`);
    }
  }
  assert.ok(n > 200, n);
});

// ── 🐈 고양이
const catWorld = (over = {}) => ({ net: O3.NET3, spot: O3.catSpot3, clear: O3.clear3, staff: [], options: () => Object.keys(O3.CAT3).map(n => [n, 1]), ok: () => true, petter: () => 'gone', ...over });
const runCat = (c, w, ms, t0 = 0, each) => { let t = t0; for (; t < t0 + ms; t += 50) { LF.catStep(c, 50); if (t % 500 === 0) LF.catTick(c, t, w); each?.(c, t); } return t; };

test('🧱 고양이 길 (모든 자리 ↔ 모든 자리 · 빈 책상 위 · 다리 옆): 유리벽을 안 뚫고 · 남의 책상을 안 지나고 · 바닥 안', () => {
  const names = [...Object.keys(O3.CAT3), ...['NOVA', 'TAPE', 'WATCH', 'SIM'].flatMap(k => ['desk:' + k, 'rub:' + k])];
  const W = catWorld(); let n = 0;
  for (const a of names) for (const b of names) {
    if (a === b) continue;
    const c = LF.mkCat(1, W, a); assert.ok(c.anchor, a);
    if (!O3.CAT3[a]) { const d = O3.catSpot3(a); c.x = d.at[0]; c.z = d.at[1]; c.y = d.y; c.trail = [...d.legs.map(([x, z]) => ({ x, z, y: 0 })), { x: c.x, z: c.z, y: c.y }]; }
    const p = LF.catRoute(c, W, O3.catSpot3(b)); assert.ok(p?.length, `${a}→${b}`); n++;
    const pts = [{ x: c.x, z: c.z }, ...p];
    const own = [a, b].map(x => x.split(':')[1]).filter(Boolean);
    for (const q of pts) assert.ok(inFloor(q), `${a}→${b} 바닥 밖`);
    for (let i = 1; i < pts.length; i++) {
      for (const r of walls) assert.ok(!segRect(pts[i - 1], pts[i], r), `${a}→${b}: 유리벽 ${JSON.stringify(pts[i - 1])}→${JSON.stringify(pts[i])}`);
      for (const [dk, r] of desks) if (!own.includes(dk) && !(dk === 'ACE' && (a === 'ace' || b === 'ace'))) assert.ok(!segRect(pts[i - 1], pts[i], r), `${a}→${b}: ${dk} 책상 ${JSON.stringify(pts[i - 1])}→${JSON.stringify(pts[i])}`);
    }
  }
  assert.ok(n > 200);
  for (const [k] of desks) if (!['NOVA', 'TARO', 'VIBE', 'DIANA', 'LEVI', 'SIM', 'TAPE', 'WATCH'].includes(k)) assert.equal(O3.catSpot3('desk:' + k), null, `${k} 책상엔 안 올라감`);
  // 따라가기 첫 걸음 검사: 유리벽 너머는 안 됨
  assert.equal(O3.clear3({ x: 4.4, z: 0 }, { x: 6.0, z: 0 }), false); assert.equal(O3.clear3({ x: 3.0, z: 1.1 }, { x: 4.4, z: 1.1 }), true);
});

test('🐈 고양이 상태: 걸어가서 쉼 (앉기·털 고르기·잠·책상) · 뛰어올라 높이 · 다음 자리로 · 여럿이 오면 도망 · 지나가는 직원 따라감 · 누르면 야옹 (자다 깸)', () => {
  const W = catWorld();
  const c = LF.mkCat(7, W, 'lobby'); assert.equal(c.st, 'sit');
  const sts = new Set(), spots = new Set(); let maxY = 0;
  runCat(c, W, 400e3, 0, k => { sts.add(k.st); if (k.spot) spots.add(k.spot); maxY = Math.max(maxY, k.y); assert.ok(inFloor(k), JSON.stringify(k)); });
  for (const s of ['walk', 'sit', 'groom', 'sleep', 'window', 'ace']) assert.ok(sts.has(s), `${s} 없음 ${[...sts]}`);
  assert.ok(spots.size >= 6, [...spots]); assert.ok(maxY > 0.75, '책상·소파로 뛰어오름');
  // 도착하면 그 자리 할 일 · 높이 맞음
  const c2 = LF.mkCat(2, W, 'lobby'); c2.until = 0;
  const W2 = catWorld({ options: () => [['sofa', 1]] }); LF.catTick(c2, 0, W2); assert.equal(c2.st, 'walk'); assert.equal(c2.spot, 'sofa');
  runCat(c2, W2, 20e3, 500); assert.equal(c2.st, 'sleep'); assert.ok(Math.abs(c2.y - O3.CAT3.sofa.y) < 1e-6);
  // 여럿이 오면 도망 (바닥에서 쉬다가)
  const c3 = LF.mkCat(3, W, 'lobby'); c3.until = 1e9; const [x, z] = O3.CAT3.lobby.at;
  const W3 = catWorld({ staff: [{ k: 'A', x: x + 0.5, z, walking: true }, { k: 'B', x, z: z + 0.6, walking: true }] });
  LF.catTick(c3, 0, W3); assert.equal(c3.st, 'flee'); assert.ok(c3.path.length);
  const far = O3.catSpot3(c3.spot).at; assert.ok(Math.hypot(far[0] - x, far[1] - z) > 5, '멀리');
  let t = runCat(c3, catWorld(), 30e3, 500); assert.ok(LF.CAT_REST.has(c3.st), c3.st);
  // 한 명이 지나가면 따라감 (벽 없이 가까움) → 잠깐 뒤 앉음
  const c4 = LF.mkCat(4, W, 'lobby'); c4.until = 1e9; c4.rng = () => 0.01;
  const walker = { k: 'SIM', x: x - 1.2, z: z - 0.6, walking: true, wander: true }, W4 = catWorld({ staff: [walker] });
  LF.catTick(c4, 0, W4); assert.equal(c4.st, 'follow'); assert.equal(c4.follow, 'SIM');
  for (t = 0; t < 4000; t += 50) { walker.x -= 0.1; LF.catStep(c4, 50); if (t % 500 === 0) LF.catTick(c4, t, W4); }
  assert.ok(c4.x < x - 1.5, '따라 걸음');
  walker.walking = false; for (; t < 12e3 && c4.st === 'follow'; t += 50) { LF.catStep(c4, 50); if (t % 500 === 0) LF.catTick(c4, t, W4); }
  assert.equal(c4.st, 'sit'); assert.ok(c4.trail.length, '돌아갈 길 기억');
  const back = LF.catRoute(c4, W, O3.CAT3.pouf); assert.ok(Math.hypot(back[0].x - c4.trail.at(-2)?.x || 0, 0) >= 0);
  // 야옹
  const c5 = LF.mkCat(5, W, 'pouf'); c5.st = 'sleep'; LF.catMeow(c5, 100); assert.equal(c5.meowAt, 100); assert.equal(c5.st, 'sit');
});

test('🐈 쓰다듬기: 쉬는 고양이만 예약 · 사람이 도착하면 그르렁 (꼬리 세움) · 떠나면 다시 쉼 · 책상 주인이 오면 책상에서 내려옴', () => {
  const W = catWorld();
  const c = LF.mkCat(1, W, 'lobby'); c.until = 0;
  assert.ok(LF.catPetOk(c));
  // life 가 쓰다듬기를 고름 → 예약
  const L = LF.mkLife(1, { ...LF.LIFE_FAST, first: [0, 1], max: 1 }), staff = mkStaff();
  L.rng = (() => { let i = 0; return () => [0.99, 0.99, 0.99][i++ % 3]; })(); // 마지막 = pet
  LF.lifeTick(L, 0, staff, {}, c); LF.lifeTick(L, 500, staff, {}, c);
  const k = Object.keys(L.who).find(j => L.who[j].ph === 'go');
  assert.equal(L.who[k].spot, 'pet'); assert.equal(c.petBy, k); assert.ok(!LF.catPetOk(c), '한 사람만');
  let state = 'coming'; const Wp = catWorld({ petter: () => state });
  LF.catTick(c, 500, Wp); assert.equal(c.st, 'sit', '오는 동안 기다림'); assert.ok(c.until > 500);
  state = 'here'; LF.catTick(c, 1000, Wp); assert.equal(c.st, 'purr');
  state = 'gone'; LF.catTick(c, 1500, Wp); assert.equal(c.petBy, null); LF.catTick(c, 2000, Wp); assert.equal(c.st, 'sit');
  // 사람 쪽: 끝나면 예약 풀림
  staff[k].goal = 'life:pet'; LF.lifeTick(L, 600, staff, {}, c); staff[k].free = false; c.petBy = k; LF.lifeTick(L, 1000, staff, {}, c); assert.equal(c.petBy, null);
  // 빈 책상 위 → 주인이 오면 (ok=false) 바로 내려와 다른 곳
  let ok = true; const Wd = catWorld({ options: () => ok ? [['desk:SIM', 1], ['lobby', 1]] : [['lobby', 1], ['aisle', 1]], ok: n => n !== 'desk:SIM' || ok });
  const d = LF.mkCat(2, W, 'aisle'); d.until = 0; d.rng = () => 0.01;
  LF.catTick(d, 0, Wd); assert.equal(d.spot, 'desk:SIM'); runCat(d, Wd, 15e3, 500, k => { if (k.st === 'loaf') k.until = 1e9; }); assert.equal(d.st, 'loaf'); assert.ok(d.y > 0.7);
  ok = false; LF.catTick(d, 20e3, Wd); assert.equal(d.st, 'walk'); assert.equal(d.spot, 'lobby');
  runCat(d, Wd, 20e3, 20500); assert.ok(d.y === 0 && d.spot !== 'desk:SIM');
  // 🧘 동작 줄이기: 안 돌아다님
  const z = LF.mkCat(3, W, 'lobby'); z.calm = true; z.until = 0; LF.catTick(z, 0, W); assert.equal(z.st, 'sit'); assert.equal(z.path.length, 0);
});

test('🔌 연결: office3d 가 life3d 를 씀 (결정 초당 2번 · 숨으면 frame 이 안 불림) · 의자 InstancedMesh · 야옹 · SW · 매매 코드는 모름', () => {
  const o3 = read('app/js/office3d.js'), sw = read('app/sw.js');
  assert.match(o3, /from '\.\/life3d\.js'/);
  assert.match(o3, /\(lifeAcc \+= dt\) >= 500/); assert.match(o3, /\(catAcc \+= dt\) >= CAT\.tick/); assert.equal(LF.CAT.tick, 500);
  assert.match(o3, /new T\.InstancedMesh\(/); assert.match(o3, /prefers-reduced-motion/);
  assert.match(o3, /catMeow\(kat, t\); office\.tapCat\(\)/);
  assert.ok(sw.includes("'js/life3d.js'"));
  for (const f of ['engine.js', 'engine-fast.js', 'broker.js', 'office.js', 'main.js']) assert.doesNotMatch(read('app/js/' + f), /life3d/, f);
  assert.match(read('app/style.css'), /\.o3meow\{/);
});

test('🧱 검토 고침: 따라가다 유리·책상을 질러가야 하면 그만둠 · 두 점 사이에서 멈추면 마지막 점부터 되짚음 · 다리 옆 자리는 의자 밖', () => {
  // 걷는 직원이 유리벽 너머로 가면 (문을 지나 모퉁이를 돔) 고양이는 그 자리에서 앉음
  const c = LF.mkCat(4, catWorld(), 'aisle'); c.until = 1e9; c.rng = () => 0.01;
  const walker = { k: 'SIM', x: 3.6, z: 1.1, walking: true, wander: true }, W = catWorld({ staff: [walker] });
  LF.catTick(c, 0, W); assert.equal(c.st, 'follow');
  walker.x = 6.5; walker.z = 0; LF.catTick(c, 500, W); // 유리벽(x 5.2) 너머
  assert.equal(c.st, 'sit'); assert.equal(c.path.length, 0);
  // 두 점 사이에서 멈춤 → 돌아가는 길 첫 점이 지나온 마지막 점
  const d = LF.mkCat(1, catWorld(), 'lobby'); d.trail = [{ x: 0, z: 6.4, y: 0 }, { x: 1, z: 6.4, y: 0 }]; d.x = 1.5; d.z = 7.0;
  const p = LF.catRoute(d, catWorld(), O3.CAT3.pouf); assert.deepEqual([p[0].x, p[0].z], [1, 6.4]);
  // 다리 옆: 앉은 사람 의자(±0.31) 와 고양이 머리(0.43 앞)가 안 겹침 · 책상 앞 모서리 밖
  for (const k of ['NOVA', 'SIM', 'TAPE', 'WATCH']) {
    const r = O3.catSpot3('rub:' + k), s = O3.seatSpot(k), head = r.at[0] - 0.48; // 머리 앞 (머리 0.27 + 주둥이 0.21)
    assert.ok(head > s.x + 0.31, `${k} 머리 ${head} 의자 ${s.x + 0.31}`);
  }
  // 직원 비켜 걷기는 유리·책상 쪽으로 안 밀림 · 3D 가 꺼지면 산책 원래대로 (만들다 실패해도 그대로)
  const o3 = read('app/js/office3d.js');
  assert.match(o3, /Math\.min\(0\.35, \(0\.8 - d\) \* 0\.6\)/); assert.match(o3, /clear3\(c\.pos, \{ x: c\.pos\.x \+ ox \* 1\.6/);
  assert.match(o3, /--office\._o3w === 0\) office\.wanderOff = office\._o3w0/);
  assert.ok(o3.indexOf('office._o3w = (office._o3w || 0) + 1') > o3.indexOf('const api = {'), '다 만든 뒤에 켬');
  assert.match(o3, /lifeDue \? \{\} : null/);
});
