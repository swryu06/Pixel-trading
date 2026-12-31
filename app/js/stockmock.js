// 📈 v228.172 주식 모의매매 시작 (야후 일봉 · 전략 S2 200일선 · 토스 키 들어오면 토스 시세로 자동 전환 시도)
// 📈 v228.173 v1.0 최종안: 장부 v2 (금고 VOO 30 · 본진 SPXL/TQQQ 50 · 스윙 NVDL 20) + 매달 적립 + 🔒 수익 확정 → 아래 '═══ v1.0' 부분 · 예전 S2 함수(mockStep 등)는 옮기기·시험용으로 남김
//  모의만: 실전 주문 길 없음 (stockcore STOCK_MODE 'mock' · LIVE_ALLOWED false 그대로) · 토스·야후에는 조회(GET)만
//  S2 (검증한 bt.py 그대로): SPXL 조정 종가 > 200일 단순 이동평균(조정 종가) 이면 보유 · 아니면 현금 (같으면 현금)
//   신호는 그날 정규장 종가로 판단 → 다음 정규장 시가에 모의 체결 (stockCost 수수료·미끄러짐)
//  시계: 정규장 마감 + 20분에 일봉 받아 판단 · 다음 개장 + 5분에 그날 시가로 체결 (휴장일·조기 마감·서머타임은 stockcore 장 시간)
//  다시 켜면: 받은 일봉 역사로 밀린 판단·체결을 그때 값으로 차례로 (날짜마다 한 번만 · 같은 체결 두 번 없음)
//  한 곳만 씀: main.js 가 넘긴 writer() 가 참인 기계만 (코인 텔레그램과 같은 규칙: 서버 모드면 서버 · 아니면 폰) · 나머지는 보기만
//  토스 키 값은 앱에 없음 (서버 상태의 참·거짓만) · 기록(stockLog)엔 비밀 없음 · 오류는 코인 매매로 안 던짐 (stkSandbox)
import { usDay, usDaySessions, nextUsOpenDay, etDate, kstMdHm, stockCost, stockLogPush, LOG_KEY, STOCK_MODE, LIVE_ALLOWED } from './stockcore.js';
import { stkSandbox, stkProofJudge, STK_PROOF, stkSplitGuess, splitLabel, stkCacheRegister } from './stockguard.js';
import { kstDate, kstHm } from './stockcore.js';
import { bcStock, bcStockLine, bcKrw } from './blockfmt.js'; // 🚧 v228.223
import { aiCfg, aiSumDue, aiSummaryText, aiLimitLine, AI_HARD_LINE, AI_BY } from './stockinspect.js';
import { LIVE_KEY, liveCfg, liveGate, liveAdopt, liveRun, liveOff, liveLines, adoptFresh, liveSick, msgGate, taxAdd, taxLine } from './stocklive.js';
import { gateMsg, slLedger, slCheck, slNeed, mkOut } from './stocklivectl.js'; // 🔴 v228.176 켜는 길 단계 알림 · 폰 카드는 서버 상태
import { stkVisitText, sellPlanSec } from './stkvisit.js';
import { makeStockKr, krCardSec, krMode, KR as KR_CFG, KR_OLD, KR_TAG_KO } from './stockkr.js'; // 🇰🇷 v228.183 국내 3칸 (50:30:20 · 실전/그림자 · 미국 장부와 따로)

export const MOCK_KEY = 'stockMock';
export const MOCK_CAP_DEF = 10000;
export const MOCK_T = Object.freeze({ afterCloseMin: 20, afterOpenMin: 5, tickMs: 60e3, minGapMs: 5 * 60e3, errMaxMs: 30 * 60e3, staleH: 12, timeoutMs: 12e3, tossProbeMs: 6 * 3600e3, keepTrades: 200, keepEq: 400 });
// 전달 서버 길 (relay/Caddyfile): 야후 /yahoo/chart/{SYM} (일봉 2년) · /yahoo/intra/{SYM} (오늘 5분봉) · 종목은 이 목록만
//  📈 v228.173 v1.0: VOO SPXL TQQQ NVDL TSLL + 기준선 SPY QQQ (인버스 SPXS·SPXU·SQQQ · 안 쓰는 UPRO 뺌)
export const YH_SYMS = Object.freeze(['VOO', 'SPXL', 'TQQQ', 'NVDL', 'TSLL', 'SPY', 'QQQ']);
export const YH_PATH = Object.freeze({ chart: s => `/yahoo/chart/${s}`, intra: s => `/yahoo/intra/${s}` });
// 토스증권 Open API (공식 명세 openapi.tossinvest.com/openapi-docs/latest/openapi.json · 1.2.32 에서 확인한 조회 길)
//  GET /api/v1/candles?symbol=&interval=1d&count=(≤200)&before=  → result.candles[{timestamp, openPrice, highPrice, lowPrice, closePrice, volume}] (최신 먼저) · result.nextBefore
//  인증: Authorization: Bearer (POST /oauth2/token 으로 받은 토큰) — 앱은 키·토큰을 절대 안 보냄 (전달 서버 /toss/* 는 폰의 Authorization 을 버림 · 서버가 넣어야 함)
//  → 서버가 토큰을 넣기 전엔 토스 조회가 실패(401 등)하고, 그러면 늘 야후로 (확인 필요)
export const TOSS_CANDLES = '/toss/api/v1/candles';
export const SRC_KO = Object.freeze({ yahoo: '야후', toss: '토스' });
export const TOSS_NOTE = Object.freeze({ nokey: '토스 키 없음 → 야후', check: '토스 시세 못 받음 → 야후 대신 사용', ok: '토스 시세 사용', diff: '토스 시세 사용 (야후와 다름 · 토스 기준)' });

const fin = x => typeof x === 'number' && Number.isFinite(x);
const r2 = x => Math.round(x * 100) / 100;
const r4 = x => Math.round(x * 1e4) / 1e4;
const r6 = x => Math.round(x * 1e6) / 1e6;
const usd = x => `$${Math.round(+x || 0).toLocaleString('en-US')}`;
const pct = (x, d = 1) => (fin(x) ? `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(d)}%` : '—');

// ── 📚 전략 목록 (나중에 다른 전략(하이브리드 등)을 같은 모양으로 더함)
//  decide(bars, i, p) → { hold, close, sma, distPct } | null (자료 모자람)
export const STK_STRATS = Object.freeze({
  s2: Object.freeze({
    id: 's2', name: 'S2(200일선)', sym: 'SPXL', params: Object.freeze({ sma: 200, src: 'adjclose', cmp: 'gt' }),
    decide(bars, i, p = this.params) {
      const n = p.sma; if (!Array.isArray(bars) || i < n - 1 || i >= bars.length) return null;
      let s = 0;
      for (let k = i - n + 1; k <= i; k++) { const v = +bars[k].ac; if (!(v > 0)) return null; s += v; }
      const sma = s / n, close = +bars[i].ac;
      return { hold: close > sma, close: r6(close), sma: r6(sma), distPct: r4((close / sma - 1) * 100) }; // 같으면 현금 (bt.py: c > s200)
    },
  }),
});
// 전략 지문: 전략 이름 + 숫자 (바뀌면 증명은 처음부터 · STK_PROOF 와 같은 규칙)
export function stratVersion(id = 's2', S = STK_STRATS) {
  const s = S[id]; if (!s) return '';
  const txt = JSON.stringify([s.id, s.sym, Object.keys(s.params).sort().map(k => [k, s.params[k]])]);
  let h = 0x811c9dc5;
  for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return `${s.id}-${h.toString(16).padStart(8, '0')}`;
}
export const proofParams = ver => ({ ...STK_PROOF, strategy: String(ver || '') });

// ── 🕒 시계 (뉴욕 날짜 'YYYY-MM-DD')
export const decideAt = d => { const s = usDaySessions(d); return s ? s.close + MOCK_T.afterCloseMin * 60e3 : null; };
export const fillAt = d => { const s = usDaySessions(d); return s ? s.open + MOCK_T.afterOpenMin * 60e3 : null; };
const prevDay = d => { const [y, m, dd] = d.split('-').map(Number), t = new Date(Date.UTC(y, m - 1, dd - 1)); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`; };
// 판단 시각(마감 + 20분)이 지난 마지막 장 날
export function lastDecided(now) {
  let d = etDate(now);
  for (let i = 0; i < 20; i++, d = prevDay(d)) { if (usDay(d).open && decideAt(d) <= now) return d; }
  return null;
}
// 다음 판단 시각 (지금 뒤)
export function nextDecideAt(now) {
  let d = etDate(now);
  if (!(usDay(d).open && decideAt(d) > now)) d = nextUsOpenDay(d);
  return d ? decideAt(d) : null;
}
// 지금 뒤 첫 체결 날 (개장 + 5분이 아직 안 지난 첫 장 날) · 처음 시작·다시 시작·전부 현금 때 (지난 시가로 소급하지 않음)
export function firstFillDay(now) {
  const d = etDate(now);
  if (usDay(d).open && fillAt(d) > now) return d;
  return nextUsOpenDay(d);
}
// 일봉이 확정됐나 (그날 판단 시각이 지남)
export const barFinal = (d, now) => { const t = decideAt(d); return t != null && t <= now; };

// ── 📥 시세 모양 맞추기
// 야후 v8 chart → [{d, t, o, h, l, c, ac, v}] (뉴욕 장 날만 · 날짜 겹치면 뒤 것 · 시간순)
export function yhBars(j) {
  const r = j?.chart?.result?.[0], ts = r?.timestamp, q = r?.indicators?.quote?.[0];
  if (!Array.isArray(ts) || !q) return [];
  const ac = r.indicators?.adjclose?.[0]?.adjclose, m = new Map();
  ts.forEach((t, i) => {
    const o = +q.open?.[i], c = +q.close?.[i], a = +ac?.[i];
    if (!(o > 0 && c > 0) || !fin(+t)) return;
    const d = etDate(t * 1000); if (!usDay(d).open) return;
    m.set(d, { d, t: t * 1000, o: r6(o), h: r6(+q.high?.[i] || Math.max(o, c)), l: r6(+q.low?.[i] || Math.min(o, c)), c: r6(c), ac: r6(a > 0 ? a : c), v: +q.volume?.[i] || 0 });
  });
  return [...m.values()].sort((a, b) => (a.d < b.d ? -1 : 1));
}
// 야후 5분봉 (오늘) → { d, open(첫 정규장 봉 시가), px(마지막 값), t }
export function yhIntra(j) {
  const r = j?.chart?.result?.[0], ts = r?.timestamp, q = r?.indicators?.quote?.[0];
  if (!Array.isArray(ts) || !q || !ts.length) return null;
  let open = null, px = null, t = 0, d = '';
  for (let i = 0; i < ts.length; i++) {
    const ms = ts[i] * 1000, dd = etDate(ms), s = usDaySessions(dd); if (!s || ms < s.open || ms >= s.close) continue;
    const o = +q.open?.[i], c = +q.close?.[i];
    if (open == null && o > 0) { open = o; d = dd; }
    if (c > 0 && dd === d) { px = c; t = ms; }
  }
  return open > 0 ? { d, open: r6(open), px: px > 0 ? r6(px) : r6(open), t } : null;
}
// 토스 캔들 (최신 먼저 · 여러 쪽) → 같은 모양 · 날짜는 그 시각 글의 앞 10글자 (뉴욕 장 날이 아니면 버림 → 맞는지 probe 가 야후와 비교)
export function tossBars(pages, mode = 'et') {
  const m = new Map();
  for (const pg of Array.isArray(pages) ? pages : [pages]) {
    const cs = pg?.result?.candles; if (!Array.isArray(cs)) continue;
    for (const x of cs) {
      const d = tossDay(x?.timestamp, mode), o = +x?.openPrice, c = +x?.closePrice;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !(o > 0 && c > 0) || !usDay(d).open) continue;
      m.set(d, { d, t: Date.parse(x.timestamp) || 0, o: r6(o), h: r6(+x.highPrice || Math.max(o, c)), l: r6(+x.lowPrice || Math.min(o, c)), c: r6(c), ac: r6(c), v: +x.volume || 0 });
    }
  }
  return [...m.values()].sort((a, b) => (a.d < b.d ? -1 : 1));
}
// 🐞 v228.172 검토 토스 캔들 시각 → 뉴욕 장 날 (명세에 날짜 뜻이 없어 두 가지 읽기 · probe 가 야후와 맞는 쪽만 씀)
//  'et': 시각·시간대가 붙어 있으면 그 순간의 뉴욕 날짜 (한국 시각 글이면 앞 10글자가 하루 밀림) · 'slice': 앞 10글자 그대로
export const TOSS_DAY_MODES = Object.freeze(['et', 'slice']);
export function tossDay(ts, mode = 'et') {
  const s = String(ts || '');
  if (mode === 'et' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/.test(s)) { const ms = Date.parse(s); if (fin(ms)) return etDate(ms); }
  return s.slice(0, 10);
}
// 토스가 야후와 맞나: 겹치는 마지막 10날의 시가·종가가 모두 0.5% 안 (하루 밀린 날짜면 여기서 걸림 → 야후) · 200개 넘게 있어야
export function tossAgrees(tb, yb, { n = 10, tolPct = 0.5 } = {}) {
  if (!Array.isArray(tb) || tb.length < 201 || !Array.isArray(yb) || !yb.length) return false;
  const y = new Map(yb.map(b => [b.d, b])), both = tb.filter(b => y.has(b.d)).slice(-n);
  if (both.length < n) return false;
  const near = (a, b) => b > 0 && Math.abs(a / b - 1) * 100 <= tolPct;
  return both.every(b => { const q = y.get(b.d), k = q.ac > 0 && q.c > 0 ? q.ac / q.c : 1; return (near(b.c, q.c) || near(b.c, q.ac)) && (near(b.o, q.o) || near(b.o, q.o * k)); });
}

// ── 🧮 한 걸음 (순수 · 저장 안 함): st(저장된 장부) + 일봉 + 지금 → { st(새 장부), ev[] }
//  live: 오늘 { d, open, px, t } (5분봉 · 없으면 일봉의 오늘 시가) · halt: '🚨 전부 현금' 켜짐 · cap: 시작 돈 · strat: 전략 이름
export function mockInit({ bars, now, cap = MOCK_CAP_DEF, strat = 's2', halt = false, S = STK_STRATS }) {
  const sg = S[strat]; if (!sg) return null;
  const fb = bars.filter(b => barFinal(b.d, now)); if (!fb.length) return null;
  const i = fb.length - 1, dec = sg.decide(fb, i), at = firstFillDay(now);
  return {
    v: 1, mode: STOCK_MODE, strat, sym: sg.sym, ver: stratVersion(strat, S), cap, startAt: now, startD: at,
    cash: cap, qty: 0, buyNet: 0, buyT: 0, lastD: fb[i].d, lastPx: { d: fb[i].d, c: fb[i].c },
    pending: dec?.hold && !halt ? { side: 'buy', sigD: fb[i].d, atD: at, why: 'start' } : null,
    bh: { cash: cap, qty: 0, atD: at, done: false }, dec: dec ? { d: fb[i].d, ...dec } : null,
    halt: halt ? { at: now } : null, trades: [], eq: [], proof: null, hbD: '',
  };
}
function costOf(side, px, qty, sym) { return stockCost({ side, priceUSD: px, qty, sym }); }
function doFill(st, side, px, d, t, why, ev) {
  const id = `${st.strat}:${d}:${side}${why === 'flat' ? ':flat' : ''}`;
  if (st.trades.some(x => x.id === id)) return false; // 같은 체결 두 번 없음
  if (side === 'buy') {
    if (st.qty > 0) return false;
    const one = costOf('buy', px, 1, st.sym); if (!one) return false;
    let q = Math.floor(st.cash / one.net); let c = q > 0 ? costOf('buy', px, q, st.sym) : null;
    while (c && c.net > st.cash && q > 0) { q--; c = q > 0 ? costOf('buy', px, q, st.sym) : null; }
    if (!c) { ev.push({ kind: 'error', msg: '모의 돈이 1주 값보다 적음', d }); return false; }
    st.cash = r6(st.cash - c.net); st.qty = q; st.buyNet = c.net; st.buyT = t;
    st.trades.push({ id, d, t, side, why, px: r6(px), fillPx: c.fillPrice, qty: q, cost: r6(c.cost), cash: st.cash });
    ev.push({ kind: 'fill', side, d, px: c.fillPrice, qty: q, why });
  } else {
    if (!(st.qty > 0)) return false;
    const c = costOf('sell', px, st.qty, st.sym); if (!c) return false;
    const netPct = st.buyNet > 0 ? r4((c.net - st.buyNet) / st.buyNet * 100) : null;
    st.cash = r6(st.cash + c.net);
    st.trades.push({ id, d, t, side, why, px: r6(px), fillPx: c.fillPrice, qty: st.qty, cost: r6(c.cost), cash: st.cash, netPct, entryT: st.buyT, exitT: t });
    ev.push({ kind: 'fill', side, d, px: c.fillPrice, qty: st.qty, why, netPct });
    st.qty = 0; st.buyNet = 0; st.buyT = 0;
  }
  if (st.trades.length > MOCK_T.keepTrades) st.trades.splice(0, st.trades.length - MOCK_T.keepTrades);
  return true;
}
function bhFill(st, px) {
  const c1 = costOf('buy', px, 1, st.sym); if (!c1) return;
  let q = Math.floor(st.bh.cash / c1.net), c = q > 0 ? costOf('buy', px, q, st.sym) : null;
  while (c && c.net > st.bh.cash && q > 0) { q--; c = q > 0 ? costOf('buy', px, q, st.sym) : null; }
  if (c) { st.bh.cash = r6(st.bh.cash - c.net); st.bh.qty = q; }
  st.bh.done = true; st.bh.px0 = r6(px);
}
export function mockStep(st0, bars, now, { live = null, halt = false, cap = MOCK_CAP_DEF, strat = 's2', S = STK_STRATS } = {}) {
  const ev = [], sg = S[strat];
  if (!sg || !Array.isArray(bars) || !bars.length) return { st: st0, ev };
  // 처음 · 또는 아직 한 번도 안 샀는데 시작 돈을 바꿈 → 새로
  if (!st0 || typeof st0 !== 'object' || st0.v !== 1 || st0.strat !== strat || (!st0.trades?.length && !st0.bh?.done && +st0.cap !== +cap)) {
    const st = mockInit({ bars, now, cap, strat, halt, S });
    if (st) ev.push({ kind: 'start', d: st.lastD, atD: st.startD, cap });
    return { st, ev };
  }
  const st = structuredClone(st0);
  const ver = stratVersion(strat, S);
  if (st.ver !== ver) { ev.push({ kind: 'decide', msg: '전략 바뀜 → 증명 처음부터', d: st.lastD }); st.ver = ver; st.proof = null; }
  // ✂ 액면분할: 지난번 본 날의 종가가 분할 비율만큼 달라졌으면 수량·평단을 맞춤 (야후는 과거 값을 분할로 고쳐 줌)
  const seen = st.lastPx?.d ? bars.find(b => b.d === st.lastPx.d) : null;
  if (seen && st.lastPx.c > 0) {
    const r = stkSplitGuess(st.lastPx.c, seen.c);
    if (r && r !== 1) {
      if (st.qty > 0) { st.qty = r6(st.qty * r); }
      if (st.bh?.qty > 0) st.bh.qty = r6(st.bh.qty * r);
      st.lastPx = { d: seen.d, c: seen.c }; // 🐞 v228.172 검토 맞춘 값을 기억 (안 그러면 새 봉이 없는 걸음(체결·멈춤·다시 시작) 뒤 다음 걸음에서 한 번 더 곱함)
      ev.push({ kind: 'decide', msg: `✂ 액면분할 ${splitLabel(r)} 맞춤`, d: seen.d });
    }
  }
  const halted = !!st.halt;
  // 확정된 일봉을 날짜 순서대로 (이미 한 날은 건너뜀)
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i]; if (b.d <= st.lastD || !barFinal(b.d, now)) continue;
    // ① 그날 시가 체결 (판단 다음 장 날 · 그날 봉이 없던 날이면 다음 봉 시가)
    if (st.pending && st.pending.atD <= b.d) { doFill(st, st.pending.side, b.o, b.d, fillAt(b.d) ?? b.t, st.pending.why || strat, ev); st.pending = null; }
    if (!st.bh.done && st.bh.atD <= b.d) bhFill(st, b.o);
    // ② 그날 종가 판단 → 다음 장 날 시가에 할 일
    const dec = sg.decide(bars, i);
    if (dec) {
      const want = dec.hold && !halted, held = st.qty > 0;
      const keepFlat = halted && held && st.pending?.why === 'flat'; // 🐞 v228.172 검토 멈춘 동안 아직 안 판 '전부 현금' 은 그대로 (전략 매도로 바꾸면 증명에 섞임)
      st.pending = keepFlat ? { ...st.pending, atD: st.pending.atD > b.d ? st.pending.atD : nextUsOpenDay(b.d) } : want === held ? null : { side: want ? 'buy' : 'sell', sigD: b.d, atD: nextUsOpenDay(b.d), why: strat };
      st.dec = { d: b.d, ...dec };
      ev.push({ kind: 'decide', d: b.d, hold: dec.hold, distPct: dec.distPct, act: st.pending?.side || 'none' });
    }
    st.lastD = b.d; st.lastPx = { d: b.d, c: b.c };
    st.eq.push({ d: b.d, v: r2(st.cash + st.qty * b.c), bh: r2(st.bh.cash + st.bh.qty * b.c) });
  }
  if (st.eq.length > MOCK_T.keepEq) st.eq.splice(0, st.eq.length - MOCK_T.keepEq);
  // ③ 오늘 시가 체결 (오늘 봉은 아직 확정 전 · 5분봉 또는 일봉의 오늘 시가)
  const todayD = etDate(now), fa = fillAt(todayD);
  const tb = bars.find(b => b.d === todayD), openToday = live?.d === todayD && live.open > 0 ? live.open : tb?.o > 0 ? tb.o : null;
  if (openToday && fa != null && now >= fa && todayD > st.lastD) {
    if (st.pending && st.pending.atD <= todayD) { doFill(st, st.pending.side, openToday, todayD, fa, st.pending.why || strat, ev); st.pending = null; }
    if (!st.bh.done && st.bh.atD <= todayD) bhFill(st, openToday);
  }
  // ④ 🚨 전부 현금 · 다시 시작
  const sess = usDaySessions(todayD), inReg = !!sess && now >= sess.open && now < sess.close;
  if (halt && !st.halt) {
    st.halt = { at: now }; ev.push({ kind: 'decide', msg: '🚨 전부 현금 (전략 멈춤)', d: todayD });
    if (st.pending?.side === 'buy') st.pending = null;
    if (st.qty > 0) {
      const px = live?.d === todayD && live.px > 0 ? live.px : tb?.c > 0 ? tb.c : null; // 🐞 v228.172 검토 5분봉을 못 받으면 야후 일봉의 오늘 지금 값
      if (inReg && px && now >= fa) { doFill(st, 'sell', px, todayD, now, 'flat', ev); st.pending = null; }
      else st.pending = { side: 'sell', sigD: 'flat', atD: firstFillDay(now), why: 'flat' };
    }
  } else if (!halt && st.halt) {
    st.halt = null; ev.push({ kind: 'decide', msg: '▶ 다시 시작', d: todayD });
    if (st.pending?.why === 'flat' && st.pending.side === 'sell') st.pending = null; // 아직 안 판 '전부 현금' 은 취소
    if (st.dec?.hold && st.qty === 0) st.pending = { side: 'buy', sigD: st.dec.d, atD: firstFillDay(now), why: strat };
    else if (st.dec && !st.dec.hold && st.qty > 0) st.pending = { side: 'sell', sigD: st.dec.d, atD: firstFillDay(now), why: strat };
  }
  if (halt && st.pending?.side === 'buy') st.pending = null; // 멈춘 동안 사지 않음
  return { st, ev };
}
// 지금 값 (모의 자산 · 보유만 했으면)
export function mockValue(st, { px = null } = {}) {
  if (!st) return null;
  const p = px > 0 ? px : +st.lastPx?.c || 0;
  return { px: p, v: r2(st.cash + st.qty * p), bh: r2(st.bh.cash + st.bh.qty * p), retPct: st.cap > 0 ? r4(((st.cash + st.qty * p) / st.cap - 1) * 100) : null, bhPct: st.cap > 0 ? r4(((st.bh.cash + st.bh.qty * p) / st.cap - 1) * 100) : null };
}
// 할 일이 있나 (판단 밀림 · 체결 시각 지남 · 멈춤/다시 시작 바뀜)
export function mockDue(st, now, { halt = false, cap = MOCK_CAP_DEF, checkedD = '', checkedFill = '' } = {}) {
  if (!st) return 'start';
  if (!st.trades?.length && !st.bh?.done && +st.cap !== +cap) return 'start';
  if (!!halt !== !!st.halt) return halt ? 'halt' : 'resume';
  const ld = lastDecided(now);
  if (ld && ld > st.lastD && ld > (checkedD || '')) return 'decide';
  const p = st.pending, b = !st.bh?.done ? st.bh?.atD : null, at = [p?.atD, b].filter(Boolean).sort()[0];
  if (at && fillAt(at) != null && fillAt(at) <= now && at > st.lastD && etDate(now) >= at && checkedFill !== at) return 'fill';
  return '';
}
export function heartbeatText(st, val) {
  if (!st || !val) return '';
  const h = st.qty > 0 ? `${st.sym} 보유` : '현금';
  return `📈 주식 모의: ${h} · 200일선 ${pct(st.dec?.distPct)} · 모의 ${usd(val.v)} (보유만 했으면 ${usd(val.bh)})`;
}

// ── 🃏 카드 (짧은 한국말 · 글만 · 화면은 stockseats.js 가 그림)
const TR_KO = { buy: '매수', sell: '매도' };
export function mockCard(st, now, { src = 'yahoo', note = '', on = true, viewer = false, err = '' } = {}) {
  const S0 = STK_STRATS[st?.strat || 's2'];
  const status = !on ? '주식 모의 꺼짐 (⚙ 📈 주식 모의)' : st?.halt ? '🚨 전부 현금 · 전략 멈춤 (다시 시작 누르면 이어서)' : `모의 매매 중 · 전략 ${S0.name}`;
  const head = [status, `시세 출처: ${SRC_KO[src] || '야후'}${note ? ` (${note})` : ''}`];
  if (viewer) head.push('☁️ 서버가 모의 매매 중 · 이 폰은 보기만');
  if (err) head.push(`⚠ ${err}`);
  if (!st) return { status, head: [...head, on ? '⏳ 첫 일봉 받는 중' : ''].filter(Boolean), now: [], money: [], trades: [], proof: [], halted: false };
  const val = mockValue(st), d = st.dec, nd = nextDecideAt(now), p = st.pending;
  const nowL = [
    `지금: ${st.qty > 0 ? `${st.sym} 보유 ${st.qty}주` : '현금'} · 200일선 ${pct(d?.distPct)}${d ? ` (${d.d} 종가)` : ''}`,
    `다음 판단: KST ${nd ? kstMdHm(nd) : '—'} (마감 20분 뒤)`,
    `다음 체결: ${p ? `KST ${kstMdHm(fillAt(p.atD))} ${TR_KO[p.side]}${p.why === 'flat' ? ' (전부 현금)' : ''} (개장 5분 뒤 시가)` : '없음'}`,
  ];
  const money = [`모의 자산 ${usd(val.v)} (${pct(val.retPct, 2)}) vs 보유만 했으면 ${usd(val.bh)} (${pct(val.bhPct, 2)})`, `시작 ${usd(st.cap)} · ${st.startD} 부터`];
  const trades = (st.trades || []).slice(-5).reverse().map(x => `${x.d} ${TR_KO[x.side]} ${x.qty}주 @ $${(+x.fillPx).toFixed(2)}${x.why === 'flat' ? ' 🚨' : ''}${fin(x.netPct) ? ` · ${pct(x.netPct, 2)}` : ''}`);
  return { status, head, now: nowL, money, trades: trades.length ? trades : ['아직 없음'], proof: proofLines(st, now), halted: !!st.halt };
}
// 증명 진행 (stockguard 고정 기준 · 전략 지문이 바뀌면 처음부터)
export function proofLines(st, now) {
  try {
    const sells = (st?.trades || []).filter(x => x.side === 'sell' && fin(x.netPct) && x.why !== 'flat');
    const r = stkProofJudge(sells, null, now, st?.proof || null, proofParams(st?.ver));
    return [`📏 증명: ${r.state} · ${r.reasons.join(' · ')}`];
  } catch { return ['📏 증명: —']; }
}

// ═══ 📈 v228.173 v1.0 최종안 30:50:20 (🏦 금고 VOO · ⚔ 본진 SPXL/TQQQ 200일선 · 🎯 스윙 NVDL) + 매달 적립 + 🔒 수익 확정 ═══
//  장부 v2: 지갑 3개 × 종목 칸 { cash(대기 현금), qty, avgCost(평단) } · 지갑끼리 돈이 안 섞임 (예외: 🔒 수익 확정 → 금고 하나뿐)
//  신호: 그날 정규장 종가(수정 종가)로 판단 (마감 + 20분) · 체결: 다음 정규장 시가 (개장 + 5분) · 비용 편도 0.13% · 소수점 주 (모의만)
//  🏦 금고 VOO: 입금의 30% 를 조건 없이 다음 시가에 삼 · 규칙으로 절대 안 팖 (대표님 '🚨 전부 현금' 만 · 두 번 확인)
//  ⚔ 본진 50% (SPXL 30% · TQQQ 20%): 그 종목 종가 ≥ 그 종목 200일선이면 보유 + 대기 현금 투입 · 아래면 다음 시가에 전부 팖 · 입금은 대기 현금으로 쌓였다가 다시 넘는 날 한 번에
//  🎯 스윙 20% (NVDL 100% · 또는 NVDL/TSLL 반반): 그냥 적립 안 함 · SPXL 종가 ≥ SPXL 200일선일 때만 보유 (다른 거름 없음) · 아래면 다음 시가에 전부 현금
//  🔒 수익 확정: 마감마다 레버리지(SPXL+TQQQ+NVDL+TSLL 보유 값 · 대기 현금 빼고) ≥ 전체의 80% 면 알림 + (레버리지 − 전체×70%) 만큼 비율대로 팔아 VOO 로 (자동 · 또는 알림 + '수익 확정 실행')
//  AI 부름 없음 (코드만 · 하루 한 번 미국 마감 뒤) · 실전 주문 길 없음
export const V1 = Object.freeze({
  syms: Object.freeze(['VOO', 'SPXL', 'TQQQ', 'NVDL', 'TSLL']),
  lev: Object.freeze(['SPXL', 'TQQQ', 'NVDL', 'TSLL']),
  keys: Object.freeze([['vault', 'VOO'], ['core', 'SPXL'], ['core', 'TQQQ'], ['swing', 'NVDL'], ['swing', 'TSLL']]),
  split: Object.freeze({ vault: 0.3, core: 0.5, swing: 0.2 }),
  core: Object.freeze({ SPXL: 0.6, TQQQ: 0.4 }), // 본진 안: SPXL 3/5 (전체 30%) · TQQQ 2/5 (전체 20%)
  swing: Object.freeze({ nvdl: Object.freeze({ NVDL: 1, TSLL: 0 }), half: Object.freeze({ NVDL: 0.5, TSLL: 0.5 }) }),
  sma: 200, costPct: 0.13, lockAt: 0.8, lockTo: 0.7, minUSD: 1, keepDeps: 240, keepDone: 36, maxDepUSD: 1e7,
});
export const WAL_KO = Object.freeze({ vault: '🏦 금고', core: '⚔ 본진', swing: '🎯 스윙' });
// 📚 전략 목록 (지갑마다 하나 · 숫자가 바뀌면 지문이 바뀌어 증명은 처음부터)
export const STK_REG = Object.freeze({
  vault: Object.freeze({ id: 'vault', name: '금고 VOO 적립', wal: 'vault', syms: Object.freeze(['VOO']), params: Object.freeze({ buy: 'always', sell: 'never' }) }),
  core200: Object.freeze({ id: 'core200', name: '본진 200일선', wal: 'core', syms: Object.freeze(['SPXL', 'TQQQ']), params: Object.freeze({ sma: 200, src: 'adjclose', cmp: 'gte', on: 'self' }) }),
  swingSPXL: Object.freeze({ id: 'swingSPXL', name: '스윙 SPXL 200일선만', wal: 'swing', syms: Object.freeze(['NVDL', 'TSLL']), params: Object.freeze({ sma: 200, src: 'adjclose', cmp: 'gte', on: 'SPXL' }) }),
});
const WAL_STRAT = Object.freeze({ vault: 'vault', core: 'core200', swing: 'swingSPXL' });
export function v1Version(R = STK_REG, P = V1) {
  const txt = JSON.stringify([Object.keys(R).sort().map(k => [k, R[k].wal, [...R[k].syms], Object.keys(R[k].params).sort().map(q => [q, R[k].params[q]])]), P.split, P.core, P.swing, P.sma, P.costPct, P.lockAt, P.lockTo]);
  let h = 0x811c9dc5;
  for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return `v1-${h.toString(16).padStart(8, '0')}`;
}
const C1 = V1.costPct / 100;
const r8 = x => Math.round(x * 1e8) / 1e8;
const p2s = n => String(n).padStart(2, '0');
const kOf = (w, s) => `${w}.${s}`;
const kSp = k => String(k).split('.');
const bk0 = () => ({ cash: 0, qty: 0, avgCost: 0 });
export const v1Wallets = () => ({ vault: { VOO: bk0() }, core: { SPXL: bk0(), TQQQ: bk0() }, swing: { NVDL: bk0(), TSLL: bk0() } });
// 200일선 (수정 종가 · 같거나 위면 보유)
export function smaAt(bars, i, n = V1.sma) {
  if (!Array.isArray(bars) || !(i >= n - 1) || i >= bars.length) return null;
  let s = 0;
  for (let k = i - n + 1; k <= i; k++) { const v = +bars[k].ac; if (!(v > 0)) return null; s += v; }
  const sma = s / n, close = +bars[i].ac;
  return { hold: close >= sma, close: r6(close), sma: r6(sma), distPct: r4((close / sma - 1) * 100) };
}
// ⚙ 설정 → 장부가 쓰는 값 (짧고 안전하게)
const DEP_ID = /^[A-Za-z0-9:_-]{1,40}$/;
export function v1Deps(a) {
  return (Array.isArray(a) ? a : []).filter(x => x && typeof x === 'object' && DEP_ID.test(String(x.id || '')) && Number.isFinite(+x.usd) && +x.usd > 0 && +x.usd <= V1.maxDepUSD && Number.isFinite(+x.at))
    .slice(-60).map(x => ({ id: String(x.id), usd: r2(+x.usd), at: +x.at }));
}
export function v1Cfg(c = {}) {
  c = c && typeof c === 'object' ? c : {};
  const day = Math.round(Number(c.stockDcaDay)), amt = Number(c.stockDcaUSD), cap = Number(c.stockMockCapUSD);
  return {
    swingMode: c.stockSwingMode === 'half' ? 'half' : 'nvdl',
    lockMode: c.stockLockMode === 'manual' ? 'manual' : 'auto',
    dcaDay: Number.isFinite(day) && day >= 1 && day <= 28 ? day : 1,
    dcaUSD: Number.isFinite(amt) && amt > 0 ? Math.min(amt, 1e6) : 0,
    cap: Number.isFinite(cap) && cap >= 100 ? cap : MOCK_CAP_DEF,
    halt: { all: c.stockMockHalt === true, core: c.stockHaltCore === true, swing: c.stockHaltSwing === true },
    deps: v1Deps(c.stockDeps),
    lockReq: typeof c.stockLockReq === 'string' && DEP_ID.test(c.stockLockReq) ? c.stockLockReq : '',
  };
}
export const v1Ratios = cfg => ({ vault: { VOO: 1 }, core: V1.core, swing: V1.swing[cfg?.swingMode === 'half' ? 'half' : 'nvdl'] });
// 받아야 할 종목 (TSLL 은 반반이거나 TSLL 칸에 뭔가 있을 때만)
export function v1Need(st, cfg) {
  const t = st?.w?.swing?.TSLL, bh = st?.bh?.TSLL;
  return ['VOO', 'SPXL', 'TQQQ', 'NVDL', ...(cfg?.swingMode === 'half' || t?.qty > 0 || t?.cash > 0 || st?.pend?.['swing.TSLL'] || bh?.qty > 0 || bh?.cash > 0 ? ['TSLL'] : [])];
}
// 🚨 v228.174 '전부 현금' 은 레버리지만 (대표님 '나') · 🏦 금고 VOO 는 어떤 길로도 안 팖 · 멈춰도 금고 적립 매수는 그대로
export const V1_SC = Object.freeze({ swing: Object.freeze(['swing']), core: Object.freeze(['core']), all: Object.freeze(['core', 'swing']) });
// 🔑 v228.174 실전 주문 접수 시간 (토스 명세: 금액 주문·소수점 수량은 정규장 시작 ~ 마감 1시간 전만) · 개장 5분 뒤부터 · 마감 65분 전까지
export const LIVE_T = Object.freeze({ afterOpenMin: 5, cutoffMin: 65 });
export function firstLiveDay(now) { const d = etDate(now), s = usDaySessions(d); return s && now < s.close - LIVE_T.cutoffMin * 60e3 ? d : nextUsOpenDay(d); }
// 👥 v228.174 주식 직원 역할 (코드만 · AI 없음): 🤖 태민 = 사기 (입금 나눔 · 재진입 · VOO) · 📡 지훈 = 팔기 (200일선 이탈 · 🔒 수익 확정 · 🚨) · 🧠 아이 = 주문 검사 · 요약
export const STK_BY = Object.freeze({ buy: '🤖 태민', sell: '📡 지훈', ai: '🧠 아이' });
export function stkBy(e) {
  if (!e) return STK_BY.buy;
  if (e.kind === 'error' || e.kind === 'ai') return STK_BY.ai;
  if (e.side === 'sell' || e.act === 'sell' || e.act === 'trim' || ['lock', 'lockrun', 'locked'].includes(e.kind) || (e.kind === 'halt' && !e.resume)) return STK_BY.sell;
  return STK_BY.buy;
}
const usdS = x => `$${(Math.round((+x || 0) * 100) / 100).toLocaleString('en-US')}`;
export function planText(e) {
  const s = e.sym || kSp(e.k || '')[1] || '', u = usdS(e.usd);
  if (e.act === 'sell') return e.why === 'flat' ? `${STK_BY.sell}: 🚨 ${s} → 전량 매도 (레버리지만 현금 · VOO 금고는 그대로)` : e.why === 'swingSPXL' ? `${STK_BY.sell}: ${s} (SPXL 200일선 이탈) → 내일 시작가 전량 매도` : `${STK_BY.sell}: ${s} 200일선 이탈 → 내일 시작가 전량 매도`;
  if (e.act === 'trim') return `${STK_BY.sell}: 🔒 수익 확정 ${s} ${u} 줄여 팖 → VOO 로`;
  if (s === 'VOO') return `${STK_BY.buy}: VOO ${u} 매수${e.lock ? ' (🔒 확정 돈 · 줄이기 매도 체결 뒤)' : ''}`;
  return `${STK_BY.buy}: ${s} ${e.why === 'swingSPXL' ? 'SPXL ' : ''}200일선 위 → 내일 시작가 대기 현금 ${u} 매수`;
}
// 계획이 바뀐 칸만 '계획' 사건으로 (카드 · 텔레그램 · 기록에 누가 하는지 붙임)
function planEv(st, before, d, ev) {
  const P = s => +st.px?.[s]?.c || 0;
  for (const [k, p] of Object.entries(st.pend || {})) {
    if (JSON.stringify(before?.[k]) === JSON.stringify(p)) continue;
    const [w, s] = kSp(k), b = st.w[w]?.[s]; if (!b) continue;
    const usd = p.act === 'buy' ? b.cash : p.act === 'trim' ? b.qty * P(s) * Math.min(1, +p.frac || 0) : b.qty * P(s);
    ev.push({ kind: 'plan', k, wal: w, sym: s, act: p.act, why: p.why, usd: r2(usd), d, atD: p.atD, ...(p.lock ? { lock: true } : {}) });
  }
}
const halted = (st, w) => w !== 'vault' && !!(st.halt?.all || st.halt?.[w]);
function wants(st, w, s, R) {
  if (halted(st, w)) return false;
  if (w === 'vault') return true;
  if (w === 'core') return st.dec?.[s]?.hold === true;
  return (R.swing[s] || 0) > 0 && st.dec?.SPXL?.hold === true; // 🎯 스윙은 SPXL 200일선만 (종목 자기 선·20/50일선 없음)
}
function pendBuy(st, w, s, atD, sigD) {
  const k = kOf(w, s), p = st.pend[k];
  if (p?.act === 'sell') return;
  if (p?.act === 'trim') { p.buy = true; return; }
  if (p?.act === 'buy' && p.atD <= atD) return;
  st.pend[k] = { act: 'buy', atD, sigD, why: WAL_STRAT[w], ...(p?.lock ? { lock: true } : {}) };
}
// 💵 입금 (순수 · st 를 바꿈): 같은 id 는 한 번만 · 30/50/20 → 본진 3:2 · 스윙 모드 비율 → 칸마다 대기 현금 + 'DCA로 그냥 샀으면' 비교 칸
//  atD: 그 돈으로 살 수 있는 첫 시가 날 (없으면 입금 시각 뒤 첫 개장) · 보유 조건인 칸만 그 시가에 삼 · 나머지는 대기 현금
export function stkDeposit(st, dep, { cfg = v1Cfg({}), now = Date.now(), atD = null, ev = null } = {}) {
  const usd = Number(dep?.usd), id = String(dep?.id || '');
  if (!st || st.v !== 2 || !DEP_ID.test(id) || !(usd > 0) || !(usd <= V1.maxDepUSD)) return { ok: false, why: 'bad' };
  st.deps = Array.isArray(st.deps) ? st.deps : [];
  if (st.deps.some(x => x.id === id)) return { ok: false, dup: true };
  const R = v1Ratios(cfg), at = Math.min(Number.isFinite(+dep.at) ? +dep.at : now, now), F = atD || firstFillDay(at);
  const parts = [];
  for (const w of ['vault', 'core', 'swing']) for (const [s, x] of Object.entries(R[w])) if (x > 0) parts.push([w, s, usd * V1.split[w] * x]);
  let left = usd; const pw = { vault: 0, core: 0, swing: 0 };
  parts.forEach((p, i) => { const a = i === parts.length - 1 ? r6(left) : r6(p[2]); left -= a; p[2] = a; });
  st.bh = st.bh || {};
  for (const [w, s, a] of parts) {
    const b = st.w[w][s]; b.cash = r6(b.cash + a); pw[w] = r6(pw[w] + a);
    const h = st.bh[s] || (st.bh[s] = { cash: 0, qty: 0, atD: '' });
    h.atD = h.cash > 0 && h.atD > F ? h.atD : F; h.cash = r6(h.cash + a);
  }
  for (const [w, s] of V1.keys) if (wants(st, w, s, R) && st.w[w][s].cash >= V1.minUSD) pendBuy(st, w, s, F, 'dep');
  const src = ['auto', 'start', 'v1'].includes(dep.source) ? dep.source : 'manual';
  st.deps.push({ id, usd: r2(usd), at, src, d: F, parts: pw });
  if (st.deps.length > V1.keepDeps) st.deps.splice(0, st.deps.length - V1.keepDeps);
  ev?.push({ kind: 'deposit', id, usd: r2(usd), src, d: F, parts: pw });
  return { ok: true, d: F, parts: pw };
}
// ── 체결 (그날 시가 O(sym) · 팔기·줄이기 먼저 → 금고에 확정 돈 → 사기)
function buyAll(st, w, s, px, d, t, why, ev) {
  const b = st.w[w][s], spend = r6(b.cash), q = r8(spend * (1 - C1) / px), id = `${kOf(w, s)}:${d}:buy`;
  if (!(q > 0) || st.trades.some(x => x.id === id)) return false;
  const basis = b.avgCost * b.qty + spend;
  b.qty = r8(b.qty + q); b.avgCost = r6(basis / b.qty); b.cash = 0;
  if (!b.t0) b.t0 = t;
  st.trades.push({ id, d, t, wal: w, sym: s, side: 'buy', why, px: r6(px), fillPx: r6(spend / q), qty: q, usd: spend, cost: r6(spend * C1) });
  ev.push({ kind: 'fill', side: 'buy', wal: w, sym: s, d, px: r6(px), qty: q, usd: spend, why });
  return true;
}
function sellQty(st, w, s, q0, px, d, t, why, ev, trim = false) {
  const b = st.w[w][s], q = Math.min(r8(q0), b.qty), id = `${kOf(w, s)}:${d}:${trim ? 'lock' : 'sell'}${why === 'flat' ? ':flat' : ''}`;
  if (!(q > 0) || st.trades.some(x => x.id === id)) return 0;
  const got = r6(q * px * (1 - C1)), basis = b.avgCost * q, netPct = basis > 0 ? r4((got - basis) / basis * 100) : null, t0 = b.t0 || t;
  b.qty = r8(b.qty - q); if (b.qty <= 1e-8) { b.qty = 0; b.avgCost = 0; b.t0 = 0; }
  b.cash = r6(b.cash + got);
  st.trades.push({ id, d, t, wal: w, sym: s, side: 'sell', why: trim ? 'lock' : why, px: r6(px), fillPx: r6(px * (1 - C1)), qty: q, usd: got, cost: r6(q * px * C1), netPct, pnl: r2(got - basis), entryT: t0, exitT: t });
  ev.push({ kind: 'fill', side: 'sell', wal: w, sym: s, d, px: r6(px), qty: q, usd: got, why: trim ? 'lock' : why, netPct });
  return got;
}
function fillDay(st, d, O, t, ev) {
  let locked = 0;
  for (const [k, p] of Object.entries(st.pend)) {
    if (p.atD > d || (p.act !== 'sell' && p.act !== 'trim')) continue;
    const [w, s] = kSp(k), px = O(s); if (!(px > 0)) continue;
    const b = st.w[w][s];
    if (p.act === 'sell') { if (b.qty > 0) sellQty(st, w, s, b.qty, px, d, t, p.why, ev); delete st.pend[k]; continue; }
    if (b.qty > 0 && p.frac > 0) {
      const got = sellQty(st, w, s, b.qty * Math.min(1, p.frac), px, d, t, 'lock', ev, true);
      if (got > 0) { b.cash = r6(b.cash - got); st.w.vault.VOO.cash = r6(st.w.vault.VOO.cash + got); locked += got; } // 🔒 확정 돈은 금고로만
    }
    if (p.buy) st.pend[k] = { act: 'buy', atD: p.atD, sigD: p.sigD, why: WAL_STRAT[w] }; else delete st.pend[k];
  }
  if (locked > 0) { st.lock.n = (st.lock.n || 0) + 1; st.lock.usd = r2((st.lock.usd || 0) + locked); st.lock.lastFill = { d, usd: r2(locked) }; ev.push({ kind: 'locked', d, usd: r2(locked) }); }
  for (const [k, p] of Object.entries(st.pend)) {
    if (p.act !== 'buy' || p.atD > d) continue;
    const [w, s] = kSp(k), px = O(s); if (!(px > 0)) continue;
    if (st.w[w][s].cash >= V1.minUSD) buyAll(st, w, s, px, d, t, p.why, ev);
    delete st.pend[k];
  }
  bhDay(st, d, O);
}
function bhDay(st, d, O) {
  for (const [s, h] of Object.entries(st.bh || {})) { // 📊 'DCA로 그냥 샀으면': 규칙 없이 같은 시가에 사서 들고만
    const px = O(s);
    if (h.cash >= V1.minUSD && h.atD <= d && px > 0) { h.qty = r8(h.qty + h.cash * (1 - C1) / px); h.cash = 0; }
  }
}
// ── 마감 판단 (칸마다 · 규칙 그대로)
// 스윙 모드를 NVDL 100% 로 바꾸면: TSLL 칸이 다 팔린 뒤 그 현금만 NVDL 칸으로 (같은 스윙 지갑 안 · 다른 지갑과 안 섞음)
//  칸끼리 평소엔 안 섞음 (반반이어도 NVDL·TSLL 칸 따로 · 새 입금만 반반)
function swingCash(st, R) {
  const sw = st.w.swing, subs = Object.keys(sw), act = subs.filter(s => (R.swing[s] || 0) > 0);
  if (!act.length) return;
  for (const s of subs) {
    if ((R.swing[s] || 0) > 0 || sw[s].qty > 0 || !(sw[s].cash > 0) || st.pend[kOf('swing', s)]) continue;
    const c = sw[s].cash; sw[s].cash = 0; let left = c;
    act.forEach((a, i) => { const x = i === act.length - 1 ? r6(left) : r6(c * R.swing[a]); sw[a].cash = r6(sw[a].cash + x); left -= x; });
  }
}
function planBucket(st, w, s, R, atD, sigD) {
  const k = kOf(w, s), b = st.w[w][s], p = st.pend[k];
  if (halted(st, w)) { if (b.qty > 0) { if (p?.why !== 'flat') st.pend[k] = { act: 'sell', atD, sigD, why: 'flat' }; } else if (p) delete st.pend[k]; return; }
  if (!wants(st, w, s, R)) { if (b.qty > 0) st.pend[k] = { act: 'sell', atD, sigD, why: WAL_STRAT[w] }; else delete st.pend[k]; return; }
  if (p?.act === 'trim') { p.buy = b.cash >= V1.minUSD; return; } // 🔒 아직 안 한 수익 확정은 그대로
  if (b.cash >= V1.minUSD) st.pend[k] = { act: 'buy', atD: p?.act === 'buy' && p.atD < atD ? p.atD : atD, sigD, why: WAL_STRAT[w], ...(p?.lock ? { lock: true } : {}) };
  else if (p?.lock) { /* 🔒 확정 돈을 기다리는 금고 매수 */ } else delete st.pend[k];
}
export function v1Value(st) {
  const P = s => +st?.px?.[s]?.c || 0, wal = {};
  let tot = 0, lev = 0;
  for (const [w, s] of V1.keys) {
    const b = st?.w?.[w]?.[s] || bk0(), v = b.qty * P(s), o = wal[w] || (wal[w] = { v: 0, cash: 0, pos: 0 });
    o.v += b.cash + v; o.cash += b.cash; o.pos += v; tot += b.cash + v; if (V1.lev.includes(s)) lev += v;
  }
  for (const o of Object.values(wal)) { o.v = r2(o.v); o.cash = r2(o.cash); o.pos = r2(o.pos); }
  const bh = Object.entries(st?.bh || {}).reduce((a, [s, h]) => a + h.cash + h.qty * P(s), 0);
  const dep = (st?.deps || []).reduce((a, x) => a + (+x.usd || 0), 0);
  return { tot: r2(tot), lev: r2(lev), levPct: tot > 0 ? r4(lev / tot * 100) : 0, wal, bh: r2(bh), dep: r2(dep), retPct: dep > 0 ? r4((tot / dep - 1) * 100) : null, bhPct: dep > 0 ? r4((bh / dep - 1) * 100) : null };
}
// 📐 v228.174 하루 체크 ③ 을 위한 '다음 시가 뒤 모습' (오늘 잡힌 ① 이탈 매도 · ② 재진입/입금 매수 · 이미 잡힌 🔒 줄이기 반영 · 비용은 무시)
//  전체 = VOO + 레버리지 + 모든 대기 현금 (대표님 요청 그대로 · 카드 도움말에도) · 레버리지 = SPXL + TQQQ + NVDL + TSLL
export function v1Proj(st) {
  const P = s => +st?.px?.[s]?.c || 0, pos = {};
  let tot = 0, lev = 0;
  for (const [w, s] of V1.keys) {
    const b = st?.w?.[w]?.[s] || bk0(), p = st?.pend?.[kOf(w, s)], v = b.qty * P(s);
    tot += b.cash + v;
    if (!V1.lev.includes(s)) continue;
    let pv = p?.act === 'sell' ? 0 : p?.act === 'trim' ? v * (1 - Math.min(1, +p.frac || 0)) : v;
    if ((p?.act === 'buy' || (p?.act === 'trim' && p.buy)) && b.cash >= V1.minUSD) pv += b.cash;
    pos[kOf(w, s)] = r2(pv); lev += pv;
  }
  return { tot: r2(tot), lev: r2(lev), levPct: tot > 0 ? r4(lev / tot * 100) : 0, pos };
}
// 🔒 수익 확정 계획 (하루 체크 ③ · 가장 나중): ①·② 뒤 모습에서 레버리지 ≥ 전체 × 80% (딱 80% 도) → 넘친 돈 = 레버리지 − 전체 × 70%
//  먼저 오늘 잡힌 ② 레버리지 매수를 줄여 그 돈을 VOO 로 (같은 날 사고팔기 없음) → 남은 만큼만 ① 로 안 파는 레버리지 칸에서 값 비율대로 줄임 · VOO 는 절대 안 팖
//  🐞 v228.174 고침: 예전엔 ① 로 다 팔 칸도 레버리지에 넣어 (82% + SPXL 이탈 날) 다른 칸까지 팔았음 · 재진입 매수는 안 넣어 다음 날 다시 팔았음
export function lockPlan(st, d, atD) {
  const pr = v1Proj(st), tot = pr.tot;
  if (!(tot > 0) || pr.lev < V1.lockAt * tot - 1e-6) return null;
  const ex = pr.lev - V1.lockTo * tot;
  if (!(ex > 0)) return null;
  const P = s => +st.px?.[s]?.c || 0;
  const buys = V1.keys.filter(([w, s]) => V1.lev.includes(s) && st.pend?.[kOf(w, s)]?.act === 'buy' && st.w[w][s].cash >= V1.minUSD);
  const bsum = buys.reduce((a, [w, s]) => a + st.w[w][s].cash, 0), net = Math.min(ex, bsum), cut = {};
  if (net > 0) for (const [w, s] of buys) cut[kOf(w, s)] = r6(st.w[w][s].cash * net / bsum);
  const rest = r6(ex - net);
  const keep = V1.keys.filter(([w, s]) => V1.lev.includes(s) && st.w[w][s].qty > 0 && !['sell', 'trim'].includes(st.pend?.[kOf(w, s)]?.act));
  const kv = keep.reduce((a, [w, s]) => a + st.w[w][s].qty * P(s), 0);
  const frac = rest > 0.005 && kv > 0 ? r8(Math.min(1, rest / kv)) : 0, parts = {};
  if (frac > 0) for (const [w, s] of keep) parts[kOf(w, s)] = r2(st.w[w][s].qty * P(s) * frac);
  if (!(frac > 0) && !(net > 0)) return null;
  return { d, atD, levPct: r2(pr.levPct), tot: r2(tot), lev: r2(pr.lev), ex: r2(ex), net: r2(net), cut, frac, ks: frac > 0 ? keep.map(([w, s]) => kOf(w, s)) : [], parts };
}
function applyLock(st, plan, atD) {
  let moved = 0;
  for (const [k, c] of Object.entries(plan.cut || {})) { // ② 매수 줄임 → 그 돈은 금고로 (VOO 매수)
    const [w, s] = kSp(k), b = st.w[w][s], p = st.pend[k];
    if (p?.act !== 'buy' || halted(st, w)) continue;
    const a = r6(Math.min(c, b.cash)); b.cash = r6(b.cash - a); st.w.vault.VOO.cash = r6(st.w.vault.VOO.cash + a); moved += a;
    if (b.cash < V1.minUSD) delete st.pend[k];
  }
  let trims = 0;
  for (const k of plan.ks || []) {
    const [w, s] = kSp(k), b = st.w[w][s], p = st.pend[k];
    if (!(b.qty > 0) || p?.act === 'sell' || p?.act === 'trim' || halted(st, w)) continue;
    st.pend[k] = { act: 'trim', frac: plan.frac, atD, sigD: plan.d, why: 'lock', buy: false }; trims++;
    if (p?.act === 'buy' && b.cash >= V1.minUSD) { st.w.vault.VOO.cash = r6(st.w.vault.VOO.cash + b.cash); moved += b.cash; b.cash = 0; } // 남은 매수 돈도 금고로 (줄이는 칸은 안 삼)
  }
  // 🏦 금고 VOO 매수: 줄인 매수 돈은 바로 · 🔒 줄이기 돈은 그 매도가 체결된 뒤 (실전: 체결 확인 뒤 같은 장 시장가 · 모의: 같은 시가 · README 참고)
  const p = st.pend['vault.VOO'];
  st.pend['vault.VOO'] = { act: 'buy', atD: p?.act === 'buy' && p.atD < atD ? p.atD : atD, sigD: plan.d, why: 'vault', ...(trims > 0 ? { lock: true } : {}) };
  st.lock.last = { d: plan.d, atD, ex: plan.ex, net: r2(moved), levPct: plan.levPct };
}
function autoDca(st, d, cfg, now, ev) {
  st.dca = st.dca && typeof st.dca === 'object' ? st.dca : { since: '', done: [] };
  if (!(cfg.dcaUSD > 0) || !st.dca.since) return;
  let [y, m] = d.split('-').map(Number); m -= 2; if (m < 1) { m += 12; y--; } // 지난 두 달까지만 (특별 휴장·28일·긴 꺼짐 뒤에도 그달 한 번)
  for (let i = 0; i < 3; i++, m === 12 ? (y++, m = 1) : m++) {
    const ym = `${y}-${p2s(m)}`, td = `${ym}-${p2s(cfg.dcaDay)}`;
    if (td < st.dca.since || td > d || st.dca.done.includes(ym)) continue;
    const r = stkDeposit(st, { id: `auto:${ym}`, usd: cfg.dcaUSD, at: decideAt(d) ?? now, source: 'auto' }, { cfg, now, atD: nextUsOpenDay(d), ev });
    st.dca.done.push(ym); if (st.dca.done.length > V1.keepDone) st.dca.done.splice(0, st.dca.done.length - V1.keepDone);
    if (!r.ok && !r.dup) ev.push({ kind: 'error', msg: '자동 적립 못 함', d });
  }
}
const lastFinal = (bars, now) => { for (let i = (bars?.length || 0) - 1; i >= 0; i--) if (barFinal(bars[i].d, now)) return i; return -1; };
function blankV2(now, cfg) {
  return { v: 2, mode: STOCK_MODE, ver: v1Version(), cap: cfg.cap, startAt: now, startD: firstFillDay(now), lastD: '', w: v1Wallets(), px: {}, dec: {}, pend: {}, deps: [], dca: { since: cfg.dcaUSD > 0 ? etDate(now) : '', done: [] }, lock: { n: 0, usd: 0, plan: null, last: null, reqDone: cfg.lockReq || '', alertD: '' }, halt: { all: cfg.halt.all, core: cfg.halt.core, swing: cfg.halt.swing }, bh: {}, trades: [], eq: [], proof: null, hbD: '', swingMode: cfg.swingMode };
}
export const v1Blank = (now, cfg = v1Cfg({})) => blankV2(now, cfg);
// 🔑 v228.174 실전 장부를 토스 잔고로 맞춘 뒤 그날 판단으로 다시 계획 (하루 체크 ①→②→③ 그대로 · 마감 판단과 같은 코드)
export function v1Replan(st, cfg = v1Cfg({}), atD, sigD) {
  const R = v1Ratios(cfg); st.pend = st.pend || {};
  swingCash(st, R);
  for (const [w, s] of V1.keys) planBucket(st, w, s, R, atD, sigD);
  const plan = st.halt?.all ? null : lockPlan(st, sigD, atD);
  if (plan && cfg.lockMode === 'auto') applyLock(st, plan, atD); else if (plan) st.lock.plan = plan;
  return st;
}
// 처음: 확정된 마지막 일봉으로 판단만 (지난 날을 소급하지 않음) · 시작 돈 = 첫 입금 (다음 개장 시가)
export function v1Init({ barsBy, now, cfg = v1Cfg({}) }) {
  const sp = barsBy?.SPXL, i = lastFinal(sp, now); if (i < 0) return null;
  const st = blankV2(now, cfg); st.lastD = sp[i].d;
  for (const s of V1.syms) { const b = barsBy[s], j = lastFinal(b, now); if (j < 0) continue; st.px[s] = { d: b[j].d, c: b[j].c }; const dc = smaAt(b, j); if (dc) st.dec[s] = { d: b[j].d, ...dc }; }
  stkDeposit(st, { id: 'start', usd: cfg.cap, at: now, source: 'start' }, { cfg, now });
  for (const x of cfg.deps) stkDeposit(st, { ...x, at: now, source: 'manual' }, { cfg, now }); // 시작 전에 적어 둔 입금도 지금부터
  return st;
}
// 🔁 v1(SPXL S2 하나) 장부 → v2 (한 번만 · 같은 값 다시 넣어도 그대로): 돈·주식·평단은 본진 SPXL 칸으로 · 거래·자산 곡선은 그대로 둠
export function v1Migrate(o, now = Date.now(), cfg = v1Cfg({})) {
  if (!o || typeof o !== 'object' || o.v !== 1) return o;
  const cap = +o.cap > 0 ? +o.cap : MOCK_CAP_DEF, st = blankV2(+o.startAt || now, { ...cfg, cap });
  const q = +o.qty > 0 ? +o.qty : 0;
  st.w.core.SPXL = { cash: r6(+o.cash || 0), qty: q, avgCost: q > 0 && +o.buyNet > 0 ? r6(+o.buyNet / q) : 0, ...(q > 0 && +o.buyT ? { t0: +o.buyT } : {}) };
  Object.assign(st, { startAt: +o.startAt || now, startD: o.startD || st.startD, lastD: String(o.lastD || ''), proof: null, hbD: String(o.hbD || ''), src: o.src, srcNote: o.srcNote, mig: { from: 1, at: now, cap } });
  if (o.lastPx?.d) st.px.SPXL = { d: o.lastPx.d, c: +o.lastPx.c };
  if (o.dec?.d) st.dec.SPXL = { d: o.dec.d, close: o.dec.close, sma: o.dec.sma, distPct: o.dec.distPct, hold: +o.dec.close >= +o.dec.sma };
  if (o.pending?.side && o.pending.atD) st.pend['core.SPXL'] = { act: o.pending.side === 'sell' ? 'sell' : 'buy', atD: o.pending.atD, sigD: o.pending.sigD || '', why: o.pending.why === 'flat' ? 'flat' : 'core200' };
  st.dca = { since: cfg.dcaUSD > 0 ? etDate(now) : '', done: [] }; // 🐞 v228.173 검토: 자동 적립은 옮긴 날부터 (예전 시작일로 소급 안 함)
  st.halt = { all: !!o.halt, core: false, swing: false, ...(o.halt?.at ? { at: o.halt.at } : {}) };
  if (o.bh) st.bh.SPXL = { cash: r6(+o.bh.cash || 0), qty: +o.bh.qty || 0, atD: o.bh.done ? '' : String(o.bh.atD || '') };
  st.deps = [{ id: 'v1-start', usd: r2(cap), at: +o.startAt || now, src: 'v1', d: o.startD || '', parts: { vault: 0, core: r2(cap), swing: 0 }, to: 'core.SPXL' }];
  st.trades = (Array.isArray(o.trades) ? o.trades : []).map(x => ({ ...x, wal: 'core', sym: 'SPXL', v1: true }));
  st.eq = (Array.isArray(o.eq) ? o.eq : []).map(e => ({ d: e.d, v: e.v, bh: e.bh }));
  return st;
}
function eqRow(st, d) { const v = v1Value(st); return { d, v: v.tot, bh: v.bh, lev: r2(v.levPct), vault: r2(v.wal.vault?.v || 0), core: r2(v.wal.core?.v || 0), swing: r2(v.wal.swing?.v || 0) }; }
const freshV2 = (st, cfg) => st?.v === 2 && !(st.trades || []).length && (st.deps || []).every(x => x.src === 'start') && +st.cap !== +cfg.cap;
// ── 🧮 한 걸음 (순수): 장부 + 종목별 일봉 + 지금 → { st, ev }
//  ① 밀린 마감 날마다: 입금(그 시가 전) → 그날 시가 체결 → 그날 종가로 판단 · 자동 적립 · 🔒 확인 ② 오늘 시가 체결 ③ 남은 입금 ④ 🔒 실행 버튼 ⑤ 🚨 현금·다시 시작
//  exec 'live' (v228.174 실전): 판단·계획만 같은 코드로 · 체결은 토스 주문 결과로만 (stocklive.js) → 여기선 시가 체결을 안 함 ('DCA로 그냥 샀으면' 비교만)
export function v1Step(st0, barsBy, now, { live = {}, cfg = v1Cfg({}), exec = 'mock' } = {}) {
  const ev = [], LV = exec === 'live';
  if (!barsBy || !Array.isArray(barsBy.SPXL) || !barsBy.SPXL.length) return { st: st0, ev };
  if (!st0 || typeof st0 !== 'object' || (st0.v !== 1 && st0.v !== 2) || freshV2(st0, cfg)) {
    const st = v1Init({ barsBy, now, cfg });
    if (st) ev.push({ kind: 'start', d: st.lastD, atD: st.startD, cap: cfg.cap });
    return { st, ev };
  }
  let st = structuredClone(st0);
  if (st.v === 1) { st = v1Migrate(st, now, cfg); ev.push({ kind: 'migrate', d: st.lastD, msg: '🔁 예전 SPXL 모의 장부 → 본진 SPXL 칸 (v1.0 30:50:20)' }); }
  st.pend = st.pend || {}; st.lock = st.lock || { n: 0, usd: 0, plan: null, last: null, reqDone: '', alertD: '' }; st.halt = st.halt || { all: false, core: false, swing: false };
  st.dca = st.dca && typeof st.dca === 'object' ? st.dca : { since: '', done: [] }; st.bh = st.bh || {}; st.trades = st.trades || []; st.eq = st.eq || []; st.deps = st.deps || [];
  const ver = v1Version();
  if (st.ver !== ver) { ev.push({ kind: 'decide', msg: '전략 바뀜 → 증명 처음부터', d: st.lastD }); st.ver = ver; st.proof = null; }
  // 🔁 자동 적립 켬/끔 (켠 날부터 · 지난달은 소급 안 함)
  if (cfg.dcaUSD > 0 && !st.dca.since) st.dca.since = etDate(now); else if (!(cfg.dcaUSD > 0)) st.dca.since = '';
  st.swingMode = cfg.swingMode;
  // ✂ 액면분할 (종목마다 · 지난번 본 날 종가가 분할 비율만큼 달라졌으면)
  for (const s of V1.syms) {
    const lp = st.px?.[s], seen = lp?.d ? (barsBy[s] || []).find(b => b.d === lp.d) : null;
    const r = seen && lp.c > 0 ? stkSplitGuess(lp.c, seen.c) : null;
    if (!r || r === 1) continue;
    if (LV) { st.splitQ = st.splitQ || {}; st.splitQ[s] = { r, d: seen.d, at: now }; } // 🔴 v228.177 실전: 장부 수량은 토스가 분할을 반영할 때 맞춤 (stocklive 장부 맞추기 · 토스 늦어도 안 막음)
    else for (const [w, x] of V1.keys) if (x === s) { const b = st.w[w][s]; if (b.qty > 0) { b.qty = r8(b.qty * r); b.avgCost = r6(b.avgCost / r); } }
    if (st.bh[s]?.qty > 0) st.bh[s].qty = r8(st.bh[s].qty * r);
    st.px[s] = { d: seen.d, c: seen.c }; ev.push({ kind: 'decide', msg: `✂ ${s} 액면분할 ${splitLabel(r)} 맞춤`, d: seen.d });
  }
  const R = v1Ratios(cfg), idx = {}, need = v1Need(st, cfg);
  for (const s of V1.syms) if (Array.isArray(barsBy[s])) idx[s] = new Map(barsBy[s].map((b, i) => [b.d, i]));
  const dates = [...new Set(V1.syms.flatMap(s => (barsBy[s] || []).filter(b => b.d > st.lastD && barFinal(b.d, now)).map(b => b.d)))].sort();
  const known = new Set([...st.deps.map(x => x.id), ...(Array.isArray(st.depSeen) ? st.depSeen : [])]); // 🔴 v228.177 실전 장부 맞추기 때 이미 토스 잔고에 들어 있던 입금 (두 번 안 셈)
  const newDeps = cfg.deps.filter(x => !known.has(x.id)).map(x => { const at = Math.min(x.at, now); let F = firstFillDay(at); if (!F || F <= st.lastD) F = null; return { ...x, at, F, done: false }; });
  const credit = (upto, atD = null) => { for (const x of newDeps) if (!x.done && (upto == null || (x.F && x.F <= upto))) { stkDeposit(st, { id: x.id, usd: x.usd, at: x.at, source: 'manual' }, { cfg, now, atD: atD || x.F || firstFillDay(now), ev }); x.done = true; } };
  let broke = false;
  for (const d of dates) {
    const bar = s => { const i = idx[s]?.get(d); return i == null ? null : barsBy[s][i]; };
    if (need.some(s => !bar(s)) && now - decideAt(d) < MOCK_T.staleH * 3600e3) { broke = true; break; } // 그날 봉이 아직 안 온 종목 → 조금 뒤 다시 (12시간 넘으면 있는 것만)
    credit(d);
    if (LV) bhDay(st, d, s => bar(s)?.o); else fillDay(st, d, s => bar(s)?.o, fillAt(d) ?? now, ev);
    const pend0 = JSON.stringify(st.pend);
    const hold = {};
    for (const s of V1.syms) { const b = bar(s); if (!b) continue; st.px[s] = { d, c: b.c }; const dc = smaAt(barsBy[s], idx[s].get(d)); if (dc) { st.dec[s] = { d, ...dc }; hold[s] = dc.hold; } }
    autoDca(st, d, cfg, now, ev);
    const atD = nextUsOpenDay(d);
    swingCash(st, R);
    for (const [w, s] of V1.keys) planBucket(st, w, s, R, atD, d);
    const plan = st.halt.all ? null : lockPlan(st, d, atD);
    st.lock.levPct = r2(v1Value(st).levPct); st.lock.plan = null;
    if (plan) { ev.push({ kind: 'lock', mode: cfg.lockMode, ...plan }); if (cfg.lockMode === 'auto') applyLock(st, plan, atD); else st.lock.plan = plan; }
    planEv(st, JSON.parse(pend0), d, ev);
    ev.push({ kind: 'decide', d, hold, act: Object.fromEntries(Object.entries(st.pend).map(([k, p]) => [k, p.act])) });
    st.lastD = d; st.eq.push(eqRow(st, d));
  }
  if (st.eq.length > MOCK_T.keepEq) st.eq.splice(0, st.eq.length - MOCK_T.keepEq);
  // ② 오늘 시가 (오늘 봉은 아직 확정 전 · 5분봉 또는 일봉의 오늘 시가)
  const today = etDate(now), fa = fillAt(today);
  const tb = s => (barsBy[s] || []).find(b => b.d === today);
  const openOf = s => (live?.[s]?.d === today && live[s].open > 0 ? live[s].open : tb(s)?.o > 0 ? tb(s).o : null);
  const pxNow = s => (live?.[s]?.d === today && live[s].px > 0 ? live[s].px : tb(s)?.c > 0 ? tb(s).c : null);
  if (!broke && fa != null && now >= fa && today > st.lastD) { credit(today); if (LV) bhDay(st, today, openOf); else fillDay(st, today, openOf, fa, ev); }
  // ③ 남은 입금 (다음 시가에)
  credit(null);
  // ④ 🔒 '수익 확정 실행' (알림 + 버튼 방식 · 마지막 마감 계획 그대로 · 다음 개장 시가)
  if (cfg.lockReq && cfg.lockReq !== st.lock.reqDone) {
    st.lock.reqDone = cfg.lockReq;
    const fresh = st.lock.plan && !st.halt.all ? lockPlan(st, st.lock.plan.d, firstFillDay(now)) : null; // 🐞 v228.174 누른 때 모습으로 다시 계산 (그새 체결된 매수·이탈 반영)
    if (fresh) { const p0 = structuredClone(st.pend); applyLock(st, fresh, firstFillDay(now)); planEv(st, p0, st.lastD, ev); ev.push({ kind: 'lockrun', d: fresh.d, ex: fresh.ex }); st.lock.plan = null; }
    else if (st.lock.plan) { st.lock.plan = null; ev.push({ kind: 'decide', msg: '🔒 수익 확정: 할 일 없음 (지금은 80% 안 넘음)', d: st.lastD }); }
    else ev.push({ kind: 'decide', msg: '🔒 수익 확정: 할 일 없음 (80% 안 넘음)', d: st.lastD });
  }
  // ⑤ 🚨 현금 (범위: 스윙만 · 본진만 · 전부 = 레버리지 전부 · 🏦 금고 VOO 는 절대 안 팖) · ▶ 다시 시작
  const sess = usDaySessions(today), inReg = !LV && !!sess && now >= sess.open && now < sess.close && fa != null && now >= fa;
  const SC = V1_SC;
  for (const sc of ['all', 'core', 'swing']) {
    if (!cfg.halt[sc] || st.halt[sc]) continue;
    st.halt[sc] = true; st.halt.at = now; ev.push({ kind: 'halt', scope: sc, d: today, msg: `📡 지훈: 🚨 ${sc === 'all' ? '레버리지 전부 (VOO 금고는 그대로)' : sc === 'core' ? '본진만' : '스윙만'} 현금` });
    for (const [w, s] of V1.keys) {
      if (!SC[sc].includes(w)) continue;
      const k = kOf(w, s), b = st.w[w][s], p = st.pend[k];
      if (p && p.act !== 'sell') delete st.pend[k];
      if (!(b.qty > 0)) continue;
      const px = pxNow(s);
      if (inReg && px && today > st.lastD) { sellQty(st, w, s, b.qty, px, today, now, 'flat', ev); delete st.pend[k]; } else { st.pend[k] = { act: 'sell', atD: LV ? firstLiveDay(now) : firstFillDay(now), sigD: 'flat', why: 'flat' }; ev.push({ kind: 'plan', k, sym: s, act: 'sell', why: 'flat', d: today, atD: st.pend[k].atD }); }
    }
  }
  for (const sc of ['all', 'core', 'swing']) {
    if (cfg.halt[sc] || !st.halt[sc]) continue;
    st.halt[sc] = false; ev.push({ kind: 'halt', scope: sc, resume: true, d: today, msg: `▶ 다시 시작 (${sc === 'all' ? '전부' : sc === 'core' ? '본진' : '스윙'})` });
    const at = LV ? firstLiveDay(now) : firstFillDay(now);
    for (const [w, s] of V1.keys) {
      if (!SC[sc].includes(w) || halted(st, w)) continue;
      const k = kOf(w, s), b = st.w[w][s];
      if (st.pend[k]?.why === 'flat') delete st.pend[k]; // 아직 안 판 '현금' 은 취소
      if (wants(st, w, s, R)) { if (b.cash >= V1.minUSD) pendBuy(st, w, s, at, 'resume'); } else if (b.qty > 0) st.pend[k] = { act: 'sell', atD: at, sigD: st.dec?.[w === 'swing' ? 'SPXL' : s]?.d || '', why: WAL_STRAT[w] };
    }
  }
  return { st, ev };
}
// 할 일이 있나 (판단 밀림 · 체결 시각 지남 · 입금 · 🔒 버튼 · 🚨 바뀜 · 자동 적립 켬/끔)
export function v1Due(st, now, cfg = v1Cfg({}), { checkedD = '', checkedFill = '' } = {}) {
  if (!st || (st.v !== 1 && st.v !== 2)) return 'start';
  if (st.v === 1) return 'migrate';
  if (freshV2(st, cfg)) return 'start';
  for (const sc of ['all', 'core', 'swing']) if (!!cfg.halt[sc] !== !!st.halt?.[sc]) return 'halt';
  const ids = new Set([...(st.deps || []).map(x => x.id), ...(Array.isArray(st.depSeen) ? st.depSeen : [])]);
  if (cfg.deps.some(x => !ids.has(x.id))) return 'deposit';
  if (cfg.lockReq && cfg.lockReq !== st.lock?.reqDone) return 'lock';
  if ((cfg.dcaUSD > 0) !== !!st.dca?.since) return 'dca';
  const ld = lastDecided(now);
  if (ld && ld > st.lastD && ld > (checkedD || '')) return 'decide';
  const at = [...Object.values(st.pend || {}).map(p => p.atD), ...Object.values(st.bh || {}).filter(h => h.cash >= V1.minUSD).map(h => h.atD)].filter(Boolean).sort()[0];
  if (at && fillAt(at) != null && fillAt(at) <= now && at > st.lastD && etDate(now) >= at && checkedFill !== at) return 'fill';
  return '';
}
const usd2 = x => `$${(+x || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const qtyS = q => (+q || 0).toFixed(q >= 100 ? 2 : 4).replace(/\.?0+$/, '');
const holdS = (st, s) => { const b = V1.keys.find(([, x]) => x === s); const q = b ? st.w[b[0]][s].qty : 0; return q > 0 ? '보유' : '현금'; };
export function v1Heartbeat(st) {
  if (!st || st.v !== 2) return '';
  const v = v1Value(st), dp = s => pct(st.dec?.[s]?.distPct);
  const sw = (st.swingMode === 'half' ? ['NVDL', 'TSLL'] : ['NVDL']).map(s => `${s} ${holdS(st, s)}`).join(' ');
  return `📈 주식 모의 v1.0: 금고 ${usd(v.wal.vault?.v)} · 본진 SPXL ${holdS(st, 'SPXL')}(${dp('SPXL')}) TQQQ ${holdS(st, 'TQQQ')}(${dp('TQQQ')}) · 스윙 ${sw} · 레버리지 ${Math.round(v.levPct)}% · 모의 ${usd(v.tot)} (DCA로 그냥 ${usd(v.bh)})`;
}
export function v1LockText(e) {
  if (!e) return '';
  return e.mode === 'manual'
    ? `🔒 수익 확정 알림: 레버리지 ${Math.round(e.levPct)}% ≥ 80% → ${usd(e.ex)} 를 팔아 VOO 로 옮길 수 있어요 (카드 '수익 확정 실행' · 모의)`
    : `🔒 수익 확정: 레버리지 ${Math.round(e.levPct)}% ≥ 80% → ${usd(e.ex)} 를 다음 개장 시가에 팔아 VOO 로 (모의)`;
}
const WHY_KO = { vault: '금고', core200: '200일선', swingSPXL: 'SPXL 거름', flat: '🚨', lock: '🔒 확정', s2: 'S2' };
// ── 🃏 v1.0 카드 (짧은 한국말 · 접는 묶음 · 화면은 stockseats.js 가 그림)
export function v1Card(st, now, { src = 'yahoo', note = '', on = true, viewer = false, err = '', cfg = v1Cfg({}), live = false } = {}) {
  const H = st?.v === 2 ? st.halt || {} : {};
  const status = !on ? '주식 모의 꺼짐 (⚙ 📈 주식 모의)' : H.all ? '🚨 레버리지 전부 현금 · 멈춤 (VOO 금고는 그대로 · ▶ 다시 시작 누르면 이어서)' : live ? 'v1.0 🔴 실전 매매 중 · 30:50:20 (토스)' : 'v1.0 모의 매매 중 · 30:50:20';
  const head = [status, `시세 출처: ${SRC_KO[src] || '야후'}${note ? ` (${note})` : ''}`];
  if (!H.all && H.core) head.push('🚨 본진만 현금 · 본진 멈춤');
  if (!H.all && H.swing) head.push('🚨 스윙만 현금 · 스윙 멈춤');
  if (viewer) head.push('☁️ 서버가 모의 매매 중 · 이 폰은 보기만');
  if (err) head.push(`⚠ ${err}`);
  const btnsH = [
    H.swing ? { id: 'stk-resume-swing', t: '▶ 스윙 다시' } : { id: 'stk-flat-swing', t: '🚨 스윙만 현금' },
    H.core ? { id: 'stk-resume-core', t: '▶ 본진 다시' } : { id: 'stk-flat-core', t: '🚨 본진만 현금' },
    H.all ? { id: 'stk-resume', t: '▶ 다시 시작' } : { id: 'stk-flat', t: '🚨 전부 현금 (레버리지만 · VOO 금고는 그대로)' },
  ];
  if (!st || st.v !== 2) return { status, head: [...head, on ? '⏳ 첫 일봉 받는 중' : ''].filter(Boolean), secs: [], btns: on ? [{ id: 'stk-dep', t: '💵 입금 기록' }] : [], halted: !!H.all, badge: '' };
  const v = v1Value(st), tot = v.tot || 0, sh = x => (tot > 0 ? `${Math.round(x / tot * 100)}%` : '—');
  const W = (w, name) => `${WAL_KO[w]} ${name} ${usd(v.wal[w]?.v)} (${sh(v.wal[w]?.v || 0)}) · 대기 ${usd(v.wal[w]?.cash)}`;
  const swNames = cfg.swingMode === 'half' ? 'NVDL/TSLL' : 'NVDL';
  const wallets = [W('vault', 'VOO'), W('core', 'SPXL/TQQQ'), W('swing', swNames), `합계 ${usd(tot)} · 넣은 돈 ${usd(v.dep)} (${pct(v.retPct)})`];
  const hold = [];
  for (const [w, s] of V1.keys) {
    const b = st.w[w][s], dc = st.dec?.[w === 'swing' ? 'SPXL' : s], P = +st.px?.[s]?.c || 0;
    if (w === 'swing' && !(b.qty > 0) && !(b.cash > 0) && !(cfg.swingMode === 'half' || s === 'NVDL')) continue;
    const dist = w === 'vault' ? (st.dec?.VOO ? ` · 200일선 ${pct(st.dec.VOO.distPct)} (참고만)` : '') : ` · ${w === 'swing' ? 'SPXL ' : ''}200일선 ${pct(dc?.distPct)}${dc?.d ? ` (${dc.d.slice(5)})` : ''}`;
    hold.push(b.qty > 0 ? `${s} ${qtyS(b.qty)}주 ${usd(b.qty * P)} · 평단 ${usd2(b.avgCost)}${dist}` : `${s} 현금 ${usd(b.cash)}${dist}`);
  }
  // 🐞 v228.174 배지·비중은 lockPlan 과 같은 '이탈 매도·재진입 뒤' 숫자 (이탈 날 거짓 배지 없음)
  const pj = v1Proj(st), lp = r2(pj.levPct), trimP = Object.values(st.pend || {}).some(p => p.act === 'trim');
  const badge = lp >= V1.lockAt * 100 || trimP || st.lock?.plan ? '🔒 수익 확정' : '';
  const lockL = [`레버리지 ${Math.round(lp)}% (다음 시가 뒤 · 목표 70% · 80% 되면 확정)${badge ? ` · ${badge}${trimP ? ' 예정' : ''}` : ''}`, '비중 = 레버리지(SPXL+TQQQ+NVDL+TSLL) ÷ 전체(VOO + 레버리지 + 모든 대기 현금) · 하루 체크 순서: ① 200일선 이탈 매도 → ② 재진입·입금 매수 → ③ 🔒 (② 매수부터 줄여 VOO 로 · VOO 는 절대 안 팖)', cfg.lockMode === 'manual' ? '방식: 알림 + 버튼 (⚙)' : '방식: 자동 (다음 개장에 팔아 VOO 로 · VOO 매수는 매도 체결 뒤)'];
  if (st.lock?.plan) lockL.push(`계획: ${usd(st.lock.plan.ex)} 팔아 VOO 로 (${st.lock.plan.d} 종가 · ${Math.round(st.lock.plan.levPct)}%)`);
  lockL.push(`지금까지 ${st.lock?.n || 0}번 · ${usd(st.lock?.usd)} VOO 로 확정`);
  const deps = st.deps.slice(-3).reverse().map(x => `${x.d || '—'} ${usd(x.usd)} ${{ auto: '자동', start: '시작', v1: '예전 시작', manual: '수동' }[x.src] || ''}`.trim());
  const dcaL = [cfg.dcaUSD > 0 ? `🔁 자동 적립: 매달 ${cfg.dcaDay}일 ${usd(cfg.dcaUSD)} (그날 뒤 첫 마감 확인 · 다음 시가)` : '🔁 자동 적립 꺼짐 (⚙ 📈 자동 적립 금액)', ...deps.map(x => `💵 ${x}`)];
  const nd = nextDecideAt(now), pe = Object.entries(st.pend || {}), at = pe.map(([, p]) => p.atD).sort()[0];
  const TR = { buy: '매수', sell: '매도', trim: '확정 매도' };
  const nextL = [`다음 판단: KST ${nd ? kstMdHm(nd) : '—'} (마감 20분 뒤)`, at ? `다음 체결: KST ${kstMdHm(fillAt(at))} · ${pe.filter(([, p]) => p.atD === at).map(([k, p]) => `${p.act === 'buy' ? '🤖' : '📡'} ${kSp(k)[1]} ${TR[p.act]}${p.why === 'flat' ? ' 🚨' : ''}`).join(' · ')}` : '다음 체결: 없음'];
  const cmp = [`모의 ${usd(tot)} (${pct(v.retPct, 2)}) vs DCA로 그냥 샀으면 ${usd(v.bh)} (${pct(v.bhPct, 2)})`, `시작 ${st.startD} · 비용 편도 0.13% · 소수점 주 (모의)`];
  if (st.mig) cmp.push('🔁 예전 SPXL 모의 장부를 본진 SPXL 칸으로 옮김');
  const trades = (st.trades || []).slice(-5).reverse().map(x => `${x.side === 'buy' ? STK_BY.buy : STK_BY.sell} ${x.d} ${x.sym || 'SPXL'} ${x.side === 'buy' ? '매수' : '매도'} ${qtyS(x.qty)}주 @ $${(+x.px || +x.fillPx || 0).toFixed(2)} · ${WHY_KO[x.why] || ''}${fin(x.netPct) ? ` · ${pct(x.netPct, 2)}` : ''}`);
  const btns = [{ id: 'stk-dep', t: '💵 입금 기록' }];
  if (cfg.lockMode === 'manual' && st.lock?.plan && !H.all) btns.push({ id: 'stk-lock', t: '🔒 수익 확정 실행' });
  return {
    status, head, badge, halted: !!H.all, halt: { ...H },
    secs: [
      { h: '💼 지갑 (30:50:20)', open: true, lines: wallets },
      { h: '📍 보유 · 200일선', open: true, lines: hold },
      { h: '🔒 수익 확정', open: !!badge, lines: lockL },
      { h: '💵 적립', lines: dcaL },
      { h: '🕒 다음', lines: nextL },
      { h: '📊 비교', lines: cmp },
      { h: '🧾 거래 (최근 5)', lines: trades.length ? trades : ['아직 없음'] },
      { h: '📏 증명', lines: v1ProofLines(st, now) },
    ],
    btns: [...btns, ...btnsH],
  };
}
// 🧠 v228.174 아이 하루 요약 글 (모의·실전 같은 모양)
export function stkSummary(st, t, { mode = '모의', late = false, tax = null, skip = 0 } = {}) {
  const P = s => +st?.px?.[s]?.c || 0, rows = [];
  for (const [w, s] of V1.keys) { const b = st.w[w][s]; if (b.qty > 0) rows.push({ sym: s, qty: b.qty, avg: b.avgCost, px: P(s), dist: st.dec?.[s]?.distPct }); }
  const v = v1Value(st), pj = v1Proj(st), cash = V1.keys.reduce((a, [w, s]) => a + st.w[w][s].cash, 0);
  const since = t - 2 * 864e5, orders = (st.trades || []).filter(x => +x.t >= since).map(x => `${x.side === 'buy' ? STK_BY.buy : STK_BY.sell} ${x.sym} ${x.side === 'buy' ? '매수' : '매도'}`);
  const plans = Object.entries(st.pend || {}).map(([k, p]) => planText({ k, sym: kSp(k)[1], act: p.act, why: p.why, usd: p.act === 'buy' ? st.w[kSp(k)[0]][kSp(k)[1]].cash : 0, lock: p.lock }));
  // 🔴 v228.177 실전 요약: 💱 환전 필요 · 기록 안 된 달러 · 토스 조회 실패 · 실전 건강 · 📒 실현손익 · 줄인 알림
  const L = mode === '실전' ? st.live || null : null, live = [];
  if (L) {
    if (L.fxNeed > 0) live.push(`💱 환전 필요: ${usd2(L.fxNeed)} (토스 앱에서 원화 → 달러)`);
    if (L.extra > 0) live.push(`💵 기록 안 된 달러 ${usd2(L.extra)} (입금이면 '이번 달 적립' 으로 기록)`);
    if (L.snapErr) live.push(`⚠ 토스 조회 실패: ${String(L.snapErr).split(':').slice(1).join(':').slice(0, 60) || '오류'}`);
    const open = Object.values(L.orders || {}).filter(o => !o.final).length;
    live.push(`실전 건강: 토스 확인 성공 ${L.okAt ? `KST ${kstMdHm(L.okAt)}` : '—'} · 오늘 주문 ${L.day?.n || 0}건 · 체결 기다림 ${open}건${L.mis > 0 ? ' · 장부≠토스 한 번 (다시 봄)' : ''}`);
    if (tax) live.push(taxLine(tax, t));
    if (skip > 0) live.push(`같은 알림 ${skip}건은 줄임 (하루 한 번만)`);
  }
  return aiSummaryText({ mode, when: kstMdHm(t), late, rows, cash, tot: v.tot, dep: v.dep, levPct: pj.levPct, orders, plans, block: st.live?.block?.why || '', live, sick: L?.on ? (liveSick(L, t) || (L.check && L.check.ok === false ? `토스 확인 안 됨 (${String(L.check.why || '').slice(0, 40)}) · 주문·손절 못 냄` : '')) : '' }); // 검토: 토스 확인 ✗ 이면 '정상 작동 ✅' 아님
}
// 🔑 v228.174 카드에 실전 묶음 (모드 배지 · 토스 확인 · 한도 · 아이 막기 · 요약 시각 · 최근 주문 · 실전 켜기/끄기)
// 🔴 v228.177 폰에 보낼 실전 장부 숫자 (지갑 3개·종목 수량·평단·값·넣은 돈 · 키·계좌·주문 번호 없음)
export function liveLed(st, t = Date.now()) {
  if (!st || st.v !== 2 || !st.w) return null;
  const v = v1Value(st), P = s => +st.px?.[s]?.c || 0;
  const hold = V1.keys.filter(([w, s]) => st.w[w][s].qty > 0).map(([w, s]) => ({ w, sym: s, qty: st.w[w][s].qty, avg: st.w[w][s].avgCost, px: P(s) }));
  return { at: t, tot: v.tot, dep: v.dep, lev: r2(v.levPct), wal: Object.fromEntries(['vault', 'core', 'swing'].map(w => [w, { v: v.wal[w]?.v || 0, cash: v.wal[w]?.cash || 0 }])), hold };
}
// 폰 카드: 서버 실전 장부 숫자 → 줄 (🔴 실전 장부 (토스))
export function liveLedLines(led, dec = {}) {
  if (!led) return [];
  const tot = +led.tot || 0, sh = x => (tot > 0 ? `${Math.round(x / tot * 100)}%` : '—');
  const nm = { vault: 'VOO', core: 'SPXL/TQQQ', swing: 'NVDL/TSLL' };
  const out = ['vault', 'core', 'swing'].map(w => `${WAL_KO[w]} ${nm[w]} ${usd(led.wal?.[w]?.v)} (${sh(+led.wal?.[w]?.v || 0)}) · 대기 ${usd(led.wal?.[w]?.cash)}`);
  out.push(`합계 ${usd(tot)} · 넣은 돈 ${usd(led.dep)}${+led.dep > 0 ? ` (${pct((tot / led.dep - 1) * 100)})` : ''} · 레버리지 ${Math.round(+led.lev || 0)}%`);
  for (const h of led.hold || []) { const dc = dec?.[h.w === 'swing' ? 'SPXL' : h.sym]; out.push(`${h.sym} ${qtyS(h.qty)}주 ${usd(h.qty * h.px)} · 평단 ${usd2(h.avg)}${h.w !== 'vault' && dc ? ` · ${h.w === 'swing' ? 'SPXL ' : ''}200일선 ${pct(dc.distPct)}` : ''}`); }
  if (!(led.hold || []).length) out.push('보유 없음 (전부 대기 현금)');
  if (led.at) out.push(`☁️ 서버 실전 장부 · KST ${kstMdHm(led.at)} 기준 · 이 폰은 보기만`);
  return out;
}
export const STK_LIVE_NOTE = '🔴 실전: 토스에 실제 주문 (서버 앱만 · 규칙 주문은 자동)';
export function stkLiveCard(cd, { c = {}, lc = liveCfg(c), stL = null, isLive = false, check = null, need = '', t = Date.now(), tax = null, tot: tot0 = null } = {}) {
  const A = aiCfg(c), tot = tot0 != null ? tot0 : stL?.v === 2 && stL.w ? v1Value(stL).tot : 0;
  const lines = liveLines(stL || {}, { check, cfg: c, now: t, tax: isLive || tax ? tax : null });
  if (lc.on && !isLive) lines.splice(1, 0, `⏳ 실전 켜는 중: ${need || liveGate({ on: true, check, st: stL }).why || '확인 중'}`);
  lines.push(aiLimitLine(tot, A), AI_HARD_LINE, `${AI_BY} 요약 시각: ${A.sumAt === 'off' ? '끔' : `매일 KST ${A.sumAt}`} (⚙ 아침 요약 시각)`, '승인 단계 없음: 규칙 주문은 늘 자동 · 실전 켜기 = 토스 확인 ✅ + 두 번 확인 + 장부 맞춤');
  const btns = [{ id: 'stk-toss-chk', t: '🔑 토스 확인' }, lc.on ? { id: 'stk-live-off', t: '🟢 실전 끄기 (바로 모의)' } : { id: 'stk-live-on', t: '🔴 실전 켜기' }];
  if (lc.on && (!stL?.live || stL.live.block?.code === 'reconcile' || !isLive)) btns.push({ id: 'stk-live-adopt', t: '🧾 토스 잔고로 장부 맞추기' });
  if (stL?.live?.block) btns.push({ id: 'stk-ai-resume', t: '▶ 다시 시작 (아이)' });
  return { ...cd, note: isLive ? STK_LIVE_NOTE : lc.on ? '⏳ 실전 켜는 중 · 아직 실제 주문 없음 (모의)' : '', mode: isLive ? '실전' : '모의', head: [`${isLive ? '🔴 실전' : '🟢 모의'}${isLive && stL?.live?.block ? ' · 🚨 주문 멈춤' : ''}`, ...(cd.head || [])], secs: [{ h: '🔑 토스 실전 · 🧠 아이', open: lc.on || !!stL?.live?.block, lines }, ...(cd.secs || [])], btns: [...(cd.btns || []), ...btns], live: isLive };
}
const RULE_SELL = x => x.side === 'sell' && fin(x.netPct) && (x.why === 'core200' || x.why === 'swingSPXL' || x.why === 's2');
export function v1ProofLines(st, now) {
  try { const r = stkProofJudge((st?.trades || []).filter(RULE_SELL), null, now, st?.proof || null, proofParams(st?.ver)); return [`📏 증명: ${r.state} · ${r.reasons.join(' · ')}`]; } catch { return ['📏 증명: —']; }
}

// 기록 한 줄 (stockLog 종류 · 비밀 없음)
const EV_KIND = { plan: 'signal', start: 'decide', migrate: 'decide', decide: 'decide', fill: 'fill', deposit: 'order', lock: 'signal', lockrun: 'order', locked: 'fill', halt: 'decide', error: 'error' };
export function evMsg(e) {
  if (e.kind === 'plan') return planText(e);
  if (e.kind === 'fill') return `${stkBy(e)}: ${e.wal ? WAL_KO[e.wal] + ' ' : ''}${e.sym || ''} ${e.side === 'buy' ? '매수' : '매도'} ${qtyS(e.qty)}주 @ ${e.px} (${WHY_KO[e.why] || e.why || ''})${e.live ? ' · 실전' : ''}`;
  if (e.msg) return e.msg;
  if (e.kind === 'start') return `모의 시작 v1.0 30:50:20 · 첫 입금 $${e.cap}`;
  if (e.kind === 'fill') return `${e.wal ? WAL_KO[e.wal] + ' ' : ''}${e.sym || ''} ${e.side === 'buy' ? '매수' : '매도'} ${qtyS(e.qty)}주 @ ${e.px} (${WHY_KO[e.why] || e.why || ''})`;
  if (e.kind === 'deposit') return `💵 입금 $${e.usd} (${e.src}) → 금고 $${e.parts?.vault} · 본진 $${e.parts?.core} · 스윙 $${e.parts?.swing} · ${e.d} 시가`;
  if (e.kind === 'lock') return v1LockText(e);
  if (e.kind === 'lockrun') return `${STK_BY.sell}: 🔒 수익 확정 실행 → $${e.ex} 다음 개장 시가에 VOO 로`;
  if (e.kind === 'locked') return `${STK_BY.sell}: 🔒 수익 확정 $${e.usd} → 금고 VOO`;
  if (e.kind === 'decide') return `판단 ${Object.entries(e.hold || {}).map(([s, h]) => `${s} ${h ? '위' : '아래'}`).join(' · ')}`;
  return String(e.kind || '');
}
// ── 🏃 돌리기 (main.js 가 부름 · 모든 일은 stkSandbox 안 · 코인 매매로 안 던짐)
//  io: { load, save } (store.js) · cfg(): 설정 · writer(): 이 기계가 모의 장부를 쓰나 · base(): 전달 서버 주소 · relayKey()
//  tossKey(): 서버에 토스 키가 있나 (true · false · null) · tg(text, key): 텔레그램 (notify.js tgSend · 꺼짐·조용함은 거기서)
//  🔑 v228.174 tossRun(op, arg): 서버 runner 가 서버 앱 크롬에만 넣어 준 토스 길 (폰에는 없음 → 폰은 절대 주문 못 함) · 시세(캔들)도 이 길 (예전 GET 전달 길은 토큰이 없어 실패했음)
//  lateOk(): 이 폰이 늦은 요약을 보내도 되나 (서버가 꺼져 있을 때만 · '(늦음)')
export function makeStockMock({ io, cfg = () => ({}), writer = () => false, base = () => '', relayKey = () => '', tossKey = async () => null, coinBlk = null, tg = () => {}, fetchImpl = (...a) => globalThis.fetch(...a), now = () => Date.now(), setI = setInterval, clrI = clearInterval, onChange = () => {}, tossRun = null, lateOk = () => false, onVisit = () => {}, tgLate = null } = {}) {
  if (STOCK_MODE !== 'mock' || LIVE_ALLOWED !== false) throw new Error('📈 주식 기본은 모의 (실전은 카드의 실전 켜기 관문으로만)');
  const M = { timer: null, busy: false, nextAt: 0, errN: 0, err: '', src: 'yahoo', note: '', toss: { at: 0, ok: false, key: null }, checkedD: '', checkedFill: '', bars: null, barsAt: 0, last: 0 };
  const KRL = makeStockKr({ io, cfg: () => { try { return cfg() || {}; } catch { return {}; } }, writer, tossRun, tg: (x, k) => tg(x, k), onVisit: x => onVisit(x), now }); // 🇰🇷 v228.183
  stkCacheRegister('stockMockBars', { rows: () => (M.bars ? Object.values(M.bars).reduce((a, b) => a + (b?.length || 0), 0) : 0), drop: () => { M.bars = null; M.barsAt = 0; } });
  const ld = () => { try { const v = io.load(MOCK_KEY, null); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch { return null; } };
  const log = (row, t) => { try { io.save(LOG_KEY, stockLogPush(io.load(LOG_KEY, []), row, t)); } catch { /* 기록만 */ } };
  const C = () => { try { return cfg() || {}; } catch { return {}; } };
  const on = () => C().stockMock !== false;
  const get = async path => {
    const b = base(); if (!b) throw new Error('⚙ 서버 고정 IP 가 없어요 (시세는 전달 서버로)');
    const r = await fetchImpl(b + path, { headers: { 'x-relay-key': String(relayKey() || '') }, cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(MOCK_T.timeoutMs) });
    if (!r.ok) { const e = new Error(r.status === 404 ? '서버에 시세 길 없음 (서버 업데이트 필요)' : r.status === 400 ? '서버 종목 목록이 예전 것 (서버 업데이트 필요 · v1.0 은 VOO·NVDL·TSLL 도 받음)' : r.status === 403 ? '서버 비밀번호가 달라요' : `시세 응답 ${r.status}`); e.status = r.status; throw e; }
    return r.json();
  };
  const yahoo = async sym => yhBars(await get(YH_PATH.chart(sym)));
  const toss = async sym => {
    if (typeof tossRun === 'function') { // 🔑 v228.174 서버 runner 길 (토큰은 runner 가 넣음)
      const a = await tossRun('candles', { sym }); if (!a?.ok) throw new Error('토스 시세 못 받음');
      const nb = a.j?.result?.nextBefore, b = nb ? await tossRun('candles', { sym, before: nb }) : null;
      return [a.j, b?.ok ? b.j : null].filter(Boolean);
    }
    const p1 = await get(`${TOSS_CANDLES}?symbol=${sym}&interval=1d&count=200&adjusted=true`);
    const nb = p1?.result?.nextBefore;
    const p2 = nb ? await get(`${TOSS_CANDLES}?symbol=${sym}&interval=1d&count=200&adjusted=true&before=${encodeURIComponent(nb)}`) : null;
    return [p1, p2].filter(Boolean);
  };
  // 시세 고르기: 토스 키가 서버에 있으면 6시간에 한 번 토스를 야후와 비교 → 맞으면 토스 · 아니면 야후
  // 🔑 v228.181 토스 키 있으면 토스 시세가 기본 · 야후는 토스 실패 때 대신 + 6시간에 한 번 검산 (달라도 토스 사용 · 알림만)
  async function bars(sym, t) {
    let key = null; try { key = typeof tossRun === 'function' ? true : await tossKey(); } catch { key = null; }
    if (key !== true) { M.src = 'yahoo'; M.note = key === false ? TOSS_NOTE.nokey : ''; return yahoo(sym); }
    let pg = null; try { pg = await toss(sym); } catch { pg = null; }
    if (pg) {
      if (M.toss.key !== true || !M.toss.mode || t - M.toss.at > MOCK_T.tossProbeMs) {
        let yb = null; try { yb = await yahoo(sym); } catch { yb = null; }
        let md = ''; if (yb) for (const m of TOSS_DAY_MODES) { if (tossAgrees(tossBars(pg, m), yb)) { md = m; break; } }
        M.toss = { at: t, ok: true, key: true, mode: md || M.toss.mode || TOSS_DAY_MODES[0], diff: !!yb && !md };
        log({ kind: 'quote', sym, msg: M.toss.diff ? '토스 시세 사용 (야후와 다름 · 토스 기준)' : '토스 시세 사용', data: { src: 'toss', diff: M.toss.diff } }, t);
      }
      try { const tb = tossBars(pg, M.toss.mode); if (tb.length >= 201) { M.src = 'toss'; M.note = M.toss.diff ? TOSS_NOTE.diff : TOSS_NOTE.ok; return tb; } } catch { /* 아래 */ }
    }
    if (!(t - (M.tossFailAt || 0) < MOCK_T.tossProbeMs)) { M.tossFailAt = t; log({ kind: 'quote', sym, msg: '토스 시세 못 받음 → 야후 대신', data: { src: 'yahoo' } }, t); }
    M.src = 'yahoo'; M.note = TOSS_NOTE.check; return yahoo(sym);
  }
  async function step0() {
    const t = now();
    if (!on() || !writer()) return 'skip';
    if (M.busy || t < M.nextAt) return 'wait';
    const cf = v1Cfg(C()), st0 = ld();
    const due = v1Due(st0, t, cf, { checkedD: M.checkedD, checkedFill: M.checkedFill });
    if (!due) return 'idle';
    M.busy = true;
    try {
      // 📥 종목마다 일봉 (VOO SPXL TQQQ NVDL + TSLL 은 반반일 때만) · 입금·버튼·🚨 만이면 30분 안에 받은 것 다시 씀
      const need = v1Need(st0?.v === 2 ? st0 : null, cf);
      let barsBy = M.bars;
      const reuse = ['deposit', 'lock', 'dca', 'halt'].includes(due) && barsBy && t - M.barsAt < 30 * 60e3 && need.every(s => barsBy[s]);
      if (!reuse) { barsBy = {}; for (const s of need) barsBy[s] = await bars(s, t); M.bars = barsBy; M.barsAt = t; }
      const live = {}, today = etDate(t), fa = fillAt(today);
      if (fa != null && t >= fa && (due === 'fill' || due === 'halt')) {
        for (const s of need) { try { const x = yhIntra(await get(YH_PATH.intra(s))); if (x) live[s] = x; } catch { /* 일봉의 오늘 값 */ } }
      }
      const { st, ev } = v1Step(st0, barsBy, t, { live, cfg: cf });
      if (!st) { M.err = '일봉이 모자라요'; M.nextAt = t + MOCK_T.minGapMs; return 'short'; }
      if (st.ver) { const pr = stkProofJudge((st.trades || []).filter(RULE_SELL), null, t, st.proof, proofParams(st.ver)); if (pr.changed) st.proof = pr.st; }
      // 판단이 밀렸는데 그날 봉이 아직 안 옴 → 5분 뒤 다시 · 12시간 넘게 안 오면 (특별 휴장 등) 그날은 넘김
      const ldD = lastDecided(t);
      if (ldD && st.lastD < ldD && t - decideAt(ldD) > MOCK_T.staleH * 3600e3) M.checkedD = ldD;
      if (due === 'fill') { const at0 = Object.values(st.pend || {}).map(p => p.atD).sort()[0]; if (at0 && at0 <= today && Object.values(st0?.pend || {}).some(p => p.atD === at0)) M.checkedFill = at0; } // 오늘 시가를 못 받음 → 확정 일봉 때 (소급 체결)
      for (const e of ev) log({ kind: EV_KIND[e.kind] || 'decide', sym: e.sym || '', by: stkBy(e), msg: evMsg(e), data: { d: e.d, side: e.side, px: e.px, qty: e.qty, usd: e.usd, why: e.why, src: M.src } }, t);
      { const vt = stkVisitText(ev.filter(e => e.d === st.lastD || e.d === etDate(t))); if (vt) try { onVisit(vt); } catch { /* 그림만 */ } } // 📡 지훈 B1 들름
      st.src = M.src; st.srcNote = M.note; // 보기만 폰도 서버가 쓴 시세 출처를 봄
      io.save(MOCK_KEY, st);
      // 🔒 수익 확정 알림 (그 마감 날 한 번 · 텔레그램 + 카드 배지)
      for (const e of ev.filter(x => x.kind === 'lock')) {
        if (st.lock.alertD === e.d) continue;
        try { tg(v1LockText(e), `stklock:${e.d}`); } catch { /* 알림만 */ }
        st.lock.alertD = e.d; io.save(MOCK_KEY, st);
      }
      // 💓 하루 한 줄 (마지막 판단 날만 · 같은 날 두 번 없음)
      if (st.lastD && st.lastD !== st.hbD && ev.some(e => e.kind === 'decide' && e.hold && e.d === st.lastD)) {
        try { tg(v1Heartbeat(st), `stkmock:${st.lastD}`); } catch { /* 알림만 */ }
        st.hbD = st.lastD; io.save(MOCK_KEY, st);
      }
      M.err = ''; M.errN = 0; M.nextAt = t + (v1Due(st, t, cf, { checkedD: M.checkedD, checkedFill: M.checkedFill }) ? MOCK_T.minGapMs : 0);
      try { onChange(st); } catch { /* 화면만 */ }
      return due;
    } catch (e) {
      M.errN++; M.err = String(e?.message || e).slice(0, 80);
      M.nextAt = t + Math.min(MOCK_T.errMaxMs, MOCK_T.minGapMs * 2 ** Math.min(4, M.errN - 1));
      if (M.errN <= 3 || M.errN % 10 === 0) log({ kind: 'error', sym: '', msg: `시세 못 받음: ${M.err}` }, t);
      return 'err';
    } finally { M.busy = false; }
  }
  // ═══ 🔑 v228.174 실전 (서버 앱 페이지만 · 기본 꺼짐) + 🧠 아이 하루 요약 ═══
  const ldL = () => { try { const v = io.load(LIVE_KEY, null); return v && typeof v === 'object' && v.v === 2 ? v : null; } catch { return null; } };
  const svL = st => { try { io.save(LIVE_KEY, st); } catch { /* 저장 */ } };
  const LV = { check: null, checkAt: 0, nextAt: 0, busy: false, need: '', err: '', ctlKey: '', gate: null };
  const tgs = (t, k) => { try { return tg(t, k); } catch { return false; } };
  // 🔴 v228.177 📒 연간 실현손익 (따로 칸 · 장부 맞추기로 안 지워짐 · 실전 장부에도 사본) · 같은 알림 하루 한 번 (줄인 수는 요약에)
  const TAX_KEY = 'stockLiveTax', MSG_KEY = 'stockLiveMsg';
  const ldTax = (stL = null) => { let v = null; try { v = io.load(TAX_KEY, null); } catch { v = null; } return v && typeof v === 'object' && v.years ? v : stL?.taxCopy && typeof stL.taxCopy === 'object' && stL.taxCopy.years ? stL.taxCopy : null; };
  const ldMsg = () => { try { const v = io.load(MSG_KEY, null); return v && typeof v === 'object' ? v : null; } catch { return null; } };
  // 🔴 v228.177 토스 확인은 한 번에 하나 (폰 '토스 확인' 과 실전 확인이 겹쳐도 runner 를 한 번만 부름)
  let checkP = null;
  const checkOnce = () => (checkP ||= Promise.resolve().then(() => tossRun('check')).finally(() => { checkP = null; }));
  // 🔴 v228.176 켜는 길 단계 (토스 확인 ✗ · 장부 맞추기 · 모의 일봉 · 🔴 시작) → 바뀔 때만 텔레그램 한 번 (다시 열려도 안 겹침)
  const GATE_KEY = 'stockLiveGate';
  //  검토: 토스 확인이 잠깐씩 흔들려 단계가 왔다 갔다 해도 같은 알림은 3시간에 한 번 (텔레그램 보낸 키 기억)
  const gate = (kind, why, t, quiet = false) => {
    const g = gateMsg(kind, why); if (LV.gate === null) { try { LV.gate = String(io.load(GATE_KEY, '') || ''); } catch { LV.gate = ''; } }
    if (g.key === LV.gate) return;
    LV.gate = g.key; try { io.save(GATE_KEY, g.key); } catch { /* 기억만 */ }
    if (g.msg && !quiet) { tgs(g.msg, `stkgate:${g.key}:${Math.floor(t / (3 * 3600e3))}`); log({ kind: 'signal', msg: g.msg.slice(0, 150), by: AI_BY }, t); }
  };
  async function liveBars(t, need) {
    if (M.bars && t - M.barsAt < 30 * 60e3 && need.every(s => M.bars[s])) return M.bars;
    const by = {}; for (const s of need) by[s] = await bars(s, t); M.bars = by; M.barsAt = t; return by;
  }
  async function live0() {
    const t = now();
    if (typeof tossRun !== 'function' || !writer()) return 'nolive';
    const c = C(), LC = liveCfg(c);
    let stL = ldL();
    if (!LC.on) { LV.need = ''; if (LV.gate !== '') gate('', '', t, true); } // 🔴 v228.176 끄면 켜는 단계 처음부터 (다시 켜면 다시 알림)
    // 🔒 검토: 대표님 단추(실전 끄기 · 장부 맞추기 · 다시 시작)는 기다리는 시간(최대 30분)을 건너뛰고 바로 처리
    const ctl = (!LC.on && (stL?.live?.on || stL?.live?.cancelPend)) || (LC.on && LC.adopt && LC.adopt !== stL?.live?.adoptDone) || (LC.on && LC.resume && stL?.live && LC.resume !== stL.live.resumeDone) || (LC.on && !stL?.live?.on); // 🔴 v228.176 '실전 켜기' 받은 뒤 첫 확인도 바로 (예전: 꺼짐 때 잡은 10분을 기다림)
    const ctlKey = ctl ? `${LC.on}|${LC.adopt}|${LC.resume}|${!!stL?.live?.on}` : '', jump = !!ctl && ctlKey !== LV.ctlKey; // 바뀐 단추마다 한 번만 건너뜀
    if (LV.busy || (t < LV.nextAt && !jump)) return 'wait';
    if (jump) LV.ctlKey = ctlKey;
    LV.busy = true;
    try {
      if (!LC.on) { // '실전 끄기' → 이 앱 열린 주문만 취소 · 바로 모의 (취소 실패면 다음 확인 때 다시)
        if (stL?.live?.on || stL?.live?.cancelPend) {
          const again = !stL.live.on; const r = await liveOff(stL, tossRun, t); svL(r.st);
          const msg = r.ok ? `🟢 실전 끔 → 모의로 · 이 앱이 낸 열린 주문 ${r.n}건 취소${r.wait ? ` (토스가 취소 처리 중 ${r.wait}건)` : ''} (다른 주문은 안 건드림)` : `🚨 ${AI_BY}: 실전 끔 → 모의로 · 그러나 열린 주문 취소 안 됨 (${r.why}${r.fail ? ` · 실패 ${r.fail}건` : ''}${r.left ? ` · 남음 ${r.left}건` : ''}${r.unk ? ` · 확인 중 ${r.unk}건` : ''}) · 2분 뒤 다시 · 급하면 토스 앱에서 취소`;
          if (r.ok || !again) tgs(msg, `stkoff:${r.ok ? 'ok' : 'fail'}:${etDate(t)}`);
          log({ kind: r.ok ? 'order' : 'error', msg: r.ok ? `실전 끔 · 취소 ${r.n}건` : `실전 끔 · 취소 실패 (${r.why})`, by: AI_BY }, t);
          LV.nextAt = t + (r.ok ? 10 * 60e3 : 2 * 60e3); return 'off';
        }
        LV.nextAt = t + 10 * 60e3; return 'off';
      }
      // 🔴 v228.177 실전이 켜져 있는데 토스 확인이 오래 안 됨 → 🚨 하루 한 번 (예전: 며칠 죽어 있어도 '정상 작동 ✅')
      //  검토: 검사는 이번 확인을 해 본 뒤에 (아래 finally) · 서버가 몇 시간 꺼졌다 켜진 첫 확인에 가짜 🚨 가 안 가게
      if (!LV.check || t - LV.checkAt > (LV.check.ok ? 6 * 3600e3 : 10 * 60e3)) { LV.check = await checkOnce(); LV.checkAt = t; }
      const g0 = liveGate({ on: true, check: LV.check, st: stL?.live ? stL : null });
      if (g0.step === 1) { LV.need = `${g0.why}${LV.check?.why ? ` — ${String(LV.check.why).slice(0, 80)}` : ''}`; gate('check', LV.check?.why || '서버 답 없음', t); if (stL?.live?.on) { stL.live.check = { ok: false, why: String(LV.check?.why || '서버 답 없음').slice(0, 80), acct: '', at: LV.checkAt }; svL(stL); } LV.nextAt = t + 10 * 60e3; return 'nocheck'; } // 검토: 요약·카드가 '정상 작동 ✅' 이 아니게
      if (!stL?.live || (LC.adopt && LC.adopt !== stL.live.adoptDone)) {
        if (!LC.adopt || (stL?.live && LC.adopt === stL.live.adoptDone)) { LV.need = g0.why; gate('adopt', '', t); LV.nextAt = t + 2 * 60e3; return 'adopt'; }
        // 🔴 v228.177 오래된 '장부 맞추기' 요청(6시간 넘음)으로는 혼자 맞추지 않음: 장부가 없어졌으면(서버 재설치·크롬 손상) 🚨 만 · 서버가 사본으로 되살림 · 새로 맞추려면 단추 다시
        if (!adoptFresh(LC.adopt, t)) {
          if (stL?.live) { stL.live.adoptDone = LC.adopt; svL(stL); tgs(`🧾 ${AI_BY}: 오래된 '장부 맞추기' 요청은 건너뜀 (지금 장부 그대로 · 필요하면 카드에서 다시 눌러 주세요)`, `stkadoptold:${LC.adopt}`); }
          else {
            const kd = kstDate(t); LV.need = '🚨 실전 장부가 없어요 · 서버가 사본으로 되살리는 중 (새로 맞추려면 🧾 장부 맞추기 다시)';
            tgs(`🚨 ${AI_BY}: 실전 장부가 없어졌어요 (서버 재설치·크롬 기록 손상?) → 혼자 장부 맞추기 안 함 · 주문 멈춤\n서버가 사본으로 되살리면 저절로 이어서 · 아니면 카드 '🧾 토스 잔고로 장부 맞추기' 를 다시 눌러 주세요`, `stklost:${kd}`);
            LV.nextAt = t + 2 * 60e3; return 'lost';
          }
        }
      }
      if (!stL?.live || (LC.adopt && LC.adopt !== stL.live.adoptDone)) {
        const base = ld(); if (!base || base.v !== 2 || !base.lastD) { const bw = M.err || (on() ? '' : '⚙ 주식 모의 꺼짐') || '첫 일봉 받는 중'; LV.need = `모의 장부가 먼저 일봉을 받아야 해요 (${bw})`; gate('base', bw, t); LV.nextAt = t + 5 * 60e3; return 'wait'; }
        const snap = await tossRun('snap'); if (!snap?.ok) { LV.err = String(snap?.why || '토스 조회 실패').slice(0, 80); LV.need = `토스 잔고 조회 실패 (${LV.err})`; gate('snap', LV.err, t); LV.nextAt = t + 5 * 60e3; return 'err'; }
        const old = stL; stL = liveAdopt(snap, base, t, LC); const tx0 = ldTax(old); if (tx0) stL.taxCopy = tx0; svL(stL); gate('live', '', t, true); // 아래 '🔴 실전 시작: 장부 맞춤' 이 알림 · 📒 실현손익은 그대로
        tgs(`🔴 실전 시작: 토스 잔고로 장부 맞춤 (${(snap.hold || []).map(h => `${h.sym} ${+h.qty.toFixed(4)}주`).join(' · ') || '보유 없음'} · 달러 $${Math.round(snap.usd || 0)}) · ${aiLimitLine(v1Value(stL).tot, LC.ai)}`, `stkadopt:${LC.adopt}`);
      }
      if (!stL.live.on) { stL.live.on = true; stL.live.since = t; delete stL.live.cancelPend; }
      LV.need = ''; gate('live', '', t);
      const r = await liveRun({ st: stL, barsBy: await liveBars(t, v1Need(stL, LC)), now: t, cfg: c, toss: tossRun, save: svL });
      r.st.live.check = LV.check ? { ok: !!LV.check.ok, why: LV.check.why || '', acct: LV.check.acct?.mask || '', at: LV.checkAt } : null;
      if (r.real?.length) { const tx = taxAdd(ldTax(r.st), r.real, r.fx); try { io.save(TAX_KEY, tx); } catch { /* 사본은 장부에 */ } r.st.taxCopy = tx; }
      svL(r.st);
      for (const u of r.urgent) { tgs(u, `stkblock:${r.st.live.block?.code}:${etDate(t)}`); log({ kind: 'error', msg: u.slice(0, 150), by: AI_BY }, t); }
      const g = msgGate(ldMsg(), r.notes, kstDate(t)); try { io.save(MSG_KEY, g.seen); } catch { /* 기억만 */ } // 🔴 v228.177 같은 알림은 하루 한 번 (주문·체결 보고는 늘)
      const lines = [...g.send, ...r.rep];
      { const vt = stkVisitText(lines); if (vt) try { onVisit(vt); } catch { /* 그림만 */ } }
      if (lines.length) { tgs(`📈 실전 보고 (KST ${kstMdHm(t)})\n${lines.join('\n')}`, `stklive:${t}`); for (const l of lines) log({ kind: /✅ 체결/.test(l) ? 'fill' : /📤|❌/.test(l) ? 'order' : 'signal', msg: l, by: l.slice(0, 6).includes('📡') ? '📡 지훈' : l.includes(AI_BY) ? AI_BY : '🤖 태민' }, t); }
      const open = Object.values(r.st.live.orders || {}).some(o => !o.final), pendNow = Object.values(r.st.pend || {}).some(p => p.atD <= etDate(t));
      LV.err = ''; LV.nextAt = t + (open || (pendNow && r.st.live.last?.inWin) ? 2 * 60e3 : lastDecided(t) > r.st.lastD ? 5 * 60e3 : 30 * 60e3);
      try { onChange(r.st); } catch { /* 화면만 */ }
      return 'live';
    } catch (e) { LV.err = String(e?.message || e).slice(0, 80); LV.nextAt = t + 10 * 60e3; return 'err'; } finally {
      LV.busy = false;
      // 🔴 v228.177 실전이 켜져 있는데 토스 확인이 오래 안 됨 → 🚨 하루 한 번 (예전: 며칠 죽어 있어도 '정상 작동 ✅') · 검토: 이번 확인 뒤에 봄 · 시각이 없는 예전 장부는 지금부터 셈
      if (LC.on) { try { const s2 = ldL(); if (s2?.live?.on) { if (!(+s2.live.okAt > 0) && !(+s2.live.since > 0)) { s2.live.since = t; svL(s2); } const sk = liveSick(s2.live, t), kd = kstDate(t); if (sk && s2.live.sickD !== kd) { s2.live.sickD = kd; svL(s2); tgs(`🚨 ${AI_BY}: 실전 멈춤 의심 — ${sk}\n(서버 토스 키·허용 IP 확인 · 카드 '🔑 토스 확인')`, `stksick:${kd}`); log({ kind: 'error', msg: `실전 멈춤 의심 — ${sk}`.slice(0, 150), by: AI_BY }, t); } } } catch { /* 알림만 */ } }
    }
  }
  // 🧠 아이 하루 요약 (⚙ 시각 · 한국 시각 · 같은 날 한 번 · 모의에서도 · 서버가 꺼져 있으면 폰이 다음에 켤 때 '(늦음)')
  const SUM_KEY = 'stockSumD';
  // 🚧 v228.223 요약 끝에: 원화 대기 현금 · 코인/주식 막힌 매수 + 이유 TOP 3 (읽기만 · 오류 나도 예전 요약 그대로 · 폰 '늦음' 요약은 서버 기록이 없어 뺌)
  function sumX(t, us, late) {
    if (late) return '';
    const L = [], add = f => { try { const x = f(); if (x) L.push(x); } catch { /* 이 줄만 뺌 */ } };
    add(() => { const c = LV.check, s = KRL.info().snap, a = c?.ok && fin(+c.krw) && c.krw != null ? { v: +c.krw, at: LV.checkAt } : null, b = s?.ok && s.krw != null ? { v: +s.krw, at: s.at || 0 } : null, k = a && b ? (b.at >= a.at ? b : a) : a || b; return bcKrw(k ? k.v : null, k?.at > 0 ? kstMdHm(k.at) : ''); });
    add(() => (typeof coinBlk === 'function' ? coinBlk(t) : ''));
    add(() => bcStockLine(bcStock(KRL.state(), us, t, KR_TAG_KO)));
    return L.length ? `\n${L.join('\n')}` : '';
  }
  function sum0() {
    const t = now(), c = C(), A = aiCfg(c), late = !writer();
    if (late && !lateOk()) return 'skip';
    const kd = kstDate(t), sent = (() => { try { return String(io.load(SUM_KEY, '') || ''); } catch { return ''; } })();
    if (!aiSumDue({ kstDate: kd, kstHm: kstHm(t), sentD: sent, at: A.sumAt })) return 'idle';
    const lv = liveCfg(c).on ? ldL() : null, st = lv?.live?.on ? lv : ld();
    const krL = KRL.sumLines(t); // 🇰🇷 v228.183 국내 3칸 줄 (서버 앱 장부 · 폰 늦은 요약엔 없음)
    if ((!st || st.v !== 2) && !krL.length) return 'idle';
    const isL = !!lv?.live?.on, mg = ldMsg();
    const txt = (st?.v === 2 ? stkSummary(st, t, { mode: isL ? '실전' : '모의', late, tax: isL ? ldTax(lv) : null, skip: mg?.d === kd ? +mg.skip || 0 : 0 }) : `${AI_BY} 요약 (${kstMdHm(t)})${late ? ' (늦음)' : ''}`) + (krL.length ? `\n${krL.join('\n')}` : '') + sumX(t, isL ? lv : null, late);
    // 🔴 v228.177 폰 대체 요약('늦음')은 음소거와 따로 보냄 · 보낸 뒤에 기록 (못 보내면 다음에 다시)
    let ok; try { ok = late && typeof tgLate === 'function' ? tgLate(txt, `stksum:${kd}`) : tg(txt, `stksum:${kd}`); } catch { ok = false; }
    if (ok === false) return 'nosend';
    try { io.save(SUM_KEY, kd); } catch { return 'err'; }
    return 'sum';
  }
  const live = stkSandbox(live0, { name: 'stockLive', now });
  const sum = stkSandbox(sum0, { name: 'stockSum', now });
  const step1 = stkSandbox(step0, { name: 'stockMock', now });
  const krRun = stkSandbox(() => KRL.step(), { name: 'stockKr', now }); // 🇰🇷 v228.183 국내 3칸 (오류는 이 칸만 · 미국·코인 안 막음)
  const step = async () => { const r = await step1(); try { await live(); } catch { /* 실전은 따로 */ } try { await krRun(); } catch { /* 국내는 따로 */ } try { await sum(); } catch { /* 요약만 */ } return r; };
  // 📡 지훈 매도 교육 묶음 (미국 보유·200일선 + 국내 칸 익절·손절·15:20 · 글만 · 오류 나도 카드 그대로)
  const sellSec = (led, dec, krV) => { try { return sellPlanSec({ us: { hold: led?.hold || [], dec: dec || {}, lev: led?.lev, lockAt: V1.lockAt * 100, lockTo: V1.lockTo * 100 }, kr: krV || null, sleeves: [...KR_CFG.sleeves, ...KR_OLD], exit: KR_CFG.exit }); } catch { return null; } };
  const withSell = (r, led, dec, krV) => { const x = sellSec(led, dec, krV); if (x && Array.isArray(r.secs)) r.secs = [...r.secs.slice(0, 2), x, ...r.secs.slice(2)]; return r; };
  const krSec = (v, c) => (!v && krMode(c) === 'off' ? { h: '🇰🇷 국내 3칸 (⚪ 꺼짐)', open: false, lines: ['⚙ 국내 3칸 꺼짐 (켜려면 ⚙ 🇰🇷 국내 3칸)'] } : krCardSec(v));
  return {
    step, liveInfo: () => ({ check: LV.check ? { ok: !!LV.check.ok, why: LV.check.why || '', acct: LV.check.acct, usd: LV.check.usd, krw: LV.check.krw } : null, need: LV.need, err: LV.err, nextAt: LV.nextAt }), liveState: () => ldL(),
    checkNow: async () => { if (typeof tossRun !== 'function') return null; LV.check = await checkOnce(); LV.checkAt = now(); return LV.check; },
    // 🔴 v228.176 폰에 보낼 실전 상태 (서버 앱 · 키·토큰 없음 → stocklivectl slIn 이 한 번 더 다듬음)
    liveView: (t = now()) => {
      const c = C(), lc = liveCfg(c), stL = ldL(), L = stL?.live || null, b = ld();
      const os = Object.values(L?.orders || {}).sort((x, y) => (+y.at || 0) - (+x.at || 0)).slice(0, 5).map(o => ({ side: o.side, sym: o.sym, at: o.at, usd: o.usd, qty: o.qty, status: o.status }));
      return {
        on: lc.on, isLive: lc.on && !!L?.on, need: LV.need, err: LV.err, path: typeof tossRun === 'function',
        check: LV.check ? { ok: !!LV.check.ok, why: LV.check.why || '', acctMask: LV.check.acct?.mask || '', usd: LV.check.usd, krw: LV.check.krw, at: LV.checkAt } : L?.check ? { ok: !!L.check.ok, why: L.check.why || '', acctMask: typeof L.check.acct === 'string' ? L.check.acct : '', at: L.check.at } : null,
        block: L?.block?.why || '', blockCode: L?.block?.code || '', adoptDone: !!lc.adopt && lc.adopt === L?.adoptDone, adoptWait: lc.on && !!lc.adopt && lc.adopt !== L?.adoptDone,
        lastOrders: os, nextAt: LV.nextAt, lastAt: L?.last?.at || 0, mkt: L?.last?.mkt || '', extra: L?.extra || 0, fxNeed: L?.fxNeed || 0,
        okAt: L?.okAt || 0, since: L?.since || 0, mis: L?.mis || 0, led: L?.on ? liveLed(stL, t) : null, tax: (() => { const y = new Date(t + 9 * 3600e3).getUTCFullYear(), Y = ldTax(stL)?.years?.[y]; return Y ? { y, usd: Y.usd, krw: Y.krw, n: Y.n } : null; })(), // 🔴 v228.177 실전 장부 숫자 (수량·값·달러만) · 마지막 토스 성공 · 📒 올해 실현손익
        base: b?.v === 2 && b.lastD ? `모의 일봉 ${b.lastD}` : `모의 일봉 아직 (${M.err || '받는 중'})`,
        mk: (() => { try { return mkOut(lc.on && L?.on ? stL : b); } catch { return []; } })(), // 📈 v228.182 작은 차트 ▲▼ (날짜·종목·사고팖만)
        kr: KRL.view(t), // 🇰🇷 v228.183 국내 3칸 (칸 현금·수량·목표·건너뜀 · 숫자만)
      };
    },
    kick: () => { M.nextAt = 0; return step(); },
    start() { if (!M.timer) { M.timer = setI(() => { step(); }, MOCK_T.tickMs); try { M.timer?.unref?.(); } catch { /* node */ } } return this; },
    stop() { if (M.timer) { clrI(M.timer); M.timer = null; } },
    state: () => ld(),
    barsOf: sym => (M.bars && Array.isArray(M.bars[sym]) && M.bars[sym].length ? M.bars[sym] : null), // 📈 v228.182 작은 차트 (이미 받은 일봉 · 요청 없음)
    card: (t = now(), o = {}) => {
      if (o.srv) { // 🔴 v228.176 ☁️ 서버 모드 폰: 실전 켜짐·켜는 단계·토스 확인·막힘은 서버 상태 그대로 (이 폰 장부·확인 값 아님)
        const sv = o.srv, c = { ...(o.raw || C()), stockLive: sv.on }, lc = liveCfg(c), stV = slLedger(sv), isLive = sv.isLive;
        const st = ld(), cd = v1Card(st?.v === 2 ? st : null, t, { src: st?.src || 'yahoo', note: st?.srcNote || '', on: on(), err: '', cfg: v1Cfg(c), ...o, live: isLive });
        const tx = sv.tax ? { years: { [sv.tax.y]: { usd: sv.tax.usd, krw: sv.tax.krw, n: sv.tax.n } } } : null;
        const r = stkLiveCard(cd, { c, lc, stL: stV, isLive, check: slCheck(sv, o.chk || null), need: slNeed(sv), t, tax: tx, tot: sv.led ? +sv.led.tot || 0 : null });
        const extra = [`☁️ 서버 상태 (${sv.base || '—'})${sv.nextAt > t ? ` · 다음 확인 KST ${kstMdHm(sv.nextAt)}` : ''}`, ...(isLive && !sv.led ? ['☁️ 실전 장부 숫자는 서버에 (서버 앱이 새 버전이 되면 여기 보여요) · 이 폰은 보기만'] : [])];
        if (r.secs?.[0]?.lines) r.secs[0].lines.push(...extra);
        if (isLive && sv.led) { // 🔴 v228.177 실전이면 지갑·보유·합계는 서버 실전 장부 숫자 (이 폰의 모의 장부 아님)
          const keep = (r.secs || []).filter(x => !/^💼 지갑|^📍 보유/.test(x.h)).map(x => (/^🧾 거래|^📊 비교/.test(x.h) ? { ...x, h: `${x.h} · 모의` } : x));
          r.secs = [keep[0], { h: '🔴 실전 장부 (토스)', open: true, lines: liveLedLines(sv.led, st?.dec || {}) }, ...keep.slice(1)];
        }
        r.secs = [...(r.secs || []).slice(0, 1), krSec(sv.kr || null, c), ...(r.secs || []).slice(1)]; // 🇰🇷 v228.183 서버 국내 3칸 상태
        return withSell(r, isLive && sv.led ? sv.led : liveLed(st), st?.dec, sv.kr || null);
      }
      const c = o.raw || C(), lc = liveCfg(c), stL = ldL(), isLive = lc.on && !!stL?.live?.on;
      const st = isLive ? stL : ld(), w = !o.viewer && writer();
      const cd = v1Card(st?.v === 2 ? st : null, t, { src: (w ? M.src : st?.src) || 'yahoo', note: w ? M.note : st?.srcNote || '', on: on(), err: w ? M.err : '', cfg: isLive ? lc : v1Cfg(c), ...o, live: isLive });
      const r = stkLiveCard(cd, { c, lc, stL, isLive, tax: isLive ? ldTax(stL) : null, check: LV.check || stL?.live?.check || null, need: o.need || (typeof tossRun !== 'function' ? '실전은 ☁️ 서버 모드에서만 (서버 앱이 토스 주문 · 이 기계엔 주문 길 없음)' : LV.need), t });
      r.secs = [...(r.secs || []).slice(0, 1), krSec(typeof tossRun === 'function' ? KRL.view(t) : null, c), ...(r.secs || []).slice(1)]; // 🇰🇷 v228.183 국내 3칸 (서버 앱 장부 · 폰 혼자면 '시작 전')
      return withSell(r, liveLed(st, t), st?.dec, typeof tossRun === 'function' ? KRL.view(t) : null);
    },
    kr: KRL, // 🇰🇷 v228.183 국내 3칸 (시험·서버 앱)
    info: () => ({ src: M.src, note: M.note, err: M.err, errN: M.errN, nextAt: M.nextAt, busy: M.busy, toss: { ...M.toss } }),
  };
}
