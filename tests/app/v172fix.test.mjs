// 🔧 v172 검사 결과 반영: 비용만으로 순위 증명 안 됨 · ③ 추천 자체가 + 여야 켬 · 처음 본 코인 장면 · 꽉 찬 폰에서 장면 저장 · 📋 직무표 이름
//  · 장면 증명이 바뀌면 ③ 증거 다시 셈 · ⚙ 끔 글
import test from 'node:test';
import assert from 'node:assert/strict';

// 글자 수로 용량을 재는 가짜 localStorage (cap 을 넘으면 QuotaExceededError) · 다른 모듈보다 먼저
const data = new Map(); let cap = Infinity;
const used = () => [...data.values()].reduce((s, v) => s + v.length, 0);
globalThis.localStorage = {
  get length() { return data.size; }, key: i => [...data.keys()][i] ?? null,
  getItem: k => data.has(k) ? data.get(k) : null,
  setItem: (k, v) => { const before = data.get(k); data.set(k, String(v)); if (used() > cap) { if (before == null) data.delete(k); else data.set(k, before); throw Object.assign(new Error('quota'), { name: 'QuotaExceededError' }); } },
  removeItem: k => data.delete(k), clear: () => data.clear(),
};
const S = await import('../../app/js/store.js');
const U = await import('../../app/js/simup.js');
const C = await import('../../app/js/scene2.js');
const { jobRows, JOBS, kstDay } = await import('../../app/js/jobs.js');
const reset = () => { data.clear(); cap = Infinity; C._resetScene2(); U._resetPick(); };

const rng = seed => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const gauss = r => { const u = Math.max(1e-12, r()), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const at = (d, h, m = 0) => new Date(Date.parse(d + 'T00:00:00Z') - 9 * 3600e3 + h * 3600e3 + m * 60e3).toISOString();
const day = (d0, k) => new Date(Date.parse(d0 + 'T00:00:00Z') + k * 86400e3).toISOString().slice(0, 10);
const kst = t => new Date(t + 9 * 3600e3).toISOString().slice(0, 19);

test('② 순위 칸은 장면 차이(edge)로 · 비용만 다른 예측은 같은 칸(0) · 같은 값은 같은 칸', () => {
  const sim = (rt, e) => ({ sim: { scalp: true, knn: { n: 40, ev: e - rt, baseEv: -rt }, k2: { n: 40, ev: e - rt, baseEv: -rt, edge: e } } });
  const flat = [sim(0.18, 0.1), sim(0.4, 0.1), sim(0.68, 0.1), sim(0.3, 0.1)];
  C.rankBands(flat);
  assert.ok(flat.every(s => s.sim.kb === undefined), JSON.stringify(flat.map(s => s.sim.kb)));
  // ev 순서(비용 싼 게 위)와 edge 순서가 반대면 edge 를 따름
  const xs = [sim(0.18, -0.2), sim(0.4, 0), sim(0.68, 0.2)];
  C.rankBands(xs);
  assert.deepEqual(xs.map(s => s.sim.kb), [[1, 1], [2, 2], [3, 3]]);
  // 예전 것은 보정한 값(evCal)이 있으면 그걸로
  const cal = [{ sim: { scalp: true, knn: { n: 40, ev: 0.3, evCal: -0.5, calN: 30, baseEv: 0 } } }, { sim: { scalp: true, knn: { n: 40, ev: 0, baseEv: 0 } } }, { sim: { scalp: true, knn: { n: 40, ev: 0.1, baseEv: 0 } } }];
  C.rankBands(cal);
  assert.deepEqual(cal.map(s => s.sim.kb[0]), [1, 2, 3]);
});

test('② 비용만으로는 순위 증명이 안 됨 (예전 방식이면 됐던 모의 세계)', () => {
  const RT = [0.18, 0.3, 0.4, 0.5, 0.6, 0.68], r = rng(7);
  const itemsNew = [], itemsOldWay = [];
  for (let i = 0; i < 20; i++) {
    const d = day('2026-11-01', i);
    for (let j = 0; j < 12; j++) {
      const a = at(d, 0, j * 61);
      // 장면 실력 0: edge 는 비용과 상관없는 잡음 · 결과 = 잡음 − 비용
      const sc = RT.map((rt, k) => { const e = gauss(r) * 0.05; return { market: 'KRW-' + 'ABCDEF'[k], rt, xn: gauss(r) * 0.3 - rt, sim: { scalp: true, knn: { n: 40, ev: e - rt, baseEv: -rt }, k2: { n: 40, ev: e - rt, baseEv: -rt, edge: e } } }; });
      C.rankBands(sc);
      for (const s of sc) itemsNew.push({ at: a, market: s.market, xn: s.xn, rt: s.rt, picked: false, ...(s.sim.kb ? { kb: s.sim.kb } : {}) });
      // 예전 방식: ev(비용 들어 있음)로 순위 · 비용 뺀 결과로 잼
      const ord = [...sc].sort((x, y) => x.sim.k2.ev - y.sim.k2.ev);
      ord.forEach((s, k) => itemsOldWay.push({ at: a, market: s.market, xn: s.xn, rt: 0, picked: false, kb: [1 + Math.floor(k * 3 / ord.length), 1 + Math.floor(k * 3 / ord.length)] }));
    }
  }
  const far = Date.parse(at('2026-12-15', 0));
  const close = items => { const { cal } = U.calAdd(null, items, Date.parse(at('2026-11-21', 0))); U.calClose(cal, far); return cal.days; };
  const oldWay = close(itemsOldWay), now = close(itemsNew);
  assert.equal(U.sceneTest(oldWay, 'n').ok, true, '예전 방식은 비용만으로 증명됨 (고친 문제)');
  for (const v of ['n', 'o']) { const T = U.sceneTest(now, v); assert.equal(T.ok, false, JSON.stringify(T.chk)); assert.ok(Math.abs(T.chk.spread) < 0.2, String(T.chk.spread)); }
});

test('③ 켜기: 추천 자체가 비용 빼고 + (t 기준) · 회의 후보보다 나음 (8일↑ · t ≥ 1)', () => {
  const mk = (f, seed) => { const r = rng(seed); return Array.from({ length: 20 }, (_, i) => { const c = {}; for (const k of ['rc', 'np', 'pk']) { const v = [0, 0, 0]; for (let j = 0; j < 5; j++) { const x = f(k) + gauss(r) * 0.3; v[0]++; v[1] += x; v[2] += x * x; } c[k] = v; } return { d: day('2026-01-01', i), c }; }); };
  // 실제 숫자 모양: 회의 후보 −0.11% · 나머지 −0.18% · 추천은 둘보다 낫지만 여전히 −
  const T = U.pickTest(mk(k => ({ rc: -0.05, np: -0.18, pk: -0.11 })[k], 3));
  assert.equal(T.ok, false); assert.ok(T.chk.vN > 0 && T.chk.R.mean < 0);
  assert.equal(T.bad, true, '켜져 있었다면 끌 근거');
  assert.equal(U.pickTest(mk(k => ({ rc: 0.3, np: -0.18, pk: -0.11 })[k], 4)).ok, true);
});

const mkBars = (n, t0, seed, surgeAt = -1) => { const r = rng(seed); let p = 100; return Array.from({ length: n }, (_, i) => { const o = p; p *= 1 + gauss(r) * 0.003 + (i >= surgeAt && i < surgeAt + 12 && surgeAt >= 0 ? 0.01 : 0); const hi = Math.max(o, p) * 1.001, lo = Math.min(o, p) * 0.999; return { t: kst(t0 + i * 300e3), open: o, high: hi, low: lo, close: p, value: 1e8 * (0.5 + r()) }; }); };

test('② 처음 본 코인: 처음 본 때 뒤 장면만 (지난 급등을 거꾸로 배우지 않음) · 6시간 넘게 안 보면 다시 처음', () => {
  reset();
  const t0 = Date.parse(at('2026-12-10', 0)), n = 600, now = t0 + n * 300e3, nowMin = Math.floor(now / 60e3);
  const series = [{ market: 'KRW-HOT', bars: mkBars(n, t0, 3, n - 20) }, { market: 'KRW-OLD', bars: mkBars(n, t0, 4) }], btc = mkBars(n, t0, 9);
  const all = C.sceneAdd([], series, btc, now);
  assert.ok(all.some(r => r.m === 'HOT'));
  const first = { HOT: nowMin, OLD: nowMin - 3000 };
  const rows = C.sceneAdd([], series, btc, now, undefined, first);
  assert.equal(rows.filter(r => r.m === 'HOT').length, 0, '방금 처음 본 코인은 지난 장면 없음');
  assert.ok(rows.filter(r => r.m === 'OLD').every(r => r.t >= first.OLD) && rows.some(r => r.m === 'OLD'));
  // 처음 본 때 기록
  const f1 = C.sceneSeen([{ market: 'KRW-A' }], now);
  assert.equal(f1.A, nowMin);
  const f2 = C.sceneSeen([{ market: 'KRW-A' }], now + 60 * 60e3); assert.equal(f2.A, nowMin, '1시간 뒤에도 처음 본 때 그대로');
  C._resetScene2(); // 앱 다시 켬 → 폰에서 읽음
  const f3 = C.sceneSeen([{ market: 'KRW-A' }], now + 2 * 60 * 60e3); assert.equal(f3.A, nowMin);
  const f4 = C.sceneSeen([{ market: 'KRW-A' }], now + 9 * 60 * 60e3); assert.equal(f4.A, nowMin + 9 * 60, '6시간 넘게 안 봤으면 다시 처음');
});

test('💾 꽉 찬 폰: 장면 기록 저장은 다른 기록을 안 깎고 · 메모리도 실제 저장한 줄로 · 다음 스캔에 또 줄이지 않음', () => {
  reset();
  const f = new Float64Array(12), rows = Array.from({ length: 3000 }, (_, i) => ({ t: 1000 + i, m: 'C' + (i % 30), f, y: 0.1 }));
  data.set('pt.console', JSON.stringify(Array.from({ length: 200 }, (_, i) => ({ i, text: 'x'.repeat(100) }))));
  const one = JSON.stringify(rows.slice(0, 1).map(r => [r.t, r.m, ...Array.from(r.f), 100])).length;
  cap = used() + one * 2200; // 3000줄은 못 들어감
  const q0 = S.storeIssue.quota;
  const kept = C.sceneSave(rows);
  const stored = JSON.parse(data.get('pt.scene2'));
  assert.ok(stored.length < 3000 && stored.length >= S.SHRINK_FLOOR.scene2, String(stored.length));
  assert.equal(kept.length, stored.length); assert.equal(C.sceneRows().length, stored.length);
  assert.equal(JSON.parse(data.get('pt.console')).length, 200, '대화 기록은 안 깎음');
  // 다음 스캔: 메모리 그대로 다시 써도 꽉 차지 않음
  const q1 = S.storeIssue.quota;
  C.sceneSave(C.sceneRows());
  assert.equal(S.storeIssue.quota, q1); assert.ok(q1 > q0);
  // 다른 기록을 저장하다 꽉 차면 장면 기록부터 줄임 (예측·채점보다 먼저)
  data.set('pt.simcal', JSON.stringify(Array.from({ length: 1200 }, (_, i) => ({ i }))));
  cap = used() + 50;
  S.save('lessons', [{ text: 'z'.repeat(2000) }]);
  assert.ok(JSON.parse(data.get('pt.scene2')).length < stored.length);
  assert.equal(JSON.parse(data.get('pt.simcal')).length, 1200);
  assert.equal(JSON.parse(data.get('pt.console')).length, 200);
  // 폰에 아예 못 쓰면 메모리는 바닥 줄 수까지만
  reset(); cap = 0;
  assert.equal(C.sceneSave(rows).length, S.SHRINK_FLOOR.scene2);
  cap = Infinity;
});

test('📋 직무표: 시완 장치마다 한글 이름 · 상태가 비지 않음 (새 장치 3개 포함)', () => {
  reset();
  const NOW = Date.parse('2026-12-20T03:00:00Z');
  const rows = jobRows({ ...S.DEFAULT_SETTINGS, mode: 'dry' }, { today: kstDay(NOW) }, NOW);
  const sim = rows.find(r => r.key === 'SIM');
  assert.equal(sim.devices.length, JOBS.SIM.devices.length);
  for (const d of sim.devices) { assert.notEqual(d.label, d.id, d.id); assert.notEqual(d.state, '—', d.id); }
  assert.ok(sim.devices.find(d => d.id === 'scene2').label.includes('새 장면 찾기'));
});

test('③ 장면 증명이 바뀌면 추천 후보 증거를 다시 셈 (연속 확인 0 · 그날부터) · ⚙ 끔이면 카드도 끔', () => {
  reset();
  const now = Date.parse(at('2026-12-20', 12));
  S.save('simUp', { pk: { on: true, up: 1, dn: 1, from: '2026-11-01' }, sc: { new: { on: true } } });
  const R = U.simUpTick({ style: 'scalp' }, now, { list: [], items: [] });
  assert.equal(R.st.pk.pv, 'new'); assert.equal(R.st.pk.dn, 0); assert.equal(R.st.pk.from, '2026-12-19'); assert.equal(R.st.pk.on, true);
  // 같은 증명이면 그대로
  const R2 = U.simUpTick({ style: 'scalp' }, now + 3600e3, { list: [], items: [] });
  assert.equal(R2.st.pk.from, '2026-12-19');
  // ⚙ 끔: 켜져 있던 상태여도 '켜짐'이 아니라 끔
  const html = U.simUpCard({ style: 'scalp', simPick: 'off' }, [], now, { pk: { on: true } });
  const pk = html.slice(html.indexOf('③'));
  assert.ok(pk.includes('⚙ 끔'), pk.slice(0, 200)); assert.ok(!pk.slice(0, 200).includes('<b>켜짐</b>'));
  assert.ok(!html.includes('(⚙ 그림자 (기록만))'));
  // ② 표: 칸마다 날짜 수 · 같은 날 위 − 아래 t
  assert.match(html, /— · —일|\d+ · \d+일/); assert.match(html, /같은 날/);
});
