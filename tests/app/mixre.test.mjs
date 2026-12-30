// 🤝 v228.100 코드+하이쿠 합의·재정리 (민재·재윤·헌재): 같으면 더 믿기 · 엇갈리면 다시 정리 · 연습 → 직원별 증명 → 🧮 심판 → 실전 · 되돌림 · 하루 한도 같이 씀
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const A = await import('../../app/js/agents.js');
const X = await import('../../app/js/mixa.js');
const R = await import('../../app/js/mixre.js');
const U = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const N = await import('../../app/js/names.js');
const J = await import('../../app/js/journal.js');
const { LLM } = await import('../../app/js/llm.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const DAY = 86400e3;
const AU = { mixRe: 'auto' }; // ✅ v228.106 증명 길 고정

const pick = (m, name, price, o = {}) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: { spreadPct: 0.1, imbalance: 0.2 },
  sf: { price, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } },
  deriv: { fundingPct: 0.01, oiChg4hPct: 3, longShortRatio: 1.2, takerBuySell4h: 1.05 }, ...o });
const none = { metric: 'none', op: '>=', thr: 0 };
const HV = v => ({ verdict: v, reasons: `${v} 이유 (근거 T1)`, risk_codes: [], stop: 0, target: 0, size: 0 });
const dataOf = b => { const u = b.messages.map(m => (Array.isArray(m.content) ? m.content.map(c => c.text || '').join('') : String(m.content))).join(''); const i = u.indexOf('자료(JSON): '); return JSON.parse(u.slice(i + 10)); };
const isRe = b => (b.output_config?.format?.schema?.properties?.items?.items?.required || []).includes('why');
// 처음 Haiku: 코드 점수의 반대 부호 (늘 엇갈림) · 다시 정리: 0.5
const hkAns = who => b => (isRe(b) ? { items: dataOf(b).cands.map(c => ({ market: c.m, score: 0.5, why: `${who} 정리 ${c.n}` })) } : { items: dataOf(b).cands.map(c => ({ market: c.m, score: c.code > 0 ? -1.5 : 1.5, view: `${who} 해석 ${c.n}` })) });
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
    sent.push({ who: cur, re: isRe(b), b: JSON.parse(JSON.stringify(b)), o });
    const j = (ANS[cur] || (() => { throw new Error('부르면 안 되는 직원: ' + cur); }))(b);
    return { model: b.model, stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(j) }], usage: { input_tokens: 100, output_tokens: 50 } };
  } } } };
  const ask0 = l.ask.bind(l);
  l.ask = q => { const p = chain.then(() => { cur = q.who; return ask0(q); }); chain = p.catch(() => {}); return p; };
  return { l, sent, costs };
}
const ctx = (picks, cfg = {}, extra = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, claudeKey: 'k', codeCrew: true, riskTeam: true, style: 'swing', relayUrl: '', strongFast: false, maxReview: 1, aiDailyBudgetKRW: 0, mixTpl: 'off', mixRe: 'auto' /* ✅ v228.106 기본은 'live' · 이 파일은 증명 길(auto) 고정 · 바로 실전은 mixrelive.test */, ...cfg }, snap: { picks, market: { btcKimchi: 1.2 } }, day: { trades: 0, realized: 0, aiKRW: 0 }, openCount: 0, btc15: -0.12,
  window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, zenOff: true, ...extra,
});
const io = () => { const said = [], notes = []; return { said, notes, say: (a, t) => said.push([a, t]), busy() {}, note: (a, n) => notes.push([a, n]), recall: () => [] }; };
const P2 = () => [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 50, { sf: { ...pick('', '', 50).sf, ret15m: -0.6, upBars10m: 2, value5mVsAvg: 0.4 }, deriv: { fundingPct: 0.12, oiChg4hPct: 15, longShortRatio: 3, takerBuySell4h: 0.8 } })];
const totals = r => Object.fromEntries(r.board.map(b => [b.market, b.total]));
const by = (sent, w, re = null) => sent.filter(x => x.who === w && (re == null || x.re === re));
const settle = async () => { await X.mxPending(); await R.mrPending(); };

test('⚙ 끔: 다시 정리 요청 0번 · 기록 칸 없음 · 합계·칸은 연습(기록만)과 똑같음', async () => {
  mem.clear();
  const a = realLLM(), ra = await A.runResearch(a.l, ctx(P2(), { mixRe: 'off' }), io()); await settle();
  for (const w of X.MX_WHO) { assert.equal(by(a.sent, w, true).length, 0, `${w} 다시 정리 안 부름`); assert.equal(by(a.sent, w, false).length, 1, `${w} 처음 해석은 그대로`); }
  for (const b of ra.board) for (const k of ['MCT', 'MCD', 'MCL', 'MRU']) assert.ok(!(k in b.parts), k);
  assert.equal(ra.analysts.mr, undefined);
  assert.equal(R.mrStart({ ask: () => { throw new Error('x'); } }, { cfg: { mixRe: 'off' } }, { TARO: Promise.resolve({ ok: true }) }, { TARO: { items: [{ market: 'KRW-A', score: 1 }] } }), null);
  assert.equal(R.mrStart({}, { cfg: { mixA: 'off' } }, null, {}), null, '🤝 해석이 꺼지면 합칠 것 없음');
  mem.clear();
  const b = realLLM(), rb = await A.runResearch(b.l, ctx(P2()), io()); await settle();
  assert.ok(X.MX_WHO.some(w => by(b.sent, w, true).length === 1), '기본(연습): 엇갈리면 다시 정리 · ' + b.sent.map(x => `${x.who}${x.re ? 'R' : ''}`).join(','));
  for (const w of X.MX_WHO) assert.ok(by(b.sent, w, true).length <= 1, '직원마다 한 요청');
  assert.deepEqual(totals(rb), totals(ra), '연습: 합계 같음');
  for (const x of rb.board) { const y = ra.board.find(q => q.market === x.market); for (const k of ['TC', 'TB', 'DIANA', 'LEVI', 'TARO']) assert.equal(x.parts[k], y.parts[k], k); assert.ok(!('MRU' in x.parts)); }
  assert.ok(rb.board.some(x => ['MCT', 'MCD', 'MCL'].some(k => Number.isFinite(x.parts[k]))), '연습: 합친 점수 기록 (나중에 붙음)');
  assert.ok(b.costs.some(c => ['TAROR', 'DIANAR', 'LEVIR'].includes(c)), '장부 R');
});

test('🤝 같은 쪽: base × (1 + 가점) · 가점 최대 0.25 · ±2 안 · 크기 그대로 · 엇갈림·사이 구분', () => {
  assert.equal(R.mrKind(1, 2), 'agree'); assert.equal(R.mrKind(-0.25, -2), 'agree'); assert.equal(R.mrKind(0.2, 2), 'mid', '0.25 미만은 같은 쪽 아님');
  assert.equal(R.mrKind(1, -0.25), 'dis'); assert.equal(R.mrKind(0, 0.5), 'dis'); assert.equal(R.mrKind(-0.5, 0), 'dis'); assert.equal(R.mrKind(0, 0.25), 'mid'); assert.equal(R.mrKind(0, 0), 'mid');
  assert.equal(R.mrBonus(1, 2), 0.125); assert.equal(R.mrBonus(2, 2), 0.25); assert.equal(R.mrBonus(4, 9), 0.25, '최대 0.25'); assert.equal(R.mrBonus(0.25, 2), 0.03125);
  assert.equal(R.mrAgree(1, 1, 2), 1.125); assert.equal(R.mrAgree(1.8, 2, 2), 2, '±2 안'); assert.equal(R.mrAgree(-1, -1, -0.5), -1.063); assert.equal(R.mrAgree(-1.9, -2, -2), -2);
  assert.equal(R.mrAgree(0.6, 1, 1), 0.675, 'base 크기 그대로 (Haiku 실전이면 맞춘 값 × )');
});

const rep3 = () => ({ items: [{ market: 'KRW-AAA', score: 1, evidence: ['거래대금 2배'], inp: { valX: 2, ret5m: 0.4 } }, { market: 'KRW-BBB', score: -1, evidence: [], inp: { valX: 0.5 } }, { market: 'KRW-CCC', score: 0, evidence: [], inp: { valX: 1 } }, { market: 'KRW-DDD', score: 0.5, evidence: [], inp: {} }] });
const hk3 = { ok: true, live: false, map: { 'KRW-AAA': { s: -1, v: '과열 추격' }, 'KRW-BBB': { s: -1, v: '약함' }, 'KRW-CCC': { s: 1, v: '거래대금 늘어남' } } };
const C0 = () => ({ cfg: { ...S.DEFAULT_SETTINGS, aiDailyBudgetKRW: 0, mixTpl: 'off', mixRe: 'auto' }, day: {}, snap: { picks: [] } });

test('↔ 엇갈림: 직원마다 한 요청에 묶음 (코드 숫자·코드 점수·규칙·처음 Haiku 점수·의견) · JSON 검사 · 빠진 후보·실패·시간 초과 → base', async () => {
  mem.clear();
  const qs = [];
  const llm = { ask: async q => { qs.push(q); return { json: { items: [{ market: 'KRW-AAA', score: 0.3, why: '거래대금이 받쳐 줌' }, { market: 'KRW-ZZZ', score: 2, why: '없는 후보' }, { market: 'KRW-BBB', score: 2, why: '안 물은 후보' }] } }; } };
  const r = await R.mrRun(llm, 'DIANA', hk3, rep3(), C0(), { keyOk: true });
  assert.equal(qs.length, 1, '한 요청'); const q = qs[0];
  assert.equal(q.bill, 'DIANAR'); assert.equal(q.model, X.MXA.model); assert.equal(q.effort, 'high'); assert.equal(q.think, 'adaptive'); assert.equal(q.timeoutMs, 20e3); assert.equal(q.side, true, '연습은 곁 일 몫');
  assert.deepEqual(q.schema, R.MR_SCHEMA); assert.equal(R.MR_SCHEMA.additionalProperties, false);
  const d = JSON.parse(q.user.slice(q.user.indexOf('자료(JSON): ') + 10));
  assert.deepEqual(d.cands.map(c => c.m), ['KRW-AAA', 'KRW-CCC'], '엇갈린 후보만');
  assert.deepEqual(d.cands[0], { m: 'KRW-AAA', n: 'AAA', code: 1, hits: ['거래대금 2배'], x: { valX: 2, ret5m: 0.4 }, h: -1, hv: '과열 추격' });
  assert.match(q.system, /새로 계산하거나/);
  assert.equal(r.ok, true); assert.equal(r.dis, 2); assert.equal(r.re, 're');
  assert.deepEqual(r.map['KRW-AAA'], { s: 0.25, b: 1, k: 're', f: 0.25, w: '거래대금이 받쳐 줌' }, '0.25 단위');
  assert.deepEqual(r.map['KRW-CCC'], { s: 0, b: 0, k: 'fb' }, '답 없는 후보 → base');
  assert.equal(r.map['KRW-BBB'].k, 'agree'); assert.equal(r.map['KRW-BBB'].s, -1.125);
  assert.deepEqual(r.map['KRW-DDD'], { s: 0.5, b: 0.5, k: 'none' }, 'Haiku 답 없는 후보 → base');
  assert.equal(R.mrDisToday('DIANA'), 1);
  // 이상한 답 → 모두 base
  const bad = await R.mrRun({ ask: async () => ({ json: { items: [{ market: 'KRW-AAA', score: 'x', why: '' }] } }) }, 'LEVI', hk3, rep3(), C0(), { keyOk: true });
  assert.match(bad.re, /^fb:이상한 답/); assert.equal(bad.map['KRW-AAA'].s, 1); assert.equal(bad.map['KRW-CCC'].s, 0);
  assert.equal(R.mrParse({ items: 'x' }, ['KRW-A']), null); assert.equal(R.mrParse(null, []), null);
  assert.deepEqual(R.mrParse({ items: [{ market: 'KRW-A', score: 7, why: 'y'.repeat(99) }, { market: 'KRW-A', score: 1, why: 'dup' }] }, ['KRW-A'])['KRW-A'], { s: 2, w: 'y'.repeat(60) });
  // 시간 초과 (20초 → 여기선 짧게) · 다시 안 부름
  let n = 0; const t0 = Date.now();
  const to = await R.mrRun({ ask: () => { n++; return new Promise(() => {}); } }, 'TARO', hk3, rep3(), C0(), { keyOk: true, timeoutMs: 50 });
  assert.ok(Date.now() - t0 < 3000); assert.equal(n, 1); assert.equal(to.re, 'fb:시간 초과'); assert.equal(to.map['KRW-AAA'].s, 1);
  // 처음 Haiku 실패 → 합칠 것 없음 (안 부름)
  const no = await R.mrRun({ ask: () => { throw new Error('x'); } }, 'TARO', { ok: false, why: '시간 초과' }, rep3(), C0(), { keyOk: true });
  assert.equal(no.ok, false);
});

test('⚡ 세 직원: 처음 Haiku 답이 오는 대로 나란히 시작 · 엇갈림 없으면 0원 · 실전 해석이면 base = 코드 크기로 맞춘 Haiku', async () => {
  mem.clear();
  const started = [];
  const llm = { ask: async q => { started.push(q.who); return { json: { items: [] } }; } };
  let fire; const late = new Promise(r => { fire = r; });
  const agree = { ok: true, map: { 'KRW-AAA': { s: 1, v: 'x' }, 'KRW-BBB': { s: -1, v: 'y' } } };
  const ps = R.mrStart(llm, C0(), { TARO: late, DIANA: Promise.resolve(hk3), LEVI: Promise.resolve(agree) }, { TARO: rep3(), DIANA: rep3(), LEVI: rep3() }, { keyOk: true });
  await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(started, ['DIANA'], '재윤은 바로 · 민재는 처음 답을 기다림 · 헌재는 같은 쪽뿐이라 0원');
  fire(hk3);
  const m = await R.mrDone(ps);
  assert.deepEqual(started.sort(), ['DIANA', 'TARO']); assert.equal(m.LEVI.dis, 0); assert.equal(m.LEVI.map['KRW-AAA'].s, 1.125);
  // 🤝 해석 실전 직원: base 는 Haiku (짝 기록 없으면 그대로) → 같은 쪽 가점은 Haiku 점수에
  localStorage.setItem('pt.' + X.MXA.st, JSON.stringify({ LEVI: { ph: 'live', at: Date.now() } }));
  const r2 = await R.mrRun(llm, 'LEVI', { ...agree, live: true, map: { 'KRW-AAA': { s: 2, v: 'x' } } }, rep3(), C0(), { keyOk: true });
  assert.equal(r2.map['KRW-AAA'].b, 2); assert.equal(r2.map['KRW-AAA'].s, 2, '2 × 1.125 → ±2 안');
});

function team(who, n, { t0 = Date.parse('2026-12-01T00:00:00Z'), good = true, step = 2 * 3600e3, mxLive = false } = {}) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const at = new Date(t0 + i * step).toISOString();
    for (let k = 0; k < 3; k++) {
      const y = [1, 0, -1][(k + i) % 3] + ((i * 7 + k) % 5) * 0.01, h = good ? y : -y, c = [0.5, -0.5, 0][(k + 2 * i) % 3];
      out.push({ src: 'TEAM', at, market: `KRW-C${k}`, xr: y, parts: mxLive ? { [X.MX_CODE[who]]: 9, [X.MX_PART[who]]: c, MXU: X.MX_BIT[who], [R.MR_PART[who]]: h } : { [X.MX_CODE[who]]: c, [R.MR_PART[who]]: h } });
    }
  }
  return out;
}

test('📏 증명 (직원마다): 짝 회의 30번↑ · 칸 20↑ · 평균 > 0 · t > 1.5 · 앞뒤 절반 + → 🧮 심판 → 실전 (auto 만) · 비교 대상은 지금 쓰는 점수', () => {
  mem.clear();
  const L30 = team('TARO', 30), L29 = team('TARO', 29);
  const e = R.mrEvidence('TARO', L30);
  assert.equal(e.n, 30); assert.ok(R.mrPass(e), JSON.stringify(e));
  assert.equal(R.mrPass(R.mrEvidence('TARO', L29)), false);
  assert.equal(R.mrPass(R.mrEvidence('TARO', team('TARO', 40, { good: false }))), false);
  assert.equal(R.mrEvidence('DIANA', L30).n, 0, '직원마다 따로');
  assert.equal(R.mrPass(R.mrEvidence('TARO', team('TARO', 30, { step: 5 * 60e3 }))), false, '칸 수도 봄');
  // 🤝 해석 실전(MXU) 줄은 Haiku 점수가 비교 대상 (코드 칸 9 는 안 씀)
  const LH = team('LEVI', 30, { mxLive: true }); assert.equal(R.mrPairs('LEVI', LH)[0].rows[0].c, 0.5);
  const now = Date.parse('2026-12-04T00:00:00Z');
  assert.equal(R.mrTick({ mixRe: 'shadow' }, L30, now), null, '연습만: 안 바뀜');
  assert.equal(R.mrTick({ mixRe: 'off' }, L30, now), null);
  const t = R.mrTick(AU, L30, now);
  assert.equal(t.say[0].who, 'TARO'); assert.match(t.say[0].text, /합의·재정리가 .*실전/);
  assert.equal(R.mrPhase('TARO', now), 'live'); assert.equal(R.mrPhase('DIANA', now), 'shadow');
  assert.ok(R.mrLive(AU, 'TARO', now) && !R.mrLive({ mixRe: 'shadow' }, 'TARO', now) && !R.mrLive({ mixA: 'off' }, 'TARO', now));
  assert.match(read('app/js/mixre.js'), /refOk\(`mixre:\$\{who\}`/);
});

test('↩ 되돌림: 실전 뒤 짝 회의 20번↑ 평균 < 0 · t < −1 → 3일 지금 점수 → 다시 연습 (그 뒤만 셈)', async () => {
  mem.clear();
  const at = Date.parse('2026-12-10T00:00:00Z');
  localStorage.setItem('pt.' + R.MRE.st, JSON.stringify({ LEVI: { ph: 'live', at } }));
  const old = team('LEVI', 40, { t0: at - 80 * 3600e3 }), bad19 = team('LEVI', 19, { t0: at + 60e3, good: false }), bad = team('LEVI', 22, { t0: at + 60e3, good: false });
  const now = at + 3 * DAY;
  assert.equal(R.mrTick(AU, [...old, ...bad19], now), null, '19번은 아직');
  const t = R.mrTick(AU, [...old, ...bad], now);
  assert.match(t.say[0].text, /3일 지금 점수/); assert.equal(R.mrPhase('LEVI', now), 'rest'); assert.equal(R.mrLive(AU, 'LEVI', now), false);
  const ps = R.mrStart({ ask: () => { throw new Error('부르면 안 됨'); } }, C0(), { LEVI: Promise.resolve(hk3) }, { LEVI: rep3() }, { keyOk: true, now: now + DAY });
  assert.equal((await R.mrDone(ps)).LEVI.rest, 1);
  const t2 = R.mrTick(AU, [...old, ...bad], now + 3 * DAY + 1);
  assert.match(t2.say[0].text, /다시 🧪 연습/);
  const s2 = JSON.parse(localStorage.getItem('pt.' + R.MRE.st));
  assert.equal(s2.LEVI.ph, 'shadow'); assert.equal(R.mrEvidence('LEVI', [...old, ...bad], { from: s2.LEVI.from }).n, 0, '새로 셈');
});

test('💸 하루 한도: 🤝 해석 1,500원을 같이 씀 · 부르기 전 예상 비용 · 한도면 안 부르고 cap (base)', async () => {
  mem.clear();
  const now = Date.now(), day = new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
  localStorage.setItem('pt.aicost', JSON.stringify({ [day]: { TAROH: 700, TAROR: 300, DIANAR: 200 } }));
  assert.equal(X.mxCost(now), 1200, '합의·재정리 장부도 한도에 셈'); assert.equal(X.mxCost(now, 'TARO'), 700, '직원 해석 장부만'); assert.equal(R.mrCost(now, 'TARO'), 300);
  localStorage.setItem('pt.aicost', JSON.stringify({ [day]: { TAROH: 1000, LEVIR: 495 } }));
  let n = 0;
  const r = await R.mrRun({ ask: async () => { n++; return {}; } }, 'TARO', hk3, rep3(), C0(), { keyOk: true, now });
  assert.equal(n, 0); assert.equal(r.re, 'cap'); assert.equal(r.map['KRW-AAA'].k, 'cap'); assert.equal(r.map['KRW-AAA'].s, 1);
  assert.match(R.mrSay('TARO', r), /한도/);
  // 🤝 해석도 같은 한도로 막힘
  assert.match(X.mxSkip({ cfg: C0().cfg, keyOk: true, now }), /1,500원 다 씀/);
});

test('🟢 실전 직원: 회의가 기다림 · 점수판에 합친 점수 (MRU) · 재윤·헌재 칸은 코드 · 재회의는 아까 값', async () => {
  mem.clear();
  const a = await A.runResearch(realLLM().l, ctx(P2(), { mixRe: 'off' }), io()); await settle();
  mem.clear();
  localStorage.setItem('pt.' + R.MRE.st, JSON.stringify({ DIANA: { ph: 'live', at: Date.now() } }));
  const { l, sent } = realLLM(), o = io();
  const b = await A.runResearch(l, ctx(P2()), o);
  assert.equal(by(sent, 'DIANA', true).length, 1);
  for (const x of b.board) {
    const y = a.board.find(q => q.market === x.market);
    assert.equal(x.parts.MRU, X.MX_BIT.DIANA, '재윤 실전 표시'); assert.ok(Number.isFinite(x.parts.MCD), '기다려서 바로 기록');
    assert.equal(x.parts.DIANA, y.parts.DIANA, '재윤 칸은 코드');
    if (y.parts.DIANA) assert.equal(x.parts.MCD, 0.5, '엇갈림 → 다시 정리 점수');
  }
  assert.notDeepEqual(totals(b), totals(a), '합계 바뀜');
  // ⏱ 실전 직원만 기다림: 연습 직원(민재·헌재) 다시 정리는 회의를 막지 않음
  const nv = new Promise(() => {}), sp = R.mrSplit(ctx(P2()).cfg, { TARO: nv, DIANA: Promise.resolve(null), LEVI: nv });
  assert.deepEqual(Object.keys(sp.now), ['DIANA']); assert.deepEqual(Object.keys(sp.later).sort(), ['LEVI', 'TARO']);
  assert.deepEqual(Object.keys(await R.mrDone(sp.now)), ['DIANA'], '안 끝나는 연습 요청을 기다리지 않음');
  assert.deepEqual(R.mrSplit(ctx(P2(), { mixRe: 'shadow' }).cfg, { DIANA: nv }).now, null, '⚙ 연습만이면 안 기다림');
  assert.deepEqual(R.mrSplit(AU, null), { now: null, later: null });
  assert.ok(o.said.some(([w, t]) => w === 'DIANA' && /🤝 합의·재정리 \(✅ 실전\)/.test(t)));
  assert.ok(b.analysts.mr?.DIANA?.map, '재회의용');
  const o2 = io(), { l: l2, sent: s2 } = realLLM();
  const c = await A.runResearch(l2, { ...ctx(P2()), prior: b.analysts }, o2);
  assert.equal(by(s2, 'DIANA', true).length, 0, '재회의는 안 부름');
  assert.deepEqual(totals(c), totals(b), '재회의 합계 같음');
});

test('☁️ 서버 → 폰 · 🤝 카드 두 번째 줄 · ⚙ 네 곳 · 💾 · SW · README · 비용표 · 🧪 현황판 · 고정 파일', () => {
  mem.clear();
  const now = Date.parse('2026-12-03T00:00:00Z');
  localStorage.setItem('pt.' + R.MRE.st, JSON.stringify({ DIANA: { ph: 'live', at: now - DAY }, LEVI: { ph: 'rest', until: now + DAY } }));
  R.mrMemoReset();
  const s = R.mrSlim(AU, now, { list: team('TARO', 12), force: true });
  assert.ok(JSON.stringify(s).length < 600, JSON.stringify(s).length);
  const v = R.mrIn(JSON.parse(JSON.stringify(s)));
  assert.equal(v.s.T.n, 12); assert.equal(v.s.D.p, 'live'); assert.equal(v.s.L.u, now + DAY);
  assert.equal(R.mrIn({ s: { T: { p: 'x', n: -3, x: 'y' } }, m: 'evil' }).s.T.p, 'shadow');
  const rows = R.mrRows(AU, now, s);
  assert.match(rows.TARO, /^합의·재정리: 🧪 연습 12\/30 · 평균 .* · t .* · 엇갈림 0회 · 오늘 ₩0$/); assert.match(rows.DIANA, /🟢 실전/); assert.match(rows.LEVI, /↩ 💤 쉼/);
  assert.match(R.mrRows({ mixRe: 'off' }).TARO, /끔/);
  const card = X.mxCard(AU, now, null, rows);
  assert.match(card, /📈 민재[\s\S]*합의·재정리: 🧪 연습[\s\S]*💰 재윤[\s\S]*합의·재정리: 🟢/);
  assert.doesNotMatch(X.mxCard({}, now), /합의·재정리/);
  assert.match(read('app/js/srvhost.js'), /mr: \(\(\) => \{ try \{ return mrSlim\(cfg, now\)/);
  assert.match(read('app/js/viewer.js'), /st\.mr = mrIn\(M\.mr\)/);
  const m = read('app/js/main.js');
  assert.match(m, /mxCard\(engine\.cfg, Date\.now\(\), S\.srvView\(\) \? engine\.st\.mx : null, mrRows\(engine\.cfg, Date\.now\(\), S\.srvView\(\) \? engine\.st\.mr : null\)\)/);
  assert.match(m, /f\.elements\.mixRe\.value = \['auto', 'shadow', 'off'\]\.includes\(c\.mixRe\)/); assert.match(m, /c\.mixRe = \['auto', 'shadow', 'off'\]\.includes\(f\.elements\.mixRe\.value\)/);
  assert.equal(S.DEFAULT_SETTINGS.mixRe, 'live', '✅ v228.106'); assert.equal(S.DEFAULT_SETTINGS.mrV1, 1);
  const f = U.FIELDS.mixRe; assert.equal(f[0], 'proof'); assert.ok(f[1].length <= 24, f[1]); assert.ok(f[2].length <= 40, f[2]);
  assert.match(read('app/index.html'), /<select name="mixRe"><option value="live">[^<]+<\/option><option value="auto">[^<]+<\/option><option value="shadow">[^<]+<\/option><option value="off">/);
  // 한 번만 옮기기 (칸 없으면 'live' (✅ v228.106) · 직접 고른 값은 그대로)
  const ls = { m: new Map(), getItem(k) { return this.m.get(k) ?? null; }, setItem(k, v) { this.m.set(k, v); } };
  ls.setItem('pt.settings', JSON.stringify({ mixRe: 'shadow' })); assert.equal(S.mrMigrate(ls), true); assert.equal(JSON.parse(ls.getItem('pt.settings')).mixRe, 'shadow'); assert.equal(S.mrMigrate(ls), false);
  ls.setItem('pt.settings', JSON.stringify({ mixRe: 'bad' })); S.mrMigrate(ls); assert.equal(JSON.parse(ls.getItem('pt.settings')).mixRe, 'live');
  assert.ok(B.LEVER_KEYS.includes(R.MRE.st));
  assert.match(read('app/js/backup.js'), /if \(!\(o\.mrV1 >= 1\)\) mrFixS\(o\)/);
  assert.match(read('app/sw.js'), /'js\/mixre\.js'/);
  assert.ok(read('app/README.md').includes('\n## v228.104 🤝 코드+하이쿠 합의·재정리'));
  assert.equal(N.nameOf('TAROR'), '민재 재정리 (Haiku)'); assert.equal(J.baseWho('DIANAR'), 'DIANA'); assert.equal(J.baseWho('LEVIR'), 'LEVI');
  assert.match(read('app/js/proofboard.js'), /id: `mixRe\$\{who\.slice\(0, 1\)\}`/);
  const src = read('app/js/mixre.js');
  assert.ok(!/budget_tokens|temperature/.test(src)); assert.ok(!/claude-(opus|sonnet|fable|haiku)/.test(src), '모델은 mixa 와 같음');
  for (const f2 of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js']) assert.ok(!/mixre/.test(read(f2)), f2);
  assert.match(read('app/js/engine.js').trimEnd(), /installSp\(Engine\);$/);
});
