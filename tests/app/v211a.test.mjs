// 🟢🎓⚡📏 v211A 매수 쪽: 매매법 17개 → 📐 코드 매수 길 · 고정 크기 길 졸업 · 선행 신호 코드 길(그림자 먼저) · 📏 수치 규칙 깎기 증명
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const G = await import('../../app/js/grad.js');
const NP = await import('../../app/js/ngproof.js');
const NG = await import('../../app/js/numground.js');
const L = await import('../../app/js/leadlane.js');
const S2L = await import('../../app/js/s2live.js');
const S2C = await import('../../app/js/s2code.js');
const CL = await import('../../app/js/codelane.js');
const CB = await import('../../app/js/codebuy.js');
const { S2_IDS } = await import('../../app/js/setups2.js');
const V = await import('../../app/js/v211.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.parse('2026-12-01T00:00:00Z');
const tr = (via, pcts, o = {}) => pcts.map((pct, i) => ({ via, pct, mode: 'dry', market: 'KRW-A', at: new Date(T0 + (o.start || 0) + i * 3600e3).toISOString(), ...o.x }));

test('🎓 졸업: 20번 전 · 합계 − · t 모자람 → 예전 크기', () => {
  assert.equal(G.gradJudge('reentry', tr('reentry', Array(19).fill(0.5)), 'dry').k, 0.5, '19번');
  assert.equal(G.gradJudge('reentry', tr('reentry', Array(20).fill(-0.1)), 'dry').k, 0.5, '합계 −');
  const noisy = Array.from({ length: 20 }, (_, i) => (i % 2 ? 2 : -1.9));
  const j = G.gradJudge('reentry', tr('reentry', noisy), 'dry');
  assert.equal(j.k, 0.5); assert.match(j.why, /t /, 't < 1');
  assert.equal(G.gradJudge('reentry', tr('reentry', Array(25).fill(0.4), { x: { mode: 'live' } }), 'dry').k, 0.5, '다른 모드 거래는 안 셈');
  assert.equal(G.gradJudge('reentry', tr('grid', Array(25).fill(0.4)), 'dry').k, 0.5, '다른 길 거래는 안 셈');
});

test('🎓 졸업 → 첫 10번 ×0.75 → ×1 · 최근 20번 합계 − → 되돌림 · ⚡ 빠른 돌파는 ×0.25 → ×0.5 한 칸', () => {
  const ok = Array.from({ length: 23 }, (_, i) => 0.3 + (i % 3) * 0.1);
  const now = T0 + 30 * 3600e3;
  const j0 = G.gradJudge('grid', tr('grid', ok.slice(0, 20)), 'dry', {}, now); // 🔧 v222 처음 통과는 표시만 (3번 더 쌓인 뒤 다시 통과해야 졸업)
  assert.equal(j0.k, 0.5); assert.ok(j0.s.cand);
  let j = G.gradJudge('grid', tr('grid', ok), 'dry', j0.s, now);
  assert.equal(j.changed, 'on'); assert.equal(j.k, 0.75); assert.ok(j.s.on);
  const after = tr('grid', Array(10).fill(0.2), { start: 31 * 3600e3 });
  j = G.gradJudge('grid', [...tr('grid', ok), ...after.slice(0, 9)], 'dry', j.s, now + 40 * 3600e3);
  assert.equal(j.k, 0.75, '졸업 뒤 9번 → 아직 ×0.75');
  j = G.gradJudge('grid', [...tr('grid', ok), ...after], 'dry', j.s, now + 41 * 3600e3);
  assert.equal(j.k, 1, '10번 지나면 ×1');
  const bad = tr('grid', Array(20).fill(-0.3), { start: 60 * 3600e3 });
  const j2 = G.gradJudge('grid', [...tr('grid', ok), ...after, ...bad], 'dry', j.s, now + 90 * 3600e3);
  assert.equal(j2.changed, 'off'); assert.equal(j2.k, 0.5, '최근 20번 합계 − → ×0.5'); assert.ok(j2.s.reset > 0);
  const j3 = G.gradJudge('grid', [...tr('grid', ok), ...after, ...bad], 'dry', j2.s, now + 91 * 3600e3);
  assert.equal(j3.k, 0.5, '되돌린 뒤엔 그 뒤 거래로 새로 셈');
  const f0 = G.gradJudge('fast', tr('fast', ok.slice(0, 20)), 'dry', {}, now), f = G.gradJudge('fast', tr('fast', ok), 'dry', f0.s, now);
  assert.equal(f.k, 0.375, '⚡ 졸업 첫 10번 = ×0.5 × 0.75'); assert.equal(G.GRAD.lanes.fast.up, 0.5);
});

test('🎓 gradK 는 저장하고 다시 켜도 같은 판정 · 모르는 길은 그대로', () => {
  mem.clear();
  const ts = tr('upListing', Array.from({ length: 23 }, (_, i) => 0.3 + (i % 3) * 0.1));
  assert.equal(G.gradK('upListing', ts.slice(0, 20), 'dry', T0 + 30 * 3600e3), 0.5, '🔧 v222 처음 통과는 아직');
  assert.equal(G.gradK('upListing', ts, 'dry', T0 + 30 * 3600e3), 0.75);
  assert.ok(G.gradLoad()['dry:upListing'].on, '저장됨');
  assert.equal(G.gradK('nope', ts, 'dry', T0, 0.5), 0.5);
  assert.match(G.gradBoard(ts, 'dry', T0 + 30 * 3600e3), /📢 상장 공지 실전 ×0\.75/);
  assert.match(G.gradBoard([], 'dry'), /🔁 익절 뒤 재진입 그림자 0\/20 ×0\.5/);
});

test('🎓 길마다 고정 크기 대신 laneK (손절·막힘은 그대로)', () => {
  assert.match(read('app/js/reentry.js'), /this\.laneK\?\.\('reentry', RE\.size\)/);
  assert.match(read('app/js/listing.js'), /this\.laneK\?\.\('newlist', LST\.size\)/);
  assert.match(read('app/js/grid.js'), /this\.laneK\?\.\('grid', GRID\.sizeK\)/);
  assert.match(read('app/js/uplist.js'), /this\.laneK\?\.\('upListing', UL\.sizeK\)/);
  assert.match(read('app/js/engine-fast.js'), /this\.laneK\?\.\('fast', FAST\.size\)/);
  const e = { cfg: { mode: 'dry' }, laneK: V.methods.laneK };
  mem.clear();
  assert.equal(e.laneK('reentry', 0.5), 0.5, '기록 없으면 예전 크기');
});

test('📏 결정이 바뀌는 깎기만 (BUY · 확신도 ≥ 문턱 · 깎은 값 < 문턱)', () => {
  assert.deepEqual(NP.ngFlips({ decision: 'BUY', confidence: 72, ngShadow: 61 }, 65), { c: 72, to: 61, need: 65 });
  assert.equal(NP.ngFlips({ decision: 'BUY', confidence: 80, ngShadow: 66 }, 65), null, '깎아도 문턱 위');
  assert.equal(NP.ngFlips({ decision: 'HOLD', confidence: 80, ngShadow: 60 }, 65), null);
  assert.equal(NP.ngFlips({ decision: 'BUY', confidence: 60, ngShadow: 55 }, 65), null, '원래도 문턱 아래');
  assert.deepEqual(NP.ngFlips({ decision: 'BUY', conf0: 72, confidence: 61 }, 65), { c: 72, to: 61, need: 65 }, '실전(깎은 뒤)도');
});

test('📏 그림자 줄 ↔ 30분 안 실제로 산 거래 · 하루 지나면 버림 · 코드 길 거래는 짝 안 함', () => {
  mem.clear(); NG.ngSetLive(false);
  NP.ngFlipNote({ m: 'KRW-A', c: 72, to: 61, need: 65 }, T0);
  NP.ngFlipNote({ m: 'KRW-B', c: 72, to: 61, need: 65 }, T0);
  const s = NP.ngpLoad(); assert.equal(s.pend.length, 2); assert.equal(s.pend[0].k, 'pend');
  const ts = [{ market: 'KRW-A', pct: -0.4, opened: new Date(T0 + 5 * 60e3).toISOString(), at: new Date(T0 + 40 * 60e3).toISOString() },
    { market: 'KRW-B', pct: 0.9, via: 'codeLane', opened: new Date(T0 + 5 * 60e3).toISOString(), at: new Date(T0 + 40 * 60e3).toISOString() }];
  assert.equal(NP.ngLink(s, ts, T0 + 3600e3), 1);
  assert.deepEqual(s.rows.map(r => [r.m, r.net]), [['KRW-A', -0.4]]);
  NP.ngLink(s, ts, T0 + 25 * 3600e3); assert.equal(s.pend.length, 0, '하루 넘으면 버림 (안 샀으면 차이 0)');
});

test('📏 30줄↑ · 평균 < 0 · t ≤ −2 일 때만 실전 → 깎기 켜짐 (저장 · 다시 켜도) · 평균 ≥ 0 → 그림자', () => {
  mem.clear(); NG.ngSetLive(false);
  const s = NP.ngpLoad();
  s.rows = Array.from({ length: 29 }, (_, i) => ({ at: T0 + i, m: 'KRW-A', net: -0.5 + (i % 2) * 0.2 }));
  assert.equal(NP.ngEval(s), '', '29줄');
  s.rows.push({ at: T0 + 99, m: 'KRW-A', net: -0.4 });
  assert.equal(NP.ngEval(s), 'on'); assert.ok(s.live); NP.ngpSave(s);
  NG.ngSetLive(false); assert.equal(NP.ngpInit(), true, '저장된 실전 상태 복원');
  const a = NG.aceGround({ decision: 'BUY', confidence: 80, summary: '좋아 보임' });
  assert.ok(a.cut, '실전이면 실제로 깎음');
  const s2 = NP.ngpLoad(); s2.rows = s2.rows.map(r => ({ ...r, net: 0.3 })); assert.equal(NP.ngEval(s2), '', '🔧 켜기 전 그림자 줄로는 안 되돌림');
  s2.rows.push(...Array.from({ length: 20 }, (_, i) => ({ at: s2.at + i, m: 'KRW-A', net: 0.2, src: 's' }))); assert.equal(NP.ngEval(s2), 'off'); assert.equal(s2.live, false);
  const noisy = NP.ngpLoad(); noisy.live = false; noisy.rows = Array.from({ length: 40 }, (_, i) => ({ at: i, net: i % 2 ? 1 : -1.1 }));
  assert.equal(NP.ngEval(noisy), '', '평균 − 이어도 t 가 −2 안 되면 그대로 그림자');
  NG.ngSetLive(false); mem.clear();
  assert.match(NP.ngProofLine(), /그림자 0\/30/);
  NP.ngFlipNote({ m: 'KRW-A', c: 72, to: 61, need: 65 }, T0); assert.match(NP.ngProofLine(), /거래 기다림 1/);
});

test('📏 실전 중엔 계획이 있는 회의만 적고 1분봉으로 다시 셈 (cut)', () => {
  mem.clear();
  const s = NP.ngpLoad(); s.live = true; NP.ngpSave(s);
  assert.equal(NP.ngFlipNote({ m: 'KRW-A', c: 72, to: 61, need: 65 }, T0), null, '계획 없으면 안 적음');
  const e = NP.ngFlipNote({ m: 'KRW-A', c: 72, to: 61, need: 65, px: 100, sp: 0.8, tp: 1.6 }, T0);
  assert.equal(e.k, 'cut'); assert.equal(e.stopPct, 0.8);
  mem.clear(); NG.ngSetLive(false);
});

test('📏 승우 답에 증명 기록을 붙임 (그림자 깎기 값으로 · 다인 거부 회의는 뺌)', () => {
  const a = read('app/js/agents.js');
  assert.match(a, /ngFlips\(gA\.cut \? a : gA\.a, \(ctx\.needConf \?\? ctx\.cfg\.minConfidence\) - \(strongA \? STRONG\.confRelief : 0\)\)/); // 🗣 v228.85 동헌 답이 없으면 ⭐ 끔 (strongA)
  assert.match(a, /if \(fl && !veto\) ngFlipNote/);
  assert.match(read('app/js/numground.js'), /let ngLive = false/, '기본은 그림자');
});

test('🟢 회의 가점: 매매법 자기 실전 10번↑ · 합계 ≥ 0 일 때만 +0.3', () => {
  const id = S2_IDS[0], su = { id, s2: 1 };
  const t = (n, pct, x = {}) => Array.from({ length: n }, () => ({ su: id, pct, mode: 'dry', ...x }));
  assert.equal(S2L.s2MeetBonus(su, t(9, 0.5), 'dry'), 0, '9번');
  assert.equal(S2L.s2MeetBonus(su, t(10, 0.1), 'dry'), S2L.S2B.bonus);
  assert.equal(S2L.s2MeetBonus(su, t(10, -0.1), 'dry'), 0, '합계 −');
  assert.equal(S2L.s2MeetBonus({ id, s2: 0 }, t(10, 0.1), 'dry'), 0, '바로 실전 자리 아님');
  assert.equal(S2L.s2MeetBonus({ id: 'nope', s2: 1 }, t(10, 0.1), 'dry'), 0);
  assert.equal(S2L.s2MeetBonus(su, t(10, 0.1, { su: `${id}@15m` }), 'dry'), S2L.S2B.bonus, '시간봉 변형도 같은 매매법');
  assert.equal(S2L.s2MeetBonus(su, t(10, 0.1, { mode: 'live' }), 'dry'), 0, '다른 모드');
  assert.equal(S2C.S2C.bonus, 0.3);
  const ag = read('app/js/agents.js');
  assert.match(ag, /s2MeetBonus\(p\?\.su, s2T, ctx\.cfg\.mode\)/);
  assert.match(ag, /suD = o \|\| sb \?/, '가점은 suD 로 (⭐·선발대 등은 예전 합계)');
});

test('🟢 📐 clCheck s2: 성적 믿음·기대 문턱·확신도만 풀고 나머지(🧨·손절 멂·손절 상한·악재·호가)는 그대로', () => {
  const base = { id: S2_IDS[0], s2: 1, trusted: false, ev: null, stopPct: 0.8, targetPct: 1.4 };
  assert.equal(CL.clCheck(base, { need: 0.3, conf: 60, cap: 1.2, noCf: true }).ok, false, 's2 안 켜면 예전처럼 못 믿음');
  assert.equal(CL.clCheck(base, { cap: 1.2, s2: true }).ok, true);
  assert.equal(CL.clCheck({ ...base, s2: undefined }, { cap: 1.2, s2: true }).ok, false, '바로 실전 자리 아님 (1년 시험 손해로 뺀 자리 포함)');
  assert.equal(CL.clCheck({ ...base, rd: { until: 1 } }, { cap: 1.2, s2: true }).ok, false, '🧨');
  assert.equal(CL.clCheck({ ...base, far: [{}] }, { cap: 1.2, s2: true }).ok, false, '손절 멂');
  assert.equal(CL.clCheck({ ...base, stopPct: 1.3 }, { cap: 1.2, s2: true }).ok, false, '손절 상한 1.2%');
  assert.equal(CL.clCheck(base, { cap: 1.2, s2: true, bad: '악재' }).ok, false);
  assert.equal(CL.clCheck(base, { cap: 1.2, s2: true, spread: 0.5, spMax: 0.3 }).ok, false, '호가 차이');
  assert.match(read('app/js/codelane.js'), /s\.s2 === 1 && typeof this\.s2cTry === 'function'/);
});

test('🟢 엄한 codeBuy 길: s2code 는 codeStrict · 하루 6번·보유 2개 따로', () => {
  assert.equal(CB.codeStrict('s2code'), true);
  assert.equal(CB.codeStrict('grid'), false);
  const e = { cfg: { mode: 'dry' }, st: { kill: false, day: { s2: 6 }, positions: [], pending: null }, autoOn: false, scalpAuto: true, busy: false, ph: () => ({ phase: 'trade' }), block: () => '' };
  assert.match(CB.methods.codeNo.call(e, 'KRW-A', Date.now(), 's2code'), /🟢 매매법 코드 매수 6번/);
  e.st.day.s2 = 0; e.st.positions = [{ market: 'KRW-X', via: 's2code' }, { market: 'KRW-Y', via: 's2code' }];
  assert.match(CB.methods.codeNo.call(e, 'KRW-A', Date.now(), 's2code'), /보유는 2개까지/);
  e.st.positions = []; e.st.day.code = 4;
  assert.equal(CB.methods.codeNo.call(e, 'KRW-A', Date.now(), 's2code'), '', '🔁·🆕 몫은 안 씀');
  e.busy = true; assert.equal(CB.methods.codeNo.call(e, 'KRW-A', Date.now(), 's2code'), '', '🎯 v228.26 코드 길은 회의 중에도 삼');
  assert.equal(CB.methods.codeNo.call(e, 'KRW-A', Date.now(), 'reentry'), '회의 중', '🔁·🆕 은 예전처럼');
});

test('🟢 s2cTry: 막힘을 다 거친 뒤 codeBuy(엄한 길 · ×1 × 첫 20번 ×0.5 는 codeBuy 가) · 쉼·막힘이면 안 삼', async () => {
  mem.clear(); S2L.s2RestMemoClear();
  const id = S2_IDS[1], units = [{ ask_price: 100.05, bid_price: 100, ask_size: 1e6, bid_size: 1e6 }, { ask_price: 100.1, bid_price: 99.9, ask_size: 1e6, bid_size: 1e6 }, { ask_price: 100.15, bid_price: 99.8, ask_size: 1e6, bid_size: 1e6 }];
  let got = null; const notes = [];
  const e = { names: {}, cfg: { mode: 'dry', sprSkip: false }, st: { day: {}, positions: [] }, clNo: () => '', clNote: r => notes.push(r), fastPx: () => null,
    api: { warnings: async () => [], orderbook: async () => [{ orderbook_units: units }] }, codeBuy: async (o, now, onBuy) => { got = o; onBuy?.(); return { pos: {}, id: 'x', krw: 9000 }; }, ph: () => ({}) };
  const c = { m: 'KRW-ZZ', px: 100.05, s: { id, s2: 1, stopPct: 0.8, targetPct: 1.4, ev: null } };
  const r = await S2C.methods.s2cTry.call(e, c, {}, Date.now());
  assert.ok(r, '삼'); assert.equal(got.via, 's2code'); assert.equal(got.su, id); assert.equal(got.sizeK, 0.5, '🔧 이 길 첫 20번 ×0.5'); assert.ok(got.depth > 0, '1~3호가 깊이 넘김'); assert.equal(got.scalp, true);
  assert.ok(notes.some(n => n.buy && n.s2c), '1시간 6번 셈에 들어감');
  got = null; e.clNo = () => '서킷 브레이커';
  assert.equal(await S2C.methods.s2cTry.call(e, c, {}, Date.now()), null); assert.equal(got, null);
  e.clNo = () => ''; const far = { ...c, px: 99 };
  assert.equal(await S2C.methods.s2cTry.call(e, far, {}, Date.now()), null, '본 가격에서 벌써 움직임 (추격 안 함)');
  assert.equal(await S2C.methods.s2cTry.call(e, { ...c, s: { ...c.s, stopPct: 1.5 } }, {}, Date.now()), null, '손절 상한');
  mem.clear();
});

// ── ⚡ 선행 신호 ──
const H = (rows) => rows.map(([s, up, bt]) => ({ at: T0 + s * 1000, up: { 'KRW-A': up }, bt: { 'KRW-A': bt } }));
const calm = Array.from({ length: 6 }, (_, i) => [-300 + i * 15, 100, 100]);
test('⚡ 3분 안 +0.8%↑ · 빗썸 50% 못 따라옴 · 남은 차이 ≥ 왕복 × 2 · 평소 차이 이상하면 뺌', () => {
  const h = H([...calm, [-150, 100, 100], [-90, 100.3, 100.05], [-30, 100.7, 100.1], [0, 101.2, 100.2]]);
  const x = L.leadMove(h, 'KRW-A', T0);
  assert.equal(x.mv, 1.2); assert.equal(x.bt, 0.2); assert.ok(x.follow < 0.5);
  assert.equal(L.leadSigs([{ src: 'upbit', h }], T0, 0.2).length, 1);
  assert.equal(L.leadSigs([{ src: 'upbit', h }], T0, 0.6).length, 0, '남은 1.0% < 왕복 0.6 × 2');
  const fol = H([...calm, [-150, 100, 100], [-30, 100.7, 100.5], [0, 101.2, 100.8]]);
  assert.equal(L.leadSigs([{ src: 'upbit', h: fol }], T0, 0.2).length, 0, '빗썸이 50% 넘게 따라옴');
  const small = H([...calm, [-150, 100, 100], [0, 100.6, 100]]);
  assert.equal(L.leadSigs([{ src: 'upbit', h: small }], T0, 0.1).length, 0, '+0.6% 는 모자람');
  const slow = H([...calm.map(([s, a, b]) => [s - 600, a, b]), [-400, 100, 100], [0, 101.5, 100]]);
  assert.equal(L.leadMove(slow, 'KRW-A', T0, { ...L.LD, minPts: 2 })?.mv ?? 0, 0, '3분 넘는 움직임은 안 봄 (3분 안 점만)');
  const odd = H([...calm.map(([s]) => [s, 100, 120]), [-150, 100, 120], [0, 101.2, 120.2]]);
  assert.equal(L.leadSigs([{ src: 'upbit', h: odd }], T0, 0.2).length, 0, '평소 차이 +20% → 다른 코인일 수 있음');
  assert.equal(L.leadSigs([{ src: 'upbit', h }], T0, 0.2, m => m === 'KRW-A').length, 0, '보유·30분 안 본 코인 뺌');
  assert.equal(L.leadMove(h, 'KRW-A', T0 + 60e3), null, '낡은 시세 (30초 넘음)');
});

test('⚡ 증명: 40줄↑ · 평균 > 0 · t ≥ 2 · 🧪 통과일 때만 실전 (그림자 먼저)', () => {
  const rows = n => Array.from({ length: n }, (_, i) => ({ at: T0 + i * 3 * 3600e3, m: 'KRW-A', net: 0.35 + (i % 4) * 0.1 - 0.15 }));
  assert.equal(L.leadProof(rows(39)).ok, false);
  const p = L.leadProof(rows(60)); assert.equal(p.ok, true, p.why); assert.ok(p.t >= 2);
  assert.equal(L.leadProof(rows(60).map(r => ({ ...r, net: -r.net }))).ok, false, '평균 −');
  assert.equal(L.leadProof(Array.from({ length: 60 }, (_, i) => ({ at: T0 + i * 3600e3, net: i % 2 ? 1.2 : -1.1 }))).ok, false, 't 모자람');
  assert.equal(L.leadProof([...rows(60), { at: T0, m: 'KRW-B' }]).n, 60, '채점 안 된 줄은 안 셈');
  mem.clear();
  assert.match(L.leadBoard({ style: 'scalp', mode: 'dry' }, []), /그림자 0\/40/);
  assert.match(L.leadBoard({ style: 'scalp', mode: 'dry' }, rows(60)), /실전 ×0\.5/);
  assert.match(L.leadBoard({ style: 'scalp', leadLane: 'off' }, []), /꺼짐 \(설정\)/);
});

test('⚡ 그림자 기록: 호가·깊이·BTC 보고 적기만 (증명 전엔 주문 0) · 얇으면 안 적음', async () => {
  mem.clear();
  const h = H([...calm, [-150, 100, 100], [-90, 100.3, 100.05], [-30, 100.7, 100.1], [0, 101.2, 100.2]]);
  let bought = 0;
  const mk = (size) => ({ cfg: { style: 'scalp', mode: 'dry', capitalKRW: 1e6, feePct: 0.04, slippagePct: 0.05, riskPct: 1, dailyLossPct: 3 }, st: { positions: [], day: {} }, up: { h }, bn: null, equity: () => 1e6, btc15: () => 0,
    api: { orderbook: async () => [{ orderbook_units: [0, 1, 2].map(i => ({ ask_price: 100.25 + i * 0.05, bid_price: 100.2 - i * 0.05, ask_size: size, bid_size: size })) }], candles: async () => [] },
    codeBuy: async () => { bought++; return { pos: {} }; }, leadBuy: L.methods.leadBuy });
  const e = mk(1e5);
  const r = await L.methods.leadScan.call(e, T0);
  assert.ok(r, '적음'); assert.equal(r.px, 100.25, '빗썸 매도호가'); assert.ok(r.stopPct <= 1.2); assert.ok(r.targetPct > r.stopPct);
  assert.equal(L.leadLog().length, 1); assert.equal(bought, 0, '증명 전엔 안 삼');
  assert.equal(await L.methods.leadScan.call(e, T0 + 1000), null, '같은 코인 30분에 한 번');
  mem.clear();
  assert.equal(await L.methods.leadScan.call(mk(10), T0), null, '1~3호가 깊이 < 살 금액 × 5');
  const d = mk(1e5); d.btc15 = () => -0.5;
  assert.equal(await L.methods.leadScan.call(d, T0), null, 'BTC 가 빠지는 중');
  mem.clear();
});

test('⚡ 실전 매수는 codeBuy 공통 길 (×0.5 · 하루 6번 · 보유 1개 · ⚡ 빠른 돌파가 보는 코인은 안 삼)', async () => {
  let got = null;
  const e = { names: {}, st: { day: {}, positions: [] }, scalpAuto: true, fastChk: {}, api: { orderbook: async () => [{ orderbook_units: [{ ask_price: 100.1 }] }] } /* 🔧 v222 주문 직전 호가 다시 */, codeBuy: async (o, now, onBuy) => { got = o; const u = onBuy(); return { pos: {}, u }; }, log() {} };
  const x = { m: 'KRW-A', px: 100, dp: 1e7, stopPct: 0.8, targetPct: 1.4, src: 'u', mv: 1.2, bt: 0.2, gap: 1, sp: 0.05 };
  assert.ok(await L.methods.leadBuy.call(e, x, T0));
  assert.equal(got.via, 'lead'); assert.equal(got.sizeK, 0.5); assert.equal(got.depth, 1e7); assert.equal(e.st.day.lead, 1);
  got = null; e.fastChk['KRW-A'] = T0 - 30e3;
  assert.equal(await L.methods.leadBuy.call(e, x, T0), null); assert.equal(got, null);
  e.fastChk = {}; e.st.day.lead = 6;
  assert.equal(await L.methods.leadBuy.call(e, x, T0), null);
  e.st.day.lead = 0; e.st.positions = [{ via: 'lead', market: 'KRW-Q' }];
  assert.equal(await L.methods.leadBuy.call(e, x, T0), null);
});

test('📋 현황판: v211 줄 4개 (그림자 n/N · 실전) · SW 목록 · 엔진에 붙음', () => {
  mem.clear();
  const lines = V.methods.v211Lines.call({ cfg: { style: 'scalp', mode: 'dry' } }, T0);
  assert.equal(lines.length, 4);
  assert.match(lines[0], /🟢 매매법 17개 📐 코드 매수 길: 실전/);
  assert.match(lines[1], /🎓 .*그림자 0\/20/);
  assert.match(lines[2], /⚡ 선행 신호 .*그림자 0\/40/);
  assert.match(lines[3], /📏 수치 규칙 깎기 증명.*그림자 0\/30/);
  assert.match(read('app/js/v204.js'), /this\.v211Lines\?\.\(now\)/);
  assert.match(read('app/js/v204.js'), /this\.v211Tick\?\.\(now\)/);
  const sw = read('app/sw.js');
  for (const f of ['grad', 'ngproof', 's2code', 'leadlane', 'v211']) assert.ok(sw.includes(`'js/${f}.js'`), f);
  assert.match(read('app/js/engine.js'), /Object\.assign\(Engine\.prototype, v211Methods\)/);
});
