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
  assert.equal(K.cnRowText(b), '비트코인 +2.35점 · 5/7 · +0.30%');
  assert.equal(K.cnRowText(e), '이더리움 -1.2점 · 3/7 · −0.10%');
  // 합의 칸(k·ev·g·dirs)은 그대로
  assert.equal(b.k, 5); assert.equal(b.ev, 0.3); assert.deepEqual(b.g, C.g);
});

test('📊 카드: 줄에 점수 · 펼치면 직원마다 원래 점수 + 몫 · 없으면 —', () => {
  const d = K.cnRows(board, cns, { at: 1 });
  const h = K.cnCardHtml(d, { now: 2, open: new Set(['KRW-BTC']) });
  assert.match(h, /<span class="cn-nm">비트코인<\/span><span class="cn-t">\+2\.35점<\/span>/);
  assert.match(h, /<span class="cn-t">-1\.2점<\/span>/);
  assert.match(h, /<span>사요<\/span><span class="cn-sc">\+0\.12%p<\/span><b>\+0\.12<\/b>/);
  assert.match(h, /<span class="cn-sc">—<\/span><b>−0\.05<\/b>/); // 하준 점수 없음
  assert.match(h, /그 회의 원래 점수/);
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

// 🔧 v226.4 검사
test('🔧 직원 칸: 점 안 붙임 (폰에서 안 넘침) · 시완 %p · 빼기 − · 좁은 폰은 한 줄', () => {
  const d = K.cnRows(board, cns, { at: 1 }), h = K.cnCardHtml(d, { now: 2, open: new Set(['KRW-BTC']) });
  const cells = [...h.matchAll(/<span class="cn-sc">([^<]*)<\/span>/g)].map(m => m[1]);
  assert.deepEqual(cells, ['+0.12%p', '+1', '+1.5', '+0.5', '0', '−1', '—']);
  for (const c of cells) assert.doesNotMatch(c, /점/);
  assert.match(h, /class="cn-staff sc"/);
  assert.equal(K.stx(-2.75, 3), '−2.75'); assert.equal(K.stx(0.12, 0), '+0.12%p'); assert.equal(K.stx(null, 1), '—');
  const css = read('app/style.css');
  assert.match(css, /\.cncard \.cn-s>\*\{white-space:nowrap\}/);
  assert.match(css, /@media \(max-width:380px\)\{\.cncard \.cn-staff\.sc\{grid-template-columns:1fr\}\}/);
  // 옛 기록(sc 없음)은 sc 칸 없음
  const old = K.cnCardHtml({ at: 1, rows: [{ m: 'KRW-BTC', nm: '비트코인', k: 5, n: 7, ev: 0.3, g: C.g, dirs: C.dirs }], none: [] }, { now: 2, open: new Set(['KRW-BTC']) });
  assert.match(old, /class="cn-staff"/);
});

test('🔧 6명 회의: 하준 표/몫 없음 → 점수도 —', () => {
  const c6 = { k: 4, n: 6, ev: 0.2, g: [0.1, 0.1, 0.1, 0.1, 0, 0.1], dirs: [1, 1, 1, 1, 0, 1] };
  const b6 = [{ market: 'KRW-Z', name: '지', total: 1, knn: 0.1, parts: { NOVA: 1, TB: 1, DIANA: 1, VIBE: 1, LEVI: 1, TAPE: 2 } }];
  const d = K.cnRows(b6, new Map([['KRW-Z', c6]]), { at: 1 });
  assert.equal(d.rows[0].sc[6], 2); // 저장 값은 그대로
  const h = K.cnCardHtml(d, { now: 2, open: new Set(['KRW-Z']) });
  const cells = [...h.matchAll(/<span class="cn-sc">([^<]*)<\/span>/g)].map(m => m[1]);
  assert.equal(cells[6], '—'); assert.equal(cells[5], '+1');
  // 7명 중 한 칸이 표·몫 둘 다 비어도 —
  const d7 = K.cnRows(b6, new Map([['KRW-Z', { ...c6, n: 7, g: [...c6.g, null], dirs: [...c6.dirs, null] }]]), { at: 1 });
  assert.equal([...K.cnCardHtml(d7, { now: 2, open: new Set(['KRW-Z']) }).matchAll(/<span class="cn-sc">([^<]*)<\/span>/g)][6][1], '—');
});

test('🔧 합의 가점 뒤에도 칸 다시 그림 (agents.js cnbGot 블록에 cnAll())', () => {
  const a = read('app/js/agents.js'), i = a.indexOf('if (cnbGot.length)');
  assert.ok(i > 0); assert.match(a.slice(i, a.indexOf('\n', i)), /cnAll\(\); \}/);
});
