// 📐 v228.121 급등 추격 막기 (19:55 빅타임 사고: 📊 체결 매수 우위 급증이 급등 순간 8원에 사서 1분 만에 손절 · 손절선보다 0.34% 아래 체결 → −1.84R)
//  호가 계열 되돌림 · 흔들림 검사 · 급등 밀림 + 🧭 복기 문구 (이긴 추적 손절은 복기 안 함 · 이름 겹침)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const TL = await import('../../app/js/techlanes.js');
const TR = await import('../../app/js/techrun.js');
const TB = await import('../../app/js/tkbrk.js');
const Y = await import('../../app/js/yjlearn.js');
const { deskCols } = await import('../../app/js/desktech.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const { FAM } = TL;
const T0 = Date.parse('2026-12-20T00:00:00Z');
const cost = { fee: 0.04, slip: 0.05 }, RTC = 0.18;

const flat = (n, px = 1000, rng = 0.0006) => Array.from({ length: n }, () => ({ o: px, h: px * (1 + rng / 2), l: px * (1 - rng / 2), c: px, v: 1e6 }));
const raw = bars => bars.map((b, i) => ({ t: T0 + i * 60e3, open: b.o, high: b.h, low: b.l, close: b.c, value: b.v ?? 1e6 }));
const colsOf = bars => deskCols(raw(bars), 1);
function fakeEng(o = {}) {
  const calls = [];
  const eng = {
    cfg: { mode: 'dry', techLanes: 'live', feePct: 0.04, slippagePct: 0.05, capitalKRW: 1e6, riskPerTradePct: 1, maxPositionPct: 30, ...(o.cfg || {}) }, st: { positions: [], day: { trades: 0 } }, prices: {}, names: {},
    api: { candles: async () => [], orderbook: async () => [], ticks: async () => [] },
    ph: () => ({ phase: 'trade' }), ui: { say: (w, t) => calls.push(['say', w, t]), deskSig: () => {} }, broker: { live: false }, log: t => calls.push(['log', t]),
    codeBuy: async (a, now, onBuy) => { calls.push(['buy', a]); onBuy?.(); return { pos: { id: 'n' } }; },
  };
  return { eng, calls };
}
const obOk = (o = {}) => ({ 'KRW-A': { bid: 1000, ask: 1000.5, sp: 0.05, at: T0, depth: 1e8, bd: 1e8, ...o } });

// 신호 봉 (급등 양봉 1000 → 1006 · 기준선 = 몸통 가운데 1003) 뒤에 봉을 붙여 대기 판정
function armed(extra) {
  mem.clear(); TR.tkReset();
  const g = TR.tkLoad(), R = TR.tkRt(), m = 'KRW-A';
  const b = flat(60); b.push({ o: 1000, h: 1006.5, l: 1000, c: 1006, v: 9e6 });
  const S0 = colsOf(b), i0 = S0.n - 1, at = S0.t[i0] * 60e3 + 30e3; // 신호는 그 1분 안에 (체결 매수 우위 급증)
  const ok = TR.tkBkArm(g, R, { id: 'flow', m, at, e: 1005, why: '1분 매수 체결 93% · 금액 ×8.59', sv: 8.59 }, at, cost);
  const out = extra ? TR.tkRtResolve(g, R, m, colsOf([...b, ...extra]), at + (extra.length + 1) * 60e3) : [];
  return { g, R, ok, out, ref: TB.tkBkRef(S0, i0) };
}

test('① 호가 계열(flow · wall) 신호 때 안 삼 → 되돌림 대기 · 기준선(신호 봉 몸통 가운데)까지 내려와 양봉 마감 → 삼 · 예전 방식은 그림자 비교만', async () => {
  assert.ok(TB.isBook('flow') && TB.isBook('wall') && TB.isRt('flow') && TB.isRt('box') && !TB.isRt('rsi'));
  assert.equal(TB.tkBkRef(colsOf([{ o: 1000, h: 1007, l: 999, c: 1006 }]), 0), 1003, '양봉: (시가 + 종가) ÷ 2');
  assert.equal(TB.tkBkRef(colsOf([{ o: 1006, h: 1007, l: 999, c: 1000 }]), 0), 1000, '음봉: 종가');
  // 걸기: 매수 신호 없음 · 대기 · 예전(신호 때 삼) 그림자 줄만
  const a = armed();
  assert.equal(a.ok, true); assert.equal(a.ref, 1003);
  assert.ok(a.R.pend.some(p => p.id === 'flow' && p.bk === 1 && p.sv === 8.59), JSON.stringify(a.R.pend));
  assert.equal(a.R.sig.length, 0, '신호 때 매수 신호 없음');
  assert.ok(a.R.sims.length && a.R.sims.every(q => q.o === 1), '예전 방식은 비교 줄');
  // 실전: 되돌림 없는 체결 신호는 안 삼
  const { eng, calls } = fakeEng();
  const r0 = await TR.tkTry(eng, a.g, { U: ['KRW-A'], ob: obOk(), famAt: {}, coinAt: {}, B: {} }, { id: 'flow', m: 'KRW-A', at: T0, e: 1000, c: 1000, why: 'x' }, T0 + 1000);
  assert.match(r0.no, /호가·체결 신호 때는 안 삼/); assert.ok(!calls.some(c => c[0] === 'buy'));
  // 성공: 저가 1003.5 (기준선 +0.05%) · 마감 1005 양봉
  const b = armed([{ o: 1004, h: 1005.5, l: 1003.5, c: 1005 }]);
  assert.equal(b.out[0]?.k, 'buy'); assert.equal(b.R.pend.length, 0);
  const s = b.R.sig[0]; assert.ok(s && s.rt.line === 1003 && s.rt.lo === 1003.5 && s.sv === 8.59, JSON.stringify(s));
  assert.match(s.why, /신호 봉 가운데 되돌림 확인/);
  assert.ok(b.g.rt.some(e => e[0] === 'flow' && e[1] === 'buy'));
  // 되돌림 신호는 삼 (손절 = 되돌림 저가 − 1호가 · 기준선 − 평소 손절 중 좁은 쪽 · 0.3%↑)
  const { eng: e2, calls: c2 } = fakeEng();
  const r1 = await TR.tkTry(e2, TR.tkLoad(), { U: ['KRW-A'], ob: obOk({ bid: 1005, ask: 1005.5, at: s.at }), famAt: {}, coinAt: {}, B: {} }, { ...s, sv: 2 }, s.at + 1000);
  assert.ok(r1.pos, JSON.stringify(r1)); const o = c2.find(c => c[0] === 'buy')[1];
  assert.ok(o.stopPct >= 0.3 && o.stopPct <= FAM.book.sl, String(o.stopPct)); assert.equal(o.extra({ cost: 1e4, avg: 1005 }).tk.rt, 1);
});

test('① 호가 계열 대기 취소: 달아남(+0.6%) · 기준선 × 0.997 아래 마감 · 3봉 지남 · 📐 카드 줄', () => {
  assert.equal(armed([{ o: 1008, h: 1013, l: 1008, c: 1013 }]).out[0]?.k, 'run', '안 내려오고 신호 봉 마감(1006) +0.6%↑ → 놓침');
  const up = armed([{ o: 1007, h: 1010, l: 1007, c: 1010 }]); assert.equal(up.out.length, 0, '기준선 +0.6% 위지만 신호 봉 마감 +0.6% 아래 → 아직 대기 (큰 봉 다음 봉에서 바로 놓침 아님)'); assert.equal(up.R.pend.length, 1);
  assert.equal(TB.tkRtScan(colsOf([{ o: 1000, h: 1006.5, l: 1000, c: 1006 }, { o: 1007, h: 1010, l: 1007, c: 1010 }]), 0, 1003).k, 'run', '돌파(runRef 없음)는 예전대로 선 기준');
  assert.equal(armed([{ o: 1004, h: 1004, l: 995, c: 999 }]).out[0]?.k, 'fail', '1003 × 0.997 아래 마감 → 실패');
  const hover = { o: 1006, h: 1007, l: 1005.5, c: 1006.5 };
  const w = armed([hover, hover]); assert.equal(w.out.length, 0); assert.equal(w.R.pend.length, 1, '2봉은 아직 대기');
  const x = armed([hover, hover, hover]); assert.equal(x.out[0]?.k, 'exp', '3봉 지남 → 놓침');
  // 📐 카드: 호가 묶음도 되돌림 줄
  const bx = TR.tkBx({ __tk: { pend: [] }, st: { day: {} } }, x.g, T0 + 864e5);
  assert.deepEqual(bx.rt.flow, [0, 0, 1, 0]);
  const v = TL.tkIn(TL.tkSum({ techLanes: 'live' }, {}, [], [], T0 + 864e5, null, null, null, bx));
  assert.deepEqual(v.b.rt.flow, [0, 0, 1, 0]);
  const h = TL.tkHtml(v); assert.match(h, /호가·체결은 신호 때 안 사고 1~3분 안에 신호 봉 몸통 가운데/); assert.match(h, /체결 매수 우위 급증: 되돌림 대기 0 · 성공 0 · 놓침 1 · 실패 0/);
  // 엔진: 벽·체결 신호는 tkBkArm 으로 (addSig 로 바로 사지 않음)
  const src = read('app/js/techrun.js');
  assert.match(src, /tkBkArm\(g, R, \{ id: 'wall'/); assert.match(src, /tkBkArm\(g, R, \{ id: 'flow'/);
  assert.doesNotMatch(src, /addSig\(R, \{ id: '(wall|flow)'/);
});

// 흔들리는 봉 (참 범위 h − l = px × rng)
const wobS = (rng, px = 1000) => colsOf(flat(40, px, rng));
test('② 흔들림 검사: 손절 < 1분 ATR × 2 → 손절 넓히고 크기 줄임 (손절까지 잃는 돈(원) 그대로 · 목표 상한 안)', async () => {
  const S = wobS(0.004); assert.ok(Math.abs(TB.tkAtrPct(S) - 0.4) < 1e-6, String(TB.tkAtrPct(S)));
  assert.equal(TB.tkAtrPct(colsOf(flat(10))), null, '봉 모자라면 모름');
  assert.equal(TB.tkVolCap(FAM.book.sl), 1); assert.equal(TB.tkVolCap(FAM.brk.sl), 1.2); assert.equal(TB.tkVolCap(0.8), 1.2, '1.2% 위로는 안 감');
  const plan = { tg: 1, sl: 0.5, mm: 25 };
  const v = TB.tkVolPlan(plan, 0.4, 1, RTC);
  assert.equal(v.no, ''); assert.equal(v.plan.sl, 0.8); assert.equal(v.plan.sl0, 0.5); assert.equal(v.plan.vw, 1);
  assert.ok(v.plan.tg >= 2 * v.plan.sl - 1e-9 && v.plan.tg <= TB.tkTgHi(v.plan.sl) + 1e-9, JSON.stringify(v.plan));
  const base = 100000; assert.ok(Math.abs(base * v.k * (v.plan.sl + RTC) - base * (plan.sl + RTC)) < 1e-6, '잃는 돈 그대로');
  assert.deepEqual(TB.tkVolPlan(plan, 0.2, 1, RTC).plan, plan, '손절 ≥ ATR × 2 면 그대로'); assert.equal(TB.tkVolPlan(plan, 0.2, 1, RTC).k, 1);
  assert.equal(TB.tkVolPlan(plan, null, 1, RTC).k, 1, 'ATR 모르면 그대로');
  // tkTry: codeBuy 크기 계산은 원래 손절 · 크기 × k · 실제 손절선은 넓힌 값 · 오늘 넓혀 삼 셈
  mem.clear(); TR.tkReset();
  const { eng, calls } = fakeEng();
  const r = await TR.tkTry(eng, TR.tkLoad(), { U: ['KRW-A'], ob: obOk(), famAt: {}, coinAt: {}, B: { 'KRW-A': { S } } }, { id: 'rsi', m: 'KRW-A', at: T0, e: 1000, c: 1000, why: 'y', sv: 1 }, T0 + 1000);
  assert.ok(r.pos); const o = calls.find(c => c[0] === 'buy')[1];
  assert.equal(o.stopPct, 0.5, 'codeBuy 크기 계산은 원래 손절 (두 번 안 줄임)');
  const k = (0.5 + RTC) / (0.8 + RTC); assert.ok(Math.abs(o.sizeK - 0.0625 * k) < 1e-6, String(o.sizeK));
  const x = o.extra({ cost: 1e4, avg: 1000 }); assert.ok(Math.abs(x.stop - 992) < 1e-9 && Math.abs(x.initStop - 992) < 1e-9, '손절선 −0.8%'); assert.equal(x.tk.vw, 0.5);
  assert.ok(o.targetPct >= 0.8 - 1e-9 && o.targetPct <= 1.0 + 1e-9, String(o.targetPct)); /* 🎯 v228.125 ① 목표 가깝게: 넓힌 손절 × 1 ~ 1.0% (예전 손절 × 2 바닥 안 씀) */ assert.match(o.thesis, /흔들림 손절 −0\.8%/);
  assert.ok(calls.some(c => c[0] === 'say' && /흔들림 0\.4% → 손절 −0\.5→−0\.8%/.test(c[2])));
  assert.equal(eng.st.day.tkVw, 1);
});

test('② 흔들림 검사: 넓혀야 할 손절이 한도를 넘으면 안 삼 (vol · 기술마다 오늘 셈 · 📐 카드)', async () => {
  const v = TB.tkVolPlan({ tg: 1, sl: 0.5, mm: 25 }, 0.6, 1, RTC); assert.match(v.no, /^vol: 1분 흔들림 0\.6% → 손절 1\.2% 필요 > 한도 1%/);
  mem.clear(); TR.tkReset();
  const { eng, calls } = fakeEng();
  const R = { U: ['KRW-A'], ob: obOk(), famAt: {}, coinAt: {}, B: { 'KRW-A': { S: wobS(0.006) } } };
  const r = await TR.tkTry(eng, TR.tkLoad(), R, { id: 'rsi', m: 'KRW-A', at: T0, e: 1000, c: 1000, why: 'y' }, T0 + 1000);
  assert.equal(r.no, 'vol'); assert.match(r.why, /^vol:/); assert.ok(!calls.some(c => c[0] === 'buy'));
  assert.equal(eng.st.day.tkVol, 1); assert.deepEqual(eng.st.day.tkVolBy, { rsi: 1 });
  // 돌파 묶음은 한도 1.2% → 같은 흔들림(0.6%)이면 1.2% 로 넓혀 삼
  const { eng: e2, calls: c2 } = fakeEng();
  const r2 = await TR.tkTry(e2, TR.tkLoad(), { ...R, famAt: {} }, { id: 'vol', m: 'KRW-A', at: T0, e: 1000, c: 1000, why: 'x', rt: { line: 999, lo: 999.5 } }, T0 + 1000);
  assert.ok(r2.pos); assert.ok(Math.abs(c2.find(c => c[0] === 'buy')[1].extra({ cost: 1e4, avg: 1000 }).stop - 988) < 1e-9);
  // 📐 카드
  const bx = TR.tkBx(eng, TR.tkLoad(), T0); assert.deepEqual(bx.vo, { n: 1, by: { rsi: 1 } });
  const sv = TL.tkSlim(TL.tkIn(TL.tkSum({ techLanes: 'live' }, {}, [], [], T0, null, null, null, bx))); assert.equal(sv.b.vo.n, 1);
  const h = TL.tkHtml(TL.tkIn(sv)); assert.match(h, /흔들림 검사/); assert.match(h, /한도 넘어 안 삼 <b>1건<\/b>/); assert.match(h, /흔들림으로 안 삼: RSI 과매도 반등 1/);
});

test('③ 급등 밀림: 신호 봉 거래 ×5↑ → 예상 밀림 0.25%↑ (크기만 · 손절 안 넓힘) · 급등 아니면 그대로', async () => {
  assert.equal(TB.tkSurgeSlip(0, 8.59), 0.25); assert.equal(TB.tkSurgeSlip(0.3, 6), 0.3, '기록이 더 크면 기록'); assert.equal(TB.tkSurgeSlip(0.1, 4.9), 0.1); assert.equal(TB.tkSurgeSlip(0, undefined), 0);
  const now = T0 + 600e3, old = Array.from({ length: 10 }, (_, k) => ({ t: now - 100e3 - k * 20e3, p: 100, v: 2e5, buy: true })), hot = Array.from({ length: 10 }, (_, k) => ({ t: now - k * 5e3, p: 100 + (10 - k) * 0.01, v: 1e6, buy: true }));
  const fx = TL.flowOf([...old, ...hot], now); assert.ok(fx && fx.x >= 5, JSON.stringify(fx));
  // 급등: 크기 × (손절 + 왕복) ÷ (손절 + 0.25 + 왕복) · 손절 그대로
  mem.clear(); TR.tkReset();
  const { eng, calls } = fakeEng();
  const r = await TR.tkTry(eng, TR.tkLoad(), { U: ['KRW-A'], ob: obOk(), famAt: {}, coinAt: {}, B: {} }, { id: 'rsi', m: 'KRW-A', at: T0, e: 1000, c: 1000, why: 'y', sv: 8.59 }, T0 + 1000);
  assert.ok(r.pos); const o = calls.find(c => c[0] === 'buy')[1];
  assert.equal(o.stopPct, FAM.dip.sl, '손절 안 넓힘'); assert.ok(Math.abs(o.extra({ cost: 1e4, avg: 1000 }).stop - 995) < 1e-9);
  assert.ok(Math.abs(o.sizeK - 0.0625 * (0.5 + RTC) / (0.5 + 0.25 + RTC)) < 1e-6, String(o.sizeK));
  assert.equal(o.extra({ cost: 1e4, avg: 1000 }).tk.sx, 1);
  assert.ok(calls.some(c => c[0] === 'say' && /급등 예상 밀림 0\.25%/.test(c[2])));
  // 급등 아님: 예전 크기 그대로
  const { eng: e2, calls: c2 } = fakeEng();
  await TR.tkTry(e2, TR.tkLoad(), { U: ['KRW-A'], ob: obOk(), famAt: {}, coinAt: {}, B: {} }, { id: 'rsi', m: 'KRW-A', at: T0, e: 1000, c: 1000, why: 'y', sv: 3 }, T0 + 1000);
  const b = c2.find(c => c[0] === 'buy')[1]; assert.equal(b.sizeK, 0.0625); assert.equal(b.stopPct, FAM.dip.sl); assert.equal(b.extra({ cost: 1e4, avg: 1000 }).tk.sx, undefined);
  // 얇은 호가 거르기는 자기 기록 밀림만 (급등 바닥 0.25% 로 막지 않음)
  assert.equal(TB.thinNo(1e8, 1e4, 0), '');
});

// ── 🧭 복기 문구 ─────────────────────────────────────────────────────────
const ylEng = () => { const said = [], rv = []; return { said, rv, eng: { prices: {}, cfg: {}, ui: { say: (k, t) => said.push([k, t]) }, __yl: { tr: new Map(), post: [], blk: [], x: {}, at: 0, revAt: 0, learnAt: 0, meetBusy: false, saveAt: 0, onReview: s => rv.push(s) } } }; };
const tr = (o = {}) => ({ pid: 'p' + Math.random(), via: 'tk:flow', market: 'KRW-SATURN', name: '새턴', pct: 0.22, pnl: 30, why: 'trailstop', entry: 100, exit: 100.22, maxPct: 0.6, holdMin: 6, stopPct0: 0.5, targetPct0: 1, opened: new Date(T0).toISOString(), ...o });
test('⑤ 이익에서 판 추적 손절·본전 보호는 복기 안 함 (노트는 공부용으로 적음) · 손해 손절만 복기', () => {
  mem.clear(); Y.ylReset();
  const a = ylEng();
  const n = Y.ylOnClose(a.eng, tr(), null, T0 + 600e3);
  assert.equal(n.w, 'trailstop'); assert.equal(Y.ylLog().length, 1, '노트는 적음');
  assert.equal(a.rv.length, 0, '복기실 장면 없음'); assert.ok(!a.said.some(x => /손절 복기/.test(x[1])), '손절 복기 말 없음');
  assert.equal(Y.ylWinKo(n), '추적 익절'); assert.equal(Y.ylWinKo({ w: 'bestop', d: 0.05 }), '본전 보호');
  assert.equal(Y.isLossStop(n), false); assert.equal(Y.isLossStop({ w: 'stop', d: -0.92 }), true); assert.equal(Y.isLossStop({ w: 'bestop', d: 0 }), true, '0 은 이긴 게 아님');
  const s = Y.ylScript(n, { rules: {}, alt: {} }, [n], T0);
  assert.match(s.lines[0].t, /\(추적 익절\)/); assert.ok(!s.lines.some(l => /손절 \+|\(손절\)/.test(l.t)), JSON.stringify(s.lines));
  assert.ok(!s.lines.some(l => /아직 모름|이김/.test(l.t)), '이긴 거래는 원인 줄 없음');
  assert.match(Y.ylScript({ ...n, w: 'bestop' }, { rules: {}, alt: {} }, [], T0).lines[0].t, /\(본전 보호\)/);
  assert.match(Y.ylSayLine(n, { rules: {}, alt: {} }, [n]), /^🎯 유진 추적 익절: 새턴 \+0\.22%/);
  // 회의 손절 수 · 카드 손절 노트에도 안 셈
  assert.equal(Y.ylMeetDue({ meet: {} }, [n, n, n], Date.parse('2026-12-20T04:05:00Z')), null);
  // 손해 손절은 그대로 복기 (빅타임 −0.92%)
  const b = ylEng();
  const m = Y.ylOnClose(b.eng, tr({ market: 'KRW-BIGTIME', name: '빅타임', pct: -0.92, pnl: -105, why: 'stop', exit: 99.08, maxPct: 0.21, holdMin: 1, overStop: 0.34 }), null, T0 + 600e3);
  assert.equal(b.rv.length, 1); assert.ok(b.said.some(x => /🎯 유진 손절 복기: 빅타임 −0\.92%/.test(x[1])));
  assert.match(b.rv[0].lines[0].t, /\(손절\)/); assert.ok(Y.ylView({}, T0 + 700e3).no.length === 1, '최근 손절 노트엔 손해 손절만');
  assert.equal(m.oS, 0.34);
});

test('⑤ 대본 한 줄 앞 이름 겹침 없음 (👀 지훈: 👀 지훈: · 🎯 유진: 🎯 유진:) · 하람 줄은 그대로', () => {
  assert.equal(Y.ylNoName('👀 지훈: 👀 지훈: 판 쪽은 x'), '판 쪽은 x'); assert.equal(Y.ylNoName('🎯 유진: 산 쪽'), '산 쪽'); assert.equal(Y.ylNoName('🧭 복기 끝'), '🧭 복기 끝');
  const n = { id: 1, m: 'A', nm: '빅타임', L: 'tk', G: 'tk:book', d: -0.92, w: 'stop', x: 0.21, f: {}, cs: ['flat'], att: 'B', oS: 0.34 };
  const s = Y.ylScript(n, { rules: {}, alt: {} }, [n], T0);
  for (const l of s.lines) assert.doesNotMatch(l.t, /^(👀 지훈|🎯 유진)/, l.t);
  const w = s.lines.filter(l => l.k === 'WATCH').map(l => l.t); assert.ok(w.includes('판 쪽은 같은 값 길로 다른 방식도 채점 중이에요'), JSON.stringify(w));
  // 화면 (예전에 저장된 겹친 줄도 이름 한 번만)
  const h = Y.ylRvHtml({ md: 'auto', r: [], rv: { at: T0, l: [['WATCH', '👀 지훈: 판 쪽은 x'], ['DESK', '🎯 유진: 산 쪽']] } });
  assert.match(h, /<b>👀 지훈<\/b>: 판 쪽은 x/); assert.doesNotMatch(h, /👀 지훈<\/b>: 👀 지훈/); assert.doesNotMatch(h, /🎯 유진<\/b>: 🎯 유진/);
  // 콘솔은 main.js 가 이름을 붙임 (대본엔 이름 없음)
  assert.match(read('app/js/main.js'), /s\.lines\.map\(x => `\$\{nameOf\(x\.k\)\}: \$\{x\.t\}`\)/);
  // 🧯 하람 줄 (손해 손절) 은 예전 그대로
  mem.clear(); Y.ylReset(); Y.ylLogSave([{ ...n, id: 7 }]);
  assert.match(Y.ylHrLine({ pid: 7 }), /^📚 배운 것: 빅타임 −0\.92% · 산 뒤 못 오름 · 🧭 산 탓/);
});

test('② 흔들림 검사: 넓힌 손절도 ⚙ 손실 한도(maxLossPct) 안 · 넘으면 vol (codeBuy 는 원래 손절만 보므로)', async () => {
  mem.clear(); TR.tkReset();
  const { eng, calls } = fakeEng({ cfg: { maxLossPct: 0.6 } });
  const R = { U: ['KRW-A'], ob: obOk(), famAt: {}, coinAt: {}, B: { 'KRW-A': { S: wobS(0.004) } } }; // ATR 0.4 → 손절 0.8 필요 > ⚙ 0.6
  const r = await TR.tkTry(eng, TR.tkLoad(), R, { id: 'rsi', m: 'KRW-A', at: T0, e: 1000, c: 1000, why: 'y' }, T0 + 1000);
  assert.equal(r.no, 'vol', JSON.stringify(r)); assert.match(r.why, /한도 0\.6%/); assert.ok(!calls.some(c => c[0] === 'buy'));
});
