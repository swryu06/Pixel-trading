// 🔓 v228.x 회의 매수 풀기 — A안 (A1~A6) · 바탕 출처별 · 승우엔 바탕 숨김
//  + B안 (⚖ 가중 회의 점수 · ⏱ 기회비용 · ⚡ 스캘핑 기준 · 🚩 정찰 청산 · 그림자 → 빠른 증명) · 🔎 회의 관문 현황 카드
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
Object.assign(S.DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
const Z = await import('../../app/js/zenoff.js');
const A = await import('../../app/js/agents.js');
const CB = await import('../../app/js/cnbase.js');
const CS = await import('../../app/js/consensus.js');
const { cnMath } = await import('../../app/js/whynot.js');
const { cnRows, cnClean } = await import('../../app/js/cncard.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price, atr: price * 0.01 }, q: 0, sim: null, book: null,
  sf: { price, ret5m: 0.4, ret15m: 1.1, ret30m: 1.4, ret60m: 2, posIn60mRangePct: 70, vsVwap60mPct: 0.6, value5mVsAvg: 2.2, upBars10m: 6, m5: { rsi14: 61, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 64, paceX: 1.3, depthRatio: 1.2 } });
const none = { metric: 'none', op: '>=', thr: 0 };
function fakeLLM(ace, picks, score = () => 2) {
  const calls = [], reqs = [];
  return { calls, reqs, async ask(q) {
    const { who } = q; calls.push(who); reqs.push(q);
    const items = picks.map(p => ({ market: p.market, score: score(p.market), view: '좋음', evidence: ['근거 1'] }));
    let j;
    if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [], items };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
    else if (who === 'BULL') j = { conclusion: '사자', text: '숫자 근거', claims: [{ metric: 'r15', op: '>=', thr: 1, and: none }] };
    else if (who === 'BEAR') j = { conclusion: '사지 말자', text: '숫자 근거', claims: [{ metric: 'buy', op: '<=', thr: 50, and: none }] };
    else if (who === 'BLITZ') j = { stop_price: picks[0].ticker.price * 0.99, target_price: picks[0].ticker.price * 1.02, size_pct: 50, rationale: '', summary: '계획' };
    else if (who === 'ACE') j = { ...ace };
    else if (who === 'ZEN') j = { verdict: 'BUY', conviction: 85, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: [] };
    else j = { summary: who, approve: true, size_multiplier: 1, risk_codes: [], view: '찬성' };
    return { json: j, text: JSON.stringify(j) };
  } };
}
const ctx = (picks, extra = {}, cfg = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, aceMore: 'off', stfPlan: 'off', style: 'swing', relayUrl: '', strongFast: false, maxReview: 1, probeBand: 0, aceVeto: 'off', ...cfg }, snap: { picks, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-25', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 64, zenOff: true, ...extra,
});
const io = () => { const said = []; return { said, say: (a, t) => said.push([a, String(t)]), busy() {}, note() {}, recall: () => [] }; };
const AAA = [pick('KRW-AAA', '에이', 1000)];
const BUY = { decision: 'BUY', confidence: 80, size_multiplier: 1, premortem: '', risk_codes: [], risk_evidence: '', summary: '산다 15분 +1.1%' };

// ── A1 ⭐ 길 ─────────────────────────────────────────────────────────────
test('A1 ⭐: 다인 감사 끔(기본)이어도 압도적 점수면 strong (확신 −5 · ⭐ 말) · 감사 켬인데 못 봄이면 예전처럼 꺼짐', async () => {
  assert.equal(S.DEFAULT_SETTINGS.inspectPanel, 'off');
  mem.clear();
  let llm = fakeLLM(BUY, AAA, () => 3), o = io();
  let r = await A.runResearch(llm, ctx(AAA, { strongOn: true }), o);
  assert.equal(r.strong, true, '감사 끔 → ⭐ 삶');
  assert.ok(o.said.some(([, t]) => /⭐ 가산점/.test(t)), o.said.map(x => x[1]).join('\n'));
  mem.clear();
  llm = fakeLLM(BUY, AAA, () => 3); o = io();
  r = await A.runResearch(llm, ctx(AAA, { strongOn: true }, { inspectPanel: 'auto' }), o);
  assert.equal(r.strong, false, '감사 켬인데 다인이 못 봄 (zn) → 예전처럼 ⭐ 없음');
  assert.match(read('app/js/agents.js'), /zn = zx && !zoc && ctx\.cfg\?\.inspectPanel !== 'off'/);
});

// ── A2 승우 한도 ─────────────────────────────────────────────────────────
test('A2 한도: 기본 160 · 작전 결재는 따로 셈(zoCapW · 회의 한도 안 깎음) · 다 쓴 시각 · 감사 끔이면 점수 ≥ 기준+1 면제', async () => {
  mem.clear();
  const now = Date.now(), d = Z.kstDay(now);
  assert.equal(Z.ZO.cap, 160); assert.equal(S.DEFAULT_SETTINGS.aceCap, 200); assert.equal(Z.ZO.capW, 80);
  Z.capTake(now, 'w'); Z.capTake(now, 'w');
  assert.equal(Z.capRead(now, undefined, 'w').n, 2); assert.equal(Z.capRead(now).n, 0, '회의 한도는 그대로');
  assert.equal(Z.capRead(now, undefined, 'w').max, 80);
  S.save('zoCap', { d, n: 29 }); Z.capTake(now + 1, 'm', { aceCap: 30 });
  assert.deepEqual(S.load('zoCap', null), { d, n: 30, at: now + 1 }, '다 쓴 시각 남김');
  Z.capTake(now + 5, 'm', { aceCap: 30 }); assert.equal(S.load('zoCap', null).at, now + 1, '처음 다 쓴 시각 그대로');
  // 면제 규칙 (순수)
  assert.equal(Z.zoSureOff({ inspectPanel: 'off' }, 3, 2), true); assert.equal(Z.zoSureOff({ inspectPanel: 'off' }, 2.9, 2), false);
  assert.equal(Z.zoSureOff({ inspectPanel: 'auto' }, 9, 2), false); assert.equal(Z.zoSureOff({ inspectPanel: 'off' }, NaN, 2), false);
  // 회의: 한도 다 씀 + 감사 끔 + 높은 점수 → 승우 봄 · 감사 켬(못 봄) → zocap
  mem.clear(); S.save('zoCap', { d, n: 200 });
  let llm = fakeLLM(BUY, AAA, () => 3);
  let r = await A.runResearch(llm, ctx(AAA), io());
  assert.ok(llm.calls.includes('ACE'), llm.calls.join(',')); assert.notEqual(r.reason, 'zocap');
  mem.clear(); S.save('zoCap', { d, n: 200 });
  llm = fakeLLM(BUY, AAA, () => 3);
  r = await A.runResearch(llm, ctx(AAA, {}, { inspectPanel: 'auto' }), io());
  assert.ok(!llm.calls.includes('ACE')); assert.equal(r.reason, 'zocap');
  // 작전 결재 자리 (recheckWait · 대기 작전 결재) 는 'w'
  const a = read('app/js/agents.js');
  assert.equal((a.match(/capTake\(Date\.now\(\), 'w'\)/g) || []).length, 2);
  assert.match(a, /if \(zx && !skip\) \{ try \{ capTake\(Date\.now\(\), 'm', ctx\.cfg\);/);
});

// ── A3 매수 기준 문구 ───────────────────────────────────────────────────
test('A3 매수 기준: 기준 아래 → small_buy (켜졌을 때) 또는 크기 줄인 매수 · HOLD 는 위험 코드 있을 때만 · 거절권만 문구 그대로', () => {
  const b = { need: 60, min: 50, band: 10, po: false };
  const sm = A.barText(b, false, true), nm = A.barText(b), av = A.barText(b, true, true);
  assert.match(sm, /HOLD 대신 small_buy\(SMALL_BUY · 작게 사기 ×0\.3\)/); assert.match(sm, /HOLD·reject 는 데이터로 확인된 위험 코드/);
  assert.match(nm, /HOLD 대신 크기를 줄인 매수/); assert.doesNotMatch(nm, /small_buy/); assert.match(nm, /HOLD·reject 는 데이터로 확인된 위험 코드/);
  assert.match(av, /×0\.5 크기로 삽니다/, '거절권만 문구는 그대로'); assert.doesNotMatch(av, /small_buy/);
  for (const t of [sm, nm]) assert.doesNotMatch(t, /BUY 가 아니라 HOLD\(관망\)로 정하세요/);
  assert.match(read('app/js/agents.js'), /barText\(bar, avP && zx && !veto && !cf, amP\)/, '🤏 small_buy 칸이 실제로 있을 때(amP: 실전·쉬지 않음)만 small_buy 라고 말함');
});

// ── A4 승우 · 서진 지시문 ───────────────────────────────────────────────
test('A4 지시문: 승우(회의·작전 결재)에 기회비용 원칙 · 타이밍 위험만이면 작게+좁은 손절 · 서진 결론에도 기회비용', async () => {
  assert.match(A.OPP_RULE, /지나친 관망으로 인한 기회비용 손실도 리스크로 간주/);
  assert.match(A.ACE_TIMING(true), /small_buy\(작게 사기\)/); assert.match(A.ACE_TIMING(false), /크기를 줄인 매수/);
  for (const x of [A.ACE_TIMING(true), A.ACE_TIMING(false)]) { assert.match(x, /resistance/); assert.match(x, /chasing_top/); assert.match(x, /손절은 더 좁게/); }
  mem.clear();
  const llm = fakeLLM(BUY, AAA, () => 3);
  await A.runResearch(llm, ctx(AAA), io());
  const ace = llm.reqs.find(q => q.who === 'ACE');
  assert.ok(ace.system.includes(A.OPP_RULE.trim()), '회의 승우 system');
  assert.match(ace.system, /⏱ 위험이 타이밍뿐이면/);
  const a = read('app/js/agents.js');
  assert.match(a, /답은 짧게\.' \+ ACE_CONF \+ OPP_RULE \+ ACE_TIMING\(false\)/, '대기 작전 결재 승우도');
  assert.match(a, /NEUT: '서진[^\n]*지나친 관망으로 인한 기회비용 손실도 리스크로 간주합니다/);
});

// ── A5 근거 없는 관망 → 매수 확신 상한 ─────────────────────────────────
test('A5 enforceRisk: 승우 강제 매수 확신 상한 = 맛보기 바닥 (barHold 가 되돌리지 않음) · 도현·다인 55 그대로', () => {
  const j = { decision: 'HOLD', confidence: 70, risk_codes: [] };
  A.enforceRisk(j, 'decision', null, 'ACE', 62);
  assert.equal(j.decision, 'BUY'); assert.equal(j.confidence, 62);
  assert.equal(A.barHold(j, { need: 72, min: 62 }), null, '맛보기 바닥이면 관망으로 안 바뀜');
  const lo = { decision: 'HOLD', confidence: 30, risk_codes: [] }; A.enforceRisk(lo, 'decision', null, 'ACE', 62); assert.equal(lo.confidence, 30, '낮은 확신은 그대로 (상한만)');
  const old = { decision: 'HOLD', confidence: 70, risk_codes: [] }; A.enforceRisk(old, 'decision', null, 'ACE'); assert.equal(old.confidence, 55, '상한 없으면 예전 55');
  const z = { verdict: 'HOLD', conviction: 80, risk_codes: [] }; A.enforceRisk(z, 'verdict', null, 'ZEN', 70); assert.equal(z.conviction, 55);
  const a = read('app/js/agents.js');
  assert.equal((a.match(/enforceRisk\(a, 'decision', io, 'ACE', bar\.min\)/g) || []).length, 2);
  assert.match(a, /enforceRisk\(j, 'decision', io, 'ACE', bar\.min\)/);
});

// ── A6 · 한 번 옮기기 ────────────────────────────────────────────────────
test('A6 확신 기준 60 · abMigrate: 예전 기본값(80·65)일 때만 옮김 · 직접 바꾼 값 그대로 · 한 번만 · 백업도', () => {
  assert.equal(S.DEFAULT_SETTINGS.minConfidence, 50 /* 🔥 v228.x 승우 공격: 60 → 50 (aceaggr.test) */); assert.equal(S.DEFAULT_SETTINGS.abV1, 1);
  const ls = new Map(), store = { getItem: k => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)) };
  assert.equal(S.abMigrate(store), false, '설정 없으면 안 함');
  ls.set('pt.settings', JSON.stringify({ aceCap: 80, minConfidence: 65 }));
  assert.equal(S.abMigrate(store), true); let v = JSON.parse(ls.get('pt.settings'));
  assert.deepEqual([v.aceCap, v.minConfidence, v.baseBySrc, v.hideBase, v.abV1], [160, 60, 'live', 'live', 1]);
  assert.equal(S.abMigrate(store), false, '한 번만');
  ls.set('pt.settings', JSON.stringify({ aceCap: 120, minConfidence: 70, hideBase: 'off' }));
  S.abMigrate(store); v = JSON.parse(ls.get('pt.settings'));
  assert.deepEqual([v.aceCap, v.minConfidence, v.hideBase, v.baseBySrc], [120, 70, 'off', 'live'], '직접 바꾼 값 그대로');
  assert.match(read('app/js/backup.js'), /if \(!\(o\.abV1 >= 1\)\) abFixS\(o\)/);
});

// ── 바탕 출처별 ──────────────────────────────────────────────────────────
test('🤝 바탕 출처별: 출처 20줄↑ → 출처 바탕 · 모자라면 크기별 → 절반 (바탕 하나만) · 끔이면 크기별 · 꼬리표 soOf', () => {
  const big = m => m === 'KRW-BTC';
  const rows = [...Array.from({ length: 22 }, () => ({ m: 'KRW-AAA', y: 0.3, so: 'y' })), ...Array.from({ length: 30 }, () => ({ m: 'KRW-BBB', y: -0.5, so: 'n' })), ...Array.from({ length: 5 }, () => ({ m: 'KRW-CCC', y: 1, so: 'j' })), { m: 'KRW-DDD', y: 0, so: 'zz' }];
  const mb = CB.cbTrain(rows, { big });
  assert.deepEqual(mb.src, { y: { n: 22, m0: 0.3 }, n: { n: 30, m0: -0.5 }, j: { n: 5, m0: 1 } }, '모르는 출처는 버림');
  const m = { m0: -0.37, mb }, cfg = {};
  assert.deepEqual(CB.cbPick(m, 'KRW-AAA', cfg, big, 'y'), { b: 0.3, k: 'src', s: 'y', n: 22 });
  assert.equal(CB.cbPick(m, 'KRW-AAA', cfg, big, 'j').k, 'oth', '출처 5줄 → 크기별');
  assert.equal(CB.cbPick(m, 'KRW-AAA', cfg, big, null).k, 'oth', '자리 밖 후보 → 크기별');
  assert.equal(CB.cbPick(m, 'KRW-AAA', { baseBySrc: 'off' }, big, 'y').k, 'oth', '⚙ 끔 → 크기별');
  assert.deepEqual(CB.cbPick(m, 'KRW-AAA', { baseBySize: 'off' }, big, 'y'), { b: 0.3, k: 'src', s: 'y', n: 22 }, '크기별 끔이어도 출처는 봄');
  assert.equal(CB.cbPick(m, 'KRW-AAA', { baseBySize: 'off' }, big, 'j'), null, '둘 다 없으면 전체 바탕');
  assert.equal(CB.cbLabel('src', 22, 'y'), '바탕(출처 유진 n=22)'); assert.equal(CB.cbLabel('src', 30, 'q'), '바탕(출처 🪑 바꾼 자리 n=30)');
  // 꼬리표
  const M = { o: { 'KRW-AAA': 'y', 'KRW-BBB': 'n', 'KRW-EEE': 's', 'KRW-X': 'weird' }, q: { 'KRW-EEE': 's' } };
  assert.equal(CB.soOf(M, 'KRW-AAA'), 'y'); assert.equal(CB.soOf(M, 'KRW-EEE'), 'q', '바꾼 자리는 q'); assert.equal(CB.soOf(M, 'KRW-X'), null); assert.equal(CB.soOf(null, 'KRW-AAA'), null);
  // csBoard: 보드 줄 so → 출처 바탕 · 카드 · 식
  const ns = CS.CS_STAFF.length, e = Array.from({ length: ns }, () => [-0.37, -0.37, -0.37]); e[0] = [-0.37, -0.37, -0.17];
  const model = { m0: -0.37, e, w: new Array(ns).fill(1), mb: { ...mb, big: { n: 0, m0: null }, oth: { n: 30, m0: -0.6 } } };
  const b = [{ market: 'KRW-AAA', knn: 0.5, parts: {}, so: 'y' }, { market: 'KRW-ZZZ', knn: 0.5, parts: {} }];
  const on = CS.csBoard(b, { m: model, cfg: {}, use: ns });
  assert.equal(on.get('KRW-AAA').ev, 0.5); assert.equal(on.get('KRW-AAA').bk, 'src'); assert.equal(on.get('KRW-AAA').bs, 'y');
  assert.equal(on.get('KRW-ZZZ').bk, 'oth');
  const d = cnClean(cnRows([{ market: 'KRW-AAA', name: '에이', total: 3 }], on)), row = d.rows[0];
  assert.equal(row.bk, 'src'); assert.equal(row.bs, 'y');
  assert.equal(cnMath(row), '몫 합 +0.20 + 바탕(출처 유진 n=22) +0.30 = +0.50');
  assert.equal(cnClean({ rows: [{ ...row, bs: '<b>' }] }).rows[0].bs, undefined, '모르는 출처 글자는 버림');
  // 배움 · 점수판 줄 · 예전 모델 다시 배움
  const t = read('app/js/tourney.js'); assert.match(t, /so: p\.so/); assert.match(t, /m0\.mb && !m0\.mb\.src/);
  assert.match(read('app/js/v175.js'), /soOf\(snap\?\.sgM, market\)/);
  assert.match(read('app/js/agents.js'), /const o = soOf\(ctx\.snap\?\.sgM, b\.market\); if \(o\) b\.so = o;/);
});

// ── 승우엔 바탕 숨김 ─────────────────────────────────────────────────────
test('🙈 바탕 숨김: 승우·도현 자료엔 직원 몫 합(+ 🏅)만 · 기록 노트·코드 값은 전체 기대 · ⚙ 끔이면 예전 줄', async () => {
  const c = { k: 4, n: 7, ev: -0.17, d: 0.3, g: [0.2, 0, 0, 0, 0, 0, 0] };
  assert.equal(CS.csLineH(c), '🤝 합의 몫 +0.20 (사요 4/7) · 의견 갈림 낮음');
  assert.equal(CS.csLineH({ ...c, sb: 0.3, ev: 0.13 }), '🤝 합의 몫 +0.50 (사요 4/7 · 🏅 점수 가산 +0.30 포함) · 의견 갈림 낮음');
  assert.deepEqual(CS.csShare({ ...c, sb: 0.3 }), { s: 0.2, sb: 0.3, t: 0.5 });
  assert.equal(CS.csLineH(null), ''); assert.equal(CS.hbMode({}), 'live'); assert.equal(CS.hbMode({ hideBase: 'off' }), 'off');
  const M = { v: 1, n: 100, m0: -0.4, e: Array.from({ length: 7 }, () => [-0.5, -0.4, -0.3]), w: new Array(7).fill(1) };
  const run = async cfg => { mem.clear(); const llm = fakeLLM(BUY, AAA, () => 3), notes = []; const o = { ...io(), note: (w, n) => notes.push([w, n]) }; const r = await A.runResearch(llm, ctx(AAA, { consensus: board => CS.csBoard(board, { m: M, cfg: {} }), cnPrompt: () => true }, cfg), o); return { llm, r, notes }; };
  const h = await run({}), f = await run({ hideBase: 'off' });
  const line = q => q.user.split('\n').find(l => l.startsWith('🤝'));
  for (const w of ['ZEN', 'ACE']) for (const q of h.llm.reqs.filter(x => x.who === w)) { assert.match(line(q), /^🤝 합의 몫 [+−]\d\.\d\d \(사요 \d\/7[ )]/, w); assert.doesNotMatch(q.user, /기대 [+−]?\d/, `${w}: 바탕 포함 기대 숫자 없음`); }
  for (const q of f.llm.reqs.filter(x => x.who === 'ACE')) assert.match(line(q), /^🤝 합의실 .* 기대 [+−]/);
  const bh = h.r.board.find(b => b.market === 'KRW-AAA'), bf = f.r.board.find(b => b.market === 'KRW-AAA');
  assert.equal(bh.cn, bf.cn, '코드 값(cn)은 숨김과 상관없이 같음');
  const nt = h.notes.filter(([w]) => w === 'ACE').flatMap(([, n]) => (n.sections || []).flatMap(s => s.items || [])).find(i => i.t === '🤝 합의실 (참고)');
  assert.ok(nt && /기대 [+−]/.test(nt.body), '기록 노트는 전체 기대');
});

// ── ⚙ 네 곳 · 📋 · README · 고정 파일 ───────────────────────────────────
test('⚙ baseBySrc · hideBase 네 곳 · 📋 증명판 · README · 고정 파일 안 건드림', () => {
  for (const k of ['baseBySrc', 'hideBase']) {
    assert.equal(S.DEFAULT_SETTINGS[k], 'live', k);
    assert.match(read('app/index.html'), new RegExp(`<select name="${k}"><option value="live">`), k);
    assert.match(read('app/js/settingsui.js'), new RegExp(`^\\s*${k}: \\['proof', `, 'm'), k);
    assert.match(read('app/js/proofboard.js'), new RegExp(`plRegister\\(\\{ id: '${k}'`), k);
  }
  const m = read('app/js/main.js');
  assert.match(m, /for \(const k of \['baseBySrc', 'hideBase'\]\) if \(f\.elements\[k\]\) f\.elements\[k\]\.value = c\[k\] === 'off' \? 'off' : 'live'/);
  assert.match(m, /for \(const k of \['baseBySrc', 'hideBase'\]\) if \(f\.elements\[k\]\) c\[k\] = f\.elements\[k\]\.value === 'off' \? 'off' : 'live'/);
  const md = read('app/README.md'); const i = md.search(/## v228\.(x|\d+) 🔓 회의 매수 풀기/);
  assert.ok(i > 0, 'README 절');
  assert.match(read('app/index.html'), /🙈 승우에겐 바탕 숨김/); assert.doesNotMatch(read('app/index.html'), /도현/);
  for (const f of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js', 'app/js/exitx.js', 'app/js/labhr.js']) assert.ok(!/baseBySrc|hideBase|abV1|zoCapW|zoSureOff|soOf/.test(read(f)), f);
  assert.ok(read('app/js/engine.js').trimEnd().endsWith('installSp(Engine);'));
});

// ══ B안 (그림자 → 빠른 증명) · 🔎 회의 관문 현황 ═══════════════════════════
const AB = await import('../../app/js/abmeet.js');
const MFm = await import('../../app/js/meetfloor.js');
const now0 = Date.parse('2026-12-28T03:00:00Z');
const bk = (o = {}) => ({ market: 'KRW-AAA', cnK: 5, cnV: 7, cnS: 0.3, cn: 0.1, so: 'n', total: 3, ...o });
const pk = (o = {}) => ({ market: 'KRW-AAA', name: 'AAA', ticker: { price: 1000 }, book: { spreadPct: 0.1, imbalance: 0.3 }, sf: { value5mVsAvg: 2, ret5m: 0.3, m5: { aboveEma20: true } }, tape: { buyPct: 60 }, ...o });
const resOf = (o = {}) => ({ market: 'KRW-AAA', name: 'AAA', reason: 'ace', decision: 'HOLD', pick: pk(), plan: { stop_price: 994, target_price: 1012 }, zen: { verdict: 'BUY' }, debate: [], analysts: {}, // 🔧 검사: 구제 매수는 회의 자료가 다 있는 후보만 (wmOk)
  guard: { team: { hk: { verdict: 'approve' }, AGGR: { approve: true }, NEUT: { approve: true }, CONS: { approve: true } } }, ace: { verdict: 'approve', decision: 'BUY', confidence: 70, risk_codes: [] }, ...o });

test('B1 ⚖ 가중 회의 점수: 무게 · 크기 단계 · 토론 전 끝난 후보는 점수 없음', () => {
  const hi = AB.wParts(resOf(), bk());
  assert.ok(hi.W >= 0.7, `승인·위원회 승인·다인 BUY → ×1 (${hi.W})`); assert.equal(AB.tierOf(hi.W), 1);
  const rj = AB.wParts(resOf({ ace: { verdict: 'reject', decision: 'HOLD', confidence: 40, risk_codes: ['resistance'] }, guard: { team: { hk: { verdict: 'modify' } } } }), bk({ cnK: 3, cnS: 0 }));
  assert.equal(rj.x.s, 0, '위험 코드 기각 0'); assert.equal(rj.x.r, 0.5, '위원회 조건부 0.5');
  const nc = AB.wParts(resOf({ ace: { verdict: 'reject', decision: 'HOLD', confidence: 50, risk_codes: [] } }), bk());
  assert.equal(nc.x.s, 0.3, '근거 없는 기각 0.3');
  assert.equal(AB.wParts(resOf({ ace: { verdict: 'approve', decision: 'BUY', amS: 1 } }), bk()).x.s, 0.5, '작게 사기 0.5');
  assert.equal(AB.wParts(resOf({ ace: { verdict: 'modify', decision: 'BUY' } }), bk()).x.s, 0.75);
  const rk = AB.wParts(resOf({ reason: 'risk', riskWhy: '🧱 코드 바닥: 손익', ace: undefined }), bk());
  assert.equal(rk.x.s, 0, '위원회가 막아 승우 없음 → 0'); assert.equal(rk.x.r, 0);
  assert.equal(AB.wParts(resOf({ reason: 'zocap' }), bk()), null); assert.equal(AB.wParts(resOf({ reason: 'weak' }), bk()), null);
  assert.deepEqual([AB.tierOf(0.71), AB.tierOf(0.6), AB.tierOf(0.5), AB.tierOf(0.44), AB.tierOf(0.42, 0.4)], [1, 0.5, 0.3, 0, 0.3]);
});
test('B2 ⏱ 기회비용 문턱 · 🛎 와 겹치지 않음 (한 회의 구제 하나)', () => {
  assert.deepEqual([AB.ocThr(0), AB.ocThr(59), AB.ocThr(60), AB.ocThr(130), AB.ocThr(6000)], [0.45, 0.45, 0.425, 0.4, 0.38]);
  const mf = read('app/js/meetfloor.js');
  assert.match(mf, /took = await this\.abAfterMeet\(a\[0\], out, now\)/);
  assert.match(mf, /!\(took === 'buy' \|\| took === 'probe'\)\) await mfAfterMeet/);
  assert.match(mf, /const isMf = r => !!r\?\.mf \|\| !!r\?\.wm/);
  // 승우 한 줄: 실전 + 60분↑ 일 때만
  mem.delete('pt.abMeetSt');
  assert.equal(AB.ocLine({ oppCost: 'auto' }, now0), '');
  S.save('abMeetSt', { p: { o: { on: true } }, mb: { d: AB.kd(now0), n: 0, last: now0 - 95 * 60e3 } });
  assert.match(AB.ocLine({ oppCost: 'auto' }, now0), /오늘 회의 매수 0건 · 마지막 회의 매수 뒤 95분/);
  assert.equal(AB.ocLine({ oppCost: 'shadow' }, now0), '', '그림자면 지시문 안 바뀜');
  S.save('abMeetSt', { p: { o: { on: true } }, mb: { d: AB.kd(now0), n: 1, last: now0 - 30 * 60e3 } });
  assert.equal(AB.ocLine({ oppCost: 'auto' }, now0), '', '60분 안이면 없음');
  mem.delete('pt.abMeetSt');
});
test('정찰 자격 · HARD 막음 · 기대 수익(R:R 대신)', () => {
  assert.equal(AB.eligible(bk({ so: 'q', cnK: 2, cn: -0.3 })), true, '🪑 바꾼 자리');
  assert.equal(AB.eligible(bk({ so: 'n', cnK: 4, cn: -0.3 })), false, '보통 자리 · 사요 4 · 기대 − → 안 됨');
  assert.equal(AB.eligible(bk({ so: 'n', cnK: 5, cn: -0.3 })), true, '사요 ≥ 5');
  assert.equal(AB.eligible(bk({ so: 'n', cnK: 3, cn: 0.05 })), true, '기대 > 0');
  assert.equal(AB.eligible(bk({ so: 'y', cnK: 3, cn: -0.1 }), new Set(['y'])), true, '증명된 출처');
  assert.equal(AB.hardNo(resOf({ ace: { risk_codes: ['notice'] } })), 'notice');
  assert.equal(AB.hardNo(resOf({ guard: { team: { NEUT: { approve: false, risk_codes: ['btc_drop'] } } } })), 'btc_drop');
  assert.equal(AB.hardNo(resOf({ pick: pk({ book: { spreadPct: 0.4 } }) })), 'spread');
  assert.equal(AB.hardNo(resOf({ plan: { stop_price: 980, target_price: 1030 } })), 'stopfar');
  assert.equal(AB.hardNo(resOf(), {}, { held: ['KRW-AAA'] }), 'held', '들고 있는 코인(손실 중 포함) · 물타기 없음');
  assert.equal(AB.hardNo(resOf()), '');
  const e = AB.evOf(resOf(), { rt: 0.25 }); assert.ok(e.ev > 0 && e.p === 0.6, JSON.stringify(e));
  assert.ok(AB.evOf(resOf({ plan: { stop_price: 992, target_price: 1003 } }), { rt: 0.25 }).ev < 0, '목표가 얕으면 기대 −');
});
test('B1 그림자 줄 · 같은 코인 30분 한 줄 · 실제로 산 줄은 증명에서 빠짐', () => {
  const res = { ...resOf({ ace: { verdict: 'reject', decision: 'HOLD', confidence: 55, risk_codes: [] } }), board: [bk()], others: [resOf({ market: 'KRW-BBB', reason: 'zocap', pick: pk({ market: 'KRW-BBB' }) })] };
  const rows = AB.abMeetRows(res, '', { feePct: 0.04, slippagePct: 0.05 }, { now: now0, idleMin: 0 });
  const a = rows.find(r => r.m === 'KRW-AAA'), b = rows.find(r => r.m === 'KRW-BBB');
  assert.equal(a.k, 'w'); assert.equal(a.e, 1); assert.ok(a.W >= 0.45 && a.q > 0); assert.equal(a.t, 'nocode');
  assert.equal(b.k, undefined, '승우 한도 후보: 이유 줄만'); assert.equal(b.t, 'zocap');
  const lo = { ...resOf({ ace: { verdict: 'reject', decision: 'HOLD', confidence: 40, risk_codes: ['resistance'] }, guard: { team: { hk: { verdict: 'reject' } } } }), board: [bk({ cnK: 6, cnS: 0.4 })] };
  const r0 = AB.abMeetRows(lo, '', {}, { now: now0, idleMin: 0 })[0], r1 = AB.abMeetRows(lo, '', {}, { now: now0, idleMin: 240 })[0];
  assert.equal(r0.k, undefined, `기회비용 없으면 정찰 아래 (${AB.wParts(lo, lo.board[0]).W})`); assert.equal(r1.k, 'o', '4시간 못 사서 문턱이 내려가 닿음');
  const M = AB.abMerge([{ ...b, at: now0 - 10 * 60e3 }], [b, a]); assert.equal(M.n, 1, '30분 안 같은 코인 이유 줄은 안 늘림');
  assert.equal(AB.abMeetRows(res, 'buy', {}, { now: now0 }).some(r => r.m === 'KRW-AAA'), false, '보통 길로 산 후보는 줄 없음');
});
test('채점 20분(정찰 규칙)·60분 · 증명 (15건 t>1 · 48시간 10건) · ↩ 되돌리기', () => {
  const bars = Array.from({ length: 12 }, (_, i) => ({ t: now0 + i * 5 * 60e3, open: 1000 + i, high: 1003 + i, low: 999 + i, close: 1001 + i }));
  const g = AB.abOutcome({ at: now0, m: 'KRW-AAA', px: 1000, rt: 0.2, sp: 0.6, tp: 1.2, k: 'w' }, bars);
  assert.equal(g.length, 2); assert.ok(Number.isFinite(g[0]) && Number.isFinite(g[1]));
  assert.ok(g[1] >= g[0], '오르는 봉이면 60분이 더 큼');
  assert.equal(AB.abOutcome({ at: now0, px: 1000 }, bars.slice(0, 2)), null, '봉 모자람');
  const S15 = AB.stat(Array.from({ length: 15 }, (_, i) => 0.3 + (i % 3) * 0.1));
  assert.equal(AB.proofOk(S15, now0, now0), true);
  assert.equal(AB.proofOk(AB.stat([0.2, -0.1, 0.1, 0.05, 0.1, -0.05, 0.1, 0.02, 0.03, 0.04]), now0, now0 + 47 * 3600e3), false, '48시간 전');
  assert.equal(AB.proofOk(AB.stat([0.2, -0.1, 0.1, 0.05, 0.1, -0.05, 0.1, 0.02, 0.03, 0.04]), now0, now0 + 49 * 3600e3), true, '48시간 · 10건 평균 +');
  assert.equal(AB.proofOk(AB.stat(Array(20).fill(-0.1)), now0, now0 + 99 * 3600e3), false);
  assert.match(AB.revertWhy(Array(15).fill(-0.2)), /합 −?-?3/); assert.equal(AB.revertWhy(Array(14).fill(-0.2)), '');
  assert.match(AB.revertWhy([...Array(5).fill(-0.5), ...Array(15).fill(0.1)]), /최근 20건 평균/);
  // abStep: 그림자 줄 15개 → 실전 · 실전 거래 나쁘면 그림자로
  mem.delete('pt.abMeetSt');
  const rows = Array.from({ length: 16 }, (_, i) => ({ at: now0 + i * 60e3, m: `KRW-C${i}`, k: 'w', e: 1, g: [0.2 + (i % 2) * 0.1, 0.1] }));
  rows.push({ at: now0, m: 'KRW-HV', k: 'w', e: 1, hv: 'ev', g: [-5, -5] }, { at: now0, m: 'KRW-NE', k: 'w', g: [-5, -5] }, { at: now0, m: 'KRW-B', k: 'w', e: 1, b: 1, g: [-5, -5] });
  S.save('abMeetSt', { p: { w: { from: now0 - 1 } } });
  const says = AB.abStep({ wMeet: 'auto', mode: 'dry' }, { now: now0 + 3 * 3600e3, rows, trades: [] });
  assert.match(says.join(), /⚖ 가중 회의 점수: 그림자 16건/); assert.equal(AB.abLive({ wMeet: 'auto' }, 'w'), true);
  assert.equal(AB.abLive({ wMeet: 'shadow' }, 'w'), false, '⚙ 그림자면 증명돼도 실전 아님');
  const T = Array.from({ length: 15 }, (_, i) => ({ market: 'KRW-X', pct: -0.2, mode: 'dry', opened: new Date(now0 + 4 * 3600e3 + i * 60e3).toISOString(), ai: { wm: 1, wmk: 0.3 } }));
  const s2 = AB.abStep({ wMeet: 'auto', mode: 'dry' }, { now: now0 + 9 * 3600e3, rows, trades: T });
  assert.match(s2.join(), /↩ ⚖ 가중 회의 점수: 최근 15건 합/); assert.equal(AB.abLive({ wMeet: 'auto' }, 'w'), false);
  assert.equal(AB.abState().p.w.from, now0 + 9 * 3600e3, '그 뒤 줄만 다시 셈');
  mem.delete('pt.abMeetSt');
});
test('B3 ⚡ 짧은 칸 · 확신도 관문 그림자 기록 · 실전이면 📊 칸 바꿔 끼움', async () => {
  assert.equal(AB.stScore(pk()), 3, '거래대금 2배 · 매수 60% · 호가 +0.3 · EMA 위 회복');
  assert.equal(AB.stScore(pk({ sf: { value5mVsAvg: 0.5, ret5m: -0.2, m5: { aboveEma20: false } }, tape: { buyPct: 40 }, book: { spreadPct: 0.1, imbalance: -0.3 } })), -3);
  assert.equal(AB.stScore({}), null);
  const CG = await import('../../app/js/confgate.js');
  class E { v196Pre(res) { const v = CG.confOf(CG.confInput(res)).v; res.cfd = { v, thr: 50 }; return v < 50 ? 'lowconf' : ''; } }
  AB.abInstall(E); const e = new E(); e.cfg = { style: 'scalp', scalpCrit: 'auto', feePct: 0.04, slippagePct: 0.05 };
  const mk = () => ({ ...resOf(), board: [{ market: 'KRW-AAA', cnK: 1, mtf: -3 }], ace: { confidence: 75 } });
  mem.delete('pt.abMeetLog'); mem.delete('pt.abMeetSt');
  assert.equal(e.v196Pre(mk()), 'lowconf', '그림자: 판단은 예전 그대로');
  assert.equal(AB.abRows().filter(r => r.k === 's').length, 1, '짧은 칸이면 통과였을 것 → 그림자 줄');
  S.save('abMeetSt', { p: { s: { on: true } } });
  const r = mk(); assert.equal(e.v196Pre(r), '', '실전: 짧은 칸으로 통과'); assert.equal(r.ai.scx, 1, '꼬리표 (되돌리기용)'); assert.equal(r.board[0].mtf, -3, '점수판 값은 되돌려 둠');
  assert.equal(e.v196Pre({ ...mk(), wm: 1 }), 'lowconf', '구제 매수 줄은 손 안 댐 (🛎 고리가 넘김)');
  e.cfg = { style: 'swing', scalpCrit: 'auto' }; assert.equal(e.v196Pre(mk()), 'lowconf', '스윙이면 예전 그대로');
  mem.delete('pt.abMeetSt'); mem.delete('pt.abMeetLog');
  const ag = read('app/js/agents.js');
  assert.match(ag, /const aceData = scDrop \? `\$\{dataText\.replace\(cj\(fmtPick\(pick\)\), cj\(\{ \.\.\.fmtPick\(pick\), dailyRisk: undefined \}\)\)\}/);
  assert.match(ag, /\$\{aceData\}\\n\\n\$\{barText\(bar/); assert.match(ag, /\$\{ocP \? `\\n\\n\$\{ocP\}` : ''\}\$\{lmA/);
});
test('B4 🚩 정찰 청산 칸 · ×k 줄이기 · 구제 매수 꼬리표', () => {
  const p = { market: 'KRW-AAA', entry: 1000, stop: 985, initStop: 985, scalp: true, ai: { wm: 1, wmk: 0.3 } };
  assert.equal(AB.sxFix(p), true); assert.equal(p.maxMin, 25); assert.equal(Math.round(p.stop), 992); assert.ok(Math.abs(p.beR - 0.5) < 1e-9, '+0.4% 본전 (손절 0.8%의 0.5R)');
  assert.equal(AB.sxFix(p), false, '한 번만');
  const q = { market: 'KRW-B', entry: 1000, stop: 997, initStop: 997, ai: { mf: 1 } }; AB.sxFix(q); assert.equal(q.stop, 997, '🔧 검사: 이미 0.5% 보다 좁으면 그대로 (손절을 넓히지 않음 · 예전 테스트는 995 로 넓힘)');
  assert.equal(AB.sxFix({ entry: 1000, stop: 990, initStop: 990, ai: { wm: 1, wmk: 1 } }), false, '×1 은 보통 청산');
  const eng = { cfg: { scoutExit: 'off' }, st: { positions: [{ entry: 1000, stop: 990, initStop: 990, ai: { mf: 1 } }] } };
  assert.equal(AB.sxApply(eng), 0, '⚙ 끔');
  const pd = { krw: 100000, stopPct: 0.8, ai: { wm: 1, wmk: 0.3 } }; const sh = AB.abShrink(pd, { feePct: 0.04, slippagePct: 0.05 });
  assert.deepEqual([sh.krw, pd.krw], [30000, 30000]); assert.equal(AB.abShrink(pd), null, '한 번만');
  const r2 = AB.wmRes({ ...resOf(), am: '5', mf: 1, ai: { am: '1', x: 1 }, ace: { amS: 1, av: 1, confidence: 60 }, guard: { size_multiplier: 0.5 } }, 0.5, { oc: true, W: 0.6 });
  assert.deepEqual([r2.wm, r2.decision, r2.ai.wm, r2.ai.wmk, r2.ai.wmo, r2.ai.am, r2.am, r2.mf, r2.ace.amS, r2.guard.size_multiplier], [1, 'BUY', 1, 0.5, 1, undefined, undefined, undefined, undefined, 1]);
});
test('⚖ 실전 구제 매수 (가짜 엔진): 자격 · 크기 · 20분 1번 · 그림자면 안 삼', async () => {
  mem.delete('pt.abMeetSt'); mem.delete('pt.abMeetLog'); mem.delete('pt.abGateDay');
  const calls = [];
  const eng = { cfg: { mode: 'dry', wMeet: 'auto', oppCost: 'auto', feePct: 0.04, slippagePct: 0.05 }, autoOn: true, st: { positions: [] }, ph: () => ({ phase: 'trade' }), ui: { say: () => {} }, propose: async r => { calls.push(r); return 'buy'; } };
  const res = { ...resOf({ ace: { verdict: 'reject', decision: 'HOLD', confidence: 55, risk_codes: [] } }), board: [bk()] };
  assert.equal(await AB.abAfterMeet(eng, res, '', now0), null, '그림자: 안 삼');
  assert.equal(calls.length, 0); assert.equal(AB.abRows().filter(r => r.k === 'w').length, 1, '그림자 줄');
  S.save('abMeetSt', { ...AB.abState(), p: { w: { on: true } } });
  const out = await AB.abAfterMeet(eng, res, '', now0 + 31 * 60e3);
  assert.equal(out, 'buy'); assert.equal(calls.length, 1); assert.equal(calls[0].wm, 1); assert.ok([0.3, 0.5, 1].includes(calls[0].ai.wmk));
  assert.equal(eng.mfNc, 0, '확신 기준 넘김 표시는 바로 끔');
  assert.equal(await AB.abAfterMeet(eng, { ...res, market: 'KRW-AAA' }, '', now0 + 35 * 60e3), null, '20분에 1번');
  const bad = { ...resOf({ ace: { verdict: 'reject', decision: 'HOLD', confidence: 55, risk_codes: ['notice'] } }), market: 'KRW-NNN', pick: pk({ market: 'KRW-NNN' }), board: [bk({ market: 'KRW-NNN' })] };
  assert.equal(await AB.abAfterMeet(eng, bad, '', now0 + 90 * 60e3), null, '공지 → 늘 막음'); assert.equal(calls.length, 1);
  const D = AB.abDays()[AB.kd(now0)]; assert.ok(D.m >= 3 && D.post.rej >= 1, '🔎 하루 칸 셈');
  mem.delete('pt.abMeetSt'); mem.delete('pt.abMeetLog'); mem.delete('pt.abGateDay');
});
test('🔎 관문 현황: 승우 앞/뒤 · 찬성률 오늘/7일 · Top 3 · 8일 칸 · 폰 1.5KB', () => {
  const days = {};
  for (let i = 9; i >= 1; i--) AB.abCount(days, { ...resOf({ ace: { verdict: 'reject', decision: 'HOLD', risk_codes: ['resistance'] } }), board: [bk()] }, '', now0 - i * 86400e3);
  assert.equal(Object.keys(days).length, 8, '8일만');
  const res = { reason: 'ace', ...resOf({ decision: 'BUY', strong: true }), board: [bk()], others: [
    resOf({ market: 'KRW-B', reason: 'zocap' }), resOf({ market: 'KRW-C', reason: 'risk', riskWhy: '🧱 코드 바닥: 손익 비율' }), resOf({ market: 'KRW-D', reason: 'zen', zen: { verdict: 'HOLD' } }),
    resOf({ market: 'KRW-E', decision: 'HOLD', bh: 1 }), resOf({ market: 'KRW-F', decision: 'HOLD', ace: { verdict: 'reject', risk_codes: ['chasing_top'] } })] };
  const B = AB.abCount(days, res, 'lowconf', now0);
  assert.deepEqual([B.pre.zocap, B.pre.floor, B.pre.zen, B.post.lowconf, B.post.bar, B.post.rej, B.rej.chasing_top, B.sg], [1, 1, 1, 1, 1, 1, 1, 1]);
  assert.deepEqual(B.st.sw, [2, 1]); assert.deepEqual(B.st.dn, [4, 1], '승우 한도 후보는 토론 전이라 안 셈');
  const rows = [{ at: now0 - 3600e3, m: 'KRW-A', t: 'resistance', g: [0.1, -0.2] }, { at: now0 - 3600e3, m: 'KRW-B', t: 'resistance', g: [0.3, 0.2] }, { at: now0 - 3600e3, m: 'KRW-C', t: 'zocap' }];
  const x = AB.abSum({ mode: 'dry', aceCap: 160 }, now0, { days, rows, trades: [], st: {}, fresh: true });
  assert.equal(x.top[0][0], 'resistance'); assert.deepEqual(x.top[0].slice(1), [2, 2, 0.2, 0]);
  assert.equal(x.st.sw[0], 67); assert.ok(x.st.sw[1] === 0, '7일: 승우 기각만');
  assert.equal(x.cap[1], 160);
  const y = AB.abIn(JSON.parse(JSON.stringify(x)));
  assert.ok(JSON.stringify(y).length <= AB.AB.slimMax, `폰 조각 ${JSON.stringify(y).length}B`);
  assert.equal(AB.abIn({ pre: { '<x>': 1 }, rej: [['<b>', 1]] }).rej.length, 0, '이상한 이름은 버림');
  const html = AB.abCard(y);
  assert.match(html, /승우 앞: 점수 미달 0 · 🔮 0 · 🧑‍⚖️ 한도 1/); assert.match(html, /🧱 코드 바닥\(R:R\) 1/); assert.match(html, /승우 뒤: 기각 1 \(꼬리 추격|승우 뒤: 기각 1 \(꼭대기 추격 1\)/);
  assert.match(html, /거절 이유 Top 3 .*바로 위 저항 2건 \+0\.20\/0\.00%/); assert.match(html, /⚖ 가중 회의 점수 정찰 실전 \(×0\.3 · 증명 0\/15\)/, '🚩 v228.x 기본은 정찰 실전 (예전: 그림자)');
  assert.match(AB.abFunnel(y), /승우 앞에서 멈춤 3 · 승우 뒤 3/);
  assert.equal(AB.abCard(null), '<p class="empty">아직 기록이 없어요.</p>');
});
test('⚙ B안 네 곳 · 옮기기 · 💾 LEVER_KEYS · SW · 📋 · ☁️ 폰 · 고정 파일 안 건드림', async () => {
  for (const [k, d] of [['wMeet', 'scout'], ['oppCost', 'scout'], ['scalpCrit', 'scout'], ['scoutExit', 'live']]) { // 🚩 v228.x 기본 'auto' → 'scout' (정찰 실전 · 대표님 결정 1)
    assert.equal(S.DEFAULT_SETTINGS[k], d, k);
    assert.match(read('app/index.html'), new RegExp(`<select name="${k}"><option value="${d}">`), k);
    assert.match(read('app/js/settingsui.js'), new RegExp(`^\\s*${k}: \\['proof', `, 'm'), k);
  }
  const m = read('app/js/main.js');
  assert.match(m, /for \(const k of \['wMeet', 'oppCost', 'scalpCrit'\]\) if \(f\.elements\[k\]\) f\.elements\[k\]\.value = /);
  assert.match(m, /for \(const k of \['wMeet', 'oppCost', 'scalpCrit'\]\) if \(f\.elements\[k\]\) c\[k\] = /);
  assert.match(m, /if \(f\.elements\.scoutExit\) c\.scoutExit = /);
  const v = S.abFixS({ wMeet: 'x', oppCost: 'off', scoutExit: 'off' });
  assert.deepEqual([v.wMeet, v.oppCost, v.scalpCrit, v.scoutExit], ['auto', 'off', 'auto', 'off']);
  const B = await import('../../app/js/backup.js');
  for (const k of ['abMeetSt', 'abMeetLog', 'abGateDay']) assert.ok(B.LEVER_KEYS.includes(k), k);
  assert.match(read('app/sw.js'), /'js\/abmeet\.js'/);
  const PB = await import('../../app/js/proofboard.js');
  for (const id of ['wMeet', 'oppCost', 'scalpCrit', 'scoutExit']) assert.ok(PB.pbLanes().some(l => l.id === id), id);
  assert.match(read('app/js/srvhost.js'), /ab: \(\(\) => \{ try \{ return abSum\(cfg, now, \{ trades \}\)/);
  assert.match(read('app/js/viewer.js'), /st\.ab = abIn\(M\.ab\)/);
  assert.match(read('app/index.html'), /🔎 회의 관문 현황/); assert.doesNotMatch(read('app/index.html'), /도현/);
  assert.match(read('app/js/simpass.js'), /import\('\.\/abmeet\.js'\)\.then\(m => m\.abInstall\(Engine\)\)/);
  assert.match(read('app/README.md'), /B1 ⚖ 가중 회의 점수/);
  for (const f of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js', 'app/js/exitx.js', 'app/js/labhr.js']) assert.ok(!/abmeet|wMeet|oppCost|scalpCrit|scoutExit/.test(read(f)), f);
  assert.ok(read('app/js/engine.js').trimEnd().endsWith('installSp(Engine);'));
  void MFm;
});
test('🔧 검사 고침: soOf import · 구제 후보 거름 · 같은 코인 작전 정리 · 민호 안전 반대 · ×1 도 키운 배수 뺌 · ⏱ 근무 시작부터', async () => {
  const ag = read('app/js/agents.js');
  const l33 = ag.split('\n').find(l => l.includes("from './cnbase.js'"));
  assert.ok(l33 && /import \{ soOf \} from '\.\/cnbase\.js';/.test(l33.split('//')[0]), '바탕 출처별: soOf import 가 주석 밖에 있어야 함 (없으면 b.so 가 늘 빔)');
  assert.equal(AB.wmOk(resOf()), true);
  for (const x of [{ s4: { x: 1 } }, { bigIn: 1 }, { extra: 1 }, { amW: { live: 1 } }, { debate: undefined }, { analysts: undefined }]) assert.equal(AB.wmOk(resOf(x)), false, JSON.stringify(x));
  assert.equal(AB.wmOk(resOf(), { st: { reMeet: { market: 'KRW-AAA' } } }), false, '🔁 재회의 코인');
  const eng = { st: { waits: [{ market: 'KRW-AAA' }, { market: 'KRW-B' }] }, amOn: [{ m: 'KRW-AAA' }], acOn: [{ m: 'KRW-AAA' }], nmW: [{ m: 'KRW-AAA' }], ended: [], save() {}, amEnd(o) { this.ended.push('am'); o.done = 1; }, acEnd(o) { this.ended.push('ac'); o.done = 1; } };
  const res = { ...resOf(), acd: 1, amW: { live: 1 } };
  AB.wmClean(eng, res, 'KRW-AAA');
  assert.deepEqual([eng.st.waits.map(w => w.market), eng.ended, eng.nmW.length, res.acd, res.amW], [['KRW-B'], ['am', 'ac'], 0, undefined, undefined]);
  const team = { hk: { verdict: 'modify', hard: 'liquidity' }, AGGR: { approve: true }, NEUT: { approve: true }, CONS: { approve: false } };
  assert.equal(AB.hardNo(resOf({ guard: { team } })), 'safe_liquidity', '민호 안전 반대는 늘 막음');
  assert.equal(AB.hardNo(resOf(), {}, { b: { hv: '상장폐지' } }), 'hv');
  const pd = { krw: 150000, cbx: 1.5, stopPct: 0.8, ai: { wm: 1, wmk: 1 } };
  assert.equal(AB.abShrink(pd, {}).krw, 100000, '×1 구제도 🤝 ×1.5 는 뺌');
  assert.equal(AB.abShrink({ krw: 50000, ai: { wm: 1, wmk: 1 } }), null, '키운 배수 없으면 그대로');
  assert.equal(AB.sxSp(1.5), 0.8); assert.equal(AB.sxSp(0.3), 0.3);
  const now = now0;
  const st = { p: { o: { on: true } }, since: now - 10 * 3600e3, ws: now - 30 * 60e3, mb: { d: AB.kd(now), n: 0, last: 0 } };
  assert.equal(AB.ocLine({ oppCost: 'auto' }, now, st), '', '근무 시작 30분 → 60분 안이라 줄 없음');
  assert.match(AB.ocLine({ oppCost: 'auto' }, now, { ...st, ws: now - 90 * 60e3 }), /90분/);
});
