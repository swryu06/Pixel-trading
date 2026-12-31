// 🧪 v228.193 유진 1,500가지 시험 (앞기간 고르기 → 뒷기간 한 번 → 모의 비교 → 증명되면 실전) · 🎯 유진이 산 코인은 유진이 팖
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const TL = await import('../../app/js/techlanes.js');
const TR = await import('../../app/js/techrun.js');
const C = await import('../../app/js/yjcombo.js');
const V = await import('../../app/js/yjcombov.js');
const BK = await import('../../app/js/yjback.js');
const Y = await import('../../app/js/yjlearn.js');
const F = await import('../../app/js/sellfix.js');
const RF = await import('../../app/js/labrf.js');
const B = await import('../../app/js/backup.js');
const PB = await import('../../app/js/proofboard.js');
const { deskCols } = await import('../../app/js/desktech.js');
const { CB } = C;
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.parse('2026-12-01T00:00:00Z'), DAY = 864e5, NO = -32768, cost = { fee: 0.04, slip: 0.05 };
const reset = () => { mem.clear(); TR.tkReset(); C.cboReset(); BK.ybReset(); Y.ylReset(); F.sfThReset(); RF.rfReset?.(); RF.rfArm?.(null); delete globalThis.ptSrv; };
const colsOf = (px, t0 = T0) => deskCols(px.map((p, i) => ({ t: t0 + i * 60e3, open: i ? px[i - 1] : p, high: Math.max(p, i ? px[i - 1] : p) * 1.0003, low: Math.min(p, i ? px[i - 1] : p) * 0.9997, close: p, value: 1e6 })), 1);
const drain = g => { let r = g.next(); while (!r.done) r = g.next(); return r.value; };
const comboOf = o => C.cboFix({ sl: 0.5, t: 2, mm: 30, v: 'A', f: '', at: T0, ...o });
function rng(seed) { let x = seed; return () => ((x = (x * 16807) % 2147483647) / 2147483647); }

test('격자: 파는 규칙 150가지 × 조건 10가지 = 1,500 · 목표는 손절 이상 · 상한 +1.5%', () => {
  assert.equal(C.CB_EXITS.length * (CB.flt + 1), 1500);
  assert.equal(new Set(C.CB_EXITS.map(x => C.cboId(x))).size, 150, '겹치는 것 없음');
  for (const x of C.CB_EXITS) { const g = C.cboTg(x.t, x.sl); assert.ok(g >= x.sl && g <= 1.5, `${x.sl}/${x.t} → ${g}`); }
});

test('숫자만: 격자에 없는 저장값·코드 같은 조건은 버림', () => {
  reset();
  assert.ok(comboOf());
  for (const bad of [{ sl: 3 }, { sl: 0 }, { t: 9 }, { mm: 600 }, { v: 'C' }, { f: 'alert(1)' }, { f: 'rsi>=x' }, { f: 'zzz>=1' }, { f: 'sp2' }]) assert.equal(comboOf(bad), null, JSON.stringify(bad));
  assert.ok(comboOf({ f: 'rsi>=70' })); assert.ok(comboOf({ f: 'hi02' }));
  S.save(CB.key, { L: { dipx: comboOf(), [TL.BAR_IDS[0]]: { ...comboOf(), sl: 5 }, [TL.BAR_IDS[1]]: comboOf() }, c: 'x', pr: [1, null], lr: {} }); C.cboReset();
  const s = C.cboLoad(); assert.deepEqual(Object.keys(s.L), [TL.BAR_IDS[1]]); assert.deepEqual(s.pr, []); assert.deepEqual(s.lr, []);
});

test('계획: 손실 한도보다 넓으면 안 삼 · 흔들림이 크면 안 삼 · 목표는 넓혀진 손절 이상', () => {
  const o = { fam: 'dip', px: 100000, seen: 0, atr: 0.1, cap: 1.5, cost, rq: 0.18 };
  const a = C.cboPlan(comboOf(), o); assert.equal(a.no, ''); assert.ok(a.plan.sl >= 0.5 && a.plan.tg >= a.plan.sl && a.plan.mm === 30);
  assert.ok(C.cboPlan(comboOf({ sl: 1 }), { ...o, cap: 0.6 }).no, '한도 0.6% 에 손절 1% 는 안 삼');
  assert.equal(C.cboPlan(comboOf(), { ...o, atr: 3 }).kind, 'vol');
});

test('손해 본 매매 공부 연결: 손실에 많던 조건이 먼저 · 뒷기간 노트는 안 봄 · 노트가 적으면 고정 순서', () => {
  const base = C.cboFilters('dip'); assert.equal(base.length, CB.flt);
  const n = (d, f, a) => ({ d, f, a, c: a, G: 'tk:dip' });
  const N = [...Array.from({ length: 20 }, () => n(-0.5, { rsi: 90, h: 7 }, T0)), ...Array.from({ length: 20 }, () => n(0.5, { rsi: 50, h: 7 }, T0))];
  assert.deepEqual(C.cboFilters('dip', N, ['rsi>=80']).slice(0, 2), ['rsi70', 'rsi>=80'], 'RSI 조건이 맨 앞');
  assert.deepEqual(C.cboFilters('dip', N, [], T0 - 1), base, '나눈 때 뒤 노트는 안 씀');
});

// 줄 만들기: good 조합만 이김 (나머지 짐) · back: 뒷기간 good 값
const GOOD = C.CB_EXITS.findIndex(x => x.sl === 0.5 && x.t === 2 && x.mm === 30 && x.v === 'A');
function rows({ coins = 12, days = 14, per = 2, front = 300, back = 300, cur = -100, seed = 7, rand = false } = {}) {
  const r = rng(seed), out = [];
  for (let c = 0; c < coins; c++) for (let d = 0; d < days; d++) for (let k = 0; k < per; k++) {
    const a = T0 + d * DAY + (k * 9 + 1) * 3600e3 + c * 60e3, y = new Int16Array(151);
    for (let e = 0; e < 150; e++) y[e] = Math.round((r() - (rand ? 0.55 : 0.7)) * 1000);
    if (!rand) y[GOOD] = Math.round((d < days * 0.65 ? front : back) + (r() - 0.5) * 200);
    y[150] = cur; out.push({ a, m: `C${c}`, f: { rsi: 40 + r() * 40, h: 5 }, y });
  }
  return out;
}
const N1 = TL.BAR_IDS[0];
async function round(rs, o = {}) { const M = C.cboBegin('k' + Math.random()); const cs = [...new Set(rs.map(r => r.m))]; for (const m of cs) { M.tmp = { [N1]: rs.filter(r => r.m === m) }; C.cboCoin(m); } const said = []; const r = await C.cboRound(o.total ?? cs.length, { now: o.now ?? T0 + 14 * DAY, notes: [], say: t => said.push(t) }); return { ...r, said }; }

test('앞기간에서 고르고 뒷기간에서 한 번: 진짜는 모의 비교로 · 앞에서만 좋던 것(운)은 떨어짐', async () => {
  reset();
  const ok = await round(rows()); assert.equal(ok.ok, true, JSON.stringify(ok)); assert.equal(ok.b, 1);
  const c = C.cboLoad().c[N1]; assert.equal(c.sl, 0.5); assert.equal(c.t, 2); assert.equal(c.mm, 30); assert.equal(c.v, 'A');
  assert.deepEqual(C.cboLoad().L, {}, '바로 실전 아님'); assert.match(ok.said[0], /모의 비교 시작/);
  reset(); const luck = await round(rows({ back: -300 })); assert.equal(luck.f, 1); assert.equal(luck.b, 0, '뒷기간에서 떨어짐'); assert.deepEqual(C.cboLoad().c, {});
  reset(); const worse = await round(rows({ cur: 600 })); assert.equal(worse.b, 0, '지금 규칙보다 못하면 안 올림');
});

test('무작위 매매 (진짜 실력 없음) 20판: 뒷기간까지 통과하는 일이 드묾', async () => {
  let pass = 0; for (let i = 0; i < 20; i++) { reset(); const r = await round(rows({ rand: true, seed: 100 + i * 37 })); pass += r.b; }
  assert.ok(pass <= 1, `통과 ${pass}`);
});

test('뒷기간은 다시 안 씀 · 봉을 덜 받으면 시험 안 함', async () => {
  reset(); await round(rows()); const used = C.cboLoad().used; assert.ok(used > T0 + 13 * DAY);
  const again = await round(rows()); assert.equal(again.ok, false); assert.match(again.err, /뒷기간/);
  reset(); const few = await round(rows(), { total: 40 }); assert.equal(few.ok, false); assert.match(few.err, /덜 받아/); assert.equal(C.cboLoad().at, 0, '내일 다시');
});

test('때: 서버 페이지만 · 일주일에 한 번 · 못 하면 다음 날 · ⚙ 끔이면 안 함', () => {
  reset(); const now = T0, cfg = {};
  assert.equal(C.cboDue(cfg, now), false, '폰은 안 함'); globalThis.ptSrv = {};
  assert.equal(C.cboDue(cfg, now), true); assert.equal(C.cboDue({ yjCombo: 'off' }, now), false);
  const s = C.cboLoad(); s.tryAt = now; assert.equal(C.cboDue(cfg, now + 3600e3), false); assert.equal(C.cboDue(cfg, now + 21 * 3600e3), true);
  s.at = now; assert.equal(C.cboDue(cfg, now + 6 * DAY), false); assert.equal(C.cboDue(cfg, now + 7 * DAY), true);
  const st = { ph: 'done', fullAt: now, incDay: Y.kstDay(now) }; assert.equal(BK.ybDue(st, now), ''); assert.equal(BK.ybDue(st, now, true), 'lab'); assert.equal(BK.ybDue({ ...st, fullAt: 0 }, now, true), 'full');
  delete globalThis.ptSrv;
});

test('과거 시험 줄 = 같은 체결 흉내 (tkSim) · 60분 뒤 봉이 없으면 안 셈', () => {
  reset(); const r = rng(5); let p = 100000; const px = Array.from({ length: 300 }, () => (p *= 1 + (r() - 0.5) * 0.003)), St = colsOf(px), id = N1;
  const M = C.cboBegin('a'); const j = 150, e = St.c[j], o = { id, m: 'A', a: 1, f: {}, cost, cap: 1.5, rq: 0.18, cur: { plan: { sl: 0.6, tg: 1, mm: 20 }, v: 'A' } };
  assert.equal(C.cboTake(St, St.n - 30, St.c[St.n - 30], o), false, '끝 봉');
  assert.equal(C.cboTake(St, j, e, o), true); const y = M.tmp[id][0].y;
  const d = TL.tkSim(St, j + 1, e, o.cur.plan, 'A', cost); assert.equal(y[150], Math.round(d.d * 1000));
  assert.ok([...y.subarray(0, 150)].some(v => v !== NO));
});

const mkRows = (n, { id = N1, cid, d = 0.4, cur = -0.1, days = 5 }) => Array.from({ length: n }, (_, i) => [Math.round((T0 + (i % days) * DAY + i * 60e3) / 60e3), `C${i % 9}`, id, cid, cur, d + ((i % 5) - 2) * 0.05, 1]);
test('모의 비교: 30번 전엔 실전 아님 → 증명되면 실전 절반 → 20번 + 면 원래 크기 → 최근 15번 손해면 되돌림', () => {
  reset(); const s = C.cboLoad(), c = comboOf(), cfg = {}, now = T0 + 6 * DAY; s.c[N1] = c;
  s.pr = mkRows(20, { cid: c.id }); C.cboJudge(cfg, now); assert.equal(C.cboLive(cfg, N1), null);
  s.pr = mkRows(40, { cid: c.id, days: 2 }); C.cboJudge(cfg, now); assert.equal(C.cboLive(cfg, N1), null, '3일 전');
  s.pr = mkRows(60, { cid: c.id, d: 0.4, cur: 0.8 }); C.cboJudge(cfg, now); assert.equal(C.cboLive(cfg, N1), null, '지금 규칙이 더 나음');
  s.pr = mkRows(60, { cid: c.id }); C.cboJudge({ yjCombo: 'shadow' }, now); assert.deepEqual(s.L, {}, '⚙ 기록만이면 실전 안 켬');
  const said = []; C.cboJudge(cfg, now, s, t => said.push(t)); assert.equal(C.cboLive(cfg, N1)?.id, c.id, said.join()); assert.match(said[0], /증명됨/);
  assert.equal(C.cboLive({ yjCombo: 'off' }, N1), null); assert.equal(C.cboK(N1), 0.5);
  const lr = (n, d) => Array.from({ length: n }, (_, i) => [Math.round(now / 60e3) + i + 1, 'A', N1, c.id, d]);
  s.lr = lr(20, 0.2); assert.equal(C.cboK(N1), 1); C.cboJudge(cfg, now + DAY); assert.ok(s.L[N1]);
  s.lr = [...lr(20, 0.2), ...lr(15, -0.3)]; C.cboJudge(cfg, now + DAY); assert.equal(s.L[N1], undefined); assert.ok(s.bad[`${N1}|${c.id}`], '한 달은 다시 안 씀');
});
test('모의 비교 90번에도 증명 못 하면 버림', () => {
  reset(); const s = C.cboLoad(), c = comboOf(); s.c[N1] = c; s.pr = mkRows(95, { cid: c.id, d: -0.1, cur: 0 }); C.cboJudge({}, T0 + 6 * DAY); assert.deepEqual(s.c, {}); assert.deepEqual(s.L, {});
});

// ── 실전 사기
const M = 'KRW-SOL';
function eng0(cfg = {}) {
  const calls = [];
  return { calls, eng: { cfg: { mode: 'dry', techLanes: 'live', feePct: 0.04, slippagePct: 0.05, capitalKRW: 1e6, riskPerTradePct: 1, maxPositionPct: 30, ...cfg }, st: { positions: [], day: { trades: 0 } }, prices: {}, names: {}, ph: () => ({ phase: 'trade' }), ui: { say: () => {}, deskSig: () => {} }, broker: { live: false }, log: t => calls.push(['log', t]), codeBuy: async (a, now, on) => { calls.push(['buy', a]); on?.(); return { pos: { id: 'n' } }; } } };
}
const dipId = TL.TECH.find(t => t.fam === 'dip' && TL.BAR_IDS.includes(t.id)).id;
async function buy(cfg, live) {
  const g = TR.tkLoad(), { eng, calls } = eng0(cfg), r = rng(3); let p = 100000;
  const St = colsOf(Array.from({ length: 120 }, () => (p *= 1 + (r() - 0.5) * 0.0008))), at = (St.t[St.n - 1] + 1) * 60e3, e = St.c[St.n - 1];
  if (live) C.cboLoad().L[dipId] = live;
  const R = { U: [M], ob: { [M]: { bid: e, ask: e * 1.0002, sp: 0.02, at, depth: 1e9, bd: 1e9, tk: 10 } }, famAt: {}, coinAt: {}, B: { [M]: { S: St } } };
  const res = await TR.tkTry(eng, g, R, { id: dipId, m: M, at, e, c: e, why: 'x' }, at + 1000);
  return { res, buy: calls.find(c => c[0] === 'buy')?.[1], calls };
}
test('실전 사기: 증명된 숫자로 · 크기 절반 · lb 표시 · ⚙ 끔이면 예전 그대로', async () => {
  reset(); const old = (await buy({})).buy; assert.ok(old); assert.equal(old.lab, undefined);
  reset(); const c = comboOf({ sl: 0.8, t: 1, mm: 60, v: old.extra({ price: 100000, entry: 100000 }).tk.v }), n = await buy({}, c); assert.ok(n.buy, JSON.stringify(n)); assert.equal(n.buy.lab, 1);
  assert.equal(n.buy.stopPct, 0.8); assert.equal(n.buy.targetPct, C.cboTg(1, 0.8)); assert.ok(n.buy.sizeK <= old.sizeK * 0.5 + 1e-9, `${n.buy.sizeK} vs ${old.sizeK}`);
  const x = n.buy.extra({ price: 100000, entry: 100000 }); assert.equal(x.tk.lb, c.id); assert.equal(x.tk.mm, 60); assert.equal(x.tk.v, c.v); assert.ok(!x.tk.w && !x.tk.tt);
  reset(); const off = (await buy({ yjCombo: 'off' }, c)).buy; assert.equal(off.lab, undefined); assert.equal(off.stopPct, old.stopPct); assert.equal(off.sizeK, old.sizeK);
  reset(); const sk = await buy({}, comboOf({ f: 'h>=0' })); assert.equal(sk.buy, undefined); assert.equal(sk.res.no, 'cbo', '안 살 조건');
  assert.ok(C.cboSkip(comboOf({ f: 'btcN' }), { rsi: 50 }), 'BTC 값을 못 읽으면 안 삼'); assert.ok(C.cboSkip(comboOf({ f: 'btcN' }), null));
});

// ── 유진이 산 코인은 유진이
const pos = o => ({ id: 'p', market: M, name: '솔라나', via: 'tk:x', mode: 'live', entry: 1000, stop: 994, initStop: 994, target: 1009, openedAt: T0, qty: 1, cost: 1000, ...o });
test('유진 코인 이익 잠금: 지훈 증명만으론 안 올림 · 유진 기록으로 증명돼야 · 🧪 새 규칙 보유는 끔', () => {
  reset(); const cfg = { profitLock: 'shadow' }, y = { via: 'tk:x' }, d = { via: 'desk' }, m = { via: 'meet' };
  S.save(F.SF.key, { ...F.sfLoad(), pro: 1 }); F.sfThReset();
  assert.equal(F.sfEffPos(cfg, m), 'live'); assert.equal(F.sfEffPos(cfg, y), 'shadow'); assert.equal(F.sfEffPos(cfg, d), 'shadow');
  S.save(F.SF.key, { ...F.sfLoad(), proY: 1 }); F.sfThReset();
  assert.equal(F.sfEffPos(cfg, y), 'live'); assert.equal(F.sfEffPos(cfg, { via: 'tk:x', tk: { lb: 'z' } }), 'off');
  assert.match(F.sfLine(pos({ stop: 1003 }), 'lock', 1006) || '', /유진/); assert.match(F.sfLine(pos({ via: 'meet', stop: 1003 }), 'lock', 1006) || '', /지훈/);
  // 증명은 따로
  reset(); const row = (i, y) => ({ at: T0 + (i % 6) * DAY + i * 1e3, d: 0.3 + (i % 3) * 0.1, m: `C${i}`, ...(y ? { y: 1 } : {}) }), v = F.sfLoad();
  v.rows = Array.from({ length: 40 }, (_, i) => row(i, 1)); assert.equal(F.sfProve(v, T0 + 9 * DAY), null, '유진 줄은 지훈 증명에 안 셈'); assert.ok(F.sfProve(v, T0 + 9 * DAY, 1)); assert.ok(v.proY > 0 && !v.pro);
  v.rows.push(...Array.from({ length: 20 }, (_, i) => ({ lv: 1, y: 1, at: T0 + 10 * DAY + i, d: -0.2 }))); assert.ok(F.sfReviewY(v, T0 + 11 * DAY)); assert.equal(v.proY, 0);
});

test('등록: 설정·백업·현황판·서비스 워커 · 카드 칸은 서버 → 폰 왕복 · 잠근 파일은 안 건드림', () => {
  assert.equal(S.DEFAULT_SETTINGS.yjCombo, 'auto'); assert.equal(S.cbFixS({ yjCombo: 'zz' }).yjCombo, 'auto'); assert.equal(S.cbFixS({ yjCombo: 'off' }).yjCombo, 'off');
  assert.ok(B.LEVER_KEYS.includes(CB.key)); assert.match(read('app/sw.js'), /'js\/yjcombo\.js', 'js\/yjcombov\.js'/); assert.match(read('app/index.html'), /name="yjCombo"/);
  reset(); const v = V.cboIn(JSON.parse(JSON.stringify(C.cboView({}, T0)))); assert.match(V.cboLine(v), /서버에서만/); assert.equal(V.cboIn('x'), null);
  assert.ok(!/[<>]/.test(V.cboLine(V.cboIn({ md: 'auto', rd: 1, l: [['<b>x', 1, 2, 3]], e: '<i>' }))));
  for (const f of ['engine.js', 'broker.js', 'notify.js', 'exitx.js', 'labhr.js', 'sellmeet.js', 'labeh.js']) assert.doesNotMatch(read('app/js/' + f), /yjcombo/);
  assert.ok(PB);
});
