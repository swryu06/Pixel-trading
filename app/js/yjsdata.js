// 📈 v228.184 유진 주식 두뇌 2단계: 시세 데이터 엔진 (데이터 점검만 · 주문 없음 · 그림자 주문도 없음 · 전략·리스크 없음)
//  '겉만 합체': 얼굴은 유진 하나 · 속은 코인 유진과 따로 (저장소 'pt-yjs' 따로 · 타이머 따로 · 오류 칸 따로 · ⚙ yjStock 따로)
//  길: 서버 앱 크롬의 __ptToss (server/toss.mjs 의 yj* 조회만 · 같은 토큰 하나 · 한도는 미국 v1.0·국내 3칸 다음 · 초당 절반까지)
//  이번엔 REST 만 (웹소켓은 나중 선택지: 계정당 연결 2개 · 연결당 구독 100 · 초당 선언 5 · 180초마다 PING)
//  시장 따로: 🇰🇷 KR (Asia/Seoul · KRW · KOSPI·KOSDAQ · 정규장만) · 🇺🇸 US (America/New_York · USD · NYSE·NASDAQ·AMEX · 정규장만 · 토스 데이마켓·프리·애프터 뺌)
//  봉: 토스 1분봉 timestamp = 봉 끝 시각 ([t−1분, t)) · 끝난 봉만 저장 · 5분·15분은 끝난 1분봉으로만 (정규장 시작에 맞춘 칸 · 덜 찬 칸은 incomplete)
//  검사: 시각 없음 · 1분 칸에 안 맞음 · OHLC 말이 안 됨 · 거래량 음수 · 같은 봉 두 번 · 빈 분 · 시계 어긋남 · 통화 다름 → 버림 · 지연(받은 시각 − 거래소 시각)을 재서 오래되면 stale
//  지연은 아직 모름 (실시간인지 지연 시세인지) → 재서 보여 줌 (가정하지 않음)
//  키·토큰·계좌 번호는 이 파일에 없음 · 쓰는 것: 시세·종목 정보·장 달력·순위만
import { openKV } from './idb.js';
import { yjcViewIn, yjcCardHtml } from './yjsscan.js'; // 📈 v228.186 3단계 스캐너 (그리기·폰 거르개만 여기서 · 스캐너 자체는 main.js 가 붙여 줌)
import { yjwViewIn, yjwCardHtml } from './yjswing.js'; // 📒 v228.190 10일 보유 모의 (그리기·폰 거르개만)
import { yjpViewIn, yjpCardHtml } from './yjspaper.js'; // 📒 v228.187 모의 매매 (그리기·폰 거르개만)

export const YJS_DB = 'pt-yjs';
export const YJS_MODES = Object.freeze(['off', 'data', 'scan']); // 📈 v228.186: 'scan' = 데이터 + 스캐너·지표 (기본 · 주문 없음) · 'data' = 2단계만 · 'off' = 조회 0번
export const yjsMode = c => (c?.yjStock === 'off' ? 'off' : c?.yjStock === 'data' ? 'data' : 'scan');
export const YJS = Object.freeze({
  tickMs: 5000, callsPerTick: 6, watchDef: 20, watchMax: 20, candMax: 40,
  calMs: 10 * 60e3, rankMs: 10 * 60e3, infoMs: 6 * 3600e3, warnMs: 30 * 60e3, pxMs: 15e3, barMs: 60e3, barGraceMs: 4e3, obMs: 6e3,
  closeGraceMs: 2e3, staleMs: 3 * 60e3, skewMs: 2 * 60e3, delayedMs: 10 * 60e3, lagN: 60, keepDays: 6, errMax: 80, // 📈 v228.186 keepDays 5 → 6 (오늘 + 지난 5장 · RVOL 기준)
  histDays: 5, histPerScan: 8, proxyCoolMs: 10 * 60e3, snapChunks: 12, // 📈 v228.186 지난 장 (RVOL) · 지수 ETF 조회 실패 쉬기 · 사진 묶음 상한
  postMs: 20 * 60e3, tailMin: 5, holeTries: 2, warnRetryMs: 5 * 60e3, callMs: 30e3, // v228.184 고침: 장 끝 뒤 마지막 봉 받기 · 빈 분 다시 채우기 · 유의사항 실패 다시 · 조회 하나 최대 시간
});
// 주식팀 종목 (미국 v1.0 · 국내 3칸) → 유진 후보 절대 아님
//  📈 v228.186: SPY·QQQ 도 (시장 방향을 보려고 1분봉만 읽는 지수 ETF · 사지 않음)
export const YJS_EXCL = Object.freeze(['091160', '229200', '069500', '042700', 'VOO', 'SPXL', 'TQQQ', 'NVDL', 'TSLL', 'SPY', 'QQQ']);
// 시장 방향용 지수 ETF (1분봉 읽기만 · 스캔 모드에서만 · 관찰 목록·후보에 절대 안 들어감 · 전부 YJS_EXCL 안)
export const YJS_PROXY = Object.freeze({ KR: Object.freeze(['069500', '229200']), US: Object.freeze(['SPY', 'QQQ']) });
export const YJS_MKT = Object.freeze({
  KR: Object.freeze({ mc: 'KR', flag: '🇰🇷', tz: 'Asia/Seoul', cur: 'KRW', venues: Object.freeze(['KOSPI', 'KOSDAQ']), open: '09:00', close: '15:30', symRe: /^(?=.*\d)[0-9A-Z]{6}$/, nameBad: /레버리지|인버스|ETN|ETF|선물|스팩|SPAC/i }),
  US: Object.freeze({ mc: 'US', flag: '🇺🇸', tz: 'America/New_York', cur: 'USD', venues: Object.freeze(['NYSE', 'NASDAQ', 'AMEX']), open: '09:30', close: '16:00', symRe: /^[A-Z]{1,5}(?:[.-][A-Z]{1,2})?$/, nameBad: /\b(ETF|ETN|2X|3X|LEVERAGED|INVERSE|ULTRA(PRO)?|BULL|BEAR)\b|레버리지|인버스|ETF|ETN|[23]배|울트라/i }),
});
export const YJS_MCS = Object.freeze(['KR', 'US']);
const fin = x => typeof x === 'number' && Number.isFinite(x);
const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : null);
const short = (x, n = YJS.errMax) => String(x?.message ?? x ?? '').replace(/[\r\n]+/g, ' ').slice(0, n);

// ── 시간대 (Intl · 서머타임은 시간대 규칙이 알아서)
const DTF = new Map();
function dtf(tz) {
  let f = DTF.get(tz);
  if (!f) { f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short' }); DTF.set(tz, f); }
  return f;
}
export function tzParts(ms, tz) {
  const o = {}; for (const p of dtf(tz).formatToParts(new Date(ms))) o[p.type] = p.value;
  return { y: +o.year, mo: +o.month, d: +o.day, h: +o.hour % 24, mi: +o.minute, s: +o.second, wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(o.weekday) };
}
export const tzOffsetMs = (ms, tz) => { const p = tzParts(ms, tz); return Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - Math.floor(ms / 1000) * 1000; };
const pad = n => String(n).padStart(2, '0');
export const tzDate = (ms, tz) => { const p = tzParts(ms, tz); return `${p.y}-${pad(p.mo)}-${pad(p.d)}`; };
export const tzHm = (ms, tz) => { const p = tzParts(ms, tz); return `${pad(p.h)}:${pad(p.mi)}`; };
// 그 시장 현지 날짜·시각 → UTC ms (서머타임 바뀌는 날도 두 번 맞춤)
export function tzLocalMs(date, hm, tz) {
  const [y, mo, d] = String(date).split('-').map(Number), [h, mi] = String(hm).split(':').map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  let t = guess - tzOffsetMs(guess, tz);
  t = guess - tzOffsetMs(t, tz);
  return t;
}
export const yjsDate = (mc, ms) => tzDate(ms, YJS_MKT[mc].tz); // 그 시장의 장 날짜 (한국 날짜 · 뉴욕 날짜)
// 기본 정규장 (주말 빼고 · 휴장은 토스 장 달력이 알려 줌) · 달력이 없을 땐 이것만으로 장을 열지 않음 (상태 'unknown')
export function yjsDefaultSession(mc, date) {
  const M = YJS_MKT[mc]; if (!M) return null;
  const noon = tzLocalMs(date, '12:00', M.tz), wd = tzParts(noon, M.tz).wd;
  if (wd === 0 || wd === 6) return null;
  return { s: tzLocalMs(date, M.open, M.tz), e: tzLocalMs(date, M.close, M.tz) };
}
// 장 단계: 토스 장 달력의 정규장만 씀 (KR integrated.regularMarket · US regularMarket) · 달력 모름 → unknown (조회 안 함)
export function yjsPhase(cal, t) {
  if (!cal || !cal.known) return 'unknown';
  if (!cal.reg) return 'closed';
  if (t < cal.reg.s) return 'pre';
  if (t < cal.reg.e) return 'regular';
  return 'post';
}
export const YJS_PHASE_KO = Object.freeze({ unknown: '장 상태 모름', closed: '휴장', pre: '정규장 전', regular: '정규장', post: '정규장 끝', off: '꺼짐' });

// ── 1분봉 하나 정리 + 검사 (raw: [t끝, o, h, l, c, v] · server yjCandles1m 모양)
//  돌려줌: { ok, why?, rec? } · rec = 정규화 기록 (종목·시장·거래소 시각·받은 시각·시간대·통화·단위·출처·상태)
export function yjsNorm(raw, { sym, mc, cur = null, rx, sess = null } = {}) {
  const M = YJS_MKT[mc]; if (!M) return { ok: false, why: 'market' };
  const a = Array.isArray(raw) ? raw : [];
  const [t, o, h, l, c, v] = a.map(x => (x == null || x === '' ? NaN : Number(x)));
  if (!fin(t) || t <= 0) return { ok: false, why: 'no_ts' };
  if (t % 60e3 !== 0) return { ok: false, why: 'off_grid' };
  if (cur && cur !== M.cur) return { ok: false, why: 'cur' };
  if (![o, h, l, c].every(x => fin(x) && x > 0) || h < Math.max(o, c, l) || l > Math.min(o, c, h)) return { ok: false, why: 'ohlc' };
  if (!fin(v)) return { ok: false, why: 'no_vol' };
  if (v < 0) return { ok: false, why: 'neg_vol' };
  if (!fin(rx)) return { ok: false, why: 'no_rx' };
  if (t > rx + 60e3 + YJS.skewMs) return { ok: false, why: 'skew' }; // 지금 만드는 봉보다도 미래 → 시계 어긋남
  const s = t - 60e3;
  if (sess && (t <= sess.s || s >= sess.e)) return { ok: false, why: 'out' }; // 정규장 밖 (버림 · 데이마켓·프리·애프터 안 씀)
  const closed = t <= rx - YJS.closeGraceMs;
  return { ok: true, closed, rec: { sym, mc, venue: '', t, s, rx, tz: M.tz, cur: M.cur, pxUnit: M.cur, volUnit: 'shares', src: 'toss', o, h, l, c, v, st: closed ? 'closed' : 'forming' } };
}
// 시리즈 (한 종목 · 한 장 날짜): 머리 (공통 칸) + bars [[t,o,h,l,c,v,rx]] (시각 순)
export function yjsSeries(sym, mc, date, sess = null, venue = '') {
  const M = YJS_MKT[mc];
  return { v: 1, sym, mc, venue, date, tz: M.tz, cur: M.cur, pxUnit: M.cur, volUnit: 'shares', src: 'toss', sess: sess ? { s: sess.s, e: sess.e } : null, bars: [], rej: {}, dup: 0, conflict: 0, lastRx: 0, fetchAt: 0, back: false };
}
// 끝난 봉만 넣음 · 같은 시각: 값도 같으면 dup (무시) · 값이 다르면 conflict → 나중에 받은 값으로 고침 (토스가 늦은 체결로 봉을 고친 것 · 덜 찬 봉을 영영 지키지 않게)
export function yjsMerge(se, recs) {
  let added = 0, dup = 0, conflict = 0, revised = 0;
  const idx = new Map(se.bars.map(b => [b[0], b]));
  for (const r of recs) {
    if (!r || r.st !== 'closed') continue;
    const row = [r.t, r.o, r.h, r.l, r.c, r.v, r.rx];
    if (idx.has(r.t)) {
      const b = idx.get(r.t);
      if (b[1] === r.o && b[2] === r.h && b[3] === r.l && b[4] === r.c && b[5] === r.v) { dup++; continue; }
      conflict++;
      if (!(fin(b[6]) && fin(r.rx) && r.rx < b[6])) { for (let i = 1; i < 7; i++) b[i] = row[i]; revised++; } // 더 늦게 받은 값이 이김
      continue;
    }
    se.bars.push(row); idx.set(r.t, row); added++;
  }
  if (added) se.bars.sort((x, y) => x[0] - y[0]);
  se.dup += dup; se.conflict += conflict; se.rev = (se.rev || 0) + revised;
  return { added, dup, conflict, revised };
}
// 빈 분 (정규장 안 · 첫 봉 전 · 봉 사이 · 마지막 끝난 분까지) · 거래 없는 분이 원래 빈 것인지 토스가 빠뜨린 것인지는 아직 모름 → 셈만
export function yjsGaps(se, closedThrough) {
  const S = se.sess; if (!S) return { missing: 0, expect: 0, have: se.bars.length, pct: null };
  const upTo = Math.min(S.e, Math.floor(closedThrough / 60e3) * 60e3);
  const expect = Math.max(0, Math.round((upTo - S.s) / 60e3));
  const have = se.bars.filter(b => b[0] > S.s && b[0] <= upTo).length;
  return { missing: Math.max(0, expect - have), expect, have, pct: expect ? Math.round(have / expect * 1000) / 10 : null };
}
// 5분·15분 (끝난 1분봉만 · 정규장 시작에 맞춘 칸 · 마감에서 잘린 칸은 그만큼만 기대) · closed: 칸 끝 ≤ closedThrough · full: 1분봉 수 = 기대 수
export function yjsAgg(bars, m, sess, closedThrough) {
  if (!sess || !(m > 0)) return [];
  const W = m * 60e3, out = new Map();
  for (const b of bars) {
    const t = b[0], s = t - 60e3;
    if (t <= sess.s || s >= sess.e) continue;
    const i = Math.floor((s - sess.s) / W), bs = sess.s + i * W, be = Math.min(bs + W, sess.e);
    let k = out.get(bs);
    if (!k) { k = { s: bs, t: be, o: b[1], h: b[2], l: b[3], c: b[4], v: 0, n: 0, exp: Math.round((be - bs) / 60e3), first: t, last: t }; out.set(bs, k); }
    if (t < k.first) { k.first = t; k.o = b[1]; }
    if (t >= k.last) { k.last = t; k.c = b[4]; }
    k.h = Math.max(k.h, b[2]); k.l = Math.min(k.l, b[3]); k.v += b[5]; k.n++;
  }
  return [...out.values()].sort((x, y) => x.s - y.s).map(k => {
    const closed = k.t <= closedThrough, full = k.n === k.exp;
    return { s: k.s, t: k.t, o: k.o, h: k.h, l: k.l, c: k.c, v: k.v, n: k.n, exp: k.exp, closed, full, complete: closed && full };
  });
}
// 지연 (받은 시각 − 거래소 시각): 음수로 크게 어긋나면 시계 어긋남 (표본에서 뺌)
export function yjsLag(rx, ts) {
  if (!fin(rx) || !fin(ts)) return { ok: false, why: 'no_ts' };
  const lag = rx - ts;
  if (lag < -YJS.skewMs) return { ok: false, why: 'skew', lag };
  return { ok: true, lag: Math.max(0, lag) };
}
export const median = a => { const x = a.filter(fin).slice().sort((p, q) => p - q); if (!x.length) return null; const m = x.length >> 1; return x.length % 2 ? x[m] : (x[m - 1] + x[m]) / 2; };

// ── 종목 고르기 (데이터 점검용 관찰 목록 · 후보·매매 아님)
// 종목 정보 (server yjStocks 한 줄) + 활성 유의사항 → 이번 단계 관찰 가능?
//  today = 유의사항 날짜 비교용 KST 날짜 (토스 유의사항 startDate·endDate 는 KST) · 미국도 KST 날짜 (yjsWarnDay)
export const yjsWarnDay = ms => tzDate(ms, 'Asia/Seoul');
export function yjsEligible(info, warns, mc, today) {
  const M = YJS_MKT[mc], sym = String(info?.sym || '');
  if (!M || !sym) return { ok: false, why: 'none' };
  if (YJS_EXCL.includes(sym)) return { ok: false, why: 'stock_team' };
  if (!M.symRe.test(sym)) return { ok: false, why: 'symbol' };
  if (info.type !== 'STOCK') return { ok: false, why: `type_${String(info.type || '').toLowerCase().replace(/[^a-z_0-9]/g, '') || 'unknown'}` };
  if (info.common !== true) return { ok: false, why: 'not_common' };
  if (info.status !== 'ACTIVE') return { ok: false, why: 'not_active' };
  if (info.lev != null) return { ok: false, why: 'leverage' };
  if (!M.venues.includes(info.mkt)) return { ok: false, why: 'venue' };
  if (info.cur && info.cur !== M.cur) return { ok: false, why: 'cur' };
  if (M.nameBad.test(String(info.name || ''))) return { ok: false, why: 'name_etf' };
  if (mc === 'KR') { const k = info.kr; if (!k) return { ok: false, why: 'kr_detail' }; if (k.liq) return { ok: false, why: 'liquidation' }; if (k.krxSusp || k.nxtSusp) return { ok: false, why: 'suspended' }; }
  if (!Array.isArray(warns)) return { ok: false, why: 'warn_unknown' };
  const act = warns.find(w => w && (!w.s || w.s <= today) && (!w.e || w.e >= today));
  if (act) return { ok: false, why: `warn_${String(act.type || '').toLowerCase().replace(/[^a-z_0-9]/g, '') || 'unknown'}` };
  return { ok: true };
}
// 순위 (거래대금 · 실시간 · 투자주의 뺌) → 후보 순서 (마스터에 있고 · 주식팀 아님 · 통화 맞음)
export function yjsCands(list, master, mc, max = YJS.candMax) {
  const M = YJS_MKT[mc], out = [];
  for (const r of Array.isArray(list) ? list : []) {
    const s = String(r?.sym || '');
    if (!s || YJS_EXCL.includes(s) || !M.symRe.test(s) || !master?.has?.(s) || out.includes(s)) continue; // 순위 통화는 안 봄 (명세가 미국 순위 통화를 정하지 않음 · 통화는 종목 정보·시세·분봉에서 검사)
    out.push(s); if (out.length >= max) break;
  }
  return out;
}
export const yjsWatchN = c => { const n = Math.round(Number(c?.yjStockWatch)); return n >= 1 ? Math.min(YJS.watchMax, n) : YJS.watchDef; };

// ── 상태 (시장 하나)
function mk0(mc) {
  return { mc, cal: null, calAt: 0, date: '', phase: 'unknown', master: { d: '', set: new Set(), venue: {}, n: 0, at: 0, todo: [] }, rankAt: 0, rankedAt: 0, cands: [], info: {}, warn: {}, elig: {}, watch: [], series: {}, proxy: {}, hist: {}, px: {}, ob: {}, lags: [], barLags: [], rot: 0, obN: 0, trN: 0, pin: '', pxAt: 0, obAt: 0, err: '', errAt: 0, okAt: 0, rej: {}, rate: { until: {}, n: 0 }, calls: 0, skew: 0 };
}
const bump = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
// 조회 → 토스 한도 그룹 (server/toss.mjs tossGroup 과 같음) · 한도 양보는 그 그룹만 쉼 (다른 그룹 조회는 계속)
export const YJS_GROUP = Object.freeze({ yjCalendar: 'MARKET_INFO', yjMaster: 'STOCK_ALL', yjStocks: 'STOCK', yjWarnings: 'STOCK', yjRankings: 'RANKING', yjPrices: 'MARKET_DATA', yjOrderbook: 'MARKET_DATA', yjTrades: 'MARKET_DATA', yjLimits: 'MARKET_DATA', yjCandles1m: 'MARKET_DATA_CHART', yjCandles1d: 'MARKET_DATA_CHART' });

// tossRun(op, arg) → 답 (server/toss.mjs yj* · 서버 앱 크롬에만) · cfg() · now · kvOpen() → { getMany, putMany } (없으면 메모리만)
export function makeYjsData({ tossRun = null, cfg = () => ({}), now = () => Date.now(), writer = () => true, kvOpen = null, scan = null, paper = null, swing = null, setI = setInterval, clrI = clearInterval, callMs = YJS.callMs } = {}) {
  const R = { busy: false, timer: null, ticks: 0, last: '', err: '', errAt: 0, calls: 0, kv: null, kvTry: 0, kvNote: '', dirty: new Set(), idx: null, mode: 'data', snapQ: new Map(), scanErr: '', scanErrAt: 0 };
  const MK = { KR: mk0('KR'), US: mk0('US') };
  const C = () => { try { return cfg() || {}; } catch { return {}; } };
  class Stop extends Error {}
  let budget = 0;
  // 부르기 하나: ⚙ 꺼짐이면 바로 멈춤 (박자 도중에도) · 박자당 상한 · 한도 양보(rate)면 그 그룹만 retryMs 만큼 쉼 · 답이 안 오면 callMs 뒤 실패로 (박자가 영영 안 멈추게)
  async function run(m, op, arg) {
    if (yjsMode(C()) === 'off') { R.mode = 'off'; throw new Stop('off'); }
    if (budget <= 0) throw new Stop('budget');
    const g = YJS_GROUP[op] || 'OTHER';
    if ((m.rate.until[g] || 0) > now()) throw new Stop('rate');
    budget--; R.calls++; m.calls++;
    let r, tm = null;
    try {
      r = await Promise.race([tossRun(op, arg), new Promise(res => { tm = setTimeout(() => res({ ok: false, why: '토스 길 답 없음 (시간 초과)' }), callMs); })]);
    } catch (e) { r = { ok: false, why: short(e, 60) }; } finally { if (tm) clearTimeout(tm); }
    if (!r || typeof r !== 'object') r = { ok: false, why: '답 모양 이상' };
    if (r.rate) { m.rate.until[g] = now() + Math.max(250, Math.min(120e3, +r.retryMs || 1000)); m.rate.n++; throw new Stop('rate'); }
    if (!r.ok) { m.err = `${op}: ${short(r.why || r.code || '실패', 60)}`; m.errAt = now(); throw new Stop('fail'); }
    m.okAt = now();
    return r;
  }
  // 저장소 (따로 'pt-yjs' · 못 열면 메모리만 · 코인 저장소 안 건드림)
  async function kv() {
    if (R.kv) return R.kv;
    if (!kvOpen || now() - R.kvTry < 5 * 60e3) return null;
    R.kvTry = now();
    try { R.kv = await kvOpen(); R.kvNote = ''; } catch (e) { R.kv = null; R.kvNote = `저장소 못 엶 (메모리만): ${short(e, 40)}`; }
    if (R.kv && !R.idx) { try { const o = await R.kv.get('idx'); R.idx = obj(o) || {}; } catch { R.idx = {}; } }
    return R.kv;
  }
  async function flush() {
    for (const key of R.dirty) { const [, mc, d] = key.split('|'); if (MK[mc]?.date !== d) R.dirty.delete(key); } // 지난 날 것은 버림 (저장소가 없을 때 쌓이지 않게)
    for (const [key, x] of R.snapQ) if (MK[x.mc]?.date !== x.d) R.snapQ.delete(key);
    if (!kvOpen) { R.dirty.clear(); R.snapQ.clear(); return; } // 메모리만
    const k = await kv(); if (!k || (!R.dirty.size && !R.snapQ.size)) return;
    const put = {}, del = [], idx = R.idx || (R.idx = {});
    for (const key of R.dirty) {
      const [kind, mc, d, sym] = key.split('|'), m = MK[mc];
      if (kind === 'bars' && m?.series[sym] && m.date === d) put[`bars:${mc}:${d}:${sym}`] = JSON.stringify(m.series[sym]);
      if (kind === 'master' && m?.master.d === d) put[`master:${mc}:${d}`] = JSON.stringify({ v: 1, mc, d, at: m.master.at, venue: m.master.venue, n: m.master.n, list: [...m.master.set] });
      const L = (idx[mc] ||= {}), day = (L[d] ||= []);
      if (kind === 'bars' && !day.includes(sym)) day.push(sym);
    }
    for (const mc of YJS_MCS) { // 오래된 장 날짜 지움 (최근 YJS.keepDays 일만)
      const L = idx[mc] || {}, ds = Object.keys(L).sort();
      for (const d of ds.slice(0, Math.max(0, ds.length - YJS.keepDays))) { for (const s of L[d]) del.push(`bars:${mc}:${d}:${s}`); del.push(`master:${mc}:${d}`); delete L[d]; }
    }
    const SI = obj(idx.snap) || (idx.snap = {}); // 📈 v228.186 스캔 사진 (종목·날짜마다 60분 묶음 · 같은 날짜 수만 지킴)
    for (const [key, x] of R.snapQ) { put[key] = x.json; const L = ((SI[x.mc] ||= {})[x.d] ||= {}); L[x.sym] = Math.max(+L[x.sym] || 0, x.k); }
    for (const mc of YJS_MCS) {
      const L = obj(SI[mc]) || {}, ds = Object.keys(L).sort();
      for (const d of ds.slice(0, Math.max(0, ds.length - YJS.keepDays))) { for (const [s, km] of Object.entries(obj(L[d]) || {})) for (let i = 0; i <= Math.min(YJS.snapChunks, +km || 0); i++) del.push(`snap:${mc}:${d}:${s}:${i}`); delete L[d]; }
    }
    put.idx = idx;
    try { await k.putMany(put, del); R.dirty.clear(); R.snapQ.clear(); } catch (e) { R.kvNote = `저장 실패: ${short(e, 40)}`; R.kv = null; }
  }
  const lagPush = (m, key, lag) => { const a = m[key]; a.push(Math.round(lag)); if (a.length > YJS.lagN) a.splice(0, a.length - YJS.lagN); };

  // 장 날짜가 바뀌면 그날 것 새로 (지난 날 시리즈는 저장소에만)
  function newDay(m, d) {
    if (m.date === d) return;
    m.date = d; m.series = {}; m.daily = {}; m.proxy = {}; m.hist = {}; m.watch = []; m.cands = []; m.elig = {}; m.warn = {}; m.px = {}; m.ob = {}; m.rankAt = 0; m.rankedAt = 0; m.pxAt = 0; m.rej = {}; m.barLags = [];
    const t = now(); for (const [s, x] of Object.entries(m.info)) if (!(t - x.at <= YJS.infoMs)) delete m.info[s]; // 오래된 종목 정보 버림 (날마다 쌓이지 않게)
  }
  async function stepCal(m, t) {
    const d = yjsDate(m.mc, t);
    if (m.cal && m.cal.date === d && t - m.calAt < YJS.calMs) return;
    const r = await run(m, 'yjCalendar', { mc: m.mc, date: d });
    const td = r.today;
    if (!td || td.date !== d) { m.cal = { known: false, date: d }; m.calAt = t; m.err = '장 달력 날짜가 다름'; m.errAt = t; return; }
    const pd = String(r.prev?.date || '');
    m.cal = { known: true, date: d, reg: td.reg && fin(td.reg.s) && fin(td.reg.e) ? { s: td.reg.s, e: td.reg.e } : null, prevDate: /^\d{4}-\d{2}-\d{2}$/.test(pd) && pd < d ? pd : '' }; // 앞 거래일 (갭 % 용)
    m.calAt = t;
  }
  async function stepMaster(m, t) {
    const M = YJS_MKT[m.mc], d = m.date;
    if (m.master.d === d) return;
    if (!m.master.todo.length || m.master.todoD !== d) { m.master.todo = [...M.venues]; m.master.todoD = d; m.master.nextSet = new Set(); m.master.nextVenue = {}; }
    while (m.master.todo.length) {
      const v = m.master.todo[0];
      const r = await run(m, 'yjMaster', { market: v });
      const list = Array.isArray(r.list) ? r.list : [];
      let n = 0; for (const x of list) { const s = String(x?.s || ''); if (M.symRe.test(s) && !YJS_EXCL.includes(s)) { m.master.nextSet.add(s); n++; } }
      m.master.nextVenue[v] = n; m.master.todo.shift();
    }
    m.master = { d, set: m.master.nextSet, venue: m.master.nextVenue, n: m.master.nextSet.size, at: t, todo: [] };
    R.dirty.add(`master|${m.mc}|${d}`);
  }
  // 관찰 목록: 순위 → 종목 정보 → 유의사항 · 조회 하나가 실패해도 목록은 만듦 (그 종목만 막힘 · 다른 종목·시세·분봉은 계속)
  async function stepWatch(m, t) {
    const soft = async f => { try { await f(); return null; } catch (e) { if (!(e instanceof Stop)) throw e; if (e.message === 'budget' || e.message === 'off') throw e; return e; } };
    if (t - m.rankAt >= YJS.rankMs) {
      await soft(async () => {
        const r = await run(m, 'yjRankings', { mc: m.mc, count: 60 });
        m.rankAt = t; m.rankedAt = +r.rankedAt || 0;
        m.cands = yjsCands(r.list, m.master.set, m.mc);
      });
    }
    const need = m.cands.filter(s => !m.info[s] || t - m.info[s].at > YJS.infoMs);
    if (need.length) {
      await soft(async () => {
        const r = await run(m, 'yjStocks', { syms: need.slice(0, 200) });
        for (const x of Array.isArray(r.list) ? r.list : []) if (x?.sym) m.info[x.sym] = { ...x, at: t };
        for (const s of need) if (!m.info[s]) m.info[s] = { sym: s, type: '?', at: t }; // 답에 없음 → 막힘
      });
    }
    const N = yjsWatchN(C()), watch = [], wd = yjsWarnDay(t);
    if (m.pin && YJS_MKT[m.mc].symRe.test(m.pin) && !YJS_EXCL.includes(m.pin)) watch.push(m.pin); // 📒 v228.187 모의 보유·주문 종목은 순위에서 빠져도 계속 봄
    let halt = null; // 한도 양보 · 박자 한도 → 이번 박자엔 유의사항 더 안 물음 (이미 아는 것으로 목록)
    try {
      for (const s of m.cands) {
        if (watch.length >= N && s !== m.pin) { if (!m.pin) break; continue; }
        if (!m.info[s]) continue; // 종목 정보 아직 (다음 박자)
        const pre = yjsEligible(m.info[s], [], m.mc, wd); // 유의사항 빼고 먼저
        if (!pre.ok) { m.elig[s] = pre; continue; }
        if (!halt && (!m.warn[s] || t - m.warn[s].at > YJS.warnMs)) {
          try {
            const r = await run(m, 'yjWarnings', { sym: s });
            m.warn[s] = { at: t, list: Array.isArray(r.list) ? r.list : null };
          } catch (e) {
            if (!(e instanceof Stop)) throw e;
            if (e.message === 'fail') m.warn[s] = { at: t - YJS.warnMs + YJS.warnRetryMs, list: null }; // 이 종목만 '유의사항 모름' → 막힘 · 5분 뒤 다시
            else halt = e;
          }
        }
        if (!m.warn[s]) continue; // 아직 못 물어봄
        const e = yjsEligible(m.info[s], m.warn[s].list, m.mc, wd);
        m.elig[s] = e;
        if (e.ok && s !== m.pin) watch.push(s);
      }
    } finally { m.watch = watch; }
    if (halt && (halt.message === 'budget' || halt.message === 'off')) throw halt;
  }
  function seriesOf(m, s) {
    let se = m.series[s];
    if (!se) { se = m.series[s] = yjsSeries(s, m.mc, m.date, m.cal?.reg || null, m.info[s]?.mkt || ''); }
    return se;
  }
  function takeBars(m, se, r, own = true) { // own = 관찰 종목 (저장·시장 셈에 넣음) · false = 지수 ETF (메모리만 · 시장 셈·지연 표본에 안 넣음)
    const rx = +r.rx || now(), mrej = own ? m.rej : {};
    if (r.cur && r.cur !== YJS_MKT[m.mc].cur) { bump(se.rej, 'cur', (r.bars || []).length); bump(mrej, 'cur', (r.bars || []).length); return; }
    const recs = [], seen = new Set();
    for (const raw of Array.isArray(r.bars) ? r.bars : []) {
      const n = yjsNorm(raw, { sym: se.sym, mc: m.mc, cur: r.cur, rx, sess: se.sess });
      if (!n.ok) { if (n.why !== 'out') { bump(se.rej, n.why); bump(mrej, n.why); if (n.why === 'skew' && own) m.skew++; } continue; }
      if (!n.closed) continue;
      if (seen.has(n.rec.t)) { bump(se.rej, 'dup'); bump(mrej, 'dup'); continue; } // 한 답 안에서 같은 봉 두 번
      seen.add(n.rec.t); n.rec.venue = se.venue; recs.push(n.rec);
    }
    const g = yjsMerge(se, recs);
    if (g.revised) { bump(mrej, 'revised', g.revised); if (own) R.dirty.add(`bars|${m.mc}|${m.date}|${se.sym}`); }
    if (g.conflict - g.revised > 0) bump(mrej, 'dup_conflict', g.conflict - g.revised);
    se.lastRx = rx;
    const lb = se.bars[se.bars.length - 1];
    if (lb && own) lagPush(m, 'barLags', rx - lb[0]);
    if (g.added && own) R.dirty.add(`bars|${m.mc}|${m.date}|${se.sym}`);
  }
  // 분봉: 한 종목에 한 박자 한 번 · 차례: ① 끝 (지난 받기 뒤 빈 만큼 · 처음엔 200) ② 장 앞부분 (before 로 한 쪽씩) ③ 가운데 빈 분 (같은 구멍 최대 holeTries 번)
  //  성공한 뒤에만 표시 (실패·한도·박자 한도면 다음 박자에 다시) · 장 끝난 뒤 postMs 동안도 받음 (마지막 봉 = 종가 단일가)
  function holeOf(se) {
    const S = se.sess; if (!S || !se.bars.length) return null;
    const tried = se.tried || (se.tried = {});
    let prev = S.s; // 앞 봉의 끝 시각
    for (const b of se.bars) {
      if (b[0] - prev > 60e3) { const key = String(b[0]); if ((tried[key] || 0) < YJS.holeTries) return { key, before: b[0] - 60e3, n: Math.round((b[0] - prev) / 60e3) - 1 }; }
      prev = b[0];
    }
    return null;
  }
  async function stepBars(m, t) {
    if (t % 60e3 < YJS.barGraceMs) return; // 분이 막 바뀐 때는 기다림 (봉이 닫힐 시간)
    for (const s of m.watch) await barsOne(m, t, seriesOf(m, s), true);
  }
  // 한 종목 한 박자 한 번 (own = 관찰 종목 · false = 지수 ETF)
  async function barsOne(m, t, se, own) {
    const s = se.sym, S = se.sess;
    const doneThrough = Math.floor((t - YJS.closeGraceMs) / 60e3) * 60e3, lastT = se.bars.length ? se.bars[se.bars.length - 1][0] : 0;
    const tailDone = S && lastT >= S.e; // 마지막 봉 (장 끝) 까지 있음
    if (t - se.fetchAt >= YJS.barMs && (!se.bars.length || !tailDone)) { // ① 끝
      const first = !se.bars.length;
      const missN = first ? 200 : Math.ceil((Math.min(S ? S.e : doneThrough, doneThrough) - lastT) / 60e3);
      const count = first ? 200 : Math.min(200, Math.max(YJS.tailMin, missN + 2));
      const r = await run(m, 'yjCandles1m', { sym: s, count });
      se.fetchAt = t; takeBars(m, se, r, own);
      if (first && !r.next) se.back = true; // 더 앞은 없음
      return;
    }
    if (!S || !se.bars.length) return;
    if (!se.back) { // ② 장 앞부분
      const old = se.bars[0];
      if (!old || old[0] - 60e3 <= S.s) { se.back = true; return; }
      const n0 = se.bars.length;
      const r2 = await run(m, 'yjCandles1m', { sym: s, count: 200, before: new Date(old[0] - 60e3).toISOString() });
      takeBars(m, se, r2, own);
      se.backN = (se.backN || 0) + 1;
      if (se.bars.length === n0 || se.bars[0][0] - 60e3 <= S.s || se.backN >= 4) se.back = true; // 더 못 받음 · 다 받음 · 4쪽 넘음 → 그만
      return;
    }
    const h = holeOf(se); // ③ 가운데 빈 분 (끊겼다 돌아온 뒤 등)
    if (h) {
      se.tried[h.key] = (se.tried[h.key] || 0) + 1;
      const r3 = await run(m, 'yjCandles1m', { sym: s, count: Math.min(200, h.n + 2), before: new Date(h.before).toISOString() });
      takeBars(m, se, r3, own);
    }
  }
  // 📈 v228.186 지수 ETF 1분봉 (시장 방향 읽기만 · 스캔 모드만 · 박자 한도 안 · 관찰 종목 다음 · 메모리만 · 후보 아님)
  //  옛 서버 (이 종목 조회를 안 받아 줌) 면 실패 → 그 종목만 쉼 (3번 뒤 10분) · 시장 오류 칸은 안 건드림
  async function stepProxy(m, t) {
    if (t % 60e3 < YJS.barGraceMs) return;
    for (const s of YJS_PROXY[m.mc] || []) {
      let se = m.proxy[s];
      if (!se) se = m.proxy[s] = yjsSeries(s, m.mc, m.date, m.cal?.reg || null, 'proxy');
      if (!se.sess && m.cal?.reg) se.sess = { ...m.cal.reg };
      if ((se.cool || 0) > t) continue;
      const e0 = m.err, a0 = m.errAt;
      try { await barsOne(m, t, se, false); se.failN = 0; } catch (e) {
        if (!(e instanceof Stop) || e.message !== 'fail') throw e;
        se.failN = (se.failN || 0) + 1; se.err = m.err; m.err = e0; m.errAt = a0;
        se.cool = t + (se.failN >= 3 ? YJS.proxyCoolMs : YJS.barMs);
      }
    }
  }
  // 📈 v228.186 지난 장 기록 (RVOL·갭 용 · 저장소에서 하루 한 번 · 종목마다 가까운 histDays 장) → [{ date, s, e, tv: [[t, 거래량]], lastT, lastC }]
  async function histLoad(m, syms) {
    if (!m || !m.date) return;
    const need = (Array.isArray(syms) ? syms : []).filter(s => m.hist[s]?.d !== m.date).slice(0, YJS.histPerScan);
    if (!need.length) return;
    const k = await kv(); if (!k || typeof k.getMany !== 'function') return; // 저장소 없음 → 지난 장 모름 (RVOL = 기록 모자람)
    const L = obj(R.idx?.[m.mc]) || {}, ds = Object.keys(L).filter(d => d < m.date && Array.isArray(L[d])).sort().reverse().slice(0, YJS.histDays), keys = [];
    for (const s of need) for (const d of ds) if (L[d].includes(s)) keys.push(`bars:${m.mc}:${d}:${s}`);
    const got = keys.length ? await k.getMany(keys) : {};
    for (const s of need) {
      const list = [];
      for (const d of ds) {
        try {
          const raw = got[`bars:${m.mc}:${d}:${s}`]; if (!raw) continue;
          const se = typeof raw === 'string' ? JSON.parse(raw) : raw;
          if (se?.sym !== s || se.mc !== m.mc || se.date !== d || !fin(se.sess?.s) || !fin(se.sess?.e) || !Array.isArray(se.bars) || !se.bars.length) continue;
          const lb = se.bars[se.bars.length - 1];
          list.push({ date: d, s: se.sess.s, e: se.sess.e, tv: se.bars.map(b => [b[0], b[5]]), lastT: lb[0], lastC: lb[4] });
        } catch { /* 그 날 것만 버림 */ }
      }
      m.hist[s] = { d: m.date, list };
    }
  }
  const snapKey = (mc, d, sym, k) => `snap:${mc}:${d}:${sym}:${k}`;
  const snapOk = (mc, d, sym, k) => !!MK[mc] && /^\d{4}-\d{2}-\d{2}$/.test(String(d)) && YJS_MKT[mc].symRe.test(String(sym)) && Number.isInteger(k) && k >= 0 && k <= YJS.snapChunks;
  // 스캐너에 주는 것 (읽기 + 자기 사진 저장만 · 토스 부르기 없음)
  const X = Object.freeze({
    mk: mc => MK[mc] || null, excl: YJS_EXCL, proxy: YJS_PROXY, closeGraceMs: YJS.closeGraceMs,
    hist: (mc, syms) => histLoad(MK[mc], syms), histOf: (mc, s) => MK[mc]?.hist[s]?.list || [],
    async snapLoad(mc, d, sym, k) {
      if (!snapOk(mc, d, sym, k)) return null;
      const key = snapKey(mc, d, sym, k), q = R.snapQ.get(key);
      if (q) return JSON.parse(q.json);
      const kvv = await kv(); if (!kvv) return null;
      const raw = await kvv.get(key);
      return raw ? (typeof raw === 'string' ? JSON.parse(raw) : raw) : null;
    },
    snapSave(mc, d, sym, k, rows) {
      if (!snapOk(mc, d, sym, k) || !Array.isArray(rows) || MK[mc].date !== d) return false;
      R.snapQ.set(snapKey(mc, d, sym, k), { mc, d, sym, k, json: JSON.stringify(rows) });
      return true;
    },
  });
  // 📒 v228.187 모의 매매에 주는 것 (읽기 + 'paper:' 칸 저장 + 볼 종목 하나 정하기 · 토스 부르기·주문 없음) · 저장소가 없으면 던짐 → 새 매수 없음
  const XP = Object.freeze({
    mk: mc => MK[mc] || null, excl: YJS_EXCL, ct: t => Math.floor((t - YJS.closeGraceMs) / 60e3) * 60e3,
    pin: (mc, s) => { if (MK[mc]) MK[mc].pin = s && YJS_MKT[mc].symRe.test(s) && !YJS_EXCL.includes(s) ? s : ''; },
    async pGet(k) { if (!String(k).startsWith('paper:')) throw new Error('모의 칸 아님'); const s = await kv(); if (!s) throw new Error('저장소 없음'); return s.get(k); },
    async pPut(o, del = []) { if ([...Object.keys(o), ...del].some(k => !k.startsWith('paper:'))) throw new Error('모의 칸 아님'); const s = await kv(); if (!s) throw new Error('저장소 없음'); try { return await s.putMany(o, del); } catch (e) { R.kv = null; throw e; } },
  });
  async function stepPx(m, t) {
    if (!m.watch.length || t - m.pxAt < YJS.pxMs) return;
    const r = await run(m, 'yjPrices', { syms: m.watch });
    m.pxAt = t;
    const rx = +r.rx || t;
    for (const x of Array.isArray(r.list) ? r.list : []) {
      if (!m.watch.includes(x?.sym)) continue;
      if (x.cur && x.cur !== YJS_MKT[m.mc].cur) { bump(m.rej, 'cur'); continue; }
      if (!(+x.px > 0)) { bump(m.rej, 'px'); continue; }
      const L = yjsLag(rx, x.ts);
      if (!L.ok) { bump(m.rej, L.why === 'skew' ? 'skew' : 'px_no_ts'); if (L.why === 'skew') m.skew++; m.px[x.sym] = { px: +x.px, ts: null, rx }; continue; }
      m.px[x.sym] = { px: +x.px, ts: x.ts, rx, lag: L.lag };
      lagPush(m, 'lags', L.lag);
    }
  }
  // 📒 v228.190 10일 보유 모의가 달라는 것: 일봉 · 종목 정보 · 유의사항 (조회만 · 국장만 · 하나가 실패해도 다음 것 · 안 되면 다음 박자)
  async function stepSwing(m, t) {
    if (!swing || m.mc !== 'KR' || yjsMode(C()) !== 'scan') return;
    const w = swing.need(m, t), wd = yjsWarnDay(t); m.daily ||= {};
    if (w.info.length) {
      const r = await run(m, 'yjStocks', { syms: w.info });
      for (const x of Array.isArray(r.list) ? r.list : []) if (x?.sym) m.info[x.sym] = { ...x, at: t };
      for (const s of w.info) if (!m.info[s]) m.info[s] = { sym: s, type: '?', at: t };
    }
    for (const s of w.warn) {
      if (!m.info[s]) continue;
      if (!m.warn[s]?.list) { const r = await run(m, 'yjWarnings', { sym: s }); m.warn[s] = { at: t, list: Array.isArray(r.list) ? r.list : null }; }
      m.elig[s] = yjsEligible(m.info[s], m.warn[s].list, m.mc, wd);
    }
    for (const s of w.bars) {
      const n = (m.daily[s]?.n || 0) + 1;
      try {
        const r = await run(m, 'yjCandles1d', { sym: s, count: 100 }), a = r.cur && r.cur !== YJS_MKT[m.mc].cur ? [] : (r.bars || []).filter(b => /^\d{4}-\d{2}-\d{2}$/.test(String(b?.[0])) && b.slice(1, 5).every(x => fin(x) && x > 0) && fin(b[5]) && b[5] >= 0).sort((x, y) => (x[0] < y[0] ? -1 : 1));
        m.daily[s] = { at: t, n, bars: a.length ? a : null };
      } catch (e) { if (!(e instanceof Stop) || e.message !== 'fail') throw e; m.daily[s] = { at: t, n, bars: null }; }
    }
  }
  // 📒 v228.187 모의 보유·주문 종목: 박자마다 새 호가 (맨 앞 · 박자 한도 안)
  async function stepHot(m, t) {
    if (!m.pin || YJS_EXCL.includes(m.pin)) return;
    takeOb(m, t, m.pin, await run(m, 'yjOrderbook', { sym: m.pin }));
  }
  function takeOb(m, t, s, r) {
    const a = +r.asks?.[0]?.[0], b = +r.bids?.[0]?.[0], qa = +r.asks?.[0]?.[1], qb = +r.bids?.[0]?.[1], ok = a > 0 && b > 0 && a >= b && (!r.cur || r.cur === YJS_MKT[m.mc].cur);
    m.ob[s] = { spr: ok ? Math.round((a - b) / ((a + b) / 2) * 1e5) / 10 : null, ts: r.ts ?? null, rx: +r.rx || t, bid: ok ? b : null, ask: ok ? a : null, bidQty: qb > 0 ? qb : 0, askQty: qa > 0 ? qa : 0 };
    if (a > 0 && b > 0 && a < b) bump(m.rej, 'ob_cross');
    const L = yjsLag(+r.rx || t, r.ts);
    if (L.ok) lagPush(m, 'lags', L.lag);
  }
  // 호가 · 체결 (한 박자에 한 종목씩 돌아가며 · 호가 차이와 지연 표본)
  async function stepOb(m, t) {
    if (!m.watch.length || t - m.obAt < YJS.obMs) return;
    if (budget <= 0) throw new Stop('budget'); // 🐞 v228.186: 이번 박자 한도가 다 찼으면 순번을 안 씀 (예전엔 그 종목을 건너뜀)
    m.obAt = t;
    // 🐞 v228.186 고침: 호가·체결 순번을 따로 (예전엔 관찰 종목이 짝수면 절반은 호가를 한 번도 안 물음) · 넷 중 셋은 호가 (스캔 거름에 필요 · 20종목이 6분 안에 한 바퀴)
    const useTr = m.rot % 4 === 3; m.rot++;
    const s = m.watch[(useTr ? m.trN++ : m.obN++) % m.watch.length];
    if (useTr) {
      const r = await run(m, 'yjTrades', { sym: s, count: 5 });
      const ts = Math.max(...(r.list || []).map(x => +x?.ts).filter(fin), -Infinity);
      const L = yjsLag(+r.rx || t, fin(ts) ? ts : NaN);
      if (L.ok) lagPush(m, 'lags', L.lag); else if (L.why === 'skew') { m.skew++; bump(m.rej, 'skew'); }
      return;
    }
    takeOb(m, t, s, await run(m, 'yjOrderbook', { sym: s }));
  }
  async function stepMarket(m, t) {
    // 한 부분이 한도 양보·실패여도 다음 부분은 함 (그룹이 다름) · 박자 한도·⚙ 꺼짐이면 이 시장 멈춤
    const part = async f => { try { await f(m, t); } catch (e) { if (!(e instanceof Stop)) throw e; if (e.message === 'budget' || e.message === 'off') throw e; } };
    try {
      await part(stepCal);
      if (!m.cal || m.cal.date !== yjsDate(m.mc, t)) { m.phase = 'unknown'; return; } // 오늘 달력을 못 받음 → 장 상태 모름 (조회 안 함)
      newDay(m, m.cal.date);
      m.phase = yjsPhase(m.cal, t);
      if (m.phase === 'unknown' || m.phase === 'closed') return;
      if (m.phase === 'pre') await part(stepSwing); // 📒 v228.190 장 시작 1시간 전부터 일봉 (매수는 정규장에서만)
      await stepMaster(m, t);
      for (const se of Object.values(m.series)) if (!se.sess && m.cal?.reg) se.sess = { ...m.cal.reg };
      if (m.phase === 'post') { // 장 끝 뒤 잠깐: 마지막 봉 (종가 단일가) · 빈 분만 (시세·호가·관찰 목록은 안 바꿈)
        if (m.cal.reg && t - m.cal.reg.e <= YJS.postMs) await part(stepBars);
        return;
      }
      if (m.phase !== 'regular') return;
      if (paper || swing) await part(stepHot);
      await part(stepSwing);
      await part(stepWatch);
      await part(stepPx);
      await part(stepBars);
      await part(stepOb);
      if (scan && yjsMode(C()) === 'scan') await part(stepProxy); // 📈 v228.186 지수 ETF (맨 뒤 · 남은 박자 한도로)
    } catch (e) {
      if (e instanceof Stop) return;
      m.err = short(e); m.errAt = now();
    }
  }
  async function step0() {
    const mode = yjsMode(C()); R.mode = mode;
    if (mode === 'off') { R.last = 'off'; return 'off'; } // ⚙ 꺼짐 → 부르기 0
    if (typeof tossRun !== 'function') { R.last = 'nopath'; return 'nopath'; }
    if (!writer()) { R.last = 'ro'; return 'ro'; }
    if (R.busy) return 'busy';
    R.busy = true; R.ticks++;
    try {
      const t = now(); budget = YJS.callsPerTick;
      for (const mc of YJS_MCS) { if (yjsMode(C()) === 'off') break; await stepMarket(MK[mc], t); }
      // 📈 v228.186 스캐너·지표 (자기 try 안 · 여기서 터져도 데이터 받기·저장·다른 칸은 그대로) · ⚙ 'data' 면 안 돎
      if (scan && yjsMode(C()) === 'scan') { try { await scan.tick(X, t); R.scanErr = ''; } catch (e) { R.scanErr = short(e); R.scanErrAt = now(); } }
      if (paper && scan && yjsMode(C()) === 'scan') { try { await paper.tick(XP, t, mc => scan.last(mc)); } catch { /* 모의 칸 안에서 끝남 */ } } // 📒 v228.187
      if (swing && yjsMode(C()) === 'scan') { try { await swing.tick(XP, t, !paper?.idle || paper.idle()); } catch { /* 모의 칸 안에서 끝남 */ } } // 📒 v228.190
      try { await flush(); } catch (e) { R.kvNote = `저장 실패: ${short(e, 40)}`; }
      R.err = ''; R.last = 'ok';
      return 'ok';
    } finally { R.busy = false; }
  }
  // 바깥 경계: 무슨 일이 있어도 던지지 않음 (코인·미국 v1.0·국내 3칸으로 안 번짐)
  async function step() {
    try { return await step0(); } catch (e) { R.err = short(e); R.errAt = now(); R.busy = false; R.last = 'err'; return 'err'; }
  }
  function health(m, t) {
    let fresh = 0, stale = 0;
    for (const s of m.watch) {
      const p = m.px[s], se = m.series[s], lb = se?.bars?.[se.bars.length - 1];
      const pxOk = p && fin(p.ts) && t - p.ts <= YJS.staleMs, barOk = lb && t - lb[0] <= YJS.staleMs;
      if (m.phase === 'regular' && pxOk && barOk) fresh++; else stale++;
    }
    const blocked = Object.values(m.elig).filter(e => e && !e.ok).length;
    const lagMed = median(m.lags), barLagMed = median(m.barLags);
    let gaps = 0, have = 0, expect = 0;
    const ct = Math.floor((t - YJS.closeGraceMs) / 60e3) * 60e3;
    for (const s of m.watch) { // 빈 분은 마지막으로 받은 때까지만 셈 (다음 받기 전 1분 깜빡임 없게)
      const se = m.series[s]; if (!se) continue;
      const upTo = Math.min(ct, se.lastRx ? Math.floor((se.lastRx - YJS.closeGraceMs) / 60e3) * 60e3 : 0);
      const g = yjsGaps(se, upTo); gaps += g.missing; have += g.have; expect += g.expect;
    }
    const why = Object.entries(m.elig).filter(([, e]) => e && !e.ok).reduce((a, [, e]) => (bump(a, e.why), a), {});
    return {
      phase: m.phase, date: m.date, reg: m.cal?.reg ? { s: m.cal.reg.s, e: m.cal.reg.e } : null, watchN: m.watch.length, watch: m.watch.slice(0, YJS.watchMax),
      fresh, stale, blocked, blockWhy: why, lagMed, lagN: m.lags.length, barLagMed, delayed: lagMed != null && lagMed > YJS.delayedMs,
      gaps, have, expect, masterN: m.master.n, masterD: m.master.d, masterVenue: { ...m.master.venue }, rej: { ...m.rej }, skew: m.skew,
      err: m.err, errAt: m.errAt, okAt: m.okAt, calls: m.calls, rateN: m.rate.n, rateWait: Math.max(0, ...Object.values(m.rate.until).map(u => u - t)),
    };
  }
  return {
    step,
    start() { if (!R.timer) { R.timer = setI(() => { step(); }, YJS.tickMs); try { R.timer?.unref?.(); } catch { /* node */ } } return this; },
    stop() { if (R.timer) { clrI(R.timer); R.timer = null; } },
    view(t = now()) {
      try {
        const mode = yjsMode(C());
        const v = { v: 1, mode, at: t, path: typeof tossRun === 'function', last: R.last, err: R.err, store: R.kv ? 'idb' : R.kvNote || '메모리', calls: R.calls, mk: Object.fromEntries(YJS_MCS.map(mc => [mc, health(MK[mc], t)])) };
        if (scan && mode === 'scan') { try { v.scan = scan.view(t); if (R.scanErr) v.scanErr = R.scanErr; } catch (e) { v.scanErr = short(e); } } // 📈 v228.186
        if (paper && mode === 'scan') { try { v.paper = paper.view(t); } catch { /* 모의 칸만 */ } }
        if (swing && mode === 'scan') { try { v.swing = swing.view(t); } catch { /* 모의 칸만 */ } }
        return v;
      } catch (e) { return { v: 1, mode: 'data', at: t, err: short(e), mk: {} }; }
    },
    series: (mc, sym) => MK[mc]?.series[sym] || null,
    scanX: X,
    agg: (mc, sym, m, t = now()) => { const se = MK[mc]?.series[sym]; return se ? yjsAgg(se.bars, m, se.sess, Math.floor((t - YJS.closeGraceMs) / 60e3) * 60e3) : []; },
    _mk: MK,
  };
}
// 서버 앱 크롬: 저장소 열기 (코인 'pt' 와 다른 DB)
export const yjsKvOpen = () => openKV(globalThis.indexedDB, YJS_DB);

// ── 폰으로 보낼 상태 (숫자·짧은 글·종목 이름만 · 키·토큰·계좌 없음)
const S_ = (x, n) => String(x ?? '').replace(/[<>\r\n]/g, ' ').slice(0, n);
const N_ = x => (fin(+x) && x !== null && x !== '' ? Math.round(+x) : null);
const TS_ = x => { const n = N_(x); return n != null && n > 0 && n < 8.64e15 ? n : null; }; // 그릴 수 있는 시각만 (Date 범위)
const SYM_OK = s => YJS_MKT.KR.symRe.test(s) || YJS_MKT.US.symRe.test(s);
export function yjsViewIn(o) {
  if (!obj(o)) return null;
  const mkIn = x => {
    if (!obj(x)) return null;
    const cnt = y => (obj(y) ? Object.fromEntries(Object.entries(y).slice(0, 16).filter(([k]) => /^[a-z_0-9]{1,30}$/.test(k)).map(([k, v]) => [k, Math.max(0, Math.round(+v || 0))])) : {});
    return {
      phase: Object.hasOwn(YJS_PHASE_KO, x.phase) ? x.phase : 'unknown', date: /^\d{4}-\d{2}-\d{2}$/.test(String(x.date || '')) ? x.date : '',
      reg: obj(x.reg) && TS_(x.reg.s) && TS_(x.reg.e) && TS_(x.reg.e) > TS_(x.reg.s) ? { s: TS_(x.reg.s), e: TS_(x.reg.e) } : null,
      watchN: Math.max(0, Math.min(YJS.watchMax, N_(x.watchN) || 0)), watch: (Array.isArray(x.watch) ? x.watch : []).map(String).filter(SYM_OK).slice(0, YJS.watchMax),
      fresh: Math.max(0, N_(x.fresh) || 0), stale: Math.max(0, N_(x.stale) || 0), blocked: Math.max(0, N_(x.blocked) || 0), blockWhy: cnt(x.blockWhy),
      lagMed: N_(x.lagMed), lagN: Math.max(0, N_(x.lagN) || 0), barLagMed: N_(x.barLagMed), delayed: x.delayed === true,
      gaps: Math.max(0, N_(x.gaps) || 0), have: Math.max(0, N_(x.have) || 0), expect: Math.max(0, N_(x.expect) || 0),
      masterN: Math.max(0, N_(x.masterN) || 0), masterD: /^\d{4}-\d{2}-\d{2}$/.test(String(x.masterD || '')) ? x.masterD : '', masterVenue: cnt(Object.fromEntries(Object.entries(obj(x.masterVenue) || {}).map(([k, v]) => [k.toLowerCase(), v]))),
      rej: cnt(x.rej), skew: Math.max(0, N_(x.skew) || 0), err: S_(x.err, 100), errAt: TS_(x.errAt) || 0, okAt: TS_(x.okAt) || 0,
      calls: Math.max(0, N_(x.calls) || 0), rateN: Math.max(0, N_(x.rateN) || 0), rateWait: Math.max(0, N_(x.rateWait) || 0),
    };
  };
  const scanV = o.mode === 'scan' ? (() => { try { return yjcViewIn(o.scan); } catch { return null; } })() : null; // 📈 v228.186 스캔 (숫자·짧은 글만)
  const papV = o.mode === 'scan' && o.paper ? (() => { try { return yjpViewIn(o.paper); } catch { return null; } })() : null; // 📒 v228.187
  const swV = o.mode === 'scan' && o.swing ? (() => { try { return yjwViewIn(o.swing); } catch { return null; } })() : null; // 📒 v228.190
  return { ...(scanV ? { scan: scanV } : {}), ...(swV ? { swing: swV } : {}), ...(papV ? { paper: papV } : {}), ...(o.mode === 'scan' && o.scanErr ? { scanErr: S_(o.scanErr, 80) } : {}), v: 1, mode: YJS_MODES.includes(o.mode) ? o.mode : 'data', at: TS_(o.at) || 0, path: o.path !== false, last: S_(o.last, 12), err: S_(o.err, 100), store: S_(o.store, 60), calls: Math.max(0, N_(o.calls) || 0), mk: Object.fromEntries(YJS_MCS.map(mc => [mc, mkIn(obj(o.mk)?.[mc])]).filter(([, v]) => v)) };
}

// ── 유진 카드 한 칸 (그리기만 · 요청 0)
const sec = ms => (fin(ms) ? (ms < 60e3 ? `${(ms / 1e3).toFixed(ms < 10e3 ? 1 : 0)}초` : `${(ms / 60e3).toFixed(1)}분`) : '—');
const hmSafe = (ms, tz) => { try { return tzHm(ms, tz); } catch { return '—'; } };
const REJ_KO = { revised: '고쳐진 봉 (새 값)', no_ts: '시각 없음', off_grid: '분 칸 아님', ohlc: 'OHLC 이상', no_vol: '거래량 없음', neg_vol: '거래량 음수', skew: '시계 어긋남', dup: '같은 봉', dup_conflict: '같은 시각 다른 값', cur: '통화 다름', px: '값 이상', px_no_ts: '값 시각 없음', ob_cross: '호가 뒤집힘', no_rx: '받은 시각 없음' };
export function yjsCardHtml(v, { esc = x => String(x), now = Date.now(), where = 'srv' } = {}) {
  const sc = v?.mode === 'scan', pp = sc && v.paper ? v.paper : null;
  const h = sc ? `<h4>📈 주식 두뇌 (${pp ? '스캔 + 모의 매매 · 진짜 주문 없음' : '스캔 중 · 주문 없음'})</h4>` : '<h4>📈 주식 두뇌 (데이터 점검 중 · 주문 없음)</h4>';
  const foot = pp ? '<p class="note">진짜 주문은 안 나가요 (주문 코드 없음) · 실전은 모의 성적을 보고 대표님이 따로 승인할 때만 · 점수는 수익 확률이 아님 · 코인 유진·미국 v1.0·국내 3칸과 장부가 따로</p>' : sc ? '<p class="note">조회만 · 스캔은 거르기와 지표 보기까지 (사고팔 판단·점수·주문·그림자 주문 없음) · 전략·리스크는 다음 단계 (대표님 승인 뒤) · 코인 유진·미국 v1.0·국내 3칸과 따로 돎</p>'
    : '<p class="note">조회만 (토스 시세·종목 정보·장 달력·순위) · 주문·그림자 주문 없음 · 전략·리스크는 다음 단계 (대표님 승인 뒤) · 코인 유진·미국 v1.0·국내 3칸과 따로 돎</p>';
  if (!v) return h + `<p class="note">${where === 'phone' ? '☁️ 서버 앱이 돌리는 칸 · 서버 상태를 받는 중 (서버 앱이 새 버전이 되면 여기 보여요)' : '서버 앱(☁️ 서버 모드 크롬)에서만 돎 · 이 기계엔 토스 길이 없음'}</p>` + foot;
  if (v.mode === 'off') return h + '<p class="note">⚙ 꺼짐 (주식 두뇌 · 토스 조회 0번) · 켜려면 ⚙ 📈 유진 주식 두뇌 = 스캔</p>' + foot;
  const lines = [];
  for (const mc of YJS_MCS) {
    const x = v.mk?.[mc]; if (!x) continue;
    const M = YJS_MKT[mc], ph = YJS_PHASE_KO[x.phase] || x.phase;
    const reg = x.reg ? ` ${hmSafe(x.reg.s, M.tz)}~${hmSafe(x.reg.e, M.tz)} 현지` : '';
    const lag = x.lagN ? `지연 중앙값 ${sec(x.lagMed)} (${x.lagN}개)${x.delayed ? ' ⚠ 지연 시세 의심' : ''}` : '지연 아직 못 잼';
    const rj = Object.entries(x.rej || {}).filter(([, n]) => n > 0).slice(0, 4).map(([k, n]) => `${REJ_KO[k] || k} ${n}`).join(' · ');
    const bw = Object.entries(x.blockWhy || {}).slice(0, 3).map(([k, n]) => `${k} ${n}`).join(' · ');
    lines.push(`<p class="note">${M.flag} ${esc(ph)}${esc(reg)}${x.date ? ` · ${esc(x.date)}` : ''} · 관찰 ${x.watchN}종목 · 🟢 신선 ${x.fresh} · 🟡 오래됨 ${x.stale} · ⛔ 막힘 ${x.blocked}${bw ? ` (${esc(bw)})` : ''}</p>`
      + `<p class="note">　${esc(lag)}${x.barLagMed != null ? ` · 마지막 1분봉 ${sec(x.barLagMed)} 전` : ''}${x.expect ? ` · 1분봉 ${x.have}/${x.expect} (빈 분 ${x.gaps})` : ''} · 종목 목록 ${x.masterN ? `${x.masterN}개 (${esc(x.masterD)})` : '아직'}${rj ? ` · 버림: ${esc(rj)}` : ''}${x.rateN ? ` · 한도 양보 ${x.rateN}번` : ''}</p>`
      + (x.err ? `<p class="note">　마지막 오류: ${esc(x.err)}${x.errAt ? ` (${esc(hmSafe(x.errAt, 'Asia/Seoul'))} KST)` : ''}</p>` : '')
      + (sc ? (() => { try { return yjcCardHtml(v.scan?.mk?.[mc] || { live: false, at: 0, n: 0, okN: 0, top: [], fail: {}, dir: [], err: '' }, mc, { esc, flag: M.flag, hm: ms => `${hmSafe(ms, 'Asia/Seoul')} KST` }); } catch { return '<p class="note">　스캔 칸을 못 그림</p>'; } })() : ''));
  }
  const top = `<p class="note">⚙ ${sc ? '스캔 (데이터 + 거르기·지표 · 1분마다)' : '데이터 점검 · 스캔은 꺼짐 (켜려면 ⚙ = 스캔)'} (REST 조회 · 5초 박자 · 미국 v1.0·국내 3칸이 먼저 · 한도 절반까지) · 토스 조회 ${v.calls || 0}번 · 저장 ${esc(v.store || '—')}${v.err ? ` · 오류: ${esc(v.err)}` : ''}${v.scanErr ? ` · 스캔 오류: ${esc(v.scanErr)}` : ''}</p>`;
  const pap = pp ? (() => { try { return yjpCardHtml(pp, { esc, hm: ms => `${hmSafe(ms, 'Asia/Seoul')} KST` }); } catch { return '<p class="note">모의 칸을 못 그림</p>'; } })() : '';
  const sw = sc && v.swing ? (() => { try { return yjwCardHtml(v.swing, { esc }); } catch { return '<p class="note">10일 모의 칸을 못 그림</p>'; } })() : '';
  return h + sw + pap + top + (lines.join('') || '<p class="note">아직 첫 점검 전</p>') + foot;
}
