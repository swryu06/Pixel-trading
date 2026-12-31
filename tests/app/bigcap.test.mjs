// 🎚 매수 기준 아래 '매수' 의견은 회의에서 관망으로 (최종 계획서 결재·간판이 '산다'고 말하지 않게) · 🏦 대형 코인은 늘 진짜 승우
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
Object.assign(S.DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
const Z = await import('../../app/js/zenoff.js');
const A = await import('../../app/js/agents.js');
const B = await import('../../app/js/bigcap.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price, atr: price * 0.01 }, q: 0, sim: null, book: null,
  sf: { price, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 64, paceX: 1.3, depthRatio: 1.2 } });
const none = { metric: 'none', op: '>=', thr: 0 };
function fakeLLM(ace, picks, score = () => 2) {
  const calls = [], reqs = [];
  return { calls, reqs, async ask(q) {
    const { who } = q; calls.push(who); reqs.push(q);
    const items = picks.map(p => ({ market: p.market, score: score(p.market), view: '좋음', evidence: ['근거 1'] }));
    let j;
    if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [], items };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
    else if (who === 'BULL') j = { conclusion: '사자', text: '숫자 근거', claims: [{ metric: 'r15', op: '>=', thr: 1, and: none }] };
    else if (who === 'BEAR') j = { conclusion: '사지 말자', text: '숫자 근거', claims: [{ metric: 'buy', op: '<=', thr: 50, and: none }] };
    else if (who === 'BLITZ') j = { stop_price: picks[0].ticker.price * 0.99, target_price: picks[0].ticker.price * 1.02, size_pct: 50, rationale: '', summary: '계획' };
    else if (who === 'ACE') j = { ...ace };
    else if (who === 'ZEN') j = { verdict: 'BUY', conviction: 85, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: [] };
    else j = { summary: who, approve: true, size_multiplier: 1, risk_codes: [], view: '찬성' };
    return { json: j, text: JSON.stringify(j) };
  } };
}
const ctx = (picks, extra = {}, cfg = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, aceMore: 'off' /* 👔 v228.111 승우 매수 늘리기 끔 = 예전 시험 */, stfPlan: 'off', style: 'swing', relayUrl: '', strongFast: false, maxReview: 1, probeBand: 0, aceVeto: 'off' /* 👔 v228.34 🎚 기준 아래 관망 장치 시험 (승우 거절권만이 쉬거나 끔일 때 그대로 · 켜면 ×0.5 매수는 dingate.test) */, ...cfg }, snap: { picks, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-25', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 64, zenOff: true, ...extra,
});
const io = () => { const said = []; return { said, say: (a, t) => said.push([a, String(t)]), busy() {}, note() {}, recall: () => [] }; };
const ETH = [pick('KRW-ETH', '이더리움', 5000000)], SMALL = [pick('KRW-AAA', '에이', 1000)];

test('🎚 기준 아래 BUY → 관망 · 승우 한 줄 · ✅ 최종 계획서 결재 줄 없음 · 지시문에 기준', async () => {
  mem.clear();
  const llm = fakeLLM({ decision: 'BUY', confidence: 42, size_multiplier: 0.5, summary: '이더리움, 약한 거래대금이라 절반 크기로만 매수합니다 (숫자 42%)' }, ETH), o = io();
  const r = await A.runResearch(llm, ctx(ETH, {}, { style: 'scalp' }), o);
  const ace = llm.reqs.find(q => q.who === 'ACE');
  assert.ok(ace, '승우 부름');
  assert.match(ace.user, /🎚 이번 매수 기준: 매수 확신 64%\. 확신이 64%보다 낮아도 사는 근거가 있으면 HOLD 대신 크기를 줄인 매수/); // 🔓 v228.x A안 3 (문구 바꿈 · 기준·관망 판정은 그대로)
  assert.equal(r.decision, 'HOLD'); assert.equal(r.ace.decision, 'HOLD'); assert.equal(r.bh, 1); assert.equal(r.wait, null);
  assert.equal(r.guard.approve, false);
  assert.ok(o.said.some(([w, t]) => w === 'ACE' && t.includes('매수 의견이지만 확신 42% < 기준 64라 이번엔 안 삼 (관망)')), o.said.map(x => x.join(':')).join('\n'));
  assert.ok(!o.said.some(([, t]) => /최종 계획서 결재: 바로/.test(t) || /✅ 최종 계획서 결재/.test(t)), '산다는 결재 줄 없음');
  assert.ok(!o.said.some(([w, t]) => w === 'ACE' && /최종: 매수/.test(t)));
  assert.ok(o.said.some(([w, t]) => w === 'ACE' && t.startsWith('✖ 관망이라 최종 계획서는 안 씀')), '계획서는 관망으로');
  const iA = o.said.findIndex(([, t]) => t.startsWith('✖ 관망이라')), iB = o.said.findIndex(([, t]) => t.includes('이번엔 안 삼'));
  assert.ok(iA >= 0 && iB > iA, '계획서 줄도 관망으로 정한 뒤에 나옴');
  assert.equal(A.passes(r, { cfg: { probeBand: 0 }, needConf: 64 }), false);
  assert.match(A.verdictLine(r, { cfg: { probeBand: 0 }, needConf: 64 }), /승우 매수 의견 · 매수 확신 42% < 기준 64 → 관망/);
});

test('🎚 기준 이상 BUY 는 그대로 · 맛보기 폭 안은 매수 그대로 (맛보기 쉬면 관망)', async () => {
  mem.clear();
  let llm = fakeLLM({ decision: 'BUY', confidence: 64, size_multiplier: 0.8, summary: '산다 64%' }, ETH), o = io();
  let r = await A.runResearch(llm, ctx(ETH, {}, { style: 'scalp' }), o);
  assert.equal(r.decision, 'BUY'); assert.equal(r.bh, undefined);
  assert.ok(o.said.some(([w, t]) => w === 'ACE' && t.startsWith('✅ 최종 계획서 결재: 바로(시장가)')), '기준 이상이면 결재 줄 그대로'); assert.ok(!o.said.some(([, t]) => /이번엔 안 삼/.test(t)));
  assert.ok(o.said.some(([w, t]) => w === 'ACE' && /^(✅ 승우 승인|✏️ 승우 수정승인): /.test(t)), o.said.map(x => x.join(':')).join('\n')); // 👔 v229 승우 최종 승인 줄
  mem.clear();
  llm = fakeLLM({ decision: 'BUY', confidence: 60, size_multiplier: 0.8, summary: '산다 60%' }, ETH);
  r = await A.runResearch(llm, ctx(ETH, {}, { probeBand: 5 }), io());
  assert.equal(r.decision, 'BUY', '맛보기 폭 안 (엔진이 맛보기로 삼)');
  mem.clear();
  llm = fakeLLM({ decision: 'BUY', confidence: 60, size_multiplier: 0.8, summary: '산다 60%' }, ETH);
  r = await A.runResearch(llm, ctx(ETH, { probeOff: () => true }, { probeBand: 5 }), io());
  assert.equal(r.decision, 'HOLD', '맛보기가 쉬면 엔진이 안 삼 → 관망');
  assert.deepEqual(A.buyBar({ cfg: { probeBand: 5 }, needConf: 64 }, true), { need: 59, min: 54, band: 5, po: false });
  const a = { decision: 'HOLD', confidence: 10 }; assert.equal(A.barHold(a, { need: 64, min: 64 }), null); assert.equal(a.decision, 'HOLD');
});

test('🎚 엔진: 기준 아래로 바꾼 관망은 ⏱ 타이밍 맛보기 안 함 (preNo) · 대기 작전 안 세움', async () => {
  const { timingOnly } = await import('../../app/js/engine-rules.js');
  assert.match(read('app/js/engine.js'), /!r\.preNo && !this\.inspHeld\(r\)/);
  mem.clear();
  const llm = fakeLLM({ decision: 'BUY', confidence: 30, size_multiplier: 0.5, summary: '산다', risk_codes: [] }, ETH);
  const r = await A.runResearch(llm, ctx(ETH, {}, { style: 'scalp' }), io());
  assert.equal(r.bh, 1); assert.ok(r.preNo); assert.equal(r.wait, null); void timingOnly;
});

test('🏦 대형 코인 목록 · 시총 15위', () => {
  assert.equal(B.BIG_CAP.list.length, 15);
  for (const m of ['KRW-BTC', 'KRW-ETH', 'KRW-XLM', 'krw-sui']) assert.equal(B.isBigCap(m, null), true, m);
  assert.equal(B.isBigCap('KRW-AAA', null), false); assert.equal(B.isBigCap('KRW-AAA', 15), true); assert.equal(B.isBigCap('KRW-AAA', 16), false);
  assert.equal(B.isBigCap(''), false);
});

test('🏦 대형 코인은 코드 점수 1점 이하라도 승우(AI)가 봄 · 일반 코인은 그대로 거름', async () => {
  mem.clear();
  const tape = async picks => ({ summary: '', items: picks.map(p => ({ market: p.market, score: -0.5 })), data: {} });
  const ace = { decision: 'HOLD', confidence: 30, size_multiplier: 0.5, summary: '관망' };
  let llm = fakeLLM(ace, ETH, () => 5), o = io();
  let r = await A.runResearch(llm, ctx(ETH, { lowCut: 1, tapeRead: () => tape(ETH) }, { style: 'scalp', openDebate: false }), o);
  const b = r.board.find(x => x.market === 'KRW-ETH');
  assert.ok(b.cs <= 1 && b.total >= r.need, JSON.stringify(b));
  assert.ok(llm.calls.includes('ACE'), '대형 코인은 승우 부름: ' + llm.calls.join(','));
  assert.equal(r.lcut, undefined); assert.notEqual(r.reason, 'lowcut');
  assert.ok(o.said.some(([w, t]) => w === 'ACE' && t.startsWith(B.BIG_SAY) && /코드 점수 0\.5점이지만/.test(t)), o.said.map(x => x.join(':')).join('\n'));
  mem.clear();
  llm = fakeLLM(ace, SMALL, () => 5); o = io();
  r = await A.runResearch(llm, ctx(SMALL, { lowCut: 1, tapeRead: () => tape(SMALL) }, { style: 'scalp', openDebate: false }), o);
  const b2 = r.board.find(x => x.market === 'KRW-AAA');
  assert.ok(b2.cs <= 1 && b2.total >= r.need, JSON.stringify(b2));
  assert.ok(!llm.calls.includes('ACE')); assert.deepEqual(r.lcut.map(x => x.market), ['KRW-AAA']); assert.equal(r.reason, 'lowcut');
  assert.ok(!o.said.some(([, t]) => t.startsWith(B.BIG_SAY)));
});

test('🏦 대형 코인은 🤖 코드 판정으로 대신 안 함 · 승우 한도를 다 써도 봄 · 일반 코인은 한도로 안 봄', async () => {
  mem.clear();
  const d = Z.capRead().d; S.save('zoCap', { d, n: 999 });
  const ace = { decision: 'HOLD', confidence: 30, size_multiplier: 0.5, summary: '관망' };
  const IA = { inspectPanel: 'auto' }; // 🔓 v228.x A안 2: 감사 끔(기본)이면 점수 ≥ 기준+1 후보는 한도 면제 → 이 검사는 감사 켬(못 봄)으로 예전 한도 길을 봄 (면제는 abplan.test)
  let llm = fakeLLM(ace, ETH), o = io();
  let r = await A.runResearch(llm, ctx(ETH, {}, IA), o);
  assert.ok(llm.calls.includes('ACE'), '한도를 다 써도 대형 코인은 승우');
  assert.notEqual(r.reason, 'zocap');
  assert.ok(o.said.some(([w, t]) => w === 'ACE' && t.startsWith(B.BIG_SAY) && /다 썼지만/.test(t)), o.said.map(x => x.join(':')).join('\n'));
  mem.clear(); S.save('zoCap', { d, n: 999 });
  llm = fakeLLM(ace, SMALL); o = io();
  r = await A.runResearch(llm, ctx(SMALL, {}, IA), o);
  assert.ok(!llm.calls.includes('ACE')); assert.equal(r.reason, 'zocap');
  // 🤖 코드 판정: 대형 코인은 aceSkip 이 맞아도 진짜 승우 (소스)
  const src = read('app/js/agents.js');
  assert.match(src, /skip00 = aceSkip\(ctx\.cfg, code, undefined, via\), skip0 = skip00 && !big;/);
  assert.match(src, /aceSkip\(ctx\.cfg, code, undefined, 'wait'\) && !isBigCap\(pick\.market\)/);
});

test('🎚 대기 작전 결재도: 기준 아래 BUY → 관망 · ✅ 계획서 결재 줄 없음 · 대형 코인은 늘 진짜 승우', async () => {
  mem.clear();
  const p = ETH[0], w = { market: p.market, name: p.name, kind: 'dip', entry: p.ticker.price, ref: p.ticker.price * 1.01, setAt: Date.now() - 600e3, conf: 70, zen: { thesis: '논리', invalidation: '무효' }, bull: '사자', bear: '말자' };
  const plan = { stop_price: p.ticker.price * 0.9925, target_price: p.ticker.price * 1.015 };
  const llm = fakeLLM({ decision: 'BUY', confidence: 50, size_multiplier: 0.8, summary: '산다' }, ETH), o = io();
  const a = await A.waitReview(llm, ctx(ETH, {}, { style: 'scalp', aceCode: true }), w, p, plan, o);
  assert.ok(llm.calls.includes('ACE'));
  assert.match(llm.reqs.find(q => q.who === 'ACE').user, /🎚 이번 매수 기준: 매수 확신 64%/);
  assert.equal(a.decision, 'HOLD');
  assert.ok(!o.said.some(([, t]) => /✅ 최종 계획서 결재/.test(t)), o.said.map(x => x.join(':')).join('\n'));
  assert.ok(o.said.some(([w2, t]) => w2 === 'ACE' && t.includes('매수 의견이지만 확신 50% < 기준 64라 이번엔 안 삼 (관망)')));
});

test('🏦 🤖 코드 판정이 켜져 증명됐어도 대형 코인은 진짜 승우 · 일반 코인은 코드 판정 그대로', async () => {
  const good = { code: 'BUY', ace: 'BUY', conf: 80, need: 60, probe: false, size: 0.6, codeSize: 0.6 }, hold = { code: 'HOLD', ace: 'HOLD', conf: 30, need: 60, probe: false };
  const run = async picks => {
    mem.clear(); S.save('aceShadow', [...Array(60).fill(good), ...Array(60).fill(hold)]);
    const llm = fakeLLM({ decision: 'HOLD', confidence: 30, size_multiplier: 0.5, summary: '관망', risk_codes: ['sell_pressure'], risk_evidence: '[K1]' }, picks), o = io();
    const r = await A.runResearch(llm, ctx(picks, { zenOff: false }, { aceCode: true }), o);
    return { llm, o, r };
  };
  const sm = await run(SMALL);
  const codeUsed = !sm.llm.calls.includes('ACE') && sm.llm.calls.includes('ZEN');
  const big = await run(ETH);
  assert.ok(big.llm.calls.includes('ACE'), '대형 코인은 늘 진짜 승우: ' + big.llm.calls.join(','));
  assert.ok(codeUsed, '일반 코인은 🤖 코드 판정 (승우 안 부름): ' + sm.llm.calls.join(','));
  assert.equal(sm.r.ace?.code, true);
  assert.ok(big.o.said.some(([w, t]) => w === 'ACE' && t.startsWith(B.BIG_SAY) && /코드 판정 대신/.test(t)), big.o.said.map(x => x.join(':')).join('\n'));
  assert.notEqual(big.r.ace?.code, true);
});

test('🎚 맛보기가 쉬는 중이라 폭 안의 매수 의견을 관망으로 바꾸면 👻 유령을 남김 (엔진 GUARD 때와 같음) · 폭 밖은 안 남김', async () => {
  mem.clear();
  const AU = await import('../../app/js/autopsy.js');
  const now = Date.now();
  S.save('entryOff', { probe: { until: now + 3600e3, why: '시험' } });
  const p = ETH[0], plan = { stop_price: p.ticker.price * 0.99, target_price: p.ticker.price * 1.02 };
  const c = { cfg: { ...S.DEFAULT_SETTINGS, stfPlan: 'off', probeBand: 10, mode: 'scalp' }, needConf: 64 };
  const b = A.buyBar(c);
  assert.equal(b.po, true, '맛보기 쉬는 중'); assert.equal(b.min, 64);
  const a1 = { decision: 'BUY', confidence: 42, summary: 'x' }; assert.ok(A.barHold(a1, b)); A.barGhost(c, a1, b, p, plan);
  assert.equal(AU.ghosts().filter(g => g.kind === 'entry' && g.type === 'probe').length, 0, '폭 밖 (엔진도 유령 없음)');
  const a2 = { decision: 'BUY', confidence: 60, summary: 'x' }; assert.ok(A.barHold(a2, b)); A.barGhost(c, a2, b, p, plan);
  const gs = AU.ghosts().filter(g => g.kind === 'entry' && g.type === 'probe');
  assert.equal(gs.length, 1, '폭 안 · 맛보기 쉼 → 유령'); assert.equal(gs[0].market, 'KRW-ETH'); assert.ok(gs[0].stopPct > 0 && gs[0].targetPct > 0);
  const a3 = { decision: 'BUY', confidence: 60, summary: 'x' }; assert.equal(A.barHold(a3, { ...b, min: 54, po: false }), null); assert.equal(a3.decision, 'BUY');
  assert.match(read('app/js/agents.js'), /barHold\(a, bar\); if \(bh\) barGhost\(ctx, a, bar, pick, plan\);/);
});
