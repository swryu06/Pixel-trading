// ⏱🪤💸 v211B 매도 쪽 세 가지 (코드 · AI 0원 · 그림자 먼저 → 증명되면 실전 · 작은 저장 'exitxLog')
//  ⏱ hold  60분 정리 예외: 'scalpmax'(60분·⭐90분 정리) 때 손절선이 본전선(산 값 × (1 + 왕복 비용)) 이상이면 추적 손절로 120분까지 들고 감
//          그림자: 그때 팔고, 1분봉으로 '120분까지 추적 손절로 들고 갔다면' 판 값을 계산 → 차이(그랬다면 − 실제, 산 값 대비 %)
//  🪤 wick 본전·추적 손절선(올린 선) 5분봉 마감 확인: 닿자마자 팔지 않고 5분봉이 선 아래로 마감하면 팖 · 비상선(선 −0.15%, 처음 손절선 밑으론 안 감)은 바로
//          그림자: 올린 선에 닿아 판 거래를 1분봉으로 '5분봉 마감 확인이었다면' 계산 → 차이(확인 − 닿자마자)
//   두 가지 실전: 그림자 30줄↑ · 평균 차이 ≥ 0 (비용·미끄러짐 뺀 값) · t ≥ 1.5 · 🧪 운 거르기 통과 · 실전 최근 20번(14일 안 · 5번↑) 합계 < 0 이면 그림자로 되돌림
//  💸 limit 지정가 먼저 매도 (급하지 않은 매도만: 목표가 · 20분 점검 · 📦 박스 목표 · 절반·단계 익절 — 손절·60분 정리·반납·유의·브레이커 아님)
//          그림자: 팔 때 1호가로 '매도 1호가 −1호가 단위(안 되면 매도 1호가) 지정가 5초 → 못 팔면 시장가' 를 실시간 체결로 계산 → 실제 시장가 체결 대비 %
//          값이 손절선 +0.2% 안으로 내려오면 바로 취소·시장가 (그림자도 같게) · 실전: 8일↑ · 50줄↑ · 평균 > 0 · t ≥ 2 · 🧪 운 거르기 통과 때만 (broker.sell)
//  어떤 오류도 매매로 안 던짐 · 실전 스위치는 risk.XL (기본 꺼짐 = 예전 그대로)
import { load, save } from './store.js';
import { roundTripPct, XL, XH, xhOk, wcHard } from './risk.js';
import { scalpTrail, SCALP } from './sim.js';
import { statA, aggSum, verdict } from './robust.js';
import { bookNow } from './book.js';
import { tickOf } from './wall.js';

export const XX = Object.freeze({
  key: 'exitxLog', keep: 300, pendMax: 40, slip0: 0.1, minRows: 30, tMin: 1.5, liveN: 20, liveMin: 5, liveDays: 14, proofMs: 10 * 60e3,
  gradeLagMs: 2 * 60e3, gradeMaxMs: 16 * 3600e3, everyMs: 60e3, wickMinMin: 10, wickMaxMin: 120,
  lsWaitMs: 5000, lsStepMs: 1000, lsMinRows: 50, lsDays: 8, lsT: 2, lsStopPad: 0.2, lsLateMs: 60e3, minKRW: 5000, lsCancelN: 3,
});
export const LS_WHY = new Set(['target', 'scalptime', 'partial']); // 💸 급하지 않은 매도 (📦 박스 목표·📈 단계 익절도 target·partial 로 옴)
const KO = { h: '⏱ 60분 정리 예외', w: '🪤 올린 손절 5분봉 확인', l: '💸 지정가 먼저 매도' };
const fin = Number.isFinite;
const r3 = x => +(+x).toFixed(3);

// ── 저장 ──────────────────────────────────────────────────────────────────
const blank = () => ({ h: { rows: [], pend: [] }, w: { rows: [], pend: [] }, l: { rows: [], nob: 0 } });
export function xxLoad() {
  try {
    const v = load(XX.key, null);
    if (!v || typeof v !== 'object') return blank();
    const b = blank();
    for (const k of ['h', 'w', 'l']) { const x = v[k] && typeof v[k] === 'object' ? v[k] : {}; b[k] = { ...b[k], ...x, rows: Array.isArray(x.rows) ? x.rows : [], ...(k !== 'l' ? { pend: Array.isArray(x.pend) ? x.pend : [] } : {}) }; }
    return b;
  } catch { return blank(); }
}
export function xxSave(v) {
  try { for (const k of ['h', 'w', 'l']) { v[k].rows = v[k].rows.slice(-XX.keep); if (v[k].pend) v[k].pend = v[k].pend.slice(-XX.pendMax); } save(XX.key, v); } catch { /* 기록만 */ }
  PROOF = {};
  return v;
}

// ── 1분봉으로 들고 갔다면 (순수) ─────────────────────────────────────────────
//  bars: [{ t(시작 ms), o, h, l, c }] (오래된 것 먼저) · o: { from, until, stop, peak, tr(추적 %), init(처음 손절), confirm(5분봉 마감 확인), slip(%) }
//  닿음 판정은 봉 저가 먼저(보수적) → 그 뒤 고가로 최고가·추적선 올림 · 끝(until)이면 마지막 봉 종가 · 모든 매도에 미끄러짐 slip
//  → { px, why: 'stop'|'hard'|'close'|'end', t } | null
export function simHold(bars, o = {}) {
  const xs = (bars || []).filter(b => b && fin(b.t) && b.c > 0 && b.t >= o.from - 1 && b.t < o.until).sort((a, b) => a.t - b.t); // 🔧 v211 검사: 판 순간이 든 1분봉은 안 씀 (판 다음 분부터 · 그 분의 앞선 고가·저가가 섞이지 않게)
  if (!xs.length || !(o.stop > 0)) return null;
  const sl = 1 - (fin(o.slip) ? o.slip : XX.slip0) / 100, out = (px, why, t) => ({ px: px * sl, why, t });
  let stop = o.stop, peak = o.peak > 0 ? o.peak : 0;
  for (const b of xs) {
    const lo = b.l > 0 ? b.l : b.c, op = b.o > 0 ? b.o : b.c;
    if (!o.confirm) { if (lo <= stop) return out(Math.min(stop, op), 'stop', b.t); }
    else {
      const hard = Math.max(stop * (1 - XH.pad / 100), o.init || 0);
      if (lo <= hard) return out(Math.min(hard, op), 'hard', b.t);
      const endOf5 = Math.floor((b.t + 60e3) / 300e3) !== Math.floor(b.t / 300e3);
      if (endOf5 && b.c <= stop) return out(b.c, 'close', b.t + 60e3);
    }
    const hi = b.h > 0 ? b.h : b.c;
    if (hi > peak) peak = hi;
    if (o.tr > 0) { const s = peak * (1 - o.tr / 100); if (s > stop) stop = s; }
  }
  const last = xs.at(-1);
  return out(last.c, 'end', last.t + 60e3);
}
export const barsOf = raw => (Array.isArray(raw) ? raw : []).map(k => ({ t: Date.parse(String(k?.candle_date_time_kst || '').slice(0, 19) + '+09:00'), o: +k?.opening_price, h: +k?.high_price, l: +k?.low_price, c: +k?.trade_price })).filter(b => fin(b.t) && b.c > 0).sort((a, b) => a.t - b.t);
// 그림자 줄 채점: 그랬다면(sim) − 실제(x) · 산 값(e) 대비 %
export function gradePend(p, bars) {
  const s = simHold(bars, { from: p.from, until: p.until, stop: p.stop, peak: p.peak, tr: p.tr, init: p.init, confirm: p.k === 'w' });
  if (!s || !(p.e > 0) || !(p.x > 0)) return null;
  return { t: p.t, m: p.m, would: r3((s.px / p.e - 1) * 100), act: r3((p.x / p.e - 1) * 100), diff: r3((s.px - p.x) / p.e * 100), how: s.why };
}

// ── 💸 지정가 먼저 (순수) ────────────────────────────────────────────────────
// 지정가 값: 매도 1호가 − 1호가 단위 (매수 1호가보다 높을 때) · 아니면 매도 1호가
export function limitPx(ask, bid) {
  const t = tickOf(ask), d = Math.max(0, -Math.floor(Math.log10(t) + 1e-9)), L = +(ask - t).toFixed(d);
  return L > bid ? L : ask;
}
// 실시간 체결 한 건으로 그림자 지정가 상태 갱신 → 끝났으면 { fill, px, how } · 아니면 null
//  체결: 지정가보다 높은 체결 · 또는 지정가와 같은 값의 시장가 매수 체결(우리가 그 값의 첫 줄일 때만: 지정가 < 매도 1호가)
//  손절선 +0.2% 안으로 내려오면 바로 취소 → 그 값에 시장가 · 5초 지나면 시장가(그 뒤 첫 체결)
export function lsStep(p, px, ab, at) {
  if (!(px > 0) || p.done) return null;
  if (at < p.t0) return null;
  if (at <= p.t0 + XX.lsWaitMs) {
    if (p.stop > 0 && px <= p.stop * (1 + XX.lsStopPad / 100)) return (p.done = { fill: 0, px, how: 'stop' });
    if (px > p.L + 1e-12 || (px >= p.L - 1e-12 && ab === 'BID' && p.L < p.ask - 1e-12)) return (p.done = { fill: 1, px: p.L, how: 'fill' });
    p.n = (p.n || 0) + 1;
    return null;
  }
  return (p.done = { fill: 0, px, how: 'late' });
}

// ── 증명 ──────────────────────────────────────────────────────────────────
let PROOF = {};
export const xxReset = () => { PROOF = {}; for (const k of ['hold', 'wick', 'limit']) XL[k] = false; LSP.clear(); };
export function xxProof(k, v = xxLoad(), now = Date.now(), o = {}) {
  if (!o.fresh && PROOF[k] && now - PROOF[k].at < XX.proofMs) return PROOF[k];
  const rows = v?.[k]?.rows || [], R = rows.filter(r => !r.live && fin(r.diff)), L = k === 'l';
  const st = statA(aggSum(R.map(r => [1, r.diff, r.diff * r.diff]))), need = L ? XX.lsMinRows : XX.minRows, tMin = L ? XX.lsT : XX.tMin;
  const days = R.length ? (now - Math.min(...R.map(r => r.t || now))) / 86400e3 : 0;
  let ok = false, why, rb = null;
  if (st.n < need) why = `그림자 ${st.n}/${need}줄`;
  else if (L && days < XX.lsDays) why = `그림자 ${Math.floor(days)}/${XX.lsDays}일`;
  else if (!(L ? st.m > 0 : st.m >= 0)) why = `평균 ${st.m}% ${L ? '≤' : '<'} 0`;
  else if (!(st.t >= tMin)) why = `t ${st.t} < ${tMin} (운일 수 있음)`;
  else {
    rb = verdict(R.map(r => ({ t: r.t, net: r.diff })));
    ok = rb.st === 'ok'; why = ok ? `평균 +${st.m}% · t ${st.t} · ${rb.badge}` : `🧪 운 거르기 ${rb.st === 'few' ? '표본 부족' : '안 됨'} (${rb.why})`;
  }
  const LV = rows.filter(r => r.live && fin(r.diff) && now - (r.t || 0) <= XX.liveDays * 86400e3).slice(-XX.liveN), ls = r3(LV.reduce((a, r) => a + r.diff, 0));
  if (ok && LV.length >= XX.liveMin && ls < 0) { ok = false; why = `실전 최근 ${LV.length}번 합계 ${ls}% → 그림자로 되돌림`; }
  return (PROOF[k] = { at: now, ok, why, n: st.n, need, m: st.m, t: st.t, live: rows.filter(r => r.live).length });
}
// 실전 스위치 다시 정함 (⚙ 끄면 꺼짐)
export function xxArm(cfg = {}, v = xxLoad(), now = Date.now()) {
  XL.hold = cfg.exitHold !== 'off' && xxProof('h', v, now).ok;
  XL.wick = cfg.wickConfirm !== 'off' && xxProof('w', v, now).ok;
  XL.limit = cfg.limitSell !== 'off' && xxProof('l', v, now).ok;
  return { ...XL };
}
// 📋 현황판 줄 (그림자 n/N · 실전)
export function xxBoardText(cfg = {}, v = xxLoad(), now = Date.now()) {
  const part = (k, off) => {
    const p = xxProof(k, v, now), pd = v[k]?.pend?.length || 0;
    const s = off ? '⚙ 꺼짐' : p.ok ? `🟢 실전 (${p.live}번)` : `그림자 ${p.n}/${p.need}${k === 'l' ? ` · ${XX.lsDays}일` : ''} (${p.why})`;
    return `${KO[k]}: ${s}${pd ? ` · 채점 대기 ${pd}` : ''}`;
  };
  return [part('h', cfg.exitHold === 'off'), part('w', cfg.wickConfirm === 'off'), part('l', cfg.limitSell === 'off') + (v.l?.nob ? ` · 호가 없어 못 잰 ${v.l.nob}번` : '')].join(' · ');
}

// ── 엔진 메서드 ────────────────────────────────────────────────────────────
const LSP = new Map(); // 💸 그림자 지정가 (5초 · 메모리만)
export const methods = {
  // 1분마다: 실전 스위치 · 그림자 줄 하나 채점 (기다리지 않음) · 💸 늦은 그림자 마무리
  xxTick(now = Date.now()) {
    if (now - (this.xxAt || 0) < XX.everyMs) return;
    this.xxAt = now;
    try { xxArm(this.cfg || {}, undefined, now); } catch { /* 꺼진 채로 */ }
    try { this.lsFlush(now); } catch { /* 기록만 */ }
    if (!this.xxBusy && this.api?.candles) { this.xxBusy = true; this.xxGrade(now).catch(() => {}).finally(() => { this.xxBusy = false; }); }
  },
  async xxGrade(now = Date.now()) {
    const v = xxLoad();
    for (const k of ['h', 'w']) {
      const P = v[k].pend;
      v[k].pend = P.filter(p => now - p.until <= XX.gradeMaxMs); // 너무 오래 못 한 줄은 버림
      const p = v[k].pend.find(x => now >= x.until + XX.gradeLagMs);
      if (!p) { if (v[k].pend.length !== P.length) xxSave(v); continue; }
      let raw;
      const late = now - p.from > 195 * 60e3, n = Math.min(200, Math.ceil(((late ? p.until : now) - p.from) / 60e3) + 3); // 최신 봉으로 '시작'까지 못 닿으면 끝 시각 기준으로 받음
      try { raw = await this.api.candles(p.m, 1, n, late ? new Date(p.until + 60e3 + 9 * 3600e3).toISOString().slice(0, 19) : ''); } catch { continue; }
      const g = gradePend(p, barsOf(raw)), w = xxLoad(); // 받는 사이 다른 줄이 들어왔을 수 있음
      w[k].pend = w[k].pend.filter(x => !(x.t === p.t && x.m === p.m)).filter(x => now - x.until <= XX.gradeMaxMs);
      if (g) w[k].rows.push(g);
      xxSave(w);
      return g; // 한 번에 하나
    }
    return null;
  },
  // 거래 끝 (전량): ⏱·🪤 그림자 대기 줄 · 실전 줄
  xxClose(pos, trade, why, f, now = Date.now()) {
    try {
      if (!pos || pos.mode === 'hand' || !(f?.avg > 0) || !(pos.entry > 0)) return null;
      const v = xxLoad(); let ch = 0;
      const e = pos.entry, x = +f.avg;
      // ⏱ 실전: 60분에 팔았다면(그때 값) 대비
      if (pos.xh?.px > 0) { v.h.rows.push({ t: now, m: pos.market, live: 1, diff: r3((x - pos.xh.px) / e * 100) }); ch = 1; }
      else if (why === 'scalpmax' && (pos.maxMin || SCALP.maxMin) < XH.maxMin && xhOk(pos, this.cfg || {})) {
        v.h.pend.push({ k: 'h', t: now, m: pos.market, from: now, until: pos.openedAt + XH.maxMin * 60e3, e, x, stop: pos.stop, peak: Math.max(pos.peak || 0, pos.maxPx || 0), tr: pos.trailPct || scalpTrail((e - pos.initStop) / e * 100), init: pos.initStop }); ch = 1;
      }
      // 🪤 실전: 처음 닿았을 때 팔았다면(그 선 − 미끄러짐) 대비
      if (pos.wc?.d0 > 0) { v.w.rows.push({ t: now, m: pos.market, live: 1, diff: r3((x - pos.wc.d0 * (1 - XX.slip0 / 100)) / e * 100), how: pos.wc.p || '' }); ch = 1; }
      else if ((why === 'stop' || why === 'trailstop') && !pos.locked && !pos.big4 && !pos.grid && pos.initStop > 0 && pos.stop > pos.initStop * (1 + 1e-9) && !(pos.fd && pos.fd.p)) {
        const end = pos.scalp ? pos.openedAt + (pos.xh ? XH.maxMin : pos.maxMin || SCALP.maxMin) * 60e3 : now + 60 * 60e3;
        v.w.pend.push({ k: 'w', t: now, m: pos.market, from: now, until: Math.min(now + XX.wickMaxMin * 60e3, Math.max(now + XX.wickMinMin * 60e3, end)), e, x, stop: pos.stop, peak: Math.max(pos.peak || 0, pos.maxPx || 0), tr: pos.checked || pos.partialDone ? pos.trailPct || 0 : 0, init: pos.initStop }); ch = 1;
      }
      if (ch) xxSave(v);
      return ch;
    } catch { return null; }
  },
  // 💸 매도 보내기 직전 (close): 급하지 않은 매도만 · 신선한 1호가가 있어야 잼
  lsStart(pos, why, px, now = Date.now()) {
    try {
      if (!pos || pos.mode === 'hand' || !LS_WHY.has(why) || this.cfg?.limitSell === 'off') return null;
      const b = bookNow(pos.market, now);
      if (!b) { const v = xxLoad(); v.l.nob = (v.l.nob || 0) + 1; xxSave(v); return null; }
      const id = `${pos.id || pos.market}:${now}`;
      LSP.set(id, { id, m: pos.market, t0: now, ask: b.ask, bid: b.bid, L: limitPx(b.ask, b.bid), stop: pos.stop || 0, ref: pos.mode === 'live' ? 0 : b.bid, live: XL.limit && pos.mode === 'live' ? 1 : 0 });
      return id;
    } catch { return null; }
  },
  // 매도 체결 뒤: 실제 체결 평균 (실전만 · 가상은 그때 매수 1호가) · 🛡 v228.13 지훈이 지정가로 판 것(ex lim)은 그림자 증명에 안 섞음
  lsAfter(id, f) { const p = id && LSP.get(id); if (p && f?.ex?.sty === 'lim' && !p.live) { LSP.delete(id); return; } if (p && f?.avg > 0 && !p.ref) p.ref = +f.avg; if (p && f?.ls) p.real = f.ls; },
  // 실시간 체결 한 건 (onRtTick)
  lsSee(m, px, ab, at = Date.now()) {
    if (!LSP.size) return;
    for (const p of LSP.values()) if (p.m === m && !p.done) lsStep(p, px, ab, at);
    this.lsFlush(at);
  },
  // 끝난 그림자 → 줄 · 5초 뒤 체결이 없으면 그 뒤 1호가(매수)로 · 1분 넘게 못 끝내면 버림
  lsFlush(now = Date.now()) {
    if (!LSP.size) return 0;
    let v = null, n = 0;
    for (const [id, p] of LSP) {
      if (!p.done && now > p.t0 + XX.lsWaitMs) { const b = bookNow(p.m, now); if (b && b.at > p.t0 + XX.lsWaitMs) p.done = { fill: 0, px: b.bid, how: 'late' }; }
      if (p.live && p.real) { // 실전 지정가로 판 줄은 실제 결과 (그림자 아님) · 개선 = 실제 체결 − 보낼 때 매수 1호가 (%)
        v ||= xxLoad(); v.l.rows.push({ t: p.t0, m: p.m, live: 1, diff: r3(fin(+p.real.imp) ? +p.real.imp : 0), fill: p.real.fill ? 1 : 0 }); LSP.delete(id); n++;
      } else if (!p.live && p.done && p.ref > 0) {
        v ||= xxLoad(); v.l.rows.push({ t: p.t0, m: p.m, diff: r3((p.done.px / p.ref - 1) * 100), fill: p.done.fill, how: p.done.how }); LSP.delete(id); n++;
      } else if (now - p.t0 > XX.lsLateMs) LSP.delete(id);
    }
    if (v) xxSave(v);
    return n;
  },
  xxLines(now = Date.now()) { try { return [xxBoardText(this.cfg || {}, undefined, now)]; } catch { return []; } },
};

// ── 💸 실전 길 (broker.sell · XL.limit 이 켜졌을 때만 · 시험은 가짜 api 로) ─────────────────────
//  1) 지정가(매도 1호가 −1호가 단위)로 걸기 · 못 걸면 null (→ 평소 시장가)
//  2) 5초 동안 1초마다 주문 확인 · 다 팔리면 끝 · 값(pxNow)이 손절선 +0.2% 안으로 내려오면 바로 취소
//  3) 취소 → 주문 다시 읽기 · done·cancel 이 확인될 때까지 3번 · 끝내 못 하면 throw (e.lsOpen = uuid: 주문이 아직 걸려 있을 수 있음 → broker 가 판 것으로 보지 않고 기록을 남김)
//     남은 양이 5천 원↑ 이면 시장가 · 아래면 찌꺼기 (dust: 남은 양 → broker 가 원래 이유로 전량 판 것으로 기록)
//  지금 값(pxNow)을 모르면 바로 취소·시장가 (손절선 근처 취소가 꺼지지 않게)
//  → { vol, funds, fee, lim:{ L, vol }, mk:{ vol } , uuid } · 결과 모름은 throw (e.unknown)
export async function limitSellFlow(api, { market, qty, ask, bid, stop = 0, fmtVol = String }, o = {}) {
  const sleep = o.sleep || (ms => new Promise(r => setTimeout(r, ms))), pxNow = o.pxNow || (() => 0), now = o.now || Date.now;
  const fillOf = o.fillOf || (x => { const vol = +x?.executed_volume || 0, funds = (x?.trades || []).reduce((a, t) => a + (+t.funds || +t.price * +t.volume || 0), 0) || vol * (+x?.price || 0); return { vol, funds, fee: +x?.paid_fee || 0 }; });
  const unk = e => Object.assign(e instanceof Error ? e : new Error(String(e)), { unknown: true });
  const lsOpenErr = (e, u) => Object.assign(unk(e), { lsOpen: u || '?' });
  if (!(ask > 0) || !(bid > 0) || !(qty > 0) || !api?.sellLimit) return null;
  const L = limitPx(ask, bid);
  if (!(L * qty >= XX.minKRW)) return null;
  let od;
  try { od = await api.sellLimit(market, L, fmtVol(qty)); } catch (e) { if (o.unknownErr?.(e)) throw lsOpenErr(e, '?'); return null; } // 결과 모름: 지정가가 걸렸을 수 있음 (uuid 모름 → 다음에 빗썸 대기 주문에서 찾아 취소)
  if (!od?.uuid) return null;
  const t0 = now();
  let x = null, cut = '';
  const waitMs = o.waitMs > 0 ? +o.waitMs : XX.lsWaitMs, cutAt = o.cutPx > 0 ? +o.cutPx : stop > 0 ? stop * (1 + XX.lsStopPad / 100) : 0; // 🛡 v228.13 지훈: 기다리는 시간 · 바로 시장가로 바꿀 값 (추적 익절은 본전 위 선 · 없으면 손절선 +0.2%)
  while (now() - t0 < waitMs) {
    await sleep(XX.lsStepMs);
    try { x = await api.order(od.uuid); } catch { x = null; }
    if (x?.state === 'done') break;
    const p = +pxNow();
    if (!(p > 0)) { cut = 'nopx'; break; } // 🔧 v211 검사: 지금 값을 모르면 손절선 근처 취소를 못 함 → 바로 취소·시장가
    if (cutAt > 0 && p <= cutAt) { cut = 'stop'; break; }
  }
  if (x?.state !== 'done') {
    // 🔧 v211 검사: 취소가 확인(done·cancel)될 때까지 다시 취소·다시 읽기 · 끝내 확인 못 하면 '주문이 아직 걸려 있을 수 있음'(lsOpen) → 잔고로 판 것으로 보지 않음
    let ok = false;
    for (let i = 0; i < XX.lsCancelN && !ok; i++) {
      if (i) await sleep(XX.lsStepMs);
      try { await api.cancel(od.uuid); } catch { /* 이미 끝났을 수 있음 */ }
      try { x = await api.order(od.uuid); } catch { x = null; }
      ok = x?.state === 'done' || x?.state === 'cancel';
    }
    if (!ok) throw lsOpenErr(new Error('지정가 매도 취소가 확인되지 않음'), od.uuid);
  }
  const a = fillOf(x);
  const rest = Math.max(0, qty - a.vol), pr = +pxNow() || bid;
  let b = { vol: 0, funds: 0, fee: 0, uuid: null };
  if (rest * pr < XX.minKRW && rest > 0 && a.vol > 0) return { vol: a.vol, funds: a.funds, fee: a.fee, uuid: od.uuid, lim: { L, vol: a.vol, cut }, mk: { vol: 0 }, dust: rest, dustPx: pr }; // 🔧 v211 검사: 남은 양이 최소 주문 밑 → 찌꺼기로 (broker 가 원래 이유로 전량 기록)
  if (rest * pr >= XX.minKRW) {
    let mo;
    try { mo = await api.sellMarket(market, fmtVol(rest)); } catch (e) { if (o.unknownErr?.(e)) throw unk(e); if (!a.vol) throw e; mo = null; }
    if (mo?.uuid) { const f = o.waitFill ? await o.waitFill(mo.uuid) : fillOf(await api.order(mo.uuid)); b = { vol: f.vol, funds: f.funds, fee: f.fee, uuid: mo.uuid }; }
  }
  return { vol: a.vol + b.vol, funds: a.funds + b.funds, fee: a.fee + b.fee, uuid: a.vol ? od.uuid : b.uuid || od.uuid, lim: { L, vol: a.vol, cut }, mk: { vol: b.vol } };
}
