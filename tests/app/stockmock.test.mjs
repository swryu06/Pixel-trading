// 📈 v228.172 주식 모의매매 (야후 일봉 · S2 200일선 · 토스 자동 전환 시도 · 모의만)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const M = await import('../../app/js/stockmock.js');
const C = await import('../../app/js/stockcore.js');
const G = await import('../../app/js/stockguard.js');
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const MIN = 60e3, H = 3600e3;

// 뉴욕 장 날 n개 (startD 부터) · closeOf(i) 종가 · 시가 = 전날 종가 (첫 날은 종가)
function mkBars(startD, n, closeOf, openOf = null) {
  const out = []; let d = C.usDay(startD).open ? startD : C.nextUsOpenDay(startD);
  for (let i = 0; i < n; i++, d = C.nextUsOpenDay(d)) {
    const c = closeOf(i), o = openOf ? openOf(i) : i ? closeOf(i - 1) : c, s = C.usDaySessions(d);
    out.push({ d, t: s.open, o, h: Math.max(o, c), l: Math.min(o, c), c, ac: c, v: 1e6 });
  }
  return out;
}
const flat = (n, v = 100) => () => v;
const memIO = () => { const m = new Map(); return { m, load: (k, d) => (m.has(k) ? JSON.parse(m.get(k)) : d), save: (k, v) => { m.set(k, JSON.stringify(v)); return true; } }; };

test('S2 판단: 조정 종가 > 200일선이면 보유 · 같으면 현금 · 아래면 현금 · 200개 안 되면 모름', () => {
  const S2 = M.STK_STRATS.s2;
  assert.equal(S2.sym, 'SPXL'); assert.deepEqual({ ...S2.params }, { sma: 200, src: 'adjclose', cmp: 'gt' });
  const b = mkBars('2025-01-02', 201, flat(201));
  assert.equal(S2.decide(b, 198), null, '199개');
  // 200개 모두 100 → 종가 100 = 200일선 100 → 현금 (같으면 현금)
  const eq = S2.decide(b, 199); assert.equal(eq.hold, false); assert.equal(eq.sma, 100); assert.equal(eq.distPct, 0);
  b[200] = { ...b[200], ac: 100.01, c: 100.01 }; assert.equal(S2.decide(b, 200).hold, true);
  b[200] = { ...b[200], ac: 99.99, c: 99.99 }; assert.equal(S2.decide(b, 200).hold, false);
  // 조정 종가(ac)를 씀 (종가 c 아님)
  b[200] = { ...b[200], c: 50, ac: 120 }; const d = S2.decide(b, 200); assert.equal(d.hold, true); assert.ok(d.distPct > 0);
  // 전략 지문: 이름·숫자가 같으면 같고 바뀌면 다름
  assert.match(M.stratVersion('s2'), /^s2-[0-9a-f]{8}$/);
  const alt = { s2: { ...S2, params: { ...S2.params, sma: 199 } } };
  assert.notEqual(M.stratVersion('s2', alt), M.stratVersion('s2'));
  assert.notEqual(G.stkProofHash(M.proofParams(M.stratVersion('s2', alt))), G.stkProofHash(M.proofParams(M.stratVersion('s2'))));
});

test('시계: 마감 + 20분 판단 · 개장 + 5분 체결 · 서머타임 · 조기 마감 · 휴장일', () => {
  // 서머타임 (7월): 16:00 EDT = 20:00 UTC → 판단 20:20 UTC · 개장 09:30 EDT = 13:30 UTC → 체결 13:35 UTC
  assert.equal(M.decideAt('2026-07-15'), Date.UTC(2026, 6, 15, 20, 20));
  assert.equal(M.fillAt('2026-07-15'), Date.UTC(2026, 6, 15, 13, 35));
  // 평시 (12월): 21:20 UTC · 14:35 UTC
  assert.equal(M.decideAt('2026-12-15'), Date.UTC(2026, 11, 15, 21, 20));
  assert.equal(M.fillAt('2026-12-15'), Date.UTC(2026, 11, 15, 14, 35));
  // 조기 마감 (추수감사절 다음 날 13:00 ET) → 13:20 ET
  assert.equal(M.decideAt('2026-11-27'), Date.UTC(2026, 10, 27, 18, 20));
  // 휴장일 · 주말 → 없음
  assert.equal(M.decideAt('2026-12-25'), null); assert.equal(M.fillAt('2026-12-26'), null);
  // 크리스마스(금) 휴장 → 12/24(조기 마감) 판단 다음 체결은 12/28 월요일
  assert.equal(C.nextUsOpenDay('2026-12-24'), '2026-12-28');
  assert.equal(M.decideAt('2026-12-24'), Date.UTC(2026, 11, 24, 18, 20));
  // 마지막 판단 날 · 다음 판단 시각
  assert.equal(M.lastDecided(Date.UTC(2026, 11, 26, 12)), '2026-12-24');
  assert.equal(M.lastDecided(Date.UTC(2026, 11, 28, 21, 19)), '2026-12-24');
  assert.equal(M.lastDecided(Date.UTC(2026, 11, 28, 21, 20)), '2026-12-28');
  assert.equal(M.nextDecideAt(Date.UTC(2026, 11, 26, 12)), Date.UTC(2026, 11, 28, 21, 20));
  // DST 바뀌는 주 (2026-03-08 일요일): 3/6 금 21:20 UTC · 3/9 월 20:20 UTC
  assert.equal(M.decideAt('2026-03-06'), Date.UTC(2026, 2, 6, 21, 20)); assert.equal(M.decideAt('2026-03-09'), Date.UTC(2026, 2, 9, 20, 20));
  // 처음 체결 날: 개장 + 5분 전이면 오늘 · 지났으면 다음 장 날 (지난 시가로 소급 안 함)
  assert.equal(M.firstFillDay(Date.UTC(2026, 11, 28, 14, 34)), '2026-12-28');
  assert.equal(M.firstFillDay(Date.UTC(2026, 11, 28, 14, 35)), '2026-12-29');
  assert.equal(M.firstFillDay(Date.UTC(2026, 11, 26, 3)), '2026-12-28');
});

// 오르막: 앞 200일 100 → 뒤로 오름 (보유 신호)
const upBars = n => mkBars('2025-12-01', n, i => (i < 200 ? 100 : 100 + (i - 199)));

test('처음 시작 → 다음 개장 시가에 모의 체결 (stockCost 수수료·미끄러짐) · 보유만 했으면도 같은 날', () => {
  const b = upBars(205), last = b.at(-1).d;
  const t0 = M.decideAt(last) + 5 * MIN;
  let { st, ev } = M.mockStep(null, b, t0);
  assert.equal(ev[0].kind, 'start'); assert.equal(st.cash, 10000); assert.equal(st.qty, 0);
  assert.equal(st.pending.side, 'buy'); assert.equal(st.pending.atD, C.nextUsOpenDay(last)); assert.equal(st.lastD, last);
  assert.equal(st.mode, 'mock');
  // 다음 날 개장 + 5분: 5분봉 시가 110 으로 체결
  const nd = C.nextUsOpenDay(last), tf = M.fillAt(nd) + MIN;
  ({ st, ev } = M.mockStep(st, b, tf, { live: { d: nd, open: 110, px: 111 } }));
  const f = ev.find(e => e.kind === 'fill'); assert.ok(f); assert.equal(f.side, 'buy'); assert.equal(f.d, nd);
  const c1 = C.stockCost({ side: 'buy', priceUSD: 110, qty: st.qty, sym: 'SPXL' });
  assert.equal(st.qty, Math.floor(10000 / C.stockCost({ side: 'buy', priceUSD: 110, qty: 1, sym: 'SPXL' }).net));
  assert.ok(Math.abs(st.cash - (10000 - c1.net)) < 1e-6); assert.equal(st.trades[0].fillPx, c1.fillPrice); assert.equal(c1.slipPct, 0.05);
  assert.equal(st.pending, null); assert.equal(st.bh.done, true); assert.equal(st.bh.qty, st.qty);
  // 같은 입력 다시 → 두 번 안 삼
  const again = M.mockStep(st, b, tf + MIN, { live: { d: nd, open: 110, px: 112 } });
  assert.equal(again.st.trades.length, 1); assert.ok(!again.ev.some(e => e.kind === 'fill'));
  // 개장 + 5분 전엔 안 삼
  const early = M.mockStep(M.mockStep(null, b, t0).st, b, M.fillAt(nd) - MIN, { live: { d: nd, open: 110, px: 110 } });
  assert.equal(early.st.trades.length, 0);
});

test('다시 켜기: 3일 비운 뒤 밀린 판단·체결을 그때 값으로 (하루씩 한 것과 똑같음 · 두 번 없음)', () => {
  // 오르다가 뚝 떨어져 200일선 아래 → 매도 신호 → 다시 오름
  const n = 230, close = i => (i < 200 ? 100 : i < 215 ? 100 + (i - 199) : i < 220 ? 80 : 130);
  const b = mkBars('2025-12-01', n, close, i => close(i) + 0.5); // 시가 = 종가 + 0.5 (확인용)
  const i0 = 205, t0 = M.decideAt(b[i0].d) + MIN;
  const init = M.mockStep(null, b.slice(0, i0 + 1), t0).st;
  // A: 매일 (개장 + 5분 · 마감 + 20분)
  let A = init;
  for (let i = i0 + 1; i < n; i++) {
    A = M.mockStep(A, b.slice(0, i).concat([{ ...b[i], c: b[i].o, ac: b[i].o }]), M.fillAt(b[i].d) + MIN, { live: { d: b[i].d, open: b[i].o, px: b[i].o } }).st;
    A = M.mockStep(A, b.slice(0, i + 1), M.decideAt(b[i].d) + MIN).st;
  }
  // B: 3일씩 꺼졌다 켜짐 (그사이 판단·체결은 역사로)
  let B = init;
  for (let i = i0 + 3; i < n; i += 3) B = M.mockStep(B, b.slice(0, i + 1), M.decideAt(b[i].d) + 2 * H).st;
  B = M.mockStep(B, b, M.decideAt(b[n - 1].d) + 2 * H).st;
  assert.deepEqual(B.trades.map(x => [x.id, x.fillPx, x.qty]), A.trades.map(x => [x.id, x.fillPx, x.qty]));
  assert.ok(A.trades.length >= 3, '매수 · 매도 · 다시 매수');
  assert.deepEqual(A.trades.map(x => x.side).slice(0, 3), ['buy', 'sell', 'buy']);
  for (const x of A.trades) assert.equal(x.px, b.find(y => y.d === x.d).o, '그날 시가');
  assert.equal(new Set(A.trades.map(x => x.id)).size, A.trades.length, '같은 체결 두 번 없음');
  // 매도 신호 다음 날 시가에 팖 (신호 날 아님)
  const sig = A.eq.length && b.findIndex(x => x.d === A.trades[1].d);
  assert.ok(close(sig - 1) <= 100 + 1e-9 || close(sig - 1) === 80);
  // 같은 역사를 또 넣어도 그대로
  const B2 = M.mockStep(B, b, M.decideAt(b[n - 1].d) + 3 * H).st;
  assert.deepEqual(B2.trades, B.trades); assert.equal(B2.lastD, B.lastD);
  // 매도 거래엔 비용 뺀 % · 증명 거래 모양
  const s1 = A.trades.find(x => x.side === 'sell'); assert.ok(Number.isFinite(s1.netPct) && s1.exitT >= s1.entryT);
});

test('🚨 전부 현금: 장 중이면 지금 값 · 아니면 다음 개장 · 멈춘 동안 안 삼 · ▶ 다시 시작', () => {
  const b = upBars(205), last = b.at(-1).d, nd = C.nextUsOpenDay(last);
  let st = M.mockStep(null, b, M.decideAt(last) + MIN).st;
  st = M.mockStep(st, b, M.fillAt(nd) + MIN, { live: { d: nd, open: 110, px: 110 } }).st;
  assert.ok(st.qty > 0);
  // 장 중 (개장 2시간 뒤) → 5분봉 마지막 값으로 바로
  const tIn = M.fillAt(nd) + 2 * H;
  let r = M.mockStep(st, b, tIn, { live: { d: nd, open: 110, px: 115 }, halt: true });
  assert.equal(r.st.qty, 0); assert.ok(r.st.halt); assert.equal(r.st.trades.at(-1).why, 'flat'); assert.equal(r.st.trades.at(-1).px, 115);
  assert.equal(M.mockDue(r.st, tIn, { halt: true }), '');
  // 멈춘 동안: 보유 신호여도 안 삼
  const b2 = b.concat(mkBars(nd, 1, () => 120));
  const r2 = M.mockStep(r.st, b2, M.decideAt(nd) + MIN, { halt: true });
  assert.equal(r2.st.pending, null); assert.equal(r2.st.qty, 0); assert.equal(r2.st.dec.hold, true);
  // ▶ 다시 시작 → 마지막 판단이 보유면 다음 개장 시가에 삼
  const r3 = M.mockStep(r2.st, b2, M.decideAt(nd) + 2 * MIN, { halt: false });
  assert.equal(r3.st.halt, null); assert.equal(r3.st.pending.side, 'buy'); assert.equal(r3.st.pending.atD, C.nextUsOpenDay(nd));
  // 장 밖 (밤) 전부 현금 → 다음 개장 시가에 팖
  const tOut = M.decideAt(last) + 3 * H;
  const s0 = M.mockStep(null, b, M.decideAt(last) + MIN).st; s0.qty = 10; s0.cash = 9000; s0.pending = null;
  const r4 = M.mockStep(s0, b, tOut, { halt: true });
  assert.equal(r4.st.qty, 10); assert.deepEqual([r4.st.pending.side, r4.st.pending.why, r4.st.pending.atD], ['sell', 'flat', nd]);
  const r5 = M.mockStep(r4.st, b, M.fillAt(nd) + MIN, { live: { d: nd, open: 108, px: 108 }, halt: true });
  assert.equal(r5.st.qty, 0); assert.equal(r5.st.trades.at(-1).px, 108);
  // 팔기 전에 다시 시작하면 '전부 현금' 매도는 취소
  const r6 = M.mockStep(r4.st, b, tOut + MIN, { halt: false });
  assert.equal(r6.st.pending, null); assert.equal(r6.st.qty, 10);
});

test('시세 모양: 야후 일봉 · 5분봉 · 토스 캔들 · 토스가 야후와 맞나', () => {
  const s = C.usDaySessions('2026-12-23'), s2 = C.usDaySessions('2026-12-24');
  const yj = { chart: { result: [{ timestamp: [s.open / 1000, s2.open / 1000, Date.UTC(2026, 11, 26, 14, 30) / 1000], indicators: { quote: [{ open: [10, 11, 12], high: [10.5, 11.5, 12], low: [9.5, 10.5, 12], close: [10.2, 11.1, 12], volume: [1, 2, 3] }], adjclose: [{ adjclose: [10.1, 11.0, 12] }] } }] } };
  const yb = M.yhBars(yj);
  assert.deepEqual(yb.map(x => [x.d, x.o, x.c, x.ac]), [['2026-12-23', 10, 10.2, 10.1], ['2026-12-24', 11, 11.1, 11]], '토요일 봉은 버림');
  assert.deepEqual(M.yhBars(null), []); assert.deepEqual(M.yhBars({ chart: { result: [{}] } }), []);
  const it = { chart: { result: [{ timestamp: [s.open / 1000 - 300, s.open / 1000, s.open / 1000 + 300], indicators: { quote: [{ open: [9, 10, 10.4], close: [9.1, 10.3, 10.6] }] } }] } };
  assert.deepEqual(M.yhIntra(it), { d: '2026-12-23', open: 10, px: 10.6, t: (s.open + 300e3) }, '프리장 봉은 빼고 첫 정규장 봉 시가');
  const tp = { result: { candles: [{ timestamp: '2026-12-24T00:00:00-05:00', openPrice: '11', highPrice: '11.5', lowPrice: '10.5', closePrice: '11.0', volume: '2' }, { timestamp: '2026-12-25T00:00:00-05:00', openPrice: '1', closePrice: '1' }], nextBefore: null } };
  assert.deepEqual(M.tossBars([tp]).map(x => [x.d, x.o, x.c]), [['2026-12-24', 11, 11]], '휴장일 날짜는 버림');
  // 맞나: 200개 넘고 마지막 10날 시가·종가 0.5% 안
  const y = upBars(210), tg = y.map(x => ({ ...x, c: x.ac * 1.003 })), bad = y.map(x => ({ ...x, c: x.ac * 1.05 }));
  assert.equal(M.tossAgrees(tg, y), true); assert.equal(M.tossAgrees(bad, y), false); assert.equal(M.tossAgrees(tg.slice(-100), y), false);
  // 🐞 v228.172 검토 하루 밀린 날짜(값은 전날 것)는 안 맞음 → 야후 (미래 값을 과거 날짜로 쓰는 일 없음)
  const wv = mkBars('2025-12-01', 215, i => 100 * (1 + 0.02 * Math.sin(i * 1.3)) + i * 0.1);
  const shifted = wv.slice(1).map((x, i) => ({ ...x, o: wv[i].o, c: wv[i].c, ac: wv[i].ac }));
  assert.equal(M.tossAgrees(wv.map(x => ({ ...x })), wv), true); assert.equal(M.tossAgrees(shifted, wv), false);
  // 시각 읽기: 'et' 는 그 순간의 뉴욕 날짜 · 'slice' 는 앞 10글자 (한국 시각 글이면 둘이 다름)
  assert.equal(M.tossDay('2026-12-24T06:00:00+09:00', 'et'), '2026-12-23'); assert.equal(M.tossDay('2026-12-24T06:00:00+09:00', 'slice'), '2026-12-24');
  assert.equal(M.tossDay('2026-12-24', 'et'), '2026-12-24'); assert.equal(M.tossDay('2026-12-24T00:00:00-05:00'), '2026-12-24');
});

// 가짜 전달 서버 (야후 · 토스)
function fakeNet({ yBars, toss = 'fail', seen = [] }) {
  const yj = { chart: { result: [{ timestamp: yBars.map(b => b.t / 1000), indicators: { quote: [{ open: yBars.map(b => b.o), high: yBars.map(b => b.h), low: yBars.map(b => b.l), close: yBars.map(b => b.c), volume: yBars.map(b => b.v) }], adjclose: [{ adjclose: yBars.map(b => b.ac) }] } }] } };
  const tj = { result: { candles: yBars.slice().reverse().map(b => ({ timestamp: `${b.d}T00:00:00-05:00`, openPrice: String(b.o), highPrice: String(b.h), lowPrice: String(b.l), closePrice: String(b.ac), volume: String(b.v) })), nextBefore: null } };
  return async (url, o) => {
    seen.push({ url, h: o?.headers });
    if (/\/yahoo\/chart\/(VOO|SPXL|TQQQ|NVDL|TSLL)$/.test(url)) return { ok: true, status: 200, json: async () => yj }; // 📈 v228.173 종목마다 같은 일봉
    if (url.includes('/yahoo/intra/')) return { ok: false, status: 502, json: async () => ({}) };
    if (url.includes('/toss/')) return toss === 'ok' ? { ok: true, status: 200, json: async () => tj } : { ok: false, status: 401, json: async () => ({ error: { code: 'unauthorized' } }) };
    return { ok: false, status: 404, json: async () => ({}) };
  };
}

test('돌리기 (📈 v228.173 v1.0 장부): 쓰는 기계만 · 토스 키 있고 토스 실패면 야후 (확인 필요) · 토스가 맞으면 토스 · 기록에 비밀 없음 · 하루 한 줄 한 번', async () => {
  G.stkGuardReset();
  const b = upBars(260), last = b.at(-1).d, t = M.decideAt(last) + MIN;
  const io = memIO(), seen = [], tgs = [];
  let w = false, key = true;
  const cfg = { stockMock: true, stockMockCapUSD: 10000, relayKey: 'RELAYSECRET123', tgToken: 'TGSECRET' };
  const R = M.makeStockMock({ io, cfg: () => cfg, writer: () => w, base: () => 'https://1-2-3-4.sslip.io', relayKey: () => cfg.relayKey, tossKey: async () => key, tg: (x, k) => tgs.push([x, k]), fetchImpl: fakeNet({ yBars: b, seen }), now: () => t });
  assert.equal(await R.step(), 'skip'); assert.equal(seen.length, 0, '쓰는 기계가 아니면 요청도 저장도 안 함'); assert.equal(io.m.size, 0);
  w = true;
  assert.equal(await R.step(), 'start');
  assert.equal(R.info().src, 'yahoo'); assert.equal(R.info().note, M.TOSS_NOTE.check);
  assert.ok(seen.some(x => x.url.includes('/toss/api/v1/candles?symbol=VOO&interval=1d')), '토스 조회 길로 시도');
  for (const s of ['VOO', 'SPXL', 'TQQQ', 'NVDL']) assert.ok(seen.some(x => x.url.endsWith('/yahoo/chart/' + s)), s);
  assert.ok(!seen.some(x => /TSLL|SPXS|SQQQ|SPXU|UPRO/.test(x.url)), 'NVDL 100% 면 TSLL 안 받음 · 인버스 없음');
  for (const x of seen) { assert.equal(x.h['x-relay-key'], 'RELAYSECRET123'); assert.equal(x.h.authorization, undefined, '앱은 Authorization(토스 키) 안 보냄'); assert.equal(x.h.Authorization, undefined); }
  const st = io.load('stockMock'); assert.equal(st.v, 2); assert.equal(st.src, 'yahoo'); assert.equal(st.srcNote, '토스 시세 못 받음 → 야후 대신 사용');
  assert.deepEqual(Object.keys(st.pend).sort(), ['core.SPXL', 'core.TQQQ', 'swing.NVDL', 'vault.VOO']);
  assert.deepEqual(st.deps.map(x => [x.id, x.usd, x.src]), [['start', 10000, 'start']]);
  const logs = JSON.stringify(io.load('stockLog'));
  for (const s of ['RELAYSECRET123', 'TGSECRET', 'x-relay-key']) assert.ok(!logs.includes(s), s);
  assert.match(logs, /토스 시세 못 받음 → 야후 대신/);
  // 할 일 없으면 요청 안 함
  const n0 = seen.length; assert.equal(await R.step(), 'idle'); assert.equal(seen.length, n0);
  // 카드 글
  const cd = R.card(t);
  assert.equal(cd.status, 'v1.0 모의 매매 중 · 30:50:20'); assert.ok(cd.head.some(l => l === '시세 출처: 야후 (토스 시세 못 받음 → 야후 대신 사용)'));
  const sec = h => cd.secs.find(x => x.h === h)?.lines || [];
  assert.deepEqual(sec('💼 지갑 (30:50:20)').slice(0, 3), ['🏦 금고 VOO $3,000 (30%) · 대기 $3,000', '⚔ 본진 SPXL/TQQQ $5,000 (50%) · 대기 $5,000', '🎯 스윙 NVDL $2,000 (20%) · 대기 $2,000']);
  assert.ok(sec('🕒 다음').some(l => /^다음 체결: KST \d+\/\d+ \d\d:\d\d · 🤖 VOO 매수 · 🤖 SPXL 매수 · 🤖 TQQQ 매수 · 🤖 NVDL 매수$/.test(l)), sec('🕒 다음').join('|'));
  assert.match(sec('📊 비교')[0], /^모의 \$10,000 \(\+0\.00%\) vs DCA로 그냥 샀으면 \$10,000/); assert.match(sec('📏 증명')[0], /^📏 증명: 모으는 중/);
  // 토스가 야후와 맞으면 토스 (새 기계)
  const io2 = memIO(), R2 = M.makeStockMock({ io: io2, cfg: () => cfg, writer: () => true, base: () => 'https://x', relayKey: () => 'k', tossKey: async () => true, fetchImpl: fakeNet({ yBars: b, toss: 'ok' }), now: () => t });
  await R2.step(); assert.equal(R2.info().src, 'toss'); assert.equal(io2.load('stockMock').src, 'toss');
  // 🔑 v228.181 야후와 달라도 토스 기본 (알림 글만) · 야후 못 받아도 토스
  const bY = b.map(x => ({ ...x, c: x.c * 1.3, ac: x.ac * 1.3, o: x.o * 1.3, h: x.h * 1.3, l: x.l * 1.3 }));
  const nY = fakeNet({ yBars: bY, toss: 'ok' }), nT = fakeNet({ yBars: b, toss: 'ok' });
  const R2b = M.makeStockMock({ io: memIO(), cfg: () => cfg, writer: () => true, base: () => 'https://x', relayKey: () => 'k', tossKey: async () => true, fetchImpl: async (u, o) => (u.includes('/toss/') ? nT : nY)(u, o), now: () => t });
  await R2b.step(); assert.equal(R2b.info().src, 'toss'); assert.equal(R2b.info().note, M.TOSS_NOTE.diff);
  const R2c = M.makeStockMock({ io: memIO(), cfg: () => cfg, writer: () => true, base: () => 'https://x', relayKey: () => 'k', tossKey: async () => true, fetchImpl: async (u, o) => (u.includes('/yahoo/chart') ? { ok: false, status: 502, json: async () => ({}) } : nT(u, o)), now: () => t });
  await R2c.step(); assert.equal(R2c.info().src, 'toss'); assert.equal(R2c.info().note, M.TOSS_NOTE.ok);
  // 토스 키 없음 → 야후 (토스 안 부름)
  const seen3 = [], R3 = M.makeStockMock({ io: memIO(), cfg: () => cfg, writer: () => true, base: () => 'https://x', relayKey: () => 'k', tossKey: async () => false, fetchImpl: fakeNet({ yBars: b, toss: 'ok', seen: seen3 }), now: () => t });
  await R3.step(); assert.equal(R3.info().src, 'yahoo'); assert.equal(R3.info().note, '토스 키 없음 → 야후'); assert.ok(!seen3.some(x => x.url.includes('/toss/')));
  // 끔 → 아무것도 안 함
  cfg.stockMock = false; assert.equal(await R.step(), 'skip'); cfg.stockMock = true;
  // 하루 한 줄: 다음 날 판단 때 한 번 (같은 날 두 번 없음)
  key = false;
  const nd = C.nextUsOpenDay(last), b2 = b.concat(mkBars(nd, 1, () => 170));
  const R4 = M.makeStockMock({ io, cfg: () => cfg, writer: () => true, base: () => 'https://x', relayKey: () => 'k', tossKey: async () => false, tg: (x, k) => tgs.push([x, k]), fetchImpl: fakeNet({ yBars: b2 }), now: () => M.decideAt(nd) + MIN });
  assert.equal(await R4.step(), 'decide');
  const s4 = io.load('stockMock'); assert.ok(s4.w.core.SPXL.qty > 0 && s4.w.vault.VOO.qty > 0, '시가에 산 것 (5분봉 실패 → 확정 일봉 시가)');
  assert.equal(tgs.length, 1); assert.equal(tgs[0][1], `stkmock:${nd}`);
  assert.match(tgs[0][0], /^📈 주식 모의 v1\.0: 금고 \$[\d,]+ · 본진 SPXL 보유\(\+\d+\.\d%\) TQQQ 보유\(\+\d+\.\d%\) · 스윙 NVDL 보유 · 레버리지 \d+% · 모의 \$[\d,]+ \(DCA로 그냥 \$[\d,]+\)$/);
  await R4.kick(); assert.equal(tgs.filter(x => x[1].startsWith('stkmock:')).length, 1);
});

test('돌리기: 시세 실패는 쉬었다 다시 (코인으로 안 던짐) · 서버 길 없음 안내', async () => {
  G.stkGuardReset();
  const io = memIO(); let n = 0;
  const R = M.makeStockMock({ io, cfg: () => ({}), writer: () => true, base: () => 'https://x', relayKey: () => 'k', fetchImpl: async () => { n++; return { ok: false, status: 404, json: async () => ({}) }; }, now: () => Date.UTC(2026, 11, 28, 22) });
  assert.equal(await R.step(), 'err'); assert.match(R.info().err, /서버 업데이트 필요/); assert.equal(await R.step(), 'wait'); assert.equal(n, 1);
  assert.match(JSON.stringify(io.load('stockLog')), /시세 못 받음/);
  const R2 = M.makeStockMock({ io: memIO(), writer: () => true, base: () => '', fetchImpl: async () => { throw new Error('x'); } });
  assert.equal(await R2.step(), 'err'); assert.match(R2.info().err, /고정 IP/);
  // 던지는 fetch 도 밖으로 안 나감
  const R3 = M.makeStockMock({ io: memIO(), writer: () => true, base: () => 'https://x', fetchImpl: () => { throw new Error('boom'); } });
  assert.equal(await R3.step(), 'err');
});

test('카드: stockseats 가 모의 줄 · 🚨 전부 현금 / ▶ 다시 시작 단추 · 예전 카드도 그대로', async () => {
  const K = await import('../../app/js/stockseats.js');
  const now = Date.UTC(2026, 11, 28, 3);
  const b = upBars(205), st = M.mockStep(null, b, M.decideAt(b.at(-1).d) + MIN).st;
  const mk = M.mockCard(st, now, { src: 'yahoo' });
  const h = K.stkSheetHtml('STK_CODE', now, undefined, true, mk);
  for (const s of ['모의 매매 중 · 전략 S2(200일선)', '시세 출처: 야후', '🔑 토스 키: 서버에 있음', '📍 지금', '다음 판단: KST', '다음 체결: KST', '보유만 했으면', '🧾 거래 (최근 5)', '아직 없음', '📏 증명 진행', 'id="stk-flat"', '모의만 · 실제 주문 없음']) assert.ok(h.includes(s), s);
  assert.ok(!h.includes('모의 준비 중'));
  st.halt = { at: now };
  const h2 = K.stkSheetHtml('STK_CODE', now, undefined, false, M.mockCard(st, now));
  assert.ok(h2.includes('id="stk-resume"') && !h2.includes('id="stk-flat"')); assert.ok(h2.includes('🚨 전부 현금 · 전략 멈춤'));
  assert.ok(K.stkSheetHtml('STK_CODE', now, undefined, false, M.mockCard(null, now, { on: false })).includes('주식 모의 꺼짐'));
  assert.ok(K.stkSheetHtml('STK_CODE', now).includes('모의 준비 중 · 토스 키 아직 없음 · 거래 안 함'), '모의 줄 없으면 예전 카드');
  // 글자 막기 (esc)
  const x = K.stkSheetHtml('STK_CODE', now, s => String(s).replace(/</g, '&lt;'), null, { status: '<b>', head: ['<i>'] });
  assert.ok(!x.includes('<i>') && x.includes('&lt;i>'));
});

test('연결: 모의만 · 설정 · 백업 · main · sw · 실전 주문 없음 · 토스 키 안 보냄', async () => {
  const src = read('app/js/stockmock.js').split('\n').filter(l => !/^\s*\/\//.test(l)).map(l => l.replace(/\s\/\/ .*$/, '')).join('\n'); // 설명 줄 빼고 코드만
  assert.equal(C.STOCK_MODE, 'mock'); assert.equal(C.LIVE_ALLOWED, false);
  assert.doesNotMatch(src, /method:\s*['"](POST|PUT|DELETE|PATCH)/i, 'GET 만');
  assert.doesNotMatch(src, /oauth2|transfer|withdraw|stockOrder|stockSubmit|Authorization|\/api\/v1\/orders/i); // 🔑 v228.174 주문은 stocklive.js → 서버 runner(__ptToss) 길로만
  const lv = read('app/js/stocklive.js').split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
  assert.doesNotMatch(lv, /fetch\(|XMLHttpRequest|oauth2|Authorization|transfer|withdraw|\/api\/v1\//i, 'stocklive 는 toss() 길만 (네트워크 직접 없음)');
  assert.doesNotMatch(src, /localStorage|indexedDB|from '\.\/(?:engine|broker|notify|exitx|labhr|store|llm|ai|agents)\.js'/);
  assert.match(src, /TOSS_CANDLES = '\/toss\/api\/v1\/candles'/);
  const S = await import('../../app/js/store.js'), B = await import('../../app/js/backup.js'), U = await import('../../app/js/settingsui.js');
  assert.equal(S.DEFAULT_SETTINGS.stockMock, true); assert.equal(S.DEFAULT_SETTINGS.stockMockCapUSD, 10000);
  assert.equal(U.FIELDS.stockMock[0], 'base'); assert.equal(U.FIELDS.stockMockCapUSD[0], 'base'); assert.equal(U.NUM_MIN.stockMockCapUSD, 100);
  assert.ok(B.LEVER_KEYS.includes('stockMock'));
  assert.match(read('app/js/backup.js'), /stockMock: v => !!v && typeof v === 'object' && !Array\.isArray\(v\) && \(v\.v === 1 \|\| \(v\.v === 2 && !!v\.w && typeof v\.w === 'object'\)\) && Array\.isArray\(v\.trades\)/); // 📈 v228.173 v2 도
  const html = read('app/index.html'); assert.match(html, /<select name="stockMock"><option value="true">/); assert.match(html, /<select name="stockSwingMode"><option value="nvdl">NVDL 100% \(기본\)<\/option><option value="half">/); assert.match(html, /<input name="stockMockCapUSD" type="number"/);
  const main = read('app/js/main.js');
  assert.match(main, /import \{ makeStockMock, v1Cfg \} from '\.\/stockmock\.js'/);
  assert.match(main, /const stkWriter = \(\) => \{ if \(tgMuted\(\) \|\| stkViewer\(\)\) return false; try \{ if \(S\.roWatch\(\) \|\| engine\.roOn\) return false; \} catch \{ return false; \} return true; \};/, '🐞 v228.172 검토 보기만 창은 안 씀');
  assert.match(main, /const NUMS = \[[^\]]*'stockMockCapUSD'/);
  assert.match(main, /viewer\.link\.cmd\('settings', \{ patch \}\)/); assert.match(main, /const STK_HALT_KEY = \{ all: 'stockMockHalt', core: 'stockHaltCore', swing: 'stockHaltSwing' \};/); // 📈 v228.173 범위별 칸
  assert.match(main, /card\.innerHTML = stkSheetHtml\(k, Date\.now\(\), esc, v, mk\)/);
  assert.match(read('app/sw.js'), /'js\/stockmock\.js'/);
  for (const f of ['engine.js', 'broker.js', 'notify.js', 'exitx.js', 'labhr.js']) assert.doesNotMatch(read('app/js/' + f), /stockmock/, f);
});

test('README: 맨 앞 절 = 🔑 토스 실전 준비 (v228.174) → 📈 미국 주식 v1.0 모의 (v228.173) · 백테스트 표 · 서버 업데이트 한 줄', () => {
  const rd = read('app/README.md');
  assert.match(rd, /^## v228\.174 🔑 토스 실전 준비 \+ 하루 체크 순서 \(이탈 → 재진입 → 수익 확정\)$/m); assert.ok(rd.indexOf('## v228.174') < rd.indexOf('## v228.173')); // 🔑 v228.174 절 (🏅 v228.175 절이 그 앞)
  assert.match(rd, /^## v228\.173 📈 미국 주식 v1\.0 모의: 30:50:20 \(VOO 금고 · SPXL\/TQQQ 200일선 · NVDL\) \+ 매달 적립 \+ 수익 확정$/m);
  assert.match(rd, /\| 🤖 재진입·입금 매수 \| `BUY` `MARKET` `DAY` · `orderAmount`/); assert.match(rd, /`OPG`\(시가 주문\)는 국내 전용/);
  assert.match(rd, /^## v228\.172 📈 주식 모의매매 시작 \(야후 일봉 · S2 200일선 · 토스 자동 전환\)$/m);
  assert.match(rd, /\| A v1\.0 \(리밸런싱 ON, NVDL 100%\) \| \$182,592 \| 24\.4% \|/); assert.match(rd, /과거 성적은 앞으로를 보장하지 않음/);
  assert.ok(rd.includes('curl -fsSL https://swryu06.github.io/Pixel-trading/relay/srv-install.sh | sudo bash'));
  assert.match(read('app/sw.js'), /^const V = 'pt-v228\.213';$/m); assert.match(read('app/js/update.js'), /APP_V = 'v228\.213'/);
});

test('🐞 v228.172 검토 액면분할은 한 번만 맞춤 (새 봉 없는 걸음 뒤에도) · 멈춘 동안 전부 현금은 전략 매도로 안 바뀜 · 5분봉 없으면 일봉 지금 값', () => {
  let b = mkBars('2025-01-02', 260, i => 50 + i);
  const last = b.at(-1).d, nd = C.nextUsOpenDay(last), nd2 = C.nextUsOpenDay(nd);
  let { st } = M.mockStep(null, b, M.decideAt(last) + MIN);
  b.push({ d: nd, t: C.usDaySessions(nd).open, o: 310, h: 311, l: 310, c: 311, ac: 311, v: 1 });
  ({ st } = M.mockStep(st, b, M.decideAt(nd) + MIN)); const q0 = st.qty; assert.ok(q0 > 0);
  // 1:2 분할 (야후가 과거 값을 반으로) → 개장 전 '다시 시작' 걸음 (새 확정 봉 없음) → 마감 판단 걸음
  const b2 = b.map(x => ({ ...x, o: x.o / 2, h: x.h / 2, l: x.l / 2, c: x.c / 2, ac: x.ac / 2 }));
  st = { ...st, halt: { at: 1 } };
  ({ st } = M.mockStep(st, b2, C.usDaySessions(nd2).open - H, { halt: false }));
  assert.equal(st.qty, q0 * 2);
  b2.push({ d: nd2, t: C.usDaySessions(nd2).open, o: 156, h: 157, l: 156, c: 157, ac: 157, v: 1 });
  ({ st } = M.mockStep(st, b2, M.decideAt(nd2) + MIN));
  assert.equal(st.qty, q0 * 2, '두 번 곱하지 않음'); assert.equal(st.bh.qty, q0 * 2);
  // 장 밖에서 🚨 → 다음 개장 '전부 현금' · 그 사이 마감 판단이 와도 그대로 (why flat)
  const nd3 = C.nextUsOpenDay(nd2), nd4 = C.nextUsOpenDay(nd3);
  let r = M.mockStep(st, b2, M.decideAt(nd2) + 2 * MIN, { halt: true });
  assert.equal(r.st.pending.why, 'flat');
  const b3 = [...b2, { d: nd3, t: C.usDaySessions(nd3).open, o: 158, h: 158, l: 150, c: 150, ac: 150, v: 1 }];
  // nd3 에 체결 못 하고(멈춘 앱) nd3 마감 뒤 다시 켬 → nd3 시가에 flat 매도 (판단으로 덮지 않음)
  const r2 = M.mockStep(r.st, b3, M.decideAt(nd3) + MIN, { halt: true });
  assert.equal(r2.st.qty, 0); assert.equal(r2.st.trades.at(-1).why, 'flat'); assert.equal(r2.st.trades.at(-1).d, nd3);
  // 장 중 🚨 · 5분봉 없음 → 야후 일봉의 오늘 값(c)으로 바로
  const b4 = [...b2, { d: nd3, t: C.usDaySessions(nd3).open, o: 158, h: 160, l: 150, c: 155, ac: 155, v: 1 }];
  const r3 = M.mockStep(st, b4, C.usDaySessions(nd3).open + 2 * H, { halt: true, live: null });
  assert.equal(r3.st.qty, 0); assert.equal(r3.st.trades.at(-1).px, 155); assert.equal(r3.st.pending, null);
  void nd4;
});
