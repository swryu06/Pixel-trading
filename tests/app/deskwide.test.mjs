// 📏 유진 손절 폭 상한 ATR 맞춤 (clamp(1.2, 2.5×ATR5m%, 2.5) · 손실 한도 안 · 크기 ×1.2÷손절% · dk.wide · 최근 15번 합 < 0 → 3일 1.2%)
// 🎯 유진 데스크 동시 보유 3 → 5 (⚙ deskMaxOpen · 예전 기본 3 이면 5 로 한 번 옮김)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/desk.js');
const W = await import('../../app/js/deskwide.js');
const BK = await import('../../app/js/book.js');
const LV = await import('../../app/js/levers.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

function engine(o = {}) {
  const said = [], buys = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, deskMode: 'auto', deskMaxOpen: 3, maxLossPct: 2.5, ...o.cfg });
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
const X0 = { name: '에이', why: 'VWAP 눌림', entry: 1000, ask: 1001, last: 1000, sp: 0.1, tg: 2.4, mkt: true, su: null, f: { A: 1, B: 1, C: 1, F: 1 }, en: 0.4 };

test('① 상한 = clamp(1.2, 2.5×ATR, 2.5) · 손실 한도보다 안 넓힘 · 크기 배수 1.2÷손절 · 잃는 돈 같음', () => {
  assert.deepEqual([W.DW.base, W.DW.max, W.DW.atrK, W.DW.n], [1.2, 2.5, 2.5, 15]);
  assert.equal(W.wideCap(0.3), 1.2, 'ATR 작으면 1.2'); assert.equal(W.wideCap(0.6), 1.5); assert.equal(W.wideCap(0.8), 2); assert.equal(W.wideCap(2), 2.5, '최대 2.5');
  assert.equal(W.wideCap(null), 1.2, 'ATR 모르면 1.2');
  assert.equal(W.wideCap(0.8, 1.5), 1.5, '손실 한도 1.5 면 1.5 까지만'); assert.equal(W.wideCap(0.8, 1.0), 1.0, '한도가 1.2 보다 작으면 한도 (예전처럼)');
  assert.equal(W.wideK(1.0), 1); assert.equal(W.wideK(1.2), 1); assert.equal(W.wideK(2.4), 0.5); assert.equal(W.wideK(1.5), 0.8);
  for (const s of [1.21, 1.37, 1.5, 1.8, 2.0, 2.33, 2.5]) {
    const k = W.wideK(s); assert.ok(k <= 1.2 / s + 1e-9, `${s}: 내림`);
    assert.ok(W.stopLossKRW(100000, s) <= 100000 * 1.2 / 100 + 1e-9, `${s}: 손절까지 잃는 돈 ≤ 같은 크기 1.2% 손절`);
    assert.ok(W.stopLossKRW(100000, s) >= 100000 * 1.2 / 100 - 100000 * s / 100 * 0.001 - 1e-9, `${s}: 거의 같음`);
  }
  assert.equal(W.deskWideOf({}), 'auto'); assert.equal(W.deskWideOf({ deskWide: 'off' }), 'off'); assert.equal(W.deskWideOf({ deskWide: 'x' }), 'auto');
});

test('② codeBuy: 넓은 손절은 크기 ×1.2÷손절 · 손절선 그대로 · dk.wide · 손실 한도 넘으면 안 삼 · 표시 없으면 예전처럼 안 삼', async () => {
  // 같은 신호 1.2% 손절 (보통) 크기
  fresh(); let { e, buys } = engine(); let r = await e.deskTry('KRW-A', { ...X0, stopPct: 1.2 }); assert.ok(r.pos, JSON.stringify(r)); const k12 = buys[0].krw;
  assert.equal(r.pos.dk.wide, undefined);
  // 2.0% 손절 · 상한 2.5 표시 → 크기 ×0.6 · 손절 −2%
  fresh(); let said; ({ e, buys, said } = engine()); r = await e.deskTry('KRW-A', { ...X0, stopPct: 2, wide: 2.5, cap: 2.5 }); assert.ok(r.pos, JSON.stringify(r));
  const kw = buys[0].krw; assert.ok(Math.abs(kw - Math.floor(k12 * 0.3)) <= 2, `${kw} vs ${k12} × 0.5 × 0.6 (새 길 반 크기)`);
  assert.equal(buys[0].plan.stopPct, 2); assert.ok(Math.abs(r.pos.stop - 1000 * 0.98) < 1e-6, String(r.pos.stop));
  assert.equal(r.pos.dk.wide, 1);
  assert.ok(kw * 2 / 100 <= k12 * 1.2 / 100 + 1e-6, '손절까지 잃는 돈 ≤ 같은 크기 1.2% 손절');
  const rt = (0.04 + 0.05) * 2; assert.ok(kw * (2 + rt) / 100 <= k12 * (1.2 + rt) / 100 + 1e-6, '비용까지 넣어도 ≤');
  assert.ok(said.some(s => /📏 손절 −2% \(ATR 맞춤\) → 크기 ×0\.5×0\.6/.test(s)), said.join('\n'));
  // 표시 없으면 예전처럼 1.2% 넘으면 안 삼
  fresh(); ({ e, buys } = engine()); r = await e.deskTry('KRW-A', { ...X0, stopPct: 2 }); assert.equal(r.no, '손실 한도'); assert.equal(buys.length, 0);
  // 손실 한도(⚙ maxLossPct 1.5) 보다는 안 넓힘
  fresh(); ({ e, buys } = engine({ cfg: { maxLossPct: 1.5 } })); r = await e.deskTry('KRW-A', { ...X0, stopPct: 2, wide: 2.5, cap: 2.5 }); assert.equal(r.no, '손실 한도'); assert.equal(buys.length, 0);
  fresh(); ({ e, buys } = engine({ cfg: { maxLossPct: 1.5 } })); r = await e.deskTry('KRW-A', { ...X0, stopPct: 1.5, wide: 2.5, cap: 2.5 }); assert.ok(r.pos); assert.equal(buys[0].plan.stopPct, 1.5);
  assert.ok(Math.abs(buys[0].krw - Math.floor(k12 * 0.4)) <= 2);
  // 다른 길(via)은 wide 를 줘도 안 넓힘
  fresh(); ({ e, buys } = engine()); r = await e.codeBuy({ m: 'KRW-A', px: 1000, stopPct: 2, targetPct: 3, via: 'reentry', wide: 2.5 }); assert.ok(r.no); assert.equal(buys.length, 0);
  // ⚙ 끔 (또는 자동 되돌림) 이면 주문 바로 전에 막음
  fresh(); ({ e, buys } = engine({ cfg: { deskWide: 'off' } })); r = await e.deskTry('KRW-A', { ...X0, stopPct: 2, wide: 2.5, cap: 2.5 }); assert.match(r.no, /넓은 손절 끔/); assert.equal(buys.length, 0);
  assert.match(read('app/js/engine.js'), /if \(pos\.dk\?\.wide\) trade\.dk = \{ \.\.\.\(trade\.dk \|\| \{\}\), wide: 1 \}/);
});

// 데스크 평가: 손절 자리(5분 저점) −1.8% · ATR 0.8 → 상한 2.0
function evalOnce({ cfg = {}, atr = 0.8, sK = 2, swing = 982, hook = null } = {}) {
  fresh();
  const { e, said } = engine({ cfg }), now = Date.now(), tries = [];
  e.dkS = { coins: ['KRW-A'], pins: [], prof: { 'KRW-A': { atrPct: atr, sK, tK: 3, p: 0.9, pn: 400, bad: [] } }, days: {}, cand: [], hist: [], selAt: now, pm: 0 };
  e.prices = { 'KRW-A': 1000.5, 'KRW-BTC': 1.001e8 }; e.dkBtc = [{ t: now - 5 * 60e3, p: 1e8 }];
  e.dkFl = { 'KRW-A': [{ t: now - 5e3, v: 5e6, b: 1, p: 1001 }] };
  e.dkBk = { 'KRW-A': { units: [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], at: now } };
  e.deskTry = async (m, x) => { tries.push(x); return {}; }; e.deskAudit = async () => null;
  e.dkC = { 'KRW-A': { A: { id: 'bo', ev: 0.3, at: now, px: 1001 }, D: { ok: true, e5: false }, DAt: now - 60e3, swing } };
  if (hook) hook(e, now);
  const r = e.deskEval('KRW-A', now);
  return { e, r, tries, said, v: e.deskL() };
}
test('③ 데스크 평가: 1.2% 넘는 손절 자리 → ATR 상한 안이면 실전 (wide · 그림자 wd) · ⚙ 끔·ATR 작음·상한 밖이면 예전처럼 안 삼', () => {
  let o = evalOnce();
  assert.equal(o.tries.length, 1, JSON.stringify(o.r)); const x = o.tries[0];
  assert.ok(x.stopPct > 1.2 && x.stopPct <= 2, String(x.stopPct)); assert.equal(x.wide, 2); assert.equal(x.cap, 2);
  assert.equal(o.v.open.length, 1); assert.equal(o.v.open[0].wd, 1);
  o = evalOnce({ cfg: { deskWide: 'off' } }); assert.equal(o.tries.length, 0, '⚙ 끔 = 예전 1.2%'); assert.equal(o.v.open.length, 0);
  o = evalOnce({ atr: 0.4 }); assert.equal(o.tries.length, 0, 'ATR 0.4 → 상한 1.2');
  o = evalOnce({ swing: 970 }); assert.equal(o.tries.length, 0, '−3% 는 상한 2.0 밖');
  o = evalOnce({ cfg: { maxLossPct: 1.5 } }); assert.equal(o.tries.length, 0, '손실 한도 1.5 < 손절 1.8');
  // 1.2% 안 손절은 하나도 안 바뀜 (wide 표시 없음)
  o = evalOnce({ swing: 990, atr: 1, sK: 1 }); assert.equal(o.tries.length, 1); assert.ok(o.tries[0].stopPct <= 1.2); assert.equal(o.tries[0].wide, undefined); assert.equal(o.v.open[0].wd, undefined);
  // 넓은 손절 그림자 줄은 코인 증명·⛔·데스크 전체 판정에 안 셈
  const bad = Array.from({ length: 40 }, (_, i) => ({ m: 'KRW-A', t: 1e12 + i * 3600e3, net: -0.5 + (i % 2) * 0.1, wd: 1 }));
  assert.equal(D.coinProof(bad, 'KRW-A').live, true); assert.equal(D.coinProof(bad.map(r => ({ ...r, wd: undefined })), 'KRW-A').live, false);
  assert.equal(D.deskPooled(bad, { now: 1e12 + 40 * 3600e3 }).n, 0);
});

const tw = (pnl, i, o = {}) => ({ via: 'desk', market: 'KRW-A', mode: 'live', at: new Date(1.7e12 + i * 60e3).toISOString(), pnl, pct: pnl / 1000, dk: { wide: 1 }, ...o });
test('④ 자동 되돌리기: 최근 넓은 손절 15번 합 < 0 → 3일 1.2% 고정 (한 번 말함 · 저장 · 불빛 · 📋) → 3일 뒤 다시', () => {
  const cfg = { mode: 'live' }, ds = {};
  const tr = Array.from({ length: 14 }, (_, i) => tw(-100, i));
  let r = W.wideTick(ds, cfg, tr, 2e12); assert.equal(r.live, true, '14번은 아직');
  tr.push(tw(-100, 14), tw(9000, 15, { dk: {} }) /* 넓은 손절 아닌 매수는 안 셈 */, tw(-9e3, 16, { mode: 'dry' }));
  r = W.wideTick(ds, cfg, tr, 2e12); assert.equal(r.live, false); assert.match(r.say, /넓은 손절\(ATR 맞춤\) 최근 15번 합계 −1,500원이라 3일 동안 손절 폭 상한 1.2% 고정/);
  assert.deepEqual(ds.wide.off, { at: 2e12, until: 2e12 + 3 * 86400e3, sum: -1500, n: 15 });
  r = W.wideTick(ds, cfg, tr, 2e12 + 1); assert.equal(r.say, '', '한 번만');
  r = W.wideTick(ds, cfg, tr, 2e12 + 3 * 86400e3); assert.equal(r.live, true); assert.match(r.say, /3일 쉼 끝/);
  assert.equal(W.wideTick(ds, cfg, tr, 2e12 + 3 * 86400e3 + 1).live, true, '예전 손실은 다시 안 셈');
  assert.equal(W.wideTick({}, cfg, Array.from({ length: 15 }, (_, i) => tw(i ? -100 : 1500, i)), 2e12).live, true, '합 ≥ 0');
  assert.equal(W.wideTick({}, { deskWide: 'off' }, [], 2e12).live, false);
  // 엔진: 저장 · 말 한 번 · 평가도 1.2% 로 · 불빛
  mem.clear(); let { e, said } = engine(); S.save('journal', tr);
  assert.equal(e.deskWideLive(3e12).live, false); assert.equal(said.filter(s => /1\.2% 고정으로 돌아갑니다/.test(s)).length, 1);
  assert.ok(D.dsLoad().wide?.off, '저장됨'); e.deskWideLive(3e12 + 1, true); assert.equal(said.filter(s => /고정으로 돌아갑니다/.test(s)).length, 1);
  assert.equal(e.deskWideCap(0.8, 3e12 + 2), 0, '되돌린 동안 넓히지 않음');
  const o = evalOnce({ hook: e2 => { S.save('journal', tr); e2.dkWz = null; } }); assert.equal(o.tries.length, 0, '되돌린 뒤 평가도 1.2%');
  const base = { now: 1e6, running: true, deskMode: 'auto', mode: 'live', phase: 'trade', beatAt: 1e6, tickAt: 1e6, coins: 15, autoBuy: true, dataFresh: true, liveN: 15 };
  assert.match(D.deskLight({ ...base, wideNo: '📏 넓은 손절 … 1.2% 고정' }).t, /📏 넓은 손절/);
  // 📋 장치 현황판 줄
  S.save('deskSt', { ...D.dsLoad(), wide: { off: { at: Date.now(), until: Date.now() + 86400e3, sum: -1500, n: 15 } } });
  const row = LV.leverRows({ mode: 'live' }).find(x => x.key === 'deskWide');
  assert.equal(row.kind, 'buy-more'); assert.equal(row.on, false); assert.match(row.sub, /1\.2% 고정/);
});

test('⑤ 데스크 동시 보유 3 → 5: 기본 · 막힘 · 예전 기본 3 만 옮김 (한 번 알림) · 백업도 같은 규칙', () => {
  assert.equal(D.DK.maxOpen, 10); assert.equal(D.deskMaxOf({}), 10); assert.equal(D.deskMaxOf({ deskMaxOpen: 3 }), 3); assert.equal(S.DEFAULT_SETTINGS.deskMaxOpen, 10); // 📦 v228.68 기본 10
  assert.deepEqual(S.desk5Fix({ deskMaxOpen: 3 }), { deskMaxOpen: 5, desk5Say: 1, desk5V: 1 });
  assert.deepEqual(S.desk5Fix({}), { deskMaxOpen: 5, desk5V: 1 });
  assert.deepEqual(S.desk5Fix({ deskMaxOpen: 2 }), { deskMaxOpen: 2, desk5V: 1 }, '직접 고른 2 는 그대로');
  assert.deepEqual(S.desk5Fix({ deskMaxOpen: 4 }), { deskMaxOpen: 4, desk5V: 1 });
  mem.clear(); mem.set('pt.settings', JSON.stringify({ deskMaxOpen: 3 })); assert.equal(S.desk5(), 5); assert.equal(JSON.parse(mem.get('pt.settings')).desk5Say, 1);
  mem.set('pt.settings', JSON.stringify({ deskMaxOpen: 3, desk5V: 1 })); assert.equal(S.desk5(), 0, '옮긴 뒤 다시 3 을 고르면 그대로'); assert.equal(JSON.parse(mem.get('pt.settings')).deskMaxOpen, 3);
  // 엔진: 데스크 보유 9개면 아직 삼 · 10개면 막음 (📦 v228.68 기본 10)
  mem.clear(); const { e } = engine({ cfg: { deskMaxOpen: undefined } }); delete e.cfg.deskMaxOpen;
  e.dkS = { coins: ['KRW-A'], pins: [], prof: {}, days: {}, cand: [], hist: [], pm: 0 };
  const P = n => Array.from({ length: n }, (_, i) => ({ market: `KRW-Z${i}`, via: 'desk', qty: 1, entry: 1, stop: 0.9 }));
  e.st.positions = P(9); assert.doesNotMatch(e.deskNo('KRW-A', Date.now()) || '', /보유는/);
  e.st.positions = P(10); assert.match(e.deskNo('KRW-A', Date.now()), /보유는 10개까지/);
  // ⚙ · 알림 · 백업
  assert.match(read('app/index.html'), /<option value="10">10개 \(추천\)<\/option>/);
  assert.match(read('app/index.html'), /<select name="deskWide"><option value="auto">/);
  assert.equal(S.DEFAULT_SETTINGS.deskWide, 'auto');
  assert.match(read('app/js/main.js'), /c\.deskWide = f\.elements\.deskWide\.value === 'off' \? 'off' : 'auto'/);
  assert.match(read('app/js/main.js'), /engine\.cfg\?\.desk5Say\) \{ ui\.say\('DESK', S\.DESK5_SAY\)/);
  assert.match(read('app/js/backup.js'), /if \(!\(o\.desk5V >= 1\)\) desk5Fix\(o\)/);
  assert.ok(read('app/sw.js').includes("'js/deskwide.js'"));
  assert.match(read('app/README.md'), /📏 v228\.\d+: 유진 손절 폭 ATR 맞춤/);
});

test('⑥ 고침: 새 길 반 크기 · 하루 6번 (막음·셈·돌려줌·불빛·📋) · 끝난 그림자 줄 wd · 고르기·적중률에 넓은 줄 안 섞음 · 새 폰 desk5V', async () => {
  assert.equal(W.DW.half, 0.5); assert.equal(W.DW.day, 6);
  // 하루 6번: 다 쓰면 주문 바로 전에 막음 · 평가 상한도 1.2% 로
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  fresh(); S.save('deskSt', { ...D.dsLoad(), days: { [today]: { sig: 0, sh: 0, buy: 0, wbuy: 6 } } });
  let { e, buys } = engine(); let r = await e.deskTry('KRW-A', { ...X0, stopPct: 2, wide: 2.5, cap: 2.5 });
  assert.match(r.no, /넓은 손절 매수 6번 다 씀/); assert.equal(buys.length, 0);
  assert.equal(e.deskWideCap(0.8), 0, '6번 다 쓰면 넓히지 않음');
  assert.equal(W.wideCapNo(D.dsLoad()), '오늘 📏 넓은 손절 매수 6번 다 씀 (1.2% 고정)');
  const base = { now: 1e6, running: true, deskMode: 'auto', mode: 'live', phase: 'trade', beatAt: 1e6, tickAt: 1e6, coins: 15, autoBuy: true, dataFresh: true, liveN: 15 };
  assert.match(D.deskLight({ ...base, wideNo: W.wideCapNo(D.dsLoad()) }).t, /6번 다 씀/);
  assert.match(LV.leverRows({ mode: 'live' }).find(x => x.key === 'deskWide').sub, /오늘 6\/6번 \(×0\.5\)/);
  // 산 넓은 손절은 하루 수에 셈 · 안 사졌으면 돌려줌
  fresh(); ({ e, buys } = engine()); r = await e.deskTry('KRW-A', { ...X0, stopPct: 2, wide: 2.5, cap: 2.5 }); assert.ok(r.pos, JSON.stringify(r));
  assert.equal(W.wideDayN(D.dsLoad()), 1);
  const undo = e.deskWideBump(); assert.equal(W.wideDayN(D.dsLoad()), 2); undo(); assert.equal(W.wideDayN(D.dsLoad()), 1);
  // 보통(1.2%) 매수는 안 셈
  fresh(); ({ e, buys } = engine()); r = await e.deskTry('KRW-A', { ...X0, stopPct: 1.2 }); assert.ok(r.pos); assert.equal(W.wideDayN(D.dsLoad()), 0);
  // 끝난 넓은 손절 그림자 줄에도 wd (그래야 증명·⛔·🧪 전체 판정에서 빠짐)
  const o = evalOnce(); assert.equal(o.v.open[0].wd, 1);
  const t0 = Date.now(); o.e.deskRO = () => false; o.e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: o.e.st.day.date, min: 1100 } });
  o.e.dkPx = {}; o.e.prices = { ...o.e.prices, 'KRW-A': 1000.5 }; try { o.e.deskFast(t0 + 1000); } catch { /* 다른 일은 상관없음 */ }
  o.e.prices['KRW-A'] = 900; try { o.e.deskFast(t0 + 2000); } catch { /* 다른 일은 상관없음 */ }
  const done = o.e.deskL().rows.filter(x => x.m === 'KRW-A' && x.why === 'stop'); assert.equal(done.length, 1, JSON.stringify(o.e.deskL().open)); assert.equal(done[0].wd, 1);
  // 고르기 증거(coinEvidence → 고르기·시험 점수): 넓은 그림자 줄 · 넓은 실전 거래 안 섞음
  const rows = [{ m: 'KRW-A', net: 0.5, t: 1 }, { m: 'KRW-A', net: -2.4, t: 2, wd: 1 }];
  const trs = [{ via: 'desk', market: 'KRW-A', pct: 1, mode: 'live' }, { via: 'desk', market: 'KRW-A', pct: -2.5, mode: 'live', dk: { wide: 1 } }];
  assert.deepEqual(D.coinEvidence('KRW-A', rows, trs), D.coinEvidence('KRW-A', rows.slice(0, 1), trs.slice(0, 1)));
  // 적중률·기대 (보통 1.2% 신호): 넓은 그림자 줄이 있어도 기대값 그대로
  const en0 = evalOnce({ swing: 990, atr: 1, sK: 1 }).tries[0]?.en;
  const enW = evalOnce({ swing: 990, atr: 1, sK: 1, hook: e2 => { e2.deskL().rows.push(...Array.from({ length: 30 }, (_, i) => ({ m: 'KRW-A', t: Date.now() - 86400e3 + i * 60e3, net: 2, fill: 1, win: 1, why: 'target', f: 'AB', mk: 1, wd: 1 }))); } }).tries[0]?.en;
  assert.ok(fin(en0)); assert.equal(enW, en0, '넓은 줄이 1.2% 신호 기대를 안 올림');
  assert.match(read('app/js/desk.js'), /rows\.filter\(r => r\.m === m && !r\.wd \/\* 📏 \*\/\)/, '다시 걸기·시장가 따라 사기 기대도 같게');
  // 새로 설치한 폰: desk5V 가 기본값에 있어 직접 고른 3 을 다음 부팅에 안 바꿈
  assert.equal(S.DEFAULT_SETTINGS.desk5V, 1);
});
const fin = Number.isFinite;
