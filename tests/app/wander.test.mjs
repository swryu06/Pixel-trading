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
  for (const k of ['BULL', 'BEAR']) {
    assert.ok(O3.SEAT3[k], `${k} 3D 책상`);
    const s = O3.seatSpot(k), m = O3.spotOf(k, { atMeet: true });
    assert.equal(s.desk, true); assert.ok(inside3(s));
    assert.equal(m.key, 'meet'); assert.ok(Math.hypot(s.x - m.x, s.z - m.z) > 2, '회의실은 자리에서 떨어져 있음');
    assert.ok(m.z < -4.5, '토론방은 위쪽');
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
  for (const k of ['BULL', 'BEAR']) {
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

test('🚶 3D 산책 길은 책상·유리벽을 뚫지 않음 (문으로만 드나듦)', () => {
  const segRect = (a, b, [x0, z0, x1, z1]) => { // 선분이 상자 안을 지나는지 (촘촘히 찍어 봄)
    for (let i = 0; i <= 60; i++) { const t = i / 60, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t; if (x > x0 && x < x1 && z > z0 && z < z1) return true; }
    return false;
  };
  const desks = Object.entries(O3.SEAT3).map(([k, [x, z, dir, o = {}]]) => {
    const w = (o.w || 1.6) / 2 - 0.05, d = (o.d || 0.85) / 2 - 0.05, along = dir === '+x' || dir === '-x';
    return [k, along ? [x - d, z - w, x + d, z + w] : [x - w, z - d, x + w, z + d]];
  });
  // 유리벽: [x0, z0, x1, z1] 얇은 상자 (문 자리는 뺌)
  const T = 0.04, walls = [
    [-5.6 - T, -8, -5.6 + T, -4.4], [-0.6 - T, -8, -0.6 + T, -4.4], [-5.6, -4.4 - T, -2.2, -4.4 + T], [-1.1, -4.4 - T, -0.6, -4.4 + T], // 토론방 (문: 남쪽 x −2.2~−1.1)
    [6.2 - T, -8, 6.2 + T, -4.4], [6.2 - T, -3.3, 6.2 + T, -3.0], [6.2, -3.0 - T, 11, -3.0 + T], // 대표실 (문: 서쪽 z −4.4~−3.3)
    [5.4 - T, -1.6, 5.4 + T, -1.3], [5.4 - T, -0.2, 5.4 + T, 3.8], [5.4, -1.6 - T, 11, -1.6 + T], [5.4, 3.8 - T, 11, 3.8 + T], // 리스크팀 (문: 서쪽 z −1.3~−0.2)
  ];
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
