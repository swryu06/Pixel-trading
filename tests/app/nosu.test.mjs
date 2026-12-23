// 🎲 v199 자리 없어도 시완이 넣은 코인·고른 코인은 회의에: 후보에 남김 · AI 직원 5개 안 · 합의 5/6 바닥 없음 · 그 밖의 자리 없는 코인은 예전처럼 뺌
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

test('🎲 후보 고르기: 자리 없는 🎲 시완 추천은 늘 남김 (suWhy sim · suSim) · 시완 장면 + 로 채운 코인도 suSim · 그 밖의 자리 없는 코인은 뺌', () => {
  const s = (m, o = {}) => ({ market: m, name: m, sim: {}, ...o });
  const good = Array.from({ length: 6 }, (_, i) => s(`G${i}`, { su: { id: 'pb', ev: 0.5 + i / 10 } }));
  const R = s('R', { su: { id: null }, sim: { ri: 1 } }), E = s('E', { sim: { knn: { n: 30, ev: 0.2 } } }), D = s('D', { su: { id: null } }), F = s('F', { fav: true, su: { id: null } });
  const got = U.suPick([...good, R, E, D, F], [D, E, R], 5);
  assert.deepEqual(got.map(x => x.market), ['F', 'R', 'G5', 'G4', 'G3'], '고른 코인 → 시완 추천 → 살 자리 (자리 없는 D·E 는 자리 다 차서 빠짐)');
  assert.deepEqual(got.map(x => x.suWhy), ['keep', 'sim', 'setup', 'setup', 'setup']);
  assert.equal(R.suSim, 1); assert.ok(!F.suSim, '고른 코인은 fav 로');
  const g2 = U.suPick([R, E, D], [D, E, R], 5);
  assert.deepEqual(g2.map(x => x.market), ['R', 'E']); assert.equal(E.suWhy, 'fill'); assert.equal(E.suSim, 1);
  // 자리 있는 시완 추천은 예전 그대로 (sim 아님)
  const RS = s('RS', { su: { id: 'pb', ev: 0.05 }, sim: { ri: 1 } });
  const g3 = U.suPick([RS], [RS], 5); assert.equal(g3.length, 0, 'v199: 기대가 문턱 아래인 자리는 빈자리를 안 채움'); assert.ok(!RS.suSim);
});

test('🎲 AI 직원 5개: 부른 코인 → 자리 없는 시완 추천·고른 코인 (기준 못 닿아도 · 시완 기대 높은 순 · 같으면 고른 코인) → 자리 기대 순 · 5개 안 넘음', () => {
  const P = Array.from({ length: 7 }, (_, i) => ({ market: `KRW-${i}`, su: { id: 'pb', ev: 1 - i / 10 } }));
  const m1 = { market: 'KRW-M1', su: { id: null }, suSim: 1, sim: { knn: { n: 9, ev: 0.1 } } }, m2 = { market: 'KRW-M2', fav: true, su: { id: null }, sim: { knn: { n: 9, ev: 0.1 } } }, m3 = { market: 'KRW-M3', su: { id: null }, suSim: 1, sim: { knn: { n: 9, ev: 0.3 } } };
  const fo = { market: 'KRW-F', focus: true, su: { id: null } };
  const ps = [...P, m1, m2, m3, fo], must = p => p?.su?.id == null && !!(p.fav || p.suSim), ev = p => p?.su?.ev;
  const ord = arr => arr.map(p => p.market).sort();
  assert.deepEqual(ord(A.aiPicksOf(ps, null, 0, 5, ev, must)), ord([fo, m3, m2, m1, P[0]]));
  const four = A.aiPicksOf(ps, null, 0, 4, ev, must); assert.deepEqual(ord(four), ord([fo, m3, m2, m1]));
  const three = A.aiPicksOf(ps, null, 0, 3, ev, must); assert.deepEqual(ord(three), ord([fo, m3, m2]), '같은 기대면 고른 코인 먼저');
  // 점수 줄: 기준에 못 닿아도 넣음
  const rows = ps.map(p => ({ p, best: p.su?.id ? 10 : 1 }));
  assert.deepEqual(ord(A.aiPicksOf(ps, rows, 5, 5, ev, must)), ord([m3, m2, m1, P[0], P[1]]), '못 닿는 부른 코인은 그대로 뺌');
  assert.deepEqual(ord(A.aiPicksOf(ps, rows, 5, 5, ev)), ord(P.slice(0, 5)), 'must 없으면 예전');
});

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

test('🎲 회의: 자리 없는 시완 추천·고른 코인은 합의 5/6 없이 토론 (suK) · 그 밖의 자리 없는 코인은 예전처럼 토론 안 함 · 큰 악재는 막음', async () => {
  mem.clear();
  const P = [pick('KRW-CCC', '씨씨', 3000, { id: null }, { suSim: 1 }), pick('KRW-DDD', '디디', 2000, { id: null })], sc = { TARO: [2, 2], DIANA: [2, 2] };
  const l1 = fakeLLM(sc, P), r1 = await A.runResearch(l1, ctx(P), io());
  assert.equal(r1.board.find(b => b.market === 'KRW-CCC').suK, 1); assert.notEqual(r1.notes['KRW-CCC'], NO); assert.ok(l1.calls.includes('BULL'));
  assert.equal(r1.notes['KRW-DDD'], NO, '시완이 안 넣은 자리 없는 코인은 예전처럼');
  // 차트 단타 끔이면 suK 없음 (예전 그대로)
  const r2 = await A.runResearch(fakeLLM(sc, P), ctx(P, { chartScalp: 'off' }), io());
  assert.ok(!r2.board.find(b => b.market === 'KRW-CCC').suK);
});

test('🎲 연결: market.js 콘솔 · agents.js suMust · README', () => {
  const mk = read('app/js/market.js'), ag = read('app/js/agents.js');
  assert.match(mk, /자리 없음 · 🎲 시완 추천 → 회의에 넣음 \(AI 직원이 봄\)/);
  assert.match(ag, /aiPicksOf\(all, kPreRows, kPreMin, AI_PICKS, suO \? p => p\?\.su\?\.ev : null, suO \? suMust : null\)/);
  assert.match(ag, /p\.focus \|\| p\.fav \|\| suMust\(p\)/);
  assert.match(read('app/README.md'), /🎲 시완 추천·고른 코인은 자리 없어도 회의에/);
});

test('🎲 회의 (후보 7개): 자리 없는 시완 추천은 살 자리 코인보다 먼저 AI 직원 5개 안 (ai0 아님) · 자리 없는 다른 코인은 AI 밖 · AI 5개 안 넘음', async () => {
  mem.clear();
  const G = Array.from({ length: 5 }, (_, i) => pick(`KRW-G${i}`, `지${i}`, 1000 + i, { id: 'pb', ev: 0.9 - i / 10, part: 0.5 }));
  const P = [...G, pick('KRW-DDD', '디디', 2000, { id: null }), pick('KRW-CCC', '씨씨', 3000, { id: null }, { suSim: 1 })];
  const r = await A.runResearch(fakeLLM({}, P), ctx(P), io()), B = m => r.board.find(b => b.market === m);
  assert.ok(!B('KRW-CCC').ai0, '시완 추천은 AI 직원이 봄'); assert.equal(B('KRW-DDD').ai0, 1, '시완이 안 넣은 자리 없는 코인은 AI 밖');
  assert.equal(B('KRW-G4').ai0, 1, '살 자리 꼴찌가 자리를 내줌'); assert.equal(r.board.filter(b => !b.ai0).length, 5);
});

test('🎲 회의: 자리 없는 시완 추천도 큰 악재(유의·상장 폐지)면 토론 안 함', async () => {
  mem.clear();
  const P = [pick('KRW-CCC', '씨씨', 3000, { id: null }, { suSim: 1 })], l = fakeLLM({ TARO: [2], DIANA: [2] }, P), a0 = l.ask;
  l.ask = async q => { const r = await a0(q); if (q.who === 'NOVA' && r.json) { r.json.news = [{ title: '씨씨 상장 폐지 예정', market: 'KRW-CCC', sentiment: '악재' }]; r.text = '```json\n' + JSON.stringify(r.json) + '\n```'; } return r; };
  const r = await A.runResearch(l, ctx(P), io());
  assert.ok(r.board[0].hv); assert.match(r.notes['KRW-CCC'], /🚫/); assert.ok(!l.calls.includes('BULL'));
});
