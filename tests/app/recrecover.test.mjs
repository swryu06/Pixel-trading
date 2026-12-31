// 🧾 v228.x 잃은 기록 찾기 · 서버 기록 안 잃게 (12-28 사고: 그만 기다리기 → 기록 안 받음 → 다시 켜기가 서버 일지를 덮음)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { gzipSync } from 'node:zlib';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { memLS } = await import('./fakesrv.mjs');
const RC = await import('../../app/js/recrecover.js');
const MG = await import('../../app/js/migrate.js');
const AB = await import('../../app/js/autobak.js');
const H = await import('../../app/js/srvhost.js');
const VW = await import('../../app/js/viewer.js');
const SC = await import('../../app/js/synccore.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const T = d => Date.parse(d + '+09:00');
const J = (id, d, extra = {}) => ({ id, market: 'KRW-XRP', pnl: 100, at: new Date(T(d)).toISOString(), ...extra });
function fakeS(init = {}) {
  const m = new Map(Object.entries(init).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  const S = { rawOf: k => (m.has(k) ? m.get(k) : null), importRaw: (k, raw) => { S.writes.push(k); m.set(k, String(raw)); return true; }, RETENTION: { journal: { kind: 'count', max: 1000 } }, writes: [], m };
  return S;
}
const arr = (S, k) => JSON.parse(S.rawOf(k) || '[]');
// 가짜 자동 백업 (사본 obj 를 그대로)
function fakeAb(copies) {
  return { load: async () => {}, status: () => ({ list: copies.map(c => ({ id: c.id, kind: c.kind, at: c.at })) }), getObj: async id => { const c = copies.find(x => x.id === id); return c ? { app: 'pixel-trading', data: Object.fromEntries(Object.entries(c.data).map(([k, v]) => [k, JSON.stringify(v)])) } : null; } };
}

test('줄 이름: 🧾 복구 표시가 붙어도 같은 줄 · 합치기는 없는 줄만 · 시간 순서 · 몇 번 해도 같음', () => {
  const l = { who: 'ACE', text: '교훈 하나' };
  assert.equal(MG.rowId('lessons', { ...l, rec: '복구', recSrc: 'day:12-27' }), MG.rowId('lessons', l));
  const cur = [J('a', '2026-12-25T10:00'), J('d', '2026-12-28T14:00')];
  const inc = [J('a', '2026-12-25T10:00'), J('b', '2026-12-26T09:00'), J('c', '2026-12-28T08:30')];
  const r = RC.mergeRows('journal', cur, inc, { src: 'day:12-27' });
  assert.equal(r.add, 2);
  assert.deepEqual(r.rows.map(x => x.id), ['a', 'b', 'c', 'd'], '시간 순서로 끼움');
  assert.equal(r.rows[1].rec, '복구'); assert.equal(r.rows[1].recSrc, 'day:12-27'); assert.equal(r.rows[0].rec, undefined, '있던 줄은 그대로');
  const r2 = RC.mergeRows('journal', r.rows, inc, { src: 'x' });
  assert.equal(r2.add, 0, '두 번째는 0'); assert.equal(r2.rows, r.rows);
  const leak = RC.mergeRows('journal', [], [J('z', '2026-12-26T09:00', { note: 'BKEY-aaaaaaaaaaaa' })], { vals: ['BKEY-aaaaaaaaaaaa'] });
  assert.equal(leak.add, 0, '키 값이 섞인 줄은 버림');
  const c = RC.mergeCost({ '2026-12-28': { ACE: 5 } }, { '2026-12-26': { ACE: 9 }, '2026-12-28': { ACE: 99 }, bad: { x: 1 } });
  assert.equal(c.add, 1); assert.equal(c.obj['2026-12-28'].ACE, 5, '있는 날은 그대로'); assert.equal(c.obj['2026-12-26'].ACE, 9);
});

test('요약: 사본마다 빠진 거래 수 · 날짜별 · 화면 한 줄', () => {
  const live = { journal: [J('a', '2026-12-25T10:00')], lessons: [], outcomes: [], aicost: {} };
  const s = RC.summarize({ id: 'ABC123', kind: 'day', at: T('2026-12-27T23:00'), data: { journal: JSON.stringify([J('a', '2026-12-25T10:00'), J('b', '2026-12-26T09:00'), J('c', '2026-12-27T09:00'), J('e', '2026-12-27T11:00')]), lessons: [{ t: 1, x: 'L' }] }, live });
  assert.deepEqual([s.jrows, s.missing.journal, s.missing.lessons, s.miss, s.from, s.to], [4, 3, 1, 4, '2026-12-25', '2026-12-27']);
  assert.deepEqual(s.days, { '2026-12-26': 1, '2026-12-27': 2 });
  assert.match(RC.recRow(s, { where: '서버 ' }), /^12-27 서버 매일 사본 · 4건 중 빠진 3건 \(12-26 1 · 12-27 2\) · 교훈 1$/);
});

test('서버 페이지 터널 KRW-ZZRC: 찾기(F) → 합치기(M) 몇 번 해도 한 번 · 주문 중엔 기다림 · 복구 줄 받기(R) · 보유·설정은 안 건드림', async () => {
  const S = fakeS({ journal: [J('m1', '2026-12-28T13:30')], state: { positions: [{ market: 'KRW-BTC' }] }, settings: { mode: 'live' } });
  const ab = fakeAb([
    { id: 'DAY026', kind: 'day', at: T('2026-12-26T23:50'), data: { journal: [J('w1', '2026-12-26T10:00'), J('w2', '2026-12-26T15:00')], aicost: { '2026-12-26': { ACE: 30 } } } },
    { id: 'DAY027', kind: 'day', at: T('2026-12-27T23:50'), data: { journal: [J('w1', '2026-12-26T10:00'), J('w2', '2026-12-26T15:00'), J('w3', '2026-12-27T11:00')], lessons: [{ t: 5, text: '교훈' }] } },
  ]);
  let idle = true;
  const h = RC.makeRecHost({ S, bak: () => ab, idle: () => idle, vals: () => ['BKEY-aaaaaaaaaaaa'] });
  assert.equal(RC.isRcM(RC.mFind()), true); assert.ok(/^KRW-[A-Z0-9]{1,20}$/.test(RC.mMerge('DAY026'))); assert.ok(/^KRW-[A-Z0-9]{1,20}$/.test(RC.mRows('outcomes', 999)));
  const f = await h.tunnel(RC.mFind());
  assert.equal(f.ok, true); assert.equal(f.run.rc, 1);
  assert.deepEqual(f.run.list.map(x => [x.id, x.missing.journal]), [['DAY027', 3], ['DAY026', 2]], '새 것 먼저');
  idle = false;
  assert.ok((await h.tunnel(RC.mMerge('DAY027'))).run.wait > 0, '주문·회의 중엔 기다림');
  idle = true;
  const m = await h.tunnel(RC.mMerge('DAY027'));
  assert.deepEqual([m.run.n.journal, m.run.n.lessons], [3, 1]);
  assert.deepEqual(arr(S, 'journal').map(x => x.id), ['w1', 'w2', 'w3', 'm1']);
  assert.equal((await h.tunnel(RC.mMerge('DAY027'))).run.total, 0, '다시 눌러도 0');
  const m2 = await h.tunnel(RC.mMerge('DAY026'));
  assert.deepEqual([m2.run.total, m2.run.n.aicost], [0, 1], '같은 거래는 다른 사본에서도 한 번 · AI 비용은 없는 날만');
  assert.equal((await h.tunnel('KRW-ZZRCMNOPE00')).run.err, 'gone');
  assert.ok(!S.writes.includes('state') && !S.writes.includes('settings'), '보유·설정은 안 씀');
  // 폰: 서버가 합친 복구 줄 받기 (link.vdPost = 터널)
  const link = { vdPost: async mm => ({ j: { ok: true, ...(await h.tunnel(mm)) } }) };
  const rows = await RC.pullRecRows(link, 'journal', { wait: async () => {} });
  assert.deepEqual(rows.map(x => x.id), ['w1', 'w2', 'w3']);
  assert.ok(rows.every(x => x.rec === '복구'));
  // 예전 서버 앱 (ZZRC 모름: run 없이 ok) → old
  await assert.rejects(RC.rcCall({ vdPost: async () => ({ j: { ok: true, msg: '' } }) }, RC.mFind(), { wait: async () => {} }), e => e.old === true);
  // 서버 디스크 보관본 (runner 가 넣음)
  h.setOld([{ kind: 'old', at: T('2026-12-28T12:00'), name: '1767000000/bak-X.json', data: { journal: JSON.stringify([J('w4', '2026-12-28T09:10')]) } }]);
  const f2 = await h.tunnel(RC.mFind());
  const o = f2.run.list.find(x => x.kind === 'old'); assert.equal(o.missing.journal, 1);
  assert.equal((await h.tunnel(RC.mMerge(o.id))).run.n.journal, 1);
});

test('폰 이 기기 사본(서버에서 받음 포함): 찾기·합치기 · 보기만 폰에서도 이 폰 기록에 직접 (화면용 서버 기록 안 거침) · pt.srvDay 와 맞춰 보기', async () => {
  const S = fakeS({ journal: [J('p1', '2026-12-28T14:00')] });
  const ab = fakeAb([{ id: 'SRV001', kind: 'srv', at: T('2026-12-28T06:00'), data: { journal: [J('w1', '2026-12-26T10:00'), J('w5', '2026-12-28T05:00')], outcomes: [{ at: 5, r: 'x' }] } }]);
  const l = await RC.findLocal({ S, ab });
  assert.equal(l[0].local, true); assert.equal(l[0].missing.journal, 2); assert.equal(l[0].missing.outcomes, 1);
  const r = await RC.mergeLocal({ S, ab, id: 'SRV001' });
  assert.deepEqual([r.n.journal, r.n.outcomes], [2, 1]);
  assert.deepEqual(arr(S, 'journal').map(x => x.id), ['w1', 'w5', 'p1']);
  assert.equal((await RC.mergeLocal({ S, ab, id: 'SRV001' })).total, 0);
  assert.deepEqual(RC.dayCheck({ d: '2026-12-28', t: 9, real: 1234.4 }, arr(S, 'journal')), { d: '2026-12-28', t: 9, real: 1234, have: 2 });
});

test('켜기(adopt): 서버에만 있던 거래·교훈·AI 비용은 지우지 않고 합침 · 지문은 받은 글 그대로 · 먼저 켜기 전 사본(imp)', async () => {
  const ls = memLS({ 'pt.srvHost': '1' });
  ls.setItem('pt.settings', JSON.stringify({ bithumbKey: 'SRVKEY-111111111', mode: 'live' }));
  ls.setItem('pt.journal', JSON.stringify([J('w1', '2026-12-26T10:00'), J('w2', '2026-12-28T09:00')]));
  ls.setItem('pt.aicost', JSON.stringify({ '2026-12-27': { ACE: 50 } }));
  const S2 = { rawOf: k => ls.getItem('pt.' + k), importRaw: (k, raw) => { ls.setItem('pt.' + k, raw); return true; }, settings: () => JSON.parse(ls.getItem('pt.settings') || '{}'), setLeaseHold: () => {}, storeIssue: {} };
  const e = { cfg: S2.settings(), st: { positions: [], day: {} }, timer: null, reload() {}, start() { this.timer = 1; }, stop() { this.timer = null; }, tick: async () => {}, equity: () => 0 };
  const took = [];
  const h = H.makeSrvHost({ engine: e, S: S2, ls, emit: () => {}, ui: {}, setI: () => 0, bak: () => ({ take: async k => { took.push([k, ls.getItem('pt.journal')]); return { id: 'IMP001' }; } }) });
  const phoneJ = JSON.stringify([J('p1', '2026-12-28T14:00')]), phoneC = JSON.stringify({ '2026-12-28': { ACE: 3 } });
  const r = await h.api.adopt({ items: [{ k: 'journal', raw: phoneJ }, { k: 'aicost', raw: phoneC }, { k: 'state', raw: '{"positions":[]}' }] });
  assert.equal(r.ok, true);
  assert.equal(r.h.journal, SC.fnv2(phoneJ), 'runner 가 보는 지문 = 폰이 보낸 지문');
  assert.equal(r.h.aicost, SC.fnv2(phoneC));
  assert.equal(r.h.state, SC.fnv2('{"positions":[]}'));
  const j = JSON.parse(ls.getItem('pt.journal'));
  assert.deepEqual(j.map(x => x.id), ['w1', 'w2', 'p1'], '서버 거래가 남음');
  assert.equal(j[0].rec, '복구'); assert.equal(j[0].recSrc, '켜기'); assert.equal(j[2].rec, undefined);
  assert.deepEqual(Object.keys(JSON.parse(ls.getItem('pt.aicost'))).sort(), ['2026-12-27', '2026-12-28']);
  assert.equal(took[0][0], 'imp', '바꾸기 전에 켜기 전 사본'); assert.equal(JSON.parse(took[0][1]).length, 2);
  // 같은 것을 또 받아도 그대로
  await h.api.adopt({ items: [{ k: 'journal', raw: phoneJ }] });
  assert.equal(JSON.parse(ls.getItem('pt.journal')).length, 3);
  // 터널 경로 (ackAudit KRW-ZZRC…) · 서버 보관본 넣기
  assert.equal((await h.api.cmd('ackAudit', { m: RC.mFind() })).run.rc, 1);
  assert.deepEqual(h.api.recOld({ sig: 'abc' }), { ok: true, have: false });
  assert.equal(h.api.recOld({ sig: 'abc', list: [] }).have, true);
});

test('자동 백업: 켜기 전(imp)은 따로 3개 (매일·새 버전 전 사본을 밀어내지 않음)', () => {
  const list = [...Array.from({ length: 5 }, (_, i) => ({ id: 'I' + i, kind: 'imp', at: 100 + i })), ...Array.from({ length: 3 }, (_, i) => ({ id: 'U' + i, kind: 'upd', at: 10 + i }))];
  const p = AB.prune(list);
  assert.deepEqual(p.keep.filter(m => m.kind === 'imp').map(m => m.id), ['I4', 'I3', 'I2']);
  assert.equal(p.keep.filter(m => m.kind === 'upd').length, 3);
  assert.equal(AB.KIND_KO.imp, '🧾 켜기 전');
});

test('그만 기다리기·멈춤: 나가기 전에 받을 기록 표시 (sid·켠 때 남김) → 기록 받기 · 실패하면 남겨 두고 서버가 답하면 다시', async () => {
  mem.clear();
  let t = T('2026-12-28T12:46'); const SID = '0123456789abcdef', at0 = T('2026-12-26T09:00');
  const calls = []; let ans = null;
  const fetchImpl = async (u, o) => { calls.push(String(u)); const j = ans ? ans(String(u)) : null; return j ? { ok: true, status: 200, text: async () => JSON.stringify(j) } : { ok: false, status: 502, text: async () => '{}' }; };
  const engine = { cfg: { relayIP: '1.2.3.4', relayKey: 'k'.repeat(20), mode: 'live' }, st: { positions: [], day: {} }, prices: {}, timer: null, stop() {}, start() {}, reload() {} };
  const logs = [];
  const v = VW.makeViewer({ engine, ui: { result() {} }, doc: null, ls: globalThis.localStorage, dev: 'rr-1', now: () => t, fetchImpl, setI: () => 0, setT: () => 0, LP: null, toast: () => {}, tgMute: () => {}, pushLog: (w, x) => logs.push(x), confirm: () => true });
  localStorage.setItem('pt.srvOn', JSON.stringify({ on: true, sid: SID, at: at0 }));
  v.V.on = true; v.V.checkOff = true;
  v.giveUpCheck();
  await new Promise(r => setTimeout(r, 20));
  const rec = JSON.parse(localStorage.getItem(VW.RECS_KEY));
  assert.deepEqual([rec.sid, rec.since, rec.done], [SID, at0 - 60e3, false]);
  const on = JSON.parse(localStorage.getItem('pt.srvOn'));
  assert.deepEqual([on.sid, on.at, on.stale, on.on], [SID, at0, true, false], 'sid·켠 때를 지우지 않음');
  assert.ok(calls.some(u => u.includes(`mode/records?sid=${SID}`)), '바로 받아 봄');
  assert.ok(v.recsPending, '못 받으면 남김');
  // 서버가 답함 → 받기
  const rows = [J('w1', '2026-12-26T10:00'), J('w2', '2026-12-28T08:00')];
  ans = u => { if (!u.includes('mode/records')) return null; const k = new URL(u).searchParams.get('k'); const raw = JSON.stringify(k === 'journal' ? rows : []); return { ok: true, i: 0, n: 1, h: SC.fnv2(raw), enc: 'gz', b: gzipSync(Buffer.from(raw)).toString('base64url') }; };
  assert.equal(await v.pullRecs(), true);
  assert.equal(v.recsPending, null);
  assert.deepEqual(JSON.parse(localStorage.getItem('pt.journal') || '[]').map(x => x.id), ['w1', 'w2']);
});

test('소스: 멈춤·다시 연 앱도 표시 · 켜기 전 못 받은 기록 먼저 · runner 기록 주기 (쉼이면 · 지난 번호 · 복구 줄) · 설치 보관 · 화면 카드', () => {
  const v = read('app/js/viewer.js');
  assert.match(v, /function goStale\(m = null\) \{[\s\S]{0,600}markRecs\(o, 'stale'\);[^\n]*\n\s*leave\(\);/);
  assert.match(v, /markRecs\(o, 'boot'\); \/\/ 🧾/);
  assert.match(v, /if \(recsPending\(\)\) \{ const ok = await pullRecs\(\)/);
  const m = read('server/mode.mjs');
  assert.match(m, /const sidOk = this\.m\.sid === sid \|\| \(Array\.isArray\(this\.m\.oldSids\)/);
  assert.match(m, /rowAt\(x\) > since \|\| x\.rec\)/);
  assert.match(m, /await this\.preimport\(\);/);
  const ix = read('app/index.html');
  assert.ok(ix.indexOf('id="rc-box"') > 0 && ix.indexOf('id="rc-box"') < ix.indexOf('id="ab-box"'), '자동 백업 목록 바로 위');
  for (const id of ['rc-find', 'rc-merge', 'rc-dl']) assert.ok(ix.includes(`id="${id}"`));
  assert.match(read('app/sw.js'), /'js\/recrecover\.js'/);
  const sh = read('relay/srv-install.sh');
  assert.ok(sh.indexOf('srv_rescue || true  #') > 0 && sh.indexOf('srv_rescue || true  #') < sh.indexOf('srv_clean  #'), '지우기 전에 보관');
});

test('검토: 끄는 중(offing)에 그만 기다리기 → 서버가 쓰는 끄기 번호로 받음 · 멈춤 화면에 rsid 로 남김 · 다시 연 앱이 덮지 않음', async () => {
  mem.clear();
  const t = T('2026-12-28T12:46'); const SID = '0123456789abcdef', OFF = 'fedcba9876543210', at0 = T('2026-12-26T09:00');
  const calls = [];
  const fetchImpl = async u => { calls.push(String(u)); return { ok: false, status: 502, text: async () => '{}' }; };
  const engine = { cfg: { relayIP: '1.2.3.4', relayKey: 'k'.repeat(20), mode: 'live' }, st: { positions: [], day: {} }, prices: {}, timer: null, stop() {}, start() {}, reload() {} };
  const mk = () => VW.makeViewer({ engine, ui: { result() {} }, doc: null, ls: globalThis.localStorage, dev: 'rr-1', now: () => t, fetchImpl, setI: () => 0, setT: () => 0, LP: null, toast: () => {}, tgMute: () => {}, pushLog: () => {}, confirm: () => true });
  const v = mk();
  localStorage.setItem('pt.srvOn', JSON.stringify({ on: true, sid: SID, at: at0, offing: OFF, offAt: t - 120e3 }));
  v.V.on = true; v.V.checkOff = true;
  v.giveUpCheck();
  await new Promise(r => setTimeout(r, 20));
  assert.equal(JSON.parse(localStorage.getItem(VW.RECS_KEY)).sid, OFF, '끄기 번호');
  const on = JSON.parse(localStorage.getItem('pt.srvOn'));
  assert.deepEqual([on.sid, on.rsid, on.offing, on.stale], [SID, OFF, undefined, true]);
  assert.ok(calls.some(u => u.includes(`mode/records?sid=${OFF}`)));
  // 다시 연 앱 (멈춤): 켠 번호로 덮지 않음
  const v2 = mk();
  assert.equal(v2.markRecs(on, 'boot'), true);
  assert.equal(JSON.parse(localStorage.getItem(VW.RECS_KEY)).sid, OFF);
});
