// 🆕 v228.11 서버 앱 저절로 새로 받기 (폰이 벌써 그 버전일 때만 · 3분 간격 · 20번까지 · 끄는 중이면 안 함)
//  · 🔧 wc 없는 예전 서버면 폰 SIM 코인을 비우지 않음 (차트에 비트코인만 남던 것)
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const SV = await import('../../app/js/srvview.js');
const VW = await import('../../app/js/viewer.js');
const { APP_V } = await import('../../app/js/update.js');
const fs = await import('node:fs');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const mkLs = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), m }; };
const mk = (o = {}) => {
  const ls = mkLs(), logs = [], sent = []; let t = 1_000_000, busy = false;
  const step = SV.makeAutoUpd({ appV: 'v900.8', ls, log: x => logs.push(x), now: () => t, busy: () => busy, send: async () => { sent.push(t); return o.reply ? o.reply() : { ok: true, msg: '주문·회의 중이라 나중에' }; }, ...o.opt });
  return { step, ls, logs, sent, adv: ms => { t += ms; }, setBusy: b => { busy = b; } };
};

test('autoUpdWant: newVer 가 이 폰 APP_V 와 같을 때만', () => {
  assert.equal(SV.autoUpdWant({ j: { newVer: 'v900.8' }, appV: 'v900.8' }).go, true);
  assert.equal(SV.autoUpdWant({ j: { newVer: 'pt-v900.8' }, appV: 'v900.8' }).go, true);
  assert.equal(SV.autoUpdWant({ j: { newVer: 'v900.9' }, appV: 'v900.8' }).go, false, '폰이 아직 예전 앱');
  assert.equal(SV.autoUpdWant({ j: { newVer: 'v900.7' }, appV: 'v900.8' }).go, false);
  assert.equal(SV.autoUpdWant({ j: { newVer: '' }, appV: 'v900.8' }).go, false);
  assert.equal(SV.autoUpdWant({ j: null, appV: 'v900.8' }).go, false);
  assert.equal(SV.autoUpdWant({ j: { newVer: 'v900.8' }, appV: '' }).go, false);
  assert.equal(SV.autoUpdWant({ j: { newVer: 'v900.8' }, appV: 'v900.8', busy: true }).why, 'busy');
});

test('makeAutoUpd: 한 번 보냄 · 로그 한 줄 + 결과 · 3분 안엔 다시 안 보냄 · 3분 뒤 다시', async () => {
  const a = mk();
  const j = { newVer: 'v900.8' };
  const r = await a.step(j);
  assert.ok(r.sent); assert.equal(a.sent.length, 1);
  assert.equal(a.logs[0], SV.autoUpdMsg('v900.8'));
  assert.equal(a.logs[0], '🆕 서버 앱을 새 버전(v900.8)으로 바꿔요 (회의·주문 없을 때)');
  assert.match(a.logs[1], /나중에/);
  a.adv(10e3); assert.equal((await a.step(j)).why, 'gap'); assert.equal(a.sent.length, 1);
  a.adv(SV.AUTOUPD.gapMs); await a.step(j); assert.equal(a.sent.length, 2);
  assert.equal(a.logs.length, 2, '같은 결과는 다시 안 적고 시작 줄도 한 번만');
  assert.deepEqual(JSON.parse(a.ls.getItem(SV.AUTOUPD.key)).n, 2);
  // 다른 버전이 아니면 이 폰 버전과 다른 newVer 는 안 보냄
  a.adv(SV.AUTOUPD.gapMs); await a.step({ newVer: 'v900.9' }); assert.equal(a.sent.length, 2);
  await a.step({ newVer: '' }); assert.equal(a.sent.length, 2);
});

test('makeAutoUpd: 버전마다 20번까지 (저장소에 기억 · 새로 만든 것도 이어 셈)', async () => {
  const a = mk();
  const j = { newVer: 'v900.8' };
  for (let i = 0; i < 30; i++) { await a.step(j); a.adv(SV.AUTOUPD.gapMs + 1); }
  assert.equal(a.sent.length, SV.AUTOUPD.max);
  assert.equal(SV.AUTOUPD.max, 20);
  // 같은 저장소로 새로 만들어도 (앱 다시 켬) 더 안 보냄
  const sent2 = [];
  const s2 = SV.makeAutoUpd({ appV: 'v900.8', ls: a.ls, now: () => 9e12, send: async () => { sent2.push(1); return { ok: true, msg: 'x' }; } });
  assert.equal((await s2(j)).why, 'max'); assert.equal(sent2.length, 0);
  // 새 버전이면 다시 0부터
  const s3 = SV.makeAutoUpd({ appV: 'v900.9', ls: a.ls, now: () => 9e12, send: async () => { sent2.push(1); return { ok: true, msg: '새 앱으로 (v900.9)' }; } });
  assert.ok((await s3({ newVer: 'v900.9' })).sent); assert.equal(sent2.length, 1);
  assert.equal(JSON.parse(a.ls.getItem(SV.AUTOUPD.key)).v, 'v900.9');
});

test('makeAutoUpd: 이 폰이 끄는 중(offing·0 기다림)이면 안 보냄 · busy 가 터져도 안 보냄 · 보내는 중엔 겹치지 않음', async () => {
  const a = mk(); a.setBusy(true);
  assert.equal((await a.step({ newVer: 'v900.8' })).why, 'busy'); assert.equal(a.sent.length, 0);
  assert.equal(a.ls.getItem(SV.AUTOUPD.key), null, '셈도 안 함');
  a.setBusy(false); await a.step({ newVer: 'v900.8' }); assert.equal(a.sent.length, 1);
  const ls = mkLs(); const sent = [];
  const b = SV.makeAutoUpd({ appV: 'v900.8', ls, busy: () => { throw new Error('tdz'); }, send: async () => { sent.push(1); return { ok: true, msg: '' }; } });
  assert.equal((await b({ newVer: 'v900.8' })).why, 'busy'); assert.equal(sent.length, 0);
  let rel; const c = SV.makeAutoUpd({ appV: 'v900.8', ls: mkLs(), gapMs: 0, send: () => new Promise(r => { rel = r; sent.push(2); }) });
  const p1 = c({ newVer: 'v900.8' }); assert.equal(await c({ newVer: 'v900.8' }), null); rel({ ok: true, msg: '새 앱으로' }); await p1;
  assert.equal(sent.filter(x => x === 2).length, 1);
  // 보내기가 터져도 결과 줄
  const logs = []; const d = SV.makeAutoUpd({ appV: 'v900.8', ls: mkLs(), log: x => logs.push(x), send: async () => { throw new Error('boom'); } });
  const r = await d({ newVer: 'v900.8' }); assert.equal(r.r.ok, false); assert.match(logs[1], /✗ boom/);
});

test('mountSrvView: 상태 받으면 버튼과 같은 길(/srv/cmd update · 비밀번호)로 묻지 않고 보냄 · main.js 연결', async () => {
  const calls = [];
  const el = () => ({ classList: { toggle() {} }, addEventListener() {}, set innerHTML(_) {}, prepend() {} });
  const doc = { hidden: false, querySelector: () => el(), getElementById: () => null, createElement: () => el(), addEventListener() {} };
  const fetchImpl = async (u, o = {}) => { calls.push({ u, o }); return u.endsWith('/status') ? { ok: true, json: async () => ({ ok: true, newVer: APP_V, running: true }) } : { ok: true, json: async () => ({ ok: true, msg: '새 앱으로' }) }; };
  const logs = []; let asked = 0;
  const ls = mkLs();
  const realSI = globalThis.setInterval; globalThis.setInterval = () => 0;
  try {
    const v = SV.mountSrvView({ doc, cfg: () => ({ srvMode: 'view', relayIP: '1.2.3.4', relayKey: 'key123' }), confirm: () => { asked++; return true; }, fetchImpl, appV: APP_V, log: x => logs.push(x), ls });
    for (let i = 0; i < 20 && !calls.some(c => c.u.endsWith('/cmd')); i++) await new Promise(r => setImmediate(r));
    v.poll.stop();
  } finally { globalThis.setInterval = realSI; }
  const cmd = calls.find(c => c.u.endsWith('/srv/cmd'));
  assert.ok(cmd, '보냄'); assert.equal(JSON.parse(cmd.o.body).cmd, 'update'); assert.equal(cmd.o.headers['x-relay-key'], 'key123');
  assert.equal(asked, 0, '묻지 않음');
  assert.equal(logs[0], SV.autoUpdMsg(APP_V));
  const src = read('app/js/main.js');
  assert.match(src, /mountSrvView\(\{[^\n]*appV: APP_V[^\n]*viewer\?\.offing[^\n]*viewer\?\.waiting/);
  assert.match(read('app/js/srvview.js'), /data-srv="update"/, '손 버튼은 그대로');
});

const mkViewer = () => {
  const engine = { cfg: { relayIP: '1.2.3.4', relayKey: 'k'.repeat(20), mode: 'live' }, st: { positions: [], day: {}, watch: { coins: [{ m: 'KRW-OLDSIM', name: 'old' }, { m: 'KRW-ETH', name: 'E' }], btc: 5 } }, prices: {}, timer: null, stop() {}, start() {}, reload() {} };
  const v = VW.makeViewer({ engine, ui: { result() {} }, doc: null, ls: globalThis.localStorage, dev: 'ph-8', fetchImpl: async () => ({ ok: false, status: 404, text: async () => '{}' }), setI: () => 0, setT: () => 0, LP: null, toast: () => {}, tgMute: () => {}, pushLog: () => {}, confirm: () => true });
  v.V.on = true;
  return { v, engine };
};

test('폰 syncEngine: wc 없는 예전 서버면 폰 SIM 코인 그대로 · wc [] 면 비움 · wc 있으면 바꿈', () => {
  const { v, engine } = mkViewer();
  v.frame({ t: 'snap', q: 1, d: { pos: [], run: {}, day: {} } });
  assert.deepEqual(engine.st.watch.coins.map(c => c.m), ['KRW-OLDSIM', 'KRW-ETH'], '예전 서버: 비우지 않음');
  v.frame({ t: 'st', q: 2, d: { day: {} } });
  assert.equal(engine.st.watch.coins.length, 2);
  v.frame({ t: 'st', q: 3, d: { wc: [{ m: 'KRW-S1', name: 'S1' }, { m: 'bad' }] } });
  assert.deepEqual(engine.st.watch.coins.map(c => c.m), ['KRW-S1']);
  assert.equal(engine.st.watch.btc, 5);
  v.frame({ t: 'st', q: 4, d: { wc: [] } });
  assert.deepEqual(engine.st.watch.coins, [], 'wc [] 는 비움');
  const b = mkViewer();
  b.v.frame({ t: 'snap', q: 1, d: { pos: [], run: {}, day: {}, wc: [] } });
  assert.deepEqual(b.engine.st.watch.coins, []);
});

test('README 새 판이 맨 위', () => {
  const rm = read('app/README.md');
  assert.ok(rm.indexOf('## 🔧 v228.11') > 0 && rm.indexOf('## 🔧 v228.11') < rm.indexOf('## 🔧 v228.9'));
});

// 🐞 v228.16 v228 서버 모드(보기 V.on)에서도: hi 의 newVer 가 이 폰 버전이면 '새 앱 받기' 를 대신 보냄 (예전엔 v226 보기 모드에서만 돌아서 서버가 새 앱을 못 받음)
test('v228 서버 모드 폰: 서버 newVer = 이 폰 버전이면 update 명령 · 끄는 중이면 안 보냄 · 다른 버전이면 안 보냄', async () => {
  const mkV = (appV, newVer) => {
    mem.clear();
    const engine = { cfg: { relayIP: '1.2.3.4', relayKey: 'k'.repeat(20), mode: 'live' }, st: { positions: [], day: {} }, prices: {}, timer: null, stop() {}, start() {}, reload() {} };
    const v = VW.makeViewer({ engine, ui: { result() {} }, doc: null, ls: globalThis.localStorage, dev: 'ph-8', appV, fetchImpl: async () => ({ ok: false, status: 404, text: async () => '{}' }), setI: () => 0, setT: () => 0, LP: null, toast: () => {}, tgMute: () => {}, pushLog: () => {}, confirm: () => true });
    const sent = []; v.link.cmd = async (c, a) => { sent.push([c, a]); return { ok: true, msg: '주문·회의 중이라 나중에' }; };
    v.V.on = true; v.V.newVer = newVer;
    v.link.L.conn = { at: 1 }; v.link.L.syncAt = 1; // 🔄 v228.31 이 연결의 snap 을 받은 뒤에만 판단 (bz 칸 없음 = 예전 서버 → 바로)
    return { v, sent };
  };
  const tick = () => new Promise(r => setTimeout(r, 0));
  let x = mkV(APP_V, APP_V); await x.v.watch(); await tick();
  assert.deepEqual(x.sent.map(s => s[0]), ['update']);
  await x.v.watch(); await tick(); assert.equal(x.sent.length, 1, '3분 간격');
  x = mkV(APP_V, 'v999.1'); await x.v.watch(); await tick(); assert.equal(x.sent.length, 0, '폰보다 새 버전이면 안 보냄 (폰이 먼저 새 앱)');
  x = mkV(APP_V, APP_V); x.v.V.wz = { at: 1 }; await x.v.watch(); await tick(); assert.equal(x.sent.length, 0, '0 기다림 중이면 안 보냄');
  x = mkV('', APP_V); await x.v.watch(); await tick(); assert.equal(x.sent.length, 0);
  mem.clear();
});
