// v226.36: 🧮 다인 정식 규칙 자동 다시 맞추기 (누적 문턱 위 기록 150·300·600건 고비 · 고비마다 한 번) + 반으로 나눠 확인 (우연 규칙 거르기)
//  · 정식 규칙 0개면 (몇 건에 맞췄든) 도현 빼기 회의는 🧮 임시 규칙으로 계속 · 새 규칙 버전 → 다인 그림자부터 · 버튼도 같은 확인
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const N = await import('../../app/js/numbers.js');
const I = await import('../../app/js/inspect.js');
const Z = await import('../../app/js/zenoff.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const T0 = Date.parse('2026-12-01T03:00:00Z'), H = 3600e3, DAY = 24 * H;
const iso = ms => new Date(ms).toISOString();
const reset = () => { mem.clear(); N.numStatsReset(); I.provReset(); I.autoTickReset(); };
const prng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = r => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
const R = (x, d) => +x.toFixed(d);
// 점수판 TEAM 줄 (문턱 위 · 숫자는 결과와 상관없음 · signal(rk, i, n) 으로만 관계를 넣음)
function teamRow(r, i, n, signal = null, t0 = T0) {
  const g = () => gauss(r);
  const rk = { r5: R(g() * 0.6, 2), r15: R(g() * 1 + 0.4, 2), r30: R(g() * 1.3, 2), r60: R(g() * 1.8, 2), am: R(g() * 1.5, 2), pos: Math.round(60 + g() * 25), rsi: R(55 + g() * 12, 1), vw: R(g() * 0.8, 2), bo: R(g(), 2), ub: Math.max(0, Math.round(5 + g() * 2)), ema: r() < 0.6, td: r() < 0.5 ? 1 : -1,
    valX: R(Math.exp(g() * 0.6), 2), vx: R(Math.exp(g() * 0.7), 1), buy: Math.round(55 + g() * 12), b1: Math.round(55 + g() * 15), pc: R(Math.exp(g() * 0.5), 1), dp: R(Math.exp(g() * 0.4), 2), spread: R(0.05 + Math.abs(g()) * 0.05, 3), wl: R(Math.abs(g()) * 1.5, 2), btc: R(g() * 0.3, 2),
    ul: R(g() * 0.4, 2), nl: R(g() * 0.4, 2), kg: R(g() * 0.5, 2), fd: R(0.01 + g() * 0.01, 3), oi: R(g() * 5, 1), hr: R(Math.abs(g()) * 1.5, 2), nz: Math.round(30 + g() * 15), sa: R(1 + Math.abs(g()), 2), ke: R(g() * 0.3, 2), kw: Math.round(50 + g() * 10), mc: R(g() * 0.3, 2) };
  const parts = { TARO: Math.round(g()), TC: R(g() * 0.8, 2), DIANA: Math.round(g()), NOVA: Math.round(g() * 0.7), LEVI: Math.round(g() * 0.5), VIBE: Math.round(g() * 0.7), TAPE: Math.round(g()), Q: R(g() * 0.5, 2) };
  const xr = R(-0.3 + (signal ? signal(rk, i, n) : 0) + g(), 3);
  return { at: iso(t0 + i * 61 * 60e3), market: `KRW-C${i}`, src: 'TEAM', total: 2 + Math.abs(g()) * 1.2, needBase: 1.5, rk, parts, sp: 0.8, tp: 1.2, rt: 0.12, knn: R(g() * 0.2, 3), xr };
}
const world = (n, seed, signal = null) => { const r = prng(seed); return Array.from({ length: n }, (_, i) => teamRow(r, i, n, signal)); };
// 진짜 규칙: 15분 1.2%↑ 이면 늘 −1%p · 우연 규칙: 1시간 범위 위치 85%↑ 이면 앞 절반에서만 −1.5%p (뒤 절반은 관계 없음)
const REAL = rk => (rk.r15 >= 1.2 ? -1 : 0);
const CHANCE = (rk, i, n) => (rk.pos >= 85 && i < n / 2 ? -1.5 : 0);
const both = (rk, i, n) => REAL(rk) + CHANCE(rk, i, n);
// 거래대금 낮으면 손해 (뚜렷 · 앞뒤 절반 다)
const vrows = (n, t0 = T0) => Array.from({ length: n }, (_, i) => {
  const valX = 0.2 + (i % 10) * 0.3, xr = valX < 0.9 ? -1.2 + (i % 3) * 0.1 : 0.8 + (i % 3) * 0.1;
  return { src: 'TEAM', at: iso(t0 + i * 61 * 60e3), market: `KRW-C${i % 7}`, total: 3, needBase: 1, xr, rk: { valX } };
});
const self = (cfg = {}) => ({ cfg: { inspectPanel: 'auto', style: 'scalp', zenOff: true, ...cfg }, reMemo: () => null });
const snapOf = (sf = {}, book = { spreadPct: 0.05 }) => ({ at: T0, market: {}, picks: [{ market: 'KRW-ETH', name: '이더리움', sf: { ret15m: 0.5, value5mVsAvg: 1.5, m5: { rsi14: 55 }, ...sf }, book }] });
const B = { market: 'KRW-ETH', name: '이더리움', parts: {} };

test('🧮 고비: 150 · 300 · 600 · 그 뒤 600건마다 · 다음 고비', () => {
  assert.deepEqual(N.AUTO.ms, [150, 300, 600]); assert.equal(N.AUTO.every, 600); assert.equal(N.AUTO.key, 'numAuto');
  assert.deepEqual(N.autoMs(149), []); assert.deepEqual(N.autoMs(150), [150]); assert.deepEqual(N.autoMs(1300), [150, 300, 600, 1200]);
  assert.deepEqual([0, 90, 149, 150, 299, 300, 600, 1199, 1200].map(N.autoNext), [150, 150, 150, 300, 300, 600, 1200, 1200, 1800]);
});

test('🧮 고비마다 자동 다시 맞추기는 한 번만 (다시 켜도 · 창 두 개여도) · 누적 기록으로 셈 · 한꺼번에 여러 고비면 한 번', async () => {
  reset();
  // 90건에 0개 규칙 (주인 폰 모양 · 예전 저장: ho·how·nCum 없음)
  S.save(N.CAL_KEY, { pv: 1, at: T0, nAbove: 90, rules: [] });
  const list149 = vrows(149), list160 = vrows(160);
  let c = N.numCalNow(list149, T0 + 200 * H);
  assert.equal(c.made, false); assert.equal(c.cal.pv, 1); assert.equal(N.autoState().n, 149);
  // 창 A · 창 B (같은 폰 저장소 · 모듈 따로) · 다시 켜기(새 모듈)
  const NA = await import('../../app/js/numbers.js?tabA'), NB = await import('../../app/js/numbers.js?tabB');
  const a = NA.numAutoTick(list160, T0 + 210 * H);
  assert.ok(a.cal, '창 A: 150건 고비에서 다시 맞춤'); assert.equal(a.cal.pv, 2); assert.equal(a.cal.how, 'auto'); assert.equal(a.cal.am, 150); assert.equal(a.cal.nCum, 160);
  assert.deepEqual(N.autoState().done, [150]); assert.equal(N.autoState().last.m, 150); assert.equal(N.autoState().last.pv, 2);
  assert.equal(NB.numAutoTick(list160, T0 + 211 * H).cal, null, '창 B: 같은 고비 다시 안 함');
  const NR = await import('../../app/js/numbers.js?reload');
  assert.equal(NR.numAutoTick(list160, T0 + 212 * H).cal, null, '다시 켜도 안 함');
  assert.equal(N.loadCal().pv, 2);
  // 같은 줄을 몇 번 봐도 누적은 그대로 (새 줄만 더함)
  for (let k = 0; k < 3; k++) N.numAutoTick(list160, T0 + 213 * H);
  assert.equal(N.autoState().n, 160);
  // 점수판 자리가 차서 앞 줄이 빠져도 누적은 계속 늘어남 (남은 건수는 160 그대로) → 300 고비
  const slid = vrows(160, T0 + 150 * 61 * 60e3);
  const b = N.numAutoTick(slid, T0 + 400 * H);
  assert.equal(N.autoState().n, 310); assert.ok(b.cal, '누적 310 → 300 고비'); assert.equal(b.cal.pv, 3); assert.equal(b.cal.am, 300);
  // 한꺼번에 여러 고비 (600 · 1200) → 한 번만 · 둘 다 '했음'
  reset(); S.save(N.CAL_KEY, { pv: 5, at: T0, nAbove: 140, rules: [] }); S.save(N.AUTO.key, { n: 1300, hw: T0 - 1, done: [150, 300] });
  const m = N.numAutoTick(list160, T0 + 500 * H);
  assert.equal(m.cal.pv, 6); assert.equal(m.cal.am, 1200); assert.deepEqual(N.autoState().done, [150, 300, 600, 1200]);
  assert.equal(N.numAutoTick(list160, T0 + 501 * H).cal, null);
  // 이미 그 고비를 넘어 맞춘 규칙(사람이 누름)이면 '했음'만 적고 건너뜀
  reset(); S.save(N.CAL_KEY, { pv: 3, at: T0, nAbove: 160, nCum: 170, rules: [] }); S.save(N.AUTO.key, { n: 175, hw: T0 + 400 * DAY, done: [] });
  assert.equal(N.numAutoTick(list160, T0 + 600 * H).cal, null); assert.deepEqual(N.autoState().done, [150]); assert.equal(N.autoState().skip.m, 150); assert.equal(N.loadCal().pv, 3);
  // 문턱 위 90건이 안 남았거나 정식 규칙 전이면 고비 확인 안 함
  reset(); S.save(N.AUTO.key, { n: 400, hw: T0 + 400 * DAY, done: [] });
  assert.equal(N.numAutoTick(vrows(80), T0).cal, null); assert.deepEqual(N.autoState().done, []);
});

test('🧮 반으로 나눠 확인: 앞 절반에서만 맞던 우연 규칙은 버리고 · 앞뒤 다 맞는 진짜 규칙은 남김 · 숫자는 전체로 다시 잼', () => {
  let real = 0, chance = 0, chanceOld = 0;
  for (const seed of [5, 7, 8, 10, 14]) {
    const list = world(300, seed, both), st = N.replayStats(list), f = N.holdFit(st.aboveRows);
    const r15 = f.rules.find(x => x.metric === 'r15' && x.side === 'con');
    if (r15) { real++; assert.ok(r15.ho.t <= -N.HOLD.holdT && r15.ho.n >= N.HOLD.holdMinN, JSON.stringify(r15)); assert.ok(r15.n > r15.ho.n, '숫자는 전체 기록으로'); }
    if (f.rules.some(x => x.metric === 'pos')) chance++;
    if (N.calibrate(st, { halves: false }).rules.some(x => x.metric === 'pos')) chanceOld++; // 한 번에 맞추면 (앞뒤 절반 확인 없이) 잡힘
    assert.ok(f.cand >= f.pass && f.pass === f.rules.length && f.nOld + f.nNew === st.nAbove);
  }
  assert.ok(real >= 4, `진짜 규칙 ${real}/5`); assert.equal(chance, 0, `우연 규칙 ${chance}/5`); assert.ok(chanceOld >= 3, `한 번에 맞추면 우연 규칙 ${chanceOld}/5`);
  // 아무 관계 없는 기록: 규칙이 거의 안 생김
  let any = 0;
  for (let s = 1; s <= 20; s++) if (N.holdFit(N.replayStats(world(150, s * 7919)).aboveRows).rules.length) any++;
  assert.ok(any <= 5, `관계 없는 기록 150건에서 규칙 생긴 맞추기 ${any}/20`);
  assert.deepEqual(N.holdFit([]).rules, []); assert.deepEqual(N.holdFit(undefined).rules, []);
});

test('🧮 사람이 누르는 다시 맞추기도 같은 확인 · 메시지에 규칙 수 · 반으로 나눠 확인 통과 n개', () => {
  reset();
  const list = world(300, 14, both);
  const r = N.recalibrate(list, T0 + 400 * H), f = N.holdFit(N.replayStats(list).aboveRows);
  assert.deepEqual(JSON.parse(JSON.stringify(r.rules)), JSON.parse(JSON.stringify(f.rules)), '버튼 = holdFit');
  assert.equal(r.how, 'hand'); assert.equal(r.ho.pass, f.pass); assert.equal(r.ho.cand, f.cand); assert.ok(!r.rules.some(x => x.metric === 'pos'));
  assert.match(N.calMsg(r), new RegExp(`^규칙 ${r.rules.length}개 \\(v1\\) · 반으로 나눠 확인 통과 ${f.pass}개 \\(앞 절반 \\d+건 후보 ${f.cand}개`));
  // 처음 90건 자동 맞추기도 같은 확인
  reset(); const c = N.numCalNow(list, T0 + 400 * H);
  assert.equal(c.made, true); assert.equal(c.cal.how, 'first'); assert.deepEqual(JSON.parse(JSON.stringify(c.cal.rules)), JSON.parse(JSON.stringify(f.rules)));
  // 🔍 다인 다시 맞추기 버튼
  const x = I.inspRecal(list, T0 + 401 * H);
  assert.equal(x.ok, true); assert.match(x.msg, /그림자부터 다시 증명/); assert.match(x.msg, /반으로 나눠 확인 통과 \d+개/); assert.equal(x.st.mode, 'shadow');
  // main.js 🧮 버튼 메시지
  assert.match(read('app/js/main.js'), /numMsg = c \? `✓ 다시 맞췄어요: \$\{calMsg\(c\)\}`/);
  assert.match(N.calMsg({ pv: 2, rules: [], ho: { cand: 3, pass: 0, nOld: 75, nNew: 75 } }), /규칙 0개 .* 통과 0개 .* 정식 규칙 0개라 🔍 다인은 판정 단계 빼기 회의에서 🧮 임시 규칙으로 일해요/);
});

test('🧮 자동 다시 맞추기가 0개여도 다인은 도현 빼기 회의에서 🧮 임시 규칙으로 계속 일함', () => {
  reset();
  // 아무 관계 없는 기록 160건 (반으로 나눠 확인하면 0개)
  let seed = 1, list;
  for (; seed < 50; seed++) { list = world(160, seed * 104729); if (!N.holdFit(N.replayStats(list).aboveRows).rules.length) break; }
  S.save(N.CAL_KEY, { pv: 1, at: T0, nAbove: 90, rules: [] }); S.save(N.AUTO.key, { n: 100, hw: T0 - 1, done: [] }); S.save('preds', list);
  const z = I.methods.inspPre.call(self(), B, snapOf({}, { spreadPct: 0.9 }), { zo: 1, stage: 'pre' }, T0 + 400 * H);
  const cal = N.loadCal();
  assert.equal(cal.pv, 2, '회의가 고비 확인 → 다시 맞춤'); assert.equal(cal.how, 'auto'); assert.equal(cal.rules.length, 0); assert.ok(cal.nAbove >= 150);
  assert.equal(N.provZero(cal), true, '150건 넘게 맞춘 0개도 임시 규칙');
  assert.ok(z && !z.none, JSON.stringify(z)); assert.equal(z.ip.tmp, 1); assert.equal(z.ip.v, 'N', '호가 차이 0.9% → 다인 의견은 안 사기'); assert.equal(z.act, 'B', '⛔ v228.16 뻔한 위험 하나뿐 → ⚠ 경고로 넘김'); assert.equal(z.half, 'w'); assert.equal(z.live, false);
  assert.match(z.line, /🧮 임시 규칙\(정식 규칙 0개 · 기록 \d+건\)/); assert.doesNotMatch(z.line, /임시 규칙 없음/);
  assert.equal(N.autoState().last.rules, 0);
  // 화면: 🧮 카드 · 🔍 다인 카드 · 📋 · 🧑‍⚖️ 다인 성적표
  const nc = N.numCard(list, T0 + 401 * H);
  assert.match(nc, /다음 자동 다시 맞추기: 기록 \d+\/300/); assert.match(nc, /마지막 자동 다시 맞추기: .* \(150건 고비\) → 규칙 0개 · 반으로 나눠 확인 통과 0개/); assert.match(nc, /정식 규칙 0개라 임시 규칙으로 일함/);
  assert.match(nc, /고비 자동/);
  const ic = I.inspCard(list, { inspectPanel: 'auto', zenOff: true }, T0 + 401 * H);
  assert.match(ic, /정식 규칙 0개라 판정 단계 빼기 회의는 🧮 임시 규칙/); assert.match(ic, /다음 자동 다시 맞추기: 기록 \d+\/300/);
  assert.match(I.inspKit({ inspectPanel: 'auto' }, list, T0 + 401 * H)[1], /규칙 0개 \(판정 단계 빼기 회의는 🧮 임시 규칙\)/);
  const zc = Z.zoCard([], { zenOff: true }, [], T0 + 401 * H);
  assert.match(zc, /다음 자동 다시 맞추기: 기록 \d+\/300/); assert.match(zc, /정식 규칙 0개라 임시 규칙으로 일함/); assert.match(zc, /마지막 자동 다시 맞추기/);
  // 일반 회의(도현 빼기 아님)는 예전 그대로 (0개 정식 규칙 · 그림자 · 임시 규칙 아님)
  const y = I.methods.inspPre.call(self({ zenOff: false }), B, snapOf({}, { spreadPct: 0.9 }), { stage: 'pre' }, T0 + 402 * H);
  assert.ok(!y?.ip?.tmp);
});

test('🔧 v228.10 반으로 나눠 확인한 0개 규칙(300건) · 심은 무늬가 있어도 임시 규칙은 미리 정한 것만 (기록 규칙 없음)', () => {
  // 심은 무늬: 1시간 범위 위치 85%↑ 이면 −1.5%p (한 번에 맞추기면 기록 규칙이 생김)
  const PAT = rk => (rk.pos >= 85 ? -1.5 : 0);
  let list = null;
  for (let sd = 1; sd < 40 && !list; sd++) { const l = world(300, sd * 31337, PAT); I.provReset(); if (I.provCal(l, T0 + 400 * H).nData > 0) list = l; }
  assert.ok(list, '심은 무늬로 한 번에 맞추면 기록 규칙이 생기는 기록');
  I.provReset();
  const pd = I.provCal(list, T0 + 400 * H, null, null, true);
  assert.equal(pd.nData, 0); assert.equal(pd.noData, 1); assert.ok(pd.rules.length > 0 && pd.rules.every(r => r.prior === 1), '미리 정한 규칙만');
  const run = (cal, tag) => {
    reset(); S.save(N.CAL_KEY, cal); S.save(N.AUTO.key, { n: cal.nCum ?? cal.nAbove, hw: T0 + 9999 * DAY, done: [150, 300] }); S.save('preds', list);
    const s = self();
    const z = I.methods.inspPre.call(s, B, snapOf({}, { spreadPct: 0.9 }), { zo: 1, stage: 'pre' }, T0 + 400 * H);
    assert.ok(z && !z.none, `${tag} ${JSON.stringify(z)}`); assert.equal(z.ip.tmp, 1, tag); assert.equal(z.ip.v, 'N', `${tag} 호가 차이 0.9% → 다인 의견은 안 사기`); assert.equal(z.act, 'B', `${tag} ⛔ v228.16 경고로 넘김`); assert.equal(z.half, 'w', tag);
    assert.equal(N.loadCal().pv, cal.pv, `${tag} 저장된 규칙 안 건드림`);
    return s.inspM.cal;
  };
  // 반으로 나눠 확인한 0개 (300건 고비 자동)
  let c = run({ pv: 3, at: T0, nAbove: 300, nCum: 300, how: 'auto', am: 300, rules: [], ho: { cand: 2, pass: 0, nOld: 150, nNew: 150 } }, 'ho 300');
  assert.equal(c.noData, 1); assert.equal(c.nData, 0); assert.ok(c.rules.every(r => r.prior === 1), JSON.stringify(c.rules.map(r => r.id)));
  // 확인 없이(예전 저장) 300건에 맞춘 0개도 미리 정한 것만 (CAL.oldN 150↑)
  c = run({ pv: 2, at: T0, nAbove: 300, rules: [] }, 'old 300');
  assert.equal(c.noData, 1); assert.ok(c.rules.every(r => r.prior === 1));
  // 90건 처음 맞추기라도 반으로 나눠 확인했으면 미리 정한 것만
  c = run({ pv: 1, at: T0, nAbove: 90, nCum: 300, how: 'first', rules: [], ho: { cand: 1, pass: 0, nOld: 45, nNew: 45 } }, 'ho 90');
  assert.equal(c.noData, 1); assert.ok(c.rules.every(r => r.prior === 1));
  // 150건 전에 확인 없이 맞춘 예전 0개 규칙은 예전 그대로 기록 규칙도 씀
  c = run({ pv: 1, at: T0, nAbove: 90, nCum: 300, rules: [] }, 'old 90');
  assert.ok(!c.noData); assert.ok(c.nData > 0 && c.rules.some(r => r.prior !== 1), '예전 그대로 기록 규칙');
  assert.match(read('app/js/inspect.js'), /noData = !!cal\.ho \|\| \(fin\(cal\.nAbove\) && cal\.nAbove >= CAL\.oldN\)/);
  assert.equal(N.CAL.oldN, 150);
});

test('🔍 새 규칙 버전 → 다인은 그림자부터 (실전 증명이 있어도 바로 실전 안 됨 · pv 바뀜)', () => {
  reset();
  const cal1 = { pv: 1, at: T0, nAbove: 90, rules: [{ id: 'valX_lo', metric: 'valX', op: '<=', thr: 0.5, side: 'con', contrast: -1, t: -4, n: 30, mean: -1 }] };
  S.save(N.CAL_KEY, cal1);
  S.save(I.INSP_KEY, { pv: 4, calPv: 1, at: T0 - 9 * DAY, w: { go: 1, room: 1, top: 1, fake: 1 }, mode: 'live', since: T0 - DAY, looks: 2, day: I.kstDay(T0 + 300 * H), hist: [] });
  const list = vrows(160); S.save('preds', list);
  const cfg = { inspectPanel: 'auto', style: 'scalp', zenOff: false };
  const x = I.methods.inspPre.call(self(cfg), B, snapOf({ value5mVsAvg: 0.3 }), { stage: 'pre' }, T0 + 300 * H);
  const cal = N.loadCal(), st = I.inspState();
  assert.equal(cal.pv, 2, '150건 고비: 90건에 맞춘 규칙 → 다시'); assert.equal(cal.how, 'auto');
  assert.equal(st.calPv, 2); assert.equal(st.pv, 5, '다인 새 버전'); assert.equal(st.mode, 'shadow', '그림자부터'); assert.equal(st.looks, 0);
  assert.match(st.hist[0].why, /🧮 규칙이 바뀜 \(v1 → v2\) → 그림자부터 다시 증명/);
  assert.ok(x && x.ip.pv === 5); assert.equal(x.live, false, '새 버전은 실전 아님'); assert.match(x.line, /그림자/);
});

test('🧮 예전 저장 규칙(ho·how·nCum 없음)도 그대로 읽힘 · 카드 · 다인 검사', () => {
  reset();
  const old = { pv: 3, at: T0 - 9 * DAY, nAbove: 150, rules: [{ id: 'valX_lo', metric: 'valX', op: '<=', thr: 0.5, side: 'con', contrast: -1, t: -4, n: 40, mean: -1 }] };
  S.save(N.CAL_KEY, old);
  const c = N.loadCal();
  assert.deepEqual(JSON.parse(JSON.stringify(c)), old); assert.ok(Object.isFrozen(c));
  const h = N.numCard(vrows(100), T0 + 200 * H);
  assert.match(h, /규칙 1개<\/b>/); assert.doesNotMatch(h, /undefined|NaN/); assert.doesNotMatch(h, /반으로 나눠 확인 통과/);
  assert.equal(N.calMsg(old), '규칙 1개 (v3) · 반으로 나눠 확인 통과 1개');
  // 150건에 맞춘 것이라 150 고비는 건너뜀 · 300 고비에선 다시
  const t = N.numAutoTick(vrows(160), T0 + 201 * H);
  assert.equal(t.cal, null); assert.deepEqual(N.autoState().done, [150]); assert.equal(N.loadCal().pv, 3);
  const r = I.inspRow(Object.fromEntries(N.CATALOG.map(d => [d.key, d.key === 'valX' ? 0.3 : null])), c, I.inspSync(c, [], T0));
  assert.ok(r && r.ip.C > 0);
});

test('🧮 1,140건 기록으로 다시 맞추기 빠르기 (반으로 나눠 확인 포함)', () => {
  reset();
  const list = world(1140, 77, both);
  const t0 = performance.now();
  const st = N.replayStats(list), f = N.holdFit(st.aboveRows);
  const ms = performance.now() - t0;
  assert.equal(st.nAbove, 1140); assert.ok(f.rules.some(x => x.metric === 'r15'));
  assert.ok(ms < 4000, `${Math.round(ms)}ms`);
  // 저장 크기: 규칙만 (줄은 안 남김)
  const cal = N.recalibrate(list, T0 + 2000 * H);
  assert.ok(JSON.stringify(cal).length < 12000, `${JSON.stringify(cal).length}`);
  assert.equal(Object.keys(st).includes('aboveRows'), false, '줄은 화면·저장에 안 나옴');
});

test('☁️ v228.10 서버 모드(보기만 폰): 맞추기·세기·저장 안 함 · 버튼 대신 안내 · 서버 쪽(보기만 아님)은 그대로', () => {
  reset();
  S.save(N.CAL_KEY, { pv: 1, at: T0, nAbove: 90, rules: [] });
  S.storeIssue.leaseHold = 'srv';
  try {
    assert.equal(N.calRO(), true);
    const c = N.numCalNow(vrows(700), T0 + 900 * H);
    assert.equal(c.made, false); assert.equal(c.cal.pv, 1, '보기만 폰은 자동 다시 맞추기 안 함');
    assert.equal(N.numAutoTick(vrows(700), T0 + 900 * H).cal, null);
    assert.equal(I.autoTickMaybe(vrows(700), T0 + 901 * H), null);
    assert.equal(N.recalibrate(vrows(700), T0 + 900 * H), null, '버튼도 안 맞춤');
    const r = I.inspRecal(vrows(700), T0 + 900 * H); assert.equal(r.ok, false); assert.match(r.msg, /서버 모드/);
    S.remove?.(N.CAL_KEY); mem.delete('pt.' + N.CAL_KEY); N.numStatsReset();
    const c0 = N.numCalNow(vrows(200), T0 + 900 * H); assert.equal(c0.cal, null); assert.equal(c0.made, false, '처음 맞추기도 안 함');
    assert.equal(mem.has('pt.' + N.CAL_KEY), false); assert.equal(mem.has('pt.numAuto'), false, '세기도 저장 안 함');
    assert.doesNotMatch(N.numCard?.() ?? '', /id="num-recal"/);
  } finally { S.storeIssue.leaseHold = ''; }
  // 서버 안의 앱(보기만 아님)은 그대로 고비에서 맞춤
  reset(); S.save(N.CAL_KEY, { pv: 1, at: T0, nAbove: 90, rules: [] });
  assert.equal(N.calRO(), false);
  const a = N.numAutoTick(vrows(160), T0 + 210 * H); assert.ok(a.cal); assert.equal(a.cal.pv, 2);
});

test('🧮 v228.10 버전 · 서비스 워커 · README', () => {
  const sw = read('app/sw.js');
  assert.match(sw, /^const V = 'pt-v228\.146';$/m); assert.match(read('app/js/update.js'), /APP_V = 'v228\.146'/);
  for (const f of ['numbers', 'inspect', 'zenoff', 'main']) assert.ok(sw.includes(`'js/${f}.js'`), f);
  assert.match(read('app/README.md'), /## 🧮 v228\.10: 다인 정식 규칙 자동 다시 맞추기/);
});

test('🧮 v228.10 판 번호가 v228.8 (busy) · v228.9 (폰도 서버 값) 와 안 겹침 · README 맨 위 · 한 판에 한 이름', () => {
  const rm = read('app/README.md');
  const at = h => rm.indexOf(h);
  const fix = at('## 🔧 v228.10 고침: 반으로 나눠 확인한 0개'), cal = at('## 🧮 v228.10: 다인 정식 규칙'), v9 = at('## 🔧 v228.9: 서버 모드 폰에'), v8 = at('## 🔧 v228.8: 서버 앱이 잠깐 못 답할 때');
  assert.ok(fix > 0 && fix < cal && cal < v9 && v9 < v8, 'v228.10 두 칸이 v228.9 · v228.8 위');
  for (const v of ['v228.8', 'v228.9']) assert.equal(rm.split('\n').filter(l => new RegExp(`^## .*${v.replace('.', '\\.')}[^0-9]`).test(l)).length, 1, `${v} 칸 하나뿐`);
  assert.doesNotMatch(rm.slice(fix, v9), /pt-v228\.[89]`/, 'v228.10 칸에 예전 서비스 워커 이름 없음');
  for (const f of ['app/js/numbers.js', 'app/js/inspect.js']) assert.doesNotMatch(read(f), /(☁️|🔧) v228\.[89]\b/, `${f} 다른 판 번호 주석 없음`);
  // 새 판은 이미 나간 v228.9 보다 커야 폰·서버 크롬이 새 판으로 다시 읽음
  const n = s => s.match(/\d+/g).map(Number), cur = n(read('app/sw.js').match(/const V = '([^']+)'/)[1]);
  assert.ok(cur[0] > 228 || (cur[0] === 228 && cur[1] > 9), 'v228.9 보다 큼');
});
