// 🎨⏸📓 v228.206 귀여운 픽셀 테마 · 손절 쿨다운 통합 · 연습 기록 3가지
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i], get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), G = await import('../../app/js/yjguard.js'), P = await import('../../app/js/yjprac.js'), X = await import('../../app/js/officepx.js');
const W = await import('../../app/js/wall.js'), CB = await import('../../app/js/codebuy.js'), V = await import('../../app/js/viewdata.js');
const NOW = Date.now(), MIN = 60e3, H = 60 * MIN, iso = ms => new Date(ms).toISOString();
const T = (o = {}) => ({ market: 'KRW-A', via: 'tk:hh', pct: -0.5, why: 'stop', at: iso(NOW - 10 * MIN), pid: 'p' + Math.random(), mode: 'live', holdMin: 5, ...o });

test('⏸ 어느 유진 길이든 손절하면 30분 · 지나면 풀림', () => {
  for (const via of ['desk', 'tk:hh', 'tk:st', 'sqzh', 'hunt']) assert.match(G.yjCoolNo([T({ via })], 'KRW-A', NOW), /30분 쉼 \(20분 남음\)/, via);
  assert.equal(G.yjCoolNo([T({ at: iso(NOW - 30 * MIN) })], 'KRW-A', NOW), '');
  assert.match(G.yjCoolNo([T(), T({ pct: 1, why: 'target', at: iso(NOW - MIN) })], 'KRW-A', NOW), /쉼/); // 그 뒤 이긴 거래가 있어도 유지
});
test('⏸ 다른 코인 · 회의 매수 · 이긴 손절선 · 이상한 값은 안 막음', () => {
  for (const t of [T({ market: 'KRW-B' }), T({ via: undefined }), T({ via: 'reentry' }), T({ pct: 0.2, why: 'trailstop' }), T({ why: 'time' }), T({ at: 'x' }), null]) assert.equal(G.yjCoolNo([t], 'KRW-A', NOW), '');
  assert.equal(G.yjCoolNo(null, 'KRW-A', NOW), '');
});
test('⏸ codeNo 에 연결: 유진 길만 막고 회의·재진입 길은 예전 그대로 · 더 사기(add)는 제외', () => {
  const src = fs.readFileSync(new URL('../../app/js/codebuy.js', import.meta.url), 'utf8');
  assert.match(src, /if \(!add && \(!ya \|\| slRestOn\(this\.cfg\)[^)]*\) && isYjCoin\(via\)\) \{ let w = ''; try \{ w = yjCoolNo\(J\.trades\(\), m, now\); \}/);
  S.save('journal', [T({ via: 'desk' })]);
  const eng = { ...CB.methods, cfg: { ...S.DEFAULT_SETTINGS, mode: 'live', yjAlways: 'off' }, autoOn: true, st: { positions: [], day: {}, cash: 1e6 }, names: {}, prices: {}, ph: () => ({ phase: 'trade' }), block: () => '' };
  const f = via => { try { return String(eng.codeNo('KRW-A', NOW, via, {}) || ''); } catch (e) { return 'ERR ' + e.message; } };
  for (const v of ['desk', 'tk:hh', 'sqzh', 'hunt']) assert.match(f(v), /30분 쉼/, v);
  assert.ok(!/30분 쉼/.test(f('reentry')), f('reentry'));
});
test('📓 시간대 5칸 · 한국 시간 · 새는 시각 없음', () => {
  const at = h => Date.UTC(2026, 11, 28, h - 9);
  assert.deepEqual([9, 11, 12, 16, 17, 21, 22, 24, 26, 27, 32].map(h => P.bandOf(at(h))), [0, 0, 1, 1, 2, 2, 3, 3, 3, 4, 4]);
  const b = P.bandStat([T({ at: iso(at(13)), holdMin: 0 }), T({ at: iso(at(17)), holdMin: 30, pct: 1 })]); assert.equal(b[1].n, 2); assert.equal(b[1].w, 1);
});
test('📓 3연패 뒤 24시간: 살 때 이미 끝난 거래만 봄', () => {
  const L = [5, 4, 3].map(h => T({ at: iso(NOW - h * H), holdMin: 1 })), n = T({ at: iso(NOW), holdMin: 60, pct: 2 });
  assert.deepEqual(P.lossRestStat([...L, n]).in, { n: 1, w: 1, m: 2 });
  assert.equal(P.lossRestStat([...L, { ...n, holdMin: 200 }]).in.n, 0); // 아직 2번만 끝났을 때 산 것
  assert.equal(P.lossRestStat([L[0], T({ at: iso(NOW - 3.5 * H), pct: 1, holdMin: 1 }), L[1], L[2], n]).in.n, 0);
  assert.equal(P.lossRestStat([...L, { ...n, market: 'KRW-B' }]).in.n, 0);
});
test('🧱 선매도 값: 본전 위 · 목표 아래 · 1호가 아래 · 딱 떨어지는 값', () => {
  assert.equal(P.roundUp(2924), 3000); assert.equal(P.roundUp(151), 160); assert.equal(P.roundUp(0.0123), 0.013); assert.equal(P.roundUp(0), 0);
  const pos = { entry: 2950, target: 3050 }, w = p => ({ fresh: true, ask: [{ p }] });
  const r = P.preSell(pos, w(3000), 0.18); assert.ok(r.w < 3000 && r.w > 2990); assert.equal(r.r, r.w);
  assert.equal(P.preSell(pos, w(2952), 0.18).w, 0); assert.equal(P.preSell(pos, w(3100), 0.18).w, 0); assert.equal(P.preSell(pos, null, 0.18).w, 0);
});
test('🧱 기록만: 닿으면 한 번 · 보유와 주문은 한 글자도 안 바뀜 · 판 뒤 진짜와 비교', () => {
  mem.delete('pt.' + P.YP.key);
  let orders = 0; const pos = { id: 'q1', market: 'KRW-A', via: 'tk:hh', entry: 2950, target: 3050, stop: 2900, qty: 1 }, was = JSON.stringify(pos);
  const eng = { cfg: S.DEFAULT_SETTINGS, st: { positions: [pos] }, onRtBook() { return 7; }, close() { orders++; } };
  assert.equal(P.prInstall(eng), true); assert.equal(P.prInstall(eng), false);
  const bk = p => ({ market: 'KRW-A', units: [{ bid_price: p, ask_price: p + 1 }] });
  P.prSee(eng, bk(2960), NOW); assert.equal(P.wallRows().length, 0);
  P.prSee(eng, bk(2999.9), NOW + 2000); P.prSee(eng, bk(3001), NOW + 4000);
  const R = P.wallRows().filter(x => x[1] === 'r'); assert.equal(R.length, 1); assert.ok(R[0][2] > 1.3 && R[0][2] < 1.7);
  assert.equal(JSON.stringify(pos), was); assert.equal(orders, 0); assert.equal(eng.onRtBook(bk(3000)), 7);
  assert.equal(P.wallStat(P.wallRows(), []).r.pre.n, 0); assert.equal(P.wallStat(P.wallRows(), [T({ pid: 'q1', pct: 0.4 })]).r.real.m, 0.4);
  assert.equal(P.prSee({ ...eng, st: { positions: [{ ...pos, via: undefined }] } }, bk(3001), NOW + 9000), 0); // 회의 매수는 안 봄
  assert.equal(V.viewOk(P.YP.key), true);
});
test('📓 카드: 빈 기록·이상한 기록도 조용', () => {
  for (const c of [P.prCard(), P.prCard([null, {}, T({ at: 'x' })], 'live', [[1]]), P.prCard([T()], 'live')]) assert.ok(!/NaN|undefined|Infinity/.test(c));
  assert.match(P.prCard([]), /적기만 해요/);
});
test('📓 연습 기록 파일은 주문 함수를 안 부름', () => {
  const s = fs.readFileSync(new URL('../../app/js/yjprac.js', import.meta.url), 'utf8'); assert.ok(!/codeBuy|\.close\(|\.sell|\.buy|order\(|pos\.(stop|target|qty)\s*=/.test(s));
});
test('🎨 테마: 기본은 3D · 직원 자리 모두 방 안 · 새 파일은 오프라인 목록에', () => {
  assert.equal(S.DEFAULT_SETTINGS.officeSkin, '3d'); const sw = fs.readFileSync(new URL('../../app/sw.js', import.meta.url), 'utf8');
  for (const f of ['officepx', 'yjprac']) assert.ok(sw.includes(`'js/${f}.js'`));
  for (const k of ['W', 'H']) assert.ok(X[k] > 0);
  const html = fs.readFileSync(new URL('../../app/index.html', import.meta.url), 'utf8'); assert.match(html, /<select name="office3d"><option value="true">[^<]*<\/option><option value="room">/);
  const main = fs.readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8'); assert.match(main, /new Set\(\[\.\.\.SRV_SKIP, 'office3d', 'officeSkin'\]\)/);
});
