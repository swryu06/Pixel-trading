// 🏃 v162 수익 끝까지 끌고 가기 + 📐 매도 방식 자동 선택 (모든 매수)
//  exitWhy ride = 엔진 '더 들고 가기'(scalpExit + normalize + keepPlan) · 빈 칸 처리 · 회의 묶음 짝 시험(앞뒤 절반·유지·무작위 세계 오선택 ≤ 5%)
//  · 실제 거래 나쁘면 3일 쉼 · ⭐ strongExit 예전 줄 그대로 · ⚙ 끄면 예전 그대로
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { exitWhy, exitWalk, exitStyles, EXIT_STYLES, STYLE_KO } from '../../app/js/analog.js';
import { checkExit } from '../../app/js/risk.js';
import { normalize, holdAlt, SELL } from '../../app/js/sellmeet.js';
import { methods } from '../../app/js/engine-sell.js';
import { simTrade } from '../../app/js/backtest.js';
import { styleFields } from '../../app/js/engine-rules.js';
import { SCALP } from '../../app/js/sim.js';
import * as XB from '../../app/js/scorelearn.js';
import * as J from '../../app/js/journal.js';
import * as S from '../../app/js/store.js';

const CFG = { feePct: 0.04, slippagePct: 0.05 }; // 왕복 0.18%
const RT = 0.18, T0 = Date.parse('2026-12-01T00:00:00Z');
const B = (o, l, h, c) => ({ open: o, low: l, high: h, close: c });
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);

// 엔진 그대로 따라가기: 봉마다 시가 → 저가 → 고가 → 종가를 잘게 나눈 시세로 checkExit(손절·점검·추적·60분) · 목표가면 normalize(LET_RUN) + keepPlan
//  (analog.exitWhy 와 같은 봉 안 순서 가정: 저가 먼저). 시각은 봉 끝 = 봉 번호 × barMin 분 → 20분 점검 · 60분 정리도 같은 봉
function engineWalk(entry, bars, stopPct, targetPct, { barMin = SCALP.barMin, style = 'ride' } = {}) {
  const stop = entry * (1 - stopPct / 100);
  const pos = { entry, stop, initStop: stop, target: entry * (1 + targetPct / 100), openedAt: T0, scalp: true, ...styleFields(style) };
  const ph = { phase: 'trade' };
  for (let j = 0; j < bars.length; j++) {
    const b = bars[j], pts = [b.open, b.low, b.high, b.close], ticks = [b.open];
    for (let s = 1; s < pts.length; s++) for (let i = 1; i <= 400; i++) ticks.push(pts[s - 1] + (pts[s] - pts[s - 1]) * i / 400);
    for (let i = 0; i < ticks.length; i++) {
      const px = ticks[i], now = T0 + (j * barMin + barMin * (i + 1) / ticks.length) * 60e3;
      const w = checkExit(pos, px, ph, CFG, now);
      if (w === 'stop' || w === 'scalptime' || w === 'scalpmax') return { r: (px / entry - 1) * 100, why: w, pos };
      if (w === 'target') {
        if (pos.exitStyle !== 'ride') return { r: (px / entry - 1) * 100, why: 'target', pos };
        const a = normalize({ decision: 'LET_RUN' }, 'target', pos, px);
        if (a.act !== 'run') return { r: (px / entry - 1) * 100, why: 'target', pos };
        methods.keepPlan.call(null, pos, a, px); pos.ride = 1;
      }
    }
  }
  return { r: null, why: 'open', pos };
}

// 진입 1000 · 손절 0.6% · 목표 1.2% (1012) · 잠근 선 1012 × 0.997 = 1008.964
const E = 1000, SP = 0.6, TP = 1.2, LOCK = 1012 * (1 - SELL.runLockPct / 100);
const PATHS = {
  trail: [B(1000, 999, 1004, 1003), B(1003, 1002, 1012, 1010), B(1010, 1009.5, 1020, 1019), B(1019, 1018, 1025, 1024), B(1024, 1015, 1024.5, 1016), B(1016, 1015, 1017, 1016)],
  sameBar: [B(1000, 999, 1004, 1003), B(1003, 1002, 1012, 1005), B(1005, 1004, 1006, 1005)],
  gap: [B(1000, 999, 1004, 1003), B(1003, 1002, 1012, 1010), B(1006, 1005, 1007, 1006), B(1006, 1005, 1007, 1006)],
  // 20분 점검(종가 +0.4%) 통과 뒤 목표가 → 더 들고 가기로 바뀜 (추적 0.3%)
  afterCheck: [B(1000, 999, 1002, 1001), B(1001, 1000.5, 1003, 1002), B(1002, 1001.5, 1004, 1003), B(1003, 1002.5, 1005, 1004), B(1004, 1003, 1012, 1011), B(1011, 1010, 1016, 1015), B(1015, 1010, 1015.5, 1011)],
  // 목표가 뒤 계속 올라 60분 끝 (마지막 종가)
  time: [B(1000, 999, 1004, 1003), B(1003, 1002, 1012, 1011), ...Array.from({ length: 10 }, (_, i) => B(1011 + i, 1010.5 + i, 1012 + i, 1012 + i))],
};

(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('🏃 exitWhy ride = 엔진 더 들고 가기 (scalpExit + normalize + keepPlan): 추적 · 같은 봉 목표가+하락 · 잠근 선 아래 갭 · 점검 뒤 · 60분 끝', () => {
  for (const [k, bars] of Object.entries(PATHS)) {
    const sim = exitWhy(E, bars, SP, TP, { rt: RT, ride: true }), eng = engineWalk(E, bars, SP, TP);
    assert.ok(eng.r != null, `${k}: 엔진도 끝남`);
    assert.ok(Math.abs(sim.r - eng.r) < 0.02, `${k}: 계산 ${sim.r.toFixed(4)}% vs 엔진 ${eng.r.toFixed(4)}%`);
    assert.equal(sim.why, 'ride', k);
    assert.equal(exitWhy(E, bars, SP, TP, { rt: RT }).why, 'target', `${k}: 기본은 목표가에서 그대로 팖`);
    assert.equal(engineWalk(E, bars, SP, TP, { style: null }).why, 'target', `${k}: 방식 없는 엔진도 목표가`);
  }
  assert.ok(Math.abs(exitWhy(E, PATHS.trail, SP, TP, { rt: RT, ride: true }).r - (1025 * 0.997 / E - 1) * 100) < 1e-9, '추적: 최고 1025 − 0.3%');
  assert.ok(Math.abs(exitWhy(E, PATHS.sameBar, SP, TP, { rt: RT, ride: true }).r - (LOCK / E - 1) * 100) < 1e-9, '같은 봉 종가가 잠근 선 아래 → 잠근 값');
  assert.ok(Math.abs(exitWhy(E, PATHS.gap, SP, TP, { rt: RT, ride: true }).r - 0.6) < 1e-9, '다음 봉이 잠근 선 아래에서 열림 → 시가');
  assert.ok(Math.abs(exitWhy(E, PATHS.afterCheck, SP, TP, { rt: RT, ride: true }).r - (1016 * 0.997 / E - 1) * 100) < 1e-9, '점검 뒤 추적(0.3%)으로 바뀜');
  assert.ok(Math.abs(exitWhy(E, PATHS.time, SP, TP, { rt: RT, ride: true }).r - 2.1) < 1e-9, '60분이면 마지막 종가');
  // 목표가 봉 최고가가 목표가보다 높으면: 계산은 최고가를 목표가로 봄 → 엔진보다 같거나 낮게 (보수적)
  const hiBar = [B(1000, 999, 1004, 1003), B(1003, 1002, 1018, 1013), B(1013, 1008, 1013.5, 1009), B(1009, 1008.5, 1010, 1009)];
  const s2 = exitWhy(E, hiBar, SP, TP, { rt: RT, ride: true }), e2 = engineWalk(E, hiBar, SP, TP);
  assert.ok(s2.r <= e2.r + 1e-9, `${s2.r} ≤ ${e2.r}`);
  // 엔진 포지션 값: LET_RUN 과 똑같이 (ran · checked · 추적 % · 잠근 선)
  const { pos } = engineWalk(E, PATHS.time.slice(0, 2), SP, TP);
  assert.equal(pos.ran, true); assert.equal(pos.checked, true); assert.equal(pos.trailPct, SELL.runTrailPct); assert.equal(pos.ride, 1);
  assert.ok(Math.abs(pos.stop - Math.max(LOCK, pos.peak * (1 - SELL.runTrailPct / 100))) < 1e-6);
});

test('🏃 목표가에 안 닿은 길은 ride 와 기본이 똑같음 (무작위 길 400개) · 닿은 길만 다름', () => {
  let s = 9, diff = 0, same = 0;
  const r = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648 - 0.5; };
  for (let n = 0; n < 400; n++) {
    let p = 1000; const bars = [];
    for (let i = 0; i < 14; i++) { const o = p; p *= 1 + r() * 0.012; bars.push(B(o, Math.min(o, p) * (1 - Math.abs(r()) * 0.003), Math.max(o, p) * (1 + Math.abs(r()) * 0.003), p)); }
    const a = exitWhy(E, bars, SP, TP, { rt: RT }), b = exitWhy(E, bars, SP, TP, { rt: RT, ride: true });
    if (a.why !== 'target') { assert.deepEqual(b, a); same++; } else { assert.equal(b.why, 'ride'); assert.ok(b.r >= (LOCK / E - 1) * 100 - 0.6 - 1e-9); diff++; }
  }
  assert.ok(diff > 20 && same > 100, `${diff} / ${same}`);
});

test('🏃 방식 목록·이름 · exitStyles 에 ride (비용 뺌) · 잠금·추적 %는 sellmeet SELL 하나만 씀 · 기본 4방식 숫자는 그대로', () => {
  assert.deepEqual(EXIT_STYLES.ride, { ride: true, lo: true }, '고르기용 ride 는 아래쪽 한계 (v162 고침)');
  assert.equal(STYLE_KO.ride, '목표가에서 더 들고 가기');
  const bars = [...PATHS.time, ...Array.from({ length: 6 }, () => B(1021, 1020.5, 1021.5, 1021))];
  const xv = exitStyles(E, bars, SP, TP, RT);
  assert.deepEqual(Object.keys(xv), ['base', 'long', 'trail', 'loose', 'ride', 'tl']);
  assert.equal(xv.ride, +(exitWalk(E, bars, SP, TP, { ride: true, lo: true, rt: RT }) - RT).toFixed(3));
  assert.equal(xv.tl, +(exitWalk(E, bars, SP, TP, { noTarget: true, lo: true, rt: RT }) - RT).toFixed(3));
  assert.equal(xv.base, +(TP - RT).toFixed(3), '기본은 목표가');
  assert.equal(xv.long, +(exitWalk(E, bars, SP, TP, { maxBars: 18, rt: RT }) - RT).toFixed(3));
  assert.ok(xv.ride < xv.base, '아래쪽 한계: 목표가 봉 저가(1002)가 잠근 선 아래 → 잠근 값');
  assert.ok(exitWalk(E, bars, SP, TP, { ride: true, rt: RT }) - RT > xv.base, '저가 먼저(유리한 순서)로는 더 들고 간 쪽이 큼');
  // SELL 값을 바꾸면 계산도 바로 따라감 (복사본 없음)
  const old = SELL.runLockPct;
  try { SELL.runLockPct = 0.5; assert.ok(Math.abs(exitWhy(E, PATHS.sameBar, SP, TP, { ride: true }).r - (1012 * 0.995 / E - 1) * 100) < 1e-9); }
  finally { SELL.runLockPct = old; }
  const src = readFileSync(new URL('../../app/js/analog.js', import.meta.url), 'utf8');
  assert.match(src, /import \{ SELL \} from '\.\/sellmeet\.js'/);
  assert.equal(styleFields('ride').exitStyle, 'ride');
  assert.equal(styleFields('ride').ran, undefined, '목표가는 계속 봄 (닿으면 더 들고 가기)');
});

test('🏃 backtest.simTrade ride (1분봉) = 엔진 · 예전 그대로(ride 없음) · 📏 매도 회의 채점 holdAlt 도 ride 포지션이면 from.ride', () => {
  const t = i => kst(T0 + i * 60e3);
  const path = [...Array.from({ length: 8 }, () => B(1000, 999.5, 1001, 1000.5)), B(1000.5, 1000, 1012, 1011), B(1011, 1010.5, 1018, 1017), B(1017, 1016, 1022, 1021), B(1021, 1015, 1021.5, 1016), ...Array.from({ length: 40 }, () => B(1016, 1015.5, 1016.5, 1016))];
  const bars1 = path.map((b, i) => ({ t: t(i), ...b }));
  const r = simTrade(bars1, E, T0, { stopPct: SP, targetPct: TP, rtPct: RT, ride: true });
  const eng = engineWalk(E, path, SP, TP, { barMin: 1 });
  assert.ok(Math.abs(r.pct - (eng.r - RT)) < 0.02, `${r.pct} vs ${eng.r - RT}`);
  assert.equal(r.why, 'trailstop');
  assert.equal(simTrade(bars1, E, T0, { stopPct: SP, targetPct: TP, rtPct: RT }).why, 'target', '예전 그대로');
  // 같은 봉에 잠근 선 아래 마감 → 잠근 값
  const p2 = [...path.slice(0, 8), B(1000.5, 1000, 1012, 1004), ...Array.from({ length: 40 }, () => B(1004, 1003.5, 1004.5, 1004))].map((b, i) => ({ t: t(i), ...b }));
  assert.ok(Math.abs(simTrade(p2, E, T0, { stopPct: SP, targetPct: TP, rtPct: RT, ride: true }).pct - ((LOCK / E - 1) * 100 - RT)) < 1e-3);
  // 매도 회의 '판 결정' 채점: 안 팔았다면 → ride 방식이면 목표가에서도 더 들고 감
  const pos = { scalp: true, entry: 1000, initStop: 994, stop: 994, target: 1012, openedAt: Date.now() - 10 * 60e3, exitStyle: 'ride' };
  const alt = holdAlt('호가가 매도 쪽으로 크게 쏠림', pos, 1005, RT, Date.now(), { ride: true });
  assert.equal(alt.from.ride, 1);
  assert.equal(holdAlt('호가가 매도 쪽으로 크게 쏠림', pos, 1005, RT).from.ride, undefined, '방식이 꺼졌으면 예전 그대로');
  assert.equal(holdAlt('target', pos, 1013, RT, Date.now(), { ride: true }).from.ride, undefined, '목표가 회의 = 이미 더 들고 가는 모양 (noTarget)');
  const after = path.slice(10).map((b, i) => ({ t: t(10 + i), ...b }));
  const j = J.soldAlt(after, alt, T0 + 10 * 60e3), k = J.soldAlt(after, { ...alt, from: { ...alt.from, ride: undefined } }, T0 + 10 * 60e3);
  assert.equal(k.why, 'target'); assert.equal(j.why, 'trailstop'); assert.ok(j.px > k.px);
});

// ── 📐 고르기 ──
let seed = 1;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; // mulberry32
const gauss = () => { let u = 0; while (!u) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rnd()); };
const atOf = i => new Date(T0 + i * 2 * 3600e3).toISOString(); // 회의 하나 = 2시간 묶음 하나 (v162 고침: 묶음 단위)
const tlOf = xv => ({ ...xv, tl: xv.trail }); // 목표 없이 추적은 아래쪽 한계 칸(tl)으로 고름 (여기선 같은 값)
// 회의 m개 × 후보 rows개 (기준 넘은 BUY): d[k](회의) = 회의 공통 잡음 + 후보 잡음 → xv[k] = base + d
function world(m, { rows = () => 1 + Math.floor(rnd() * 3), mu = {}, sdM = 0.5, sdR = 0.3, ride = true } = {}) {
  const out = [];
  for (let i = 0; i < m; i++) {
    const g = Object.fromEntries(['long', 'trail', 'loose', 'ride'].map(k => [k, (typeof mu[k] === 'function' ? mu[k](i, m) : mu[k] || 0) + gauss() * sdM]));
    for (let r = 0, n = rows(i); r < n; r++) {
      const base = gauss() * 0.8, xr = 1 + gauss() * 0.3;
      out.push({ src: 'TEAM', at: atOf(i), market: 'KRW-' + r, total: 3, need: 2, xr: ride ? xr : base, xw: ride ? 'target' : 'check',
        xv: tlOf({ base, long: base + g.long + gauss() * sdR, trail: base + g.trail + gauss() * sdR, loose: base + g.loose + gauss() * sdR }), ...(ride ? { xrd: xr + g.ride + gauss() * sdR } : {}) });
    }
  }
  return out;
}
// 정해진 세계: 회의 m개 × 후보 2개, d[k](i) 그대로 (후보끼리 ±0.05)
const ALT = (mu, amp) => i => mu + (i % 2 ? amp : -amp);
function det(m, d = {}, o = {}) {
  const f = k => d[k] || (() => 0), out = [];
  for (let i = 0; i < m; i++) for (let r = 0; r < 2; r++) {
    const base = 0.1 * r - 0.2, e = r ? 0.05 : -0.05;
    out.push({ src: 'TEAM', at: atOf(i), market: 'KRW-' + r, total: 3, need: 2, xr: 1, xw: 'target', xrd: 1 + f('ride')(i) + e,
      xv: tlOf({ base, long: base + f('long')(i) + e, trail: base + f('trail')(i) + e, loose: base + f('loose')(i) + e }), ...o });
  }
  return out;
}

test('📐 고르기: 회의 30번 전엔 기본 · 확실히 나으면 그 방식 · 앞·뒤 절반 중 하나가 −면 안 고름', () => {
  seed = 3;
  assert.equal(XB.exitPick(world(25, { mu: { long: 0.6 }, ride: false })).pick, 'base', '회의 25번: 기록이 얇으면 오늘 그대로');
  seed = 3;
  const w = XB.exitPick(world(60, { mu: { long: 0.6 }, ride: false }));
  assert.equal(w.pick, 'long', JSON.stringify(w.st.long));
  assert.ok(w.st.long.m === 60 && w.st.long.t >= XB.PICK.t && w.st.long.h1 > 0 && w.st.long.h2 > 0);
  // 앞 절반은 −, 뒤 절반만 크게 + → 전체 t 는 넘어도 안 고름
  seed = 5;
  const h = XB.exitPick(world(60, { mu: { long: (i, m) => i < m / 2 ? -0.2 : 1.6 }, sdM: 0.3, ride: false }));
  assert.ok(h.st.long.t >= XB.PICK.t && h.st.long.h1 < 0, JSON.stringify(h.st.long));
  assert.equal(h.pick, 'base');
  // 평균 이득이 0.05%p 미만이면 t 가 커도 안 고름
  const tiny = det(60, { loose: ALT(0.03, 0.01) });
  assert.ok(XB.exitPick(tiny).st.loose.t > 10); assert.equal(XB.exitPick(tiny).pick, 'base');
});

test('📐 고르기: 같은 회의 후보는 한 묶음 (후보 수로 t 를 부풀리지 않음)', () => {
  // 회의 12번 × 후보 6개 = 72줄. 줄로 세면 30 넘지만 회의는 12번 → 기본
  seed = 11;
  const list = world(12, { rows: () => 6, mu: { loose: 0.5 }, sdM: 0.2, ride: false });
  assert.equal(XB.exitPick(list).st.loose.m, 12); assert.equal(XB.exitPick(list).pick, 'base');
  // 묶음 통계 직접: 같은 at 의 d 는 평균 먼저 · 시간 순 앞·뒤 절반
  const ms = XB.meetStat([{ at: atOf(0), d: 1 }, { at: atOf(0), d: 3 }, { at: atOf(2), d: 2 }, { at: atOf(1), d: 0 }]);
  assert.equal(ms.m, 3); assert.equal(ms.mean, +((2 + 0 + 2) / 3).toFixed(3)); assert.equal(ms.h1, 2); assert.equal(ms.h2, 1);
  // 차이가 모두 같으면 (소수 오차로 sd ≈ 1e-17) t 가 터지지 않게 ±99
  assert.equal(XB.meetStat(Array.from({ length: 40 }, (_, i) => ({ at: atOf(i), d: 0.1 * 3 - 0.3 - 0.1 }))).t, -99);
  assert.equal(XB.meetStat(Array.from({ length: 40 }, (_, i) => ({ at: atOf(i), d: 0 }))).t, 0);
});

test('📐 고르기: 무작위 세계(다 0, 회의끼리 잡음 공유)에서 잘못 고르는 비율 ≤ 5% · 묶음 없이 줄로 세면 훨씬 자주 틀림', () => {
  seed = 42;
  let bad = 0; const N = 1500;
  for (const m of [30, 60]) for (let i = 0; i < N; i++) if (XB.exitPick(world(m)).pick !== 'base') bad++;
  assert.ok(bad / (2 * N) <= 0.05, `${bad}/${2 * N}`);
  seed = 42;
  let naive = 0;
  for (let i = 0; i < 300; i++) {
    const L = world(60, { rows: () => 4 });
    if (XB.exitPick(L.map((p, j) => ({ ...p, at: atOf(10000 + j) }))).pick !== 'base') naive++; // 줄마다 다른 회의인 척
  }
  assert.ok(naive / 300 > 0.1, `묶음 없으면 ${naive}/300`);
});

test('📐 고르기: 유지(평균 > 0 · t ≥ 1) · 🏃 추적 채점 나쁨이면 추적·더 들고 가기 안 고름 · 쉼이면 더 들고 가기 안 고름 · 상태는 작은 ASCII', () => {
  // 회의 60번: trail − 기본 = 0.15 ± 0.7 (번갈아) → 평균 +0.15 · t ≈ 1.6 · 앞뒤 절반 모두 +
  const weak = Array.from({ length: 60 }, (_, i) => ({ src: 'TEAM', at: atOf(i), total: 3, need: 2, xv: tlOf({ base: 0, long: -0.1, trail: 0.15 + (i % 2 ? 0.7 : -0.7), loose: -0.1 }) }));
  const s = XB.exitPick(weak).st.trail;
  assert.ok(s.t >= 1 && s.t < XB.PICK.t && s.mean > 0, JSON.stringify(s));
  assert.equal(XB.exitPick(weak).pick, 'base', '새로 고르기엔 부족');
  assert.equal(XB.exitPick(weak, { was: 'trail' }).pick, 'trail', '이미 고른 방식은 평균 > 0 · t ≥ 1 이면 유지');
  assert.equal(XB.exitPick(weak, { was: 'trail' }).held, true);
  assert.equal(XB.exitPick(weak, { was: 'trail', noTrail: true }).pick, 'base');
  assert.equal(XB.exitPick(det(60, { trail: ALT(-0.3, 0.3) }), { was: 'trail' }).pick, 'base', '평균 −면 내림');
  assert.equal(XB.exitPick(det(60, { trail: ALT(0.1, 2) }), { was: 'trail' }).pick, 'base', 't < 1 이면 내림');
  const r = det(60, { ride: ALT(0.6, 0.3) });
  assert.equal(XB.exitPick(r).pick, 'ride');
  assert.equal(XB.exitPick(r, { noTrail: true }).pick, 'base', "'더 들고 가기' 채점 나쁨 → 안 고름");
  assert.equal(XB.exitPick(r, { noTrail: true }).st.ride.block, 'kept');
  assert.equal(XB.exitPick(r, { off: { ride: true } }).pick, 'base', '실제 거래 나빠 쉼 → 안 고름');
  assert.equal(XB.exitPick(r, { off: { ride: true }, was: 'ride' }).pick, 'base', '쉬는 중엔 유지도 안 함');
  S.save('exitPick', null);
  assert.equal(XB.exitPickNow({}, r).pick, 'ride');
  const st = S.load('exitPick', null);
  assert.equal(st.pick, 'ride'); assert.ok(JSON.stringify(st).length < 40 && /^[\x20-\x7e]*$/.test(JSON.stringify(st)));
  assert.equal(XB.exitPickNow({}, weak).pick, 'base', '저장된 ride 가 이 기록에선 근거 없음 → 기본으로');
  assert.equal(S.load('exitPick', null).pick, 'base');
  S.save('exitPick', null);
});

test('📐 🏃 더 들고 가기는 점수와 상관없이 목표가 닿은 후보 전부(xrd − xr) · 매수당 이득으로 비교 (목표가 닿는 비율 곱함)', () => {
  const low = det(60, { ride: ALT(0.6, 0.3) }).map(p => ({ ...p, total: 1, xv: undefined }));
  assert.equal(XB.exitPick(low).st.ride.m, 60); assert.equal(XB.exitPick(low).pick, 'ride');
  // 90분이 매수당 +0.3, 더 들고 가기는 닿은 것 +0.6 이지만 기준 넘은 후보 중 10%만 닿음 → 매수당 0.06 → 90분
  const both = det(60, { long: ALT(0.3, 0.3) }).map((p, i) => ({ ...p, xw: i % 10 === 0 ? 'target' : 'check', xrd: undefined }));
  const rides = det(60, { ride: ALT(0.6, 0.3) }).map((p, j) => ({ ...p, at: atOf(1000 + Math.floor(j / 2)), total: 1, xv: undefined })); // 다른 회의들
  const a = XB.exitPick([...both, ...rides]);
  assert.ok(a.st.ride.pass && a.st.long.pass, JSON.stringify(a.st));
  assert.ok(Math.abs(a.share - 0.1) < 0.02, String(a.share));
  assert.equal(a.pick, 'long');
});

test('📐 빈 칸(키 없음)은 0 으로 안 셈 · ⭐ strongExit 는 ⭐ 줄만 (새 BUY 줄 xv 로 안 바뀜) · 예전 줄은 예전 결과 그대로', () => {
  // long 이 절반 줄에만 있음: 예전엔 빈 칸을 0 으로 세서 평균이 −0.15 → 기본(−0.3)보다 0.05 넘게 낫다고 '90분' 고름
  const old = [...Array.from({ length: 20 }, () => ({ src: 'TEAM', xv: { base: -0.3, long: -0.3, trail: -0.3, loose: -0.3 } })), ...Array.from({ length: 20 }, () => ({ src: 'TEAM', xv: { base: -0.3, trail: -0.3, loose: -0.3 } }))];
  const se = XB.strongExit(old);
  assert.equal(se.avg.long, -0.3); assert.equal(se.pick, 'base');
  // 새 BUY 줄(⭐ 미만)의 xv 가 '목표 없이 추적'을 좋게 말해도 ⭐ 선택은 그대로 (⭐ 줄만)
  const mixed = [...Array.from({ length: 30 }, () => ({ src: 'TEAM', total: 2.5, need: 2, xv: { base: 0.1, long: 0.1, trail: 0.9, loose: 0.1, ride: 0.5 } })),
    ...Array.from({ length: 30 }, () => ({ src: 'TEAM', total: 4, need: 2, xv: { base: 0.1, long: 0.3, trail: 0.12, loose: 0.05, ride: 0.9 } }))];
  const s2 = XB.strongExit(mixed);
  assert.equal(s2.n, 30); assert.equal(s2.pick, 'long', '⭐ 줄만 · ride 는 ⭐ 후보가 아님');
  assert.deepEqual(Object.keys(s2.avg), ['base', 'long', 'trail', 'loose']);
  // 예전 줄(점수 없음, 4방식 다 있음)은 예전과 같은 결과
  const legacy = Array.from({ length: 40 }, () => ({ src: 'TEAM', xv: { base: 0.1, long: 0.12, trail: 0.4, loose: 0.05 } }));
  assert.deepEqual(XB.strongExit(legacy), { n: 40, avg: { base: 0.1, long: 0.12, trail: 0.4, loose: 0.05 }, win: { base: 100, long: 100, trail: 100, loose: 100 }, pick: 'trail', ready: true });
  // exitPick 도 두 칸이 다 있는 줄만 짝으로
  const ep = XB.exitPick([{ src: 'TEAM', at: atOf(0), total: 3, need: 2, xv: { base: 0, long: 1 } }, { src: 'TEAM', at: atOf(1), total: 3, need: 2, xv: { base: 0 } }, { src: 'TEAM', at: atOf(2), total: 3, need: 2, xv: { long: 1 } }]);
  assert.equal(ep.st.long.m, 1); assert.equal(ep.st.trail.m, 0);
});

test('🏃 실제 거래 확인: 더 들고 간 거래 10건↑ 평균(판 값 − 목표가) < 0 이면 3일 쉼 → 끝나면 그 뒤 거래로만', () => {
  S.save('rideOff', {});
  const now = Date.parse('2026-12-10T00:00:00Z');
  const tr = (i, ex, o = {}) => ({ at: new Date(now - (40 - i) * 3600e3).toISOString(), market: 'KRW-A', entry: 1000, exit: ex, pct: 0, ride: 1, tgtPct: 1.2, ...o });
  assert.equal(XB.rideOff(now, Array.from({ length: 9 }, (_, i) => tr(i, 1005))), null, '9건이면 판단 안 함');
  assert.equal(XB.rideOff(now, Array.from({ length: 12 }, (_, i) => tr(i, 1015))), null, '목표가보다 더 받음');
  assert.equal(XB.rideOff(now, [...Array.from({ length: 12 }, (_, i) => tr(i, 1008, { ride: undefined })), ...Array.from({ length: 5 }, (_, i) => tr(i, 1008))]), null, 'ride 아닌 거래는 안 셈');
  const badL = Array.from({ length: 12 }, (_, i) => tr(i, 1008));
  const off = XB.rideOff(now, badL);
  assert.ok(off && off.until === now + 3 * 86400e3, JSON.stringify(off));
  assert.match(off.why, /12번.*-0\.40%p/);
  assert.ok(XB.rideOff(now + 86400e3, badL).until, '쉬는 중');
  assert.equal(XB.rideOff(now + 4 * 86400e3, badL), null, '3일 뒤 다시 켬');
  assert.equal(XB.rideOff(now + 4 * 86400e3 + 1, badL), null, '그 전 거래는 다시 안 셈');
  // 최근 30건만: 예전 나쁜 20건 + 최근 좋은 30건 → 쉬지 않음
  S.save('rideOff', {});
  assert.equal(XB.rideOff(now, [...Array.from({ length: 20 }, (_, i) => tr(i, 1000)), ...Array.from({ length: 30 }, (_, i) => tr(i + 5, 1013))]), null);
  assert.equal(+XB.rideGain(tr(0, 1020, { outs: [[1, 1010, 1], [2, 1030, 1]] })).toFixed(6), 0.8, '나눠 판 거래: 판 값 평균');
  assert.equal(XB.rideGain({ entry: 1000, exit: 1010 }), null, '목표가 % 없는 예전 거래는 안 셈');
  S.save('rideOff', {});
});

test('📐 채점: 목표가 후보는 xrd(더 들고 갔으면) · 기준 넘은 후보는 xv(5방식) · v162 전 기록은 16시간 안이면 한 번 채움', async () => {
  const at = new Date(Date.now() - 2 * 3600e3).toISOString(), t0 = Date.parse(at);
  const old = new Date(Date.now() - 20 * 3600e3).toISOString();
  // 5분봉: 2번째 봉에서 목표가(102, 종가는 잠근 선 위) → 104.6까지 오른 뒤 내려옴
  const cl = [100.3, 101.9, 102.4, 102.9, 103.4, 103.9, 104.3, 104.5, 104.4, 104.2, 104.0, 103.8, ...Array(10).fill(103.8)];
  let calls = 0; const seen = [];
  const api = { candles: async m => { calls++; seen.push(m); return cl.map((c, i) => { const o = i ? cl[i - 1] : 100; return { candle_date_time_kst: kst(t0 + i * 300e3), opening_price: o, high_price: i === 1 ? 102.05 : Math.min(104.6, Math.max(o, c) + 0.1), low_price: Math.min(o, c) - 0.05, trade_price: c }; }); } };
  const row = (m, o) => ({ src: 'TEAM', at, market: m, price: 100, horizonH: 1, total: 3, need: 2, sp: 1, tp: 2, rt: 0.2, ret: 1, hit: true, ...o });
  S.save('preds', [
    row('KRW-A', { xr: null, xv: null }),
    row('KRW-B', { xr: 1.8, xw: 'target', xm: 10, xv: { base: 1.8, long: 1.8, trail: 1, loose: 1.8 } }), // v162 전 ⭐ 줄
    row('KRW-C', { at: old, xr: 1.8, xw: 'target', xv: { base: 1.8, long: 1.8, trail: 1, loose: 1.8 } }), // 16시간 넘음
    row('KRW-E', { total: 2.5, xr: 1.8, xw: 'target' }), // v162 전 기준 넘은 줄 (⭐ 아님, xv 없음)
    row('KRW-F', { total: 1, xr: 1.8, xw: 'target' }), // 기준 미달 줄: xrd 만
  ]);
  await J.scorePredictions(api, CFG, Date.now());
  const [a, b, c, e, f] = S.load('preds');
  assert.equal(a.xw, 'target'); assert.equal(a.xr, 1.8);
  assert.ok(a.xru > a.xr, `더 들고 갔으면(유리한 순서) ${a.xru} > 목표가 ${a.xr}`);
  assert.ok(a.xrd < a.xr, `아래쪽 한계: 목표가 봉 저가가 잠근 선 아래 → 잠근 값 ${a.xrd}`);
  assert.deepEqual(seen.sort(), ['KRW-A', 'KRW-B', 'KRW-E', 'KRW-F'], 'C 코인(16시간 넘음) 봉은 안 받음');
  assert.equal(a.xrd, +(exitWhy(100, (await api.candles('x')).slice(0, 12).map(k => ({ open: k.opening_price, high: k.high_price, low: k.low_price, close: k.trade_price })), 1, 2, { rt: 0.2, ride: true, lo: true }).r - 0.2).toFixed(3));
  assert.deepEqual(Object.keys(a.xv), ['base', 'long', 'trail', 'loose', 'ride', 'tl']);
  assert.equal(a.xv.ride, a.xrd, '같은 봉 · 90분이지만 60분 끝 전에 판 경우 같은 값');
  assert.equal(b.xrd, a.xrd, '예전 목표가 줄도 한 번 채움'); assert.equal(b.xv.ride, a.xv.ride);
  assert.equal(c.xrd, undefined, '16시간 넘은 줄은 봉이 없어 안 채움'); assert.equal('ride' in c.xv, false);
  assert.deepEqual(Object.keys(e.xv), ['base', 'long', 'trail', 'loose', 'ride', 'tl'], '기준 넘은 예전 줄도 xv');
  assert.equal(f.xrd, a.xrd); assert.equal(f.xv, undefined, '기준 미달 줄은 xv 안 만듦');
  calls = 0; await J.scorePredictions(api, CFG, Date.now());
  assert.equal(calls, 0, '다시 돌려도 더 안 받음 (한 번만)');
  // 봉이 모자라면 null 로 표시하고 다시 안 받음
  S.save('preds', [row('KRW-D', { xr: 1.8, xw: 'target', xv: { base: 1 } })]);
  await J.scorePredictions({ candles: async () => [] }, CFG, Date.now());
  const [d] = S.load('preds');
  assert.equal(d.xrd, null); assert.equal(d.xv.ride, null);
  S.save('preds', []);
});

test('💾 예측 기록 크기: 점수판 BUY 줄에 xv(5칸)·xrd 를 더해도 한 줄이 조금만 커짐 · ASCII · 출처별 몫(건수)은 그대로', () => {
  const row = { at: '2026-12-19T03:00:00.000Z', market: 'KRW-ABCD', price: 1234.5, verdict: 'BUY', conf: null, total: 2.35, need: 2, src: 'TEAM', horizonH: 1,
    parts: { TARO: 1, DIANA: 1.5, NOVA: 0, LEVI: 0.5, VIBE: 1, TAPE: 2, Q: 0.8, KNN: 0.12 }, knn: 0.12, rk: { r15: 0.85, pos: 72, valX: 1.8 }, sp: 0.62, tp: 1.21, rt: 0.18, xr: 1.03, xw: 'target', xm: 25, xh: 1.42, x0: 0.05, ret: 0.4, hit: true };
  const plus = { ...row, xv: { base: 1.03, long: 1.03, trail: 1.551, loose: 1.03, ride: 1.551, tl: 1.551 }, xrd: 1.551, xru: 1.551 };
  const a = JSON.stringify(row).length, b = JSON.stringify(plus).length;
  assert.ok(b - a <= 115 && (b - a) / a < 0.3, `${a} → ${b}`);
  assert.ok(/^[\x20-\x7e]*$/.test(JSON.stringify(plus)), 'ASCII 만 (한 글자 2바이트 안 됨)');
  const q = S.RETENTION.preds.bySrc, quota = Object.values(q).reduce((s, x) => s + x, 0);
  // 🔟 v175: 회의 후보 10개라 점수판 자리를 늘림 (AI 본 줄 약 9일) → 약 1.7MB (폰 약 5MB · 꽉 차면 화면용 기록부터 줄임)
  assert.ok((S.RETENTION.preds.max - quota) * b + S.RETENTION.preds.bySrc.TEAM0 * b + (quota - S.RETENTION.preds.bySrc.TEAM0) * 200 < 1.8e6, '점수판 줄이 전부 xv·xrd 여도 1.8MB 아래');
  const arr = [...Array.from({ length: 300 }, () => ({ src: 'TARO' })), ...Array.from({ length: S.RETENTION.preds.max }, () => ({ ...plus }))];
  assert.equal(S.capBySource(arr, q, S.RETENTION.preds.max).length, S.RETENTION.preds.max);
  // 엔진 기록: 기준 넘은 후보 전부 xv: null (⭐만이 아님)
  const src = readFileSync(new URL('../../app/js/engine.js', import.meta.url), 'utf8');
  assert.match(src, /xr: null, \.\.\.\(!b\.ai0 && \(b\.total >= need \|\| \(gzOpen && SB\.inGray\(b\.total, need\)\)\) \? \{ xv: null \} : \{\}\)/); // 🌫 열린 회색 구간 후보도
});

// ── 엔진 ──
const k1 = (o, c, v) => ({ candle_date_time_kst: kst(Date.now()), opening_price: o, trade_price: c, high_price: Math.max(o, c), low_price: Math.min(o, c), candle_acc_trade_price: v });
async function sellEngine(px, script = []) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, sellMeet: true, aiDailyBudgetKRW: 10000 });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.st.lastCycle = Date.now();
  e.api = { ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: px, trade_timestamp: Date.now() })), candles: async () => Array(21).fill(k1(px, px, 1e6)), orderbook: async () => [], warnings: async () => [] };
  e.broker = { sell: async (st, p, pr) => ({ proceeds: p.qty * pr, avg: pr, fee: 0, qty: p.qty }) };
  const calls = [];
  e.llm = { ready: true, ask: async q => { if (!['BLITZ', 'GUARD', 'WATCH'].includes(q.who)) return { json: null, text: '' }; calls.push(q.who); const j = script.shift(); return { json: { aggr: '태오', neut: '서진', guard: '민호', ...j } }; } };
  return { e, said, calls };
}
const rpos = o => ({ id: 'r' + Math.random(), market: 'KRW-XRP', name: '엑스알피', qty: 100, entry: 1000, cost: 100000, stop: 993, initStop: 993, target: 1012, openedAt: Date.now() - 10 * 60e3, mode: 'dry', scalp: true, exitStyle: 'ride', ...o });

test('🏃 엔진: ride 방식이 목표가에 닿으면 AI 회의 없이 LET_RUN 그대로 · 거래 기록 ride·tgtPct · 두 번 안 함 · 잠근 선이 현재가 근처면 예전처럼 익절', async () => {
  S.save('rideOff', {}); S.save('sellmeets', []);
  const { e, said, calls } = await sellEngine(1013);
  const p = rpos(); e.st.positions = [p];
  const a = await e.sellMeeting(p, 'target', 1013);
  assert.equal(a.act, 'run'); assert.deepEqual(calls, [], 'AI 0번');
  // engine-sell 'run' 과 같은 값 (keepPlan)
  const ref = { stop: 993, target: 1012, entry: 1000 }; methods.keepPlan(ref, normalize({ decision: 'LET_RUN' }, 'target', { stop: 993, target: 1012 }, 1013), 1013);
  for (const k of ['ran', 'checked', 'peak', 'trailPct', 'stop']) assert.equal(p[k], ref[k], k);
  assert.equal(p.ride, 1); assert.ok(Math.abs(p.stop - LOCK) < 1e-9);
  assert.ok(said.includes('WATCH: 🏃 엑스알피: 목표가 도달 — 기록상 더 들고 가는 게 나아서 번 돈을 잠그고 따라갑니다 (손절선 1,009원).'), said.join('\n'));
  assert.equal(S.load('sellmeets', []).length, 0, '지훈 매도 회의 채점엔 안 섞음');
  await e.fastCheck(p, 1014);
  await e.sellMeeting(p, 'target', 1014);
  assert.equal(said.filter(t => /🏃/.test(t)).length, 1, '두 번째 목표가 신호: 이미 더 들고 가는 중 (아무것도 안 함)');
  assert.deepEqual(calls, []);
  assert.equal(checkExit(p, 1020, { phase: 'trade' }, e.cfg), 'trail', '그 뒤 최고가 추적');
  await e.close(p, 'trailstop', 1016.94);
  const t = J.trades().at(-1);
  assert.equal(t.ride, 1); assert.equal(t.tgtPct, 1.2); assert.equal(t.exitStyle, 'ride'); assert.equal(t.ran, true);
  // 잠근 선(목표가 −0.3%)이 이미 현재가의 99.9% 이상 → normalize 가 팖 → 예전처럼 익절 (AI 0번)
  const b = await sellEngine(1009.5);
  const q = rpos(); b.e.st.positions = [q];
  assert.equal((await b.e.sellMeeting(q, 'target', 1009.5)).act, 'sell');
  assert.deepEqual(b.calls, []);
  assert.equal(b.e.st.positions.length, 0); assert.equal(J.trades().at(-1).why, 'target'); assert.equal(J.trades().at(-1).ride, undefined);
});

test('🏃 엔진: ⚙ 끔 · 실제 거래 나빠 쉼 · 더 들고 가기 채점 나쁨 · ride 아닌 포지션 · 직접 주문 → 예전처럼 매도 회의 · 회의 중·매도 중이면 아무것도 안 함', async () => {
  S.save('rideOff', {}); S.save('sellmeets', []);
  const on = await sellEngine(1013);
  const p0 = rpos(); on.e.st.positions = [p0];
  assert.equal((await on.e.sellMeeting(p0, 'target', 1013)).act, 'run', '켜져 있으면 회의 없이 더 들고 감');
  for (const [why, set, o] of [['⚙ 끔', e => { e.cfg.exitPick = false; }, {}], ['쉼', () => S.save('rideOff', { until: Date.now() + 3600e3, why: 'x' }), {}], ['방식 없음', () => {}, { exitStyle: undefined }]]) {
    const { e, calls } = await sellEngine(1013, [{ decision: 'SELL_ALL', summary: '팔자' }]);
    set(e);
    const p = rpos(o); e.st.positions = [p];
    const a = await e.sellMeeting(p, 'target', 1013);
    assert.deepEqual(calls, ['WATCH'], why); assert.equal(a.act, 'sell', why); assert.equal(p.ride, undefined, why);
    S.save('rideOff', {});
  }
  // 🏃 매도 회의 자동 교정: '더 들고 가기' 채점 나쁨 → 코드도 안 들고 감 (예전 회의)
  const T = Date.now() - 5 * 3600e3;
  S.save('sellmeets', Array.from({ length: 6 }, (_, i) => ({ at: new Date(T + i * 60e3).toISOString(), sig: 'target', act: 'run', px: 1000, pnlPct: 1, ret20: -0.5, good: false })));
  assert.equal(J.sellMeetStats().ran.n, 6);
  {
    const { e, calls } = await sellEngine(1013, [{ decision: 'SELL_ALL', summary: '팔자' }]);
    const p = rpos(); e.st.positions = [p];
    await e.sellMeeting(p, 'target', 1013);
    assert.deepEqual(calls, ['WATCH']); assert.equal(p.ride, undefined);
  }
  S.save('sellmeets', []);
  // 이미 회의 중 · 매도 중이면 아무것도 안 함
  const { e } = await sellEngine(1013);
  const p = rpos(); e.st.positions = [p];
  e.sellBusy = new Set([p.id]);
  assert.equal(await e.sellMeeting(p, 'target', 1013), null); assert.equal(p.ran, undefined);
  e.sellBusy = new Set(); e.closing = new Set([p.id]);
  assert.equal(await e.sellMeeting(p, 'target', 1013), null); assert.equal(p.ran, undefined);
  await e.fastCheck(p, 1013); assert.equal(p.ran, undefined);
});

// 매수 쪽 (scalp2 테스트와 같은 틀)
async function buyEngine() {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, dipWait: true, confirmEntry: false, minSizePct: 0, splitBuy: false });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = [];
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.st.lastCycle = 0; e.st.lastEarly = 0; e.st.day.trades = 0; e.st.day.realized = 0;
  e.api = { markets: async () => [{ market: 'KRW-AAA' }], ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: 1000, acc_trade_price: 0, signed_change_rate: 0, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })), candles: async () => [], orderbook: async () => [], warnings: async () => [] };
  return { e, said };
}
const res = (o = {}) => ({
  market: 'KRW-AAA', name: '에이', regime: 'risk_on', decision: 'BUY',
  pick: { market: 'KRW-AAA', name: '에이', seenAt: Date.now(), ticker: { price: 1000 }, sim: { atr5: 0.4, stopPct: 0.7, weather: { tier: 'clear', mult: 1, word: '맑음', pctile: 20, hours: 70 } }, sf: { m5: { atrPct: 0.4 } }, f: { atrPct: 1 } },
  plan: { stop_price: 993, target_price: 1012 }, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: 90 },
  zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {}, ...o,
});

test('📐 엔진 매수: 모든 매수에 짝 시험 통과 방식 (⭐가 기본일 때도) · ⭐ 방식이 있으면 ⭐ 그대로 · ⚙ 끄면 예전 그대로 · 직접 주문·추가 매수는 안 함', async () => {
  const { scoreNeed } = await import('../../app/js/agents.js');
  const need = scoreNeed('risk_on');
  S.save('rideOff', {}); S.save('sellmeets', []); S.save('exitPick', null);
  S.save('preds', det(60, { ride: ALT(0.6, 0.3) }).map(p => ({ ...p, total: 1 }))); // 기준 미달 줄의 목표가 기록 → 🏃 통과
  const buy = async (total, o = {}) => { const { e, said } = await buyEngine(); Object.assign(e.cfg, o); await e.propose(res({ board: [{ market: 'KRW-AAA', total }] })); return { e, said, pos: e.st.positions[0] }; };
  const mid = await buy(need + 0.5);
  assert.equal(mid.pos.exitStyle, 'ride', mid.said.join('\n'));
  assert.ok(mid.said.some(t => /^📐 에이: 매도 방식을 '목표가에서 더 들고 가기'\(으\)로 합니다 \(기록 2시간 묶음 60개·목표가 닿은 것: 기본보다 평균 \+0\.\d+%p, t \d+(\.\d+)?\)\.$/.test(t)), mid.said.join('\n'));
  assert.equal(S.load('exitPick', null).pick, 'ride');
  const star = await buy(need + 2);
  assert.equal(star.pos.exitStyle, 'ride', '⭐ 방식이 기본이면 모든 매수 선택');
  const off = await buy(need + 0.5, { exitPick: false });
  assert.equal(off.pos.exitStyle, undefined); assert.ok(!off.said.some(t => /📐/.test(t)), '⚙ 끄면 예전 그대로');
  const hand = await buy(need + 0.5, { mode: 'hand' });
  assert.equal(hand.e.st.pending?.exitStyle, undefined, '직접 주문 모드는 안 함');
  // ➕ 추가 매수(이미 들고 있는 코인)는 방식을 새로 안 고름
  const { e: e2, said: s2 } = await buyEngine();
  e2.st.positions = [{ id: 'h1', market: 'KRW-AAA', name: '에이', qty: 10, entry: 990, cost: 9900, stop: 980, initStop: 980, target: 1010, openedAt: Date.now() - 60e3, mode: 'dry', scalp: true, auto: true }];
  await e2.propose(res({ board: [{ market: 'KRW-AAA', total: need + 0.5 }] }));
  assert.ok(!s2.some(t => /^📐/.test(t)), s2.join('\n'));
  assert.equal(e2.st.positions[0].exitStyle, undefined);
  // ⭐ 방식(strongExit)이 있으면 ⭐ 매수는 그것 (예전 그대로)
  S.save('preds', [...S.load('preds', []), ...Array.from({ length: 30 }, () => ({ src: 'TEAM', xv: { base: 0.1, long: 0.12, trail: 0.4, loose: 0.05 } }))]);
  const st2 = await buy(need + 2);
  assert.equal(st2.pos.exitStyle, 'trail'); assert.ok(st2.said.some(t => /^⭐ 에이: 고득점 매수라/.test(t)));
  assert.ok(!st2.said.some(t => /^📐/.test(t)));
  S.save('preds', []); S.save('exitPick', null);
});

test('📐 ⚙ 스위치 기본 켬 · 설정 화면 · 불러오기/저장 · 카드 줄 (🔍 출구 진단 🏃 줄 · 📐 방식 줄)', () => {
  assert.equal(S.DEFAULT_SETTINGS.exitPick, true);
  const html = readFileSync(new URL('../../app/index.html', import.meta.url), 'utf8');
  assert.match(html, /<select name="exitPick"><option value="true">켬[^<]*<\/option><option value="false">끔/);
  assert.match(html, /📐 매도 방식 자동 선택 \(모든 매수\)/);
  const main = readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /f\.elements\.exitPick\.value = String\(c\.exitPick !== false\)/);
  assert.match(main, /c\.exitPick = f\.elements\.exitPick\.value !== 'false'/);
  assert.match(main, /🏃 목표가에서 더 들고 갔으면: 목표가 \$\{rw\.n\}건 평균/);
  assert.match(main, /📐 모든 매수 매도 방식/);
  assert.deepEqual(XB.rideWhy([{ src: 'TEAM', xw: 'target', xr: 1, xrd: 1.5 }, { src: 'TEAM', xw: 'target', xr: 1, xrd: 0.5 }, { src: 'TEAM', xw: 'stop', xr: -1 }]), { n: 2, ride: 1, up: null, rule: 1 });
});
