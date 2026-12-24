// 🔁 v227 폰 ⇄ 서버 이어 매매 (앱 쪽): 기록 맞추기 계산 · 기록 나누기 · 보기만(leaseHold) · 주문 문지기 · 주인 확인 기록 → 결과 모르는 주문 · 넘기기 표시는 저장 안 함 · 텔레그램
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const C = await import('../../app/js/synccore.js');
const B = await import('../../app/js/bithumb.js');
const BR = await import('../../app/js/broker.js');
const LE = await import('../../app/js/lease.js');
const N = await import('../../app/js/notify.js');
const await_backup = await import('../../app/js/backup.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const exists = f => fs.existsSync(new URL('../../' + f, import.meta.url));

// ── 1. 공통 계산
const FIX = [
  { id: 1, market: 'KRW-A', x: 1 }, { id: 1, m: 'KRW-B' }, { src: 'TEAM', at: 5, market: 'KRW-A', horizonH: 4, v: 1 }, { src: 'TEAM', at: 5, market: 'KRW-A', v: 2 },
  { d: '2026-12-01', r: { a: 1 } }, { at: 9, market: 'KRW-C', pid: 'p' }, { at: 9, m: 'KRW-C' }, [1, 2], 'str', 7, null, { other: true }, { id: null, at: 1, m: 'X' },
];
test('🔁 synccore: rowId 는 store.js 와 같음 · fnv2 모양 · 두 지문 다름', () => {
  for (const x of FIX) assert.equal(C.rowId(x), S.rowId(x), JSON.stringify(x));
  assert.match(C.fnv2('abc'), /^[0-9a-f]{16}:3$/);
  assert.equal(C.fnv2('한글'), C.fnv2('한글')); assert.notEqual(C.fnv2('ab'), C.fnv2('ba'));
  const h = C.fnv2(''); assert.equal(h.slice(0, 8), '811c9dc5'); assert.notEqual(h.slice(0, 8), h.slice(8, 16));
  assert.deepEqual(C.NEWEST_FIRST, [...S.NEWEST_FIRST]);
});

let seed = 7;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
function mutate(a, nf) {
  a = a.slice();
  const r = rnd();
  if (r < 0.25) { const row = { src: 'TEAM', at: Math.floor(rnd() * 1e9), market: 'KRW-Z', v: rnd() }; if (nf) a.unshift(row); else a.push(row); }
  else if (r < 0.45 && a.length) { if (nf) a.pop(); else a.shift(); }
  else if (r < 0.75 && a.length) { const i = Math.floor(rnd() * a.length); a[i] = { ...a[i], v: rnd() }; }
  else if (r < 0.85) { a.push({ same: 1 }); a.push({ same: 1 }); }
  else if (a.length > 2) { const i = 1 + Math.floor(rnd() * (a.length - 2)); a.splice(i, 0, { mid: rnd() }); }
  return a;
}
test('🔁 synccore: 바뀐 줄만 (diffRows → applyOps) 은 글자까지 같은 결과 · 못 맞추면 통째로 (null) · 최신이 앞인 기록도', () => {
  for (const nf of [false, true]) {
    let prev = Array.from({ length: 30 }, (_, i) => ({ src: 'TEAM', at: i, market: 'KRW-A', v: i }));
    let map = C.diffRows(null, prev, nf).map, raw = JSON.stringify(prev), opsN = 0, fullN = 0;
    for (let n = 0; n < 400; n++) {
      const cur = mutate(prev, nf), d = C.diffRows(map, cur, nf), want = JSON.stringify(cur);
      if (d.ops) { opsN++; const got = C.applyOps(raw, d.ops, nf); assert.equal(got, want, `되살림 ${n}`); assert.equal(C.fnv2(got), C.fnv2(want)); } else fullN++;
      prev = cur; map = d.map; raw = want;
    }
    assert.ok(opsN > 150, `대부분 줄만 ${opsN}`); assert.ok(fullN > 0, '가운데 끼우기 등은 통째로');
  }
  // 가운데 끼우기 → 통째로
  const a = [{ id: 1 }, { id: 2 }], m = C.diffRows(null, a).map;
  assert.equal(C.diffRows(m, [{ id: 1 }, { id: 9 }, { id: 2 }]).ops, null);
  assert.equal(C.applyOps('{"a":1}', { put: [] }), null, '목록이 아니면 null (받는 쪽이 통째로)');
});
test('🔁 T18 큰 기록: 2만 줄에 3줄 바뀜 → 보내는 양 10KB 아래 · 되살리면 같음', () => {
  const big = Array.from({ length: 20000 }, (_, i) => ({ src: 'TEAM', at: 1e12 + i, market: 'KRW-A' + (i % 50), horizonH: 4, p: i, y: null }));
  const map = C.diffRows(null, big).map, cur = big.slice();
  for (const i of [5, 9000, 19999]) cur[i] = { ...cur[i], y: 1.5 };
  const d = C.diffRows(map, cur);
  assert.ok(d.ops); assert.equal(d.ops.put.length, 3); assert.ok(JSON.stringify(d.ops).length < 10 * 1024);
  assert.equal(C.applyOps(JSON.stringify(big), d.ops), JSON.stringify(cur));
});
test('🔁 T20 서버 synccore 와 같은 계산 (있으면)', async () => {
  if (!exists('server/synccore.mjs')) return;
  assert.equal(read('app/js/synccore.js'), read('server/synccore.mjs'), '두 파일은 글자까지 같아야 함');
  const SV = await import('../../server/synccore.mjs');
  for (const s of ['', 'abc', '한글 ✈️', JSON.stringify(FIX)]) assert.equal(SV.fnv2(s), C.fnv2(s));
  for (const x of FIX) assert.equal(SV.rowId(x), C.rowId(x));
  const a = [{ id: 1, v: 1 }, { id: 2 }, { same: 1 }, { same: 1 }], b = [{ id: 2 }, { same: 1 }, { same: 2 }, { id: 3 }];
  const d1 = C.diffRows(C.diffRows(null, a).map, b), d2 = SV.diffRows(SV.diffRows(null, a).map, b);
  assert.deepEqual(d2.ops, d1.ops);
  if (d1.ops) assert.equal(SV.applyOps(JSON.stringify(a), d1.ops, false), C.applyOps(JSON.stringify(a), d1.ops, false));
  for (const k of ['state', 'preds', 'srvHost', 'devId', 'settings.bad', 'pt.journal', 'run', 'tgStat']) assert.equal(SV.classify(k), C.classify(k), k);
});

// ── 2. 기록 나누기 (앱이 쓰는 모든 기록 이름)
test('🔁 T20 기록 나누기: 앱이 쓰는 기록 이름이 모두 auth·learn·deny 중 하나 · 비밀·기계 기록은 deny · 매매 기록은 auth', () => {
  const names = new Set();
  for (const f of fs.readdirSync(new URL('../../app/js/', import.meta.url))) {
    if (!f.endsWith('.js')) continue;
    const t = read('app/js/' + f);
    for (const m of t.matchAll(/\b(?:S\.)?(?:save|load)\(\s*'([A-Za-z0-9_]+)'/g)) names.add(m[1]);
    for (const m of t.matchAll(/'pt\.([A-Za-z0-9_]+)'/g)) names.add(m[1]);
  }
  assert.ok(names.size > 40, `이름 ${names.size}개`);
  const cls = {}; for (const k of names) { cls[k] = C.classify('pt.' + k); assert.ok(['auth', 'learn', 'deny'].includes(cls[k]), k); }
  for (const k of ['state', 'settings', 'journal', 'lastTick', 'tgSent', 'deskSt', 'deskLog', 'huntSt']) assert.equal(C.classify(k), 'auth', k);
  assert.equal(C.classify('run'), 'auth');
  for (const k of ['srvHost', 'srvRun', 'srvLease', 'devId', 'leaseMe', 'syncMeta', 'leaseOn', 'tgStat', 'idbAsk', 'idbGone', 'idbUsed', '__room', 'quotaLog', 'errlog', 'cacheSeen', 'newsCache', 'mcap', 'bkDay', 'o3d', 'sui']) assert.equal(C.classify(k), 'deny', k);
  for (const k of ['state.bad', 'pt.state.bad', 'pt.preds.bad2', 'x.y', '', 'a-b']) assert.equal(C.classify(k), 'deny', k);
  for (const k of [...S.IDB_KEYS, 'levels', 'tune', 'notes']) if (k !== 'deskLog') assert.equal(C.classify(k), 'learn', k);
  // 이 버전에서 정한 나눔 (바뀌면 일부러 고쳐야 함)
  const auth = Object.keys(cls).filter(k => cls[k] === 'auth').sort();
  assert.deepEqual(auth, ['deskLog', 'deskSt', 'huntSt', 'journal', 'lastTick', 'settings', 'state', 'tgSent'].filter(k => names.has(k)).sort());
  // 설정의 비밀 칸은 늘 뺌
  const sec = { bithumbKey: 'K', bithumbSecret: 'S', claudeKey: 'C', relayKey: 'R', tgToken: 'T', tgChat: '1', relayIP: '1.2.3.4', srvMode: 'handoff', srvScope: 'exit', capitalKRW: 5 };
  assert.deepEqual(C.stripSettings(sec), { capitalKRW: 5 });
  const { SECRET_KEYS } = await_backup;
  for (const k of SECRET_KEYS) assert.ok(C.SETTINGS_DROP.includes(k), k);
});

// ── 3. 보기만 (leaseHold)
test('🔁 store: leaseHold → roWatch · 보유·일지·사냥·마지막 점검·텔레그램 표시 안 씀 · importRaw 는 됨 (조용히) · onWrite', () => {
  const seen = [];
  const off = S.onWrite((k, quiet) => seen.push([k, quiet]));
  S.save('state', { ...S.DEFAULT_STATE, positions: [{ id: 'a' }] });
  S.setLeaseHold('lease');
  try {
    assert.equal(S.roWatch(), true);
    for (const k of ['state', 'journal', 'huntSt', 'lastTick', 'tgSent', 'deskSt', 'deskLog']) assert.equal(S.RO_SKIP.has(k), true, k);
    const before = localStorage.getItem('pt.state');
    assert.equal(S.save('state', { positions: [] }), null); assert.equal(localStorage.getItem('pt.state'), before, '안 씀');
    seen.length = 0;
    assert.equal(S.importRaw('state', JSON.stringify({ ...S.DEFAULT_STATE, positions: [{ id: 'srv' }] })), true);
    assert.equal(S.state().positions[0].id, 'srv');
    assert.deepEqual(seen, [['state', true]], '받은 값은 조용히 (다시 보내지 않음)');
    S.importRaw('levels', null); assert.equal(localStorage.getItem('pt.levels'), null);
  } finally { S.setLeaseHold(''); off(); }
  assert.equal(S.roWatch(), false);
  seen.length = 0; const off2 = S.onWrite((k, q) => seen.push([k, q])); S.save('levels', { x: 1 }); off2();
  assert.deepEqual(seen, [['levels', false]]);
});

// ── 4. 주문 문지기
const mkRes = (status, j) => ({ ok: status < 400, status, text: async () => (j == null ? '' : JSON.stringify(j)), json: async () => j });
test('🔁 bithumb: 주문·취소에만 주인 머리말 · 조회는 그대로 · 주인이 아니면 보내지 않고 409 fenced · 전달 서버 409 pt_* → fenced + onFenced · unknownErr 아님', async () => {
  const calls = [];
  const f = async (u, init) => { calls.push({ u, init }); if (init.method === 'GET') return mkRes(200, []); return mkRes(200, { uuid: 'u1' }); };
  const api = new B.Bithumb({ key: 'k', secret: 's', base: 'https://1-2-3-4.sslip.io', relayKey: 'rk' }, f);
  let can = true, fencedN = 0;
  api.gate = { headers: (body, m, p, o) => { if (!can) throw LE.fenced(); return { 'x-pt-owner': 'phone', 'x-pt-epoch': '7', 'x-pt-dev': 'd', 'x-pt-ord': LE.ordOf(body, m, o.params, { test: o.test, now: 5 }) }; }, onFenced: () => { fencedN++; } };
  await api.accounts(); assert.equal(calls[0].init.headers['x-pt-owner'], undefined, '조회는 머리말 없음');
  await api.buyMarketKRW('KRW-XRP', 6000);
  const h = calls[1].init.headers; assert.equal(h['x-pt-owner'], 'phone'); assert.equal(h['x-pt-epoch'], '7');
  const ord = JSON.parse(Buffer.from(h['x-pt-ord'], 'base64url').toString()); assert.deepEqual(ord, { m: 'KRW-XRP', s: 'bid', t: 'price', p: 6000, v: null, ct: 5 });
  assert.ok(h['x-pt-ord'].length < 600); assert.equal(/authorization|secret/i.test(Buffer.from(h['x-pt-ord'], 'base64url').toString()), false);
  await api.cancel('uu'); assert.deepEqual(JSON.parse(Buffer.from(calls[2].init.headers['x-pt-ord'], 'base64url').toString()), { u: 'uu', ct: 5 });
  api.ptTest = true; await api.sellMarket('KRW-XRP', 1); assert.equal(JSON.parse(Buffer.from(calls[3].init.headers['x-pt-ord'], 'base64url').toString()).x, 1, '주문 시험 표시');
  can = false; const n = calls.length;
  await assert.rejects(api.buyMarketKRW('KRW-XRP', 6000), e => e.kind === 'fenced' && e.status === 409 && BR.unknownErr(e) === false);
  assert.equal(calls.length, n, '보내지 않음');
  // 전달 서버가 막음
  const api2 = new B.Bithumb({ key: 'k', secret: 's', base: 'https://x', relayKey: 'rk' }, async () => mkRes(409, { error: { name: 'pt_fenced', message: 'x', epoch: 9, holder: 'server' } }));
  api2.gate = { headers: () => ({}), onFenced: (nm, info) => { fencedN++; assert.equal(nm, 'pt_fenced'); assert.equal(info.epoch, 9); } };
  await assert.rejects(api2.sellMarket('KRW-XRP', 1), e => e.kind === 'fenced' && e.fence === 'pt_fenced' && !BR.unknownErr(e) && /서버가 매매 중/.test(e.message));
  assert.equal(fencedN, 1);
  const api3 = new B.Bithumb({ key: 'k', secret: 's', base: 'https://x', relayKey: 'rk' }, async () => mkRes(409, { error: { name: 'pt_old' } }));
  api3.gate = { headers: () => ({}) };
  await assert.rejects(api3.sellMarket('KRW-XRP', 1), e => e.kind === 'fenced' && /새로 고침/.test(e.message));
  // 빗썸 자체 409 (pt_ 아님)는 예전 그대로 api
  const api4 = new B.Bithumb({ key: 'k', secret: 's' }, async () => mkRes(409, { error: { name: 'dup', message: 'x' } }));
  await assert.rejects(api4.sellMarket('KRW-XRP', 1), e => e.kind === 'api');
});
test('🔁 T11 서버 없음: relayIP 없음 · /pt/fence 404·off → 머리말 없음 · 주문 막지 않음 (v226 그대로)', async () => {
  for (const [cfg, res] of [[{}, null], [{ relayIP: '1.2.3.4', relayKey: 'k' }, mkRes(404, null)], [{ relayIP: '1.2.3.4', relayKey: 'k' }, { ok: true, status: 200, text: async () => 'off' }]]) {
    const ls = mkLS();
    const l = LE.makeLease({ S: fakeHold(), ls, cfg: () => cfg, fetchImpl: async () => res });
    await l.checkFence();
    assert.equal(l.on, false); assert.equal(l.canOrder(), true); assert.deepEqual(l.gate.headers({ market: 'KRW-A', side: 'bid' }, 'POST', '/v1/orders', {}), {});
  }
  // 켜져 있으면 확인 전까지 막음
  const l2 = LE.makeLease({ S: fakeHold(), ls: mkLS(), cfg: () => ({ relayIP: '1.2.3.4' }), fetchImpl: async () => ({ ok: true, status: 200, text: async () => 'on' }) });
  await l2.checkFence(); assert.equal(l2.on, true); assert.equal(l2.canOrder(), false);
  assert.throws(() => l2.gate.headers({}, 'POST', '/v1/orders', {}), e => e.kind === 'fenced');
  // 연결이 안 되면 지난 값 그대로 (처음 켤 때 지난번 'on' 이었으면 확인 중 = 막음)
  const ls3 = mkLS(); ls3.setItem('pt.leaseOn', '1');
  const l3 = LE.makeLease({ S: fakeHold(), ls: ls3, cfg: () => ({ relayIP: '1.2.3.4' }), fetchImpl: async () => { throw new TypeError('x'); } });
  await l3.checkFence(); assert.equal(l3.on, null); assert.throws(() => l3.gate.headers({}, 'POST', '/v1/orders', {}), /확인 중/);
});
function mkLS() { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), get length() { return m.size; }, key: i => [...m.keys()][i] ?? null }; }
function fakeHold() { const o = { hold: '', setLeaseHold: w => { o.hold = w; } }; return o; }

// ── 5. 끝난 주문 기록 · 주인 확인 기록 → 결과 모르는 주문
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
test('🔁 T16 broker: 끝난 주문은 intentLog (200개 · 24시간) · fenceIntents 는 이미 아는 주문·시험 주문·취소를 뺌 · 모양대로', () => {
  const st = { orderIntents: [], positions: [{ id: 'P1', market: 'KRW-B', qty: 3, mode: 'live' }] };
  const br = new BR.Broker({}, { mode: 'live' }, { state: () => st, save: () => {} });
  for (let i = 0; i < 205; i++) br._done(st, { id: 'x' + i, at: 1000 + i, side: 'bid', market: 'KRW-Z' });
  assert.equal(st.intentLog.length, 200); assert.equal(st.intentLog[0].id, 'x5');
  const old = { intentLog: [{ id: 'o', at: 1, end: 2, side: 'bid', market: 'KRW-Z' }] }; BR.logIntent(old, { id: 'n', at: 5, side: 'ask', market: 'KRW-Z' }, 2 + 25 * 3600e3); assert.deepEqual(old.intentLog.map(x => x.id), ['n'], '24시간 지난 것은 버림');
  const T = 1_700_000_000_000;
  st.intentLog = [{ id: 'k', at: T, end: T + 3000, side: 'bid', market: 'KRW-A' }];
  st.orderIntents = [{ id: 'live', at: T + 60e3, side: 'ask', market: 'KRW-D', qty: 3 }];
  const J = [
    { at: T + 1, e: 4, o: 'phone', d: 'dd', mth: 'POST', ord: b64({ m: 'KRW-A', s: 'bid', t: 'price', p: 6000, v: null, ct: T + 1000 }) }, // 끝난 기록이 덮음
    { at: T + 2, e: 4, o: 'phone', mth: 'POST', ord: { m: 'KRW-D', s: 'ask', t: 'market', p: null, v: 3, ct: T + 61e3 } }, // 남은 기록이 덮음
    { at: T + 3, e: 4, o: 'phone', mth: 'POST', ord: { m: 'KRW-C', s: 'bid', t: 'price', p: 7000, v: null, ct: T + 99e3, x: 1 } }, // 시험 주문
    { at: T + 4, e: 4, o: 'phone', mth: 'DELETE', ord: { u: 'z', ct: T + 99e3 } },
    { at: T + 5, e: 4, o: 'phone', mth: 'POST', ord: b64({ m: 'KRW-C', s: 'bid', t: 'price', p: 7000, v: null, ct: T + 200e3 }) },
    { at: T + 6, e: 4, o: 'phone', mth: 'POST', ord: { m: 'KRW-C', s: 'bid', t: 'limit', p: 100, v: 70, ct: T + 300e3 } },
    { at: T + 7, e: 4, o: 'phone', mth: 'POST', ord: { m: 'KRW-B', s: 'ask', t: 'limit', p: 120, v: 3, ct: T + 400e3 } },
    { at: T + 8, mth: 'POST', ord: 'garbage' },
  ];
  const out = BR.fenceIntents(J, st, T + 500e3, 0.0004);
  assert.equal(out.length, 3);
  assert.deepEqual({ ...out[0], id: 'x' }, { id: 'x', at: T + 5, /* 🔁 v227 검사: 서버(펜스) 시각 */ sess: 'fence', side: 'bid', market: 'KRW-C', coinBefore: NaN, krwBefore: NaN, name: 'C', fence: { e: 4, o: 'phone' }, krw: 7000, price: 0, src: 'j:' + (T + 5) + ':4:phone:KRW-C:bid:price:7000:0' /* 🔁 반복 7: 출처 */ });
  assert.deepEqual(out[1].lims, [{ price: 100, vol: 70 }]); assert.ok(Math.abs(out[1].krw - 7000 * 1.0004) < 1e-6);
  assert.equal(out[2].posId, 'P1'); assert.equal(out[2].ls, '?'); assert.equal(out[2].reason, 'stop'); assert.equal(out[2].qty, 3);
  assert.ok(out.every(x => BR.isOldIntent(x)), '모두 옛 기록 (빗썸 주문 목록으로 맞춤)');
  assert.equal(new Set(out.map(x => x.id)).size, 3);
});
test('🔁 T1b 폰이 상태를 보내기 전에 꺼짐: 주인 확인 기록의 매수 → 빗썸 주문 목록에서 한 번만 · 걸려 있던 주문은 취소 · 두 번째 매수 없음', async () => {
  const T = Date.now() - 120e3, posts = [], cancels = [];
  const api = {
    orders: async ({ state }) => state === 'wait' ? [{ uuid: 'w1', side: 'bid', ord_type: 'limit', price: '100', volume: '70', created_at: new Date(T + 1500).toISOString() }]
      : state === 'done' ? [{ uuid: 'd1', side: 'bid', ord_type: 'limit', price: '100', volume: '70', executed_volume: '40', created_at: new Date(T + 1500).toISOString() }] : [],
    order: async u => ({ uuid: u, state: 'done', ord_type: 'limit', price: '100', executed_volume: '40', trades: [{ volume: '40', funds: '4000' }], paid_fee: '1.6' }),
    cancel: async u => { cancels.push(u); return {}; },
    accounts: async () => [{ currency: 'KRW', balance: '1000' }, { currency: 'C', balance: '40' }],
    buyMarketKRW: async () => { posts.push(1); }, buyLimit: async () => { posts.push(1); },
  };
  const st = { orderIntents: [], positions: [] };
  const [it] = BR.fenceIntents([{ at: T + 1500, e: 3, o: 'phone', mth: 'POST', ord: { m: 'KRW-C', s: 'bid', t: 'limit', p: 100, v: 70, ct: T + 1000 } }], st, Date.now(), 0.0004);
  st.orderIntents.push(it);
  const br = new BR.Broker(api, { mode: 'live', feePct: 0.04 }, { state: () => st, save: () => {} });
  const f = await br.reconcileBuy(it, 100);
  assert.deepEqual(cancels, ['w1'], '걸려 있던 앱 주문 취소');
  assert.equal(f.qty, 40); assert.equal(f.avg, 100); assert.equal(posts.length, 0, '다시 사지 않음');
});

// ── 6. 엔진: 넘기기 · 범위 표시는 저장 안 함 · takeover
async function engine() {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : k === 'log' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp' });
  e.st.kill = false; e.st.positions = []; e.st.cash = 1e6;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.start = function () { this.timer = 1; this.started = (this.started || 0) + 1; }; e.stop = function () { this.timer = null; };
  e.settleIntents = async () => {};
  return { e, said };
}
test('🔁 T13 엔진: drainHold · srvNoBuy 는 새 매수만 막음 · 저장 안 함 · st.kill 그대로', async () => {
  const { e } = await engine();
  assert.equal(e.block(e.ph(), 'KRW-AAA'), '');
  e.drainHold = true;
  assert.match(e.block(e.ph(), 'KRW-AAA'), /넘기는 중/); assert.match(e.orderNo('KRW-AAA'), /넘기는 중/);
  e.save();
  const raw = localStorage.getItem('pt.state');
  assert.equal(/drainHold|srvNoBuy/.test(raw), false); assert.equal(JSON.parse(raw).kill, false);
  e.drainHold = false; e.srvNoBuy = true;
  assert.match(e.block(e.ph(), 'KRW-AAA'), /손절·매도만/); assert.match(e.orderNo('KRW-AAA'), /손절·매도만/);
  e.srvNoBuy = false; assert.equal(e.orderNo('KRW-AAA'), '');
  S.setLeaseHold('lease'); try { assert.match(e.block(e.ph(), 'KRW-AAA'), /서버가 매매 중/); } finally { S.setLeaseHold(''); }
});
test('🔁 엔진 takeover (서버 앱): 받은 기록 다시 읽기 · 주인 확인 기록 주문 합침 · 범위 exit·근무 꺼짐이면 새 매수 안 함 · 보유 있으면 감시 시작 · kill 그대로', async () => {
  const { e, said } = await engine();
  const T = Date.now() - 60e3;
  S.importRaw('state', JSON.stringify({ ...S.DEFAULT_STATE, kill: true, positions: [{ id: 'P', market: 'KRW-B', name: '비', qty: 2, entry: 100, cost: 200, stop: 90, target: 120, openedAt: T, mode: 'live' }], orderIntents: [] }));
  const r = e.takeover({ scope: 'full', run: { run: true, auto: false, kill: true }, fenceIntents: [{ at: T, e: 2, o: 'phone', mth: 'POST', ord: { m: 'KRW-B', s: 'ask', t: 'market', p: null, v: 2, ct: T } }] });
  assert.equal(r.ok, true); assert.equal(r.intents, 1); assert.equal(e.timer, 1); assert.equal(e.st.kill, true, 'kill 그대로');
  assert.equal(e.st.orderIntents[0].posId, 'P'); assert.equal(S.state().orderIntents.length, 1, '저장함');
  assert.equal(e.srvNoBuy, false); assert.equal(e.drainHold, false);
  assert.ok(said.some(t => /서버가 넘겨받았어요/.test(t)));
  e.timer = null; e.takeover({ scope: 'exit', run: { run: true } }); assert.equal(e.srvNoBuy, true);
  e.timer = null; e.takeover({ scope: 'full', run: { run: false } }); assert.equal(e.srvNoBuy, true, '폰 근무가 꺼져 있었으면 감시만'); assert.equal(e.timer, 1, '보유가 있으니 감시');
  S.importRaw('state', JSON.stringify({ ...S.DEFAULT_STATE, positions: [], orderIntents: [] }));
  e.timer = null; e.takeover({ scope: 'full', run: { run: false } }); assert.equal(e.timer, null, '할 일 없으면 안 켬');
});
test('🔁 엔진 roTick: 확인 몇 초(wake)는 다시 읽지 않고 말 없음 · 서버 주인(lease)이면 보기만 · 풀리면 다시 읽음', async () => {
  const { e, said } = await engine();
  e.st.positions = [{ id: 'mine' }];
  S.setLeaseHold('wake'); assert.equal(e.roTick(), true); assert.equal(e.st.positions[0]?.id, 'mine', '안 다시 읽음'); assert.equal(said.length, 0);
  S.setLeaseHold(''); assert.equal(e.roTick(), false); assert.equal(e.st.positions[0]?.id, 'mine');
  S.setLeaseHold('lease'); e.roTick(); assert.ok(said.some(t => /서버가 매매 중 · 이 폰은 보기만/.test(t)));
  S.setLeaseHold(''); e.roTick(); assert.equal(said.some(t => /다른 창이 닫혀/.test(t)), false, '창 말은 안 함');
});

// ── 7. 텔레그램
test('🔁 T14 tgPrime: 받은 보유는 새 매수로 다시 알리지 않음 · 그 뒤 새로 산 것만', async () => {
  const sent = [];
  N.tgReset(); N.tgDeps({ cfg: () => ({ tgOn: true, tgToken: '123456789:AAHfakeFakeFakeFakeFakeFake_x-yz', tgChat: '987654321' }), fetch: async (u, i) => { sent.push(JSON.parse(i.body).text); return { ok: true, json: async () => ({ ok: true }) }; }, later: () => {} });
  const now = Date.now();
  const eng = { cfg: { tgOn: true, tgToken: '123456789:AAHfakeFakeFakeFakeFakeFake_x-yz', tgChat: '987654321', mode: 'live' }, st: { positions: [{ id: 'imp', market: 'KRW-A', name: '에이', qty: 1, entry: 100, cost: 6000, openedAt: now }] } };
  N.tgPrime(eng); N.tgWatch(eng); await new Promise(r => setTimeout(r, 20));
  assert.equal(N.tgQueue().length + sent.length, 0, '받은 보유는 안 보냄');
  eng.st.positions.push({ id: 'new', market: 'KRW-B', name: '비', qty: 1, entry: 100, cost: 6000, openedAt: now });
  N.tgWatch(eng); await new Promise(r => setTimeout(r, 20));
  assert.equal(N.tgQueue().length + sent.length, 1);
  N.tgReset();
});

// ── 8. 연결 (화면 · 서비스 워커)
test('🔁 연결: sw FILES · 설정 칸 · 배지 · 넘겨받는 중 · 문지기 · 화면 다시 보임 확인이 먼저 · 텔레그램 주인만 · 백업 빼기', () => {
  const sw = read('app/sw.js'), main = read('app/js/main.js'), html = read('app/index.html');
  assert.match(sw, /^const V = 'pt-v226.8';$/m);
  for (const f of ['lease.js', 'sync.js', 'synccore.js']) assert.ok(sw.includes(`'js/${f}'`), f);
  assert.ok(html.includes('<option value="handoff">🔁 이어 매매 (추천)')); assert.ok(html.includes('name="srvScope"')); assert.ok(html.includes('id="srv-badge"')); assert.ok(html.includes('id="srv-hand"'));
  assert.equal(S.DEFAULT_SETTINGS.srvScope, 'full'); assert.equal(LE.policyOf({ srvMode: 'handoff' }), 'handoff'); assert.equal(LE.policyOf({ srvMode: 'zz' }), 'off');
  assert.ok(main.indexOf('setOrderGate(lease.gate)') > 0);
  const wake = main.indexOf("if (document.visibilityState === 'visible') lease.wake()"), old = main.indexOf("if (document.visibilityState === 'visible' && engine.timer) { keepAwake();");
  assert.ok(wake > 0 && old > wake, '화면이 다시 보이면 주인 확인이 엔진 재개보다 먼저');
  assert.match(main, /tgMute\(v\.on !== false \? !v\.canOrder/);
  assert.match(main, /서버가 매매 중엔 불러오기 안 돼요/);
  for (const k of ['devId', 'leaseMe', 'syncMeta', 'leaseOn']) assert.ok(await_backup.SKIP.has(k), k);
  for (const [k, v] of Object.entries(LE.LMSG)) assert.ok(v.length <= 40 || k === 'NO_TG' || k === 'NO_KEYS' || k === 'OFF_POL', k); // NO_TG · NO_KEYS · OFF_POL(15회차) 는 배지가 아니라 한 번 알림 (say)
  assert.equal(LE.LMSG.WAIT, '☁️ 서버에서 넘겨받는 중'); assert.equal(LE.LMSG.NET_CUT, '☁️ 서버 연결이 안 돼요 · 이 폰은 주문 못 해요');
  for (const f of ['lease.js', 'sync.js', 'synccore.js']) assert.equal(/claude-|opus|sonnet|haiku/i.test(read('app/js/' + f)), false, '모델 이름 없음 ' + f);
});
