// 📏 v228.45 지훈 학습 목표가 (코인별 보통 어디까지 오르나 · 코드 · AI 0원)
//  거래가 끝날 때마다 MFE(산 뒤 판 때까지 가장 오른 %) · MAE(가장 내린 %) · 처음 목표가를 찍었나를 길(lane)·코인별로 적음 (일지에도 mfe·mae)
//  배우기: 코인 성적을 길 성적 쪽으로 당김 (k=10) → 후보 목표 0.3~4% 중 '찍으면 목표 − 비용, 못 찍으면 실제 결과' 평균이 가장 큰 값
//          범위 [비용 + 0.15%, 지금 목표 × 2] (비용 밑으로는 절대 안 감)
//  그림자: 새 매수마다 학습 목표를 적고, 보유 중 실제 값 길로 '학습 목표로 팔았다면'을 채점 (보유 카드 📏 줄)
//  증명 (길마다 따로): 그 길 그림자 30번↑ · (학습 − 실제) 평균 > 0 · t > 1 → 그 길 새 매수의 목표만 학습 목표로 (손절·추적·본전·시간·급한 매도는 그대로)
//        그 길 실전 최근 20번 합계(학습 − 예전 목표 그림자) < 0 이면 그 길만 3일 예전 목표로 되돌림
//  🔧 v228.45 검사: 목표가가 진짜 파는 자리인 보유만 (📈 3단계 익절 · 🗜 막대 · 🏃 더 들고 가기 · 📦 박스 · 나눠 사기·🐘 나눠 사기 · 매도 회의 '더 들고 가기' 는 뺌)
//  ⚙ mfeTgt: 'auto'(기본: 증명 전엔 그림자) | 'shadow'(기록만) | 'off' · 저장 'mfeTgtLog' · 어떤 오류도 매매로 안 던짐
import { load, save, srvView, roWatch } from './store.js';
import { costOf } from './slippage.js';
import { trades as jTrades } from './journal.js';
import { SCALP } from './sim.js';
import { replayAdj, rpMinN, rpT } from './rpadj.js'; // ⏩ v228.69 과거 기록 검사
import { methods as tfMethods } from './tgtfit.js'; // 🎯 v228.91 목표가 맞추기 (같은 설치 자리 · 한 보유엔 둘 중 하나만 목표를 바꿈)
import { installDeskLock } from './desklock.js'; // 🔒 v228.64 유진 이익 잠금 (같은 설치 자리 · engine.js 안 바꿈)
import { installTpLimit } from './tplimit.js'; // 🎯 v228.69 목표가 미리 걸기 (같은 설치 자리 · 매도 길 close 앞에서 먼저 취소)

export const MT = Object.freeze({
  key: 'mfeTgtLog', keep: 600, shKeep: 300, pendMax: 40, k: 10, minLane: 10, lo: 0.3, hi: 4, step: 0.1, pad: 0.15,
  proofN: 30, tMin: 1, actN: 20, offMs: 3 * 864e5, firstMs: 3 * 60e3, pendMaxMs: 120 * 60e3, swingMin: 240, pxEveryMs: 30e3, proofEveryMs: 10 * 60e3,
});
const fin = Number.isFinite;
const r2 = x => +(+x).toFixed(2);
export const MT_MODES = ['auto', 'shadow', 'off'];
export const mtMode = cfg => (MT_MODES.includes(cfg?.mfeTgt) ? cfg.mfeTgt : 'auto');
// 길 이름: 🐘 큰 코인 · 그 밖엔 산 길(via)
export const laneOf = p => (p?.big4 || p?.big ? 'big' : String(p?.via || 'meet').slice(0, 16));

// ── 저장 ──────────────────────────────────────────────────────────────────
const blank = () => ({ v: 1, rows: [], sh: [], pend: [], st: { lns: {} }, bf: 0 });
export function mtLoad() {
  try {
    const v = load(MT.key, null);
    if (!v || typeof v !== 'object') return blank();
    const b = blank();
    return { ...b, ...v, rows: Array.isArray(v.rows) ? v.rows : [], sh: Array.isArray(v.sh) ? v.sh : [], pend: Array.isArray(v.pend) ? v.pend : [], st: { lns: v.st?.lns && typeof v.st.lns === 'object' ? v.st.lns : {} } }; // 🔧 예전 한 묶음 증명(st.live)은 버림: 길마다 다시
  } catch { return blank(); }
}
export function mtSave(v) {
  try { v.rows = v.rows.slice(-MT.keep); v.sh = v.sh.slice(-MT.shKeep); v.pend = v.pend.slice(-MT.pendMax); save(MT.key, v); } catch { /* 기록만 */ }
}

// ── 일지 거래 → 배울 줄 (예전 거래: 일지의 maxPct · 빠른 감시 최고가 wsPk) ──
export function rowOfTrade(t) {
  if (!t || t.gone || t.mode === 'hand' || !fin(+t.pct) || !t.market) return null;
  const mx = Math.max(...[t.mfe, t.maxPct, t.wsPk].filter(x => x != null && fin(+x)).map(Number), -Infinity);
  if (!fin(mx)) return null;
  if (t.tf?.act) return null; // 🎯 v228.91 맞춘 목표로 판 거래는 결과(pct)가 다른 목표에서 나와 안 배움
  const tg = fin(+t.targetPct0) && +t.targetPct0 > 0 ? +t.targetPct0 : null;
  return { at: Date.parse(t.at) || 0, pid: t.pid ?? null, m: t.market, ln: laneOf(t), mfe: r2(Math.max(0, mx)), mae: fin(+t.mae) ? r2(Math.min(0, +t.mae)) : null, pct: r2(+t.pct), tg, hit: tg != null ? (mx >= tg ? 1 : 0) : null, ...(fin(+t.mtc) ? { c: +t.mtc } : {}), md: t.mode || '' };
}
// 처음 한 번: 일지에서 MFE 가 있는 거래를 채움 (같은 pid 는 한 번)
export function backfill(v, list = []) {
  const have = new Set(v.rows.map(r => r.pid).filter(x => x != null));
  const add = [];
  for (const t of list) { const r = rowOfTrade(t); if (r && !(r.pid != null && have.has(r.pid))) { add.push(r); if (r.pid != null) have.add(r.pid); } }
  v.rows = [...add, ...v.rows].sort((a, b) => a.at - b.at); v.bf = 1;
  return add.length;
}

// ── 배우기 ────────────────────────────────────────────────────────────────
// 후보 t 의 기대 순수익: 찍었으면(MFE ≥ t) t − 비용, 못 찍었으면 실제 결과
export const evAt = (rows, t, cost) => (rows.length ? rows.reduce((s, r) => s + (r.mfe >= t ? t - (fin(r.c) ? r.c : cost) : r.pct), 0) / rows.length : 0);
export const hitAt = (rows, t) => (rows.length ? rows.filter(r => r.mfe >= t).length / rows.length : 0);
export function grid(lo, hi) {
  const xs = [lo];
  for (let t = MT.lo; t <= MT.hi + 1e-9; t = +(t + MT.step).toFixed(2)) if (t > lo + 1e-9 && t < hi - 1e-9) xs.push(t);
  if (hi > lo + 1e-9) xs.push(hi);
  return xs.map(r2);
}
// rows: 배울 줄 · ln 길 · m 코인 · cur 지금 목표 % · cost 왕복 비용 % → { L, ev, p, n, nc } | null
export function learnTarget(rows, { ln, m, cur, cost, k = MT.k } = {}) {
  if (!(cur > 0) || !fin(cost)) return null;
  const lane = (rows || []).filter(r => r && r.ln === ln && fin(r.mfe) && fin(r.pct)), coin = lane.filter(r => r.m === m);
  if (lane.length < MT.minLane) return null;
  const lo = r2(Math.max(0, cost) + MT.pad), hi = r2(Math.max(lo, 2 * cur));
  const nc = coin.length, w = (fc, fl) => (nc * fc + k * fl) / (nc + k);
  let best = null;
  for (const t of grid(lo, hi)) {
    const ev = w(evAt(coin, t, cost), evAt(lane, t, cost)), p = w(hitAt(coin, t), hitAt(lane, t));
    if (!best || ev > best.ev + 1e-9) best = { L: t, ev: r2(ev), p: r2(p) };
  }
  return best ? { ...best, L: r2(Math.max(best.L, cost)), n: lane.length, nc } : null;
}
export function tStat(xs) {
  const n = xs.length; if (n < 2) return { n, mean: n ? xs[0] : 0, t: 0 };
  const mean = xs.reduce((a, b) => a + b, 0) / n, sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1));
  return { n, mean: +mean.toFixed(4), t: sd > 0 ? +(mean / (sd / Math.sqrt(n))).toFixed(2) : (mean > 0 ? 99 : 0) };
}

// ── 그림자 채점 (다른 목표로 팔았다면) ────────────────────────────────────
//  x = { cu 실제로 쓴 목표 %, alt 다른 목표 %, net 실제 결과 %, c 비용 %, hA 다른 목표값을 보유 중 찍음, hC 쓴 목표값을 찍음, e 산 값, x 판 값, sl 판 때 손절선 }
//  → { an } (끝남) | { pend: { ap, sl, e, c } } (쓴 목표에서 팔아 그 뒤 길을 더 봐야 함)
export function simAlt(x) {
  const { cu, alt, net, c, hA, hC } = x;
  if (Math.abs(alt - cu) < 0.005) return { an: r2(net) }; // 같은 목표: 같은 결과
  if (alt < cu) return { an: hA ? r2(alt - c) : r2(net) };
  if (!hC) return { an: r2(net) }; // 쓴 목표도 못 찍음: 같은 길
  if (hA) return { an: r2(alt - c) };
  const e = +x.e, ap = e * (1 + alt / 100), sl = Math.max(+x.sl || 0, e * (1 + c / 100)); // 목표를 찍었으면 본전+ 선은 지켰다고 봄
  if (+x.x > 0 && +x.x <= sl) return { an: r2(net) };
  return { pend: { e, ap, sl, c } };
}
// 판 뒤 길 채점: px 지금 값 · 끝 시각이 지났으면 지금 값으로
export function pendStep(p, px, now) {
  if (!(px > 0)) return now >= p.until ? { drop: 1 } : null;
  if (px >= p.ap) return { an: r2((p.ap / p.e - 1) * 100 - p.c) };
  if (px <= p.sl) return { an: r2((p.sl / p.e - 1) * 100 - p.c) };
  if (now >= p.until) return { an: r2((px / p.e - 1) * 100 - p.c) };
  return null;
}
// 그림자 줄 하나 (dl = 학습 목표 결과 − 예전 목표 결과)
export const shRow = ({ at, ln, m, act, cu, alt, net, an }) => ({ at, ln, m, act: act ? 1 : 0, cu, alt, net: r2(net), an: r2(an), dl: r2(act ? net - an : an - net) });

// 목표가에 닿으면 정말 파는 보유인가 (아니면 학습 목표를 안 적고 그림자도 안 채점)
//  📈 tp3 · 🗜 막대(sqzh) · 📦 grid 는 제 규칙으로 팖 · 🏃 ride · 매도 회의 '더 들고 가기'(met.target) 는 목표에서 안 팖
//  ✂ 실전 나눠 사기(ssp.live) · 🐘 나눠 사기(dca) · 나눠 사기(split) 는 다음 체결이 평균·목표를 예전 목표로 다시 씀
export const tgtExit = p => !!p && !p.grid && !p.tp3 && p.via !== 'sqzh' && !p.sqh && p.exitStyle !== 'ride' && !p.met?.target && !p.ssp?.live && !p.dca && !p.split && !p.splitDone && !p.adding;
// 한 길 증명 · 되돌림 (s: 그 길 상태 · xs: 그 길 그림자 줄) → 'live' | 'revert' | null
export function proofLane(s, xs, now = Date.now(), a = replayAdj('mfeTgt', now)) { // ⏩ v228.69 a: 과거 기록 검사 조정 (길마다 같은 조정)
  if (s.live) {
    const L = xs.filter(r => r.act && r.at >= s.liveAt);
    if (L.length >= MT.actN && L.slice(-MT.actN).reduce((q, r) => q + r.dl, 0) < 0) { Object.assign(s, { live: 0, offUntil: now + MT.offMs, why: 'revert', at: now }); return 'revert'; }
    if (a?.vd === 'bad') { // ⏩ 과거 나쁨: 이미 실전이어도 그림자가 엄한 t 를 넘어야 계속 (아니면 그림자로)
      const ts = tStat(xs.filter(r => !r.act).map(r => r.dl)); s.last = ts;
      if (!(ts.n >= rpMinN(MT.proofN, a) && ts.mean > 0 && ts.t > rpT(MT.tMin, a))) { Object.assign(s, { live: 0, why: 'replay', at: now }); return 'replay'; }
    }
    return null;
  }
  if (now < (+s.offUntil || 0)) return null;
  const ts = tStat(xs.filter(r => !r.act).map(r => r.dl));
  s.last = ts;
  if (ts.n >= rpMinN(MT.proofN, a) && ts.mean > 0 && ts.t > rpT(MT.tMin, a)) { Object.assign(s, { live: 1, liveAt: now, why: 'proof', at: now }); return 'live'; }
  return null;
}
// 길마다 증명 → [[길, 'live'|'revert'], ...] (바뀐 길만)
export function proofStep(v, now = Date.now()) {
  const lns = (v.st.lns ||= {}), by = new Map(), out = [];
  for (const r of v.sh) { const k = String(r.ln || '?'); if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
  for (const k of new Set([...by.keys(), ...Object.keys(lns)])) {
    const s = (lns[k] ||= { live: 0, liveAt: 0, offUntil: 0 }), r = proofLane(s, by.get(k) || [], now);
    if (r) out.push([k, r]);
  }
  return out;
}
export const laneLive = (v, ln) => !!v?.st?.lns?.[ln]?.live;

// 보유 카드 한 줄 (폰 · 서버 보기 둘 다: p.mft = { L, act, t0 })
export function mfeLine(p) {
  const m = p?.mft; if (!(+m?.L > 0) || !(+p.entry > 0)) return '';
  const now = +p.target > 0 ? r2((p.target / p.entry - 1) * 100) : null;
  return m.act ? `📏 학습 목표 +${r2(m.L)}% 적용 (예전 +${r2(m.t0)}%)` : `📏 학습 목표 +${r2(m.L)}%${now != null ? ` (지금 +${now}%)` : ''}`;
}

// 📋 장치 현황판 한 줄: 길마다 그림자 n/30 · 평균 · t · 실전 (🎯 유진 길 먼저)
const LN_KO = { desk: '🎯 유진', meet: '회의', big: '🐘 큰 코인' };
export function mfeBoard(cfg, v = mtLoad(), now = Date.now()) {
  const md = mtMode(cfg); if (md === 'off') return '📏 학습 목표가: ⚙ 끔';
  const by = new Map(); for (const r of v.sh || []) { const k = String(r.ln || '?'); if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
  const lns = v.st?.lns || {}, ks = [...new Set(['desk', ...by.keys(), ...Object.keys(lns)])].sort((a, b) => (a === 'desk' ? -1 : b === 'desk' ? 1 : (by.get(b)?.length || 0) - (by.get(a)?.length || 0))).slice(0, 4);
  const one = k => {
    const s = lns[k] || {}, xs = by.get(k) || [], ts = tStat(xs.filter(r => !r.act).map(r => r.dl));
    if (md === 'auto' && s.live) { const a = xs.filter(r => r.act && r.at >= (s.liveAt || 0)).slice(-MT.actN); return `${LN_KO[k] || k} ✓ 실전 ${a.length}번 합 ${r2(a.reduce((q, r) => q + r.dl, 0))}%p`; }
    const off = now < (+s.offUntil || 0) ? ' ↩ 되돌림' : '';
    return `${LN_KO[k] || k} 그림자 ${Math.min(ts.n, MT.proofN)}/${MT.proofN} · ${ts.mean > 0 ? '+' : ''}${r2(ts.mean)}%p · t ${ts.t}${off}`;
  };
  return `📏 학습 목표가: ${ks.map(one).join(' · ')}${md === 'shadow' ? ' · ⚙ 그림자만' : ''}`;
}

// ── 엔진 메서드 · 어떤 오류도 매매로 안 던짐 ─────────────────────────────
const quiet = () => { try { return srvView() || roWatch(); } catch { return false; } };
export const methods = {
  mfeV() { if (!this._mfeV) { this._mfeV = mtLoad(); if (!this._mfeV.bf) { try { backfill(this._mfeV, jTrades()); mtSave(this._mfeV); } catch { /* 처음 채우기 실패: 새 거래부터 */ } } } return this._mfeV; },
  // 보유 하나 보기: 처음이면 학습 목표를 정함 (증명됐으면 새 매수 목표만 바꿈) · 그 뒤로는 최고·최저와 목표 찍은 때
  mfeSync(pos, px, now = Date.now()) {
    try {
      if (!pos || pos.srv || pos.mode === 'hand' || !(+pos.entry > 0) || quiet()) return;
      (this._mfeP ||= new Map()).set(pos.id, pos);
      let m = pos.mft;
      if (!m || m.o !== pos.openedAt) {
        const e = +pos.entry, t0 = +pos.target > 0 ? r2((pos.target / e - 1) * 100) : null;
        m = pos.mft = { o: pos.openedAt, e, t0, h: e, l: e, h0: 0 };
        const mode = mtMode(this.cfg);
        if (mode !== 'off' && t0 > 0 && tgtExit(pos)) {
          const v = this.mfeV(), c = costOf(pos.market, this.cfg, { book: false }), ln = laneOf(pos);
          const lt = learnTarget(v.rows, { ln, m: pos.market, cur: t0, cost: c });
          if (lt) {
            const act = mode === 'auto' && laneLive(v, ln) && !pos.tf?.act && now - (+pos.openedAt || now) < MT.firstMs && !pos.partialDone && !pos.checked && !pos.ran && !pos.ride && !pos.halfDone;
            Object.assign(m, { L: lt.L, p: lt.p, n: lt.n, nc: lt.nc, c, ln, act: act ? 1 : 0 });
            if (act) { pos.target = e * (1 + lt.L / 100); if (pos.lad?.st === 'wait') pos.lad.tp = lt.L; } // 🔧 v228.64 🪜 유진 나눠 사기 ② 체결이 예전 목표로 다시 쓰지 않게
            m.cu = act ? lt.L : t0; m.alt = act ? t0 : lt.L;
            m.ap = e * (1 + m.alt / 100); m.cp = e * (1 + m.cu / 100);
          }
        }
      }
      if (+px > 0) {
        if (px > m.h) m.h = +px; if (px < m.l) m.l = +px;
        if (m.t0 > 0 && px >= m.e * (1 + m.t0 / 100)) m.h0 = 1;
        if (m.ap && !m.hA && px >= m.ap) m.hA = now;
        if (m.cp && !m.hC && px >= m.cp) m.hC = now;
      }
    } catch { /* 기록만 */ }
  },
  // 5초 틱: 보유 길 · 판 뒤 길 (30초마다 시세) · 증명 (10분마다)
  async mfeTick(now = Date.now()) {
    try {
      if (quiet()) return;
      for (const p of this.st?.positions || []) this.mfeSync(p, this.prices?.[p.market], now);
      if (mtMode(this.cfg) === 'off') return;
      const v = this.mfeV();
      if (v.pend.length && !this._mfeBusy && now - (this._mfePx || 0) >= MT.pxEveryMs && this.api?.ticker) {
        this._mfePx = now; this._mfeBusy = 1;
        const ms = [...new Set(v.pend.map(p => p.m))];
        let px = {};
        try { const ts = await this.api.ticker(ms); for (const t of [].concat(ts || [])) if (t?.market) px[t.market] = +t.trade_price; } catch { px = {}; } finally { this._mfeBusy = 0; }
        let ch = 0;
        v.pend = v.pend.filter(p => {
          const r = pendStep(p, px[p.m] || 0, now);
          if (!r) return true;
          if (r.an != null) v.sh.push(shRow({ ...p.row, an: r.an })); ch = 1; return false;
        });
        if (ch) { this.mfeProof(now, v); mtSave(v); }
      }
      if (now - (this._mfePf || 0) >= MT.proofEveryMs) { this._mfePf = now; if (this.mfeProof(now, v)) mtSave(v); }
    } catch { /* 기록만 */ }
  },
  mfeProof(now, v = this.mfeV()) {
    const lns = (v.st.lns ||= {});
    if (mtMode(this.cfg) !== 'auto') { let ch = null; for (const s of Object.values(lns)) if (s?.live) { s.live = 0; ch = 'off'; } return ch; }
    const rs = proofStep(v, now);
    for (const [ln, r] of rs) {
      const s = lns[ln];
      if (r === 'live') this.ui?.say?.('WATCH', `📏 [${ln}] 학습 목표가 증명됨 (그림자 ${s.last?.n}번 · 평균 +${s.last?.mean}%p · t ${s.last?.t}): 이제 이 길 새 매수 목표만 코인별 학습 목표로 (손절·추적·본전·시간 정리는 그대로).`);
      if (r === 'revert') this.ui?.say?.('WATCH', `📏 [${ln}] 학습 목표 실전 최근 ${MT.actN}번이 예전 목표보다 못해서 이 길만 3일 동안 예전 목표로 되돌립니다 (그림자 기록은 계속).`);
      if (r === 'replay') this.ui?.say?.('WATCH', `📏 [${ln}] ⏩ 과거 기록 검사가 '과거 나쁨'이라 그림자가 더 엄한 기준(t ${s.last?.t})을 넘을 때까지 예전 목표로 돌립니다 (그림자 기록은 계속).`);
    }
    return rs.length ? rs : null;
  },
  // 거래 끝 (addCum 앞): 일지에 mfe·mae · 배울 줄 · 그림자 채점
  mfeClose(t, now = Date.now()) {
    try {
      const pos = t && t.pid != null ? this._mfeP?.get(t.pid) : null;
      if (!pos || pos.srv || quiet()) return;
      this._mfeP.delete(t.pid);
      if (t.gone || t.mode === 'hand') return;
      const m = pos.mft; if (!m) return;
      const e = +pos.entry || m.e, hi = Math.max(m.h, +pos.maxPx || 0, +pos.wsPeak || 0, +t.exit || 0), lo = Math.min(m.l, +t.exit > 0 ? +t.exit : m.l);
      const mfe = r2(Math.max(0, (hi / e - 1) * 100)), mae = r2(Math.min(0, (lo / e - 1) * 100));
      Object.assign(t, { mfe, mae, ...(m.t0 > 0 ? { mfeHit: hi >= e * (1 + m.t0 / 100) || m.h0 ? 1 : 0 } : {}), ...(m.L > 0 ? { mt: { L: m.L, t0: m.t0, act: m.act ? 1 : 0 } } : {}), ...(fin(m.c) ? { mtc: m.c } : {}) });
      const v = this.mfeV(), row = rowOfTrade({ ...t, maxPct: mfe });
      if (row) v.rows.push({ ...row, at: now });
      // 🔧 v228.45 검사: 보유 중 목표가 파는 자리가 아니게 됐거나(📈·🏃·회의 더 들고 가기) 평균값이 바뀌었으면(더 사기) 그림자·증명에 안 넣음
      const same = m.e > 0 && Math.abs(e / m.e - 1) < 1e-4 && (!m.act || Math.abs((+pos.target || 0) / (m.e * (1 + m.cu / 100)) - 1) < 1e-4);
      if (m.L > 0 && mtMode(this.cfg) !== 'off' && fin(+t.pct) && same && tgtExit(pos) && !pos.tf?.act) { // 🎯 v228.91 🎯 가 목표를 바꾼 보유는 실제 결과가 cu 목표 것이 아님 → 짝에서 뺌
        const base = { at: now, ln: m.ln, m: t.market, act: m.act, cu: m.cu, alt: m.alt, net: +t.pct };
        const s = simAlt({ cu: m.cu, alt: m.alt, net: +t.pct, c: m.c, hA: !!m.hA, hC: !!m.hC, e: m.e, x: +t.exit, sl: +pos.stop });
        if (s.an != null) v.sh.push(shRow({ ...base, an: s.an }));
        else if (s.pend) {
          const hold = +pos.maxMin > 0 ? +pos.maxMin : pos.scalp && !pos.big4 ? SCALP.maxMin : MT.swingMin, // 🔧 v228.64 유진(데스크)은 30분 규칙 그대로 (60분으로 더 보지 않음)
                until = Math.min(now + MT.pendMaxMs, Math.max(now + 5 * 60e3, (+pos.openedAt || now) + hold * 60e3));
          v.pend.push({ m: t.market, ...s.pend, until, row: base });
        }
        this.mfeProof(now, v);
      }
      mtSave(v);
    } catch { /* 기록만 */ }
  },
};
// 설치 (engine.js 맨 끝에서 한 번): 틱 앞 · 빠른 감시 앞 · 누적 기록 앞 (본문은 그대로)
export function installMfe(P) {
  if (P.__mfe) return; P.__mfe = 1;
  try { installDeskLock(P); } catch { /* 🔒 없어도 학습 목표는 그대로 */ }
  try { installTpLimit(P); } catch { /* 🎯 없어도 학습 목표는 그대로 (예전처럼 목표가에 시장가) */ }
  Object.assign(P, methods, tfMethods);
  const t0 = P.tick, f0 = P.fastCheck, a0 = P.addCum;
  P.tick = function (...a) { try { this.tgfTick()?.catch?.(() => {}); } catch { /* 🎯 기록만 (tgfSync 가 📏 mfeSync 를 먼저 부름) */ } try { this.mfeTick()?.catch?.(() => {}); } catch { /* 기록만 (기다리지 않음: 판 뒤 시세는 뒤에서) */ } return t0.apply(this, a); };
  if (f0) P.fastCheck = function (pos, px, ...a) { try { this.mfeSync(pos, px); } catch { /* 기록만 */ } try { this.tgfSync(pos); } catch { /* 🎯 기록만 (📏 다음: 📏 가 바꾼 보유는 안 바꿈) */ } return f0.call(this, pos, px, ...a); };
  P.addCum = function (t, ...a) { try { this.tgfClose(t); } catch { /* 🎯 기록만 (📏 앞: 일지 tf.act 를 📏 가 봄) */ } try { this.mfeClose(t); } catch { /* 기록만 */ } return a0.call(this, t, ...a); };
}
