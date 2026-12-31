// v228.26 🎯 유진 매수 가뭄 고침 (대표님: "유진이 3일째 매수가 없어 · 거래량 늘려 · 총동원")
//  ① 데스크 전체 🧪: '증명 못 함'(wfTest fail)으로 15코인 전부 끄지 않음 · 최근 14일 묶음 t ≤ −1 · 평균 < 0 (확실히 손해)만 전체 ⛔
//  ② 코드 길(🎯·🔥·🗜·🟢·⏳)은 회의 중·다른 코인 결재 대기에도 삼 · 같은 코인·buyN·멈춤·한도는 그대로 · 회의 결재 매수는 주문 직전 보유 수·현금 다시
//  ③ 대기 작전: 회의 중에도 닿음·바닥을 적음 · 회의 중 닿은 작전은 안 접고 끝나면 재확인 · 바쁘다고 작전을 버리지 않음
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const D = await import('../../app/js/desk.js');
const CB = await import('../../app/js/codebuy.js');
const WF = await import('../../app/js/waitfresh.js');
const { verdict } = await import('../../app/js/robust.js');
const { entryBlock } = await import('../../app/js/risk.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const H = 3600e3, T0 = Date.parse('2026-12-20T00:00:00+09:00');
const COINS = ['KRW-A', 'KRW-B', 'KRW-C', 'KRW-D', 'KRW-E'];
// 묶음마다 1줄 (한 코인 안에서 1시간 간격 → 30분 묶음 하나씩)
const rowsOf = (n, net, t0 = T0) => Array.from({ length: n }, (_, i) => ({ m: COINS[i % COINS.length], t: t0 + i * 12 * 60e3, net: net(i) }));

test('① 증명 못 함(🧪 fail) ≠ 손해: 데스크 전체로 안 끔 · 코인은 실전', () => {
  // 앞 70% 는 +, 뒤 30% 는 조금 − → 예전 wfTest 는 'fail' (뒤 평균 < 0) · 전체 평균은 + (확실히 손해 아님)
  const rows = rowsOf(100, i => (i < 70 ? (i % 2 ? 0.8 : -0.2) : (i % 2 ? 0.3 : -0.4)));
  assert.equal(verdict(rows.map(r => ({ t: r.t, net: r.net }))).st, 'fail', '예전 판정은 안 됨');
  const p = D.deskPooled(rows);
  assert.equal(p.st, 'ok', p.why);
  for (const m of COINS) assert.equal(D.coinProof(rows, m).live, true, m);
  assert.match(p.why, /증명 안 됐어도 실전/);
});

test('① 확실히 손해(최근 14일 묶음 30↑ · t ≤ −1 · 평균 < 0)면 전체 ⛔ · 코인 하나는 30묶음 전이어도', () => {
  const rows = rowsOf(60, i => (i % 2 ? -0.3 : -0.7)); // 코인마다 12묶음 (코인 규칙 30 전)
  const p = D.deskPooled(rows);
  assert.equal(p.st, 'fail'); assert.ok(p.n >= 30 && p.t <= -1 && p.m < 0, JSON.stringify(p));
  const c = D.coinProof(rows, 'KRW-A');
  assert.equal(c.live, false); assert.match(c.why, /⛔ 데스크 전체 🧪 최근 14일 \d+묶음 평균 -0\.5% \(확실히 손해\)/);
  // 조금 손해(t 작음)는 계속
  assert.equal(D.deskPooled(rowsOf(60, i => (i % 2 ? 1.5 : -1.6))).st, 'ok');
  // 묶음 30 전이면 계속 (성적 쌓기)
  assert.equal(D.deskPooled(rowsOf(20, () => -0.5)).st, 'ok');
  // 14일 넘은 옛 손실은 안 셈 (마지막 줄 기준)
  const old = rowsOf(60, () => -0.5, T0 - 30 * 24 * H), fresh = rowsOf(10, () => 0.2);
  assert.equal(D.deskPooled([...old, ...fresh]).st, 'ok');
  assert.equal(D.deskPooled([...old, ...fresh], { winMs: 60 * 24 * H }).st, 'fail', '창을 넓히면 셈');
  // 넘겨준 판정(pooled)이 fail 이면 예전처럼 뺌 (불빛·호출 쪽이 한 번 계산해 넘김)
  assert.equal(D.coinProof([], 'KRW-A', { st: 'fail', why: 'x' }).live, false);
});

test('① 불빛·deskNo·deskEval 이 같은 판정 (deskPooled) · 불빛이 이유를 보여 줌', () => {
  const src = read('app/js/desk.js');
  assert.match(src, /const pooled = deskPooled\(rows\);/);
  assert.match(src, /const v = pooled \|\| deskPooled\(rows\);/);
  assert.ok(!/verdict\(rows\.filter\(r => fin\(r\.net\)\)/.test(src), '예전 전체 🧪 판정은 안 씀');
  assert.match(D.deskLight({ now: 1e12, running: true, ro: false, deskMode: 'auto', mode: 'live', phase: 'trade', beatAt: 1e12, coins: 15, kill: false, brake: false, autoBuy: true, warnNo: '', proofFail: '⛔ 데스크 전체 🧪 최근 14일 40묶음 평균 -0.5% (확실히 손해)', liveN: 0, restN: 0, capNo: '', dataFresh: true }).t, /최근 14일 40묶음/);
});

// ── ② 코드 길 관문
const fakeEng = (o = {}) => ({ cfg: { mode: 'dry' }, st: { kill: false, day: {}, positions: [], pending: null }, autoOn: false, scalpAuto: true, busy: false, ph: () => ({ phase: 'trade' }), block: () => '', deskNo: () => '', huntNo: () => '', sqzhNo: () => '', ...o });
const no = (e, m, via) => CB.methods.codeNo.call(e, m, Date.now(), via);

test('② 코드 길은 회의 중·다른 코인 결재 대기에도 삼 · 🔁·🆕·모르는 길은 예전처럼', () => {
  assert.deepEqual([...CB.CODE_LANES], ['desk', 'hunt', 'sqzh', 's2code', 'nearMiss']);
  for (const via of CB.CODE_LANES) {
    assert.equal(no(fakeEng({ busy: true }), 'KRW-A', via), '', `${via} 회의 중`);
    assert.equal(no(fakeEng({ st: { kill: false, day: {}, positions: [], pending: { market: 'KRW-B' } } }), 'KRW-A', via), '', `${via} 다른 코인 결재`);
    assert.equal(no(fakeEng({ st: { kill: false, day: {}, positions: [], pending: { market: 'KRW-A' } } }), 'KRW-A', via), '', `${via} 같은 코인 결재 (🤝 v228.32 코드 길이 먼저 삼 · 회의 승인은 따로 회의 몫)`);
    assert.match(no(fakeEng({ busy: true, buyN: 1 }), 'KRW-A', via), /매수 주문이 도는 중/, `${via} buyN`);
    assert.match(no(fakeEng({ busy: true, apM: { m: 'KRW-A', at: Date.now() } }), 'KRW-A', via), /회의가 방금 이 코인/, `${via} apM`);
    assert.match(no(fakeEng({ busy: true, st: { kill: false, day: {}, positions: [{ market: 'KRW-A' }] } }), 'KRW-A', via), /이미 보유/);
    assert.match(no(fakeEng({ busy: true, st: { kill: true, day: {}, positions: [] } }), 'KRW-A', via), /새 매수 멈춤/);
    assert.match(no(fakeEng({ busy: true, block: () => '오늘 손실 한도 -3% 도달' }), 'KRW-A', via), /손실 한도/);
    assert.match(no(fakeEng({ busy: true, codeIn: 'KRW-Z' }), 'KRW-A', via), /다른 코드 매수 중/);
  }
  for (const via of [null, 'reentry', 'newlist']) {
    assert.equal(no(fakeEng({ busy: true }), 'KRW-A', via), '회의 중', String(via));
    assert.match(no(fakeEng({ st: { kill: false, day: {}, positions: [], pending: { market: 'KRW-B' } } }), 'KRW-A', via), /결재·매수 대기 중/);
  }
  assert.match(no(fakeEng({ busy: true, deskNo: () => '전담 데스크 보유는 3개까지' }), 'KRW-A', 'desk'), /3개까지/, '길마다 보유 수 그대로');
});

// ── 엔진 (beplus.test.mjs 와 같은 틀)
async function engine() {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 1, maxTradesPerDay: 10, chartScalp: 'off' });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = (ph, m) => entryBlock({ ph, st: e.st, cfg: e.cfg, equity: 1e6, unrealized: 0, market: m }); // 보유 수·하루 횟수·같은 코인 (진짜 규칙)
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px) => ({ qty: krw / px, avg: px, cost: krw, fee: 0 }) };
  e.api = { ticker: async ms => [].concat(ms).map(market => ({ market, trade_price: '1000' })), warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  return { e, said };
}
const pend = (m = 'KRW-B', krw = 50000) => ({ id: 'n' + Math.random(), market: m, name: m.slice(4), price: 1000, krw, stopPct: 1, targetPct: 2, scalp: true, status: 'blocked', humanQA: [{ q: 'q', askedAt: new Date().toISOString() }] });

test('② 회의 중 코드 길 매수 + 같이 끝난 회의 결재: 주문 직전 보유 수를 다시 봐서 한도(maxOpen 1)를 안 넘음', async () => {
  const { e, said } = await engine();
  let go; const gate = new Promise(r => { go = r; });
  const bought = [];
  e.broker.buy = async (st, m, krw, px) => { bought.push(m); if (m === 'KRW-A') await gate; return { qty: krw / px, avg: px, cost: krw, fee: 0 }; };
  e.busy = true; // 회의 중
  const cb = e.codeBuy({ m: 'KRW-A', name: 'A', px: 1000, stopPct: 1, targetPct: 2, via: 's2code', sizeK: 0.5 });
  for (let i = 0; i < 50 && !bought.length; i++) await new Promise(r => setTimeout(r, 5));
  assert.deepEqual(bought, ['KRW-A'], '회의 중에도 코드 길이 주문');
  e.busy = false; e.st.pending = pend('KRW-B');
  const ap = e.approve('승인'); // 회의 결재가 코드 매수가 끝나길 기다림 (codeDone)
  await new Promise(r => setTimeout(r, 30));
  assert.deepEqual(bought, ['KRW-A'], '코드 매수가 끝나기 전엔 회의 주문 안 냄');
  go(); const r = await cb; await ap;
  assert.ok(r.pos, JSON.stringify(r));
  assert.deepEqual(e.st.positions.map(p => p.market), ['KRW-A']);
  assert.deepEqual(bought, ['KRW-A'], '회의 결재는 보유 수 한도로 안 삼');
  assert.ok(said.some(s => /동시 보유 1개 한도/.test(s)), said.join('\n'));
});

test('② 회의 결재 매수: 그사이 현금이 줄었으면 남은 현금 안으로 줄이고 · 5,000원 아래면 안 삼', async () => {
  let { e, said } = await engine(); e.cfg.maxOpen = 5;
  const got = []; e.broker.buy = async (st, m, krw, px) => { got.push(krw); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; };
  e.broker.cashKRW = async () => 20000; e.st.pending = pend('KRW-B', 50000); await e.approve('승인');
  assert.deepEqual(got, [19900]); assert.ok(said.some(s => /50,000원 → 19,900원/.test(s)), said.join('\n'));
  ({ e, said } = await engine()); e.cfg.maxOpen = 5; e.broker.buy = async () => { throw new Error('사면 안 됨'); };
  e.broker.cashKRW = async () => 3000; e.st.pending = pend('KRW-B', 50000); await e.approve('승인');
  assert.equal(e.st.positions.length, 0); assert.equal(e.st.day.trades, 0, '하루 횟수 안 씀'); assert.ok(said.some(s => /남은 현금 3,000원/.test(s)), said.join('\n'));
  // 현금이 넉넉하면 그대로
  ({ e } = await engine()); const g2 = []; e.broker.buy = async (st, m, krw, px) => { g2.push(krw); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; };
  e.st.pending = pend('KRW-B', 50000); await e.approve('승인'); assert.deepEqual(g2, [50000]);
});

test('② 회의는 코드 길이 방금 산 코인을 또 사지 않음 (보유 확인 · 코드 길 보유엔 ➕ 안 함)', async () => {
  const { e } = await engine(); e.cfg.maxOpen = 5;
  e.st.positions = [{ id: 'x', market: 'KRW-B', via: 's2code', own: 1, qty: 1, entry: 1000, cost: 1000, stop: 990, target: 1020, openedAt: Date.now() }];
  const got = []; e.broker.buy = async (st, m, krw) => { got.push(m); return { qty: 1, avg: 1000, cost: krw, fee: 0 }; };
  e.st.pending = pend('KRW-B'); await e.approve('승인');
  assert.deepEqual(got, []); assert.equal(e.st.positions.length, 1);
});

// ── ③ 대기 작전
const dip = (o = {}) => ({ market: 'KRW-W', name: 'W', kind: 'dip', entry: 1000, atrPct: 0.4, expiresAt: Date.now() + 60e3, scalp: true, views: {}, ...o });

test('③ 회의 중에도 대기 작전 닿음·바닥·반등을 적고 작전은 줄에 그대로 · 시간 끝난 작전은 안 봄', async () => {
  const { e } = await engine();
  const w = dip(); e.st.waits = [w]; e.busy = true;
  e.cfg.dipGo = false; // 🟢 v228.x 눌림 대기 바로 실전(⚙ dipGo 기본 켬)이면 눌림도 봄 → 예전 '꺼짐' 길을 보려고 끔
  let px = 999; e.api.ticker = async ms => [].concat(ms).map(market => ({ market, trade_price: String(px) }));
  assert.equal(await e.waitTrack(), null, '⚙ 눌림 대기 꺼짐(기본)이면 눌림 작전은 안 봄'); assert.equal(w.touch, undefined);
  e.cfg.dipWait = true;
  assert.equal(await e.waitTrack(), 1); assert.deepEqual(w.touch?.low, 999); assert.deepEqual(e.st.waits, [w]);
  px = 998.5; await e.waitTrack(); assert.equal(w.touch.low, 998.5);
  px = 1000.2; assert.equal(await e.waitTrack(), 1); assert.equal(w.hit.bt, 'buy'); assert.deepEqual(e.st.waits, [w], '사지 않고 줄에 둠');
  // 돌파 작전
  const b = dip({ market: 'KRW-K', kind: 'breakout' }); e.st.waits.push(b); px = 1001; await e.waitTrack(); assert.equal(b.hit.p, 1001);
  // 시간 끝난(닿음 없음) 작전은 안 봄 · 지우지도 않음
  const x = dip({ market: 'KRW-X', expiresAt: Date.now() - 1 }); e.st.waits.push(x); px = 990; await e.waitTrack(); assert.equal(x.touch, undefined); assert.ok(e.st.waits.includes(x));
  // 칼(닿기 전에 크게 뚫음)은 바닥을 남겨 한가할 때 접히게
  const k = dip({ market: 'KRW-Q' }); assert.equal(WF.waitWatch(k, 980, Date.now()), 'knife'); assert.equal(k.touch.low, 980);
});

test('③ 회의 중 닿은 작전은 시간이 지나도 안 접고, 회의가 끝나면 재확인 (바쁘면 줄에 되돌림)', async () => {
  const { e } = await engine();
  const w = dip(); e.st.waits = [w]; e.busy = true; e.cfg.dipWait = true;
  let px = 999; e.api.ticker = async ms => [].concat(ms).map(market => ({ market, trade_price: String(px) }));
  await e.waitTrack(); px = 1000.6; await e.waitTrack(); assert.equal(w.hit?.bt, 'buy');
  w.expiresAt = Date.now() - 1; // 회의 사이 시간 끝
  const calls = []; e.recheck = async (ww, p) => { calls.push([ww.market, p]); return 'buy'; };
  // 아직 바쁨: waitHit 이 불려도 작전을 버리지 않음
  e.st.waits = []; assert.equal(await e.waitHit(w, 1000.6), 'busy'); assert.deepEqual(e.st.waits, [w], '줄에 되돌림'); assert.equal(calls.length, 0);
  e.busy = false; // 회의 끝
  await e.checkWaits();
  assert.deepEqual(calls, [['KRW-W', 1000.6]], '회의가 끝나자 재확인');
  assert.deepEqual(e.st.waits, []);
});

test('③ 돌파 작전(기본 켬): 회의 중 넘은 작전은 시간이 끝나도 회의 뒤 재확인 · 예전엔 시간 끝으로 접힘', async () => {
  const { e } = await engine();
  const b = dip({ market: 'KRW-K', kind: 'breakout' }); e.st.waits = [b]; e.busy = true;
  let px = 1001; e.api.ticker = async ms => [].concat(ms).map(market => ({ market, trade_price: String(px) }));
  await e.waitTrack(); assert.equal(b.hit?.p, 1001);
  b.expiresAt = Date.now() - 1;
  const calls = []; e.recheck = async (ww, p) => { calls.push([ww.market, p]); return 'buy'; };
  e.busy = false; await e.checkWaits();
  assert.deepEqual(calls, [['KRW-K', 1001]]);
  // 넘지 않은 채 시간이 끝난 작전은 예전처럼 접음
  const c = dip({ market: 'KRW-C', kind: 'breakout', expiresAt: Date.now() - 1 }); e.st.waits = [c]; px = 990; calls.length = 0;
  await e.checkWaits(); assert.deepEqual(e.st.waits, []); assert.equal(calls.length, 0);
});

test('③ 회의 중 닿음(w.hit)은 한가한 확인 한 번만: 다시 봤는데 안 맞으면 지움 → 시간 끝이면 다음 확인에서 접힘 (10분 연장 안 함)', async () => {
  const { e } = await engine();
  const b = dip({ market: 'KRW-K', kind: 'breakout' }); e.st.waits = [b]; e.busy = true;
  let px = 1001; e.api.ticker = async ms => [].concat(ms).map(market => ({ market, trade_price: String(px) }));
  await e.waitTrack(); assert.equal(b.hit?.p, 1001);
  b.expiresAt = Date.now() - 1;
  const calls = []; e.recheck = async (ww, p) => { calls.push([ww.market, p]); return 'buy'; };
  e.busy = false; px = 999; // 회의가 끝났을 때는 다시 아래로
  await e.checkWaits(); assert.equal(calls.length, 0); assert.equal(b.hit, undefined, '한가한 확인이 본 닿음은 지움'); assert.deepEqual(e.st.waits, [b], '이번 확인은 아직 접지 않음');
  px = 1002; // 시간 끝 + 닿음 없음 → 새로 넘어도 사지 않고 접힘
  await e.checkWaits(); assert.equal(calls.length, 0, '시간 끝난 뒤 새로 넘은 건 안 삼'); assert.deepEqual(e.st.waits, []);
  // 눌림(dipBounce 끔)도 같음
  const d = dip({ market: 'KRW-D' }); e.cfg.dipWait = true; e.cfg.dipBounce = false; e.st.waits = [d]; e.busy = true; px = 999;
  await e.waitTrack(); assert.equal(d.hit?.p, 999); d.expiresAt = Date.now() - 1; e.busy = false; px = 1003;
  await e.checkWaits(); assert.equal(d.hit, undefined); px = 998; await e.checkWaits(); assert.equal(calls.length, 0); assert.deepEqual(e.st.waits, []);
  // 엔진: 루프에서 지움 (v228b unYj 가 이 줄을 빼고 v226.8 본문과 비교)
  assert.match(read('app/js/engine.js'), /      if \(w\.hit\) \{ delete w\.hit; this\.save\(\); \} \/\/ ⏳🎯 v228\.26 회의 중 닿음\(w\.hit\)은 한가한 확인 한 번만/);
});

test('③ 엔진 틱: 회의·결재·매수 중에도 대기 작전 지켜보기 (AI 0원 · 기다리지 않음)', () => {
  const src = read('app/js/engine.js');
  assert.match(src, /if \(ph\.phase === 'trade' && !free && this\.st\.waits\?\.length && [^\n]*this\.waitTrack\?\.\(\)\?\.catch\?\.\(\(\) => \{\}\); \}/);
  assert.match(src, /!\(w\.hit && now - w\.hit\.at <= BOUNCE\.maxMin \* 60e3\)\);/);
  assert.match(src, /async waitHit\(w, p, now = Date\.now\(\)\) \{\n    if \(this\.busy \|\| this\.st\.pending \|\| this\.buyN > 0\) \{ if \(!\(this\.st\.waits \|\| \[\]\)\.includes\(w\)\)/);
  assert.ok(!/recheck|llm|runResearch/.test(read('app/js/waitfresh.js').split('async waitTrack')[1].split('async cashFit')[0]), 'waitTrack 은 AI 안 부름');
});
