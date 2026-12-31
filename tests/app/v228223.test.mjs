// 🚧 v228.223 아이 18시 요약: 막힌 매수 + 이유 TOP 3 · 원화 대기 현금 (읽기 전용)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const F = await import('../../app/js/blockfmt.js');
const B = await import('../../app/js/blockcount.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T = Date.UTC(2026, 11, 31, 9), H = 3600e3, tick = () => new Promise(r => setTimeout(r, 5));

test('숫자·괄호만 다른 이유는 한 이유 · 같은 코인 1시간 1건 · 다른 코인·다른 이유·1시간 뒤는 따로', () => {
  mem.clear();
  assert.equal(F.bcWhy('🛑 손절 −1.3% > 한도 1.2%'), F.bcWhy('🛑 손절 −1.45% > 한도 1.2%'));
  assert.equal(F.bcWhy('(3)'), '이유 기록 없음');
  assert.equal(B.bcAdd('y', 'KRW-A', '값이 움직임 (0.4%)', T), true);
  assert.equal(B.bcAdd('h', 'KRW-A', '값이 움직임 (0.7%)', T + 59 * 60e3), false);
  assert.equal(B.bcAdd('h', 'KRW-B', '값이 움직임 (0.7%)', T), true);
  assert.equal(B.bcAdd('y', 'KRW-A', '호가 깊이', T), true);
  assert.equal(B.bcAdd('y', 'KRW-A', '값이 움직임 (1%)', T + H), true);
  assert.equal(B.bcAdd('y', 'KRW-C', '다른 코드 매수 중', T), false, '잠깐 기다림은 안 셈');
  const c = F.bcCoin(B.bcRows(), T + H); assert.equal(c.n, 4); assert.deepEqual(c.by, { m: 0, y: 3, h: 1 }); assert.deepEqual(c.top[0], { w: '값이 움직임', n: 3 });
  assert.equal(F.bcCoin(B.bcRows(), T + 30 * H).n, 0, '24시간 지난 건 빠짐');
  assert.match(F.bcCoinLine(c), /코인 막힌 매수 4건 \(24시간 · 회의 0 · 유진 3 · 하준 1\): 1\) 값이 움직임 3건/);
});
test('회의: 안 산 후보만 (통과·대기 작전·표본 감사는 아님)', () => {
  mem.clear();
  assert.equal(B.bcMeet([{ m: 'A', r: 'ace', k: '바로 위 저항' }, { m: 'B', r: 'risk' }, { m: 'C', r: 'ace', ok: true }, { m: 'D', r: 'zen', wait: true }, { m: 'E', r: 'insp', cf: true }, { m: 'F', r: 'ace', buy: true }], T), 3);
  assert.deepEqual(B.bcRows().map(r => r.w), ['승우 관망 · 바로 위 저항', '리스크팀 막음', '승우 확신 모자람']);
});
test('엔진에 붙여도 돌려주는 값 그대로 · 산 것·미체결·기다림은 안 셈 · 오류도 그대로 던짐', async () => {
  mem.clear(); let ret = { no: '손실 한도' };
  class E { async codeBuy() { if (ret === 'throw') throw new Error('x'); return ret; } async deskTry() { return ret; } async huntTry() { return ret; } async propose() { return ret; } }
  B.bcInstall(E); B.bcInstall(E); const e = new E();
  assert.equal(await e.codeBuy({ m: 'KRW-A', via: 'tk:x' }), ret); await e.deskTry('KRW-A', {}); await e.huntTry('KRW-H', {}); await e.codeBuy({ m: 'KRW-Z', via: 'reentry' });
  assert.deepEqual(B.bcRows().map(r => r.g + r.m), ['yKRW-A', 'hKRW-H']);
  ret = { pos: { id: 1 } }; await e.codeBuy({ m: 'KRW-Q', via: 'hunt' }); ret = { no: 'x', miss: true }; await e.codeBuy({ m: 'KRW-Q', via: 'hunt' });
  for (const o of ['buy', undefined, 'latewait', 'busy']) { ret = o; assert.equal(await e.propose({ market: 'KRW-Q' }), o); }
  await tick(); assert.equal(B.bcRows().length, 2);
  ret = 'block'; e.wnCap = { ko: { 'KRW-Q': '오늘 매수 한도(5회)' } }; assert.equal(await e.propose({ market: 'KRW-Q' }), 'block'); await tick();
  assert.equal(B.bcRows().at(-1).w, '오늘 매수 한도'); ret = 'throw'; await assert.rejects(e.codeBuy({ m: 'KRW-T', via: 'hunt' }));
});
test('주식: 실전 장부만 · 매도는 안 셈 · 장부 안 바꿈 · 원화 모르면 모른다고', () => {
  const j = (t, ev, tag, at, x = {}) => ({ t, ev, tag, at, mode: 'live', ...x });
  const kr = { day: { live: true }, bk: { live: {} }, journal: [j('091160', 'skip', 'c', T - H), j('091160', 'skip', 'c', T - H + 60e3), j('229200', 'skip', 'c', T - H), j('069500', 'reject', 'x', T - H, { side: 'SELL' }), { ...j('069500', 'skip', 'c', T - H), mode: 'shadow' }] };
  const us = { live: { orders: { a: { status: 'REJECTED', side: 'BUY', sym: 'VOO', at: T - H }, b: { status: 'FILLED', side: 'BUY', sym: 'VOO', at: T - H } }, block: null } }, s0 = JSON.stringify([kr, us]);
  const c = F.bcStock(kr, us, T, { c: '현금 < 1주' }); assert.equal(c.n, 3); assert.deepEqual(c.top[0], { w: '현금 < 1주', n: 2 }); assert.equal(JSON.stringify([kr, us]), s0);
  assert.equal(F.bcStock(null, null, T).n, 0);
  assert.match(F.bcKrw(123456, '12/31 15:30'), /원화\) 123,456원 · 12\/31 15:30 기준/); assert.match(F.bcKrw(null), /토스 확인 전/);
});
test('연결: 주식 쪽은 순수 파일만 읽음 · 유진 주식 안 읽음 · sw·큰 저장소', () => {
  assert.match(read('app/js/stockmock.js'), /from '\.\/blockfmt\.js'/); assert.doesNotMatch(read('app/js/stockmock.js'), /blockcount\.js/);
  assert.doesNotMatch(read('app/js/blockfmt.js'), /import /); assert.doesNotMatch(read('app/js/blockfmt.js') + read('app/js/blockcount.js'), /pt-yjs/);
  assert.match(read('app/js/main.js'), /coinBlk: t => bcCoinLine/); assert.match(read('app/js/agents.js'), /bcMeet\(results/);
  for (const f of ['blockfmt', 'blockcount']) assert.ok(read('app/sw.js').includes(`js/${f}.js`)); assert.match(read('app/js/store.js'), /'blkCntLog'/);
});
