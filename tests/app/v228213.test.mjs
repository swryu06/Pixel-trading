// 🤝 v228.84 분석 직원 코드+Haiku 해석 (민재·재윤·헌재): 코드가 계산 → Haiku 깊게가 해석 · 연습 → 직원별 증명 → 실전 · 되돌림 · 하루 한도
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const A = await import('../../app/js/agents.js');
const X = await import('../../app/js/mixa.js');
const U = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const N = await import('../../app/js/names.js');
const J = await import('../../app/js/journal.js');
const TL = await import('../../app/js/tarolearn.js');
const { LLM } = await import('../../app/js/llm.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const DAY = 86400e3;

const pick = (m, name, price, o = {}) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: { spreadPct: 0.1, imbalance: 0.2 },
  sf: { price, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } },
  deriv: { fundingPct: 0.01, oiChg4hPct: 3, longShortRatio: 1.2, takerBuySell4h: 1.05 }, ...o });
const none = { metric: 'none', op: '>=', thr: 0 };
const HV = v => ({ verdict: v, reasons: `${v} 이유 (근거 T1)`, risk_codes: [], stop: 0, target: 0, size: 0 });
const cands = b => { const u = b.messages.map(m => (Array.isArray(m.content) ? m.content.map(c => c.text || '').join('') : String(m.content))).join(''); const i = u.indexOf('자료(JSON): '); return JSON.parse(u.slice(i + 10)).cands; };
let HK = { TARO: 2, DIANA: -2, LEVI: 1.5 }; // Haiku 가 줄 점수 (후보 순서대로 부호 뒤집기용 · 첫 후보 값)
const hkAns = who => b => ({ items: cands(b).map((c, i) => ({ market: c.m, score: i === 0 ? HK[who] : -HK[who], view: `${who} 해석 ${c.n}` })) });
const ANS = {
  NOVA: () => ({ summary: '뉴스', mood: '', news: [], items: [] }),
  VIBE: () => ({ regime: 'risk_on', summary: '좋음', evidence: [], items: [] }),
  BULL: () => ({ conclusion: '사자', text: '숫자 근거', claims: [{ metric: 'r15', op: '>=', thr: 1, and: none }] }),
  BEAR: () => ({ conclusion: '사지 말자', text: '숫자 근거', claims: [{ metric: 'buy', op: '<=', thr: 50, and: none }] }),
  AGGR: () => HV('approve'), CONS: () => HV('approve'), NEUT: () => HV('approve'),
  ACE: () => ({ decision: 'HOLD', confidence: 30, size_multiplier: 1, premortem: '밀리면', risk_codes: ['sell_pressure'], risk_evidence: 'T1', summary: '관망' }),
  TARO: hkAns('TARO'), DIANA: hkAns('DIANA'), LEVI: hkAns('LEVI'),
};
function realLLM() {
  const sent = [], costs = [];
  const l = new LLM({ apiKey: 'k', model: 'claude-opus-5-6', agentModels: { ...S.DEFAULT_SETTINGS.agentModels }, onCost: (usd, tok, who) => costs.push(who) });
  l.netWaits = [];
  let cur = '', chain = Promise.resolve();
  l.client = { beta: { messages: { create: async (b, o) => {
    sent.push({ who: cur, b: JSON.parse(JSON.stringify(b)), o });
    const j = (ANS[cur] || (() => { throw new Error('부르면 안 되는 직원: ' + cur); }))(b);
    return { model: b.model, stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(j) }], usage: { input_tokens: 100, output_tokens: 50 } };
  } } } };
  const ask0 = l.ask.bind(l);
  l.ask = q => { const p = chain.then(() => { cur = q.who; return ask0(q); }); chain = p.catch(() => {}); return p; };
  return { l, sent, costs };
}
const ctx = (picks, cfg = {}, extra = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, claudeKey: 'k', codeCrew: true, riskTeam: true, style: 'swing', relayUrl: '', strongFast: false, maxReview: 1, aiDailyBudgetKRW: 0, mixRe: 'live' /* 🤝 v228.100 합의·재정리는 mixre.test 에서 */, ...cfg }, snap: { picks, market: { btcKimchi: 1.2 } }, day: { trades: 0, realized: 0, aiKRW: 0 }, openCount: 0, btc15: -0.12,
  window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, zenOff: true, ...extra,
});
const io = () => { const said = [], notes = []; return { said, notes, say: (a, t) => said.push([a, t]), busy() {}, note: (a, n) => notes.push([a, n]), recall: () => [] }; };
const P2 = () => [pick('KRW-AAA', '에이', 1000, { candles: [[1, 2, 3, 4]], sf: { ...pick('', '', 1000).sf, m1: [1, 2, 3] } }), pick('KRW-BBB', '비비', 50, { sf: { ...pick('', '', 50).sf, ret15m: -0.6, upBars10m: 2, value5mVsAvg: 0.4 }, deriv: { fundingPct: 0.12, oiChg4hPct: 15, longShortRatio: 3, takerBuySell4h: 0.8 } })];
const totals = r => Object.fromEntries(r.board.map(b => [b.market, b.total]));
const by = (sent, w) => sent.filter(x => x.who === w);

const T = await import('../../app/js/mixcode.js');
test('💸 회의: 해석·재정리 Haiku 요청 0 · 말풍선 모양 그대로 · 점수는 코드 점수 (해석 끔과 같은 점수판)', async () => {
  mem.clear(); const a = await A.runResearch(realLLM().l, ctx(P2(), { mixA: 'off' }), io());
  mem.clear(); const { l, sent } = realLLM(), o = io(), r = await A.runResearch(l, ctx(P2()), o);
  assert.ok(!JSON.stringify(sent).includes('해석 담당') && !JSON.stringify(sent).includes('마지막 정리 담당'), 'AI 해석·재정리 요청 없음');
  assert.deepEqual(r.board.map(b => [b.market, b.score]), a.board.map(b => [b.market, b.score]), '코드 점수만 쓸 때와 같은 점수판');
  assert.ok(r.board.every(b => b.parts.MXT === undefined && b.parts.MCT === undefined && b.parts.MXU === undefined), '증명 기록에 안 섞임');
  const said = JSON.stringify(o); assert.match(said, /🤝 코드 해석 \(🟢 실전 · 코드 점수 · 0원\): /); assert.doesNotMatch(o.said.filter(x => String(x[1]).startsWith('🤝')).map(x => x[1]).join(' '), /undefined|NaN|Haiku/);
  assert.ok(S.load(X.MXA.last, null)?.v, '카드 한 줄 저장');
  mem.clear(); const c = realLLM(); await A.runResearch(c.l, ctx(P2(), { mixTpl: 'off' }), io()); assert.ok(JSON.stringify(c.sent).includes('해석 담당'), '⚙ 끔 = 예전 Haiku');
});
test('💸 한 줄 문장: 숫자 그대로 · 엇갈리면 재정리 · 자료 없으면 지어내지 않음 · 60자', () => {
  const t = T.mtItem('TARO', { score: 1, inp: { valX: 3, ret5m: 0.8, ret15m: 1.2, rsi: 80, ema: true, up10: 7, pos: 97 } });
  assert.equal(t.s, 1); assert.equal(t.v, '거래대금 3배에 상승 · 다만 RSI 80 과열'); assert.match(t.w, /좋음 거래대금 3배에 상승 ↔ 나쁨 RSI 80 과열 → 좋은 쪽/);
  assert.match(T.mtItem('TARO', { score: -1, inp: { ret15m: -1, ema: false, down1h: true } }).v, /15분 -1% · 1시간 하락 추세/);
  assert.equal(T.mtItem('LEVI', { score: 0, inp: null }).v, '바이낸스 선물 없음'); assert.equal(T.mtItem('LEVI', { score: 0, inp: { fund: 0.01 } }).v, '펀딩비 0.01% 평범');
  assert.match(T.mtItem('DIANA', { score: -0.5, inp: { valX: 0.3, spread: 0.3, kimchi: 4, btcK: 1.2 } }).v, /한산 · 호가 차이 0.3%/);
  for (const w of X.MX_WHO) for (const inp of [null, {}, { valX: null, rsi: undefined }]) { const v = T.mtItem(w, { score: 0, inp }).v; assert.ok(v && v.length <= 60 && !/undefined|NaN|null/.test(v), v); }
  const r = T.mtRun({}, { TARO: { items: [{ market: 'KRW-A', score: 1, inp: { valX: 3, ret5m: 1, rsi: 80 } }] } });
  assert.match(T.mtReSay({}, r.TARO, {}), /^🤝 합의·재정리 \(✅ 실전 · 코드 0원\): 숫자 엇갈림 1개 정리 · A \+1 /); assert.equal(T.mtReSay({ mixRe: 'off' }, r.TARO, {}), '');
  assert.equal(T.mtRun({ mixA: 'off' }, { TARO: { items: [{ market: 'KRW-A', score: 1 }] } }), null); assert.equal(T.mtRun({ mixTpl: 'off' }, {}), null);
  assert.match(T.mtCard({}, { T: [['A', 1, '<b>']] }), /&lt;b&gt;/); assert.equal(S.DEFAULT_SETTINGS.mixTpl, 'on');
  assert.match(read('app/sw.js'), /js\/mixcode\.js/); assert.match(read('app/index.html'), /name="mixTpl"/);
});
