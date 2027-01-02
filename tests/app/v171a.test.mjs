// 🧭 v171: 도현 2 (증명된 다인은 토론 전에) · 🌫 회색 구간 · 🔁 같은 몰림 한 번만 · 🧭 서진 장면 근거
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
Object.assign(S.DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
const N = await import('../../app/js/numbers.js');
const I = await import('../../app/js/inspect.js');
const J = await import('../../app/js/journal.js');
const SB = await import('../../app/js/scorebar.js');
const CC = await import('../../app/js/codecrew.js');
const { runResearch, verdictLine, inspStop } = await import('../../app/js/agents.js');
const read = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');
const DAY = 86400e3;

// ── 가짜 회의 (audit.test.mjs 와 같은 모양) ─────────────────────────────────────
const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null });
const PICKS3 = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000), pick('KRW-CCC', '씨씨', 3000)];
function fakeLLM(script, picks, sc = [2, 1.75, 1.5], regime = 'risk_on') {
  const calls = [], reqs = [];
  return {
    calls, reqs,
    async ask(q) {
      const { who } = q;
      calls.push(who); reqs.push(q);
      const items = picks.map((p, i) => ({ market: p.market, score: sc[i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
      let j;
      if (who === 'VIBE') j = { regime, summary: '좋음', evidence: [] };
      else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
      else if (who === 'BULL' || who === 'BEAR') return { text: `${who} 의견`, json: null };
      else j = script[who].shift();
      return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
    },
  };
}
const ZEN = v => ({ verdict: v, conviction: 60, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: v === 'BUY' ? [] : ['sell_pressure'] });
const ZENT = () => ({ ...ZEN('HOLD'), risk_codes: ['chasing_top'] });
const PLAN = { stop_price: 980, target_price: 1030, size_pct: 50, rationale: '', summary: '계획' };
const WAITP = { wait_price: 990, stop_price: 975, target_price: 1020, rationale: '', summary: '대기' };
const BUY = { decision: 'BUY', confidence: 80, summary: '산다', premortem: '5분 거래대금 1배 아래면 실패' } /* 📏 v206 승우 이유에 숫자 */, HOLD = { decision: 'HOLD', confidence: 40, summary: '관망', risk_codes: ['chasing_top'] };
function inspFake(spec) {
  const ips = {}, seen = [];
  const f = (b, o) => {
    seen.push([b.market, o]);
    const s = spec[b.market]; if (!s) return null;
    const ip = ips[b.market] || (ips[b.market] = { v: s.act === 'B' ? 'B' : s.act, P: 0.2, C: 1, pv: 1 });
    const aceLine = !s.live || s.act === 'N' ? '' : s.act === 'B' ? '🔍 감사관 다인: 통과 (사기 0.2 vs 안 사기 1)' : '🔍 감사관 다인: 바로 사지 말고 약 0.35% 아래 🪝 대기 (주장 —)';
    return { ip, r: { by: [] }, live: !!s.live, act: s.act, audit: !!s.audit, line: `🔍 ${b.name} 감사 → ${s.act}${s.live ? (o?.stage === 'pre' ? ' · 토론 전' : '') : ' (그림자: 기록만)'}`, aceLine, note: { summary: 'x', sections: [] } };
  };
  return Object.assign(f, { ips, seen });
}
const ctx = (insp, extra = {}, cfg = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, barLow: 'off', stfPlan: 'off', codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 2, ...cfg }, snap: { picks: extra.picks || PICKS3.slice(0, 2), market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-20', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, ...(insp ? { insp } : {}), ...extra,
});
const io = () => { const said = [], busy = []; return { said, busy: (a, on) => busy.push([a, on]), say: (a, t) => said.push([a, t]), note() {}, recall: () => [], busyLog: busy }; };
const cnt = (llm, ...who) => llm.calls.filter(c => who.includes(c)).length;

// ── (A) 도현 2 ───────────────────────────────────────────────────────────────
test('🧭 (A) 증명된 다인 안 사기 → 토론 전에 거름: 강혁·동헌·도현·성안·리스크 팀·승우·🚩 선발대 다 안 부름 · 결과 insp · 다인 말이 회의 첫 판정', async () => {
  mem.clear();
  const sent = [], ins = inspFake({ 'KRW-AAA': { live: true, act: 'N' } });
  const llm = fakeLLM({ ZEN: [ZEN('BUY'), ZEN('BUY')], BLITZ: [PLAN, PLAN], ACE: [{ ...BUY }, { ...BUY }] }, PICKS3.slice(0, 2), [7, 1.75]);
  const o = io();
  const r = await runResearch(llm, ctx(ins, { strongOn: true, extraOk: () => true, scout: async p => { sent.push(p.market); } }, { riskTeam: true, codeCrew: true }), o);
  assert.equal(cnt(llm, 'BULL', 'BEAR', 'ZEN', 'BLITZ', 'ACE', 'AGGR', 'NEUT', 'CONS'), 0, llm.calls.join(','));
  assert.equal(sent.length, 0, '선발대 안 보냄');
  assert.equal(r.reason, 'insp'); assert.equal(r.decision, 'HOLD'); assert.equal(r.ipre, 1); assert.equal(r.wait, null); assert.equal(r.market, 'KRW-AAA');
  assert.equal(r.others.length, 0, '다음 순위 심사 안 함 (불변식)'); assert.equal(r.extras.length, 0);
  assert.equal(ins.seen.length, 1); assert.equal(ins.seen[0][1].stage, 'pre');
  const lines = o.said.filter(([a]) => a === 'INSP');
  assert.equal(lines.length, 1); assert.match(lines[0][1], /^🔍 에이 감사 → N/);
  assert.match(verdictLine(r, ctx()), /토론 전에 거름 \(토론·승우 안 부름\)$/);
  assert.equal(inspStop(r, ctx()), true);
});

test('🧭 (A) 🎲 표본 감사: 같은 FNV 표본이면 회의를 끝까지 하되 기록만 (cf) · 안 삼 · 대기 작전·선발대 없음 · 다인은 한 번만 말함', async () => {
  mem.clear();
  const sent = [];
  // 도현까지 가서 승우 매수 → 결론은 insp (기록만)
  const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS3.slice(0, 2), [7, 1.75]);
  const o = io();
  const r = await runResearch(llm, ctx(inspFake({ 'KRW-AAA': { live: true, act: 'N', audit: true } }), { strongOn: true, scout: async p => { sent.push(p.market); } }), o);
  assert.equal(cnt(llm, 'BULL'), 1); assert.equal(cnt(llm, 'ZEN'), 1); assert.equal(cnt(llm, 'ACE'), 1);
  assert.equal(sent.length, 0, '선발대 안 보냄');
  assert.equal(r.reason, 'insp'); assert.equal(r.decision, 'HOLD'); assert.equal(r.cf, 1); assert.equal(r.ace.decision, 'BUY');
  assert.deepEqual(r.insp, { act: 'N', live: true, audit: 1 });
  assert.ok(!/다인/.test(llm.reqs.find(q => q.who === 'ACE').user), '승우 지시문엔 다인 줄 없음 (예전 표본 감사처럼)');
  assert.equal(o.said.filter(([a, t]) => a === 'INSP' && /감사 →/.test(t)).length, 1);
  assert.ok(o.said.some(([a, t]) => a === 'ACE' && /^🎲 표본 감사 \(기록만 · 안 삼\)/.test(t)));
  assert.match(verdictLine(r, ctx()), /🎲 표본 감사 회의 \(기록만 · 안 삼\): 승우 매수 · 매수 확신 80%$/); // 🎯 v214
  // 도현 관망(타이밍)이어도 대기 작전을 안 세움 · 결론 insp
  const l2 = fakeLLM({ ZEN: [ZENT()], BLITZ: [WAITP] }, PICKS3.slice(0, 2));
  const r2 = await runResearch(l2, ctx(inspFake({ 'KRW-AAA': { live: true, act: 'N', audit: true } }), { willReMeet: () => false }, { zenCheck: false }), io());
  assert.equal(r2.reason, 'insp'); assert.equal(r2.cf, 1); assert.equal(r2.wait, null); assert.equal(cnt(l2, 'BLITZ'), 0, '성안 대기 작전 안 부름');
  assert.match(verdictLine(r2, ctx()), /표본 감사 회의 \(기록만 · 안 삼\): 다인 관망$/);
  // 승우 관망(타이밍)이어도 대기 작전 없음
  const l3 = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN, WAITP], ACE: [{ ...HOLD }] }, PICKS3.slice(0, 2));
  const r3 = await runResearch(l3, ctx(inspFake({ 'KRW-AAA': { live: true, act: 'N', audit: true } }), { willReMeet: () => false }), io());
  assert.equal(r3.reason, 'insp'); assert.equal(r3.wait, null); assert.equal(cnt(l3, 'BLITZ'), 1, '계획만');
});

test('🧭 (A) 증명된 통과·🪝 대기 → 보통 회의 · 다인은 토론 전에 한 번만 말함 · 승우 한 줄은 그대로 · 그림자는 예전 자리(리스크 팀 다음)', async () => {
  for (const act of ['B', 'W']) {
    mem.clear();
    const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS3.slice(0, 2));
    const o = io();
    const r = await runResearch(llm, ctx(inspFake({ 'KRW-AAA': { live: true, act } })), o);
    assert.equal(r.reason, 'ace', act); assert.equal(r.decision, 'BUY', act);
    const said = o.said.filter(x => !/^(🗂|▶)/u.test(x[1])).map(x => x[0]); // 🗂 v228.18 회의 머리·후보 줄(말만)은 빼고 순서를 봄
    assert.equal(said.filter(a => a === 'INSP').length, 1, act);
    assert.ok(said.indexOf('INSP') < said.indexOf('ZEN'), `${act}: 토론 전에 말함 ${said.join(',')}`);
    assert.match(llm.reqs.find(q => q.who === 'ACE').user, /🔍 감사관 다인: /, act);
  }
  mem.clear();
  const o = io();
  await runResearch(fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS3.slice(0, 2)), ctx(inspFake({ 'KRW-AAA': { live: false, act: 'N' } })), o);
  const said = o.said.map(x => x[0]);
  assert.equal(said.filter(a => a === 'INSP').length, 1);
  assert.ok(said.indexOf('BLITZ') < said.indexOf('INSP') && said.indexOf('INSP') < said.indexOf('ACE'), '그림자: 예전처럼 리스크 팀 다음 · 승우 앞');
});

test('🧭 (A) 기록: 토론 전에 거른 줄 ip.pre·x · 표본 감사 회의 줄 ip.cf·au (도현에서 멈춰도 회의실 판단을 앎)', () => {
  const snap = { at: '2026-12-20T03:00:00.000Z', picks: [] };
  const ips = {};
  const self = { cfg: {}, needConf: () => 65, inspM: { snap, of: b => (ips[b.market] ||= { ip: { v: 'N', P: 0, C: 1, pv: 1 }, r: {} }) } };
  const res = { market: 'KRW-AAA', reason: 'insp', cf: 1, ace: { decision: 'BUY', confidence: 80 }, others: [
    { market: 'KRW-BBB', reason: 'insp', cf: 1, zen: { verdict: 'HOLD' } },
    { market: 'KRW-CCC', reason: 'insp', ipre: 1 },
  ] };
  const f = I.methods.inspPrep.call(self, res, snap);
  assert.deepEqual(f({ market: 'KRW-AAA' }).ip, { v: 'N', P: 0, C: 1, pv: 1, a: 1, au: 1, cf: 1 });
  assert.deepEqual(self.inspM, null);
  const self2 = { ...self, inspM: { snap, of: self.inspM?.of || (b => (ips[b.market] ||= { ip: { v: 'N', P: 0, C: 1, pv: 1 }, r: {} })) } };
  const g = I.methods.inspPrep.call(self2, res, snap);
  assert.deepEqual(g({ market: 'KRW-BBB' }).ip, { v: 'N', P: 0, C: 1, pv: 1, au: 1, cf: 1 });
  assert.deepEqual(g({ market: 'KRW-CCC' }).ip, { v: 'N', P: 0, C: 1, pv: 1, x: 1, pre: 1 });
});

// 진짜 다인 (🧮 규칙 · 상태): 토론 전 한 줄 문구
const R = (id, metric, op, thr, side, contrast, t) => ({ id, metric, op, thr, side, contrast, t, n: 40, mean: 0 });
const CAL = { pv: 1, at: Date.now() - 10 * DAY, nAbove: 200, rules: [R('r15_hi', 'r15', '>=', 1, 'con', -0.6, -3.5), R('valX_lo', 'valX', '<=', 0.8, 'con', -0.3, -2.1), R('rr_hi', 'rr', '>=', 1.5, 'pro', 0.5, 3)] };
const liveState = (mode = 'live') => S.save(I.INSP_KEY, { pv: 1, calPv: 1, at: Date.now() - 5 * DAY, w: { go: 1, room: 1, top: 1, fake: 1 }, mode, since: Date.now() - DAY, looks: 2, day: I.kstDay(Date.now()), hist: [] });
async function engine(o = {}) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(`${a}|${t}`) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, inspectPanel: 'auto', inspTerr: false, ...o }); // ⛔ v228.16 예전 막기 길 (입뺀 좁히기는 inspterr.test)
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.recentNo = {};
  return { e, said };
}
const epick = (m, sf) => ({ market: m, name: m === 'KRW-AAA' ? '에이' : '비', seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7 }, sf: { m5: { atrPct: 0.4 }, ...sf }, f: { atrPct: 1 } });

test('🧭 (A) 진짜 다인 토론 전 한 줄: 판정이 맨 앞 · 실전 안 사기 = 토론 전에 거름 · 그림자는 예전 문구', async () => {
  mem.clear(); S.save(N.CAL_KEY, CAL); liveState();
  const b = { market: 'KRW-AAA', name: '에이', parts: {} };
  const { e } = await engine(); e.st.positions = [{ market: 'KRW-AAA', mode: 'dry', qty: 1, entry: 1000 }]; // 🪝 대기를 못 걸어 안 사기
  const x = e.inspPre(b, { at: '2026-12-20T03:00:00.000Z', picks: [epick('KRW-AAA', { ret15m: 2 })], market: {} }, { px: 1000, stage: 'pre' });
  assert.equal(x.live, true); assert.equal(x.act, 'N');
  assert.match(x.line, /^🔍 에이 감사 → 안 사기 · 토론 전에 거름 /);
  const { e: e2 } = await engine();
  const w = e2.inspPre(b, { at: '2026-12-20T03:00:00.000Z', picks: [epick('KRW-AAA', { ret15m: 2 })], market: {} }, { px: 1000, stage: 'pre' });
  assert.equal(w.act, 'W'); assert.match(w.line, /^🔍 에이 감사 → 🪝 대기 · 토론으로 \(승우에게 🪝 대기 전함\)/);
  mem.clear(); S.save(N.CAL_KEY, CAL); liveState('shadow');
  const { e: e3 } = await engine();
  const sh = e3.inspPre(b, { at: '2026-12-20T03:00:00.000Z', picks: [epick('KRW-AAA', { ret15m: 2 })], market: {} }, { px: 1000, stage: 'pre' });
  assert.equal(sh.live, false); assert.match(sh.line, /\(그림자: 기록만\)/);
});

// ── (C) 회색 구간 ────────────────────────────────────────────────────────────
test('🌫 (C) 회색 구간 경계 · 하루 요약 gz 칸은 점수대 칸과 따로 (두 번 안 셈)', () => {
  assert.equal(SB.inGray(1.2, 1.5), true); assert.equal(SB.inGray(1.5, 1.5), false); assert.equal(SB.inGray(1.19, 1.5), false); assert.equal(SB.inGray(1.7, 2), true);
  const at = '2026-12-10T03:00:00.000Z';
  const rows = [
    { src: 'TEAM', at, market: 'KRW-A', total: 1.3, need: 1.5, needBase: 1.5, xr: 0.4, gz: 1, sv: 171 },
    { src: 'TEAM', at, market: 'KRW-B', total: 1.7, need: 1.5, needBase: 1.5, xr: -0.2, sv: 171, t0: 2.2 },
  ];
  const r = SB.summarizeDay(rows).neutral;
  assert.deepEqual(r.c.gz, [1, 0.4, 0.16]);
  assert.deepEqual(r.c.n, [1, 0.4, 0.16], '점수대 칸(기준 −0.5~0)은 예전과 같이');
  assert.deepEqual(r.b, [2, 1], 'v171 합계 줄 2개 · 바뀐 줄 1개');
  const p = SB.poolOf([{ d: '2026-12-10', r: { neutral: r } }], 'neutral', SB.RBANDS.find(x => x.id === 'near').cells);
  assert.equal(p.n, 1, 'gz 는 점수대 묶음에 안 더해짐');
});

const grayDays = (k, m, g = 'neutral') => Array.from({ length: k }, (_, i) => ({ d: SB.dayAdd('2026-12-01', i), r: { [g]: { c: { gz: [3, 3 * (m + (i % 2 ? 0.05 : -0.05)), 0] } } } }));
test('🌫 (C) 증명 = 8일↑·20묶음↑·평균 +·t ≥ 기준 · 2번 연속이면 열림 · 한 번 풀리면 닫힘 · 증명 전·손해는 절대 안 열림', () => {
  const now = Date.parse('2026-12-20T03:00:00Z');
  // 7일: 날짜 모자람
  let { s, change } = SB.grayStep(null, grayDays(7, 0.3), 'neutral', now);
  assert.equal(change, null); assert.equal(s.chk.ok, false); assert.equal(s.open, false);
  // 10일 + → 첫 번째 (아직 안 열림) → 새 날짜로 두 번째 → 열림
  const d10 = grayDays(10, 0.3);
  ({ s, change } = SB.grayStep(null, d10, 'neutral', now));
  assert.equal(change, null); assert.equal(s.up, 1); assert.equal(s.chk.ok, true);
  ({ s, change } = SB.grayStep(s, d10, 'neutral', now)); assert.equal(change, null, '새 날짜 없으면 확인으로 안 셈'); assert.equal(s.up, 1);
  const d11 = grayDays(11, 0.3);
  ({ s, change } = SB.grayStep(s, d11, 'neutral', now));
  assert.equal(change.kind, 'gopen'); assert.equal(s.open, true);
  assert.match(SB.changeText(change), /^🌫 중립 회색 구간\(기준 −0\.3~기준\) 열림: 샀다면 11일간 \+0\.29% .*크기는 보통 통과 매수의 절반 \(회색 ×0\.5 × ⭐ 미만 ×0\.5 = 평소의 ×0\.25 · 찔끔 바닥도 절반\)$/);
  assert.match(SB.changeText({ ...change, mode: 'shadow' }), /증명됨: .*→ 그림자: 회의엔 안 넣음$/); assert.doesNotMatch(SB.changeText({ ...change, mode: 'shadow' }), /회의에 넣고/);
  // 손해 날이 붙어 증명이 풀리면 바로 닫힘
  const bad = [...d11, ...grayDays(14, -0.6).slice(11)];
  ({ s, change } = SB.grayStep(s, bad, 'neutral', now));
  assert.equal(change.kind, 'gclose'); assert.equal(s.open, false); assert.match(SB.changeText(change), /닫힘/);
  // 손해 세계는 몇 번을 봐도 안 열림
  let st = null;
  for (let k = 8; k <= 30; k++) { const x = SB.grayStep(st, grayDays(k, -0.2), 'neutral', now); st = x.s; assert.equal(x.change, null); }
  assert.equal(st.open, false);
});

test('🌫 (C) 회의에 넘기는 열린 분위기: ⚙ 자동 + 열림만 · 그림자·끔이면 {} · 기본값 auto', () => {
  const st = { gray: { neutral: { open: true }, risk_on: { open: false } } };
  assert.deepEqual(SB.grayOf({ grayZone: 'auto' }, st), { neutral: true });
  assert.deepEqual(SB.grayOf({}, st), { neutral: true });
  assert.deepEqual(SB.grayOf({ grayZone: 'shadow' }, st), {});
  assert.deepEqual(SB.grayOf({ grayZone: 'off' }, st), {});
  assert.equal(S.DEFAULT_SETTINGS.grayZone, 'auto'); assert.equal(S.DEFAULT_SETTINGS.burstOnce, true);
});

test('🌫 (C) 회의: 열린 분위기면 회색 후보를 심사하고 gray:1 (크기 ×0.5) · 안 열렸으면 토론 없이 관망 · 카드 표시', async () => {
  mem.clear();
  // 위험 선호 기준 1 · 에이 0.75 (회색 0.7~1)
  const l1 = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS3.slice(0, 2), [0.25, 0]); // 민재·재윤·헌재 0.25씩 = 0.75
  const r1 = await runResearch(l1, ctx(null), io());
  assert.equal(r1.reason, 'weak'); assert.equal(cnt(l1, 'ZEN'), 0); assert.match(r1.notes['KRW-AAA'], /🌫 회색 구간 \(기록만\)$/);
  const l2 = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS3.slice(0, 2), [0.25, 0]);
  const o = io();
  const r2 = await runResearch(l2, ctx(null, { gray: { risk_on: true } }), o);
  assert.equal(r2.decision, 'BUY'); assert.equal(r2.gray, 1); assert.equal(r2.market, 'KRW-AAA');
  assert.ok(o.said.some(([a, t]) => a === 'VIBE' && /🌫 에이 .*회색 구간.*크기 ×0\.5/.test(t)), JSON.stringify(o.said));
  // 다른 분위기만 열려 있으면 안 들어감
  const l3 = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS3.slice(0, 2), [0.25, 0]);
  assert.equal((await runResearch(l3, ctx(null, { gray: { neutral: true } }), io())).reason, 'weak');
  // 엔진: 회색 후보는 크기 ×0.5 · 점수판 줄 gz · 작전에도 전달
  const E = read('js/engine.js');
  assert.match(E, /if \(res\.gray\) \{ mult \*= SB\.GRAY\.size;/);
  assert.match(E, /\.\.\.\(gzOn && !b\.ai0 && SB\.inGray\(tt, need\) \? \{ gz: 1 \} : \{\}\)/);
  assert.match(E, /\.\.\.\(w\.gray \? \{ gray: 1 \} : \{\}\)/);
  assert.match(E, /gray: \(\(\) => \{ try \{ return SB\.grayOf\(this\.cfg\); \}/);
  const html = SB.barCard([], { grayZone: 'auto' }, Date.now());
  assert.match(html, /🌫 회색 구간 \(기준 −0\.3~기준 · 샀다면\)/); assert.match(html, /🔁 합계 버전/); assert.doesNotMatch(html, /undefined|NaN/);
  assert.deepEqual(SB.grayKit({ grayZone: 'off' }, []), ['⚙ 끔', '기록 안 함']);
  assert.equal(SB.grayKit({}, [])[0], '기록만 (증명 전)');
});

test('🌫 (C) 하루 확인(barTick): 회색 구간이 열리면 changes 에 gopen (영민이 말함) · ⚙ 끔이면 확인 안 함', () => {
  mem.clear();
  const rows = [];
  const day0 = Date.parse('2026-12-01T03:00:00Z');
  for (let d = 0; d < 12; d++) for (let i = 0; i < 3; i++) rows.push({ src: 'TEAM', at: new Date(day0 + d * DAY + i * 3600e3).toISOString(), market: `KRW-G${i}`, total: 1.3, need: 1.5, needBase: 1.5, xr: 0.3 + (i - 1) * 0.02 + (d % 2 ? 0.03 : -0.03), gz: 1 });
  const now1 = day0 + 11 * DAY;
  const t1 = SB.barTick({ grayZone: 'auto', passBrake: 'off' }, now1, { list: rows.filter(r => Date.parse(r.at) < now1 - 3 * 3600e3), oldOn: true });
  assert.equal(t1.changes.length, 0, '첫 확인은 1/2');
  const t2 = SB.barTick({ grayZone: 'auto', passBrake: 'off' }, now1 + DAY, { list: rows, oldOn: true });
  assert.equal(t2.changes[0]?.kind, 'gopen', JSON.stringify(t2)); assert.equal(t2.changes[0].mode, 'auto');
  assert.deepEqual(SB.grayOf({ grayZone: 'auto' }), { neutral: true });
  assert.match(read('js/engine.js'), /if \(c\.mode === 'auto'\) this\.ui\.say\('VIBE', t\);/);
  mem.clear();
  const t3 = SB.barTick({ grayZone: 'off', passBrake: 'off' }, now1 + DAY, { list: rows, oldOn: true });
  assert.equal(t3.changes.length, 0); assert.equal(SB.barState().gray, undefined);
});

// ── (D) 같은 몰림 한 번만 ─────────────────────────────────────────────────────
const it = (m, score, inp) => ({ items: [{ market: m, score, inp }] });
test('🔁 (D) 몰림 조각: 같은 코인 · 같은 5분 창(거래대금 배수·5분 등락)에서만 · 직원마다 자기 숫자로', () => {
  const p = { market: 'KRW-A', sf: { value5mVsAvg: 2.5, ret5m: 0.6 }, d5: { tk5: 1.3 } };
  const reps = {
    DIANA: it('KRW-A', 1, { valX: 2.5, ret5m: 0.6 }),
    TARO_CODE: it('KRW-A', 1, { sc: true, valX: 2.5, ret5m: 0.6 }),
    TAPE: it('KRW-A', 2, { n: 30, buyPct: 72, paceX: 3 }),
    LEVI: it('KRW-A', 0.5, { taker: 1.2 }),
  };
  assert.deepEqual(CC.burstParts(p, reps), { DIANA: 1, TARO_CODE: 0.5, TAPE: 2, LEVI: 0.5 });
  assert.deepEqual(CC.burstParts({ ...p, sf: { value5mVsAvg: 2.5, ret5m: -0.1 } }, reps), {}, '가격이 내리면 몰림 아님');
  assert.deepEqual(CC.burstParts({ ...p, sf: { value5mVsAvg: 1.2, ret5m: 0.6 } }, reps), {}, '거래대금이 평소면 몰림 아님');
  assert.deepEqual(CC.burstParts({ ...p, d5: null }, reps).LEVI, undefined, '헌재 4시간 테이커는 같은 5분 선물 매수 우위가 있을 때만');
  assert.deepEqual(CC.burstParts(p, { DIANA: { items: [{ market: 'KRW-A', score: 1 }] } }), {}, 'AI 직원(본 숫자 없음)은 안 셈');
  assert.deepEqual(CC.burstParts(p, { DIANA: it('KRW-B', 1, { valX: 2.5, ret5m: 0.6 }) }), {}, '다른 코인');
});

test('🔁 (D) 뺄 몫: 2명↑ + 면 가장 큰 몫만 남김 · 음수 점수는 안 건드림 · 한 명이면 그대로', () => {
  const f = (a, s) => s; // 무게 1 · 환산 없음
  assert.equal(CC.burstCut({ DIANA: 1 }, () => 1, f), null);
  const c = CC.burstCut({ DIANA: 1, TAPE: 1.5, TARO_CODE: 0.5 }, a => ({ DIANA: 1, TAPE: 1.5, TARO_CODE: 1 })[a], f);
  assert.equal(c.keep, 'TAPE'); assert.equal(c.dup, 1.5); assert.deepEqual(c.cut.map(x => x[0]), ['DIANA', 'TARO_CODE']);
  // 재윤 점수가 음수(스프레드·김프로 깎임)면 몰림 조각이 있어도 안 셈 (음수는 그대로)
  assert.equal(CC.burstCut({ DIANA: 1, TAPE: 1 }, a => ({ DIANA: -0.5, TAPE: 1 })[a], f), null);
  // 직원의 + 몫보다 많이 빼지 않음 (점수 0.5인데 조각 1 → 0.5만)
  const d = CC.burstCut({ DIANA: 1, TAPE: 1.5 }, a => ({ DIANA: 0.5, TAPE: 1.5 })[a], f);
  assert.equal(d.dup, 0.5);
  // 무게·환산을 거친 몫으로 비교 (하준 무게 0.5 → 재윤이 남음)
  const e = CC.burstCut({ DIANA: 1, TAPE: 1.5 }, a => ({ DIANA: 1, TAPE: 1.5 })[a], (a, s) => (a === 'TAPE' ? 0.5 : 1) * s);
  assert.equal(e.keep, 'DIANA'); assert.equal(e.dup, 0.75);
});

const bpick = (m, name, price, sf) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: { spreadPct: 0.05, imbalance: 0 }, sf: { m5: { atrPct: 0.4 }, ret15m: 0.2, ...sf } });
test('🔁 (D) 회의 점수판: 재윤 +1 · 하준 +1.5 가 같은 몰림이면 합계에서 −1 · 원래 합계 t0 · 계산 보기 한 줄 · ⚙ 끄면 예전 합계', async () => {
  mem.clear();
  const picks = [bpick('KRW-AAA', '에이', 1000, { value5mVsAvg: 2.5, ret5m: 0.5 }), bpick('KRW-BBB', '비비', 2000, { value5mVsAvg: 1, ret5m: 0.5 })];
  const tapeRead = async () => ({ summary: '', items: picks.map(p => ({ market: p.market, score: 1.5, inp: { n: 30, buyPct: 72, paceX: 1 } })) });
  const run = async cfg => runResearch(fakeLLM({ ZEN: [ZEN('AVOID')] }, picks, [0, 0], 'risk_off'), ctx(null, { picks, tapeRead }, { codeCrew: true, style: 'scalp', preCheck: false, ...cfg }), io());
  const r = await run({});
  const a = r.board.find(b => b.market === 'KRW-AAA'), b = r.board.find(b => b.market === 'KRW-BBB');
  assert.equal(r.reason, 'weak');
  assert.equal(a.parts.DIANA, 1); assert.equal(a.parts.TAPE, 1.5, '직원 점수는 그대로');
  assert.ok(a.bc && a.bc.dup === 1 && a.bc.keep === 'TAPE', JSON.stringify(a));
  assert.equal(a.total, +(a.t0 - 1).toFixed(2)); assert.equal(a.sv, 171);
  assert.equal(b.bc, undefined, '몰림 없는 코인은 그대로'); assert.equal(b.t0, undefined);
  const lines = SB.calcLines(r, 'KRW-AAA');
  assert.ok(lines.some(l => /^🔁 같은 몰림 중복 −1 \(하준만 셈 · 재윤 몰림 몫 뺌\)$/.test(l)), lines.join('\n'));
  const r0 = await run({ burstOnce: false });
  const a0 = r0.board.find(x => x.market === 'KRW-AAA');
  assert.equal(a0.total, a.t0); assert.equal(a0.bc, undefined); assert.equal(a0.sv, undefined);
  assert.equal(a0.total >= 2 && a.total < 2, true, '예전 합계면 기준(위험 회피 2점)을 넘던 후보가 한 번만 세면 안 넘음');
  // 점수판 기록: v171 표시 sv · 바뀐 줄만 t0
  const E = read('js/engine.js');
  assert.match(E, /\.\.\.\(b\.sv === 171 \? \{ sv: 171 \} : \{\}\), \.\.\.\(Number\.isFinite\(b\.t0\) && b\.t0 !== tt \? \{ t0: b\.t0 \} : \{\}\)/);
  assert.deepEqual(SB.burstKit({ burstOnce: false }, []), ['⚙ 끔', '예전 합계 (중복 그대로)']);
  assert.deepEqual(SB.burstKit({}, [{ src: 'TEAM', sv: 171, total: 1, t0: 2 }, { src: 'TEAM', sv: 171, total: 1 }]), ['✓ 켬', '최근 2줄 중 1줄 중복 뺌 (평균 −1점)']);
});

// ── (E) 서진 장면 근거 ───────────────────────────────────────────────────────
const band = (a, b, n, avg) => ({ a, b, n, avg });
test('🧭 (E) 장면 순위 증명: 30건↑ 칸 2개↑ · 실제 평균이 칸 순서대로 줄지 않음 · 위 − 아래 > 0.2%p', () => {
  assert.equal(J.sceneRank({ bands: [band(0, 40, 50, -0.3), band(40, 50, 40, -0.1), band(50, 60, 35, 0.05)] }).ok, true);
  const flat = J.sceneRank({ bands: [band(0, 40, 50, -0.1), band(40, 50, 40, -0.05), band(50, 60, 35, 0)] });
  assert.equal(flat.ok, false); assert.match(flat.why, /≤ 0.2%p/);
  const rev = J.sceneRank({ bands: [band(0, 40, 50, 0.1), band(40, 50, 40, -0.3), band(50, 60, 35, 0.4)] });
  assert.equal(rev.ok, false); assert.match(rev.why, /순위 못 맞힘/);
  const few = J.sceneRank({ bands: [band(0, 40, 50, -0.3), band(40, 50, 29, 0.5)] });
  assert.equal(few.ok, false); assert.match(few.why, /1\/2개/);
  assert.equal(J.sceneRank({ bands: [band(0, 40, 50, -0.3), band(40, 50, 10, -0.9), band(60, 101, 31, 0.2)] }).ok, true, '작은 칸은 빼고 봄');
  assert.equal(J.sceneRank({ bands: [] }).ok, false);
});

const P = o => ({ market: 'KRW-A', name: '에이', ticker: { price: 1000 }, f: { trend1h: 'up' }, ...o });
test('🧭 (E) 서진: 비율 1 미만일 때 장면 평균은 순위 증명이 있을 때만 근거 · 없으면 "근거 없음 → ×0.5 찬성" + 이유', () => {
  const calm = P({ sf: { ret15m: 0.3, ret5m: 0.1, posIn60mRangePct: 60, value5mVsAvg: 1.2, ret60m: 0.5, m5: { aboveEma20: true, rsi14: 55, atrPct: 0.4 } }, book: { imbalance: 0.1, spreadPct: 0.05 }, tape: { buyPct: 60 } });
  const plan = { stop_price: 995, target_price: 1008.5 };
  const sim = ev => ({ knn: { n: 60, ev, calN: 0, baseEv: -0.2 } });
  const no = { ok: false, why: '예측이 높은 칸의 실제 평균이 더 낮음 (순위 못 맞힘)' }, yes = { ok: true, why: '순위 맞힘 (칸 3개 · 위 − 아래 +0.35%p)' };
  const pos = CC.riskTeamCode({ ...calm, sim: sim(0.12) }, true, false, { plan, rt: 0.18, scene: no }).NEUT;
  assert.equal(pos.approve, true); assert.equal(pos.size_multiplier, 0.5);
  assert.match(pos.view, /비슷한 장면 근거가 없어 막을 이유도 없어요 \(🧭 장면 근거 안 씀: 예측이 높은 칸의 실제 평균이 더 낮음 \(순위 못 맞힘\)\)/);
  assert.ok(pos.calc.some(x => /60번 \+0.12%지만 🧭 근거 없음 .* → ×0.5로 찬성/.test(x)), pos.calc.join('\n'));
  // 증명 전이어도 플러스가 아닌 장면 평균은 v170처럼 반대 (증명 안 된 변경이 반대를 풀지 않게)
  const neg = CC.riskTeamCode({ ...calm, sim: sim(-0.1) }, true, false, { plan, rt: 0.18, scene: no }).NEUT;
  assert.equal(neg.approve, false, '증명 전에도 마이너스 장면은 반대'); assert.equal(neg.rrNo, 'scene');
  assert.ok(neg.calc.some(x => /증명 전이지만 마이너스 근거는 씀/.test(x)), neg.calc.join('\n'));
  assert.equal(CC.riskTeamCode({ ...calm, sim: sim(-0.1) }, true, false, { plan, rt: 0.18 }).NEUT.approve, false, 'scene 없음 = 증명 전 → 마이너스는 반대');
  assert.equal(CC.riskTeamCode({ ...calm, sim: sim(0) }, true, false, { plan, rt: 0.18, scene: no }).NEUT.approve, false, '0 도 플러스가 아님');
  const okP = CC.riskTeamCode({ ...calm, sim: sim(0.12) }, true, false, { plan, rt: 0.18, scene: yes }).NEUT;
  assert.equal(okP.approve, true); assert.match(okP.view, /평균이 비용 빼고 \+0.12%예요 \(🧭 장면 순위 맞힘/);
  assert.equal(CC.riskTeamCode({ ...calm, sim: sim(-0.1) }, true, false, { plan, rt: 0.18, scene: yes }).NEUT.approve, false, '증명되면 예전처럼 마이너스 장면은 반대');
});

test('🧭 (E) 점수판 시완 장면 무게(KW): 증명 전엔 가점만 0 · 감점은 그대로 (계산 보기에 이유) · 증명되면 성적 무게 그대로', async () => {
  mem.clear();
  const pk = ev => PICKS3.slice(0, 2).map(p => ({ ...p, sim: { knn: { n: 40, ev, calN: 0, baseEv: 0 } } }));
  const picks = pk(0.5);
  const run = (scene, ps = picks) => runResearch(fakeLLM({}, ps, [0, 0], 'risk_off'), ctx(null, { picks: ps, weights: { KNN: { w: 1, n: 20 } }, scene, scene2: { old: scene?.ok === true, new: false } }), io()); // 🔧 v176 검사: 예전 예측은 날짜 칸 증명(scene2.old)만
  const r0 = await run({ ok: false, why: '건수 30개↑ 칸이 0/2개' });
  assert.deepEqual(r0.calc['KRW-AAA'].kn, [0.5, 1]); assert.equal(r0.board.find(b => b.market === 'KRW-AAA').total, 0);
  assert.ok(SB.calcLines(r0, 'KRW-AAA').some(l => /시완 장면 점수 \+0\.5 × 1 = 0점 \(🧭 장면 순위 증명 전 → 가점은 0: 예전 장면 예측 · 날짜 칸 증명 전/.test(l)), SB.calcLines(r0, 'KRW-AAA').join('\n'));
  // 감점은 증명 전에도 v170 그대로 (증명 안 된 변경이 합계를 올리지 않게)
  const rn = await run({ ok: false, why: '순위 못 맞힘' }, pk(-0.6));
  assert.equal(rn.board.find(b => b.market === 'KRW-AAA').total, -0.6);
  assert.ok(SB.calcLines(rn, 'KRW-AAA').some(l => /= −0\.6점 \(🧭 장면 순위 증명 전 → 감점만 씀/.test(l)));
  const r1 = await run({ ok: true, why: '순위 맞힘' });
  assert.deepEqual(r1.calc['KRW-AAA'].kn, [0.5, 1]); assert.equal(r1.board.find(b => b.market === 'KRW-AAA').total, 0.5);
  assert.equal(r1.calc['KRW-AAA'].kz, undefined);
  assert.match(read('js/engine.js'), /scene: \(\(\) => \{ try \{ return J\.sceneRank\(\); \}/);
});

// ── 화면 · 버전 ──────────────────────────────────────────────────────────────
test('📦 v171: ⚙ 회색 구간·같은 몰림 · 📸 줄 · 📋 장치 · 서비스 워커 pt-v198 · README', async () => {
  const H = read('index.html'), M = read('js/main.js');
  assert.match(H, /<select name="grayZone"><option value="auto">/); assert.match(H, /<select name="burstOnce"><option value="true">/);
  assert.match(M, /c\.grayZone = GRAY_MODES\.includes\(v\) \? v : 'auto'/); assert.match(M, /c\.burstOnce = f\.elements\.burstOnce\.value !== 'false'/);
  const K = await import('../../app/js/kit.js');
  const rows = K.kitRows({ ...S.DEFAULT_SETTINGS, barLow: 'off' }, {});
  for (const id of ['grayzone', 'burst', 'scenegate']) { const x = rows.find(r => r.at(-1) === id); assert.ok(x && x[1] && !/undefined|NaN|못 읽음/.test(x.join(' ')), id); }
  const { JOBS } = await import('../../app/js/jobs.js');
  assert.ok(JOBS.VIBE.devices.includes('grayzone')); assert.ok(JOBS.NEUT.devices.includes('scenegate')); assert.ok(JOBS.DIANA.devices.includes('burst'));
  assert.match(read('sw.js'), /^const V = 'pt-v228.284';$/m);
  assert.match(read('README.md'), /^## 🧭 v171 /m);
});
