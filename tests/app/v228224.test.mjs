// 🧱 v228.224 목표 앞 매도벽: 20초 유지 확인 · 벽 −0.1%(또는 한 칸) 아래로 목표 · 손익비 1.5배 그리고 +0.6% 일 때만 매수 · 손절선 그대로
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
Object.assign(S.DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
const A = await import('../../app/js/agents.js');
const W = await import('../../app/js/wallhold.js');
const { sizePlan } = await import('../../app/js/risk.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const pick = (over = {}) => ({ market: 'KRW-AAA', name: '에이', ticker: { price: 1000, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price: 1000 }, sf: { price: 1000, ret5m: 0.3, ret15m: 0.8, ret30m: 1.2, ret60m: 1.5, posIn60mRangePct: 60, vsVwap60mPct: 0.4, value5mVsAvg: 2, upBars10m: 7, m5: { rsi14: 58, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 62, paceX: 1.8, depthRatio: 1.5 }, q: 0, sim: null, book: { spreadPct: 0.05 }, ...over });
const HV = (v, o = {}) => ({ verdict: v, reasons: v + '이유', risk_codes: v === 'reject' ? ['sell_pressure'] : [], stop: 0, target: 0, size: 0, premortem: '실패 이유', hard: '', ...o });
function fake(P, script, { caches = false, delay = {} } = {}) {
  const reqs = [], log = [];
  return { reqs, log, ready: true, caches, async ask(q) {
    const who = q.who; reqs.push(q); log.push([who, 's', Date.now()]);
    if (delay[who]) await new Promise(r => setTimeout(r, delay[who]));
    const items = P.map(p => ({ market: p.market, score: 3, view: '좋음', evidence: ['근거 1'] }));
    let j;
    if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [], items };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
    else if (who === 'BULL' || who === 'BEAR') { log.push([who, 'e', Date.now()]); return { text: who, json: null }; }
    else if (who === 'ACE') j = { verdict: 'approve', decision: 'BUY', confidence: 85, size: 1, size_multiplier: 1, stop: 0, target: 0, reason: '산다', premortem: '', risk_codes: [], risk_evidence: '', summary: '산다' };
    else j = script[who];
    log.push([who, 'e', Date.now()]);
    return { json: j, text: JSON.stringify(j) };
  } };
}
const ctx = (P, c = {}) => ({ cfg: { ...S.DEFAULT_SETTINGS, relayUrl: '', strongFast: false, maxReview: 1, zenCheck: false, ...c }, snap: { picks: P, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0, window: '21:00', minutesLeft: 150, today: '2026-12-20', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }), needConf: 65, zenOff: true });
const io = () => { const said = []; return { said, busy() {}, say: (a, t) => said.push([a, t]), note() {}, recall: () => [], consensus() {} }; };


const T = 1e12, book = (walls = {}, n = 15, from = 1001) => ({ market: 'KRW-AAA', orderbook_units: Array.from({ length: n }, (_, i) => ({ ask_price: from + i, ask_size: walls[from + i] ? walls[from + i] / (from + i) : 1000, bid_price: 1000 - i, bid_size: 1000 })) });
const feed = (from, to, b) => { for (let t = from; t <= to; t += 4e3) W.whFeed('KRW-AAA', b, T + t); };

test('20초 넘게 버틴 벽만 진짜 · 짧으면 아직 모름 · 사라지면 뺌 · 다시 생기면 처음부터 · 끊기면 처음부터', () => {
  const b = book({ 1010: 5e7 }), ws = t => W.whWalls('KRW-AAA', T + t);
  W.whReset(); assert.equal(ws(0), null);
  feed(0, 16e3, b); assert.equal(ws(16e3)[0].h, 0); W.whFeed('KRW-AAA', b, T + 20e3); assert.deepEqual([ws(20e3)[0].p, ws(20e3)[0].h], [1010, 1]);
  W.whFeed('KRW-AAA', book({ 1010: 3e7 }), T + 24e3); assert.equal(ws(24e3)[0].h, 1, '반 넘게 남으면 그 벽'); W.whFeed('KRW-AAA', book(), T + 28e3); assert.deepEqual(ws(28e3), []);
  W.whFeed('KRW-AAA', b, T + 32e3); assert.equal(ws(32e3)[0].h, 0); assert.equal(ws(50e3), null, '12초 넘게 못 봤으면 모름');
  W.whFeed('KRW-AAA', b, T + 60e3); assert.equal(ws(60e3)[0].h, 0);
  const p = { market: 'KRW-BBB', aw: [{ p: 5, k: 1 }] }; assert.equal(W.whUse(p, T), null); assert.equal(p.aw.length, 1, '못 봤으면 회의 자료 그대로');
  W.whReset();
});
test('벽 아래 값: −0.1% · 한 칸이 0.1%보다 크면 한 칸 아래', () => {
  assert.equal(W.whUnder(1016), 1014); assert.equal(W.whUnder(500), 499); assert.equal(W.whUnder(50000), 49950); assert.equal(W.whUnder(2e6), 1998000);
  for (const p of [12.34, 1.234, 101, 4321, 98760, 1.5e8]) assert.ok(W.whUnder(p) < p && W.whUnder(p) > 0, String(p));
});
test('조건: 손익비 1.5배 그리고 +0.6% · 손절선 그대로 · 벽 없으면·끄면 안 건드림', () => {
  const plan = { stop_price: 994, target_price: 1020 }, fx = (p, h, o = {}) => W.whFix({ cfg: {}, pick: pick({ aw: [{ p, k: 9e9, h }] }), plan: { ...plan, ...o }, minStop: 0.5 });
  const a = fx(1016, 1); assert.equal(a.plan.target_price, 1014); assert.equal(a.plan.stop_price, 994); assert.deepEqual(a.plan.wt, { p: 1016, tg: 1014 }); assert.ok(a.h && !a.no);
  assert.match(fx(1006, 1, { stop_price: 999 }).no, /최소 \+0\.6%/); assert.match(fx(1009, 1).no, /손익비/); assert.equal(fx(1009, 0).h, false);
  assert.equal(fx(1025, 1), null, '목표 뒤 벽'); assert.equal(W.whFix({ cfg: { neutCap: 'off' }, pick: pick({ aw: [{ p: 1010, k: 9e9 }] }), plan }), null);
});
test('주문 크기: 벽 목표를 위로 다시 안 올림 · 조건이 깨졌으면 안 삼 · 벽 표시 없으면 예전 그대로 · 한도 그대로', () => {
  const c = { ...S.DEFAULT_SETTINGS, feePct: 0.04, slippagePct: 0.05 }, go = (plan, price = 1000) => sizePlan({ price, plan, atrPct: 0.4, cfg: c, equity: 1e6, cash: 1e6, scalp: true }), P = { stop_price: 992, target_price: 1012 }, wt = { p: 1013, tg: 1012 };
  const a = go(P), b = go({ ...P, wt }); assert.equal(a.targetPct, 1.36, '예전: 1.7배까지 올림'); assert.equal(b.targetPct, 1.2); assert.equal(b.krw, a.krw); assert.equal(b.stop, a.stop); assert.ok(!b.reject);
  assert.match(go({ ...P, wt }, 1003).reject, /매도벽 아래 목표/); assert.match(go({ ...P, wt }, 1015).reject, /매도벽/);
  assert.equal(go({ ...P, target_price: 1030, wt }).targetPct, 1.2, '누가 목표를 다시 올려도 벽 아래');
});
test('회의: 진짜 벽 → 목표만 낮춰 매수 · 조건 안 맞으면 AI 전에 끝 · 20초 확인 못 한 벽은 예전 길', async () => {
  W.whApi(null);
  const run = async aw => { mem.clear(); const P = [pick({ ticker: { price: 90, chg24h: 1, value24hKRW: 1e10 }, f: { ...pick().f, price: 90 }, sf: { ...pick().sf, price: 90 }, ...(aw ? { aw } : {}) })], o = io(), llm = fake(P, { AGGR: HV('approve'), CONS: HV('approve'), NEUT: HV('approve') }); const r = await A.runResearch(llm, ctx(P), o); return { r, o, who: llm.reqs.map(q => q.who) }; };
  const n = await run(null); assert.equal(n.r.decision, 'BUY'); const st = n.r.plan.stop_price, tg = n.r.plan.target_price, near = Math.floor(tg * 100) / 100;
  const a = await run([{ p: near, k: 9e9, h: 1 }]); assert.equal(a.r.decision, 'BUY', JSON.stringify([a.r.reason, a.r.riskWhy, st, tg, near])); assert.equal(a.r.plan.stop_price, st, '손절선 그대로'); assert.equal(a.r.plan.target_price, W.whUnder(near)); assert.ok(a.r.plan.wt);
  assert.ok(a.o.said.some(([, t]) => /매도벽.*낮춤/.test(t)));
  const b = await run([{ p: 90.3, k: 9e9, h: 1 }]); assert.equal(b.r.decision, 'HOLD'); assert.equal(b.r.reason, 'risk'); assert.equal(b.r.riskTx, '목표 앞 매도벽'); assert.ok(!b.who.includes('ACE') && !b.who.includes('AGGR'));
  const c = await run([{ p: 90.3, k: 9e9 }]); assert.ok(c.who.includes('AGGR'), '아직 모르는 벽은 리스크 위원회가 봄'); assert.ok(!c.r.plan?.wt);
});
test('회의 뒤에서 보기: 벽 있는 후보만 · 회의가 끝나면 멈춤 · 오류여도 조용', async () => {
  let n = 0; W.whApi({ orderbook: async ms => { n++; assert.deepEqual(ms, ['KRW-AAA']); return [book({ 1010: 5e7 })]; } });
  assert.equal(W.whStart({}, [pick({ aw: [{ p: 1010, k: 5e7 }] }), { market: 'KRW-BBB', aw: [] }]), 1); await new Promise(r => setTimeout(r, 10)); assert.equal(W.whWalls('KRW-AAA')[0].p, 1010); W.whReset(); assert.equal(W.whWalls('KRW-AAA'), null); assert.equal(n, 1);
  W.whApi({ orderbook: async () => { throw new Error('x'); } }); W.whStart({}, [pick({ aw: [{ p: 1010, k: 5e7 }] })]); await new Promise(r => setTimeout(r, 5)); assert.equal(W.whWalls('KRW-AAA'), null); W.whReset(); W.whApi(null);
  assert.equal(W.whStart({ neutCap: 'off' }, [pick({ aw: [{ p: 1010, k: 5e7 }] })]), 0);
  assert.ok(read('app/sw.js').includes('js/wallhold.js')); assert.match(read('app/js/simpass.js'), /whInstall\(Engine\)/);
});
