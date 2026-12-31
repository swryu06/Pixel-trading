// 🔍 v223 왜 안 샀나 한 줄 · 📏 합의 몫 눈금 점검 (그림만 · 매매 안 바뀜)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const { runResearch } = await import('../../app/js/agents.js');
const K = await import('../../app/js/cncard.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null });
const PICKS = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000), pick('KRW-CCC', '씨씨', 3000)];
function fakeLLM(script, picks) {
  const calls = [];
  return { calls, async ask(q) {
    const { who } = q; calls.push(who);
    const items = picks.map((p, i) => ({ market: p.market, score: [2, 1, 0.5][i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
    let j;
    if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
    else if (who === 'BULL' || who === 'BEAR') return { text: `${who} 의견`, json: null };
    else j = script[who].shift();
    return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
  } };
}
const ZEN = v => ({ verdict: v, conviction: 60, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: [] });
const PLAN = { stop_price: 980, target_price: 1030, size_pct: 50, rationale: '', summary: '계획' };
const BUY = { decision: 'BUY', confidence: 80, summary: '산다' };
const Wt = w => ({ ...Object.fromEntries(['DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'].map(a => [a, { n: 20, w: 0 }])), TARO: { n: 20, w } });
const CNS = { 'KRW-AAA': { k: 3, n: 6, ev: 0.1, d: 0.5, g: [0.1, -0.2, 0.3, 0, -0.1, 0.1], dirs: [1, -1, 1, 0, -1, 1], raw: false },
  'KRW-BBB': { k: 5, n: 6, ev: 0.3, d: 0.2, g: [0.1, 0.1, 0.2, 0.1, 0, 0.1], dirs: [1, 1, 1, 1, 0, 1], raw: true },
  'KRW-CCC': { k: 3, n: 6, ev: 0.2, d: 0.5, g: [0, 0, 0, 0, 0, 0], dirs: [1, 1, 1, -1, -1, -1], raw: false } };
const ctx = (w, extra = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, wFloor: 'off', devil: 'off', scoreCenter: 'off' /* ⚖🗣 v228.x 끔 = 예전 합계·예전 결재 · ⚖ v228.x 영점 끔 */, barLow: 'off', wgtKeep: 'off', stfPlan: 'off', codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 2 }, snap: { picks: PICKS.map(p => ({ ...p })), market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-21', weights: Wt(w), agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, consensus: board => new Map(board.filter(b => CNS[b.market]).map(b => [b.market, { ...CNS[b.market] }])), ...extra,
});
const io = (all = true) => { const cons = [], alls = []; return { cons, alls, busy() {}, say() {}, note() {}, recall: () => [], consensus: c => cons.push(c), ...(all ? { consensusAll: d => alls.push(d) } : {}) }; };
const Y = await import('../../app/js/whynot.js');
const G = await import('../../app/js/cngauge.js');
const C = await import('../../app/js/consensus.js');

test('🔍 whyRes: 단계·이유 (다인 · 도현 · 리스크팀 · 승우 확신 · 한도 · 통과 · 모름)', () => {
  assert.deepEqual(Y.whyRes({ reason: 'ace', ace: { decision: 'BUY', confidence: 80 } }, { ok: true }), { st: 5, w: '회의 통과 ✅ · 주문 단계로' });
  const i = Y.whyRes({ reason: 'insp', ip: { P: 1, C: 3 }, ipre: 1 }, { claim: '매도벽 (지금 2)' });
  assert.equal(i.st, 2); assert.match(i.w, /다인 감사: 안 사기 \(사기 1 vs 안 사기 3\) · 토론 전에 거름 · 매도벽/);
  assert.match(Y.whyRes({ reason: 'insp', ip: { P: 2, C: 1 }, insp: { act: 'W' }, ipre: 1 }).w, /다인 감사: 🪝 대기 \(사기 2/, '다인 대기는 안 사기로 안 씀');
  assert.match(Y.whyRes({ reason: 'insp', cf: 1, ip: {} }).w, /표본 감사/);
  const z = Y.whyRes({ reason: 'zen', zen: { verdict: 'AVOID', conviction: 40, risk_codes: ['chasing_top'] } }, { rk: cs => cs.map(c => (c === 'chasing_top' ? '고점 추격' : c)).join('·') });
  assert.deepEqual(z, { st: 1, w: '다인 피함 (확신 40) · 고점 추격' });
  assert.deepEqual(Y.whyRes({ reason: 'ace', ace: { decision: 'BUY', confidence: 48 } }, { need: 60 }), { st: 4, w: '승우 사자 · 확신 48 < 기준 60' });
  assert.deepEqual(Y.whyRes({ reason: 'ace', ace: { decision: 'BUY', confidence: 48 } }, { need: 60, band: 5 }), { st: 4, w: '승우 사자 · 확신 48 < 맛보기 기준 55 (매수 60)' });
  assert.match(Y.whyRes({ reason: 'ace', ace: { decision: 'HOLD', confidence: 30 }, wait: { entry: 1 } }).w, /승우 관망 \(확신 30\) · ⏳ 대기 작전 냄/);
  const rt = Y.whyRes({ reason: 'ace', ace: { decision: 'HOLD', confidence: 30 }, guard: { team: { AGGR: { approve: true }, NEUT: { approve: false }, CONS: { approve: false } } } });
  assert.equal(rt.st, 4, '리스크팀은 조언 · 관망은 승우'); assert.match(rt.w, /^승우 관망 · 리스크팀 2명 반대 \(확신 30\)/);
  assert.deepEqual(Y.whyRes({ reason: 'ace', ace: { decision: 'HOLD', confidence: 30 } }), { st: 4, w: '승우 관망 (확신 30)' });
  assert.equal(Y.whyRes({ reason: 'zocap' }).st, 4);
  assert.deepEqual(Y.whyRes({ reason: '???' }), { st: -1, w: '이유 기록 없음' });
  assert.deepEqual(Y.whyRes(null), { st: -1, w: '이유 기록 없음' });
});
test('🔍 whyNote: ♻ 재사용은 지난 결론 단계 · 심사 안 함은 분석 단계 · 빈 값은 모름', () => {
  assert.deepEqual(Y.whyNote('♻ 20분 안 같은 코인 · 지난 결론 승우 관망 재사용 (토론 생략)'), { st: 4, w: '♻ 20분 안 같은 코인 · 지난 결론 승우 관망 재사용' });
  assert.equal(Y.whyNote('♻ 20분 안 같은 코인 · 지난 결론 🔍 다인 안 사기 재사용 (토론 생략)').st, 2);
  assert.deepEqual(Y.whyNote('기준(2점) 미달 · 토론 안 함'), { st: 0, w: '기준(2점) 미달 · 토론 안 함' });
  assert.equal(Y.whyNote('심사 안 함: 앞 순위가 통과').w, '심사 안 함 · 앞 순위가 통과');
  assert.equal(Y.whyNote('').st, -1);
  assert.ok(Y.whyNote('가'.repeat(400)).w.length <= 160);
});
test('🔍 한 줄 글 · 단계 줄 · 합의 풀이 · 회의 뒤 엔진 결과(산 것 ✅ · 관문)', () => {
  const row = { nm: '니어', k: 5, n: 7, ev: -0.32, g: [-0.03, 0.07, 0.04, 0, 0, 0, 0], o: 'H', deb: 1, st: 2, w: '🔍 다인 감사: 안 사기' };
  assert.equal(Y.cnMath(row), '몫 합 +0.08 + 바탕 −0.40 = −0.32');
  assert.equal(Y.cnMath({ ...row, raw: 1, ev: -0.1 }), '몫 합 +0.08 − 비용 0.18 = −0.10');
  assert.equal(Y.cnMath({ ev: 0.1, g: [] }), '');
  assert.match(Y.cnMath({ ev: C.CS.lo, g: [-0.5, -0.5] }), /한도에서 자름/);
  assert.equal(Y.whyText(row), '🔍 다인에서 멈춤 · 🔍 다인 감사: 안 사기');
  assert.equal(Y.whyPipe(row), '분석 ✓ → 토론 ✓ → 다인 ✗ → 리스크 · → 승우 · → 주문 ·');
  assert.equal(Y.whyText({ ...row, st: 0, w: '기준 미달' }), '🔍 분석에서 멈춤 · 기준 미달 · 합의 몫 합 +0.08 + 바탕 −0.40 = −0.32');
  assert.equal(Y.whyText({ ev: 1 }), '🔍 이유 기록 없음'); assert.equal(Y.whyPipe({ ev: 1 }), '');
  const b = { ...row, o: 'B', st: 5, w: '회의 통과 ✅ · 주문 단계로' };
  assert.equal(Y.whyText(b), '🔍 회의 통과 ✅ · 주문 단계로');
  const B = { ...b, m: 'KRW-N' }, R = { ...row, m: 'KRW-N' };
  assert.equal(Y.whyText(B, { at: 10, m: 'KRW-N', r: 'buy' }, 5), '🔍 산 것 ✅');
  assert.match(Y.whyPipe(B, { at: 10, m: 'KRW-N', r: 'buy' }, 5), /주문 ✅$/);
  assert.equal(Y.whyText(B, { at: 10, m: 'KRW-N', r: 'probe' }, 5), '🔍 🧪 맛보기로 산 것 ✅');
  assert.equal(Y.whyText(B, { at: 10, m: 'KRW-N', r: 'chasewait', ko: '🪝 추격 매수 대기' }, 5), '🔍 관문: 🪝 추격 매수 대기');
  assert.equal(Y.whyText(B, { at: 10, m: 'KRW-N', r: 'autdip' }, 5), '🔍 관문: 이유 기록 없음 (autdip)', '이름 없는 코드');
  assert.equal(Y.whyText(B, { at: 1, m: 'KRW-N', r: 'buy' }, 5), '🔍 회의 통과 ✅ · 주문 단계로', '앞 회의 결과는 안 붙임');
  assert.equal(Y.whyText(B, { at: 10, r: 'buy' }, 5), '🔍 회의 통과 ✅ · 주문 단계로', '코인 없는 결과는 안 붙임');
  assert.equal(Y.whyText(R, { at: 10, m: 'KRW-N', r: 'insp' }, 5), '🔍 다인에서 멈춤 · 🔍 다인 감사: 안 사기', '통과 안 한 후보엔 관문 안 붙임');
  // 다른 코인 결과는 안 붙임 · ↪ 1등이 막혀 대신 샀으면 1등은 관문 · ⭐ 추가 매수는 그 결과 · 여러 통과 후보는 각자
  const o2 = { at: 10, m: 'KRW-X', r: 'buy', m0: 'KRW-N', r0: 'fee', ko0: '💸 수수료 못 넘음', x: [{ m: 'KRW-Y', r: 'block', ko: '한도·시간' }] };
  assert.equal(Y.whyText(B, o2, 5), '🔍 관문: 💸 수수료 못 넘음');
  assert.equal(Y.whyText({ ...B, m: 'KRW-X' }, o2, 5), '🔍 산 것 ✅');
  assert.equal(Y.whyText({ ...B, m: 'KRW-Y' }, o2, 5), '🔍 관문: 한도·시간');
  assert.equal(Y.whyText({ ...B, m: 'KRW-Z' }, o2, 5), '🔍 회의 통과 · 주문 결과 기록 없음');
  assert.match(Y.whyPipe({ ...B, m: 'KRW-Z' }, o2, 5), /주문 …$/);
  // ⏱ 타이밍 맛보기: 관망 줄도 산 것 ✅ · 못 샀으면 이유 뒤에 붙임
  const H = { ...row, m: 'KRW-T', st: 4, w: '승우 관망 (확신 40)' };
  assert.equal(Y.whyText(H, { at: 10, m: 'KRW-T', r: 'timing', t: 1 }, 5), '🔍 ⏱ 타이밍 맛보기로 산 것 ✅');
  assert.equal(Y.whyText(H, { at: 10, m: 'KRW-T', r: 'entryoff', t: 1 }, 5), '🔍 승우에서 멈춤 · 승우 관망 (확신 40) · ⏱ 맛보기 못 함: entryoff');
});
test('🔍 회의 배선: 관망 회의는 토론 안 한 이유 · 매수 회의는 통과 후보 성안 · 나머지는 심사 안 함 이유', async () => {
  mem.clear();
  const o = io(), r = await runResearch(fakeLLM({}, PICKS), ctx(0.45), o);
  assert.equal(r.reason, 'weak');
  const d = o.alls.at(-1); assert.equal(d.wv, 1);
  for (const x of d.rows) { assert.equal(x.st, 0); assert.match(x.w, /기준|토론|바닥|심사/); }
  assert.ok(!o.alls[0].wv, '회의 처음 줄엔 이유 없음');
  mem.clear();
  const o2 = io();
  const r2 = await runResearch(fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS), ctx(1.5), o2);
  assert.equal(r2.decision, 'BUY');
  const d2 = o2.alls.at(-1); assert.equal(d2.main, 'KRW-AAA');
  const a = d2.rows.find(x => x.m === 'KRW-AAA'); assert.equal(a.o, 'B'); assert.equal(a.st, 5);
  for (const x of d2.rows.filter(x => x.m !== 'KRW-AAA')) assert.ok(x.w && x.st >= -1, x.m);
  mem.clear();
  const o3 = io();
  const r3 = await runResearch(fakeLLM({ ZEN: [ZEN('BUY'), ZEN('HOLD')], BLITZ: [PLAN, PLAN], ACE: [{ decision: 'HOLD', confidence: 30, summary: '안 삼', risk_codes: ['thin_book'] }, { decision: 'HOLD', confidence: 20, summary: '안 삼' }] }, PICKS), ctx(1.5), o3);
  assert.ok(r3);
  const a3 = o3.alls.at(-1).rows.find(x => x.m === 'KRW-AAA'); assert.equal(a3.deb, 1);
  assert.equal(a3.st, 4); assert.match(a3.w, /^승우 관망 \(확신 30\) · /);
  const b3 = o3.alls.at(-1).rows.find(x => x.m === 'KRW-BBB'); assert.equal(b3.st, 4); assert.match(b3.w, /승우 사자 · 확신 20 < 맛보기 기준 55 \(매수 65\)/, '위험 이유 없는 관망은 규칙상 낮은 확신 매수 → 기준 미달');
});
test('🔍 카드: 줄마다 한 줄 (말줄임) · 펼치면 단계 줄 · 합의 풀이 · 마지막 회의 · 저장값 깨져도 안전', () => {
  const d = { at: 5, wv: 1, main: 'KRW-A', rows: [
    { m: 'KRW-A', nm: '니어', k: 5, n: 7, ev: -0.32, g: [-0.03, 0.07, 0.04, 0, 0, 0, 0], dirs: [1, 1, 1, 1, 1, 0, 0], deb: 1, o: 'H', st: 2, w: '🔍 다인 감사: 안 사기 (사기 1 vs 안 사기 3)' },
    { m: 'KRW-B', nm: '비비', k: 2, n: 7, ev: 0.1, g: [], dirs: [] } ], none: [], out: { at: 9, r: 'insp', ko: '🔍 감사로 안 삼' } };
  const h = K.cnCardHtml(d, { now: 60e3 });
  assert.equal((h.match(/class="cn-why/g) || []).length, 2);
  assert.match(h, /🔍 다인에서 멈춤 · 🔍 다인 감사: 안 사기/); assert.match(h, /🔍 이유 기록 없음/);
  assert.match(h, /🔍 마지막 회의: 🔍 감사로 안 삼 · 니어: 🔍 다인 감사/);
  assert.ok(!h.includes('cn-wx'));
  const h2 = K.cnCardHtml(d, { now: 60e3, open: new Set(['KRW-A']) });
  assert.match(h2, /분석 ✓ → 토론 ✓ → 다인 ✗/); assert.match(h2, /합의 몫 합 \+0\.08 \+ 바탕 −0\.40 = −0\.32/);
  assert.ok(!K.cnCardHtml({ ...d, wv: 0 }, { now: 60e3 }).includes('cn-why'), '옛 기록·회의 중엔 줄 없음');
  const bad = K.cnClean({ at: 1, wv: 1, main: '<x>', out: { at: 2, r: '<img>', ko: '<script>' }, rows: [{ m: 'KRW-Z', ev: 0.1, st: '<9>', w: '<b>w</b>' }, { m: 'KRW-Y', ev: 0.1, st: 9, w: 'x' }, { m: 'KRW-X', ev: 0.1, st: 3, w: '<i>w</i>' }] });
  assert.ok(!('st' in bad.rows.find(r => r.m === 'KRW-Z'))); assert.ok(!('st' in bad.rows.find(r => r.m === 'KRW-Y')));
  const hb = K.cnCardHtml(bad, { now: 3, open: new Set(['KRW-X']) });
  for (const x of ['<img', '<script', '<i>w', '<b>w']) assert.ok(!hb.includes(x), x);
  assert.match(hb, /리스크에서 멈춤/);
});
test('🔍 화면 연결: 회의 뒤 엔진 결과는 이번 회의에만 한 번 · 다시 켜도 남음', () => {
  mem.clear();
  const el = { innerHTML: '', addEventListener() {} };
  const c = K.setupCnCard({ $: () => el, S, now: () => 100 });
  c.out({ at: 50, r: 'buy', ko: '매수' }); assert.ok(!c.get(), '회의 없으면 무시');
  c.set({ at: 10, wv: 1, main: 'KRW-A', rows: [{ m: 'KRW-A', nm: '에이', k: 5, n: 7, ev: 0.2, deb: 1, o: 'B', st: 5, w: '회의 통과 ✅ · 주문 단계로' }], none: [] });
  c.out({ at: 20, m: 'KRW-A', r: 'buy', ko: '매수 제안·매수' });
  assert.match(el.innerHTML, /🔍 산 것 ✅/); assert.match(el.innerHTML, /마지막 회의: 매수 제안·매수/);
  c.out({ at: 30, r: 'same', ko: '같음' }); assert.equal(c.get().out.r, 'buy', '다음 바퀴(회의 없음) 결과는 안 덮음');
  const el2 = { innerHTML: '', addEventListener() {} };
  K.setupCnCard({ $: () => el2, S, now: () => 100 }); assert.match(el2.innerHTML, /🔍 산 것 ✅/);
});
test('🔍 배선: 엔진 meetEnd · main · agents notes · 서비스 워커', () => {
  assert.match(read('app/js/engine.js'), /this\.ui\.meetEnd\?\.\(mo \|\| J\.lastOutcome\(\)\)/);
  const m = read('app/js/main.js');
  assert.match(m, /meetEnd: o => \{ try \{ .*cncard\?\.out\(/); assert.match(m, /cnGaugeCard\(J\.preds\(\)/);
  const a = read('app/js/agents.js'); assert.match(a, /cnAll\(null, \{ notes: base\.notes \}\)/); assert.match(a, /\{ notes, main: main\?\.market \|\| null \}/);
  const sw = read('app/js/../sw.js'); assert.match(sw, /'js\/whynot\.js'/); assert.match(sw, /'js\/cngauge\.js'/);
  const h = read('app/index.html'); assert.ok(h.indexOf('id="diagcard"') < h.indexOf('id="cngcard"'));
});

// ── 📏 합의 몫 눈금 점검 ──
const DAY = 864e5, NOW = Date.parse('2026-12-24T03:00:00Z');
const model = () => ({ v: 1, n: 200, m0: -0.4, e: C.CS_STAFF.map(() => [-0.5, -0.4, -0.3]), w: C.CS_STAFF.map(() => 1), nb: C.CS_STAFF.map(() => [20, 140, 20]) });
const team = (t, i, parts, cn) => ({ src: 'TEAM', at: new Date(t).toISOString(), market: `KRW-${i}`, total: 1, parts, knn: 0.5, cn });
test('📏 셈: 회의 수 · 1등 몫 합 · 비용 넘은 수 · 직원 |몫| 중간값 · 당김·무게 분해 · 창 나누기', () => {
  const P = [];
  for (let k = 0; k < 6; k++) { const t = NOW - k * 3600e3; P.push(team(t, 'A', { NOVA: 1, TARO: 1, DIANA: 1, VIBE: 1, LEVI: 1, TAPE: 1 }, -0.0), team(t, 'B', { NOVA: -1 }, -0.5)); }
  for (let k = 0; k < 4; k++) P.push(team(NOW - (4 + k) * DAY, 'C', { NOVA: 1 }, -0.3));
  P.push(team(NOW - 30 * DAY, 'D', {}, 0.1), { src: 'TEAM', at: new Date(NOW).toISOString(), ai0: 1, cn: 1 }, { src: 'ACE', at: new Date(NOW).toISOString(), cn: 1 }, team(NOW, 'E', {}, null));
  const g = G.cnGauge(P, { now: NOW, cfg: {}, model: model(), six: false });
  assert.equal(g.r.N, 6); assert.equal(g.r.rows, 12); assert.equal(g.p.N, 4);
  assert.equal(g.cost, 0.18); assert.equal(g.m0, -0.4);
  assert.equal(g.need, 0.4, '배운 모델: 넘어야 할 몫 합 = −바탕 (비용은 바탕에 이미)');
  assert.equal(g.r.sumMed, 0.7, '7명 × 0.1'); assert.equal(g.r.over, 6, '−0.4 + 0.7 > 0'); assert.equal(g.p.sumMed, 0.2, '시완 + 기찬'); assert.equal(g.p.over, 0, '−0.4 + 0.2 < 0');
  assert.equal(g.r.k5, 6); assert.equal(g.r.strong, 6); assert.equal(g.p.strong, 0);
  // 당김: 칸 20줄 · k 20 → 당기기 전 (−0.3·40 − 20·−0.4)/20 = −0.2 → 몫 0.2 vs 0.1 → 7 × 0.1
  assert.equal(g.r.cal, 0.7); assert.equal(g.r.wt, 0);
  assert.equal(G.gaugeCause(g).k, 'none');
  const gp = G.cnGauge(P, { now: NOW, cfg: { feePct: 0.5, slippagePct: 0.5 }, model: model(), six: false });
  assert.equal(gp.r.over, 6, '배운 모델이면 비용을 또 빼지 않음');
  const lo = { ...model(), m0: -0.9, e: C.CS_STAFF.map(() => [-1, -0.9, -0.8]) }, gl = G.cnGauge(P, { now: NOW, cfg: {}, model: lo, six: false });
  assert.equal(G.gaugeCause(gl).k, 'base', '바탕이 깎은 것 (비용 아님)');
  const gr = G.cnGauge(P, { now: NOW, cfg: { feePct: 0.5, slippagePct: 0.5 }, model: null, six: false });
  assert.equal(gr.raw, true); assert.equal(gr.r.over, 0); assert.equal(G.gaugeCause(gr).k, 'cost', '임시 셈만 비용');
  const g6 = G.cnGauge(P, { now: NOW, cfg: {}, model: null, six: true }); assert.equal(g6.six, true, '6명이면 모델 없어도 6명'); assert.equal(Object.keys(g6.r.staff).length, 6);
  const h = G.cnGaugeCard(P, { now: NOW, cfg: {}, model: model(), six: false });
  assert.match(h, /합의 기대가 0을 넘은 회의: 6\/6 \(100%\)/); assert.match(h, /가장 큰 원인:/); assert.match(h, /넘어야 할 몫 합 0\.40 \(= −바탕/); assert.ok(!h.includes('관문과 같은 값'));
  assert.match(h, /드리프트 줄임: 합의 셈엔 없음/);
  const raw = G.cnGaugeCard(P, { now: NOW, cfg: {}, model: null, six: false }); assert.match(raw, /임시 셈/);
});
test('📏 기록 적으면 "기록 쌓는 중" · 비면 짧게', () => {
  const P = [team(NOW, 'A', { NOVA: 1 }, 0.1)];
  assert.match(G.cnGaugeCard(P, { now: NOW, model: model(), six: false }), /기록 쌓는 중.*1\/5/);
  assert.equal(G.cnGaugeCard([], { now: NOW, model: model(), six: false }).includes('합의 기대가 0을'), false);
  assert.match(G.cnGaugeCard(null, { now: NOW, model: null, six: false }), /기록 쌓는 중/);
});
test('📏 빠름: 30,000줄 < 400ms', () => {
  const P = [], parts = { NOVA: 1, TARO: -1, DIANA: 0.5, VIBE: 0, LEVI: 2, TAPE: -0.5 };
  for (let i = 0; i < 30000; i++) P.push(team(NOW - (i % 240) * 3600e3, i % 10, parts, (i % 7) / 10 - 0.3));
  const t0 = performance.now(); const h = G.cnGaugeCard(P, { now: NOW, cfg: {}, model: model(), six: false }); const ms = performance.now() - t0;
  assert.ok(ms < 400, `${ms}ms`); assert.match(h, /합의 기대가 0을 넘은 회의/);
});
