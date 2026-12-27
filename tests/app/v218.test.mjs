// 🎯 v218 유진 개인 트레이더: 🔬 깊은 감시 (요청 예산·돌려 가며) · 📓 코인 노트 · 🗺 아침 작전 (그림자 지정가만) · 증명 전엔 실전 그대로
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const DD = await import('../../app/js/deskdeep.js');
const NT = await import('../../app/js/desknote.js');
const PLN = await import('../../app/js/deskplan.js');
const D = await import('../../app/js/desk.js');
const DU = await import('../../app/js/deskui.js');
const { colsOf } = await import('../../app/js/setups.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const K = i => `KRW-C${String(i).padStart(2, '0')}`;
const tick = () => new Promise(r => setImmediate(r));

function engine(o = {}) {
  const said = [], buys = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, deskMode: 'auto', deskMaxOpen: 3, ...o.cfg });
  e.st.positions = []; e.st.pending = null; e.st.waits = [];
  e.ph = () => ({ phase: 'trade', minutesLeft: 100 });
  e.block = () => '';
  e.broker = { buy: async (st, m, krw, px) => { buys.push({ m, krw, px }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  e.codeBuy = async x => { buys.push(x); return { pos: {} }; };
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  e.dkS = { coins: Array.from({ length: 10 }, (_, i) => K(i)), pins: [], prof: {}, cand: [], days: {}, selAt: Date.now(), hist: [], since: {} };
  e.dkL = { rows: [], open: [] };
  return { e, said, buys };
}
// 5분봉 열 만들기: t0 (분) 부터 xs = [{o,h,l,c,v}]
const cols5 = (t0, xs, u = 5) => ({ n: xs.length, t: Float64Array.from(xs.map((_, i) => t0 + i * u)), o: Float64Array.from(xs.map(x => x.o)), h: Float64Array.from(xs.map(x => x.h)), l: Float64Array.from(xs.map(x => x.l)), c: Float64Array.from(xs.map(x => x.c)), v: Float64Array.from(xs.map(x => x.v ?? 1e6)), u });
const units = (bid, ask, n = 30, bs = 1, as = 1, step = 0.001) => Array.from({ length: n }, (_, i) => ({ bid_price: +(bid * (1 - i * step)).toFixed(4), bid_size: typeof bs === 'function' ? bs(i) : bs, ask_price: +(ask * (1 + i * step)).toFixed(4), ask_size: typeof as === 'function' ? as(i) : as }));

// ── 🔬 요청 예산 · 돌려 가며 ──────────────────────────────────────────────
test('🔬 돌려 가며: 12코인 → 6개씩 2묶음 · 1.25초 간격 · 코인마다 2.5초 · 7코인은 4/3 · 예산 10초 8번', () => {
  const L = Array.from({ length: 12 }, (_, i) => K(i));
  const a = DD.deepRot(L, 0), b = DD.deepRot(L, a.next);
  assert.equal(a.pick.length, 6); assert.equal(b.pick.length, 6); assert.equal(a.gap, 1250); assert.equal(a.g, 2);
  assert.deepEqual([...a.pick, ...b.pick].sort(), [...L].sort(), '두 묶음이 모두를 덮음');
  assert.equal(DD.deepRot(L, b.next).pick[0], a.pick[0], '다시 처음');
  const s = DD.deepRot(L.slice(0, 7), 0); assert.equal(s.pick.length, 4); assert.equal(DD.deepRot(L.slice(0, 7), 1).pick.length, 3);
  assert.equal(DD.deepRot(L.slice(0, 5), 0).gap, 2500, '6개 이하면 2.5초에 한 번');
  assert.deepEqual(DD.deepRot(['KRW-x', 'bad'], 0).pick, [], '이상한 코드 거름');
  let log = []; let ok = 0; for (let i = 0; i < 20; i++) { const B = DD.deepBudget(log, 1000 + i * 100); log = B.log; if (B.ok) { ok++; log.push(1000 + i * 100); } }
  assert.equal(ok, DD.DD.maxPer10, '10초에 8번까지');
  assert.ok(DD.DD.maxPer10 / 10 <= 1, '초당 1번 이하 (빗썸 한도 15~20/초보다 한참 아래)');
});

test('🔬 엔진: 60초 동안 호가 조회 ≤ 10초 8번 · 코인마다 3초 안 · 429 면 30초 쉼 · 웹소켓 호가 있는 코인은 데스크 호가 안 덮음', async () => {
  mem.clear();
  const { e } = engine(); const calls = [], seen = {};
  e.api.orderbook = async ms => { calls.push({ at: T, ms }); return ms.map(m => ({ market: m, orderbook_units: units(100, 100.1) })); };
  let T = 1e12;
  for (let s = 0; s < 240; s++) { T = 1e12 + s * 250; e.deepTick(T); await tick(); for (const c of calls.filter(c => c.at === T)) for (const m of c.ms) (seen[m] ||= []).push(T); }
  for (let t = 1e12; t + 10e3 <= T; t += 1000) assert.ok(calls.filter(c => c.at >= t && c.at < t + 10e3).length <= 8, '10초 8번 이하');
  for (const m of e.dkS.coins) { const xs = seen[m]; assert.ok(xs.length >= 20, `${m} 자주`); for (let i = 1; i < xs.length; i++) assert.ok(xs[i] - xs[i - 1] <= 3000, `${m} 3초 안`); }
  assert.ok(e.dpS[K(0)].bk.lv === 30, '30호가 특징');
  // 429 → 30초 쉼
  const n0 = calls.length; e.api.orderbook = async () => { throw Object.assign(new Error('429'), { status: 429 }); };
  T += 5000; e.deepTick(T); await tick(); await tick();
  assert.ok(e.dpPause > T, '쉼');
  e.api.orderbook = async ms => { calls.push({ at: T, ms }); return []; };
  for (let k = 1; k <= 10; k++) { e.deepTick(T + k * 2500); await tick(); }
  assert.equal(calls.length, n0, '쉬는 동안 안 부름');
  // 웹소켓 호가가 신선한 코인: 데스크 호가(dkBk)는 이 조회로 안 덮음 (깊은 특징만)
  const BK = await import('../../app/js/book.js'); const { e: e2 } = engine(); const T2 = Date.now();
  BK.bookPut(K(0), units(100, 100.1, 10), T2, 'ws'); e2.api.orderbook = async ms => ms.map(m => ({ market: m, orderbook_units: units(100, 100.1) }));
  await e2.deepBook([K(0), K(1)], T2);
  assert.equal(e2.dkBk?.[K(0)], undefined); assert.ok(e2.dkBk[K(1)], '웹소켓 호가 없는 코인은 채움'); assert.ok(e2.dpS[K(0)].bk);
});

test('🔬 깊이·벽·깜빡·체결 특징', () => {
  const f = DD.depthFeat(units(100, 100.1, 30, i => (i < 3 ? 50 : 1), 1));
  assert.ok(f.imb05 > 0.5 && f.sr > 0, '매수 쪽 두꺼움');
  assert.ok(f.b1 >= f.b05 && f.a1 >= f.a05);
  assert.equal(DD.depthFeat([]), null);
  const u1 = units(100, 100.1, 30, i => (i === 2 ? 1e6 : 10), 10), mid = 100.05;
  const w1 = DD.wallsOf(u1, mid); assert.equal(w1.length, 1); assert.equal(w1[0].s, 'b');
  const a = DD.wallDiff(null, w1, 1000, { bid: 100, ask: 100.1, mid });
  assert.equal(a.ev.length, 0, '첫 장은 사건 없음');
  const b = DD.wallDiff({ at: 1000, w: a.w }, [], 6000, { bid: 100, ask: 100.1, mid });
  assert.deepEqual(b.ev.map(x => [x.k, x.s, x.fl]), [['pull', 'b', 1]], '값이 안 뚫었는데 5초 만에 빠짐 = 깜빡');
  const c = DD.wallDiff({ at: 1000, w: a.w }, [], 6000, { bid: 99.5, ask: 99.6, mid: 99.55 });
  assert.equal(c.ev.length, 0, '뚫고 내려가 사라진 건 빠짐 아님');
  const ec = DD.evCount(b.ev, 7000); assert.equal(ec.pullB, 1); assert.equal(ec.flick, 1);
  const fl = []; const now = 1e9;
  for (let i = 0; i < 40; i++) fl.push({ t: now - 200e3 + i * 1000, v: 1e5, b: (i + 1) % 2, p: 100 });
  for (let i = 0; i < 6; i++) fl.push({ t: now - 20e3 + i * 1000, v: i < 2 ? 2e6 : 1e5, b: 1, p: 100 + i * 0.01 });
  const t = DD.tradeFeat(fl, now);
  assert.ok(t.lgB >= 4e6 && t.lgS === 0, '큰 매수 체결'); assert.equal(t.run.s, 1); assert.equal(t.run.n, 6);
  assert.equal(DD.deepFams({ tr: t }).dB, true);
  assert.equal(DD.tradeFeat(fl.slice(0, 5), now).n < DD.DD.trMin, true, '체결 적으면 특징 없음');
  // 앞으로 시각 체결은 안 봄
  assert.deepEqual(DD.tradeFeat([...fl, { t: now + 5e3, v: 9e9, b: 0, p: 1 }], now), t);
});

test('🔬 여러 봉: 닫힌 봉만 · 4시간은 1시간 4개 다 있는 묶음만 · 다른 거래소는 이미 받은 값만', () => {
  const now = Date.parse('2026-12-20T11:30:00+09:00');
  const bars = Array.from({ length: 30 }, (_, i) => ({ t: new Date(Date.parse('2026-12-19T07:00:00+09:00') + i * 3600e3 + 9 * 3600e3).toISOString().slice(0, 19), open: 100 + i, high: 101 + i, low: 99 + i, close: 100.5 + i, value: 1e6 }));
  const S = colsOf(bars, 60, now);
  assert.equal(new Date(S.t[S.n - 1] * 60e3 + 9 * 3600e3).toISOString().slice(11, 16), '10:00', '11시 봉(안 닫힘)은 뺌');
  const H4 = DD.agg4h(S);
  for (let i = 0; i < H4.n; i++) assert.equal(((H4.t[i] + 540) / 60) % 4, 0, '한국 4시간 시작');
  assert.equal(new Date(H4.t[H4.n - 1] * 60e3 + 9 * 3600e3).toISOString().slice(11, 16), '04:00', '08~12시 묶음은 10시 봉까지라 아직 (4개 아님) → 04~08시가 마지막');
  assert.equal(H4.c[H4.n - 1], S.c[S.t.indexOf(H4.t[H4.n - 1]) + 3]);
  assert.equal(DD.tfDir(S), 1);
  const up = { h: [{ at: now - 300e3, up: { 'KRW-A': 100 }, bt: { 'KRW-A': 100 } }, { at: now - 1e3, up: { 'KRW-A': 102 }, bt: { 'KRW-A': 101 } }] };
  const x = DD.xView(up, null, 'KRW-A', now); assert.equal(x.up.ch5, 2); assert.equal(x.up.gap, -0.98); assert.equal(x.bn, null);
  assert.equal(DD.xView(up, null, 'KRW-A', now + 120e3).up, null, '낡은 값은 안 씀');
});

// ── 📓 노트 ──────────────────────────────────────────────────────────────
function series30(now, f) { const t1 = Math.floor(now / 60e3 / 5) * 5, n = 30 * 288, t0 = t1 - n * 5; const xs = []; for (let i = 0; i < n; i++) xs.push(f(i, t0 + i * 5)); return cols5(t0, xs); }
test('📓 노트: 지지 자리·반등 · BTC 베타 · 급등 되돌림 · 하루 폭 · 시간 · 미래 봉 안 씀', () => {
  const now = Date.parse('2026-12-20T09:30:00+09:00');
  // BTC: 시간마다 ±0.5% 번갈아 · 코인: 2배 + 하루에 한 번 100 근처로 눌렸다 반등
  const btcPx = i => 1e8 * (1 + 0.005 * Math.sin(i / 12 * Math.PI));
  const btc = series30(now, i => { const p = btcPx(i); return { o: p, h: p * 1.001, l: p * 0.999, c: p }; });
  const coin = series30(now, (i, t) => {
    const b = btcPx(i) / 1e8 - 1, day = i % 288, dip = day >= 100 && day < 112 ? -0.06 * Math.sin((day - 100) / 12 * Math.PI) : 0;
    const p = 106 * (1 + 2 * b + dip), spike = day >= 200 && day < 203 ? (day - 199) * 0.01 : 0;
    const c = p * (1 + spike); return { o: c, h: c * 1.001, l: c * 0.999, c };
  });
  const n = NT.noteOf(coin, { btc5: btc, now, sp: 0.04 });
  assert.ok(n.beta > 1.6 && n.beta < 2.4, `베타 ≈ 2 (${n.beta})`); assert.ok(n.corr > 0.6);
  assert.ok(n.sup.length >= 1, '지지 자리'); assert.ok(n.sup[0].n >= 3, '3번↑ 닿음'); assert.ok(Math.abs(n.sup[0].p / 99.6 - 1) < 0.02, `지지 ≈ 99.6 (${n.sup[0].p})`);
  assert.ok(n.sup[0].b >= 3 && n.sup[0].br >= 0.9, '닿으면 반등');
  assert.ok(n.fade > 1 && n.fadeN >= 20, `급등 뒤 되돌림 (${n.fade}% · ${n.fadeN}번)`);
  assert.ok(n.range > 5 && n.range < 12, `하루 폭 (${n.range})`); assert.ok(n.atr > 0);
  assert.equal(n.hr.length, 24); assert.ok(n.best != null && n.worst != null && n.best !== n.worst);
  assert.match(NT.noteText(n), /시간 \d+~\d+시 · .*하루 폭 .*지지 .*원\(\d+번 닿음 · \d+번 반등\).*BTC 따라감/);
  // 미래 봉 (지금 뒤) 이 있어도 같은 노트
  const fut = cols5(coin.t[0], [...Array.from({ length: coin.n }, (_, i) => ({ o: coin.o[i], h: coin.h[i], l: coin.l[i], c: coin.c[i], v: coin.v[i] })), ...Array.from({ length: 50 }, () => ({ o: 50, h: 500, l: 5, c: 50, v: 9e9 }))]);
  const n2 = NT.noteOf(fut, { btc5: btc, now, sp: 0.04 }); delete n2.at; const n1 = { ...n }; delete n1.at;
  assert.deepEqual(n2, n1, '지금 뒤 봉은 안 씀');
  // 결과 20줄↑면 결과로 시간 고름
  const res = Array.from({ length: 40 }, (_, i) => ({ t: Date.parse(`2026-12-${String(5 + (i % 10)).padStart(2, '0')}T${i % 2 ? '14' : '03'}:10:00+09:00`), net: i % 2 ? 0.5 : -0.5 }));
  const n3 = NT.noteOf(coin, { btc5: btc, now, res });
  assert.equal(n3.src, 'r'); assert.ok([13, 14].includes(n3.best), `결과 좋은 14시 (${n3.best})`); assert.ok([2, 3].includes(n3.worst));
  assert.equal(NT.noteBadHour(n3, n3.worst), true); assert.equal(NT.noteBadHour(n3, n3.best), false);
  assert.equal(NT.noteNearSup(n, n.sup[0].p * 1.002), true); assert.equal(NT.noteNearSup(n, n.sup[0].p * 1.02), false);
  assert.equal(NT.noteText(null), '노트 쓰기 전 (봉 모으는 중)');
  assert.equal(NT.noteOf(null).hr, null);
});

// ── 🗺 작전 ──────────────────────────────────────────────────────────────
test('🗺 작전: 어제(09~09시) 고·저·종 · 피벗 · VWAP · POC · 가치 구간 · 오늘 봉은 안 씀', () => {
  const now = Date.parse('2026-12-20T10:00:00+09:00'), d0 = PLN.planDay(now);
  assert.equal(d0, Date.parse('2026-12-20T09:00:00+09:00'));
  assert.equal(PLN.planDay(Date.parse('2026-12-20T08:59:00+09:00')), Date.parse('2026-12-19T09:00:00+09:00'), '09시 전이면 어제 작전');
  const t0 = (d0 - 86400e3) / 60e3, xs = [];
  for (let i = 0; i < 288; i++) { const p = i === 100 ? 120 : i === 200 ? 90 : 100 + (i % 3); xs.push({ o: p, h: i === 100 ? 120 : p + 0.5, l: i === 200 ? 90 : p - 0.5, c: i === 287 ? 105 : p, v: i >= 140 && i < 160 ? 5e8 : 1e6 }); }
  xs.push({ o: 105, h: 999, l: 1, c: 105, v: 9e12 }); // 오늘 09:00 봉 (안 씀)
  const S = cols5(t0, xs), p = PLN.planOf(S, now, { sup: [{ p: 95, n: 4 }], res: [{ p: 112, n: 3 }] });
  assert.equal(p.H, 120); assert.equal(p.L, 90); assert.equal(p.C, 105);
  const P = (120 + 90 + 105) / 3;
  assert.ok(Math.abs(p.P - P) < 1e-3); assert.ok(Math.abs(p.S1 - (2 * P - 120)) < 1e-3); assert.ok(Math.abs(p.R1 - (2 * P - 90)) < 1e-3);
  assert.ok(Math.abs(p.R2 - (P + 30)) < 1e-3); assert.ok(Math.abs(p.S2 - (P - 30)) < 1e-3);
  assert.ok(p.VW > 100 && p.VW < 103, `VWAP 은 큰 거래량 쪽 (${p.VW})`);
  assert.ok(p.POC >= 99.5 && p.POC <= 103, `POC (${p.POC})`); assert.ok(p.VAL <= p.POC && p.VAH >= p.POC);
  assert.ok(p.lv.some(x => x.k === 'ZS' && x.p === 95) && p.lv.some(x => x.k === 'ZR'));
  // 계획 가격 도착 · 목표 낮추기 · 그림자 지정가 자리
  assert.equal(PLN.planSpot(p, p.S1 * 1.001)?.p, p.S1);
  assert.equal(PLN.planSpot(p, p.POC * 1.0005)?.k, 'POC');
  assert.equal(PLN.planSpot(p, p.S1 * 1.01), null);
  assert.equal(PLN.planSpot(p, 120.1), null, '어제 고가는 지지 자리로 안 씀');
  const cp = PLN.planCap(p, 110, 3, 0.5, 0.2); assert.ok(cp && cp.k === 'ZR' && cp.tg < 3 && cp.tg > 1.5, JSON.stringify(cp));
  assert.equal(PLN.planCap(p, 111.9, 3, 1, 0.2), null, '너무 짧아지면 안 바꿈');
  const rl = PLN.restLevels(p, 102); assert.ok(rl.length >= 1 && rl.length <= 3 && rl.every(x => x.p < 102 && x.p >= 102 * 0.97));
  assert.equal(PLN.planOf(cols5(t0, xs.slice(0, 50)), now), null, '봉 모자람');
});

test('🗺 그림자 지정가: 계획 가격 아래로 체결이 찍혀야 사짐 · 그 뒤 데스크 손절·목표 · 실제 주문 0', async () => {
  mem.clear();
  const { e, buys } = engine(); const m = K(0), now = Date.now();
  const d0 = PLN.planDay(now);
  e.dpP = { p: {}, rest: [{ m, k: 'S1', p: 100, at: now, d0, s: 0.5, tg: 1, st: 'rest' }], rows: [], cnt: {} };
  e.prices = { [m]: 100.3 }; e.dkPx = { [m]: { lo: 100.1, hi: 100.4 } };
  e.planTick(now); assert.equal(e.dpP.rest[0].st, 'rest', '안 닿으면 그대로');
  e.dkPx = { [m]: { lo: 100, hi: 100.2 } }; e.prices[m] = 100.1; e.planTick(now + 500); assert.equal(e.dpP.rest[0].st, 'rest', '닿기만 하면 안 사짐 (데스크처럼 아래로 찍혀야)');
  e.dkPx = { [m]: { lo: 99.99, hi: 100.2 } }; e.planTick(now + 1000); assert.equal(e.dpP.rest[0].st, 'open');
  e.dkPx = { [m]: { lo: 100.5, hi: 101.2 } }; e.prices[m] = 101.1; e.planTick(now + 2000);
  assert.equal(e.dpP.rest.length, 0); assert.equal(e.dpP.rows.length, 1); assert.equal(e.dpP.rows[0].win, 1); assert.ok(e.dpP.rows[0].net > 0.5);
  assert.equal(buys.length, 0, '실제 주문 없음');
  // 소스에 주문 길이 없음 (그림자만)
  for (const f of ['app/js/deskplan.js', 'app/js/desknote.js', 'app/js/deskdeep.js']) {
    const s = read(f).replace(/orderbook/g, '');
    assert.ok(!/codeBuy\(|broker\.|\.buy\(|placeOrder|\.order\(|limitBuy|api\.(bid|ask|place)/.test(s), `${f} 에 주문 길 없음`);
  }
});

// ── 증명 전엔 실전 그대로 ────────────────────────────────────────────────
test('🔬 증명 전: 깊은 근거는 표 안 됨 (그림자만 · 실전 f 그대로) · 거르기·목표 낮추기도 실전엔 없음', () => {
  mem.clear();
  const { e } = engine(); const m = K(0), now = Date.now();
  e.dpS = { [m]: { bk: { at: now, imb05: 0.5, sr: 1, b05: 1e8, a05: 1e7 }, ev: [], tr: {} } };
  e.dkS.prof[m] = { atrPct: 0.5, sK: 1, tK: 3, p: 0.7, pn: 300 };
  const f = { A: true, B: false, C: false, D: true, E: false, F: true }, fv = { A: ['A'], D: ['D'] };
  e.deepAdd(m, now, f, fv, { bid: 100, ask: 100.05, px: 100.05, sp: 0.05 });
  assert.equal(f.C, false, '증명 전엔 C 안 켬'); assert.equal(D.deskConf(f, fv).ok, false);
  assert.equal(e.dpD.open.length, 1, 'C 만 모자란 신호 → 그림자로 사 봄'); assert.equal(e.dpD.open[0].id, 'dC');
  e.deepAdd(m, now + 1000, { ...f }, { ...fv }, { bid: 100, ask: 100.05, px: 100.05, sp: 0.05 }); assert.equal(e.dpD.open.length, 1, '5분에 한 번');
  // 증명되면 표
  e.dpD.rows = Array.from({ length: 60 }, (_, i) => ({ t: now - 30 * 86400e3 + i * 12 * 3600e3, m, id: 'dC', net: 0.3 + (i % 3) * 0.1 }));
  e.dpPr = null;
  const p0 = e.deepLive(now - 3700e3); assert.equal(p0.dC.live, false, '처음 통과는 🟡 (1시간 연속 통과 전)'); assert.match(p0.dC.why, /연속 통과 0\/60분/);
  for (let k = 1; k <= 61; k++) { e.dpPr = null; e.deepLive(now - 3700e3 + k * 60e3); }
  e.dpPr = null;
  const p = e.deepLive(now + 2000); assert.equal(p.dC.live, true, p.dC.why);
  const f2 = { ...f }, fv2 = { A: ['A'], D: ['D'] }; e.deepAdd(m, now + 2000, f2, fv2, { bid: 100, ask: 100.05 });
  assert.equal(f2.C, true); assert.ok(fv2.C.includes('dC')); assert.equal(D.deskConf(f2, fv2).ok, true);
  // 거르기: 표시는 줄에만 · 증명 전엔 실전 영향 없음
  e.dpPr = null; e.dpD.rows = [];
  e.dpN = { [m]: { at: now, n: 9000, hr: [], worst: new Date(now + 9 * 3600e3).getUTCHours(), sup: [], beta: 2 } };
  const sh = { at: now, m, bid: 100, ask: 100.05, mk: 0, s: 0.5, tg: 1, rt: 0.2 };
  assert.equal(e.deepTag(m, sh, now, { entry: 100 }), null, '증명 전엔 실전 그대로');
  assert.equal(sh.dp.nH, 0, '나쁜 시간 표시'); assert.equal(sh.dp.nS, 0);
  // 거르기 증명 (좋음 줄 평균 > 나쁨 · t ≥ 2 · 앞뒤 반)
  e.dkL.rows = Array.from({ length: 80 }, (_, i) => ({ t: now - 80e6 + i * 1e6, m, net: i % 2 ? 0.4 + (i % 5) * 0.02 : -0.4 - (i % 7) * 0.02, dp: { nH: i % 2 } }));
  for (let k = 0; k <= 62; k++) { e.dpPr = null; e.deepLive(now - 3720e3 + k * 60e3); }
  e.dpPr = null;
  assert.equal(e.deepLive(now).nH.live, true, e.deepLive(now).nH.why);
  const sh2 = { ...sh, at: now + 1 }; const dx = e.deepTag(m, sh2, now, { entry: 100 });
  assert.match(dx.no, /나쁜 시간/);
  assert.equal(DD.filtProof(e.dkL.rows.map(r => ({ ...r, dp: { nH: 1 } })), 'nH').live, false, '나쁨 줄이 없으면 증명 안 됨');
});

test('🔬 증명 기준: 40줄 · 평균 > 0 · t ≥ 2 · 짝 비교 · 앞뒤 반', () => {
  const now = Date.now();
  const rows = n => Array.from({ length: n }, (_, i) => ({ t: now - n * 3600e3 + i * 3600e3, id: 'dB', net: 0.2 + (i % 4) * 0.05 }));
  assert.equal(DD.addProof(rows(39), 'dB').live, false); assert.equal(DD.addProof(rows(60), 'dB').live, true);
  assert.equal(DD.addProof(rows(60).map(r => ({ ...r, net: -r.net })), 'dB').live, false);
  const pairs = n => Array.from({ length: n }, (_, i) => ({ t: now - n * 3600e3 + i * 3600e3, m: 'X', d: 0.1 + (i % 3) * 0.05 }));
  assert.equal(DD.capProof(pairs(39)).live, false); assert.equal(DD.capProof(pairs(50)).live, true, DD.capProof(pairs(50)).why);
  assert.equal(DD.capProof([...pairs(25).map(p => ({ ...p, d: -0.3 })), ...pairs(25).map(p => ({ ...p, t: p.t + 100 * 3600e3, d: 0.6 }))]).live, false, '앞 반이 나쁘면 안 됨');
  const cp = DD.capPairs([{ id: 'rC', m: 'X', t: 5, t0: 5, net: 0.4 }], [{ m: 'X', t: 5, net: 0.1 }]); assert.deepEqual(cp, [{ t: 5, m: 'X', d: 0.3 }]);
  // 🔧 v218 검사: 같은 코인 5분마다 생긴 줄은 30분 묶음 하나 (t 부풀림 없음) · 짝도 같음
  const dense = Array.from({ length: 120 }, (_, i) => ({ t: now - 1e7 + i * 5 * 60e3, m: 'X', id: 'dB', net: 0.2 + (i % 4) * 0.05 }));
  const ap = DD.addProof(dense, 'dB'); assert.equal(ap.live, false); assert.ok(ap.n <= 21, `묶음 ${ap.n}`);
  assert.equal(DD.capProof(dense.map(r => ({ t: r.t, m: r.m, d: r.net }))).live, false, '짝도 묶음으로 셈');
  assert.equal(DD.addProof(rows(60).map((r, i) => ({ ...r, m: `KRW-C${i % 3}` })), 'dB').live, true, '다른 코인은 따로 묶음');
  // 거르기도 묶음 · 🧪 운 거르기
  const fr = Array.from({ length: 240 }, (_, i) => ({ t: now - 1e7 + i * 60e3, m: 'X', net: i % 2 ? 0.4 : -0.4, dp: { nH: i % 2 } }));
  const fp = DD.filtProof(fr, 'nH'); assert.equal(fp.live, false); assert.ok(fp.n < 20, `묶음 ${fp.n}`);
  const fr2 = Array.from({ length: 80 }, (_, i) => ({ t: now - 80 * 7200e3 + i * 7200e3, m: 'X', net: i < 40 ? (i % 2 ? 0.4 : -0.4) : (i % 2 ? -0.05 : 0.05), dp: { nH: i % 2 } }));
  assert.equal(DD.filtProof(fr2, 'nH').live, false, '뒤에서 개선이 사라지면 안 됨');
  // 연속 통과 (순수)
  const S = {}, L = { x: { live: true, why: 'ok' } };
  assert.equal(DD.deepHold(L, S, 0).x.live, false); assert.equal(DD.deepHold(L, S, 30 * 60e3).x.live, false, '확인 사이 5분↑ 비면 처음부터');
  for (let k = 31; k <= 91; k++) DD.deepHold(L, S, k * 60e3);
  assert.equal(DD.deepHold(L, S, 91 * 60e3).x.live, true); assert.equal(DD.deepHold({ x: { live: false } }, S, 92 * 60e3).x.live, false); assert.equal(S.x, undefined);
  assert.equal(DD.deepHold(L, null, 0).x.live, false, '화면만: 연속 확인 전');
  const P = DD.deepProofs([], []); assert.deepEqual(Object.keys(P), DD.DF.map(d => d.id)); assert.ok(Object.values(P).every(p => !p.live));
});

test('🔬 deskEval 연결: 증명 전엔 같은 신호·같은 매수 (깊은 감시가 실전을 안 바꿈) · 줄에 표시만', () => {
  const s = read('app/js/desk.js');
  assert.match(s, /this\.deepAdd\?\.\(m, now, f, fv/); assert.match(s, /this\.deepTag\?\.\(m, sh, now/); assert.match(s, /this\.deepTick\?\.\(now\)/); assert.match(s, /this\.deepSlow\?\.\(now\)/);
  assert.match(s, /\.\.\.\(s\.dp \? \{ dp: s\.dp \} : \{\}\)/);
  assert.match(s, /dx\?\.tg > 0 && dx\.tg < tg \? dx\.tg : tg/, '목표는 낮추기만');
  assert.match(s, /x\.dsz > 0 && x\.dsz < 1 \? x\.dsz : 1/, '크기는 줄이기만');
  const sw = read('app/sw.js'); for (const f of ['deskdeep', 'desknote', 'deskplan']) assert.ok(sw.includes(`'js/${f}.js'`));
  assert.match(sw, /const V = 'pt-v228.102'/, 'sw V 그대로');
});

// ── 화면 ────────────────────────────────────────────────────────────────
test('🖥 카드: 빈 자료에도 그려짐 · 코인 없으면 안내 · 데스크 카드에 붙음', () => {
  mem.clear();
  const h0 = DD.deepCardHtml({ ds: { coins: [] }, snap: {}, notes: {}, plan: { p: {}, rest: [], rows: [] }, drows: [], rows: [] });
  assert.match(h0, /아직 데스크 코인이 없어요/);
  const h1 = DD.deepCardHtml({ ds: { coins: [K(0)] }, snap: {}, notes: {}, plan: { p: {}, rest: [], rows: [] }, drows: [], rows: [] });
  assert.match(h1, /보는 중/); assert.match(h1, /노트 쓰기 전/); assert.match(h1, /오늘 작전 전/); assert.match(h1, /🪤 그림자 지정가 \(실제 주문 없음\): 깔음 0/);
  const h2 = DD.deepCardHtml({ ds: { coins: [K(0)] }, snap: { [K(0)]: { bk: { b05: 2e8, a05: 1e8, sr: 0.3 }, ec: { inB: 1, inA: 0, pullB: 0, pullA: 1, flick: 1 }, tr: { n: 30, lgB: 1e7, lgS: 0, run: { s: 1, n: 5 } }, tf: { d1h: 1, d4h: -1 }, x: { up: { ch5: 0.5, gap: 0.1 } }, fam: { dC: true } } }, notes: {}, plan: { p: {}, rest: [], rows: [] }, drows: [], rows: [] });
  assert.match(h2, /±0.5% 매수 2억/); assert.match(h2, /깜빡 1/); assert.match(h2, /매수 5연속/); assert.match(h2, /1시간↑ 4시간↓/); assert.match(h2, /업비트 5분 \+0.5%/);
  const card = DU.deskCardHtml({ cfg: { mode: 'live' }, ds: { coins: [K(0)], pins: [], prof: {}, days: {}, hist: [] }, v: { rows: [], open: [] }, trades: [] });
  assert.match(card, /🔬 지금/);
});

// ── 🔧 v218 검사 고침 ────────────────────────────────────────────────────
test('🔧 웹소켓 호가 없는 코인: 깊은 조회가 늘 채움 → 데스크 3초 조회 0번', async () => {
  mem.clear(); const BK = await import('../../app/js/book.js'); BK.bookClear();
  const { e } = engine(); let deskCalls = 0, inDesk = false;
  e.api.orderbook = async ms => { if (inDesk) deskCalls++; return ms.map(m => ({ market: m, orderbook_units: units(100, 100.1) })); };
  const T0 = Date.now() + 1e6;
  for (let s = 0; s < 260; s++) {
    const T = T0 + s * 250; e.deepTick(T); await tick(); await tick();
    if (s >= 40) { inDesk = true; await e.deskBookPoll(T); inDesk = false; }
  }
  assert.equal(deskCalls, 0, '예전 3초 조회가 안 나감');
  for (const m of e.dkS.coins) assert.ok(T0 + 259 * 250 - e.dkBk[m].at <= 3000, `${m} 데스크 호가 신선`);
});

test('🔧 새 그림자는 만든 그 초에 안 걸음 (신호 앞 체결로 안 사짐) · 그림자 지정가도', () => {
  mem.clear(); const { e } = engine(); const m = K(0), now = Date.now();
  e.prices = { [m]: 100 }; e.dpD = { rows: [], open: [{ at: now, m, id: 'dC', bid: 100, ask: 100.05, mk: 0, s: 0.5, tg: 1, rt: 0.2, st: 'wait', k: 'a', nw: 1 }] };
  e.dkPx = { [m]: { lo: 99.5, hi: 100 } }; e.deepStep(now); assert.equal(e.dpD.open[0].st, 'wait', '이번 초 lo(신호 앞)는 안 봄');
  e.dkPx = { [m]: { lo: 100, hi: 100.1 } }; e.deepStep(now + 1000); assert.equal(e.dpD.open[0].st, 'wait');
  e.dkPx = { [m]: { lo: 99.9, hi: 100 } }; e.deepStep(now + 2000); assert.equal(e.dpD.open[0].st, 'open', '다음 초부터');
  const d0 = PLN.planDay(now);
  e.dpP = { p: {}, rest: [{ m, k: 'S1', p: 100, at: now, d0, s: 0.5, tg: 1, st: 'rest', nw: 1 }], rows: [], cnt: {} };
  e.dkPx = { [m]: { lo: 99, hi: 100 } }; e.planTick(now); assert.equal(e.dpP.rest[0].st, 'rest', '깐 그 초는 안 봄');
  e.planTick(now + 1000); assert.equal(e.dpP.rest[0].st, 'open');
  const src = read('app/js/deskdeep.js'); assert.match(src, /'a', nw: 1 \}/); assert.match(src, /k: 'c', nw: 1 \}/);
  assert.match(read('app/js/deskplan.js'), /st: 'rest', nw: 1 \}/);
});

test('🔧 증명된 가족도 그림자 계속 (다시 증명) · 기능마다 300줄 · 60개 차면 새로 안 엶', () => {
  mem.clear(); const { e } = engine(); const m = K(0), now = Date.now();
  e.dpS = { [m]: { bk: { at: now, imb05: 0.5, sr: 1, b05: 1e8, a05: 1e7 }, ev: [], tr: {} } };
  e.dkS.prof[m] = { atrPct: 0.5, sK: 1, tK: 3, p: 0.7, pn: 300 };
  e.dpD = { rows: [], open: [] }; e.dpPr = { at: now, p: { dC: { live: true } } };
  const f = { A: true, B: false, C: false, D: true, E: false, F: true }, fv = { A: ['A'], D: ['D'] };
  const r = e.deepAdd(m, now, f, fv, { bid: 100, ask: 100.05, px: 100.05, sp: 0.05 });
  assert.deepEqual(r.used, ['dC']); assert.equal(f.C, true, '증명돼서 표');
  assert.equal(e.dpD.open.length, 1, '쓰는 동안도 그림자'); assert.equal(e.dpD.open[0].id, 'dC');
  // 이미 C 가 있는 신호는 '그 가족만 모자란' 신호가 아님 → 그림자 안 함
  e.dkC[m].dpA = {}; e.dpD.open = [];
  e.deepAdd(m, now + 1, { ...f, C: true }, { ...fv, C: ['C'] }, { bid: 100, ask: 100.05 }); assert.equal(e.dpD.open.length, 0);
  // 60개 차면 새로 안 엶
  e.dkC[m].dpA = {}; e.dpD.open = Array.from({ length: DD.DD.openMax }, (_, i) => ({ at: now, m: K(1), id: 'dB', st: 'wait', i }));
  e.deepAdd(m, now + 2, { ...f, C: false }, { A: ['A'], D: ['D'] }, { bid: 100, ask: 100.05 }); assert.equal(e.dpD.open.length, DD.DD.openMax);
  assert.ok(!/open = V\.open\.slice/.test(read('app/js/deskdeep.js')), '열린 그림자를 기록 없이 버리지 않음');
  // 기능마다 300줄: 다른 기능 줄이 많아도 안 밀려남
  const rows = [...Array.from({ length: 50 }, (_, i) => ({ id: 'dC', t: i })), ...Array.from({ length: 2000 }, (_, i) => ({ id: 'dB', t: 100 + i }))];
  const T = DD.ddTrim(rows); assert.equal(T.filter(x => x.id === 'dC').length, 50); assert.equal(T.filter(x => x.id === 'dB').length, DD.DD.keepId); assert.equal(T.at(-1).t, 2099);
});

test('🔧 아침 작전: 어제 마지막 봉(08:55)이 없으면 안 만듦 · 카드는 엔진 증명 캐시', () => {
  const now = Date.parse('2026-12-20T09:01:00+09:00'), d0 = PLN.planDay(now), t0 = (d0 - 86400e3) / 60e3;
  const xs = Array.from({ length: 288 }, (_, i) => ({ o: 100, h: 100.5, l: 99.5, c: 100 }));
  assert.ok(PLN.planOf(cols5(t0, xs), now), '다 있으면 만듦');
  assert.equal(PLN.planOf(cols5(t0, xs.slice(0, 287)), now), null, '08:55 봉 없음 → 안 만듦');
  // 카드: 엔진이 계산한 증명을 그대로 (다시 계산 안 함)
  mem.clear(); const { e } = engine(); e.dpD = { rows: [], open: [] }; const T = Date.now(); e.dpPr = null; e.deepLive(T);
  assert.equal(DD.deepPrf().at, T);
  const h = DD.deepCardHtml({ ds: { coins: [K(0)] }, snap: {}, notes: {}, plan: { p: {}, rest: [], rows: [] }, rows: [], now: T });
  assert.match(h, /0\/40/);
  assert.match(read('app/js/deskdeep.js'), /!drows && PRF && now - PRF\.at/);
});
