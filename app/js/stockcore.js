// 📈 v228.168 주식팀 모의 기본 (태민 · 아이 · 미국 주식)
//  장 시간 · 서머타임 · 휴장일 · 조기 마감 · 비용 · 기록(모의 장부) · 실전 주문 막기
//  모의 단계: 네트워크 요청 없음 · 거래 없음 · AI 부름 없음 · 서버 전달 길 없음 (토스 키 아직 서버에 없음)
//  시각은 전부 Intl 의 'America/New_York' · 'Asia/Seoul' 시간대로 셈 (시차 숫자를 코드에 박지 않음 → 서머타임 자동)
//  휴장일은 NYSE 규칙으로 해마다 계산 (특별 휴장(국장 등)은 규칙이 없어 빠짐 · 그날은 시세가 안 오니 모의에 해 없음)

export const STOCK_MODE = 'mock';
export const LIVE_ALLOWED = false; // 이 버전에선 실전이 불가능 (바꾸려면 새 버전 · 대표님 결정 · 시험 고침이 같이 필요)
export const NY = 'America/New_York', SEOUL = 'Asia/Seoul';

// ── 시간대 (Intl)
const FMT = new Map();
const fmtOf = tz => {
  if (!FMT.has(tz)) FMT.set(tz, new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short' }));
  return FMT.get(tz);
};
const WD = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
// 그 시간대의 벽시계 {y, m(1~12), d, hh, mi, ss, wd(0=일)}
export function tzParts(ms, tz = NY) {
  const o = {};
  for (const p of fmtOf(tz).formatToParts(new Date(ms))) o[p.type] = p.value;
  return { y: +o.year, m: +o.month, d: +o.day, hh: (+o.hour) % 24, mi: +o.minute, ss: +o.second, wd: WD[o.weekday] };
}
// 그 순간 시간대의 UTC 와의 차 (ms · 예: 뉴욕 겨울 −5시간)
export function tzOffset(ms, tz = NY) {
  const base = Math.floor(ms / 1000) * 1000, p = tzParts(base, tz);
  return Date.UTC(p.y, p.m - 1, p.d, p.hh, p.mi, p.ss) - base;
}
// 그 시간대 벽시계 → 순간 (ms)
export function wallMs(y, m, d, hh = 0, mi = 0, tz = NY) {
  const g = Date.UTC(y, m - 1, d, hh, mi), o1 = tzOffset(g, tz);
  let t = g - o1; const o2 = tzOffset(t, tz);
  if (o2 !== o1) t = g - o2;
  return t;
}
// 뉴욕 서머타임 중인지 (그해 1월·7월 중 작은 차보다 크면 서머타임)
export function usDstNow(ms = Date.now()) {
  const t = Number(ms); if (!Number.isFinite(t)) return false;
  const y = tzParts(t, NY).y, std = Math.min(tzOffset(Date.UTC(y, 0, 15), NY), tzOffset(Date.UTC(y, 6, 15), NY));
  return tzOffset(t, NY) > std;
}
const p2 = n => String(n).padStart(2, '0');
export const kstHm = ms => { const p = tzParts(ms, SEOUL); return `${p2(p.hh)}:${p2(p.mi)}`; };
export const kstMdHm = ms => { const p = tzParts(ms, SEOUL); return `${p.m}/${p.d} ${p2(p.hh)}:${p2(p.mi)}`; };
export const kstDate = ms => { const p = tzParts(ms, SEOUL); return `${p.y}-${p2(p.m)}-${p2(p.d)}`; };

// ── 날짜 ('YYYY-MM-DD', 뉴욕 날짜)
export const ds = (y, m, d) => `${y}-${p2(m)}-${p2(d)}`;
const dsParse = s => s.split('-').map(Number);
const wdOf = (y, m, d) => new Date(Date.UTC(y, m - 1, d)).getUTCDay();
const addDays = (s, n) => { const [y, m, d] = dsParse(s), t = new Date(Date.UTC(y, m - 1, d + n)); return ds(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()); };
export const etDate = ms => { const p = tzParts(ms, NY); return ds(p.y, p.m, p.d); };
// 그 달 n번째 요일 (wd 0=일) · 마지막 요일
const nthWd = (y, m, wd, n) => 1 + ((wd - wdOf(y, m, 1) + 7) % 7) + 7 * (n - 1);
const lastWd = (y, m, wd) => { const last = new Date(Date.UTC(y, m, 0)).getUTCDate(); return last - ((wdOf(y, m, last) - wd + 7) % 7); };
// 부활절 (그레고리력 · 익명 계산법) → [월, 일]
export function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, mm = Math.floor((a + 11 * h + 22 * l) / 451);
  return [Math.floor((h + l - 7 * mm + 114) / 31), ((h + l - 7 * mm + 114) % 31) + 1];
}
// 토요일 → 금요일 · 일요일 → 월요일 (대체 휴일)
const observed = (y, m, d) => { const w = wdOf(y, m, d); return w === 6 ? addDays(ds(y, m, d), -1) : w === 0 ? addDays(ds(y, m, d), 1) : ds(y, m, d); };

const HCACHE = new Map();
// NYSE 하루 휴장일 (그해 뉴욕 날짜 → 이름)
export function usHolidays(y) {
  if (HCACHE.has(y)) return HCACHE.get(y);
  const h = new Map(), put = (s, n) => { if (s.startsWith(y + '-')) h.set(s, n); };
  // 새해: 일요일이면 1/2 월요일 · 토요일이면 대체 없음 (NYSE: 12/31 은 엶)
  if (wdOf(y, 1, 1) !== 6) put(observed(y, 1, 1), wdOf(y, 1, 1) === 0 ? '새해 (대체)' : '새해');
  put(ds(y, 1, nthWd(y, 1, 1, 3)), '마틴 루터 킹 데이');
  put(ds(y, 2, nthWd(y, 2, 1, 3)), '대통령의 날');
  const [em, ed] = easter(y); put(addDays(ds(y, em, ed), -2), '성금요일');
  put(ds(y, 5, lastWd(y, 5, 1)), '메모리얼 데이');
  if (y >= 2022) put(observed(y, 6, 19), wdOf(y, 6, 19) % 6 === 0 ? '준틴스 (대체)' : '준틴스');
  put(observed(y, 7, 4), wdOf(y, 7, 4) % 6 === 0 ? '독립기념일 (대체)' : '독립기념일');
  put(ds(y, 9, nthWd(y, 9, 1, 1)), '노동절');
  put(ds(y, 11, nthWd(y, 11, 4, 4)), '추수감사절');
  put(observed(y, 12, 25), wdOf(y, 12, 25) % 6 === 0 ? '크리스마스 (대체)' : '크리스마스');
  HCACHE.set(y, h);
  return h;
}
// NYSE 조기 마감 (13:00 ET) : 7/3 이 월~목 · 추수감사절 다음 날 · 12/24 가 월~목
export function usEarlyCloses(y) {
  const e = new Map();
  const w3 = wdOf(y, 7, 3); if (w3 >= 1 && w3 <= 4) e.set(ds(y, 7, 3), '독립기념일 전날');
  e.set(ds(y, 11, nthWd(y, 11, 4, 4) + 1), '추수감사절 다음 날');
  const w24 = wdOf(y, 12, 24); if (w24 >= 1 && w24 <= 4) e.set(ds(y, 12, 24), '크리스마스 이브');
  return e;
}
// 그 뉴욕 날짜: { open, early, holiday(이름|null), weekend }
export function usDay(s) {
  const [y, m, d] = dsParse(s), w = wdOf(y, m, d), hol = usHolidays(y).get(s) || null, weekend = w === 0 || w === 6;
  const open = !weekend && !hol, early = open ? (usEarlyCloses(y).get(s) || null) : null;
  return { date: s, open, early: !!early, earlyWhy: early, holiday: hol, weekend };
}
// 장 시각 (ET): 프리 04:00 · 정규 09:30~16:00 (조기 마감 13:00) · 애프터 ~20:00 (조기 마감 날 ~17:00)
export const US_TIMES = Object.freeze({ pre: [4, 0], open: [9, 30], close: [16, 0], early: [13, 0], post: [20, 0], earlyPost: [17, 0] });
export const AVOID_MIN = 5; // 개장 뒤 5분 · 마감 전 5분은 피함 (동시호가 근처와 같은 몫)
export function usDaySessions(s) {
  const day = usDay(s); if (!day.open) return null;
  const [y, m, d] = dsParse(s), at = ([hh, mi]) => wallMs(y, m, d, hh, mi, NY), T = US_TIMES;
  return { date: s, early: day.early, pre: at(T.pre), open: at(T.open), close: at(day.early ? T.early : T.close), postEnd: at(day.early ? T.earlyPost : T.post) };
}
export function nextUsOpenDay(s, max = 15) {
  for (let i = 1; i <= max; i++) { const n = addDays(s, i); if (usDay(n).open) return n; }
  return null;
}
export const PHASE_KO = Object.freeze({ pre: '프리장', reg: '정규장', post: '애프터', closed: '휴장' });
// 지금 장 상태: phase · 이번(또는 다음) 정규장 opensAt/closesAt (ms) · 한국 시각 글 · 서머타임 · 피할 때
export function usSession(now = Date.now()) {
  const t = Number(now), today = etDate(t), s = usDaySessions(today);
  let phase = 'closed';
  if (s) phase = t < s.pre ? 'closed' : t < s.open ? 'pre' : t < s.close ? 'reg' : t < s.postEnd ? 'post' : 'closed';
  const tgt = s && t < s.close ? s : usDaySessions(nextUsOpenDay(today));
  const avoidOpen = phase === 'reg' && t < s.open + AVOID_MIN * 60e3;
  const avoidClose = phase === 'reg' && t >= s.close - AVOID_MIN * 60e3;
  const day = usDay(today);
  return {
    phase, label: PHASE_KO[phase], etDate: today, dst: usDstNow(t),
    opensAt: tgt?.open ?? null, closesAt: tgt?.close ?? null, early: !!tgt?.early,
    opensKst: tgt ? kstMdHm(tgt.open) : '', closesKst: tgt ? kstMdHm(tgt.close) : '',
    avoidOpen, avoidClose, avoid: avoidOpen || avoidClose, holiday: day.holiday, weekend: day.weekend,
  };
}
// 다음 하루 휴장일 (오늘 포함 · 뉴욕 날짜)
export function nextUsHoliday(now = Date.now(), max = 400) {
  let s = etDate(Number(now));
  for (let i = 0; i < max; i++, s = addDays(s, 1)) { const h = usHolidays(+s.slice(0, 4)).get(s); if (h) return { date: s, name: h }; }
  return null;
}
export function nextUsEarly(now = Date.now(), max = 400) {
  let s = etDate(Number(now));
  for (let i = 0; i < max; i++, s = addDays(s, 1)) { const e = usEarlyCloses(+s.slice(0, 4)).get(s); if (e) return { date: s, name: e }; }
  return null;
}
// 카드 한 줄 (📈 주식팀 카드)
export function usClockLines(now = Date.now()) {
  const u = usSession(now), h = nextUsHoliday(now), e = nextUsEarly(now);
  const a = u.phase === 'reg'
    ? `🕒 지금: 정규장${u.early ? ' (조기 마감)' : ''} · 마감 KST ${u.closesKst}${u.avoid ? ' · ⚠ 개장·마감 5분 피함' : ''}`
    : `🕒 지금: ${u.label} · 다음 개장 KST ${u.opensKst}`;
  const b = `휴장일 다음: ${h ? `${h.date} ${h.name}` : '—'}${e ? ` · 조기 마감 다음: ${e.date} (13:00 ET)` : ''}`;
  return [a, b];
}

// ── 💸 비용 (USD 예수금 기준 · 기본: 달러로 들고 있어 거래마다 환전 없음)
export const LEV3 = Object.freeze(new Set(['TQQQ', 'SQQQ', 'SOXL', 'SOXS', 'UPRO', 'SPXU', 'SPXL', 'SPXS', 'TNA', 'TZA', 'LABU', 'LABD', 'FNGU', 'FNGD', 'TECL', 'TECS', 'UDOW', 'SDOW', 'TMF', 'TMV', 'YINN', 'YANG', 'NUGT', 'DUST']));
export const COST_DEF = Object.freeze({ feePct: 0.10, slipPct: 0.03, slip3xPct: 0.05, fxSpreadPct: 0 });
const r6 = x => Math.round(x * 1e6) / 1e6;
export const slipFor = (sym, lev3x = false) => (lev3x || LEV3.has(String(sym || '').toUpperCase()) ? COST_DEF.slip3xPct : COST_DEF.slipPct);
// side 'buy' → net = 내는 돈 · 'sell' → net = 받는 돈 (USD)
export function stockCost({ side = 'buy', priceUSD, qty, sym = '', lev3x = false, feePct = COST_DEF.feePct, slipPct, fxSpreadPct = COST_DEF.fxSpreadPct } = {}) {
  const px = Number(priceUSD), q = Number(qty);
  if (!(px > 0) || !(q > 0) || (side !== 'buy' && side !== 'sell')) return null;
  const sl = Number.isFinite(slipPct) ? slipPct : slipFor(sym, lev3x), k = side === 'buy' ? 1 : -1;
  const gross = px * q, fillPrice = px * (1 + k * sl / 100), notional = fillPrice * q;
  const fee = notional * feePct / 100, fx = notional * fxSpreadPct / 100, slip = Math.abs(notional - gross);
  const net = side === 'buy' ? notional + fee + fx : notional - fee - fx;
  const cost = slip + fee + fx;
  return { side, sym, qty: q, priceUSD: px, slipPct: sl, feePct, fxSpreadPct, gross: r6(gross), fillPrice: r6(fillPrice), notional: r6(notional), fee: r6(fee), fx: r6(fx), slip: r6(slip), net: r6(net), cost: r6(cost), costPct: r6(cost / gross * 100) };
}
// 같은 값에 사고 팔면 잃는 % (수수료 · 미끄러짐 · 환전 왕복)
export function roundTripPct(o = {}) {
  const b = stockCost({ ...o, side: 'buy', priceUSD: 100, qty: 1 }), s = stockCost({ ...o, side: 'sell', priceUSD: 100, qty: 1 });
  return r6((b.net - s.net) / b.net * 100);
}
// 손익 → 비용 뺀 % (진입·청산 USD 값)
export function netPnlPct({ entryUSD, exitUSD, qty = 1, ...o } = {}) {
  const b = stockCost({ ...o, side: 'buy', priceUSD: entryUSD, qty }), s = stockCost({ ...o, side: 'sell', priceUSD: exitUSD, qty });
  if (!b || !s) return null;
  return r6((s.net - b.net) / b.net * 100);
}
// 양도세 (해외 주식 · 1년 합 250만 원 넘는 이익 × 22%) — 참고용 계산만 (실제 신고는 증권사·세무)
export const TAX = Object.freeze({ basicKRW: 2_500_000, rate: 0.22 });
export function taxEstimate(yearGainKRW) {
  const g = Math.max(0, Number(yearGainKRW) || 0), taxable = Math.max(0, g - TAX.basicKRW);
  return { gainKRW: g, taxableKRW: taxable, taxKRW: Math.round(taxable * TAX.rate), note: 'ℹ 참고용: 해외 주식 양도세 22% (1년 이익 250만 원 넘는 몫) · 손익 계산엔 안 넣음' };
}

// ── 🧾 모의 장부 (stockLog · 한 키 · 덧붙이기만 · 2000줄 · 14일)
export const LOG_KEY = 'stockLog';
export const LOG_KINDS = Object.freeze(['quote', 'signal', 'decide', 'order', 'fill', 'error']);
export const LOG_CAP = Object.freeze({ rows: 2000, days: 14, msg: 160, data: 600 });
const SECRETISH = /key|secret|token|passw|passphrase|pwd|auth(?!ors?$)|signature|^sign$|cookie|account|acct/i; // 'signal'·'passed'·'author' 같은 매매 기록 이름은 남김
const cleanData = v => {
  if (v == null || typeof v !== 'object') return v == null ? null : v;
  let o; try { o = JSON.parse(JSON.stringify(v, (k, x) => (k && SECRETISH.test(k) ? undefined : x))); } catch { return null; }
  const s = JSON.stringify(o); return s && s.length > LOG_CAP.data ? { cut: s.slice(0, LOG_CAP.data) } : o;
};
// 순수: 줄 하나를 덧붙인 새 배열 (옛 줄은 안 바꿈 · 14일 넘은 줄 · 2000줄 넘는 앞줄은 버림)
export function stockLogPush(rows, row, now = Date.now(), cap = LOG_CAP) {
  const a = Array.isArray(rows) ? rows : [];
  const kind = LOG_KINDS.includes(row?.kind) ? row.kind : 'error';
  const r = { t: Number.isFinite(+row?.t) ? +row.t : now, kind, sym: String(row?.sym ?? '').slice(0, 12), msg: String(row?.msg ?? '').slice(0, cap.msg), data: cleanData(row?.data), ...(row?.by ? { by: String(row.by).slice(0, 12) } : {}) }; // 👥 v228.174 누가 (🤖 태민 · 📡 지훈 · 🧠 아이)
  const cut = now - cap.days * 864e5, out = a.filter(x => x && +x.t >= cut);
  out.push(r);
  return out.length > cap.rows ? out.slice(out.length - cap.rows) : out;
}
// 저장 연결 (main.js 가 store.js 의 load · save 를 넘김 · 안 넘기면 저장 안 함)
let IO = null;
export const stkLogBind = io => { IO = io && typeof io.load === 'function' && typeof io.save === 'function' ? io : null; };
export function stockLogAdd(row, now = Date.now(), io = IO) {
  if (!io) return null;
  const rows = stockLogPush(io.load(LOG_KEY, []), row, now);
  io.save(LOG_KEY, rows);
  return rows[rows.length - 1];
}
export const stockLogRows = (io = IO) => { if (!io) return []; const a = io.load(LOG_KEY, []); return Array.isArray(a) ? a : []; };

// ── 🛑 실전 주문 막기 (이 버전엔 실전이 불가능)
export const stockMode = v => (v === 'live' && LIVE_ALLOWED ? 'live' : STOCK_MODE);
export function stkLiveGuard(mode, liveFlag) {
  if (!(mode === 'live' && liveFlag === true && LIVE_ALLOWED)) throw new Error('📈 주식팀은 모의만 (실전 주문 불가 · 이 버전엔 실전 길이 없음)');
  return true;
}
export function stockOrder(o = {}) { stkLiveGuard(o.mode, o.liveFlag); throw new Error('실전 주문 길 없음'); }
export function stockSubmit(o = {}) { stkLiveGuard(o.mode, o.liveFlag); throw new Error('실전 주문 길 없음'); }
