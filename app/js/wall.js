// 🧱 v210 호가 벽 매매 (실시간 호가 · AI 0원 · 순수 계산 + 작은 저장 'wallLog')
//  벽: 지금 값에서 0.6% 안 호가 한 줄의 양이 max(위 15줄 양 가운데값 × 5, 200만 원) 이상 · 20초 넘게 계속 있어야 '버티는 벽'
//   · 가짜 벽 거르기: 생겼다 사라짐을 셈 → 1분 안에 2번 넘게 깜빡이면 안 믿음 · 사라지면 처음부터 다시 20초 · 1초에 한 번만 셈 (메시지마다 무거운 일 없음)
//   · 사라진 벽: 그 값까지 가격이 내려왔으면 '먹힘'(filled) · 아니면 '빠짐'(pulled)
//  쓰임 ① 매수 도움 (그림자 → 증명): 이미 산다고 정한 후보 바로 아래 버티는 매수벽 → 손절 = 벽 − max(0.1%, 1호가, 0.15 ATR)
//        계획 손절보다 좁을 때만 (넓히지 않음 · 최소 폭 = max(0.3%, 호가 차이 × 2, 왕복 비용)) · 같은 손실 한도로 크기 ×최대 1.5 (한 코인 한도·현금 안)
//        평소엔 '그랬다면'만 적음 → 30줄↑ · 평균(벽 손절 − 실제) ≥ 0 · t ≥ 1.5 · 🧪 운 거르기 통과일 때만 실제로 좁힘
//      ② 막기 (바로 실전): 산 값 +0.3% 안 버티는 매도벽 · 또는 목표 전 매도벽까지 보상÷위험 < 1.2 → 안 삼 ('🧱 위 매도벽')
//      ③ 지키기 (바로 실전): 보유 중 받치던 매수벽이 빠졌고(먹힌 게 아님) 지금 값이 벽 +0.3% 안 → 손절선을 벽 아래로 올림 ('🧱 받침 벽 빠짐') · 올리기만
import { load, save } from './store.js';
import { tickOf } from './tickfix.js';
import { roundTripPct } from './risk.js';
import { statA, aggSum, verdict } from './robust.js';
import { refLive } from './labrf.js'; // 🧮 v228.92 증명 심판 (그림자 → 실전으로 바뀔 때만)

export const WL = Object.freeze({
  nearPct: 0.6, topN: 15, medK: 5, minKRW: 2e6, holdMs: 20e3, goneMs: 3e3, flickMs: 60e3, flickMax: 2, everyMs: 1000, freshMs: 5000,
  askNear: 0.3, rrMin: 1.2, pullNear: 0.3, padPct: 0.1, padAtrK: 0.15, minDist: 0.3, maxX: 1.5,
  minRows: 30, tMin: 1.5, keep: 300, evKeep: 20, key: 'wallLog', bookMax: 10, proofMs: 10 * 60e3,
  stillK: 0.5, slip0: 0.1, liveN: 15, liveMin: 5, liveDays: 14, pendMs: 10 * 60e3, pendBigMs: 6 * 3600e3,
});
const fin = Number.isFinite;
const r3 = x => +(+x).toFixed(3);
const S = new Map(); // market → { at, bid, ask, w: Map, fl: Map, ev: [] }
const wlPendOf = e => (e?.st && typeof e.st === 'object' ? (e.st.wlPend ||= {}) : (e.wlPend ||= {})); // 🔧 v210 검사: 저장되는 상태에 (앱을 다시 켜도)
export const wallClear = () => { S.clear(); PROOF = null; };

// 빗썸 원화 호가 단위 (대략 · 패딩 계산용) → 📐 v228.111 tickfix.js 로 옮김 (risk.js 도 같이 씀 · 이름 그대로 다시 내보냄)
export { tickOf };
const med = a => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };

// 호가 목록 → 벽 후보 (그 순간) { bid, ask, mid, bids:[{p,sz,krw}], asks:[…] } · 깨졌으면 null
export function wallScan(units, o = {}) {
  const K = { ...WL, ...o };
  if (!Array.isArray(units) || !units.length) return null;
  const U = units.slice(0, K.topN).map(u => ({ ap: +(u?.ask_price ?? u?.ap), bp: +(u?.bid_price ?? u?.bp), as: +(u?.ask_size ?? u?.as), bs: +(u?.bid_size ?? u?.bs) }));
  const bid = U[0].bp, ask = U[0].ap;
  if (!(bid > 0 && ask > 0) || bid > ask) return null;
  const mid = (bid + ask) / 2, lo = mid * (1 - K.nearPct / 100), hi = mid * (1 + K.nearPct / 100);
  const side = (px, sz, inR) => {
    const L = U.map(u => ({ p: u[px], sz: u[sz] })).filter(x => x.p > 0 && fin(x.sz) && x.sz >= 0);
    const thr = med(L.map(x => x.sz)) * K.medK;
    return L.filter(x => inR(x.p) && x.sz > 0 && x.sz >= thr && x.p * x.sz >= K.minKRW).map(x => ({ p: x.p, sz: x.sz, krw: Math.round(x.p * x.sz) }));
  };
  // 🔧 v210 검사: 보이는 호가 범위(bMin·aMax) · 줄마다 양(lvB·lvA) → '빠짐' 판정에 씀
  const lvB = new Map(), lvA = new Map(); let bMin = Infinity, aMax = 0;
  for (const u of U) { if (u.bp > 0 && fin(u.bs)) { lvB.set(u.bp, u.bs); bMin = Math.min(bMin, u.bp); } if (u.ap > 0 && fin(u.as)) { lvA.set(u.ap, u.as); aMax = Math.max(aMax, u.ap); } }
  return { bid, ask, mid, lo, hi, bMin, aMax, lvB, lvA, bids: side('bp', 'bs', p => p >= lo && p < mid), asks: side('ap', 'as', p => p <= hi && p > mid) };
}

// 받은 호가 한 건 (1초에 한 번만 셈) → 벽 기록 갱신 · 사라진 버티던 벽은 사건(ev)으로
export function wallFeed(m, units, now = Date.now(), o = {}) {
  const K = { ...WL, ...o };
  let s = S.get(m);
  if (s && now - s.at < K.everyMs) return s;
  const x = wallScan(units, K);
  if (!x) return s || null;
  if (!s) { s = { at: 0, bid: 0, ask: 0, w: new Map(), fl: new Map(), ev: [] }; S.set(m, s); }
  s.at = now; s.bid = x.bid; s.ask = x.ask;
  const seen = new Set();
  for (const [sd, L] of [['b', x.bids], ['a', x.asks]]) for (const v of L) {
    const k = sd + v.p; seen.add(k);
    const w = s.w.get(k);
    if (w) { w.last = now; w.sz = v.sz; w.krw = v.krw; w.miss = 0; }
    else {
      const fl = (s.fl.get(k) || []).filter(t => now - t <= K.flickMs);
      s.w.set(k, { sd, p: v.p, sz: v.sz, krw: v.krw, first: now, last: now, flk: fl.length, miss: 0 });
    }
  }
  for (const [k, w] of s.w) {
    if (seen.has(k)) continue;
    if (!w.miss) { w.miss = now; w.bAt = x.bid; w.aAt = x.ask; }
    else { w.bAt = Math.min(w.bAt, x.bid); w.aAt = Math.max(w.aAt, x.ask); }
    if (now - w.last <= K.goneMs) continue;
    s.w.delete(k);
    const fl = (s.fl.get(k) || []).filter(t => now - t <= K.flickMs); fl.push(now); s.fl.set(k, fl);
    if (w.last - w.first >= K.holdMs && w.flk < K.flickMax) {
      const filled = w.sd === 'b' ? Math.min(w.bAt, x.bid) <= w.p : Math.max(w.aAt, x.ask) >= w.p;
      // 🔧 v210 검사: '빠짐'은 그 값이 지금 보이는 호가·0.6% 띠 안에 있고 그 줄 양이 벽의 절반 밑으로 줄었을 때만 (값이 움직여 띠·15줄 밖으로 나감 · 다른 줄이 커져 문턱 밑 = 'out')
      const inView = w.sd === 'b' ? w.p >= x.lo && w.p >= x.bMin : w.p <= x.hi && w.p <= x.aMax, lv = (w.sd === 'b' ? x.lvB : x.lvA)?.get(w.p), still = fin(lv) && lv >= w.sz * K.stillK;
      s.ev.push({ sd: w.sd, p: w.p, at: now, how: filled ? 'filled' : inView && !still ? 'pulled' : 'out', krw: w.krw });
      if (s.ev.length > K.evKeep) s.ev.splice(0, s.ev.length - K.evKeep);
    }
  }
  if (s.fl.size > 60) for (const [k, a] of s.fl) if (!a.some(t => now - t <= K.flickMs)) s.fl.delete(k);
  return s;
}
const okW = (w, now, K) => now - w.first >= K.holdMs && now - w.last <= K.goneMs && w.flk < K.flickMax;
// 지금 버티는 벽 { fresh, bid:[높은 값 먼저], ask:[낮은 값 먼저], bidPx, askPx }
export function wallsNow(m, now = Date.now(), o = {}) {
  const K = { ...WL, ...o }, s = S.get(m);
  if (!s || !(now - s.at <= K.freshMs)) return { fresh: false, bid: [], ask: [] };
  const L = [...s.w.values()].filter(w => okW(w, now, K));
  return { fresh: true, bidPx: s.bid, askPx: s.ask, bid: L.filter(w => w.sd === 'b').sort((a, b) => b.p - a.p), ask: L.filter(w => w.sd === 'a').sort((a, b) => a.p - b.p) };
}
// 그 벽이 그 시각 뒤에 빠졌는지 (먹힌 건 아님)
export function wallPulled(m, p, since = 0) {
  const s = S.get(m);
  if (s?.w?.has('b' + p)) return false; // 🔧 v210 검사: 같은 값에 벽이 다시 있으면 빠짐 아님
  return !!s && s.ev.some(e => e.sd === 'b' && e.how === 'pulled' && e.at >= since && Math.abs(e.p - p) <= Math.abs(p) * 1e-9);
}
// 벽 아래 손절가 = 벽 − max(0.1%, 1호가, 0.15 ATR) (ATR 을 모르면 계획 손절 ÷ 1.5 로 어림)
export function wallStopPx(wp, px, atrPct, stopPct, o = {}) {
  const K = { ...WL, ...o }, atr = fin(+atrPct) && atrPct > 0 ? +atrPct : fin(+stopPct) && stopPct > 0 ? stopPct / 1.5 : 0;
  return wp - Math.max(wp * K.padPct / 100, tickOf(wp), px * K.padAtrK * atr / 100);
}

// 매수 앞 판단 (순수): { block: '' | 이유, tight: null | { s, ds, d0, x, w }, w: 받치는 매수벽 값 | 0 }
//  plan: { stopPct, targetPct, atrPct } · o: { sp(호가 차이 %), rt(왕복 비용 %) }
export function wallEntry(W, px, plan = {}, o = {}) {
  const K = { ...WL, ...o }, out = { block: '', tight: null, w: 0 };
  if (!W?.fresh || !(px > 0)) return out;
  const d0 = +plan.stopPct, tp = +plan.targetPct, rt = fin(+o.rt) ? +o.rt : 0, sp = fin(+o.sp) ? +o.sp : 0;
  // ① 받치는 매수벽 (가장 가까운)
  const bw = W.bid.find(w => w.p < px && w.p >= px * (1 - K.nearPct / 100));
  if (bw) {
    out.w = bw.p;
    if (d0 > 0) {
      const s = wallStopPx(bw.p, px, plan.atrPct, d0, K), ds = (px - s) / px * 100, minD = Math.max(K.minDist, 2 * sp, rt);
      if (s > 0 && ds < d0 - 1e-6 && ds >= minD - 1e-9) out.tight = { s, ds: r3(ds), d0: r3(d0), x: r3(Math.min(K.maxX, (d0 + rt) / (ds + rt))), w: bw.p };
    }
  }
  // ② 위 매도벽
  const stopEff = out.tight && o.live ? out.tight.ds : d0;
  for (const a of W.ask) {
    if (a.p < px * (1 - 1e-3)) continue;
    const up = (a.p / px - 1) * 100;
    if (up <= K.askNear + 1e-9) { out.block = `🧱 위 매도벽: ${(up >= 0 ? '+' : '')}${up.toFixed(2)}% 에 ${Math.round(a.krw / 1e4).toLocaleString()}만 원 매도벽이 ${K.holdMs / 1e3}초 넘게 버팀 → 안 삼`; break; }
    if (tp > 0 && stopEff > 0 && up < tp) {
      const rr = up / stopEff;
      if (rr < K.rrMin) { out.block = `🧱 위 매도벽: 목표(+${tp.toFixed(2)}%) 전 +${up.toFixed(2)}% 매도벽까지 보상÷위험 ${rr.toFixed(2)} < ${K.rrMin} → 안 삼`; break; }
    }
  }
  return out;
}

// ── 그림자 기록 · 증명 ─────────────────────────────────────────────────────
export function wlLoad() { try { const v = load(WL.key, null); return v && typeof v === 'object' && Array.isArray(v.rows) ? v : { rows: [], blk: 0, pull: 0, tight: 0 }; } catch { return { rows: [], blk: 0, pull: 0, tight: 0 }; } }
export function wlSave(v) { try { v.rows = v.rows.slice(-WL.keep); save(WL.key, v); } catch { /* 기록만 */ } return v; }
// 거래 하나 채점: 그랬다면(벽 손절) − 실제 (같은 금액 · ×1 기준 %) · 벽 손절에 닿았으면 −(벽 손절 폭 + 비용 + 손절 미끄러짐)
//  🔧 v210 검사: 크기 ×x 는 빼고 '좁힌 손절' 효과만 봄 (원래 전략이 + 라는 이유로 통과하지 않게) · 닿음은 실시간 체결·1분봉 저가까지 본 최저(lo)
export function wlGrade(wl, pct, rt = 0, slip = 0) {
  if (!wl || !(wl.ds > 0) || !fin(+pct)) return null;
  const hit = fin(wl.lo) && wl.lo <= wl.s, sl = fin(+slip) && slip > 0 ? +slip : 0;
  const would = hit ? -(wl.ds + rt + sl) : pct;
  return { hit: hit ? 1 : 0, would: r3(would), diff: r3(would - pct) };
}
let PROOF = null;
// 증명: 그림자 30줄↑ · 평균(그랬다면 − 실제) ≥ 0 · t ≥ 1.5 · 🧪 운 거르기(앞학습·뒤시험) 통과
export function wlProof(v = wlLoad(), now = Date.now(), o = {}) {
  const K = { ...WL, ...o };
  if (!o.fresh && PROOF && now - PROOF.at < K.proofMs) return PROOF;
  const R = (v.rows || []).filter(r => !r.live && fin(r.diff));
  const st = statA(aggSum(R.map(r => [1, r.diff, r.diff * r.diff])));
  let ok = false, why, rb = null;
  if (st.n < K.minRows) why = `그림자 ${st.n}/${K.minRows}줄`;
  else if (!(st.m >= 0)) why = `벽 손절이 평균 ${st.m}% 손해`;
  else if (!(st.t >= K.tMin)) why = `t ${st.t} < ${K.tMin} (운일 수 있음)`;
  else {
    rb = verdict(R.map(r => ({ t: r.t, net: r.diff })));
    ok = rb.st === 'ok'; why = ok ? `평균 +${st.m}% · t ${st.t} · ${rb.badge}` : `🧪 운 거르기 ${rb.st === 'few' ? '표본 부족' : '안 됨'} (${rb.why})`;
  }
  // 🔧 v210 검사: 실전 전환 뒤 최근 실전 줄(14일 안 15개 · 5개↑) 합계가 − 면 그림자로 되돌림
  const L = (v.rows || []).filter(r => r.live && fin(r.pct) && now - (r.t || 0) <= K.liveDays * 86400e3).slice(-K.liveN), ls = r3(L.reduce((a, r) => a + r.pct, 0));
  if (ok && L.length >= K.liveMin && ls < 0) { ok = false; why = `실전 최근 ${L.length}번 합계 ${ls}% → 그림자로 되돌림`; }
  PROOF = { at: now, ok, why, n: st.n, m: st.m, t: st.t };
  return PROOF;
}
export function wallBoardText(v = wlLoad(), now = Date.now()) {
  const p = wlProof(v, now), live = (v.rows || []).filter(r => r.live).length;
  return `🧱 호가 벽: 위 매도벽으로 안 산 ${v.blk || 0}번 · 받침 벽 빠져 손절 올림 ${v.pull || 0}번 · 벽 아래 손절 ${p.ok ? `🟢 실전 (${live}번)` : `그림자 (${p.why})`}${v.blind ? ` · 호가를 못 봐 벽 판단 없이 산 ${v.blind}번 (실시간 호가는 앞 ${WL.bookMax}개만)` : ''}`;
}

// ── 엔진 메서드 ────────────────────────────────────────────────────────────
export const methods = {
  // 호가 한 건 → 벽 기록 (1초에 한 번 · 실패해도 매매 그대로)
  wallSee(b) { try { if (this.cfg?.wallTrade !== 'off') wallFeed(b.market, b.units, b.at || Date.now()); } catch { /* 보조 */ } },
  wallLive(now = Date.now()) { const p = wlProof(undefined, now); return refLive('wlProof', p.ok, () => ({ t: p.t, df: (p.n || 0) - 1, n: p.n, rows: (wlLoad().rows || []).filter(r => !r.live && fin(r.diff)).map(r => ({ m: r.m, at: r.t, v: r.diff })) }), { ko: '🧱 벽 아래 손절', now }); }, // 🧮 v228.92 심판
  // 매수 앞 (broker.preBuy · 호가 관문 다음): '' | 안 사는 이유 | { krw, stopPx } (증명된 뒤 벽 손절로 크기 ↑)
  //  🔧 v210 검사: 대기값(wlPend)은 저장되는 상태(st)에 · 들어오자마자 그 코인 예전 대기값을 지움 (예전 매수의 벽 손절이 다음 매수에 붙지 않게)
  async wallGate(m, krw = 0, px = 0, plan = {}, now = Date.now()) {
    const P = wlPendOf(this);
    delete P[m];
    for (const [k, x] of Object.entries(P)) if (!(now - (x?.at || 0) <= WL.pendBigMs)) delete P[k];
    if (this.cfg?.wallTrade === 'off' || this.cfg?.mode === 'hand' || !(px > 0)) return '';
    const W = wallsNow(m, now);
    if (!W.fresh) { if (!plan?.held) { const v = wlLoad(); v.blind = (v.blind || 0) + 1; wlSave(v); } return ''; } // 🔧 v210 검사: 호가를 못 봐 벽 판단 없이 산 횟수 (현황판)
    const live = this.wallLive(now), sp = W.bidPx > 0 && W.askPx > 0 ? (W.askPx - W.bidPx) / ((W.askPx + W.bidPx) / 2) * 100 : 0, rt = roundTripPct(this.cfg || {});
    const d = wallEntry(W, px, plan, { sp, rt, live });
    if (d.block) { const v = wlLoad(); v.blk = (v.blk || 0) + 1; wlSave(v); this.ui?.say?.('GUARD', `${m.slice(4)} ${d.block}`); return d.block; }
    if (plan?.held) return ''; // 가진 코인 더 사기: 막기만 (크기·손절 그대로)
    P[m] = { at: now, w: d.w, sp: r3(sp), rt: r3(rt), ...(d.tight ? { s: d.tight.s, ds: d.tight.ds, d0: d.tight.d0, x: d.tight.x, live: live ? 1 : 0 } : {}) };
    if (!d.tight || !live || plan?.noUp) return ''; // 🔧 v213 검사: 🔥 급등 자리 매수는 크기 안 키움 (늘 ×0.5)
    // 🟢 증명됨: 같은 손실 한도로 크기 ↑ (×최대 1.5 · 한 코인 한도 · 현금 안) · 손절은 사자마자 벽 아래로 (wallHold · 대기값은 저장돼 앱을 다시 켜도 붙음)
    const eq = Math.min(this.equity?.() ?? this.cfg.capitalKRW, (this.cfg.capitalKRW || 0) * 2), cap = eq * (+this.cfg.maxPositionPct || 0) / 100;
    let cash = 0; try { cash = await this.broker.cashKRW(this.st); } catch { cash = 0; } // 현금을 못 읽으면 크기 안 키움
    const held = (this.st?.positions || []).filter(p => p.market === m).reduce((a, p) => a + (+p.cost || 0), 0), rm = typeof this.lotRoom === 'function' ? this.lotRoom({ market: m, mode: this.cfg.mode, cost: 0 }) : Infinity /* 🤝 v228.225 다른 갈래가 살 나머지 금액도 뺌 */, k2 = Math.floor(Math.min(krw * d.tight.x, cap - held, rm, (+cash || 0) * 0.995));
    if (k2 > krw) { P[m].krw0 = krw; this.ui?.say?.('GUARD', `🧱 ${m.slice(4)} 바로 아래 매수벽(${Math.round(d.w).toLocaleString()}원) → 손절 −${d.tight.ds}% (계획 −${d.tight.d0}%) · 같은 손실 한도로 ${Math.round(krw).toLocaleString()}→${k2.toLocaleString()}원`); return { krw: k2, stopPx: d.tight.s }; }
    return '';
  },
  // 산 직후 대기값 붙이기 (wallHold · 엔진 save 에서 바로) · 🟢 크기를 키웠으면 손절을 바로 벽 아래로
  wallAttach(pos, px, now = Date.now()) {
    if (!pos || pos.mode === 'hand' || !(px > 0) || pos.wl) return false;
    const P = wlPendOf(this), pd = P[pos.market];
    // 🔧 v210 검사: 크기를 키운 대기값(krw0)은 6시간까지 (지정가 늦은 체결 · 결과를 몰라 나중에 맞춘 포지션 · 앱 재시작) · 아니면 10분
    if (pd && (pos.openedAt || 0) >= pd.at - 5e3 && now - pd.at <= (pd.krw0 ? WL.pendBigMs : WL.pendMs)) {
      pos.wl = { at: pd.at, w: pd.w || 0, ...(pd.s ? { s: pd.s, ds: pd.ds, d0: pd.d0, x: pd.live && pd.krw0 ? pd.x : pd.live ? 1 : pd.x, live: pd.live, lo: px } : {}) };
      delete P[pos.market];
      if (pd.live && pd.s > 0) {
        // 크기를 키웠으면 반드시 벽 손절 (계획한 손실 한도) · 안 키웠으면 지금 값에서 최소 폭(0.3% · 호가 차이 ×2 · 왕복 비용)보다 멀 때만 · 아니면 그림자로 셈
        const minD = Math.max(WL.minDist, 2 * (+pd.sp || 0), +pd.rt || 0), far = pd.s <= px * (1 - minD / 100) + 1e-9;
        if (pd.krw0 || far) { if (!(pos.stop >= pd.s)) { pos.stop = pd.s; if (!(pos.stopHi >= pd.s)) pos.stopHi = pd.s; } } // 좁히기만 (올리기만)
        else pos.wl.live = 0;
      }
    }
    return !!pos.wl;
  },
  // 보유 점검 (빠른 감시 · 5초 점검): 산 직후 벽 기록 붙이기 · 증명됐으면 손절을 벽 아래로 · 받침 벽이 빠지면 손절 올림 (올리기만)
  wallHold(pos, px, now = Date.now()) {
    if (!pos || pos.mode === 'hand' || !(px > 0)) return '';
    this.wallAttach(pos, px, now); // 키운 크기의 손절은 ⚙ 꺼도 붙임
    if (this.cfg?.wallTrade === 'off') return '';
    if (pos.wl?.s && !(pos.wl.lo <= px)) pos.wl.lo = px;
    // 받치는 벽 새로 보기 (없을 때만 · 0.6% 안 가장 가까운 버티는 매수벽)
    const W = wallsNow(pos.market, now);
    if (pos.wl === undefined || (pos.wl && !pos.wl.w)) {
      const bw = W.fresh ? W.bid.find(w => w.p < px && w.p >= px * (1 - WL.nearPct / 100)) : null;
      if (bw) { pos.wl ||= {}; pos.wl.w = bw.p; pos.wl.wAt = now; }
    }
    const w = pos.wl?.w;
    if (w > 0 && !pos.wl.pulled && wallPulled(pos.market, w, pos.wl.wAt || pos.wl.at || pos.openedAt || 0) && px <= w * (1 + WL.pullNear / 100)) {
      pos.wl.pulled = now;
      // 🔧 v210 검사: 지금 값에서 최소 폭(0.3% · 호가 차이 ×2 · 왕복 비용) 아래로 자름 (지금 값 위·호가 잡음 안에 손절을 걸지 않게)
      const sp = W.fresh && W.bidPx > 0 && W.askPx > 0 ? (W.askPx - W.bidPx) / ((W.askPx + W.bidPx) / 2) * 100 : 0, minD = Math.max(WL.minDist, 2 * sp, roundTripPct(this.cfg || {}));
      const s = Math.min(wallStopPx(w, px, null, pos.initStop > 0 && pos.entry > 0 ? (1 - pos.initStop / pos.entry) * 100 : 1), px * (1 - minD / 100));
      const v = wlLoad(); v.pull = (v.pull || 0) + 1; wlSave(v);
      if (s > (pos.stop || 0)) { pos.stop = s; if (!(pos.stopHi >= s)) pos.stopHi = s; this.ui?.say?.('WATCH', `🧱 받침 벽 빠짐: ${pos.name || pos.market} 바로 아래 매수벽(${Math.round(w).toLocaleString()}원)이 체결 없이 빠졌어요 → 손절선을 ${Math.round(s).toLocaleString()}원으로 올림 (올리기만)`); return 'pull'; }
      return 'seen';
    }
    return '';
  },
  // 실시간 체결·1분봉 저가 → 벽 손절 닿음 판정용 최저 (계산만)
  wallLow(m, lo) { if (!(lo > 0)) return; for (const p of this.st?.positions || []) if (p.market === m && p.wl?.s && !(p.wl.lo <= lo)) p.wl.lo = lo; },
  // 거래 끝: 그림자 채점 (그랬다면 − 실제)
  wallClose(pos, trade, now = Date.now()) {
    try {
      const wl = pos?.wl; if (!wl?.s || !fin(+trade?.pct)) return null;
      const v = wlLoad();
      if (wl.live) { v.rows.push({ t: now, m: pos.market, live: 1, pct: +trade.pct, ds: wl.ds }); v.tight = (v.tight || 0) + 1; wlSave(v); PROOF = null; return null; }
      const g = wlGrade(wl, +trade.pct, roundTripPct(this.cfg || {}), fin(+trade.overStop) && trade.overStop > 0 ? +trade.overStop : WL.slip0); // 손절 미끄러짐: 이 거래에서 잰 값 · 없으면 0.1%
      if (!g) return null;
      v.rows.push({ t: now, m: pos.market, d0: wl.d0, ds: wl.ds, x: wl.x, pct: +trade.pct, ...g }); wlSave(v); PROOF = null;
      return g;
    } catch { return null; }
  },
};
