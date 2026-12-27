// 🔒 v228.64 유진 목표 근처 이익 잠금 (코드 · AI 0원 · ⚙ deskLock 'auto' 기본 = 그림자 → 증명 뒤 실전 · 'shadow' 기록만 · 'off' 끔)
//  규칙: 데스크 보유의 산 뒤 최고가가 목표까지 거리의 X(기본 70%) 이상 오르면 손절선 = 산 값 + Y(기본 0.5) × (최고 − 산 값)
//        바닥 = 본전 + 비용 (산 값 × (1 + 왕복 비용%)) · 올리기만 (내리지 않음) · 최고가가 오르면 다시 셈 (톱니) · 지금 값보다 높게는 안 걺 (걸자마자 안 팔림)
//        산 값·목표는 지금 보유 값 (더 사기 뒤 평균·새 목표 그대로) · 급한 매도·하루 손실·킬·브레이커는 그대로
//  그림자: ① 데스크 신호 그림자(손절 신호와 같은 1초 lo·hi 길)마다 기본 규칙(손절·0.6R 본전·목표·30분)과 X×Y 9칸 '잠갔다면'을 같이 채점
//          ② 실제 데스크 보유마다 같은 값 길로 9칸 '잠갔다면' − 실제 판 값 (비용은 양쪽 같아서 값 차이만)
//  고르기: 칸마다 잠금이 걸린 줄의 (잠금 − 실제) 합 ÷ (n + 10) (0 쪽으로 줄임) · 30줄↑ 칸 중 가장 큰 칸 (없으면 70%·0.5)
//  증명: 고른 칸이 걸린 줄 30↑ · 평균 > 0 · t > 1 → 실전 (보유 데스크 손절선만 올림)
//  되돌리기: 실전 최근 20번 합(잠금 − 안 잠갔다면) < 0 → 3일 그림자 (그 뒤 다시 증명)
//  저장 'deskLockLog' · 어떤 오류도 매매로 안 던짐
import { refOk } from './labrf.js'; // 🧮 v228.92 증명 심판 (보류면 그림자 그대로 · 다음에 다시)
import { load, save, srvView, roWatch } from './store.js';
import { roundTripPct, isDeskPos } from './risk.js';
import { replayAdj, rpMinN, rpT } from './rpadj.js'; // ⏩ v228.69 과거 기록 검사

export const DL = Object.freeze({
  key: 'deskLockLog', X: 0.7, Y: 0.5, XS: [0.6, 0.7, 0.8], YS: [0.3, 0.5, 0.7], proofN: 30, tMin: 1, actN: 20, offMs: 3 * 864e5, k: 10,
  keep: 600, openMax: 120, pendMax: 40, slip: 0.1, makerMs: 20e3, maxMin: 30, beR: 0.6, gapSkip: 2 * 60e3, proofEveryMs: 60e3, saveMs: 10e3, pendMs: 5e3,
});
export const DL_CELLS = Object.freeze(DL.XS.flatMap(X => DL.YS.map(Y => Object.freeze([X, Y]))));
export const DL_DEF = DL_CELLS.findIndex(([X, Y]) => X === DL.X && Y === DL.Y);
export const DL_MODES = Object.freeze(['auto', 'shadow', 'off']);
export const dlModeOf = cfg => (DL_MODES.includes(cfg?.deskLock) ? cfg.deskLock : 'auto');
const fin = Number.isFinite;
const r2 = x => +(+x).toFixed(2), r3 = x => +(+x).toFixed(3);
const sg = x => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(r2(x))}%`;
const kday = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10);

// 잠금 손절선 (순수): 최고 h 가 목표 거리 X 를 넘었으면 max(본전+비용, e + Y×(h−e)) · 아니면 0
export function lockLevel({ e, tp, h, X = DL.X, Y = DL.Y, rt = 0 } = {}) {
  if (!(e > 0) || !(tp > e) || !(h > e) || h < e + X * (tp - e) - 1e-12) return 0;
  return Math.max(e * (1 + Math.max(0, +rt || 0) / 100), e + Y * (h - e));
}

// ── 저장 ──────────────────────────────────────────────────────────────
const blank = () => ({ v: 1, rows: [], open: [], pend: [], st: {} });
export function dlLoad() {
  try {
    const v = load(DL.key, null); if (!v || typeof v !== 'object') return blank();
    return { ...blank(), ...v, rows: Array.isArray(v.rows) ? v.rows : [], open: Array.isArray(v.open) ? v.open : [], pend: Array.isArray(v.pend) ? v.pend : [], st: v.st && typeof v.st === 'object' ? v.st : {} };
  } catch { return blank(); }
}
export function dlSave(v) { try { v.rows = v.rows.slice(-DL.keep); v.open = v.open.slice(-DL.openMax); v.pend = v.pend.slice(-DL.pendMax); save(DL.key, v); } catch { /* 기록만 */ } return v; }

// ── ① 신호 그림자 (순수): desk shStep 과 같은 체결·손절·본전·목표·30분 규칙 + 칸마다 잠금 ──
export function dlNew({ at, m, bid, ask, mk = 0, s, tg, rt = 0.2 } = {}) {
  if (!(bid > 0 && ask > 0 && s > 0 && tg > 0)) return null;
  return { at, m, bid, ask, mk: mk ? 1 : 0, s: r3(s), tg: r3(tg), rt: r3(rt), st: 'wait' };
}
export function dlStep(o, { px, lo = px, hi = px, now = Date.now() } = {}) {
  if (!o || o.st === 'done') return o;
  if (o.st === 'wait') {
    if (o.mk) { o.e = o.ask; o.oAt = o.at; }
    else if (fin(lo) && lo < o.bid) { o.e = o.bid; o.oAt = now; }
    else if (now - o.at >= DL.makerMs) { o.st = 'done'; o.fill = 0; return o; }
    else return o;
    o.st = 'open'; o.fill = 1; o.h = o.e; o.sp = o.e * (1 - o.s / 100); o.be = 0; o.ls = DL_CELLS.map(() => 0); o.n = DL_CELLS.map(() => null); o.a = DL_CELLS.map(() => 0);
    return o; // 사진 그 순간은 안 봄 (다음 걸음부터 · shStep 과 같음)
  }
  const e = o.e, tp = e * (1 + o.tg / 100), sl = 1 - DL.slip / 100, net = x => r3((x / e - 1) * 100 - o.rt), tOut = now - o.oAt >= DL.maxMin * 60e3;
  // 손절 먼저 (지난 걸음까지의 선) → 목표 → 시간
  if (o.b == null) {
    if (fin(lo) && lo <= o.sp) o.b = net(o.sp * sl);
    else if (fin(hi) && hi >= tp) o.b = net(tp);
    else if (tOut) o.b = net(px * sl);
  }
  for (let i = 0; i < DL_CELLS.length; i++) {
    if (o.n[i] != null) continue;
    const sp = Math.max(o.sp, o.ls[i] || 0);
    if (fin(lo) && lo <= sp) o.n[i] = net(sp * sl);
    else if (fin(hi) && hi >= tp) o.n[i] = net(tp);
    else if (tOut) o.n[i] = net(px * sl);
  }
  // 이번 걸음 최고로 다음 선 (본전 0.6R · 칸마다 잠금 · 올리기만 · 지금 최고보다 낮을 때만)
  if (fin(hi) && hi > o.h) o.h = hi;
  if (!o.be && o.h >= e * (1 + DL.beR * o.s / 100)) { o.be = 1; o.sp = Math.max(o.sp, e * (1 + o.rt / 100)); }
  for (let i = 0; i < DL_CELLS.length; i++) {
    if (o.n[i] != null) continue;
    const [X, Y] = DL_CELLS[i], L = lockLevel({ e, tp, h: o.h, X, Y, rt: o.rt });
    if (L > (o.ls[i] || 0) && L > o.sp && L < o.h) { o.ls[i] = L; o.a[i] = 1; }
  }
  if (o.b != null && o.n.every(x => x != null)) o.st = 'done';
  return o;
}
// 끝난 그림자 → 줄 { t, m, src:'s', d: [칸 − 기본], a: [잠금 걸림] }
export function dlRowOf(o) {
  if (!o || o.st !== 'done' || !o.fill || !Array.isArray(o.n) || !fin(o.b)) return null;
  return { t: o.at, m: o.m, src: 's', d: o.n.map(x => r3(x - o.b)), a: o.a.slice(), ...(o.lv ? { lv: 1 } : {}) };
}

// ── ② 실제 보유 길 (순수): 칸마다 잠금 선 · 걸렸으면 그 값 ──────────────
export function dlPosInit(pos) {
  return { o: pos.openedAt, e: +pos.entry, h: +pos.entry, ls: DL_CELLS.map(() => 0), x: DL_CELLS.map(() => 0), a: DL_CELLS.map(() => 0) };
}
// 값 하나 (px) · e·tp 는 그림자 채점용 처음 값 (실전 선은 지금 보유 값으로 따로)
export function dlPosSee(k, px, { tp, rt = 0, stop = 0 } = {}) {
  if (!k || !(px > 0)) return k;
  for (let i = 0; i < DL_CELLS.length; i++) if (!k.x[i] && k.ls[i] > 0 && px <= k.ls[i]) k.x[i] = k.ls[i] * (1 - DL.slip / 100);
  if (px > k.h) k.h = px;
  for (let i = 0; i < DL_CELLS.length; i++) {
    if (k.x[i]) continue;
    const [X, Y] = DL_CELLS[i], L = lockLevel({ e: k.e, tp, h: k.h, X, Y, rt });
    if (L > (k.ls[i] || 0) && L > stop && L < px) { k.ls[i] = L; k.a[i] = 1; }
  }
  return k;
}
// 실제 판 값 xr → 줄 { t, m, src:'p', d, a } (값 차이 % · 비용은 양쪽 같음)
export function dlPosRow(k, xr, { t, m } = {}) {
  if (!k || !(xr > 0) || !(k.e > 0)) return null;
  return { t, m, src: 'p', d: k.x.map(x => (x > 0 ? r3((x - xr) / k.e * 100) : 0)), a: k.a.slice() };
}

// ── 고르기 · 증명 · 되돌리기 ────────────────────────────────────────────
export function tStat(xs) {
  const n = xs.length; if (n < 2) return { n, mean: n ? r3(xs[0]) : 0, t: 0 };
  const mean = xs.reduce((a, b) => a + b, 0) / n, sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1));
  return { n, mean: r3(mean), t: sd > 1e-9 ? r2(mean / (sd / Math.sqrt(n))) : (mean > 0 ? 99 : 0) };
}
// 그림자 줄 (실전 줄 · 실제로 산 신호 줄 빼고)
export const dlShadow = rows => (rows || []).filter(r => r && !r.act && !r.lv && Array.isArray(r.d) && r.d.length === DL_CELLS.length);
export function dlCell(rows, i) {
  const xs = dlShadow(rows).filter(r => r.a?.[i]).map(r => +r.d[i]).filter(fin);
  const ts = tStat(xs), sum = xs.reduce((a, b) => a + b, 0);
  return { i, X: DL_CELLS[i][0], Y: DL_CELLS[i][1], ...ts, est: r3(sum / (xs.length + DL.k)) };
}
// 30줄↑ 칸 중 줄인 평균이 가장 큰 칸 · 없으면 기본 칸 (70%·0.5)
export function dlPick(rows) {
  const cs = DL_CELLS.map((_, i) => dlCell(rows, i)), ok = cs.filter(c => c.n >= DL.proofN);
  return ok.length ? ok.reduce((b, c) => (c.est > b.est + 1e-9 ? c : b)) : cs[DL_DEF];
}
// 상태 갱신 (순수 · st 바꿈) → 'live' | 'revert' | 'back' | null
export function dlProof(v, mode = 'auto', now = Date.now(), a = replayAdj('deskLock', now)) {
  const S = (v.st ||= {});
  if (mode !== 'auto') { if (S.live) { S.live = 0; return 'off'; } return null; }
  if (S.live) {
    const A = (v.rows || []).filter(r => r.act && fin(r.dl) && r.t >= (S.liveAt || 0)).sort((a, b) => a.t - b.t).slice(-DL.actN);
    const sum = A.reduce((a, r) => a + r.dl, 0);
    if (A.length >= DL.actN && sum < 0) { Object.assign(S, { live: 0, offUntil: now + DL.offMs, why: 'revert', at: now, rsum: r3(sum) }); return 'revert'; }
    if (a?.vd === 'bad') { // ⏩ 과거 나쁨: 이미 실전이어도 그 칸 그림자가 엄한 t 를 넘어야 계속 (아니면 그림자로)
      const i = DL_CELLS.findIndex(x => x[0] === S.X && x[1] === S.Y), c = dlCell(v.rows, i >= 0 ? i : DL_DEF);
      S.last = { n: c.n, mean: c.mean, t: c.t, X: c.X, Y: c.Y, rp: a.vd };
      if (!(c.n >= rpMinN(DL.proofN, a) && c.mean > 0 && c.t > rpT(DL.tMin, a))) { Object.assign(S, { live: 0, why: 'replay', at: now }); return 'replay'; }
    }
    return null;
  }
  if (now < (+S.offUntil || 0)) return null;
  const c = dlPick(v.rows); S.last = { n: c.n, mean: c.mean, t: c.t, X: c.X, Y: c.Y, ...(a?.vd ? { rp: a.vd } : {}) };
  if (c.n >= rpMinN(DL.proofN, a) && c.mean > 0 && c.t > rpT(DL.tMin, a) && refOk('deskLock', { t: c.t, df: c.n - 1, n: c.n, coins: (v.rows || []).map(r => r?.m) }, { ko: '🔒 데스크 이익 잠금', now })) { Object.assign(S, { live: 1, liveAt: now, X: c.X, Y: c.Y, why: 'proof', at: now }); return 'live'; } // ⏩ v228.69 과거 기록 검사 조정 (실전 증명은 늘 평균 > 0 · t > 1)
  return null;
}
export const dlLive = (v, cfg) => dlModeOf(cfg) === 'auto' && !!v?.st?.live;
// 안 잠갔다면 (판 뒤 길): 값 px → 끝 { y } | null
export function dlPendStep(p, px, now = Date.now()) {
  if (!(px > 0)) return now >= p.until ? { drop: 1 } : null;
  if (px <= p.sp) return { y: p.sp * (1 - DL.slip / 100) };
  if (px >= p.tp) return { y: p.tp };
  if (now >= p.until) return { y: px * (1 - DL.slip / 100) };
  return null;
}

// ── 보여 주기 ─────────────────────────────────────────────────────────
// 보유 카드 한 줄 (폰 · 서버 보기 둘 다: p.dlk = { lsv, X, act })
export function dlLine(p) {
  const k = p?.dlk; if (!(+k?.lsv > 0) || !(+p.entry > 0)) return '';
  return `🔒 이익 잠금 ${sg((k.lsv / p.entry - 1) * 100)} (목표 ${Math.round((+k.X || DL.X) * 100)}% 넘음)${k.act ? '' : ' · 그림자'}`;
}
// 📋 장치 현황판 한 줄
export function dlBoard(cfg, v = dlLoad(), now = Date.now()) {
  const md = dlModeOf(cfg); if (md === 'off') return '🔒 유진 이익 잠금: ⚙ 끔';
  const S = v.st || {}, c = dlPick(v.rows), tail = ` (목표 ${Math.round(c.X * 100)}% 넘으면 번 것의 ${c.Y} 지킴 · t ${c.t})`;
  if (md === 'auto' && S.live) {
    const A = (v.rows || []).filter(r => r.act && fin(r.dl) && r.t >= (S.liveAt || 0)).slice(-DL.actN);
    return `🔒 유진 이익 잠금: ✓ 실전 (목표 ${Math.round((S.X || DL.X) * 100)}% 넘으면 번 것의 ${S.Y || DL.Y} 지킴) · 실전 ${A.length}번 합 ${sg(A.reduce((a, r) => a + r.dl, 0))}`;
  }
  const off = now < (+S.offUntil || 0) ? ` · ↩ 되돌림 ~${kday(+S.offUntil)}` : '';
  return `🔒 유진 이익 잠금: 그림자 ${Math.min(c.n, DL.proofN)}/${DL.proofN}${c.n > DL.proofN ? ` (${c.n})` : ''} · 잠갔으면 ${sg(c.mean)}${tail}${md === 'shadow' ? ' · ⚙ 그림자만' : ''}${off}`;
}

// ── 엔진 메서드 · 어떤 오류도 매매로 안 던짐 ─────────────────────────────
const quiet = () => { try { return srvView() || roWatch(); } catch { return false; } };
export const methods = {
  dlV() { return (this._dlV ||= dlLoad()); },
  dlSaveLater(now = Date.now(), force = false) { if (!force && now - (this._dlSv || 0) < DL.saveMs) { this._dlDirty = 1; return; } this._dlSv = now; this._dlDirty = 0; dlSave(this.dlV()); },
  // 데스크 신호 그림자 시작 (desk.js 신호 때 · 같은 코인 기다리는 줄은 새 것으로)
  dlOpen(o, now = Date.now()) {
    try {
      if (dlModeOf(this.cfg) === 'off' || quiet()) return null;
      const x = dlNew(o); if (!x) return null;
      const v = this.dlV(); v.open = v.open.filter(q => !(q.m === x.m && q.st === 'wait')); v.open.push(x);
      if (v.open.length > DL.openMax) v.open.splice(0, v.open.length - DL.openMax);
      this.dlSaveLater(now); return x;
    } catch { return null; }
  },
  // 1초마다 (deskFast · Pq { m: {lo, hi} })
  dlFast(Pq = {}, now = Date.now()) {
    try {
      if (!this._dlV && dlModeOf(this.cfg) === 'off') return 0;
      const v = this.dlV(); if (!v.open.length) { if (this._dlDirty) this.dlSaveLater(now); return 0; }
      let done = 0;
      for (const o of v.open) {
        const px = this.prices?.[o.m], q = Pq[o.m];
        if (o.lt && now - o.lt > DL.gapSkip) { o.st = 'done'; o.fill = 0; continue; } // 앱이 쉬었던 길은 버림
        if (!(px > 0)) { if (now - o.at > (DL.maxMin + 10) * 60e3) { o.st = 'done'; o.fill = 0; } continue; }
        o.lt = now; dlStep(o, { px, lo: q?.lo ?? px, hi: q?.hi ?? px, now });
      }
      const fin0 = v.open.filter(o => o.st === 'done');
      if (fin0.length) { v.open = v.open.filter(o => o.st !== 'done'); for (const o of fin0) { const r = dlRowOf(o); if (r) { v.rows.push(r); done++; } } this.dlSaveLater(now, done > 0); }
      else if (this._dlDirty) this.dlSaveLater(now);
      return done;
    } catch { return 0; }
  },
  // 보유 값 하나 (빠른 감시 앞): 그림자 칸 · 실전이면 손절선 올림 (올리기만 · 지금 값 아래)
  dlSync(pos, px, now = Date.now()) {
    try {
      if (!isDeskPos(pos) || pos.srv || !(+pos.entry > 0) || !(px > 0) || quiet()) return;
      const md = dlModeOf(this.cfg); if (md === 'off') return;
      (this._dlP ||= new Map()).set(pos.id, pos);
      const rt = roundTripPct(this.cfg || {});
      let k = pos.dlk;
      if (!k || k.o !== pos.openedAt) {
        k = pos.dlk = { ...dlPosInit(pos), X: DL.X, act: 0 };
        // 실제로 산 신호 그림자는 증명에서 뺌 (같은 거래를 두 번 안 셈 · 실제 보유 줄이 대신)
        // 신호 그림자만 (실제 보유 줄 src:'p'·실전 줄 act 는 빼지 않음) · 3분 안 가장 가까운 하나만
        try {
          const v = this.dlV(), t0 = +pos.openedAt || now; let b = null, bd = 3 * 60e3;
          for (const o of [...v.open, ...v.rows.slice(-40)]) { const d = Math.abs((o.at ?? o.t) - t0); if (o.m === pos.market && !o.act && o.src !== 'p' && !o.lv && d <= bd) { b = o; bd = d; } }
          if (b) b.lv = 1;
        } catch { /* 기록만 */ }
      }
      if (Math.abs(+pos.entry / k.e - 1) > 1e-4) k.moved = 1; // 더 사기·나눠 사기: 그림자 채점에서 뺌 (실전 선은 지금 평균으로 계속)
      if (!(k.ap > 0 && Math.abs(pos.stop / k.ap - 1) < 1e-9)) k.sb = Math.max(+k.sb || 0, +pos.stop || 0); // 잠금 전 손절선 (안 잠갔다면 채점용)
      dlPosSee(k, px, { tp: +pos.target, rt, stop: +k.sb || 0 });
      const v = this.dlV(), live = md === 'auto' && !!v.st?.live, X = live ? +v.st.X || DL.X : DL.X, Y = live ? +v.st.Y || DL.Y : DL.Y;
      const L = lockLevel({ e: +pos.entry, tp: +pos.target, h: k.h, X, Y, rt }); // 실전 선: 지금 평균·목표 (더 사기 뒤도)
      k.X = X;
      if (L > (+k.lsv || 0) && L < px) k.lsv = L; // 보유 카드 선 (그림자면 '걸었을' 선 · 실전이면 올린 선)
      if (live && L > (+pos.stop || 0) && L < px) {
        const first = !k.ap; pos.stop = L; k.ap = L; k.act = 1; k.lsv = L;
        if (first) { try { this.ui?.say?.('WATCH', `🔒 ${pos.name || pos.market}: 목표까지 ${Math.round(X * 100)}% 넘게 올라서 손절선을 ${Math.round(L).toLocaleString()}원(${sg((L / pos.entry - 1) * 100)})으로 올려 번 것의 ${Math.round(Y * 100)}%를 지켜요 (올리기만 · 더 오르면 따라 올림).`); } catch { /* 말만 */ } }
        try { this.save?.(); } catch { /* 다음 저장 */ }
      }
    } catch { /* 기록만 */ }
  },
  // 5초 틱: 안 잠갔다면 길 · 증명
  dlTick(now = Date.now()) {
    try {
      if (quiet()) return;
      const md = dlModeOf(this.cfg); if (md === 'off' && !this._dlV) return;
      const v = this.dlV();
      if (v.pend.length && now - (this._dlPt || 0) >= DL.pendMs) {
        this._dlPt = now; let ch = 0;
        v.pend = v.pend.filter(p => {
          const r = dlPendStep(p, +this.prices?.[p.m] || 0, now); if (!r) return true;
          if (fin(r.y)) v.rows.push({ t: p.t, m: p.m, act: 1, dl: r3((p.x - r.y) / p.e * 100) }); ch = 1; return false;
        });
        if (ch) { this.dlProofNow(now, v); this.dlSaveLater(now, true); }
      }
      if (now - (this._dlPf || 0) >= DL.proofEveryMs) { this._dlPf = now; if (this.dlProofNow(now, v)) this.dlSaveLater(now, true); }
      if (this._dlDirty) this.dlSaveLater(now);
    } catch { /* 기록만 */ }
  },
  dlProofNow(now = Date.now(), v = this.dlV()) {
    const r = dlProof(v, dlModeOf(this.cfg), now), S = v.st;
    if (r === 'live') this.ui?.say?.('DESK', `🔒 유진 이익 잠금 증명 (그림자 ${S.last?.n}번 · 잠갔으면 평균 ${sg(S.last?.mean)} · t ${S.last?.t}) → 이제 목표 ${Math.round(S.X * 100)}% 넘게 오르면 번 것의 ${Math.round(S.Y * 100)}%를 손절선으로 지켜요 (올리기만).`);
    if (r === 'replay') this.ui?.say?.('DESK', `🔒 유진 이익 잠금: ⏩ 과거 기록 검사가 '과거 나쁨'이라 그림자가 더 엄한 기준(t ${S.last?.t})을 넘을 때까지 그림자로 돌아갑니다 (기록은 계속).`);
    if (r === 'revert') this.ui?.say?.('DESK', `🔒 유진 이익 잠금 실전 최근 ${DL.actN}번이 안 잠근 것보다 ${sg(S.rsum)} 못해서 3일 동안 그림자로 돌아갑니다 (기록은 계속).`);
    return r;
  },
  // 거래 끝 (누적 기록 앞): 그림자 줄 · 실전 줄 (잠금에 팔렸으면 판 뒤 길을 더 봄)
  dlClose(t, now = Date.now()) {
    try {
      const pos = t && t.pid != null ? this._dlP?.get(t.pid) : null;
      if (!pos || pos.srv || quiet()) return;
      this._dlP.delete(t.pid);
      const k = pos.dlk; if (!k || t.gone || t.mode === 'hand' || !(+t.exit > 0) || dlModeOf(this.cfg) === 'off') return;
      const v = this.dlV();
      if (k.act) {
        const byLock = k.ap > 0 && Math.abs(+pos.stop / k.ap - 1) < 1e-9 && /stop/.test(String(t.why || '')) && +t.exit <= k.ap * 1.002;
        if (!byLock) v.rows.push({ t: now, m: t.market, act: 1, dl: 0 }); // 잠금이 걸렸지만 목표·시간·다른 길로 팜: 차이 없음
        else {
          const e = +pos.entry, R = e - (+pos.initStop || +k.sb || 0), rt = roundTripPct(this.cfg || {});
          const sp = Math.max(+k.sb || 0, R > 0 && k.h >= e + DL.beR * R ? e * (1 + rt / 100) : 0), until = Math.max(now + 60e3, (+pos.openedAt || now) + (+pos.maxMin || DL.maxMin) * 60e3);
          v.pend.push({ t: now, m: t.market, e, x: +t.exit, sp, tp: +pos.target || e * 10, until });
        }
      } else if (!k.moved && !t.adding) {
        const r = dlPosRow(k, +t.exit, { t: now, m: t.market }); if (r) v.rows.push(r);
      }
      this.dlProofNow(now, v); this.dlSaveLater(now, true);
    } catch { /* 기록만 */ }
  },
};
// 설치 (mfetgt installMfe 안에서 한 번 · engine.js 는 안 바꿈): 빠른 감시 앞 · 틱 앞 · 누적 기록 앞
export function installDeskLock(P) {
  if (P.__dlk) return; P.__dlk = 1;
  Object.assign(P, methods);
  const t0 = P.tick, f0 = P.fastCheck, a0 = P.addCum;
  if (t0) P.tick = function (...a) { try { this.dlTick(); } catch { /* 기록만 */ } return t0.apply(this, a); };
  if (f0) P.fastCheck = function (pos, px, ...a) { try { this.dlSync(pos, px); } catch { /* 기록만 */ } return f0.call(this, pos, px, ...a); };
  if (a0) P.addCum = function (t, ...a) { try { this.dlClose(t); } catch { /* 기록만 */ } return a0.call(this, t, ...a); };
}
