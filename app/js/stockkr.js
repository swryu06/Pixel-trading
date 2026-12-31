// 🇰🇷 v228.183 국내 3칸 (주식팀 · 시드 50만 원 · 50:30:20 · krbot/bots/kr_bot.py 와 같은 규칙) — 🔴 실전 (⚙ krTeam 기본 'live')
//  칸: 091160 KODEX 반도체 50% A 돌파 K=0.6 (20MA 거름 끔) · 229200 KODEX 코스닥150 30% B 20MA 스윙 +10%/−5% ·
//      069500 KODEX 200 20% B 20MA 스윙 +7%/−3.5% · (v228.192 대표님 결정: 042700 한미반도체 뺌 → KR_OLD · 팔기만)
//  A 돌파: 목표가 = 오늘 시가 + 전일 (고가−저가) × K · 지금 값 ≥ 목표가면 매수 (칸마다 하루 한 번) · 15:20 전량 매도
//  B 스윙: 아침마다 일봉으로 다시 셈 · 어제 종가가 20MA 위로 올라섬(그제는 아님) → 시가 매수 · 보유 중 어제 종가 ≤ 20MA → 시가 매도 · 장중 익절·손절 (매수값 기준)
//  정수 주: 수량 = floor(칸 현금 ÷ (값 × (1+슬리피지) × (1+수수료))) · 0주면 에러 아님 → 장부에 'skipped_insufficient_cash' (칸 현금 · 1주 필요액) · 칸마다 하루 한 번
//  매달 첫 거래일 장 전: 보유 없는 칸들의 현금을 모아 목표 비중대로 다시 나눔
//  시간: KST 08:45~15:30 · 국내 영업일만 (토스 GET /api/v1/market-calendar/KR) · 주문 길은 서버 앱의 __ptToss (server/toss.mjs 국내 장부 'ptk-') 뿐
//  장부 두 개: 🔴 live (토스 실제 주문) · 🟢 shadow (그림자 · 같은 신호를 모의 체결 · 늘 같이 돎 = 실전이 막힌 날의 대신)
//   실전 조건: ⚙ krTeam 'live' + 서버 앱(토스 길) + 서버 모드 켜짐 + 토스 키 + 오늘 국내 영업일 + 살 수 있는 원화 ≥ 실전 3칸 현금 합 → 아니면 그날은 그림자만 (까닭 기록 · 미국·코인은 안 건드림)
//   실전 보유가 있는데 실전이 막히면 매도는 계속 시도 (서버 모드 꺼짐 등 주문 자체가 안 되면 🚨 하루 한 번)
//  🧠 아이 검사 (주문 전 · 서버 tossGuardKR 도 한 번 더): 3종목 · 'ptk-' 번호 · 정수 주 · 하루 20건 · 매수 한 건 50만원 이하 · 칸 현금 안 · 매도 ≤ 장부 수량
//  출금·이체·환전 주문 없음 · 원화만 · 키·토큰·계좌 번호는 이 파일에 없음
//  버그 검사 고침: 늦게 여는 날 (토스 장 달력 시작 시각) · 조회 실패면 그림자로 대신 · 조회 한 번 실패해도 아까 조회로 매도 · 체결 기다리는 매수는 원화 관문에서 뺌 ·
//   실전 막힌 아침의 B 시가 매수는 대기 · 다시 낼 땐 새 주문 번호 · ⚙ 꺼짐이어도 실전 보유는 정리 · 장부 없이 토스 보유가 있으면 실전 시작 안 함 (🚨)
//  모의 운영(시뮬) 고침: 매도 체결 뒤 옛 원화 조회로 거짓 '원화 부족' 안 냄 · 답 못 받은 주문은 같은 번호로 다시 보냄 (15:20 매도를 놓치지 않게) · 15:20 뒤 안 된 매도는 2분마다 ·
//   마감 🚨 은 주문이 끝난 뒤에 (종가 단일가 체결 기다림) · 장부가 서버 사본으로 조금 되돌아가면 서버 주문 기록에서 되찾음 · 토스 보유 > 장부 🚨 · 체결가가 높아 칸 현금이 모자라면 다른 칸 현금에서 ·
//   칸마다 주문 3건은 남겨 둠 (한 칸이 하루 한도를 다 못 씀) · 직접 판 수량은 장부에서 뺌 · 날짜는 두 번 봐야 바뀜 (시계가 한 번 튐)
import { kstDate, kstHm, kstMdHm, stockLogPush, LOG_KEY } from './stockcore.js';
import { stkVisitText } from './stkvisit.js';

export const KR_KEY = 'stockKr';
export const KR_SKIP = 'skipped_insufficient_cash';
export const KR_MODES = Object.freeze(['live', 'shadow', 'off']);
export const KR = Object.freeze({
  seed: 500000,
  sleeves: Object.freeze([
    Object.freeze({ t: '091160', name: 'KODEX 반도체', w: 0.5, type: 'A', k: 0.6, maFilter: false, tax: 0 }),
    Object.freeze({ t: '229200', name: 'KODEX 코스닥150', w: 0.3, type: 'B', tp: 10, sl: 5, tax: 0 }),
    Object.freeze({ t: '069500', name: 'KODEX 200', w: 0.2, type: 'B', tp: 7, sl: 3.5, tax: 0 }),
  ]),
  feePct: 0.015, slipPct: 0.05, // settings_kr.json costs (편도 %)
  start: '08:45', open: '09:00', exit: '15:20', end: '15:30',
  maxN: 20, slRes: 3, ordMaxKRW: 500000, gateMs: 10 * 60e3, retryMs: 5 * 60e3, retryExitMs: 2 * 60e3, resendMs: 9 * 60e3, jMax: 400, eqMax: 400, minBars: 21,
});
export const KR_SYMS = Object.freeze(KR.sleeves.map(s => s.t));
// 📦 v228.192 뺀 칸 (대표님 결정: 한미반도체 제외) — 새 매수는 절대 없음 · 예전 장부에 주식이 남았으면 규칙대로 팔기만 (15:20 · 어제 것은 바로) · 다 팔리면 그 돈을 3칸으로 나눔 (krRetire)
export const KR_OLD = Object.freeze([Object.freeze({ t: '042700', name: '한미반도체', w: 0, type: 'A', k: 0.5, maFilter: false, tax: 0.2, old: true })]);
const SL = Object.fromEntries([...KR.sleeves, ...KR_OLD].map(s => [s.t, s]));
export const krSl = b => { const o = KR_OLD.filter(s => obj(b?.sl?.[s.t])); return o.length ? [...KR.sleeves, ...o] : KR.sleeves; }; // 이 장부에 있는 칸 (3칸 + 아직 안 비운 뺀 칸)
export const KR_TAG_KO = Object.freeze({ skipped_exit_only: '실전 막힘 · 시가 매수 대기', breakout_entry: '돌파', close_1520: '15:20 청산', carry_exit: '어제 못 판 돌파 정리', ma20_cross_up: '20MA 상향', ma20_break: '20MA 이탈', stop_loss: '손절', take_profit: '익절', [KR_SKIP]: '현금 < 1주', skipped_order_cap: '1회 한도 넘음', skipped_day_cap: '하루 주문 한도', retired: '뺀 칸 돈을 3칸으로', recovered: '서버 장부에서 되찾은 주문', manual_sold: '토스 보유에 맞춤 (직접 판 수량)' });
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
//  seq: 주문 번호 순번 (n 과 달리 거절돼도 안 줄어듦 → 다시 낼 때 다른 clientOrderId · 토스 10분 멱등에 안 걸림)
export function krBook(seed = KR.seed, d = '') { return { sl: Object.fromEntries(KR.sleeves.map(s => [s.t, sl0(seed * s.w)])), n: { d: '', n: 0 }, seq: { d: '', n: 0 }, reb: '', dd: { d: '', sl: {} }, startD: d, seed }; }
export function krInit(now = Date.now()) { return { v: 'kr1', bk: { live: null, shadow: krBook(KR.seed, kstDate(now)) }, day: { d: '', prep: {}, holiday: false, closed: false, live: false, why: '', gateAt: 0, snapAt: 0, preErr: '' }, journal: [], eq: [], px: {}, note: {} }; }
export function krLoad(raw, now = Date.now()) {
  const o = obj(raw); if (!o || o.v !== 'kr1' || !obj(o.bk) || !obj(o.bk.shadow)) return krInit(now);
  o.journal = Array.isArray(o.journal) ? o.journal : []; o.eq = Array.isArray(o.eq) ? o.eq : []; o.px = obj(o.px) || {}; o.note = obj(o.note) || {};
  o.day = { d: '', prep: {}, holiday: false, closed: false, live: false, why: '', gateAt: 0, snapAt: 0, preErr: '', ...(obj(o.day) || {}) };
  for (const b of [o.bk.live, o.bk.shadow]) if (b) { for (const s of KR.sleeves) if (!obj(b.sl?.[s.t])) { b.sl = b.sl || {}; b.sl[s.t] = sl0(0); } b.n = obj(b.n) || { d: '', n: 0 }; b.seq = obj(b.seq) || { d: '', n: 0 }; b.dd = obj(b.dd) || { d: '', sl: {} }; }
  for (const mode of ['live', 'shadow']) for (const r of krRetire(o.bk[mode])) krJournal(o, { at: now, d: kstDate(now), mode, t: r.t, strat: 'breakout', ev: 'adjust', tag: 'retired', cash: Math.round(r.cash), why: `뺀 칸 현금 ${won(r.cash)} → 3칸` });
  return o;
}
// 📦 v228.192 뺀 칸이 비었으면 (주식 0 · 체결 기다림 없음) 칸을 없애고 그 현금을 주식 없는 칸들과 합쳐 새 비중대로 (주식 든 칸은 안 건드림 · 합계 그대로) → [{ t, cash }]
export function krRetire(b) {
  const out = [];
  for (const s of KR_OLD) {
    const x = b?.sl?.[s.t]; if (!obj(x) || x.qty > 0 || x.busy) continue;
    const cash = +x.cash || 0, flat = KR.sleeves.filter(k => !(b.sl[k.t].qty > 0) && !b.sl[k.t].busy);
    delete b.sl[s.t]; if (b.dd?.sl) delete b.dd.sl[s.t];
    if (flat.length) { const pool = cash + flat.reduce((a, k) => a + (+b.sl[k.t].cash || 0), 0), w = flat.reduce((a, k) => a + k.w, 0); for (const k of flat) b.sl[k.t].cash = pool * k.w / w; }
    else for (const k of KR.sleeves) b.sl[k.t].cash = (+b.sl[k.t].cash || 0) + cash * k.w; // 셋 다 보유 중 → 비중만큼 더해 둠
    out.push({ t: s.t, cash });
  }
  return out;
}
export const krCashSum = b => (b ? krSl(b).reduce((a, s) => a + (+b.sl[s.t].cash || 0), 0) : 0);
// 관문에 쓸 실전 현금: 체결 기다리는 매수만큼 뺌 (토스 원화는 주문 때 이미 줄었는데 장부는 체결 확인 뒤에 줄어듦 → 거짓 '원화 부족' 막기)
//  칸 현금이 음수면 (체결가가 본 값보다 높았음) 그대로 더함 = 토스 원화와 같은 셈 (0 으로 자르면 필요액이 부풀어 실전이 꺼짐)
export const krNeedLive = b => (b ? krSl(b).reduce((a, s) => { const x = b.sl[s.t], bz = x.busy, c = +x.cash || 0; return a + c - (bz?.side === 'BUY' ? Math.min(Math.max(0, c), bz.qty * krNeed1(+bz.px || 0)) : 0); }, 0) : 0);
export const hmAdd = (hm, m) => { const [h, mi] = String(hm).split(':').map(Number), x = h * 60 + mi + m; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
export function krValue(b, px = {}) {
  if (!b) return 0;
  return krSl(b).reduce((a, s) => { const x = b.sl[s.t]; return a + (+x.cash || 0) + (x.qty > 0 ? x.qty * (+px[s.t] || +x.entry || 0) : 0); }, 0);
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
  for (const s of krSl(b)) {
    const p = prep[s.t], x = b.sl[s.t]; b.dd.sl[s.t] = { opened: false, open: 0, target: 0, done: false, skip: '', n: 0 }; delete x.sc;
    if (s.type !== 'B') continue;
    x.pend = !p ? null : x.qty > 0 && !p.above ? 'sell_open' : x.qty === 0 && p.above && !p.abovePrev ? 'buy_open' : null;
  }
}
// 장중 한 번 (순수 · 값 pxBy 로 할 일만 냄 · 수량·체결은 실행 쪽) → [{ t, side, why }]
//  opts.opens: { t: 오늘 시가 } (토스 오늘 일봉 · 없으면 첫 값) · opts.openHm: 오늘 정규장 시작 (토스 장 달력 · 새해 첫날·수능날 10:00)
//  exitOnly (실전이 막힌 때): 새 매수 없음 · B 시가 매수 신호는 버리지 않고 대기 (그날 15:20 전에 실전이 다시 되면 삼)
export function krTick(b, prep, pxBy, hm, d, { opens = {}, exitOnly = false, openHm = KR.open } = {}) {
  const out = [];
  if (hm < KR.open || hm < openHm || hm >= KR.end) return out;
  for (const s of krSl(b)) {
    const x = b.sl[s.t], di = b.dd?.sl?.[s.t], p = prep[s.t], px = +pxBy[s.t];
    if (s.old) { // 📦 뺀 칸: 팔기만 (일봉·목표가 안 봄)
      if (x.qty > 0 && !x.busy && px > 0) { const why = x.again || (x.entryD < d ? 'carry_exit' : hm >= KR.exit ? 'close_1520' : ''); if (why) out.push({ t: s.t, side: 'SELL', why }); }
      continue;
    }
    if (!di || !p || !(px > 0) || x.busy) continue;
    if (!di.opened) {
      di.opened = true; di.open = +opens[s.t] > 0 ? +opens[s.t] : px; di.pxOpen = !(+opens[s.t] > 0);
      if (s.type === 'A') { di.target = r2(di.open + p.range * s.k); if (s.maFilter && !p.above) di.done = true; }
    }
    if (x.again && x.qty > 0) { if (x.pend === 'sell_open') x.pend = null; out.push({ t: s.t, side: 'SELL', why: x.again }); continue; } // 지난 매도가 안 됨 → 다시
    if (s.type === 'A') {
      if (x.qty > 0 && x.entryD && x.entryD < d) { out.push({ t: s.t, side: 'SELL', why: 'carry_exit' }); continue; }
      if (x.qty > 0 && hm >= KR.exit) out.push({ t: s.t, side: 'SELL', why: 'close_1520' });
      else if (!exitOnly && !di.done && x.qty === 0 && hm < KR.exit && p.range > 0 && px >= di.target) { di.done = true; out.push({ t: s.t, side: 'BUY', why: 'breakout_entry' }); }
    } else {
      if (x.pend === 'sell_open') { x.pend = null; if (x.qty > 0) { out.push({ t: s.t, side: 'SELL', why: 'ma20_break' }); continue; } }
      else if (x.pend === 'buy_open') {
        if (x.qty > 0 || hm >= KR.exit) x.pend = null;
        else if (!exitOnly) { x.pend = null; out.push({ t: s.t, side: 'BUY', why: 'ma20_cross_up' }); continue; }
        else continue; // 실전 막힘 → 대기 (기록은 실행 쪽)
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
    // 체결가가 수량을 셈한 값보다 높아 칸 현금이 모자람 → 모자란 만큼 다른 칸 현금에서 (토스 원화는 한 주머니 · 칸 현금이 음수로 남지 않게 · 합계는 그대로)
    const over = x.cash < 0 ? -x.cash : 0;
    if (over > 0) for (const s of [...krSl(b)].sort((m, n) => (b.sl[m.t].busy ? 1 : 0) - (b.sl[n.t].busy ? 1 : 0))) { const y = b.sl[s.t]; if (y === x || !(y.cash > 0) || !(x.cash < 0)) continue; const m = Math.min(y.cash, -x.cash); y.cash -= m; x.cash += m; }
    return { cost, over };
  }
  const qq = Math.min(q, x.qty), got = f.px * qq - (+f.comm || 0) - (+f.tax || 0), part = x.qty > 0 ? qq / x.qty : 1, cost = (x.cost || 0) * part, pnl = got - cost;
  x.cash += got; x.qty -= qq; x.cost = (x.cost || 0) - cost;
  if (x.qty <= 0) { x.qty = 0; x.entry = null; x.cost = null; x.entryD = ''; x.again = ''; delete x.sc; }
  return { got, pnl, pnlPct: cost > 0 ? pnl / cost * 100 : null };
}
// 그림자 체결 (값 ± 슬리피지 · 수수료 · 매도 거래세)
export function krPaper(t, side, qty, px) {
  const fill = px * (side === 'BUY' ? 1 + KR.slipPct / 100 : 1 - KR.slipPct / 100), gross = fill * qty;
  return { qty, px: fill, comm: gross * KR.feePct / 100, tax: side === 'SELL' ? gross * (SL[t]?.tax || 0) / 100 : 0 };
}
export const krCid = (d, t, side, n) => `ptk-${String(d).replace(/-/g, '').slice(2)}-${t}-${side[0]}${String(n).padStart(2, '0')}`; // 26자 안 (토스 36자 · [A-Za-z0-9_-])
// 🧠 아이 주문 검사 (국내 · 순수) · o: { cid, t, side, qty, px } · ctx: { n, cash, held }
export function krAiCheck(o, ctx = {}) {
  const bad = (code, why) => ({ ok: false, code, why });
  if (!o || !(KR_SYMS.includes(o.t) || (o.side === 'SELL' && KR_OLD.some(s => s.t === o.t)))) return bad('symbol', `국내 허용 종목 밖 (${String(o?.t || '?').slice(0, 8)})`);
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
//  ⚙ 꺼짐이어도 실전 보유가 남았으면 정리 매도는 함 (exitOk) · 원화는 0.5% (최소 1,000원) 여유 (수수료 반올림 차이로 거짓 '원화 부족' 안 나게 · 주문마다 서버가 다시 봄)
export function krGate({ mode = 'live', path = false, snap = null, need = 0 } = {}) {
  if (mode === 'off' && !(path && snap?.ok)) return { live: false, why: '⚙ 국내 3칸 꺼짐', exitOk: false };
  if (!path) return { live: false, why: '실전 주문 길 없음 (서버 앱만)', exitOk: false };
  if (!snap?.ok) return { live: false, why: /없는 일/.test(String(snap?.why || '')) ? '서버 프로그램이 예전 것 (국내 길 없음 · 서버 업데이트 필요)' : `토스 조회 실패 (${String(snap?.why || '답 없음').slice(0, 60)})`, exitOk: false };
  const exitOk = snap.srv === true && !!snap.mkt?.open;
  if (mode === 'off') return { live: false, why: '⚙ 국내 3칸 꺼짐', exitOk };
  if (mode === 'shadow') return { live: false, why: '⚙ 그림자 (실제 주문 안 함)', exitOk };
  if (snap.srv !== true) return { live: false, why: '서버 모드 꺼짐 (서버 앱만 주문)', exitOk };
  if (!snap.mkt?.open) return { live: false, why: snap.mkt?.why || '오늘 국내 휴장', exitOk };
  if (!(fin(snap.krw) && snap.krw >= Math.floor(need - Math.max(1000, need * 0.005)))) return { live: false, why: `원화 부족 (살 수 있는 ${won(snap.krw)} < 실전 3칸 현금 ${won(need)})`, exitOk };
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
    sl: krSl(b).map(s => { const x = b.sl[s.t], di = b.dd?.d === kd ? b.dd.sl?.[s.t] : null; return { t: s.t, cash: Math.round(x.cash), qty: x.qty, entry: x.entry ? Math.round(x.entry) : 0, px: Math.round(+st.px[s.t] || 0), tgt: di?.target ? Math.round(di.target) : 0, pend: x.pend || '', busy: !!x.busy }; }),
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
    sl: (Array.isArray(o.sl) ? o.sl.slice(0, 4) : []).filter(x => obj(x) && T6.test(String(x.t)) && Object.hasOwn(SL, x.t)).map(x => ({ t: x.t, cash: N0(x.cash), qty: Math.max(0, N0(x.qty)), entry: N0(x.entry), px: N0(x.px), tgt: N0(x.tgt), pend: ['buy_open', 'sell_open'].includes(x.pend) ? x.pend : '', busy: x.busy === true })),
    skips: (Array.isArray(o.skips) ? o.skips.slice(0, 4) : []).filter(x => obj(x) && Object.hasOwn(SL, x.t)).map(x => ({ t: x.t, d: D10.test(String(x.d || '')) ? x.d : '', cash: N0(x.cash), need: N0(x.need), tag: /^[a-z_0-9]{1,40}$/.test(String(x.tag || '')) ? x.tag : '' })),
  };
}
const PEND_KO = { buy_open: '시가 매수 대기', sell_open: '시가 매도 대기' };
export function krCardSec(v) {
  if (!v) return { h: '🇰🇷 국내 3칸', open: false, lines: ['⏳ 아직 시작 전 (서버 앱이 KST 08:45~15:30 국내 영업일에 돎)'] };
  const badge = v.mode === 'off' ? '⚪ 꺼짐' : v.act === 'live' ? '🔴 실전' : '🟢 그림자';
  const L = [`${badge} · 시드 ${won(KR.seed)} · 50:30:20 · 합계 ${won(v.tot)} (${pctS((v.tot / KR.seed - 1) * 100)}) · 오늘 주문 ${v.n}/${KR.maxN}`];
  if (v.why && v.act !== 'live') L.push(`실전 아님: ${v.why}`);
  if (v.holiday) L.push('오늘 국내 휴장 (토스 장 달력)');
  for (const x of v.sl) {
    const s = SL[x.t]; if (!s) continue;
    const strat = s.old ? '📦 뺀 칸 (팔기만)' : s.type === 'A' ? `A 돌파 K${s.k}` : `B 20MA +${s.tp}/−${s.sl}%`;
    const hold = x.qty > 0 ? `${x.qty}주 @ ${won(x.entry)}` : '보유 없음';
    L.push(`${x.t} ${s.name} ${Math.round(s.w * 100)}% · ${strat} · 현금 ${won(x.cash)} · ${hold}${x.px ? ` · 지금 ${won(x.px)}` : ''}${x.tgt ? ` · 목표 ${won(x.tgt)}` : ''}${x.pend ? ` · ${PEND_KO[x.pend]}` : ''}${x.busy ? ' · ⏳ 체결 기다림' : ''}`);
  }
  for (const j of v.skips) L.push(`⏭ ${j.d.slice(5)} ${j.t} ${KR_TAG_KO[j.tag] || j.tag}${j.need ? ` (현금 ${won(j.cash)} < 1주 ${won(j.need)})` : ''}`);
  if (v.liveTot != null) L.push(`🔴 실전 장부 ${won(v.liveTot)} · 🟢 그림자 ${won(v.shadowTot)}`);
  L.push('🤖 태민 매수 · 📡 지훈 매도 · 🧠 아이 주문 검사 (3종목·정수 주·하루 20건·매수 한 건 50만원·원화만)');
  return { h: `🇰🇷 국내 3칸 (${badge})`, open: true, lines: L };
}
export function krSumLines(st, t = Date.now()) {
  if (!st || st.v !== 'kr1') return [];
  const kd = kstDate(t), act = st.day.live && st.bk.live ? 'live' : 'shadow', b = st.bk[act], v = krValue(b, st.px);
  const js = st.journal.filter(j => j.d === kd && j.mode === act);
  const nb = js.filter(j => j.ev === 'entry').length, ns = js.filter(j => j.ev === 'exit').length, nk = js.filter(j => j.ev === 'skip').length, pnl = js.filter(j => j.ev === 'exit').reduce((a, j) => a + (+j.pnl || 0), 0);
  const L = [`🇰🇷 국내 3칸 (${act === 'live' ? '🔴 실전' : '🟢 그림자'}${st.day.holiday && st.day.d === kd ? ' · 오늘 휴장' : ''}): 합계 ${won(v)} (시드 대비 ${pctS((v / KR.seed - 1) * 100)}) · 오늘 매수 ${nb} · 매도 ${ns} (실현 ${pnl >= 0 ? '+' : '−'}${won(Math.abs(pnl))}) · 건너뜀 ${nk}`];
  if (act !== 'live' && st.day.why) L.push(`🇰🇷 실전 아님: ${st.day.why}`);
  for (const s of krSl(b)) { const x = b.sl[s.t]; if (x.qty > 0) L.push(`🇰🇷 ${s.t} ${s.name} ${x.qty}주 · 평단 ${won(x.entry)} · 지금 ${won(st.px[s.t])}`); }
  if (st.bk.live && act !== 'live') { const lv = st.bk.live, held = krSl(lv).filter(s => lv.sl[s.t].qty > 0); if (held.length) L.push(`🚨 🇰🇷 실전 보유 ${held.map(s => `${s.t} ${lv.sl[s.t].qty}주`).join(' · ')} (실전이 막힌 날 · 매도는 계속 시도)`); }
  return L;
}

// ═══ 실행 (서버 앱 · stkMock 이 1분마다 부름) ═══
//  io { load, save } · cfg() · writer() · tossRun(op, arg) (서버 runner 길 · 없으면 null) · tg(text, key) · onVisit(text) · now()
export function makeStockKr({ io, cfg = () => ({}), writer = () => false, tossRun = null, tg = () => false, onVisit = () => {}, now = () => Date.now() } = {}) {
  const R = { busy: false, snap: null, good: null, goodD: '', snapNew: false, err: '', nextAt: 0, skew: 0, dSeen: '' };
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
    rec(st, b, mode, t, d, side === 'BUY' ? 'entry' : 'exit', why, { t: t0, side, qty: f.qty, px: r2(f.px), cash: Math.round(b.sl[t0].cash), comm: r2(+f.comm || 0), tax: r2(+f.tax || 0), cid, ...(res.over > 0 ? { over: Math.round(res.over) } : {}), ...(side === 'SELL' ? { pnl: Math.round(res.pnl), pnlPct: res.pnlPct == null ? null : r2(res.pnlPct) } : {}) });
    announce(st, mode, side, t0, f, why, res, t);
    return res;
  }
  const dayN = (b, d) => (b.n.d === d ? b.n.n : 0);
  // 하루 건수 (장부 + 칸) · 🔴 실전은 칸마다 slRes 건을 남겨 둠: 한 칸의 매도가 자꾸 취소돼도 다른 칸의 15:20 매도 자리가 남음
  const slN = (b, d, t0) => (b.dd?.d === d ? +b.dd.sl?.[t0]?.n || 0 : 0);
  const bump = (b, d, t0, k) => { b.n = { d, n: Math.max(0, dayN(b, d) + k) }; const di = b.dd?.d === d ? b.dd.sl?.[t0] : null; if (di) di.n = Math.max(0, (+di.n || 0) + k); };
  const room = (b, d, t0, mode) => KR.maxN - dayN(b, d) - (mode === 'live' ? krSl(b).reduce((a, s) => a + (s.t === t0 ? 0 : Math.max(0, KR.slRes - slN(b, d, s.t))), 0) : 0);
  const known = (st, b, d, cid) => (b.cids?.d === d && Array.isArray(b.cids.a) && b.cids.a.includes(cid)) || st.journal.some(j => j.cid === cid); // 이 장부가 아는 오늘 주문 번호 (기록이 밀려나도 남음)
  const note1 = (b, d, cid) => { b.cids = { d, a: [...(b.cids?.d === d && Array.isArray(b.cids.a) ? b.cids.a : []), cid].slice(-200) }; };
  const retryMs = (side, t) => (side === 'SELL' && kstHm(t) >= KR.exit ? KR.retryExitMs : KR.retryMs); // 15:20 뒤 안 된 매도는 2분마다 (마감까지 10분뿐)
  const retryKo = (side, t) => (retryMs(side, t) < KR.retryMs ? '2분 뒤 다시' : '5분 뒤 다시');
  const liveHeld = b => !!b && krSl(b).some(s => b.sl[s.t].qty > 0 || b.sl[s.t].busy);
  // 실전 매수가 장 전·계좌 모름·조회 실패로 안 됨 → 신호를 버리지 않고 5분 뒤 다시 (B 시가 매수 대기 · A 오늘 돌파 다시 볼 수 있음)
  const SOFT = new Set(['market', 'acct', 'snap']);
  const undoBuy = (b, a) => { const x = b.sl[a.t], di = b.dd?.sl?.[a.t]; if (x.qty > 0) return; if (a.why === 'ma20_cross_up') x.pend = 'buy_open'; else if (a.why === 'breakout_entry' && di) di.done = false; };
  // 할 일 하나 실행 (그림자: 바로 모의 체결 · 실전: 🧠 아이 검사 → 토스 주문 → 체결은 다음 확인에)
  async function act(st, b, mode, a, px, t, d) {
    const x = b.sl[a.t];
    if (mode === 'live' && x.retryAt > t) { if (a.side === 'BUY') undoBuy(b, a); return; } // 5분 기다림
    if (a.side === 'BUY') {
      const q = krQty(x.cash, px);
      if (q <= 0) {
        if (b.dd.sl[a.t]?.skip !== KR_SKIP) { b.dd.sl[a.t].skip = KR_SKIP; rec(st, b, mode, t, d, 'skip', KR_SKIP, { t: a.t, side: 'BUY', qty: 0, px, cash: Math.round(x.cash), need: Math.round(krNeed1(px)), why: KR_TAG_KO[a.why] || a.why }); }
        return;
      }
      if (q * px > KR.ordMaxKRW) { rec(st, b, mode, t, d, 'skip', 'skipped_order_cap', { t: a.t, side: 'BUY', qty: q, px, cash: Math.round(x.cash) }); return; }
      a.qty = q;
    } else a.qty = x.qty;
    if (room(b, d, a.t, mode) < (mode === 'live' && a.side === 'BUY' ? 2 : 1)) { // 매수는 그 칸 매도 자리 하나를 더 남김
      if (a.side === 'SELL') x.again = a.why;
      if (b.dd.sl[a.t]?.skip !== 'cap') { b.dd.sl[a.t].skip = 'cap'; rec(st, b, mode, t, d, 'skip', 'skipped_day_cap', { t: a.t, side: a.side, qty: a.qty, px }); if (mode === 'live' && a.side === 'SELL') tgs(`🚨 🧠 아이: 🇰🇷 ${name(a.t)} 매도를 더 못 냄 — 하루 주문 한도 (${x.qty}주 남음) · 토스 앱에서 직접 확인`, `krcap:${d}:${a.t}`); }
      return;
    }
    if (mode === 'shadow') { bump(b, d, a.t, 1); filled(st, b, mode, a.t, a.side, krPaper(a.t, a.side, a.qty, px), a.why, t, d); return; }
    // 🔴 실전 (주문 번호 순번은 거절돼도 안 줄어듦 → 다시 낼 때 새 번호)
    const sq = Math.max(b.seq?.d === d ? +b.seq.n || 0 : 0, dayN(b, d)) + 1;
    const cid = krCid(d, a.t, a.side, sq);
    const g = krAiCheck({ cid, t: a.t, side: a.side, qty: a.qty, px }, { n: dayN(b, d), cash: x.cash, held: x.qty });
    if (!g.ok) { rec(st, b, mode, t, d, 'block', g.code, { t: a.t, side: a.side, qty: a.qty, px, why: g.why }); tgs(`🚨 🧠 아이: 🇰🇷 ${name(a.t)} ${a.side === 'BUY' ? '매수' : '매도'} 막음 — ${g.why}`, `krblock:${d}:${a.t}:${g.code}`); if (a.side === 'SELL') { x.retryAt = t + retryMs('SELL', t); x.again = a.why; } return; }
    bump(b, d, a.t, 1); b.seq = { d, n: sq }; note1(b, d, cid);
    x.busy = { cid, side: a.side, qty: a.qty, px, why: a.why, at: t };
    rec(st, b, mode, t, d, 'order', a.why, { t: a.t, side: a.side, qty: a.qty, px, cid });
    sv(st);
    const r = await run('krOrder', { cid, sym: a.t, side: a.side, qty: a.qty });
    if (r.ok) { x.busy.oid = String(r.orderId || '').slice(0, 80); return; }
    if (r.checking) return; // 토스가 받았는지 확인 중 → 다음 확인에 krGet 으로
    x.busy = null; bump(b, d, a.t, -1);
    const soft = a.side === 'BUY' && SOFT.has(String(r.code || ''));
    // 팔 수 있는 수량이 장부보다 적음 (대표님이 직접 팖?) → 기억 + 다음 확인에 토스 보유를 새로 읽어 장부를 맞춤
    if (a.side === 'SELL' && r.code === 'sellable' && fin(+r.sellable)) { x.sc = Math.max(0, Math.floor(+r.sellable)); st.day.gateAt = 0; }
    if (a.side === 'SELL') { x.retryAt = t + retryMs('SELL', t); x.again = a.why; } else if (soft) { x.retryAt = t + KR.retryMs; undoBuy(b, a); }
    rec(st, b, mode, t, d, 'reject', String(r.code || 'rejected').slice(0, 30), { t: a.t, side: a.side, qty: a.qty, px, why: String(r.why || '').slice(0, 80) });
    tgs(`🚨 🧠 아이: 🇰🇷 ${name(a.t)} ${a.side === 'BUY' ? '매수' : '매도'} 주문 안 됨 — ${String(r.why || r.code || '토스 거절').slice(0, 80)}${a.side === 'SELL' ? ` · ${retryKo('SELL', t)}` : soft ? ' · 5분 뒤 다시' : ''}`, `krrej:${d}:${a.t}:${a.side}:${Math.floor(t / 36e5)}`);
  }
  // 실전 체결 기다림 확인 (krGet) · 20분 넘게 안 끝나면 🚨 (칸마다 하루 한 번 · 그 칸은 주문이 끝날 때까지 다른 주문 안 냄)
  //  resend (장중): 토스가 받았는지 모르는 주문 (답을 못 받음 · 번호 없음) 은 같은 번호로 다시 보냄 — 서버가 멱등 키로 보내 두 번 안 생김 · 매수는 15:20 전까지만
  async function poll(st, b, t, d, resend = false) {
    for (const s of krSl(b)) {
      const x = b.sl[s.t], bz = x.busy; if (!bz) continue;
      let r = await run('krGet', { cid: bz.cid });
      if (resend && !r.ok && r.checking && !bz.oid && t - (+bz.at || t) < KR.resendMs && (bz.side === 'SELL' || kstHm(t) < KR.exit)) {
        const r1 = await run('krOrder', { cid: bz.cid, sym: s.t, side: bz.side, qty: bz.qty });
        if (r1.ok) { bz.oid = String(r1.orderId || '').slice(0, 80); r = await run('krGet', { cid: bz.cid }); }
        else if (r1.code === 'none' && r1.rejected) r = { ok: false, none: true, why: r1.why };
      }
      if (r.none) { x.busy = null; if (b.n.d === d) bump(b, d, s.t, -1); if (bz.side === 'SELL') x.again = bz.why; rec(st, b, 'live', t, d, 'reject', 'not_placed', { t: s.t, side: bz.side, qty: bz.qty, why: String(r.why || '').slice(0, 60) }); continue; }
      const fq = r.ok ? Math.floor(+r.filledQty || 0) : 0, fin0 = r.ok && (['FILLED', 'CANCELED', 'REJECTED', 'REPLACED', 'CANCEL_REJECTED'].includes(String(r.status || '')) || (fq >= bz.qty && fq > 0));
      if (!fin0) { if (t - (+bz.at || t) > 20 * 60e3) once(st, `busy:${s.t}`, () => tgs(`🚨 🧠 아이: 🇰🇷 ${name(s.t)} ${bz.side === 'BUY' ? '매수' : '매도'} 주문이 20분 넘게 안 끝남 (${r.ok ? String(r.status || '') : String(r.why || '조회 안 됨').slice(0, 40)}) · 토스 앱에서 확인`, `krbusy:${d}:${s.t}`)); continue; }
      x.busy = null;
      if (fq > 0) {
        const avg = +r.avgPx > 0 ? +r.avgPx : bz.px, gross = avg * fq;
        const res = filled(st, b, 'live', s.t, bz.side, { qty: fq, px: avg, comm: +r.comm > 0 ? +r.comm : gross * KR.feePct / 100, tax: bz.side === 'SELL' ? (+r.tax > 0 ? +r.tax : gross * (s.tax || 0) / 100) : 0 }, bz.why, t, d, bz.cid);
        // 매도 대금은 아까 받은 토스 원화 조회엔 아직 없음 → 그만큼은 관문 필요액에서 빼고, 다음 확인에 원화를 새로 읽음 (거짓 '원화 부족' 막기)
        if (bz.side === 'SELL' && res?.got > 0) { R.skew += res.got; st.day.gateAt = 0; }
        if (bz.side === 'SELL' && x.qty > 0) { x.retryAt = 0; x.again = bz.why; } // 남은 수량은 다음 확인에 다시
      } else { rec(st, b, 'live', t, d, 'reject', String(r.status || 'unfilled').toLowerCase().slice(0, 20), { t: s.t, side: bz.side, qty: bz.qty, cid: bz.cid }); if (bz.side === 'SELL') { x.retryAt = t + retryMs('SELL', t); x.again = bz.why; } }
    }
  }
  // 장부가 서버 사본으로 조금 되돌아간 뒤 (크롬 기록 잃음 + 사본이 주문보다 앞): 서버 국내 장부엔 있는데 이 장부 기록엔 없는 오늘 주문을 되찾아 체결을 장부에 (안 그러면 보유를 모른 채 안 팖)
  async function adopt(st, b, t, d) {
    const own = Array.isArray(R.snap?.own) ? R.snap.own : [], pre = krCid(d, '', 'X', 0).slice(0, 11); // 'ptk-YYMMDD-'
    let n = 0, more = false;
    for (const o of [...own].sort((p, q) => (+p?.at || 0) - (+q?.at || 0))) {
      const cid = String(o?.cid || ''), sym = String(o?.sym || ''), side = o?.side;
      if (!Object.hasOwn(SL, sym) || !cid.startsWith(pre) || !cid.includes(`-${sym}-`) || (side !== 'BUY' && side !== 'SELL') || known(st, b, d, cid)) continue;
      if (!b.sl[sym]) { b.sl[sym] = sl0(0); if (b.dd?.d === d) b.dd.sl[sym] = { opened: false, open: 0, target: 0, done: true, skip: '', n: 0 }; } // 📦 뺀 칸을 비운 뒤 장부에 없던 오늘 주문이 나옴 → 칸을 다시 열어 팔기만
      const x = b.sl[sym];
      if (x.busy) { more = more || x.busy.cid !== cid; continue; }
      const r = await run('krGet', { cid }), q = r.ok ? Math.floor(+r.qty || 0) : 0;
      if (!(q > 0)) { more = true; continue; } // 아직 모름 → 다음 조회에 다시
      const di = b.dd?.d === d ? b.dd.sl?.[sym] : null, num = +(cid.match(/(\d+)$/)?.[1] || 0);
      bump(b, d, sym, 1); b.seq = { d, n: Math.max(b.seq?.d === d ? +b.seq.n || 0 : 0, num) }; note1(b, d, cid);
      x.busy = { cid, side, qty: q, px: +r.avgPx > 0 ? +r.avgPx : +st.px[sym] || 0, why: 'recovered', at: +o.at || t, oid: 'adopt' };
      if (side === 'BUY') { if (di) di.done = true; if (x.pend === 'buy_open') x.pend = null; }
      rec(st, b, 'live', t, d, 'order', 'recovered', { t: sym, side, qty: q, cid, why: '장부에 없던 서버 주문 되찾음' });
      tgs(`🚨 🧠 아이: 🇰🇷 ${name(sym)} ${side === 'BUY' ? '매수' : '매도'} ${q}주 주문이 실전 장부에 없어 서버 주문 기록에서 되찾았어요 (장부가 서버 사본으로 되돌아감) · 토스 앱과 맞는지 확인`, `kradopt:${cid}`);
      n++;
    }
    if (n || more) st.day.gateAt = Math.min(st.day.gateAt, t - KR.gateMs + 50e3); // 1분 뒤 새로 읽어 나머지·보유 맞춤
    return n;
  }
  // 장 마감 뒤에도 남은 🔴 돌파 칸 보유 → 🚨 (칸마다 하루 한 번 · 주문이 아직 안 끝난 칸은 끝난 뒤에 봄: 15:20 뒤 시장가는 종가 단일가로 15:30 에 체결됨)
  function leftAlert(st, lv, d) {
    if (!lv || st.day.holiday) return;
    const left = krSl(lv).filter(s => s.type === 'A' && lv.sl[s.t].qty > 0 && !lv.sl[s.t].busy && !st.note[`left:${s.t}`]);
    if (!left.length) return;
    for (const s of left) st.note[`left:${s.t}`] = 1;
    tgs(`🚨 🧠 아이: 🇰🇷 돌파 칸 15:20 매도가 안 됨 (${left.map(s => `${s.t} ${lv.sl[s.t].qty}주`).join(' · ')}) · 내일 시가에 정리 · 토스 앱에서 확인`, `krleft:${d}:${left.map(s => s.t).join('+')}`);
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
    st.day = { ...st.day, d, prep, holiday: false, closed: false, preErr: '', opens: {}, opensDone: false, opensFix: false, openHm: '' };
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
  // 오늘 시가 (토스 오늘 일봉 · A 칸만 목표가에 씀)
  async function fetchOpens(st, d) {
    for (const s of KR.sleeves) { if (s.type !== 'A') continue; const r = await run('krCandles', { sym: s.t, count: 25 }); const tb = r.ok ? (r.bars || []).find(x => x.d === d) : null; if (tb?.o > 0) st.day.opens = { ...(st.day.opens || {}), [s.t]: tb.o }; }
  }
  async function step0() {
    const t = now();
    if (typeof tossRun !== 'function' || !writer()) return 'nolive';
    const mode = krMode(C());
    if (mode === 'off') { let held = false; try { held = liveHeld(ld().bk.live); } catch { held = false; } if (!held) return 'off'; } // ⚙ 꺼짐 · 실전 보유가 남았으면 정리 매도만 함
    if (R.busy || t < R.nextAt) return 'wait';
    const hm = kstHm(t), d = kstDate(t);
    if (hm < KR.start) return 'idle';
    R.busy = true;
    const st = ld();
    try {
      const fresh = st.day.d !== d;
      // 날짜가 바뀜은 두 번 이어서 봐야 믿음 (서버 시계가 한 번 튀어 하루 표시가 지워지면 돌파 두 번 사기·스윙 다시 사고팔기가 됨)
      if (!fresh) R.dSeen = ''; else if (st.day.d && R.dSeen !== d) { R.dSeen = d; return 'wait'; }
      if (!fresh && st.day.closed) { if (st.bk.live && krSl(st.bk.live).some(s => st.bk.live.sl[s.t].busy)) await poll(st, st.bk.live, t, d); leftAlert(st, st.bk.live, d); sv(st); return 'closed'; }
      if (fresh && hm >= KR.end) { return 'idle'; } // 장 끝난 뒤 처음 켜짐 → 내일
      // 🚪 관문 (토스 조회 · 10분마다 · 장 전 처음엔 꼭) · 한 번 실패하면 오늘 아까 받은 조회로 계속 (매도가 막히지 않게) + 1분 뒤 다시
      R.snapNew = false;
      if (fresh || !R.snap || t - st.day.gateAt > KR.gateMs) {
        const s0 = await run('krSnap'), good = R.good && R.goodD === d ? R.good : null, unk = s0.ok && !s0.mkt?.open && !s0.mkt?.closed;
        if (unk && good?.mkt?.open) s0.mkt = good.mkt; // 장 달력만 한 번 못 읽음 → 오늘 아까 값
        if (s0.ok) { R.snap = s0; R.good = s0; R.goodD = d; R.snapNew = true; R.skew = 0; st.day.gateAt = unk ? t - KR.gateMs + 50e3 : t; }
        else { R.snap = good || s0; st.day.gateAt = t - KR.gateMs + 50e3; R.err = `토스 조회 실패 (${String(s0.why || '').slice(0, 40)})${good ? ' · 아까 조회로 계속' : ''}`; }
        if (s0.ok && s0.mkt?.closed) { st.day = { ...st.day, d, holiday: true, closed: true, live: false, why: '오늘 국내 휴장' }; log({ kind: 'decide', by: '🧠 아이', msg: `🇰🇷 ${d} 국내 휴장 (토스 장 달력) · 쉼` }, t); sv(st); return 'holiday'; }
      }
      // 토스 조회가 안 됨 (키 없음·예전 서버·일시 오류): 주말이면 쉼 · 아니면 일봉·값이 되는 만큼 그림자로 (까닭 기록)
      if (fresh && !R.snap?.ok) {
        const wd = new Date(`${d}T00:00:00Z`).getUTCDay();
        if (wd === 0 || wd === 6) { st.day = { ...st.day, d, holiday: true, closed: true, live: false, why: '주말' }; sv(st); return 'holiday'; }
      }
      if (fresh) {
        try { await preopen(st, t, d); } catch (e) {
          R.err = String(e?.message || e).slice(0, 80); st.day.preErr = R.err;
          if (!R.snap?.ok) {
            const why = krGate({ mode, path: true, snap: R.snap }).why; st.day.why = why;
            if (mode === 'live') once(st, `fb0:${d}`, () => rec(st, st.bk.shadow, 'shadow', t, d, 'fallback', 'shadow_fallback', { why: `${why} · 일봉도 못 받아 그림자도 쉼 (10분 뒤 다시)` })); // 기록·카드만 (토스 키 없는 폰·예전 서버에서 텔레그램이 시끄럽지 않게)
            sv(st); R.nextAt = t + KR.gateMs; return 'nosnap';
          }
          sv(st); R.nextAt = t + 5 * 60e3; return 'err';
        }
      }
      // 🔴 실전 장부 체결 확인을 관문 앞에 (방금 낸 매수로 토스 원화만 줄고 장부 현금은 아직이라 '원화 부족' 이 되는 일 막기)
      const lv0 = st.bk.live;
      if (lv0 && lv0.dd?.d !== d) krMorning(lv0, st.day.prep, d);
      if (lv0 && R.snapNew) await adopt(st, lv0, t, d);
      const busy0 = new Set(lv0 ? krSl(lv0).filter(s => lv0.sl[s.t].busy).map(s => s.t) : []);
      if (lv0) { const oh = st.day.openHm || KR.open; await poll(st, lv0, t, d, hm >= KR.open && hm >= oh && hm < KR.end); }
      const need = st.bk.live ? krNeedLive(st.bk.live) - R.skew : KR.seed;
      let g = krGate({ mode, path: true, snap: R.snap, need });
      // 🚨 실전 장부가 없는데 토스에 3종목 보유 (장부를 잃었거나 대표님이 직접 산 것) → 시드로 새로 시작하지 않음 (두 번 사기·남의 보유 팔기 막기)
      const hold = R.snap?.ok && Array.isArray(R.snap.hold) ? R.snap.hold.filter(h => KR_SYMS.includes(h?.sym) && +h.qty > 0) : [];
      if (g.live && !st.bk.live && hold.length) {
        const hs = hold.map(h => `${h.sym} ${Math.round(+h.qty)}주`).join(' · ');
        g = { live: false, why: `토스에 국내 3종목 보유가 있는데 실전 장부가 없음 (${hs}) · 실전 시작 안 함`.slice(0, 120), exitOk: false };
        once(st, 'orphan', () => tgs(`🚨 🧠 아이: 🇰🇷 실전 장부가 없는데 토스에 ${hs} 보유가 있어요 · 장부를 잃었으면 서버 사본으로 되살아나요 (sudo pt-srv-status) · 직접 산 것이면 토스 앱에서 정리하거나 그대로 두세요 · 그동안 국내 3칸은 🟢 그림자로만`, `krorphan:${d}`));
      }
      // 실전 장부 ↔ 토스 보유 (새 조회 · 체결 기다림 없던 칸만): 토스가 적으면 🚨 하루 한 번 (매도는 팔 수 있는 수량까지만 됨)
      if (st.bk.live && R.snapNew && Array.isArray(R.snap?.hold)) {
        const lvb = st.bk.live, hq = s => Math.max(0, Math.floor(+R.snap.hold.find(h => h?.sym === s.t)?.qty || 0)), calm = s => !busy0.has(s.t) && !lvb.sl[s.t].busy;
        const short = krSl(lvb).filter(s => calm(s) && lvb.sl[s.t].qty > 0 && hq(s) < lvb.sl[s.t].qty), more = krSl(lvb).filter(s => calm(s) && hq(s) > lvb.sl[s.t].qty);
        // 토스가 더 많음 (장부가 모르는 보유: 직접 샀거나 장부가 되돌아감) → 🚨 하루 한 번 (3칸은 장부 수량만 팖)
        if (more.length) once(st, 'holdmore', () => tgs(`🚨 🧠 아이: 🇰🇷 토스 보유가 실전 장부보다 많아요 (${more.map(s => `${s.t} 장부 ${lvb.sl[s.t].qty}주 · 토스 ${hq(s)}주`).join(' · ')}) · 직접 산 것이면 그대로 두세요 (국내 3칸은 장부 수량만 팔아요) · 아니면 토스 앱에서 확인`, `krmore:${d}`));
        if (short.length) once(st, 'holdshort', () => tgs(`🚨 🧠 아이: 🇰🇷 토스 보유가 실전 장부보다 적어요 (${short.map(s => `${s.t} 장부 ${lvb.sl[s.t].qty}주 · 토스 ${Math.round(+R.snap.hold.find(h => h?.sym === s.t)?.qty || 0)}주`).join(' · ')}) · 직접 판 것이면 토스 앱에서 확인`, `krshort:${d}`));
        // 서버도 '팔 수 있는 수량이 적다' 고 매도를 거절했고 (x.sc) 새 조회에서도 보유가 적음 → 장부 수량을 토스 보유에 맞춤 (안 그러면 장부 수량으로 계속 내다 영영 못 팖)
        for (const s of short) {
          const x = lvb.sl[s.t], h = hq(s); if (!(fin(x.sc) && x.sc < x.qty)) continue;
          const gone = x.qty - h; x.cost = (x.cost || 0) * h / x.qty; x.qty = h; delete x.sc; x.retryAt = 0;
          if (h === 0) { x.entry = null; x.cost = null; x.entryD = ''; x.again = ''; x.pend = null; }
          rec(st, lvb, 'live', t, d, 'adjust', 'manual_sold', { t: s.t, side: 'SELL', qty: gone, cash: Math.round(x.cash), why: `토스 보유 ${h}주에 맞춤` });
          tgs(`🚨 🧠 아이: 🇰🇷 ${name(s.t)} 실전 장부에서 ${gone}주를 뺐어요 (토스 보유 ${h}주 · 직접 판 것으로 봄)${h > 0 ? ' · 남은 수량은 규칙대로 팔아요' : ''}`, `kradj:${d}:${s.t}`);
        }
      }
      // 실전 장부: 처음 실전이 될 때 시드로 만듦 (그 전엔 없음)
      if (g.live && !st.bk.live) { st.bk.live = krBook(KR.seed, d); krMorning(st.bk.live, st.day.prep, d); st.bk.live.reb = d.slice(0, 7); rec(st, st.bk.live, 'live', t, d, 'start', 'live_start', { why: `시드 ${won(KR.seed)}` }); tgs(`🔴 🇰🇷 국내 3칸 실전 시작 · 시드 ${won(KR.seed)} (50:30:20) · 살 수 있는 원화 ${won(R.snap.krw)}`, `krstart:${d}`); }
      if (st.day.live !== g.live || st.day.why !== g.why) {
        if (!g.live && mode === 'live') { once(st, `fb:${g.why.slice(0, 20)}`, () => { rec(st, st.bk.shadow, 'shadow', t, d, 'fallback', 'shadow_fallback', { why: g.why }); tgs(`🧠 아이: 🇰🇷 국내 3칸 오늘은 🟢 그림자 — ${g.why} (실제 주문 없음 · 미국·코인은 그대로)`, `krfb:${d}:${g.why.slice(0, 20)}`); }); }
        st.day.live = g.live; st.day.why = g.why;
      }
      if (mode === 'off') once(st, 'offx', () => tgs(`🧠 아이: 🇰🇷 ⚙ 국내 3칸 꺼짐 · 남은 실전 보유만 규칙대로 정리 매도 (새 매수 없음)`, `kroff:${d}`));
      // 값 (3종목 한 번에)
      const all = [...KR.sleeves, ...KR_OLD.filter(s => [st.bk.live, st.bk.shadow].some(b => obj(b?.sl?.[s.t])))];
      const pr = await run('krPrices', { syms: all.map(s => s.t) });
      if (!pr.ok) { R.err = `값 못 받음 (${String(pr.why || '').slice(0, 40)})`; sv(st); R.nextAt = t + 2 * 60e3; return 'nopx'; }
      for (const s of all) if (+pr.px?.[s.t] > 0) st.px[s.t] = +pr.px[s.t];
      // 오늘 정규장 시작 (토스 장 달력 · 새해 첫 거래일·수능날은 10:00) · 오늘 시가는 토스 오늘 일봉 (없으면 첫 값 → 3분 뒤 한 번 더 보고 고침)
      const openHm = R.snap?.ok && +R.snap.mkt?.start > 0 ? kstHm(+R.snap.mkt.start) : st.day.openHm || KR.open;
      st.day.openHm = openHm;
      if (hm >= openHm && !st.day.opensDone) { st.day.opensDone = true; await fetchOpens(st, d); }
      else if (st.day.opensDone && !st.day.opensFix && hm >= hmAdd(openHm, 3)) {
        st.day.opensFix = true;
        const fix = (b, s) => { const di = b?.dd?.d === d ? b.dd.sl?.[s.t] : null; return di && di.opened && di.pxOpen && !di.done && b.sl[s.t].qty === 0 && !b.sl[s.t].busy ? di : null; };
        if (KR.sleeves.some(s => s.type === 'A' && (fix(st.bk.live, s) || fix(st.bk.shadow, s)))) {
          await fetchOpens(st, d);
          for (const b of [st.bk.live, st.bk.shadow]) for (const s of KR.sleeves) { const di = s.type === 'A' ? fix(b, s) : null, o = +st.day.opens?.[s.t]; if (di && o > 0) { di.open = o; di.target = r2(o + st.day.prep[s.t].range * s.k); di.pxOpen = false; } }
        }
      }
      const tk = { opens: st.day.opens, openHm };
      // 🔴 실전 장부: 할 일 (실전이 막힌 날·⚙ 꺼짐은 매도만 · 주문 길도 없으면 🚨)
      const lv = st.bk.live;
      if (lv) {
        if (g.live || g.exitOk) {
          for (const a of krTick(lv, st.day.prep, st.px, hm, d, { ...tk, exitOnly: !g.live })) await act(st, lv, 'live', a, st.px[a.t], t, d);
          if (!g.live) for (const s of KR.sleeves) { const x = lv.sl[s.t], di = lv.dd?.sl?.[s.t]; if (s.type === 'B' && x.pend === 'buy_open' && x.qty === 0 && di?.opened && !di.xo) { di.xo = true; rec(st, lv, 'live', t, d, 'skip', 'skipped_exit_only', { t: s.t, side: 'BUY', qty: 0, px: st.px[s.t], cash: Math.round(x.cash), why: g.why.slice(0, 80) }); } }
        } else if (krSl(lv).some(s => lv.sl[s.t].qty > 0) && hm >= KR.open) once(st, 'livestuck', () => tgs(`🚨 🧠 아이: 🇰🇷 실전 보유가 있는데 주문 길이 막힘 — ${g.why} · 토스 앱에서 확인 (${krSl(lv).filter(s => lv.sl[s.t].qty > 0).map(s => `${s.t} ${lv.sl[s.t].qty}주`).join(' · ')})`, `krstuck:${d}`));
      }
      // 🟢 그림자 장부 (⚙ 꺼짐이 아니면 늘)
      const sh = st.bk.shadow;
      if (mode !== 'off') {
        if (sh.dd?.d !== d) krMorning(sh, st.day.prep, d);
        for (const a of krTick(sh, st.day.prep, st.px, hm, d, tk)) await act(st, sh, 'shadow', a, st.px[a.t], t, d);
      }
      // 장 마감 (15:30 넘음): 그림자 돌파 칸 남은 것 정리 · 실전은 다음 날 시가 정리 (🚨) · 하루 자산 기록
      if (hm >= KR.end) {
        if (mode !== 'off') for (const s of krSl(sh)) if (s.type === 'A' && sh.sl[s.t].qty > 0 && !sh.sl[s.t].busy) await act(st, sh, 'shadow', { t: s.t, side: 'SELL', why: 'close_1520' }, st.px[s.t], t, d);
        leftAlert(st, lv, d);
        st.eq.push({ d, sh: Math.round(krValue(sh, st.px)), ...(lv ? { lv: Math.round(krValue(lv, st.px)) } : {}) }); if (st.eq.length > KR.eqMax) st.eq.splice(0, st.eq.length - KR.eqMax);
        st.day.closed = true;
      }
      if (!(R.snapNew === false && String(R.err).startsWith('토스 조회 실패'))) R.err = ''; // 조회 실패 까닭은 남김 (아까 조회로 계속)
      sv(st);
      R.nextAt = 0;
      return mode === 'off' ? 'off' : st.day.live ? 'live' : 'shadow';
    } catch (e) { R.err = String(e?.message || e).slice(0, 80); try { sv(st); } catch { /* 저장 */ } R.nextAt = t + 2 * 60e3; return 'err'; } finally { R.busy = false; }
  }
  return {
    step: step0,
    state: () => ld(),
    view: (t = now()) => { try { const st = ld(); return krView(st.day.d || st.journal.length ? st : null, { mode: krMode(C()), t }); } catch { return null; } },
    sumLines: (t = now()) => { try { const st = ld(); return st.day.d ? krSumLines(st, t) : []; } catch { return []; } },
    info: () => ({ err: R.err, nextAt: R.nextAt, snap: R.snap ? { ok: !!R.snap.ok, krw: R.snap.krw ?? null, at: +R.snap.at || 0, srv: R.snap.srv === true, mkt: R.snap.mkt?.why || '' } : null }),
  };
}
