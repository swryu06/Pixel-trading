// 🌋 극단 몰림 소진 거르기 · 🛑 손절 최소 폭 (🎯 유진 기술 길 · 대표님 결정 1·2)
//  사고: 솔라나 23:41 '📊 체결 매수 우위 급증' (1분 매수 체결 100% · 금액 ×13.71) → 신호 봉 가운데 되돌림에 삼 · 손절 −0.3% · 산 뒤 한 번도 못 오름 → 23:56 −0.45% (−1.5R)
//  ① 🌋 극단 몰림: 신호가 이미 센 값(매수 체결 비율 bp · 금액 배수 fx)이 bp ≥ 95% · fx ≥ ×10 → 첫 되돌림에선 안 삼
//     두 번째 눌림 (첫 되돌림 봉 뒤 · 그 뒤 최고가보다 낮은 고가(lower high) 봉이 기준선(+0.15% · +1호가) 안까지 내려와 기준선 위 양봉 마감) → 삼
//     기준선 × 0.997 아래 마감 → 안 삼 · 신호 뒤 15분 지남 → 안 삼
//     그림자 먼저: 그런 신호마다 '지금처럼(첫 되돌림에 삼)' vs '거르기(두 번째 눌림에 삼 · 안 샀으면 0)' 를 결정 다음 1분봉부터 채점 (미래 안 봄 · 비용 뺌 · 같은 봉 손절+목표 = 손절)
//     ⚙ tkExh 'auto'(기본): 짝 20번↑ · 평균 차이 > 0 · t > 1.5 · 🧮 심판 'tk:exh' → 실전 · 실전 최근 15번 평균 차이 < 0 → 되돌림 (다시 증명)
//      'shadow' 기록만 · 'off' 끔 · 저장 'tkExhSt' (💾 LEVER_KEYS)
//  ② 🛑 손절 최소 폭 = 왕복 비용 × 2 (바로 실전 · 한 번 잃는 돈은 그대로): 손절 < 왕복 × 2 → 손절을 넓힘 (호가 칸에 맞춤)
//     크기 × (원래 손절 + 왕복) ÷ (새 손절 + 왕복) → 손절까지 잃는 돈(원) 그대로 · 목표는 다시 맞춤 (≥ 손절) · 못 맞추면 안 삼
import { load, save, roWatch } from './store.js';
import { refOk } from './labrf.js';
import { TT, ttSim } from './tktime.js';
import { TB } from './tkbrk.js';
import { tickReal } from './tickfix.js';

const fin = Number.isFinite, r3 = x => Math.round(x * 1e3) / 1e3, r2 = x => Math.round(x * 100) / 100, r6 = x => Math.round(x * 1e6) / 1e6;
export const EX = Object.freeze({ key: 'tkExhSt', bp: 0.95, fx: 10, win: 15, proofN: 20, proofT: 1.5, revN: 15, keep: 400, keepE: 400, q: 300, expMin: 40, mwK: 2 });
export const EX_MODES = Object.freeze(['auto', 'shadow', 'off']);
export const exMode = cfg => (EX_MODES.includes(cfg?.tkExh) ? cfg.tkExh : 'auto');

// ── ① 극단 몰림 판정 (순수) · s: 신호 { id, bp(0~1), fx(금액 배수) | sv }
export function exHit(s) {
  if (!s || s.id !== 'flow') return false;
  const bp = +s.bp, fx = +s.fx > 0 ? +s.fx : +s.sv;
  return fin(bp) && bp >= EX.bp - 1e-9 && fin(fx) && fx >= EX.fx - 1e-9;
}
export const exKo = (s, name) => `🌋 ${name}: 매수 ${Math.round(+s.bp * 100)}% · 금액 ×${Math.round((+s.fx > 0 ? +s.fx : +s.sv) * 10) / 10} → 소진 의심 · 두 번째 눌림 기다림`;

// ── 두 번째 눌림 (순수 · 미래 안 봄: 봉 j 까지만 봄) ────────────────────────
//  S: 1분봉 열 · i1: 첫 되돌림 봉 · line: 기준선 · t0: 신호 분 · tick: 호가 한 칸(원)
//  → { k: ''(아직) | 'buy' | 'fail' | 'exp', j, lo }
export function exScan(S, i1, line, t0, tick = 0) {
  if (!S || !(line > 0) || !(i1 >= 0) || i1 >= S.n) return { k: 'fail', j: i1 };
  let pk = S.h[i1];
  for (let j = i1 + 1; j < S.n; j++) {
    if (S.t[j] - t0 > EX.win) return { k: 'exp', j: j - 1 };
    const o = S.o[j], h = S.h[j], l = S.l[j], c = S.c[j];
    if (c < line * TB.failK) return { k: 'fail', j };
    const touch = l <= line * (1 + TB.near / 100) || (tick > 0 && l <= line + tick);
    if (h < pk && touch && c > line && c > o) return { k: 'buy', j, lo: l };
    if (h > pk) pk = h;
    if (S.t[j] - t0 >= EX.win) return { k: 'exp', j };
  }
  return { k: '' };
}

// ── ② 손절 최소 폭 (순수) ─────────────────────────────────────────────────
//  plan { sl, tg, sl0?, vw? } · o { rt(왕복 % · 최소 폭 = × 2), rtK(크기 셈 왕복 · 없으면 rt), px, seen(호가 칸), retg(plan → 목표 다시 맞춘 plan), cap(목표 상한 % · 새 손절이 이보다 크면 목표 ≥ 손절을 못 맞춰 안 삼) }
//  → { plan, k(크기 배수), w(1 넓힘), no('' | 이유) }
export function exMinStop(plan, o = {}) {
  const rt = +o.rt; if (!plan || !(+plan.sl > 0) || !(rt > 0)) return { plan, k: 1, w: 0, no: '' };
  const need = EX.mwK * rt, sl = +plan.sl;
  if (sl >= need - 1e-9) return { plan, k: 1, w: 0, no: '' };
  let nsl = r6(need); const px = +o.px;
  if (px > 0) { const tk = tickReal(px, +o.seen || 0); if (tk > 0) { const sp = Math.floor(px * (1 - need / 100) / tk + 1e-9) * tk; nsl = r6((px - sp) / px * 100); if (nsl < need - 1e-9) nsl = r6(need); } } // 손절 값이 호가 칸 위에 (넓히는 쪽으로만)
  if (fin(+o.cap) && +o.cap > 0 && nsl > +o.cap + 1e-9) return { plan, k: 0, w: 0, no: `mw: 손절 최소 폭 −${r2(nsl)}% (왕복 ${r3(rt)}% × ${EX.mwK}) > 목표 상한 +${o.cap}% (목표 ≥ 손절 못 맞춤)` };
  let p = { ...plan, sl: nsl, sl0: +plan.sl0 > 0 ? +plan.sl0 : sl, mw: 1 };
  if (typeof o.retg === 'function') { try { const q = o.retg(p); if (q && +q.tg > 0) p = { ...p, tg: +q.tg, ...(q.tt ? { tt: q.tt } : {}) }; } catch { /* 목표 그대로 */ } }
  if (!(+p.tg >= nsl - 1e-9)) p = { ...p, tg: Math.ceil(nsl * 100 - 1e-9) / 100 };
  const rk = fin(+o.rtK) && +o.rtK >= 0 ? +o.rtK : rt; // 크기 셈의 왕복 (codeBuy·흔들림 검사와 같은 값)
  return { plan: p, k: (sl + rk) / (nsl + rk), w: 1, no: '' };
}

// 목표 상한 (새 손절이 이보다 크면 안 삼): 🎯 목표 가깝게 계획이면 묶음 상한 · 아니면 목표 상한 1.5%
export const exCapOf = (fam, tt) => (tt ? (TT.cap[fam] ?? 0.6) : TB.tgMax);

// ── 저장 ─────────────────────────────────────────────────────────────
let S = null;
export function exLoad() {
  if (S) return S;
  let v = null; try { v = load(EX.key, null); } catch { v = null; }
  v = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  S = { pr: Array.isArray(v.pr) ? v.pr.filter(p => Array.isArray(p) && fin(+p[0]) && fin(+p[3]) && fin(+p[4])) : [], e: Array.isArray(v.e) ? v.e.filter(Array.isArray) : [], live: v.live ? 1 : 0, liveAt: +v.liveAt || 0, rev: +v.rev || 0, from: +v.from || 0, at: 0, ch: 0 };
  return S;
}
export const exReset = () => { S = null; };
export function exSave(s = exLoad(), force = false, now = Date.now()) {
  if (!force && now - (s.at || 0) < 30e3) { s.ch = 1; return false; }
  s.at = now; s.ch = 0;
  try { if (roWatch()) return false; } catch { /* 그대로 */ }
  s.pr = s.pr.slice(-EX.keep); s.e = s.e.slice(-EX.keepE);
  try { save(EX.key, { pr: s.pr, e: s.e, live: s.live, liveAt: s.liveAt, rev: s.rev, from: s.from }); return true; } catch { return false; }
}
// 사건: 'f' 실전 첫 되돌림 안 삼 · 'b' 두 번째 눌림에 삼 · 's' 두 번째 눌림 없어 안 삼
export function exEv(kind, now = Date.now(), s = exLoad()) { s.e.push([Math.round(now / 60e3), kind]); exSave(s, false, now); }

// ── 그림자 짝 ─────────────────────────────────────────────────────────
//  q: { m, id, a(신호 ms), t0(신호 분), line, i1t(첫 되돌림 봉 분), e1(첫 되돌림 마감), cur(지금 계획 { tg, sl, mm }), tick, L(실전 중 1), lv(실전으로 걸렀나), why, sv, bp, fx }
export function exQueue(R, q, now = Date.now()) {
  if (!R || !q?.m || !(q.e1 > 0) || !(q.line > 0) || !q.cur) return false;
  (R.exq ||= []).push({ ...q, exp: now + (EX.win + (+q.cur.mm || 30) + EX.expMin) * 60e3 });
  if (R.exq.length > EX.q) R.exq.splice(0, R.exq.length - EX.q);
  return true;
}
const idx = (Sb, t) => { for (let k = Sb.n - 1; k >= 0 && Sb.t[k] >= t; k--) if (Sb.t[k] === t) return k; return -1; };
const dOf = r => (r && r.fill ? r.d : 0);
export function exPairAdd(s, p) { if (!fin(p[3]) || !fin(p[4])) return false; s.pr.push(p); s.ch = 1; return true; }
//  틱마다: 두 번째 눌림 판정 (그 봉까지만) → 결정 · 결정 다음 봉부터 둘 다 채점 → 짝 [분, 코인, 기술, 지금 d, 거르기 d, 실전 중]
//  planOf(q, lo, e) → 두 번째 눌림 자리 계획 · onDecide(q, dec) → 실전 신호 (결정 순간 한 번)
export function exResolve(R, now = Date.now(), cost = { fee: 0.04, slip: 0.05 }, o = {}, s = exLoad()) {
  const keep = []; let ch = 0;
  for (const q of R?.exq || []) {
    const Sb = R.B?.[q.m]?.S; let done = false;
    if (Sb?.n) {
      const i1 = idx(Sb, q.i1t);
      if (i1 < 0) { if (Sb.t[Sb.n - 1] > q.i1t) done = true; } // 첫 되돌림 봉 없음 → 버림
      else {
        if (!q.dec) {
          const r = exScan(Sb, i1, q.line, q.t0, q.tick || 0), late = now > (q.t0 + EX.win + 3) * 60e3, k = r.k || (late ? 'exp' : '');
          if (k) {
            let pl = null; if (k === 'buy') { try { pl = o.planOf ? o.planOf(q, r.lo, Sb.c[r.j]) : q.cur; } catch { pl = q.cur; } }
            q.dec = k === 'buy' && pl ? { k, j0t: Sb.t[r.j] + 1, e: Sb.c[r.j], lo: r.lo, plan: { tg: +pl.tg, sl: +pl.sl, mm: +pl.mm || +q.cur.mm } } : { k: k === 'buy' ? 'exp' : k };
            try { o.onDecide?.(q, q.dec, now); } catch { /* 실전 신호만 */ }
          }
        }
        if (q.dec) {
          const a = ttSim(Sb, i1 + 1, q.e1, q.cur, { cost });
          let b = { fill: 0 }; if (q.dec.k === 'buy') { const j0 = idx(Sb, q.dec.j0t); b = j0 >= 0 ? ttSim(Sb, j0, q.dec.e, q.dec.plan, { cost }) : Sb.t[Sb.n - 1] > q.dec.j0t ? { fill: 0 } : null; }
          if (a && b) { if (exPairAdd(s, [Math.round(q.a / 60e3), String(q.m).replace(/^KRW-/, ''), q.id || 'flow', r3(dOf(a)), r3(dOf(b)), q.L ? 1 : 0])) ch = 1; done = true; }
        }
      }
    }
    if (!done && now < q.exp) keep.push(q);
  }
  if (R) R.exq = keep;
  if (ch) exSave(s, false, now);
  return ch;
}

// ── 증명 · 되돌림 ───────────────────────────────────────────────────────
const stat = xs => { const n = xs.length; if (!n) return { n: 0, mean: null, t: null }; const m = xs.reduce((a, x) => a + x, 0) / n, sd = n > 1 ? Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (n - 1)) : 0; return { n, mean: r3(m), t: sd > 0 ? r2(m / (sd / Math.sqrt(n))) : n > 1 && m !== 0 ? (m > 0 ? 99 : -99) : null }; };
export const exShadow = (s = exLoad()) => s.pr.filter(p => !p[5] && p[0] * 60e3 >= (s.from || 0));
export const exLiveRows = (s = exLoad()) => s.pr.filter(p => p[5] && p[0] * 60e3 >= (s.liveAt || 0));
export function exProof(s = exLoad()) { const st = stat(exShadow(s).map(p => p[4] - p[3])); return { ...st, ok: st.n >= EX.proofN && st.mean > 0 && st.t > EX.proofT }; }
//  5분마다: 그림자 → 실전 (🧮 심판 'tk:exh') · 실전 최근 15번 평균 차이 < 0 → 되돌림
export function exJudge(cfg, now = Date.now(), s = exLoad(), say = null) {
  if (exMode(cfg) !== 'auto') return s.live ? 'live(쉼)' : 'shadow';
  if (!s.live) {
    const P = exProof(s);
    if (P.ok && refOk('tk:exh', () => ({ rows: exShadow(s).map(p => ({ k: `${p[1]}|${p[0]}`, m: p[1], at: p[0] * 60e3, v: r3(p[4] - p[3]) })), n: P.n, t: P.t }), { ko: '🌋 극단 몰림 거르기', now })) {
      s.live = 1; s.liveAt = now; exSave(s, true, now);
      try { say?.(`🌋 극단 몰림 거르기: 증명됨 (${P.n}번 · 평균 차이 +${P.mean}%p · t ${P.t}) → 매수 ${Math.round(EX.bp * 100)}%↑ · 금액 ×${EX.fx}↑ 체결 신호는 두 번째 눌림에만 삼`); } catch { /* 말만 */ }
      return 'live';
    }
    return 'shadow';
  }
  const L = exLiveRows(s).slice(-EX.revN), st = stat(L.map(p => p[4] - p[3]));
  if (st.n >= EX.revN && st.mean < 0) {
    s.live = 0; s.rev = now; s.from = now; exSave(s, true, now);
    try { say?.(`🌋 극단 몰림 거르기: 실전 최근 ${st.n}번 평균 차이 ${st.mean}%p < 0 → 예전(첫 되돌림에 삼)으로 되돌림 (그림자에서 다시 증명)`); } catch { /* 말만 */ }
    return 'shadow';
  }
  return 'live';
}
export const exLive = (cfg, s = exLoad()) => exMode(cfg) === 'auto' && !!s.live;

// ── 화면 (서버 → 폰 작게) ───────────────────────────────────────────────
export function exView(cfg = {}, now = Date.now(), s = exLoad()) {
  const md = exMode(cfg), P = exProof(s), L = stat(exLiveRows(s).slice(-EX.revN).map(p => p[4] - p[3])), wk = Math.round((now - 7 * 864e5) / 60e3);
  const e7 = s.e.filter(x => x[0] >= wk), cnt = k => e7.filter(x => x[1] === k).length;
  return { md, on: md === 'auto' && s.live ? 1 : 0, n: P.n, m: P.mean, t: P.t, ln: L.n, lm: L.mean, f: cnt('f'), b: cnt('b'), s: cnt('s'), rev: Math.round((s.rev || 0) / 60e3) };
}
export function exIn(x) {
  if (!x || typeof x !== 'object') return null;
  const nn = v => (v == null || v === '' || !fin(+v) ? null : +v), nz = v => Math.max(0, Math.round(nn(v) || 0));
  return { md: EX_MODES.includes(x.md) ? x.md : 'auto', on: x.on ? 1 : 0, n: nz(x.n), m: nn(x.m), t: nn(x.t), ln: nz(x.ln), lm: nn(x.lm), f: nz(x.f), b: nz(x.b), s: nz(x.s), rev: nz(x.rev) };
}
const sg = v => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}`);
export function exLine(v) {
  if (!v) return '';
  if (v.md === 'off') return '🌋 극단 몰림 거르기: 끔';
  const st = v.on ? `실전 (최근 ${v.ln}번 차이 ${sg(v.lm)}%p) · 7일 첫 되돌림 안 삼 ${v.f} · 두 번째 눌림 삼 ${v.b} · 안 삼 ${v.s}` : `${v.md === 'shadow' ? '기록만' : '그림자'} ${Math.min(v.n, EX.proofN)}/${EX.proofN} · 차이 ${sg(v.m)}%p · t ${v.t ?? '—'}`;
  return `🌋 극단 몰림 거르기 (매수 ${Math.round(EX.bp * 100)}%↑ · 금액 ×${EX.fx}↑ → 두 번째 눌림 · ${EX.win}분): ${st}`;
}
