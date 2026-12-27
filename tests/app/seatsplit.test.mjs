// 🔬 v228.120 AI 자리 쪼개 보기 (묶기 · t · 기억 · 서버 → 폰 같음 · 기록 고리)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const X = await import('../../app/js/seatsplit.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-27T06:00:00Z'); // 한국 15시
const H = 3600e3;
const B = o => new TextEncoder().encode(JSON.stringify(o)).length;
const C = (m, hAgo, g1, o = {}) => ({ m, at: NOW - hAgo * H, px: 100, rt: 0.2, k: 'c', g: [g1 / 2, g1, 1], ...o });

test('ssResult: 회의 결과 → id (승우·다인·도현·리스크·기준 아래·심사 못 감)', () => {
  const res = { need: 1.5, board: [{ market: 'KRW-A', total: 1 }, { market: 'KRW-B', total: 2 }], decision: 'BUY', market: 'KRW-C', others: [{ market: 'KRW-D', decision: 'HOLD', reason: 'zen', zen: { dain: 1 } }, { market: 'KRW-E', decision: 'HOLD', reason: 'zen', zen: {} }, { market: 'KRW-F', decision: 'HOLD', reason: 'risk' }, { market: 'KRW-G', decision: 'HOLD', reason: 'ace', ace: { decision: 'HOLD' } }, { market: 'KRW-H', decision: 'HOLD', reason: 'insp' }] };
  assert.equal(X.ssResult(res, 'KRW-A'), 'bar');
  assert.equal(X.ssResult(res, 'KRW-B'), 'more');
  assert.equal(X.ssResult(res, 'KRW-C'), 'bh');
  assert.equal(X.ssResult(res, 'KRW-D'), 'dain');
  assert.equal(X.ssResult(res, 'KRW-E'), 'zen');
  assert.equal(X.ssResult(res, 'KRW-F'), 'risk');
  assert.equal(X.ssResult(res, 'KRW-G'), 'ace');
  assert.equal(X.ssResult(res, 'KRW-H'), 'dain');
  assert.equal(X.ssHbR('buy'), 'bh'); assert.equal(X.ssHbR('weak'), 'ace'); assert.equal(X.ssHbR(undefined), '?'); assert.equal(X.ssHbR('zocap'), 'etc');
});

test('ssBase = chartfeat cfBase (복사가 같음)', async () => {
  const CF = await import('../../app/js/chartfeat.js');
  for (const b of [{ total: 2 }, { total: 2, cbA: 1, cbT: 1.7 }, { total: 2, suD: 0.3 }, { total: 2, cfA: 0.2, suD: 0.1 }, { total: null }]) assert.equal(X.ssBase(b), CF.cfBase(b));
});

test('ssMeetRows: 지금 자리 코인만 · 새 칸 (종류·길·점수 여유·거래대금·순위·변화·급증·강함·결과)', () => {
  const picks = [
    { market: 'KRW-A', focus: true, ticker: { value24hKRW: 3e10, chg24h: 7.5 }, sgr: { s: 0.4 } },
    { market: 'KRW-B', sgInj: 1, ticker: { value24hKRW: 9e10, chg24h: -2 } },
    { market: 'KRW-C', ticker: { value24hKRW: 1e9, chg24h: 0 }, sim: { near: true } },
  ];
  const res = { need: 1.5, board: [{ market: 'KRW-A', total: 1.8 }, { market: 'KRW-B', total: 1.2 }, { market: 'KRW-C', total: 1.4, cfA: 0.2 }], decision: 'HOLD', market: 'KRW-A', reason: 'ace', ace: {} };
  const snap = { picks, sgM: { old: ['KRW-A', 'KRW-B'], alt: ['KRW-A', 'KRW-C'], live: 0 } };
  const rs = { by: { 'KRW-A': { r15: 1.4, vx: 2.6, s: 1.9 } } };
  const rows = X.ssMeetRows(res, snap, { rs, via: 'news', now: NOW });
  assert.deepEqual(rows.map(r => r.m), ['KRW-A', 'KRW-B']); // 실전 아님 → old
  const [a, b] = rows;
  assert.deepEqual(a, { m: 'KRW-A', at: NOW, k: 'news', w: 'fo', r: 'ace', g: 0.3, v: 300, vk: 2, c: 7.5, q: 1.4, x: 2.6, s: 1.9 });
  assert.equal(b.w, 'ij'); assert.equal(b.r, 'bar'); assert.equal(b.g, -0.3); assert.equal(b.vk, 1); assert.equal(b.q, undefined);
  const live = X.ssMeetRows(res, { ...snap, sgM: { ...snap.sgM, live: 1 } }, { via: 'weird', now: NOW });
  assert.deepEqual(live.map(r => r.m), ['KRW-A', 'KRW-C']); assert.equal(live[1].w, 'nr'); assert.equal(live[1].g, -0.3); assert.equal(live[0].k, 'etc');
  assert.deepEqual(X.ssMeetRows(res, { picks }, {}), []); // 💪 기록 없는 회의 → 안 적음
});

test('ssView: 같은 코인 60분 안 한 번 · 7일 · 칸 묶기 · t · 이긴% · 산 vs 안 산 · 기록 이음 (1분 안)', () => {
  const sg = [
    C('KRW-A', 2, -1, { o: 'n' }), C('KRW-A', 1.5, 5, { o: 'n' }), // 30분 뒤 같은 코인 → 빠짐
    C('KRW-B', 3, -0.5, { o: 'j', b: 1, x: -0.8 }), C('KRW-C', 4, 0.5), C('KRW-D', 5, -0.6, { o: 'n' }),
    C('KRW-E', 24 * 8, -9), // 7일 밖
    { ...C('KRW-F', 2, -3), k: 'a' }, // 그림자 줄 (자리 아님)
    { m: 'KRW-G', at: NOW - 2 * H, k: 'c' }, // 아직 채점 전
  ];
  const ss = [{ m: 'KRW-A', at: NOW - 2 * H + 20, k: 'news', w: 'fo', g: 0.3, v: 300, c: 7.5, q: 1.4, x: 2.6, r: 'ace' }, { m: 'KRW-D', at: NOW - 5 * H + 120e3, k: 'meet' }]; // D 는 2분 차이 → 안 이음
  const hb = [{ m: 'KRW-C', at: NOW - 4 * H - 500, k: 'risk' }];
  const v = X.ssView({ sg, hb, ss, now: NOW });
  assert.equal(v.n, 4); assert.equal(v.rec, 1);
  const xs = [-1, -0.5, 0.5, -0.6], m = xs.reduce((a, b) => a + b) / 4, sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / 3);
  assert.equal(v.m, Math.round(m * 1000) / 1000); assert.equal(v.t, Math.round(m / (sd / 2) * 10) / 10); assert.equal(v.w, 25);
  const D = Object.fromEntries(v.d.map(([d, bs]) => [d, Object.fromEntries(bs.map(b => [b[0], b]))]));
  assert.deepEqual(Object.keys(D.r).sort(), ['?', 'ace', 'buy', 'risk']);
  assert.equal(D.o.n[1], 2); assert.equal(D.o.j[1], 1); assert.equal(D.o['-'][1], 1);
  assert.equal(D.k.news[1], 1); assert.equal(D.mo.y[1], 1); assert.equal(D.g.d[1], 1); assert.equal(D.v.d[1], 1); assert.equal(D.c.d[1], 1);
  assert.equal(D.h['12'][1] + (D.h['9']?.[1] || 0), 4);
  assert.deepEqual(v.bh.slice(0, 4), [1, -0.5, 3, Math.round((-1 + 0.5 - 0.6) / 3 * 1000) / 1000]); assert.equal(v.bh[5], 1); assert.equal(v.bh[6], -0.8);
});

test('ssLeaks: t ≤ −2 · n 5↑ · 새는 양 큰 순 3개', () => {
  const v = { d: [['k', [['news', 20, -0.5, -3, 30], ['meet', 40, -0.2, -1.5, 40]]], ['v', [['a', 10, -1.2, -4, 10], ['b', 4, -3, -5, 0]]], ['h', [['3', 40, -0.4, -2.2, 35], ['6', 12, -0.1, -2.1, 40]]]] };
  const L = X.ssLeaks(v);
  assert.deepEqual(L.map(x => `${x.dim}:${x.b}`), ['h:3', 'v:a', 'k:news']);
});

test('ssViewC: 5분 기억 · 기록하면 새로', () => {
  mem.clear(); X.ssReset();
  S.save('sgBook', { v: 1, rows: [C('KRW-A', 2, -1)] });
  const a = X.ssViewC(NOW); assert.equal(a.n, 1);
  S.save('sgBook', { v: 1, rows: [C('KRW-A', 2, -1), C('KRW-B', 2, 1)] });
  assert.equal(X.ssViewC(NOW + 4 * 60e3), a); // 5분 안 → 같은 값
  assert.equal(X.ssViewC(NOW + 5 * 60e3).n, 2); // 5분 지나면 새로
  const b = X.ssViewC(NOW + 6 * 60e3);
  const res = { need: 1, board: [{ market: 'KRW-A', total: 2 }] }, snap = { picks: [{ market: 'KRW-A', ticker: { value24hKRW: 1e10, chg24h: 1 } }], sgM: { old: ['KRW-A'], alt: [], live: 0 } };
  assert.equal(X.ssRecord(res, snap, { now: NOW + 6 * 60e3 }), 1);
  assert.notEqual(X.ssViewC(NOW + 6.5 * 60e3), b); // 기록하면 기억 지움
  assert.equal(X.ssRows().length, 1);
  // 보관: 400줄 · 8일
  const many = Array.from({ length: 450 }, (_, i) => ({ m: 'KRW-Z', at: NOW - i * 60e3 }));
  assert.equal(X.ssPrune([...many, { m: 'KRW-Y', at: NOW - 9 * 864e5 }], NOW).length, 400);
});

test('서버 → 폰: ssSlim ≤1.5KB · 새는 곳은 안 버림 · ssIn 이 같은 값을 돌려줌 (같은 요약)', () => {
  const sg = [], ss = [], ks = ['meet', 'news', 'theme', 'surge', 'breakout', 'upbit', 'binance', 'listing'];
  for (let i = 0; i < 300; i++) {
    const m = `KRW-C${i}`, at = NOW - (i * 0.5 + 1) * H, g1 = i % 7 === 0 ? -2 - (i % 3) * 0.1 : ((i * 37) % 11 - 5) / 5;
    sg.push({ m, at, k: 'c', g: [g1 / 2, g1, 1], o: ['n', 'j', 'u', 'b'][i % 4], ...(i % 5 === 0 ? { b: 1 } : {}), sp: (i % 4) * 0.7, hs: (i % 3) * 0.08 });
    ss.push({ m, at, k: ks[i % 8], w: ['fo', 'ij', 'ps', 'nr', 'big', 'ev'][i % 6], g: (i % 9) / 4 - 1, v: (i % 13) * 90, vk: (i % 8) + 1, c: (i % 21) - 8, q: (i % 5) / 2 - 0.5, x: (i % 4) * 0.8, s: (i % 6) / 2 - 0.5, r: ['ace', 'dain', 'zen', 'risk', 'bar', 'more', 'bh'][i % 7] });
  }
  const v = X.ssView({ sg, ss, now: NOW }), s = X.ssSlim(v);
  assert.ok(B(s) <= 1500, `크기 ${B(s)}`);
  const p = X.ssIn(JSON.parse(JSON.stringify(s)));
  assert.equal(p.n, v.n); assert.equal(p.rec, v.rec); assert.equal(p.w, v.w);
  assert.ok(Math.abs(p.m - v.m) < 0.006); assert.ok(Math.abs(p.t - v.t) < 0.06);
  const L0 = X.ssLeaks(v), L1 = X.ssLeaks(p);
  assert.ok(L0.length > 0);
  assert.deepEqual(L1.map(x => `${x.dim}:${x.b}:${x.n}`), L0.map(x => `${x.dim}:${x.b}:${x.n}`));
  // 폰 화면: 서버 값 · 혼자 값 둘 다 같은 요약 줄
  const h0 = X.ssCardHtml(v), h1 = X.ssCardHtml(p);
  const top = h => h.match(/가장 새는 곳: [^<]*/)[0].replace(/[−+]?\d+\.\d+%|t [−]?\d+\.\d/g, '#');
  assert.equal(top(h0), top(h1));
  assert.match(h0, /⚠ 새는 곳/);
  // 작은 값은 그대로 (버리는 것 없음)
  const sm = X.ssView({ sg: sg.slice(0, 10), ss: ss.slice(0, 10), now: NOW });
  assert.equal(X.ssIn(X.ssSlim(sm)).d.reduce((a, [, bs]) => a + bs.length, 0), sm.d.reduce((a, [, bs]) => a + bs.length, 0));
  // 이상한 값
  assert.equal(X.ssIn(null), null); assert.equal(X.ssIn({ d: 3 }), null);
  const bad = X.ssIn({ n: 3, d: [['zz', 'a', 1, 2, 3, 4], ['k', 'nope', 1, 2, 3, 4, 'news', 2, -50, -21, 999]], bh: [] });
  assert.deepEqual(bad.d, [['k', [['news', 2, -0.5, -2.1, 100]]]]);
});

test('카드: 표본 없음 · 기록 시작 (n건) · 산 vs 안 산 문장', () => {
  assert.match(X.ssCardHtml(null), /서버 값을 기다리는/);
  assert.match(X.ssCardHtml({ n: 0, d: [], bh: [0, null, 0, null, 0, 0, null] }), /아직 없어요/);
  const sg = Array.from({ length: 12 }, (_, i) => C(`KRW-${i}`, i + 1, i % 2 ? -1 : -0.8, i < 6 ? { b: 1 } : {}));
  const v = X.ssView({ sg, ss: [{ m: 'KRW-0', at: NOW - H, k: 'meet' }], now: NOW });
  const h = X.ssCardHtml(v);
  assert.match(h, /회의 종류 <small class="muted">기록 시작 \(1건\)<\/small>/);
  assert.match(h, /산 자리 6건/); assert.match(h, /안 산 자리 6건/);
  assert.match(h, /가장 새는 곳: /);
});

test('연결: 엔진 고리 (v175Res) · 서버 ss · viewer ssView · 기록 탭 카드 · sw · README', async () => {
  mem.clear(); X.ssReset();
  class E { v175Res(res) { this.seen = res; return 7; } skFresh() { return { by: { 'KRW-A': { r15: 2, vx: 3 } } }; } }
  X.ssInstall(E); X.ssInstall(E);
  const e = new E(); e.via = 'surge';
  const r = e.v175Res({ need: 1, board: [] }, { picks: [{ market: 'KRW-A' }], sgM: { old: ['KRW-A'], alt: [], live: 0 } });
  assert.equal(r, 7); assert.equal(X.ssRows().length, 1);
  assert.deepEqual([X.ssRows()[0].k, X.ssRows()[0].q, X.ssRows()[0].x], ['surge', 2, 3]);
  assert.equal(new E().v175Res(null, null), 7); // 망가진 값이어도 회의 그대로
  assert.match(read('app/js/simpass.js'), /import\('\.\/seatsplit\.js'\)\.then\(m => m\.ssInstall\(Engine\)\)/);
  assert.match(read('app/js/srvhost.js'), /ss: \(\(\) => \{ try \{ return ssSumC\(engine, now\)/);
  assert.match(read('app/js/viewer.js'), /st\.ssView = M\.ss \? ssIn\(M\.ss\)/);
  assert.match(read('app/js/main.js'), /ssCardHtml\(S\.srvView\(\) \? engine\.st\?\.ssView : ssViewC\(Date\.now\(\)\)/);
  assert.match(read('app/index.html'), /<h2>🔬 AI 자리 쪼개 보기<\/h2>[^\n]*<div id="sscard"><\/div>/);
  assert.match(read('app/sw.js'), /'js\/seatsplit\.js'/);
  assert.match(read('app/README.md'), /## v228\.\d+ 🔬 AI 자리 쪼개 보기/);
  // 매매 쪽 파일은 안 읽음 (보기만)
  const src = read('app/js/seatsplit.js');
  assert.doesNotMatch(src, /from '\.\/(engine|broker|agents|notify|exitx)\.js'/);
});
