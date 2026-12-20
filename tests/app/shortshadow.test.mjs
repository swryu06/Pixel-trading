// 🩳 그림자 숏 (기록만): 점수판 xr 규칙을 위아래로 뒤집은 채점(손절 위 · 목표 아래 · 20분 점검 · 본전선 · 추적 · 60분) ·
//  비용 + 빌리는 이자(분만큼) · 대상(검사팀 안 사기·대기 · 점수 ≤ −문턱) · 빌릴 수 있는 코인 표시 · 같은 봉으로 (숏만 남은 코인은 한 번에 2개까지) ·
//  성적(묶음 · 전체 vs 빌릴 수 있는 코인) · 카드·📸 줄 · 매매 안 함
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const J = await import('../../app/js/journal.js');
const X = await import('../../app/js/shortshadow.js');
const { exitWhy } = await import('../../app/js/analog.js');
const { kitRows } = await import('../../app/js/kit.js');
const read = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');

const T0 = Date.parse('2026-12-10T03:00:00Z'); // 한국 12:00
const iso = ms => new Date(ms).toISOString();
const near = (a, b, e = 1e-9) => Math.abs(a - b) < e;
// 5분봉 [o, h, l, c] → { t, open, high, low, close }
const bars = (list, t0 = T0) => list.map(([o, h, l, c], i) => ({ t: t0 + i * 300e3, open: o, high: h, low: l, close: c }));
const flat = (n, px = 100) => Array.from({ length: n }, () => [px, px + 0.05, px - 0.05, px]);
// 가격을 회의 가격 기준으로 뒤집기 (롱 규칙으로 같은 답이 나와야 함: 추적 손절 전까지)
const mirror = (bs, e = 100) => bs.map(k => ({ t: k.t, open: 2 * e - k.open, high: 2 * e - k.low, low: 2 * e - k.high, close: 2 * e - k.close }));

test('🩳 숏 채점 = 점수판 규칙을 위아래로: 손절(위) · 시작부터 손절 위 · 목표(아래) · 20분 점검 · 본전선 · 추적 · 60분', () => {
  const E = 100, sp = 1, tp = 1.7, rt = 0.25;
  // 손절: 2번째 봉 고가가 101 위 → −1% (5분 × 2 = 10분)
  let x = X.shortWhy(E, bars([[100, 100.3, 99.8, 100.1], [100.1, 101.2, 100, 101]]), sp, tp, { rt });
  assert.deepEqual(x, { r: -1, why: 'stop', min: 10 });
  // 시작부터 손절 위 (시가가 101.5) → 시가에 −1.5%
  x = X.shortWhy(E, bars([[101.5, 101.6, 101.2, 101.4]]), sp, tp, { rt });
  assert.equal(x.why, 'gap'); assert.ok(near(x.r, -1.5)); assert.equal(x.min, 5);
  // 목표: 3번째 봉 저가가 98.3 아래 → +1.7% (15분) · 같은 봉에 손절도 닿으면 손절 먼저
  x = X.shortWhy(E, bars([[100, 100.2, 99.6, 99.7], [99.7, 99.8, 99.0, 99.2], [99.2, 99.3, 98.2, 98.4]]), sp, tp, { rt });
  assert.deepEqual(x, { r: 1.7, why: 'target', min: 15 });
  assert.equal(X.shortWhy(E, bars([[100, 101.1, 98.2, 99]]), sp, tp, { rt }).why, 'stop', '같은 봉이면 손절 먼저');
  // 20분 점검: 4번째 봉 종가가 회의 가격 위(숏 손해) → 그 종가에 정리
  x = X.shortWhy(E, bars([...flat(3), [100, 100.4, 99.9, 100.3]]), sp, tp, { rt });
  assert.equal(x.why, 'check'); assert.ok(near(x.r, -0.3)); assert.equal(x.min, 20);
  // 본전선: 손절 폭만큼(−1%) 내려간 뒤 본전(비용 포함 99.75) 위로 다시 올라옴 → 본전선에서 정리
  x = X.shortWhy(E, bars([[100, 100.1, 98.9, 99.2], [99.2, 99.9, 99.1, 99.8]]), sp, tp, { rt });
  assert.equal(x.why, 'be'); assert.ok(near(x.r, rt)); assert.equal(x.min, 10);
  // 추적: 점검 통과(종가 99.5) → 최저가 99.0 → 그 +0.5%(99.495) 위로 올라오면 추적 손절
  x = X.shortWhy(E, bars([...flat(3), [100, 100.1, 99.4, 99.5], [99.5, 99.6, 99.0, 99.2], [99.2, 99.6, 99.1, 99.5]]), sp, tp, { rt });
  assert.equal(x.why, 'trail'); assert.ok(near(x.r, (1 - 99.0 * 1.005 / 100) * 100), JSON.stringify(x)); assert.equal(x.min, 30);
  // 60분: 조금씩 내려가 목표·추적에 안 닿음 → 12번째 봉 종가
  const slow = Array.from({ length: 14 }, (_, i) => { const c = 100 - 0.08 * (i + 1); return [c + 0.08, c + 0.1, c - 0.02, c]; });
  x = X.shortWhy(E, bars(slow), sp, tp, { rt });
  assert.equal(x.why, 'time'); assert.equal(x.min, 60); assert.ok(near(x.r, (1 - (100 - 0.08 * 12) / 100) * 100));
  assert.deepEqual(X.shortWhy(E, [], sp, tp), { r: 0, why: 'none', min: 0 });
});

test('🩳 점수판 롱 규칙(analog.exitWhy)을 가격만 뒤집어 돌린 값과 같음 (추적 손절 전까지)', () => {
  const E = 100, o = { rt: 0.25 };
  const cases = [
    [[100, 100.3, 99.8, 100.1], [100.1, 101.2, 100, 101]],
    [[101.5, 101.6, 101.2, 101.4]],
    [[100, 100.2, 99.6, 99.7], [99.7, 99.8, 99.0, 99.2], [99.2, 99.3, 98.2, 98.4]],
    [...flat(3), [100, 100.4, 99.9, 100.3]],
    [[100, 100.1, 98.9, 99.2], [99.2, 99.9, 99.1, 99.8]],
    [[100, 100.6, 99.7, 100.5], [100.5, 100.9, 100.4, 100.8]],
  ];
  for (const c of cases) {
    const b = bars(c), s = X.shortWhy(E, b, 1, 1.7, o), l = exitWhy(E, mirror(b, E), 1, 1.7, o);
    assert.equal(s.why, l.why, JSON.stringify(c)); assert.ok(near(s.r, l.r), `${s.r} vs ${l.r}`); assert.equal(s.min, l.min);
  }
});

test('🩳 이자: 연 10%를 들고 있던 분만큼 · 비용과 이자를 뺀 값 · 빌릴 수 있는 코인 표시 · 봉이 모자라면 기다림/포기', () => {
  assert.equal(X.BORROW_APR, 10);
  assert.ok(near(X.borrowFee(60), 10 * 60 / 525600)); assert.ok(near(X.borrowFee(525600), 10)); assert.ok(near(X.borrowFee(30, 20), 20 * 30 / 525600));
  assert.equal(X.borrowFee(0), 0); assert.equal(X.borrowFee(NaN), 0);
  assert.equal(X.BORROW_NOTE, '예시 목록 · 빗썸 공지로 확인 필요');
  assert.deepEqual([...X.BORROWABLE], ['BTC', 'ETH', 'XRP', 'SOL', 'DOGE', 'ADA', 'SUI', 'PEPE', 'ONDO', 'USDT', 'LINK', 'AVAX', 'NEAR', 'TRX', 'BCH', 'DOT']);
  assert.equal(X.borrowable('KRW-BTC'), true); assert.equal(X.borrowable('SOL'), true); assert.equal(X.borrowable('KRW-ZZZ'), false); assert.equal(X.borrowable(null), false);
  const p = { src: 'TEAM', at: iso(T0), market: 'KRW-BTC', price: 100, sp: 1, tp: 1.7, rt: 0.25, total: 0.2, need: 1, ip: { v: 'N' } };
  const tgt = bars([[100, 100.2, 99.6, 99.7], [99.7, 99.8, 99.0, 99.2], [99.2, 99.3, 98.2, 98.4], ...flat(9, 98.4)]);
  const s = X.shortScore(p, tgt);
  assert.equal(s.w, 'target'); assert.equal(s.m, 15); assert.equal(s.b, 1);
  assert.equal(s.r, +(1.7 - 0.25 - 10 * 15 / 525600).toFixed(3));
  const tm = X.shortScore({ ...p, market: 'KRW-ZZZ' }, bars(flat(12)));
  assert.equal(tm.w, 'time'); assert.equal(tm.m, 60); assert.equal(tm.b, undefined); assert.equal(tm.r, +(0 - 0.25 - 10 * 60 / 525600).toFixed(3));
  // 봉 11개 미만: 칸(60분)이 끝났으면 null (다시 안 봄) · 아직이면 undefined (다음에)
  const few = bars(flat(5));
  assert.equal(X.shortScore(p, few, [...few, { t: T0 + 61 * 60e3, open: 1, high: 1, low: 1, close: 1 }]), null);
  assert.equal(X.shortScore(p, few, few), undefined);
  assert.equal(X.shortScore({ ...p, ip: { v: 'B' }, total: 2 }, tgt), undefined, '대상 아님');
});

test('🩳 대상: 검사팀 안 사기·🪝 대기 또는 점수 ≤ −문턱 · 손절·목표·가격 있는 점수판 줄만', () => {
  const p = { src: 'TEAM', at: iso(T0), market: 'KRW-A', price: 100, sp: 1, tp: 1.7, rt: 0.25, total: 1.5, need: 1 };
  assert.equal(X.shortWant(p), false, '사기 쪽 점수');
  assert.equal(X.shortWant({ ...p, ip: { v: 'N' } }), true); assert.equal(X.shortWhyOf({ ...p, ip: { v: 'N' } }), 'ip');
  assert.equal(X.shortWant({ ...p, ip: { v: 'W' } }), true);
  assert.equal(X.shortWant({ ...p, ip: { v: 'B' } }), false);
  assert.equal(X.shortWant({ ...p, total: -1 }), true); assert.equal(X.shortWhyOf({ ...p, total: -1 }), 'low');
  assert.equal(X.shortWant({ ...p, total: -0.9 }), false, '−문턱보다 위');
  assert.equal(X.shortWant({ ...p, total: -2, sp: undefined }), false, '손절 없음');
  assert.equal(X.shortWant({ ...p, total: -2, src: 'ZEN' }), false);
  assert.equal(X.shortWant({ ...p, total: -2, expired: true }), false);
});

// ── 점수판 채점 고리 (journal.scoreTeamExit) 에 같이 ──────────────────────
const kstStr = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const candlesOf = (bs) => bs.map(k => ({ candle_date_time_kst: kstStr(k.t), opening_price: k.open, high_price: k.high, low_price: k.low, trade_price: k.close })).reverse();
const team = (m, o = {}) => ({ src: 'TEAM', at: iso(T0), market: m, price: 100, verdict: 'HOLD', total: 0.2, need: 1, sp: 1, tp: 1.7, rt: 0.25, horizonH: 99, ret: null, hit: null, ...o });

test('🩳 점수판 채점과 같은 봉으로 · 숏만 남은 코인은 한 번에 2개까지 더 받음 · 대상 아닌 줄은 안 건드림', async () => {
  mem.clear();
  const tgt = bars([[100, 100.2, 99.6, 99.7], [99.7, 99.8, 99.0, 99.2], [99.2, 99.3, 98.2, 98.4], ...flat(11, 98.4)]); // 14봉 (70분)
  S.save('preds', [
    team('KRW-XR', { xr: null, ip: { v: 'N' } }),                 // 점수판 xr 채점 차례 + 숏 대상 → 같은 봉 한 번
    team('KRW-NO', { xr: null, ip: { v: 'B' }, total: 0.5 }),    // 숏 대상 아님
    ...['KRW-A1', 'KRW-A2', 'KRW-A3', 'KRW-A4'].map(m => team(m, { xr: 0.1, xw: 'stop', total: -1.2 })), // xr 은 끝남 · 숏만 남음
    team('KRW-OLD', { at: iso(T0 - 20 * 3600e3), xr: 0.1, xw: 'stop', total: -2 }), // 16시간 지남 (봉 없음)
  ]);
  const calls = [];
  const api = { candles: async (m, unit, n) => { calls.push(m); assert.equal(unit, 5); assert.equal(n, 200); return candlesOf(tgt); } };
  const now = T0 + 70 * 60e3;
  const n1 = await J.scorePredictions(api, { feePct: 0.04, slippagePct: 0.05 }, now);
  assert.ok(n1 >= 3);
  assert.deepEqual(calls.sort(), ['KRW-A1', 'KRW-A2', 'KRW-NO', 'KRW-XR'], '점수판 채점 코인 2개 + 숏만 2개');
  let ps = J.preds(), by = m => ps.find(p => p.market === m);
  assert.equal(by('KRW-XR').xw, 'stop', '점수판 xr 도 그대로 (롱은 −1% 손절)'); assert.equal(by('KRW-XR').xr, -1.25);
  assert.deepEqual(by('KRW-XR').sx, { r: +(1.7 - 0.25 - 10 * 15 / 525600).toFixed(3), w: 'target', m: 15 });
  assert.ok(Number.isFinite(by('KRW-NO').xr)); assert.equal(by('KRW-NO').sx, undefined, '대상 아님');
  assert.ok(by('KRW-A1').sx && by('KRW-A2').sx); assert.equal(by('KRW-A3').sx, undefined); assert.equal(by('KRW-OLD').sx, undefined);
  assert.equal(by('KRW-A1').xr, 0.1, '끝난 xr 은 안 바뀜');
  // 다음 채점 때 나머지
  calls.length = 0;
  await J.scorePredictions(api, { feePct: 0.04, slippagePct: 0.05 }, now + 30 * 60e3);
  assert.deepEqual(calls.sort(), ['KRW-A3', 'KRW-A4']);
  ps = J.preds();
  assert.ok(ps.find(p => p.market === 'KRW-A4').sx);
  calls.length = 0;
  await J.scorePredictions(api, { feePct: 0.04, slippagePct: 0.05 }, now + 60 * 60e3);
  assert.deepEqual(calls, [], '다 채점했으면 더 안 받음');
  // 봉을 못 받아도 점수판 채점은 그대로 (숏도 다음에)
  mem.clear();
  S.save('preds', [team('KRW-XR', { xr: null, ip: { v: 'N' } })]);
  await J.scorePredictions({ candles: async () => { throw new Error('down'); } }, { feePct: 0.04, slippagePct: 0.05 }, now);
  assert.equal(J.preds()[0].xr, null); assert.equal(J.preds()[0].sx, undefined);
});

test('🩳 성적 · 카드 · 📸 줄: 전체 vs 빌릴 수 있는 코인 · 같은 코인 60분 묶음 · 이 앱은 숏 안 함 · 깨진 값 없음', () => {
  mem.clear();
  const bad = /undefined|NaN|\[object Object\]/;
  const empty = X.shortCard([]);
  assert.match(empty, /이 앱은 숏\(코인 빌려서 팔기\)을 하지 않아요/); assert.match(empty, /아직 채점된 기록이 없어요/); assert.doesNotMatch(empty, bad);
  assert.deepEqual(X.shortKit([]), ['기록만', '채점 전 (대기 0건)']);
  const row = (i, m, r, o = {}) => ({ src: 'TEAM', at: iso(T0 + i * 3600e3), market: m, price: 100, sp: 1, tp: 1.7, total: -2, need: 1, sx: { r, w: r > 0 ? 'target' : 'stop', m: 15, ...(X.borrowable(m) ? { b: 1 } : {}) }, ...o });
  const list = [
    row(0, 'KRW-BTC', 1.4), row(0.5, 'KRW-BTC', 9), // 같은 코인 30분 뒤: 묶음에서 빠짐
    row(1, 'KRW-ETH', -1.2, { ip: { v: 'N' }, total: 1.2 }), row(2, 'KRW-ZZZ', 0.8), row(3, 'KRW-YYY', -0.5, { ip: { v: 'W' }, total: 1.1 }),
    { src: 'TEAM', at: iso(T0), market: 'KRW-W', price: 100, sp: 1, tp: 1.7, total: -2, need: 1 }, // 채점 대기
  ];
  const st = X.shortStats(list);
  assert.equal(st.all.n, 4); assert.equal(st.all.mean, +((1.4 - 1.2 + 0.8 - 0.5) / 4).toFixed(3)); assert.equal(st.all.win, 50);
  assert.equal(st.bor.n, 2); assert.equal(st.bor.mean, +((1.4 - 1.2) / 2).toFixed(3));
  assert.equal(st.ip.n, 2); assert.equal(st.low.n, 2); assert.equal(st.wait, 1);
  assert.ok(Number.isFinite(st.all.t)); assert.deepEqual(st.why, { target: 2, stop: 2 });
  const html = X.shortCard(list);
  for (const s of ['이 앱은 숏', '빌릴 수 있는 코인만', '예시 목록 · 빗썸 공지로 확인 필요', '연 10%', '🔍 검사팀 안 사기·🪝 대기', '점수 ≤ −문턱', '4묶음']) assert.ok(html.includes(s), s);
  assert.doesNotMatch(html, bad);
  const kit = X.shortKit(list);
  assert.equal(kit[0], '기록만'); assert.match(kit[1], /^4묶음 \+0\.125% · 빌릴 수 있는 코인 2묶음 \+0\.1%$/);
  // 📸 한 장 요약 줄 · 매매 코드 없음
  S.save('preds', list);
  const k = Object.fromEntries(kitRows({ ...S.DEFAULT_SETTINGS, mode: 'dry', style: 'scalp' }, {}).map(r => [r[3], r]));
  assert.equal(k.short[0], '🩳 그림자 숏'); assert.equal(k.short[1], '기록만');
  const src = read('js/shortshadow.js');
  assert.doesNotMatch(src, /^import /m, '다른 모듈 안 읽음 (순환 import 없음)');
  assert.doesNotMatch(src, /broker|propose\(|approve\(|\.sell\(|\.buy\(|fetch\(/);
  assert.ok(read('sw.js').includes("'js/shortshadow.js'"));
  assert.match(read('index.html'), /id="shortcard"/);
});
