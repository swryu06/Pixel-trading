// 폰(localStorage)에만 저장합니다. 키·잔고·기록은 어디에도 올라가지 않습니다.
const mem = new Map();
const ls = (() => { try { const k = '__pt'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return localStorage; } catch { return null; } })();

export function load(key, fallback) {
  try {
    const raw = ls ? ls.getItem('pt.' + key) : mem.get(key);
    if (raw == null) return structuredClone(fallback);
    const v = JSON.parse(raw);
    return fallback && typeof fallback === 'object' && !Array.isArray(fallback) ? { ...structuredClone(fallback), ...v } : v;
  } catch { return structuredClone(fallback); }
}
export function save(key, value) {
  const raw = JSON.stringify(value);
  if (ls) { try { ls.setItem('pt.' + key, raw); return; } catch { /* 용량 초과 */ } }
  mem.set(key, raw);
}

export const DEFAULT_SETTINGS = {
  bithumbKey: '', bithumbSecret: '', claudeKey: '',
  mode: 'dry',                    // dry: 가상 주문 · live: 실제 주문
  model: 'claude-opus-5-5',
  proxy: '',                      // 빗썸 직접 호출이 막히면 '/bithumb' 같은 중계 주소
  favorites: ['BTC', 'ETH', 'XRP', 'SOL'],
  candidates: 3,                  // 한 번에 애널리스트가 볼 후보 코인 수
  capitalKRW: 1000000,            // 이 앱에 맡긴 돈 (dry 시작 잔고이기도 함)
  maxPositionPct: 30,             // 한 코인에 최대 몇 %
  riskPerTradePct: 0.7,           // 손절까지 갔을 때 잃는 돈 (자본 대비 %)
  dailyLossPct: 2,                // 하루 손실 한도
  maxTradesPerDay: 4,
  maxOpen: 2,
  minConfidence: 65,              // 최종 판정 확신도가 이 이상이어야 제안
  debateRounds: 1,
  analysisEveryMin: 45,
  aiDailyBudgetKRW: 10000,
  usdKrw: 1450,                   // AI 비용 환산용
  approvalTimeoutMin: 10,
  approvalMaxMovePct: 0.7,        // 승인 대기 중 가격이 이만큼 움직이면 제안 취소
  feePct: 0.04,                   // 빗썸 수수료 (쿠폰·등급에 따라 다름)
  slippagePct: 0.05,
  schedule: { weekday: ['18:00', '21:00'], weekend: ['08:30', '21:00'], noEntryMin: 60, flattenMin: 30, holidays: [] },
};

export const DEFAULT_STATE = {
  cash: null,             // dry 모드 가상 현금 (null 이면 capitalKRW 로 시작)
  positions: [],          // {id, market, qty, entry, stop, target, openedAt, cost, plan, mode}
  day: { date: '', trades: 0, realized: 0, aiKRW: 0, startEquity: 0, blocked: '' },
  pending: null,          // 승인 대기 중인 제안
  kill: false,
  lastCycle: 0,
};

export const settings = () => load('settings', DEFAULT_SETTINGS);
export const saveSettings = s => save('settings', s);
export const state = () => load('state', DEFAULT_STATE);
export const saveState = s => save('state', s);

// 기록: 끝없이 쌓이지 않게 개수 제한
export function append(key, item, max = 500) {
  const arr = load(key, []);
  arr.push(item);
  while (arr.length > max) arr.shift();
  save(key, arr);
  return arr;
}
