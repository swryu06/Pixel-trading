// 🎲 v228.45 무작위 비교 증명 (코드 · AI 0원): "그 신호가 같은 코인·같은 시간대 아무 때나 산 것보다 나았나?"
//  · 끝난 거래(일지)마다: 같은 코인 · 같은 한국 시(時) · 가까운 다른 날(±7일)의 봉에서 무작위로 8번 사 봄
//    (없으면 같은 날 ±2시간 · 신호 구간은 뺌) → 같은 손절·목표·최대 보유 · 봉 하나가 둘 다 건드리면 손절 · 왕복 비용 뺌
//  · 차이 d = 신호 손익 % − 무작위 평균 % → 길(via)마다 기록 (pt.rbLog · 💾 백업)
//  · 새 승격(합계 ≥ 0 → ×1 같은 것)은 짝 20개↑부터 평균 d > 0 · t > 1 도 필요 (그 전엔 예전 그대로 · '무작위 비교 n/20')
//  · 이미 켜진 길은 안 내림 (처음 본 날 이미 통과면 예전 그대로) · 대신 짝 30개↑ t < −1.5 면 ×0.5 · t ≥ −1 이면 저절로 풀림
//  · 봉은 이미 받아 둔 것만 (유진 5분봉 · 1년 차트 저장) · 1분에 4개까지 · 화면 그릴 때 계산 안 함
import { load, save } from './store.js';
import { rng, seedOf } from './timemachine.js';

const fin = Number.isFinite;
const r3 = x => Math.round(x * 1e3) / 1e3;
export const RB = Object.freeze({ key: 'rbLog', stKey: 'rbSt', keep: 800, minN: 20, tMin: 1, halfN: 30, halfT: -1.5, backT: -1, halfK: 0.5, perMin: 4, days: 7, picks: 8, maxTry: 3, near: 24, holdMin: 30, holdMax: 240 });
const mdOf = m => (m === 'live' ? 'live' : 'dry');
export const laneOf = t => String(t?.via || 'meet');

export const rbLoad = () => { try { const l = load(RB.key, null); return l && typeof l === 'object' && Array.isArray(l.rows) ? l : { rows: [], tries: {} }; } catch { return { rows: [], tries: {} }; } };
export const rbSt = () => { try { const s = load(RB.stKey, null); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };

// 무작위 매수 한 번 (봉 열 S 의 i 번째 봉 시가에 삼) → 비용 뺀 손익 %
function simAt(S, i, hb, sp, tp, rt) {
  const e = S.o[i] > 0 ? S.o[i] : S.c[i]; if (!(e > 0)) return null;
  const dn = e * (1 - sp / 100), up = e * (1 + tp / 100);
  for (let k = 0; k < hb; k++) {
    const j = i + k;
    if (S.l[j] <= dn) return -sp - rt; // 둘 다 건드리면 손절
    if (S.h[j] >= up) return tp - rt;
  }
  return (S.c[i + hb - 1] / e - 1) * 100 - rt;
}
// 신호 하나의 무작위 비교 (순수) → { r(무작위 평균 %), k(뽑은 수), how('day'|'near') } | null
//  sig: { id, at(ms), sp, tp, hold(분) } · S: 열 (t 분 · o h l c · u)
export function rbRand(S, sig, { rt = 0.18, picks = RB.picks } = {}) {
  if (!S?.n || !(sig?.sp > 0) || !(sig?.tp > 0) || !fin(sig?.at)) return null;
  const u = S.u > 0 ? S.u : 5, hb = Math.max(1, Math.round(Math.min(RB.holdMax, Math.max(RB.holdMin, sig.hold || 0)) / u));
  const atMin = Math.floor(sig.at / 60e3), kMin = atMin + 540, day0 = Math.floor(kMin / 1440), hr0 = Math.floor((kMin % 1440) / 60);
  const c1 = [], c2 = [], lo = atMin - hb * u, hi = atMin + hb * u;
  for (let i = 0; i + hb <= S.n; i++) {
    const t = S.t[i], km = t + 540, d = Math.floor(km / 1440);
    if (Math.abs(d - day0) <= RB.days && d !== day0 && Math.floor((km % 1440) / 60) === hr0) c1.push(i);
    else if (Math.abs(t - atMin) <= RB.near * u && (t + hb * u <= lo || t >= hi)) c2.push(i); // 같은 날 ±2시간 (신호 구간과 안 겹침)
  }
  const cand = c1.length ? c1 : c2; if (!cand.length) return null;
  const rnd = rng(seedOf(sig.id)); let s = 0, k = 0;
  for (let q = 0; q < picks; q++) { const v = simAt(S, cand[Math.floor(rnd() * cand.length)], hb, sig.sp, sig.tp, rt); if (fin(v)) { s += v; k++; } }
  return k ? { r: r3(s / k), k, how: c1.length ? 'day' : 'near' } : null;
}
// 평균 · t
export function statOf(xs) {
  const n = xs.length; if (!n) return { n: 0, m: null, t: null };
  const m = xs.reduce((a, b) => a + b, 0) / n, v = n > 1 ? xs.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1) : 0, se = n > 1 ? Math.sqrt(v / n) : 0;
  return { n, m: r3(m), t: se > 0 ? +(m / se).toFixed(2) : m > 0 ? 99 : m < 0 ? -99 : 0 };
}
// 길 하나 (지금 모드) 짝 기록 통계 → { n, m, t }
export const rbStat = (lane, mode, log = rbLoad()) => statOf(log.rows.filter(r => r.l === lane && r.md === mdOf(mode) && fin(r.d)).map(r => r.d));
// 짝 행 넣기 (같은 id 는 한 번)
export function rbAdd(row, log = rbLoad()) {
  if (!row?.id || log.rows.some(r => r.id === row.id)) return log;
  log.rows.push(row); if (log.rows.length > RB.keep) log.rows.splice(0, log.rows.length - RB.keep);
  if (log.tries) delete log.tries[row.id];
  return log;
}

// 새 승격 관문: base(예전 조건) 통과일 때 → 짝 20개↑면 평균 > 0 · t > 1 도 · 처음 본 날 이미 통과한 길은 예전 그대로
//  (돌려줌 true/false · 처음 볼 때만 rbSt.gf 에 한 번 씀)
export function rbPromo(lane, baseOk, mode, { st = null, log = null } = {}) {
  try {
    const key = `${mdOf(mode)}:${lane}`, s = st || rbSt();
    if (!s.gf || typeof s.gf !== 'object') s.gf = {};
    if (!(key in s.gf)) { s.gf[key] = baseOk ? 1 : 0; if (!st) save(RB.stKey, s); }
    if (!baseOk) { if (s.gf[key] === 1) { s.gf[key] = 0; if (!st) save(RB.stKey, s); } return false; } // 한 번 떨어지면 다음 승격은 새 승격 (면제 끝)
    if (s.gf[key] === 1) return true; // 🧓 이미 켜져 있던 길: 첫날 새 기준으로 안 내림
    return rbNewOk(lane, mode, log);
  } catch { return !!baseOk; }
}
// 새 승격 무작위 조건만: 짝 20개 전엔 통과 · 그 뒤 평균 > 0 · t > 1
export function rbNewOk(lane, mode, log = null) { try { const x = rbStat(lane, mode, log || rbLoad()); return x.n < RB.minN ? true : x.m > 0 && x.t > RB.tMin; } catch { return true; } }
// 켜진 길 크기: 짝 30개↑ t < −1.5 → ×0.5 · t ≥ −1 이면 풀림 (저장 rbSt.half) → { k, why, changed }
export function rbSizeK(lane, mode, now = Date.now(), { st = null, log = null } = {}) {
  try {
    const key = `${mdOf(mode)}:${lane}`, s = st || rbSt(), x = rbStat(lane, mode, log || rbLoad());
    if (!s.half || typeof s.half !== 'object') s.half = {};
    const h = s.half[key]; let changed = '';
    if (!h?.on && x.n >= RB.halfN && x.t < RB.halfT) { s.half[key] = { on: true, at: now, t: x.t }; changed = 'on'; }
    else if (h?.on && (x.t >= RB.backT || x.n < RB.halfN)) { s.half[key] = { on: false, at: now, t: x.t }; changed = 'off'; }
    if (changed && !st) save(RB.stKey, s);
    const on = !!s.half[key]?.on;
    return { k: on ? RB.halfK : 1, on, changed, why: on ? `🎲 무작위보다 못함 (${x.n}개 t ${x.t}) → ×${RB.halfK}` : '', x };
  } catch { return { k: 1, on: false, changed: '', why: '' }; }
}
// 카드 글: '무작위 비교 n/20' 또는 '무작위보다 +x% (t y)'
export function rbText(lane, mode, log = rbLoad()) {
  const x = rbStat(lane, mode, log);
  if (x.n < RB.minN) return `🎲 무작위 비교 ${x.n}/${RB.minN}`;
  return `🎲 무작위보다 ${x.m >= 0 ? '+' : '−'}${Math.abs(x.m)}% (${x.n}개 · t ${x.t})`;
}

// 아직 짝 안 지은 끝난 거래 (지금 모드 무관 · 최근 300) → 신호 목록
export function rbTodo(trades, log = rbLoad(), now = Date.now()) {
  const done = new Set(log.rows.map(r => r.id)), out = [];
  for (const t of (trades || []).slice(-300)) {
    if (!t || t.gone || t.recon || !fin(t.pct) || !(t.stopPct0 > 0) || !(t.targetPct0 > 0)) continue;
    const at = Date.parse(t.opened || ''); if (!fin(at) || at > now) continue;
    const id = String(t.pid || `${t.market}|${t.opened}`); if (done.has(id) || (log.tries?.[id] || 0) >= RB.maxTry) continue;
    out.push({ id, m: t.market, at, sp: t.stopPct0, tp: t.targetPct0, hold: t.holdMin, net: t.pct, l: laneOf(t), md: mdOf(t.mode) });
  }
  return out;
}
// 한 번 돌기 (엔진 1분마다 · 4개까지): getS(m, at) → 열 | null (비동기) · rtOf(m) → 왕복 비용 %
export async function rbTick({ trades, getS, rtOf = () => 0.18, now = Date.now(), n = RB.perMin } = {}) {
  const log = rbLoad(), todo = rbTodo(trades, log, now).slice(0, n); if (!todo.length) return 0;
  let k = 0;
  for (const g of todo) {
    let S = null; try { S = await getS(g.m, g.at); } catch { S = null; }
    const r = S ? rbRand(S, g, { rt: rtOf(g.m) }) : null;
    if (r) { rbAdd({ id: g.id, l: g.l, md: g.md, at: g.at, s: r3(g.net), r: r.r, d: r3(g.net - r.r) }, log); k++; }
    else { log.tries ||= {}; log.tries[g.id] = (log.tries[g.id] || 0) + 1; }
  }
  // 오래된 시도 기록 정리
  if (log.tries) { const ks = Object.keys(log.tries); if (ks.length > 400) for (const x of ks.slice(0, ks.length - 400)) delete log.tries[x]; }
  save(RB.key, log);
  return k;
}
// 📋 장치 현황판 한 줄 (길마다)
export function rbHtml(cfg = {}, esc = s => String(s)) {
  try {
    const log = rbLoad(), md = mdOf(cfg.mode), lanes = [...new Set(log.rows.filter(r => r.md === md).map(r => r.l))];
    if (!lanes.length) return `<p class="note">🎲 무작위 비교 증명: 아직 짝 없음 (끝난 거래마다 같은 코인·같은 시간대 무작위 매수와 비교 · 20개부터 새 승격에 씀)</p>`;
    const s = rbSt();
    const row = l => { const h = s.half?.[`${md}:${l}`]?.on ? ' · ×0.5' : ''; return `${esc(l)} ${esc(rbText(l, md, log))}${h}`; };
    return `<p class="note">🎲 무작위 비교 증명: ${lanes.slice(0, 12).map(row).join(' · ')}</p>`;
  } catch { return ''; }
}
