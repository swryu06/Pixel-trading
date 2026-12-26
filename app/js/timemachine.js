// ⏳ v228.45 타임머신 (코드 · AI 0원): 사기 직전, 그 코인의 최근 봉으로 앞으로 30분(또는 길의 최대 보유)을 1000번 다시 굴려 봄
//  · 봉: 1분봉이 하루치(1440개)↑ 있으면 1분봉 · 아니면 5분봉 (이미 받아 둔 것만 · 새 주소 없음) · 최근 3일
//  · 시간대 블록 부트스트랩: 같은 한국 시각(±1시간) 봉에서 5봉 묶음을 뽑아 이어 붙임 · 지금 ATR ÷ 3일 ATR 로 크기 맞춤 (0.5~2)
//  · 봉 하나가 목표·손절을 둘 다 건드리면 손절로 셈 (보수적)
//  · 같은 신호 번호면 같은 결과 (씨앗 고정 · 시험이 늘 같음)
//  · 결과: pt 목표 먼저 % · ps 손절 먼저 % · pn 둘 다 아님 % · ev 비용 뺀 기대 %
//  · 미리 셈(tmBuild)은 코인마다 한 번 · 굴리기(tmRun)는 Float32Array 만 씀 (폰 15ms 안)
const fin = Number.isFinite;
const r3 = x => Math.round(x * 1e3) / 1e3;
const r1 = x => Math.round(x * 10) / 10;

export const TM = Object.freeze({ days: 3, block: 5, paths: 1000, hMin: 30, min1: 1440, minBars: 100, atrN: 12, scLo: 0.5, scHi: 2, minBk: 10 });

// 문자열 → 32비트 씨앗 (FNV-1a)
export function seedOf(s) { let h = 0x811c9dc5; const x = String(s ?? ''); for (let i = 0; i < x.length; i++) { h ^= x.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h >>> 0; }
// 씨앗 난수 (mulberry32) → 0~1
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// 분(UTC 기준 epoch 분) → 한국 시각 시(0~23)
export const kstHour = min => Math.floor((((min + 540) % 1440) + 1440) % 1440 / 60);

// 열 S { n, t(분), o, h, l, c, u } → 미리 셈 P (최근 days 일) · 모자라면 null
export function tmBuild(S, { days = TM.days } = {}) {
  if (!S?.n || !S.c || !S.t) return null;
  const u = S.u > 0 ? S.u : 5, n0 = S.n, need = Math.ceil(days * 1440 / u) + 1, s0 = Math.max(1, n0 - need), N = n0 - s0;
  if (N < TM.minBars) return null;
  const hr = new Float32Array(N), lr = new Float32Array(N), cr = new Float32Array(N), hod = new Uint8Array(N);
  let rs = 0, rn = 0, cs = 0, cn = 0;
  for (let i = 0; i < N; i++) {
    const k = s0 + i, pc = S.c[k - 1];
    if (!(pc > 0) || !(S.h[k] > 0) || !(S.l[k] > 0) || !(S.c[k] > 0)) { hod[i] = kstHour(S.t[k]); continue; } // 빈 봉: 0 움직임
    hr[i] = S.h[k] / pc - 1; lr[i] = S.l[k] / pc - 1; cr[i] = S.c[k] / pc - 1; hod[i] = kstHour(S.t[k]);
    const rg = (S.h[k] - S.l[k]) / pc; rs += rg; rn++;
    if (i >= N - TM.atrN) { cs += rg; cn++; }
  }
  const hist = rn ? rs / rn : 0, cur = cn ? cs / cn : 0, sc = hist > 0 && cur > 0 ? Math.min(TM.scHi, Math.max(TM.scLo, cur / hist)) : 1;
  // 시간대(한국 시)별 블록 시작 자리: 그 시 ±1시간 · 블록이 끝까지 들어가는 자리만
  const B = TM.block, lastStart = N - B, all = new Int32Array(Math.max(0, lastStart + 1));
  for (let j = 0; j <= lastStart; j++) all[j] = j;
  const bk = new Array(24);
  for (let H = 0; H < 24; H++) {
    let c = 0; for (let j = 0; j <= lastStart; j++) { const d = (hod[j] - H + 24) % 24; if (d <= 1 || d === 23) c++; }
    if (c < TM.minBk) { bk[H] = all; continue; }
    const a = new Int32Array(c); let q = 0;
    for (let j = 0; j <= lastStart; j++) { const d = (hod[j] - H + 24) % 24; if (d <= 1 || d === 23) a[q++] = j; }
    bk[H] = a;
  }
  return { u, n: N, hr, lr, cr, hod, bk, all, sc: r3(sc), atrH: hist, atrC: cur, last: S.t[n0 - 1] };
}

// 굴리기 (순수) → { pt, ps, pn, ev, hb, u, sc, n } | null
//  tp·sp: 목표·손절 % · hMin: 앞으로 몇 분 · seed: 신호 번호 씨앗 · rt: 왕복 비용 % · nowMin: 지금 (epoch 분)
export function tmRun(P, { tp, sp, hMin = TM.hMin, seed = 1, rt = 0.18, nowMin = Math.floor(Date.now() / 60e3), paths = TM.paths } = {}) {
  if (!P?.n || !(tp > 0) || !(sp > 0) || !P.all.length) return null;
  const u = P.u, hb = Math.max(1, Math.round(hMin / u)), up = 1 + tp / 100, dn = 1 - sp / 100, sc = P.sc, B = TM.block;
  const { hr, lr, cr, bk, all } = P, rnd = rng(seed);
  let nt = 0, ns = 0, sumN = 0;
  for (let p = 0; p < paths; p++) {
    let px = 1, j = 0, hit = 0;
    for (let k = 0; k < hb; k++) {
      if (k % B === 0) { const a = bk[kstHour(nowMin + k * u)] || all; j = a[Math.floor(rnd() * a.length)]; }
      const i = j + (k % B), base = px;
      if (base * (1 + lr[i] * sc) <= dn) { hit = -1; break; } // 둘 다 건드려도 손절 먼저
      if (base * (1 + hr[i] * sc) >= up) { hit = 1; break; }
      px = base * (1 + cr[i] * sc);
    }
    if (hit > 0) nt++; else if (hit < 0) ns++; else sumN += px - 1;
  }
  const pt = nt / paths, ps = ns / paths, pn = 1 - pt - ps;
  const ev = pt * tp - ps * sp + (sumN / paths) * 100 - rt;
  return { pt: r1(pt * 100), ps: r1(ps * 100), pn: r1(pn * 100), ev: r3(ev), hb, u, sc, n: paths };
}

// 열 고르기: 1분봉 하루치↑ 이면 1분봉 · 아니면 5분봉 (둘 중 있는 것)
export function pickSeries(S1, S5) {
  if (S1?.n >= TM.min1) return S1;
  if (S5?.n >= TM.minBars) return S5;
  return null;
}
// 카드 한 줄
export const tmLine = tm => (tm && fin(tm.pt) && fin(tm.ps) ? `⏳ 목표 먼저 ${Math.round(tm.pt)}% · 손절 먼저 ${Math.round(tm.ps)}%` : '');
