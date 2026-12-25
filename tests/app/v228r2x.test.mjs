// 🔧 v228 r2회차 고침: 켜기 답을 잃고 펜스를 모름 → 주인으로 안 돌아감 (팔기만 · 뒤에서 확인) · 🆘/멈춤 카드가 서버 코인 목록을 지우지 않음
//  · 📱 카드에서 안 판 코인은 끈 뒤에도 남김 · 서버가 같은 코인을 사고팔아도 이 폰만의 보유는 남김 · 남긴 보유는 빗썸 잔고로 맞춤
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { makeFakeSrv, CFG, memLS, tick, until } = await import('./fakesrv.mjs');
const S = await import('../../app/js/store.js');
const SM = await import('../../app/js/srvmode.js');
const L = await import('../../app/js/srvlink.js');
const VW = await import('../../app/js/viewer.js');
const BX = await import('../../app/js/bithumb.js');
const SEC = { bithumbKey: 'BKEY-aaaaaaaaaaaa', bithumbSecret: 'BSEC-bbbbbbbbbbbb', relayKey: CFG.relayKey };
const P = m => ({ m, n: m.slice(4), q: 10, e: 1000, s: 980, tg: 1050, via: 'meet', o: 1 });
const ADA = { id: 'mine', market: 'KRW-ADA', name: 'ADA', qty: 50, entry: 1000, stop: 950, target: 1100 };
const DOGE = { id: 'mine2', market: 'KRW-DOGE', name: 'DOGE', qty: 50, entry: 1000, stop: 950, target: 1100 };
function fakeStore(ls) { return { IDB_KEYS: [], rawOf: k => ls.getItem('pt.' + k), importRaw: (k, raw) => { ls.setItem('pt.' + k, raw); return true; }, settings: () => JSON.parse(ls.getItem('pt.settings') || '{}'), saveSettings: c => ls.setItem('pt.settings', JSON.stringify(c)), state: () => JSON.parse(ls.getItem('pt.state') || '{}'), saveState: s => ls.setItem('pt.state', JSON.stringify(s)), setLeaseHold: () => {}, storeIssue: {} }; }

// 켜기 답을 잃는 판: wrap(u) 가 true 면 그 요청을 끊음 · fenceFn 으로 펜스 답을 정함
function lostRig({ commit = true } = {}) {
  const F = makeFakeSrv(); F.fail.onLost = commit;
  const ls = memLS();
  ls.setItem('pt.settings', JSON.stringify({ relayIP: CFG.relayIP, mode: 'live' }));
  ls.setItem('pt.state', JSON.stringify({ positions: [{ id: 'p1', market: 'KRW-XRP', qty: 10, entry: 1000, cost: 10000 }] }));
  let t = 1e12; const now = () => (t += 3000);
  const R = { F, ls, held: null, gate: [], views: [], late: null, afterCommit: false, fenceFn: null, cut: u => false };
  const fx = (u, i) => { const s = String(u); if (s.endsWith('/srv/mode/on')) { R.afterCommit = true; if (!commit) return Promise.reject(new TypeError('lost')); } if (R.cut(s)) return Promise.reject(new TypeError('net')); return F.fetch(u, i); };
  R.d = { link: L.makeLink({ cfg: () => CFG, dev: 'd1', fetchImpl: fx, ls, setI: () => 0 }), S: fakeStore(ls), ls, dev: 'd1', full: true, cfg: () => ({}), engine: { st: { orderIntents: [] } }, idle: () => true,
    hold: on => { R.held = on; R.gate.push(on ? 'hold' : 'free'); }, sellOnly: () => R.gate.push('sell'), onLate: p => { R.late = p; },
    sellTried: () => false, runOf: () => ({ run: true, auto: false, kill: false }),
    fence: async () => (R.afterCommit && R.fenceFn ? R.fenceFn() : SM.fenceNow(CFG, { fetchImpl: fx })),
    enterView: sid => R.views.push(sid), wait: () => tick(1), now };
  return R;
}

test('r2 #1: 켜기 답을 잃음 + 전달 서버 1분 넘게 모름 (서버는 켰음) → 이 폰은 주인으로 안 돌아감 (팔기만 · 멈춤 그대로) → 펜스가 보이면 보기만', async () => {
  const R = lostRig({ commit: true });
  let n = 0; R.fenceFn = () => (++n < 40 ? null : 'on'); // LTE 끊김 (약 2분) 뒤 펜스 on
  const r = await SM.switchOn(R.d);
  assert.equal(r.ok, false); assert.equal(r.pending, true); assert.equal(r.msg, SM.SM_MSG.lostWait);
  assert.equal(R.F.fence, 'on', '서버는 켰음');
  assert.equal(R.held, true, '주인(매수)으로 안 돌아감'); assert.deepEqual(R.gate, ['hold', 'sell'], '답을 잃자마자 팔기만 (손절은 나감)');
  assert.deepEqual(R.views, []); assert.deepEqual(SM.loadOn(R.ls).on, false);
  assert.ok(R.late, '뒤에서 계속 확인');
  const x = await R.late;
  assert.equal(x.ok, true); assert.equal(R.views.length, 1, '펜스 on → 보기만'); assert.equal(R.held, true, '끝까지 매수 안 풂');
});

test('r2 #1: 켜기가 서버에 안 닿음 + 펜스 off 인데 서버가 취소에 답을 안 함 → 주인으로 안 돌아감 · 서버가 취소를 받으면 그때 이 폰이 주인', async () => {
  const R = lostRig({ commit: false });
  let abortOk = false; R.cut = s => s.endsWith('/srv/mode/abort') && !abortOk;
  R.fenceFn = () => 'off';
  const r = await SM.switchOn(R.d);
  assert.equal(r.pending, true); assert.equal(R.held, true); assert.deepEqual(R.views, []);
  abortOk = true;
  const x = await R.late;
  assert.equal(x.ok, false); assert.equal(x.msg, '서버가 켜지지 않았어요 · 이 폰이 계속 매매해요');
  assert.equal(R.held, false, '펜스 off + 취소 확인 → 이 폰이 주인'); assert.deepEqual(SM.loadOn(R.ls), { on: false });
});

test('r2 #1: 뷰어 turnOn — 답을 잃는 동안 문지기는 팔기·취소만 통과 (매수는 막힘) · 확인 중엔 다시 켜기 안 됨', async () => {
  // 문지기 모양만 (viewer.turnOn 안의 sellOnly)
  const src = (await import('node:fs')).readFileSync(new URL('../../app/js/viewer.js', import.meta.url), 'utf8');
  assert.match(src, /const sellOnly = \(\) => \{ S\.storeIssue\.switchHold = 1; setOrderGate\(\{ headers\(body, method\) \{ if \(method === 'DELETE' \|\| body\?\.side === 'ask'\) return \{\}; throw fenced\(/);
  assert.match(src, /if \(!r\.ok && !r\.pending\) \{/);
  assert.match(src, /if \(V\.lostAt\) return \{ ok: false, msg: SM_MSG\.lostWait \};/);
  assert.doesNotMatch((await import('node:fs')).readFileSync(new URL('../../app/js/srvmode.js', import.meta.url), 'utf8'), /전달 서버 답이 없어요 · 이 폰이 계속 매매해요/);
});

function rig(F, ls, { acc = [], confirm = () => true, doc = null } = {}) {
  const sold = [];
  const engine = { cfg: { ...SEC, ...CFG, mode: 'live' }, st: { positions: [], day: {}, kill: false, auto: null }, prices: { 'KRW-ADA': 1000, 'KRW-DOGE': 1000 }, timer: null,
    stop() { this.timer = null; }, start() { this.timer = 1; },
    api: { accounts: async () => acc, sellMarket: async m => { sold.push(m); return { uuid: 'u' }; }, order: async () => ({ state: 'done', executed_volume: '50', trades: [] }) },
    reload() { let st = null; try { st = JSON.parse(S.rawOf('state') || 'null'); } catch { st = null; } this.st = { positions: [], day: {}, kill: false, auto: null, ...(st || {}) }; } };
  let handler = null;
  const d = doc ? { hidden: false, getElementById: id => (id === 'srv-banner' ? { addEventListener: (e, f) => { handler = f; }, innerHTML: '', classList: { toggle() {} } } : null), addEventListener() {}, querySelectorAll: () => [] } : null;
  const v = VW.makeViewer({ engine, ui: { say() {}, busy() {}, stage() {}, fx() {}, alert() {} }, doc: d, ls, dev: 'd2-' + Math.random().toString(36).slice(2, 6), fetchImpl: F.fetch, setI: () => 0, setT: () => 0, LP: null, toast: () => {}, tgMute: () => {}, pushLog: () => {}, confirm, onLeave: () => engine.reload() });
  return { v, engine, sold, click: vw => handler({ target: { closest: () => ({ dataset: { vw } }) } }) };
}
const mks = () => JSON.parse(mem.get('pt.state')).positions.map(p => p.market).sort();
const cleanup = v => { try { v.leave(); } catch { /* 그대로 */ } S.setLeaseHold(''); BX.setOrderGate(null); };

test('r2 #2: 서버가 판 코인(BTC) → 펜스 off --force → 멈춤 카드(saveHeld) 가 서버 코인 목록을 지우지 않음 → 이어서 해도 BTC 가 되살아나지 않음', async () => {
  mem.clear();
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' }; F.pos = [P('KRW-XRP'), P('KRW-BTC')];
  mem.set('pt.state', JSON.stringify({ positions: [{ id: 'a', market: 'KRW-XRP', qty: 10, entry: 1000, stop: 980 }, { id: 'b', market: 'KRW-BTC', qty: 10, entry: 1000, stop: 980 }], orderIntents: [], day: {} }));
  const ls = memLS();
  const { v } = rig(F, ls, { acc: [{ currency: 'XRP', balance: '10', locked: '0' }] });
  try {
    SM.saveOn({ on: true, sid: '?' }, ls); v.enter('?');
    assert.ok(await until(() => v.V.M.snapAt));
    v.checkOrphans(); assert.deepEqual(v.V.orphan, []);
    v.frame({ t: 'st', d: { pos: [P('KRW-XRP')] } }); // 서버가 BTC 를 팖
    F.fence = 'off'; F.mode = { mode: 'off', sid: 's1', phase: 'idle', forced: true, parked: false, held: 1, intents: 0 };
    await v.recheck();
    const c = JSON.parse(ls.getItem(VW.POS_KEY));
    assert.deepEqual(c.mk.sort(), ['KRW-BTC', 'KRW-XRP'], 'saveHeld 뒤에도 서버가 가졌던 코인 그대로'); assert.equal(c.mq['KRW-BTC'], 10);
    assert.equal(await v.resumeStale(), true);
    assert.deepEqual(mks(), ['KRW-XRP'], 'BTC(서버가 이미 팖)는 되살아나지 않음');
  } finally { cleanup(v); }
});

test('r2 #2: 남긴 이 폰 보유는 빗썸 잔고로 맞춤 (없으면 지움 · 적으면 줄임)', async () => {
  mem.clear();
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' }; F.pos = [];
  mem.set('pt.state', JSON.stringify({ positions: [ADA, DOGE], orderIntents: [], day: {} }));
  const ls = memLS();
  const { v } = rig(F, ls, { acc: [{ currency: 'ADA', balance: '30', locked: '0' }] }); // DOGE 는 빗썸에 없음 (예전 기록)
  try {
    SM.saveOn({ on: true, sid: '?' }, ls); v.enter('?');
    assert.ok(await until(() => v.V.M.snapAt)); v.checkOrphans();
    SM.saveOn({ ...SM.loadOn(ls), offing: 'o1', offAt: Date.now() }, ls);
    await v.finishOff({ mode: 'off', on: false, parked: true, held: 0, intents: 0, sid: 's1', sold: 0 });
    const ps = JSON.parse(mem.get('pt.state')).positions;
    assert.deepEqual(ps.map(p => [p.market, p.qty]), [['KRW-ADA', 30]]);
  } finally { cleanup(v); }
});

test('r2 #3: 📱 카드 "이 폰에서 팔기" 에서 ADA 는 아니요 · DOGE 만 팖 → ADA 는 카드에 남고 끈 뒤에도 이 폰이 감시 (손절 그대로)', async () => {
  mem.clear();
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' }; F.pos = [];
  mem.set('pt.state', JSON.stringify({ positions: [ADA, DOGE], orderIntents: [], day: {} }));
  const ls = memLS();
  const { v, click, sold } = rig(F, ls, { doc: true, confirm: q => !String(q).includes('ADA'), acc: [{ currency: 'ADA', balance: '50', locked: '0' }, { currency: 'DOGE', balance: '50', locked: '0' }] });
  try {
    SM.saveOn({ on: true, sid: '?' }, ls); v.enter('?');
    assert.ok(await until(() => v.V.M.snapAt)); v.checkOrphans();
    await click('osell');
    assert.deepEqual(sold, ['KRW-DOGE']);
    assert.deepEqual(v.V.orphan.map(p => p.market), ['KRW-ADA'], '안 판 코인은 카드에 남음');
    assert.deepEqual(SM.loadOn(ls).orphanDone, { sid: 's1', ms: ['KRW-DOGE'] });
    v.V.orphan = null; v.checkOrphans(); assert.deepEqual(v.V.orphan.map(p => p.market), ['KRW-ADA'], '다시 봐도 ADA 만');
    SM.saveOn({ ...SM.loadOn(ls), offing: 'o1', offAt: Date.now() }, ls);
    await v.finishOff({ mode: 'off', on: false, parked: true, held: 0, intents: 0, sid: 's1', sold: 0 });
    const ps = JSON.parse(mem.get('pt.state')).positions;
    assert.deepEqual(ps.map(p => [p.market, p.qty, p.stop]), [['KRW-ADA', 50, 950]], 'DOGE(판 것)는 지우고 ADA 는 손절 그대로');
  } finally { cleanup(v); }
});

test('r2 #3: 팔기가 실패(잔고 0 아님 · 오류)하면 끝으로 치지 않음', async () => {
  mem.clear();
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' }; F.pos = [];
  mem.set('pt.state', JSON.stringify({ positions: [ADA], orderIntents: [], day: {} }));
  const ls = memLS();
  const R = rig(F, ls, { doc: true, acc: [{ currency: 'ADA', balance: '50', locked: '0' }] });
  R.engine.api.sellMarket = async () => { throw new Error('network'); };
  try {
    SM.saveOn({ on: true, sid: '?' }, ls); R.v.enter('?');
    assert.ok(await until(() => R.v.V.M.snapAt)); R.v.checkOrphans();
    await R.click('osell');
    assert.deepEqual(R.v.V.orphan.map(p => p.market), ['KRW-ADA']); assert.equal(SM.loadOn(ls).orphanDone, undefined);
  } finally { cleanup(R.v); }
});

test('r2 #4: 이 폰만의 ADA 50 (📱 카드) · 서버가 따로 ADA 20 을 샀다 팖 → 끈 뒤 ADA 50 은 그대로 이 폰이 감시', async () => {
  mem.clear();
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' }; F.pos = [];
  mem.set('pt.state', JSON.stringify({ positions: [ADA], orderIntents: [], day: {} }));
  const ls = memLS();
  const { v } = rig(F, ls, { acc: [{ currency: 'ADA', balance: '50', locked: '0' }] });
  try {
    SM.saveOn({ on: true, sid: '?' }, ls); v.enter('?');
    assert.ok(await until(() => v.V.M.snapAt)); v.checkOrphans();
    assert.deepEqual(v.V.orphan.map(p => p.market), ['KRW-ADA']);
    F.push('st', { pos: [{ m: 'KRW-ADA', n: 'ADA', q: 20, e: 1010, s: 990, tg: 1050, o: 1 }] });
    await until(() => (v.V.M.pos || []).length === 1);
    F.push('st', { pos: [] });
    await until(() => (v.V.M.pos || []).length === 0);
    SM.saveOn({ ...SM.loadOn(ls), offing: 'o1', offAt: Date.now() }, ls);
    await v.finishOff({ mode: 'off', on: false, parked: true, held: 0, intents: 0, sid: 's1', sold: 1 });
    const ps = JSON.parse(mem.get('pt.state')).positions;
    assert.deepEqual(ps.map(p => [p.market, p.qty, p.stop]), [['KRW-ADA', 50, 950]]);
  } finally { cleanup(v); }
});

test('r2 #4: keepOnOff — 📱 카드 코인은 남김 · 서버가 가졌던 코인은 서버 몫만 뺌 (양을 모르면 지움) · 판 코인은 지움', () => {
  const loc = [{ market: 'KRW-ADA', qty: 50, entry: 1000 }, { market: 'KRW-XRP', qty: 30, entry: 1000 }, { market: 'KRW-BTC', qty: 10, entry: 1000 }, { market: 'KRW-SOL', qty: 10, entry: 1000 }, { market: 'KRW-DOGE', qty: 10, entry: 1000 }];
  const out = VW.keepOnOff({ sid: '?', orphanDone: { sid: 's1', ms: ['KRW-DOGE'] } }, loc, new Set(['KRW-ADA', 'KRW-XRP', 'KRW-BTC', 'KRW-SOL']), { mq: { 'KRW-ADA': 20, 'KRW-XRP': 20, 'KRW-BTC': 10 }, ph: { 'KRW-ADA': 50 } });
  assert.deepEqual(out.map(p => [p.market, p.qty]), [['KRW-ADA', 50], ['KRW-XRP', 10]]);
  assert.deepEqual(VW.keepOnOff({ orphanDone: 's1' }, loc, new Set()), [], '맡기기(문자열) = 전부 서버로');
  assert.deepEqual(VW.keepOnOff({ handed: true }, loc, new Set()), []);
});
