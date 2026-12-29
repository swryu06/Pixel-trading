// 🎯 v228.178 유진 반박 점수 (대표님 1번: "유진이는 무조건 사는 쪽 · 반박에서 굳이 안 살 이유·위험이 느껴지면 조절해서 사는 느낌")
//  누구: 유진 코드 매수 길만 (codeBuy via: desk · tk:* 기술 · grid 📦 · sqzh 🗜 · btclead 🔗 · lead ⚡) · AI 회의 길·하준(hunt)·🔁🆕 은 안 봄 · ➕ 추가 매수는 안 봄
//  무엇: 사기 직전 코드만으로 (AI 0원 · 0.1초 안) 반박 이유를 셈 → 0개 ×1 · 1개 ×0.75 · 2개 ×0.5 · 3개↑ 안 삼
//   크기에 세는 이유 (대표님 실제 기록 113건에서 나빴던 것만 · 증거 약함):
//    rw  같은 코인 유진 매매가 2시간 안에 + 로 끝났는데 또 삼 (50건 −0.19% vs 63건 −0.09% · 두 날 모두 −)
//    st  손절 폭 0.8%↑ (흔들림 큰 자리 · 24건 −0.22% vs 84건 −0.10%)
//   기록만 하는 이유 (따로 증명 전엔 크기에 안 셈): sl 예상 밀림 0.15%↑ · px 100원 아래 (반반 뒤집힘)
//   뺀 것 (기록에선 오히려 더 좋았거나 증거 없음): 기술 최근 성적 − · 나쁜 시간 · 코인/BTC 하락 · 연패 · 손실 뒤 · 동시 보유 · 위 매도벽 · 오른 뒤
//  ⚙ yjContra 'auto'(기본) = 먼저 연습(기록만: 신호·매수마다 이유·개수·배수 꼬리표 pos.ai.yc) → 증명되면 실전 (배수·안 삼 적용)
//   채점: '했다면' = 실제 수익률 × 배수 (안 삼 = 0) vs 실제
//   증명: 채점 30건↑ · 5일↑ · 개선 합 > 0 · 짝 t > 1.5 · 고르는 힘 > 0 (같은 노출로 다 줄인 것보다 나음 · 손해 장부에선 줄이기만 해도 '개선'이라)
//   스스로 되돌림: 실전 최근 20건 조절한 합 < 안 조절한 합 이거나 고르는 힘 < 0 → 3일 연습
//  'shadow' 늘 기록만 · 'off' 예전 그대로 (계산·꼬리표 없음)
//  크기 배수는 다른 배수에 곱함 · 5,000원 아래로는 안 줄임 (원래보다 크게도 안 함) · 한도는 codeBuy 그대로 · 막는 관문 안 건드림
import { load, save } from './store.js';

export const YC = Object.freeze({ st: 'yjContraSt', rwMs: 120 * 60e3, stop: 0.8, slip: 0.15, px: 100, K: Object.freeze([1, 0.75, 0.5]), skipN: 3, minN: 30, minDays: 5, t: 1.5, win: 60, revN: 20, offMs: 3 * 86400e3, keep: 200, chkMs: 60e3, minKRW: 5000 });
export const YC_R = Object.freeze({ rw: '2시간 안 같은 코인 익절 뒤 또', st: '손절 폭 0.8%↑' }); // 크기에 셈
export const YC_W = Object.freeze({ sl: '예상 밀림 0.15%↑', px: '100원 아래' }); // 기록만
export const YC_LANES = Object.freeze(['desk', 'grid', 'sqzh', 'btclead', 'lead']);
export const ycLane = via => typeof via === 'string' && (YC_LANES.includes(via) || via.startsWith('tk:'));
export const ycMode = cfg => (cfg?.yjContra === 'off' ? 'off' : cfg?.yjContra === 'shadow' ? 'shadow' : 'auto');
const fin = Number.isFinite;
const r2 = v => Math.round(v * 100) / 100;
const r3 = v => Math.round(v * 1000) / 1000;
const sg = v => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(+v).toFixed(2)}`;
const kd = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const tAt = t => Date.parse(t?.at || '') || 0;
const tOpen = t => Date.parse(t?.opened || '') || +t?.openedAt || tAt(t);

// ── 상태 { live, liveAt, off?: { until, at, n, s }, log: [], ck } ─────
let ST = null;
export function ycState() {
  if (ST) return ST;
  try { const s = load(YC.st, null); ST = s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { ST = {}; }
  if (!Array.isArray(ST.log)) ST.log = [];
  return ST;
}
export const ycSave = () => { try { if (ST) { ST.log = ST.log.slice(-YC.keep); save(YC.st, ST); } } catch { /* 저장 못 해도 매매 그대로 */ } };
export const _ycReset = () => { ST = null; };

// ── 이유 찾기 (순수) ─────
//  o: { m, via, px, stopPct, slAct, xs (예상 밀림 %), thesis, now, mode } · trades: 일지
export const reWin = (trades = [], m, now = Date.now(), mode = null) => (trades || []).some(t => t && !t.gone && t.market === m && ycLane(t.via) && fin(+t.pct) && +t.pct > 0 && (!mode || (t.mode || 'dry') === mode) && tAt(t) <= now && now - tAt(t) <= YC.rwMs);
export const stopOf = o => Math.max(+o?.stopPct || 0, fin(+o?.slAct) ? +o.slAct : 0);
export const slipOf = o => { if (fin(+o?.xs) && +o.xs > 0) return +o.xs; const x = /예상 밀림 ([\d.]+)%/.exec(String(o?.thesis || '')); return x ? +x[1] : 0; };
export function ycReasons(o = {}, trades = []) {
  const now = o.now ?? Date.now(), r = [], w = [];
  if (reWin(trades, o.m, now, o.mode || null)) r.push('rw');
  if (stopOf(o) >= YC.stop - 1e-9) r.push('st');
  if (slipOf(o) >= YC.slip - 1e-9) w.push('sl');
  if (+o.px > 0 && +o.px < YC.px) w.push('px');
  for (const c of Array.isArray(o.ycx) ? o.ycx : []) if (typeof c === 'string' && c && !r.includes(c)) r.push(c); // 나중에 따로 증명된 이유 (부르는 길이 넘김)
  return { r, w };
}
// 개수 → 배수 (0 = 안 삼)
export const ycK = n => (n >= YC.skipN ? 0 : YC.K[Math.max(0, n | 0)] ?? 0);

// ── 채점·증명 (순수) ─────
const mOk = (t, mode) => !mode || (t?.mode || 'dry') === mode;
export const ycTrades = (trades = [], mode = null, from = 0) => (trades || []).filter(t => t && !t.gone && t.ai?.yc && fin(+t.ai.yc.k) && fin(+t.pct) && mOk(t, mode) && tOpen(t) >= from).sort((a, b) => tOpen(a) - tOpen(b));
//  rows: [{ k, p }] → { n, days, imp (했다면 − 실제 합), t (짝 t), skill (고르는 힘), adj, raw }
export function ycStat(T = []) {
  const rows = T.map(t => ({ k: +t.ai.yc.k, p: +t.pct, d: kd(tOpen(t)) }));
  const n = rows.length, days = new Set(rows.map(x => x.d)).size;
  if (!n) return { n: 0, days: 0, imp: 0, t: null, skill: 0, adj: 0, raw: 0 };
  const D = rows.map(x => (x.k - 1) * x.p), mu = D.reduce((a, b) => a + b, 0) / n;
  const sd = n > 1 ? Math.sqrt(D.reduce((a, b) => a + (b - mu) ** 2, 0) / (n - 1)) : 0;
  const adj = rows.reduce((a, x) => a + x.k * x.p, 0), raw = rows.reduce((a, x) => a + x.p, 0), kb = rows.reduce((a, x) => a + x.k, 0) / n;
  const t = n > 1 && sd > 0 ? mu / (sd / Math.sqrt(n)) : (mu > 0 && n > 1 ? 99 : mu < 0 && n > 1 ? -99 : null);
  return { n, days, imp: r3(adj - raw), t: t == null ? null : r2(t), skill: r3(adj - kb * raw), adj: r3(adj), raw: r3(raw) };
}
export const ycProven = S => S.n >= YC.minN && S.days >= YC.minDays && S.imp > 0 && S.t != null && S.t > YC.t && S.skill > 0;

// 단계: off · shadow (기록만) · rest (되돌림 3일 · 기록만) · live
export function ycPhase(cfg, now = Date.now(), st = ycState()) {
  const m = ycMode(cfg);
  if (m === 'off') return 'off';
  if (m === 'shadow') return 'shadow';
  if (st.off && now < +st.off.until) return 'rest';
  return st.live ? 'live' : 'shadow';
}
// 바꾸기 (auto 만) → 말 줄 [] · 증명되면 실전 · 실전 최근 20건이 나쁘면 3일 연습
export function ycCheck(st, trades = [], cfg = {}, now = Date.now()) {
  const says = [];
  if (ycMode(cfg) !== 'auto') return says;
  const mode = cfg.mode || 'dry';
  if (st.off && !(now < +st.off.until)) { st.from = +st.off.at || +st.off.until; delete st.off; /* 검토: 되돌린 실전 기록은 다시 증명에 안 씀 (3일 연습 기록부터) */ says.push('🎯 유진 반박 점수: 3일 연습 끝 → 다시 증명 보는 중'); }
  if (st.off) return says;
  if (!st.live) {
    const S = ycStat(ycTrades(trades, mode, +st.from || 0).slice(-YC.win));
    if (ycProven(S)) { st.live = 1; st.liveAt = now; says.push(`🎯 유진: 반박 점수 증명됨 (${S.n}건 · ${S.days}일 · 개선 ${sg(S.imp)}% · t ${S.t} · 고르는 힘 ${sg(S.skill)}) → 이제 반박 1개 ×0.75 · 2개 ×0.5 · 3개↑ 안 삼`); }
    return says;
  }
  const L = ycTrades(trades, mode, +st.liveAt || 0).filter(t => t.ai.yc.L).slice(-YC.revN);
  if (L.length >= YC.revN) {
    const S = ycStat(L);
    if (S.adj < S.raw || S.skill < 0) { st.live = 0; st.off = { until: now + YC.offMs, at: now, n: S.n, s: S.imp }; says.push(`↩ 🎯 유진: 반박 점수 실전 최근 ${S.n}건 조절 ${sg(S.adj)}% < 그대로 ${sg(S.raw)}%${S.skill < 0 ? ` (고르는 힘 ${sg(S.skill)})` : ''} → 3일 연습 (다시 다 삼)`); }
  }
  return says;
}

// ── codeBuy 자리 (사기 직전 · 한 번) → null (안 봄) | { r, w, k, L, skip, say[] } ─────
let ckAt = 0;
export function ycEval(o = {}, cfg = {}, trades = [], now = Date.now()) {
  if (ycMode(cfg) === 'off' || !ycLane(o.via) || o.add) return null;
  const st = ycState(), say = [];
  if (now - ckAt >= YC.chkMs || now < ckAt) { ckAt = now; try { say.push(...ycCheck(st, trades, cfg, now)); } catch { /* 단계만 */ } }
  const { r, w } = ycReasons({ ...o, now, mode: cfg.mode || 'dry' }, trades);
  const k = ycK(r.length), L = ycPhase(cfg, now, st) === 'live' ? 1 : 0;
  st.log.push({ at: now, m: String(o.m || ''), v: String(o.via || ''), ...(r.length ? { r } : {}), ...(w.length ? { w } : {}), k, ...(L ? { L } : {}) });
  ycSave();
  return { r, w, k, L, skip: !!L && k === 0, say };
}
export const ycTag = e => ({ ...(e.r.length ? { r: e.r } : {}), ...(e.w.length ? { w: e.w } : {}), k: e.k, ...(e.L ? { L: 1 } : {}) });
export const ycWhy = (codes = []) => codes.map(c => YC_R[c] || YC_W[c] || c).join('·');
// 실전 크기 (순수): krw × k · 원래가 5,000원↑ 이면 5,000원 아래로는 안 줄임
export function ycSize(krw, k) {
  if (!(k > 0 && k < 1) || !(krw > 0)) return Math.floor(krw || 0);
  return Math.max(Math.floor(krw * k), Math.min(Math.floor(krw), YC.minKRW));
}

// ── 📋 장치 현황판 숫자 ─────
export function ycProg(cfg = {}, trades = [], now = Date.now()) {
  const st = ycState(), ph = ycPhase(cfg, now, st);
  const S = ph === 'live' ? ycStat(ycTrades(trades, cfg.mode || null, +st.liveAt || 0).filter(t => t.ai.yc.L).slice(-YC.revN)) : ycStat(ycTrades(trades, cfg.mode || null, +st.from || 0).slice(-YC.win));
  return { ph, ...S };
}
