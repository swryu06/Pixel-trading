// v228.251 👔 승우 최종 결재 = 코드 · 20건 지킴이
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), K = await import('../../app/js/acesign.js'), C = await import('../../app/js/confgate.js'), Z = await import('../../app/js/zlab.js');
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const ON = { aceSign: 'code', meetCode: 'on', ksVote: 'off' }, hk = mc => ({ verdict: 'approve', mc }), PARTS = { DIANA: 1, TAPE: 1, TC: 1 };
const PK = (o = {}) => ({ market: 'KRW-AAA', ticker: { price: 100 }, sf: { ret30m: 0.5, vsVwap60mPct: 0.2, m5: { rsi14: 55 } }, ...o }), NO = { bad: () => [], held: async () => ({ n: 0, held: 0, names: [] }) };
const sign = (o = {}, mc = { verdict: 'PASS', why: [] }, io = {}) => K.ksSign({ cfg: ON, hk: hk(mc), pick: PK(), row: { cnK: 3, parts: PARTS }, score: 2, need: 1.25, conf: 50, J: { F: { spread: 0.1 } }, ...o }, { ...NO, ...io });
(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('1관문 안전: 추격 · 호가 0.25% · 두꺼운 매도벽', async () => {
  const f = async o => { const r = await sign(o); return [r.log.ok, r.log.g, r.log.w]; };
  assert.deepEqual((await f({})).slice(0, 2), [1, '111']);
  for (const sf of [{ ret30m: 1.01 }, { vsVwap60mPct: 0.81 }, { m5: { rsi14: 68 } }]) { const r = await f({ pick: PK({ sf }) }); assert.deepEqual(r.slice(0, 2), [0, '01-']); assert.match(r[2], /추격 매수/); }
  assert.equal((await f({ pick: PK({ sf: { ret30m: 1, vsVwap60mPct: 0.8, m5: { rsi14: 67.9 } } }) }))[0], 1); assert.equal((await f({ cfg: { ...ON, meetGate: false }, pick: PK({ sf: { ret30m: 5 } }) }))[0], 1);
  assert.equal((await f({ J: { F: { spread: 0.25 } } }))[0], 1); assert.match((await f({ J: { F: { spread: 0.26 } } }))[2], /호가 차이 0\.26%/);
  assert.match((await f({ J: { F: {}, bear: { wall: { distPct: 0.4, x: 3.2 } } } }))[2], /3\.2배 매도벽/); assert.equal((await f({ J: { F: {}, bear: { wall: { distPct: 0.9, x: 9 } } } }))[0], 1);
});
test('2관문 합의: 점수 · 찬성 3명 · 기각 · 성적 나쁜 직원 +점수만 ×0.7', async () => {
  const d = async (o, mc, io) => (await sign(o, mc, io)).a.decision; assert.equal(await d({ score: 1.24 }), 'HOLD'); assert.equal(await d({ row: { cnK: 2, parts: PARTS } }), 'HOLD'); assert.equal(await d({ row: {} }), 'HOLD'); assert.equal(await d({ need: undefined }), 'HOLD'); assert.equal(await d({}, { verdict: 'REJECT', why: ['벽'] }), 'HOLD');
  const bad = { bad: () => ['TAPE'] }, a = await sign({ row: { cnK: 3, parts: { ...PARTS, TAPE: 2 } } }, undefined, bad); assert.equal(a.log.a, 1.4); assert.equal(a.a.decision, 'BUY');
  const b = await sign({ score: 1.5, row: { cnK: 3, parts: { ...PARTS, TAPE: 2 } } }, undefined, bad); assert.equal(b.a.decision, 'HOLD'); assert.match(b.log.w, /하준 성적 나빠 1\.5에서 줄임/);
  assert.equal(K.adjScore({ parts: { TAPE: -2 } }, 2, ['TAPE']), 2); assert.equal(K.adjScore({ parts: { TAPE: 2 } }, 2, ['TAPE'], () => 0.5), 1.7);
  const now = 1e12, n = K.KS.badMin, R = [...Array(n)].flatMap((_, i) => [{ t: now - i, y: -1, v: [0, 1, 0, 0, 0, 0, 0] }, { t: now - i, y: 0, v: [0, 0, 0, 0, 0, 0, 1] }]); assert.deepEqual(K.badStaff(R, now), ['NOVA']); assert.deepEqual(K.badStaff(R.slice(2), now), []); assert.deepEqual(K.badStaff(R, now + 4 * 864e5), []);
});
const bars = (f, now) => Array.from({ length: 16 }, (_, i) => ({ t: new Date(now + 9 * 3600e3 - (16 - i) * 300e3).toISOString().slice(0, 19), close: 100 + f(i) }));
test('3관문 분산: 이미 보유 · 비슷한 흐름 2개면 3번째 거절 · 못 재면 통과 표시', async () => {
  const now = Math.floor(1.79e12 / 300e3) * 300e3, w = i => Math.sin(i), z = i => Math.cos(i * 2.3), B = { N: bars(w, now), A: bars(w, now), B: bars(i => 2 * w(i), now), C: bars(z, now) }, eng = (...m) => ({ cfg: { mode: 'live' }, st: { positions: m.map(x => ({ market: x, mode: 'live' })) } }), H = (...m) => K.sameHeld('N', { eng: eng(...m), barsOf: x => B[x], now });
  assert.equal((await H('N')).dup, true); assert.equal((await H('A')).n, 0); assert.equal((await H('A', 'B')).n, 2); assert.equal((await H('A', 'C')).n, 1); assert.equal((await H('A', 'Q')).unk, 1);
  const e = eng('A', 'B'); e.st.positions.forEach(p => { p.mode = 'dry'; }); assert.equal((await K.sameHeld('N', { eng: e, barsOf: x => B[x], now })).held, 0);
  const r = await sign({}, undefined, { held: async () => ({ n: 2, names: ['A', 'B'] }) }); assert.equal(r.log.g, '110'); assert.match(r.a.summary, /^\[코드결재 거절 \| 보유 A·B와 1시간 흐름이 비슷함 \| 1안전 ✅ 2합의 ✅ 3분산 ❌\]$/); assert.equal((await sign({}, undefined, { held: async () => { throw new Error('x'); } })).a.decision, 'BUY');
});
test('크기: 기본 1 · 줄이기 0.5 · 셋 다 강하면 1.2 (한도 위로는 안 감)', async () => {
  const J = (b1, x) => ({ F: { spread: 0.1, buy1: b1, ob: { a: [[1, 10]], b: [[1, 10 * x]] } } }), z = async (o, mc) => (await sign(o, mc)).a.size_multiplier; assert.equal(await z(), 1); assert.equal(await z({ score: 2.75, J: J(60, 1.5) }), 1.2); assert.equal(await z({ score: 2.7, J: J(60, 1.5) }), 1); assert.equal(await z({ score: 3, J: J(59, 1.5) }), 1); assert.equal(await z({ score: 3, J: J(60, 1.4) }), 1); assert.equal(await z({ score: 3, J: J(60, 2) }, { verdict: 'REDUCE', k: 0.5, why: [] }), 0.5);
  const Rk = await import('../../app/js/risk.js'), P = g => Rk.sizePlan({ price: 1000, plan: { stop_price: 990, target_price: 1020, size_pct: 100, up15: 1 }, atrPct: 0.5, cfg: { ...S.DEFAULT_SETTINGS }, equity: 1e6, cash: 1e6, guardMult: g, scalp: true }).krw; assert.equal(P(1.2), P(1));
});
test('찬성 수: 합의 표 우선 · 없으면 점수판에서 셈', () => { assert.equal(K.ksBuy({ cnK: 2, parts: { DIANA: 1, TAPE: 1, TC: 1 } }), 2); assert.equal(K.ksBuy({ parts: { DIANA: 1.5, TAPE: 2, TC: 1.5, NOVA: 0, LEVI: -1 } }), 3); assert.equal(K.ksBuy({}), null); });
test('회의 코드가 못 돌면 위원회 결론으로 · 위원회가 기각하면 늘 거절 기록 · 끄면 예전 승우', async () => {
  const g = h => sign({ hk: h }); assert.equal((await g({ verdict: 'reject' })).log.ok, 0); assert.equal((await g({ verdict: 'approve', floor: '벽', mc: { verdict: 'PASS', why: [] } })).log.ok, 0); assert.equal((await g({ verdict: 'reject', mc: { verdict: 'PASS', why: [] } })).log.ok, 0); assert.equal((await g({ verdict: 'modify', size: 0.5 })).a.size_multiplier, 0.5);
  assert.equal(await sign({ cfg: { ...ON, aceSign: 'haiku' } }), null); assert.equal(await sign({ cfg: { ...ON, meetCode: 'off' } }), null); assert.equal(await sign({ hk: null }), null); assert.equal(S.DEFAULT_SETTINGS.aceSign, 'code');
});
test('기록: 한 줄 · 막은 이유 덮어쓰기 · 1시간 뒤 결과 · 예측 확률', async () => {
  mem.clear(); const r = await sign({ pick: PK({ sim: { pUp60m: 55 } }) }), T = 1e12; assert.match(K.ksNote(r, '', T), /^\[코드결재 승인 \|/); assert.match(K.ksNote(r, '큰 악재', T), /거절 \| 큰 악재/); let b = K.ksBook(); assert.deepEqual(b.rows.map(x => [x.ok, x.px, x.p]), [[1, 100, 0.55], [0, 100, 0.55]]);
  const e = (t, p) => ({ cfg: { feePct: 0.04, slippagePct: 0.05 }, polls: [{ at: t, px: { 'KRW-AAA': p } }] }), t1 = T + 61 * 6e4; assert.equal(K.ksGrade(b.rows, e(T + 6e4, 101), T + 6e4), b.rows); assert.deepEqual(K.ksGrade(b.rows, e(t1, 101), t1).map(x => x.y), [0.82, 0.82]); assert.equal(K.ksGrade(b.rows, e(T, 101), T + 91 * 6e4)[0].x, 1);
});
test('5연패면 주문 금액 절반 · 6,000원 아래로는 안 감 · 코드 결재 매수만', () => {
  const x = K.ksSum(Array.from({ length: 5 }, (_, i) => tr(-0.5, i + 1)), { since: 0 }); assert.equal(x.half, true); assert.equal(K.ksSum([...Array(5)].map((_, i) => tr(i === 4 ? 1 : -0.5, i + 1)), { since: 0 }).half, false);
  const pd = { ai: { ks: 1 }, krw: 20000, maxLossKRW: 200 }; assert.equal(K.ksHalf(pd, x), true); assert.deepEqual([pd.krw, pd.maxLossKRW], [10000, 100]); const s = { ai: { ks: 1 }, krw: 8000 }; K.ksHalf(s, x); assert.equal(s.krw, 6000); const o = { ai: { ks: 1 }, krw: 6000 }; assert.equal(K.ksHalf(o, x), false); assert.equal(K.ksHalf({ ai: {}, krw: 20000 }, x), false);
  const sp = { ai: { ks: 1 }, krw: 10000, split: { rest: 10000 } }; K.ksHalf(sp, x); assert.equal(sp.krw, 10000); assert.equal(sp.split, undefined);
});
const tr = (pct, i, x = {}) => ({ at: new Date(1e12 + i * 6e4).toISOString(), mode: 'live', pct, pnl: pct * 100, ai: { ks: 1 }, ...x });
test('성적: 코드 결재한 실전만 · 전환 뒤만 · 연속 손실', () => {
  const x = K.ksSum([tr(1, 1), tr(-0.5, 2), tr(-0.5, 3), tr(9, 4, { mode: 'dry' }), tr(9, 5, { ai: {} }), tr(9, -5)], { since: 1e12 }); assert.equal(x.n, 3); assert.equal(x.run, 2); assert.equal(x.per, 0); assert.equal(K.ksSum([]).per, null);
});
test('알림: 20건 전엔 평균으로 안 알림 · 20건에 기준보다 낮으면 한 번 · 30건에 다시 · 5·7연패', () => {
  const X = (n, per, run = 0) => ({ n, per, run }); assert.equal(K.ksAlerts(X(19, -9)).out.length, 0);
  const a = K.ksAlerts(X(20, 1.39)); assert.match(a.out[0], /1만원당 \+1\.39원/); assert.equal(K.ksAlerts(X(21, 1), a.al).out.length, 0); assert.equal(K.ksAlerts(X(30, 1), a.al).out.length, 1); assert.equal(K.ksAlerts(X(20, 1.4)).out.length, 0);
  const r = K.ksAlerts(X(5, -40, 5)); assert.equal(K.ksAlerts(X(4, -40, 4)).out.length, 0); assert.match(r.out[0], /5연패/); assert.equal(K.ksAlerts(X(6, -40, 6), r.al).out.length, 0); assert.equal(K.ksAlerts(X(7, -40, 7), r.al).out.length, 1); assert.equal(K.ksAlerts(X(8, -30, 0), r.al).al.run, 0);
});
test('지킴이 고리: 켠 때부터 셈 · 텔레그램 한 번 · 설정은 안 건드림 · 다시 켜면 새로', () => {
  mem.clear(); const sent = [], e = { cfg: { ...ON }, ui: { say: () => {} } }, tg = { tg: t => sent.push(t) }; K.ksTick(e, 1e12, tg); assert.equal(K.ksBook().since, 1e12);
  S.save('journal', Array.from({ length: 20 }, (_, i) => tr(i % 2 ? 0.1 : -0.3, i + 1))); K.ksTick(e, 2e12, tg); K.ksTick(e, 2e12 + 9e4, tg); assert.equal(sent.length, 1, sent.join()); assert.equal(e.cfg.aceSign, 'code');
  e.cfg.aceSign = 'haiku'; K.ksTick(e, 2e12 + 1e5, tg); assert.equal(K.ksBook().on, 0); e.cfg.aceSign = 'code'; K.ksTick(e, 2e12 + 2e5, tg); assert.equal(K.ksBook().since, 2e12 + 2e5); K.ksTick({ ...e, roOn: true }, 3e12, tg);
});
test('꼬리표: 회의 매수 · 대기 작전 · 이미 결재된 작전 (남의 매수엔 안 붙음)', async () => {
  class E { tick() {} async scalpGo(w, p) { return this.propose({ via: 'wait', pick: p, ace: { decision: 'BUY' } }); } propose(r) { return r.ai?.ks || 0; } } K.ksInstall(E); const e = new E();
  assert.equal(e.propose({ via: 'meet', ace: { ks: 1, decision: 'BUY' } }), 1); assert.equal(e.propose({ via: 'meet', ace: { ks: 1, decision: 'HOLD' } }), 0); assert.equal(e.propose({ via: 'desk', pick: { ksg: 1 } }), 0); assert.equal(await e.scalpGo({ approved: 1, ks: 1 }, {}), 1); assert.equal(await e.scalpGo({ approved: 1 }, { ksg: 1 }), 0);
});
test('🎚 확신도: 코드 결재는 승우 칸을 빼고 계산', () => {
  assert.equal(C.confInput({ ace: { confidence: 50, ks: 1 } }).ace, null); assert.equal(C.confInput({ ace: { confidence: 70 } }).ace, 70); assert.equal(C.confInput({ via: 'wait', pick: { ksg: 1 }, ace: { confidence: 50 } }).ace, null);
});
// ── 빠른 결재로 회의 끝까지 ─────
const M = await import('../../app/js/meetcode.js');
const A = await import('../../app/js/agents.js');
const pickR = over => ({ market: 'KRW-AAA', name: '에이', f: { chgToday: 3, trend1h: 'up', aboveVwap: true, rsi14: 60, atr: 5, atrPct: 0.5, macdHist: 1, ret24h: 3 }, q: 1, sim: { ref: true, pUp60m: 55 }, team: {}, ticker: { price: 1000, chg24h: 3, value24hKRW: 1e10 }, book: { imbalance: 0.4, spreadPct: 0.05 },
  sf: { price: 1000, ret5m: 0.4, ret15m: 0.6, ret30m: 0.8, ret60m: 1, posIn60mRangePct: 60, vsVwap60mPct: 0.3, value5mVsAvg: 2.5, upBars10m: 6, m5: { rsi14: 58, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 65, buyPct1: 66, paceX: 1.6, depthRatio: 1.4 },
  mx: { e1: 1, e5: 1, e15: 1, e60: 1, s1: 1, s5: 1, s15: 1, s60: 1, bb: 0.7, v5: 2.5, atr: 8, h15: [1018], h60: [1025], vt: 1020, sup: 992, w1: 0, w5: 0, r1h: 2, r4h: 3 }, obk: { a: Array.from({ length: 10 }, (_, i) => [1001 + i, 2e6]), b: Array.from({ length: 10 }, (_, i) => [1000 - i, 3e7]), sp: 0.1 }, ...over });
const run = async (sign = 'code', cons = 'approve', over = {}, cx = { ksVote: 'off' }) => {
  mem.clear(); M._mcReset(); const P = [pickR(over)], calls = [], reqs = [], said = [];
  const ans = { CONS: { verdict: cons, reasons: '민호', risk_codes: cons === 'reject' ? ['sell_pressure'] : [], stop: 0, target: 0, size: 1, premortem: '급락', hard: '' }, ACE: { verdict: 'approve', confidence: 80, size: 1, stop: 0, target: 0, reason: 'r', premortem: 'p', risk_codes: [], risk_evidence: '', summary: '삼' }, VIBE: { regime: 'risk_on', summary: 'v', evidence: [], items: [] } };
  const llm = { ready: true, ask: async q => { calls.push(q.who); reqs.push(q); return { json: structuredClone(ans[q.who] || { summary: '', items: P.map(p => ({ market: p.market, score: 2, view: '', evidence: [] })), mood: '', tags: [] }), text: '', model: q.model }; } };
  const cfg = { ...S.DEFAULT_SETTINGS, style: 'scalp', meetCode: 'on', aceSign: sign, ...cx, mode: 'dry', claudeKey: '', prescan: false };
  const ctx = { cfg, snap: { at: new Date().toISOString(), market: { btcChg24h: 1 }, picks: P }, weights: { TARO: { n: 0, w: 1 } }, day: { trades: 0, realized: 0, startEquity: 1e6 }, openCount: 0, today: '2026-12-31', minutesLeft: 300, needConf: 50, zenOff: true, newsFetch: async () => { throw new Error('x'); }, communityFetch: async () => { throw new Error('x'); }, tapeRead: async () => ({ summary: '체결', items: [{ market: 'KRW-AAA', score: 2, view: '', evidence: [] }], data: { 'KRW-AAA': P[0].tape } }) };
  const r = await A.runResearch(llm, ctx, { say: (w, t) => said.push([w, t]), busy: () => {}, note: () => {}, recall: () => [] });
  return { r, calls, reqs, said, ctx };
};
test('회의 끝까지: 승우 AI 0번 · 코드가 사고 기록이 남음 · 되돌리면 승우를 부름', async () => {
  const AI = { ksVote: 'off', minhoCode: 'haiku' }, a = await run('code', 'approve', {}, AI); assert.equal(a.calls.filter(w => w === 'ACE').length, 0, a.calls.join()); assert.equal(a.r.reason, 'ace', JSON.stringify(a.said.slice(-4))); assert.equal(a.r.ace.ks, 1); const ok = a.r.ace.decision === 'BUY';
  assert.equal(a.r.decision, 'BUY', a.r.ace.summary); assert.ok(a.r.plan.stop_price > 0 && a.r.plan.stop_price < 1000); assert.equal(K.ksBook().rows.length, 1); assert.equal(K.ksBook().rows[0].ok, ok ? 1 : 0); const re = JSON.parse(mem.get('pt.riskExpLog')).rows; assert.equal(re.length, 1, '🛡 v228.254 민호·태오 한 줄'); assert.deepEqual([re[0].ai, re[0].m, re[0].r1 == null], [1, 'KRW-AAA', true]); assert.equal(a.calls.filter(w => w === 'CONS').length, 1, 'AI 더 안 부름'); assert.equal(M.aceBook().pend.length, 0);
  const b = await run('haiku'); assert.ok(b.calls.includes('ACE')); assert.equal(K.ksBook().rows.length, 0); assert.equal(M.aceBook().pend.length, 1);
});
test('v228.252 회의 끝까지: 헌재 자료 없음이면 거절 · 선물 신호가 있으면 매수', async () => {
  const on = { ksVote: 'on', twoTier: 'off' }, a = await run('code', 'approve', {}, on); assert.equal(a.r.ace.decision, 'HOLD'); assert.match(a.r.ace.summary, /헌재 0점/); assert.equal(a.calls.includes('NOVA'), false); assert.equal(K.ksBook().rows[0].k, 1);
  const b = await run('code', 'approve', { deriv: { fundingPct: -0.02, oiChg4hPct: 5 } }, on), t = b.r.board[0]; assert.ok(t.parts.LEVI > 0, JSON.stringify(t.parts)); assert.equal(K.ksBook().rows[0].b, b.r.board[0].cnK != null ? t.cnK - 1 : K.ksBuy(t) - (t.parts.DIANA > 0 && t.parts.TAPE > 0 ? 1 : 0)); assert.equal(b.r.ace.decision, 'BUY', b.r.ace.summary);
});
test('🚦 v228.258 회의 끝까지: 헌재 0점·추격도 6,000원 꼬리표로 매수 · AI 더 안 부름 · 서진 기각(호가 0.25%)은 그대로', async () => {
  const on = { ksVote: 'on' }, a = await run('code', 'approve', {}, on); assert.equal(a.r.decision, 'BUY', a.r.ace.summary); assert.match(a.r.ai.tt, /levi/); assert.equal(a.r.ai.mc6, 1); assert.equal(a.calls.includes('NOVA'), false); assert.equal(a.calls.includes('ACE'), false);
  const b = await run('code', 'approve', { sf: { ...pickR().sf, ret30m: 3 } }, on); assert.equal(b.r.decision, 'BUY', b.r.ace?.summary); assert.match(b.r.ai.tt, /hot/);
  const c = await run('code', 'approve', { book: { ...pickR().book, spreadPct: 0.3 } }, on); assert.notEqual(c.r.decision, 'BUY'); assert.equal(c.r.reason, 'risk'); assert.match(K.ksBook().rows[0].w, /리스크 기각 \(호가 차이/);
});
test('대기 작전 결재도 코드 · 승우 AI 0번', async () => {
  const mk = async (w, cfgX = { ksVote: 'off' }) => { mem.clear(); const calls = [], p = pickR(), cfg = { ...S.DEFAULT_SETTINGS, style: 'scalp', meetCode: 'on', mode: 'dry', ...cfgX };
    const llm = { ready: true, ask: async q => { calls.push(q.who); return { json: { verdict: 'approve', reasons: '', risk_codes: [], stop: 0, target: 0, size: 1, premortem: '', hard: '', confidence: 80, summary: '' }, model: q.model }; } };
    const r = await A.waitReview(llm, { cfg, weights: {}, day: { trades: 0, realized: 0, startEquity: 1e6 }, openCount: 0, needConf: 50, zenOff: true, newsFetch: async () => { throw new Error('x'); } }, { market: p.market, name: p.name, entry: 1000, ref: 1005, setAt: Date.now(), scalp: true, kind: 'dip', meetTotal: 2, need: 1.25, cnK: 4, views: {}, ...w }, p, { stop_price: 992, target_price: 1018 }, { say: () => {}, busy: () => {}, note: () => {} }); return { r, calls, p }; };
  const a = await mk({}); assert.equal(a.calls.includes('ACE'), false); assert.equal(a.r.decision, 'BUY', a.r.summary); assert.equal(a.p.ksg, 1); assert.equal(K.ksBook().rows[0].v, 'w');
  const b = await mk({ cnK: 2 }, { ksVote: 'off', twoTier: 'off' }); assert.equal(b.r.decision, 'HOLD'); assert.equal(b.p.ksg, 0);
  const t = await mk({ cnK: 1 }); assert.equal(t.r.decision, 'BUY', t.r.summary); assert.deepEqual([t.p.tt, t.p.nc6, t.p.ksg], ['cheer', 2, 1]); // 🚦 v228.258
  const c = await mk({}, { aceSign: 'haiku' }); assert.ok(c.calls.includes('ACE')); assert.equal(c.p.ksg, 0);
});
test('카드 · 설정 네 곳 · SW', () => {
  const h = Z.aceHtml({ rows: [[1, 'a', 0, 1, 0.5]], pend: [] }, { on: true, b: { rows: [], since: 1e12 }, x: { n: 20, win: 0.5, per: 2.5, run: 1 } }); assert.match(h, /● 코드 \(실전\)/); assert.match(h, /\+2\.5원/); assert.match(h, /Haiku 는 거절/); assert.doesNotMatch(h, /undefined|NaN/);
  for (const [f, r] of [['app/index.html', /<select name="aceSign"><option value="code">/], ['app/js/main.js', /c\.aceSign = f\.elements\.aceSign/], ['app/js/settingsui.js', /aceSign: \['crew'/], ['app/js/proofboard.js', /'aceSign'/], ['app/sw.js', /js\/acesign\.js/], ['app/js/simpass.js', /ksInstall\(Engine\)/]]) assert.match(read(f), r, f);
  assert.doesNotMatch(read('app/js/acesign.js'), /broker|stopPct|cfg\.aceSign\s*=[^=]/);
});
test('v228.255 매뉴얼: 민호는 1시간 캐시 앞부분에 · 영민은 고정 지시문에 · 부르는 횟수 그대로', async () => {
  const a = await run('code', 'approve', {}, { ksVote: 'off', minhoCode: 'haiku' }), c = a.reqs.find(q => q.who === 'CONS'), v = a.reqs.find(q => q.who === 'VIBE'); assert.equal(a.reqs.filter(q => q.who === 'CONS').length, 1);
  assert.match(c.lead, /\[민호 매뉴얼\]\n- 최악의 시나리오/); assert.doesNotMatch(c.system, /민호 매뉴얼/); assert.match(c.system, /태오의 의견은 보지 않습니다/); assert.match(v.system, /\[영민 매뉴얼\]\n- 해외/);
  const { splitParts } = await import('../../app/js/llm.js'); assert.match(splitParts(c.lead).stat, /민호 매뉴얼/); assert.match(splitParts(v.system).stat, /영민 매뉴얼/);
  for (const q of a.reqs) if (!['CONS', 'VIBE', 'NOVA'].includes(q.who)) assert.doesNotMatch(JSON.stringify([q.system, q.lead]), /매뉴얼\]/);
});
