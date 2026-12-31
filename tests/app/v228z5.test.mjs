// ☁️ v228 z5회차 (폰·서버 앱): 🆘 맞추기가 체결 목록을 못 읽으면 지우지 않음 · 못 맞춘 🆘 코인은 서버가 팔지 않음 · 끄기 끝 기록 받는 동안 서버 보유가 폰 보유로 저장되지 않음
//  · 보유·주문 기록은 바로 서버 디스크 사본에 (매수는 그 뒤에) · 🆘 는 서버 매도 주문만 취소 · 끄기 뒤 길별·곁 일 하루 수·어젯밤 몫·다시 사기 수 이어받음 · 근무가 꺼져 있으면 0개 기다림 안 함
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { makeFakeSrv, CFG, memLS, tick, until } = await import('./fakesrv.mjs');
const S = await import('../../app/js/store.js');
const SM = await import('../../app/js/srvmode.js');
const VW = await import('../../app/js/viewer.js');
const H = await import('../../app/js/srvhost.js');
const SOS = await import('../../app/js/sos.js');
const BX = await import('../../app/js/bithumb.js');
const MD = await import('../../server/mode.mjs');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

// ── #1 🆘 맞추기: 체결 목록을 못 읽으면 (429) 잔고로 넘어가지 않음 · 잔고만으론 '아직 있음' 확정 안 함 · 못 맞춘 코인은 서버가 팔지 않음
function sosEngine({ acc, orders = null, base = 0 } = {}) {
  const pos = { id: 'p1', market: 'KRW-XRP', name: 'XRP', qty: 100, entry: 800, stop: 760, mode: 'live' };
  const e = {
    cfg: { mode: 'live', feePct: 0.04 }, prices: { 'KRW-XRP': 690 }, closes: 0, sells: 0,
    st: { positions: [pos], coinBase: { 'KRW-XRP': { base, at: Date.now() - 3600e3 } } },
    api: { accounts: async () => acc, orders: orders || (async () => { throw Object.assign(new Error('429 too many requests'), { status: 429 }); }) },
    closing: new Set(), broker: { sell: async () => { e.sells++; return { qty: 100, avg: 690, fee: 0, proceeds: 69000 }; } },
    async close(p, why, px) { this.closes++; const f = await this.broker.sell(this.st, p, px, why); this.st.positions = this.st.positions.filter(x => x !== p); return f; },
    save() {},
  };
  return { e, pos };
}
const OWNER1000 = [{ currency: 'XRP', balance: '1000', locked: '0' }, { currency: 'KRW', balance: '70000' }];

test('z5 #1 🆘 맞추기: 빗썸 체결 목록을 못 읽음(429) → ok:false (맞출 일을 남김) · 잔고(대표님 1000 XRP)로 "아직 있어요" 라고 지우지 않음', async () => {
  const { e } = sosEngine({ acc: OWNER1000, base: 0 });
  const r = await H.extsellBook(e, e.st.positions[0], { at: Date.now() - 30e3, v: 100 });
  assert.equal(r.ok, false, r.msg); assert.match(r.msg, /체결 기록을 못 읽었어요/);
  assert.equal(e.st.positions.length, 1); assert.equal(e.closes, 0); assert.equal(e.sells, 0);
  // findSosOrder: 못 읽음 = err (없음과 다름)
  assert.deepEqual(await H.findSosOrder(e, 'KRW-XRP', { at: Date.now(), v: 100 }), { err: true });
  // 목록을 다 읽었고 그 시각 그 매도 체결이 없음 → 안 팔린 것 (장부 그대로 · 맞출 일은 끝)
  const n = sosEngine({ acc: OWNER1000, orders: async () => [] });
  const rn = await H.extsellBook(n.e, n.e.st.positions[0], { at: Date.now() - 30e3, v: 100 });
  assert.equal(rn.ok, true); assert.equal(rn.none, true); assert.equal(n.e.st.positions.length, 1); assert.equal(n.e.closes, 0);
  // 시각이 없어 목록으로 못 찾음 + 잔고가 서버 몫을 덮음 (원래 가진 양 0) → 잔고만으론 확정 안 함
  const b = sosEngine({ acc: OWNER1000, orders: async () => [] });
  const rb = await H.extsellBook(b.e, b.e.st.positions[0], {});
  assert.equal(rb.ok, false); assert.doesNotMatch(rb.msg, /아직 있어요/); assert.equal(b.e.st.positions.length, 1);
  // 양을 모르는데 그 시간대 매도가 둘 → ambig (잔고 길 · 확정 안 함)
  const at = Date.now() - 30e3, two = [1, 2].map(i => ({ uuid: 'u' + i, side: 'ask', market: 'KRW-XRP', volume: '100', executed_volume: '100', created_at: new Date(at + i * 1e3).toISOString() }));
  const a = sosEngine({ acc: OWNER1000, orders: async ({ state }) => (state === 'done' ? two : []) });
  assert.deepEqual(await H.findSosOrder(a.e, 'KRW-XRP', { at }), { ambig: true });
  assert.equal((await H.extsellBook(a.e, a.e.st.positions[0], { at })).ok, false);
});

test('z5 #1 서버 앱: 못 맞춘 🆘 코인(sosHold) → engine.close 가 손절·지금 매도를 안 냄 (장부 맞추기 "sos" 만) · 새 매수도 쉼 · 목록에서 빠지면 다시 · runner 가 근무 켜기 전에 보냄', async () => {
  const pos = { id: 'p1', market: 'KRW-XRP', name: 'XRP', qty: 100, entry: 800, stop: 760, mode: 'live' };
  const sent = [];
  const e = { cfg: { mode: 'live' }, st: { positions: [pos], day: {}, kill: false, auto: null }, timer: 1, prices: { 'KRW-XRP': 690 }, tick: async () => {}, equity: () => 1e6, reload() {}, toggleKill() {}, start() {}, stop() {},
    block: () => '', async close(p, why) { sent.push([p.market, why]); return true; }, ui: { say() {}, alert() {} } };
  const logs = [];
  const h = H.makeSrvHost({ engine: e, S: { settings: () => ({}), rawOf: () => '{}', storeIssue: {} }, ls: memLS({ 'pt.srvHost': '1' }), emit: () => {}, ui: {}, setI: () => 0, log: t => logs.push(t) });
  const r = await h.api.cmd('sosHold', { ms: ['KRW-XRP', 'bad market'] });
  assert.equal(r.ok, true); assert.deepEqual(r.ms, ['KRW-XRP']);
  await e.close(pos, 'stop', 690); await e.close(pos, 'manual', 690);
  assert.deepEqual(sent, [], '손절·지금 매도 안 냄 (그 보유는 폰이 이미 팔았을 수 있음 = 대표님 코인)');
  assert.ok(logs.some(t => /🆘/.test(t)), '알림');
  assert.match(e.block('enter', 'KRW-XRP'), /🆘/); assert.equal(e.block('enter', 'KRW-BTC'), '');
  await e.close(pos, 'sos', 690); assert.deepEqual(sent, [['KRW-XRP', 'sos']], '장부 맞추기는 통과');
  await h.api.cmd('sosHold', { ms: [] });
  await e.close(pos, 'stop', 690); assert.deepEqual(sent.at(-1), ['KRW-XRP', 'stop'], '맞춘 뒤 다시 손절');
  // runner: 근무 켜기 전에 · 기록을 맞추기 전·뒤에 sosHold 를 보냄 · 폰 명령으로는 못 보냄
  const rs = read('server/runner.mjs');
  assert.match(rs, /await syncSosHold\(true\); \/\/ 근무 켜기 전에/);
  assert.match(rs, /await syncSosHold\(\);[^\n]*\n\s*await ctl\.applySos\(\);/);
  const L = await import('../../server/lib.mjs');
  assert.ok(!L.CMDS.has('sosHold'));
});

// ── #2 끄기 끝: 기록을 받는 동안(await) 화면용 서버 보유가 엔진에 남지 않음
test('z5 #2 끄기 끝: 기록 받기(느린 LTE) 중 ⏸ 저장·지금 매도 → 이 폰 보유 0 · 주문 없음', async () => {
  const F = makeFakeSrv();
  mem.clear();
  mem.set('pt.settings', JSON.stringify({ relayIP: CFG.relayIP, mode: 'live' }));
  mem.set('pt.state', JSON.stringify({ positions: [], orderIntents: [], day: {} }));
  F.fence = 'on'; F.mode = { mode: 'on', sid: 'aaaaaaaaaaaaaaaa', phase: 'idle' };
  F.pos = [{ m: 'KRW-XRP', n: 'XRP', q: 10, e: 1000, s: 950, tg: 1100 }];
  F.recs = { journal: [{ at: 5, pid: 'x', market: 'KRW-XRP', pnl: -10 }] };
  let slow = 0; const orders = [];
  const fetchImpl = async (u, i) => { if (String(u).includes('/srv/mode/records')) { slow++; await tick(200); } return F.fetch(u, i); };
  const engine = { cfg: { ...CFG, mode: 'live' }, st: S.state(), prices: {}, timer: 1,
    stop() { this.timer = null; }, start() { this.timer = 1; }, reload() { this.st = S.state(); }, save() { S.saveState(this.st); },
    async sellNow(id) { const p = this.st.positions.find(x => x.id === id); if (p) orders.push(id); } };
  const v = VW.makeViewer({ engine, ui: { say() {}, busy() {}, stage() {}, fx() {}, alert() {} }, doc: null, ls: globalThis.localStorage, dev: 'd1', fetchImpl, setI: () => 0, setT: f => setTimeout(f, 1), LP: null, toast: () => {}, tgMute: () => {}, pushLog: () => {}, confirm: () => true, onLeave: () => { engine.reload(); } });
  try {
    v.enter('aaaaaaaaaaaaaaaa');
    assert.ok(await until(() => v.V.M.snapAt && engine.st.positions.length === 1));
    F.mode.sid2 = 'bbbbbbbbbbbbbbbb'; F.finishOff();
    const m = await (await F.fetch('https://3-38-120-15.sslip.io/srv/mode', { headers: { 'x-relay-key': CFG.relayKey } })).json();
    const p = v.finishOff(m);
    await until(() => slow > 0);
    assert.equal(engine.st.positions.length, 0, '기록을 받기 전에 서버 보유를 버림');
    engine.st.kill = true; engine.save(); await engine.sellNow('srv:KRW-XRP');
    await p;
    assert.deepEqual(S.state().positions, [], '이 폰 보유 0'); assert.deepEqual(orders, [], '서버 코인 매도 안 냄');
  } finally { BX.setOrderGate(null); S.setLeaseHold(''); }
});

// ── #3 보유·주문 기록은 바로 서버 디스크 사본에 · 매수는 그 뒤에 보냄 (못 쓰면 매수 안 함 · 매도는 보냄)
test('z5 #3 서버 앱: 보유·주문 기록이 바뀐 저장 → __ptDurable(state) 바로 · 매수 주문은 사본이 쓰인 뒤에 · 못 쓰면 매수 안 보냄 · 매도는 보냄', async () => {
  let hook = null, raw = '{}', dur = [], durOk = true, release = null;
  const Sx = { settings: () => ({}), rawOf: k => (k === 'state' ? raw : '{}'), storeIssue: {}, setStateHook: f => { hook = f; } };
  const durableFn = async r => { dur.push(r); if (release) await new Promise(res => { release = res; }); return durOk; };
  const e = { cfg: { mode: 'live' }, st: { positions: [], orderIntents: [], day: {}, kill: false, auto: null }, timer: null, prices: {}, tick: async () => {}, equity: () => 1e6, reload() {}, toggleKill() {}, start() {}, stop() {}, close: async () => {} };
  const h = H.makeSrvHost({ engine: e, S: Sx, ls: memLS({ 'pt.srvHost': '1' }), emit: () => {}, ui: {}, setI: () => 0, durableFn });
  try {
    assert.equal(typeof hook, 'function');
    const st = { positions: [], orderIntents: [{ id: 'i1', market: 'KRW-BTC', side: 'bid' }] };
    hook(st); await tick(5); assert.equal(dur.length, 0, '서버 모드가 아니면 (mode 전) 안 씀');
    h.api.mode(true);
    raw = JSON.stringify(st); hook(st); await tick(5); assert.equal(dur.length, 1); assert.equal(dur[0], raw);
    hook(st); await tick(5); assert.equal(dur.length, 1, '보유·주문 기록이 같으면 다시 안 씀');
    // 매수: 사본이 쓰일 때까지 보내지 않음
    const sent = [];
    const api = new BX.Bithumb({ key: 'k', secret: 's' }, async (u, i) => { sent.push(JSON.parse(i.body).side); return { ok: true, status: 201, text: async () => JSON.stringify({ uuid: 'u' + sent.length }) }; });
    release = () => {};
    const st2 = { positions: [], orderIntents: [{ id: 'i2', market: 'KRW-BTC', side: 'bid' }] }; raw = JSON.stringify(st2); hook(st2);
    const pb = api.buyMarketKRW('KRW-BTC', 10000);
    await tick(20); assert.deepEqual(sent, [], '사본 쓰기 전엔 안 보냄');
    release(); await pb; assert.deepEqual(sent, ['bid']);
    release = null;
    // 사본을 못 씀 → 매수 안 보냄 (결과를 아는 실패) · 매도는 보냄 (손절을 막지 않음)
    durOk = false;
    const st3 = { positions: [{ id: 'p', qty: 1 }], orderIntents: [] }; raw = JSON.stringify(st3); hook(st3);
    await assert.rejects(api.buyMarketKRW('KRW-BTC', 10000), /디스크/);
    assert.deepEqual(sent, ['bid']);
    await api.sellMarket('KRW-BTC', 1); assert.deepEqual(sent, ['bid', 'ask']);
    // runner: exposeFunction __ptDurable → mirror.store (fsync) · 꺼짐이면 false
    const rs = read('server/runner.mjs');
    assert.match(rs, /exposeFunction\('__ptDurable', raw => durableState\(raw\)\)/);
    assert.match(rs, /function durableState\(raw\) \{[\s\S]{0,200}!ctl\.shouldTrade\(\)\) return false;[\s\S]{0,120}mirror\.store\(\[\{ k: 'state', raw \}\]\)/);
    assert.match(read('app/js/store.js'), /export const setStateHook/);
  } finally { BX.setPreSend(null); }
});

// ── #4 🆘 팔기: 대표님 빗썸 앱 매도 주문은 취소하지 않음
test('z5 #4 🆘 팔기: 묶인 매도 중 서버 것만 취소 (서버 기록 uuid · 기록이 없으면 보유가 생긴 뒤 · 양 이하) · 대표님 지정가 매도(O1)는 그대로 · 취소한 주문을 알림', async () => {
  const mk = () => {
    const w = { free: 0, locked: 60, cancelled: [], sold: [] };
    const open = [{ uuid: 'S1', side: 'ask', market: 'KRW-X', volume: '10', price: '1100', created_at: new Date(Date.now() - 600e3).toISOString() },
      { uuid: 'O1', side: 'ask', market: 'KRW-X', volume: '50', price: '1500', created_at: new Date(Date.now() - 5 * 864e5).toISOString() }];
    w.api = {
      accounts: async () => [{ currency: 'X', balance: String(w.free), locked: String(w.locked) }],
      orders: async ({ state }) => (state === 'wait' ? open.filter(o => !w.cancelled.includes(o.uuid)) : []),
      cancel: async u => { w.cancelled.push(u); const o = open.find(x => x.uuid === u); w.free += +o.volume; w.locked -= +o.volume; },
      sellMarket: async (m, v) => { w.sold.push(+v); w.free -= +v; return { uuid: 'Z' }; },
    };
    return w;
  };
  const opened = Date.now() - 3600e3;
  // 서버 기록 (uuid)
  const a = mk();
  const r = await SOS.sosSell({ api: a.api, pos: { m: 'KRW-X', q: 10, o: opened, ask: [{ u: 'S1' }] }, px: 1000, sleep: async () => {} });
  assert.equal(r.ok, true, r.msg); assert.deepEqual(a.cancelled, ['S1']); assert.deepEqual(a.sold, [10]); assert.match(r.msg, /서버 매도 주문 1건 취소함 \(S1\)/);
  // 기록 없음 (예전 서버): 보유가 생긴 뒤 · 양 이하만
  const b = mk();
  await SOS.sosSell({ api: b.api, pos: { m: 'KRW-X', q: 10, o: opened }, px: 1000, sleep: async () => {} });
  assert.deepEqual(b.cancelled, ['S1']);
  // 보유를 모름 (o 없음) · 서버 기록이 비어 있음 → 아무것도 취소 안 함 · 묶여 있어요
  for (const pos of [{ m: 'KRW-X', q: 10 }, { m: 'KRW-X', q: 10, o: opened, ask: [] }]) {
    const c = mk();
    const rc = await SOS.sosSell({ api: c.api, pos, px: 1000, sleep: async () => {} });
    assert.equal(rc.ok, false); assert.equal(rc.locked, true); assert.deepEqual(c.cancelled, []); assert.deepEqual(c.sold, []);
  }
  assert.equal(SOS.srvAsk({ uuid: 'O1', side: 'ask', volume: '50', created_at: new Date(opened + 1e3).toISOString() }, { q: 10, o: opened }), false, '보유 양보다 많은 매도는 대표님 것');
  // 서버 페이지: 보유 줄에 그 코인 매도 기록 (보유가 생긴 뒤 것만)
  const e = { cfg: { mode: 'live' }, st: { positions: [{ id: 'p', market: 'KRW-X', qty: 10, entry: 1, openedAt: opened }], srvOrd: [{ m: 'KRW-X', s: 'ask', u: 'S1', at: opened + 5e3 }, { m: 'KRW-X', s: 'ask', u: 'OLD', at: opened - 3600e3 }, { m: 'KRW-X', s: 'bid', u: 'B', at: opened }, { m: 'KRW-X', s: 'ask', t: 'limit', p: 1100, v: 10, at: opened + 9e3 }] }, prices: {} };
  assert.deepEqual(H.stSlice(e).pos[0].ask, [{ u: 'S1' }, { at: opened + 9e3, p: 1100, v: 10 }]);
});

// ── #5 끄기 뒤 하루 장부: 엔진이 st.day 에 쓰는 숫자 전부 · carry · reDay
test('z5 #5 끄기 뒤 이어받기: 엔진이 st.day 에 쓰는 숫자 칸이 모두 (fast·lead·cs·aiSide·…) stSlice → mode.json(dayClean) → carryDay 로 남음 · carry · reDay', () => {
  const today = VW.kstToday(Date.now());
  // 엔진 소스에서 st.day.X 에 쓰는 칸을 모음
  const keys = new Set();
  for (const f of fs.readdirSync(new URL('../../app/js/', import.meta.url))) {
    if (!f.endsWith('.js')) continue;
    const src = read('app/js/' + f);
    for (const m of src.matchAll(/(?:st|this\.st)\.day\.([A-Za-z][A-Za-z0-9]*)\s*(?:\+\+|\+=|-=|=(?!=)|\|\|=)/g)) keys.add(m[1]);
    for (const m of src.matchAll(/(?:st|this\.st)\.day\[\s*'([A-Za-z][A-Za-z0-9]*)'\s*\]/g)) keys.add(m[1]);
  }
  for (const k of ['fast', 'lead', 'cs', 'aiSide', 'carry']) assert.ok(keys.has(k), k);
  const SKIP = new Set(['date', 'blocked']);
  const day = { date: today };
  let i = 1; for (const k of keys) if (!SKIP.has(k)) day[k] = 1000 + i++;
  const srv = { st: { positions: [], day, reDay: { d: today, n: { 'KRW-XRP': 2 } } }, cfg: { mode: 'live' }, prices: {} };
  const sl = H.stSlice(srv, { trades: [] }).day;
  const cleaned = MD.dayClean(JSON.parse(JSON.stringify(sl)));
  const st = { positions: [], day: { date: today, trades: 0, realized: 5000, aiKRW: 0, startEquity: 1e7, fast: 1 }, reDay: { d: today, n: { 'KRW-XRP': 1, 'KRW-ETH': 1 } } };
  assert.equal(VW.carryDay(st, cleaned, today), true);
  const map = { trades: 'trades', realized: 'realized', aiKRW: 'aiKRW', startEquity: 'startEquity' };
  for (const k of keys) {
    if (SKIP.has(k)) continue;
    if (k === 'startEquity') continue; // 폰 값이 있으면 폰 것
    if (k === 'realized') { assert.equal(st.day.realized, day.realized, 'realized 작은 쪽'); continue; }
    assert.equal(st.day[map[k] || k], day[k], `st.day.${k} 이어받음`);
  }
  assert.deepEqual(st.reDay, { d: today, n: { 'KRW-XRP': 2, 'KRW-ETH': 1 } }, '코인별 다시 사기 수 큰 쪽');
  // 폰 실현 손익이 더 작으면 carry 도 폰 것
  const st2 = { positions: [], day: { date: today, realized: -1, carry: 7 } };
  VW.carryDay(st2, { d: today, real: 0, carry: 20000 }, today); assert.equal(st2.day.carry, 7);
  const st3 = { positions: [], day: { date: today, realized: 0 } };
  VW.carryDay(st3, { d: today, real: 0, carry: 20000 }, today); assert.equal(st3.day.carry, 20000);
});

// ── #6 근무가 꺼져 있으면 0개 기다림 안 함
test('z5 #6 켜기: 보유가 있는데 근무가 꺼짐 → 기다리지 않음 (손절을 아무도 안 봄 · ▶ 근무 시작 뒤 다시) · 기다리는 중 근무가 꺼지면 안내를 바꿈', async () => {
  const F = makeFakeSrv();
  mem.clear();
  mem.set('pt.settings', JSON.stringify({ relayIP: CFG.relayIP, mode: 'live' }));
  const XRP = { id: 'p1', market: 'KRW-XRP', name: 'XRP', qty: 10, entry: 1000, cost: 10000, stop: 950, target: 1100 };
  mem.set('pt.state', JSON.stringify({ positions: [XRP], orderIntents: [], day: {} }));
  BX.setOrderGate(null); S.storeIssue.switchHold = 0; S.setLeaseHold('');
  const polls = []; let t = 1e12;
  const engine = { cfg: { ...CFG, mode: 'live' }, st: { positions: [XRP], orderIntents: [], day: {}, kill: false, auto: null }, prices: {}, timer: null,
    stop() { this.timer = null; }, start() { this.timer = 1; }, reload() {}, save() {}, api: { orders: async () => [], accounts: async () => [] } };
  const v = VW.makeViewer({ engine, ui: { say() {}, busy() {}, stage() {}, fx() {}, alert() {} }, doc: null, ls: globalThis.localStorage, dev: 'd1', fetchImpl: (u, i) => F.fetch(u, i), setI: f => { polls.push(f); return 0; }, setT: f => setTimeout(f, 1), now: () => (t += 1000), LP: null, toast: () => {}, tgMute: () => {}, pushLog: () => {}, confirm: () => true, onLeave: () => {} });
  try {
    const r = await v.turnOn();
    assert.equal(r.ok, false); assert.equal(r.stopped, true); assert.equal(r.waiting, undefined); assert.match(r.msg, /근무가 꺼져 있어/);
    assert.equal(v.waiting, null, '기다림 안 함'); assert.equal(S.storeIssue.switchHold, 0, '새 매수 멈춤 안 걸림');
    // 근무 중이면 기다림 · 그 뒤 근무가 꺼지면 안내가 바뀜
    engine.timer = 1;
    const r2 = await v.turnOn(); assert.equal(r2.waiting, true); assert.match(r2.msg, /손절·목표·시간 정리는 그대로/);
    engine.timer = null; t += SM.SM.zeroPollMs + 1000;
    polls.find(f => /zeroPollMs/.test(String(f)))();
    assert.match(v.waiting.msg, /근무가 꺼져 있어/);
    engine.timer = 1; t += SM.SM.zeroPollMs + 1000;
    polls.find(f => /zeroPollMs/.test(String(f)))();
    assert.match(v.waiting.msg, /손절·목표·시간 정리는 그대로/);
    assert.match(read('app/js/main.js'), /if \(n0 && !engine\.timer\) \{ srvProg\(`✗ \$\{SM_MSG\.waitStopped\(n0\)\}`\); return; \}/);
  } finally { try { v.cancelWait(); } catch { /* 그대로 */ } BX.setOrderGate(null); S.storeIssue.switchHold = 0; S.setLeaseHold(''); }
});
