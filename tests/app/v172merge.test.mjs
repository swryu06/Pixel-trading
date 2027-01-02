// 🔀 v172 합치기 (v171 위에): 장면 문 하나로 · 🌫 회색 구간 ↔ 🎲 손절 위험 낮은 후보 순서·크기 · 🎲 시완 추천 후보도 토론 전 감사
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const SC2 = await import('../../app/js/scene2.js');
const { runResearch, sceneFor } = await import('../../app/js/agents.js');
const read = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');

const pick = (m, name, price, sim = null) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim, book: null });
const PICKS = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000)];
function fakeLLM(script, picks, sc, regime = 'risk_on') {
  const calls = [];
  return { calls, async ask(q) {
    const { who } = q; calls.push(who);
    const items = picks.map((p, i) => ({ market: p.market, score: sc[i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
    let j;
    if (who === 'VIBE') j = { regime, summary: '좋음', evidence: [] };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
    else if (who === 'BULL' || who === 'BEAR') return { text: `${who} 의견`, json: null };
    else j = script[who].shift();
    return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
  } };
}
const ZEN = v => ({ verdict: v, conviction: 60, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: v === 'BUY' ? [] : ['sell_pressure'] });
const PLAN = { stop_price: 980, target_price: 1030, size_pct: 50, rationale: '', summary: '계획' };
const BUY = { decision: 'BUY', confidence: 80, summary: '산다' };
const ctx = (extra = {}, cfg = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, barLow: 'off', stfPlan: 'off', codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 2, ...cfg }, snap: { picks: extra.picks || PICKS, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-20', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, ...extra,
});
const io = () => { const said = []; return { said, busy() {}, say: (a, t) => said.push([a, t]), note() {}, recall: () => [] }; };
const cnt = (llm, ...who) => llm.calls.filter(c => who.includes(c)).length;

test('🧭 장면 문: 후보가 쓰는 예측의 증명만 (새 예측 ← 새 증명 · 예전 예측 ← 예전 증명(날짜 칸)만)', () => {
  const oldP = { sim: { knn: { n: 40, ev: 0.5, baseEv: 0 } } }, newP = { sim: { knn: { n: 40, ev: 0.5, baseEv: 0, v2: 1 } } };
  const c = (scene, scene2) => ({ cfg: {}, scene, scene2 });
  const no = { ok: false, why: 'x' }, yes = { ok: true, why: 'y' };
  // 새 예측: 예전 증명(sceneRank · 날짜 칸)은 축복 못 함
  assert.equal(sceneFor(c(yes, { old: true, new: false }), newP).ok, false);
  assert.equal(sceneFor(c(no, { old: false, new: true }), newP).ok, true);
  // 예전 예측: 새 증명은 축복 못 함 · 예전 증명(날짜 칸) 또는 sceneRank
  assert.equal(sceneFor(c(no, { old: false, new: true }), oldP).ok, false);
  assert.equal(sceneFor(c(no, { old: true, new: false }), oldP).ok, true);
  assert.equal(sceneFor(c(yes, {}), oldP).ok, false, '🔧 v176 검사: v171 sceneRank 만으로는 안 엶 (t 검정·전체 기준 없음)');
  assert.equal(sceneFor(c(no, {}), oldP).ok, false);
  // scene2.sceneProofs: ⚙ 자동일 때만 새 것 · 예전 것은 늘
  const st = { sc: { new: { on: true }, old: { on: true } } };
  assert.deepEqual(SC2.sceneProofs({ scene2: 'auto' }, st), { new: true, old: true });
  assert.deepEqual(SC2.sceneProofs({ scene2: 'shadow' }, st), { new: false, old: true });
  assert.deepEqual(SC2.sceneProofs({}, {}), { new: false, old: false });
  assert.match(read('js/engine.js'), /scene2: \(\(\) => \{ try \{ return sceneProofs\(this\.cfg\); \}/);
});

test('🧭 점수판 장면 가점: 새 예측은 sceneRank 만으로 안 열림 · 새 증명이면 열림', async () => {
  mem.clear();
  const ps = PICKS.map(p => ({ ...p, sim: { knn: { n: 40, ev: 0.5, calN: 0, baseEv: 0, v2: 1 } } }));
  const run = (scene, scene2) => runResearch(fakeLLM({}, ps, [0, 0], 'risk_off'), ctx({ picks: ps, weights: { KNN: { w: 1, n: 20 } }, scene, scene2 }), io());
  const r0 = await run({ ok: true, why: '순위 맞힘' }, { old: true, new: false });
  assert.equal(r0.board.find(b => b.market === 'KRW-AAA').total, 0); assert.match(r0.calc['KRW-AAA'].kz, /새 장면 증명 전/);
  const r1 = await run({ ok: false, why: '증명 전' }, { old: false, new: true });
  assert.equal(r1.board.find(b => b.market === 'KRW-AAA').total, 0.5); assert.equal(r1.calc['KRW-AAA'].kz, undefined);
});

test('🌫↔🎲 순서: 열린 회색 구간 후보는 gray 만 (lr 아님) · 회색 밖·안 열림이면 lr 만 · 한 번만 심사', async () => {
  mem.clear();
  // 위험 선호 기준 1 · 에이 0.75 (회색 0.7~1)
  const l1 = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS, [0.25, 0]);
  const r1 = await runResearch(l1, ctx({ gray: { risk_on: true }, simLow: () => true }), io());
  assert.equal(r1.decision, 'BUY'); assert.equal(r1.gray, 1); assert.equal(r1.lr, undefined); assert.equal(cnt(l1, 'ZEN'), 1);
  // 회색 안 열림 → lr 로 들어옴 (gray 아님)
  const l2 = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS, [0.25, 0]);
  const o2 = io();
  const r2 = await runResearch(l2, ctx({ simLow: b => b.market === 'KRW-AAA' }), o2);
  assert.equal(r2.decision, 'BUY'); assert.equal(r2.lr, 1); assert.equal(r2.gray, undefined); assert.equal(r2.wait, null); assert.equal(cnt(l2, 'ZEN'), 1);
  assert.ok(o2.said.some(([a, t]) => a === 'SIM' && /손절 위험이 낮은 후보/.test(t)));
  // 엔진 크기: m0 는 회색 구간 앞 → 회색·점수별 크기로 이미 줄었으면 lr 은 더 안 줄임
  const E = read('js/engine.js');
  assert.ok(E.indexOf('const m0 = mult;') < E.indexOf('if (res.gray) { mult *= SB.GRAY.size;'));
});

test('🛑↔🎲 통과 구간 브레이크가 켜지면 lr 도 닫힘 (회색 구간과 같음) · 브레이크 없으면 같은 후보가 lr', async () => {
  mem.clear();
  // 기본 기준 1 + 🛑 0.5 = 1.5 · 에이 1.2 (기본 기준~올린 기준 = 브레이크가 막은 구간) · 손절 위험 낮음 증명
  const l1 = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS, [0.4, 0]);
  const seen = [];
  const r1 = await runResearch(l1, ctx({ bar: { risk_on: { add: 0.5, why: '시험' } }, gray: { risk_on: true }, simLow: b => { seen.push(b.market); return true; } }), io());
  assert.equal(r1.need, 1.5); assert.equal(r1.board.find(b => b.market === 'KRW-AAA').total, 1.2);
  assert.equal(r1.decision, 'HOLD'); assert.equal(r1.reason, 'weak'); assert.equal(r1.lr, undefined); assert.equal(r1.gray, undefined);
  assert.equal(cnt(l1, 'ZEN', 'BULL', 'BEAR', 'ACE'), 0); assert.deepEqual(seen, [], 'simLow 을 묻지도 않음');
  assert.match(r1.notes['KRW-AAA'], /🛑 브레이크로 막힘/);
  // 같은 판에 브레이크 없음 → 기준 1 · 1.2 는 기준 위 (회의) — lr 쪽 비교는 기준 1.5 효과만 확인
  const l2 = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS, [0.25, 0]);
  const r2 = await runResearch(l2, ctx({ simLow: b => b.market === 'KRW-AAA' }), io());
  assert.equal(r2.decision, 'BUY'); assert.equal(r2.lr, 1);
});

test('🔍↔🎲 구조 매수 rescueNo: lr 줄은 회의 몫', async () => {
  const R = await import('../../app/js/rescue.js');
  const cfg = { ...S.DEFAULT_SETTINGS, barLow: 'off', stfPlan: 'off', style: 'scalp', rescueBuy: 'auto' };
  const x = { m: 'KRW-LLL', rs: { v: 1, rv: 1 }, ip: null, sp: 1, tp: 2, total: 0.6, need: 1, lr: 1 };
  const eng = { cfg, autoOn: true, st: { auto: null, positions: [], waits: [], pending: null } };
  const st = { mode: 'live', rv: 1, buys: [] };
  assert.equal(R.methods.rescueNo.call(eng, x, st), '🎲 손절 위험 낮은 후보 (회의 몫)');
  assert.equal(R.methods.rescueNo.call(eng, { ...x, lr: undefined }, st), '');
});

test('🎲 시완 추천 후보(sim.ri)도 v171 토론 전 감사를 그대로 거침 · 증명된 안 사기면 토론 없이 insp', async () => {
  mem.clear();
  const ps = [pick('KRW-RRR', '알알', 1000, { ri: 1 }), PICKS[1]];
  const seen = [];
  const insp = (b, o) => { seen.push([b.market, o?.stage]); return { ip: { v: 'N', P: 0.2, C: 1, pv: 1 }, r: { by: [] }, live: true, act: 'N', audit: false, line: `🔍 ${b.name} 감사 → N`, aceLine: '', note: { summary: 'x', sections: [] } }; };
  const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, ps, [7, 0]);
  const r = await runResearch(llm, ctx({ picks: ps, insp }), io());
  assert.equal(r.market, 'KRW-RRR'); assert.equal(r.reason, 'insp'); assert.equal(r.ipre, 1); assert.equal(r.decision, 'HOLD');
  assert.equal(cnt(llm, 'BULL', 'BEAR', 'ZEN', 'ACE'), 0);
  assert.deepEqual(seen[0], ['KRW-RRR', 'pre']);
});

test('🔀 버전 · README', () => {
  assert.match(read('sw.js'), /^const V = 'pt-v228.279';$/m);
  for (const f of ['scene2', 'simup', 'talk', 'scorebar']) assert.match(read('sw.js'), new RegExp(`'js/${f}\\.js'`));
  const R = read('README.md');
  assert.match(R, /장면 문.*지금 쓰는 예측/);
  assert.match(R, /회색 구간.*손절 위험 낮은 후보.*×0\.25.*×0\.5/);
});
