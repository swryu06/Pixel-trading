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
  for (let i = 0; i < 9; i++) { g.c.t += 60e3; await g.ab.take(['upd', 'rst', 'ver'][i % 3], { force: true }); }
  const s = g.ab.status();
  assert.equal(s.list.filter(m => m.kind === 'day').length, 7);
  assert.equal(s.list.filter(m => m.kind === 'rst').length, 3, '🔧 v228.18 되돌리기 전은 따로 3개');
  assert.equal(s.list.filter(m => m.kind === 'upd' || m.kind === 'ver').length, 3);
  assert.equal(allBytes(g.kv).length, 13, '지운 사본 글도 같이 지움');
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
  g.c.t += 3600e3; g.c.ver = 'v228.18'; const n0 = g.ab.status().list.filter(m => m.kind === 'ver').length;
  await g.ab.tick(); assert.equal(g.ab.status().list.filter(m => m.kind === 'ver').length, n0 + 1, "🔧 v228.18 '새 버전 뒤 첫' (새 버전 전이 아님)");
  await g.ab.tick(); assert.equal(g.ab.status().list.filter(m => m.kind === 'ver').length, n0 + 1, '한 번만');
  assert.equal(A.KIND_KO.ver, '새 버전 뒤 첫');
  // 폰: 적용 직전 사본 → 새 버전으로 다시 켜짐 → 또 안 만듦 (10분 뒤에도)
  g.c.t += 3600e3; assert.ok(await g.ab.before('upd')); const ids0 = g.ab.status().list.map(m => m.id).join();
  g.c.ver = 'v228.260'; g.c.t += 60e3; await g.ab.tick(); g.c.t += 20 * 60e3; await g.ab.tick();
  assert.equal(g.ab.status().list.map(m => m.id).join(), ids0, '새 사본 없음');
  assert.equal(g.ab.idx.ver, 'v228.260');
  // 주문 중이면 새 버전 사본도 미룸
  const g2 = rig(); await g2.ab.tick(); g2.c.ver = 'v228.260'; g2.c.busy = '주문'; g2.c.t += 3600e3; await g2.ab.tick();
  assert.equal(g2.ab.status().list.filter(m => m.kind !== 'day').length, 0);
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
  assert.match(m, /const pre = await abBefore\('rst'\);\n  if \(!pre && !confirm\(AB_NOPRE\)\)/, '🔧 v228.18 되돌리기 전 사본을 못 만들면 물음');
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

// ── 🔧 v228.18 자동 백업 검사 결과 고침 ─────────────────────────────────
test('🔧 v228.18 저장이 실패하면 목록에 없는 사본이 안 남음 · 오늘 백업으로 안 보임 · 지운 사본 글도 그대로 목록에', async () => {
  const kv = memKV(); let failNext = false; const put0 = kv.putMany;
  kv.putMany = async (o, del) => { if (failNext) throw new Error('QuotaExceededError'); return put0(o, del); };
  const g = rig({ kv });
  for (let i = 0; i < 7; i++) { g.c.t += 25 * 3600e3; assert.ok(await g.ab.take('day')); }
  const before = g.ab.status().list.map(m => m.id).join();
  failNext = true; g.c.t += 25 * 3600e3;
  assert.equal(await g.ab.take('day'), null);
  const s = g.ab.status();
  assert.equal(s.list.map(m => m.id).join(), before, '목록 그대로 (지울 사본도 그대로)');
  assert.notEqual(s.day, A.kstDay(g.c.t), '오늘 백업으로 안 보임');
  assert.match(s.err, /Quota/);
  for (const m of s.list) assert.ok(kv.m.has('c:' + m.id), '목록의 사본은 다 읽힘');
  // 지우기도 같음
  await assert.rejects(g.ab.remove(s.list[0].id)); assert.equal(g.ab.status().list.length, 7);
  failNext = false;
});

test('🔧 v228.18 못 만든 매일 사본은 매분 다시 만들지 않음 (3시간 쉼) · 같은 알림은 하루 한 번', async () => {
  let builds = 0; const ls = dataLS({ extra: { journal: journal(300) } });
  const g = rig({ ls }); const bl = g.ls; // 크기 한도 걸리게: gz 결과를 zCap 보다 크게
  const ab = A.makeAutoBak({ S: { backupLS: () => { builds++; return bl; } }, cfg: () => KEYS, open: async () => memKV(), now: () => g.c.t, log: t => g.c.logs.push(t), phase: () => 'off', gz: async raw => ({ enc: 'raw', bytes: new Uint8Array(A.AB.zCap + 1) }) });
  for (let i = 0; i < 5; i++) { await ab.tick(); g.c.t += 60e3; }
  assert.equal(builds, 1, '한 번만 만들어 봄');
  assert.equal(g.c.logs.filter(t => /너무 커요/.test(t)).length, 1);
  g.c.t += A.AB.failGapMs; await ab.tick(); assert.equal(builds, 2, '3시간 뒤 다시');
  assert.equal(g.c.logs.filter(t => /너무 커요/.test(t)).length, 1, '같은 날 같은 알림은 한 번');
  assert.equal(A.dayDue([], { now: 1e12, failAt: 1e12 - 60e3 }), false);
  assert.equal(A.dayDue([], { now: 1e12, failAt: 1e12 - A.AB.failGapMs }), true);
});

test('🔧 v228.18 아침에 만든 오늘 사본 뒤 거래가 끝나면 근무 끝에 다시 · 🔔 알림은 마지막 거래가 사본에 들어갈 때만 끔', async () => {
  const morning = Date.parse('2026-12-24T03:00:00Z'), trade = Date.parse('2026-12-24T11:00:00Z'), eve = Date.parse('2026-12-24T12:30:00Z');
  const L = [{ kind: 'day', at: morning, day: A.kstDay(morning) }];
  assert.equal(A.dayDue(L, { now: eve, phase: 'off', lastTrade: trade }), true, '오늘 거래가 사본 뒤');
  assert.equal(A.dayDue(L, { now: eve, phase: 'trade', lastTrade: trade }), false, '근무 중엔 기다림');
  assert.equal(A.dayDue(L, { now: eve, phase: 'off', lastTrade: morning - 1 }), false, '사본 뒤 거래 없음');
  assert.equal(A.lastDay(L, [], trade), '', '마지막 거래가 사본에 없음 → 알림 그대로');
  assert.equal(A.lastDay(L, [], morning - 1), A.kstDay(morning));
  assert.equal(A.lastTradeAt([{ at: '2026-12-24T11:00:00Z' }, { at: 5 }]), trade);
  // 실행기: 아침 사본 → 거래 → 근무 끝 → 다시 · 같은 날 매일 사본은 새 것 하나만
  let lt = 0; const kv = memKV();
  const c = { t: morning, phase: 'off' };
  const ab = A.makeAutoBak({ S: { backupLS: () => dataLS() }, cfg: () => KEYS, open: async () => kv, now: () => c.t, phase: () => c.phase, lastTrade: () => lt });
  assert.ok((await ab.tick()).took); assert.equal(ab.status().day, A.kstDay(morning));
  lt = trade; c.t = trade + 60e3; c.phase = 'trade';
  assert.equal(ab.status().day, '', '🔔 오늘 기록 백업 알림이 다시 뜸');
  assert.deepEqual(await ab.tick(), { skip: 'none' });
  c.t = eve; c.phase = 'off'; assert.ok((await ab.tick()).took);
  const days = ab.status().list.filter(m => m.kind === 'day');
  assert.equal(days.length, 1, '같은 날은 하나'); assert.equal(days[0].at, eve);
  assert.equal(ab.status().day, A.kstDay(eve));
  assert.equal(allBytes(kv).length, 1);
  assert.deepEqual(await ab.tick(), { skip: 'none' });
  const m = read('app/js/main.js'); assert.match(m, /lastTrade: \(\) => \{ const t = Date\.now\(\); if \(t - abLT\.at > 60e3\) abLT = \{ at: t, v: abLastTrade\(J\.trades\(\)\) \}/);
});

test('🔧 v228.18 되돌리기: 되돌리기 전 사본이 없으면 묻고 · 기다린 뒤 주문 중인지 다시 봄 (두 길 다)', () => {
  const m = read('app/js/main.js');
  const f = m.slice(m.indexOf('async function abPreRestore'), m.indexOf('async function abPreRestore') + 500);
  assert.ok(f.indexOf("abBefore('rst')") < f.indexOf('confirm(AB_NOPRE)'));
  assert.ok(f.indexOf('confirm(AB_NOPRE)') < f.indexOf('updBusy(engine) || !srvIdle(engine)'));
  assert.match(m, /if \(!\(await abPreRestore\(say\)\)\) return;\n    applyRestore\(obj, say\);/);
  const lb = m.slice(m.indexOf('async function loadBackup'), m.indexOf('function applyRestore'));
  assert.match(lb, /if \(!\(await abPreRestore\(/); assert.match(lb, /updBusy\(engine\) \|\| !srvIdle\(engine\)/);
  assert.match(m, /kind === 'rst' \? 90e3 : 8000/, '되돌리기 전은 매일 사본 기다림(9초)보다 길게');
});

test('🔧 v228.18 증명 기록(🐘 bigLog 등)은 크기 때문에 안 빼고 · 예전에 뺀 사본으로 되돌려도 지금 값 그대로', () => {
  for (const k of B.LEVER_KEYS) assert.ok(!A.AB_DROP.includes(k), k);
  const ls = dataLS({ extra: { bigLog: JSON.stringify('b'.repeat(6000)), scene2: JSON.stringify('x'.repeat(100)) } });
  const r = A.buildCopy({ ls, cfg: KEYS, rawCap: 3000 });
  assert.equal(r.skip, 'big', 'bigLog 를 빼지 않음 → 그래도 크면 안 만듦'); assert.deepEqual(r.trimmed, ['scene2']);
  // 크기만 빼서 셈 (여러 개)
  const ls2 = dataLS({ extra: { scene2: JSON.stringify('x'.repeat(3000)), iftrail: JSON.stringify('y'.repeat(2000)), newsLog: JSON.stringify('z'.repeat(50)) } });
  const r2 = A.buildCopy({ ls: ls2, cfg: KEYS, rawCap: 1500 });
  assert.ok(!r2.skip); assert.deepEqual(r2.trimmed, ['scene2', 'iftrail']); assert.ok(r2.raw.length <= 1500); assert.ok(r2.obj.data.newsLog);
  // v228.17 이 bigLog 를 뺀 사본 → 되돌려도 지금 폰 bigLog 그대로 · 사본에 없는 다른 증명 기록은 예전처럼 지움
  const dst = mkLS({ 'pt.settings': '{}', 'pt.bigLog': '["mine"]', 'pt.evState': '1', 'pt.cfState': '{"a":1}' });
  const obj = { app: B.BACKUP_APP, at: Date.now(), data: { journal: '[]', settings: '{}' }, trim: ['bigLog'] };
  const rr = B.restoreBackup(obj, dst); assert.ok(rr.ok);
  assert.equal(dst.getItem('pt.bigLog'), '["mine"]'); assert.equal(dst.getItem('pt.cfState'), null);
});

test('🔧 v228.18 폰 받기: gzip 을 못 푸는 폰은 안 받음 · 다시 깨질 이유면 오늘은 그만 (30분마다 통째로 다시 받지 않음)', async () => {
  const host = rig({ ls: dataLS({ extra: { scene2: JSON.stringify(rnd(90000)) } }) }); await host.ab.take('day');
  const calls = [];
  const c = { t: host.c.t + 60e3 };
  const p = A.makeAutoBak({ S: { backupLS: () => mkLS() }, cfg: () => ({}), open: async () => memKV(), now: () => c.t, srv: () => ({ link: linkTo(host, { calls }) }), canUnz: () => false, wait: async () => {} });
  assert.equal((await p.tick()).err, 'nogz'); assert.equal(calls.length, 1, '목록만 묻고 조각은 안 받음');
  c.t += 31 * 60e3; assert.deepEqual(await p.tick(), { skip: 'stop' });
  // 키 값 섞임 → 오늘 그만 · 다음 날 다시
  const h2 = rig({ ls: dataLS({ extra: { notes: '"폰 키 PHONE-ONLY-KEY-777"' } }) }); await h2.ab.take('day');
  const p3 = rig({ ls: mkLS(), srv: { link: linkTo(h2) }, cfg: { bithumbKey: 'PHONE-ONLY-KEY-777' } });
  assert.equal((await p3.ab.tick()).err, 'secret'); p3.c.t += 31 * 60e3; assert.deepEqual(await p3.ab.tick(), { skip: 'stop' });
  p3.c.t += 24 * 3600e3; assert.equal((await p3.ab.tick()).err, 'secret');
  // 깨진 조각: 한 번은 다시 · 두 번째부터 오늘 그만
  const flip = (m, run) => { if (run.op === 'P' && run.i === 1) { const b = run.b.split(''); b[10] = b[10] === 'A' ? 'B' : 'A'; return { ...run, b: b.join('') }; } return run; };
  const p1 = rig({ ls: mkLS(), srv: { link: linkTo(host, { mangle: flip }) } }); p1.c.t = host.c.t + 60e3;
  assert.equal((await p1.ab.tick()).err, 'bad'); p1.c.t += 31 * 60e3;
  assert.equal((await p1.ab.tick()).err, 'bad'); p1.c.t += 31 * 60e3;
  assert.deepEqual(await p1.ab.tick(), { skip: 'stop' });
});

test('🔧 v228.18 다른 창이 주인이면(읽기만) 이 창은 사본을 안 만듦 · 로그에 키 값 섞인 기록 이름 대신 개수', async () => {
  let ro = true; const kv = memKV();
  const ab = A.makeAutoBak({ S: { backupLS: () => dataLS(), bigRO: () => ro }, cfg: () => KEYS, open: async () => kv });
  assert.deepEqual(await ab.tick(), { skip: 'ro' }); assert.equal(await ab.take('day'), null); assert.equal(await ab.before('rst'), null);
  assert.equal(allBytes(kv).length, 0);
  ro = false; assert.ok((await ab.tick()).took);
  const g = rig({ ls: dataLS({ extra: { notes: JSON.stringify(`키 ${KEYS.claudeKey}`) } }) });
  await g.ab.take('day'); assert.ok(g.c.logs.some(t => /기록 1개에 키 값이 섞여/.test(t))); assert.ok(!g.c.logs.some(t => /notes/.test(t)));
});
