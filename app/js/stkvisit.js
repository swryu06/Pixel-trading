// 📡 v228.174 지훈(코인 보유 감시 직원 WATCH)이 주식 매도 역할도 함 → 주식 매도가 잡히거나 체결되면 B1 연구소 📈 주식 구석에 잠깐 들름 (그림만)
//  들어옴(입구 → 태민 책상 옆) → 말풍선 서 있기 → 나감 · 한 번에 30초 · 코인 지훈 코드(사무실 매도 회의 등)는 안 건드림
//  1층 사무실 자리 '📈 B1' 표시는 이번엔 안 함 (코인 사무실 그리기를 안 건드리려고 · 말풍선만)
export const VISIT = Object.freeze({ ms: 30e3, walkMs: 4e3 });
export const STK_VISIT_FROM = Object.freeze({ x: -7.6, z: 3.0 }); // 연구소 왼쪽 입구 쪽 길
export const STK_VISIT_AT = Object.freeze({ x: -3.0, z: 4.45 }); // 태민 책상 옆 (주식 깔개 뒤쪽)
let V = null;
export function stkVisitPing(text, now = Date.now()) { V = { text: String(text || '📡 지훈: 주식 매도').slice(0, 60), at: now, until: now + VISIT.ms }; return { ...V }; }
export function stkVisitClear() { V = null; }
// 지금 들른 상태 (없으면 null) · k: 0~1 (입구 → 자리) · 지나면 저절로 없어짐
export function stkVisitNow(now = Date.now()) {
  if (!V) return null;
  if (now >= V.until || now < V.at) { V = null; return null; }
  const e = now - V.at, left = V.until - now;
  const phase = e < VISIT.walkMs ? 'in' : left < VISIT.walkMs ? 'out' : 'stand';
  const k = phase === 'in' ? e / VISIT.walkMs : phase === 'out' ? left / VISIT.walkMs : 1;
  const x = STK_VISIT_FROM.x + (STK_VISIT_AT.x - STK_VISIT_FROM.x) * k, z = STK_VISIT_FROM.z + (STK_VISIT_AT.z - STK_VISIT_FROM.z) * k;
  return { text: V.text, phase, k, x, z, walking: phase !== 'stand' };
}
// 사건 → 들를지 (📡 지훈 매도 계획·체결만)
export function stkVisitText(evs) {
  for (const e of Array.isArray(evs) ? evs : []) {
    if (e?.kind === 'plan' && (e.act === 'sell' || e.act === 'trim')) return `📡 ${e.sym} ${e.act === 'trim' ? '🔒 줄이기' : '전량 매도'} 계획`;
    if (e?.kind === 'fill' && e.side === 'sell') return `📡 ${e.sym} 매도 체결`;
    if (typeof e === 'string' && e.startsWith('📡 지훈')) return e.replace(/^📡 지훈: ?/, '📡 ').slice(0, 40);
  }
  return '';
}

// ── 📡 지훈 매도 교육 (미국 v1.0 + 🇰🇷 국내 4칸 · 글·숫자만 · 주문은 안 냄 · 규칙은 stockmock V1 · stockkr KR 그대로 받아 씀)
//  us: { hold: [{ w, sym, qty, avg, px }], dec: { SPXL: { sma, close, distPct, d } … }, lev (레버리지 %), lockAt, lockTo }
//  kr: krView() 꼴 { act, sl: [{ t, qty, entry, px, pend, busy }] } · sleeves: KR.sleeves · exit: '15:20'
const n0 = v => (Number.isFinite(+v) ? +v : 0);
const usd2 = x => `$${n0(x).toFixed(2)}`;
const wonS = x => `${Math.round(n0(x)).toLocaleString('en-US')}원`;
const pS = (x, d = 1) => (Number.isFinite(+x) ? `${+x >= 0 ? '+' : '−'}${Math.abs(+x).toFixed(d)}%` : '—');
export const SELL_RULES_US = Object.freeze([
  '① SPXL·TQQQ: 종가가 자기 200일선 아래 → 다음 개장 시가에 전량 매도 (같거나 위면 보유)',
  '② NVDL: SPXL 종가가 200일선 아래 → 다음 시가 전량 매도 (NVDL 자기 선은 안 봄)',
  '③ 🔒 레버리지 80% 이상 → 70% 까지만 줄여 VOO 금고로 (①② 매도·재진입 뒤 숫자로 계산)',
  '④ VOO 금고는 안 팖 · 손절·익절 % 없음 (하루 한 번 · 미국 마감 20분 뒤 판단)',
]);
export const SELL_RULES_KR = Object.freeze([
  '① A 돌파 (KODEX 반도체·한미반도체): 산 날 15:20 전량 매도 · 다음 날로 안 넘김',
  '② 15:20 매도 거절 → 15:25 다시 → 그래도 안 되면 다음 날 시가 정리 + 🚨',
  '③ B 스윙 (코스닥150 +10/−5% · KODEX 200 +7/−3.5%): 익절가·손절가 닿으면 바로 전량 매도',
  '④ B 스윙: 어제 종가가 20일선 아래 → 오늘 시가 전량 매도 (③ 보다 먼저)',
  '⑤ 전부 시장가 · 정수 주 · 장부 수량만 (대표님이 직접 산 주식은 안 건드림) · 실전 막혀도 보유 매도는 계속',
]);
export function sellPlanLines({ us = null, kr = null, sleeves = [], exit = '15:20' } = {}) {
  const L = [], H = Array.isArray(us?.hold) ? us.hold.filter(h => h && n0(h.qty) > 0) : [];
  const levH = H.filter(h => h.w !== 'vault');
  L.push(`🇺🇸 미국 보유 ${levH.length ? `${levH.length}종목` : '없음 (레버리지)'}${Number.isFinite(+us?.lev) ? ` · 레버리지 ${Math.round(+us.lev)}%` : ''}`);
  for (const h of levH) {
    const ref = h.w === 'swing' ? 'SPXL' : h.sym, dc = us?.dec?.[ref];
    if (!dc || !(n0(dc.sma) > 0)) { L.push(`${h.sym}: 200일선 숫자 아직 (${ref} 일봉 기다림) → 받으면 판단`); continue; }
    const below = n0(dc.close) < n0(dc.sma);
    L.push(below
      ? `🔻 ${h.sym}: ${ref} 종가 ${usd2(dc.close)} < 200일선 ${usd2(dc.sma)} → 다음 개장 시가 전량 매도`
      : `${h.sym}: ${ref} 종가가 ${usd2(dc.sma)} 아래로 마감하면 다음 시가 전량 매도 (지금 여유 ${pS(dc.distPct)})`);
  }
  if (Number.isFinite(+us?.lev) && levH.length) {
    const at = n0(us.lockAt) || 80, to = n0(us.lockTo) || 70;
    L.push(+us.lev >= at ? `🔒 레버리지 ${Math.round(+us.lev)}% ≥ ${at}% → ${to}% 까지 줄여 VOO 로` : `🔒 수익 확정까지 ${Math.max(0, at - +us.lev).toFixed(0)}%p (레버리지 ${at}% 되면 ${to}% 로)`);
  }
  const SL = Object.fromEntries((sleeves || []).map(s => [s.t, s]));
  const KH = Array.isArray(kr?.sl) ? kr.sl.filter(x => x && n0(x.qty) > 0 && SL[x.t]) : [];
  L.push(`🇰🇷 국내 보유 ${KH.length ? `${KH.length}칸` : '없음'}${kr ? ` (${kr.act === 'live' ? '🔴 실전' : '🟢 그림자'})` : ''}`);
  for (const x of KH) {
    const s = SL[x.t], nm = `${s.name} ${x.qty}주`;
    if (x.busy) { L.push(`⏳ ${nm}: 주문 체결 기다림`); continue; }
    if (s.type === 'A') { L.push(`${nm}: 오늘 ${exit} 전량 매도 (평단 ${wonS(x.entry)}${n0(x.px) > 0 && n0(x.entry) > 0 ? ` · 지금 ${pS((x.px / x.entry - 1) * 100)}` : ''})`); continue; }
    if (x.pend === 'sell_open') { L.push(`🔻 ${nm}: 20일선 이탈 → 시가 전량 매도 대기`); continue; }
    const tp = x.entry * (1 + s.tp / 100), sl = x.entry * (1 - s.sl / 100);
    L.push(`${nm}: 익절 ${wonS(tp)} 이상 · 손절 ${wonS(sl)} 이하 · 20일선 이탈 시 다음 시가${n0(x.px) > 0 && n0(x.entry) > 0 ? ` (지금 ${wonS(x.px)} ${pS((x.px / x.entry - 1) * 100)})` : ''}`);
  }
  return L;
}
export function sellPlanSec(o = {}) {
  let live = [];
  try { live = sellPlanLines(o); } catch { live = ['숫자 준비 중']; }
  const hot = live.some(l => l.startsWith('🔻') || l.startsWith('🔒 레버리지'));
  return { h: `📡 지훈 매도 계획${hot ? ' · 🔻 매도 예정' : ''}`, open: hot, lines: [...live, '📘 미국 규칙', ...SELL_RULES_US, '📘 국내 규칙', ...SELL_RULES_KR] };
}
