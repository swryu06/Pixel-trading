// 🤝 v228.102 다인 코드+하이쿠 같이 쓰기 (비슷하면 중간값 · 다르면 다시 정리 · 그림자 → 증명 → 심판 → 실전 · 되돌림 · 하루 1,000원 같이)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const A = await import('../../app/js/agents.js');
const H = await import('../../app/js/dainhk.js');
const X = await import('../../app/js/dainmix.js');
const D = await import('../../app/js/dainplan.js');
const B = await import('../../app/js/backup.js');
const RF = await import('../../app/js/labrf.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

// ── 회의 (가짜 AI · dainhk.test 와 같은 장면) ─────────────────────────────
const pick = (m, name, price, o = {}) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null,
  sf: { price, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 64, paceX: 1.3, depthRatio: 1.2 }, ...o });
const none = { metric: 'none', op: '>=', thr: 0 };
const HV = v => ({ verdict: v, reasons: `${v} 이유 (근거 T1)`, risk_codes: [], stop: 0, target: 0, size: 0 });
const BUY = { decision: 'BUY', confidence: 80, size_multiplier: 1, premortem: '밀리면', risk_codes: [], risk_evidence: '', summary: '산다' };
const HK = { decision: 'BUY', confidence: 70, entry: 1000, stop: 980, target: 1045, size: 0.5, risk_codes: [], risk_evidence: '', thesis: '돌파', invalidation: '980 아래', key_evidence: ['T1'], summary: 'Haiku 계획' };
// plan: Haiku 다인 계획 답 · re: 다시 정리 답 (함수면 q 를 받음)
function fakeLLM(script, picks, { plan = null, re = null } = {}) {
  const calls = [], reqs = [];
  return {
    calls, reqs, ready: true,
    async ask(q) {
      const { who } = q; calls.push(q.bill || who); reqs.push(q);
      const items = picks.map((p, i) => ({ market: p.market, score: [2, 1.75][i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
      let j;
      if (who === 'INSP' && q.bill === 'INSPH') { const v = q.schema?.properties?.plans ? re : plan; if (typeof v === 'function') return v(q); j = v; }
      else if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
      else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
      else if (who === 'BULL') j = { conclusion: '사자', text: '숫자 근거', claims: [{ metric: 'r15', op: '>=', thr: 1, and: none }] };
      else if (who === 'BEAR') j = { conclusion: '사지 말자', text: '숫자 근거', claims: [{ metric: 'buy', op: '<=', thr: 50, and: none }] };
      else if (script[who]?.length) j = script[who].shift();
      else throw new Error('부르면 안 되는 직원: ' + who);
      return { json: j, text: JSON.stringify(j) };
    },
  };
}
const ctx = (picks, cfg = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, dainPass: 'off' /* 🏅 v228.175 예전 다인 관망 그대로 */, codeCrew: true, riskTeam: true, style: 'swing', relayUrl: '', strongFast: false, maxReview: 1, aiDailyBudgetKRW: 30000, ...cfg }, snap: { picks, market: {} }, day: { trades: 0, realized: 0, aiKRW: 0, aiSide: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, zenOff: true,
});
const io = () => { const said = [], notes = []; return { said, notes, say: (a, t) => said.push([a, t]), busy() {}, note: (a, n) => notes.push([a, n]), recall: () => [] }; };
const risk = () => ({ AGGR: [HV('approve')], NEUT: [HV('approve')], CONS: [HV('approve')], ACE: [{ ...BUY }] });
const reset = () => { mem.clear(); H.dhDeps({ brake: () => 'healthy', online: () => true, timeoutMs: () => 0 }); X.dxTune({ batchMs: 0, timeoutMs: X.DX.timeoutMs }); RF.rfArm(null); };
const meet = async (cfg = {}, o = {}) => { const P = [pick('KRW-AAA', '에이', 1000)]; const llm = fakeLLM(risk(), P, o), w = io(); const r = await A.runResearch(llm, ctx(P, cfg), w); await A.dhShadowWait(); return { r, llm, w }; };
const nH = llm => llm.calls.filter(c => c === 'INSPH').length;
const nRe = llm => llm.reqs.filter(q => q.schema?.properties?.plans).length;
const RE = (o = {}) => ({ plans: [{ m: 'KRW-AAA', decision: 'BUY', stop_pct: 1.5, target_pct: 3.5, size_mult: 0.75, why: '둘 사이 · 저항 위', ...o }] });

test('⚙ 끔 = 예전 그대로: 다시 정리 안 부름 · 기록 칸 없음 · 칸 없는 옛 설정 조각도 끔 · dainHk 끔이면 아무것도 안 함', async () => {
  assert.equal(S.DEFAULT_SETTINGS.dainMix, 'auto'); assert.equal(S.DEFAULT_SETTINGS.dmV1, 1);
  assert.equal(X.dxMode({}), 'off', '칸 없는 옛 설정 조각 = 예전 길');
  assert.equal(X.dxMode({ dainMix: 'auto' }), 'auto'); assert.equal(X.dxMode({ dainMix: 'shadow' }), 'shadow');
  assert.equal(X.dxMode({ dainMix: 'auto', dainHk: 'off' }), 'off'); assert.equal(X.dxMode({ dainMix: 'auto', dainAi: true }), 'off');
  reset(); const off = await meet({ dainMix: 'off' }, { plan: { ...HK }, re: RE() });
  assert.equal(nH(off.llm), 1, 'Haiku 계획 그림자 한 번뿐'); assert.equal(nRe(off.llm), 0);
  const L = H.dhLog(); assert.equal(L.length, 1); assert.equal(L[0].xk, undefined); assert.equal(L[0].x, undefined);
  reset(); const old = await meet({ dainMix: undefined }, { plan: { ...HK }, re: RE() });
  assert.equal(nRe(old.llm), 0); assert.deepEqual(old.w.said, off.w.said, '말도 같음');
  assert.equal(old.r.plan.stop_price, off.r.plan.stop_price); assert.equal(old.r.plan.target_price, off.r.plan.target_price);
  reset(); const hkOff = await meet({ dainHk: 'off', dainMix: 'auto' }, { plan: { ...HK }, re: RE() });
  assert.equal(nH(hkOff.llm), 0, 'dainHk 끔이면 Haiku 안 부름'); assert.equal(H.dhLog().length, 0);
  // 실전 상태가 남아 있어도 끔이면 안 씀
  reset(); S.save('dainMixSt', { ph: 'live', at: Date.now() });
  const off2 = await meet({ dainMix: 'off' }, { plan: { ...HK }, re: RE() });
  assert.equal(off2.r.plan.stop_price, off.r.plan.stop_price); assert.equal(off2.r.zo.dp, 'c'); assert.equal(nRe(off2.llm), 0);
});

test('📏 비슷함: 결정 같고 손절%·목표%·크기 각각 30% 안 (상대 차이) · 관망끼리는 비슷', () => {
  const c = { d: 'BUY', s: 980, t: 1040, z: 1 };
  assert.equal(X.dxSimilar(c, { d: 'BUY', s: 975, t: 1045, z: 0.8 }, 1000), true); // 2 vs 2.5 (20%) · 4 vs 4.5 · 1 vs 0.8
  assert.equal(X.dxSimilar(c, { d: 'BUY', s: 972, t: 1040, z: 1 }, 1000), true, '손절 2 vs 2.8 = 28.6%');
  assert.equal(X.dxSimilar(c, { d: 'BUY', s: 971, t: 1040, z: 1 }, 1000), false, '손절 2 vs 2.9 = 31%');
  assert.equal(X.dxSimilar(c, { d: 'BUY', s: 980, t: 1060, z: 1 }, 1000), false, '목표 4 vs 6 = 33%');
  assert.equal(X.dxSimilar(c, { d: 'BUY', s: 980, t: 1040, z: 0.5 }, 1000), false, '크기 1 vs 0.5');
  assert.equal(X.dxSimilar(c, { d: 'WAIT', e: 995, s: 975, t: 1035, z: 1 }, 1000), false, '결정 다름');
  assert.equal(X.dxSimilar({ d: 'HOLD', s: 980, t: 1040, z: 1 }, { d: 'HOLD', s: 900, t: 1200, z: 0.25 }, 1000), true);
  assert.ok(Math.abs(X.dxRel(2, 2.6) - 0.6 / 2.6) < 1e-12);
});
test('📏 경계 30% 정확히는 비슷', () => {
  assert.equal(X.dxSimilar({ d: 'BUY', s: 970, t: 1040, z: 1 }, { d: 'BUY', s: 979, t: 1040, z: 1 }, 1000), true); // 3 vs 2.1 → 0.3
});

test('➗ 중간값 + 예전 안전장치 (dainPlanOf: 손절 범위 · 목표 바닥 · 크기 범위)', () => {
  const c = { d: 'BUY', s: 980, t: 1040, z: 1, f: null }, h = { d: 'BUY', s: 976, t: 1046, z: 0.8, f: 70 };
  const j = X.dxMid(c, h, 1000);
  assert.equal(j.decision, 'BUY'); assert.equal(j.sp, 2.2); assert.equal(j.tp, 4.3); assert.equal(j.size, 0.9); assert.equal(j.confidence, 70);
  assert.ok(Math.abs(j.stop - 978) < 1e-9); assert.ok(Math.abs(j.target - 1043) < 1e-9);
  // 대기: 진입도 중간
  const w = X.dxMid({ d: 'WAIT', e: 990, s: 970, t: 1030, z: 1, f: 60 }, { d: 'WAIT', e: 994, s: 974, t: 1034, z: 1, f: 80 }, 1000);
  assert.equal(w.entry, 992); assert.equal(w.confidence, 70);
  // 안전장치: 아주 좁은 손절 → 범위 바닥으로 · 목표는 바닥 위로
  const base = { stop_price: 980, target_price: 1040, calc: [], code: true };
  const tiny = X.dxMid({ d: 'BUY', s: 999.5, t: 1001, z: 1 }, { d: 'BUY', s: 999.6, t: 1001.2, z: 1 }, 1000);
  const d = D.dainPlanOf(tiny, base, 1000, false, 0.2);
  assert.equal(d.ok, true); assert.ok(d.sp >= 0.6, `최소 손절 ${d.sp}`); assert.ok(d.tp >= d.sp, `목표 바닥 ${d.tp}`); assert.ok(d.fixes.length >= 1);
  const big = D.dainPlanOf({ ...j, size: 7 }, base, 1000, false, 0.2); assert.ok(big.size <= 1, '크기 범위');
});

test('🧾 다시 정리 답 검사: 모양 · 범위 · 후보 이름 · 크기 % → ×', () => {
  const items = [{ m: 'KRW-A', px: 1000, c: { d: 'BUY', s: 980, t: 1040, z: 1 }, h: { d: 'HOLD', s: 980, t: 1040, z: 1 } }, { m: 'KRW-B', px: 100, c: { d: 'BUY', s: 98, t: 104, z: 1 }, h: { d: 'BUY', s: 95, t: 110, z: 0.5 } }];
  const p = X.dxParse({ plans: [
    { m: 'KRW-A', decision: 'BUY', stop_pct: 0.01, target_pct: 50, size_mult: 50, why: 'x' }, // 조임: 손절 0.1 · 목표 30 · ×0.5
    { m: 'KRW-B', decision: 'SELL', stop_pct: 2, target_pct: 4, size_mult: 1, why: 'x' }, // 결정 이상
    { m: 'KRW-Z', decision: 'BUY', stop_pct: 2, target_pct: 4, size_mult: 1, why: 'x' }, // 모르는 후보
  ] }, items);
  assert.deepEqual(Object.keys(p), ['KRW-A']); assert.deepEqual([p['KRW-A'].sp, p['KRW-A'].tp, p['KRW-A'].z], [0.1, 30, 0.5]);
  assert.deepEqual(X.dxParse({ plans: [{ m: 'KRW-B', decision: 'BUY', stop_pct: -1, target_pct: 4, size_mult: 1 }] }, items), {}, '음수');
  assert.deepEqual(X.dxParse({ plans: [{ m: 'KRW-B', decision: 'BUY', stop_pct: 'a', target_pct: 4, size_mult: 1 }] }, items), {}, '숫자 아님');
  assert.deepEqual(X.dxParse(null, items), {}); assert.deepEqual(X.dxParse({ plans: 'x' }, items), {});
  assert.deepEqual(X.DX_SCHEMA.properties.plans.items.required, ['m', 'decision', 'stop_pct', 'target_pct', 'size_mult', 'why']);
  const jj = X.dxJ({ decision: 'BUY', sp: 2, tp: 5, z: 0.5, why: 'w' }, items[1]); assert.equal(jj.stop, 98); assert.ok(Math.abs(jj.target - 105) < 1e-9); assert.equal(jj.size, 0.5);
});

test('🔁 다시 정리: 회의마다 묶어 한 번 · 20초 · 이상한 답/오류/시간 초과 → 실패 (지금 계획)', async () => {
  reset(); X.dxTune({ batchMs: 30 });
  const cfg = { ...S.DEFAULT_SETTINGS, dainMix: 'auto' }, clampJ = j => D.dainPlanOf(j, { stop_price: 980, target_price: 1040, calc: [] }, j.px || 1000, false, 0.2);
  const reqs = []; const llm = { ask: async q => { reqs.push(q); return { json: { plans: [RE().plans[0], { ...RE().plans[0], m: 'KRW-BBB' }] } }; } };
  const it = m => ({ m, name: m, mno: 7, px: 1000, rt: 0.2, c: { d: 'BUY', s: 980, t: 1040, z: 1 }, h: { d: 'BUY', s: 960, t: 1080, z: 0.4 }, cw: '코드 이유', hw: 'Haiku 이유' });
  const [a, b] = await Promise.all([X.dxDecide(it('KRW-AAA'), { llm, cfg, keyOk: true, clampJ }), X.dxDecide(it('KRW-BBB'), { llm, cfg, keyOk: true, clampJ })]);
  assert.equal(reqs.length, 1, '같은 회의 두 후보 = 한 번'); assert.equal(a.k, 're'); assert.equal(b.k, 're');
  const q = reqs[0]; assert.equal(q.timeoutMs, 20e3); assert.equal(q.bill, 'INSPH'); assert.equal(q.who, 'INSP'); assert.equal(q.side, true, '그림자는 곁 일 몫'); assert.ok(q.schema === X.DX_SCHEMA);
  const u = JSON.parse(q.user); assert.equal(u.items.length, 2); assert.equal(u.items[0].code.why, '코드 이유'); assert.equal(u.items[0].haiku.stop_pct, 4); assert.equal(u.items[0].round_trip_cost_pct, 0.2);
  assert.equal(a.d.sp, 1.5); assert.equal(a.d.tp, 3.5); assert.equal(a.d.size, 0.75); assert.equal(a.why, '둘 사이 · 저항 위');
  // 이상한 답 → err
  reset(); const bad = await X.dxDecide(it('KRW-AAA'), { llm: { ask: async () => ({ json: { plans: [{ m: 'KRW-AAA', decision: 'MAYBE' }] } }) }, cfg, keyOk: true, clampJ });
  assert.equal(bad.k, 'err'); assert.equal(bad.d, undefined);
  const thr = await X.dxDecide(it('KRW-AAA'), { llm: { ask: async () => { throw new Error('터짐'); } }, cfg, keyOk: true, clampJ }); assert.equal(thr.k, 'err'); assert.match(thr.why, /터짐/);
  X.dxTune({ batchMs: 0, timeoutMs: 30 }); const t0 = Date.now();
  const slow = await X.dxDecide(it('KRW-AAA'), { llm: { ask: () => new Promise(() => {}) }, cfg, keyOk: true, clampJ }); assert.equal(slow.k, 'err'); assert.match(slow.why, /시간 초과/); assert.ok(Date.now() - t0 < 2000);
  // 비슷하면 안 부름
  reset(); const r2 = []; const mid = await X.dxDecide({ ...it('KRW-AAA'), h: { d: 'BUY', s: 978, t: 1045, z: 0.9 } }, { llm: { ask: async q => { r2.push(q); return {}; } }, cfg, keyOk: true, clampJ });
  assert.equal(mid.k, 'mid'); assert.equal(r2.length, 0);
  assert.match(X.dxSay(mid, '에이'), /📝 다인 에이: 코드·하이쿠 비슷 → 중간값/); assert.match(X.dxSay(a), /다시 정리: BUY/);
});

test('💸 하루 1,000원 같이 씀: 부르기 전 예상 비용 · 넘으면 안 부르고 cap 기록 · 키 없음', async () => {
  reset(); const day = H.dhDay(Date.now());
  S.save('aicost', { [day]: { INSPH: 997 } });
  const { llm } = await meet({ dainMix: 'auto' }, { plan: { ...HK }, re: RE() });
  assert.equal(nH(llm), 1, 'Haiku 계획은 부름 (997 < 1000) · 다시 정리는 997+4 ≥ 1000 → 안 부름'); assert.equal(nRe(llm), 0);
  assert.equal(H.dhLog()[0].xk, 'cap'); assert.match(H.dhLog()[0].xw, /1,000원 다 씀/);
  assert.equal(X.dxStats(H.dhLog()).cap, 1);
  reset(); S.save('aicost', { [day]: { INSPH: 900 } });
  assert.equal(X.dxSkip({ cfg: { ...S.DEFAULT_SETTINGS }, keyOk: true }), '');
  assert.equal(X.dxSkip({ cfg: { ...S.DEFAULT_SETTINGS }, keyOk: false }), '키 없음');
  S.save('aicost', { [day]: { INSPH: 996 } }); assert.equal(X.dxSkip({ cfg: { ...S.DEFAULT_SETTINGS }, keyOk: true }), 'cap');
});

test('👻 그림자: 실전 계획은 그대로 · 다르면 다시 정리 기록 (x · xk · xw) · 비슷하면 중간값 기록 (안 부름)', async () => {
  reset(); const off = await meet({ dainMix: 'off' }, { plan: { ...HK } });
  reset(); const sh = await meet({ dainMix: 'auto' }, { plan: { ...HK }, re: RE() });
  assert.equal(sh.r.plan.stop_price, off.r.plan.stop_price, '실전은 코드 그대로'); assert.equal(sh.r.plan.target_price, off.r.plan.target_price); assert.equal(sh.r.zo.dp, 'c');
  assert.equal(nRe(sh.llm), 1); const L = H.dhLog(); assert.equal(L[0].xk, 're'); assert.equal(L[0].x.d, 'BUY'); assert.equal(L[0].x.z, 0.75); assert.equal(L[0].xw, '둘 사이 · 저항 위');
  assert.ok(Math.abs(L[0].x.s - 985) < 0.6 && Math.abs(L[0].x.t - 1035) < 0.6, `${L[0].x.s} ${L[0].x.t}`);
  assert.ok(!sh.w.said.some(([, t]) => /코드·하이쿠/.test(t)), '그림자는 회의 줄 없음');
  // 비슷: 코드 계획 숫자 근처로 답 → 중간값 (다시 정리 안 부름)
  const cs = off.r.plan.stop_price, ct = off.r.plan.target_price;
  reset(); const sm = await meet({ dainMix: 'shadow' }, { plan: { ...HK, size: 0.9, stop: cs, target: ct } });
  assert.equal(nRe(sm.llm), 0); const M = H.dhLog()[0]; assert.equal(M.xk, 'mid'); assert.equal(M.x.z, 0.95); assert.equal(X.dxState().cnt.mid, 1);
});

test('🟢 실전: 회의가 섞은/다시 정리한 계획을 씀 · 회의 줄 · 실패하면 지금 실전 계획 (코드)', async () => {
  reset(); const off = await meet({ dainMix: 'off' }, { plan: { ...HK } });
  reset(); S.save('dainMixSt', { ph: 'live', at: Date.now() - 1000 });
  const lv = await meet({ dainMix: 'auto' }, { plan: { ...HK }, re: RE({ stop_pct: 1.8, target_pct: 4, size_mult: 0.6 }) });
  const hq = lv.llm.reqs.find(q => q.bill === 'INSPH' && !q.schema?.properties?.plans); assert.equal(hq.side, undefined, '실전 Haiku 계획은 곁 일 몫 아님'); assert.equal(hq.timeoutMs, D.DP.planTimeoutMs);
  const rq = lv.llm.reqs.find(q => q.schema?.properties?.plans); assert.equal(rq.side, undefined); assert.equal(rq.timeoutMs, 20e3);
  assert.ok(Math.abs(lv.r.plan.stop_price - 982) < 0.6, `${lv.r.plan.stop_price}`); assert.ok(Math.abs(lv.r.plan.target_price - 1040) < 0.6);
  assert.notEqual(lv.r.plan.stop_price, off.r.plan.stop_price); assert.equal(lv.r.zo.dp, 'h');
  assert.ok(lv.w.said.some(([a, t]) => a === 'INSP' && /📝 다인 에이: 코드·하이쿠 다름 → 다시 정리: BUY · 손절 −1\.8% · 목표 \+4% · 크기 ×0\.6/.test(t)), JSON.stringify(lv.w.said.filter(([a]) => a === 'INSP')));
  const L = H.dhLog(); assert.equal(L.length, 1); assert.equal(L[0].live, 'mix'); assert.equal(L[0].lb, 'code'); assert.equal(L[0].xk, 're');
  // 실패 → 코드 계획 그대로
  reset(); S.save('dainMixSt', { ph: 'live', at: Date.now() - 1000 });
  const fb = await meet({ dainMix: 'auto' }, { plan: { ...HK }, re: { plans: [] } });
  assert.equal(fb.r.plan.stop_price, off.r.plan.stop_price); assert.equal(fb.r.plan.target_price, off.r.plan.target_price);
  assert.ok(fb.w.said.some(([, t]) => /코드·하이쿠 같이 못 씀 \(이상한 답\) → 지금 계획 그대로/.test(t)));
  // 'shadow' 설정이면 실전 상태여도 안 씀
  reset(); S.save('dainMixSt', { ph: 'live', at: Date.now() - 1000 });
  const so = await meet({ dainMix: 'shadow' }, { plan: { ...HK }, re: RE() });
  assert.equal(so.r.plan.stop_price, off.r.plan.stop_price);
  // 비슷 → 중간값 줄
  reset(); S.save('dainMixSt', { ph: 'live', at: Date.now() - 1000 });
  const mm = await meet({ dainMix: 'auto' }, { plan: { ...HK, size: 0.9, stop: off.r.plan.stop_price, target: off.r.plan.target_price } });
  assert.equal(nRe(mm.llm), 0); assert.ok(mm.w.said.some(([, t]) => /코드·하이쿠 비슷 → 중간값/.test(t)));
});

// ── 채점 (같은 진입 · 같은 봉 · 미래 안 봄) ─────────────────────────────────
const M5 = 5 * 60e3, T0 = Date.parse('2026-12-22T01:00:00Z');
const bar = (i, o, h, l, c) => ({ t: T0 + i * M5, open: o, high: h, low: l, close: c });
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19).replace('T', ' ').replace(' ', 'T');
test('📈 채점 같음: 섞은 계획도 dhSim 같은 진입·같은 봉 · 창 뒤 봉은 안 봄 · dhScore 뒤 dxScore', async () => {
  reset();
  const cs = [bar(0, 1000, 1004, 996, 1002), bar(1, 1002, 1012, 1000, 1010), bar(2, 1010, 1026, 1008, 1020), bar(3, 1020, 1033, 1015, 1030), ...Array.from({ length: 10 }, (_, i) => bar(4 + i, 1030, 1032, 1025, 1028)), bar(20, 1030, 2000, 1029, 1900)];
  const c = { d: 'BUY', s: 980, t: 1020, z: 1 }, h = { d: 'BUY', s: 975, t: 1040, z: 0.5 }, x = { d: 'BUY', s: 978, t: 1030, z: 0.75 };
  const row = { id: 'r1', at: T0, m: 'KRW-AAA', mno: 3, px: 1000, live: 'code', c, h, x, xk: 'mid' };
  const win = { end: T0 + 60 * 60e3, real: 0 };
  const sc = H.dhScoreRow(row, cs, win); row.sc = sc;
  const xr = X.dxScoreRow(row, cs, win);
  assert.equal(xr, H.dhSim(x, 1000, H.dhBars(cs, T0, win.end))); assert.equal(xr, +(((1030 / 1000 - 1) * 100 - H.RT) * 0.75).toFixed(3));
  assert.equal(X.dxScoreRow({ ...row, x: { ...c } }, cs, win), sc.cr, '같은 계획 = 같은 점수');
  assert.equal(X.dxScoreRow({ ...row, sc: { ...sc, cr: sc.cr + 1 } }, cs, win), null, '봉이 다르면 (점수가 안 맞으면) 안 적음');
  // 저장·채점 흐름: dhScore 가 쌍을 채점한 뒤 dxScore 가 같은 창으로 xr
  S.save(H.DH.log, [{ ...row, sc: undefined }]);
  const api = { candles: async () => cs.map(k => ({ candle_date_time_kst: kst(k.t), opening_price: k.open, high_price: k.high, low_price: k.low, trade_price: k.close })) };
  const now = T0 + 3 * 3600e3;
  assert.equal(await H.dhScore(api, [], now, []), 1); assert.equal(await X.dxScore(api, [], now, []), 1);
  const L = H.dhLog()[0]; assert.equal(L.sc.cr, sc.cr); assert.equal(L.sc.hr, sc.hr); assert.equal(L.sc.xr, xr);
  assert.equal(await X.dxScore(api, [], now, []), 0, '다시 안 셈');
  assert.match(read('app/js/journal.js'), /await dhScore\([^\n]*\n\s*try \{ await dxScore\(/);
});

// ── 증명 · 심판 · 되돌림 ──────────────────────────────────────────────────
const H1 = 3600e3;
const rows = (vals, o = {}) => vals.map(([x, b], i) => ({ id: `${i}`, at: (o.t0 ?? T0) + i * H1, m: `KRW-C${i % 9}`, px: 1000, live: o.live || 'code', ...(o.lb ? { lb: o.lb } : {}), c: { d: 'BUY' }, h: { d: 'BUY' }, x: { d: 'BUY' }, xk: i % 2 ? 're' : 'mid', sc: { cr: b, hr: b - 0.1, xr: x, real: o.real ?? 0, n: 12 } }));
const good = () => Array.from({ length: 24 }, (_, i) => (i % 4 === 3 ? [0.1, 0.3] : [0.5 + (i % 3) * 0.1, 0.1]));
test('🏁 증명: 20쌍↑ · 평균 더 높음 · 다른 쌍 55%↑ · t > 1 · 앞뒤 절반 + → 심판 → 실전 (지금 실전 계획과 비교)', () => {
  reset(); const cfg = { dainHk: 'shadow', dainMix: 'auto' };
  S.save(H.DH.log, rows(good().slice(0, 19)));
  assert.equal(X.dxTick(cfg, T0 + 30 * H1), null, '19쌍은 아직');
  S.save(H.DH.log, rows(good()));
  const g = X.dxStats(H.dhLog(), { base: 'cr' }); assert.equal(g.n, 24); assert.ok(g.x > g.b && g.winPct >= 55 && g.t > 1 && g.h1 > 0 && g.h2 > 0, JSON.stringify(g)); assert.equal(X.dxPass(g), true);
  assert.equal(X.dxTick({ ...cfg, dainMix: 'shadow' }, T0 + 30 * H1), null, "'shadow' 는 실전 안 감");
  const s = X.dxTick(cfg, T0 + 30 * H1); assert.equal(s.ph, 'live'); assert.match(s.say, /🤝 다인 코드\+하이쿠 같이 쓰기 실전 \(24쌍/);
  assert.equal(X.dxLive(cfg, T0 + 31 * H1), true); assert.equal(X.dxState().b, 'cr');
  // 지금 실전이 Haiku 면 Haiku 와 비교
  reset(); S.save(H.DH.log, rows(good())); S.save('dainHkSt', { ph: 'promoted', at: T0 });
  assert.equal(X.dxBase(cfg, T0), 'hr'); assert.equal(X.dxTick(cfg, T0 + 30 * H1).ph, 'live'); assert.equal(X.dxState().b, 'hr');
  // 결과가 다른 쌍에서 55% 못 이기면 안 감
  reset(); const lose = Array.from({ length: 24 }, (_, i) => (i % 2 ? [3, 0] : [-0.2, 0])); S.save(H.DH.log, rows(lose));
  const gl = X.dxStats(H.dhLog()); assert.ok(gl.x > gl.b && gl.winPct === 50); assert.equal(X.dxTick(cfg, T0 + 30 * H1), null);
  // 뒤 절반이 − 면 안 감
  reset(); const late = [...Array.from({ length: 12 }, () => [1, 0]), ...Array.from({ length: 12 }, (_, i) => (i % 3 ? [0.1, 0.2] : [0.2, 0.1]))]; S.save(H.DH.log, rows(late));
  assert.ok(X.dxStats(H.dhLog()).h2 < 0); assert.equal(X.dxTick(cfg, T0 + 30 * H1), null);
});
test('🧮 심판이 보류하면 그림자 그대로 (동시 시험 장치가 많아 t 기준↑)', () => {
  reset(); const cfg = { dainHk: 'shadow', dainMix: 'auto' };
  const weak = Array.from({ length: 22 }, (_, i) => (i % 3 === 2 ? [-0.3, 0] : [0.5, 0.1]));
  S.save(H.DH.log, rows(weak)); const g = X.dxStats(H.dhLog()); assert.equal(X.dxPass(g), true, JSON.stringify(g)); assert.ok(g.t < 3);
  RF.rfArm(() => ({ refGate: 'on' })); RF.setRefK(40);
  assert.equal(X.dxTick(cfg, T0 + 40 * H1), null, '심판 보류'); assert.notEqual(X.dxState().ph, 'live');
  RF.setRefK(null); RF.rfArm(null);
  assert.match(read('app/js/dainmix.js'), /refOk\('dainMix'/);
});
test('↩ 되돌림: 실전 최근 15번 실제 거래 합 < 예전 실전 계획 그림자 합 → 3일 쉼 → 그 뒤 쌍만', () => {
  reset(); const cfg = { dainHk: 'shadow', dainMix: 'auto' }, at = T0;
  S.save('dainMixSt', { ph: 'live', at, b: 'cr' });
  const bad = Array.from({ length: 15 }, () => [-0.3, 0.1]);
  S.save(H.DH.log, rows(bad.slice(0, 14), { live: 'mix', lb: 'code', real: 1, t0: at + H1 }));
  assert.equal(X.dxTick(cfg, at + 20 * H1), null, '14번은 아직');
  S.save(H.DH.log, [...rows(bad, { live: 'mix', lb: 'code', real: 1, t0: at + H1 }), ...rows([[-5, 5]], { live: 'mix', lb: 'code', real: 0, t0: at + H1 })]);
  const rv = X.dxRevert(H.dhLog(), at); assert.equal(rv.n, 15, '안 산 줄은 안 셈'); assert.equal(rv.off, true);
  const now = at + 20 * H1, s = X.dxTick(cfg, now); assert.equal(s.ph, 'rest'); assert.match(s.say, /↩ 다인 코드\+하이쿠 최근 15번 합 −?-?4\.5%|↩ 다인 코드\+하이쿠 최근 15번/);
  assert.equal(X.dxLive(cfg, now + H1), false); assert.equal(X.dxPhase(X.dxState(), now + H1), 'rest');
  assert.equal(X.dxTick(cfg, now + 2 * 86400e3), null, '쉬는 중');
  const after = now + 3 * 86400e3 + 1; assert.equal(X.dxTick(cfg, after), null); assert.equal(X.dxState().ph, 'shadow'); assert.equal(X.dxState().from, now + 3 * 86400e3);
  assert.equal(X.dxStats(H.dhLog(), { from: X.dxState().from }).n, 0, '그 뒤 쌍만 다시');
  // 실전 Haiku 였던 줄은 Haiku 그림자와 비교
  reset(); S.save('dainMixSt', { ph: 'live', at });
  S.save(H.DH.log, rows(Array.from({ length: 15 }, () => [0.2, 0.25]), { live: 'mix', lb: 'hk', real: 1, t0: at + H1 })); // hr = b − 0.1 = 0.15 < 0.2
  assert.equal(X.dxRevert(H.dhLog(), at).off, false);
});

// ── 화면 · 설정 · 서버 ─────────────────────────────────────────────────────
test('📋 화면: 다인 줄 · 장치 현황판 · 증명판 · 서버 조각 → 폰 · 회의 줄', () => {
  reset(); S.save(H.DH.log, rows(good().slice(0, 7))); S.save('dainMixSt', { c: { d: H.dhDay(Date.now()), k: 12.4 } });
  const cfg = { ...S.DEFAULT_SETTINGS };
  const l = X.dxLine(cfg); assert.match(l, /^🤝 코드\+하이쿠 같이: 그림자 7\/20 · 평균 \+[\d.]+% vs 지금 \+[\d.]+% · 이긴 \d+% · 비슷 4 \/ 다시 정리 3 · 오늘 ₩12$/);
  assert.match(X.dxLine({ ...cfg, dainMix: 'off' }), /⚙ 끔/); assert.match(X.dxLine({ ...cfg, dainHk: 'off' }), /다인 Haiku 계획이 꺼져/);
  const sv = X.dxSlim(cfg); assert.deepEqual(X.dxIn(JSON.parse(JSON.stringify(sv))), X.dxIn(sv)); assert.ok(JSON.stringify(sv).length < 200);
  assert.equal(X.dxIn({ p: 'x' }), null); assert.equal(X.dxIn(null), null);
  mem.clear(); assert.equal(X.dxLine(cfg, Date.now(), sv), l, '폰은 서버 값으로 같은 줄');
  assert.match(X.dxHtml(cfg, Date.now(), sv), /<p class="note dainmix">/);
  assert.match(read('app/js/srvhost.js'), /dx: \(\(\) => \{ try \{ return dxSlim\(cfg, now\)/); assert.match(read('app/js/viewer.js'), /st\.dx = dxIn\(M\.dx\)/);
  assert.match(read('app/js/main.js'), /dxHtml\(engine\.cfg, Date\.now\(\), S\.srvView\(\) \? engine\.st\.dx : null\)/);
  assert.match(read('app/js/proofboard.js'), /plRegister\(\{ id: 'dainMix'/); assert.match(read('app/js/levers.js'), /key: 'dainMix'/);
  assert.match(read('app/js/agents.js'), /io\.say\('INSP', dxSay\(r, pick\.name\)\)/);
});
test('⚙ 설정 4곳 · 한 번 옮기기 · 백업 · 📋 기록 칸 · sw · README', () => {
  const ui = read('app/js/settingsui.js').match(/dainMix: \['proof', '([^']+)', '([^']+)'\]/); assert.ok(ui); assert.ok([...ui[1]].length <= 24 && [...ui[2]].length <= 40, ui[0]);
  assert.match(read('app/index.html'), /<select name="dainMix"><option value="auto">[^<]+<\/option><option value="shadow">[^<]+<\/option><option value="off">[^<]+<\/option><\/select>/);
  const m = read('app/js/main.js'); assert.match(m, /f\.elements\.dainMix\.value = \['shadow', 'off'\]\.includes\(c\.dainMix\) \? c\.dainMix : 'auto'/); assert.match(m, /c\.dainMix = \['shadow', 'off'\]\.includes\(f\.elements\.dainMix\.value\)/);
  const ls = { m: new Map(), getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }, setItem(k, v) { this.m.set(k, String(v)); } };
  ls.setItem('pt.settings', JSON.stringify({ style: 'scalp' })); assert.equal(S.dmMigrate(ls), true); assert.equal(JSON.parse(ls.getItem('pt.settings')).dainMix, 'auto');
  assert.equal(S.dmMigrate(ls), false, '한 번만');
  ls.setItem('pt.settings', JSON.stringify({ dainMix: 'off' })); S.dmMigrate(ls); assert.equal(JSON.parse(ls.getItem('pt.settings')).dainMix, 'off', '직접 고른 값은 그대로');
  assert.match(read('app/js/backup.js'), /if \(!\(o\.dmV1 >= 1\)\) dmFixS\(o\)/);
  assert.ok(B.LEVER_KEYS.includes('dainMixSt'));
  assert.match(read('app/sw.js'), /'js\/dainmix\.js'/);
  assert.ok(read('app/README.md').includes('\n## v228.102 📝 다인 코드+하이쿠 같이 쓰기')); // 🏛 v228.103 합침: 더 새 버전 칸이 위에 올 수 있음
});

// ── 검사 고침: 돈 길 ───────────────────────────────────────────────────────
test('🛡 다시 정리: 두 계획 중 하나의 결정만 (둘 다 안 산다는데 BUY 안 만듦) · 관망 0 숫자 허용', () => {
  const it = { m: 'KRW-A', px: 1000, c: { d: 'HOLD', s: 980, t: 1040, z: 1 }, h: { d: 'WAIT', e: 990, s: 970, t: 1030, z: 1 } };
  assert.deepEqual(X.dxParse({ plans: [{ m: 'KRW-A', decision: 'BUY', stop_pct: 2, target_pct: 4, size_mult: 1, why: 'x' }] }, [it]), {}, 'BUY 새로 만들지 않음');
  const wb = { ...it, c: { d: 'BUY', s: 980, t: 1040, z: 1 }, h: { d: 'HOLD', s: 980, t: 1040, z: 1 } };
  assert.deepEqual(X.dxParse({ plans: [{ m: 'KRW-A', decision: 'WAIT', stop_pct: 2, target_pct: 4, size_mult: 1, why: 'x' }] }, [wb]), {}, '아무도 안 낸 WAIT');
  const h = X.dxParse({ plans: [{ m: 'KRW-A', decision: 'HOLD', stop_pct: 0, target_pct: 0, size_mult: 0, why: '관망' }] }, [wb]);
  assert.equal(h['KRW-A'].decision, 'HOLD'); assert.equal(h['KRW-A'].sp, 2); assert.equal(h['KRW-A'].tp, 4);
});
test('🛡 실전: 섞은 관망은 관망 그대로 (근거 칸 빈 관망을 매수로 바꾸지 않음)', async () => {
  reset(); S.save('dainMixSt', { ph: 'live', at: Date.now() - 1000 });
  const lv = await meet({ dainMix: 'auto', aceMore: 'off' }, { plan: { ...HK, decision: 'HOLD' }, re: RE({ decision: 'HOLD', why: '관망' }) }); // 📝 ⚙ 다인·승우 더 사기 끔 = 예전 그대로
  assert.equal(H.dhLog()[0].xk, 're'); assert.equal(H.dhLog()[0].x.d, 'HOLD');
  assert.notEqual(lv.r.decision, 'BUY', JSON.stringify({ d: lv.r.decision, r: lv.r.reason }));
  assert.ok(!lv.w.said.some(([a, t]) => a === 'INSP' && /낮은 확신의 매수로/.test(t)), '⚖ 강제 매수 줄 없음');
  // 📝 1번 (기본 실전): 확신 낮은 섞은 관망은 강제로 사지 않고 리스크 위원회 → 승우에게 (승우가 사면 ×0.3 · 꼬리표 ad '1')
  reset(); S.save('dainMixSt', { ph: 'live', at: Date.now() - 1000 });
  const ad = await meet({ dainMix: 'auto' }, { plan: { ...HK, decision: 'HOLD' }, re: RE({ decision: 'HOLD', why: '관망' }) });
  assert.ok(!ad.w.said.some(([a, t]) => a === 'INSP' && /낮은 확신의 매수로/.test(t)), '⚖ 강제 매수 줄 없음');
  assert.ok(ad.w.said.some(([a, t]) => a === 'ACE' && /다인 확신 낮음 → 승우/.test(t)), JSON.stringify(ad.w.said.slice(-6)));
  assert.equal(ad.r.reason, 'ace', '승우가 정함');
  if (ad.r.decision === 'BUY') { assert.equal(ad.r.ad, '1'); assert.equal(ad.r.adK, 0.3); assert.equal(ad.r.ai.ad, '1'); }
});
test('🛡 정리 길 안에서 터져도 회의는 안 멈춤 (err 로 풀림)', async () => {
  reset();
  const cfg = { ...S.DEFAULT_SETTINGS, dainMix: 'auto', aiDailyBudgetKRW: 1000 }, day = { get aiKRW() { throw new Error('장부 터짐'); } };
  const it = { m: 'KRW-AAA', name: 'a', mno: 9, px: 1000, rt: 0.2, c: { d: 'BUY', s: 980, t: 1040, z: 1 }, h: { d: 'BUY', s: 960, t: 1080, z: 0.4 } };
  const r = await Promise.race([X.dxDecide(it, { llm: { ask: async () => ({}) }, cfg, day, keyOk: true, live: true, clampJ: () => null }), new Promise(res => setTimeout(() => res('hang'), 1000))]);
  assert.notEqual(r, 'hang'); assert.equal(r.k, 'err'); assert.match(r.why, /장부 터짐/);
});
