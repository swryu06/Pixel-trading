// ⚖ v228.x 직원 무게 바닥 · 🗣 승우 관망 때 사는 쪽 의견 한 번 더
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const A = await import('../../app/js/agents.js');
const W = await import('../../app/js/wfloor.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const H = s => createHash('sha256').update(s).digest('hex').slice(0, 16);
const NOW = Date.parse('2026-12-28T03:00:00Z');
const tr = (i, pct, ai) => ({ id: 't' + i, opened: new Date(NOW - (100 - i) * 60e3).toISOString(), pct, mode: 'dry', ai });

// ── ⚖ 바닥 (순수) ──────────────────────────────────────────────────────
test('⚖ 바닥: 0 < w < 0.7 → 0.7 · 0(발언권 정지)·숫자 아님·이미 높은 값은 그대로 · 값 0.3~1', () => {
  assert.equal(W.wfClamp(0.41), 0.7); assert.equal(W.wfClamp(0.38, 0.7), 0.7); assert.equal(W.wfClamp(0.84), 0.84); assert.equal(W.wfClamp(1.42), 1.42);
  assert.equal(W.wfClamp(0), 0); assert.equal(W.wfClamp(null), null); assert.equal(W.wfClamp('x'), 'x');
  assert.equal(W.wfX({}), 0.7); assert.equal(W.wfX({ wFloorX: 0.5 }), 0.5); assert.equal(W.wfX({ wFloorX: 5 }), 1); assert.equal(W.wfX({ wFloorX: 0.1 }), 0.3);
  assert.equal(W.wfMode({}), 'live'); assert.equal(W.wfMode({ wFloor: 'off' }), 'off');
  assert.equal(W.dvMode({}), 'live'); assert.equal(W.dvMode({ devil: 'off' }), 'off');
});
test('⚖ 기준 비교: 켜짐 → 덕분에 넘음(wfP)·때문에 못 넘음(wfF) · 꺼짐 → 바닥이면 넘었을 것(wfS) · ai0 거름 · 하루 셈 (코인 하루 한 번)', () => {
  mem.clear();
  const board = [{ market: 'A', total: 1.9, wfD: 0.4 }, { market: 'B', total: 1.7, wfD: -0.3 }, { market: 'C', total: 2.5, wfD: 0.2 }, { market: 'D', total: 1.9, wfD: 0.4, ai0: 1 }, { market: 'E', total: 1.0 }];
  const m = W.wfMark(board, () => 1.79, true);
  assert.deepEqual(m, { up: ['A'], dn: ['B'], sh: [] });
  assert.equal(board[0].wfP, 1); assert.equal(board[1].wfF, 1); assert.ok(!board[2].wfP && !board[3].wfP);
  const b2 = [{ market: 'A', total: 1.6, wfD: 0.4 }];
  assert.deepEqual(W.wfMark(b2, () => 1.79, false), { up: [], dn: [], sh: ['A'] }); assert.equal(b2[0].wfS, 1);
  W.wfNote(m, NOW); W.wfNote(m, NOW + 60e3);
  const d = W.wfState().d[W.kd(NOW)]; assert.deepEqual(d.up, ['A']); assert.deepEqual(d.dn, ['B']);
});
test('↩ 자동 쉼: 꼬리표 거래 최근 10건(5건↑) 합 < 0 → 3일 쉼 · 4건이면 안 쉼 · 3일 뒤 다시 실전 (그 뒤 거래만)', () => {
  mem.clear();
  const cfg = { mode: 'dry' };
  let T = [1, 2, 3, 4].map(i => tr(i, -0.5, { wf: 1 }));
  assert.deepEqual(W.wfStep(cfg, { now: NOW, trades: T }), []);
  T = [...T, tr(5, -0.2, { wf: 1 }), tr(6, 3, { dv: 1 })];
  const says = W.wfStep(cfg, { now: NOW, trades: T });
  assert.equal(says.length, 1); assert.match(says[0], /↩ ⚖ 무게 바닥: 최근 5건 합 -2\.20% < 0 → 3일 쉼/);
  assert.equal(W.wfPhase(cfg, NOW + 1), 'rest'); assert.equal(W.dvPhase(cfg, NOW + 1), 'live');
  assert.equal(W.wfLive(cfg, NOW + 1), false);
  const back = W.wfStep(cfg, { now: NOW + 3 * 86400e3 + 1, trades: T });
  assert.match(back[0], /3일 쉼 끝 → 다시 실전/); assert.equal(W.wfPhase(cfg, NOW + 3 * 86400e3 + 2), 'live');
  assert.equal(W.wfPhase({ wFloor: 'off' }, NOW), 'off');
  // 🗣 같은 규칙
  mem.clear();
  const D = [1, 2, 3, 4, 5, 6].map(i => tr(i, -0.1, { dv: 1 }));
  assert.match(W.wfStep(cfg, { now: NOW, trades: D })[0], /↩ 🗣 사는 쪽 의견: 최근 6건 합/);
  assert.equal(W.dvPhase(cfg, NOW + 5), 'rest');
});

// ── 🗣 순수 ───────────────────────────────────────────────────────────
test('🗣 부를 수 있나: 기준 − 1 위 · HARD(공지·BTC 급락·호가 얇음·하락 추세) 막음 · 추격·저항은 됨 · 한 회의 1번 · 하루 30번 · 예산', () => {
  mem.clear();
  const o = { cfg: {}, total: 0.9, need: 1.79, codes: ['chasing_top', 'resistance'], mno: 7, now: NOW };
  assert.equal(W.dvWhyNot(o), '');
  assert.match(W.dvWhyNot({ ...o, total: 0.78 }), /점수/);
  for (const c of ['notice', 'btc_drop', 'thin_book', 'downtrend']) assert.match(W.dvWhyNot({ ...o, codes: [c] }), /위험/, c);
  assert.match(W.dvWhyNot({ ...o, budget: true }), /예산/);
  assert.equal(W.dvWhyNot({ ...o, cfg: { devil: 'off' } }), '끔');
  W.dvTake(7, NOW);
  assert.match(W.dvWhyNot(o), /이 회의/); assert.equal(W.dvWhyNot({ ...o, mno: 8 }), '');
  for (let i = 0; i < 29; i++) W.dvTake(100 + i, NOW);
  assert.match(W.dvWhyNot({ ...o, mno: 999 }), /30번/);
});
test('🗣 숫자 근거: 자료에 없는 숫자가 든 줄·숫자 없는 줄은 버림 · 5줄까지', () => {
  const data = '{"ret15m":1.1,"value5mVsAvg":2.2,"buyPct":64} 현재가 1000원';
  assert.deepEqual(W.dvGround(['15분 +1.1% (ret15m 1.1)', '거래대금 2.2배', '지어낸 9.99%', '좋아 보임', '매수 비율 64%', '현재가 1,000원'], data), ['15분 +1.1% (ret15m 1.1)', '거래대금 2.2배', '매수 비율 64%', '현재가 1,000원']);
  assert.deepEqual(W.dvGround(null, data), []);
});
test('🗣 크기: ×0.5 · 다른 줄이기와 작은 쪽 하나 (곱하지 않음) · 위로 안 감', () => {
  assert.equal(W.dvMult(0.5), 0.5);
  assert.equal(W.dvMult(0.5, { g: 0.6 }), +(0.5 / 0.6).toFixed(4), '위원회 ×0.6 → 합쳐 ×0.5');
  assert.equal(W.dvMult(0.5, { g: 0.4 }), 1, '위원회 ×0.4 가 더 작음 → 더 안 줄임');
  assert.equal(W.dvMult(0.5, { sc: 0.5 }), 1, '⭐ 미만 ×0.5 와 겹치지 않음');
  assert.equal(W.dvMult(0.5, { xi: 0.3 }), 0.3);
  assert.equal(W.dvMult(0.3, { g: 1.5 }), 0.3, '키운 배수는 무시');
  const pd = { krw: 30000, cbx: 1.5, stopPct: 0.6, ai: { dv: 1 } };
  assert.deepEqual(W.dvCap(pd, { feePct: 0.04, slippagePct: 0.05 }), { krw: 20000, tot: 30000 }); assert.equal(pd.krw, 20000);
  assert.equal(W.dvCap(pd), null, '한 번만');
  assert.equal(W.dvCap({ krw: 1, ai: {} }), null);
});
test('🗣 꼬리표: 산다는 결론만 · wf(바닥 덕분에 넘은 줄)·dv(크기 ×0.5) · 기준 아래(bh)면 안 붙음', () => {
  const R = { decision: 'BUY', ai: { am: '1' } };
  assert.deepEqual(W.wfRes(R, { top: { wfP: 1 }, a: { dv: 1, dvK: 0.3 } }), { decision: 'BUY', dv: 1, dvK: 0.3, ai: { am: '1', wf: 1, dv: 1 } });
  assert.equal(W.wfRes(R, { top: {}, a: {} }), R);
  assert.equal(W.wfRes({ decision: 'HOLD' }, { top: { wfP: 1 } }).ai, undefined);
  assert.equal(W.wfRes(R, { top: { wfP: 1 }, bh: 1 }), R);
});
test('🗣 지시문 새 글 (정체 고정 · 기존 승우 지시문은 안 바뀜) · 붙이는 글은 user 끝에만', () => {
  assert.equal(H(W.DV_SYS), H('당신은 코인 단타 회의의 \'사는 쪽 의견\' 담당입니다. 최종 결정자 승우가 방금 관망(HOLD)을 골랐습니다. 아래 자료만 보고 이 코인을 지금 사야 하는 가장 강한 근거를 씁니다. 규칙: (1) 숫자는 자료에 그대로 있는 것만 씁니다. 새 숫자를 만들거나 계산·추정하지 않습니다. (2) 근거마다 자료의 이름과 숫자를 같이 적습니다. (3) 위험을 숨기거나 거짓으로 줄이지 않습니다. 사는 쪽 근거가 약하면 weak 를 true 로 둡니다. (4) points 는 3~5줄, 한 줄에 근거 하나, 짧은 한국어.'));
  assert.equal(W.dvUser('X'), '자료 (승우가 본 것과 같음):\nX\n\n이 코인을 지금 사야 하는 가장 강한 근거를 자료의 숫자로만 쓰세요.');
  assert.equal(W.dvAsk(['a 1']), '\n\n🗣 사는 쪽 의견 (반대 의견 담당 · 위 자료의 숫자만 씀 · 참고만):\n- a 1\n\n이 의견까지 듣고 마지막으로 한 번 정하세요: 매수 · 작게 사기 · 관망. 데이터로 확인된 위험이 남아 있으면 관망 그대로도 됩니다. 사면 코드가 크기를 절반 이하로 줄입니다 (기준·검사·손절은 그대로).');
  assert.deepEqual(W.DV_SCHEMA.required, ['points', 'weak']);
  assert.equal(W.dvSay('에이', '매수 ×0.5'), '🗣 에이: 승우 관망 → 사는 쪽 근거 듣고 다시 → 매수 ×0.5');
});
test('🗣 dvRun: Haiku 근거 → 승우 다시 (같은 요청 + 붙인 글) · 매수면 ×0.5 · 작게 사기면 ×0.3 · 관망·근거 없음이면 null', async () => {
  mem.clear();
  const aReq = { system: 'SYS', user: 'USER ret15m 1.1', schema: { s: 1 }, effort: 'high', who: 'ACE' };
  const base = { cfg: {}, a: { decision: 'HOLD' }, nm: '에이', total: 1.5, need: 1.79, codes: [], now: NOW, data: aReq.user, aReq, pct: x => x, parse: j => { if (j.decision === 'SMALL_BUY') { j.decision = 'BUY'; j.amS = 1; } } };
  const asks = [], hks = [], said = [];
  let X = await W.dvRun({ ...base, mno: 1, say: t => said.push(t), haiku: async q => { hks.push(q); return { json: { points: ['15분 1.1%', '지어낸 7.7%'], weak: false } }; }, ask: async q => { asks.push(q); return { json: { decision: 'BUY', confidence: 70 } }; } });
  assert.equal(X.k, 0.5); assert.deepEqual(X.pts, ['15분 1.1%']); assert.equal(X.j.decision, 'BUY');
  assert.equal(hks[0].system, W.DV_SYS); assert.equal(asks[0].system, 'SYS'); assert.equal(asks[0].effort, 'high'); assert.ok(asks[0].user.startsWith('USER ret15m 1.1\n\n🗣 사는 쪽 의견'));
  assert.match(X.say, /^🗣 에이: 승우 관망 → 사는 쪽 근거 듣고 다시 → 매수 ×0\.5/);
  X = await W.dvRun({ ...base, mno: 2, haiku: async () => ({ json: { points: ['15분 1.1%'], weak: false } }), ask: async () => ({ json: { decision: 'SMALL_BUY', confidence: 70 } }) });
  assert.equal(X.k, 0.3);
  X = await W.dvRun({ ...base, mno: 3, say: t => said.push(t), haiku: async () => ({ json: { points: ['15분 1.1%'], weak: false } }), ask: async () => ({ json: { decision: 'HOLD', confidence: 30 } }) });
  assert.equal(X, null); assert.match(said.at(-1), /관망 그대로$/);
  let asked = 0;
  X = await W.dvRun({ ...base, mno: 4, say: t => said.push(t), haiku: async () => ({ json: { points: ['좋음 9.9'], weak: false } }), ask: async () => { asked++; return { json: { decision: 'BUY' } }; } });
  assert.equal(X, null); assert.equal(asked, 0, '근거 없으면 승우 안 부름'); assert.match(said.at(-1), /사는 근거가 없어/);
  X = await W.dvRun({ ...base, mno: 4, haiku: async () => ({ json: { points: ['15분 1.1%'], weak: false } }), ask: async () => ({ json: { decision: 'BUY' } }) });
  assert.equal(X, null, '같은 회의 두 번 안 함');
  said.length = 0;
  X = await W.dvRun({ ...base, mno: 5, say: t => said.push(t), haiku: async () => ({ json: { points: ['15분 1.1%'], weak: false } }), ask: async () => ({ json: { decision: 'BUY', confidence: 80, risk_codes: ['notice', 'resistance'] } }) });
  assert.equal(X, null, '🔧 검사: 다시 답한 승우가 HARD 위험(공지)을 적었으면 안 삼'); assert.match(said.at(-1), /위험 notice → 관망 그대로$/);
  X = await W.dvRun({ ...base, mno: 6, haiku: async () => ({ json: { points: ['15분 1.1%'], weak: false } }), ask: async () => ({ json: { decision: 'BUY', confidence: 80, risk_codes: ['resistance'] } }) });
  assert.equal(X.k, 0.5, '저항은 타이밍이라 됨');
});

// ── 회의 (agents) ─────────────────────────────────────────────────────
const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price, atr: price * 0.01 }, q: 0, sim: null, book: null,
  sf: { price, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 64, paceX: 1.3, depthRatio: 1.2 } });
const none = { metric: 'none', op: '>=', thr: 0 };
function fakeLLM(aceSeq, picks, score = () => 2, dvJ = { points: ['15분 수익 1.1%', '지어낸 9.99%'], weak: false }) {
  const calls = [], reqs = []; let ai = 0;
  return { calls, reqs, async ask(q) {
    const { who } = q; calls.push(q.bill || who); reqs.push(q);
    const items = picks.map(p => ({ market: p.market, score: score(p.market), view: '좋음', evidence: ['근거 1'] }));
    let j;
    if (q.bill === 'ACE_DV') j = dvJ;
    else if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [], items };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
    else if (who === 'BULL') j = { conclusion: '사자', text: '숫자 근거', claims: [{ metric: 'r15', op: '>=', thr: 1, and: none }] };
    else if (who === 'BEAR') j = { conclusion: '사지 말자', text: '숫자 근거', claims: [{ metric: 'buy', op: '<=', thr: 50, and: none }] };
    else if (who === 'BLITZ') j = { stop_price: picks[0].ticker.price * 0.99, target_price: picks[0].ticker.price * 1.02, size_pct: 50, rationale: '', summary: '계획' };
    else if (who === 'ACE') j = { ...aceSeq[Math.min(ai++, aceSeq.length - 1)] };
    else if (who === 'ZEN') j = { verdict: 'BUY', conviction: 85, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: [] };
    else j = { summary: who, approve: true, size_multiplier: 1, risk_codes: [], view: '찬성' };
    return { json: j, text: JSON.stringify(j) };
  } };
}
const ctx = (picks, extra = {}, cfg = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, aceSign: 'haiku', aceMore: 'off', stfPlan: 'off', style: 'swing', relayUrl: '', strongFast: false, maxReview: 1, probeBand: 0, aceVeto: 'off', ...cfg }, snap: { picks, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-25', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 64, zenOff: true, ...extra,
});
const io = () => { const said = []; return { said, say: (a, t) => said.push([a, String(t)]), busy() {}, note() {}, recall: () => [] }; };
const AAA = [pick('KRW-AAA', '에이', 1000)];
const HOLD = { decision: 'HOLD', verdict: 'reject', confidence: 40, size_multiplier: 1, premortem: '', risk_codes: ['chasing_top'], risk_evidence: 'r15 1.1%', summary: '관망 15분 +1.1% 추격' };
const BUY = { decision: 'BUY', verdict: 'approve', confidence: 80, size_multiplier: 1, premortem: '', risk_codes: [], risk_evidence: '', summary: '산다 15분 +1.1%' };

test('🗣 회의: 승우 관망 → Haiku(장부 ACE_DV) → 승우 한 번 더 (같은 지시문) → 매수 · 꼬리표 dv · ×0.5 · ⚙ 끔이면 안 부름', async () => {
  mem.clear();
  let llm = fakeLLM([HOLD, BUY], AAA), o = io();
  let r = await A.runResearch(llm, ctx(AAA), o);
  const aces = llm.reqs.filter(q => q.who === 'ACE' && !q.bill);
  assert.ok(llm.calls.includes('ACE_DV'), llm.calls.join(','));
  assert.equal(aces.length, 2); assert.equal(aces[1].system, aces[0].system, '같은 지시문 (캐시)'); assert.ok(aces[1].user.startsWith(aces[0].user)); assert.match(aces[1].user, /🗣 사는 쪽 의견[^]*- 15분 수익 1\.1%/); assert.doesNotMatch(aces[1].user, /9\.99/);
  const dq = llm.reqs.find(q => q.bill === 'ACE_DV'); assert.equal(dq.system, W.DV_SYS); assert.equal(dq.who, 'ACE');
  assert.equal(r.decision, 'BUY', o.said.map(x => x[1]).join('\n')); assert.equal(r.dv, 1); assert.equal(r.dvK, 0.5); assert.equal(r.ai?.dv, 1); assert.equal(r.ace.dv, 1);
  assert.ok(o.said.some(([w, t]) => w === 'ACE' && /^🗣 에이: 승우 관망 → 사는 쪽 근거 듣고 다시 → 매수 ×0\.5/.test(t)), o.said.map(x => x[1]).join('\n'));
  mem.clear();
  llm = fakeLLM([HOLD, BUY], AAA); o = io();
  r = await A.runResearch(llm, ctx(AAA, {}, { devil: 'off' }), o);
  assert.ok(!llm.calls.includes('ACE_DV')); assert.notEqual(r.decision, 'BUY'); assert.equal(r.dv, undefined);
  mem.clear();
  llm = fakeLLM([{ ...HOLD, risk_codes: ['btc_drop'] }, BUY], AAA); o = io();
  r = await A.runResearch(llm, ctx(AAA), o);
  assert.ok(!llm.calls.includes('ACE_DV'), 'HARD 위험이면 안 부름');
});
test('⚖ 회의: 바닥 켜짐/꺼짐 합계 차이 · 줄 wfD · 점수 진단 한 줄', async () => {
  mem.clear();
  const wts = { DIANA: { n: 20, w: 0.3 }, LEVI: { n: 20, w: 0.3 }, NOVA: { n: 20, w: 0.3 }, VIBE: { n: 20, w: 0.3 }, TARO: { n: 20, w: 0.3 }, TAPE: { n: 20, w: 0.3 } };
  const cfg = { wgtKeep: 'off' };
  let llm = fakeLLM([BUY], AAA), r = await A.runResearch(llm, ctx(AAA, { weights: wts }, cfg), io());
  const on = r.board.find(b => b.market === 'KRW-AAA');
  mem.clear();
  llm = fakeLLM([BUY], AAA); r = await A.runResearch(llm, ctx(AAA, { weights: wts }, { ...cfg, wFloor: 'off' }), io());
  const off = r.board.find(b => b.market === 'KRW-AAA');
  assert.ok(on.total > off.total, `${on.total} > ${off.total}`);
  assert.ok(on.wfD > 0 && off.wfD > 0, `${on.wfD} ${off.wfD}`);
  assert.ok(Math.abs(+(on.total - off.total).toFixed(2) - on.wfD) <= 0.02, `${on.total - off.total} vs ${on.wfD}`);
  const SD = await import('../../app/js/scorediag.js');
  assert.equal(W.wfDiagLine({ VIBE: 0.41, LEVI: 0.38, TARO: 0.84 }, {}, k => ({ VIBE: '영민', LEVI: '헌재' })[k] || k), '⚖ 헌재 무게 바닥 ×0.7 (원래 ×0.38) · 영민 무게 바닥 ×0.7 (원래 ×0.41)');
  assert.match(W.wfDiagLine({ VIBE: 0.41 }, { wFloor: 'off' }), /꺼짐/);
  assert.equal(typeof SD.scoreDiag([], { sd: { [W.kd(Date.now())]: { w: { VIBE: 0.41 } } }, ng: {} }).wr, 'object');
  assert.equal(SD.scoreDiag([], { sd: { [W.kd(Date.now())]: { w: { VIBE: 0.41 } } }, ng: {} }).wr.VIBE, 0.41);
  assert.match(read('app/js/scorediag.js'), /o\.wfLine\(D\.wr \|\| \{\}\)/); assert.match(read('app/js/main.js'), /wfLine: wr => wfDiagLine\(wr, engine\.cfg, nameOf\)/);
});

// ── 카드 · 폰 ─────────────────────────────────────────────────────────
test('🔎 관문 현황 줄 · 서버 → 폰 작게 · 다듬기', () => {
  mem.clear();
  W.wfNote({ up: ['A', 'B'], dn: [], sh: [] }, NOW); W.dvTake(1, NOW); W.dvMarkBuy(NOW);
  const T = [tr(1, 0.5, { wf: 1 }), tr(2, -0.2, { dv: 1 })];
  const x = W.wfSum({ mode: 'dry' }, NOW, { trades: T });
  assert.deepEqual(x, { f: [2, 0.7, 2, 0, 0, 1, 0.5], v: [2, 1, 1, 1, -0.2] });
  assert.ok(JSON.stringify(x).length < 120);
  assert.deepEqual(W.wfIn(JSON.parse(JSON.stringify(x))), x);
  assert.equal(W.wfIn(null), null);
  const L = W.wfLines(x);
  assert.match(L[0], /^⚖ 무게 바닥 ×0\.7 \(실전\): 덕분에 기준 넘은 후보 오늘 2 · 산 거래 최근 1건 합 \+0\.50%/);
  assert.match(L[1], /^🗣 사는 쪽 의견 \(실전\): 오늘 1\/30번 · 매수로 바뀜 1/);
  assert.match(W.wfCard(x), /⚖ 무게 바닥 덕분에|덕분에 기준 넘은 후보 오늘 2/);
  assert.equal(W.wfCard(null), '');
});

// ── ⚙ 네 곳 · 옮기기 · 백업 · 📋 · SW · 비용 · README · 고정 파일 ─────────
test('⚙ 네 곳 · 옮기기 · 💾 LEVER_KEYS · 📋 · SW · 💸 비용 줄 · ☁️ · README · 고정 파일 안 건드림', async () => {
  for (const [k, d] of [['wFloor', 'live'], ['devil', 'live']]) {
    assert.equal(S.DEFAULT_SETTINGS[k], d, k);
    assert.match(read('app/index.html'), new RegExp(`<select name="${k}"><option value="${d}">`), k);
    assert.match(read('app/js/settingsui.js'), new RegExp(`^\\s*${k}: \\['proof', `, 'm'), k);
  }
  assert.equal(S.DEFAULT_SETTINGS.wFloorX, 0.7); assert.match(read('app/index.html'), /<input name="wFloorX" type="number"/);
  assert.equal(S.DEFAULT_SETTINGS.wfV1, 1);
  const m = read('app/js/main.js');
  assert.match(m, /for \(const k of \['wFloor', 'devil'\]\) if \(f\.elements\[k\]\) f\.elements\[k\]\.value = /);
  assert.match(m, /for \(const k of \['wFloor', 'devil'\]\) if \(f\.elements\[k\]\) c\[k\] = /);
  assert.match(m, /w === 'ACE_DV' \? '🗣 반대 의견'/); assert.match(m, /🗣 사는 쪽 \$\{won/);
  assert.match(m, /abCard\(abNow\(\)\) \+ wfCard\(wfNow\(\)\)/);
  const v = S.wfFixS({ wFloor: 'x', devil: 'off', wFloorX: 9 });
  assert.deepEqual([v.wFloor, v.devil, v.wFloorX, v.wfV1], ['live', 'off', 0.7, 1]);
  assert.equal(S.wfFixS({ wFloorX: '0.6' }).wFloorX, 0.6);
  localStorage.setItem('pt.settings', JSON.stringify({ devil: 'off' })); assert.equal(S.wfMigrate(), true);
  const sv = JSON.parse(localStorage.getItem('pt.settings')); assert.deepEqual([sv.wFloor, sv.devil, sv.wfV1], ['live', 'off', 1]); assert.equal(S.wfMigrate(), false);
  const B = await import('../../app/js/backup.js');
  for (const k of ['wfSt', 'dvaSt']) assert.ok(B.LEVER_KEYS.includes(k), k);
  assert.match(read('app/js/backup.js'), /if \(!\(o\.wfV1 >= 1\)\) wfFixS\(o\);/);
  assert.match(read('app/sw.js'), /'js\/wfloor\.js'/);
  const PB = await import('../../app/js/proofboard.js');
  for (const id of ['wFloor', 'devil']) assert.ok(PB.pbLanes().some(l => l.id === id), id);
  const J = await import('../../app/js/journal.js'); assert.equal(J.SUB_WHO.ACE_DV, 'ACE');
  const N = await import('../../app/js/names.js'); assert.equal(N.nameOf('ACE_DV'), '🗣 반대 의견');
  assert.match(read('app/js/srvhost.js'), /wf: \(\(\) => \{ try \{ return wfSum\(cfg, now, \{ trades \}\)/);
  assert.match(read('app/js/viewer.js'), /st\.wf = wfIn\(M\.wf\)/);
  assert.match(read('app/js/simpass.js'), /import\('\.\/wfloor\.js'\)\.then\(m => m\.wfInstall\(Engine\)\)/);
  const md = read('app/README.md'); const i = md.indexOf('## v228.150 ⚖ 직원 무게 바닥 · 🗣 승우 관망 때 사는 쪽 의견 한 번 더');
  assert.ok(i > 0, 'README 절');
  for (const f of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js', 'app/js/exitx.js', 'app/js/labhr.js']) assert.ok(!/wfloor|wFloor|devil|ACE_DV/.test(read(f)), f);
  assert.ok(read('app/js/engine.js').trimEnd().endsWith('installSp(Engine);'));
  assert.doesNotMatch(read('app/js/wfloor.js'), /claude-|haiku-\d/i, '모델 이름 없음 (DP.haiku 를 씀)');
});
test('🔧 엔진 감싸기: s2SizeX 작은 쪽 · 끔이면 안 삼 · 키운 배수 뺌 · 10분 자동 쉼', async () => {
  mem.clear();
  class E { constructor() { this.cfg = { mode: 'dry', style: 'scalp' }; this.said = []; this.ui = { say: (a, t) => this.said.push(t) }; this.st = {}; } s2SizeX() { return null; } async propose() { return 'buy'; } lateCheck(r, n, o) { return o || null; } async approveNow() { return 'ok'; } v175Tick() { return 1; } log() {} starOn() { return true; } }
  W.wfInstall(E); W.wfInstall(E);
  const e = new E();
  assert.equal(e.s2SizeX({ market: 'A' }), null);
  assert.deepEqual(e.s2SizeX({ market: 'A', dv: 1, dvK: 0.5, guard: { size_multiplier: 1 } }).m, 0.5);
  assert.equal(e.s2SizeX({ market: 'A', dv: 1, dvK: 0.5, guard: { size_multiplier: 1 }, need: 1.79, board: [{ market: 'A', total: 2 }] }), null, '⭐ 미만 ×0.5 가 뒤에서 걸림 → 더 안 줄임');
  e.cfg = { mode: 'dry' }; // 🔧 검사: ⚡ 스캘핑이 아니면 엔진의 ⭐ 미만 ×0.5 가 안 걸림 → 예상하지 않고 ×0.5 그대로 (×1 로 새지 않게)
  assert.equal(e.s2SizeX({ market: 'A', dv: 1, dvK: 0.5, guard: { size_multiplier: 1 }, need: 1.79, board: [{ market: 'A', total: 2 }] }).m, 0.5);
  e.cfg = { mode: 'dry', style: 'scalp' };
  assert.deepEqual(e.lateCheck({ market: 'A', dv: 1 }, 5, {}), { noWait: true }, '🔧 검사: 사는 쪽 의견 매수는 ⏱ 대기 작전으로 안 바뀜');
  assert.equal(e.lateCheck({ market: 'A' }, 5, null), null);
  assert.equal(await e.propose({ market: 'A', dv: 1 }), 'buy');
  assert.equal(W.dvState().d[W.kd(Date.now())].b, 1);
  e.cfg = { mode: 'dry', devil: 'off' };
  assert.equal(await e.propose({ market: 'A', dv: 1, name: '에이' }), 'conf'); assert.match(e.said.at(-1), /꺼져/);
  e.st.pending = { krw: 15000, cbx: 1.5, stopPct: 0.5, ai: { dv: 1 } };
  await e.approveNow(); assert.equal(e.st.pending.krw, 10000);
  assert.equal(e.v175Tick(), 1);
});
test('🔧 검사: 🤏 작게 사기 실패로 막은 관망엔 사는 쪽 의견 안 붙음 · 사는 쪽 의견 매수엔 📝 다인 5번 절반 대기 작전 안 붙음', () => {
  const s = read('app/js/agents.js');
  assert.match(s, /a\.decision === 'HOLD' && !a\.am && !a\.amS && !amX\?\.w/);
  assert.match(s, /z\?\.ad === '5' && adZ0 && a\.decision === 'BUY' && !bh && !a\.dv\)/);
});
