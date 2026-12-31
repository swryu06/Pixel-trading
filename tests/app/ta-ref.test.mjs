// 🧪 v196 지표 검산: trading-signals (시험용만 · tests/app/tools/ta-ref.mjs 로 만든 fixtures/ta-ref.json) 와 1e-6 안에서 같은지
//  우리 계산 셋: ① setups.js prep (5분봉 자리) ② setupsx.js (새 자리 지표) ③ ta.js upstreamIndicators (TradingAgents 지표 · vendor/upstream.mjs)
//  일부러 다른 약속(convention)은 그 약속과 같은 기준 값으로 비교:
//   · prep ATR = TR 14개 단순 평균 (와일더 아님) → trading-signals ATR(14, SMA) · prep RSI = 커틀러(단순 평균) → RSI(14, SMA)
//   · upstream EMA·MACD 는 첫 n개 단순 평균에서 시작 · ATR 은 봉 1..n TR 로 시작 → 시작값만 다르고 같은 식이라 앞쪽(씨앗 영향 < 1e-9)을 지난 뒤 비교 + 시작값이 다르다는 것도 확인
//   · VWAP 은 앱이 최근 48봉 창 → 마지막 48봉만 넣은 VWAP
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { prep } from '../../app/js/setups.js';
import { emaFirst, macdArr, atrW, rsiW, stochRsi, superTrend, ichimoku } from '../../app/js/setupsx.js';
import { upstreamIndicators, mfi, obvSlope } from '../../app/js/ta.js';

const R = JSON.parse(readFileSync(new URL('./fixtures/ta-ref.json', import.meta.url), 'utf8'));
const n = R.n, F = k => Float64Array.from(R.bars, b => b[k]);
const S = { n, t: Float64Array.from({ length: n }, (_, i) => i * 5), o: F('o'), h: F('h'), l: F('l'), c: F('c'), v: F('v'), u: 5 };
const TOL = 1e-6;
const near = (a, b, what) => { const d = Math.abs(a - b), s = Math.max(1, Math.abs(b)); assert.ok(Number.isFinite(a) && d / s <= TOL, `${what}: ${a} vs ${b} (상대 ${d / s})`); };
// ref[i] 가 있는 곳 (from 이후) 모두 비교 · 비교한 칸 수 돌려줌
const cmp = (mine, ref, what, from = 0, pick = x => x) => { let k = 0; for (let i = from; i < n; i++) { const r = ref[i] == null ? null : pick(ref[i]); if (r == null) continue; near(mine[i], r, `${what}[${i}]`); k++; } assert.ok(k > 100, `${what}: 비교 ${k}칸`); return k; };

test('🧪 지표 기준 값 파일: trading-signals · 600봉 · 앱에는 안 들어감', () => {
  assert.match(R.src, /^trading-signals 8\.\d+\.\d+ \(MIT\)/); assert.equal(R.bars.length, 600);
  const sw = readFileSync(new URL('../../app/sw.js', import.meta.url), 'utf8');
  assert.ok(!/trading-signals/.test(sw), 'SW 목록에 없음');
  assert.ok(!existsSync(new URL('../../node_modules/trading-signals', import.meta.url)), 'node_modules 안 넣음');
  for (const f of ['app/js/setups.js', 'app/js/setupsx.js', 'app/js/ta.js']) assert.ok(!/trading-signals['"/]/.test(readFileSync(new URL('../../' + f, import.meta.url), 'utf8').replace(/\/\/.*$/gm, '')), `${f} 가 불러오지 않음`);
});

test('🧪 setups prep: EMA 9·20·50 (첫 값 시작) · ATR(14 단순) · RSI(14 커틀러) · 볼린저(20·2) · VWAP(48봉)', () => {
  const I = prep(S);
  cmp(I.e9, R.ema9, 'EMA9'); cmp(I.e20, R.ema20, 'EMA20'); cmp(I.e50, R.ema50, 'EMA50');
  cmp(I.atr, R.atrS14, 'ATR 단순', 14); // 봉 0 TR(고가−저가)은 안 씀 → 14부터 같은 창
  assert.ok(Math.abs(I.atr[100] - R.atrW14[100]) > 1e-6, '약속: 와일더 ATR 와는 다름 (단순 평균)');
  cmp(I.rsi, R.rsiS14, 'RSI 커틀러');
  assert.ok(Math.abs(I.rsi[100] - R.rsiW14[100]) > 1e-6, '약속: 와일더 RSI 와는 다름 (커틀러)');
  cmp(I.mid, R.bb20, '볼린저 가운데', 0, r => r.m); cmp(I.up, R.bb20, '볼린저 위', 0, r => r.u);
  for (const { i, v } of R.vwap48) near(I.vw[i], v, `VWAP48[${i}]`);
});

test('🧪 setupsx: EMA(첫 값) · MACD(12·26·9) · 와일더 ATR·RSI · 스토캐스틱 RSI · 슈퍼트렌드(10·3) · 일목(9·26·52)', () => {
  cmp(emaFirst(S.c, n, 20), R.ema20, 'emaFirst 20');
  const m = macdArr(S.c, n);
  cmp(m.line, R.macd, 'MACD', 0, r => r.m); cmp(m.sig, R.macd, 'MACD 시그널', 0, r => r.s); cmp(m.hist, R.macd, 'MACD 히스토그램', 0, r => r.h);
  cmp(atrW(S, 14), R.atrW14, '와일더 ATR14'); cmp(atrW(S, 10), R.atrW10, '와일더 ATR10');
  cmp(rsiW(S.c, n, 14), R.rsiW14, '와일더 RSI14');
  cmp(stochRsi(S.c, n).raw, R.stochRsi14, '스토캐스틱 RSI');
  const st = superTrend(S);
  cmp(st.line, R.superTrend, '슈퍼트렌드 선', 0, r => r.supertrend);
  for (let i = 0; i < n; i++) if (R.superTrend[i]) assert.equal(st.up[i], R.superTrend[i].trend === 'BULLISH' ? 1 : 0, `슈퍼트렌드 방향[${i}]`);
  const ic = ichimoku(S);
  cmp(ic.conv, R.ichimoku, '전환선', 0, r => r.conversion); cmp(ic.base, R.ichimoku, '기준선', 0, r => r.base);
  cmp(ic.sa, R.ichimoku, '선행 A', 0, r => r.spanA); cmp(ic.sb, R.ichimoku, '선행 B', 0, r => r.spanB);
  // 구름은 26봉 밀어서: 봉 i 구름 = 봉 i−26 선행 값 (미래 봉 안 씀)
  for (let i = 80; i < n; i++) { near(ic.ca[i], R.ichimoku[i - 26].spanA, `구름 A[${i}]`); near(ic.cb[i], R.ichimoku[i - 26].spanB, `구름 B[${i}]`); }
});

test('🧪 ta.js upstreamIndicators: 와일더 RSI · 볼린저 · 느린 스토캐스틱 그대로 · EMA·MACD·ATR 은 단순 평균 시작이라 앞쪽 지나서 같음', () => {
  const c = R.bars.map(b => ({ open: b.o, high: b.h, low: b.l, close: b.c, t: '' }));
  const U = upstreamIndicators(c).columns, from = 300;
  cmp(U.rsi_14, R.rsiW14, 'RSI');
  cmp(U.bb_middle_20, R.bb20, 'BB 가운데', 0, r => r.m); cmp(U.bb_upper_20, R.bb20, 'BB 위', 0, r => r.u); cmp(U.bb_lower_20, R.bb20, 'BB 아래', 0, r => r.l);
  cmp(U.stoch_k_14_3, R.stoch, '스토캐스틱 K', 0, r => r.k); cmp(U.stoch_d_14_3, R.stoch, '스토캐스틱 D', 0, r => r.d);
  cmp(U.ema_20, R.ema20, 'EMA20', from); cmp(U.ema_50, R.ema50, 'EMA50', from);
  cmp(U.macd_12_26_9, R.macd, 'MACD', from, r => r.m); cmp(U.macd_signal_12_26_9, R.macd, 'MACD 시그널', from, r => r.s);
  cmp(U.atr_14, R.atrW14, 'ATR', from);
  // 약속 확인: 시작값은 다름 (단순 평균 시작 · 봉 0 TR 안 씀)
  assert.ok(Math.abs(U.ema_20[19] - R.ema20[19]) > 1e-6, 'EMA 단순 평균 시작'); assert.equal(U.ema_20[18], null);
  assert.ok(Math.abs(U.atr_14[14] - R.atrW14[14]) > 1e-6, 'ATR 봉 1..14 시작');
});

test('🧪 ta.js 나머지 (🔧 v196 검사): ADX·±DI(와일더 · 시작값만 다름) · ROC16(%) · %B · 밴드 폭(%) · MACD 히스토그램 · mfi() · obvSlope 의 OBV', () => {
  const c = R.bars.map(b => ({ open: b.o, high: b.h, low: b.l, close: b.c, volume: b.v, t: '' }));
  const U = upstreamIndicators(c).columns, from = 300;
  // 약속: ROC·밴드 폭은 % (×100) · DI 는 0~100 (trading-signals 는 0~1)
  cmp(U.roc_16, R.roc16.map(x => (x == null ? null : x * 100)), 'ROC16 %');
  cmp(U.bb_percent_b_20, R.pb20, '%B'); cmp(U.bb_bandwidth_20, R.bbw20.map(x => (x == null ? null : x * 100)), '밴드 폭 %');
  cmp(U.macd_histogram_12_26_9, R.macd, 'MACD 히스토그램', from, r => r.h);
  cmp(U.adx_14, R.adx14, 'ADX14', from, r => r.a); cmp(U.plus_di_14, R.adx14, '+DI', from, r => r.p * 100); cmp(U.minus_di_14, R.adx14, '−DI', from, r => r.m * 100);
  assert.ok(Math.abs(U.adx_14[40] - R.adx14[40].a) > 1e-6, '약속: ADX 시작값은 다름 (앞쪽 지나면 같음)');
  let k = 0; for (let i = 20; i < n; i += 7) { if (R.mfi14[i] == null) continue; near(mfi(c.slice(0, i + 1)), R.mfi14[i], `MFI14[${i}]`); k++; } assert.ok(k > 50);
  // obvSlope: 마지막 13봉 OBV(기준 값 OBV 의 차) 직선 기울기 ÷ 최근 48봉 평균 거래량
  for (const e of [100, 250, 599]) {
    const ys = []; for (let i = e - 11; i <= e; i++) ys.push(R.obv[i] - R.obv[e - 12]);
    const m = ys.length, mx = (m - 1) / 2, my = ys.reduce((s, y) => s + y, 0) / m; let sxy = 0, sxx = 0; for (let i = 0; i < m; i++) { sxy += (i - mx) * (ys[i] - my); sxx += (i - mx) ** 2; }
    const vs = R.bars.slice(e - 47, e + 1).map(b => b.v), avg = vs.reduce((s, v) => s + v, 0) / vs.length;
    near(obvSlope(c.slice(0, e + 1)), Math.max(-20, Math.min(20, sxy / sxx / avg)), `obvSlope[${e}]`);
  }
});
