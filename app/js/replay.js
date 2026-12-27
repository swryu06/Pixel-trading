// ⏩ v228.69 과거 기록으로 빨리 증명 (코드 · AI 0원 · ⚙ replayChk 'on' 기본 | 'off')
//  그림자 장치 중 봉(OHLCV)만으로 똑같이 다시 걸을 수 있는 것만 지난 14일을 다시 돌려 봄 (호가·체결 흐름이 필요한 장치는 '모름' · 꾸며 내지 않음)
//   · 🗜 sqzHist: 저장된 5분봉 (yrCache · 저장된 코인 전부 + 14일 안 거래 코인 = 지금 목록만 보지 않음) · 신호 sqhSig → 다음 봉 시가 sqhSim
//   · 🔒 deskLock: 14일 안 실제 유진 거래 + 1분봉 · dlStep 그대로 · 칸은 그 거래 전에 끝난 줄로만 고름 (dlPick)
//   · 🔒 posLock: 14일 안 실제 (유진 아닌) 거래 + 1분봉 · plWalk 9칸 · 칸은 그 거래 전에 끝난 줄로만 고름 (plPick) · 기본 칸과 다른 칸을 골랐을 때만 셈
//   · 📏 mfeTgt: 14일 안 실제 거래 · 학습 목표는 그 거래를 산 때 이미 끝난 거래로만 (learnTarget) · 목표 뒤 길은 1분봉 (판 뒤 120분)
//  미래 엿보기 막기: 판단은 그 봉(그 거래 시각)까지 자료만 · 🗜 은 신호 몇 개를 '그 봉까지만 자른 봉 열'로 다시 판단해 다르면 '모름'
//  비용: 수수료 0.04% + 미끄러짐 0.05% 양쪽 (왕복 0.18%)
//  결과(장치마다): n · 평균(비용 뺀 %) · t (코인·날짜 묶음) → '과거 좋음' (n≥100 · t>2) · '과거 나쁨' (n≥100 · 평균<0 · t<−2) · '모름'
//   → rpadj.js replayAdj 가 증명 관문을 조금만 바꿈 (좋음: 최소 그림자 수 반 · 나쁨: t +0.5 · 실전 증명은 절대 안 건너뜀)
//  돌리기: 서버(또는 혼자 도는 폰) 엔진 틱 뒤 한가할 때만 · 한 번에 50ms 까지 · 빗썸 1분봉 받기는 3초에 1번 · 하루 한 번
import { load, save, srvView, roWatch } from './store.js';
import { RPA, RP_NONE } from './rpadj.js';
import { sqhPrep, sqhSig, sqhSim } from './sqzhist.js';
import { sliceS } from './chartcache.js';
import { kstTo } from './backtest.js';
import { dlNew, dlStep, dlRowOf, dlPick } from './desklock.js';
import { plWalk, plPick, PLK, cellOf } from './poslock.js';
import { PL } from './risk.js';
import { rowOfTrade, learnTarget, simAlt } from './mfetgt.js';
import { trades as jTrades } from './journal.js';

export const RP = Object.freeze({ key: RPA.key, days: 14, minN: 100, tBad: -2, tGood: 2, fee: 0.04, slip: 0.05, sliceMs: 50, everyMs: 864e5, retryMs: 3600e3, gapMs: 3000, postMin: 120, maxReq: 300, warm: 300, chk: 3 });
export const RP_COST = Object.freeze({ fee: RP.fee, slip: RP.slip });
export const RP_MODES = ['on', 'off'];
export const rpModeOf = cfg => (cfg?.replayChk === 'off' ? 'off' : 'on');
export const VD_KO = { good: '과거 좋음', bad: '과거 나쁨', unk: '모름' };
// 다시 걸을 수 있는 장치 (증명 관문에 replayAdj 가 들어간 것만)
export const RP_FEATS = Object.freeze([
  { key: 'sqzHist', ko: '🗜 유진 히스토그램 매매', src: '5분봉 신호 → 다음 봉 시가 · 비용 뺀 결과' },
  { key: 'deskLock', ko: '🔒 유진 이익 잠금', src: '유진 거래 + 1분봉 · 잠금 − 기본 (잠금 걸린 줄)' },
  { key: 'posLock', ko: '🔒 보유 이익 잠금 칸 고르기', src: '거래 + 1분봉 · 고른 칸 − 기본 칸' },
  { key: 'mfeTgt', ko: '📏 지훈 학습 목표가', src: '거래 + 1분봉 · 학습 목표 − 실제' },
]);
// 봉만으로는 똑같이 못 걷는 장치 (그대로 · 이유)
export const RP_UNK = Object.freeze([
  ['yjStop', '🛑 유진 손절 위치 학습', '신호 종류가 거래 기록에 없음'],
  ['jhUp', '👀 지훈 업비트 먼저 보기', '업비트 시세 기록 필요'],
  ['jhFlow', '⚡ 지훈 체결 흐름', '30초 체결 기록 필요'],
  ['jhCal', '📊 지훈 결정 성적 보정', '매도 회의 기록 필요'],
  ['flagTune', '🔧 리스크 깃발 기준 조정', '회의 예측 기록 필요'],
  ['yjUp', '👀 유진 업비트 먼저 오름', '호가·업비트 기록 필요'],
]);
const fin = Number.isFinite;
const r3 = x => (fin(+x) ? +(+x).toFixed(3) : null), r2 = x => (fin(+x) ? +(+x).toFixed(2) : null);
const kday = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const hm = ms => new Date(ms + 9 * 3600e3).toISOString().slice(11, 16);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rtOf = (c = RP_COST) => 2 * ((+c.fee || 0) + (+c.slip || 0));

// ── 셈 (순수) ─────────────────────────────────────────────────────────
// rows [{ t, m, v }] → { n, mean, t (코인·날짜 묶음 평균들의 t), nc }
export function rpStat(rows = []) {
  const X = (rows || []).filter(r => r && fin(+r.v)), n = X.length;
  if (!n) return { n: 0, mean: null, t: null, nc: 0 };
  const mean = X.reduce((s, r) => s + +r.v, 0) / n, by = new Map();
  for (const r of X) { const k = `${r.m || ''}|${fin(+r.t) ? kday(+r.t) : ''}`; const g = by.get(k) || by.set(k, [0, 0]).get(k); g[0] += +r.v; g[1]++; }
  const cm = [...by.values()].map(([s, c]) => s / c), nc = cm.length;
  let t = null;
  if (nc >= 2) { const m = cm.reduce((a, b) => a + b, 0) / nc, sd = Math.sqrt(cm.reduce((a, b) => a + (b - m) ** 2, 0) / (nc - 1)); t = sd > 1e-12 ? m / (sd / Math.sqrt(nc)) : m > 0 ? 99 : m < 0 ? -99 : 0; t = Math.max(-99, Math.min(99, t)); }
  return { n, mean: r3(mean), t: r2(t), nc };
}
// 판정: 나쁨 (n≥100 · 평균<0 · t<−2) · 좋음 (n≥100 · 평균>0 · t>2) · 그 밖엔 모름
export function rpVerdict(s = {}) {
  if (!(+s.n >= RP.minN) || !fin(+s.t) || !fin(+s.mean)) return 'unk';
  if (s.mean < 0 && s.t < RP.tBad) return 'bad';
  if (s.mean > 0 && s.t > RP.tGood) return 'good';
  return 'unk';
}
export function rpRes(rows, { la = false, src = '' } = {}) {
  const s = rpStat(rows), vd = la ? 'unk' : rpVerdict(s);
  return { ...s, vd, ...(la ? { why: '미래 엿보기 의심 → 모름' } : s.n < RP.minN ? { why: `${s.n}/${RP.minN}건` } : {}), ...(src ? { src } : {}) };
}
// 미래 엿보기 검사: 봉 i 판단을 '봉 i 까지만 자른 봉 열'로 다시 해서 같은지 (dec(S, i) → 비교할 값)
export function rpCausal(S, i, dec, full = null) {
  try { const a = full ?? dec(S, i), b = dec(sliceS(S, i + 1), i); return JSON.stringify(a) === JSON.stringify(b); } catch { return false; }
}
const sqzDec = (S, i, P = null) => { const g = sqhSig(P || sqhPrep(S), i); return g.ok ? `y${g.stopPct}` : 'n'; };

// 🗜 한 코인 5분봉 S (from 이후 봉만 셈 · 앞 봉은 계산 준비) → { rows, chk: 검사할 봉, P }
export function rpSqz(S, { from = 0, cost = RP_COST } = {}) {
  const out = { rows: [], chk: [], P: null };
  if (!S?.n) return out;
  const P = sqhPrep(S); out.P = P;
  let busy = -1; const sig = [], non = [];
  for (let i = 2; i < S.n; i++) {
    if (S.t[i] * 60e3 < from || i <= busy) continue;
    const g = sqhSig(P, i);
    if (!g.ok) { if (non.length < RP.chk && i % 97 === 0) non.push(i); continue; }
    const r = sqhSim(P, i, g.stopPct, cost);
    if (!r.done) break; // 뒤 봉이 모자람 (끝)
    out.rows.push({ t: S.t[i] * 60e3, m: S.m || '', v: r.net });
    if (sig.length < RP.chk) sig.push(i);
    busy = r.x; // 같은 코인은 앞 거래가 끝난 뒤 (실제 그림자와 같음)
  }
  out.chk = [...sig, ...non];
  return out;
}
// 봉 열 자르기: from − warm 봉 ~ now 앞 (닫힌 봉만)
export function rpCut(S, from, now, warm = RP.warm) {
  if (!S?.n) return null;
  let a = 0; while (a < S.n && S.t[a] * 60e3 < from) a++;
  let b = S.n; while (b > 0 && (S.t[b - 1] + (+S.u || 5)) * 60e3 > now) b--;
  a = Math.max(0, a - warm); if (b - a < 30) return null;
  const sub = k => (S[k]?.subarray ? S[k].subarray(a, b) : Array.from(S[k] || []).slice(a, b));
  return { n: b - a, t: sub('t'), o: sub('o'), h: sub('h'), l: sub('l'), c: sub('c'), v: sub('v'), u: S.u, m: S.m };
}

// ── 거래 (일지) ──────────────────────────────────────────────────────
export function rpTrade(t) {
  if (!t || t.gone || !t.market || t.mode === 'hand') return null;
  const o = Date.parse(t.opened), c = Date.parse(t.at), e = +t.entry, x = +t.exit;
  if (!fin(o) || !fin(c) || c < o || !(e > 0) || !(x > 0)) return null;
  return { m: t.market, o, c, e, x, sp: +t.stopPct0 > 0 ? +t.stopPct0 : 0, tg: +t.tf?.t0 > 0 ? +t.tf.t0 : +t.targetPct0 > 0 ? +t.targetPct0 : 0 /* 🎯 v228.91 맞춘 목표 전 값 */, via: String(t.via || ''), pct: +t.pct, raw: t };
}
// 1분봉 창: 산 1분 전 ~ 판 뒤 120분 (지금까지)
export const rpWin = (t, now) => ({ from: t.o - 60e3, to: Math.min(now, t.c + RP.postMin * 60e3) });
// 빗썸 봉 → { t(ms 시작), o, h, l, c } (오래된 것부터)
export const rpBars = raw => (Array.isArray(raw) ? raw : []).map(k => ({ t: Date.parse(String(k?.candle_date_time_kst || '').slice(0, 19) + '+09:00'), o: +k?.opening_price, h: +k?.high_price, l: +k?.low_price, c: +k?.trade_price })).filter(b => fin(b.t) && b.c > 0).sort((a, b) => a.t - b.t);
// 창을 다 덮는 봉만 (빠진 앞·뒤 2분까지 봐줌) · 아니면 null
export function rpClip(bars, w) {
  const B = (bars || []).filter(b => b.t >= w.from - 60e3 && b.t < w.to);
  if (!B.length || B[0].t > w.from + 120e3 || B[B.length - 1].t + 60e3 < w.to - 120e3) return null;
  return B;
}
// 저장 봉 열에서 창만 (S.t 는 오름차순 · 반 나눠 찾기 → 30일 봉 전부 훑지 않음)
export const fromS = (S, w) => {
  if (!S?.n) return null;
  const a0 = (w.from - 60e3) / 60e3; let lo = 0, hi = S.n;
  while (lo < hi) { const md = (lo + hi) >> 1; if (S.t[md] < a0) lo = md + 1; else hi = md; }
  const B = []; for (let i = lo; i < S.n; i++) { const t = S.t[i] * 60e3; if (t >= w.to) break; B.push({ t, o: S.o[i], h: S.h[i], l: S.l[i], c: S.c[i] }); }
  return rpClip(B, w);
};
// 생성기를 끝까지 (테스트 · 한 번에 셈)
const drain = g => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
const RP_EVERY = 5; // 거래 5건마다 한 번 쉼 (한 조각 50ms 안)

// 🔒 유진 이익 잠금: 거래마다 dlStep (산 값에 산 것으로 · 산 다음 1분봉부터) · 칸 = 그 거래 전에 끝난 줄로 고름
export const rpDesk = (...a) => drain(rpDeskG(...a));
export function* rpDeskG(T, barsOf, cost = RP_COST) {
  const rt = rtOf(cost), done = [], rows = []; let nk = 0;
  for (const t of T || []) {
    if (++nk % RP_EVERY === 0) yield 0;
    if (t.via !== 'desk' || !(t.sp > 0) || !(t.tg > 0)) continue;
    const B = barsOf(t); if (!B?.length) continue;
    const i = dlPick(done.filter(d => d.end <= t.o).map(d => d.row)).i; // 미래 안 봄
    const o = dlNew({ at: t.o, m: t.m, bid: t.e, ask: t.e, mk: 1, s: t.sp, tg: t.tg, rt }); if (!o) continue;
    dlStep(o, { px: t.e, now: t.o });
    const s0 = Math.floor(t.o / 60e3) * 60e3 + 60e3; let end = null;
    for (const b of B) { if (b.t < s0) continue; dlStep(o, { px: b.c, lo: b.l, hi: b.h, now: b.t + 60e3 }); if (o.st === 'done') { end = b.t + 60e3; break; } }
    const row = end != null ? dlRowOf(o) : null; if (!row) continue;
    done.push({ end, row });
    if (row.a[i]) rows.push({ t: t.o, m: t.m, v: row.d[i] });
  }
  return rows;
}
// 🔒 보유 이익 잠금 칸 고르기: 거래마다 9칸 plWalk · 칸은 그 거래 전에 끝난 줄로 plPick (바꾸면 그 뒤 줄부터 다시) · 기본 칸과 다를 때만 (고른 칸 − 기본 칸)
export const rpPos = (...a) => drain(rpPosG(...a));
export function* rpPosG(T, barsOf, cost = RP_COST) {
  const rt = rtOf(cost), grid = [], rows = [], k0 = cellOf(PL.x, PL.y);
  let cur = { x: PL.x, y: PL.y }, since = -Infinity, nk = 0;
  for (const t of T || []) {
    if (++nk % RP_EVERY === 0) yield 0;
    if (t.via === 'desk' || t.via === 'sqzh' || !(t.sp > 0) || !(t.tg > 0)) continue;
    const B = barsOf(t); if (!B?.length) continue;
    const pk = plPick(grid.filter(g => g.end <= t.o && g.t >= since), cur, RP_NONE); // 미래 안 봄 · 과거 검사 조정 없이
    if (pk.best) { cur = { x: pk.best.x, y: pk.best.y }; since = t.o; }
    const s0 = t.e * (1 - t.sp / 100), base = { e: t.e, tg: t.e * (1 + t.tg / 100), end: Math.max(t.c, t.o + 60 * 60e3), be: t.e * (1 + rt / 100), rt, s0, from: t.o, stop: s0 };
    const g = {}; let end = 0;
    for (const x of PLK.xs) for (const y of PLK.ys) {
      const w = plWalk(B, { ...base, lock: { a: 1, b: 1, c: 0, x, y, lim: 0, open: t.o } });
      if (w) { g[cellOf(x, y)] = r3((w.px / t.e - 1) * 100 - rt); end = Math.max(end, w.t + 60e3); }
    }
    if (Object.keys(g).length !== PLK.xs.length * PLK.ys.length) continue;
    grid.push({ t: t.o, end, g });
    const k = cellOf(cur.x, cur.y); if (k !== k0) rows.push({ t: t.o, m: t.m, v: r3(g[k] - g[k0]) });
  }
  return rows;
}
// 📏 학습 목표가: 산 때 이미 끝난 거래로만 배움 · simAlt · 목표 뒤 길은 판 뒤 1분봉 (손절 먼저)
export const rpMfe = (...a) => drain(rpMfeG(...a));
export function* rpMfeG(T, barsOf, cost = RP_COST, hist = []) {
  const rt = rtOf(cost), R = [], rows = []; let nk = 0, p = 0;
  for (const x of hist || []) { const r = rowOfTrade(x); if (r && fin(r.at) && r.at > 0) R.push(r); if (++nk % 200 === 0) yield 0; }
  nk = 0;
  R.sort((a, b) => a.at - b.at); yield 0; // 한 번 정렬 · 거래마다 앞에서부터 가리킴만 옮김 (T 도 산 시각 순)
  for (const t of T || []) {
    if (++nk % RP_EVERY === 0) yield 0;
    while (p < R.length && R[p].at < t.o) p++;
    if (!(t.tg > 0) || t.via === 'sqzh' || t.raw?.exitStyle === 'ride' || t.raw?.ride) continue;
    const me = rowOfTrade(t.raw); if (!me) continue;
    const lt = learnTarget(R.slice(0, p), { ln: me.ln, m: t.m, cur: t.tg, cost: rt }); // 미래 안 봄
    if (!lt) continue;
    const net = me.pct, s = simAlt({ cu: t.tg, alt: lt.L, net, c: rt, hA: me.mfe >= lt.L, hC: me.mfe >= t.tg, e: t.e, x: t.x, sl: 0 });
    let an = s.an;
    if (an == null && s.pend) {
      const B = barsOf(t), p = s.pend, s0 = Math.ceil(t.c / 60e3) * 60e3, end = t.c + RP.postMin * 60e3; let last = null;
      for (const b of B || []) {
        if (b.t < s0) continue; if (b.t >= end) break;
        if (b.l <= p.sl) { an = r2((p.sl / p.e - 1) * 100 - p.c); break; }
        if (b.h >= p.ap) { an = r2((p.ap / p.e - 1) * 100 - p.c); break; }
        last = b;
      }
      if (an == null && last && last.t + 60e3 >= end - 120e3) an = r2((last.c / p.e - 1) * 100 - p.c);
    }
    if (an == null) continue;
    rows.push({ t: t.o, m: t.m, v: r3(an - net) });
  }
  return rows;
}

// ── 한 번 돌리기 (생성기: { wait } = 저장소 읽기 · { fetch } = 빗썸 받기 (3초 간격) · 0 = 잠깐 쉼) ─────────
export function* rpJob({ now = Date.now(), trades = [], cc = null, tf = null, api = null, cost = RP_COST, maxReq = RP.maxReq } = {}) {
  const from = now - RP.days * 864e5, info = { req: 0, miss: 0, coins: 0, tr: 0 }, res = {};
  const T = (trades || []).map(rpTrade).filter(t => t && t.o >= from && t.c <= now).sort((a, b) => a.o - b.o);
  info.tr = T.length;
  // ① 🗜 5분봉: 저장된 코인 전부 + 거래 코인 (살아남은 코인만 보지 않음)
  const coins = new Set(T.map(t => t.m)); let la = false; const sq = [];
  if (cc) {
    const ok = yield { wait: () => cc.init() };
    if (ok !== false) for (const k of Object.keys(cc.idx || {})) { const [m, u] = k.split('|'); if (+u === 5 && m) coins.add(m); }
    for (const m of [...coins].sort()) {
      const S0 = yield { wait: () => cc.load(m, 5, now, false) };
      const S = rpCut(S0 ? { ...S0, m: S0.m || m, u: S0.u || 5 } : null, from, now); if (!S) continue;
      info.coins++;
      const r = rpSqz(S, { from, cost }); sq.push(...r.rows);
      yield 0;
      for (const i of r.chk) { if (!rpCausal(S, i, sqzDec, sqzDec(S, i, r.P))) la = true; yield 0; }
    }
  }
  res.sqzHist = rpRes(sq, { la, src: `5분봉 ${info.coins}개 코인` });
  // ② 1분봉: 새 거래부터 (받기 한도 안) · 1분봉 저장(tfCache)에 있으면 그것
  const B = new Map(), tfS = new Map();
  for (const t of [...T].reverse()) {
    const w = rpWin(t, now); let bars = null;
    if (tf) {
      if (!tfS.has(t.m)) tfS.set(t.m, yield { wait: () => Promise.resolve(tf.init()).then(ok => (ok === false ? null : tf.load(t.m, 1, now, false))) });
      bars = fromS(tfS.get(t.m), w);
    }
    if (!bars && api?.candles && info.req < maxReq) {
      let got = [], to = w.to;
      for (let p = 0; p < 2 && to > w.from && info.req < maxReq; p++) {
        info.req++;
        const raw = yield { fetch: () => api.candles(t.m, 1, 200, kstTo(to)) };
        const b = rpBars(raw); if (!b.length) break;
        got = [...b.filter(x => x.t < to), ...got]; to = b[0].t;
      }
      bars = rpClip(got, w);
    }
    if (bars) B.set(t, bars); else info.miss++;
    yield 0; // 거래마다 쉼
  }
  const barsOf = t => B.get(t) || null;
  res.deskLock = rpRes(yield* rpDeskG(T, barsOf, cost), { src: `유진 거래 ${T.filter(t => t.via === 'desk').length}건` }); yield 0;
  res.posLock = rpRes(yield* rpPosG(T, barsOf, cost), { src: `거래 ${T.filter(t => t.via !== 'desk' && t.via !== 'sqzh').length}건` }); yield 0;
  res.mfeTgt = rpRes(yield* rpMfeG(T, barsOf, cost, trades), { src: `거래 ${T.length}건` });
  return { res, info };
}
// 생성기 한 조각 (budgetMs 안 · 받기는 gapMs 간격 · 기다리는 중엔 그냥 돌아감) → J
export function rpStart(ctx) { return { gen: rpJob(ctx), need: null, busy: 0, val: undefined, nextAt: 0, done: 0, out: null, err: '' }; }
export function rpPump(J, { now = Date.now(), budgetMs = RP.sliceMs, clock = () => Date.now(), gapMs = RP.gapMs } = {}) {
  if (!J || J.done || J.busy) return J;
  const t0 = clock();
  for (;;) {
    if (J.need) {
      const nd = J.need;
      if (nd.fetch && now < J.nextAt) return J; // 빗썸은 천천히
      J.need = null; J.busy = 1; if (nd.fetch) J.nextAt = now + gapMs;
      let p; try { p = Promise.resolve((nd.fetch || nd.wait)()); } catch { p = Promise.resolve(null); }
      p.then(v => { J.val = v; }, () => { J.val = null; }).finally(() => { J.busy = 0; });
      return J;
    }
    let r;
    try { const v = J.val; J.val = undefined; r = J.gen.next(v); } catch (e) { J.done = 1; J.err = String(e?.message || e).slice(0, 80); return J; }
    if (r.done) { J.done = 1; J.out = r.value || null; return J; }
    if (r.value && (r.value.fetch || r.value.wait)) { J.need = r.value; continue; }
    if (clock() - t0 >= budgetMs) return J; // 틱을 막지 않음
  }
}

// ── 저장 · 엔진 고리 ────────────────────────────────────────────────
export const rpLoad = () => { try { const v = load(RP.key, null); return v && typeof v === 'object' ? { res: {}, ...v, res: v.res && typeof v.res === 'object' ? v.res : {} } : { v: 1, at: 0, res: {} }; } catch { return { v: 1, at: 0, res: {} }; } };
export const rpSave = v => { try { save(RP.key, v); } catch { /* 기록만 */ } return v; };
const quiet = () => { try { return srvView() || roWatch(); } catch { return false; } };
// 엔진 틱 뒤 (서버 · 혼자 도는 폰): 하루 한 번 시작 · 한가할 때만 한 조각
export function rpTick(eng, now = Date.now(), { idle = () => true, clock, trades = null } = {}) {
  try {
    if (!eng || quiet()) return null;
    let v = rpLoad();
    if (rpModeOf(eng.cfg) === 'off') { eng._rpJ = null; if (!v.off) { v.off = 1; rpSave(v); } return null; }
    if (v.off) { delete v.off; rpSave(v); }
    let J = eng._rpJ;
    if (!J) {
      if (now - (+v.at || 0) < RP.everyMs || now - (+v.tryAt || 0) < RP.retryMs || !idle()) return null;
      v.tryAt = now; rpSave(v);
      J = eng._rpJ = rpStart({ now, trades: trades || jTrades(), cc: eng.yrCache || null, tf: eng.tfCache || null, api: eng.api || null });
      J.t0 = now;
    }
    if (!J.busy && (!idle() || eng.yrBusy)) return J; // 주문·회의·1년 차트 받는 중엔 쉼
    rpPump(J, { now, ...(clock ? { clock } : {}) });
    if (J.done) {
      eng._rpJ = null; v = rpLoad();
      if (J.out?.res) {
        const old = v.res || {};
        v.res = J.out.res; v.info = J.out.info; v.at = now; v.dur = Math.round((now - (J.t0 || now)) / 1000); delete v.err;
        const ch = RP_FEATS.filter(f => (old[f.key]?.vd || 'unk') !== (v.res[f.key]?.vd || 'unk'));
        if (ch.length) eng.ui?.say?.('SIM', `⏩ 과거 기록 검사 (14일): ${ch.map(f => `${f.ko} ${VD_KO[v.res[f.key]?.vd || 'unk']}`).join(' · ')} → ${ch.some(f => v.res[f.key]?.vd !== 'unk') ? '증명 기준만 조금 바꿈 (실전 증명은 그대로 필요)' : '증명 기준 그대로'}`);
      } else v.err = J.err || '실패';
      rpSave(v);
    }
    return J;
  } catch { return null; }
}
export function rpInstall(eng, opts = {}) {
  if (!eng || eng.__rpOn || typeof eng.tick !== 'function') return false;
  eng.__rpOn = true;
  const t0 = eng.tick;
  eng.tick = async function (...a) { try { return await t0.apply(this, a); } finally { try { rpTick(this, Date.now(), opts); } catch { /* 검사만 */ } } };
  return true;
}

// ── 보여 주기 (폰 · 서버 같은 모양: { at, off, run, res }) ─────────────
export function rpOut(v = rpLoad(), run = false) {
  const res = {};
  for (const f of RP_FEATS) { const r = v.res?.[f.key]; if (r) res[f.key] = { n: +r.n || 0, mean: r3(r.mean), t: r2(r.t), vd: ['good', 'bad'].includes(r.vd) ? r.vd : 'unk', ...(r.why ? { why: String(r.why).slice(0, 40) } : {}) }; }
  return { at: +v.at || 0, ...(v.off ? { off: 1 } : {}), ...(run ? { run: 1 } : {}), ...(v.err ? { err: String(v.err).slice(0, 40) } : {}), res };
}
export function rpIn(x) { try { return x && typeof x === 'object' ? rpOut({ at: +x.at || 0, off: x.off, err: x.err, res: x.res && typeof x.res === 'object' ? x.res : {} }, !!x.run) : null; } catch { return null; } }
export function rpCount(o) {
  const all = [...RP_FEATS.map(f => f.key), ...RP_UNK.map(u => u[0])], vd = k => o?.res?.[k]?.vd || 'unk';
  return { n: all.length, good: all.filter(k => vd(k) === 'good').length, bad: all.filter(k => vd(k) === 'bad').length, unk: all.filter(k => vd(k) === 'unk').length };
}
export function rpLine(o, cfg = {}) {
  if (rpModeOf(cfg) === 'off' || o?.off) return '⏩ 과거 기록 검사: ⚙ 끔';
  if (!(+o?.at > 0)) return `⏩ 과거 기록 검사: ${o?.run ? '도는 중' : '아직 안 함'} (한가할 때 14일치)`;
  const c = rpCount(o);
  return `⏩ 과거 기록 검사: 기능 ${c.n}개 · 좋음 ${c.good} · 나쁨 ${c.bad} · 모름 ${c.unk} (마지막 ${hm(+o.at)})`;
}
const EFF = { good: '실전 그림자 최소 수 반 (실전 증명은 그대로)', bad: '그림자는 그대로 · 실전 증명 t 기준 +0.5', unk: '그대로' };
export function rpHtml(o, cfg = {}) {
  const sg = x => (fin(+x) ? `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(+x)}` : '—');
  const one = f => { const r = o?.res?.[f.key] || {}, vd = r.vd || 'unk'; return `<li><b>${esc(f.ko)}</b> · ${VD_KO[vd]} · ${+r.n || 0}건 · 평균 ${sg(r.mean)}% · t ${sg(r.t)}${r.why ? ` · ${esc(r.why)}` : ''}<br><small class="muted">${esc(f.src)} → ${EFF[vd]}</small></li>`; };
  const unk = RP_UNK.map(([, ko, why]) => `<li><b>${esc(ko)}</b> · 모름 <small class="muted">${esc(why)} → 그대로</small></li>`).join('');
  return `<details class="pr" id="replayline"><summary><b>${esc(rpLine(o, cfg))}</b></summary><ul class="note">${RP_FEATS.map(one).join('')}${unk}</ul><small class="muted">지난 14일 봉으로 다시 걸어 봄 · 비용 0.04%+0.05% 양쪽 · 판단은 그때까지 자료만 · 좋음이어도 실전 그림자 증명(평균 + · t>1)은 꼭 필요</small></details>`;
}
