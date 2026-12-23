import test from 'node:test';
import assert from 'node:assert/strict';
import { DT, DT_IDS, DT_BAR, DT_SHADOW, DT_SKIPPED, DT_VOTE, DK, DK_COST, deskPrep, deskScan, deskVotes, detect, btTrade, btDeskTech, statsOf, deskCols, finish } from '../../app/js/desktech.js';
import { SETUPS } from '../../app/js/setups.js';

// ── 봉 만들기 ─────────────────────────────────────────────────────────────
// segs: [{ n, d(봉당 %), z(지그재그 %), v(거래대금), w(꼬리 %) }] → 봉 (t: ms)
const T0 = Date.UTC(2026, 11, 1, 15, 0); // KST 12-02 00:00
export function gen(segs, { u = 5, t0 = T0, p0 = 1000 } = {}) {
  const out = []; let p = p0, k = 0, sd = 12345; const rnd = () => (sd = (sd * 1103515245 + 12345) % 2147483648) / 2147483648 - 0.5;
  for (const s of segs) for (let j = 0; j < s.n; j++, k++) {
    const base = p * (1 + (s.d || 0) / 100), z = (s.z ?? 0.1) / 100, c = base * (1 + (k % 2 ? z : -z) + (s.r || 0) / 100 * rnd());
    const o = out.length ? out.at(-1).close : p0, w = (s.w ?? 0.05) / 100 * (s.r ? 1 + 2 * rnd() : 1);
    out.push({ t: t0 + k * u * 60e3, open: o, high: Math.max(o, c) * (1 + w), low: Math.min(o, c) * (1 - w), close: c, value: s.v ?? 1e6 });
    p = base;
  }
  return out;
}
const bar = (bs, o, h, l, c, v = 1e6, u = 5) => { const t = bs.at(-1).t + u * 60e3; bs.push({ t, open: o, high: h, low: l, close: c, value: v }); return bs; };
const up = (bs, pct, v = 1e6, w = 0.05, u = 5) => { const o = bs.at(-1).close, c = o * (1 + pct / 100); return bar(bs, o, Math.max(o, c) * (1 + w / 100), Math.min(o, c) * (1 - w / 100), c, v, u); };
const firstHit = (id, P, from) => { const d = DT.find(x => x.id === id), S = d.tf === '1m' ? P.S1 : P.S5; for (let i = from; i < S.n; i++) { const r = detect(id, { P, i }); if (r) return r; } return null; };

// ── 기술마다 맞는 그림(pos) · 아닌 그림(neg) ───────────────────────────────
const NOW = Date.UTC(2026, 11, 2, 3, 0);
const FIX = {
  c2: { from: 458, pos: () => ({ m5: gen([{ n: 460, d: 0.06, z: 0.1 }, { n: 3, d: -0.35, z: 0 }]) }), neg: () => ({ m5: gen([{ n: 460, d: -0.06, z: 0.1 }, { n: 3, d: -0.35, z: 0 }]) }) }, // 아래 추세면 안 삼
  ib: { from: 458, pos: () => ({ m5: ibs(0.1) }), neg: () => ({ m5: ibs(0.5) }) },
  d4: { from: 458, pos: () => ({ m5: d4(4) }), neg: () => ({ m5: d4(3) }) },
  zv: { from: 185, pos: () => ({ m1: zv(6e6) }), neg: () => ({ m1: zv(1e6) }) }, // 거래 폭발 없으면 안 삼
  s1: { from: 300, pos: () => ({ m5: s1(false) }), neg: () => ({ m5: s1(true) }) }, // 오늘 이미 닿았으면 안 삼
  tt: { from: 140, pos: () => ({ m5: tt(0.5) }), neg: () => ({ m5: tt(-0.5) }) },
  ax: { from: 150, pos: () => ({ m5: ax(0.25) }), neg: () => ({ m5: ax(-0.25) }) },
  el: { from: 150, pos: () => ({ m5: el(0.08) }), neg: () => ({ m5: el(-0.08) }) },
  cw: { from: 120, pos: () => ({ m5: cw(-0.3) }), neg: () => ({ m5: cw(-0.6) }) }, // RSI 40 밑으로 빠지면 안 삼
  ob: { from: 101, pos: () => ({ m5: ob(3e6, 0.5e6) }), neg: () => ({ m5: ob(0.5e6, 3e6) }) },
  pv: { from: 100, pos: () => ({ m5: pv(3e6) }), neg: () => ({ m5: pv(0.8e6) }) },
  e9: { from: 150, pos: () => e9(0.08), neg: () => e9(-0.08) }, // 5분 내림이면 안 삼
  o1: { from: 95, pos: () => ({ m1: o1(3e6) }), neg: () => ({ m1: o1(1e6) }) },
  hl: { from: 100, pos: () => ({ m1: hl(true) }), neg: () => ({ m1: hl(false) }) }, // 저점이 낮아지면 안 삼
};
function ibs(f) { const b = gen([{ n: 460, d: 0.06, z: 0.1 }]); const o = b.at(-1).close, h = o * 1.003, l = o * 0.997; return bar(b, o, h, l, l + f * (h - l)); }
function d4(k) { const b = gen([{ n: 460, d: 0.06, z: 0.1 }]); for (let j = 0; j < 4; j++) up(b, j < k ? -0.15 : 0.15); return b; }
function zv(v) { const b = gen([{ n: 150, d: 0, z: 0.1 }, { n: 40, d: -0.05, z: 0.1 }], { u: 1 }); const o = b.at(-1).close; return bar(b, o, o * 1.0005, o * 0.99, o * 0.997, v, 1); }
function s1(early) {
  const b = gen([{ n: 288, d: 0, z: 0.05 }]); b[100].high = 1010; b[200].low = 995; b.at(-1).close = 1000; // 전날 고 1010 · 저 995 · 종 1000 → P 1001.67 · S1 993.33
  const d2 = gen([{ n: 40, d: -0.01, z: 0.03 }], { t0: T0 + 288 * 300e3, p0: 1000 }); d2[0].open = 1000; b.push(...d2);
  if (early) b[300].low = 993.4;
  const o = b.at(-1).close; bar(b, o, o, 993.2, 993.6); return bar(b, 993.6, 995.5, 993.4, 995.3);
}
function tt(pct) { const b = gen([{ n: 120, d: 0.03, z: 0.15 }, { n: 30, d: 0, z: 0.01, w: 0.01 }]); return up(b, pct, 2e6); }
function ax(s) { return gen([{ n: 120, d: -0.05, z: 0, r: 0.2 }, { n: 40, d: 0, z: 0, r: 0.2 }, { n: 12, d: s, z: 0, r: 0.1 }]); }
function el(d) { const b = gen([{ n: 150, d, z: 0, r: 0.1 }]); for (let j = 0; j < 4; j++) up(b, -0.12); return up(b, 0.3); }
function cw(dd) { const b = gen([{ n: 100, d: 0, z: 0.05 }, { n: 20, d: 0.15, z: 0.03 }]); for (let j = 0; j < 5; j++) up(b, dd); return up(b, 0.12); }
function ob(vu, vd) { const b = gen([{ n: 100, d: 0.05, z: 0, r: 0.08 }]); const o = b.at(-1).close; bar(b, o, o * 1.0025, o * 0.9995, o * 1.0005); for (let j = 0; j < 14; j++) up(b, j % 2 ? 0.05 : -0.05, j % 2 ? vu : vd); return up(b, 0.08, vu); }
function pv(v) { const b = gen([{ n: 100, d: 0.08, z: 0, r: 0.08 }]); for (let j = 0; j < 5; j++) up(b, -0.12, 1e6); return up(b, 0.2, v); }
function e9(d5) {
  const m5 = gen([{ n: 100, d: d5, z: 0, r: 0.1 }]), t1 = m5.at(-1).t + 5 * 60e3 - 150 * 60e3;
  const m1 = gen([{ n: 150, d: 0.03, z: 0, r: 0.04 }], { u: 1, t0: t1 }); for (let j = 0; j < 5; j++) up(m1, -0.05, 1e6, 0.02, 1); up(m1, 0.15, 1.5e6, 0.01, 1);
  return { m5, m1 };
}
function o1(v) { // KST 7:30 부터 1분봉 · 9:00~9:15 범위 1000~1003
  const b = gen([{ n: 90, d: 0, z: 0.03 }], { u: 1, t0: Date.UTC(2026, 11, 2, 22, 30) });
  for (let j = 0; j < 15; j++) { const o = b.at(-1).close, c = j % 2 ? 1002.5 : 1000.5; bar(b, o, j === 7 ? 1003 : Math.max(o, c) + 0.1, j === 3 ? 1000 : Math.min(o, c) - 0.1, c, 1e6, 1); }
  for (let j = 0; j < 5; j++) { const o = b.at(-1).close, c = j % 2 ? 1002.6 : 1001.5; bar(b, o, Math.max(o, c) + 0.1, Math.min(o, c) - 0.1, c, 1e6, 1); }
  const o = b.at(-1).close; return bar(b, o, 1003.8, o - 0.1, 1003.6, v, 1);
}
function hl(higher) {
  const b = gen([{ n: 100, d: 0, z: 0, r: 0.06 }], { u: 1 });
  for (const s of [-0.2, -0.2, -0.15, 0.2, 0.25, 0.2, -0.1, -0.12, higher ? -0.05 : -0.5, 0.06, 0.05, 0.04, -0.03, 0.03, 0.3]) up(b, s, s === 0.3 ? 2.5e6 : 1e6, 0.02, 1);
  return b;
}
// 체결: { at, price, vol, ab } (원 = price × vol)
const tr = (at, px, krw, buy) => ({ at, price: px, vol: krw / px, ab: buy ? 'BID' : 'ASK' });
function cvT(recentSell) {
  const xs = [];
  for (let s = 600; s > 420; s -= 5) xs.push(tr(NOW - s * 1e3, 1000 - (600 - s) / 180, 2e6, false)); // 1000 → 999 무거운 매도 (CVD 바닥)
  for (let s = 420; s > 240; s -= 5) xs.push(tr(NOW - s * 1e3, 999 + (420 - s) / 120, 2e6, true)); // 1000.5 로 회복 (매수)
  for (let s = 240; s > 180; s -= 5) xs.push(tr(NOW - s * 1e3, 1000.5, 1e6, s % 10 === 0));
  for (let s = 180; s > 90; s -= 5) xs.push(tr(NOW - s * 1e3, 1000.5 - (180 - s) / 90 * 2.2, recentSell, false)); // 998.3 까지 (더 낮은 저점)
  for (let s = 90; s >= 0; s -= 5) xs.push(tr(NOW - s * 1e3, 998.3 + (90 - s) / 90 * 1.5, 1e6, true)); // 튐
  return xs;
}
function abT(fall) {
  const xs = [];
  for (let s = 360; s > 60; s -= 5) xs.push(tr(NOW - s * 1e3, 1000 + (s % 10 ? 0.2 : -0.2), 1e6, s % 10 === 0));
  for (let s = 60; s > 0; s -= 4) xs.push(tr(NOW - s * 1e3, fall ? 1000 - (60 - s) / 30 : 999.95, 5e6, false));
  xs.push(tr(NOW, fall ? 998 : 1000, 1e6, true));
  return xs;
}
function wpT(hold) {
  const xs = [];
  for (let s = 600; s > 60; s -= 5) xs.push(tr(NOW - s * 1e3, 1000, 1e6, s % 10 === 0));
  xs.push(tr(NOW - 60e3, 1000.5, 5e7, true));
  for (let s = 55; s >= 0; s -= 5) xs.push(tr(NOW - s * 1e3, hold ? 1000.6 : 1000.2, 1e6, s % 15 !== 0));
  return xs;
}
const units = (bid, ask, bq, aq) => Array.from({ length: 5 }, (_, k) => ({ bid_price: bid - k * 0.5, ask_price: ask + k * 0.5, bid_size: bq, ask_size: aq }));
function ofB(rise) { const xs = []; for (let s = 60, k = 0; s >= 0; s -= 2, k++) xs.push({ at: NOW - s * 1e3, units: units(1000, 1000.5, rise ? 10 + k : 40 - k, rise ? 40 - k : 10 + k) }); return xs; }
function biB(flip) { const xs = []; for (let s = 60; s >= 0; s -= 4) xs.push({ at: NOW - s * 1e3, units: s > 20 ? units(1000, 1000.5, 5, 15) : flip ? units(1000, 1000.5, 20, 5) : units(1000, 1000.5, 10, 10) }); return xs; }
const FLOWFIX = {
  cv: { pos: () => ({ trades: cvT(0.3e6), now: NOW }), neg: () => ({ trades: cvT(6e6), now: NOW }) }, // 최근 매도도 무거우면 CVD 도 더 낮음 → 아님
  ab: { pos: () => ({ trades: abT(false), now: NOW }), neg: () => ({ trades: abT(true), now: NOW }) }, // 값이 빠지면 흡수 아님
  wp: { pos: () => ({ trades: wpT(true), now: NOW }), neg: () => ({ trades: wpT(false), now: NOW }) }, // 고래 값 아래로 내려오면 아님
  of: { pos: () => ({ book: ofB(true), now: NOW }), neg: () => ({ book: ofB(false), now: NOW }) },
  bi: { pos: () => ({ book: biB(true), now: NOW }), neg: () => ({ book: biB(false), now: NOW }) },
};
const okHit = (r, id) => {
  assert.equal(r.id, id); assert.ok(r.stop < r.entry, `${id} stop<entry`); assert.ok(r.stopPct <= DK.stopMax + 1e-9 && (r.entry - r.stop) / r.entry * 100 <= DK.stopMax + 1e-9, `${id} cap`);
  assert.ok(r.target > r.entry, `${id} target`); assert.ok(r.strength >= 0 && r.strength <= 1); assert.match(r.why, /\d/); assert.ok('ABCDE'.includes(r.family)); assert.ok(r.emoji && r.ko);
};

test('목록: 19가지 · 이름 겹침 없음 · 예전 자리 34개와 다른 id · 메타 · 합의 표', () => {
  assert.equal(DT.length, 19); assert.equal(new Set(DT_IDS).size, DT.length);
  const old = new Set([...SETUPS.map(s => s.id), 'cd']); assert.equal(old.size, 35);
  for (const d of DT) { assert.ok(!old.has(d.id), d.id); assert.ok('ABCDE'.includes(d.family)); assert.ok(d.needs.length && d.needs.every(x => ['bars1m', 'bars5m', 'trades', 'book'].includes(x))); assert.ok(d.rule && d.src && d.emoji && d.ko); assert.equal(d.bt, !d.shadow); }
  assert.equal(DT_BAR.length, 14); assert.ok(!DT_IDS.includes('bf')); assert.ok(DT_SKIPPED.some(s => s.dup === 'fl'));
  assert.equal(DT_VOTE.c2, 'e5dip'); assert.equal(DT_VOTE.ib, 'e5dip'); assert.equal(DT_VOTE.d4, 'e5dip'); assert.equal(DT_VOTE.zv, 'vb'); assert.equal(DT_VOTE.e9, 'rb'); assert.equal(DT_VOTE.tt, 'tt');
  for (const d of DT) if (d.dup) assert.ok(old.has(d.dup), d.dup); assert.deepEqual([...DT_SHADOW].sort(), ['ab', 'bi', 'cv', 'of', 'wp']);
  for (const s of DT_SKIPPED) assert.ok(old.has(s.dup), s.dup);
  assert.equal(DK_COST, 0.18);
});

for (const [id, F] of Object.entries(FIX)) {
  test(`봉 기술 ${id}: 맞는 그림에서 나오고 아닌 그림에선 안 나옴 · 손절<산 값 · 1.2% 안 · 잘라도 같음`, () => {
    const pos = F.pos(), P = deskPrep(pos), r = firstHit(id, P, F.from);
    assert.ok(r, `${id} pos`); okHit(r, id);
    assert.equal(firstHit(id, deskPrep(F.neg()), F.from), null, `${id} neg`);
    // 미래 봉 없이 다시 계산해도 같음 (5분봉·1분봉 모두 그 봉 끝 시각까지만)
    const d = DT.find(x => x.id === id), tEnd = r.at + (d.tf === '1m' ? 1 : 5);
    const cut = bs => bs && bs.filter(b => b.t / 60e3 + (bs === pos.m1 ? 1 : 5) <= tEnd);
    const P2 = deskPrep({ m5: cut(pos.m5), m1: cut(pos.m1) });
    assert.deepEqual(detect(id, { P: P2, i: r.i }), r);
    assert.deepEqual(detect(id, { P: P2 }), r); // 마지막 봉 = 그 봉
  });
}
for (const [id, F] of Object.entries(FLOWFIX)) {
  test(`체결·호가 기술 ${id}: 맞는 그림 · 아닌 그림 · 미래 체결 무시`, () => {
    const ctx = F.pos(), r = detect(id, ctx);
    assert.ok(r, `${id} pos`); okHit(r, id); assert.equal(r.tf, id === 'of' || id === 'bi' ? 'book' : 'flow');
    assert.equal(detect(id, F.neg()), null, `${id} neg`);
    // now 뒤 체결·호가를 더해도 같음
    const fut = ctx.trades ? { ...ctx, trades: [...ctx.trades, tr(NOW + 5e3, 900, 9e8, false), tr(NOW + 9e3, 1100, 9e8, true)] } : { ...ctx, book: [...ctx.book, { at: NOW + 3e3, units: units(900, 1200, 1, 999) }] };
    assert.deepEqual(detect(id, fut), r);
    // now 를 안 주면 받은 것 중 가장 늦은 시각
    assert.deepEqual(detect(id, { ...ctx, now: undefined }), r);
  });
}

// 무작위 걸음 봉 (고정 씨앗)
function walk(n, u, seed, t0) { let s = seed; const rnd = () => (s = (s * 69069 + 1) % 4294967296) / 4294967296; let p = 1000; const out = [];
  for (let i = 0; i < n; i++) { const o = p; p = p * (1 + (rnd() - 0.495) * 0.006); out.push({ t: t0 + i * u * 60e3, open: o, high: Math.max(o, p) * (1 + rnd() * 0.002), low: Math.min(o, p) * (1 - rnd() * 0.002), close: p, value: 1e6 * (0.3 + rnd() * 2 + (rnd() < 0.03 ? 6 : 0)) }); }
  return out; }

test('미래 안 봄: 무작위 봉 모든 기술·여러 봉에서 잘라 다시 계산해도 같음 · 모든 신호 손절<산 값·1.2% 안', () => {
  const m5 = walk(600, 5, 11, T0), m1 = walk(600, 1, 13, T0 + 600 * 5 * 60e3 - 600 * 60e3), P = deskPrep({ m5, m1 });
  let hits = 0, checked = 0;
  for (const d of DT.filter(x => x.bt)) {
    const S = d.tf === '1m' ? P.S1 : P.S5;
    for (let i = 60; i < S.n; i++) {
      const r = detect(d.id, { P, i });
      if (r) { okHit(r, d.id); hits++; }
      if (!(r || i % 97 === 0)) continue;
      const tEnd = S.t[i] + (d.tf === '1m' ? 1 : 5);
      const P2 = deskPrep({ m5: m5.filter(b => b.t / 60e3 + 5 <= tEnd), m1: d.tf === '1m' ? m1.filter(b => b.t / 60e3 + 1 <= tEnd) : null });
      assert.deepEqual(detect(d.id, { P: P2, i }), r, `${d.id}@${i}`); checked++;
    }
  }
  assert.ok(hits >= 20, `hits ${hits}`); assert.ok(checked >= hits);
});

test('속도: 5분봉 600 + 1분봉 600 · 모든 봉 기술 ≤ 5ms (지표 한 번)', () => {
  const m5 = walk(600, 5, 21, T0), m1 = walk(600, 1, 23, T0 + 3000 * 60e3 - 600 * 60e3);
  for (let k = 0; k < 5; k++) deskScan({ P: deskPrep({ m5, m1 }) }, DT_BAR);
  const ms = [];
  for (let k = 0; k < 21; k++) { const t = performance.now(); deskScan({ P: deskPrep({ m5, m1 }) }, DT_BAR); ms.push(performance.now() - t); }
  ms.sort((a, b) => a - b);
  assert.ok(ms[10] <= 5, `median ${ms[10].toFixed(2)}ms`);
});

test('deskScan: 세기 순 · 봉+체결 같이 · 없는 자료는 조용히 건너뜀', () => {
  const P = deskPrep(FIX.c2.pos()), xs = deskScan({ P, ...FLOWFIX.wp.pos() });
  assert.ok(xs.some(x => x.id === 'c2') && xs.some(x => x.id === 'wp'));
  for (let k = 1; k < xs.length; k++) assert.ok(xs[k - 1].strength >= xs[k].strength);
  assert.deepEqual(deskScan({}), []); assert.equal(detect('zz', {}), null);
});

test('finish: 손절 0.5%(앱 SCALP.stopMin) 보다 가까우면 벌림 · 손절 ≥ 산 값이면 null · 1.2% 넘으면 null · 목표 1R 미만이면 1.5R · 3% 상한', async () => {
  const d = DT[0], { SCALP } = await import('../../app/js/sim.js');
  assert.equal(DK.stopMin, SCALP.stopMin);
  assert.equal(finish(d, 100, 98.7, 103, 0.5, 'x 1'), null);
  const a = finish(d, 100, 99.9, null, 2, 'x 1'); assert.equal(a.stop, 99.5); assert.equal(a.stopPct, 0.5); assert.equal(a.target, 100.75); assert.equal(a.strength, 1);
  const b = finish(d, 100, 99, 100.5, 0.5, 'x 1'); assert.equal(b.target, 101.5); assert.equal(b.rr, 1.5);
  assert.equal(finish(d, 100, 99, 110, 0.5, 'x 1').target, 103);
  assert.equal(finish(d, 100, 100.2, null, 0.5, 'x'), null); // 손절이 산 값 위 = 구조 틀림 → 버림
  assert.equal(finish(d, 100, 100, null, 0.5, 'x'), null);
});

test('시험 거래: 다음 봉 시가 · 손절/목표/같은 봉이면 손절 · 갭 · 30분 끝 · 비용 0.18% · 손절엔 미끄러짐 0.05% 더', () => {
  const mk = rows => deskCols(rows.map((r, k) => ({ t: T0 + k * 300e3, open: r[0], high: r[1], low: r[2], close: r[3], value: 1 })), 5);
  const flat = [100, 100.1, 99.9, 100];
  // 목표
  let S = mk([flat, [100, 100.2, 99.8, 100.1], [100.1, 101.2, 100, 101], ...Array(6).fill(flat)]);
  let x = btTrade(S, 0, { stop: 99.5, target: 101 }); assert.equal(x.why, 'target'); assert.ok(Math.abs(x.r - (1 - 0.18)) < 1e-9); assert.equal(x.exit, 2);
  // 손절
  S = mk([flat, [100, 100.2, 99.4, 99.6], ...Array(6).fill(flat)]);
  x = btTrade(S, 0, { stop: 99.5, target: 101 }); assert.equal(x.why, 'stop'); assert.ok(Math.abs(x.r - (-0.5 - 0.18 - 0.05)) < 1e-9);
  // 같은 봉에 둘 다 → 손절
  S = mk([flat, [100, 101.5, 99.4, 101], ...Array(6).fill(flat)]);
  assert.equal(btTrade(S, 0, { stop: 99.5, target: 101 }).why, 'stop');
  // 갭: 다음 봉 시가가 손절 아래
  S = mk([flat, flat, [99, 99.2, 98.8, 99], ...Array(5).fill(flat)]);
  x = btTrade(S, 0, { stop: 99.5, target: 101 }); assert.equal(x.why, 'gap'); assert.ok(Math.abs(x.r - (-1 - 0.18 - 0.05)) < 1e-9);
  // 30분(5분봉 6개) 끝 종가
  S = mk([flat, flat, flat, flat, flat, flat, [100, 100.4, 99.9, 100.3], flat, flat]);
  x = btTrade(S, 0, { stop: 99.5, target: 101 }); assert.equal(x.why, 'time'); assert.equal(x.exit, 6); assert.ok(Math.abs(x.r - (0.3 - 0.18)) < 1e-9);
  // 손절 1.2% 로 자름
  S = mk([flat, [100, 100, 98.7, 99], ...Array(6).fill(flat)]);
  x = btTrade(S, 0, { stop: 97, target: 101 }); assert.equal(x.why, 'stop'); assert.ok(Math.abs(x.r - (-1.2 - 0.18 - 0.05)) < 1e-9);
  // 30분을 다 못 보면 안 셈
  assert.equal(btTrade(mk([flat, flat, flat]), 0, { stop: 99.5, target: 101 }), null);
  // 시가가 이미 손절 아래 → 빼지 않고 시가에 바로 손절 (비용 + 미끄러짐만큼 잃음)
  x = btTrade(mk([flat, [99.4, 99.5, 99.3, 99.4], ...Array(6).fill(flat)]), 0, { stop: 99.5, target: 101 });
  assert.equal(x.why, 'gap0'); assert.equal(x.exit, 1); assert.ok(Math.abs(x.r - (-0.18 - 0.05)) < 1e-9);
  // 시가가 이미 목표 위 → 시가에 사서 바로 팖 (비용만 잃음)
  x = btTrade(mk([flat, [101.2, 101.5, 101, 101.3], ...Array(6).fill(flat)]), 0, { stop: 99.5, target: 101 });
  assert.equal(x.why, 'gapup'); assert.ok(Math.abs(x.r - (-0.18)) < 1e-9);
  // 코인별 비용
  x = btTrade(mk([flat, [100, 100.2, 99.4, 99.6], ...Array(6).fill(flat)]), 0, { stop: 99.5, target: 101 }, { cost: 0.4, stopSlip: 0.1 }); assert.ok(Math.abs(x.r - (-0.5 - 0.4 - 0.1)) < 1e-9);
});

test('statsOf: 평균 · 표준 오차 · 승률', () => {
  const s = statsOf([1, 2, 3, -2]); assert.equal(s.n, 4); assert.equal(s.mean, 1); assert.equal(s.win, 75);
  assert.ok(Math.abs(s.se - Math.sqrt(((0 + 1 + 4 + 9) / 3)) / 2) < 1e-4); assert.equal(s.t, +(1 / s.se).toFixed(2));
  assert.deepEqual(statsOf([]).n, 0);
});

test('btDeskTech: 코인별 봉 → 기술별 비용 뺀 성적 · 그림자 기술은 빠짐 · 같은 기술 겹치지 않게', () => {
  const b = FIX.c2.pos().m5; for (let k = 0; k < 10; k++) up(b, 0.1);
  const P = deskPrep({ m5: b }), hit = firstHit('c2', P, 458), one = btTrade(P.S5, hit.i, hit);
  const out = btDeskTech({ 'KRW-A': b, 'KRW-B': { m5: b } }, { ids: ['c2'] });
  assert.equal(out.cost, 0.18); assert.equal(out.holdMin, 30); assert.deepEqual(Object.keys(out.ids), ['c2']);
  assert.ok(out.ids.c2.n >= 2 && out.ids.c2.coins === 2);
  const all = btDeskTech({ 'KRW-A': { m5: walk(900, 5, 5, T0), m1: walk(900, 1, 7, T0) } });
  assert.deepEqual(Object.keys(all.ids).sort(), [...DT_BAR].sort()); assert.deepEqual(all.shadow.sort(), [...DT_SHADOW].sort());
  for (const s of Object.values(all.ids)) if (s.n) { assert.ok(Number.isFinite(s.mean)); assert.ok(s.n === 1 || s.se >= 0); }
  // 한 코인 한 번이면 그 거래 그대로
  const solo = btDeskTech({ X: b.slice(0, hit.i + 8) }, { ids: ['c2'] });
  assert.equal(solo.ids.c2.n, 1); assert.ok(Math.abs(solo.ids.c2.mean - +one.r.toFixed(4)) < 1e-9);
  // 코인별 비용 (costOf 같은 함수) → 그 코인만 더 뺌
  const two = btDeskTech({ 'KRW-A': b.slice(0, hit.i + 8), 'KRW-B': b.slice(0, hit.i + 8) }, { ids: ['c2'], costFor: m => (m === 'KRW-B' ? 0.5 : NaN) });
  assert.ok(Math.abs(two.ids.c2.mean - +(one.r - (0.5 - 0.18) / 2).toFixed(4)) < 1e-4);
});

test('안 닫힌 봉: now 를 주면 만들어지는 중인 마지막 봉은 버림 (빗썸 candles 끝 봉) · 정렬·같은 시각 하나만', () => {
  const m5 = FIX.c2.pos().m5, P0 = deskPrep({ m5 }), r = detect('c2', { P: P0 });
  assert.ok(r, 'c2 마지막 봉');
  const lastT = m5.at(-1).t, live = { t: lastT + 5 * 60e3, open: m5.at(-1).close, high: m5.at(-1).close * 1.02, low: m5.at(-1).close * 0.9, close: m5.at(-1).close * 0.95, value: 9e9 };
  const now = lastT + 7 * 60e3; // 새 봉은 2분째 만들어지는 중
  const P = deskPrep({ m5: [...m5, live], now });
  assert.equal(P.S5.n, P0.S5.n); assert.deepEqual(detect('c2', { P }), r);
  assert.equal(deskPrep({ m5: [...m5, live], now: lastT + 10 * 60e3 }).S5.n, P0.S5.n + 1); // 다 닫히면 씀
  // 열을 넘겨도 같은 규칙
  assert.equal(deskPrep({ m5: deskCols([...m5, live], 5), now }).S5.n, P0.S5.n);
  // 섞인 순서·같은 시각 → 정렬·뒤의 것
  const xs = m5.slice(-5), dup = { ...xs[2], close: xs[2].close * 1.001 }, S = deskCols([xs[3], xs[0], dup, xs[4], xs[1], xs[2]], 5);
  assert.equal(S.n, 5); for (let k = 1; k < S.n; k++) assert.ok(S.t[k] > S.t[k - 1]); assert.equal(S.c[2], xs[2].close);
  // 1분봉도
  const m1 = FIX.o1.pos().m1, P1 = deskPrep({ m1 }), o = detect('o1', { P: P1 }); assert.ok(o);
  const m1L = [...m1, { ...m1.at(-1), t: m1.at(-1).t + 60e3, close: m1.at(-1).close * 0.9 }];
  assert.deepEqual(detect('o1', { P: deskPrep({ m1: m1L, now: m1.at(-1).t + 90e3 }) }), o);
});

test('🌇 9시 첫 15분 범위: 범위 안 1분봉이 80% 안 되면 안 삼 (얇은 코인)', () => {
  const m1 = FIX.o1.pos().m1; assert.ok(firstHit('o1', deskPrep({ m1 }), 95));
  const anc = Date.UTC(2026, 11, 3, 0, 0), thin = m1.filter(b => !(b.t > anc && b.t < anc + 15 * 60e3 && (b.t / 60e3) % 3)); // 9:00 은 남기고 3분 중 2분 비움
  assert.ok(thin.length < m1.length - 5);
  assert.equal(firstHit('o1', deskPrep({ m1: thin }), 80), null);
});

test('합의 표: 🪃🔋⏬ 은 한 표 (센 것) · 다른 표는 그대로', () => {
  const hs = [{ id: 'c2', strength: 0.6 }, { id: 'ib', strength: 0.7 }, { id: 'd4', strength: 0.5 }, { id: 'tt', strength: 0.55 }, null];
  const v = deskVotes(hs); assert.deepEqual(v.map(x => x.id), ['ib', 'tt']); assert.deepEqual(deskVotes([]), []);
});

test('🌊 OFI: 기준 호가가 창 시작보다 10초 넘게 낡으면 안 씀 · 🧮 CVD: 체결이 10분 못 덮어도 5분↑ 이면 봄', () => {
  const b = FLOWFIX.of.pos().book, t0 = NOW - 30e3, keep = b.filter(x => x.at > t0 || x.at < t0 - 20e3);
  assert.ok(detect('of', { book: b, now: NOW })); assert.equal(detect('of', { book: keep, now: NOW }), null);
  const tr7 = FLOWFIX.cv.pos().trades.filter(x => x.at > NOW - 7 * 60e3), tr4 = FLOWFIX.cv.pos().trades.filter(x => x.at > NOW - 4 * 60e3);
  const r7 = detect('cv', { trades: tr7, now: NOW }); assert.ok(r7, 'cv 7분'); okHit(r7, 'cv');
  assert.equal(detect('cv', { trades: tr4, now: NOW }), null);
});
