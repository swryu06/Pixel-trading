// 🔎 후보 고르기 실전 · ⚖ 직원 점수 영점 · 🎯 신호 후보 (대표님 결정 1·4·5)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const J = await import('../../app/js/journal.js');
const C = await import('../../app/js/candscene.js');
const Z = await import('../../app/js/scorezc.js');
const G = await import('../../app/js/sigcand.js');
const A = await import('../../app/js/agents.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-28T03:00:00Z');

// ── 🔎 1. 후보 고르기 실전 ─────────────────────────────────────────────
test('🔎 live 기본: 증명 없이 고친 순위 · 꼬리표(ca·cb) 비교는 계속 · 카드 live', () => {
  mem.clear(); C._cfReset();
  assert.equal(C.cfMode({}), 'live'); assert.equal(C.cfLive({}), true); assert.equal(C.cfPhase({}), 'live');
  const mk = (m, q, bo) => ({ market: m, q, sim: { ...(bo ? { breakout: { late: false, volX: 2 } } : {}) } });
  const sc = [mk('A', 0, true), mk('B', 3)], r0 = s => s.q + (s.sim.breakout ? 12 : 0);
  const r = C.cfRank(sc, r0, { n: 5, avg: -1 }, {}, 1);
  assert.equal(r.live, true); assert.ok(r.rank(sc[1]) > r.rank(sc[0]), '돌파 가점 줄어 B 가 앞');
  assert.equal(sc[0].sim.cb, 1); assert.equal(sc[1].sim.ca, 1);
  const v = C.csIn({ p: 'live', lv: 1, n: 3, m: 0.1, t: 1, mon: [] });
  assert.match(C.csCard(v), /<b>실전<\/b> \(live\)/); assert.match(C.csCard(v), /최근 40스캔\(20↑\) − 면 그림자로/);
});
test('🔎 live 되돌림: 최근 40스캔(20↑) 평균 < 0 → 그림자 (콘솔 한 줄) · 다시 증명되면 실전', () => {
  mem.clear(); C._cfReset();
  const t0 = Date.parse('2026-12-20T00:00:00Z');
  const scan = (i, a, b) => { const at = new Date(t0 + i * 5 * 60e3).toISOString(); return [{ at, market: 'A', ret30: a, rt: 0.2, ca: 1, picked: true }, { at, market: 'B', ret30: b, rt: 0.2, cb: 1 }]; };
  const said = [], say = t => said.push(t);
  let st = C.cfStep({}, t0 - 1, { rows: [], force: true, say });
  assert.equal(st.lvAt, t0 - 1); assert.equal(C.cfLive({}, st), true);
  const few = Array.from({ length: 19 }, (_, i) => scan(i, -0.5, 0.1)).flat();
  st = C.cfStep({}, t0 + 3600e3, { rows: few, force: true, say });
  assert.equal(st.lvOff, undefined, '19스캔은 아직');
  const bad = Array.from({ length: 25 }, (_, i) => scan(i, -0.5, 0.1)).flat();
  st = C.cfStep({}, t0 + 3 * 3600e3, { rows: bad, force: true, say });
  assert.ok(st.lvOff > 0); assert.ok(st.rev); assert.equal(C.cfLive({}, st), false); assert.equal(C.cfPhase({}), 'shadow');
  assert.match(said.at(-1), /^↩ 🔎 후보 고르기 고침: 최근 25스캔 고친 쪽만 − 예전 쪽만 30분 −?-0\.8\d% < 0 → 그림자로|^↩ 🔎 후보 고르기 고침: 최근 25스캔/);
  assert.equal(C.cfRank([{ market: 'A', q: 0, sim: {} }], s => s.q, null, {}, 1).live, false);
  const good = [...bad, ...Array.from({ length: 45 }, (_, i) => scan(100 + i, 0.3 + (i % 3) * 0.1, -0.1)).flat()];
  st = C.cfStep({}, t0 + 20 * 3600e3, { rows: good, force: true, say });
  assert.equal(st.lvOff, undefined); assert.equal(C.cfLive({}, st), true); assert.match(said.at(-1), /다시 실전/);
  assert.match(read('app/js/market.js'), /cfStep\(cfg, Date\.now\(\), \{ say: log \}\)/);
  mem.clear();
});
test('🔎 옮기기: 예전 기본 auto → live 한 번 (clV1) · shadow·off 그대로 · 백업도 같은 규칙', async () => {
  assert.equal(S.DEFAULT_SETTINGS.candFix, 'live'); assert.equal(S.DEFAULT_SETTINGS.clV1, 1);
  assert.deepEqual(S.clFixS({ candFix: 'auto' }), { candFix: 'live', scoreCenter: 'live', sigCand: 'live', clV1: 1 });
  assert.deepEqual(S.clFixS({ candFix: 'shadow', scoreCenter: 'off', sigCand: 'off' }), { candFix: 'shadow', scoreCenter: 'off', sigCand: 'off', clV1: 1 });
  assert.equal(S.clFixS({ candFix: 'off' }).candFix, 'off');
  mem.clear(); localStorage.setItem('pt.settings', JSON.stringify({ candFix: 'auto', csV1: 1 }));
  assert.equal(S.clMigrate(), true); assert.equal(JSON.parse(localStorage.getItem('pt.settings')).candFix, 'live');
  // 한 번만: 그 뒤 직접 고른 'auto' 는 그대로
  localStorage.setItem('pt.settings', JSON.stringify({ candFix: 'auto', clV1: 1 })); assert.equal(S.clMigrate(), false);
  assert.match(read('app/js/backup.js'), /if \(!\(o\.csV1 >= 1\)\) csFixS\(o\);[^]*if \(!\(o\.clV1 >= 1\)\) clFixS\(o\);/);
  mem.clear();
});

// ── ⚖ 4. 직원 점수 영점 ────────────────────────────────────────────────
test('⚖ 분포: 직원마다 회의 줄 (≤400) · 3일 안 30개↑ 일 때만 평균 · 원래 − 평균 ±2', () => {
  mem.clear(); Z._zcReset();
  for (let i = 0; i < 6; i++) Z.zcRecord({ VIBE: [10, -9.2], TAPE: [2, -0.2], NOPE: [5, 5] }, NOW - (6 - i) * 60e3);
  const M = Z.zcMeans(NOW);
  assert.equal(M.VIBE.n, 60); assert.equal(M.VIBE.m, -0.92); assert.equal(M.TAPE.n, 12); assert.equal(M.TAPE.m, undefined, '30개 아래면 영점 없음'); assert.equal(M.NOPE, undefined);
  assert.ok(Math.abs(Z.zcCenter(-1, -0.92) + 0.08) < 1e-9);
  assert.equal(Z.zcCenter(2, -0.92), 2, '+2 로 자름'); assert.equal(Z.zcCenter(-2, 0.5), -2); assert.equal(Z.zcCenter(1, undefined), 1);
  // 3일 지난 줄은 안 셈 · 줄은 400 까지
  Z._zcReset(); assert.equal(Z.zcMeans(NOW + 4 * 86400e3).VIBE, undefined);
  const st = { r: {} }; for (let i = 0; i < 450; i++) Z.zcRecord({ NOVA: [1, 0.1] }, NOW + i * 1000, st);
  assert.equal(st.r.NOVA.length, 400);
  const f = Z.zcFor({}, NOW, { VIBE: { m: -0.92 } });
  assert.equal(f.on, true); assert.ok(Math.abs(f.f('VIBE', -0.92)) < 1e-9); assert.equal(f.f('VIBE', -0.92, true), -0.92, '그림자 셈은 원래');
  assert.equal(Z.zcFor({ scoreCenter: 'off' }, NOW, { VIBE: { m: -0.92 } }).f('VIBE', -0.92), -0.92);
  mem.clear();
});
test('⚖ 기준 비교 · 꼬리표 · 자동 쉼 (영점 덕분에만 산 거래 최근 10건(5건↑) 합 < 0 → 3일)', () => {
  mem.clear();
  const board = [{ market: 'A', total: 1.9, zcD: 0.5 }, { market: 'B', total: 2.5, zcD: 0.3 }, { market: 'C', total: 1.0, zcD: 0.9 }, { market: 'D', total: 2.0, zcD: 0.5, ai0: 1 }];
  let mk = Z.zcMark(board, () => 1.79, true);
  assert.deepEqual(mk.up, ['A']); assert.equal(board[0].zcP, 1); assert.equal(board[1].zcP, undefined);
  mk = Z.zcMark([{ market: 'A', total: 1.4, zcD: 0.5 }], () => 1.79, false); assert.deepEqual(mk.sh, ['A']);
  assert.deepEqual(Z.zcRes({ decision: 'BUY', ai: { wf: 1 } }, { top: { zcP: 1 } }).ai, { wf: 1, zc: 1 });
  assert.equal(Z.zcRes({ decision: 'HOLD' }, { top: { zcP: 1 } }).ai, undefined);
  assert.equal(Z.zcRes({ decision: 'BUY' }, { top: { zcP: 1 }, bh: 1 }).ai, undefined);
  const tr = (i, pct) => ({ id: 't' + i, opened: new Date(NOW - (100 - i) * 60e3).toISOString(), pct, mode: 'dry', ai: { zc: 1 } });
  assert.deepEqual(Z.zcStep({ mode: 'dry' }, { now: NOW, trades: [1, 2, 3, 4].map(i => tr(i, -1)) }), []);
  const says = Z.zcStep({ mode: 'dry' }, { now: NOW, trades: [1, 2, 3, 4, 5].map(i => tr(i, -0.3)) });
  assert.match(says[0], /^↩ ⚖ 점수 영점: 최근 5건 합 −?-1\.50% < 0 → 3일 쉼 \(예전 합계\)$/);
  assert.equal(Z.zcPhase({}, NOW), 'rest'); assert.equal(Z.zcLive({}, NOW), false);
  assert.equal(Z.zcFor({}, NOW + 1000, { VIBE: { m: -1 } }).on, false);
  assert.match(Z.zcStep({}, { now: NOW + 3 * 86400e3 + 1, trades: [] })[0], /3일 쉼 끝 → 다시 실전/);
  assert.equal(Z.zcPhase({}, NOW + 3 * 86400e3 + 2), 'live');
  mem.clear();
});
test('⚖ 📉 점수 진단 한 줄 · 서버 → 폰 작게', () => {
  mem.clear(); Z._zcReset();
  for (let i = 0; i < 4; i++) Z.zcRecord({ VIBE: [10, -9.2], TARO: [10, -7], TAPE: [10, -0.9] }, NOW - i * 60e3);
  Z.zcNote({ up: ['A'], sh: [] }, NOW);
  const x = Z.zcSum({ mode: 'dry' }, NOW, { trades: [] });
  assert.equal(x.p, 2); assert.equal(x.u, 1); assert.ok(JSON.stringify(x).length < 200);
  assert.deepEqual(Z.zcIn(JSON.parse(JSON.stringify(x))), x); assert.equal(Z.zcIn(null), null);
  const nm = k => ({ VIBE: '영민', TARO: '민재', TAPE: '하준' })[k] || k;
  assert.equal(Z.zcDiagLine(x, nm), '⚖ 영점 (실전): 영민 −0.92→0 · 민재 −0.70→0 · 하준 −0.09→0 · 오늘 영점 덕분에 기준 넘은 후보 1');
  assert.match(Z.zcDiagLine({ ...x, p: 0 }, nm), /^⚖ 영점 \(⚙ 끔\): 영민 −0\.92→−0\.92 \(안 씀\)/);
  assert.match(Z.zcDiagLine({ p: 2, m: [], u: 0, s: 0, t: [0, null] }), /30개↑ 쌓이면/);
  assert.match(read('app/js/scorediag.js'), /o\.zcLine\(\)/); assert.match(read('app/js/main.js'), /zcLine: \(\) => zcDiagLine\(/);
  assert.match(read('app/js/srvhost.js'), /zc: \(\(\) => \{ try \{ return zcSum\(cfg, now, \{ trades \}\)/); assert.match(read('app/js/viewer.js'), /st\.zc = zcIn\(M\.zc\)/);
  mem.clear();
});

// 회의 (agents) · wfloor 시험과 같은 틀
const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price, atr: price * 0.01 }, q: 0, sim: null, book: null,
  sf: { price, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 64, paceX: 1.3, depthRatio: 1.2 } });
const none = { metric: 'none', op: '>=', thr: 0 };
function fakeLLM(picks, score) {
  const calls = [], reqs = [];
  return { calls, reqs, async ask(q) {
    const { who } = q; calls.push(q.bill || who); reqs.push(q);
    const items = picks.map(p => ({ market: p.market, score: score(who, p.market), view: '보통', evidence: ['근거 1'] }));
    let j;
    if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [], items };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
    else if (who === 'BULL') j = { conclusion: '사자', text: '숫자 근거', claims: [{ metric: 'r15', op: '>=', thr: 1, and: none }] };
    else if (who === 'BEAR') j = { conclusion: '사지 말자', text: '숫자 근거', claims: [{ metric: 'buy', op: '<=', thr: 50, and: none }] };
    else if (who === 'BLITZ') j = { stop_price: picks[0].ticker.price * 0.99, target_price: picks[0].ticker.price * 1.02, size_pct: 50, rationale: '', summary: '계획' };
    else if (who === 'ACE') j = { decision: 'HOLD', verdict: 'reject', confidence: 40, size_multiplier: 1, premortem: '', risk_codes: ['chasing_top'], risk_evidence: 'r15 1.1%', summary: '관망' };
    else if (who === 'ZEN') j = { verdict: 'HOLD', conviction: 40, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: [] };
    else j = { summary: who, approve: true, size_multiplier: 1, risk_codes: [], view: '찬성' };
    return { json: j, text: JSON.stringify(j) };
  } };
}
const ctx = (picks, cfg = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, aceMore: 'off', stfPlan: 'off', style: 'swing', relayUrl: '', strongFast: false, maxReview: 1, probeBand: 0, aceVeto: 'off', devil: 'off', wgtKeep: 'off', ...cfg }, snap: { picks, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-25', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 64, zenOff: true,
});
const io = () => { const said = []; return { said, say: (a, t) => said.push([a, String(t)]), busy() {}, note() {}, recall: () => [] }; };
test('⚖ 회의: 늘 − 인 직원 점수 영점 → 합계 오름 · 줄 zcD · 기록 parts 는 원래 점수 · 지시문 그대로 · 끄면 예전 합계', async () => {
  const P = [pick('KRW-AAA', '에이', 1000)], sc = (who) => (who === 'VIBE' ? -1 : who === 'TARO' ? -1 : 0);
  mem.clear(); Z._zcReset();
  // 3일 분포: 영민·민재 평균 −1
  for (let i = 0; i < 5; i++) Z.zcRecord({ VIBE: [10, -10], TARO: [10, -10] }, Date.now() - (i + 1) * 60e3);
  let llm = fakeLLM(P, sc), r = await A.runResearch(llm, ctx(P), io());
  const on = r.board.find(b => b.market === 'KRW-AAA'), sysOn = llm.reqs.filter(q => q.who === 'VIBE').map(q => q.system + q.user).join('|');
  mem.clear(); Z._zcReset();
  for (let i = 0; i < 5; i++) Z.zcRecord({ VIBE: [10, -10], TARO: [10, -10] }, Date.now() - (i + 1) * 60e3);
  llm = fakeLLM(P, sc); r = await A.runResearch(llm, ctx(P, { scoreCenter: 'off' }), io());
  const off = r.board.find(b => b.market === 'KRW-AAA'), sysOff = llm.reqs.filter(q => q.who === 'VIBE').map(q => q.system + q.user).join('|');
  assert.ok(on.total > off.total, `${on.total} > ${off.total}`);
  assert.ok(on.zcD > 0 && off.zcD > 0, `${on.zcD} ${off.zcD}`);
  assert.ok(Math.abs(+(on.total - off.total).toFixed(2) - on.zcD) <= 0.02, `${on.total - off.total} vs ${on.zcD}`);
  assert.equal(on.parts.TARO, -1); assert.equal(off.parts.TARO, -1, 'parts 는 원래 점수');
  assert.equal(sysOn, sysOff, '지시문·자료 글 그대로');
  // 이 회의 점수도 분포에 쌓임
  assert.ok(Z.zcState().r.TARO.length >= 6);
  mem.clear();
});

// ── 🎯 5. 신호 후보 ────────────────────────────────────────────────────
test('🎯 고르기: 최대 4자리 · 겹침 없음 · 거르기(얇은·신규·호가·보유/보호) · 자리 모자라면 끝 보통 후보 뺌 · 없으면 그대로', () => {
  const mk = (m, x = {}) => ({ market: 'KRW-' + m, name: m, sim: {}, ...x });
  const picks = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9', 'P10'].map((m, i) => mk(m, i === 9 ? { focus: true } : i === 8 ? { sgInj: 1 } : {}));
  const scored = [...picks, mk('S1'), mk('S2', { thin: 1 }), mk('S3'), mk('S4'), mk('S5', { sim: { squeeze: { fired: true, agoBars: 0 } } }), mk('S6', { sim: { squeeze: { fired: true, agoBars: 3 } } }), mk('S7'), mk('S8'), mk('S9')];
  const K = { 'KRW-S1': 'sig', 'KRW-S2': 'sig', 'KRW-S3': 'hot', 'KRW-S4': 'pb', 'KRW-S7': 'sig', 'KRW-S8': 'sig', 'KRW-P1': 'sig' };
  const r = G.scPick(picks, scored, { candidates: 10 }, { kind: m => K[m] || '', ok: m => m !== 'KRW-S7', spOk: m => m !== 'KRW-S8' });
  assert.deepEqual(r.add.map(x => [x.p.market, x.k]), [['KRW-S1', 'sig'], ['KRW-S4', 'pb'], ['KRW-S5', 'sq'], ['KRW-S3', 'hot']]);
  assert.equal(r.picks.length, 10); assert.deepEqual(r.out.map(p => p.market), ['KRW-P8', 'KRW-P7', 'KRW-P6', 'KRW-P5'], '부름·강한 코인은 안 뺌');
  assert.ok(r.picks.some(p => p.focus) && r.picks.some(p => p.sgInj));
  assert.equal(new Set(r.picks.map(p => p.market)).size, 10);
  assert.equal(J.pickWhy(r.add[0].p), 'sn'); assert.equal(J.pickWhy({ sgInj: 1 }), 'sg');
  assert.match(G.scSay(r), /^🎯 신호 후보 S1\(🎯 유진 신호\), S4\(🔥↘ 눌림\), S5\(🗜 스퀴즈\), S3\(🔥 집중\)를 회의 후보에 넣어요 \(빠진 보통 후보: P8, P7, P6, P5\)/);
  // 빈 자리가 있으면 안 뺌 · 없으면 그대로 · 끔
  const r2 = G.scPick(picks.slice(0, 8).map(p => ({ ...p, sgc: undefined })), [mk('Z1')], { candidates: 10 }, { kind: () => 'sig' });
  assert.equal(r2.picks.length, 9); assert.equal(r2.out.length, 0);
  assert.equal(G.scPick(picks, [mk('Z2')], { candidates: 10 }, { kind: () => '' }).add.length, 0);
  assert.equal(G.scPick(picks, [mk('Z3')], { candidates: 10, sigCand: 'off' }, { kind: () => 'sig' }).add.length, 0);
});
test('🎯 엔진 쪽: 유진 신호·🔥·눌림 10분 · 보유·업비트 공지·보호 거름', () => {
  const now = NOW;
  const eng = { __tk: { sims: [{ m: 'KRW-A', a: now - 5 * 60e3 }], live: [], hf: { c: [{ m: 'KRW-H', at: now - 60e3 }] } }, huntS: () => ({ dw: [{ m: 'KRW-D', st: 'zone', at: now - 20 * 60e3, zAt: now - 3 * 60e3 }, { m: 'KRW-E', st: 'zone', at: now - 30 * 60e3, zAt: now - 15 * 60e3 }] }), st: { positions: [{ market: 'KRW-X' }], upBlock: { 'KRW-U': now + 1000 } } };
  assert.equal(G.scKind(eng, 'KRW-A', now), 'sig'); assert.equal(G.scKind(eng, 'KRW-H', now), 'hot'); assert.equal(G.scKind(eng, 'KRW-D', now), 'pb'); assert.equal(G.scKind(eng, 'KRW-E', now), ''); assert.equal(G.scKind(eng, 'KRW-Q', now), '');
  const ok = G.scOk(eng, m => m === 'KRW-P', now);
  assert.equal(ok('KRW-X'), false); assert.equal(ok('KRW-U'), false); assert.equal(ok('KRW-P'), false); assert.equal(ok('KRW-A'), true);
  // v175Wide 감싸기: 실전일 때만 sgc
  class E { v175Wide() { return { px5: null }; } v175Tick() { return 1; } }
  G.scInstall(E, { prot: () => null });
  const e = Object.assign(new E(), eng, { cfg: {} });
  assert.equal(typeof e.v175Wide().sgc.kind, 'function');
  e.cfg = { sigCand: 'off' }; assert.equal(e.v175Wide().sgc, undefined);
  assert.match(read('app/js/market.js'), /scalp && !ghost && wide\?\.sgc/);
  assert.match(read('app/js/simpass.js'), /import\('\.\/sigcand\.js'\)\.then\(m => m\.scInstall\(Engine\)\)/);
});
test('🎯 자동 쉼: 신호 후보 30분 최근 60줄(30↑) 평균 < 다른 후보 − 0.1%p → 3일 · 🎲 카드 한 줄', () => {
  mem.clear();
  const row = (i, w, ret30) => ({ at: new Date(NOW - (200 - i) * 60e3).toISOString(), market: 'KRW-' + i, picked: true, w, ret30, rt: 0.2 });
  const rows = [];
  for (let i = 0; i < 40; i++) { rows.push(row(i * 2, 'sn', -0.2)); rows.push(row(i * 2 + 1, 'q', 0.1)); }
  assert.deepEqual(G.scStep({}, { now: NOW - 1, rows }), []); // 처음: 시작 시각만
  S.save(G.SC.st, { from: 0 });
  const C1 = G.scCmp(rows, 0); assert.equal(C1.n, 40); assert.ok(Math.abs(C1.m + 0.4) < 1e-9); assert.ok(Math.abs(C1.o + 0.1) < 1e-9);
  const says = G.scStep({}, { now: NOW, rows });
  assert.match(says[0], /^↩ 🎯 신호 후보: 최근 40줄 30분 −?-0\.40% < 다른 후보 −?-0\.10% − 0\.1%p → 3일 쉼/);
  assert.equal(G.scPhase({}, NOW + 1000), 'rest'); assert.equal(G.scLive({}, NOW + 1000), false);
  assert.deepEqual(G.scBrief({}, rows, NOW + 1000).slice(0, 2), [1, 40]);
  // 29줄이면 안 쉼
  mem.clear(); S.save(G.SC.st, { from: 0 });
  assert.deepEqual(G.scStep({}, { now: NOW, rows: rows.filter(r => r.w !== 'sn' || +r.market.slice(4) < 58) }), []);
  const v = C.csIn({ p: 'live', n: 0, mon: [['sn', 12, -0.1, -1]], sc: [2, 40, -0.4, -0.1] });
  assert.deepEqual(v.sc, [2, 40, -0.4, -0.1]); assert.match(C.csCard(v), /🎯 신호 후보 \(회의 후보 10 중 최대 4자리[^]*<b>실전<\/b> · 신호 후보 30분 -0\.40% vs 그 외 -0\.10% \(40줄/);
  assert.match(C.csCard(v), /🎯 신호 후보 -0\.10%p \(12/);
  assert.ok(JSON.stringify(v).length <= C.CF.slimMax);
  mem.clear();
});

// ── ⚙ 네 곳 · 옮기기 · 백업 · 📋 · SW · README · 고정 파일 ─────────────────
test('⚙ 네 곳 · 옮기기 · 💾 LEVER_KEYS · 📋 · SW · README · 고정 파일 안 건드림', async () => {
  const html = read('app/index.html'), ui = read('app/js/settingsui.js'), m = read('app/js/main.js');
  for (const [k, d] of [['candFix', 'live'], ['scoreCenter', 'live'], ['sigCand', 'live']]) {
    assert.equal(S.DEFAULT_SETTINGS[k], d, k);
    assert.match(html, new RegExp(`<select name="${k}"><option value="${d}">`), k);
    assert.match(ui, new RegExp(`^\\s*${k}: \\['proof', `, 'm'), k);
  }
  assert.match(m, /for \(const k of \['scoreCenter', 'sigCand'\]\) if \(f\.elements\[k\]\) f\.elements\[k\]\.value = /);
  assert.match(m, /for \(const k of \['scoreCenter', 'sigCand'\]\) if \(f\.elements\[k\]\) c\[k\] = /);
  assert.match(m, /f\.elements\.candFix\.value = \['auto', 'shadow', 'off'\]\.includes\(c\.candFix\) \? c\.candFix : 'live'/);
  const B = await import('../../app/js/backup.js');
  for (const k of ['zcSt', 'sigCandSt', 'candFixSt']) assert.ok(B.LEVER_KEYS.includes(k), k);
  const sw = read('app/sw.js'); for (const f of ['sigcand', 'scorezc']) assert.match(sw, new RegExp(`'js/${f}\\.js'`));
  const PB = await import('../../app/js/proofboard.js');
  for (const id of ['candFix', 'scoreCenter', 'sigCand']) assert.ok(PB.pbLanes().some(l => l.id === id), id);
  const md = read('app/README.md'), i = md.search(/## v228\.(x|\d+) 🔎 후보 고르기 실전 · ⚖ 점수 영점 · 🎯 신호 후보/);
  assert.ok(i > 0, 'README 절');
  for (const f of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js', 'app/js/exitx.js', 'app/js/labhr.js']) assert.ok(!/scorezc|sigcand|scoreCenter|sigCand/.test(read(f)), f);
  assert.ok(read('app/js/engine.js').trimEnd().endsWith('installSp(Engine);'));
  for (const f of ['app/js/scorezc.js', 'app/js/sigcand.js']) assert.doesNotMatch(read(f), /claude-|haiku-\d|sonnet-\d|opus-\d/i, f);
});

// ── 🔧 검토 고침 ─────────────────────────────────────────────────────
test('🔧 검토: market.js 장면 기대 수익(evMark·evStep) import 가 주석에 먹히지 않음', async () => {
  const src = read('app/js/market.js'), line = src.split('\n').find(l => l.includes("from './sigcand.js'"));
  assert.ok(line, 'sigcand import 줄');
  assert.doesNotMatch(line, /\/\/[^\n]*import \{ evMark/, 'evMark import 가 // 주석 뒤에 있으면 안 됨');
  const M = await import('../../app/js/market.js'); assert.equal(typeof M.snapshot, 'function');
});
test('🔧 검토: 영점 실전 몫 zcT → 🎯 관문(featOf)·🏅 점수 가산은 영점 없는 합계 · 점수판 줄 zcT', async () => {
  const E = await import('../../app/js/evgate.js'), B = await import('../../app/js/scorebonus.js');
  const base = { parts: {}, total: 2, need: 1.5, needBase: 1.5, rk: {} };
  const f0 = E.featOf({ ...base, total: 1 }), f1 = E.featOf({ ...base, total: 2, zcT: 1 });
  assert.deepEqual([...f1], [...f0], 'zcT 뺀 합계로 같은 입력');
  assert.equal(E.liveRow({ parts: {}, total: 2, zcT: 1 }, null, { need: 1.5, needBase: 1.5 }).zcT, 1);
  assert.equal(B.sbTot({ total: 3.6, zcT: 1 }), 2.6);
  const board = [{ market: 'KRW-A', zcD: 0.8 }, { market: 'KRW-B', zcD: 0.005 }, { market: 'KRW-C' }];
  Z.zcTeamMark(board, true, NOW);
  assert.equal(board[0].zcT, 0.8); assert.equal(board[1].zcT, undefined); assert.deepEqual(Z.zcTeam('KRW-A', NOW + 60e3), { zcT: 0.8 }); assert.deepEqual(Z.zcTeam('KRW-C', NOW), {});
  Z.zcTeamMark(board, false, NOW); assert.equal(board[0].zcT, undefined, '끔·쉼이면 합계가 이미 예전 합계'); assert.deepEqual(Z.zcTeam('KRW-A', NOW), {});
  // 🏅 가산: 영점으로 3.5 를 넘은 합계엔 가산 없음
  mem.clear(); B._sbReset();
  const bd = [{ market: 'KRW-A', total: 3.6, zcT: 1, cn: 0.1 }];
  B.sbApply(bd, new Map(), {}, { now: NOW, trades: [], bands: { base: 0, N: 0, hi: { n: 0 }, lo: { n: 0 } } });
  assert.equal(bd[0].sbB, undefined);
  assert.match(read('app/js/v175.js'), /zcTeam\(market\)/); assert.match(read('app/js/agents.js'), /zcTeamMark\(board, zcX\.on\)/);
});
test('🔧 검토: 🎯 신호 후보도 🔁 30분 안 안 사기로 한 코인(가격 그대로)은 뺌 · 보호 장치 셈은 처음 쓸 때만', () => {
  const now = NOW;
  const eng = { cfg: {}, st: { positions: [], upBlock: {}, recentNo: { 'KRW-N': { at: now - 10 * 60e3, px: 100, atr: 1 } } } };
  const ok = G.scOk(eng, null, now);
  assert.equal(ok('KRW-N', { market: 'KRW-N', f: { price: 100.2, atrPct: 1 } }), false);
  assert.equal(ok('KRW-N', { market: 'KRW-N', f: { price: 103, atrPct: 1 } }), true, '가격이 움직였으면 다시 봄');
  assert.equal(G.scOk({ ...eng, cfg: { noAgain: false } }, null, now)('KRW-N', { market: 'KRW-N', f: { price: 100.2 } }), true);
  let calls = 0;
  class E { v175Wide() { return {}; } v175Tick() { return 1; } }
  G.scInstall(E, { prot: () => { calls++; return () => false; } });
  const e = Object.assign(new E(), { cfg: {}, st: { positions: [] } });
  const w = e.v175Wide(); assert.equal(calls, 0, '신호 코인이 없으면 일지 안 읽음');
  w.sgc.ok('KRW-A'); w.sgc.ok('KRW-B'); assert.equal(calls, 1);
});
