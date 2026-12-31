// 📈📕🧪🔭 v189: 1년 차트 저장 · 비슷한 장면 1년 시험 · 이중 시험 · 미래 엿보기 검사 · 틀린 수정 오답노트
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const C = await import('../../app/js/chartcache.js');
const Y = await import('../../app/js/yeartest.js');
const A = await import('../../app/js/autopsy.js');
const N = await import('../../app/js/wrongnote.js');
const RV = await import('../../app/js/review.js');
const IDB = await import('../../app/js/idb.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const NOW = Date.parse('2026-12-22T03:07:00Z');
// 결정적 난수
const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
// 가짜 거래소 봉 (u분 · 시각 순): 무작위 걸음
function history(u, n, endMs, seed = 7) {
  const r = rng(seed), out = [], end = Math.floor(endMs / (u * 60e3)) * u * 60e3; // 마지막 = 지금 만들어지는 봉
  let p = 1000;
  for (let i = n - 1; i >= 0; i--) {
    const t = end - i * u * 60e3, o = p, c = o * (1 + (r() - 0.5) * 0.012), hi = Math.max(o, c) * (1 + r() * 0.003), lo = Math.min(o, c) * (1 - r() * 0.003);
    out.push({ t: kst(t), open: o, high: hi, low: lo, close: c, value: 1e7 * (0.5 + r()) });
    p = c;
  }
  return out;
}
const raw = b => ({ candle_date_time_kst: b.t, opening_price: b.open, high_price: b.high, low_price: b.low, trade_price: b.close, candle_acc_trade_volume: 1, candle_acc_trade_price: b.value });
// 빗썸 모양 가짜 api: to 전 봉 count 개 (최신 먼저)
function mockApi(hist, log = []) {
  return { log, async candles(m, u, count, to = '') {
    log.push({ m, u, to });
    const H = hist[`${m}|${u}`] || [];
    const lim = to ? Date.parse(String(to).slice(0, 19) + '+09:00') : Infinity;
    return H.filter(b => Date.parse(b.t + '+09:00') < lim).slice(-count).reverse().map(raw);
  } };
}
const colsOf = bars => Object.assign(C.unpack([C.pack(bars)]), { u: 15, m: 'KRW-X' });

test('📦 꾸러미: 봉 24바이트 · 시각 순 · 같은 시각은 뒤 것 · 옛 봉 버림', () => {
  const bs = history(15, 50, NOW);
  const p = C.pack([...bs].reverse().concat([{ ...bs[3], close: 1234.5 }]));
  assert.equal(p.n, 50); assert.equal(p.t.byteLength + p.f.byteLength, 50 * C.BAR_BYTES);
  const U = C.unpack([p]);
  for (let i = 1; i < U.n; i++) assert.equal(U.t[i] - U.t[i - 1], 15);
  assert.equal(U.c[3], 1234.5);
  assert.ok(Math.abs(U.o[10] / bs[10].open - 1) < 1e-6, 'Float32 정밀도 충분');
  const m = C.mergePack(p, history(15, 60, NOW + 10 * 15 * 60e3).slice(-10), C.barMin(bs[20]));
  assert.equal(m.n, 40, '옛 20개 버림 + 새 10개'); assert.equal(m.t[0], C.barMin(bs[20]));
  // 두 조각 이어 붙이기
  const two = C.unpack([C.pack(bs.slice(0, 20)), C.pack(bs.slice(20))]);
  assert.equal(two.n, 50); assert.equal(two.t[20], C.barMin(bs[20]));
});

test('🧭 이어받기 계획: 처음 → 옛 쪽 계속 → 다 받음 · 새 봉 채우기 → 빈 구간 메우기 · 만들어지는 봉 뺌', () => {
  const u = 15, days = 10;
  let p = C.planReq(null, u, NOW, days); assert.deepEqual(p, { kind: 'new', to: '' });
  const page = history(u, 200, NOW);
  let { meta, closed } = C.applyMeta(null, p, page, u, NOW, days);
  assert.equal(closed.length, 199, '지금 만들어지는 봉은 저장 안 함');
  meta = { ...meta, n: 199, from: C.barMin(page[0]), to: C.barMin(page[198]) };
  p = C.planReq(meta, u, NOW, days); assert.equal(p.kind, 'back'); assert.equal(p.to, kst(meta.from * 60e3));
  // 10일 넘는 쪽까지 오면 다 받음
  const old = history(u, 1200, NOW).slice(0, 1000);
  ({ meta } = C.applyMeta(meta, p, old.slice(-200), u, NOW, days));
  assert.ok(!meta.full); meta.from = C.barMin(old[800]);
  ({ meta } = C.applyMeta(meta, { kind: 'back' }, old.slice(0, 200), u, NOW, days)); assert.ok(meta.full, '목표보다 옛 봉 → 다 받음');
  // 15분 안엔 새 봉 안 받음 · 지나면 받음
  meta = { ...meta, n: 999, from: C.barMin(old[0]), to: C.barMin(page[198]), top: NOW };
  assert.equal(C.planReq(meta, u, NOW + 16 * 60e3, days).kind, 'top');
  assert.equal(C.planReq(meta, u, NOW + 5 * 60e3, days), null);
  // 3일 뒤 새 봉: 200개로 다 못 메움 → 빈 구간 → 메우기
  const later = NOW + 3 * 86400e3, pg2 = history(u, 200, later);
  ({ meta } = C.applyMeta(meta, { kind: 'top' }, pg2, u, later, days));
  assert.ok(meta.hole && meta.hole.lo === C.barMin(page[198]) && meta.hole.hi === C.barMin(pg2[0]));
  assert.equal(C.planReq(meta, u, later, days).kind, 'hole');
  ({ meta } = C.applyMeta(meta, { kind: 'hole' }, history(u, 400, later).slice(0, 200).filter(b => C.barMin(b) <= meta.hole.lo + 15), u, later, days));
  assert.ok(!meta.hole, '옛 끝까지 닿으면 빈 구간 끝');
});

test('💽 차트 저장소: 가짜 빗썸으로 1년 15분봉 · 90일 5분봉 다 받기 · 다시 켜도 이어받기 · 새 봉만 채움', async () => {
  const hist = { 'KRW-BTC|15': history(15, 36000, NOW, 3), 'KRW-BTC|5': history(5, 27000, NOW, 4) };
  const api = mockApi(hist), kv = C.memKV();
  let cc = new C.ChartCache({ kv });
  let steps = 0;
  for (; steps < 60; steps++) if (!(await cc.step(api, ['KRW-BTC'], NOW))) break;
  // 중간에 앱을 껐다 켬 → 같은 저장소에서 이어감 (처음부터 다시 안 받음)
  cc = new C.ChartCache({ kv });
  await cc.init();
  const mid = cc.meta('KRW-BTC', 5); // 🔧 v199 5분봉 먼저
  assert.ok(mid.n > 0 && !mid.full);
  assert.equal(C.planReq(mid, 5, NOW, 90).kind, 'back');
  for (; steps < 400; steps++) if (!(await cc.step(api, ['KRW-BTC'], NOW))) break;
  assert.ok(steps < 400);
  const m15 = cc.meta('KRW-BTC', 15), m5 = cc.meta('KRW-BTC', 5);
  assert.ok(m15.full && m5.full);
  assert.ok(m15.n >= 365 * 96 && m15.n <= 367 * 96, `15분봉 ${m15.n}`);
  assert.ok(m5.n >= 90 * 288 && m5.n <= 92 * 288, `5분봉 ${m5.n}`);
  const B = await cc.load('KRW-BTC', 15, NOW);
  assert.equal(B.n, m15.n);
  for (let i = 1; i < B.n; i++) assert.equal(B.t[i] - B.t[i - 1], 15);
  assert.ok(B.t[B.n - 1] + 15 <= NOW / 60e3, '만들어지는 봉 없음');
  const us = cc.usage(); assert.equal(us.coins, 1); assert.ok(us.mb > 1.3 && us.mb < 1.6, `${us.mb}MB`);
  // 다 받은 뒤: 15분 안엔 할 일 없음 · 20분 뒤엔 새 봉만 (요청 하나씩)
  assert.equal(await cc.step(api, ['KRW-BTC'], NOW + 60e3), null);
  const n0 = api.log.length;
  const r = await cc.step(api, ['KRW-BTC'], NOW + 20 * 60e3);
  assert.equal(r.kind, 'top'); assert.equal(api.log.length, n0 + 1); assert.equal(api.log.at(-1).to, '');
  // 조각 저장: 바뀐 조각만 (한 번에 쓰는 키 몇 개)
  assert.ok([...kv.s.keys()].filter(k => k.startsWith('KRW-BTC|15|')).length >= 17);
});

test('🗑 40개·60MB 넘으면 오래 안 쓴 코인부터 지움 (BTC 는 남김)', async () => {
  const kv = C.memKV(), cc = new C.ChartCache({ kv });
  await cc.init();
  for (let i = 0; i < 45; i++) cc.idx[`KRW-C${i}|15`] = { m: `KRW-C${i}`, u: 15, n: 10, bytes: 240, at: i, ch: [1] };
  cc.idx['KRW-BTC|15'] = { m: 'KRW-BTC', u: 15, n: 10, bytes: 240, at: -5, ch: [1] };
  const gone = await cc.evict(['KRW-C0'], 100);
  assert.equal(gone.length, 6);
  assert.ok(!gone.includes('KRW-BTC') && !gone.includes('KRW-C0'));
  assert.deepEqual(gone, ['KRW-C1', 'KRW-C2', 'KRW-C3', 'KRW-C4', 'KRW-C5', 'KRW-C6']);
});

test('🚦 천천히 받기: 멈춤(읽기만 창·오프라인) → 요청 없음 · 오류 → 쉼 · 요청 사이 쉼', async () => {
  const api = mockApi({ 'KRW-BTC|15': history(15, 500, NOW) }), cc = new C.ChartCache({ kv: C.memKV() }), naps = [];
  let r = await C.burst(cc, api, ['KRW-BTC'], { now: () => NOW, stop: () => true, sleep: async ms => naps.push(ms) });
  assert.equal(r.did, 0); assert.equal(api.log.length, 0);
  r = await C.burst(cc, api, ['KRW-BTC'], { now: () => NOW, sleep: async ms => naps.push(ms), n: 3 });
  assert.equal(r.did, 3); assert.ok(naps.every(ms => ms >= C.CC.gapMs));
  const bad = { candles: async () => { throw new Error('429'); } }, c2 = new C.ChartCache({ kv: C.memKV() });
  r = await C.burst(c2, bad, ['KRW-BTC'], { now: () => NOW, sleep: async () => {} });
  assert.match(r.err, /429/); assert.ok(c2.pauseUntil >= NOW + C.CC.errMs);
  r = await C.burst(c2, api, ['KRW-BTC'], { now: () => NOW + 1000, sleep: async () => {} });
  assert.equal(r.did, 0, '쉬는 동안 안 받음');
});

test('🪟 읽기만 창 · ⚙ 끔 · 오프라인: 엔진 1년 시험 틱이 빗썸을 안 부름', async () => {
  const api = mockApi({}), eng = { ...Y.methods, cfg: { yearTest: true }, api, st: {}, roOn: true };
  assert.equal(await eng.yrTick(NOW), null); assert.equal(api.log.length, 0);
  eng.roOn = false; eng.cfg = { yearTest: false };
  assert.equal(await eng.yrTick(NOW), null); assert.equal(api.log.length, 0);
  eng.cfg = { yearTest: true }; eng.down = true;
  assert.equal(await eng.yrTick(NOW), null); assert.equal(api.log.length, 0);
  // 받을 코인: BTC → 보유 → 후보 → 최근 거래 (최대 40)
  eng.down = false; eng.st = { positions: [{ market: 'KRW-A' }] }; eng.yrSeen([{ market: 'KRW-B', sim: { stopPct: 0.8, targetPct: 1.4 } }]);
  eng.yrTrades = () => [{ market: 'KRW-C', at: new Date(NOW - 86400e3).toISOString() }, { market: 'KRW-D', at: new Date(NOW - 30 * 86400e3).toISOString() }];
  assert.deepEqual(eng.yrWant(NOW), ['KRW-BTC', 'KRW-A', 'KRW-B', 'KRW-C']);
});

test('🔎 비슷한 장면 1년 시험: 40개 · 겹치지 않음 · 최근 48시간 안 씀 · 비용 뺌 · 다음 봉 시가', () => {
  const X = colsOf(history(15, 6000, NOW, 11).slice(0, -1)), F = Y.featAll(X);
  const r = Y.sceneTest(X, F, { stopPct: 0.8, targetPct: 1.4, rtPct: 0.18 });
  assert.equal(r.n, Y.YR.k); assert.ok(r.w >= 0 && r.w <= 100 && Number.isFinite(r.m));
  const L = X.n - 1;
  for (const i of r.ix) assert.ok(i <= L - 192, '최근 48시간(192봉) 안 씀');
  for (const a of r.ix) for (const b of r.ix) if (a !== b) assert.ok(Math.abs(a - b) >= Y.YR.spread);
  // 비용이 크면 평균이 그만큼 내려감
  const r2 = Y.sceneTest(X, F, { stopPct: 0.8, targetPct: 1.4, rtPct: 1.18 });
  assert.ok(Math.abs((r.m - r2.m) - 1) < 0.02);
  assert.match(Y.sceneLine(r), /^📈 1년 비슷한 장면 40번: 승률 \d+% · 평균 [+-]?[\d.]+% \(비용 뺌\)$/);
  assert.equal(Y.sceneLine({ n: 19, w: 50, m: 0.1 }), '', 'n < 20 이면 줄 없음');
  // 다음 봉 시가
  const e = Y.entryOf(X, 500); assert.equal(e.k, 501); assert.equal(e.px, X.o[501]);
  assert.equal(Y.entryOf(X, X.n - 1), null, '마지막 봉 뒤엔 살 봉이 없음');
  assert.ok(performance.now() >= 0);
});

test('⏱ 1년 15분봉 한 코인 계산 < 1초', () => {
  const X = colsOf(history(15, 35040, NOW, 5).slice(0, -1)), t0 = performance.now();
  const F = Y.featAll(X), r = Y.sceneTest(X, F, { rtPct: 0.18 });
  Y.candOf(X, F, null, 0.18);
  assert.ok(r && r.n === 40);
  assert.ok(performance.now() - t0 < 1000, `${Math.round(performance.now() - t0)}ms`);
});

test('🔭 미래 엿보기 검사: 우리 계산은 통과 · 다음 봉을 몰래 쓰는 계산은 잡음', () => {
  const X = colsOf(history(15, 3000, NOW, 21).slice(0, -1)), idx = Y.lookIdx(X.n);
  assert.equal(idx.length, Y.YR.lookN);
  const ok = Y.lookCheck(X, idx);
  assert.ok(ok.ok, JSON.stringify(ok.bad));
  // 일부러 새는 계산: 특징 0 에 다음 봉 종가
  const leaky = s => { const F = Y.featAll(s); for (let i = 0; i + 1 < s.n; i++) F.f[i * F.D] = s.c[i + 1]; return F; };
  const bad = Y.lookCheck(X, idx, { feat: leaky });
  assert.ok(!bad.ok); assert.match(bad.bad[0].why, /특징 0/);
  // 전체 기간 평균으로 나누는 계산 (흔한 실수)도 잡음
  const norm = s => { const F = Y.featAll(s); let m = 0; for (let i = 0; i < s.n; i++) m += s.c[i]; m /= s.n; for (let i = 0; i < s.n; i++) F.f[i * F.D + 2] = s.c[i] / m; return F; };
  assert.ok(!Y.lookCheck(X, idx, { feat: norm }).ok);
  // 신호(매수 때 숫자 흉내)가 미래 봉을 쓰면 잡음
  const sigLeak = (s, F, i) => ({ ...Y.snapAt(s, F, i), nx: i + 1 < s.n ? s.c[i + 1] : null });
  assert.ok(!Y.lookCheck(X, idx, { sig: sigLeak }).ok);
});

test('🔭 앱 하루 한 번 검사가 실패하면 1년 줄·1년 시험을 끔 (⚠)', () => {
  S.save(Y.YR.key, { scenes: { 'KRW-A': { n: 30, w: 60, m: 0.12, at: NOW } }, rules: { map: { pos85: { st: 'fail' } } }, leak: null });
  const eng = { ...Y.methods, cfg: { yearTest: true } };
  assert.match(eng.yrLine('KRW-A', NOW + 60e3), /1년 비슷한 장면 30번: 승률 60% · 평균 \+0.12%/);
  assert.deepEqual(eng.yrTeam('KRW-A', NOW + 60e3), { yr: { n: 30, w: 60, m: 0.12 } });
  assert.equal(eng.yrLine('KRW-A', NOW + 31 * 60e3), '', '30분 지난 계산은 안 줌');
  assert.deepEqual(Y.yrForAutopsy({}), { rules: { pos85: { st: 'fail' } } });
  S.save(Y.YR.key, { ...Y.yrState(), leak: { at: NOW, why: '특징 0' } });
  assert.equal(eng.yrLine('KRW-A', NOW + 60e3), ''); assert.deepEqual(eng.yrTeam('KRW-A', NOW + 60e3), {});
  assert.equal(Y.yrForAutopsy({}), null, '이중 시험도 끔 → 예전 그대로');
  assert.match(Y.yrCard({}, NOW), /⚠ 🔭 미래 엿보기 검사 실패/);
  assert.equal(Y.yrForAutopsy({ yearTest: false }, { rules: { map: {} } }), null);
  S.remove(Y.YR.key);
});

// ── 🧪 이중 시험 ──
const mkP = (n, f) => Array.from({ length: n }, (_, i) => ({ at: i, ...f(i) }));
test('🧪 규칙 1년 시험: 손실만 막으면 통과 · 수익을 막으면 불합격 · 한쪽 절반만 좋으면 불합격 · 표본 적으면 대기 · 못 재는 규칙', () => {
  const pos85 = A.RULES.find(r => r.id === 'pos85');
  const good = mkP(400, i => ({ net: i % 5 === 0 ? -0.5 : 0.1, netW: 0, t: { ent: { pos: i % 5 === 0 ? 95 : 40 }, sit: [] } }));
  const g = Y.yrRuleTest(pos85, good);
  assert.equal(g.st, 'pass', g.why); assert.equal(g.blocked, 80); assert.equal(g.bWinN, 0); assert.ok(g.gain > 0 && g.g1 > 0 && g.g2 > 0);
  const bad = good.map(p => (p.t.ent.pos > 85 ? { ...p, net: 0.6 } : p));
  const b = Y.yrRuleTest(pos85, bad);
  assert.equal(b.st, 'fail'); assert.match(b.why, /막은 수익 합계/);
  const half = good.map(p => (p.t.ent.pos > 85 && p.at >= 200 ? { ...p, net: 0.3 } : p));
  const h = Y.yrRuleTest(pos85, half);
  assert.equal(h.st, 'fail', JSON.stringify(h));
  assert.equal(Y.yrRuleTest(pos85, good.slice(0, 100)).st, 'wait');
  assert.equal(Y.yrRuleTest(A.RULES.find(r => r.id === 'sp012'), good).st, 'na');
  // 손절 넓힘: 넓혀서 나빠진 합계 < 나아진 합계 + 거래당 + 두 절반
  const wide = A.RULES.find(r => r.id === 'wide');
  assert.equal(Y.yrRuleTest(wide, mkP(400, i => ({ net: -0.5, netW: i % 4 === 0 ? 0.2 : -0.5, t: { ent: {}, sit: [] } }))).st, 'pass');
  assert.equal(Y.yrRuleTest(wide, mkP(400, i => ({ net: 0.3, netW: i % 4 === 0 ? -0.6 : 0.3, t: { ent: {}, sit: [] } }))).st, 'fail');
});

test('🧪 대용 매수: 실제 매수 10건이면 그 중심 근처 · 모자라면 오르는 중 흉내', () => {
  const X = colsOf(history(15, 4000, NOW, 9).slice(0, -1)), F = Y.featAll(X), cands = Y.candOf(X, F, null, 0.18);
  assert.ok(cands.length > 300);
  assert.ok(cands.every(c => Number.isFinite(c.net) && Number.isFinite(c.netW) && c.t.ent && Array.isArray(c.t.sit)));
  const trades = Array.from({ length: 12 }, (_, j) => ({ market: 'KRW-X', opened: new Date((X.t[500 + j * 200] + 15) * 60e3 + 30e3).toISOString(), at: new Date((X.t[500 + j * 200] + 40) * 60e3).toISOString() }));
  const reals = Y.realRows(X, F, trades);
  assert.equal(reals.length, 12);
  const a = Y.pickProxies(cands, reals), b = Y.pickProxies(cands, reals.slice(0, 3));
  assert.equal(a.how, 'real'); assert.equal(b.how, 'up');
  assert.ok(a.ps.length > 0 && a.ps.length < cands.length);
  assert.ok(b.ps.every(c => c.f[1] > 0 && c.f[5] > 0 && c.f[3] >= 0));
});

const T0 = Date.parse('2026-12-19T01:00:00Z');
const trades = Array.from({ length: 40 }, (_, i) => { const top = i % 4 === 0; return { at: kst(T0 + i * 3600e3), market: 'KRW-X', pct: top ? -1 : 0.2, pnl: top ? -1000 : 200, ent: { pos: top ? 95 : 40 }, sit: [] }; });
const aut = Object.fromEntries(trades.filter(t => t.pct < 0).map(t => [A.autKey(t), { at: t.at, pct: t.pct, pnl: t.pnl, main: 'chase', cs: ['chase'] }]));
test('🧪 이중 시험: 1년 불합격이면 새로 안 켬 · 켠 규칙이 불합격이면 내림 · 대기면 예전 그대로 + 표시 · ⚙ 끔은 예전과 같음', () => {
  const base = A.evalRules(trades, aut);
  assert.deepEqual(base.active, ['pos85']); assert.equal(base.tests[0].yr, undefined);
  const wait = A.evalRules(trades, aut, [], { yr: { rules: null } });
  assert.deepEqual(wait.active, ['pos85'], '1년 차트 없음 → 최근 거래 시험만');
  assert.equal(wait.tests.find(x => x.id === 'pos85').yr.st, 'wait');
  assert.equal(wait.yr, 1);
  const fail = { rules: { pos85: { st: 'fail', why: '막은 수익 합계 3% ≥ 막은 손실 합계 1%', n: 500, gain: -0.01, bWinSum: 3, bLossSum: 1 } } };
  const f1 = A.evalRules(trades, aut, [], { yr: fail });
  assert.ok(!f1.active.includes('pos85'), '새로 켤 규칙이 1년 시험 불합격');
  const f2 = A.evalRules(trades, aut, ['pos85'], { yr: fail });
  assert.ok(!f2.active.includes('pos85'), '켠 규칙이 나중에 불합격 → 내림');
  const ok = A.evalRules(trades, aut, [], { yr: { rules: { pos85: { st: 'pass', n: 500, gain: 0.05, g1: 0.04, g2: 0.06 } } } });
  assert.deepEqual(ok.active, ['pos85']);
  // 1년 차트로 못 재는 규칙은 na (예전대로)
  const na = A.evalRules(trades.map(t => ({ ...t, why: 'meetsell' })), {}, ['noMeetLoss'], { yr: { rules: {} } });
  assert.ok(na.tests.filter(x => x.id === 'noMeetLoss').every(x => x.yr.st === 'na'));
});

test('📕 틀린 수정 오답노트: 내린 규칙 숫자 · 30일 쉼 · 자리만 밀린 규칙은 안 적음 · 최근 200줄', () => {
  S.remove(N.WRONG.key);
  const old = { since: { pos85: NOW - 5 * 86400e3 }, on0: { pos85: { gain: 0.25, n: 40 } } };
  const x = { ...A.testRule(A.RULES.find(r => r.id === 'pos85'), trades.map(t => (t.ent.pos > 85 ? { ...t, pct: 1 } : t))), yr: { st: 'wait' } };
  const w = A.autWrong('pos85', x, old, NOW);
  assert.equal(w.k, 'aut:pos85'); assert.equal(w.missed, 10); assert.equal(w.missSum, 10); assert.equal(w.g0, 0.25); assert.ok(w.g1 < 0);
  assert.match(w.c, /꼭대기 추격/); assert.equal(w.on, NOW - 5 * 86400e3);
  assert.equal(A.autWrong('pos85', { ...x, pass: true }, old, NOW), null, '아직 통과 (자리만 밀림)');
  const yf = A.autWrong('pos85', { pass: true, n: 40, gain: 0.2, yr: { st: 'fail', why: '1년 앞 절반 -0.01%p', n: 600, gain: -0.02, bWinSum: 5, bLossSum: 4 } }, old, NOW);
  assert.match(yf.why, /1년 차트 시험 불합격/); assert.equal(yf.yrN, 600);
  assert.ok(N.addWrong(w, NOW));
  assert.equal(N.addWrong(w, NOW), null, '같은 줄 두 번 안 남김');
  assert.equal(N.coolUntil('aut:pos85', NOW + 29 * 86400e3), NOW + 30 * 86400e3);
  assert.equal(N.coolUntil('aut:pos85', NOW + 31 * 86400e3), 0);
  const cool = N.coolMap('aut', NOW + 86400e3);
  assert.deepEqual(cool, { pos85: NOW + 30 * 86400e3 });
  // 쉬는 동안 다시 안 켬 (켠 것은 그대로)
  const ev = A.evalRules(trades, aut, [], { cool, now: NOW + 86400e3 });
  assert.ok(!ev.active.includes('pos85')); assert.equal(ev.tests.find(t => t.id === 'pos85').cool, NOW + 30 * 86400e3);
  assert.deepEqual(A.evalRules(trades, aut, [], { cool, now: NOW + 31 * 86400e3 }).active, ['pos85'], '30일 지나면 다시 시험');
  assert.deepEqual(A.evalRules(trades, aut, ['pos85'], { cool, now: NOW + 86400e3 }).active, ['pos85']);
  // 카드 · 200줄
  const html = N.wrongCard(NOW + 86400e3);
  assert.match(html, /1년|막은 수익 거래 10건/); assert.match(html, /⏳/);
  for (let i = 0; i < 230; i++) N.addWrong({ k: `aut:x${i}`, src: 'aut', id: `x${i}` }, NOW + i);
  assert.equal(N.wrongNotes().length, N.WRONG.keep); assert.equal(N.wrongNotes()[0].id, 'x229', '최신 먼저');
  assert.ok(S.IDB_KEYS.includes(N.WRONG.key) && S.GUARD_LABEL[N.WRONG.key]);
  S.remove(N.WRONG.key);
});

test('📕 복기 수칙: 자동으로 내린 적용 수칙 → 오답노트 · 30일 동안 같은 근거 수칙 다시 안 받음', () => {
  S.remove(N.WRONG.key);
  const r = { id: 'R1', agent: 'TARO', text: '과열 코인엔 +2점 금지', row: 'sit:overheat', label: '과열', at: new Date(NOW - 86400e3).toISOString(), gap0: -0.6, droppedWhy: '전체 기록으로 다시 보니 근거가 약해짐 (차이 -0.1%p)' };
  const w = RV.rvWrong(r, { n: 30, gap: -0.1, t: -0.8 }, NOW);
  assert.equal(w.k, 'rv:TARO|sit:overheat'); assert.equal(w.g0, -0.6); assert.equal(w.g1, -0.1);
  N.addWrong(w, NOW);
  const rows = [{ id: 'sit:overheat', label: '과열', n: 30, gap: -0.9, avg: -0.5, rest: 0.4, t: -3, g1: -0.8, g2: -1 }];
  const ap = RV.applyReview({ changes: [{ action: 'add', agent: 'TARO', row: 'sit:overheat', text: '과열 코인 조심', drop_id: '' }] }, [], rows, new Date(NOW + 86400e3).toISOString());
  assert.equal(ap.applied[0][0], 'reject'); assert.match(ap.applied[0][2], /📕/);
  const ap2 = RV.applyReview({ changes: [{ action: 'add', agent: 'TARO', row: 'sit:overheat', text: '과열 코인 조심', drop_id: '' }] }, [], rows, new Date(NOW + 31 * 86400e3).toISOString());
  assert.notEqual(ap2.applied[0][0], 'reject');
  S.remove(N.WRONG.key);
});

test('💾 백업엔 1년 차트가 안 들어감 · 기록 DB 와 따로', async () => {
  assert.notEqual(C.CC.db, IDB.DB_NAME);
  assert.ok(!S.IDB_KEYS.some(k => /ptc|chart|yr/i.test(k)));
  const ls = S.backupLS(globalThis.localStorage);
  const keys = Array.from({ length: ls.length }, (_, i) => ls.key(i));
  assert.ok(!keys.some(k => /ptc|\|15\||KRW-BTC\|/.test(k)));
  // 저장소 칸 이름은 'idx' 와 '코인|분|조각' 뿐 (기록 DB 'pt' 엔 안 씀)
  const kv = C.memKV(), cc = new C.ChartCache({ kv });
  await cc.step(mockApi({ 'KRW-BTC|15': history(15, 300, NOW) }), ['KRW-BTC'], NOW);
  assert.ok([...kv.s.keys()].every(k => k === 'idx' || /^KRW-BTC\|15\|\d+$/.test(k)));
});

test('📦 v189: SW pt-v198 + 새 파일 · ⚙ yearTest 기본 켬 · 카드 · 도현 한 줄 · 점수판 yr · README', () => {
  const sw = read('app/sw.js');
  assert.match(sw, /^const V = 'pt-v228.223';$/m);
  for (const f of ['chartcache', 'yeartest', 'wrongnote']) assert.ok(sw.includes(`'js/${f}.js'`), f);
  assert.equal(S.DEFAULT_SETTINGS.yearTest, true);
  const html = read('app/index.html');
  assert.match(html, /id="yrcard"/); assert.match(html, /id="wrongcard"/); assert.match(html, /name="yearTest"/);
  const ag = read('app/js/agents.js');
  assert.match(ag, /yrP \? `\\n\$\{yrP\}` : ''\}(?:\$\{mwUser\(ctx\)\})?`, \/\/ 🤝 v180/, '도현 user 쪽 (캐시 안 되는 쪽)');
  assert.equal((ag.match(/\$\{yrP \?/g) || []).length, 3, '도현 · 🧑‍⚖️ v191 도현 빼기면 승우 (도현 대신) · 📝 v229 다인 계획');
  const en = read('app/js/engine.js');
  assert.match(en, /\.\.\.this\.yrTeam\?\.\(b\.market\)/); assert.match(en, /yr: this\.yrRules\?\.\(\)/);
  const md = read('app/README.md');
  assert.match(md, /## 📈📕🧪🔭 v189 1년 시험/); assert.match(md, /서비스 워커 `pt-v198`/); assert.match(md, /대용 매수/);
  assert.match(read('app/js/analog.js'), /o\.bm/);
});

test('🔁 엔진 틱 한 바퀴: 받기 → 🔭 검사 → 후보 비슷한 장면 → 도현 한 줄 · 점수판 yr', async () => {
  S.remove(Y.YR.key);
  const keep = { ...C.CC };
  Object.assign(C.CC, { gapMs: 0, restMs: 0, perTick: 1000 });
  try {
    const hist = { 'KRW-BTC|15': history(15, 36000, NOW, 3), 'KRW-BTC|5': history(5, 1000, NOW, 4), 'KRW-A|15': history(15, 36000, NOW, 8), 'KRW-A|5': history(5, 1000, NOW, 6) };
    const api = mockApi(hist), eng = { ...Y.methods, cfg: { yearTest: true, feePct: 0.04, slippagePct: 0.05 }, api, st: {}, yrCache: new C.ChartCache({ kv: C.memKV() }), yrTrades: () => [] };
    eng.yrSeen([{ market: 'KRW-A', sim: { stopPct: 0.8, targetPct: 1.4 } }]);
    const st = await eng.yrTick(NOW);
    assert.ok(st.look?.ok, '🔭 통과');
    assert.ok(st.scenes['KRW-A']?.n === 40 && !('ix' in st.scenes['KRW-A']));
    assert.match(eng.yrLine('KRW-A', NOW), /^📈 1년 비슷한 장면 40번/);
    assert.deepEqual(Object.keys(eng.yrTeam('KRW-A', NOW).yr), ['n', 'w', 'm']);
    assert.equal(st.rules, null, '다 받은 코인 5개 전 → 1년 시험 대기');
    assert.deepEqual(Y.yrForAutopsy(eng.cfg), { rules: null });
    assert.match(Y.yrCard(eng.cfg, NOW, eng.yrCache.usage()), /1년 시험 대기/);
    const n = api.log.length;
    await eng.yrTick(NOW + 60e3);
    assert.equal(api.log.length, n, '다 받은 뒤 1분 뒤엔 요청 없음');
  } finally { Object.assign(C.CC, keep); S.remove(Y.YR.key); }
});
