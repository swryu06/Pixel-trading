// 📈 v228.186 유진 주식 두뇌 3단계: 지표 (셈만 · 조회·저장·타이머 없음 · 주문 없음 · 사고팔 판단 없음)
//  넣는 것: 2단계 1분봉 [[t끝, o, h, l, c, v, …]] + 정규장 { s, e } + ct (이 시각까지 끝난 봉만 씀)
//  약속: ① 끝난 봉만 (t ≤ ct · 뒤의 봉은 안 봄) ② 장을 넘지 않음 (RVOL·갭만 지난 장을 씀) ③ 모르면 지어내지 않고 null
//  돌려줌: { v, st } · st = 'ok' | 'warmup' (봉이 아직 모자람) | 'stale' (봉이 오래됨·입력 이상) | 'gap' (빈 분이 끼어 있음) | 'need_history' (지난 장 기록 모자람)
//  빈 분: 이어진 끝부분(마지막 빈 분 뒤)만으로 셈 · 그게 모자라면 'gap' · VWAP·RVOL·하루 고저는 장 처음부터 빈 분이 없어야 함
//  EMA 는 장마다 새로 (지난 장 값을 안 이어 씀) → 5분 EMA50 은 장 시작 250분 뒤 · 15분 EMA20 은 300분 뒤부터 · 15분 EMA50 은 하루 안에 안 나옴 ('warmup')
const fin = x => typeof x === 'number' && Number.isFinite(x);
const MIN = 60e3;
export const YJI = Object.freeze({ staleMs: 180e3, ema: Object.freeze([9, 20, 50]), rsiN: 14, atrN: 14, macd: Object.freeze([12, 26, 9]), rvolN: 5, rvolMin: 2, volAvgN: 20, hhK: 3 });
export const YJI_ST = Object.freeze(['ok', 'warmup', 'stale', 'gap', 'need_history']);
const res = (v, st, x) => ({ v: st === 'ok' ? v : null, st, ...(x || {}) });
const sessOk = s => !!s && fin(s.s) && fin(s.e) && s.e > s.s;
const BAD = Object.freeze({ st: 'stale', why: 'invalid', all: Object.freeze([]), tail: Object.freeze([]), holes: 0, cut: false, last: 0 });

// 1분봉 고르기: 정규장 안 · 끝난 봉 (t ≤ ct) · 말이 되는 봉만 · 시각 순 · 같은 시각은 하나 · 이어진 끝부분 (tail)
export function yjiPrep(bars, sess, ct, { staleMs = YJI.staleMs } = {}) {
  if (!Array.isArray(bars) || !sessOk(sess) || !fin(ct)) return BAD;
  const lim = Math.min(ct, sess.e), m = new Map();
  for (const b of bars) {
    if (!Array.isArray(b)) continue;
    const [t, o, h, l, c, v] = b;
    if (!fin(t) || t % MIN !== 0 || t - MIN < sess.s || t > lim) continue; // 장 밖 · 아직 안 끝난 봉 → 안 씀
    if (![o, h, l, c].every(x => fin(x) && x > 0) || h < Math.max(o, c, l) || l > Math.min(o, c, h) || !fin(v) || v < 0) continue; // 이상한 봉 = 없는 봉 (빈 분)
    m.set(t, { t, o, h, l, c, v });
  }
  const all = [...m.values()].sort((a, b) => a.t - b.t);
  if (!all.length) return { st: lim - sess.s > staleMs ? 'stale' : 'warmup', all, tail: [], holes: 0, cut: false, last: 0 };
  const last = all[all.length - 1].t;
  let i = all.length - 1; while (i > 0 && all[i].t - all[i - 1].t === MIN) i--;
  const tail = all.slice(i);
  return { st: lim - last > staleMs ? 'stale' : 'ok', all, tail, holes: Math.round((last - sess.s) / MIN) - all.length, cut: tail[0].t - MIN !== sess.s, last };
}
// 5분·15분: 끝난 1분봉으로만 · 정규장 시작에 맞춘 칸 · 다 찬 칸만 (마감에 잘린 칸은 그만큼만) · 칸 끝 ≤ 마지막 1분봉
export function yjiTf(P, m, sess) {
  if (!P || P === BAD || !sessOk(sess) || !(m > 0)) return BAD;
  if (P.st !== 'ok') return { st: P.st, all: [], tail: [], holes: 0, cut: false, last: 0 };
  const W = m * MIN, K = new Map();
  for (const b of P.all) {
    const i = Math.floor((b.t - MIN - sess.s) / W);
    let k = K.get(i);
    if (!k) { const s = sess.s + i * W, t = Math.min(s + W, sess.e); k = { s, t, o: b.o, h: b.h, l: b.l, c: b.c, v: 0, n: 0, exp: Math.round((t - s) / MIN) }; K.set(i, k); }
    k.h = Math.max(k.h, b.h); k.l = Math.min(k.l, b.l); k.c = b.c; k.v += b.v; k.n++; // P.all 은 시각 순 → 첫 봉이 시가 · 마지막 봉이 종가
  }
  let n = 0; // 끝난 칸 수 (칸 끝 ≤ 마지막 1분봉)
  for (let i = 0; ; i++) { const s = sess.s + i * W; if (s >= sess.e || Math.min(s + W, sess.e) > P.last) break; n++; }
  const all = [];
  for (let i = 0; i < n; i++) { const k = K.get(i); if (k && k.n === k.exp) all.push({ ...k, i }); }
  const tail = [];
  for (let i = n - 1; i >= 0; i--) { const k = K.get(i); if (!k || k.n !== k.exp) break; tail.unshift(k); }
  return { st: 'ok', all, tail, holes: n - all.length, cut: tail.length < n, last: tail.length ? tail[tail.length - 1].t : 0 };
}
const need = (P, n) => (P.st !== 'ok' ? P.st : P.tail.length >= n ? 'ok' : P.cut ? 'gap' : 'warmup');

// EMA: 처음 n 개의 평균(SMA)으로 씨앗 · 그 전은 null
export function emaArr(vals, n) {
  const out = new Array(vals.length).fill(null);
  if (!(n >= 1) || vals.length < n) return out;
  let e = 0; for (let i = 0; i < n; i++) e += vals[i];
  e /= n; out[n - 1] = e;
  const k = 2 / (n + 1);
  for (let i = n; i < vals.length; i++) { e = vals[i] * k + e * (1 - k); out[i] = e; }
  return out;
}
export function yjiEma(P, n) {
  const st = need(P, n); if (st !== 'ok') return res(null, st);
  return res(emaArr(P.tail.map(b => b.c), n)[P.tail.length - 1], 'ok');
}
// RSI (와일더): 처음 n 번 변화의 평균 → 그 뒤 (앞 평균×(n−1) + 이번) / n · 내림이 0 이면 100 (오름도 0 이면 50)
export function yjiRsi(P, n = YJI.rsiN) {
  const st = need(P, n + 1); if (st !== 'ok') return res(null, st);
  const c = P.tail.map(b => b.c);
  let g = 0, l = 0;
  for (let i = 1; i <= n; i++) { const d = c[i] - c[i - 1]; if (d > 0) g += d; else l -= d; }
  g /= n; l /= n;
  for (let i = n + 1; i < c.length; i++) { const d = c[i] - c[i - 1]; g = (g * (n - 1) + Math.max(d, 0)) / n; l = (l * (n - 1) + Math.max(-d, 0)) / n; }
  return res(l === 0 ? (g === 0 ? 50 : 100) : 100 - 100 / (1 + g / l), 'ok');
}
// MACD (12, 26, 9): 선 = EMA12 − EMA26 · 신호 = 선의 EMA9 (처음 9개 평균 씨앗) · 막대 = 선 − 신호 · 셋 다 나올 때까지 null (봉 34개)
export function yjiMacd(P, f = YJI.macd[0], s = YJI.macd[1], g = YJI.macd[2]) {
  const st = need(P, s + g - 1); if (st !== 'ok') return res(null, st);
  const c = P.tail.map(b => b.c), ef = emaArr(c, f), es = emaArr(c, s), line = [];
  for (let i = s - 1; i < c.length; i++) line.push(ef[i] - es[i]);
  const macd = line[line.length - 1], sig = emaArr(line, g)[line.length - 1];
  return res({ macd, sig, hist: macd - sig }, 'ok');
}
// ATR (와일더): TR = max(고−저, |고−앞 종가|, |저−앞 종가|) · 장 첫 봉 (빈 분 뒤 첫 봉도) 은 고−저 · 앞 종가는 같은 장 안에서만
export function yjiAtr(P, n = YJI.atrN) {
  const st = need(P, n); if (st !== 'ok') return res(null, st);
  const b = P.tail, tr = b.map((x, i) => (i === 0 ? x.h - x.l : Math.max(x.h - x.l, Math.abs(x.h - b[i - 1].c), Math.abs(x.l - b[i - 1].c))));
  let a = 0; for (let i = 0; i < n; i++) a += tr[i];
  a /= n;
  for (let i = n; i < tr.length; i++) a = (a * (n - 1) + tr[i]) / n;
  return res(a, 'ok');
}
// 장 VWAP: 정규장 시작부터 Σ((고+저+종)/3 × 거래량) / Σ거래량 · 장마다 새로 · 거래량 0 이면 null · 빈 분 있으면 'gap'
//  dist = (마지막 끝난 봉 종가 − VWAP) / VWAP × 100 · val = 거래대금 어림 (Σ 대표값×거래량)
export function yjiVwap(P) {
  if (P.st !== 'ok') return res(null, P.st, { dist: null, val: null, vol: null });
  if (P.cut) return res(null, 'gap', { dist: null, val: null, vol: null });
  let pv = 0, vol = 0;
  for (const b of P.all) { pv += (b.h + b.l + b.c) / 3 * b.v; vol += b.v; }
  if (!(vol > 0)) return res(null, 'warmup', { why: 'no_volume', dist: null, val: 0, vol: 0 });
  const v = pv / vol, px = P.all[P.all.length - 1].c;
  return res(v, 'ok', { dist: (px - v) / v * 100, val: pv, vol });
}
// RVOL: 오늘 장 시작부터 지금 분까지 쌓인 거래량 ÷ 지난 장들의 '장 시작 뒤 같은 분' 까지 쌓인 거래량 평균
//  prior = [{ s, e, tv: [[t끝, 거래량], …] }] (지난 장 · 저장소에 있는 것만) · 가까운 n 장까지 · 쓸 수 있는 장 (그 분까지 빈 분 없음 · 그 분까지 장이 열려 있었음) 이 minN 미만이면 'need_history'
//  늦게 여는 날·반일장: 시계 시각이 아니라 '장 시작 뒤 몇 분째' 로 맞춤
export function yjiRvol(P, sess, prior, { n = YJI.rvolN, minN = YJI.rvolMin } = {}) {
  if (P.st !== 'ok') return res(null, P.st, { n: 0 });
  if (P.cut || !sessOk(sess)) return res(null, 'gap', { n: 0 });
  const k = Math.round((P.last - sess.s) / MIN);
  let cum = 0; for (const b of P.all) cum += b.v;
  const hs = (Array.isArray(prior) ? prior : []).filter(h => sessOk(h) && Array.isArray(h.tv) && h.e <= sess.s).sort((a, b) => b.s - a.s).slice(0, Math.max(0, n));
  const use = [];
  for (const h of hs) {
    if (h.e - h.s < k * MIN) continue; // 그날 장이 더 짧았음 → 같은 분이 없음
    const lim = h.s + k * MIN, seen = new Set();
    let c = 0;
    for (const r of h.tv) { const t = r?.[0], v = r?.[1]; if (fin(t) && fin(v) && v >= 0 && t % MIN === 0 && t > h.s && t <= lim && !seen.has(t)) { seen.add(t); c += v; } }
    if (seen.size !== k) continue; // 그 분까지 빈 분 있음 → 안 씀
    use.push(c);
  }
  if (use.length < Math.max(1, minN)) return res(null, 'need_history', { n: use.length, k });
  const avg = use.reduce((a, b) => a + b, 0) / use.length;
  if (!(avg > 0)) return res(null, 'need_history', { n: use.length, k });
  return res(cum / avg, 'ok', { n: use.length, k, cum, avg });
}
// 마지막 봉 거래량 ÷ 그 앞 n 봉 평균 (마지막 봉은 평균에 안 넣음)
export function yjiVolRatio(P, n = YJI.volAvgN) {
  const st = need(P, n + 1); if (st !== 'ok') return res(null, st);
  const b = P.tail, last = b[b.length - 1].v;
  let a = 0; for (let i = b.length - 1 - n; i < b.length - 1; i++) a += b[i].v;
  a /= n;
  return a > 0 ? res(last / a, 'ok') : res(null, 'warmup', { why: 'no_volume' });
}
// 고점·저점 높이기: 마지막 k 개 끝난 5분봉 (P5 = yjiTf(P, 5, sess)) 에서 고가가 계속 높아짐 (hh) · 저가가 계속 높아짐 (hl)
export function yjiHhHl(P5, k = YJI.hhK) {
  const st = need(P5, Math.max(2, k)); if (st !== 'ok') return res(null, st);
  const b = P5.tail.slice(-Math.max(2, k));
  return res({ hh: b.every((x, i) => i === 0 || x.h > b[i - 1].h), hl: b.every((x, i) => i === 0 || x.l > b[i - 1].l) }, 'ok');
}
// 시초 범위: 장 첫 mins 분의 고가·저가 (그 분이 다 끝나야 · 그 안에 빈 분 있으면 'gap')
export function yjiOpenRange(P, sess, mins) {
  if (P.st !== 'ok') return res(null, P.st);
  if (!sessOk(sess) || !(mins >= 1)) return res(null, 'stale');
  const end = Math.min(sess.s + mins * MIN, sess.e), exp = Math.round((end - sess.s) / MIN);
  if (P.last < end) return res(null, 'warmup');
  const b = P.all.filter(x => x.t <= end);
  if (b.length !== exp) return res(null, 'gap');
  return res({ hi: Math.max(...b.map(x => x.h)), lo: Math.min(...b.map(x => x.l)) }, 'ok');
}
// 하루 고가·저가와 거리 % (마지막 끝난 봉 종가 기준 · dHi ≤ 0 · dLo ≥ 0) · 빈 분 있으면 'gap'
export function yjiDayRange(P) {
  if (P.st !== 'ok') return res(null, P.st);
  if (P.cut) return res(null, 'gap');
  let hi = -Infinity, lo = Infinity;
  for (const b of P.all) { if (b.h > hi) hi = b.h; if (b.l < lo) lo = b.l; }
  const px = P.all[P.all.length - 1].c;
  return res({ hi, lo, dHi: (px - hi) / hi * 100, dLo: (px - lo) / lo * 100 }, 'ok');
}
// 갭 %: (오늘 정규장 첫 봉 시가 − 앞 거래일 종가) / 앞 종가 × 100 · 앞 종가를 모르면 'need_history'
export function yjiGap(P, sess, prevClose) {
  if (P.st === 'stale') return res(null, 'stale');
  if (!fin(prevClose) || !(prevClose > 0)) return res(null, 'need_history');
  if (!P.all.length) return res(null, 'warmup');
  if (!sessOk(sess) || P.all[0].t - MIN !== sess.s) return res(null, 'gap');
  return res((P.all[0].o - prevClose) / prevClose * 100, 'ok');
}
// 시장 방향 (지수 대신 보는 ETF 1분봉 · 읽기만 · 유진은 이 종목을 절대 안 삼): 5분 EMA20 대 EMA50 · 값 대 VWAP
const WORST = ['stale', 'gap', 'warmup', 'need_history', 'ok'];
export function yjiDirection(P, sess) {
  const P5 = yjiTf(P, 5, sess), e20 = yjiEma(P5, 20), e50 = yjiEma(P5, 50), vw = yjiVwap(P);
  const emaSt = WORST.find(s => s === e20.st || s === e50.st) || 'stale';
  const ema = emaSt === 'ok' ? (e20.v > e50.v ? 'up' : e20.v < e50.v ? 'down' : 'flat') : null;
  const vwap = vw.st === 'ok' ? (vw.dist > 0 ? 'above' : vw.dist < 0 ? 'below' : 'at') : null;
  const st = WORST.find(s => s === emaSt || s === vw.st) || 'stale';
  return { v: { ema, vwap }, st, emaSt, vwapSt: vw.st };
}

// 한 종목의 지표 한 벌 (특징 사진) · asOf = 마지막 끝난 1분봉 끝 시각 · px = 그 봉 종가
//  prior = 지난 장들 (RVOL) · prevClose = 앞 거래일 종가 (갭 · 모르면 null)
export function yjiAll({ bars, sess, ct, prior = [], prevClose = null, staleMs = YJI.staleMs } = {}) {
  const P = yjiPrep(bars, sess, ct, { staleMs }), P5 = yjiTf(P, 5, sess), P15 = yjiTf(P, 15, sess);
  const emas = Q => Object.fromEntries(YJI.ema.map(n => [n, yjiEma(Q, n)]));
  const lastB = P.all.length ? P.all[P.all.length - 1] : null;
  return {
    st: P.st, asOf: P.last || null, px: P.st === 'ok' && lastB ? lastB.c : null, n1: P.all.length, tailN: P.tail.length, holes: P.holes, n5: P5.tail.length, n15: P15.tail.length,
    ema1: emas(P), ema5: emas(P5), ema15: emas(P15),
    vwap: yjiVwap(P), rsi: yjiRsi(P), macd: yjiMacd(P), atr: yjiAtr(P),
    rvol: yjiRvol(P, sess, prior), volr: yjiVolRatio(P),
    hhhl: yjiHhHl(P5), or5: yjiOpenRange(P, sess, 5), or15: yjiOpenRange(P, sess, 15), day: yjiDayRange(P), gap: yjiGap(P, sess, prevClose),
  };
}
