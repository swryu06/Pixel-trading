// 📐 점수 공식 자동 학습 (AI 0원)
//  회의 점수판(TEAM 기록)마다 직원별 원래 점수(parts)·차트 점수(Q)·시완 장면(KNN)과,
//  1시간 뒤 "우리 매도 규칙대로 팔았으면"(손절·목표·20분 점검·60분 정리, 비용 뺌) 수익(xr)을 모아
//  같은 회의 후보끼리 비교(시장 전체 흐름 빼기)해서 누구 점수가 실제로 맞았는지 회귀로 찾음.
//  예전 70%로 배우고 최근 30%로 시험해서, 지금 공식보다 확실히 나을 때만 씀. 쓸 때도 건수/(건수+200)만큼만 섞음
import { preds, agentStats } from './journal.js';

export const LEARN = { minN: 120, last: 800, ridge: 1, k: 200, margin: 0.03, minR: 0.05, wMax: 2, split: 0.7 };
export const KEYS = ['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE', 'Q', 'KNN'];
const BASE_W = { Q: 0.5, KNN: 0 }; // 지금 공식: 차트 점수 ×0.5, 시완 장면은 안 씀
export const W_FLOOR = 0.5; // 직원 의견은 학습해도 ×0.5 아래로 안 내림 (빼지 않음)

const mean = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
export function corr(xs, ys) {
  if (xs.length < 5) return null;
  const mx = mean(xs), my = mean(ys); let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < xs.length; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
  return sxx && syy ? +(sxy / Math.sqrt(sxx * syy)).toFixed(3) : null;
}
const featOf = p => KEYS.map(k => k === 'KNN' ? (Number.isFinite(p.knn) ? p.knn : 0) : +(p.parts?.[k] || 0));

// 같은 회의(같은 시각) 후보 2개 이상인 것만 · 회의 안 평균을 빼서 시장 흐름 제거
export function learnRows(list = preds()) {
  const ps = list.filter(p => p.src === 'TEAM' && p.parts && Number.isFinite(p.xr) && Number.isFinite(p.total)).slice(-LEARN.last);
  const g = new Map();
  for (const p of ps) { if (!g.has(p.at)) g.set(p.at, []); g.get(p.at).push(p); }
  const groups = [];
  for (const [at, arr] of g) {
    if (arr.length < 2) continue;
    const X = arr.map(featOf), mX = KEYS.map((_, j) => mean(X.map(r => r[j]))), my = mean(arr.map(p => p.xr)), mt = mean(arr.map(p => p.total));
    groups.push({ at, rows: arr.map((p, i) => ({ x: X[i].map((v, j) => v - mX[j]), y: p.xr - my, old: p.total - mt })) });
  }
  return groups;
}
// 능선 회귀 (작은 연립방정식, 가우스 소거)
export function ridge(rows, lam = LEARN.ridge) {
  const d = KEYS.length, A = Array.from({ length: d }, (_, i) => Array.from({ length: d }, (_, j) => (i === j ? lam : 0))), b = new Array(d).fill(0);
  for (const r of rows) for (let i = 0; i < d; i++) { b[i] += r.x[i] * r.y; for (let j = 0; j < d; j++) A[i][j] += r.x[i] * r.x[j]; }
  for (let c = 0; c < d; c++) {
    let p = c; for (let r = c + 1; r < d; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
    if (Math.abs(A[c][c]) < 1e-12) continue;
    for (let r = 0; r < d; r++) { if (r === c) continue; const f = A[r][c] / A[c][c]; for (let k = c; k < d; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; }
  }
  return b.map((v, i) => (Math.abs(A[i][i]) < 1e-12 ? 0 : v / A[i][i]));
}
const dot = (w, x) => w.reduce((s, v, i) => s + v * x[i], 0);
const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(v => (v - m) ** 2))); };

let memo = { at: 0, v: null };
export function learnWeights(list = null, now = Date.now()) {
  if (!list && memo.v && now - memo.at < 10 * 60e3) return memo.v;
  const groups = learnRows(list || preds()), all = groups.flatMap(g => g.rows), n = all.length;
  const cut = Math.floor(groups.length * LEARN.split), tr = groups.slice(0, cut).flatMap(g => g.rows), te = groups.slice(cut).flatMap(g => g.rows);
  const v = { n, groups: groups.length, apply: false, w: null, rOld: null, rNew: null, why: '' };
  if (n < LEARN.minN || te.length < 20) { v.why = `같은 회의 후보 비교 ${n}/${LEARN.minN}건 (쌓이면 학습)`; return list ? v : (memo = { at: now, v }).v; }
  const bt = ridge(tr);
  v.rOld = corr(te.map(r => r.old), te.map(r => r.y));
  v.rNew = corr(te.map(r => dot(bt, r.x)), te.map(r => r.y));
  v.apply = v.rNew != null && v.rNew >= LEARN.minR && v.rNew > (v.rOld ?? 0) + LEARN.margin;
  // 전체로 다시 배워 점수 크기를 지금 공식과 맞춤 (기준 점수가 그대로 통하게) · 음수는 0 (직원은 섞은 뒤 ×0.5 아래로 안 내림)
  const b = ridge(all), pred = all.map(r => dot(b, r.x)), c = sd(pred) > 0 ? sd(all.map(r => r.old)) / sd(pred) : 0;
  const mix = +(n / (n + LEARN.k)).toFixed(2);
  v.learned = Object.fromEntries(KEYS.map((k, i) => [k, +Math.max(0, Math.min(LEARN.wMax, b[i] * c)).toFixed(2)]));
  v.mix = mix;
  v.why = v.apply ? `✓ 최근 ${te.length}건 시험: 학습 공식 상관 ${v.rNew} > 지금 공식 ${v.rOld ?? '—'} → ${Math.round(mix * 100)}% 섞어 씀`
    : `학습 공식 상관 ${v.rNew ?? '—'} · 지금 공식 ${v.rOld ?? '—'} (최근 ${te.length}건 시험) → 확실히 낫지 않아 지금 공식 유지`;
  if (!list) memo = { at: now, v };
  return v;
}
export function _resetLearn() { memo = { at: 0, v: null }; }

// 회의에 넘길 가중치: 직원 성적표 가중치(agentStats) + Q·KNN. 학습이 통과했으면 섞음
export function teamWeights(cfg = {}, ag = agentStats(), L = learnWeights()) {
  const out = { ...ag, Q: { n: 8, w: BASE_W.Q }, KNN: { n: 8, w: BASE_W.KNN } };
  if (cfg.scoreLearn === false || !L.apply) return out;
  for (const k of KEYS) {
    const old = k in BASE_W ? BASE_W[k] : (ag[k]?.n >= 8 ? ag[k].w : 1);
    out[k] = { ...(out[k] || {}), n: Math.max(8, out[k]?.n || 0), w: +Math.max(k in BASE_W ? 0 : W_FLOOR, (1 - L.mix) * old + L.mix * L.learned[k]).toFixed(2), learned: L.learned[k] };
  }
  return out;
}

// 성적표: 점수대별 "규칙대로 팔았으면" 수익 · 같은 회의 안 상관
export function xrBands(list = preds()) {
  const ps = list.filter(p => p.src === 'TEAM' && Number.isFinite(p.xr) && Number.isFinite(p.total) && Number.isFinite(p.need)).slice(-LEARN.last);
  const row = a => ({ n: a.length, avg: a.length ? +mean(a.map(p => p.xr)).toFixed(2) : null, win: a.length ? Math.round(a.filter(p => p.xr > 0).length / a.length * 100) : null });
  const groups = learnRows(list);
  const all = groups.flatMap(g => g.rows);
  return { n: ps.length, weak: row(ps.filter(p => p.total < p.need)), pass: row(ps.filter(p => p.total >= p.need && p.total < p.need + 1.5)), strong: row(ps.filter(p => p.total >= p.need + 1.5)),
    rIn: corr(all.map(r => r.old), all.map(r => r.y)), pairs: all.length };
}

// 🔍 출구 규칙 진단: 규칙대로 팔았으면(xr) 어디서 팔렸나(xw)별로 · 같은 후보를 그냥 1시간 들고 있었으면(xh)과 비교
export const XW_KO = { stop: '처음 손절선', gap: '봉 시작부터 손절 아래', be: '본전으로 올린 손절선', check: '20분 점검 정리', trail: '점검 뒤 추적 손절', target: '목표가', time: '60분 끝' };
export function xrWhy(list = preds(), last = LEARN.last) {
  const ps = list.filter(p => p.src === 'TEAM' && Number.isFinite(p.xr) && p.xw).slice(-last);
  const avg = (a, k) => { const v = a.map(p => p[k]).filter(Number.isFinite); return v.length ? +mean(v).toFixed(2) : null; };
  const rows = Object.keys(XW_KO).map(k => { const a = ps.filter(p => p.xw === k); return { k, n: a.length, rule: avg(a, 'xr'), hold: avg(a, 'xh'), min: a.length ? Math.round(mean(a.map(p => p.xm || 0))) : null }; }).filter(r => r.n);
  const rule = avg(ps, 'xr'), hold = avg(ps, 'xh'), x0 = avg(ps, 'x0');
  const early = ps.filter(p => ['stop', 'gap', 'check', 'be'].includes(p.xw) && Number.isFinite(p.xh));
  const cut = early.length ? Math.round(early.filter(p => p.xh > p.xr).length / early.length * 100) : null; // 일찍 판 것 중 들고 있었으면 나았던 비율
  const verdict = ps.length < 20 ? 'few' : hold != null && rule != null && hold - rule > 0.15 ? 'rules' : 'ok';
  return { n: ps.length, rows, rule, hold, x0, cut, earlyN: early.length, verdict };
}

// ⭐ 고득점 매수 매도 방식 자동 선택: 고득점 후보(기준 +1.5 이상)마다 계산해 둔 4가지 방식(xv)의 평균을 비교해서
//  STYLE.minN건 이상 쌓였고 기본보다 STYLE.margin%p 넘게 나은 방식이 있으면 그걸 씀. 아니면 기본
export const STYLE = { minN: 30, last: 200, margin: 0.05 };
export function strongExit(list = preds(), { noTrail = false } = {}) {
  const x = list.filter(p => p.src === 'TEAM' && p.xv && typeof p.xv === 'object').slice(-STYLE.last);
  const keys = ['base', 'long', 'trail', 'loose'];
  const avg = Object.fromEntries(keys.map(k => [k, x.length ? +mean(x.map(p => p.xv[k] ?? 0)).toFixed(3) : null]));
  const win = Object.fromEntries(keys.map(k => [k, x.length ? Math.round(x.filter(p => (p.xv[k] ?? 0) > 0).length / x.length * 100) : null]));
  let pick = 'base';
  if (x.length >= STYLE.minN) for (const k of keys.slice(1)) if (!(noTrail && k === 'trail') && avg[k] > avg[pick] && avg[k] >= avg.base + STYLE.margin) pick = k;
  return { n: x.length, avg, win, pick, ready: x.length >= STYLE.minN };
}

// 🤝 직원 의견 일치도: 점수판에서 직원(민재·재윤·기찬·헌재·영민·하준)이 합계와 같은 방향인 비율.
//  합계가 같아도 한두 명만 크게 좋아하는 것과 다 같이 좋아하는 건 다름 → 일치도 구간별로 "규칙대로 팔았으면"(xr, 비용 뺌)을 모아
//  기록상 지는 구간(30건 이상, 평균 마이너스, 전체보다 0.1%p 넘게 나쁨)이면 그 구간 후보는 크기 절반
export const AGREE = { bands: [[0, 60], [60, 80], [80, 101]], minN: 30, worse: 0.1, mult: 0.5, last: 400, minVotes: 3, min: 0.5 };
const AG_KEYS = ['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'];
export function agreeOf(parts) {
  if (!parts) return null;
  const vs = AG_KEYS.map(k => +parts[k]).filter(v => Number.isFinite(v) && Math.abs(v) >= AGREE.min);
  if (vs.length < AGREE.minVotes) return null;
  const tot = vs.reduce((s, v) => s + v, 0);
  return tot ? Math.round(vs.filter(v => Math.sign(v) === Math.sign(tot)).length / vs.length * 100) : 0;
}
export function agreeStats(list = preds()) {
  const xs = list.filter(p => p.src === 'TEAM' && p.verdict === 'BUY' && Number.isFinite(p.xr) && p.parts).slice(-AGREE.last)
    .map(p => ({ a: agreeOf(p.parts), v: p.xr })).filter(x => x.a != null);
  const avg = g => g.length ? +(g.reduce((s, x) => s + x.v, 0) / g.length).toFixed(3) : null;
  const all = avg(xs);
  const bands = AGREE.bands.map(([lo, hi]) => {
    const g = xs.filter(x => x.a >= lo && x.a < hi), a = avg(g);
    return { band: `${lo}~${Math.min(hi, 100)}%`, lo, hi, n: g.length, avg: a, win: g.length ? Math.round(g.filter(x => x.v > 0).length / g.length * 100) : null,
      bad: g.length >= AGREE.minN && a < 0 && all != null && a < all - AGREE.worse };
  });
  return { n: xs.length, all, bands };
}
export const agreeBad = (a, st = agreeStats()) => a == null ? null : st.bands.find(b => a >= b.lo && a < b.hi && b.bad) || null;
