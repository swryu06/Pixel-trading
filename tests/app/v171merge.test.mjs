// 🔀 v171 합치기: 도현 2(토론 전에 거름) · 회색 구간 · 표본 감사 회의 ↔ 🗣 복기 대화
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const T = await import('../../app/js/talk.js');
const { surgeClass } = await import('../../app/js/surgediag.js');

const A = 'KRW-AAA', T1 = Date.parse('2026-12-10T03:00:00Z'), iso = ms => new Date(ms).toISOString();
const ev = { m: A, t0: T1 - 3 * 60e3, t1: T1, p0: 998, p1: 1006.1, hi: 1000 };
const D0 = () => ({ up: [], busy: [], preds: [], waits: [], chase: [], drift: [], fast: [], trades: [], positions: [], ghosts: [], outs: [] });
const team = (o = {}) => ({ src: 'TEAM', at: iso(T1 - 60e3), market: A, verdict: 'BUY', total: 2, need: 1.5, needBase: 1.5, parts: { TAPE: -1, DIANA: 1, TARO: 0.6 }, rk: { r15: 1.2, buy: 40 }, ...o });

test('🔀 토론 전에 다인이 거른 회의 → 놓친 급등은 \'회의가 거름 · 감사로 안 삼\' → 복기 대화 경우', () => {
  const tm = team({ ip: { act: 'N', pre: 1, x: 1 } });
  const r = surgeClass(ev, { ...D0(), preds: [tm] });
  assert.deepEqual([r.c, r.g], ['m', 'insp']);
  // 다인 표시 없는 같은 줄은 예전 그대로 '다른 코인'
  const r0 = surgeClass(ev, { ...D0(), preds: [team()] });
  assert.deepEqual([r0.c, r0.g], ['m', 'rank']);
  const sl = [{ m: A, t0: ev.t0, t1: T1, c: r.c, g: r.g, n: 0.9 }];
  const cs = T.talkCases({ since: 0, done: [] }, { tr: [], sl, pl: [tm], now: T1 + 3600e3 });
  assert.equal(cs.length, 1); assert.equal(cs[0].kind, 'surge'); assert.equal(cs[0].team, tm);
  // 도현·승우 기록이 없으니 점수로만: 하준 −1 이 틀림 · 재윤 +1 이 맞음 (다인은 부르지 않음)
  const j = T.judgeStaff(cs[0], [tm]);
  assert.deepEqual(j.wrong.map(x => x.k), ['TAPE']); assert.equal(j.right.k, 'DIANA');
  assert.ok(![...j.wrong, j.right].some(x => x.k === 'INSP' || x.k === 'BULL' || x.k === 'BEAR'));
});

test('🔀 표본 감사 회의(cf) · 회색 구간(gz) 줄은 거래가 아님: 손실 거래 경우는 실제 거래 일지에서만', () => {
  const tm = team({ gz: 1, ip: { act: 'N', cf: 1, au: 1 } });
  const pl = [tm, { src: 'ACE', at: tm.at, market: A, verdict: 'BUY', conf: 70 }];
  assert.equal(T.talkCases({ since: 0, done: [] }, { tr: [], sl: [], pl, now: T1 + 3600e3 }).length, 0, '거래 없으면 손실 경우 없음');
  // 손실 거래가 있으면 그 회의 줄을 찾음 (회색 구간 증명 후 산 것은 실제 거래)
  const tr = { at: iso(T1 + 20 * 60e3), pid: 'g1', market: A, name: '에이', pct: -0.5, opened: iso(T1), mode: 'dry' };
  const cs = T.talkCases({ since: 0, done: [] }, { tr: [tr], sl: [], pl, now: T1 + 3600e3 });
  assert.equal(cs.length, 1); assert.equal(cs[0].kind, 'loss');
});
