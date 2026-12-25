// ☁️ v228 끄기 = 서버가 전부 팔고 끔 (srv-5.1 · 대표님 결정 "꺼야 할 때는 전부 매도")
//  폰: 두 번 확인 → POST /srv/mode/off {sid} 하나 → 진행은 스트림 · 끝은 펜스 off + /srv/mode '쉼 · 보유 0 · 주문 0' → 보유 0 으로 주인 (오토 끔) · 닫은 거래 기록만 덧붙임
//  답을 잃거나 앱이 꺼져도 다시 켤 때 펜스 + /srv/mode 로 이어감 · 서버가 멈추면(취소·매도 확인 못 함) 서버가 계속 주인
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { makeFakeSrv, CFG, memLS, until, tick } = await import('./fakesrv.mjs');
const S = await import('../../app/js/store.js');
const MG = await import('../../app/js/migrate.js');
const SM = await import('../../app/js/srvmode.js');
const VW = await import('../../app/js/viewer.js');
const H = await import('../../app/js/srvhost.js');
const L = await import('../../app/js/srvlink.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const SEC = { bithumbKey: 'BKEY-aaaaaaaaaaaa', bithumbSecret: 'BSEC-bbbbbbbbbbbb', claudeKey: 'sk-ant-cccccccccccc', relayKey: CFG.relayKey };
const P = m => ({ m, n: m.slice(4), q: 10, e: 1000, s: 980, tg: 1050, via: 'meet', o: 1 });

function rig(F, { ls = memLS(), confirm = () => true } = {}) {
  const toasts = [], left = [];
  const ui = { say: () => {}, busy: () => {}, stage: () => {}, fx: () => {}, alert: () => {} };
  const engine = { cfg: { ...SEC, ...CFG, mode: 'live' }, st: { positions: [], day: {}, kill: false, auto: null }, prices: {}, timer: null, reloads: 0,
    stop() { this.timer = null; }, start() { this.timer = 1; }, api: null,
    reload() { this.reloads++; let st = null; try { st = JSON.parse(S.rawOf('state') || 'null'); } catch { st = null; } this.st = { positions: [], day: {}, kill: false, auto: null, ...(st || {}) }; } };
  const v = VW.makeViewer({ engine, ui, doc: null, ls, dev: 'd1-x', fetchImpl: F.fetch, setI: () => 0, setT: () => 0, LP: null, toast: t => toasts.push(t), tgMute: () => {}, pushLog: () => {}, confirm, onLeave: o => left.push(o) });
  return { v, engine, ls, toasts, left };
}
const done = v => { try { v.leave(); } catch { /* 그대로 */ } S.setLeaseHold(''); };
const oldPhone = () => {
  mem.set('pt.state', JSON.stringify({ positions: [{ id: 'old1', market: 'KRW-XRP', qty: 10, entry: 1000 }], orderIntents: [{ market: 'KRW-XRP' }], auto: { on: true, coins: ['XRP'] }, kill: false, day: { real: 5 } }));
  mem.set('pt.journal', JSON.stringify([{ at: 1, pid: 'j0', market: 'KRW-ETH', pnl: 1 }]));
  mem.delete('pt.lessons'); mem.delete('pt.outcomes');
};
const clean = () => { for (const k of ['pt.state', 'pt.journal', 'pt.lessons', 'pt.outcomes']) mem.delete(k); };
const recs = () => ({ journal: [{ at: Date.now(), pid: 'p1', market: 'KRW-XRP', pnl: 500, why: 'srvoff' }, { at: Date.now(), pid: 'p2', market: 'KRW-SOL', pnl: -100, why: 'srvoff' }], lessons: [{ id: 'L1', t: '배운 것' }], outcomes: [{ at: Date.now(), market: 'KRW-XRP', ok: 1 }] });

test('끄기: POST /mode/off {sid} 하나 (보내기 전 offing 저장) → 끄는 중 진행 → 서버 끝(펜스 off · 쉼 · 보유 0) → 이 폰 보유 0 · 오토 끔 · 근무 켬 · 기록만 덧붙임', async () => {
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' }; F.pos = [P('KRW-XRP'), P('KRW-SOL')];
  F.offPlan = 'hang'; F.recs = recs();
  oldPhone();
  const ls0 = memLS();
  let offingAtPost = '';
  const f0 = F.fetch; F.fetch = async (u, i) => { if (String(u).endsWith('/srv/mode/off')) offingAtPost = SM.loadOn(ls0).offing; return f0(u, i); };
  const { v, ls, left, engine } = rig(F, { ls: ls0 });
  try {
    SM.saveOn({ on: true, sid: 's1', handed: true, at: Date.now() - 5000 }, ls);
    v.enter('s1');
    assert.ok(await until(() => engine.st.positions.length === 2), '보기만: 서버 보유');
    const r = await v.turnOff();
    assert.equal(r.ok, true, r.msg); assert.equal(r.msg, SM.SM_MSG.offStarted);
    const call = F.calls.find(c => c.p === '/srv/mode/off');
    assert.deepEqual(Object.keys(call.body).sort(), ['dev', 'sid'], '보유·기록을 보내지 않음 · 지문 없음');
    assert.equal(offingAtPost, r.sid, '보내기 전에 저장 (답을 잃어도 확인)');
    assert.equal(v.on, true, '끝나기 전엔 보기만');
    assert.equal((await v.turnOff()).msg, SM.SM_MSG.offBusy, '두 번 안 보냄');
  } catch (e) { done(v); throw e; }
  try {
    await v.recheck();
    assert.match(v.V.offProg, /전부 팔고 끄는 중 · 파는 중/);
    assert.equal(engine.timer, null, '이 폰은 아직 매매 안 함');
    F.finishOff({ dust: [{ m: 'KRW-DOGE', krw: 1200 }] }); // 서버: 전부 팔고 펜스 off · mode 프레임
    assert.ok(await until(() => left.length === 1), '주인이 됨');
    assert.equal(left[0].flat, true); assert.match(left[0].msg, /전부 팔고 꺼졌어요 \(2개\) · 먼지 1개/);
    assert.equal(v.on, false); assert.deepEqual(SM.loadOn(ls), { on: false });
    const st = JSON.parse(mem.get('pt.state'));
    assert.deepEqual(st.positions, [], '예전 폰 보유를 되살리지 않음 (서버가 다 팔았음)');
    assert.deepEqual(st.orderIntents, []); assert.equal(st.auto.on, false, '오토 끔 (D1)'); assert.deepEqual(st.day, { real: 5 }, '날짜별 손익 그대로');
    const j = JSON.parse(mem.get('pt.journal'));
    assert.deepEqual(j.map(x => x.pid), ['j0', 'p1', 'p2'], '닫은 거래 덧붙임 (D2)');
    assert.equal(JSON.parse(mem.get('pt.lessons')).length, 1); assert.equal(JSON.parse(mem.get('pt.outcomes')).length, 1);
    assert.equal(ls.getItem(VW.RECS_KEY), null, '다 받았으면 지움');
    // 같은 기록을 다시 받아도 두 번 안 들어감
    ls.setItem(VW.RECS_KEY, JSON.stringify({ sid: SM.loadOn(ls).offing || F.mode.sid, since: 0 }));
    assert.equal(await v.pullRecs(), true);
    assert.equal(JSON.parse(mem.get('pt.journal')).length, 3, '같은 줄은 한 번');
  } finally { done(v); clean(); }
});

test('끄기 답을 잃음 → 앱이 꺼짐 → 다시 켬: 끄는 중(펜스 on)이면 보기만 · 서버가 혼자 끝내면 펜스 off + /srv/mode 로 주인 · 기록 받기 실패는 다음에 다시', async () => {
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' }; F.pos = [P('KRW-XRP')];
  F.offPlan = 'hang'; F.fail.offLost = true; F.recs = recs();
  oldPhone();
  const ls = memLS();
  SM.saveOn({ on: true, sid: 's1', handed: true, at: Date.now() }, ls);
  const a = rig(F, { ls });
  let sid;
  try {
    a.v.enter('s1');
    const r = await a.v.turnOff();
    assert.equal(r.ok, true); assert.equal(r.lost, true); assert.equal(r.msg, SM.SM_MSG.offLost);
    sid = r.sid; assert.equal(SM.loadOn(ls).offing, sid);
  } finally { done(a.v); } // 앱이 꺼짐
  // 다시 켬 · 서버는 아직 끄는 중 → 보기만 (펜스 on)
  const b = rig(F, { ls });
  try {
    assert.equal(SM.bootRule({ relayIP: CFG.relayIP, ver: 'srv-5.1', fence: 'on', srvOn: SM.loadOn(ls) }), 'viewer');
    assert.equal(await b.v.boot({ ver: 'srv-5.1' }), 'viewer');
    await b.v.recheck(); assert.match(b.v.V.offProg, /끄는 중/);
  } finally { done(b.v); }
  // 서버가 혼자 끝냄 (폰은 꺼져 있음) · 기록 받기는 한 번 실패
  F.finishOff(); F.fail.records = true;
  const c = rig(F, { ls });
  try {
    assert.equal(SM.bootRule({ relayIP: CFG.relayIP, ver: 'srv-5.1', fence: 'off', srvOn: SM.loadOn(ls) }), 'resolveOff');
    assert.equal(await c.v.boot({ ver: 'srv-5.1' }), 'owner');
    assert.equal(c.left.length, 1); assert.equal(c.left[0].flat, true);
    assert.deepEqual(JSON.parse(mem.get('pt.state')).positions, []);
    assert.deepEqual(SM.loadOn(ls), { on: false });
    assert.equal(JSON.parse(ls.getItem(VW.RECS_KEY)).sid, sid, '못 받은 기록은 남겨 둠');
    assert.equal(JSON.parse(mem.get('pt.journal')).length, 1);
  } finally { done(c.v); }
  // 그다음 켤 때 다시 받음
  F.fail.records = false;
  const d = rig(F, { ls });
  try {
    assert.equal(await d.v.boot({ ver: 'srv-5.1' }), 'normal');
    assert.ok(await until(() => ls.getItem(VW.RECS_KEY) === null));
    assert.equal(JSON.parse(mem.get('pt.journal')).length, 3);
  } finally { done(d.v); clean(); }
});

test('끄기 멈춤: 서버가 취소·매도를 확인 못 함 → 이유를 보여 주고 서버가 계속 주인 (이 폰은 보기만 · 보유 그대로) · 서버 거절 → offing 지움', async () => {
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' }; F.pos = [P('KRW-XRP')]; F.offPlan = 'hang';
  oldPhone();
  const { v, ls, left, toasts } = rig(F);
  try {
    SM.saveOn({ on: true, sid: 's1', handed: true }, ls);
    v.enter('s1');
    const r = await v.turnOff(); assert.equal(r.ok, true);
    F.abortOff('cancel', ['KRW-XRP']);
    assert.ok(await until(() => /끄기 멈춤/.test(v.V.offMsg)), v.V.offMsg);
    assert.match(v.V.offMsg, /취소를 확인 못 했어요/);
    assert.equal(SM.loadOn(ls).offing, undefined, '끄는 중 표시 지움'); assert.equal(SM.loadOn(ls).on, true);
    assert.equal(v.on, true, '서버가 계속 주인 → 보기만'); assert.equal(left.length, 0);
    assert.ok(toasts.some(t => /끄기 멈춤/.test(t)));
    assert.equal(JSON.parse(mem.get('pt.state')).positions.length, 1, '이 폰 기록은 안 건드림');
    // 펜스 on · 끄는 중 아님 → recheck 로도 그대로
    await v.recheck(); assert.equal(v.on, true);
  } finally { done(v); clean(); }
  // 서버가 거절 (예: 예전 앱) → offing 지움 · 이유
  const ls2 = memLS(); SM.saveOn({ on: true, sid: 's1' }, ls2);
  const F2 = makeFakeSrv(); F2.fence = 'off';
  const link = L.makeLink({ cfg: () => CFG, fetchImpl: F2.fetch, ls: ls2 });
  const r2 = await SM.switchOffFlat({ link, ls: ls2, dev: 'd' });
  assert.equal(r2.ok, false); assert.equal(r2.why, 'mode'); assert.equal(SM.loadOn(ls2).offing, undefined); assert.equal(SM.loadOn(ls2).on, true);
  SM.saveOn({ on: true, sid: 's1', offing: 'abababababababab' }, ls2);
  assert.equal((await SM.switchOffFlat({ link, ls: ls2, dev: 'd' })).msg, SM.SM_MSG.offBusy);
});

test('펜스는 꺼졌는데 서버가 팔지 않음 (pt-fence off --force · 서버 보유 남음) → 멈춤 화면 · 자동 매매 안 함 · 🔧 2회차: 서버가 남긴 보유 카드(팔기만) · 두 번 확인 + 빗썸 잔고 확인 뒤 이 폰이 그 보유를 맡음 (예전 폰 보유는 안 되살림)', async () => {
  const BX = await import('../../app/js/bithumb.js');
  const F = makeFakeSrv(); F.fence = 'off'; F.mode = { mode: 'off', sid: 's1', phase: 'idle', forced: true, held: 2, parked: false, intents: 0 };
  oldPhone();
  let asks = [];
  const { v, ls, left, engine, toasts } = rig(F, { confirm: q => { asks.push(q); return asks.length !== 1; } });
  let accFail = true;
  engine.api = { accounts: async () => { if (accFail) throw new Error('net'); return [{ currency: 'XRP', balance: '8', locked: '0' }, { currency: 'SOL', balance: '0.001' }]; } };
  try {
    SM.saveOn({ on: true, sid: 's1', handed: true }, ls);
    ls.setItem(VW.POS_KEY, JSON.stringify({ sid: 's1', at: 5, pos: [P('KRW-XRP'), P('KRW-SOL')] })); // 마지막으로 받은 서버 보유
    assert.equal(await v.boot({ ver: 'srv-5.1' }), 'stale');
    assert.equal(v.V.stale.why, SM.SM_MSG.staleHeld); assert.equal(left.length, 0); assert.equal(engine.timer, null);
    assert.deepEqual(v.V.stale.held.map(p => p.m), ['KRW-XRP', 'KRW-SOL'], '서버가 남긴 보유 카드');
    assert.equal(SM.loadOn(ls).stale, true); assert.equal(SM.loadOn(ls).held, 1);
    assert.ok(BX.orderGate()?.view, '팔기·취소만 되는 문지기');
    assert.throws(() => BX.orderGate().headers({ side: 'bid', market: 'KRW-XRP' }, 'POST', '/v1/orders'), /보기만|서버/, '사지 않음');
    assert.ok(BX.orderGate().headers({ side: 'ask', market: 'KRW-XRP', volume: '1', ord_type: 'market' }, 'POST', '/v1/orders')['x-pt-side'] === 'ask', '팔기는 됨');
    assert.equal(v.localOk(), false, '근무 버튼으로는 안 넘어감 (카드에서)'); assert.equal(asks.length, 0);
    assert.equal(await v.resumeStale(), false, '첫 질문에 아니요');
    assert.equal(JSON.parse(mem.get('pt.state')).positions.length, 1);
    asks = [{}];
    assert.equal(await v.resumeStale(), false, '빗썸 잔고를 못 읽으면 안 넘어감');
    assert.match(toasts.at(-1), /빗썸 잔고를 못 읽었어요/); assert.ok(v.V.stale?.held);
    asks = [{}]; accFail = false;
    assert.equal(await v.resumeStale(), true);
    const ps = JSON.parse(mem.get('pt.state')).positions;
    assert.deepEqual(ps.map(p => [p.market, p.qty, p.stop, p.target, !!p.srv]), [['KRW-XRP', 8, 980, 1050, false]], '빗썸 잔고만큼 · 손절·목표 그대로 · 먼지(SOL)는 뺌 · 예전 폰 보유(old1)는 안 되살림');
    assert.deepEqual(JSON.parse(mem.get('pt.state')).orderIntents, []);
    assert.deepEqual(SM.loadOn(ls), { on: false }); assert.equal(BX.orderGate(), null); assert.equal(ls.getItem(VW.POS_KEY), null);
  } finally { done(v); clean(); BX.setOrderGate(null); }
  // 서버 모드였던 적 없는 두 번째 폰 (서버가 보유 0 으로 쉼 · forced 아님): 이 폰만의 보유는 그대로
  oldPhone();
  const F2 = makeFakeSrv(); F2.fence = 'off'; F2.mode = { mode: 'off', sid: 's1', phase: 'idle', parked: false, held: 0, intents: 1 };
  const b = rig(F2);
  try {
    SM.saveOn({ on: true }, b.ls);
    assert.equal(await b.v.boot({ ver: 'srv-5.1' }), 'stale');
    assert.equal(b.v.V.stale.held, undefined);
    assert.equal(b.v.localOk(), true);
    assert.equal(JSON.parse(mem.get('pt.state')).positions.length, 1, '서버에 넘긴 적 없는 보유는 안 지움');
  } finally { done(b.v); clean(); }
});

test('규칙 표: resolveRule (펜스 + /srv/mode) · bootRule · offDone · abortText · offProgText', () => {
  const R = SM.resolveRule, done0 = { mode: 'off', parked: true, held: 0, intents: 0 };
  assert.equal(R('off', done0), 'owner');
  assert.equal(R('off', { ...done0, held: 1 }), 'stale');
  assert.equal(R('off', { ...done0, intents: 1 }), 'stale');
  assert.equal(R('off', { ...done0, parked: false }), 'stale');
  assert.equal(R('off', { mode: 'off', held: -1, parked: false }), 'unknown', '서버가 빗썸으로 다시 확인 중');
  assert.equal(R('off', { mode: 'off', forced: true, held: -1 }), 'stale');
  assert.equal(R('off', null), 'unknown');
  assert.equal(R('off', { ...done0, on: true }), 'stale', '서버가 켜졌다고 하면 주인 안 됨');
  assert.equal(R('on', { mode: 'on', phase: 'flatten' }, 'x'), 'wait');
  assert.equal(R('on', { mode: 'on', phase: 'idle' }, 'x'), 'aborted');
  assert.equal(R('on', { mode: 'on', phase: 'idle' }), 'viewer');
  assert.equal(R(null, done0), 'unknown', '펜스를 모르면 주인 안 됨');
  const B = SM.bootRule;
  assert.equal(B({ relayIP: '', ver: 'srv-5.1', fence: 'on' }), 'normal');
  assert.equal(B({ relayIP: '1.2.3.4', ver: 'old', fence: 'on', srvOn: { on: true } }), 'normal');
  assert.equal(B({ relayIP: '1.2.3.4', ver: 'srv-5.1', fence: 'on', srvOn: { on: false } }), 'viewer');
  assert.equal(B({ relayIP: '1.2.3.4', ver: 'srv-5.1', fence: 'off', srvOn: { on: true, sid: 'a' } }), 'resolveOff');
  assert.equal(B({ relayIP: '1.2.3.4', ver: 'srv-5.1', fence: 'off', srvOn: { on: false, offing: 'b' } }), 'resolveOff');
  assert.equal(B({ relayIP: '1.2.3.4', ver: 'srv-5.1', fence: 'off', srvOn: { on: false } }), 'normal');
  assert.equal(B({ relayIP: '1.2.3.4', ver: 'srv-5.1', fence: null, srvOn: { on: true } }), 'viewer');
  assert.equal(B({ relayIP: '1.2.3.4', ver: 'srv-5.1', fence: null, srvOn: { on: false } }), 'normal');
  assert.match(SM.abortText({ offFail: { why: 'sell', msg: 'SOL 매도를 확인 못 했어요', sid: 'x' } }, 'x'), /끄기 멈춤: SOL/);
  assert.equal(SM.abortText({ offFail: { why: 'sell', msg: 'm', sid: 'y' } }, 'x'), SM.SM_MSG.offNot, '다른 끄기의 멈춤은 아님');
  assert.match(SM.offProgText({ step: 'sell', progress: { sold: 1, left: 2 } }), /파는 중 · 판 것 1 · 남음 2/);
  assert.equal('manifestH' in SM, false); assert.equal('switchOff' in SM, false, '예전 넘기기 길 없음');
  for (const x of ['memStage', 'openStage', 'applyStage', 'download']) assert.equal(x in MG, false, x);
});

test('기록 덧붙이기: 같은 줄은 한 번 (id · pid@at · market@opened@at · 지문) · 키가 섞인 줄은 버림 · 받을 키는 journal·lessons·outcomes 만', () => {
  clean();
  const vals = [SEC.bithumbKey];
  const rows = [{ at: 5, pid: 'a', pnl: 1 }, { at: 6, market: 'KRW-B', opened: 3, pnl: 2 }, { at: 7, note: 'x' }, { at: 8, note: 'leak ' + SEC.bithumbKey }];
  assert.deepEqual(MG.appendRecords(S, 'journal', rows, { vals }), { ok: true, n: 3 });
  assert.deepEqual(MG.appendRecords(S, 'journal', [...rows].reverse(), { vals }), { ok: true, n: 0 }, '두 번째는 0');
  assert.equal(JSON.parse(mem.get('pt.journal')).length, 3);
  assert.ok(!mem.get('pt.journal').includes(SEC.bithumbKey));
  assert.deepEqual(MG.appendRecords(S, 'state', [{ positions: [] }]), { ok: false, n: 0 }, '보유는 절대 안 받음');
  assert.deepEqual(MG.appendRecords(S, 'settings', [{}]), { ok: false, n: 0 });
  assert.equal(MG.rowId('lessons', { id: 7 }), 'lessons:7');
  assert.equal(MG.rowId('journal', { pid: 'p', at: 9 }), 'j:p@9');
  assert.deepEqual(MG.OFF_APPEND, ['journal', 'lessons', 'outcomes']);
  clean();
});

test('서버 앱 끄기 도구 (srvhost): 미체결 취소 → 다시 읽기 · 평소 매도 길 engine.close(srvoff) · 먼지는 주문 없이 장부만 · 확인 못 하면 ok:false · 빗썸 잔고로 확인 · 쉬면 주문 막힘', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  e.cfg = { ...e.cfg, mode: 'live', feePct: 0.04 };
  const now = Date.now();
  const pos = (id, m, qty, entry) => ({ id, market: m, name: m.slice(4), qty, entry, cost: qty * entry, openedAt: now - 60e3, stop: entry * 0.98, initStop: entry * 0.98, target: entry * 1.05, mode: 'live' });
  e.st.positions = [pos('p1', 'KRW-XRP', 100, 1000), pos('p2', 'KRW-DOGE', 10, 100)];
  e.st.coinBase = { 'KRW-ETH': { at: now - 3600e3, base: 0 }, 'KRW-OLD': { at: now - 3 * 86400e3, base: 0 } };
  e.prices = { 'KRW-XRP': 1000, 'KRW-DOGE': 100 };
  const bal = { XRP: 100, DOGE: 10, ETH: 0 };
  let waits = [{ uuid: 'w1', market: 'KRW-ETH' }, { uuid: 'own', market: 'KRW-BTC' }], stuck = new Set(), cancels = [], sells = [];
  e.api = { accounts: async () => Object.entries(bal).map(([currency, b]) => ({ currency, balance: String(b), locked: '0' })),
    orders: async ({ market }) => waits.filter(o => o.market === market), cancel: async u => { cancels.push(u); if (!stuck.has(u)) waits = waits.filter(o => o.uuid !== u); }, ticker: async () => [{ trade_price: 1 }] };
  e.broker.sell = async (st, p) => { sells.push(p.market); bal[p.market.slice(4)] = 0; return { qty: p.qty, avg: 1000, fee: 40, proceeds: p.qty * 1000 - 40 }; };
  const p0 = H.offPos(e);
  assert.deepEqual(p0.markets.sort(), ['KRW-DOGE', 'KRW-ETH', 'KRW-XRP'], '보유 · 24시간 안 거래한 코인 (대표님 BTC·오래된 코인은 빼고)');
  // 🔧 2회차: 24시간 안에 거래한 ETH 에 걸린 주문(w1)은 대표님이 빗썸 앱에서 건 것 (서버 주문 기록 없음) → 안 건드림
  assert.deepEqual(await H.offCancel(e, { markets: p0.markets }), { ok: true, n: 0, left: 0, markets: [] });
  assert.deepEqual(cancels, [], '대표님 ETH·BTC 주문은 안 건드림');
  // 서버 주문 기록(orderIntents)과 맞는 주문만 취소 (같은 코인 · 같은 방향 · 기록 뒤에 생긴 것)
  const iso = t => new Date(t).toISOString();
  e.st.orderIntents = [{ id: 'i1', market: 'KRW-XRP', side: 'ask', at: now - 5e3 }];
  waits.push({ uuid: 'w0', market: 'KRW-XRP', side: 'ask', created_at: iso(now - 2e3) }, { uuid: 'mine-old', market: 'KRW-XRP', side: 'ask', created_at: iso(now - 3600e3) }, { uuid: 'mine-bid', market: 'KRW-XRP', side: 'bid', created_at: iso(now - 1e3) });
  assert.deepEqual(await H.offCancel(e, { markets: p0.markets }), { ok: true, n: 1, left: 0, markets: [] });
  assert.deepEqual(cancels, ['w0'], '서버가 낸 것만');
  waits.push({ uuid: 'w2', market: 'KRW-XRP', side: 'ask', created_at: iso(now) }); stuck.add('w2');
  const c2 = await H.offCancel(e, { markets: p0.markets });
  assert.deepEqual([c2.ok, c2.left, c2.markets], [true, 1, ['KRW-XRP']], '취소가 안 먹으면 남은 수');
  waits = []; stuck.clear(); e.st.orderIntents = []; cancels.length = 0;
  const jN = (S.load('journal', []) || []).length;
  const s1 = await H.offSell(e, { id: 'p1' });
  assert.equal(s1.ok, true, JSON.stringify(s1));
  assert.deepEqual([s1.ok, s1.sold, s1.krw], [true, true, 100000]);
  const s2 = await H.offSell(e, { id: 'p2' });
  assert.deepEqual([s2.ok, s2.dust, s2.krw], [true, true, 1000], '먼지: 주문 없이 장부만');
  assert.deepEqual(sells, ['KRW-XRP'], '먼지는 빗썸 주문 안 함');
  assert.equal(e.st.positions.length, 0);
  assert.ok((S.load('journal', []) || []).length >= jN, '일지는 평소 길 그대로');
  assert.deepEqual(await H.offSell(e, { id: 'p1' }), { ok: true, gone: true }, '두 번 불러도 다시 안 팖');
  // 확인 못 함: close 가 실패를 삼키고 보유가 남음 → ok:false
  e.st.positions = [pos('p3', 'KRW-SOL', 10, 10000)]; e.prices['KRW-SOL'] = 10000; bal.SOL = 10;
  e.broker.sell = async () => { throw new Error('bithumb 500'); };
  const s3 = await H.offSell(e, { id: 'p3' });
  assert.equal(s3.ok, false); assert.match(s3.msg, /확인 못 했어요/); assert.equal(e.st.positions[0].sellAgain, undefined, '다시 팔기는 서버 끄기가 정함');
  // 직접 주문 보유는 거절
  e.st.positions = [{ ...pos('p4', 'KRW-ADA', 10, 1000), mode: 'hand' }];
  assert.equal((await H.offSell(e, { id: 'p4' })).ok, false);
  // 확인: 장부 0 + 빗썸 미체결 0 + 잔고(원래 가진 양 빼고) 먼지 아래
  e.st.positions = []; e.st.orderIntents = []; bal.SOL = 0;
  e.st.coinBase['KRW-XRP'] = { at: now, base: 0 };
  assert.deepEqual(await H.offVerify(e, { markets: ['KRW-XRP', 'KRW-DOGE'] }), { ok: true, held: [], intents: 0 });
  bal.XRP = 50;
  assert.deepEqual((await H.offVerify(e, { markets: ['KRW-XRP'] })).held, ['KRW-XRP'], '빗썸에 남음');
  e.st.coinBase['KRW-XRP'].base = 50;
  assert.equal((await H.offVerify(e, { markets: ['KRW-XRP'] })).ok, true, '원래 가진 양은 대표님 것');
  waits = [{ uuid: 'w3', market: 'KRW-XRP' }];
  assert.equal((await H.offVerify(e, { markets: ['KRW-XRP'] })).ok, true, '🔧 2회차: 주문 기록이 0 이면 걸린 주문은 대표님 것 (서버 것으로 안 셈)');
  waits = [];
  e.st.orderIntents = [{ market: 'KRW-XRP' }];
  assert.equal((await H.offVerify(e, { markets: [] })).ok, false, '주문 기록 남음');
  e.st.orderIntents = [];
  // 페이지 도구로 나감 · 쉬면(park) 주문 막힘 (서버 표가 막혀도 앱이 먼저)
  const host = read('app/js/srvhost.js');
  for (const k of ['offPos()', 'offCancel(a)', 'offSell(a)', 'offVerify(a)']) assert.ok(host.includes(k), k);
  assert.doesNotMatch(host, /case 'freeze'|case 'unfreeze'/);
});

test('서버 앱 park(): 근무·오토 멈춤 · 주문 문이 닫힘 (fenced) · start 로 다시 열림', async () => {
  const e = { cfg: { mode: 'live' }, st: { positions: [], day: {}, kill: false, auto: { on: true }, orderIntents: [] }, timer: 1, prices: {}, tick: async () => {}, equity: () => 1e6, reload() {}, save() {}, stopAuto() { this.st.auto.on = false; }, toggleKill() {}, start() { this.timer = 1; }, stop() { this.timer = null; }, block: () => '' };
  const h = H.makeSrvHost({ engine: e, S: { settings: () => ({}), rawOf: () => '{}', storeIssue: {} }, ls: memLS({ 'pt.srvHost': '1' }), emit: () => {}, ui: {}, setI: () => 0 });
  h.api.mode(true);
  h.api.park();
  assert.equal(e.timer, null); assert.equal(h.api.status().frozen, true);
  const BX = await import('../../app/js/bithumb.js');
  const gate = BX.orderGate();
  assert.ok(gate, '주문 문 닫힘');
  assert.throws(() => gate.headers({ side: 'ask', market: 'KRW-XRP' }), e => e.code === 'fenced' || e.name === 'fenced' || /fenced/.test(String(e.kind || e.code || e.name || '')) || e.status === 409);
  h.api.mode(true); h.api.start({ run: true, auto: false, kill: false });
  assert.equal(e.timer, 1); assert.equal(h.api.status().frozen, false); assert.equal(BX.orderGate(), null, '다시 열림');
});

test('폰 끄기 화면: 확인 글 두 번 (보유 목록 · 원화 어림 · 미끄러짐 안내) · 전부 팔린다는 말 · 끄는 중 진행 · 예전 넘기기 글 없음', () => {
  const main = read('app/js/main.js'), vw = read('app/js/viewer.js'), sm = read('app/js/srvmode.js');
  assert.equal(SM.SM_MSG.offAsk, '서버를 끄면 보유 코인을 전부 팝니다');
  assert.match(main, /SM_MSG\.offAsk/); assert.match(main, /SM_MSG\.offAsk2/);
  assert.match(main, /시장가/);
  assert.match(vw, /switchOffFlat\(/);
  assert.doesNotMatch(vw + sm, /mode\/freeze|migr\/get|applyStage|manifestH/);
  assert.match(sm, /link\.post\('mode\/off', \{ sid, dev: d\.dev \}/);
});

test('#19 살아는 있는데 멈춘 서버: hb 의 eb (엔진 박동 나이) ≥ 120초 → 스트림이 건강해도 🆘 · 다시 돌면 꺼짐 · 화면이 꺼졌으면 그대로', async () => {
  const SOS = await import('../../app/js/sos.js');
  const ok = { on: true, conn: true, streamOkSince: Date.now() - 60e3, silentMs: 1000 };
  assert.equal(SOS.sosState({ ...ok, stalledS: 30 }, {}, Date.now(), 'off'), 'off');
  assert.equal(SOS.sosState({ ...ok, stalledS: 130 }, {}, Date.now(), 'off'), 'arm');
  assert.equal(SOS.sosState({ ...ok, stalledS: 130 }, { phone: false }, Date.now(), 'off'), 'off', '폰 인터넷이 없으면 어차피 못 팖');
  assert.equal(SOS.sosState({ ...ok, stalledS: 130, hidden: true }, {}, Date.now(), 'off'), 'off', '화면이 꺼진 동안은 새로 안 켬');
  assert.equal(SOS.sosState({ ...ok, stalledS: 0 }, {}, Date.now(), 'arm'), 'off', '엔진이 다시 돌면 꺼짐');
  // srvlink: hb d.eb → status().stalledS (연결돼 있고 20초 안에 받은 것만)
  const F = makeFakeSrv(); F.fence = 'on';
  const l = L.makeLink({ cfg: () => CFG, fetchImpl: F.fetch, ls: memLS(), hidden: () => false, setI: () => 0 });
  l.start();
  try {
    assert.ok(await until(() => l.status().conn && F.clients.size === 1));
    await tick(10);
    for (const c of F.clients) c.ctrl.enqueue(new TextEncoder().encode(JSON.stringify({ t: 'hb', at: Date.now(), d: { q: F.seq, eb: 150 } }) + '\n'));
    assert.ok(await until(() => l.status().stalledS === 150));
    for (const c of F.clients) c.ctrl.enqueue(new TextEncoder().encode(JSON.stringify({ t: 'hb', at: Date.now(), d: { q: F.seq } }) + '\n'));
    assert.ok(await until(() => l.status().stalledS === 0));
  } finally { l.stop(); }
  // 서버: Hub hbExtra → hb 에 eb (runner 는 근무 중 · 보유 있을 때만)
  const { Hub } = await import('../../server/stream.mjs');
  const runner = read('server/runner.mjs');
  assert.match(runner, /hbExtra: \(\) => \(ctl \? ebExtra\(\{ trade: ctl\.shouldTrade\(\), phaseIdle: ctl\.m\.phase === 'idle', (?:resume: !!ctl\.resumeFlatten, )?qBusy: ctl\.qBusy, busy, opening/, '🔧 1회차: 끄기·전환 중에는 eb 안 보냄 · 🔧 4회차: 다시 여는 중에도 (r4.test.mjs)');
  assert.equal(typeof Hub, 'function');
});

// ── 🔧 v228 1회차 고침
test('1회차: 서버가 전부 팔고 끄는 중 (phase flatten) → 건강한 스트림의 eb 가 커도 🆘 안 켬 · 끝나면 다시 규칙대로', async () => {
  const SOS = await import('../../app/js/sos.js');
  const ok = { on: true, conn: true, streamOkSince: Date.now() - 60e3, silentMs: 1000 };
  assert.equal(SOS.sosState({ ...ok, stalledS: 300, flat: true }, {}, Date.now(), 'off'), 'off');
  const F = makeFakeSrv(); F.fence = 'on';
  const l = L.makeLink({ cfg: () => CFG, fetchImpl: F.fetch, ls: memLS(), hidden: () => false, setI: () => 0 });
  l.start();
  const send = o => { for (const c of F.clients) c.ctrl.enqueue(new TextEncoder().encode(JSON.stringify(o) + '\n')); };
  try {
    assert.ok(await until(() => l.status().conn && F.clients.size === 1));
    await tick(10);
    F.push('mode', { on: true, sid: 's1', phase: 'flatten', step: 'sell', offing: 'abababababababab' });
    send({ t: 'hb', at: Date.now(), d: { q: F.seq, eb: 300 } });
    assert.ok(await until(() => l.status().flat === true));
    assert.equal(l.status().stalledS, 0, '끄는 중에는 엔진 멈춤으로 안 봄');
    assert.equal(SOS.sosState({ ...l.status(), streamOkSince: Date.now() - 60e3 }, { phone: true, relay: true }, Date.now(), 'off'), 'off');
    // 끄기가 멈춤 (서버가 계속 주인) → 다시 eb 로 봄
    F.push('mode', { on: true, sid: 's1', phase: 'idle' });
    send({ t: 'hb', at: Date.now(), d: { q: F.seq, eb: 300 } });
    assert.ok(await until(() => l.status().flat === false && l.status().stalledS === 300));
  } finally { l.stop(); }
});

for (const variant of ['mode-get-fails-once', 'server-reverifying-held-1']) test('1회차: 서버가 끄기를 끝낸 뒤 다시 켬 · ' + variant + ' → 바로 멈춤 화면이 아님 (확인 중 · 보기만) → 서버가 쉼 · 보유 0 이면 주인 · 기록도 받음', async () => {
  const F = makeFakeSrv(); F.pos = []; F.fence = 'off'; F.recs = recs();
  const sid = 'abcdefabcdef0123';
  F.mode = variant === 'server-reverifying-held-1' ? { mode: 'off', sid, phase: 'idle', parked: false, held: -1, intents: -1 } : { mode: 'off', sid, phase: 'idle', parked: true, held: 0, intents: 0, sold: 2 };
  let fails = variant === 'mode-get-fails-once' ? 1 : 0;
  const f0 = F.fetch; F.fetch = async (u, i) => { if (String(u).endsWith('/srv/mode') && fails > 0) { fails--; throw new TypeError('network'); } return f0(u, i); };
  oldPhone();
  const ls = memLS();
  SM.saveOn({ on: true, sid: 's1', handed: true, at: Date.now() - 600e3, offing: sid, offAt: Date.now() - 300e3 }, ls);
  const a = rig(F, { ls });
  try {
    assert.equal(await a.v.boot({ ver: 'srv-5.1' }), 'checking');
    assert.equal(a.v.on, true, '보기만 (주문 안 함)'); assert.equal(a.v.V.stale, null);
    assert.equal(SM.loadOn(ls).offing, sid, '끄는 중 표시 그대로');
    assert.equal(a.left.length, 0, '아직 주인 아님');
    if (variant === 'server-reverifying-held-1') {
      await a.v.recheck(); await a.v.recheck(); await a.v.recheck();
      assert.equal(a.v.V.stale, null, '다시 확인하는 중이면 계속 기다림'); assert.equal(a.left.length, 0);
      F.mode = { mode: 'off', sid, phase: 'idle', parked: true, held: 0, intents: 0 };
    }
    await a.v.recheck();
    assert.equal(a.left.length, 1); assert.equal(a.left[0].flat, true);
    assert.deepEqual(SM.loadOn(ls), { on: false });
    assert.deepEqual(JSON.parse(mem.get('pt.state')).positions, [], '보유 0 으로 주인');
    assert.ok(await until(() => ls.getItem(VW.RECS_KEY) === null), '닫은 거래 기록을 받음');
    assert.equal(JSON.parse(mem.get('pt.journal')).length, 3);
  } finally { done(a.v); clean(); }
});

test('1회차: 다시 켤 때 서버 답이 계속 없음 → 세 번째에 멈춤 화면 (예전처럼) · 서버가 팔지 않고 꺼짐(forced) → 바로 멈춤', async () => {
  const F = makeFakeSrv(); F.pos = []; F.fence = 'off';
  const f0 = F.fetch; F.fetch = async (u, i) => { if (String(u).endsWith('/srv/mode')) throw new TypeError('network'); return f0(u, i); };
  const ls = memLS();
  SM.saveOn({ on: true, sid: 's1', handed: true, at: Date.now(), offing: 'abcdefabcdef0123' }, ls);
  const a = rig(F, { ls });
  try {
    assert.equal(await a.v.boot({ ver: 'srv-5.1' }), 'checking');
    await a.v.recheck(); await a.v.recheck(); assert.equal(a.v.V.stale, null);
    await a.v.recheck(); assert.ok(a.v.V.stale, '세 번째엔 멈춤'); assert.equal(a.left.length, 0, '주인은 대표님 확인 뒤에만');
  } finally { done(a.v); }
  const G = makeFakeSrv(); G.pos = []; G.fence = 'off'; G.mode = { mode: 'off', sid: 's1', phase: 'idle', forced: true, parked: false, held: -1 };
  const ls2 = memLS(); SM.saveOn({ on: true, sid: 's1', handed: true, at: Date.now() }, ls2);
  const b = rig(G, { ls: ls2 });
  try { assert.equal(await b.v.boot({ ver: 'srv-5.1' }), 'stale'); } finally { done(b.v); }
});
