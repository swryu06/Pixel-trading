// 📚 v228.41 복기·매도실 (그림만): 같은 층 빈 자리에 유리방 · 복기·매도 회의는 여기 · 매수 회의는 토론방 그대로 · 화이트보드는 내용이 바뀔 때만 다시 그림 · ✅ 수칙 받은 직원만 메모 들고 자리로
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

function fakeCtx(log = []) { return new Proxy({ measureText: s => ({ width: [...String(s)].length * 7 }), log }, { get: (t, k) => (k in t ? t[k] : (...a) => { t.log.push(k); return a; }), set: (t, k, v) => { t[k] = v; return true; } }); }
function el() {
  const cls = new Set();
  return {
    width: 0, height: 0, style: { setProperty() {} }, textContent: '', offsetWidth: 60, offsetHeight: 20, scrollHeight: 10, clientHeight: 10, parentNode: null,
    classList: { add: (...c) => c.forEach(x => cls.add(x)), remove: (...c) => c.forEach(x => cls.delete(x)), contains: c => cls.has(c), toggle: (c, v) => ((v ?? !cls.has(c)) ? cls.add(c) : cls.delete(c)) },
    appendChild: k => k, remove() {}, addEventListener() {}, querySelector: () => null, closest: () => null,
    getContext: () => fakeCtx(), getBoundingClientRect: () => ({ width: 360, height: 460, left: 10, top: 20 }),
  };
}
globalThis.document = { createElement: () => el(), createTextNode: s => ({ textContent: s }), addEventListener() {}, removeEventListener() {} };
globalThis.requestAnimationFrame = () => 1;
globalThis.cancelAnimationFrame = () => {};
const mem = {}; globalThis.localStorage = { getItem: k => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
const OF = await import('../../app/js/office.js');
const O3 = await import('../../app/js/office3d.js');
const RV = await import('../../app/js/rvroom.js');
const { NAMES: NM } = await import('../../app/js/names.js');

const [X0, Z0, X1, Z1, DAT, DW] = O3.RVR;
const inR = ({ x, z }, m = 0) => x > X0 + m && x < X1 - m && z > Z0 + m && z < Z1 - m;
const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const box = r => [r[0], r[1], r[2], r[3]];
const deskBox = ([x, z, dir, o = {}]) => { const w = (o.w || 1.6) / 2, d = (o.d || 0.85) / 2 + 0.8, al = dir === '+x' || dir === '-x'; return al ? [x - d, z - w, x + d, z + w] : [x - w, z - d, x + w, z + d]; }; // 책상 + 의자 뒤까지
const seg = (a, b, f) => { for (let i = 0; i <= 60; i++) { const t = i / 60; if (f({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t })) return true; } return false; };
const mk = () => { const o = new OF.Office(el(), el()); o.rng = OF.mkRng(3); return o; };

test('📚 방: 이름표 · 유리방 목록에 있음 · 바닥 안 · 다른 방·책상·화분·쉬는 곳·고양이 자리와 안 겹침', () => {
  assert.ok(OF.W && O3.ZONES.some(z => z[0] === '복기·매도실'));
  assert.deepEqual(O3.GLASS3.RVR, O3.RVR);
  assert.ok(X0 > -O3.FX3 && X1 < O3.FX3 && Z0 > -O3.FZ3 && Z1 < O3.FZ3, '바닥 안');
  for (const [n, r] of Object.entries(O3.GLASS3)) if (n !== 'RVR') assert.ok(!hit(box(O3.RVR), box(r)), `${n} 방과 겹침`);
  for (const [k, s] of Object.entries(O3.SEAT3)) { if (/^[+-][xz]$/.test(s[2])) assert.ok(!hit(box(O3.RVR), deskBox(s)), `${k} 책상·의자와 겹침`); const sp = O3.seatSpot(k); assert.ok(!inR(sp, -0.3), `${k} 자리`); }
  for (const [x, z] of O3.PLANTS3) if (inR({ x, z })) for (const q of [...O3.RV_SEATS, ...O3.MEMO3]) assert.ok(Math.hypot(q[0] - x, q[1] - z) > 0.6, '방 안 화분은 자리에서 떨어짐');
  for (const v of [...Object.values(O3.SPOT3).map(s => s[2]), ...Object.values(O3.LIFE3).map(s => s[2]), ...Object.values(O3.CAT3).map(c => c.at)]) assert.ok(!inR({ x: v[0], z: v[1] }, -0.4), `쉬는 곳 ${v}`);
  // 길 그물: 문 앞 점 RD 하나만 방 앞 · 그물 선은 방을 안 지남
  const { nodes, adj } = O3.NET3;
  assert.deepEqual(nodes.RD, [-7.1, 4.7]); assert.ok(nodes.RD[0] > X0 + DAT && nodes.RD[0] < X0 + DAT + DW, '문 앞');
  for (const u of Object.keys(nodes)) for (const v of adj[u]) assert.ok(!seg({ x: nodes[u][0], z: nodes[u][1] }, { x: nodes[v][0], z: nodes[v][1] }, q => inR(q)), `${u}-${v} 길이 방을 지남`);
  // 부딪힘 (고양이 따라가기): 벽은 막고 문은 열림
  assert.equal(O3.clear3({ x: -9, z: 1.0 }, { x: -9, z: 2.0 }), false, '북쪽 유리');
  assert.equal(O3.clear3({ x: -7.1, z: 4.7 }, { x: -7.1, z: 3.95 }), true, '남쪽 문');
  assert.equal(O3.clear3({ x: -9.35, z: 2.27 }, { x: -9.35, z: 3.57 }), false, '긴 탁자');
});

test('📚 복기(atReview)·매도 회의(atSell)는 새 방 · 매수 회의(atMeet)는 토론방 그대로 · 둘 다면 매수 회의 먼저', () => {
  const ks = Object.keys(O3.SEAT3).filter(k => !O3.GONE3.has(k));
  for (const k of ks) for (let i = 0; i < 6; i++) { const r = O3.spotOf(k, { atReview: { i } }); assert.equal(r.key, 'away:review'); assert.ok(inR(r, 0.2), `${k} 복기 ${i}`); }
  const seen = new Set();
  for (const k of Object.keys(O3.SELL3)) { const s = O3.spotOf(k, { atSell: true }); assert.equal(s.key, 'sell'); assert.ok(inR(s, 0.2), `${k} 매도 회의`); seen.add(s.x + ',' + s.z); assert.ok(s.way?.length >= 3); }
  assert.equal(seen.size, 4, '매도 회의 자리 안 겹침');
  for (const k of Object.keys(O3.MEET3)) { const m = O3.spotOf(k, { atMeet: true }); assert.equal(m.key, 'meet'); assert.ok(m.x > 5.2 && m.z < -4.5, `${k} 토론방`); assert.ok(!inR(m)); }
  assert.equal(O3.spotOf('INSP', { atMeet: true, atSell: true }).key, 'meet', '매수 회의가 먼저');
  assert.equal(O3.spotOf('WATCH', { atMeet: true, atSell: true }).key, 'sell', '매수 회의 자리 없는 직원은 매도 회의');
  // 길: 문으로만 들어감 (남쪽 벽은 문 폭 안에서만 넘음) · 끝은 자리 · 돌아오는 길 끝은 자기 자리
  for (const k of ks) for (const sp of [O3.spotOf(k, { atReview: { i: 3 } }), ...(O3.SELL3[k] ? [O3.spotOf(k, { atSell: true })] : [])]) {
    const s = O3.seatSpot(k), pts = [{ x: s.x, z: s.z }, ...sp.way, { x: sp.x, z: sp.z }];
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; if ((a.z - Z1) * (b.z - Z1) < 0) { const x = a.x + (b.x - a.x) * (Z1 - a.z) / (b.z - a.z); if (x > X0 && x < X1) assert.ok(x > X0 + DAT && x < X0 + DAT + DW, `${k} 문으로 (${x})`); } }
    for (let i = 1; i < pts.length; i++) for (const r of Object.values(O3.GLASS3)) for (const z of [r[1], r[3]]) { const a = pts[i - 1], b = pts[i]; if (r === O3.RVR) continue; if ((a.z - z) * (b.z - z) < 0 && Math.min(a.x, b.x) > r[0] && Math.max(a.x, b.x) < r[2]) { const x = a.x + (b.x - a.x) * (z - a.z) / (b.z - a.z); assert.ok(x > r[0] + r[4] - 0.01 && x < r[0] + r[4] + r[5] + 0.01, `${k} 다른 방 벽`); } }
    assert.deepEqual(O3.route3(k, sp, sp.key, { key: 'seat', ...s }, sp.way).at(-1), { x: s.x, z: s.z });
  }
  // 오른쪽 길목까지 갔다 오지 않음 (자리 앞 통로가 그물 선 위면 가까운 끝으로)
  const w = O3.spotOf('TARO', { atReview: { i: 0 } }).way; assert.ok(w.every(q => q.x <= -4.4 + 1e-9), '민재는 왼쪽 통로로');
  assert.deepEqual(O3.unback([{ x: 1, z: 0 }, { x: 4, z: 0 }, { x: -5, z: 0 }]), [{ x: 1, z: 0 }, { x: -5, z: 0 }]);
});

test('🏃 쉬다가 매도 회의로 뛰어가는 곳도 새 방 (뛰기는 spotOf 를 따라감)', () => {
  const s = fs.readFileSync(new URL('../../app/js/office3d.js', import.meta.url), 'utf8');
  assert.match(s, /if \(p\.atMeet \|\| p\.atSell\) \{ meetNow = true; break; \}/);
  const c = { pos: { ...O3.seatSpot('WATCH') }, path: [], goal: 'seat', way: null, crumbs: [], home: true };
  const sp = O3.spotOf('WATCH', { atSell: true }); O3.aim3(c, 'WATCH', sp);
  assert.deepEqual(c.path.at(-1), { x: sp.x, z: sp.z }); assert.ok(inR(c.path.at(-1)));
});

test('🖍 화이트보드: 매도 회의면 코인·가격 선·산 값·손익 · 아니면 지난 복기 쪽지 · 내용이 바뀔 때만 다시 그림', () => {
  const o = mk();
  let n = 0; const b = RV.mkBoard(() => { n++; });
  assert.deepEqual(RV.rvView({ people: {} }), { mode: 'idle' });
  assert.ok(b.set(RV.rvView(o))); assert.ok(!b.set(RV.rvView(o)), '같은 내용이면 안 그림'); assert.equal(n, 1);
  let px = 101;
  o.sellMeeting(true); o.sellBoard({ name: '비트코인', entry: 100, px: 101, get: () => px });
  const v = RV.rvView(o); assert.equal(v.mode, 'sell'); assert.equal(v.name, '비트코인'); assert.equal(v.entry, 100);
  assert.ok(b.set(v)); assert.equal(n, 2);
  for (let i = 0; i < 20; i++) { o.t += 200; o.step(200); assert.ok(!b.set(RV.rvView(o)) || i === -1, '가격이 그대로면 안 그림'); }
  assert.equal(n, 2);
  px = 102; o.t += 2100; o.step(10); assert.deepEqual(o.sellBd.pts, [101, 102]);
  assert.ok(b.set(RV.rvView(o))); assert.equal(n, 3);
  for (let i = 0; i < 60; i++) { px += 0.5; o.t += 2100; o.step(10); }
  assert.equal(o.sellBd.pts.length, RV.RVB.pts, '가격 점은 최대 40개');
  o.sellMeeting(false); o.sellBoard(null);
  assert.equal(RV.rvView(o).mode, o.rvBoard ? 'notes' : 'idle');
  // 실제 그림 (가짜 2D) 이 오류 없이 · 쪽지 6장
  for (const w of [{ mode: 'idle' }, v, { mode: 'sell', name: '', entry: 0, pts: [] }, { mode: 'notes', at: 1, notes: [] }, { mode: 'notes', at: 1e12, notes: [...Array(8)].map((_, i) => ({ ok: i % 2 ? 'drop' : 'add', k: 'TARO', t: '가'.repeat(40) })) }]) { const g = fakeCtx(); RV.drawBoard(g, w); assert.ok(g.log.includes('fillRect')); }
  // 3D: 0.5초에 한 번 보고 바뀌면만 (매 프레임 아님)
  const s = fs.readFileSync(new URL('../../app/js/office3d.js', import.meta.url), 'utf8');
  assert.match(s, /if \(\(rvAcc \+= dt\) >= 500\) \{ rvAcc = 0; if \(room\.rvb\.board\.set\(rvView\(o\)\)\) dirty = true; \}/);
  assert.match(s, /mkBoard\(v => \{ g\.setTransform\(1, 0, 0, 1, 0, 0\); drawBoard\(g, v\); tex\.needsUpdate = true; \}\)/);
});

const SAY = '📚 복기 회의 (거래 3건 + 전체 누적 기록): 추격 손실.\n✅ 적용 민재: 거래대금이 줄면 돌파 신호를 믿지 않기 (근거 R3 (2건))\n👀 관찰 중 영민: 분위기 과열이면 작게 (x)\n🗑 내림 재윤: 김프 높을 때 사기\n✅ 적용 하준: 매도벽이 두꺼우면 추격 안 함 (R2)\n🗑 기찬: 옛 수칙 (전체 기록으로 다시 보니 근거가 약해짐 (n 3))\n✗ 버림 시완: 숫자 (코드 몫)';

test('📝 복기 결과 → 쪽지 (✅·🗑 만) · 폰에 저장 (다음 복기까지) · 같은 말이 또 오면 메모 걷기 안 함', () => {
  const ns = RV.rvParse(SAY);
  assert.deepEqual(ns.map(n => [n.ok, n.k]), [['add', 'TARO'], ['drop', 'DIANA'], ['add', 'TAPE'], ['drop', 'NOVA']]);
  assert.equal(ns[0].t, '거래대금이 줄면 돌파 신호를 믿지 않기'); assert.equal(ns[3].t, '옛 수칙');
  assert.ok(ns.every(n => n.t.length <= RV.RVB.chars));
  assert.deepEqual(RV.rvParse('📚 복기 회의 (거래 3건): 좋음 수칙은 그대로.'), []);
  const o = mk();
  const s1 = o.reviewBoard(ns, SAY); assert.deepEqual(s1.sort(), ['TAPE', 'TARO']);
  const saved = JSON.parse(mem[RV.RVB.key]); assert.equal(saved.notes.length, 4); assert.ok(mem[RV.RVB.key].length < 1000, '작게');
  for (const k of s1) o.people[k].memo = null;
  assert.deepEqual(o.reviewBoard(ns, SAY), [], '같은 말 → 메모 걷기 없음');
  const o2 = mk(); assert.equal(o2.rvBoard.notes.length, 4, '다시 켜도 쪽지 남음'); assert.equal(RV.rvView(o2).mode, 'notes');
  const main = fs.readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /if \(who === 'ACE' && \/\^📚 복기 회의\/\.test\(text\)\) try \{ office\.reviewBoard\?\.\(rvParse\(text\), text\); \}/);
  assert.match(main, /sellMeet: on => \{ office\.sellMeeting\(on\); try \{ office\.sellBoard\?\.\(on \? sellInfo : null\); \}/, '함수째 넘김 (2초마다 다시 부름)');
});

test('📝 수칙 메모: ✅ 받은 직원만 · 방에 와서 받고 → 들고 자리로 → 자리에 앉으면 사라짐 · 다른 일이 먼저', () => {
  const o = mk(); o.wanderOff = true;
  let arrived = new Set(); o.r3 = { walking: () => false, at: (k, key) => arrived.has(k + '|' + key) };
  const st = RV.memoStart(o, RV.rvParse(SAY), { calm: false });
  assert.deepEqual(st, ['TARO', 'TAPE']); assert.equal(o.people.DIANA.memo, undefined, '🗑 은 안 걸어감'); assert.equal(o.people.NOVA.memo, undefined);
  assert.ok(!OF.canWander(o.people.TARO, o.t), '메모 받으러 가는 중엔 산책 안 함');
  const sp = O3.spotOf('TARO', o.people.TARO); assert.equal(sp.key, 'away:memo'); assert.ok(inR(sp, 0.2) && sp.stand);
  assert.notDeepEqual([sp.x, sp.z], [O3.spotOf('TAPE', o.people.TAPE).x, O3.spotOf('TAPE', o.people.TAPE).z], '서로 다른 곳');
  o.t += 5000; o.step(10); assert.equal(o.people.TARO.memo.ph, 'go', '3D 가 도착 전');
  arrived.add('TARO|away:memo'); o.t += 100; o.step(10); assert.equal(o.people.TARO.memo.ph, 'pick');
  assert.ok(!RV.memoHeld(o.people.TARO));
  o.t += RV.MEMO.pick + 10; o.step(10); assert.equal(o.people.TARO.memo.ph, 'back'); assert.ok(RV.memoHeld(o.people.TARO), '들고 감');
  assert.equal(O3.spotOf('TARO', o.people.TARO).key, 'seat', '자리로');
  o.t += 100; o.step(10); assert.ok(o.people.TARO.memo, '아직 걷는 중');
  arrived.add('TARO|seat'); o.t += 100; o.step(10); assert.equal(o.people.TARO.memo, null, '자리에 앉으면 메모 사라짐');
  // 다른 일이 먼저 (매도 회의) · 오래 멈추면 끝
  o.sellMeeting(true); o.step(10); assert.equal(o.people.TAPE.memo, null, '받으러 가던 사람은 방이 차면 메모 없이 자리로');
  o.people.TAPE.memo = { ph: 'back', i: 1, at: o.t, t0: o.t }; o.step(10); assert.ok(o.people.TAPE.memo, '들고 가는 사람은 그대로');
  o.people.TAPE.carry = { ph: 'go', slot: 0 }; o.step(10); assert.equal(o.people.TAPE.memo, null, '다른 일(보고서)이 먼저'); o.people.TAPE.carry = null;
  assert.deepEqual(RV.memoStart(o, RV.rvParse(SAY), { calm: false }), [], '매도 회의가 방을 쓰는 중이면 안 감');
  o.sellMeeting(false);
  assert.deepEqual(RV.memoStart(o, RV.rvParse(SAY), { calm: true }), [], '🧘 동작 줄이기면 안 감');
  const o3 = mk(); RV.memoStart(o3, RV.rvParse(SAY), { calm: false }); o3.r3 = { walking: () => true, at: () => false };
  o3.t += RV.MEMO.stuck + 1; o3.step(10); assert.equal(o3.people.TARO.memo, null, '오래 멈추면 끝');
  // 3D 없음 (픽셀): 시간으로 넘어감
  const o4 = mk(); RV.memoStart(o4, RV.rvParse(SAY), { calm: false });
  for (let i = 0; i < 40; i++) { o4.t += 200; o4.step(10); } assert.equal(o4.people.TARO.memo, null);
  // 3D 그리기: 받는 중·들고 걷는 중만 보임
  const s = fs.readFileSync(new URL('../../app/js/office3d.js', import.meta.url), 'utf8');
  assert.match(s, /if \(!ch \|\| !\(pick \|\| \(memoHeld\(p\) && ch\.path\.length\)\)\) continue;/);
});

// v228.41 검사 고침
test('📝 메모 걷는 사람과 매도·복기 회의가 같은 자리 안 씀 (가던 사람은 돌아가고 · 받던 사람은 들고 자리로)', () => {
  const SAY5 = '📚 복기 회의\n✅ 적용 ' + ['DIANA', 'LEVI', 'TAPE', 'NOVA', 'TARO'].map(k => `${NM[k][0]}: 수칙 ${k}`).join('\n✅ 적용 ');
  for (const meet of ['sell', 'review']) {
    const o = mk(); o.wanderOff = true; const arrived = new Set(); o.r3 = { walking: () => false, at: (k, key) => arrived.has(k + '|' + key) };
    const st = RV.memoStart(o, RV.rvParse(SAY5), { calm: false }); assert.ok(st.length >= 3, st.join());
    const [a, b] = st; arrived.add(a + '|away:memo'); o.t += 100; o.step(10); assert.equal(o.people[a].memo.ph, 'pick');
    if (meet === 'sell') o.sellMeeting(true); else assert.ok(o.reviewStart(['INSP']));
    o.t += 100; o.step(10);
    assert.equal(o.people[b].memo, null, `${meet}: 가던 사람은 메모 없이`); assert.notEqual(O3.spotOf(b, o.people[b]).key, 'away:memo');
    assert.equal(o.people[a].memo.ph, 'back', `${meet}: 받던 사람은 들고 자리로`); assert.equal(O3.spotOf(a, o.people[a]).key, 'seat');
    for (const k of st) assert.ok(!o.people[k].memo || o.people[k].memo.ph === 'back');
    assert.deepEqual(RV.memoStart(o, RV.rvParse(SAY5), { calm: false }), [], `${meet}: 방을 쓰는 중이면 안 감`);
  }
});

test('📡 매도 화이트보드: 함수로 받으면 2초마다 다시 봄 · 코인이 바뀌면 이름·산 값·선 새로 · 없으면 그대로', () => {
  const o = mk(); o.sellMeeting(true);
  let cur = { name: '비트코인', entry: 100, px: 101, get: () => 103 };
  o.sellBoard(() => cur); assert.equal(o.sellBd.name, '비트코인'); assert.deepEqual(o.sellBd.pts, [101]);
  o.t += 2100; o.step(10); assert.deepEqual(o.sellBd.pts, [101, 103]);
  cur = { name: '이더리움', entry: 50, px: 51, get: () => 52 };
  o.t += 2100; o.step(10); assert.equal(o.sellBd.name, '이더리움'); assert.equal(o.sellBd.entry, 50); assert.deepEqual(o.sellBd.pts, [51], '선 새로');
  o.t += 2100; o.step(10); assert.deepEqual(o.sellBd.pts, [51, 52]);
  cur = null; o.t += 2100; o.step(10); assert.equal(o.sellBd.name, '이더리움', '못 찾으면 그대로');
  o.sellBoard(() => { throw new Error('x'); }); assert.equal(o.sellBd.name, ''); o.t += 2100; o.step(10);
  // main.js sellInfo: 가장 늦게 시작한 회의 · 서버 보기 폰은 보유 하나면 그 코인
  const main = fs.readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  const src = main.slice(main.indexOf('function sellInfo()'), main.indexOf('const ui = {'));
  const sellInfo = (engine) => new Function('engine', src + '\nreturn sellInfo();')(engine);
  const P = (id, name, mode) => ({ id, name, market: 'KRW-' + id, entry: 10, ...(mode ? { mode } : {}) });
  const ps = [P('A', '가'), P('B', '나'), P('C', '다')];
  assert.equal(sellInfo({ sellBusy: new Set(['B', 'A']), st: { positions: ps }, prices: {} }).name, '가', '나중에 시작한 회의');
  assert.equal(sellInfo({ sellBusy: new Set(['B']), st: { positions: ps }, prices: { 'KRW-B': 12 } }).px, 12);
  assert.equal(sellInfo({ sellBusy: new Set(), st: { positions: [P('S', '서버', 'live'), P('H', '손', 'hand')] }, prices: {} }).name, '서버', '서버 보기: 보유 하나');
  assert.equal(sellInfo({ sellBusy: new Set(), st: { positions: ps }, prices: {} }), null, '여럿이면 코인 없이');
});
