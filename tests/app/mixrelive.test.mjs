// ✅ v228.106 🤝 합의·재정리 바로 실전 (대표님: "이거 바로 해줘"): ⚙ mixRe 'live' 기본 · 세 직원 증명 없이 실전 · 짝 12번↑ 나빠지면 그 직원만 연습 + 3일 쉼 → 증명 길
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
const P = await import('../../app/js/proofboard.js');
const { LLM } = await import('../../app/js/llm.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const DAY = 86400e3;
const LV = { mixRe: 'live' };
const stOf = () => JSON.parse(localStorage.getItem('pt.' + R.MRE.st) || '{}');

const pick = (m, name, price, o = {}) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: { spreadPct: 0.1, imbalance: 0.2 },
  sf: { price, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } },
  deriv: { fundingPct: 0.01, oiChg4hPct: 3, longShortRatio: 1.2, takerBuySell4h: 1.05 }, ...o });
const none = { metric: 'none', op: '>=', thr: 0 };
const HV = v => ({ verdict: v, reasons: `${v} 이유 (근거 T1)`, risk_codes: [], stop: 0, target: 0, size: 0 });
const dataOf = b => { const u = b.messages.map(m => (Array.isArray(m.content) ? m.content.map(c => c.text || '').join('') : String(m.content))).join(''); const i = u.indexOf('자료(JSON): '); return JSON.parse(u.slice(i + 10)); };
const isRe = b => (b.output_config?.format?.schema?.properties?.items?.items?.required || []).includes('why');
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
  const sent = [];
  const l = new LLM({ apiKey: 'k', model: 'claude-opus-5-6', agentModels: { ...S.DEFAULT_SETTINGS.agentModels }, onCost: () => {} });
  l.netWaits = [];
  let cur = '', chain = Promise.resolve();
  l.client = { beta: { messages: { create: async b => {
    sent.push({ who: cur, re: isRe(b), side: null });
    const j = (ANS[cur] || (() => { throw new Error('부르면 안 되는 직원: ' + cur); }))(b);
    return { model: b.model, stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(j) }], usage: { input_tokens: 100, output_tokens: 50 } };
  } } } };
  const ask0 = l.ask.bind(l);
  l.ask = q => { const p = chain.then(() => { cur = q.who; return ask0(q); }); chain = p.catch(() => {}); return p; };
  return { l, sent };
}
const ctx = (picks, cfg = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, claudeKey: 'k', codeCrew: true, riskTeam: true, style: 'swing', relayUrl: '', strongFast: false, maxReview: 1, aiDailyBudgetKRW: 0, mixTpl: 'off', ...cfg }, snap: { picks, market: { btcKimchi: 1.2 } }, day: { trades: 0, realized: 0, aiKRW: 0 }, openCount: 0, btc15: -0.12,
  window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, zenOff: true,
});
const io = () => { const said = []; return { said, say: (a, t) => said.push([a, t]), busy() {}, note() {}, recall: () => [] }; };
const P2 = () => [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 50, { sf: { ...pick('', '', 50).sf, ret15m: -0.6, upBars10m: 2, value5mVsAvg: 0.4 }, deriv: { fundingPct: 0.12, oiChg4hPct: 15, longShortRatio: 3, takerBuySell4h: 0.8 } })];
const totals = r => Object.fromEntries(r.board.map(b => [b.market, b.total]));
const by = (sent, w, re = null) => sent.filter(x => x.who === w && (re == null || x.re === re));
const settle = async () => { await X.mxPending(); await R.mrPending(); };
const rep3 = () => ({ items: [{ market: 'KRW-AAA', score: 1, evidence: [], inp: { valX: 2 } }, { market: 'KRW-BBB', score: -1, evidence: [], inp: {} }] });
const hk3 = { ok: true, live: false, map: { 'KRW-AAA': { s: -1, v: '과열' }, 'KRW-BBB': { s: -1, v: '약함' } } };
function team(who, n, { t0, good = true, step = 2 * 3600e3 } = {}) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const at = new Date(t0 + i * step).toISOString();
    for (let k = 0; k < 3; k++) {
      const y = [1, 0, -1][(k + i) % 3] + ((i * 7 + k) % 5) * 0.01, h = good ? y : -y, c = [0.5, -0.5, 0][(k + 2 * i) % 3];
      out.push({ src: 'TEAM', at, market: `KRW-C${k}`, xr: y, parts: { [X.MX_CODE[who]]: c, [R.MR_PART[who]]: h } });
    }
  }
  return out;
}

test('⚙ 기본 live: 세 직원 모두 증명 없이 실전 · 칸 없음·모르는 값도 live · 🤝 해석(mixA)은 그대로 연습 · 끔·연습만은 예전 그대로', () => {
  mem.clear();
  assert.equal(S.DEFAULT_SETTINGS.mixRe, 'live'); assert.equal(S.DEFAULT_SETTINGS.mrV2, 1);
  assert.equal(S.DEFAULT_SETTINGS.mixA, 'auto', '🤝 Haiku 해석은 안 바꿈 (민재 Haiku 만은 더 나빴음)');
  assert.equal(R.mrMode({}), 'live'); assert.equal(R.mrMode({ mixRe: 'evil' }), 'live'); assert.equal(R.mrMode({ mixRe: 'auto' }), 'auto');
  const now = Date.now();
  for (const w of X.MX_WHO) {
    assert.equal(R.mrLive(LV, w, now), true, w); assert.equal(R.mrFree(LV, w), true);
    assert.equal(R.mrLive({ mixRe: 'auto' }, w, now), false, 'auto: 증명 전엔 연습');
    assert.equal(R.mrLive({ mixRe: 'shadow' }, w, now), false); assert.equal(R.mrLive({ mixRe: 'off' }, w, now), false);
    assert.equal(R.mrLive({ mixRe: 'live', mixA: 'off' }, w, now), false, '🤝 해석이 꺼지면 합칠 것 없음');
    assert.equal(X.mxLive(LV, w, now), false, 'mixA 는 연습 그대로');
  }
  const nv = new Promise(() => {});
  const sp = R.mrSplit(LV, { TARO: nv, DIANA: nv, LEVI: nv });
  assert.deepEqual(Object.keys(sp.now).sort(), ['DIANA', 'LEVI', 'TARO']); assert.equal(sp.later, null);
  assert.equal(R.mrStart({}, { cfg: { mixRe: 'off' } }, { TARO: Promise.resolve(hk3) }, { TARO: rep3() }), null, '끔: 안 부름');
});

test('🏃 회의: 세 직원 합친 점수가 점수판에 (MRU 세 비트) · "(✅ 실전)" 말 · 끔은 예전 그대로 · 재회의는 아까 값', async () => {
  mem.clear();
  const a = await A.runResearch(realLLM().l, ctx(P2(), { mixRe: 'off' }), io()); await settle();
  mem.clear();
  const { l, sent } = realLLM(), o = io();
  const b = await A.runResearch(l, ctx(P2()), o);
  const bits = X.MX_BIT.TARO | X.MX_BIT.DIANA | X.MX_BIT.LEVI;
  for (const w of X.MX_WHO) assert.ok(by(sent, w, true).length <= 1, '직원마다 한 요청');
  assert.ok(b.board.some(x => (x.parts.MRU & (X.MX_BIT.DIANA | X.MX_BIT.LEVI)) && (x.parts.MRU & ~bits) === 0), JSON.stringify(b.board.map(x => x.parts.MRU)));
  for (const x of b.board) { const y = a.board.find(q => q.market === x.market); for (const k of ['DIANA', 'LEVI']) assert.equal(x.parts[k], y.parts[k], `${k} 칸은 코드 (짝 기록)`); }
  assert.notDeepEqual(totals(b), totals(a), '합계 바뀜');
  assert.ok(o.said.some(([, t]) => /🤝 합의·재정리 \(✅ 실전\)/.test(t)), o.said.map(x => x[1]).filter(t => /합의/.test(t)).join(' | '));
  assert.ok(!o.said.some(([, t]) => /🤝 합의·재정리 \(🧪 연습 · 기록만\)/.test(t)), '연습 말 없음');
  const { l: l2, sent: s2 } = realLLM();
  const c = await A.runResearch(l2, { ...ctx(P2()), prior: b.analysts }, io());
  assert.equal(X.MX_WHO.reduce((s, w) => s + by(s2, w, true).length, 0), 0, '재회의는 안 부름'); assert.deepEqual(totals(c), totals(b));
  // 끔 = 예전 그대로 (다시 정리 0번 · 기록 칸 없음)
  mem.clear();
  const { l: l3, sent: s3 } = realLLM(), d = await A.runResearch(l3, ctx(P2(), { mixRe: 'off' }), io()); await settle();
  assert.equal(X.MX_WHO.reduce((s, w) => s + by(s3, w, true).length, 0), 0); assert.deepEqual(totals(d), totals(a));
  for (const x of d.board) for (const k of ['MCT', 'MCD', 'MCL', 'MRU']) assert.ok(!(k in x.parts), k);
});

test('⏱ 기다림에 끝 시각: 처음 Haiku 가 안 오면 그 직원은 지금 점수 (막지 않음) · 늦은 답은 기록만 · 오류도 base', async () => {
  const nv = new Promise(() => {});
  const t0 = Date.now();
  const x = await R.mrDoneBy({ TARO: nv, DIANA: Promise.resolve({ ok: true, live: true, map: {} }), LEVI: Promise.reject(new Error('펑')) }, Date.now() + 40);
  assert.ok(Date.now() - t0 < 2000);
  assert.deepEqual(x.mr.TARO, { ok: false, why: '시간 초과', live: true }); assert.equal(x.mr.DIANA.ok, true); assert.equal(x.mr.LEVI.ok, false);
  assert.deepEqual(Object.keys(x.late), ['TARO']);
  assert.deepEqual(await R.mrDoneBy(null), { mr: null, late: null });
  const u = R.mrUse(LV, x.mr, { TARO: rep3() });
  assert.equal(u.TARO, undefined, '시간 초과 직원은 지금 점수');
  assert.equal(R.mrSay('TARO', { ok: true, dis: 1, re: 'cap', live: false, late: 1, map: {} }).includes('⏱ 늦음 · 기록만'), true);
  assert.ok(R.MRE.waitMs >= X.MXA.timeoutMs + R.MRE.timeoutMs && R.MRE.waitMs <= 60e3, '첫 Haiku 30초 + 재정리 20초 안팎');
  assert.match(read('app/js/agents.js'), /mrDoneBy\(mrS\.now, mxT0 \+ MRE\.waitMs\)/);
  // 실전 요청 (곁 일 몫 아님) · 하루 1,500원 한도는 그대로
  mem.clear();
  const qs = []; const llm = { ask: async q => { qs.push(q); return { json: { items: [{ market: 'KRW-AAA', score: 0.5, why: 'x' }] } }; } };
  const C = { cfg: { ...S.DEFAULT_SETTINGS, aiDailyBudgetKRW: 0 }, day: {}, snap: { picks: [] } };
  const r = await R.mrRun(llm, 'DIANA', hk3, rep3(), C, { keyOk: true });
  assert.equal(r.live, true); assert.equal(qs.length, 1); assert.equal(qs[0].side, undefined, '실전 요청');
  const now = Date.now(), day = new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
  localStorage.setItem('pt.aicost', JSON.stringify({ [day]: { TAROH: 1000, LEVIR: 495 } }));
  const cap = await R.mrRun(llm, 'TARO', hk3, rep3(), C, { keyOk: true, now });
  assert.equal(qs.length, 1, '한도면 안 부름 (다시 시도 없음)'); assert.equal(cap.re, 'cap'); assert.equal(cap.map['KRW-AAA'].s, 1, 'base');
  assert.match(R.mrSay('TARO', cap), /^🤝 합의·재정리 \(✅ 실전\): .*한도/);
});

test('⚡ 빠른 되돌림: 실전 시작 뒤 짝 12번↑ 평균 − · t < −1 → 그 직원만 연습 + 3일 쉼 (💤 기록만) → 그 뒤엔 증명돼야 실전', async () => {
  mem.clear();
  const la = Date.parse('2026-12-10T00:00:00Z');
  assert.equal(R.mrTick(LV, [], la), null, '시작 시각만 적음');
  for (const w of X.MX_WHO) assert.equal(stOf()[w].la, la);
  const old = team('LEVI', 30, { t0: la - 70 * 3600e3, good: false });
  const bad11 = team('LEVI', 11, { t0: la + 60e3, good: false }), bad = team('LEVI', 12, { t0: la + 60e3, good: false }), good = team('LEVI', 14, { t0: la + 60e3 });
  const now = la + 2 * DAY;
  assert.equal(R.mrTick(LV, [...old, ...bad11], now), null, '11번은 아직 (실전 전 기록은 안 셈)');
  assert.equal(R.mrTick(LV, [...old, ...good], now), null, '좋으면 그대로');
  R.mrMemoReset();
  const sl = R.mrSlim(LV, now, { list: [...old, ...bad11], force: true });
  assert.equal(sl.s.L.p, 'live'); assert.equal(sl.s.L.f, 1); assert.equal(sl.s.L.n, 11);
  assert.match(R.mrRows(LV, now, sl).LEVI, /^합의·재정리: ✅ 실전 \(증명 없이 · 자동 복귀 11\/12\)/);
  assert.equal(R.mrIn(JSON.parse(JSON.stringify(sl))).s.L.f, 1); assert.equal(R.mrIn(sl).m, 'live');
  const L = P.pbLanes().find(x => x.id === 'mixReL');
  const row = P.pbRow(L, P.pbCtx({ ...LV, mixTpl: 'off' }, now, { preds: [...old, ...bad11], rf: null }));
  assert.equal(row.st, 'live'); assert.equal(row.p.need, 12); assert.equal(row.p.n, 11);
  const t = R.mrTick(LV, [...old, ...bad], now);
  assert.equal(t.say.length, 1); assert.equal(t.say[0].who, 'LEVI'); assert.match(t.say[0].text, /증명 없이 실전 뒤 짝 회의 12번 .*🧪 연습으로 · 3일 쉼/);
  const s = stOf().LEVI; assert.equal(s.ph, 'rest'); assert.equal(s.np, 1); assert.equal(s.fast, 1);
  assert.equal(R.mrLive(LV, 'LEVI', now), false); assert.equal(R.mrLive(LV, 'DIANA', now), true, '다른 직원은 그대로 실전');
  assert.match(R.mrRows(LV, now, R.mrSlim(LV, now, { list: [], force: true })).LEVI, /💤 쉼 .*기록만/);
  // 💤 쉼: 기록만 (곁 일 몫 요청 · 점수판엔 안 씀) · 말 "(💤 쉼 · 기록만)"
  const qs = []; const llm = { ask: async q => { qs.push(q); return { json: { items: [{ market: 'KRW-AAA', score: 0.5, why: 'x' }] } }; } };
  const C = { cfg: { ...S.DEFAULT_SETTINGS, aiDailyBudgetKRW: 0 }, day: {}, snap: { picks: [] } };
  const ps = R.mrStart(llm, C, { LEVI: Promise.resolve(hk3) }, { LEVI: rep3() }, { keyOk: true, now: now + DAY });
  assert.deepEqual(Object.keys(R.mrSplit(C.cfg, ps, now + DAY).later), ['LEVI'], '쉬는 직원은 안 기다림');
  const m = await R.mrDone(ps);
  assert.equal(m.LEVI.rest, 1); assert.equal(m.LEVI.live, false); assert.equal(qs[0].side, true);
  assert.match(R.mrSay('LEVI', m.LEVI), /^🤝 합의·재정리 \(💤 쉼 · 기록만\)/);
  assert.equal(R.mrUse(C.cfg, m, { LEVI: rep3() }, { now: now + DAY }).LEVI, undefined);
  // ⚙ 자동(auto) 은 예전처럼 쉼 동안 안 부름
  const p2 = R.mrStart({ ask: () => { throw new Error('부르면 안 됨'); } }, { ...C, cfg: { ...C.cfg, mixRe: 'auto' } }, { LEVI: Promise.resolve(hk3) }, { LEVI: rep3() }, { keyOk: true, now: now + DAY });
  assert.equal((await R.mrDone(p2)).LEVI.rest, 1);
  // 3일 뒤: 연습 (np) → ⚙ live 여도 증명 길
  const end = now + 3 * DAY + 1;
  const t2 = R.mrTick(LV, [...old, ...bad], end);
  assert.match(t2.say[0].text, /다시 🧪 연습/);
  const s2 = stOf().LEVI; assert.equal(s2.ph, 'shadow'); assert.equal(s2.np, 1);
  assert.equal(R.mrLive(LV, 'LEVI', end), false); assert.equal(R.mrFree(LV, 'LEVI'), false);
  const proof = team('LEVI', 32, { t0: end + 60e3 });
  const t3 = R.mrTick(LV, [...old, ...bad, ...proof], end + 70 * 3600e3);
  assert.ok(t3?.say?.some(x => x.who === 'LEVI' && /실전/.test(x.text)), JSON.stringify(t3));
  assert.equal(stOf().LEVI.ph, 'live'); assert.equal(stOf().LEVI.np, 1); assert.equal(R.mrLive(LV, 'LEVI', end + 70 * 3600e3), true);
});

test('⚙ auto 로 바꾸면 시작 시각 지움 · 다시 live 면 새로 셈 · 연습만이면 안 바뀜', () => {
  mem.clear();
  const t0 = Date.parse('2026-12-10T00:00:00Z');
  R.mrTick(LV, [], t0); assert.equal(stOf().TARO.la, t0);
  R.mrTick({ mixRe: 'auto' }, [], t0 + 1); assert.equal(stOf().TARO.la, undefined);
  R.mrTick(LV, [], t0 + 2); assert.equal(stOf().TARO.la, t0 + 2);
  assert.equal(R.mrTick({ mixRe: 'shadow' }, team('TARO', 20, { t0: t0 + 3, good: false }), t0 + 50 * 3600e3), null);
  assert.equal(R.mrTick({ mixRe: 'off' }, [], t0), null);
});

test('💾 한 번만 옮기기 (mrV2): 저장된 auto·칸 없음 → live · 연습만·끔은 그대로 · 백업도 같은 길 · ⚙ 네 곳', () => {
  const ls = { m: new Map(), getItem(k) { return this.m.get(k) ?? null; }, setItem(k, v) { this.m.set(k, v); } };
  for (const [v, w] of [['auto', 'live'], [undefined, 'live'], ['bad', 'live'], ['shadow', 'shadow'], ['off', 'off'], ['live', 'live']]) {
    ls.setItem('pt.settings', JSON.stringify({ mixRe: v, mrV1: 1 }));
    assert.equal(S.mr2Migrate(ls), true); const o = JSON.parse(ls.getItem('pt.settings'));
    assert.equal(o.mixRe, w, String(v)); assert.equal(o.mrV2, 1); assert.equal(S.mr2Migrate(ls), false, '한 번만');
  }
  ls.setItem('pt.settings', JSON.stringify({ mixRe: 'auto', mrV2: 1 })); assert.equal(S.mr2Migrate(ls), false); assert.equal(JSON.parse(ls.getItem('pt.settings')).mixRe, 'auto', 'v228.106 뒤에 고른 auto 는 그대로');
  assert.equal(S.mrFixS({ mixRe: 'live' }).mixRe, 'live', 'mrFixS 가 live 를 받음'); assert.equal(S.mrFixS({}).mixRe, 'live');
  // 예전 백업 (v228.100 전 · v228.104) → 같은 규칙
  const old = S.mr2FixS(S.mrFixS({})); assert.equal(old.mixRe, 'live');
  assert.equal(S.mr2FixS({ mixRe: 'auto', mrV1: 1 }).mixRe, 'live'); assert.equal(S.mr2FixS({ mixRe: 'shadow', mrV1: 1 }).mixRe, 'shadow');
  assert.match(read('app/js/backup.js'), /if \(!\(o\.mrV1 >= 1\)\) mrFixS\(o\);[^\n]*if \(!\(o\.mrV2 >= 1\)\) mr2FixS\(o\)/);
  const f = U.FIELDS.mixRe; assert.ok(f[2].length <= 40, f[2]); assert.match(f[2], /바로 실전/);
  assert.match(read('app/index.html'), /<select name="mixRe"><option value="live">바로 실전[^<]+<\/option><option value="auto">/);
  const m = read('app/js/main.js');
  assert.match(m, /\['auto', 'shadow', 'off'\]\.includes\(c\.mixRe\) \? c\.mixRe : 'live'/); assert.match(m, /\['auto', 'shadow', 'off'\]\.includes\(f\.elements\.mixRe\.value\) \? f\.elements\.mixRe\.value : 'live'/);
  assert.ok(read('app/README.md').includes('\n## v228.106 🤝 합의·재정리 바로 실전'));
  assert.match(read('app/sw.js'), /pt-v228\.235/);
  const src = read('app/js/mixa.js'); assert.match(src, /Haiku 해석 \(연습 · 점수판은 코드\)|연습 · 점수판은 코드/, 'mixA 말 그대로');
  for (const f2 of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js']) assert.ok(!/mixre/.test(read(f2)), f2);
  assert.match(read('app/js/engine.js').trimEnd(), /installSp\(Engine\);$/);
});
