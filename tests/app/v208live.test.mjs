// 🟢 v208 매매법 17개 바로 실전: 성적 없어도 회의 길로 · 첫 20번 ×0.5 · 1년 시험 확실히 손해면 뺌 · 자리별 3일 쉼 · 운 거르기는 '확실히 실패'만
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const R = await import('../../app/js/robust.js');
const L = await import('../../app/js/s2live.js');
const U = await import('../../app/js/setups.js');
const Y = await import('../../app/js/setups2.js');
const V6 = await import('../../app/js/v196.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const reset = () => { mem.clear(); R.rbReset(); L.s2RestMemoClear?.(); };
const COINS = ['KRW-A', 'KRW-B', 'KRW-C', 'KRW-D', 'KRW-E'];
// 시간 칸 [n, 합, 제곱합] × 3 · 코인마다 같은 값
const binSt = (id, n, m, sd = 0.3, rk = 'r5') => ({ at: 1, coins: Object.fromEntries(COINS.map(c => [c, { v: 199, at: 1, u5: {}, [rk]: { b: { [id]: [n, n * m, n * (m * m + sd * sd), 0, 0, 0, 0, 0, 0] } } }])) });
const tr = (id, pcts, mode = 'live', t0 = Date.parse('2026-12-01T00:00:00Z')) => pcts.map((pct, i) => ({ su: id, mode, pct, at: new Date(t0 + i * 3600e3).toISOString() }));

test('① 17개 모두 실전 대상 · 예전 자리는 아님', () => {
  assert.equal(Y.S2_IDS.length, 17);
  for (const id of Y.S2_IDS) { assert.ok(L.isS2(id) && L.isS2(`${id}@1`), id); }
  for (const id of ['pb', 'bo', 'st', 'rb', 'ic']) assert.ok(!L.isS2(id), id);
  assert.equal(L.S2L.firstN, 20); assert.equal(L.S2L.half, 0.5); assert.equal(L.S2L.restN, 15); assert.equal(L.S2L.restDays, 3); assert.equal(L.S2L.badN, 30);
});

test('② 1년 시험 확실히 손해(줄인 평균 + 표준오차 < 0 · 30번↑)만 뺌 · 성적 없음·적음·애매함은 안 뺌', () => {
  assert.equal(L.s2Bad({ coins: {} }, 'vp').bad, false, '성적 없음 → 실전');
  assert.equal(L.s2Bad(binSt('vp', 5, -0.5), 'vp').bad, false, '25번 → 아직 모름');
  const b = L.s2Bad(binSt('vp', 10, -0.3), 'vp'); assert.equal(b.bad, true); assert.equal(b.n, 50); assert.ok(b.m + b.se < 0);
  assert.equal(L.s2Bad(binSt('vp', 10, 0.05, 1.5), 'vp').bad, false, '흔들림 안 → 안 뺌');
  assert.equal(L.s2Bad(binSt('vp', 40, 0.2), 'vp').bad, false, '+ 는 안 뺌');
  assert.equal(L.s2Bad({ ...binSt('vp', 10, -0.3), leak: { at: 1 } }, 'vp').bad, false, '🔭 미래 엿보기 걸림 → 모름');
  assert.equal(L.s2Bad(binSt('vp', 10, -0.3, 0.3, 'r15'), 'vp').bad, true, '5분봉이 모자라면 15분봉 1년');
  assert.equal(L.s2Bad(binSt('vp', 10, -0.3), 'vp@1').bad, true, '늦게 본 자리도 같은 자리');
});

test('③ 첫 20번 ×0.5 (자리마다 · 모드 따로 · 수동 정리 뺌)', () => {
  reset();
  assert.deepEqual(L.s2Gate('pb', [], 'live'), null, '예전 자리는 상관없음');
  let g = L.s2Gate('vp', [], 'live'); assert.equal(g.half, true); assert.equal(g.m, 0.5); assert.equal(g.n, 0); assert.match(g.why, /0\/20/);
  const t19 = tr('vp', Array(19).fill(0.2));
  assert.equal(L.s2Gate('vp', t19, 'live').half, true);
  assert.equal(L.s2Gate('vp', [...t19, ...tr('vp', [0.1])], 'live').half, false, '20번부터 평소 크기');
  assert.equal(L.s2Gate('vp', [...t19, { su: 'vp', mode: 'live', pct: 0.1, gone: true, at: '2026-12-02T00:00:00Z' }], 'live').half, true, '수동 정리 안 셈');
  assert.equal(L.s2Gate('vp', tr('vp', Array(25).fill(0.2), 'dry'), 'live').half, true, '모드 따로');
  assert.equal(L.s2Gate('or', tr('vp', Array(25).fill(0.2)), 'live').half, true, '자리 따로');
});

test('④ 자리별 쉼: 최근 15번 합계 < 0 → 3일 · 끝나면 그 뒤 거래로 새로 셈', () => {
  reset();
  const now = Date.parse('2026-12-10T00:00:00Z');
  assert.equal(L.s2Rest(tr('vp', Array(14).fill(-1)), 'vp', 'live', now), null, '14번은 아직');
  assert.equal(L.s2Rest(tr('vp', [...Array(14).fill(0.1), -0.5]), 'vp', 'live', now), null, '합계 +0.9');
  const bad = tr('vp', [...Array(14).fill(0.1), -1.5]);
  const r = L.s2Rest(bad, 'vp', 'live', now); assert.ok(r && r.until === now + 3 * 86400e3); assert.match(r.why, /15번 합계 -0\.1%/);
  assert.equal(L.s2Gate('vp', bad, 'live', now + 86400e3).rest.until, r.until, '쉬는 중');
  assert.equal(L.s2Gate('or', bad, 'live', now).rest, null, '다른 자리는 안 쉼');
  assert.equal(L.s2Rest(bad, 'vp', 'live', now + 3 * 86400e3 + 1), null, '끝나면 새로 셈 (예전 거래는 안 셈)');
  assert.equal(S.load('s2Rest', {}).vp.reset, r.until);
  assert.equal(L.s2Rest(bad, 'pb', 'live', now), null, '예전 자리는 매수 유형 쉼(🧭)이 맡음');
});

test('⑤ 운 거르기: 공부 자리는 표본 부족으로 안 내림 · 처음 본 뒤 기다림은 회의 길만 · 확실히 실패면 기대를 안 믿음(그래도 ×0.5 실전)', () => {
  reset();
  const now = Date.now(), H = 3600e3;
  const proven = id => ({ coins: Object.fromEntries(COINS.map(c => [c, { v: 199, at: 1, u5: { [id]: [40, 26, 20, 30, 10, -1], _b: [100, 50, 0, 50, 50, -1] } }])) });
  S.save('robust', { at: now - H, src: { su: now - H }, strict: { su: 1 }, items: { 'su:pb': { st: 'few' }, 'su:vp': { st: 'few' } } }); R.rbReset();
  assert.equal(U.evStat(proven('vp'), 'KRW-A', 'vp').trusted, true, '표본 부족 → 그대로');
  S.save('robust', { at: now - H, src: { su: now - H }, strict: { su: 1 }, items: {} }); R.rbReset();
  assert.equal(R.rbBlocked('su:or', now), true, '예전 자리는 처음 본 뒤 기다림');
  // 🔧 v210 검사: 공부 자리도 기대(evStat)는 운 거르기 그대로 (회의 없는 코드 매수 suWorth 가 안 풀리게) · 회의 길은 s2 표시로 통과
  assert.equal(U.evStat(proven('or'), 'KRW-A', 'or').trusted, false, '처음 본 뒤 기다림 → 기대 안 믿음');
  assert.ok(U.suLive({ id: 'or', ev: null, s2: 1 }, 0.08) && !U.suWorth({ id: 'or', ev: null, s2: 1 }, 0.08), '회의 길만 통과');
  S.save('robust', { at: now, src: { su: now }, strict: { su: 1 }, items: { 'su:vp': { st: 'fail' } } }); R.rbReset();
  const e = U.evStat(proven('vp'), 'KRW-A', 'vp'); assert.equal(e.trusted, false); assert.equal(e.rb, 1, '확실히 실패면 기대를 안 믿음');
  reset();
});

test('⑥ 회의 길만 풀림: suLive(토론 바닥·후보·즉시 회의) · suWorth(🔁·🆕·📐 코드 매수)는 그대로', () => {
  const su = { id: 'vp', ev: null, s2: 1 };
  assert.equal(U.suWorth(su, 0.08), false); assert.equal(U.suLive(su, 0.08), true);
  assert.equal(U.suLive({ id: 'vp', ev: null }, 0.08), false, 's2 표시 없으면 (뺀 자리) 안 됨');
  assert.equal(U.suFloor({ su }, 0.08, 5), true, '토론 바닥 통과');
  const a = { market: 'A', su: { id: 'vp', ev: null, s2: 1 } }, b = { market: 'B', su: { id: 'mr', ev: null } };
  assert.deepEqual(U.suPick([a, b], [a, b], 1, 0.15).map(x => [x.market, x.suWhy]), [['A', 'setup'], ['B', 'score']], '🔧 v226.8 후보는 점수 순 그대로 · 공부 자리는 setup 표시');
  for (const f of ['reentry', 'listing']) assert.match(read(`app/js/${f}.js`), /suWorth\(/, f);
  assert.doesNotMatch(read('app/js/reentry.js') + read('app/js/listing.js'), /suLive/);
  assert.match(read('app/js/codelane.js'), /s\.trusted !== true/, '📐 코드 매수는 믿을 성적만');
  assert.match(read('app/js/instant.js'), /if \(suLive\(s, floor\)\)/);
  assert.match(read('app/js/agents.js'), /\.\.\.\(p\.su\.s2 === 1 \? \{ s2: 1 \} : \{\}\)/);
});

test('⑦ 살 때 (v196Pre): 쉬는 자리는 안 삼 · 손절 상한·🧨·확신도 관문은 그대로 먼저', () => {
  reset();
  const said = [], now = Date.now();
  const trades = tr('vp', [...Array(14).fill(0.1), -1.5], 'dry', now - 30 * 86400e3);
  S.save('journal', trades);
  const e = { cfg: { style: 'scalp', chartScalp: 'on', mode: 'dry', maxLossPct: 1.5, buyStrength: 'normal' }, scalpAuto: true, autoOn: false, ui: { say: (a, t) => said.push(t) }, ...V6.methods };
  const res = { market: 'KRW-A', name: 'A', plan: { su: 'vp', suRaw: 0.5 }, pick: {} };
  assert.equal(e.v196Pre({ ...res }, 100), 's2rest'); assert.match(said.at(-1), /😴 A: 📐 .*쉬는 중/);
  assert.equal(e.v196Pre({ ...res, plan: { su: 'vp', suRaw: 1.3 } }, 100), 'sufar', '손절 상한이 먼저');
  S.save('s2Rest', {}); S.save('journal', []);
  assert.notEqual(e.v196Pre({ ...res }, 100), 's2rest');
  // 크기 ×0.5
  assert.deepEqual(e.s2SizeX({ plan: { su: 'vp' } }).m, 0.5);
  assert.equal(e.s2SizeX({ plan: { su: 'pb' } }), null);
  S.save('journal', tr('vp', Array(20).fill(0.1), 'dry'));
  assert.equal(e.s2SizeX({ plan: { su: 'vp' } }), null, '20번 뒤 평소 크기');
  reset();
});

test('⑧ 연결: 엔진 크기 ×0.5 + 찔끔 바닥 · 🔁·🆕·⏳ 코드 매수 · 📐 코드 매수 · 깔때기 · 카드 · SW · README', () => {
  const eng = read('app/js/engine.js');
  assert.match(eng, /let s2X = 1; \{ const x = this\.s2SizeX\?\.\(res\); if \(x\?\.m > 0 && x\.m < 1\) \{ s2X = x\.m; mult \*= x\.m; multWhy\.push\(x\.why\); \} \}/);
  assert.match(eng, /if \(s2X < 1\) szIn\.floorMult = \(szIn\.floorMult \?\? 1\) \* s2X;/);
  assert.ok(eng.indexOf('let s2X = 1') < eng.indexOf('const riskShrink'), '✖ 조합 ×1.5 가 ×0.5 를 되돌리지 않게 (riskShrink 가 mult 를 봄)');
  const cb = read('app/js/codebuy.js');
  assert.match(cb, /if \(s2\?\.rest\)/); assert.match(cb, /k0 = \+\(o\.sizeK \?\? o\.size \?\? 0\.5\)[\s\S]*kU \* \(s2\?\.half \? s2\.m : 1\)/); // 🔧 점검: 키움 곱 ≤ ×1.5 (kU) 뒤에 ×0.5
  const cl = read('app/js/codelane.js'); assert.match(cl, /note\('😴 새 매매법 쉼'\)/); assert.match(cl, /clSizeK\(J\.trades\(\), this\.cfg\.mode\) \* s2h/);
  assert.match(read('app/js/funnel.js'), /s2rest: '😴 새 매매법 쉼'/);
  assert.match(read('app/js/main.js'), /suSubs\(undefined, esc, J\.trades\(\), engine\.cfg\?\.mode\)/);
  const sw = read('app/sw.js'); assert.match(sw, /^const V = 'pt-v228.243';$/m); assert.match(sw, /'js\/s2live\.js'/);
  const rd = read('app/README.md'); assert.match(rd, /v208 매매법 17개 바로 실전/); assert.match(rd, /첫 20번/); assert.match(rd, /1년 시험 손해라 뺌/);
  // 안전 장치는 그대로
  const v6 = read('app/js/v196.js');
  assert.ok(v6.indexOf("return 'sufar'") < v6.indexOf("return 's2rest'"), '손절 상한 먼저');
  assert.match(v6, /return 'lowconf';/); assert.match(read('app/js/setups.js'), /if \(j\.rd && market\) RD\.set/);
});

test('⑨ 1년 시험 빠르기: s2Bad 는 성적 시각마다 한 번 (코인 60 × 17 자리 < 30ms)', () => {
  const st = { at: 5, coins: {} };
  for (let c = 0; c < 60; c++) st.coins[`KRW-${c}`] = { r5: { b: Object.fromEntries(Y.S2_IDS.map(id => [id, [3, 0.1, 0.2, 3, -0.1, 0.2, 4, 0.3, 0.4]])) } };
  const t0 = performance.now(); for (let k = 0; k < 50; k++) for (const id of Y.S2_IDS) L.s2Bad(st, id); const ms = performance.now() - t0;
  assert.ok(ms < 30, `${ms.toFixed(1)}ms`);
});

test('🔧 v210 검사: ×0.5 횟수·3일 쉼은 시간봉 변형(id@1m·id@15m)도 같은 매매법으로 · 쉬는 자리는 회의 길·후보에서 뺌', () => {
  reset();
  const now = Date.now();
  const tr = [...Array(8).fill('vp'), ...Array(7).fill('vp@1m')].map((su, i) => ({ su, pct: -0.1, mode: 'live', at: new Date(now - (20 - i) * 60e3).toISOString() }));
  assert.equal(L.s2Count(tr, 'vp@15m', 'live'), 15, '변형까지 합쳐 셈');
  const r = L.s2Rest(tr, 'vp@15m', 'live', now); assert.ok(r?.until > now, '합쳐서 15번 합계 − → 쉼');
  assert.ok(S.load('s2Rest', {}).vp?.until > now, '쉼은 기본 id 로 저장');
  assert.ok(L.s2Gate('vp@1m', tr, 'live', now).rest, '1분봉 변형도 쉼');
  L.s2RestMemoClear();
  assert.equal(L.s2Resting('vp@1m', now), true);
  assert.equal(U.suLive({ id: 'vp@1m', ev: null, s2: 1 }, 0.08), false, '쉬는 자리는 회의 길에서 뺌');
  assert.deepEqual(U.suPick([], [{ market: 'A', su: { id: 'vp', ev: null, s2: 1 } }], 5, 0.15).map(x => x.suWhy), ['score'], '쉬는 자리는 setup 아님 (🔧 v226.8 후보는 안 뺌)');
  reset();
});
