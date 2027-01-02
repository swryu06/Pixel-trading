// 🗞 v228.290 기찬 뉴스 카드: 정한 모양 · 직원 카드 실전 투표
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const G = await import('../../app/js/gichan.js'), S4 = await import('../../app/js/shadow4.js'), read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const C = await import('../../app/js/crew4.js');
const now = Date.now(), a = (title, summary = '') => ({ title, summary, at: now - 60e3 }), card = (T, o = {}) => { const arts = T.map(t => (typeof t === 'string' ? a(t) : t)); return G.novaCard({ arts, news: G.gcRule(arts, now), now, ...o }); };
test('종류 네 가지 · 영향 0~1 · 막음은 실제 막은 것만 · 이유 20자', () => {
  const L = { none: card([]), plain: card(['에이 코인 주간 정리']), macro: card(['연준 금리 동결 발표']), neg: G.novaCard({ arts: [a('에이 기사')], news: { verdict: 'BEARISH', kind: 'CLEAR' }, now }), pos: G.novaCard({ arts: [a('에이 기사')], news: { verdict: 'BULLISH', kind: 'CLEAR' }, now }), mix: G.novaCard({ arts: [a('에이 기사')], news: { verdict: 'NEUTRAL', kind: 'AMBIGUOUS' }, now }) };
  assert.deepEqual(Object.values(L).map(x => [x.tag, x.impact, x.veto_flag]), [['NONE', 0, false], ['NONE', 0.1, false], ['MACRO', 0.4, false], ['NEG', 0.6, false], ['POS', 0.5, false], ['NONE', 0.5, false]]); for (const x of Object.values(L)) { assert.ok(x.reason.length <= 20); assert.doesNotMatch(x.reason + G.novaSay(x), /사세요|파세요|매수|매도|\d점/); }
  const hv = card([], { hv: '해킹', veto: 'BAD_NEWS' }), w = card([], { warn: '빗썸 유의 종목', veto: 'WARNING' }), u = card([], { warn: '빗썸 유의 목록을 못 읽음', veto: 'WARNING' }), cr = card([], { veto: 'CRASH' }); assert.deepEqual([hv, w, u, cr].map(x => [x.tag, x.impact, x.veto_flag]), [['NEG', 1, true], ['NEG', 1, true], ['NONE', 0, true], ['NONE', 0, false]]); assert.equal(u.reason, '유의 목록 못 읽음');
});
test('소문뿐이면 영향 절반 · 확인된 기사가 섞이면 그대로 · 낡거나 미래 기사는 안 셈 · 깨진 값', () => {
  const N = { verdict: 'BULLISH', kind: 'CLEAR' }, c = L => G.novaCard({ arts: L, news: N, now }); assert.deepEqual([c([a('에이 상장 루머')]).impact, c([a('에이 상장 루머')]).rumor], [0.25, 1]); assert.equal(c([a('에이 상장 루머'), a('에이 제휴 발표')]).impact, 0.5); assert.equal(c([a('x'), a('y'), a('z')]).impact, 0.6);
  assert.equal(G.novaCard({ arts: [{ title: 'x', at: now + 9e6 }, { title: 'y', at: now - 7 * 3600e3 }], news: N, now }).n, 0); for (const x of [undefined, {}, { arts: null, news: null }, { arts: [null, {}] }]) { const q = G.novaCard(x); assert.deepEqual([q.tag, q.impact, q.veto_flag], ['NONE', 0, false]); } assert.equal(G.novaSay(null), ''); assert.match(G.novaSay(c([a('에이 상장 루머')])), /호재 · 영향 작음 · 소문/);
});
test('AI·요청 없음 · 종류별 성적 · 화면', () => {
  assert.doesNotMatch(G.novaCard.toString(), /fetch|await|ask\(/);
  const t = Date.now(), rows = [1, 2].map(i => ({ t, k: 'j', m: 'KRW-' + i, p: 1, v: [1, 1, 1, 1], o: [1, 1, 1, 1], nv: { tag: 'NEG', impact: i / 2, veto_flag: i === 2, reason: 'x', rumor: 1 }, y: [null, -1, null, null] })); assert.deepEqual(S4.nvStat(rows)[1], { k: 'NEG', n: 2, all: 2, y: -1, imp: 0.75, veto: 1 }); const h = S4.s4Html({ rows, day: {} }, t); assert.match(h, /기찬 뉴스 종류와 결과/); assert.match(h, /절반으로 본 것 2건/); assert.doesNotMatch(h + S4.s4Html({ rows: [], day: {} }, t), /undefined|NaN/);
});
test('영민: 공포·중립·탐욕·과열 · 온도 −1~1 · 과열은 표에서 쓰는 기준과 같음 · 모르면 비움', () => {
  const k = (c, up60, o = {}) => C.vibeCard({ c, up60, hot: C.crowdHot(c, up60), ...o }); assert.deepEqual([k({ fg: 20 }, 0).regime, k({ fg: 50 }, 0).regime, k({ fg: 76 }, 0).regime, k({ fg: 85 }, 2).regime, k({ fg: 85 }, 1).regime, k({ fg: 50, surge: 6 }, 2).regime], ['FEAR', 'NEUTRAL', 'GREED', 'OVERHEAT', 'GREED', 'OVERHEAT']);
  assert.equal(k({ fg: 50 }, 0).score, 0); assert.equal(k({ fg: 100, surge: 99, up: 100 }, 50).score, 1); assert.equal(k({ fg: 0, up: 0, bear: 100 }, -50).score, -1); assert.equal(k({}, 1).score, null); assert.equal(k({}, 1).regime, null); assert.equal(k({ fg: 50 }, null).score, null); assert.equal(C.vibeCard({ hot: 'x', cooled: 1 }).cooled, 1);
  for (const x of [undefined, {}, { c: null }, { c: { fg: NaN, surge: Infinity }, up60: NaN }]) { const q = C.vibeCard(x); assert.deepEqual([q.regime, q.score], [null, null]); assert.equal(C.vibeSay(q), ''); } for (const f of [10, 50, 90]) { const q = k({ fg: f }, 2); assert.ok(q.reason.length <= 20); assert.doesNotMatch(q.reason + C.vibeSay(q), /매수|매도|손절|\d점/); }
  assert.doesNotMatch(C.vibeCard.toString(), /fetch|await/);
  const t = Date.now(), rows = [{ t, k: 'j', m: 'KRW-A', p: 1, v: [1, 1, 1, 1], o: [1, 1, 1, 1], vv: { regime: 'OVERHEAT', score: 0.5, reason: 'x', cooled: 1 }, y: [null, 2, null, null] }]; assert.deepEqual(S4.vvStat(rows)[3], { k: 'OVERHEAT', n: 1, all: 1, y: 2, sc: 0.5, cool: 1 }); const h = S4.s4Html({ rows, day: {} }, t); assert.match(h, /영민 심리와 결과/); assert.doesNotMatch(h, /undefined|NaN/);
});
const V = (who, vote, o = {}) => ({ who, vote, why: 'w', veto: null, miss: [], x: {}, ...o }), base = (a = 0, b = 0, c = 0, d = 0) => [V('TARO', a, { x: { gap: -1 } }), V('DIANA', b, { x: { imb: 0 } }), V('VIBE', c), V('NOVA', d)], votes = (B, k) => C.cardVotes(B, k).map(x => x.vote);
test('카드가 표를 정함: 민재 방향 · 재윤 체력 · 영민은 낮추기만 · 기찬은 합계만', () => {
  assert.deepEqual(['BULL', 'FLAT', 'BEAR'].map(bias => votes(base(), { tv: { bias } })[0]), [1, 0, -1]); const far = base(); far[0].x.gap = -30; assert.equal(votes(far, { tv: { bias: 'BULL' } })[0], -1);
  const d = { health: 'STRONG', liq_ok: true }, D = (k, B = base()) => votes(B, { dv: { ...d, ...k } })[1]; assert.deepEqual([D({}), D({ health: 'WEAK' }), D({ liq_ok: false }), D({ liq_ok: null }), D({}, base(0, -1))], [1, -1, -1, 0, -1]); const sell = base(); sell[1].x.imb = -0.2; assert.equal(D({}, sell), 0);
  assert.deepEqual([[1, 0.9], [1, 0.7], [0, 0.9], [-1, 0.9]].map(([v, score]) => votes(base(0, 0, v), { vv: { score } })[2]), [0, 1, 0, -1]);
  const n = o => C.team4(C.cardVotes(base(1, 1, 0), { nv: { tag: 'NEG', impact: 0.6, ...o } })); assert.deepEqual([n({}).sum, n({}).code, n({ rumor: 1, impact: 0.3 }).ok, n({ tag: 'POS' }).sum, n({ tag: 'MACRO' }).ok], [0.5, 'TEAM_SUM', true, 1, true]); assert.equal(C.team4(C.cardVotes(base(1, 1, 1), { nv: { tag: 'NEG', impact: 0.6 } })).ok, true);
});
test('막기와 빠진 자료는 카드가 못 바꿈 · 카드가 없으면 예전 표', () => {
  const all = { tv: { bias: 'BULL' }, dv: { health: 'STRONG', liq_ok: true }, vv: { score: 0 }, nv: { tag: 'POS', impact: 1 } }; for (let i = 0; i < 4; i++) for (const o of [{ veto: 'X', vote: -1 }, { vote: null }]) { const B = base(1, 1, 1); B[i] = { ...B[i], ...o }; const T = C.team4(C.cardVotes(B, all)); assert.equal(T.ok, false, `${i}`); }
  const B = base(1, 0, 1); assert.deepEqual(votes(B, {}), [1, 0, 1, 0]); assert.deepEqual(votes(B, { tv: { bias: null }, dv: { health: null }, vv: { score: null }, nv: null }), [1, 0, 1, 0]); assert.equal(C.cardOn({}), true); assert.equal(C.cardOn({ cardVote: 'off' }), false);
});
test('강혁: 네 사람 카드만 씀 · 30자 · 모르면 비움 · 예전 표와 견주기 · 설정 칸', () => {
  const b = C.bullCard({ tv: { bias: 'BULL', score: 0.6, res: 1010, sup: 980 }, dv: { health: 'STRONG', score: 0.8 }, vv: { regime: 'NEUTRAL', score: 0.1 }, nv: { tag: 'POS', impact: 0.5 } }); assert.deepEqual([b.trigger, b.invalidation], [1010, 980]); assert.ok(b.conv > 0 && b.conv <= 1); assert.ok(b.thesis.length <= 30, b.thesis); assert.match(C.bullSay(b), /1,010원 넘으면 상승 · 980원 깨지면 끝/); const e = C.bullCard(); assert.deepEqual([e.trigger, e.invalidation, e.conv], [null, null, null]); assert.doesNotMatch(C.bullSay(e), /null|undefined/);
  const t = Date.now(), r = (b0, b1, y) => ({ t, k: 'j', m: 'KRW-A', p: 1, v: [1, 1, 1, 0], o: [1, 1, 1, 1], b0, b1, y: [null, y, null, null] }), rows = [r(1, 1, 1), r(0, 1, -1), r(1, 0, 2)]; assert.deepEqual(S4.cvStat(rows).map(x => [x.n, x.y[1]]), [[1, 1], [1, -1], [1, 2]]); assert.match(S4.s4Html({ rows, day: {} }, t), /새 투표와 예전 투표 비교/);
  const m = read('app/js/meetone.js'); assert.match(m, /bid <= bv\.invalidation\) return no\('INVALID'/); for (const f of ['app/index.html', 'app/js/main.js', 'app/js/settingsui.js', 'app/js/proofboard.js']) assert.match(read(f), /cardVote/, f);
});
test('동헌: 약한 곳 하나 · 30자 · 비용 미달 · 모르면 비움 · 숏·레버리지 말 없음', () => {
  const g = { tv: { bias: 'BULL', score: 1 }, dv: { health: 'STRONG', score: 1, reason: 'x' }, vv: { regime: 'NEUTRAL' }, nv: { tag: 'NONE' }, bull: { trigger: 1020, invalidation: 980 }, px: 1000, imb: 0.1, exp: 1, tp: 1.5, cost: 0.18 }, k = o => C.bearCard({ ...g, ...o });
  assert.deepEqual([k({}).counter, k({}).fee_drag_ok], ['큰 반박 없음', true]); const L = [k({ nv: { tag: 'NEG', impact: 0.6 } }), k({ tv: { bias: 'BEAR', score: -1 } }), k({ dv: { health: 'WEAK', score: -1, reason: '거래대금·호가 깊이 약함' } }), k({ vv: { regime: 'OVERHEAT' } }), k({ imb: -0.2 }), k({ bull: { trigger: 1001, invalidation: 9 } }), k({ bull: {} })]; assert.equal(new Set(L.map(x => x.counter)).size, 7); for (const x of L) { assert.ok(x.counter.length <= 30, x.counter); assert.ok(x.downside_risk >= 0 && x.downside_risk <= 1); assert.doesNotMatch(x.counter, /숏|레버|공매도/); }
  assert.deepEqual([k({ tp: 0.18 }), k({ tp: 0.19 }), k({ exp: 0.18 }), k({ exp: 0.1, swing: true }), k({ tp: null })].map(x => x.fee_drag_ok), [false, true, false, true, null]); const e = C.bearCard(); assert.deepEqual([e.downside_risk, e.fee_drag_ok], [null, null]); assert.match(read('app/js/meetone.js'), /fee_drag_ok === false\) return no\('FEE_DRAG'/);
});
