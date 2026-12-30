// 🧱👔 v228.208 막은 이유 · 연습 비교 · 승우 하이쿠로만 (숫자는 지어낸 예시)
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage ??= { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i], get length() { return mem.size; } };
const R = await import('../../app/js/riskwhy.js'), F = await import('../../app/js/acefab.js'), S = await import('../../app/js/store.js');
const NOW = Date.now(), iso = t => new Date(t).toISOString(), cfg = { feePct: 0.04, slippagePct: 0.05 };
const no = (...c) => ({ approve: false, risk_codes: c, view: '반대' }), ok = { approve: true, risk_codes: [], view: '찬성' };
const vw = (o = {}, hk = {}) => { const v = { AGGR: ok, NEUT: no('chasing_top'), CONS: no('sell_pressure'), ...o }; Object.defineProperty(v, 'hk', { value: { verdict: 'reject', rejects: ['NEUT', 'CONS'], ...hk } }); return v; };
test('🧪 3.5점↑ · 타이밍 이유뿐만 연습 통과', () => {
  assert.equal(R.rwSoft(vw(), 3.5), true); assert.equal(R.rwSoft(vw(), 3.49), false);
  for (const c of ['notice', 'thin_book', 'btc_drop', 'no_volume', 'data_conflict']) assert.equal(R.rwSoft(vw({ CONS: no('sell_pressure', c) }), 4), false, c);
  assert.equal(R.rwSoft(vw({ CONS: no() }), 4), false, '이유 없음'); assert.equal(R.rwSoft(vw({}, { hard: 1 }), 4), false);
  const cf = { AGGR: no('chasing_top'), NEUT: no('resistance'), CONS: ok };
  assert.equal(R.rwSoft(vw({}, { floor: 'x', codeFloor: cf }), 4), true); assert.equal(R.rwSoft(vw({}, { floor: 'x', codeFloor: { ...cf, NEUT: { ...cf.NEUT, rrNo: 'hard' } } }), 4), false, '손익 비율');
});
test('🧱 막은 이유를 적고 화면에 · 큰 악재면 연습도 막음 · 샀다면 채점', () => {
  S.save(R.RW.key, []); const a = R.rwNote({ views: vw(), pick: { market: 'KRW-A', name: '<b>에이' }, score: 4 }, NOW - 1000), b = R.rwNote({ views: vw(), pick: { market: 'KRW-B', name: '비' }, score: 4, hv: true }, NOW);
  assert.equal(a.c, 1); assert.equal(b.c, undefined); const P = [{ src: 'TEAM', market: 'KRW-A', at: iso(NOW), xr: 0.7 }, { src: 'TEAM', market: 'KRW-B', at: iso(NOW), xr: -0.2 }], s = R.rwScore(R.rwRows(), P);
  assert.deepEqual([s.pass.n, s.pass.m, s.block.n, s.block.m], [1, 0.7, 1, -0.2]);
  const h = R.rwCard(P, cfg, x => String(x).replace(/</g, '&lt;')); assert.match(h, /서진: 꼭대기 추격/); assert.match(h, /민호: 체결 매도 쏠림/); assert.match(h, /연습에선 통과/); assert.doesNotMatch(h, /<b><b>/);
  assert.equal(R.rwNote({ views: null, pick: null }), null);
});
test('🧪 점수 겨루기: 같은 줄에서 차트·하준 몫만 뺌', () => {
  const p = (m, total, apc, xr) => ({ src: 'TEAM', market: m, at: iso(NOW - 3600e3), total, need: 1, xr, rt: 0.18, parts: {}, ...(apc ? { apc } : {}) });
  const a = R.rwAlt([p('A', 1.2, { TARO: 0.5 }, -1), p('B', 0.8, { TAPE: -0.4 }, 1), p('C', 2, { DIANA: 1 }, 0.5), p('D', 3, null, 9)], cfg);
  assert.equal(a.rows, 3); assert.deepEqual([a.now.n, a.now.m, a.alt.n, a.alt.m], [2, -0.25, 2, 0.75]);
});
test('👔 승우 하이쿠로만: 기본 켬 · 점수가 높아도 Haiku · 끄면 예전', () => {
  assert.equal(S.DEFAULT_SETTINGS.aceOnly, 'hk'); assert.equal(F.ahPick({ cs: 3 }, {}, S.DEFAULT_SETTINGS).arm, 'hk'); assert.equal(F.ahPick({ cs: 3 }, {}, { aceOnly: 'mix' }).arm, 'sn');
  const src = readFileSync(new URL('../../app/js/agents.js', import.meta.url), 'utf8'); assert.equal((src.match(/ahPick\(/g) || []).length, (src.match(/ahPick\([^;]*?ctx\??\.cfg\) \}, ctx\??\.cfg\)/g) || []).length);
});
