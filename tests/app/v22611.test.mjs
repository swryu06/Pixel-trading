// v226.11: 🆕 새 버전 알림 띠 (눌러야만 · 바쁘면 기다림 · 최대 대기 · 다시 켜진 뒤 알림) + 🧾 매매·회의 번호 (T-12 · M-5)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const U = await import('../../app/js/update.js');
const I = await import('../../app/js/shortid.js');
const B = await import('../../app/js/backup.js');
const N = await import('../../app/js/notify.js');
const read = p => fs.readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const ls = (o = {}) => { const m = new Map(Object.entries(o)); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), key: i => [...m.keys()][i], get length() { return m.size; }, m }; };

// ── 🆕 새 버전 알림 ─────────────────────────────
test('버전 읽기 · 숫자 순서 (v226.11 > v226.8)', () => {
  assert.equal(U.verOf("const V = 'pt-v226.17';"), 'v226.11');
  assert.equal(U.verOf('없음'), '');
  assert.ok(U.verCmp('pt-v226.17', 'pt-v226.17') > 0);
  assert.deepEqual(['pt-v226.17', 'pt-v226.17', 'pt-v226.17'].sort(U.verCmp).pop(), 'pt-v226.17');
});

test('바쁜가: 주문 · 주문 확인 · 회의 · 한가함', () => {
  const e = (o = {}) => ({ st: { orderIntents: [] }, broker: { busy: () => false }, closing: new Set(), sellBusy: new Set(), ...o });
  assert.equal(U.updBusy(e()), '');
  assert.equal(U.updBusy(e({ busy: true })), '회의');
  assert.equal(U.updBusy(e({ broker: { busy: () => true } })), '주문');
  assert.equal(U.updBusy(e({ closing: new Set(['x']) })), '주문');
  assert.equal(U.updBusy(e({ buyN: 1 })), '주문');
  assert.equal(U.updBusy(e({ st: { orderIntents: [{ id: 1 }] } })), '주문 확인');
  assert.equal(U.updBusy(e({ settling: true })), '주문 확인');
  assert.equal(U.updBusy({ get st() { throw new Error('x'); } }), '주문', '모르면 바쁜 것으로');
});

function rig(busy0 = '') {
  let t = 1e6, reloads = 0, busy = busy0;
  const timers = [], states = [];
  const engine = { get busy() { return busy === '회의'; }, broker: { busy: () => busy === '주문' }, st: {} };
  const store = ls();
  const up = U.makeUpdater({
    engine, ls: store, cur: () => 'v226.8', info: () => ({ run: true, sleep: false }), flush: () => Promise.resolve(),
    reload: () => { reloads++; }, onChange: s => states.push(s.state), now: () => t,
    setT: (f, ms) => { timers.push({ f, ms }); return timers.length; }, clearT: () => {},
  });
  const step = async (ms = 1000) => { t += ms; const x = timers.shift(); x?.f(); await new Promise(r => setImmediate(r)); };
  return { up, store, states, step, set: b => { busy = b; }, reloads: () => reloads, flushT: async () => { while (timers.length && timers[0].ms === 1500) timers.shift(); await new Promise(r => setImmediate(r)); } };
}

test('띠: 새 버전 찾으면 준비됨 · 같은 버전은 안 띄움 · 눌러야만 (저절로 새로고침 없음)', async () => {
  const r = rig();
  assert.equal(r.up.found('v226.8'), false, '지금 버전과 같으면 안 띄움');
  assert.equal(r.up.found('v226.11'), true);
  assert.equal(r.up.get().state, 'ready');
  assert.equal(r.up.found('v226.11'), false, '두 번 안 띄움');
  assert.equal(r.up.found('v226.8', true), true, 'force: 새 워커가 넘겨받음 → 같은 버전으로 읽혀도 띄움');
  assert.equal(r.reloads(), 0, '안 누르면 새로고침 없음');
  assert.match(U.bannerHtml({ state: 'ready', ver: 'v226.11' }), /🆕 v226\.11 준비됨.*지금 적용/);
});

test('한가하면 바로: 적용 요청을 남기고 새로고침', async () => {
  const r = rig();
  r.up.found('v226.11');
  assert.equal(r.up.apply(), 'now');
  await r.flushT();
  assert.equal(r.reloads(), 1);
  const q = JSON.parse(r.store.getItem(U.UPD.key));
  assert.equal(q.to, 'v226.11'); assert.equal(q.from, 'v226.8'); assert.equal(q.run, true);
});

test('바쁘면 기다림 → 끝나는 순간 새로고침 (주문 중엔 절대 안 함)', async () => {
  const r = rig('회의');
  r.up.found('v226.11');
  assert.equal(r.up.apply(), 'wait');
  assert.equal(r.up.get().state, 'wait'); assert.equal(r.up.get().why, '회의');
  assert.match(U.bannerHtml(r.up.get()), /회의 끝나면 적용할게요/);
  await r.step(); assert.equal(r.reloads(), 0);
  r.set('주문'); await r.step(); assert.equal(r.reloads(), 0, '주문 중'); assert.equal(r.up.get().why, '주문');
  assert.equal(r.up.apply(), 'wait', '또 눌러도 그대로');
  r.set(''); await r.step(); await r.flushT();
  assert.equal(r.reloads(), 1);
});

test('최대 대기: 계속 바쁘면 새로고침 안 하고 다시 누르게 · 요청도 지움', async () => {
  const r = rig('주문');
  r.up.found('v226.11'); r.up.apply();
  for (let i = 0; i < 700 && r.up.get().state === 'wait'; i++) await r.step(1000);
  assert.equal(r.up.get().state, 'busy');
  assert.equal(r.reloads(), 0);
  assert.equal(r.store.getItem(U.UPD.key), null);
  assert.match(U.bannerHtml(r.up.get()), /아직 주문 중이라 못 했어요.*다시/);
  r.set(''); assert.equal(r.up.apply(), 'now');
});

test('취소: 기다리던 것 접고 준비됨으로', async () => {
  const r = rig('회의');
  r.up.found('v226.11'); r.up.apply(); r.up.cancel();
  assert.equal(r.up.get().state, 'ready');
  r.set(''); await r.step(); assert.equal(r.reloads(), 0);
});

test('다시 켜진 뒤: 요청 꺼내기(한 번) · 적용됨 글 · 근무 이어서 · 오래된 요청은 버림', () => {
  const s = ls(), now = 5e9;
  U.reqSave(s, { to: 'v226.11', from: 'v226.8', run: true, sleep: true }, now);
  const q = U.reqTake(s, now + 5000);
  assert.deepEqual({ to: q.to, from: q.from, run: q.run, sleep: q.sleep }, { to: 'v226.11', from: 'v226.8', run: true, sleep: true });
  assert.equal(U.reqTake(s, now + 6000), null, '한 번만');
  assert.equal(U.doneText(q, 'v226.11'), '✓ v226.11 적용됨');
  assert.match(U.doneText(q, 'v226.8'), /아직 v226\.8 그대로/);
  assert.equal(U.resumeWant(q, false), true); assert.equal(U.resumeWant(q, true), false); assert.equal(U.resumeWant({ run: false }, false), false);
  U.reqSave(s, { to: 'v1', run: true }, now);
  assert.equal(U.reqTake(s, now + U.UPD.reqTtlMs + 1), null, '30분 넘은 요청');
});

test('연결: main.js 띠 · 10분 확인 · 화면 켜짐 · 근무 이어서 · sw.js · index · 백업 SKIP', () => {
  const m = read('app/js/main.js');
  assert.match(m, /setInterval\(\(\) => \{ if \(document\.visibilityState === 'visible'\) updCheck\(reg\); \}, UPD\.checkMs\)/);
  assert.match(m, /if \(hadCtrl\) swVer\(\)\.then\(v => \{ if \(v && verCmp\(v, curVer\) > 0 && upd\.found\(v\)\)/, 'controllerchange → 띠 (🔧 지금 코드보다 새 버전일 때만)');
  assert.doesNotMatch(m, /controllerchange[^\n]*location\.reload/, '저절로 새로고침 없음');
  assert.match(m, /resumeWant\(req, !!engine\.timer\)/);
  assert.match(m, /keepAwake\(\);\n\s+const once = /);
  assert.match(m, /const curVer = APP_V;/, '🔧 검사: 캐시 이름이 아니라 코드에 박은 버전');
  assert.equal(U.UPD.checkMs, 10 * 60e3);
  assert.match(read('app/index.html'), /<div id="upd" class="upd hide"/);
  const sw = read('app/sw.js');
  assert.match(sw, /'js\/update\.js'/); assert.match(sw, /'js\/shortid\.js'/);
  assert.match(sw, /self\.skipWaiting\(\)/);
  assert.ok(B.SKIP.has('updReq'));
  assert.match(read('app/README.md'), /v226\.11 새 버전 알림 \+ 매매·회의 번호/);
});

// ── 🧾 매매·회의 번호 ─────────────────────────────
function mem(seed = {}) {
  const m = new Map(Object.entries(seed)); let ro = false;
  I.sidReset();
  I.sidDeps({ load: k => (m.has(k) ? structuredClone(m.get(k)) : null), save: (k, v) => m.set(k, structuredClone(v)), ro: () => ro });
  return { m, ro: v => { ro = v; } };
}

test('번호: 늘기만 · 종류별 따로 · 저장됨 · 다시 켜도 이어서', () => {
  const s = mem();
  assert.equal(I.nextNo('t'), 1); assert.equal(I.nextNo('t'), 2); assert.equal(I.nextNo('m'), 1);
  assert.deepEqual(s.m.get('idSeq'), { t: 2, m: 1 });
  I.sidReset(); I.sidDeps({ load: k => structuredClone(s.m.get(k) ?? null), save: (k, v) => s.m.set(k, structuredClone(v)), ro: () => false });
  assert.equal(I.nextNo('t'), 3, '다시 켜도 이어서');
  assert.equal(I.nextNo('x'), 0);
  assert.equal(I.tTag(3), 'T-3'); assert.equal(I.mTag(7), 'M-7'); assert.equal(I.tTag(0), ''); assert.equal(I.tSuf({ no: 4 }), ' T-4'); assert.equal(I.tSuf({}), '');
});

test('번호: 이미 있으면 안 바꿈 · 보기만 창은 안 만듦', () => {
  const s = mem();
  const p = { no: 9 };
  assert.equal(I.ensureNo(p), 9); assert.equal(p.no, 9);
  s.ro(true);
  const q = {}; assert.equal(I.ensureNo(q), 0); assert.equal(q.no, undefined);
  assert.equal(s.m.get('idSeq'), undefined, '보기만 창은 번호 기록도 안 씀');
});

test('켤 때: 기록 속 가장 큰 번호 아래로 안 셈 · 예전 기록엔 오래된 것부터 번호만 (다른 칸·순서 그대로)', () => {
  const s = mem({ idSeq: { t: 2, m: 0 } });
  const trades = [{ at: '1', pct: 1 }, { at: '2', no: 40, pct: -1 }, { at: '3', pct: 2 }], positions = [{ id: 'a' }], meetings = [{ at: 1 }, { at: 2, no: 3 }];
  const before = JSON.stringify(trades.map(({ no, ...r }) => r));
  const got = I.sidInit({ trades, positions, meetings });
  assert.deepEqual(got, { t: 3, m: 1 });
  assert.deepEqual(trades.map(t => t.no), [41, 40, 42], '있던 40은 그대로 · 없는 것만 40 뒤로');
  assert.equal(positions[0].no, 43, '열린 보유는 거래 뒤');
  assert.deepEqual(meetings.map(x => x.no), [4, 3]);
  assert.equal(JSON.stringify(trades.map(({ no, ...r }) => r)), before, '다른 칸·순서 그대로');
  assert.equal(I.nextNo('t'), 44);
  assert.equal(I.sidInit({ trades, positions, meetings }).t, 0, '두 번째는 아무것도 안 붙임');
});

test('백업: 번호 기록이 들어가고 · 불러와도 지금 폰보다 작게 안 돌아감', () => {
  const a = ls({ 'pt.idSeq': JSON.stringify({ t: 50, m: 8 }), 'pt.journal': JSON.stringify([{ no: 50 }]) });
  const bk = B.makeBackup(a);
  assert.equal(JSON.parse(bk.data.idSeq).t, 50);
  const phone = ls({ 'pt.idSeq': JSON.stringify({ t: 70, m: 2 }) });
  const r = B.restoreBackup(bk, phone);
  assert.ok(r.ok);
  assert.deepEqual(JSON.parse(phone.getItem('pt.idSeq')), { t: 70, m: 8 }, '각각 큰 값');
  const fresh = ls(); B.restoreBackup(bk, fresh);
  assert.deepEqual(JSON.parse(fresh.getItem('pt.idSeq')), { t: 50, m: 8 }, '새 폰은 백업 값');
  assert.deepEqual(I.seqMerge({ t: 1, m: 9 }, { t: 5 }), { t: 5, m: 9 });
});

test('찾기: T-12 · t12 · M-5 · 숫자만', () => {
  const d = { trades: [{ no: 12, name: 'A' }], positions: [{ no: 13, name: 'B' }], meetings: [{ no: 12, name: 'M' }] };
  assert.deepEqual(I.parseSid('T-12'), { kind: 't', no: 12 }); assert.deepEqual(I.parseSid(' m 5 '), { kind: 'm', no: 5 }); assert.equal(I.parseSid('abc'), null);
  assert.deepEqual(I.sidFind('T-12', d).map(h => h.kind + h.x.name), ['tA']);
  assert.deepEqual(I.sidFind('t13', d).map(h => [h.x.name, !!h.open]), [['B', true]]);
  assert.deepEqual(I.sidFind('12', d).map(h => h.kind), ['t', 'm']);
  assert.deepEqual(I.sidFind('M-99', d), []);
  assert.equal(I.sidFind('??', d), null);
});

test('텔레그램: 매수·매도(손절) 글에 번호', () => {
  const b = N.buyText({ name: '비트코인', no: 12, cost: 50000, entry: 100, initStop: 99, target: 102, mode: 'live' });
  assert.match(b, /^🟢 매수 비트코인 T-12 50,000원/);
  const s = N.sellText({ name: '비트코인', no: 12, pct: -1.2, pnl: -600, why: '손절', holdMin: 7, mode: 'live' });
  assert.match(s, /^🔴 매도 비트코인 T-12 −1\.20%/); assert.match(s, /손절/);
  assert.doesNotMatch(N.buyText({ name: 'X', cost: 1 }), /T-/, '번호 없으면 예전 그대로');
  assert.match(read('app/js/notify.js'), /\.\.\.\(pos\?\.no \? \{ no: pos\.no \} : \{\}\), \.\.\.x \}/);
});

test('연결: 엔진 번호 · 거래·회의 기록 · 화면 · 노트 · 기록 탭 찾기', () => {
  const e = read('app/js/engine.js');
  assert.match(e, /save\(\) \{ this\.wallAttachAll\(\); this\.sidStamp\(\); S\.saveState/, '저장·텔레그램 전에 번호');
  assert.match(e, /pid: pos\.id, \.\.\.\(pos\.no \? \{ no: pos\.no \} : \{\}\), \.\.\.\(pos\.mno \? \{ mno: pos\.mno \} : \{\}\)/);
  assert.equal((e.match(/S\.append\('meetings', \{ at: Date\.now\(\), \.\.\./g) || []).length, 3, '회의 기록 3곳 번호 (회의 · 코드 점검 · 대기 작전 결재)');
  assert.match(e, /S\.append\('meetings', \{ at: Date\.now\(\), name: 'SIM 관문'/, '후보 없음(SIM 관문)은 회의가 아니라 번호 안 씀 (번호가 1분마다 늘지 않게)');
  assert.match(e, /📣 회의 시작 · 이유: \$\{why\} · 후보: [^\n]*🧾 \$\{mTag\(mno\)\}/);
  assert.match(e, /\$\{label\}: \$\{pos\.name\}\$\{this\.tno\(pos\)\}/);
  assert.match(read('app/js/engine-sell.js'), /\.\.\.\(t\.no \? \{ no: t\.no \} : \{\}\)/);
  const m = read('app/js/main.js');
  assert.match(m, /sidInit\(\{ trades:/);
  assert.match(m, /n\.sid \? `<p class="sid">🧾/);
  assert.match(m, /▶ \$\{esc\(m\.name \|\| '회의'\)\}\$\{sidHtml\(mTag\(m\.no\), esc\)\}/);
  assert.match(read('app/js/dash.js'), /<b>\$\{esc\(v\.name\)\}\$\{p\.no \? ` <small class="sid">\$\{tTag\(p\.no\)\}/);
  assert.match(read('app/index.html'), /id="sid-q" type="search"/);
  assert.match(read('app/style.css'), /\.sid\{font:400 11px\/1 ui-monospace/);
});
