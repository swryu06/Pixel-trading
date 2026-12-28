// 📈 v228.172 주식 모의매매 시작 (야후 일봉 · 전략 S2 200일선 · 토스 키 들어오면 토스 시세로 자동 전환 시도)
//  모의만: 실전 주문 길 없음 (stockcore STOCK_MODE 'mock' · LIVE_ALLOWED false 그대로) · 토스·야후에는 조회(GET)만
//  S2 (검증한 bt.py 그대로): SPXL 조정 종가 > 200일 단순 이동평균(조정 종가) 이면 보유 · 아니면 현금 (같으면 현금)
//   신호는 그날 정규장 종가로 판단 → 다음 정규장 시가에 모의 체결 (stockCost 수수료·미끄러짐)
//  시계: 정규장 마감 + 20분에 일봉 받아 판단 · 다음 개장 + 5분에 그날 시가로 체결 (휴장일·조기 마감·서머타임은 stockcore 장 시간)
//  다시 켜면: 받은 일봉 역사로 밀린 판단·체결을 그때 값으로 차례로 (날짜마다 한 번만 · 같은 체결 두 번 없음)
//  한 곳만 씀: main.js 가 넘긴 writer() 가 참인 기계만 (코인 텔레그램과 같은 규칙: 서버 모드면 서버 · 아니면 폰) · 나머지는 보기만
//  토스 키 값은 앱에 없음 (서버 상태의 참·거짓만) · 기록(stockLog)엔 비밀 없음 · 오류는 코인 매매로 안 던짐 (stkSandbox)
import { usDay, usDaySessions, nextUsOpenDay, etDate, kstMdHm, stockCost, stockLogPush, LOG_KEY, STOCK_MODE, LIVE_ALLOWED } from './stockcore.js';
import { stkSandbox, stkProofJudge, STK_PROOF, stkSplitGuess, splitLabel, stkCacheRegister } from './stockguard.js';

export const MOCK_KEY = 'stockMock';
export const MOCK_CAP_DEF = 10000;
export const MOCK_T = Object.freeze({ afterCloseMin: 20, afterOpenMin: 5, tickMs: 60e3, minGapMs: 5 * 60e3, errMaxMs: 30 * 60e3, staleH: 12, timeoutMs: 12e3, tossProbeMs: 6 * 3600e3, keepTrades: 200, keepEq: 400 });
// 전달 서버 길 (relay/Caddyfile): 야후 /yahoo/chart/{SYM} (일봉 2년) · /yahoo/intra/{SYM} (오늘 5분봉) · 종목은 이 목록만
export const YH_SYMS = Object.freeze(['SPXL', 'UPRO', 'TQQQ', 'SPXS', 'SPXU', 'SQQQ', 'SPY', 'QQQ']);
export const YH_PATH = Object.freeze({ chart: s => `/yahoo/chart/${s}`, intra: s => `/yahoo/intra/${s}` });
// 토스증권 Open API (공식 명세 openapi.tossinvest.com/openapi-docs/latest/openapi.json · 1.2.32 에서 확인한 조회 길)
//  GET /api/v1/candles?symbol=&interval=1d&count=(≤200)&before=  → result.candles[{timestamp, openPrice, highPrice, lowPrice, closePrice, volume}] (최신 먼저) · result.nextBefore
//  인증: Authorization: Bearer (POST /oauth2/token 으로 받은 토큰) — 앱은 키·토큰을 절대 안 보냄 (전달 서버 /toss/* 는 폰의 Authorization 을 버림 · 서버가 넣어야 함)
//  → 서버가 토큰을 넣기 전엔 토스 조회가 실패(401 등)하고, 그러면 늘 야후로 (확인 필요)
export const TOSS_CANDLES = '/toss/api/v1/candles';
export const SRC_KO = Object.freeze({ yahoo: '야후', toss: '토스' });
export const TOSS_NOTE = Object.freeze({ nokey: '토스 키 없음 → 야후', check: '토스 시세: 확인 필요 → 야후 사용', ok: '토스 시세 확인됨' });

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

// ── 🏃 돌리기 (main.js 가 부름 · 모든 일은 stkSandbox 안 · 코인 매매로 안 던짐)
//  io: { load, save } (store.js) · cfg(): 설정 · writer(): 이 기계가 모의 장부를 쓰나 · base(): 전달 서버 주소 · relayKey()
//  tossKey(): 서버에 토스 키가 있나 (true · false · null) · tg(text, key): 텔레그램 (notify.js tgSend · 꺼짐·조용함은 거기서)
export function makeStockMock({ io, cfg = () => ({}), writer = () => false, base = () => '', relayKey = () => '', tossKey = async () => null, tg = () => {}, fetchImpl = (...a) => globalThis.fetch(...a), now = () => Date.now(), setI = setInterval, clrI = clearInterval, onChange = () => {} } = {}) {
  if (STOCK_MODE !== 'mock' || LIVE_ALLOWED !== false) throw new Error('📈 주식 모의만');
  const M = { timer: null, busy: false, nextAt: 0, errN: 0, err: '', src: 'yahoo', note: '', toss: { at: 0, ok: false, key: null }, checkedD: '', checkedFill: '', bars: null, last: 0 };
  stkCacheRegister('stockMockBars', { rows: () => (M.bars ? M.bars.length : 0), drop: () => { M.bars = null; } });
  const ld = () => { try { const v = io.load(MOCK_KEY, null); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch { return null; } };
  const log = (row, t) => { try { io.save(LOG_KEY, stockLogPush(io.load(LOG_KEY, []), row, t)); } catch { /* 기록만 */ } };
  const C = () => { try { return cfg() || {}; } catch { return {}; } };
  const on = () => C().stockMock !== false;
  const capOf = () => { const v = Number(C().stockMockCapUSD); return Number.isFinite(v) && v >= 100 ? v : MOCK_CAP_DEF; };
  const get = async path => {
    const b = base(); if (!b) throw new Error('⚙ 서버 고정 IP 가 없어요 (시세는 전달 서버로)');
    const r = await fetchImpl(b + path, { headers: { 'x-relay-key': String(relayKey() || '') }, cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(MOCK_T.timeoutMs) });
    if (!r.ok) { const e = new Error(r.status === 404 ? '서버에 시세 길 없음 (서버 업데이트 필요)' : r.status === 403 ? '서버 비밀번호가 달라요' : `시세 응답 ${r.status}`); e.status = r.status; throw e; }
    return r.json();
  };
  const yahoo = async sym => yhBars(await get(YH_PATH.chart(sym)));
  const toss = async sym => {
    const p1 = await get(`${TOSS_CANDLES}?symbol=${sym}&interval=1d&count=200&adjusted=true`);
    const nb = p1?.result?.nextBefore;
    const p2 = nb ? await get(`${TOSS_CANDLES}?symbol=${sym}&interval=1d&count=200&adjusted=true&before=${encodeURIComponent(nb)}`) : null;
    return [p1, p2].filter(Boolean);
  };
  // 시세 고르기: 토스 키가 서버에 있으면 6시간에 한 번 토스를 야후와 비교 → 맞으면 토스 · 아니면 야후
  async function bars(sym, t) {
    let key = null; try { key = await tossKey(); } catch { key = null; }
    if (key !== true) { M.src = 'yahoo'; M.note = key === false ? TOSS_NOTE.nokey : ''; return yahoo(sym); }
    if (M.toss.key !== true || t - M.toss.at > MOCK_T.tossProbeMs) {
      M.toss = { at: t, ok: false, key: true, mode: '' };
      const yb = await yahoo(sym);
      let tb = null; try { const pg = await toss(sym); for (const md of TOSS_DAY_MODES) { const x = tossBars(pg, md); if (!tb) tb = x; if (tossAgrees(x, yb)) { tb = x; M.toss.mode = md; break; } } } catch { tb = null; }
      M.toss.ok = !!tb && !!M.toss.mode;
      log({ kind: 'quote', sym, msg: M.toss.ok ? '토스 시세 확인됨 → 토스' : '토스 시세 확인 필요 → 야후', data: { src: M.toss.ok ? 'toss' : 'yahoo', n: tb ? tb.length : 0 } }, t);
      if (!M.toss.ok) { M.src = 'yahoo'; M.note = TOSS_NOTE.check; return yb; }
      M.src = 'toss'; M.note = TOSS_NOTE.ok; return tb;
    }
    if (!M.toss.ok) { M.src = 'yahoo'; M.note = TOSS_NOTE.check; return yahoo(sym); }
    try { const tb = tossBars(await toss(sym), M.toss.mode); if (tb.length >= 201) { M.src = 'toss'; M.note = TOSS_NOTE.ok; return tb; } } catch { /* 아래 */ }
    M.toss.ok = false; M.src = 'yahoo'; M.note = TOSS_NOTE.check; return yahoo(sym);
  }
  async function step0() {
    const t = now();
    if (!on() || !writer()) return 'skip';
    if (M.busy || t < M.nextAt) return 'wait';
    const c = C(), halt = c.stockMockHalt === true, cap = capOf(), st0 = ld();
    const due = mockDue(st0, t, { halt, cap, checkedD: M.checkedD, checkedFill: M.checkedFill });
    if (!due) return 'idle';
    M.busy = true;
    try {
      const sym = st0?.sym || STK_STRATS.s2.sym;
      const b = await bars(sym, t); M.bars = b;
      let live = null;
      const today = etDate(t), fa = fillAt(today);
      if (fa != null && t >= fa && (due === 'fill' || due === 'halt')) { try { live = yhIntra(await get(YH_PATH.intra(sym))); } catch { live = null; } }
      const { st, ev } = mockStep(st0, b, t, { live, halt, cap });
      if (!st) { M.err = '일봉이 모자라요'; M.nextAt = t + MOCK_T.minGapMs; return 'short'; }
      if (st.ver) { const pr = stkProofJudge((st.trades || []).filter(x => x.side === 'sell' && fin(x.netPct) && x.why !== 'flat'), null, t, st.proof, proofParams(st.ver)); if (pr.changed) st.proof = pr.st; }
      // 판단이 밀렸는데 그날 봉이 아직 안 옴 → 5분 뒤 다시 · 12시간 넘게 안 오면 (특별 휴장 등) 그날은 넘김
      const ldD = lastDecided(t);
      if (ldD && st.lastD < ldD && t - decideAt(ldD) > MOCK_T.staleH * 3600e3) M.checkedD = ldD;
      if (due === 'fill' && st.pending && st.pending.atD === st0?.pending?.atD) M.checkedFill = st.pending.atD; // 오늘 시가를 못 받음 → 확정 일봉 때 (소급 체결)
      for (const e of ev) log({ kind: e.kind === 'start' ? 'decide' : e.kind, sym, msg: e.msg || (e.kind === 'fill' ? `${TR_KO[e.side]} ${e.qty}주 @ ${e.px}` : e.kind === 'start' ? `모의 시작 $${e.cap}` : `판단 ${e.hold ? '보유' : '현금'} ${pct(e.distPct)}`), data: { d: e.d, side: e.side, px: e.px, qty: e.qty, hold: e.hold, distPct: e.distPct, act: e.act, src: M.src } }, t);
      st.src = M.src; st.srcNote = M.note; // 보기만 폰도 서버가 쓴 시세 출처를 봄
      io.save(MOCK_KEY, st);
      // 💓 하루 한 줄 (마지막 판단 날만 · 같은 날 두 번 없음)
      if (st.dec?.d && st.dec.d !== st.hbD && ev.some(e => e.kind === 'decide' && 'hold' in e && e.d === st.dec.d)) {
        try { tg(heartbeatText(st, mockValue(st)), `stkmock:${st.dec.d}`); } catch { /* 알림만 */ }
        st.hbD = st.dec.d; io.save(MOCK_KEY, st);
      }
      M.err = ''; M.errN = 0; M.nextAt = t + (mockDue(st, t, { halt, cap, checkedD: M.checkedD, checkedFill: M.checkedFill }) ? MOCK_T.minGapMs : 0);
      try { onChange(st); } catch { /* 화면만 */ }
      return due;
    } catch (e) {
      M.errN++; M.err = String(e?.message || e).slice(0, 80);
      M.nextAt = t + Math.min(MOCK_T.errMaxMs, MOCK_T.minGapMs * 2 ** Math.min(4, M.errN - 1));
      if (M.errN <= 3 || M.errN % 10 === 0) log({ kind: 'error', sym: 'SPXL', msg: `시세 못 받음: ${M.err}` }, t);
      return 'err';
    } finally { M.busy = false; }
  }
  const step = stkSandbox(step0, { name: 'stockMock', now });
  return {
    step,
    kick: () => { M.nextAt = 0; return step(); },
    start() { if (!M.timer) { M.timer = setI(() => { step(); }, MOCK_T.tickMs); try { M.timer?.unref?.(); } catch { /* node */ } } return this; },
    stop() { if (M.timer) { clrI(M.timer); M.timer = null; } },
    state: () => ld(),
    card: (t = now(), o = {}) => { const st = ld(), w = !o.viewer && writer(); return mockCard(st, t, { src: (w ? M.src : st?.src) || 'yahoo', note: w ? M.note : st?.srcNote || '', on: on(), err: w ? M.err : '', ...o }); },
    info: () => ({ src: M.src, note: M.note, err: M.err, errN: M.errN, nextAt: M.nextAt, busy: M.busy, toss: { ...M.toss } }),
  };
}
