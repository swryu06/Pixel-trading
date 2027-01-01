// 🔧 v228.89 검토 고침: 🧱 실전이 위원회 길(기본)에서도 바뀜 · 회의 끝 뒤 첫 봉 시가로 채점 · 그림자·lv 줄 따로 보관 · 더 센 줄로 바꿈 · 10분마다 24개 채점 · 지금 가격으로 저항 · 기준 아래 꼬리표 · 서버 값 기다림 · 사무실 한 줄
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const A = await import('../../app/js/agents.js');
const H = await import('../../app/js/holdbook.js');
const R = await import('../../app/js/rsoft.js');
const CF = await import('../../app/js/chartfeat.js');
const read = f => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const DAY = 86400e3, MIN = 60e3;
const T0 = Date.parse('2026-12-20T03:00:00Z');
const cfg = (o = {}) => ({ ...S.DEFAULT_SETTINGS, feePct: 0.04, slippagePct: 0.05, mode: 'dry', ...o });
const reset = () => { mem.clear(); R.rsMemoReset(); H.hbSlimReset(); H.hbSayDrain(); };

// ── 회의 (가짜 AI · hkfix 와 같은 판) ──
const pick = (m, name, price, o = {}) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null,
  sf: { price, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 64, paceX: 1.3, depthRatio: 1.2, askCov: 2 }, ...o });
const none = { metric: 'none', op: '>=', thr: 0 };
const HV = v => ({ verdict: v, reasons: `${v} 이유 (근거 T1)`, risk_codes: [], stop: 0, target: 0, size: 0 });
const DAIN = { decision: 'BUY', confidence: 74, entry: 1000, stop: 980, target: 1045, size: 0.8, risk_codes: [], risk_evidence: '', thesis: '돌파', invalidation: '980 아래', key_evidence: ['T1'], summary: '다인 계획' };
function fakeLLM(script, picks) {
  const calls = [], reqs = [];
  return {
    calls, reqs,
    async ask(q) {
      const { who } = q; calls.push(who); reqs.push(q);
      const items = picks.map((p, i) => ({ market: p.market, score: [2, 1.75][i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
      let j;
      if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
      else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
      else if (who === 'BULL') j = { conclusion: '사자', text: '숫자 근거', claims: [{ metric: 'r15', op: '>=', thr: 1, and: none }] };
      else if (who === 'BEAR') j = { conclusion: '사지 말자', text: '숫자 근거', claims: [{ metric: 'buy', op: '<=', thr: 50, and: none }] };
      else if (script[who]?.length) j = script[who].shift();
      else throw new Error('부르면 안 되는 직원: ' + who);
      return { json: j, text: JSON.stringify(j) };
    },
  };
}
const ctx = (picks, c = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, aceSign: 'haiku', aceMore: 'off' /* 👔 v228.111 승우 매수 늘리기 끔 = 예전 시험 */, stfPlan: 'off', codeCrew: true, riskTeam: true, style: 'swing', relayUrl: '', strongFast: false, maxReview: 1, aiDailyBudgetKRW: 0, dainAi: true, ...c },
  snap: { picks, market: {} }, day: { trades: 0, realized: 0, aiKRW: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, zenOff: true,
});
const io = () => { const said = []; return { said, say: (a, t) => said.push([a, t]), busy() {}, note() {}, recall: () => [] }; };
const WEAK = { cf: { rk: 1, mtf: 3, d: [1, 1, 1], r: 2, s: 1, rp: 3, rn: 1, ru: [[1030, 1]] } }; // 위 저항 +3% · 한 번 닿음 → 약함
const REJ = codes => ({ verdict: 'reject', confidence: 40, size: 0, stop: 0, target: 0, reason: '저항 1030원 (근거 D2) 3% 위', premortem: '980 깨지면', risk_codes: codes, risk_evidence: '위 저항 1030원 · 3% (근거 D2)', summary: '근거 D2 · 기각' });
const meetHk = async (codes, c = {}, o = WEAK) => {
  mem.clear(); R.rsMemoReset();
  const P = [pick('KRW-AAA', '에이', 1000, o)];
  const llm = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve')], CONS: [HV('approve')], NEUT: [HV('approve')], ACE: [REJ(codes)] }, P), w = io();
  const r = await A.runResearch(llm, ctx(P, c), w);
  return { r, w, llm };
};

test('🧱 위원회 길 (도현 빼기 + Haiku 위원회 · 기본): 실전이면 약한 저항만 남은 승우 기각 → ⚖ ×0.5 매수 (확신 = 기준) · 그림자·끔이면 기각 그대로', async () => {
  const on = await meetHk(['resistance'], { resistSoft: 'on' });
  assert.ok(on.llm.calls.includes('ACE'));
  assert.equal(on.r.decision, 'BUY', JSON.stringify(on.r.ace));
  assert.equal(on.r.ace.rsc, 1); assert.equal(on.r.ace.av, 1); assert.equal(on.r.ace.avX, 0.5); assert.equal(on.r.ace.forced, 'reject');
  assert.ok(on.w.said.some(([a, t]) => a === 'ACE' && /🧱 저항 있음\(약함\).*기각 이유에서 '바로 위 저항'은 뺍니다.*×0\.5 매수/.test(t)));
  const sh = await meetHk(['resistance'], {});
  assert.equal(sh.r.decision, 'HOLD', '그림자(기본 auto · 증명 전): 기각 그대로'); assert.equal(sh.r.ace.rsc, undefined);
  const off = await meetHk(['resistance'], { resistSoft: 'off' });
  assert.equal(off.r.decision, 'HOLD');
  const mix = await meetHk(['resistance', 'sell_pressure'], { resistSoft: 'on' });
  assert.equal(mix.r.decision, 'HOLD', '다른 위험이 남으면 기각 그대로'); assert.deepEqual(mix.r.ace.risk_codes, ['sell_pressure']); assert.equal(mix.r.ace.rsc, 1);
  const hard = await meetHk(['resistance'], { resistSoft: 'on' }, { cf: { ...WEAK.cf, ru: [[1001, 3]] } });
  assert.equal(hard.r.decision, 'HOLD', '가깝고 단단한 저항 → 실전도 막음');
  const nov = await meetHk(['resistance'], { resistSoft: 'on', aceVeto: 'off' });
  assert.equal(nov.r.decision, 'HOLD', '거절권만이 꺼져 있으면 안 뺌 (빼도 못 삼)'); assert.equal(nov.r.ace.rsc, undefined);
  // 관망 성적표: 실전이 저항을 뺐는데 다른 위험으로 관망 → 꼬리표에 저항 남김
  assert.deepEqual(H.hbWhy({ decision: 'HOLD', reason: 'ace', ace: mix.r.ace }).c, ['resistance', 'sell_pressure']);
});

test('🧱 위원회 없는 길: 남은 위험이 없으면 승우 자기 확신으로 🎚 기준을 봄 (55 상한 없음)', async () => {
  const run = async conf => {
    mem.clear(); R.rsMemoReset();
    const P = [pick('KRW-AAA', '에이', 1000, WEAK)];
    const ace = { decision: 'HOLD', confidence: conf, size_multiplier: 1, premortem: 'p', risk_codes: ['resistance'], risk_evidence: '위 저항 1030원 3% (근거 D2)', summary: '근거 D2 · 관망' };
    const llm = fakeLLM({ INSP: [{ ...DAIN }], AGGR: [HV('approve')], CONS: [HV('approve')], NEUT: [HV('approve')], ACE: [ace] }, P);
    return A.runResearch(llm, ctx(P, { resistSoft: 'on', riskHaiku: false }), io());
  };
  const hi = await run(72);
  assert.equal(hi.ace.rsGo, 1); assert.equal(hi.decision, 'BUY', JSON.stringify(hi.ace)); assert.equal(hi.ace.confidence, 72, '55 로 깎지 않음');
  const lo = await run(50);
  assert.equal(lo.decision, 'HOLD', '자기 확신이 기준 아래면 🎚 관망'); assert.ok(lo.ace.bar);
});

// ── 🔭 채점 가격 ─────────────────────────────────────────────────────
const bars = (path, t0, o0) => path.map((c, i) => ({ t: t0 + i * 5 * MIN, open: i ? path[i - 1] : o0, high: Math.max(c, i ? path[i - 1] : o0) + 0.5, low: Math.min(c, i ? path[i - 1] : o0) - 0.5, close: c }));
test('🔭 채점 진입 = 회의 끝 뒤 첫 5분봉 시가 + 호가 차이 절반 (회의 앞 값 px 아님) · 30분은 시각으로 자름', () => {
  const row = { at: T0, px: 1000, hs: 0.1, rt: 0.2 };
  const w = bars(Array(12).fill(1020), T0 + 2 * MIN, 1015);
  const g = H.hbOutcome(row, w);
  assert.equal(g[1], +((1020 / (1015 * 1.001) - 1) * 100 - 0.2).toFixed(3), '1000 이 아니라 1015 × 1.001');
  // 빈 봉: 30분 창은 시각 기준 (봉 6개가 아니라 30분 안 봉)
  const gap = [...bars([1010, 1010], T0, 1000), ...bars([1050, 1050, 1050, 1050, 1050, 1050], T0 + 35 * MIN, 1010)];
  const g2 = H.hbOutcome({ at: T0, px: 1000, rt: 0 }, gap);
  assert.equal(g2[0], 1, '30분 = 앞 두 봉만 (1010 / 1000)');
  // 기록: hs 저장
  reset();
  const res = { market: 'KRW-AAA', decision: 'HOLD', reason: 'ace', need: 1, ace: { decision: 'HOLD', risk_codes: ['sell_pressure'] }, board: [{ market: 'KRW-AAA', price: 1000, total: 1.4, plan: { sp: 0.8, tp: 1.2 } }] };
  H.hbMeet(res, { picks: [{ market: 'KRW-AAA', ticker: { price: 1000 }, book: { spreadPct: 0.2 } }] }, cfg(), T0);
  assert.equal(H.hbRows()[0].hs, 0.1);
});

// ── 🔭 중복: 더 센 줄로 바꿈 ───────────────────────────────────────────
const brow = m => ({ market: m, price: 1000, total: 1.4, plan: { sp: 0.8, tp: 1.2 } });
const snap = { picks: [{ market: 'KRW-AAA', ticker: { price: 1000 }, book: { spreadPct: 0.2 }, sim: { targetPct: 1.2 }, cf: { rk: 1, rp: 3, rn: 1 }, tape: { askCov: 2 } }] };
test('🔭 중복: 회의 못 감 → 10분 뒤 승우 관망(저항 · 그림자)이면 바꿈 · 관망 → 매수면 바꿈 · 매수끼리는 lv 만 합침 · 약한 줄은 안 바꿈', () => {
  reset();
  assert.equal(H.hbMeet({ market: 'KRW-ZZZ', decision: 'HOLD', reason: 'ace', board: [brow('KRW-AAA')] }, snap, cfg(), T0), 1);
  assert.equal(H.hbRows()[0].k, 'more');
  const hold = { market: 'KRW-AAA', decision: 'HOLD', reason: 'ace', ace: { decision: 'HOLD', risk_codes: ['resistance'] }, board: [brow('KRW-AAA')] };
  assert.equal(H.hbMeet(hold, snap, cfg(), T0 + 10 * MIN), 1, '더 센 줄');
  let rows = H.hbRows(); assert.equal(rows.length, 1); assert.equal(rows[0].k, 'ace'); assert.equal(rows[0].s, 1); assert.equal(rows[0].at, T0 + 10 * MIN);
  assert.equal(H.hbMeet({ market: 'KRW-ZZZ', decision: 'HOLD', reason: 'ace', board: [brow('KRW-AAA')] }, snap, cfg(), T0 + 15 * MIN), 0, '약한 줄은 안 바꿈');
  const buy = { market: 'KRW-AAA', decision: 'BUY', reason: 'ace', ace: { decision: 'BUY', risk_codes: [] }, board: [brow('KRW-AAA')] };
  assert.equal(H.hbMeet(buy, snap, cfg(), T0 + 20 * MIN), 1, '매수 줄은 안 버림');
  rows = H.hbRows(); assert.equal(rows.length, 1); assert.equal(rows[0].k, 'buy');
  const buy2 = { ...buy, ace: { decision: 'BUY', risk_codes: [], rsc: 1 } };
  assert.equal(H.hbMeet(buy2, snap, cfg({ resistSoft: 'on' }), T0 + 25 * MIN), 1, 'lv 합침');
  rows = H.hbRows(); assert.equal(rows.length, 1); assert.equal(rows[0].lv, 1); assert.equal(rows[0].at, T0 + 20 * MIN, '첫 매수 줄 그대로');
});

// ── 🔭 보관: 하루 줄 수 · 그림자·lv 따로 ─────────────────────────────────
test('🔭 보관: 하루 300줄씩 7일이어도 그림자 s · 실전 lv 줄은 따로 남음 (증명 3일·되돌림 20건이 닿을 수 있게)', () => {
  const now = T0 + 7 * DAY - MIN, rows = [];
  for (let d = 0; d < 7; d++) for (let i = 0; i < 300; i++) rows.push({ m: 'KRW-X' + (i % 12), at: T0 + d * DAY + i * 4 * MIN, px: 1, rt: 0.2, k: i % 3 ? 'ace' : 'more', c: ['nocode'], ...(i % 10 === 0 ? { s: 1, c: ['resistance'] } : {}) });
  for (let i = 0; i < 25; i++) rows.push({ m: 'KRW-L' + i, at: now - 20 * DAY + i * 12 * 3600e3, px: 1, rt: 0.2, k: 'buy', c: [], lv: 1, b: 1, x: -0.3 });
  const kept = H.hbPrune(rows, now);
  const sN = rows.filter(r => r.s && now - r.at <= 7 * DAY).length;
  assert.equal(kept.filter(r => r.s).length, Math.min(sN, H.HB.sCap), '그림자 줄은 일반 줄 한도에 안 밀림');
  assert.equal(kept.filter(r => r.lv).length, 25, 'lv 30일');
  const byD = {}; for (const r of kept.filter(x => !x.s && !x.lv)) byD[R.kstDay(r.at)] = (byD[R.kstDay(r.at)] || 0) + 1;
  assert.ok(Object.values(byD).every(n => n <= H.HB.dayCap)); assert.ok(Object.keys(byD).length >= 7, '7일 모두 남음');
  assert.ok(kept.filter(r => !r.s && !r.lv && r.k === 'more').length < kept.filter(r => !r.s && !r.lv && r.k === 'ace').length, '회의 못 감 줄부터 버림');
  assert.ok(JSON.stringify({ v: 1, rows: kept }).length < 200e3);
  // 증명이 3일 넘게 닿음
  const P = R.rsProof(kept.filter(r => r.s).map(r => ({ ...r, g: [0.3, 0.3 + (r.at % 3) * 0.1, 0.5] })));
  assert.ok(P.days >= 3 && P.n >= 30, JSON.stringify(P));
});

// ── 🔭 채점 속도 · 사무실 한 줄 ─────────────────────────────────────────
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const apiOf = () => ({ calls: 0, async candles(m) { this.calls++; return [...Array(30)].map((_, i) => ({ candle_date_time_kst: kst(T0 + i * 5 * MIN), opening_price: 1000, high_price: 1001, low_price: 999, trade_price: 1000 })).reverse(); } });
test('🔭 채점: 한 번에 코인 24개 · 밀린 줄은 다음 번 · 10분마다 엔진 v175Tick (예측 채점에선 안 부름)', async () => {
  reset();
  const rows = [...Array(30)].map((_, i) => ({ m: 'KRW-C' + i, at: T0, px: 1000, rt: 0.2, k: 'ace', c: ['nocode'] }));
  S.save(H.HB.key, { v: 1, rows });
  const api = apiOf();
  await H.hbGrade(api, cfg(), T0 + 70 * MIN, { trades: [], positions: [] });
  assert.equal(api.calls, 24); assert.equal(H.hbRows().filter(r => r.g).length, 24);
  await H.hbGrade(api, cfg(), T0 + 80 * MIN, { trades: [], positions: [] });
  assert.equal(H.hbRows().filter(r => r.g).length, 30, '다음 번에 나머지');
  // hbTick: 10분 간격 · 엔진 api
  const said = [], eng = { api: apiOf(), cfg: cfg(), ui: { say: (w, t) => said.push([w, t]) } };
  assert.ok(H.hbTick(eng, T0 + 90 * MIN)); assert.equal(H.hbTick(eng, T0 + 95 * MIN), null, '10분 안 다시 안 함');
  assert.equal(H.hbTick({ cfg: cfg() }, T0), null, 'api 없으면 안 함');
  assert.match(read('app/js/v175.js'), /hbTick\(this, now\)/);
  assert.doesNotMatch(read('app/js/journal.js'), /hbGrade/);
});
test('🧱 실전·되돌림 한 줄이 사무실로 (o.say · 없으면 모아 뒀다 꺼냄) · 바뀌면 요약 기억도 지움', async () => {
  reset();
  R.rsStep(cfg(), [], null, T0 - DAY);
  const good = [...Array(30)].map((_, i) => ({ m: 'KRW-S' + (i % 20), at: T0 + (i % 3) * DAY + i * 20 * MIN, px: 1000, rt: 0.18, k: 'ace', c: ['resistance'], s: 1, g: [0.3, 0.3 + (i % 3) * 0.1, 0.5] }));
  S.save(H.HB.key, { v: 1, rows: good });
  const now = T0 + 4 * DAY;
  assert.equal(H.hbSlim(cfg(), now, { force: true }).p.ph, 'shadow');
  const said = [], eng = { api: apiOf(), cfg: cfg(), ui: { say: (w, t) => said.push([w, t]) } };
  await H.hbTick(eng, now);
  assert.equal(said.length, 1); assert.match(said[0][1], /🧱 저항 완화 증명.*→ 실전/);
  assert.equal(H.hbSlim(cfg(), now + 1000).p.ph, 'live', '15초 기억을 안 기다림');
  // say 없이 부르면 모아 둠
  reset(); R.rsStep(cfg(), [], null, T0 - DAY); S.save(H.HB.key, { v: 1, rows: good });
  await H.hbGrade(apiOf(), cfg(), now, { trades: [], positions: [] });
  assert.equal(H.hbSayDrain().length, 1); assert.equal(H.hbSayDrain().length, 0);
});

// ── 🧱 저항은 지금 가격으로 ─────────────────────────────────────────────
test('🧱 저항 거리 = 지금 가격 기준 (닫힌 1시간 봉 종가 아님) · 이미 넘은 줄은 저항 아님', () => {
  const c = cfg(), p = (price, ru) => ({ market: 'KRW-A', ticker: { price }, sim: { targetPct: 1.2 }, cf: { rk: 1, rp: 3, rn: 1, ru }, tape: { askCov: 2 } });
  const J1 = R.rsJudge(p(1000, [[990, 4], [1005, 3], [1100, 1]]), c);
  assert.equal(J1.rp, 0.5); assert.equal(J1.rn, 3); assert.equal(J1.block, true, '예전 rp 3% 가 아니라 지금 0.5%');
  const J2 = R.rsJudge(p(1006, [[990, 4], [1005, 3], [1100, 1]]), c);
  assert.equal(J2.rn, 1); assert.equal(J2.weak, true, '1005 줄은 이미 넘음 → 다음 줄 +9.3%');
  assert.equal(R.rsJudge(p(1200, [[1005, 3]]), c).rp, null, '위 줄 없음');
  assert.equal(R.rsJudge({ ...p(1000), cf: { rk: 1, rp: 0.5, rn: 3 } }, c).block, true, 'ru 없는 예전 후보 → 예전 rp');
  // srOf: ru 는 줄 값 · 꼭지 수 (가까운 것부터 · 종가 − 2 ATR 위)
  const bar = (h, l, cl) => ({ high: h, low: l, close: cl ?? (h + l) / 2 });
  const cs = [];
  for (let k = 0; k < 3; k++) cs.push(bar(10, 9), bar(10.5, 9.5), bar(11, 10), bar(12, 11), bar(11, 10), bar(10.5, 9.5), bar(10, 9));
  cs.push(bar(10.3, 9.8, 10), bar(10.4, 9.9, 10.2), bar(10.5, 10, 10.3), bar(10.6, 10.1, 10.4));
  const s = CF.srOf(cs);
  assert.ok(Array.isArray(s.ru) && s.ru.length >= 1 && s.ru.filter(x => x[0] > 10.4).length <= 5);
  assert.ok(s.ru.some(([v, n]) => Math.abs(v - 12) < 0.01 && n >= 3), JSON.stringify(s.ru));
  assert.ok(s.ru.every((x, i) => !i || x[0] >= s.ru[i - 1][0]));
});

// ── 🔭 꼬리표 · 서버 보기 ──────────────────────────────────────────────
test('🔭 꼬리표: 승우 매수 의견이 🎚 기준 아래라 관망 → 기준 아래 (이유 없음 아님)', () => {
  assert.deepEqual(H.hbWhy({ decision: 'HOLD', reason: 'ace', bh: 1, ace: { decision: 'HOLD', risk_codes: [], bar: { from: 'BUY', need: 65, min: 60 } } }).c, ['below_bar']);
  assert.deepEqual(H.hbWhy({ decision: 'HOLD', reason: 'ace', ace: { decision: 'HOLD', risk_codes: [] } }).c, ['nocode']);
});
test('🔭 서버 보기: 서버 값이 없으면 폰 기록으로 대신하지 않고 기다리는 중', () => {
  reset();
  S.save(H.HB.key, { v: 1, rows: [{ m: 'KRW-A', at: T0, px: 1, rt: 0.2, k: 'ace', c: ['nocode'], g: [0.1, 0.2, 0.3] }] });
  assert.match(H.hbCard(cfg(), T0 + 3600e3, null, true), /서버 값 기다리는 중/);
  assert.deepEqual(H.hbLines(cfg(), T0 + 3600e3, null, true), [H.HB_WAIT]);
  assert.match(H.hbHtml(cfg(), T0 + 3600e3, null, true), /서버 값 기다리는 중/);
  assert.match(H.hbCard(cfg(), T0 + 3600e3, null, false), /관망 1건/, '폰 혼자면 폰 기록');
});
