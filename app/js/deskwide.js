// 📏 유진 손절 폭 상한 ATR 맞춤 (코드 · AI 0원 · ⚙ deskWide 'auto' 기본 · 'off' = 예전 1.2% 고정)
//  예전: 데스크 손절 자리가 1.2% 보다 멀면 안 삼 (변동이 큰 코인은 거의 못 삼)
//  지금: 상한 = clamp(1.2%, 2.5 × 그 코인 5분 ATR%, 2.5%) · 그리고 손실 한도(capOf · 매수 강도·⚙ maxLossPct)보다 넓히지 않음
//   · 새 실전 길이라 크기 ×0.5 · 하루 6번까지 (다 쓰면 그날은 1.2% 고정)
//   · 손절이 1.2% 보다 멀면 크기 × (1.2 ÷ 실제 손절%) → 손절까지 가도 잃는 돈 ≤ 같은 크기 1.2% 손절 때 잃는 돈 (한 번 손실 한도 riskPerTradePct 그대로)
//   · 일지·보유 꼬리표 dk.wide = 1 · 그림자 줄 wd = 1 (코인 증명·⛔ 판정엔 안 셈 → 예전 1.2% 기준 그대로)
//  자동 되돌리기: 최근 실전 넓은 손절 15번 손익 합(원) < 0 → 3일 동안 1.2% 고정 (채팅 한 번 · 📋 장치 현황판) → 3일 뒤 그 뒤 거래부터 다시 셈
//  하루 손실·브레이커·킬 스위치·보유 수·하루 횟수·잠금·codeBuy 관문은 하나도 안 바뀜
const fin = Number.isFinite;
const r3 = x => +(+x).toFixed(3);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);

export const DW = Object.freeze({ base: 1.2, max: 2.5, atrK: 2.5, n: 15, restMs: 3 * 86400e3, tickMs: 30e3, half: 0.5, day: 6 });
// 새 실전 길: 크기 ×0.5 (그 위에 ×1.2÷손절%) · 하루 6번 (ds.days[오늘].wbuy · 주문 내기 전에 셈 · 안 사졌으면 돌려줌)
export const wideDayN = (ds = {}, now = Date.now()) => +(ds?.days?.[kstDay(now)]?.wbuy || 0);
export const wideCapNo = (ds = {}, now = Date.now()) => (wideDayN(ds, now) >= DW.day ? `오늘 📏 넓은 손절 매수 ${DW.day}번 다 씀 (${DW.base}% 고정)` : '');
export const WIDE_MODES = Object.freeze(['auto', 'off']);
export const deskWideOf = cfg => (cfg?.deskWide === 'off' || cfg?.deskWide === false ? 'off' : 'auto');

// 상한 (%): clamp(1.2, 2.5 × ATR5m%, 2.5) · lossCap(손실 한도) 보다 넓히지 않음 · ATR 모르면 1.2
export function wideCap(atrPct, lossCap = Infinity) {
  const c = clamp(fin(+atrPct) && +atrPct > 0 ? DW.atrK * +atrPct : 0, DW.base, DW.max);
  return r3(fin(+lossCap) && +lossCap > 0 ? Math.min(c, +lossCap) : c);
}
// 크기 배수: 손절 s% > 1.2 면 1.2 ÷ s (내림 · 잃는 돈이 넘지 않게) · 아니면 1
export const wideK = s => (fin(+s) && +s > DW.base + 1e-9 ? Math.floor(DW.base / +s * 1000 + 1e-9) / 1000 : 1);
// 손절까지 잃는 돈 (원 · 비용 제외): 크기 × 배수 × 손절%
export const stopLossKRW = (krw, s) => (krw > 0 && s > 0 ? krw * wideK(s) * s / 100 : 0);

// 최근 실전 넓은 손절 거래 (닫힘 · 이 모드 · from 뒤) 15번 손익 합(원)
export function wideRecent(trades = [], { mode = null, from = 0, n = DW.n } = {}) {
  const T = trades.filter(t => t?.via === 'desk' && t.dk?.wide && !t.hot && !t.gone && fin(t.pnl) && (!mode || t.mode === mode) && Date.parse(t.at) >= (from || 0))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-n);
  const sum = Math.round(T.reduce((a, t) => a + t.pnl, 0));
  return { n: T.length, sum, off: T.length >= n && sum < 0 };
}
export const wideOffSay = sum => `🎯 유진 📏 넓은 손절(ATR 맞춤) 최근 ${DW.n}번 합계 −${Math.abs(Math.round(sum)).toLocaleString()}원이라 3일 동안 손절 폭 상한 ${DW.base}% 고정으로 돌아갑니다 (자동 되돌리기)`;
export const wideBackSay = () => `🎯 유진 📏 넓은 손절 3일 쉼 끝 · 손절 폭 상한을 다시 ATR 에 맞춤 (최대 ${DW.max}% · 넓으면 크기 줄임)`;

// 저장 상태(ds.wide) 갱신 · { live, ch, say, why, off, md }
export function wideTick(ds = {}, cfg = {}, trades = [], now = Date.now()) {
  const md = deskWideOf(cfg), W = (ds.wide ||= {}); let ch = false, say = '';
  if (W.off && now >= (+W.off.until || 0)) { W.was = W.off; delete W.off; W.from = now; ch = true; if (md === 'auto') say = wideBackSay(); }
  if (md === 'auto' && !W.off) {
    const r = wideRecent(trades, { mode: cfg?.mode || null, from: W.from || 0 });
    if (r.off) { W.off = { at: now, until: now + DW.restMs, sum: r.sum, n: r.n }; ch = true; say = wideOffSay(r.sum); }
  }
  const live = md === 'auto' && !W.off;
  return { live, ch, say, md, off: W.off || null, why: live ? '' : md === 'off' ? `⚙ 넓은 손절 끔 (${DW.base}% 고정)` : `📏 넓은 손절 최근 ${DW.n}번 합계 ${(W.off?.sum ?? 0).toLocaleString()}원 → ${kstDay(W.off?.until || now).slice(5)} 까지 ${DW.base}% 고정` };
}
