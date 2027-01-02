// v228.270 🔎 정기회의 시완 검문
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), W = await import('../../app/js/meetsw.js'), J = await import('../../app/js/journal.js');
S.DEFAULT_SETTINGS.meetOne = 'off'; // 🪑 v228.277 새 회의 전 점수 회의 길 시험
const { Engine } = await import('../../app/js/engine.js'); await new Promise(r => setTimeout(r, 500));
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8'), C = { ...S.DEFAULT_SETTINGS, style: 'scalp' };
const pick = (m, rr) => ({ market: 'KRW-' + m, name: m, ticker: { price: 100 }, sim: { scalp: true, ...(rr == null ? {} : { rr }) } }), snapOf = (...L) => { const picks = L.map(x => pick(...x)); return { scalpRef: true, picks, sim: picks.map(p => ({ ...p.sim, market: p.market, price: 100, stopPct: 0.6 })) }; };
test('선: 기록 200줄↑면 최근 상위 20% · 모자라면 고정', () => {
  const R = Array.from({ length: 1000 }, (_, i) => ({ rr: i / 1000 })); assert.equal(W.swCut(R), 0.8); assert.equal(W.swCut(R.slice(0, 50)), -0.03); assert.equal(W.swCut(null), -0.03); assert.equal(W.swCut([...R, ...Array.from({ length: 3000 }, () => ({ rr: -1 }))]), -1); assert.equal(W.swCut(R.map(r => ({ rr: String(r.rr) }))), -0.03);
});
test('나누기: 점수 없는 코인은 못 올라감 · 아무도 점수가 없으면 안 거름', () => {
  const x = W.swSplit(snapOf(['A', 0.2], ['B', -0.5], ['C', null]), 0); assert.deepEqual(x.keep.map(p => p.name), ['A']); assert.equal(x.out, 2); assert.equal(W.swSplit(snapOf(['A', null]), 0), null); assert.equal(W.swSplit({ picks: [] }, 0), null);
});
function X(o = {}) { class E { constructor() { this.cfg = C; this.via = 'meet'; this.busy = true; this.L = []; this.M = []; this.ui = { say: (w, t) => this.L.push(t) }; Object.assign(this, o); } imMark(m) { this.M.push(m); } v175Picks() { return 'r'; } bsTick(...a) { this.B = a; return 7; } } W.swInstall(E); W.swInstall(E); return new E(); }
const run = (e, s) => { mem.clear(); e.imMark(s.picks.map(p => p.market)); assert.equal(e.v175Picks(s), 'r'); J.recordSimScalp(s); return s.picks.map(p => p.name); };
test('정기회의: 좋은 코인만 · 채점 기록은 빼기 전 그대로 · 빠진 코인은 20분 지킴에 안 들어감', () => {
  const e = X(), s = snapOf(['A', 0.2], ['B', -0.5], ['D', 0.01]); assert.deepEqual(run(e, s), ['A', 'D']); assert.equal(J.simcal().filter(r => r.picked).length, 3); assert.deepEqual(e.M, [['KRW-A', 'KRW-D']]); assert.match(e.L[0], /후보 3개 중 점수 좋은 2개만/); assert.equal(s.swGate, undefined); assert.equal(e.bsTick(s, 1, 5, true), 7); assert.equal(e.B[3], true);
});
test('좋은 코인이 없으면 건너뜀 · 가뭄으로 안 셈', () => { const e = X(), s = snapOf(['A', -0.2], ['B', -0.5]); assert.deepEqual(run(e, s), []); assert.match(e.L[0], /이번 정기회의는 건너뛰어요/); e.bsTick(s, 1, 5, true); assert.deepEqual(e.B.slice(1), [1, 5, false]); assert.deepEqual(e.M, [[]]); });
test('신호 회의·대표님 분석·재회의·끔·스캘핑 아님은 그대로', () => {
  for (const o of [{ via: 'instant', surging: true }, { via: 'upbit', surging: true }, { via: 'meet', surging: true }, { via: 'manual' }, { via: 'remeet', surging: true }, { cfg: { ...C, siwanGate: 'off' } }, { cfg: { ...C, style: 'swing' } }]) { const e = X(o); assert.deepEqual(run(e, snapOf(['A', -0.2], ['B', -0.5])), ['A', 'B'], JSON.stringify(o).slice(0, 60)); assert.deepEqual(e.M, [['KRW-A', 'KRW-B']]); assert.equal(e.L.length, 0); }
  const e = X({ busy: false }); e.imMark(['KRW-Z']); assert.deepEqual(e.M, [['KRW-Z']], '회의 밖에서 적는 신호는 바로');
  const f = X(); assert.deepEqual(run(f, snapOf(['A', null], ['B', null])), ['A', 'B']); assert.deepEqual(f.M, [['KRW-A', 'KRW-B']]);
});
test('연결 · 손절·한도·주문은 안 건드림', () => {
  assert.equal(Engine.prototype.__swIn, 1); assert.equal(S.DEFAULT_SETTINGS.siwanGate, 'on'); const src = read('app/js/meetsw.js'); assert.doesNotMatch(src, /broker|approve|dailyLoss|stopPct|llm\.|\.buy\(|\.sell\(/);
  const en = read('app/js/engine.js'); assert.ok(en.indexOf('this.imMark?.(snap.picks') < en.indexOf('this.v175Picks?.(snap)') && en.indexOf('this.v175Picks?.(snap)') < en.indexOf('J.recordSimScalp(snap'), '엔진 차례');
  for (const [f, r] of [['app/index.html', /<select name="siwanGate"><option value="on">/], ['app/js/main.js', /c\.siwanGate = f\.elements\.siwanGate/], ['app/js/settingsui.js', /siwanGate: \['rules'/], ['app/js/proofboard.js', /'siwanGate'/], ['app/sw.js', /js\/meetsw\.js/], ['app/js/simpass.js', /swInstall\(Engine\)/]]) assert.match(read(f), r, f);
});
