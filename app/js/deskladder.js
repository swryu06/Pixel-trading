// 🪜 v228.45 유진 나눠 사기 (사다리 지정가 · 코드 · AI 0원 · ⚙ yjLadder 'auto' 기본 | 'shadow' | 'off')
//  한 번에 사던 데스크 지정가 매수를 둘로: ① 50% 지금 매수호가(데스크 단계별 매수 그대로) ② 50% 값 − k×ATR(1분) (k 0.3 · 최소 1호가)
//   · ② 는 손절선 + 여유(max(비용, 손절 폭 × 0.3)) 아래로 안 감 · 60초 지나거나 ① 보유가 끝나거나 값이 달아나면(목표의 절반) 취소
//   · 반이 빗썸 최소 주문(5,000원 × 1.1)보다 작으면 한 번에 · 합계는 한 번에 금액을 안 넘음 · 손절선은 그대로 · 목표는 새 평균으로
//  그림자: 데스크 지정가 신호마다 같은 1초 체결(lo·hi)로 '한 번에'와 '나눠서'를 같이 채점 (둘 다 한 번에 금액 기준 % · 안 산 반은 0)
//   ② 는 매수호가 아래로 체결이 찍혀야 사짐 · 같은 초에 손절선까지 가면 ② 먼저 사지고 손절 (나쁜 쪽으로)
//  증명: 최근 100줄 중 30줄↑ · (나눠서 − 한 번에) 평균 > 0 · t > 1 → 실전 · 증명이 풀리면 바로 그림자 (자동 되돌리기)
//   · 실전 나눠 산 거래(일지 ai.lad) 최근 20번(10번↑) 손익 % 합 < 0 → 3일 그림자만
//  실전 ② 는 broker.js 를 안 바꾸고 위(데스크)에서: 매수호가가 ② 값 이하로 내려오면 그 값에 broker.buy(같은 보유 posId · 매수호가 지정가 · 안 사지면 안 삼)
//   → 빗썸에 미리 걸어 두는 주문이 아니라 '닿으면 거는' 주문 (60초 안 · 손절·하루 손실·킬·브레이커·유의·관문은 broker 주문 직전 확인 그대로)
//  저장: deskSt(ds.yj.lad) · deskLog(v.ladOpen · v.ladRows) 안
import { refLive, refWhy, RF_SAY } from './labrf.js'; // 🧮 v228.92 증명 심판
import { tstat } from './allin.js';
import { MIN_ORDER_KRW, roundTripPct, splitHard } from './risk.js';
import { YJ_FN } from './deskup.js';
import { yjModeOf } from './desktune.js';
import * as J from './journal.js';

export const LD = Object.freeze({ k: 0.3, half: 0.5, safety: 1.1, waitMs: 60e3, runK: 0.5, roomK: 0.3, makerMs: 20e3, maxMin: 30, beR: 0.6, slip: 0.1,
  minN: 30, tMin: 1, win: 100, keep: 400, openMax: 90, liveN: 20, liveMin: 10, restMs: 3 * 86400e3, tickMs: 30e3, T: 10 });
const fin = Number.isFinite;
const r3 = x => +(+x).toFixed(3);
const kday = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10);

// 1분 ATR% (닫힌 봉 14개 · S: colsOf 모양 { n, h, l, c })
export function atr1Pct(S, N = 14) {
  if (!S || !(S.n > N)) return null;
  let s = 0; for (let i = S.n - N; i < S.n; i++) s += Math.max(S.h[i] - S.l[i], Math.abs(S.h[i] - S.c[i - 1]), Math.abs(S.l[i] - S.c[i - 1]));
  const c = S.c[S.n - 1]; return c > 0 ? r3(s / N / c * 100) : null;
}
// ② 값 (순수): entry − max(k × ATR1m, 1호가) · 손절선 + 여유 아래로 안 감 → { p2, d2(%) } | null (자리 없음)
export function ladP2({ entry, stopPct, atr1 = null, tick = 0, rt = 0.2, k = LD.k } = {}) {
  if (!(entry > 0 && stopPct > 0)) return null;
  const d0 = Math.max(fin(atr1) && atr1 > 0 ? k * atr1 : 0, tick > 0 ? tick / entry * 100 : 0, 0.01);
  const sp = entry * (1 - stopPct / 100), floor = sp * (1 + Math.max(rt, LD.roomK * stopPct) / 100);
  let p2 = entry * (1 - d0 / 100); if (p2 < floor) p2 = floor;
  if (!(p2 < entry && p2 <= entry - (tick > 0 ? tick : 0) + 1e-9)) return null; // 적어도 1호가 아래
  return { p2, d2: r3((1 - p2 / entry) * 100) };
}
// 반씩 (순수): 둘 다 최소 주문 × 1.1 이상이어야 → { k1, rest } | null (한 번에)
export function ladHalf(krw) {
  const S = Math.floor(+krw || 0), k1 = Math.floor(S * LD.half), rest = S - k1;
  return k1 >= MIN_ORDER_KRW * LD.safety && rest >= MIN_ORDER_KRW * LD.safety ? { S, k1, rest } : null;
}
// 그림자 걸음 (순수): L { at, bid, ask, mk, s, tg, rt, p2, st } · tick { px, lo, hi, now, slip }
export function ladStep(L, { px, lo = px, hi = px, now = Date.now(), slip = LD.slip } = {}) {
  if (!L || L.st === 'done') return L;
  const rt = L.rt ?? 0.2;
  if (L.st === 'wait') {
    if (L.mk) { L.e = L.ask; L.oAt = L.at; }
    else if (fin(lo) && lo < L.bid) { L.e = L.bid; L.oAt = now; }
    else if (now - L.at >= LD.makerMs) { L.st = 'done'; L.nofill = 1; return L; }
    else return L;
    L.st = 'open'; const sp = L.e * (1 - L.s / 100);
    L.A = { e: L.e, sp, tp: L.e * (1 + L.tg / 100), arm: L.e * (1 + LD.beR * L.s / 100) }; L.B = { ...L.A }; L.f2 = 0; L.l2 = 'wait';
    return L;
  }
  // ② 지정가: 60초 · 값이 달아나면 취소 · 매수호가 아래 체결이 찍히면 사짐
  if (L.l2 === 'wait' && !L.B.x) {
    if (now - L.oAt > LD.waitMs) L.l2 = 'cxl';
    else if (fin(hi) && hi >= L.e * (1 + LD.runK * L.tg / 100)) L.l2 = 'run';
    else if (fin(lo) && lo < L.p2) {
      L.l2 = 'fill'; L.f2 = 1; const avg = 2 / (1 / L.e + 1 / L.p2), B = L.B;
      B.e = avg; B.tp = avg * (1 + L.tg / 100); if (!B.be) B.arm = avg * (1 + LD.beR * Math.max(0.01, (avg - B.sp) / avg * 100) / 100);
    }
  }
  for (const T of [L.A, L.B]) {
    if (T.x) continue;
    if (fin(lo) && lo <= T.sp) { T.x = T.sp * (1 - slip / 100); T.why = T.be ? 'be' : 'stop'; continue; }
    if (fin(hi) && hi >= T.tp) { T.x = T.tp; T.why = 'target'; continue; }
    if (!T.be && fin(hi) && hi >= T.arm) { T.be = 1; T.sp = Math.max(T.sp, T.e * (1 + rt / 100)); }
    if (now - L.oAt >= LD.maxMin * 60e3) { T.x = px * (1 - slip / 100); T.why = 'time'; }
  }
  if (L.A.x && L.B.x) {
    L.st = 'done'; L.end = now;
    L.one = r3((L.A.x / L.e - 1) * 100 - rt);
    L.lad = L.f2 ? r3((L.B.x / L.B.e - 1) * 100 - rt) : r3(LD.half * ((L.B.x / L.e - 1) * 100 - rt));
    L.d = r3(L.lad - L.one);
  }
  return L;
}
// 증명 (순수): ② 가 사진 줄만 (최근 100줄) · 30줄↑ · 평균 > 0 · t > 1
//  ② 안 사진 줄은 d = −한 번에 ÷ 2 (크기만 반) → 지는 신호면 저절로 + 라 증명에서 뺌
export function ladProof(rows = []) {
  const all = rows.filter(r => fin(r?.d)), R = all.filter(r => r.f2).slice(-LD.win), st = tstat(R.map(r => r.d)), f2 = R.length;
  const ok = st.n >= LD.minN && st.mean > 0 && st.t > LD.tMin;
  return { ok, n: all.length, m: st.mean, t: st.t, f2, why: all.length ? `${all.length}번 중 ② 사짐 ${f2} · ② 사진 줄 나눠서 − 한 번에 ${st.n ? `${st.mean >= 0 ? '+' : ''}${st.mean}%p · t ${st.t}` : '-'}${ok ? ' (증명)' : ` (② 사진 ${LD.minN}번·평균 > 0·t > ${LD.tMin} 필요)`}` : '기록 쌓는 중' };
}
export function ladRecent(trades = [], { mode = null, from = 0 } = {}) {
  const T = (trades || []).filter(t => t?.via === 'desk' && t.ai?.lad && fin(t.pct) && !t.gone && (!mode || t.mode === mode) && !(Date.parse(t.at) < (from || 0)))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-LD.liveN);
  const sum = r3(T.reduce((a, t) => a + t.pct, 0));
  return { n: T.length, sum, off: T.length >= LD.liveMin && sum < 0 };
}

// ── 엔진 메서드 · 어떤 오류도 매매로 안 던짐 ──
export const methods = {
  ladS() { const ds = this.deskS(); return ((ds.yj ||= { uplead: {}, flow: {}, lad: {}, tn: {} }).lad ||= {}); },
  // 실전인가: ⚙ auto · 증명 · 쉼 아님
  ladLive(now = Date.now()) {
    const md = yjModeOf(this.cfg, 'yjLadder'), S = this.ladS();
    if (md !== 'auto') return { live: false, why: md === 'off' ? '⚙ 끔' : '⚙ 그림자만' };
    if (S.off && now < +S.off.until) return { live: false, why: `실전 합계 ${S.off.sum}% → ${kday(+S.off.until)}까지 그림자` };
    if (!S.pf?.ok) return { live: false, why: `증명 전 (${S.pf?.why || '기록 쌓는 중'})` };
    return { live: true, why: '' };
  },
  // 데스크 지정가 신호마다 그림자 (deskEval 이 부름)
  ladShadow(m, sh, now = Date.now()) {
    if (yjModeOf(this.cfg, 'yjLadder') === 'off' || !sh || sh.mk || !(sh.bid > 0)) return null;
    const a1 = atr1Pct(this.dkBars?.[m]?.[1]?.S), tick = YJ_FN.tickOf ? YJ_FN.tickOf(sh.bid) : 0;
    const p = ladP2({ entry: sh.bid, stopPct: sh.s, atr1: a1, tick, rt: sh.rt }); if (!p) return null;
    const v = this.deskL(); if ((v.ladOpen ||= []).length >= LD.openMax) v.ladOpen.shift();
    const L = { at: now, m, bid: sh.bid, ask: sh.ask, mk: 0, s: sh.s, tg: sh.tg, rt: sh.rt, p2: p.p2, st: 'wait' };
    v.ladOpen.push(L); this.dkLogDirty = true; return L;
  },
  ladStepAll(now = Date.now()) {
    const v = this.deskL(); if (!v.ladOpen?.length) return;
    const Pq = this.dkPx || {}; let ch = false;
    for (const L of v.ladOpen) {
      const q = Pq[L.m], px = this.prices?.[L.m];
      if (!(px > 0)) { if (now - L.at > 40 * 60e3) { L.st = 'done'; L.nofill = 1; ch = true; } continue; }
      const was = L.st + (L.l2 || ''); ladStep(L, { px, lo: q?.lo ?? px, hi: q?.hi ?? px, now }); if (L.st + (L.l2 || '') !== was) ch = true;
    }
    const done = v.ladOpen.filter(L => L.st === 'done');
    if (done.length) {
      v.ladOpen = v.ladOpen.filter(L => L.st !== 'done'); v.ladRows ||= [];
      for (const L of done) if (!L.nofill && fin(L.d)) v.ladRows.push({ t: L.at, m: L.m, one: L.one, lad: L.lad, d: L.d, f2: L.f2 || 0 });
      if (v.ladRows.length > LD.keep) v.ladRows = v.ladRows.slice(-LD.keep);
      ch = true;
    }
    if (ch) this.dkLogDirty = true;
    if (now - (this.ladSlowAt || 0) >= LD.tickMs || now < (this.ladSlowAt || 0)) { this.ladSlowAt = now; this.ladSlow(now); }
  },
  // 30초마다: 증명 · 되돌리기 (ds.yj.lad 요약)
  ladSlow(now = Date.now()) {
    const S = this.ladS(), md = yjModeOf(this.cfg, 'yjLadder'); let ch = false;
    if (S.off && now >= +S.off.until) { S.was = S.off; delete S.off; S.from = now; ch = true; }
    if (md === 'auto' && !S.off) { let tr = []; try { tr = J.trades(); } catch { tr = []; } const r = ladRecent(tr, { mode: this.cfg?.mode || null, from: S.from || 0 }); if (r.off) { S.off = { at: now, until: now + LD.restMs, sum: r.sum, n: r.n }; ch = true; this.ui?.say?.('DESK', `🎯 유진 🪜 나눠 사기 실전 최근 ${r.n}번 합계 ${r.sum}% → 3일 그림자만 (자동 되돌리기)`); } }
    const p0 = ladProof(this.deskL().ladRows || []), was = !!S.pf?.ok;
    const p = p0.ok && md === 'auto' && !refLive('desk:ladder', true, () => ({ rows: (this.deskL().ladRows || []).filter(r => fin(r.d)).map(r => ({ m: r.m, at: r.t, v: r.d })) }), { ko: '🪜 유진 나눠 사기', now }) ? { ...p0, ok: false, why: `${refWhy('desk:ladder') || RF_SAY} · ${p0.why}` } : p0; // 🧮 v228.92 심판 보류 → 한 번에 사기 그대로
    if (!p0.ok) refLive('desk:ladder', false);
    S.pf = { ok: p.ok, n: p.n, m: p.m, t: p.t, f2: p.f2, why: p.why, at: now };
    if (was !== p.ok) { ch = true; if (md === 'auto') this.ui?.say?.('DESK', `🎯 유진 🪜 나눠 사기: ${p.ok ? '✅ 증명 → 실전 (반은 지금 · 반은 조금 아래 지정가)' : '증명 풀림 → 한 번에 사기로 (그림자는 계속)'} (${p.why})`); }
    if (ch) this.deskSaveS(this.deskS());
  },
  // deskTry0 → codeBuy 에 넘길 계획 (지정가 신호 · 새 신호 종류 아님 · 실전일 때만) → { d2 } | null
  ladPlanFor(m, x = {}, now = Date.now()) {
    if (x.mkt || x.sk || !this.ladLive(now).live) return null;
    const a1 = atr1Pct(this.dkBars?.[m]?.[1]?.S), tick = YJ_FN.tickOf ? YJ_FN.tickOf(x.entry) : 0;
    const p = ladP2({ entry: x.entry, stopPct: x.stopPct, atr1: a1, tick, rt: x.rt }); return p ? { d2: p.d2 } : null;
  },
  // codeBuy 안: 반이 최소 주문보다 크면 { live, k1, rest, d2 } · 아니면 null (한 번에)
  ladPlanBuy(o = {}, krw = 0) { try { const h = ladHalf(krw); return h && o?.d2 > 0 ? { live: 1, ...h, d2: o.d2 } : null; } catch { return null; } },
  ladAttach(pos, lad, f, tp = null) {
    try {
      if (!pos || !lad) return null;
      const e0 = +f?.avg || pos.entry, sPct = pos.stop > 0 && e0 > 0 ? (1 - pos.stop / e0) * 100 : 0, rt = roundTripPct(this.cfg || {});
      let p2 = e0 * (1 - lad.d2 / 100); const floor = pos.stop * (1 + Math.max(rt, LD.roomK * sPct) / 100); if (p2 < floor) p2 = floor;
      const now = Date.now(), tpx = fin(+tp) ? +tp : pos.target > 0 ? (pos.target / e0 - 1) * 100 : null;
      pos.ai = { ...(pos.ai || {}), lad: 1 };
      if (!(p2 < e0) || !fin(tpx)) { pos.lad = { st: 'skip', at: now }; return null; }
      pos.lad = { st: 'wait', at: now, until: now + LD.waitMs, e0, p2, k1: Math.round(+f?.cost || lad.k1), rest: lad.rest, tp: r3(tpx) };
      return pos.lad;
    } catch { return null; }
  },
  // 자동 매수 켜짐 · 직접 주문(hand) 아님 (① 은 codeNo 가 막음 · ② 도 같게)
  ladAuto() { return this.cfg?.mode !== 'hand' && !!(this.autoOn || this.scalpAuto); },
  ladEnd(pos, why, now = Date.now()) { const s = pos?.lad; if (!s || s.st !== 'wait') return; s.st = why; s.endAt = now; try { this.save?.(); } catch { /* 저장만 */ } },
  // 1초마다: 실전 ② 기다리는 데스크 보유 · 매수호가가 ② 값 이하면 그 값에 주문
  ladWatch(now = Date.now()) {
    for (const pos of this.st?.positions || []) {
      const s = pos?.lad; if (pos.via !== 'desk' || s?.st !== 'wait') continue;
      if (now >= s.until) { this.ladEnd(pos, 'time', now); continue; }
      if (pos.partialDone || pos.halfDone || pos.sellAgain || this.closing?.has?.(pos.id) || this.sellBusy?.has?.(pos.id)) { this.ladEnd(pos, 'exit', now); continue; }
      const px = +this.prices?.[pos.market]; if (!(px > 0)) continue;
      if (px <= pos.stop) { this.ladEnd(pos, 'stop', now); continue; }
      if (px >= s.e0 * (1 + LD.runK * s.tp / 100)) { this.ladEnd(pos, 'run', now); continue; }
      const q = this.deskBook?.(pos.market, now); if (!(q?.bid > 0) || q.bid > s.p2) continue;
      if (!this.ladAuto()) { this.ladEnd(pos, 'auto', now); continue; }
      if (this.ladBusy || pos.adding || this.codeIn || this.dkBuying) continue;
      this.ladBusy = true;
      const go = typeof this.buyLock === 'function' ? fn => this.buyLock(fn) : fn => fn();
      Promise.resolve().then(() => go(() => this.ladAddNow(pos))).catch(e => this.log?.(`🪜 나눠 사기 오류: ${e?.message || e}`)).finally(() => { this.ladBusy = false; });
      return;
    }
  },
  async ladAddNow(pos) {
    const s = pos?.lad, now = Date.now();
    if (s?.st !== 'wait' || pos.adding || !this.st.positions.some(p => p.id === pos.id)) return null;
    if (now >= s.until) { this.ladEnd(pos, 'time', now); return null; }
    if (!this.ladLive(now).live || YJ_FN.deskModeOf?.(this.cfg) !== 'auto') { this.ladEnd(pos, 'gone', now); return null; }
    if (!this.ladAuto()) { this.ladEnd(pos, 'auto', now); return null; } // 자동 매수 꺼짐 · 직접 주문 모드 → ② 안 냄
    let blk = ''; try { blk = this.block?.(this.ph(), pos.market, pos, true) || ''; } catch (e) { blk = e?.message || '확인 실패'; }
    const wn = blk || this.deskWarnNo?.(pos.market, now) || ''; if (wn) { this.ladEnd(pos, 'blk', now); this.log?.(`🪜 ${pos.name} ② 안 삼: ${wn}`); return null; }
    const cur0 = this.liveOf?.(pos) || pos, cash = await this.broker.cashKRW(this.st);
    const room = Math.floor(Math.min(this.equity(), this.cfg.capitalKRW * 2) * this.cfg.maxPositionPct / 100 - cur0.cost);
    const krw = Math.floor(Math.min(s.rest, room, cash * 0.995));
    if (krw < MIN_ORDER_KRW * LD.safety) { this.ladEnd(pos, 'cash', now); return null; }
    if (!(s.p2 > cur0.stop)) { this.ladEnd(pos, 'be', now); return null; }
    const stopPct = (1 - cur0.stop / s.p2) * 100, T = Math.max(3, Math.min(LD.T, Math.floor((s.until - now) / 1e3))), paper = !this.broker?.live;
    s.st = 'buy'; s.sent = now; pos.adding = true; this.save?.();
    try {
      this.breaker?.recordToolUse?.('FIRM', 'order', { market: pos.market, side: 'bid' });
      const f = await this.broker.buy(this.st, pos.market, krw, s.p2, { posId: pos.id, stopPct, targetPct: s.tp, scalp: true, name: pos.name, via: 'desk', maxMove: 0.3, noUp: 1, maker: { T, skip: true, ...(paper && this.deskPaperFill ? { paperFill: () => this.deskPaperFill(pos.market, s.p2, T * 1e3) } : {}) } });
      delete pos.adding;
      const cur = this.liveOf?.(pos) || null;
      if (!cur) { this.orphanBuy?.(pos, f, stopPct, s.tp); return null; }
      const qty = cur.qty + f.qty, entry = (cur.entry * cur.qty + f.avg * f.qty) / qty, cs = cur.lad || s;
      Object.assign(cs, { st: 'done', q2: f.avg, k2: Math.round(f.cost), at2: Date.now() });
      Object.assign(cur, { qty, entry, cost: cur.cost + f.cost, origCost: (cur.origCost || cur.cost) + f.cost, origQty: (cur.origQty || cur.qty) + f.qty, target: entry * (1 + s.tp / 100), lad: cs, ai: { ...(cur.ai || {}), lad: 2 } }); // 손절선 그대로 · 목표는 새 평균
      if (cur.fd && YJ_FN.stopCapOf) cur.fd.hard = splitHard(cur, YJ_FN.stopCapOf(this.cfg));
      this.save?.();
      this.ui?.say?.('DESK', `🪜 ${cur.name} 나머지 반 ${Math.round(f.cost).toLocaleString()}원을 ${Math.round(f.avg).toLocaleString()}원에 샀어요 · 평균 ${Math.round(entry).toLocaleString()}원 (손절선 그대로 · 목표 새 평균으로)`);
      return f;
    } catch (e) {
      const c = (this.liveOf?.(pos) || pos).lad || s;
      if (e?.nofill || e?.makerMiss) { c.st = 'miss'; c.endAt = Date.now(); } else { c.st = 'unk'; c.endAt = Date.now(); this.ui?.say?.('GUARD', `🪜 ${pos.name} 나머지 반 실패 → 더 안 삼: ${this.fail ? this.fail(e).message : e?.message}`); } // 결과 모름 → 다시 안 삼 (사졌으면 💾 settleIntents 가 posId 로 합침)
      this.save?.(); return null;
    } finally { delete pos.adding; }
  },
};
