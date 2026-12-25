// ☁️ v228 빠진 것 채움: D4 끄기 확인의 예상 수수료·미끄러짐 · #20 🆘 가 주문에 묶인 코인을 '팔렸음' 이라 하지 않음 · 늦게 도착한 끄기를 '안 껐어요' 라고 하지 않음
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { makeFakeSrv, CFG, memLS, until } = await import('./fakesrv.mjs');
const S = await import('../../app/js/store.js');
const SM = await import('../../app/js/srvmode.js');
const VW = await import('../../app/js/viewer.js');
const SOS = await import('../../app/js/sos.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const SEC = { bithumbKey: 'BKEY-aaaaaaaaaaaa', bithumbSecret: 'BSEC-bbbbbbbbbbbb', claudeKey: 'sk-ant-cccccccccccc', relayKey: CFG.relayKey };
const P = m => ({ m, n: m.slice(4), q: 10, e: 1000, s: 980, tg: 1050, via: 'meet', o: 1 });

test('D4 끄기 확인: 예상 수수료(feePct)·미끄러짐(호가를 차례로 먹음 · 없으면 slippagePct 어림) · 얇은 호가 알림 · 글', () => {
  const pos = [{ m: 'KRW-XRP', n: 'XRP', q: 100, e: 900 }, { m: 'KRW-SOL', n: 'SOL', q: 2, e: 200000 }];
  const prices = { 'KRW-XRP': 1000, 'KRW-SOL': 210000 };
  // XRP 호가: 1000원 60개 · 990원 40개 → 받을 돈 99,600 · 미끄러짐 400 · 수수료 0.04% → 39.84
  const books = { 'KRW-XRP': [{ bid_price: 1000, bid_size: 60 }, { bid_price: 990, bid_size: 40 }] };
  const c = SM.offCost(pos, { prices, feePct: 0.04, slipPct: 0.05, books });
  assert.equal(c.est, 100000 + 420000);
  const x = c.per.find(p => p.m === 'KRW-XRP'), s = c.per.find(p => p.m === 'KRW-SOL');
  assert.equal(x.slip, 400); assert.equal(x.src, 'book'); assert.equal(x.fee, 40);
  assert.equal(s.src, 'est'); assert.equal(s.slip, 210, '호가 없으면 0.05% 어림'); assert.equal(s.fee, Math.round(419790 * 0.0004));
  assert.equal(c.src, 'mix'); assert.equal(c.slip, 610); assert.equal(c.net, c.est - c.fee - c.slip);
  const t = SM.offCostText(c);
  assert.match(t, /예상 수수료 약 [\d,]+원 \(0\.04%\)/); assert.match(t, /미끄러짐 약 610원/); assert.match(t, /받을 돈 약/);
  // 얇은 호가: 수량보다 호가가 적음 → 알림
  const thin = SM.offCost([{ m: 'KRW-XRP', q: 100, e: 1 }], { prices, books: { 'KRW-XRP': [{ bid_price: 1000, bid_size: 10 }] } });
  assert.equal(thin.per[0].thin, true); assert.match(SM.offCostText(thin), /호가가 얇아요: XRP/);
  assert.equal(SM.offCostText(SM.offCost([], {})), '', '보유 0 → 글 없음');
  // 화면: 끄기 확인 두 번에 수수료·미끄러짐 · 호가는 2.5초만 기다림 (끄기를 막지 않음)
  const main = read('app/js/main.js');
  assert.match(main, /offCostText\(offCost\(pos, \{ prices: engine\.prices \|\| \{\}, feePct: engine\.cfg\?\.feePct/);
  assert.match(main, /engine\.api\?\.orderbook\?\.\(pos\.map\(p => p\.m\)\)/);
  assert.match(main, /setTimeout\(\(\) => res\(null\), 2500\)/);
  assert.match(main, /\$\{costTxt \? `\$\{costTxt\}\\n` : ''\}/);
});

test('#20 🆘 팔기: 서버 지정가 매도에 묶인 코인 (balance 0 · locked) → 그 매도 취소 → 다시 읽고 팖 · 못 풀면 "묶여 있어요" (gone 아님)', async () => {
  const mk = ({ cancelOk = true, ordersOk = true } = {}) => {
    const b = { bal: 0, locked: 10 }, calls = [];
    const api = {
      accounts: async () => [{ currency: 'XRP', balance: String(b.bal), locked: String(b.locked) }],
      orders: async q => { calls.push(['orders', q]); if (!ordersOk) throw new Error('x'); return [{ uuid: 'srv-ask-1', side: 'ask', market: 'KRW-XRP' }, { uuid: 'bid-1', side: 'bid', market: 'KRW-XRP' }]; },
      cancel: async u => { calls.push(['cancel', u]); if (!cancelOk) throw new Error('no'); b.bal += b.locked; b.locked = 0; return { uuid: u }; },
      sellMarket: async (m, v) => { calls.push(['sell', m, v]); return { uuid: 'sos-1' }; },
    };
    return { api, calls, b };
  };
  const a = mk();
  const r = await SOS.sosSell({ api: a.api, pos: { m: 'KRW-XRP', q: 10, ask: [{ u: 'srv-ask-1' }] }, px: 1000, sleep: async () => {} });
  assert.equal(r.ok, true, JSON.stringify(r)); assert.equal(r.freed, 1);
  assert.deepEqual(a.calls.filter(c => c[0] !== 'orders'), [['cancel', 'srv-ask-1'], ['sell', 'KRW-XRP', '10']], '매도 주문만 취소 (매수는 안 건드림) → 전부 팖');
  assert.deepEqual(a.calls[0][1], { market: 'KRW-XRP', state: 'wait', limit: 20 });
  // 취소 실패 → gone 이 아니라 묶여 있어요
  const b = mk({ cancelOk: false });
  const r2 = await SOS.sosSell({ api: b.api, pos: { m: 'KRW-XRP', q: 10, ask: [{ u: 'srv-ask-1' }] }, px: 1000, sleep: async () => {} });
  assert.equal(r2.ok, false); assert.equal(r2.gone, undefined); assert.equal(r2.locked, true); assert.equal(r2.msg, SOS.SOS_LOCKED);
  assert.ok(!b.calls.some(c => c[0] === 'sell'));
  // 주문 목록을 못 읽음 → 묶여 있어요
  const c = mk({ ordersOk: false });
  const r3 = await SOS.sosSell({ api: c.api, pos: { m: 'KRW-XRP', q: 10, ask: [{ u: 'srv-ask-1' }] }, px: 1000, sleep: async () => {} });
  assert.equal(r3.locked, true); assert.match(r3.msg, /주문에 묶여 있어요/);
  // 일부만 묶임 + 못 풂 → 쓸 수 있는 만큼 팔고 '일부는 묶여 있어요'
  const d = mk({ cancelOk: false }); d.b.bal = 7; d.b.locked = 3;
  const r4 = await SOS.sosSell({ api: d.api, pos: { m: 'KRW-XRP', q: 10, ask: [{ u: 'srv-ask-1' }] }, px: 1000, sleep: async () => {} });
  assert.equal(r4.ok, true); assert.match(r4.msg, /일부는 주문에 묶여/); assert.deepEqual(d.calls.at(-1), ['sell', 'KRW-XRP', '7']);
  // 정말 없음 (balance 0 · locked 0) → gone 그대로
  const e = mk(); e.b.locked = 0;
  assert.equal((await SOS.sosSell({ api: e.api, pos: { m: 'KRW-XRP', q: 10 }, px: 1000, sleep: async () => {} })).gone, true);
});

test('늦게 도착한 끄기: 답이 없고 서버가 아직 쉼(idle) → 45초 동안은 "확인 중" (안 껐어요 라고 안 함 · offing 유지) · 그 뒤 서버가 끄면 주인 · offFail(같은 sid) 이면 바로 멈춤 · 45초 넘어도 아무 일 없으면 멈춤', async () => {
  const R = SM.resolveRule, idle = { mode: 'on', phase: 'idle' };
  assert.equal(R('on', idle, 'x', 1000, 1000 + 10e3), 'wait');
  assert.equal(R('on', idle, 'x', 1000, 1000 + 46e3), 'aborted');
  assert.equal(R('on', { ...idle, offFail: { sid: 'x', why: 'sell' } }, 'x', 1000, 1001), 'aborted');
  assert.equal(R('on', { ...idle, offFail: { sid: 'old', why: 'sell' } }, 'x', 1000, 1001), 'wait', '예전 끄기의 멈춤은 아님');
  assert.equal(R('on', idle, 'x'), 'aborted', 'offAt 모르면 예전처럼');
  // 폰: 끄기 POST 가 서버 차례 줄에 걸려 답 없음 (서버는 아직 idle)
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' }; F.pos = [P('KRW-XRP')]; F.offPlan = 'hang';
  let held = null;
  const fetch0 = F.fetch;
  const fetchImpl = async (url, init = {}) => { if (String(url).includes('/srv/mode/off') && (init.method || 'GET') === 'POST') { held = init.body; throw new TypeError('network'); } return fetch0(url, init); };
  let t = Date.now();
  const ls = memLS(), toasts = [], left = [];
  SM.saveOn({ on: true, sid: 's1', handed: true, at: t }, ls);
  const engine = { cfg: { ...SEC, ...CFG, mode: 'live' }, st: { positions: [], day: {}, kill: false, auto: null }, prices: {}, timer: null, stop() { this.timer = null; }, start() { this.timer = 1; }, api: null, reload() { this.st = { positions: [], day: {}, kill: false, auto: null }; } };
  const ui = { say: () => {}, busy: () => {}, stage: () => {}, fx: () => {}, alert: () => {} };
  const v = VW.makeViewer({ engine, ui, doc: null, ls, dev: 'd1-x', fetchImpl, now: () => t, setI: () => 0, setT: () => 0, LP: null, toast: x => toasts.push(x), tgMute: () => {}, pushLog: () => {}, confirm: () => true, onLeave: o => left.push(o) });
  try {
    v.enter('s1');
    const r = await v.turnOff(); assert.equal(r.lost, true);
    const sid = SM.loadOn(ls).offing; assert.ok(sid && held);
    t += 20e3; await v.recheck();
    assert.equal(SM.loadOn(ls).offing, sid, '끄는 중 표시 그대로');
    assert.ok(!toasts.some(x => x === SM.SM_MSG.offNot), '안 껐어요 라고 안 함');
    assert.equal(v.V.offProg, SM.SM_MSG.offWait);
    // 서버가 줄에 있던 끄기를 처리 → 전부 팔고 쉼 → 이 폰이 주인
    F.mode = { mode: 'on', sid: 's1', sid2: sid, phase: 'flatten', step: 'sell' }; t += 5e3; await v.recheck(); assert.match(v.V.offProg, /끄는 중/);
    F.finishOff(); t += 5e3; await v.recheck();
    assert.ok(await until(() => left.length === 1)); assert.equal(left[0].flat, true);
    assert.deepEqual(SM.loadOn(ls), { on: false });
  } finally { try { v.leave(); } catch { /* 그대로 */ } S.setLeaseHold(''); }
  // 45초가 지나도 서버가 아무 일도 안 함 → 그제서야 '안 껐어요'
  const F2 = makeFakeSrv(); F2.fence = 'on'; F2.mode = { mode: 'on', sid: 's1', phase: 'idle' };
  const ls2 = memLS(), toasts2 = []; let t2 = Date.now();
  SM.saveOn({ on: true, sid: 's1', handed: true, at: t2, offing: 'abababababababab', offAt: t2 }, ls2);
  const v2 = VW.makeViewer({ engine, ui, doc: null, ls: ls2, dev: 'd1-x', fetchImpl: F2.fetch, now: () => t2, setI: () => 0, setT: () => 0, LP: null, toast: x => toasts2.push(x), tgMute: () => {}, pushLog: () => {}, confirm: () => true, onLeave: () => {} });
  try {
    v2.enter('s1');
    t2 += 30e3; await v2.recheck(); assert.equal(SM.loadOn(ls2).offing, 'abababababababab');
    t2 += 20e3; await v2.recheck();
    assert.equal(SM.loadOn(ls2).offing, undefined); assert.ok(toasts2.includes(SM.SM_MSG.offNot), JSON.stringify(toasts2));
    assert.equal(v2.on, true, '서버가 계속 주인');
  } finally { try { v2.leave(); } catch { /* 그대로 */ } S.setLeaseHold(''); }
});
