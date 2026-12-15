// 코드 안전장치. AI가 무엇을 말해도 여기를 넘을 수 없습니다.
export const MIN_ORDER_KRW = 5000;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export function roundTripPct(cfg) { return (cfg.feePct + cfg.slippagePct) * 2; }

// 신규 진입을 막는 이유 (없으면 '')
export function entryBlock({ ph, st, cfg, equity, unrealized = 0, market }) {
  if (st.kill) return '긴급정지 중';
  if (ph.phase !== 'trade') return ph.phase === 'off' ? '폰 사용 시간이 아님' : '반납 시간이 가까워 신규 진입 금지';
  if (st.day.trades >= cfg.maxTradesPerDay) return `오늘 매수 ${cfg.maxTradesPerDay}회를 다 씀`;
  if (st.positions.length >= cfg.maxOpen) return `동시 보유 ${cfg.maxOpen}개 한도`;
  if (market && st.positions.some(p => p.market === market)) return '이미 보유 중인 코인';
  const base = st.day.startEquity || equity;
  if (st.day.blocked) return st.day.blocked;
  if ((st.day.realized + unrealized) <= -base * cfg.dailyLossPct / 100) return `오늘 손실 한도 -${cfg.dailyLossPct}% 도달`;
  if (st.day.aiKRW >= cfg.aiDailyBudgetKRW) return `오늘 AI 비용 한도 ${cfg.aiDailyBudgetKRW.toLocaleString()}원 도달`;
  return '';
}

// AI 계획 → 실제 주문 크기 (손절까지 가도 자본의 riskPerTradePct 만 잃게)
export function sizePlan({ price, plan, atrPct, cfg, equity, cash, guardMult = 1, dayLossLeftKRW = Infinity }) {
  const rt = roundTripPct(cfg);
  let stopPct = plan.stop_price > 0 && plan.stop_price < price ? (price - plan.stop_price) / price * 100 : 1.5 * atrPct;
  stopPct = clamp(stopPct, Math.max(0.6, atrPct || 0), 5);
  let targetPct = plan.target_price > price ? (plan.target_price - price) / price * 100 : 0;
  targetPct = Math.max(targetPct, stopPct * 1.5, rt * 3);
  const riskKRW = Math.min(equity * cfg.riskPerTradePct / 100, dayLossLeftKRW);
  const byRisk = riskKRW / ((stopPct + rt) / 100);
  const byCap = equity * cfg.maxPositionPct / 100;
  const sizeK = clamp((plan.size_pct || 100) / 100, 0.25, 1) * clamp(guardMult, 0, 1);
  const krw = Math.floor(Math.min(byRisk, byCap, cash * 0.995) * sizeK);
  const out = {
    krw, stopPct: +stopPct.toFixed(2), targetPct: +targetPct.toFixed(2),
    stop: price * (1 - stopPct / 100), target: price * (1 + targetPct / 100),
    maxLossKRW: Math.round(krw * (stopPct + rt) / 100),
  };
  if (krw < MIN_ORDER_KRW) out.reject = `주문 금액 ${krw.toLocaleString()}원이 빗썸 최소 주문(5,000원)보다 작음`;
  return out;
}

// 보유 포지션 점검. 돌려주는 값:
//  cutoff(반납 정리) · stop(손절/추적 손절) · target(전량 익절) · partial(절반 익절 후 추적)
//  time(시간 손절: 오래 들고 있어도 안 움직임) · trail(손절선을 올림, 매도 아님) · ''(그대로)
export function checkExit(pos, price, ph, cfg, now = Date.now()) {
  if (ph.phase === 'flatten' || ph.phase === 'off') return 'cutoff';
  if (price <= pos.stop) return 'stop';
  const R = pos.entry - pos.initStop;
  if (pos.partialDone) {
    // 절반 판 뒤: 최고가에서 trailPct 만큼 떨어지면 나머지를 팜
    pos.peak = Math.max(pos.peak || price, price);
    const ts = pos.peak * (1 - (pos.trailPct || 1.5) / 100);
    if (ts > pos.stop) { pos.stop = ts; return 'trail'; }
    return '';
  }
  if (price >= pos.target) return (cfg.partialTakePct > 0 && cfg.partialTakePct < 100) ? 'partial' : 'target';
  if (price >= pos.entry + R) {
    const be = pos.entry * (1 + roundTripPct(cfg) / 100);
    if (pos.stop < be) { pos.stop = be; return 'trail'; }
  }
  // 시간 손절: 정해진 시간이 지났는데 0.5R도 못 갔으면 정리 (돈이 묶이는 것 방지)
  if (cfg.timeStopMin > 0 && now - pos.openedAt >= cfg.timeStopMin * 60e3 && price < pos.entry + 0.5 * R) return 'time';
  return '';
}
