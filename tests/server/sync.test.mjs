// 🔁 v227 동기화: synccore (해시·줄 차이·조각) · 거울 (T7 같은 조각 두 번·덜 온 묶음 · T8 옛 번호 덮어쓰기 · T18 큰 기록 바뀐 줄만 · T12 키 · T20 키 분류·같은 결과)
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as SC from '../../server/synccore.mjs';
import { Mirror } from '../../server/mirror.mjs';
import * as L from '../../server/lib.mjs';
import { clock, KEYS } from './harness.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const read = f => readFileSync(path.join(ROOT, f), 'utf8');
const mk = (c = clock()) => new Mirror(mkdtempSync(path.join(tmpdir(), 'ptmir-')), { now: c.now, strip: o => L.stripSecrets(o), redact: s => L.redactValues(s, L.secretValues(KEYS).flatMap(v => [v, JSON.stringify(v).slice(1, -1)])) }).load();
const full = (k, v, e, s) => { const raw = typeof v === 'string' ? v : JSON.stringify(v); return { k, e, s, kind: 'full', raw, h: SC.fnv2(raw) }; };
const P = { owner: 'phone', epoch: 3 };
const preds = n => Array.from({ length: n }, (_, i) => ({ src: 'ai', at: 1e12 + i * 1000, market: 'KRW-C' + (i % 50), horizonH: 4, p: 0.5, hit: i % 3 === 0 ? null : !!(i % 2) }));

test('T20 synccore: rowId 는 store.js 와 같음 · fnv2 모양 · 앱 synccore.js 가 있으면 같은 결과', async () => {
  const store = await import('../../app/js/store.js');
  const fx = [null, 1, 'a', [1, 2], { id: 5, m: 'KRW-A' }, { id: 5, market: 'KRW-B' }, { src: 'x', at: 1, market: 'M', horizonH: 4 }, { d: '2026-01-01', r: {} }, { at: 3, market: 'M', pid: 'p1' }, { at: 3, m: 'M' }, { q: 1 }, { src: 1, at: 2, market: 'M' }];
  for (const x of fx) assert.equal(SC.rowId(x), store.rowId(x), JSON.stringify(x));
  assert.match(SC.fnv2('hello'), /^[0-9a-f]{16}:5$/);
  assert.notEqual(SC.fnv2('ab'), SC.fnv2('ba'));
  assert.equal(SC.fnv2('한글'), SC.fnv2('한글'));
  assert.deepEqual(SC.NEWEST_FIRST, [...store.NEWEST_FIRST]);
  const appFile = path.join(ROOT, 'app/js/synccore.js');
  if (existsSync(appFile)) {
    const A = await import(appFile);
    const arr = preds(300), a2 = [...arr.slice(5), ...preds(3).map(x => ({ ...x, at: 9e12 + x.at }))]; a2[10] = { ...a2[10], hit: 'changed' };
    for (const s of ['', 'abc', '한글 🎉', JSON.stringify(arr)]) assert.equal(A.fnv2(s), SC.fnv2(s));
    for (const x of fx) assert.equal(A.rowId(x), SC.rowId(x));
    const d1 = SC.diffRows(SC.rowMap(arr), a2), d2 = A.diffRows(A.rowMap(arr), a2);
    assert.deepEqual(d2.ops, d1.ops); assert.deepEqual([...d2.map], [...d1.map]);
    assert.equal(A.applyOps(JSON.stringify(arr), d1.ops, false), SC.applyOps(JSON.stringify(arr), d1.ops, false));
    for (const k of ['state', 'preds', 'devId', 'x.bad', 'pt.settings', '../x']) assert.equal(A.classify(k), SC.classify(k), k);
    assert.deepEqual(A.splitItem(full('preds', arr, 1, 1), 4096), SC.splitItem(full('preds', arr, 1, 1), 4096));
  }
});

test('T20 키 분류 지킴: app/js 에서 쓰는 저장 키 모두 분류 · 대표님 쪽(auth)·안 보냄(deny) 목록이 바뀌면 실패', () => {
  const keys = new Set();
  for (const f of readdirSync(path.join(ROOT, 'app/js'))) {
    if (!f.endsWith('.js')) continue;
    const s = read('app/js/' + f);
    for (const m of s.matchAll(/\b(?:S\.)?(?:save|load|saveBig|loadBig)\(\s*'([A-Za-z0-9_.]+)'/g)) keys.add(m[1]);
    for (const m of s.matchAll(/'pt\.([A-Za-z0-9_.]+)'/g)) keys.add(m[1]);
  }
  for (const k of (await_store_idb())) keys.add(k);
  assert.ok(keys.size > 30, '키를 찾음 ' + keys.size);
  const auth = [], deny = [];
  for (const k of keys) { const c = SC.classify(k); assert.ok(['auth', 'learn', 'deny'].includes(c), k); if (c === 'auth') auth.push(k); if (c === 'deny') deny.push(k); }
  // 대표님 쪽 키는 정해진 것만
  for (const k of auth) assert.ok(SC.AUTH_KEYS.includes(k), 'auth ' + k);
  for (const k of ['state', 'settings', 'journal']) assert.equal(SC.classify(k), 'auth', k);
  // 장치·키·화면 상태는 절대 안 보냄
  for (const k of ['srvHost', 'srvRun', 'srvLease', 'devId', 'leaseMe', 'syncMeta', 'tgStat', 'idbAsk', 'idbGone', 'idbUsed', '__room', 'quotaLog', 'errlog', 'o3d', 'state.bad', 'preds.bad2', '', '../etc', 'a/b', 'pt-face3d'.replace('pt-', 'pt/')]) assert.equal(SC.classify(k), 'deny', k);
  assert.equal(SC.keyOfLs('pt-face3d'), null, 'pt. 로 시작하지 않는 키');
  for (const k of ['preds', 'scene2', 'simcal', 'levers', 'tune', 'somethingNew']) assert.equal(SC.classify(k), 'learn', k);
  // 비밀 키 이름(settings 칸)은 키가 아니라 칸 · settings 는 서버가 다시 걸러냄 (아래 T12)
  assert.ok(!deny.includes('state'));
});
function await_store_idb() { const m = read('app/js/store.js').match(/IDB_KEYS = Object\.freeze\(\[([^\]]+)\]\)/); return m ? [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]) : []; }

test('rows: 줄 차이 → 적용하면 글자가 똑같음 (앞 줄 지움 · 고침 · 새 줄 · 맨 앞 기록 · 같은 rowId 여러 개)', () => {
  const a = preds(100), b = [...a.slice(3), { src: 'ai', at: 5, market: 'NEW', horizonH: 4 }]; b[7] = { ...b[7], hit: 'x' };
  const d = SC.diffRows(SC.rowMap(a), b);
  assert.equal(d.ops.del.length, 3); assert.equal(d.ops.put.length, 2);
  assert.equal(SC.applyOps(JSON.stringify(a), d.ops, false), JSON.stringify(b));
  const c1 = [{ t: 1 }, { t: 2 }], c2 = [{ t: 0 }, { t: 1 }];
  assert.equal(SC.applyOps(JSON.stringify(c1), SC.diffRows(SC.rowMap(c1), c2, true).ops, true), JSON.stringify(c2), 'chiefLog 처럼 맨 앞에');
  const dup = [{ q: 1 }, { q: 1 }, { q: 2 }], dup2 = [{ q: 1 }, { q: 1 }, { q: 2 }, { q: 1 }], dup3 = [{ q: 1 }, { q: 2 }];
  assert.equal(SC.applyOps(JSON.stringify(dup), SC.diffRows(SC.rowMap(dup), dup2).ops, false), JSON.stringify(dup2));
  assert.equal(SC.applyOps(JSON.stringify(dup), SC.diffRows(SC.rowMap(dup), dup3).ops, false), JSON.stringify(dup3));
  assert.equal(SC.diffRows(null, a).ops, null, '지도 없으면 full');
  assert.equal(SC.applyOps('{"a":1}', { del: [], put: [] }), null);
  assert.equal(SC.applyOps('[1]', { del: [], put: [['x', '1],[2']] }), null, '깨진 줄');
  // 순서가 바뀌면 ops 로 못 맞춤 → full · 억지로 만든 ops 는 해시가 안 맞음 → 받는 쪽이 need
  const s1 = [{ id: 1 }, { id: 2 }], s2 = [{ id: 2 }, { id: 1 }];
  assert.equal(SC.diffRows(SC.rowMap(s1), s2).ops, null);
  assert.notEqual(SC.fnv2(SC.applyOps(JSON.stringify(s1), { del: [], put: [] })), SC.fnv2(JSON.stringify(s2)));
  // 조각
  const big = full('preds', preds(3000), 1, 1);
  const parts = SC.splitItem(big, 48 * 1024);
  assert.ok(parts.length > 3);
  for (const p of parts) assert.ok(SC.jsonBytes(p) <= 48 * 1024, '조각 크기');
  const j = SC.joinParts([...parts].reverse());
  assert.equal(j.items[0].raw, big.raw); assert.equal(j.items[0].part, undefined);
  assert.deepEqual(SC.joinParts(parts.slice(1)).incomplete, ['preds']);
  const kr = full('k', '가'.repeat(30000) + '🎉'.repeat(5000), 1, 1);
  const kp = SC.splitItem(kr, 8000); for (const p of kp) assert.ok(SC.jsonBytes(p) <= 8000);
  assert.equal(SC.joinParts(kp).items[0].raw, kr.raw, '한글·이모지 조각');
});

test('T7 같은 조각 두 번 · 순서 바뀐 조각 · 덜 온 묶음은 적용 안 하고 10분 뒤 버림 · 확정 뒤 같은 묶음 다시 와도 그대로', () => {
  const c = clock(), m = mk(c);
  const items = [full('state', { positions: [1] }, 3, 1), full('preds', preds(500), 3, 2)];
  const parts = items.flatMap(it => SC.splitItem(it, 16 * 1024));
  const chunks = parts.map(p => [p]);
  const n = chunks.length;
  assert.ok(n > 3);
  // 거꾸로 · 두 번씩 (마지막 조각 하나는 빼고)
  for (let i = n - 1; i >= 1; i--) { const r1 = m.push({ batch: 'bat01', i, n, items: chunks[i] }, P); assert.equal(r1.done, false); m.push({ batch: 'bat01', i, n, items: chunks[i] }, P); }
  assert.equal(m.head, 0, '다 오기 전엔 적용 안 함'); assert.equal(m.get('state'), null);
  const r = m.push({ batch: 'bat01', i: 0, n, items: chunks[0] }, P);
  assert.equal(r.done, true); assert.equal(m.head, 2);
  assert.equal(m.get('preds'), items[1].raw); assert.deepEqual(r.acked, { state: 1, preds: 2 });
  const again = m.push({ batch: 'bat01', i: 2, n, items: chunks[2] }, P);
  assert.equal(again.done, true); assert.equal(again.dup, true); assert.equal(m.head, 2, '두 번째는 아무것도 안 바꿈');
  assert.deepEqual(readdirSync(path.join(m.dir, 'staging')), [], '확정 뒤 조각 지움');
  // 덜 온 묶음
  m.push({ batch: 'bat02', i: 0, n: 2, items: [full('journal', [1], 3, 9)] }, P);
  assert.equal(readdirSync(path.join(m.dir, 'staging')).length, 1);
  c.add(9 * 60e3);
  m.push({ batch: 'bat04', i: 0, n: 2, items: [] }, P);
  assert.equal(readdirSync(path.join(m.dir, 'staging')).filter(x => x.includes('bat02')).length, 1, '9분은 남김');
  c.add(2 * 60e3);
  m.push({ batch: 'bat03', i: 0, n: 2, items: [] }, P);
  assert.deepEqual(readdirSync(path.join(m.dir, 'staging')).filter(x => x.includes('bat02')), [], '10분 지난 묶음 버림');
  assert.equal(m.get('journal'), null);
  // 같은 묶음 이름이라도 다른 쪽·번호면 섞이지 않음
  const r2 = m.push({ batch: 'bat01', i: 0, n: 1, items: [full('journal', [2], 4, 1)] }, { owner: 'phone', epoch: 4 });
  assert.equal(r2.dup, undefined); assert.equal(m.get('journal'), '[2]');
  // 다시 켜도 그대로
  const m2 = new Mirror(m.dir, { now: c.now }).load();
  assert.equal(m2.head, 3); assert.equal(m2.get('preds'), items[1].raw); assert.equal(m2.get('journal'), '[2]');
});

test('T8 옛 번호 덮어쓰기: 낮은 (e,s) 무시 · 같은 것 두 번은 그대로 · rows base 틀림 → need · 해시 틀림 → 되돌리고 need', () => {
  const m = mk();
  m.push({ items: [full('state', { v: 'new' }, 5, 10)] }, { owner: 'server', epoch: 5 });
  const r1 = m.push({ items: [full('state', { v: 'old' }, 4, 99)] }, { owner: 'phone', epoch: 4 });
  assert.equal(m.getJSON('state').v, 'new', '옛 epoch 는 못 덮음'); assert.equal(r1.acked.state, 1);
  const r2 = m.push({ items: [full('state', { v: 'new' }, 5, 10)] }, { owner: 'server', epoch: 5 });
  assert.equal(r2.acked.state, 1); assert.equal(m.head, 1, '같은 것');
  const r3 = m.push({ items: [full('state', { v: 'other' }, 5, 10)] }, { owner: 'server', epoch: 5 });
  assert.deepEqual(r3.need, ['state'], '같은 순번인데 다른 값 → need'); assert.equal(r3.smax, 10);
  const r4 = m.push({ items: [full('state', { v: 'back' }, 5, 3)] }, { owner: 'server', epoch: 5 });
  assert.deepEqual(r4.need, ['state'], '순번이 뒤로 → need (smax 보고 더 크게)'); assert.equal(m.getJSON('state').v, 'new');
  // rows
  const a = preds(50); m.push({ items: [full('preds', a, 5, 11)] }, { owner: 'server', epoch: 5 });
  const rev = m.info('preds').rev;
  const b = [...a, { src: 'z', at: 1, market: 'Q' }];
  const d = SC.diffRows(SC.rowMap(a), b);
  const wrongBase = m.push({ items: [{ k: 'preds', e: 5, s: 12, base: rev - 1, kind: 'rows', ops: d.ops, h: SC.fnv2(JSON.stringify(b)) }] }, { owner: 'server', epoch: 5 });
  assert.deepEqual(wrongBase.need, ['preds']); assert.equal(m.get('preds'), JSON.stringify(a));
  const badHash = m.push({ items: [{ k: 'preds', e: 5, s: 12, base: rev, kind: 'rows', ops: d.ops, h: 'ffff:1' }] }, { owner: 'server', epoch: 5 });
  assert.deepEqual(badHash.need, ['preds']); assert.equal(m.get('preds'), JSON.stringify(a), '되돌림');
  const ok = m.push({ items: [{ k: 'preds', e: 5, s: 12, base: rev, kind: 'rows', ops: d.ops, h: SC.fnv2(JSON.stringify(b)) }] }, { owner: 'server', epoch: 5 });
  assert.deepEqual(ok.need, []); assert.equal(m.get('preds'), JSON.stringify(b));
  const badFull = m.push({ items: [{ ...full('journal', [1], 5, 13), h: 'x' }] }, { owner: 'server', epoch: 5 });
  assert.deepEqual(badFull.need, ['journal']);
  // 서버는 근무 뜻(run) 을 못 씀 · 안 보내는 키는 버림
  const dn = m.push({ items: [full('run', { run: true }, 5, 14), full('devId', 'x', 5, 15), full('state.bad', '{}', 5, 16)] }, { owner: 'server', epoch: 5 });
  assert.deepEqual(dn.deny.sort(), ['devId', 'run', 'state.bad']); assert.equal(m.get('run'), null);
  // 지우기
  m.push({ items: [{ k: 'preds', e: 6, s: 1, kind: 'del' }] }, { owner: 'phone', epoch: 6 });
  assert.equal(m.get('preds'), null); assert.equal(m.pull({ since: 0 }).items.find(x => x.k === 'preds').kind, 'del');
});

test('T18 큰 기록 바뀐 줄만: 2만 줄 중 3줄 → 10KB 안 · pull 은 ops 로 → 똑같은 글자 · 48KB 넘는 full 은 조각으로', () => {
  const c = clock(), m = mk(c);
  const a = preds(20000), rawA = JSON.stringify(a);
  // 처음: 조각 묶음으로 (각 조각 48KB 안)
  const parts = SC.splitItem(full('preds', a, 3, 1), 47 * 1024);
  assert.ok(parts.length > 20);
  parts.forEach((p, i) => { assert.ok(JSON.stringify({ batch: 'big001', i, n: parts.length, items: [p] }).length < 48 * 1024); m.push({ batch: 'big001', i, n: parts.length, items: [p] }, P); });
  assert.equal(m.get('preds'), rawA);
  const rev1 = m.info('preds').rev;
  // 3줄 바뀜
  const b = a.slice(); b[100] = { ...b[100], hit: true }; b[5000] = { ...b[5000], hit: false, p: 0.9 }; b.push({ src: 'ai', at: 2e12, market: 'KRW-NEW', horizonH: 4 });
  const d = SC.diffRows(SC.rowMap(a), b);
  const item = { k: 'preds', e: 3, s: 2, base: rev1, kind: 'rows', ops: d.ops, h: SC.fnv2(JSON.stringify(b)) };
  assert.ok(JSON.stringify({ batch: 'x', i: 0, n: 1, items: [item] }).length < 10 * 1024, 'push < 10KB');
  assert.deepEqual(m.push({ items: [item] }, P).need, []);
  const c2 = b.slice(1); const d2 = SC.diffRows(SC.rowMap(b), c2);
  m.push({ items: [{ k: 'preds', e: 3, s: 3, base: m.info('preds').rev, kind: 'rows', ops: d2.ops, h: SC.fnv2(JSON.stringify(c2)) }] }, P);
  // 받는 쪽: rev1 까지 가진 폰 → ops 두 번 → 똑같은 글자
  const p = m.pull({ since: rev1 });
  assert.deepEqual(p.items.map(x => x.kind), ['rows', 'rows']); assert.equal(p.items[0].base, rev1);
  assert.ok(JSON.stringify(p).length < 10 * 1024);
  let have = rawA;
  for (const it of p.items) { have = SC.applyOps(have, it.ops, false); assert.equal(SC.fnv2(have), it.h); }
  assert.equal(have, JSON.stringify(c2));
  // 다시 켠 뒤에도 oplog 로
  const m2 = new Mirror(m.dir, { now: c.now }).load();
  assert.deepEqual(m2.pull({ since: rev1 }).items.map(x => x.kind), ['rows', 'rows']);
  // 처음 받는 폰 (since 0) → full 조각
  const f = m2.pull({ since: 0, partBytes: 64 * 1024 });
  assert.ok(f.items.length > 5 && f.items.every(x => x.kind === 'full' && x.parts === f.items.length));
  assert.equal(SC.joinParts(f.items).items[0].raw, JSON.stringify(c2));
  // full=preds 로 다시 받기
  assert.equal(m2.pull({ since: m2.head, full: ['preds'] }).items[0].kind, 'full');
  // oplog 가 반쪽 줄로 끝나도 (쓰다 꺼짐) 다시 켜면 그 줄만 버림
  const op = path.join(m.dir, 'oplog.jsonl');
  require_fs().appendFileSync(op, '{"rev":999,"k":"pre');
  const m3 = new Mirror(m.dir, { now: c.now }).load();
  assert.equal(m3.pull({ since: rev1 }).items.length, 2);
  assert.ok(!readFileSync(op, 'utf8').includes('"rev":999'));
});
import * as fs from 'node:fs';
const require_fs = () => fs;

test('pull 나눠 받기: 키 순서(rev)대로 max 만큼 · upto 는 들어간 키까지 · more · 끝까지 받으면 모두 같음', () => {
  const m = mk();
  for (let i = 0; i < 20; i++) m.push({ items: [full('k' + i, 'x'.repeat(10000) + i, 3, i + 1)] }, P);
  const got = new Map(); let since = 0, pages = 0;
  for (;;) {
    const p = m.pull({ since, max: 30000 });
    pages++;
    for (const it of SC.joinParts(p.items).items) got.set(it.k, it.raw);
    assert.ok(p.upto >= since);
    since = p.upto;
    if (!p.more) break;
  }
  assert.ok(pages >= 5); assert.equal(got.size, 20); assert.equal(got.get('k7'), 'x'.repeat(10000) + 7); assert.equal(since, m.head);
});

test('T12 거울에 키가 안 남음: settings 의 키·서버 주소·서버 모드 빼고 · 다른 기록에 섞인 키 값도 가림', () => {
  const m = mk();
  const set = { ...KEYS, relayIP: '1.2.3.4', srvMode: 'handoff', srvScope: 'exit', mode: 'live', capitalKRW: 5, nested: { tgToken: 'x', ok: 1 } };
  const r = m.push({ items: [full('settings', set, 3, 1), full('journal', [{ note: 'oops ' + KEYS.bithumbSecret }], 3, 2)] }, P);
  assert.deepEqual(r.need, []);
  const s = m.getJSON('settings');
  assert.deepEqual(s, { mode: 'live', capitalKRW: 5, nested: { ok: 1 } });
  assert.equal(m.info('settings').h, SC.fnv2(m.get('settings')));
  const all = [m.get('settings'), m.get('journal'), ...readdirSync(path.join(m.dir, 'v')).map(f => readFileSync(path.join(m.dir, 'v', f), 'utf8')), readFileSync(path.join(m.dir, 'oplog.jsonl'), 'utf8'), readFileSync(path.join(m.dir, 'meta.json'), 'utf8'), JSON.stringify(m.pull({ since: 0 }))].join('\n');
  for (const v of Object.values(KEYS)) assert.ok(!all.includes(v), '값 없음 ' + v.slice(0, 3));
  for (const k of ['bithumbKey', 'relayIP', 'srvMode', 'srvScope']) assert.ok(!all.includes(`"${k}"`), k);
  assert.match(m.get('journal'), /oops \*\*\*/);
  assert.equal(statSync(m.dir).mode & 0o777, 0o700);
});
