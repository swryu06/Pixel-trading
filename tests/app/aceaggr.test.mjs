// 🔥 v228.x 승우 공격 성향 · 🪙 애매하면 작게 사기 (대표님 결정 '1,2')
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
Object.assign(S.DEFAULT_SETTINGS, { aceSign: 'haiku', aceFast: 'off' }); // ⚡ v228.240 빠른 결재 전 요청을 보는 시험
const A = await import('../../app/js/agents.js');
const G = await import('../../app/js/aceaggr.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-28T03:00:00Z');
const tr = (i, pct, ai, mode = 'dry') => ({ id: 't' + i, opened: new Date(NOW - (100 - i) * 60e3).toISOString(), pct, mode, ai });

// ── 순수 ──────────────────────────────────────────────────────────────
test('🔥 모드 · 위험 신호 목록 = 회의 risk_codes 목록 · 지시문 한 줄 (끄면 없음)', () => {
  assert.equal(G.agMode({}), 'live'); assert.equal(G.agMode({ aceAggr: 'off' }), 'off'); assert.equal(G.agMode({ aceAggr: 'x' }), 'live');
  assert.deepEqual([...G.AG_CODES].sort(), Object.keys(A.RISKS).sort());
  assert.equal(G.agPrompt({ aceAggr: 'off' }, true), '');
  const t = G.agPrompt({}, true);
  assert.match(t, /관망도 비용입니다 \(놓친 기회\)/); assert.match(t, /비용을 뺀 기대 수익이 플러스면 삽니다/); assert.match(t, /애매하면 관망 말고 small_buy\(작게 사기\)/); assert.match(t, /못 고르면 코드가 작은 크기 매수로 바꿉니다/);
  assert.match(G.agPrompt({}, false), /크기를 줄인 매수를 고르세요/); assert.doesNotMatch(G.agPrompt({}, false), /0\.25~0\.3/, 'ACE_TIMING(0.25~0.5)과 안 부딪힘');
  assert.doesNotMatch(t, /×0\.3/, '👔 거절권만 ×0.5 안내와 안 부딪힘 (숫자 없음)');
  assert.equal(G.agPrompt({}, true), G.agPrompt({ aceAggr: 'live' }, true), '고정 문장 (캐시 그대로)');
});
test('🪙 바꿔도 되나: 관망 · 코드 없음 · HARD 없음 · 기대 수익 + 만 · 다른 길·끔·표본 감사·못 읽음이면 안 함', () => {
  const bar = { need: 50, min: 40 };
  const o = { cfg: {}, a: { decision: 'HOLD', risk_codes: [] }, bar, hard: '', ev: 0.12 };
  assert.equal(G.agWhyNot(o), '');
  assert.equal(G.agWhyNot({ ...o, a: { decision: 'HOLD', risk_codes: ['made_up'] } }), '', '목록 밖 코드는 위험 신호 아님');
  assert.match(G.agWhyNot({ ...o, a: { decision: 'HOLD', risk_codes: ['resistance'] } }), /위험 신호 resistance/);
  assert.match(G.agWhyNot({ ...o, hard: 'spread' }), /막음 spread/);
  assert.match(G.agWhyNot({ ...o, ev: -0.05 }), /기대 수익/); assert.match(G.agWhyNot({ ...o, ev: null }), /기대 수익/);
  assert.equal(G.agWhyNot({ ...o, cfg: { aceAggr: 'off' } }), '끔');
  assert.equal(G.agWhyNot({ ...o, cfg: { mode: 'hand' } }), '직접 주문');
  for (const k of ['skip', 'veto', 'cf']) assert.equal(G.agWhyNot({ ...o, [k]: true }), '승우 결재 아님', k);
  assert.equal(G.agWhyNot({ ...o, unread: true }), '답을 못 읽음');
  for (const k of ['am', 'amS', 'dv', 'av']) assert.equal(G.agWhyNot({ ...o, a: { ...o.a, [k]: 1 } }), '다른 길', k);
  assert.equal(G.agWhyNot({ ...o, busy: true }), '다른 길', '다인 대기 한 줄 관망');
  assert.equal(G.agWhyNot({ ...o, rest: true }), '👔 거절권만 쉼');
  assert.equal(G.agWhyNot({ ...o, a: { decision: 'BUY', risk_codes: [] } }), '관망 아님');
  // enforceRisk 가 코드 없는 반대를 낮은 확신 매수로 넘겼는데 🎚 기준 아래 → 곧 관망이라 같은 '관망'
  assert.ok(G.agHeld({ decision: 'BUY', forced: 'HOLD', confidence: 35 }, bar));
  assert.ok(!G.agHeld({ decision: 'BUY', forced: 'HOLD', confidence: 45 }, bar), '기준 안이면 이미 삼');
});
test('🪙 바꾸기 · 꼬리표: 승인 · 확신은 기준으로 · 크기 위원회 상한 · ag/agK · 🔥 켠 채 산 것 agS · 기준 아래(bh)면 꼬리표 없음', () => {
  const a = { decision: 'HOLD', verdict: 'reject', confidence: 30, size_multiplier: 0, risk_codes: [] };
  G.agApply(a, { bar: { need: 50, min: 40 }, cap: 0.6 });
  assert.deepEqual([a.decision, a.verdict, a.confidence, a.ag, a.agK, a.noCal, a.forced, a.size_multiplier], ['BUY', 'approve', 50, 1, 0.3, true, 'ag', 0.6]);
  const R = { decision: 'BUY', ai: { am: '1' } };
  assert.deepEqual(G.agRes(R, { a }), { decision: 'BUY', ag: 1, agK: 0.3, ai: { am: '1', ag: 1 } });
  assert.deepEqual(G.agRes(R, { a: {}, on: true }), { decision: 'BUY', ai: { am: '1', agS: 1 } });
  assert.equal(G.agRes(R, { a: {}, on: true, skip: true }), R, '🤖 코드 판정은 승우 아님');
  for (const k of ['forced', 'am', 'dv', 'av', 'adW']) assert.equal(G.agRes(R, { a: { [k]: 1 }, on: true }), R, `${k}: 코드·다른 길이 바꾼 매수는 agS 아님`);
  assert.equal(G.agRes(R, { a: {}, on: false }), R);
  assert.equal(G.agRes(R, { a, bh: 1 }), R);
  assert.equal(G.agRes({ decision: 'HOLD' }, { a, on: true }).ai, undefined);
  assert.equal(G.agSay('에이'), '🪙 승우 관망 → 작게 사기 ×0.3 에이: 관망 이유 없음');
});
test('🪙 크기: 키운 배수 빼기 (한 번만) · 나눠 사기도', () => {
  const pd = { krw: 30000, cbx: 1.5, stopPct: 0.6, ai: { ag: 1 } };
  assert.deepEqual(G.agCap(pd, { feePct: 0.04, slippagePct: 0.05 }), { krw: 20000, tot: 30000 }); assert.equal(pd.krw, 20000);
  assert.equal(G.agCap(pd), null, '한 번만');
  assert.equal(G.agCap({ krw: 1000, ai: {} }), null);
  assert.equal(G.agCap({ krw: 1000, ai: { ag: 1 } }), null, '키운 배수 없으면 그대로');
  const pd2 = { krw: 10000, dca: { S: 30000, k1: 10000, k2: 10000 }, sizeK: 1.5, stopPct: 0.5, ai: { ag: 1 } };
  assert.deepEqual(G.agCap(pd2), { krw: 20000, tot: 30000 }); assert.equal(pd2.dca.S, 20000);
});
test('🔎 카드 줄 · 서버 → 폰 숫자 5개 · 다듬기', () => {
  mem.clear();
  G.agTake(NOW); G.agTake(NOW); G.agMarkBuy(NOW);
  const T = [tr(1, 0.5, { ag: 1 }), tr(2, -0.2, { agS: 1 }), tr(3, 9, { dv: 1 }), tr(4, 1, { ag: 1 }, 'live')];
  const x = G.agSum({ mode: 'dry' }, NOW, { trades: T });
  assert.deepEqual(x, [2, 2, 1, 2, 0.3, 0]);
  assert.ok(JSON.stringify(x).length < 40);
  assert.deepEqual(G.agIn(JSON.parse(JSON.stringify(x))), x);
  assert.equal(G.agIn(null), null); assert.deepEqual(G.agIn([7, -1, 'x', 99, 'y']), [0, 0, 0, 15, null, 0]); assert.deepEqual(G.agIn([1, 0, 0, 0, null, 9]), [1, 0, 0, 0, null, 3]);
  assert.equal(G.agLine(x), '🔥 승우 공격: 실전 · 작게 사기 전환 오늘 2/15 (산 것 1) · 최근 2건 합 +0.30%');
  assert.equal(G.agLine(G.agSum({ aceAggr: 'off' }, NOW, { trades: [] })), '🔥 승우 공격: 꺼짐 · 작게 사기 전환 오늘 2/15 (산 것 1) · 최근 0건');
  assert.match(G.agCard(x), /🔥 승우 공격: 실전/); assert.equal(G.agCard(null), '');
  const many = Array.from({ length: 20 }, (_, i) => tr(i, 0.1, { agS: 1 }));
  assert.equal(G.agSum({}, NOW, { trades: many })[3], 15, '최근 15건');
});

// ── 회의 (agents) ─────────────────────────────────────────────────────
const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price, atr: price * 0.01 }, q: 0, sim: null, book: { spreadPct: 0.05 },
  sf: { price, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 64, paceX: 1.3, depthRatio: 1.2 } });
const none = { metric: 'none', op: '>=', thr: 0 };
function fakeLLM(aceSeq, picks) {
  const calls = [], reqs = []; let ai = 0;
  return { calls, reqs, async ask(q) {
    const { who } = q; calls.push(q.bill || who); reqs.push(q);
    const items = picks.map(p => ({ market: p.market, score: 2, view: '좋음', evidence: ['근거 1'] }));
    let j;
    if (q.bill === 'ACE_DV') j = { points: ['15분 수익 1.1%'], weak: false };
    else if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [], items };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
    else if (who === 'BULL') j = { conclusion: '사자', text: '숫자 근거', claims: [{ metric: 'r15', op: '>=', thr: 1, and: none }] };
    else if (who === 'BEAR') j = { conclusion: '사지 말자', text: '숫자 근거', claims: [{ metric: 'buy', op: '<=', thr: 50, and: none }] };
    else if (who === 'BLITZ') j = { stop_price: picks[0].ticker.price * 0.99, target_price: picks[0].ticker.price * 1.03, size_pct: 50, rationale: '', summary: '계획' };
    else if (who === 'ACE') j = { ...aceSeq[Math.min(ai++, aceSeq.length - 1)] };
    else if (who === 'ZEN') j = { verdict: 'BUY', conviction: 85, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: [] };
    else j = { summary: who, approve: true, size_multiplier: 1, risk_codes: [], view: '찬성' };
    return { json: j, text: JSON.stringify(j) };
  } };
}
const ctx = (picks, cfg = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, aceMore: 'off', stfPlan: 'off', style: 'swing', relayUrl: '', strongFast: false, maxReview: 1, probeBand: 0, aceVeto: 'off', ...cfg }, snap: { picks, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-25', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 64, zenOff: true,
});
const io = () => { const said = []; return { said, say: (a, t) => said.push([a, String(t)]), busy() {}, note() {}, recall: () => [] }; };
const AAA = [pick('KRW-AAA', '에이', 1000)];
const HOLD0 = { decision: 'HOLD', verdict: 'reject', confidence: 62, size_multiplier: 1, premortem: '', risk_codes: [], risk_evidence: '', summary: '관망 (그냥 애매)' };

test('🪙 회의: 승우 관망 · 위험 신호 없음 → 작게 사기 ×0.3 (꼬리표 ag · 🗣 사는 쪽 의견 안 부름) · 코드 있으면 안 바꿈 · ⚙ 끄면 예전', async () => {
  mem.clear();
  let llm = fakeLLM([HOLD0], AAA), o = io();
  let r = await A.runResearch(llm, ctx(AAA), o);
  const log = o.said.map(x => x.join(' ')).join('\n');
  assert.equal(r.decision, 'BUY', log); assert.equal(r.ag, 1); assert.equal(r.agK, 0.3); assert.equal(r.ai?.ag, 1); assert.equal(r.ace.ag, 1);
  assert.ok(o.said.some(([w, t]) => w === 'ACE' && t === '🪙 승우 관망 → 작게 사기 ×0.3 에이: 관망 이유 없음'), log);
  assert.ok(!llm.calls.includes('ACE_DV'), '🗣 같은 회의에 안 붙음');
  const ace = llm.reqs.find(q => q.who === 'ACE');
  assert.ok(ace.system.includes(G.AG_STANCE(false).trim()) || ace.system.includes(G.AG_STANCE(true).trim()), '지시문에 공격 원칙');
  // 위험 신호가 있으면 그대로 관망 (뒤 🗣 길로)
  mem.clear();
  llm = fakeLLM([{ ...HOLD0, risk_codes: ['downtrend'], risk_evidence: '1시간 −1.2%' }], AAA); o = io();
  r = await A.runResearch(llm, ctx(AAA), o);
  assert.notEqual(r.decision, 'BUY'); assert.equal(r.ag, undefined);
  // ⚙ 끔: 지시문에 없음 · 안 바꿈
  mem.clear();
  llm = fakeLLM([HOLD0], AAA); o = io();
  r = await A.runResearch(llm, ctx(AAA, { aceAggr: 'off', devil: 'off' }), o);
  assert.equal(r.ag, undefined); assert.ok(!o.said.some(([, t]) => /🪙/.test(t)));
  assert.ok(!llm.reqs.find(q => q.who === 'ACE').system.includes('🔥 공격 원칙'));
  // 승우가 산 것 (🔥 켠 채) → agS
  mem.clear();
  llm = fakeLLM([{ ...HOLD0, decision: 'BUY', verdict: 'approve', confidence: 80, summary: '산다 15분 +1.1%' }], AAA);
  r = await A.runResearch(llm, ctx(AAA), io());
  if (r.decision === 'BUY' && !r.ag) assert.equal(r.ai?.agS, 1);
});
test('🔧 엔진 감싸기: s2SizeX ×0.3 작은 쪽 · 끄면 안 삼 · 키운 배수 뺌 · 대기 작전으로 안 바뀜 · 산 것 셈', async () => {
  mem.clear();
  class E { constructor() { this.cfg = { mode: 'dry' }; this.said = []; this.ui = { say: (a, t) => this.said.push(t) }; this.st = {}; } s2SizeX() { return null; } async propose() { return 'buy'; } lateCheck(r, n, o) { return o || null; } async approveNow() { return 'ok'; } log() {} }
  G.agInstall(E); G.agInstall(E);
  const e = new E();
  assert.equal(e.s2SizeX({ market: 'A' }), null);
  assert.equal(e.s2SizeX({ market: 'A', ag: 1, guard: { size_multiplier: 1 } }).m, 0.3);
  assert.equal(e.s2SizeX({ market: 'A', ag: 1, guard: { size_multiplier: 0.25 } }), null, '이미 더 작음');
  assert.deepEqual(e.lateCheck({ market: 'A', ag: 1 }, 5, {}), { noWait: true });
  assert.equal(await e.propose({ market: 'A', ag: 1 }), 'buy');
  assert.equal(G.agState().d[G.kd(Date.now())].b, 1);
  e.cfg = { mode: 'dry', aceAggr: 'off' };
  assert.equal(await e.propose({ market: 'A', ag: 1, name: '에이' }), 'conf'); assert.match(e.said.at(-1), /꺼져/);
  e.st.pending = { krw: 15000, cbx: 1.5, stopPct: 0.5, ai: { ag: 1 } };
  await e.approveNow(); assert.equal(e.st.pending.krw, 10000);
});
test('🔧 두 번 안 삼: ⚖ 정찰 구제 · 🛎 회의 바닥은 ag 후보를 안 씀 · 🗣 은 관망일 때만', async () => {
  const AB = await import('../../app/js/abmeet.js'), MF = await import('../../app/js/meetfloor.js');
  const r = { market: 'A', pick: { ticker: { price: 1 } }, plan: {}, guard: {}, zen: {}, ace: {}, debate: [], analysts: [] };
  assert.equal(AB.wmOk(r), true); assert.equal(AB.wmOk({ ...r, ag: 1 }), false);
  assert.equal(MF.mfCand({ ...r, ag: 1 }, 'conf', {}), null);
  const s = read('app/js/agents.js');
  const iAg = s.indexOf('agApply(a, { bar'), iDv = s.indexOf('await dvRun(');
  assert.ok(iAg > 0 && iDv > iAg, '🪙 이 🗣 앞');
  assert.match(s, /abHardNo\(rr, ctx\.cfg, \{ b: top \}\)/, '점수판 큰 악재(hv)도 HARD');
  assert.match(s, /busy: !!au\?\.live && au\.act === 'W'/); assert.match(s, /avBlock\(ctx\.cfg\) === 'rest'/);
  assert.match(s, /OPP_RULE \+ ACE_TIMING\(amP\) \+ agPrompt\(ctx\.cfg, amP\) \+ FAIR_RULE/);
  assert.match(s, /ACE_TIMING\(false\) \+ agPrompt\(ctx\.cfg, false, false\) \+ RISK_RULE/);
  assert.doesNotMatch(G.agPrompt({}, false, false), /못 고르면 코드가/, '대기 작전 결재는 전환이 없어 그 말 없음');
});

// ── ⚙ 네 곳 · 옮기기 · 백업 · 📋 · SW · ☁️ · README · 고정 파일 ─────────
test('⚙ 네 곳 · 확신 기준 50 · 옮기기(60 → 50 한 번) · 켬/끔 따라 50↔60 · 💾 · 📋 · SW · ☁️ · README · 고정 파일 안 건드림', async () => {
  assert.equal(S.DEFAULT_SETTINGS.aceAggr, 'live'); assert.equal(S.DEFAULT_SETTINGS.minConfidence, 50); assert.equal(S.DEFAULT_SETTINGS.agV1, 1);
  assert.match(read('app/index.html'), /<select name="aceAggr"><option value="live">/);
  assert.match(read('app/js/settingsui.js'), /^\s*aceAggr: \['proof', /m);
  const m = read('app/js/main.js');
  assert.match(m, /if \(f\.elements\.aceAggr\) f\.elements\.aceAggr\.value = c\.aceAggr === 'off' \? 'off' : 'live';/);
  assert.match(m, /if \(f\.elements\.aceAggr\) c\.aceAggr = f\.elements\.aceAggr\.value === 'off' \? 'off' : 'live';/);
  assert.match(m, /S\.agSync\(c, B\.aceAggr, B\.minConfidence\)/);
  assert.match(m, /abCard\(abNow\(\)\) \+ wfCard\(wfNow\(\)\) \+ agCard\(agNow\(\)\)/);
  assert.deepEqual(S.agFixS({ minConfidence: 60 }), { minConfidence: 50, aceAggr: 'live', agV1: 1 });
  assert.equal(S.agFixS({ minConfidence: 70 }).minConfidence, 70, '직접 바꾼 값은 그대로');
  assert.equal(S.agFixS({ minConfidence: 60, aceAggr: 'off' }).minConfidence, 60, '끔이면 60 그대로');
  localStorage.setItem('pt.settings', JSON.stringify({ minConfidence: 60 })); assert.equal(S.agMigrate(), true);
  const sv = JSON.parse(localStorage.getItem('pt.settings')); assert.deepEqual([sv.minConfidence, sv.aceAggr, sv.agV1], [50, 'live', 1]); assert.equal(S.agMigrate(), false);
  assert.equal(S.agSync({ aceAggr: 'off', minConfidence: 50 }, 'live').minConfidence, 60);
  assert.equal(S.agSync({ aceAggr: 'live', minConfidence: 60 }, 'off').minConfidence, 50);
  assert.equal(S.agSync({ aceAggr: 'off', minConfidence: 55 }, 'live').minConfidence, 55);
  assert.equal(S.agSync({ aceAggr: 'live', minConfidence: 60 }, 'live').minConfidence, 60, '안 바꿨으면 그대로');
  assert.equal(S.agSync({ aceAggr: 'off', minConfidence: 50 }, 'live', 55).minConfidence, 50, '같은 저장에서 직접 50 으로 바꿨으면 그대로');
  assert.equal(S.agSync({ aceAggr: 'off', minConfidence: 50 }, 'live', 50).minConfidence, 60);
  const B = await import('../../app/js/backup.js');
  assert.ok(B.LEVER_KEYS.includes('aceAggrSt'));
  assert.match(read('app/js/backup.js'), /if \(!\(o\.agV1 >= 1\)\) agFixS\(o\);/);
  assert.match(read('app/sw.js'), /'js\/aceaggr\.js'/);
  const PB = await import('../../app/js/proofboard.js');
  assert.ok(PB.pbLanes().some(l => l.id === 'aceAggr'));
  assert.match(read('app/js/srvhost.js'), /ag: \(\(\) => \{ try \{ return agSum\(cfg, now, \{ trades \}\)/);
  assert.match(read('app/js/viewer.js'), /st\.ag = agIn\(M\.ag\)/);
  assert.match(read('app/js/simpass.js'), /import\('\.\/aceaggr\.js'\)\.then\(m => m\.agInstall\(Engine\)\)/);
  const md = read('app/README.md'); assert.ok(md.indexOf('\n## v228.162 🔥 승우 공격 성향 · 🪙 애매하면 작게 사기') >= 0, 'README 절'); assert.match(md, /\n## v228\.\S+ 🔥 승우 공격 자동 되돌림/); // 🌊 합친 뒤: 맨 앞 절은 아닐 수 있음
  for (const f of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js', 'app/js/exitx.js', 'app/js/labhr.js']) assert.ok(!/aceaggr|aceAggr/.test(read(f)), f);
  assert.ok(read('app/js/engine.js').trimEnd().endsWith('installSp(Engine);'));
  assert.doesNotMatch(read('app/js/aceaggr.js'), /claude-|haiku-\d|sonnet-\d|opus-\d/i, '모델 이름 없음');
});

test('🔧 오토 확신 기준: 예전 60 으로 켠 오토도 🔥 실전 · ⚙ 50 이면 ⚙ 따름 · 직접 고른 70 · 끔이면 예전 그대로', () => {
  class E { constructor() { this.cfg = { minConfidence: 50 }; this.st = { auto: { on: true, minConf: 60 } }; } get autoOn() { return !!this.st.auto?.on; } baseConf() { return this.cfg.minConfidence; } needConf() { return this.autoOn ? Math.max(this.baseConf(), this.st.auto.minConf) : this.baseConf(); } }
  G.agInstall(E);
  const e = new E();
  assert.equal(e.needConf(), 50);
  e.st.auto.minConf = 70; assert.equal(e.needConf(), 70, '직접 고른 값');
  e.st.auto.minConf = 60; e.cfg = { minConfidence: 60, aceAggr: 'off' }; assert.equal(e.needConf(), 60);
  e.cfg = { minConfidence: 55 }; assert.equal(e.needConf(), 60, '⚙ 직접 바꾼 값이면 예전 그대로');
  e.st.auto.on = false; e.cfg = { minConfidence: 50 }; assert.equal(e.needConf(), 50);
});

// ── ↩ 자동 되돌림 · 하루 한도 ──────────────────────────────────────────
const DAY = 86400e3, N = Date.now(); // 지금 시각 (agLive·agPrompt 는 지금 시각으로 봄)
const trC = (i, pct, ai = { ag: 1 }, mode = 'dry', t0 = N) => ({ id: 'c' + i, opened: new Date(t0 - (60 - i) * 60e3).toISOString(), at: new Date(t0 - (59 - i) * 60e3).toISOString(), pct, mode, ai });
test('↩ 되돌림: 8건 이상 합 < −1.5 → 3일 쉼 (7건이면 안 함 · −1.5 딱이면 안 함 · 다른 모드·꼬리표·아직 안 끝난 것 안 셈)', () => {
  mem.clear();
  const seven = Array.from({ length: 7 }, (_, i) => trC(i, -0.5));
  assert.equal(G.agTick({}, seven, N), null, '7건이면 안 함');
  const edge = Array.from({ length: 8 }, (_, i) => trC(i, -0.1875)); assert.equal(G.agTick({}, edge, N), null, '−1.5 딱은 안 함');
  const noise = [trC(20, -9, { dv: 1 }), trC(21, -9, { ag: 1 }, 'live'), { ...trC(22, -9), at: new Date(N + 60e3).toISOString() }, { ...trC(23, -9), gone: true }];
  assert.equal(G.agTick({}, [...seven, ...noise], N), null, '다른 꼬리표 · 다른 모드 · 앞으로 끝날 것 · 사라진 것 안 셈');
  assert.equal(G.agTick({ aceAggr: 'off' }, [...seven, trC(9, -0.5)], N), null, '끔이면 안 봄');
  const T = [...seven, trC(9, -0.5, { agS: 1 })];
  const r = G.agTick({}, () => T, N);
  assert.equal(r.n, 8); assert.equal(r.sum, -4);
  assert.equal(r.say, '🔥 승우 공격 모드 3일 쉼: 최근 8건 합 −4.00% → 원래 성향 (확신 60)');
  assert.equal(G.agTick({}, T, N + 60e3), null, '한 번만');
  assert.equal(G.agRestLeft(N), 3); assert.equal(G.agLive({}, N), false); assert.equal(G.agLive({}), false);
  assert.equal(G.agPrompt({}, true), '', '예전 지시문');
  assert.equal(G.agWhyNot({ cfg: {}, a: { decision: 'HOLD', risk_codes: [] }, bar: { need: 50, min: 40 }, ev: 1, now: N }), '쉼 (3일 남음)');
  assert.equal(G.agRes({ decision: 'BUY' }, { on: G.agLive({}), a: {} }).ai, undefined, '쉬는 동안 agS 꼬리표 없음');
  const x = G.agSum({}, N + DAY + 60e3, { trades: T });
  assert.equal(x[0], 1); assert.equal(x[5], 2); assert.match(G.agLine(x), /^🔥 승우 공격: 쉼 \(2일 남음\)/);
  assert.deepEqual(G.agIn(JSON.parse(JSON.stringify(x))), x);
  assert.equal(G.agMode({}), 'live', '⚙ 값은 그대로 (proofboard 상태)');
});
test('↩ 3일 뒤 다시 실전 · 쉼 끝난 뒤에 연 거래만 셈', () => {
  const st = G.agState(), end = st.rest.until;
  assert.equal(st.from, end);
  const T0 = Array.from({ length: 8 }, (_, i) => trC(i, -0.5));
  assert.equal(G.agRestLeft(end - 1), 1); assert.equal(G.agRestLeft(end), 0); assert.equal(G.agLive({}, end), true);
  assert.equal(G.agTick({}, T0, end + 60e3), null, '쉼 전 거래는 안 셈');
  assert.equal(G.agSum({}, end + 60e3, { trades: T0 })[3], 0);
  const T1 = [...T0, ...Array.from({ length: 7 }, (_, i) => trC(i, -1, { ag: 1 }, 'dry', end + DAY))];
  assert.equal(G.agTick({}, T1, end + DAY + 60e3), null, '쉼 뒤 7건');
  const r = G.agTick({}, [...T1, trC(8, -1, { ag: 1 }, 'dry', end + DAY)], end + DAY + 60e3);
  assert.equal(r?.n, 8, '쉼 뒤 8건이면 다시 쉼');
});
test('🪙 하루 15번 한도', () => {
  mem.clear();
  const o = { cfg: {}, a: { decision: 'HOLD', risk_codes: [] }, bar: { need: 50, min: 40 }, hard: '', ev: 0.12, now: N };
  for (let i = 0; i < 14; i++) G.agTake(N);
  assert.equal(G.agWhyNot(o), '');
  G.agTake(N); assert.equal(G.agWhyNot(o), '하루 한도');
  assert.equal(G.agWhyNot({ ...o, now: N + DAY }), '', '다음 날 다시');
});
test('↩ 엔진: tick 마다 한 번 점검 (보기만인 창·☁️ 서버 보기는 안 함) · 쉬는 동안 확신 60 (⚙ 값은 그대로 · 직접 고른 값 그대로)', async () => {
  mem.clear();
  const T = Array.from({ length: 8 }, (_, i) => trC(i, -0.5));
  S.save('journal', T);
  class E { constructor() { this.cfg = { mode: 'dry', minConfidence: 50 }; this.st = { auto: { on: true, minConf: 50 } }; this.logs = []; this.n = 0; } get autoOn() { return !!this.st.auto?.on; } baseConf() { return this.cfg.minConfidence; } needConf() { return this.autoOn ? Math.max(this.baseConf(), this.st.auto.minConf) : this.baseConf(); } async tick() { this.n++; return 'ok'; } log(t) { this.logs.push(t); } }
  G.agInstall(E);
  const e = new E();
  assert.equal(e.needConf(), 50);
  e.roOn = true; assert.equal(await e.tick(), 'ok'); assert.equal(e.logs.length, 0, '보기만인 창은 안 함'); assert.equal(G.agRestLeft(), 0);
  e.roOn = false; await e.tick(); await e.tick();
  assert.equal(e.n, 3); assert.equal(e.logs.length, 1, '말은 한 번'); assert.match(e.logs[0], /3일 쉼: 최근 8건 합 −4\.00%/);
  const c0 = e.cfg;
  assert.equal(e.needConf(), 60, '쉬는 동안 60'); assert.equal(e.cfg, c0, '⚙ 객체 그대로'); assert.equal(e.cfg.minConfidence, 50, '⚙ 값 그대로');
  e.st.auto.minConf = 70; assert.equal(e.needConf(), 70, '직접 고른 오토 값');
  e.st.auto.on = false; e.cfg = { mode: 'dry', minConfidence: 55 }; assert.equal(e.needConf(), 55, '직접 바꾼 ⚙ 값');
  e.cfg = { mode: 'dry', minConfidence: 50, aceAggr: 'off' }; assert.equal(e.needConf(), 50, '끔이면 예전 그대로');
  assert.match(read('app/js/aceaggr.js'), /const agRo = eng => \{ try \{ return !!eng\?\.roOn \|\| srvView\(\) \|\| roWatch\(\);/, '☁️ 서버 보기 폰은 안 함');
});
