// 🕓 v228.238 유진 4시간 들고 가기 연습 · 🔒 유진 중복 매수 막기 · 🪦 무덤 2개
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i], get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), H = await import('../../app/js/yjhold4.js'), L = await import('../../app/js/zlab.js'), DA = await import('../../app/js/deskadd.js');
const M = 60e3, T0 = 1e6 * M, cost = { fee: 0.04, slip: 0.02 };
const N = o => ({ id: 'a', m: 'AAA', a: T0, c: T0 + 30 * M, e: 100, sl: 0.5, tg: 0.9, d: -0.2, ...o });
const bars = f => Array.from({ length: 240 }, (_, i) => { const [h, l, c] = f(i + 1); return { at: T0 + (i + 1) * M, o: c, h, l, c, v: 1 }; });
test('세 방식: 고정(원래 손절) · 고정(1.0%) · 추적(+1.0% → +0.2% 잠금 · 고점 −0.4%)', () => {
  // −0.7% 눌렸다가 +1.5% 까지 오르고 밀림
  const B = bars(i => i === 5 ? [100, 99.3, 99.5] : i === 50 ? [101.5, 100.9, 101.4] : i > 50 ? [101.2, 101, 101.05] : [100.1, 99.9, 100]);
  assert.deepEqual(H.h4hRow(N(), B, cost), [-0.6, 0.8, 0.95]);
  assert.deepEqual(H.h4hRow(N(), bars(() => [100.1, 99.9, 100.05]), cost).map(x => Math.round(x * 100) / 100), [-0.05, -0.05, -0.05], '4시간 끝 값');
  const lock = H.h4hRow(N(), bars(i => i === 9 ? [101, 100.8, 101] : i === 10 ? [101, 100, 100] : [100.1, 99.9, 100]), cost); assert.equal(lock[2], -0.1, '한 봉에 확 빠지면 시가로'); // 시가 100 = 0%
  assert.equal(H.h4hRow(N(), B.slice(0, 100), cost)[1], 0.8 * 1 || 0.8); assert.equal(H.h4hRow(N({ sl: null }), B, cost), null); assert.equal(H.h4hRow(N(), B.slice(60), cost), null, '앞 봉이 비면 못 셈');
});
test('고리: 4시간 지난 거래만 · 봉을 나눠 받음 · 한 번만 채움 · 카드', async () => {
  mem.clear(); H.h4hReset(); S.save('yjlLog', [N(), N({ id: 'b', a: T0 + 200 * M, c: T0 + 230 * M })]); let q = 0;
  const all = bars(i => i === 50 ? [101.5, 100.9, 101.4] : [100.1, 99.9, 100]), api = { candles: async (m, u, n, to) => { q++; const t = Date.parse(to); return all.filter(b => b.at < t).slice(-n); } }, now = T0 + 243 * M;
  assert.equal(await H.h4hTick({ api, cfg: {} }, now), true); assert.ok(q >= 2 && q <= 3); const R = H.h4hLoad(); assert.equal(R.a.length, 3); assert.equal(R.b, undefined);
  assert.equal(await H.h4hTick({ api, cfg: {} }, now + 60e3), false); assert.equal(await H.h4hTick({ api, cfg: {}, roOn: 1 }, now + 9e9), false);
  const h = L.hold4Html([N()], R); assert.match(h, /고정 익절 \(손절 1\.0%\)/); assert.match(h, /추적 스탑만의 효과/); assert.match(L.hold4Html([], {}), /모으는 중/);
});
test('유진 더 사기: 회의·하준 보유면 안 삼 · 유진 제 보유는 예전 길', () => {
  const f = ps => DA.methods.deskAddHeld.call({ st: { positions: ps }, cfg: { mode: 'live', deskAdd: 'off' } }, 'KRW-A');
  assert.equal(f([]), null); for (const via of ['meet', 'hunt']) assert.equal(f([{ market: 'KRW-A', via, mode: 'live' }]).no, '이미 보유 (다른 팀)'); assert.equal(f([{ market: 'KRW-A', via: 'tk:x', mode: 'live' }]).no, '이미 보유');
});
test('무덤 2개 · SW', () => { for (const id of ['yjDead', 'yjRot']) assert.ok(L.GRAVE.some(g => g.id === id && g.why)); assert.match(readFileSync(new URL('../../app/sw.js', import.meta.url), 'utf8'), /'js\/yjhold4\.js'/); });
