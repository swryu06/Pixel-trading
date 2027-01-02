// 🎯 v179 기대 수익 관문: 점수 합계 ↔ 기준 대신 "비용 뺀 기대 수익" (그림자 → 엄격한 증명 뒤 열림)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const E = await import('../../app/js/evgate.js');
const { runResearch } = await import('../../app/js/agents.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

// ── 모의 점수판 (재현되는 난수) ────────────────────────────────────────────
const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const gauss = r => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
const D0 = '2026-11-01', T0 = Date.parse(D0 + 'T00:00:00+09:00');
// sig: 김프(kpm) 1표준편차당 xr · base: 평균 · 합계(total)는 xr 과 무관 (지금 기준이 돈과 안 맞는 세계)
function world({ days = 30, perDay = 60, sig = 0, base = -0.1, noise = 0.9, seed = 1, ai0 = 0 } = {}) {
  const R = rng(seed), out = [];
  for (let d = 0; d < days; d++) for (let i = 0; i < perDay; i++) {
    const t = T0 + d * 86400e3 + Math.floor(R() * 86400e3), parts = { TARO: Math.round(gauss(R)), DIANA: Math.round(gauss(R)), NOVA: Math.round(gauss(R) * 0.6), LEVI: 0, VIBE: Math.round(gauss(R) * 0.5), TAPE: Math.round(gauss(R)), Q: +R().toFixed(2) };
    const total = +(parts.TARO + parts.DIANA + parts.NOVA + parts.VIBE + parts.TAPE + parts.Q * 0.5).toFixed(2), kpm = +gauss(R).toFixed(2);
    const xr = Math.max(-2, Math.min(2.5, base + sig * kpm + noise * gauss(R)));
    out.push({ src: 'TEAM', at: new Date(t).toISOString(), market: 'KRW-C' + Math.floor(R() * 40), total, need: 1.5, needBase: 1.5, parts, rk: { kpm, am: +gauss(R).toFixed(2) }, pn: Math.round(R() * 60), v24: +(R() * 500).toFixed(1), xr: +xr.toFixed(3), ...(R() < ai0 ? { ai0: 1 } : {}) });
  }
  return out.sort((a, b) => (a.at < b.at ? -1 : 1));
}
const NOW = Date.parse('2026-12-15T12:00:00+09:00');
// 날짜마다 하루 한 번 확인 (다시 배울 때 고른 문턱으로) → 처음 열린 날
function replay(list) {
  const recs = E.evWalk(list, NOW); let s = {}, opened = null;
  for (let k = 1; k <= recs.length; k++) { const sl = recs.slice(0, k), r = E.evStep(s, sl, E.chooseThr(sl), NOW); s = r.s; if (r.change?.kind === 'open' && !opened) opened = { k, ...r.change }; }
  return { recs, opened, s };
}
const fmt = T => [`앞으로 걷기 ${T.D}일 · 하루 거래 · 승률 · 평균 · t`, `  지금 기준      ${T.bar.perDay}/일 · ${T.bar.win}% · ${T.bar.mean}% · t ${T.bar.t}`, ...T.rows.map(r => `  기대 ≥ ${String(r.th).padEnd(5)}  ${r.perDay}/일 · ${r.win}% · ${r.mean}% · t ${r.t}   (순수 기대 ≥ 문턱: ${r.pure.perDay}/일 · ${r.pure.win}% · ${r.pure.mean}%)`), `  보류될 것      ${T.hold.perDay}/일 · ${T.hold.win}% · ${T.hold.mean}%`].join('\n');

// ── 엿보기 없음 ───────────────────────────────────────────────────────────
test('🎯 앞으로 걷기: 날짜 d 예측은 d 시작 1.5시간 전까지 채점된 줄만 씀 (그 뒤 줄 xr 을 바꿔도 예측 그대로)', () => {
  const list = world({ days: 12, sig: 0.4, seed: 3 }), rows = E.evRows(list), d = '2026-11-10';
  const cut = Date.parse(d + 'T00:00:00+09:00') - E.EV.gapH * 3600e3;
  const m1 = E.trainBefore(rows, d), ev1 = rows.filter(r => r.d === d).map(r => E.evPredict(m1, r.x));
  const rows2 = rows.map(r => (r.t >= cut ? { ...r, y: r.y > 0 ? -2 : 2.5 } : r)); // 미래(와 그날 직전 1.5시간) 결과를 뒤집음
  const m2 = E.trainBefore(rows2, d), ev2 = rows2.filter(r => r.d === d).map(r => E.evPredict(m2, r.x));
  assert.ok(m1 && ev1.length > 20); assert.deepEqual(ev2, ev1);
  // 한 줄이라도 그 전 줄을 바꾸면 달라짐 (위 검사가 헛돌지 않음)
  const rows3 = rows.map(r => (r.t < cut && r.t > cut - 3 * 86400e3 ? { ...r, y: -r.y } : r)), m3 = E.trainBefore(rows3, d);
  assert.notDeepEqual(rows3.filter(r => r.d === d).map(r => E.evPredict(m3, r.x)), ev1);
  // 회의 때 남긴 ev(실전 예측)가 있으면 그 값 그대로 (다시 예측 안 함)
  const L2 = list.map(p => (p.at.startsWith('2026-11-09') || Date.parse(p.at) >= Date.parse('2026-11-10T00:00:00+09:00') && Date.parse(p.at) < Date.parse('2026-11-11T00:00:00+09:00') ? { ...p, ev: 5 } : p));
  const R = E.evDay(E.evRows(L2), d);
  assert.equal(R.lv, R.wf + R.lv); assert.equal(R.wf, 0);
  assert.ok(E.EV.thrs.every(th => R.g[String(th)][0] === R.b[0] || R.g[String(th)][0] >= R.b[0]), '모두 기대 5% → 관문 묶음 ⊇ 기준 묶음');
});
test('🎯 첫 날들: 배울 줄이 모자라면(80줄 미만) 그날은 예측 없음 → 그날 기록 없음 (지금 기준과 짝이 안 맞는 날을 안 셈)', () => {
  const list = world({ days: 3, perDay: 30, seed: 5 }), recs = E.evWalk(list, NOW);
  assert.ok(recs.length <= 1, `${recs.length}`); // 첫날 30줄 · 둘째 날 60줄 (−1.5시간) → 셋째 날부터
});

// ── 같은 코인 60분 안은 한 번 ─────────────────────────────────────────────
test('🎯 묶음: 같은 코인 60분 안 재회의는 첫 번만 · 61분 · 다른 코인은 따로 · 묶음은 묶음(기준·문턱)마다', () => {
  const t = Date.parse('2026-11-05T10:00:00+09:00'), row = (m, min, y, ev, pass) => ({ t: t + min * 60e3, m, y, ev, pass, live: true });
  const R = E.summarizeEvDay([row('KRW-A', 0, 1, 0.3, true), row('KRW-A', 30, -1, 0.3, true), row('KRW-A', 61, 0.5, 0.3, true), row('KRW-B', 10, -0.5, -0.2, true), row('KRW-C', 0, 0.2, 0.08, false)]);
  assert.deepEqual(R.b.slice(0, 2), [3, 1]); // A(0) · A(61) · B → 1 + 0.5 − 0.5
  assert.equal(R.b[3], 2); // 이긴 것 2
  assert.deepEqual(R.h.slice(0, 2), [1, -0.5]); // 기준 넘었지만 기대 < 0 → B (보류될 것)
  assert.deepEqual(R.g['0.1'].slice(0, 2), [2, 1.5]); // 기대 ≥ 0.1 (A·A61) + 기준 넘고 기대 ≥ 0 (A) · C(0.08) 는 기준 아래 · 문턱 미달
  assert.deepEqual(R.g['0'].slice(0, 2), [3, 1.7]); // + C (기대 0.08 ≥ 0)
  assert.deepEqual(R.e['0.05'].slice(0, 2), [3, 1.7]);
  // 뺀 줄: AI 직원이 안 본 줄(ai0) · 만료 · TEAM 아님 · 합계 없음
  const L = [{ src: 'TEAM', at: '2026-11-05T01:00:00Z', market: 'KRW-A', total: 2, need: 1.5, xr: 1, ai0: 1 }, { src: 'TEAM', at: '2026-11-05T01:00:00Z', market: 'KRW-B', total: 2, need: 1.5, xr: 1, expired: 1 }, { src: 'SIM', at: '2026-11-05T01:00:00Z', market: 'KRW-C', total: 2, xr: 1 }, { src: 'TEAM', at: '2026-11-05T01:00:00Z', market: 'KRW-D', need: 1.5, xr: 1 }, { src: 'TEAM', at: '2026-11-05T01:00:00Z', market: 'KRW-E', total: 1, need: 1.5, xr: null }];
  assert.deepEqual(E.evRows(L).map(r => [r.m, r.y, r.pend, r.pass]), [['KRW-E', null, true, false]]);
});

// ── 우연 (신호 없음) → 거의 안 열림 · 진짜 신호 → 열림 ──────────────────────
test('🎯 우연: 숫자와 결과가 무관한 세계 60번 × 30일 → 열림 ≤ 5% (엄격한 t · 2번 연속 · 승률·거래 수 조건)', () => {
  let o = 0; const N = 60;
  for (let i = 0; i < N; i++) if (replay(world({ sig: 0, base: i % 2 ? -0.1 : 0, seed: 100 + i })).opened) o++;
  assert.ok(o / N <= 0.05, `열림 ${o}/${N}`);
});
test('🎯 힘: 김프가 정말 돈과 맞는 세계 (kpm 1표준편차 = +0.5%) → 열림 · 거래 수 ×1.5↑ · 승률 ≥ 지금 기준 · 표 출력', () => {
  let o = 0; const N = 6; let shown = false;
  for (let i = 0; i < N; i++) {
    const r = replay(world({ sig: 0.5, seed: 200 + i }));
    if (r.opened) { o++; assert.ok(r.opened.perDay >= 1.5 * r.opened.perDayB - 1e-9); assert.ok(r.opened.win >= r.opened.winB); assert.ok(r.opened.k >= E.EV.minDays); }
    if (!shown) { shown = true; console.log('[v179 모의 · 신호 있음]\n' + fmt(E.evTable(r.recs))); }
  }
  assert.ok(o >= N - 1, `열림 ${o}/${N}`);
  const r0 = replay(world({ sig: 0, seed: 7 })); console.log('[v179 모의 · 신호 없음]\n' + fmt(E.evTable(r0.recs)));
});
test('🎯 ai0 줄(AI 직원이 안 본 후보)은 배우기·표·증명 어디에도 안 들어감', () => {
  const a = world({ days: 14, sig: 0.4, seed: 9 }), b = a.map((p, i) => (i % 3 ? p : { ...p, ai0: 1, xr: 2.5, total: 9 }));
  const T = E.evTable(E.evWalk(b, NOW)), T2 = E.evTable(E.evWalk(a.filter((p, i) => i % 3), NOW));
  assert.deepEqual(T, T2);
});

// ── 회의: 열렸을 때만 · 기준 넘었는데 기대 < 0 → 보류 · 기준 아래 기대 ≥ 문턱 → 회의 ─────
test('🎯 판정: 열림 + 기준 넘음 + 기대 < 0 → 보류 · 기준 아래 + 기대 ≥ 문턱 → 회의 · 닫힘이면 아무것도 안 바뀜', () => {
  assert.equal(E.evAct(-0.01, true, 0.05, true), 'hold');
  assert.equal(E.evAct(0, true, 0.05, true), null);
  assert.equal(E.evAct(0.05, false, 0.05, true), 'in');
  assert.equal(E.evAct(0.049, false, 0.05, true), null);
  for (const [ev, pass] of [[-1, true], [1, false]]) assert.equal(E.evAct(ev, pass, 0.05, false), null);
  assert.equal(E.evAct(null, true, 0.05, true), null);
  // evBoard: ⚙ 끔 → null · 모델 없음 → null · 그림자 → 기록(ev·w)만 · 자동 + 열림 → act
  const m = E.evTrain(E.evRows(world({ days: 10, sig: 0.5, seed: 11 })));
  const board = [{ market: 'KRW-A', total: 3, parts: { TARO: 1 }, }, { market: 'KRW-B', total: 0.2, parts: {} }, { market: 'KRW-C', total: 5, ai0: 1, parts: {} }];
  const picks = [{ market: 'KRW-A', ticker: { value24hKRW: 1e10 } }, { market: 'KRW-B', ticker: {}, kp: { pm: 3 } }];
  assert.equal(E.evBoard({ evGate: 'off' }, board, picks, { need: 1.5, needBase: 1.5, m }), null);
  assert.equal(E.evBoard({}, board, picks, { need: 1.5, needBase: 1.5, m: null }), null);
  const sh = E.evBoard({ evGate: 'shadow' }, board, picks, { need: 1.5, needBase: 1.5, m: { ...m, th: 0.05 }, st: { g: { open: true, th: 0.05 } } });
  assert.equal(sh.open, false); assert.ok(!sh.map.has('KRW-C'), 'ai0 는 예측 안 함'); assert.ok([...sh.map.values()].every(x => x.act === null && Number.isFinite(x.ev)));
  const au = E.evBoard({}, board, picks, { need: 1.5, needBase: 1.5, m: { ...m, th: 0.05 }, st: { g: { open: true, th: 0.05, mode: 'auto' } } });
  assert.equal(au.open, true); assert.equal(au.size, E.EV.stageX);
  for (const [k, x] of au.map) assert.equal(x.act, E.evAct(x.ev, k === 'KRW-A', 0.05, true));
});

const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null });
const PICKS = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000)];
function fakeLLM(script, picks) {
  const calls = [];
  return { calls, async ask(q) {
    const { who } = q; calls.push(who);
    const items = picks.map((p, i) => ({ market: p.market, score: [2, 1][i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
    let j;
    if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
    else if (who === 'BULL' || who === 'BEAR') return { text: `${who} 의견`, json: null };
    else j = script[who].shift();
    return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
  } };
}
const ZEN = v => ({ verdict: v, conviction: 60, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: [] });
const PLAN = { stop_price: 980, target_price: 1030, size_pct: 50, rationale: '', summary: '계획' };
const BUY = { decision: 'BUY', confidence: 80, summary: '산다' };
const ctx = (extra = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, wgtKeep: 'off', stfPlan: 'off', codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 2 }, snap: { picks: PICKS, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-20', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, ...extra,
});
const io = () => { const said = []; return { said, busy() {}, say: (a, t) => said.push([a, t]), note() {}, recall: () => [] }; };
const fakeGate = spec => (board, regime, need) => ({ map: new Map(board.map(b => [b.market, { ev: spec[b.market]?.ev ?? 0.01, w: 1, act: spec[b.market]?.act ?? null }])), th: 0.05, open: true, mode: 'auto', size: 0.5 });

test('🎯 회의: 기준 넘은 1등이 기대 < 0 → 보류 · 2등을 심사해 삼 · 점수판에 ev·evA · 보류 이유 · ⭐ 추가 심사도 안 함', async () => {
  mem.clear();
  const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS), o = io();
  const r = await runResearch(llm, ctx({ evGate: fakeGate({ 'KRW-AAA': { ev: -0.2, act: 'hold' } }) }), o);
  assert.equal(r.decision, 'BUY'); assert.equal(r.market, 'KRW-BBB');
  const a = r.board.find(b => b.market === 'KRW-AAA');
  assert.ok(a.total >= r.need); assert.equal(a.ev, -0.2); assert.equal(a.evA, 'hold');
  assert.match(r.notes['KRW-AAA'], /기대 수익 -0\.2% < 0 → 보류/);
  assert.ok(o.said.some(([w, t]) => w === 'ZEN' && /🎯 에이 .*보류합니다/.test(t)));
  assert.deepEqual(r.evg, { th: 0.05, open: true, mode: 'auto' });
  assert.ok(!r.evIn, '기준 넘은 후보는 관문 후보 아님');
});
test('🎯 회의: 모두 기준 아래 (예전이면 토론 없이 관망) · 기대 ≥ 문턱 후보만 회의에 → r.evIn · 대기 작전 없음 · 관문 없으면 예전 그대로 관망', async () => {
  const W0 = Object.fromEntries(['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'].map(a => [a, { n: 20, w: 0 }]));
  mem.clear();
  const llm0 = fakeLLM({}, PICKS), r0 = await runResearch(llm0, ctx({ weights: W0 }), io());
  assert.equal(r0.reason, 'weak'); assert.ok(!llm0.calls.includes('ZEN'));
  mem.clear();
  const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS), o = io();
  const r = await runResearch(llm, ctx({ weights: W0, evGate: fakeGate({ 'KRW-BBB': { ev: 0.3, act: 'in' } }) }), o);
  assert.equal(r.decision, 'BUY'); assert.equal(r.market, 'KRW-BBB'); assert.equal(r.evIn, 1); assert.equal(r.wait, null);
  assert.ok(r.board.find(b => b.market === 'KRW-BBB').total < r.need);
  assert.ok(o.said.some(([w, t]) => w === 'ZEN' && /🎯 비비 .*기대 수익 0\.3% ≥ 문턱 0\.05%.*크기 ×0\.5/.test(t)));
  assert.match(r.notes['KRW-BBB'], /^🎯 기대 수익 0\.3% · /);
  // 그림자 (act 없음) → 예전과 같은 관망 · ev 는 점수판에 남음
  mem.clear();
  const llm2 = fakeLLM({}, PICKS), r2 = await runResearch(llm2, ctx({ weights: W0, evGate: (b) => ({ map: new Map(b.map(x => [x.market, { ev: 0.3, w: 1, act: null }])), th: 0.05, open: false, mode: 'shadow', size: 1 }) }), io());
  assert.equal(r2.reason, 'weak'); assert.ok(r2.board.every(b => b.ev === 0.3 && b.evW === 1 && !b.evA));
  // 관문 함수가 터져도 예전 그대로
  mem.clear();
  const r3 = await runResearch(fakeLLM({}, PICKS), ctx({ weights: W0, evGate: () => { throw new Error('x'); } }), io());
  assert.equal(r3.reason, 'weak'); assert.ok(!r3.evg);
});

// ── 열기 · 시험 기간 크기 · 자동 닫기 ────────────────────────────────────────
const dayRec = (d, b, g, a = g) => ({ d, r: { b, g: Object.fromEntries(E.EV.thrs.map(th => [String(th), g])), a: Object.fromEntries(E.EV.thrs.map(th => [String(th), a])), e: {}, h: [0, 0, 0, 0], lv: 1, wf: 0 } });
const dN = k => new Date(Date.parse('2026-11-01T00:00:00Z') + k * 86400e3).toISOString().slice(0, 10);
// 하루: 기준 묶음 2개 (승률 50% · 평균 0) · 관문 묶음 4개 (평균 m · 승률 75%)
const good = (k, m = 0.3) => dayRec(dN(k), [2, 0, 1, 1], [4, +(4 * m + (k % 3) * 0.05).toFixed(3), 4 * (m * m + 0.04), 3]);
test('🎯 증명: 8일↑ · 30묶음↑ · 평균 + · t ≥ 기준 · 승률 ≥ 지금 · 하루 거래 ×1.5↑ · 2번 연속 → 열림 (시험 기간 ×0.5)', () => {
  let s = {}; const recs = [];
  for (let k = 0; k < 7; k++) { recs.push(good(k)); const r = E.evStep(s, recs, 0.05); s = r.s; assert.equal(r.change, null, `${k}일`); }
  recs.push(good(7)); let r = E.evStep(s, recs, 0.05); s = r.s; assert.equal(s.up, 1); assert.equal(r.change, null);
  r = E.evStep(s, recs, 0.05); assert.equal(r.change, null, '새 날짜 없으면 확인으로 안 셈'); s = r.s;
  recs.push(good(8)); r = E.evStep(s, recs, 0.05); s = r.s;
  assert.equal(r.change?.kind, 'open'); assert.equal(s.open, true); assert.equal(s.th, 0.05); assert.equal(E.evSizeOf(s), E.EV.stageX);
  assert.match(E.evText({ ...r.change, mode: 'auto' }), /^🎯 기대 수익 관문 열림: 기대 ≥ 0\.05% .*×0\.5$/);
  // 거래 수 조건: 관문 묶음이 기준 묶음의 1.5배 미만이면 안 열림
  const few = Array.from({ length: 12 }, (_, k) => dayRec(dN(k), [3, 0, 1, 1], [4, 1.2 + (k % 3) * 0.05, 0.6, 3]));
  let s2 = {}; for (let k = 1; k <= few.length; k++) s2 = E.evStep(s2, few.slice(0, k), 0.05).s; assert.equal(s2.open, false); assert.equal(s2.look.ok, false);
  // 승률 조건: 관문 승률 < 기준 승률이면 안 열림
  const lose = Array.from({ length: 12 }, (_, k) => dayRec(dN(k), [2, 0, 1, 2], [4, 1.2 + (k % 3) * 0.05, 0.6, 3]));
  let s3 = {}; for (let k = 1; k <= lose.length; k++) s3 = E.evStep(s3, lose.slice(0, k), 0.05).s; assert.equal(s3.open, false);
  assert.equal(E.evStep({}, recs, null).s.look.ok, false, '문턱 없으면 안 열림');
});
test('🎯 시험 기간: 연 뒤 5일 평균 + → 보통 크기 · 아니면 자동으로 닫음 · 증명이 풀리면 바로 닫음 · ⚙ 그림자·끔이면 크기 1', () => {
  const base = Array.from({ length: 20 }, (_, k) => good(k)), K = base.length;
  let s0 = {}; for (let k = 1; k <= base.length; k++) s0 = E.evStep(s0, base.slice(0, k), 0.05).s;
  assert.equal(s0.open, true); assert.equal(s0.full, true, '20일 기록이면 연 뒤 5일 + 로 이미 보통 크기');
  const s = { open: true, full: false, up: 0, th: 0.05, from: dN(K - 1), seen: dN(K - 1), mode: 'auto' }; // 마지막 날 막 열림
  // (가) 연 뒤 5일 + → 'full'
  let a = { ...s }, ra = [...base];
  for (let k = K; k < K + 5; k++) { ra.push(good(k, 0.2)); const r = E.evStep(a, ra, 0.1); a = r.s; if (k < K + 4) assert.equal(r.change, null, `${k}`); else assert.equal(r.change?.kind, 'full'); }
  assert.equal(a.full, true); assert.equal(E.evSizeOf(a), 1); assert.equal(a.th, 0.05, '열린 동안은 연 때 문턱');
  // (나) 연 뒤 5일 평균 − → 'close' (probation) · 전체 증명은 아직 통과
  let b = { ...s }, rb = [...base], last = null;
  for (let k = K; k < K + 5; k++) { rb.push(dayRec(dN(k), [2, 0, 1, 1], [4, -0.04, 0.01, 2])); const r = E.evStep(b, rb, 0.05); b = r.s; last = r.change; if (k < K + 4) assert.equal(r.change, null, `${k}`); }
  assert.equal(last?.kind, 'close'); assert.equal(last.why, 'probation'); assert.equal(b.open, false); assert.equal(E.evSizeOf(b), 1);
  // (다) 증명이 풀리면 바로 닫음
  let c = { ...s }; const rc = [...base, ...Array.from({ length: 12 }, (_, i) => dayRec(dN(K + i), [2, 0, 1, 1], [4, -2, 1.2, 0]))];
  const r = E.evStep(c, rc, 0.05); assert.equal(r.change?.kind, 'close'); assert.equal(r.change.why, 'proof');
  // 엔진 크기: ⚙ 자동일 때만
  mem.clear(); S.save(E.STATE_KEY, { g: s });
  const eng = { cfg: { evGate: 'auto' } }; assert.equal(E.methods.evSizeX.call(eng), 0.5);
  eng.cfg.evGate = 'shadow'; assert.equal(E.methods.evSizeX.call(eng), 1);
});

// ── 6시간마다 다시 배움 · 하루 한 번 날짜 닫기 ──────────────────────────────
test('🎯 배우기 주기: 처음 · 6시간 뒤에만 다시 배움 · 날짜 기록은 하루 한 번 (같은 날 다시 안 읽음) · ⚙ 끔 → 아무것도 안 함', () => {
  mem.clear();
  const list = world({ days: 14, seed: 21 }), t1 = Date.parse('2026-11-15T03:00:00+09:00') + 16 * 3600e3 + 60e3;
  const a = E.evTick({}, t1, { list });
  assert.equal(a.trained, true); assert.ok(E.evModel()); const at1 = E.evModel().at;
  assert.ok(a.added.length <= E.EV.dayCap, '한 틱에 날짜 3일까지 (폰 화면 안 멈추게)');
  for (let i = 1; i < 10; i++) E.evTick({}, t1 + i * 60e3, { list }); // 다음 틱들이 이어서 채움
  assert.ok(E.evDaily().length >= 10, `${E.evDaily().length}`); const n1 = E.evDaily().length;
  const b = E.evTick({}, t1 + 60 * 60e3, { list }); assert.equal(b.trained, false); assert.equal(E.evModel().at, at1);
  const c = E.evTick({}, t1 + 5.9 * 3600e3, { list }); assert.equal(c.trained, false);
  const d = E.evTick({}, t1 + 6 * 3600e3, { list }); assert.equal(d.trained, true); assert.ok(E.evModel().at > at1);
  assert.equal(E.evDaily().length, n1, '같은 날엔 날짜 기록 그대로');
  assert.ok(E.evDue(null) && E.evDue({ at: t1 }, t1 + 6 * 3600e3) && !E.evDue({ at: t1 }, t1 + 3600e3) && E.evDue({ at: t1 + 1e7 }, t1), '시계가 뒤로 가면 다시 배움');
  assert.equal(E.evTick({ evGate: 'off' }, t1 + 13 * 3600e3, { list }), null);
  // 점수판 기록이 깨진 동안은 안 배움
  S.storeIssue.bad.preds = { at: 1 }; try { assert.equal(E.evTick({}, t1 + 20 * 3600e3), null); } finally { delete S.storeIssue.bad.preds; }
});
test('🎯 폰 속도: 5000줄 배우기 < 200ms (node) · 예측 한 줄은 바로', () => {
  const rows = E.evRows(world({ days: 30, perDay: 170, sig: 0.3, seed: 31 })).slice(0, 5000);
  E.evTrain(rows.slice(0, 500)); // 데움
  const t = performance.now(), m = E.evTrain(rows), ms = performance.now() - t;
  assert.equal(rows.length, 5000); assert.ok(m); assert.ok(ms < 200, `${ms.toFixed(1)}ms`);
  const t2 = performance.now(); for (const r of rows.slice(0, 1000)) E.evPredict(m, r.x); assert.ok(performance.now() - t2 < 50);
  // 모델은 작게 저장 (숫자 몇십 개)
  assert.ok(JSON.stringify(m).length < 3000, `${JSON.stringify(m).length}`);
});
test('🎯 구간 보정: 오르기만 · 끝은 평평 · 신호 없으면 거의 평평 (전체 평균 근처)', () => {
  const R = rng(4), px = Array.from({ length: 400 }, () => gauss(R)), ys = px.map(x => 0.3 * x + gauss(R) * 0.5);
  const iso = E.isoFit(px, ys); assert.ok(iso.length >= 2);
  for (let i = 1; i < iso.length; i++) assert.ok(iso[i][1] >= iso[i - 1][1] && iso[i][0] > iso[i - 1][0]);
  assert.equal(E.isoApply(iso, -99), iso[0][1]); assert.equal(E.isoApply(iso, 99), iso.at(-1)[1]);
  const flat = E.isoFit(px, px.map(() => gauss(R) * 0.5 - 0.1)), sp = flat.at(-1)[1] - flat[0][1];
  assert.ok(sp < 0.25, `${sp}`);
  assert.deepEqual(E.isoFit([1, 2], [1, 2]), []);
});

// ── 연결 · 화면 · 기록 ────────────────────────────────────────────────────
test('🎯 연결: 엔진 ctx.evGate · 점수판 줄 ev·evW·evA · 10분 틱 · 관문 후보 크기·작전·조합 ×1.5 안 씀 · 계산 보기 · 카드 · 📸 · 📋 · ⚙ · SW', () => {
  const eng = read('app/js/engine.js'), ag = read('app/js/agents.js'), main = read('app/js/main.js');
  assert.match(eng, /evGate: this\.evGateFor\?\.\(snap\) \|\| null/);
  assert.match(eng, /\.\.\.\(Number\.isFinite\(b\.ev\) \? \{ ev: b\.ev, \.\.\.\(b\.evW \? \{ evW: 1 \} : \{\}\), \.\.\.\(b\.evA \? \{ evA: b\.evA \} : \{\}\) \} : \{\}\)/);
  assert.match(eng, /this\.evTick\?\.\(\)/);
  assert.match(eng, /if \(res\.evIn && !res\.gray && !res\.lr\) \{ const ex = this\.evSizeX\?\.\(\) \?\? 1;/);
  assert.match(eng, /const riskShrink = [^\n]*res\.via === 'rescue' \|\| res\.pick\?\.via === 'rescue' \|\| res\.evIn\)/);
  assert.match(eng, /if \(res\.evIn\) o = \{ \.\.\.o, noWait: true \};/);
  assert.match(ag, /const inMeet = b => !b\.ai0 && !evHold\(b\) && suF\(b\) && \(b\.total >= (?:need|needB\(b\)) \|\| \(gOpen && inGrayB\(b\)\) \|\| evIn\(b\)\);/);
  assert.match(ag, /!b\.ai0 && b\.total >= need && !evHold\(b\)/);
  assert.match(main, /\.\.\.evCalc\(r, b\.market\)\.map\(esc\)/); assert.match(main, /\.\.\.\(res\.evg \? \{ evg: res\.evg \} : \{\}\)/);
  assert.deepEqual(E.evCalc({ board: [{ market: 'KRW-A', ev: 0.123, evA: 'in' }], evg: { th: 0.05, open: true } }, 'KRW-A'), ['🎯 기대 수익 +0.12% (비용 뺌 · 기준 0.05%) → 기준 아래지만 회의에']);
  assert.deepEqual(E.evCalc({ board: [{ market: 'KRW-A', ev: -0.3, evW: 0 }], evg: { th: 0.1, open: false } }, 'KRW-A'), ['🎯 기대 수익 −0.3% (비용 뺌 · 기준 0.1%) · 관문이라면 안 삼 (그림자)']);
  assert.deepEqual(E.evCalc({ board: [{ market: 'KRW-A' }] }, 'KRW-A'), []);
  mem.clear();
  assert.match(E.evCard({}), /지금 기준 \(점수 ≥ 기준\).*기대 수익 ≥ 0%.*기대 수익 ≥ 0\.2%/s);
  assert.match(E.evCard({ evGate: 'off' }), /⚙ 끔/);
  assert.deepEqual(E.evKit({ evGate: 'off' }), ['⚙ 끔', '예전 기준 점수']);
  assert.match(E.evKit({})[0], /^닫힘 \(증명 전/);
  assert.match(read('app/js/kit.js'), /add\('evgate', '🎯 기대 수익 관문', \(\) => evKit\(c\)\)/);
  assert.match(read('app/js/jobs.js'), /evgate: \{ label: '🎯 기대 수익 관문', kit: 'evgate' \}/);
  assert.match(read('app/index.html'), /<select name="evGate"><option value="auto">/); assert.match(read('app/index.html'), /<div id="evcard"><\/div>/);
  assert.equal(S.DEFAULT_SETTINGS.evGate, 'auto');
  const sw = read('app/sw.js'); assert.match(sw, /^const V = 'pt-v228.269';$/m); assert.match(sw, /'js\/evgate\.js'/);
  const rd = read('app/README.md'); assert.match(rd, /## 🎯 기대 수익 관문 \(v179\)/); assert.match(rd, /evGate/);
});

// ── v179 검사 결과 반영 ────────────────────────────────────────────────────
test('🎯 검사: 시험 기간에 져서 닫히면 닫은 뒤 날짜로만 다시 증명 → 옛 날짜 증명으로 2번 확인 안에 다시 안 열림', () => {
  const base = Array.from({ length: 20 }, (_, k) => good(k)), K = base.length;
  let s = { open: true, full: false, up: 0, th: 0.05, from: dN(K - 1), seen: dN(K - 1), mode: 'auto' }, recs = [...base], last = null;
  for (let k = K; k < K + 5; k++) { recs.push(dayRec(dN(k), [2, 0, 1, 1], [4, -0.04, 0.01, 2])); const r = E.evStep(s, recs, 0.05); s = r.s; last = r.change; }
  assert.equal(last?.kind, 'close'); assert.equal(s.cut, dN(K + 4));
  assert.equal(E.evProof(recs, 0.05).ok, true, '전체 날짜로는 아직 증명됨 (예전엔 바로 다시 열림)');
  const opens = [];
  for (let k = K + 5; k < K + 5 + 4; k++) { recs.push(good(k)); const r = E.evStep(s, recs, 0.05); s = r.s; if (r.change) opens.push(r.change.kind); }
  assert.deepEqual(opens, [], '닫은 뒤 4일 (8일 미만) → 안 열림');
  assert.equal(s.look.D, 4);
  // 닫은 뒤 새 날짜로 8일↑ + 2번 연속이면 다시 열 수 있음
  for (let k = K + 9; k < K + 15; k++) { recs.push(good(k)); const r = E.evStep(s, recs, 0.05); s = r.s; if (r.change) opens.push(r.change.kind); }
  assert.deepEqual(opens, ['open']);
});
test('🎯 검사: 새로 들인 후보(기준 아래)가 지면 기준 넘은 줄이 좋아도 안 열림 · 문턱이 바뀌면 2번 연속을 처음부터', () => {
  // 관문 묶음은 좋음 (평균 +0.3 · 75%) 이지만 새로 들인 것만 보면 −0.05 · 25%
  const bad = Array.from({ length: 14 }, (_, k) => dayRec(dN(k), [2, 0, 1, 1], [4, +(1.2 + (k % 3) * 0.05).toFixed(3), 0.6, 3], [2, -0.1, 0.02, 0]));
  let s = {}; for (let k = 1; k <= bad.length; k++) s = E.evStep(s, bad.slice(0, k), 0.05).s;
  assert.equal(s.open, false); assert.equal(s.look.ok, false); assert.equal(s.look.addN, 28); assert.ok(s.look.addM < 0);
  const P = E.evProof(bad, 0.05); assert.equal(P.addOk, false); assert.ok(P.mean > 0 && P.t >= P.crit && P.vol && P.winOk, '묶음 전체로는 통과');
  assert.match(E.evTable(bad).rows[1].add.mean + '', /^-/);
  // 문턱: 0.05 로 1번 통과 → 다음 확인에서 0.1 로 통과 → 열지 않음 (up 1 부터 다시)
  const recs = Array.from({ length: 9 }, (_, k) => good(k));
  let t = E.evStep({}, recs.slice(0, 8), 0.05).s; assert.equal(t.up, 1);
  const r = E.evStep(t, recs, 0.1); assert.equal(r.change, null); assert.equal(r.s.up, 1);
  assert.equal(E.evStep(r.s, [...recs, good(9)], 0.1).change?.kind, 'open');
});
test('🎯 검사: 그림자에서 열린 뒤 ⚙ 자동으로 → 바로 큰 크기로 안 삼 · 시험 기간(×0.5)부터 다시 · 틱이 맞추기 전엔 관문 안 씀', () => {
  const recs = Array.from({ length: 9 }, (_, k) => good(k));
  let s = {}; for (let k = 8; k <= 9; k++) s = E.evStep(s, recs.slice(0, k), 0.05, Date.now(), 'shadow').s;
  assert.equal(s.open, true); assert.equal(s.mode, 'shadow');
  for (let k = 9; k < 15; k++) { recs.push(good(k)); s = E.evStep(s, recs, 0.05, Date.now(), 'shadow').s; }
  assert.equal(s.full, true, '그림자에서 6일 → 시험 기간 끝남');
  mem.clear(); S.save(E.STATE_KEY, { g: s });
  const eng = { cfg: { evGate: 'auto' } };
  assert.equal(E.methods.evSizeX.call(eng), 1, '맞추기 전 (관문 안 씀 → 관문 크기 아님)');
  const m = E.evTrain(E.evRows(world({ days: 10, sig: 0.5, seed: 11 })));
  const board = [{ market: 'KRW-A', total: 0.2, parts: {} }], picks = [{ market: 'KRW-A', ticker: {} }];
  assert.equal(E.evBoard({}, board, picks, { need: 1.5, needBase: 1.5, m: { ...m, th: 0.05 }, st: { g: s } }).open, false, '그림자에서 연 상태는 자동이어도 바로 안 씀');
  const s2 = { ...s }; assert.equal(E.evSync(s2, 'auto', dN(14)), true);
  assert.equal(s2.full, false); assert.equal(s2.from, dN(14)); assert.equal(E.evSizeOf(s2), 0.5);
  assert.equal(E.evBoard({}, board, picks, { need: 1.5, needBase: 1.5, m: { ...m, th: 0.05 }, st: { g: s2 } }).open, true);
  // 엔진 틱도 맞춤 (다음 날짜를 안 기다림)
  mem.clear(); S.save(E.STATE_KEY, { g: s, last: dN(14), chk: E.evState().chk });
  const t = Date.parse('2026-11-16T12:00:00+09:00'); E.evTick({}, t, { list: [] });
  const g = E.evState().g; assert.equal(g.mode, 'auto'); assert.equal(g.full, false); assert.equal(E.methods.evSizeX.call(eng), 0.5);
});
test('🎯 검사: 회의 줄 숫자는 엔진 기록과 같은 모양 (rk 없는 스윙 후보는 김프·15분 숫자 0) · 김프 끔 → 배울 때도 0', () => {
  const pick = { market: 'KRW-A', ticker: { value24hKRW: 1e10 }, kp: { pm: 3, dm15: 1 }, sf: { ret15m: 2, m5: { atrPct: 0.5 } }, book: { spreadPct: 0.3 } };
  const x0 = E.featOf(E.liveRow({ total: 1, parts: {} }, pick, { need: 1.5, needBase: 1.5 })), J = k => E.FEATS.indexOf(k);
  for (const k of ['KPM', 'KP15', 'AM', 'R15', 'SPR']) assert.equal(x0[J(k)], 0, k);
  const x1 = E.featOf(E.liveRow({ total: 1, parts: {}, rk: { r15: 1.5 } }, pick, { need: 1.5, needBase: 1.5 }));
  assert.equal(x1[J('KPM')], 3); assert.equal(x1[J('R15')], 1.5, '점수판 rk 값이 먼저');
  const list = world({ days: 12, sig: 0.5, seed: 41 });
  const nw = Date.parse('2026-11-14T12:00:00+09:00'), on = E.evRetrain(list, [], nw), off = E.evRetrain(list, [], nw, { kp: 0 });
  assert.notEqual(on.w[J('KPM')], 0); assert.equal(off.w[J('KPM')], 0); assert.equal(off.w[J('KP15')], 0); assert.deepEqual(off.drop, ['KPM', 'KP15']); assert.equal(off.kp, 0);
  const xr = E.featOf(list[0]); assert.equal(E.evPredict(off, xr), E.evPredict(off, Float64Array.from(xr, (v, j) => (j === J('KPM') || j === J('KP15') ? 0 : v))));
  assert.ok(E.evDue({ at: NOW, kp: 1 }, NOW + 60e3, 0), '김프 켜기·끄기가 바뀌면 바로 다시 배움'); assert.ok(!E.evDue({ at: NOW, kp: 0 }, NOW + 60e3, 0));
});
test('🎯 검사: 구간 보정은 배운 줄 밖 예측으로 (신호 없는 세계에서 위 끝이 덜 낙관적) · 밀린 날짜는 한 번에 3일', () => {
  const rows = E.evRows(world({ days: 10, perDay: 40, sig: 0, seed: 51 })).filter(r => Number.isFinite(r.y));
  const m = E.evTrain(rows); assert.equal(m.v, 2); assert.ok(m.iso.length >= 2);
  const fo = E.EV.folds; E.EV.folds = 0; const mi = E.evTrain(rows); E.EV.folds = fo;
  assert.ok(m.iso.at(-1)[1] <= mi.iso.at(-1)[1] + 1e-9, `${m.iso.at(-1)[1]} vs ${mi.iso.at(-1)[1]}`);
  const list = world({ days: 14, seed: 21 }), now = Date.parse('2026-11-15T20:00:00+09:00');
  const R1 = E.rollEv(list, [], null, now, { maxDays: 3 }); assert.equal(R1.added.length, 3); assert.equal(R1.capped, true);
  const R2 = E.rollEv(list, R1.days, R1.last, now, { maxDays: 3 }); assert.equal(R2.added[0] > R1.added.at(-1), true);
  const all = E.rollEv(list, [], null, now); let d = R1, k = 0; while (d.capped && k++ < 20) d = E.rollEv(list, d.days, d.last, now, { maxDays: 3 });
  assert.deepEqual(d.days.map(x => x.d), all.days.map(x => x.d)); assert.equal(d.last, all.last);
});
test('🎯 검사: 관문이 열려 있으면 회의 후보를 기대 수익 순으로 · 2순위 관문 후보 말은 "기준 아래지만"', async () => {
  const W0 = Object.fromEntries(['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'].map(a => [a, { n: 20, w: 0 }]));
  mem.clear();
  // 둘 다 기준 아래 · 관문 후보 · 2등(비비)이 기대 수익이 더 높음 → 비비 먼저 심사
  const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS), o = io();
  const r = await runResearch(llm, ctx({ weights: W0, evGate: fakeGate({ 'KRW-AAA': { ev: 0.1, act: 'in' }, 'KRW-BBB': { ev: 0.4, act: 'in' } }) }), o);
  assert.equal(r.market, 'KRW-BBB'); assert.equal(r.decision, 'BUY');
  // 그림자(열림 아님)면 순서 그대로 (점수 순)
  const src = read('app/js/agents.js');
  assert.match(src, /const evOrd = a => \(evg\?\.open && a\.length > 1/);
  assert.match(src, /\$\{evIn\(c\) \? \(c\.pkA \? [^\n]*: `은\(는\) 점수 \$\{c\.total\}로 기준\(\$\{need\}점\) 아래지만 🎯 기대 수익/); // 🏆 v180: 토너먼트 후보 말이 앞에
});
