// 🔧 v180 재검사: 읽기만 하던 창이 이어받음 · 폰 저장소 사본은 자리를 남김 · 뉴스 줄 이름표에 코인 · 지운 뒤 다시 저장한 기록 ·
//  폰 저장소로 켜졌어도 뒤에서 큰 저장소를 다시 열어 봄 · 쓰기는 차례로 · 닫힐 때 못 쓰면 바로 사본
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lsData = new Map();
let cap = Infinity; // 폰 저장소 자리 (글자 수)
const used = () => { let n = 0; for (const [k, v] of lsData) n += k.length + v.length; return n; };
globalThis.localStorage = {
  get length() { return lsData.size; }, key: i => [...lsData.keys()][i] ?? null,
  getItem: k => (lsData.has(k) ? lsData.get(k) : null),
  setItem: (k, v) => { v = String(v); const n = used() - (lsData.has(k) ? k.length + lsData.get(k).length : 0) + k.length + v.length; if (n > cap) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } lsData.set(k, v); },
  removeItem: k => { lsData.delete(k); },
};
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const wait = ms => new Promise(r => setTimeout(r, ms));

// 가짜 indexedDB: kill(옛 연결이 던짐) · failOpen · hangOpen(답 없음) · failTx(거래가 나중에 실패) · slowRead
function fakeIDB(ctl = {}) {
  const dbs = new Map(), conns = [];
  const tick = f => setTimeout(f, 0);
  const factory = {
    ctl, store: (name = 'pt') => dbs.get(name)?.stores.get('kv'),
    kill() { for (const c of conns) c.dead = true; },
    open(name) {
      const r = { result: null, error: null };
      tick(() => {
        if (ctl.hangOpen) return;
        if (ctl.failOpen) { r.error = new Error('막힘'); r.onerror?.(); return; }
        const fresh = !dbs.has(name);
        if (fresh) dbs.set(name, { stores: new Map() });
        const d = dbs.get(name);
        const conn = {
          dead: false,
          objectStoreNames: { contains: n => d.stores.has(n) },
          createObjectStore: n => { d.stores.set(n, new Map()); },
          close() {},
          transaction(st, mode) {
            if (conn.dead) { const e = new Error('The database connection is closing.'); e.name = 'InvalidStateError'; throw e; }
            const m = d.stores.get(st); if (!m) throw new Error('칸 없음');
            const t = { error: null, commit: () => {} }, ops = [], stage = new Map(m);
            const os = {
              get(k) { const q = {}; ops.push(() => { q.result = stage.get(k); q.onsuccess?.(); }); return q; },
              put(v, k) { ops.push(() => { stage.set(k, v); }); return {}; },
              delete(k) { ops.push(() => { stage.delete(k); }); return {}; },
            };
            const run = () => {
              if (ctl.failTx) { t.error = new Error('연결 끊김'); t.onerror?.(); return; }
              for (const o of ops) o();
              if (mode === 'readwrite') { m.clear(); for (const [k, v] of stage) m.set(k, v); }
              t.oncomplete?.();
            };
            if (mode === 'readonly' && ctl.slowRead) setTimeout(run, ctl.slowRead); else tick(run);
            t.objectStore = () => os;
            return t;
          },
        };
        conns.push(conn);
        r.result = conn;
        if (fresh) r.onupgradeneeded?.();
        r.onsuccess?.();
      });
      return r;
    },
  };
  return factory;
}
const seed = async f => { await new Promise(ok => { const r = f.open('pt'); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = ok; }); };
// 가짜 navigator.locks: 같은 이름은 하나만 · ifAvailable 아니면 줄 서서 기다림 · signal 로 취소
const locks = () => {
  const held = new Set(), q = new Map();
  const grant = (name, cb) => { held.add(name); return Promise.resolve(cb({ name })).finally(() => { held.delete(name); const n = q.get(name)?.shift(); if (n) n(); }); };
  return {
    request(name, opt, cb) {
      if (!held.has(name)) return grant(name, cb);
      if (opt.ifAvailable) return Promise.resolve(cb(null));
      return new Promise((ok, no) => {
        const go = () => grant(name, cb).then(ok, no);
        (q.get(name) || q.set(name, []).get(name)).push(go);
        opt.signal?.addEventListener?.('abort', () => { const a = q.get(name); const i = a.indexOf(go); if (i >= 0) a.splice(i, 1); no(new Error('AbortError')); });
      });
    },
  };
};
let n = 0;
const fresh = async (clear = true) => { if (clear) { lsData.clear(); cap = Infinity; } return import('../../app/js/store.js?v180re' + (++n)); };
const rows = (k, p = 'T') => Array.from({ length: k }, (_, i) => ({ src: 'TEAM', at: p + i, market: 'KRW-BTC', xr: null }));

test('🔧 읽기만 하던 창: 못 쓴 기록은 🔔 · 주인 창이 닫히면 이어받아 (주인 창 채점은 지키고 새 줄만 붙여) 씀 · 백업 불러오기는 막음', async () => {
  lsData.clear();
  const f = fakeIDB(), nav = { locks: locks() };
  await seed(f); f.store().set('preds', JSON.stringify(rows(1)));
  const A = await fresh(false), B = await fresh(false);
  await A.ready({ factory: f, nav }); await B.ready({ factory: f, nav });
  assert.equal(B.bigRO(), true);
  B.save('preds', [...rows(1), { src: 'TEAM', at: 'B', market: 'X', xr: null }]);
  assert.equal(await B.flush(), false);
  assert.ok(B.storeIssue.memOnly.preds, '메모리에만 → 🔔');
  A.save('preds', [{ ...rows(1)[0], xr: 0.4 }, { src: 'TEAM', at: 'A', market: 'X', xr: null }]); assert.equal(await A.flush(), true);
  A._resetBig(); // 주인 창 닫힘 → 잠금 풀림
  for (let i = 0; i < 50 && B.bigRO(); i++) await wait(5);
  assert.equal(B.bigRO(), false, '이어받음'); assert.equal(B.storeIssue.bigHold, '');
  await B.flush();
  const P = JSON.parse(f.store().get('preds'));
  assert.deepEqual(P.map(r => [r.at, r.xr]), [['T0', 0.4], ['A', null], ['B', null]], '주인 창 채점 지킴 · 두 창 새 줄 모두');
  assert.deepEqual(B.memOnlyKeys(), []);
  assert.match(read('app/js/main.js'), /if \(S\.bigRO\(\)\) \{ bkMsg\(/);
  B._resetBig();
});

test('🔧 큰 저장소를 못 열 때 사본은 폰 저장소에 자리를 남김 (보유 저장이 안 막힘) · 장면 기록은 사본 안 남김 · 꽉 차면 사본부터 지움', async () => {
  const S = await fresh();
  const f = fakeIDB();
  await S.ready({ factory: f, nav: null });
  S.BIG.rescueRoom = 50_000;
  S.save('state', { positions: [], note: 'x'.repeat(1000) });
  cap = 300_000;
  const big = Array.from({ length: 3000 }, (_, i) => ({ src: 'TEAM', at: 'T' + i, market: 'KRW-BTC', pad: 'y'.repeat(100) })); // 약 40만 글자
  S.save('preds', big); S.save('scene2', Array.from({ length: 2000 }, (_, i) => ({ i, pad: 'z'.repeat(50) })));
  f.kill(); f.ctl.failOpen = true;
  assert.equal(await S.flush(true), false);
  assert.ok(lsData.has('pt.preds'), '사본 남김 (줄여서)');
  assert.ok(JSON.parse(lsData.get('pt.preds')).length < 3000);
  assert.equal(lsData.has('pt.scene2'), false, '다시 쌓을 수 있는 기록은 사본 없음');
  assert.ok(cap - used() >= 50_000, '자리 남김');
  assert.notEqual(S.save('state', { positions: [], note: 'x'.repeat(30_000) }), null, '보유 저장 됨');
  assert.equal(S.storeIssue.stateFail, 0);
  // 일지가 더 커서 자리가 모자라면 사본부터 지움 (메모리가 원본 · 🔔 은 그대로)
  assert.notEqual(S.save('journal', [{ pad: 'j'.repeat(cap - used() + 1000) }]), null);
  assert.equal(lsData.has('pt.preds'), false);
  assert.ok(S.storeIssue.memOnly.preds);
  assert.equal(S.load('preds', []).length, 3000, '메모리 값 그대로');
  S.BIG.rescueRoom = 256 * 1024; S._resetBig(); cap = Infinity;
});

test('🔧 뉴스 기록은 같은 기사가 코인마다 한 줄 → 줄 이름표에 코인 (덮어쓰거나 두 번 들어가지 않음)', async () => {
  const S = await fresh();
  const A = { id: 'A', m: 'KRW-ETH' }, AX = { id: 'A', m: 'KRW-XRP' }, B = { id: 'B', m: 'KRW-SOL' }, C = { id: 'C', m: 'KRW-BTC' };
  const out = JSON.parse(S.mergeRaw('newsLog', JSON.stringify([A, AX, B]), JSON.stringify([{ ...AX, s: 1 }, B, C])));
  assert.deepEqual(out.map(x => x.m + (x.s ? '*' : '')), ['KRW-ETH', 'KRW-XRP*', 'KRW-SOL', 'KRW-BTC']);
  assert.notEqual(S.rowId(A), S.rowId(AX));
});

test('🔧 폰 저장소로 쓰는 동안 지웠다가 다시 저장한 큰 기록: 다음에 큰 저장소가 열리면 새 값으로 (지우지 않음 · 계속 못 켜지 않음)', async () => {
  const S = await fresh();
  const f = fakeIDB(); await seed(f); f.store().set('evDaily', '[{"d":"2026-12-01","r":{}}]');
  f.ctl.failOpen = true;
  await S.ready({ factory: f, nav: null });
  assert.equal(S.bigMode(), 'ls');
  S.remove('evDaily'); S.save('evDaily', [{ d: '2026-12-05', r: { a: 1 } }]);
  S._resetBig(); f.ctl.failOpen = false;
  const S2 = await fresh(false);
  await S2.ready({ factory: f, nav: null });
  assert.equal(S2.bigMode(), 'idb');
  assert.deepEqual(JSON.parse(f.store().get('evDaily')).map(x => x.d), ['2026-12-05']);
  assert.equal(lsData.get('pt.idbGone'), undefined);
  S2._resetBig();
});

test('🔧 폰 저장소로 켜졌어도 뒤에서 큰 저장소를 다시 열어 봄 → 열리면 합치고 증명 쉼을 풂 (옮기는 사이 저장한 줄도 지킴)', async () => {
  const S = await fresh();
  lsData.set('pt.idbUsed', '1');
  const f = fakeIDB(); await seed(f); f.store().set('preds', JSON.stringify(rows(2)));
  f.ctl.failOpen = true;
  S.BIG.bootRetryMs = 20;
  await S.ready({ factory: f, nav: null });
  assert.equal(S.bigMode(), 'ls'); assert.equal(S.storeIssue.bigHold, 'ls');
  S.save('preds', [{ ...rows(1)[0], xr: 0.5 }, ...rows(1, 'L')]);
  await wait(60); assert.equal(S.bigMode(), 'ls', '아직 못 엶 → 다시 기다림');
  f.ctl.failOpen = false; f.ctl.slowRead = 40;
  const r0 = S.storeUsage().big.retries;
  for (let i = 0; i < 400 && S.storeUsage().big.retries === r0; i++) await wait(2);
  await wait(60); // 옮기는 중 (다시 읽어 맞춰 보는 사이) 저장
  assert.equal(S.bigMode(), 'ls'); assert.ok(lsData.has('pt.preds'));
  S.save('preds', [...S.load('preds', []), ...rows(1, 'M')]);
  for (let i = 0; i < 200 && S.bigMode() !== 'idb'; i++) await wait(10);
  assert.equal(S.bigMode(), 'idb'); assert.equal(S.storeIssue.bigHold, '');
  f.ctl.slowRead = 0;
  assert.equal(await S.flush(), true);
  const P = JSON.parse(f.store().get('preds'));
  assert.deepEqual(P.map(r => [r.at, r.xr]), [['T0', 0.5], ['T1', null], ['L0', null], ['M0', null]]);
  assert.equal(lsData.get('pt.preds'), undefined);
  assert.ok(S.RETENTION.preds.max > 4550, '큰 한도');
  S.BIG.bootRetryMs = 60e3; S._resetBig();
});

test('🔧 쓰기는 차례로: 두 번째 flush 는 앞의 쓰기가 끝난 뒤에야 true', async () => {
  const S = await fresh();
  const f = fakeIDB();
  await S.ready({ factory: f, nav: null });
  S.save('preds', rows(1)); await S.flush();
  f.kill(); S.save('preds', rows(2));
  const a = S.flush(), b = S.flush();
  assert.equal(await b, true);
  assert.equal(JSON.parse(f.store().get('preds')).length, 2, 'b 가 true 일 때 이미 씀');
  assert.equal(await a, true);
  S._resetBig();
});

test('🔧 닫힐 때 쓰기가 나중에 실패하면 다시 열기를 기다리기 전에 폰 저장소에 사본 · 지난번에 못 썼으면 바로(동기) 사본', async () => {
  const S = await fresh();
  const f = fakeIDB();
  await S.ready({ factory: f, nav: null });
  S.BIG.timeoutMs = 300;
  f.ctl.failTx = true; f.ctl.hangOpen = true;
  S.save('themeLog', [{ a: 1 }]);
  const p = S.flush(true);
  await wait(30);
  assert.ok(lsData.has('pt.themeLog'), '다시 열기(답 없음)를 기다리기 전에 사본');
  assert.equal(await p, false);
  S.save('themeLog', [{ a: 1 }, { a: 2 }]);
  const q = S.flush(true);
  assert.equal(JSON.parse(lsData.get('pt.themeLog')).length, 2, '바로 사본 (await 전)');
  f.ctl.failTx = false; f.ctl.hangOpen = false;
  assert.equal(await q, true);
  assert.equal(lsData.has('pt.themeLog'), false, '쓴 뒤 사본 지움');
  S.BIG.timeoutMs = 4000; S._resetBig();
});
