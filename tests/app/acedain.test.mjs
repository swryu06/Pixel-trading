// 📝 👔📝 승우·다인 더 사기 6가지: 항목마다 켜짐/안 켜짐 · 하루 15건 · 꼬리표 · 항목 자동 복귀 · 리스크 팀 그대로 · 서버 → 폰 같은 값
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const AD = await import('../../app/js/acedain.js');
const AMm = await import('../../app/js/acemore.js');
await import('../../app/js/agents.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const DAY = 86400e3, MIN = 60e3;
const T0 = Date.parse('2026-12-20T03:00:00Z');
const cfg = (o = {}) => ({ ...S.DEFAULT_SETTINGS, feePct: 0.04, slippagePct: 0.05, mode: 'dry', ...o });
const reset = () => { mem.clear(); AD._adReset(); AMm._amReset(); };
const pk = (o = {}) => ({ market: 'KRW-AAA', name: '에이', ticker: { price: 1000 }, book: { spreadPct: 0.1 }, sim: { stopPct: 1, targetPct: 1.7 }, ...o });
const okRk = { ok: true, views: { NEUT: { size_multiplier: 1 } }, codes: {} };
const badRk = { ok: false, why: '서진: 손익 비율이 안 맞아요', codes: {} };
const hardRk = { ok: true, views: {}, codes: { CONS: ['btc_drop'] } };
// 코드 계획 매도벽 관망 (동헌 1011원 · 바닥 아래) · 손절 −0.4%
const wallDp = (v = 1011, stop = 996) => ({ ok: true, code: 1, d: { decision: 'HOLD', hold: { side: 'BEAR', v, fl: 1017 } }, plan: { stop_price: stop, target_price: 1017 } });
const holdZ = (o = {}) => ({ verdict: 'HOLD', risk_codes: [], ...o });
const mixDp = (o = {}) => ({ ok: true, mx: 'mid', d: { decision: 'HOLD' }, plan: { stop_price: 990, target_price: 1020 }, ...o });

test('2 관망 이유 종류: 매도벽 · 확신 낮음 · 계획 안 맞음 · 저항 · 코드 하나 · 기다림 · 🛒 푼 관망·둘 이상은 없음 · 안전 위험은 안 풂', () => {
  assert.equal(AD.adHoldType(holdZ(), wallDp()), 'wall');
  assert.equal(AD.adHoldType(holdZ(), mixDp()), 'mix0');
  assert.equal(AD.adHoldType(holdZ(), mixDp({ cdec: 'BUY' })), 'mixd');
  assert.equal(AD.adHoldType(holdZ({ risk_codes: ['resistance'] }), mixDp()), 'res');
  assert.equal(AD.adHoldType(holdZ({ risk_codes: ['sell_pressure'] }), { ok: true, d: { decision: 'HOLD' }, plan: {} }), 'c:sell_pressure');
  assert.equal(AD.adHoldType(holdZ({ wait: 1, risk_codes: ['chasing_top'] }), mixDp()), 'wait');
  assert.equal(AD.adHoldType(holdZ({ mb: 1 }), wallDp()), null, '🛒 매수 늘리기가 이미 넘김');
  assert.equal(AD.adHoldType(holdZ({ risk_codes: ['resistance', 'downtrend'] }), mixDp()), null);
  assert.equal(AD.adHoldType(holdZ(), { ok: true, code: 1, d: { decision: 'HOLD' }, plan: {} }), null, '코드 계획 관망은 매도벽만');
  assert.equal(AD.adHoldType({ verdict: 'BUY' }, wallDp()), null);
  for (const t of ['wait', 'c:btc_drop', 'c:notice', 'c:thin_book', 'c:chasing_top', 'insp', 'zocap']) assert.ok(AD.adHard(t), t);
  for (const t of ['wall', 'res', 'mix0', 'mixd', 'c:sell_pressure']) assert.ok(!AD.adHard(t), t);
});

test('4 🧱↓ 짧은 목표: 벽 − 1틱 · ≥0.6% · 목표/손절 ≥1.5 · 3틱 · 스윙 바닥(1.5배)은 벽이 바닥 아래라 못 맞춤', () => {
  const S1 = AD.adShort(pk(), wallDp(1011, 996), 'wall');
  assert.equal(S1.ok, true, S1.why); assert.equal(S1.plan.target_price, 1010); assert.equal(S1.plan.stop_price, 996); assert.equal(S1.tp, 1); assert.equal(S1.sp, 0.4); assert.equal(S1.ticks, 10);
  assert.equal(AD.adShort(pk(), wallDp(1006, 990), 'wall').ok, false, '목표 0.5% < 0.6%');
  assert.match(AD.adShort(pk(), wallDp(1011, 992), 'wall').why, /목표\/손절/, '1% / 0.8% = 1.25');
  // 스윙: 바닥 = 1.5 × 손절 → 벽이 바닥 아래면 벽 − 1틱 / 손절 < 1.5 (늘 실패)
  for (const sp of [0.8, 1, 2]) { const stop = 1000 * (1 - sp / 100), fl = 1000 * (1 + 1.5 * sp / 100); const v = Math.floor(fl - 1); assert.equal(AD.adShort(pk(), wallDp(v, stop), 'wall').ok, false, `스윙 sp ${sp}`); }
  const t = AD.adShort(pk({ ticker: { price: 100 } }), { plan: { stop_price: 99.6 }, d: { hold: { v: 100.4 } } }, 'wall');
  assert.equal(t.ok, false, '틱이 큰 코인 (1원 틱 · 3틱 안 됨)');
});

test('1·2·4 다인 관망 → 리스크 위원회·승우: 짧은 목표 ×0.7 · 리스크 팀 막으면 👔7번으로 · 보유·재회의·한도 · 확신 낮음 ×0.3 · 안전 위험은 안 감', () => {
  reset(); const c = cfg();
  const base = { pick: pk(), cfg: c, now: T0, risk: () => okRk };
  const r4 = AD.adDain({ ...base, z: holdZ(), dp: wallDp() });
  assert.equal(r4.g, '4'); assert.equal(r4.k, 0.7); assert.equal(r4.plan.target_price, 1010); assert.match(r4.warn, /리스크 위원회·승우/);
  assert.equal(AD.adDain({ ...base, z: holdZ(), dp: wallDp(), risk: () => badRk }), null, '서진 손익 비율 반대 → 예전 그대로 (7번)');
  assert.equal(AD.adDain({ ...base, z: holdZ(), dp: wallDp(), risk: () => hardRk }), null, 'BTC 급락');
  assert.equal(AD.adDain({ ...base, z: holdZ(), dp: wallDp(), held: true }), null);
  assert.equal(AD.adDain({ ...base, z: holdZ(), dp: wallDp(), rmSoon: true }), null);
  assert.equal(AD.adDain({ ...base, z: holdZ(), dp: wallDp(), capOk: false }), null, '승우 한도면 기록만');
  assert.ok(AD.adRows().some(r => r.g === '4'), '한도 → 연습 줄');
  assert.ok(AD.adRows().some(r => r.g === '2' && r.ty === 'wall'), '2번 채점 줄 (관망마다)');
  const r1 = AD.adDain({ ...base, z: holdZ(), dp: mixDp(), pick: pk({ market: 'KRW-BBB' }) });
  assert.equal(r1.g, '1'); assert.equal(r1.k, 0.3); assert.equal(r1.plan, undefined);
  assert.equal(AD.adDain({ ...base, z: holdZ(), dp: mixDp({ cdec: 'BUY' }), pick: pk({ market: 'KRW-CCC' }) }).g, '1', '계획 안 맞음도 1번');
  assert.equal(AD.adDain({ ...base, z: holdZ({ risk_codes: ['btc_drop'] }), dp: mixDp(), pick: pk({ market: 'KRW-DDD' }) }), null, '안전 위험 코드');
  assert.equal(AD.adDain({ ...base, z: holdZ({ mb: 1 }), dp: mixDp() }), null, '🛒 mbZen 이 넘긴 관망은 안 겹침');
  assert.equal(AD.adDain({ ...base, z: holdZ(), dp: mixDp(), cfg: cfg({ aceMore: 'off' }) }), null, '⚙ 끔');
  reset();
  assert.equal(AD.adDain({ ...base, z: holdZ(), dp: mixDp(), cfg: cfg({ aceMore: 'shadow' }) }), null, '⚙ 연습: 기록만');
  assert.ok(AD.adRows().some(r => r.g === '1'));
});

const gradedRows = (g, ty, n, v, coins = 10, days = 5) => Array.from({ length: n }, (_, i) => ({ g, m: `KRW-C${i % coins}`, at: T0 - DAY * days + i * Math.floor(DAY * days / n), px: 1000, rt: 0.18, k: 0.5, ...(ty ? { ty } : {}), gr: [v + (i % 3) * 0.05, v + (i % 4) * 0.07, 1] }));
test('2 📊 증명된 관망 종류만 ×0.5 · n ≥ 30 · 3일 · 코인 8 · t > 1.5 · 안전 위험 종류는 증명돼도 안 풂', () => {
  reset(); const c = cfg();
  S.save('aceDainBook', { v: 1, rows: gradedRows('2', 'res', 36, 0.3) }); AD._adReset();
  assert.equal(AD.adLive2('res', c, T0), true);
  assert.equal(AD.adLive2('mix0', c, T0), false, '기록 없음');
  const p = pk({ cf: { ru: [[1002, 2]] } }); // 저항 +0.2% → 짧은 목표 안 됨 → 2번
  const r = AD.adDain({ z: holdZ({ risk_codes: ['resistance'] }), dp: mixDp(), pick: p, cfg: c, now: T0, risk: () => okRk });
  assert.equal(r.g, '2'); assert.equal(r.k, 0.5);
  S.save('aceDainBook', { v: 1, rows: gradedRows('2', 'c:btc_drop', 40, 0.4) }); AD._adReset();
  assert.equal(AD.adLive2('c:btc_drop', c, T0), false, 'BTC 급락은 절대 안 풂');
  S.save('aceDainBook', { v: 1, rows: gradedRows('2', 'res', 36, 0.3, 4) }); AD._adReset();
  assert.equal(AD.adLive2('res', c, T0), false, '코인 4개뿐');
  S.save('aceDainBook', { v: 1, rows: gradedRows('2', 'res', 20, 0.3) }); AD._adReset();
  assert.equal(AD.adLive2('res', c, T0), false, 'n 20');
  S.save('aceDainBook', { v: 1, rows: gradedRows('2', 'res', 36, -0.3) }); AD._adReset();
  assert.equal(AD.adLive2('res', c, T0), false, '손해');
});

test('3 🛣 고속도로: 6/6 산다 · 기준 + 1 · 안전 위험 없음 (5/6 안 됨 · rk 없으면 안 됨) · 쉬면 끔', () => {
  reset(); const c = cfg();
  const rk = { buy: 60, sc: 1, rsi: 50, r15: 0.2, pos: 50, r5: 0.1, spread: 0.05, imb: 0.1, btc: 0 };
  const cn = d => ({ dirs: d });
  const o = { cfg: c, cn: cn([1, 1, 1, 1, 1, 1]), total: 4, need: 3, rk, now: T0 };
  assert.equal(AD.adFast(o), true);
  assert.equal(AD.adFast({ ...o, cn: cn([1, 1, 1, 1, 1, -1]) }), false, '5/6 = 0.833 < 6/7');
  assert.equal(AD.adFast({ ...o, cn: cn([1, 1, 1, 1, 1, 0]) }), false, '산다 5명');
  assert.equal(AD.adFast({ ...o, total: 3.9 }), false, '기준 + 1 아래');
  assert.equal(AD.adFast({ ...o, rk: { ...rk, btc: -3 } }), false, 'BTC 급락');
  assert.equal(AD.adFast({ ...o, rk: { ...rk, spread: 5 } }), false, '호가 얇음');
  assert.equal(AD.adFast({ ...o, rk: null }), false);
  assert.equal(AD.adFast({ ...o, hv: '상폐' }), false);
  assert.equal(AD.adFast({ ...o, cfg: cfg({ aceMore: 'off' }) }), false);
  AD.adState().it['3'] = { rest: { until: T0 + DAY } };
  assert.equal(AD.adFast(o), false, '3일 연습 중이면 길 닫힘');
});

test('6 🔧 유진 신호 가점: 연습 줄 → 증명 뒤 +0.3 · 유진 보유면 없음 · 10분 넘은 신호·되짚기·호가 단위 막힘은 안 셈', () => {
  reset(); const c = cfg();
  const eng = { __tk: { sims: [{ m: 'KRW-AAA', a: T0 - 3 * MIN, k: 0 }, { m: 'KRW-OLD', a: T0 - 11 * MIN, k: 0 }, { m: 'KRW-SEED', a: T0 - MIN, k: 0, o: 1 }, { m: 'KRW-TICK', a: T0 - MIN, k: 1 }] }, st: { positions: [] } };
  AD.adSetEng(eng);
  assert.equal(AD.adSig('KRW-AAA', T0), true); assert.equal(AD.adSig('KRW-OLD', T0), false); assert.equal(AD.adSig('KRW-SEED', T0), false); assert.equal(AD.adSig('KRW-TICK', T0), false);
  const bd = () => [{ market: 'KRW-AAA', total: 2.8, price: 1000 }, { market: 'KRW-OLD', total: 2.8 }, { market: 'KRW-ZZZ', total: 2.5 }];
  let b = bd(); let got = AD.adXc(b, { cfg: c, need: 3, now: T0, pick: () => pk() });
  assert.equal(got.length, 0, '증명 전 → 연습'); assert.equal(b[0].total, 2.8); assert.equal(b[0].xcS, 1);
  assert.equal(AD.adRows().filter(r => r.g === '6').length, 1);
  S.save('aceDainBook', { v: 1, rows: gradedRows('6', null, 24, 0.25) }); AD._adReset(); AD.adSetEng(eng);
  b = bd(); got = AD.adXc(b, { cfg: c, need: 3, now: T0 });
  assert.equal(got.length, 1); assert.equal(b[0].total, 3.1); assert.equal(b[0].xcT, 2.8); assert.equal(b[0].xcA, 1);
  b = bd(); assert.equal(AD.adXc(b, { cfg: c, need: 3, now: T0, brake: true }).length, 0, '🛑 브레이크');
  b = bd(); assert.equal(AD.adXc(b, { cfg: c, need: 3, now: T0, skip: () => true }).length, 0, '🎯·🏆·🌫 한 길');
  b = bd(); b[0].cbA = 1; assert.equal(AD.adXc(b, { cfg: c, need: 3, now: T0 }).length, 0, '🤝 가점과 안 겹침');
  eng.st.positions = [{ market: 'KRW-AAA', tk: {}, via: 'tk:box', mode: 'dry' }];
  b = bd(); assert.equal(AD.adXc(b, { cfg: c, need: 3, now: T0 }).length, 0, '유진이 이미 보유');
});

test('5 ⏳ 대기 작전 살리기: 안 온 작전 증명 전엔 그대로 · 증명 뒤 승우 타이밍 관망 → 절반 지금 · 작전도 ×0.5', () => {
  reset(); const c = cfg();
  const a = () => ({ decision: 'HOLD', risk_codes: ['chasing_top'], confidence: 50 });
  const w = () => ({ market: 'KRW-AAA', entry: 990, kind: 'dip', scalp: true });
  assert.equal(AD.adWait5({ cfg: c, a: a(), w: w(), now: T0 }), null, '증명 전');
  const L = Array.from({ length: 24 }, (_, i) => ({ id: `w${i}`, m: `KRW-C${i % 9}`, at: T0 - 4 * DAY + i * 3 * 3600e3, out: 'exp', now: 0.3 + (i % 3) * 0.05 }));
  S.save('waitLog', [...L, { id: 'f', m: 'KRW-X', at: T0 - DAY, out: 'fill' }, { id: 'n', m: 'KRW-Y', at: T0 - DAY, out: 'exp', ns: 1, now: -5 }]);
  const W = AD.adWpStat(); assert.equal(W.n, 24); assert.equal(W.came, 1); assert.equal(W.exp, 25);
  assert.deepEqual(AD.adWait5({ cfg: c, a: a(), w: w(), now: T0 }), { g: '5', k: 0.5 });
  assert.equal(AD.adWait5({ cfg: c, a: { ...a(), risk_codes: ['chasing_top', 'downtrend'] }, w: w(), now: T0 }), null, '다른 위험이 섞이면 안 함');
  assert.equal(AD.adWait5({ cfg: c, a: a(), w: { ...w(), approved: true }, now: T0 }), null);
  assert.equal(AD.adWait5({ cfg: c, a: a(), w: w(), now: T0, sc: false }), null, '스윙');
  const ww = AD.adHalfWait(w()); assert.equal(ww.sizeX, 0.5); assert.equal(ww.ad5, 1);
  assert.equal(AD.adHalfWait({ sizeX: 0.8 }).sizeX, 0.4, '원래 크기 배수에 곱함');
  // 엔진: 도착 매수는 sizeX 를 곱함 (작전 → res.sizeX) · 바로 산 절반 + 작전 절반 ≤ 원래
  const E = read('app/js/engine.js'); assert.match(E, /if \(res\.sizeX\) \{ mult \*= res\.sizeX;/); assert.match(E, /\.\.\.\(w\.sizeX \? \{ sizeX: w\.sizeX \} : \{\}\)/);
});

test('꼬리표: ad · adF · adX · 👔 am 과 겹치면 크기 하나(작은 값)·am 지움 · 관망·기준 아래면 없음', () => {
  const a = { decision: 'BUY' };
  assert.deepEqual(AD.adTag({}, { a, z: { ad: '1' } }), { ad: '1', adK: 0.3, ai: { ad: '1' } });
  const t = AD.adTag({ am: '1', amK: 0.5, ai: { am: '1', x: 1 } }, { a, z: { ad: '4' } });
  assert.equal(t.ad, '4'); assert.equal(t.adK, 0.5); assert.equal(t.am, undefined); assert.ok('am' in t); assert.deepEqual(t.ai, { ad: '4', x: 1 });
  assert.equal(AD.adTag({ am: '2', amK: 0.25, ai: { am: '2' } }, { a, z: { ad: '1' } }).adK, 0.25);
  assert.deepEqual(AD.adTag({}, { a: { decision: 'HOLD' }, z: { ad: '1' } }), {});
  assert.deepEqual(AD.adTag({}, { a, z: { ad: '1' }, bh: '기준 아래' }), {});
  assert.deepEqual(AD.adTag({}, { a, z: {}, adHw: true, xc: true, out: { ai: { s: 1 } } }), { adF: 1, adX: 1, ai: { s: 1, adF: 1, adX: 1 } });
  assert.deepEqual(AD.adTag({}, { a: { decision: 'BUY', adW: 1 }, z: {} }), { ad: '5', adK: 0.5, ai: { ad: '5' } });
  // 🔧 검토: 다인 자리 4번(×0.7)으로 넘긴 뒤 승우 자리 5번(작전 ×0.5)이면 지금 ×0.5 (합쳐 원래 크기 안 넘음) · 1번이면 ×0.3
  assert.deepEqual(AD.adTag({}, { a: { decision: 'BUY', adW: 1 }, z: { ad: '4' } }), { ad: '5', adK: 0.5, ai: { ad: '5' } });
  assert.equal(AD.adTag({}, { a: { decision: 'BUY', adW: 1 }, z: { ad: '1' } }).adK, 0.3);
});

test('엔진: 크기 ×k · 연습·한도면 안 삼(기록만) · 하루 15건 (3번은 셈만) · 늦은 신호 대기 안 바꿈', async () => {
  reset();
  class E { constructor() { this.cfg = cfg(); this.n = 0; this.ui = { say() {} }; } s2SizeX() { return { m: 0.8, why: 'x' } } async propose() { this.n++; return 'buy'; } lateCheck(r, now, o) { return o || null; } v175Tick() { return 1; } }
  AD.adInstall(E); AD.adInstall(E);
  const e = new E();
  assert.deepEqual(e.s2SizeX({ ad: '1', adK: 0.3 }), { m: 0.24, why: 'x · 📝 🤷 다인 확신 낮음 → 승우 ×0.3' });
  assert.deepEqual(e.s2SizeX({ ad: '3', adK: 0.3 }), { m: 0.8, why: 'x' });
  assert.equal(e.lateCheck({ ad: '4' }, 1).noWait, true);
  assert.equal(e.lateCheck({}, 1, null), null);
  const res = g => ({ market: 'KRW-AAA', ad: g, pick: pk(), plan: { stop_price: 990, target_price: 1020 } });
  for (let i = 0; i < 15; i++) assert.equal(await e.propose(res('4')), 'buy');
  assert.equal(AD.adToday(), 15);
  assert.equal(await e.propose(res('1')), 'conf', '하루 한도'); assert.equal(e.n, 15);
  assert.equal(await e.propose({ market: 'KRW-F', adF: 1 }), 'buy', '3번은 한도에 안 막힘');
  assert.equal(AD.adToday(), 15, '3번은 셈만'); assert.equal(AD.adState().d[Object.keys(AD.adState().d)[0]].k['3'], 1);
  e.cfg = cfg({ aceMore: 'off' }); assert.equal(await e.propose(res('1')), 'conf', '⚙ 끔이면 예전엔 안 샀을 후보');
  assert.equal(await e.propose({ market: 'KRW-Q' }), 'buy', '꼬리표 없는 건 그대로');
});

test('↩ 자동 복귀: 항목 최근 15건 평균 < 0 · t < −1 → 그 항목만 3일 연습 → 끝나면 다시 실전 (그 뒤 거래만)', () => {
  reset(); const c = cfg();
  const tr = (g, v, i, k = 'ad') => ({ market: 'KRW-A', mode: 'dry', pct: v, at: new Date(T0 - DAY + i * MIN).toISOString(), ai: k === 'ad' ? { ad: g } : { [k]: 1 } });
  const T = Array.from({ length: 15 }, (_, i) => tr('1', -0.5 - (i % 3) * 0.1, i));
  const says = AD.adStep(c, T, T0);
  assert.equal(says.length, 1); assert.match(says[0], /1번/);
  assert.equal(AD.adGate(c, '1', T0), 'shadow'); assert.equal(AD.adGate(c, '4', T0), 'live');
  const F = Array.from({ length: 15 }, (_, i) => tr('3', -0.4 - (i % 2) * 0.2, i, 'adF'));
  AD.adStep(c, F, T0); assert.equal(AD.adGate(c, '3', T0), 'shadow', '고속도로도 되돌림');
  const back = AD.adStep(c, T, T0 + 3 * DAY + MIN);
  assert.ok(back.some(s => /연습 끝/.test(s))); assert.equal(AD.adGate(c, '1', T0 + 3 * DAY + MIN), 'live', '예전 거래로 다시 쉬지 않음');
  assert.equal(AD.adGate(cfg({ aceMore: 'shadow' }), '4', T0), 'shadow'); assert.equal(AD.adGate(cfg({ aceMore: 'off' }), '4', T0), 'off');
});

test('채점: 60분 5분봉으로 비용 빼고 (mbOutcome) · 16시간 넘으면 버림', async () => {
  reset(); const c = cfg();
  AD.adAddRow(AD.adRowOf('1', pk(), { stop_price: 990, target_price: 1017 }, c, T0, { ty: 'mix0' }), T0);
  assert.equal(AD.adAddRow(AD.adRowOf('1', pk(), null, c, T0 + 10 * MIN, { ty: 'mix0' }), T0), false, '60분 안 같은 코인·종류');
  const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  const api = { candles: async () => Array.from({ length: 14 }, (_, i) => ({ candle_date_time_kst: kst(T0 + i * 5 * MIN), opening_price: 1000 + i, high_price: 1003 + i, low_price: 999 + i, trade_price: 1002 + i })) };
  assert.equal(await AD.adGrade(api, T0 + 70 * MIN), 1);
  assert.equal(AD.adRows()[0].gr.length, 3);
});

test('☁️ 서버 → 폰 같은 값 · 카드 칸 제목 · 한도 크기', () => {
  reset(); const c = cfg();
  S.save('aceDainBook', { v: 1, rows: [...gradedRows('2', 'res', 5, 0.2), ...gradedRows('2', 'c:btc_drop', 3, 0.1)] }); AD._adReset();
  AD.adTake(['4'], 'KRW-A', Date.now());
  const s = AD.adSum(c, Date.now(), { trades: [] });
  const v = AD.adIn(JSON.parse(JSON.stringify(AD.adSlim(c, Date.now(), { trades: [], force: true }))));
  assert.deepEqual(v, AD.adIn(s));
  assert.equal(v.r.length, 6); assert.equal(v.r.find(x => x[0] === '4')[1], 1); assert.equal(v.r.find(x => x[0] === '2')[6], 'p', '증명 전');
  assert.equal(v.ty.find(x => x[0] === 'c:btc_drop')[6], 2, '안 풂 표시');
  assert.ok(JSON.stringify(s).length <= AD.AD.slimMax);
  const h = AD.adCard(v); assert.match(h, /<h3>📝 다인·승우 더 사기<\/h3>/); assert.match(h, /대기 작전/); assert.match(h, /관망 종류별/);
  assert.match(AD.adCard(null, true), /서버 값 기다리는 중/);
  assert.equal(AD.adIn(null), null); assert.equal(AD.adIn({ r: [['9', 1]] }).r.length, 0);
  assert.match(AD.adLine(AD.adIn({ ...s, md: 'off' })), /끔/);
});

test('연결: 회의 고리 · 리스크 팀 그대로 · 설치 · 서버 → 폰 · 카드 · SW · README · 고정 파일', () => {
  const A = read('app/js/agents.js');
  assert.match(A, /from '\.\/acedain\.js'/);
  const iFlip = A.indexOf('adDain({ z, dp, pick'), iZen = A.indexOf("if (z.verdict !== 'BUY') {"), iRisk = A.indexOf('await riskTeamRun('), iRej = A.indexOf("hk && (hk.verdict === 'reject' || hk.floor)"), iAce = A.indexOf('const a = skip ?');
  assert.ok(iFlip > 0 && iFlip < iZen && iZen < iRisk && iRisk < iRej && iRej < iAce, '다인 관망 뒤집기 → 리스크 위원회(기각·코드 바닥) → 승우');
  assert.match(A, /if \(adHw\) \{[^\n]*return dainPlanCode\(z0\); \}\n\s+if \(ctx\.cfg\.dainAi === true\)/, '3번: 하이쿠·AI 계획보다 먼저 코드');
  assert.match(A, /capOk: \(\(\) => \{ try \{ const cc = ctx\.cfg, c = capRead/, '승우 한도를 먼저 봄 (zocap 이 먹지 않게)');
  assert.match(A, /\.\.\.amPart [^\n]*\.\.\.adPart, /);
  assert.match(A, /adXc\(board, \{ cfg: ctx\.cfg, needB, brake: bAdd > 0/);
  assert.match(A, /cdec: c\.d\?\.decision/);
  assert.match(read('app/js/simpass.js'), /import\('\.\/acedain\.js'\)\.then\(m => m\.adInstall\(Engine\)\)/);
  assert.match(read('app/js/srvhost.js'), /ad: \(\(\) => \{ try \{ return adSlim\(cfg, now/);
  assert.match(read('app/js/viewer.js'), /st\.ad = adIn\(M\.ad\) \|\| undefined;/);
  assert.match(read('app/js/main.js'), /amCard\(amNow\(\), S\.srvView\(\)\) \+ adCard\(adNow\(\), S\.srvView\(\)\)/);
  assert.match(read('app/sw.js'), /'js\/acedain\.js'/);
  assert.match(read('app/js/morebuy.js'), /!t\.ai\?\.am && !t\.ai\?\.ad && !t\.ai\?\.adX/, '🛒 증명에서 뺌');
  const Rd = read('app/README.md'); assert.ok(Rd.indexOf('\n## v228.126 👔📝 승우·다인 더 사기 6가지') > 0 && Rd.indexOf('\n## v228.126 👔📝 승우·다인 더 사기 6가지') <= Rd.indexOf('\n## v228.125'), 'README 위쪽 절 (v228.127 ⏳ 절 바로 아래)');
  assert.ok(!/claude-|budget_tokens|sonnet|haiku-|opus/i.test(read('app/js/acedain.js')));
  assert.match(read('app/js/engine.js').trimEnd(), /installSp\(Engine\);$/);
});
