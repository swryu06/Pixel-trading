// 🖥 v228.45 유진 업그레이드: 👀 업비트 먼저 오름 · ⚡ 체결 몰림 · 🔧 신호 기준 자동 조정 · 🪜 나눠 사기 (그림자 → 증명 후 실전)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const FC = await import('../../app/js/flowcalc.js');
const UP = await import('../../app/js/deskup.js');
const TU = await import('../../app/js/desktune.js');
const LD = await import('../../app/js/deskladder.js');
const D = await import('../../app/js/desk.js');
const BK = await import('../../app/js/book.js');
const U = await import('../../app/js/settingsui.js');
const LV = await import('../../app/js/levers.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

function engine(o = {}) {
  const said = [], buys = [], logs = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, deskMode: 'auto', deskMaxOpen: 3, tkFlow55: 'off', yjWide: 'off', yjHalf: 'off', yjBlack: 'off', /* 🏁 v228.209 새 규칙은 v228209b 에서 */ ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  e.log = t => logs.push(t);
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px, plan) => { buys.push({ m, krw, px, plan }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  return { e, said, buys, logs };
}
const book = (ask, bid = 1000, now = Date.now(), bs = 300, as = 100) => { BK.bookPut('KRW-A', [{ bid_price: bid, ask_price: ask, bid_size: bs, ask_size: as }], now); return { units: [{ bid_price: bid, ask_price: ask, bid_size: bs, ask_size: as }], at: now }; };
const wait = ms => new Promise(r => setTimeout(r, ms));

test('⚡ ① 체결 몰림 계산 (flowcalc.js · 순수): 30초 창 · 매수 비율 · 평소 × 배수 · 막 오름', () => {
  const now = 1e9, buf = [];
  for (let i = 0; i < 20; i++) buf.push({ t: now - 29e3 + i * 1000, v: 1e5, b: i % 5 === 0 ? 0 : 1, p: 1000 + i * 0.1 });
  buf.push({ t: now + 5000, v: 1e9, b: 1, p: 2000 }); // 미래 체결은 뺌
  const w = FC.flowWin(buf, now); assert.equal(w.n, 20); assert.equal(w.val, 2e6); assert.equal(w.br, 0.8); assert.equal(w.p0, 1000); assert.equal(w.p1, 1001.9);
  assert.equal(FC.flowBase30(Array(29).fill(1e5)), null, '표본 30개 아래면 모름');
  assert.equal(FC.flowBase30(Array(30).fill(4e5)), 2e5);
  const ok = FC.flowBurst(buf, now, { base30: 2e5 }); assert.equal(ok.ok, true, ok.why); assert.equal(ok.vm, 10); assert.ok(ok.mv > 0 && ok.mv < 0.5);
  assert.match(FC.flowBurst(buf, now, { base30: 1e6 }).why, /×2 < ×3/);
  assert.match(FC.flowBurst(buf, now, { base30: 2e5, br: 0.85 }).why, /매수 비율/);
  assert.match(FC.flowBurst(buf, now, { base30: 2e5, px: 1010 }).why, /이미/);
  assert.match(FC.flowBurst(buf, now, { base30: 2e5, px: 999 }).why, /안 오름/);
  assert.match(FC.flowBurst(buf, now, {}).why, /평소/);
  assert.match(FC.flowBurst(buf.slice(0, 3), now, { base30: 1 }).why, /적음/);
});

test('👀 ② 업비트 먼저 오름 (순수): 30초 안 업비트 가장 낮은 곳부터 · 빗썸이 절반 미만 · 낡은 표본 안 씀', () => {
  const now = 1e9, H = [];
  UP.upPush(H, now - 200e3, 100, 100);
  UP.upPush(H, now - 27e3, 100, 100); UP.upPush(H, now - 15e3, 100.1, 100.05); UP.upPush(H, now - 1e3, 100.5, 100.1);
  assert.equal(H.length, 3, '2분 지난 표본은 지움');
  const s = UP.upLeadScan(H, now); assert.equal(s.up, 0.5); assert.equal(s.bt, 0.1); assert.equal(s.gap, 0.4); assert.equal(s.ok, true);
  const H2 = [{ t: now - 20e3, u: 100, b: 100 }, { t: now - 1e3, u: 100.5, b: 100.3 }]; assert.equal(UP.upLeadScan(H2, now).ok, false, '빗썸이 절반 넘게 따라옴');
  assert.equal(UP.upLeadScan(H, now + 10e3), null, '마지막 업비트 값이 8초 넘게 낡음');
  assert.equal(UP.upLeadScan([{ t: now - 40e3, u: 100, b: 100 }, { t: now - 1e3, u: 101, b: 100 }], now), null, '30초 밖 기준 안 씀');
  // 그때 기준: 자동 조정 값
  assert.equal(UP.yjPass('uplead', { x: 0.39 }, null, {}), false); assert.equal(UP.yjPass('uplead', { x: 0.4 }, null, {}), true);
  assert.equal(UP.yjPass('flow', { br: 0.7, vm: 3 }, null, {}), true); assert.equal(UP.yjPass('flow', { br: 0.7, vm: 2.9 }, null, {}), false);
  assert.equal(UP.yjPass('uplead', { x: 0.42 }, { k: { uplead: { v: { x: 0.45 } } } }, {}), false, '조정된 0.45');
  assert.equal(UP.yjPass('uplead', { x: 0.42 }, { k: { uplead: { v: { x: 0.45 } } } }, { yjTune: 'shadow' }), true, '그림자면 기본값');
});

test('👀⚡ ③ 증명: 종류 · 기대 통과 · 지금 기준 · 코인마다 30분 묶음 30개 · t ≥ 2 · 자동 되돌리기(최근 15번 합 < 0)', () => {
  const rows = []; let t = 0;
  for (let i = 0; i < 40; i++) rows.push({ k: 'flow', m: `KRW-C${i % 4}`, t: (t += 31 * 60e3), net: 0.3 + (i % 3) * 0.1, ev: 1, tv: { br: 0.8, vm: 4 } });
  rows.push({ k: 'uplead', m: 'KRW-C0', t: 1, net: 5, ev: 1, tv: { x: 1 } }, { k: 'flow', m: 'KRW-C0', t: 2, net: -50, ev: 0, tv: { br: 0.5, vm: 4 } });
  const p = UP.yjProof(rows, 'flow', r => UP.yjPass('flow', r.tv)); assert.equal(p.ok, true, p.why); assert.equal(p.n, 40);
  assert.equal(UP.yjProof(rows.slice(0, 20), 'flow').ok, false, '30묶음 미만');
  assert.equal(UP.yjProof(rows, 'flow', () => false).n, 0, '지금 기준 못 넘은 줄은 안 셈');
  const neg = rows.map(r => ({ ...r, net: r.k === 'flow' ? -0.2 : r.net })); assert.equal(UP.yjProof(neg, 'flow').ok, false);
  const tr = n => Array.from({ length: n }, (_, i) => ({ via: 'desk', ai: { yk: 'flow' }, pct: i < n - 1 ? 0.1 : -5, at: new Date(1e12 + i * 1e6).toISOString(), mode: 'live' }));
  assert.equal(UP.yjRecent(tr(4), 'flow').off, false, '5번 미만'); assert.equal(UP.yjRecent(tr(6), 'flow').off, true); assert.equal(UP.yjRecent(tr(6), 'uplead').n, 0);
});

test('🔧 ④ 기준 자동 조정 (순수): 범위 70~150% · 막힌 쪽 + 면 풂 · 통과 쪽 − 면 조임 · 40줄 · 한쪽 5줄 · 줄 10개마다 · 되돌리기', () => {
  const sp = TU.TUNE_SPEC.uplead[0];
  assert.deepEqual(TU.tuneBounds(sp), [0.28, 0.6]); assert.deepEqual(TU.tuneBounds(TU.TUNE_SPEC.E[0]), [16.667, 25], 'E 는 조이기만'); assert.deepEqual(TU.tuneBounds(TU.TUNE_SPEC.B[0]), [0.8, 0.95], '분위는 0.95 까지 · B 는 조이기만');
  const mk = (n, x, net, t0 = 0) => Array.from({ length: n }, (_, i) => ({ t: t0 + i, net, tv: { x } }));
  const loosen = [...mk(20, 0.35, 0.4), ...mk(20, 0.42, 0.1)]; assert.equal(TU.tuneStep(loosen, sp, 0.4).v, 0.35, '막힌 쪽(0.3~0.4) 이 + 이고 더 나음 → 한 칸 풂');
  const tighten = [...mk(20, 0.35, -0.4), ...mk(20, 0.42, -0.1)]; assert.equal(TU.tuneStep(tighten, sp, 0.4).v, 0.45, '통과 쪽 − → 조임');
  assert.equal(TU.tuneStep(mk(39, 0.42, -1), sp, 0.4).v, 0.4, '40줄 미만');
  assert.match(TU.tuneStep([...mk(4, 0.35, 1), ...mk(36, 0.42, 0.1)], sp, 0.4).why, /각 5/);
  assert.equal(TU.tuneStep(loosen.map(r => ({ ...r, tv: { x: r.tv.x - 0.1 } })), sp, 0.3).v, 0.28, '하한 0.28 아래로 안 감');
  // RSI 는 작을수록 엄격: 막힌 쪽(26~27)이 좋으면 올림
  const E = TU.TUNE_SPEC.E[0], er = (n, r, net) => Array.from({ length: n }, () => ({ net, tv: { Ersi: r } }));
  const E0 = { ...E, noLoose: 0 }; assert.equal(TU.tuneStep([...er(20, 26, 0.5), ...er(20, 24, 0.1)], E0, 25).v, 26);
  // v228.45 검사 고침: B·C·E 아래 줄은 다른 신호 줄 → 풀지 않음 (조이기만) · 예전에 푼 값도 기본으로
  assert.equal(TU.tuneStep([...er(20, 26, 0.5), ...er(20, 24, 0.1)], E, 25).v, 25, 'E 안 풂');
  assert.equal(TU.tuneStep([...er(20, 26, 0.5), ...er(20, 24, -0.2)], E, 25).v, 24, 'E 조임은 됨');
  const Bs = TU.TUNE_SPEC.B[0], br = (n, q, net) => Array.from({ length: n }, () => ({ net, tv: { Bq: q } }));
  assert.equal(TU.tuneStep([...br(20, 0.79, 0.5), ...br(20, 0.81, 0.1)], Bs, 0.8).v, 0.8, 'B 안 풂');
  assert.equal(TU.tuneStep([...br(20, 0.79, 0.5), ...br(20, 0.81, -0.1)], Bs, 0.8).v, 0.82, 'B 조임은 됨');
  for (const [kd, k, old, def] of [['B', 'q', 0.7, 0.8], ['C', 'q', 0.6, 0.75], ['E', 'rsi', 30, 25]]) assert.equal(TU.thrOf({ k: { [kd]: { v: { [k]: old } } } }, kd, k, {}), def, `${kd} 예전 푼 값 → 기본`);
  // tuneTick: 10줄마다 · 그림자면 판단은 기본값 · 바뀐 종류 목록 · 📋 줄
  const T = {}; let say = TU.tuneTick(T, k => (k === 'uplead' ? loosen : []), [], {}, 1000);
  assert.equal(T.k.uplead.v.x, 0.35); assert.ok(say.say.some(s => /0\.4 → 0\.35/.test(s)));
  assert.equal(TU.thrOf(T, 'uplead', 'x', {}), 0.35); assert.equal(TU.thrOf(T, 'uplead', 'x', { yjTune: 'shadow' }), 0.4); assert.equal(TU.thrOf(T, 'uplead', 'x', { yjTune: 'off' }), 0.4);
  assert.equal(TU.tunedKinds(T, {}), 'uplead'); assert.equal(TU.tunedKinds(T, { yjTune: 'shadow' }), '');
  assert.match(TU.tuneLine(T, {}), /uplead x 0\.35 \(기본 0\.4\)/); assert.match(TU.tuneLine({}, {}), /모두 기본값/); assert.match(TU.tuneLine(T, { yjTune: 'shadow' }), /그림자/);
  say = TU.tuneTick(T, k => (k === 'uplead' ? loosen : []), [], {}, 2000); assert.equal(say.ch, false, '새 줄 10개 전엔 안 움직임');
  assert.equal(TU.tuneTick({}, () => loosen, [], { yjTune: 'off' }, 1).ch, false, '⚙ 끔은 안 배움');
  // 되돌리기: 바뀐 기준으로 산 실전 10번↑ 합 < 0 → 기본값 + 3일 쉼
  const tr = Array.from({ length: 12 }, (_, i) => ({ via: 'desk', ai: { tn: 'B,uplead' }, pct: -0.2, at: new Date(1e12 + i * 1e6).toISOString() }));
  say = TU.tuneTick(T, () => [], tr, {}, 3000); assert.deepEqual(T.k.uplead.v, {}); assert.ok(T.k.uplead.off.until > 3000); assert.equal(T.k.B.off.until, 3000 + TU.TU.restMs);
  assert.equal(TU.thrOf(T, 'uplead', 'x', {}, 4000), 0.4); assert.match(TU.tuneLine(T, {}, 4000), /쉼/);
  TU.tuneTick(T, () => [], [], {}, 3000 + TU.TU.restMs + 1); assert.equal(T.k.uplead.off, undefined, '3일 뒤 다시 배움');
});

test('🪜 ⑤ 나눠 사기 (순수): ② 값 · 손절 여유 · 최소 주문 · 그림자 채점 (사짐·안 사짐·달아남·같은 초 손절) · 증명', () => {
  let p = LD.ladP2({ entry: 1000, stopPct: 0.6, atr1: 0.5, tick: 1, rt: 0.18 }); assert.equal(+p.p2.toFixed(3), 998.5); assert.equal(p.d2, 0.15);
  p = LD.ladP2({ entry: 1000, stopPct: 0.6, atr1: null, tick: 1, rt: 0.18 }); assert.equal(p.p2, 999, '최소 1호가');
  p = LD.ladP2({ entry: 1000, stopPct: 0.6, atr1: 5, tick: 1, rt: 0.18 }); assert.equal(+p.p2.toFixed(4), +(994 * 1.0018).toFixed(4), '손절 + 여유 아래로 안 감');
  assert.equal(LD.ladP2({ entry: 1000, stopPct: 0.3, atr1: 5, tick: 5, rt: 0.3 }), null, '자리 없음 → 한 번에');
  assert.equal(LD.ladHalf(10000), null, '반 5,000 < 5,500'); assert.deepEqual(LD.ladHalf(11001), { S: 11001, k1: 5500, rest: 5501 });
  assert.equal(LD.atr1Pct({ n: 15, h: Array(15).fill(101), l: Array(15).fill(99), c: Array(15).fill(100) }), 2);
  const base = () => ({ at: 0, bid: 1000, ask: 1001, mk: 0, s: 0.6, tg: 1.2, rt: 0.2, p2: 998, st: 'wait' });
  // ② 사지고 목표 (새 평균 목표에 먼저 닿음)
  let L = base(); LD.ladStep(L, { px: 999.5, lo: 999.5, hi: 1000, now: 1000 }); assert.equal(L.st, 'open');
  LD.ladStep(L, { px: 997.9, lo: 997.9, hi: 999, now: 2000 }); assert.equal(L.f2, 1); assert.equal(L.l2, 'fill');
  LD.ladStep(L, { px: 1011, lo: 1005, hi: 1011, now: 3000 }); assert.equal(L.B.why, 'target'); assert.equal(L.A.x, undefined, '한 번에는 목표 1012 아직');
  LD.ladStep(L, { px: 1001, lo: 1001, hi: 1002, now: 4000 }); assert.equal(L.st, 'done'); assert.equal(L.A.why, 'be');
  assert.equal(L.lad, 1); assert.ok(L.one < 0 && L.d > 1, `${L.one} ${L.d}`);
  // ② 안 사지고 이김 → 반만 (d = −한 번에 ÷ 2)
  L = base(); LD.ladStep(L, { px: 999.5, lo: 999.5, hi: 1000, now: 1000 }); LD.ladStep(L, { px: 1013, lo: 1001, hi: 1013, now: 2000 });
  assert.equal(L.l2, 'run'); assert.equal(L.one, 1); assert.equal(L.lad, 0.5); assert.equal(L.d, -0.5);
  // 60초 지나면 ② 취소 · 그 뒤 손절 → 반만 잃음
  L = base(); LD.ladStep(L, { px: 999.5, lo: 999.5, hi: 1000, now: 1000 }); LD.ladStep(L, { px: 999.5, lo: 999.5, hi: 1000, now: 62000 }); assert.equal(L.l2, 'cxl');
  LD.ladStep(L, { px: 990, lo: 990, hi: 999, now: 63000 }); assert.equal(L.st, 'done'); assert.ok(L.lad > L.one && Math.abs(L.lad - L.one / 2) < 1e-3);
  // 같은 초에 ② 와 손절: ② 먼저 사지고 손절 (나쁜 쪽)
  L = base(); LD.ladStep(L, { px: 999.5, lo: 999.5, hi: 1000, now: 1000 }); LD.ladStep(L, { px: 990, lo: 990, hi: 999, now: 2000 }); assert.equal(L.f2, 1); assert.ok(L.lad < L.one * 0.5);
  // 20초 안 안 사지면 줄 없음
  L = base(); LD.ladStep(L, { px: 1001, lo: 1000.5, hi: 1001, now: 21000 }); assert.equal(L.nofill, 1);
  // 증명: 30번↑ · 평균 > 0 · t > 1
  const R = n => Array.from({ length: n }, (_, i) => ({ d: 0.05 + (i % 3) * 0.02, f2: 1 }));
  assert.equal(LD.ladProof(R(29)).ok, false); assert.equal(LD.ladProof(R(30)).ok, true); assert.equal(LD.ladProof(R(40).map(r => ({ ...r, d: -r.d }))).ok, false);
  assert.match(LD.ladProof(R(30)).why, /② 사짐 30/);
  // v228.45 검사 고침: ② 안 사진 줄(지는 신호 → d = +반)만으로는 증명 안 됨 · ② 사진 줄 30번↑ 평균 > 0
  const miss = Array.from({ length: 40 }, (_, i) => ({ d: 0.25 + (i % 2) * 0.01, f2: 0 }));
  assert.equal(LD.ladProof(miss).ok, false, '② 안 사진 줄만 → 증명 아님'); assert.equal(LD.ladProof(miss).f2, 0);
  assert.equal(LD.ladProof([...miss, ...R(29)]).ok, false, '② 사진 29번 → 아직');
  assert.equal(LD.ladProof([...miss, ...R(30).map(r => ({ ...r, d: -r.d }))]).ok, false, '② 사진 줄 평균 − → 아님 (안 사진 줄 + 는 안 셈)');
  assert.equal(LD.ladProof([...miss, ...R(30)]).ok, true);
});

test('👀⚡ ⑥ 엔진: 신호 → 그림자 줄 (증명 전엔 안 삼) · 증명 + ⚙ auto → 데스크 매수 길(deskTry · 종류 표시 · 첫 20번 ×0.5) · ⚙ 그림자는 안 삼', async () => {
  mem.clear();
  const { e } = engine(); const now = Date.now(), m = 'KRW-A';
  e.dkS = { coins: [m], pins: [], prof: { [m]: { atrPct: 0.3, sK: 1, tK: 2 } }, cand: [], days: {}, selAt: now, hist: [], since: { [m]: 1 } };
  e.prices = { [m]: 1000.2 }; e.dkBk = { [m]: book(1000.3, 1000, now, 5e3, 5e3) };
  const fl = []; for (let i = 0; i < 20; i++) fl.push({ t: now - 25e3 + i * 1000, v: 1e5, b: 1, p: 999.8 + i * 0.02 });
  e.dkFl = { [m]: fl }; e.dkC = { [m]: { smp: { val: Array(40).fill(2e5), br: [], imb: [] } } };
  const tries = []; e.deskTry = async (mm, x) => { tries.push(x); return { no: 'x' }; }; e.deskNetK = () => -50; // 기대 관문은 따로 시험 (여기선 통과)
  let r = e.yjEval(m, now); assert.equal(r.length, 1); assert.equal(r[0].kind, 'flow'); assert.equal(r[0].live, false);
  const sh = e.deskL().yjOpen.at(-1); assert.equal(sh.k, 'flow'); assert.equal(sh.mk, 0); assert.ok(sh.tv.br >= 0.99 && sh.tv.vm === 20); assert.equal(sh.bid, 1000);
  assert.equal(tries.length, 0, '증명 전엔 안 삼'); assert.equal(e.yjEval(m, now + 1000).length, 0, '같은 코인·종류 5분에 한 번');
  // 증명됨 → deskTry (종류 sk · ×0.5)
  e.yjS().flow.pf = { ok: true, n: 30, m: 0.2, t: 3 }; e.yjC = {};
  r = e.yjEval(m, now + 2000); assert.equal(r[0].live, true, JSON.stringify(e.yjLive('flow'))); assert.equal(tries.length, 1);
  assert.equal(tries[0].sk, 'flow'); assert.equal(tries[0].dsz, 0.5); assert.equal(tries[0].mkt, false); assert.equal(tries[0].entry, 1000); assert.match(tries[0].why, /⚡ 체결 몰림/);
  // ⚙ 그림자 · 자동 되돌리기 쉼
  e.cfg.yjFlow = 'shadow'; e.yjC = {}; e.yjEval(m, now + 3000); assert.equal(tries.length, 1, '⚙ 그림자만');
  e.cfg.yjFlow = 'auto'; e.yjS().flow.off = { until: now + 1e9, sum: -1 }; e.yjC = {}; e.yjEval(m, now + 4000); assert.equal(tries.length, 1, '3일 쉼');
  e.cfg.yjFlow = 'off'; e.yjC = {}; assert.equal(e.yjEval(m, now + 5000).length, 0, '⚙ 끔 = 그림자도 없음');
  // 👀 업비트: 업비트 값 기록 → 신호 (바로 삼 · 목표 = 남은 차이 + 0.1)
  e.cfg.yjFlow = 'off'; e.yjS().uplead.pf = { ok: true, n: 30, m: 0.2, t: 3 }; e.yjC = {};
  e.yuH = { [m]: [{ t: now - 20e3, u: 1000, b: 1000.2 }, { t: now - 500, u: 1006, b: 1000.2 }] };
  r = e.yjEval(m, now); assert.equal(r[0].kind, 'uplead'); assert.equal(tries.at(-1).sk, 'uplead'); assert.equal(tries.at(-1).mkt, true); assert.equal(tries.at(-1).tg, 0.7); assert.equal(tries.at(-1).entry, 1000.3);
  e.yjC = {}; e.dkBk = { [m]: book(1000.3, 1000, now, 5e3, 50) }; assert.equal(e.yjEval(m, now).length, 0, '매도 호가 얇음');
  // 그림자 걸음 → 줄 (yjRows) · 증명 요약 (ds.yj)
  const v = e.deskL(); v.yjOpen = [{ k: 'flow', at: now, m, bid: 1000, ask: 1000.3, mk: 1, s: 0.5, tg: 0.8, rt: 0.2, st: 'wait', ev: 1, tv: { br: 0.8, vm: 4 } }];
  e.dkPx = {}; e.prices[m] = 1000.3; e.yjStep(now); e.prices[m] = 1010; e.yjStep(now + 1000);
  assert.equal(v.yjOpen.length, 0); assert.equal(v.yjRows.at(-1).why, 'target'); assert.equal(v.yjRows.at(-1).k, 'flow'); assert.deepEqual(v.yjRows.at(-1).tv, { br: 0.8, vm: 4 });
  e.yjSlow(now); assert.equal(e.yjS().flow.pf.n, 1); assert.equal(e.yjS().flow.pf.ok, false);
});

test('🔧 ⑦ 엔진: 데스크 B·C·E 가 자동 조정 기준을 씀 (auto 만) · 줄에 그때 값(tv) · 일지 꼬리표 (yk · tn)', async () => {
  mem.clear();
  const { e } = engine();
  e.yjS().tn = { k: { B: { v: { q: 0.86 } }, E: { v: { rsi: 22 } } } };
  assert.equal(e.yjThr('B', 'q'), 0.86); assert.equal(e.yjThr('C', 'q'), 0.75); assert.equal(e.yjThr('E', 'rsi'), 22); assert.equal(e.yjTunedKinds(), 'B,E');
  e.cfg.yjTune = 'shadow'; assert.equal(e.yjThr('B', 'q'), 0.8); assert.equal(e.yjTunedKinds(), '');
  const src = read('app/js/desk.js');
  assert.match(src, /famB\(fs, smp, thr\('B', 'q', DK\.p80\)\)/); assert.match(src, /famC\(imb, smp\.imb, W, ask, thr\('C', 'q', DK\.p75\)\)/); assert.match(src, /wallP, 1\.5, thr\('E', 'rsi', 25\)\)/);
  assert.deepEqual(D.tvOf({ br: 0.7 }, { br: Array(40).fill(0).map((_, i) => i / 40), imb: [] }, null, { rsiMin: 21.234 }), { Bq: 0.725, Ersi: 21.23 });
  assert.equal(D.tvOf({}, {}, null, null), null);
  for (const re of [/\.\.\.\(s\.tv \? \{ tv: s\.tv \} : \{\}\) \/\* 🔧/, /\.\.\.\(wide \? \{ wd: 1 \} : \{\}\), \.\.\.\(tv \? \{ tv \} : \{\}\) \};\n(?:      try \{ drTag\(this, sh, now\); \} catch[^\n]*\n)?      (?:if \(!sgX\) )?v\.open\.push\(sh\);\n      (?:if \(!sgX\) \{ )?try \{ this\.ladShadow/, /this\.yjTick\?\.\(now\)/, /yjInstall\(\{ shStep, deskStop/]) assert.match(src, re);
  // deskTry → codeBuy: 종류·바뀐 기준 꼬리표 (일지 ai) · 재진입 안 함 · 깔때기 안 셈
  e.cfg.yjTune = 'auto'; book(1001); e.dkBk = { 'KRW-A': book(1001) };
  const seen = []; e.codeBuy = async o => { seen.push(o); return { no: 'test' }; };
  await e.deskTry('KRW-A', { name: '에이', why: '⚡', entry: 1000, ask: 1001, last: 1000, sp: 0.1, stopPct: 0.6, tg: 1.2, rt: 0.18, need: -5, mkt: true, f: { flow: 1 }, en: 0.4, sk: 'flow', dsz: 0.5 });
  assert.equal(seen.length, 1, JSON.stringify(seen)); assert.deepEqual(seen[0].ai, { yk: 'flow', tn: 'B,E' }); assert.match(seen[0].thesis, /⚡ 체결 몰림/); assert.match(seen[0].text, /^⚡ /);
  assert.equal(seen[0].extra(null).dk.sk, 'flow'); assert.equal(seen[0].lad, undefined, '바로 사기(시장가)는 나눠 사기 안 함');
  assert.equal(e.dkRe?.['KRW-A'], undefined, '새 신호 종류는 재진입 기억 안 함');
});

test('🪜 ⑧ 엔진: 증명된 나눠 사기 → 반만 사고 ② 는 매수호가가 내려오면 같은 보유에 (평균·목표 새로 · 손절선 그대로) · 증명 전·최소 주문·60초', async () => {
  mem.clear(); book(1001);
  let g = engine(); const X = { name: '에이', why: 'VWAP 눌림', entry: 1000, ask: 1001, last: 1000, sp: 0.1, stopPct: 0.6, tg: 1.2, rt: 0.18, need: -5, mkt: false, su: null, f: { A: 1, B: 1, C: 1, F: 1 }, en: 0.4 };
  g.e.dkWarn = { at: Date.now(), set: new Set() };
  await g.e.deskTry('KRW-A', X); assert.equal(g.buys.length, 1); assert.equal(g.e.st.positions[0].lad, undefined, '증명 전엔 한 번에');
  const full = g.buys[0].krw;
  mem.clear(); book(1001); g = engine(); g.e.dkWarn = { at: Date.now(), set: new Set() };
  g.e.ladS().pf = { ok: true, n: 30, m: 0.1, t: 2 };
  await g.e.deskTry('KRW-A', X); assert.equal(g.buys.length, 1);
  assert.ok(Math.abs(g.buys[0].krw - Math.floor(full / 2)) <= 1, `${g.buys[0].krw} vs ${full}`);
  const pos = g.e.st.positions[0]; assert.equal(pos.lad.st, 'wait'); assert.equal(pos.ai.lad, 1); assert.equal(pos.lad.p2, 999); assert.ok(pos.lad.rest >= full - pos.lad.k1 - 1);
  const stop0 = pos.stop, qty0 = pos.qty;
  const now = Date.now(); g.e.prices = { 'KRW-A': 999.5 }; g.e.dkBk = { 'KRW-A': book(1000, 999.5, now) }; BK.bookPut('KRW-A', [{ bid_price: 999.5, ask_price: 1000, bid_size: 300, ask_size: 100 }], now);
  g.e.ladWatch(now); await wait(20); assert.equal(g.buys.length, 1, '매수호가 999.5 > ② 999 → 아직');
  g.e.dkBk = { 'KRW-A': book(999.5, 999, now) }; BK.bookPut('KRW-A', [{ bid_price: 999, ask_price: 999.5, bid_size: 300, ask_size: 100 }], now);
  g.e.ladWatch(now); await wait(40);
  assert.equal(g.buys.length, 2); assert.equal(g.buys[1].plan.posId, pos.id); assert.equal(g.buys[1].px, 999); assert.equal(g.buys[1].plan.maker.skip, true); assert.equal(g.buys[1].krw, pos.lad.rest);
  assert.equal(pos.lad.st, 'done'); assert.equal(pos.stop, stop0, '손절선 그대로'); assert.ok(pos.qty > qty0);
  assert.ok(pos.entry < 1000 && pos.entry > 999); assert.ok(Math.abs(pos.target - pos.entry * 1.012) < 1e-6, '목표는 새 평균'); assert.equal(pos.ai.lad, 2);
  g.e.ladWatch(now + 1000); await wait(20); assert.equal(g.buys.length, 2, '두 번 안 삼');
  // 60초 지나면 끝 · 값이 달아나면 끝
  const p2 = { id: 'x', via: 'desk', market: 'KRW-A', stop: 990, lad: { st: 'wait', until: now - 1, e0: 1000, p2: 999, tp: 1.2, rest: 6000 } }; g.e.st.positions.push(p2); g.e.ladWatch(now); assert.equal(p2.lad.st, 'time');
  p2.lad = { st: 'wait', until: now + 1e5, e0: 1000, p2: 999, tp: 1.2, rest: 6000 }; g.e.prices['KRW-A'] = 1007; g.e.ladWatch(now); assert.equal(p2.lad.st, 'run');
  // v228.45 검사 고침: 자동 매수 끔 · 직접 주문(hand) → ② 안 냄
  for (const [ao, sa, mode] of [[false, false, undefined], [true, false, 'hand']]) {
    const nb = g.buys.length, o = { id: 'y' + mode, via: 'desk', market: 'KRW-A', stop: 990, lad: { st: 'wait', until: now + 1e5, e0: 1000, p2: 999, tp: 1.2, rest: 6000 } };
    const k0 = g.e.cfg.mode, dp = (k, v) => Object.defineProperty(g.e, k, { value: v, configurable: true }); dp('autoOn', ao); dp('scalpAuto', sa); if (mode) g.e.cfg.mode = mode;
    g.e.prices['KRW-A'] = 999; g.e.st.positions.push(o); g.e.ladWatch(now); await wait(20);
    assert.equal(o.lad.st, 'auto'); assert.equal(g.buys.length, nb, '② 안 삼');
    o.lad.st = 'wait'; assert.equal(await g.e.ladAddNow(o), null); assert.equal(o.lad.st, 'auto'); assert.equal(g.buys.length, nb);
    delete g.e.autoOn; delete g.e.scalpAuto; g.e.cfg.mode = k0; g.e.st.positions = g.e.st.positions.filter(p => p !== o);
  }
  // 반이 최소 주문보다 작으면 한 번에
  assert.equal(g.e.ladPlanBuy({ d2: 0.1 }, 10000), null); assert.equal(g.e.ladPlanBuy({ d2: 0.1 }, 20000).k1, 10000);
  // ⚙ 그림자 · 끔
  g.e.cfg.yjLadder = 'shadow'; assert.equal(g.e.ladLive().live, false); assert.equal(g.e.ladPlanFor('KRW-A', X), null);
  g.e.cfg.yjLadder = 'off'; assert.equal(g.e.ladShadow('KRW-A', { bid: 1000, s: 0.6, tg: 1.2, rt: 0.2 }, now), null);
  g.e.cfg.yjLadder = 'auto'; assert.ok(g.e.ladShadow('KRW-A', { bid: 1000, ask: 1001, s: 0.6, tg: 1.2, rt: 0.2 }, now)); assert.equal(g.e.ladShadow('KRW-A', { bid: 1000, mk: 1, s: 0.6, tg: 1.2 }, now), null, '바로 사기는 그림자 없음');
  // 실전 나눠 산 거래 손해 → 3일 그림자
  const tr = Array.from({ length: 10 }, (_, i) => ({ via: 'desk', ai: { lad: 1 }, pct: -0.3, at: new Date(Date.now() - 1e6 + i).toISOString(), mode: 'live' }));
  assert.equal(LD.ladRecent(tr).off, true); assert.equal(LD.ladRecent(tr.slice(0, 9)).off, false);
});

test('⚙ ⑨ 설정 네 곳 · 📋 현황판 · 서비스 워커 · 업비트 경로 그대로 · README', () => {
  const html = read('app/index.html'), main = read('app/js/main.js');
  for (const k of ['yjUp', 'yjFlow', 'yjTune', 'yjLadder']) {
    assert.equal(S.DEFAULT_SETTINGS[k], 'auto', k);
    assert.equal(U.FIELDS[k][0], 'proof', k); assert.ok(U.FIELDS[k][1].length <= 24 && U.FIELDS[k][2].length <= 40, k);
    assert.match(html, new RegExp(`<select name="${k}"><option value="auto">[^<]*</option><option value="shadow">[^<]*</option><option value="off">`), k);
  }
  assert.match(main, /for \(const k of \['yjUp', 'yjFlow', 'yjTune', 'yjLadder'\]\) if \(f\.elements\[k\]\) f\.elements\[k\]\.value =/);
  assert.match(main, /for \(const k of \['yjUp', 'yjFlow', 'yjTune', 'yjLadder'\]\) if \(f\.elements\[k\]\) c\[k\] =/);
  const rows = LV.leverRows({}); for (const k of ['yjUp', 'yjFlow', 'yjTune', 'yjLadder']) { const r = rows.find(x => x.key === k); assert.ok(r && !r.err, k); }
  assert.match(rows.find(x => x.key === 'yjTune').sub, /^🔧 유진 기준: /);
  mem.set('pt.deskSt', JSON.stringify({ coins: [], yj: { tn: { k: { B: { v: { q: 0.82 } } } }, flow: { pf: { ok: true, n: 31, m: 0.2, t: 2.5 } } } }));
  const r2 = LV.leverRows({}); assert.match(r2.find(x => x.key === 'yjTune').sub, /B q 0\.82 \(기본 0\.8\)/); assert.equal(r2.find(x => x.key === 'yjFlow').state, 'open'); assert.equal(LV.leverRows({ yjFlow: 'shadow' }).find(x => x.key === 'yjFlow').state, 'shadow');
  const sw = read('app/sw.js'); for (const f of ['deskup', 'flowcalc', 'desktune', 'deskladder']) assert.ok(sw.includes(`'js/${f}.js'`), f);
  const up = read('app/js/upbit.js'); assert.match(up, /tickerD: \{ direct: ms => `https:\/\/api\.upbit\.com\/v1\/ticker\?markets=\$\{ms\.join\(','\)\}`, relay: ms => `\/upbit\/ticker\/\$\{ms\.join\(','\)\}` \}/);
  assert.ok(!/fetch\(/.test(read('app/js/deskup.js')), '받기는 upGet 만');
  const rd = read('app/README.md'); assert.ok(rd.indexOf('## v228.53 🖥 유진 업그레이드') >= 0 && rd.indexOf('## v228.53') < rd.indexOf('\n## v228.52'));
  // broker.js 안 바꿈 · 엔진 본문 안 바꿈 (데스크 쪽 고리만)
  assert.ok(!/lad|yj/.test(read('app/js/broker.js').match(/v228\.45/g)?.join('') || ''));
  assert.ok(!read('app/js/engine.js').includes('v228.259'));
});
