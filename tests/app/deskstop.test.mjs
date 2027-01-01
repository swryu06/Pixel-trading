// 🛑 v228.47 유진 신호별 손절 위치 학습 (그림자 → 증명 후 실전 · 손절 상한 그대로)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/desk.js');
const Y = await import('../../app/js/deskstop.js');
const BK = await import('../../app/js/book.js');
const B = await import('../../app/js/backup.js');
const H = await import('../../app/js/srvhost.js');
const V = await import('../../app/js/viewer.js');
const SU = await import('../../app/js/settingsui.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

function engine(o = {}) {
  const said = [], buys = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, deskMode: 'auto', deskMaxOpen: 3, maxLossPct: 2.5, tkFlow55: 'off', yjWide: 'off', yjHalf: 'off', yjBlack: 'off', /* 🏁 v228.209 새 규칙은 v228209b 에서 */ ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px, plan) => { buys.push({ m, krw, px, plan }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  return { e, said, buys };
}
const now0 = Date.now();
const goodA = Array.from({ length: 5 }, (_, i) => ({ m: 'KRW-A', t: now0 - 2 * 86400e3 + i * 40 * 60e3, net: 0.5 }));
const fresh = () => { mem.clear(); BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], Date.now()); S.save(D.DK.key, { rows: goodA, open: [] }); };
const G = Y.YS_GRID;
// 0.6% 가 가장 좋은 손절인 기록 (종류 k)
const peakRows = (k, n = 30, peak = 0.6, m = 'KRW-Z') => Array.from({ length: n }, (_, i) => ({ t: 1e12 + i * 3600e3, m, k, s0: 1, a: 0, g: G.map(s => +(0.3 - Math.abs(s - peak)).toFixed(2)), mae: 0.5 }));

test('① 칸 · 종류 · ⚙ · 값 길 (MAE · 칸마다 결과 · 깊게 빠졌다 다시 목표)', () => {
  assert.equal(G[0], 0.4); assert.equal(G.at(-1), 2.5); assert.equal(G.length, 22);
  assert.equal(Y.sigKind('ABD'), 'A'); assert.equal(Y.sigKind('BCE'), 'E'); assert.equal(Y.sigKind({ A: 1, E: 1, B: 1 }), 'AE'); assert.equal(Y.sigKind('BC'), 'X');
  assert.equal(Y.yjStopOf({}), 'auto'); assert.equal(Y.yjStopOf({ yjStop: 'shadow' }), 'shadow'); assert.equal(Y.yjStopOf({ yjStop: 'x' }), 'auto');
  assert.equal(S.DEFAULT_SETTINGS.yjStop, 'auto');
  // 바로 사짐 (mk) · 1000 에 삼 · 목표 +1.5% · −0.8% 까지 빠졌다가 목표
  const o = Y.ysNew({ at: 0, m: 'KRW-A', f: 'ABD', bid: 999, ask: 1000, mk: 1, s0: 0.5, sL: 1.0, tg: 1.5, rt: 0.2 });
  Y.ysStep(o, { px: 1000, now: 1 }); assert.equal(o.st, 'open'); assert.equal(o.e, 1000);
  Y.ysStep(o, { px: 992, lo: 992, hi: 1000, now: 2e3 });
  Y.ysStep(o, { px: 1016, lo: 995, hi: 1016, now: 4e3 });
  assert.equal(o.st, 'done'); const r = Y.ysRow(o);
  assert.equal(r.k, 'A'); assert.equal(r.mae, 0.8);
  assert.ok(r.a < -0.5, `기본 0.5% 손절은 걸림 ${r.a}`); assert.ok(Math.abs(r.l - 1.3) < 1e-9, `학습 1.0% 는 목표 ${r.l}`);
  assert.ok(r.g[G.indexOf(0.4)] < 0 && r.g[G.indexOf(0.8)] < 0, '0.8% 까지는 걸림'); assert.ok(r.g[G.indexOf(0.9)] > 1, '0.9% 부터 다시 목표');
  // 지정가: 매수호가 아래 체결 전엔 안 사짐 · 20초 지나면 버림
  const w = Y.ysNew({ at: 0, m: 'KRW-A', f: 'A', bid: 999, ask: 1000, s0: 0.5, tg: 1.5 });
  Y.ysStep(w, { px: 1000, lo: 999.5, hi: 1000, now: 5e3 }); assert.equal(w.st, 'wait'); Y.ysStep(w, { px: 1000, now: 21e3 }); assert.equal(w.st, 'done'); assert.equal(Y.ysRow(w), null);
  // 30분 시간 청산 · 본전 0.6R (손절 칸마다 따로)
  const t = Y.ysNew({ at: 0, m: 'KRW-A', f: 'E', bid: 999, ask: 1000, mk: 1, s0: 1, tg: 3, rt: 0.2 });
  Y.ysStep(t, { px: 1000, now: 0 }); Y.ysStep(t, { px: 1005, lo: 1000, hi: 1005, now: 60e3 }); // 0.5% (1.0 칸 본전 0.6% 안 닿음)
  Y.ysStep(t, { px: 1001, lo: 1001, hi: 1001, now: 31 * 60e3 }); assert.equal(t.st, 'done');
  const rt = Y.ysRow(t); assert.ok(Math.abs(rt.a - ((1001 * 0.999 / 1000 - 1) * 100 - 0.2)) < 0.01, `시간 청산 ${rt.a}`);
});

test('② 학습: 종류 20줄↑ · 코인 → 종류 쪽 k=10 · 최소 폭 ~ 상한 안 (절대 안 넘음)', () => {
  assert.equal(Y.ysLearn(peakRows('A', 19), { m: 'KRW-A', k: 'A' }), null, '20줄 미만');
  const R = peakRows('A');
  assert.equal(Y.ysLearn(R, { m: 'KRW-A', k: 'A', cap: 1.2 }).s, 0.6);
  assert.equal(Y.ysLearn(R, { m: 'KRW-A', k: 'E', cap: 1.2 }), null, '다른 종류');
  assert.equal(Y.ysLearn(R, { m: 'KRW-A', k: 'A', minD: 0.75, cap: 1.2 }).s, 0.8, '최소 폭 위로 올림');
  const w = Y.ysLearn(peakRows('A', 30, 2.0), { m: 'KRW-A', k: 'A', cap: 1.2 }); assert.equal(w.s, 1.2, '상한 1.2 넘지 않음');
  assert.equal(Y.ysLearn(R, { m: 'KRW-A', k: 'A', minD: 1.3, cap: 1.2 }), null, '칸 없음');
  // 코인 기록 10줄 (1.0 이 좋음) vs 종류 30줄 (0.6) → 같은 무게 → 1.0 쪽 가까이
  const C = peakRows('A', 10, 1.0, 'KRW-A');
  const l = Y.ysLearn([...R, ...C], { m: 'KRW-A', k: 'A', cap: 1.2 }); assert.ok(l.s > 0.6 && l.s <= 1.0, String(l.s)); assert.equal(l.nc, 10);
  assert.equal(Y.ysLearn([...R, ...C], { m: 'KRW-Q', k: 'A', cap: 1.2 }).s, 0.6, '다른 코인은 종류 평균 (30줄 0.6 쪽)');
  assert.ok(Y.ysRange(0, 1.2).every(i => G[i] >= 0.4 && G[i] <= 1.2));
});

test('③ 증명 (30묶음 · 평균 > 0 · t > 1) · 되돌리기 (실전 20번 합 < 0 → 3일) · 말 한 번', () => {
  const pr = (n, d, o = {}) => Array.from({ length: n }, (_, i) => ({ t: 1e12 + i * 3600e3, m: 'KRW-A', k: 'A', s0: 1, sL: 0.6, a: 0, l: d(i), g: [], ...o }));
  assert.equal(Y.ysProof(pr(29, i => 0.2 + (i % 3) * 0.1)).ok, false, '29묶음');
  assert.equal(Y.ysProof(pr(30, i => 0.2 + (i % 3) * 0.1)).ok, true);
  assert.equal(Y.ysProof(pr(30, i => (i % 2 ? 1 : -0.95))).ok, false, 't 작음');
  assert.equal(Y.ysProof(pr(30, () => 0.3, { sL: 1.02 })).n, 0, '기본과 거의 같은 학습 손절은 안 셈');
  // 30분 안 같은 코인은 한 묶음
  assert.equal(Y.ysProof(Array.from({ length: 60 }, (_, i) => ({ t: 1e12 + Math.floor(i / 2) * 3600e3 + (i % 2) * 60e3, m: 'KRW-A', sL: 0.6, s0: 1, a: 0, l: 0.3 }))).n, 30);
  // 상태: 증명 → 실전 (auto) · shadow 는 실전 아님
  const v = { rows: pr(30, i => 0.2 + (i % 3) * 0.1), open: [], st: {} };
  let z = Y.ysTickState(v, {}, 2e12); assert.equal(z.act, true); assert.match(z.say, /증명/); assert.ok(v.st.on);
  z = Y.ysTickState(v, {}, 2e12 + 1); assert.equal(z.say, '', '한 번만');
  assert.equal(Y.ysTickState(v, { yjStop: 'shadow' }, 2e12).act, false); assert.equal(Y.ysTickState(v, { yjStop: 'off' }, 2e12).act, false);
  // 실전 20번 (act·lv) 학습이 기본보다 못함 → 3일 기본
  v.rows.push(...pr(20, () => -0.1, { act: 1, lv: 1, t: 0 }).map((r, i) => ({ ...r, t: 3e12 + i * 3600e3, m: 'KRW-B' })));
  assert.equal(Y.ysRecent(v.rows).n, 20);
  z = Y.ysTickState(v, {}, 3.1e12); assert.equal(z.act, false); assert.match(z.say, /3일 동안 기본 손절/); assert.ok(v.st.off);
  z = Y.ysTickState(v, {}, 3.1e12 + 86400e3); assert.equal(z.act, false); assert.match(z.why, /기본 손절/);
  z = Y.ysTickState(v, {}, 3.1e12 + 3 * 86400e3 + 1); assert.equal(z.act, true, '3일 뒤 다시'); assert.match(z.say, /쉼 끝/); assert.equal(v.st.from, 3.1e12 + 3 * 86400e3 + 1);
  assert.equal(Y.ysRecent(v.rows, v.st.from).n, 0, '그 뒤 거래부터 다시 셈');
  // 19번은 아직
  assert.equal(Y.ysRecent(pr(19, () => -1, { act: 1, lv: 1 })).off, false);
});

// 데스크 평가 한 번 (손절 자리 1.2% 안 · 신호 종류 기록을 미리 넣음)
function evalOnce({ cfg = {}, rows = null, st = {} } = {}) {
  fresh();
  if (rows) S.save(Y.YS.key, { rows, open: [], st });
  const { e, said } = engine({ cfg }), now = Date.now(), tries = [];
  e.dkS = { coins: ['KRW-A'], pins: [], prof: { 'KRW-A': { atrPct: 1, sK: 1, tK: 3, p: 0.9, pn: 400, bad: [] } }, days: {}, cand: [], hist: [], selAt: now, pm: 0 };
  e.prices = { 'KRW-A': 1000.5, 'KRW-BTC': 1.001e8 }; e.dkBtc = [{ t: now - 5 * 60e3, p: 1e8 }];
  e.dkFl = { 'KRW-A': [{ t: now - 5e3, v: 5e6, b: 1, p: 1001 }] };
  e.dkBk = { 'KRW-A': { units: [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], at: now } };
  e.deskTry = async (m, x) => { tries.push(x); return {}; }; e.deskAudit = async () => null;
  e.dkC = { 'KRW-A': { A: { id: 'bo', ev: 0.3, at: now, px: 1001 }, D: { ok: true, e5: false }, DAt: now - 60e3, swing: 990 } };
  const r = e.deskEval('KRW-A', now);
  return { e, r, tries, said, now };
}
const allKinds = () => ['A', 'E', 'AE', 'X'].flatMap(k => peakRows(k));

test('④ 데스크 평가: 그림자면 손절 그대로 + 학습 손절 표시 · 증명되면 새 매수만 학습 손절 · ⚙ 끔이면 추적 없음', () => {
  let o = evalOnce();
  assert.equal(o.tries.length, 1, JSON.stringify(o.r)); const s0 = o.tries[0].stopPct; assert.ok(s0 > 0.6 && s0 <= 1.2, String(s0));
  assert.equal(o.tries[0].ys, undefined, '기록 없으면 학습 손절 없음');
  assert.equal(o.e.ysV().open.length, 1, '추적 시작'); assert.equal(o.e.ysV().open[0].s0, s0);
  // 그림자: 실제 손절 그대로 · ys 표시 (a 없음)
  o = evalOnce({ rows: allKinds() });
  let x = o.tries[0]; assert.equal(x.stopPct, s0); assert.deepEqual({ s: x.ys.s, s0: x.ys.s0, a: x.ys.a }, { s: 0.6, s0, a: undefined });
  assert.equal(o.e.ysV().open[0].sL, 0.6); assert.equal(o.e.ysV().open[0].act, undefined);
  // 증명됨 (st.on) → 학습 손절 0.6 으로 삼 · 기본도 같이 적음
  o = evalOnce({ rows: allKinds(), st: { on: { at: 1 } } });
  x = o.tries[0]; assert.equal(x.stopPct, 0.6); assert.equal(x.ys.a, 1); assert.equal(x.ys.s0, s0); assert.equal(o.e.ysV().open[0].act, 1);
  assert.ok(x.stopPct <= x.cap, '상한 안');
  // 증명됐어도 ⚙ 그림자만 → 기본 손절
  o = evalOnce({ cfg: { yjStop: 'shadow' }, rows: allKinds(), st: { on: { at: 1 } } }); assert.equal(o.tries[0].stopPct, s0); assert.equal(o.tries[0].ys.a, undefined);
  // 되돌린 동안 → 기본
  o = evalOnce({ rows: allKinds(), st: { on: { at: 1 }, off: { at: 1, until: Date.now() + 86400e3, sum: -1, n: 20 } } }); assert.equal(o.tries[0].stopPct, s0);
  // ⚙ 끔 → 추적·표시 없음
  o = evalOnce({ cfg: { yjStop: 'off' }, rows: allKinds(), st: { on: { at: 1 } } }); assert.equal(o.tries[0].stopPct, s0); assert.equal(o.tries[0].ys, undefined); assert.equal(o.e.ysV().open.length, 0);
});

test('⑤ 매수: 보유 dk.ys (카드 한 줄) · 산 표시(lv) · 크기는 손절 폭으로 (잃는 돈 같음) · 1초 걸음으로 줄 적음', async () => {
  const X0 = { name: '에이', why: 'VWAP 눌림', entry: 1000, ask: 1001, last: 1000, sp: 0.1, tg: 2.4, mkt: true, su: null, f: { A: 1, B: 1, C: 1, F: 1 }, en: 0.4 };
  fresh(); let { e, buys } = engine(); let r = await e.deskTry('KRW-A', { ...X0, stopPct: 1.0 }); assert.ok(r.pos, JSON.stringify(r)); const k10 = buys[0].krw; assert.equal(r.pos.dk.ys, undefined);
  fresh(); let said; ({ e, buys, said } = engine());
  e.ysOpen({ at: 5, m: 'KRW-A', f: 'AB', bid: 1000, ask: 1001, mk: 1, s0: 1.0, sL: 0.6, tg: 2.4, rt: 0.2, act: 1 });
  r = await e.deskTry('KRW-A', { ...X0, stopPct: 0.6, ys: { s: 0.6, s0: 1.0, at: 5, a: 1 } }); assert.ok(r.pos, JSON.stringify(r));
  assert.deepEqual(r.pos.dk.ys, { s: 0.6, s0: 1, a: 1 }); assert.equal(buys[0].plan.stopPct, 0.6);
  assert.equal(e.ysV().open[0].lv, 1, '산 표시');
  assert.ok(said.some(s => /🛑 학습 손절 −0\.6% \(기본 −1%\)/.test(s)), said.join('\n'));
  assert.ok(buys[0].krw * 0.6 <= k10 * 1.0 * 1.001 + 2, `손절까지 잃는 돈 그대로 이하 ${buys[0].krw} × 0.6 vs ${k10} × 1.0`);
  assert.equal(Y.ysNote(r.pos), '🛑 학습 손절 −0.6% 적용 (기본 −1%)');
  assert.equal(Y.ysNote({ dk: { ys: { s: 0.8, s0: 1.1 } } }), '🛑 학습 손절 −0.8% (지금 −1.1%)'); assert.equal(Y.ysNote({}), '');
  // 1초 걸음: 바로 사진 추적 → 목표 → 줄 (저장)
  e.prices = { 'KRW-A': 1001 }; e.ysTick({}, 10); e.prices['KRW-A'] = 1030; e.ysTick({ 'KRW-A': { lo: 1001, hi: 1030 } }, 20);
  const rows = e.ysV().rows; assert.equal(rows.length, 1); assert.equal(rows[0].lv, 1); assert.equal(rows[0].act, 1);
  assert.equal(JSON.parse(mem.get('pt.' + Y.YS.key)).rows.length, 1, '저장');
  // 앱이 2분 넘게 쉬었던 길은 버림 (빈 구간을 시간 청산으로 적지 않음)
  e.prices['KRW-A'] = 1001; e.ysOpen({ at: 100, m: 'KRW-A', f: 'A', bid: 1000, ask: 1001, mk: 1, s0: 1, tg: 2, rt: 0.2 }); e.ysTick({}, 110); e.ysTick({}, 120); e.ysTick({}, 120 + 3 * 60e3);
  assert.equal(e.ysV().open.length, 0); assert.equal(e.ysV().rows.length, 1, '쉬었던 길은 줄 안 남김');
  // deskFast 가 걸음을 부름 · desk.js 연결
  const src = read('app/js/desk.js');
  assert.match(src, /this\.ysTick\?\.\(Pq, now\)/); assert.match(src, /\.\.\.ysMethods/);
  assert.match(src, /stopPct: ys\?\.act \? ys\.sL : sto\.stopPct/);
});

test('⑥ ⚙ 네 곳 · 💾 백업 · ☁️ 서버 보유 카드 · SW · README', () => {
  assert.equal(S.DEFAULT_SETTINGS.yjStop, 'auto');
  const f = SU.FIELDS.yjStop; assert.ok(f, 'settingsui'); assert.ok(f[1].length <= 24, f[1]); assert.ok(f[2].length <= 40, f[2]);
  assert.match(read('app/index.html'), /<select name="yjStop"><option value="auto">/);
  const ms = read('app/js/main.js');
  assert.match(ms, /f\.elements\.yjStop\.value = \['auto', 'shadow', 'off'\]\.includes\(c\.yjStop\)/);
  assert.match(ms, /c\.yjStop = \['auto', 'shadow', 'off'\]\.includes\(f\.elements\.yjStop\.value\)/);
  assert.match(ms, /ysNote\(p\)/);
  assert.ok(B.LEVER_KEYS.includes('deskStop'));
  // 서버 → 폰 보유 카드
  const p = { market: 'KRW-A', qty: 1, entry: 1000, stop: 994, target: 1024, via: 'desk', openedAt: 1, dk: { ys: { s: 0.6, s0: 1.04, a: 1 } } };
  const q = H.posOf(p); assert.deepEqual(q.ys, [0.6, 1.04, 1]);
  assert.equal(H.posOf({ ...p, dk: {} }).ys, undefined);
  const back = V.toPos(q); assert.equal(Y.ysNote(back), '🛑 학습 손절 −0.6% 적용 (기본 −1.04%)');
  assert.equal(V.toPos(H.posOf({ ...p, dk: { ys: { s: 0.8, s0: 1.1 } } })).dk.ys.a, undefined);
  assert.ok(read('app/sw.js').includes("'js/deskstop.js'"));
  const md = read('app/README.md'); assert.ok(md.indexOf('## v228.57 🛑 유진 신호별 손절 위치 학습 (그림자 → 증명 후 실전 · 손절 상한 그대로)') > 0 && md.indexOf('## v228.57 🛑') < md.indexOf('## v228.56 🔄')) // 합친 뒤: 🎯 v228.58 가 맨 위;
  // engine.js · broker.js 안 바뀜 (desk.js 에 섞음)
  assert.doesNotMatch(read('app/js/engine.js'), /deskstop/);
});

test('⑨ 🔧 v228.47 검사: 학습 손절이 기본보다 넓으면 크기 줄임 (손절까지 잃는 돈 늘지 않음) · 넓은 손절(📏)은 codeBuy 가 맞춤', async () => {
  const X0 = { name: '에이', why: 'VWAP 눌림', entry: 1000, ask: 1001, last: 1000, sp: 0.1, tg: 2.4, mkt: true, su: null, f: { A: 1, B: 1, C: 1, F: 1 }, en: 0.4, rt: 0.2 };
  fresh(); let { e, buys } = engine(); let r = await e.deskTry('KRW-A', { ...X0, stopPct: 0.5 }); assert.ok(r.pos, JSON.stringify(r));
  const k0 = buys[0].krw, s0 = buys[0].plan.stopPct; assert.equal(s0, 0.5);
  fresh(); let said; ({ e, buys, said } = engine());
  e.ysOpen({ at: 5, m: 'KRW-A', f: 'AB', bid: 1000, ask: 1001, mk: 1, s0: 0.5, sL: 1.2, tg: 2.4, rt: 0.2, act: 1 });
  r = await e.deskTry('KRW-A', { ...X0, stopPct: 1.2, ys: { s: 1.2, s0: 0.5, at: 5, a: 1 } }); assert.ok(r.pos, JSON.stringify(r));
  const kL = buys[0].krw, sL = buys[0].plan.stopPct; assert.equal(sL, 1.2);
  assert.ok(kL < k0, `크기 줄어야 ${kL} vs ${k0}`);
  assert.ok(kL * (sL + 0.2) <= k0 * (s0 + 0.2) * 1.001 + 2, `손절까지 잃는 돈 늘면 안 됨 ${kL}×${sL + 0.2} vs ${k0}×${s0 + 0.2}`);
  assert.ok(said.some(s => /🛑 학습 손절 −1\.2% \(기본 −0\.5%\)/.test(s)), said.join('\n'));
  // 그림자(a 없음)는 크기 그대로
  fresh(); ({ e, buys } = engine()); r = await e.deskTry('KRW-A', { ...X0, stopPct: 0.5, ys: { s: 1.2, s0: 0.5, at: 5 } }); assert.equal(buys[0].krw, k0);
  // desk.js: 넓은 손절은 ysK 안 곱함 (codeBuy wideK 와 두 번 안 줄임)
  assert.match(read('app/js/desk.js'), /x\.ys\?\.a && !x\.wide .*x\.ys\.s > x\.ys\.s0/);
});

test('⑩ 🔧 v228.47 검사: 학습 손절은 SCALP.stopMin(0.5) 아래로 안 감 (risk.js 가 실제로 쓰는 손절로 채점·표시)', async () => {
  const { SCALP } = await import('../../app/js/sim.js');
  assert.equal(SCALP.stopMin, 0.5);
  assert.ok(Y.ysRange(0, 1.2).every(i => G[i] >= 0.5 - 1e-9), '칸 0.5↑');
  assert.equal(G[Y.ysRange(0, 1.2)[0]], 0.5);
  // 0.4 가 가장 좋은 기록이어도 0.5
  const rows = peakRows('A', 30, 0.4);
  assert.equal(Y.ysLearn(rows, { m: 'KRW-Z', k: 'A', minD: 0, cap: 1.2 }).s, 0.5);
  fresh(); const { e } = engine(); e.ysVv = { rows, open: [], st: {} };
  const p = e.ysPlan('KRW-Z', Date.now(), { f: 'AB', s0: 1.0, cap: 1.2, minD: 0 });
  assert.ok(p.sL >= 0.5, JSON.stringify(p)); assert.equal(p.sL, 0.5);
});

test('🏁 v228.209 데스크: 목표·손절 ×1.25 · 금액 ×0.8 · 되돌린 뒤엔 예전 그대로', async () => {
  const X0 = { name: '에이', why: 'VWAP 눌림', entry: 1000, ask: 1001, last: 1000, sp: 0.1, tg: 2.4, stopPct: 0.8, mkt: true, su: null, f: { A: 1, B: 1, C: 1, F: 1 }, en: 0.4, rt: 0.2 };
  const go = async (cfg, st) => { fresh(); if (st) S.save('yjFinSt', st); const { e, buys } = engine({ cfg }); const r = await e.deskTry('KRW-A', { ...X0 }); assert.ok(r.pos, JSON.stringify(r)); return { b: buys[0], r }; };
  const a = await go({}), b = await go({ yjWide: 'on' }), wd = S.load('yjFinSt', {}).wd; assert.deepEqual([a.b.plan.stopPct, b.b.plan.stopPct], [0.8, 1]);
  assert.ok(Math.abs(b.b.krw / a.b.krw - 0.8) < 0.01, `${a.b.krw} ${b.b.krw}`); assert.deepEqual(wd, [[b.r.pos.id, 2.4, 0.8]]);
  const c = await go({ yjWide: 'on' }, { wd: [], back: { at: 1, why: 'x', tg: 1 } }); assert.equal(c.b.krw, a.b.krw); assert.equal(c.b.plan.stopPct, 0.8);
});
