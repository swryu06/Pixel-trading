// 🐘 v187 큰 코인 나눠 사기: 🐘 길로 살 때만 1차 50% · 내리면 25% · 25% (손절선 위만 · 합계 ≤ 한 번에 금액) · 짝 그림자 → 증명 → 실전
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const G = await import('../../app/js/biglane.js');
const D = await import('../../app/js/bigdca.js');
const F = await import('../../app/js/famcrit.js');
const L = await import('../../app/js/levers.js');
const B = await import('../../app/js/backup.js');
const U = await import('../../app/js/settingsui.js');
const R = await import('../../app/js/risk.js');
const H = await import('../../app/js/dash.js');
const SBbar = (await import('../../app/js/scorebar.js')).barCrit;
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const gauss = r => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
const kstOf = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const close = (a, b, eps = 1e-3) => Math.abs(a - b) <= eps;

// ── ① 자리 · 몫 · 한도 ─────────────────────────────────────────────────────
(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('🐘 자리: d1 = max(0.6, 0.8×ATR) · d2 = max(1.0, 1.3×ATR) · 손절선 위일 때만 · 지금 계획 숫자면 3차는 늘 손절선 아래', () => {
  assert.deepEqual(D.dcaLegs(0.8, 0.5), { d1: 0.6, d2: 1, l2: true, l3: false });
  assert.deepEqual(D.dcaLegs(1.2, 1), { d1: 0.8, d2: 1.3, l2: true, l3: false });
  assert.deepEqual(D.dcaLegs(1.5, 1), { d1: 0.8, d2: 1.3, l2: true, l3: true }, '손절이 더 넓으면 3차도');
  assert.deepEqual(D.dcaLegs(1.2), D.dcaLegs(1.2, 1), 'ATR 없으면 손절에서 되돌림');
  for (const a of [0, 0.3, 0.6, 0.9, 1.5, 3]) { const p = G.bigPlan(a, 0.18), g = D.dcaLegs(p.sl, a); assert.equal(g.l2, true); assert.equal(g.l3, false, `ATR ${a}`); }
  // 1차 금액: S 의 50% · 2차 몫이 5,000원 못 되면 나눠 사지 않음 (한 번에)
  assert.deepEqual(D.dcaFirst(40000, { sl: 1.2, atr: 1 }), { S: 40000, k1: 20000, k2: 10000, d1: 0.8, d2: 1.3, l3: 0 });
  assert.equal(D.dcaFirst(19999, { sl: 1.2, atr: 1 }), null);
  assert.equal(D.dcaFirst(40000, { sl: 0.5, atr: 1 }), null, '2차 자리가 손절선 아래');
});

const dpos = (o = {}, p = { S: 40000, d1: 0.8, d2: 1.3, l3: 1 }, t0 = 1e12) => ({ id: 'd1', market: 'KRW-BTC', name: '비트코인', scalp: true, mode: 'dry', qty: 1, entry: 100, cost: 20000, stop: 98.5, initStop: 98.5, target: 101.8, openedAt: t0, big4: { sl: 1.5, tp: 1.8, be: 0.6, bt: 0.18, maxMin: 240 }, dca: D.dcaInit(p, 100, 20000, t0), ...o });
test('🐘 지금 더 살 몫: 자리 아래 · 손절선 위 · 150분 안 · 차례대로 · 합계는 S 를 절대 안 넘음', () => {
  const t0 = 1e12, p = dpos();
  assert.equal(p.dca.until, t0 + 150 * 60e3); assert.equal(p.dca.filled, 1); assert.equal(p.dca.legs.length, 3);
  assert.equal(D.dcaNext(p, 99.5, t0 + 60e3), null, '자리 위');
  assert.deepEqual(D.dcaNext(p, 99.2, t0 + 60e3), { i: 1, trig: 99.2, krw: 10000 });
  assert.deepEqual(D.dcaNext(p, 98.6, t0 + 60e3), { i: 1, trig: 99.2, krw: 10000 }, '둘 다 지나도 2차부터');
  assert.equal(D.dcaNext(p, 98.5, t0 + 60e3), null, '손절선 = 안 삼');
  assert.equal(D.dcaNext(p, 98.4, t0 + 60e3), null, '손절선 아래 = 안 삼 (손절은 감시가)');
  assert.deepEqual(D.dcaNext(p, 99.2, t0 + 150 * 60e3), { end: 'time' }, '150분 지나면 그만');
  p.dca.legs[1].f = 1; p.dca.spent = 39000;
  assert.deepEqual(D.dcaNext(p, 98.7, t0), { i: 2, trig: 98.7, krw: 1000 }, '합계 S 까지만');
  p.dca.legs[2].f = 1; assert.deepEqual(D.dcaNext(p, 98.6, t0), { end: 'done' });
  // 3차 자리가 손절선 아래 (지금 계획) → 3차 꺼짐
  const q = dpos({ stop: 98.8, big4: { sl: 1.2, tp: 1.8, be: 0.6, bt: 0.18 } }, { S: 40000, d1: 0.8, d2: 1.3, l3: 0 });
  assert.equal(q.dca.legs[2].off, 1); q.dca.legs[1].f = 1; assert.deepEqual(D.dcaNext(q, 98.9, t0), { end: 'done' });
  // 큰 길 계획이 지워지면(➕ 보통 회의) 아무것도 안 함
  assert.equal(D.dcaNext({ ...p, big4: undefined }, 99, t0), null);
  // 몫 합계 ≤ S (모든 경우)
  for (const S0 of [20000, 33333, 40001, 1e6]) { const f = D.dcaFirst(S0, { sl: 1.5, atr: 1 }); assert.ok(f.k1 + 2 * f.k2 <= S0); }
});

// ── ② 짝 되짚기 ───────────────────────────────────────────────────────────
const T0 = Date.parse('2026-12-01T01:02:00Z'), HS = Math.floor(T0 / 3600e3) * 3600e3, H60 = HS - 3600e3;
const E = (o = {}) => ({ at: T0, m: 'KRW-ETH', px: 100, sl: 0.9, tp: 1.5, be: 0.6, bt: 0.2, atr: 0.6, e20: 101, e50: 100, h60: H60, pv: G.BIG_V, ok4: 1, ...o });
// 5분봉: T0−50분 ~ T0+250분 · 기본 값 100 · f(시작 ms) 로 바꿈
const bars5 = (f = () => null) => { const out = [], s0 = Math.floor((T0 - 50 * 60e3) / 300e3) * 300e3; for (let s = s0; s < T0 + 250 * 60e3; s += 300e3) { const b = f(s) || {}; out.push({ t: kstOf(s), open: b.o ?? 100, high: b.h ?? 100.05, low: b.l ?? 99.95, close: b.c ?? 100 }); } return out; };
const at = k => Math.floor(T0 / 300e3) * 300e3 + k * 300e3; // 들어간 봉 뒤 k 번째 봉 시작
const RT = 0.18;
test('📏 짝 되짚기: 안 내리면 나눠서 = 한 번에 × 0.5 (안 채운 몫은 0) · 몫마다 비용', () => {
  const bs = bars5(), one = G.replay4h(E(), bs, RT, 0.02), sp = D.replaySplit(E(), bs, RT, 0.02);
  assert.equal(one.xw, 'tm'); assert.equal(sp.nl, 1);
  assert.ok(close(sp.ns, 0.5 * one.net), `${sp.ns} vs ${one.net}`);
  assert.equal(D.replaySplit(E({ e20: undefined }), bs, RT), null, '예전 줄 (EMA 시작값 없음) → 채점 안 함');
  assert.equal(D.replaySplit(E(), bs.slice(0, 20), RT), null, '봉 모자람');
});
test('📏 짝 되짚기: 자리에 오면 그 값 + 비용으로 채움 · 목표는 평균 기준 · 같은 봉 손절이면 손절 먼저 (안 채움)', () => {
  // 3번째 봉에서 99.35 까지 (자리 99.4 · 손절 99.1 은 안 닿음) → 12번째 봉 고가 101.4 (평균 목표 ≈ 101.297 · 한 번에 목표 101.5 는 안 닿음)
  const bs = bars5(s => (s === at(3) ? { l: 99.35, c: 99.6 } : s === at(12) ? { h: 101.4, c: 101 } : s > at(12) ? { o: 100.5, h: 100.55, l: 100.45, c: 100.5 } : null));
  const one = G.replay4h(E(), bs, RT), sp = D.replaySplit(E(), bs, RT);
  assert.equal(one.xw, 'tm'); assert.equal(sp.nl, 2);
  const avg = (0.5 * 100 + 0.25 * 99.4) / 0.75, tgt = avg * 1.015;
  const want = 0.5 * ((tgt / 100 - 1) * 100 - RT) + 0.25 * ((tgt / 99.4 - 1) * 100 - RT);
  assert.ok(close(sp.ns, want), `${sp.ns} vs ${want}`);
  assert.ok(sp.ns > one.net, '평균 목표로 일찍 익절');
  // 같은 봉에서 자리와 손절 둘 다 → 손절 먼저 · 2차 안 채움
  const b2 = bars5(s => (s === at(3) ? { l: 99.0, c: 99.2 } : null)), o2 = G.replay4h(E(), b2, RT), s2 = D.replaySplit(E(), b2, RT);
  assert.equal(o2.xw, 's'); assert.equal(s2.nl, 1); assert.ok(close(s2.ns, 0.5 * o2.net), `${s2.ns} ${o2.net}`);
  // 채운 뒤 계속 내려 손절: 1·2차 모두 손절 · 비용 0.75 몫
  const b3 = bars5(s => (s === at(3) ? { l: 99.35, c: 99.4 } : s === at(5) ? { l: 99.0, c: 99.05 } : null)), s3 = D.replaySplit(E(), b3, RT);
  const stop = 99.1, w3 = 0.5 * ((stop / 100 - 1) * 100 - RT) + 0.25 * ((stop / 99.4 - 1) * 100 - RT);
  assert.equal(s3.nl, 2); assert.ok(close(s3.ns, w3), `${s3.ns} vs ${w3}`);
  assert.ok(s3.ns > G.replay4h(E(), b3, RT).net, '손절선은 첫 값 기준 그대로 → S 의 % 로는 한 번에보다 덜 잃음');
  // 들어간 봉에서는 안 채움
  const b4 = bars5(s => (s === at(0) ? { l: 99.3 } : null)); assert.equal(D.replaySplit(E(), b4, RT).nl, 1);
});
test('📏 짝 되짚기: 1시간 오름세가 깨지면 · BTC 15분 급락이면 · 150분 뒤면 안 채움', () => {
  const dip = k => s => (s === at(k) ? { l: 99.35, c: 99.6 } : null);
  // 오름세 깨짐: 다음 1시간 봉 종가(HS+55분 시작 5분봉)가 아주 낮음 → EMA20 < EMA50
  const k1 = Math.ceil((HS + 3600e3 - at(0)) / 300e3) + 1; // 그 시간 뒤 봉
  const brk = bars5(s => (s === HS + 55 * 60e3 ? { l: 99.5, c: 99.5 } : dip(k1)(s)));
  assert.equal(D.replaySplit(E({ e20: 100.02, e50: 100 }), brk, RT).nl, 1, '오름세 깨짐');
  assert.equal(D.replaySplit(E({ e20: 101, e50: 100 }), brk, RT).nl, 2, '오름세 그대로면 채움');
  // BTC 급락 (그 봉 시작 15분 전보다 −1%)
  const bs = bars5(dip(6)), btc = bars5(s => (s >= at(4) ? { o: 99, h: 99, l: 98.9, c: 99 } : null));
  assert.equal(D.replaySplit(E(), bs, RT, 0, btc).nl, 1, 'BTC 급락 → 안 채움');
  assert.equal(D.replaySplit(E(), bs, RT, 0, bars5()).nl, 2, 'BTC 괜찮음 → 채움');
  assert.equal(D.replaySplit(E(), bs, RT, 0, null).nl, 2, 'BTC 봉 모름 → 막지 않음');
  // 150분 뒤
  assert.equal(D.replaySplit(E(), bars5(dip(31)), RT).nl, 1, '150분 뒤');
  assert.equal(D.replaySplit(E(), bars5(dip(29)), RT).nl, 2, '150분 안');
});

// ── ③ 짝 증명 ─────────────────────────────────────────────────────────────
const D0 = Date.parse('2026-11-01T03:00:00Z');
// 하루 cl 묶음 · 묶음마다 한 줄 (다른 코인·시각) · net ~ N(mu, 1) · ns = net·0.75 + diff
const world = (days, mu, dMu, seed, dSd = 0.3) => { const r = rng(seed), out = []; for (let d = 0; d < days; d++) for (let c = 0; c < 3; c++) { const net = mu + gauss(r), diff = dMu + dSd * gauss(r); out.push({ at: D0 + d * 86400e3 + c * 2 * 3600e3, m: G.BIG_COINS[c], net, ns: net + diff, pv: G.BIG_V, ok4: 1 }); } return out; };
const replayDays = (log, mode = 'auto') => { let s = {}, first = null; const all = D.dcaDays(log, D0 + 400 * 86400e3); for (let i = 1; i <= all.length; i++) { const x = D.dcaStep(s, all.slice(0, i), D0 + i * 86400e3, mode); s = x.s; if (x.change?.kind === 'open' && first == null) first = i; } return { s, first }; };
test('📋 짝 증명: 8일↑ · 묶음 20개↑ · 차이 + · t ≥ 기준 · 나눠서 평균도 + · 2번 연속 (위약 세계는 거의 안 켜짐 · 진짜 차이는 켜짐)', () => {
  F.setFamK(null);
  assert.equal(D.dcaCrit(10), F.riskCrit(10, SBbar, 1));
  let fp = 0; const W = 120;
  for (let w = 0; w < W; w++) if (replayDays(world(30, 0.2, 0, 1000 + w)).first != null) fp++;
  assert.ok(fp / W <= 0.05, `위약 ${fp}/${W}`);
  let pw = 0; for (let w = 0; w < 20; w++) if (replayDays(world(30, 0.2, 0.25, 5000 + w)).first != null) pw++;
  assert.ok(pw >= 18, `힘 ${pw}/20`);
  const r = replayDays(world(30, 0.2, 0.25, 7)); assert.ok(r.first >= 9, `처음 ${r.first}일`); assert.equal(r.s.open, true); assert.equal(r.s.k, F.famK());
  // 차이는 + 지만 나눠서 자체가 − → 안 켬
  assert.equal(replayDays(world(30, -1.5, 0.3, 9)).first, null, '나눠서 평균 −');
  // 날짜·묶음 모자람
  assert.equal(replayDays(world(6, 0.2, 0.5, 3)).first, null, '8일 안 됨');
  // 살 수 있던 신호(ok4)만 · 한 번에 net 그대로 (나눠서 없는 줄은 짝에서 빠짐)
  const lg = world(10, 0.2, 0.3, 4); lg[0].ok4 = 0; delete lg[1].ns;
  assert.equal(D.dcaDays(lg, D0 + 30 * 86400e3)[0].xs.length, 1);
  assert.equal(G.bigDays(lg, D0 + 30 * 86400e3, G.BIG_V)[0].xs.length, 2, 'v186 증명은 그대로');
});
test('📋 짝 증명: 시험 기간 (켠 뒤 20일 · 차이 평균 + 아님 → 닫음 · cut) · 증명 풀림 → 닫음 · 닫힌 뒤엔 그 뒤 날짜로만', () => {
  F.setFamK(null);
  const good = world(30, 0.2, 0.3, 7), r = replayDays(good); assert.equal(r.s.open, true);
  const from = r.s.from, bad = [...good, ...world(45, 0.2, -0.6, 8).slice(30 * 3)];
  let s = r.s, ch = null; const all = D.dcaDays(bad, D0 + 400 * 86400e3);
  for (let i = all.findIndex(x => x.d === from) + 2; i <= all.length && !ch; i++) { const x = D.dcaStep(s, all.slice(0, i), D0 + i * 86400e3); s = x.s; ch = x.change; }
  assert.equal(ch?.kind, 'close'); assert.ok(['probation', 'proof'].includes(ch.why)); assert.ok(s.cut > from); assert.equal(s.open, false);
  assert.equal(D.dcaProof(all.filter(x => x.d <= s.cut), s.cut).D, 0, 'cut 뒤 날짜만'); assert.ok(D.dcaProof(all, s.cut).D <= all.filter(x => x.d > s.cut).length);
  assert.equal(F.probFail(6, -0.1), true);
});
test('📋 틱: ⚙ 끔 → 열림 지움 (cut 남김) · 💽 큰 저장소 못 엶·🪟 보기만 → 쉼 · 그림자 → 자동은 그날부터 시험', () => {
  mem.clear(); S.storeIssue.bigHold = '';
  S.save(D.DCA_KEY, { pv: D.DCA_V, g: { open: true, mode: 'auto', cut: '2026-11-03', k: 18 } });
  assert.equal(D.dcaProofTick({ bigDca: 'off' }), null); assert.deepEqual(D.dcaState().g, { cut: '2026-11-03' });
  S.storeIssue.bigHold = 'ro'; try { assert.equal(D.dcaProofTick({ bigDca: 'auto' }), null); } finally { S.storeIssue.bigHold = ''; }
  S.storeIssue.bigHold = 'fail'; try { assert.equal(D.dcaProofTick({ bigDca: 'auto' }), null); } finally { S.storeIssue.bigHold = ''; }
  const s = { open: true, mode: 'shadow' }; assert.equal(D.dcaSync(s, 'auto', '2026-12-01'), true); assert.equal(s.from, '2026-12-01');
  assert.match(D.dcaText({ kind: 'open', B: 9, n: 25, m: 0.2, t: 4, crit: 3.5, sM: 0.3, mode: 'auto' }), /나눠 사기 켬/);
  assert.match(D.dcaText({ kind: 'close', why: 'probation', D: 6, m: -0.1, mode: 'auto' }), /끔/);
});

// ── ④ 실전 ───────────────────────────────────────────────────────────────
async function engine(px = 1000) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : k === 'log' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, driftWait: false, waitEntry: false, confirmEntry: false, chaseWait: false, autopsy: false, splitBuy: false, strongExit: false, exitPick: false, dangerSize: false, agreeSize: false, bigLane: 'auto', bigDca: 'auto', capitalKRW: 1e7 });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e7; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0; e.st.day.startEquity = 1e7;
  e.ph = () => ({ phase: 'trade', minutesLeft: 400, end: 1260, kst: { date: e.st.day.date, min: 900 } });
  const calls = [];
  e.api = {
    ticker: async m => { calls.push('ticker'); return [].concat(m).map(x => ({ market: x, trade_price: px, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })); },
    candles: async (m, u) => { calls.push(`${m}:${u}`); return []; }, orderbook: async () => [], warnings: async () => [],
  };
  const buys = []; const b0 = e.broker.buy.bind(e.broker); e.broker.buy = async (...a) => { buys.push(a); return b0(...a); };
  return { e, said, calls, buys };
}
const res = (o = {}) => ({
  market: 'KRW-AAA', name: '에이', regime: 'risk_on', decision: 'BUY', need: 2,
  pick: { market: 'KRW-AAA', name: '에이', seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7, weather: { tier: 'clear', mult: 1, word: '맑음', pctile: 20, hours: 70 } }, sf: { m5: { atrPct: 0.4 } }, f: { atrPct: 1 } },
  plan: { stop_price: 993, target_price: 1012 }, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: 90 },
  zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {}, ...o,
});
const bigOpen = (o = {}) => S.save(G.STATE_KEY, { pv: G.BIG_V, g: { open: true, full: true, mode: 'auto', at: 1, k: 18, look: {}, ...o } });
const dcaOpen = (o = {}) => S.save(D.DCA_KEY, { pv: D.DCA_V, g: { open: true, mode: 'auto', at: 1, k: 18, look: {}, ...o } });
const clean = () => { mem.clear(); S.storeIssue.bigHold = ''; S.save('journal', []); G._resetBigCache(); F.setFamK(null); };
const plan = { ...G.bigPlan(1, 0.18), atr: 1 }; // 손절 1.2 · 목표 1.8 · d1 0.8 · d2 1.3 (3차는 손절선 아래 → 꺼짐)
const bigFocus = { market: 'KRW-AAA', name: '에이', big: plan };
const up60 = Array.from({ length: 80 }, (_, i) => { const c = 100 * (1 + 0.003 * i); return { open: c, high: c * 1.001, low: c * 0.999, close: c }; });
const dn60 = Array.from({ length: 80 }, (_, i) => { const c = 100 * (1 - 0.003 * i); return { open: c, high: c * 1.001, low: c * 0.999, close: c }; });
const stamp60 = (cs, now) => { const u = 3600e3, end = Math.floor(now / u) * u; return cs.map((b, i) => ({ ...b, t: kstOf(end - (cs.length - i) * u) })); };
const trendIs = (e, cs, now = Date.now()) => { e.dcaC60 = { 'KRW-AAA': { at: now, try: now, c60: stamp60(cs, now) } }; };
async function bought(o = {}) {
  clean(); bigOpen(); dcaOpen(o.dca);
  const x = await engine(); x.e.via = 'big'; x.e.focus = [bigFocus];
  if (o.cfg) Object.assign(x.e.cfg, o.cfg);
  assert.equal(await x.e.propose(res()), 'buy', x.said.join('\n'));
  return { ...x, p: x.e.st.positions[0] };
}

test('🛒 1차만: 🐘 실전 + 나눠 사기 증명 + ⚙ 자동일 때만 S 의 50% · pos.dca 계획 · 아니면 v186 그대로 (한 번에)', async () => {
  const a = await bought();
  assert.ok(a.p.big4 && a.p.dca, a.said.join('\n'));
  assert.equal(a.p.dca.filled, 1); assert.equal(a.p.dca.d1, 0.8); assert.equal(a.p.dca.legs[2].off, 1);
  assert.ok(a.said.some(t => /나눠 사기 \(증명됨\) → 먼저/.test(t)));
  // 같은 회의 · 나눠 사기 그림자 → 한 번에 (pos.dca 없음)
  clean(); bigOpen(); dcaOpen();
  const b = await engine(); b.e.via = 'big'; b.e.focus = [bigFocus]; b.e.cfg.bigDca = 'shadow';
  assert.equal(await b.e.propose(res()), 'buy'); const q = b.e.st.positions[0];
  assert.equal(q.dca, undefined); assert.ok(q.big4);
  assert.ok(Math.abs(a.p.cost / q.cost - 0.5) < 0.01, `1차 = S 의 50%: ${a.p.cost} / ${q.cost}`);
  assert.equal(a.p.dca.S, Math.floor(q.cost), 'S = 한 번에 살 금액');
  assert.ok(Math.abs(a.p.stop / q.stop - 1) < 1e-9 && Math.abs(a.p.target / q.target - 1) < 1e-9, '손절·목표 계획 그대로');
  // 증명 전 · 🐘 길 몫 아님(보통 회의) · 직접 주문 모드 → 나눠 사기 없음
  clean(); bigOpen(); const c = await engine(); c.e.via = 'big'; c.e.focus = [bigFocus]; await c.e.propose(res()); assert.equal(c.e.st.positions[0].dca, undefined, '증명 전');
  clean(); bigOpen(); dcaOpen(); const d = await engine(); await d.e.propose(res()); assert.equal(d.e.st.positions[0].dca, undefined); assert.equal(d.e.st.positions[0].big4, undefined, '보통 회의');
  clean(); bigOpen(); dcaOpen({ mode: 'shadow' }); const f = await engine(); f.e.via = 'big'; f.e.focus = [bigFocus]; await f.e.propose(res()); assert.equal(f.e.st.positions[0].dca, undefined, '그림자에서 열림');
  assert.equal((await engine()).e.dcaPlanBuy(40000, plan), null, '🐘 길이 닫혀 있으면 (bigLive 아님)');
});

test('🛒 2차: 자리에 오면 진짜 주문 길 (block · 보유 수 두 번 안 셈) · 평균·목표 다시 · 손절선 그대로 · 본전은 평균 기준', async () => {
  const { e, p, said, buys } = await bought();
  const blk = []; const b0 = e.block.bind(e); e.block = (...a) => { blk.push(a); return b0(...a); };
  trendIs(e, up60);
  const e0 = p.dca.e0, stop0 = p.stop, trig = e0 * (1 - 0.8 / 100), px = trig - 0.5;
  assert.ok(px > p.stop);
  e.prices['KRW-AAA'] = px;
  await e.dcaWatch(p, e0 * 0.995); assert.equal(buys.length, 1, '자리 위 → 안 삼');
  await e.dcaWatch(p, px);
  assert.equal(buys.length, 2, said.join('\n'));
  assert.equal(blk.at(-1)[1], 'KRW-AAA'); assert.equal(blk.at(-1)[2], p, 'skipPos = 그 보유'); assert.equal(blk.at(-1)[3], true);
  const q = e.st.positions[0];
  assert.equal(q.dca.filled, 2); assert.equal(q.stop, stop0, '손절선 그대로'); assert.equal(q.initStop, stop0);
  assert.ok(q.entry < e0 && q.entry > px, '평균');
  assert.ok(Math.abs(q.target / q.entry - (1 + plan.tp / 100)) < 1e-9, '목표 = 평균 × (1 + 목표%)');
  assert.ok(q.dca.spent <= q.dca.S); assert.equal(e.st.positions.length, 1); assert.equal(e.st.day.trades, 1, '하루 매수 횟수 그대로');
  assert.ok(said.some(t => /🐘 나눠 사기 2차 · 평균/.test(t)), said.join('\n'));
  // 3차는 꺼짐 → 더 안 삼
  await e.dcaWatch(q, px * 0.997); assert.equal(buys.length, 2); assert.equal(q.dca.stop, 'done');
  // 본전: 평균 × (1 + be%) 넘으면 손절선 = 평균 × (1 + bt%)
  const why = R.checkExit(q, q.entry * 1.0061, { phase: 'trade', minutesLeft: 400 }, e.cfg, Date.now());
  assert.equal(why, 'trail'); assert.ok(Math.abs(q.stop / (q.entry * (1 + plan.bt / 100)) - 1) < 1e-9, '본전은 평균 기준');
  // 보유 카드
  assert.match(H.holdView(q, q.entry, e.cfg).rule, /🐘 나눠 사기 2\/3 · 평균/);
});

test('🛑 안 사는 때: 1시간 오름세 깨짐(그만) · BTC 급락(쉼) · 150분 뒤 · 막힘(block) · 🪟 보기만 · 파는 중 · 손절선 아래', async () => {
  const run = async (prep, o = {}) => { const x = await bought(); trendIs(x.e, up60); const px = x.p.dca.e0 * 0.991; x.e.prices['KRW-AAA'] = px; await prep(x, px); await x.e.dcaWatch(x.p, o.px ?? px, o.now); return x; };
  let x = await run(({ e }) => trendIs(e, dn60)); assert.equal(x.buys.length, 1); assert.equal(x.p.dca.stop, 'trend', '오름세 깨짐 → 그만');
  x = await run(({ e }) => { e.btc15 = () => -1.2; }); assert.equal(x.buys.length, 1); assert.equal(x.p.dca.stop, undefined, 'BTC 급락은 잠시 쉼');
  x = await run(() => {}, { now: Date.now() + 151 * 60e3 }); assert.equal(x.buys.length, 1); assert.equal(x.p.dca.stop, 'time');
  x = await run(({ e }) => { e.block = () => '서킷 브레이커 제한 단계'; }); assert.equal(x.buys.length, 1); assert.equal(x.p.dca.stop, undefined); assert.ok(x.said.some(t => /나눠 사기 막힘: 서킷 브레이커/.test(t)));
  x = await run(({ e }) => { e.down = { since: 1, why: 'x' }; }); assert.equal(x.buys.length, 1, '빗썸 이상 (block)');
  x = await run(() => { S.storeIssue.bigHold = 'ro'; }); S.storeIssue.bigHold = ''; assert.equal(x.buys.length, 1, '🪟 보기만');
  x = await run(({ e, p }) => { e.sellBusy = new Set([p.id]); }); assert.equal(x.buys.length, 1, '매도 회의 중');
  x = await run(({ e, p }) => { (e.closing ||= new Set()).add(p.id); }); assert.equal(x.buys.length, 1, '파는 중');
  x = await run(({ p }) => { p.sellAgain = { why: 'stop', at: 0 }; }); assert.equal(x.buys.length, 1, '다시 팔 차례');
  x = await run(() => {}, { px: 1 }); assert.equal(x.buys.length, 1, '손절선 아래');
  x = await run(({ e }) => { e.st.cash = 3000; }); assert.equal(x.buys.length, 1); assert.equal(x.p.dca.stop, 'cash', '현금 모자람 → 그만');
  x = await run(({ e }) => { e.cfg.bigDca = 'off'; }); assert.equal(x.buys.length, 1); assert.equal(x.p.dca.stop, 'gone', '⚙ 끔 → 그만');
  // 오름세 모름 (봉 못 받음) → 이번엔 안 삼 (그만은 아님) · 직접 받기는 10분에 한 번
  x = await run(({ e }) => { e.dcaC60 = {}; }); assert.equal(x.buys.length, 1); assert.equal(x.p.dca.stop, undefined);
  const n60 = x.calls.filter(c => c === 'KRW-AAA:60').length; await x.e.dcaWatch(x.p, x.p.dca.e0 * 0.991); assert.equal(x.calls.filter(c => c === 'KRW-AAA:60').length, n60, '10분 안 다시 안 받음');
});

test('🛑 주문 실패 → 그 뒤로 안 삼 · 같은 보유에 동시에 두 번 안 삼 · pos.dca 없는 보유는 그대로', async () => {
  const { e, p, said, buys } = await bought();
  trendIs(e, up60); const px = p.dca.e0 * 0.991; e.prices['KRW-AAA'] = px;
  e.broker.buy = async () => { buys.push('x'); throw new Error('주문 거절'); };
  await e.dcaWatch(p, px);
  assert.equal(p.dca.stop, 'fail'); assert.ok(said.some(t => /나눠 사기 2차 실패 → 더 안 삼/.test(t)));
  const n = buys.length; await e.dcaWatch(p, px); assert.equal(buys.length, n, '실패 뒤 안 삼');
  assert.equal(p.adding, undefined);
  // 동시에 두 번
  const b = await bought(); trendIs(b.e, up60); const px2 = b.p.dca.e0 * 0.991; b.e.prices['KRW-AAA'] = px2;
  const r1 = b.e.dcaWatch(b.p, px2), r2 = b.e.dcaWatch(b.p, px2); await r1; await r2;
  assert.equal(r2, null); assert.equal(b.buys.length, 2);
  // pos.dca 없는 🐘 보유: 감시가 아무것도 안 함
  const c = await bought({ cfg: { bigDca: 'shadow' } }); assert.equal(c.p.dca, undefined);
  assert.equal(c.e.dcaWatch(c.p, 1), null); assert.equal(c.buys.length, 1);
  // 소스: 5초 점검(팔 이유 없을 때만) · 빠른 감시 · ➕ 보통 회의는 계획 지움 · 승인 기다리는 사이 꺼지면 한 번에
  const eng = read('app/js/engine.js');
  assert.match(eng, /if \(!why && pos\.dca\) await this\.dcaWatch\?\.\(pos, px, nowMs\);/);
  assert.match(eng, /if \(pos\.dca\) this\.dcaWatch\?\.\(pos, px\)\?\.catch\?\.\(\(\) => \{\}\);/);
  assert.match(eng, /delete scoutPos\.big4; delete scoutPos\.maxMin; delete scoutPos\.dca;/);
  assert.match(eng, /if \(p\.dca && !scoutPos && !this\.dcaLive\?\.\(\)\) \{ .*p\.krw = p\.dca\.S; delete p\.dca; \}/);
});

test('🌙 화면 꺼진 동안 자리를 지나 손절선 아래까지 갔으면: 지난 자리로 안 삼 · 계획대로 정리', async () => {
  const { e, p, buys } = await bought();
  trendIs(e, up60);
  const from = Date.now() - 30 * 60e3, e0 = p.dca.e0;
  e.api.candles = async () => Array.from({ length: 30 }, (_, i) => ({ candle_date_time_kst: kstOf(from + i * 60e3), opening_price: e0, high_price: e0, low_price: i === 12 ? p.stop * 0.995 : e0 * 0.999, trade_price: e0 }));
  const closed = []; e.close = async (q, why, px) => { closed.push(why); e.st.positions = e.st.positions.filter(x => x !== q); };
  await e.catchUp(from, 30 * 60e3, [{ market: 'KRW-AAA', trade_price: p.stop * 0.998 }]);
  assert.deepEqual(closed, ['stop']); assert.equal(p.dca.stop, 'gap');
  e.prices['KRW-AAA'] = e0 * 0.991; assert.equal(e.dcaWatch(p, e0 * 0.991), null); assert.equal(buys.length, 1);
});

// ── ⑤ 장치 줄 · 설정 · 카드 · 버전 ─────────────────────────────────────────
test('📋 장치 줄 (시완 · 더 삼 · 📋 · 칸 1) · FAM.all 18 · ⚙ FIELDS · 💾 LEVER_KEYS · 카드 · SW · README', () => {
  mem.clear(); F.setFamK(null);
  assert.equal(F.FAM.all, 25); assert.ok(L.FAM_KEYS.includes('bigDca')); assert.equal(L.FAM_KEYS.length, F.FAM.all);
  const row = c => L.leverRows(c).find(r => r.key === 'bigDca');
  assert.equal(row({}).ko, '🐘 큰 코인 나눠 사기'); assert.equal(row({}).who, 'SIM'); assert.equal(row({}).kind, 'buy-more'); assert.equal(row({}).fam, true); assert.equal(row({}).m, 1);
  assert.equal(row({}).state, 'wait'); assert.equal(row({ bigDca: 'shadow' }).state, 'shadow'); assert.equal(row({ bigDca: 'off' }).state, 'off');
  assert.equal(U.FIELDS.bigDca[0], 'proof'); assert.equal(S.DEFAULT_SETTINGS.bigDca, 'auto');
  assert.ok(B.LEVER_KEYS.includes('bigDca'));
  assert.match(read('app/index.html'), /<select name="bigDca"><option value="auto">/);
  const main = read('app/js/main.js');
  assert.match(main, /c\.bigDca = DCA_MODES\.includes\(v\) \? v : 'auto'/); assert.match(main, /\+ dcaCard\(\{ cfg: engine\.cfg \}\)/);
  // 카드: 한 번에 vs 나눠서 (평균 · 승률 · 최악)
  S.save(G.LOG_KEY, [{ at: 1, m: 'KRW-BTC', net: -1, ns: -0.6, nl: 2, pv: G.BIG_V, ok4: 1 }, { at: 2, m: 'KRW-ETH', net: 1, ns: 0.8, nl: 1, pv: G.BIG_V, ok4: 1 }, { at: 3, m: 'KRW-ETH', net: 5, ns: 1, pv: G.BIG_V, ok4: 0 }]);
  const st = D.dcaStats(); assert.equal(st.n, 2); assert.equal(st.one.worst, -1); assert.equal(st.split.worst, -0.6); assert.equal(st.one.win, 50); assert.equal(st.diff, 0.1);
  const card = D.dcaCard({ cfg: {} });
  assert.match(card, /한 번에/); assert.match(card, /나눠서/); assert.match(card, /승률/); assert.match(card, /최악/); assert.match(card, /그림자/);
  assert.match(D.dcaCard({ cfg: { bigDca: 'off' } }), /꺼짐/);
  const sw = read('app/sw.js'); assert.match(sw, /^const V = 'pt-v228.292';$/m); assert.match(sw, /'js\/bigdca\.js'/);
  const md = read('app/README.md');
  assert.match(md, /## 🐘 v187 큰 코인 나눠 사기/); assert.match(md, /한 번에 금액을 넘지 않아요/); assert.match(md, /계속 내리는 날/); assert.match(md, /증명될 때만/);
});

test('📏 채점: 같은 5분 봉으로 한 번에(net 그대로) + 나눠서(ns) · BTC 봉 한 번 더 · 예전 줄은 나눠서 없음', async () => {
  clean();
  const { e, calls } = await engine();
  const bs = bars5(s => (s === at(3) ? { l: 99.35, c: 99.6 } : null));
  e.api.candles = async (m, u) => { calls.push(`${m}:${u}`); return bs.map(b => ({ candle_date_time_kst: b.t, opening_price: b.open, high_price: b.high, low_price: b.low, trade_price: b.close })); };
  S.save(G.LOG_KEY, [E({ at: T0, sp: 0 }), { ...E({ at: T0 + 1000, m: 'KRW-SOL', sp: 0 }), e20: undefined }]);
  await e.bigScore(T0 + 300 * 60e3);
  const [a, b] = G.bigLog();
  assert.ok(Number.isFinite(a.net) && Number.isFinite(a.ns)); assert.equal(a.nl, 2);
  const one = G.replay4h(E(), bs, (await import('../../app/js/journal.js')).roundTrip(e.cfg, 'KRW-ETH', 0), 0);
  assert.equal(a.net, one.net, '한 번에 결과는 v186 그대로');
  assert.ok(Number.isFinite(b.net)); assert.equal(b.ns, undefined, '예전 줄');
  assert.ok(calls.includes('KRW-BTC:5'), 'BTC 5분 봉');
  // 신호 줄에 1시간 EMA 시작값 · 회의 줄 계획에 ATR
  assert.match(read('app/js/biglane.js'), /e20: \+sg\.e20\.toPrecision\(10\), e50: \+sg\.e50\.toPrecision\(10\), h60/);
  assert.match(read('app/js/biglane.js'), /plan: \{ \.\.\.plan, atr: sg\.atr \}/);
});
