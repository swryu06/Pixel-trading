// 📊 v226.4 🤝 합의 칸에 코인 점수(점수판 합계) · 직원 원래 점수 (그림만 · 결정·AI·관문·합의 셈 그대로)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const K = await import('../../app/js/cncard.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const C = { k: 5, n: 7, ev: 0.3, d: 0.2, g: [0.12, 0.1, 0.2, 0.1, 0, 0.1, -0.05], dirs: [1, 1, 1, 1, 0, 1, -1] };
const board = [
  { market: 'KRW-BTC', name: '비트코인', total: 2.35, knn: 0.123, parts: { NOVA: 1, TARO: 2, TB: 1.5, DIANA: 0.5, VIBE: 0, LEVI: -1, Q: 0.4 } },
  { market: 'KRW-ETH', name: '이더리움', total: -1.2, knn: null, parts: { NOVA: 0, TC: 0.7, DIANA: 1, VIBE: 1, LEVI: 1, TAPE: 2 } },
];
const cns = new Map([['KRW-BTC', C], ['KRW-ETH', { ...C, k: 3, ev: -0.1 }]]);

test('📊 cnRows: t = 점수판 합계 · sc = 시완(knn)·기찬·민재(TB 먼저)·재윤·영민·헌재·하준 · 없으면 null', () => {
  const d = K.cnRows(board, cns, { at: 1 }), b = d.rows.find(r => r.m === 'KRW-BTC'), e = d.rows.find(r => r.m === 'KRW-ETH');
  assert.equal(b.t, 2.35); assert.deepEqual(b.sc, [0.12, 1, 1.5, 0.5, 0, -1, null]);
  assert.equal(e.t, -1.2); assert.deepEqual(e.sc, [null, 0, 0.7, 1, 1, 1, 2]);
  assert.equal(K.cnRowText(b), '비트코인 +2.35점 5/7 · +0.30%');
  assert.equal(K.cnRowText(e), '이더리움 -1.2점 3/7 · −0.10%');
  // 합의 칸(k·ev·g·dirs)은 그대로
  assert.equal(b.k, 5); assert.equal(b.ev, 0.3); assert.deepEqual(b.g, C.g);
});

test('📊 카드: 줄에 점수 · 펼치면 직원마다 원래 점수 + 몫 · 없으면 —', () => {
  const d = K.cnRows(board, cns, { at: 1 });
  const h = K.cnCardHtml(d, { now: 2, open: new Set(['KRW-BTC']) });
  assert.match(h, /<span class="cn-nm">비트코인<\/span><span class="cn-t">\+2\.35점<\/span>/);
  assert.match(h, /<span class="cn-t">-1\.2점<\/span>/);
  assert.match(h, /<span>사요<\/span><span class="cn-sc">\+0\.12점<\/span><b>\+0\.12<\/b>/);
  assert.match(h, /<span class="cn-sc">—<\/span><b>−0\.05<\/b>/); // 하준 점수 없음
  assert.match(h, /점 = 그 회의 원래 점수/);
});

test('📊 옛 기록 (t·sc 없음): 예전 그대로 그림 · 오류 없음', () => {
  const old = { at: 1, rows: [{ m: 'KRW-BTC', nm: '비트코인', k: 5, n: 7, ev: 0.3, g: C.g, dirs: C.dirs }], none: [] };
  const c = K.cnClean(old), r = c.rows[0];
  assert.equal('t' in r, false); assert.equal('sc' in r, false);
  assert.equal(K.cnRowText(r), '비트코인 5/7 · +0.30%');
  const h = K.cnCardHtml(old, { now: 2, open: new Set(['KRW-BTC']) });
  assert.doesNotMatch(h, /cn-t|cn-sc|원래 점수/);
  assert.match(h, /<span>사요<\/span><b>\+0\.12<\/b>/);
});

test('📊 cnClean: 숫자만 · 범위 자름 · 글·이상한 값은 버림', () => {
  const bad = { at: 1, rows: [{ m: 'KRW-X', nm: 'x', k: 1, n: 7, ev: 0.1, t: 1e9, sc: ['<b>', 99, -99, 1.23456, null, NaN, '2'] },
    { m: 'KRW-Y', nm: 'y', k: 1, n: 7, ev: 0.1, t: '<script>', sc: 'nope' }] };
  const c = K.cnClean(bad), x = c.rows.find(r => r.m === 'KRW-X'), y = c.rows.find(r => r.m === 'KRW-Y');
  assert.equal(x.t, 50); assert.deepEqual(x.sc, [null, 10, -10, 1.23, null, null, 2]);
  assert.equal('t' in y, false); assert.equal('sc' in y, false);
  const h = K.cnCardHtml(bad, { now: 2, open: new Set(['KRW-X', 'KRW-Y']) });
  assert.doesNotMatch(h, /<script>|<b><\/b>|NaN|undefined/);
});

test('📊 setupCnCard: 저장 → 다시 켜도 점수 · 같은 상태면 다시 안 그림', () => {
  const st = new Map(), S = { load: (k, d) => (st.has(k) ? JSON.parse(st.get(k)) : d), save: (k, v) => st.set(k, JSON.stringify(v)) };
  let n = 0; const el = { set innerHTML(v) { n++; this._h = v; }, get innerHTML() { return this._h; }, addEventListener() {} };
  const $ = () => el, c = K.setupCnCard({ $, S, now: () => 1000 });
  c.set(K.cnRows(board, cns, { at: 1000 })); const n1 = n;
  c.render(); c.render(); assert.equal(n, n1);
  const c2 = K.setupCnCard({ $, S, now: () => 1000 });
  assert.equal(c2.get().rows[0].t, 2.35); assert.match(el.innerHTML, /\+2\.35점/);
});

test('📊 그림만: 결정·합의 셈 파일은 cncard 점수를 안 씀 · 쓰는 곳은 cncard.js · CSS', () => {
  for (const f of ['app/js/consensus.js', 'app/js/agents.js', 'app/js/engine.js']) assert.doesNotMatch(read(f), /cn-sc|\bptx\b/);
  assert.match(read('app/style.css'), /\.cncard \.cn-t\{/);
  assert.match(read('app/js/cncard.js'), /v226\.4/);
});

test('📊 빠름: 20줄 카드 300번 < 300ms', () => {
  const B = Array.from({ length: 20 }, (_, i) => ({ market: `KRW-C${i}`, name: `코인${i}`, total: i / 10, knn: 0.1, parts: { NOVA: 1, TB: 1, DIANA: 1, VIBE: 1, LEVI: 1, TAPE: 1 } }));
  const M = new Map(B.map(b => [b.market, C])), d = K.cnClean(K.cnRows(B, M, { at: 1 })), open = new Set(B.map(b => b.market));
  const t0 = performance.now(); for (let i = 0; i < 300; i++) K.cnCardHtml(d, { now: 2, open, clean: true });
  assert.ok(performance.now() - t0 < 300);
});
