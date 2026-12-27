// 🚦📰📋 v183: 토론 전 살 수 있나 확인 · 기찬 뉴스 재사용 넓힘 · 증명까지 남은 날(D-n)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const V = await import('../../app/js/v183.js');
const L = await import('../../app/js/levers.js');
const N = await import('../../app/js/news.js');
const J = await import('../../app/js/journal.js');
const { runResearch, nova } = await import('../../app/js/agents.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

// ── 🚦 preBlock (코드) ────────────────────────────────────────────────────
test('🚦 시간대 쉼: 앞으로 90분 내내 쉼일 때만 거름 · 중간에 풀리면 안 거름', () => {
  const T0 = Date.parse('2026-12-21T01:00:00Z');
  assert.ok(V.PRE.horizonMin >= 90);
  const allDay = () => '🕒 이 시간대 새 매수 쉼 (9~12시 · 증명)';
  assert.deepEqual(V.preBlock({ market: 'KRW-A' }, { hourPaused: allDay, now: T0 }), { kind: 'hour', why: allDay() });
  const endsSoon = t => (t < T0 + 60 * 60e3 ? '쉼' : ''); // 60분 뒤 풀림 → 대기 작전으로 살 수 있음
  assert.equal(V.preBlock({ market: 'KRW-A' }, { hourPaused: endsSoon, now: T0 }), null);
  assert.equal(V.preBlock({ market: 'KRW-A' }, { hourPaused: () => '', now: T0 }), null);
  assert.equal(V.preBlock({ market: 'KRW-A' }, { hourPaused: () => { throw new Error('x'); }, now: T0 }), null, '터지면 안 거름');
});
test('🚦 업비트 공지: 막는 시간이 충분히 남았을 때만 · 🔁 재회의: 1등이고 재회의 회의가 아닐 때만', () => {
  const now = 1e12, H = V.PRE.horizonMin * 60e3;
  assert.equal(V.preBlock({ market: 'KRW-A' }, { st: { upBlock: { 'KRW-A': now + H + 60e3 } }, now })?.kind, 'upbit');
  assert.equal(V.preBlock({ market: 'KRW-A' }, { st: { upBlock: { 'KRW-A': now + 10 * 60e3 } }, now }), null);
  const st = { reMeet: { market: 'KRW-A' } };
  assert.equal(V.preBlock({ market: 'KRW-A' }, { st, top: true, now })?.kind, 'remeet');
  assert.equal(V.preBlock({ market: 'KRW-A' }, { st, top: false, now }), null, '1등이 아니면 이 회의에서 재회의 예약이 바뀔 수 있음');
  assert.equal(V.preBlock({ market: 'KRW-A' }, { st, top: true, via: 'remeet', now }), null);
  assert.equal(V.preBlock({ market: 'KRW-B' }, { st, top: true, now }), null);
  assert.equal(V.preBlock(null, {}), null);
});
test('🚦 엔진: ⚡ 빠른 돌파 주문 중은 안 거름 · canBuy 는 터지면 null · 재회의 예약 막음 · 결과 이름', () => {
  const eng = { st: { upBlock: {} }, via: 'meet', fastIn: 'KRW-A', hourPaused: () => '' };
  assert.equal(V.methods.canBuy.call(eng, { market: 'KRW-A' }, { top: true }), null);
  assert.equal(V.methods.canBuy.call({ get st() { throw new Error('x'); } }, { market: 'KRW-A' }), null);
  const en = read('app/js/engine.js');
  assert.match(en, /if \(res\.pskip\?\.some\(x => x\.market === b\.market\)\) return;/);
  assert.match(en, /canBuy: \(p, o\) => this\.canBuy\?\.\(p, o\) \|\| null/);
  assert.ok(J.OUTCOME_LABEL.pskip?.[0].includes('🚦'));
});

// ── 🚦 회의 (runResearch) ────────────────────────────────────────────────
const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null });
const PICKS = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000)];
function fakeLLM(script, picks) {
  const calls = [];
  return { calls, async ask(q) {
    const { who } = q; calls.push(who);
    const items = picks.map((p, i) => ({ market: p.market, score: [2, 2][i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
    let j;
    if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
    else if (who === 'BULL' || who === 'BEAR') return { text: `${who} 의견`, json: null };
    else j = script[who].shift();
    return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
  } };
}
const ZEN = v => ({ verdict: v, conviction: 60, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: [] });
const PLAN = { stop_price: 1960, target_price: 2060, size_pct: 50, rationale: '', summary: '계획' };
const BUY = { decision: 'BUY', confidence: 80, summary: '산다' };
// 둘 다 민재 2점 × 1.5 = 3점 (기준 1 · 2순위도 경계선 아님)
const W = { ...Object.fromEntries(['DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'].map(a => [a, { n: 20, w: 0 }])), TARO: { n: 20, w: 1.5 } };
const ctx = (extra = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, stfPlan: 'off', codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 2 }, snap: { picks: PICKS.map(p => ({ ...p })), market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-20', weights: W, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, ...extra,
});
const io = () => { const said = []; return { said, busy() {}, say: (a, t) => said.push([a, t]), note() {}, recall: () => [] }; };

test('🚦 회의: 1등이 어차피 못 사면 토론·도현·승우 안 부르고 2등 심사 · 점수판 줄 그대로 · 아낀 수', async () => {
  mem.clear();
  const saved = [], llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS), o = io();
  const canBuy = (p, { top }) => (p.market === 'KRW-AAA' ? { kind: 'hour', why: '🕒 이 시간대 새 매수 쉼', top } : null);
  const r = await runResearch(llm, ctx({ canBuy, aiSaved: k => saved.push(k) }), o);
  assert.equal(r.board.length, 2, '점수판 줄은 그대로');
  assert.equal(llm.calls.filter(c => c === 'ZEN').length, 1, '도현은 2등만');
  assert.equal(llm.calls.filter(c => c === 'BULL').length, 1);
  assert.equal(r.decision, 'BUY'); assert.equal(r.market, 'KRW-BBB');
  assert.deepEqual(r.pskip, [{ market: 'KRW-AAA', why: '🕒 이 시간대 새 매수 쉼' }]);
  assert.match(r.notes['KRW-AAA'], /^🚦 심사 안 함: 어차피 못 사요/);
  assert.ok(o.said.some(([a, t]) => a === 'ZEN' && /^🚦 에이: 어차피 못 사요 \(🕒 이 시간대 새 매수 쉼\) → 다음 후보$/.test(t)));
  assert.ok(o.said.some(([, t]) => /1순위 에이은\(는\) 🚦 어차피 못 사서 건너뛰었습니다\. 2순위 비비/.test(t)));
  assert.deepEqual(saved, ['pre']);
});
test('🚦 회의: 다 못 사면 회의실 AI 0번 · reason pskip · 못 거르면(null·터짐) 예전 그대로', async () => {
  mem.clear();
  const llm = fakeLLM({}, PICKS), o = io();
  const r = await runResearch(llm, ctx({ canBuy: () => ({ kind: 'hour', why: '쉼' }) }), o);
  assert.equal(r.reason, 'pskip'); assert.equal(r.decision, 'HOLD'); assert.equal(r.board.length, 2);
  for (const w of ['BULL', 'BEAR', 'ZEN', 'BLITZ', 'ACE']) assert.ok(!llm.calls.includes(w), w);
  assert.equal(r.pskip.length, 2);
  assert.ok(o.said.some(([, t]) => /^🚦 비비: 어차피 못 사요 \(쉼\) → 토론 안 함 \(AI 아낌\)$/.test(t)));
  for (const canBuy of [() => null, () => { throw new Error('x'); }, undefined]) {
    mem.clear();
    const l2 = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS);
    const r2 = await runResearch(l2, ctx(canBuy ? { canBuy } : {}), io());
    assert.equal(r2.market, 'KRW-AAA'); assert.ok(!r2.pskip); assert.equal(l2.calls.filter(c => c === 'ZEN').length, 1);
  }
});

// ── 📰 기찬 재사용 ────────────────────────────────────────────────────────
const art = (title, extra = {}) => ({ id: N.articleId(title), title, summary: '', source: 's', at: Date.now(), ...extra });
const C = (ids, coins) => ({ src: 'rss', date: '2026-12-21', fullAt: Date.now() - 10 * 60e3, ids, coins });
test('📰 rssReuse: 새 후보에 기사 없음 → 재사용 · 새 후보 기사 있음 → 다시 · 새 기사 → 다시 · 60분 한도', () => {
  const now = Date.now(), A = [art('비트코인 1억 회복'), art('리플 소송 종결')], ids = A.map(a => a.id);
  const xrp = { market: 'KRW-XRP', name: '엑스알피' }, sol = { market: 'KRW-SOL', name: '솔라나' }, ada = { market: 'KRW-ADA', name: '에이다' };
  assert.equal(N.rssReuse(C(ids, ['KRW-XRP']), A, [xrp], '2026-12-21', now), true);
  assert.equal(N.rssReuse(C(ids, ['KRW-XRP']), A, [xrp, sol], '2026-12-21', now), true, '솔라나 기사 없음 → 재사용');
  const A2 = [...A.slice(0, 1), art('솔라나 업그레이드 예정')];
  assert.equal(N.rssReuse(C(A2.map(a => a.id), ['KRW-XRP']), A2, [xrp, sol], '2026-12-21', now), false, '솔라나 기사 있음 → AI');
  assert.equal(N.rssReuse(C(ids, ['KRW-XRP']), [...A, art('새 기사')], [xrp], '2026-12-21', now), false, '새 기사 → AI');
  assert.equal(N.rssReuse({ ...C(ids, ['KRW-XRP']), fullAt: now - 61 * 60e3 }, A, [xrp, sol], '2026-12-21', now), false, '60분 한도 그대로');
  // 카르다노(별칭) · 영어 이름(전체 코인 이름표) · 기사에 붙은 후보 표시
  const A3 = [art('카르다노 재단 발표')];
  assert.equal(N.rssReuse(C(A3.map(a => a.id), []), A3, [ada], '2026-12-21', now), false);
  const A4 = [art('Solana ETF filing')], all = [{ market: 'KRW-SOL', korean_name: '솔라나', english_name: 'Solana' }];
  assert.equal(N.rssReuse(C(A4.map(a => a.id), []), A4, [sol], '2026-12-21', now), true, '이름표가 없으면 영어 이름은 모름');
  assert.equal(N.rssReuse(C(A4.map(a => a.id), []), A4, [sol], '2026-12-21', now, 60, all), false, '전체 코인 이름표로 찾음');
  const A5 = [art('그 코인 급등', { market: 'KRW-SOL' })];
  assert.equal(N.rssReuse(C(A5.map(a => a.id), []), A5, [sol], '2026-12-21', now), false);
});

const NOW = Date.now();
const rfc = h => new Date(NOW - h * 3600e3).toUTCString();
const item = (t, h) => `<item><title>${t}</title><link>https://x/${encodeURIComponent(t)}</link><pubDate>${rfc(h)}</pubDate></item>`;
const feed = items => `<rss><channel>${items.join('')}</channel></rss>`;
const fetchOf = titles => async url => { const u = new URL(url); return { ok: true, status: 200, text: async () => (u.pathname === '/news/blockmedia' ? feed(titles.map(t => item(t, 1))) : feed([])) }; };
const novaCtx = (picks, cache, titles, extra = {}) => {
  const saved = [], aiSaved = [];
  return { saved, aiSaved, ctx: { cfg: { ...S.DEFAULT_SETTINGS, stfPlan: 'off', relayIP: '1.2.3.4', relayKey: 'k', style: 'swing' }, today: '2026-12-21', snap: { picks: picks.map(p => ({ ...p, ticker: { price: 1 } })), market: {} }, day: {}, newsCache: cache, saveNews: c => saved.push(c), aiSaved: k => aiSaved.push(k), newsFetch: fetchOf(titles), weights: {}, agentLessons: () => [], ...extra } };
};
test('📰 기찬: 기사 없는 새 후보 → AI 안 부르고 0점 · 캐시에 더함(60분 시각 그대로) · 아낀 수 · 기사 있는 새 후보 → AI', async () => {
  mem.clear();
  N.FEED_CACHE.clear();
  const titles = ['리플 유의종목 해제'], xrp = { market: 'KRW-XRP', name: '엑스알피' }, sol = { market: 'KRW-SOL', name: '솔라나' };
  const asks = [];
  const llm = { ask: async o => { asks.push(o); const id = JSON.parse(o.user.split('):\n')[1].split('\n')[0])[0].id; return { json: { summary: '리플 호재', mood: '', tags: [{ id, sentiment: '호재', impact: '보통', market: 'KRW-XRP' }], items: [{ market: 'KRW-XRP', score: 1, view: '해제', evidence: ['리플 유의종목 해제'] }] } }; } };
  const a = novaCtx([xrp], null, titles);
  await nova(llm, a.ctx); assert.equal(asks.length, 1); const cache = a.saved[0];
  const b = novaCtx([xrp, sol], cache, titles);
  const r = await nova(llm, b.ctx);
  assert.equal(asks.length, 1, 'AI 안 부름'); assert.equal(r.mode, 'reuse'); assert.equal(r.reuseNew, 1);
  assert.deepEqual(r.items.find(i => i.market === 'KRW-SOL'), { market: 'KRW-SOL', score: 0, view: '관련 새 소식 없음 (중립)', evidence: [] });
  assert.equal(r.items.find(i => i.market === 'KRW-XRP').score, 1);
  assert.deepEqual(b.aiSaved, ['news']);
  assert.deepEqual(b.saved[0].coins.sort(), ['KRW-SOL', 'KRW-XRP']); assert.equal(b.saved[0].fullAt, cache.fullAt);
  // 같은 후보로 다시: 예전 규칙으로도 재사용 → 아낀 수 안 셈
  const c = novaCtx([xrp, sol], b.saved[0], titles); await nova(llm, c.ctx);
  assert.equal(asks.length, 1); assert.deepEqual(c.aiSaved, []);
  // 새 후보 기사가 있으면 AI (리플 기사가 엑스알피 후보 기사 · 새 후보 리플 대신 기사 있는 새 후보)
  N.FEED_CACHE.clear();
  const titles2 = ['리플 유의종목 해제', '솔라나 업그레이드'];
  const d = novaCtx([xrp], null, titles2); await nova(llm, d.ctx); assert.equal(asks.length, 2);
  const e = novaCtx([xrp, sol], d.saved[0], titles2); const r2 = await nova(llm, e.ctx);
  assert.equal(asks.length, 3, '솔라나 기사 있음 → AI'); assert.equal(r2.mode, 'rss'); assert.deepEqual(e.aiSaved, []);
  N.FEED_CACHE.clear();
});

// ── 💸 아낀 숫자 ──────────────────────────────────────────────────────────
test('🚦📰 아낀 수: 하루씩 · 7일 합계 · 직원별 한 번 평균 비용으로 약 ₩ · 직무표 줄 · 💸 카드 한 줄', () => {
  mem.clear();
  const now = Date.parse('2026-12-21T03:00:00Z');
  assert.deepEqual(V.saveKit(now), ['🚦 0번 · 📰 0번 (7일)', '아직 없음']);
  V.addSave('pre', now); V.addSave('pre', now); V.addSave('news', now); V.addSave('bad', now);
  V.addSave('pre', now - 10 * 86400e3); // 7일 밖
  assert.deepEqual(S.load(V.SAVE_KEY, {})['2026-12-21'], { pre: 2, news: 1 });
  let s = V.saveSum(7, now); assert.equal(s.pre, 2); assert.equal(s.news, 1); assert.equal(s.krw, null);
  assert.deepEqual(V.saveKit(now), ['🚦 2번 · 📰 1번 (7일)', '원은 비용 기록이 쌓이면']);
  S.save('aicache', { '2026-12-20': { BULL: { in: 1, read: 0, n: 2, krw: 40 }, BEAR: { in: 1, read: 0, n: 2, krw: 40 }, ZEN: { in: 1, read: 0, n: 1, krw: 50 }, ACE: { in: 1, read: 0, n: 1, krw: 100 }, NOVA: { in: 1, read: 0, n: 4, krw: 120 } } });
  s = V.saveSum(7, now); assert.equal(s.judge, 190); assert.equal(s.nova, 30); assert.equal(s.krw, 2 * 190 + 30);
  assert.deepEqual(V.saveKit(now), ['🚦 2번 · 📰 1번 (7일)', '약 ₩410 아낌']);
  assert.equal(V.saveLine(now), '🚦 토론 전 걸러 아낀 회의 2번 · 📰 기찬 다시 안 부른 1번 · 약 ₩410 (7일)');
  assert.match(read('app/js/kit.js'), /add\('aisave', '🚦📰 AI 아낌', \(\) => saveKit\(\)\)/);
  assert.match(read('app/js/main.js'), /saveLine\(\)/);
});

// ── 📋 D-n ────────────────────────────────────────────────────────────────
const row = (ev, extra = {}) => ({ key: 'gray', ko: '🌫 회색 구간', kind: 'buy-more', state: 'wait', ev: { B: 0, n: 0, mean: null, t: null, crit: 3, minDays: 8, minN: 20, dir: 1, unit: '날짜', ...ev }, near: 0.5, ...extra });
test('📋 어림: 모자란 날짜 · 묶음 ÷ 속도 · t 가 기준에 닿을 묶음 · 2번 연속 1일', () => {
  const now = Date.parse('2026-12-21T03:00:00Z');
  // 날짜 4/8 · 묶음 12/20 · 평균 속도 3/일 · t 3 ≥ 기준 3 → 날짜 4일 · 묶음 8/3 → 3일 → 4 + 1 = 5
  let x = L.leverEta(row({ B: 4, n: 12, t: 3 }), {}, now);
  assert.deepEqual(x, { d: 5, date: '12/26', rate: 3, src: '평균' });
  // 최근 7일 기록: 5일 전 n 2 → 10/5 = 2/일 · 묶음 8 → 4일 · 날짜 4 → 4 + 1
  x = L.leverEta(row({ B: 4, n: 12, t: 3 }), { gray: [['2026-12-16', 0, 2], ['2026-12-20', 3, 10]] }, now);
  assert.equal(x.src, '7일'); assert.equal(x.rate, 2); assert.equal(x.d, 5);
  // t 1.5 < 기준 3 → 묶음 12 × (3/1.5)² = 48 → 36 ÷ 3 = 12일 → 13
  x = L.leverEta(row({ B: 4, n: 12, t: 1.5 }), {}, now); assert.equal(x.d, 13); assert.equal(x.date, '01/03');
  // t 가 반대쪽 · 너무 멀면 '지금 추세론 못 넘음'
  assert.deepEqual(L.leverEta(row({ B: 4, n: 12, t: -0.5 }), {}, now), { no: true, why: 'trend', rate: 3 });
  assert.equal(L.leverEta(row({ B: 4, n: 12, t: 0.2 }), {}, now).why, 'trend');
  assert.equal(L.etaText(L.leverEta(row({ B: 4, n: 12, t: 0.2 }), {}, now)), '📅 지금 추세론 못 넘음 (어림)');
  assert.equal(L.etaText({ d: 9, date: '12/30' }), '📅 빠르면 12/30 (어림 · D-9)');
  assert.equal(L.etaText(L.leverEta(row({ B: 0, n: 0 }), {}, now)), '📅 어림: 기록이 더 필요');
  // 덜 사게 하는 장치 (dir −1): t −3 ≤ −기준
  assert.equal(L.leverEta(row({ B: 8, n: 20, t: -3, dir: -1 }), {}, now).d, 1);
  // 어림 안 하는 줄: 켜짐 · 꺼짐 · 그림자 · 방식 · 규칙 · 글 근거
  for (const r of [row({ B: 4, n: 12, t: 3 }, { state: 'open' }), row({ B: 4, n: 12, t: 3 }, { state: 'shadow' }), row({ B: 4, n: 12, t: 3 }, { kind: 'info' }), row({ txt: '규칙' }), row({ B: 4, n: 12, t: 3 }, { rule: true })]) assert.equal(L.leverEta(r, {}, now), null);
  // 12시간 칸 (⚡ 빠른 돌파): 칸 2개 = 하루
  x = L.leverEta(row({ B: 4, n: 20, t: 3, minDays: 8, unit: '12시간 칸' }), {}, now); assert.equal(x.d, 3);
});
test('📋 하루 기록 lvEta: 오늘 칸 덮어씀 · 8일만 · 칩 글 · 현황판 줄 📅', () => {
  mem.clear();
  const now = Date.parse('2026-12-21T03:00:00Z');
  const h = L.etaNote([row({ B: 4, n: 12 })], now, { gray: [['2026-12-01', 0, 0], ['2026-12-20', 3, 10], ['2026-12-21', 3, 11]] });
  assert.deepEqual(h, { gray: [['2026-12-20', 3, 10], ['2026-12-21', 4, 12]] });
  const cfg = { ...S.DEFAULT_SETTINGS };
  const c = L.dnChip(cfg, now);
  assert.match(c.text, /^📋 켜짐 \d+( · 막힘 \d+)? · (가장 가까운 장치: .+ 약 D-\d+|증명 중 \d+개 · 지금 추세론 아직 멀어요|증명 중인 장치 없음)$/);
  assert.ok(S.load(L.ETA.key, null), '하루 기록 저장');
  // 회색 구간 근거를 넣으면 가장 가까운 장치로
  S.save('scoreBar', { gray: { risk_on: { chk: { B: 6, n: 18, t: 4, crit: 3, day: '2026-12-20' } } } });
  const c2 = L.dnChip(cfg, now + 11 * 60e3 + 1);
  assert.match(c2.text, /가장 가까운 장치: 🌫 회색 구간 약 D-\d+$/);
  const html = L.leverCard(cfg, now + 12 * 60e3);
  assert.match(html, /<div class="lveta">📅 (빠르면 \d\d\/\d\d \(어림 · D-\d+\)|지금 추세론 못 넘음 \(어림\)|어림: 기록이 더 필요)<\/div>/);
  assert.match(html, /📅 날짜는 어림이에요/);
});
test('📋 화면 연결: 트레이딩 탭 칩 · 기록 탭에서 현황판만 펼침 (v181 전부 접기 뒤) · 📦 서비스 워커 pt-v198 · README', () => {
  const html = read('app/index.html'), main = read('app/js/main.js'), own = read('app/js/owner.js');
  assert.match(html, /<section id="tab-trade" class="tab">\s*<button type="button" id="dn-chip" class="dnchip">/);
  assert.match(main, /function openLevers\(\) \{\s*showTab\('record'\);\s*const card = owner\?\.openOnly\?\.\('leverscard'\);/);
  assert.match(main, /if \(name !== prev && name === 'record'\) owner\?\.collapseAll\?\.\(\);/);
  assert.match(own, /const openOnly = key => \{[\s\S]*?F = \{ \[key\]: 1 \}; applyFold\(\);/);
  const sw = read('app/sw.js'); assert.match(sw, /^const V = 'pt-v228.120';$/m); assert.ok(sw.includes("'js/v183.js'"));
  const md = read('app/README.md'); assert.match(md, /## 🚦📰📋 v183 비용 줄이기 · 증명 D-n/); assert.ok(md.indexOf('## 🚦📰📋 v183') < md.indexOf('## 🤝 v182'));
  assert.match(md, /서비스 워커 `pt-v198`/);
});
