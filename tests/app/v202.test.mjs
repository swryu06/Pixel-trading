// v202: 📉 매수 깔때기 · 🧾 회의 한 번에 여러 코인 결재 · 📐 코드 전용 매수 · 😴 제자리 정리
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const J = await import('../../app/js/journal.js');
const F = await import('../../app/js/funnel.js');
const CLm = await import('../../app/js/codelane.js');
const ST = await import('../../app/js/stale.js');
const MB = await import('../../app/js/multibuy.js');
const { runResearch } = await import('../../app/js/agents.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.UTC(2026, 11, 22, 3, 0); // 한국 12:00

// ── 📉 깔때기 ──────────────────────────────────────────────────────
test('📉 깔때기: 후보마다 빠진 곳 하나 · 그 앞 단계는 통과 · 빠짐 % · 가장 큰 병목 · 이유 표', () => {
  const s = { days: {} };
  F.fnRecord(s, [{ st: 'pre', why: '🚪 회의 문턱' }, { st: 'pre', why: '🚪 회의 문턱' }, { st: 'gate', why: '점수 기준 미달' }, { st: 'gate', why: '앞 순위 통과 (결재 안 함)' }, { st: 'gate', why: '점수 기준 미달' }, { st: 'ace', why: '승우 관망' }, { st: null }], T0);
  const sum = F.fnSum(s, T0, 1), { rows, big } = F.fnRows(sum);
  const r = Object.fromEntries(rows.map(x => [x.st, x]));
  assert.equal(r.scan.n, 7); assert.equal(r.pre.n, 5); assert.equal(r.pre.drop, 2); assert.equal(r.pre.pct, 29);
  assert.equal(r.setup.n, 5); assert.equal(r.gate.n, 2); assert.equal(r.gate.drop, 3); assert.equal(r.ace.n, 1); assert.equal(r.fill.n, 1);
  assert.equal(big, 'gate', '가장 많이 빠진 곳');
  assert.deepEqual(r.gate.why[0], ['점수 기준 미달', 2]);
  const html = F.fnCard(s, T0);
  assert.match(html, /⚠ 가장 큰 병목: <b>🗣 합의·토론 관문<\/b> \(3개 · 60% 빠짐 · 주로 점수 기준 미달\)/);
  assert.match(html, /<details><summary>최근 7일<\/summary>/);
  assert.match(F.fnBoardText(s, T0), /^📉 매수 깔때기 \(오늘\): 후보 7 → 결재 1 → 체결 1 · 병목 🗣 합의·토론 관문 60%/);
  assert.match(F.fnCard({ days: {} }, T0), /아직 센 후보가 없어요/);
});

test('📉 저장: 날짜(한국)마다 · 14일만 · 7일 합치기 · 차선 (신호 → 매수 · 이유)', () => {
  mem.clear();
  const s = F.fnLoad();
  for (let i = 0; i < 20; i++) F.fnRecord(s, [{ st: 'ace', why: 'x' }], T0 - i * 86400e3);
  F.fnLane(s, 'code', 'sig', '기대 < 문턱', T0); F.fnLane(s, 'code', 'sig', '기대 < 문턱', T0); F.fnLane(s, 'code', 'buy', '', T0);
  F.fnSave(s, T0);
  const s2 = F.fnLoad();
  assert.equal(Object.keys(s2.days).length, 14);
  assert.equal(F.fnSum(s2, T0, 7).p.scan, 7);
  assert.match(F.laneLine(F.fnSum(s2, T0, 1)), /📐 코드 매수 2→1 \(주로 기대 < 문턱\)/);
});

test('📉 회의 결과 → 빠진 곳: 다인 · 도현 · 리스크 팀 · 승우 · 확신도 · 크기 · 체결 · 🔟 · 📐 · 메모 글', () => {
  const res = {
    market: 'KRW-A', decision: 'BUY', ace: { decision: 'BUY' }, reason: 'ace',
    others: [{ market: 'KRW-B', reason: 'insp', decision: 'HOLD' }, { market: 'KRW-C', reason: 'zen', decision: 'AVOID', debate: [1] }, { market: 'KRW-D', reason: 'ace', decision: 'HOLD', ace: { decision: 'HOLD' }, guard: { team: { a: { approve: false }, b: { approve: false } } } }],
    extras: [{ market: 'KRW-E', decision: 'BUY', ace: {}, reason: 'ace', mj: 1 }],
    board: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'].map(x => ({ market: `KRW-${x}` })).map(b => (b.market === 'KRW-F' ? { ...b, ai0: 1 } : b.market === 'KRW-G' ? { ...b, hv: '큰 악재' } : b)),
    notes: { 'KRW-H': '토론 안 함: 📐 눌림 반등 기대 +0.01% < 비용 문턱 +0.08% (AI 0원)', 'KRW-I': '심사 안 함: 앞 순위가 통과' },
  };
  const d = Object.fromEntries(F.meetDrops(res, { passes: r => r.decision === 'BUY', props: { 'KRW-A': 'buy', 'KRW-E': 'lowconf' }, held: new Set(['KRW-A']) }).map(x => [x.m, [x.st, x.why]]));
  assert.deepEqual(d, {
    'KRW-A': [null, undefined], // 체결
    'KRW-B': ['insp', '🔍 다인 안 사기'], 'KRW-C': ['debate', '도현 회피'], 'KRW-D': ['risk', '리스크 팀 반대 2명'], 'KRW-E': ['conf', '🎚 확신도 < 문턱'],
    'KRW-F': ['ai', '🔟 AI 직원 앞 5개 밖'], 'KRW-G': ['setup', '🚫 큰 악재'], 'KRW-H': ['setup', '📐 기대 < 문턱'], 'KRW-I': ['gate', '앞 순위 통과 (결재 안 함)'],
  });
  assert.deepEqual(F.resultDrop({ reason: 'ace', decision: 'BUY', ace: {} }, true, 'buy', false), { st: 'fill', why: '대기 주문 (아직 안 삼)' });
  assert.deepEqual(F.resultDrop({ reason: 'ace', decision: 'BUY', ace: {} }, true, 'size', false), { st: 'size', why: '💰 크기·현금 모자람' });
  assert.deepEqual(F.resultDrop({ reason: 'ace', decision: 'HOLD', ace: { decision: 'HOLD' } }, false), { st: 'ace', why: '승우 관망' });
  assert.deepEqual(F.noteWhy('심사 안 함: 한 회의에 최대 3개까지'), ['gate', '한 회의 심사 수 한도']);
  assert.deepEqual(F.noteWhy('🚦 심사 안 함: 어차피 못 사요 (x)'), ['gate', '🚦 어차피 못 삼']);
});

test('📉 엔진: 훑기 → 회의 전 → 회의 → 매수 시도(감싼 propose) → 끝에 한 번 셈 · 회의 안 열림은 마지막 결과 이유', async () => {
  mem.clear();
  const { Engine } = await import('../../app/js/engine.js');
  assert.equal(Engine.prototype.propose.fnW, 1, 'propose 를 한 번만 감쌈');
  F.fnInstall(Engine.prototype); assert.equal(Engine.prototype.propose.fnW, 1);
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  e.st.positions = [];
  const now = Date.now();
  e.fnScan({ picks: [1, 2, 3, 4, 5] }); e.fnPre(3);
  e.fnProp({ market: 'KRW-A' }, 'lowconf');
  e.fnMeet({ market: 'KRW-A', decision: 'BUY', ace: {}, reason: 'ace', board: [{ market: 'KRW-A' }, { market: 'KRW-B', ai0: 1 }, { market: 'KRW-C' }], notes: { 'KRW-C': '심사 안 함: 앞 순위가 통과' } });
  const d = e.fnEnd(null);
  assert.equal(d.length, 5);
  assert.deepEqual(d.filter(x => x.st === 'pre').map(x => x.why), ['🛡 보호·공지·재토론·문턱·현금', '🛡 보호·공지·재토론·문턱·현금']);
  assert.equal(d.find(x => x.m === 'KRW-A').st, 'conf');
  // 회의 안 열림 (🚪 문턱): 후보 전부 '회의 전'
  e.fnScan({ picks: [1, 2] }); const lo = { at: Date.now() + 1, reason: 'gate' };
  assert.deepEqual(e.fnEnd(lo).map(x => x.why), ['🚪 회의 문턱', '🚪 회의 문턱']);
  assert.equal(e.fnEnd(lo), null, '한 번만');
  const sum = F.fnSum(F.fnLoad(), now, 1);
  assert.equal(sum.p.scan, 7); assert.equal(sum.p.pre, 3);
  // 차선 체결: 새 보유를 한 번만 셈
  e.st.positions = [{ market: 'KRW-X', via: 'codeLane', openedAt: now }, { market: 'KRW-Y', via: 'fast', openedAt: now }, { market: 'KRW-Z', via: 'meet', openedAt: now }];
  assert.equal(e.fnTick(now), 3); assert.equal(e.fnTick(now), 0);
  const ln = F.fnSum(F.fnLoad(), now, 1).ln;
  assert.equal(ln.code.buy, 1); assert.equal(ln.fast.buy, 1);
  // 엔진 연결 (한 줄씩)
  const src = read('app/js/engine.js');
  for (const re of [/this\.fnScan\?\.\(snap\);/, /this\.fnPre\?\.\(snap\.picks\.length\);/, /this\.fnMeet\?\.\(res\);/, /this\.fnEnd\?\.\(J\.lastOutcome\(\)\);/, /this\.fnTick\?\.\(\);/]) assert.match(src, re);
  const html = read('app/index.html');
  assert.match(html, /<h2>📉 매수 깔때기<\/h2>.*<div id="funnelcard"><\/div>/);
  assert.match(read('app/js/main.js'), /fnCard\(engine\.fnS\?\.\(\), Date\.now\(\), esc/);
});

// ── 🧾 여러 코인 결재 ────────────────────────────────────────────────
const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null });
const PICKS = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000), pick('KRW-CCC', '씨씨', 3000)];
function fakeLLM(script, sc = [3, 3, 3]) {
  const calls = [];
  return { calls, async ask({ who }) {
    calls.push(who);
    const items = PICKS.map((p, i) => ({ market: p.market, score: sc[i] ?? 0, view: '좋음', evidence: ['근거'] }));
    let j;
    if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
    else if (who === 'BULL' || who === 'BEAR') return { text: `${who} 의견`, json: null };
    else j = script[who].shift();
    return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
  } };
}
const ZEN = v => ({ verdict: v, conviction: 60, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: v === 'BUY' ? [] : ['sell_pressure'] });
const PLAN = { stop_price: 1900, target_price: 2100, size_pct: 50, rationale: '', summary: '' };
const GUARD = { aggressive: '', neutral: '', conservative: '', premortem: '부검', approve: true, size_multiplier: 1, summary: '' };
const ACE = (c = 70) => ({ decision: 'BUY', confidence: c, summary: '산다' });
const mctx = (extra = {}, cfg = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, codeCrew: false, style: 'swing', relayUrl: '', ...cfg }, snap: { picks: PICKS, market: {} }, day: { trades: 0, realized: 0, aiKRW: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, ...extra,
});
const io = () => { const said = []; return { said, say: (a, t) => said.push([a, t]), busy() {}, note() {}, recall: () => [] }; };

test('🧾 여러 코인 결재: 1등이 통과해도 다음 후보를 같은 관문(도현·리스크 팀·승우) 그대로 · 통과한 것은 평소 크기 extras · "2/3번째 후보 결재"', async () => {
  const llm = fakeLLM({ ZEN: [ZEN('BUY'), ZEN('BUY'), ZEN('HOLD')], BLITZ: [PLAN, PLAN, PLAN], GUARD: [GUARD, GUARD, GUARD], ACE: [ACE(), ACE()] });
  const o = io(), seen = [];
  const r = await runResearch(llm, mctx({ multiWhy: ws => { seen.push([...ws]); return ''; } }, { maxReview: 2 }), o);
  assert.equal(r.market, 'KRW-AAA'); assert.equal(r.decision, 'BUY');
  assert.deepEqual(r.extras.map(x => [x.market, x.mj, x.sizeX]), [['KRW-BBB', 1, undefined]], '평소 크기 (⭐ ×0.7 아님)');
  assert.equal(r.others.map(x => x.market).join(), 'KRW-CCC', '3번째는 도현 관망');
  assert.equal(llm.calls.filter(c => c === 'ZEN').length, 3, '지름길 없이 같은 토론·판정');
  assert.equal(llm.calls.filter(c => c === 'ACE').length, 2);
  assert.ok(o.said.some(([, t]) => /🧾 2\/3번째 후보 결재: 비비/.test(t)));
  assert.ok(o.said.some(([, t]) => /🧾 3\/3번째 후보 결재: 씨씨/.test(t)));
  assert.deepEqual(seen, [['KRW-AAA'], ['KRW-AAA', 'KRW-BBB']], '통과한 코인을 다 산다고 치고 자리 확인');
  assert.match(r.notes['KRW-BBB'], /^🧾 2번째 결재 · ✅ 승우 매수/);
});

test('🧾 멈춤: ⚙ 1개 · 자리·한도 없음 · AI 예산 20% 미만 · 엔진 없음(수동 결재) → 예전처럼 1등만', async () => {
  for (const [ex, cfg, why] of [[{ multiWhy: () => '' }, { multiJudge: 1 }, null], [{ multiWhy: () => '동시 보유 한도(3개)' }, {}, /동시 보유 한도/], [{ multiWhy: () => '', day: { trades: 0, realized: 0, aiKRW: 900 } }, { aiDailyBudgetKRW: 1000 }, /AI 예산 10%만 남음/], [{}, {}, null]]) {
    const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], GUARD: [GUARD], ACE: [ACE()] });
    const r = await runResearch(llm, mctx(ex, cfg), io());
    assert.equal(llm.calls.filter(c => c === 'ZEN').length, 1, JSON.stringify(cfg));
    assert.equal(r.extras.filter(x => x.mj).length, 0);
    if (why) assert.match(r.notes['KRW-BBB'], why);
  }
  assert.equal(MB.mjMax({}), 3); assert.equal(MB.mjMax({ multiJudge: 2 }), 2); assert.equal(MB.mjMax({ multiJudge: 9 }), 3); assert.equal(MB.mjMax({ multiJudge: 0 }), 3);
  assert.match(MB.mjStop({ cfg: {}, multiWhy: () => '' }, 11 * 60e3), /회의가 11분째/);
});

test('🧾 엔진 한도 셈: 통과한 코인 수만큼 자리·하루 횟수·손실 여유를 미리 셈 · 오토가 아니면 안 함', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  Object.assign(e.cfg, { mode: 'dry', style: 'scalp', maxOpen: 3, maxTradesPerDay: 10, dailyLossPct: 3, riskPerTradePct: 0.5, capitalKRW: 1e6, multiJudge: 3 });
  e.st.positions = [{ market: 'KRW-Q', qty: 1, entry: 1, cost: 1 }]; Object.assign(e.st.day, { trades: 0, realized: 0, startEquity: 1e6 }); e.st.cash = 1e6;
  assert.equal(e.mjWhy(['KRW-A']), '');
  assert.match(e.mjWhy(['KRW-A', 'KRW-B']), /동시 보유 한도\(3개\)/);
  e.cfg.maxOpen = 9; e.st.day.trades = 8; assert.match(e.mjWhy(['KRW-A', 'KRW-B']), /오늘 매수 한도/);
  e.cfg.multiJudge = 1; assert.equal(e.mjWhy([]), '⚙ 한 개만');
  e.cfg.multiJudge = 3; e.cfg.mode = 'hand'; assert.equal(e.mjWhy([]), '오토 모드가 아님');
  assert.match(read('app/js/engine.js'), /x\.mj \? `🧾 \$\{x\.name\}도 같은 회의 결재를 통과했습니다\. 평소 크기로 삽니다\.`/);
});

// ── 📐 코드 전용 매수 ───────────────────────────────────────────────
const SUX = (o = {}) => ({ id: 'pb', ko: '눌림 반등', ev: 0.4, trusted: true, strength: 0.8, st: { n: 200, w: 60, m: 0.3 }, y: { n: 100, w: 58 }, stopPct: 0.8, targetPct: 1.4, price: 1000, ...o });
test('📐 판정: 믿음 · 기대 ≥ 문턱 2배(최소 +0.1%) · 진짜 하락·손절 멂 없음 · 확신도 코드 칸 · 큰 악재 · 호가', () => {
  const k = { need: 0.16, conf: 50, cap: 2 };
  assert.equal(CLm.clCheck(SUX(), k).ok, true);
  assert.equal(CLm.clCheck(SUX({ trusted: false }), k).why, '📐 성적 아직 못 믿음');
  assert.match(CLm.clCheck(SUX({ ev: 0.15 }), k).why, /^기대 \+0\.15% < \+0\.16%/);
  assert.equal(CLm.clCheck(SUX({ rd: { until: 1 } }), k).why, '🧨 진짜 하락');
  assert.equal(CLm.clCheck(SUX({ far: [{}] }), k).why, '🛑 손절이 너무 멂');
  assert.match(CLm.clCheck(SUX({ stopPct: 2.5 }), k).why, /손절 −2\.5% > 한도 2%/);
  assert.match(CLm.clCheck(SUX({ ev: 0.17, strength: 0.1, st: { w: 36 }, y: { w: 36 } }), { ...k, conf: 60 }).why, /🎚 확신도 \d+ < 60/);
  assert.equal(CLm.clCheck(SUX({ st: null, y: null, strength: null }), k).why, '🎚 확신도 칸 모자람');
  assert.equal(CLm.clCheck(SUX(), { ...k, bad: '큰 악재 뉴스: 해킹' }).why, '🚫 큰 악재 뉴스: 해킹');
  assert.match(CLm.clCheck(SUX(), { ...k, spread: 0.6, spMax: 0.3 }).why, /호가 차이 0\.60% > 0\.3%/);
  assert.equal(CLm.clCheck(SUX(), { ...k, spread: null, spMax: 0.3 }).why, '호가 모름');
  const kn = CLm.clKnobs({ style: 'scalp' }); assert.equal(kn.need, Math.round(Math.max(2 * kn.floor, 0.1) * 1000) / 1000);
});

test('📐 크기 ×0.5 → 20번↑ 합계 ≥ 0 이면 ×1 · 1시간 6번 · 같은 코인 60분 · 큰 악재 기사', () => {
  const t = (pct, mode = 'dry') => ({ via: 'codeLane', pct, mode });
  assert.equal(CLm.clSizeK([], 'dry'), 0.5);
  assert.equal(CLm.clSizeK(Array.from({ length: 19 }, () => t(1)), 'dry'), 0.5);
  assert.equal(CLm.clSizeK(Array.from({ length: 20 }, (_, i) => t(i % 2 ? 0.2 : -0.2)), 'dry'), 1);
  assert.equal(CLm.clSizeK(Array.from({ length: 20 }, () => t(-0.1)), 'dry'), 0.5);
  assert.equal(CLm.clSizeK(Array.from({ length: 20 }, () => t(1, 'live')), 'dry'), 0.5, '모드 따로');
  const log = Array.from({ length: 6 }, (_, i) => ({ at: T0 - i * 60e3, m: `KRW-${i}`, buy: 1 }));
  assert.match(CLm.clRate(log, 'KRW-Z', T0), /1시간 6번/);
  assert.equal(CLm.clRate(log.slice(1), 'KRW-Z', T0), '');
  assert.match(CLm.clRate(log.slice(1), 'KRW-1', T0), /같은 코인 60분/);
  assert.match(CLm.clBad('KRW-A', '에이', null, [{ m: 'KRW-A', k: 'bad', s: '악재', t: '해킹 사고', at: T0 - 3600e3 }], T0), /악재 기사: 해킹 사고/);
  assert.equal(CLm.clBad('KRW-A', '에이', null, [{ m: 'KRW-A', k: 'bad', t: 'x', at: T0 - 20 * 3600e3 }], T0), '', '16시간 지남');
  assert.match(CLm.clBad('KRW-A', '에이', { news: [{ title: '에이 상장폐지 결정', market: 'KRW-A', sentiment: '악재' }] }, [], T0), /큰 악재/);
});

async function clEngine(now) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push([a, t]) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, breadth: false, feePct: 0.04, slippagePct: 0.05, relayIP: '', capitalKRW: 1e6, maxOpen: 30, maxTradesPerDay: 100, dailyLossPct: 3, sprSkip: true, entryAuto: true, exitPick: false, codeLane: 'on', chartScalp: 'on' });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.upBlock = {}; delete e.st.auto;
  Object.assign(e.st.day, { trades: 0, realized: 0, startEquity: 1e6, aiKRW: 0 }); delete e.st.day.code;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => ''; e.fastRe = () => false;
  e.sp = 0.1;
  e.api = { orderbook: async ms => [].concat(ms).map(m => ({ market: m, orderbook_units: [{ ask_price: 1000 * (1 + e.sp / 100), bid_price: 1000, ask_size: 5, bid_size: 5 }] })), warnings: async () => e.warn || [], candles: async () => [], ticker: async ms => [].concat(ms).map(m => ({ market: m, trade_price: 1000 })) };
  return { e, said };
}
test('📐 엔진: AI 회의 없이 삼 (via codeLane · 자리 계획 손절·목표 · ×0.5) · 콘솔 "📐 코드 매수" · 막힘·회의 중·같은 코인·악재·호가면 안 삼', async () => {
  mem.clear();
  const now = Date.now(), { e, said } = await clEngine(now);
  const c = () => ({ m: 'KRW-AAA', s: SUX(), at: now, px: 1000 });
  e.busy = true; assert.equal(await e.clTry(c(), e.ph(), now), null); assert.equal(CLm.clLog().at(-1).why, '회의 중'); e.busy = false;
  e.block = () => '서킷 브레이커 멈춤 단계'; assert.equal(await e.clTry(c(), e.ph(), now), null); assert.equal(CLm.clLog().at(-1).why, '서킷 브레이커 멈춤 단계'); e.block = () => '';
  e.st.kill = true; assert.equal(await e.clTry(c(), e.ph(), now), null); assert.equal(CLm.clLog().at(-1).why, '새 매수 멈춤'); e.st.kill = false;
  e.sp = 0.9; assert.equal(await e.clTry(c(), e.ph(), now), null); assert.match(CLm.clLog().at(-1).why, /호가 차이/); e.sp = 0.1;
  e.warn = [{ market: 'KRW-AAA' }]; assert.equal(await e.clTry(c(), e.ph(), now), null); assert.equal(CLm.clLog().at(-1).why, '🚫 빗썸 유의 종목'); e.warn = [];
  assert.equal(await e.clTry({ ...c(), s: SUX({ ev: 0.05 }) }, e.ph(), now), null);
  assert.equal(e.st.positions.length, 0);
  const r = await e.clTry(c(), e.ph(), now);
  assert.ok(r?.id, JSON.stringify(CLm.clLog().at(-1)));
  const p = e.st.positions[0];
  assert.equal(p.via, 'codeLane'); assert.equal(p.su, 'pb'); assert.equal(p.auto, true); assert.equal(p.scalp, true);
  assert.ok(Math.abs((1 - p.stop / p.entry) * 100 - 0.8) < 0.02, '자리 손절'); assert.ok(Math.abs((p.target / p.entry - 1) * 100 - 1.4) < 0.02, '자리 목표');
  assert.equal(e.st.day.trades, 1); assert.equal(e.st.day.code, 1);
  assert.equal(CLm.clLog().at(-1).sk, 0.5);
  assert.ok(said.some(([, t]) => /^📐 코드 매수: AAA 🪜|^📐 코드 매수: AAA /.test(t)), JSON.stringify(said.slice(-2)));
  assert.equal(await e.clTry(c(), e.ph(), now + 1000), null, '보유 · 같은 코인'); assert.equal(e.st.positions.length, 1);
  // ⚙ 끄면 안 봄 · 매수 유형 라벨
  e.cfg.codeLane = 'off'; assert.equal(await e.clTick(e.ph(), now), null); assert.equal(e.clNo('KRW-BBB', now), '쓰지 않음');
  assert.equal(J.ENTRY_LABEL.codeLane, '📐 코드 매수');
  assert.match(CLm.clText({ style: 'scalp', chartScalp: 'on', codeLane: 'on' }, CLm.clLog(), now), /^📐 코드 매수 \(오늘\): 본 자리 \d+ → 매수 1/);
  assert.match(read('app/js/engine.js'), /await this\.clTick\?\.\(ph\);/);
  assert.match(read('app/js/instant.js'), /this\.clFeed\?\.\(series, now\);/);
});

test('📐 훑기 받기: 믿는 자리만 줄에 · 2분 지나면 버림 · 기대 높은 순', async () => {
  const { e } = await clEngine(Date.now());
  e.cfg.codeLane = 'on';
  assert.equal(e.clFeed([{ market: 'KRW-A', bars: [] }], T0), 0, '봉 모자람 → 자리 없음');
  e.clQ = [{ m: 'KRW-OLD', s: SUX(), at: T0 - 200e3 }];
  e.clFeed([], T0); assert.deepEqual(e.clQ, []);
});

// ── 😴 제자리 정리 ─────────────────────────────────────────────────
const POS = (o = {}) => ({ id: 'p1', market: 'KRW-AAA', name: '에이', auto: true, scalp: true, mode: 'dry', entry: 1000, stop: 992, initStop: 992, target: 1015, qty: 1, cost: 1000, openedAt: T0, via: 'meet', ...o });
test('😴 대상: 스캘핑 자동 보유만 · 🐘·직접 주문·직접 결재·추적 이익 잠금·목표 근처는 안 함 · 폭 = max(0.3%, 비용)', () => {
  const cfg = { feePct: 0.04, slippagePct: 0.05 };
  assert.equal(ST.staleSkip(POS(), 1001, cfg), '');
  assert.equal(ST.staleSkip(POS({ big4: {} }), 1001, cfg), '🐘 보유');
  assert.equal(ST.staleSkip(POS({ dca: {} }), 1001, cfg), '🐘 보유');
  assert.equal(ST.staleSkip(POS({ mode: 'hand' }), 1001, cfg), '직접 주문');
  assert.equal(ST.staleSkip(POS({ auto: false }), 1001, cfg), '직접 결재 보유');
  assert.equal(ST.staleSkip(POS({ stop: 1001 }), 1002, cfg), '추적 손절이 이익을 잠금');
  assert.equal(ST.staleSkip(POS({ partialDone: true }), 1001, cfg), '추적 중');
  assert.equal(ST.staleSkip(POS(), 1011, cfg), '목표가 근처');
  assert.equal(ST.staleBand(cfg), 0.3);
  assert.equal(ST.staleBand({ feePct: 0.25, slippagePct: 0.1 }), 0.7, '비용이 크면 비용만큼');
  assert.equal(ST.staleMinOf({}), 45); assert.equal(ST.staleMinOf({ staleMin: 30 }), 30); assert.equal(ST.staleMinOf({ staleMin: 90 }), 60); assert.equal(ST.staleMinOf({ staleMin: 'auto' }, { min: 35 }), 35);
});

test('😴 시계: ±폭 안 N분이면 정리 · 밖으로 나가면 다시 셈', () => {
  const p = POS();
  assert.equal(ST.staleStep(p, 1000, T0, 0.3, 45), false);
  assert.equal(ST.staleStep(p, 1002, T0 + 20 * 60e3, 0.3, 45), false);
  assert.equal(ST.staleStep(p, 1005, T0 + 30 * 60e3, 0.3, 45), false, '+0.5% → 다시 셈');
  assert.equal(p.stl.t, T0 + 30 * 60e3);
  assert.equal(ST.staleStep(p, 1004, T0 + 74 * 60e3, 0.3, 45), false);
  assert.equal(ST.staleStep(p, 1004, T0 + 75 * 60e3, 0.3, 45), true);
});

test('😴 엔진: 시장가 정리(이유 stale) · 기록 · 🐘 안 함 · ⚙ 끔 · 5초 점검 연결 · 판 뒤 "들고 있었다면" 채점 → 분 맞춤', async () => {
  mem.clear();
  const { Engine } = await import('../../app/js/engine.js');
  const said = [], closed = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push([a, t]) : () => {}) }));
  Object.assign(e.cfg, { mode: 'dry', style: 'scalp', feePct: 0.04, slippagePct: 0.05, staleExit: 'on', staleMin: 'auto' });
  e.close = async (pos, why, px) => { closed.push([pos.market, why, px]); e.st.positions = e.st.positions.filter(x => x !== pos); };
  const p = POS(), h = POS({ id: 'p2', market: 'KRW-BIG', big4: { maxMin: 240 } });
  e.st.positions = [p, h];
  for (const t of [0, 20, 44]) { assert.equal(await e.staleExit(p, 1001, T0 + t * 60e3), false); assert.equal(await e.staleExit(h, 1001, T0 + t * 60e3), false); }
  assert.equal(await e.staleExit(h, 1001, T0 + 50 * 60e3), false, '🐘 절대 안 함');
  assert.equal(await e.staleExit(p, 1001, T0 + 45 * 60e3), true);
  assert.deepEqual(closed, [['KRW-AAA', 'stale', 1001]]);
  assert.ok(said.some(([w, t]) => w === 'WATCH' && /😴 에이: 45분 동안 ±0\.3% 안에서 안 움직여 제자리 정리/.test(t)));
  const lg = ST.staleLog(); assert.equal(lg.length, 1); assert.equal(lg[0].min, 45); assert.equal(lg[0].pct, -0.08);
  e.cfg.staleExit = 'off'; const q = POS({ id: 'p3' }); e.st.positions = [q];
  assert.equal(await e.staleExit(q, 1000, T0), false); assert.equal(await e.staleExit(q, 1000, T0 + 99 * 60e3), false);
  // 채점: 판 뒤 1분봉 (목표 닿음 → 들고 있었다면 +1.5% − 비용 0.18)
  const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  const bars = Array.from({ length: 31 }, (_, i) => ({ candle_date_time_kst: kst(T0 + 45 * 60e3 + i * 60e3), opening_price: 1001, high_price: i === 20 ? 1016 : 1002, low_price: 1000, trade_price: 1001, candle_acc_trade_volume: 1, candle_acc_trade_price: 1 }));
  e.api = { candles: async () => bars };
  await e.staleScore(T0 + 90 * 60e3);
  const sc = ST.staleLog()[0]; assert.equal(sc.would, 1.32); assert.equal(sc.wd, 1.4);
  assert.equal(ST.wouldPct({ at: T0, entry: 1000, stop: 990, target: 1020 }, [], 0.18), null, '봉 모자람');
  // 맞춤: 20건 평균 +면 5분 늘림 · −면 줄임 · 30~60
  const L = (wd, min = 45) => Array.from({ length: 20 }, (_, i) => ({ at: T0 + i, wd, min }));
  assert.equal(ST.staleTune(L(0.2), { min: 45, at: 0 }, T0 + 99).min, 50);
  assert.equal(ST.staleTune(L(-0.2), { min: 45, at: 0 }, T0 + 99).min, 40);
  assert.equal(ST.staleTune(L(-0.2, 30), { min: 30, at: 0 }, T0 + 99).min, 30);
  assert.equal(ST.staleTune(L(0.2).slice(1), { min: 45, at: 0 }, T0 + 99), null, '19건');
  assert.match(ST.staleText({ staleExit: 'on', feePct: 0.04, slippagePct: 0.05 }, ST.staleLog(), T0 + 90 * 60e3), /^😴 제자리 정리: 45분 ±0\.3% \(자동\) · 오늘 1번 · 누적 1번 · 최근 1건 '들고 있었다면' \+1\.4%p/);
  const { EXIT_LABEL } = await import('../../app/js/engine-rules.js'); assert.equal(EXIT_LABEL.stale, '😴 제자리 정리');
  assert.match(read('app/js/engine.js'), /if \(!why && await this\.staleExit\?\.\(pos, px, nowMs\)\) continue;/);
});

// ── 설정 · 서비스 워커 ───────────────────────────────────────────────
test('⚙ v202 설정 기본값 · 화면 칸 · 서비스 워커 목록 (버전 그대로)', () => {
  const D = S.DEFAULT_SETTINGS;
  assert.equal(D.multiJudge, 3); assert.equal(D.codeLane, 'on'); assert.equal(D.staleExit, 'on'); assert.equal(D.staleMin, 'auto');
  const html = read('app/index.html');
  for (const n of ['multiJudge', 'codeLane', 'staleExit', 'staleMin']) assert.match(html, new RegExp(`<select name="${n}">`));
  const sw = read('app/sw.js');
  assert.match(sw, /^const V = 'pt-v198';$/m);
  for (const f of ['funnel.js', 'codelane.js', 'stale.js', 'multibuy.js']) assert.ok(sw.includes(`'js/${f}'`), f);
  assert.match(read('app/README.md'), /## v202/);
});
