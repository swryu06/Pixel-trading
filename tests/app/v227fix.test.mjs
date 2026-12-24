// 🔁 v227 검사 고침 (앱 쪽) 되돌아가지 않게: 주문 흐름 세대 · 펜스 꺼짐 보기만 · 화면 다시 보임 · 기록 맞추기 · 저장 · 결과 모르는 주문
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const RS = await import('../../app/js/store.js');
const { makeSync, batchesOf, bytesOf, MERGE_KEYS } = await import('../../app/js/sync.js');
const { makeLease, LMSG, ordOf, polAtOf } = await import('../../app/js/lease.js');
const { Bithumb } = await import('../../app/js/bithumb.js');
const { Broker, fenceIntents } = await import('../../app/js/broker.js');
const { fnv2 } = await import('../../app/js/synccore.js');

const RELAY = 'https://13-124-119-8.sslip.io';
const res = (status, j, text) => ({ ok: status < 400, status, json: async () => j, text: async () => (text ?? (j == null ? '' : JSON.stringify(j))) });
function mkLS() { const m = new Map(); return { m, getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), get length() { return m.size; }, key: i => [...m.keys()][i] ?? null }; }
function fakeStore(idb = []) {
  const ls = mkLS(), big = new Map(), cbs = []; let hold = '';
  const put = (k, raw) => { if (idb.includes(k)) big.set(k, raw); else ls.setItem('pt.' + k, raw); };
  const S = {
    ls, IDB_KEYS: idb,
    rawOf: k => (idb.includes(k) ? (big.has(k) ? big.get(k) : null) : ls.getItem('pt.' + k)),
    importRaw(k, raw) { if (raw == null) { big.delete(k); ls.removeItem('pt.' + k); } else put(k, String(raw)); for (const f of cbs) f(k, true); return true; },
    save(k, v) { put(k, JSON.stringify(v)); for (const f of cbs) f(k, false); return v; },
    del(k) { big.delete(k); ls.removeItem('pt.' + k); for (const f of cbs) f(k, false); },
    onWrite: cb => { cbs.push(cb); return () => {}; },
    mergeRaw: RS.mergeRaw,
    setLeaseHold: w => { hold = w || ''; }, get hold() { return hold; },
  };
  return S;
}
const ordHdr = h => JSON.parse(Buffer.from(h['x-pt-ord'], 'base64url').toString());

test('주문 흐름 세대: 주인을 잃었다 다시 얻어도 그 전에 시작한 흐름은 주문 못 함 · 새 흐름은 됨 · 주문 기록 id 와 방향 머리말', async () => {
  const S = fakeStore(), sent = [];
  const lz = makeLease({ side: 'server', S, ls: S.ls, cfg: () => ({ relayIP: '13.124.119.8' }), fetchImpl: async () => res(404, null), setT: () => 0 });
  lz.serverLease({ on: true, holder: 'server', epoch: 2, me: true });
  const api = new Bithumb({ key: 'k', secret: 's', base: RELAY, relayKey: 'rk' }, async (u, init) => { sent.push(init); return res(201, { uuid: 'u' + sent.length, state: 'done' }); });
  api.gate = lz.gate;
  const br = new Broker(api, { mode: 'live' }, { state: () => ({ positions: [], orderIntents: [] }), save: () => {} });
  const old = br._bound(); assert.equal(old.api.ptGen, lz.gate.gen);
  const it = old._mark({ id: 'it-1' }); void it;
  await old.api.sellMarket('KRW-XRP', 1);
  const h = sent[0].headers; assert.equal(h['x-pt-side'], 'ask'); assert.equal(ordHdr(h).i, 'it-1', '주문 기록 id 를 함께');
  assert.equal(api.ptIt, undefined, '사본에만 (원본은 그대로)');
  lz.serverLease({ on: true, holder: 'phone', epoch: 3, me: false });
  lz.serverLease({ on: true, holder: 'server', epoch: 4, me: true });
  const n = sent.length;
  await assert.rejects(old.api.buyMarketKRW('KRW-XRP', 6000), e => e.kind === 'fenced');
  assert.equal(sent.length, n, '옛 흐름은 보내지 않음');
  const nw = br._bound(); await nw.api.buyMarketKRW('KRW-XRP', 6000);
  assert.equal(sent.length, n + 1); assert.equal(sent[n].headers['x-pt-side'], 'bid');
  await nw.api.cancel('abc'); assert.equal(sent[n + 1].headers['x-pt-side'], 'del');
  assert.equal(ordOf(null, 'POST', { market: 'KRW-A', side: 'bid', ord_type: 'price', price: 6000 }, { now: 1, it: 'x9' }).length > 0, true);
});

test('펜스가 켜져 있다 꺼짐: 매매 주인이 아니던 폰·서버는 보기만 (근무를 다시 켜면 풀림) · 주인이던 쪽은 그대로', async () => {
  let fence = 'on';
  const mk = () => { const S = fakeStore(); return { S, l: makeLease({ side: 'phone', S, ls: S.ls, cfg: () => ({ relayIP: '13.124.119.8', relayKey: 'rk', srvMode: 'handoff' }), fetchImpl: async u => (String(u).includes('/pt/fence') ? res(200, null, fence) : String(u).includes('/lease/hb') ? res(200, { ok: true, on: true, epoch: 5, holder: 'server', phase: 'held', me: false }) : res(200, { ok: true, state: 'view', epoch: 5, holder: 'server' })), setT: () => 0, hidden: () => true, run: () => ({ run: false }) }) }; };
  const { S, l } = mk();
  await l.checkFence(); assert.equal(l.on, true);
  fence = 'off'; await l.checkFence();
  assert.equal(l.on, false); assert.equal(l.L.offHold, true); assert.equal(l.canOrder(), false); assert.equal(S.hold, 'lease');
  assert.throws(() => l.gate.headers(null, 'POST', '/v1/orders', { params: { market: 'KRW-A', side: 'bid', ord_type: 'price', price: 6000 } }), e => e.kind === 'fenced' && e.message === LMSG.OFF_HOLD);
  l.clearOffHold(); assert.equal(l.canOrder(), true); assert.deepEqual(l.gate.headers(null, 'POST', '/v1/orders', {}), {}, '예전(v226) 그대로');
  // 서버 앱: 폰이 주인일 때 꺼짐 → 보기만 · 예전 근무 되살리기 안 함
  const S2 = fakeStore(); let legacyN = 0;
  const sv = makeLease({ side: 'server', S: S2, ls: S2.ls, cfg: () => ({}), fetchImpl: async () => res(404, null), setT: () => 0, legacy: () => { legacyN++; } });
  sv.serverLease({ on: false, holder: 'phone' });
  assert.equal(sv.L.offHold, true); assert.equal(sv.canOrder(), false); assert.equal(legacyN, 0);
  const S3 = fakeStore(); const sv2 = makeLease({ side: 'server', S: S3, ls: S3.ls, cfg: () => ({}), fetchImpl: async () => res(404, null), setT: () => 0, legacy: () => { legacyN++; } });
  sv2.serverLease({ on: true, holder: 'server', epoch: 3, me: true });
  sv2.serverLease({ on: false, holder: 'server' }); assert.equal(sv2.L.offHold, false, '주인이던 서버는 그대로'); assert.equal(sv2.canOrder(), true);
  assert.equal(polAtOf({}), 0); assert.equal(polAtOf({ srvMode: 'view' }), 1); assert.equal(polAtOf({ srvMode: 'view', srvPolAt: 99 }), 99);
});

test('화면 다시 보임: 2초 안에 답이 없으면 주인이라고 믿지 않음 (보기만 · 확인 중) → 확인되면 받아 넣지 않고 이어서', async () => {
  const S = fakeStore(); let down = true;
  const l = makeLease({ side: 'phone', S, ls: S.ls, cfg: () => ({ relayIP: '13.124.119.8', relayKey: 'rk', srvMode: 'handoff' }), fetchImpl: async u => { if (String(u).includes('/pt/fence')) return res(200, null, 'on'); if (down) throw new TypeError('Load failed'); return res(200, { ok: true, on: true, epoch: 7, holder: 'phone', phase: 'held', me: true }); }, setT: () => 0, hidden: () => false, run: () => ({ run: true }) });
  await l.checkFence();
  Object.assign(l.L, { me: true, imported: true, epoch: 7, holder: 'phone', known: true }); S.ls.setItem('pt.leaseMe', '7');
  await l.wake();
  assert.equal(l.holding, false); assert.equal(l.L.unconf, true); assert.equal(l.canOrder(), false); assert.equal(S.hold, 'wake', '확인 중 (보기만 · 다시 읽지 않음)');
  down = false; await l.beat(); await new Promise(r => setTimeout(r, 5));
  assert.equal(l.holding, true); assert.equal(l.L.unconf, false); assert.equal(S.hold, '');
});

test('기록 맞추기: 읽히지 않는 기록을 지움으로 보내지 않음 · 앱이 지운 것만 · 키가 섞인 기록은 안 보냄 · 일지는 보유와 함께 첫 묶음', async () => {
  const S = fakeStore(['preds']);
  const sy = makeSync({ S, ls: S.ls, side: 'phone', now: () => 1e12 });
  S.save('levels', { a: 1 }); S.save('preds', [{ at: 1 }]); S.save('settings', { mode: 'live', bithumbKey: 'BK-abcdef1234567', tgChat: '987654321' });
  let t = await sy.take({ epoch: 1, all: true });
  sy.ack(Object.fromEntries(t.items.map((x, i) => [x.k, i + 1])), []);
  // 큰 저장소가 늦게 열림 → preds 가 안 읽힘 (null) · 지움 아님
  S.IDB_KEYS.length = 0; S.importRaw('preds', null); S.IDB_KEYS.push('preds');
  sy.changed?.({ scan: true });
  t = await sy.take({ epoch: 1, all: true });
  assert.equal(t.items.some(x => x.k === 'preds' && x.kind === 'del'), false, '읽히지 않는 것은 지움이 아님');
  S.del('levels'); t = await sy.take({ epoch: 1 });
  assert.ok(t.items.some(x => x.k === 'levels' && x.kind === 'del'), '앱이 지운 것은 보냄');
  S.save('chiefLog', [{ at: 1, text: 'key BK-abcdef1234567' }]); t = await sy.take({ epoch: 1 });
  assert.equal(t.items.some(x => x.k === 'chiefLog'), false, '키 값이 섞인 기록은 안 보냄');
  S.save('chiefLog', [{ at: 1, text: '987654321' }]); t = await sy.take({ epoch: 1 });
  assert.ok(t.items.some(x => x.k === 'chiefLog'), '숫자뿐인 값(텔레그램 방 번호)은 키로 보지 않음');
  const its = [{ k: 'preds', raw: 'x'.repeat(10) }, { k: 'journal', raw: '[]' }, { k: 'state', raw: '{}' }, { k: 'levels', raw: '한'.repeat(100) }];
  const bs = batchesOf(its, { batchMax: 200 });
  assert.deepEqual(bs[0].map(x => x.k).sort(), ['journal', 'state']);
  assert.ok(bs.length >= 3, '한글은 바이트로 셈 (글자 수가 아님)'); assert.ok(bytesOf('한') === 3);
  assert.ok(MERGE_KEYS.includes('journal'));
});

test('기록 받기: 폰에만 있는 일지 줄은 서버 일지와 합침 · 거울이 새로 시작하면(gen) 처음부터 · 같은 gen 은 그대로', () => {
  const S = fakeStore();
  const sy = makeSync({ S, ls: S.ls, side: 'phone', now: () => 1e12 });
  const srv = JSON.stringify([{ id: 's1', at: 2, market: 'KRW-A' }]);
  S.save('journal', [{ id: 'p1', at: 1, market: 'KRW-B' }]);
  sy.importItems([{ k: 'journal', e: 2, s: 1, kind: 'full', raw: srv, h: fnv2(srv), rev: 5 }], { upto: 5 });
  const j = JSON.parse(S.rawOf('journal'));
  assert.deepEqual(j.map(x => x.id).sort(), ['p1', 's1'], '판 기록이 사라지지 않음');
  assert.equal(sy.mirrorGen('g1aaaa'), false, '처음 본 gen'); assert.equal(sy.pulledRev, 5);
  assert.equal(sy.mirrorGen('g1aaaa'), false);
  assert.equal(sy.mirrorGen('g2bbbb'), true); assert.equal(sy.pulledRev, 0, '새 거울 → 처음부터');
  assert.deepEqual(sy.meta.have, {});
});

test('저장: 확인 중(wake)에는 보유를 그대로 씀 (서버 주인일 때만 안 씀)', () => {
  RS.setLeaseHold('wake'); try { assert.equal(RS.roSkip(), false); } finally { RS.setLeaseHold(''); }
  RS.setLeaseHold('lease'); try { assert.equal(RS.roSkip(), true); } finally { RS.setLeaseHold(''); }
});

test('결과 모르는 주문: 주문 기록 id 로 맞춤 (같은 코인을 이어 사고팔아도) · 시각은 서버가 본 때 · 보유가 여럿이면 양이 맞는 것', () => {
  const T = 1_700_000_000_000, b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const st = { orderIntents: [], intentLog: [{ id: 'A', at: T, end: T + 5e3, side: 'bid', market: 'KRW-C' }], positions: [{ id: 'P1', market: 'KRW-C', qty: 2 }, { id: 'P2', market: 'KRW-C', qty: 5 }] };
  const J = [
    { at: T + 1e3, e: 3, o: 'phone', mth: 'POST', ord: b64({ m: 'KRW-C', s: 'bid', t: 'price', p: 6000, v: null, ct: T + 900, i: 'A' }) }, // 끝난 기록 id
    { at: T + 2e3, e: 3, o: 'phone', mth: 'POST', ord: b64({ m: 'KRW-C', s: 'bid', t: 'price', p: 7000, v: null, ct: T + 1900, i: 'B' }) }, // 같은 시각대지만 id 다름 → 결과 모름
    { at: T + 9e3, e: 3, o: 'phone', mth: 'POST', ord: { m: 'KRW-C', s: 'ask', t: 'market', p: null, v: 5, ct: T + 99e3 } },
  ];
  const out = fenceIntents(J, st, T + 60e3);
  assert.equal(out.length, 2);
  assert.equal(out[0].krw, 7000); assert.equal(out[0].at, T + 2e3, '서버 시각');
  assert.equal(out[1].posId, 'P2', '양이 맞는 보유');
});
