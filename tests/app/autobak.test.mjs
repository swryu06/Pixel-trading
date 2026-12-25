// 💾 v228.17 자동 백업: 키 없음(값까지) · 보관 7+3 · 하루 한 번 · 주문 중 안 함 · 새 버전 전/되돌리기 전 · gzip · 되돌리기 · 크기 · 서버 조각 받기 · 깨진 조각 · 폰 보관 · 🔔 알림
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lsData = new Map();
globalThis.localStorage = {
  get length() { return lsData.size; }, key: i => [...lsData.keys()][i] ?? null,
  getItem: k => (lsData.has(k) ? lsData.get(k) : null), setItem: (k, v) => { lsData.set(k, String(v)); }, removeItem: k => { lsData.delete(k); },
};
const A = await import('../../app/js/autobak.js');
const B = await import('../../app/js/backup.js');
const O = await import('../../app/js/owner.js');
const ST = await import('../../app/js/store.js');
const U = await import('../../app/js/settingsui.js');
const UP = await import('../../app/js/update.js');
const { openKV } = await import('../../app/js/idb.js');
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const mkLS = (o = {}) => { const m = new Map(Object.entries(o)); return { get length() { return m.size; }, key: i => [...m.keys()][i] ?? null, getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); }, m }; };
const KEYS = { bithumbKey: 'BITHUMB-ACCESS-AAAA1111', bithumbSecret: 'BITHUMB-SECRET-BBBB2222', claudeKey: 'sk-ant-api03-CCCC3333', relayKey: 'relay-pass-DDDD4444', tgToken: '123456:TG-TOKEN-EEEE5555', tgChat: '987654321', fenceTok: 'fence-token-FFFF6666' };
const ALL_VALS = Object.values(KEYS);
const journal = n => JSON.stringify(Array.from({ length: n }, (_, i) => ({ id: 't' + i, market: 'KRW-BTC', pnl: i, at: 1_700_000_000_000 + i })));
function dataLS({ extra = {}, keys = KEYS } = {}) {
  return mkLS({
    'pt.settings': JSON.stringify({ maxOpen: 2, mode: 'dry', ...keys }),
    'pt.journal': journal(5), 'pt.lessons': '[{"t":"손절은 빨리"}]', 'pt.state': '{"positions":[{"market":"KRW-BTC"}]}',
    ...Object.fromEntries(Object.entries(extra).map(([k, v]) => ['pt.' + k, v])),
  });
}
// 가짜 큰 저장소 (kv 하나 · 한 거래 전부)
function memKV() { const m = new Map(); return { m, get: async k => (m.has(k) ? m.get(k) : null), getMany: async ks => Object.fromEntries(ks.filter(k => m.has(k)).map(k => [k, m.get(k)])), putMany: async (o, del = []) => { for (const [k, v] of Object.entries(o)) m.set(k, v); for (const k of del) m.delete(k); return true; } }; }
function rig({ ls = dataLS(), cfg = { ...KEYS, autoBak: true }, t0 = Date.parse('2026-12-24T15:00:00Z'), srv = null, kv = memKV(), ver = 'v228.17' } = {}) {
  const c = { t: t0, busy: '', phase: 'trade', logs: [], ver };
  const ab = A.makeAutoBak({ S: { backupLS: () => ls }, cfg: () => cfg, busy: () => c.busy, phase: () => c.phase, ver: () => c.ver, srv: () => srv, open: async () => kv, now: () => c.t, log: t => c.logs.push(t), wait: async () => {} });
  return { ab, c, kv, ls, cfg };
}
const allBytes = kv => [...kv.m.entries()].filter(([k]) => k.startsWith('c:')).map(([, v]) => v);

test('💾 키는 절대 안 들어감: 설정 키 칸 · 다른 기록 속에 숨은 키 값도 그 기록째 빼고 · 저장된 사본 어디에도 없음', async () => {
  const ls = dataLS({ extra: { notes: JSON.stringify({ memo: `키 ${KEYS.claudeKey} 메모` }), chat: `["토큰 ${KEYS.tgToken}"]` } });
  const r = A.buildCopy({ ls, cfg: KEYS });
  assert.ok(!r.skip);
  assert.deepEqual(r.dropped.sort(), ['chat', 'notes']);
  for (const v of ALL_VALS) assert.ok(!r.raw.includes(v), v);
  for (const k of B.SECRET_KEYS) assert.ok(!(k in JSON.parse(r.obj.data.settings)), k);
  assert.ok(!('state' in r.obj.data), '지금 상태(보유)는 안 넣음');
  // 실행기로 저장 → 풀어서 다시 확인
  const g = rig({ ls });
  const m = await g.ab.take('day');
  assert.ok(m && m.id);
  const raw = await g.ab.getRaw(m.id);
  for (const v of ALL_VALS) assert.ok(!raw.includes(v));
  assert.ok(g.c.logs.some(t => /키 값이 섞여/.test(t)));
  // 마지막 검사: 기록 이름 자체에 키 값 → 그 기록 빠짐 · 어디에도 없음
  const ls2 = dataLS(); ls2.setItem('pt.' + 'x', 'ok');
  const r2 = A.buildCopy({ ls: ls2, cfg: { ...KEYS, claudeKey: 'ok-but-short' } });
  assert.ok(!r2.raw.includes('BITHUMB-SECRET-BBBB2222'));
});

test('💾 보관: 매일 7 · 새 버전 전/되돌리기 전 3 · 서버에서 받은 7 (오래된 사본부터 · 기록 DB 는 안 건드림)', async () => {
  const g = rig();
  for (let i = 0; i < 10; i++) { g.c.t += 25 * 3600e3; await g.ab.take('day'); }
  for (let i = 0; i < 5; i++) { g.c.t += 60e3; await g.ab.take(i % 2 ? 'upd' : 'rst', { force: true }); }
  const s = g.ab.status();
  assert.equal(s.list.filter(m => m.kind === 'day').length, 7);
  assert.equal(s.list.filter(m => m.kind !== 'day').length, 3);
  assert.equal(allBytes(g.kv).length, 10, '지운 사본 글도 같이 지움');
  const p = A.prune(Array.from({ length: 9 }, (_, i) => ({ id: 'S' + i, kind: 'srv', at: i })));
  assert.equal(p.keep.length, 7); assert.deepEqual(p.drop.map(m => m.at), [1, 0]);
  const c = A.capStore([{ id: 'a', at: 1, z: 60 }, { id: 'b', at: 2, z: 60 }, { id: 'c', at: 3, z: 60 }], { cap: 100, keepId: 'c' });
  assert.deepEqual(c.drop.map(m => m.id), ['a', 'b']);
});

test('💾 언제: 하루 한 번 (근무 끝 또는 24시간) · 주문·회의 중엔 안 함 · 꺼 두면 안 함 · 새 버전 처음 켜짐에 한 번', async () => {
  const day = Date.parse('2026-12-24T03:00:00Z');
  assert.equal(A.dayDue([], { now: day }), true);
  const L = [{ kind: 'day', at: day, day: A.kstDay(day) }];
  assert.equal(A.dayDue(L, { now: day + 3600e3, phase: 'off' }), false, '같은 날 두 번 안 함');
  assert.equal(A.dayDue(L, { now: day + 20 * 3600e3, phase: 'trade' }), false, '다음 날이지만 근무 중 · 24시간 안 됨');
  assert.equal(A.dayDue(L, { now: day + 20 * 3600e3, phase: 'off' }), true, '다음 날 근무 끝');
  assert.equal(A.dayDue(L, { now: day + 24 * 3600e3, phase: 'trade' }), true, '24시간마다');
  assert.equal(A.dayDue([], { now: day, idle: false }), false);
  const g = rig();
  g.c.busy = '주문'; assert.deepEqual(await g.ab.tick(), { skip: 'none' }); assert.equal(g.ab.status().list.length, 0, '주문 중엔 안 만듦');
  g.c.busy = ''; const r = await g.ab.tick(); assert.ok(r.took);
  assert.deepEqual(await g.ab.tick(), { skip: 'none' }, '오늘은 이미 함');
  g.cfg.autoBak = false; g.c.t += 30 * 3600e3; assert.deepEqual(await g.ab.tick(), { skip: 'off' }); g.cfg.autoBak = true;
  // 새 버전 전 (적용 직전) · 10분 안 두 번 안 함 · 주문 중엔 안 함
  g.c.busy = '주문'; assert.equal(await g.ab.before('upd'), null); g.c.busy = '';
  assert.ok(await g.ab.before('upd')); assert.equal(await g.ab.before('upd'), null);
  // 되돌리기 전: 대표님이 누름 → 꺼 둬도 만듦
  g.cfg.autoBak = false; assert.ok(await g.ab.before('rst')); g.cfg.autoBak = true;
  // 서버처럼 프로그램이 다시 열어 새 버전이 됨 → 첫 점검에서 '새 버전' 사본
  g.c.t += 3600e3; g.c.ver = 'v228.18'; const n0 = g.ab.status().list.filter(m => m.kind === 'upd').length;
  await g.ab.tick(); assert.equal(g.ab.status().list.filter(m => m.kind === 'upd').length, n0 + 1);
  await g.ab.tick(); assert.equal(g.ab.status().list.filter(m => m.kind === 'upd').length, n0 + 1, '한 번만');
  // 폰: 적용 직전 사본 → 새 버전으로 다시 켜짐 → 또 안 만듦 (10분 뒤에도)
  g.c.t += 3600e3; assert.ok(await g.ab.before('upd')); const ids0 = g.ab.status().list.map(m => m.id).join();
  g.c.ver = 'v228.20'; g.c.t += 60e3; await g.ab.tick(); g.c.t += 20 * 60e3; await g.ab.tick();
  assert.equal(g.ab.status().list.map(m => m.id).join(), ids0, '새 사본 없음');
  assert.equal(g.ab.idx.ver, 'v228.20');
  // 주문 중이면 새 버전 사본도 미룸
  const g2 = rig(); await g2.ab.tick(); g2.c.ver = 'v228.19'; g2.c.busy = '주문'; g2.c.t += 3600e3; await g2.ab.tick();
  assert.equal(g2.ab.status().list.filter(m => m.kind === 'upd').length, 0);
});

test('💾 gzip 으로 보관 · 풀면 그대로 (지문 확인) · 되돌리기 하면 기록이 돌아옴 (키·모드는 이 폰 값)', async () => {
  const big = journal(400);
  const g = rig({ ls: dataLS({ extra: { journal: big } }) });
  const m = await g.ab.take('day');
  assert.equal(m.enc, 'gz'); assert.ok(m.z < m.raw, '줄어듦');
  const raw = await g.ab.getRaw(m.id);
  assert.equal(JSON.parse(raw).data.journal, big);
  // 깨진 사본은 안 씀
  const v = g.kv.m.get('c:' + m.id); const bad = new Uint8Array(v.b); bad[bad.length - 9] ^= 0xff; g.kv.m.set('c:' + m.id, { ...v, b: bad });
  let raw2 = null; try { raw2 = await g.ab.getRaw(m.id); } catch { raw2 = null; } assert.equal(raw2, null);
  g.kv.m.set('c:' + m.id, v);
  // 되돌리기: 새 폰 (키·모드 다름)
  const obj = await g.ab.getObj(m.id);
  const dst = mkLS({ 'pt.settings': JSON.stringify({ claudeKey: 'mine-key-123456', mode: 'live' }), 'pt.journal': '[]' });
  const r = B.restoreBackup(obj, dst);
  assert.ok(r.ok);
  assert.equal(dst.getItem('pt.journal'), big);
  const s = JSON.parse(dst.getItem('pt.settings'));
  assert.equal(s.claudeKey, 'mine-key-123456'); assert.equal(s.mode, 'live'); assert.equal(s.bithumbKey, undefined);
  // CompressionStream 이 없는 기기: 그대로 (raw)
  const g3 = A.makeAutoBak({ S: { backupLS: () => dataLS() }, cfg: () => KEYS, open: async () => memKV(), gz: raw => import('../../app/js/migrate.js').then(M => M.encode(raw, { gz: false })) });
  const m3 = await g3.take('day'); assert.equal(m3.enc, 'raw'); assert.ok(JSON.parse(await g3.getRaw(m3.id)).data.journal);
});

test('💾 크기 한도: 다시 쌓이는 큰 기록부터 빼고 · 거래 일지는 절대 안 뺌 · 그래도 크면 안 만듦', () => {
  const ls = dataLS({ extra: { scene2: JSON.stringify('x'.repeat(5000)), iftrail: JSON.stringify('y'.repeat(3000)) } });
  const r = A.buildCopy({ ls, cfg: KEYS, rawCap: 4500 });
  assert.ok(!r.skip); assert.deepEqual(r.trimmed, ['scene2']); assert.ok(r.obj.data.journal); assert.ok(r.obj.data.iftrail); assert.deepEqual(r.obj.trim, ['scene2']);
  const r2 = A.buildCopy({ ls: dataLS({ extra: { journal: journal(300) } }), cfg: KEYS, rawCap: 2000 });
  assert.equal(r2.skip, 'big'); assert.equal(r2.obj, null);
  assert.ok(!A.AB_DROP.includes('journal') && !A.AB_DROP.includes('settings') && !A.AB_DROP.includes('lessons'));
});

// 서버 페이지(srvhost cmd 'ackAudit' + 'KRW-ZZBK…') ↔ 폰 (link.vdPost) · 전달 서버는 run 만 그대로 넘김 (server/lib.mjs)
const { randomBytes } = await import('node:crypto');
const rnd = n => randomBytes(Math.ceil(n * 3 / 4)).toString('base64').slice(0, n);
function linkTo(host, { mangle = null, calls = [] } = {}) {
  return { vdPost: async m => { calls.push(m); assert.ok(/^KRW-[A-Z0-9]{1,20}$/.test(m), '서버 프로그램의 코인 이름 모양'); const r = await host.ab.tunnel(m); const run = mangle ? mangle(m, r.run) : r.run; return { status: 200, j: { ok: r.ok !== false, msg: r.msg, run } }; } };
}
test('☁️ 서버 모드 폰: 서버의 가장 새 사본을 조각으로 받아 이 폰에 보관 · 하루 한 번 · 7개 · 폰에서도 키 검사', async () => {
  const host = rig({ ls: dataLS({ extra: { scene2: JSON.stringify(rnd(90000)) } }) });
  const hm = await host.ab.take('day'); assert.ok(hm);
  assert.ok(Math.ceil(hm.z / A.AB.part) >= 2, '여러 조각');
  const calls = [];
  const phone = rig({ ls: mkLS(), srv: { link: linkTo(host, { calls }) }, cfg: { ...KEYS, autoBak: true } });
  const r = await phone.ab.tick();
  assert.ok(r.ok && r.got, JSON.stringify(r));
  assert.equal(calls[0], A.mList()); assert.ok(calls.slice(1).every(m => A.parseBk(m).op === 'P'));
  const s = phone.ab.status();
  assert.equal(s.list.length, 1); assert.equal(s.list[0].kind, 'srv'); assert.equal(s.list[0].src, hm.id); assert.equal(s.srv.length, 1);
  assert.equal(await phone.ab.getRaw(s.list[0].id), await host.ab.getRaw(hm.id));
  for (const v of ALL_VALS) assert.ok(!(await phone.ab.getRaw(s.list[0].id)).includes(v));
  assert.deepEqual(await phone.ab.tick(), { skip: 'done' }, '오늘은 받음');
  assert.equal(s.day, A.kstDay(hm.at));
  assert.match(A.abLine(phone.ab.status(), { now: phone.c.t, srvMode: true }), /^💾 자동 백업: 마지막 오늘 \d\d:\d\d · 서버 1개 · 이 폰 1개$/);
  // 다음 날 같은 사본이면 다시 안 받음
  phone.c.t += 25 * 3600e3; const n = calls.length; const r2 = await phone.ab.tick(); assert.ok(r2.have); assert.equal(calls.length, n + 1);
  // 7개까지
  for (let i = 0; i < 9; i++) { host.c.t += 25 * 3600e3; await host.ab.take('day'); phone.c.t = host.c.t + 60e3; await phone.ab.tick(); }
  assert.equal(phone.ab.status().list.filter(m => m.kind === 'srv').length, 7);
  // 주문 중인 서버: 조각은 기다렸다 줌
  host.c.t += 25 * 3600e3; await host.ab.take('day'); host.c.busy = '주문';
  const w = await host.ab.tunnel(A.mBkPart(host.ab.status().list[0].id, 0)); assert.equal(w.run.wait, 3000); host.c.busy = '';
});

test('☁️ 깨진 조각 · 순서가 다른 조각 · 키 값 섞인 사본은 폰에 안 넣음 · 예전 서버 앱은 6시간 쉼', async () => {
  const host = rig({ ls: dataLS({ extra: { scene2: JSON.stringify(rnd(90000)) } }) });
  await host.ab.take('day');
  const flip = (m, run) => { if (run.op === 'P' && run.i === 1) { const b = run.b.split(''); b[10] = b[10] === 'A' ? 'B' : 'A'; return { ...run, b: b.join('') }; } return run; };
  const p1 = rig({ ls: mkLS(), srv: { link: linkTo(host, { mangle: flip }) } });
  const r1 = await p1.ab.tick(); assert.equal(r1.err, 'bad'); assert.equal(p1.ab.status().list.length, 0);
  const swap = (m, run) => (run.op === 'P' && run.i === 1 ? { ...run, n: run.n + 1 } : run);
  const p2 = rig({ ls: mkLS(), srv: { link: linkTo(host, { mangle: swap }) } });
  assert.equal((await p2.ab.tick()).err, 'bad'); assert.equal(p2.ab.status().list.length, 0);
  assert.deepEqual(await p2.ab.tick(), { skip: 'gap' }, '30분 쉬고 다시');
  // 서버 사본에 이 폰의 키 값 (서버 키와 다른 값) → 폰이 거절
  const h2 = rig({ ls: dataLS({ extra: { notes: '"폰 키 PHONE-ONLY-KEY-777"' } }) }); await h2.ab.take('day');
  const p3 = rig({ ls: mkLS(), srv: { link: linkTo(h2) }, cfg: { bithumbKey: 'PHONE-ONLY-KEY-777' } });
  assert.equal((await p3.ab.tick()).err, 'secret'); assert.equal(p3.ab.status().list.length, 0);
  assert.equal(A.checkIn(JSON.stringify({ app: B.BACKUP_APP, data: { settings: JSON.stringify({ claudeKey: 'x' }) } })).why, 'secret');
  // 예전 서버 앱 (run 없이 '확인했어요')
  const old = { vdPost: async () => ({ status: 200, j: { ok: true, msg: '확인했어요' } }) };
  const p4 = rig({ ls: mkLS(), srv: { link: old } });
  assert.equal((await p4.ab.tick()).err, 'old'); p4.c.t += 3600e3; assert.deepEqual(await p4.ab.tick(), { skip: 'old' });
  // 서버: 사본이 깨졌으면 조각을 안 줌
  const id = host.ab.status().list[0].id; const v = host.kv.m.get('c:' + id); const bad = new Uint8Array(v.b); bad[20] ^= 0xff; host.kv.m.set('c:' + id, { ...v, b: bad }); host.c.t += 200e3;
  assert.equal((await host.ab.tunnel(A.mBkPart(id, 0))).run.err, 'secret');
  // 터널 이름 모양
  assert.equal(A.parseBk('KRW-ZZBKL000000').op, 'L'); assert.equal(A.parseBk(A.mBkPart('AB12CD', 37)).i, 37); assert.equal(A.parseBk('KRW-ZZVDM000000'), null); assert.equal(A.mBkPart('bad', 0), null);
  assert.ok(A.mBkPart('ZZZZZZ', 36 ** 3 - 1).length - 4 <= 20);
});

test('💽 백업 DB 는 기록 DB(pt)와 따로 (판·칸 그대로 · 기록 DB 를 안 건드림)', async () => {
  const dbs = new Map();
  const factory = { open(name, ver) { const r = {}; setTimeout(() => { const fresh = !dbs.has(name); if (fresh) dbs.set(name, { ver, stores: new Map() }); const d = dbs.get(name); r.result = { objectStoreNames: { contains: n => d.stores.has(n) }, createObjectStore: n => d.stores.set(n, new Map()), close() {}, transaction(st, mode) { const m = d.stores.get(st); const t = {}, ops = []; t.objectStore = () => ({ get(k) { const q = {}; ops.push(() => { q.result = m.get(k); q.onsuccess?.(); }); return q; }, put(v, k) { ops.push(() => m.set(k, v)); }, delete(k) { ops.push(() => m.delete(k)); } }); setTimeout(() => { for (const o of ops) o(); t.oncomplete?.(); }); return t; } }; if (fresh) r.onupgradeneeded?.(); r.onsuccess?.(); }); return r; } };
  const pt = await openKV(factory); await pt.putMany({ preds: '[1]' });
  const ab = A.makeAutoBak({ S: { backupLS: () => dataLS() }, cfg: () => KEYS, factory });
  const m = await ab.take('day'); assert.ok(m);
  assert.deepEqual([...dbs.keys()].sort(), ['pt', 'ptbak']);
  assert.equal(dbs.get('pt').ver, 1); assert.equal(dbs.get('ptbak').ver, 1);
  assert.deepEqual([...dbs.get('pt').stores.get('kv').keys()], ['preds'], '기록 DB 엔 아무것도 안 씀');
  assert.ok(dbs.get('ptbak').stores.get('kv').has('c:' + m.id));
  assert.equal(A.AB_DB, 'ptbak');
  assert.match(read('app/js/idb.js'), /DB_NAME = 'pt', STORE = 'kv', DB_VER = 1/);
});

test('🔔 오늘 자동 백업이 있으면 \'오늘 기록 백업\' 알림·결산 글 없음 · 설정 기본 켬 · 화면·연결', () => {
  const ctx = { phase: 'off', today: '2026-12-21', bkDay: '2026-12-20', trades: [{ at: '2026-12-21T01:00:00Z' }] };
  assert.ok(O.ownerNeeds(ctx).some(x => x.k === 'backup'));
  assert.ok(!O.ownerNeeds({ ...ctx, autoDay: '2026-12-21' }).some(x => x.k === 'backup'));
  assert.ok(O.ownerNeeds({ ...ctx, autoDay: '2026-12-20' }).some(x => x.k === 'backup'));
  assert.equal(A.lastDay([{ at: Date.parse('2026-12-21T01:00:00Z') }]), '2026-12-21');
  assert.equal(ST.DEFAULT_SETTINGS.autoBak, true);
  assert.equal(U.FIELDS.autoBak[0], 'safe'); assert.equal(U.FIELDS.autoBak[1], '💾 자동 백업 (매일 · 키 안 넣음)');
  const idx = read('app/index.html'), m = read('app/js/main.js'), sh = read('app/js/srvhost.js'), ow = read('app/js/owner.js');
  assert.match(idx, /<label>💾 자동 백업 \(매일 · 키 안 넣음\)<select name="autoBak"><option value="true">켬 \(추천\)<\/option><option value="false">끔<\/option><\/select><\/label>/);
  assert.ok(idx.indexOf('id="ab-box"') > idx.indexOf('id="bk-save"'));
  assert.match(m, /c\.autoBak = f\.elements\.autoBak\.value !== 'false'/);
  assert.match(m, /f\.elements\.autoBak\.value = String\(c\.autoBak !== false\)/);
  assert.match(m, /S\.load\('bkDay', ''\) !== date && \(autoBak\?\.status\(\)\.day \|\| ''\) !== date/);
  assert.match(m, /autoDay: \(\) => autoBak\?\.status\(\)\.day/);
  assert.match(m, /pre: \(\) => abBefore\('upd'\)/);
  assert.match(m, /await abBefore\('rst'\)/);
  assert.match(m, /bak: \(\) => autoBak/);
  assert.match(m, /if \(viewer\?\.on\) \{ say\(AB_MSG\.srvRestore\); return; \}/, '서버 모드에선 폰에서 서버를 되돌리지 않음');
  assert.match(sh, /if \(name === 'ackAudit' && isBkM\(arg\?\.m\)\)/);
  assert.match(sh, /bak\(\)\?\.before\?\.\('upd'\)/);
  assert.match(ow, /autoDay !== today/);
  assert.match(read('app/sw.js'), /'js\/autobak\.js'/);
  assert.match(read('app/README.md'), /💾 자동 백업/);
  // 다른 곳으로 보내지 않음 (텔레그램·새 주소 없음)
  const src = read('app/js/autobak.js');
  assert.ok(!/fetch\(|telegram|XMLHttpRequest|sendBeacon/i.test(src));
});

test('🆕 새 버전 적용 직전 자동 백업 (pre) → 저장 → 멈춤 → 새로고침 순서 · pre 가 멈춰도 8초 뒤 그대로', async () => {
  const log = [], timers = [];
  const setT = (f, ms) => { timers.push({ f, ms }); return timers.length; };
  const u = UP.makeUpdater({ engine: { st: {} }, ls: mkLS(), cur: () => 'v1', setT, clearT: () => {}, reload: () => log.push('reload'), halt: () => log.push('halt'), flush: async () => { log.push('flush'); }, info: () => ({}), pre: async () => { log.push('pre'); } });
  u.found('v2'); u.apply();
  for (let i = 0; i < 20; i++) await new Promise(r => setImmediate(r));
  assert.deepEqual(log, ['flush', 'pre', 'halt', 'flush', 'reload']);
  const log2 = []; let fire = null;
  const u2 = UP.makeUpdater({ engine: { st: {} }, ls: mkLS(), cur: () => 'v1', setT: (f, ms) => { if (ms === 8000) fire = f; return 1; }, clearT: () => {}, reload: () => log2.push('reload'), flush: async () => {}, pre: () => new Promise(() => {}) });
  u2.found('v2'); u2.apply();
  for (let i = 0; i < 10; i++) await new Promise(r => setImmediate(r));
  assert.ok(fire); assert.deepEqual(log2, []); fire();
  for (let i = 0; i < 10; i++) await new Promise(r => setImmediate(r));
  assert.deepEqual(log2, ['reload']);
});
