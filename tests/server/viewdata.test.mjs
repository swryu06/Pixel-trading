// ☁️ v228.6 '모든 내용을 폰에도': runner 쪽 (ackAudit 터널은 cid·스트림·감사 상태를 안 건드림 · GET /srv/data · 진짜 Hub 와 폰 조립까지)
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const pm = new Map();
globalThis.localStorage = { getItem: k => (pm.has(k) ? pm.get(k) : null), setItem: (k, v) => pm.set(k, String(v)), removeItem: k => pm.delete(k), clear: () => pm.clear(), key: i => [...pm.keys()][i] ?? null, get length() { return pm.size; } };
const L = await import('../../server/lib.mjs');
const { Hub } = await import('../../server/stream.mjs');
const SYNC = await import('../../server/synccore.mjs');
const S = await import('../../app/js/store.js');
const VDm = await import('../../app/js/viewdata.js');
const H = await import('../../app/js/srvhost.js');
const { SKIP } = await import('../../app/js/backup.js');
const APPSYNC = await import('../../app/js/synccore.js');
const { joinItem } = await import('../../app/js/migrate.js');
const { makeLink } = await import('../../app/js/srvlink.js');
const { makeDataUse } = await import('../../app/js/datause.js');

const SECRET = 'bithumb-SECRET-value-0123456789abcdef';
const CFG = { relayIP: '3.38.120.15', relayKey: 'relaykey-123456' };
const RELAY = 'https://3-38-120-15.sslip.io';
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const SRCS = ['TEAM', 'TEAM', 'TEAM', 'TEAM', 'TARO', 'NOVA', 'VIBE', 'DIANA', 'TAPE', 'TARO_CODE', 'LEVI', 'ZEN', 'ACE', 'SIM'];
const WORDS = ['거래량 급증', '5분봉 돌파', '저항 근접', '하락 추세', 'RSI 과열', '눌림 반등', '매물대 위', '호가 얇음', '체결 강도', '김프 낮음', '뉴스 없음', '테마 동반'];
// 진짜와 비슷한 예측 줄 (점수판 약 550B · 직원 약 200B)
function predRow(i) {
  const src = SRCS[i % SRCS.length], team = src === 'TEAM';
  const r = { id: 'P' + i.toString(36), src, at: 1.766e12 + i * 37e3, market: 'KRW-C' + Math.floor(rnd() * 180), score: Math.round(rnd() * 1000) / 10, dir: rnd() > 0.5 ? 'up' : 'down', hz: 60, ret: Math.round((rnd() - 0.5) * 400) / 100, hit: rnd() > 0.45 };
  if (team) Object.assign(r, { ...(i % 9 === 0 ? { ai0: 1 } : {}), conf: Math.round(rnd() * 100), ev: Math.round((rnd() - 0.4) * 300) / 1000, cost: 0.08, by: { TARO: Math.round(rnd() * 100), NOVA: Math.round(rnd() * 100), VIBE: Math.round(rnd() * 100), DIANA: Math.round(rnd() * 100), TAPE: Math.round(rnd() * 100) }, why: Array.from({ length: 5 }, () => WORDS[Math.floor(rnd() * WORDS.length)]).join(' · ') + ` ${Math.round(rnd() * 1e6)}`, feat: { vw: +(rnd() * 3).toFixed(2), r30: +(rnd() * 5).toFixed(2), atr: +(rnd()).toFixed(3), bo: +(rnd()).toFixed(2), sp: +(rnd() * 0.2).toFixed(3), rsi: Math.round(rnd() * 100) } });
  else r.why = WORDS[Math.floor(rnd() * WORDS.length)] + ' ' + Math.round(rnd() * 1e4);
  return r;
}
function srvStore() {
  const m = new Map(), ver = {};
  const put = (k, v) => { m.set('pt.' + k, typeof v === 'string' ? v : JSON.stringify(v)); ver[k] = (ver[k] || 0) + 1; };
  const ls = { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), key: i => [...m.keys()][i] ?? null, get length() { return m.size; } };
  const writes = [];
  const SS = { IDB_KEYS: S.IDB_KEYS, LS_CAP: S.LS_CAP, capBySource: S.capBySource, rawOf: k => m.get('pt.' + k) ?? null, keyVer: k => ver[k] || 0, storeIssue: { switchHold: 0 },
    save: k => writes.push(k), importRaw: k => writes.push(k), remove: k => writes.push(k), saveState: () => writes.push('state'), setStateHook() {}, settings: () => JSON.parse(m.get('pt.settings') || '{}'), bootSavedAt: 0 };
  put('preds', Array.from({ length: 20000 }, (_, i) => predRow(i)));
  put('meetings', Array.from({ length: 100 }, (_, i) => ({ id: 'M-' + i, at: 1.766e12 + i * 9e5, rows: Array.from({ length: 6 }, (_, j) => ({ m: 'KRW-C' + j, s: Math.round(rnd() * 100), t: WORDS[j] + ' 회의 내용 ' + i })) })));
  put('levels', { TARO: { lv: 3, title: '대리', hit: 61, n: 80 }, NOVA: { lv: 2, title: '주임', hit: 55, n: 60 } });
  put('aicost', { day: '2026-12-25', by: { TARO: 1200, NOVA: 300, ZEN: 4000 } });
  put('cnModel', { w: Array.from({ length: 30 }, () => +rnd().toFixed(4)), n: 333 });
  put('cnbDaily', Array.from({ length: 60 }, (_, i) => ({ d: '2026-10-' + i, n: i, w: i % 5 })));
  put('lessons', Array.from({ length: 400 }, (_, i) => ({ t: 1.766e12 + i, text: '교훈 ' + i + ' ' + WORDS[i % WORDS.length] + ' 일 때는 조심' })));
  put('outcomes', Array.from({ length: 3000 }, (_, i) => ({ at: 1.766e12 + i * 6e4, r: ['buy', 'insp', 'gate', 'none'][i % 4], m: 'KRW-C' + (i % 30) })));
  put('settings', { mode: 'live', bithumbSecret: SECRET, minConfidence: 65 });
  put('state', { positions: [{ market: 'KRW-BTC', qty: 1 }], orderIntents: [] });
  put('journal', [{ at: 1, market: 'KRW-BTC', pnl: 100 }]);
  put('console', [{ who: 'SYS', text: '대화', t: 1 }]);
  put('planted', { note: `여기에 ${SECRET} 가 섞임` });
  put('srvSeq', { q: 9 });
  return { S: SS, ls, put, writes };
}
function pageOf(st) {
  const engine = { cfg: { bithumbSecret: SECRET, relayKey: CFG.relayKey, tgChat: '123456789', mode: 'live' }, st: { positions: [], orderIntents: [], day: {} }, prices: {}, timer: null, busy: false, tick: async () => {}, start() {}, stop() {}, reload() {} };
  const emitted = [];
  const host = H.makeSrvHost({ engine, S: st.S, ls: st.ls, emit: e => emitted.push(e), setI: () => 0, render: () => {} });
  const rt = x => JSON.parse(JSON.stringify(x ?? null));
  const bridge = {
    calls: [],
    async cmd(n, a) { this.calls.push(['cmd', n]); return rt(await host.api.cmd(n, a)); },
    async call(n, a) { this.calls.push(['call', n]); if (typeof host.api[n] !== 'function') throw new Error('앱에 ' + n + ' 없음'); return rt(await host.api[n](a)); },
    status: async () => rt(host.api.status()), read: async k => st.S.rawOf(k),
  };
  return { engine, host, bridge, emitted };
}

test('허용 목록: runner VIEW 목록 = 앱 SKIP · DENY_KEYS · VD_DENY', () => {
  assert.deepEqual([...L.VIEW_SKIP].sort(), [...SKIP].sort());
  assert.deepEqual([...L.VD_DENY].sort(), [...VDm.VD_DENY].sort());
  assert.deepEqual(SYNC.DENY_KEYS, APPSYNC.DENY_KEYS);
  for (const k of ['state', 'settings', 'console', 'journal', 'srvSeq', 'dataUse', 'srvOn', 'devId', '../x', 'a.b', 'chartSel']) assert.equal(L.viewKeyOk(k), false, k);
  for (const k of ['preds', 'levels', 'aicost', 'cnModel', 'lessons']) { assert.equal(L.viewKeyOk(k), true, k); assert.equal(VDm.viewOk(k), true, k); }
});

test('POST /cmd ackAudit KRW-ZZVD… (cid 없음): run 그대로 · cid 파일 안 씀 · ack 프레임 없음 · 감사 상태 그대로 · 서버 모드 꺼져도 답함', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'vd-')), file = join(dir, 'cids.json');
  const st = srvStore(), P = pageOf(st);
  const cids = new L.CidCache(file);
  const pushed = []; const hub = { push: (t, d) => pushed.push(t), size: 0 };
  const audits = new L.AuditCtl(); audits.feed([{ m: 'KRW-BTC', srv: 1, bit: 2 }]); audits.feed([{ m: 'KRW-BTC', srv: 1, bit: 2 }]);
  const before = JSON.parse(JSON.stringify({ hold: [...audits.hold], prev: [...audits.prev], sent: [...audits.sent.keys()], ok: audits.last.ok, n: audits.last.n, diffs: audits.last.diffs }));
  const M = { shouldTrade: () => false, m: { phase: 'idle' }, summary: () => ({}) };
  const ctx = { bridge: P.bridge, hub, cids, mode: M, values: [SECRET], ackAudit: m => audits.ack(m) };
  const r = await L.handle({ method: 'POST', path: '/cmd', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cmd: 'ackAudit', arg: { m: VDm.mMan('') }, dev: 'ph-1' }) }, ctx);
  assert.equal(r.code, 200); assert.equal(r.json.ok, true); assert.equal(r.json.run.vd, 1); assert.ok(r.json.run.ks.includes('preds'));
  assert.ok(!r.json.run.ks.includes('settings') && !r.json.run.ks.includes('state'));
  assert.equal(existsSync(file), false, 'cid 파일 안 씀'); assert.deepEqual(pushed, [], 'ack 프레임 없음');
  const after = { hold: [...audits.hold], prev: [...audits.prev], sent: [...audits.sent.keys()], ok: audits.last.ok, n: audits.last.n, diffs: audits.last.diffs };
  assert.deepEqual(after, before, '대조 상태 그대로 (KRW-BTC 는 여전히 다름)');
  assert.ok(!JSON.stringify(r.json).includes(SECRET));
  assert.deepEqual(st.writes, [], '서버 앱 기록 안 씀');
  rmSync(dir, { recursive: true, force: true });
});

test('GET /srv/data: 목록 · 조각 · 허용 목록 · 키 섞임 → mismatch · 캐시 5분 · 다음 조각 못 찾으면 need · 예전 페이지 404 old', async () => {
  let t = 1e9; const now = () => t;
  const st = srvStore(), P = pageOf(st), C = new L.VdCache({ now });
  const ctx = { bridge: P.bridge, values: [SECRET], vdCache: C, pageUp: () => true };
  const get = p => L.handle({ method: 'GET', path: p, headers: {} }, ctx);
  const m = (await get('/data?m=1')).json;
  assert.equal(m.ok, true); assert.ok(m.ks.includes('levels') && !m.ks.includes('settings'));
  assert.equal((await get('/data?m=1&t=' + m.mt)).json.same, 1);
  for (const k of ['state', 'settings', 'console', 'journal', 'srvSeq', '..%2Fx']) assert.equal((await get(`/data?k=${k}&h=AAAAAA&i=0`)).code, 400, k);
  assert.equal((await get('/data?k=levels&h=AAAAAA&i=-1')).code, 400);
  assert.equal((await get('/data?k=levels&h=AAAAAA&i=2000')).code, 400);
  const p0 = (await get(`/data?k=preds&h=${m.tg[m.ks.indexOf('preds')]}&i=0`)).json;
  assert.equal(p0.ok, true); assert.equal(p0.enc, 'gz');
  const parts = [p0]; for (let i = 1; i < p0.n; i++) parts.push((await get(`/data?k=preds&h=${p0.tag}&i=${i}`)).json);
  const raw = await joinItem(parts.map(p => ({ ...p, k: 'preds' })));
  assert.ok(raw && JSON.parse(raw).length <= S.LS_CAP.preds.max);
  const calls = P.bridge.calls.length;
  assert.equal((await get(`/data?k=preds&h=${p0.tag}&i=0`)).json.b, p0.b); assert.equal(P.bridge.calls.length, calls, '캐시');
  t += 6 * 60e3;
  assert.equal((await get(`/data?k=preds&h=${p0.tag}&i=1`)).json.why, 'need', '5분 지나면 처음부터');
  assert.equal((await get('/data?k=planted&h=AAAAAA&i=0')).json.why, 'secret', '페이지가 먼저 거절');
  // 페이지가 놓쳐도 runner 가 한 번 더
  const sneaky = { ...ctx, bridge: { call: async n => (n === 'vdRaw' ? { tag: 'ABCDEF', raw: `{"x":"${SECRET}"}` } : null) } };
  const lk = await L.handle({ method: 'GET', path: '/data?k=levels&h=AAAAAA&i=0', headers: {} }, sneaky);
  assert.equal(lk.json.why, 'mismatch'); assert.ok(!JSON.stringify(lk.json).includes(SECRET));
  // 예전 페이지 (vdMan 없음) → 404 old · 페이지 없음 → busy
  const old = { ...ctx, bridge: { call: async n => { throw new Error('앱에 ' + n + ' 없음'); } } };
  const o = await L.handle({ method: 'GET', path: '/data?m=1', headers: {} }, old);
  assert.equal(o.code, 404); assert.equal(o.json.why, 'old');
  assert.equal((await L.handle({ method: 'GET', path: '/data?m=1', headers: {} }, { ...ctx, pageUp: () => false })).json.why, 'busy');
  assert.deepEqual(st.writes, []);
});

test('진짜 Hub · handle · 페이지(srvhost) · 폰(srvlink+viewdata): 프레임 0 · SnapKeep 그대로 · 사본 안 씀 · 받은 값 = 서버 화면용 · 키 없음 · 크기', async () => {
  for (const route of [false, true]) {
    const st = srvStore(), P = pageOf(st);
    const snapKeep = new L.SnapKeep(); let onSt = 0, durable = 0;
    const hub = new Hub({ onSt: d => { onSt++; snapKeep.st(d); if (L.stNeedsDurable(d)) durable++; }, snap: async () => ({}) });
    const dir = mkdtempSync(join(tmpdir(), 'vd-')), cids = new L.CidCache(join(dir, 'cids.json'));
    const audits = new L.AuditCtl();
    const ctx = { bridge: P.bridge, hub, cids, values: [SECRET], ackAudit: m => audits.ack(m), pageUp: () => true, vdCache: new L.VdCache(), mode: { shouldTrade: () => true, m: { phase: 'idle' }, summary: () => ({}) } };
    // 폰 fetch → Caddy (/srv/* 앞을 떼고) → runner handle
    const fetchImpl = async (url, init = {}) => {
      const u = new URL(String(url)); assert.ok(u.href.startsWith(RELAY + '/srv/'));
      if (!route && u.pathname === '/srv/data') return new Response(JSON.stringify({ ok: false, why: 'old', msg: 'not found' }), { status: 404 });
      const r = await L.handle({ method: init.method || 'GET', path: u.pathname.slice(4) + u.search, headers: { 'content-type': 'application/json' }, body: init.body || '' }, ctx);
      return new Response(JSON.stringify(r.json), { status: r.code });
    };
    const du = makeDataUse({ ls: { getItem: () => null, setItem() {} }, setI: () => 0 });
    const link = makeLink({ cfg: () => CFG, fetchImpl, du, setI: () => 0, ls: { getItem: () => null, setItem() {} }, hidden: () => false });
    const got = new Map();
    const PS = { setViewData: (k, raw) => got.set(k, raw), onViewRead() {} };
    const vd = VDm.makeViewData({ link, S: PS, du, setI: () => 0, hidden: () => false, wait: ms => new Promise(r => setTimeout(r, Math.min(ms, 30))) });
    vd.start();
    const want = ['preds', 'meetings', 'levels', 'aicost', 'cnModel', 'cnbDaily', 'lessons', 'outcomes', 'planted', 'settings', 'state', 'journal', 'console', 'srvSeq'];
    for (const k of want) vd.want(k);
    const seq0 = hub.seq;
    const r = await vd.pull('enter');
    assert.equal(r.ok, true, JSON.stringify(r));
    assert.equal(vd.D.route, route ? 'data' : 'tunnel');
    assert.equal(hub.seq, seq0, '스트림 프레임 0'); assert.equal(hub.ring.length, 0);
    assert.deepEqual(snapKeep.live, {}); assert.equal(onSt, 0); assert.equal(durable, 0);
    assert.equal(existsSync(join(dir, 'cids.json')), false);
    assert.deepEqual(P.emitted, []);
    assert.deepEqual([...got.keys()].sort(), ['aicost', 'cnModel', 'cnbDaily', 'lessons', 'levels', 'meetings', 'outcomes', 'preds']);
    for (const k of got.keys()) {
      const v = P.host.api.vdRaw({ k });
      assert.equal(got.get(k), v.raw, k + ' = 서버 화면용 글');
    }
    for (const raw of got.values()) assert.ok(!raw.includes(SECRET));
    assert.ok(!P.bridge.calls.some(([w, n]) => w === 'cmd' && n !== 'ackAudit'), '다른 명령 없음');
    assert.deepEqual(st.writes, [], '서버 앱 기록 안 씀');
    // 크기 (키마다 원본 · gzip · base64)
    const rows = [];
    for (const k of got.keys()) { const raw0 = st.S.rawOf(k), v = got.get(k), z = (await import('node:zlib')).gzipSync(Buffer.from(v)).length; rows.push(`${k}: 원본 ${(raw0.length / 1024).toFixed(0)}KB → 화면용 ${(v.length / 1024).toFixed(0)}KB · gzip ${(z / 1024).toFixed(0)}KB · b64 ${(Math.ceil(z / 3) * 4 / 1024).toFixed(0)}KB`); if (k === 'preds') assert.ok(Math.ceil(z / 3) * 4 <= 350 * 1024, 'preds b64 ≤ 350KB'); }
    const tot = du.get().today.d;
    console.log(`[${route ? '/srv/data' : '터널'}] 첫 받기 ${(tot / 1024).toFixed(0)}KB\n  ` + rows.join('\n  '));
    assert.ok(tot <= 1.5 * 1024 * 1024, '첫 받기 1.5MB 이하');
    // 두 번째: 바뀐 것 없음 → 짧은 목록 답 하나
    const d0 = du.get().today.d; got.clear();
    await vd.pull('poll'); assert.equal(got.size, 0); assert.ok(du.get().today.d - d0 < 2000);
    vd.stop(); rmSync(dir, { recursive: true, force: true });
  }
});
