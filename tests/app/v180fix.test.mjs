// 🔧 v180 검사 결과 반영: 큰 저장소 끊김 다시 열기 · 창 여럿 · 줄 이름표로 합치기 · 폰 저장소로 켠 동안 증명 쉼 · 닫힐 때 바로 확정 ·
//  토너먼트 🎯 관문에 막힌 동안 시험 기간 안 셈 · 합의 한 줄은 증명 뒤만 · 의견 갈림 조심은 손해 묶음만 · 순위는 회의 줄 전부로
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lsData = new Map();
globalThis.localStorage = {
  get length() { return lsData.size; }, key: i => [...lsData.keys()][i] ?? null,
  getItem: k => (lsData.has(k) ? lsData.get(k) : null), setItem: (k, v) => { lsData.set(k, String(v)); }, removeItem: k => { lsData.delete(k); },
};
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

// 가짜 indexedDB (v180a 와 같은 모양) + 연결 죽이기(kill: 옛 연결은 transaction 이 던짐) · 확정(commit) 세기 · 느린 읽기
function fakeIDB(ctl = {}) {
  const dbs = new Map(), conns = [];
  const tick = f => setTimeout(f, 0);
  ctl.commits = 0;
  const factory = {
    ctl, store: (name = 'pt') => dbs.get(name)?.stores.get('kv'),
    kill() { for (const c of conns) c.dead = true; },
    open(name) {
      const r = { result: null, error: null };
      tick(() => {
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
            const t = { error: null, commit: () => { ctl.commits++; } }, ops = [], stage = new Map(m);
            const os = {
              get(k) { const q = {}; ops.push(() => { q.result = stage.get(k); q.onsuccess?.(); }); return q; },
              put(v, k) { ops.push(() => { stage.set(k, v); }); return {}; },
              delete(k) { ops.push(() => { stage.delete(k); }); return {}; },
            };
            const run = () => {
              try { for (const o of ops) o(); } catch (e) { t.error = e; t.onerror?.(); t.onabort?.(); return; }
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
// 가짜 navigator.locks (같은 이름은 하나만)
const locks = () => { const held = new Set(); return { request(name, opt, cb) { if (held.has(name)) return Promise.resolve(cb(null)); held.add(name); return Promise.resolve(cb({ name })).finally(() => held.delete(name)); } }; };
let n = 0;
const fresh = async (clear = true) => { if (clear) lsData.clear(); return import('../../app/js/store.js?v180fix' + (++n)); };
const rows = k => Array.from({ length: k }, (_, i) => ({ src: 'TEAM', at: 'T' + i, market: 'KRW-BTC', xr: null }));

test('🔧 큰 저장소 연결이 끊기면 다시 열어 씀 (아이폰이 뒤에 있던 앱의 연결을 끊음) · 못 열면 폰 저장소에 남겨 다음에 합침', async () => {
  let S = await fresh();
  const f = fakeIDB();
  await S.ready({ factory: f, nav: null });
  S.save('preds', rows(1)); assert.equal(await S.flush(), true);
  f.kill(); // 옛 연결 죽음 · 새로 열기는 됨
  S.save('preds', rows(2));
  assert.equal(await S.flush(), true, '다시 열어서 씀');
  assert.equal(JSON.parse(f.store().get('preds')).length, 2);
  assert.deepEqual(S.memOnlyKeys(), []);
  // 다시 열기도 안 됨 → 🔔 + 폰 저장소에 남김
  f.kill(); f.ctl.failOpen = true;
  S.save('preds', rows(3));
  assert.equal(await S.flush(), false);
  assert.ok(S.storeIssue.memOnly.preds);
  assert.equal(JSON.parse(lsData.get('pt.preds')).length, 3, '폰 저장소에 남김 (앱을 다시 켜도 남음)');
  // 다음에 켜면 합침 (같은 줄은 폰 것 · 새 줄 붙임)
  f.ctl.failOpen = false;
  S = await fresh(false);
  await S.ready({ factory: f, nav: null });
  assert.equal(S.load('preds', []).length, 3); assert.equal(lsData.get('pt.preds'), undefined);
  // 켜 둔 동안 큰 저장소가 돌아오면 폰 저장소 사본은 지움 (옛 사본이 다음에 이기지 않게)
  f.kill(); f.ctl.failOpen = true; S.save('preds', rows(4)); await S.flush();
  assert.ok(lsData.has('pt.preds'));
  f.ctl.failOpen = false; S.save('preds', rows(5));
  assert.equal(await S.flush(), true);
  assert.equal(lsData.get('pt.preds'), undefined); assert.equal(JSON.parse(f.store().get('preds')).length, 5);
  // onclose 알림 → 버리고 다음 쓰기에 다시 엶
  S._resetBig();
});

test('🔧 닫힐 때(pagehide)는 바로 확정 (commit) · 회의 예측 줄은 모으자마자 씀', async () => {
  const S = await fresh();
  const f = fakeIDB();
  await S.ready({ factory: f, nav: null });
  S.save('themeLog', [{ a: 1 }]);
  await S.flush(true);
  assert.ok(f.ctl.commits >= 1, 'commit 불림');
  assert.match(read('app/js/store.js'), /const hide = \(\) => \{ flush\(true\); \}/);
  assert.match(read('app/js/idb.js'), /if \(commit\) t\.commit\?\.\(\)/);
  assert.match(read('app/js/journal.js'), /appendMany\('preds', rows, noName\); flush\(\)\.catch/);
  S._resetBig();
});

test('🔧 창이 여럿이면 하나만 큰 저장소 주인 · 다른 창은 읽기만 (서로 줄을 지우지 않음) · 증명 쉼', async () => {
  lsData.clear();
  const f = fakeIDB(), nav = { locks: locks() };
  await seed(f); f.store().set('preds', JSON.stringify(rows(1)));
  const A = await fresh(false), B = await fresh(false);
  await A.ready({ factory: f, nav }); await B.ready({ factory: f, nav });
  assert.equal(A.bigMode(), 'idb'); assert.equal(A.storeUsage().big.ro, false);
  assert.equal(B.storeUsage().big.ro, true); assert.equal(B.storeIssue.bigHold, 'ro');
  A.save('preds', [...rows(1), { src: 'TEAM', at: 'A', market: 'X' }]); await A.flush();
  B.save('preds', [...rows(1), { src: 'TEAM', at: 'B', market: 'X' }]);
  assert.equal(await B.flush(), false, '읽기만 하는 창은 안 씀');
  assert.deepEqual(JSON.parse(f.store().get('preds')).map(r => r.at), ['T0', 'A'], '주인 창 줄이 안 지워짐');
  assert.match(read('app/js/main.js'), /다른 창에서 켜져 있어요/);
  A._resetBig(); B._resetBig();
});

test('🔧 합치기는 줄 이름표로 (같은 줄은 폰 것 · 두 번 안 들어감) · 하루 요약은 날짜로 · 폰 저장소로 쓰는 동안 지운 기록은 큰 저장소에서도 지움', async () => {
  const S = await fresh();
  const a = [{ src: 'TEAM', at: '1', market: 'X', xr: null }, { src: 'TEAM', at: '2', market: 'X', xr: null }];
  const b = [{ src: 'TEAM', at: '1', market: 'X', xr: 0.3 }, { src: 'TEAM', at: '3', market: 'X', xr: null }];
  assert.deepEqual(JSON.parse(S.mergeRaw('preds', JSON.stringify(a), JSON.stringify(b))).map(r => [r.at, r.xr]), [['1', 0.3], ['2', null], ['3', null]]);
  assert.deepEqual(JSON.parse(S.mergeRaw('scoreDaily', '[{"d":"2026-12-01","r":{"a":1}}]', '[{"d":"2026-12-01","r":{"a":2}},{"d":"2026-12-02","r":{}}]')).map(x => x.r.a ?? 0), [2, 0]);
  assert.equal(S.mergeRaw('preds', JSON.stringify(a), JSON.stringify(a)), JSON.stringify(a));
  // 폰 저장소로 켠 동안 지운 큰 기록 → 다음에 큰 저장소가 열리면 거기서도 지움 (옛 값이 되살아나지 않게)
  const f = fakeIDB(); await seed(f); f.store().set('evDaily', '[{"d":"2026-12-01","r":{}}]');
  f.ctl.failOpen = true;
  await S.ready({ factory: f, nav: null });
  assert.equal(S.bigMode(), 'ls');
  S.remove('evDaily');
  assert.deepEqual(JSON.parse(lsData.get('pt.idbGone')), ['evDaily']);
  f.ctl.failOpen = false;
  const S2 = await fresh(false);
  await S2.ready({ factory: f, nav: null });
  assert.equal(f.store().has('evDaily'), false); assert.deepEqual(S2.load('evDaily', []), []);
  assert.equal(lsData.get('pt.idbGone'), undefined);
  S2._resetBig();
});

test('🔧 처음 옮기다 시간이 넘으면 방금 큰 저장소에 쓴 것을 되돌림 (다음에 두 번 합쳐지지 않게)', async () => {
  const S = await fresh();
  lsData.set('pt.preds', JSON.stringify(rows(2)));
  const f = fakeIDB(); await seed(f);
  f.ctl.slowRead = 60; // 다시 읽어 맞춰 보는 사이 시간 초과
  const b = await S.ready({ factory: f, nav: null, timeoutMs: 100 });
  assert.equal(b.mode, 'ls');
  await new Promise(r => setTimeout(r, 250));
  assert.equal(f.store().has('preds'), false, '되돌림');
  assert.equal(JSON.parse(lsData.get('pt.preds')).length, 2, '폰 저장소 그대로');
  // 폰 저장소로 쓰는 동안 채점 → 다음에 켜면 한 번만 (채점한 값)
  const L = S.load('preds', []); L[0].xr = 0.5; S.save('preds', L);
  f.ctl.slowRead = 0;
  const S2 = await fresh(false);
  await S2.ready({ factory: f, nav: null });
  const P = S2.load('preds', []);
  assert.equal(P.length, 2); assert.equal(P[0].xr, 0.5);
  S2._resetBig();
});

test('🔧 큰 저장소를 쓰던 폰이 폰 저장소로 켜지면 증명 날짜 닫기를 쉼 (일부 기록으로 닫지 않게) · 💽 알림', async () => {
  const S = await import('../../app/js/store.js');
  const SB = await import('../../app/js/scorebar.js');
  const EG = await import('../../app/js/evgate.js');
  const TN = await import('../../app/js/tourney.js');
  const HG = await import('../../app/js/hourgate.js');
  const MK = await import('../../app/js/maker.js');
  lsData.clear(); S._resetBig();
  await S.ready({ factory: fakeIDB(), nav: null });
  assert.equal(lsData.get('pt.idbUsed'), '1'); assert.equal(S.storeIssue.bigHold, '');
  S._resetBig();
  await S.ready({ factory: fakeIDB({ failOpen: true }), nav: null });
  assert.equal(S.bigMode(), 'ls'); assert.equal(S.storeIssue.bigHold, 'ls');
  const now = Date.parse('2026-12-20T12:00:00+09:00');
  assert.equal(SB.barTick({}, now), null); assert.equal(EG.evTick({}, now), null); assert.equal(TN.tnTick({}, now), null);
  assert.equal(HG.hourTick({}, now), null); assert.equal(MK.makerTick({}, now), null);
  assert.equal(S.load('scoreBar', null), null, '상태도 안 바뀜');
  assert.match(S.storeUsage().big.hold, /ls/);
  assert.match(read('app/js/main.js'), /증명 날짜 닫기는 쉬어요/);
  assert.match(read('app/js/engine.js'), /S\.storeIssue\.bigHold && !this\.bigHoldSaid/);
  // 처음부터 큰 저장소를 못 쓰던 폰은 예전대로 (쉬지 않음)
  lsData.clear(); S._resetBig();
  await S.ready({ factory: fakeIDB({ failOpen: true }), nav: null });
  assert.equal(S.storeIssue.bigHold, '');
  S._resetBig(); lsData.clear();
});

test('🔧 백업 불러온 뒤 큰 저장소에 못 쓰면 다시 시작하지 않음', () => {
  const m = read('app/js/main.js');
  assert.match(m, /let ok = false; try \{ ok = await S\.flush\(\); \}/);
  assert.match(m, /if \(!ok\) \{ bkMsg\('💽 큰 저장소에 못 썼어요 · 다시 시도/);
});

test('🔧 🏆 🎯 관문이 열려 토너먼트가 막힌 동안은 시험 기간을 안 셈 → 풀리면 ×0.5 · 5일부터 다시', async () => {
  const S = await import('../../app/js/store.js');
  const T = await import('../../app/js/tourney.js');
  const E = await import('../../app/js/evgate.js');
  lsData.clear(); S._resetBig();
  const now = Date.parse('2026-12-20T12:00:00+09:00');
  S.save(T.STATE_KEY, { g: { open: true, full: false, mode: 'auto', w: 'cons', from: '2026-12-10', at: now }, last: '2026-12-19', chk: '2026-12-20', v: 1 });
  S.save(E.STATE_KEY, { g: { open: true, mode: 'auto', th: 0.1 } });
  const eng = { cfg: {} };
  T.tnTick({}, now, { list: [] });
  assert.equal(T.tnState().g.blk, 1, '막힘 표시');
  // 6일 지남 → 시험 기간 끝 (막힌 동안이라 실제론 안 들임)
  const st = T.tnState(); st.g.full = true; S.save(T.STATE_KEY, st);
  // tnStep 도 막힌 동안엔 full·probation 을 안 정함
  assert.equal(T.tnStep({ ...st.g, seen: null }, [{ d: '2026-12-19', r: { p: {}, a: {} } }], now).change?.kind === 'full', false);
  S.save(E.STATE_KEY, { g: { open: false } }); // 🎯 관문 닫힘
  assert.equal(T.methods.pickSizeX.call(eng), 0.5, '다음 틱 전에도 ×0.5');
  T.tnTick({}, now + 600e3, { list: [] });
  const g = T.tnState().g;
  assert.equal(g.blk, undefined); assert.equal(g.full, false); assert.equal(g.from, '2026-12-19', '시험 기간·20일 시험 다시');
  assert.equal(T.methods.pickSizeX.call(eng), 0.5);
  lsData.clear();
});

test('🔧 🤝 합의 한 줄: 🤝 합의 투표가 토너먼트에서 증명돼 실전일 때만 도현·승우에게', async () => {
  const S = await import('../../app/js/store.js');
  const T = await import('../../app/js/tourney.js');
  lsData.clear();
  const on = cfg => T.methods.cnPromptOn.call({ cfg });
  assert.equal(on({}), false, '증명 전');
  S.save(T.STATE_KEY, { g: { open: true, mode: 'auto', w: 'cons', full: true } });
  assert.equal(on({}), true); assert.equal(on({ tourney: 'shadow' }), false); assert.equal(on({ tourney: 'off' }), false);
  S.save(T.STATE_KEY, { g: { open: true, mode: 'auto', w: 'hedge', full: true } });
  assert.equal(on({}), false, '다른 선수 우승');
  S.save(T.STATE_KEY, { g: { open: true, mode: 'auto', w: 'cons', full: true, blk: 1 } });
  assert.equal(on({}), false, '🎯 관문에 막힘');
  assert.match(read('app/js/agents.js'), /const cnTag = l => \(!l \? '' : cn0\.raw \? `\$\{l\} \(임시 · 배운 무게 없음 · 참고만\)` : .*ctx\.cnPrompt\?\.\(\).* \? l : `\$\{l\} \(참고용 · 아직 증명 전 — 토론·데이터가 우선\)`\);/); assert.match(read('app/js/agents.js'), /const cnP = cnTag\(cnL\)/); // 🤝 합의 항상: 증명 전·임시는 꼬리표 · 🔓 v228.x cnTag 로 묶음 (바탕 숨긴 줄·전체 줄 같은 꼬리표)
  lsData.clear();
});

test('🔧 🤝 의견 갈림 조심: 갈림 높은 묶음 자체가 손해일 때만 켬 · 크기는 기준 넘은 보통 회의 매수만', async () => {
  const C = await import('../../app/js/consensus.js');
  const dN = k => new Date(Date.parse('2026-11-01T00:00:00Z') + k * 86400e3).toISOString().slice(0, 10);
  const c4 = (n, m) => [n, +(n * m).toFixed(4), +(n * (m * m + 0.04)).toFixed(4), 0];
  const mk = hi => Array.from({ length: 24 }, (_, k) => ({ d: dN(k), r: { sp: { hi: c4(2, hi + (k % 3) * 0.05), lo: c4(2, hi + 0.5) } } }));
  assert.equal(C.splitProof(mk(-0.4)).ok, true, '손해 묶음');
  const P = C.splitProof(mk(0.2));
  assert.ok(P.m < 0 && P.t <= -P.crit, '차이는 확실'); assert.equal(P.ok, false, '갈림 높은 묶음도 + 면 안 켬 (버는 거래를 안 줄임)');
});

test('🔧 🏆 순위는 회의 줄 전부로 (결과가 아직 없는 줄도) · 오래 꺼졌다 켜지면 반쪽 날을 안 닫음', async () => {
  const T = await import('../../app/js/tourney.js');
  const at = 'M1', row = (m, y, ev) => ({ t: 1, m, at, y, ev, pass: false, cn: null, cnK: null, cnD: null, hs: 0, v: [] });
  // A(기대 0.5 · 결과 없음) · B(0.4) · C(0.3): 실전은 A·B 를 고름 → C 는 안 들어감
  const R = T.summarizeDay([row('A', null, 0.5), row('B', 0.2, 0.4), row('C', -0.3, 0.3)]);
  assert.deepEqual(R.p.topk.slice(0, 2), [1, 0.2]);
  assert.match(read('app/js/tourney.js'), /const lo0 = dayStart\(kstDay\(now - TN\.rowDays \* 86400e3\)\)/);
  assert.match(read('app/js/tourney.js'), /if \(typeof st\.last === 'string' && st\.last < kstDay\(lo0\)\) st\.last = kstDay\(lo0\);/);
});

test('🔧 README · 서비스 워커', () => {
  const rd = read('app/README.md');
  assert.match(rd, /v180 검사/);
  assert.match(read('app/sw.js'), /^const V = 'pt-v228.199';$/m);
});

test('🤝 합의 항상 승우에게: README 한 단락 · 꼬리표 두 개', () => {
  const md = read('app/README.md');
  assert.match(md, /## 🤝 합의 항상 승우에게/); assert.ok(md.indexOf('## 🤝 합의 항상 승우에게') < md.indexOf('## ⚡ v197'));
  assert.match(md, /참고용 · 아직 증명 전 — 토론·데이터가 우선/); assert.match(md, /임시 · 배운 무게 없음 · 참고만/);
});
