// 🔑 토스증권 Open API (runner 쪽만 · 키·토큰은 이 프로그램 메모리에만)
// pt-srv-ver: srv-5.1
//  v228.174 실전 준비 (기본 꺼짐 · 앱 카드 '실전 켜기' 두 번 + 토스 확인 ✅ + 장부 맞춤일 때만 서버 앱이 부름)
//  공식 명세 1.2.32 (openapi.tossinvest.com/openapi-docs/latest/openapi.json) 에서 확인한 것만 씀:
//   POST /oauth2/token (form: grant_type=client_credentials, client_id, client_secret) → Bearer · 클라이언트당 토큰 1개 (다시 받으면 예전 것 무효 → 꼭 기억해 씀)
//   계좌·주문 API 는 X-Tossinvest-Account = GET /api/v1/accounts 의 accountSeq (BROKERAGE 만 나옴)
//   POST /api/v1/orders: OPG 는 국내 전용 → 미국은 MARKET + DAY 만 씀 · 금액(orderAmount, 달러)·소수점 수량(미국 시장가 매도만 · 6자리)은
//    정규장 시작 ~ 마감 1시간 전만 접수 (밖이면 422 amount-order-outside-regular-hours) · clientOrderId = 멱등 키 (36자 · 10분 동안 같은 결과)
//   1억원 이상은 confirmHighValueOrder 가 필요 → 이 앱은 절대 안 넣음 (1억원 이상이면 여기서 거절)
//   429 는 Retry-After · 500 maintenance 는 retryAfterSeconds
//  부르는 길은 아래 PATHS 뿐 (출금·이체·환전 API 는 토스에 없고 여기서도 안 부름) · 쓰기는 주문 만들기 하나 + 이 앱이 만든 주문 취소 하나
//  v228.177 실전 점검 고침: 토큰 받기 한 번에 하나 · 장 달력에 미국 날짜 · 계획을 파일에 · 답 못 받은 주문은 '확인 중' → 토스 주문 목록에서 찾음 ·
//   취소 실패·남은 열린 주문을 셈 · 거래내역(입금·배당·환전) 읽기만 · 마지막 성공 시각
//  🧠 아이 단단한 막기 (폰·앱이 못 우회): 종목 5개만 · 하루 12건 · 수가 아니거나 0 이하 · 계획에 없는 주문 · 계획과 2% 넘게 다름 ·
//   매수 > 살 수 있는 달러 · 매도 > 팔 수 있는 수량 · 한 건 > 전체 100% · 1억원 이상 · 계좌 모름 · 장 상태 모름/접수 시간 밖
export const TOSS = Object.freeze({
  base: 'https://openapi.tossinvest.com',
  syms: Object.freeze(['VOO', 'SPXL', 'TQQQ', 'NVDL', 'TSLL']),
  maxN: 12, krwMax: 1e8, krwFallback: 1600, planTolPct: 2, timeoutMs: 12e3, idemMs: 9 * 60e3, calMs: 10 * 60e3, fxMs: 10 * 60e3,
  cutoffMin: 60, tries: 4, cidRe: /^pt-[A-Za-z0-9_-]{4,33}$/,
  findMs: 5 * 60e3, planMs: 20 * 3600e3, // 🔴 v228.177 답 못 받은 주문: 10분(멱등) + 5분 지나도 토스 주문 목록에 없으면 '안 들어감' · 장 계획은 파일에 20시간
});
// 🇰🇷 v228.183 국내 3칸 (주식팀 · 원화 · 정수 주 · 시장가 수량 주문만) · 미국 장부와 따로 (주문 번호 'ptk-' · 하루 건수·이 앱 주문 번호 J.kr)
//  미국 쪽(TOSS.syms·holdingsOf·tossGuard)은 국내 종목을 계속 무시 · 국내 쪽은 미국 종목을 무시 · 토큰은 같은 하나 (토스는 클라이언트당 토큰 1개)
//  🧠 아이 단단한 막기 (국내): 3종목만 · 6자리 코드 · 하루 20건 · 정수 주 · 매수 한 건 50만원 이하 · 매수 ≤ 살 수 있는 원화 · 매도 ≤ 팔 수 있는 수량 · 1억원 미만 · 장 시간 안
export const TOSS_KR = Object.freeze({
  syms: Object.freeze(['091160', '229200', '069500']), old: Object.freeze(['042700']), // 📦 v228.192 old: 뺀 종목 (한미반도체) · 조회와 매도만 (예전 장부 정리) · 매수는 막음
  maxN: 20, ordMaxKRW: 500000, krwMax: 1e8, cidRe: /^ptk-[A-Za-z0-9_-]{4,32}$/, symRe: /^\d{6}$/, qtyMax: 1e6,
});
export const PATHS = Object.freeze({
  token: '/oauth2/token', accounts: '/api/v1/accounts', holdings: '/api/v1/holdings', bp: '/api/v1/buying-power', sellable: '/api/v1/sellable-quantity',
  orders: '/api/v1/orders', tx: '/api/v1/transactions', order: id => `/api/v1/orders/${encodeURIComponent(id)}`, cancel: id => `/api/v1/orders/${encodeURIComponent(id)}/cancel`,
  prices: '/api/v1/prices', candles: '/api/v1/candles', fx: '/api/v1/exchange-rate', cal: '/api/v1/market-calendar/US', calKR: '/api/v1/market-calendar/KR', commissions: '/api/v1/commissions',
});
// 📈 v228.184 유진 주식 두뇌 2단계 (데이터만 · 조회 전용 · 주문 길 없음): 공식 명세의 GET 만 · 이름은 yj 로 시작 · runner 읽기 목록에만
//  토큰은 위의 같은 하나 (새 토큰 안 받음) · 한도는 x-ratelimit 헤더를 읽어 같이 셈 → 유진은 가장 뒤 (미국 v1.0·국내 3칸 먼저 · 그룹 초당 한도의 절반까지만 · 429 면 Retry-After 만큼 쉼)
//  유진 쪽은 다시 시도하지 않음 (한 번 · 401 만 토큰 새로 한 번) → 앱 엔진이 다음 박자에 다시
export const YJ = Object.freeze({
  excl: Object.freeze(['091160', '229200', '069500', '042700', 'VOO', 'SPXL', 'TQQQ', 'NVDL', 'TSLL', 'SPY', 'QQQ']), // 주식팀 종목 · 지수 ETF (유진 후보 아님)
  proxy: Object.freeze(['069500', '229200', 'SPY', 'QQQ']), // 📈 v228.186 시장 방향용 지수 ETF: 1분봉 조회(yjCandles1m)만 받아 줌 (읽기만 · 다른 yj 조회·주문은 그대로 막힘)
  krRe: /^[0-9A-Z]{6}$/, usRe: /^[A-Z]{1,5}(?:[.-][A-Z]{1,2})?$/,
  venues: Object.freeze({ KR: Object.freeze(['KOSPI', 'KOSDAQ']), US: Object.freeze(['NYSE', 'NASDAQ', 'AMEX']) }),
  share: 0.5, laneGapMs: 300, defLim: 2, masterMax: 8000, dropGapMs: 10 * 60e3, denyMs: 30 * 60e3, // 유진 401: 토큰 버리기는 10분에 한 번 · 새 토큰으로도 401 이면 그 길 30분 쉼
  lim: Object.freeze({ AUTH: 5, ACCOUNT: 1, MARKET_INFO: 3, MARKET_DATA: 15, MARKET_DATA_CHART: 20 }), // 대표님 서버 실측 (초당)
  paths: Object.freeze(['/api/v1/candles', '/api/v1/prices', '/api/v1/orderbook', '/api/v1/trades', '/api/v1/price-limits', '/api/v1/stocks', '/api/v1/stocks/all', '/api/v1/rankings', '/api/v1/market-calendar/KR', '/api/v1/market-calendar/US']),
  warnRe: /^\/api\/v1\/stocks\/[0-9A-Z.-]{1,12}\/warnings$/,
});
export const YJ_OPS = Object.freeze(['yjCandles1m', 'yjCandles1d', 'yjPrices', 'yjOrderbook', 'yjTrades', 'yjLimits', 'yjWarnings', 'yjStocks', 'yjMaster', 'yjRankings', 'yjCalendar', 'yjBudget']);
export const yjPathOk = p => YJ.paths.includes(p) || YJ.warnRe.test(p);
// 종목 이름 검사 (국내 6자리 · 미국 티커) · 주식팀 종목은 빈 글
export function yjSym(x, mc = '') {
  const s = String(x ?? '').trim().toUpperCase();
  if (!s || s.length > 12 || YJ.excl.includes(s)) return '';
  if (mc !== 'US' && YJ.krRe.test(s) && /\d/.test(s)) return s;
  if (mc !== 'KR' && YJ.usRe.test(s)) return s;
  return '';
}
// 한도 그룹 (공식 명세의 Rate Limits Group)
export function tossGroup(method, path) {
  const p = String(path || '');
  if (p === PATHS.token) return 'AUTH';
  if (p === PATHS.accounts) return 'ACCOUNT';
  if (p === PATHS.holdings) return 'ASSET';
  if (p === PATHS.bp || p === PATHS.sellable || p === PATHS.commissions) return 'ORDER_INFO';
  if (p === PATHS.tx) return 'TRANSACTION';
  if (p.startsWith(PATHS.orders)) return method === 'GET' ? 'ORDER_HISTORY' : 'ORDER';
  if (p === PATHS.candles) return 'MARKET_DATA_CHART';
  if (['/api/v1/prices', '/api/v1/orderbook', '/api/v1/trades', '/api/v1/price-limits'].includes(p)) return 'MARKET_DATA';
  if (p === '/api/v1/stocks/all') return 'STOCK_ALL';
  if (p === '/api/v1/stocks' || YJ.warnRe.test(p)) return 'STOCK';
  if (p === '/api/v1/rankings') return 'RANKING';
  if (p === PATHS.fx || p.startsWith('/api/v1/market-calendar/')) return 'MARKET_INFO';
  return 'OTHER';
}
// 같이 쓰는 한도 장부 (순수 · now 주입): 미국·국내 길(hi)은 절대 안 막음 · 유진(lo)만 admit 으로 물어봄
export function makeTossBudget({ now = () => Date.now() } = {}) {
  const G = new Map();
  const st = g => { let s = G.get(g); if (!s) { s = { limit: 0, rem: null, remAt: 0, reset: 0, until: 0, loUntil: 0, lo429: 0, hiIn: 0, hiAt: 0, lo: [], hiN: 0, loN: 0, n429: 0 }; G.set(g, s); } return s; };
  const limOf = (g, s) => (s.limit > 0 ? s.limit : YJ.lim[g] || YJ.defLim);
  //  retry: 401 뒤 토큰 새로 한 번 다시 (그 한 번은 절반 칸·남은 한도 절반 검사를 넘김 · 429 쉼·미국·국내 진행 중이면 여전히 양보)
  function admit(g, { retry = false } = {}) {
    const t = now(), s = st(g), L = limOf(g, s), cap = Math.max(1, Math.floor(L * YJ.share));
    const until = Math.max(s.until, s.loUntil);
    if (until > t) return { ok: false, waitMs: until - t, why: '429 쉼' };
    if (s.hiIn > 0) return { ok: false, waitMs: 250, why: '미국·국내 먼저' };
    if (retry) return s.rem != null && t - s.remAt < 1000 && s.rem < 1 ? { ok: false, waitMs: 1000, why: '남은 한도 없음' } : { ok: true, cap, limit: L };
    if (s.hiAt && t - s.hiAt < YJ.laneGapMs) return { ok: false, waitMs: YJ.laneGapMs - (t - s.hiAt), why: '미국·국내 먼저' };
    s.lo = s.lo.filter(x => t - x < 1000);
    if (s.lo.length >= cap) return { ok: false, waitMs: Math.max(50, 1000 - (t - s.lo[0])), why: `초당 ${cap}번 (절반) 다 씀` };
    if (s.rem != null && t - s.remAt < 1000 && s.rem - 1 < L - cap) return { ok: false, waitMs: Math.max(250, (s.reset || 1) * 1e3), why: '남은 한도가 절반 아래' };
    return { ok: true, cap, limit: L };
  }
  const hiStart = g => { const s = st(g); s.hiIn++; s.hiAt = now(); s.hiN++; };
  const hiEnd = g => { const s = st(g); s.hiIn = Math.max(0, s.hiIn - 1); s.hiAt = now(); };
  const loStart = g => { const s = st(g); s.lo.push(now()); s.loN++; };
  // 답 하나 기록: 헤더 (x-ratelimit-limit · remaining · reset) · 429 (Retry-After · retryAfterSeconds) → 그룹 쉼 · 유진은 연달아 429 면 더 길게
  function record(g, { lo = false, status = 0, headers = null, retryMs = 0 } = {}) {
    const t = now(), s = st(g), h = k => { try { const v = headers?.get?.(k); return v == null || v === '' ? NaN : Number(v); } catch { return NaN; } };
    const L = h('x-ratelimit-limit'), R = h('x-ratelimit-remaining'), Z = h('x-ratelimit-reset');
    if (Number.isFinite(L) && L > 0) s.limit = Math.min(1000, L);
    if (Number.isFinite(R) && R >= 0) { s.rem = R; s.remAt = t; }
    if (Number.isFinite(Z) && Z >= 0) s.reset = Math.min(60, Z);
    if (status === 429) {
      s.n429++;
      const w = Math.min(60e3, Math.max(retryMs || 0, (Number.isFinite(Z) ? Z : 0) * 1e3, 1000));
      s.until = Math.max(s.until, t + w);
      if (lo) { s.lo429 = Math.min(6, s.lo429 + 1); s.loUntil = Math.max(s.loUntil, t + Math.min(120e3, w * 2 ** (s.lo429 - 1))); }
    } else if (lo && status >= 200 && status < 300) s.lo429 = 0;
  }
  const snapshot = () => Object.fromEntries([...G.entries()].map(([g, s]) => [g, { limit: limOf(g, s), cap: Math.max(1, Math.floor(limOf(g, s) * YJ.share)), rem: s.rem, wait: Math.max(0, Math.max(s.until, s.loUntil) - now()), hiN: s.hiN, loN: s.loN, n429: s.n429 }]));
  return { admit, hiStart, hiEnd, loStart, record, snapshot };
}
const fin = x => typeof x === 'number' && Number.isFinite(x);
const num = x => { const n = Number(x); return Number.isFinite(n) ? n : NaN; };
const f6 = x => Math.floor(x * 1e6 + 1e-6) / 1e6;
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const etDay = ms => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
export const maskAcct = s => { const t = String(s || '').replace(/\D/g, ''); return t ? `****${t.slice(-4)}` : '****'; };
const errOf = (code, why, extra = {}) => Object.assign(new Error(why), { code, why, ...extra });

// 🔒 검토: __ptToss 를 부른 화면이 서버 앱 맨 위 화면인가 (APP_URL 과 같은 출처·경로 · 메인 프레임만 · iframe·다른 사이트는 거절)
export function tossCallerOk(src, appUrl) {
  try {
    const f = src?.frame, pg = src?.page; if (!f || !pg || f !== pg.mainFrame?.()) return false;
    const u = new URL(f.url()), a = new URL(appUrl);
    return u.origin === a.origin && u.pathname.startsWith(a.pathname);
  } catch { return false; }
}
// 주문 하나 검사 (순수 · 앱의 stockinspect.js aiCheck 와 같은 규칙 · 여기 것이 마지막 관문)
//  o: { cid, sym, side: 'BUY'|'SELL', usd?, qty? } · ctx: { plan, n, bpUSD, sellable, total, px, krwPerUsd, acct, mkt }
export function tossGuard(o, ctx) {
  const side = o?.side, sym = String(o?.sym || '');
  if (!ctx.acct) return { ok: false, code: 'acct', why: '계좌를 모름 (토스 확인 먼저)' };
  if (!ctx.mkt?.ok) return { ok: false, code: 'market', why: ctx.mkt?.why || '장 상태 모름' };
  if (!TOSS.syms.includes(sym)) return { ok: false, code: 'symbol', why: `허용 종목 아님 (${sym.slice(0, 8)})` };
  if (side !== 'BUY' && side !== 'SELL') return { ok: false, code: 'amount', why: '주문 방향 이상' };
  if (!TOSS.cidRe.test(String(o.cid || ''))) return { ok: false, code: 'notrule', why: '규칙 주문 번호 아님' };
  const amt = side === 'BUY' ? num(o.usd) : num(o.qty);
  if (!(amt > 0)) return { ok: false, code: 'amount', why: '금액·수량이 수가 아니거나 0 이하' };
  if (side === 'BUY' && o.qty != null) return { ok: false, code: 'amount', why: '매수는 금액 주문만' };
  if (side === 'SELL' && o.usd != null) return { ok: false, code: 'amount', why: '매도는 수량 주문만' };
  const p = ctx.plan;
  if (!p || p.sym !== sym || p.side !== side) return { ok: false, code: 'notrule', why: '규칙 계획에 없는 주문' };
  const pa = side === 'BUY' ? num(p.usd) : num(p.qty);
  if (!(pa > 0) || Math.abs(amt - pa) / pa * 100 > TOSS.planTolPct) return { ok: false, code: 'plan', why: '계획과 2% 넘게 다름' };
  if (!(ctx.n < TOSS.maxN)) return { ok: false, code: 'count', why: `하루 ${TOSS.maxN}건 넘음` };
  const px = num(ctx.px), notional = side === 'BUY' ? amt : amt * (px > 0 ? px : NaN);
  if (!(notional > 0)) return { ok: false, code: 'amount', why: '값을 몰라 금액 확인 불가' };
  if (side === 'BUY' && !(amt <= num(ctx.bpUSD) + 0.01)) return { ok: false, code: 'bp', why: '살 수 있는 달러보다 큼' };
  if (side === 'SELL' && !(amt <= num(ctx.sellable) + 1e-6)) return { ok: false, code: 'sellable', why: '팔 수 있는 수량보다 큼' };
  if (!(num(ctx.total) > 0) || notional > num(ctx.total) * 1.0 + 0.01) return { ok: false, code: 'big', why: '한 건이 전체의 100% 넘음' };
  const krw = notional * (num(ctx.krwPerUsd) > 0 ? num(ctx.krwPerUsd) : TOSS.krwFallback);
  if (krw >= TOSS.krwMax) return { ok: false, code: 'krw', why: '1억원 이상 주문 (자동 확인 안 함)' };
  return { ok: true, notional };
}

// 🇰🇷 v228.183 국내 주문 하나 검사 (순수 · 앱 stockkr.js krAiCheck 와 같은 규칙 · 여기 것이 마지막 관문)
//  o: { cid, sym, side, qty } · ctx: { acct, mkt, n, bpKRW, sellable, px }
export function tossGuardKR(o, ctx) {
  const side = o?.side, sym = String(o?.sym || '');
  if (!ctx.acct) return { ok: false, code: 'acct', why: '계좌를 모름 (토스 확인 먼저)' };
  if (!ctx.mkt?.ok) return { ok: false, code: 'market', why: ctx.mkt?.why || '국내 장 상태 모름' };
  if (!TOSS_KR.symRe.test(sym) || !(TOSS_KR.syms.includes(sym) || (side === 'SELL' && TOSS_KR.old.includes(sym)))) return { ok: false, code: 'symbol', why: `국내 허용 종목 아님 (${sym.slice(0, 8)})` };
  if (side !== 'BUY' && side !== 'SELL') return { ok: false, code: 'amount', why: '주문 방향 이상' };
  if (!TOSS_KR.cidRe.test(String(o.cid || ''))) return { ok: false, code: 'notrule', why: '국내 규칙 주문 번호 아님' };
  if (o.usd != null) return { ok: false, code: 'amount', why: '국내는 원화 수량 주문만 (달러 금액 주문 없음)' };
  const q = num(o.qty);
  if (!(Number.isInteger(q) && q > 0 && q <= TOSS_KR.qtyMax)) return { ok: false, code: 'amount', why: '수량이 정수가 아니거나 0 이하' };
  if (!(num(ctx.n) < TOSS_KR.maxN)) return { ok: false, code: 'count', why: `국내 하루 ${TOSS_KR.maxN}건 넘음` };
  const px = num(ctx.px), notional = q * px;
  if (!(notional > 0)) return { ok: false, code: 'amount', why: '값을 몰라 금액 확인 불가' };
  if (side === 'BUY' && notional > TOSS_KR.ordMaxKRW) return { ok: false, code: 'big', why: `매수 한 건 ${TOSS_KR.ordMaxKRW.toLocaleString('en-US')}원 넘음` };
  if (side === 'BUY' && !(notional <= num(ctx.bpKRW))) return { ok: false, code: 'bp', why: '살 수 있는 원화보다 큼' };
  if (side === 'SELL' && !(q <= num(ctx.sellable))) return { ok: false, code: 'sellable', why: '팔 수 있는 수량보다 큼' };
  if (notional >= TOSS_KR.krwMax) return { ok: false, code: 'krw', why: '1억원 이상 주문 (자동 확인 안 함)' };
  return { ok: true, notional };
}
// 🇰🇷 v228.183 서버 사본의 국내 3칸 장부 (stockKr) 되살리기 고르기 (순수): 크롬에 없거나, 크롬 것에 실전 장부가 없는데 사본엔 있으면 사본 글 · 아니면 null
//  (크롬이 장부를 잃은 뒤 앱이 쓴 빈 새 장부가 실전 보유가 담긴 사본을 막지 않게)
export function krCopyPick(appRaw, mirRaw) {
  const pj = r => { try { const o = JSON.parse(r); return o && typeof o === 'object' && !Array.isArray(o) && o.v === 'kr1' && o.bk && typeof o.bk === 'object' ? o : null; } catch { return null; } };
  const a = typeof appRaw === 'string' ? pj(appRaw) : null, m = typeof mirRaw === 'string' ? pj(mirRaw) : null;
  if (!m) return null;
  if (!a) return mirRaw;
  return !a.bk.live && m.bk.live ? mirRaw : null;
}
// 🔴 v228.177 서버 사본의 주식 실전 장부 (stockLive) 되살리기 고르기 (순수): 크롬 쪽에 실전 장부가 없고 사본엔 있으면 사본 글 · 아니면 null
//  (장부가 없다고 앱이 혼자 '장부 맞추기' 를 하지 않게 · 사본이 조금 늦어 토스와 다르면 앱이 🚨 로 멈춤 → 대표님이 확인)
export function liveCopyPick(appRaw, mirRaw) {
  const pj = r => { try { const o = JSON.parse(r); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch { return null; } };
  const a = typeof appRaw === 'string' ? pj(appRaw) : null;
  if (a && a.v === 2 && a.live) return null;
  const m = typeof mirRaw === 'string' ? pj(mirRaw) : null;
  return m && m.v === 2 && m.live ? mirRaw : null;
}
// keys(): { k1: client_id, k2: client_secret } | null · fetch · now · store { load(), save(o) } (키 없는 장부: 하루 건수 · 이 앱 주문 번호)
export function makeToss({ keys = () => null, fetchImpl = (...a) => globalThis.fetch(...a), now = () => Date.now(), sleep = ms => new Promise(r => setTimeout(r, ms)), log = () => {}, store = null, base = process.env.PT_TOSS_API || TOSS.base, budget = null } = {}) {
  const T = { kid: '', tok: null, exp: 0, acct: null, acctN: 0, acctMask: '', cal: null, calD: '', calAt: 0, kcal: null, kcalD: '', kcalAt: 0, fx: null, fxAt: 0, lastErr: '', okAt: 0, errAt: 0 };
  const B = budget || makeTossBudget({ now }); // 📈 v228.184 같이 쓰는 한도 장부 (유진만 물어봄 · 미국·국내는 기록만)
  let tokP = null; // 🔴 v228.177 토큰 받기는 한 번에 하나 (토스: 다시 받으면 예전 토큰 무효 → 동시에 받으면 서로 끊음)
  // 🔴 v228.177 장 계획(plans)도 파일에 (주문 사이에 서버가 다시 켜져도 '계획에 없는 주문' 이 안 됨)
  let J = { day: { d: '', n: 0 }, own: {}, plans: {}, kr: { day: { d: '', n: 0 }, own: {} } };
  const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : null);
  const dayOf = x => (obj(x) ? { d: String(x.d || ''), n: +x.n || 0 } : { d: '', n: 0 });
  try { const o = store?.load?.(); if (obj(o)) J = { day: obj(o.day) ? dayOf(o.day) : J.day, own: obj(o.own) || {}, plans: obj(o.plans) || {}, kr: { day: dayOf(o.kr?.day), own: obj(o.kr?.own) || {} } }; } catch { /* 새로 */ }
  const save = () => {
    try {
      const cut = now() - 14 * 864e5; for (const L of [J, J.kr]) for (const [k, v] of Object.entries(L.own)) if (!(+v.at > cut)) delete L.own[k];
      for (const [k, v] of Object.entries(J.plans)) if (!(now() - +v.at <= TOSS.planMs)) delete J.plans[k];
      store?.save?.(J);
    } catch { /* 디스크 */ }
  };
  const today = () => etDay(now());
  const dayN = () => (J.day.d === today() ? J.day.n : 0);
  // 🇰🇷 장부 두 개: 미국 J (뉴욕 날짜) · 국내 J.kr (한국 날짜) · 같은 send/resolve 를 장부만 바꿔 씀
  const dayKey = (L, ms) => (L === J ? etDay(ms) : kstDay(ms));
  const krDayN = () => (J.kr.day.d === kstDay(now()) ? J.kr.day.n : 0);
  const has = () => { const k = keys(); return !!(k && k.k1 && k.k2); };

  async function raw(method, path, { query = null, body = null, form = null, acct = false, auth = true, lo = false, retry = false } = {}) {
    const g = tossGroup(method, path);
    if (lo) { // 📈 유진: 한도 장부에 먼저 물어봄 (안 되면 부르지 않고 바로 돌려줌)
      const a = B.admit(g, { retry });
      if (!a.ok) throw errOf('rate', `유진 한도 양보 (${a.why})`, { status: 0, retryMs: a.waitMs, yield: true });
    }
    const u = new URL(base + path);
    if (query) for (const [k, v] of Object.entries(query)) if (v != null && v !== '') u.searchParams.set(k, String(v));
    const h = { accept: 'application/json' };
    const used = auth ? await token() : null;
    if (auth) h.authorization = `Bearer ${used}`;
    if (acct) { if (!T.acct) await account(); h['x-tossinvest-account'] = String(T.acct); }
    let b;
    if (form) { h['content-type'] = 'application/x-www-form-urlencoded'; b = new URLSearchParams(form).toString(); }
    else if (body) { h['content-type'] = 'application/json'; b = JSON.stringify(body); }
    let r;
    if (lo) B.loStart(g); else B.hiStart(g);
    try { r = await fetchImpl(u.href, { method, headers: h, body: b, redirect: 'error', signal: AbortSignal.timeout(TOSS.timeoutMs) }); }
    catch (e) { if (!lo) { B.hiEnd(g); T.errAt = now(); } throw errOf('timeout', /abort|timeout/i.test(String(e?.name || e?.message)) ? '토스 응답 없음 (시간 초과)' : '토스 연결 안 됨'); }
    if (!lo) B.hiEnd(g);
    let j = null; try { j = await r.json(); } catch { j = null; }
    const ra = num(r.headers?.get?.('retry-after')), rs = num(j?.error?.data?.retryAfterSeconds);
    try { B.record(g, { lo, status: r.status, headers: r.headers, retryMs: (ra > 0 ? ra : rs > 0 ? rs : 0) * 1e3 }); } catch { /* 기록만 */ }
    if (r.ok) { if (!lo) T.okAt = now(); return j; } // 📈 유진 조회는 미국·국내 길 status (okAt·errAt) 를 안 바꿈
    if (!lo) T.errAt = now();
    const code = String(j?.error?.code || j?.error || r.status).slice(0, 60);
    throw errOf(code, `토스 ${r.status} ${code}`, { status: r.status, retryMs: (ra > 0 ? ra : rs > 0 ? rs : 0) * 1e3, tok: used });
  }
  // 🔴 v228.177 401 은 그 요청에 쓴 토큰이 지금 토큰일 때만 버림 (다른 쪽이 방금 새로 받은 토큰을 또 버려 서로 끊지 않게)
  const dropTok = used => { if (!used || T.tok === used) { T.tok = null; T.exp = 0; } };
  // 읽기는 429·5xx·시간 초과에 점점 늦게 다시 · 401(토큰 만료·무효)은 토큰을 한 번 새로 받아 다시
  async function get(path, o = {}) {
    let last;
    for (let i = 0; i < TOSS.tries; i++) {
      try { return await raw('GET', path, o); } catch (e) {
        last = e;
        if (e.status === 401 && i === 0 && o.auth !== false) { dropTok(e.tok); continue; }
        if (!(e.status === 429 || e.status >= 500 || e.code === 'timeout')) throw e;
        await sleep(Math.min(30e3, Math.max(e.retryMs || 0, 500 * 2 ** i)));
      }
    }
    throw last;
  }
  async function token() {
    const k = keys(); if (!k?.k1 || !k?.k2) { T.tok = null; throw errOf('nokey', '토스 키 없음 (sudo pt-keys)'); }
    if (T.kid !== k.k1) { T.kid = k.k1; T.tok = null; T.exp = 0; T.acct = null; T.acctMask = ''; tokP = null; } // 🔒 검토: pt-keys 로 키를 바꾸면 예전 토큰·계좌 기억을 버림 (다른 계좌로 주문 안 감)
    if (T.tok && now() < T.exp) return T.tok;
    if (!tokP) { const p = newTok(k).finally(() => { if (tokP === p) tokP = null; }); tokP = p; }
    return tokP;
  }
  async function newTok(k) {
    let j = null, last = null;
    for (let i = 0; i < 3 && !j; i++) {
      try { j = await raw('POST', PATHS.token, { form: { grant_type: 'client_credentials', client_id: k.k1, client_secret: k.k2 }, auth: false }); }
      catch (e) { last = e; if (!(e.status === 429 || e.status >= 500 || e.code === 'timeout')) break; await sleep(Math.min(30e3, Math.max(e.retryMs || 0, 1e3 * 2 ** i))); }
    }
    if (!j?.access_token) { const c = last?.code === 'invalid_client' ? '토스 키가 틀림 (sudo pt-keys)' : last?.code === 'access_denied' ? '토스 허용 IP 에 서버 IP 가 없음' : last?.why || '토큰 못 받음'; throw errOf(last?.code || 'token', c); }
    if (T.kid !== k.k1) throw errOf('nokey', '토스 키가 바뀜 (다시)');
    T.tok = String(j.access_token); T.exp = now() + Math.max(60, Math.min(86400, num(j.expires_in) || 3600) - 120) * 1e3;
    return T.tok;
  }
  async function account(pick = null) {
    const j = await get(PATHS.accounts);
    const a = (Array.isArray(j?.result) ? j.result : []).filter(x => x && x.accountType === 'BROKERAGE' && fin(num(x.accountSeq)));
    T.acctN = a.length;
    if (!a.length) { T.acct = null; throw errOf('acct', '종합매매 계좌가 없음'); }
    const want = pick || (store?.load?.()?.acctMask || '');
    const x = (want && a.find(y => maskAcct(y.accountNo) === want)) || a[0];
    T.acct = num(x.accountSeq); T.acctMask = maskAcct(x.accountNo);
    return { n: a.length, mask: T.acctMask, list: a.map(y => maskAcct(y.accountNo)) };
  }
  // 장 상태 (토스 장 운영 정보 · KST 시각): 오늘 정규장 시작 ~ 마감 1시간 전이면 주문 가능
  //  🔴 v228.177 미국 날짜(date=뉴욕 오늘)를 꼭 붙여 물어봄 (안 붙이면 한국 자정 뒤 '내일' 로 볼 수 있음) · 답의 날짜가 다르면 모름
  async function market() {
    const d = etDay(now());
    if (!T.cal || T.calD !== d || now() - T.calAt > TOSS.calMs) { T.cal = (await get(PATHS.cal, { query: { date: d } }))?.result || null; T.calD = d; T.calAt = now(); }
    const rm = T.cal?.today?.regularMarket, s = Date.parse(rm?.startTime || ''), e = Date.parse(rm?.endTime || ''), t = now();
    if (!T.cal?.today) return { ok: false, why: '장 상태 모름' };
    if (T.cal.today.date && String(T.cal.today.date) !== d) return { ok: false, why: '장 달력 날짜가 다름 (미국 날짜 확인)' };
    if (!fin(s) || !fin(e)) return { ok: false, why: '오늘 휴장', closed: true };
    if (t < s) return { ok: false, why: '정규장 전', start: s, end: e };
    if (t > e - TOSS.cutoffMin * 60e3) return { ok: false, why: '접수 시간 지남 (마감 1시간 전까지)', start: s, end: e };
    return { ok: true, start: s, end: e };
  }
  async function fx() {
    if (!T.fx || now() - T.fxAt > TOSS.fxMs) { try { const r = (await get(PATHS.fx, { query: { baseCurrency: 'USD', quoteCurrency: 'KRW' } }))?.result; T.fx = num(r?.rate) > 0 ? num(r.rate) : null; } catch { T.fx = null; } T.fxAt = now(); }
    return T.fx;
  }
  const holdingsOf = j => (Array.isArray(j?.result?.items) ? j.result.items : []).filter(x => TOSS.syms.includes(x?.symbol) && x?.marketCountry !== 'KR').map(x => ({ sym: x.symbol, qty: num(x.quantity), avg: num(x.averagePurchasePrice), last: num(x.lastPrice) })).filter(x => x.qty > 0);
  async function snap() {
    const [h, bu, bk, open] = [await get(PATHS.holdings, { acct: true }), await get(PATHS.bp, { acct: true, query: { currency: 'USD' } }), await get(PATHS.bp, { acct: true, query: { currency: 'KRW' } }).catch(() => null), await get(PATHS.orders, { acct: true, query: { status: 'OPEN' } }).catch(() => null)];
    const hold = holdingsOf(h), usd = num(bu?.result?.cashBuyingPower), krw = num(bk?.result?.cashBuyingPower);
    const ownIds = new Set(Object.values(J.own).map(x => x.orderId).filter(Boolean));
    const opn = (Array.isArray(open?.result?.orders) ? open.result.orders : []).map(o => ({ own: ownIds.has(o.orderId), sym: o.symbol, side: o.side, status: o.status })).filter(o => TOSS.syms.includes(o.sym));
    let mkt; try { mkt = await market(); } catch { mkt = { ok: false, why: '장 상태 모름' }; }
    return { ok: true, at: now(), hold, usd: fin(usd) ? usd : null, krw: fin(krw) ? krw : null, fx: await fx(), open: opn, openOk: Array.isArray(open?.result?.orders), mkt: { ok: mkt.ok, why: mkt.why || '', start: mkt.start || 0, end: mkt.end || 0, closed: !!mkt.closed }, n: dayN(), acct: T.acctMask };
  }
  async function check() {
    if (!has()) return { ok: false, token: false, why: '토스 키 없음 (sudo pt-keys)' };
    try {
      await token();
      const a = await account();
      const s = await snap();
      return { ok: true, token: true, acct: { mask: a.mask, n: a.n, list: a.list }, usd: s.usd, krw: s.krw, fx: s.fx, hold: s.hold, mkt: s.mkt, n: s.n, at: now() };
    } catch (e) { T.lastErr = e.why || '오류'; return { ok: false, token: !!T.tok, why: e.why || '토스 확인 실패', code: e.code || '' }; }
  }
  // 앱이 그 장에 낼 주문 계획을 먼저 알림 (계획에 없는 주문은 거절)
  function plan(p) {
    const items = Array.isArray(p?.items) ? p.items.slice(0, 24) : [];
    let n = 0;
    for (const it of items) {
      if (!TOSS.cidRe.test(String(it?.cid || '')) || !TOSS.syms.includes(it.sym) || (it.side !== 'BUY' && it.side !== 'SELL')) continue;
      J.plans[it.cid] = { sym: it.sym, side: it.side, usd: it.usd != null ? num(it.usd) : null, qty: it.qty != null ? num(it.qty) : null, px: num(it.px), at: now() };
      n++;
    }
    save();
    return { ok: true, n };
  }
  // 주문 하나 (단단한 막기 → 멱등 키로 보냄 · 시간 초과면 같은 키로 다시 물어봄 (10분 안) · 절대 두 번 안 냄)
  async function order(o) {
    const cid = String(o?.cid || '');
    const mine = J.own[cid];
    if (mine?.orderId) return { ok: true, orderId: mine.orderId, again: true };
    if (mine) { // 지난번에 답을 못 받은 같은 번호 → 검사는 이미 통과 · 10분 안이면 같은 멱등 키로 다시 물어봄 (두 번 안 생김) · 넘었으면 토스 주문 목록에서 찾음
      if (mine.body && now() - mine.first <= TOSS.idemMs) return send(cid, mine.body);
      const f = await resolve(cid);
      if (f.state === 'placed') return { ok: true, orderId: f.orderId, again: true, found: true };
      if (f.state === 'none') return { ok: false, code: 'none', why: '토스에 그 주문이 없음 (안 들어감 · 다음에 다시)', rejected: true, hard: false };
      return { ok: false, code: 'checking', why: f.why || '토스가 받았는지 확인 중', checking: true, hard: false, retry: true };
    }
    let mkt; try { mkt = await market(); } catch { mkt = { ok: false, why: '장 상태 모름' }; }
    if (!T.acct) { try { await account(); } catch { /* 아래 막기 */ } }
    let bpUSD = NaN, sellable = NaN, total = NaN, px = NaN;
    const p = (now() - +J.plans[cid]?.at <= TOSS.planMs) ? J.plans[cid] : null;
    try {
      const s = await snap();
      bpUSD = s.usd; total = (s.usd || 0) + s.hold.reduce((a, x) => a + x.qty * (x.last || 0), 0);
      px = num(s.hold.find(x => x.sym === o.sym)?.last);
      if (!(px > 0)) { const pr = await get(PATHS.prices, { query: { symbols: o.sym } }); const r0 = (Array.isArray(pr?.result) ? pr.result : [])[0]; px = num(r0?.lastPrice); }
      if (!(px > 0)) px = num(p?.px);
      if (o.side === 'SELL') sellable = num((await get(PATHS.sellable, { acct: true, query: { symbol: o.sym } }))?.result?.sellableQuantity);
    } catch (e) { return { ok: false, code: 'snap', why: e.why || '토스 조회 실패', hard: false }; }
    const g = tossGuard(o, { plan: p, n: dayN(), bpUSD, sellable, total, px, krwPerUsd: await fx(), acct: T.acct, mkt });
    if (!g.ok) return { ok: false, code: g.code, why: g.why, hard: !['market', 'acct'].includes(g.code) };
    // 🔴 v228.177 금액 주문(명세 OrderCreateAmountBased)엔 timeInForce 칸이 없음 → 수량 주문만 DAY · 센트는 부동소수 오차로 1센트 덜 나가지 않게
    const body = { clientOrderId: cid, symbol: o.sym, side: o.side, orderType: 'MARKET', ...(o.side === 'BUY' ? { orderAmount: (Math.floor(num(o.usd) * 100 + 1e-6) / 100).toFixed(2) } : { timeInForce: 'DAY', quantity: String(f6(num(o.qty))) }) };
    J.own[cid] = { sym: o.sym, side: o.side, at: now(), first: now(), orderId: '', body }; if (J.day.d !== today()) J.day = { d: today(), n: 0 }; J.day.n++; save();
    return send(cid, body);
  }
  // 🔴 v228.177 애매한 시도(시간 초과·5xx·429·처리 중)가 한 번이라도 있었으면 뒤의 오류(401 등)를 '거절' 로 안 봄 → '확인 중' (기록 그대로 · 토스 주문 목록으로 맞춤)
  const checking = why => ({ ok: false, code: 'checking', why, checking: true, hard: false, retry: true });
  async function send(cid, body, L = J) {
    let re401 = 0;
    for (let i = 0; i < TOSS.tries; i++) {
      if (now() - L.own[cid].first > TOSS.idemMs) return checking('주문이 들어갔는지 확인 중 (10분 넘음 · 토스 주문 목록으로 맞춤)');
      try {
        const j = await raw('POST', PATHS.orders, { body, acct: true });
        const id = String(j?.result?.orderId || '');
        if (!id) { L.own[cid].amb = true; save(); return checking('주문 번호를 못 받음 (토스 주문 목록으로 맞춤)'); }
        L.own[cid].orderId = id; delete L.own[cid].body; delete L.own[cid].amb; save();
        return { ok: true, orderId: id };
      } catch (e) {
        if (e.status === 401 && re401 < 2) { re401++; dropTok(e.tok); i--; continue; } // 토큰만 새로 (시도 수 안 셈)
        // 시간 초과·5xx·429·처리 중(409 request-in-progress): 같은 clientOrderId 로 다시 물어봄 (토스가 10분 동안 같은 주문을 돌려줌 → 두 번 안 생김)
        if (e.code === 'timeout' || e.status >= 500 || e.status === 429 || e.code === 'request-in-progress') { if (!L.own[cid].amb) { L.own[cid].amb = true; save(); } await sleep(Math.min(30e3, Math.max(e.retryMs || 0, 1e3 * 2 ** i))); continue; }
        if (L.own[cid].amb) return checking(`토스가 받았는지 확인 중 (${e.why || '오류'})`);
        if (!L.own[cid].orderId) { delete L.own[cid]; L.day.n = Math.max(0, L.day.n - 1); save(); } // 토스가 거절 (안 들어감 · 애매한 시도 없음)
        return { ok: false, code: e.code || 'rejected', why: e.why || '토스가 거절', rejected: true, hard: false };
      }
    }
    return checking('토스 답이 없어 주문 결과 모름 (다음 확인 때 같은 번호로 다시 물어봄)');
  }
  // 🔴 v228.177 답을 못 받은 이 앱 주문을 토스 주문 목록(열린 것 + 오늘·어제 닫힌 것)에서 찾음 (주문 목록엔 clientOrderId 가 없어 종목·방향·금액/수량·시각으로)
  //  찾으면 'placed' (번호 기억) · 멱등 10분 + 5분이 지나도 없으면 'none' (안 들어감 · 기록 지움) · 그 밖은 'checking'
  async function listOrders(q) {
    const out = [];
    let cursor = null;
    for (let pg = 0; pg < 5; pg++) {
      const j = await get(PATHS.orders, { acct: true, query: { ...q, ...(cursor ? { cursor } : {}) } });
      const a = j?.result?.orders; if (!Array.isArray(a)) throw errOf('list', '토스 주문 목록을 못 읽음');
      out.push(...a);
      if (q.status === 'OPEN' || !j.result.hasNext || !j.result.nextCursor) break;
      cursor = String(j.result.nextCursor);
    }
    return out;
  }
  async function resolve(cid, L = J) {
    const m = L.own[cid];
    if (!m) return { state: 'none', why: '이 앱이 토스에 안 낸 주문' };
    if (m.orderId) return { state: 'placed', orderId: m.orderId };
    if (!m.body) return { state: 'checking', why: '주문 내용 기록이 없음 (토스 앱에서 확인)' };
    const b = m.body, t0 = +m.first || +m.at || 0;
    let list;
    try {
      const q = { symbol: b.symbol, from: kstDay(t0 - 864e5), to: kstDay(now() + 864e5) };
      list = [...await listOrders({ status: 'OPEN', symbol: b.symbol }), ...await listOrders({ status: 'CLOSED', ...q, limit: 100 })];
    } catch (e) { return { state: 'checking', why: `토스 주문 목록을 못 읽음 (${e.why || '오류'})` }; }
    const known = new Set(Object.values(L.own).map(x => x.orderId).filter(Boolean));
    const lo = t0 - 2 * 60e3, hi = t0 + TOSS.idemMs + 2 * 60e3;
    const same = o => o && !known.has(o.orderId) && o.symbol === b.symbol && o.side === b.side && String(o.orderType || 'MARKET') === 'MARKET' &&
      (b.orderAmount != null ? Math.abs(num(o.orderAmount) - num(b.orderAmount)) < 0.005 : Math.abs(num(o.quantity) - num(b.quantity)) < 1e-6);
    const c = list.filter(same).map(o => ({ o, at: Date.parse(o.orderedAt || '') })).filter(x => fin(x.at) && x.at >= lo && x.at <= hi).sort((x, y) => Math.abs(x.at - t0) - Math.abs(y.at - t0));
    if (c[0]) { m.orderId = String(c[0].o.orderId); delete m.body; delete m.amb; save(); return { state: 'placed', orderId: m.orderId }; }
    if (now() - t0 > TOSS.idemMs + TOSS.findMs) { delete L.own[cid]; if (L.day.d === dayKey(L, t0) && L.day.n > 0) L.day.n--; save(); return { state: 'none', why: '토스 주문 목록에 없음 (안 들어감)' }; } // 검토: 안 들어간 주문은 하루 건수에서도 뺌
    return { state: 'checking', why: '토스가 받았는지 확인 중 (조금 뒤 다시)' };
  }
  async function detail(cid, L = J) {
    cid = String(cid || '');
    if (!L.own[cid]) return { ok: false, code: 'none', none: true, why: '이 앱 주문 아님 (토스에 안 냄)' };
    if (!L.own[cid].orderId) { // 🔴 v228.177 답을 못 받은 주문 → 토스에서 찾아 맞춤
      const f = await resolve(cid, L);
      if (f.state === 'none') return { ok: false, code: 'none', none: true, why: f.why };
      if (f.state !== 'placed') return { ok: false, code: 'checking', checking: true, why: f.why };
    }
    const m = L.own[cid];
    const o = (await get(PATHS.order(m.orderId), { acct: true }))?.result;
    if (!o) return { ok: false, why: '주문 못 찾음' };
    const x = o.execution || {};
    return { ok: true, cid, sym: o.symbol, side: o.side, status: String(o.status || ''), qty: num(o.quantity), usd: num(o.orderAmount), filledQty: num(x.filledQuantity) || 0, avgPx: num(x.averageFilledPrice), filledUSD: num(x.filledAmount), comm: num(x.commission) || 0, tax: num(x.tax) || 0, filledAt: x.filledAt || '' };
  }
  // 취소는 이 앱이 만든 주문만 (clientOrderId 'pt-' 로 만든 것 · 번호는 이 장부에서)
  //  🔴 v228.177 실패 수를 셈 · 취소 뒤 열린 주문을 다시 읽어 이 앱 주문이 남았으면 성공 아님 · 답 못 받은 주문은 먼저 토스에서 찾음
  async function cancelOwn(cid = null) {
    for (const [k, v] of Object.entries(J.own)) if (!v.orderId && (!cid || k === cid)) await resolve(k);
    const ids = Object.entries(J.own).filter(([k, v]) => v.orderId && (!cid || k === cid)).map(([, v]) => v.orderId);
    const unk = Object.entries(J.own).filter(([k, v]) => !v.orderId && (!cid || k === cid)).length;
    const st1 = new Map((await listOrders({ status: 'OPEN' })).map(o => [o.orderId, String(o.status || '')]));
    let n = 0, fail = 0, fwhy = '';
    for (const id of ids) {
      if (!st1.has(id) || st1.get(id) === 'PENDING_CANCEL') continue;
      try { await raw('POST', PATHS.cancel(id), { acct: true, body: {} }); n++; } catch (e) { fail++; fwhy = e.why || e.code || '오류'; log('토스 취소 실패 ' + (e.code || '')); }
    }
    const st2 = new Map((await listOrders({ status: 'OPEN' })).map(o => [o.orderId, String(o.status || '')]));
    const left = ids.filter(id => st2.has(id) && st2.get(id) !== 'PENDING_CANCEL').length, wait = ids.filter(id => st2.get(id) === 'PENDING_CANCEL').length;
    const ok = fail === 0 && left === 0 && unk === 0;
    const why = ok ? '' : fail ? `취소 실패 ${fail}건 (${String(fwhy).slice(0, 40)})` : left ? `토스에 이 앱 열린 주문 ${left}건이 남음` : `들어갔는지 확인 중인 주문 ${unk}건`;
    return { ok, n, fail, left, wait, unk, why };
  }
  // 🔴 v228.177 입금·배당·환전 거래내역 (읽기만 · 결제일 KST · 달러·원화 금액만 · 계좌 번호 등은 안 줌)
  async function tx(q = {}) {
    const dre = /^\d{4}-\d{2}-\d{2}$/, from = dre.test(String(q?.from || '')) ? q.from : kstDay(now() - 30 * 864e5), to = dre.test(String(q?.to || '')) ? q.to : kstDay(now() + 864e5);
    const out = []; let cursor = null;
    for (let pg = 0; pg < 5; pg++) {
      const j = await get(PATHS.tx, { acct: true, query: { transactionTypes: 'DEPOSIT,DIVIDEND,EXCHANGE_IN,EXCHANGE_OUT', from, to, limit: 100, ...(cursor ? { cursor } : {}) } });
      const a = j?.result?.transactions; if (!Array.isArray(a)) throw errOf('tx', '토스 거래내역을 못 읽음');
      for (const x of a) if (x && ['USD', 'KRW'].includes(x.currency)) out.push({ type: String(x.transactionType || ''), cur: x.currency, amt: num(x.amount), net: num(x.netAmount), d: String(x.settlementDate || ''), at: Date.parse(x.transactionTime || '') || 0, settled: !!x.settled, cancel: !!x.isCancellation, sym: TOSS.syms.includes(x.symbol) ? x.symbol : '' });
      if (!j.result.hasNext || !j.result.nextCursor) break;
      cursor = String(j.result.nextCursor);
    }
    return { ok: true, from, to, list: out.slice(0, 500) };
  }
  // ═══ 🇰🇷 v228.183 국내 3칸 (원화 · 정수 주 · 시장가 수량) · 장부 J.kr · 미국 것과 안 섞음 ═══
  // 국내 장 (토스 장 운영 정보 · 통합 KRX+NXT · KST): 한국 날짜를 꼭 붙여 물어봄 · 휴장이면 integrated null
  async function krMarket() {
    const d = kstDay(now());
    if (!T.kcal || T.kcalD !== d || now() - T.kcalAt > TOSS.calMs) {
      // 10분마다 다시 읽다가 한 번 실패해도, 오늘 이미 읽은 달력이 있으면 그걸로 계속 (15:20 매도가 '장 상태 모름' 으로 막히지 않게) · 1분 뒤 다시 읽음
      const good = T.kcalD === d && T.kcal?.today && String(T.kcal.today.date || d) === d ? T.kcal : null;
      let c = null, err = null;
      try { c = (await get(PATHS.calKR, { query: { date: d } }))?.result || null; } catch (e) { err = e; }
      if (good && !(c?.today && String(c.today.date || d) === d)) { T.kcalAt = now() - TOSS.calMs + 60e3; }
      else { if (err) throw err; T.kcal = c; T.kcalD = d; T.kcalAt = now(); }
    }
    const td = T.kcal?.today;
    if (!td) return { ok: false, why: '국내 장 상태 모름', d };
    if (td.date && String(td.date) !== d) return { ok: false, why: '국내 장 달력 날짜가 다름', d };
    const rm = td.integrated?.regularMarket, s = Date.parse(rm?.startTime || ''), e = Date.parse(rm?.endTime || ''), t = now();
    if (!fin(s) || !fin(e)) return { ok: false, why: '오늘 국내 휴장', closed: true, open: false, d };
    if (t < s) return { ok: false, why: '국내 정규장 전', open: true, start: s, end: e, d };
    if (t >= e) return { ok: false, why: '국내 정규장 끝', open: true, start: s, end: e, d };
    return { ok: true, open: true, start: s, end: e, d };
  }
  const krSym = x => TOSS_KR.syms.includes(String(x || '')) || TOSS_KR.old.includes(String(x || ''));
  const krHold = j => (Array.isArray(j?.result?.items) ? j.result.items : []).filter(x => x?.marketCountry === 'KR' && krSym(x?.symbol)).map(x => ({ sym: x.symbol, qty: num(x.quantity), avg: num(x.averagePurchasePrice), last: num(x.lastPrice) })).filter(x => x.qty > 0);
  async function krSnap() {
    const h = await get(PATHS.holdings, { acct: true }), b = await get(PATHS.bp, { acct: true, query: { currency: 'KRW' } });
    const krw = num(b?.result?.cashBuyingPower);
    let mkt; try { mkt = await krMarket(); } catch { mkt = { ok: false, why: '국내 장 상태 모름' }; }
    return { ok: true, at: now(), hold: krHold(h), krw: fin(krw) ? krw : null, mkt: { ok: !!mkt.ok, open: !!mkt.open, closed: !!mkt.closed, why: mkt.why || '', start: mkt.start || 0, end: mkt.end || 0, d: mkt.d || kstDay(now()) }, n: krDayN(), acct: T.acctMask,
      own: Object.entries(J.kr.own).filter(([, v]) => kstDay(+v.first || +v.at || 0) === kstDay(now())).slice(-40).map(([cid, v]) => ({ cid, sym: v.sym, side: v.side, at: +v.first || +v.at || 0 })) }; // 오늘 이 앱 국내 주문 번호 (앱 장부가 사본으로 되돌아갔을 때 되찾기용 · 번호·종목·방향만)
  }
  async function krCandles(q) {
    const sym = String(q?.sym || ''); if (!krSym(sym)) throw errOf('symbol', '국내 허용 종목 아님');
    const j = await get(PATHS.candles, { query: { symbol: sym, interval: '1d', count: Math.min(200, Math.max(25, +q?.count || 60)), adjusted: 'true' } });
    const a = Array.isArray(j?.result?.candles) ? j.result.candles : [];
    const bars = a.map(x => ({ d: String(x?.timestamp || '').slice(0, 10), o: num(x?.openPrice), h: num(x?.highPrice), l: num(x?.lowPrice), c: num(x?.closePrice) }))
      .filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x.d) && x.o > 0 && x.h > 0 && x.l > 0 && x.c > 0).sort((x, y) => (x.d < y.d ? -1 : x.d > y.d ? 1 : 0));
    return { ok: true, sym, bars: bars.filter((x, i) => i === 0 || x.d !== bars[i - 1].d) };
  }
  async function krPrices(q) {
    const syms = (Array.isArray(q?.syms) ? q.syms : TOSS_KR.syms).map(String).filter(krSym);
    if (!syms.length) return { ok: true, px: {} };
    const j = await get(PATHS.prices, { query: { symbols: syms.join(',') } });
    const px = {}; for (const r of Array.isArray(j?.result) ? j.result : []) if (krSym(r?.symbol) && num(r?.lastPrice) > 0 && (r.currency == null || r.currency === 'KRW')) px[r.symbol] = num(r.lastPrice);
    return { ok: true, px, at: now() };
  }
  // 국내 주문 하나 (단단한 막기 → 멱등 키로 보냄 · 시간 초과면 같은 키로 다시 물어봄 · 두 번 안 냄) · 시장가 · 정수 수량 · DAY
  async function krOrder(o) {
    const cid = String(o?.cid || ''), L = J.kr;
    const mine = L.own[cid];
    if (mine?.orderId) return { ok: true, orderId: mine.orderId, again: true };
    if (mine) {
      if (mine.body && now() - mine.first <= TOSS.idemMs) return send(cid, mine.body, L);
      const f = await resolve(cid, L);
      if (f.state === 'placed') return { ok: true, orderId: f.orderId, again: true, found: true };
      if (f.state === 'none') return { ok: false, code: 'none', why: '토스에 그 주문이 없음 (안 들어감)', rejected: true, hard: false };
      return { ok: false, code: 'checking', why: f.why || '토스가 받았는지 확인 중', checking: true, hard: false, retry: true };
    }
    let mkt; try { mkt = await krMarket(); } catch { mkt = { ok: false, why: '국내 장 상태 모름' }; }
    if (!T.acct) { try { await account(); } catch { /* 아래 막기 */ } }
    let bpKRW = NaN, sellable = NaN, px = NaN;
    try {
      if (krSym(o?.sym)) {
        px = num((await krPrices({ syms: [o.sym] })).px[o.sym]);
        if (o.side === 'BUY') bpKRW = num((await get(PATHS.bp, { acct: true, query: { currency: 'KRW' } }))?.result?.cashBuyingPower);
        else sellable = num((await get(PATHS.sellable, { acct: true, query: { symbol: o.sym } }))?.result?.sellableQuantity);
      }
    } catch (e) { return { ok: false, code: 'snap', why: e.why || '토스 조회 실패', hard: false }; }
    const g = tossGuardKR(o, { acct: T.acct, mkt, n: krDayN(), bpKRW, sellable, px });
    if (!g.ok) return { ok: false, code: g.code, why: g.why, hard: !['market', 'acct'].includes(g.code), ...(g.code === 'sellable' && fin(sellable) ? { sellable } : {}) }; // 팔 수 있는 수량을 알려 줌 (앱이 장부를 토스 보유에 맞춤)
    const body = { clientOrderId: cid, symbol: String(o.sym), side: o.side, orderType: 'MARKET', timeInForce: 'DAY', quantity: String(num(o.qty)) };
    const d = kstDay(now());
    L.own[cid] = { sym: body.symbol, side: o.side, at: now(), first: now(), orderId: '', body }; if (L.day.d !== d) L.day = { d, n: 0 }; L.day.n++; save();
    return send(cid, body, L);
  }
  // ═══ 📈 v228.184 유진 주식 두뇌 (데이터만 · GET 만 · 계좌 머리글 없음 · 다시 시도 없음 (401 만 토큰 새로 한 번)) ═══
  //  401: 같은 토큰 하나를 버리고 한 번만 다시 (10분에 한 번까지 · 미국·국내 길 토큰을 자꾸 바꾸지 않게) · 새 토큰으로도 401 → 그 길은 권한 없음으로 보고 30분 쉼 (토큰 안 버림)
  const yjDeny = new Map(); let yjDropAt = -Infinity;
  const yjKey = p => (YJ.warnRe.test(p) ? '/api/v1/stocks/*/warnings' : p);
  async function yjGet(path, query) {
    if (!yjPathOk(path)) throw errOf('path', '유진 길 아님');
    const k = yjKey(path), dn = yjDeny.get(k) || 0;
    if (dn > now()) throw errOf('auth', '토스 401 이 길 권한 없음 (유진 30분 쉼)', { status: 0 });
    try { return await raw('GET', path, { query, lo: true }); } catch (e) {
      if (e.status !== 401) throw e;
      if (now() - yjDropAt < YJ.dropGapMs) { yjDeny.set(k, now() + YJ.denyMs); throw errOf('auth', '토스 401 (유진: 토큰 다시 받기는 10분에 한 번 · 이 길 30분 쉼)', { status: 401 }); }
      yjDropAt = now(); dropTok(e.tok);
      try { return await raw('GET', path, { query, lo: true, retry: true }); } catch (e2) {
        if (e2.status === 401) yjDeny.set(k, now() + YJ.denyMs);
        throw e2;
      }
    }
  }
  const ms = x => { const t = Date.parse(String(x ?? '')); return fin(t) ? t : null; };
  const nn = x => { const n = num(x); return fin(n) ? n : null; };
  const cur = x => (x === 'KRW' || x === 'USD' ? x : null);
  const mcOf = x => (x === 'KR' || x === 'US' ? x : '');
  const symsOf = (a, max = 200) => [...new Set((Array.isArray(a) ? a : []).map(x => yjSym(x)).filter(Boolean))].slice(0, max);
  const needSym = x => { const s = yjSym(x); if (!s) throw errOf('symbol', '유진 종목 이름 이상 (또는 주식팀 종목)'); return s; };
  const sess = x => { const a = ms(x?.startTime), b = ms(x?.endTime); return a != null && b != null && b > a ? { s: a, e: b } : null; };
  const yj = {
    async yjCalendar(q) {
      const mc = mcOf(q?.mc); if (!mc) throw errOf('market', '시장 이름 이상');
      const d = /^\d{4}-\d{2}-\d{2}$/.test(String(q?.date || '')) ? q.date : (mc === 'KR' ? kstDay(now()) : etDay(now()));
      const r = (await yjGet(mc === 'KR' ? PATHS.calKR : PATHS.cal, { date: d }))?.result;
      const day = x => (!x || typeof x !== 'object' ? null : mc === 'KR'
        ? { date: String(x.date || '').slice(0, 10), pre: sess(x.integrated?.preMarket), reg: sess(x.integrated?.regularMarket), post: sess(x.integrated?.afterMarket), closeAuc: ms(x.integrated?.regularMarket?.singlePriceAuctionStartTime) }
        : { date: String(x.date || '').slice(0, 10), day: sess(x.dayMarket), pre: sess(x.preMarket), reg: sess(x.regularMarket), post: sess(x.afterMarket) });
      return { ok: true, mc, q: d, today: day(r?.today), prev: day(r?.previousBusinessDay), next: day(r?.nextBusinessDay), rx: now() };
    },
    async yjMaster(q) {
      const m = String(q?.market || ''); if (![...YJ.venues.KR, ...YJ.venues.US].includes(m)) throw errOf('market', '시장 이름 이상');
      const mc = YJ.venues.KR.includes(m) ? 'KR' : 'US';
      const a = (await yjGet('/api/v1/stocks/all', { market: m, status: 'ACTIVE', securityType: 'STOCK', commonShare: 'true' }))?.result;
      if (!Array.isArray(a)) throw errOf('shape', '토스 종목 목록 모양 이상');
      const list = [];
      for (const x of a) { const sym = yjSym(x?.symbol, mc); if (sym && x?.securityType === 'STOCK' && x?.isCommonShare === true) list.push({ s: sym, n: String(x.name || '').slice(0, 40) }); if (list.length >= YJ.masterMax) break; }
      return { ok: true, market: m, mc, n: a.length, list, rx: now() };
    },
    async yjStocks(q) {
      const syms = symsOf(q?.syms); if (!syms.length) return { ok: true, list: [], rx: now() };
      const a = (await yjGet('/api/v1/stocks', { symbols: syms.join(',') }))?.result;
      const list = (Array.isArray(a) ? a : []).filter(x => syms.includes(String(x?.symbol || '').toUpperCase())).map(x => {
        const k = x.koreanMarketDetail && typeof x.koreanMarketDetail === 'object' ? x.koreanMarketDetail : null;
        return { sym: String(x.symbol).toUpperCase(), name: String(x.name || '').slice(0, 40), mkt: String(x.market || '').slice(0, 8), type: String(x.securityType || '').slice(0, 24), common: x.isCommonShare === true, status: String(x.status || '').slice(0, 12), cur: cur(x.currency), lev: x.leverageFactor == null ? null : String(x.leverageFactor).slice(0, 12),
          kr: k ? { liq: k.liquidationTrading === true, nxt: k.nxtSupported === true, krxSusp: k.krxTradingSuspended === true, nxtSusp: k.nxtTradingSuspended === true } : null };
      });
      return { ok: true, list, rx: now() };
    },
    async yjWarnings(q) {
      const sym = needSym(q?.sym);
      const a = (await yjGet(`/api/v1/stocks/${encodeURIComponent(sym)}/warnings`))?.result;
      if (!Array.isArray(a)) throw errOf('shape', '토스 유의사항 모양 이상');
      return { ok: true, sym, list: a.slice(0, 20).map(x => ({ type: String(x?.warningType || '').slice(0, 30), ex: x?.exchange == null ? null : String(x.exchange).slice(0, 10), s: x?.startDate ? String(x.startDate).slice(0, 10) : null, e: x?.endDate ? String(x.endDate).slice(0, 10) : null })), rx: now() };
    },
    async yjRankings(q) {
      const mc = mcOf(q?.mc); if (!mc) throw errOf('market', '시장 이름 이상');
      const r = (await yjGet('/api/v1/rankings', { type: 'MARKET_TRADING_AMOUNT', marketCountry: mc, duration: 'realtime', excludeInvestmentCaution: 'true', count: Math.min(100, Math.max(1, Math.round(+q?.count || 60))) }))?.result;
      const a = Array.isArray(r?.rankings) ? r.rankings : [];
      return { ok: true, mc, rankedAt: ms(r?.rankedAt), list: a.slice(0, 100).map(x => ({ rank: Math.round(num(x?.rank)) || 0, sym: yjSym(x?.symbol, mc), cur: cur(x?.currency), px: nn(x?.price?.lastPrice), amt: nn(x?.tradingAmount), vol: nn(x?.tradingVolume) })).filter(x => x.sym), rx: now() };
    },
    async yjPrices(q) {
      const syms = symsOf(q?.syms); if (!syms.length) return { ok: true, list: [], rx: now() };
      const a = (await yjGet('/api/v1/prices', { symbols: syms.join(',') }))?.result;
      return { ok: true, list: (Array.isArray(a) ? a : []).filter(x => syms.includes(String(x?.symbol || '').toUpperCase())).map(x => ({ sym: String(x.symbol).toUpperCase(), ts: ms(x.timestamp), px: nn(x.lastPrice), cur: cur(x.currency) })), rx: now() };
    },
    async yjCandles1m(q) {
      const px = String(q?.sym ?? '').trim().toUpperCase(), sym = YJ.proxy.includes(px) ? px : needSym(q?.sym), before = /^[0-9T:+\-.Z]{10,40}$/.test(String(q?.before || '')) ? String(q.before) : null;
      const r = (await yjGet(PATHS.candles, { symbol: sym, interval: '1m', count: Math.min(200, Math.max(1, Math.round(+q?.count || 30))), ...(before ? { before } : {}) }))?.result;
      if (!Array.isArray(r?.candles)) throw errOf('shape', '토스 분봉 모양 이상');
      return { ok: true, sym, cur: cur(r.candles[0]?.currency), bars: r.candles.slice(0, 200).map(x => [ms(x?.timestamp), nn(x?.openPrice), nn(x?.highPrice), nn(x?.lowPrice), nn(x?.closePrice), nn(x?.volume)]), next: r.nextBefore ? String(r.nextBefore).slice(0, 40) : null, rx: now() };
    },
    // 📒 v228.190 일봉 (읽기만 · 같은 공식 길 interval=1d · 수정 주가) · 지수 ETF 는 시장 필터용으로만
    async yjCandles1d(q) {
      const px = String(q?.sym ?? '').trim().toUpperCase(), sym = YJ.proxy.includes(px) ? px : needSym(q?.sym);
      const r = (await yjGet(PATHS.candles, { symbol: sym, interval: '1d', count: Math.min(200, Math.max(1, Math.round(+q?.count || 100))), adjusted: 'true' }))?.result;
      if (!Array.isArray(r?.candles)) throw errOf('shape', '토스 일봉 모양 이상');
      const m = new Map(); for (const x of r.candles.slice(0, 200)) m.set(String(x?.timestamp || '').slice(0, 10), [String(x?.timestamp || '').slice(0, 10), nn(x?.openPrice), nn(x?.highPrice), nn(x?.lowPrice), nn(x?.closePrice), nn(x?.volume)]);
      return { ok: true, sym, cur: cur(r.candles[0]?.currency), bars: [...m.values()].sort((a, b) => (a[0] < b[0] ? -1 : 1)), rx: now() };
    },
    async yjOrderbook(q) {
      const sym = needSym(q?.sym), r = (await yjGet('/api/v1/orderbook', { symbol: sym }))?.result;
      const side = a => (Array.isArray(a) ? a.slice(0, 10).map(x => [nn(x?.price), nn(x?.volume)]) : []);
      return { ok: true, sym, ts: ms(r?.timestamp), cur: cur(r?.currency), asks: side(r?.asks), bids: side(r?.bids), rx: now() };
    },
    async yjTrades(q) {
      const sym = needSym(q?.sym), a = (await yjGet('/api/v1/trades', { symbol: sym, count: Math.min(50, Math.max(1, Math.round(+q?.count || 10))) }))?.result;
      return { ok: true, sym, list: (Array.isArray(a) ? a : []).slice(0, 50).map(x => ({ ts: ms(x?.timestamp), px: nn(x?.price), v: nn(x?.volume), cur: cur(x?.currency) })), rx: now() };
    },
    async yjLimits(q) {
      const sym = needSym(q?.sym), r = (await yjGet('/api/v1/price-limits', { symbol: sym }))?.result;
      return { ok: true, sym, ts: ms(r?.timestamp), up: nn(r?.upperLimitPrice), lo: nn(r?.lowerLimitPrice), cur: cur(r?.currency), rx: now() };
    },
    yjBudget: () => ({ ok: true, g: B.snapshot(), rx: now() }),
  };
  async function yjOp(name, arg) {
    try { return await yj[name](arg); } catch (e) { return { ok: false, code: String(e.code || 'err').slice(0, 40), why: String(e.why || '토스 오류').slice(0, 80), ...(e.code === 'rate' || e.status === 429 ? { rate: true, retryMs: Math.max(250, Math.min(120e3, +e.retryMs || 1000)) } : {}), rx: now() }; }
  }
  const candles = q => get(PATHS.candles, { query: { symbol: TOSS.syms.includes(q?.sym) || ['SPY', 'QQQ'].includes(q?.sym) ? q.sym : 'SPXL', interval: '1d', count: 200, adjusted: 'true', ...(q?.before ? { before: String(q.before).slice(0, 40) } : {}) } });
  async function op(name, arg) {
    if (YJ_OPS.includes(name)) return yjOp(name, arg); // 📈 유진 (조회만 · 오류는 유진 답에만 · T.lastErr 안 건드림)
    try {
      switch (name) {
        case 'status': return { ok: true, key: has(), token: !!T.tok, acct: T.acctMask, n: dayN(), err: T.lastErr, okAt: T.okAt, errAt: T.errAt };
        case 'check': return await check();
        case 'snap': return await snap();
        case 'candles': return { ok: true, j: await candles(arg) };
        case 'plan': return plan(arg);
        case 'order': return await order(arg);
        case 'get': return await detail(arg?.cid);
        case 'resolve': { const f = await resolve(String(arg?.cid || '')); return { ok: true, state: f.state, why: f.why || '' }; }
        case 'tx': return await tx(arg);
        case 'sellable': return { ok: true, qty: num((await get(PATHS.sellable, { acct: true, query: { symbol: TOSS.syms.includes(arg?.sym) ? arg.sym : 'VOO' } }))?.result?.sellableQuantity) };
        case 'cancelOwn': return await cancelOwn(arg?.cid || null);
        case 'krSnap': return await krSnap();
        case 'krCandles': return await krCandles(arg);
        case 'krPrices': return await krPrices(arg);
        case 'krOrder': return await krOrder(arg);
        case 'krGet': { const r = await detail(arg?.cid, J.kr); return r.ok ? { ...r, krw: r.filledUSD, filledUSD: undefined, usd: undefined } : r; }
        default: return { ok: false, why: '없는 일' };
      }
    } catch (e) { T.lastErr = e.why || '오류'; return { ok: false, code: e.code || 'err', why: e.why || '토스 오류' }; }
  }
  return { op, budget: B, check, snap, plan, order, detail, resolve, cancelOwn, tx, market, token, account, krMarket, krSnap, krCandles, krPrices, krOrder, info: () => ({ acct: T.acctMask, n: dayN(), own: Object.keys(J.own).length, krN: krDayN(), krOwn: Object.keys(J.kr.own).length, okAt: T.okAt, errAt: T.errAt }) };
}
