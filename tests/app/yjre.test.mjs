// ↩ v228.38 유진 놓친 신호 눌림 재진입 · 📚 90일 봉으로 증명 미리 채우기 (절반 무게)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/desk.js');
const R = await import('../../app/js/deskre.js');
const BK = await import('../../app/js/book.js');
const UI = await import('../../app/js/deskui.js');
const U = await import('../../app/js/settingsui.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const kday = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);

function engine(o = {}) {
  const said = [], buys = [], logs = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, deskMode: 'auto', deskMaxOpen: 3, ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  e.log = t => logs.push(t);
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px, plan) => { buys.push({ m, krw, px, plan }); if (o.miss) { const w = o.miss.shift(); if (w) throw Object.assign(new Error(w), { makerMiss: true, nofill: true }); } return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  return { e, said, buys, logs };
}
const UP = '🎯 단계별 매수에 안 사져서 사지 않았어요 (값이 신호보다 0.20% 올라 시장가 안 함)';
const X0 = { name: '에이', why: 'VWAP 눌림', entry: 1000, ask: 1001, last: 1000, sp: 0.1, stopPct: 0.6, tg: 1.2, rt: 0.18, need: -5, mkt: true, su: null, f: { A: 1, B: 1, C: 1, F: 1 }, en: 0.4 };
const book = (ask, bid = 1000, now = Date.now(), bs = 300, as = 100) => { BK.bookPut('KRW-A', [{ bid_price: bid, ask_price: ask, bid_size: bs, ask_size: as }], now); return { units: [{ bid_price: bid, ask_price: ask, bid_size: bs, ask_size: as }], at: now }; };

test('↩ ① 값이 올라서만 못 산 이유만 기억 (다른 이유는 안 함)', () => {
  assert.equal(R.reUpMiss(UP), true);
  assert.equal(R.reUpMiss('🎯 단계별 매수에 안 사져서 사지 않았어요 (값이 신호보다 0.31% 올라 다시 안 걸음)'), true);
  assert.equal(R.reUpMiss('값이 움직임 (0.42%)'), true);
  assert.equal(R.reUpMiss('값이 움직임 (-0.42%)'), false, '내려간 쪽은 아님');
  assert.equal(R.reUpMiss('🎯 단계별 매수에 안 사져서 사지 않았어요 (값이 신호보다 -0.40% 내려 시장가 안 함)'), false);
  assert.equal(R.reUpMiss('🎯 단계별 매수에 안 사져서 사지 않았어요 (주문 직전 안 삼: 값이 신호보다 0.2% 올라)'), false, '주문 직전 관문');
  assert.equal(R.reUpMiss('🎯 단계별 매수에 안 사져서 사지 않았어요 (다시 센 기대 0.1% < 0.2%)'), false, '기대');
  for (const w of ['😴 손절 뒤 15분 쉼', '전담 데스크 보유는 3개까지', '새 매수 멈춤', '오늘 손실 한도', '이 코인 뺌 (⛔)', '🔍 다인 감사: 안 사기', '']) assert.equal(R.reUpMiss(w), false, w);
  // 🔧 v228.38 검사: 방향은 이유의 부호로만 (적을 때 매도호가로 짐작 안 함)
  assert.equal(R.reUpMiss('기다리는 사이 값이 +0.50% 움직여 사지 않았어요 (한도 0.3%)', { ask: 995, ref: 1001 }), true);
  assert.equal(R.reUpMiss('기다리는 사이 값이 -0.40% 움직여 사지 않았어요 (한도 0.3%)', { ask: 1005, ref: 1001 }), false, '내려가 놓친 뒤 튀어 올라도 안 기억');
  assert.equal(R.reUpMiss('기다리는 사이 값이 0.50% 움직여 사지 않았어요 (한도 0.3%)', { ask: 1005, ref: 1001 }), false, '부호 없으면 안 기억');
  assert.equal(R.reMake({ ...X0, re: 1 }), null, '재진입은 다시 기억 안 함 (한 번만)');
  const p = R.reMake({ ...X0, sh: { big: 1 } }, 1e6); assert.equal(p.exp, 1e6 + 10 * 60e3); assert.equal(p.x.sh, undefined); assert.equal(+p.stopPx.toFixed(6), 994);
});

test('↩ ② 다시 살 때: 신호 값 근처 · 손절 위 · 호가 차이·호가·체결·기대 · 10분 지나면 버림', () => {
  const p = R.reMake(X0, 0), ok = { now: 60e3, ask: 1000.4, bid: 1000, imb: 0.3, br: 0.6 };
  assert.equal(R.reCheck(p, ok).go, true);
  assert.equal(R.reCheck(p, { ...ok, ask: 1001 }).go, undefined, '아직 위'); assert.equal(R.reCheck(p, { ...ok, ask: 1001 }).drop, undefined);
  assert.equal(R.reCheck(p, { ...ok, now: 10 * 60e3 + 1 }).drop, true, '10분 지남');
  assert.equal(R.reCheck(p, { ...ok, ask: 994, bid: 993 }).drop, true, '손절 자리 아래');
  assert.match(R.reCheck(p, { ...ok, ask: 996, bid: 995.9 }).why, /너무 내려감/);
  assert.match(R.reCheck(p, { ...ok, ask: 1000.4, bid: 998 }).why, /호가 차이/);
  assert.match(R.reCheck(p, { ...ok, imb: -0.5 }).why, /매도 우위/);
  assert.match(R.reCheck(p, { ...ok, imb: null }).why, /모름/);
  assert.match(R.reCheck(p, { ...ok, br: 0.3 }).why, /매도 쏠림/);
  assert.match(R.reCheck(p, { ...ok, evNo: '다시 센 기대 0.1% < 0.3%' }).why, /기대/);
  assert.equal(R.deskReOf({}), 'auto'); assert.equal(R.deskReOf({ deskRe: 'off' }), 'off');
});

test('↩ ③ 엔진: 값이 올라 놓침 → 기억 → 눌리면 같은 손절·목표로 한 번 (dk.re · ↩ 표시) · 또 놓쳐도 다시 기억 안 함', async () => {
  mem.clear(); book(1001);
  const { e, buys, said } = engine({ miss: [UP] });
  let r = await e.deskTry('KRW-A', X0); assert.equal(r.miss, true); assert.ok(e.dkRe?.['KRW-A'], '기억');
  assert.equal(e.deskReTick(Date.now()), null, '아직 위 (1001 > 1000.5)'); assert.ok(e.dkRe['KRW-A']);
  const now = Date.now(); e.dkBk = { 'KRW-A': book(1000.3, 1000, now, 2e4, 1e4) };
  const tries = []; const orig = e.deskTry.bind(e); e.deskTry = async (m, x, t) => { tries.push(x); return orig(m, x, t); };
  assert.equal(e.deskReTick(now), 'KRW-A'); assert.equal(e.dkRe['KRW-A'], undefined, '한 번만');
  await new Promise(res => setTimeout(res, 30));
  assert.equal(tries.length, 1); assert.equal(tries[0].re, 1); assert.equal(tries[0].entry, 1000); assert.equal(tries[0].stopPct, 0.6); assert.equal(tries[0].tg, 1.2);
  assert.equal(buys.length, 2); const pos = e.st.positions[0]; assert.ok(pos); assert.equal(pos.dk.re, 1);
  assert.ok(said.some(s => s.includes('↩ 눌림 재진입 🎯')), said.join('\n')); assert.match(pos.thesis, /↩ 눌림 재진입/);
  assert.equal(e.deskS().days[kday(now)].rebuy, 1); assert.equal(e.deskS().days[kday(now)].remiss, 1);
  assert.equal(e.deskReTick(now + 1000), null, '두 번 안 삼');
  // 재진입이 또 값이 올라 놓쳐도 다시 기억 안 함
  mem.clear(); book(1001);
  const g = engine({ miss: [UP, UP] }); await g.e.deskTry('KRW-A', X0); const t2 = Date.now(); g.e.dkBk = { 'KRW-A': book(1000.3, 1000, t2, 2e4, 1e4) };
  g.e.deskReTick(t2); await new Promise(res => setTimeout(res, 30));
  assert.equal(g.buys.length, 2); assert.deepEqual(g.e.dkRe, {}, '두 번째 놓침은 기억 안 함');
  // 일지 표시 (엔진 한 줄)
  assert.match(read('app/js/engine.js'), /if \(pos\.dk\?\.re \|\| pos\.dk\?\.bt\) trade\.dk = \{ \.\.\.\(trade\.dk \|\| \{\}\), \.\.\.\(pos\.dk\.re \? \{ re: 1 \} : \{\}\)/);
});

test('↩ ④ 다른 이유로 못 산 신호는 기억 안 함 · 10분 지나면 버림 · ⚙ 끔 · 안전 관문 그대로 (멈춤·보유 수)', async () => {
  mem.clear(); book(1001);
  let g = engine({ miss: ['🎯 단계별 매수에 안 사져서 사지 않았어요 (다시 센 기대 0.1% < 0.3%)'] });
  await g.e.deskTry('KRW-A', X0); assert.equal(g.e.dkRe?.['KRW-A'], undefined, '기대로 못 삼');
  g = engine(); g.e.st.kill = true; await g.e.deskTry('KRW-A', X0); assert.equal(g.e.dkRe?.['KRW-A'], undefined, '멈춤');
  g = engine({ cfg: { deskRe: 'off' }, miss: [UP] }); await g.e.deskTry('KRW-A', X0); assert.equal(g.e.dkRe?.['KRW-A'], undefined, '⚙ 끔');
  // 10분 지나면 버림
  g = engine({ miss: [UP] }); await g.e.deskTry('KRW-A', X0); assert.ok(g.e.dkRe['KRW-A']);
  const t = Date.now() + 10 * 60e3 + 1000; g.e.dkBk = { 'KRW-A': book(1000.3, 1000, t, 2e4, 1e4) };
  assert.equal(g.e.deskReTick(t), null); assert.equal(g.e.dkRe['KRW-A'], undefined); assert.equal(g.buys.length, 1);
  // 눌렸어도 그새 멈춤이면 같은 deskTry 관문에서 막힘 (안 삼)
  mem.clear(); book(1001); g = engine({ miss: [UP] }); await g.e.deskTry('KRW-A', X0);
  g.e.st.kill = true; let t2 = Date.now(); g.e.dkBk = { 'KRW-A': book(1000.3, 1000, t2, 2e4, 1e4) };
  assert.equal(g.e.deskReTick(t2), 'KRW-A'); await new Promise(res => setTimeout(res, 30)); assert.equal(g.buys.length, 1, '멈춤이면 안 삼'); assert.equal(g.e.st.positions.length, 0);
  // 데스크 보유 수 다 참
  mem.clear(); book(1001); g = engine({ miss: [UP] }); await g.e.deskTry('KRW-A', X0);
  g.e.st.positions = [1, 2, 3].map(i => ({ market: `KRW-Z${i}`, via: 'desk', qty: 1, entry: 1, cost: 1e4, stop: 0.9, target: 1.1, dk: {} }));
  t2 = Date.now(); g.e.dkBk = { 'KRW-A': book(1000.3, 1000, t2, 2e4, 1e4) };
  g.e.deskReTick(t2); await new Promise(res => setTimeout(res, 30)); assert.equal(g.buys.length, 1, '보유 3개면 안 삼');
  // 새 신호가 나면 예전 기억은 버림 (deskEval)
  assert.match(read('app/js/desk.js'), /delete \(this\.dkRe \|\|= \{\}\)\[m\]; \/\/ ↩ 새 신호/);
});

// 5분봉 만들기 (오르내림 + 작은 추세)
function bars(n, seed = 1) {
  let x = seed; const rnd = () => ((x = (x * 16807) % 2147483647) / 2147483647);
  const t = new Float64Array(n), o = new Float64Array(n), h = new Float64Array(n), l = new Float64Array(n), c = new Float64Array(n); let p = 1000;
  for (let i = 0; i < n; i++) { t[i] = 28e6 + i * 5; o[i] = p; const d = (rnd() - 0.48) * 6 + Math.sin(i / 9) * 2; p = Math.max(10, p + d); c[i] = p; h[i] = Math.max(o[i], c[i]) + rnd() * 2; l[i] = Math.min(o[i], c[i]) - rnd() * 2; }
  return { n, t, o, h, l, c, u: 5 };
}

test('📚 ① 봉 다시 돌리기: 앞을 안 봄 (닫힌 봉까지만 · 앞부분 결과는 뒤 봉이 바뀌어도 같음) · 비용 왕복', () => {
  const S = bars(3000), all = R.btRows(S, { rt: 0.18 });
  assert.ok(all.length > 50, `${all.length}`);
  const cut = (S.t[1500] + 5) * 60e3, part = R.btRows(S, { rt: 0.18, end: cut });
  assert.ok(part.length > 10); assert.deepEqual(part, all.slice(0, part.length), '앞부분 같음');
  assert.ok(part.every(r => r.t < cut));
  const S2 = bars(3000); for (let i = 1501; i < 3000; i++) { S2.h[i] *= 3; S2.l[i] *= 0.2; S2.c[i] *= 1.5; S2.o[i] *= 1.5; }
  assert.deepEqual(R.btRows(S2, { rt: 0.18, end: cut }), part, '뒤 봉을 바꿔도 같음');
  assert.equal(R.btCost({ feePct: 0.04, slippagePct: 0.05 }), 0.18); assert.equal(R.btCost({ feePct: 0.04, slippagePct: 0.05 }, 0.25), 0.25);
  const hi = R.btRows(S, { rt: 0.5 }); assert.ok(R.btStat(hi).m < R.btStat(all).m, '비용 크면 평균 작음');
  assert.deepEqual(R.btRows({ n: 10 }, {}), []);
});

test('📚 ② 절반 무게 · 기준의 절반까지 · 풀 평균 쪽으로 줄임 · 진짜 손해면 안 씀', () => {
  assert.equal(R.btCredit({ own: { n: 0 }, bt: { n: 10, m: 0.3 } }).nb, 5, '봉 10줄 = 5줄');
  assert.equal(R.btCredit({ own: { n: 0 }, bt: { n: 1000, m: 0.3 } }).nb, 15, '많아도 30의 절반 15');
  assert.equal(R.btCredit({ own: { n: 0 }, bt: { n: 1000, m: 0.3 } }).ok, false, '봉만으로는 증명 안 됨');
  const ok = R.btCredit({ own: { n: 15, m: 0.1, t: 1 }, bt: { n: 40, m: 0.2 } });
  assert.equal(ok.ok, true); assert.equal(ok.nb, 15); assert.equal(ok.n, 30); assert.equal(ok.s, +((15 * 0.1 + 15 * 0.2) / 50).toFixed(3)); assert.match(ok.why, /bt/);
  assert.equal(R.btCredit({ own: { n: 14, m: 0.1 }, bt: { n: 40, m: 0.2 } }).ok, false, '14 + 15 < 30');
  assert.equal(R.btCredit({ own: { n: 20, m: -0.05, t: -0.5 }, bt: { n: 400, m: 0.5 } }).ok, false, '진짜 기록 손해면 봉 증명 안 씀');
  assert.equal(R.btCredit({ own: { n: 20, m: 0.1 }, bt: { n: 400, m: 0.5 }, liveSum: -0.3 }).ok, false, '실전 손해면 안 씀');
  assert.equal(R.btCredit({ own: { n: 20, m: 0.1 }, bt: { n: 400, m: -0.1 } }).ok, false, '봉 평균 ≤ 0');
  assert.equal(R.btCredit({ own: { n: 20, m: 0.05 }, bt: { n: 400, m: 0.05 }, pm: -1 }).ok, false, '풀 평균 쪽으로 줄이면 < 0');
});

const now0 = Date.now();
const badB = Array.from({ length: 40 }, (_, i) => ({ m: 'KRW-B', t: now0 - 3 * 86400e3 + i * 40 * 60e3, net: i % 2 ? -0.1 : -0.5 }));
const goodA = Array.from({ length: 16 }, (_, i) => ({ m: 'KRW-A', t: now0 - 2 * 86400e3 + i * 40 * 60e3, net: i % 3 ? 0.2 : 0.05 }));
test('📚 ③ 증명: 데스크 전체 ⛔ 로 꺼진 코인만 봉 증명으로 🟢 (bt) · 코인 자기 ⛔ 는 그대로 · 표시', () => {
  const rows = [...badB, ...goodA], bt = { n: 60, m: 0.15, pm: 0 };
  assert.equal(D.coinProof(rows, 'KRW-A').live, false);
  const p = D.coinProof(rows, 'KRW-A', null, 0, bt); assert.equal(p.live, true); assert.equal(p.bt, 1); assert.match(p.why, /📚 bt/);
  assert.equal(D.coinProof(rows, 'KRW-B', null, 0, { n: 999, m: 1, pm: 0 }).live, false, '자기 ⛔ 는 봉으로 못 살림');
  assert.equal(D.coinProof(goodA, 'KRW-A', null, 0, bt).bt, undefined, '원래 🟢 이면 bt 표시 없음');
  // btCtx: ⚙ 끔 · 3일 끔 · 오래됨 · 실전 손해
  const ds = { bt: { 'KRW-A': { at: now0, n: 60, m: 0.15 } }, pm: 0, coins: ['KRW-A'] };
  assert.ok(R.btCtx({ ds, m: 'KRW-A', now: now0 }));
  assert.equal(R.btCtx({ cfg: { deskBt: 'off' }, ds, m: 'KRW-A', now: now0 }), null);
  assert.equal(R.btCtx({ ds: { ...ds, btOff: { until: now0 + 1 } }, m: 'KRW-A', now: now0 }), null);
  assert.equal(R.btCtx({ ds, m: 'KRW-A', now: now0 + 8 * 86400e3 }), null);
  const lose = [1, 2, 3].map(i => ({ via: 'desk', market: 'KRW-A', pct: -0.4, mode: 'live', at: new Date(now0 - i * 6e4).toISOString() }));
  const c = R.btCtx({ cfg: { mode: 'live' }, ds, m: 'KRW-A', now: now0, trades: lose }); assert.equal(c.liveSum, -1.2);
  assert.equal(D.coinProof(rows, 'KRW-A', null, 0, c).live, false, '실전이 손해면 봉 증명 안 씀');
  // 📋 표시
  mem.clear(); S.save(D.DK.key, { rows, open: [] });
  const st = UI.coinStateOf('KRW-A', { cfg: { deskMode: 'auto', mode: 'live' }, v: { rows }, trades: [], now: now0, ds });
  assert.match(st.t, /🟢 실전 · 절반 0\/20 · bt 15/);
  assert.match(D.deskBoardText({ deskMode: 'auto' }, { ...ds, days: {} }, { rows }, []), /🟢 실전 1 · bt 1/);
});

const bt15 = (pnl, i, o = {}) => ({ via: 'desk', market: 'KRW-A', mode: 'live', at: new Date(1.7e12 + i * 60e3).toISOString(), pnl, pct: pnl / 1000, dk: { bt: 1 }, ...o });
test('📚 ④ 자동 되돌리기: 봉 증명 매수 최근 15번 합 < 0 → 3일 끔 (한 번 말함) · 6시간에 한 번만 다시 셈', () => {
  const ds = {}, cfg = { mode: 'live' }, tr = Array.from({ length: 14 }, (_, i) => bt15(-100, i));
  assert.equal(R.btTick(ds, cfg, tr, 2e12).live, true, '14번은 아직');
  tr.push(bt15(-100, 14), bt15(9e3, 15, { dk: {} }));
  let r = R.btTick(ds, cfg, tr, 2e12); assert.equal(r.live, false); assert.match(r.say, /봉 증명을 3일 안 씁니다/);
  assert.equal(ds.btOff.until, 2e12 + 3 * 86400e3);
  assert.equal(R.btTick(ds, cfg, tr, 2e12 + 1).say, '', '한 번만');
  r = R.btTick(ds, cfg, tr, 2e12 + 3 * 86400e3); assert.equal(r.live, true); assert.equal(ds.btFrom, 2e12 + 3 * 86400e3);
  // 엔진: 말 한 번 · 저장
  mem.clear(); S.save('journal', tr); const { e, said } = engine();
  assert.equal(e.deskBtLive(3e12).live, false); e.dkBz = null; e.deskBtLive(3e12 + 1);
  assert.equal(said.filter(s => /봉 증명을 3일/.test(s)).length, 1); assert.ok(D.dsLoad().btOff);
  // 6시간에 한 번 (성격 계산 때 받은 봉 그대로)
  mem.clear(); const g = engine(); g.e.dkS = { coins: ['KRW-A'], pins: [], prof: {}, days: {}, cand: [], hist: [], pm: 0 };
  const Sx = bars(3000), t0 = (Sx.t[2999] + 10) * 60e3;
  const a = g.e.deskBtCalc('KRW-A', Sx, { sK: 1, tK: 2 }, t0, 0.18); assert.ok(a.n > 10); assert.equal(a.at, t0);
  assert.equal(g.e.deskBtCalc('KRW-A', Sx, { sK: 1, tK: 2 }, t0 + 3600e3, 0.18).at, t0, '6시간 안엔 다시 안 셈');
  assert.equal(g.e.deskBtCalc('KRW-A', Sx, { sK: 1, tK: 2 }, t0 + 6 * 3600e3, 0.18).at, t0 + 6 * 3600e3);
  assert.match(read('app/js/desk.js'), /if \(S\?\.n\) this\.deskBtCalc\(m, S, p, now, rt\)/);
});

test('⚙ 설정 네 곳 · 📋 · README · sw', () => {
  assert.equal(S.DEFAULT_SETTINGS.deskRe, 'auto'); assert.equal(S.DEFAULT_SETTINGS.deskBt, 'auto');
  const html = read('app/index.html'); assert.match(html, /<select name="deskRe"><option value="auto">/); assert.match(html, /<select name="deskBt"><option value="auto">/);
  const main = read('app/js/main.js');
  for (const k of ['deskRe', 'deskBt']) { assert.match(main, new RegExp(`c\\.${k} = f\\.elements\\.${k}\\.value === 'off' \\? 'off' : 'auto'`)); assert.match(main, new RegExp(`f\\.elements\\.${k}\\.value = c\\.${k} === 'off'`)); }
  assert.match(read('app/js/settingsui.js'), /deskRe: \['proof', '↩ 유진 눌림 재진입'/); assert.match(read('app/js/settingsui.js'), /deskBt: \['proof', '📚 유진 90일 봉 증명'/);
  assert.ok(read('app/sw.js').includes("'js/deskre.js'"));
  assert.match(read('app/README.md'), /^## v228\.42 ↩ 유진 놓친 신호 눌림 재진입 · 📚 90일 봉으로 증명 미리 채우기/m);
  const card = UI.deskCardHtml({ cfg: { deskMode: 'auto', mode: 'live' }, ds: { coins: [], days: {}, bt: {} }, v: { rows: [] }, trades: [] });
  assert.match(card, /↩ 눌림 재진입: 켬/); assert.match(card, /📚 bt 봉 증명: 켬/);
  assert.ok(U);
});

test('🔧 v228.38 검사: ↩ _moved 이유에 방향 부호 · 📚 고른 손절/목표면 뒤 30% 줄만', async () => {
  const { Broker } = await import('../../app/js/broker.js');
  const b = new Broker({}, { approvalMaxMovePct: 0.3 });
  const up = b._moved(1000, 1005, {}), dn = b._moved(1000, 995, {});
  assert.match(up, /값이 \+0\.50% 움직여/); assert.match(dn, /값이 -0\.50% 움직여/);
  assert.equal(R.reUpMiss(up), true); assert.equal(R.reUpMiss(dn, { ask: 1010, ref: 1000 }), false);
  assert.equal(b._moved(1000, 1001, {}), '');
  // 📚 deskProfile 이 앞 70% 끝(cut)을 줌 · 고른 배수면 그 뒤 줄만 셈 · 기본 배수면 전체
  const Sx = bars(3000), t0 = (Sx.t[2999] + 10) * 60e3;
  const p = await D.deskProfile(Sx, { rt: 0.18 }); assert.ok(Number.isFinite(p.cut));
  const mk = () => { mem.clear(); const g = engine(); g.e.dkS = { coins: ['KRW-A'], pins: [], prof: {}, days: {}, cand: [], hist: [], pm: 0 }; return g.e; };
  const all = R.btRows(Sx, { sK: 1.2, tK: 2.5, rt: 0.18, cap: 1.2, end: t0 }), cut = all[Math.floor(all.length * 0.5)].t;
  const a = mk().deskBtCalc('KRW-A', Sx, { sK: 1.2, tK: 2.5, cut }, t0, 0.18);
  assert.equal(a.rows, all.filter(r => r.t > cut).length); assert.ok(a.rows < all.length);
  const d = mk().deskBtCalc('KRW-A', Sx, { sK: D.DK.s0, tK: D.DK.t0, cut }, t0, 0.18);
  assert.equal(d.rows, R.btRows(Sx, { sK: D.DK.s0, tK: D.DK.t0, rt: 0.18, cap: 1.2, end: t0 }).length, '기본 배수는 고른 게 아님 → 전체');
  const n = mk().deskBtCalc('KRW-A', Sx, { sK: 1.2, tK: 2.5 }, t0, 0.18);
  assert.equal(n.rows, R.btRows(Sx, { sK: D.DK.s0, tK: D.DK.t0, rt: 0.18, cap: 1.2, end: t0 }).length, '끝 모르면 기본 배수');
});
