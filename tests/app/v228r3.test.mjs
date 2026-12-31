// ☁️ v228 3회차 고침 (폰·서버 앱 쪽): 취소 확인 못 한 지정가 매수 · 서버 프로그램이 죽은 채 펜스 강제 끄기
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { makeFakeSrv, CFG, memLS, until } = await import('./fakesrv.mjs');
const S = await import('../../app/js/store.js');
const SM = await import('../../app/js/srvmode.js');
const VW = await import('../../app/js/viewer.js');
const BX = await import('../../app/js/bithumb.js');
const H = await import('../../app/js/srvhost.js');
const { Broker } = await import('../../app/js/broker.js');
const fs = await import('node:fs');
// 서버 페이지와 같게 (makeSrvHost 가 host 일 때 guardBroker) · 시험에서는 하위 클래스만 감쌈 (폰 Broker 는 그대로)
const srvBroker = (api, cfg) => { class SB extends Broker {} const b = new SB(api, cfg); assert.equal(H.guardBroker(b, { sleep: async () => {} }), true); return b; };

// 빗썸 흉내: 지정가는 걸린 채('wait') · 취소는 429 (꺼질 때까지)
function fakeBithumb() {
  const calls = [], book = new Map(); let fail429 = true;
  const api = {
    async accounts() { return [{ currency: 'KRW', balance: '1000000', locked: '0' }]; },
    async orderbook() { return [{ orderbook_units: [{ ask_price: 100, bid_price: 99 }] }]; },
    async buyLimit(m, p, v) { calls.push(['buyLimit', m]); const u = 'L' + (book.size + 1); book.set(u, { uuid: u, market: m, side: 'bid', ord_type: 'limit', price: String(p), volume: String(v), state: 'wait', created_at: new Date().toISOString(), executed_volume: '0', trades: [] }); return { uuid: u }; },
    async order(u) { return { ...book.get(u) }; },
    async cancel(u) { calls.push(['cancel', u]); if (fail429) throw new Error('HTTP 429'); const o = book.get(u); if (o) o.state = 'cancel'; },
    async buyMarketKRW(m, krw) { calls.push(['buyMarket', m, krw]); return { uuid: 'M1' }; },
    async orders({ market, state }) { return [...book.values()].filter(o => o.market === market && o.state === state).map(o => ({ ...o })); },
  };
  return { api, calls, book, ok: () => { fail429 = false; } };
}

test('3회차: 지정가 매수 취소를 확인 못 하면 시장가로 또 사지 않고 주문 기록을 남김 · 끄기 F3/F5 는 기록 없이 걸린 서버 주문도 봄', { timeout: 60e3 }, async () => {
  const B = fakeBithumb();
  const st = { positions: [], orderIntents: [], cash: 1e6 };
  const b = srvBroker(B.api, { mode: 'live', feePct: 0.04, slippagePct: 0 });
  await assert.rejects(b.buy(st, 'KRW-XRP', 10000, 100, {}), /결과를 아직 몰라요|취소를 아직 확인 못/);
  assert.equal(B.calls.filter(c => c[0] === 'buyMarket').length, 0, '시장가로 또 사지 않음 (두 번 사기 방지)');
  assert.equal(st.orderIntents.length, 1, '기록 남김 → 나중에 잔고·주문 목록으로 맞춤 (그사이 같은 코인 안 삼)');
  assert.equal([...B.book.values()].filter(o => o.state === 'wait').length, 1);
  // 끄기 F3/F5: 주문 기록이 사라진 경우까지 (예전 버전이 남긴 고아 주문) → coinBase.at 뒤에 생긴 매수 주문은 서버 것
  const eng = { cfg: { mode: 'live' }, st, api: B.api, prices: { 'KRW-XRP': 100 } };
  st.orderIntents = [];
  assert.ok(st.coinBase?.['KRW-XRP']?.at > 0);
  // 🔧 4회차: 적어 둔 것도 없으면 누구 것인지 모름 → 취소하지 않고 멈춤 (대표님 주문일 수 있음)
  const nc = () => B.calls.filter(c => c[0] === 'cancel').length, nc0 = nc();
  const c0 = await H.offCancel(eng, { markets: ['KRW-XRP'] });
  assert.deepEqual([c0.ok, c0.unk, nc()], [false, ['KRW-XRP'], nc0], '모르는 주문은 안 건드림');
  H.notePlaced(st, { market: 'KRW-XRP', side: 'bid', ord_type: 'limit', price: '100' }, 'L1'); // 서버 페이지는 tapOrders 가 주문마다 적음
  const c1 = await H.offCancel(eng, { markets: ['KRW-XRP'] });
  assert.deepEqual([c1.ok, c1.n, c1.left], [true, 1, 1], '취소가 안 먹으면 남은 수 → 끄기 멈춤');
  const v1 = await H.offVerify(eng, { markets: ['KRW-XRP'] });
  assert.equal(v1.ok, false, '걸린 서버 주문이 남으면 쉬지 않음 (폰에 넘기지 않음)');
  B.ok();
  const c2 = await H.offCancel(eng, { markets: [] });
  assert.deepEqual([c2.ok, c2.n, c2.left], [true, 1, 0], '24시간 안 거래한 코인은 넘겨받은 목록이 비어도 봄');
  assert.equal((await H.offVerify(eng, { markets: ['KRW-XRP'] })).ok, true);
  // 대표님이 서버가 그 코인을 마지막으로 거래하기 전에 건 주문 · 방향 없는 주문은 안 건드림
  B.book.set('own', { uuid: 'own', market: 'KRW-XRP', side: 'bid', state: 'wait', created_at: new Date(st.coinBase['KRW-XRP'].at - 3600e3).toISOString() });
  assert.equal(H.srvOrder(B.book.get('own'), [], st.coinBase), false);
  assert.equal((await H.offVerify(eng, { markets: ['KRW-XRP'] })).ok, true);
});

test('3회차: reconcileBuy 는 걸린 앱 주문 취소가 확인될 때만 결과를 정함 (아니면 기록 남김)', { timeout: 30e3 }, async () => {
  const B = fakeBithumb();
  const b = srvBroker(B.api, { mode: 'live', feePct: 0.04, slippagePct: 0 });
  await B.api.buyLimit('KRW-XRP', 100, 99.96);
  const o = B.book.get('L1');
  const it = { market: 'KRW-XRP', side: 'bid', at: Date.now() - 1e3, krw: 10000, price: 100, coinBefore: 0, krwBefore: 1e6, lims: [{ price: 100, vol: 99.96 }] };
  assert.equal(+o.price, 100);
  await assert.rejects(b.reconcileBuy(it, 100), /취소를 아직 확인 못/);
  B.ok();
  assert.equal(await b.reconcileBuy(it, 100), null, '취소 확인 뒤 잔고가 안 늘었으면 안 산 것');
});

const P = m => ({ m, n: m.slice(4), q: 10, e: 1000, s: 980, tg: 1050, via: 'meet', o: 1 });
const el = () => ({ innerHTML: '', textContent: '', className: '', dataset: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
function rig(F, ls, doc) {
  const engine = { cfg: { ...CFG, mode: 'live' }, st: { positions: [], day: {}, kill: false, auto: null }, prices: {}, timer: null, stop() {}, start() {}, reload() { this.st = { positions: [], day: {} }; } };
  const v = VW.makeViewer({ engine, ui: {}, doc, ls, dev: 'd1-x', fetchImpl: (u, i) => F.fetch(u, i), setI: () => 0, setT: () => 0, LP: null, toast() {}, tgMute() {}, pushLog() {}, confirm: () => true });
  return { v, engine };
}
const done = v => { try { v.leave(); } catch { /* 그대로 */ } S.setLeaseHold(''); BX.setOrderGate(null); };

for (const kind of ['502', 'mode-on']) {
  test(`3회차: 펜스 꺼짐 + 서버 상태 ${kind === '502' ? '모름 (서버 프로그램 죽음 · pt-fence off --force)' : '아직 켜짐'} → 서버 보유 카드 (🆘 팔기 · 팔기만 문지기) · 다시 열어도 그대로`, async () => {
    mem.clear();
    const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' }; F.pos = [P('KRW-XRP'), P('KRW-SOL')];
    const ls = memLS(); SM.saveOn({ on: true, sid: 's1', handed: true, at: Date.now() }, ls);
    const els = { 'srv-banner': el(), 'srv-chip': el() };
    const doc = { hidden: false, getElementById: id => els[id] || null, querySelectorAll: () => [], addEventListener() {} };
    const { v } = rig(F, ls, doc);
    v.enter('s1');
    assert.ok(await until(() => v.V.M.pos.length === 2));
    F.fence = 'off';
    if (kind === '502') { const f0 = F.fetch; F.fetch = async (u, i) => (String(u).includes('/srv/') ? new Response('bad gateway', { status: 502 }) : f0(u, i)); }
    for (let i = 0; i < 3 && v.on; i++) { v.V.checking = false; await v.recheck(); }
    v.paint();
    assert.equal(v.on, false);
    assert.deepEqual((v.V.stale?.held || []).map(p => p.m), ['KRW-XRP', 'KRW-SOL'], '서버 코인 카드');
    assert.ok(/data-sos-sell/.test(els['srv-banner'].innerHTML), '🆘 팔기 버튼');
    assert.ok(BX.orderGate(), '팔기만 문지기');
    assert.equal(SM.loadOn(ls).held, 1);
    if (kind === '502') assert.equal(v.V.stale.why, SM.SM_MSG.staleDown);
    done(v);
    const b = rig(F, ls, doc);
    assert.equal(await b.v.boot({ ver: 'srv-5.1' }), 'stale');
    assert.deepEqual((b.v.V.stale?.held || []).map(p => p.m), ['KRW-XRP', 'KRW-SOL'], '다시 열어도 카드');
    done(b.v);
  });
}

test('3회차: 다시 열 때 펜스 꺼짐 + /srv/* 502 세 번 → 카드 (목록이 없으면 모름 · 빗썸 앱 확인)', async () => {
  mem.clear();
  const F = makeFakeSrv(); F.fence = 'off';
  const f0 = F.fetch; F.fetch = async (u, i) => (String(u).includes('/srv/') ? new Response('bad gateway', { status: 502 }) : f0(u, i));
  const ls = memLS(); SM.saveOn({ on: true, sid: 's1', handed: true, at: Date.now() }, ls);
  const els = { 'srv-banner': el(), 'srv-chip': el() };
  const doc = { hidden: false, getElementById: id => els[id] || null, querySelectorAll: () => [], addEventListener() {} };
  const { v } = rig(F, ls, doc);
  assert.equal(await v.boot({ ver: 'srv-5.1' }), 'checking');
  for (let i = 0; i < 3 && v.on; i++) { v.V.checking = false; await v.recheck(); }
  assert.equal(v.on, false);
  assert.ok(Array.isArray(v.V.stale?.held), '카드 (빈 목록 = 모름)');
  assert.equal(SM.loadOn(ls).held, 1);
  done(v);
});

test('3회차: 폰(서버 모드 아님)의 broker.js 는 v226.8 그대로 · 감싸기는 서버 페이지에서만 · 한 번만', () => {
  const host = fs.readFileSync(new URL('../../app/js/srvhost.js', import.meta.url), 'utf8');
  assert.match(host, /if \(host && engine\?\.broker\) guardBroker\(engine\.broker\)/);
  class SB extends Broker {} const b = new SB({}, { mode: 'live' });
  assert.equal(H.guardBroker(b), true); assert.equal(H.guardBroker(b), false, '두 번 안 감쌈');
  assert.notEqual(Broker.prototype._waitFill, SB.prototype._waitFill);
  assert.equal(Object.getOwnPropertySymbols(Broker.prototype).length, 0, '폰 Broker 는 안 건드림');
});

test('3회차: srvMaybeHeld 표 · 주인이 되는 규칙은 그대로', () => {
  assert.equal(VW.srvMaybeHeld(null), true);
  assert.equal(VW.srvMaybeHeld({ mode: 'on' }), true);
  assert.equal(VW.srvMaybeHeld({ on: false, sid: 'other', phase: 'idle' }), false, '다른 폰이 끔 (서버가 보유 0 을 말함 · 2회차 표 그대로)');
  assert.equal(VW.srvMaybeHeld({ mode: 'off', parked: false, held: 0 }), false);
  assert.equal(VW.srvMaybeHeld({ mode: 'off', parked: true, held: 0 }), false);
  assert.equal(SM.offDone({ mode: 'off', parked: true, held: 0, intents: 0 }), true);
  assert.equal(SM.resolveRule('off', null), 'unknown');
});
