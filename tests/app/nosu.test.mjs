// ↩ v226.6 원복: 자리 없는 🎲 시완 추천·고른 코인을 회의에 억지로 넣던 v199 🎲 를 되돌림 (대표님 결정)
//  자리 없는 시완 추천은 따로 안 남김 · AI 직원 5개 억지 자리 없음 · 자리 없는 코인은 합의 5/6 바닥 · 고른 코인은 v195 그대로 (keep · 바닥 없음)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const U = await import('../../app/js/setups.js');
const BSm = await import('../../app/js/buystr.js'); BSm.bsSet({ buyStrength: 'safe' });
const A = await import('../../app/js/agents.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const pick = (m, name, price, su, o = {}) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 1, sim: null, book: null, ...(su !== undefined ? { su } : {}), ...o });
function fakeLLM(sc, picks) {
  const calls = [];
  return { calls, async ask(q) {
    const { who } = q; calls.push(who);
    const items = picks.map((p, i) => ({ market: p.market, score: (sc[who] || [])[i] ?? 0, view: '보통', evidence: ['근거 1'] }));
    let j;
    if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [], items };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items };
    else if (who === 'BULL' || who === 'BEAR') return { text: `${who} 의견`, json: null };
    else j = who === 'ZEN' ? { verdict: 'HOLD', conviction: 60, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: ['downtrend'], risk_evidence: 'x' } : who === 'ACE' ? { decision: 'HOLD', confidence: 40, summary: '관망' } : { stop_price: 980, target_price: 1030, size_pct: 50, rationale: '', summary: '계획' };
    return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
  } };
}
const W1 = Object.fromEntries(['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'].map(a => [a, { n: 20, w: 1 }]));
const ctx = (picks, cfg = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, buyStrength: 'safe', codeCrew: false, riskTeam: false, style: 'scalp', relayUrl: '', strongFast: false, maxReview: 2, zenCheck: false, openDebate: true, zenOff: false, preCheck: false, ...cfg },
  snap: { picks: picks.map(p => ({ ...p, ticker: { ...p.ticker } })), market: {}, su: true }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: { ...W1, Q: { n: 8, w: 0.5 }, KNN: { n: 8, w: 0 }, SETUP: { n: 8, w: 1 } }, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }), needConf: 65,
});
const io = () => ({ said: [], busy() {}, say() {}, note() {}, recall: () => [], consensus() {} });
const NO = '토론 안 함: 📐 차트 자리 없음 (AI 0원)';

test('↩ 후보 고르기: 자리 없는 🎲 시완 추천은 따로 안 남김 (suWhy sim·suSim 없음) · 고른 코인은 keep 그대로', () => {
  const s = (m, o = {}) => ({ market: m, name: m, sim: {}, ...o });
  const good = Array.from({ length: 6 }, (_, i) => s(`G${i}`, { su: { id: 'pb', ev: 0.5 + i / 10 } }));
  const R = s('R', { su: { id: null }, sim: { ri: 1 }, suSim: 1 }), E = s('E', { sim: { knn: { n: 30, ev: 0.2 } } }), D = s('D', { su: { id: null } }), F = s('F', { fav: true, su: { id: null } });
  const got = U.suPick([...good, R, E, D, F], [D, E, R], 5);
  assert.deepEqual(got.map(x => x.market), ['F', 'G5', 'G4', 'G3', 'G2'], '고른 코인 → 살 자리 (자리 없는 시완 추천은 안 남김)');
  assert.deepEqual(got.map(x => x.suWhy), ['keep', 'setup', 'setup', 'setup', 'setup']);
  assert.ok(got.every(x => !x.suSim));
  const g2 = U.suPick([R, E, D], [D, E, R], 5);
  assert.deepEqual(g2.map(x => x.market), ['E'], '자리 없는 시완 추천(장면 기대 없음)·자리 없는 코인은 뺌 · 장면 기대 + 만 빈자리');
  assert.equal(E.suWhy, 'fill'); assert.ok(!E.suSim);
  const R2 = s('R2', { su: { id: null }, sim: { ri: 1, knn: { n: 30, ev: 0.2 } } });
  assert.deepEqual(U.suPick([R2], [R2], 5).map(x => [x.market, x.suWhy]), [['R2', 'fill']], '시완 추천이라도 장면 기대 + 면 예전처럼 빈자리 채움');
});

test('↩ AI 직원 5개: 자리 없는 고른 코인·시완 추천에 억지 자리 없음 (must 인자 무시 · v226.7 코드 점수 순)', () => {
  const P = Array.from({ length: 7 }, (_, i) => ({ market: `KRW-${i}`, su: { id: 'pb', ev: 1 - i / 10 } }));
  const m1 = { market: 'KRW-M1', su: { id: null }, suSim: 1, sim: { ri: 1, knn: { n: 9, ev: 0.1 } } }, m2 = { market: 'KRW-M2', fav: true, su: { id: null } };
  const ps = [...P, m1, m2], ev = p => p?.su?.ev, ord = arr => arr.map(p => p.market).sort();
  const must = () => true;
  assert.deepEqual(ord(A.aiPicksOf(ps, null, 0, 5, ev, must)), ord([...P.slice(0, 4), m1]), 'v226.7: 코드 점검 없으면 예전(차트 단타 아님)과 같은 순서 (시완 추천 먼저 · 원래 순서) · must 무시');
  assert.ok(!A.aiPicksOf(ps, null, 0, 5, ev, must).includes(m2), '고른 코인(fav)은 억지 자리 없음');
  const rows = ps.map(p => ({ p, best: p.su?.id ? 10 : 1 }));
  assert.deepEqual(ord(A.aiPicksOf(ps, rows, 5, 5, ev)), ord(P.slice(0, 5)), '기준에 못 닿는 자리 없는 코인은 못 들어옴');
});

test('↩ 회의: 자리 없는 시완 추천(suSim 남아 있어도)은 합의 바닥 (suK 없음 · 토론 안 함) · 고른 코인은 v195 그대로 suK', async () => {
  mem.clear();
  const P = [pick('KRW-CCC', '씨씨', 3000, { id: null }, { suSim: 1, sim: { ri: 1 } }), pick('KRW-FFF', '에프', 2000, { id: null }, { fav: true })], sc = { TARO: [2, 2], DIANA: [2, 2] };
  const r1 = await A.runResearch(fakeLLM(sc, P), ctx(P), io());
  assert.ok(!r1.board.find(b => b.market === 'KRW-CCC').suK); assert.equal(r1.notes['KRW-CCC'], NO);
  assert.equal(r1.board.find(b => b.market === 'KRW-FFF').suK, 1, '고른 코인은 예전(v195)처럼 바닥 없음');
});

test('↩ 회의 (후보 7개): 자리 없는 시완 추천은 AI 밖 · 살 자리 5개가 AI 직원 자리', async () => {
  mem.clear();
  const G = Array.from({ length: 5 }, (_, i) => pick(`KRW-G${i}`, `지${i}`, 1000 + i, { id: 'pb', ev: 0.9 - i / 10, part: 0.5 }));
  const P = [...G, pick('KRW-DDD', '디디', 2000, { id: null }), pick('KRW-CCC', '씨씨', 3000, { id: null }, { suSim: 1 })];
  const r = await A.runResearch(fakeLLM({}, P), ctx(P), io()), B = m => r.board.find(b => b.market === m);
  assert.equal(B('KRW-CCC').ai0, 1); assert.equal(B('KRW-DDD').ai0, 1); assert.ok(G.every(g => !B(g.market).ai0));
});

test('↩ 연결: market.js 콘솔 · agents.js suMust 없음 · README', () => {
  const mk = read('app/js/market.js'), ag = read('app/js/agents.js'), su = read('app/js/setups.js');
  assert.doesNotMatch(mk, /🎲 시완 추천 → 회의에 넣음|회의에 넣음 \(AI 직원이 봄\)/); assert.match(mk, / · 자리 없음 \(시완 장면 기대 \+\)/);
  assert.doesNotMatch(ag, /suMust|nMu/); assert.match(ag, /aiPicksOf\(all, kPreRows, kPreMin, AI_PICKS\);/); // v226.7 자리 기대 순 뺌
  assert.match(ag, /suO && \(p\.focus \|\| p\.fav\) \? \{ suK: 1 \}/);
  assert.doesNotMatch(su, /'sim' : /);
  const rd = read('app/README.md'); assert.match(rd, /v226\.6: 자리 없는 코인 회의 넣기 원복/); assert.doesNotMatch(rd, /🎲 시완 추천·고른 코인은 자리 없어도 회의에/);
});

test('↩ 회의: 고른 코인(v195 suK)도 큰 악재(상장 폐지)면 토론 안 함', async () => {
  mem.clear();
  const P = [pick('KRW-FFF', '에프', 2000, { id: null }, { fav: true })], l = fakeLLM({ TARO: [2], DIANA: [2] }, P), a0 = l.ask;
  l.ask = async q => { const r = await a0(q); if (q.who === 'NOVA' && r.json) { r.json.news = [{ title: '에프 상장 폐지 예정', market: 'KRW-FFF', sentiment: '악재' }]; r.text = '```json\n' + JSON.stringify(r.json) + '\n```'; } return r; };
  const r = await A.runResearch(l, ctx(P), io());
  assert.ok(r.board[0].hv); assert.match(r.notes['KRW-FFF'], /🚫/); assert.ok(!l.calls.includes('BULL'));
});
