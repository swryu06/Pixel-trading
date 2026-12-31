// 📐 v228.108 유진 차트 기술별 매수 길 (대표님: "기술 하나 = 매수 길 하나" · "유진이만 기술별로")
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const TL = await import('../../app/js/techlanes.js');
const TR = await import('../../app/js/techrun.js');
const R = await import('../../app/js/risk.js');
const B = await import('../../app/js/backup.js');
const ED = await import('../../app/js/entrydip.js');
const { deskCols, prepTf } = await import('../../app/js/desktech.js');
const { TK, FAM, TECH, BAR_IDS, tkBar, tkBarAll, tkPrep, wallOf, flowOf, tkSim, tkGuardNo, tkJudge, tkTune, tkBadHours, tkK, tkPair, tkProof, tkSum, tkIn, tkHtml, rowPack, rowUnpack, tkModeOf } = TL;
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.parse('2026-12-20T00:00:00Z');

// 봉 → 열 (ms 시각)
const colsOf = bars => deskCols(bars.map((b, i) => ({ t: T0 + i * 60e3, open: b.o, high: b.h, low: b.l, close: b.c, value: b.v ?? 1e6 })), 1);
const P = bars => { const S1 = colsOf(bars); return tkPrep(S1, prepTf(S1, { vw: true })); };
function rng(seed) { let x = seed; return () => ((x = (x * 16807) % 2147483647) / 2147483647); }
function noise(n, seed = 3, vol = 0.08) {
  const r = rng(seed), out = []; let c = 1000;
  for (let i = 0; i < n; i++) { const o = c; c = c * (1 + (r() - 0.5) * vol / 50); const h = Math.max(o, c) * (1 + r() * vol / 200), l = Math.min(o, c) * (1 - r() * vol / 200); out.push({ o, h, l, c, v: 1e6 * (0.5 + r()) }); }
  return out;
}
const flat = (n, px = 1000, seed = 5) => { const r = rng(seed); return Array.from({ length: n }, () => { const c = px * (1 + (r() - 0.5) * 0.001); return { o: px, h: Math.max(px, c) * 1.0003, l: Math.min(px, c) * 0.9997, c, v: 1e6 }; }); };

test('📐 기술 21개 · 6 묶음 · 바이낸스 선물은 뺌 (시세 없음) · via tk:<id> · 이름표', () => {
  assert.equal(TECH.length, 21);
  assert.deepEqual(Object.keys(FAM), ['dip', 'trend', 'brk', 'sup', 'book', 'mkt']);
  assert.equal(TL.TK_SKIP[0].id, 'bnf');
  assert.equal(TL.tkVia('rsi'), 'tk:rsi'); assert.equal(TL.tkIdOf('tk:rsi'), 'rsi'); assert.equal(TL.tkIdOf('desk'), null);
  assert.equal(BAR_IDS.length, 18);
  assert.match(TK.lane, /유진 기술/);
});

test('📐 1분봉 기술: 만든 모양에서 켜짐 · 무작위 봉에선 드묾', () => {
  // RSI 과매도 반등
  { const b = [...flat(80)]; let c = 1000; for (let k = 0; k < 16; k++) { const o = c; c *= 0.997; b.push({ o, h: o, l: c, c, v: 1e6 }); } b.push({ o: c, h: c * 1.026, l: c, c: c * 1.025, v: 2e6 }); const x = P(b); assert.ok(tkBar('rsi', x, x.S.n - 1), 'rsi'); }
  // 박스 상단 돌파
  { const b = flat(90); const last = b.at(-1).c; b.push({ o: last, h: 1006, l: last, c: 1005, v: 6e6 }); const x = P(b); assert.ok(tkBar('box', x, x.S.n - 1), 'box'); }
  // 거래량 급증 돌파
  { const b = flat(90); b.push({ o: 1000, h: 1004, l: 1000, c: 1003, v: 2e7 }); const x = P(b); assert.ok(tkBar('vol', x, x.S.n - 1), 'vol'); }
  // 1분 연속 양봉 (앞 봉은 음봉)
  { const b = flat(90); b.push({ o: 1000, h: 1000, l: 998, c: 999, v: 1e6 }); let c = 999; for (let k = 0; k < 4; k++) { const o = c; c *= 1.0015; b.push({ o, h: c, l: o, c, v: 1.5e6 }); } const x = P(b); assert.ok(tkBar('up3', x, x.S.n - 1), 'up3'); }
  // 전고점 돌파
  { const b = flat(70); for (let k = 0; k < 5; k++) b.push({ o: 1000, h: 1010, l: 1000, c: 1005, v: 1e6 }); b.push(...flat(30, 1003, 9)); b.push({ o: 1003, h: 1013, l: 1003, c: 1012, v: 2e6 }); const x = P(b); assert.ok(tkBar('hh', x, x.S.n - 1), 'hh'); }
  // 볼린저 하단 반등
  { const b = flat(90); b.push({ o: 1000, h: 1000, l: 990, c: 991, v: 1e6 }); b.push({ o: 991, h: 1000, l: 991, c: 999.5, v: 1e6 }); const x = P(b); assert.ok(tkBar('bb', x, x.S.n - 1), 'bb'); }
  // 이격도 과다 (SMA20 아래 1.2%↑ 뒤 첫 양봉)
  { const b = flat(80); let c = 1000; for (let k = 0; k < 6; k++) { const o = c; c *= 0.996; b.push({ o, h: o, l: c, c, v: 1e6 }); } b.push({ o: c, h: c * 1.003, l: c, c: c * 1.002, v: 1e6 }); const x = P(b); assert.ok(tkBar('disp', x, x.S.n - 1), 'disp'); }
  // 무작위 봉에서는 드묾 (봉 기술마다 6% 아래)
  const n = 900, x = P(noise(n, 11)), cnt = Object.fromEntries(BAR_IDS.map(id => [id, 0]));
  for (let i = TK.warm; i < n; i++) for (const s of tkBarAll(x, i)) cnt[s.id]++;
  for (const id of BAR_IDS) assert.ok(cnt[id] / (n - TK.warm) < 0.06, `${id} ${cnt[id]}`);
});

test('📐 미래 보기 없음: 봉 i 판단 = 봉 i 까지 자른 봉으로 한 판단 (모든 봉 기술)', () => {
  const bars = noise(420, 21, 0.2), full = P(bars);
  for (let i = TK.warm; i < bars.length; i += 3) {
    const cut = P(bars.slice(0, i + 1));
    for (const id of BAR_IDS) assert.deepEqual(!!tkBar(id, full, i), !!tkBar(id, cut, i), `${id} @${i}`);
  }
});

test('📊 매수벽 등장 · 체결 매수 우위 급증', () => {
  const u = Array.from({ length: 10 }, (_, k) => ({ bid_price: 1000 - k, bid_size: 1000, ask_price: 1001 + k, ask_size: 1000 }));
  assert.equal(wallOf(u).wall, false);
  u[2].bid_size = 9000; assert.equal(wallOf(u).wall, true);
  const now = T0 + 3600e3, old = Array.from({ length: 20 }, (_, k) => ({ t: now - 300e3 + k * 10e3, p: 100, v: 2e5, buy: k % 2 === 0 }));
  const hot = Array.from({ length: 10 }, (_, k) => ({ t: now - 55e3 + k * 5e3, p: 100 + k * 0.01, v: 5e5, buy: k !== 3 }));
  assert.ok(flowOf([...old, ...hot], now));
  assert.equal(flowOf([...old, ...hot.map(h => ({ ...h, buy: false }))], now), null);
});

test('📐 그림자 채점: 지정가 미체결 · (A) 목표·손절·시간 · (B) 산 값 아래로는 절대 안 더 삼 · 비용 뺌', () => {
  const c = { fee: 0.04, slip: 0.05 }, plan = { tg: 0.5, sl: 0.45, mm: 5 };
  const S1 = colsOf([{ o: 100, h: 100, l: 100, c: 100 }, { o: 100, h: 100.1, l: 100, c: 100.05 }, ...flat(5, 100)]);
  assert.deepEqual(tkSim(S1, 1, 100, plan, 'A', c), { fill: 0 }); // 저가가 건 값 아래로 안 찍힘
  const up = colsOf([{ o: 100, h: 100, l: 99.9, c: 100 }, { o: 100, h: 100.7, l: 100, c: 100.6 }, ...flat(5, 100.6)]);
  const a = tkSim(up, 0, 100, plan, 'A', c); assert.equal(a.why, 'target'); assert.ok(Math.abs(a.d - (100.5 * 0.9996 / (100 * 1.0004) - 1) * 100) < 1e-3);
  const dn = colsOf([{ o: 100, h: 100, l: 99.9, c: 99.95 }, { o: 99.9, h: 99.9, l: 99.4, c: 99.5 }, ...flat(5, 99.5)]);
  const s = tkSim(dn, 0, 100, plan, 'A', c); assert.equal(s.why, 'stop'); assert.ok(s.d < -0.45);
  assert.equal(tkSim(colsOf(flat(3, 100)), 0, 100.01, plan, 'A', c), null, '봉이 모자라면 기다림');
  // (B) 값이 내려가면 더 사지 않음 (물타기 없음) · 올라가며 양봉이면 더 삼
  const dnB = colsOf([{ o: 100, h: 100, l: 99.9, c: 99.95 }, { o: 99.95, h: 99.95, l: 99.7, c: 99.8 }, { o: 99.8, h: 99.9, l: 99.7, c: 99.85 }, ...flat(4, 99.85)]);
  assert.equal(tkSim(dnB, 0, 100, plan, 'B', c).add, 0);
  const upB = colsOf([{ o: 100, h: 100, l: 99.9, c: 100 }, { o: 100, h: 100.25, l: 100, c: 100.2 }, ...flat(5, 100.2)]);
  assert.equal(tkSim(upB, 0, 100, plan, 'B', c).add, 1);
});

test('📐 지키기: 같은 코인 · 보유 10 · 기술마다 1 · 하루 120 · 기술 10 · 같은 묶음 10분 · 손절 뒤 30분', () => {
  const now = T0, base = { id: 'rsi', m: 'KRW-A', now, open: [], day: { n: 0, by: {} }, famAt: {}, coinAt: {}, held: new Set() };
  assert.equal(tkGuardNo(base), '');
  assert.match(tkGuardNo({ ...base, held: new Set(['KRW-A']) }), /이미 보유/);
  assert.match(tkGuardNo({ ...base, open: Array.from({ length: 10 }, () => ({ via: 'tk:ema' })) }), /10개/);
  assert.match(tkGuardNo({ ...base, open: [{ via: 'tk:rsi' }] }), /1개/);
  assert.match(tkGuardNo({ ...base, day: { n: 120, by: {} } }), /120/);
  assert.match(tkGuardNo({ ...base, day: { n: 3, by: { rsi: 10 } } }), /10번/);
  assert.match(tkGuardNo({ ...base, id: 'bb', famAt: { 'dip|KRW-A': now - 5 * 60e3 } }), /같은 묶음/);
  assert.equal(tkGuardNo({ ...base, id: 'ema', famAt: { 'dip|KRW-A': now - 5 * 60e3 } }), '', '다른 묶음은 됨');
  assert.match(tkGuardNo({ ...base, coinAt: { 'KRW-A': now + 60e3 } }), /30분/);
});

const row = (o = {}) => ({ i: 'rsi', v: 'B', s: 0, p: 0, f: 1, a: T0, m: 'A', d: 0.1, h: 9, ...o });
test('📐 크기·자동 끄기·다시 켜기·증명·방식 바꾸기', () => {
  assert.equal(tkK({ lv: 0 }), 0.125); assert.equal(tkK({ lv: 1 }), 0.25); assert.equal(tkK({ lv: 2 }), 0.5);
  // 실전 최근 15번 손해 → 3일 끔
  const bad = Array.from({ length: 15 }, (_, k) => row({ a: T0 + k * 60e3, d: -0.3 + (k % 3) * 0.01 }));
  const j = tkJudge(null, bad, 'rsi', T0 + 3600e3); assert.ok(j.st.off > T0); assert.equal(j.ev[0].kind, 'off');
  // 꺼진 뒤 3일 지나고 그림자 증명 → 다시 켬
  const later = j.st.off + 1, sh = Array.from({ length: 25 }, (_, k) => row({ s: 1, a: j.st.offAt + k * 60e3, d: 0.2 + (k % 4) * 0.05 }));
  const j2 = tkJudge(j.st, [...bad, ...sh], 'rsi', later); assert.equal(j2.st.off, 0); assert.equal(j2.ev[0].kind, 'on');
  assert.equal(tkJudge(j2.st, [...bad, ...sh], 'rsi', later + 1).st.off, 0, '켠 뒤 예전 손해로 다시 안 끔');
  // 증명 (30번 · 3일 · 코인 6개 · t > 1.5 · 심판) → ×0.5
  const good = Array.from({ length: 40 }, (_, k) => row({ s: 1, a: T0 + k * 864e5 / 8, m: `C${k % 7}`, d: 0.15 + (k % 5) * 0.03 }));
  assert.equal(tkProof(good, 'rsi', 'B').ok, true);
  assert.equal(tkJudge(null, good, 'rsi', T0 + 10 * 864e5, () => false).st.lv, 0, '심판 보류면 그대로');
  assert.equal(tkJudge(null, good, 'rsi', T0 + 10 * 864e5).st.lv, 1);
  // 과거 줄은 무게 ×0.5 (40줄 → 20)
  assert.equal(tkProof(good.map(r => ({ ...r, p: 1 })), 'rsi', 'B').ok, false);
  // 짝 비교: 같은 신호에서 A 가 낫고 t > 1 → 바꿈
  const pr = []; for (let k = 0; k < 25; k++) { pr.push(row({ s: 1, v: 'A', a: T0 + k * 60e3, d: 0.3 + (k % 3) * 0.02 })); pr.push(row({ s: 1, v: 'B', a: T0 + k * 60e3, d: 0.1 })); }
  assert.equal(tkPair(pr, 'rsi', 'B').sw, true);
  assert.equal(tkJudge(null, pr, 'rsi', T0 + 864e5).st.v, 'A');
});

test('📐 목표·손절 맞춤은 묶음 기본의 0.5~2배 · 나쁜 시간 · 줄 저장 왕복', () => {
  const r = rng(4), xs = Array.from({ length: 40 }, (_, k) => row({ s: 1, a: T0 + k * 60e3, x: 0.2 + r() * 1.2, n: -0.1 - r() * 0.3, e: r() * 0.4 - 0.1 }));
  const t = tkTune(xs, 'rsi'); assert.ok(t.tg >= FAM.dip.tg * 0.5 - 1e-9 && t.tg <= FAM.dip.tg * 2 + 1e-9 && t.sl >= 0.25 && t.sl <= 0.9 + 1e-9, JSON.stringify(t));
  assert.equal(tkTune(xs.slice(0, 10), 'rsi').tuned, false);
  const hs = [...Array.from({ length: 25 }, (_, k) => row({ a: T0 + k * 60e3, d: 0.2, h: 10 })), ...Array.from({ length: 8 }, (_, k) => row({ a: T0 + k * 60e3, d: -0.4 - (k % 2) * 0.05, h: 3 }))];
  assert.deepEqual(tkBadHours(hs, 'rsi', 'B'), [3]);
  const x = { i: 'vwap', v: 'A', s: 1, p: 0, f: 1, ad: 1, a: T0 + 120e3, m: 'BTC', d: -0.123, x: 0.45, n: -0.2, e: 0.01 };
  const y = rowUnpack(JSON.parse(JSON.stringify(rowPack(x)))); for (const k of ['i', 'v', 's', 'f', 'ad', 'a', 'm', 'd', 'x', 'n', 'e']) assert.equal(y[k], x[k], k);
});

test('🛑 risk: 기술 보유 매도 (나눠 팔기 60% · 따라 팔기 · 목표 · 시간) · 손절이 먼저 · 5분봉 확인 손절 안 씀', () => {
  const cfg = { partialTakePct: 50, feePct: 0.04, slippagePct: 0.05 }, ph = { phase: 'trade' };
  const pos = () => ({ id: 'p', via: 'tk:rsi', mode: 'dry', market: 'KRW-A', entry: 100, stop: 99.5, initStop: 99.5, target: 101, openedAt: T0, qty: 1, cost: 100, tk: { id: 'rsi', v: 'B', mm: 15, ss: 1, tr: 0.3, e0: 100, at: 0.6 } });
  assert.equal(R.isTkPos(pos()), true);
  assert.equal(R.exitRules(pos(), 100.5, ph, cfg, T0 + 60e3), '');
  assert.equal(R.exitRules(pos(), 100.6, ph, cfg, T0 + 60e3), 'partial');
  assert.equal(R.exitRules(pos(), 99.4, ph, cfg, T0 + 60e3), 'stop');
  assert.equal(R.exitRules(pos(), 100.2, ph, cfg, T0 + 15 * 60e3), 'time');
  const p2 = { ...pos(), partialDone: true, stop: 100.2, peak: 101 }; assert.equal(R.exitRules(p2, 101.5, ph, cfg, T0 + 60e3), 'trail'); assert.ok(p2.stop > 101);
  const a = { ...pos(), tk: { ...pos().tk, v: 'A', ss: 0 } }; assert.equal(R.exitRules(a, 100.9, ph, cfg, T0 + 60e3), ''); assert.equal(R.exitRules(a, 101, ph, cfg, T0 + 60e3), 'target');
  assert.equal(R.wcActive({ ...pos(), stop: 100.2 }, {}), false);
});

test('📐 나눠 사기 나머지 반: 산 값 아래(물타기)는 안 삼 · 1~3분 · 닫힌 1분봉 양봉', () => {
  const pos = { id: 'p', via: 'tk:ema', openedAt: T0, entry: 100, stop: 99.4, tk: { v: 'B', e0: 100 } };
  const S1 = colsOf([{ o: 100, h: 100.3, l: 100, c: 100.25 }, { o: 100.2, h: 100.3, l: 100.2, c: 100.28 }]);
  assert.equal(TR.tkAddNo(pos, 100.3, S1, T0 + 30e3), 'wait');
  assert.equal(TR.tkAddNo(pos, 99.9, S1, T0 + 90e3), 'wait', '산 값 아래 → 안 삼');
  assert.equal(TR.tkAddNo(pos, 100.1, S1, T0 + 90e3), 'wait', '+0.15% 안 됨');
  assert.equal(TR.tkAddNo(pos, 100.3, S1, T0 + 90e3), '');
  assert.equal(TR.tkAddNo(pos, 100.3, S1, T0 + 200e3), 'late');
  assert.equal(TR.tkAddNo({ ...pos, tk: { v: 'A' } }, 100.3, S1, T0 + 90e3), 'skip');
});

// 가짜 엔진
function fakeEng(o = {}) {
  const calls = [];
  const eng = {
    cfg: { mode: 'dry', techLanes: 'live', feePct: 0.04, slippagePct: 0.05, ...(o.cfg || {}) }, st: { positions: [], day: { trades: 0 } }, prices: {}, names: {},
    api: { candles: async () => { calls.push('candles'); return []; }, orderbook: async () => { calls.push('ob'); return []; }, ticks: async () => { calls.push('ticks'); return []; } },
    ph: () => ({ phase: 'trade' }), polls: [{ at: T0, acc: { 'KRW-A': 1e9 }, px: { 'KRW-A': 100 } }],
    tick: async () => 'tick', close: async function (p) { this.st.positions = this.st.positions.filter(x => x !== p); return 'closed'; }, tlOk: () => 'orig',
    ui: { say: (w, t) => calls.push(['say', w, t]), deskSig: () => calls.push('sig') }, broker: { live: false },
    codeBuy: async (a, now, onBuy) => { calls.push(['buy', a]); const u = onBuy?.(); if (o.miss) { u?.(); return { no: 'x', miss: true }; } return { pos: { id: 'n' } }; },
  };
  return { eng, calls };
}
test('📐 끔이면 예전 그대로 (요청 0) · 고리: tick·close·tlOk (기술 보유만 · 다른 보유는 원래 판단)', async () => {
  const { eng, calls } = fakeEng({ cfg: { techLanes: 'off' } });
  assert.equal(await TR.tkTick(eng, T0), null); assert.equal(calls.length, 0);
  assert.equal(tkModeOf({}), 'live'); assert.equal(tkModeOf({ techLanes: 'shadow' }), 'shadow');
  assert.equal(TR.tkInstall(eng), true); assert.equal(TR.tkInstall(eng), false);
  assert.equal(await eng.tick(), 'tick');
  assert.equal(eng.tlOk({ via: 'desk' }), 'orig');
  // 📐 v228.111 목표 지정가는 (A)·(B) 모두 · 실전 보유만
  assert.equal(eng.tlOk({ via: 'tk:rsi', tk: { v: 'B' }, target: 1, qty: 1, entry: 1, mode: 'dry' }), false);
  assert.equal(eng.tlOk({ via: 'tk:rsi', tk: { v: 'A' }, target: 1, qty: 1, entry: 1, mode: 'live' }), true);
  assert.equal(eng.tlOk({ via: 'tk:rsi', tk: { v: 'B' }, target: 1, qty: 1, entry: 1, mode: 'live' }), true);
  assert.equal(eng.tlOk({ via: 'tk:rsi', tk: { v: 'B' }, target: 1, qty: 1, entry: 1, mode: 'live', partialDone: true }), false);
});

// 🎯 v228.118 빗썸 실제 호가 표: 100원대는 1원 칸(1%) → 값 3000원으로 (호가 거르기에 안 걸리게)
test('📐 실전 매수: 🎯 유진이 말함 · via tk:<id> · 지정가 30초 · ×0.25 (나눠 사기면 반) · 미체결이면 줄 · 횟수 되돌림', async () => {
  mem.clear(); TR.tkReset();
  const { eng, calls } = fakeEng();
  const g = TR.tkLoad(), Rt = { U: ['KRW-A'], ob: { 'KRW-A': { bid: 3000, ask: 3001.5, sp: 0.05, at: T0, depth: 1e8 } }, famAt: {}, coinAt: {}, B: {} };
  const s = { id: 'rsi', m: 'KRW-A', at: T0, e: 3000, c: 3000, why: 'RSI 28 → 31' };
  const r = await TR.tkTry(eng, g, Rt, s, T0 + 1000);
  assert.ok(r.pos);
  const a = calls.find(c => c[0] === 'buy')[1];
  assert.equal(a.via, 'tk:rsi'); assert.equal(a.who, 'DESK'); assert.equal(a.maker.T, 30); assert.equal(a.maker.skip, true); assert.equal(typeof a.maker.paperFill, 'function');
  assert.equal(a.sizeK, 0.0625); assert.equal(a.scalp, false); assert.ok(calls.some(c => c[0] === 'say' && c[1] === 'DESK' && /유진 · 📐 RSI 과매도 반등 → A 지정가 매수 걸기 \(×0.25/.test(c[2])), '유진이 말함');
  const ex = a.extra({ cost: 20000, avg: 3000 }); assert.equal(ex.tk.k, 40000); assert.equal(ex.tk.v, 'B'); assert.ok(Math.abs(ex.target - 3000 * (1 + a.targetPct / 100)) < 1e-9 && Math.abs(ex.stop - 3000 * (1 - a.stopPct / 100)) < 1e-9, '기술 계획 손절·목표 그대로');
  assert.equal(eng.st.day.tkN, 1); assert.equal(eng.st.day.tkBy.rsi, 1);
  // 미체결
  const { eng: e2 } = fakeEng({ miss: true }), g2 = TR.tkLoad();
  const r2 = await TR.tkTry(e2, g2, { ...Rt, famAt: {} }, { ...s, m: 'KRW-A' }, T0 + 2000);
  assert.equal(r2.miss, true); assert.equal(e2.st.day.tkN, 0, '안 사지면 횟수 돌려줌');
  assert.ok(g2.rows.some(x => x.i === 'rsi' && x.f === 0 && x.s === 0));
  // 호가 넓으면 안 삼
  const r3 = await TR.tkTry(fakeEng().eng, g, { ...Rt, ob: { 'KRW-A': { bid: 3000, ask: 3009, sp: 0.3, at: T0 } } }, s, T0 + 1000);
  assert.match(r3.no, /호가 차이/);
});

test('📐 화면: 서버 → 폰 3KB 안 · 카드 묶음 · 산 길별은 🎯 유진 기술 (데스크와 따로)', () => {
  const rows = []; for (const T of TECH) for (let k = 0; k < 30; k++) rows.push(row({ i: T.id, s: 1, a: T0 + k * 60e3, d: 0.1 * (k % 3 - 1), v: k % 2 ? 'A' : 'B' }));
  const v = tkIn(JSON.parse(JSON.stringify(tkSum({ mode: 'dry' }, {}, rows, [{ via: 'tk:rsi', mode: 'dry', at: new Date(T0).toISOString(), pnl: 120 }], T0 + 3600e3, { rsi: 2 }))));
  assert.ok(JSON.stringify(v).length < 3000, String(JSON.stringify(v).length));
  assert.equal(v.t.length, 21); assert.equal(v.today.buy, 2);
  const h = tkHtml(v); for (const f of Object.values(FAM)) assert.ok(h.includes(f.ko)); assert.match(h, /나눠 사기|한 번에/); assert.match(h, /바이낸스 선물/);
  assert.equal(ED.edLane({ via: 'tk:rsi' }), 'tk'); assert.equal(ED.laneKo('tk'), '🎯 유진 기술 📐'); assert.equal(ED.edLane({ via: 'desk' }), 'desk');
});

test('⚡ 40코인 × 봉 기술 18개 한 번 < 50ms (봉 200개 · 지표 포함)', () => {
  const sets = Array.from({ length: 40 }, (_, k) => noise(200, 100 + k, 0.15));
  const t0 = performance.now();
  for (const b of sets) { const x = P(b); tkBarAll(x, x.S.n - 1); }
  const ms = performance.now() - t0; assert.ok(ms < 250, `${ms}ms`); // CI 여유 (로컬 측정은 README)
});

test('⚙ 설정 네 곳 · 옮기기 · 💾 LEVER_KEYS · SW · README · ☁️ 서버 → 폰 · 📋 · 🧪 · 🎯 유진 카드', () => {
  assert.equal(S.DEFAULT_SETTINGS.techLanes, 'live');
  assert.equal(S.tkFixS({}).techLanes, 'live'); assert.equal(S.tkFixS({ techLanes: 'off' }).techLanes, 'off');
  assert.match(read('app/index.html'), /name="techLanes"/); assert.match(read('app/index.html'), /id="tkcard"/);
  assert.match(read('app/js/settingsui.js'), /techLanes: \['proof'/);
  assert.match(read('app/js/main.js'), /f\.elements\.techLanes\.value =/); assert.match(read('app/js/main.js'), /c\.techLanes =/);
  assert.match(read('app/js/main.js'), /tkInstall\(engine/); assert.match(read('app/js/main.js'), /tkStaffHtml/); assert.match(read('app/js/main.js'), /tkBoard\(\)/);
  for (const k of ['techLaneSt', 'techLaneLog']) assert.ok(B.LEVER_KEYS.includes(k), k);
  assert.match(read('app/sw.js'), /js\/techlanes\.js/); assert.match(read('app/sw.js'), /js\/techrun\.js/);
  assert.match(read('app/README.md'), /📐 차트 기술별 매수 길/);
  assert.match(read('app/js/srvhost.js'), /tk: \(\(\) =>/); assert.match(read('app/js/viewer.js'), /st\.tkView = M\.tk/);
  assert.match(read('app/js/backup.js'), /tkFixS\(o\)/);
  // 고정 파일 안 바꿈
  for (const f of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js']) assert.ok(!/techrun|techlanes/.test(read(f)), f);
});

test('🔧 검사: 겹친 close 는 실전 줄 한 번 · 못 사면 매수 걸기 말 안 함 · 크기 안 키움 · 고른 코인만 · 데스크 tk 배열은 5분봉 확인 그대로 · 서버 xw 고리', async () => {
  mem.clear(); TR.tkReset();
  const { eng } = fakeEng(); TR.tkInstall(eng);
  const pos = { id: 'dup1', via: 'tk:rsi', mode: 'dry', market: 'KRW-A', entry: 100, cost: 10000, openedAt: T0, tk: { id: 'rsi', v: 'A', k: 10000 } };
  const J = await import('../../app/js/journal.js');
  J.logTrade({ pid: 'dup1', via: 'tk:rsi', market: 'KRW-A', pnl: 50, pct: 0.5, why: 'target', at: new Date(T0).toISOString(), mode: 'dry' });
  eng.st.positions.push(pos);
  await eng.close(pos); await eng.close(pos); // 두 번째는 이미 정리된 보유
  const g = TR.tkLoad(); assert.equal(g.rows.filter(r => r.i === 'rsi' && !r.s).length, 1, '실전 줄 한 번만');
  assert.equal(TR.tkClosed(eng, pos), null, '같은 보유 다시 적지 않음');
  // 못 사는 이유(codeNo)면 '지정가 매수 걸기' 말 안 하고 codeBuy 안 부름
  const { eng: e2, calls } = fakeEng(); e2.codeNo = () => '자동 매수가 아님';
  const Rt = { U: ['KRW-A'], ob: { 'KRW-A': { bid: 3000, ask: 3001.5, sp: 0.05, at: T0, depth: 1e8 } }, famAt: {}, coinAt: {}, B: {} };
  const s = { id: 'rsi', m: 'KRW-A', at: T0, e: 3000, c: 3000, why: 'x' };
  const r = await TR.tkTry(e2, TR.tkLoad(), Rt, s, T0 + 1000);
  assert.equal(r.no, '자동 매수가 아님'); assert.ok(!calls.some(c => c[0] === 'say' || c[0] === 'buy'));
  // noUp · 고른 코인만
  const { eng: e3, calls: c3 } = fakeEng(); await TR.tkTry(e3, TR.tkLoad(), { ...Rt, famAt: {} }, s, T0 + 1000);
  assert.equal(c3.find(c => c[0] === 'buy')[1].noUp, 1);
  const { eng: e4 } = fakeEng({ cfg: { coinMode: 'only', favorites: ['B'] } });
  assert.match((await TR.tkTry(e4, TR.tkLoad(), { ...Rt, famAt: {} }, s, T0 + 1000)).no, /고른 코인/);
  // 데스크 등 다른 보유의 tk(기술 id 배열)는 기술 길 보유가 아님
  assert.equal(R.isTkPos({ via: 'desk', tk: ['a'] }), false);
  const cfgW = { wickConfirm: 'on' }, other = { via: 'code', tk: ['a'], mode: 'dry', initStop: 99, stop: 100, entry: 101 };
  assert.equal(R.wcActive(other, cfgW), R.wcActive({ ...other, tk: undefined }, cfgW));
  // ☁️ srvhost: exitwho 고리가 주석 속으로 들어가지 않음
  assert.match(read('app/js/srvhost.js'), /^import .*import \{ ewSumC, ewIn \} from '\.\/exitwho\.js';/m);
  // 맞춤: 나눠 팔기 반(목표 60%)이 본전+비용 위
  const xs = Array.from({ length: 40 }, (_, k) => ({ i: 'rsi', v: 'A', s: 1, f: 1, a: T0 + k, m: 'A', d: 0, x: 0.2 + (k % 3) * 0.05, n: -0.1, e: 0.1 }));
  const tu = tkTune(xs, 'rsi'); assert.ok(!tu.tuned || TK.splitAt * tu.tg > 0.18, String(tu.tg));
});
