// 📊 v228.70 유진 새 지표 4개 (VWAP 회복 · 누적 체결 차이 · 시간대 범위 돌파 · 풋프린트) · 계산 · 미래 안 봄 · 한국 날 경계 · 속도 · 등록 · 관문 안 풂
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/desk.js');
const I = await import('../../app/js/ind4.js');
const T = await import('../../app/js/desktech.js');
const BK = await import('../../app/js/book.js');
const B = await import('../../app/js/backup.js');
const U = await import('../../app/js/settingsui.js');
const H = await import('../../app/js/srvhost.js');
const CH = await import('../../app/js/chart.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

// 한국 날 0시 (UTC 분): 2026-12-20 00:00 KST = 2026-12-19 15:00 UTC
const D0 = Date.parse('2026-12-20T00:00:00+09:00') / 60e3;
// 봉 객체 (t = UTC 분 · value = 원)
const bar = (t, c, { o = c, h = Math.max(o, c) * 1.0005, l = Math.min(o, c) * 0.9995, v = 1e6 } = {}) => ({ t, open: o, high: h, low: l, close: c, value: v });
const prep = (m1, m5 = null, nowMin = null) => T.deskPrep({ m1, m5, now: nowMin == null ? null : nowMin * 60e3 });

test('① 오늘 VWAP: 한국 0시에 새로 · 5분봉으로 앞을 채움 · 거래량 무게', () => {
  // 1분봉 23:40 ~ 00:29 (KST) · 0시 전은 값 200 · 뒤는 100(앞 10분 거래 1e6) · 110(뒤 거래 3e6)
  const m1 = [];
  for (let i = -20; i < 30; i++) m1.push(bar(D0 + i, i < 0 ? 200 : i < 10 ? 100 : 110, { h: i < 0 ? 200 : i < 10 ? 100 : 110, l: i < 0 ? 200 : i < 10 ? 100 : 110, v: i < 10 ? 1e6 : 3e6 }));
  const S1 = T.deskCols(m1, 1), vw = I.sessVwap(null, S1);
  const k0 = 20; // 00:00 봉
  assert.ok(Number.isNaN(vw[k0 - 1]), '오늘 VWAP 은 0시 전 봉에 값 없음');
  assert.equal(vw[k0], 100, '0시 첫 봉 = 그 값 (어제 200 안 섞임)');
  const q1 = 10 * 1e6 / 100, q2 = 20 * 3e6 / 110, want = (10 * 1e6 + 20 * 3e6) / (q1 + q2);
  assert.ok(Math.abs(vw.at(-1) - want) < 1e-9, `${vw.at(-1)} vs ${want}`);
  // 1분봉이 오늘 중간부터면 앞은 5분봉으로: 0시~0:30 5분봉 값 90 · 1분봉은 0:30 부터 값 120
  const m5 = Array.from({ length: 6 }, (_, j) => bar(D0 + 5 * j, 90, { h: 90, l: 90, v: 5e6 }));
  const m1b = Array.from({ length: 10 }, (_, i) => bar(D0 + 30 + i, 120, { h: 120, l: 120, v: 1e6 }));
  const vb = I.sessVwap(T.deskCols(m5, 5), T.deskCols(m1b, 1)), w2 = (30e6 + 10e6) / (30e6 / 90 + 10e6 / 120);
  assert.ok(Math.abs(vb.at(-1) - w2) < 1e-9);
  assert.equal(I.kstD0(D0 + 1439), D0); assert.equal(I.kstD0(D0 + 1440), D0 + 1440); assert.equal(I.kstD0(D0 - 1), D0 - 1440);
});

// 0시부터: 30분 100 → 25분 99 (VWAP 아래) → 마지막 봉 100.6 마감 · 거래 2배
function vwBars(last = 100.6, lastV = 2e6) {
  const m1 = [];
  for (let i = 0; i < 30; i++) m1.push(bar(D0 + i, 100));
  for (let i = 30; i < 55; i++) m1.push(bar(D0 + i, 99));
  m1.push(bar(D0 + 55, last, { o: 99, v: lastV }));
  return m1;
}
test('② VWAP 회복: 아래 15분↑ → 닫힌 1분봉 위 마감 + 거래 ≥ 1.3배 · 거래 적으면 아님 · 미래 봉 안 봄', () => {
  const P = prep(vwBars()), x = I.vwFeat(null, P.S1, P.I1);
  assert.equal(x.sig, true, JSON.stringify(x)); assert.equal(x.src, 's'); assert.equal(x.M, 25); assert.ok(x.vx >= 1.9); assert.ok(x.D > 0); assert.ok(Number.isFinite(x.S));
  assert.match(I.i4Say('vw', x), /^📊 VWAP 회복 · 25분 아래 → 위 마감 · 거래 \d/);
  assert.equal(I.vwFeat(null, prep(vwBars(100.6, 1.1e6)).S1, prep(vwBars(100.6, 1.1e6)).I1).sig, false, '거래 1.1배');
  assert.equal(I.vwFeat(null, prep(vwBars(99.2)).S1, prep(vwBars(99.2)).I1).sig, false, '아직 아래');
  // 미래 안 봄: 뒤에 봉이 더 있어도 now 까지 닫힌 봉만 → 같은 값
  const fut = [...vwBars(), bar(D0 + 56, 50, { v: 9e9 }), bar(D0 + 57, 300, { v: 9e9 })];
  const Pf = prep(fut, null, D0 + 56), xf = I.vwFeat(null, Pf.S1, Pf.I1);
  assert.deepEqual(xf, x);
  // 한국 0시 넘으면 새 날 VWAP (어제 기록 안 섞임)
  const y = [...Array.from({ length: 40 }, (_, i) => bar(D0 - 40 + i, 500)), ...vwBars()], Py = prep(y);
  assert.equal(I.vwFeat(null, Py.S1, Py.I1).M, 25);
});

test('③ 시간대 범위 돌파: 0시 첫 60분 범위 → 위로 처음 마감 + 거래 1.5배 · 폭 · 지난 분', () => {
  const m1 = [];
  for (let i = 0; i < 60; i++) m1.push(bar(D0 + i, 100, { h: i === 30 ? 101 : 100.2, l: 99.5 }));
  for (let i = 60; i < 89; i++) m1.push(bar(D0 + i, 100.4));
  m1.push(bar(D0 + 89, 101.3, { o: 100.4, v: 2e6 }));
  const P = prep(m1), x = I.orbFeat(null, P.S1, P.I1);
  assert.equal(x.sig, true, JSON.stringify(x)); assert.equal(x.k, 'd'); assert.equal(x.H, 101); assert.equal(x.A, 30); assert.equal(x.W, +((101 / 99.5 - 1) * 100).toFixed(3));
  assert.match(I.i4Say('orb', x), /0시 첫 60분 고점 위 마감/);
  // 이미 위에 있던 봉(처음 마감 아님) · 거래 부족 · 범위 덜 끝남
  const m2 = [...m1.slice(0, -1), bar(D0 + 89, 101.2, { v: 2e6 }), bar(D0 + 90, 101.4, { v: 2e6 })];
  assert.equal(I.orbFeat(null, prep(m2).S1, prep(m2).I1).sig, false, '앞 봉이 이미 위');
  const m3 = [...m1.slice(0, -1), bar(D0 + 89, 101.3, { o: 100.4, v: 1.2e6 })];
  assert.equal(I.orbFeat(null, prep(m3).S1, prep(m3).I1).sig, false, '거래 1.2배');
  const P4 = prep(m1.slice(0, 50)); assert.equal(I.orbFeat(null, P4.S1, P4.I1), null, '0시 범위가 아직 안 끝남 · 다른 범위 없음');
  // 미래 안 봄
  const Pf = prep([...m1, bar(D0 + 90, 50, { v: 9e9 })], null, D0 + 90); assert.deepEqual(I.orbFeat(null, Pf.S1, Pf.I1), x);
  // 09시 첫 30분 범위 (1분봉 없으면 5분봉으로)
  const a9 = D0 + 540, m5 = Array.from({ length: 6 }, (_, j) => bar(a9 + 5 * j, 200, { h: 202, l: 198 })), m1b = [];
  for (let i = 30; i < 59; i++) m1b.push(bar(a9 + i, 201));
  m1b.push(bar(a9 + 59, 203, { o: 201, v: 3e6 }));
  const Pb = T.deskPrep({ m5, m1: m1b }), xb = I.orbFeat(Pb.S5, Pb.S1, Pb.I1);
  assert.equal(xb.sig, true, JSON.stringify(xb)); assert.equal(xb.k, 's9'); assert.equal(xb.H, 202);
});

// 체결: 앞 40분 매수·매도 고르게 · 값 1000
function flow(now, { lastBuy = 0, px1 = 1000, from = 40 } = {}) {
  const f = [];
  const pOf = s => 1000 + (px1 - 1000) * Math.max(0, 1 - s / 300); // 마지막 5분 동안 px1 까지
  for (let s = from * 60; s > 0; s -= 2) { const t = now - s * 1000; f.push({ t, v: 1e5 + (s % 7) * 1e4, b: s % 4 ? 1 : 0, p: pOf(s) }); f.push({ t: t + 1, v: 1e5 + (s % 5) * 1e4, b: s % 4 ? 0 : 1, p: pOf(s) }); }
  for (let s = 300; s > 0; s -= 10) f.push({ t: now - s * 1000 + 5, v: lastBuy, b: 1, p: pOf(s) });
  return f.sort((a, b) => a.t - b.t);
}
test('④ 누적 체결 차이: 창마다 차이·값 · 값 제자리인데 z ≥ 2 면 신호 · 값 오르면 아님 · 덮지 못한 창은 모름 · 미래 체결 안 봄', () => {
  const now = 2e12, hist = { 5: [], 15: [], 30: [] };
  for (let i = 0; i < 40; i++) { hist[5].push((i % 5 - 2) * 1e6); hist[15].push((i % 5 - 2) * 2e6); hist[30].push((i % 5 - 2) * 3e6); }
  const base = I.cvdWins(flow(now), now);
  assert.equal(base.length, 3); assert.ok(base.every(x => x && Math.abs(x.d) < 1e6), JSON.stringify(base));
  const x = I.cvdFeat(flow(now, { lastBuy: 5e5 }), now, hist);
  assert.equal(x.sig, true, JSON.stringify(x)); assert.ok(x.z >= 2); assert.ok(x.P <= 0.1); assert.ok(x.S > 0);
  assert.equal(I.cvdFeat(flow(now, { lastBuy: 5e5, px1: 1010 }), now, hist).sig, false, '값 +1% (다이버전스 아님)');
  assert.equal(I.cvdFeat(flow(now, { lastBuy: 5e5 }), now, { 5: [], 15: [], 30: [] }).sig, false, '기록 30개 미만 → z 모름');
  const short = I.cvdWins(flow(now, { from: 10 }), now); assert.ok(short[0]); assert.equal(short[1], null); assert.equal(short[2], null);
  assert.equal(I.cvdFeat([], now, hist), null);
  const fut = [...flow(now, { lastBuy: 5e5 }), { t: now + 1000, v: 9e12, b: 0, p: 1 }];
  assert.deepEqual(I.cvdFeat(fut, now, hist), x, '미래 체결 안 봄');
});

test('⑤ 풋프린트: 매수 ≥ 3배 칸 3개↑ 연달아 (지금 값 근처) · 끊기면 아님 · 지지 흡수 · 미래 안 봄', () => {
  const now = 2e12, tick = 1, f = [{ t: now - 200e3, v: 1e5, b: 1, p: 990 }];
  for (const p of [1000, 1001, 1002]) for (let k = 0; k < 4; k++) { f.push({ t: now - 30e3 + k, v: 1e6, b: 1, p }); }
  for (const p of [1000, 1001, 1002]) f.push({ t: now - 20e3, v: 2e5, b: 0, p });
  f.sort((a, b) => a.t - b.t);
  const x = I.fpFeat(f, now, 1002, tick);
  assert.equal(x.sig, true, JSON.stringify(x)); assert.equal(x.N, 3); assert.equal(x.R, 20); assert.equal(x.D, +((2 / 1002) * 100).toFixed(3));
  const g = f.map(e => (e.p === 1001 && e.b === 0 ? { ...e, v: 9e6 } : e));
  assert.equal(I.fpFeat(g, now, 1002, tick).sig, false, '가운데 칸이 매도 우위 → 끊김');
  assert.equal(I.fpFeat(f, now, 1010, tick).sig, false, '지금 값보다 한참 아래 칸');
  const ab = I.fpFeat(g, now, 1000.5, tick, { absB: true, supP: 999 }); assert.equal(ab.sig, true); assert.equal(ab.abs, true);
  assert.deepEqual(I.fpFeat([...f, { t: now + 5, v: 9e9, b: 0, p: 1001 }], now, 1002, tick), x, '미래 체결 안 봄');
  assert.equal(I.fpFeat([{ t: now - 10e3, v: 1, b: 1, p: 1000 }], now, 1000, tick), null, '1분도 못 덮음');
});

test('⑥ 속도: 코인 15개 · 체결 3000건 · 1분봉 600 → 네 지표 합 20ms 아래', () => {
  const now = 2e12, fl = [];
  for (let i = 0; i < 3000; i++) fl.push({ t: now - (3000 - i) * 700, v: 1e5 + (i % 13) * 1e4, b: i % 3 ? 1 : 0, p: 1000 + (i % 9) });
  const hist = { 5: Array(360).fill(0).map((_, i) => i * 1e3), 15: Array(360).fill(1), 30: Array(360).fill(0).map((_, i) => i) };
  const m1 = Array.from({ length: 600 }, (_, i) => bar(D0 + i, 100 + Math.sin(i / 7)));
  const m5 = Array.from({ length: 600 }, (_, i) => bar(D0 - 2400 + 5 * i, 100 + Math.sin(i / 5)));
  const P = T.deskPrep({ m1, m5 });
  const run = () => { for (let k = 0; k < 15; k++) { I.vwFeat(P.S5, P.S1, P.I1); I.orbFeat(P.S5, P.S1, P.I1); I.cvdFeat(fl, now, hist); I.fpFeat(fl, now, 1004, 1); } };
  run(); const ts = [];
  for (let r = 0; r < 7; r++) { const t0 = performance.now(); run(); ts.push(performance.now() - t0); }
  ts.sort((a, b) => a - b); assert.ok(ts[3] < 20, `가운데 ${ts[3].toFixed(2)}ms`);
});

test('⑦ 등록: 네 가족 키 · 가족 글자 A–G · 표 · 🧠 점수 특징 (한 칸 + 숫자·있음) · ⚙', () => {
  assert.deepEqual(I.I4_KEYS, ['vw', 'cvd', 'orb', 'fp']);
  for (const k of I.I4_KEYS) { assert.match(I.I4_FAM[k].fam, /^[ABCDEG]$/); assert.ok(I.I4_FAM[k].ko && I.I4_FAM[k].vote); }
  assert.equal(I.I4_FAM.vw.vote, 'vw', '🌅 자리 vw 와 같은 표'); assert.equal(I.I4_FAM.orb.vote, 'or', '🌄 자리 or 와 같은 표');
  assert.equal(I.I4_FEAT.length, 4 + 2 * I.I4_TV.length);
  const x = I.i4FeatX({ i4: 'vw,fp', tv: { vwD: 10, cvz: 2.4, Bq: 0.9 } });
  assert.equal(x.length, I.I4_FEAT.length); assert.deepEqual(x.slice(0, 4), [1, 0, 0, 1]);
  assert.deepEqual(x.slice(4, 6), [1, 1], 'vwD 상한 5 → 1'); assert.deepEqual(x.slice(10, 12), [0.4, 1]); assert.deepEqual(x.slice(6, 8), [0, 0], '없는 값');
  assert.deepEqual(I.i4FeatX({}).filter(Boolean), []);
  assert.deepEqual(I.i4Tv({ vw: { D: 0.333, M: 30, S: 0.01234 }, orb: null }, { cvd: { z: 2.567, S: 0.5, P: -0.02 }, fp: null }), { vwD: 0.33, vwM: 30, vwS: 0.012, cvz: 2.57, cvS: 0.5, cvP: -0.02 });
  assert.equal(I.i4Tv(null, null), null);
  assert.equal(I.ind4ModeOf({}), 'on'); assert.equal(I.ind4ModeOf({ ind4: 'off' }), 'off'); assert.equal(I.ind4ModeOf({ ind4: 'x' }), 'on');
});

// 엔진 (deskrg 시험과 같은 틀)
function engine(o = {}) {
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, deskMode: 'auto', deskMaxOpen: 3, maxLossPct: 2.5, ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.positions = []; e.st.orderIntents = [];
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  return { e, said };
}
const now0 = Date.now();
const goodA = Array.from({ length: 5 }, (_, i) => ({ m: 'KRW-A', t: now0 - 2 * 86400e3 + i * 40 * 60e3, net: 0.5 }));
// 증명된 vw 그림자 60줄 (10일 · 고르게 이김)
const proven = Array.from({ length: 60 }, (_, i) => ({ t: now0 - 12 * 86400e3 + i * 4 * 3600e3, m: 'KRW-Z', id: 'vw', net: 0.3 + (i % 5) * 0.1, win: 1 }));
function evalOnce({ cfg = {}, A = true, i4rows = null } = {}) {
  mem.clear(); BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], Date.now());
  S.save(D.DK.key, { rows: goodA, open: [], ...(i4rows ? { i4rows } : {}) });
  const { e, said } = engine({ cfg }), now = Date.now(), tries = [];
  e.dkS = { coins: ['KRW-A'], pins: [], prof: { 'KRW-A': { atrPct: 1, sK: 1, tK: 3, p: 0.9, pn: 400, bad: [] } }, days: {}, cand: [], hist: [], selAt: now, pm: 0 };
  e.prices = { 'KRW-A': 1000.5, 'KRW-BTC': 1.001e8 }; e.dkBtc = [{ t: now - 5 * 60e3, p: 1e8 }];
  e.dkFl = { 'KRW-A': [{ t: now - 5e3, v: 5e6, b: 1, p: 1001 }] };
  e.dkBk = { 'KRW-A': { units: [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], at: now } };
  e.deskTry = async (m, x) => { tries.push(x); return {}; }; e.deskAudit = async () => null;
  e.dkC = { 'KRW-A': { ...(A ? { A: { id: 'bo', ev: 0.3, at: now, px: 1001 } } : {}), D: { ok: true, e5: false }, DAt: now - 60e3, swing: 990,
    i4b: { at: now, t: Math.floor(now / 60e3) - 1, vw: { sig: true, src: 's', vx: 1.6, vw: 1000, D: 0.3, M: 60, S: 0.05 }, orb: { sig: false, k: 'd', W: 1.2, A: 300 } } } };
  const r = e.deskEval('KRW-A', now);
  return { e, r, tries, v: e.deskL(), said, now };
}
test('⑧ 데스크 평가: 증명 전 신호는 그림자만 (가족 그대로) · 줄에 i4 · 숫자 값 tv · 왜 문장 · 하루 셈 · ⚙ 끔이면 아무것도 없음', () => {
  const o = evalOnce();
  assert.equal(o.tries.length, 1, JSON.stringify(o.r));
  assert.match(o.tries[0].why, /📊 VWAP 회복 · 60분 아래 → 위 마감 · 거래 1\.6배/);
  const sh = o.v.open.at(-1); assert.equal(sh.i4, 'vw'); assert.equal(sh.tv.vwD, 0.3); assert.equal(sh.tv.vwM, 60); assert.equal(sh.tv.orW, 1.2); assert.match(sh.f, /^[A-G]+$/);
  assert.equal(o.v.i4open.length, 1); assert.equal(o.v.i4open[0].id, 'vw'); assert.equal(o.v.i4open[0].mk, 1); assert.ok(o.v.i4open[0].s > 0 && o.v.i4open[0].tg > 0);
  assert.equal(o.e.deskS().days[new Date(o.now + 9 * 3600e3).toISOString().slice(0, 10)].i4.vw, 1);
  const off = evalOnce({ cfg: { ind4: 'off' } });
  assert.equal(off.v.open.at(-1).i4, undefined); assert.equal(off.v.open.at(-1).tv?.vwD, undefined); assert.equal((off.v.i4open || []).length, 0);
  assert.equal(off.v.open.at(-1).f, sh.f, '증명 전엔 가족이 그대로');
  // 그림자 걸음 → 끝나면 i4rows
  const v = o.v; v.i4open[0].st = 'open'; v.i4open[0].e = 1001; v.i4open[0].sp = 990; v.i4open[0].tp = 1010; v.i4open[0].arm = 1001.5; v.i4open[0].oAt = o.now;
  o.e.prices['KRW-A'] = 1012; o.e.i4Tick({ 'KRW-A': { lo: 1012, hi: 1012 } }, o.now + 1e3);
  assert.equal(v.i4open.length, 0); assert.equal(v.i4rows.length, 1); assert.equal(v.i4rows[0].id, 'vw'); assert.ok(v.i4rows[0].net > 0);
});

test('⑨ 관문 안 풂: 자리(A) 없으면 증명 전 vw 신호로는 안 삼 · 증명 뒤엔 A 표 하나로만 셈 → deskConf · 기대 관문 그대로', () => {
  let o = evalOnce({ A: false, cfg: { deskLoose: 'off' } }); // 완화(셋 중 둘)는 따로 · 여기선 원래 규칙만
  assert.equal(o.tries.length, 0, '증명 전: A 없음 → 가족 합의 못 넘음');
  assert.equal(o.v.i4open.length, 1, '그림자는 남김');
  o = evalOnce({ A: false, i4rows: proven, cfg: { deskLoose: 'off' } });
  assert.equal(I.i4Proof(proven, 'vw').live, true, I.i4Proof(proven, 'vw').why);
  assert.equal(o.tries.length, 1, JSON.stringify(o.r)); assert.ok(o.tries[0].f.A, 'A 가족이 vw 표로 켜짐'); assert.equal(o.tries[0].loose, undefined); assert.ok(o.tries[0].en >= o.tries[0].need, '기대 관문 지남');
  // 증명돼도 다른 가족이 없으면 안 삼 (A 표 하나로 합의를 못 넘음)
  const f = { A: false, B: false, C: false, D: false, E: false, F: true, G: false }, fv = {};
  const ctx = Object.assign(Object.create(null), I.methods, { cfg: {}, dkC: {}, deskL: () => ({ i4rows: proven }), deskS: () => ({ days: {} }), dkSaveLater() {}, i4Plan: () => null });
  const used = ctx.i4Add('KRW-A', Date.now(), f, fv, { sig: { vw: { sig: true } }, keys: 'vw' }, {});
  assert.deepEqual(used, ['vw']); assert.equal(f.A, true); assert.deepEqual(fv.A, ['vw']);
  assert.equal(D.deskConf(f, fv).ok, false, '체결·호가(B·C) 없음 → 안 됨');
  assert.equal(D.deskConf({ ...f, B: true, D: true }, { ...fv, A: ['vw', 'vw'], B: ['B'], D: ['D'] }).n, 3, '같은 표 vw 는 한 표');
  ctx.cfg = { ind4: 'off' }; const f2 = { ...f, A: false }; assert.deepEqual(ctx.i4Add('KRW-A', Date.now(), f2, {}, { sig: { vw: {} }, keys: 'vw' }), []); assert.equal(f2.A, false);
  // 소스: 표는 가족 합의(deskConf) 앞에서만 · 줄 f 는 가족 글자만 (새 키는 i4 따로)
  const src = read('app/js/desk.js'), a = src.indexOf('this.i4Add?.('), g = src.indexOf('this.deskStudyGate?.(m, now'), c = src.indexOf('let cf = deskConf(f, fv);');
  assert.ok(a > 0 && a < g && g < c);
  assert.equal((src.match(/this\.i4Add\?\.\(/g) || []).length, 1);
  assert.equal((src.match(/\.\.\.\(s\.i4 \? \{ i4: s\.i4 \} : \{\}\) \/\* 📊 v228\.70 \*\/, \.\.\.\(s\.sf/g) || []).length, 2, '끝난 줄(rows·lrows)에 i4 꼬리표');
  assert.ok(!/\.codeBuy\(|broker\.\w+\(|deskTry\(/.test(read('app/js/ind4.js')), '새 지표는 주문 길을 안 부름');
});

test('⑩ 📋 한 줄 · ☁️ 서버 stSlice i4 → 폰 i4View · 카드 · 차트 VWAP·범위 · ⚙ 네 곳 · SW · README', () => {
  const now = Date.now(), day = new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
  const ds = { days: { [day]: { i4: { vw: 3, fp: 1 } } } };
  assert.equal(I.i4Line({}, ds, proven, now), '📊 새 지표 4개: 오늘 신호 vw 3 · cvd 0 · orb 0 · fp 1 · 점수 기여 top vw (그림자 +0.5% · 60줄 · 🟢 표)');
  assert.equal(I.i4Line({}, {}, [], now), '📊 새 지표 4개: 오늘 신호 vw 0 · cvd 0 · orb 0 · fp 0 · 점수 기여 top —');
  assert.equal(I.i4Line({ ind4: 'off' }, ds, [], now), '📊 새 지표 4개: ⚙ 끔');
  assert.equal(I.i4Ok('x'), ''); assert.ok(!I.i4Html('📊 새 지표 4개: <b>').includes('<b>')); assert.equal(I.i4Html(''), '');
  I._resetI4Line(); const e = { st: { positions: [], day: {} }, cfg: {}, deskS: () => ds, deskL: () => ({ rows: [], i4rows: proven }), equity: () => 0 };
  const sl = H.stSlice(e, { now }); assert.match(sl.i4, /^📊 새 지표 4개: 오늘 신호 vw 3/);
  assert.match(read('app/js/viewer.js'), /st\.i4View = i4Ok\(M\.i4\);/);
  const main = read('app/js/main.js');
  assert.match(main, /i4Html\(S\.srvView\?\.\(\) \? engine\.st\?\.i4View : i4LineNow\(/); assert.match(main, /\+ i4Board\(\) \/\* 📊 v228\.70 \*\//);
  assert.ok(main.includes("f.elements.ind4.value = c.ind4 === 'off' ? 'off' : 'on'")); assert.ok(main.includes("c.ind4 = f.elements.ind4.value === 'off' ? 'off' : 'on'"));
  assert.equal(S.DEFAULT_SETTINGS.ind4, 'on');
  const [g, label, hint] = U.FIELDS.ind4; assert.equal(g, 'proof'); assert.ok(label.length <= 24 && hint.length <= 40);
  assert.match(read('app/index.html'), /<select name="ind4"><option value="on">[^<]*<\/option><option value="off">끔<\/option><\/select>/);
  assert.ok(read('app/sw.js').includes("'js/ind4.js'"));
  assert.ok(!B.LEVER_KEYS.some(k => /ind4/.test(k)), '새 저장 키 없음 (그림자는 deskLog 안)');
  assert.match(I.i4Chip(proven), /^🌅 VWAP 회복 🟢 표/);
  // 차트: 오늘 VWAP · 0시 첫 60분 고점 (차트 봉 그대로)
  const cs = Array.from({ length: 90 }, (_, i) => { const h = String(Math.floor(i / 60)).padStart(2, '0'), m = String(i % 60).padStart(2, '0'), c = i < 60 ? 100 + (i === 10 ? 1 : 0) : 100.5; return { t: `2026-12-20T${h}:${m}:00`, open: c, high: c, low: c, close: c, value: 1e6 }; });
  const vo = CH.vwapOr(cs); assert.equal(vo.vw.length, 90); assert.equal(vo.orh.length, 30); assert.equal(vo.orh[0].value, 101);
  assert.ok(CH.IND_DEF.vw); assert.deepEqual(CH.IND.map(x => x[0]), Object.keys(CH.IND_DEF));
  assert.ok(read('app/README.md').split('\n## ').some(x => /^v228\.75 📊 유진 새 지표 4개/.test(x)));
});

test('⑪ v228.70 검사 고침: 22시 범위 돌파가 한국 0시 넘어서도 보임 · 차트 VWAP는 0시 봉 있는 날만', () => {
  // 22:00 ~ 22:29 범위 고점 101 · 22:30 ~ 다음 날 00:38 100 · 00:39 101.3 (거래 5배)
  const a = D0 - 120, m1 = [];
  for (let i = 0; i < 30; i++) m1.push(bar(a + i, 100, { h: i === 10 ? 101 : 100.2, l: 99.5 }));
  for (let t = a + 30; t < D0 + 39; t++) m1.push(bar(t, 100));
  m1.push(bar(D0 + 39, 101.3, { o: 100, v: 5e6 }));
  const P = prep(m1), x = I.orbFeat(null, P.S1, P.I1);
  assert.ok(x, '0시 뒤에도 어제 22시 범위'); assert.equal(x.sig, true, JSON.stringify(x)); assert.equal(x.k, 's22'); assert.equal(x.H, 101); assert.equal(x.A, 40 + 90);
  // 같은 꼴을 23:39 에 두면 같은 결과
  const m1b = m1.map(b => ({ ...b, t: b.t - 60 })), Pb = prep(m1b), xb = I.orbFeat(null, Pb.S1, Pb.I1);
  assert.equal(xb.sig, true); assert.equal(xb.k, 's22');
  // 어제 범위는 3시간 창 밖이면 버림 (01:31 → 0시 범위가 대신)
  const m1c = [...m1]; for (let t = D0 + 40; t <= D0 + 91; t++) m1c.push(bar(t, 100));
  const Pc = prep(m1c), xc = I.orbFeat(null, Pc.S1, Pc.I1); assert.equal(xc.k, 'd'); assert.equal(xc.sig, false);
  // 차트: 11:00 ~ 13:59 만 (0시 봉 없음) → VWAP 안 그림
  const cs = Array.from({ length: 180 }, (_, i) => { const h = String(11 + Math.floor(i / 60)).padStart(2, '0'), m = String(i % 60).padStart(2, '0'); return { t: `2026-12-20T${h}:${m}:00`, open: 100, high: 100, low: 100, close: 100, value: 1e6 }; });
  assert.equal(CH.vwapOr(cs).vw.length, 0);
  // 어제 중간부터 + 오늘 0시부터 → 오늘 몫만
  const cs2 = [...Array.from({ length: 30 }, (_, i) => ({ t: `2026-12-19T23:${String(30 + i).padStart(2, '0')}:00`, open: 100, high: 100, low: 100, close: 100, value: 1e6 })), ...cs.slice(0, 0), ...Array.from({ length: 20 }, (_, i) => ({ t: `2026-12-20T00:${String(i).padStart(2, '0')}:00`, open: 90, high: 90, low: 90, close: 90, value: 1e6 }))];
  const v2 = CH.vwapOr(cs2).vw; assert.equal(v2.length, 20); assert.equal(v2[0].value, 90);
});

test('⑫ v228.74 합치기: 🧠 유진 점수(deskscore) 특징에 새 지표 4개 신호(vw·cvd·orb·fp) + 숫자 값이 들어감', async () => {
  const C = await import('../../app/js/deskscore.js');
  assert.equal(C.FEAT.length, C.NF); assert.equal(C.SC.ver, 3, '특징 바뀜 → 예전 모델 다시 배움');
  for (const k of ['i_vw', 'i_cvd', 'i_orb', 'i_fp', 'vwD', 'vwD_', 'cvz', 'orW', 'fpN', 'fpD_']) assert.ok(C.FEAT.some(f => f[0] === k), k);
  const at = k => C.FEAT.findIndex(f => f[0] === k);
  const x = C.scFeat({ t: Date.now(), f: 'AB', i4: 'vw,orb', tv: { Bq: 0.5, vwD: 2.5, orW: 5 } });
  assert.equal(x[at('i_vw')], 1); assert.equal(x[at('i_orb')], 1); assert.equal(x[at('i_cvd')], 0); assert.equal(x[at('i_fp')], 0);
  assert.equal(x[at('vwD')], 0.5); assert.equal(x[at('vwD_')], 1); assert.equal(x[at('orW')], 0.5); assert.equal(x[at('cvz_')], 0);
  assert.equal(x[at('Bq')], 0.5, '예전 특징 자리 그대로'); assert.equal(x.length, C.NF);
  const src = read('app/js/desk.js');
  assert.ok(src.includes('Object.assign(evRowOf(m, now, o), this.i4Row?.(m, now))'), '기대 관문 그림자 줄에도 i4 꼬리표');
  assert.ok(/lw: lx\.tags\.join\('·'\), \.\.\.this\.i4Row\?\.\(m, now\)/.test(src), '완화 줄에도');
});
