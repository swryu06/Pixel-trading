// 🔧 v228 r2회차 고침: 켜기 답을 잃고 펜스를 모름 → 주인으로 안 돌아감 (팔기만 · 뒤에서 확인)
//  (🔧 'ON = 0개일 때만' 뒤: 켜는 폰은 보유 0 · 📱 카드·맡기·이 폰만의 보유 남기기 시험은 지움)
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { makeFakeSrv, CFG, memLS, tick, until } = await import('./fakesrv.mjs');
const S = await import('../../app/js/store.js');
const SM = await import('../../app/js/srvmode.js');
const L = await import('../../app/js/srvlink.js');
const VW = await import('../../app/js/viewer.js');
const BX = await import('../../app/js/bithumb.js');
const SEC = { bithumbKey: 'BKEY-aaaaaaaaaaaa', bithumbSecret: 'BSEC-bbbbbbbbbbbb', relayKey: CFG.relayKey };
const P = m => ({ m, n: m.slice(4), q: 10, e: 1000, s: 980, tg: 1050, via: 'meet', o: 1 });
const ADA = { id: 'mine', market: 'KRW-ADA', name: 'ADA', qty: 50, entry: 1000, stop: 950, target: 1100 };
const DOGE = { id: 'mine2', market: 'KRW-DOGE', name: 'DOGE', qty: 50, entry: 1000, stop: 950, target: 1100 };
function fakeStore(ls) { return { IDB_KEYS: [], rawOf: k => ls.getItem('pt.' + k), importRaw: (k, raw) => { ls.setItem('pt.' + k, raw); return true; }, settings: () => JSON.parse(ls.getItem('pt.settings') || '{}'), saveSettings: c => ls.setItem('pt.settings', JSON.stringify(c)), state: () => JSON.parse(ls.getItem('pt.state') || '{}'), saveState: s => ls.setItem('pt.state', JSON.stringify(s)), setLeaseHold: () => {}, storeIssue: {} }; }

// 켜기 답을 잃는 판: wrap(u) 가 true 면 그 요청을 끊음 · fenceFn 으로 펜스 답을 정함
function lostRig({ commit = true } = {}) {
  const F = makeFakeSrv(); F.fail.onLost = commit;
  const ls = memLS();
  ls.setItem('pt.settings', JSON.stringify({ relayIP: CFG.relayIP, mode: 'live' }));
  ls.setItem('pt.state', JSON.stringify({ positions: [], orderIntents: [] }));
  let t = 1e12; const now = () => (t += 3000);
  const R = { F, ls, held: null, gate: [], views: [], late: null, afterCommit: false, fenceFn: null, cut: u => false };
  const fx = (u, i) => { const s = String(u); if (s.endsWith('/srv/mode/on')) { R.afterCommit = true; if (!commit) return Promise.reject(new TypeError('lost')); } if (R.cut(s)) return Promise.reject(new TypeError('net')); return F.fetch(u, i); };
  R.d = { link: L.makeLink({ cfg: () => CFG, dev: 'd1', fetchImpl: fx, ls, setI: () => 0 }), S: fakeStore(ls), ls, dev: 'd1', full: true, cfg: () => ({}), engine: { st: { positions: [], orderIntents: [] } }, idle: () => true, openMine: async () => ({ ok: true, n: 0 }),
    sellOnly: () => { R.held = true; R.gate.push('sell'); }, unhold: () => { R.held = false; R.gate.push('free'); }, onLate: p => { R.late = p; },
    runOf: () => ({ run: true, auto: false, kill: false }),
    fence: async () => (R.afterCommit && R.fenceFn ? R.fenceFn() : SM.fenceNow(CFG, { fetchImpl: fx })),
    enterView: sid => R.views.push(sid), wait: () => tick(1), now };
  return R;
}

test('r2 #1: 켜기 답을 잃음 + 전달 서버 1분 넘게 모름 (서버는 켰음) → 이 폰은 주인으로 안 돌아감 (팔기만 · 멈춤 그대로) → 펜스가 보이면 보기만', async () => {
  const R = lostRig({ commit: true });
  let n = 0; R.fenceFn = () => (++n < 40 ? null : 'on'); // LTE 끊김 (약 2분) 뒤 펜스 on
  const r = await SM.switchOn(R.d);
  assert.equal(r.ok, false); assert.equal(r.pending, true); assert.equal(r.msg, SM.SM_MSG.lostWait);
  assert.equal(R.F.fence, 'on', '서버는 켰음');
  assert.equal(R.held, true, '주인(매수)으로 안 돌아감'); assert.deepEqual(R.gate, ['sell'], '답을 잃자마자 팔기만 (새 매수 없음)');
  assert.deepEqual(R.views, []); assert.deepEqual(SM.loadOn(R.ls).on, false);
  assert.ok(R.late, '뒤에서 계속 확인');
  const x = await R.late;
  assert.equal(x.ok, true); assert.equal(R.views.length, 1, '펜스 on → 보기만'); assert.equal(R.held, true, '끝까지 매수 안 풂');
});

test('r2 #1: 켜기가 서버에 안 닿음 + 펜스 off 인데 서버가 취소에 답을 안 함 → 주인으로 안 돌아감 · 서버가 취소를 받으면 그때 이 폰이 주인', async () => {
  const R = lostRig({ commit: false });
  let abortOk = false; R.cut = s => s.endsWith('/srv/mode/abort') && !abortOk;
  R.fenceFn = () => 'off';
  const r = await SM.switchOn(R.d);
  assert.equal(r.pending, true); assert.equal(R.held, true); assert.deepEqual(R.views, []);
  abortOk = true;
  const x = await R.late;
  assert.equal(x.ok, false); assert.equal(x.msg, '서버가 켜지지 않았어요 · 이 폰이 계속 매매해요');
  assert.equal(R.held, false, '펜스 off + 취소 확인 → 이 폰이 주인'); assert.deepEqual(SM.loadOn(R.ls), { on: false });
});

test('r2 #1: 뷰어 turnOn — 답을 잃는 동안 문지기는 팔기·취소만 통과 (매수는 막힘) · 확인 중엔 다시 켜기 안 됨', async () => {
  // 문지기 모양만 (viewer.turnOn 안의 sellOnly)
  const src = (await import('node:fs')).readFileSync(new URL('../../app/js/viewer.js', import.meta.url), 'utf8');
  assert.match(src, /const sellOnly = \(\) => \{ S\.storeIssue\.switchHold = 1; setOrderGate\(\{ headers\(body, method\) \{ if \(method === 'DELETE' \|\| body\?\.side === 'ask'\) return \{\}; throw fenced\(/);
  assert.match(src, /if \(r\.pending\) \{ pushLog\('GUARD'/);
  assert.match(src, /if \(V\.lostAt\) return \{ ok: false, msg: SM_MSG\.lostWait \};/);
  assert.doesNotMatch((await import('node:fs')).readFileSync(new URL('../../app/js/srvmode.js', import.meta.url), 'utf8'), /전달 서버 답이 없어요 · 이 폰이 계속 매매해요/);
});

