// 🌋 극단 몰림 소진 거르기 · 🛑 손절 최소 폭 (대표님 결정 1·2)
//  사고: 솔라나 23:41 '🎯 유진 기술 · 체결 매수 우위 급증' (1분 매수 체결 100% · 금액 ×13.71 → 신호 봉 가운데 되돌림 확인) 81,750원 · 손절 −0.3% · 산 뒤 최고 +0.00% → 23:56 −0.45% (−1.5R)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const TL = await import('../../app/js/techlanes.js');
const TR = await import('../../app/js/techrun.js');
const TB = await import('../../app/js/tkbrk.js');
const EX = await import('../../app/js/tkexh.js');
const RR = await import('../../app/js/tkrr.js');
const RF = await import('../../app/js/labrf.js');
const BK = await import('../../app/js/backup.js');
const UI = await import('../../app/js/settingsui.js');
const { deskCols } = await import('../../app/js/desktech.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.parse('2026-12-20T14:00:00Z');
const cost = { fee: 0.04, slip: 0.05 }, RTC = 0.18;

const raw = bars => bars.map((b, i) => ({ t: T0 + i * 60e3, open: b.o, high: b.h, low: b.l, close: b.c, value: b.v ?? 1e6 }));
const colsOf = bars => deskCols(raw(bars), 1);
const flat = (n, px, rng = 0.0006) => Array.from({ length: n }, () => ({ o: px, h: px * (1 + rng / 2), l: px * (1 - rng / 2), c: px, v: 1e6 }));
function fakeEng(o = {}) {
  const calls = [];
  const eng = {
    cfg: { mode: 'dry', techLanes: 'live', feePct: 0.04, slippagePct: 0.05, capitalKRW: 1e6, riskPerTradePct: 1, maxPositionPct: 30, ...(o.cfg || {}) }, st: { positions: [], day: { trades: 0 } }, prices: {}, names: { 'KRW-SOL': '솔라나' },
    api: { candles: async () => [], orderbook: async () => [], ticks: async () => [] },
    ph: () => ({ phase: 'trade' }), ui: { say: (w, t) => calls.push(['say', w, t]), deskSig: () => {} }, broker: { live: false }, log: t => calls.push(['log', t]),
    codeBuy: async (a, now, onBuy) => { calls.push(['buy', a]); onBuy?.(); return { pos: { id: 'n' } }; },
  };
  return { eng, calls };
}
const fresh = () => { mem.clear(); TR.tkReset(); RR.rrReset(); EX.exReset(); RF.rfReset?.(); RF.rfArm?.(null); };

// 사고 장면 (솔라나 · 호가 한 칸 50원): 신호 봉 81,500 → 81,800 (몸통 가운데 81,650) · 다음 봉 저가 81,660 · 81,750 양봉 마감 = 첫 되돌림
const M = 'KRW-SOL';
const sigBar = { o: 81500, h: 81850, l: 81500, c: 81800, v: 9e6 }, rt1 = { o: 81700, h: 81800, l: 81660, c: 81750 };
function incident(extra = []) {
  const g = TR.tkLoad(), R = TR.tkRt(), b = flat(60, 81500); b.push(sigBar);
  const S0 = colsOf(b), i0 = S0.n - 1, at = S0.t[i0] * 60e3 + 30e3;
  // 체결: 1분 매수 100% · 금액 ×13.7 (flowOf 가 센 값 그대로)
  const now = at, old = Array.from({ length: 10 }, (_, k) => ({ t: now - 100e3 - k * 25e3, p: 81500, v: 1e6, buy: k % 2 === 0 })), hot = Array.from({ length: 10 }, (_, k) => ({ t: now - k * 5e3, p: 81800 - k * 10, v: 13.71 * (1e7 / ((325e3 - 60e3) / 60e3)) / 10, buy: true })); // 금액 ×13.71 (5분 평균 대비)
  const fx = TL.flowOf([...old, ...hot], now);
  TR.tkBkArm(g, R, { id: 'flow', m: M, at, e: 81750, why: fx.why, sv: fx.x, bp: fx.bp, fx: fx.x }, at, cost);
  const S1 = colsOf([...b, rt1, ...extra]), out = TR.tkRtResolve(g, R, M, S1, at + 90e3);
  return { g, R, fx, out, S1, i0, line: TB.tkBkRef(S0, i0), t0: S0.t[i0] };
}
const obOf = (bid, at) => ({ [M]: { bid, ask: bid + 50, sp: 0.06, at, depth: 1e9, bd: 1e9, tk: 50 } });

test('사고 다시 보기: 매수 100% · 금액 ×13.7 → 극단 몰림 · 실전(증명 뒤)이면 첫 되돌림에 안 사고 콘솔 한 줄', async () => {
  fresh();
  const a = incident();
  assert.equal(a.fx.bp, 1); assert.equal(a.fx.x, 13.71); assert.equal(a.fx.why, '1분 매수 체결 100% · 금액 ×13.71');
  assert.equal(a.line, 81650); assert.equal(a.out[0]?.k, 'buy');
  const s = a.R.sig[0]; assert.ok(s && s.bp === 1 && s.fx === a.fx.x && s.t0 === a.t0 && s.rt.line === 81650, JSON.stringify(s));
  assert.equal(EX.exHit(s), true); assert.equal(EX.exHit({ ...s, bp: 0.93 }), false, '93% 는 아님'); assert.equal(EX.exHit({ ...s, fx: 8.6, sv: 8.6 }), false, '×8.6 은 아님'); assert.equal(EX.exHit({ ...s, id: 'wall' }), false, '벽 신호엔 매수 비율이 없음');
  // 그림자(기본 · 아직 증명 전): 예전처럼 삼 · 손절은 🛑 최소 폭으로 넓힘
  { const { eng, calls } = fakeEng(); const r = await TR.tkTry(eng, a.g, { U: [M], ob: obOf(81750, s.at), famAt: {}, coinAt: {}, B: {} }, s, s.at + 1000); assert.ok(r.pos, JSON.stringify(r)); assert.ok(calls.some(c => c[0] === 'buy')); }
  // 실전 (증명됨): 안 삼 · '🌋 솔라나: 매수 100% · 금액 ×13.7 → 소진 의심 · 두 번째 눌림 기다림'
  EX.exLoad().live = 1;
  const { eng, calls } = fakeEng();
  const r = await TR.tkTry(eng, a.g, { U: [M], ob: obOf(81750, s.at), famAt: {}, coinAt: {}, B: {} }, { ...s, fx: 13.71 }, s.at + 1000);
  assert.equal(r.no, 'exh'); assert.ok(!calls.some(c => c[0] === 'buy'));
  assert.ok(calls.some(c => c[0] === 'say' && c[2] === '🌋 솔라나: 매수 100% · 금액 ×13.7 → 소진 의심 · 두 번째 눌림 기다림'), JSON.stringify(calls));
  assert.equal(EX.exLoad().e.at(-1)[1], 'f');
  // ⚙ 'shadow' · 'off' 면 실전 거르기 안 함
  const { eng: e2 } = fakeEng({ cfg: { tkExh: 'shadow' } }); assert.ok((await TR.tkTry(e2, a.g, { U: [M], ob: obOf(81750, s.at), famAt: {}, coinAt: {}, B: {} }, s, s.at + 1000)).pos);
});

test('두 번째 눌림: 낮은 고가 뒤 기준선까지 다시 내려와 양봉 → 삼 · 기준선 아래 마감 → 안 삼 · 15분 → 안 삼 · 높은 고가 봉은 아님', () => {
  const C = bars => ({ n: bars.length, t: bars.map(b => b.t), o: bars.map(b => b.o), h: bars.map(b => b.h), l: bars.map(b => b.l), c: bars.map(b => b.c) });
  const line = 1003, i1 = { t: 101, o: 1004, h: 1005.5, l: 1003.5, c: 1005 }, up = { t: 102, o: 1005, h: 1007, l: 1004.5, c: 1006 };
  assert.deepEqual(EX.exScan(C([i1, up]), 0, line, 100, 1), { k: '' }, '아직');
  const red = { t: 103, o: 1006, h: 1006.5, l: 1003.2, c: 1004 }, sec = { t: 104, o: 1003.5, h: 1005, l: 1003.1, c: 1004.5 };
  assert.deepEqual(EX.exScan(C([i1, up, red, sec]), 0, line, 100, 1), { k: 'buy', j: 3, lo: 1003.1 });
  assert.equal(EX.exScan(C([i1, { t: 102, o: 1004, h: 1008, l: 1003.2, c: 1007 }]), 0, line, 100, 1).k, '', '고가가 더 높은 봉(바로 다시 급등)은 두 번째 눌림 아님');
  assert.equal(EX.exScan(C([i1, up, { t: 103, o: 1004, h: 1004.5, l: 999, c: 999.5 }]), 0, line, 100, 1).k, 'fail', '1003 × 0.997 아래 마감');
  const hov = t => ({ t, o: 1006, h: 1006.5, l: 1005.5, c: 1006 });
  assert.equal(EX.exScan(C([i1, up, ...[103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114].map(hov), hov(115)]), 0, line, 100, 1).k, 'exp', '15분 지남');
  assert.equal(EX.exScan(C([i1, up, hov(116)]), 0, line, 100, 1).k, 'exp', '빈 분이 있어도 15분');
});

test('그림자 채점: 결정 봉까지만 보고 정함 (미래 안 봄) · 결정 다음 봉부터 채점 · 비용 뺌 · 같은 봉 손절+목표 = 손절 · 실전 신호', () => {
  fresh();
  const C = bars => ({ n: bars.length, t: bars.map(b => b.t), o: bars.map(b => b.o), h: bars.map(b => b.h), l: bars.map(b => b.l), c: bars.map(b => b.c) });
  const sigB = { t: 100, o: 1000, h: 1006.5, l: 1000, c: 1006 }, i1 = { t: 101, o: 1004, h: 1005.5, l: 1003.5, c: 1005 }, up = { t: 102, o: 1005, h: 1007, l: 1004.5, c: 1006 };
  const red = { t: 103, o: 1006, h: 1006.5, l: 1003.2, c: 1004 }, sec = { t: 104, o: 1003.5, h: 1005, l: 1003.1, c: 1004.5 };
  const q = { m: 'KRW-A', id: 'flow', a: 100 * 60e3 + 30e3, t0: 100, line: 1003, i1t: 101, e1: 1005, cur: { tg: 0.5, sl: 0.3, mm: 20 }, tick: 1, L: 1, why: 'w', bp: 1, fx: 13.7 };
  const R = { B: { 'KRW-A': { S: C([sigB, i1, up, red, sec]) } } }, now = 105 * 60e3 + 2e3, dec = [];
  EX.exQueue(R, q, now);
  EX.exResolve(R, now, cost, { planOf: () => ({ tg: 0.5, sl: 0.3, mm: 20 }), onDecide: (qq, d) => dec.push(d) });
  assert.equal(dec.length, 1); assert.deepEqual(dec[0], { k: 'buy', j0t: 105, e: 1004.5, lo: 1003.1, plan: { tg: 0.5, sl: 0.3, mm: 20 } });
  assert.equal(EX.exLoad().pr.length, 0, '두 번째 눌림 뒤 봉이 아직 없음 → 채점 안 함 (미래 안 봄)'); assert.equal(R.exq.length, 1);
  // 뒤 봉이 와도 결정은 그대로 (한 번만)
  const after = [{ t: 105, o: 1004.5, h: 1006, l: 1004, c: 1005.8 }, { t: 106, o: 1005.8, h: 1012, l: 1005, c: 1011 }, ...Array.from({ length: 22 }, (_, k) => ({ t: 107 + k, o: 1011, h: 1011.5, l: 1010.5, c: 1011 }))];
  R.B['KRW-A'].S = C([sigB, i1, up, red, sec, ...after]);
  EX.exResolve(R, 130 * 60e3, cost, { onDecide: (qq, d) => dec.push(d) });
  assert.equal(dec.length, 1, '결정은 한 번'); const p = EX.exLoad().pr[0];
  assert.ok(p && p[1] === 'A' && p[2] === 'flow' && p[5] === 1, JSON.stringify(p));
  const net = (x, e) => Math.round(((x * (1 - 0.0004)) / (e * 1.0004) - 1) * 1e5) / 1e3;
  assert.equal(p[3], net(1005 * 1.005, 1005), '지금: 첫 되돌림 1005 → 목표 (비용 뺌)'); assert.equal(p[4], net(1004.5 * 1.005, 1004.5), '거르기: 두 번째 눌림 1004.5 → 목표');
  // 안 삼(기준선 아래 마감) → 거르기 0 · 지금은 손절 · 같은 봉 손절+목표 = 손절
  fresh();
  const R2 = { B: { 'KRW-A': { S: C([sigB, i1, up, { t: 103, o: 1004, h: 1011, l: 999, c: 999.5 }]) } } };
  EX.exQueue(R2, { ...q, L: 0 }, now); const d2 = [];
  EX.exResolve(R2, now, cost, { onDecide: (qq, d) => d2.push(d) });
  assert.deepEqual(d2, [{ k: 'fail' }]); const p2 = EX.exLoad().pr[0];
  assert.ok(p2 && p2[3] < -0.3 && p2[4] === 0 && p2[5] === 0, JSON.stringify(p2));
  // 엔진: 실전 거르기였으면 두 번째 눌림에서 실전 신호(ex2)를 냄 → 그 신호는 🌋 에 안 막힘
  const src = read('app/js/techrun.js'); assert.match(src, /ex2: 1 \}\);/); assert.match(src, /if \(exHit\(s\) && !s\.ex2 && exLive\(eng\.cfg\)\)/);
});

test('두 번째 눌림 실전 신호는 🌋 에 안 막히고 삼 (같은 기준선 · 두 번째 눌림 저가 손절)', async () => {
  fresh(); EX.exLoad().live = 1;
  const a = incident(), s = a.R.sig[0];
  const s2 = { ...s, at: s.at + 180e3, e: 81700, c: 81700, j0t: s.j0t + 3, rt: { line: 81650, lo: 81660 }, why: `${s.why} → 🌋 두 번째 눌림 확인`, ex2: 1 };
  const { eng, calls } = fakeEng();
  const r = await TR.tkTry(eng, a.g, { U: [M], ob: obOf(81700, s2.at), famAt: {}, coinAt: {}, B: {} }, s2, s2.at + 1000);
  assert.ok(r.pos, JSON.stringify(r)); const o = calls.find(c => c[0] === 'buy')[1]; assert.equal(o.extra({ cost: 1e4, avg: 81700 }).tk.ex, 1);
  assert.equal(EX.exLoad().e.at(-1)[1], 'b');
});

test('증명 관문: 그림자 20짝↑ · 평균 차이 > 0 · t > 1.5 · 🧮 심판 tk:exh → 실전 · 실전 최근 15번 평균 < 0 → 되돌림', () => {
  fresh(); const s = EX.exLoad(), base = Math.round(T0 / 60e3);
  for (let i = 0; i < 19; i++) s.pr.push([base + i * 9, 'C' + (i % 7), 'flow', -0.4, 0.1 * (i % 3), 0]);
  assert.equal(EX.exJudge({}, T0 + 864e5, s), 'shadow', '19짝');
  s.pr.push([base + 400, 'C1', 'flow', -0.4, 0, 0]);
  assert.equal(EX.exProof(s).ok, true); assert.equal(EX.exJudge({ tkExh: 'shadow' }, T0 + 864e5, s), 'shadow', '기록만이면 실전 안 감');
  const said = [], t1 = T0 + 2 * 864e5;
  assert.equal(EX.exJudge({}, t1, s, x => said.push(x)), 'live'); assert.ok(EX.exLive({}, s)); assert.match(said[0], /증명됨/);
  assert.match(read('app/js/tkexh.js'), /refOk\('tk:exh'/, '🧮 심판 tk:exh');
  for (let i = 0; i < 14; i++) s.pr.push([Math.round(t1 / 60e3) + 1 + i, 'C', 'flow', 0.2, 0, 1]);
  assert.equal(EX.exJudge({}, t1 + 3600e3, s), 'live', '14번');
  s.pr.push([Math.round(t1 / 60e3) + 30, 'C', 'flow', 0.2, 0, 1]);
  assert.equal(EX.exJudge({}, t1 + 3600e3, s, x => said.push(x)), 'shadow'); assert.equal(s.live, 0); assert.match(said.at(-1), /되돌림/);
  // 평균 > 0 이어도 t 가 낮으면 안 감
  fresh(); const s2 = EX.exLoad(); for (let i = 0; i < 30; i++) s2.pr.push([base + i, 'D', 'flow', 0, i % 2 ? 1 : -0.95, 0]);
  assert.equal(EX.exProof(s2).ok, false); assert.equal(EX.exJudge({}, T0 + 864e5, s2), 'shadow');
});

test('🛑 손절 최소 폭: 손절 < 왕복 × 2 → 넓힘 (호가 칸) · 크기 × (원래 + 왕복) ÷ (새 + 왕복) → 잃는 돈 그대로 · 목표 ≥ 손절', () => {
  const r = EX.exMinStop({ tg: 0.5, sl: 0.3, mm: 20 }, { rt: RTC, px: 81750, seen: 50 });
  assert.equal(r.w, 1); assert.equal(r.no, ''); assert.equal(r.plan.sl0, 0.3); assert.equal(r.plan.mw, 1);
  assert.ok(r.plan.sl >= 2 * RTC - 1e-9, String(r.plan.sl));
  const stopPx = 81750 * (1 - r.plan.sl / 100); assert.ok(Math.abs(stopPx - 81450) < 0.01, `손절 값이 호가 칸 위: ${stopPx}`);
  const base = 1e6; assert.ok(Math.abs(base * r.k * (r.plan.sl + RTC) - base * (0.3 + RTC)) < 1e-6, '손절까지 잃는 돈 그대로');
  assert.ok(r.plan.tg >= r.plan.sl, '목표 ≥ 손절');
  assert.deepEqual(EX.exMinStop({ tg: 0.8, sl: 0.4 }, { rt: RTC }), { plan: { tg: 0.8, sl: 0.4 }, k: 1, w: 0, no: '' }, '이미 넓으면 그대로');
  const r2 = EX.exMinStop({ tg: 0.3, sl: 0.3 }, { rt: RTC }); assert.ok(r2.plan.sl === 0.36 && r2.plan.tg >= 0.36, JSON.stringify(r2.plan));
  assert.match(EX.exMinStop({ tg: 0.3, sl: 0.3 }, { rt: 0.3, cap: 0.5 }).no, /^mw: .*목표 상한/, '새 손절 0.6 > 목표 상한 0.5 → 안 삼');
  assert.equal(EX.exMinStop({ tg: 0.5, sl: 0.3 }, { rt: 0.2, rtK: RTC }).k, (0.3 + RTC) / (0.4 + RTC), '크기 셈 왕복은 따로');
});

test('🛑 흔들림 검사(ATR)와 같이: 흔들림으로 넓힌 손절도 왕복 × 2 아래면 더 넓힘 (크기 배수 곱 = 처음 손절 기준) · 넓으면 그대로', () => {
  const vp = TB.tkVolPlan({ tg: 0.5, sl: 0.25, mm: 20 }, 0.16, 1, RTC); assert.equal(vp.plan.sl, 0.32);
  const ms = EX.exMinStop(vp.plan, { rt: RTC }); assert.equal(ms.plan.sl, 0.36); assert.equal(ms.plan.sl0, 0.25, '처음 손절 기억'); assert.equal(ms.plan.vw, 1);
  assert.ok(Math.abs(vp.k * ms.k - (0.25 + RTC) / (0.36 + RTC)) < 1e-12, '잃는 돈 그대로 (두 번 곱해도)');
  const vp2 = TB.tkVolPlan({ tg: 0.5, sl: 0.25, mm: 20 }, 0.25, 1, RTC); assert.equal(EX.exMinStop(vp2.plan, { rt: RTC }).w, 0, 'ATR × 2 = 0.5 ≥ 0.36');
});

test('🛑 실전 (tkTry): 사고 자리 손절 −0.3% → −0.367% (81,450원) · codeBuy 크기는 원래 손절 · slAct = 새 손절 · 📐 카드 손절 넓힘 셈 · 🔧 1.5배와 같이', async () => {
  fresh();
  const a = incident(), s = { ...a.R.sig[0], bp: 0.9 }; // 극단 몰림 아닌 같은 자리
  const { eng, calls } = fakeEng({ cfg: { tkRR: 'off' } });
  const r = await TR.tkTry(eng, a.g, { U: [M], ob: obOf(81750, s.at), famAt: {}, coinAt: {}, B: {} }, s, s.at + 1000);
  assert.ok(r.pos, JSON.stringify(r)); const o = calls.find(c => c[0] === 'buy')[1];
  assert.equal(o.stopPct, 0.3, 'codeBuy 크기 계산은 원래 손절 (두 번 안 줄임)');
  assert.ok(o.slAct >= 0.36 && Math.abs(81750 * (1 - o.slAct / 100) - 81450) < 0.01, `codeCap 은 새 손절: ${o.slAct}`);
  const x = o.extra({ cost: 1e4, avg: 81750 }); assert.ok(Math.abs(x.stop - 81450) < 0.01 && Math.abs(x.initStop - 81450) < 0.01, String(x.stop)); assert.equal(x.tk.mw, 0.3);
  assert.ok(o.targetPct >= o.slAct, `목표 ${o.targetPct} ≥ 손절 ${o.slAct}`);
  // 크기: 손절 최소 폭 배수 (밀림 배수와 따로 곱해짐) → 원래 손절 기준 잃는 돈 그대로
  const { eng: e0, calls: c0 } = fakeEng({ cfg: { tkRR: 'off', feePct: 0.01, slippagePct: 0.01 } }); // 왕복 0.04 → 최소 폭 0.08 < 0.3 → 안 넓힘
  await TR.tkTry(e0, a.g, { U: [M], ob: obOf(81750, s.at), famAt: {}, coinAt: {}, B: {} }, s, s.at + 1000);
  const o0 = c0.find(c => c[0] === 'buy')[1]; assert.equal(o0.slAct, 0.3); assert.equal(e0.st.day.tkMw, undefined);
  assert.ok(calls.some(c => c[0] === 'say' && /🛑 손절 최소 폭 −0\.367% \(왕복 × 2\)/.test(c[2])), JSON.stringify(calls.filter(c => c[0] === 'say')));
  assert.equal(eng.st.day.tkMw, 1);
  const bx = TR.tkBx(eng, TR.tkLoad(), T0); assert.deepEqual(bx.mw, { n: 1 });
  const sv = TL.tkSlim(TL.tkIn(TL.tkSum({ techLanes: 'live' }, {}, [], [], T0, null, null, null, bx))); assert.equal(sv.b.mw.n, 1);
  assert.match(TL.tkHtml(TL.tkIn(sv)), /손절 넓힘 <b>1<\/b>/);
  // 🔧 목표 1.5배 실전과 같이: 넓힌 손절 기준 비용 뺀 목표 ≥ 손절 × 1.5
  fresh(); RR.rrLoad().live = 1;
  const b = incident(), s3 = { ...b.R.sig[0], bp: 0.9 };
  const { eng: e3, calls: c3 } = fakeEng();
  assert.ok((await TR.tkTry(e3, b.g, { U: [M], ob: obOf(81750, s3.at), famAt: {}, coinAt: {}, B: {} }, s3, s3.at + 1000)).pos);
  const o3 = c3.find(c => c[0] === 'buy')[1], xs = TB.tkSurgeSlip(0, s3.sv);
  assert.ok(o3.targetPct - RTC - xs >= 1.5 * o3.slAct - 0.011, `목표 ${o3.targetPct} · 손절 ${o3.slAct} · 밀림 ${xs}`); assert.equal(o3.extra({ cost: 1e4, avg: 81750 }).tk.rr, 1);
});

test('⚙ 네 곳 · 옮기기 · 💾 백업 · 장치 현황판 · 📐 카드 줄', () => {
  assert.equal(S.DEFAULT_SETTINGS.tkExh, 'auto'); assert.equal(S.DEFAULT_SETTINGS.exV1, 1);
  const [g, label, hint] = UI.FIELDS.tkExh; assert.equal(g, 'proof'); assert.ok([...label].length <= 24 && [...hint].length <= 40);
  assert.match(read('app/index.html'), /<select name="tkExh"><option value="auto">/);
  const main = read('app/js/main.js'); assert.match(main, /f\.elements\.tkExh\.value = \[/); assert.match(main, /c\.tkExh = \[/);
  assert.deepEqual(S.exFixS({ tkExh: 'zz' }), { tkExh: 'auto', exV1: 1 }); assert.deepEqual(S.exFixS({ tkExh: 'off' }), { tkExh: 'off', exV1: 1 });
  const ls = new Map([['pt.settings', JSON.stringify({ mode: 'dry' })]]), Ls = { getItem: k => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v) };
  assert.equal(S.exMigrate(Ls), true); assert.equal(JSON.parse(ls.get('pt.settings')).tkExh, 'auto'); assert.equal(S.exMigrate(Ls), false);
  assert.ok(BK.LEVER_KEYS.includes('tkExhSt')); assert.match(read('app/js/backup.js'), /exFixS\(o\)/);
  assert.match(read('app/js/proofboard.js'), /id: 'tkExh'/);
  const v = TL.tkIn({ md: 'live', today: { n: 0, pnl: 0, buy: 0 }, t: [], ex: { md: 'auto', on: 0, n: 7, m: 0.12, t: 1.1 } });
  assert.ok(v.ex && TL.tkSlim(v).ex); assert.match(TL.tkHtml(v), /🌋 극단 몰림 거르기 .*그림자 7\/20/);
  assert.match(EX.exLine({ ...v.ex, md: 'off' }), /끔/); assert.match(EX.exLine({ ...v.ex, on: 1, ln: 3, lm: 0.05, f: 2, b: 1, s: 1 }), /실전 .*첫 되돌림 안 삼 2/);
});

test('🔧 검토: 두 번째 눌림 실전 신호는 실전에서 첫 되돌림을 정말 거른 짝에만 (되돌림 사이 첫 되돌림에 샀으면 또 안 삼)', async () => {
  fresh(); EX.exLoad().live = 1;
  const a = incident(), s = a.R.sig[0];
  const q = { m: M, id: 'flow', a: s.at, t0: a.t0, line: 81650, i1t: s.j0t - 1, e1: 81750, cur: { tg: 0.5, sl: 0.367, mm: 20 }, tick: 50, L: 1, why: 'w', bp: 1, fx: 13.71 };
  const R = { U: [M], ob: obOf(81750, s.at), famAt: {}, coinAt: {}, B: {}, sig: [] }; EX.exQueue(R, { ...q }, s.at);
  const { eng } = fakeEng();
  const r = await TR.tkTry(eng, a.g, R, s, s.at + 1000);
  assert.equal(r.no, 'exh'); assert.equal(R.exq[0].flt, 1, '걸렀음 표시');
  const src = read('app/js/techrun.js'); assert.match(src, /if \(!q\.L \|\| !q\.flt\) return;/, '거른 짝만 두 번째 눌림 신호');
  // 짝은 실전(L)으로 걸렸는데 첫 되돌림을 산 경우 (flt 없음) → 신호 없음
  const R2 = { U: [M], ob: obOf(81750, s.at), famAt: {}, coinAt: {}, B: {}, sig: [] }; EX.exQueue(R2, { ...q }, s.at); EX.exLoad().live = 0;
  const { eng: e2 } = fakeEng(); assert.ok((await TR.tkTry(e2, a.g, R2, s, s.at + 1000)).pos); assert.ok(!R2.exq[0].flt);
});

test('🔧 검토: 넓힌 손절이 손실 한도를 넘으면 안 삼 · 🎯 목표 다시 맞춤은 원래 목표(tg0)에서', () => {
  const src = read('app/js/techrun.js');
  assert.match(src, /ms\?\.w && \+ms\.plan\.sl > lossCap\(eng\?\.cfg\)/);
  assert.match(src, /ttPlanFor\(\+p\.tt\.tg0 > 0 \? \{ \.\.\.p, tg: \+p\.tt\.tg0 \} : p,/);
});
test('🚀 v228.220 쿨다운 예외 (실제 매수 길): 손절 12분 뒤 거래대금 3배면 첫 단계 크기로 삼 · 급증 없으면 30분 쉼 그대로', async () => {
  const go = async (surge, rest) => {
    fresh(); const a = incident(), s = a.R.sig[0], now = s.at + 1000; a.g.st[s.id] = { ...TL.tkSt0(), lv: 2 };
    const polls = Array.from({ length: 41 }, (_, i) => ({ at: now - (40 - i) * 60e3, acc: { [M]: 1e9 + i * 1e7 + (surge ? Math.max(0, i - 35) * 3e7 : 0) }, px: { [M]: i > 35 ? 101 : 100 } }));
    const { eng, calls } = fakeEng({ cfg: { yhMore: 'on' } }); eng.polls = polls;
    const r = await TR.tkTry(eng, a.g, { U: [M], ob: obOf(81750, s.at), famAt: {}, coinAt: rest ? { [M]: now + 18 * 60e3 } : {}, B: {} }, s, now);
    return { r, buy: calls.find(c => c[0] === 'buy')?.[1], calls };
  };
  const J = [{ market: M, via: 'tk:rsi', mode: 'dry', pct: -0.5, why: 'stop', at: new Date(incident().R.sig[0].at + 1000 - 12 * 60e3).toISOString() }], ST = await import('../../app/js/store.js');
  const base = await go(true, false); assert.ok(base.buy, JSON.stringify(base.r));
  const f0 = fresh; const withJ = async surge => { const a0 = mem.clear.bind(mem); mem.clear = () => { a0(); ST.save('journal', J); }; try { return await go(surge, true); } finally { mem.clear = a0; f0(); } };
  const c = await withJ(true); assert.ok(c.buy, JSON.stringify(c.r)); assert.ok(Math.abs(c.buy.sizeK / base.buy.sizeK - 0.25) < 0.01, `${c.buy.sizeK} / ${base.buy.sizeK}`);
  const n = await withJ(false); assert.ok(!n.buy); assert.match(n.r.no, /30분 쉼/);
});
