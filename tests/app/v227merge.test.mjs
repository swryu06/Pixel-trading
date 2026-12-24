// 🔁 v227 세 팀 합치기 (앱 쪽): 받은 임대의 펜스 기록(fenceIntents)은 그 번호에 한 번만 맞춤
//  GET /lease 가 같은 번호의 목록을 다시 줘도 · 나중 임대가 빈 목록이거나 목록이 없어도 예전 목록을 다시 쓰지 않음
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const { makeLease } = await import('../../app/js/lease.js');
const { RELAY_VERSION } = await import('../../app/js/social.js');

const res = (status, j, text) => ({ ok: status < 400, status, json: async () => j, text: async () => (text ?? (j == null ? '' : JSON.stringify(j))) });
function mkLS() { const m = new Map(); return { m, getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), get length() { return m.size; }, key: i => [...m.keys()][i] ?? null }; }
const fakeHold = () => { let hold = ''; return { setLeaseHold: w => { hold = w || ''; }, get hold() { return hold; } }; };
const FI = [{ at: 1, e: 2, o: 'phone', mth: 'POST', uri: '/v1/orders', ord: { s: 'bid', m: 'KRW-XRP' } }];

test('받은 임대의 펜스 기록은 그 번호에 한 번만 (GET /lease 로 다시 와도 · 나중 임대에 예전 목록을 안 씀)', async () => {
  let lease = { ok: true, on: true, epoch: 3, holder: 'phone', phase: 'held', me: true, fenceIntents: FI };
  const got = [];
  const l = makeLease({ side: 'phone', S: fakeHold(), ls: mkLS(), cfg: () => ({ relayIP: '13.124.119.8', relayKey: 'rk', srvMode: 'handoff' }), setT: () => 0, hidden: () => false,
    fetchImpl: async u => (String(u).includes('/pt/fence') ? res(200, null, 'on') : String(u).includes('/srv/lease?') ? res(200, lease) : res(200, lease)), // hb 도 같은 답 (받아 넣기 전 서버는 hb 에도 목록을 줌)
    onImported: a => got.push(a.fenceIntents) });
  assert.equal(await l.checkFence(), true);
  assert.equal(await l.acquire({ ask: false }), true);
  assert.deepEqual(got, [FI], '처음 받을 때 한 번 맞춤');
  // 주인인 채 다시 GET /lease (깨어남 · 근무 켜기) → 같은 목록이 와도 안 담음
  await l.wake?.();
  await l.acquire({ ask: false });
  assert.equal(l.L.fi, null, '이미 받아 넣은 번호의 목록은 버림');
  // 주인을 잃었다가 다시 받음 (번호 4) · 서버가 목록을 안 줌 → 예전 목록(번호 3)을 다시 쓰지 않음
  l.L.me = false; l.L.imported = false;
  lease = { ok: true, on: true, epoch: 4, holder: 'phone', phase: 'held', me: true };
  await l.acquire({ ask: false });
  assert.equal(got.length, 2); assert.deepEqual(got[1], [], '번호 4 에는 번호 3 목록이 안 감');
  // 번호 5 는 빈 목록 · 그 뒤 같은 번호로 목록이 또 와도 다시 안 맞춤
  l.L.me = false; l.L.imported = false;
  lease = { ok: true, on: true, epoch: 5, holder: 'phone', phase: 'held', me: true, fenceIntents: [] };
  await l.acquire({ ask: false });
  assert.deepEqual(got[2], []);
  lease = { ...lease, fenceIntents: FI };
  await l.acquire({ ask: false });
  assert.equal(got.length, 3); assert.equal(l.L.fi, null);
});

test('전달 서버 버전 srv-4 (설치된 서버가 새 설정을 받게)', () => {
  assert.equal(RELAY_VERSION, 'srv-4');
});
