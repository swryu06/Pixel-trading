// 🗳 v228.222 다수결 크기 바로 실전 · 💾 리스크 팀 공통 규칙 캐시
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const V = await import('../../app/js/votesize.js');
const L = await import('../../app/js/levers.js');
const T0 = Date.UTC(2026, 11, 31, 8), DAY = 86400e3, cfg = { voteSize: 'live', mode: 'live' };
const at = k => ({ krw: Math.floor(1e5 * k), stopPct: 1 });
const run = (v, c = cfg, p = at) => V.methods.vsFor.call({ cfg: c }, { cnK: v[0], cnV: v[1] }, 1e5, p);

test('증명 없이 바로 실제 금액 · 3/4 은 ×1 그대로 · 한도에 막히면 그대로', () => {
  mem.clear();
  assert.equal(run([6, 6]).sz.krw, 120000); assert.equal(run([5, 6]).sz.krw, 114999); assert.equal(run([1, 6]).sz.krw, 70000);
  const m = run([3, 4]); assert.ok(!m?.live && !m?.sz);
  assert.ok(!run([6, 6], cfg, k => (k > 1 ? null : at(k)))?.sz);
  assert.ok(!run([6, 6], { voteSize: 'shadow' })?.sz);
});
test('실전 20건이 더 나쁘면 3일 쉼 · 쉰 뒤 거래만 다시 셈', () => {
  mem.clear();
  const T = (pct, t) => Array.from({ length: 20 }, (_, i) => ({ mode: 'live', market: 'KRW-A', pnl: pct * 1000, pct, at: new Date(t + i * 1000).toISOString(), vs: { x: 1.2, r: 1.2, live: 1 } }));
  assert.equal(V.vsBrake(cfg, T(1, T0), {}, T0 + DAY), null); assert.equal(V.vsBrake(cfg, T(-1, T0).slice(1), {}, T0 + DAY), null);
  assert.ok(V.vsBrake(cfg, T(-1, T0), {}, T0 + DAY).until > T0 + 3 * DAY);
  S.save('journal', T(-1, T0)); V.methods.vsTick.call({ cfg, log() {} }, T0 + DAY);
  assert.equal(V.sizeLive(cfg, V.vsState(), T0 + 2 * DAY), false); assert.equal(V.sizeLive(cfg, V.vsState(), T0 + 4 * DAY + 1), true);
  assert.equal(V.vsBrake(cfg, T(-1, T0), V.vsState(), T0 + 5 * DAY), null, '예전 거래로 또 안 쉼');
});
test('저장된 그림자 → 실전 한 번 · 끔은 그대로 · 현황판 켜짐', () => {
  assert.equal(S.vsFixS({ voteSize: 'shadow' }).voteSize, 'live'); assert.equal(S.vsFixS({ voteSize: 'off' }).voteSize, 'off');
  mem.clear(); mem.set('pt.settings', JSON.stringify({ voteSize: 'shadow' })); assert.equal(S.vsMigrate(localStorage), true); assert.equal(S.vsMigrate(localStorage), false);
  assert.equal(L.leverRows(cfg).find(r => r.key === 'voteSize').state, 'open');
});
test('💾 리스크 팀 공통 심사 규칙은 자료 앞(lead) 한 번만', () => {
  const a = readFileSync(new URL('../../app/js/agents.js', import.meta.url), 'utf8');
  assert.match(a, /lead: preambleParts\('AGGR', ctx\)\.body \+ HK_COMMON \+ RISK_LIST \+ scRisk/);
  assert.equal(a.split('verdict: approve(그대로 찬성)').length, 2);
});
