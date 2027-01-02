// 🔍 구조 매수: 문턱 아래 후보끼리 따로 맞춘 고정 규칙(같은 입력 → 같은 규칙 · 문턱 위 줄은 안 봄) · 판정(이득 쪽 맞고 손해 쪽 없음) ·
//  150묶음(🧮 과 같음)에 자동으로 한 번 · 증명(묶음 30 · 날짜 8 · t 기준 · 날짜 순 앞뒤 절반 · 안 자른 값 · 나머지 문턱 아래보다 나음 · 이 버전만 · 2번 연속 · 하루 한 번) · 되돌리기 ·
//  실전은 회의 매수와 같은 길(propose)로 · 모든 막기 그대로 · 🔍 검사팀 안 사기·대기면 안 삼 · 1시간 2번 · 카드·📸 줄
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const N = await import('../../app/js/numbers.js');
const I = await import('../../app/js/inspect.js');
const J = await import('../../app/js/journal.js');
const R = await import('../../app/js/rescue.js');
const { riskCrit: RC } = await import('../../app/js/famcrit.js'); // 📋 v176 실전으로 가는 증명은 전체 기준 (K 기본 = 전부)
const { kitRows } = await import('../../app/js/kit.js');
const read = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');

const DAY = 86400e3, T0 = Date.parse('2026-12-01T03:00:00Z'); // 한국 12:00
const iso = ms => new Date(ms).toISOString();
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const reset = () => { mem.clear(); N.numStatsReset(); };
const bad = /undefined|NaN|\[object Object\]/;
let seq = 0;
const row = (o = {}) => { const i = seq++; return { src: 'TEAM', at: iso(o.t ?? T0 + i * 61 * 60e3), market: o.m ?? `KRW-R${i}`, price: 1000, total: o.total ?? 0.4, need: o.need ?? 1, parts: { TARO: 0, NOVA: 0 }, rk: o.rk ?? {}, sp: 0.8, tp: 1.4, rt: 0.25, xr: o.xr === undefined ? 0 : o.xr, ...(o.extra || {}) }; };
// 결정적 난수 · 섞기 (숫자 값이 시간 순서와 상관없게 → 앞·뒤 절반 검사가 공정)
const prng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const perm = (n, rnd) => { const a = many(n, i => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// 문턱 아래 200건: 매수 체결 제일 높은 구간(72%↑) 이득 · 15분 등락 제일 높은 구간(1.6%↑) 손해 ·
//  문턱 위 150건은 반대(매수 체결 높으면 손해) → 문턱 아래 규칙에 안 섞여야 함 · 건수가 달라도 값 범위는 같게 (매수 40~79 · 15분 0~2%)
function world(nB = 200, above = true) {
  seq = 0;
  const rnd = prng(7), pb = perm(nB, rnd), p15 = perm(nB, rnd), out = [];
  for (let i = 0; i < nB; i++) {
    const buy = 40 + Math.floor(pb[i] * 200 / nB / 5), r15 = p15[i] * 200 / nB / 100;
    out.push(row({ m: `KRW-B${i}`, rk: { buy, r15 }, xr: +((buy >= 72 ? 0.9 : 0) + (r15 >= 1.6 ? -0.9 : 0) + (rnd() - 0.5) * 1.2).toFixed(3) }));
  }
  if (above) {
    const ra = prng(9), pa = perm(150, ra);
    for (let i = 0; i < 150; i++) { const buy = 40 + Math.floor(pa[i] / 5); out.push(row({ m: `KRW-A${i}`, t: T0 + i * 61 * 60e3 + 60e3, total: 1.5, rk: { buy, r15: 0.5 }, xr: +((buy >= 64 ? -0.9 : 0) + (ra() - 0.5) * 1.2).toFixed(3) })); }
  }
  return out;
}
const Rl = (id, metric, op, thr, side, contrast, t) => ({ id, metric, op, thr, side, contrast, t, n: 40, mean: 0 });
// 손으로 만든 문턱 아래 규칙 (세기: buy_hi 1 · vwap_lo 0.48 · r15_hi 1)
const RULES = [Rl('buy_hi', 'buy', '>=', 72, 'pro', 0.9, 6), Rl('r15_hi', 'r15', '>=', 1.6, 'con', -0.9, -6), Rl('vwap_lo', 'vwap', '<=', -0.5, 'pro', 0.3, 2.4)];
const ST = { rv: 1, at: T0, n: 200, rules: RULES };
const tbl = o => ({ ...Object.fromEntries(N.CATALOG.map(d => [d.key, null])), ...o });

(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('🔍 규칙 맞추기: 문턱 아래 후보끼리 · 같은 입력(순서 섞어도) → 같은 규칙 · 문턱 위 줄은 안 섞임 · 문턱 위 규칙(🧮)은 그대로', () => {
  reset();
  const list = world(), st = N.replayStats(list);
  assert.equal(st.n.below, 200); assert.equal(st.nAbove, 150);
  const a = R.rescueCal(list, 5, 3);
  N.numStatsReset();
  assert.equal(JSON.stringify(R.rescueCal([...list].reverse(), 5, 3)), JSON.stringify(a), '같은 입력이면 같은 규칙');
  assert.equal(a.rv, 3); assert.equal(a.at, 5); assert.equal(a.n, 200);
  const hi = a.rules.find(r => r.id === 'buy_hi'), r15 = a.rules.find(r => r.id === 'r15_hi');
  assert.ok(hi && hi.side === 'pro' && hi.op === '>=' && hi.thr === 72, JSON.stringify(a.rules));
  assert.ok(r15 && r15.side === 'con' && r15.thr === 1.6, JSON.stringify(a.rules));
  for (const r of a.rules) assert.ok(r.n >= N.CAL.minN && Math.abs(r.t) >= N.CAL.minT && (r.side === 'pro') === (r.contrast > 0), JSON.stringify(r));
  assert.equal(N.CAL.minT, 3, '🧮 와 같은 기준 t 3 (v166)');
  // 문턱 위 줄(반대 성질)을 빼도 문턱 아래 규칙은 같음
  N.numStatsReset();
  assert.equal(JSON.stringify(R.rescueCal(world(200, false), 5, 3).rules), JSON.stringify(a.rules), '문턱 위 줄은 안 봄');
  // 같은 통계 · 문턱 위(🧮 그대로): 매수 체결 높으면 손해 (pool 표시 없음)
  const above = N.calibrate(st, { now: 5 });
  assert.ok(above.rules.some(r => r.id === 'buy_hi' && r.side === 'con'), JSON.stringify(above.rules));
  assert.equal(above.pool, undefined); assert.equal(above.nPool, undefined); assert.equal(above.nAbove, 150);
  const below = N.calibrate(st, { now: 5, pool: 'below' });
  assert.equal(below.pool, 'below'); assert.equal(below.nPool, 200);
  assert.deepEqual(below.rules.map(r => r.id), a.rules.map(r => r.id));
  // 원래 값 방향 · 앞뒤 절반은 🧮 와 같은 거르기 (문턱 아래 한 구간에 +60% 하나 → 빠짐)
  seq = 0;
  const pa = perm(150, prng(5)), hit = pa.findIndex(v => v >= 120);
  const odd = many(150, i => row({ m: `KRW-O${i}`, rk: { r15: pa[i] / 100 }, xr: pa[i] >= 120 ? (i === hit ? 60 : -0.5 + (i % 2 ? 0.05 : -0.05)) : (i % 2 ? 0.05 : -0.05) }));
  N.numStatsReset();
  assert.ok(!R.rescueCal(odd, 5).rules.some(r => r.id === 'r15_hi'), '원래 값 방향이 다르면 뺌');
  // 2구간뿐인 숫자(참/거짓)는 규칙 하나만 (🧮 v166 과 같음: 둘 다면 늘 하나가 맞음)
  seq = 0;
  const rb = prng(11), two = many(150, i => row({ m: `KRW-E${i}`, rk: { ema: i % 2 === 0 }, xr: +((i % 2 === 0 ? 0.8 : -0.4) + (rb() - 0.5) * 0.6).toFixed(3) }));
  N.numStatsReset();
  const er = R.rescueCal(two, 5).rules.filter(r => r.metric === 'ema');
  assert.equal(er.length, 1, JSON.stringify(er));
});

test('🔍 판정: 이득 쪽 하나 이상 + 손해 쪽 없음 → 살 만함 · 세기(검사팀 ruleStr · 1 · ½ …) · 맞은 규칙 · 문턱 아래 점수판 줄만', () => {
  assert.equal(I.ruleStr(RULES[0]), 1); assert.equal(I.ruleStr(RULES[2]), 0.48);
  assert.deepEqual(R.rescueVerdict(tbl({ buy: 75, r15: 0.5 }), ST), { v: 1, rv: 1, s: 1, f: ['buy_hi'] });
  assert.deepEqual(R.rescueVerdict(tbl({ buy: 75, r15: 0.5, vwap: -1 }), ST), { v: 1, rv: 1, s: 1.24, f: ['buy_hi', 'vwap_lo'] });
  assert.deepEqual(R.rescueVerdict(tbl({ buy: 75, r15: 1.8 }), ST), { v: 0, rv: 1, s: 1, c: 1, f: ['buy_hi', 'r15_hi'] }, '손해 쪽이 하나라도 맞으면 아님');
  assert.deepEqual(R.rescueVerdict(tbl({ buy: 50, r15: 0.5 }), ST), { v: 0, rv: 1, s: 0 });
  assert.deepEqual(R.rescueVerdict(tbl({}), ST), { v: 0, rv: 1, s: 0 }, '숫자 없음');
  assert.deepEqual(R.rescueVerdict(tbl({ buy: 99 }), { rv: 2, rules: [] }), { v: 0, rv: 2, s: 0 }, '규칙 0개');
  assert.equal(R.rescueVerdict(tbl({ buy: 75 }), null), null);
  // 점수판 줄 (기록하는 모양 그대로 · rk 에서 읽음) · 문턱 위·다른 직원·규칙 없음 → null
  const below = { src: 'TEAM', market: 'KRW-A', total: 0.4, need: 1, rk: { buy: 75, r15: 0.5, vw: -1 } };
  assert.deepEqual(R.rescueRow(below, ST), { v: 1, rv: 1, s: 1.24, f: ['buy_hi', 'vwap_lo'] });
  assert.equal(R.rescueRow({ ...below, total: 1 }, ST), null, '문턱 위(같음 포함)');
  assert.equal(R.rescueRow({ ...below, src: 'ZEN' }, ST), null);
  assert.equal(R.rescueRow(below, null), null);
  assert.equal(R.rescueRow({ ...below, total: undefined }, ST), null);
});

test('🔍 자동으로 한 번: 문턱 아래 채점된 묶음 150개(v226.23 부터 🧮 needN 90 과 따로 · 매수 쪽이라 그대로) → 맞추고 고정 (그림자부터) · 늘어도 그대로 · 다시 맞추기는 버전 +1', () => {
  reset();
  const NN = R.RESCUE.needN;
  assert.equal(N.CAL.needN, 90); assert.equal(NN, 150); assert.equal(R.RESCUE.minDays, I.PROOF.minDays); assert.equal(R.RESCUE.minDays, 8);
  const w = world(NN - 1, false);
  const unscored = many(5, i => row({ m: `KRW-U${i}`, xr: null })), above = many(5, i => row({ m: `KRW-V${i}`, total: 1.2 }));
  const sameCoin = row({ m: 'KRW-B0', t: Date.parse(w[0].at) + 30 * 60e3 }); // 같은 코인 30분 뒤 (같은 묶음)
  const l199 = [...w, ...unscored, ...above, sameCoin];
  assert.equal(R.belowCount(l199), NN - 1);
  assert.equal(R.rescueSync(l199, T0 + 300 * 3600e3), null); assert.equal(S.load(R.RESCUE_KEY, null), null, '150 전엔 안 만듦');
  const recal0 = R.rescueRecal(l199, T0);
  assert.equal(recal0.ok, false); assert.match(recal0.msg, /149\/150/);
  N.numStatsReset();
  const l200 = world(NN, false), now = T0 + 300 * 3600e3;
  const st = R.rescueSync(l200, now);
  assert.deepEqual([st.rv, st.mode, st.looks, st.since, st.n], [1, 'shadow', 0, null, NN]);
  assert.equal(st.day, I.kstDay(now)); assert.equal(st.hist[0].k, 'new'); assert.ok(st.rules.length >= 2);
  assert.deepEqual(S.load(R.RESCUE_KEY, null), JSON.parse(JSON.stringify(st)));
  // 함수로 주면 필요할 때만 읽음 (있으면 안 읽음)
  let reads = 0;
  const again = R.rescueSync(() => { reads++; return [...l200, ...many(50, i => row({ m: `KRW-X${i}`, xr: 2 }))]; }, now + DAY);
  assert.equal(reads, 0, '고정: 기록을 다시 안 읽음'); assert.equal(again.at, now);
  // 다시 맞추기: 새 버전 · 그림자부터 · 기록 남김 (매수 기록은 이어감)
  S.save(R.RESCUE_KEY, { ...st, mode: 'live', looks: 2, since: now, buys: [now] });
  const re = R.rescueRecal(l200, now + 2 * DAY);
  assert.equal(re.ok, true); assert.deepEqual([re.st.rv, re.st.mode, re.st.looks, re.st.since], [2, 'shadow', 0, null]);
  assert.equal(re.st.hist[0].k, 'recal'); assert.equal(re.st.hist[1].k, 'new'); assert.deepEqual(re.st.buys, [now]);
  assert.equal(R.rescueState().rv, 2);
  assert.equal(S.SHRINK.includes(R.RESCUE_KEY), false, '작은 값 하나');
});

// ── 증명
let pseq = 0;
const rsRow = (t, xr, o = {}, rs = {}) => ({ src: 'TEAM', at: iso(t), market: o.m ?? `KRW-P${pseq++}`, price: 1000, total: 0.4, need: 1, sp: 0.8, tp: 1.4, rt: 0.25, xr, rs: { v: 1, rv: 1, s: 1, ...rs }, ...o });
// 15일 × 2묶음 (같은 날 2시간 간격 · 다른 코인)
const proven = (n = 30, f = i => 0.6 + 0.1 * (i % 4), days = 15) => many(n, i => rsRow(T0 + (i % days) * DAY + Math.floor(i / days) * 7200e3, f(i)));
// 같은 날 '살 만함 아님'(v 0) 문턱 아래 묶음 (날마다 2개 · 살 만함보다 낮음 = 규칙이 실제로 가름)
const refRows = (days = 15, x = i => -0.2 + 0.1 * (i % 3)) => many(days * 2, i => rsRow(T0 + (i % days) * DAY + 3600e3 + Math.floor(i / days) * 7200e3, x(i), {}, { v: 0 }));
const withRef = (list, days = 15, x) => [...list, ...refRows(days, x)];
const proofL = (list, f = 0) => R.rescueProof(R.rescueRows(list, 1), R.rescueRows(list, 1, null, 0), undefined, f);

test('🔍 증명: 묶음 30↑ · 날짜 8↑ · 날짜별 t ≥ 기준(p 0.01) · 날짜 순 앞뒤 절반 + · 안 자른 값 + · 나머지 문턱 아래보다 나음 · 이 버전 · 살 만함 · 문턱 아래 · 채점된 줄만', () => {
  const g = proofL(withRef(proven()));
  assert.equal(g.n, 30); assert.equal(g.B, 15); assert.equal(g.ok, true); assert.ok(g.t >= g.crit); assert.equal(g.crit, I.tCrit(0.01, 14)); assert.equal(g.p, 0.01); assert.equal(g.f, 0);
  assert.ok(g.mean > 0 && g.h1 > 0 && g.h2 > 0 && g.raw > 0); assert.equal(g.krw, Math.round(g.mean * 459)); assert.equal(g.k, 459);
  assert.equal(g.vsB, 15); assert.ok(g.vs > 0 && g.vsT >= g.vsCrit); assert.equal(g.vsCrit, I.tCrit(0.05, 14)); assert.equal(g.vsOk, true);
  // 나머지 문턱 아래 줄이 없으면 (같은 날 비교를 못 하면) 안 됨 — 시장 전체가 오른 날만 모인 것과 못 가름
  const g0 = R.rescueProof(R.rescueRows(proven(), 1));
  assert.equal(g0.vsB, 0); assert.ok(g0.t >= g0.crit); assert.equal(g0.vsOk, false); assert.equal(g0.ok, false);
  // 비교한 날 7일 (살 만함은 15일) → 안 됨
  assert.equal(proofL(withRef(proven(), 7)).vsB, 7); assert.equal(proofL(withRef(proven(), 7)).ok, false);
  // 묶음 29 (🔍 검사팀 기준 20은 넘어도 구조 매수는 30)
  const g29 = proofL(withRef(proven(29)));
  assert.equal(g29.n, 29); assert.equal(g29.ok, false); assert.ok(I.PROOF.minN < R.RESCUE.minN);
  // 8일은 됨 (t 기준이 저절로 높아짐) · 7일은 안 됨
  const g8 = proofL(withRef(proven(32, undefined, 8), 8));
  assert.equal(g8.B, 8); assert.equal(g8.crit, I.tCrit(0.01, 7)); assert.ok(g8.crit > g.crit); assert.equal(g8.ok, true, JSON.stringify(g8));
  const g7 = proofL(withRef(proven(30, undefined, 7), 7));
  assert.equal(g7.B, 7); assert.equal(g7.ok, false, '날짜 7일');
  // t 모자람 (날짜별로 들쭉날쭉)
  const gt = proofL(withRef(proven(30, i => ((i % 15) % 2 ? -1.2 : 1.3))));
  assert.ok(gt.t < gt.crit, `t ${gt.t}`); assert.equal(gt.ok, false);
  // t 는 넘지만 날짜 순 뒤 절반이 − (앞 6일 +1.5 · 뒤 6일 −0.05)
  const late = many(36, i => rsRow(T0 + (i % 12) * DAY + Math.floor(i / 12) * 7200e3, (i % 12) < 6 ? 1.5 : -0.05));
  const gh = proofL(withRef(late, 12, () => -0.5));
  assert.ok(gh.t >= gh.crit && gh.h1 > 0 && gh.raw > 0 && gh.vsOk, JSON.stringify(gh)); assert.ok(gh.h2 < 0); assert.equal(gh.ok, false);
  // 자른 값은 + 인데 안 자른 값은 − (한 번 −30%)
  const gr = proofL(withRef(proven(30, i => (i === 5 ? -30 : 0.6 + 0.1 * (i % 4)))));
  assert.ok(gr.t >= gr.crit && gr.h1 > 0 && gr.h2 > 0, JSON.stringify(gr)); assert.ok(gr.raw < 0); assert.equal(gr.ok, false);
  // 같은 날 '살 만함 아님' 문턱 아래가 더 좋았으면 (시장 전체가 오른 날) 안 됨 · 더 나빴으면 됨
  const other = x => many(30, i => rsRow(T0 + (i % 15) * DAY + 3600e3 + Math.floor(i / 15) * 7200e3, typeof x === 'function' ? x(i % 15) : x, {}, { v: 0 }));
  const gv = R.rescueProof(R.rescueRows(proven(), 1), R.rescueRows(other(1.5), 1, null, 0));
  assert.ok(gv.t >= gv.crit); assert.equal(gv.vsB, 15); assert.ok(gv.vs < 0); assert.equal(gv.nRef, 30); assert.equal(gv.ok, false);
  const gw = R.rescueProof(R.rescueRows(proven(), 1), R.rescueRows(other(-0.3), 1, null, 0));
  assert.ok(gw.vs > 0); assert.equal(gw.ok, true);
  // 같은 날 차이가 평균은 + 지만 들쭉날쭉 (날마다 +1.05 · −0.85 번갈아) → 규칙이 갈랐다고 못 봄 (예전: 평균 > 0 만 보고 통과)
  const gz = R.rescueProof(R.rescueRows(proven(), 1), R.rescueRows(other(d => (d % 2 ? -0.3 : 1.6)), 1, null, 0));
  assert.ok(gz.t >= gz.crit && gz.h1 > 0 && gz.h2 > 0 && gz.raw > 0 && gz.mean > 0, JSON.stringify(gz)); assert.ok(gz.vs > 0, `vs ${gz.vs}`);
  assert.ok(gz.vsT < gz.vsCrit, `vs t ${gz.vsT}`); assert.equal(gz.vsOk, false); assert.equal(gz.ok, false);
  // 못 넘은 확인 f 번 → 기준 p ÷ (1 + f) (날마다 거의 같은 9~10일 창을 다시 보니)
  assert.deepEqual([R.rescueP(0), R.rescueP(1), R.rescueP(3), R.rescueP(-2), R.rescueP('x')], [0.01, 0.005, 0.0025, 0.01, 0.01]);
  const gf = proofL(withRef(proven()), 3);
  assert.equal(gf.p, 0.0025); assert.equal(gf.f, 3); assert.equal(gf.crit, I.tCrit(0.0025, 14)); assert.ok(gf.crit > g.crit);
  // 실전에서 살 수 있는 줄만 (🔍 검사팀 안 사기·대기 · 스테이블 · 손절·목표 없음 뺌)
  assert.equal(R.rescueBuyable(rsRow(T0, 1)), true); assert.equal(R.rescueBuyable(rsRow(T0, 1, { ip: { v: 'B' } })), true);
  for (const o of [{ ip: { v: 'N' } }, { ip: { v: 'W' } }, { market: 'KRW-USDT' }, { sp: undefined }, { tp: 0 }]) assert.equal(R.rescueBuyable(rsRow(T0, 1, o)), false, JSON.stringify(o));
  // 버전 · 판정 · 문턱 · 채점 · 만료 · 같은 코인 60분
  const t1 = T0 + 40 * DAY;
  const mix = [...proven(), rsRow(t1, 1, {}, { rv: 2 }), rsRow(t1, 1, {}, { v: 0 }), rsRow(t1, 1, { total: 1.2 }), rsRow(t1, null), rsRow(t1, 1, { expired: true }), { ...rsRow(t1, 1), rs: undefined },
    rsRow(t1, 1, { m: 'KRW-SAME' }), rsRow(t1 + 59 * 60e3, -2, { m: 'KRW-SAME' })];
  assert.equal(R.rescueRows(mix, 1).length, 31); assert.equal(R.rescueRows(mix, 2).length, 1); assert.equal(R.rescueRows(mix, 1, null, 0).length, 1);
  assert.equal(R.rescueRows(mix, 1).find(r => r.m === 'KRW-SAME').y, 1, '같은 코인 60분 안은 첫 번만');
});

const cfgA = { rescueBuy: 'auto', style: 'scalp' };
const save0 = (o = {}) => S.save(R.RESCUE_KEY, { rv: 1, at: T0, n: 200, rules: RULES, mode: 'shadow', since: null, looks: 0, day: '2000-01-01', last: null, rev: null, hist: [], buys: [], ...o });

test('🔍 하루 한 번 · 2번 연속 통과 → 실전 · 실패하면 다시 0 · ⚙ 그림자도 증명은 봄 · ⚙ 끔은 아무것도 안 함', () => {
  reset(); save0();
  const list = withRef(proven()), d0 = T0 + 20 * DAY;
  assert.equal(R.rescueDaily({ rescueBuy: 'off' }, list, d0), null); assert.equal(R.rescueState().day, '2000-01-01', '끔: 안 바뀜');
  let st = R.rescueDaily(cfgA, list, d0);
  assert.deepEqual([st.mode, st.looks, st.day], ['shadow', 1, I.kstDay(d0)]); assert.equal(st.last.ok, true); assert.equal(st.last.n, 30);
  st = R.rescueDaily(cfgA, [], d0 + 3600e3); assert.equal(st.looks, 1, '같은 날 다시 안 봄');
  st = R.rescueDaily(cfgA, list.slice(0, 10), d0 + DAY); assert.equal(st.looks, 0, '못 넘으면 다시 0'); assert.equal(st.last.ok, false);
  assert.equal(st.f || 0, 0, '모자라서 못 넘은 건 실패한 확인으로 안 셈');
  st = R.rescueDaily({ rescueBuy: 'shadow', style: 'scalp' }, list, d0 + 2 * DAY); assert.equal(st.looks, 1, '⚙ 그림자도 증명은 함');
  st = R.rescueDaily(cfgA, list, d0 + 3 * DAY);
  assert.equal(st.mode, 'live'); assert.equal(st.since, d0 + 3 * DAY); assert.equal(st.hist[0].k, 'live'); assert.match(st.hist[0].why, /증명됨: 30묶음 · 15일/);
  assert.deepEqual(R.rescueState(), JSON.parse(JSON.stringify(st)));
  // 다른 버전 줄로는 증명 안 됨
  reset(); save0({ rv: 2 });
  assert.equal(R.rescueDaily(cfgA, list, d0).looks, 0);
  // 실전 가능: ⚙ 자동 + ⚡스캘핑만 (설정 없으면 자동)
  assert.equal(R.rescueLive(cfgA), true); assert.equal(R.rescueLive({ style: 'scalp' }), true);
  assert.equal(R.rescueLive({ ...cfgA, rescueBuy: 'shadow' }), false); assert.equal(R.rescueLive({ ...cfgA, rescueBuy: 'off' }), false); assert.equal(R.rescueLive({ ...cfgA, style: 'swing' }), false);
});

test('🔍 못 넘은 확인마다 기준을 올림 (모였을 때만) · 증명은 실전에서 살 수 있는 줄만 · 저장값을 잃어도 옛 버전 줄이 새 규칙 증명에 안 섞임', () => {
  reset(); save0();
  const d0 = T0 + 20 * DAY, noisy = withRef(proven(30, i => ((i % 15) % 2 ? -1.2 : 1.3)));
  let st = R.rescueDaily(cfgA, noisy, d0);
  assert.deepEqual([st.looks, st.f, st.last.ok, st.last.crit], [0, 1, false, RC(15, I.tCrit(0.01, 14))]);
  st = R.rescueDaily(cfgA, noisy, d0 + DAY);
  assert.deepEqual([st.looks, st.f, st.last.crit], [0, 2, RC(15, I.tCrit(0.005, 14))], '두 번째 확인은 p 0.005');
  st = R.rescueDaily(cfgA, withRef(proven()), d0 + 2 * DAY);
  assert.deepEqual([st.looks, st.f, st.last.ok, st.last.crit], [1, 2, true, RC(15, I.tCrit(0.01 / 3, 14))], '통과해도 올린 기준 그대로 (그 버전 동안)');
  const card = R.rescueCard(withRef(proven()), cfgA, d0 + 2 * DAY, '', []);
  assert.ok(card.includes('못 넘은 확인 2번'), card); assert.ok(card.includes(`기준 ${RC(15, I.tCrit(0.01 / 3, 14))}`), card);
  // 새 버전(다시 맞추기)은 0부터
  N.numStatsReset();
  const re = R.rescueRecal([...world(150, false), ...noisy], d0 + 3 * DAY);
  assert.equal(re.st.f, 0);
  // 살 수 있는 줄만: 🔍 검사팀 안 사기 · 스테이블 · 손절·목표 없는 '살 만함' 줄은 증명에서 뺌 (실전에선 어차피 안 삼)
  reset(); save0();
  const nope = [...many(8, i => rsRow(T0 + i * DAY + 5 * 3600e3, -2, { ip: { v: 'N' } })), rsRow(T0 + 5 * 3600e3, -2, { market: 'KRW-USDT' }), rsRow(T0 + DAY + 5 * 3600e3, -2, { sp: undefined })];
  const s1 = R.rescueSummary(cfgA, [...withRef(proven()), ...nope], d0);
  assert.equal(s1.g.n, 30, '못 살 줄 10개는 안 셈'); assert.equal(s1.g.ok, true);
  assert.equal(R.rescueRows([...proven(), ...nope], 1).length, 40, '(거르기 전 40)');
  // 저장값을 잃음 (폰 저장소가 꽉 차 지워짐) → 다시 맞출 때 기록에 남은 가장 큰 버전 + 1 (옛 v1·v3 줄은 새 버전 증명에 안 섞임)
  reset();
  const old = [...withRef(proven()), rsRow(T0 + DAY, 0.5, {}, { rv: 3 })];
  assert.equal(R.maxRv(old), 3); assert.equal(R.maxRv([null, { rs: { rv: 'x' } }]), 0);
  N.numStatsReset();
  const fresh = R.rescueSync([...world(150, false), ...old], d0);
  assert.equal(fresh.rv, 4); assert.equal(fresh.hist[0].k, 'new');
  assert.equal(R.rescueRows(old, fresh.rv).length, 0, '새 버전은 새 줄만');
  reset(); N.numStatsReset();
  assert.equal(R.rescueRecal([...world(150, false), ...old], d0).st.rv, 4, '다시 맞추기도 같음 (저장값 없음)');
});

test('🔍 되돌리기: 실전 뒤 최근 14일 날짜 평균 < 0 이고 t ≤ −1 → 그림자 · 새 버전 · 기록 남김 · 이득이면 그대로', () => {
  reset();
  const since = T0 + 30 * DAY, now = since + 6 * DAY;
  save0({ mode: 'live', since, looks: 2, day: I.kstDay(now - DAY), buys: [since + 3600e3] });
  const before = proven(30, () => 2); // 실전 전 (안 셈)
  const live = many(5, i => rsRow(since + (i + 0.1) * DAY, -0.8 - 0.1 * (i % 2)));
  const rv = R.rescueRevert([...before, ...live], R.rescueState(), now);
  assert.equal(rv.n, 5); assert.equal(rv.B, 5); assert.ok(rv.day < 0 && rv.t <= -1); assert.equal(rv.bad, true);
  const st = R.rescueDaily(cfgA, [...before, ...live], now);
  assert.deepEqual([st.rv, st.mode, st.looks, st.since], [2, 'shadow', 0, null]); assert.equal(st.rev, now);
  assert.equal(st.hist[0].k, 'revert'); assert.match(st.hist[0].why, /그림자로 되돌림/); assert.deepEqual(st.buys, [since + 3600e3]);
  // 날짜 3개 미만이면 아직 안 되돌림 · 이득이면 그대로 (확인 기록만)
  reset(); save0({ mode: 'live', since, looks: 2, day: I.kstDay(now - DAY) });
  assert.equal(R.rescueRevert(live.slice(0, 2), R.rescueState(), now).bad, false, '날짜 2개');
  const keep = R.rescueDaily(cfgA, many(5, i => rsRow(since + (i + 0.1) * DAY, 0.8)), now);
  assert.deepEqual([keep.rv, keep.mode], [1, 'live']); assert.equal(keep.last.rev, 1); assert.equal(keep.last.n, 5);
});

// ── 엔진 (회의 기록 → 구조 매수)
const cfgE = { mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, confirmEntry: false, chaseWait: false, driftWait: false, inspectPanel: 'auto', rescueBuy: 'auto' };
async function engine(px = 1000, o = {}) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [], logs = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(`${a}|${t}`) : k === 'log' ? (a, t) => logs.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', ...cfgE, ...o });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.st.lastCycle = 0; e.st.lastEarly = 0;
  e.log = t => logs.push(t);
  e.api = {
    ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: px, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })),
    candles: async () => [], orderbook: async () => [], warnings: async () => [],
  };
  e.setPx = v => { px = v; };
  return { e, said, logs };
}
const pickOf = (m, name = m.slice(4)) => ({ market: m, name, seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7, weather: { tier: 'clear', mult: 1, word: '맑음', pctile: 20, hours: 70 } }, sf: { m5: { atrPct: 0.4 }, ret30m: 0.2 }, f: { atrPct: 1 } });
const MKTS = ['KRW-AAA', 'KRW-BBB', 'KRW-CCC', 'KRW-USDT'];
const snap = { picks: MKTS.map(m => pickOf(m)) };
const meet = (board) => ({ market: 'KRW-TOP', name: 'TOP', regime: 'risk_on', decision: 'HOLD', board, lessonIds: [] });
// 점수판 줄 (엔진이 기록하는 모양) · 문턱 아래 기본
const teamRow = (m, o = {}) => ({ at: iso(Date.now()), market: m, name: m.slice(4), price: 1000, verdict: 'HOLD', conf: null, total: 0.4, need: 1, src: 'TEAM', horizonH: 1, rk: { buy: 75, r15: 0.5 }, sp: 0.7, tp: 1.2, rt: 0.25, xr: null, ip: { v: 'B', P: 0, C: 0, pv: 1 }, ...o });
const liveSt = (o = {}) => save0({ mode: 'live', since: Date.now() - DAY, looks: 2, day: I.kstDay(Date.now()), ...o });
// 회의 한 번: 기록(rescueRec) → 구조 매수(rescueStep)
async function meeting(a, rows, board = rows.map(r => ({ market: r.market, total: r.total }))) {
  const res = meet(board), rec = a.e.rescueRec(res, snap) || J.recordPrediction;
  for (const r of rows) rec(r);
  return a.e.rescueStep(res, snap);
}

test('🔍 실전: 살 만함 후보 하나를 회의 매수와 같은 길(propose)로 · 유형 🔍 구조 · 크기 바닥 그대로 · 1시간 기록 · 도현 말풍선', async () => {
  reset(); liveSt();
  const a = await engine();
  const out = await meeting(a, [
    teamRow('KRW-AAA'),                                     // 살 만함 (세기 1)
    teamRow('KRW-BBB', { rk: { buy: 75, r15: 0.5, vw: -1 } }), // 살 만함 (세기 1.24 → 먼저)
    teamRow('KRW-CCC', { rk: { buy: 75, r15: 1.8 } }),       // 손해 쪽도 맞음
    teamRow('KRW-TOP', { total: 1.5 }),                      // 문턱 위 (판정 안 함)
  ]);
  assert.equal(out, 'buy');
  assert.equal(a.e.st.positions.length, 1); const p = a.e.st.positions[0];
  assert.equal(p.market, 'KRW-BBB'); assert.equal(p.via, 'rescue'); assert.equal(p.noCal, true);
  assert.ok(a.said.some(t => t.startsWith('ZEN|🔍 구조 매수: BBB 점수 0.4점은 문턱(1) 아래')), a.said.join('\n'));
  // 기록: 문턱 아래 줄에만 rs (같은 판정) · 문턱 위는 그대로
  const ps = Object.fromEntries(J.preds().map(x => [x.market, x]));
  assert.deepEqual(ps['KRW-AAA'].rs, { v: 1, rv: 1, s: 1, f: ['buy_hi'] });
  assert.deepEqual(ps['KRW-BBB'].rs, { v: 1, rv: 1, s: 1.24, f: ['buy_hi', 'vwap_lo'] });
  assert.equal(ps['KRW-CCC'].rs.v, 0); assert.equal(ps['KRW-TOP'].rs, undefined);
  assert.deepEqual(ps['KRW-AAA'].ip, { v: 'B', P: 0, C: 0, pv: 1 }, '다른 칸은 그대로');
  assert.equal(R.rescueState().buys.length, 1);
  // 크기: 회의 점수가 ⭐ 미만 ×0.5 (평소 바닥 규칙 그대로) · 평소 손절·목표 계획
  assert.ok(a.said.some(t => t.startsWith('GUARD|크기 조정') && t.includes('회의 점수 0.4점이 ⭐ 기준') && t.includes('×0.5')), a.said.join('\n'));
  assert.ok(p.cost > 0 && p.stop < p.entry && p.target > p.entry);
  const { Engine } = await import('../../app/js/engine.js');
  assert.equal(Engine.prototype.rescueStep, R.methods.rescueStep);
  // 같은 회의 다음 (rsNow 는 한 번 쓰면 비움)
  assert.equal(await a.e.rescueStep(meet([]), snap), null);
  // 1시간 2번까지
  reset(); liveSt({ buys: [Date.now() - 10 * 60e3, Date.now() - 50 * 60e3] });
  const b = await engine();
  assert.equal(await meeting(b, [teamRow('KRW-AAA')]), null); assert.equal(b.e.st.positions.length, 0);
  assert.ok(b.logs.some(t => /1시간 2번을 다 씀/.test(t)), b.logs.join('\n'));
  reset(); liveSt({ buys: [Date.now() - 70 * 60e3, Date.now() - 80 * 60e3] });
  const c = await engine();
  assert.equal(await meeting(c, [teamRow('KRW-AAA')]), 'buy'); assert.equal(R.rescueState().buys.length, 3);
});

test('🔍↔🎲 v172 합치기: 회의가 못 본 손절 위험 낮은 후보(lr)는 구조 매수 안 함 (회의 몫) · 🛑 브레이크면 lr 없음', async () => {
  reset(); liveSt();
  const a = await engine();
  const asked = [];
  a.e.simLowLet = (b, need, sn) => { asked.push([b.market, need, sn === snap]); return b.market === 'KRW-BBB'; };
  const res = { ...meet([{ market: 'KRW-AAA', total: 0.4 }, { market: 'KRW-BBB', total: 0.4 }]), need: 1 };
  const rec = a.e.rescueRec(res, snap);
  rec(teamRow('KRW-BBB', { rk: { buy: 75, r15: 0.5, vw: -1 } })); // 세기 1.24 → 먼저지만 lr
  rec(teamRow('KRW-AAA'));
  assert.deepEqual(a.e.rsNow.rows.map(x => [x.m, x.lr]), [['KRW-BBB', 1], ['KRW-AAA', undefined]]);
  assert.deepEqual(asked[0], ['KRW-BBB', 1, true]);
  assert.equal(await a.e.rescueStep(res, snap), 'buy');
  assert.equal(a.e.st.positions[0].market, 'KRW-AAA', 'lr 후보는 건너뜀');
  // 🛑 브레이크 (res.bar) → lr 묻지도 않음
  reset(); liveSt();
  const b = await engine(); let n = 0;
  b.e.simLowLet = () => { n++; return true; };
  const rec2 = b.e.rescueRec({ ...res, need: 1.5, bar: { add: 0.5 } }, snap);
  rec2(teamRow('KRW-BBB'));
  assert.equal(n, 0); assert.equal(b.e.rsNow.rows[0].lr, undefined);
});

test('🔍 실전 막기: 🔍 검사팀 안 사기·대기 · 보유 · 결재 대기 · 대기 작전 · 스테이블 · 버전 · 그림자/끔 · 직접 주문 · 스윙 · 유형 쉼 · 막기(block) · 늦음', async () => {
  const cases = [
    ['🔍 검사팀 안 사기', {}, () => {}, [teamRow('KRW-AAA', { ip: { v: 'N', P: 0, C: 1, pv: 1 } })], null],
    ['🔍 검사팀 🪝 대기', {}, () => {}, [teamRow('KRW-AAA', { ip: { v: 'W', P: 0, C: 1, pv: 1 } })], null],
    ['스테이블', {}, () => {}, [teamRow('KRW-USDT')], null],
    ['손절·목표 없음', {}, () => {}, [teamRow('KRW-AAA', { sp: undefined, tp: undefined })], null],
    ['보유', {}, e => { e.st.positions = [{ market: 'KRW-AAA', qty: 1, entry: 1000, cost: 1000, stop: 990, target: 1012, openedAt: Date.now(), mode: 'dry' }]; }, [teamRow('KRW-AAA')], null],
    ['결재 대기', {}, e => { e.st.pending = { market: 'KRW-ZZZ', createdAt: Date.now(), expiresAt: Date.now() + 6e5 }; }, [teamRow('KRW-AAA')], null],
    ['대기 작전', {}, e => { e.st.waits = [{ market: 'KRW-AAA', expiresAt: Date.now() + 6e5 }]; }, [teamRow('KRW-AAA')], null],
    ['⚙ 그림자', { rescueBuy: 'shadow' }, () => {}, [teamRow('KRW-AAA')], null],
    ['⚙ 끔', { rescueBuy: 'off' }, () => {}, [teamRow('KRW-AAA')], null],
    ['직접 주문', { mode: 'hand' }, () => {}, [teamRow('KRW-AAA')], null],
    ['스윙', { style: 'swing' }, () => {}, [teamRow('KRW-AAA')], null],
    ['살 만함 아님', {}, () => {}, [teamRow('KRW-AAA', { rk: { buy: 50 } })], null],
    ['아직 그림자', {}, () => liveSt({ mode: 'shadow' }), [teamRow('KRW-AAA')], null],
    ['유형 쉼', {}, () => S.save('entryOff', { rescue: { until: Date.now() + 3600e3, why: '최근 5건 평균 −0.8%' } }), [teamRow('KRW-AAA')], 'entryoff'],
    ['업비트 공지 (block)', {}, e => { e.st.upBlock = { 'KRW-AAA': Date.now() + 3600e3 }; }, [teamRow('KRW-AAA')], 'block'],
    ['정리 시간 (block)', {}, e => { e.ph = () => ({ phase: 'flatten', minutesLeft: 5, end: 1260, kst: { date: e.st.day.date, min: 1255 } }); }, [teamRow('KRW-AAA')], 'block'],
    // 🤖 오토 모드: 회의가 방금 마지막 1번을 썼으면 멈춤 · 고른 코인만 (⚡ fastNo 와 같은 한도)
    ['오토 모드 횟수 다 씀', {}, e => { e.st.auto = { on: true, coins: [], maxBuys: 1, bought: 1, untilMs: null, minConf: 0, startedAt: Date.now() }; }, [teamRow('KRW-AAA')], null],
    ['오토 모드 고른 코인 아님', {}, e => { e.st.auto = { on: true, coins: ['BBB'], maxBuys: 3, bought: 0, untilMs: null, minConf: 0, startedAt: Date.now() }; }, [teamRow('KRW-AAA')], null],
  ];
  for (const [why, o, prep, rows, want] of cases) {
    reset(); liveSt();
    const a = await engine(1000, o);
    prep(a.e);
    const pos0 = a.e.st.positions.length;
    assert.equal(await meeting(a, rows), want, why);
    assert.equal(a.e.st.positions.length, pos0, why);
    assert.ok(!a.said.some(t => t.startsWith('ZEN|🔍 구조 매수: ') && t.includes('넘깁니다')) || want === 'block', why);
    if (want === 'block') assert.ok(a.said.some(t => t.startsWith('GUARD|매수 제안을 막았습니다')), why);
    if (want === 'entryoff') assert.ok(a.said.some(t => t.includes("'🔍 구조' 매수가 최근 5건 평균 −0.8%라 쉬는 중")), a.said.join('\n'));
    if (why === '⚙ 끔') assert.equal(J.preds()[0].rs, undefined, '⚙ 끔: 판정도 안 붙임 (예전 기록 그대로)');
    if (why === '오토 모드 횟수 다 씀') { assert.ok(a.logs.some(t => /오토 모드 매수 1번을 다 씀/.test(t)), a.logs.join('\n')); assert.equal(a.e.st.auto.bought, 1, '한도를 넘겨 안 삼'); }
    if (why === '오토 모드 고른 코인 아님') assert.ok(a.logs.some(t => /오토 모드에서 고른 코인이 아님/.test(t)), a.logs.join('\n'));
    if (why === '⚙ 그림자' || why === '🔍 검사팀 안 사기') assert.equal(J.preds()[0].rs.v, 1, `${why}: 판정 기록은 계속 (그림자)`);
  }
  // 🤖 오토 모드 1번 한도: 남아 있으면 삼(1/1) → 같은 회의 다음 회의는 안 삼
  reset(); liveSt();
  const au = await engine();
  au.e.st.auto = { on: true, coins: ['AAA', 'BBB'], maxBuys: 1, bought: 0, untilMs: null, minConf: 0, startedAt: Date.now() };
  assert.equal(await meeting(au, [teamRow('KRW-AAA')]), 'buy'); assert.equal(au.e.st.auto.bought, 1);
  assert.equal(await meeting(au, [teamRow('KRW-BBB')]), null); assert.equal(au.e.st.auto.bought, 1); assert.deepEqual(au.e.st.positions.map(p => p.market), ['KRW-AAA']);
  // 다른 버전 판정은 안 삼 (새 버전으로 바뀐 직후)
  reset(); liveSt();
  const v = await engine();
  v.e.rsNow = { rows: [{ m: 'KRW-AAA', rs: { v: 1, rv: 0, s: 1 }, ip: { v: 'B' }, sp: 0.7, tp: 1.2, total: 0.4, need: 1 }] };
  assert.equal(await v.e.rescueStep(meet([]), snap), null);
  // 늦음: 회의 사이 +2% 오르면 맛보기처럼 접음 (기다리기 작전 안 만듦)
  reset(); liveSt();
  const l = await engine(1020);
  assert.equal(await meeting(l, [teamRow('KRW-AAA')]), 'late');
  assert.ok(l.said.some(t => t.includes('🔍 구조 매수는 접습니다')), l.said.join('\n')); assert.equal(l.e.st.waits.length, 0);
  assert.equal(R.rescueState().buys.length, 0, '못 샀으면 1시간 횟수에 안 셈');
  // 막힌 후보 다음 후보 (보유 → 다음 것)
  reset(); liveSt();
  const n = await engine();
  n.e.st.positions = [{ market: 'KRW-BBB', qty: 1, entry: 1000, cost: 1000, stop: 990, target: 1012, openedAt: Date.now(), mode: 'dry' }];
  assert.equal(await meeting(n, [teamRow('KRW-AAA'), teamRow('KRW-BBB', { rk: { buy: 75, vw: -1 } })]), 'buy');
  assert.deepEqual(n.e.st.positions.map(p => p.market), ['KRW-BBB', 'KRW-AAA']);
});

test('🔍 회의·매매로 안 던짐: 망가진 저장값·후보·화면 · 엔진 연결은 기록 함수 바꿔 끼우기 + 회의 매수 뒤 한 번', async () => {
  reset();
  S.save(R.RESCUE_KEY, 'garbage');
  assert.equal(R.rescueState(), null);
  const ctx = { cfg: { rescueBuy: 'auto', style: 'scalp' } };
  assert.equal(R.methods.rescueRec.call(ctx, {}, {}), null, '200묶음 전: 예전 기록 함수 그대로');
  assert.equal(ctx.rsNow, null);
  liveSt();
  const rec = R.methods.rescueRec.call(ctx, {}, {});
  let hits = 0;
  rec({ get src() { if (!hits++) throw new Error('boom'); return 'TEAM'; }, at: iso(T0), market: 'KRW-A', total: 0.4, need: 1, rk: { buy: 75 } }); // 판정 중에만 터짐
  assert.equal(J.preds().length, 1, '판정이 터져도 줄은 기록'); assert.equal(J.preds()[0].src, 'TEAM'); assert.equal(J.preds()[0].rs, undefined, '판정만 빠짐');
  assert.equal(ctx.rsNow.rows.length, 0);
  assert.equal(await R.methods.rescueStep.call({ rsNow: { rows: [{ rs: { v: 1, rv: 1 } }] }, get cfg() { throw new Error('cfg'); } }, {}, {}), null);
  assert.equal(await R.methods.rescueStep.call({ cfg: { rescueBuy: 'auto', style: 'scalp' }, rsNow: { rows: [{ m: 'KRW-A', rs: { v: 1, rv: 1 } }] }, st: null, ui: {} }, {}, null), null);
  const src = read('js/engine.js');
  assert.match(src, /const recTeam = this\.rescueRec\?\.\(res, snap\) \|\| J\.recordPrediction;/);
  assert.match(src, /for \(const b of res\.board\.filter\(x => !x\.pre\)\) \{ const tt = [^;]+; recTeam\(\{ at, market: b\.market/);
  assert.match(src, /await this\.buyStep\(res, meet, tp\);\n\s+try \{ await this\.rescueStep\?\.\(res, snap\); \} catch/);
  assert.match(read('js/engine-shadow.js'), /'rescue'/, '회의 가격 대기 작전으로 안 바꿈');
  assert.ok(read('sw.js').includes("'js/rescue.js'"));
  assert.match(read('index.html'), /name="rescueBuy"/); assert.match(read('index.html'), /id="rescuecard"/);
  assert.equal(S.DEFAULT_SETTINGS.rescueBuy, 'auto');
  assert.equal(J.ENTRY_LABEL.rescue, '🔍 구조 매수');
});

test('🔍 카드 · 📸 한 줄: ⚙ 끔 · 모으는 중 · 그림자(증명 진행) · 실전(되돌리기 · 실제 거래) · 깨진 값 없음', () => {
  reset();
  const now = T0 + 20 * DAY;
  const off = R.rescueCard([], { rescueBuy: 'off' }, now, '', []);
  assert.match(off, /⚙ 꺼짐/); assert.doesNotMatch(off, bad);
  assert.deepEqual(R.rescueKit({ rescueBuy: 'off' }, [], now), ['⚙ 끔', '']);
  const col = R.rescueCard(world(50, false), cfgA, now, '', []);
  assert.match(col, /기록 모으는 중/); assert.match(col, /50\/150/); assert.doesNotMatch(col, bad);
  assert.deepEqual(R.rescueKit(cfgA, world(50, false), now), ['모으는 중', '문턱 아래 50/150묶음']);
  // 그림자 · 오늘 판정 · 증명
  save0({ day: I.kstDay(now), looks: 1, hist: [{ at: T0, k: 'new', rv: 1, why: '문턱 아래 200묶음으로 규칙 3개 맞춤 (그림자부터)' }] });
  const today = [rsRow(now - 3600e3, null, { ip: { v: 'N' } }), rsRow(now - 7200e3, null, {}, { v: 0 })];
  const list = [...withRef(proven()), ...today];
  const sh = R.rescueCard(list, cfgA, now, '✓ 메모', []);
  for (const s of ['👻 그림자', 'v1', '규칙 3개 (이득 쪽 2 · 손해 쪽 1)', '오늘 문턱 아래 판정 2건 · 살 만함 1건', '다인 안 사기·대기 1건은 안 삼', '30/30', '15/8일', '연속 통과 1/2', '✓ 같은 날 나머지 문턱 아래보다 +', '(15/8일 · t ', '1%p ≈ 459원', 'rescue-recal', '✓ 메모', '오토 모드 횟수·고른 코인 그대로']) assert.ok(sh.includes(s), s);
  assert.doesNotMatch(sh, bad);
  // 비교할 날이 없으면 ✓ 대신 — (비교를 안 했는데 통과로 보이지 않게)
  const noRef = R.rescueCard([...proven(), ...today], cfgA, now, '', []);
  assert.ok(noRef.includes('— 같은 날 나머지 문턱 아래와 비교할 날 모자람 (0/8일)'), noRef); assert.ok(!noRef.includes('✓ 같은 날 나머지'));
  // 1%p ≈ 원: 🔍 검사팀과 같은 krwPerPct (같은 모드 최근 거래 · 5건↑) — 고정 459원이 아님
  const tl1k = many(6, i => ({ via: 'meet', mode: 'dry', pnl: 1000 * (i % 2 ? 1 : -1) * (1 + i), pct: (i % 2 ? 1 : -1) * (1 + i) }));
  assert.equal(I.krwPerPct({ mode: 'dry' }, tl1k), 1000);
  const k1 = R.rescueCard(list, { ...cfgA, mode: 'dry' }, now, '', tl1k), g1 = R.rescueProof(R.rescueRows(list, 1), R.rescueRows(list, 1, null, 0), 1000);
  assert.ok(k1.includes('1%p ≈ 1,000원'), k1); assert.ok(k1.includes(`≈ +${g1.krw}원/건`), k1); assert.equal(g1.krw, Math.round(g1.mean * 1000));
  const k = R.rescueKit(cfgA, list, now);
  assert.equal(k[0], '👻 그림자'); assert.match(k[1], /^v1 · 30\/30묶음 · 15\/8일 · t \d/);
  // 실전 · 실제 거래 · ⚙ 그림자 표시
  save0({ mode: 'live', since: now - 2 * DAY, looks: 2, day: I.kstDay(now), buys: [now - 600e3] });
  const tl = [{ via: 'rescue', mode: 'dry', pnl: 1200, pct: 0.8 }, { via: 'rescue', mode: 'dry', pnl: -500, pct: -0.4 }, { via: 'rescue', mode: 'live', pnl: 9999, pct: 3 }, { via: 'meet', mode: 'dry', pnl: 7, pct: 1 }];
  const lv = R.rescueCard(list, { ...cfgA, mode: 'dry' }, now, '', tl);
  for (const s of ['✓ 실전', '실전 최근 14일', "실제 '🔍 구조' 거래", '2건', '이긴 비율 50%', '+700원', '1/2']) assert.ok(lv.includes(s), s);
  assert.doesNotMatch(lv, bad);
  assert.match(R.rescueCard(list, { rescueBuy: 'shadow', style: 'scalp' }, now, '', tl), /⚙ 그림자라 실제로는 안 삼/);
  assert.deepEqual(R.rescueKit(cfgA, list, now).slice(0, 1), ['✓ 실전']);
  assert.equal(R.rescueKit({ rescueBuy: 'shadow', style: 'scalp' }, list, now)[0], '증명됨 (⚙ 그림자)');
  assert.equal(R.rescueKit({ rescueBuy: 'auto', style: 'swing' }, list, now)[0], '증명됨 (⚡스캘핑에서만)');
  // 규칙 0개 · 망가진 기록
  save0({ rules: [], day: I.kstDay(now) });
  const z = R.rescueCard([null, { src: 'TEAM' }, ...list], cfgA, now, '', []);
  assert.match(z, /규칙 0개예요/); assert.doesNotMatch(z, bad);
  // 📸 장치 줄
  S.save('preds', list);
  const rows = Object.fromEntries(kitRows({ ...S.DEFAULT_SETTINGS, mode: 'dry', style: 'scalp' }, {}).map(r => [r[3], r]));
  assert.equal(rows.rescue[0], '🔍 구조 매수'); assert.equal(rows.rescue[1], '👻 그림자');
});
