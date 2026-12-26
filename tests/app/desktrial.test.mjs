// 🟡 유진 시험 매수: 🟢 아닌 코인(데스크 전체 ⛔ 등)도 손해 아님 + 줄인 점수 > 0 이면 ×0.5 실전 · 하루 6번 · 최근 15번 합 < 0 → 3일 쉼
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/desk.js');
const T = await import('../../app/js/desktrial.js');
const BK = await import('../../app/js/book.js');
const LV = await import('../../app/js/levers.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const kday = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);

function engine(o = {}) {
  const said = [], buys = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, deskMode: 'auto', deskMaxOpen: 3, ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px, plan) => { buys.push({ m, krw, px, plan }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  return { e, said, buys };
}
// 데스크 전체 ⛔ (다른 코인 KRW-B 가 확실히 손해) · KRW-A 는 좋은 기록 몇 줄
const now0 = Date.now();
const badB = Array.from({ length: 40 }, (_, i) => ({ m: 'KRW-B', t: now0 - 3 * 86400e3 + i * 40 * 60e3, net: i % 2 ? -0.1 : -0.5 }));
const goodA = Array.from({ length: 5 }, (_, i) => ({ m: 'KRW-A', t: now0 - 2 * 86400e3 + i * 40 * 60e3, net: 0.5 }));
function evalOnce({ cfg = {}, rows = [...badB, ...goodA], hook = null } = {}) {
  mem.clear(); BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], Date.now());
  S.save(D.DK.key, { rows, open: [] });
  const { e, said } = engine({ cfg }), now = Date.now(), tries = [];
  e.dkS = { coins: ['KRW-A'], pins: [], prof: { 'KRW-A': { atrPct: 0.5, sK: 1, tK: 2, p: 0.9, pn: 400, bad: [] } }, days: {}, cand: [], hist: [], selAt: now, pm: 0 };
  e.prices = { 'KRW-A': 1000.5, 'KRW-BTC': 1.001e8 }; e.dkBtc = [{ t: now - 5 * 60e3, p: 1e8 }];
  e.dkFl = { 'KRW-A': [{ t: now - 5e3, v: 5e6, b: 1, p: 1001 }] };
  e.dkBk = { 'KRW-A': { units: [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], at: now } };
  e.deskTry = async (m, x) => { tries.push(x); return {}; }; e.deskAudit = async () => null;
  e.dkC = { 'KRW-A': { A: { id: 'bo', ev: 0.3, at: now, px: 1001 }, D: { ok: true, e5: false }, DAt: now - 60e3, swing: 996 } };
  if (hook) hook(e, now);
  const r = e.deskEval('KRW-A', now);
  return { e, r, tries, said, v: e.deskL(), ds: e.deskS() };
}

test('① 자격: 손해 아님(묶음 15↑ t ≤ −1 아님) + 줄인 점수 > 0 · 손해 코인·줄인 점수 ≤ 0·⛔ 는 안 됨', () => {
  assert.equal(T.trialElig({ own: { n: 0 }, sh: { s: 0.05 } }).ok, true, '기록 없음 + 줄인 점수 > 0');
  assert.equal(T.trialElig({ own: { n: 10, t: -3 }, sh: { s: 0.05 } }).ok, true, '줄 적음 (15 미만) 이면 t 는 안 봄');
  assert.equal(T.trialElig({ own: { n: 15, t: -1 }, sh: { s: 0.05 } }).ok, false, '15묶음 t ≤ −1 = 손해');
  assert.equal(T.trialElig({ own: { n: 20, t: -0.9 }, sh: { s: 0.05 } }).ok, true);
  assert.equal(T.trialElig({ own: { n: 0 }, sh: { s: 0 } }).ok, false, '줄인 점수 0 은 안 됨');
  assert.equal(T.trialElig({ own: { n: 0 }, sh: { s: -0.01 } }).ok, false);
  assert.equal(T.trialElig({ own: { n: 0 }, sh: null }).ok, false, '모르면 안 됨');
  assert.equal(T.trialElig({ own: { n: 0 }, sh: { s: 1 }, banned: '⛔ 예전 손해' }).ok, false);
  // trialCoin: 고르기와 같은 줄이기 (coinEvidence → deskShrink · 풀 평균 ds.pm · k=20)
  const c = D.trialCoin({ rows: goodA, ds: {}, m: 'KRW-A' });
  assert.equal(c.ok, true); assert.equal(c.s, D.deskShrink(D.coinEvidence('KRW-A', goodA, []), 0).s); assert.equal(c.s, 0.1);
  assert.equal(D.trialCoin({ rows: goodA, ds: { pm: -0.2 }, m: 'KRW-A' }).ok, false, '풀 평균 −0.2 쪽으로 줄이면 < 0');
  const badA = Array.from({ length: 20 }, (_, i) => ({ m: 'KRW-A', t: 1e12 + i * 3600e3, net: i % 2 ? 0.1 : -0.6 }));
  assert.equal(D.trialCoin({ rows: badA, ds: {}, m: 'KRW-A' }).ok, false, '자기 기록 손해');
  assert.equal(D.trialCoin({ rows: goodA, ds: { ban: { 'KRW-A': { why: '⛔ x' } } }, m: 'KRW-A' }).ok, false, '⛔ 뺀 코인');
});

test('② 엔진: 데스크 전체 ⛔ 라도 자격 코인은 🟡 시험 실전 · ⚙ 끔·그림자만·하루 6번 다 씀·손해 코인은 그림자', () => {
  assert.equal(D.deskPooled([...badB, ...goodA]).st, 'fail', '데스크 전체 ⛔');
  assert.equal(D.coinProof([...badB, ...goodA], 'KRW-A').live, false);
  let o = evalOnce();
  assert.equal(o.r.live, true); assert.equal(o.r.trial, 1); assert.equal(o.tries.length, 1); assert.match(o.tries[0].trial, /🟡 시험 · 줄인 점수 \+/);
  assert.equal(o.v.open.length, 1, '그림자도 그대로 적음');
  o = evalOnce({ cfg: { deskTrial: 'off' } }); assert.equal(o.r.live, false); assert.equal(o.tries.length, 0);
  o = evalOnce({ cfg: { deskMode: 'shadow' } }); assert.equal(o.tries.length, 0);
  o = evalOnce({ hook: (e, now) => { e.dkS.days = { [kday(now)]: { tbuy: 6 } }; } }); assert.equal(o.tries.length, 0, '하루 6번');
  o = evalOnce({ hook: (e, now) => { e.dkS.days = { [kday(now)]: { tbuy: 5 } }; } }); assert.equal(o.tries.length, 1);
  const badA = Array.from({ length: 20 }, (_, i) => ({ m: 'KRW-A', t: now0 - 86400e3 + i * 40 * 60e3, net: i % 2 ? 0.1 : -0.6 }));
  o = evalOnce({ rows: [...badB, ...badA] }); assert.equal(o.tries.length, 0, '손해 코인은 그림자');
  // 🟢 실전 코인 (데스크 전체 ⛔ 아님): 예전 그대로 (시험 표시 없음)
  o = evalOnce({ rows: goodA }); assert.equal(o.r.live, true); assert.equal(o.r.trial, undefined); assert.equal(o.tries[0].trial, undefined);
});

test('③ 크기 ×0.5 · 보유·일지 표시 dk.trial · 하루 셈 tbuy · 주문 전 다시 봄 (자격 없으면 안 삼)', async () => {
  mem.clear(); BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], Date.now());
  S.save(D.DK.key, { rows: [...badB, ...goodA], open: [] });
  const X0 = { name: '에이', why: 'VWAP 눌림', entry: 1000, ask: 1001, last: 1000, sp: 0.1, stopPct: 0.6, tg: 1.2, mkt: true, su: null, f: { A: 1, B: 1, C: 1, F: 1 }, en: 0.4 };
  // 시험 표시 없이: 🟢 아닌 코인이라 안 삼
  let { e, buys, said } = engine(); e.dkS = { coins: ['KRW-A'], pins: [], prof: {}, days: {}, cand: [], hist: [], pm: 0 };
  let r = await e.deskTry('KRW-A', X0); assert.match(r.no || '', /이 코인 뺌/);
  ({ e, buys, said } = engine()); e.dkS = { coins: ['KRW-A'], pins: [], prof: {}, days: {}, cand: [], hist: [], pm: 0 };
  r = await e.deskTry('KRW-A', { ...X0, trial: '🟡 시험' }); assert.ok(r.pos, JSON.stringify(r));
  assert.equal(r.pos.dk.trial, 1); assert.equal(T.trialDayN(e.deskS()), 1);
  assert.ok(said.some(s => s.includes('🎯 에이: VWAP 눌림 → 🟡 시험 매수 (×0.5')), said.join('\n'));
  const k1 = buys[0].krw;
  // 같은 신호 🟢 코인 (데스크 전체 ⛔ 아님) 첫 20번 ×0.5 와 같은 크기 (시험은 ×0.5 고정)
  mem.clear(); BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], Date.now());
  ({ e, buys } = engine()); r = await e.deskTry('KRW-A', X0); assert.ok(r.pos); assert.ok(Math.abs(buys[0].krw - k1) <= 2, `${buys[0].krw} vs ${k1}`);
  assert.equal(r.pos.dk.trial, undefined);
  assert.equal(T.trialSizeK(), 0.5); assert.equal(T.trialSizeK(0.5), 0.25);
  // 하루 6번 다 썼으면 주문 바로 전에 막음
  mem.clear(); BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], Date.now());
  S.save(D.DK.key, { rows: [...badB, ...goodA], open: [] });
  ({ e } = engine()); e.dkS = { coins: ['KRW-A'], pins: [], prof: {}, days: { [kday(Date.now())]: { tbuy: 6 } }, cand: [], hist: [], pm: 0 };
  r = await e.deskTry('KRW-A', { ...X0, trial: '🟡 시험' }); assert.match(r.no || '', /시험 매수 6번 다 씀/);
  assert.match(read('app/js/engine.js'), /if \(pos\.dk\?\.trial\) trade\.dk = \{ \.\.\.\(trade\.dk \|\| \{\}\), trial: 1 \}/);
});

const tt = (pnl, i, o = {}) => ({ via: 'desk', market: 'KRW-A', mode: 'live', at: new Date(1.7e12 + i * 60e3).toISOString(), pnl, pct: pnl / 1000, dk: { trial: 1 }, ...o });
test('④ 자동 되돌리기: 최근 시험 15번 합 < 0 → 3일 쉼 (한 번 말함 · 저장) → 3일 뒤 다시 (그 뒤 거래부터)', () => {
  const cfg = { mode: 'live' }, ds = {};
  const tr = Array.from({ length: 14 }, (_, i) => tt(-100, i));
  let r = T.trialTick(ds, cfg, tr, 2e12); assert.equal(r.live, true, '14번은 아직');
  tr.push(tt(-100, 14), tt(9000, 15, { dk: {} }) /* 시험 아닌 매수는 안 셈 */, tt(-9e3, 16, { mode: 'dry' }));
  r = T.trialTick(ds, cfg, tr, 2e12); assert.equal(r.live, false); assert.match(r.say, /🟡 시험 매수 최근 15번 합계 −1,500원이라 3일 쉽니다/);
  assert.deepEqual(ds.trial.off, { at: 2e12, until: 2e12 + 3 * 86400e3, sum: -1500, n: 15 });
  r = T.trialTick(ds, cfg, tr, 2e12 + 1); assert.equal(r.live, false); assert.equal(r.say, '', '한 번만');
  r = T.trialTick(ds, cfg, tr, 2e12 + 3 * 86400e3); assert.equal(r.live, true); assert.match(r.say, /3일 쉼 끝/); assert.equal(ds.trial.from, 2e12 + 3 * 86400e3);
  assert.equal(T.trialTick(ds, cfg, tr, 2e12 + 3 * 86400e3 + 1).live, true, '예전 손실은 다시 안 셈');
  assert.equal(T.trialTick({}, cfg, Array.from({ length: 15 }, (_, i) => tt(i ? -100 : 1500, i)), 2e12).live, true, '합 ≥ 0');
  assert.equal(T.trialTick({}, { deskTrial: 'off' }, [], 2e12).live, false);
  assert.equal(T.deskTrialOf({}), 'auto'); assert.equal(T.deskTrialOf({ deskTrial: 'x' }), 'auto');
  // 엔진: 저장 · 말 한 번 · 엔진 평가도 그림자로
  mem.clear(); const { e, said } = engine(); S.save('journal', tr);
  assert.equal(e.deskTrialLive(3e12).live, false); assert.equal(said.filter(s => /3일 쉽니다/.test(s)).length, 1);
  assert.ok(D.dsLoad().trial?.off, '저장됨'); e.deskTrialLive(3e12 + 1, true); assert.equal(said.filter(s => /3일 쉽니다/.test(s)).length, 1);
  // 📋 장치 현황판 줄
  const row = LV.leverRows({ mode: 'live' }).find(x => x.key === 'deskTrial');
  assert.equal(row.kind, 'buy-more'); assert.equal(row.on, false); assert.match(row.sub, /까지 쉼/);
});

test('⑤ 작동 불빛 · ⚙ · 설명', () => {
  const base = { now: 1e6, running: true, deskMode: 'auto', mode: 'live', phase: 'trade', beatAt: 1e6, tickAt: 1e6, coins: 15, autoBuy: true, dataFresh: true };
  assert.match(D.deskLight({ ...base, liveN: 0, trialN: 0 }).t, /모두 뺌/);
  const g = D.deskLight({ ...base, liveN: 0, trialN: 3 }); assert.equal(g.k, 'g'); assert.match(g.t, /실전 0 · 🟡 시험 3/);
  assert.match(D.deskLight({ ...base, liveN: 0, trialN: 0, trialNo: '🟡 시험 쉼' }).t, /🟡 시험 쉼/);
  assert.match(read('app/index.html'), /<select name="deskTrial"><option value="auto">/);
  assert.equal(S.DEFAULT_SETTINGS.deskTrial, 'auto');
  assert.match(read('app/js/main.js'), /c\.deskTrial = f\.elements\.deskTrial\.value === 'off' \? 'off' : 'auto'/);
  assert.ok(read('app/sw.js').includes("'js/desktrial.js'"));
  assert.match(read('app/README.md'), /🟡 v228\.\d+: 유진 시험 매수/);
});

test('⑥ 고침: 모드 거래만 · 결과 모르는 주문도 하루 6번에 셈 (안 사졌으면 돌려줌) · 신호 뒤 🟢 면 시험 아님 · 불빛 6번 이유 · ⚙ 끔이면 다시 시험 말 안 함', async () => {
  // (1) 시험 점수는 고르기와 같게 이 모드 거래만: 모의 이익은 실전 점수에 안 섞임
  mem.clear(); S.save(D.DK.key, { rows: [...badB, ...goodA], open: [] });
  let { e } = engine(); e.dkS = { coins: ['KRW-A'], pins: [], prof: {}, days: {}, cand: [], hist: [], pm: 0 };
  const s0 = e.deskTrialOk('KRW-A', Date.now(), true);
  const dry = Array.from({ length: 30 }, (_, i) => ({ via: 'desk', market: 'KRW-A', mode: 'dry', at: new Date(now0 - 86400e3 + i * 60e3).toISOString(), pnl: 500, pct: 3 }));
  S.save('journal', dry);
  const s1 = e.deskTrialOk('KRW-A', Date.now(), true);
  assert.equal(s1.ok, s0.ok); assert.equal(s1.why, s0.why, '모의 거래는 실전 시험 점수에 안 셈');
  // (2) 결과 모르는 주문 (연결 끊김 · 5xx): 하루 6번에 셈 · 안 사짐(nofill)은 돌려줌
  const X0 = { name: '에이', why: 'VWAP 눌림', entry: 1000, ask: 1001, last: 1000, sp: 0.1, stopPct: 0.6, tg: 1.2, mkt: true, su: null, f: { A: 1, B: 1, C: 1, F: 1 }, en: 0.4, trial: '🟡 시험' };
  const run = async err => {
    mem.clear(); BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], Date.now());
    S.save(D.DK.key, { rows: [...badB, ...goodA], open: [] });
    const o = engine(); o.e.dkS = { coins: ['KRW-A'], pins: [], prof: {}, days: {}, cand: [], hist: [], pm: 0 };
    o.e.broker.buy = async () => { throw err; };
    const r = await o.e.deskTry('KRW-A', X0).catch(x => ({ thrown: x }));
    return { r, n: T.trialDayN(o.e.deskS()) };
  };
  let z = await run(Object.assign(new Error('결과 모름'), { unknown: true }));
  assert.ok(z.r.no || z.r.thrown); assert.equal(z.n, 1, '결과 모르는 주문도 셈');
  z = await run(Object.assign(new Error('안 사짐'), { nofill: true, makerMiss: true }));
  assert.equal(z.n, 0, '안 사졌으면 돌려줌');
  // (3) 신호 뒤 코인이 🟢 가 됐으면: 시험 크기·표시·셈 없이 🟢 길
  mem.clear(); BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], Date.now());
  S.save(D.DK.key, { rows: goodA, open: [] });
  let buys; ({ e, buys } = engine()); e.dkS = { coins: ['KRW-A'], pins: [], prof: {}, days: { [kday(Date.now())]: { tbuy: 6 } }, cand: [], hist: [], pm: 0 };
  const r = await e.deskTry('KRW-A', X0); assert.ok(r.pos, JSON.stringify(r));
  assert.equal(r.pos.dk.trial, undefined); assert.equal(T.trialDayN(e.deskS()), 6, '시험 셈 안 늘어남'); assert.equal(buys.length, 1);
  // (4) 불빛: 하루 6번 다 썼으면 그 이유
  mem.clear(); S.save(D.DK.key, { rows: [...badB, ...goodA], open: [] });
  ({ e } = engine()); e.dkS = { coins: ['KRW-A'], pins: [], prof: {}, days: { [kday(Date.now())]: { tbuy: 6 } }, cand: [], hist: [], pm: 0 };
  { const t = Date.now(); e.timer = 1; e.dkTickAt = t; e.dkFastAt = t; e.dkWarn = { at: t, set: new Set() }; } const lt = e.deskLightNow(Date.now());
  assert.match(lt.t, /시험 매수 6번 다 씀/, lt.t);
  // (5) ⚙ 끔이면 3일 쉼이 끝나도 '다시 시험합니다' 말 안 함 (쉼은 지움)
  const ds = { trial: { off: { at: 1, until: 10, sum: -1, n: 15 } } };
  const t1 = T.trialTick(ds, { deskTrial: 'off' }, [], 11); assert.equal(t1.say, ''); assert.equal(ds.trial.off, undefined); assert.equal(t1.live, false);
});
