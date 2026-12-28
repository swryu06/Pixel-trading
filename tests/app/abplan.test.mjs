// 🔓 v228.x 회의 매수 풀기 — A안 (A1~A6) · 바탕 출처별 · 승우엔 바탕 숨김
//  (B안 그림자 · 관문 현황 카드는 다음 단계 · 이 파일에 이어서 붙임)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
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
  assert.equal(Z.ZO.cap, 160); assert.equal(S.DEFAULT_SETTINGS.aceCap, 160); assert.equal(Z.ZO.capW, 80);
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
  mem.clear(); S.save('zoCap', { d, n: 160 });
  let llm = fakeLLM(BUY, AAA, () => 3);
  let r = await A.runResearch(llm, ctx(AAA), io());
  assert.ok(llm.calls.includes('ACE'), llm.calls.join(',')); assert.notEqual(r.reason, 'zocap');
  mem.clear(); S.save('zoCap', { d, n: 160 });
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
  assert.equal(S.DEFAULT_SETTINGS.minConfidence, 60); assert.equal(S.DEFAULT_SETTINGS.abV1, 1);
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
  const md = read('app/README.md'); const i = md.indexOf('## v228.x 🔓 회의 매수 풀기');
  assert.ok(i > 0 && i < md.indexOf('## v228.148'), 'README 맨 위 절');
  assert.match(read('app/index.html'), /🙈 승우에겐 바탕 숨김/); assert.doesNotMatch(read('app/index.html'), /도현/);
  for (const f of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js', 'app/js/exitx.js', 'app/js/labhr.js']) assert.ok(!/baseBySrc|hideBase|abV1|zoCapW|zoSureOff|soOf/.test(read(f)), f);
  assert.ok(read('app/js/engine.js').trimEnd().endsWith('installSp(Engine);'));
});
