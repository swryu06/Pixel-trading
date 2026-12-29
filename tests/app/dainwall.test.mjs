// 🧱 v228.115 다인 매도벽 → 넘으면 사 (👔 승우 매수 늘리기 7번): 다인이 '바로 위 저항·매도벽' 하나로만 관망 → 4번과 같은 15분 조건 주문 ×0.5
//  다른 이유 섞이면 없음 · 돌파 → ×0.5 매수 (꼬리표 7 · 같은 검사) · 시간 지나면 취소 · 손절 깨지면 취소 · 하루 한도 · 닿을 때 코드 리스크 팀 다시
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const AMm = await import('../../app/js/acemore.js');
const A = await import('../../app/js/agents.js');
const R = await import('../../app/js/rsoft.js');
const PB = await import('../../app/js/proofboard.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const { AM } = AMm;
const MIN = 60e3;
const T0 = Date.parse('2026-12-20T03:00:00Z');
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const cfg = (o = {}) => ({ ...S.DEFAULT_SETTINGS, feePct: 0.04, slippagePct: 0.05, mode: 'dry', ...o });
const reset = () => { mem.clear(); AMm._amReset(); R.rsMemoReset(); };
const CF = { rk: 1, mtf: 3, d: [1, 1, 1], r: 2, s: 1, rp: 3, rn: 1, ru: [[990, 2], [1030, 1]] };
const OKRK = { ok: true, views: { NEUT: { size_multiplier: 0.8 }, CONS: { premortem: '980 깨지면' } }, tally: { AGGR: 'y', CONS: 't', NEUT: 'y' }, codes: { AGGR: [], CONS: ['resistance'], NEUT: [] } };
const pk = (o = {}) => ({ market: 'KRW-AAA', name: '에이', ticker: { price: 1000 }, book: { spreadPct: 0.1 }, sim: { stopPct: 1, targetPct: 1.5 }, cf: CF, tape: { askCov: 2 }, ...o });
const plan = { stop_price: 980, target_price: 1045 };
const zAI = (o = {}) => ({ verdict: 'HOLD', conviction: 35, dain: 1, risk_codes: ['resistance'], ...o });
const dpAI = (o = {}) => ({ ok: true, plan, d: { decision: 'HOLD', plan, ...o } });
const zCode = { verdict: 'HOLD', conviction: null, dain: 1, code: 1, risk_codes: [] };
const dpCode = (hold = { side: 'BEAR', v: 1012, fl: 1020 }) => ({ ok: true, code: 1, plan, d: { decision: 'HOLD', plan, ...(hold ? { hold } : {}) } });

test('다인 매도벽만 → 조건 주문 (AI 관망 resistance 하나 · 코드 관망 동헌 매도벽 값) · 다른 이유·대기·리스크 팀 반대·공지 → 없음', () => {
  reset();
  const c = cfg();
  const p = AMm.amDainPick({ z: zAI(), dp: dpAI(), pick: pk(), cfg: c, rk: OKRK, now: T0 });
  assert.equal(p.g, '7'); assert.equal(p.k, 0.5); assert.equal(p.w.g, '7');
  assert.deepEqual([p.w.lvl, p.w.brk, p.w.sup, p.w.stop, p.w.until], [1030, 1031, 990, 980, T0 + AM.watchMin * MIN], '가장 가까운 위 저항 + 1틱 · 지지 · 손절 · 15분');
  const wall = AMm.amDainPick({ z: zAI(), dp: dpAI(), pick: pk({ tape: { askCov: 2, askWall: { price: 1008, distPct: 0.8 } } }), cfg: c, rk: OKRK, now: T0 });
  assert.equal(wall.w.lvl, 1008, '호가 매도벽 값');
  const code = AMm.amDainPick({ z: zCode, dp: dpCode(), pick: pk(), cfg: c, rk: OKRK, now: T0 });
  assert.equal(code.w.lvl, 1012, '동헌 매도벽 값'); assert.equal(code.w.brk, 1013);
  // 없음
  assert.equal(AMm.amDainPick({ z: zAI({ risk_codes: ['resistance', 'sell_pressure'] }), dp: dpAI(), pick: pk(), cfg: c, rk: OKRK }), null, '저항 + 다른 이유 → 관망 그대로');
  assert.equal(AMm.amDainPick({ z: zAI({ risk_codes: ['chasing_top'] }), dp: dpAI(), pick: pk(), cfg: c, rk: OKRK }), null, '꼭대기 추격');
  assert.equal(AMm.amDainPick({ z: zAI({ risk_codes: [] }), dp: dpAI(), pick: pk(), cfg: c, rk: OKRK }), null, '이유 없는 AI 관망');
  assert.equal(AMm.amDainPick({ z: zCode, dp: dpCode(null), pick: pk(), cfg: c, rk: OKRK }), null, '코드 관망인데 매도벽 아님');
  assert.equal(AMm.amDainPick({ z: { ...zCode, risk_codes: ['notice'] }, dp: dpCode(), pick: pk(), cfg: c, rk: OKRK }), null, '코드 관망 + 공지');
  assert.equal(AMm.amDainPick({ z: zAI({ wait: 1 }), dp: dpAI({ decision: 'WAIT' }), pick: pk(), cfg: c, rk: OKRK }), null, '🪝 대기는 대기 작전으로');
  assert.equal(AMm.amDainPick({ z: zAI({ verdict: 'BUY' }), dp: dpAI({ decision: 'BUY' }), pick: pk(), cfg: c, rk: OKRK }), null, '매수');
  assert.equal(AMm.amDainPick({ z: zAI(), dp: dpAI(), pick: pk(), cfg: c, rk: { ok: false, why: '서진 손익 비율' } }), null, '리스크 팀 막음');
  assert.equal(AMm.amDainPick({ z: zAI(), dp: dpAI(), pick: pk(), cfg: c, rk: { ...OKRK, codes: { ...OKRK.codes, CONS: ['thin_book'] } } }), null, '호가 얇음');
  assert.equal(AMm.amDainPick({ z: zAI(), dp: dpAI(), pick: pk(), cfg: c, rk: null }), null, '리스크 팀 검토 없음');
  assert.equal(AMm.amDainPick({ z: zAI(), dp: dpAI(), pick: pk(), cfg: c, rk: OKRK, cf: 1 }), null, '🎲 표본 감사');
  assert.equal(AMm.amDainPick({ z: zAI(), dp: dpAI(), pick: pk(), cfg: c, rk: OKRK, held: true }), null, '증명된 다인 감사 안 사기');
  assert.equal(AMm.amDainPick({ z: zAI(), dp: dpAI(), pick: pk({ cf: null }), cfg: c, rk: OKRK }), null, '저항 값을 모르면 안 걸음');
  // amDain: 끔 → 없음 · 연습 → 기록만 칸 · 크기 칸 = 서진 크기
  assert.equal(AMm.amDain({ z: zAI(), dp: dpAI(), pick: pk(), cfg: cfg({ aceMore: 'off' }), rk: OKRK }), null);
  const on = AMm.amDain({ z: zAI(), dp: dpAI(), pick: pk(), cfg: c, rk: OKRK, now: T0 });
  assert.equal(on.w.live, true); assert.equal(on.guard.size_multiplier, 0.8); assert.equal(on.guard.approve, true); assert.match(on.say, /다인 매도벽 관망 \(1,030원\) → 1,031원 넘어 마감/);
  assert.equal(AMm.amDain({ z: zAI(), dp: dpAI(), pick: pk(), cfg: cfg({ aceMore: 'shadow' }), rk: OKRK, now: T0 }).w.live, false);
});

// ── 회의 (가짜 AI · acemore 와 같은 판) ──
const mpick = (m, name, price, o = {}) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null,
  sf: { price, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 64, paceX: 1.3, depthRatio: 1.2, askCov: 2 }, ...o });
const none = { metric: 'none', op: '>=', thr: 0 };
const HV = v => ({ verdict: v, reasons: `${v} 이유 (근거 T1)`, risk_codes: [], stop: 0, target: 0, size: 0 });
const DH = (o = {}) => ({ decision: 'HOLD', confidence: 35, entry: 1000, stop: 980, target: 1045, size: 0.8, risk_codes: ['resistance'], risk_evidence: '위 저항 1030원 (근거 D2)', thesis: '저항', invalidation: '980 아래', key_evidence: ['T1'], summary: '다인 관망', ...o });
function fakeLLM(script, picks, bear = {}) {
  const calls = [];
  return {
    calls,
    async ask(q) {
      const { who } = q; calls.push(who);
      const items = picks.map((p, i) => ({ market: p.market, score: [2, 1.75][i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
      let j;
      if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
      else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
      else if (who === 'BULL') j = { conclusion: '사자', text: '숫자 근거', claims: [{ metric: 'r15', op: '>=', thr: 1, and: none }] };
      else if (who === 'BEAR') j = { conclusion: '사지 말자', text: '숫자 근거', claims: [{ metric: 'buy', op: '<=', thr: 50, and: none }], ...bear };
      else if (script[who]?.length) j = script[who].shift();
      else throw new Error('부르면 안 되는 직원: ' + who);
      return { json: j, text: JSON.stringify(j) };
    },
  };
}
const mctx = (picks, c = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, dainPass: 'off' /* 🏅 v228.175 예전 다인 관망 그대로 */, stfPlan: 'off', codeCrew: true, riskTeam: true, style: 'swing', relayUrl: '', strongFast: false, maxReview: 1, aiDailyBudgetKRW: 0, dainAi: true, ...c },
  snap: { picks, market: {} }, day: { trades: 0, realized: 0, aiKRW: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, zenOff: true,
});
const mio = () => { const said = []; return { said, say: (a, t) => said.push([a, t]), busy() {}, note() {}, recall: () => [] }; };
const meet = async (dain, c = {}, bear = {}) => {
  reset();
  const P = [mpick('KRW-AAA', '에이', 1000, { cf: CF })];
  const llm = fakeLLM({ INSP: [dain] }, P, bear), w = mio();
  const r = await A.runResearch(llm, mctx(P, c), w);
  return { r, w, llm };
};

test('회의: 다인 매도벽만 관망 → 승우 안 부르고 조건 칸(amW 7) · 계획·크기 칸 · 다른 이유면 예전 그대로 · 끔이면 예전 그대로', async () => {
  const on = await meet(DH());
  assert.equal(on.r.decision, 'HOLD'); assert.equal(on.r.reason, 'zen'); assert.ok(!on.llm.calls.includes('ACE'), '승우·리스크 AI 안 부름 (다인에서 멈춤)');
  assert.equal(on.r.amW?.g, '7', JSON.stringify(on.r.amW)); assert.equal(on.r.amW.live, true); assert.equal(on.r.amW.lvl, 1030); assert.equal(on.r.amW.stop, 980);
  assert.equal(on.r.amP.plan.stop_price, 980); assert.equal(on.r.amP.guard.approve, true); assert.ok(on.r.amP.guard.size_multiplier <= 1);
  assert.equal(on.r.wait, null, '대기 작전과 안 겹침'); assert.equal(on.r.am, undefined, '지금은 안 삼');
  assert.ok(on.w.said.some(([w, t]) => w === 'ACE' && /다인 매도벽 관망.*넘어 마감/.test(t)), on.w.said.map(x => x[1]).join('\n'));
  const mix = await meet(DH({ risk_codes: ['resistance', 'downtrend'], risk_evidence: '15분·1시간 하락 (근거 D3)' }));
  assert.equal(mix.r.decision, 'HOLD'); assert.equal(mix.r.amW, undefined, '섞인 관망은 관망 그대로');
  const off = await meet(DH(), { aceMore: 'off' });
  assert.equal(off.r.decision, 'HOLD'); assert.equal(off.r.amW, undefined); assert.equal(mem.get('pt.aceMoreSt'), undefined);
  const code = await meet(null, { dainAi: false, dainMix: 'off', dainHk: 'off' }, { target_cap: 1004, claims: [{ metric: 'buy', op: '>=', thr: 50, and: none }] });
  assert.equal(code.r.decision, 'HOLD'); assert.equal(code.r.zen.code, 1, JSON.stringify(code.r.zen)); assert.equal(code.r.amW?.g, '7', code.w.said.map(x => x[1]).join('\n')); assert.equal(code.r.amW.lvl, 1004, '동헌 매도벽 값');
  const sh = await meet(DH(), { aceMore: 'shadow' });
  assert.equal(sh.r.amW?.live, false, '연습: 닿으면 기록만');
});

// ── 엔진 지켜보기 (가짜 엔진 · acemore 와 같은 판) ──
const raw = (closeK, o = {}) => [...Array.from({ length: 20 }, (_, i) => ({ candle_date_time_kst: kst(T0 - (20 - i) * MIN), opening_price: 1000, high_price: 1001, low_price: 999, trade_price: 1000, candle_acc_trade_volume: 10 })),
  { candle_date_time_kst: kst(T0), opening_price: 1000, high_price: Math.max(1001, closeK), low_price: o.low ?? 999, trade_price: closeK, candle_acc_trade_volume: o.vol ?? 20 }];
class E { async propose(res) { (this.got ||= []).push(res); return this.out || 'buy'; } async buyStep() { return 'zen'; } tick() { return Promise.resolve(); } stop() {} v175Tick() {} s2SizeX() { return null; } }
AMm.amInstall(E);
const mk = (c = cfg()) => { const e = new E(); e.cfg = c; e.said = []; e.ui = { say: (w, t) => e.said.push([w, t]), busy() {} }; e.st = { positions: [], waits: [], day: { trades: 0, realized: 0 } }; e.timer = 1; e.needConf = () => 65; e.block = () => ''; e.ph = () => ({}); return e; };
const r7 = async () => { const m = await meet(DH()); return { ...m.r, amW: { ...m.r.amW, at: T0, until: T0 + AM.watchMin * MIN } }; };

test('엔진: 돌파 마감 → 코드 리스크 팀 다시 → ×0.5 매수 (꼬리표 7 · 같은 % 손절) · 시간 지나면 취소 · 손절 깨지면 취소 · 리스크 팀 막으면 안 삼', async () => {
  const r0 = await r7();
  const go = async (bars, now = T0 + 61e3, c = cfg()) => { reset(); const e = mk(c); e.api = { candles: async () => bars }; const x = e.amAdd(r0, T0); assert.ok(x, '걸림'); await e.amTickE(now); return e; };
  const pk0 = r0.pick;
  let e = await go(raw(1031));
  assert.equal(e.got?.length, 1, e.said.map(x => x[1]).join('\n'));
  const g = e.got[0];
  assert.deepEqual([g.decision, g.am, g.amK, g.ai.am, g.ace.decision, g.ace.am, g.guard.approve, g.amP, g.amW], ['BUY', '7', 0.5, '7', 'BUY', '7', true, undefined, undefined]);
  assert.equal(g.pick.ticker.price, 1031); assert.equal(+g.plan.stop_price.toFixed(2), +(980 * 1.031).toFixed(2), '손절 같은 %');
  assert.ok(g.guard.size_multiplier > 0 && g.guard.size_multiplier <= 1);
  assert.equal(pk0.ticker.price, 1000, '회의 후보는 안 바뀜');
  assert.ok(e.said.some(([, t]) => /🧱 다인 매도벽 조건 주문 걸어 둠/.test(t)) && e.said.some(([, t]) => /🧱 다인 매도벽 조건 닿음/.test(t)));
  assert.equal(e.amOn.length, 0);
  // 거래량이 모자란 돌파 → 아직 안 삼
  e = await go(raw(1031, { vol: 11 })); assert.equal(e.got, undefined); assert.equal(e.amOn.length, 1);
  // 손절 깨짐 → 취소
  // 🟢 v228.x 조건 닿으면 그냥 삼(⚙ waitGo 기본 켬): 손절 아래에서 마감해야 취소 (꼬리만 찍고 올라오면 그대로 지켜봄) · 끄면 예전처럼 꼬리만 닿아도 취소
  e = await go(raw(979)); assert.equal(e.got, undefined); assert.equal(e.amOn.length, 0); assert.ok(e.said.some(([, t]) => /손절 980원이 깨져 조건 주문 취소/.test(t)));
  e = await go(raw(1000, { low: 979 }), T0 + 61e3, cfg({ waitGo: false })); assert.equal(e.got, undefined); assert.equal(e.amOn.length, 0); assert.ok(e.said.some(([, t]) => /손절 980원이 깨져 조건 주문 취소/.test(t)));
  // 15분 지남 → 취소
  reset(); e = mk(); e.api = { candles: async () => raw(1000) }; e.amAdd(r0, T0);
  await e.amTickE(T0 + 15 * MIN + 66e3); assert.equal(e.amOn.length, 0); assert.ok(e.said.some(([, t]) => /🧱 다인 매도벽 15분 안에 조건이 안 닿아 취소/.test(t)), e.said.map(x => x[1]).join('\n'));
  // 다인 계획·리스크 팀 칸이 없는 7번 조건 → 안 삼 (크기·손절 모름)
  reset(); e = mk(); e.api = { candles: async () => raw(1031) }; e.amAdd({ ...r0, amP: undefined }, T0); await e.amTickE(T0 + 61e3);
  assert.equal(e.got, undefined); assert.equal(e.amOn.length, 0);
  // 닿을 때 리스크 팀(코드)이 막음 → 안 삼 (BTC 급락)
  reset(); e = mk(); e.btc15 = () => -3; e.api = { candles: async () => raw(1031) }; e.amAdd(r0, T0); await e.amTickE(T0 + 61e3);
  assert.equal(e.got, undefined, e.said.map(x => x[1]).join('\n')); assert.ok(e.said.some(([w, t]) => w === 'GUARD' && /리스크 팀이 막아 안 삽니다/.test(t) && !/못 함/.test(t)), e.said.map(x => x[1]).join('\n'));
});

test('하루 한도 · 7번 쉼 · 꼬리표 매수만 셈 · 카드·서버 칸 · 📋 줄', async () => {
  const r0 = await r7();
  // 하루 15건을 다 썼으면 걸지 않음(연습) · 엔진 사기 직전도 한도면 안 삼
  reset(); for (let i = 0; i < AM.dayCap; i++) AMm.amTake('1', `KRW-X${i}`, null, T0);
  assert.equal(AMm.amGate(cfg(), '7', T0), 'shadow');
  let e = mk(); e.api = { candles: async () => raw(1031) }; const x = e.amAdd(r0, T0); assert.equal(x.live, false, '한도: 연습으로만');
  await e.amTickE(T0 + 61e3); assert.equal(e.got, undefined); assert.equal(AMm.amRows().filter(r => r.g === '7').length, 1, '그때 샀다면 줄');
  // propose 직전 한도 (지켜보는 사이 한도 참) → 안 삼
  reset(); e = mk(); e.api = { candles: async () => raw(1031) }; e.amAdd(r0, T0);
  for (let i = 0; i < AM.dayCap; i++) AMm.amTake('2', `KRW-Y${i}`, null, Date.now());
  await e.amTickE(T0 + 61e3); assert.equal(e.got, undefined);
  // 산 것만 셈
  reset(); e = mk(); e.api = { candles: async () => raw(1031) }; e.amAdd(r0, T0); await e.amTickE(T0 + 61e3); assert.equal(AMm.amToday(), 1); assert.equal(AMm.amLog().at(-1).g, '7');
  // 7번 자동 복귀: 최근 15건 손해 → 7번만 3일 연습
  reset(); const tr = Array.from({ length: 15 }, (_, i) => ({ mode: 'dry', ai: { am: '7' }, pct: i % 3 ? -1 : 0.2, at: new Date(T0 - (15 - i) * 3600e3).toISOString() }));
  AMm.amStep(cfg(), tr, T0); assert.equal(AMm.amGate(cfg(), '7', T0), 'shadow'); assert.equal(AMm.amGate(cfg(), '4', T0), 'live');
  // 카드 · 서버 → 폰
  reset(); e = mk(); e.amAdd(r0, T0);
  const Sm = AMm.amIn(JSON.parse(JSON.stringify(AMm.amSum(cfg(), T0 + MIN, { trades: [] }))));
  assert.equal(Sm.r.length, 7); assert.equal(Sm.r[6][0], '7'); assert.deepEqual(Sm.w[0].slice(0, 3), ['KRW-AAA', '에이', 1031]); assert.equal(Sm.w[0][6], '7');
  const card = AMm.amCard(Sm, false, T0 + MIN); assert.ok(card.includes('🧱 다인 매도벽 → 넘으면 사') && card.includes('🧱 에이 1,031원 넘으면'));
  assert.match(AMm.amLine(Sm, T0 + MIN), /조건 주문 1개/);
  assert.equal(AMm.amIn({ r: [], w: [['KRW-A', 'a', 1, 1, 1, 1]] }).w[0][6], '4', '예전 서버 값은 4번');
  assert.deepEqual(PB.pbLanes().filter(l => /^am\d$/.test(l.id)).map(l => l.id), ['am1', 'am2', 'am3', 'am4', 'am5', 'am6', 'am7']);
});

test('README · 고정 파일 · 연결', () => {
  const Rd = read('app/README.md'); assert.equal(Rd.indexOf('\n## '), Rd.indexOf('\n## v228.'), 'README'); assert.ok(Rd.includes('🧱 다인 매도벽 → 넘으면 사'));
  assert.ok(!/claude-|budget_tokens/.test(read('app/js/acemore.js')));
  assert.match(read('app/js/engine.js').trimEnd(), /installSp\(Engine\);$/);
  const ag = read('app/js/agents.js'); assert.ok(ag.includes('amDainWallOnly(z, dp)') && ag.includes('!amD?.w?.live && z.verdict'));
  assert.equal(AMm.AM_KO[7], '🧱 다인 매도벽 → 넘으면 사'); assert.equal(AMm.AM_K[7], 0.5);
});
