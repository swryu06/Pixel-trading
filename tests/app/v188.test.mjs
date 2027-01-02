// 🗣 v188 토론 항상 열기: 점수 관문은 참고만 · 합의+점수 순위 앞 3개 토론 · 크기 ×1 · ♻ 20분 재사용 · 토론자 적중 · 🚪 옛 관문 그림자
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
Object.assign(S.DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
const O = await import('../../app/js/opendebate.js');
const U = await import('../../app/js/settingsui.js');
const { runResearch } = await import('../../app/js/agents.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

// ── 회의 도구 ──────────────────────────────────────────────────────────────
const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null });
const PICKS = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000), pick('KRW-CCC', '씨씨', 3000), pick('KRW-DDD', '디디', 4000), pick('KRW-EEE', '이이', 5000)];
// 차트 점수: 0.9 · 0.7 · 0.5 · 0.3 · 0.1 (TARO 무게 0.45 → 합계 0.41 ~ 0.05 · 기준 1 아래)
function fakeLLM(script = {}, picks = PICKS, sc = [2, 1.5, 1, 0.5, 0.2]) {
  const calls = [], reqs = [];
  return { calls, reqs, async ask(q) {
    const { who } = q; calls.push(who); reqs.push(q);
    const items = picks.map((p, i) => ({ market: p.market, score: sc[i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
    let j;
    if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
    else if (who === 'BULL' || who === 'BEAR') return { text: `${who} 의견`, json: null };
    else j = (script[who] || []).shift() || (who === 'ZEN' ? ZEN('HOLD') : who === 'ACE' ? { decision: 'HOLD', confidence: 40, summary: '관망' } : PLAN);
    return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
  } };
}
const ZEN = v => ({ verdict: v, conviction: 60, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: v === 'BUY' ? [] : ['downtrend'], risk_evidence: 'x' });
const PLAN = { stop_price: 980, target_price: 1030, size_pct: 50, rationale: '', summary: '계획' };
const BUY = { decision: 'BUY', confidence: 80, summary: '산다' };
const Wt = w => ({ ...Object.fromEntries(['DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'].map(a => [a, { n: 20, w: 0 }])), TARO: { n: 20, w } });
const cfg0 = o => ({ ...S.DEFAULT_SETTINGS, dainPass: 'off' /* 🏅 v228.175 예전 다인 관망 그대로 */, wFloor: 'off', devil: 'off', scoreCenter: 'off' /* ⚖🗣 v228.x 끔 = 예전 합계·예전 결재 · ⚖ v228.x 영점 끔 */, barLow: 'off', wgtKeep: 'off', stfPlan: 'off', codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 2, zenCheck: false, ...o });
const ctx = (extra = {}, cfg = {}) => ({
  cfg: cfg0(cfg), snap: { picks: PICKS.map(p => ({ ...p, ticker: { ...p.ticker } })), market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: Wt(0.45), agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, ...extra,
});
const OD = (extra = {}) => ({ openDebate: true, odMemo: {}, ...extra });
const io = () => { const said = []; return { said, busy() {}, say: (a, t) => said.push([a, t]), note() {}, recall: () => [], consensus() {} }; };
const strip = r => JSON.stringify({ d: r.decision, re: r.reason, m: r.market, b: r.board.map(b => [b.market, b.total]), n: r.notes });
const zenUsers = llm => llm.reqs.filter(q => q.who === 'ZEN').map(q => q.user);
const judged = llm => llm.calls.filter(w => w === 'ZEN').length;

// ── 📊 순위 ────────────────────────────────────────────────────────────────
test('📊 순위: 합의 순위 + 점수 순위 합 (작을수록 앞) · 합의 없는 줄은 합의 순위 뒤 · 같으면 합의 기대 → 점수 → 이름 · ai0 · pre 빼고', () => {
  const b = [
    { market: 'A', total: 2.0, cn: -0.1 }, // 점수 1 · 합의 3 → 4
    { market: 'B', total: 1.0, cn: 0.3 },  // 점수 3 · 합의 1 → 4 (같음 → cn 큰 B 먼저)
    { market: 'C', total: 1.5, cn: 0.1 },  // 점수 2 · 합의 2 → 4 → cn 0.1 (B 0.3 > C 0.1 > A −0.1)
    { market: 'D', total: 3.0 },           // 점수 0번째(1) · 합의 없음 → 합의 순위 맨 뒤 쪽 (4) → 5
    { market: 'E', total: 0.2 },           // 점수 5 · 합의 5 → 10
    { market: 'F', total: 9, ai0: 1, cn: 9 },
  ];
  const r = O.openRank(b).map(x => x.market);
  assert.deepEqual(r, ['B', 'C', 'A', 'D', 'E']);
  assert.ok(!r.includes('F'), 'ai0 빼고');
  // 늘 같은 순서 (입력 순서와 상관없음)
  assert.deepEqual(O.openRank(b.slice().reverse()).map(x => x.market), r);
  // 합의가 하나도 없으면 점수 순
  assert.deepEqual(O.openRank([{ market: 'x', total: 1 }, { market: 'y', total: 2 }, { market: 'z', total: 2 }]).map(x => x.market), ['y', 'z', 'x']);
  assert.deepEqual(O.openRank([]), []);
});

// ── ⚙ 끔 = 예전 그대로 ─────────────────────────────────────────────────────
test('⚙ 끔 = 예전 그대로: 엔진 표시(ctx.openDebate) 없음 · ⚙ openDebate false → 기준 아래면 토론 없이 관망 · 결과·AI 호출 같음 · og 표시 없음', async () => {
  mem.clear();
  const l0 = fakeLLM(), r0 = await runResearch(l0, ctx(), io());
  assert.equal(r0.reason, 'weak'); assert.equal(judged(l0), 0);
  for (const [extra, cfg] of [[OD(), { openDebate: false }], [{ openDebate: false, odMemo: {} }, {}]]) {
    mem.clear();
    const l1 = fakeLLM(), r1 = await runResearch(l1, ctx(extra, cfg), io());
    assert.equal(strip(r1), strip(r0)); assert.deepEqual(l1.calls, l0.calls);
    assert.ok(r1.board.every(b => b.og === undefined && b.od === undefined));
  }
  assert.equal(S.DEFAULT_SETTINGS.openDebate, true, '기본 켬');
});

// ── 🗣 켬: 관문이 막지 않음 · 앞 3개 ────────────────────────────────────────
test('🗣 켬: 기준 아래도 토론 · 앞 3개까지 차례로 (통과 없으면 3개에서 멈춤) · og 0 · 크기 표시 없음 · 도현 한 줄', async () => {
  mem.clear();
  const llm = fakeLLM(), o = io(), r = await runResearch(llm, ctx(OD()), o);
  assert.equal(judged(llm), 3, '최대 3개');
  assert.equal(llm.calls.filter(w => w === 'BULL').length, 3);
  assert.equal(r.decision, 'HOLD');
  const all = [r, ...r.others];
  assert.deepEqual(all.map(x => x.market), ['KRW-AAA', 'KRW-BBB', 'KRW-CCC']);
  for (const x of all) { assert.equal(x.od, 1); assert.equal(x.og, 0); for (const k of ['lr', 'evIn', 'pkIn', 'cbIn', 'gray', 'sizeX']) assert.ok(!x[k], k); }
  assert.ok(r.board.filter(b => !b.ai0).every(b => b.od === 1 && b.og === 0));
  assert.deepEqual(r.board.filter(b => b.dj).map(b => b.market).sort(), ['KRW-AAA', 'KRW-BBB', 'KRW-CCC']);
  assert.match(r.notes['KRW-DDD'], /최대 3개/);
  assert.ok(o.said.some(([a, t]) => a === 'ZEN' && /📊 에이 [\d.]+점 \(기준 1점 · 참고만\) · 🗣 토론 항상 열기라 토론합니다/.test(t)), o.said.map(x => x[1]).join('\n'));
  assert.ok(!o.said.some(([, t]) => /토론 없이 관망/.test(t)));
});

test('🗣 켬: 통과하면 멈춤 · 산 후보 크기 표시 없음 (×1) · 참고 줄은 도현·승우 user 에만 (강혁·동헌 · system 엔 없음)', async () => {
  mem.clear();
  const llm = fakeLLM({ ZEN: [ZEN('HOLD'), ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] });
  const r = await runResearch(llm, ctx(OD()), io());
  assert.equal(r.decision, 'BUY'); assert.equal(r.market, 'KRW-BBB'); assert.equal(r.od, 1); assert.equal(r.og, 0);
  for (const k of ['lr', 'evIn', 'pkIn', 'cbIn', 'gray', 'sizeX']) assert.ok(!r[k], k);
  assert.equal(judged(llm), 2, '통과하면 멈춤');
  const ref = /📊 참고: 점수 [\d.]+ \/ 기준 1/;
  for (const q of llm.reqs.filter(q => q.who === 'ZEN' || q.who === 'ACE')) assert.match(q.user, ref, q.who);
  for (const q of llm.reqs.filter(q => q.who !== 'ZEN' && q.who !== 'ACE')) assert.ok(![q.system, q.shared, q.user].filter(Boolean).join('\n').match(ref), q.who);
  for (const q of llm.reqs.filter(q => q.who === 'ZEN' || q.who === 'ACE')) assert.ok(!ref.test(q.system || ''), 'system(캐시) 엔 안 넣음');
});

test('🗣 켬: 🎯 보류 · 🛑 브레이크도 막지 않음 (참고 줄에 기대·브레이크) · 옛 관문으로 들어온 후보는 og 1 · 표시 그대로', async () => {
  mem.clear();
  // 비비만 기준을 넘는 점수판 (차트 3) · 🎯 관문이 비비를 보류
  const sc = [1, 2, 0.5, 0.2, 0.1], W6 = { weights: Wt(0.6) }; // 비비 2 × 0.6 = 1.2 ≥ 기준 1
  const evGate = board => ({ open: true, th: 0.1, mode: 'live', map: new Map(board.map(b => [b.market, b.market === 'KRW-BBB' ? { ev: -0.3, act: 'hold' } : { ev: 0.05 }])) });
  const old = await runResearch(fakeLLM({}, PICKS, sc), ctx({ evGate, ...W6 }), io());
  assert.equal(old.reason, 'weak', '예전: 보류로 관망');
  const llm = fakeLLM({}, PICKS, sc), o = io(), r = await runResearch(llm, ctx(OD({ evGate, ...W6 })), o);
  assert.ok([r, ...r.others].some(x => x.market === 'KRW-BBB'), '보류 후보도 토론');
  assert.ok(zenUsers(llm).some(u => /📊 참고: 점수 1\.2 \/ 기준 1 · 기대 -0\.3%/.test(u)), zenUsers(llm).join('\n---\n'));
  assert.equal(r.board.find(b => b.market === 'KRW-BBB').og, 0, '옛 관문이면 보류 → og 0');
  assert.ok(!o.said.some(([, t]) => /보류합니다/.test(t)));
  // 🛑 브레이크: 기준 1 → 2 · 참고 줄에 표시 · 그래도 토론
  mem.clear();
  const l2 = fakeLLM({}, PICKS, sc), r2 = await runResearch(l2, ctx(OD({ bar: { risk_on: { add: 1, why: '손해' } }, ...W6 })), io());
  assert.equal(r2.need, 2); assert.ok(judged(l2) >= 1);
  assert.ok(zenUsers(l2).every(u => /기준 2 · 기대|기준 2 · 🛑 브레이크 \+1/.test(u)), zenUsers(l2).join('\n'));
  // 기준 넘은 후보 → og 1 (옛 관문도 토론)
  mem.clear();
  const r3 = await runResearch(fakeLLM({}, PICKS, sc), ctx(OD(W6)), io());
  assert.equal(r3.board.find(b => b.market === 'KRW-BBB').og, 1);
  assert.equal(r3.board.find(b => b.market === 'KRW-AAA').og, 0);
});

// ── ♻ 20분 재사용 ─────────────────────────────────────────────────────────
test('♻ 20분 재사용: 20분 안 · ±1% 안 · 지난 결론이 통과 아님 → 토론 생략 (칸 안 씀) · 1% 넘게 움직임 · 통과 · 20분 지남 → 새로 토론', () => {
  const now = 1e12, memo = { A: { at: now - 10 * 60e3, price: 1000, verdict: '도현 관망', pass: false } };
  assert.ok(O.reuseOf(memo, 'A', 1009, now));
  assert.equal(O.reuseOf(memo, 'A', 1010.5, now), null, '1% 넘게 오름');
  assert.equal(O.reuseOf(memo, 'A', 989, now), null, '1% 넘게 내림');
  assert.equal(O.reuseOf(memo, 'A', 1000, now + 11 * 60e3), null, '20분 지남');
  assert.equal(O.reuseOf({ A: { ...memo.A, pass: true } }, 'A', 1000, now), null, '지난 결론이 통과면 새로');
  assert.equal(O.reuseOf(memo, 'B', 1000, now), null);
  assert.equal(O.reuseOf(null, 'A', 1000, now), null);
  const m2 = { old: { at: now - 30 * 60e3, price: 1, verdict: 'x', pass: false } };
  O.rememberDebate(m2, 'C', 500, '승우 관망', false, now);
  assert.deepEqual(m2, { C: { at: now, price: 500, verdict: '승우 관망', pass: false } }, '오래된 것 지움');
});

test('♻ 회의: 재사용 후보는 건너뛰고 다음 후보 (3개 칸 안 씀 · 앞 5개 밖은 안 봄) · 토론한 결론 기억 · 끄면 안 씀', async () => {
  mem.clear();
  const now = Date.now(), odMemo = { 'KRW-AAA': { at: now - 5 * 60e3, price: 1005, verdict: '도현 관망', pass: false }, 'KRW-BBB': { at: now - 5 * 60e3, price: 2000, verdict: '승우 관망', pass: false } };
  const llm = fakeLLM(), o = io(), r = await runResearch(llm, ctx(OD({ odMemo }), { odReuse: true }), o);
  assert.equal(judged(llm), 3, '재사용 2개는 칸을 안 씀 → 나머지 3개');
  assert.deepEqual([r, ...r.others].map(x => x.market), ['KRW-CCC', 'KRW-DDD', 'KRW-EEE']);
  assert.match(r.notes['KRW-AAA'], /♻ 20분 안 같은 코인 · 지난 결론 도현 관망 재사용 \(토론 생략\)/);
  assert.deepEqual(r.odSkip, ['KRW-AAA', 'KRW-BBB']);
  assert.ok(o.said.some(([, t]) => /♻/.test(t)));
  for (const m of ['KRW-CCC', 'KRW-DDD', 'KRW-EEE']) { assert.equal(odMemo[m].pass, false); assert.match(odMemo[m].verdict, /다인 관망/); assert.ok(odMemo[m].price > 0); }
  // 다 재사용 → 심사 0 · 관망
  mem.clear();
  const all = Object.fromEntries(PICKS.map(p => [p.market, { at: now - 60e3, price: p.ticker.price, verdict: '도현 관망', pass: false }]));
  const l2 = fakeLLM(), r2 = await runResearch(l2, ctx(OD({ odMemo: all }), { odReuse: true }), io());
  assert.equal(judged(l2), 0); assert.equal(r2.decision, 'HOLD'); assert.equal(r2.odSkip.length, 5);
  // 통과(매수) 결론은 기억해도 새로 토론
  mem.clear();
  const pm = { 'KRW-AAA': { at: now - 60e3, price: 1000, verdict: '승우 매수', pass: true } };
  const l3 = fakeLLM(), r3 = await runResearch(l3, ctx(OD({ odMemo: pm }), { odReuse: true }), io());
  assert.equal(r3.market, 'KRW-AAA'); assert.ok(!r3.odSkip);
  // 통과한 결론은 pass 로 기억
  mem.clear();
  const m4 = {}, r4 = await runResearch(fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }), ctx(OD({ odMemo: m4 })), io());
  assert.equal(r4.decision, 'BUY'); assert.equal(m4['KRW-AAA'].pass, true); assert.match(m4['KRW-AAA'].verdict, /승우 매수/);
  // ♻ v228.21 ⚙ odReuse 기본 끔 → 기억이 있어도 다시 토론
  mem.clear();
  const l6 = fakeLLM(), r6 = await runResearch(l6, ctx(OD({ odMemo: { ...odMemo } })), io());
  assert.ok(!r6.odSkip); assert.equal(r6.notes?.['KRW-AAA'] && /♻/.test(r6.notes['KRW-AAA']), false);
  // 끄면 기억을 안 봄
  mem.clear();
  const l5 = fakeLLM(), r5 = await runResearch(l5, ctx({ openDebate: false, odMemo: { ...odMemo } }), io());
  assert.equal(r5.reason, 'weak'); assert.ok(!r5.odSkip);
});

// ── 🗣 토론자 적중 ─────────────────────────────────────────────────────────
test('🗣 토론자 적중: 각자 8개 이상일 때만 · 하나도 없으면 줄 없음 · 도현 user 에만 · 회의마다 한 번 · 10분 기억', async () => {
  const dc = (w, ok, n) => Array.from({ length: n }, (_, i) => ({ w, k: 'buyPct', ok: i < ok ? 1 : 0 }));
  const list = [{ src: 'ZEN', dc: [...dc('B', 6, 8), ...dc('R', 2, 7)] }, { src: 'TEAM' }, { src: 'ZEN' }];
  const a = O.debateAcc(list);
  assert.deepEqual(a, { B: { ok: 6, n: 8 }, R: { ok: 2, n: 7 } });
  assert.equal(O.accLine(a), '🗣 최근 숫자 토론 적중: 강혁 75% (8)');
  assert.equal(O.accLine({ B: { ok: 1, n: 7 }, R: { ok: 1, n: 7 } }), '');
  assert.equal(O.accLine(O.debateAcc([{ src: 'ZEN', dc: [...dc('B', 4, 8), ...dc('R', 8, 10)] }])), '🗣 최근 숫자 토론 적중: 강혁 50% (8) · 동헌 80% (10)');
  // 10분 기억: 예측 기록은 한 번만 읽음
  O.accReset();
  let reads = 0; const get = () => { reads++; return list; };
  const t = 1e12;
  assert.equal(O.accCached(t, get), '🗣 최근 숫자 토론 적중: 강혁 75% (8)');
  O.accCached(t + 5 * 60e3, get); assert.equal(reads, 1);
  O.accCached(t + 11 * 60e3, get); assert.equal(reads, 2);
  O.accReset();
  // 회의: 도현에게만 · 3번 심사해도 한 번만 부름
  mem.clear();
  let n = 0; const line = '🗣 최근 숫자 토론 적중: 강혁 75% (8)';
  const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ decision: 'HOLD', confidence: 30, summary: 'x' }] });
  await runResearch(llm, ctx(OD({ debAcc: () => { n++; return line; } })), io());
  assert.equal(n, 1);
  assert.ok(zenUsers(llm).length >= 2 && zenUsers(llm).every(u => u.includes(line)));
  assert.ok(llm.reqs.filter(q => q.who !== 'ZEN').every(q => ![q.system, q.shared, q.user].filter(Boolean).join('\n').includes(line)));
  // 끄면 안 부름
  mem.clear(); n = 0;
  await runResearch(fakeLLM(), ctx({ openDebate: false, debAcc: () => { n++; return line; } }), io());
  assert.equal(n, 0);
});

// ── 🚪 옛 관문 그림자 ─────────────────────────────────────────────────────
test('🚪 그림자 비교: og 1 vs 0 · 평균 · 이긴 비율 · 하루 묶음 t · 자료 부족 / 확실할 때만 판단 · 실제로 산 것', () => {
  const day = d => Date.parse(`2026-12-${String(d).padStart(2, '0')}T03:00:00Z`);
  const rows = [];
  for (let d = 1; d <= 8; d++) for (let i = 0; i < 3; i++) {
    const t = new Date(day(d) + i * 2 * 3600e3).toISOString();
    rows.push({ src: 'TEAM', at: t, market: `KRW-A${i}`, od: 1, dj: 1, og: 0, xr: 0.6 + 0.1 * ((d + i) % 3) });
    rows.push({ src: 'TEAM', at: t, market: `KRW-B${i}`, od: 1, dj: 1, og: 1, xr: -0.2 + 0.05 * ((d * i) % 4) });
  }
  rows.push({ src: 'TEAM', at: new Date(day(9)).toISOString(), market: 'KRW-X', od: 1, dj: 1, og: 0, xr: null }); // 채점 대기
  rows.push({ src: 'TEAM', at: new Date(day(9)).toISOString(), market: 'KRW-Y', od: 1, og: 0, xr: 3 }); // 심사 안 함 → 안 셈
  rows.push({ src: 'TEAM', at: new Date(day(9)).toISOString(), market: 'KRW-Z', dj: 1, og: 0, xr: 3 }); // 예전 회의 → 안 셈
  const s = O.ogStats(rows);
  assert.equal(s.g0.n, 24); assert.equal(s.g1.n, 24); assert.equal(s.pend, 1);
  assert.ok(s.g0.mean > s.g1.mean); assert.equal(s.g0.win, 100);
  assert.equal(s.days, 8); assert.ok(s.t > 0 && s.sure);
  assert.equal(s.verdict, '새 방식이 낫다');
  const flip = O.ogStats(rows.map(r => (r.og === 0 || r.og === 1 ? { ...r, og: 1 - r.og } : r)));
  assert.equal(flip.verdict, '옛 관문이 낫다');
  assert.equal(O.ogStats(rows.slice(0, 12)).verdict, '아직 자료 부족');
  assert.equal(O.ogStats([]).verdict, '아직 자료 부족');
  const b = O.ogBuys([{ od: 1, og: 0, pct: 1 }, { od: 1, og: 0, pct: -0.5 }, { od: 1, og: 1, pct: 0.3 }, { pct: 9 }]);
  assert.deepEqual(b, { g1: { n: 1, mean: 0.3, win: 100 }, g0: { n: 2, mean: 0.25, win: 50 } });
  const h = O.ogCard(rows, [{ od: 1, og: 0, pct: 1 }], {});
  assert.match(h, /옛 관문도 토론했을 후보/); assert.match(h, /옛 관문이 막았을 후보/); assert.match(h, /새 방식이 낫다/); assert.match(h, /실제로 산 것/);
  assert.match(O.ogCard([], [], { openDebate: false }), /⚙ 토론 항상 열기 꺼짐/);
});

// ── 엔진: 기록 · 크기 ×1 · 회의 중에 끄면 안 삼 ────────────────────────────
async function engine(px = 1000) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : k === 'log' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, driftWait: false, waitEntry: false, confirmEntry: false, chaseWait: false, autopsy: false, splitBuy: false, strongExit: false, exitPick: false, dangerSize: false, agreeSize: false, bigLane: 'off' });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 400, end: 1260, kst: { date: e.st.day.date, min: 900 } });
  e.api = { ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: px, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })), candles: async () => [], orderbook: async () => [], warnings: async () => [] };
  return { e, said };
}
const res = (o = {}) => ({
  market: 'KRW-AAA', name: '에이', regime: 'risk_on', decision: 'BUY', need: 2,
  pick: { market: 'KRW-AAA', name: '에이', seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7, weather: { tier: 'clear', mult: 1, word: '맑음', pctile: 20, hours: 70 } }, sf: { m5: { atrPct: 0.4 } }, f: { atrPct: 1 } },
  plan: { stop_price: 993, target_price: 1012 }, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: 90 },
  zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {}, ...o,
});

test('💰 크기 ×1: 옛 관문 밖 후보(od · og 0)는 보통 매수와 같은 금액 (🎲 ×0.5 와 다름) · 보유·거래 기록에 od·og · 회의 중에 ⚙ 끄면 안 삼', async () => {
  mem.clear();
  const a = await engine(); assert.equal(await a.e.propose(res()), 'buy'); const base = a.e.st.positions[0];
  mem.clear();
  const b = await engine(); assert.equal(await b.e.propose(res({ od: 1, og: 0 })), 'buy'); const p = b.e.st.positions[0];
  assert.equal(p.cost, base.cost, '×1 (보통 매수와 같음)');
  assert.equal(p.od, 1); assert.equal(p.og, 0);
  mem.clear();
  const c = await engine(); assert.equal(await c.e.propose(res({ lr: 1 })), 'buy');
  assert.ok(c.e.st.positions[0].cost < base.cost * 0.6, '🎲 lr 은 예전처럼 ×0.5');
  mem.clear();
  const d = await engine(); d.e.cfg.openDebate = false;
  assert.equal(await d.e.propose(res({ od: 1, og: 0 })), 'block');
  assert.ok(d.said.some(t => /🗣 토론 항상 열기가 회의 중에 꺼짐/.test(t)));
  mem.clear();
  const f = await engine(); f.e.cfg.openDebate = false;
  assert.equal(await f.e.propose(res({ od: 1, og: 1 })), 'buy', '옛 관문도 들였을 후보는 그대로');
  // 소스: 거래 기록 · 점수판 기록 · 조합 ×1.5 안 씀 · 회의 도구
  const eng = read('app/js/engine.js');
  assert.match(eng, /\.\.\.\(pos\.od \? \{ od: 1, og: pos\.og \? 1 : 0 \} : \{\}\)/);
  assert.match(eng, /\.\.\.\(b\.od \? \{ od: 1, og: b\.og \? 1 : 0, \.\.\.\(b\.dj \? \{ dj: 1 \} : \{\}\) \} : \{\}\)/);
  assert.match(read('app/js/v175.js'), /risk: !!risk \|\| !!\(res\?\.od && res\.og === 0\)/);
  assert.match(eng, /openDebate: this\.cfg\.openDebate !== false, odMemo: \(this\.odMemo \|\|= \{\}\), \.\.\.\(this\.via === 'remeet' \? \{ odNoReuse: true \} : \{\}\), debAcc: \(\) => accCached\(\)/);
  assert.match(read('app/js/rescue.js'), /res\?\.odSkip/);
});

test('🧩 화면·설정·버전: ⚙ openDebate (👥 묶음) · 🚪 카드 · 서비스 워커 pt-v198 + opendebate.js · README', () => {
  assert.deepEqual(U.FIELDS.openDebate.slice(0, 2), ['crew', '🗣 토론 항상 열기']);
  assert.equal(U.formDefault('openDebate'), 'true');
  const idx = read('app/index.html');
  assert.match(idx, /<select name="openDebate"><option value="true">/);
  assert.match(idx, /<h2>🚪 옛 점수 관문 그림자 비교<\/h2>.*<div id="ogcard"><\/div>/);
  const main = read('app/js/main.js');
  assert.match(main, /c\.openDebate = f\.elements\.openDebate\.value !== 'false'/);
  assert.match(main, /ogCard\(J\.preds\(\), J\.trades\(\), engine\.cfg\)/);
  const sw = read('app/sw.js'); assert.match(sw, /^const V = 'pt-v228.293';$/m); assert.ok(sw.includes("'js/opendebate.js'"));
  const md = read('app/README.md'); assert.match(md, /## 🗣 v188 토론 항상 열기/); assert.match(md, /서비스 워커 `pt-v198`/);
});

// ── 🔧 v188 검사 반영 ─────────────────────────────────────────────────────
const TZEN = { ...ZEN('HOLD'), risk_codes: ['chasing_top'], risk_evidence: '꼭대기' };
test('🔧 옛 관문 밖 ⭐ 후보(🎯 보류): ⭐ 지름길 없음 (빠른 길·선발대·⭐ 완화) · 대기 작전 안 세움 (성안 AI 0) · 옛 관문 후보는 그대로', async () => {
  const sc = [1, 2, 0.5, 0.2, 0.1], W6 = { weights: Wt(1.5), strongOn: true }; // 비비 2 × 1.5 = 3 ≥ 기준 1 + 1.5
  const evGate = board => ({ open: true, th: 0.1, mode: 'live', map: new Map(board.map(b => [b.market, b.market === 'KRW-BBB' ? { ev: -0.3, act: 'hold' } : { ev: 0.05 }])) });
  let scouts = 0;
  for (const style of ['swing', 'scalp']) {
    mem.clear();
    const llm = fakeLLM({ ZEN: [TZEN, ZEN('AVOID'), ZEN('AVOID')], BLITZ: [{ wait_price: 1990, stop_price: 1950, target_price: 2100, rationale: '', summary: '대기' }] }, PICKS, sc);
    const r = await runResearch(llm, ctx(OD({ evGate, ...W6, scout: async () => { scouts++; } }), { strongFast: true, style }), io());
    const bb = [r, ...r.others].find(x => x.market === 'KRW-BBB');
    assert.ok(bb, style); assert.equal(bb.og, 0); assert.equal(bb.strong, false, '⭐ 아님');
    assert.ok(!bb.zen?.skipped, '⭐ 빠른 길 없음 → 토론·도현');
    assert.ok(llm.calls.includes('BULL'));
    assert.equal(bb.wait, null, '대기 작전 없음');
    assert.ok(!llm.calls.includes('BLITZ'), '성안 대기 작전 AI 안 부름');
    assert.ok(!r.waits.length);
  }
  assert.equal(scouts, 0, '🚩 선발대 안 보냄');
  // 옛 관문으로 들어온 ⭐ 후보는 예전처럼 ⭐ (빠른 길)
  mem.clear();
  const l2 = fakeLLM({}, PICKS, sc), r2 = await runResearch(l2, ctx(OD(W6), { strongFast: true }), io());
  const b2 = [r2, ...r2.others].find(x => x.market === 'KRW-BBB');
  assert.equal(b2.og, 1); assert.equal(b2.strong, true); assert.ok(b2.zen.skipped);
});

test('🔧 옛 관문 후보의 대기 작전엔 od/og (작전 매수도 관문 다시 봄 · 그림자 카드) · 🔁 재회의는 ♻ 안 씀', async () => {
  const sc = [1, 2, 0.5, 0.2, 0.1], W6 = { weights: Wt(0.6) };
  mem.clear();
  const llm = fakeLLM({ ZEN: [TZEN], BLITZ: [{ wait_price: 1990, stop_price: 1950, target_price: 2100, rationale: '', summary: '대기' }] }, PICKS, sc);
  const r = await runResearch(llm, ctx(OD(W6)), io());
  const w = r.waits.find(x => x.market === 'KRW-BBB');
  assert.ok(w, JSON.stringify(r.waits)); assert.equal(w.od, 1); assert.equal(w.og, 1);
  // 재회의: 방금 토론한 코인 기억이 있어도 새로 토론
  mem.clear();
  const odMemo = { 'KRW-AAA': { at: Date.now() - 60e3, price: 1000, verdict: '승우 관망', pass: false } };
  const l3 = fakeLLM(), r3 = await runResearch(l3, ctx(OD({ odMemo, odNoReuse: true })), io());
  assert.ok(!r3.odSkip); assert.ok([r3, ...r3.others].some(x => x.market === 'KRW-AAA'));
});

test('🔧 엔진: 🐘 길은 옛 관문 밖 후보에 시험 크기 안 붙임 · 재회의는 심사한 1등만 · 옛 관문 밖은 재회의 없음 · 작전 매수 res 에 od/og · 결재 카드면 나눠 사기 안 함 · 나눠 사기 중엔 ➕ 안 삼', async () => {
  const { bigOwns } = await import('../../app/js/biglane.js');
  const fo = [{ market: 'KRW-AAA', big: { sl: 2, tp: 3 } }];
  assert.ok(bigOwns({ market: 'KRW-AAA' }, fo, 'big'));
  assert.ok(bigOwns({ market: 'KRW-AAA', od: 1, og: 1 }, fo, 'big'));
  assert.equal(bigOwns({ market: 'KRW-AAA', od: 1, og: 0 }, fo, 'big'), null);
  // 재회의 예약
  mem.clear();
  const { e } = await engine();
  e.starOn = () => true; e.inspHeld = () => false;
  const board = [{ market: 'KRW-AAA', name: '에이', total: 5, od: 1, og: 1 }, { market: 'KRW-BBB', name: '비비', total: 1, od: 1, og: 1 }];
  const hold = (m, o = {}) => ({ market: m, name: m, decision: 'HOLD', reason: 'zen', need: 1, zen: { verdict: 'HOLD' }, board, od: 1, og: 1, ...o });
  e.st.reMeet = null; e.st.reMeetDone = {};
  e.planReMeet(hold('KRW-BBB'), 'zen'); assert.equal(e.st.reMeet, null, '1등을 심사 안 했으면 예약 안 함');
  e.planReMeet({ ...hold('KRW-BBB'), odSkip: ['KRW-AAA'] }, 'zen'); assert.equal(e.st.reMeet, null, '♻ 로 건너뛴 1등');
  e.planReMeet(hold('KRW-AAA', { og: 0 }), 'zen'); assert.equal(e.st.reMeet, null, '옛 관문 밖');
  e.planReMeet(hold('KRW-AAA'), 'zen'); assert.equal(e.st.reMeet?.market, 'KRW-AAA', '심사한 1등은 예약');
  // 소스: 작전 매수 res · 나눠 사기 · ➕ 겹침
  const eng = read('app/js/engine.js');
  assert.equal((eng.match(/\.\.\.\(w\.od \? \{ od: 1, og: w\.og \? 1 : 0 \} : \{\}\)/g) || []).length, 2);
  assert.match(eng, /!scoutPos && \(this\.autoOn \|\| this\.scalpAuto\) && this\.cfg\.mode !== 'hand' \? this\.dcaPlanBuy/);
  assert.match(eng, /scoutPos\.adding \|\| this\.dcaBusy\?\.has\(scoutPos\.id\)/);
  const dca = read('app/js/bigdca.js');
  assert.match(dca, /pos\.adding \|\| this\.st\?\.pending\?\.market === pos\.market \|\| !d/);
  assert.match(dca, /\(this\.liveOf\?\.\(pos\) \|\| pos\)\.cost/);
});
