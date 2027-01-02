// 🔍 코드 검사팀: 숫자 주인 하나 · 못 보는 것(점수판 합계·문턱·분위기·뉴스·교훈) · 판정표 · 무게(말함 − 안 말함 · 음수 없음) ·
//  t 기준값 · 거부권 증명(묶음·날짜·t·앞뒤 절반·안 자른 값·2번 연속·버전) · 되돌리기 · 실전 거부(안 사기 · 🪝 대기 · 사기 · 끔/그림자) ·
//  회의·매매로 안 던짐 · 카드·📸 줄
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const N = await import('../../app/js/numbers.js');
const I = await import('../../app/js/inspect.js');
const E = await import('../../app/js/entry.js');
const { kitRows } = await import('../../app/js/kit.js');
const read = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');

const DAY = 86400e3, T0 = Date.parse('2026-12-01T03:00:00Z'); // 한국 12:00
const iso = ms => new Date(ms).toISOString();
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const reset = () => { mem.clear(); N.numStatsReset(); };
const R = (id, metric, op, thr, side, contrast, t, and) => ({ id, metric, op, thr, side, contrast, t, n: 40, mean: 0, ...(and ? { and } : {}) });
// 손으로 만든 🧮 고정 규칙 (검사관마다 하나 이상)
const RULES = [
  R('r15_hi', 'r15', '>=', 1, 'con', -0.6, -3.5),          // 🏔 이미 오름 · 세기 1
  R('sc_TARO_hi', 'sc_TARO', '>=', 1, 'con', -0.5, -3),     // 🏔 직원 점수 (이미 오름 아님) · 세기 1
  R('buy_hi', 'buy', '>=', 60, 'pro', 0.4, 2.4),             // 🚀 · 세기 0.64
  R('valX_lo', 'valX', '<=', 0.8, 'con', -0.3, -2.1),        // 🎭 · 세기 0.42
  R('rr_hi', 'rr', '>=', 1.5, 'pro', 0.5, 3),                // 💰 · 세기 1
  R('calm_buyHi', 'vwap', '<=', 0.2, 'pro', 0.3, 2.4, { metric: 'buy', op: '>=', thr: 60 }), // 💰 조합
];
const CAL = { pv: 1, at: T0, nAbove: 200, rules: RULES };
const tbl = o => ({ ...Object.fromEntries(N.CATALOG.map(d => [d.key, null])), ...o });

(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('🔍 숫자 주인: 쪽(사기·안 사기)마다 (숫자, 이상·이하)와 조합의 주인은 정확히 한 검사관 · 자기 숫자만 봄', () => {
  assert.equal(I.INSPECTORS.length, 4);
  assert.deepEqual(I.INSPECTORS.map(x => [x.id, x.side]), [['go', 'pro'], ['room', 'pro'], ['top', 'con'], ['fake', 'con']]);
  for (const side of ['pro', 'con']) {
    for (const d of N.CATALOG) for (const op of ['>=', '<=']) {
      const own = I.INSPECTORS.filter(x => x.side === side && (op === '>=' ? x.hi : x.lo).includes(d.key));
      assert.equal(own.length, 1, `${side} ${d.key} ${op}: ${own.map(x => x.id)}`);
      assert.equal(I.ownerOf({ id: 'x', metric: d.key, op, thr: 0, side }), own[0].id);
    }
    for (const c of N.COMBOS) {
      const own = I.INSPECTORS.filter(x => x.side === side && x.combos.includes(c.id));
      assert.equal(own.length, 1, `${side} ${c.id}`);
      assert.equal(I.ownerOf({ ...c, side }), own[0].id);
    }
  }
  assert.equal(I.ownerOf({ id: 'r15_hi', metric: 'r15', op: '>=', side: 'flat' }), null);
  assert.equal(I.ownerOf(null), null);
  // 직원 점수도 검사관 숫자 (👥 직원 분석을 같이 봄)
  for (const k of N.STAFF) assert.ok(I.INSPECTORS.some(x => x.keys.includes(`sc_${k}`)), k);
  for (const x of I.INSPECTORS) for (const k of x.keys) assert.ok(N.CAT[k], `${x.id} ${k}`);
});

test('🔍 못 보는 것: 표에 끼워 넣은 점수판 합계·문턱·분위기·뉴스·교훈은 검사관 눈에 안 들어감 · 남의 숫자 규칙은 검산에서 offlist', () => {
  const t = { ...tbl({ r15: 2, buy: 70, valX: 0.5 }), total: 99999, need: 88888, regime: 'SENTINEL_REGIME', news: 'SENTINEL_NEWS', lessons: ['SENTINEL_LESSON'] };
  const r = I.inspect(t, CAL);
  for (const b of r.by) {
    const own = JSON.stringify(b.own);
    assert.doesNotMatch(own, /SENTINEL|99999|88888/, b.id);
    for (const k of Object.keys(b.own)) assert.ok(I.INSP_BY[b.id].keys.includes(k), `${b.id} ${k}`);
  }
  const top = I.INSPECTORS.find(x => x.id === 'top');
  assert.equal(N.verifyClaim(RULES[2], I.ownTable(top, t)).ok, 'offlist', '🏔 은 체결 매수(buy) 칸이 없음');
  // 같은 숫자 · 다른 합계/문턱/분위기 → 같은 판정
  const r2 = I.inspect({ ...t, total: -5, need: 0.1, regime: 'risk_off', news: '악재' }, CAL);
  assert.deepEqual({ v: r2.v, P: r2.P, C: r2.C, f: r2.f, i: r2.i }, { v: r.v, P: r.P, C: r.C, f: r.f, i: r.i });
});

test('🔍 판정표: C − P ≥ 0.25 면 안 사기 · 🏔 이미 오름이 이끌면 🪝 대기 · 아니면 사기 · 규칙 없으면 조용(null)', () => {
  assert.equal(I.inspect(tbl({}), null), null, '🧮 규칙 전: 조용');
  assert.equal(I.ruleStr({ contrast: 0.25, t: 1.5 }), 0.25); assert.equal(I.ruleStr({ contrast: -1, t: -6 }), 1); assert.equal(I.ruleStr({}), 0);
  const v = (o, W) => { const r = I.inspect(tbl(o), CAL, W); return [r.v, r.P, r.C]; };
  assert.deepEqual(v({}), ['B', 0, 0], '아무도 말 안 함 → 사기 (회의실 그대로)');
  assert.deepEqual(v({ r15: 2 }), ['W', 0, 1], '🏔 15분 이미 오름 → 🪝 대기');
  assert.deepEqual(v({ sc_TARO: 1.5 }), ['N', 0, 1], '🏔 이 직원 점수로만 말함 → 안 사기 (이미 오름 규칙 아님)');
  assert.deepEqual(v({ valX: 0.5 }), ['N', 0, 0.42], '🎭 거래대금 없음 → 안 사기');
  assert.deepEqual(v({ r15: 2, rr: 2 }), ['B', 1, 1], '💰 남는 몫이 맞서면 사기');
  assert.deepEqual(v({ r15: 2, buy: 70 }), ['W', 0.64, 1], 'C − P = 0.36');
  assert.deepEqual(v({ r15: 2, buy: 70 }, { top: 0.8 }), ['B', 0.64, 0.8], '무게 0.8 → 차이 0.16 < 0.25');
  assert.deepEqual(v({ r15: 2, valX: 0.5 }, { top: 0.3 }), ['N', 0, 0.72], '🎭 가 더 세면 안 사기 (🪝 아님)');
  assert.deepEqual(v({ r15: 2, sc_TARO: 1.5 }), ['W', 0, 1.5], '🏔 두 규칙: 1 + ½ · 이끈 규칙은 이미 오름');
  assert.deepEqual(v({ r15: 2 }, { top: 0 }), ['B', 0, 0], '무게 0 → 말해도 0');
  assert.deepEqual(v({ r15: 2 }, { top: 9 }), ['W', 0, 2], '무게 한도 2');
  assert.deepEqual(v({ vwap: 0.1, buy: 65 }), ['B', 1.12, 0], '🚀 체결 0.64 + 💰 조합 0.48');
  const r = I.inspect(tbl({ r15: 2, buy: 70, valX: 0.5 }), CAL);
  assert.deepEqual(r.f, ['r15_hi', 'buy_hi', 'valX_lo'], '센 것부터');
  assert.equal(r.i, 'gtk');
  const x = I.inspRow(tbl({ r15: 2 }), CAL, { pv: 3, calPv: 1, w: {} });
  assert.deepEqual(x.ip, { v: 'W', P: 0, C: 1, pv: 3, f: ['r15_hi'], i: 't' });
  assert.equal(I.inspRow(tbl({ r15: 2 }), CAL, { pv: 3, calPv: 2 }), null, '🧮 규칙 버전이 다르면 기록 안 함');
  assert.match(I.claimKo(x.r), /지금 2%/);
});

// 문턱 위 TEAM 줄 (한 줄 = 한 묶음: 코인마다 다름)
let seq = 0;
const row = (t, xr, ip, o = {}) => ({ src: 'TEAM', at: iso(t), market: `KRW-M${seq++}`, total: 2, need: 1, xr, ip: { pv: 1, v: 'B', P: 0, C: 0, ...ip }, ...o });

test('🔍 무게: 말했을 때 − 안 말했을 때 (날짜 칸 · 줄임) · 우연이면 1 · 다 지는 날이라도 안 움직임 · 0~2 (음수 없음)', () => {
  // 우연: 날마다 말한 줄·안 말한 줄의 결과가 똑같이 섞임
  const placebo = many(10, d => [row(T0 + d * DAY, 1, { i: 'gtk' }), row(T0 + d * DAY + 2 * 3600e3, -1, { i: 'gtk' }), row(T0 + d * DAY + 4 * 3600e3, 1, {}), row(T0 + d * DAY + 6 * 3600e3, -1, {})]).flat();
  const W = I.inspWeights(placebo);
  for (const x of I.INSPECTORS) assert.equal(W[x.id].w, 1, x.id);
  assert.equal(W.go.rate, 50); assert.equal(W.go.B, 10); assert.equal(W.room.nF, 0);
  // 다 지는 날: 말했든 안 했든 −1.5 → 무게 그대로
  const lose = many(10, d => [row(T0 + d * DAY, -1.5, { i: 'gt' }), row(T0 + d * DAY + 3600e3 * 2, -1.5, {})]).flat();
  for (const [k, w] of Object.entries(I.wOnly(I.inspWeights(lose)))) assert.equal(w, 1, k);
  // 🏔 이 손해를 잘 집음 (말함 −1 · 안 말함 +0.5) → 1.5 × 10/18 = 0.833 → 1 + 2.08 → 한도 2
  const good = many(10, d => [row(T0 + d * DAY, -1, { i: 't' }), row(T0 + d * DAY + 7200e3, 0.5, {})]).flat();
  const G = I.inspWeights(good);
  assert.equal(G.top.m, 1.5); assert.equal(G.top.mt, 0.833); assert.equal(G.top.w, 2);
  // 거꾸로: 말한 게 오히려 이득 → 0 (음수 아님)
  const bad = many(10, d => [row(T0 + d * DAY, 1, { i: 't' }), row(T0 + d * DAY + 7200e3, -0.5, {})]).flat();
  assert.equal(I.inspWeights(bad).top.w, 0);
  // 사기 쪽은 부호 반대: 🚀 이 말한 게 이득이면 무게 +
  const goGood = many(10, d => [row(T0 + d * DAY, 0.6, { i: 'g' }), row(T0 + d * DAY + 7200e3, 0.2, {})]).flat();
  assert.equal(I.inspWeights(goGood).go.w, 1.56, '0.4 × 10/18 / 0.4 = 0.556');
  // 날짜 2칸이면 안 움직임 · 문턱 아래·채점 전·검사팀 기록 없는 줄은 안 셈
  assert.equal(I.inspWeights(good.slice(0, 4)).top.w, 1);
  const junk = [row(T0, -2, { i: 't' }, { total: 0.5 }), row(T0, null, { i: 't' }), { src: 'TEAM', at: iso(T0), market: 'KRW-X', total: 2, need: 1, xr: -2 }, row(T0, -2, { i: 't' }, { expired: true })];
  assert.equal(I.ipRows(junk).length, 0);
  for (const L of [placebo, lose, good, bad, goGood]) for (const w of Object.values(I.wOnly(I.inspWeights(L)))) assert.ok(w >= 0 && w <= 2);
});

test('🔍 t 기준값 (한쪽 p 0.01): 자유도 9 → 2.821 · 19 → 2.539 · 1 → 31.821', () => {
  assert.equal(I.tCrit(0.01, 9), 2.821); assert.equal(I.tCrit(0.01, 19), 2.539); assert.equal(I.tCrit(0.01, 1), 31.821); assert.equal(I.tCrit(0.05, 4), 2.132);
  assert.ok(Math.abs(I.tTail(2.821, 9) - 0.01) < 2e-5); assert.ok(Math.abs(I.tTail(0, 5) - 0.5) < 1e-9); assert.ok(Math.abs(I.tTail(-2.821, 9) - 0.99) < 2e-5); assert.equal(I.tTail(NaN, 5), 0.5);
  assert.equal(I.tCrit(0.01, 0), null);
});

// 회의실 매수(a:1) 묶음: 검사팀 안 사기(거부) · 사기(통과) · 날마다 하나씩 (d일째 · 통과는 2시간 뒤 · 같은 한국 날짜)
const veto = (d, xr, o = {}, ip = {}) => row(T0 + d * DAY, xr, { v: 'N', a: 1, ...ip }, o);
const pass = (d, xr, o = {}, ip = {}) => row(T0 + d * DAY + 2 * 3600e3, xr, { v: 'B', a: 1, ...ip }, o);
const vetoes = (n, f = i => -1 - 0.1 * (i % 3)) => many(n, i => veto(i, f(i)));
// 날마다 거부 1 + 통과 1: 기본은 막은 것이 손해 · 통과시킨 것은 조금 이득 (실력 있음)
const pairs = (n, fv = i => -1 - 0.1 * (i % 3), fp = i => 0.2 + 0.05 * (i % 2)) => many(n, i => [veto(i, fv(i)), pass(i, fp(i))]).flat();
test('🔍 증명 = 회의실이 살 후보 안에서 막은 것 vs 통과시킨 것: 묶음 20↑ · 비교한 날 10↑ · 실력 t ≥ 기준 · 앞뒤 절반 + · 안 자른 값 + · 막은 것 평균 손해', () => {
  const ok = I.proofStats(I.roomRows(pairs(20), 1));
  assert.equal(ok.n, 20); assert.equal(ok.nP, 20); assert.equal(ok.B, 20); assert.equal(ok.ok, true, JSON.stringify(ok)); assert.ok(ok.t >= ok.crit); assert.equal(ok.crit, 2.539);
  assert.ok(Math.abs(ok.day - (ok.mean - ok.pass)) < 0.002, '실력 = 막은 것 아낀 몫 − 통과시킨 것');
  assert.equal(ok.krw, Math.round(ok.mean * 459)); assert.equal(I.proofStats(I.roomRows(pairs(20), 1), 1000).krw, Math.round(ok.mean * 1000));
  assert.equal(I.proofStats(I.roomRows(pairs(19), 1)).ok, false, '묶음 19');
  // 회의실 매수가 다 지는 날: 막은 것도 통과시킨 것도 똑같이 −1 근처 → 아낀 몫은 + 지만 실력 없음 → 증명 안 됨 (예전 방식은 통과)
  const placebo = pairs(30, i => -1 - 0.1 * (i % 3), i => -1 - 0.1 * ((i + 1) % 3));
  const gp = I.proofStats(I.roomRows(placebo, 1));
  assert.ok(gp.mean > 0.9, `아낀 몫 ${gp.mean}`); assert.ok(Math.abs(gp.day) < 0.1); assert.equal(gp.ok, false);
  // 통과시킨 것이 없으면 비교할 날이 없음 → 증명 안 됨
  const only = I.proofStats(I.roomRows(vetoes(25), 1));
  assert.equal(only.n, 25); assert.equal(only.B, 0); assert.equal(only.ok, false);
  // 20묶음 · 7일 (비교한 날 8일부터)
  const seven = many(20, i => [row(T0 + (i % 7) * DAY + Math.floor(i / 7) * 7200e3, -1 - 0.1 * (i % 4), { v: 'N', a: 1 }), row(T0 + (i % 7) * DAY + Math.floor(i / 7) * 7200e3 + 3600e3, 0.3, { v: 'B', a: 1 })]).flat();
  const g7 = I.proofStats(I.roomRows(seven, 1));
  assert.equal(g7.n, 20); assert.equal(g7.B, 7); assert.equal(g7.ok, false, '날짜 7일');
  // 거부는 8일에 있어도 통과시킨 것이 있는 날이 7일뿐이면 비교한 날 7일 → 증명 안 됨
  const onlyV = [...pairs(7), ...many(13, i => veto(7, -1.2 - 0.01 * i, {}, {}))].map((r, i) => ({ ...r, market: `KRW-Q${i}` }));
  const gv = I.proofStats(I.roomRows(onlyV, 1));
  assert.equal(gv.n, 20); assert.equal(gv.B, 7); assert.equal(gv.ok, false);
  // t 는 넘지만 뒤 절반 실력이 −
  const half = pairs(20, i => (i < 10 ? -1 - 0.1 * (i % 3) : -0.1), i => (i < 10 ? 0.2 : -0.15 - 0.02 * (i % 2)));
  const gh = I.proofStats(I.roomRows(half, 1));
  assert.ok(gh.t >= gh.crit, `t ${gh.t}`); assert.ok(gh.h2 < 0); assert.equal(gh.ok, false);
  // 자른 값 실력은 + 인데 안 자른 값은 − (막은 것 하나가 +30%)
  const raw = pairs(20, i => (i === 5 ? 30 : -1 - 0.1 * (i % 3)));
  const gr = I.proofStats(I.roomRows(raw, 1));
  assert.ok(gr.t >= gr.crit && gr.h1 > 0 && gr.h2 > 0); assert.ok(gr.raw < 0); assert.equal(gr.ok, false);
  // 실력은 있는데(통과시킨 것이 더 좋음) 막은 것도 평균 이득 → 막으면 돈을 잃음 → 증명 안 됨
  const lvl = I.proofStats(I.roomRows(pairs(20, i => 0.5 + 0.1 * (i % 3), i => 1.5 + 0.05 * (i % 2)), 1));
  assert.ok(lvl.t >= lvl.crit, `t ${lvl.t}`); assert.ok(lvl.mean < 0); assert.equal(lvl.ok, false);
  // t 모자람 (들쭉날쭉)
  assert.equal(I.proofStats(I.roomRows(pairs(20, i => (i % 2 ? -1.5 : 1)), 1)).ok, false);
  // 버전 · 회의실 · 판정: 🪝 대기는 어느 쪽에도 안 넣음
  const mix = [...pairs(20), ...many(5, i => veto(i, -2, {}, { pv: 2 })), ...many(5, i => veto(i, -2, {}, { a: 0 })), ...many(5, i => veto(i + 0.3, -2, {}, { v: 'W' }))];
  assert.equal(I.roomRows(mix, 1).length, 40); assert.equal(I.vetoRows(mix, 1).length, 20); assert.equal(I.vetoRows(mix, 2).length, 5);
  assert.equal(I.roomRows([veto(0, -1, {}, { v: 'W' })], 1).length, 0, '🪝 대기는 막은 것도 통과도 아님 (실전에서도 눌림에 오면 삼)');
  // 회의실 매수 = 기록 때 표시(ip.a)만: 승우 BUY 예측이 따로 있어도 표시가 없으면(확신이 모자라 안 살 것) 안 셈
  const r0 = veto(0, -1, {}, { a: 0 }), ace = { src: 'ACE', at: r0.at, market: r0.market, verdict: 'BUY', conf: 40 };
  assert.equal(I.vetoRows([r0, ace], 1).length, 0); assert.equal(I.roomBuy(r0.p ?? r0), false); assert.equal(I.roomBuy(veto(0, -1)), true);
});

test('🔍 하루 한 번 · 2번 연속 통과 → 실전 · 실패하면 다시 0 · ⚙ 끔은 아무것도 안 함', () => {
  reset();
  S.save(N.CAL_KEY, CAL);
  const cfg = { inspectPanel: 'auto', style: 'scalp' };
  assert.equal(I.inspDaily({ inspectPanel: 'off' }, [], T0), null); assert.equal(S.load(I.INSP_KEY, null), null, '끔: 상태도 안 만듦');
  const list = pairs(20);
  const d0 = T0 + 25 * DAY;
  let st = I.inspDaily(cfg, list, d0);
  assert.deepEqual([st.pv, st.calPv, st.mode, st.looks], [1, 1, 'shadow', 0], '첫날: 버전 1 · 그림자');
  assert.equal(st.hist[0].k, 'new');
  st = I.inspDaily(cfg, list, d0 + 3600e3); assert.equal(st.looks, 0, '같은 날 다시 안 봄');
  st = I.inspDaily(cfg, list, d0 + DAY); assert.equal(st.looks, 1); assert.equal(st.mode, 'shadow'); assert.equal(st.last.ok, true);
  st = I.inspDaily(cfg, list.slice(0, 20), d0 + 2 * DAY); assert.equal(st.looks, 0, '못 넘으면 다시 0');
  st = I.inspDaily(cfg, list, d0 + 3 * DAY); assert.equal(st.looks, 1);
  st = I.inspDaily(cfg, list, d0 + 4 * DAY); assert.equal(st.mode, 'live'); assert.equal(st.since, d0 + 4 * DAY); assert.equal(st.hist[0].k, 'live');
  // ⚙ 그림자 설정이어도 증명 확인은 함 (막는 건 자동일 때만)
  assert.equal(I.inspLive(cfg), true); assert.equal(I.inspLive({ ...cfg, inspectPanel: 'shadow' }), false); assert.equal(I.inspLive({ ...cfg, style: 'swing' }), false);
  // 🧮 규칙이 바뀌면 새 버전 · 그림자부터
  S.save(N.CAL_KEY, { ...CAL, pv: 2 });
  st = I.inspDaily(cfg, list, d0 + 4 * DAY + 60e3);
  assert.deepEqual([st.pv, st.calPv, st.mode, st.looks], [2, 2, 'shadow', 0]); assert.equal(st.hist[0].k, 'recal');
});

test('🔍 되돌리기: 실전 최근 14일 실력(막은 것 − 통과)이나 크기(막은 것 아낀 몫)가 평균 손해이고 t ≤ −1 → 그림자 · 새 버전 · 기록 남김', () => {
  const since = T0 + 30 * DAY, now = since + 6 * DAY, cfg = { inspectPanel: 'auto', style: 'scalp' };
  const before = pairs(20, () => -2); // 실전 전 (안 셈)
  const liveSt = () => { reset(); S.save(N.CAL_KEY, CAL); S.save(I.INSP_KEY, { pv: 1, calPv: 1, at: T0, w: { go: 1, room: 1, top: 1, fake: 1 }, mode: 'live', since, looks: 2, day: I.kstDay(now - DAY), hist: [] }); };
  const live = (fv, fp) => many(5, i => [veto(30 + i + 0.1, fv(i)), pass(30 + i + 0.1, fp(i))]).flat();
  // 막은 게 손해 (샀으면 벌었음) + 통과시킨 것보다도 나았음 → 둘 다 나쁨
  liveSt();
  const both = live(i => 0.8 + 0.1 * (i % 2), i => -0.5 - 0.1 * (i % 3));
  const rv = I.revertStats([...before, ...both], I.inspState(), now);
  assert.equal(rv.n, 5); assert.ok(rv.day < 0 && rv.t <= -1); assert.equal(rv.skillBad, true); assert.equal(rv.sizeBad, true); assert.equal(rv.bad, true);
  const st = I.inspDaily(cfg, [...before, ...both], now);
  assert.deepEqual([st.pv, st.mode, st.looks], [2, 'shadow', 0]); assert.equal(st.rev, now); assert.equal(st.hist[0].k, 'revert'); assert.match(st.hist[0].why, /거부한 거래가 통과시킨 거래보다/);
  // 실력만 나쁨: 막은 것은 조금 손해(아낀 몫 +)인데 통과시킨 것이 훨씬 더 손해 → 아무거나 막는 것보다 못함 → 되돌림
  liveSt();
  const sk = I.revertStats(live(i => -0.2 - 0.05 * (i % 2), i => -1.5 - 0.1 * (i % 3)), I.inspState(), now);
  assert.equal(sk.skillBad, true); assert.equal(sk.sizeBad, false); assert.equal(sk.bad, true);
  // 크기만 나쁨: 통과시킨 것이 더 좋았지만(실력 +) 막은 것도 이득 → 막아서 돈을 잃음 → 되돌림
  liveSt();
  const sz = I.revertStats(live(i => 0.5 + 0.1 * (i % 2), i => 1.5 + 0.1 * (i % 3)), I.inspState(), now);
  assert.equal(sz.skillBad, false); assert.equal(sz.sizeBad, true); assert.equal(sz.bad, true);
  const st2 = I.inspDaily(cfg, live(i => 0.5 + 0.1 * (i % 2), i => 1.5 + 0.1 * (i % 3)), now);
  assert.equal(st2.mode, 'shadow'); assert.match(st2.hist[0].why, /샀으면 날짜 평균/);
  // 막은 게 손해였고 통과시킨 것보다 나빴으면 그대로
  liveSt();
  const keep = I.inspDaily(cfg, live(() => -0.8, i => 0.3 + 0.1 * (i % 2)), now);
  assert.deepEqual([keep.pv, keep.mode], [1, 'live']);
});

test('🔍 다시 맞추기: 🧮 규칙이 없으면 그대로 · 있으면 새 버전(무게 새로) · 그림자부터', () => {
  reset();
  assert.equal(I.inspRecal([], T0).ok, false);
  S.save(N.CAL_KEY, CAL);
  const good = many(10, d => [row(T0 + d * DAY, -1, { i: 't' }), row(T0 + d * DAY + 7200e3, 0.5, {})]).flat();
  const r = I.inspRecal(good, T0 + 20 * DAY);
  assert.equal(r.ok, true); assert.equal(r.st.pv, 1); assert.equal(r.st.mode, 'shadow'); assert.equal(r.st.w.top, 2); assert.equal(r.st.w.go, 1);
  assert.equal(I.inspRecal(good, T0 + 21 * DAY).st.pv, 2);
});

// ── 엔진
const cfgE = { mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, confirmEntry: false, chaseWait: false, driftWait: false, inspectPanel: 'auto' };
async function engine(px = 1000, o = {}) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [], logs = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(`${a}|${t}`) : k === 'log' ? (a, t) => logs.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', ...cfgE, ...o });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.st.lastCycle = 0; e.st.lastEarly = 0;
  e.api = {
    ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: px, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })),
    candles: async () => [], orderbook: async () => [], warnings: async () => [],
  };
  e.setPx = v => { px = v; };
  return { e, said, logs };
}
const res = (o = {}, m = 'KRW-AAA', name = '에이') => ({
  market: m, name, regime: 'risk_on', decision: 'BUY',
  pick: { market: m, name, seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7, weather: { tier: 'clear', mult: 1, word: '맑음', pctile: 20, hours: 70 } }, sf: { m5: { atrPct: 0.4 }, ret30m: 0.2 }, f: { atrPct: 1 } },
  plan: { stop_price: 993, target_price: 1012 }, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: 90 },
  zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {}, ...o,
});
const liveState = (pv = 1, mode = 'live') => S.save(I.INSP_KEY, { pv, calPv: 1, at: Date.now() - 5 * DAY, w: { go: 1, room: 1, top: 1, fake: 1 }, mode, since: Date.now() - DAY, looks: 2, day: I.kstDay(Date.now()), hist: [] });
const ipOf = o => { const x = I.inspRow(tbl(o), CAL, { pv: 1, calPv: 1, w: {} }); return { ip: x.ip, ipd: x.r }; };

test('🔍 실전 안 사기: 회의실이 사기로 했어도 안 삼 · 다인 말풍선 (주장 + 지금 값) · 같은 가격 30분 다시 안 봄', async () => {
  reset(); S.save(N.CAL_KEY, CAL); liveState();
  const a = await engine();
  const r = res(ipOf({ valX: 0.5 }));
  assert.equal(r.ip.v, 'N');
  assert.equal(await a.e.propose(r), 'insp');
  assert.equal(a.e.st.pending, null); assert.equal(a.e.st.positions.length, 0);
  const z = a.said.find(t => t.startsWith('INSP|🔍 감사: 안 사기'));
  assert.ok(z, a.said.join('\n')); assert.match(z, /지금 0\.5배/); assert.match(z, /사기 0 vs 안 사기 0\.42/);
  assert.equal(a.e.st.recentNo['KRW-AAA'].code, 'insp');
  // 거부된 1등 대신 같은 회의에서 통과한 다음 후보 (검사팀은 더 사게 하지 않음)
  reset(); S.save(N.CAL_KEY, CAL); liveState();
  const b = await engine();
  const out = await b.e.buyStep({ ...res(ipOf({ valX: 0.5 })), extras: [{ ...res({}, 'KRW-BBB', '비'), extra: true, sizeX: 0.5 }] }, 'm1');
  assert.ok(b.said.some(t => t.includes('↪ 에이은 🔍 감사관 다인이 막아서')), b.said.join('\n'));
  assert.equal(out, 'buy'); assert.equal(b.e.st.positions[0]?.market, 'KRW-BBB');
  assert.equal(S.load('outcomes', []).find(x => x.reason === 'insp')?.reason, 'insp');
});

test('🔍 실전 🪝 대기: 위로 돌파 대기 없이 🪝 눌림 대기 하나 (손절 폭 × 깊이 · 5분) · 오면 삼 · 짝 기록은 안 남김', async () => {
  reset(); S.save(N.CAL_KEY, CAL); liveState();
  const a = await engine();
  const r = res(ipOf({ r15: 2 }));
  assert.equal(r.ip.v, 'W');
  assert.equal(await a.e.propose(r), 'buy');
  const p = a.e.st.pending, d = p.dip;
  assert.equal(d.chase, 1); assert.equal(d.ip, 1); assert.equal(d.d, E.chaseDepth(E.CHASE.f0, p.stopPct)); assert.equal(d.until - d.since, E.CHASE.waitMin * 60e3);
  assert.ok(Math.abs(d.px - 1000 * (1 - d.d / 100)) < 1e-9);
  assert.equal(p.confirm, undefined); assert.equal(a.e.st.waits.length, 0, '돌파 대기 안 만듦'); assert.equal(a.e.st.positions.length, 0);
  assert.ok(a.said.some(t => t.startsWith('INSP|🔍 감사: 🪝 대기')), a.said.join('\n'));
  assert.equal(E.chaseLog().length, 0, '🪝 깊이 조정용 짝은 안 남김');
  a.e.setPx(990);
  assert.equal(await a.e.checkDip(), 'buy'); assert.equal(a.e.st.positions.length, 1); assert.equal(a.e.st.positions[0].px0, 1000);
  // 안 오면 5분 뒤 안 삼 · 결과는 '🔍 검사팀 거부'
  reset(); S.save(N.CAL_KEY, CAL); liveState();
  const c = await engine();
  await c.e.propose(res(ipOf({ r15: 2 })));
  const dc = c.e.st.pending.dip;
  assert.equal(await c.e.checkDip(dc.until + 1), 'cancel');
  assert.equal(c.e.st.pending, null); assert.equal(c.e.st.positions.length, 0);
  assert.equal(S.load('outcomes', []).at(-1).reason, 'insp');
  // 못 걸면 (손절 폭 없음) 안 삼
  reset(); S.save(N.CAL_KEY, CAL); liveState();
  const b = await engine();
  b.e.inspChase = () => false;
  assert.equal(await b.e.propose(res(ipOf({ r15: 2 }))), 'insp'); assert.equal(b.e.st.pending, null);
});

test('🔍 그대로인 경우: 사기 판정 · ⚙ 그림자 · ⚙ 끔 · 아직 그림자 · 다른 버전 · 판정 없음 → 예전처럼 삼', async () => {
  const cases = [
    ['사기', {}, () => liveState(), { rr: 2 }],
    ['⚙ 그림자', { inspectPanel: 'shadow' }, () => liveState(), { valX: 0.5 }],
    ['⚙ 끔', { inspectPanel: 'off' }, () => liveState(), { valX: 0.5 }],
    ['아직 그림자', {}, () => liveState(1, 'shadow'), { valX: 0.5 }],
    ['다른 버전', {}, () => liveState(2), { valX: 0.5 }],
    ['판정 없음', {}, () => liveState(), null],
  ];
  for (const [why, o, st, t] of cases) {
    reset(); S.save(N.CAL_KEY, CAL); st();
    const a = await engine(1000, o);
    assert.equal(await a.e.propose(res(t ? ipOf(t) : {})), 'buy', why);
    assert.equal(a.e.st.positions.length, 1, why);
    assert.ok(!a.said.some(t => t.includes('🔍 감사')), why);
  }
});

test('🔍 회의·매매로 안 던짐: 망가진 회의 결과·후보·저장값에도 기록은 예전 그대로 (ip 만 빠짐)', async () => {
  reset(); S.save(N.CAL_KEY, CAL);
  const ctx = { cfg: { inspectPanel: 'auto', style: 'scalp' }, btc15: () => { throw new Error('x'); }, reOf: () => { throw new Error('y'); } };
  const prep = I.methods.inspPrep.bind(ctx);
  const snap = { picks: [{ market: 'KRW-AAA', sf: { ret15m: 2 } }, { market: 'KRW-BBB', get sf() { throw new Error('boom'); } }], market: { btcKimchi: 1 } };
  const main = { market: 'KRW-AAA', ace: { decision: 'BUY' }, others: [{ market: 'KRW-AAA' }] };
  const f = prep(main, snap, T0);
  const x = f({ market: 'KRW-AAA', total: 99999, parts: { TARO: 0 } });
  assert.deepEqual(x.ip, { v: 'W', P: 0, C: 1, pv: 1, f: ['r15_hi'], i: 't', a: 1 }, '회의실 매수 표시 a:1');
  assert.equal(main.ip, x.ip); assert.equal(main.others[0].ip, x.ip); assert.ok(main.ipd.by);
  assert.deepEqual(f({ market: 'KRW-BBB' }), { ip: { v: 'B', P: 0, C: 0, pv: 1 } }, '숫자 하나가 터져도 그 칸만 빈 값 → 아무도 말 안 함');
  assert.deepEqual(f({ market: 'KRW-ZZZ' }), {}); assert.deepEqual(f(null), {});
  // 같은 숫자 · 다른 점수판 합계/문턱/분위기/뉴스 → 같은 판정 (보지 않음)
  const g = prep({ market: 'KRW-AAA', regime: 'risk_off', news: 'SENTINEL', lessons: ['SENTINEL'] }, snap, T0);
  const y = g({ market: 'KRW-AAA', total: -3, need: 7, regime: 'SENTINEL', parts: { TARO: 0 } });
  assert.deepEqual({ ...y.ip, a: 1 }, x.ip);
  assert.deepEqual(prep(null, null, T0)({ market: 'KRW-AAA' }), {});
  assert.deepEqual(I.methods.inspPrep.call({ cfg: { inspectPanel: 'off' } }, main, snap, T0)({ market: 'KRW-AAA' }), {}, '⚙ 끔');
  S.save(I.INSP_KEY, 'garbage'); S.save(N.CAL_KEY, { rules: 'x' });
  assert.deepEqual(prep(main, snap, T0)({ market: 'KRW-AAA' }), {}, '망가진 저장값');
  // 거부권·말풍선도 안 던짐
  const bad = { get ip() { throw new Error('z'); } };
  assert.equal(I.methods.inspVeto.call({ cfg: { inspectPanel: 'auto', style: 'scalp' } }, bad, true), null);
  assert.equal(I.methods.inspNo.call({ ui: { say() { throw new Error('ui'); } }, noAgain: (p, w) => w }, { pick: {}, ip: { v: 'N' } }), 'insp');
  assert.equal(I.methods.inspChase.call({ st: {} }, res(), 1000, { stopPct: 0.7 }), false);
  // 엔진 기록 줄: 검사팀 판정은 맨 뒤 ...ipOf(b) 로만 붙음 · 실패하면 {} (예전 기록 그대로)
  const src = read('js/engine.js');
  assert.match(src, /const reOf = this\.reMemo\(\);[^\n]*\n\s*const ipOf = this\.inspPrep\?\.\(res, snap, Date\.now\(\), reOf\) \|\| \(\(\) => \(\{\}\)\);/);
  assert.match(src, /rk: this\.rkPlus\(b, \{ \.\.\.b\.rk, \.\.\.chaseRk\([^)]*\)\?\.sf\) \}, snap, reOf\)/, '기록 단계: 거래 일지 한 번만 읽은 reOf 를 숫자 칸·검사팀이 같이 씀');
  assert.match(src, /\.\.\.ipOf\(b\) \}\);/);
  const sw = read('sw.js');
  assert.ok(sw.includes("'js/inspect.js'"));
  assert.match(read('index.html'), /name="inspectPanel"/);
  assert.equal(S.DEFAULT_SETTINGS.inspectPanel, 'off', '🔍 v228.103 기본 끔 (다인은 계획만)');
});

test('🔍 카드 · 📸 한 줄: ⚙ 끔 · 기록 모으는 중 · 그림자(증명 진행 · 👥 직원 점수 같이) · 깨진 값 없음', () => {
  const bad = /undefined|NaN|\[object Object\]/;
  reset();
  assert.deepEqual(I.inspKit({ inspectPanel: 'off' }, [], T0), ['⚙ 끔', '']);
  assert.match(I.inspCard([], { inspectPanel: 'off' }, T0), /꺼짐/);
  assert.deepEqual(I.inspKit({}, [], T0), ['모으는 중', '🧮 규칙이 생기면 시작 (문턱 위 0/90건)']);
  const empty = I.inspCard([], {}, T0);
  assert.match(empty, /기록 모으는 중/); assert.doesNotMatch(empty, bad);
  S.save(N.CAL_KEY, CAL);
  const list = [...vetoes(12).map((r, i) => ({ ...r, parts: { TARO: 1 + (i % 2), DIANA: -0.5 }, ip: { ...r.ip, f: ['sc_TARO_hi', 'r15_hi'], i: 't', P: 0, C: 1 } })), ...many(6, i => row(T0 + i * DAY + 3600e3, 0.4, { i: 'g', P: 0.64 }, { parts: { TARO: -1, TAPE: 1.5 } })),
    ...many(12, i => pass(i, 0.3 + 0.1 * (i % 2), { parts: { TARO: -1 } }))];
  const now = T0 + 13 * DAY;
  const kit = I.inspKit({ inspectPanel: 'auto', style: 'scalp', zenOff: false }, list, now);
  assert.equal(kit[0], '👻 그림자');
  // 🧑‍⚖️ v191 도현 빼기 켬(기본)이면 증명 전이라도 거부권을 쓴다고 적음 (그림자·기록만이라고 안 함)
  assert.equal(I.inspKit({ inspectPanel: 'auto', style: 'scalp' }, list, now)[0], '🧑‍⚖️ 증명 전 거부권 (판정 단계 빼기)');
  assert.match(I.inspCard(list, { inspectPanel: 'auto', style: 'scalp' }, now), /증명 전이지만 판정 단계 빼기라 거부권 씀/);
  assert.equal(I.inspKit({ inspectPanel: 'shadow', style: 'scalp' }, list, now)[0], '👻 그림자', '⚙ 다인 그림자면 예전 길'); assert.match(kit[1], /^v1 · 거부 12\/20건 · 비교한 날 12\/8일 · t /);
  const html = I.inspCard(list, { inspectPanel: 'auto', style: 'scalp', zenOff: false }, now, '✓ 메시지');
  for (const s of ['👻 그림자', '검사원 4명', '감사관 다인 = 검사원 4명을 합친 직원', '발언율', '다음 무게', '거부권 증명', '12/20', '👥 직원 분석과 같이 보기', '주장에 씀', '🔍 다시 맞추기', 'id="insp-recal"', '✓ 메시지', '🪝 대기는 어느 쪽에도 안 셈',
    '실력 (말했을 때 − 안 했을 때)', '거부 − 통과 (실력)', '거부해서 아낀 몫', '비교한 날 12/8일', '1%p ≈ 459원', '회의실이 살 24건 중 다인 안 사기 12건 · 🪝 대기 0건',
    '실력 = 거부한 거래가 통과시킨 거래보다 얼마나 나빴나', '아낀 몫만으로는 실력이 증명되지 않아요']) assert.ok(html.includes(s), s);
  assert.doesNotMatch(html, bad); assert.doesNotMatch(html, /m̃|± se/, '어려운 기호 없음');
  // 1%p ≈ 원: 같은 모드 최근 거래 크기 (손익 ÷ 수익률 중앙값) · 5건 안 되면 기본값
  S.save('journal', many(6, i => ({ at: iso(T0 + i * 3600e3), market: 'KRW-A', mode: 'dry', pnl: 300 + 10 * i, pct: 0.5 })));
  assert.equal(I.krwPerPct({ mode: 'dry' }), 660); assert.equal(I.krwPerPct({ mode: 'live' }), I.PROOF.krw);
  assert.match(I.inspCard(list, { inspectPanel: 'auto', style: 'scalp', mode: 'dry' }, now), /1%p ≈ 660원/);
  S.save('journal', []);
  assert.match(html, /<td>민재<\/td><td>-1<\/td><td>\+1\.5<\/td><td>12번<\/td>/, '민재 점수: 사기 후보 평균 −1 · 안 사기 후보 +1.5 · 주장에 12번');
  // 📸 한 장 요약 줄
  const k = Object.fromEntries(kitRows({ ...S.DEFAULT_SETTINGS, mode: 'dry', style: 'scalp' }, {}).map(r => [r[3], r]));
  assert.ok(k.insp, '📸 🔍 감사관 다인 줄'); assert.equal(k.insp[0], '🔍 감사관 다인');
});
