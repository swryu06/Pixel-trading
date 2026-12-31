// 📈 v228.184 유진 주식 두뇌 2단계 (yjsdata.js) — 데이터 엔진만 (주문·그림자 주문·전략·리스크 없음):
//  1분봉 정리·검사 (시각 없음·OHLC·음수 거래량·같은 봉·빈 분·시계 어긋남) · 끝난 1분봉으로 5분·15분 (정규장 칸 · incomplete) ·
//  지연 재기·stale · 🇰🇷/🇺🇸 시간대 (서머타임) · 종목 목록 거르기·주식팀 제외 · ⚙ 끔 = 부르기 0 · 오류가 다른 칸으로 안 번짐 · 서버 쪽은 tests/server/yjdata.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const Y = await import('../../app/js/yjsdata.js');
const K = await import('../../app/js/stockkr.js');
const CTL = await import('../../app/js/stocklivectl.js');
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const D = '2026-12-29'; // 화요일
const kst = (hm, d = D) => { const [y, mo, dd] = d.split('-').map(Number), [h, mi, s = 0] = hm.split(':').map(Number); return Date.UTC(y, mo - 1, dd, h - 9, mi, s); };
const SESS = { s: kst('09:00'), e: kst('15:30') };
const bar = (hm, o, h, l, c, v = 10) => [kst(hm), o, h, l, c, v];
const ctx = (rx = kst('10:00:30')) => ({ sym: '005930', mc: 'KR', cur: 'KRW', rx, sess: SESS });

test('📈 1분봉 정리: 거래소 시각·받은 시각·시간대·통화·단위·출처·상태 · 끝 시각 기준 ([t−1분, t))', () => {
  const n = Y.yjsNorm(bar('10:00', 100, 105, 99, 104, 7), ctx());
  assert.equal(n.ok, true); assert.equal(n.closed, true);
  assert.deepEqual(n.rec, { sym: '005930', mc: 'KR', venue: '', t: kst('10:00'), s: kst('09:59'), rx: kst('10:00:30'), tz: 'Asia/Seoul', cur: 'KRW', pxUnit: 'KRW', volUnit: 'shares', src: 'toss', o: 100, h: 105, l: 99, c: 104, v: 7, st: 'closed' });
  const f = Y.yjsNorm(bar('10:01', 1, 1, 1, 1), ctx()); assert.equal(f.ok, true); assert.equal(f.closed, false, '아직 만드는 봉'); assert.equal(f.rec.st, 'forming');
  const us = Y.yjsNorm([Date.parse('2026-07-01T14:00:00Z'), 10, 11, 9, 10, 0], { sym: 'AAPL', mc: 'US', cur: 'USD', rx: Date.parse('2026-07-01T14:00:10Z') });
  assert.equal(us.rec.tz, 'America/New_York'); assert.equal(us.rec.cur, 'USD'); assert.equal(us.rec.v, 0, '거래량 0 은 괜찮음');
});

test('📈 검사: 시각 없음 · 분 칸 아님 · OHLC 말 안 됨 · 거래량 음수/없음 · 시계 어긋남 · 통화 다름 · 정규장 밖 → 버림', () => {
  const why = (r, c = ctx()) => Y.yjsNorm(r, c).why;
  assert.equal(why([null, 1, 1, 1, 1, 1]), 'no_ts');
  assert.equal(why(['', 1, 1, 1, 1, 1]), 'no_ts');
  assert.equal(why([kst('10:00') + 1500, 1, 1, 1, 1, 1]), 'off_grid');
  assert.equal(why(bar('10:00', 100, 99, 98, 100)), 'ohlc', '고가 < 시가');
  assert.equal(why(bar('10:00', 100, 105, 101, 104)), 'ohlc', '저가 > 시가');
  assert.equal(why(bar('10:00', 100, 105, 99, 106)), 'ohlc', '종가 > 고가');
  assert.equal(why(bar('10:00', 0, 105, 99, 100)), 'ohlc', '0 원');
  assert.equal(why([kst('10:00'), 100, null, 99, 100, 1]), 'ohlc');
  assert.equal(why(bar('10:00', 100, 105, 99, 100, -1)), 'neg_vol');
  assert.equal(why([kst('10:00'), 100, 105, 99, 100, null]), 'no_vol');
  assert.equal(why(bar('10:05', 100, 105, 99, 100)), 'skew', '받은 시각보다 4분 넘게 미래 (만드는 봉 + 2분 넘음)');
  assert.equal(why(bar('10:00', 100, 105, 99, 100), { ...ctx(), cur: 'USD' }), 'cur');
  assert.equal(why(bar('09:00', 100, 105, 99, 100)), 'out', '09:00 끝 봉 = 08:59~09:00 (장 전)');
  assert.equal(why(bar('15:31', 100, 105, 99, 100), { ...ctx(kst('15:40')) }), 'out', '마감 뒤');
  assert.equal(why(bar('09:01', 100, 105, 99, 100)), undefined, '첫 정규장 봉은 됨');
});

test('📈 같은 봉: 값 같으면 dup (무시) · 다르면 conflict → 나중에 받은 값으로 고침 · 만드는 봉은 저장 안 함 · 빈 분 셈', () => {
  const se = Y.yjsSeries('005930', 'KR', D, SESS);
  const r = x => Y.yjsNorm(x, ctx()).rec;
  let g = Y.yjsMerge(se, [r(bar('09:03', 1, 2, 1, 2)), r(bar('09:01', 1, 1, 1, 1)), r(bar('10:01', 1, 1, 1, 1))]);
  assert.deepEqual(g, { added: 2, dup: 0, conflict: 0, revised: 0 }); assert.deepEqual(se.bars.map(b => b[0]), [kst('09:01'), kst('09:03')], '시각 순 · 만드는 봉 빠짐');
  g = Y.yjsMerge(se, [r(bar('09:03', 1, 2, 1, 2)), r(bar('09:01', 1, 9, 1, 1))]);
  assert.deepEqual(g, { added: 0, dup: 1, conflict: 1, revised: 1 }); assert.equal(se.bars[0][2], 9, '나중 값으로 고침'); assert.equal(se.rev, 1);
  const old = { ...r(bar('09:01', 1, 5, 1, 1)), rx: kst('09:00:00') }; // 더 먼저 받은 값 (rx 가 앞) 은 안 고침
  g = Y.yjsMerge(se, [old]); assert.equal(g.revised, 0); assert.equal(se.bars[0][2], 9);
  const gp = Y.yjsGaps(se, kst('09:05'));
  assert.deepEqual(gp, { missing: 3, expect: 5, have: 2, pct: 40 }, '09:01~09:05 중 09:02·09:04·09:05 빔');
});

test('📈 5분·15분: 끝난 1분봉으로만 · 정규장 시작에 맞춘 칸 · 덜 찬 칸·아직 안 끝난 칸은 incomplete · 마감에 잘린 칸', () => {
  const bars = [];
  for (let m = 1; m <= 17; m++) { if (m === 8) continue; const hm = `09:${String(m).padStart(2, '0')}`; bars.push([kst(hm), 100 + m, 100 + m + 2, 100 + m - 1, 100 + m + 1, m]); }
  const ct = kst('09:17');
  const a5 = Y.yjsAgg(bars, 5, SESS, ct);
  assert.equal(a5.length, 4);
  assert.deepEqual(a5[0], { s: kst('09:00'), t: kst('09:05'), o: 101, h: 107, l: 100, c: 106, v: 1 + 2 + 3 + 4 + 5, n: 5, exp: 5, closed: true, full: true, complete: true });
  assert.equal(a5[1].n, 4); assert.equal(a5[1].full, false); assert.equal(a5[1].complete, false, '09:08 빠짐 → incomplete'); assert.equal(a5[1].o, 106); assert.equal(a5[1].c, 111);
  assert.equal(a5[2].complete, true);
  assert.deepEqual([a5[3].s, a5[3].n, a5[3].closed, a5[3].complete], [kst('09:15'), 2, false, false], '09:15~09:20 은 아직 진행 중');
  const a15 = Y.yjsAgg(bars, 15, SESS, ct);
  assert.deepEqual(a15.map(x => [x.s, x.t, x.n, x.exp, x.complete]), [[kst('09:00'), kst('09:15'), 14, 15, false], [kst('09:15'), kst('09:30'), 2, 15, false]]);
  assert.equal(a15[0].v, bars.slice(0, 14).reduce((s, b) => s + b[5], 0));
  // 정렬 순서와 무관 · 장 밖 봉은 무시
  assert.deepEqual(Y.yjsAgg([...bars].reverse().concat([bar('09:00', 1, 1, 1, 1), bar('15:35', 1, 1, 1, 1)]), 5, SESS, ct), a5);
  // 이른 마감 (13:07): 마지막 5분 칸은 13:05~13:07 (기대 2개)
  const early = { s: kst('09:00'), e: kst('13:07') };
  const z = Y.yjsAgg([bar('13:06', 1, 1, 1, 1), bar('13:07', 1, 2, 1, 2)], 5, early, kst('14:00'));
  assert.deepEqual(z.map(x => [x.s, x.t, x.exp, x.n, x.complete]), [[kst('13:05'), kst('13:07'), 2, 2, true]]);
  // 미국 정규장 (서머타임 날 · 09:30 ET = 13:30Z) 칸 맞춤
  const us = Y.yjsDefaultSession('US', '2026-07-01'); assert.equal(us.s, Date.parse('2026-07-01T13:30:00Z'));
  const u5 = Y.yjsAgg([[Date.parse('2026-07-01T13:31:00Z'), 1, 1, 1, 1, 1], [Date.parse('2026-07-01T13:36:00Z'), 2, 2, 2, 2, 1]], 5, us, Date.parse('2026-07-01T14:00:00Z'));
  assert.deepEqual(u5.map(x => new Date(x.s).toISOString()), ['2026-07-01T13:30:00.000Z', '2026-07-01T13:35:00.000Z']);
});

test('📈 시간대: 🇰🇷 Asia/Seoul · 🇺🇸 America/New_York (서머타임 앞뒤 · 날짜 넘어감) · 주말 · 장 단계는 토스 달력 정규장만', () => {
  assert.deepEqual(Y.yjsDefaultSession('KR', D), { s: Date.parse('2026-12-29T00:00:00Z'), e: Date.parse('2026-12-29T06:30:00Z') });
  assert.equal(Y.yjsDefaultSession('KR', '2026-12-27'), null, '일요일');
  assert.equal(Y.yjsDefaultSession('US', '2026-03-06').s, Date.parse('2026-03-06T14:30:00Z'), '서머타임 전 (EST)');
  assert.equal(Y.yjsDefaultSession('US', '2026-03-09').s, Date.parse('2026-03-09T13:30:00Z'), '서머타임 (EDT · 3월 8일부터)');
  assert.equal(Y.yjsDefaultSession('US', '2026-10-30').e, Date.parse('2026-10-30T20:00:00Z'));
  assert.equal(Y.yjsDefaultSession('US', '2026-11-02').e, Date.parse('2026-11-02T21:00:00Z'), '11월 1일 서머타임 끝');
  assert.equal(Y.yjsDefaultSession('US', '2026-03-07'), null, '토요일');
  // 같은 순간이 두 시장에선 다른 날짜 (한국 아침 = 뉴욕 전날 저녁)
  const t = kst('10:00'); assert.equal(Y.yjsDate('KR', t), D); assert.equal(Y.yjsDate('US', t), '2026-12-28');
  assert.equal(Y.yjsDate('US', Date.parse('2026-07-02T03:59:00Z')), '2026-07-01'); assert.equal(Y.yjsDate('US', Date.parse('2026-07-02T04:00:00Z')), '2026-07-02');
  assert.equal(Y.tzHm(Date.parse('2026-07-01T13:30:00Z'), 'America/New_York'), '09:30'); assert.equal(Y.tzHm(Date.parse('2026-12-01T14:30:00Z'), 'America/New_York'), '09:30');
  // 장 단계
  const cal = { known: true, date: D, reg: SESS };
  assert.equal(Y.yjsPhase(cal, kst('08:59')), 'pre'); assert.equal(Y.yjsPhase(cal, kst('09:00')), 'regular'); assert.equal(Y.yjsPhase(cal, kst('15:29:59')), 'regular'); assert.equal(Y.yjsPhase(cal, kst('15:30')), 'post');
  assert.equal(Y.yjsPhase({ known: true, date: D, reg: null }, kst('10:00')), 'closed'); assert.equal(Y.yjsPhase(null, 0), 'unknown'); assert.equal(Y.yjsPhase({ known: false }, 0), 'unknown');
});

test('📈 지연: 받은 시각 − 거래소 시각 · 미래로 크게 어긋나면 시계 어긋남 (표본 아님) · 중앙값', () => {
  assert.deepEqual(Y.yjsLag(1000e3, 990e3), { ok: true, lag: 10e3 });
  assert.deepEqual(Y.yjsLag(1000e3, 1030e3), { ok: true, lag: 0 }, '조금 미래는 0');
  assert.equal(Y.yjsLag(1000e3, 1000e3 + Y.YJS.skewMs + 1).why, 'skew');
  assert.equal(Y.yjsLag(1000e3, null).why, 'no_ts');
  assert.equal(Y.median([5, 1, 3]), 3); assert.equal(Y.median([4, 1, 3, 2]), 2.5); assert.equal(Y.median([]), null);
});

test('📈 종목 거르기: 주식팀 종목 · ETF/ETN/레버리지/인버스 · 보통주 아님 · 상장 아님 · leverageFactor · 거래정지·정리매매 · VI·과열·경고 → 막힘', () => {
  const base = { sym: '005930', name: '삼성전자', mkt: 'KOSPI', type: 'STOCK', common: true, status: 'ACTIVE', cur: 'KRW', lev: null, kr: { liq: false, nxt: true, krxSusp: false, nxtSusp: false } };
  const E = (o, w = [], mc = 'KR') => Y.yjsEligible({ ...base, ...o }, w, mc, D).why;
  assert.equal(Y.yjsEligible(base, [], 'KR', D).ok, true);
  for (const s of ['091160', '229200', '069500', '042700']) assert.equal(E({ sym: s }), 'stock_team', s);
  for (const s of ['VOO', 'SPXL', 'TQQQ', 'NVDL']) assert.equal(E({ sym: s, mkt: 'NASDAQ', cur: 'USD', kr: null }, [], 'US'), 'stock_team', s);
  assert.equal(E({ type: 'ETF' }), 'type_etf'); assert.equal(E({ type: 'ETN' }), 'type_etn'); assert.equal(E({ type: 'FOREIGN_ETF' }), 'type_foreign_etf');
  assert.equal(E({ common: false }), 'not_common'); assert.equal(E({ status: 'SCHEDULED' }), 'not_active');
  assert.equal(E({ lev: '2' }), 'leverage'); assert.equal(E({ lev: '-1' }), 'leverage', '인버스');
  assert.equal(E({ mkt: 'KR_ETC' }), 'venue'); assert.equal(E({ cur: 'USD' }), 'cur');
  assert.equal(E({ name: 'KODEX 레버리지' }), 'name_etf'); assert.equal(E({ name: 'TIGER 인버스' }), 'name_etf');
  assert.equal(E({ sym: 'TSLQ', name: 'Tradr 2X Short TSLA', mkt: 'NASDAQ', cur: 'USD', kr: null }, [], 'US'), 'name_etf');
  assert.equal(E({ kr: { ...base.kr, krxSusp: true } }), 'suspended'); assert.equal(E({ kr: { ...base.kr, nxtSusp: true } }), 'suspended'); assert.equal(E({ kr: { ...base.kr, liq: true } }), 'liquidation'); assert.equal(E({ kr: null }), 'kr_detail');
  for (const ty of ['VI_STATIC', 'VI_DYNAMIC', 'VI_STATIC_AND_DYNAMIC', 'OVERHEATED', 'INVESTMENT_WARNING', 'INVESTMENT_RISK']) assert.equal(E({}, [{ type: ty, s: D, e: null }]), `warn_${ty.toLowerCase()}`);
  assert.equal(Y.yjsEligible(base, [{ type: 'OVERHEATED', s: '2026-12-01', e: '2026-12-20' }], 'KR', D).ok, true, '끝난 지정은 괜찮음');
  assert.equal(E({}, null), 'warn_unknown', '유의사항 모르면 막힘');
  assert.equal(Y.yjsEligible({ ...base, sym: 'AAPL', mkt: 'NASDAQ', cur: 'USD', kr: null, name: 'Apple Inc' }, [], 'US', D).ok, true);
  assert.equal(Y.yjsEligible({ ...base, sym: 'AAPL', mkt: 'NASDAQ', cur: 'USD', kr: null, name: 'Apple Inc' }, [], 'KR', D).why, 'symbol', '시장 섞지 않음');
  // 순위 → 후보 (마스터에 있고 · 주식팀 아님 · 통화 맞음 · 중복 없음)
  const master = new Set(['005930', '000660', '0101N0']);
  assert.deepEqual(Y.yjsCands([{ sym: '091160' }, { sym: '005930' }, { sym: '252670' }, { sym: '005930' }, { sym: '000660', cur: 'USD' }, { sym: '0101N0', cur: 'KRW' }], master, 'KR'), ['005930', '000660', '0101N0'], '순위 통화는 안 봄 (명세가 미국 순위 통화를 안 정함 · 통화는 종목 정보에서)');
  assert.deepEqual(Y.YJS_EXCL.slice().sort(), ['042700', '069500', '091160', '229200', 'NVDL', 'QQQ', 'SPXL', 'SPY', 'TQQQ', 'TSLL', 'VOO']); // v228.186: SPY·QQQ (시장 방향용 지수 ETF · 안 삼)
  assert.equal(Y.yjsWatchN({}), 20); assert.equal(Y.yjsWatchN({ yjStockWatch: 50 }), 20); assert.equal(Y.yjsWatchN({ yjStockWatch: 3 }), 3); assert.equal(Y.yjsWatchN({ yjStockWatch: 0 }), 20);
});

// ── 엔진 (가짜 토스 · 한국 정규장 10:00 · 뉴욕은 전날 저녁 = 장 끝)
function fakeToss(o = {}) {
  const F = { calls: [], T: { t: o.t ?? kst('10:00:10') }, rate: o.rate || {} };
  const KR_INFO = { '005930': { name: '삼성전자' }, '000660': { name: 'SK하이닉스', lev: '2' }, '035420': { name: 'NAVER' }, '247540': { name: '에코프로비엠', mkt: 'KOSDAQ' }, '0101N0': { name: '정지 종목', susp: true }, '111111': { name: 'XX 레버리지' } };
  F.fn = async (op, a) => {
    F.calls.push([op, a]);
    const rx = F.T.t;
    if (F.rate[op] > 0) { F.rate[op]--; return { ok: false, rate: true, retryMs: 3000, rx }; }
    if (op === 'yjCalendar') {
      if (a.mc === 'KR') return { ok: true, mc: 'KR', q: a.date, today: { date: a.date, reg: { s: kst('09:00', a.date), e: kst('15:30', a.date) } }, rx };
      const s = Y.yjsDefaultSession('US', a.date); return { ok: true, mc: 'US', q: a.date, today: { date: a.date, day: { s: 1, e: 2 }, reg: s }, rx };
    }
    if (op === 'yjMaster') return { ok: true, market: a.market, list: ({ KOSPI: ['005930', '000660', '035420', '0101N0', '111111'], KOSDAQ: ['247540'], NYSE: ['IBM'], NASDAQ: ['AAPL'], AMEX: [] })[a.market].map(s => ({ s, n: s })), rx };
    if (op === 'yjRankings') return { ok: true, mc: a.mc, rankedAt: rx, list: ['091160', '005930', '000660', '252670', '035420', '247540', '0101N0', '111111'].map((sym, i) => ({ rank: i + 1, sym, cur: 'KRW', px: 1, amt: 1e9 - i, vol: 1 })), rx };
    if (op === 'yjStocks') return { ok: true, list: a.syms.filter(s => KR_INFO[s]).map(s => ({ sym: s, name: KR_INFO[s].name, mkt: KR_INFO[s].mkt || 'KOSPI', type: 'STOCK', common: true, status: 'ACTIVE', cur: 'KRW', lev: KR_INFO[s].lev ?? null, kr: { liq: false, nxt: true, krxSusp: !!KR_INFO[s].susp, nxtSusp: false } })), rx };
    if (op === 'yjWarnings') return { ok: true, sym: a.sym, list: a.sym === '035420' ? [{ type: 'VI_DYNAMIC', ex: 'KRX', s: D, e: null }] : [], rx };
    if (op === 'yjPrices') return { ok: true, list: a.syms.map(sym => ({ sym, ts: rx - 2000, px: 1000, cur: 'KRW' })), rx };
    if (op === 'yjCandles1m') {
      const end = Math.floor(rx / 60e3) * 60e3 + 60e3, out = [];
      for (let t = end, i = 0; i < Math.min(a.count, 200); i++, t -= 60e3) { if (t <= kst('09:00')) break; out.push([t, 100, 102, 99, 101, 5]); }
      out.push([kst('09:30'), 100, 102, 99, 101, 5]); // 같은 봉 한 번 더 (한 답 안)
      out.push([kst('09:31'), 100, 90, 99, 101, 5]); // OHLC 이상 (같은 시각 정상 봉은 앞에 있음)
      out.push([null, 1, 1, 1, 1, 1]);
      return { ok: true, sym: a.sym, cur: 'KRW', bars: out, next: null, rx };
    }
    if (op === 'yjOrderbook') return { ok: true, sym: a.sym, ts: rx - 1000, cur: 'KRW', asks: [[1001, 1]], bids: [[1000, 1]], rx };
    if (op === 'yjTrades') return { ok: true, sym: a.sym, list: [{ ts: rx - 3000, px: 1000, v: 1, cur: 'KRW' }], rx };
    return { ok: false, why: '없는 일' };
  };
  return F;
}
const memKV = () => { const m = new Map(); return { m, get: async k => m.get(k) ?? null, getMany: async ks => Object.fromEntries(ks.filter(k => m.has(k)).map(k => [k, m.get(k)])), putMany: async (o, del = []) => { for (const [k, v] of Object.entries(o)) m.set(k, v); for (const k of del) m.delete(k); return true; } }; };
function eng(o = {}) {
  const F = o.F || fakeToss(o), kv = memKV(), cfg = o.cfg || { yjStock: 'data' };
  const E = Y.makeYjsData({ tossRun: F.fn, cfg: () => cfg, now: () => F.T.t, kvOpen: async () => kv, setI: () => 0, clrI: () => {} });
  const run = async (n, dt = 5000) => { for (let i = 0; i < n; i++) { await E.step(); F.T.t += dt; } };
  return { E, F, kv, run, cfg };
}

test('📈 엔진: 한국 정규장 → 달력 · 종목 목록 · 순위 · 상세 · 유의사항 → 관찰 목록 (주식팀·레버리지·VI·정지·ETF 이름 빠짐) · 1분봉 · 값 · 호가 · 저장 · 조회만', async () => {
  const H = eng();
  await H.run(30);
  const v = H.E.view(H.F.T.t), kr = v.mk.KR, us = v.mk.US;
  assert.equal(kr.phase, 'regular'); assert.equal(us.phase, 'post', '뉴욕은 전날 저녁 (장 끝)'); assert.equal(us.date, '2026-12-28');
  assert.deepEqual(kr.watch, ['005930', '247540']);
  assert.equal(kr.blocked, 4); assert.deepEqual(kr.blockWhy, { leverage: 1, warn_vi_dynamic: 1, suspended: 1, name_etf: 1 });
  assert.equal(kr.masterN, 6); assert.equal(kr.masterD, D); assert.equal(us.masterN, 2, '미국 종목 목록은 장 끝이어도 그날 한 번');
  assert.equal(kr.fresh, 2); assert.equal(kr.stale, 0); assert.ok(kr.lagN > 0); assert.ok(kr.lagMed >= 1000 && kr.lagMed <= 3000, String(kr.lagMed));
  assert.ok(kr.rej.ohlc >= 1 && kr.rej.no_ts >= 1 && kr.rej.dup >= 1, JSON.stringify(kr.rej));
  // 저장 ('pt-yjs' 따로 · 장 날짜별)
  const se = JSON.parse(H.kv.m.get(`bars:KR:${D}:005930`));
  assert.equal(se.src, 'toss'); assert.equal(se.tz, 'Asia/Seoul'); assert.equal(se.cur, 'KRW'); assert.equal(se.volUnit, 'shares'); assert.equal(se.venue, 'KOSPI'); assert.deepEqual(se.sess, SESS);
  assert.ok(se.bars.length >= 60); assert.ok(se.bars.every((b, i) => i === 0 || b[0] > se.bars[i - 1][0]), '시각 순 · 같은 봉 없음');
  assert.ok(se.bars.every(b => b[0] <= b[6] - Y.YJS.closeGraceMs), '끝난 봉만');
  assert.ok(se.bars[0][0] === kst('09:01'), '정규장 처음부터');
  assert.ok(JSON.parse(H.kv.m.get(`master:KR:${D}`)).list.includes('005930')); assert.ok(H.kv.m.get('idx'));
  const a5 = H.E.agg('KR', '005930', 5, H.F.T.t); assert.ok(a5.length >= 12); assert.ok(a5.slice(0, -1).every(x => x.complete)); assert.equal(a5[0].s, kst('09:00'));
  // 조회만 (yj* 만 · 주문·계좌 길 없음)
  const ops = new Set(H.F.calls.map(c => c[0]));
  assert.ok([...ops].every(o => /^yj[A-Z]/.test(o)), [...ops].join(','));
  assert.ok(!H.F.calls.some(c => /^(order|plan|cancelOwn|krOrder|krGet|krSnap|snap|check|tx|sellable|get|resolve)$/.test(c[0]) || /Order$|cancel/i.test(c[0])));
  for (const [op, a] of H.F.calls) for (const s of [a?.sym, ...(a?.syms || [])].filter(Boolean)) assert.ok(!Y.YJS_EXCL.includes(s), `${op} ${s} 주식팀 종목 안 부름`);
  // 박자당 6번 넘게 안 부름
  assert.ok(H.F.calls.length <= 30 * Y.YJS.callsPerTick);
});

test('📈 엔진: 관찰 종목 수 ⚙ · stale (값·봉이 오래됨) · 한도 양보 (rate) 면 그 시장 이번 박자 멈춤', async () => {
  const H = eng({ cfg: { yjStock: 'data', yjStockWatch: 1 } });
  await H.run(20);
  assert.deepEqual(H.E.view(H.F.T.t).mk.KR.watch, ['005930']);
  // 토스가 오래된 값만 줌 → stale
  const F2 = fakeToss(), inner = F2.fn;
  F2.fn = async (op, a) => { const r = await inner(op, a); if (op === 'yjPrices') r.list = r.list.map(x => ({ ...x, ts: F2.T.t - 15 * 60e3 })); if (op === 'yjCandles1m') r.bars = r.bars.map(b => (b[0] ? [b[0] - 20 * 60e3, ...b.slice(1)] : b)); return r; };
  const H2 = eng({ F: F2 });
  await H2.run(30);
  const k2 = H2.E.view(F2.T.t).mk.KR;
  assert.equal(k2.fresh, 0); assert.equal(k2.stale, 2); assert.equal(k2.delayed, true, '중앙값 10분 넘음 → 지연 시세 의심'); assert.ok(k2.lagMed >= 15 * 60e3 - 1000);
  // rate
  const H3 = eng({ rate: { yjRankings: 1 } });
  await H3.run(4);
  const k3 = H3.E.view(H3.F.T.t).mk.KR;
  assert.equal(k3.rateN, 1);
  const iR = H3.F.calls.findIndex(c => c[0] === 'yjRankings'), after = H3.F.calls.slice(iR + 1).filter(c => c[1]?.mc === 'KR' || c[1]?.syms || c[1]?.sym);
  assert.ok(after.length === 0 || H3.F.calls.filter(c => c[0] === 'yjRankings').length >= 2, '3초 안엔 한국 쪽 안 부름');
  await H3.run(20); assert.deepEqual(H3.E.view(H3.F.T.t).mk.KR.watch, ['005930', '247540'], '쉰 뒤 다시');
});

test('📈 ⚙ yjStock = off → 토스 조회 0번 · 기본은 scan (v228.186 · 주문 없음) · 길 없으면 (폰) 아무것도 안 함', async () => {
  const H = eng({ cfg: { yjStock: 'off' } });
  for (let i = 0; i < 20; i++) assert.equal(await H.E.step(), 'off');
  assert.equal(H.F.calls.length, 0); assert.equal(H.kv.m.size, 0);
  assert.equal(Y.yjsMode({}), 'scan'); assert.equal(Y.yjsMode({ yjStock: 'off' }), 'off'); assert.equal(Y.yjsMode({ yjStock: 'data' }), 'data'); assert.equal(Y.yjsMode({ yjStock: 'live' }), 'scan', '모르는 값도 주문 없는 scan (v228.186 기본 · 스캔도 주문 없음)');
  assert.match(read('app/js/store.js'), /yjStock: 'scan',/);
  assert.match(Y.yjsCardHtml(H.E.view(), {}), /꺼짐/);
  const P = Y.makeYjsData({ tossRun: null, cfg: () => ({}) }); assert.equal(await P.step(), 'nopath');
  // 중간에 꺼도 다음 박자부터 0번
  const H2 = eng(); await H2.run(3); const n = H2.F.calls.length; H2.cfg.yjStock = 'off'; await H2.run(10); assert.equal(H2.F.calls.length, n);
});

test('📈 오류 칸: 토스 길·설정·저장소·글쓰기가 터져도 step 은 안 던짐 · 국내 3칸 엔진은 같이 그대로 돎', async () => {
  const bad = Y.makeYjsData({ tossRun: () => { throw new Error('boom'); }, cfg: () => { throw new Error('cfg boom'); }, kvOpen: async () => { throw new Error('idb boom'); }, now: () => kst('10:00:10') });
  assert.equal(await bad.step(), 'ok'); assert.match(bad.view().mk.KR.err || '', /boom|yjCalendar/);
  const bad2 = Y.makeYjsData({ tossRun: async () => ({ ok: true }), writer: () => { throw new Error('writer boom'); } });
  assert.equal(await bad2.step(), 'err'); assert.match(bad2.view().err, /writer boom/);
  const bad3 = Y.makeYjsData({ tossRun: async () => null, kvOpen: async () => ({ get: async () => null, putMany: async () => { throw new Error('disk'); } }) });
  assert.equal(await bad3.step(), 'ok');
  const weird = Y.makeYjsData({ tossRun: async op => (op === 'yjCalendar' ? { ok: true, today: { date: Y.yjsDate('KR', Date.now()), reg: { s: 'x', e: {} } } } : { ok: true, list: 'nope', bars: 7 }), cfg: () => ({}) });
  assert.equal(await weird.step(), 'ok');
  // 국내 3칸 (stockkr) 과 같이 돌려도 국내 3칸 결과 그대로
  const io = (() => { const m = new Map(); return { m, load: (k, d) => (m.has(k) ? structuredClone(m.get(k)) : d), save: (k, v) => { m.set(k, structuredClone(v)); } }; })();
  const krCalls = [];
  const KRL = K.makeStockKr({ io, cfg: () => ({ krTeam: 'off' }), writer: () => true, tossRun: async (op, a) => { krCalls.push(op); return { ok: false }; }, tg: () => true, now: () => kst('10:00') });
  const [a, b] = await Promise.all([KRL.step(), bad.step()]);
  assert.equal(a, 'off'); assert.equal(b, 'ok'); assert.equal(krCalls.length, 0);
  // main.js: 따로 만들고 · 따로 타이머 · try 안 · 서버 앱만 · 유진 카드 한 칸
  const m = read('app/js/main.js');
  assert.match(m, /import \{ makeYjsData, yjsKvOpen, yjsCardHtml \} from '\.\/yjsdata\.js';/);
  assert.match(m, /if \(SRV_HOST\) \{\n  try \{\n    const run = stkTossRun\(\);\n    if \(run\) \{ yjsEng = makeYjsData\(/);
  assert.match(m, /\} catch \(e\) \{ console\.warn\('📈 유진 주식 두뇌', e\); yjsEng = null; \}/);
  assert.match(m, /\$\{ylStaffHtml\(ylNowView\(\), esc\)\}\$\{yjsHtml\(\)/);
  assert.match(m, /stkMock\.liveView = t => \{ const v = lv0\(t\); try \{ if \(v && yjsEng\) v\.yjs = yjsEng\.view\(t\); \} catch/);
  // yjsdata.js 는 코인·주문 모듈을 안 부름
  const src = read('app/js/yjsdata.js');
  assert.deepEqual([...src.matchAll(/^import .* from '(.+)';/gm)].map(x => x[1]), ['./idb.js', './yjsscan.js', './yjswing.js', './yjspaper.js']); // v228.190: 10일 모의 그리기 · v228.186: 스캔 · v228.187: 모의 그리기·폰 거르개
  assert.ok(!/'(order|plan|cancelOwn|krOrder|snap|check|tx|sellable)'/.test(src), '주문·계좌 일 이름 없음');
  assert.equal(Y.YJS_DB, 'pt-yjs'); assert.notEqual(Y.YJS_DB, 'pt', '코인 저장소와 다른 DB');
});

test('📈 폰으로: 상태는 숫자·짧은 글·종목 이름만 (slIn yjs) · 유진 카드 한 칸 그리기', async () => {
  const H = eng(); await H.run(25);
  const v = H.E.view(H.F.T.t);
  const sl = CTL.slIn({ on: false, yjs: { ...v, token: 'SECRET-TOKEN', mk: { ...v.mk, KR: { ...v.mk.KR, watch: [...v.mk.KR.watch, 'TOKEN-ABCDEFG', '<script>'], err: 'x<b>y', acct: '1234-5678' } } } });
  const j = JSON.stringify(sl.yjs);
  assert.ok(!/SECRET|TOKEN-|script|acct|1234-5678/.test(j), j.slice(0, 200));
  assert.deepEqual(sl.yjs.mk.KR.watch, ['005930', '247540']); assert.equal(sl.yjs.mk.KR.err, 'x b y'); assert.equal(sl.yjs.mk.KR.fresh, 2);
  assert.equal(CTL.slIn({ on: false }).yjs, null, '예전 서버면 없음');
  const html = Y.yjsCardHtml(sl.yjs, { esc: s => String(s).replace(/</g, '&lt;'), now: H.F.T.t });
  assert.match(html, /📈 주식 두뇌 \(데이터 점검 중 · 주문 없음\)/); assert.match(html, /🇰🇷 정규장 09:00~15:30 현지/); assert.match(html, /관찰 2종목 · 🟢 신선 2 · 🟡 오래됨 0 · ⛔ 막힘 4/); assert.match(html, /🇺🇸 정규장 끝/); assert.match(html, /지연 중앙값/);
  assert.match(Y.yjsCardHtml(null, { where: 'phone' }), /서버 앱이 돌리는 칸/); assert.match(Y.yjsCardHtml(null, {}), /서버 앱\(☁️ 서버 모드 크롬\)에서만/);
});

test('📈 판 올림: v228.184 · sw.js 오프라인 목록에 yjsdata.js · ⚙ 화면 칸 · 고정 파일은 안 건드림', () => {
  const sw = read('app/sw.js'), up = read('app/js/update.js');
  assert.match(sw, /const V = 'pt-v228\.236';/); assert.match(up, /APP_V = 'v228\.236'/); assert.ok(sw.includes("'js/yjsdata.js'"));
  const html = read('app/index.html'); assert.match(html, /<select name="yjStock"><option value="scan">[^<]*<\/option><option value="data">[^<]*<\/option><option value="off">/); assert.match(html, /name="yjStockWatch"/);
  assert.match(read('app/js/settingsui.js'), /yjStock: \['base', '📈 유진 주식 두뇌'/);
  for (const f of ['engine.js', 'broker.js', 'notify.js', 'exitx.js', 'labhr.js', 'sellmeet.js', 'labeh.js']) assert.ok(!read('app/js/' + f).includes('yjs'), f);
});

// ── v228.184 버그 검사 뒤 고침 (회귀 검사): 장 끝 마지막 봉 · 앞부분 채우기 · 유의사항 실패 한 종목 · 끊긴 뒤 빈 분 · 박자 도중 끔 · 폰 상태 시각 범위 · 미국 유의사항 날짜(KST)
function sim({ syms = ['005930', '000660', '035420'], hook = null, cfg = {}, mc = 'KR', usSess = null } = {}) {
  const S = { T: kst('08:55'), calls: [], syms };
  const sess = mc === 'KR' ? SESS : usSess;
  const barsUpTo = upTo => { const out = []; for (let t = sess.s + 60e3; t <= Math.min(upTo, sess.e); t += 60e3) out.push([t, 100, 101, 99, 100, 10]); return out; };
  const cur = mc === 'KR' ? 'KRW' : 'USD', venue = mc === 'KR' ? 'KOSPI' : 'NASDAQ';
  async function tossRun(op, arg) {
    S.calls.push({ op, arg, T: S.T });
    if (hook) { const h = hook(op, arg, S); if (h) return h; }
    const rx = S.T;
    switch (op) {
      case 'yjCalendar': return arg.mc === mc ? { ok: true, mc, today: { date: Y.yjsDate(mc, rx), reg: { ...sess } }, rx } : { ok: true, mc: arg.mc, today: { date: Y.yjsDate(arg.mc, rx), reg: null }, rx };
      case 'yjMaster': return { ok: true, market: arg.market, list: arg.market === venue ? syms.map(s => ({ s, n: 'N' })) : [], rx };
      case 'yjRankings': return { ok: true, mc: arg.mc, rankedAt: rx, list: arg.mc === mc ? syms.map((s, i) => ({ rank: i + 1, sym: s, cur })) : [], rx };
      case 'yjStocks': return { ok: true, list: arg.syms.map(s => ({ sym: s, name: 'N' + s, mkt: venue, type: 'STOCK', common: true, status: 'ACTIVE', cur, lev: null, kr: mc === 'KR' ? { liq: false, nxt: true, krxSusp: false, nxtSusp: false } : null })), rx };
      case 'yjWarnings': return { ok: true, sym: arg.sym, list: [], rx };
      case 'yjPrices': return { ok: true, list: arg.syms.map(s => ({ sym: s, ts: rx - 1000, px: 100, cur })), rx };
      case 'yjCandles1m': {
        const forming = Math.floor(rx / 60e3) * 60e3 + 60e3;
        let all = barsUpTo(forming).reverse();
        if (arg.before) { const b = Date.parse(arg.before); all = all.filter(x => x[0] <= b); }
        const page = all.slice(0, arg.count || 100);
        const next = page.length && all.length > page.length ? new Date(page[page.length - 1][0] - 60e3).toISOString() : null;
        return { ok: true, sym: arg.sym, cur, bars: page, next, rx };
      }
      case 'yjOrderbook': return { ok: true, sym: arg.sym, ts: rx - 500, cur, asks: [[101, 1]], bids: [[100, 1]], rx };
      case 'yjTrades': return { ok: true, sym: arg.sym, list: [{ ts: rx - 500, px: 100, v: 1 }], rx };
    }
    return { ok: false, why: 'unknown op' };
  }
  const eng = Y.makeYjsData({ tossRun, cfg: () => cfg, now: () => S.T, setI: () => 0, clrI: () => {} });
  async function runTo(end, step = 5000) { while (S.T < end) { S.T += step; await eng.step(); } }
  return { S, eng, runTo };
}

test('📈 고침: 장 끝 마지막 1분봉 (15:30 · 종가 단일가) 도 받음 · 마지막 15분 칸 complete · 장 끝 뒤 빈 분 0 · 20분 뒤엔 조회 0', async () => {
  const { S, eng, runTo } = sim();
  await runTo(kst('15:45'));
  const se = eng.series('KR', '005930');
  assert.equal(se.bars[se.bars.length - 1][0], SESS.e, '마지막 봉 = 15:30');
  assert.equal(se.bars.length, 390, '09:01~15:30 전부');
  const a15 = eng.agg('KR', '005930', 15, kst('15:45'));
  assert.equal(a15.length, 26); assert.ok(a15.every(k => k.complete), '15분 칸 전부 complete');
  const v = eng.view(kst('15:45')).mk.KR;
  assert.equal(v.phase, 'post'); assert.equal(v.gaps, 0); assert.equal(v.have, 3 * 390);
  const n = S.calls.length; await runTo(kst('16:10')); assert.equal(S.calls.filter(c => c.T > kst('15:52') && c.op !== 'yjCalendar').length, 0, '다 받은 뒤엔 장 달력 말고 안 부름'); assert.ok(S.calls.length >= n);
});

test('📈 고침: 13:10 처음 켜짐 (250분 > 한 쪽 200) · 박자 한도에 걸려도 장 앞부분을 끝내 채움', async () => {
  const { S, eng, runTo } = sim();
  S.T = kst('13:10');
  await runTo(kst('14:00'));
  for (const s of ['005930', '000660', '035420']) { const se = eng.series('KR', s); assert.equal(se.bars[0][0], SESS.s + 60e3, `${s} 09:01 부터`); assert.equal(se.back, true); }
  assert.equal(eng.view(kst('14:00')).mk.KR.gaps, 0);
});

test('📈 고침: 후보 하나의 유의사항 조회가 계속 실패해도 나머지는 관찰 · 시세·분봉 조회 계속 · 그 종목만 warn_unknown 막힘 (5분 뒤 다시)', async () => {
  const { S, eng, runTo } = sim({ hook: (op, arg) => (op === 'yjWarnings' && arg.sym === '000660' ? { ok: false, code: 'x', why: '토스 404' } : null) });
  await runTo(kst('10:30'));
  const v = eng.view(kst('10:30')).mk.KR;
  assert.deepEqual(v.watch, ['005930', '035420']); assert.equal(v.blockWhy.warn_unknown, 1);
  assert.ok(S.calls.filter(c => c.op === 'yjCandles1m').length > 0 && S.calls.filter(c => c.op === 'yjPrices').length > 0);
  const w = S.calls.filter(c => c.op === 'yjWarnings' && c.arg.sym === '000660').length;
  assert.ok(w >= 5 && w <= 20, `5분마다 다시 (${w}번)`);
});

test('📈 고침: 분봉 조회가 15분 끊겼다 돌아오면 빈 분을 다시 채움 (끝은 빈 만큼 · 가운데는 before)', async () => {
  let down = false;
  const { eng, runTo } = sim({ hook: op => (down && op === 'yjCandles1m' ? { ok: false, why: '토스 연결 안 됨' } : null) });
  await runTo(kst('10:00'));
  down = true; await runTo(kst('10:15')); down = false;
  await runTo(kst('10:20'));
  const v = eng.view(kst('10:20')).mk.KR;
  assert.equal(v.gaps, 0, '빈 분 0'); assert.ok(v.have >= 3 * 78);
  // 아주 긴 끊김 (200분 넘음) → 끝 한 쪽 + 가운데 구멍 before 로
  let d2 = false;
  const B = sim({ syms: ['005930'], hook: op => (d2 && op === 'yjCandles1m' ? { ok: false, why: 'x' } : null) });
  await B.runTo(kst('09:30')); d2 = true; await B.runTo(kst('13:30')); d2 = false; await B.runTo(kst('13:40'));
  assert.equal(B.eng.view(kst('13:40')).mk.KR.gaps, 0);
});

test('📈 고침: 같은 시각 봉이 나중에 고쳐져 오면 새 값으로 (덜 찬 봉을 영영 지키지 않음)', () => {
  const se = Y.yjsSeries('005930', 'KR', D, SESS);
  const t = kst('10:00'), rec = (c, v, rx) => ({ t, o: 100, h: 102, l: 99, c, v, rx, st: 'closed' });
  Y.yjsMerge(se, [rec(100, 10, t + 3000)]);
  const g = Y.yjsMerge(se, [rec(101, 12, t + 63000)]);
  assert.equal(g.revised, 1); assert.equal(se.bars[0][4], 101); assert.equal(se.bars[0][5], 12);
});

test('📈 고침: ⚙ yjStock=off 로 바꾸면 이미 시작한 박자도 그 자리에서 멈춤 (부르기 0)', async () => {
  const cfg = { yjStock: 'data' };
  let flipAt = -1;
  const { S, eng, runTo } = sim({ cfg, hook: (op, arg, S) => { if (flipAt < 0 && op === 'yjCalendar' && arg.mc === 'KR') { cfg.yjStock = 'off'; flipAt = S.calls.length; } return null; } });
  S.T = kst('10:00:00');
  await eng.step();
  assert.equal(S.calls.length, flipAt, '꺼진 뒤 같은 박자에 0번');
  await runTo(kst('10:05')); assert.equal(S.calls.length, flipAt);
});

test('📈 고침: 폰 상태 거르개는 그릴 수 없는 시각(Date 범위 밖)을 버림 · 카드 그리기는 안 던짐', () => {
  const v = Y.yjsViewIn({ mode: 'data', at: 1e18, mk: { KR: { phase: 'regular', reg: { s: 1e17, e: 1e17 + 1 }, errAt: 9e15, okAt: -5, err: 'x' } } });
  assert.equal(v.mk.KR.reg, null); assert.equal(v.mk.KR.errAt, 0); assert.equal(v.mk.KR.okAt, 0); assert.equal(v.at, 0);
  assert.doesNotThrow(() => Y.yjsCardHtml(v, { where: 'phone' }));
  assert.doesNotThrow(() => Y.yjsCardHtml({ mode: 'data', mk: { KR: { phase: 'regular', reg: { s: 1e17, e: 1e17 + 1 }, errAt: 1e17, err: 'x', rej: {} } } }, {}));
});

test('📈 고침: 🇺🇸 유의사항 날짜는 KST 날짜로 비교 (미국 정규장 = KST 다음날 새벽) · 순위 통화로는 안 거름', async () => {
  // 뉴욕 2026-12-29 정규장 09:30~16:00 ET = UTC 14:30~21:00 = KST 12-29 23:30 ~ 12-30 06:00
  const usSess = { s: Date.UTC(2026, 11, 29, 14, 30), e: Date.UTC(2026, 11, 29, 21, 0) };
  assert.equal(Y.yjsWarnDay(Date.UTC(2026, 11, 29, 16, 0)), '2026-12-30');
  const { S, eng, runTo } = sim({ mc: 'US', syms: ['AAPL', 'MSFT'], usSess, hook: (op, arg) => (op === 'yjWarnings' && arg.sym === 'AAPL' ? { ok: true, sym: 'AAPL', list: [{ type: 'INVESTMENT_WARNING', s: '2026-12-30', e: null }], rx: S.T } : op === 'yjRankings' && arg.mc === 'US' ? { ok: true, mc: 'US', list: [{ sym: 'AAPL', cur: 'KRW' }, { sym: 'MSFT', cur: 'KRW' }], rx: S.T } : null) });
  S.T = Date.UTC(2026, 11, 29, 15, 55);
  await runTo(Date.UTC(2026, 11, 29, 16, 5));
  const v = eng.view(S.T).mk.US;
  assert.equal(v.phase, 'regular'); assert.equal(v.date, '2026-12-29');
  assert.deepEqual(v.watch, ['MSFT'], 'KST 12-30 시작 경고 → AAPL 막힘'); assert.equal(v.blockWhy.warn_investment_warning, 1);
});

test('📈 고침: 한도 양보는 그 그룹만 쉼 (유의사항 STOCK 양보여도 시세·분봉은 계속) · 답이 안 오는 조회는 시간 초과로 박자가 안 막힘', async () => {
  let n = 0;
  const { S, eng, runTo } = sim({ hook: op => (op === 'yjWarnings' && n++ % 2 === 1 ? { ok: false, rate: true, retryMs: 1000, why: '유진 한도 양보' } : null) });
  await runTo(kst('09:30'));
  const v = eng.view(kst('09:30')).mk.KR;
  assert.equal(v.watchN, 3); assert.ok(v.rateN >= 1); assert.equal(v.gaps, 0);
  // 영영 안 오는 답 → callMs 뒤 실패 → busy 풀림 (박자가 영영 안 멈추지 않음)
  assert.equal(Y.YJS.callMs, 30e3);
  const E2 = Y.makeYjsData({ tossRun: () => new Promise(() => {}), cfg: () => ({}), now: () => kst('10:00'), setI: () => 0, clrI: () => {}, callMs: 40 });
  const p = E2.step();
  assert.equal(await E2.step(), 'busy');
  assert.equal(await p, 'ok');
  assert.match(E2.view(kst('10:00')).mk.KR.err, /시간 초과/);
  assert.notEqual(await E2.step(), 'busy');
});
