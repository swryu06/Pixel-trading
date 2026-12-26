// 🚶 토론팀 자리 + 쉬는 시간 산책 (그림만): 강혁·동헌 책상 · 토론 때 회의실로 걸어갔다 옴 · 산책은 최대 2명 · 일·회의 중엔 안 감 · 부르면 바로 감
import test from 'node:test';
import assert from 'node:assert/strict';

function fakeCtx() { return { save() {}, restore() {}, setTransform() {}, measureText: s => ({ width: [...String(s)].length * 5 }), set font(v) {}, fillRect() {}, fillText() {}, drawImage() {}, beginPath() {}, arc() {}, fill() {}, stroke() {}, moveTo() {}, lineTo() {}, rect() {}, clip() {} }; }
function el() {
  const kids = [], cls = new Set();
  return {
    width: 0, height: 0, style: { setProperty() {} }, textContent: '', offsetWidth: 60, offsetHeight: 20, scrollHeight: 10, clientHeight: 10, parentNode: null,
    classList: { add: (...c) => c.forEach(x => cls.add(x)), remove: (...c) => c.forEach(x => cls.delete(x)), contains: c => cls.has(c), toggle: (c, v) => ((v ?? !cls.has(c)) ? cls.add(c) : cls.delete(c)) },
    appendChild: k => { kids.push(k); return k; }, remove() {}, addEventListener() {}, querySelector: () => null, closest: () => null,
    getContext: () => fakeCtx(), getBoundingClientRect: () => ({ width: 360, height: 460, left: 10, top: 20 }),
  };
}
globalThis.document = { createElement: () => el(), createTextNode: s => ({ textContent: s }), addEventListener() {}, removeEventListener() {} };
globalThis.requestAnimationFrame = () => 1;
globalThis.cancelAnimationFrame = () => {};
{ const st = globalThis.setTimeout; globalThis.setTimeout = (f, ms) => { const t = st(f, ms); t.unref?.(); return t; }; }
const OF = await import('../../app/js/office.js');
const O3 = await import('../../app/js/office3d.js');

const mk = (seed = 7, zo = false) => { const o = new OF.Office(el(), el()); o.rng = OF.mkRng(seed); if (zo) o.setZenOff(true); return o; };
const run = (o, ms, dt = 200, each) => { for (let t = 0; t < ms; t += dt) { o.t += dt; o.step(dt); each?.(o); } };
const inside = ([x, y], m = 0) => x >= m && x <= OF.W - m && y >= 24 + m && y <= OF.H - m;
const inside3 = ({ x, z }, m = 0.2) => Math.abs(x) <= O3.FX3 - m && Math.abs(z) <= O3.FZ3 - m;

test('🪑 토론팀 자리: 강혁·동헌 책상이 3D·픽셀 둘 다 있음 (도현 빼기 켬/끔) · 자리와 회의 자리는 다름', () => {
  for (const zo of [false, true]) {
    const L = OF.layout(zo);
    for (const k of ['BULL', 'BEAR']) {
      assert.ok(L.seats[k] && L.meet[k], `${k} 픽셀 자리·회의 자리 (zo=${zo})`);
      assert.notDeepEqual(L.seats[k], L.meet[k]);
    }
  }
  // 🗣 3D 새 배치: 강혁·동헌은 회의실 1 탁자에 늘 앉아 있음 (자리 = 회의 자리 · 책상 없음)
  for (const k of ['BULL', 'BEAR']) {
    assert.ok(O3.SEAT3[k], `${k} 3D 자리`);
    const s = O3.seatSpot(k), m = O3.spotOf(k, { atMeet: true });
    assert.equal(s.desk, false); assert.ok(inside3(s));
    assert.equal(m.key, 'meet'); assert.ok(Math.hypot(s.x - m.x, s.z - m.z) < 1e-9, '자리가 곧 회의실 1');
    assert.ok(m.z < -4.5 && m.x > 5.2, '회의실 1 은 오른쪽 뒤');
  }
  // 토론 자리는 서로 마주 봄 (탁자 가운데를 봄)
  const b = O3.spotOf('BULL', { atMeet: true }), e = O3.spotOf('BEAR', { atMeet: true });
  assert.ok(Math.abs(Math.abs(b.yaw - e.yaw) - Math.PI) < 0.2, '마주 봄');
});

test('🗣 토론이 열리면 강혁·동헌이 길을 따라 회의실로 → 끝나면 자리로 (픽셀) · 3D 길도 끝이 회의 자리·자리', () => {
  for (const zo of [false, true]) {
    const o = mk(3, zo); o.wanderOff = true;
    o.gather([], zo ? ['BULL', 'BEAR'] : ['BULL', 'BEAR', 'ZEN']);
    for (const k of ['BULL', 'BEAR']) {
      const p = o.people[k]; assert.ok(p.atMeet && p.path.length >= 3, `${k} 걸어감 (순간 이동 아님)`);
      for (const q of p.path) assert.ok(inside(q), 'bounds');
    }
    run(o, 20000);
    for (const k of ['BULL', 'BEAR']) assert.deepEqual([o.people[k].x, o.people[k].y], o.L.meet[k], `${k} 회의 자리 도착`);
    o.endMeeting();
    for (const k of ['BULL', 'BEAR']) assert.ok(!o.people[k].atMeet && o.people[k].path.length >= 2);
    run(o, 20000);
    for (const k of ['BULL', 'BEAR']) assert.deepEqual([o.people[k].x, o.people[k].y], o.L.seats[k], `${k} 자리로 돌아옴`);
  }
  for (const k of ['INSP']) { // 3D: 회의 때 걸어가는 사람은 다인 (리스크방 → 회의실 1) · 강혁·동헌은 이미 회의실 1
    const s = { key: 'seat', ...O3.seatSpot(k) }, m = O3.spotOf(k, { atMeet: true });
    const go = O3.route3(k, s, 'seat', m), back = O3.route3(k, m, 'meet', s);
    assert.ok(go.length >= 3, '3D 길 (여러 토막)'); assert.deepEqual(go.at(-1), { x: m.x, z: m.z }); assert.deepEqual(back.at(-1), { x: s.x, z: s.z });
    for (const q of go) assert.ok(inside3(q));
  }
});

test('🚶 산책: 한 번에 최대 2명 · 일·회의 중인 사람은 안 감 · 다녀오면 자리 · 같은 씨앗이면 같은 움직임', () => {
  const trace = seed => {
    const o = mk(seed); let maxAway = 0, went = 0; const log = [];
    o.setBusy('TARO', true); // 계속 일하는 중
    o.gather([], ['BULL', 'BEAR', 'ZEN']); o.people.BULL.busy = true; // 회의 중
    run(o, 40 * 60e3, 250, oo => {
      const away = Object.entries(oo.people).filter(([, p]) => p.away);
      maxAway = Math.max(maxAway, away.length);
      for (const [k, p] of away) {
        assert.ok(k !== 'TARO' && k !== 'BULL', `${k} 일·회의 중엔 안 감`);
        if (p.away.at === oo.t - 250 || p.away.at === oo.t) { went++; log.push(`${k}:${p.away.spot}`); }
        for (const q of p.path) assert.ok(inside(q), `${k} 길 바닥 안`);
      }
    });
    return { maxAway, went, log: log.join(','), o };
  };
  const a = trace(11), b = trace(11);
  assert.ok(a.maxAway <= OF.WANDER.max && a.maxAway >= 1, `최대 ${a.maxAway}명`);
  assert.ok(a.went >= 5, `40분에 여러 번 (${a.went})`);
  assert.equal(a.log, b.log, '같은 씨앗 → 같은 산책');
  // 돌아온 사람은 자리에
  const o = a.o; o.wanderOff = true; run(o, 120e3);
  for (const [k, p] of Object.entries(o.people)) if (!p.atMeet && !p.atSell && !p.away) assert.deepEqual([p.x, p.y], o.L.seats[k], `${k} 자리`);
});

test('🚶 장소마다 길이 바닥 안 · 화장실은 안 보였다가 다시 나옴 · 수다는 옆 사람 옆 · 3D 길도 바닥 안', () => {
  for (const zo of [false, true]) {
    const L = OF.layout(zo);
    for (const k of Object.keys(L.seats)) for (const spot of Object.keys(OF.AWAY)) {
      const w = spot === 'chat' ? (k === 'NOVA' ? 'TARO' : 'NOVA') : null;
      const r = OF.pxAwayRoute(k, spot, L, w); assert.ok(r?.length, `${k} ${spot}`);
      for (const q of r) assert.ok(inside(q), `${k} ${spot} ${q}`);
      if (O3.GONE3.has(k) || O3.GONE3.has(w)) continue; // 도현·성안은 3D 에 없음
      const s3 = O3.spotOf(k, { away: { spot, phase: 'go', with: w } });
      assert.equal(s3.key, 'away:' + spot); assert.ok(inside3(s3), `${k} ${spot} 3D 자리`);
      for (const q of s3.way) assert.ok(inside3(q), `${k} ${spot} 3D 길`);
      const back = O3.route3(k, s3, s3.key, { key: 'seat', ...O3.seatSpot(k) }, s3.way);
      assert.deepEqual(back.at(-1), { x: O3.seatSpot(k).x, z: O3.seatSpot(k).z }, '3D 돌아오는 길 끝은 자리');
    }
  }
  const o = mk(5); o.wanderOff = true;
  assert.ok(o.goWander('SIM', 'wc'));
  let hid = false; run(o, 120e3, 200, oo => { if (oo.people.SIM.hidden) hid = true; });
  assert.ok(hid, '화장실 안에선 안 보임'); assert.ok(!o.people.SIM.hidden && !o.people.SIM.away); assert.deepEqual([o.people.SIM.x, o.people.SIM.y], o.L.seats.SIM);
  assert.ok(o.goWander('NOVA', 'chat')); assert.equal(o.people.NOVA.away.with, 'TARO', '가장 가까운 사람');
  assert.match(o.awayText('NOVA'), /💬 .+와 수다/);
  assert.ok(!o.goWander('TARO'), '수다 상대는 자리에');
});

test('🚶 산책 중에 회의·일·매도 회의가 오면 바로 그쪽으로 (산책 끝 · 길은 지금 위치에서 시작)', () => {
  const o = mk(9); o.wanderOff = true;
  assert.ok(o.goWander('BULL', 'water')); run(o, 3000);
  const at = [o.people.BULL.x, o.people.BULL.y];
  o.gather([], ['BULL', 'BEAR', 'ZEN']);
  const p = o.people.BULL;
  assert.ok(!p.away && p.atMeet && !p.hidden);
  assert.ok(Math.hypot(p.path[0][0] - at[0], p.path[0][1] - at[1]) < 60, '지금 위치 근처부터');
  run(o, 30000); assert.deepEqual([p.x, p.y], o.L.meet.BULL);
  // 3D: 산책 중 → 회의: 거꾸로 걸어 나와 회의 자리
  const s3 = O3.spotOf('BULL', { away: { spot: 'water', phase: 'go' } }), m = O3.spotOf('BULL', { atMeet: true });
  const r = O3.route3('BULL', s3, s3.key, m, s3.way); assert.deepEqual(r.at(-1), { x: m.x, z: m.z }); assert.ok(r.length > 3);
  // 일 (분석 직원): 자리로
  assert.ok(o.goWander('NOVA', 'coffee')); run(o, 2000);
  o.setBusy('NOVA', true); assert.ok(!o.people.NOVA.away); assert.deepEqual(o.people.NOVA.path.at(-1), o.L.seats.NOVA);
  // 매도 회의
  assert.ok(o.goWander('WATCH', 'window')); run(o, 2000);
  o.sellMeeting(true); assert.ok(!o.people.WATCH.away && o.people.WATCH.atSell);
  // 산책 장소가 겹치지 않음 (수다 빼고)
  const o2 = mk(2); o2.wanderOff = true; assert.ok(o2.goWander('SIM', 'wc')); assert.ok(!o2.goWander('NOVA', 'wc'));
});

test('🌙 절전이면 산책도 멈춤 (rAF 멈춤 · 시간 안 감) · 30fps 그대로', () => {
  const o = mk(1); o.paused = true; assert.equal(o.paused, true); assert.equal(o.raf, 0);
  const src = OF.Office.toString();
  assert.match(src, /dt >= \(show \? 30 : 66\)/);
});

const segRect = (a, b, [x0, z0, x1, z1]) => { // 선분이 상자 안을 지나는지 (촘촘히 찍어 봄)
  for (let i = 0; i <= 60; i++) { const t = i / 60, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; if (x > x0 && x < x1 && z > z0 && z < z1) return true; }
  return false;
};
const desks = Object.entries(O3.SEAT3).filter(([, [, , dir]]) => /^[+-][xz]$/.test(dir)).map(([k, [x, z, dir, o = {}]]) => {
  const w = (o.w || 1.6) / 2 - 0.05, d = (o.d || 0.85) / 2 - 0.05, along = dir === '+x' || dir === '-x';
  return [k, along ? [x - d, z - w, x + d, z + w] : [x - w, z - d, x + w, z + d]];
});
// 유리벽: [x0, z0, x1, z1] 얇은 상자 (문 자리는 뺌)
const TW = 0.04, walls = [ // 🏢 3D 새 배치 (28×20): 회의실 1 · 회의실 2(리스크) · 트레이딩룸 · 대표실
  [5.2 - TW, -10, 5.2 + TW, -4.5], [5.2, -4.5 - TW, 6.2, -4.5 + TW], [7.6, -4.5 - TW, 14, -4.5 + TW], // 회의실 1 (문: 남쪽 x 6.2~7.6)
  [5.2, -2.8 - TW, 6.2, -2.8 + TW], [7.6, -2.8 - TW, 14, -2.8 + TW], [5.2 - TW, -2.8, 5.2 + TW, 3.2], [5.2, 3.2 - TW, 14, 3.2 + TW], // 회의실 2 (문: 북쪽 x 6.2~7.6)
  [7.0, 5.0 - TW, 14, 5.0 + TW], [7.0 - TW, 5.0, 7.0 + TW, 6.0], [7.0 - TW, 7.4, 7.0 + TW, 10], // 트레이딩룸 (문: 서쪽 z 6.0~7.4)
  [-14, 5.4 - TW, -6.4, 5.4 + TW], [-6.4 - TW, 5.4, -6.4 + TW, 5.9], [-6.4 - TW, 7.3, -6.4 + TW, 10], // 대표실 (문: 동쪽 z 5.9~7.3)
  [-12.7, 1.5 - TW, -6.1, 1.5 + TW], [-12.7 - TW, 1.5, -12.7 + TW, 4.35], [-6.1 - TW, 1.5, -6.1 + TW, 4.35], [-12.7, 4.35 - TW, -7.65, 4.35 + TW], [-6.55, 4.35 - TW, -6.1, 4.35 + TW], // 📚 v228.41 복기·매도실 (문: 남쪽 x −7.65~−6.55)
  [-10.8, 2.52, -7.9, 3.32], // 📚 긴 탁자
];
// 앉은 사람 (자리 · 반지름 0.22): 지나가면 안 됨
const bodies = Object.keys(O3.SEAT3).map(k => { const s = O3.seatSpot(k); return [k, [s.x - 0.22, s.z - 0.22, s.x + 0.22, s.z + 0.22]]; });

test('🚶 3D 산책 길은 책상·유리벽을 뚫지 않음 (문으로만 드나듦)', () => {
  for (const k of Object.keys(O3.SEAT3)) for (const spot of Object.keys(OF.AWAY)) {
    const w = spot === 'chat' ? (k === 'NOVA' ? 'TARO' : 'NOVA') : null;
    const s = O3.seatSpot(k), a = O3.spotOf(k, { away: { spot, phase: 'go', with: w } });
    const pts = [{ x: s.x, z: s.z }, ...a.way, { x: a.x, z: a.z }];
    for (let i = 1; i < pts.length; i++) {
      for (const [dk, r] of desks) if (dk !== k && dk !== w) assert.ok(!segRect(pts[i - 1], pts[i], r), `${k} → ${spot}: ${dk} 책상을 지남 (${i})`);
      for (const r of walls) assert.ok(!segRect(pts[i - 1], pts[i], r), `${k} → ${spot}: 유리벽 (${i}) ${JSON.stringify(pts[i - 1])}→${JSON.stringify(pts[i])}`);
    }
  }
});

test('🚶 3D 걷는 중에 부름이 바뀌어도 (산책 → 회의·매도 회의·일 · 돌아오다 회의) 지나온 길을 되짚어 감 — 책상·유리벽·앉은 사람을 안 뚫음', () => {
  const sim = (k, plan) => { // plan: [[p 상태, 걸을 거리(없으면 끝까지)], ...] → 지나간 점들
    const s = O3.seatSpot(k), c = { pos: { x: s.x, z: s.z }, path: [], goal: 'seat', way: null, crumbs: [], home: true }, pts = [{ ...c.pos }];
    for (const [p, dist] of plan) {
      const sp = O3.spotOf(k, p); O3.aim3(c, k, sp);
      for (let d = 0; c.path.length && (dist == null || d < dist); d += 0.05) { O3.walk3(c, 0.05); pts.push({ ...c.pos }); }
      O3.aim3(c, k, sp);
    }
    return { pts, c };
  };
  let n = 0;
  for (const k of Object.keys(O3.SEAT3)) for (const spot of Object.keys(OF.AWAY)) for (const f of [0.3, 0.6, 0.9]) {
    const w = spot === 'chat' ? (k === 'NOVA' ? 'TARO' : 'NOVA') : null, away = { spot, phase: 'go', with: w };
    const full = O3.spotOf(k, { away }).way.length * 1.6 * f + 0.5;
    const next = O3.MEET3[k] ? { atMeet: true } : O3.SELL3[k] ? { atSell: true } : {};
    for (const plan of [
      [[{ away }, full], [next]], // 가는 중에 부름
      [[{ away }], [{ away: { ...away, phase: 'back' } }, full], [next]], // 돌아오는 중에 부름
    ]) {
      const { pts, c } = sim(k, [...plan, [{}]]); n++;
      const end = O3.seatSpot(k); assert.ok(Math.hypot(c.pos.x - end.x, c.pos.z - end.z) < 1e-6 && c.home && !c.crumbs.length, `${k} ${spot} 자리로 돌아옴`);
      if (next.atMeet || next.atSell) { const m = O3.spotOf(k, next); assert.ok(pts.some(q => Math.hypot(q.x - m.x, q.z - m.z) < 1e-6), `${k} 회의 자리 도착`); }
      for (let i = 1; i < pts.length; i++) {
        for (const [dk, r] of desks) if (dk !== k && dk !== w) assert.ok(!segRect(pts[i - 1], pts[i], r), `${k} ${spot} ${f}: ${dk} 책상 ${JSON.stringify(pts[i])}`);
        for (const [bk, r] of bodies) if (bk !== k && bk !== w) assert.ok(!segRect(pts[i - 1], pts[i], r), `${k} ${spot} ${f}: ${bk} 사람 ${JSON.stringify(pts[i])}`);
        for (const r of walls) assert.ok(!segRect(pts[i - 1], pts[i], r), `${k} ${spot} ${f}: 유리벽 ${JSON.stringify(pts[i])}`);
      }
    }
  }
  assert.ok(n > 300);
});

test('🚶 수다: 누구와 하든 (3D·픽셀) 길이 바닥 안 · 3D 는 책상·유리벽·앉은 사람을 안 뚫음 · 같은 통로면 문 밖까지 안 나감', () => {
  for (const zo of [false, true]) {
    const L = OF.layout(zo);
    for (const k of Object.keys(L.seats)) for (const w of Object.keys(L.seats)) {
      if (w === k) continue;
      const r = OF.pxAwayRoute(k, 'chat', L, w); assert.ok(r?.length, `${k}→${w}`);
      for (const q of r) assert.ok(inside(q, 4), `${k}→${w} ${q}`);
      const [sx, sy] = L.seats[w], [ex, ey] = r.at(-1); assert.ok(Math.abs(ex - sx) === 16 && sy - ey === 2, '옆 사람 바로 옆');
      for (const [j, [x, y]] of Object.entries(L.seats)) if (j !== k && j !== w) assert.ok(Math.hypot(ex - x, ey - y) > 15, `${k}→${w} 서는 곳이 ${j} 와 겹침`);
    }
  }
  for (const k of Object.keys(O3.SEAT3)) for (const w of Object.keys(O3.SEAT3)) {
    if (w === k) continue;
    const s = O3.seatSpot(k), a = O3.spotOf(k, { away: { spot: 'chat', phase: 'go', with: w } }), pts = [{ x: s.x, z: s.z }, ...a.way, { x: a.x, z: a.z }];
    for (let i = 1; i < pts.length; i++) {
      for (const [dk, r] of desks) if (dk !== k && dk !== w) assert.ok(!segRect(pts[i - 1], pts[i], r), `${k}→${w}: ${dk} 책상 (${i})`);
      for (const [bk, r] of bodies) if (bk !== k) assert.ok(!segRect(pts[i - 1], pts[i], r), `${k}→${w}: ${bk} 사람 (${i})`);
      for (const r of walls) assert.ok(!segRect(pts[i - 1], pts[i], r), `${k}→${w}: 유리벽 (${i})`);
    }
    for (const [j] of bodies) { const o = O3.seatSpot(j); assert.ok(Math.hypot(a.x - o.x, a.z - o.z) > 0.5, `${k}→${w} 서는 곳이 ${j} 와 겹침`); }
  }
});

test('🚶 3D 가 아직 걷는 중이면 산책 단계를 안 넘김 (머무는 시간이 3D 에서도 다 보임 · 최대 2명도 3D 기준)', () => {
  const o = mk(4); o.wanderOff = true; let w3 = true;
  o.r3 = { walking: () => w3 };
  assert.ok(!o.goWander('SIM', 'water'), '3D 에서 걷는 중이면 안 보냄');
  w3 = false; assert.ok(o.goWander('SIM', 'water')); w3 = true; run(o, 30000);
  assert.equal(o.people.SIM.away.phase, 'go', '픽셀은 도착했지만 3D 가 걷는 중');
  w3 = false; run(o, 500); assert.equal(o.people.SIM.away.phase, 'stay');
  run(o, 25000); assert.equal(o.people.SIM.away.phase, 'back');
  w3 = true; run(o, 30000); assert.ok(o.people.SIM.away, '3D 가 돌아오는 중이면 아직 산책 중');
  w3 = false; run(o, 500); assert.ok(!o.people.SIM.away);
  o.r3 = null;
});

test('🚶 산책 중 매도 회의: 길이 이어지게 (자리 거쳐서) · 매 프레임 산책 계산 안 함', () => {
  const o = mk(6); o.wanderOff = true;
  for (const k of ['AGGR', 'NEUT', 'CONS', 'WATCH']) assert.ok(o.goWander(k, k === 'WATCH' ? 'coffee' : k === 'AGGR' ? 'water' : k === 'NEUT' ? 'window' : 'wc') || k === 'CONS');
  run(o, 1500);
  o.sellMeeting(true);
  for (const k of ['AGGR', 'NEUT']) { const p = o.people[k], i = p.path.findIndex(q => q[0] === o.L.seats[k][0] && q[1] === o.L.seats[k][1]); assert.ok(i > 0, `${k} 자리 거침`); }
  // 250ms 마다 한 번
  const o2 = mk(1); let n = 0; const f = o2.awayStep.bind(o2); o2.awayStep = (...a) => { n++; f(...a); };
  o2.goWander('SIM', 'water'); o2.wanderOff = true; run(o2, 1000, 33);
  assert.ok(n >= 3 && n <= 5, `${n}`);
});

test('🚶 3D 복기(📚 복기·매도실)·📄 보고서 들고 가기(회의실 1) 길: 누구든 (승우 결재 포함) 책상·유리벽을 안 뚫음 · 돌아오는 길 끝은 자리', () => {
  for (const k of Object.keys(O3.SEAT3)) {
    const s = O3.seatSpot(k);
    const spots = [...[0, 1, 2, 3, 4, 5].map(i => O3.spotOf(k, { atReview: { i } })), ...[0, 1].map(slot => O3.spotOf(k, { carry: { ph: 'go', slot } }))];
    for (const a of spots) {
      assert.ok(a.key === 'away:review' || a.key === 'away:carry', `${k} ${a.key}`);
      if (a.key === 'away:carry') assert.ok(a.x > 5.2 && a.z < -4.5 && inside3(a), `${k} 회의실 1 안`);
      else assert.ok(a.x > O3.RVR[0] && a.x < O3.RVR[2] && a.z > O3.RVR[1] && a.z < O3.RVR[3], `${k} 복기·매도실 안`);
      const pts = [{ x: s.x, z: s.z }, ...a.way, { x: a.x, z: a.z }];
      for (let i = 1; i < pts.length; i++) {
        for (const [dk, r] of desks) if (dk !== k) assert.ok(!segRect(pts[i - 1], pts[i], r), `${k} ${a.key}: ${dk} 책상 (${i})`);
        for (const r of walls) assert.ok(!segRect(pts[i - 1], pts[i], r), `${k} ${a.key}: 유리벽 (${i}) ${JSON.stringify(pts[i - 1])}→${JSON.stringify(pts[i])}`);
      }
      const back = O3.route3(k, a, a.key, { key: 'seat', ...s }, a.way);
      assert.deepEqual(back.at(-1), { x: s.x, z: s.z });
    }
  }
  for (const k of O3.GONE3) assert.ok(!O3.SEAT3[k], `${k} 3D 자리 없음`);
});

test('🪴 3D 화분은 걷는 길 밖 (산책·수다·회의·매도 회의·복기·보고서 길 모두 · 누구든)', () => {
  const near = (a, b, [px, pz, s]) => { for (let i = 0; i <= 40; i++) { const t = i / 40, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; if (Math.hypot(x - px, z - pz) < 0.3 * s + 0.25) return true; } return false; };
  const ks = Object.keys(O3.SEAT3).filter(k => !O3.GONE3.has(k));
  let n = 0;
  for (const k of ks) {
    const s = O3.seatSpot(k), home = { key: 'seat', ...s };
    const ps = [{ atMeet: true }, { atSell: true }, ...['water', 'coffee', 'window', 'wc'].map(spot => ({ away: { spot, phase: 'go' } })), ...ks.filter(w => w !== k).map(w => ({ away: { spot: 'chat', phase: 'go', with: w } })), ...[0, 1, 2, 3, 4, 5].map(i => ({ atReview: { i } })), { carry: { ph: 'go', slot: 0 } }, { carry: { ph: 'go', slot: 1 } }];
    for (const p of ps) {
      const a = O3.spotOf(k, p); if (a.key === 'seat') continue;
      for (const pts of [[{ x: s.x, z: s.z }, ...O3.route3(k, home, 'seat', a)], [{ x: a.x, z: a.z }, ...O3.route3(k, a, a.key, home, a.way)]]) {
        n++;
        for (let i = 1; i < pts.length; i++) for (const pl of O3.PLANTS3) assert.ok(!near(pts[i - 1], pts[i], pl), `${k} ${a.key}: 화분 ${pl} (${i})`);
      }
    }
  }
  assert.ok(n > 400, `${n}`);
});
