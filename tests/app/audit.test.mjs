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
const { rosterKo, NAMES, shortLine } = await import('../../app/js/names.js');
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
      const items = picks.map((p, i) => ({ market: p.market, score: [2, 1.75, 1.5][i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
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
const BUY = { decision: 'BUY', confidence: 80, summary: '산다', premortem: '5분 거래대금 1배 아래면 실패' } /* 📏 v206 승우 이유에 숫자 */, HOLD = { decision: 'HOLD', confidence: 40, summary: '관망', risk_codes: ['sell_pressure'] };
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
  cfg: { ...S.DEFAULT_SETTINGS, dainPass: 'off' /* 🏅 v228.175 예전 다인 관망 그대로 */, wFloor: 'off', devil: 'off', scoreCenter: 'off' /* ⚖🗣 v228.x 끔 = 예전 합계·예전 결재 · ⚖ v228.x 영점 끔 */, aceMore: 'off' /* 👔 v228.111 승우 매수 늘리기 끔 = 예전 시험 */, stfPlan: 'off', codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 2, ...cfg }, snap: { picks: extra.picks || PICKS3.slice(0, 2), market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-20', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, ...(insp ? { insp } : {}), ...extra,
});
const io = () => { const said = [], busy = []; return { said, busy: (a, on) => busy.push([a, on]), say: (a, t) => said.push([a, t]), note() {}, recall: () => [], busyLog: busy }; };
const aceReqs = llm => llm.reqs.filter(q => q.who === 'ACE');
const noInspText = q => !/다인|감사관|🔍 감사/.test(JSON.stringify([q.system, q.shared, q.user]));

(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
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
  assert.equal(insp.seen[0][1].stage, 'pre', '🧭 v171: 토론 전에 먼저 물어봄 (그림자면 판정을 안 쓰고 말도 안 함)');
  const sc = insp.seen.find(([, x]) => x?.stop != null); assert.equal(sc[1].px, 1000); assert.equal(sc[1].stop, 980, '🪝 깊이용 가격·손절');
});

test('🔍 실전 안 사기: 승우 안 부름 · 결과 insp(관망) · 다음 순위·⭐ 추가 심사 없음 (불변식)', async () => {
  mem.clear();
  const insp = inspFake({ 'KRW-AAA': { live: true, act: 'N' } });
  const llm = fakeLLM({ ZEN: [ZEN('BUY'), ZEN('BUY')], BLITZ: [PLAN, PLAN], ACE: [{ ...BUY }, { ...BUY }] }, PICKS3.slice(0, 2));
  const o = io();
  const r = await runResearch(llm, ctx(insp, { extraOk: () => true, strongOn: true }), o);
  assert.equal(aceReqs(llm).length, 0, '승우 안 부름 (AI 0원)');
  assert.equal(r.market, 'KRW-AAA'); assert.equal(r.decision, 'HOLD'); assert.equal(r.reason, 'insp'); assert.equal(r.ace, undefined);
  assert.equal(llm.calls.filter(c => ['ZEN', 'BULL', 'BEAR', 'BLITZ'].includes(c)).length, 0, '🧭 v171: 토론 전에 거름 → 토론·도현·성안 안 부름 · 2순위도 심사 안 함');
  assert.equal(r.ipre, 1);
  assert.equal(r.others.length, 0); assert.equal(r.extras.length, 0); assert.equal(r.waits.length, 0);
  assert.match(r.notes['KRW-AAA'], /^🔍 다인 감사: 안 사기 \(사기 0\.2 vs 안 사기 1\) · 토론 전에 거름 \(토론·승우 안 부름\)$/);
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
  assert.equal(llm3.calls.filter(c => c === 'ZEN').length, 1); assert.equal(aceReqs(llm3).length, 0);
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
  assert.match(verdictLine(r, ctx()), /토론 전에 거름 · 🎲 표본 감사 회의 \(기록만 · 안 삼\): 승우 매수 · 매수 확신 80%$/); // 🎯 v214
  assert.equal(r.cf, 1, '🧭 v171: 표본 감사는 토론부터 회의 끝까지 기록만');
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
  assert.equal(llm.calls.filter(c => c === 'ZEN').length, 1, '🧭 v171: 2등은 토론 전에 거름'); assert.equal(aceReqs(llm).length, 1);
  assert.equal(r.market, 'KRW-AAA'); assert.equal(r.decision, 'BUY'); assert.equal(r.extras.length, 0);
  assert.equal(r.others.find(x => x.market === 'KRW-BBB').reason, 'insp');
});

// ── 엔진: 진짜 다인 (🧮 규칙 · 상태) ───────────────────────────────────────────
const R = (id, metric, op, thr, side, contrast, t) => ({ id, metric, op, thr, side, contrast, t, n: 40, mean: 0 });
const CAL = { pv: 1, at: Date.now() - 10 * DAY, nAbove: 200, rules: [R('r15_hi', 'r15', '>=', 1, 'con', -0.6, -3.5), R('valX_lo', 'valX', '<=', 0.8, 'con', -0.3, -2.1), R('rr_hi', 'rr', '>=', 1.5, 'pro', 0.5, 3)] };
const liveState = (mode = 'live') => S.save(I.INSP_KEY, { pv: 1, calPv: 1, at: Date.now() - 5 * DAY, w: { go: 1, room: 1, top: 1, fake: 1 }, mode, since: Date.now() - DAY, looks: 2, day: I.kstDay(Date.now()), hist: [] });
const cfgE = { mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, confirmEntry: false, chaseWait: false, driftWait: false, inspectPanel: 'auto', timingProbe: true, inspTerr: false }; // ⛔ v228.16 예전 막기 길 (입뺀 좁히기는 inspterr.test)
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
  assert.match(sh.line, /^🔍 에이 감사 → 🪝 대기 \(그림자: 기록만\) · 🚀 — · 💰 — · 🏔 안 사기 1 · 🎭 —$/);
  assert.equal(e.inspPre(b, snap).ip, sh.ip, '같은 회의 · 같은 코인 → 같은 판정 객체');
  // 실전 (⚙ 자동 · ⚡스캘핑 · 같은 버전): 🪝 대기 → 승우에게 깊이 한 줄
  mem.clear(); S.save(N.CAL_KEY, CAL); liveState();
  const { e: e2 } = await engine();
  const lv = e2.inspPre(b, snap, { px: 1000, stop: 993 });
  assert.equal(lv.live, true); assert.equal(lv.act, 'W');
  assert.match(lv.aceLine, /^🔍 감사관 다인: 바로 사지 말고 약 0\.35% 아래 🪝 대기 \(주장 15분 등락 1% 이상 \(지금 2%\)\)$/);
  assert.match(lv.line, /^🔍 에이 감사 → 🪝 대기 · 승우에게 전함 · /);
  // 🪝 대기를 못 거는 경우(이미 들고 있음) → 매수 직전처럼 안 사기
  const { e: e3 } = await engine(); e3.st.positions = [{ market: 'KRW-AAA', mode: 'dry', qty: 1, entry: 1000 }];
  const nw = e3.inspPre(b, { ...snap }, { px: 1000, stop: 993 });
  assert.equal(nw.act, 'N'); assert.match(nw.line, /→ 안 사기 · 승우 결재 전에 거름 .* · 🪝 대기를 못 걸어 안 사기$/);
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
  e.cfg.buyMore = 'off'; // 🚀 v228.219 예전 규칙 (켜면 ×0.5 로 삼 · v228219.test)
  const out = await e.buyStep(main, 'm1', null);
  assert.equal(out, 'insp'); assert.equal(e.st.positions.length, 0); assert.equal(e.st.pending, null);
  assert.equal(S.load('outcomes', []).at(-1).reason, 'insp');
  assert.equal(e.st.recentNo['KRW-BBB'].code, 'insp'); assert.equal(e.st.recentNo['KRW-BBB'].pass, false);
  // 재회의: 거른 코인이 1등이면 예약 안 함
  e.starOn = () => true; e.st.reMeet = null;
  const top = eres(pa, { decision: 'HOLD', reason: 'insp', ace: undefined, zen: { verdict: 'BUY' }, board: [{ market: 'KRW-AAA', name: '에이', total: 9 }], regime: 'risk_on', others: [] });
  e.planReMeet(top, 'insp'); assert.equal(e.st.reMeet, null);
  assert.equal(J.OUTCOME_LABEL.insp[0], '🔍 감사로 안 삼', '거부 + 다인 🪝 대기 가격 안 옴 (거부만은 아님)');
});

test('🧾 다인: 동료 명단·성적표엔 없음 · 📝 v229 매매 계획 AI(who INSP · 비용표엔 다인 몫) · 콘솔 역할 감사관·매매 계획 · 화면 연결', async () => {
  assert.deepEqual(NAMES.INSP, ['다인', '감사 · 계획 (코드)']); // 📝 v228.20 계획은 코드
  assert.doesNotMatch(rosterKo(), /INSP|다인/);
  const ag = read('js/agents.js'), main = read('js/main.js'), office = read('js/office.js'), idx = read('index.html');
  assert.match(ag, /who: 'INSP'/, '📝 v229 다인 계획은 AI');
  assert.match(ag, /INSP: '감사관 · 매매 계획/);
  assert.match(main, /'WATCH', 'INSP', 'ACE', 'CHIEF'\]/, '직원 카드: 다인 다음 승우');
  assert.match(main, /k === 'INSP' \? \(engine\.cfg\?\.dainAi === true \? `감사 코드 · 계획 AI 오늘[^`]*` : `감사·계획 코드 · AI 0원/); // 📝 v228.20
  assert.match(office, /INSP: \{ kind: 'visor'/); assert.match(office, /INSP: \[214, 74\]/, '회의 자리');
  assert.match(idx, /<h2>🔍 감사관 다인 \(코드 · 0원\)<\/h2>/);
  assert.match(read('sw.js'), /^const V = 'pt-v228.279';$/m);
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

// ── v168 검사 결과 반영 ────────────────────────────────────────────────────────
const WAITP = { wait_price: 990, stop_price: 980, target_price: 1030, rationale: '', summary: '대기' };
const HOLDT = { decision: 'HOLD', confidence: 40, summary: '관망', risk_codes: ['chasing_top'] };
const ZENT = () => ({ ...ZEN('HOLD'), risk_codes: ['chasing_top'] });
const bubble = t => (t.length > 64 ? t.slice(0, 62) + '…' : t); // office.js 말풍선 자르기와 같음
const shown = t => shortLine(t) || t; // 콘솔 접힌 줄

test('🪝 실전 대기 한 줄 뒤 승우 관망(타이밍 이유): 대기 작전(성안 AI)·재회의 없음 · 그림자·사기면 예전처럼 작전', async () => {
  mem.clear();
  const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN, WAITP], ACE: [{ ...HOLDT }] }, PICKS3.slice(0, 1));
  const r = await runResearch(llm, ctx(inspFake({ 'KRW-AAA': { live: true, act: 'W' } }), { picks: PICKS3.slice(0, 1), willReMeet: () => false }), io());
  assert.equal(r.reason, 'ace'); assert.equal(r.decision, 'HOLD'); assert.deepEqual(r.insp, { act: 'W', live: true });
  assert.equal(llm.calls.filter(c => c === 'BLITZ').length, 1, '계획만 · 대기 작전 AI 안 부름'); assert.equal(r.wait, null); assert.equal(r.waits.length, 0);
  for (const s of [{ live: true, act: 'B' }, { live: false, act: 'W' }]) { // 대조: 예전과 같은 길은 그대로 작전을 세움
    const l2 = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN, WAITP], ACE: [{ ...HOLDT }] }, PICKS3.slice(0, 1));
    const r2 = await runResearch(l2, ctx(inspFake({ 'KRW-AAA': s }), { picks: PICKS3.slice(0, 1), willReMeet: () => false }), io());
    assert.equal(l2.calls.filter(c => c === 'BLITZ').length, 2, JSON.stringify(s)); assert.ok(r2.wait, JSON.stringify(s));
  }
  // 엔진: 그 코인은 재회의 예약 안 함 (재회의 = 승우 AI 회의 한 번 더)
  S.save(N.CAL_KEY, CAL); liveState();
  const { e } = await engine(); e.starOn = () => true;
  const mk = o => eres(epick('KRW-AAA', {}), { decision: 'HOLD', reason: 'ace', ace: { decision: 'HOLD', confidence: 60, risk_codes: ['chasing_top'] }, zen: { verdict: 'BUY' }, board: [{ market: 'KRW-AAA', name: '에이', total: 9 }], regime: 'risk_on', others: [], ...o });
  e.st.reMeet = null; e.planReMeet(mk({ insp: { act: 'W', live: true } }), 'ace'); assert.equal(e.st.reMeet, null, '다인 🪝 대기 뒤 관망 → 재회의 없음');
  e.st.reMeet = null; e.st.reMeetDone = {}; e.planReMeet(mk({}), 'ace'); assert.equal(e.st.reMeet?.market, 'KRW-AAA', '대조: 예전 관망은 재회의');
});

test('🔍 도현이 멈춘 후보도 다인이 감사: 그림자면 말만(예전 그대로) · 실전 안 사기·🪝 대기면 대기 작전·⏱ 맛보기·재회의 없음 · 다음 순위는 예전처럼', async () => {
  mem.clear();
  // 그림자: 도현 관망 후보마다 다인 한 줄(그림자 표시) · 대기 작전은 예전처럼 (AI 지시문엔 감사 줄 없음)
  const ins = inspFake({ 'KRW-AAA': { live: false, act: 'N' }, 'KRW-BBB': { live: false, act: 'B' } });
  const llm = fakeLLM({ ZEN: [ZENT(), ZEN('HOLD')], BLITZ: [WAITP] }, PICKS3.slice(0, 2));
  const o = io();
  const r = await runResearch(llm, ctx(ins, { willReMeet: () => false }, { zenCheck: false }), o);
  const lines = o.said.filter(([a]) => a === 'INSP').map(x => x[1]);
  assert.equal(lines.length, 2, JSON.stringify(o.said)); assert.ok(lines.every(t => /\(그림자: 기록만\)$/.test(t)));
  assert.deepEqual(ins.seen.filter(([, x]) => x.done).map(([m, x]) => [m, x.done]), [['KRW-AAA', '도현 관망'], ['KRW-BBB', '도현 관망']]);
  assert.equal(r.reason, 'zen'); assert.ok(r.wait, '그림자면 대기 작전 예전 그대로'); assert.equal(r.ip, ins.ips['KRW-AAA'], '같은 판정 객체');
  for (const q of llm.reqs) assert.ok(noInspText(q), q.who);
  // 🧭 v171 실전 안 사기: 토론 전에 거름 → 도현·대기 작전(성안 AI) 안 부름 · 그 회의는 거기서 멈춤 (예전보다 심사·AI가 늘지 않음)
  const l2 = fakeLLM({ ZEN: [ZENT(), ZEN('BUY')], BLITZ: [PLAN, WAITP], ACE: [{ ...BUY }] }, PICKS3.slice(0, 2));
  const r2 = await runResearch(l2, ctx(inspFake({ 'KRW-AAA': { live: true, act: 'N' } }), { willReMeet: () => false }, { zenCheck: false }), io());
  assert.equal(l2.calls.filter(c => c === 'ZEN').length, 0); assert.equal(l2.calls.filter(c => c === 'BLITZ').length, 0, '대기 작전 없음');
  assert.equal(r2.market, 'KRW-AAA'); assert.equal(r2.reason, 'insp'); assert.equal(r2.wait, null); assert.deepEqual(r2.insp, { act: 'N', live: true });
  // 🪝 대기(실전)는 토론으로 가지만 도현이 멈추면 대기 작전 없음 · 다음 순위는 예전처럼 · 다인은 한 번만 말함
  const l3 = fakeLLM({ ZEN: [ZENT(), ZEN('BUY')], BLITZ: [PLAN, WAITP], ACE: [{ ...BUY }] }, PICKS3.slice(0, 2));
  const o3 = io();
  const r3 = await runResearch(l3, ctx(inspFake({ 'KRW-AAA': { live: true, act: 'W' } }), { willReMeet: () => false }, { zenCheck: false }), o3);
  assert.equal(l3.calls.filter(c => c === 'ZEN').length, 2, '2순위 심사 (예전과 같음)'); assert.equal(l3.calls.filter(c => c === 'BLITZ').length, 1, '1순위 대기 작전 없음');
  assert.equal(r3.market, 'KRW-BBB'); const a3 = r3.others.find(x => x.market === 'KRW-AAA');
  assert.equal(a3.reason, 'zen'); assert.equal(a3.wait, null); assert.deepEqual(a3.insp, { act: 'W', live: true });
  assert.equal(o3.said.filter(([a, t]) => a === 'INSP' && /에이 감사/.test(t)).length, 1, '에이 감사 한 줄만 (토론 전)');
  // 엔진: 기록 때 붙은 실전 판정(r.ip)만 있어도 ⏱ 맛보기·재회의 안 함 (맛보기·대기 작전은 매수 직전 거부권을 안 거침)
  S.save(N.CAL_KEY, CAL); liveState();
  const { e } = await engine(); e.starOn = () => true;
  const zh = { verdict: 'HOLD', risk_codes: ['chasing_top'], conviction: 60 };
  const mk = ip => eres(epick('KRW-AAA', {}), { decision: 'HOLD', reason: 'zen', zen: zh, ace: undefined, strong: true, others: [], board: [{ market: 'KRW-AAA', name: '에이', total: 9 }], regime: 'risk_on', ...(ip ? { ip } : {}) });
  for (const v of ['N', 'W']) {
    const x = mk({ v, P: 0, C: 1, pv: 1 });
    assert.equal(e.timingPick(x), null, v); assert.equal(e.inspHeld(x), true, v);
    e.st.reMeet = null; e.st.reMeetDone = {}; e.planReMeet(x, 'zen'); assert.equal(e.st.reMeet, null, v);
  }
  const ok = mk({ v: 'B', P: 0, C: 0, pv: 1 }); assert.equal(e.timingPick(ok), ok, '통과면 예전처럼 맛보기 후보');
  e.st.reMeet = null; e.st.reMeetDone = {}; e.planReMeet(ok, 'zen'); assert.equal(e.st.reMeet?.market, 'KRW-AAA');
  liveState('shadow'); e.st.reMeet = null; const sh = mk({ v: 'N', P: 0, C: 1, pv: 1 });
  assert.equal(e.timingPick(sh), sh, '그림자면 예전 그대로'); assert.equal(e.inspHeld(sh), false);
});

test('🚩 선발대: 증명된 안 사기·🪝 대기 코인엔 안 보냄 (선발대는 다인 감사 전에 사서 거부권을 비켜 갔음) · 그림자·사기면 예전 그대로', async () => {
  for (const [s, want] of [[{ live: true, act: 'N' }, 0], [{ live: true, act: 'W' }, 0], [{ live: false, act: 'N' }, 1], [{ live: true, act: 'B' }, 1], [null, 1]]) {
    mem.clear();
    const sent = [];
    const ins = inspFake(s ? { 'KRW-AAA': s } : {});
    const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS3.slice(0, 1));
    const o = io();
    await runResearch(llm, ctx(ins, { picks: PICKS3.slice(0, 1), strongOn: true, scout: async p => { sent.push(p.market); } }, { style: 'scalp' }), o);
    assert.equal(sent.length, want, JSON.stringify(s));
    if (!want && s.act === 'W') assert.ok(o.said.some(([a, t]) => a === 'INSP' && /🚩 선발대.*안 보냅니다/.test(t)), JSON.stringify(o.said));
    if (!want && s.act === 'N') assert.equal(llm.calls.filter(c => c === 'ZEN').length, 0, '🧭 v171: 토론 전에 거름 (선발대·토론 없음)');
    if (s?.live && s.act !== 'B') assert.equal(new Set(ins.seen.map(([m]) => m)).size, 1);
  }
});

test('🔍 다인 한 줄: 판정·그림자 표시가 맨 앞 (말풍선 64자·콘솔 70자로 잘려도 남음) · 아무도 말 안 한 사기 한 줄은 "사는 근거 아님"', async () => {
  mem.clear(); S.save(N.CAL_KEY, CAL); liveState('shadow');
  const p = epick('KRW-AAA', { ret15m: 2 }), snap = { at: '2026-12-20T03:00:00.000Z', picks: [p], market: {} };
  const b = { market: 'KRW-AAA', name: '아주아주긴이름의코인토큰', parts: {} };
  const { e } = await engine();
  const sh = e.inspPre(b, snap, { px: 1000, stop: 993 });
  assert.match(sh.line, /^🔍 아주아주긴이름의코인토큰 감사 → 🪝 대기 \(그림자: 기록만\) · 🚀 — · 💰 — · 🏔 안 사기 1 · 🎭 —$/);
  assert.ok(sh.line.length > 64, '긴 줄이라 잘림');
  for (const t of [bubble(sh.line), shown(sh.line)]) { assert.match(t, /→ 🪝 대기/); assert.match(t, /그림자/); }
  // 실전 안 사기 (🪝 대기를 못 걸어) · 승우 결재 전에 거름 · 그것도 앞쪽에
  mem.clear(); S.save(N.CAL_KEY, CAL); liveState();
  const { e: e2 } = await engine(); e2.st.positions = [{ market: 'KRW-AAA', mode: 'dry', qty: 1, entry: 1000 }];
  const lv = e2.inspPre(b, { ...snap }, { px: 1000, stop: 993 });
  assert.equal(lv.act, 'N');
  for (const t of [bubble(lv.line), shown(lv.line)]) assert.match(t, /→ 안 사기 · 승우 결재 전에 거름/);
  assert.match(lv.line, /🪝 대기를 못 걸어 안 사기$/);
  // 도현이 멈춘 후보: 승우 줄·표본 감사 없음
  const { e: e3 } = await engine();
  const dz = e3.inspPre(b, { ...snap }, { px: 1000, done: '도현 관망' });
  assert.equal(dz.aceLine, ''); assert.equal(dz.audit, false); assert.match(dz.line, /→ 🪝 대기 · 도현 관망 후보 · 대기 작전·맛보기 안 함/);
  // 사기 (아무 검사원도 말 안 함): 승우에게 "통과"를 추천처럼 안 보이게
  const q = epick('KRW-AAA', { ret15m: 0.7 }), qs = { at: 'q', picks: [q], market: {} };
  const { e: e4 } = await engine();
  const bq = e4.inspPre({ market: 'KRW-AAA', name: '에이', parts: {} }, qs);
  assert.equal(bq.act, 'B'); assert.equal(bq.live, true);
  assert.equal(bq.aceLine, '🔍 감사관 다인: 통과 (사기 0 vs 안 사기 0 · 검사원 넷 다 특이 신호 없음, 사는 근거는 아님)');
  assert.match(bq.line, /^🔍 에이 감사 → 통과 · 승우에게 전함 · 🚀 — · 💰 — · 🏔 — · 🎭 —$/);
});

test('🧯 오류 이름: 다인(코드 0원) 단계 뒤 오류를 다인 탓으로 안 돌림 · 다인 일 수 줄은 "감사로 안 삼"', async () => {
  const { e } = await engine();
  e.stageWho = 'BLITZ'; e.stageBusy('INSP', true); assert.equal(e.stageWho, 'BLITZ');
  e.stageBusy('INSP', false); e.stageBusy('ACE', true); assert.equal(e.stageWho, 'ACE');
  assert.match(read('js/jobs.js'), /🔍 감사로 안 삼 \$\{o\}번 \(거부 · 🪝 대기 가격 안 옴\)/);
});
