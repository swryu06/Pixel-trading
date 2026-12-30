// ☁️ v228 서버 모드 (폰 쪽) 2: 기록 옮기기 · 켜기·끄기 절차 · 보기만 화면(낙관적 버튼) · 안전망 · 서버 앱 proto 2 · v226.8 그대로
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { makeFakeSrv, CFG, memLS, until, tick } = await import('./fakesrv.mjs'); // localStorage 다음에 (store.js 가 켤 때 잡음)
const S = await import('../../app/js/store.js');
const MG = await import('../../app/js/migrate.js');
const SM = await import('../../app/js/srvmode.js');
const VW = await import('../../app/js/viewer.js');
const H = await import('../../app/js/srvhost.js');
const L = await import('../../app/js/srvlink.js');
const BX = await import('../../app/js/bithumb.js');
const B = await import('../../app/js/backup.js');
const SC = await import('../../app/js/synccore.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const SEC = { bithumbKey: 'BKEY-aaaaaaaaaaaa', bithumbSecret: 'BSEC-bbbbbbbbbbbb', claudeKey: 'sk-ant-cccccccccccc', relayKey: CFG.relayKey, tgToken: '123456:tgtokenxxxx', tgChat: '987654321' };

// 가짜 store (Map) · ls 는 pt.* 키
function fakeStore(ls) {
  const big = new Map();
  return {
    IDB_KEYS: ['preds', 'scene2'],
    rawOf: k => (big.has(k) ? big.get(k) : ls.getItem('pt.' + k)),
    importRaw: (k, raw) => { if (['preds', 'scene2'].includes(k)) big.set(k, raw); else ls.setItem('pt.' + k, raw); return true; },
    settings: () => JSON.parse(ls.getItem('pt.settings') || '{}'), saveSettings: c => ls.setItem('pt.settings', JSON.stringify(c)),
    state: () => JSON.parse(ls.getItem('pt.state') || '{}'), saveState: s => ls.setItem('pt.state', JSON.stringify(s)),
    setLeaseHold: () => {}, storeIssue: {}, _big: big,
  };
}
function phone() {
  const ls = memLS();
  ls.setItem('pt.settings', JSON.stringify({ ...SEC, relayIP: CFG.relayIP, mode: 'live', capitalKRW: 2e6, srvMode: 'off' }));
  ls.setItem('pt.state', JSON.stringify({ positions: [], orderIntents: [], kill: false, day: { realized: 1200 } })); // 🔧 'ON = 0개일 때만': 켜는 폰은 보유 0
  ls.setItem('pt.journal', JSON.stringify([{ name: '비트', pnl: 100, note: '한글 기록 🎯' }]));
  ls.setItem('pt.notes', JSON.stringify({ ACE: { x: 1 } }));
  ls.setItem('pt.srvSeq', '{"boot":"b","q":3}'); ls.setItem('pt.tgStat', '{}'); ls.setItem('pt.state.bad', 'x');
  const S2 = fakeStore(ls);
  S2._big.set('preds', JSON.stringify(Array.from({ length: 400 }, (_, i) => ({ src: 'TEAM', at: i, market: 'KRW-BTC', p: '가'.repeat(5) }))));
  return { ls, S: S2 };
}

test('옮기기 조각: gz·raw 둘 다 · 한글 · 여러 조각 · 지문이 다르면 null', async () => {
  let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const raw = JSON.stringify({ x: Array.from({ length: 400 }, () => '한글 기록 🎯 ' + rnd().toString(36)) });
  for (const gz of [true, false]) {
    const ps = await MG.partsOf('s1', 'journal', raw, { gz, partBytes: 300 });
    assert.ok(ps.length > 1, '여러 조각'); assert.equal(ps[0].enc, gz ? 'gz' : 'raw'); assert.equal(ps[0].h, SC.fnv2(raw));
    for (const p of ps) assert.ok(JSON.stringify(p).length < 48 * 1024);
    assert.equal(await MG.joinItem([...ps].reverse()), raw, '차례가 섞여도');
    assert.equal(await MG.joinItem(ps.slice(1)), null, '모자라면 null');
    const bad = ps.map((p, i) => (i === 0 ? { ...p, b: p.b.slice(0, -4) + 'AAAA' } : p));
    assert.equal(await MG.joinItem(bad), null, '깨지면 null');
  }
  assert.ok(MG.MIG.partBytes * 4 / 3 + 200 < 48 * 1024, '조각 본문 48KB 아래');
});

test('옮길 키: 기기 것·캐시·.bad·DENY 는 빼고 state·run·settings 는 맨 뒤 · 설정의 키는 뺌 · 가벼운 옮기기', () => {
  const { ls, S: S2 } = phone();
  const ks = MG.migKeys({ ls, S: S2 });
  assert.deepEqual(ks.slice(-3), ['state', 'run', 'settings']);
  for (const k of ['srvSeq', 'tgStat', 'state.bad', 'srvOn', 'dataUse']) assert.equal(ks.includes(k), false, k);
  assert.ok(ks.includes('journal') && ks.includes('preds') && ks.includes('notes'));
  const lite = MG.migKeys({ ls, S: S2, full: false });
  assert.equal(lite.includes('preds'), false); assert.ok(lite.includes('journal'));
  const sraw = MG.rawOfKey('settings', { S: S2 });
  for (const v of Object.values(SEC)) assert.equal(sraw.includes(v), false, '키 없음');
  assert.equal(sraw.includes(CFG.relayIP), false, '서버 주소 없음');
  assert.deepEqual(JSON.parse(MG.rawOfKey('run', { S: S2, run: { run: 1, auto: 0, kill: 0, x: 9 } })), { run: true, auto: false, kill: false });
  // 키 값이 기록 안에 섞여 있으면 멈춤
  ls.setItem('pt.notes', JSON.stringify({ oops: 'my key ' + SEC.bithumbSecret }));
  assert.throws(() => MG.snapshot({ ls, S: S2, cfg: SEC }), e => e.code === 'secret' && e.message === '키가 섞여 있어 멈췄어요');
  assert.deepEqual(SC.DENY_KEYS.filter(k => ['srvOn', 'srvSeq', 'dataUse', 'srvChip', 'pt-mig'].includes(k)).length, 5, 'DENY');
  assert.ok(SC.SETTINGS_DROP.includes('fenceTok'));
});

function onDeps(F, { ls, S: S2 }, extra = {}) {
  const views = [];
  let held = false, sellTried = false;
  const link = L.makeLink({ cfg: () => CFG, dev: 'd1', fetchImpl: F.fetch, ls, setI: () => 0 });
  return {
    views, get held() { return held; }, setSell: v => { sellTried = v; },
    d: { link, S: S2, ls, dev: 'd1', full: true, cfg: () => ({ ...SEC }), engine: { st: { positions: [], orderIntents: [] } }, idle: () => true, openMine: async () => ({ ok: true, n: 0 }), sellOnly: () => { held = true; }, unhold: () => { held = false; }, runOf: () => ({ run: true, auto: true, kill: false }), fence: () => SM.fenceNow(CFG, { fetchImpl: F.fetch }), enterView: sid => views.push(sid), wait: () => tick(1), ...extra },
  };
}

test('켜기 ON (보유 0): 기록 올리기 → on · 서버가 받은 기록 = 폰 기록 (키 없음 · state 는 0 개) · pt.srvOn 먼저 · 펜스 켜짐', async () => {
  const F = makeFakeSrv({ partBytes: 400 }), P = phone(), x = onDeps(F, P);
  const progress = [];
  const r = await SM.switchOn({ ...x.d, onProgress: (t, a, b) => progress.push([t, a, b]) });
  assert.equal(r.ok, true, r.msg); assert.equal(F.fence, 'on'); assert.deepEqual(x.views, [r.sid]);
  assert.equal(r.msg, '☁️ 서버 모드 켜짐 · 이제 서버가 매매해요');
  assert.equal(F.adopted.journal, P.ls.getItem('pt.journal')); assert.equal(F.adopted.preds, P.S._big.get('preds'));
  assert.equal(SM.stateFlat(F.adopted.state), true, '서버는 0 개로 시작');
  assert.deepEqual(JSON.parse(F.adopted.run), { run: true, auto: true, kill: false });
  const all = JSON.stringify(F.calls.map(c => c.body));
  const raws = await Promise.all(Object.keys(F.adopted).map(k => F.adopted[k]));
  for (const v of Object.values(SEC).filter(v => v !== CFG.relayKey)) { assert.equal(all.includes(v), false, '보낸 글에 키 없음'); assert.equal(raws.join('').includes(v), false); }
  assert.ok(progress.some(([t]) => t === '서버로 옮기는 중'));
  const order = F.calls.map(c => c.p).filter(p => p.startsWith('/srv/mode'));
  assert.deepEqual(order, ['/srv/mode/prep', '/srv/mode/on']);
});

test('켜기: 보유·주문·빗썸 미체결이 있으면 서버에 아무것도 안 보내고 wait · 주문 중이면 wait · 서버 거절 · 키 없음', async () => {
  const F = makeFakeSrv(), P = phone(), x = onDeps(F, P);
  x.d.engine = { st: { positions: [{ market: 'KRW-XRP', qty: 1 }], orderIntents: [] } };
  const r = await SM.switchOn(x.d);
  assert.equal(r.ok, false); assert.equal(r.wait, true); assert.equal(r.msg, SM.SM_MSG.waitZero(1));
  x.d.engine = { st: { positions: [], orderIntents: [{ market: 'KRW-XRP' }] } };
  assert.equal((await SM.switchOn(x.d)).msg, SM.SM_MSG.waitZero(1));
  x.d.engine = { st: { positions: [], orderIntents: [] } }; x.d.openMine = async () => ({ ok: true, n: 2 });
  const r2 = await SM.switchOn(x.d); assert.equal(r2.wait, true); assert.equal(r2.msg, SM.SM_MSG.ordOpen(2));
  x.d.openMine = async () => { throw new Error('429'); };
  assert.equal((await SM.switchOn(x.d)).msg, SM.SM_MSG.ordUnknown, '못 읽으면 넘어가지 않음');
  x.d.openMine = async () => ({ ok: true, n: 0 }); x.d.idle = () => false;
  assert.equal((await SM.switchOn(x.d)).msg, '주문 중이라 잠시 뒤 다시');
  assert.equal(F.calls.filter(c => c.p.startsWith('/srv/')).length, 0, '서버에 아무것도 안 보냄'); assert.equal(F.fence, 'off'); assert.deepEqual(SM.loadOn(P.ls), { on: false });
  // 저장된 state 에 보유가 남아 있으면 (엔진과 다름) 안 넘어감
  const P2 = phone(); P2.ls.setItem('pt.state', JSON.stringify({ positions: [{ market: 'KRW-XRP', qty: 1 }] }));
  const r4 = await SM.switchOn(onDeps(makeFakeSrv(), P2).d); assert.equal(r4.wait, true); assert.equal(r4.msg, SM.SM_MSG.notFlat);
  const F2 = makeFakeSrv(); F2.keys = false; const z = onDeps(F2, phone());
  assert.equal((await SM.switchOn(z.d)).msg, '서버에 빗썸 키가 없어요 (sudo pt-keys)');
  const F3 = makeFakeSrv(); F3.fail.prep = true; const w = onDeps(F3, phone());
  const r3 = await SM.switchOn(w.d); assert.equal(r3.ok, false); assert.equal(r3.msg, '바빠요'); assert.equal(F3.fence, 'off');
  assert.deepEqual(SM.zeroOf({ st: { positions: [{}], orderIntents: [{}, null] } }), { zero: false, n: 1, intents: 1 });
  assert.equal(SM.stateFlat('{"positions":[],"orderIntents":[],"waits":[],"pending":null,"day":{}}'), true);
  for (const bad of ['{"positions":[{}]}', '{"orderIntents":[{}]}', '{"waits":[{}]}', '{"pending":{"m":1}}', 'x', '[]']) assert.equal(SM.stateFlat(bad), false, bad);
});

test('켜기: 올리다 끊김 → 다시 (have 로 이어서) · on 답을 잃음 → 펜스 확인 → 보기만', async () => {
  const F = makeFakeSrv(), P = phone(), x = onDeps(F, P);
  F.fail.putOnce = true; F.fail.onLost = true;
  const r = await SM.switchOn(x.d);
  assert.equal(r.ok, true); assert.equal(F.fence, 'on'); assert.deepEqual(x.views, [r.sid], '펜스가 켜졌으니 보기만');
  assert.equal(x.held, true, '답을 잃은 동안 팔기만 (보기만으로 넘어감)');
  // 답을 잃었고 서버도 안 켰음 → abort 되면 이 폰이 계속
  const F2 = makeFakeSrv(), y = onDeps(F2, phone());
  const f0 = F2.fetch; F2.fetch = (u, i) => (String(u).endsWith('/srv/mode/on') ? Promise.reject(new TypeError('lost')) : f0(u, i));
  y.d.link = L.makeLink({ cfg: () => CFG, dev: 'd1', fetchImpl: F2.fetch, ls: memLS(), setI: () => 0 }); y.d.fence = () => SM.fenceNow(CFG, { fetchImpl: F2.fetch });
  const r2 = await SM.switchOn(y.d);
  assert.equal(r2.ok, false); assert.equal(F2.fence, 'off'); assert.equal(y.views.length, 0); assert.equal(y.held, false, '팔기만 풂');
});

function viewerRig(F, { ls = memLS(), cfg = { ...SEC, ...CFG, mode: 'live' } } = {}) {
  const said = [], toasts = [], muted = [];
  const ui = { say: (w, t) => said.push(t), busy: () => {}, stage: (...a) => said.push(['stage', ...a]), fx: k => said.push(['fx', k]), alert: () => said.push(['alert']) };
  const engine = { cfg, st: { positions: [], day: {}, kill: false, auto: null }, prices: {}, timer: 1, stopped: 0, stop() { this.timer = null; this.stopped++; }, start() { this.timer = 1; }, api: null };
  const v = VW.makeViewer({ engine, ui, doc: null, ls, dev: 'd1-x', fetchImpl: F.fetch, setI: () => 0, LP: null, toast: t => toasts.push(t), tgMute: m => muted.push(m), pushLog: () => {} });
  return { v, engine, said, toasts, muted, ls };
}

test('보기만 화면: 들어가면 엔진 멈춤 · 텔레그램 쉼 · 보유는 서버 P 로 · 버튼은 먼저 바뀌고 서버가 거절하면 되돌림', async () => {
  const F = makeFakeSrv(); F.pos = [{ m: 'KRW-XRP', n: '리플', q: 10, e: 1000, s: 980, tg: 1050, via: 'meet', o: 1 }];
  F.fence = 'on'; F.mode = { mode: 'on', sid: 's1', phase: 'idle' }; // 🔧 v228b: 펜스가 꺼져 있으면 보기만은 스스로 그만둠 (v228c 시험)
  const { v, engine, toasts, muted, ls } = viewerRig(F);
  try {
    v.enter('s1');
    assert.equal(v.on, true); assert.equal(engine.timer, null); assert.deepEqual(muted, [true]); assert.equal(S.srvView(), true);
    assert.deepEqual(SM.loadOn(ls), { on: true, sid: 's1' }, 'pt.srvOn 먼저');
    assert.ok(await until(() => engine.st.positions.length === 1));
    assert.equal(engine.st.positions[0].market, 'KRW-XRP'); assert.equal(engine.st.positions[0].qty, 10); assert.equal(engine.st.positions[0].srv, true);
    // 낙관적: 누르자마자 바뀜
    F.fail.cmdRefuse = true;
    const p = v.press('pause');
    assert.equal(engine.st.kill, true, '먼저 바뀜');
    const r = await p;
    assert.equal(r.ok, false); assert.equal(engine.st.kill, false, '서버가 거절 → 되돌림'); assert.ok(toasts.includes('서버가 거절했어요'));
    F.fail.cmdRefuse = false;
    const r2 = await v.press('pause'); assert.equal(r2.ok, true); assert.equal(engine.st.kill, true, '서버가 확인');
    // 서버 st 프레임이 이김
    F.push('st', { run: { on: true, auto: false, kill: false } });
    assert.ok(await until(() => engine.st.kill === false));
    // ui 프레임 → 이 폰 사무실 그림 (허용된 것만)
    F.push('ui', { f: 'say', a: ['ACE', '서버 회의 시작'] }); F.push('ui', { f: 'render', a: [] });
    assert.ok(await until(() => v.V.M.run.on === true));
    v.leave(); assert.equal(S.srvView(), false); assert.equal(BX.orderGate(), null);
  } finally { v.leave(); S.setLeaseHold(''); }
});

test('보기만: 서버 모드가 다른 곳에서 꺼짐(mode 프레임) → stale · 매매 안 켬 · 이 폰 기록에 보유가 남은 채 보기만이 되면 알리기만 (📱 카드·맡기기 없음)', async () => {
  const F = makeFakeSrv(); F.fence = 'on'; F.mode = { mode: 'on', sid: 'OTHER', phase: 'idle' };
  const ls = memLS(); ls.setItem('pt.state', JSON.stringify({ positions: [{ market: 'KRW-DOGE', qty: 100, entry: 200, name: '도지' }] }));
  mem.set('pt.state', ls.getItem('pt.state'));
  const { v, engine, toasts } = viewerRig(F, { ls });
  try {
    v.enter('?');
    assert.ok(toasts.includes(VW.VMSG.localLeft(1)), '알리기만');
    assert.equal('orphan' in v.V, false); assert.equal(v.checkOrphans, undefined);
    F.push('mode', { on: false, sid: 'OTHER', phase: 'idle', step: '' }); // 펜스는 아직 켜짐 → 믿지 않음 (예전 프레임일 수 있음)
    await tick(100); assert.equal(v.on, true, '펜스로 확인되기 전엔 그대로');
    F.fence = 'off'; F.mode = { mode: 'off', sid: 'OTHER', phase: 'idle', forced: true };
    F.push('mode', { on: false, sid: 'OTHER', phase: 'idle', step: '' });
    assert.ok(await until(() => !v.on));
    assert.ok(v.V.stale); assert.equal(SM.loadOn(ls).stale, true); assert.equal(engine.timer, null, '자동으로 안 켬');
  } finally { v.leave(); S.setLeaseHold(''); mem.delete('pt.state'); BX.setOrderGate(null); } // 2회차: 서버가 남긴 보유 카드의 팔기만 문지기 정리
  assert.equal(VW.orphansOf, undefined);
});

test('이 폰이 매매 중인데 Caddy 가 409 pt_srvmode → 바로 보기만 (pt.srvOn 저장)', async () => {
  const F = makeFakeSrv(); F.fence = 'on';
  const { v, ls } = viewerRig(F);
  try {
    const api = new BX.Bithumb({ key: 'K'.repeat(20), secret: 'S'.repeat(32), base: 'https://3-38-120-15.sslip.io', relayKey: 'rk' }, async () => ({ ok: false, status: 409, text: async () => '{"error":{"name":"pt_srvmode","message":"x"}}' }));
    await assert.rejects(api.buyMarketKRW('KRW-XRP', 10000), e => e.kind === 'fenced');
    assert.equal(v.on, true); assert.deepEqual(SM.loadOn(ls), { on: true, sid: '?' });
    await assert.rejects(api.buyMarketKRW('KRW-XRP', 10000), e => e.kind === 'fenced' && e.fence === 'local', '이제는 보내지도 않음');
  } finally { v.leave(); S.setLeaseHold(''); }
});

test('보기만 안전망: 엔진 근무·회의·오토·멈춤 안 함 · AI 안 부름 · 보유 저장 안 함 · 텔레그램 쉼 · 불러오기 막음', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(t) : () => {}) }));
  S.setLeaseHold('srv');
  try {
    e.start(); assert.equal(e.timer, null); assert.ok(said.includes('☁️ 서버가 매매 중 · 버튼은 서버로 보내요'));
    const k0 = e.st.kill; e.toggleKill(); assert.equal(e.st.kill, k0);
    e.startAuto({ coins: [] }); assert.equal(!!e.st.auto?.on, false);
    let ran = false; e.busy = false; e.ph = () => { ran = true; return {}; }; await e.cycle(true); assert.equal(ran, false, '회의 안 엶');
    const before = mem.get('pt.state'); S.saveState({ ...e.st, positions: [{ market: 'KRW-X' }] }); assert.equal(mem.get('pt.state'), before, '보유 저장 안 함');
    const { LLM } = await import('../../app/js/llm.js');
    await assert.rejects(new LLM({ apiKey: 'sk-test' }).ask({ system: 'x', user: 'y' }), /srv-view/);
    const N = await import('../../app/js/notify.js'); N.tgReset(); N.tgDeps({ cfg: () => ({ tgOn: true, tgToken: 'a:b', tgChat: '1' }), fetch: async () => ({ ok: true, json: async () => ({ ok: true }) }), later: () => {} });
    N.tgMute(true); assert.equal(N.tgSend('x', 'k'), false); N.tgMute(false); N.tgReset();
  } finally { S.setLeaseHold(''); }
  S.storeIssue.switchHold = 1; let ran2 = false; e.ph = () => { ran2 = true; return {}; }; await e.cycle(false); assert.equal(ran2, false, '넘기는 몇 초엔 새 회의 안 엶'); S.storeIssue.switchHold = 0;
  const main = read('app/js/main.js');
  assert.match(main, /async function loadBackup\(file\) \{\n\s+if \(viewer\?\.on\) \{ bkMsg\(VMSG\.importBlock\); return; \}/);
  assert.equal(VW.VMSG.importBlock, '서버 모드에선 불러오기 안 돼요');
  assert.match(main, /if \(viewer\?\.on\) \{ viewer\.B\.start\(\); return; \}/); assert.match(main, /if \(viewer\?\.on\) \{ viewer\.B\.kill\(\); return; \}/);
});

test('서버 앱 proto 2: ui 를 폰으로 (허용된 것만 · 키 가림 · result 는 작게) · 보유 P · 바뀐 것만 st · 사고팔면 trade', async () => {
  const sent = [];
  const emit = H.makeEmit({ send: s => sent.push(JSON.parse(s)), secrets: () => [SEC.bithumbSecret] });
  const ui = { say: () => {}, render: () => {}, result: () => {}, stage: () => {}, meetEnd: () => {} };
  const tap = H.wrapUi(ui, emit);
  ui.say('ACE', `비밀 ${SEC.bithumbSecret} 입니다`); ui.render(); ui.result({ decision: 'BUY', market: 'KRW-XRP', calc: { big: 1 }, board: [1, 2] }); ui.stage('ACE', 2); ui.meetEnd({});
  assert.deepEqual(sent.map(f => f.d.f), ['say', 'result', 'stage', 'meetEnd'], 'render 는 안 보냄');
  assert.equal(JSON.stringify(sent).includes(SEC.bithumbSecret), false, '키 가림');
  { const r = sent[1].d.a[0]; assert.equal(r.decision, 'BUY'); assert.equal(r.market, 'KRW-XRP'); assert.equal(r.calc, undefined, '계산 뺌'); assert.deepEqual(r.board, [], '☁️ v228.7 점수판은 코인 줄만 (위 8줄)'); }
  assert.equal(tap.office.meet.on, true); assert.equal(tap.cnt.filter(x => x[1] === 'M').length, 1);
  const e = { cfg: { mode: 'live' }, st: { positions: [{ id: 'a', market: 'KRW-XRP', name: '리플', qty: 10, entry: 1000, stop: 980, target: 1050, openedAt: 5, via: 'meet' }], day: { realized: 10 }, kill: false, auto: null }, timer: 1, prices: {}, tick: async () => {}, equity: () => 1e6, reload() {}, toggleKill() { this.st.kill = !this.st.kill; }, start() { this.timer = 1; }, stop() { this.timer = null; } };
  const ls = memLS({ 'pt.srvHost': '1' }), out = [];
  const h = H.makeSrvHost({ engine: e, S: { settings: () => ({}), rawOf: () => '{}', storeIssue: {} }, ls, emit: f => out.push(f), ui: {}, setI: () => 0, trades: () => [{ market: 'KRW-XRP', pnl: 500, why: 'target', mode: 'live', at: new Date().toISOString() }] });
  assert.equal(h.api.proto, 2); assert.equal(h.legacy, false);
  h.emitLoop(); assert.equal(out[0].t, 'st'); assert.deepEqual(out[0].d.pos[0], { m: 'KRW-XRP', n: '리플', q: 10, e: 1000, s: 980, tg: 1050, via: 'meet', o: 5, ask: [] }); // 🔧 z5회차: ask = 서버 매도 주문 기록 (🆘 가 서버 것만 취소)
  out.length = 0; h.emitLoop(); assert.equal(out.length, 0, '안 바뀌면 안 보냄');
  e.st.positions = []; h.emitLoop();
  const tr = out.find(f => f.t === 'trade'); assert.deepEqual({ s: tr.d.s, m: tr.d.m, pnl: tr.d.pnl }, { s: 'S', m: 'KRW-XRP', pnl: 500 });
  assert.deepEqual(out.find(f => f.t === 'st').d.pos, []);
  // 서버 모드 꺼짐이면 근무·오토·분석 거절 · 켜지면 됨
  assert.equal((await h.api.cmd('start')).msg, '☁️ 서버 모드가 꺼져 있어요'); assert.equal(h.api.start({ run: true }).ok, false);
  h.api.mode(true); assert.equal((await h.api.cmd('pause')).ok, true); assert.equal(e.st.kill, true);
  h.api.mode(false); assert.equal(e.timer, null, '꺼지면 쉼');
  const snap = h.api.snap(); for (const k of ['pos', 'run', 'day', 'eq', 'cash', 'intents', 'down', 'office', 'cnt']) assert.ok(k in snap, k);
  for (const k of ['desk', 'logs']) assert.ok(!(k in snap), k + ' 은 snap 에서 뺌 (폰이 안 씀)');
  assert.equal(snap.office.sell, false);
});

test('서버 앱: adopt 로 받은 기록의 지문 = 폰이 보낸 지문 (설정은 서버 키 그대로) · fenceTok 는 모양만 · 감사 비교', async () => {
  const ls = memLS({ 'pt.srvHost': '1' });
  ls.setItem('pt.settings', JSON.stringify({ bithumbKey: 'SRVKEY-111111111', fenceTok: 'F'.repeat(43), relayIP: '3.38.120.15', mode: 'live' }));
  const S2 = fakeStore(ls);
  const e = { cfg: S2.settings(), st: { positions: [], day: {} }, timer: null, reload() { this.cfg = S2.settings(); }, start() { this.timer = 1; }, stop() { this.timer = null; }, tick: async () => {}, equity: () => 0 };
  const h = H.makeSrvHost({ engine: e, S: S2, ls, emit: () => {}, ui: {}, setI: () => 0 });
  const P = phone(); const snap = MG.snapshot({ ls: P.ls, S: P.S, run: { run: true, auto: false, kill: true }, cfg: SEC });
  const items = [...snap.items].map(([k, x]) => ({ k, raw: x.raw }));
  const r = await h.api.adopt({ items });
  assert.equal(r.ok, true); assert.deepEqual(r.h, MG.manifestOf(snap), '다시 읽은 지문 = 폰 목록');
  const set = S2.settings(); assert.equal(set.bithumbKey, 'SRVKEY-111111111'); assert.equal(set.fenceTok, 'F'.repeat(43)); assert.equal(set.capitalKRW, 2e6);
  assert.equal(h.api.start().ok, false, '펜스 전엔 안 켬'); h.api.mode(true);
  const st = h.api.start(); assert.equal(st.ok, true); assert.equal(e.timer, 1);
  // 덤프·읽기 (끄기용) · 키 없음
  const d = h.api.dump(); assert.ok(d.settings && d.state && d.run); assert.equal(h.api.read('settings').includes('SRVKEY'), false); assert.equal(h.api.read('settings').includes('FFFF'), false);
  assert.equal(h.api.secrets({ fenceTok: 'short' }).ok, false); assert.equal(h.api.secrets({ fenceTok: 'G'.repeat(43) }).ok, true);
  // 감사
  const A = H.auditCompare([{ market: 'KRW-XRP', qty: 120, entry: 1000 }, { market: 'KRW-BTC', qty: 0.001, entry: 1e8 }], [{ currency: 'XRP', balance: '0', locked: '0' }, { currency: 'BTC', balance: '0.0009', locked: '0.0001' }, { currency: 'DOGE', balance: '3', locked: '0' }], { prices: { 'KRW-DOGE': 100 } });
  assert.deepEqual(A, { ok: false, diffs: [{ m: 'KRW-XRP', srv: 120, bx: 0 }] }, '잠긴 양 포함 · 5천원 아래 무시');
  assert.equal(H.auditCompare([{ market: 'KRW-XRP', qty: 120, entry: 1000 }], [], { intents: [{ market: 'KRW-XRP' }] }).ok, true, '주문 중인 코인은 뺌');
});

test('v226.8 그대로: broker·exitx·notify 는 한 글자도 안 바뀜 · 엔진은 끝의 안전망만 · lease/sync/takeover 없음 · sw FILES', () => {
  const at = f => execFileSync('git', ['show', `17bc866:${f}`], { cwd: new URL('../../', import.meta.url).pathname, encoding: 'utf8', maxBuffer: 64 << 20 });
  // 🧑‍💼🛡 v228.13 주문 방식 고르기(execpick)가 broker·exitx·engine 에 넣은 고리만 빼고 비교 (서버 모드 일은 여전히 안 건드림)
  const cut = (x, re, to = '') => { const y = x.replace(re, to); assert.notEqual(y, x, `unEp: ${re}`); return y; };
  const unEpB = x => {
    x = x.split('\n').filter(l => !/^import \{ EP, bookOf, buyLine|^import \{ tickOf \} from '\.\/wall\.js';$|^    \/\/ 🧑‍💼 v228\.13 코드 승우|^    let pk = null;$|^    if \(this\._exOn\(\) && this\.api\.buyLimit|^\s+if \(mk\.inside\)|^    const sk = this\._exOn\(\)|^\s+if \(sk && f\.vol > 0 && ob0\?\.bid > 0\) exNote|^\s+if \(sk\) exNote\('sell', 'lim'|^\s+if \(sk\) \{ it\.ls = '\?'; this\._save\(\); \}/.test(l)).join('\n');
    x = cut(x, /      else if \(this\._exOn\(\) && typeof this\.paperBuy[\s\S]*?\n        \}\n      \}\n(?=      const fill = price \* \(1 \+)/);
    x = cut(x, /      if \(pk\) r = await this\._exBuy[^\n]*\n      else if \(plan\.maker\?\.step/, '      if (plan.maker?.step');
    x = cut(x, /  \/\/ ── 🧑‍💼🛡 v228\.13 주문 방식 고르기[\s\S]*?\n(?=  \/\/ 🔧 v222 주문 직전 마지막 확인)/);
    x = cut(x, ' it.mkT = Math.max(+it.mkT || 0, +mk.T || 0); this._save(); } // 🧑‍💼 v228.13 나눠 사기: 이미 넓힌 창은 줄이지 않음', ' it.mkT = mk.T; this._save(); }');
    x = cut(x, '(plan?.up ? a2 / price0 - 1 : Math.abs(a2 / price0 - 1)) * 100 : 0; // 🧑‍💼 v228.13 up: 오른 쪽만 (내려가면 마저 삼)', 'Math.abs(a2 / price0 - 1) * 100 : 0;');
    x = cut(x, /      if \(plan\?\.up && !\(a2 > 0\)\) \{[^\n]*\n[^\n]*\n[^\n]*\n      \}\n/);
    x = cut(x, /      if \(this\._exOn\(\) && typeof this\.pickSell === 'function' && typeof this\.paperSell[\s\S]*?\n        \}\n      \}\n/);
    x = cut(x, /      \/\/ 🛡 v228\.13 지훈이 고름[\s\S]*?\n      if \(limGo\) \{\n/, "      if (!lockQ && XL.limit && this.cfg.limitSell !== 'off' && LS_WHY.has(why) && this.api.sellLimit && ob0?.ask > 0 && ob0?.bid > 0 && pxNow() > 0) {\n");
    x = cut(x, ', pxNow, ...(sk ? { waitMs: sk.T * 1e3, cutPx: +sk.cut || 0 } : {}), ...(this._sleep ? { sleep: this._sleep } : {}), ...(this._now ? { now: this._now } : {}) });', ', pxNow });');
    x = cut(x, /, ls, \.\.\.\(sk \? \{ ex: [^\n]*?\} : \{\}\) \}\);/, ', ls });');
    x = cut(x, ', ...(sk ? { ex: { sty: \'mkt\' } } : {}) });', ' });');
    return x.replaceAll('obS.', 'ob0.');
  };
  const unEpX = x => {
    x = cut(x, ' · 🛡 v228.13 지훈이 지정가로 판 것(ex lim)은 그림자 증명에 안 섞음\n', '\n');
    x = cut(x, " if (p && f?.ex?.sty === 'lim' && !p.live) { LSP.delete(id); return; }", '');
    x = x.split('\n').filter(l => !/^  const waitMs = o\.waitMs > 0/.test(l)).join('\n');
    x = cut(x, 'while (now() - t0 < waitMs)', 'while (now() - t0 < XX.lsWaitMs)');
    return cut(x, 'if (cutAt > 0 && p <= cutAt)', 'if (stop > 0 && p <= stop * (1 + XX.lsStopPad / 100))');
  };
  const unEpE = x => {
    x = x.split('\n').filter(l => !/^import \{ methods as epMethods|^    \/\/ 🧑‍💼🛡 v228\.13 주문 방식 고르기 \(⚙ execPick|^    Object\.assign\(this\.broker, \{ pickBuy|^Object\.assign\(Engine\.prototype, epMethods\)/.test(l)).join('\n');
    return cut(x, /      for \(const pos of ps\) \{\n        const job = this\.fastCheck[\s\S]*?\n      \}\n(?=    \} finally \{ this\.fastBusy = false; \})/, '      for (const pos of ps) await this.fastCheck(pos, this.prices[pos.market]);\n');
  };
  // 🤝 v228.32 두 몫을 한 주문으로 판 매도 기록에 두 몫 id(lots)를 남기는 한 칸 → 빼고 비교
  const unLotB = x => cut(x, " ...(Array.isArray(pos.lots) && pos.lots.length > 1 ? { lots: pos.lots.map(String) } : {}), reason: why, coinBefore: have, krwBefore: bal(acc, 'KRW') }); // 🤝 v228.32 두 몫을 한 주문으로: 그 몫들 id (결과를 모르면 다시 볼 때도 두 몫을 같이 맞춤)", " reason: why, coinBefore: have, krwBefore: bal(acc, 'KRW') });");
  // ↩ v228.38 검사: 값이 움직인 이유에 방향 부호(+/−)만 넣은 두 줄 → 빼고 비교
  const unReB = x => cut(x, "    const d = (ref / px0 - 1) * 100, mv = Math.abs(d); // 🔧 v228.38 검사: 방향(+/−)을 이유에 넣음 (↩ 재진입은 + 만)\n    return mv > lim + 1e-9 ? `기다리는 사이 값이 ${d > 0 ? '+' : '-'}${mv.toFixed(2)}% 움직여", "    const mv = Math.abs(ref / px0 - 1) * 100;\n    return mv > lim + 1e-9 ? `기다리는 사이 값이 ${mv.toFixed(2)}% 움직여");
  for (const [f, un] of [['app/js/broker.js', x => unEpB(unLotB(unReB(x)))], ['app/js/exitx.js', unEpX], ['app/js/notify.js', x => x]]) assert.equal(un(read(f)), at(f), f);
  // 🤖 v228.4 1점 이하 코드 관망(lowcut)이 엔진에 넣은 몇 줄만 빼고 비교 (서버 모드 일은 여전히 끝의 안전망만)
  const unLc = s => s.replace("import { lcTick, lcCut } from './lowcut.js'; // 🤖 v226.32 코드 점수 1점 이하는 AI 안 부름 (기준 · 자동 낮추기)\n", '')
    .replace('...(b.lc ? { lc: 1, lcs: b.lcs } : {}), ...(b.lcA ? { lcA: 1 } : {}), ', '')
    .split('\n').filter(l => !/^\s*(\/\/ 🤖 v226\.32 회의마다:|lowCutNow\(\) \{|lowCut: this\.lowCutNow\(\),|if \(res\.lcut\?\.some)/.test(l)).join('\n');
  // 📝 v229 다인 계획 + 리스크 팀 Haiku 가 엔진에 넣은 몇 줄 (zenOff 늘 켬 · 대기 작전 결재 ctx · 고친 계획 · 교훈 비용 다인 · 말 이름) → 예전 줄로 되돌려 비교
  const V229 = [["        if (x.usd) this.llm.onCost(x.usd, { ...(x.usage || {}), side: 1 }, 'INSP_REFL'); // 📝 v229 교훈 쓰기 비용은 다인 몫 (도현 자리) · 🧾 v228.20 장부는 '📝 다인 교훈'으로 따로", "        if (x.usd) this.llm.onCost(x.usd, { ...(x.usage || {}), side: 1 }, 'ZEN');"], ["      zenOff: true, // 📝 v229 늘 도현 빼기 (다인 계획 → 리스크 팀 Haiku → 승우 · ⚙ 칸 없앰)", "      zenOff: this.cfg.zenOff !== false, // 🧑‍⚖️ v191 도현 빼기 (zenoff.js · ⚙ 끔 → 예전 그대로)"], ["      const ctx = { cfg: this.cfg, window: toHM(ph.end), minutesLeft: ph.minutesLeft, weights: teamWeights(this.cfg), agentLessons: a => J.agentLessons(a), agentRules: a => activeRules(a), talkLines: this.talkLines(), needConf: this.needConf(), btc15: this.btc15(), day: this.st.day, openCount: this.st.positions.length, zenOff: true }; // 📝 v229 zenOff: 리스크 팀 Haiku + 코드 바닥", "      const ctx = { cfg: this.cfg, window: toHM(ph.end), minutesLeft: ph.minutesLeft, weights: teamWeights(this.cfg), agentLessons: a => J.agentLessons(a), agentRules: a => activeRules(a), talkLines: this.talkLines(), needConf: this.needConf(), btc15: this.btc15(), day: this.st.day, openCount: this.st.positions.length };"], ["      if (r.plan?.stop_price > 0 && r.plan?.target_price > 0) plan = r.plan; // 🛡 v229 리스크 팀이 고친(좁힌) 계획 (서진 다시 계획 포함)\n      else if (r.views?.NEUT?.replan) plan = r.views.NEUT.replan; // 🔧 v226.16 서진: 지금 비용으로 성안이 다시 세운 계획", "      if (r.views?.NEUT?.replan) plan = r.views.NEUT.replan; // 🔧 v226.16 서진: 지금 비용으로 성안이 다시 세운 계획"], ["      : zen === 'HOLD' ? (r.zen?.dain ? '다인 계획이 관망' : '도현 판정이 관망') : ace?.decision === 'HOLD' ? '승우 최종이 관망' : '';", "      : zen === 'HOLD' ? '도현 판정이 관망' : ace?.decision === 'HOLD' ? '승우 최종이 관망' : '';"], ["    this.ui.say('BLITZ', `⏱ ${r.name}: 점수가 압도적인데 ${r.reason === 'zen' ? (r.zen?.dain ? '다인' : nameOf('ZEN')) : nameOf('ACE')}의 보류 이유가 타이밍(${riskKo(j.risk_codes)})뿐이라, 기다리지 않고 맛보기 크기로 지금 일부 삽니다.${r.wait ? ` ${Number(r.wait.entry).toLocaleString()}원${r.wait.kind === 'breakout' ? '을 넘으면' : '까지 오면'} 나머지를 더 삽니다.` : ''}`);", "    this.ui.say('BLITZ', `⏱ ${r.name}: 점수가 압도적인데 ${nameOf(r.reason === 'zen' ? 'ZEN' : 'ACE')}의 보류 이유가 타이밍(${riskKo(j.risk_codes)})뿐이라, 기다리지 않고 맛보기 크기로 지금 일부 삽니다.${r.wait ? ` ${Number(r.wait.entry).toLocaleString()}원${r.wait.kind === 'breakout' ? '을 넘으면' : '까지 오면'} 나머지를 더 삽니다.` : ''}`);"]];
  V229.push(["if (res.reason === 'zen' && res.zen && !res.zen.skipped && !res.zen.dain) this.ui.popup?.(zenNope(", "if (res.reason === 'zen' && res.zen && !res.zen.skipped) this.ui.popup?.(zenNope("]); // 🔕 v229 검토: 다인 관망은 도현 거절 팝업 안 띄움
  const un229 = s => V229.reduce((t, [n, o]) => t.replace(n, o), s);
  // 🧠 v228.5 승우 점수별 생각 깊이(fabtier)가 엔진에 넣은 aT(깊이 글자) 몇 칸도 빼고 비교
  const unFt = s => s.replace(", ...(/^[clmhx]$/.test(r.aT || '') ? { aT: r.aT } : {}) }; // 🧠 v226.34 대기 작전 결재 깊이도 거래로", ' };')
    .replace(" ...(/^[clmhx]$/.test(res.ace?.aT || '') ? { aT: res.ace.aT } : {}), // 🗳⚖ v226.12 · 🧠 v226.34 승우 생각 깊이", ' // 🗳⚖ v226.12')
    .replace(' ...(p.aT ? { aT: p.aT } : {}),', '').replace(' ...(pos.aT ? { aT: pos.aT } : {}),', '');
  // 🗜 v228.12 유진 히스토그램(sqzhist)이 엔진에 넣은 몇 줄도 빼고 비교 (서버 모드 일은 여전히 끝의 안전망만)
  const unSq = s => s.replace("import { FD, isDeskPos, isSqzhPos } from './risk.js';", "import { FD, isDeskPos } from './risk.js';")
    .replace(/\n\s*\} else if \(isSqzhPos\(pos\)\) \{[^\n]*\n\s*this\.gapRow\?\.\(pos, '그대로'\);/, '')
    .replace("${isSqzhPos(pos) && !String(label).includes('🗜') ? '🗜 ' : ''}", '')
    .split('\n').filter(l => !/^\s*if \(isSqzhPos\(pos\)/.test(l) && !/sqzhist\.js'|this\.sqzhTick\?\.\(\)|Engine\.prototype, sqzhMethods\)/.test(l))
    .map(l => l.replace(/^(\s*)else (this\.ui\.say\('WATCH')/, '$1$2')).join('\n');
  // 🎯 v228.13 유진 완화 매수(deskloose)가 엔진에 넣은 한 줄(일지에 dk.loose)도 빼고 비교
  const unDl = s => s.split('\n').filter(l => !/^\s*if \(pos\.dk\?\.(loose|trial|wide)\) trade\.dk = /.test(l) /* 🟡 v228.30 유진 시험 매수 · 📏 넓은 손절 일지 표시도 */ && !/^\s*if \(pos\.dk\?\.re \|\| pos\.dk\?\.bt\) trade\.dk = /.test(l) /* ↩📚 v228.38 재진입·봉 증명 일지 표시도 */).join('\n');
  // ⚠ v228 뉴스 경고 기록(hv·nwarn) 두 칸도 빼고 비교
  const unNw = s => s.replace(' ...(b.hv ? { hv: 1 } : {}), ...(b.nw ? { nwarn: 1 } : {}),', '');
  // 🐞 v228.16 버그 정리가 엔진에 고친 두 줄 (⭐ 빠른 길 다인 관망 간판 · ⚠ 다인 경고 반 크기 이유 글) → 예전 줄로 되돌려 비교
  const unBh = s => s.replace("(res.reason === 'zen' && res.zen && (!res.zen.skipped || res.zen.dain))) return null; // 🔧 고침 3: 다인·한도 결론은 다른 후보 관망도 안 띄움 (🐞 v228.16 ⭐ 빠른 길 다인 관망·대기도)", "(res.reason === 'zen' && res.zen && !res.zen.skipped)) return null; // 🔧 고침 3: 다인·한도 결론은 다른 후보 관망도 안 띄움")
    .replace("multWhy.push(res.insp.half === 'w' ? `⚠ 다인 경고 (막지 않음) ×${ihX}` : `🔍 다인 회색 구간 (문턱 근처 · 증명됨) ×${ihX}`); } // 🌫 v226.19 · 🐞 v228.16 ⚠ 다인 경고 반 크기는 이유 글을 따로", "multWhy.push(`🔍 다인 회색 구간 (문턱 근처 · 증명됨) ×${ihX}`); } // 🌫 v226.19");
  // ⏳🎯💰 v228.26 유진 매수 가뭄 고침이 엔진에 넣은 줄 (회의 중 대기 작전 지켜보기 · 회의 중 닿은 작전 안 접음 · 바쁘면 작전을 줄에 되돌림 · 주문 직전 현금) → 빼고 비교
  const unYj = s => s.replace(" && !(w.hit && now - w.hit.at <= BOUNCE.maxMin * 60e3)); // ⏳🎯 v228.26 회의 중 닿은 작전(w.hit)은 회의가 끝난 뒤 재확인", ');')
    .split('\n').filter(l => !/^\s*if \(.*\/\/ (⏳🎯 v228\.26 (회의·결재·매수 중에도|바쁘면 작전을|회의 중 닿음\(w\.hit\)은 한가한 확인)|💰 v228\.26 코드 길이)/.test(l)).join('\n');
  // 🤝 v228.32 같은 코인 코드 몫 · 회의 몫(lots.js)이 엔진에 넣은 줄 (가져오기 · 설치 · 회의 몫 크기·표시) · 고친 네 줄(heldOf · block 두 곳 · ⭐ 자리 수) → 예전 줄로 되돌려 비교
  const LOT_UN = [["  heldOf(market) { return this.st.positions.find(p => p.market === market && p.mode === this.cfg.mode && p.mode !== 'hand' && !isCodeLot(p)); } // 🤝 v228.32 코드 몫(CODE_LANES)은 회의가 ➕ 하지 않음 → 회의 승인은 따로 '회의 몫' (lots.js)", "  heldOf(market) { return this.st.positions.find(p => p.market === market && p.mode === this.cfg.mode && p.mode !== 'hand'); }"],
    ["    const block = this.blockOrd(ph, res.market, scoutPos || lotOf, !!scoutPos?.scout); // 🤝 v228.32 코드 몫은 '이미 보유'·보유 수에서 뺌 (같은 코인 한 자리 · 오늘 매수 횟수는 +1)", "    const block = this.blockOrd(ph, res.market, scoutPos, !!scoutPos?.scout);"],
    ["    const block = this.blockOrd(ph, p.market, scoutPos || lotOf, wasScout); // 🤝 v228.32 코드 몫은 '이미 보유'·보유 수에서 뺌", "    const block = this.blockOrd(ph, p.market, scoutPos, wasScout);"],
    ["    const st = skipPos ? { ...st0, positions: st0.positions.filter(p => p !== skipPos && !this.lotSib?.(p, skipPos)), day: { ...this.st.day, trades: this.st.day.trades - (sameTrade ? 1 : 0) } } : st0; // 🤝 v228.32 같은 코인 다른 몫도 뺌 (그 몫이 제 계획대로 ✂·🐘 더 사도 '이미 보유'로 안 막힘 · 같은 코인 한 자리)", "    const st = skipPos ? { ...st0, positions: st0.positions.filter(p => p !== skipPos), day: { ...this.st.day, trades: this.st.day.trades - (sameTrade ? 1 : 0) } } : st0;"],
    ["    const slots = new Set(this.st.positions.map(p => p.market)).size + (pending && !held ? 1 : 0) + 1; // 🤝 v228.32 코인 수 (같은 코인 두 몫은 한 자리)", "    const slots = this.st.positions.length + (pending && !held ? 1 : 0) + 1;"]];
  const unLot = s => { for (const [n, o] of LOT_UN) { assert.ok(s.includes(n), n.slice(0, 60)); s = s.replace(n, o); } return s.split('\n').filter(l => !/lots\.js'|installLots\(|lotMethods|\/\/ 🤝 v228\.32/.test(l)).join('\n'); };
  // 🚀 v228.29 거래량 늘리기(allin)가 엔진에 넣은 줄 → 그대로 되돌려 비교 (tests/app/allin-engine-undo.json: [넣은 글, 예전 글] · 하나라도 안 맞으면 실패)
  const unAl = s => JSON.parse(fs.readFileSync(new URL('./allin-engine-undo.json', import.meta.url), 'utf8')).reduce((x, [a, b]) => { assert.ok(x.includes(a), `unAl: ${a.slice(0, 60)}`); return x.replace(a, () => b); }, s);
  // 👔 v228.34 승우 거절권만 ×0.5 매수의 찔끔 바닥 한 줄도 빼고 비교
  const unAv = s => s.split('\n').filter(l => !/^\s*if \(res\.ace\?\.av && .*👔 v228\.34 승우 거절권만/.test(l)).join('\n');
  // 🔄 v228.46 검사: 토론 기여도가 DEB·ZEN 예측 줄에 넣은 🎲 표본 감사 표시(cf) 두 칸 → 빼고 비교
  const unDc = s => [' ...(r.cf ? { cf: 1 } : {}) /* 🔄 v228.46 검사: 🎲 표본 감사 (기록만 · 토론 몫 아님) */,', ' ...(r.cf ? { cf: 1 } : {}) /* 🔄 v228.46 검사 */,'].reduce((x, a) => { assert.ok(x.includes(a), `unDc: ${a}`); return x.replace(a, ''); }, s);
  const eng = unDc(unAv(unEpE(unNw(unDl(unSq(unFt(unLc(un229(unBh(unYj(unAl(unLot(read('app/js/engine.js')))))))))))))), old = at('app/js/engine.js');
  assert.ok(eng.startsWith(old.slice(0, old.indexOf("export * from './engine-rules.js';"))), '앞부분 그대로');
  assert.equal(eng.replace("export const SRV_VIEW_MSG = '☁️ 서버가 매매 중 · 버튼은 서버로 보내요'; // ☁️ v228\n", '').slice(0, old.trimEnd().length), old.trimEnd(), '본문 그대로 (끝에 안전망만)');
  for (const f of ['engine', 'broker', 'store', 'bithumb', 'exitx', 'notify', 'main', 'srvhost'].map(x => `app/js/${x}.js`)) {
    const s = read(f);
    for (const w of ['lease.js', 'sync.js', 'takeover', 'fenceIntents', 'roLease', 'drainHold', 'tgPrime', 'syncTake']) assert.equal(s.includes(w), false, `${f}: ${w}`);
  }
  assert.equal(fs.existsSync(new URL('../../app/js/lease.js', import.meta.url)), false); assert.equal(fs.existsSync(new URL('../../app/js/sync.js', import.meta.url)), false);
  const sw = read('app/sw.js'); assert.match(sw, /^const V = 'pt-v228.204';$/m);
  for (const f of fs.readdirSync(new URL('../../app/js/', import.meta.url))) if (f.endsWith('.js')) assert.ok(sw.includes(`'js/${f}'`), f);
  assert.deepEqual(B.SECRET_KEYS, ['bithumbKey', 'bithumbSecret', 'claudeKey', 'relayKey', 'tgToken', 'tgChat', 'fenceTok']);
  for (const k of ['srvOn', 'srvSeq', 'dataUse', 'sosLog']) assert.ok(B.SKIP.has(k), k);
  assert.equal(read('app/js/synccore.js').includes('pt-srv-ver: srv-5.1'), true);
});

test('서버 모드 아닌 폰에서 매수 흐름에 서버 모드 글·머리말이 끼지 않음 · 시간에 따라 돌던 일(AI·뉴스)은 엔진 안에서만', () => {
  const main = read('app/js/main.js');
  // setInterval 로 도는 일 중 AI·뉴스를 부르는 것이 없음 (엔진이 안 켜지면 안 돎)
  const ints = [...main.matchAll(/setInterval\(([^;]{0,200})/g)].map(m => m[1]);
  for (const s of ints) assert.doesNotMatch(s, /\b(ai|llm|news|social|upbit|cycle)\b/i, s);
  assert.match(read('app/js/viewer.js'), /S\.setLeaseHold\('srv'\)/);
});
