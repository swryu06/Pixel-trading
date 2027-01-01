// 🤖 v228.245 유진 ML 자가학습 (기록·검증만 · 실전 매수 규칙 안 바꿈 · AI 0원)
//  ① 유진이 실전으로 산 직후 '산 순간까지의' 값만 저장 (산 뒤 체결·안 끝난 봉은 안 씀)
//  ② 값이 있는 끝난 거래가 50건 늘 때마다 작은 랜덤 포레스트를 다시 배움 → 그 뒤에 산 거래에만 '승률 높음/낮음' 예측을 적음 (배운 거래로는 채점 안 함)
//  ③ 예측이 붙은 거래로 공통 검증(부트스트랩 1,000번 → 유력하면 10,000번 + 앞·뒤 절반) → 통과해도 '승격 검토' 표시만 · 실전은 대표님이 정함
import { load, save, roWatch } from './store.js';
import { dwBars } from './yjdipwait.js';
import { fvIn } from './yjfvg.js';
import { OPT_CONFIG, boot2, luckTx, rng, optTrades, mddOf } from './courtopt.js';

export const ML_CONFIG = Object.freeze({
  every: 50, trees: 60, depth: 3, leaf: 5, tries: 3, cuts: 8,          // 몇 건마다 다시 배움 · 나무 수 · 깊이 · 잎 최소 거래 · 갈래마다 볼 값 수 · 자를 자리 수
  btcPct: 0.2, atrN: 14, rngN: 12, volN: 20, tickMs: 60e3, minTicks: 5, // BTC 1시간 ±0.2% 안이면 횡보 · 변동성 봉 수 · 고저폭 봉 수 · 거래대금 평균 봉 수 · 체결강도 창
  lateMs: 3 * 60e3, minEval: 50, keepMin: 30, minGain: 1, shift: Object.freeze([-0.04, -0.02, 0, 0.02, 0.04]), keep: 600, capTries: 3, bet: Object.freeze([0.7, 1, 1.5]), shuffle: 1000, obMs: 60e3, old: 60, page: 200, vwMin: 3, emMin: 30, // old: 예전 값들이 보는 5분봉 수 · page: 한 번에 받는 봉 수 · vwMin·emMin: VWAP·이평에 필요한 봉 수 · shift: 기준선을 이만큼 올리고 내린 후보 5개 · bet: 승률 예측 낮음·중간·높음 금액 몫 (🎚 기록만) · obMs: 산 순간보다 이만큼 앞선 호가까지만
});
export const ML_LOG = 'yjMlLog', ML_MODEL = 'yjMlModel';
// 저장하는 값 (모르면 null → 배울 때 가운데값)
export const ML_FEATS = Object.freeze([['buy', '체결강도 (산 직전 1분 매수 비율 %)'], ['atr', '변동성 (5분봉 평균 출렁임 %)'], ['rng', '1시간 고저폭 %'], ['vr', '거래대금 비율 (직전 5분봉 ÷ 평소)'], ['bt', 'BTC 추세 (상승 1 · 횡보 0 · 하락 −1)'], ['b1h', 'BTC 1시간 %'], ['fvg', '빈 공간(FVG) 안 여부'], ['h', '산 시각(시)'], ['sl', '손절폭 %'], ['tg', '목표폭 %'], ['ob', '호가창 불균형 (매수 5호가 금액 ÷ 매도 5호가 금액)'], ['vw', '오늘 VWAP 차이 % (산 값이 위면 +)'], ['em', '5·9 EMA 차이 % (5분봉 · 정배열이면 +)']]);
const DAY = 864e5, KST = 9 * 36e5, day0 = t => Math.floor((t + KST) / DAY) * DAY - KST;
const C0 = ML_CONFIG, K = ML_FEATS.map(f => f[0]), B5 = 5 * 60e3, fin = v => v != null && Number.isFinite(+v), arr = v => (Array.isArray(v) ? v : []), obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), r1 = v => Math.round(v * 10) / 10, r3 = v => Math.round(v * 1e3) / 1e3, r4 = v => Math.round(v * 1e4) / 1e4, mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
const ld = (k, d) => { try { return load(k, d); } catch { return d; } };
export const mlLog = () => arr(ld(ML_LOG, [])), mlModel = () => obj(ld(ML_MODEL, null));
export const isYj = v => /^tk:/.test(v || '') || v === 'desk' || v === 'sqzh';

// 📏 v228.248 오늘(한국 0시부터) VWAP 차이 % · 5·9 EMA 차이 % (빗썸 5분봉 · 산 순간까지 끝난 봉만)
//  봉이 0시까지 안 닿으면 비움 (반쪽 VWAP 를 진짜처럼 적지 않음)
export function mlVwap(V, px, at, C = C0) {
  const d = day0(at), T = V.filter(b => b.at >= d); if (!(px > 0) || T.length < C.vwMin || !(V[0].at <= d) || at - V.at(-1).at > 3 * B5) return null;
  let a = 0, v = 0; for (const b of T) { a += (b.h + b.l + b.c) / 3 * b.v; v += b.v; } return v > 0 ? r4((px / (a / v) - 1) * 100) : null;
}
export function mlEma(V, at, C = C0) { if (V.length < C.emMin || at - V.at(-1).at > 3 * B5) return null; const e = n => V.reduce((p, b) => (p == null ? b.c : p + (b.c - p) * 2 / (n + 1)), null); return r4((e(5) / e(9) - 1) * 100); }

// ── ① 산 순간 값 (순수): bars·btc 5분봉 · ticks 체결 · at 산 시각
export function mlFeat({ bars, btc, ticks, px, sl, tg, at, ob }, C = C0) {
  const V = dwBars(bars).filter(b => b.at + B5 <= at), X = V.filter(b => b.at > at - C.old * B5), Z = dwBars(btc).filter(b => b.at + B5 <= at), f = Object.fromEntries(K.map(k => [k, null])), fresh = (A, n) => A.length >= n && at - A.at(-1).at <= 3 * B5;
  const T = arr(ticks).map(k => ({ t: +(k.timestamp ?? k.trade_timestamp), v: +k.trade_price * +k.trade_volume, b: k.ask_bid === 'BID' })).filter(k => k.t <= at && k.t > at - C.tickMs && k.v > 0), s = T.reduce((a, k) => a + k.v, 0);
  if (T.length >= C.minTicks && s > 0) f.buy = Math.round(T.reduce((a, k) => a + (k.b ? k.v : 0), 0) / s * 100);
  if (fresh(X, C.atrN)) f.atr = r3(mean(X.slice(-C.atrN).map(b => (b.h - b.l) / b.c * 100)));
  if (fresh(X, C.rngN)) { const Y = X.slice(-C.rngN), lo = Math.min(...Y.map(b => b.l)); f.rng = r3((Math.max(...Y.map(b => b.h)) / lo - 1) * 100); }
  if (fresh(X, C.volN + 1)) { const a = mean(X.slice(-C.volN - 1, -1).map(b => b.v * b.c)); if (a > 0) f.vr = r3(X.at(-1).v * X.at(-1).c / a); }
  if (fresh(Z, 13)) { const d = (Z.at(-1).c / Z.at(-13).c - 1) * 100; f.b1h = r3(d); f.bt = d >= C.btcPct ? 1 : d <= -C.btcPct ? -1 : 0; }
  if (fresh(X, 3) && px > 0) f.fvg = fvIn(X, px);
  f.vw = mlVwap(V, px, at, C); f.em = mlEma(V, at, C);
  f.h = new Date(at + 9 * 3600e3).getUTCHours(); if (fin(sl)) f.sl = r3(+sl); if (fin(tg)) f.tg = r3(+tg); if (fin(ob)) f.ob = +ob;
  return f;
}

// ── ② 작은 랜덤 포레스트 (지니 · 부트스트랩 · 나무마다 일부 값만) · 마디 [값 번호, 자를 곳, 왼쪽, 오른쪽] | 잎 = 이길 확률
const mid = a => { const s = a.filter(fin).map(Number).sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
const vec = (f, med) => K.map((k, i) => (fin(f?.[k]) ? +f[k] : med[i]));
export function rfFit(F, y, C = C0, seed = 1) {
  const med = K.map(k => mid(F.map(f => f?.[k]))), X = F.map(f => vec(f, med)), rnd = rng(seed), n = y.length, all = mean(y), trees = [];
  const grow = (ix, d) => {
    const s = ix.reduce((a, i) => a + y[i], 0), p = s / ix.length, leaf = r3((s + all * 2) / (ix.length + 2)); if (d >= C.depth || ix.length < C.leaf * 2 || p === 0 || p === 1) return leaf; // 잎은 전체 승률 쪽으로 조금 당김
    let best = null; const gini = (a, m) => m ? 2 * a / m * (1 - a / m) * m : 0, g0 = gini(s, ix.length);
    for (let t = 0; t < C.tries; t++) {
      const k = Math.floor(rnd() * K.length), vs = [...new Set(ix.map(i => X[i][k]))].sort((a, b) => a - b); if (vs.length < 2) continue;
      for (let c = 0; c < Math.min(C.cuts, vs.length - 1); c++) {
        const q = vs.length - 1 <= C.cuts ? c : Math.floor((c + 1) / (C.cuts + 1) * (vs.length - 1)), cut = (vs[q] + vs[q + 1]) / 2; let a = 0, m = 0; for (const i of ix) if (X[i][k] <= cut) { m++; a += y[i]; }
        if (m < C.leaf || ix.length - m < C.leaf) continue; const g = g0 - gini(a, m) - gini(s - a, ix.length - m); if (g > 1e-9 && (!best || g > best.g)) best = { g, k, cut };
      }
    }
    return best ? [best.k, +best.cut.toPrecision(5), grow(ix.filter(i => X[i][best.k] <= best.cut), d + 1), grow(ix.filter(i => X[i][best.k] > best.cut), d + 1)] : leaf;
  };
  for (let t = 0; t < C.trees; t++) trees.push(grow(Array.from({ length: n }, () => Math.floor(rnd() * n)), 0));
  return { med, trees };
}
export function rfProb(M, f) { if (!M?.trees?.length) return null; const x = vec(f, M.med), go = t => (Array.isArray(t) ? go(x[t[0]] <= t[1] ? t[2] : t[3]) : t); return r3(mean(M.trees.map(go))); }

// 기록 줄: [보유 id, 코인, 산 시각, 값들, 예측(0~1)|null, 모델 번호, 배울 때의 기준선, 금액 몫 0.7·1·1.5 (기록만), 바로 앞 모델의 예측, 배울 때까지의 평균 승률]
export function mlJoin(L, trades) { const by = new Map(optTrades(trades).map(t => [t.id, t])); return arr(L).filter(r => Array.isArray(r) && by.has(r[0])).map(r => ({ id: r[0], a: r[2], f: r[3], p: r[4], v: r[5], cut: r[6], k: r[7], pp: r[8], b: r[9], d: by.get(r[0]).d, c: by.get(r[0]).c })).sort((x, y) => x.a - y.a); }
export const mlNew = (J, M) => J.filter(r => r.c > (+M.at || 0)).length; // 마지막으로 배운 뒤 끝난 거래
export function mlTrain(J, M, now = Date.now(), C = C0) {
  const n = J.length, v = (+M.v || 0) + 1; if (mlNew(J, M) < C.every) return null; const T = J, y = T.map(r => (r.d > 0 ? 1 : 0)); if (!y.includes(0) || !y.includes(1)) return null;
  const m = rfFit(T.map(r => r.f), y, C, v); const ps = T.map(r => rfProb(m, r.f)).sort((a, b) => a - b); return { v, n, at: now, cut: mid(ps), q1: ps[Math.floor(n / 3)], q2: ps[Math.floor(n * 2 / 3)], base: r3(mean(y)), ...m };
}

// ── 🎯 v228.247 Brier 점수: (예측 확률 − 실제 승1·패0)² 평균 · 낮을수록 정확 · delta = 기준선(살 때까지의 평균 승률로만 찍기) − ML → +면 평균보다 잘 맞힘
const won1 = r => (r.d > 0 ? 1 : 0);
export function mlBrier(X) { const Z = X.filter(r => fin(r.p) && fin(r.b)); if (!Z.length) return null; const b = mean(Z.map(r => (r.p - won1(r)) ** 2)), b0 = mean(Z.map(r => (r.b - won1(r)) ** 2)); return { n: Z.length, b: r4(b), b0: r4(b0), d: r4(b0 - b) }; }
// 🧾 버전별 성적표 (커밋 로그처럼 한 버전 한 줄): { v, at, t 배운 건수, n 그 뒤 채점한 거래, win·per '승률 높음'으로 본 거래의 승률·1만원당, d delta, pd 같은 거래를 앞 버전이 맞혔다면 delta }
export function mlHist(H, J, N = null, keep = 20) {
  const L = arr(H).filter(h => h?.v > 0); if (N) L.push({ v: N.v, at: N.at, t: N.n, n: 0 });
  return L.map(h => { const X = J.filter(r => r.v === h.v && fin(r.p)); if (!X.length || X.length < (h.n || 0)) return h; // 오래된 거래가 기록에서 빠졌으면 적어 둔 줄 그대로
    const hi = X.filter(r => r.p >= r.cut), old = mlBrier(X.filter(r => fin(r.pp)).map(r => ({ ...r, p: r.pp }))); return { ...h, n: X.length, hn: hi.length, win: hi.length ? r3(hi.filter(won1).length / hi.length) : null, per: hi.length ? r1(mean(hi.map(r => r.d)) * 100) : null, d: mlBrier(X)?.d ?? null, pd: old?.d ?? null }; }).slice(-keep);
}
const sg = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}원`, sd = v => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(3)}` : '—');
export const mlLine = h => (h.n ? `v${h.v} · ${h.n}건 · 승률 ${h.win == null ? '—' : Math.round(h.win * 100) + '%'} · 1만원당 ${h.per == null ? '—' : sg(h.per)} · delta ${sd(h.d)}${fin(h.pd) ? ` (같은 거래를 v${h.v - 1}이 봤다면 ${sd(h.pd)})` : ''}` : `v${h.v} · ${h.t}건으로 배움 · 채점할 거래 모으는 중`);

// ── ③ 예측 붙은 거래 채점 + 공통 검증: '예측이 기준선보다 낮은 거래를 안 샀다면' 후보 5개 중 운이 아닌 게 있나
const st = X => ({ n: X.length, win: X.length ? r3(X.filter(r => r.d > 0).length / X.length) : 0, per: r1(mean(X.map(r => r.d)) * 100) });
export async function mlEval(J, C = C0, O = OPT_CONFIG, pause = () => null) {
  const P = J.filter(r => fin(r.p)), hi = P.filter(r => r.p >= r.cut), lo = P.filter(r => r.p < r.cut), out = { n: P.length, all: st(P), hi: st(hi), lo: st(lo), br: mlBrier(P) }; if (P.length < C.minEval) return out;
  const W = P.filter(r => fin(r.b)).map(r => (r.b - won1(r)) ** 2 - (r.p - won1(r)) ** 2); if (out.br && W.length >= C.minEval) { const B = await boot2(W.length, 1, (ix, o) => { let a = 0; for (const i of ix) a += W[i]; o[0] = a / ix.length; }, O, pause); out.br.p = r4(B.p(0)); out.br.two = B.two(0); }
  // 후보마다 기준선은 그 모델의 기준선에서 일정하게 올리고 내림 (뒤 거래를 미리 보지 않게)
  return { ...out, j: await cutJudge(P, C.shift.map(q => P.map(r => (r.p >= r.cut + q ? 1 : 0))), C, O, pause) };
}
// 공통 판결: '이 조건에 맞는 거래만 샀다면'(Q: 조건마다 거래별 1·0) 중 1등이 운이 아닌가
async function cutJudge(P, Q, C, O, pause) {
  const n = P.length, gain = (ix, w) => { let a = 0, s = 0, b = 0; for (const i of ix) { a += P[i].d; if (w[i]) { s += P[i].d; b++; } } return b ? s / b - a / ix.length : 0; };
  const B = await boot2(n, Q.length, (ix, o) => { for (let k = 0; k < Q.length; k++) o[k] = gain(ix, Q[k]); }, O, pause), k = [...B.g.keys()].sort((a, b) => B.g[b] - B.g[a])[0], h = n >> 1, all = P.map((_, i) => i), d1 = gain(all.slice(0, h), Q[k]) * 100, d2 = gain(all.slice(h), Q[k]) * 100, keep = r1(mean(Q[k]) * 100), g = B.g[k] * 100, p = B.p(k);
  const no = [g < C.minGain ? `나아진 게 1만원당 ${r1(g)}원뿐` : '', p > O.pMax ? luckTx(p, B.two(k)) : '', !(d1 > 0) ? '앞 절반에서 더 나쁨' : '', !(d2 > 0) ? '뒤 절반에서 더 나쁨' : '', keep < C.keepMin ? `매매수 ${keep}%만 남음` : ''].filter(Boolean);
  return { gain: r1(g), p: r4(p), two: B.two(k), d1: r1(d1), d2: r1(d2), keep, no, ok: no.length ? 0 : 1 };
}
// 📏 v228.248 실험칸: 유진이 실제로 산 거래를 '정배열(5EMA > 9EMA) + VWAP 위'였나로 나눠 봄 (따로 사는 신호 아님 · 기록만)
export async function mlTrend(J, C = C0, O = OPT_CONFIG, pause = () => null) {
  const P = J.filter(r => fin(r.f?.vw) && fin(r.f?.em)), on = r => (r.f.em > 0 && r.f.vw > 0 ? 1 : 0), w = P.map(on), out = { n: P.length, all: st(P), on: st(P.filter(on)), off: st(P.filter(r => !on(r))) };
  return P.length < C.minEval || !out.on.n || !out.off.n ? out : { ...out, j: await cutJudge(P, [w], C, O, pause) };
}

// ── 🎚 v228.246 승률 예측에 따른 차등 금액 (연습: 같은 거래를 70·100·150% 로 샀다면 · 진짜 금액은 안 바꿈)
//  몫은 산 순간에 정해서 적어 둠 (나중에 안 고침) · 판결: 같은 몫을 아무 거래에나 섞어 붙인 1,000번보다 나은가 + 앞·뒤 절반 + 최대 낙폭
export const mlTier = (M, p, C = C0) => (p == null || M?.q1 == null || M?.q2 == null ? null : p < M.q1 ? C.bet[0] : p < M.q2 ? C.bet[1] : C.bet[2]);
export function mlBet(J, C = C0, O = OPT_CONFIG) {
  const Z = J.filter(r => fin(r.k) && r.k > 0), per = (X, w) => { let a = 0, b = 0; X.forEach((r, i) => { const k = w ? w[i] : r.k; a += k * r.d; b += k; }); return b ? a / b * 100 : 0; }, one = X => X.map(() => 1), sumUp = w => { const D = Z.map((r, i) => w[i] * r.d); return { tot: Math.round(D.reduce((s, x) => s + x, 0) * 100), per: r1(per(Z, w)), mdd: Math.round(mddOf(D) * 100) }; }, ks = Z.map(r => r.k);
  const out = { n: Z.length, flat: sumUp(one(Z)), bet: sumUp(ks), by: C.bet.map(k => { const X = Z.filter(r => r.k === k); return [k, X.length, X.length ? r3(X.filter(r => r.d > 0).length / X.length) : null, X.length ? r1(mean(X.map(r => r.d)) * 100) : null]; }) }; if (Z.length < C.minEval) return out;
  const g = per(Z, ks), mix = (N, seed) => { const rnd = rng(seed); let c = 0; for (let b = 0; b < N; b++) { const w = [...ks]; for (let i = w.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [w[i], w[j]] = [w[j], w[i]]; } if (per(Z, w) >= g - 1e-9) c++; } return (c + 1) / (N + 1); }, p1 = mix(C.shuffle, O.seed + 2), two = p1 <= O.near && O.boot2 > C.shuffle ? 1 : 0;
  const h = Z.length >> 1, half = X => per(X) - per(X, one(X)), d1 = half(Z.slice(0, h)), d2 = half(Z.slice(h)), p = two ? mix(O.boot2, O.seed + 102) : p1, gain = g - per(Z, one(Z)), no = [gain < C.minGain ? `나아진 게 1만원당 ${r1(gain)}원뿐` : '', p > O.pMax ? luckTx(p, two) : '', !(d1 > 0) ? '앞 절반에서 더 나쁨' : '', !(d2 > 0) ? '뒤 절반에서 더 나쁨' : '', out.bet.mdd > out.flat.mdd ? '최대 낙폭이 커짐' : '', out.bet.tot < 0 ? '그래도 합계가 손해' : ''].filter(Boolean);
  return { ...out, j: { p: r4(p), two, gain: r1(gain), no, ok: no.length ? 0 : 1 } };
}

// ── 📖 v228.246 호가창 불균형: 주문 바로 앞에 이미 읽는 호가 응답을 곁에서 적어 둠 (요청을 늘리지 않음 · 답은 그대로 돌려줌)
export const obRatio = (u, n = 5) => { let b = 0, a = 0; for (const x of arr(u).slice(0, n)) { b += (+x?.bid_price || 0) * (+x?.bid_size || 0); a += (+x?.ask_price || 0) * (+x?.ask_size || 0); } return b > 0 && a > 0 ? r3(b / a) : null; };
const OB = new Map();
export function obNote(r, at = Date.now()) { for (const o of arr(r)) { const v = o?.market ? obRatio(o.orderbook_units) : null; if (v != null) OB.set(o.market, [...(OB.get(o.market) || []), [at, v]].slice(-30)); } }
export const obAt = (m, at, C = C0) => (OB.get(m) || []).filter(x => x[0] <= at && at - x[0] <= C.obMs).at(-1)?.[1] ?? null; // 산 순간까지의 마지막 호가만
export function obWrap(api) {
  const f = api?.orderbook; if (typeof f !== 'function' || f.__mlOb) return false;
  api.orderbook = Object.assign(function (...a) { const r = f.apply(this, a); try { r?.then?.(x => { try { obNote(x); } catch { /* 기록만 */ } }, () => {}); } catch { /* 기록만 */ } return r; }, { __mlOb: 1 }); return true;
}

// 오늘 0시까지 5분봉 (한 번에 200개 · 16:40 이후 산 것만 한 번 더) · 두 번째가 안 되면 있는 것만 (VWAP 만 비움)
const kstTo = t => new Date(t + KST).toISOString().slice(0, 19) + '+09:00';
async function dayBars(api, m, at, C) {
  const A = await api.candles(m, 5, C.page), a = Math.min(...dwBars(A).map(b => b.at)); if (!(a > day0(at))) return A;
  try { const by = new Map(dwBars(await api.candles(m, 5, C.page, kstTo(a))).filter(b => b.at < a).map(b => [b.at, b])); return [...by.values(), ...dwBars(A)]; } catch { return A; }
}

// ── 10초마다: 새 유진 보유 값 저장 → 다시 배우기 → 채점
const off = e => roWatch() || !!e?.roOn, nap = () => new Promise(r => setTimeout(r, 0));
export async function mlTick(eng, trades, now = Date.now(), C = C0) {
  if (off(eng) || !eng?.api?.candles || eng.cfg?.mode !== 'live') return ''; obWrap(eng.api); const S = (eng.__ml ||= { bad: {}, sig: '' }); if (S.busy) return ''; S.busy = true;
  try {
    const L = mlLog(), has = new Set(L.map(r => r[0])), pos = arr(eng.st?.positions).find(p => p?.id && isYj(p.via) && !has.has(p.id) && p.entry > 0 && p.openedAt > 0 && now - p.openedAt <= C.lateMs && (S.bad[p.id] || 0) < C.capTries);
    if (pos) {
      const at = pos.openedAt, get = async f => { try { return await f(); } catch { return null; } }, [bars, btc, ticks] = await Promise.all([get(() => dayBars(eng.api, pos.market, at, C)), get(() => eng.api.candles('KRW-BTC', 5, 20)), get(() => eng.api.ticks(pos.market, 200))]);
      if (!bars || !btc) { S.bad[pos.id] = (S.bad[pos.id] || 0) + 1; return 'retry'; } if (off(eng)) return '';
      const i0 = pos.initStop || pos.stop, f = mlFeat({ bars, btc, ticks, px: pos.entry, sl: i0 > 0 ? (1 - i0 / pos.entry) * 100 : null, tg: pos.target > 0 ? (pos.target / pos.entry - 1) * 100 : null, at, ob: obAt(pos.market, at, C) }, C), M = mlModel(), p = rfProb(M, f);
      save(ML_LOG, [...mlLog().filter(r => r[0] !== pos.id), [pos.id, pos.market, at, f, p, p == null ? 0 : M.v, p == null ? null : M.cut, mlTier(M, p, C), M.prev ? rfProb(M.prev, f) : null, M.base ?? null]].slice(-C.keep)); return 'row';
    }
    const J = mlJoin(L, trades()), sig = `${L.length}|${J.length}|${J.at(-1)?.id || ''}`; if (sig === S.sig) return ''; const M = mlModel(), N = mlTrain(J, M, now, C), res = { ...(await mlEval(J, C, OPT_CONFIG, nap)), z: mlBet(J, C), t: await mlTrend(J, C, OPT_CONFIG, nap) }; if (off(eng)) return '';
    const hist = mlHist(M.hist, J, N); save(ML_MODEL, { ...(N || M), ...(N && M.trees ? { prev: { v: M.v, med: M.med, trees: M.trees } } : {}), hist, rows: L.length, done: J.length, fresh: mlNew(J, N || M), res }); S.sig = sig; if (N) try { eng.log?.(`🤖 유진 ML v${N.v} 배움 (${N.n}건)${hist.at(-2) ? ` · 지난 모델 ${mlLine(hist.at(-2))}` : ''} · 기록만`); } catch { /* 말만 */ } return N ? 'train' : 'eval';
  } finally { S.busy = false; }
}
export function mlInstall(eng, { on = () => true, trades = () => [], setI = setInterval } = {}) {
  if (!eng || eng.__mlOn) return false; eng.__mlOn = true; obWrap(eng.api); const t = setI(() => { if (on()) mlTick(eng, trades).catch(() => {}); }, 10e3); t?.unref?.(); return true;
}

// ── 화면 (⚖ 탭)
const cls = v => (v > 0.05 ? 'zup' : v < -0.05 ? 'zdn' : '');
export function mlHtml(esc = s => String(s), M = mlModel(), C = C0) {
  try {
    const n = +M.done || 0, left = Math.max(0, C.every - (+M.fresh || 0)), r = M.res, tr = (k, x) => `<tr><td>${k}</td><td>${x.n}번</td><td>${x.n ? `${Math.round(x.win * 100)}%` : '—'}</td><td class="${cls(x.per)}">${x.n ? sg(x.per) : '—'}</td></tr>`;
    return `<div class="zc ml"><h3>🤖 유진 ML 자가학습 <small>기록만</small></h3><p class="note">값을 저장한 매수 ${+M.rows || 0}건 · 끝난 거래 ${n}건 · ${M.v ? `${M.v}번 배움 · 다음 학습까지 ${left}건` : `첫 학습까지 ${left}건`}</p>`
      + (r?.n ? `<table class="zt"><tr><th>예측 붙은 거래</th><th>횟수</th><th>승률</th><th>1만원당</th></tr>${tr('지금 규칙 전체', r.all)}${tr('ML 승률 높음', r.hi)}${tr('ML 승률 낮음', r.lo)}</table>` : '')
      + (r?.j ? `<p class="cl"><b>판사</b> ${r.j.ok ? `✅ 통과 · 승격을 검토할 만해요 (1만원당 ${sg(r.j.gain)}, 매매수 ${r.j.keep}%). 실전은 아직 그대로예요.` : `❌ 기각 · ${esc(r.j.no.join(' · '))}`}</p>` : M.v ? `<p class="note">예측 붙은 거래가 ${C.minEval}건 모이면 운인지 실력인지 판결해요.</p>` : '')
      + (r?.br ? `<p class="cl"><b>Brier</b> ML ${r.br.b.toFixed(3)} · 평균 승률로만 ${r.br.b0.toFixed(3)} · delta <b class="${r.br.d > 0 ? 'zup' : r.br.d < 0 ? 'zdn' : ''}">${sd(r.br.d)}</b> ${r.br.p == null ? `(${r.br.n}건 · ${C.minEval}건부터 판단)` : r.br.d > 0 && r.br.p <= OPT_CONFIG.pMax ? '✅ 평균보다 잘 맞힘' : r.br.d > 0 ? luckTx(r.br.p, r.br.two) : '❌ 평균보다 못 맞힘'}</p><p class="note">Brier는 낮을수록 정확해요. 동전 던지기는 0.250이에요.</p>` : '')
      + (arr(M.hist).length ? `<details data-k="mlh"><summary>버전별 성적표 ${M.hist.length}개</summary>${[...M.hist].reverse().map(h => `<p class="note">${esc(mlLine(h))}</p>`).join('')}<p class="note">승률과 1만원당은 그 버전이 '승률 높음'으로 본 거래예요.</p></details>` : '')
      + `<details data-k="mlf"><summary>저장하는 값 ${ML_FEATS.length}개</summary>${ML_FEATS.map(f => `<p class="note">${esc(f[1])}</p>`).join('')}</details></div>`;
  } catch { return ''; }
}
