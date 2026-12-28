// 🔎 시완 "비슷한 장면 찾기" (AI 없이 폰에서 계산, 비용 0원)
//  모든 후보 코인의 최근 약 3일 5분봉에서 "지금과 비슷했던 순간"을 찾아, 그때 샀다면 우리 매도 규칙으로 어땠는지 셉니다.
//  비슷함을 재는 것: 15분·1시간 수익(그 코인 흔들림 기준) · RSI · 거래대금(평소 대비) · 1시간 범위 안 위치 ·
//  20EMA와 거리 · 최근 흔들림(평소 대비) · 비트코인 1시간 흐름 · 시간대(한국 시각)
//  결과: 손절·목표는 그때 그 코인의 ATR 비율로 맞춰서(지금 손절이 ATR의 몇 배인지 그대로) 20분 점검 · 60분 정리까지 따라감
//  한계: 체결(시장가 매수 비율)·호가는 과거 기록이 없어 못 씀 → 그건 하준·재윤이 실시간으로 봄
import { SCALP } from './sim.js';
import { SELL } from './sellmeet.js'; // 🏃 더 들고 가기 잠금·추적 % (매도 회의 LET_RUN 과 같은 값 하나)

export const ANALOG = { k: 60, warm: 60, spread: 6, minN: 20, baseEvery: 7, volBars: 48, hlDays: 5 };
const clip = (x, a, b) => Math.max(a, Math.min(b, x));
const W = [1, 1, 0.8, 0.8, 0.8, 0.8, 0.6, 0.8, 0.4, 0.4]; // 특징별 무게 (시간대는 약하게)

// 봉 하나 기준 특징 (i = 마감된 봉 번호). btc: 시각 → 비트코인 1시간 수익 %
function featAt(b, i, ema, btc) {
  const c = b[i].close;
  let s = 0, s2 = 0, n = 0;
  for (let k = i - ANALOG.volBars + 1; k <= i; k++) { const r = Math.log(b[k].close / b[k - 1].close) * 100; s += r; s2 += r * r; n++; }
  const vol = Math.max(0.05, Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2)));
  let v12 = 0; for (let k = i - 11; k <= i; k++) { const r = Math.log(b[k].close / b[k - 1].close) * 100; v12 += r * r; }
  v12 = Math.sqrt(v12 / 12);
  let up = 0, dn = 0; for (let k = i - 13; k <= i; k++) { const d = b[k].close - b[k - 1].close; if (d > 0) up += d; else dn -= d; }
  const rsi = up + dn > 0 ? up / (up + dn) * 100 : 50;
  let av = 0; for (let k = i - 20; k < i; k++) av += b[k].value || 0;
  av /= 20;
  let hi = -Infinity, lo = Infinity; for (let k = i - 11; k <= i; k++) { hi = Math.max(hi, b[k].high); lo = Math.min(lo, b[k].low); }
  const r3 = (c / b[i - 3].close - 1) * 100, r12 = (c / b[i - 12].close - 1) * 100;
  const h = +String(b[i].t).slice(11, 13) || 0, ang = h / 24 * 2 * Math.PI;
  const bt = btc?.get(b[i].t);
  return [
    clip(r3 / (vol * Math.sqrt(3)), -4, 4),
    clip(r12 / (vol * Math.sqrt(12)), -4, 4),
    (rsi - 50) / 15,
    av > 0 ? clip(Math.log(((b[i].value || 0) + 1) / av), -2, 3) : 0,
    hi > lo ? ((c - lo) / (hi - lo) - 0.5) * 2 : 0,
    clip((c / ema - 1) * 100 / vol, -4, 4),
    clip(Math.log(Math.max(v12, 0.01) / vol), -2, 2),
    Number.isFinite(bt) ? clip(bt / 0.5, -4, 4) : 0,
    Math.sin(ang), Math.cos(ang),
  ];
}
function atrAt(b, i) {
  let s = 0;
  for (let k = i - 13; k <= i; k++) { const pc = b[k - 1].close; s += Math.max(b[k].high - b[k].low, Math.abs(b[k].high - pc), Math.abs(b[k].low - pc)); }
  return s / 14 / b[i].close * 100;
}
// 우리 매도 규칙 그대로 (risk.scalpExit 과 같은 순서): 손절(같은 봉이면 손절 먼저, 시가가 아래면 시가) · 목표 ·
//  +1R이면 손절선 본전(비용 포함) · 20분(4봉) 점검에서 keep 못 넘으면 정리, 넘으면 최고가 추적(손절의 절반, 0.3~0.8%) · 60분이면 정리
//  o: { maxBars, noTarget(목표 없이 추적만), keep(점검 기준 %), rt(본전선 비용 %) }. 수익 % (비용 전)
export const exitWalk = (entry, next, stopPct, targetPct, o = {}) => exitWhy(entry, next, stopPct, targetPct, o).r;
// 🔧 v199 채점 줄의 매도 옵션 xo { h: 비상선 %, be: 본전 올리는 % } → exitWhy 옵션 (🪤 종가 확인 손절 · 🛟 본전 앞당김)
export const xoOpt = (xo, price) => (xo ? { ...(Number.isFinite(xo.h) && price > 0 ? { cc: { hard: price * (1 - xo.h / 100) } } : {}), ...(Number.isFinite(xo.be) ? { beAt: xo.be } : {}) } : {});
// 🔍 어디서 팔렸나까지: why = gap(봉 시작부터 손절 아래) · stop(첫 손절선) · be(본전으로 올린 손절선) · trail(점검 뒤 추적 손절) · target · check(20분 점검 정리) · time(60분) · none(봉 없음), min = 판 시점(분)
// 🏃 o.ride: 목표가에서 팔지 않고 엔진 '더 들고 가기'(LET_RUN)와 똑같이 — 손절선을 목표가 −runLockPct%로 잠그고 최고가 −runTrailPct% 추적.
//  목표가 닿은 봉: 최고가는 목표가로 봄 · 그 봉 종가가 잠근 선 이하면 잠근 값에 팖. 들고 가기 시작한 뒤 판 것은 why 'ride' (60분 끝 포함)
// 📉 o.lo (아래쪽 한계, 🏃 ride · 목표 없이 추적 noTarget 에만 영향): 봉 안 순서를 모르니 목표가에 닿은 봉부터는 늘 불리하게 —
//  목표가 봉은 저가가 잠근 선 이하면 잠근 값(닿은 뒤 내려갔다고 봄) · 그 뒤 봉은 고가 먼저(손절선을 올린 뒤 저가로 판단).
//  기본(저가 먼저)은 봉 안에서 내려갔다 회복하면 공짜라 0.3% 추적이 5분봉에선 낙관적 → 📐 고르기는 이 한계로도 이길 때만
export function exitWhy(entry, next, stopPct, targetPct, o = {}) {
  const bm = o.bm || SCALP.barMin, check = Math.ceil(SCALP.checkMin / bm), max = o.maxBars ?? Math.round(SCALP.maxMin / bm), keep = o.keep ?? SCALP.keepPct; // 📈 v189 o.bm: 봉 길이(분) · 15분봉이면 20분 점검은 2봉(30분) 뒤 · 60분 정리는 4봉
  const hi = entry * (1 + targetPct / 100), be = entry * (1 + (o.rt || 0) / 100), trail = Math.max(0.3, Math.min(0.8, stopPct / 2));
  const stop0 = entry * (1 - stopPct / 100), beAt = entry * (1 + (Number.isFinite(o.beAt) ? o.beAt : stopPct * (o.beR ?? 1)) / 100); // 🛟 v196 o.beAt: 본전 올리는 수익 % (📐 자리 보유: max(0.6R, 비용×2.5))
  let stop = stop0, checked = false, peak = 0, riding = false, tr = trail, hf = false; // hf: o.lo 이고 목표가에 이미 닿음 → 봉 안에서 고가 먼저
  const n = Math.min(max, next.length), at = j => (j + 1) * bm, rw = w => riding ? 'ride' : w;
  for (let j = 0; j < n; j++) {
    const k = next[j];
    // 🪤 v196 o.cc { hard }: 처음 손절선은 봉 종가가 아래로 마감할 때만 (꼬리 무시) · 비상 손절선(hard, 더 아래)은 닿자마자 · 올린 손절선은 예전 그대로
    if (o.cc && stop === stop0) {
      if (k.open <= o.cc.hard) return { r: (k.open / entry - 1) * 100, why: 'gap', min: at(j) };
      if (k.low <= o.cc.hard) return { r: (o.cc.hard / entry - 1) * 100, why: 'hard', min: at(j) };
      if (k.close <= stop) return { r: (k.close / entry - 1) * 100, why: 'stopc', min: at(j) };
      if (k.low <= stop) o.cc.wk = (o.cc.wk || 0) + 1; // 꼬리만 빠짐 (무시)
    } else if (k.open <= stop) return { r: (k.open / entry - 1) * 100, why: rw(stop === stop0 ? 'gap' : checked ? 'trail' : 'be'), min: at(j) };
    if (hf) { if (checked) { peak = Math.max(peak, k.high); stop = Math.max(stop, peak * (1 - tr / 100)); } else if (k.high >= beAt && stop < be) stop = be; } // 고가 먼저
    if (k.low <= stop && !(o.cc && stop === stop0)) return { r: stop === stop0 ? -stopPct : (stop / entry - 1) * 100, why: rw(stop === stop0 ? 'stop' : checked ? 'trail' : 'be'), min: at(j) };
    if (!o.noTarget && !riding && k.high >= hi) {
      if (!o.ride) return { r: targetPct, why: 'target', min: at(j) };
      riding = checked = true; tr = SELL.runTrailPct; peak = hi; stop = Math.max(stop, hi * (1 - SELL.runLockPct / 100)); hf = !!o.lo;
      if ((o.lo ? k.low : k.close) <= stop) return { r: (stop / entry - 1) * 100, why: 'ride', min: at(j) }; // 같은 봉에 잠근 선 아래로 마감 → 잠근 값 (o.lo: 저가가 닿기만 해도)
      continue;
    }
    if (o.lo && o.noTarget && !hf && k.high >= hi) { // 목표 없이 추적: 기본이 목표가에 팔 봉부터 불리하게 (최고가는 목표가로 보고 그 봉 저가로 판단)
      hf = true;
      if (checked) { peak = Math.max(peak, hi); stop = Math.max(stop, peak * (1 - tr / 100)); if (k.low <= stop) return { r: (stop / entry - 1) * 100, why: 'trail', min: at(j) }; continue; }
    }
    if (checked) { if (!hf) { peak = Math.max(peak, k.high); stop = Math.max(stop, peak * (1 - tr / 100)); } continue; }
    if (j + 1 === check) {
      if ((k.close / entry - 1) * 100 < keep) return { r: (k.close / entry - 1) * 100, why: 'check', min: at(j) }; // 엔진과 같게: 기준 '미만'이면 정리
      checked = true; peak = k.close; stop = Math.max(stop, k.close >= be ? be : stop, k.close * (1 - trail / 100));
      continue;
    }
    if (k.high >= beAt && stop < be) stop = be;
  }
  const last = next[n - 1];
  return last ? { r: (last.close / entry - 1) * 100, why: rw('time'), min: at(n - 1) } : { r: 0, why: 'none', min: 0 };
}
// ⭐ 고득점 매수 매도 방식 후보: 기본 · 90분 · 목표 없이 추적 · 20분 점검 완화(−0.1%까지 버팀) · 🏃 목표가에서 더 들고 가기 (📐 모든 매수 자동 선택만)
//  ride 는 아래쪽 한계(lo)로 셈 (📐 고르기가 봉 안 순서 덕에 고르지 않게) · tl: '목표 없이 추적'의 아래쪽 한계 (📐 모든 매수 고르기만 · ⭐ 는 예전 trail 그대로)
export const EXIT_STYLES = { base: {}, long: { maxBars: 18 }, trail: { noTarget: true }, loose: { keep: -0.1 }, ride: { ride: true, lo: true } };
export const STYLE_KO = { base: '기본', long: '90분까지', trail: '목표 없이 추적', loose: '20분 점검 완화', ride: '목표가에서 더 들고 가기' };
const LO_OF = { tl: { noTarget: true, lo: true } };
export const exitStyles = (entry, next, stopPct, targetPct, rt = 0) => Object.fromEntries([...Object.entries(EXIT_STYLES), ...Object.entries(LO_OF)].map(([k, o]) => [k, +(exitWalk(entry, next, stopPct, targetPct, { ...o, rt }) - rt).toFixed(3)]));
const btcMap = bars => {
  const m = new Map(), d = (bars || []).slice(0, -1);
  for (let i = 12; i < d.length; i++) m.set(d[i].t, (d[i].close / d[i - 12].close - 1) * 100);
  return m;
};
// 장면 모음 만들기: series = [{ market, bars }] (bars: 합친 5분봉, 마지막은 진행 중). 결과 아는 봉만 (60분 뒤까지 있음)
export function buildScenes(series, btcBars) {
  const btc = btcMap(btcBars), rows = [], now = {};
  const max = SCALP.maxMin / SCALP.barMin;
  for (const { market, bars } of series || []) {
    const b = (bars || []).slice(0, -1);
    if (b.length < ANALOG.warm + 2) continue;
    let ema = b[0].close; const a = 2 / 21;
    for (let i = 1; i < b.length; i++) {
      ema = b[i].close * a + ema * (1 - a);
      if (i < ANALOG.warm) continue;
      const f = featAt(b, i, ema, btc);
      if (i + max < b.length) rows.push({ market, i, f, b, atr: atrAt(b, i) });
      if (i === b.length - 1) now[market] = { f, atr: atrAt(b, i), t: b[i].t }; // 📈 v228.x 지금 봉 시각 (최근일수록 무겁게)
    }
  }
  return { rows, now };
}
const dist = (x, y) => { let s = 0; for (let k = 0; k < x.length; k++) { const d = x[k] - y[k]; s += W[k] * d * d; } return s; };
// 기준선(장면 전체 평균)은 R 단위(손절 1 = 1)로 손절·목표·비용 비율마다 한 번만 걸음 (🔧 v226.15: 예전엔 코인마다 처음부터 다시 걸어 스캔마다 화면이 1~5초 멈춤)
//  비율은 2% 칸으로 묶음 (같은 칸이면 같은 기준선) · 장면 모음이 바뀌면 새로
const BASE_MEMO = new WeakMap(), qz = x => Math.round(Math.log(Math.max(1e-6, x)) * 50);
function baseR(scenes, sR, tR, rR) {
  let m = BASE_MEMO.get(scenes); if (!m) { m = new Map(); BASE_MEMO.set(scenes, m); }
  const key = `${qz(sR)}|${qz(tR)}|${Math.round(rR * 200)}`;
  if (m.has(key)) return m.get(key);
  const s0 = Math.exp(qz(sR) / 50), t0 = Math.exp(qz(tR) / 50), r0 = Math.round(rR * 200) / 200, nb = SCALP.maxMin / SCALP.barMin, out = [];
  for (let j = 0; j < scenes.rows.length; j += ANALOG.baseEvery) {
    const r = scenes.rows[j]; if (!(r.atr > 0 && Number.isFinite(r.atr))) continue;
    const sh = s0 * r.atr, v = exitWalk(r.b[r.i].close, r.b.slice(r.i + 1, r.i + 1 + nb), sh, t0 * r.atr, { rt: r0 * sh }) / sh;
    if (Number.isFinite(v)) out.push(v);
  }
  const v = out.length ? out.reduce((t, x) => t + x, 0) / out.length : null;
  m.set(key, v);
  return v;
}
// 가장 가까운 장면부터 차례로 (전체 정렬 대신 가까운 몇 배만 골라 정렬 · 모자라면 전체)
function* nearest(rows, q, need) {
  const n = rows.length, d = new Float64Array(n);
  for (let i = 0; i < n; i++) { const r = rows[i]; d[i] = r.atr > 0 && Number.isFinite(r.atr) ? dist(q, r.f) : Infinity; }
  const idx = (_, i) => i, all = () => Array.from({ length: n }, idx).filter(i => Number.isFinite(d[i])).sort((a, b) => d[a] - d[b]);
  let first = null;
  if (n > need * 4) {
    const s = Float64Array.from(d).sort(), th = s[Math.min(n - 1, need * 4)];
    if (Number.isFinite(th)) first = Array.from({ length: n }, idx).filter(i => d[i] < th).sort((a, b) => d[a] - d[b]);
  }
  const seen = new Set();
  if (first) for (const i of first) { seen.add(i); yield [d[i], rows[i]]; }
  for (const i of all()) if (!seen.has(i)) yield [d[i], rows[i]];
}
// 한 코인의 지금 장면과 가장 비슷한 과거 장면 k개 → 지금 손절·목표·비용으로 승률·기대 수익
//  🔧 v226.15 본전선에 비용을 넣음 (엔진·새 장면 찾기와 같은 매도 규칙: +1R 뒤 손절선 = 산 값 + 왕복 비용)
export function analogOf(scenes, market, { stopPct, targetPct, rtPct }) {
  const q = scenes?.now?.[market];
  if (!q || !(stopPct > 0) || !(q.atr > 0)) return null;
  const sR = stopPct / q.atr, tR = targetPct / q.atr, rR = (rtPct || 0) / stopPct;
  // 🩹 변동(ATR)이 0인 장면(거래가 거의 없던 순간)은 0으로 나눠 무한대가 돼 평균을 망쳤음 → 뺌 (nearest 가 Infinity 로 뺌)
  const net0 = r => { const sh = sR * r.atr, th = tR * r.atr; return exitWalk(r.b[r.i].close, r.b.slice(r.i + 1, r.i + 1 + SCALP.maxMin / SCALP.barMin), sh, th, { rt: rR * sh }) / sh * stopPct - rtPct; }, net = r => Math.round(net0(r) * 1e9) / 1e9; // 본전 매도(±1e-16 반올림 잡음)를 0 으로 → 승률에 운으로 안 섞임
  const got = [];
  for (const [d, r] of nearest(scenes.rows, q.f, ANALOG.k)) {
    if (got.length >= ANALOG.k) break;
    if (got.some(g => g.r.market === r.market && Math.abs(g.r.i - r.i) < ANALOG.spread)) continue; // 같은 순간 겹쳐 세지 않기
    const v = net(r); if (!Number.isFinite(v)) continue;
    got.push({ d, r, v });
  }
  if (got.length < ANALOG.minN) return null;
  const bR = baseR(scenes, sR, tR, rR), base = bR == null ? [] : [bR * stopPct - rtPct];
  const avg = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
  const ev = avg(got.map(g => g.v)), baseEv = avg(base);
  // 📈 v228.x 장면 기대 수익 예측 (siwanup): 최근 순간일수록 무겁게 (반감기 5일) 평균 ew · 무게로 본 건수 ne
  let ew = null, ne = null;
  try {
    const tm = t => (typeof t === 'number' ? t : Date.parse(t)), ref = tm(q.t) || Math.max(...got.map(g => tm(g.r.b[g.r.i]?.t) || 0));
    const ws = got.map(g => { const a = (ref - tm(g.r.b[g.r.i]?.t)) / 864e5; return Number.isFinite(a) ? 0.5 ** (Math.max(0, a) / ANALOG.hlDays) : 1; });
    const sw = ws.reduce((s, x) => s + x, 0), s2 = ws.reduce((s, x) => s + x * x, 0);
    if (sw > 0) { ew = +(got.reduce((s, g, i) => s + g.v * ws[i], 0) / sw).toFixed(3); ne = +(sw * sw / s2).toFixed(1); }
  } catch { /* 없으면 평균 그대로 */ }
  return {
    n: got.length, pWin: Math.round(got.filter(g => g.v > 0).length / got.length * 100), ev: +ev.toFixed(3),
    baseEv: +baseEv.toFixed(3), edge: +(ev - baseEv).toFixed(3), coins: new Set(got.map(g => g.r.market)).size, pool: scenes.rows.length, ...(Number.isFinite(ew) ? { ew, ne } : {}),
  };
}
