// 🐞 v226.14 버그 찾기 1차 고침 (검사원이 찾고 확인한 것 · 재현 스크립트를 시험으로)
//  1 결과 모르는 매수 맞추기: 걸린 지정가 취소를 다시 읽어 확인 · 못 하면 기록 남김
//  2 지정가 먼저 매수: 취소가 확인돼야만 남은 돈 시장가 (이중 매수 방지) · _waitFill confirmed
//  3 조회가 막혀도 신선한 실시간 값으로 '다시 팔기' · 4 늦게 본 업비트 유의 공지 · 매도 중 온 공지
//  5 새 매수 멈춤으로 끝난 오토도 종료 시각에 전부 팖 · 6 분할 익절 T1 틀린 말 · 7 꺼진 동안 본전선 말·저장
//  8 백업 불러오기: 모드·전달 서버·자본·AI 예산은 이 폰 값 · 9 ⚙ 빈 숫자 칸은 예전 값 · 10 브레이커 비용 한도는 그날 가장 큰 예산
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const { Broker } = await import('../../app/js/broker.js');
const { Engine } = await import('../../app/js/engine.js');
const { BithumbError } = await import('../../app/js/bithumb.js');
const { makeBackup, restoreBackup, restoreMsg, KEEP_LOCAL } = await import('../../app/js/backup.js');
const { numsSave } = await import('../../app/js/settingsui.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const cfgL = { mode: 'live', feePct: 0.04, slippagePct: 0.05, capitalKRW: 1e6, limitBuy: true };
const err = s => Object.assign(new Error(String(s)), { status: s });
const acc0 = async () => [{ currency: 'KRW', balance: '1000000' }, { currency: 'XRP', balance: '0' }];
const book = async () => [{ orderbook_units: [{ ask_price: 1000, bid_price: 999 }] }];

function engine(mode = 'dry') {
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode, style: 'scalp', protect: false, upbit: true, newsWatch: false, binance: false, feePct: 0.04, slippagePct: 0.05 });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.orderIntents = []; e.st.upSeen = [];
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  return { e, said };
}

// ── 2 ──────────────────────────────────────────────────────────────
test('2 지정가 먼저 매수: 취소가 한 번 실패해 주문이 아직 걸려 있으면 남은 돈을 시장가로 안 삼 · 기록 남김', { timeout: 60000 }, async () => {
  const calls = [];
  const api = {
    orderbook: book, accounts: acc0,
    buyLimit: async (m, p, v) => { calls.push(['buyLimit', p, v]); return { uuid: 'L1' }; },
    buyMarketKRW: async (m, krw) => { calls.push(['buyMarket', krw]); return { uuid: 'M1' }; },
    cancel: async u => { calls.push(['cancel', u]); throw err(500); },
    order: async u => ({ uuid: u, state: 'wait', ord_type: 'limit', price: '1000', executed_volume: '0', trades: [] }),
  };
  const br = new Broker(api, cfgL);
  br._waitFill = async () => ({ vol: 0, funds: 0, fee: 0, state: 'wait', confirmed: false }); // 기다림을 줄임 (예전 _waitFill 이 돌려주던 값)
  const st = { positions: [] };
  await assert.rejects(br.buy(st, 'KRW-XRP', 100000, 1000, {}), /결과를 아직 몰라요/);
  assert.equal(calls.filter(c => c[0] === 'buyMarket').length, 0, '시장가로 또 사지 않음');
  assert.equal(st.orderIntents.length, 1, '기록 남김 (나중에 잔고·주문 목록으로)');
  assert.ok(calls.filter(c => c[0] === 'cancel').length >= 3, '취소를 몇 번 더 해 봄');
});

test('2 지정가 먼저 매수: 취소가 확인(cancel)되면 그때만 남은 돈 시장가', { timeout: 60000 }, async () => {
  const calls = [];
  let st8 = 'wait';
  const api = {
    orderbook: book, accounts: acc0,
    buyLimit: async (m, p, v) => { calls.push(['buyLimit', p, v]); return { uuid: 'L1' }; },
    buyMarketKRW: async (m, krw) => { calls.push(['buyMarket', krw]); return { uuid: 'M1' }; },
    cancel: async u => { calls.push(['cancel', u]); st8 = 'cancel'; },
    order: async u => u === 'L1' ? { uuid: 'L1', state: st8, ord_type: 'limit', price: '1000', executed_volume: '40', trades: [{ volume: '40', funds: '40000' }], paid_fee: '16' } : { uuid: 'M1', state: 'cancel', trades: [{ volume: '59.9', funds: '59900' }], paid_fee: '24' },
  };
  const br = new Broker(api, cfgL);
  const real = br._waitFill.bind(br);
  br._waitFill = async (u, tries, ref) => u === 'L1' ? { vol: 40, funds: 40000, fee: 16, state: 'wait', confirmed: false } : real(u, 1, ref);
  const st = { positions: [] };
  const f = await br.buy(st, 'KRW-XRP', 100000, 1000, {});
  assert.equal(calls.filter(c => c[0] === 'buyMarket').length, 1);
  assert.ok(calls.findIndex(c => c[0] === 'buyMarket') > calls.findIndex(c => c[0] === 'cancel'), '취소 확인 뒤에');
  assert.ok(Math.abs(f.qty - 99.9) < 1e-9); assert.equal(st.orderIntents.length, 0);
});

test('2 _waitFill: 끝이 확인 안 되면 confirmed:false 를 분명히 · done·cancel 이면 true', { timeout: 30000 }, async () => {
  let s8 = 'wait';
  const api = { order: async u => ({ uuid: u, state: s8, executed_volume: '0', trades: [] }), cancel: async () => { throw err(500); } };
  const br = new Broker(api, cfgL);
  const a = await br._waitFill('X', 1);
  assert.equal(a.confirmed, false); assert.equal(a.state, 'wait');
  s8 = 'cancel';
  const b = await br._waitFill('X', 1);
  assert.equal(b.confirmed, true);
  // 매수호가 대기·단계별 매수도 같은 확인 길 (_waitDone)
  const src = read('app/js/broker.js');
  assert.match(src, /async _mkWait\(uuid, T, px\) \{ return this\._waitDone\(uuid, makerTries\(T\), px\); \}/);
  assert.match(src, /const f = await this\._waitDone\(o\.uuid, LIMIT_BUY\.tries, ask\);/);
  assert.match(src, /const f = await this\._waitDone\(o\.uuid, makerTries\(mk\.T\), bid\);/);
  assert.equal((src.match(/await this\._waitFill\(/g) || []).length, 4, '_waitDone · 시장가 매수 · 시장가 매도 · 지정가 매도 뒤 시장가 (모두 confirmed 확인)');
});

test('2 시장가 매수가 끝난 걸 확인 못 하면 결과 모름 (잔고로 맞춤 · 그 뒤 주문 안 냄)', { timeout: 30000 }, async () => {
  const br = new Broker({ buyMarketKRW: async () => ({ uuid: 'M' }) }, cfgL);
  br._waitFill = async () => ({ vol: 10, funds: 10000, fee: 4, state: 'wait', confirmed: false });
  await assert.rejects(br._marketBuy('KRW-XRP', 10000), e => e.unknown === true);
});

// ── 1 ──────────────────────────────────────────────────────────────
test('1 결과 모르는 매수: 걸린 지정가 취소가 계속 실패하면 "안 사짐"으로 지우지 않음 (기록 남김)', { timeout: 60000 }, async () => {
  const calls = []; let lim = null;
  const api = {
    orderbook: book, accounts: acc0,
    buyLimit: async (m, p, v) => { calls.push(['buyLimit', p, v]); lim = { uuid: 'L1', side: 'bid', ord_type: 'limit', price: String(p), volume: String(v), state: 'wait', created_at: new Date().toISOString() }; throw err(502); },
    orders: async ({ state }) => state === 'wait' && lim ? [lim] : [],
    cancel: async u => { calls.push(['cancel', u]); throw err(503); },
    order: async () => lim,
  };
  const st = { positions: [] };
  await assert.rejects(new Broker(api, cfgL).buy(st, 'KRW-XRP', 100000, 1000, {}), /결과를 아직 몰라요/);
  assert.equal(st.orderIntents.length, 1, '빗썸에 주문이 남아 있을 수 있음 → 기록 남김');
  assert.ok(calls.filter(c => c[0] === 'cancel').length >= 3);
});

test('1 결과 모르는 매수: 지정가를 건 기록인데 대기 목록을 못 읽어도 모름', { timeout: 60000 }, async () => {
  const it = { id: 'i1', side: 'bid', market: 'KRW-XRP', krw: 100000, price: 1000, at: Date.now(), coinBefore: 0, krwBefore: 1e6, lims: [{ price: 1000, vol: 99.96 }] };
  const bad = new Broker({ accounts: acc0, orders: async () => { throw err(500); } }, cfgL);
  await assert.rejects(bad.reconcileBuy(it, 1000), e => e.unknown === true);
  const none = new Broker({ accounts: acc0 }, cfgL);
  await assert.rejects(none.reconcileBuy(it, 1000), e => e.unknown === true, '대기 목록 조회가 없으면 지정가 기록은 모름으로');
  // 취소가 확인되면 잔고로 맞추는 길은 ordersafe.test.mjs '취소 뒤 마지막 체결 조회가 실패하면'
});

// ── 3 ──────────────────────────────────────────────────────────────
test('3 시세 조회가 막혀도 신선한 실시간 값이 있으면 손절이 아닌 "다시 팔기"(시간 등)도 계속', async () => {
  const { e } = engine('live');
  Object.assign(e.cfg, { upbit: false });
  e.st.kill = true;
  const now = Date.now();
  const pos = { id: 'p1', market: 'KRW-XRP', name: '리플', qty: 100, entry: 1000, cost: 100040, stop: 990, initStop: 990, target: 1012, openedAt: now - 10 * 60e3, mode: 'live', scalp: true, sellAgain: { why: 'scalptime', at: now - 30e3 } };
  e.st.positions = [pos];
  e.prices = { 'KRW-XRP': 1003, 'KRW-BTC': 1e8 };
  e.pxAt = { 'KRW-XRP': { src: 'ws', at: now }, 'KRW-BTC': { src: 'ws', at: now } };
  const closes = []; e.close = async (p, why, px) => { closes.push([why, px]); };
  e.api = { ticker: async () => { throw new BithumbError(429, '빗썸 오류 429: too many requests', 'api'); }, warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  e.rt = { state: () => 'live', fresh: () => true, want() {}, start() {}, stop() {}, onVisible() {}, view: () => null };
  e.timer = 1; e.heldRestAt = now - 60e3;
  await assert.rejects(e.tick());
  assert.deepEqual(closes, [['scalptime', 1003]]);
  // 값이 낡았으면(10초 넘음) 안 팖
  closes.length = 0; pos.sellAgain = { why: 'scalptime', at: now - 30e3 }; e.pxAt['KRW-XRP'].at = now - 60e3;
  await assert.rejects(e.tick());
  assert.deepEqual(closes, []);
});

// ── 4 ──────────────────────────────────────────────────────────────
test('4 업비트 유의 공지: 화면이 꺼져 45분 늦게 봐도 들고 있는 코인은 팖 · 다른 매도 중에 온 공지는 다시 팔기로 남김', async () => {
  const { e } = engine('dry');
  e.krwMarkets = async () => ['KRW-XRP', 'KRW-BTC', 'KRW-SOL'];
  const now = Date.now();
  const mk = (id, ageMin, sym = 'XRP', name = '리플') => ({ id, title: `[거래] ${name}(${sym}) 유의 종목 지정 안내`, first_listed_at: new Date(now - ageMin * 60e3).toISOString() });
  const fetch0 = globalThis.fetch;
  const closes = []; const realClose = e.close.bind(e); e.close = async (p, why) => { closes.push(why); };
  e.st.positions = [{ id: 'p1', market: 'KRW-XRP', name: '리플', qty: 10, entry: 1000, cost: 10000, stop: 990, target: 1010, openedAt: now - 3600e3, mode: 'dry', scalp: true }];
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ data: { notices: [mk(1, 45), mk(9, 45, 'SOL', '솔라나'), mk(8, 30 * 60, 'BTC', '비트코인')] } }) });
  await e.upbitNotices(now);
  assert.deepEqual(closes, ['upwarning'], '45분 늦게 본 공지라도 들고 있는 코인은 팖');
  assert.ok(e.st.upBlock['KRW-XRP'] > now);
  assert.ok(Math.abs(e.st.upBlock['KRW-SOL'] - (now - 45 * 60e3 + 24 * 3600e3)) < 5e3, '안 든 코인: 공지 뒤 24시간까지만 조용히 막음');
  assert.equal(e.st.upBlock['KRW-BTC'], undefined, '24시간 넘은 공지는 지나감');
  // B: 다른 매도가 도는 중 → 다시 팔기
  e.close = realClose; e.st.upSeen = [];
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ data: { notices: [mk(2, 1)] } }) });
  e.closing = new Set(['p1']);
  await e.upbitNotices(now);
  assert.deepEqual(e.st.positions[0].sellAgain, { why: 'upwarning', at: 0 });
  globalThis.fetch = fetch0;
});

// ── 5 ──────────────────────────────────────────────────────────────
test('5 오토 "종료 시각에 전부 팔기": 새 매수 멈춤(브레이커 정지 포함)으로 먼저 끝나도 그 시각에 팖', async () => {
  const { e, said } = engine('dry');
  Object.assign(e.cfg, { claudeKey: 'x', upbit: false });
  e.llm = { ready: true };
  const until = Date.now() + 60e3;
  e.startAuto({ untilMs: until, sellAtEnd: true });
  e.st.kill = true;
  let sold = 0; e.sellAll = async () => { sold++; return true; };
  e.st.positions = [{ id: 'p1', market: 'KRW-XRP', name: '리플', qty: 10, entry: 1000, cost: 10000, stop: 990, target: 1010, openedAt: Date.now(), mode: 'dry' }];
  await e.autoTick(Date.now());
  assert.equal(e.st.auto.on, false); assert.equal(e.st.auto.flatAt, until);
  assert.match(said.filter(s => /오토 모드를 끝냅니다/.test(s)).at(-1), /약속대로 \d\d:\d\d에 모두 팝니다/);
  await e.autoTick(until - 1000); assert.equal(sold, 0);
  await e.autoTick(until + 1000); assert.equal(sold, 1); assert.equal(e.st.auto.flatAt, undefined);
  await e.autoTick(until + 6000); assert.equal(sold, 1, '한 번만');
  // 대표님이 직접 멈춘 건 약속 취소 (예전 그대로)
  e.st.kill = false; e.startAuto({ untilMs: Date.now() + 60e3, sellAtEnd: true }); e.stopAuto();
  assert.equal(e.st.auto.flatAt, undefined);
});

// ── 재검사 3 ───────────────────────────────────────────────────────
test('재검사 3 멈춤으로 끝난 오토의 "종료 시각에 전부 팔기" 약속: 새 매수를 다시 하거나 오토 멈추기를 누르면 취소 · 칩에 보임', async () => {
  for (const how of ['resume', 'stop']) {
    const { e, said } = engine('dry');
    Object.assign(e.cfg, { claudeKey: 'x', upbit: false });
    e.llm = { ready: true };
    const until = Date.now() + 60e3;
    e.startAuto({ untilMs: until, sellAtEnd: true });
    e.st.kill = true;
    let sold = 0; e.sellAll = async () => { sold++; return true; };
    e.st.positions = [{ id: 'p1', market: 'KRW-XRP', name: '리플', qty: 10, entry: 1000, cost: 10000, stop: 990, target: 1010, openedAt: Date.now(), mode: 'dry' }];
    await e.autoTick(Date.now());
    assert.equal(e.st.auto.flatAt, until);
    if (how === 'resume') e.toggleKill(); else e.stopAuto();
    assert.equal(e.st.auto.flatAt, undefined, how);
    assert.ok(said.some(s => /전부 팔기 약속을 취소했어요/.test(s)), how);
    await e.autoTick(until + 1000); assert.equal(sold, 0, how);
  }
  // 새 매수 멈춤을 켤 때는 약속 그대로
  const { e } = engine('dry'); e.st.auto = { on: false, flatAt: Date.now() + 60e3 }; e.st.kill = false; e.toggleKill();
  assert.ok(e.st.auto.flatAt);
  const m = read('app/js/main.js');
  assert.match(m, /오토 끝 · \$\{/); assert.match(m, /id="auto-unflat"/); assert.match(m, /engine\.cancelFlat\(\)/);
});

// ── 6 ──────────────────────────────────────────────────────────────
test('6 분할 익절 T1: "최고가에서 X% 빠지면 팝니다" 틀린 말 없이 단계 말만 · 절반 익절 표시(partialDone)는 그대로', async () => {
  const { e, said } = engine('dry');
  Object.assign(e.cfg, { style: 'swing', partialTakePct: 50, slippagePct: 0 });
  const pos = { id: 'p1', market: 'KRW-XRP', name: '리플', qty: 100, entry: 1000, cost: 100040, stop: 970, initStop: 970, target: 1060, openedAt: Date.now() - 60e3, mode: 'dry' };
  e.st.positions = [pos];
  e.tp3Init(pos);
  assert.ok(pos.tp3);
  await e.exitAct(pos, 'tp1', 1030, {});
  assert.ok(!said.some(s => /목표가 도달!.*최고가에서/.test(s)), said.join('\n'));
  assert.ok(said.some(s => /T1 \+3% 도달 → 1\/3 팔았어요/.test(s)));
  assert.equal(pos.partialDone, true, '추적 손절 이름·본전 말이 맞게');
  assert.equal(pos.trailPct, pos.tp3.tr);
});

// ── 재검사 1 ───────────────────────────────────────────────────────
test('재검사 1 분할 익절 T1·T2 뒤 추적: "손절선을 본전으로" 말 반복 없음 · 올린 손절선에 닿으면 추적 손절(trailstop)', async () => {
  const { checkExit } = await import('../../app/js/risk.js');
  const { e, said } = engine('dry');
  Object.assign(e.cfg, { style: 'swing', partialTakePct: 50, slippagePct: 0 });
  const pos = { id: 'p1', market: 'KRW-XRP', name: '리플', qty: 100, entry: 1000, cost: 100040, stop: 970, initStop: 970, target: 1060, openedAt: Date.now() - 60e3, mode: 'dry' };
  e.st.positions = [pos];
  e.tp3Init(pos);
  const ph = { phase: 'trade', minutesLeft: 300 };
  const step = async px => { const was = { p: pos.partialDone, c: pos.checked, b: pos.beDone }; const w = checkExit(pos, px, ph, e.cfg); if (w) await e.exitAct(pos, w, px, was); return w; };
  for (const px of [1030, 1040, 1065, 1070, 1080, 1090]) await step(px);
  assert.equal(pos.tp3.s, 2);
  assert.ok(!said.some(s => /손절선을 본전으로 올립니다/.test(s)), said.join('\n'));
  let why = null; e.close = async (p, w) => { why = w; };
  await step(1040);
  assert.equal(why, 'trailstop');
});

// ── 7 ──────────────────────────────────────────────────────────────
test('7 화면 꺼진 동안 스캘핑이 목표가를 찍고 내려옴: 본전으로 올린 손절선을 올렸다고 말하고 저장', async () => {
  const { e, said } = engine('live');
  Object.assign(e.cfg, { bePlus: true });
  e.broker = { sell: async (st, p, pr) => ({ proceeds: p.qty * pr, avg: pr, fee: 0, qty: p.qty }) };
  const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  const from = Date.now() - 10 * 60e3;
  e.api = { candles: async () => [{ candle_date_time_kst: kst(from + 60e3), low_price: 1001, high_price: 1025 }] };
  const p = { id: 'p1', market: 'KRW-XRP', name: 'x', qty: 10, entry: 1000, cost: 10000, stop: 990, initStop: 990, target: 1020, openedAt: Date.now() - 15 * 60e3, mode: 'live', scalp: true };
  e.st.positions = [p];
  let saves = 0; const sv = e.save.bind(e); e.save = () => { saves++; sv(); };
  await e.catchUp(from, 10 * 60e3, [{ market: 'KRW-XRP', trade_price: '1015' }]);
  assert.ok(p.stop > 1000, `본전선 (${p.stop})`);
  assert.ok(said.some(s => /목표가\(1,020원\)를 찍고 내려왔습니다.*손절선을 본전으로 올렸습니다/.test(s)), said.join('\n'));
  assert.ok(saves >= 1);
});

// ── 8 ──────────────────────────────────────────────────────────────
const lsOf = o => { const m = new Map(Object.entries(o)); return { get length() { return m.size; }, key: i => [...m.keys()][i] ?? null, getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };
test('8 백업 불러오기: 실전 백업을 가상 폰에 불러와도 가상 그대로 · 전달 서버·서버 보기·자본·AI 예산·오늘 임시 근무도 이 폰 값', () => {
  const old = lsOf({ 'pt.settings': JSON.stringify({ mode: 'live', srvMode: 'view', relayIP: '1.2.3.4', claudeKey: 'sk-old', aiDailyBudgetKRW: 50000, capitalKRW: 5e6, minConfidence: 70, schedule: { always: false, extra: [{ date: '2026-01-01', s: '10:00', e: '23:00' }] } }), 'pt.journal': '[]' });
  const b = makeBackup(old);
  const cur = lsOf({ 'pt.settings': JSON.stringify({ mode: 'dry', srvMode: 'off', relayIP: '5.6.7.8', claudeKey: 'sk-new', bithumbKey: 'K', aiDailyBudgetKRW: 3000, capitalKRW: 1e6, schedule: { always: true } }) });
  const r = restoreBackup(b, cur);
  assert.equal(r.ok, true);
  const s = JSON.parse(cur.getItem('pt.settings'));
  assert.deepEqual([s.mode, s.srvMode, s.relayIP, s.aiDailyBudgetKRW, s.capitalKRW], ['dry', 'off', '5.6.7.8', 3000, 1e6]);
  assert.equal(s.minConfidence, 70, '다른 설정은 백업 값');
  assert.equal(s.claudeKey, 'sk-new'); assert.deepEqual(s.schedule.extra, [], '옛 임시 근무는 안 살림');
  assert.match(restoreMsg(r), /가상\/실전 모드·전달 서버는 이 폰 값 그대로예요 \(자본·AI 예산도 이 폰에서 정해 뒀으면 그대로\)/);
  // 설정이 없는 새 폰: 모드·전달 서버·서버 보기는 백업 값도 안 씀 (기본값 = 가상) · 자본·예산은 백업 값
  const fresh = lsOf({});
  restoreBackup(b, fresh);
  const f = JSON.parse(fresh.getItem('pt.settings'));
  assert.deepEqual([f.mode, f.srvMode, f.relayIP, f.capitalKRW], [undefined, undefined, undefined, 5e6]);
  assert.deepEqual(KEEP_LOCAL, ['mode', 'relayIP', 'srvMode', 'capitalKRW', 'aiDailyBudgetKRW']);
  assert.match(read('app/js/main.js'), /키·가상\/실전 모드·전달 서버는 그대로 둡니다/);
});

// ── 재검사 2 ───────────────────────────────────────────────────────
test('재검사 2 새 폰·초기화한 폰에 불러오기: 첫 켜짐에 저장된 기본 자본·AI 예산 대신 백업 값 · 모드는 가상 그대로', async () => {
  const { DEFAULT_SETTINGS } = await import('../../app/js/store.js');
  const old = lsOf({ 'pt.settings': JSON.stringify({ ...DEFAULT_SETTINGS, mode: 'live', capitalKRW: 300000, aiDailyBudgetKRW: 2000, dailyLossPct: 1 }), 'pt.journal': '[]' });
  const b = makeBackup(old);
  const cur = lsOf({ 'pt.settings': JSON.stringify({ ...DEFAULT_SETTINGS, relayKey: 'abc' }) });
  restoreBackup(b, cur);
  const s = JSON.parse(cur.getItem('pt.settings'));
  assert.deepEqual([s.capitalKRW, s.aiDailyBudgetKRW, s.dailyLossPct, s.mode, s.relayKey], [300000, 2000, 1, 'dry', 'abc']);
  // 이 폰에서 바꿔 둔 값은 그대로 (키가 없어도)
  const cur2 = lsOf({ 'pt.settings': JSON.stringify({ ...DEFAULT_SETTINGS, capitalKRW: 700000 }) });
  restoreBackup(b, cur2);
  const s2 = JSON.parse(cur2.getItem('pt.settings'));
  assert.deepEqual([s2.capitalKRW, s2.aiDailyBudgetKRW], [700000, 2000]);
  // 빗썸 키가 있는 폰은 기본값이어도 이 폰 값
  const cur3 = lsOf({ 'pt.settings': JSON.stringify({ ...DEFAULT_SETTINGS, bithumbKey: 'K' }) });
  restoreBackup(b, cur3);
  const s3 = JSON.parse(cur3.getItem('pt.settings'));
  assert.deepEqual([s3.capitalKRW, s3.aiDailyBudgetKRW], [DEFAULT_SETTINGS.capitalKRW, DEFAULT_SETTINGS.aiDailyBudgetKRW]);
});

// ── 9 ──────────────────────────────────────────────────────────────
test('9 ⚙ 숫자 칸을 비우고 저장하면 예전 값 그대로 (0 으로 저장 안 함) · 0 이하·범위 밖은 예전 값·끝값', () => {
  const c = { dailyLossPct: 3, aiDailyBudgetKRW: 5000, maxOpen: 3, feePct: 0.04, capitalKRW: 1e6, maxLossPct: 1.5, minConfidence: 65, schedule: { noEntryMin: 10 } };
  const vals = { dailyLossPct: '', aiDailyBudgetKRW: '  ', maxOpen: '0', feePct: '0', capitalKRW: '-5', maxLossPct: '', minConfidence: '70', noEntryMin: '15' };
  const kept = numsSave(c, k => vals[k] ?? null, Object.keys(vals));
  assert.equal(c.dailyLossPct, 3); assert.equal(c.aiDailyBudgetKRW, 5000); assert.equal(c.capitalKRW, 1e6);
  assert.equal(c.maxOpen, 1); assert.equal(c.feePct, 0.01);
  assert.equal(c.minConfidence, 70); assert.equal(c.schedule.noEntryMin, 15);
  assert.equal(c.maxLossPct, 1.5, 'maxLossPct 빈 칸은 main.js 가 따로 (매수 강도 따라감)');
  assert.equal(kept, 3, '빈 칸 2 + 0 이하 1');
  const main = read('app/js/main.js');
  assert.match(main, /const numKept = numsSave\(c, k => f\.elements\[k\]\?\.value \?\? null, NUMS\);/);
  assert.match(main, /예전 값 그대로예요/);
});

// ── 10 ─────────────────────────────────────────────────────────────
test('10 AI 예산을 하루 중간에 낮춰도 브레이커가 "비용 새는 고장"으로 안 봄 (그날 가장 큰 예산) · 텔레그램도 같은 이유', () => {
  const { e } = engine('dry');
  Object.assign(e.cfg, { aiDailyBudgetKRW: 10000, usdKrw: 1400, breakerHardStop: true });
  e.st.day.aiKRW = 9000; delete e.st.day.capKRW;
  let t = Date.now();
  const lv = () => { const [d] = e.breaker.tick([{ agentId: 'FIRM', sample: { agentId: 'FIRM', sessionId: 'd', ts: t += 5000, ...e.usage, model: 'm', usd: e.st.day.aiKRW / e.cfg.usdKrw }, progressing: true }], t); return d.state.level; };
  assert.equal(lv(), 'healthy');
  e.cfg.aiDailyBudgetKRW = 5000;
  for (let i = 0; i < 4; i++) assert.equal(lv(), 'healthy', '낮춘 예산 × 1.5 = 7,500 < 9,000 이어도 그대로');
  assert.equal(e.capKRW(), 10000);
  e.cfg.aiDailyBudgetKRW = 20000; assert.equal(e.capKRW(), 20000, '올리면 바로');
  e.st.day = { ...e.st.day, date: 'next', aiKRW: 0 }; delete e.st.day.capKRW; e.cfg.aiDailyBudgetKRW = 5000;
  assert.equal(e.capKRW(), 5000, '날짜가 바뀌면 그때 예산부터');
  e.st.day.aiKRW = 20000;
  let lvl = 'healthy'; for (let i = 0; i < 6 && lvl === 'healthy'; i++) lvl = lv();
  assert.notEqual(lvl, 'healthy', '정말 새면 그대로 막음');
  assert.match(read('app/js/notify.js'), /\$\{eng\.brakeWhy \|\| '오류·거절이 이어짐'\}/);
  assert.match(read('app/js/engine.js'), /this\.brakeWhy = d\.state\.cause \? why : '';/);
});
