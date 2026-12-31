// ☁️ v228 z3회차 (폰·서버 페이지): 켜기 전 빗썸 확인이 대표님 같은 코인에 막히지 않음 · state 저장 시각 · 🆘 같은 코인 두 번 안 팖 · 길별 하루 매수 수 이어받기 · 글
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { makeFakeSrv, CFG, memLS, until } = await import('./fakesrv.mjs');
const S = await import('../../app/js/store.js');
const SM = await import('../../app/js/srvmode.js');
const VW = await import('../../app/js/viewer.js');
const H = await import('../../app/js/srvhost.js');
const SOS = await import('../../app/js/sos.js');
const BX = await import('../../app/js/bithumb.js');
const ROOT = new URL('../../', import.meta.url).pathname;

test('☁️ z3 서버 페이지: offVerify({bithumb}) · 장부 보유를 산 뒤 빗썸 매도 체결이 장부 양을 덮으면 원래 가진 양과만 비교 (대표님 같은 코인을 다 팔지 않아도 됨)', async () => {
  const opened = Date.parse('2026-12-25T00:00:00Z');
  let bal = 500, orders = [], ordFail = false;
  const eng = { cfg: { mode: 'live' }, prices: { 'KRW-XRP': 1000 },
    st: { positions: [{ id: 'p1', market: 'KRW-XRP', qty: 100, entry: 1000, openedAt: opened }], orderIntents: [], coinBase: { 'KRW-XRP': { base: 500, at: opened - 3600e3 } } },
    api: { orders: async ({ state }) => { if (ordFail) throw new Error('429'); return state === 'wait' ? [] : orders.filter(o => o.state === state); }, accounts: async () => [{ currency: 'XRP', balance: String(bal), locked: '0' }], ticker: async () => [{ trade_price: 1000 }] } };
  const ov = () => H.offVerify(eng, { markets: ['KRW-XRP'], bithumb: true });
  // 매도 기록 없음: 예전처럼 남은 것으로 (안전)
  assert.equal((await ov()).ok, false);
  // 🆘 로 서버 몫 100 을 팖 (산 뒤) → 잔고 500 = 원래 가진 양 → 정리됨
  orders = [{ uuid: 'a1', side: 'ask', market: 'KRW-XRP', state: 'done', executed_volume: '100', created_at: new Date(opened + 60e3).toISOString() }];
  assert.equal((await ov()).ok, true, '서버 몫이 팔렸고 잔고는 원래 가진 양');
  bal = 400; assert.equal((await ov()).ok, true, '대표님이 자기 것을 더 팔아도');
  bal = 600; assert.deepEqual((await ov()).held, ['KRW-XRP'], '잔고가 원래 가진 양보다 많으면 남은 것으로');
  // 일부만 팔림 (취소된 매도의 체결 60) → 남은 40 은 예전처럼 남은 것으로
  bal = 540; orders = [{ uuid: 'a2', side: 'ask', state: 'cancel', executed_volume: '60', created_at: new Date(opened + 60e3).toISOString() }];
  assert.deepEqual((await ov()).held, ['KRW-XRP']);
  // 산 것보다 앞선 매도는 안 셈
  bal = 500; orders = [{ uuid: 'a3', side: 'ask', state: 'done', executed_volume: '100', created_at: new Date(opened - 60e3).toISOString() }];
  assert.equal((await ov()).ok, false);
  // 매수(bid)는 안 셈
  orders = [{ uuid: 'b1', side: 'bid', state: 'done', executed_volume: '100', created_at: new Date(opened + 60e3).toISOString() }];
  assert.equal((await ov()).ok, false);
  // 매도 기록을 못 읽으면 (wait 조회는 따로) 남은 것으로
  orders = [{ uuid: 'a1', side: 'ask', state: 'done', executed_volume: '100', created_at: new Date(opened + 60e3).toISOString() }];
  const o0 = eng.api.orders; eng.api.orders = async a => (a.state === 'wait' ? [] : (() => { throw new Error('429'); })());
  assert.equal((await ov()).ok, false); eng.api.orders = o0;
});

test('☁️ z3 store: saveState 가 저장마다 늘기만 하는 savedAt 을 찍음 (넘긴 객체는 안 바꿈)', () => {
  const st = { positions: [], day: {} };
  S.saveState(st);
  const a = JSON.parse(localStorage.getItem('pt.state'));
  S.saveState(st);
  const b = JSON.parse(localStorage.getItem('pt.state'));
  assert.ok(a.savedAt > 0 && b.savedAt > a.savedAt, `${a.savedAt} < ${b.savedAt}`);
  assert.equal('savedAt' in st, false);
  S.saveState({ positions: [], savedAt: b.savedAt + 1e7 }); // 시계가 뒤로 가도 (폰에서 받은 state 가 앞섬) 늘기만
  const c = JSON.parse(localStorage.getItem('pt.state'));
  assert.ok(c.savedAt > b.savedAt);
});

function bx({ bal = 15, fail = null } = {}) {
  const B = { bal, sold: [], fail, orders: null };
  B.api = {
    accounts: async () => [{ currency: 'XRP', balance: String(B.bal), locked: '0' }],
    sellMarket: async (m, v) => {
      const f = B.fail; B.fail = null;
      if (f === 'reject') throw new BX.BithumbError(400, '빗썸 오류 400', 'api');
      B.bal -= +v; B.sold.push(+v); B.last = { uuid: 'u' + B.sold.length, side: 'ask', market: m, state: 'done', executed_volume: String(v), created_at: new Date().toISOString() };
      if (f === 'timeout') throw Object.assign(new BX.BithumbError(0, 'timeout', 'network'), { timeout: true });
      return { uuid: B.last.uuid };
    },
  };
  return B;
}
test('☁️ z3 🆘: 같은 코인을 두 번 눌러도 서버 몫(q)보다 더 팔지 않음 (대표님 코인 지킴)', async () => {
  const ls = memLS(), book = SOS.sosLog(ls), B = bx();
  const pos = { m: 'KRW-XRP', q: 10, n: 'XRP' };
  const r1 = await SOS.sosSell({ api: B.api, pos, px: 3000, book, since: 1 });
  assert.equal(r1.ok, true);
  const r2 = await SOS.sosSell({ api: B.api, pos, px: 3000, book, since: 1 });
  assert.equal(r2.ok, false); assert.equal(r2.gone, true);
  assert.deepEqual(B.sold, [10]); assert.equal(B.bal, 5);
  assert.equal(book.unsent().length, 1, '서버에 알릴 매도 1건');
});
test('☁️ z3 🆘: 폰에서 시간 초과(빗썸은 체결) → 다시 누르면 결과를 빗썸으로 확인 · 못 하면 안 팖 · 확인되면 남은 양만', async () => {
  const pos = { m: 'KRW-XRP', q: 10, n: 'XRP' };
  { // 확인할 길 없음 → 결과 모름 · 안 팖
    const ls = memLS(), book = SOS.sosLog(ls), B = bx({ fail: 'timeout' });
    await assert.rejects(SOS.sosSell({ api: B.api, pos, px: 3000, book }));
    assert.equal(book.all().length, 1); assert.equal(book.all()[0].pend, 1);
    const r = await SOS.sosSell({ api: B.api, pos, px: 3000, book });
    assert.equal(r.ok, false); assert.equal(r.unknown, true); assert.equal(r.msg, SOS.SOS_UNKNOWN);
    assert.deepEqual(B.sold, [10]); assert.equal(B.bal, 5, '대표님 5개 그대로');
  }
  { // 빗썸 완료 주문으로 확인 → 이미 다 팔림 · 안 팖 · 서버에 알릴 uuid 채움
    const ls = memLS(), book = SOS.sosLog(ls), B = bx({ fail: 'timeout' });
    B.api.orders = async ({ state }) => (state === 'done' && B.last ? [B.last] : []);
    await assert.rejects(SOS.sosSell({ api: B.api, pos, px: 3000, book }));
    const r = await SOS.sosSell({ api: B.api, pos, px: 3000, book });
    assert.equal(r.ok, false); assert.equal(r.gone, true);
    assert.deepEqual(B.sold, [10]); assert.equal(B.bal, 5);
    assert.equal(book.all()[0].pend, 0); assert.equal(book.all()[0].uuid, 'u1'); assert.equal(book.unsent().length, 1);
  }
  { // 확인해 보니 안 팔림 (빗썸에 그 뒤 매도 없음) → 다시 팖 (10개)
    const ls = memLS(), book = SOS.sosLog(ls), B = bx();
    B.api.orders = async () => [];
    book.add({ m: 'KRW-XRP', uuid: '', vol: 10, at: Date.now() - 1000, sent: false, pend: 1, aid: 'x1' });
    const r = await SOS.sosSell({ api: B.api, pos, px: 3000, book });
    assert.equal(r.ok, true); assert.deepEqual(B.sold, [10]);
  }
  { // 빗썸이 거절(400) = 확실히 안 팔림 → 다시 누르면 팖
    const ls = memLS(), book = SOS.sosLog(ls), B = bx({ fail: 'reject' });
    await assert.rejects(SOS.sosSell({ api: B.api, pos, px: 3000, book }));
    assert.equal(book.all()[0].pend, 0);
    const r = await SOS.sosSell({ api: B.api, pos, px: 3000, book });
    assert.equal(r.ok, true); assert.deepEqual(B.sold, [10]);
  }
  { // 카드 사진(since) 앞의 매도는 안 셈 (서버가 맞춘 뒤 새로 산 같은 코인)
    const ls = memLS(), book = SOS.sosLog(ls), B = bx();
    book.add({ m: 'KRW-XRP', uuid: 'old', vol: 10, at: 1000, sent: true });
    const r = await SOS.sosSell({ api: B.api, pos, px: 3000, book, since: 2000 });
    assert.equal(r.ok, true); assert.deepEqual(B.sold, [10]);
  }
});

const P = m => ({ m, n: m.slice(4), q: 10, e: 1000, s: 980, tg: 1050, via: 'meet', o: 1 });
test('☁️ z3 폰: 서버가 코인을 가진 채 꺼짐 · 🆘 첫 매도가 시간 초과 → 두 번째 누름이 대표님 코인을 안 팖', async () => {
  mem.clear();
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' }; F.pos = [P('KRW-XRP')];
  const ls = memLS(); SM.saveOn({ on: true, sid: 's1', at: Date.now() }, ls);
  let click = null;
  const el = () => ({ innerHTML: '', textContent: '', className: '', dataset: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener(t, f) { if (t === 'click') click = f; } });
  const els = { 'srv-banner': el(), 'srv-chip': el() };
  const doc = { hidden: false, getElementById: id => els[id] || null, querySelectorAll: () => [], addEventListener() {} };
  const B = bx({ bal: 15, fail: 'timeout' });
  const engine = { cfg: { ...CFG, mode: 'live' }, api: B.api, st: { positions: [], day: {}, kill: false, auto: null }, prices: { 'KRW-XRP': 1000 }, timer: null, stop() {}, start() {}, reload() { this.st = { positions: [], day: {} }; } };
  const v = VW.makeViewer({ engine, ui: {}, doc, ls, dev: 'd1-x', fetchImpl: (u, i) => F.fetch(u, i), setI: () => 0, setT: () => 0, LP: null, toast() {}, tgMute() {}, pushLog() {}, confirm: () => true });
  try {
    v.enter('s1');
    assert.ok(await until(() => v.V.M.pos.length === 1));
    F.fence = 'off'; const f0 = F.fetch; F.fetch = async (u, i) => (String(u).includes('/srv/') ? new Response('bad gateway', { status: 502 }) : f0(u, i));
    for (let i = 0; i < 3 && v.on; i++) { v.V.checking = false; await v.recheck(); }
    v.paint();
    assert.deepEqual((v.V.stale?.held || []).map(p => p.m), ['KRW-XRP']);
    const tap = () => click({ target: { closest: () => ({ dataset: { sosSell: 'KRW-XRP' } }) }, preventDefault() {} });
    await tap();
    assert.match(v.V.busy, /timeout/);
    await tap();
    assert.equal(v.V.busy, SOS.SOS_UNKNOWN);
    assert.deepEqual(B.sold, [10]); assert.equal(B.bal, 5, '대표님 5개 그대로');
  } finally { try { v.leave(); } catch { /* 그대로 */ } S.setLeaseHold(''); BX.setOrderGate(null); S.storeIssue.switchHold = 0; }
});

test('☁️ z3: 끄기 뒤 길별 하루 매수 수(s2·code·cl·nm·hunt·desk)도 이어받음 (큰 쪽)', () => {
  const today = VW.kstToday(Date.now());
  const sl = H.stSlice({ st: { day: { date: today, trades: 38, realized: -1000, aiKRW: 0, startEquity: 1e6, s2: 6, code: 4, cl: 8, hunt: 20, desk: 0, nm: 1 }, positions: [] }, cfg: { mode: 'live' }, equity: () => 1e6 }, { trades: [] });
  assert.deepEqual([sl.day.s2, sl.day.code, sl.day.cl, sl.day.hunt, sl.day.nm, sl.day.desk], [6, 4, 8, 20, 1, undefined]);
  const st = { day: { date: today, trades: 2, realized: 0, aiKRW: 0, startEquity: 1e6, s2: 0, code: 5, cl: 0, hunt: 0, desk: 2 } };
  VW.carryDay(st, sl.day, today);
  assert.deepEqual([st.day.trades, st.day.s2, st.day.code, st.day.cl, st.day.hunt, st.day.nm, st.day.desk], [38, 6, 5, 8, 20, 1, 2]);
  // 다른 날 장부는 안 씀
  const st2 = { day: { date: today, s2: 1 } };
  assert.equal(VW.carryDay(st2, { ...sl.day, d: '2000-01-01' }, today), false); assert.equal(st2.day.s2, 1);
});

test('☁️ z3 글: 이 폰은 서버 코인을 맡지 않음 · 넘기는 중 → 잠깐 새 매수 멈춤', () => {
  const v = readFileSync(ROOT + 'app/js/viewer.js', 'utf8'), h = readFileSync(ROOT + 'app/js/srvhost.js', 'utf8');
  assert.ok(!v.includes('팔거나 맡아 주세요'));
  assert.ok(!v.includes("' · 넘기는 중'"));
  assert.ok(!h.includes('(넘기는 중)'));
  assert.ok(v.includes('아래 🆘 로 팔거나 빗썸 앱에서 정리해 주세요 (이 폰은 맡지 않아요)'));
});
