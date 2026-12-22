// 🧪 v196 지표 검산 값 만들기 (시험용만 · 앱에 안 넣음)
//  trading-signals (MIT) 로 같은 봉에 기준 값을 계산해 tests/app/fixtures/ta-ref.json 에 씀 → ta-ref.test.mjs 가 우리 계산과 1e-6 안에서 비교
//  쓰는 법: node tests/app/tools/ta-ref.mjs <trading-signals 폴더 경로> [출력 파일]
//   예: npm i --prefix /tmp/ts trading-signals@8.4.1 → node tests/app/tools/ta-ref.mjs /tmp/ts/node_modules/trading-signals
//  봉: 고정 씨앗(LCG) 600개 · 값은 소수 6자리로 반올림한 봉으로 계산 (파일에 같은 값이 들어감)
import { writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dir = process.argv[2];
if (!dir) { console.error('쓰는 법: node tests/app/tools/ta-ref.mjs <trading-signals 폴더> [출력]'); process.exit(1); }
const out = process.argv[3] || resolve(dirname(fileURLToPath(import.meta.url)), '../fixtures/ta-ref.json');
const TS = await import(pathToFileURL(resolve(dir, 'dist/index.js')).href);
const pkg = JSON.parse(await import('node:fs').then(fs => fs.readFileSync(resolve(dir, 'package.json'), 'utf8')));

// 고정 씨앗 봉 (오르내림 · 추세 바뀜 · 거래량 들쭉날쭉)
let seed = 196;
const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
const N = 600, r6 = x => Math.round(x * 1e6) / 1e6, bars = [];
let px = 1000;
for (let i = 0; i < N; i++) {
  const drift = Math.sin(i / 37) * 0.002 + (i > 300 && i < 360 ? -0.004 : 0), o = px;
  const c = o * (1 + drift + (rnd() - 0.5) * 0.012), h = Math.max(o, c) * (1 + rnd() * 0.004), l = Math.min(o, c) * (1 - rnd() * 0.004);
  bars.push({ o: r6(o), h: r6(h), l: r6(l), c: r6(c), v: r6(100 + rnd() * 900 + (i % 50 === 0 ? 3000 : 0)) });
  px = c;
}
const run = (mk, feed, pick = x => x) => { const ind = mk(), res = []; for (const b of bars) { const r = ind.update(feed(b), false); res.push(r == null ? null : pick(r)); } return res; };
const rr = x => (x == null || !Number.isFinite(+x) ? null : +(+x).toPrecision(15));
const col = a => a.map(rr);
const P = b => b.c, HLC = b => ({ high: b.h, low: b.l, close: b.c }), HLCV = b => ({ high: b.h, low: b.l, close: b.c, volume: b.v });

const ref = {
  src: `trading-signals ${pkg.version} (MIT) · 시험용만`, n: N, bars,
  ema9: col(run(() => new TS.EMA(9), P)), ema20: col(run(() => new TS.EMA(20), P)), ema50: col(run(() => new TS.EMA(50), P)),
  sma20: col(run(() => new TS.SMA(20), P)),
  rsiW14: col(run(() => new TS.RSI(14), P)), rsiS14: col(run(() => new TS.RSI(14, TS.SMA), P)),
  atrW14: col(run(() => new TS.ATR(14), HLC)), atrS14: col(run(() => new TS.ATR(14, TS.SMA), HLC)), atrW10: col(run(() => new TS.ATR(10), HLC)),
  tr: col(run(() => new TS.TR(), HLC)),
  macd: run(() => new TS.MACD(new TS.EMA(12), new TS.EMA(26), new TS.EMA(9)), P, r => ({ m: rr(r.macd), s: rr(r.signal), h: rr(r.histogram) })),
  bb20: run(() => new TS.BollingerBands(20, 2), P, r => ({ u: rr(r.upper), m: rr(r.middle), l: rr(r.lower) })),
  stoch: run(() => new TS.StochasticOscillator({ kPeriod: 14, kSlowingPeriod: 3, dPeriod: 3 }), HLC, r => ({ k: rr(r.stochK), d: rr(r.stochD) })),
  stochRsi14: col(run(() => new TS.StochasticRSI(14), P)),
  superTrend: run(() => new TS.SuperTrend({ interval: 10, multiplier: 3 }), HLC, r => r),
  ichimoku: run(() => new TS.IchimokuCloud({ conversionInterval: 9, baseInterval: 26, spanBInterval: 52 }), b => ({ high: b.h, low: b.l }), r => r),
  // VWAP: 앱은 최근 48봉 창 → 마지막 48봉만 넣은 trading-signals VWAP (끝 5곳)
  // 🔧 v196 검사: features 가 쓰는 칸도 (ADX·+DI·−DI · ROC16 · %B · 밴드 폭 · MFI14 · OBV)
  adx14: run(() => new TS.ADX(14), HLC, r => r), // pdi·mdi 는 아래에서 따로
  roc16: col(run(() => new TS.ROC(16), P)), pb20: col(run(() => new TS.PercentB(20, 2), P)), bbw20: col(run(() => new TS.BollingerBandsWidth(new TS.BollingerBands(20, 2)), P)),
  mfi14: col(run(() => new TS.MFI(14), HLCV)), obv: col(run(() => new TS.OBV(2), HLCV)),
  vwap48: [N - 1, N - 50, N - 123, 200, 48].map(e => { const v = new TS.VWAP(); let r = null; for (let i = e - 47; i <= e; i++) r = v.update(HLCV(bars[i]), false); return { i: e, v: rr(r) }; }),
};
{ const ind = new TS.ADX(14); ref.adx14 = bars.map(b => { const r = ind.update(HLC(b), false); return r == null ? null : { a: rr(r), p: rr(ind.pdi), m: rr(ind.mdi) }; }); }
for (const k of ['superTrend', 'ichimoku']) ref[k] = ref[k].map(r => (r == null ? null : Object.fromEntries(Object.entries(r).map(([a, b]) => [a, typeof b === 'number' ? rr(b) : b]))));
writeFileSync(out, JSON.stringify(ref));
console.log(`썼음: ${out} (${N}봉 · ${Object.keys(ref).length}칸)`);
