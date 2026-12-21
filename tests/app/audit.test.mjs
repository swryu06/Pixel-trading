// 🔍 v168 감사관 다인: 검사원 4명을 합친 직원 · 증명되면 승우 결재 전에 감사
//  그림자 → 승우 지시문에 감사 줄 없음 · 실전 '안 사기' → 승우 안 부름 · 다음 순위·⭐ 추가 심사 없음 · 결과 'insp' · 안 삼
//  🎲 표본 감사 → 승우를 예전 지시문 그대로 불러 기록만 (안 삼) · '사기'·'🪝 대기' → 승우 user 에 한 줄 · 🪝 대기 뒤 승우 매수 → 매수 때 눌림 대기
//  회의 중 판정 = 기록 = 매수 때 거부권 (같은 객체) · 다인은 AI 성적표·비용표·동료 명단에 없음
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const N = await import('../../app/js/numbers.js');
const I = await import('../../app/js/inspect.js');
const J = await import('../../app/js/journal.js');
const { runResearch, verdictLine, inspStop } = await import('../../app/js/agents.js');
const { rosterKo, NAMES } = await import('../../app/js/names.js');
const read = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');
const DAY = 86400e3;

// ── 회의 (가짜 AI · 다인은 ctx.insp 로 흉내) ───────────────────────────────────
const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null });
const PICKS3 = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000), pick('KRW-CCC', '씨씨', 3000)];
function fakeLLM(script, picks) {
  const calls = [], reqs = [];
  return {
    calls, reqs,
    async ask(q) {
      const { who } = q;
      calls.push(who); reqs.push(q);
      const items = picks.map((p, i) => ({ market: p.market, score: [2, 1.75, 1.5][i] ?? 0, view: '좋음', evidence: ['근거'] }));
      let j;
      if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
      else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
      else if (who === 'BULL' || who === 'BEAR') return { text: `${who} 의견`, json: null };
      else j = script[who].shift();
      return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
    },
  };
}
const ZEN = v => ({ verdict: v, conviction: 60, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: v === 'BUY' ? [] : ['sell_pressure'] });
const PLAN = { stop_price: 980, target_price: 1030, size_pct: 50, rationale: '', summary: '계획' };
const BUY = { decision: 'BUY', confidence: 80, summary: '산다' }, HOLD = { decision: 'HOLD', confidence: 40, summary: '관망', risk_codes: ['sell_pressure'] };
// 다인 흉내: 코인마다 { live, act, audit } · ip 는 코인마다 하나 (같은 객체인지 봄)
function inspFake(spec) {
  const ips = {}, seen = [];
  const f = (b, o) => {
    seen.push([b.market, o]);
    const s = spec[b.market]; if (!s) return null;
    const ip = ips[b.market] || (ips[b.market] = { v: s.act === 'B' ? 'B' : s.act, P: 0.2, C: 1, pv: 1 });
    const aceLine = !s.live || s.act === 'N' ? '' : s.act === 'B' ? '🔍 감사관 다인: 통과 (사기 0.2 vs 안 사기 1)' : '🔍 감사관 다인: 바로 사지 말고 약 0.35% 아래 🪝 대기 (주장 15분 등락 1% 이상)';
    return { ip, r: { by: [] }, live: !!s.live, act: s.act, audit: !!s.audit, line: `🔍 ${b.name} 감사: … → ${s.act}${s.live ? '' : ' (그림자: 기록만)'}`, aceLine, note: { summary: 'x', sections: [] } };
  };
  return Object.assign(f, { ips, seen });
}
const ctx = (insp, extra = {}, cfg = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 2, ...cfg }, snap: { picks: extra.picks || PICKS3.slice(0, 2), market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-20', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, ...(insp ? { insp } : {}), ...extra,
});
const io = () => { const said = [], busy = []; return { said, busy: (a, on) => busy.push([a, on]), say: (a, t) => said.push([a, t]), note() {}, recall: () => [], busyLog: busy }; };
const aceReqs = llm => llm.reqs.filter(q => q.who === 'ACE');
const noInspText = q => !/다인|감사관|🔍 감사/.test(JSON.stringify([q.system, q.shared, q.user]));

test('👻 그림자: 다인은 말만 (그림자 표시 · 회의실로 걸어감) · 승우 지시문엔 감사 줄이 없음 · 결론은 예전 그대로', async () => {
  mem.clear();
  const insp = inspFake({ 'KRW-AAA': { live: false, act: 'N' } });
  const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS3.slice(0, 2));
  const o = io();
  const r = await runResearch(llm, ctx(insp), o);
  assert.equal(r.decision, 'BUY'); assert.equal(r.reason, 'ace'); assert.equal(r.market, 'KRW-AAA');
  assert.equal(aceReqs(llm).length, 1); assert.ok(noInspText(aceReqs(llm)[0]), '승우 지시문에 다인 판정 없음');
  for (const q of llm.reqs) assert.ok(noInspText(q), `${q.who} 지시문에 다인 판정 없음`);
  const line = o.said.find(([a]) => a === 'INSP');
  assert.ok(line && /\(그림자: 기록만\)$/.test(line[1]), JSON.stringify(o.said));
  assert.deepEqual(o.busyLog.filter(([a]) => a === 'INSP'), [['INSP', true], ['INSP', false]], '회의실로 걸어갔다 말함');
  // 다인은 리스크 팀 다음 · 승우 바로 앞
  const at = a => o.said.findIndex(([w]) => w === a);
  assert.ok(at('BLITZ') < at('INSP') && at('INSP') < at('ACE'), o.said.map(x => x[0]).join(','));
  assert.equal(r.ip, insp.ips['KRW-AAA'], '회의 결과에 같은 판정 객체');
  assert.equal(insp.seen[0][1].px, 1000); assert.equal(insp.seen[0][1].stop, 980, '🪝 깊이용 가격·손절');
});

test('🔍 실전 안 사기: 승우 안 부름 · 결과 insp(관망) · 다음 순위·⭐ 추가 심사 없음 (불변식)', async () => {
  mem.clear();
  const insp = inspFake({ 'KRW-AAA': { live: true, act: 'N' } });
  const llm = fakeLLM({ ZEN: [ZEN('BUY'), ZEN('BUY')], BLITZ: [PLAN, PLAN], ACE: [{ ...BUY }, { ...BUY }] }, PICKS3.slice(0, 2));
  const o = io();
  const r = await runResearch(llm, ctx(insp, { extraOk: () => true, strongOn: true }), o);
  assert.equal(aceReqs(llm).length, 0, '승우 안 부름 (AI 0원)');
  assert.equal(r.market, 'KRW-AAA'); assert.equal(r.decision, 'HOLD'); assert.equal(r.reason, 'insp'); assert.equal(r.ace, undefined);
  assert.equal(llm.calls.filter(c => c === 'ZEN').length, 1, '2순위는 심사 안 함');
  assert.equal(r.others.length, 0); assert.equal(r.extras.length, 0); assert.equal(r.waits.length, 0);
  assert.match(r.notes['KRW-AAA'], /^🔍 다인 감사: 안 사기 \(사기 0\.2 vs 안 사기 1\) · 승우 결재 전에 거름$/);
  assert.equal(r.notes['KRW-BBB'], '심사 안 함: 앞 순위를 🔍 감사관 다인이 거름');
  assert.match(o.said.find(([a]) => a === 'INSP')[1], /→ N$/);
  assert.equal(r.ip, insp.ips['KRW-AAA']); assert.deepEqual(r.insp, { act: 'N', live: true });
  // 비교: 그림자(예전)에서 승우가 관망이면 2순위를 심사함 → 실전 감사는 그보다 적게 심사
  const llm2 = fakeLLM({ ZEN: [ZEN('BUY'), ZEN('BUY')], BLITZ: [PLAN, PLAN], ACE: [{ ...HOLD }, { ...BUY }] }, PICKS3.slice(0, 2));
  const r2 = await runResearch(llm2, ctx(inspFake({ 'KRW-AAA': { live: false, act: 'N' } })), io());
  assert.equal(llm2.calls.filter(c => c === 'ZEN').length, 2); assert.equal(r2.market, 'KRW-BBB');
  // 2순위에서 거르면 3순위도 안 봄
  const llm3 = fakeLLM({ ZEN: [ZEN('HOLD'), ZEN('BUY'), ZEN('BUY')], BLITZ: [PLAN, PLAN], ACE: [{ ...BUY }] }, PICKS3);
  const r3 = await runResearch(llm3, ctx(inspFake({ 'KRW-BBB': { live: true, act: 'N' } }), { picks: PICKS3 }, { maxReview: 3 }), io());
  assert.equal(llm3.calls.filter(c => c === 'ZEN').length, 2); assert.equal(aceReqs(llm3).length, 0);
  assert.equal(r3.market, 'KRW-BBB'); assert.equal(r3.reason, 'insp'); assert.equal(r3.others[0].market, 'KRW-AAA');
  assert.equal(r3.notes['KRW-CCC'], '심사 안 함: 앞 순위를 🔍 감사관 다인이 거름');
});

test('🎲 표본 감사: 승우를 예전 지시문 그대로(감사 줄 없이) 불러 기록만 · 결론은 insp(관망) · 대기 작전 없음', async () => {
  mem.clear();
  const insp = inspFake({ 'KRW-AAA': { live: true, act: 'N', audit: true } });
  const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS3.slice(0, 2));
  const o = io();
  const r = await runResearch(llm, ctx(insp), o);
  assert.equal(aceReqs(llm).length, 1); assert.ok(noInspText(aceReqs(llm)[0]));
  assert.equal(r.decision, 'HOLD'); assert.equal(r.reason, 'insp'); assert.equal(r.ace.decision, 'BUY', '승우 판단은 기록용으로 남김');
  assert.deepEqual(r.insp, { act: 'N', live: true, audit: 1 });
  assert.equal(llm.calls.filter(c => c === 'ZEN').length, 1, '다음 순위 없음');
  assert.match(verdictLine(r, ctx()), /🎲 표본 감사 승우 매수 80 \(기록만\)$/);
  assert.ok(o.said.some(([a, t]) => a === 'ACE' && /^🎲 표본 감사 \(기록만 · 안 삼\)/.test(t)));
  // 승우가 관망이어도 대기 작전(성안 AI)을 안 세움
  const llm2 = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...HOLD, risk_codes: ['chasing_top'] }] }, PICKS3.slice(0, 2));
  const r2 = await runResearch(llm2, ctx(inspFake({ 'KRW-AAA': { live: true, act: 'N', audit: true } })), io());
  assert.equal(r2.reason, 'insp'); assert.equal(r2.wait, null); assert.equal(llm2.calls.filter(c => c === 'BLITZ').length, 1, '계획만 · 대기 작전 없음');
});

test('🔍 실전 사기·🪝 대기: 승우 user 에 한 줄 (system 엔 없음) · 🪝 대기 뒤 승우가 통과 안 시키면 거기서 멈춤', async () => {
  mem.clear();
  for (const [act, re] of [['B', /\n\n🔍 감사관 다인: 통과 \(사기 0\.2 vs 안 사기 1\)$/], ['W', /\n\n🔍 감사관 다인: 바로 사지 말고 약 0\.35% 아래 🪝 대기 \(주장 [^)]+\)$/]]) {
    const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS3.slice(0, 2));
    const r = await runResearch(llm, ctx(inspFake({ 'KRW-AAA': { live: true, act } })), io());
    const q = aceReqs(llm)[0];
    assert.match(q.user, re, act); assert.doesNotMatch(String(q.system), /다인/, act);
    assert.equal(r.decision, 'BUY', act); assert.equal(r.reason, 'ace', act); assert.deepEqual(r.insp, { act, live: true });
  }
  // 🪝 대기 한 줄을 들은 승우가 관망 → 다음 순위 안 봄 (예전엔 승우 매수였다면 여기서 멈췄음)
  const llm = fakeLLM({ ZEN: [ZEN('BUY'), ZEN('BUY')], BLITZ: [PLAN, PLAN], ACE: [{ ...HOLD }, { ...BUY }] }, PICKS3.slice(0, 2));
  const r = await runResearch(llm, ctx(inspFake({ 'KRW-AAA': { live: true, act: 'W' } })), io());
  assert.equal(llm.calls.filter(c => c === 'ZEN').length, 1); assert.equal(r.market, 'KRW-AAA'); assert.equal(r.reason, 'ace');
  // '사기' 한 줄 뒤 관망은 예전처럼 다음 순위
  const llm2 = fakeLLM({ ZEN: [ZEN('BUY'), ZEN('BUY')], BLITZ: [PLAN, PLAN], ACE: [{ ...HOLD }, { ...BUY }] }, PICKS3.slice(0, 2));
  const r2 = await runResearch(llm2, ctx(inspFake({ 'KRW-AAA': { live: true, act: 'B' } })), io());
  assert.equal(llm2.calls.filter(c => c === 'ZEN').length, 2); assert.equal(r2.market, 'KRW-BBB');
  assert.equal(inspStop({ reason: 'ace', decision: 'HOLD', insp: { live: false, act: 'W' } }, ctx()), false, '그림자 대기는 안 멈춤');
});

test('⭐ 추가 심사도 같은 불변식: 다인이 거른 ⭐ 후보 다음 ⭐ 후보는 안 봄', async () => {
  mem.clear();
  const base = () => ctx(null, { picks: PICKS3, extraOk: () => true, strongOn: true }, { maxReview: 1 });
  // 그림자(예전): 2등 승우 관망 → 3등까지 ⭐ 추가 심사
  const llm0 = fakeLLM({ ZEN: [ZEN('BUY'), ZEN('BUY'), ZEN('BUY')], BLITZ: [PLAN, PLAN, PLAN], ACE: [{ ...BUY }, { ...HOLD }, { ...BUY }] }, PICKS3);
  const r0 = await runResearch(llm0, { ...base(), insp: inspFake({}) }, io());
  assert.equal(llm0.calls.filter(c => c === 'ZEN').length, 3); assert.equal(r0.extras[0]?.market, 'KRW-CCC');
  // 실전: 2등을 다인이 거름 → 3등 안 봄 · 1등은 그대로 삼
  const llm = fakeLLM({ ZEN: [ZEN('BUY'), ZEN('BUY'), ZEN('BUY')], BLITZ: [PLAN, PLAN, PLAN], ACE: [{ ...BUY }, { ...BUY }] }, PICKS3);
  const r = await runResearch(llm, { ...base(), insp: inspFake({ 'KRW-BBB': { live: true, act: 'N' } }) }, io());
  assert.equal(llm.calls.filter(c => c === 'ZEN').length, 2); assert.equal(aceReqs(llm).length, 1);
  assert.equal(r.market, 'KRW-AAA'); assert.equal(r.decision, 'BUY'); assert.equal(r.extras.length, 0);
  assert.equal(r.others.find(x => x.market === 'KRW-BBB').reason, 'insp');
});

// ── 엔진: 진짜 다인 (🧮 규칙 · 상태) ───────────────────────────────────────────
const R = (id, metric, op, thr, side, contrast, t) => ({ id, metric, op, thr, side, contrast, t, n: 40, mean: 0 });
const CAL = { pv: 1, at: Date.now() - 10 * DAY, nAbove: 200, rules: [R('r15_hi', 'r15', '>=', 1, 'con', -0.6, -3.5), R('valX_lo', 'valX', '<=', 0.8, 'con', -0.3, -2.1), R('rr_hi', 'rr', '>=', 1.5, 'pro', 0.5, 3)] };
const liveState = (mode = 'live') => S.save(I.INSP_KEY, { pv: 1, calPv: 1, at: Date.now() - 5 * DAY, w: { go: 1, room: 1, top: 1, fake: 1 }, mode, since: Date.now() - DAY, looks: 2, day: I.kstDay(Date.now()), hist: [] });
const cfgE = { mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, confirmEntry: false, chaseWait: false, driftWait: false, inspectPanel: 'auto', timingProbe: true };
async function engine(o = {}) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(`${a}|${t}`) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', ...cfgE, ...o });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0; e.st.recentNo = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.api = { ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: 1000, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })), candles: async () => [], orderbook: async () => [], warnings: async () => [] };
  return { e, said };
}
const epick = (m, sf) => ({ market: m, name: m === 'KRW-AAA' ? '에이' : '비', seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7, weather: { tier: 'clear', mult: 1, word: '맑음', pctile: 20, hours: 70 } }, sf: { m5: { atrPct: 0.4 }, ...sf }, f: { atrPct: 1 } });
const eres = (p, o = {}) => ({ market: p.market, name: p.name, regime: 'risk_on', decision: 'BUY', reason: 'ace', pick: p, plan: { stop_price: 993, target_price: 1012 }, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: 90 }, zen: { verdict: 'BUY', thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {}, ...o });

test('🔍 inspPre (진짜 다인): 그림자 → 말만 · 실전 → 🪝 대기 한 줄 (깊이) · ⚙ 끔 → 조용 · 기록·매수 때 같은 판정 객체', async () => {
  mem.clear(); S.save(N.CAL_KEY, CAL); liveState('shadow');
  const p = epick('KRW-AAA', { ret15m: 2 }), snap = { at: '2026-12-20T03:00:00.000Z', picks: [p], market: {} }, b = { market: 'KRW-AAA', name: '에이', parts: {} };
  const { e } = await engine();
  const sh = e.inspPre(b, snap, { px: 1000, stop: 993 });
  assert.equal(sh.live, false); assert.equal(sh.ip.v, 'W'); assert.equal(sh.aceLine, '');
  assert.match(sh.line, /^🔍 에이 감사: 🚀 — · 💰 — · 🏔 안 사기 1 · 🎭 — → 🪝 대기 \(그림자: 기록만\)$/);
  assert.equal(e.inspPre(b, snap).ip, sh.ip, '같은 회의 · 같은 코인 → 같은 판정 객체');
  // 실전 (⚙ 자동 · ⚡스캘핑 · 같은 버전): 🪝 대기 → 승우에게 깊이 한 줄
  mem.clear(); S.save(N.CAL_KEY, CAL); liveState();
  const { e: e2 } = await engine();
  const lv = e2.inspPre(b, snap, { px: 1000, stop: 993 });
  assert.equal(lv.live, true); assert.equal(lv.act, 'W');
  assert.match(lv.aceLine, /^🔍 감사관 다인: 바로 사지 말고 약 0\.35% 아래 🪝 대기 \(주장 15분 등락 1% 이상 \(지금 2%\)\)$/);
  assert.match(lv.line, /→ 🪝 대기 · 승우에게 전함$/);
  // 🪝 대기를 못 거는 경우(이미 들고 있음) → 매수 직전처럼 안 사기
  const { e: e3 } = await engine(); e3.st.positions = [{ market: 'KRW-AAA', mode: 'dry', qty: 1, entry: 1000 }];
  const nw = e3.inspPre(b, { ...snap }, { px: 1000, stop: 993 });
  assert.equal(nw.act, 'N'); assert.match(nw.line, /안 사기 · 승우 결재 전에 거름 \(🪝 대기를 못 걸어 안 사기\)/);
  // ⚙ 끔 → 조용 (예전 그대로)
  const { e: e4 } = await engine({ inspectPanel: 'off' });
  assert.equal(e4.inspPre(b, snap), null);
  // ⚙ 그림자만 → 증명돼도 그림자
  const { e: e5 } = await engine({ inspectPanel: 'shadow' });
  assert.equal(e5.inspPre(b, { ...snap }).live, false);
  // 기록 단계: 회의 중 판정 객체 그대로 (a:1 은 그 객체에 붙음) · 묶음은 한 번 쓰고 버림
  const res = eres(p, { ip: lv.ip, ipd: lv.r });
  const ipOf = e2.inspPrep(res, snap, Date.now(), () => ({}));
  const got = ipOf({ market: 'KRW-AAA', parts: {} });
  assert.equal(got.ip, lv.ip, '기록 = 회의 중 판정 (같은 객체)'); assert.equal(res.ip, lv.ip); assert.equal(lv.ip.a, 1, '회의실 매수 표시');
  assert.equal(e2.inspM, null);
  // 매수 때 거부권도 같은 객체 → 🪝 눌림 대기 (승우가 🪝 대기 한 줄을 듣고도 매수하면 매수 때 지킴)
  assert.equal(await e2.propose(res), 'buy');
  assert.equal(e2.st.pending.dip.ip, 1); assert.equal(e2.st.positions.length, 0, '바로 안 삼');
});

test('🔍 기록: 승우 결재 전에 거른 줄은 x(회의실 매수 모름) · 표본 감사 줄은 au + 승우 판단대로 a · 증명 묶음엔 아는 줄만', async () => {
  mem.clear(); S.save(N.CAL_KEY, CAL); liveState();
  const pa = epick('KRW-AAA', { ret15m: 0 }), pb = epick('KRW-BBB', { ret15m: 0 });
  const snap = { at: '2026-12-20T03:00:00.000Z', picks: [pa, pb], market: {} };
  const { e } = await engine();
  const tb = m => ({ market: m, parts: {}, rk: { valX: 0.5 } });
  const x1 = e.inspPre({ market: 'KRW-AAA', name: '에이', parts: {} }, snap), x2 = e.inspPre({ market: 'KRW-BBB', name: '비', parts: {} }, snap);
  const res = { ...eres(pa, { decision: 'HOLD', reason: 'insp', ace: undefined, ip: x1.ip }), others: [eres(pb, { decision: 'HOLD', reason: 'insp', ip: x2.ip, ace: { decision: 'BUY', confidence: 90 } })] };
  const ipOf = e.inspPrep(res, snap, Date.now(), () => ({}));
  const a = ipOf(tb('KRW-AAA')).ip, b = ipOf(tb('KRW-BBB')).ip;
  assert.equal(a.x, 1); assert.equal(a.a, undefined); assert.equal(a.au, undefined);
  assert.equal(b.au, 1); assert.equal(b.a, 1); assert.equal(b.x, undefined);
  // 증명 묶음(roomRows)은 회의실 판단을 아는 줄만: x 줄은 a 가 없어 빠짐
  const row = (ip, xr, t) => ({ src: 'TEAM', at: new Date(t).toISOString(), market: 'KRW-' + t, total: 5, need: 1, xr, ip });
  const rows = I.roomRows([row({ ...a, v: 'N' }, -1, Date.now() - 3 * DAY), row({ ...b, v: 'N' }, -1, Date.now() - 2 * DAY)], 1);
  assert.equal(rows.length, 1); assert.equal(rows[0].p.ip.au, 1);
  // 카드: '같은 결론'에서 x 줄을 빼고, 거른 후보 수를 따로 보여 줌
  const list = [row({ ...a, v: 'N', pv: 1 }, -1, Date.now() - 3 * DAY), row({ ...b, v: 'N', pv: 1 }, -1, Date.now() - 2 * DAY)];
  const html = I.inspCard(list, { inspectPanel: 'auto', style: 'scalp' }, Date.now());
  assert.match(html, /회의실과 같은 결론 0% \(1건\) · 회의실이 살 1건 중 다인 안 사기 1건/); assert.match(html, /승우 결재 전에 거른 후보 2건 \(🎲 표본 감사 1건/);
  assert.doesNotMatch(html, /undefined|NaN/);
});

test('🎲 표본 감사 고르기: 회의·코인마다 늘 같은 답 · 약 4개 중 1개', () => {
  assert.equal(I.auditPick('2026-12-20T03:00:00.000Z', 'KRW-AAA'), I.auditPick('2026-12-20T03:00:00.000Z', 'KRW-AAA'));
  let n = 0; const T = 4000;
  for (let i = 0; i < T; i++) if (I.auditPick(new Date(Date.UTC(2026, 11, 1) + i * 900e3).toISOString(), `KRW-C${i % 37}`)) n++;
  assert.ok(n / T > 0.2 && n / T < 0.3, String(n / T));
});

test('💰 엔진: 다인이 거른 회의는 안 삼 · 결과 insp · 30분 다시 안 봄 · ⏱ 맛보기·재회의 없음', async () => {
  mem.clear(); S.save(N.CAL_KEY, CAL); liveState();
  const { e } = await engine();
  const pa = epick('KRW-AAA', {}), pb = epick('KRW-BBB', {});
  // 1순위(도현 관망 · 타이밍 · ⭐) + 2순위(다인이 거름) → 예전엔 2순위 승우 매수면 맛보기가 없었음 → 맛보기 안 함
  const zh = { verdict: 'HOLD', risk_codes: ['chasing_top'], conviction: 60 };
  const r1 = eres(pa, { decision: 'HOLD', reason: 'zen', zen: zh, ace: undefined, strong: true });
  const main = eres(pb, { decision: 'HOLD', reason: 'insp', ace: undefined, others: [r1], board: [{ market: 'KRW-AAA', name: '에이', total: 9 }, { market: 'KRW-BBB', name: '비', total: 8 }] });
  const t0 = { ...r1, others: [] };
  assert.equal(e.timingPick(t0), t0, '거른 후보가 없으면 예전처럼 맛보기 후보');
  assert.equal(e.timingPick(main), null);
  assert.equal(e.timingPick({ ...r1, decision: 'HOLD', reason: 'ace', ace: { decision: 'HOLD', risk_codes: ['chasing_top'] }, insp: { live: true, act: 'W' }, others: [] }), null, '다인 실전 🪝 대기 후보는 지금 맛보기 안 함');
  const out = await e.buyStep(main, 'm1', null);
  assert.equal(out, 'insp'); assert.equal(e.st.positions.length, 0); assert.equal(e.st.pending, null);
  assert.equal(S.load('outcomes', []).at(-1).reason, 'insp');
  assert.equal(e.st.recentNo['KRW-BBB'].code, 'insp'); assert.equal(e.st.recentNo['KRW-BBB'].pass, false);
  // 재회의: 거른 코인이 1등이면 예약 안 함
  e.starOn = () => true; e.st.reMeet = null;
  const top = eres(pa, { decision: 'HOLD', reason: 'insp', ace: undefined, zen: { verdict: 'BUY' }, board: [{ market: 'KRW-AAA', name: '에이', total: 9 }], regime: 'risk_on', others: [] });
  e.planReMeet(top, 'insp'); assert.equal(e.st.reMeet, null);
  assert.equal(J.OUTCOME_LABEL.insp[0], '🔍 감사관 거부');
});

test('🧾 다인은 AI 직원이 아님: 동료 명단·AI 호출·성적표·비용표에 없음 · 콘솔 역할 감사관 · 화면 연결', async () => {
  assert.deepEqual(NAMES.INSP, ['다인', '감사관']);
  assert.doesNotMatch(rosterKo(), /INSP|다인/);
  const ag = read('js/agents.js'), main = read('js/main.js'), office = read('js/office.js'), idx = read('index.html');
  assert.doesNotMatch(ag, /who: 'INSP'/, '다인은 AI 를 안 부름');
  assert.match(ag, /INSP: '감사관'/);
  assert.match(main, /'WATCH', 'INSP', 'ACE', 'CHIEF'\]/, '직원 카드: 다인 다음 승우');
  assert.match(main, /k === 'INSP' \? '코드 · AI 0원'/);
  assert.match(office, /INSP: \{ kind: 'visor'/); assert.match(office, /INSP: \[214, 74\]/, '회의 자리');
  assert.match(idx, /<h2>🔍 감사관 다인 \(코드 · 0원\)<\/h2>/);
  assert.match(read('sw.js'), /^const V = 'pt-v168';$/m);
  // 점수판·직원 성적표 기록에 다인(INSP) 줄이 생기지 않음 (엔진 기록 단계는 TEAM 줄의 ip 로만)
  mem.clear(); S.save(N.CAL_KEY, CAL); liveState();
  const { e } = await engine();
  const p = epick('KRW-AAA', { ret15m: 2 }), snap = { at: 'x', picks: [p], market: {} };
  e.inspPre({ market: 'KRW-AAA', name: '에이', parts: {} }, snap);
  e.inspPrep(eres(p), snap)({ market: 'KRW-AAA', parts: {} });
  assert.ok(!J.preds().some(q => q.src === 'INSP'));
  assert.ok(!Object.keys(S.load('aicost', {})).some(d => JSON.stringify(S.load('aicost', {})[d]).includes('INSP')));
  assert.equal(J.agentStats().INSP, undefined); assert.equal(J.levels().INSP, undefined);
});
