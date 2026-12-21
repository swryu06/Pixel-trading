// 🤝 v184: 합의 장면은 매 회의 (관망으로 끝나도 '· 관망') · 그림만 (결정·지시문·AI 호출 그대로)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const { runResearch } = await import('../../app/js/agents.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null });
const PICKS = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000)];
function fakeLLM(script, picks) {
  const calls = [], reqs = [];
  return { calls, reqs, async ask(q) {
    const { who } = q; calls.push(who); reqs.push(q);
    const items = picks.map((p, i) => ({ market: p.market, score: [2, 1][i] ?? 0, view: '좋음', evidence: ['근거'] }));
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
const Wt = w => ({ ...Object.fromEntries(['DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'].map(a => [a, { n: 20, w: 0 }])), TARO: { n: 20, w } });
const CN = { k: 2, n: 6, ev: -0.05, d: 0.6, g: [0.1, -0.2, 0.3, 0, -0.1, -0.1], dirs: [1, -1, 1, 0, -1, -1], raw: false };
const ctx = (w, extra = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 2 }, snap: { picks: PICKS.map(p => ({ ...p })), market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-21', weights: Wt(w), agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, consensus: board => new Map(board.map(b => [b.market, { ...CN }])), ...extra,
});
const io = (withCn = true) => { const said = [], cons = []; return { said, cons, busy() {}, say: (a, t) => said.push([a, t]), note() {}, recall: () => [], ...(withCn ? { consensus: c => cons.push(c) } : {}) }; };
const strip = r => JSON.stringify({ d: r.decision, re: r.reason, m: r.market, b: r.board.map(b => [b.market, b.total, b.cn, b.cnK]), n: r.notes });

test('🤝 관망(weak): 기준 아래 → 1등 후보 합의 장면 한 번 · "관망" 표시 · 결정·AI 호출 그대로', async () => {
  mem.clear();
  const llm = fakeLLM({}, PICKS), o = io();
  const r = await runResearch(llm, ctx(0.45), o); // 에이 0.9 · 비비 0.45 < 기준 1
  assert.equal(r.reason, 'weak'); assert.equal(r.decision, 'HOLD');
  assert.equal(o.cons.length, 1);
  const c = o.cons[0];
  assert.equal(c.market, 'KRW-AAA'); assert.equal(c.name, '에이'); assert.equal(c.tag, '관망');
  assert.equal(c.k, 2); assert.equal(c.ev, -0.05); assert.ok(Array.isArray(c.g) && c.g.length === 6);
  for (const w of ['BULL', 'BEAR', 'ZEN', 'BLITZ', 'ACE']) assert.ok(!llm.calls.includes(w), w);
  // 장면이 없어도 결정·점수판·AI 호출 같음
  mem.clear();
  const l2 = fakeLLM({}, PICKS), r2 = await runResearch(l2, ctx(0.45), io(false));
  assert.equal(strip(r2), strip(r)); assert.deepEqual(l2.calls, llm.calls);
  // 지시문에 '관망' 장면 표시가 새지 않음
  assert.ok(llm.reqs.every(q => !/합의실/.test([q.system, q.shared, q.user].filter(Boolean).join('\n'))));
});
test('🤝 ai0 후보·합의 없는 후보는 건너뛰고 다음 후보 · 합의 없음(빈 Map·null·터짐) → 안 띄움', async () => {
  mem.clear();
  const o = io();
  await runResearch(fakeLLM({}, PICKS), ctx(0.45, { consensus: board => new Map(board.filter(b => b.market === 'KRW-BBB').map(b => [b.market, { ...CN }])) }), o);
  assert.equal(o.cons.length, 1); assert.equal(o.cons[0].market, 'KRW-BBB'); assert.equal(o.cons[0].tag, '관망');
  for (const consensus of [() => new Map(), () => null, () => { throw new Error('x'); }, board => new Map(board.map(b => [b.market, { k: 1, n: 6, ev: NaN }]))]) {
    mem.clear();
    const o2 = io(), r = await runResearch(fakeLLM({}, PICKS), ctx(0.45, { consensus }), o2);
    assert.equal(r.reason, 'weak'); assert.equal(o2.cons.length, 0);
  }
});
test('🤝 심사(judge) 길: 토론 전에 1등 장면 → 심사 후보로 다시 (태그 없음) · 결정 그대로', async () => {
  mem.clear();
  const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS), o = io();
  const r = await runResearch(llm, ctx(1.5), o); // 에이 3 · 비비 1.5 ≥ 기준 1
  assert.equal(r.decision, 'BUY'); assert.equal(r.market, 'KRW-AAA');
  assert.equal(o.cons.length, 2, '토론 전 한 번 + judge 한 번');
  assert.ok(o.cons.every(c => c.market === 'KRW-AAA' && !c.tag));
  mem.clear();
  const l2 = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS), r2 = await runResearch(l2, ctx(1.5), io(false));
  assert.equal(strip(r2), strip(r)); assert.deepEqual(l2.calls, llm.calls);
});
test('🤝 🚦 다 못 사서 건너뛴 회의: 장면 + "관망" (AI 0번 그대로)', async () => {
  mem.clear();
  const llm = fakeLLM({}, PICKS), o = io();
  const r = await runResearch(llm, ctx(1.5, { canBuy: () => ({ kind: 'hour', why: '쉼' }) }), o);
  assert.equal(r.reason, 'pskip');
  for (const w of ['BULL', 'BEAR', 'ZEN', 'BLITZ', 'ACE']) assert.ok(!llm.calls.includes(w), w);
  assert.equal(o.cons.length, 2); assert.ok(!o.cons[0].tag); assert.equal(o.cons[1].tag, '관망'); assert.equal(o.cons[1].market, 'KRW-AAA');
});
test('🤝 ⚡ 스캘핑 회의도 관망 장면', async () => {
  mem.clear();
  const o = io(), c = ctx(0.45); c.cfg = { ...c.cfg, style: 'scalp' };
  const r = await runResearch(fakeLLM({}, PICKS), c, o);
  assert.equal(r.decision, 'HOLD');
  assert.equal(o.cons.length, 1); assert.equal(o.cons[0].tag, '관망');
});
test('🤝 사무실 카드: 둘째 줄 끝에 "· 관망" · 태그 없으면 예전 글', async () => {
  const { drawConsensus } = await import('../../app/js/office.js');
  const texts = [], fake = { textBaseline: '', font: '', fillStyle: '', measureText: s => ({ width: s.length * 4 }), fillRect() {}, fillText: t => texts.push(t) };
  const cn = { votes: { SIM: 0.1 }, dirs: {}, k: 2, n: 6, ev: -0.05, d: 0.6, name: 'BTC', tag: '관망' };
  drawConsensus(fake, cn, { SIM: [100, 100] });
  assert.ok(texts.includes('BTC · 합의 2/6 산다')); assert.ok(texts.includes('기대 −0.05% · 갈림 보통 · 관망'), texts.join('|'));
  texts.length = 0; drawConsensus(fake, { ...cn, tag: '' }, {});
  assert.ok(texts.includes('기대 −0.05% · 갈림 보통'));
  const of = read('app/js/office.js');
  assert.match(of, /tag: typeof c\.tag === 'string' \? c\.tag\.slice\(0, 8\) : ''/);
  assert.match(of, /if \(this\.cn\) this\.cn\.until = Math\.min\(this\.cn\.until, this\.t \+ 8000\)/, '회의 끝 → 8초 뒤 내림 그대로');
});
test('📦 서비스 워커 pt-v184 · README v184', () => {
  assert.match(read('app/sw.js'), /^const V = 'pt-v184';$/m);
  const md = read('app/README.md'); assert.match(md, /## 🤝 v184 합의 장면 매 회의/); assert.ok(md.indexOf('## 🤝 v184') < md.indexOf('## 🔧 v183'));
});
