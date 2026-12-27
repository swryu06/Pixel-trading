// 💽 v228.140 작은 저장소 줄이기: 큰 기록 → 큰 저장소 (복사 → 다시 읽어 확인 → 그때만 폰에서 지움) · 백업 사본도 큰 저장소 · 비상 줄이기 범위
//  node 엔 indexedDB 가 없어 v180 시험과 같은 가짜(필요한 만큼만)를 씀
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lsData = new Map();
globalThis.localStorage = {
  get length() { return lsData.size; }, key: i => [...lsData.keys()][i] ?? null,
  getItem: k => (lsData.has(k) ? lsData.get(k) : null), setItem: (k, v) => { lsData.set(k, String(v)); }, removeItem: k => { lsData.delete(k); },
};
function fakeIDB(ctl = {}) {
  const dbs = new Map(), tick = f => setTimeout(f, 0);
  return {
    ctl, store: (name = 'pt') => dbs.get(name)?.stores.get('kv'),
    open(name) {
      const r = { result: null, error: null };
      tick(() => {
        if (ctl.failOpen) { r.error = new Error('막힘'); r.onerror?.(); return; }
        const fresh = !dbs.has(name); if (fresh) dbs.set(name, { stores: new Map() });
        const d = dbs.get(name);
        r.result = {
          objectStoreNames: { contains: n => d.stores.has(n) }, createObjectStore: n => { d.stores.set(n, new Map()); }, close() {},
          transaction(st, mode) {
            const m = d.stores.get(st); if (!m) throw new Error('칸 없음');
            const t = { error: null }, ops = [], stage = new Map(m);
            const os = {
              get(k) { const q = {}; ops.push(() => { if (ctl.failGet?.(k)) throw new Error('읽기 막힘'); q.result = ctl.lie?.(k) ?? stage.get(k); q.onsuccess?.(); }); return q; },
              put(v, k) { ops.push(() => { if (ctl.failPut?.(k)) throw new Error('자리 없음'); stage.set(k, v); }); return {}; },
              delete(k) { ops.push(() => { stage.delete(k); }); return {}; },
            };
            tick(() => {
              try { for (const o of ops) o(); } catch (e) { t.error = e; t.onerror?.(); t.onabort?.(); return; }
              if (mode === 'readwrite') { m.clear(); for (const [k, v] of stage) m.set(k, v); }
              t.oncomplete?.();
            });
            t.objectStore = () => os; return t;
          },
        };
        if (fresh) r.onupgradeneeded?.(); r.onsuccess?.();
      });
      return r;
    },
  };
}
let n = 0;
const fresh = async (keep = false) => { if (!keep) lsData.clear(); return import('../../app/js/store.js?sm' + (++n)); };
const big = (rows, w = 1000) => JSON.stringify(Array.from({ length: rows }, (_, i) => ({ at: i, x: 'y'.repeat(w) })));
const SECRET = { bithumbKey: 'BK-SECRET-123', bithumbSecret: 'BS-SECRET-456', claudeKey: 'sk-ant-SECRET', relayKey: 'RELAY-PW-789', tgToken: 'TG-TOKEN-000', tgChat: 'CHAT-1' };

test('💽 켤 때 고정 목록(그림자 기록)과 큰 기록을 복사 → 다시 읽어 같으면 그때만 폰에서 지움 · 보유·설정·일지는 아무리 커도 그대로', async () => {
  const S = await fresh();
  assert.ok(S.MORE_KEYS.includes('holdBook') && S.IDB_KEYS.includes('holdBook'));
  for (const k of S.MORE_KEYS) assert.ok(S.GUARD_LABEL[k], k);
  lsData.set('pt.holdBook', JSON.stringify({ rows: [{ at: 1 }] }));
  lsData.set('pt.aicost', big(1100)); // 약 1.1MB → 옮길 큰 기록
  lsData.set('pt.rules', big(900));
  lsData.set('pt.state', JSON.stringify({ positions: [], pad: 'p'.repeat(300000) }));
  lsData.set('pt.settings', JSON.stringify({ maxOpen: 2, ...SECRET }));
  lsData.set('pt.journal', big(200));
  const before = S.storeUsage().pct; assert.ok(before > 35, `전 ${before}%`);
  const f = fakeIDB();
  const b = await S.ready({ factory: f, nav: null });
  assert.equal(b.mode, 'idb');
  assert.ok(b.moved.includes('holdBook') && b.moved.includes('aicost'));
  assert.equal(lsData.get('pt.holdBook'), undefined); assert.equal(lsData.get('pt.aicost'), undefined, '폰 자리 비움');
  for (const k of ['pt.state', 'pt.settings', 'pt.journal']) assert.ok(lsData.has(k), k + ' 그대로');
  assert.equal(f.store().get('aicost').length, big(1100).length, '같은 글 (길이)');
  assert.deepEqual(JSON.parse(f.store().get(S.SPILL.regKey)).sort(), S.spilledKeys().sort(), "옮긴 이름은 큰 저장소 '__more' 에");
  assert.ok(!lsData.has('pt.__more'), '이름 목록은 폰 저장소에 안 남김');
  // 동기 읽기 그대로 (메모리)
  assert.equal(S.load('aicost', []).length, 1100); assert.equal(S.load('holdBook', null).rows.length, 1);
  const after = S.storeUsage().pct; assert.ok(after < 40, `뒤 ${after}% (40% 밑)`);
  // 쓰기는 큰 저장소로 (모아서)
  S.save('aicost', [{ at: 5 }]); assert.equal(lsData.get('pt.aicost'), undefined); await S.flush();
  assert.equal(f.store().get('aicost'), '[{"at":5}]');
  // 다시 켜면: 폰엔 없어도 '__more' 를 읽어 바로 읽힘
  const S2 = await fresh(true);
  await S2.ready({ factory: f, nav: null });
  assert.ok(S2.IDB_KEYS.includes('aicost'), '다시 켜도 큰 저장소 기록');
  assert.deepEqual(S2.load('aicost', []), [{ at: 5 }], '켠 뒤 동기 읽기 그대로');
  assert.equal(S2.load('rules', []).length, 900);
});

test('💽 다시 읽은 값이 다르거나 못 쓰면 폰에서 안 지움 · 큰 저장소를 못 열면 예전대로 폰 저장소', async () => {
  let S = await fresh();
  lsData.set('pt.aicost', big(2000));
  const b = await S.ready({ factory: fakeIDB({ lie: k => (k === 'aicost' ? '[]' : undefined) }), nav: null });
  assert.equal(b.mode, 'ls', '다르게 읽힘 → 예전대로');
  assert.equal(lsData.get('pt.aicost').length, big(2000).length, '폰 기록 그대로');
  assert.ok(!S.IDB_KEYS.includes('aicost'), '이번에 고른 이름은 되돌림');
  assert.equal(S.load('aicost', []).length, 2000);
  S = await fresh();
  lsData.set('pt.aicost', big(2000)); lsData.set('pt.holdBook', '{"rows":[]}');
  const b2 = await S.ready({ factory: fakeIDB({ failOpen: true }), nav: null });
  assert.equal(b2.mode, 'ls');
  assert.equal(S.load('aicost', []).length, 2000); assert.deepEqual(S.load('holdBook', null), { rows: [] });
  S.save('holdBook', { rows: [1] }); assert.equal(lsData.get('pt.holdBook'), '{"rows":[1]}', '폰 저장소에 씀');
});

test('🧺 켜 둔 동안 옮기기 (spill): 복사 → 확인 → 지움 · 그사이 쓴 값 · 못 쓰면 되돌림', async () => {
  const S = await fresh();
  const f = fakeIDB();
  await S.ready({ factory: f, nav: null });
  assert.equal((await S.spill()).skip, 'none', '여유 있으면 안 옮김');
  lsData.set('pt.mixaSt', big(2000));
  const p = S.spill();
  S.save('mixaSt', [{ at: 9 }]); // 옮기는 사이에 저장 → 메모리(큰 저장소 쪽)
  const r = await p;
  assert.deepEqual(r.moved, ['mixaSt']);
  assert.equal(lsData.get('pt.mixaSt'), undefined);
  assert.deepEqual(S.load('mixaSt', []), [{ at: 9 }]);
  await S.flush(); assert.equal(f.store().get('mixaSt'), '[{"at":9}]');
  // 못 씀 → 되돌림 (폰 기록 그대로 · 큰 저장소 이름 아님)
  f.ctl.failPut = k => k === 'ubSt';
  lsData.set('pt.ubSt', big(2000));
  const r2 = await S.spill();
  assert.deepEqual(r2.bad, ['ubSt']); assert.ok(!S.IDB_KEYS.includes('ubSt'));
  assert.equal(lsData.get('pt.ubSt').length, big(2000).length);
  assert.equal(S.load('ubSt', []).length, 2000);
  f.ctl.failPut = null;
  // 고르는 규칙: 보유·설정·일지·키·서버 표시·직접 읽는 기록은 절대 안 고름
  for (const k of ['state', 'settings', 'journal', 'run', 'talkMem', 'sosLog', 'srvPos', 'tgSent', 'deskSt', 'relayKey', 'pending']) assert.equal(S.spillOk(k), false, k);
  const pick = S.spillPick({ total: 3e6, quota: 5 * 1048576, keys: [{ k: 'settings', bytes: 2e6 }, { k: 'aicost', bytes: 6e5 }, { k: 'tiny', bytes: 100 }] }, { has: () => false, raw: () => '[]' });
  assert.deepEqual(pick, ['aicost']);
});

test('💾 백업·내보내기: 옮긴 기록도 들어감 · 키·서버 비밀번호·텔레그램 토큰은 절대 안 들어감 · 되돌리기도 큰 저장소로', async () => {
  const S = await fresh();
  const B = await import('../../app/js/backup.js');
  lsData.set('pt.settings', JSON.stringify({ maxOpen: 2, ...SECRET }));
  lsData.set('pt.holdBook', '{"rows":[{"at":1}]}'); lsData.set('pt.aicost', big(2000));
  const f = fakeIDB();
  await S.ready({ factory: f, nav: null });
  assert.ok(S.isBigKey('aicost') && S.isBigKey('holdBook'));
  const bk = B.makeBackup(S.backupLS());
  assert.ok(bk.data.holdBook && bk.data.aicost, '옮긴 기록 포함');
  const raw = JSON.stringify(bk);
  for (const v of Object.values(SECRET)) assert.ok(!raw.includes(v), '비밀 값 없음: ' + v);
  for (const k of B.SECRET_KEYS) assert.ok(!(k in JSON.parse(bk.data.settings)), k);
  assert.ok(!raw.includes('__more') && !raw.includes('__bak'), '큰 저장소 안 표시·사본은 안 넣음');
  // 되돌리기: 옮긴 기록은 큰 저장소로 (폰 저장소엔 안 씀)
  const obj = JSON.parse(raw); obj.data.holdBook = '{"rows":[{"at":2}]}';
  const r = B.restoreBackup(obj, S.backupLS(), { big: S.isBigKey });
  assert.ok(r.ok);
  assert.deepEqual(S.load('holdBook', null), { rows: [{ at: 2 }] }); assert.equal(lsData.get('pt.holdBook'), undefined);
  await S.flush(); assert.equal(f.store().get('holdBook'), '{"rows":[{"at":2}]}');
  assert.ok(lsData.get('pt.settings').includes('BK-SECRET-123'), '이 폰의 키는 그대로');
});

// ── 🗂 소율 (labsy 는 기본 store.js 를 씀 → 마지막에 그 store 를 켬)
const S0 = await import('../../app/js/store.js');
const SY = await import('../../app/js/labsy.js');
const LD = await import('../../app/js/labdet.js');
const now = Date.parse('2026-12-20T00:00:00Z');
const rows = k => Array.from({ length: k }, (_, i) => ({ at: now - 100 * 864e5 + i * 1000, ret: 1 }));

test('💥 큰 저장소도 못 쓰면: 폰 90%↑ 일 때만 화면용 기록 오래된 줄만 조금 · 설정·보유·일지·증명은 안 건드림', async () => {
  lsData.clear();
  assert.equal(S0.bigOn(), false);
  for (const k of ['meetings', 'console', 'asks', 'deskLockLog', 'dupWaitLog']) S0.save(k, rows(500));
  S0.save('journal', rows(500)); S0.save('settings', { maxOpen: 2 }); S0.saveState({ positions: [{ market: 'KRW-BTC' }], pending: { m: 'KRW-ETH' } });
  const eng = { cfg: { labSy: 'on' } };
  const r0 = await SY.syStore(eng, { now, use: () => ({ ls: 85, idb: 0, hi: 85 }), bak: async () => null });
  assert.equal(r0.acted, 0); assert.match(r0.why, /백업 사본을 못 만들어/); assert.equal(S0.load('meetings', []).length, 500, '90% 밑이면 안 줄임');
  const r = await SY.syStore(eng, { now, use: () => ({ ls: 95, idb: 0, hi: 95 }), bak: async () => null });
  assert.equal(r.emerg, 1); assert.equal(r.bk, 'none'); assert.equal(r.acted, 1);
  assert.equal(S0.load('meetings', []).length, 400, '오래된 20%만');
  assert.equal(S0.load('meetings', [])[0].at, rows(500)[100].at, '가장 오래된 줄부터');
  for (const [k] of r.by) assert.ok(SY.SY_EMERG.includes(k), k);
  assert.equal(S0.load('journal', []).length, 500); assert.equal(S0.load('deskLockLog', []).length, 500); assert.equal(S0.load('dupWaitLog', []).length, 500, '증명 기록 그대로');
  assert.equal(S0.load('settings', {}).maxOpen, 2); assert.equal(S0.state().positions.length, 1); assert.equal(S0.state().pending.m, 'KRW-ETH');
  for (const k of ['state', 'settings', 'journal', 'preds', 'posLock']) assert.ok(!SY.SY_EMERG.includes(k), k);
  assert.deepEqual(SY.syEmerg(rows(40), 'meetings').cut, 0, '50줄 밑은 안 지움');
});

test('🗂 소율 줄이기 전 사본은 큰 저장소 (폰 저장소엔 안 씀) · 💽 백업 사본: 큰 저장소 · 폰이 넘으면 먼저 옮김 · 카드 표 8개', async () => {
  lsData.clear();
  const f = fakeIDB();
  await S0.ready({ factory: f, nav: null });
  assert.ok(S0.bigOn());
  S0.save('meetings', rows(420)); S0.save('labSySt', null); S0.save('labSyArc', null);
  const lsKeys0 = new Set(lsData.keys());
  const eng = { cfg: { labSy: 'on' } };
  const r = await SY.syStore(eng, { now, use: () => ({ ls: 20, idb: 80, hi: 80 }), bak: async () => null, logs: [{ k: 'meetings', days: 30 }] });
  assert.equal(r.bk, 'idb'); assert.equal(r.acted, 1); assert.equal(S0.load('meetings', []).length, 300);
  const copy = JSON.parse(f.store().get('__bak:sy'));
  assert.equal(JSON.parse(copy.data.meetings).length, 420, '줄이기 전 기록 그대로 큰 저장소에');
  assert.ok(![...lsData.keys()].some(k => !lsKeys0.has(k) && /bak/i.test(k)), '폰 저장소에 사본 없음');
  // 폰 저장소가 넘으면: 줄이기 전에 먼저 큰 저장소로 옮김 → 내려가면 안 줄임
  lsData.set('pt.yjbSt', big(3800));
  let calls = 0; const use = () => { calls++; return SY.syUse(); };
  const u0 = SY.syUse(); assert.ok(u0.ls > SY.SY.hi, `폰 ${u0.ls}%`); assert.equal(u0.top[0][0], 'yjbSt'); assert.ok(u0.top.length <= 8 && u0.top[0][1] > 3500);
  const r2 = await SY.syStore(eng, { now, use, bak: async () => null });
  assert.deepEqual(r2.mv, ['yjbSt']); assert.equal(r2.acted, 0); assert.ok(r2.after.ls < 40, `뒤 ${r2.after.ls}%`);
  assert.equal(lsData.get('pt.yjbSt'), undefined);
  // syTick → 카드 (서버 → 폰 다듬기 지나도)
  S0.save('labSySt', null); S0.save('meetings', rows(420));
  await SY.syTick(eng, { now, use: () => ({ ls: 20, idb: 80, hi: 80, top: [['journal', 900], ['state', 40]] }), send: () => {}, bak: async () => null, rows: [], sp: { f: {}, keep: {}, prev: {} } });
  const v = SY.syLoad(); assert.equal(v.act.bk, 'idb');
  const d = LD.ldIn(JSON.parse(JSON.stringify(LD.ldOut({ labSy: 'on' }, { now, trades: [] }))));
  assert.equal(d.cfg.act.bk, 'idb');
  const h = LD.ldHtml('cfg', d, s => String(s), now);
  assert.match(h, /💽 백업 사본: 큰 저장소/);
  const h2 = LD.ldHtml('cfg', { cfg: { on: 1, last: now, use: [77, 1, now], top: [['journal', 900], ['aicost', 600]], act: null } }, s => String(s), now);
  assert.match(h2, /폰 77% · 큰 저장소 1%/); assert.match(h2, /journal 900KB/); assert.match(h2, /aicost 600KB/);
});

test('📏 크기 재기 도구 · README', () => {
  const src = readFileSync(new URL('../../scripts/store-size.mjs', import.meta.url), 'utf8');
  assert.match(src, /--dump/); assert.match(src, /MORE_KEYS/);
  const rd = readFileSync(new URL('../../app/README.md', import.meta.url), 'utf8');
  assert.match(rd, /## v228\.\d+ 💽 작은 저장소 줄이기/);
});

test('🔧 검토: 옮긴 장부({ v, rows })는 합칠 때 안쪽 줄도 합침 (큰 저장소를 못 연 날 쓴 몇 줄이 장부를 통째로 덮지 않음) · 다른 묶음은 예전대로', async () => {
  const S = await fresh();
  const idb = JSON.stringify({ v: 1, rows: [{ at: 1, m: 'A' }, { at: 2, m: 'B' }] }), ls = JSON.stringify({ v: 1, rows: [{ at: 3, m: 'C' }] });
  assert.deepEqual(JSON.parse(S.mergeRaw('holdBook', idb, ls)).rows.map(r => r.m), ['A', 'B', 'C']);
  const x = JSON.parse(S.mergeRaw('exitxLog', JSON.stringify({ h: { rows: [{ at: 1, m: 'A' }], pend: [] }, l: { rows: [], nob: 2 } }), JSON.stringify({ h: { rows: [{ at: 2, m: 'B' }], pend: [] }, l: { rows: [], nob: 0 } })));
  assert.equal(x.h.rows.length, 2, '안쪽 줄도 합침');
  assert.equal(S.mergeRaw('holdBook', idb, idb), idb, '같으면 그대로');
  assert.deepEqual(JSON.parse(S.mergeRaw('simcal', JSON.stringify({ rows: [1, 2] }), JSON.stringify({ rows: [3] }))).rows, [3], '예전 기록은 예전대로 (칸 통째)');
});

test('🔧 검토: 켜 둔 동안 더 옮기는 건 쌓이는 목록만 (상태 묶음은 아무리 커도 폰 저장소 그대로)', async () => {
  const S = await fresh();
  lsData.set('pt.fooSt', JSON.stringify({ ph: 'live', pad: 'p'.repeat(1200000) }));
  lsData.set('pt.fooLog', big(1100));
  const pick = S.spillPick(S.storeUsage());
  assert.ok(pick.includes('fooLog'));
  assert.ok(!pick.includes('fooSt'), '상태 묶음은 안 옮김');
});

test("🔧 검토: 켤 때 '__more' 를 못 읽으면 더 옮기지 않고 명부도 다시 안 씀 (지난번에 옮긴 이름을 잃지 않음)", async () => {
  const S = await fresh();
  lsData.set('pt.aicost', big(2000));
  const f = fakeIDB();
  await S.ready({ factory: f, nav: null });
  assert.ok(S.spilledKeys().includes('aicost')); assert.ok(!lsData.has('pt.aicost'));
  const reg = f.store().get(S.SPILL.regKey);
  lsData.set('pt.rules', big(2000)); // 다음 켜기에 옮길 만한 기록
  f.ctl.failGet = k => k === S.SPILL.regKey;
  const S2 = await fresh(true);
  await S2.ready({ factory: f, nav: null });
  f.ctl.failGet = null;
  assert.ok(!S2.IDB_KEYS.includes('rules'), '이번엔 안 고름');
  assert.ok(lsData.has('pt.rules'), '폰 저장소 그대로');
  assert.equal((await S2.spill()).skip, 'reg');
  S2.save('meetings', [{ at: 1 }]); await S2.flush();
  assert.equal(f.store().get(S2.SPILL.regKey), reg, '명부 그대로');
  S2._resetBig();
});
