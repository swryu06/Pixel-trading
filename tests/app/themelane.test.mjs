// 🧩 테마 동반 상승: CoinGecko 분류 응답 읽기 · 빗썸 상장만 · 20초 간격·하루 TTL·실패 1시간 · 1분 시세 신호(앞선 코인·중앙값·덜 오른 코인·쿨다운·1시간 상한)
//  · 채점은 ⚡ 빠른 돌파와 같음 · 관문(묶음·날짜·t 기준·앞뒤·안 자른 값·2번 연속·되돌리기·버전) · 증명되면 회의만 (직접 안 삼) · 카드·설정·배선
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const J = await import('../../app/js/journal.js');
const T = await import('../../app/js/themelane.js');
const { cgFree, cgWhy, cgLastAt, _resetCg, cgSaw, cgGate, trending, _reset: resetCommunity } = await import('../../app/js/community.js');
const { scoreFast } = await import('../../app/js/fastlane.js');
const { scalpPlan, atrPctOf } = await import('../../app/js/sim.js');
const { bars5 } = await import('../../app/js/newswatch.js');
const { barStart } = await import('../../app/js/upgate.js');
const { normCandles } = await import('../../app/js/ta.js');
const { tCrit, kstDay } = await import('../../app/js/inspect.js');
const { roundTripPct } = await import('../../app/js/risk.js');
const { methods: watchMethods } = await import('../../app/js/engine-watch.js');
const { riskCrit: RC } = await import('../../app/js/famcrit.js'); // 📋 v176 실전으로 가는 증명은 전체 기준 (K 기본 = 전부)
const read = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');
const { THEME, THEMES } = T;
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const reset = () => { for (const k of ['themeMap', 'themeLog', 'themeSt', 'journal', 'upGate', 'autRules']) mem.delete('pt.' + k); _resetCg(); };

// ── CoinGecko /coins/markets?vs_currency=krw&category=… 실제 모양 (필드 그대로 · 기호 소문자)
const cgCoin = (id, symbol, name, rank, px = 1000) => ({ id, symbol, name, image: `https://coin-images.coingecko.com/coins/images/1/large/${id}.png`, current_price: px, market_cap: 1e12 / (rank || 1e3), market_cap_rank: rank, fully_diluted_valuation: null, total_volume: 1e10, high_24h: px * 1.02, low_24h: px * 0.98, price_change_24h: 5, price_change_percentage_24h: 0.5, market_cap_change_24h: 1e9, market_cap_change_percentage_24h: 0.4, circulating_supply: 1e9, total_supply: 1e9, max_supply: null, ath: px * 3, ath_change_percentage: -60, ath_date: '2024-03-14T07:10:36.635Z', atl: 1, atl_change_percentage: 1e5, atl_date: '2015-10-20T00:00:00.000Z', roi: null, last_updated: '2026-12-20T03:00:00.000Z' });
const CAT_L1 = [cgCoin('ethereum', 'eth', 'Ethereum', 2, 5.2e6), cgCoin('tether', 'usdt', 'Tether', 3, 1450), cgCoin('solana', 'sol', 'Solana', 5, 3e5), cgCoin('universe-island', 'xyz', 'Universe Island', 2500, 3),
  cgCoin('zzz-chain', 'zzz', 'Zzz Chain', 300, 10), cgCoin('cardano', 'ada', 'Cardano', null, 900), cgCoin('weird', 'a b', 'Weird', 9, 1), cgCoin('solana', 'sol', 'Solana', 5, 3e5)];
const LISTED = new Map([['ETH', 'Ethereum'], ['SOL', 'Solana'], ['USDT', 'Tether'], ['XYZ', 'Xyz Protocol'], ['ADA', 'Cardano'], ['BTC', 'Bitcoin']]);

test('🧩 분류 응답 읽기: 배열만 · 기호 대문자 · 이상한 기호 뺌 · 순위 없으면 맨 뒤 · 오류 모양은 null', () => {
  const rows = T.parseCat(CAT_L1);
  assert.ok(rows.every(r => /^[A-Z0-9]+$/.test(r.sym)));
  assert.equal(rows.find(r => r.sym === 'ADA').rank, 1e9);
  assert.equal(rows.some(r => r.sym === 'A B'), false);
  for (const bad of [null, undefined, { status: { error_code: 429, error_message: "You've exceeded the Rate Limit" } }, { error: 'category not found' }, 'x']) assert.equal(T.parseCat(bad), null, JSON.stringify(bad));
  assert.deepEqual(T.parseCat([]), []);
});

test('🧩 빗썸 원화 상장만 · 스테이블 뺌 · 같은 기호 다른 코인(이름이 전혀 다름) 뺌 · 중복 한 번 · 시총 순 · 최대 개수', () => {
  assert.deepEqual(T.themeSyms(T.parseCat(CAT_L1), LISTED), ['ETH', 'SOL', 'ADA']);
  assert.equal(T.nameOk('Render', 'Render Token', 'RENDER'), true);
  assert.equal(T.nameOk('XRP', 'XRP', 'XRP'), true);
  assert.equal(T.nameOk('Toncoin', 'TON', 'TON'), true, '기호가 이름');
  assert.equal(T.nameOk('Universe Island', 'Xyz Protocol', 'XYZ'), false);
  assert.equal(T.nameOk('Anything', '', 'ABC'), true, '빗썸 영어 이름 모르면 통과');
  const many = Array.from({ length: 100 }, (_, i) => ({ sym: `C${i}`, name: '', rank: i }));
  assert.equal(T.themeSyms(many, new Map(many.map(x => [x.sym, '']))).length, THEME.maxSyms);
});

test('🧩 받기: CoinGecko 20초 간격(영민 회의 자료와 같이 씀) · 하루 한 번 · 실패하면 그 테마만 1시간 뒤 · 모양이 다르면 못 받음', async () => {
  reset(); resetCommunity();
  const urls = [];
  let reply = () => ({ ok: true, json: async () => CAT_L1 });
  const fetchImpl = async u => { urls.push(u); return reply(u); };
  const t0 = Date.parse('2026-12-20T03:00:00Z');
  const r1 = await T.themeFetch(LISTED, { fetchImpl, now: t0 });
  assert.deepEqual(r1, { id: 'layer-1', ok: true, n: 3 });
  assert.match(urls[0], /^https:\/\/api\.coingecko\.com\/api\/v3\/coins\/markets\?vs_currency=krw&category=layer-1&order=market_cap_desc&per_page=250&page=1&sparkline=false$/);
  assert.deepEqual(T.themeMap().t['layer-1'], { at: t0, s: ['ETH', 'SOL', 'ADA'] });
  assert.equal(await T.themeFetch(LISTED, { fetchImpl, now: t0 + 5e3 }), null, '20초 안: 안 부름');
  assert.equal(urls.length, 1);
  const r2 = await T.themeFetch(LISTED, { fetchImpl, now: t0 + 21e3 });
  assert.equal(r2.id, 'layer-2'); assert.equal(urls.length, 2);
  // 실패 (무료 한도) → 그 테마만 1시간 쉼 · 카드 '못 받음'
  reply = () => ({ ok: false, status: 429, json: async () => ({}) });
  const r3 = await T.themeFetch(LISTED, { fetchImpl, now: t0 + 42e3 });
  assert.deepEqual(r3, { id: 'artificial-intelligence', ok: false, err: 'HTTP 429' });
  const mi = T.mapInfo(T.themeMap(), t0 + 43e3);
  assert.equal(mi.n, 2); assert.equal(mi.fail, 1); assert.equal(mi.err, 'HTTP 429');
  assert.notEqual(T.themeDueId(T.themeMap(), t0 + 30 * 60e3), 'artificial-intelligence', '1시간 안엔 다른 테마부터');
  // 429 는 CoinGecko 공용 문 전체가 2분 쉼 (📊 시총 · 영민 회의 자료도)
  assert.equal(cgFree(t0 + 63e3), false); assert.equal(cgWhy(t0 + 63e3), 'cg');
  assert.equal(await T.themeFetch(LISTED, { fetchImpl, now: t0 + 63e3 }), null, '쉬는 중엔 안 부름');
  // 모양이 다름 (배열 아님)
  reply = () => ({ ok: true, json: async () => ({ error: 'category not found' }) });
  const r4 = await T.themeFetch(LISTED, { fetchImpl, now: t0 + 42e3 + 2 * 60e3 + 1e3 });
  assert.equal(r4.ok, false); assert.equal(r4.err, '모양이 다름');
  // 나머지 다 받기 → 하루 안엔 받을 것 없음 · 하루 지나면 가장 오래된 것부터
  reply = () => ({ ok: true, json: async () => CAT_L1 });
  let now = t0 + 2 * 3600e3;
  for (let i = 0; i < 20; i++) { now += 21e3; await T.themeFetch(LISTED, { fetchImpl, now }); }
  assert.equal(T.mapInfo(T.themeMap(), now).n, THEMES.length);
  assert.equal(T.mapInfo(T.themeMap(), now).fail, 0, '다시 받으면 실패 표시 지움');
  assert.equal(T.themeDueId(T.themeMap(), now + 3600e3), null);
  assert.equal(T.themeDueId(T.themeMap(), t0 + 24 * 3600e3 + 1), 'layer-1', '하루 지난 가장 오래된 테마');
  // 영민 회의 자료(인기 검색)가 방금 CoinGecko 를 불렀으면 테마는 20초 기다림 (기다리지 않고 건너뜀)
  _resetCg(); resetCommunity();
  await trending(async () => ({ ok: true, json: async () => ({ coins: [] }) }));
  assert.ok(cgLastAt() > 0);
  assert.equal(cgFree(Date.now()), false);
  const n0 = urls.length;
  mem.delete('pt.themeMap');
  assert.equal(await T.themeFetch(LISTED, { fetchImpl, now: Date.now() }), null);
  assert.equal(urls.length, n0);
  // 429 뒤엔 영민 회의 자료도 안 부름 (누가 받든 모두 쉼 · 모름 = 0점) · 회의 자료는 간격을 안 기다림 (회의를 늦추지 않음)
  _resetCg(); resetCommunity(); cgSaw(429, Date.now());
  let calls = 0; const cg = async () => { calls++; return { ok: true, status: 200, json: async () => ({ coins: [] }) }; };
  await assert.rejects(trending(cg), /쉼/); assert.equal(calls, 0);
  _resetCg(); resetCommunity(); cgGate.last = Date.now();
  await trending(cg); assert.equal(calls, 1, '배경 요청 20초 안이어도 회의 자료는 바로');
  // 공용 문은 하나: 📊 시총 · 🧩 테마가 같은 cgGate 를 씀 (따로 간격 장치 없음) · 엔진을 켜면 60초 배경 요청 쉼
  assert.match(read('js/mcap.js'), /import \{ cgWhy, cgTake, cgSaw \} from '\.\/community\.js'/); assert.doesNotMatch(read('js/mcap.js'), /gapMs/);
  assert.match(read('js/themelane.js'), /cgJSON\(`\/coins\/markets\?vs_currency=krw&category=.*'theme'\)/);
  assert.match(read('js/engine.js'), /start\(\) \{\n\s+if \(this\.timer\) return;\n\s+try \{ cgHold\(\); \}/);
  assert.equal((read('js/community.js').match(/let cgLast|cgGate = \{/g) || []).length, 1, '간격 장치 하나');
});

// ── 1분 전체 시세 (16번 · 1분 간격 · 마지막 = 10초 전) · r: { m: 15분 등락 % }
const NOW = Date.parse('2026-12-20T03:30:10Z');
function polls(r, n = 16, now = NOW) {
  const h = [];
  for (let k = n - 1; k >= 0; k--) {
    const at = now - 10e3 - k * 60e3, f = (n - 1 - k) / (n - 1), px = {};
    for (const [m, x] of Object.entries(r)) px[m] = +(100 * (1 + (x / 100) * f)).toFixed(6);
    h.push({ at, acc: {}, px });
  }
  return h;
}
const M = s => `KRW-${s}`;
const MAP = (syms = ['AAA', 'BBB', 'CCC', 'DDD', 'EEE'], at = NOW) => ({ t: { 'layer-1': { at, s: syms } }, f: {} });
const HV = { [M('AAA')]: 5e7, [M('BBB')]: 5e7, [M('CCC')]: 5e7, [M('DDD')]: 6e7, [M('EEE')]: 1e6, [M('FFF')]: 9e7 };

test('🧩 신호: 앞선 코인 2개↑(+1.5% · 거래대금) · 중앙값 +0.5%↑ · 상장 4개↑ → 덜 오른 코인(+0.5% 미만 · −2% 아래 아님 · 거래대금 · 보유/유의 아님)', () => {
  const r = { [M('AAA')]: 2, [M('BBB')]: 1.8, [M('CCC')]: 0.6, [M('DDD')]: 0.1, [M('EEE')]: 0.3 };
  const s = T.themeScan(polls(r), MAP(), HV, NOW);
  assert.equal(s.length, 1);
  assert.equal(s[0].th, 'layer-1'); assert.equal(s[0].md, 0.6); assert.equal(s[0].n, 5);
  assert.deepEqual(s[0].ld.map(x => x.m), [M('AAA'), M('BBB')]);
  assert.deepEqual(s[0].lags.map(x => x.m), [M('DDD')], 'EEE 는 거래대금 모자람');
  assert.equal(s[0].lags[0].r, 0.1);
  // 보유(skip) · 많이 빠진 코인 · 스테이블 · 거래대금
  assert.deepEqual(T.themeScan(polls(r), MAP(), HV, NOW, m => m === M('DDD')), [], '덜 오른 코인이 보유면 없음');
  assert.deepEqual(T.themeScan(polls({ ...r, [M('DDD')]: -2.5 }), MAP(), HV, NOW), [], '−2% 아래는 덜 오른 게 아님');
  assert.equal(T.themeScan(polls({ ...r, [M('DDD')]: -1.9 }), MAP(), HV, NOW)[0].lags[0].r, -1.9);
  // 앞선 코인 1개뿐 · 중앙값 모자람 · 상장 3개뿐 · 앞선 코인이 거래대금 모자람
  assert.deepEqual(T.themeScan(polls({ ...r, [M('BBB')]: 1.4 }), MAP(), HV, NOW), []);
  assert.deepEqual(T.themeScan(polls({ ...r, [M('CCC')]: 0.2 }), MAP(), HV, NOW), [], '중앙값 0.3%');
  assert.deepEqual(T.themeScan(polls(r), MAP(['AAA', 'BBB', 'DDD']), HV, NOW), [], '상장 3개');
  assert.deepEqual(T.themeScan(polls(r), MAP(['AAA', 'BBB', 'CCC', 'DDD', 'USDT']), { ...HV, [M('USDT')]: 1e9 }, NOW).length, 1);
  assert.deepEqual(T.themeScan(polls({ ...r, [M('USDT')]: 0 }), MAP(['AAA', 'BBB', 'DDD', 'USDT']), { ...HV, [M('USDT')]: 1e9 }, NOW), [], '스테이블은 테마 코인으로 안 셈');
  assert.deepEqual(T.themeScan(polls(r), MAP(), { ...HV, [M('BBB')]: 1e6 }, NOW), [], '앞선 코인도 거래대금 필요');
  // 시세가 낡음 · 15분이 안 됨 · 거래대금 모름 · 목록 없음
  assert.deepEqual(T.themeScan(polls(r), MAP(), HV, NOW + 120e3), []);
  assert.deepEqual(T.themeScan(polls(r, 12), MAP(), HV, NOW), [], '11분뿐');
  assert.deepEqual(T.themeScan(polls(r), MAP(), null, NOW), []);
  assert.deepEqual(T.themeScan(polls(r), { t: {} }, HV, NOW), []);
  assert.deepEqual(T.themeScan([], MAP(), HV, NOW), []);
});

test('🧩 쿨다운: 테마 30분 · 코인 60분 · 1시간 6건 · 신호마다 2개', () => {
  const lag = s => ({ m: M(s), r: 0.1, v: 5e7, px: 100 });
  const sig = (th, ...ls) => ({ th, md: 0.8, n: 6, ld: [{ m: M('AAA'), r: 2 }, { m: M('BBB'), r: 1.9 }], lags: ls.map(lag) });
  const S1 = [sig('layer-1', 'DDD', 'EEE', 'FFF'), sig('meme-token', 'GGG')];
  assert.deepEqual(T.themePick(S1, [], NOW).map(x => x.lag.m), [M('DDD'), M('EEE'), M('GGG')]);
  assert.deepEqual(T.themePick(S1, [{ at: NOW - 29 * 60e3, th: 'layer-1', m: M('ZZZ') }], NOW).map(x => x.lag.m), [M('GGG')], '테마 30분');
  assert.deepEqual(T.themePick(S1, [{ at: NOW - 31 * 60e3, th: 'layer-1', m: M('ZZZ') }], NOW).map(x => x.lag.m), [M('DDD'), M('EEE'), M('GGG')]);
  assert.deepEqual(T.themePick(S1, [{ at: NOW - 59 * 60e3, th: 'x', m: M('DDD') }], NOW).map(x => x.lag.m), [M('EEE'), M('FFF'), M('GGG')], '코인 60분');
  const five = Array.from({ length: 5 }, (_, i) => ({ at: NOW - (10 + i) * 60e3, th: `t${i}`, m: M(`Q${i}`) }));
  assert.deepEqual(T.themePick(S1, five, NOW).map(x => x.lag.m), [M('DDD')], '1시간 6건');
  assert.deepEqual(T.themePick(S1, [...five, { at: NOW - 3e3, th: 'y', m: M('Q9') }], NOW), []);
});

// 1분봉 (빗썸 원본 모양)
const bar = (ms, o, h, l, c) => ({ candle_date_time_kst: kst(ms), opening_price: o, high_price: h, low_price: l, trade_price: c, candle_acc_trade_volume: 1, candle_acc_trade_price: 1e6 });
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));

test('🧩 채점: ⚡ 빠른 돌파와 같은 재시뮬·실제 비용·👻 보정 · 손절·목표는 들어가기 전 5분봉 ATR 계획 (📰 뉴스 신호와 같음)', () => {
  const cfg = { feePct: 0.04, slippagePct: 0.05 }, rt = roundTripPct(cfg), rtOf = (m, sp) => J.roundTrip(cfg, m, sp);
  const t0 = Math.floor(NOW / 60e3) * 60e3 - 80 * 60e3, at = t0 + 30e3;
  const raw = [...many(75, i => bar(t0 - (75 - i) * 60e3, 1000, 1003, 997, 1000 + (i % 3))), bar(t0, 1000, 1003, 999, 1002), ...many(70, i => bar(t0 + (1 + i) * 60e3, 1002 + i * 0.3, 1004 + i * 0.3, 1001 + i * 0.3, 1003 + i * 0.3))];
  const bars = normCandles(raw), e = { at, m: M('DDD'), px: 1002.5, sp: 0.1, th: 'layer-1' };
  const s = T.scoreTheme(e, bars, rt, rtOf, 0.05);
  const atr = atrPctOf(bars5(bars.filter(b => barStart(b) + 60e3 <= at)), 12), pl = scalpPlan(atr, rt); // 신호 전에 끝난 1분봉만
  const f = scoreFast({ at, m: e.m, px: e.px, sp: e.sp, stopPct: +pl.stopPct.toFixed(2), targetPct: +pl.targetPct.toFixed(2) }, bars, rt, rtOf, 0.05);
  assert.ok(atr > 0);
  assert.deepEqual(s, { net: f.net, xw: f.xw, sl: +pl.stopPct.toFixed(2) });
  // 신호가 든 1분봉(t0 · 신호 30초 뒤까지)의 고가가 신호 뒤에 튀어도 손절·목표 계획은 그대로 (미래 값 안 봄)
  const spikeAt = bars.map(b => (barStart(b) === t0 ? { ...b, high: b.high * 1.03, low: b.low * 0.97 } : b));
  assert.equal(T.scoreTheme(e, spikeAt, rt, rtOf, 0.05).sl, s.sl, '신호가 든 봉은 계획에 안 씀');
  assert.equal(T.scoreTheme({ ...e, px: null }, bars, rt, rtOf), null, '가격 모름');
  assert.equal(T.scoreTheme(e, bars.slice(0, 20), rt, rtOf), null, '봉 모자람');
});

// 날짜마다 같은 시각 (한국 낮) 기록: days 일 · 하루 k 묶음(테마 다름) · net(d, j)
const DAY0 = Date.parse('2026-12-01T03:00:00Z');
const logOf = (days, k, net, pv = 1, from = DAY0) => {
  const out = [];
  for (let d = 0; d < days; d++) for (let j = 0; j < k; j++) out.push({ at: from + d * 86400e3 + j * 2 * 3600e3, m: M(`C${j}`), th: THEMES[j].id, px: 100, sp: 0.1, pv, net: net(d, j) });
  return out;
};

test('🧩 관문: 같은 테마 60분 = 한 묶음 · 20묶음↑ · 8일↑ · 날짜 t ≥ 기준(p 0.01) · 앞뒤 절반 + · 안 자른 평균 + · 이 버전만', () => {
  const cl = T.themeRows([{ at: 0, th: 'a', net: 1, pv: 1 }, { at: 50 * 60e3, th: 'a', net: 3, pv: 1 }, { at: 100 * 60e3, th: 'a', net: -1, pv: 1 }, { at: 400 * 60e3, th: 'a', net: 0.2, pv: 1 }, { at: 10e3, th: 'b', net: 0.5, pv: 1 }, { at: 20e3, th: 'b', net: 9, pv: 2 }, { at: 30e3, th: 'b', net: null, pv: 1 }], 1);
  assert.equal(cl.length, 3, '이어지는 같은 테마는 한 묶음');
  assert.deepEqual(cl[0], { t: 0, n: 3, w: (1 + 2.5 - 1) / 3, y: 1 }, '자르기 −2~+2.5');
  const good = logOf(12, 2, (d, j) => 0.3 + ((d * 7 + j * 3) % 5 - 2) * 0.05);
  const g = T.laneProof(T.themeRows(good, 1));
  assert.equal(g.n, 24); assert.equal(g.B, 12); assert.equal(g.crit, tCrit(0.01, 11)); assert.ok(g.t >= g.crit, `t ${g.t}`); assert.equal(g.ok, true);
  assert.equal(T.laneProof(T.themeRows(good, 2)).n, 0, '다른 버전 기록은 안 셈');
  assert.equal(T.THEME.minDays, 8);
  assert.equal(T.laneProof(T.themeRows(logOf(7, 3, () => 0.3), 1)).ok, false, '7일');
  const g8 = T.laneProof(T.themeRows(logOf(8, 3, (d, j) => 0.3 + ((d + j) % 3) * 0.05), 1));
  assert.equal(g8.B, 8); assert.equal(g8.crit, tCrit(0.01, 7)); assert.equal(g8.ok, true, '8일 (기준 t 가 더 높음)');
  // 🗜 오래된 채점 끝난 줄은 증명에 쓰는 칸만 (최근 60건 · 채점 전 줄은 그대로) → 같은 자리로 1,000건 · 증명 숫자는 그대로
  const big = logOf(90, 12, (d, j) => 0.3 + ((d * 7 + j * 3) % 5 - 2) * 0.05).map(e => ({ ...e, m: 'KRW-ABCD', px: 1234.5678, sp: 0.081, ld: ['AAA', 'BBB', 'CCC'], lu: [2.1, 1.8, 1.6], lr: 0.12, md: 0.7, a: 1, net: +(e.net - 0.0004).toFixed(3), xw: 'target', sl: 0.71 })); // 실제 줄 모양 (themeWatch · scoreTheme)
  big[100] = { ...big[100], net: null }; delete big[100].net; // 채점 전 (오래돼도 그대로)
  const cmp = T.themeCompact(big);
  assert.equal(cmp.length, T.THEME.keep); assert.equal(T.THEME.keep, 1000);
  const tail = cmp.slice(-T.THEME.full), head = cmp.slice(0, -T.THEME.full);
  assert.ok(tail.every(e => 'ld' in e), '최근 60건은 다'); assert.ok(head.every(e => !('ld' in e) || e.net == null));
  assert.deepEqual(Object.keys(head[0]).sort(), ['at', 'net', 'pv', 'th']);
  const kept = big.slice(-1000);
  assert.deepEqual(T.laneProof(T.themeRows(cmp, 1)), T.laneProof(T.themeRows(kept, 1)), '증명 숫자 같음');
  const len = a => JSON.stringify(a).length;
  assert.ok(len(cmp) <= len(big.slice(-400)) * 1.05, `1,000건 ${len(cmp)}자 ≤ 예전 400건 ${len(big.slice(-400))}자`);
  assert.ok('ld' in cmp.find(e => e.at === big[100].at && e.m === big[100].m), '채점 전 줄은 안 줄임');
  assert.equal(T.laneProof(T.themeRows(logOf(12, 1, () => 0.3), 1)).ok, false, '묶음 12개');
  assert.equal(T.laneProof(T.themeRows(logOf(12, 2, d => (d < 6 ? -0.1 : 0.9)), 1)).ok, false, '앞 절반 −');
  const spike = T.themeRows(logOf(12, 4, (d, j) => (d === 0 && j === 0 ? -200 : 0.3 + (d % 3) * 0.02)), 1);
  const sp = T.laneProof(spike);
  assert.ok(sp.day > 0 && sp.t >= sp.crit && sp.h1 > 0 && sp.h2 > 0 && sp.raw < 0, JSON.stringify(sp));
  assert.equal(sp.ok, false, '자른 값은 다 + 인데 안 자른 평균이 − → 안 됨');
  assert.equal(T.laneProof(spike.map(r => ({ ...r, y: r.w }))).ok, true, '안 자른 평균만 바꾸면 통과');
  assert.equal(T.laneProof([]).t, null);
});

test('🧩 하루 한 번 확인: 2번 연속 통과 → 증명(실전) · 같은 날 다시 안 봄 · 실패하면 처음부터 · 실전 14일 나쁘면 새 버전 그림자 · 규칙 버전이 바뀌면 처음부터 · ⚙ 끔은 안 봄', () => {
  reset();
  const cfg = { themeLane: 'auto' }, good = logOf(12, 2, (d, j) => 0.3 + ((d * 7 + j * 3) % 5 - 2) * 0.05);
  const D1 = DAY0 + 13 * 86400e3;
  assert.equal(T.themeDaily({ themeLane: 'off' }, good, D1).st, null, '끔: 상태도 안 만듦');
  assert.equal(T.themeSync(DAY0, []).pv, 1, '처음 (기록 전에 상태를 만들고, 기록은 그 버전으로 적힘)');
  let r = T.themeDaily(cfg, good, D1);
  assert.equal(r.st.pv, 1); assert.equal(r.st.looks, 1); assert.equal(r.st.mode, 'shadow'); assert.equal(r.changed, null);
  r = T.themeDaily(cfg, good, D1 + 3600e3); assert.equal(r.st.looks, 1, '같은 날');
  // 하루 쉬었다(나쁜 날) → 0부터
  const bad = logOf(12, 2, (d, j) => (d < 6 ? -0.2 : 0.3) + j * 0.01);
  r = T.themeDaily(cfg, bad, D1 + 86400e3); assert.equal(r.st.looks, 0);
  r = T.themeDaily(cfg, good, D1 + 2 * 86400e3); assert.equal(r.st.looks, 1);
  r = T.themeDaily(cfg, good, D1 + 3 * 86400e3);
  assert.equal(r.changed, 'live'); assert.equal(r.st.mode, 'live'); assert.equal(r.st.since, D1 + 3 * 86400e3); assert.equal(T.themeState().mode, 'live');
  assert.equal(r.st.hist[0].k, 'live');
  // 실전: 증명 뒤 기록이 14일 안 평균 − · t ≤ −1 → 새 버전 그림자 (예전 기록은 셈에서 빠짐)
  const since = r.st.since, after = logOf(4, 2, (d, j) => -0.4 - ((d + j) % 3) * 0.1, 1, since + 3600e3);
  r = T.themeDaily(cfg, [...good, ...after], since + 5 * 86400e3);
  assert.equal(r.changed, 'revert'); assert.equal(r.st.mode, 'shadow'); assert.equal(r.st.pv, 2); assert.equal(r.st.looks, 0);
  assert.equal(T.laneProof(T.themeRows([...good, ...after], 2)).n, 0, '새 버전은 새 기록만');
  // 실전 중 좋으면 그대로
  S.save('themeSt', { v: T.THEME_V, pv: 3, mode: 'live', since: D1, looks: 2, day: '' });
  r = T.themeDaily(cfg, logOf(4, 2, () => 0.4, 3, D1 + 3600e3), D1 + 5 * 86400e3);
  assert.equal(r.changed, null); assert.equal(r.st.mode, 'live'); assert.equal(r.st.last.rev, 1);
  // 규칙 버전이 바뀜 → 새 버전 그림자
  S.save('themeSt', { v: 0, pv: 7, mode: 'live', since: D1, looks: 2, day: '' });
  const st = T.themeSync(D1);
  assert.equal(st.pv, 8); assert.equal(st.mode, 'shadow'); assert.equal(st.v, T.THEME_V); assert.equal(st.hist[0].k, 'ver');
});

test('🧩 못 넘은 확인마다 기준을 올림 (모였을 때만 · 새 버전은 0부터) · 앞·뒤 절반은 날짜 순 · 상태를 잃어도 옛 버전 신호가 새 버전 증명에 안 섞임', () => {
  reset();
  const cfg = { themeLane: 'shadow' }, D1 = DAY0 + 13 * 86400e3;
  T.themeSync(DAY0, []);
  // 모였는데(20묶음 · 8일↑) 못 넘음 → f +1 · 기준 p 0.01 → 0.005 → 0.0033
  const noisy = logOf(12, 2, (d, j) => (d % 2 ? -0.5 : 0.7) + j * 0.01);
  let r = T.themeDaily(cfg, noisy, D1);
  assert.deepEqual([r.st.looks, r.st.f, r.g.ok, r.g.crit, r.g.p], [0, 1, false, RC(12, tCrit(0.01, 11)), 0.01]);
  r = T.themeDaily(cfg, noisy, D1 + 86400e3);
  assert.deepEqual([r.st.f, r.g.crit, r.g.p], [2, RC(12, tCrit(0.005, 11)), 0.005]);
  // 모자라면(7일) 실패로 안 셈
  r = T.themeDaily(cfg, logOf(7, 3, () => 0.3), D1 + 2 * 86400e3);
  assert.deepEqual([r.st.f, r.g.ok], [2, false]);
  // 좋은 기록도 올린 기준(p 0.01 ÷ 3)으로 봄
  const good = logOf(12, 2, (d, j) => 0.3 + ((d * 7 + j * 3) % 5 - 2) * 0.05);
  r = T.themeDaily(cfg, good, D1 + 3 * 86400e3);
  assert.equal(r.g.crit, RC(12, tCrit(0.01 / 3, 11))); assert.equal(r.g.p, 0.01 / 3);
  assert.deepEqual(T.themeP(0), 0.01); assert.equal(T.themeP(4), 0.002); assert.equal(T.themeP(-1), 0.01);
  const card = T.themeCard({ log: good, st: T.themeState(), cfg, now: D1 + 3 * 86400e3 });
  assert.ok(card.includes('못 넘은 확인 2번'), card); assert.ok(card.includes(`기준 ${RC(12, tCrit(0.01 / 3, 11))}`), card);
  // 앞·뒤 절반 = 날짜 순 (🔍 검사팀과 같음 · 바쁜 하루가 한쪽 절반을 채우지 않게): 첫날 하루에 묶음 20개(−0.2) · 뒤 9일은 하루 1개(+0.5~0.7)
  //  묶음 순이면 앞 절반(14묶음)이 모두 첫날이라 − → 안 됨 · 날짜 순이면 앞 5일(첫날 포함) 평균 +
  const busy = [...many(20, j => ({ at: DAY0 + j * 61 * 60e3 / 3, m: M(`B${j}`), th: THEMES[j % 16].id, pv: 1, net: -0.2 })), ...logOf(9, 1, d => 0.5 + (d % 3) * 0.1, 1, DAY0 + 86400e3)];
  const rows = T.themeRows(busy, 1), gb = T.laneProof(rows);
  const byCount = (a => a.slice(0, Math.floor(a.length / 2)).reduce((x, y) => x + y.w, 0) / Math.floor(a.length / 2))(rows);
  assert.equal(rows.length, 29); assert.equal(gb.B, 10); assert.ok(byCount < 0, `묶음 순 앞 절반 ${byCount}`);
  assert.ok(gb.h1 > 0 && gb.h2 > 0 && gb.raw > 0, JSON.stringify(gb)); assert.equal(gb.ok, true);
  // 상태를 잃음 (폰 저장소가 꽉 차 themeSt 가 지워짐) → 새 버전은 기록에 남은 가장 큰 pv + 1
  reset();
  const oldLog = [...logOf(12, 2, () => 0.3, 1), ...logOf(2, 1, () => 0.3, 4)];
  assert.equal(T.maxPv(oldLog), 4); assert.equal(T.maxPv([null, { pv: 'x' }]), 0);
  const st = T.themeSync(D1, oldLog);
  assert.equal(st.pv, 5); assert.equal(st.f, 0);
  assert.equal(T.laneProof(T.themeRows(oldLog, st.pv)).n, 0, '옛 버전 신호는 새 버전 증명에 안 셈');
  S.save('themeLog', oldLog); S.save('themeSt', null); localStorage.removeItem('pt.themeSt');
  assert.equal(T.themeSync(D1).pv, 5, '기록을 직접 읽어도 같음');
});

// ── 엔진 메서드 (작은 가짜 엔진): 신호 → 호가 1번 → 기록 · 증명 + auto 면 회의 줄 → 회의 (직접 사지 않음)
function eng(o = {}) {
  const said = [], logs = [], calls = { ob: [], warn: 0, buy: 0, candles: 0 };
  const e = {
    cfg: { style: 'scalp', mode: 'dry', feePct: 0.04, slippagePct: 0.05, themeLane: 'auto', ...o.cfg },
    st: { positions: [], upBlock: {}, lastEarly: 0, day: {}, ...o.st },
    polls: o.polls || polls({ [M('AAA')]: 2, [M('BBB')]: 1.8, [M('CCC')]: 0.9, [M('DDD')]: 0.1, [M('EEE')]: 0.3, [M('FFF')]: 0.2 }),
    names: { [M('DDD')]: '디디디' },
    api: {
      warnings: async () => { calls.warn++; return o.warn || []; },
      orderbook: async ms => { calls.ob.push(ms); if (o.obFail) throw new Error('down'); return ms.map(m => ({ market: m, orderbook_units: [{ ask_price: o.ask ?? 100.15, bid_price: 100.05, ask_size: 5, bid_size: 5 }] })); },
      candles: async () => { calls.candles++; return o.candles ? o.candles() : []; },
    },
    broker: { buy: async () => { calls.buy++; throw new Error('직접 사면 안 됨'); } },
    ui: { say: (w, t) => said.push([w, t]), alert: () => {} },
    log: (t, w) => logs.push([t, w]), save: () => {}, ph: () => ({ phase: o.phase || 'trade' }),
    hourValues: () => o.hv === undefined ? HV : o.hv, block: (ph, m) => (o.block ? o.block(m) : ''),
    krwMarkets: async () => [...LISTED.keys()].map(M), enNames: {},
    ...T.methods,
  };
  return { e, said, logs, calls };
}

test('🧩 엔진: 새 1분 시세에서 신호 → 호가 1번(고른 코인 한 번에) → 매도호가로 기록 · 그림자면 회의 줄 없음 · 호가 넓으면 안 적음 · 매매 시간만', async () => {
  reset();
  S.save('themeMap', MAP(['AAA', 'BBB', 'CCC', 'DDD', 'EEE', 'FFF']));
  let f = eng();
  assert.equal(await f.e.themeWatch(NOW), 2);
  const l = T.themeLog();
  assert.deepEqual(l.map(x => x.m), [M('DDD'), M('FFF')].sort((a, b) => HV[b] - HV[a]));
  assert.deepEqual(f.calls.ob, [[M('FFF'), M('DDD')]], '호가 한 번에');
  const d = l.find(x => x.m === M('DDD'));
  assert.equal(d.px, 100.15); assert.equal(d.a, 1); assert.equal(d.th, 'layer-1'); assert.deepEqual(d.ld, ['AAA', 'BBB']); assert.deepEqual(d.lu, [2, 1.8]); assert.equal(d.lr, 0.1); assert.equal(d.pv, 1); assert.ok(d.sp > 0 && d.sp < 0.25);
  assert.equal(f.e.themeQ, undefined, '그림자: 회의 줄 없음');
  assert.match(f.logs.at(-1)[0], /🧩 기록만/);
  assert.equal(await f.e.themeWatch(NOW + 60e3), 0, '테마 30분 쿨다운');
  // 유의 종목 · 호가 넓음 · 호가 못 받음(조사 값도 없음) · 매매 시간 아님
  reset(); S.save('themeMap', MAP(['AAA', 'BBB', 'CCC', 'DDD', 'EEE', 'FFF']));
  f = eng({ warn: [{ market: M('DDD') }, { market: M('FFF') }] }); assert.equal(await f.e.themeWatch(NOW), 0);
  f = eng({ ask: 101 }); assert.equal(await f.e.themeWatch(NOW), 0, '호가 차이 넓음'); assert.equal(T.themeLog().length, 0);
  f = eng({ obFail: true }); assert.equal(await f.e.themeWatch(NOW), 0, '호가 모름 → 안 적음');
  f = eng({ obFail: true }); f.e.wideSv = { at: NOW - 60e3, list: [{ m: M('DDD'), sp: 0.08, v: 6e7 }] };
  assert.equal(await f.e.themeWatch(NOW), 1, '📡 조사 호가로'); assert.equal(T.themeLog()[0].a, undefined); assert.equal(T.themeLog()[0].px, +(100.1 * (1 + 0.08 / 200)).toPrecision(8), '조사 가격 + 호가 절반'); assert.equal(T.themeLog()[0].sp, 0.08);
  reset(); S.save('themeMap', MAP(['AAA', 'BBB', 'CCC', 'DDD', 'EEE', 'FFF']));
  f = eng({ phase: 'closed' }); assert.equal(await f.e.themeWatch(NOW), 0); assert.equal(f.calls.warn, 0, '요청도 없음');
  f = eng({ hv: null }); assert.equal(await f.e.themeWatch(NOW), 0);
  f = eng({ st: { positions: [{ market: M('DDD') }, { market: M('FFF') }], upBlock: {} } }); assert.equal(await f.e.themeWatch(NOW), 0, '보유');
  f = eng({ st: { positions: [], upBlock: { [M('DDD')]: NOW + 1e6, [M('FFF')]: NOW + 1e6 } } }); assert.equal(await f.e.themeWatch(NOW), 0, '업비트 공지 막힘');
  assert.equal(f.calls.buy, 0);
});

test('🧩 증명되면 회의만 (직접 안 삼): ⚙ auto · ⚡스캘핑 · 신선 5분 · 앞당긴 회의 60초 · 같은 코인 60분 · 1시간 2번 · 막힌 코인 빼고 · shadow/끔/증명 전엔 회의 없음', async () => {
  reset();
  S.save('themeMap', MAP(['AAA', 'BBB', 'CCC', 'DDD', 'EEE', 'FFF']));
  S.save('themeSt', { v: T.THEME_V, pv: 1, mode: 'live', since: NOW - 86400e3, looks: 2, day: kstDay(NOW) });
  let f = eng();
  assert.equal(await f.e.themeWatch(NOW), 2);
  assert.equal(f.e.themeQ.length, 2);
  assert.match(f.logs.at(-1)[0], /회의 줄에 올림/);
  const ev = f.e.themeEarly(NOW + 5e3);
  assert.equal(ev.kind, 'theme'); assert.equal(ev.who, 'VIBE');
  assert.equal(ev.focus.length, 1); assert.equal(ev.focus[0].market, M('FFF')); assert.equal(ev.focus[0].theme.id, 'layer-1');
  assert.match(ev.text, /회의/); assert.doesNotMatch(ev.text, /undefined|NaN/);
  assert.ok(f.e.st.themeCool[M('FFF')]); assert.equal(f.e.st.themeMeets.length, 1);
  f.e.st.lastEarly = NOW + 5e3; // 회의를 연 쪽(upbitEarly → earlyMeet)이 남기는 시각
  assert.equal(f.e.themeEarly(NOW + 6e3), null, '앞당긴 회의 60초 (lastEarly)');
  const ev2 = f.e.themeEarly(NOW + 70e3); assert.equal(ev2.focus[0].market, M('DDD'));
  f.e.themeQ = [{ at: NOW + 80e3, m: M('CCC'), th: 'layer-1', lr: 0.1, md: 0.6, lead: '' }]; f.e.st.lastEarly = 0;
  assert.equal(f.e.themeEarly(NOW + 90e3), null, '1시간 2번');
  // 한국 날짜 하루 8번까지 (1시간 2번이어도 하루 내내 열면 AI 예산을 다 써 모든 매수가 막힐 수 있음)
  assert.equal(T.THEME.meetPerDay, 8);
  const mk = n => Array.from({ length: n }, (_, i) => Date.parse(`${kstDay(NOW)}T00:30:00+09:00`) + i * 61 * 60e3); // 오늘 00:30부터 61분 간격 (NOW = 한국 12:30)
  const qq = [{ at: NOW, m: M('CCC'), th: 'layer-1', lr: 0.1, md: 0.6, lead: '' }];
  assert.ok(mk(8).every(t => t < NOW - 3600e3 && kstDay(t) === kstDay(NOW)));
  assert.ok(T.themeQPick(qq, { now: NOW, meets: mk(7) }).pick, '오늘 7번 → 됨');
  assert.equal(T.themeQPick(qq, { now: NOW, meets: mk(8) }).pick, null, '오늘 8번 → 그만');
  assert.ok(T.themeQPick(qq, { now: NOW, meets: mk(8).map(t => t - 86400e3) }).pick, '어제 8번은 안 셈');
  const g8 = eng(); g8.e.st.themeMeets = mk(8); g8.e.themeQ = qq.map(e => ({ ...e }));
  assert.equal(g8.e.themeEarly(NOW + 1e3), null, '엔진: 오늘 8번 열었으면 그만'); assert.equal(g8.e.themeQ.length, 1, '줄은 남김 (신선할 동안)');
  const g7 = eng(); g7.e.st.themeMeets = mk(7); g7.e.themeQ = qq.map(e => ({ ...e }));
  assert.ok(g7.e.themeEarly(NOW + 1e3)); assert.equal(g7.e.st.themeMeets.length, 8, '하루 기록 (1시간 지난 것도 남김)');
  // 신선하지 않음 · 막힘 · 보유 · 유의
  const q = (m, at = NOW) => [{ at, m, th: 'layer-1', lr: 0.1, md: 0.6, lead: 'A +2%' }];
  f = eng(); f.e.themeQ = q(M('DDD'), NOW - 6 * 60e3); assert.equal(f.e.themeEarly(NOW), null); assert.equal(f.e.themeQ.length, 0);
  f = eng({ block: () => '하루 매수 한도' }); f.e.themeQ = q(M('DDD')); assert.equal(f.e.themeEarly(NOW), null); assert.equal(f.e.themeQ.length, 1, '막힌 코인은 줄에 남김');
  f = eng({ st: { positions: [{ market: M('DDD') }] } }); f.e.themeQ = q(M('DDD')); assert.equal(f.e.themeEarly(NOW), null);
  f = eng(); f.e.themeWarn = new Set([M('DDD')]); f.e.themeQ = q(M('DDD')); assert.equal(f.e.themeEarly(NOW), null);
  // ⚙ shadow · 끔 · 스캘핑 아님 · 증명 전 (줄 비움)
  for (const cfg of [{ themeLane: 'shadow' }, { themeLane: 'off' }, { style: 'swing' }]) { f = eng({ cfg }); f.e.themeQ = q(M('DDD')); assert.equal(f.e.themeEarly(NOW), null, JSON.stringify(cfg)); }
  S.save('themeSt', { v: T.THEME_V, pv: 1, mode: 'shadow', looks: 1, day: '' });
  f = eng(); f.e.themeQ = q(M('DDD')); assert.equal(f.e.themeEarly(NOW), null); assert.deepEqual(f.e.themeQ, []);
  // shadow ⚙ 이면 증명돼도 회의 줄에 안 올림
  S.save('themeSt', { v: T.THEME_V, pv: 1, mode: 'live', since: NOW - 86400e3, looks: 2, day: kstDay(NOW) }); S.save('themeLog', []);
  f = eng({ cfg: { themeLane: 'shadow' } }); assert.equal(await f.e.themeWatch(NOW), 2); assert.equal(f.e.themeQ, undefined);
  assert.equal(f.calls.buy, 0, '어느 경우에도 직접 안 삼');
  // 코드에 직접 매수 길이 없음 (회의만)
  const src = read('js/themelane.js');
  assert.doesNotMatch(src, /broker|\.buy\(|fastBuy|propose\(|approve\(/);
});

test('🧩 엔진 채점 (5분마다 3건 · 1분봉 한 번씩) · 16시간 넘으면 닫음 · 실패 2번이면 닫음 · 하루 확인', async () => {
  reset();
  const t0 = NOW - 80 * 60e3;
  const raw = [...many(75, i => bar(t0 - (75 - i) * 60e3, 100, 100.3, 99.7, 100)), ...many(80, i => bar(t0 + i * 60e3, 100 + i * 0.02, 100.1 + i * 0.02, 99.95 + i * 0.02, 100.05 + i * 0.02))];
  S.save('themeLog', [
    { at: t0 + 10e3, m: M('DDD'), th: 'layer-1', px: 100.05, sp: 0.1, a: 1, pv: 1 },
    { at: t0 + 20e3, m: M('EEE'), th: 'layer-1', px: 100.05, sp: 0.1, a: 1, pv: 1 },
    { at: NOW - 17 * 3600e3, m: M('OLD'), th: 'meme-token', px: 1, sp: 0.1, pv: 1 },
    { at: NOW - 10 * 60e3, m: M('NEW'), th: 'gaming', px: 1, sp: 0.1, pv: 1 },
  ]);
  let fail = false;
  const f = eng({ candles: () => { if (fail) throw new Error('x'); return raw; } });
  assert.equal(await f.e.themeScore(NOW), 2);
  const l = T.themeLog();
  assert.ok(Number.isFinite(l[0].net) && l[0].xw && l[0].sl > 0);
  assert.equal(l.find(x => x.m === M('OLD')).x, 1); assert.equal(l.find(x => x.m === M('NEW')).net, undefined);
  assert.equal(f.calls.candles, 2);
  assert.ok(T.themeState(), '하루 확인이 상태를 만듦');
  // 실패 두 번 → 닫음
  S.save('themeLog', [{ at: t0 + 10e3, m: M('DDD'), th: 'layer-1', px: 100.05, sp: 0.1, pv: 1 }]); fail = true;
  await f.e.themeScore(NOW); assert.equal(T.themeLog()[0].tries, 1);
  await f.e.themeScore(NOW); assert.equal(T.themeLog()[0].x, 1);
});

test('🧩 themeTick: ⚙ 끔 · 스캘핑 아님 · 긴급정지면 아무 요청 없음 · 목록은 20초에 하나 · 겹치면 건너뜀', async () => {
  reset();
  const urls = [];
  const f = eng({ cfg: { themeLane: 'off' } });
  f.e.cgFetch = async u => { urls.push(u); return { ok: true, json: async () => CAT_L1 }; };
  await f.e.themeTick(NOW); assert.equal(urls.length, 0);
  f.e.cfg.themeLane = 'auto'; f.e.cfg.style = 'swing'; await f.e.themeTick(NOW); assert.equal(urls.length, 0);
  f.e.cfg.style = 'scalp'; f.e.st.kill = true; await f.e.themeTick(NOW); assert.equal(urls.length, 0);
  f.e.st.kill = false;
  await f.e.themeTick(NOW); assert.equal(urls.length, 1);
  await f.e.themeTick(NOW + 10e3); assert.equal(urls.length, 1, '20초');
  f.e.themeBusy = true; await f.e.themeTick(NOW + 60e3); assert.equal(urls.length, 1, '겹치면 건너뜀'); f.e.themeBusy = false;
  await f.e.themeTick(NOW + 61e3); assert.equal(urls.length, 2);
  assert.ok(T.themeMap().t['layer-1'].s.includes('ETH'));
});

test('🧩 카드 · 한 줄: 빈 기록·꽉 찬 기록 모두 NaN/undefined 없음 · 상태 글', () => {
  reset();
  const bad = /NaN|undefined|null/;
  assert.doesNotMatch(T.themeCard({ cfg: {} }), bad);
  assert.match(T.themeCard({ cfg: {} }), /테마 목록 받는 중/);
  assert.deepEqual(T.themeKit({ themeLane: 'off' }), ['⚙ 끔', '']);
  assert.match(T.themeCard({ cfg: { themeLane: 'off' } }), /꺼짐/);
  S.save('themeMap', { t: { 'layer-1': { at: NOW, s: ['AAA'] } }, f: { gaming: NOW + 1 }, e: 'HTTP 429', fa: NOW + 1 });
  S.save('themeLog', [...logOf(12, 2, () => 0.3), { at: NOW, m: M('DDD'), th: 'layer-1', ld: ['AAA', 'BBB'], lu: [2, 1.8], lr: 0.1, md: 0.6, px: 100, sp: 0.1, pv: 1 }]);
  S.save('themeSt', { v: T.THEME_V, pv: 1, mode: 'live', since: NOW - 3600e3, looks: 2, day: '' });
  const html = T.themeCard({ cfg: { themeLane: 'auto' }, names: { [M('DDD')]: '디디디' }, now: NOW });
  assert.doesNotMatch(html, bad);
  assert.match(html, /증명됨/); assert.match(html, /디디디/); assert.match(html, /1개 못 받음/); assert.match(html, /HTTP 429/); assert.match(html, /채점 전/);
  const k = T.themeKit({}, NOW);
  assert.equal(k[0], '✓ 증명됨 · 회의'); assert.doesNotMatch(k.join(' '), bad); assert.match(k[1], /테마 1\/16/);
  assert.equal(T.themeKit({ themeLane: 'shadow' }, NOW)[0], '✓ 증명됨 · 그림자만(⚙)');
  mem.delete('pt.themeSt'); assert.equal(T.themeKit({}, NOW)[0], '👻 그림자');
});

test('🧩 배선: ⚙ 기본 auto · 설정 폼 3가지 · 기록 탭 카드 · 엔진(틱·앞당긴 회의 순서·매수 유형) · 저장 줄이기 바닥 · 오프라인 캐시 · 한 장 요약·직무표', async () => {
  assert.equal(S.DEFAULT_SETTINGS.themeLane, 'auto');
  assert.ok(S.SHRINK_FLOOR.themeLog > 0);
  assert.equal(J.ENTRY_LABEL.theme, '🧩 테마 동반 상승');
  const html = read('index.html');
  assert.match(html, /<select name="themeLane"><option value="auto">[^<]+<\/option><option value="shadow">[^<]+<\/option><option value="off">[^<]+<\/option><\/select>/);
  assert.match(html, /id="themecard"/);
  const main = read('js/main.js');
  assert.match(main, /f\.elements\.themeLane\.value = \['auto', 'shadow', 'off'\]\.includes\(c\.themeLane\)/);
  assert.match(main, /c\.themeLane = \['auto', 'shadow', 'off'\]\.includes\(v\) \? v : 'auto'/);
  assert.match(main, /renderTheme\(\); \/\/ 🧩/);
  assert.match(read('sw.js'), /'js\/themelane\.js'/);
  const engine = read('js/engine.js');
  assert.match(engine, /if \(scalp && this\.cfg\.themeLane !== 'off' && !this\.themeBusy\) \{ try \{ this\.themeTick\(\)\.catch/);
  assert.match(engine, /this\.newsEarly\(Date\.now\(\)\) \|\| this\.themeEarly\?\.\(Date\.now\(\)\)/);
  const { Engine } = await import('../../app/js/engine.js');
  for (const k of ['themeTick', 'themeWatch', 'themeScore', 'themeEarly', 'themeMapStep']) assert.equal(typeof Engine.prototype[k], 'function', k);
  // 앞당긴 회의 순서: 업비트 상장 공지 → 📰 뉴스 → 🧩 테마 → 업비트 선행
  const order = [];
  const stub = { down: false, block: () => '', ph: () => ({}), upListings: [], st: { lastEarly: 0, lastCycle: 0 }, newsEarly: () => { order.push('news'); return null; }, themeEarly: () => { order.push('theme'); return { kind: 'theme' }; } };
  assert.equal(watchMethods.upbitEarly.call(stub, NOW).kind, 'theme'); assert.deepEqual(order, ['news', 'theme']);
  order.length = 0; stub.newsEarly = () => { order.push('news'); return { kind: 'news' }; };
  assert.equal(watchMethods.upbitEarly.call(stub, NOW).kind, 'news'); assert.deepEqual(order, ['news']);
  const { kitRows } = await import('../../app/js/kit.js'), { JOBS, devOf } = await import('../../app/js/jobs.js');
  assert.ok(kitRows({}, {}).some(r => r[3] === 'theme' && r[0] === '🧩 테마 동반 상승'));
  assert.ok(JOBS.VIBE.devices.includes('theme')); assert.equal(devOf('theme').kit, 'theme');
});
