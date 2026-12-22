// 시험용 가짜 5분봉 (정해진 난수) · plant: 'up' | 'down' | null
export function lcg(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
export function series(seed, n = 2400, plant = null, endMs = Date.parse('2026-12-22T00:00:00+09:00')) {
  const R = lcg(seed), t0 = Math.floor(endMs / 60e3) - n * 5;
  const t = new Float64Array(n), o = new Float64Array(n), h = new Float64Array(n), l = new Float64Array(n), c = new Float64Array(n), v = new Float64Array(n);
  let px = 100, up = 0;
  for (let i = 0; i < n; i++) {
    t[i] = t0 + i * 5;
    const spike = plant && i > 200 && i < n - 20 && up === 0 && R() < 0.02;
    let d = (R() - 0.5) * 0.006;
    if (up > 0) { d = plant === 'up' ? 0.003 : -0.003; up--; }
    const op = px, cl = px * (1 + d);
    o[i] = op; c[i] = cl; h[i] = Math.max(op, cl) * (1 + (up > 0 && plant === 'up' ? 0.0003 : R() * 0.002)); l[i] = Math.min(op, cl) * (1 - (up > 0 && plant === 'down' ? 0.0003 : R() * 0.002));
    v[i] = (100 + R() * 40) * (spike ? 8 : 1);
    if (spike) up = 12;
    px = cl;
  }
  return { n, t, o, h, l, c, v, u: 5 };
}
// 열 → 봉 객체 (KST 글자 시각)
export const barsOf = S => Array.from({ length: S.n }, (_, i) => ({ t: new Date((S.t[i] + 540) * 60e3).toISOString().slice(0, 19), open: S.o[i], high: S.h[i], low: S.l[i], close: S.c[i], value: S.v[i] }));
