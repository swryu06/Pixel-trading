// v228.253 🗣 토론팀 새 규칙: 동헌 매도벽 감점 뺌 · 강혁 중간 목표 · 20건 지킴이
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), M = await import('../../app/js/meetcode.js'), T = await import('../../app/js/talkfix.js'), K = await import('../../app/js/acesign.js'), H = await import('../../app/js/courttune.js'), read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const MX = { s1: 1, s5: 1, s15: 1, h15: [1010], h60: [], atr: 10, vt: 1030, sup: 980, w1: 0, w5: 0 }, B = { px: 1000, mx: MX, vol: 1.5, buy1: 58, mid: true };
test('강혁: 힘 3개 다 맞고 후보 3개면 2번째 · 하나라도 빠지면 가장 가까운 것', () => {
  const f = o => M.calc_bull_target({ ...B, ...o }).target; assert.equal(f({}), 1018); assert.equal(f({ mid: false }), 1010); assert.equal(f({ vol: 1.49 }), 1010); assert.equal(f({ buy1: 57 }), 1010); assert.equal(f({ buy1: null }), 1010);
  for (const s of ['s1', 's5', 's15']) assert.equal(f({ mx: { ...MX, [s]: 0 } }), 1010); assert.equal(f({ mx: { ...MX, vt: 1005 } }), 1010, '쓸 만한 후보가 2개뿐'); assert.match(M.calc_bull_target(B).why.join(), /중간 목표/);
});
const ob = (x, at = 7) => ({ a: [...Array(10)].map((_, i) => [1001 + i, i === at - 1 ? x * 1e6 : 1e6]), b: [...Array(10)].map((_, i) => [1000 - i, 1e8]), sp: 0.1 });
test('동헌: 벽은 위험 개수에서만 빠지고 값은 남음 · 지지선·윗꼬리는 그대로', () => {
  const f = (o, n = true) => M.calc_bear_risk({ px: 1000, mx: MX, ob: ob(5), noWall: n, ...o }); let r = f({}); assert.deepEqual(r.flags, []); assert.equal(r.level, 'none'); assert.ok(r.wall.x >= 2.5); assert.deepEqual(f({}, false).flags, ['wall']);
  assert.deepEqual(f({ mx: { ...MX, sup: 997, w5: 60 } }).flags, ['support', 'wick']);
});
const judge = async (mx, o, cfg = {}) => { const c = { ...S.DEFAULT_SETTINGS, meetCode: 'on', capitalKRW: 700000, ...cfg }; return M.mcJudge({ ctx: { cfg: c, day: {}, snap: {} }, pick: { market: 'KRW-A', name: '에이', ticker: { price: 1000 }, mx, obk: o, book: { spreadPct: 0.1 }, sf: { value5mVsAvg: 2 }, tape: { buyPct1: 60 } }, base: { stop_price: 990, target_price: 1010 }, api: null }); };
test('결재까지: 벽 하나 → 예전 50% · 새 규칙 100% · 가까운 3배 벽은 여전히 기각 · 끄면 예전', async () => {
  const mx = { ...MX, s1: 0, h15: [1016], atr: 15 /* v228.281 비용 0.18% 로 통일 */ }; let J = await judge(mx, ob(5)), V = M.mcVerdict(J); assert.equal(V.v0.verdict, 'REDUCE'); assert.equal(V.verdict === 'PASS' || V.minOnly, true, JSON.stringify(V)); assert.ok(J.plan.target < 1007, '다인은 벽 아래로 그대로 내림');
  J = await judge(mx, ob(30, 3)); assert.equal(M.mcVerdict(J).verdict, 'REJECT'); J = await judge(mx, ob(5), { talkFix: 'off' }); V = M.mcVerdict(J); assert.equal(J.tk, undefined); assert.equal(V.v0, undefined); assert.ok(J.bear.flags.includes('wall'));
  const far = { a: [...Array(10)].map((_, i) => [1001 + i * 3, i === 8 ? 5e6 : 1e6]), b: ob(1).b, sp: 0.1 }; J = await judge({ ...mx, h15: [1018] }, far); V = M.mcVerdict(J); assert.deepEqual([V.verdict, V.v0.verdict, V.v0.k], ['PASS', 'REDUCE', 0.5]); const r = T.tfRow(J, V); assert.deepEqual([r.x0, r.x1], [0.5, 1]); assert.equal(r.t0, r.t1);
  assert.equal(J.plan.stop, J.old.plan.stop, '손절은 그대로');
  const s = H.hrSnap(J, V, null, 1, {}); assert.equal(s.tk, 2); assert.equal(H.hrReplay(s, {}).V.verdict, V.verdict, '청문회 다시 계산도 같은 규칙'); assert.equal(H.hrReplay({ ...s, tk: 0 }, {}).V.verdict, 'REDUCE');
});
test('값 따라가기: 손절 · 예전 목표만 · 새 목표 · 60분 끝 · 값이 없으면 버림', () => {
  const r0 = { t: 0, m: 'A', px: 100, st: 99, t0: 101, t1: 102, x0: 1, x1: 1 }, go = (...px) => { let R = [r0]; px.forEach(([p, m]) => { R = T.tfStep(R, { A: p }, m * 6e4, 0.2); }); return [R[0].y0, R[0].y1]; };
  assert.deepEqual(go([98.9, 1], [105, 2]), [-1.3, -1.3]); assert.deepEqual(go([101.2, 1], [98, 5]), [0.8, -2.2]); assert.deepEqual(go([103, 1]), [0.8, 1.8]); assert.deepEqual(go([100.5, 59], [100.5, 60]), [0.3, 0.3]); assert.deepEqual(go([101, 3]), [0.8, undefined]);
  assert.equal(T.tfStep([r0], null, 91 * 6e4)[0].x, 1); const R = [r0]; assert.equal(T.tfStep(R, { A: 100 }, 6e4), R);
});
test('지킴이: 20건부터 나쁘면 알림 한 번 · 좋으면 조용 · 설정은 안 바꿈 · 끄면 새로', () => {
  const go = (n, y0, y1, cfg = {}) => { mem.clear(); S.save('talkFixSt', { at: 1, step: 0, ver: 2, rows: [...Array(n)].map(() => ({ t: 5, m: 'A', px: 1, st: 1, t0: 1, t1: 2, x0: 1, x1: 1, y0, y1 })) }); const sent = [], e = { cfg: { ...S.DEFAULT_SETTINGS, ...cfg }, polls: [], ui: { say() {} } }, tg = { tg: t => sent.push(t) }; T.tfTick(e, 1e12, tg); T.tfTick(e, 1e12 + 3e4, tg); return [sent, e]; };
  assert.equal(go(19, 1, -1)[0].length, 0); assert.equal(go(20, -1, 1)[0].length, 0); const [s, e] = go(20, 1, -1); assert.equal(s.length, 1); assert.match(s[0], /되돌리기 검토/); assert.equal(e.cfg.talkFix, 'on'); assert.match(T.tfHtml(T.tfBook(), { on: true }), /⚠ 되돌리기 검토/);
  go(20, 1, -1, { talkFix: 'off' }); assert.equal(T.tfBook().at, 0); assert.doesNotMatch(T.tfHtml({ rows: [], at: 0 }, { on: true }), /undefined|NaN|null/);
});
test('승인된 것만 적음 · 설정 연결', () => {
  mem.clear(); const tf = { m: 'A', px: 1, st: 1, t0: 1, t1: 2, x0: 1, x1: 1 }; K.ksNote({ a: { summary: '' }, log: { ok: 1 }, tf }); K.ksNote({ a: {}, log: { ok: 1 }, tf }, '큰 악재'); K.ksNote({ a: { summary: '' }, log: { ok: 0 }, tf }); assert.equal(T.tfBook().rows.length, 1);
  for (const [f, r] of [['app/index.html', /<select name="talkFix"><option value="on">/], ['app/js/main.js', /c\.talkFix = f\.elements\.talkFix/], ['app/js/settingsui.js', /talkFix: \['crew'/], ['app/js/proofboard.js', /'talkFix'/], ['app/sw.js', /js\/talkfix\.js/], ['app/js/simpass.js', /tfInstall\(Engine\)/]]) assert.match(read(f), r, f); assert.equal(S.DEFAULT_SETTINGS.talkFix, 'on');
});
