// 💽 v180 A: 큰 저장소(IndexedDB) — 켤 때 읽기 · 폰 저장소에서 옮기기 · 모아 쓰기 · 실패하면 예전대로 · 보관 한도 · 백업 · 🔔 메모리에만
//  node 엔 indexedDB 가 없어 가짜(필요한 만큼만)를 넣어 시험 (npm 꾸러미 없음)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// 가짜 localStorage (모든 store.js 사본이 같이 씀)
const lsData = new Map();
globalThis.localStorage = {
  get length() { return lsData.size; }, key: i => [...lsData.keys()][i] ?? null,
  getItem: k => (lsData.has(k) ? lsData.get(k) : null), setItem: (k, v) => { lsData.set(k, String(v)); }, removeItem: k => { lsData.delete(k); },
};

// 가짜 indexedDB: open · objectStoreNames · createObjectStore · transaction(get · put · delete) · 한 거래 전부 되거나 전부 안 됨
function fakeIDB(ctl = {}) {
  const dbs = new Map();
  const tick = f => setTimeout(f, 0);
  const factory = {
    ctl, store: (name = 'pt') => dbs.get(name)?.stores.get('kv'),
    open(name) {
      const r = { result: null, error: null };
      tick(() => {
        if (ctl.hang) return;
        if (ctl.failOpen) { r.error = new Error('막힘'); r.onerror?.(); return; }
        const fresh = !dbs.has(name);
        if (fresh) dbs.set(name, { stores: new Map() });
        const d = dbs.get(name);
        r.result = {
          objectStoreNames: { contains: n => d.stores.has(n) },
          createObjectStore: n => { d.stores.set(n, new Map()); },
          close() {},
          transaction(st, mode) {
            const m = d.stores.get(st); if (!m) throw new Error('칸 없음');
            const t = { error: null }, ops = [], stage = new Map(m);
            const os = {
              get(k) { const q = {}; ops.push(() => { q.result = stage.get(k); q.onsuccess?.(); }); return q; },
              put(v, k) { if (mode !== 'readwrite') throw new Error('읽기 전용'); ops.push(() => { if (ctl.failPut?.(k)) throw new Error('자리 없음'); stage.set(k, v); }); return {}; },
              delete(k) { ops.push(() => { stage.delete(k); }); return {}; },
            };
            tick(() => {
              try { for (const o of ops) o(); } catch (e) { t.error = e; t.onerror?.(); t.onabort?.(); return; }
              if (mode === 'readwrite') { m.clear(); for (const [k, v] of stage) m.set(k, v); }
              t.oncomplete?.();
            });
            t.objectStore = () => os;
            return t;
          },
        };
        if (fresh) r.onupgradeneeded?.();
        r.onsuccess?.();
      });
      return r;
    },
  };
  return factory;
}
let n = 0;
const fresh = async () => { lsData.clear(); return import('../../app/js/store.js?v180a' + (++n)); };
const rows = k => Array.from({ length: k }, (_, i) => ({ src: 'TEAM', at: i, m: 'KRW-BTC' }));

test('💽 켤 때 폰 저장소의 큰 기록을 큰 저장소로 옮기고 다시 읽어 맞으면 폰에서 지움 · 보유·설정·거래 일지는 그대로', async () => {
  const S = await fresh();
  lsData.set('pt.preds', JSON.stringify(rows(5))); lsData.set('pt.console', '[{"who":"SYS","text":"안녕","t":1}]');
  lsData.set('pt.state', '{"positions":[]}'); lsData.set('pt.settings', '{"maxOpen":2}'); lsData.set('pt.journal', '[]');
  const f = fakeIDB();
  assert.equal(S.bigMode(), 'wait');
  const b = await S.ready({ factory: f, nav: null });
  assert.equal(b.mode, 'idb'); assert.ok(S.bigOn());
  assert.deepEqual(b.moved.sort(), ['console', 'preds']);
  assert.equal(lsData.get('pt.preds'), undefined, '폰 저장소 자리 비움'); assert.equal(lsData.get('pt.console'), undefined);
  for (const k of ['pt.state', 'pt.settings', 'pt.journal']) assert.ok(lsData.has(k), k + ' 는 폰 저장소 그대로');
  assert.equal(JSON.parse(f.store().get('preds')).length, 5);
  assert.equal(S.load('preds', []).length, 5, '메모리에서 바로 읽힘');
  assert.equal(S.load('console', [])[0].text, '안녕');
  assert.strictEqual(S.ready(), S.ready(), '한 번만 켬');
  const u = S.storeUsage();
  assert.equal(u.big.mode, 'idb'); assert.equal(u.mem.length, 0, '큰 기록은 "메모리에만"으로 안 셈'); assert.equal(u.big.keys.length, 2);
  // 다음에 켤 때는 큰 저장소에서 바로 (폰 저장소엔 없음)
  const S2 = await import('../../app/js/store.js?v180a-again');
  await S2.ready({ factory: f, nav: null });
  assert.equal(S2.load('preds', []).length, 5);
});

test('💽 큰 저장소가 안 열린 동안 폰 저장소에 쌓인 줄은 합침 (잃지 않음)', async () => {
  const S = await fresh();
  const f = fakeIDB();
  await new Promise(ok => { const r = f.open('pt'); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = ok; });
  f.store().set('preds', JSON.stringify(rows(3)));
  f.store().set('chiefLog', JSON.stringify([{ d: 'b' }]));
  lsData.set('pt.preds', JSON.stringify([rows(3)[2], { src: 'TEAM', at: 99 }]));
  lsData.set('pt.chiefLog', JSON.stringify([{ d: 'c' }, { d: 'b' }]));
  const b = await S.ready({ factory: f, nav: null });
  assert.equal(b.mode, 'idb'); assert.deepEqual(b.merged.sort(), ['chiefLog', 'preds']);
  assert.deepEqual(S.load('preds', []).map(r => r.at), [0, 1, 2, 99]);
  assert.deepEqual(S.load('chiefLog', []).map(r => r.d), ['c', 'b'], '최신이 앞인 기록은 앞에 붙임');
  assert.equal(lsData.get('pt.preds'), undefined);
});

test('💽 save 는 바로 메모리 · 1.5초 모아 큰 저장소에 씀 · flush 는 바로', async () => {
  const S = await fresh();
  const f = fakeIDB();
  await S.ready({ factory: f, nav: null });
  S.BIG.flushMs = 30;
  S.save('preds', rows(2));
  assert.equal(S.load('preds', []).length, 2, '바로 읽힘');
  assert.equal(f.store().get('preds'), undefined, '아직 안 씀 (모으는 중)');
  assert.equal(lsData.get('pt.preds'), undefined, '폰 저장소엔 안 씀');
  for (let i = 0; i < 5; i++) S.append('console', { who: 'SYS', text: 'x' + i, t: i });
  await new Promise(r => setTimeout(r, 80));
  assert.equal(JSON.parse(f.store().get('preds')).length, 2);
  assert.equal(JSON.parse(f.store().get('console')).length, 5, '여러 번 저장해도 한 번에');
  S.save('preds', rows(4));
  assert.equal(await S.flush(), true);
  assert.equal(JSON.parse(f.store().get('preds')).length, 4);
  // 지우기도 큰 저장소에서
  S.remove('console'); await S.flush();
  assert.equal(f.store().has('console'), false); assert.deepEqual(S.load('console', []), []);
  // 작은 기록은 폰 저장소에 바로 (예전대로)
  S.save('settings', { maxOpen: 3 }); assert.equal(lsData.get('pt.settings'), '{"maxOpen":3}');
  S.BIG.flushMs = 1500;
});

test('💽 큰 저장소를 못 열면(막힘 · 시간 초과) 모두 예전처럼 폰 저장소 · 기록은 그대로 · 보관 한도도 예전대로', async () => {
  let S = await fresh();
  lsData.set('pt.preds', JSON.stringify(rows(3)));
  const b = await S.ready({ factory: fakeIDB({ failOpen: true }), nav: null });
  assert.equal(b.mode, 'ls'); assert.ok(b.why);
  assert.equal(S.load('preds', []).length, 3);
  S.save('preds', rows(6));
  assert.equal(JSON.parse(lsData.get('pt.preds')).length, 6, '폰 저장소에 씀');
  assert.equal(S.RETENTION.preds.max, 4550);
  assert.match(S.storeUsage().big.why, /./);
  // 없음 (node · 아주 옛 브라우저)
  S = await fresh(); assert.equal((await S.ready({ factory: undefined, nav: null })).mode, 'ls');
  // 시간 초과: 폰 저장소를 안 지움
  S = await fresh();
  lsData.set('pt.preds', JSON.stringify(rows(2)));
  const t0 = Date.now();
  const b2 = await S.ready({ factory: fakeIDB({ hang: true }), timeoutMs: 40, nav: null });
  assert.equal(b2.mode, 'ls'); assert.ok(Date.now() - t0 < 1000);
  assert.equal(JSON.parse(lsData.get('pt.preds')).length, 2);
  assert.equal(S.load('preds', []).length, 2);
});

test('💽 옮기다 큰 저장소에 못 쓰면 폰 저장소를 지우지 않고 예전대로', async () => {
  const S = await fresh();
  lsData.set('pt.preds', JSON.stringify(rows(3)));
  const f = fakeIDB({ failPut: k => k === 'preds' });
  const b = await S.ready({ factory: f, nav: null });
  assert.equal(b.mode, 'ls');
  assert.equal(JSON.parse(lsData.get('pt.preds')).length, 3, '폰 저장소 그대로');
});

test('💽 보관 한도는 큰 저장소일 때만 크게 (예측 두 달 · 장면 · SIM · 자산 곡선 · 뉴스 · 테마 · 실장 · 매수호가)', async () => {
  const S = await import('../../app/js/store.js');
  const { SC2 } = await import('../../app/js/scene2.js');
  const { SIMCAL } = await import('../../app/js/journal.js');
  const { MAKER } = await import('../../app/js/maker.js');
  const { THEME } = await import('../../app/js/themelane.js');
  const { CHIEF } = await import('../../app/js/chief.js');
  const { NEWSW } = await import('../../app/js/newswatch.js');
  lsData.clear(); S._resetBig();
  const lsVals = [S.RETENTION.preds.max, S.RETENTION.preds.bySrc.TEAM0, S.RETENTION.console.max, S.RETENTION.meetings.max, SC2.keep, SIMCAL.keep, MAKER.keepLog, THEME.keep, CHIEF.keep, NEWSW.logKeep];
  assert.deepEqual(lsVals, [4550, 400, 200_000, 30, 3000, 3000, 600, 1000, 14, 300]);
  await S.ready({ factory: fakeIDB(), nav: null });
  assert.ok(S.bigOn());
  const p = S.RETENTION.preds, staff = Object.entries(p.bySrc).filter(([s]) => s !== 'TEAM0').reduce((a, [, x]) => a + x, 0);
  const team = p.max - staff - p.bySrc.TEAM0;
  assert.ok(team / 200 >= 55, `AI 본 점수판 자리 ${team}건 = 회의 하루 40번 × 5줄이면 ${Math.round(team / 200)}일`);
  assert.equal(p.bySrc.TARO, 240 * 3);
  assert.ok(SC2.keep > 3000 && SIMCAL.keep > 3000 && MAKER.keepLog > 600 && THEME.keep > 1000 && CHIEF.keep > 14 && NEWSW.logKeep > 300 && S.RETENTION.console.max > 200_000);
  // 큰 한도로 자르기: 예측 6000건이 다 남음 (폰 저장소면 4550)
  const big = Array.from({ length: 6000 }, (_, i) => ({ src: 'TEAM', at: i }));
  assert.equal(S.appendMany('preds', big).length, 6000);
  S._resetBig();
  assert.equal(S.RETENTION.preds.max, 4550, '되돌리면 예전 한도'); assert.equal(SC2.keep, 3000); assert.equal(S.RETENTION.preds.bySrc.TEAM0, 400);
});

test('💽 백업: 큰 기록은 메모리에서 읽고 · 불러오면 큰 저장소로 · 키·비밀번호는 절대 안 들어감 · 5MB 셈에서 뺌', async () => {
  const S = await import('../../app/js/store.js');
  const { makeBackup, restoreBackup, BACKUP_APP } = await import('../../app/js/backup.js');
  lsData.clear(); S._resetBig();
  const f = fakeIDB();
  await S.ready({ factory: f, nav: null });
  S.save('settings', { claudeKey: 'sk-secret', bithumbKey: 'bk', bithumbSecret: 'bs', relayKey: 'rk', maxOpen: 3 });
  S.save('journal', [{ pnl: 1 }]);
  S.save('preds', rows(50)); S.save('meetings', [{ m: 1 }]);
  await S.flush();
  const b = makeBackup(S.backupLS());
  assert.equal(b.app, BACKUP_APP);
  assert.ok(b.data.preds && b.data.meetings && b.data.journal && b.data.settings);
  assert.equal(JSON.parse(b.data.preds).length, 50);
  assert.doesNotMatch(JSON.stringify(b), /sk-secret|"bs"|"rk"|bithumbSecret|relayKey/);
  // 폰 기록이 바뀐 뒤 백업으로 되돌리기 (예측이 커도 큰 저장소라 줄이지 않음)
  S.save('preds', rows(2)); S.remove('meetings');
  const huge = JSON.stringify(Array.from({ length: 4000 }, (_, i) => ({ src: 'TEAM', at: i, pad: 'z'.repeat(40) })));
  const r = restoreBackup({ ...b, data: { ...b.data, preds: huge } }, S.backupLS(), { quota: 2000, big: S.isBigKey });
  assert.equal(r.ok, true); assert.deepEqual(r.cut, {}); assert.deepEqual(r.failed, []);
  assert.equal(S.load('preds', []).length, 4000);
  assert.equal(S.load('meetings', []).length, 1);
  assert.equal(S.load('settings', {}).maxOpen, 3);
  assert.equal(S.load('settings', {}).claudeKey, 'sk-secret', '지금 폰의 키는 그대로');
  await S.flush();
  assert.equal(JSON.parse(f.store().get('preds')).length, 4000, '불러온 큰 기록이 큰 저장소에');
  assert.equal(lsData.get('pt.preds'), undefined, '폰 저장소엔 안 씀');
  assert.ok(!f.store().has('settings') && !f.store().has('journal'), '설정 · 거래 일지는 큰 저장소에 안 감');
  S._resetBig();
});

test('💽 큰 저장소에 못 쓰면 그 기록은 🔔 메모리에만 (storeIssue.memOnly) · 다음에 제대로 쓰면 지움', async () => {
  const S = await fresh();
  const ctl = {}; const f = fakeIDB(ctl);
  await S.ready({ factory: f, nav: null });
  ctl.failPut = k => k === 'console';
  S.save('console', [{ who: 'SYS', text: 'a', t: 1 }]);
  S.save('scene2', [[1]]);
  assert.equal(await S.flush(), false);
  assert.ok(S.storeIssue.memOnly.console && S.storeIssue.memOnly.scene2, '한 거래라 둘 다 못 씀');
  assert.deepEqual(S.memOnlyKeys().sort(), ['console', 'scene2']);
  assert.ok(S.storeUsage().mem.includes('console'));
  assert.equal(S.load('console', [])[0].text, 'a', '켜 둔 동안은 메모리 값');
  ctl.failPut = null;
  S.save('console', [{ who: 'SYS', text: 'b', t: 2 }]);
  assert.equal(await S.flush(), true);
  assert.deepEqual(S.memOnlyKeys(), []);
  assert.equal(JSON.parse(f.store().get('console'))[0].text, 'b');
  assert.deepEqual(JSON.parse(f.store().get('scene2')), [[1]], '못 쓴 기록도 다시 씀');
});

test('💽 큰 저장소의 예측이 깨져 읽히면 덮어쓰지 않고 사본을 남김 · 새로 시작하면 큰 저장소에 씀', async () => {
  const S = await fresh();
  const f = fakeIDB();
  await new Promise(ok => { const r = f.open('pt'); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = ok; });
  f.store().set('preds', '{"oops":1}');
  await S.ready({ factory: f, nav: null });
  assert.ok(S.storeIssue.bad.preds);
  assert.deepEqual(S.load('preds', []), []);
  S.save('preds', rows(1)); await S.flush();
  assert.equal(f.store().get('preds'), '{"oops":1}', '고칠 때까지 덮어쓰지 않음');
  await new Promise(r => setTimeout(r, 10));
  assert.equal(f.store().get('preds.bad'), '{"oops":1}'); assert.equal(S.storeIssue.bad.preds.kept, true);
  assert.equal(S.keepBadNow('preds'), true);
  assert.equal(S.retryBad('preds'), false, '다시 읽어도 깨짐');
  assert.equal(S.resetBad('preds', []), true);
  await S.flush();
  assert.equal(JSON.parse(f.store().get('preds')).length, 1);
});

test('💽 화면 · 서비스 워커 · README', () => {
  const main = readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /await S\.ready\(\);/, '엔진보다 먼저 큰 저장소를 읽음');
  assert.ok(main.indexOf('await S.ready()') < main.indexOf('new Engine('));
  assert.match(main, /makeBackup\(S\.backupLS\(\)\)/); assert.match(main, /restoreBackup\(obj, S\.backupLS\(\), \{ big: S\.isBigKey \}\)/);
  assert.match(main, /💽 큰 저장소 켜짐/); assert.match(main, /💽 큰 저장소를 못 써서 예전처럼/);
  const sw = readFileSync(new URL('../../app/sw.js', import.meta.url), 'utf8');
  assert.match(sw, /^const V = 'pt-v228.144';$/m); assert.ok(sw.includes("'js/idb.js'"));
  const rd = readFileSync(new URL('../../app/README.md', import.meta.url), 'utf8');
  assert.match(rd, /## 💽 v180 큰 저장소/);
});
