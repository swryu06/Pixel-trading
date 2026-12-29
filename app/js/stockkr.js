// 🇰🇷 v228.183 국내 4칸 (주식팀 · 시드 50만 원 · 35:25:15:25 · krbot/bots/kr_bot.py 와 같은 규칙) — 🔴 실전 (⚙ krTeam 기본 'live')
//  칸: 091160 KODEX 반도체 35% A 돌파 K=0.6 (20MA 거름 끔) · 229200 KODEX 코스닥150 25% B 20MA 스윙 +10%/−5% ·
//      069500 KODEX 200 15% B 20MA 스윙 +7%/−3.5% · 042700 한미반도체 25% A 돌파 K=0.5 (매도 거래세 0.20%)
//  A 돌파: 목표가 = 오늘 시가 + 전일 (고가−저가) × K · 지금 값 ≥ 목표가면 매수 (칸마다 하루 한 번) · 15:20 전량 매도
//  B 스윙: 아침마다 일봉으로 다시 셈 · 어제 종가가 20MA 위로 올라섬(그제는 아님) → 시가 매수 · 보유 중 어제 종가 ≤ 20MA → 시가 매도 · 장중 익절·손절 (매수값 기준)
//  정수 주: 수량 = floor(칸 현금 ÷ (값 × (1+슬리피지) × (1+수수료))) · 0주면 에러 아님 → 장부에 'skipped_insufficient_cash' (칸 현금 · 1주 필요액) · 칸마다 하루 한 번
//  매달 첫 거래일 장 전: 보유 없는 칸들의 현금을 모아 목표 비중대로 다시 나눔
//  시간: KST 08:45~15:30 · 국내 영업일만 (토스 GET /api/v1/market-calendar/KR) · 주문 길은 서버 앱의 __ptToss (server/toss.mjs 국내 장부 'ptk-') 뿐
//  장부 두 개: 🔴 live (토스 실제 주문) · 🟢 shadow (그림자 · 같은 신호를 모의 체결 · 늘 같이 돎 = 실전이 막힌 날의 대신)
//   실전 조건: ⚙ krTeam 'live' + 서버 앱(토스 길) + 서버 모드 켜짐 + 토스 키 + 오늘 국내 영업일 + 살 수 있는 원화 ≥ 실전 4칸 현금 합 → 아니면 그날은 그림자만 (까닭 기록 · 미국·코인은 안 건드림)
//   실전 보유가 있는데 실전이 막히면 매도는 계속 시도 (서버 모드 꺼짐 등 주문 자체가 안 되면 🚨 하루 한 번)
//  🧠 아이 검사 (주문 전 · 서버 tossGuardKR 도 한 번 더): 4종목 · 'ptk-' 번호 · 정수 주 · 하루 20건 · 매수 한 건 50만원 이하 · 칸 현금 안 · 매도 ≤ 장부 수량
//  출금·이체·환전 주문 없음 · 원화만 · 키·토큰·계좌 번호는 이 파일에 없음
import { kstDate, kstHm, kstMdHm, stockLogPush, LOG_KEY } from './stockcore.js';
import { stkVisitText } from './stkvisit.js';

export const KR_KEY = 'stockKr';
export const KR_SKIP = 'skipped_insufficient_cash';
export const KR_MODES = Object.freeze(['live', 'shadow', 'off']);
export const KR = Object.freeze({
  seed: 500000,
  sleeves: Object.freeze([
    Object.freeze({ t: '091160', name: 'KODEX 반도체', w: 0.35, type: 'A', k: 0.6, maFilter: false, tax: 0 }),
    Object.freeze({ t: '229200', name: 'KODEX 코스닥150', w: 0.25, type: 'B', tp: 10, sl: 5, tax: 0 }),
    Object.freeze({ t: '069500', name: 'KODEX 200', w: 0.15, type: 'B', tp: 7, sl: 3.5, tax: 0 }),
    Object.freeze({ t: '042700', name: '한미반도체', w: 0.25, type: 'A', k: 0.5, maFilter: false, tax: 0.2 }),
  ]),
  feePct: 0.015, slipPct: 0.05, // settings_kr.json costs (편도 %)
  start: '08:45', open: '09:00', exit: '15:20', end: '15:30',
  maxN: 20, ordMaxKRW: 500000, gateMs: 10 * 60e3, retryMs: 5 * 60e3, jMax: 400, eqMax: 400, minBars: 21,
});
export const KR_SYMS = Object.freeze(KR.sleeves.map(s => s.t));
const SL = Object.fromEntries(KR.sleeves.map(s => [s.t, s]));
export const KR_TAG_KO = Object.freeze({ breakout_entry: '돌파', close_1520: '15:20 청산', carry_exit: '어제 못 판 돌파 정리', ma20_cross_up: '20MA 상향', ma20_break: '20MA 이탈', stop_loss: '손절', take_profit: '익절', [KR_SKIP]: '현금 < 1주', skipped_order_cap: '1회 한도 넘음', skipped_day_cap: '하루 20건 넘음' });
const fin = x => typeof x === 'number' && Number.isFinite(x);
const won = x => `${Math.round(+x || 0).toLocaleString('en-US')}원`;
const pctS = (x, d = 1) => (fin(x) ? `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(d)}%` : '—');
const r2 = x => Math.round(x * 100) / 100;
const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : null);
export const krMode = c => (KR_MODES.includes(c?.krTeam) ? c.krTeam : 'live');
export const krNeed1 = px => px * (1 + KR.slipPct / 100) * (1 + KR.feePct / 100); // 1주에 필요한 현금
export const krQty = (cash, px) => (px > 0 && cash > 0 ? Math.max(0, Math.floor(cash / krNeed1(px) + 1e-9)) : 0);

// ── 장부
const sl0 = cash => ({ cash, qty: 0, entry: null, cost: null, entryD: '', pend: null, busy: null, retryAt: 0, again: '' }); // again: 안 된 매도 까닭 (다음 확인에 다시)
export function krBook(seed = KR.seed, d = '') { return { sl: Object.fromEntries(KR.sleeves.map(s => [s.t, sl0(seed * s.w)])), n: { d: '', n: 0 }, reb: '', dd: { d: '', sl: {} }, startD: d, seed }; }
export function krInit(now = Date.now()) { return { v: 'kr1', bk: { live: null, shadow: krBook(KR.seed, kstDate(now)) }, day: { d: '', prep: {}, holiday: false, closed: false, live: false, why: '', gateAt: 0, snapAt: 0, preErr: '' }, journal: [], eq: [], px: {}, note: {} }; }
export function krLoad(raw, now = Date.now()) {
  const o = obj(raw); if (!o || o.v !== 'kr1' || !obj(o.bk) || !obj(o.bk.shadow)) return krInit(now);
  o.journal = Array.isArray(o.journal) ? o.journal : []; o.eq = Array.isArray(o.eq) ? o.eq : []; o.px = obj(o.px) || {}; o.note = obj(o.note) || {};
  o.day = { d: '', prep: {}, holiday: false, closed: false, live: false, why: '', gateAt: 0, snapAt: 0, preErr: '', ...(obj(o.day) || {}) };
  for (const b of [o.bk.live, o.bk.shadow]) if (b) { for (const s of KR.sleeves) if (!obj(b.sl?.[s.t])) { b.sl = b.sl || {}; b.sl[s.t] = sl0(0); } b.n = obj(b.n) || { d: '', n: 0 }; b.dd = obj(b.dd) || { d: '', sl: {} }; }
  return o;
}
export const krCashSum = b => (b ? KR.sleeves.reduce((a, s) => a + (+b.sl[s.t].cash || 0), 0) : 0);
export function krValue(b, px = {}) {
  if (!b) return 0;
  return KR.sleeves.reduce((a, s) => { const x = b.sl[s.t]; return a + (+x.cash || 0) + (x.qty > 0 ? x.qty * (+px[s.t] || +x.entry || 0) : 0); }, 0);
}
export function krJournal(st, rec) { st.journal.push(rec); if (st.journal.length > KR.jMax) st.journal.splice(0, st.journal.length - KR.jMax); return rec; }

// ── 일봉 → 오늘 신호 재료 (bars: 오늘 앞 날짜만 · 오래된 것 → 새 것)
export function krPrep(bars) {
  const a = (Array.isArray(bars) ? bars : []).filter(b => b && fin(+b.c) && +b.c > 0);
  if (a.length < KR.minBars) return null;
  const c = a.map(b => +b.c), n = c.length, prev = a[n - 1];
  const ma = c.slice(n - 20).reduce((x, y) => x + y, 0) / 20, maPrev = c.slice(n - 21, n - 1).reduce((x, y) => x + y, 0) / 20;
  return { d: prev.d, prevC: +prev.c, range: Math.max(0, +prev.h - +prev.l), ma: r2(ma), above: +prev.c > ma, abovePrev: c[n - 2] > maPrev };
}
// 매달 첫 거래일 장 전: 보유 없는 칸(체결 기다림 없음)들의 현금을 목표 비중대로 (kr_bot.rebalance 와 같음 · 없으면 다음 날 다시)
export function krRebalance(b, month) {
  if (!b || b.reb === month) return null;
  const flat = KR.sleeves.filter(s => b.sl[s.t].qty === 0 && !b.sl[s.t].busy);
  const pool = flat.reduce((a, s) => a + b.sl[s.t].cash, 0), wsum = flat.reduce((a, s) => a + s.w, 0);
  if (!flat.length || !(wsum > 0)) return null;
  const detail = {};
  for (const s of flat) { const nw = pool * s.w / wsum; detail[s.t] = [Math.round(b.sl[s.t].cash), Math.round(nw)]; b.sl[s.t].cash = nw; }
  b.reb = month;
  return detail;
}
// 아침: B 칸 대기 신호 (보유 + 20MA 아래 → 시가 매도 · 빈 칸 + 오늘 처음 위 → 시가 매수)
export function krMorning(b, prep, d) {
  b.dd = { d, sl: {} };
  for (const s of KR.sleeves) {
    const p = prep[s.t], x = b.sl[s.t]; b.dd.sl[s.t] = { opened: false, open: 0, target: 0, done: false, skip: '' };
    if (s.type !== 'B') continue;
    x.pend = !p ? null : x.qty > 0 && !p.above ? 'sell_open' : x.qty === 0 && p.above && !p.abovePrev ? 'buy_open' : null;
  }
}
// 장중 한 번 (순수 · 값 pxBy 로 할 일만 냄 · 수량·체결은 실행 쪽) → [{ t, side, why }]
//  opts.opens: { t: 오늘 시가 } (토스 오늘 일봉 · 없으면 첫 값)
export function krTick(b, prep, pxBy, hm, d, { opens = {}, exitOnly = false } = {}) {
  const out = [];
  if (hm < KR.open || hm >= KR.end) return out;
  for (const s of KR.sleeves) {
    const x = b.sl[s.t], di = b.dd?.sl?.[s.t], p = prep[s.t], px = +pxBy[s.t];
    if (!di || !p || !(px > 0) || x.busy) continue;
    if (x.again && x.qty > 0) { if (x.pend === 'sell_open') x.pend = null; out.push({ t: s.t, side: 'SELL', why: x.again }); continue; } // 지난 매도가 안 됨 → 다시
    if (s.type === 'A') {
      if (x.qty > 0 && x.entryD && x.entryD < d) { out.push({ t: s.t, side: 'SELL', why: 'carry_exit' }); continue; }
      if (!di.opened) {
        di.opened = true; di.open = +opens[s.t] > 0 ? +opens[s.t] : px; di.target = r2(di.open + p.range * s.k);
        if (s.maFilter && !p.above) di.done = true;
      }
      if (x.qty > 0 && hm >= KR.exit) out.push({ t: s.t, side: 'SELL', why: 'close_1520' });
      else if (!exitOnly && !di.done && x.qty === 0 && hm < KR.exit && p.range > 0 && px >= di.target) { di.done = true; out.push({ t: s.t, side: 'BUY', why: 'breakout_entry' }); }
    } else {
      if (!di.opened) {
        di.opened = true; di.open = +opens[s.t] > 0 ? +opens[s.t] : px;
        const pd = x.pend; x.pend = null;
        if (pd === 'sell_open' && x.qty > 0) { out.push({ t: s.t, side: 'SELL', why: 'ma20_break' }); continue; }
        if (pd === 'buy_open' && x.qty === 0) { if (!exitOnly) out.push({ t: s.t, side: 'BUY', why: 'ma20_cross_up' }); continue; }
      }
      if (x.qty > 0 && x.entry > 0) {
        if (px <= x.entry * (1 - s.sl / 100) + 1e-9) out.push({ t: s.t, side: 'SELL', why: 'stop_loss' }); // 부동소수 오차 (100 × 1.07 = 107.00000000000001)
        else if (px >= x.entry * (1 + s.tp / 100) - 1e-9) out.push({ t: s.t, side: 'SELL', why: 'take_profit' });
      }
    }
  }
  return out;
}
// 체결을 장부에 (f: { qty, px(평균), comm, tax })
export function krApplyFill(b, t, side, f, d) {
  const x = b.sl[t], q = Math.floor(+f.qty || 0); if (!(q > 0) || !(+f.px > 0)) return null;
  if (side === 'BUY') {
    const cost = f.px * q + (+f.comm || 0);
    x.cash -= cost; x.qty += q; x.cost = (x.cost || 0) + cost; x.entry = x.cost / x.qty; x.entryD = d;
    return { cost };
  }
  const qq = Math.min(q, x.qty), got = f.px * qq - (+f.comm || 0) - (+f.tax || 0), part = x.qty > 0 ? qq / x.qty : 1, cost = (x.cost || 0) * part, pnl = got - cost;
  x.cash += got; x.qty -= qq; x.cost = (x.cost || 0) - cost;
  if (x.qty <= 0) { x.qty = 0; x.entry = null; x.cost = null; x.entryD = ''; x.again = ''; }
  return { got, pnl, pnlPct: cost > 0 ? pnl / cost * 100 : null };
}
// 그림자 체결 (값 ± 슬리피지 · 수수료 · 매도 거래세)
export function krPaper(t, side, qty, px) {
  const fill = px * (side === 'BUY' ? 1 + KR.slipPct / 100 : 1 - KR.slipPct / 100), gross = fill * qty;
  return { qty, px: fill, comm: gross * KR.feePct / 100, tax: side === 'SELL' ? gross * (SL[t]?.tax || 0) / 100 : 0 };
}
export const krCid = (d, t, side, n) => `ptk-${String(d).replace(/-/g, '').slice(2)}-${t}-${side[0]}${String(n).padStart(2, '0')}`;
// 🧠 아이 주문 검사 (국내 · 순수) · o: { cid, t, side, qty, px } · ctx: { n, cash, held }
export function krAiCheck(o, ctx = {}) {
  const bad = (code, why) => ({ ok: false, code, why });
  if (!o || !KR_SYMS.includes(o.t)) return bad('symbol', `국내 허용 종목 밖 (${String(o?.t || '?').slice(0, 8)})`);
  if (!/^ptk-[A-Za-z0-9_-]{4,32}$/.test(String(o.cid || ''))) return bad('notrule', '국내 규칙 주문 번호 아님');
  if (o.side !== 'BUY' && o.side !== 'SELL') return bad('amount', '주문 방향 이상');
  if (!(Number.isInteger(o.qty) && o.qty > 0)) return bad('amount', '수량이 정수가 아니거나 0 이하');
  if (!(+o.px > 0)) return bad('amount', '값을 몰라 금액 확인 불가');
  if (!((+ctx.n || 0) < KR.maxN)) return bad('count', `하루 ${KR.maxN}건 넘음`);
  const notional = o.qty * o.px;
  if (o.side === 'BUY' && notional > KR.ordMaxKRW) return bad('big', `매수 한 건 ${won(KR.ordMaxKRW)} 넘음`);
  if (o.side === 'BUY' && o.qty * krNeed1(o.px) > (+ctx.cash || 0) + 1) return bad('cash', '칸 현금보다 큰 매수');
  if (o.side === 'SELL' && o.qty > (+ctx.held || 0)) return bad('sellable', '장부 수량보다 큰 매도');
  return { ok: true, notional };
}
// 실전 관문 (순수) → { live, why, exitOk }
export function krGate({ mode = 'live', path = false, snap = null, need = 0 } = {}) {
  if (mode === 'off') return { live: false, why: '⚙ 국내 4칸 꺼짐', exitOk: false };
  if (!path) return { live: false, why: '실전 주문 길 없음 (서버 앱만)', exitOk: false };
  if (!snap?.ok) return { live: false, why: /없는 일/.test(String(snap?.why || '')) ? '서버 프로그램이 예전 것 (국내 길 없음 · 서버 업데이트 필요)' : `토스 조회 실패 (${String(snap?.why || '답 없음').slice(0, 60)})`, exitOk: false };
  const exitOk = snap.srv === true && !!snap.mkt?.open;
  if (mode === 'shadow') return { live: false, why: '⚙ 그림자 (실제 주문 안 함)', exitOk };
  if (snap.srv !== true) return { live: false, why: '서버 모드 꺼짐 (서버 앱만 주문)', exitOk };
  if (!snap.mkt?.open) return { live: false, why: snap.mkt?.why || '오늘 국내 휴장', exitOk };
  if (!(fin(snap.krw) && snap.krw >= Math.floor(need))) return { live: false, why: `원화 부족 (살 수 있는 ${won(snap.krw)} < 실전 4칸 현금 ${won(need)})`, exitOk };
  return { live: true, why: '', exitOk: true };
}

// ── 화면·요약 (작은 숫자·글만)
export function krView(st, { mode = 'live', t = Date.now() } = {}) {
  if (!st || st.v !== 'kr1') return null;
  const act = st.day.live && st.bk.live ? 'live' : 'shadow', b = st.bk[act];
  const kd = kstDate(t), skips = st.journal.filter(j => j.ev === 'skip' && j.mode === act).slice(-4).reverse();
  return {
    mode, act, why: String(st.day.why || '').slice(0, 120), d: st.day.d, holiday: !!st.day.holiday, at: t,
    tot: Math.round(krValue(b, st.px)), shadowTot: Math.round(krValue(st.bk.shadow, st.px)), liveTot: st.bk.live ? Math.round(krValue(st.bk.live, st.px)) : null, n: b?.n?.d === kd ? b.n.n : 0,
    sl: KR.sleeves.map(s => { const x = b.sl[s.t], di = b.dd?.d === kd ? b.dd.sl?.[s.t] : null; return { t: s.t, cash: Math.round(x.cash), qty: x.qty, entry: x.entry ? Math.round(x.entry) : 0, px: Math.round(+st.px[s.t] || 0), tgt: di?.target ? Math.round(di.target) : 0, pend: x.pend || '', busy: !!x.busy }; }),
    skips: skips.map(j => ({ t: j.t, d: j.d, cash: Math.round(+j.cash || 0), need: Math.round(+j.need || 0), tag: j.tag })),
  };
}
const T6 = /^\d{6}$/, D10 = /^\d{4}-\d{2}-\d{2}$/;
const N0 = v => (fin(+v) && v !== null && v !== '' ? Math.round(+v) : 0);
export function krViewIn(o) {
  if (!obj(o)) return null;
  const S = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').slice(0, n) : '');
  return {
    mode: KR_MODES.includes(o.mode) ? o.mode : 'live', act: o.act === 'live' ? 'live' : 'shadow', why: S(o.why, 120), d: D10.test(String(o.d || '')) ? o.d : '', holiday: o.holiday === true, at: N0(o.at),
    tot: N0(o.tot), shadowTot: N0(o.shadowTot), liveTot: o.liveTot == null ? null : N0(o.liveTot), n: Math.min(99, Math.max(0, N0(o.n))),
    sl: (Array.isArray(o.sl) ? o.sl.slice(0, 4) : []).filter(x => obj(x) && T6.test(String(x.t)) && KR_SYMS.includes(x.t)).map(x => ({ t: x.t, cash: N0(x.cash), qty: Math.max(0, N0(x.qty)), entry: N0(x.entry), px: N0(x.px), tgt: N0(x.tgt), pend: ['buy_open', 'sell_open'].includes(x.pend) ? x.pend : '', busy: x.busy === true })),
    skips: (Array.isArray(o.skips) ? o.skips.slice(0, 4) : []).filter(x => obj(x) && KR_SYMS.includes(x.t)).map(x => ({ t: x.t, d: D10.test(String(x.d || '')) ? x.d : '', cash: N0(x.cash), need: N0(x.need), tag: /^[a-z_0-9]{1,40}$/.test(String(x.tag || '')) ? x.tag : '' })),
  };
}
const PEND_KO = { buy_open: '시가 매수 대기', sell_open: '시가 매도 대기' };
export function krCardSec(v) {
  if (!v) return { h: '🇰🇷 국내 4칸', open: false, lines: ['⏳ 아직 시작 전 (서버 앱이 KST 08:45~15:30 국내 영업일에 돎)'] };
  const badge = v.mode === 'off' ? '⚪ 꺼짐' : v.act === 'live' ? '🔴 실전' : '🟢 그림자';
  const L = [`${badge} · 시드 ${won(KR.seed)} · 35:25:15:25 · 합계 ${won(v.tot)} (${pctS((v.tot / KR.seed - 1) * 100)}) · 오늘 주문 ${v.n}/${KR.maxN}`];
  if (v.why && v.act !== 'live') L.push(`실전 아님: ${v.why}`);
  if (v.holiday) L.push('오늘 국내 휴장 (토스 장 달력)');
  for (const x of v.sl) {
    const s = SL[x.t]; if (!s) continue;
    const strat = s.type === 'A' ? `A 돌파 K${s.k}` : `B 20MA +${s.tp}/−${s.sl}%`;
    const hold = x.qty > 0 ? `${x.qty}주 @ ${won(x.entry)}` : '보유 없음';
    L.push(`${x.t} ${s.name} ${Math.round(s.w * 100)}% · ${strat} · 현금 ${won(x.cash)} · ${hold}${x.px ? ` · 지금 ${won(x.px)}` : ''}${x.tgt ? ` · 목표 ${won(x.tgt)}` : ''}${x.pend ? ` · ${PEND_KO[x.pend]}` : ''}${x.busy ? ' · ⏳ 체결 기다림' : ''}`);
  }
  for (const j of v.skips) L.push(`⏭ ${j.d.slice(5)} ${j.t} ${KR_TAG_KO[j.tag] || j.tag}${j.need ? ` (현금 ${won(j.cash)} < 1주 ${won(j.need)})` : ''}`);
  if (v.liveTot != null) L.push(`🔴 실전 장부 ${won(v.liveTot)} · 🟢 그림자 ${won(v.shadowTot)}`);
  L.push('🤖 태민 매수 · 📡 지훈 매도 · 🧠 아이 주문 검사 (4종목·정수 주·하루 20건·매수 한 건 50만원·원화만)');
  return { h: `🇰🇷 국내 4칸 (${badge})`, open: true, lines: L };
}
export function krSumLines(st, t = Date.now()) {
  if (!st || st.v !== 'kr1') return [];
  const kd = kstDate(t), act = st.day.live && st.bk.live ? 'live' : 'shadow', b = st.bk[act], v = krValue(b, st.px);
  const js = st.journal.filter(j => j.d === kd && j.mode === act);
  const nb = js.filter(j => j.ev === 'entry').length, ns = js.filter(j => j.ev === 'exit').length, nk = js.filter(j => j.ev === 'skip').length, pnl = js.filter(j => j.ev === 'exit').reduce((a, j) => a + (+j.pnl || 0), 0);
  const L = [`🇰🇷 국내 4칸 (${act === 'live' ? '🔴 실전' : '🟢 그림자'}${st.day.holiday && st.day.d === kd ? ' · 오늘 휴장' : ''}): 합계 ${won(v)} (시드 대비 ${pctS((v / KR.seed - 1) * 100)}) · 오늘 매수 ${nb} · 매도 ${ns} (실현 ${pnl >= 0 ? '+' : '−'}${won(Math.abs(pnl))}) · 건너뜀 ${nk}`];
  if (act !== 'live' && st.day.why) L.push(`🇰🇷 실전 아님: ${st.day.why}`);
  for (const s of KR.sleeves) { const x = b.sl[s.t]; if (x.qty > 0) L.push(`🇰🇷 ${s.t} ${s.name} ${x.qty}주 · 평단 ${won(x.entry)} · 지금 ${won(st.px[s.t])}`); }
  if (st.bk.live && act !== 'live') { const lv = st.bk.live, held = KR.sleeves.filter(s => lv.sl[s.t].qty > 0); if (held.length) L.push(`🚨 🇰🇷 실전 보유 ${held.map(s => `${s.t} ${lv.sl[s.t].qty}주`).join(' · ')} (실전이 막힌 날 · 매도는 계속 시도)`); }
  return L;
}

// ═══ 실행 (서버 앱 · stkMock 이 1분마다 부름) ═══
//  io { load, save } · cfg() · writer() · tossRun(op, arg) (서버 runner 길 · 없으면 null) · tg(text, key) · onVisit(text) · now()
export function makeStockKr({ io, cfg = () => ({}), writer = () => false, tossRun = null, tg = () => false, onVisit = () => {}, now = () => Date.now() } = {}) {
  const R = { busy: false, snap: null, err: '', nextAt: 0 };
  const C = () => { try { return cfg() || {}; } catch { return {}; } };
  const ld = () => { let v = null; try { v = io.load(KR_KEY, null); } catch { v = null; } return krLoad(v, now()); };
  const sv = st => { try { io.save(KR_KEY, st); } catch { /* 저장 */ } };
  const log = ({ t: sym = '', ...row }, t) => { try { io.save(LOG_KEY, stockLogPush(io.load(LOG_KEY, []), { ...row, sym }, t)); } catch { /* 기록만 */ } }; // row.t = 종목 (stockLog 의 t 는 시각)
  const tgs = (x, k) => { try { return tg(x, k); } catch { return false; } };
  const run = async (op, arg) => { try { const r = await tossRun(op, arg); return r && typeof r === 'object' ? r : { ok: false, why: '답 모양 이상' }; } catch (e) { return { ok: false, why: String(e?.message || e).slice(0, 80) }; } };
  const once = (st, key, fn) => { if (st.note[key]) return; st.note[key] = 1; fn(); };
  const name = t => `${t} ${SL[t]?.name || ''}`.trim();

  function rec(st, b, mode, t, d, ev, tag, extra = {}) {
    const r = krJournal(st, { at: t, d, mode, t: extra.t, strat: SL[extra.t]?.type === 'A' ? 'breakout' : 'ma20_swing', ev, tag, ...extra });
    log({ kind: ev === 'skip' ? 'signal' : ev === 'entry' || ev === 'exit' ? 'fill' : ev === 'order' ? 'order' : ev === 'reject' || ev === 'block' ? 'error' : 'decide', t: extra.t, by: ev === 'exit' || (ev === 'order' && extra.side === 'SELL') ? '📡 지훈' : ev === 'entry' || ev === 'order' ? '🤖 태민' : '🧠 아이', msg: `🇰🇷 ${mode === 'live' ? '실전' : '그림자'} ${extra.t || ''} ${ev} ${tag}${extra.why ? ` (${extra.why})` : ''}`.slice(0, 150), data: { mode, ev, tag, qty: extra.qty, px: extra.px, cash: extra.cash, need: extra.need } }, t);
    return r;
  }
  // 체결 알림: 🤖 태민 매수 · 📡 지훈 매도 (+ B1 주식 구석 들름) · 실전 장부, 또는 실전이 아닌 날의 그림자만
  function announce(st, mode, side, t0, f, why, res, t) {
    if (!(mode === 'live' || !st.day.live)) return;
    const tag = mode === 'live' ? '🔴 실전' : '🟢 그림자';
    if (side === 'BUY') tgs(`🤖 태민: 🇰🇷 ${name(t0)} ${f.qty}주 매수 @ ${won(f.px)} (${KR_TAG_KO[why] || why}) · ${tag}`, `krfill:${mode}:${t0}:${t}`);
    else {
      const msg = `📡 지훈: 🇰🇷 ${name(t0)} ${f.qty}주 매도 @ ${won(f.px)} (${KR_TAG_KO[why] || why}) · 손익 ${res?.pnl >= 0 ? '+' : '−'}${won(Math.abs(res?.pnl || 0))} (${pctS(res?.pnlPct)}) · ${tag}`;
      tgs(msg, `krfill:${mode}:${t0}:${t}`);
      try { const vt = stkVisitText([`📡 지훈: 🇰🇷 ${t0} 매도`]); if (vt) onVisit(vt); } catch { /* 그림만 */ }
    }
  }
  function filled(st, b, mode, t0, side, f, why, t, d, cid = '') {
    const res = krApplyFill(b, t0, side, f, d); if (!res) return null;
    rec(st, b, mode, t, d, side === 'BUY' ? 'entry' : 'exit', why, { t: t0, side, qty: f.qty, px: r2(f.px), cash: Math.round(b.sl[t0].cash), comm: r2(+f.comm || 0), tax: r2(+f.tax || 0), cid, ...(side === 'SELL' ? { pnl: Math.round(res.pnl), pnlPct: res.pnlPct == null ? null : r2(res.pnlPct) } : {}) });
    announce(st, mode, side, t0, f, why, res, t);
    return res;
  }
  const dayN = (b, d) => (b.n.d === d ? b.n.n : 0);
  // 할 일 하나 실행 (그림자: 바로 모의 체결 · 실전: 🧠 아이 검사 → 토스 주문 → 체결은 다음 확인에)
  async function act(st, b, mode, a, px, t, d) {
    const x = b.sl[a.t];
    if (a.side === 'BUY') {
      const q = krQty(x.cash, px);
      if (q <= 0) {
        if (b.dd.sl[a.t]?.skip !== KR_SKIP) { b.dd.sl[a.t].skip = KR_SKIP; rec(st, b, mode, t, d, 'skip', KR_SKIP, { t: a.t, side: 'BUY', qty: 0, px, cash: Math.round(x.cash), need: Math.round(krNeed1(px)), why: KR_TAG_KO[a.why] || a.why }); }
        return;
      }
      if (q * px > KR.ordMaxKRW) { rec(st, b, mode, t, d, 'skip', 'skipped_order_cap', { t: a.t, side: 'BUY', qty: q, px, cash: Math.round(x.cash) }); return; }
      a.qty = q;
    } else a.qty = x.qty;
    if (dayN(b, d) >= KR.maxN) { if (a.side === 'SELL') x.again = a.why; if (b.dd.sl[a.t]?.skip !== 'cap') { b.dd.sl[a.t].skip = 'cap'; rec(st, b, mode, t, d, 'skip', 'skipped_day_cap', { t: a.t, side: a.side, qty: a.qty, px }); } return; }
    if (mode === 'shadow') { b.n = { d, n: dayN(b, d) + 1 }; filled(st, b, mode, a.t, a.side, krPaper(a.t, a.side, a.qty, px), a.why, t, d); return; }
    // 🔴 실전
    if (a.side === 'SELL' && x.retryAt > t) return;
    const cid = krCid(d, a.t, a.side, dayN(b, d) + 1);
    const g = krAiCheck({ cid, t: a.t, side: a.side, qty: a.qty, px }, { n: dayN(b, d), cash: x.cash, held: x.qty });
    if (!g.ok) { rec(st, b, mode, t, d, 'block', g.code, { t: a.t, side: a.side, qty: a.qty, px, why: g.why }); tgs(`🚨 🧠 아이: 🇰🇷 ${name(a.t)} ${a.side === 'BUY' ? '매수' : '매도'} 막음 — ${g.why}`, `krblock:${d}:${a.t}:${g.code}`); if (a.side === 'SELL') { x.retryAt = t + KR.retryMs; x.again = a.why; } return; }
    b.n = { d, n: dayN(b, d) + 1 };
    x.busy = { cid, side: a.side, qty: a.qty, px, why: a.why, at: t };
    rec(st, b, mode, t, d, 'order', a.why, { t: a.t, side: a.side, qty: a.qty, px, cid });
    sv(st);
    const r = await run('krOrder', { cid, sym: a.t, side: a.side, qty: a.qty });
    if (r.ok) { x.busy.oid = String(r.orderId || '').slice(0, 80); return; }
    if (r.checking) return; // 토스가 받았는지 확인 중 → 다음 확인에 krGet 으로
    x.busy = null; b.n.n = Math.max(0, b.n.n - 1);
    if (a.side === 'SELL') { x.retryAt = t + KR.retryMs; x.again = a.why; }
    rec(st, b, mode, t, d, 'reject', String(r.code || 'rejected').slice(0, 30), { t: a.t, side: a.side, qty: a.qty, px, why: String(r.why || '').slice(0, 80) });
    tgs(`🚨 🧠 아이: 🇰🇷 ${name(a.t)} ${a.side === 'BUY' ? '매수' : '매도'} 주문 안 됨 — ${String(r.why || r.code || '토스 거절').slice(0, 80)}${a.side === 'SELL' ? ' · 5분 뒤 다시' : ''}`, `krrej:${d}:${a.t}:${a.side}:${Math.floor(t / 36e5)}`);
  }
  // 실전 체결 기다림 확인 (krGet)
  async function poll(st, b, t, d) {
    for (const s of KR.sleeves) {
      const x = b.sl[s.t], bz = x.busy; if (!bz) continue;
      const r = await run('krGet', { cid: bz.cid });
      if (r.none) { x.busy = null; if (bz.side === 'SELL') x.again = bz.why; rec(st, b, 'live', t, d, 'reject', 'not_placed', { t: s.t, side: bz.side, qty: bz.qty, why: String(r.why || '').slice(0, 60) }); continue; }
      if (!r.ok) continue;
      const fq = Math.floor(+r.filledQty || 0), fin0 = ['FILLED', 'CANCELED', 'REJECTED', 'REPLACED', 'CANCEL_REJECTED'].includes(String(r.status || '')) || (fq >= bz.qty && fq > 0);
      if (!fin0) continue;
      x.busy = null;
      if (fq > 0) {
        const avg = +r.avgPx > 0 ? +r.avgPx : bz.px, gross = avg * fq;
        filled(st, b, 'live', s.t, bz.side, { qty: fq, px: avg, comm: +r.comm > 0 ? +r.comm : gross * KR.feePct / 100, tax: bz.side === 'SELL' ? (+r.tax > 0 ? +r.tax : gross * (s.tax || 0) / 100) : 0 }, bz.why, t, d, bz.cid);
        if (bz.side === 'SELL' && x.qty > 0) { x.retryAt = 0; x.again = bz.why; } // 남은 수량은 다음 확인에 다시
      } else { rec(st, b, 'live', t, d, 'reject', String(r.status || 'unfilled').toLowerCase().slice(0, 20), { t: s.t, side: bz.side, qty: bz.qty, cid: bz.cid }); if (bz.side === 'SELL') { x.retryAt = t + KR.retryMs; x.again = bz.why; } }
    }
  }
  // 장 전 (그날 처음): 국내 장 달력 · 일봉 · 신호 · 월 리밸런싱
  async function preopen(st, t, d) {
    const prep = {};
    for (const s of KR.sleeves) {
      const r = await run('krCandles', { sym: s.t, count: 60 });
      if (!r.ok) throw new Error(`${s.t} 일봉 못 받음 (${String(r.why || '').slice(0, 40)})`);
      const p = krPrep((r.bars || []).filter(x => x.d < d));
      if (!p) throw new Error(`${s.t} 일봉 부족`);
      prep[s.t] = p;
    }
    st.day = { ...st.day, d, prep, holiday: false, closed: false, preErr: '', opens: {}, opensDone: false };
    st.note = {};
    const mon = d.slice(0, 7);
    for (const [mode, b] of Object.entries(st.bk)) {
      if (!b) continue;
      krMorning(b, prep, d);
      const det = krRebalance(b, mon);
      if (det) rec(st, b, mode, t, d, 'rebalance', 'monthly', { why: Object.entries(det).map(([k, v]) => `${k} ${v[0]}→${v[1]}`).join(' · ').slice(0, 120) });
    }
    log({ kind: 'decide', by: '🧠 아이', msg: `🇰🇷 장 전 준비 ${d} · ${KR.sleeves.map(s => `${s.t} ${s.type === 'A' ? `범위 ${Math.round(prep[s.t].range)}` : `${prep[s.t].above ? '20MA 위' : '20MA 아래'}`}`).join(' · ')}`.slice(0, 150) }, t);
  }
  async function step0() {
    const t = now();
    if (typeof tossRun !== 'function' || !writer()) return 'nolive';
    const mode = krMode(C()); if (mode === 'off') return 'off';
    if (R.busy || t < R.nextAt) return 'wait';
    const hm = kstHm(t), d = kstDate(t);
    if (hm < KR.start) return 'idle';
    R.busy = true;
    const st = ld();
    try {
      const fresh = st.day.d !== d;
      if (!fresh && st.day.closed) { if (KR.sleeves.some(s => st.bk.live?.sl[s.t].busy)) await poll(st, st.bk.live, t, d); sv(st); return 'closed'; }
      if (fresh && hm >= KR.end) { return 'idle'; } // 장 끝난 뒤 처음 켜짐 → 내일
      // 🚪 관문 (토스 조회 · 10분마다 · 장 전 처음엔 꼭)
      if (fresh || !R.snap || t - st.day.gateAt > KR.gateMs) {
        R.snap = await run('krSnap');
        st.day.gateAt = t;
        if (R.snap.ok && R.snap.mkt?.closed) { st.day = { ...st.day, d, holiday: true, closed: true, live: false, why: '오늘 국내 휴장' }; log({ kind: 'decide', by: '🧠 아이', msg: `🇰🇷 ${d} 국내 휴장 (토스 장 달력) · 쉼` }, t); sv(st); return 'holiday'; }
      }
      if (!R.snap?.ok && fresh) { R.err = String(R.snap?.why || '토스 조회 실패').slice(0, 80); st.day.why = krGate({ mode, path: true, snap: R.snap }).why; sv(st); R.nextAt = t + KR.gateMs; return 'nosnap'; }
      if (fresh) { try { await preopen(st, t, d); } catch (e) { R.err = String(e?.message || e).slice(0, 80); st.day.preErr = R.err; sv(st); R.nextAt = t + 5 * 60e3; return 'err'; } }
      // 실전 장부: 처음 실전이 될 때 시드로 만듦 (그 전엔 없음)
      const need = st.bk.live ? krCashSum(st.bk.live) : KR.seed;
      const g = krGate({ mode, path: true, snap: R.snap, need });
      if (g.live && !st.bk.live) { st.bk.live = krBook(KR.seed, d); krMorning(st.bk.live, st.day.prep, d); st.bk.live.reb = d.slice(0, 7); rec(st, st.bk.live, 'live', t, d, 'start', 'live_start', { why: `시드 ${won(KR.seed)}` }); tgs(`🔴 🇰🇷 국내 4칸 실전 시작 · 시드 ${won(KR.seed)} (35:25:15:25) · 살 수 있는 원화 ${won(R.snap.krw)}`, `krstart:${d}`); }
      if (st.day.live !== g.live || st.day.why !== g.why) {
        if (!g.live && mode === 'live') { once(st, `fb:${g.why.slice(0, 20)}`, () => { rec(st, st.bk.shadow, 'shadow', t, d, 'fallback', 'shadow_fallback', { why: g.why }); tgs(`🧠 아이: 🇰🇷 국내 4칸 오늘은 🟢 그림자 — ${g.why} (실제 주문 없음 · 미국·코인은 그대로)`, `krfb:${d}:${g.why.slice(0, 20)}`); }); }
        st.day.live = g.live; st.day.why = g.why;
      }
      // 값 (4종목 한 번에)
      const pr = await run('krPrices', { syms: KR_SYMS });
      if (!pr.ok) { R.err = `값 못 받음 (${String(pr.why || '').slice(0, 40)})`; sv(st); R.nextAt = t + 2 * 60e3; return 'nopx'; }
      for (const s of KR.sleeves) if (+pr.px?.[s.t] > 0) st.px[s.t] = +pr.px[s.t];
      // 오늘 시가: 9:05 넘어 처음 열면 토스 오늘 일봉의 시가 (없으면 첫 값)
      if (hm >= KR.open && hm > '09:05' && !st.day.opensDone) {
        st.day.opensDone = true;
        for (const s of KR.sleeves) { const r = await run('krCandles', { sym: s.t, count: 25 }); const tb = r.ok ? (r.bars || []).find(x => x.d === d) : null; if (tb?.o > 0) st.day.opens = { ...(st.day.opens || {}), [s.t]: tb.o }; }
      } else if (hm >= KR.open) st.day.opensDone = true;
      // 🔴 실전 장부: 체결 확인 → 할 일 (실전이 막힌 날은 매도만 · 주문 길도 없으면 🚨)
      const lv = st.bk.live;
      if (lv) {
        if (lv.dd?.d !== d) krMorning(lv, st.day.prep, d);
        await poll(st, lv, t, d);
        if (g.live || g.exitOk) { for (const a of krTick(lv, st.day.prep, st.px, hm, d, { opens: st.day.opens, exitOnly: !g.live })) await act(st, lv, 'live', a, st.px[a.t], t, d); }
        else if (KR.sleeves.some(s => lv.sl[s.t].qty > 0) && hm >= KR.open) once(st, 'livestuck', () => tgs(`🚨 🧠 아이: 🇰🇷 실전 보유가 있는데 주문 길이 막힘 — ${g.why} · 토스 앱에서 확인 (${KR.sleeves.filter(s => lv.sl[s.t].qty > 0).map(s => `${s.t} ${lv.sl[s.t].qty}주`).join(' · ')})`, `krstuck:${d}`));
      }
      // 🟢 그림자 장부 (늘)
      const sh = st.bk.shadow; if (sh.dd?.d !== d) krMorning(sh, st.day.prep, d);
      for (const a of krTick(sh, st.day.prep, st.px, hm, d, { opens: st.day.opens })) await act(st, sh, 'shadow', a, st.px[a.t], t, d);
      // 장 마감 (15:30 넘음): 그림자 돌파 칸 남은 것 정리 · 실전은 다음 날 시가 정리 (🚨) · 하루 자산 기록
      if (hm >= KR.end) {
        for (const s of KR.sleeves) if (s.type === 'A' && sh.sl[s.t].qty > 0 && !sh.sl[s.t].busy) await act(st, sh, 'shadow', { t: s.t, side: 'SELL', why: 'close_1520' }, st.px[s.t], t, d);
        if (lv) { const left = KR.sleeves.filter(s => s.type === 'A' && lv.sl[s.t].qty > 0); if (left.length) tgs(`🚨 🧠 아이: 🇰🇷 돌파 칸 15:20 매도가 안 됨 (${left.map(s => `${s.t} ${lv.sl[s.t].qty}주`).join(' · ')}) · 내일 시가에 정리 · 토스 앱에서 확인`, `krleft:${d}`); }
        st.eq.push({ d, sh: Math.round(krValue(sh, st.px)), ...(lv ? { lv: Math.round(krValue(lv, st.px)) } : {}) }); if (st.eq.length > KR.eqMax) st.eq.splice(0, st.eq.length - KR.eqMax);
        st.day.closed = true;
      }
      R.err = ''; sv(st);
      R.nextAt = 0;
      return st.day.live ? 'live' : 'shadow';
    } catch (e) { R.err = String(e?.message || e).slice(0, 80); try { sv(st); } catch { /* 저장 */ } R.nextAt = t + 2 * 60e3; return 'err'; } finally { R.busy = false; }
  }
  return {
    step: step0,
    state: () => ld(),
    view: (t = now()) => { try { const st = ld(); return krView(st.day.d || st.journal.length ? st : null, { mode: krMode(C()), t }); } catch { return null; } },
    sumLines: (t = now()) => { try { const st = ld(); return st.day.d ? krSumLines(st, t) : []; } catch { return []; } },
    info: () => ({ err: R.err, nextAt: R.nextAt, snap: R.snap ? { ok: !!R.snap.ok, krw: R.snap.krw ?? null, srv: R.snap.srv === true, mkt: R.snap.mkt?.why || '' } : null }),
  };
}
