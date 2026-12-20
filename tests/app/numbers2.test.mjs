// 📊 새 숫자 (기록만): 매물대·MFI·OBV (받은 5분봉) · 헌재 5분 선물 (바이낸스 선물) · 시총·유통량 (CoinGecko)
//  지표 계산(고정 예제·가장자리) · 응답 읽기(진짜 모양) · 캐시·시간·간격 · 기호 겹침 · 숫자표·rk 연결 · 회의 후보에 붙음 · 실패하면 null
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const TA = await import('../../app/js/ta.js');
const B = await import('../../app/js/bithumb.js');
const MC = await import('../../app/js/mcap.js');
const N = await import('../../app/js/numbers.js');
const NN = await import('../../app/js/newnums.js');
const { cgGate, _resetCg, cgHold, cgSaw, CGQ } = await import('../../app/js/community.js');
const { leviItem, leviCode, d5Line } = await import('../../app/js/codecrew.js');
const { kitRows } = await import('../../app/js/kit.js');
const { jobRows } = await import('../../app/js/jobs.js');
const { DEFAULT_SETTINGS } = await import('../../app/js/store.js');
const { INSPECTORS, ownerOf } = await import('../../app/js/inspect.js');
const { SKIP } = await import('../../app/js/backup.js');

const NEWK = ['vpUp', 'vpGap', 'mfi', 'obvS', 'oi5', 'oi30', 'tk5', 'ls5', 'mcapB', 'floatPct', 'fdvX'];
const bar = (low, high, close, volume, t) => ({ ...(t ? { t } : {}), open: close, high, low, close, volume, value: close * volume });
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);

// ── ① 매물대 ────────────────────────────────────────────────────────────────
test('📊 매물대: 위 +2% 거래량 비중 · 가장 가까운 덩어리(POC 70%↑) 거리 · 정확한 예제', () => {
  // 지금가 100 · 아래(99 한 점) 36봉 × 10 · 위(101~102) 36봉 × 30 → 위 +2% 안 = 1080 / 1440 = 75%
  //  칸(0.5%): 99 → 칸 −2 (360) · 101~102 → 칸 2·3 (540씩) · POC 540 · 70% = 378 → 가장 가까운 덩어리 칸 2 → (2+0.5)×0.5 = 1.25%
  const c = [...Array.from({ length: 36 }, () => bar(99, 99, 99, 10)), ...Array.from({ length: 36 }, () => bar(101, 102, 101.5, 30))];
  const v = TA.volProfile(c, 100);
  assert.equal(v.vpUp, 75); assert.equal(v.vpGap, 1.25); assert.equal(v.n, 72);
  // +2% 범위 밖 (102~104 봉): 102 까지만 셈 → 0
  const far = [...Array.from({ length: 36 }, () => bar(99, 99, 99, 10)), ...Array.from({ length: 36 }, () => bar(102, 104, 103, 30))];
  assert.equal(TA.volProfile(far, 100).vpUp, 0);
  // 반만 걸침 (101~103): 101~102 = 절반 → 540 / 1440 = 37.5%
  const half = [...Array.from({ length: 36 }, () => bar(99, 99, 99, 10)), ...Array.from({ length: 36 }, () => bar(101, 103, 102, 30))];
  assert.equal(TA.volProfile(half, 100).vpUp, 37.5);
  // 전부 지금가에 (흔들림 없음): 위에 0% · 덩어리는 지금가 칸 (0.25%)
  const flat = Array.from({ length: 80 }, () => bar(100, 100, 100, 5));
  assert.deepEqual([TA.volProfile(flat, 100).vpUp, TA.volProfile(flat, 100).vpGap], [0, 0.25]);
  // 위에 덩어리가 없으면 상한 10 (막 뚫은 코인) · 아래만 거래
  const below = Array.from({ length: 80 }, () => bar(95, 97, 96, 5));
  assert.deepEqual([TA.volProfile(below, 100).vpUp, TA.volProfile(below, 100).vpGap], [0, TA.VP.gapMax]);
  // 덩어리가 아주 멀면(20% 위) 상한 10
  const high = [...Array.from({ length: 40 }, () => bar(120, 121, 120, 50)), ...Array.from({ length: 40 }, () => bar(99.8, 100.2, 100, 5))];
  assert.equal(TA.volProfile(high, 100).vpGap, 10);
});

test('📊 매물대 가장자리: 봉 72개 미만·가격 0·거래 0 → null · 망가진 봉은 뺌 · 24시간 밖 봉은 안 셈 (시각 있으면 시각으로)', () => {
  const ok = Array.from({ length: 72 }, () => bar(99, 101, 100, 5));
  assert.ok(TA.volProfile(ok, 100));
  assert.equal(TA.volProfile(ok.slice(1), 100), null, '72개 미만');
  assert.equal(TA.volProfile(ok, 0), null); assert.equal(TA.volProfile(ok, NaN), null); assert.equal(TA.volProfile(null, 100), null);
  assert.equal(TA.volProfile(Array.from({ length: 80 }, () => bar(99, 101, 100, 0)), 100), null, '거래량 0');
  const broken = [...ok, { high: NaN, low: 1, close: 1, volume: 1e9 }, { high: 1e6, low: -5, close: 3, volume: 1e9 }, null];
  assert.deepEqual(TA.volProfile(broken, 100), TA.volProfile(ok, 100), '망가진 봉 3개는 빠짐');
  // 시각: 30시간 치 5분봉 (360개) 중 앞 6시간은 위(101~102)에서만 거래 → 24시간 창에선 안 보임
  const t0 = Date.parse('2026-12-19T00:00:00Z');
  const timed = Array.from({ length: 360 }, (_, i) => (i < 72 ? bar(101, 102, 101.5, 50, kst(t0 + i * 300e3)) : bar(99.5, 100, 99.8, 5, kst(t0 + i * 300e3))));
  assert.equal(TA.volProfile(timed, 100).vpUp, 0);
  assert.equal(TA.volProfile(timed, 100).n, 288);
  // 시각을 못 읽으면 개수로 (24시간 = 288개)
  assert.equal(TA.volProfile(timed.map(({ t, ...k }) => k), 100).n, 288);
  // 엄청 긴 봉(칸 400개 넘게 걸침)은 칸 나누기에서 건너뜀 (멈추지 않음)
  assert.ok(TA.volProfile([...ok, bar(1, 1e6, 100, 1)], 100));
});

// ── ② MFI · OBV ─────────────────────────────────────────────────────────────
test('📊 MFI: 대표가 오른 봉 돈 ÷ 내린 봉 돈 · 계속 오르면 100 · 계속 내리면 0 · 흔들림 없으면 null · 손 계산과 같음', () => {
  const up = Array.from({ length: 20 }, (_, i) => bar(100 + i, 101 + i, 100.5 + i, 10));
  assert.equal(TA.mfi(up), 100);
  const dn = Array.from({ length: 20 }, (_, i) => bar(200 - i, 201 - i, 200.5 - i, 10));
  assert.equal(TA.mfi(dn), 0);
  assert.equal(TA.mfi(Array.from({ length: 20 }, () => bar(100, 101, 100.5, 10))), null, '흔들림 없음');
  assert.equal(TA.mfi(up.slice(0, 14)), null, '15개 미만');
  // 손 계산: 대표가 1,2,1,2,… 번갈아 (마지막 14봉: 오른 7번 대표가 2 · 내린 7번 대표가 1, 거래량 같음) → 14/(14+7) 비율 → 100 − 100/(1+2) = 66.67
  const alt = Array.from({ length: 15 }, (_, i) => (i % 2 ? bar(2, 2, 2, 1) : bar(1, 1, 1, 1)));
  assert.equal(+TA.mfi(alt).toFixed(2), 66.67);
  // 망가진 봉이 창 안에 있으면 null
  assert.equal(TA.mfi([...up.slice(0, 19), { high: 1, low: NaN, close: 1, volume: 1 }]), null);
});

test('📊 OBV 기울기: 계속 오르면 +1 (평소 거래량만큼) · 계속 내리면 −1 · 제자리 0 · 거래 급증이면 커짐 · 가장자리 null', () => {
  const up = Array.from({ length: 60 }, (_, i) => bar(100 + i, 101 + i, 100.5 + i, 10));
  assert.equal(+TA.obvSlope(up).toFixed(6), 1);
  const dn = Array.from({ length: 60 }, (_, i) => bar(200 - i, 201 - i, 200.5 - i, 10));
  assert.equal(+TA.obvSlope(dn).toFixed(6), -1);
  assert.equal(TA.obvSlope(Array.from({ length: 60 }, () => bar(100, 101, 100.5, 10))), 0);
  // 마지막 12봉만 거래량 4배로 오름: 기울기 40 ÷ 평균 (36×10 + 12×40)/48 = 17.5 → 2.29
  const surge = Array.from({ length: 60 }, (_, i) => (i < 48 ? bar(100, 101, 100.5, 10) : bar(100 + i, 101 + i, 100.5 + i, 40)));
  assert.equal(+TA.obvSlope(surge).toFixed(2), 2.29);
  assert.equal(TA.obvSlope(up.slice(0, 12)), null, '13개 미만');
  assert.equal(TA.obvSlope(Array.from({ length: 30 }, (_, i) => bar(100 + i, 101 + i, 100.5 + i, 0))), null, '거래량 0');
  // 평소가 거의 0인데 마지막 1시간만 거래: 평소 거래량에 최근 1시간이 들어 있어 4 근처에서 멈춤 (12봉 ÷ 48봉)
  const spike = Array.from({ length: 60 }, (_, i) => (i < 47 ? bar(100, 101, 100.5, 0.001) : bar(100 + i, 101 + i, 100.5 + i, 1000)));
  assert.equal(+TA.obvSlope(spike).toFixed(2), 3.69); assert.ok(TA.obvSlope(spike) <= 4);
});

test('📊 volFeatures: 빗썸 봉 응답(normCandles) → 네 숫자 · 하나가 망가지면 그것만 null · 봉이 없으면 null', () => {
  const t0 = Date.parse('2026-12-20T00:00:00Z');
  const raw = Array.from({ length: 200 }, (_, i) => { const p = 1000 * (1 + 0.01 * Math.sin(i / 6) + 0.0002 * i); return { market: 'KRW-A', candle_date_time_kst: kst(t0 + i * 300e3), opening_price: p * 0.999, high_price: p * 1.003, low_price: p * 0.997, trade_price: p, candle_acc_trade_volume: 100 + (i % 7) * 10, candle_acc_trade_price: p * 100 }; });
  const vf = TA.volFeatures(TA.normCandles(raw));
  for (const k of ['vpUp', 'vpGap', 'mfi', 'obvS']) assert.ok(Number.isFinite(vf[k]), k);
  assert.ok(vf.vpUp >= 0 && vf.vpUp <= 100 && vf.vpGap >= 0.25 && vf.vpGap <= 10 && vf.mfi >= 0 && vf.mfi <= 100);
  // 봉 30개: 매물대는 모자라 null · MFI·OBV 는 있음
  const short = TA.volFeatures(TA.normCandles(raw.slice(-30)));
  assert.equal(short.vpUp, null); assert.equal(short.vpGap, null); assert.ok(Number.isFinite(short.mfi) && Number.isFinite(short.obvS));
  assert.equal(TA.volFeatures([]), null); assert.equal(TA.volFeatures(null), null); assert.equal(TA.volFeatures('x'), null);
});

// ── ③ 헌재 5분 선물 ─────────────────────────────────────────────────────────
const NOW = Date.parse('2026-12-20T03:00:00Z');
const ts5 = (now, back) => Math.floor(now / 300e3) * 300e3 - back * 300e3; // 바이낸스 5분 칸 시각
// 진짜 응답 모양 (오래된 것 → 최신 · 숫자는 글자)
const oiFx = (now, qs = [1000, 1002, 1004, 1006, 1008, 1010, 1020]) => qs.map((q, i) => ({ symbol: 'AAAUSDT', sumOpenInterest: String(q), sumOpenInterestValue: String(q * 2.5), CMCCirculatingSupply: '1000000', timestamp: ts5(now, qs.length - 1 - i) }));
const tkFx = now => [{ buySellRatio: '1.0832', sellVol: '123.4', buyVol: '133.66', timestamp: ts5(now, 0) }];
const lsFx = now => [{ symbol: 'AAAUSDT', longShortRatio: '1.9123', longAccount: '0.6566', shortAccount: '0.3434', timestamp: ts5(now, 0) }];

test('📊 선물 5분 응답 읽기: 미결제약정(계약 수) 5분·30분 % · 매수÷매도 · 롱숏 · 순서 섞여도 · 시각 없으면 순서로', () => {
  const v = B.parseD5(oiFx(NOW), tkFx(NOW), lsFx(NOW), NOW);
  assert.equal(v.oi5, +((1020 / 1010 - 1) * 100).toFixed(3)); assert.equal(v.oi30, 2); assert.equal(v.tk5, 1.083); assert.equal(v.ls5, 1.912);
  assert.equal(v.ts, ts5(NOW, 0));
  // 최신 먼저 와도 같음
  assert.deepEqual(B.parseD5(oiFx(NOW).reverse(), tkFx(NOW), lsFx(NOW), NOW), v);
  // 계약 수가 없으면 금액으로
  const noQ = oiFx(NOW).map(({ sumOpenInterest, ...x }) => x);
  assert.equal(B.parseD5(noQ, null, null, NOW).oi30, 2);
  // 시각이 없으면 순서로 (e2e 가짜 응답 모양)
  const noT = oiFx(NOW).map(({ timestamp, ...x }) => x);
  assert.equal(B.parseD5(noT, [{ buySellRatio: '1.1' }], [{ longShortRatio: '1.8' }], NOW).oi30, 2);
  assert.equal(B.parseD5(noT, [{ buySellRatio: '1.1' }], [{ longShortRatio: '1.8' }], NOW).tk5, 1.1);
});

test('📊 선물 5분 가장자리: 30분 전 칸 빠짐 → oi30 null · 20분 넘게 묵은 자료 → null · 오류 응답·빈 배열·0 → null', () => {
  const gap = oiFx(NOW).filter((_, i) => i !== 0); // 30분 전 칸 없음
  const g = B.parseD5(gap, tkFx(NOW), lsFx(NOW), NOW);
  assert.equal(g.oi30, null); assert.ok(Number.isFinite(g.oi5));
  const missing5 = oiFx(NOW).filter((_, i) => i !== 5); // 5분 전 칸 없음 (시각으로 찾음 → 엉뚱한 칸 안 씀)
  assert.equal(B.parseD5(missing5, null, null, NOW).oi5, null);
  const old = NOW + 30 * 60e3; // 30분 뒤에 읽으면 묵은 자료
  assert.equal(B.parseD5(oiFx(NOW), tkFx(NOW), lsFx(NOW), old), null);
  assert.equal(B.parseD5({ code: -1121, msg: 'Invalid symbol.' }, { code: -1121 }, null, NOW), null);
  assert.equal(B.parseD5([], [], [], NOW), null);
  assert.equal(B.parseD5(oiFx(NOW, [0, 0, 0, 0, 0, 0, 0]), [{ buySellRatio: '0', timestamp: NOW }], [{ longShortRatio: 'abc', timestamp: NOW }], NOW), null);
  assert.equal(B.parseD5(null, null, null, NOW), null);
});

function futFetch(log, { status = {}, now = NOW } = {}) {
  return async (u, init) => {
    log.push(u);
    const url = new URL(u), k = url.pathname.split('/').pop(), sym = url.searchParams.get('symbol');
    assert.equal(url.host, 'fapi.binance.com'); assert.equal(url.searchParams.get('period'), '5m');
    if (status[sym]) return { ok: false, status: status[sym], json: async () => ({ code: -1121, msg: 'Invalid symbol.' }) };
    const body = k === 'openInterestHist' ? oiFx(now) : k === 'takerlongshortRatio' ? tkFx(now) : k === 'globalLongShortAccountRatio' ? lsFx(now) : null;
    return { ok: true, status: 200, json: async () => body };
  };
}

test('📊 선물 5분 받기: 주소·기간·개수 · 1분 캐시 · 받는 중엔 또 안 보냄 · 4분 지나면 캐시 안 씀 · 이상한 기호는 안 보냄', async () => {
  B._resetD5();
  const log = [], f = futFetch(log);
  const out = await B.binanceDerivs5(['AAA', 'AAA', 'bad sym', 'x/y'], f, NOW);
  assert.equal(log.length, 3, '코인 하나 × 3개');
  assert.ok(log.some(u => /openInterestHist\?symbol=AAAUSDT&period=5m&limit=7$/.test(u)));
  assert.ok(log.some(u => /takerlongshortRatio\?symbol=AAAUSDT&period=5m&limit=1$/.test(u)));
  assert.ok(log.some(u => /globalLongShortAccountRatio\?symbol=AAAUSDT&period=5m&limit=1$/.test(u)));
  assert.deepEqual(Object.keys(out), ['AAA']); assert.equal(out.AAA.oi30, 2);
  await B.binanceDerivs5(['AAA'], f, NOW + 30e3);
  assert.equal(log.length, 3, '1분 안: 캐시');
  await B.binanceDerivs5(['AAA'], f, NOW + 61e3);
  assert.equal(log.length, 6, '1분 지나면 다시');
  assert.ok(B.d5Cached('AAA', NOW + 61e3 + 3 * 60e3)); assert.equal(B.d5Cached('AAA', NOW + 61e3 + 5 * 60e3), null, '4분 넘은 캐시는 안 씀');
  // 받는 중이면 또 안 보냄
  B._resetD5(); log.length = 0;
  const rel = [], slow = async (u, i) => { await new Promise(r => rel.push(r)); return f(u, i); };
  const p1 = B.binanceDerivs5(['AAA'], slow, NOW), p2 = B.binanceDerivs5(['AAA'], slow, NOW + 1);
  assert.deepEqual(await p2, { AAA: null }, '두 번째는 바로 끝남 (받는 중 · 캐시 없음)');
  for (let i = 0; i < 20 && rel.length < 3; i++) await new Promise(r => setTimeout(r, 0));
  assert.equal(rel.length, 3); rel.forEach(r => r());
  await p1;
  assert.equal(log.length, 3);
  assert.ok(B.d5Cached('AAA', NOW + 2));
});

test('📊 선물 5분 실패: 선물에 없는 코인(400)은 null + 10분 쉼 · 요청 한도(429)면 5분 전부 쉼 · 네트워크 오류도 null (멈추지 않음)', async () => {
  B._resetD5();
  const log = [], f = futFetch(log, { status: { NOPEUSDT: 400 } });
  const out = await B.binanceDerivs5(['NOPE'], f, NOW);
  assert.equal(out.NOPE, null); assert.equal(log.length, 3);
  await B.binanceDerivs5(['NOPE'], f, NOW + 5 * 60e3); assert.equal(log.length, 3, '10분 쉼');
  await B.binanceDerivs5(['NOPE'], f, NOW + 11 * 60e3); assert.equal(log.length, 6);
  assert.ok(B.d5Info.fail > 0 && !B.d5Info.ok);
  B._resetD5(); log.length = 0;
  const lim = futFetch(log, { status: { AAAUSDT: 429 } });
  await B.binanceDerivs5(['AAA'], lim, NOW);
  assert.ok(B.d5Info.until > NOW);
  await B.binanceDerivs5(['BBB'], lim, NOW + 2 * 60e3); assert.equal(log.length, 3, '쉬는 동안 아무것도 안 보냄');
  B._resetD5();
  const boom = async () => { throw new TypeError('Failed to fetch'); };
  assert.deepEqual(await B.binanceDerivs5(['AAA'], boom, NOW), { AAA: null });
  const throwsSync = () => { throw new Error('sync'); };
  assert.deepEqual(await B.binanceDerivs5(['AAA'], throwsSync, NOW + 2 * 60e3), { AAA: null });
});

test('📊 헌재 점수는 그대로: 5분 선물이 있든 없든 leviItem 점수·근거 같음 · 계산표에만 "기록만" 한 줄', () => {
  const p = { market: 'KRW-AAA', deriv: { fundingPct: 0.06, oiChg4hPct: 12, longShortRatio: 2.6, takerBuySell4h: 1.12 }, sf: { ret60m: 1 } };
  const d5 = B.parseD5(oiFx(NOW), tkFx(NOW), lsFx(NOW), NOW);
  const a = leviItem(p), b = leviItem({ ...p, d5 });
  assert.deepEqual(b, a);
  const ctx = { snap: { picks: [{ ...p, name: 'A', d5 }, { market: 'KRW-B', name: 'B' }] } };
  const r = leviCode(ctx), plain = leviCode({ snap: { picks: [p, { market: 'KRW-B', name: 'B' }] } });
  assert.deepEqual(r.items.map(i => i.score), plain.items.map(i => i.score));
  assert.match(r.items[0].calc.at(-1), /5분 선물 \(기록만 · 점수 안 줌\).*30분 \+2%/);
  assert.equal(r.items[1].calc.length, plain.items[1].calc.length);
  assert.equal(d5Line(null), null);
});

// ── ④ 시총·유통량 ───────────────────────────────────────────────────────────
// CoinGecko /coins/markets 진짜 모양 (필드 많음 · null 섞임)
const cgRow = (o) => ({ id: 'x', symbol: 'x', name: 'X', image: 'https://x/x.png', current_price: 1000, market_cap: 1e12, market_cap_rank: 10, fully_diluted_valuation: 2e12, total_volume: 5e10, high_24h: 1100, low_24h: 900, price_change_24h: 10, price_change_percentage_24h: 1, market_cap_change_24h: 1e9, market_cap_change_percentage_24h: 0.1, circulating_supply: 1e9, total_supply: 2e9, max_supply: 2e9, ath: 2000, ath_change_percentage: -50, ath_date: '2025-01-01T00:00:00.000Z', atl: 1, atl_change_percentage: 99999, atl_date: '2020-01-01T00:00:00.000Z', roi: null, last_updated: '2026-12-20T00:00:00.000Z', ...o });
const PAGE1 = [
  cgRow({ id: 'bitcoin', symbol: 'btc', name: 'Bitcoin', market_cap: 2.77e15, fully_diluted_valuation: 2.94e15, circulating_supply: 19800000, total_supply: 21000000, max_supply: 21000000 }),
  cgRow({ id: 'ethereum', symbol: 'eth', name: 'Ethereum', market_cap: 6e14, fully_diluted_valuation: 6e14, circulating_supply: 120500000, total_supply: 120500000, max_supply: null }),
  cgRow({ id: 'harmony', symbol: 'one', name: 'Harmony', market_cap: 3e11, fully_diluted_valuation: null, circulating_supply: 1.4e10, total_supply: 1.4e10, max_supply: null }),
  cgRow({ id: 'notlisted', symbol: 'zzz', name: 'Not Listed' }),
  cgRow({ id: 'weird', symbol: '$$$', name: 'Weird' }),
  null, 'garbage',
];
const PAGE2 = [
  cgRow({ id: 'big-one', symbol: 'one', name: 'BigONE Token', market_cap: 1e12, fully_diluted_valuation: 3e12, circulating_supply: 1e8, total_supply: 3e8, max_supply: null }),
  cgRow({ id: 'tiny', symbol: 'tny', name: 'Tiny', market_cap: 0, fully_diluted_valuation: null, circulating_supply: 0, total_supply: null, max_supply: null }),
];
const KEEP = new Set(['BTC', 'ETH', 'ONE', 'TNY']);

test('📊 CoinGecko 응답 읽기: 빗썸 기호만 · 짧은 줄 · 이상한 기호·망가진 줄 뺌 · 배열 아니면 던짐 · 유통 비율·완전 희석 배수', () => {
  const rows = MC.parseMarkets(PAGE1, KEEP);
  assert.deepEqual(rows.map(r => r[0]), ['BTC', 'ETH', 'ONE']);
  assert.deepEqual(rows[0], ['BTC', 27700000, 19800000, 21000000, 21000000, 29400000, 'Bitcoin', 'bitcoin']);
  assert.throws(() => MC.parseMarkets({ status: { error_code: 429, error_message: 'rate limited' } }), /목록 대신/);
  assert.throws(() => MC.parseMarkets(null));
  assert.equal(MC.parseMarkets(PAGE1).length, 4, 'keep 없으면 전부 (이상한 기호만 뺌)');
  // 숫자: 시총(억원) · 유통량÷최대 공급 · 완전 희석 ÷ 시총
  assert.deepEqual(MC.deriveRow(rows[0]), { mcB: 27700000, flt: 94.3, fdvX: 1.06 });
  assert.deepEqual(MC.deriveRow(rows[1]), { mcB: 6000000, flt: 100, fdvX: 1 }, '최대 공급 없으면 총공급');
  assert.deepEqual(MC.deriveRow(MC.parseMarkets(PAGE2)[0]), { mcB: 10000, flt: 33.3, fdvX: 3 });
  assert.deepEqual(MC.deriveRow(['ONE', 3000, 1.4e10, 1.4e10, null, null, 'Harmony', 'harmony']), { mcB: 3000, flt: 100, fdvX: 1 }, '완전 희석 없으면 공급량으로');
  assert.deepEqual(MC.deriveRow(MC.parseMarkets(PAGE2)[1]), { mcB: null, flt: null, fdvX: null });
  assert.deepEqual(MC.deriveRow(null), { mcB: null, flt: null, fdvX: null });
});

function cgFetch(log, pages, { status = 200 } = {}) {
  return async (u, init) => {
    log.push(u);
    const url = new URL(u);
    assert.equal(url.host, 'api.coingecko.com'); assert.equal(url.pathname, '/api/v3/coins/markets');
    assert.equal(url.searchParams.get('vs_currency'), 'krw'); assert.equal(url.searchParams.get('order'), 'market_cap_desc'); assert.equal(url.searchParams.get('per_page'), '250');
    if (status !== 200) return { ok: false, status, json: async () => ({ status: { error_code: status } }) };
    return { ok: true, status: 200, json: async () => pages[+url.searchParams.get('page')] ?? [] };
  };
}
const fresh = () => { mem.clear(); MC._resetMcap(); _resetCg(); };

test('📊 시총 받기: 4쪽을 20초씩 띄워 (CoinGecko 공용 문 하나) · 켠 직후 60초 쉼 · 6시간에 한 번 · 빗썸 목록을 모르면 안 받음 · 폰에 짧게 저장', async () => {
  fresh();
  const log = [], f = cgFetch(log, { 1: PAGE1, 2: PAGE2 }), T = NOW;
  assert.equal((await MC.mcapTick({ now: T, fetchImpl: f, keep: null })).why, 'nokeep'); assert.equal(log.length, 0);
  cgHold(T - 30e3); // 앱을 30초 전에 켬 → 30초 더 쉼 (회의 자료 먼저 · 한꺼번에 안 몰림)
  assert.equal((await MC.mcapTick({ now: T, fetchImpl: f, keep: KEEP })).why, 'cg', '켠 직후 60초');
  _resetCg();
  const a = await MC.mcapTick({ now: T, fetchImpl: f, keep: KEEP });
  assert.deepEqual([a.did, a.page, a.n], [true, 1, 3]); assert.equal(log.length, 1);
  assert.equal(CGQ.gapMs, 20e3);
  assert.equal((await MC.mcapTick({ now: T + 16e3, fetchImpl: f, keep: KEEP })).why, 'gap', '20초 안 됨');
  assert.equal((await MC.mcapTick({ now: T + 21e3, fetchImpl: f, keep: () => KEEP })).page, 2, '함수로 줘도 됨');
  // 영민(community.js)이 방금 CoinGecko 를 불렀으면 기다림
  cgGate.last = T + 40e3;
  assert.equal((await MC.mcapTick({ now: T + 55e3, fetchImpl: f, keep: KEEP })).why, 'gap');
  assert.equal((await MC.mcapTick({ now: T + 61e3, fetchImpl: f, keep: KEEP })).page, 3);
  assert.equal((await MC.mcapTick({ now: T + 82e3, fetchImpl: f, keep: [...KEEP] })).page, 4, '배열도 됨');
  assert.equal((await MC.mcapTick({ now: T + 103e3, fetchImpl: f, keep: KEEP })).why, 'fresh');
  assert.equal(log.length, 4); assert.deepEqual(log.map(u => new URL(u).searchParams.get('page')), ['1', '2', '3', '4']);
  assert.ok(cgGate.last >= T + 82e3, '시총 요청도 공용 간격에 남김'); assert.equal(cgGate.who, 'mcap');
  assert.equal((await MC.mcapTick({ now: T + 5.9 * 3600e3, fetchImpl: f, keep: KEEP })).why, 'fresh');
  assert.equal((await MC.mcapTick({ now: T + 6 * 3600e3 + 1, fetchImpl: f, keep: KEEP })).page, 1, '6시간 지나면 1쪽부터 다시');
  // 폰 저장: 빗썸 기호만 · 짧게
  const raw = mem.get('pt.mcap'); assert.ok(raw && raw.length < 2000, String(raw?.length));
  assert.doesNotMatch(raw, /ZZZ|image|ath_date|last_updated/);
  // 메모리를 비워도 폰 저장에서 다시 읽음
  MC._resetMcap();
  assert.equal(MC.mcapOf('KRW-BTC', 'Bitcoin', T + 7 * 3600e3).mcB, 27700000);
  assert.ok(SKIP.has('mcap'), '백업엔 안 넣음 (다시 받으면 됨)');
});

test('📊 시총 실패: 오류 응답·네트워크 오류 → 못 받음 + 10분 쉼 · 429 → 30분 쉼 + 영민도 2분 쉼 · 다음에 받으면 지움', async () => {
  fresh();
  const log = [], T = NOW;
  const bad = cgFetch(log, { 1: { status: { error_code: 500 } } });
  const r = await MC.mcapTick({ now: T, fetchImpl: bad, keep: KEEP });
  assert.ok(r.err); assert.equal(MC.mcapStatus(T).fail.page, 1);
  assert.equal(NN.fetchLine('cap', {}, T), '못 받음');
  assert.equal((await MC.mcapTick({ now: T + 5 * 60e3, fetchImpl: bad, keep: KEEP })).why, 'wait');
  const ok = cgFetch(log, { 1: PAGE1 });
  assert.equal((await MC.mcapTick({ now: T + 11 * 60e3, fetchImpl: ok, keep: KEEP })).n, 3);
  assert.equal(MC.mcapStatus(T + 11 * 60e3).fail, null);
  assert.match(NN.fetchLine('cap', {}, T + 12 * 60e3), /^코인 3개 · 1분 전$/);
  fresh();
  const lim = cgFetch(log, {}, { status: 429 });
  await MC.mcapTick({ now: T, fetchImpl: lim, keep: KEEP });
  assert.ok(cgGate.until >= T + 2 * 60e3); assert.equal(cgGate.hits, 1);
  assert.equal((await MC.mcapTick({ now: T + 20 * 60e3, fetchImpl: ok, keep: KEEP })).why, 'wait', '30분 쉼');
  // 429 는 공용 문 전체가 쉼: 두 배씩 (2 → 4 → 8 → 16 → 30분까지) · Retry-After 가 더 길면 그만큼 · 성공하면 처음부터
  _resetCg();
  for (const [i, m] of [[1, 2], [2, 4], [3, 8], [4, 16], [5, 30], [6, 30]]) { cgSaw(429, T); assert.equal(cgGate.hits, i); assert.equal(cgGate.until, T + m * 60e3, `${i}번째`); }
  _resetCg(); cgSaw(429, T, '600'); assert.equal(cgGate.until, T + 10 * 60e3, 'Retry-After 600초');
  cgSaw(200, T + 11 * 60e3); assert.equal(cgGate.hits, 0);
  _resetCg(); cgGate.until = T + 5 * 3600e3; // 폰 시계가 뒤로 감 → 옛 쉼이 몇 시간 막지 않음
  MC._resetMcap(); mem.clear();
  assert.equal((await MC.mcapTick({ now: T, fetchImpl: ok, keep: KEEP })).n, 3);
  fresh();
  const net = async () => { throw new TypeError('Failed to fetch'); };
  assert.ok((await MC.mcapTick({ now: T, fetchImpl: net, keep: KEEP })).err);
  assert.equal(MC.mcapOf('KRW-BTC', '', T), null, '못 받으면 null');
  // 받는 중엔 또 안 보냄
  fresh();
  const rel = [], slow = async (u, i) => { await new Promise(res => rel.push(res)); return ok(u, i); };
  const p1 = MC.mcapTick({ now: T, fetchImpl: slow, keep: KEEP });
  assert.equal((await MC.mcapTick({ now: T + 60e3, fetchImpl: slow, keep: KEEP })).why, 'busy');
  for (let i = 0; i < 20 && !rel.length; i++) await new Promise(r => setTimeout(r, 0));
  rel.forEach(r => r()); assert.equal((await p1).n, 3);
});

test('📊 시총 시계 되돌림: 폰 시계가 앞서 있을 때 실패·받은 시각이 남아도 시계를 바로잡으면 며칠 막히지 않음 (쉼 · 받은 쪽 둘 다)', async () => {
  fresh();
  const log = [], T = NOW, AHEAD = 3 * 86400e3, ok = cgFetch(log, { 1: PAGE1, 2: PAGE2 });
  const bad = cgFetch(log, { 1: { status: { error_code: 500 } } });
  assert.ok((await MC.mcapTick({ now: T + AHEAD, fetchImpl: bad, keep: KEEP })).err, '3일 앞선 시계로 실패 → 쉼이 3일 뒤로 저장됨');
  _resetCg();
  const r = await MC.mcapTick({ now: T, fetchImpl: ok, keep: KEEP });
  assert.equal(r.did, true, `시계를 바로잡은 뒤 바로 다시 받음: ${JSON.stringify(r)}`); assert.equal(r.page, 1);
  // 받은 시각이 미래(앞선 시계)인 쪽 → 오래된 것으로 보고 다시 받음 · 1분 안 차이는 그대로 (막 받은 것)
  fresh();
  for (let p = 1; p <= MC.MCAP.pages; p++) { _resetCg(); assert.equal((await MC.mcapTick({ now: T + AHEAD + p * 21e3, fetchImpl: ok, keep: KEEP })).page, p); }
  _resetCg();
  assert.equal(MC.duePage(undefined, T), 1, '미래 시각 쪽은 다시 받을 쪽');
  const st0 = { pg: { 1: { at: T + 30e3 }, 2: { at: T }, 3: { at: T }, 4: { at: T } } };
  assert.equal(MC.duePage(st0, T), 0, '30초 앞(시계 오차)은 그대로 신선');
  assert.equal((await MC.mcapTick({ now: T, fetchImpl: ok, keep: KEEP })).page, 1);
  // 진짜 쉼(30분 안)은 그대로 지킴
  fresh();
  await MC.mcapTick({ now: T, fetchImpl: bad, keep: KEEP }); _resetCg();
  assert.equal((await MC.mcapTick({ now: T + 5 * 60e3, fetchImpl: ok, keep: KEEP })).why, 'wait', '10분 쉼은 그대로');
});

test('📊 시총 기호 겹침: 영문 이름 같은 것 → 없으면 시총 큰 것 · 겹친 수 표시 · 같은 코인이 두 쪽에 있으면 새 것 하나 · 48시간 지나면 안 씀', async () => {
  fresh();
  const log = [], f = cgFetch(log, { 1: PAGE1, 2: PAGE2 }), T = NOW;
  await MC.mcapTick({ now: T, fetchImpl: f, keep: KEEP }); await MC.mcapTick({ now: T + 21e3, fetchImpl: f, keep: KEEP });
  const big = MC.mcapOf('KRW-ONE', '', T + 20e3), named = MC.mcapOf('ONE', 'Harmony', T + 20e3);
  assert.equal(big.mcB, 10000); assert.equal(big.amb, 2, '시총 큰 BigONE');
  assert.equal(named.mcB, 3000); assert.equal(named.amb, 2, '영문 이름이 같은 Harmony');
  assert.equal(MC.mcapOf('ONE', 'Something Else', T + 20e3).mcB, 10000);
  assert.equal(MC.mcapOf('KRW-BTC', 'Bitcoin', T + 20e3).amb, 0);
  assert.equal(MC.mcapOf('KRW-TNY', '', T + 20e3), null, '숫자가 다 없으면 null');
  assert.equal(MC.mcapOf('KRW-NOPE', '', T + 20e3), null);
  assert.equal(MC.mcapStatus(T + 20e3).amb, 1);
  // BTC 가 2쪽에도 (순위가 바뀐 뒤 받은 쪽): 겹침 아님 · 새 값
  const moved = cgFetch(log, { 3: [cgRow({ id: 'bitcoin', symbol: 'btc', name: 'Bitcoin', market_cap: 2.8e15, circulating_supply: 19800000, total_supply: 21000000, max_supply: 21000000, fully_diluted_valuation: 2.97e15 })] });
  await MC.mcapTick({ now: T + 42e3, fetchImpl: moved, keep: KEEP }); // (2쪽 뒤 20초 · 공용 문)
  const btc = MC.mcapOf('KRW-BTC', 'Bitcoin', T + 43e3);
  assert.equal(btc.amb, 0); assert.equal(btc.mcB, 28000000);
  assert.equal(MC.mcapOf('KRW-BTC', '', T + 49 * 3600e3), null, '48시간 넘은 자료는 안 씀');
});

// ── ⑤ 숫자표 · 점수판 기록 · 검사관 · 토론 ────────────────────────────────────
function newPick() {
  const t0 = Date.parse('2026-12-20T00:00:00Z');
  const raw = Array.from({ length: 200 }, (_, i) => { const p = 1000 * (1 + 0.01 * Math.sin(i / 6)); return { candle_date_time_kst: kst(t0 + i * 300e3), opening_price: p * 0.999, high_price: p * 1.003, low_price: p * 0.997, trade_price: p, candle_acc_trade_volume: 100 + (i % 7) * 10, candle_acc_trade_price: p * 100 }; });
  return { market: 'KRW-ONE', name: '하모니', en: 'Harmony', vf: TA.volFeatures(TA.normCandles(raw)), d5: B.parseD5(oiFx(NOW), tkFx(NOW), lsFx(NOW), NOW), mc: MC.deriveRow(MC.parseMarkets([PAGE1[2]])[0]) };
}

test('📊 숫자표 연결: 새 키 11개 · 묶음(차트·거래·시장)·rk 겹침 없음 · 진짜 함수로 만든 후보에서 다 읽힘 · 기록 줄로 돌아옴', () => {
  const rks = N.CATALOG.map(d => d.rk).filter(Boolean);
  assert.equal(new Set(rks).size, rks.length);
  const G = { vpUp: 'chart', vpGap: 'chart', mfi: 'flow', obvS: 'flow', oi5: 'market', oi30: 'market', tk5: 'market', ls5: 'market', mcapB: 'market', floatPct: 'market', fdvX: 'market' };
  for (const k of NEWK) { assert.ok(N.CAT[k], k); assert.equal(N.CAT[k].grp, G[k], k); assert.ok(N.CAT[k].rk, k); assert.ok(N.CAT[k].ko, k); }
  assert.deepEqual(NEWK.map(k => N.CAT[k].rk), ['vpu', 'vpg', 'mfi', 'obv', 'o5', 'o30', 'tk5', 'ls5', 'mcb', 'flt', 'fdx']);
  assert.deepEqual([...NN.NEW.vp, ...NN.NEW.fut, ...NN.NEW.cap], NEWK);
  const p = newPick(), t = N.numTable(p, {});
  for (const k of NEWK) assert.ok(Number.isFinite(t[k]), `${k}: ${t[k]}`);
  assert.equal(t.vpUp, p.vf.vpUp); assert.equal(t.oi30, 2); assert.equal(t.tk5, 1.08); assert.equal(t.ls5, 1.91); assert.equal(t.mcapB, 3000); assert.equal(t.floatPct, 100); assert.equal(t.fdvX, 1);
  // 점수판 기록: 없는 칸만 더함 → 기록 줄 → 같은 숫자
  const rk = N.numRk(p, {}, { r15: 1 });
  for (const k of NEWK) assert.ok(N.CAT[k].rk in rk, k);
  const back = N.rowNums({ src: 'TEAM', rk: { r15: 1, ...rk } });
  for (const k of NEWK) assert.equal(back[k], t[k], k);
  // 프롬프트 줄 (🗣 숫자 토론): 한글 이름 · 단위
  assert.match(N.numText(t, { keys: ['vpUp', 'mcapB'] }), /vpUp \(위쪽 매물대 .*%\): \d/);
  assert.match(N.numText(t, { keys: ['mcapB'] }), /mcapB \(시가총액, 억원\): 3000/);
  // 검산 (🗣): 새 키로도 됨
  assert.equal(N.verifyClaim({ metric: 'oi30', op: '>=', thr: 1.5 }, t).ok, 'ok');
  assert.equal(N.verifyClaim({ metric: 'fdvX', op: '>=', thr: 3 }, t).ok, 'wrong');
});

test('📊 숫자표 실패: 자료 없음·망가진 자료·이상한 값 → null (멈추지 않음) · 숫자 아닌 값은 안 남김', () => {
  const t0 = N.numTable({ market: 'KRW-A' }, {});
  for (const k of NEWK) assert.equal(t0[k], null, k);
  const bad = { vf: { vpUp: 'abc', vpGap: true, mfi: NaN, obvS: Infinity }, d5: { oi5: null, oi30: undefined, tk5: '', ls5: {} }, mc: { mcB: [], flt: () => 1, fdvX: '1e400' } };
  const t = N.numTable(bad, {});
  for (const k of NEWK) assert.equal(t[k], null, k);
  const trap = { get vf() { throw new Error('boom'); }, get d5() { throw new Error('boom'); }, get mc() { throw new Error('boom'); } };
  const t2 = N.numTable(trap, {});
  for (const k of NEWK) assert.equal(t2[k], null, k);
  assert.deepEqual(N.numRk(bad, {}, {}), Object.fromEntries(Object.entries(N.numRk(bad, {}, {})).filter(([k]) => !NEWK.map(x => N.CAT[x].rk).includes(k))));
});

test('📊 검사관: 새 숫자도 쪽(사기·안 사기)마다 이상·이하 주인이 정확히 한 명 (🔍 규칙이 생기면 자동으로)', () => {
  for (const k of NEWK) for (const side of ['pro', 'con']) for (const op of ['>=', '<=']) {
    const own = INSPECTORS.filter(x => x.side === side && (op === '>=' ? x.hi : x.lo).includes(k));
    assert.equal(own.length, 1, `${k} ${side} ${op}`);
    assert.equal(ownerOf({ id: 'x', metric: k, op, thr: 0, side }), own[0].id);
  }
  assert.equal(ownerOf({ id: 'x', metric: 'mfi', op: '>=', side: 'pro' }), 'go');
  assert.equal(ownerOf({ id: 'x', metric: 'vpGap', op: '<=', side: 'con' }), 'top');
  assert.equal(ownerOf({ id: 'x', metric: 'oi5', op: '>=', side: 'con' }), 'top');
  assert.equal(ownerOf({ id: 'x', metric: 'fdvX', op: '>=', side: 'con' }), 'fake');
});

// ── ⑥ 회의 후보에 붙음 (가짜 빗썸·바이낸스·CoinGecko) ─────────────────────────
function fakeApi(now, { slow = false } = {}) {
  const P = { 'KRW-BTC': 140000000, 'KRW-ONE': 30, 'KRW-ETH': 5000000 };
  const candles = (m, unit, count, to = '') => {
    const base = P[m] || 100, end = to ? Date.parse(String(to).replace(' ', 'T').slice(0, 19) + '+09:00') - unit * 60e3 : now, out = [];
    const step = unit === 'day' ? 86400e3 : unit * 60e3;
    for (let i = count - 1; i >= 0; i--) {
      const t = end - i * step, k = Math.round(t / step), p = base * (1 + 0.004 * Math.sin(k / 3) + 0.00001 * (k % 1000));
      out.push({ market: m, candle_date_time_kst: kst(t), opening_price: p * 0.999, high_price: p * 1.004, low_price: p * 0.996, trade_price: p, candle_acc_trade_volume: 10 + (k % 5), candle_acc_trade_price: (10 + (k % 5)) * p });
    }
    return out;
  };
  const tick = v => (slow ? new Promise(r => setTimeout(() => r(v), 1)) : Promise.resolve(v));
  return {
    markets: () => tick(Object.keys(P).map(m => ({ market: m, korean_name: m.slice(4), english_name: m === 'KRW-ONE' ? 'Harmony' : m === 'KRW-BTC' ? 'Bitcoin' : 'Ethereum' }))),
    warnings: () => tick([]),
    ticker: ms => tick([].concat(ms).flatMap(s => String(s).split(',')).map(m => ({ market: m, trade_price: P[m], signed_change_rate: 0.012, acc_trade_price_24h: 5e10, trade_timestamp: now }))),
    orderbook: ms => tick([].concat(ms).map(m => ({ market: m, orderbook_units: Array.from({ length: 10 }, (_, i) => ({ ask_price: P[m] * (1 + 0.0004 * (i + 1)), bid_price: P[m] * (1 - 0.0004 * (i + 1)), ask_size: 10, bid_size: 10 })) }))),
    candles: (m, unit, count, to) => tick(candles(m, unit, count, to)),
  };
}
function netFetch(log, now) {
  return async u => {
    log.push(u);
    const url = new URL(u), k = url.pathname.split('/').pop(), sym = url.searchParams.get('symbol') || '';
    const J = b => ({ ok: true, status: 200, json: async () => b });
    if (url.host === 'api.binance.com') return J({ symbol: sym, lastPrice: '95000', priceChangePercent: '1.2' });
    if (url.host === 'fapi.binance.com') {
      if (k === 'premiumIndex') return J({ symbol: sym, lastFundingRate: '0.0001', markPrice: '95000' });
      const p = url.searchParams.get('period');
      if (k === 'openInterestHist') return J(p === '5m' ? oiFx(now) : Array.from({ length: 25 }, (_, i) => ({ sumOpenInterestValue: String(1e9 + i * 1e6), timestamp: now - (24 - i) * 3600e3 })));
      if (k === 'takerlongshortRatio') return J(tkFx(now));
      if (k === 'globalLongShortAccountRatio') return J(lsFx(now));
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };
}

test('📊 회의 후보 (snapshot · 스캘핑): 매물대·MFI·OBV · 선물 5분 · 시총이 붙고 숫자표에 다 들어감 · 선물 5분은 후보만 · 헌재 점수 그대로', async () => {
  fresh(); B._resetD5();
  const { snapshot } = await import('../../app/js/market.js');
  const now = Date.now(), log = [], real = globalThis.fetch;
  globalThis.fetch = netFetch(log, now);
  try {
    await MC.mcapTick({ now, fetchImpl: cgFetch([], { 1: PAGE1 }), keep: new Set(['BTC', 'ONE', 'ETH']) });
    const cfg = { ...DEFAULT_SETTINGS, style: 'scalp', favorites: ['ONE'], coinMode: 'auto', candidates: 2, analog: false, squeeze: false };
    const snap = await snapshot(fakeApi(now, { slow: true }), cfg, () => {}, { hourValue: null });
    assert.ok(snap.picks.length >= 1);
    const one = snap.picks.find(p => p.market === 'KRW-ONE');
    assert.ok(one, snap.picks.map(p => p.market).join(','));
    assert.ok(one.vf && Number.isFinite(one.vf.vpUp) && Number.isFinite(one.vf.mfi) && Number.isFinite(one.vf.obvS), JSON.stringify(one.vf));
    assert.equal(one.d5?.oi30, 2, JSON.stringify(one.d5));
    assert.equal(one.mc?.mcB, 3000); assert.equal(one.mc?.amb, 0);
    assert.ok(!('c5' in one), '5분봉 배열은 그대로 지움');
    const t = N.numTable(one, {});
    for (const k of NEWK) assert.ok(Number.isFinite(t[k]), `${k}: ${t[k]}`);
    // 5분 선물 요청은 후보 코인만 (BTC·ETH 는 1시간 자료만)
    const five = log.filter(u => /period=5m/.test(u)).map(u => new URL(u).searchParams.get('symbol'));
    assert.deepEqual([...new Set(five)].sort(), snap.picks.map(p => `${p.market.slice(4)}USDT`).sort());
    // 헌재 점수 그대로
    assert.deepEqual(leviItem(one), leviItem({ ...one, d5: undefined }));
    // ⚙ 끔: 5분 선물 요청 없음 · 시총 null
    log.length = 0; B._resetD5();
    const off = await snapshot(fakeApi(now), { ...cfg, fut5: false, mcap: false }, () => {}, { hourValue: null });
    assert.equal(log.filter(u => /period=5m/.test(u)).length, 0);
    for (const p of off.picks) { assert.equal(p.d5, null); assert.equal(p.mc, null); assert.ok(p.vf); }
  } finally { globalThis.fetch = real; }
});

test('📊 회의 후보: 선물·CoinGecko 가 다 실패해도 회의 후보는 그대로 (숫자만 null)', async () => {
  fresh(); B._resetD5();
  const { snapshot } = await import('../../app/js/market.js');
  const now = Date.now(), real = globalThis.fetch;
  globalThis.fetch = async u => { if (/fapi\.binance\.com\/futures\/data/.test(u)) throw new TypeError('Failed to fetch'); return netFetch([], now)(u); };
  try {
    const cfg = { ...DEFAULT_SETTINGS, style: 'scalp', favorites: ['ONE'], coinMode: 'auto', candidates: 2, analog: false, squeeze: false };
    const snap = await snapshot(fakeApi(now, { slow: true }), cfg, () => {}, { hourValue: null });
    assert.ok(snap.picks.length >= 1);
    for (const p of snap.picks) { assert.equal(p.d5, null); assert.equal(p.mc, null); assert.ok(p.sf && p.ticker); }
    const t = N.numTable(snap.picks[0], {});
    for (const k of ['oi5', 'oi30', 'tk5', 'ls5', 'mcapB', 'floatPct', 'fdvX']) assert.equal(t[k], null, k);
    assert.ok(Number.isFinite(t.r15), '예전 숫자는 그대로');
  } finally { globalThis.fetch = real; }
});

// ── ⑦ 📸 한 장 요약 · 📋 직무표 · 카드 ──────────────────────────────────────────
test('📊 한 장 요약 줄 · 직무표 장치(민재·헌재·영민) · 카드: 최근 점수판 채워진 칸 · 받은 때 · ⚙ 끔 · 깨진 값 없음', () => {
  fresh(); B._resetD5();
  const cfg = { ...DEFAULT_SETTINGS };
  const row = rk => ({ at: '2026-12-20T02:00:00.000Z', src: 'TEAM', market: 'KRW-ONE', name: '하모니', total: 1, need: 0.5, rk });
  const p = newPick(), full = N.numRk(p, {}, {});
  const list = [{ ...row({}), at: '2026-12-20T01:00:00.000Z' }, row(full), { ...row({ vpu: 12, mfi: 55 }), market: 'KRW-B', name: 'B' }, { src: 'TARO', at: '2026-12-20T02:00:00.000Z' }];
  assert.equal(NN.lastBoard(list).length, 2);
  assert.deepEqual(NN.filled(NN.lastBoard(list), 'vp'), { have: 6, all: 8 });
  assert.deepEqual(NN.filled(NN.lastBoard(list), 'cap'), { have: 3, all: 6 });
  const k = NN.newNumsKit(cfg, list, NOW);
  assert.equal(k[0], '기록만'); assert.match(k[1], /매물대·MFI·OBV 6\/8 · 선물 5분 4\/8 · 시총 3\/6/); assert.match(k[1], /선물 아직 안 받음 · 시총 아직 안 받음/);
  assert.deepEqual(NN.newNumsDev('vp', cfg, list, NOW), ['기록만', '최근 점수판 6/8칸']);
  assert.deepEqual(NN.newNumsDev('fut', { ...cfg, fut5: false }, list, NOW), ['⚙ 끔', '']);
  assert.deepEqual(NN.newNumsDev('cap', cfg, [], NOW), ['기록만', '점수판 기록 전 · 아직 안 받음']);
  B.d5Info.fail = NOW - 60e3;
  assert.deepEqual(NN.newNumsDev('fut', cfg, list, NOW)[0], '못 받음');
  B.d5Info.ok = NOW - 30e3;
  assert.match(NN.newNumsDev('fut', cfg, list, NOW)[1], /받음 1분 전$/);
  // 📸 한 장 요약 줄 · 📋 직무표 (기록 0 앱에서도 깨진 값 없음)
  const kit = kitRows(cfg, { today: '2026-12-20' }).find(r => r[3] === 'newnums');
  assert.ok(kit && kit[0].startsWith('📊 새 숫자') && kit[1] !== '—', JSON.stringify(kit));
  const jobs = jobRows(cfg, { today: '2026-12-20' }, NOW), dev = (who, id) => jobs.find(r => r.key === who).devices.find(d => d.id === id);
  for (const [who, id] of [['TARO', 'vpflow'], ['LEVI', 'fut5'], ['VIBE', 'mcap']]) { const d = dev(who, id); assert.ok(d && d.state !== '—' && /📊/.test(d.label), `${who} ${id} ${JSON.stringify(d)}`); }
  assert.equal(jobRows({ ...cfg, mcap: false }, { today: '2026-12-20' }, NOW).find(r => r.key === 'VIBE').devices.find(d => d.id === 'mcap').state, '⚙ 끔');
  // 카드
  const html = NN.newNumsCard(cfg, list, NOW);
  assert.match(html, /하모니/); assert.match(html, /시총 3,000억/); assert.match(html, /선물 OI 5분 \+0\.99%/); assert.doesNotMatch(html, /undefined|NaN|null/);
  assert.match(NN.newNumsCard(cfg, [], NOW), /아직 점수판 기록이 없어요/);
  assert.match(NN.newNumsCard({ ...cfg, fut5: false, mcap: false }, list, NOW), /⚙ 끔/);
});

test('📊 설정·화면: 기본 켬 · ⚙ 폼에 두 칸 · 카드 자리 · 새 파일은 오프라인 목록에', async () => {
  const { readFileSync } = await import('node:fs');
  const read = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');
  assert.equal(DEFAULT_SETTINGS.fut5, true); assert.equal(DEFAULT_SETTINGS.mcap, true);
  const html = read('index.html'), main = read('js/main.js'), sw = read('sw.js');
  assert.match(html, /<select name="fut5">/); assert.match(html, /<select name="mcap">/); assert.match(html, /id="nums2card"/);
  assert.match(main, /f\.elements\.fut5\.value = String\(c\.fut5 !== false\)/); assert.match(main, /c\.mcap = f\.elements\.mcap\.value !== 'false'/);
  assert.match(main, /renderNums2\(\)/);
  for (const f of ['js/mcap.js', 'js/newnums.js']) assert.ok(sw.includes(`'${f}'`), f);
  // 새 주소 없음: 이미 쓰던 주소만
  const src = read('js/mcap.js') + read('js/bithumb.js') + read('js/newnums.js');
  const hosts = new Set([...src.matchAll(/https:\/\/([a-z0-9.-]+)/g)].map(m => m[1]));
  for (const h of hosts) assert.ok(['api.bithumb.com', 'api.binance.com', 'fapi.binance.com', 'api.coingecko.com'].includes(h) || /sslip\.io|^\$/.test(h), h);
});
