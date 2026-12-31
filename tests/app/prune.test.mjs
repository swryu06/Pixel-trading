// 🧹 v228.69 오래된 그림자 정리 (shprune.js · 🗂 v217 prune.js 는 그대로)
//  그림자 30일↑ + 증명 쪽 아님 → 📋 🧹 정리 후보 → 3일 보인 뒤 그 ⚙ 칸만 끔 (전 값 기억 · 되돌리기 · 유지) · 안전 장치는 절대 안 끔
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const SP = await import('../../app/js/shprune.js');
const P = await import('../../app/js/prune.js');
const U = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const L = await import('../../server/lib.mjs');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const T0 = Date.parse('2026-10-01T12:00:00+09:00'), DAY = 864e5;
const row = (o = {}) => ({ key: 'gray', ko: '🌫 회색 구간', kind: 'buy-more', state: 'wait', mode: 'auto', ev: { n: 5, minN: 20, mean: 0.1, dir: 1 }, at: null, ...o });
const cfg0 = () => ({ ...S.DEFAULT_SETTINGS });
// 날마다 한 번씩 (같은 묶음 수) → 그날 항목
function days(n, r = row(), v = { f: {}, keep: {}, prev: {} }, start = T0, cfg = cfg0()) { let it = null; for (let d = 0; d <= n; d++) it = SP.spEval([typeof r === 'function' ? r(d) : r], cfg, v, start + d * DAY)[0]; return { it, v }; }
// 가짜 엔진 · 설정 저장소
function rig(cfg = cfg0()) { let C = { ...cfg }; const said = [], tg = []; const eng = { cfg: { ...cfg }, ui: { say: (w, x) => said.push(x) } }; return { eng, said, tg, io: { settings: () => ({ ...C }), saveSettings: c => { C = { ...c }; }, tg: (x, k) => tg.push([x, k]) }, C: () => C }; }

test('🧹 정리 후보: 그림자 30일↑ + (14일 동안 묶음 20% 미만으로 늚 · 또는 묶음 다 찼는데 평균 ≤ 0)', () => {
  assert.equal(days(29).it.cand, false, '30일 전');
  const a = days(30).it; assert.equal(a.cand, true); assert.match(a.why, /14일 동안 묶음 5→5 \(20% 미만\)/); assert.equal(a.age, 30);
  // 14일 동안 20% 넘게 늘면 아님
  assert.equal(days(31, d => row({ ev: { n: 5 + d, minN: 40, mean: 0.1 } })).it.cand, false);
  // 묶음 다 찼는데 평균 ≤ 0 → 후보 (늘고 있어도) · 덜 사게 하는 쪽(dir −1)은 원래 안전 장치라 후보 아님
  const b = days(31, d => row({ ev: { n: 20 + d * 3, minN: 20, mean: -0.05 } })).it; assert.equal(b.cand, true); assert.match(b.why, /묶음 \d+\/20 찼는데 평균 −?-?0\.05/);
  // 실전(켜짐)·⚙ 끔·방식 줄·증명 수 없는 줄은 아님 · 실전이면 처음 본 날을 지움 (다시 그림자가 되면 그때부터)
  assert.equal(days(40, row({ state: 'open' })).it.cand, false);
  assert.equal(days(40, row({ mode: 'off', state: 'off' })).it.cand, false);
  assert.equal(days(40, row({ ev: { n: 0, minN: 0 } })).it.cand, false);
  const { v } = days(35); SP.spEval([row({ state: 'open' })], cfg0(), v, T0 + 36 * DAY); assert.equal(v.f.gray.t0, undefined);
  assert.equal(SP.spEval([row()], cfg0(), v, T0 + 37 * DAY)[0].age, 0, '다시 그림자 → 0일부터');
  // ⚙ 에서 이미 끔 · 강제로 켬('on')도 아님
  assert.equal(days(40, row({ key: 'sqzHist', kind: 'buy-more' }), undefined, T0, { ...cfg0(), sqzHist: 'on' }).it.cand, false);
  // 🗂 v217 처음 본 날 이어받음
  const it = SP.spEval([row()], cfg0(), { f: {} }, T0 + 40 * DAY, { gray: { t0: T0, n: 5, nAt: T0 } })[0];
  assert.equal(it.age, 40); assert.equal(it.cand, true, '이어받은 기록: 40일 · 묶음 그대로');
});

test('🧹 3일 보인 뒤에만 끔 · 그 칸만 · 전 값 기억 · 🗂 pruneReg.off (K 에 남김) · 대화 한 줄 + 텔레그램 한 줄', () => {
  mem.clear();
  const R = rig(), { v } = days(30); S.save(SP.SP.key, v);
  const since = v.f.gray.since; assert.ok(since > 0);
  SP.spTick(R.eng, since + 2 * DAY, { force: true, rows: [row()], ...R.io });
  assert.equal(R.C().grayZone, S.DEFAULT_SETTINGS.grayZone, '2일째: 그대로'); assert.equal(R.said.length, 0);
  const view = SP.spTick(R.eng, since + 3 * DAY, { force: true, rows: [row()], ...R.io });
  assert.equal(R.C().grayZone, 'off'); assert.equal(R.eng.cfg.grayZone, 'off');
  assert.equal(Object.keys(R.C()).filter(k => R.C()[k] !== S.DEFAULT_SETTINGS[k]).join(), 'grayZone', '그 칸 하나만');
  const w = SP.spLoad(); assert.deepEqual({ k: w.prev.gray.k, v: w.prev.gray.v }, { k: 'grayZone', v: S.DEFAULT_SETTINGS.grayZone });
  assert.ok(S.load(P.PR.key, {}).gray.off > 0, 'Holm K 에 남김');
  assert.equal(R.said.length, 1); assert.match(R.said[0], /🧹 그림자 정리: 🌫 회색 구간 를 ⚙ 에서 껐어요/);
  assert.equal(R.tg.length, 1); assert.match(R.tg[0][0], /^🧹 그림자 정리: 🌫 회색 구간 끔/);
  assert.equal(view.off.length, 1); assert.equal(view.c.length, 0);
  // ⚙ prune 끔이면 목록만 (자동으로 안 끔)
  mem.clear(); const R2 = rig({ ...cfg0(), prune: 'off' }); R2.eng.cfg.prune = 'off'; const d2 = days(30); S.save(SP.SP.key, d2.v);
  const v2 = SP.spTick(R2.eng, d2.v.f.gray.since + 5 * DAY, { force: true, rows: [row()], ...R2.io });
  assert.equal(R2.C().grayZone, S.DEFAULT_SETTINGS.grayZone); assert.equal(v2.c.length, 1); assert.equal(v2.md, 'off');
  assert.match(SP.spHtml(v2, Date.now()), /⚙ 끔이라 자동으로 안 끔/);
});

test('🧹 유지 · 되돌리기 (기억 · 되돌린 뒤엔 유지로 둬 바로 다시 안 끔)', () => {
  mem.clear();
  const R = rig(), { v } = days(30); S.save(SP.SP.key, v);
  assert.equal(SP.spKeep(R.eng, 'gray', T0 + 31 * DAY).ok, true);
  assert.ok(SP.spLoad().keep.gray > 0);
  SP.spTick(R.eng, T0 + 40 * DAY, { force: true, rows: [row()], ...R.io });
  assert.equal(R.C().grayZone, S.DEFAULT_SETTINGS.grayZone, '유지 → 안 끔');
  const it = SP.spEval([row()], cfg0(), SP.spLoad(), T0 + 41 * DAY)[0]; assert.equal(it.cand, false); assert.equal(it.kept, true);
  // 되돌리기
  mem.clear(); const R2 = rig(), d = days(30); S.save(SP.SP.key, d.v);
  SP.spTick(R2.eng, d.v.f.gray.since + 3 * DAY, { force: true, rows: [row()], ...R2.io });
  assert.equal(R2.C().grayZone, 'off');
  const u = SP.spUndo(R2.eng, 'gray', d.v.f.gray?.since || T0 + 40 * DAY, SP.spLoad(), R2.io);
  assert.equal(u.ok, true); assert.equal(R2.C().grayZone, S.DEFAULT_SETTINGS.grayZone); assert.equal(R2.eng.cfg.grayZone, S.DEFAULT_SETTINGS.grayZone);
  assert.equal(SP.spLoad().prev.gray, undefined); assert.ok(SP.spLoad().keep.gray > 0);
  assert.ok(!S.load(P.PR.key, {}).gray?.off, '🗂 끔 표시도 지움');
  SP.spTick(R2.eng, T0 + 60 * DAY, { force: true, rows: [row()], ...R2.io });
  assert.equal(R2.C().grayZone, S.DEFAULT_SETTINGS.grayZone, '되돌린 뒤 다시 안 끔');
  assert.equal(SP.spUndo(R2.eng, 'gray', T0, SP.spLoad(), R2.io).ok, false, '두 번은 없음');
});

test('🧹 절대 안 끄는 목록: 안전 ⚙ 칸 전부 · 덜 사게 하는·보유 감시·방식·규칙 줄 · 끄는 칸 표와 겹치지 않음', () => {
  for (const k of Object.keys(U.FIELDS).filter(k => U.FIELDS[k][0] === 'safe')) assert.ok(SP.NEVER.has(k), `🛡 ${k}`);
  for (const k of ['dailyLossPct', 'breakerHardStop', 'maxLossPct', 'depthCap', 'posLock', 'deskLock', 'yjStop', 'upbit', 'newsWatch', 'passBrake', 'flagTune', 'jhUp', 'jhCal', 'jhFlow', 'replayChk', 'prune']) assert.ok(SP.NEVER.has(k), k);
  for (const k of SP.NEVER_LIST) assert.ok(Object.prototype.hasOwnProperty.call(S.DEFAULT_SETTINGS, k), `${k} 는 진짜 ⚙ 칸`);
  for (const [, [k]] of Object.entries(SP.SW)) assert.ok(!SP.NEVER.has(k), `끄는 칸 ${k} 는 안전 목록에 없음`);
  // 안전 칸·줄은 모든 조건을 채워도 후보 아님 · 억지로 끄려 해도 안 끔
  const R = rig();
  for (const k of SP.NEVER) {
    assert.equal(SP.spNever({ key: 'x' }, k), true);
    const it = { key: 'x', ko: k, k, off: 'off', cand: true, sw: true, why: '', age: 99 };
    assert.equal(SP.spOff(R.eng, it, { f: {}, prev: {}, keep: {} }, T0, R.io), false, k);
  }
  assert.equal(R.said.length, 0); assert.deepEqual(R.C(), cfg0());
  for (const kind of ['buy-less', 'exit', 'info']) assert.equal(days(40, row({ kind })).it.cand, false, kind);
  assert.equal(days(40, row({ rule: true })).it.cand, false, '규칙 줄');
  assert.equal(days(40, row({ key: 'brake', kind: 'buy-less' })).it.cand, false, '🛑 브레이크');
  // 실제 장치 명부: 후보가 될 수 있는 줄은 모두 끄는 칸이 있고 안전 목록 밖
  mem.clear();
  const reg = SP.spRegistry(cfg0(), T0);
  assert.ok(reg.length >= 30 && reg.some(r => r.key === 'mfeTgt') && reg.some(r => r.set), `명부 ${reg.length}`);
  const items = SP.spEval(reg, cfg0(), { f: {} }, T0);
  for (const it of items) if (it.never) assert.equal(it.cand, false);
  assert.ok(items.filter(x => x.k && SP.NEVER.has(x.k)).every(x => x.never), '명부의 안전 칸은 모두 never');
});

test('🧹 서버가 결정 · 폰 버튼은 ackAudit 터널 (새 경로 없음 · 서버 명령 목록 그대로)', () => {
  mem.clear();
  const k = SP.spCode('K', 'gray'), u = SP.spCode('U', 'mfeTgt');
  for (const m of [k, u]) { assert.match(m, /^KRW-[A-Z0-9]{1,20}$/, '서버 lib 코인 이름 모양'); assert.ok(SP.isSpM(m)); }
  assert.deepEqual(SP.spDecode(k), { op: 'K', key: 'gray' }); assert.deepEqual(SP.spDecode(u), { op: 'U', key: 'mfeTgt' });
  assert.equal(SP.spCode('X', 'gray'), ''); assert.equal(SP.spCode('K', 'nope'), '');
  assert.ok(!SP.isSpM('KRW-ZZSRST') && !SP.isSpM('KRW-BTC'));
  assert.deepEqual([...L.CMDS].sort(), ['ackAudit', 'analyze', 'auto', 'extsell', 'pause', 'reload', 'resume', 'sell', 'settings', 'start', 'stop', 'update'].sort());
  const sh = read('app/js/srvhost.js');
  assert.match(sh, /if \(name === 'ackAudit' && isSpM\(arg\?\.m\)\) return spTunnel\(engine, arg\.m\);/);
  assert.ok(sh.indexOf('isSpM(arg?.m)') < sh.indexOf('switch (name)'), '잔고 대조(ackAudit) 앞에서');
  assert.match(sh, /shp: \(\(\) => \{ try \{ return shpOut\(\); \}/);
  assert.match(read('app/js/viewer.js'), /st\.shpView = M\.shp \? shpIn\(M\.shp\)/);
  // 서버 터널: 유지
  const eng = { cfg: cfg0(), ui: { say() {} } }, d = days(30); S.save(SP.SP.key, d.v);
  const r = SP.spTunnel(eng, k, T0 + 31 * DAY); assert.equal(r.ok, true); assert.equal(r.run.sp, 1); assert.ok(!r.run.err);
  assert.ok(SP.spLoad().keep.gray > 0);
  assert.equal(SP.spTunnel(eng, 'KRW-ZZSPU99', T0).run.err, 'bad');
  // 폰(서버 보기): 버튼은 서버로만 (폰 저장소 안 바꿈)
  mem.clear(); let h = null; const sent = [];
  const doc = { addEventListener: (_, f) => { h = f; } }, vw = { on: true, link: { cmd: (n, a) => { sent.push([n, a]); return Promise.resolve({ ok: true, msg: '유지', run: { sp: 1 } }); } } };
  SP.setupSp({ engine: eng, viewer: () => vw, doc });
  h({ target: { closest: () => ({ hasAttribute: a => a === 'data-sp-keep', getAttribute: () => 'gray' }) }, preventDefault() {} });
  assert.deepEqual(sent, [['ackAudit', { m: 'KRW-ZZSPK' + String(SP.SP_IDS.indexOf('gray')).padStart(2, '0') }]]);
  assert.equal(S.load(SP.SP.key, null), null, '폰에선 안 바꿈');
  // 서버 → 폰 모양
  const view = SP.spView([{ key: 'gray', ko: '🌫', cand: true, why: 'w', since: 1, dueAt: 2, age: 31 }], { prev: { mfeTgt: { k: 'mfeTgt', v: 'auto', at: 3, ko: '📏' } }, keep: { scene: 4 } }, T0, cfg0());
  assert.deepEqual(SP.spIn(JSON.parse(JSON.stringify(view))), view);
  const html = SP.spHtml(view, T0);
  assert.match(html, /🧹 정리 후보 1개/); assert.match(html, /data-sp-keep="gray"/); assert.match(html, /data-sp-undo="mfeTgt"/);
  assert.match(SP.spLine(view), /^🧹 그림자 정리: 명부 1개 · 정리 후보 1 · 정리로 끔 1 · 유지 1$/);
});

test('🧹 설정 네 곳 · 백업 · sw · 🗂 v217 그대로', () => {
  assert.equal(S.DEFAULT_SETTINGS.prune, 'on');
  const f = U.FIELDS.prune; assert.equal(f[0], 'proof'); assert.ok(f[1].length <= 24 && f[2].length <= 40);
  assert.match(read('app/index.html'), /<select name="prune"><option value="on">/);
  const main = read('app/js/main.js'); assert.match(main, /f\.elements\.prune\.value = c\.prune === 'off'/); assert.match(main, /c\.prune = f\.elements\.prune\.value === 'off'/);
  assert.match(main, /spInstall\(engine\)/); assert.match(main, /setupSp\(\{ engine, viewer: \(\) => viewer/); assert.match(main, /shpBoard\(\)/);
  assert.ok(B.LEVER_KEYS.includes('shPrune'));
  assert.match(read('app/sw.js'), /'js\/shprune\.js'/);
  assert.match(read('app/js/prune.js'), /자동으로 안 꺼요/, '🗂 v217 목록은 그대로 (보여 주기·손으로)');
  assert.equal(P.PR.key, 'pruneReg');
});

// 🔧 v228.69 검사 고침 2: 실전·끔 뒤 다시 그림자가 되면 그날부터 셈 (🗂 v217 처음 본 날은 맨 처음 한 번만)
test('🧹 고침 2: 처음 본 지 60일 · 20일 실전 → 다시 그림자 (🗂 v217 기록 있음) → 0일부터 · 30일 지나야 후보', () => {
  const reg = { gray: { t0: T0 - 60 * DAY, n: 5, nAt: T0 - 60 * DAY } }, v = { f: {}, keep: {}, prev: {} };
  assert.equal(SP.spEval([row()], cfg0(), v, T0, reg)[0].age, 60, '맨 처음엔 이어받음');
  for (let d = 1; d <= 20; d++) SP.spEval([row({ state: 'open' })], cfg0(), v, T0 + d * DAY, reg);
  const a = SP.spEval([row()], cfg0(), v, T0 + 21 * DAY, reg)[0];
  assert.equal(a.age, 0); assert.equal(a.cand, false);
  let it = null; for (let d = 22; d <= 50; d++) it = SP.spEval([row()], cfg0(), v, T0 + d * DAY, reg)[0];
  assert.equal(it.cand, false, '29일째 아직');
  assert.equal(SP.spEval([row()], cfg0(), v, T0 + 51 * DAY, reg)[0].cand, true, '30일째 후보');
  // ⚙ 끔 → 손으로 다시 켬 (그림자) 도 그날부터
  const w = { f: {}, keep: {}, prev: {} };
  SP.spEval([row()], cfg0(), w, T0, reg);
  SP.spEval([row({ mode: 'off', state: 'off' })], cfg0(), w, T0 + DAY, reg);
  assert.equal(SP.spEval([row()], cfg0(), w, T0 + 2 * DAY, reg)[0].age, 0);
});

// 🔧 v228.69 검사 고침 3: ⚙ prune 끔 동안은 3일 시계가 안 감 → 켜면 그때부터 3일 뒤에 끔
test('🧹 고침 3: ⚙ prune 끔 → 켬 · 바로 안 끄고 켠 날부터 3일 보인 뒤에', () => {
  mem.clear();
  const R = rig({ ...cfg0(), prune: 'off' }); R.eng.cfg.prune = 'off';
  const { v } = days(30, row(), undefined, T0, { ...cfg0(), prune: 'off' }); S.save(SP.SP.key, v);
  assert.equal(v.f.gray.since, undefined, '끔 동안 시계 안 감');
  const T1 = T0 + 40 * DAY;
  const vw = SP.spTick(R.eng, T1, { force: true, rows: [row()], ...R.io }); assert.equal(vw.c.length, 1);
  R.eng.cfg.prune = 'on';
  SP.spTick(R.eng, T1 + DAY, { force: true, rows: [row()], ...R.io });
  assert.equal(R.C().grayZone, S.DEFAULT_SETTINGS.grayZone, '켠 첫 틱: 안 끔');
  assert.equal(SP.spLoad().f.gray.since, T1 + DAY);
  SP.spTick(R.eng, T1 + 3 * DAY, { force: true, rows: [row()], ...R.io });
  assert.equal(R.C().grayZone, S.DEFAULT_SETTINGS.grayZone, '2일째: 그대로');
  SP.spTick(R.eng, T1 + 4 * DAY, { force: true, rows: [row()], ...R.io });
  assert.equal(R.C().grayZone, 'off', '켠 날부터 3일 뒤');
});
