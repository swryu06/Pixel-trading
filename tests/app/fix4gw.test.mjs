// 🔓🩺🌍 v228.89 검토 고침: 🚧 카드 기준 문장은 서버 값 · 수빈 AI 자료에 🩺 안 보냄 · 바이낸스 실패 줄 · 📋 접기 칩 서버 값
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage ||= { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const U = await import('../../app/js/upgate.js');
const H = await import('../../app/js/srvhost.js');
const B = await import('../../app/js/binance.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

let t0 = 1e12;
const NB = ret => ({ at: t0++, m: 'KRW-X', kind: 'binance', ok: false, tags: ['noise'], why: ['손절선'], ret, info: { noise: 85, spread: 0.1 } });

test('🔓 gwOut: 서버 문턱의 💱 · 🔓 문장 (종류마다) · gwIn 모양 검사', () => {
  const list = [...Array(15)].map(() => NB(0.5));
  const g = U.gwOut(list, 0.2);
  assert.deepEqual(Object.keys(g), ['upbit', 'binance', 'breakout']);
  assert.ok(g.binance.why.some(w => /노이즈 손절 위험 풀림/.test(w)), JSON.stringify(g.binance));
  assert.deepEqual(g.upbit.why, []); assert.match(g.upbit.sp, /^기본 0\.25%/);
  assert.deepEqual(U.gwIn(g), g);
  assert.equal(U.gwIn(null), undefined); assert.equal(U.gwIn({ upbit: { sp: 1, why: [] } }), undefined);
  assert.deepEqual(U.gwIn({ binance: { sp: 'x'.repeat(500), why: ['a', 3, 'b'.repeat(200)] } }).binance, { sp: 'x'.repeat(160), why: ['a', 'b'.repeat(80)] });
  assert.ok(JSON.stringify(g).length < 1500, String(JSON.stringify(g).length));
});

test('🔓 stSlice gw → viewer gwView → 🚧 카드가 서버 보기면 서버 문장', () => {
  const e = { st: { positions: [], day: {} }, cfg: { mode: 'live', feePct: 0.04, slippagePct: 0.05 }, equity: () => 0 };
  const sl = H.stSlice(e, { now: Date.now(), trades: [] });
  assert.ok('gw' in sl); assert.ok(sl.gw && sl.gw.binance && Array.isArray(sl.gw.binance.why));
  const vw = read('app/js/viewer.js'), mn = read('app/js/main.js');
  assert.ok(vw.includes('st.gwView = gwIn(M.gw)'));
  assert.ok(mn.includes('(S.srvView() && engine.st?.gwView?.[kk])') && mn.includes('esc(gwOf(kk).sp)') && mn.includes('(gwOf(kk).why)'));
});

test('🩺 수빈 AI 자료엔 매수 직후 진단 줄을 안 넣음 · 📋 접기 칩은 서버 보기면 서버 값', () => {
  assert.ok(read('app/js/chief.js').includes("filter(r => r[3] !== 'entrydip')"));
  assert.ok(read('app/js/owner.js').includes('const kctx = { edView: engine.st?.edView,'));
});

test('🌍 바이낸스 줄: 같은 시각에 실패·성공이 같이 적히면 실패로 보임', () => {
  const now = Date.parse('2026-12-27T03:00:00Z');
  assert.match(B.bnLine({ ok: now, n: 3, fail: now, err: '막힘' }, now), /못 닿음: 막힘/);
  assert.match(B.bnLine({ ok: now, n: 3, fail: now - 1000, err: '막힘' }, now), /마지막 시세/);
  assert.match(B.bnLine({ ok: now, n: 3, fail: 0 }, now), /마지막 시세/);
});
