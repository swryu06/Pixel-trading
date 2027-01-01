// 🔮 v228.34 다인 거절 예측 거르기 · 👔 승우 거절권만
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
Object.assign(S.DEFAULT_SETTINGS, { aceFast: 'off' }); // ⚡ v228.240 빠른 결재 전 요청을 보는 시험
const A = await import('../../app/js/agents.js');
const P = await import('../../app/js/dainpred.js');
const V = await import('../../app/js/acevo.js');
const J = await import('../../app/js/journal.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

// ── 가짜 회의 (dainplan.test 와 같은 틀) ──
const pick = (m, name, price, o = {}) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null,
  sf: { price, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 64, paceX: 1.3, depthRatio: 1.2 }, ...o });
const none = { metric: 'none', op: '>=', thr: 0 };
const HV = v => ({ verdict: v, reasons: `${v} 이유 (근거 T1)`, risk_codes: v === 'reject' ? ['sell_pressure'] : [], stop: 0, target: 0, size: 0 });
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
      q.onCost?.(0.001, {}, who);
      return { json: j, text: JSON.stringify(j) };
    },
  };
}
const ctx = (picks, cfg = {}, extra = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, aceSign: 'haiku', aceMore: 'off' /* 👔 v228.111 승우 매수 늘리기 끔 = 예전 시험 */, codeCrew: true, riskTeam: true, style: 'swing', relayUrl: '', strongFast: false, maxReview: 1, aiDailyBudgetKRW: 0, ...cfg }, snap: { picks, market: {} }, day: { trades: 0, realized: 0, aiKRW: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, zenOff: true, dpr: { via: 'meet', held: [] }, ...extra,
});
const io = () => { const said = [], notes = []; return { said, notes, say: (a, t) => said.push([a, t]), busy() {}, note: (a, n) => notes.push([a, n]), recall: () => [] }; };
const OK3 = () => ({ AGGR: [HV('approve')], NEUT: [HV('approve')], CONS: [HV('approve')] });
const DEBATERS = ['BULL', 'BEAR', 'AGGR', 'NEUT', 'CONS', 'ACE'];
const said = (o, re) => o.said.some(([, t]) => re.test(t));

// 비슷한 지난 후보 기록 n 줄 (rej 비율만큼 거절) · 4일에 걸침 · 지금 후보와 같은 숫자 + 숫자가 먼 통과 후보 n/2 줄 (전체 거절률이 100%가 아니게)
const farF = f => ({ ...f, r30: f.r30 + 20, pos: 5, vw: -5 });
const seed = (p, { n = 100, rej = 1, m = p.market } = {}) => {
  const f = P.dprFeat({ pick: p, at: Date.now() }), now = Date.now(), rows = [];
  for (let i = 0; i < n; i++) rows.push({ at: now - 3600e3 - (i % 4) * 86400e3 - i * 1000, m, y: i < Math.round(n * rej) ? 1 : 0, f });
  for (let i = 0; i < Math.round(n / 2); i++) rows.push({ at: now - 3600e3 - (i % 4) * 86400e3 - i * 1000 - 500, m: 'KRW-ZZZ', y: 0, f: farF(f) });
  S.save(P.DPR.log, rows); S.save(P.DPR.st, { boot: 1, lv: P.DPR.lv });
};

// ── 🔮 단위 ──
test('🔮 dprJudge: 비슷한 12번↑ 중 90%↑ 거절이면 거름 · 기록 부족·비율 모자람·그 코인 자기 기록이 반대·쉬는 중이면 안 거름', () => {
  mem.clear();
  const p = pick('KRW-AAA', '에이', 1000), f = P.dprFeat({ pick: p, total: 3, need: 2 });
  const mk0 = (n, rej, m = 'KRW-AAA', days = 4) => Array.from({ length: n }, (_, i) => ({ at: Date.now() - (i % days) * 86400e3 - i * 1000, m, y: i < n * rej ? 1 : 0, f }));
  const pass = (n, days = 4) => Array.from({ length: n }, (_, i) => ({ at: Date.now() - (i % days) * 86400e3 - i * 1000 - 500, m: 'KRW-ZZZ', y: 0, f: { ...f, r30: f.r30 + 20, pos: 5, vw: -5 } }));
  const mk = (n, rej, m, days = 4) => [...mk0(n, rej, m, days), ...(n >= 80 ? pass(n, days) : [])]; // 전체 거절률 ~50%
  let j = P.dprJudge(f, 'KRW-AAA', mk(100, 1)); assert.equal(j.skip, true); assert.equal(j.n, P.DPR.k); assert.equal(j.m, P.DPR.k); assert.equal(j.base, 0.5); assert.ok(j.lo > 0.9);
  assert.equal(P.dprJudge(f, 'KRW-AAA', mk(60, 1)).why, 'thin', '80줄 아래');
  assert.equal(P.dprJudge(f, 'KRW-AAA', mk(100, 1, 'KRW-AAA', 2)).why, 'thin', '3일 아래');
  // 가까운 30개 중 거절 80% → 안 거름
  const mixed = Array.from({ length: 100 }, (_, i) => ({ at: Date.now() - (i % 4) * 86400e3 - i * 1000, m: 'KRW-BBB', y: i % 10 < 8 ? 1 : 0, f }));
  j = P.dprJudge(f, 'KRW-AAA', mixed); assert.equal(j.skip, false); assert.equal(j.why, 'rate');
  // 다른 숫자의 후보만 많으면 이웃이 모자람
  const far = mk(100, 1).map(r => ({ ...r, f: { ...f, r30: f.r30 + 20, pos: 5, vw: -5 } }));
  assert.equal(P.dprJudge(f, 'KRW-AAA', far).why, 'few');
  // 그 코인 자기 기록이 반대 (4번↑ · 거절률 75% 아래)
  const own = [...mk(100, 1, 'KRW-BBB'), ...Array.from({ length: 6 }, (_, i) => ({ at: Date.now() - i * 1000, m: 'KRW-AAA', y: i < 2 ? 1 : 0, f: { ...f, r30: f.r30 + 30 } }))];
  assert.equal(P.dprJudge(f, 'KRW-AAA', own).why, 'coin');
  assert.equal(P.dprJudge(f, 'KRW-AAA', mk(100, 1), { st: { offUntil: Date.now() + 1e6 } }).why, 'off');
  // 그림자 줄(s)은 배우지 않음
  assert.equal(P.dprJudge(f, 'KRW-AAA', mk(100, 1).map(r => ({ ...r, s: 1 }))).why, 'thin');
});

test('🔧 🔮 전체 거절률이 이미 높으면(숫자 신호 없음) 안 거름 · 👔 거절권만이면 근거 없는 승우 관망(v)은 거절로 안 셈', () => {
  mem.clear();
  // 검토 재현: 274 줄 · 40 코인 · 무작위 숫자 · 94.5% 거절 → 예전엔 500 중 392 거름
  let sd = 1; const rnd = () => ((sd = (sd * 1103515245 + 12345) % 2147483648) / 2147483648);
  const now = Date.parse('2026-12-20T00:00:00Z'), coins = Array.from({ length: 40 }, (_, i) => 'KRW-C' + i);
  const mkF = () => ({ g: +(rnd() * 3 - 1).toFixed(2), r30: +(rnd() * 4 - 1).toFixed(2), pos: Math.round(rnd() * 100), vw: +(rnd() * 3 - 1).toFixed(2), sp: +(rnd() * 0.3).toFixed(2), by: Math.round(30 + rnd() * 40), hr: Math.floor(rnd() * 24) });
  const hist = Array.from({ length: 274 }, (_, i) => ({ at: now - i * 25 * 60e3, m: coins[i % 40], y: rnd() < 0.945 ? 1 : 0, f: mkF() }));
  let sk = 0; for (let i = 0; i < 500; i++) if (P.dprJudge(mkF(), coins[Math.floor(rnd() * 40)], hist, { now, st: {} }).skip) sk++;
  assert.equal(sk, 0, '무작위 라벨에선 안 거름');
  // 전부 거절이어도 (신호 없음) 안 거름
  const f = { g: 1, r30: 1, pos: 50, vw: 0.2, sp: 0.1, by: 60, hr: 10 };
  const all = Array.from({ length: 100 }, (_, i) => ({ at: Date.now() - (i % 4) * 86400e3 - i * 1000, m: 'KRW-B', y: 1, f }));
  assert.equal(P.dprJudge(f, 'KRW-A', all).why, 'base');
  // 거절 중 v(구체적 위험 없는 승우 관망) → 👔 켜짐이면 통과로 셈 · 끄면 거절
  const vv = all.map((r, i) => (i % 2 ? { ...r, v: 1 } : r));
  const on = P.dprJudge(f, 'KRW-A', vv), off = P.dprJudge(f, 'KRW-A', vv, { av: false });
  assert.equal(on.skip, false); assert.equal(on.m, 15); assert.equal(on.base, 0.5); assert.equal(on.why, 'rate');
  assert.equal(off.m, 30); assert.equal(off.why, 'base');
  assert.equal(P.dprLab({ y: 1, v: 1 }), 0); assert.equal(P.dprLab({ y: 1, v: 1 }, false), 1); assert.equal(P.dprLab({ y: 1 }), 1); assert.equal(P.dprLab({ y: 0 }), 0);
  assert.ok(Math.abs(P.wilsonLo(30, 30) - 30 / (30 + P.DPR.z ** 2)) < 1e-9);
});

test('🔧 🔮 라벨 판이 예전이면 거른 그림자 줄만 남기고 점수판에서 다시 만듦', () => {
  mem.clear();
  S.save(P.DPR.log, [{ at: 1, m: 'KRW-OLD', y: 1, f: { r30: 1 } }, { at: 2, m: 'KRW-S', s: 1, px: 10 }]); S.save(P.DPR.st, { boot: 5 });
  const at = new Date().toISOString(), rk = { r30: 1, pos: 50, vw: 0.2, spread: 0.1, buy: 60 };
  const h = P.dprHist([{ src: 'TEAM', at, market: 'KRW-A', total: 3, need: 2, rk }, { src: 'DEB', at, market: 'KRW-A', zo: 1, ia: 'B' }]);
  assert.deepEqual(h.map(r => r.m), ['KRW-S', 'KRW-A']); assert.equal(P.dprState().lv, P.DPR.lv);
  assert.equal(P.dprHist([]).length, 2, '그 뒤엔 다시 안 만듦');
});

test('🔮 dprBlock: ⚙ 끔 · 엔진 정보 없음 · 긴급 회의 · 들고 있는 코인 · ⭐ · 🎲 표본 감사 · 🏦 · 다인 확실은 안 씀', () => {
  const cfg = S.DEFAULT_SETTINGS, d = { via: 'meet', held: ['KRW-H'] };
  assert.equal(cfg.dainPred, 'auto'); assert.equal(cfg.aceVeto, 'auto');
  assert.equal(P.dprBlock({ cfg, dpr: d, market: 'KRW-A' }), '');
  assert.equal(P.dprBlock({ cfg: { dainPred: 'off' }, dpr: d, market: 'KRW-A' }), 'off');
  assert.equal(P.dprBlock({ cfg, dpr: null, market: 'KRW-A' }), 'noctx');
  for (const via of ['manual', 'surge', 'instant', 'remeet', 'big', 'news']) assert.equal(P.dprBlock({ cfg, dpr: { via, held: [] }, market: 'KRW-A' }), 'emergency', via);
  assert.equal(P.dprBlock({ cfg, dpr: d, market: 'KRW-H' }), 'held');
  assert.equal(P.dprBlock({ cfg, dpr: d, market: 'KRW-A', strong: true }), 'strong');
  assert.equal(P.dprBlock({ cfg, dpr: d, market: 'KRW-A', cf: true }), 'audit');
  assert.equal(P.dprBlock({ cfg, dpr: d, market: 'KRW-A', big: true }), 'big');
  assert.equal(P.dprBlock({ cfg, dpr: d, market: 'KRW-A', sure: true }), 'sure');
});

test('🔮 dprBoot: 점수판 DEB·TEAM 줄에서 처음 기록 (다인 안 사기·대기·한도 줄은 뺌 · 승우 통과 b = 통과)', () => {
  const at = new Date().toISOString(), rk = { r30: 1, pos: 50, vw: 0.2, spread: 0.1, buy: 60 };
  const list = [
    { src: 'TEAM', at, market: 'KRW-A', total: 3, need: 2, rk }, { src: 'DEB', at, market: 'KRW-A', zo: 1, ia: 'B', b: 1 },
    { src: 'TEAM', at, market: 'KRW-B', total: 2, need: 2, rk }, { src: 'DEB', at, market: 'KRW-B', zo: 1, ia: null },
    { src: 'TEAM', at, market: 'KRW-C', total: 2, need: 2, rk }, { src: 'DEB', at, market: 'KRW-C', zo: 1, ia: 'N' },
    { src: 'TEAM', at, market: 'KRW-D', total: 2, need: 2, rk }, { src: 'DEB', at, market: 'KRW-D', zo: 1, ia: 'B', cap: 1 },
    // 🔧 검토 고침: 다인 W 는 회의 때처럼 남김 · 🎲 표본 감사(ip.cf) · 🏦 대형(big) 뺌 · 다인 N 인데 ⚠ 경고로 넘긴 것(dw)은 남김 · 승우 코드 없는 관망 = v · 점수는 cfT
    { src: 'TEAM', at, market: 'KRW-E', total: 2, need: 2, rk }, { src: 'DEB', at, market: 'KRW-E', zo: 1, ia: 'W' }, { src: 'ACE', at, market: 'KRW-E', verdict: 'HOLD' },
    { src: 'TEAM', at, market: 'KRW-F', total: 2, need: 2, rk, ip: { v: 'N', cf: 1 } }, { src: 'DEB', at, market: 'KRW-F', zo: 1, ia: null },
    { src: 'TEAM', at, market: 'KRW-G', total: 2, need: 2, rk, big: 1 }, { src: 'DEB', at, market: 'KRW-G', zo: 1, ia: 'B' },
    { src: 'TEAM', at, market: 'KRW-H', total: 2, need: 2, rk, ip: { v: 'N', dw: 1 } }, { src: 'DEB', at, market: 'KRW-H', zo: 1, ia: 'N' }, { src: 'ACE', at, market: 'KRW-H', verdict: 'HOLD', codes: ['sell_pressure'] },
    { src: 'TEAM', at, market: 'KRW-I', total: 1, need: 2, cfT: 2.5, rk }, { src: 'DEB', at, market: 'KRW-I', zo: 1, ia: 'B' }, { src: 'ACE', at, market: 'KRW-I', verdict: 'HOLD', code: true },
  ];
  const b = P.dprBoot(list);
  assert.deepEqual(b.map(r => [r.m, r.y, r.v || 0]), [['KRW-A', 0, 0], ['KRW-B', 1, 0], ['KRW-E', 1, 1], ['KRW-H', 1, 0], ['KRW-I', 1, 0]]);
  assert.equal(b.find(r => r.m === 'KRW-I').f.g, 0.5, '차트 특징 조정 합계');
  assert.equal(b[0].f.g, 1); assert.equal(b[0].f.r30, 1); assert.equal(b[0].f.sp, 0.1); assert.equal(b[0].bt, 1);
});

// ── 🔮 회의 ──
test('🔮 회의: 비슷한 후보가 다 거절됐으면 다인이 토론 전에 거름 (AI 0원 · 토론·위원회·승우 안 부름 · 그림자 기록 · 결과 orc)', async () => {
  mem.clear();
  const Pk = [pick('KRW-AAA', '에이', 1000)]; seed(Pk[0]);
  const llm = fakeLLM({}, Pk), o = io();
  const r = await A.runResearch(llm, ctx(Pk), o);
  for (const w of DEBATERS) assert.ok(!llm.calls.includes(w), `${w} 안 부름: ${llm.calls.join(',')}`);
  assert.equal(r.decision, 'HOLD'); assert.equal(r.reason, 'orc');
  assert.ok(o.said.some(([a, t]) => a === 'INSP' && t === `🔮 다인: 비슷한 후보 ${P.DPR.k}번 중 ${P.DPR.k}번 거절 → 토론 생략 (0원)`), o.said.map(x => x[1]).join('\n'));
  assert.ok(r.lcut?.some(x => x.market === 'KRW-AAA' && x.orc), '엔진 재회의·구조 매수가 심사 안 한 코인으로 봄');
  assert.match(r.notes['KRW-AAA'], /🔮 다인 거절 예측/);
  const sh = P.dprLog().filter(x => x.s); assert.equal(sh.length, 1); assert.equal(sh[0].m, 'KRW-AAA'); assert.equal(sh[0].px, 1000);
  assert.equal(P.dprState().days[P.dprDay(Date.now())].n, 1);
  assert.ok(J.OUTCOME_LABEL.orc);
});

test('🔮 회의: 들고 있는 코인 · 긴급 회의 · 기록 부족 · ⚙ 끔 · 엔진 정보 없음 → 예전처럼 토론', async () => {
  const cases = [
    ['held', { dpr: { via: 'meet', held: ['KRW-AAA'] } }, {}, 100],
    ['surge', { dpr: { via: 'surge', held: [] } }, {}, 100],
    ['thin', {}, {}, 40],
    ['off', {}, { dainPred: 'off' }, 100],
    ['noctx', { dpr: undefined }, {}, 100],
  ];
  for (const [nm, ex, cfg, n] of cases) {
    mem.clear();
    const Pk = [pick('KRW-AAA', '에이', 1000)]; seed(Pk[0], { n });
    const llm = fakeLLM({ ...OK3(), ACE: [{ verdict: 'approve', confidence: 80, reason: '좋음 T1 64%' }] }, Pk), o = io();
    const r = await A.runResearch(llm, ctx(Pk, cfg, ex), o);
    assert.ok(llm.calls.includes('BULL') && llm.calls.includes('ACE'), `${nm}: ${llm.calls.join(',')}`);
    assert.notEqual(r.reason, 'orc', nm); assert.ok(!said(o, /🔮 다인: 비슷한/), nm);
  }
});

test('🔮 회의 기록: 정기 회의에서 토론까지 간 후보는 결과를 배움 (y 1 거절 · 0 통과) · 긴급 회의는 안 배움', async () => {
  mem.clear(); S.save(P.DPR.st, { boot: 1, lv: P.DPR.lv });
  const Pk = [pick('KRW-AAA', '에이', 1000)];
  let llm = fakeLLM({ AGGR: [HV('reject')], NEUT: [HV('reject')], CONS: [HV('approve')] }, Pk);
  await A.runResearch(llm, ctx(Pk, { neutCap: 'off' }), io());
  let L = P.dprLog(); assert.equal(L.length, 1); assert.equal(L[0].y, 1, '리스크 위원회 기각 = 거절'); assert.equal(L[0].m, 'KRW-AAA'); assert.ok(Number.isFinite(L[0].f.r30));
  llm = fakeLLM({ ...OK3(), ACE: [{ verdict: 'approve', confidence: 80, reason: '좋음 T1 64%' }] }, Pk);
  await A.runResearch(llm, ctx(Pk), io());
  L = P.dprLog(); assert.equal(L.length, 2); assert.equal(L[1].y, 0, '승우 승인 = 통과');
  llm = fakeLLM({ ...OK3(), ACE: [{ verdict: 'approve', confidence: 80, reason: '좋음 T1 64%' }] }, Pk);
  await A.runResearch(llm, ctx(Pk, {}, { dpr: { via: 'surge', held: [] } }), io());
  assert.equal(P.dprLog().length, 2, '긴급 회의는 안 셈');
  // 🔧 승우 근거 없는 기각: 👔 거절권만이 켜져 있으면 매수가 되어 y 0 · ⚙ 끄면 y 1 + v (켜면 통과로 셈) · 구체적 위험이면 y 1 (v 없음)
  const REJ = (codes = [], ev = '') => ({ ...OK3(), ACE: [{ verdict: 'reject', confidence: 30, reason: '불확실', risk_codes: codes, risk_evidence: ev }] });
  await A.runResearch(fakeLLM(REJ(), Pk), ctx(Pk), io());
  L = P.dprLog(); assert.equal(L.at(-1).y, 0); assert.ok(!L.at(-1).v);
  await A.runResearch(fakeLLM(REJ(), Pk), ctx(Pk, { aceVeto: 'off' }), io());
  L = P.dprLog(); assert.equal(L.at(-1).y, 1); assert.equal(L.at(-1).v, 1);
  await A.runResearch(fakeLLM(REJ(['sell_pressure'], 'T1 시장가 매수 32%'), Pk), ctx(Pk), io());
  L = P.dprLog(); assert.equal(L.at(-1).y, 1); assert.ok(!L.at(-1).v);
});

test('🔮 그림자 채점 · ↩ 자동 되돌리기: 거른 후보가 산 후보보다 잘 오르면 3일 쉼 (한 번 말함 · 📋 줄) · 그 뒤 거른 것만 셈', () => {
  mem.clear();
  const now = Date.now(), rows = [], list = [];
  for (let i = 0; i < 20; i++) { const at = now - 3 * 3600e3 - i * 60e3; rows.push({ at, m: `KRW-S${i}`, s: 1, px: 100 }); list.push({ src: 'TEAM', market: `KRW-S${i}`, at: new Date(at + 60e3).toISOString(), xr: 0.6 }); }
  for (let i = 0; i < 10; i++) { const at = now - 3 * 3600e3 - i * 60e3; rows.push({ at, m: `KRW-B${i}`, y: 0, f: { r30: 1, pos: 1, vw: 1 } }); list.push({ src: 'TEAM', market: `KRW-B${i}`, at: new Date(at).toISOString(), xr: 0.1 }); }
  S.save(P.DPR.log, rows);
  const g = P.dprStats(P.dprLog(), list); assert.equal(g.n, 20); assert.equal(g.avg, 0.6); assert.equal(g.bn, 10); assert.equal(g.bavg, 0.1); assert.equal(g.loosen, true);
  const t = P.dprTick(S.DEFAULT_SETTINGS, list, now); assert.match(t.say, /3일 쉬어요/);
  assert.equal(P.dprTick(S.DEFAULT_SETTINGS, list, now + 60e3), null, '한 번만');
  const st = P.dprState(); assert.ok(st.offUntil > now + 2.9 * 86400e3); assert.equal(st.onAt, st.offUntil);
  assert.equal(P.dprJudge({ r30: 1, pos: 1, vw: 1 }, 'KRW-X', P.dprLog()).why, 'off');
  assert.match(P.dprLine(S.DEFAULT_SETTINGS, list, now), /쉬는 중/);
  assert.match(P.dprHtml(S.DEFAULT_SETTINGS, list, now), /🔮 다인 거절 예측/);
  // 다시 켜진 뒤엔 예전 거른 후보는 안 셈
  assert.equal(P.dprStats(P.dprLog(), list, { from: st.onAt }).n, 0);
  // 거른 후보가 손해면 그대로
  mem.clear(); S.save(P.DPR.log, rows);
  assert.equal(P.dprTick(S.DEFAULT_SETTINGS, list.map(p => (p.market.startsWith('KRW-S') ? { ...p, xr: -0.4 } : p)), now), null);
  assert.equal(P.dprTick({ dainPred: 'off' }, list, now), null);
  assert.match(P.dprLine({ dainPred: 'off' }, list, now), /끔/);
});

// ── 👔 승우 거절권만 ──
const seeB = (r, o) => [r.decision, r.reason, !!r.ace?.av, o.said.some(([a, t]) => a === 'ACE' && /거절권만/.test(t))];
test('👔 위원회 통과 후보: 위험 코드 없는 기각 → ×0.5 매수 (태그 av · 눈금 안 씀 · 확신 = 기준) · 하루 횟수 셈', async () => {
  mem.clear();
  const Pk = [pick('KRW-AAA', '에이', 1000)];
  const llm = fakeLLM({ ...OK3(), ACE: [{ verdict: 'reject', confidence: 30, reason: '불확실', risk_codes: [], risk_evidence: '' }] }, Pk), o = io();
  const r = await A.runResearch(llm, ctx(Pk), o);
  assert.deepEqual(seeB(r, o), ['BUY', 'ace', true, true]);
  assert.ok(r.ace.size_multiplier <= 0.5 + 1e-9); assert.ok(r.guardMult <= 0.5 + 1e-9); assert.ok(r.guard.size_multiplier <= 0.5 + 1e-9);
  assert.equal(r.ace.confidence, 65); assert.equal(r.ace.noCal, true); assert.equal(r.ace.forced, 'reject');
  assert.ok(A.passes(r, ctx(Pk)));
  assert.equal(V.avToday(), 1);
  const ace = llm.reqs.find(q => q.who === 'ACE'); assert.match(ace.system, /위원회까지 통과한 후보는 매수가 기본/);
  // 🔧 지시문이 규칙과 맞음: '기준 아래 승인 → 기각' 문장 대신 ×0.5 매수 · 회의 자료의 🎚 줄도
  assert.match(ace.system, /낮은 approve·modify 는 코드가 ×0\.5 매수로/); assert.ok(!/approve·modify 를 해도 코드가 기각으로/.test(ace.system));
  assert.match(ace.user, /구체적 위험 없는 기각은 코드가 ×0\.5 크기로 삽니다/); assert.ok(!/HOLD·reject 는 데이터로 확인된 위험 코드/.test(ace.user)); // 🔓 v228.x A안 3 문구
  // 🔧 승우 한 줄: '✅ 승인'이 아니라 '⚖ 승우 기각 → 거절권만'
  assert.ok(o.said.some(([w, t]) => w === 'ACE' && /^⚖ 승우 기각 → 거절권만 ×0\.5 매수 \(승우: 불확실\)/.test(t)), o.said.map(x => x[1]).join('\n'));
  assert.ok(!o.said.some(([w, t]) => w === 'ACE' && /✅ 승우 승인/.test(t)));
  // 코드는 있지만 숫자 근거 없음 → 매수
  mem.clear();
  const l2 = fakeLLM({ ...OK3(), ACE: [{ verdict: 'reject', confidence: 30, reason: '매도 쏠림', risk_codes: ['sell_pressure'], risk_evidence: '매도가 많음' }] }, Pk), o2 = io();
  assert.deepEqual(seeB(await A.runResearch(l2, ctx(Pk), o2), o2), ['BUY', 'ace', true, true]);
});

test('👔 구체적 위험 코드 + 숫자 근거 기각은 그대로 관망 · 승우 답 못 읽음도 관망', async () => {
  mem.clear();
  const Pk = [pick('KRW-AAA', '에이', 1000)];
  let llm = fakeLLM({ ...OK3(), ACE: [{ verdict: 'reject', confidence: 30, reason: '매도 쏠림', risk_codes: ['sell_pressure'], risk_evidence: 'T1 시장가 매수 32%' }] }, Pk), o = io();
  let r = await A.runResearch(llm, ctx(Pk), o);
  assert.deepEqual(seeB(r, o), ['HOLD', 'ace', false, false]); assert.deepEqual(r.ace.risk_codes, ['sell_pressure']);
  llm = fakeLLM({ ...OK3(), ACE: [{ nonsense: 1 }] }, Pk); o = io();
  r = await A.runResearch(llm, ctx(Pk), o);
  assert.equal(r.decision, 'HOLD'); assert.ok(!r.ace?.av);
  assert.equal(V.avToday(), 0);
});

test('👔 리스크 위원회 기각은 그대로 막음 (승우 안 부름) · 수정승인은 그대로 (조이기)', async () => {
  mem.clear();
  const Pk = [pick('KRW-AAA', '에이', 1000)];
  let llm = fakeLLM({ AGGR: [HV('reject')], NEUT: [HV('reject')], CONS: [HV('approve')], ACE: [{ verdict: 'approve', confidence: 80 }] }, Pk), o = io();
  let r = await A.runResearch(llm, ctx(Pk, { neutCap: 'off' }), o); // 🛡 v228.216 끔 = 예전 규칙
  assert.ok(!llm.calls.includes('ACE')); assert.equal(r.decision, 'HOLD'); assert.equal(r.reason, 'risk');
  llm = fakeLLM({ ...OK3(), ACE: [{ verdict: 'modify', confidence: 80, size: 0.6, stop: 0, target: 0, reason: '크기 줄임 T1 64%' }] }, Pk); o = io();
  r = await A.runResearch(llm, ctx(Pk), o);
  assert.deepEqual(seeB(r, o), ['BUY', 'ace', false, false]); assert.equal(r.ace.size_multiplier, 0.6); assert.equal(r.ace.verdict, 'modify');
});

test('👔 하루 한도 · ⚙ 끔 · 쉬는 중이면 승우 기각이 최종 (지시문 문장도 빠짐)', async () => {
  const Pk = [pick('KRW-AAA', '에이', 1000)], REJ = () => ({ ...OK3(), ACE: [{ verdict: 'reject', confidence: 30, reason: '불확실', risk_codes: [] }] });
  mem.clear(); S.save(V.AV.st, { d: V.avDay(Date.now()), n: V.AV.dayCap });
  let llm = fakeLLM(REJ(), Pk), o = io();
  assert.deepEqual(seeB(await A.runResearch(llm, ctx(Pk), o), o), ['HOLD', 'ace', false, false]);
  mem.clear();
  llm = fakeLLM(REJ(), Pk); o = io();
  assert.deepEqual(seeB(await A.runResearch(llm, ctx(Pk, { aceVeto: 'off' }), o), o), ['HOLD', 'ace', false, false]);
  assert.ok(!/위원회까지 통과한 후보는 매수가 기본/.test(llm.reqs.find(q => q.who === 'ACE').system));
  assert.match(llm.reqs.find(q => q.who === 'ACE').system, /approve·modify 를 해도 코드가 기각으로/); assert.match(llm.reqs.find(q => q.who === 'ACE').user, /HOLD·reject 는 데이터로 확인된 위험 코드/); // 🔓 v228.x A안 3: 기준 아래 → 작게·크기 줄인 매수 (HOLD 는 위험 코드 있을 때만)
  mem.clear(); S.save(V.AV.st, { offUntil: Date.now() + 86400e3 });
  llm = fakeLLM(REJ(), Pk); o = io();
  assert.deepEqual(seeB(await A.runResearch(llm, ctx(Pk), o), o), ['HOLD', 'ace', false, false]);
});

test('👔 ↩ 자동 되돌리기: 이 규칙으로 산 최근 15번 합 < 0 → 3일 쉼 (한 번 말함 · 📋 줄) · 그 뒤 거래만 셈', () => {
  mem.clear();
  const now = Date.now(), log = [], trades = [];
  for (let i = 0; i < 15; i++) { log.push({ at: now - 86400e3 + i * 1000, m: 'KRW-A', mno: 100 + i }); trades.push({ at: new Date(now - 3600e3 + i * 1000).toISOString(), mno: 100 + i, market: 'KRW-A', pnl: i === 0 ? 500 : -100 }); }
  trades.push({ at: new Date(now).toISOString(), mno: 999, market: 'KRW-A', pnl: 99999 }); // 이 규칙과 상관없는 거래
  S.save(V.AV.log, log);
  const r = V.avRecent(trades); assert.equal(r.n, 15); assert.equal(r.sum, 500 - 1400); assert.equal(r.off, true);
  const t = V.avTick(S.DEFAULT_SETTINGS, trades, now); assert.match(t.say, /3일 쉬어요/);
  assert.equal(V.avTick(S.DEFAULT_SETTINGS, trades, now + 1), null, '한 번만');
  assert.equal(V.avBlock(S.DEFAULT_SETTINGS, now), 'rest');
  assert.match(V.avLine(S.DEFAULT_SETTINGS, trades, now), /쉬는 중/);
  assert.match(V.avHtml(S.DEFAULT_SETTINGS, trades, now), /👔 승우 거절권만/);
  assert.equal(V.avBlock(S.DEFAULT_SETTINGS, now + 3.1 * 86400e3), '', '3일 뒤 다시 켬');
  assert.equal(V.avRecent(trades, V.avLog(), { from: V.avState().onAt }).n, 0, '그 뒤 거래만 셈');
  // 14번이면 아직
  mem.clear(); S.save(V.AV.log, log.slice(1));
  assert.equal(V.avTick(S.DEFAULT_SETTINGS, trades.slice(1, 15), now), null);
  // avMark: 산 것만 회의 번호로
  mem.clear(); V.avMark({ market: 'KRW-Z', mno: 7 }, now); assert.deepEqual(V.avLog(), [{ at: now, m: 'KRW-Z', mno: 7 }]);
});

test('👔🔮 배선: 엔진 맨 끝에 회의 종류·보유 코인 · 거절권만 매수 기록 · ⚙ 두 칸 · 📋 두 줄 · 서비스 워커 · 백업', () => {
  const eng = read('app/js/engine.js'), tail = eng.slice(eng.lastIndexOf('// 🔮👔 v228.34'));
  assert.match(tail, /o\.dpr = \{ via: this\.via \|\| 'meet', held:/); assert.match(tail, /res\?\.ace\?\.av && \(o === 'buy' \|\| o === 'probe'\)\) avMark\(res\)/);
  const html = read('app/index.html'); assert.match(html, /name="dainPred"/); assert.match(html, /name="aceVeto"/);
  const main = read('app/js/main.js'); assert.match(main, /dprHtml\(engine\.cfg/); assert.match(main, /avHtml\(engine\.cfg/); assert.match(main, /c\.dainPred = /); assert.match(main, /c\.aceVeto = /);
  const sw = read('app/sw.js'); for (const f of ['js/dainpred.js', 'js/acevo.js']) assert.ok(sw.includes(`'${f}'`), f);
  const bk = read('app/js/backup.js'); for (const k of ['dprSt', 'dprLog', 'acevoSt', 'acevoLog']) assert.ok(bk.includes(`'${k}'`), k);
  assert.match(A.verdictLine({ reason: 'orc', orc: { n: 20, m: 19 } }, { cfg: S.DEFAULT_SETTINGS }), /20번 중 19번 거절 · 토론 생략/);
});

test('🔧 👔 기준 아래 승인(low)은 🧪 맛보기가 쉬는 중이거나 📏 이유에 숫자가 없어 깎였으면 안 삼 (예전처럼 관망)', async () => {
  const Pk = [pick('KRW-AAA', '에이', 1000)];
  // 숫자 있는 이유 · 확신 40 (기준 65 · 맛보기 폭 아래) → ×0.5 매수
  mem.clear();
  let llm = fakeLLM({ ...OK3(), ACE: [{ verdict: 'approve', confidence: 40, reason: '매수 쏠림 T1 64%' }] }, Pk), o = io();
  let r = await A.runResearch(llm, ctx(Pk), o);
  assert.deepEqual(seeB(r, o), ['BUY', 'ace', true, true]); assert.equal(r.ace.forced, 'low');
  assert.ok(o.said.some(([w, t]) => w === 'ACE' && /^⚖ 승우 기준 아래 승인 → 거절권만/.test(t)));
  // 숫자 없는 이유 → 📏 깎임 → low 안 씀 → 관망
  mem.clear();
  const NG = await import('../../app/js/numground.js'); NG.ngSetLive(true);
  llm = fakeLLM({ ...OK3(), ACE: [{ verdict: 'approve', confidence: 70, reason: '좋아 보임', summary: '좋아 보임' }] }, Pk); o = io();
  try { r = await A.runResearch(llm, ctx(Pk, { probeBand: 0 }), o); } finally { NG.ngSetLive(false); }
  assert.ok(said(o, /📏 제 이유에 숫자 근거가 없어/), o.said.map(x => x[1]).join('\n'));
  assert.equal(r.decision, 'HOLD'); assert.ok(!r.ace?.av);
  // 🧪 맛보기 쉬는 중 (probeOff) → 맛보기 폭 승인은 관망 + 👻 (low 로 안 삼)
  mem.clear();
  llm = fakeLLM({ ...OK3(), ACE: [{ verdict: 'approve', confidence: 62, reason: '매수 쏠림 T1 64%' }] }, Pk); o = io();
  r = await A.runResearch(llm, ctx(Pk, { probeBand: 5 }, { probeOff: () => true }), o);
  assert.equal(r.decision, 'HOLD'); assert.ok(!r.ace?.av); assert.equal(r.bh, 1);
  assert.equal(V.avKind({ decision: 'BUY', confidence: 40 }, { verdict: 'approve' }, { need: 65, min: 60 }, null), 'low');
  assert.equal(V.avKind({ decision: 'BUY', confidence: 40 }, { verdict: 'approve' }, { need: 65, min: 65, po: true }, null), '');
  assert.equal(V.avKind({ decision: 'BUY', confidence: 40 }, { verdict: 'approve' }, { need: 65, min: 60 }, null, { cut: true }), '');
  assert.equal(V.avKind({ decision: 'HOLD', risk_codes: [] }, { verdict: 'reject' }, { need: 65, min: 65, po: true }, null, { cut: true }), 'reject', '근거 없는 기각은 그대로 바꿈');
});

test('🔧 👔 ×0.5 매수는 찔끔 바닥도 ×0.5 (엔진 szIn · sizePlan 으로 확인)', async () => {
  const R = await import('../../app/js/risk.js');
  const eng = read('app/js/engine.js');
  assert.match(eng, /if \(res\.ace\?\.av && res\.ace\.avX > 0 && res\.ace\.avX < 1\) szIn\.floorMult = \(szIn\.floorMult \?\? 1\) \* res\.ace\.avX;/);
  assert.ok(eng.indexOf('res.ace.avX') < eng.indexOf('const sz = sizePlan(szIn)'), 'sizePlan 앞');
  const cfg = { ...S.DEFAULT_SETTINGS, minSizePct: 100 }, base = { price: 1000, plan: { stop_price: 990, target_price: 1020, size_pct: 70 }, atrPct: 0.5, cfg, equity: 1e7, cash: 1e7, scalp: true };
  const n = R.sizePlan({ ...base, guardMult: 1 }), b0 = R.sizePlan({ ...base, guardMult: 0.5 }), b = R.sizePlan({ ...base, guardMult: 0.5, floorMult: 0.5 });
  assert.ok(n.krw > 0 && b.krw > 0);
  assert.ok(b0.krw > n.krw * 0.6, '바닥을 안 곱하면 ×0.5 가 지워짐 (검토 재현)');
  assert.ok(Math.abs(b.krw / n.krw - 0.5) < 0.05, `${b.krw} / ${n.krw}`);
  // 회의 결과에 avX 가 실림
  mem.clear();
  const Pk = [pick('KRW-AAA', '에이', 1000)];
  const r = await A.runResearch(fakeLLM({ ...OK3(), ACE: [{ verdict: 'reject', confidence: 30, reason: '불확실', risk_codes: [] }] }, Pk), ctx(Pk), io());
  assert.equal(r.ace.av, 1); assert.equal(r.ace.avX, V.AV.size);
});
