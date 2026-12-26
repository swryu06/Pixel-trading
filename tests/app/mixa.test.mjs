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
  cfg: { ...S.DEFAULT_SETTINGS, claudeKey: 'k', codeCrew: true, riskTeam: true, style: 'swing', relayUrl: '', strongFast: false, maxReview: 1, aiDailyBudgetKRW: 0, ...cfg }, snap: { picks, market: { btcKimchi: 1.2 } }, day: { trades: 0, realized: 0, aiKRW: 0 }, openCount: 0, btc15: -0.12,
  window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, zenOff: true, ...extra,
});
const io = () => { const said = [], notes = []; return { said, notes, say: (a, t) => said.push([a, t]), busy() {}, note: (a, n) => notes.push([a, n]), recall: () => [] }; };
const P2 = () => [pick('KRW-AAA', '에이', 1000, { candles: [[1, 2, 3, 4]], sf: { ...pick('', '', 1000).sf, m1: [1, 2, 3] } }), pick('KRW-BBB', '비비', 50, { sf: { ...pick('', '', 50).sf, ret15m: -0.6, upBars10m: 2, value5mVsAvg: 0.4 }, deriv: { fundingPct: 0.12, oiChg4hPct: 15, longShortRatio: 3, takerBuySell4h: 0.8 } })];
const totals = r => Object.fromEntries(r.board.map(b => [b.market, b.total]));
const by = (sent, w) => sent.filter(x => x.who === w);

test('📨 실제 요청: 민재·재윤·헌재 Haiku 깊게 (haiku-5-5 · high · adaptive · budget_tokens·temperature 없음) · 코드 숫자만 (봉 없음) · 비용은 직원별 해석 장부', async () => {
  mem.clear();
  const { l, sent, costs } = realLLM(), o = io();
  const r = await A.runResearch(l, ctx(P2()), o);
  for (const w of ['TARO', 'DIANA', 'LEVI']) {
    const q = by(sent, w); assert.equal(q.length, 1, `${w} 한 번: ${sent.map(x => x.who).join(',')}`);
    const { b, o: op } = q[0];
    assert.equal(b.model, 'claude-haiku-5-5'); assert.equal(b.output_config.effort, 'high'); assert.deepEqual(b.thinking, { type: 'adaptive' });
    assert.equal(b.temperature, undefined); assert.ok(!JSON.stringify(b).includes('budget_tokens'));
    assert.equal(op.timeout, X.MXA.timeoutMs); assert.equal(op.maxRetries, 0);
    assert.equal(b.output_config.format.type, 'json_schema');
    const s = JSON.stringify(b);
    assert.ok(!/candles|"m1"/.test(s), '봉 자료 안 보냄'); assert.match(s, /새로 계산하거나/); assert.match(s, /관계/);
    for (const c of cands(b)) { for (const v of Object.values(c.x)) assert.equal(typeof v, 'number'); assert.equal(typeof c.code, 'number'); assert.ok(Array.isArray(c.hits)); }
  }
  for (const k of ['TAROH', 'DIANAH', 'LEVIH']) assert.ok(costs.includes(k), k + ' 장부');
  assert.ok(!costs.includes('TARO') && !costs.includes('DIANA') && !costs.includes('LEVI'));
  assert.equal(by(sent, 'TAPE').length, 0, '🔢 하준은 코드 그대로');
  // 연습 기록: MXT·MXD·MXL · 재윤·헌재 칸은 코드 · MXU 없음
  for (const b of r.board) { assert.ok(['MXT', 'MXD', 'MXL'].every(k => Number.isFinite(b.parts[k])), JSON.stringify(b.parts)); assert.equal(b.parts.MXU, undefined); assert.ok(!('MXK' in b.parts)); }
  assert.ok(o.said.some(([a, t]) => a === 'DIANA' && /🤝 Haiku 해석 \(🧪 연습/.test(t)), '회의 기록에 한 줄');
  assert.ok(o.notes.some(([a, n]) => a === 'LEVI' && n.sections?.some(s => /Haiku 깊게 해석/.test(s.h))), '노트에 칸');
  assert.ok(r.analysts.mx?.TARO?.ok, '재회의용 보관');
});

test('🧾 답 검사: 받은 후보만 · −2~+2 · 0.25 단위 · 의견 60자 · 이상한 답 null', () => {
  const m = ['KRW-A', 'KRW-B', 'KRW-C'];
  const r = X.mxParse({ items: [{ market: 'KRW-A', score: 7, view: 'x'.repeat(100) }, { market: 'KRW-B', score: -3.3, view: 'b' }, { market: 'KRW-A', score: 0, view: 'dup' }, { market: 'KRW-Z', score: 1, view: 'z' }, { market: 'KRW-C', score: 0.3, view: 'c' }] }, m);
  assert.deepEqual(Object.keys(r).sort(), m);
  assert.equal(r['KRW-A'].s, 2); assert.equal(r['KRW-A'].v.length, 60); assert.equal(r['KRW-B'].s, -2); assert.equal(r['KRW-C'].s, 0.25);
  assert.equal(X.mxParse({ items: [{ market: 'KRW-A', score: 'x', view: '' }] }, m), null);
  assert.equal(X.mxParse(null, m), null); assert.equal(X.mxParse({ items: 'no' }, m), null); assert.equal(X.mxParse({ items: [{ market: 'KRW-Z', score: 1 }] }, m), null);
  assert.equal(X.MX_SCHEMA.additionalProperties, false); assert.deepEqual(X.MX_SCHEMA.properties.items.items.required, ['market', 'score', 'view']);
  // 자료: 이름표에 있는 숫자만 (배열·글·객체 뺌)
  assert.deepEqual(X.mxNums('LEVI', { fund: 0.01, oi: 3, ls: [1, 2], taker: 'x', ret: true, extra: 5 }), { fund: 0.01, oi: 3, ret: 1 });
});

test('⚡ 세 요청은 같이 시작 · 30초(여기선 짧게) 시간 초과 → 그 직원만 코드 · 다시 안 부름', async () => {
  mem.clear();
  const started = [], ends = [];
  const llm = { ask: q => { started.push(q.who); return q.who === 'DIANA' ? new Promise(() => {}) : new Promise(res => setTimeout(() => { ends.push(q.who); res({ json: { items: [{ market: 'KRW-AAA', score: 1, view: '좋음' }] } }); }, 20)); } };
  const c = ctx(P2());
  const rep = { items: [{ market: 'KRW-AAA', score: 0.5, evidence: ['e'], inp: { valX: 2 } }, { market: 'KRW-BBB', score: -0.5, evidence: [], inp: {} }] };
  const ps = X.mxStart(llm, c, { TARO: rep, DIANA: rep, LEVI: rep }, { keyOk: true, timeoutMs: 60 });
  assert.deepEqual(started, ['TARO', 'DIANA', 'LEVI'], '기다리지 않고 세 명 다 시작'); assert.equal(ends.length, 0);
  const t0 = Date.now(), r = await X.mxDone(ps);
  assert.ok(Date.now() - t0 < 3000, "시간 초과 + 2초 여유");
  assert.equal(r.TARO.ok, true); assert.equal(r.LEVI.ok, true);
  assert.equal(r.DIANA.ok, false); assert.equal(r.DIANA.why, '시간 초과');
  assert.equal(started.length, 3, '다시 안 부름');
  // 오류·이상한 답도 코드
  const bad = { ask: async q => (q.who === 'TARO' ? { json: { nope: 1 } } : Promise.reject(new Error('boom'))) };
  const r2 = await X.mxDone(X.mxStart(bad, c, { TARO: rep, LEVI: rep }, { keyOk: true }));
  assert.equal(r2.TARO.why, '이상한 답'); assert.equal(r2.LEVI.ok, false);
  assert.equal(X.mxUse({ mixA: 'auto' }, r2, { TARO: rep }).live.size, 0);
});

test('🧪 연습: 매매 점수판 합계는 ⚙ 끔과 똑같음 (Haiku 점수는 기록만) · 📐 민재 학습 입력(ti)·코드 점수(TC) 그대로', async () => {
  mem.clear();
  const a = await A.runResearch(realLLM().l, ctx(P2(), { mixA: 'off' }), io());
  mem.clear();
  const { l, sent } = realLLM();
  const b = await A.runResearch(l, ctx(P2()), io());
  assert.ok(by(sent, 'TARO').length === 1, 'Haiku 불림');
  assert.deepEqual(totals(b), totals(a), '합계 같음');
  for (const x of b.board) {
    const y = a.board.find(q => q.market === x.market);
    for (const k of ['TC', 'TB', 'DIANA', 'LEVI']) assert.equal(x.parts[k], y.parts[k], k);
    assert.deepEqual(x.ti, y.ti, '📐 학습 입력 그대로');
    assert.notEqual(x.parts.MXT, x.parts.TC);
  }
  assert.equal(a.board[0].parts.MXT, undefined, '끔: 기록 없음');
  // tarolearn 은 ti·xr 로만 배움 (Haiku 칸은 안 봄)
  const list = b.board.map(x => ({ src: 'TEAM', at: '2026-12-22T00:00:00Z', market: x.market, xr: 0.3, ti: x.ti || [0.4, 1.1, 6, 2.2, 70, 1, 1, 61], parts: x.parts })); // 스윙 회의는 ti 없음 → 스캘핑 모양 줄
  const g = TL.taroMeets(list); assert.equal(g.length, 1); assert.ok(g[0].rows.every(r => r.x && !('MXT' in r.x)));
  assert.ok(!read('app/js/tarolearn.js').includes('MXT'));
});

// 짝 기록 만들기: n 회의 (30분 간격) · 후보 3개 · Haiku 가 결과와 같은 쪽 (good) / 반대 (bad)
function team(who, n, { t0 = Date.parse('2026-12-01T00:00:00Z'), good = true, step = 30 * 60e3 } = {}) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const at = new Date(t0 + i * step).toISOString();
    for (let k = 0; k < 3; k++) {
      const y = [1, 0, -1][(k + i) % 3] + ((i * 7 + k) % 5) * 0.01, h = good ? y : -y, c = [0.5, -0.5, 0][(k + 2 * i) % 3];
      out.push({ src: 'TEAM', at, market: `KRW-C${k}`, xr: y, parts: { [X.MX_CODE[who]]: c, [X.MX_PART[who]]: h } });
    }
  }
  return out;
}

test('📏 증명 (직원마다): 짝 회의 30번↑ · 평균 > 0 · t > 1.5 · 앞뒤 절반 + → 실전 (auto 만) · 29번이면 아직', () => {
  mem.clear();
  const L30 = team('TARO', 30), L29 = team('TARO', 29);
  const e = X.mxEvidence('TARO', L30);
  assert.equal(e.n, 30); assert.ok(e.mean > 0 && e.t > 1.5 && e.h1 > 0 && e.h2 > 0, JSON.stringify(e)); assert.ok(X.mxPass(e));
  assert.equal(X.mxPass(X.mxEvidence('TARO', L29)), false);
  assert.equal(X.mxPass(X.mxEvidence('TARO', team('TARO', 40, { good: false }))), false, '못하면 안 됨');
  assert.equal(X.mxEvidence('DIANA', L30).n, 0, '직원마다 따로');
  const now = Date.parse('2026-12-03T00:00:00Z');
  assert.equal(X.mxTick({ mixA: 'shadow' }, L30, now), null, '연습만: 안 바뀜'); assert.equal(X.mxPhase('TARO', now), 'shadow');
  const t = X.mxTick({ mixA: 'auto' }, L30, now);
  assert.equal(t.say.length, 1); assert.equal(t.say[0].who, 'TARO'); assert.match(t.say[0].text, /실전/);
  assert.equal(X.mxPhase('TARO', now), 'live'); assert.equal(X.mxPhase('DIANA', now), 'shadow');
  assert.ok(X.mxLive({ mixA: 'auto' }, 'TARO', now) && !X.mxLive({ mixA: 'shadow' }, 'TARO', now) && !X.mxLive({ mixA: 'off' }, 'TARO', now));
  assert.ok(B.LEVER_KEYS.includes(X.MXA.st));
});

test('🟢 실전: 점수판에 Haiku 점수 (코드는 기록 그대로 · MXU) · 실패한 직원은 코드 · 재회의는 아까 해석', async () => {
  mem.clear();
  const now = Date.now();
  localStorage.setItem('pt.' + X.MXA.st, JSON.stringify({ TARO: { ph: 'live', at: now }, DIANA: { ph: 'live', at: now } }));
  const a = await (async () => { const s = mem.get('pt.' + X.MXA.st); const r = await A.runResearch(realLLM().l, ctx(P2(), { mixA: 'shadow' }), io()); mem.clear(); mem.set('pt.' + X.MXA.st, s); return r; })();
  const { l, sent } = realLLM(), o = io();
  const b = await A.runResearch(l, ctx(P2()), o);
  assert.equal(by(sent, 'LEVI').length, 1, '헌재는 연습 (부름)');
  assert.notDeepEqual(totals(b), totals(a), '합계 바뀜');
  const x = b.board.find(q => q.market === 'KRW-AAA'), y = a.board.find(q => q.market === 'KRW-AAA');
  assert.equal(x.parts.MXU, 3, '민재·재윤 실전'); assert.equal(x.parts.MXT, 2); assert.equal(x.parts.MXD, -2);
  assert.equal(x.parts.TB, 2, '민재 점수판 칸 = Haiku (짝 기록 없음 → 그대로)'); assert.equal(x.parts.TC, y.parts.TC, 'TC 는 코드');
  assert.equal(x.parts.DIANA, y.parts.DIANA, '재윤 칸은 코드'); assert.equal(x.parts.LEVI, y.parts.LEVI, '헌재 연습: 코드');
  assert.ok(o.said.some(([w, t]) => w === 'TARO' && /🟢 실전/.test(t)));
  // 실패 → 코드
  ANS.DIANA = () => { throw new Error('x'); };
  try {
    mem.set('pt.' + X.MXA.st, JSON.stringify({ DIANA: { ph: 'live', at: now } }));
    const o2 = io(), c = await A.runResearch(realLLM().l, ctx(P2()), o2);
    const z = c.board.find(q => q.market === 'KRW-AAA');
    assert.equal(z.parts.MXU, undefined); assert.equal(z.parts.MXD, undefined); assert.equal(z.parts.DIANA, y.parts.DIANA);
    assert.ok(o2.said.some(([w, t]) => w === 'DIANA' && /못 함 .*코드 점수/.test(t)));
  } finally { ANS.DIANA = hkAns('DIANA'); }
  // 코드 크기 맞춤: 짝 기록 20줄↑이면 표로
  const tab = X.mxMapOf('TARO', team('TARO', 10));
  assert.ok(Array.isArray(tab)); assert.ok(Math.abs(X.mxScale(tab, 5)) <= 2);
  // 재회의: 아까 해석 그대로 (0원)
  const ps = X.mxKeep(b.analysts.mx);
  assert.ok(ps.TARO.map['KRW-AAA']);
});

test('↩ 되돌림: 실전 뒤 짝 회의 20번↑ 평균 < 0 · t < −1 → 3일 코드 → 다시 연습 (그 뒤만 셈)', () => {
  mem.clear();
  const at = Date.parse('2026-12-10T00:00:00Z');
  localStorage.setItem('pt.' + X.MXA.st, JSON.stringify({ LEVI: { ph: 'live', at } }));
  const old = team('LEVI', 40, { t0: at - 40 * 30 * 60e3 }); // 실전 전 좋은 기록 (안 셈)
  const bad19 = team('LEVI', 19, { t0: at + 60e3, good: false }), bad = team('LEVI', 22, { t0: at + 60e3, good: false });
  const now = at + 2 * DAY;
  assert.equal(X.mxTick({ mixA: 'auto' }, [...old, ...bad19], now), null, '19번은 아직');
  const t = X.mxTick({ mixA: 'auto' }, [...old, ...bad], now);
  assert.match(t.say[0].text, /3일 코드/); assert.equal(X.mxPhase('LEVI', now), 'rest'); assert.equal(X.mxLive({}, 'LEVI', now), false);
  const st = JSON.parse(localStorage.getItem('pt.' + X.MXA.st));
  assert.equal(st.LEVI.until, now + 3 * DAY);
  // 쉬는 동안: 안 부름
  const ps = X.mxStart({ ask: () => { throw new Error('부르면 안 됨'); } }, ctx(P2()), { LEVI: { items: [{ market: 'KRW-AAA', score: 0 }] } }, { keyOk: true, now: now + DAY });
  return X.mxDone(ps).then(r => {
    assert.equal(r.LEVI.rest, 1);
    const t2 = X.mxTick({ mixA: 'auto' }, [...old, ...bad], now + 3 * DAY + 1);
    assert.match(t2.say[0].text, /다시 🧪 연습/);
    const s2 = JSON.parse(localStorage.getItem('pt.' + X.MXA.st));
    assert.equal(s2.LEVI.ph, 'shadow'); assert.equal(s2.LEVI.from, now + 3 * DAY);
    assert.equal(X.mxEvidence('LEVI', [...old, ...bad], { from: s2.LEVI.from }).n, 0, '새로 셈');
  });
});

test('💸 하루 1,500원 · AI 하루 예산 · 연습은 곁 일 몫 · 키 없음 → 안 부름 (코드)', async () => {
  mem.clear();
  const now = Date.now(), day = new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
  const cfg = { ...S.DEFAULT_SETTINGS, aiDailyBudgetKRW: 0 };
  assert.equal(X.mxSkip({ cfg, keyOk: true, now }), '');
  localStorage.setItem('pt.aicost', JSON.stringify({ [day]: { TAROH: 700, DIANAH: 500, LEVIH: 300 } }));
  assert.equal(X.mxCost(now), 1500); assert.equal(X.mxCost(now, 'DIANA'), 500);
  assert.match(X.mxSkip({ cfg, keyOk: true, now }), /1,500원 다 씀/);
  let n = 0; const r = await X.mxDone(X.mxStart({ ask: async () => { n++; return {}; } }, { cfg, day: {} }, { TARO: { items: [{ market: 'KRW-A', score: 0 }] } }, { keyOk: true, now }));
  assert.equal(n, 0); assert.equal(r.TARO.skip, 1);
  mem.clear();
  assert.match(X.mxSkip({ cfg: { ...cfg, aiDailyBudgetKRW: 1000 }, day: { aiKRW: 1000 }, keyOk: true, now }), /예산/);
  assert.match(X.mxSkip({ cfg: { ...cfg, aiDailyBudgetKRW: 1000 }, day: { aiKRW: 300, aiSide: 260 }, keyOk: true, now }), /곁 일/);
  assert.equal(X.mxSkip({ cfg: { ...cfg, aiDailyBudgetKRW: 1000 }, day: { aiKRW: 300, aiSide: 260 }, keyOk: true, now, live: true }), '', '실전은 곁 일 몫 안 봄');
  assert.equal(X.mxSkip({ cfg, keyOk: false, now }), '키 없음'); assert.equal(X.mxSkip({ cfg: { mixA: 'off' }, keyOk: true, now }), '끔');
  // ⚙ 끔: 회의에서 안 부름
  const { l, sent } = realLLM();
  await A.runResearch(l, ctx(P2(), { mixA: 'off' }), io());
  for (const w of ['TARO', 'DIANA', 'LEVI']) assert.equal(by(sent, w).length, 0, w);
});

test('☁️ 서버 → 폰: 작은 칸 (mxSlim → mxIn) · 📋 직원별 줄 · 카드 · stSlice · viewer', () => {
  mem.clear();
  const now = Date.parse('2026-12-03T00:00:00Z');
  localStorage.setItem('pt.' + X.MXA.st, JSON.stringify({ DIANA: { ph: 'live', at: now - DAY }, LEVI: { ph: 'rest', until: now + DAY } }));
  localStorage.setItem('pt.' + X.MXA.last, JSON.stringify({ at: now, v: { T: [['에이'.repeat(10), 1.5, '가'.repeat(80)]] } }));
  const list = team('TARO', 12);
  X.mxMemoReset();
  const s = X.mxSlim({ mixA: 'auto' }, now, { list, force: true });
  assert.ok(JSON.stringify(s).length < 1500, JSON.stringify(s).length);
  const v = X.mxIn(JSON.parse(JSON.stringify(s)));
  assert.equal(v.s.T.p, 'shadow'); assert.equal(v.s.T.n, 12); assert.equal(v.s.D.p, 'live'); assert.equal(v.s.L.p, 'rest'); assert.equal(v.s.L.u, now + DAY);
  assert.ok(v.v.T[0][0].length <= 12 && v.v.T[0][2].length <= 40);
  assert.equal(X.mxIn({ s: { T: { p: 'hack', n: -5 } }, v: { T: 'x' }, m: 'evil' }).s.T.p, 'shadow');
  const lines = X.mxLines({ mixA: 'auto' }, now, s);
  assert.equal(lines.length, 4);
  assert.match(lines[0], /📈 민재 해석: 🧪 연습 12\/30 · 평균 .* · t /); assert.match(lines[1], /💰 재윤 해석: 🟢 실전/); assert.match(lines[2], /📉 헌재 해석: ↩ 쉼 ~/);
  assert.match(X.mxHtml({ mixA: 'off' }), /끔/);
  assert.match(X.mxCard({ mixA: 'auto' }, now, s), /📈 민재[\s\S]*💰 재윤[\s\S]*📉 헌재/);
  assert.match(read('app/js/srvhost.js'), /mx: \(\(\) => \{ try \{ return mxSlim\(cfg, now\)/);
  assert.match(read('app/js/viewer.js'), /st\.mx = mxIn\(M\.mx\)/);
  assert.match(read('app/js/main.js'), /mxHtml\(engine\.cfg, Date\.now\(\), S\.srvView\(\) \? engine\.st\.mx : null\)/);
  assert.match(read('app/js/main.js'), /mxCard\(engine\.cfg, Date\.now\(\), S\.srvView\(\) \? engine\.st\.mx : null\)/);
  assert.match(read('app/index.html'), /id="mixacard"/);
});

test('🔢 하준 그대로 · 다인·유진·지훈·토론·리스크 안 건드림 · ⚙ 네 곳 · 💾 · SW · README · 비용표 이름', () => {
  assert.deepEqual([...X.MX_WHO], ['TARO', 'DIANA', 'LEVI']); assert.ok(!X.MX_WHO.includes('TAPE'));
  assert.equal(S.DEFAULT_SETTINGS.mixA, 'auto');
  const f = U.FIELDS.mixA; assert.equal(f[0], 'proof'); assert.ok(f[1].length <= 24, f[1]); assert.ok(f[2].length <= 40, f[2]);
  assert.match(read('app/index.html'), /<select name="mixA"><option value="auto">[^<]+<\/option><option value="shadow">[^<]+<\/option><option value="off">/);
  const m = read('app/js/main.js'); assert.match(m, /f\.elements\.mixA\.value = \['shadow', 'off'\]\.includes\(c\.mixA\)/); assert.match(m, /c\.mixA = \['shadow', 'off'\]\.includes\(f\.elements\.mixA\.value\)/);
  assert.ok(B.LEVER_KEYS.includes('mixaSt'));
  assert.match(read('app/sw.js'), /'js\/mixa\.js'/);
  const R = read('app/README.md'); assert.ok(R.indexOf('## v228.84 🤝 분석 직원 코드+Haiku 해석 (민재·재윤·헌재)') >= 0 && R.indexOf('## v228.84 🤝') <= R.indexOf('\n## ') + 1);
  assert.equal(N.nameOf('TAROH'), '민재 해석 (Haiku)'); assert.equal(N.nameOf('DIANAH'), '재윤 해석 (Haiku)'); assert.equal(N.nameOf('LEVIH'), '헌재 해석 (Haiku)');
  assert.equal(J.baseWho('LEVIH'), 'LEVI');
  const src = read('app/js/mixa.js');
  assert.ok(!/budget_tokens|temperature/.test(src)); assert.ok(!/claude-(opus|sonnet|fable)/.test(src));
  for (const f2 of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js']) assert.ok(!/mixa/.test(read(f2)), f2);
  assert.match(read('app/js/engine.js').trimEnd(), /installSp\(Engine\);$/);
});
