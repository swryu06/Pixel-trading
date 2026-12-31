// 🔧 민재 코드 강화: 점수판 기록 ti · 예전 줄 붙이기 · 💰 돈 기준 기준 숫자 조정 · 📐 학습 공식(규칙 무게 + 새 입력) · 0.25 단위 · 📈 크기 표 · 계산표 · 카드
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { taroTi, tiInp, TI, taroMeets, meetSkill, skillDiff, blocksOf, ruleScore, taroLearnFit, taroLearnNow, taroLearnUse, taroLearnInfo, taroLearnCard, taroWeightText, _resetTaroLearn, TL, TL_KEY } from '../../app/js/tarolearn.js';
import { taroInp, taroScore, taroItem, taroFeat, taroRules, taroNew, knobs, KNOBS, TARO_RULES, TARO_NEW } from '../../app/js/codecrew.js';
import { tuneAnalyst, tuneTaro, runTune, tuneState, checkRevert, rescore, flips, TARO_TUNE, TUNE } from '../../app/js/tune.js';
import { meetStat } from '../../app/js/scorelearn.js';
import { taroMap, taroScale, taroCard } from '../../app/js/taropromo.js';
import { save, load, DEFAULT_SETTINGS } from '../../app/js/store.js';
Object.assign(DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
import { runResearch } from '../../app/js/agents.js';

const K0 = knobs('TARO_CODE', null);
const T0 = Date.parse('2026-11-01T00:00:00Z'), iso = ms => new Date(ms).toISOString();
const rng = seed => { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
const r2 = x => +x.toFixed(2);
// 민재 코드 입력 하나 (기록과 같은 자릿수)
const inpOf = (U, N) => ({ sc: true, ret5m: r2(N() * 0.3), ret15m: r2(N() * 0.6 + 0.2), up10: Math.floor(U() * 11), valX: r2(Math.exp(N() * 0.5)), pos: Math.round(U() * 100), ema: U() < 0.5, macd: Math.sign(N()), rsi: +(50 + N() * 12).toFixed(1), down1h: U() < 0.2,
  vw: r2(N() * 0.8), r30: r2(N()), atr: +(0.3 + U() * 0.4).toFixed(3), bo: r2(N() * 0.6), sp: +(U() * 0.3).toFixed(3) });
// 가짜 점수판 기록: 회의마다 후보 3개 · xr = 시장 흐름 + sig(입력) + 잡음 · ti 로 기록 (ti: false 면 예전 줄처럼 ti 없음)
function world({ meets = 200, seed = 1, sig = () => 0, noise = 0.6, gapMin = 20, start = T0, ti = true, mk = null }) {
  const U = rng(seed), N = () => Math.sqrt(-2 * Math.log(U() || 1e-9)) * Math.cos(2 * Math.PI * U()), out = [];
  for (let m = 0; m < meets; m++) {
    const at = iso(start + m * gapMin * 60e3), mkt = N() * 0.5;
    for (let j = 0; j < 3; j++) {
      const x = mk ? mk(U, N, j, m) : inpOf(U, N);
      out.push({ src: 'TEAM', at, market: 'KRW-' + j, total: 1, need: 1, xr: +(mkt + sig(x, m) + noise * N()).toFixed(3), ...(ti ? { ti: taroTi(x) } : {}), _x: x });
    }
  }
  return out;
}
// 실제처럼 이어지는 세계 (검증 지적: 이웃 회의가 같이 움직임): 코인 6개 중 후보 3개(회의마다 30% 하나 바꿈) · 숫자 AR(1) ρ · 15분마다 회의
//  xr = 겹치는 15분 충격 4개 합(1시간) + 시장 + sig · _m = 회의 번호
function acWorld({ meets = 600, seed = 1, sig = () => 0, rho = 0.9, gapMin = 15 }) {
  const U = rng(seed), N = () => Math.sqrt(-2 * Math.log(U() || 1e-9)) * Math.cos(2 * Math.PI * U()), cl = (x, a, b) => Math.max(a, Math.min(b, x));
  const Z = [...Array(6)].map(() => [...Array(14)].map(() => N())), e = [...Array(6)].map(() => [...Array(meets + 4)].map(() => N() * 0.3)), mk = [...Array(meets + 4)].map(() => N() * 0.3);
  let cand = [0, 1, 2]; const out = [];
  for (let m = 0; m < meets; m++) {
    for (const z of Z) for (let k = 0; k < 14; k++) z[k] = rho * z[k] + Math.sqrt(1 - rho * rho) * N();
    if (U() < 0.3) { const rest = [0, 1, 2, 3, 4, 5].filter(c => !cand.includes(c)); cand = cand.slice(); cand[Math.floor(U() * 3)] = rest[Math.floor(U() * rest.length)]; }
    const at = iso(T0 + m * gapMin * 60e3), mx = mk[m] + mk[m + 1] + mk[m + 2] + mk[m + 3];
    for (const c of cand) {
      const z = Z[c], x = { sc: true, ret5m: r2(0.3 * z[0]), ret15m: r2(0.6 * z[1] + 0.2), up10: cl(Math.round(5 + 2.5 * z[2]), 0, 10), valX: r2(Math.exp(0.5 * z[3])), pos: cl(Math.round(50 + 30 * z[4]), 0, 100), ema: z[5] > 0, macd: Math.sign(z[6]), rsi: +(55 + 12 * z[7]).toFixed(1), down1h: z[8] < -0.85,
        vw: r2(0.8 * z[9]), r30: r2(z[10]), atr: +cl(0.5 + 0.1 * z[11], 0.1, 2).toFixed(3), bo: r2(0.6 * z[12]), sp: +cl(0.15 + 0.08 * z[13], 0, 1).toFixed(3) };
      out.push({ src: 'TEAM', at, market: 'KRW-' + c, total: 1, need: 1, xr: +(mx + e[c][m] + e[c][m + 1] + e[c][m + 2] + e[c][m + 3] + sig(x)).toFixed(3), ti: taroTi(x), _m: m, _x: x });
    }
  }
  return out;
}
// 앱처럼 차례로 다시 배움: every 회의마다 · 결과는 4회의(1시간) 뒤에 앎 · 지난 상태(on · 고정한 후보) 이어 받음 → 쓴 시간 비율 · 쓰는 동안 다음 회의 실제 상관(학습 vs 기본 규칙)
function replay(list, { from = 150, every = 8, lag = 4 } = {}) {
  const M = list.at(-1)._m + 1, dm = a => { const m = a.reduce((t, x) => t + x, 0) / a.length; return a.map(x => x - m); };
  let st = null, on = 0, tot = 0; const A = [], B = [], Y = [];
  for (let m = from; m < M; m += every) {
    const v = taroLearnFit(list.filter(p => p._m <= m - lag), K0, st, T0 + m * 15 * 60e3);
    st = { on: v.on, cand: v.cand, use: v.use }; tot++; // 🧪 v226.15 앱처럼 고정 무게(use)도 이어 받음
    if (!v.on) continue;
    on++;
    for (let q = m + 1; q < Math.min(M, m + 1 + every); q++) { const rows = list.filter(p => p._m === q); A.push(...dm(rows.map(p => taroScore(p._x, K0, v).score))); B.push(...dm(rows.map(p => taroScore(p._x, K0).score))); Y.push(...rows.map(p => p.xr)); }
  }
  const cr = xs => { const mx = xs.reduce((t, x) => t + x, 0) / xs.length, my = Y.reduce((t, x) => t + x, 0) / Y.length; let a = 0, b = 0, c = 0; xs.forEach((x, i) => { a += (x - mx) * (Y[i] - my); b += (x - mx) ** 2; c += (Y[i] - my) ** 2; }); return b && c ? a / Math.sqrt(b * c) : 0; };
  return { on: on / tot, fwA: Y.length ? cr(A) : null, fwB: Y.length ? cr(B) : null };
}

test('🔧 기록 ti: 짧은 숫자 배열 · 다시 풀면 같은 점수 · 스윙은 안 남김 · 끝의 빈 칸 뺌 · 점수판 1,100줄이 80KB 안', () => {
  const U = rng(3), N = () => Math.sqrt(-2 * Math.log(U() || 1e-9)) * Math.cos(2 * Math.PI * U());
  let bytes = 0;
  for (let i = 0; i < 1100; i++) {
    const x = inpOf(U, N), ti = taroTi(x), back = tiInp(ti);
    bytes += JSON.stringify(ti).length + 6; // "ti":…,
    for (const K of [K0, { ret15: 0.255, valX: 1.275, rsiHot: 65 }]) {
      assert.equal(ruleScore(back, K), taroScore(x, K).score);
      assert.deepEqual(taroFeat(back, K), taroFeat(x, K).map(v => (v === 0 ? 0 : v)), '−0 은 0 으로 저장');
    }
  }
  assert.ok(bytes < 80e3, `점수판 1,100줄 ti ${bytes}바이트`);
  assert.equal(TI.length, 14);
  const sc = taroInp({ market: 'KRW-A', ticker: { price: 1010 }, f: { trend1h: 'down' }, book: { spreadPct: 0.08 }, sim: { boxHi: 1000, atr5: 0.5 },
    sf: { price: 1010, ret5m: 0.31, ret15m: 0.62, ret30m: 1.2, upBars10m: 7, value5mVsAvg: 2.21, posIn60mRangePct: 100, vsVwap60mPct: 0.85, m5: { aboveEma20: true, macdHist: 0.00012, rsi14: 61.3, atrPct: 0.412 } } });
  assert.deepEqual([sc.vw, sc.r30, sc.atr, sc.bo, sc.sp], [0.85, 1.2, 0.412, 1, 0.08], '새 입력: VWAP 거리 · 30분 · 5분봉 ATR · 박스 상단 대비 % · 호가 차이');
  assert.deepEqual(taroTi(sc), [0.31, 0.62, 7, 2.21, 100, 1, 1, 61.3, 1, 0.85, 1.2, 0.412, 1, 0.08]);
  assert.equal(taroTi(taroInp({ market: 'KRW-A', f: { atrPct: 1 } }, false)), null, '스윙(차트 점수만) 줄은 안 남김');
  assert.equal(taroTi(null), null);
  assert.deepEqual(taroTi({ sc: true, ret5m: 0.1, ret15m: 0.2 }), [0.1, 0.2, null, null, null, null, null, null, 0], '끝의 빈 칸은 뺌 (1시간 하락은 늘 0/1)');
  const nb = taroInp({ market: 'KRW-A', ticker: { price: 1000 }, sf: { ret15m: 0.2, posIn60mRangePct: 40 } });
  assert.deepEqual([nb.vw, nb.r30, nb.atr, nb.bo, nb.sp], [null, null, null, null, null], '없는 새 입력은 null');
});

test('🔧 새 입력은 기본 규칙 점수를 안 바꿈 (무게 0) · 학습용 숫자는 잘라서 · 박스 없으면 1시간 범위 100% = 돌파', () => {
  const base = { sc: true, ret5m: 0.3, ret15m: 0.6, up10: 7, valX: 2, pos: 70, ema: true, macd: 1, rsi: 60, down1h: false };
  const s0 = taroScore(base, K0);
  const s1 = taroScore({ ...base, vw: 2.9, r30: 4, atr: 0.2, bo: 0.8, sp: 0.5 }, K0);
  assert.equal(s1.score, s0.score); assert.deepEqual(s1.calc, s0.calc, '계산표도 그대로');
  assert.deepEqual(taroNew({ ...base, vw: 9, r30: -9, atr: 0.1, bo: -0.2, sp: 3 }), { VW: 3, R30: -5, NM: 4, BO: 0, SP: 1 });
  assert.deepEqual(taroNew({ ...base, pos: 100 }), { VW: null, R30: null, NM: null, BO: 1, SP: null }, '박스 없으면 1시간 범위 100% 를 돌파로');
  assert.equal(taroNew({ ...base, pos: 99 }).BO, 0);
  assert.equal(taroNew({ ...base, ret15m: 0.6, atr: 0.3 }).NM, 2, '15분 0.6% ÷ ATR 0.3% = 2배');
  assert.deepEqual(TARO_RULES, ['R15', 'UP10', 'VAL', 'EMA', 'MACD', 'RSI', 'TOP', 'DOWN']); assert.deepEqual(TARO_NEW, ['VW', 'R30', 'NM', 'BO', 'SP']);
  assert.deepEqual(taroRules(base, K0).map(r => r.d), [0.5, 0.5, 0.5, 0.25, 0.25, 0, 0, 0]);
});

test('🔧 예전 줄 붙이기: ti 없는 점수판 줄은 민재(코드) 예측 줄 inp 를 회의 시각+코인으로 · ti 가 있으면 ti · 스윙·채점 전·후보 1개 회의는 뺌', () => {
  const x1 = { sc: true, ret5m: 0.1, ret15m: 0.5, up10: 6, valX: 2, pos: 50, ema: true, macd: 0.001, rsi: 55, down1h: false };
  const x2 = { ...x1, ret15m: -0.7, rsi: 80 };
  const list = [
    { src: 'TEAM', at: 'A', market: 'KRW-1', xr: 0.3 }, { src: 'TEAM', at: 'A', market: 'KRW-2', xr: -0.2 }, { src: 'TEAM', at: 'A', market: 'KRW-3', xr: 0 }, // 예전 줄 (ti 없음)
    { src: 'TARO_CODE', at: 'A', market: 'KRW-1', score: 1, inp: x1 }, { src: 'TARO_CODE', at: 'A', market: 'KRW-2', score: -1, inp: x2 }, // KRW-3 은 코드 줄 없음 → 빠짐
    { src: 'TEAM', at: 'B', market: 'KRW-1', xr: 0.1, ti: taroTi(x2) }, { src: 'TEAM', at: 'B', market: 'KRW-2', xr: 0.2, ti: taroTi(x1) },
    { src: 'TARO_CODE', at: 'B', market: 'KRW-1', inp: x1 }, // ti 가 있으면 ti 우선
    { src: 'TEAM', at: 'C', market: 'KRW-1', xr: 0.1 }, { src: 'TEAM', at: 'C', market: 'KRW-2', xr: 0.2 },
    { src: 'TARO_CODE', at: 'C', market: 'KRW-1', inp: { sc: false, q: 2 } }, { src: 'TARO_CODE', at: 'C', market: 'KRW-2', inp: { sc: false, q: 1 } }, // 스윙
    { src: 'TEAM', at: 'D', market: 'KRW-1', xr: null, ti: taroTi(x1) }, { src: 'TEAM', at: 'D', market: 'KRW-2', xr: 0.1, ti: taroTi(x1) }, // 채점 전 한 줄 → 후보 1개
  ];
  const G = taroMeets(list);
  assert.deepEqual(G.map(g => g.at), ['A', 'B']);
  assert.deepEqual(G[0].rows.map(r => [r.m, r.y, ruleScore(r.x, K0)]), [['KRW-1', 0.3, ruleScore(x1, K0)], ['KRW-2', -0.2, ruleScore(x2, K0)]]);
  assert.equal(G[1].rows[0].x.ret15m, -0.7, 'B 회의 KRW-1 은 ti (x2)');
  assert.equal(taroMeets(list, 1).length, 1, '최근 회의만');
});

// 💰 돈 기준 조정용 세계: 회의마다 후보 3개 · 0번 후보만 5분봉 RSI 70 (지금 기준 75 아래라 벌점 없음) → 실제로 hot 만큼 덜 오름
//  나머지 숫자는 기준과 멀어 다른 기준을 바꿔도 점수가 안 바뀜 (ret15m 0.6 · 거래대금 2.5배 · RSI 50)
const flat = (j, rsi) => ({ sc: true, ret5m: 0.2, ret15m: 0.6, up10: 5, valX: 2.5, pos: 50, ema: null, macd: null, rsi, down1h: false });
//  180회의 (20분마다 = 60시간): 최근 1/3 = 60회의 · 2시간 칸 10개 이상 (💰 조정은 t 를 2시간 칸으로 셈)
const hotWorld = (o = {}) => world({ meets: 180, seed: 9, noise: 0.4, mk: (U, N, j) => flat(j, j === 0 ? 70 : 50), sig: (x, m) => (x.rsi === 70 ? (o.flip && m >= (o.flipAt ?? 120) ? 0.6 : -0.6) : 0), ...o });

test('💰 돈 기준 조정: 같은 회의 순위를 실제로 낫게 하는 기준(RSI 과열 75 → 65)을 고름 · 회의 120번 전엔 기다림', () => {
  const r = tuneTaro(hotWorld(), K0);
  assert.ok(r.change, r.why);
  assert.deepEqual([r.change.key, r.change.from, r.change.to, r.change.money], ['rsiHot', 75, 65, 1], '75 × 0.85 = 63.75 → 범위 끝 65');
  assert.ok(r.change.gain > TARO_TUNE.margin && r.change.t >= 2 && r.change.t2 >= 2, JSON.stringify(r.change));
  assert.match(r.why, /💰 5분봉 과열 RSI 75 → 65: 같은 회의 후보 순위 실력\(규칙대로 팔았으면\) 180회의 다시 매기면 .* · t 는 2시간 칸\)/);
  assert.equal(tuneAnalyst(hotWorld(), 'TARO_CODE', K0).change.to, 65, 'tuneAnalyst 도 민재(코드)는 돈 기준');
  const few = tuneTaro(hotWorld({ meets: 119 }), K0);
  assert.equal(few.change, null); assert.match(few.why, /같은 회의 후보 비교 119\/120회의/);
  // 기준 하나 바꾼 점수로 회의마다 실력 차이: 점수가 늘 같으면 0
  const G = taroMeets(hotWorld());
  assert.ok(meetSkill(G, x => ruleScore(x, K0)).every(m => m.k === 0), '지금 기준으론 세 후보 점수가 같아 실력 0');
  assert.equal(skillDiff(G, x => ruleScore(x, K0), x => ruleScore(x, K0)).mean, 0);
});

test('💰 방향 적중률만 오르는 기준은 안 바꿈 (회의 후보를 다 같이 올리는 기준 = 순위 그대로)', () => {
  // 회의마다 세 후보 모두 15분 +0.28% (기준 0.3 → 0.255 로 낮추면 다 같이 +0.5) · 시장이 오르는 회의가 대부분 → 방향은 더 맞힘
  const list = world({ meets: 150, seed: 4, noise: 0.3, mk: () => ({ ...flat(0, 50), valX: 1, ret15m: 0.28 }), sig: () => 0.6 });
  const r = tuneTaro(list, K0);
  assert.equal(r.change, null, r.why); assert.match(r.why, /💰 지금 기준이 가장 나음/);
  // 예전 방향 적중률 채점이면 15분 기준을 낮췄을 것 (말 안 함 → 맞음이 대부분)
  const dir = list.map(p => ({ src: 'TARO_CODE', at: p.at, market: p.market, inp: p._x, ret: p.xr }));
  const K1 = { ...K0, ret15: 0.255 }, a = rescore(dir, 'TARO_CODE', K0), b = rescore(dir, 'TARO_CODE', K1), f = flips(dir, 'TARO_CODE', K0, K1);
  assert.equal(a.said, 0); assert.ok(b.hit > 80 && b.dec >= 100, JSON.stringify(b));
  assert.ok(f.b - f.c >= Math.max(TUNE.minFlip, 2 * Math.sqrt(f.b + f.c)), '예전 기준이면 통과했을 짝 비교: ' + JSON.stringify(f));
  assert.equal(skillDiff(taroMeets(list), x => ruleScore(x, K0), x => ruleScore(x, K1)).mean, 0, '순위 실력 차이 0');
});

test('💰 걸어가며 확인: 앞 2/3에서 좋아 보여도 최근 1/3(40회의↑)에서 t 2 이상 확인 안 되면 안 바꿈 · 잡음으론 거의 안 바꿈', () => {
  const r = tuneTaro(hotWorld({ flip: true }), K0); // 최근 60회의는 과열 후보가 오히려 더 오름
  assert.equal(r.change, null); assert.match(r.why, /💰 5분봉 과열 RSI 75 → 65: 앞 120회의에선 순위 실력 \+[\d.]+ \(t [\d.]+\)였지만 최근 60회의\(2시간 칸 1\d개\)에선 확인 안 됨/);
  const weak = tuneTaro(hotWorld({ flip: true, flipAt: 150 }), K0); // 최근 1/3 의 절반만 거꾸로 → t 2 미만
  assert.equal(weak.change, null, weak.why);
  const short = tuneTaro(hotWorld({ meets: 180, gapMin: 10 }), K0); // 같은 180회의라도 10분마다면 최근 1/3 이 2시간 칸 10개 미만 → 안 바꿈
  assert.equal(short.change, null); assert.match(short.why, /2시간 칸 [5-9]개\)에선 확인 안 됨/);
  let ch = 0;
  for (let s = 1; s <= 15; s++) if (tuneTaro(world({ meets: 200, seed: s }), K0).change) ch++;
  assert.ok(ch <= 1, `잡음에서 ${ch}/15번 바꿈`);
});

test('💰 t 는 2시간 칸으로 (이웃 회의가 같이 움직여도 t 가 부풀지 않음) · 이어지는 잡음 세계에서 1,000회의 동안 거의 안 바꿈', () => {
  // 2시간 칸마다 같은 회의 8번(15분마다)이 똑같이 반복 → 회의 단위로 세면 t 가 √8배 부풀지만 칸 단위면 칸 하나씩 센 것과 같음
  const one = hotWorld({ meets: 60, seed: 31, noise: 1.2, gapMin: 120 }), rep8 = one.flatMap(p => [...Array(8)].map((_, k) => ({ ...p, at: iso(Date.parse(p.at) + k * 15 * 60e3) })));
  const f0 = x => ruleScore(x, K0), f1 = x => ruleScore(x, { ...K0, rsiHot: 65 });
  const G8 = taroMeets(rep8, 1e9), a = skillDiff(taroMeets(one), f0, f1), b = skillDiff(G8, f0, f1);
  assert.deepEqual([a.n, a.blocks, b.n, b.blocks], [60, 60, 480, 60]);
  assert.equal(b.t, a.t, '칸 단위 t 는 그대로'); assert.equal(b.mean, a.mean);
  const byMeet = meetStat(meetSkill(G8, f1).map((x, i) => ({ at: x.at, d: x.k - meetSkill(G8, f0)[i].k })), 0);
  assert.ok(byMeet.t > a.t * 2.5, `회의 단위로 셌다면 t ${byMeet.t} (칸 단위 ${a.t})`);
  assert.equal(blocksOf(G8), 60); assert.equal(blocksOf(G8.slice(0, 9)), 2);
  // 이어지는 잡음 세계(코인·숫자·1시간 결과가 이웃 회의와 겹침): 12회의마다 다시 조정 · 바꾸면 40회의 확인
  let moved = 0;
  for (let s = 1; s <= 8; s++) {
    const L = acWorld({ meets: 1000, seed: s });
    let cur = K0, hold = 0, ch = 0;
    for (let m = 120; m < 1000; m += 12) { if (m < hold) continue; const r = tuneTaro(L.filter(p => p._m <= m - 4), cur); if (r.change) { ch++; cur = { ...cur, [r.change.key]: r.change.to }; hold = m + 40; } }
    if (ch) moved++;
  }
  assert.ok(moved <= 1, `이어지는 잡음 세계 8개 중 ${moved}개에서 기준을 바꿈`);
  // 진짜로 RSI 65 이상이 덜 오르는 이어지는 세계에선 결국 RSI 과열 기준을 낮춤
  let found = 0;
  for (let s = 1; s <= 4; s++) {
    const L = acWorld({ meets: 1000, seed: s, sig: x => (x.rsi >= 65 ? -0.3 : 0) });
    for (let m = 120; m < 1000; m += 12) { const r = tuneTaro(L.filter(p => p._m <= m - 4), K0); if (r.change) { if (r.change.key === 'rsiHot' && r.change.to < 75) found++; break; } }
  }
  assert.ok(found >= 3, `진짜 신호 세계 4개 중 ${found}개에서 RSI 과열 기준을 낮춤`);
});

test('💰 runTune: 재윤·헌재·하준·리스크 조정은 그대로 · 민재(코드)는 돈 기준으로 바꾸고 새 회의 40번 확인 · 나빠졌으면 되돌림', () => {
  const prev = load('tune', null);
  try {
    // 재윤: 예전 테스트와 같은 기록 (거래대금 1.75배 + 상승이 실제로 오름 → 2 → 1.7)
    const diana = [];
    for (let i = 0; i < 40; i++) diana.push({ src: 'DIANA', at: iso(T0 + i * 60e3), inp: { imb: 0, spread: 0.05, valX: 2.5, ret5m: 0.3 }, ret: i % 2 ? 0.5 : -0.5 });
    for (let i = 0; i < 30; i++) diana.push({ src: 'DIANA', at: iso(T0 + (40 + i) * 60e3), inp: { imb: 0, spread: 0.05, valX: 1.75, ret5m: 0.3 }, ret: 0.6 });
    const hot = hotWorld(), all = [...diana, ...hot];
    for (const who of ['DIANA', 'LEVI', 'TAPE']) assert.deepEqual(tuneAnalyst(all, who, knobs(who, null)), tuneAnalyst(diana, who, knobs(who, null)), `${who}: 점수판 기록이 섞여도 그대로`);
    assert.deepEqual(tuneAnalyst(diana, 'DIANA', knobs('DIANA', null)).change.to, 1.7);
    save('tune', { knobs: {}, log: [], lastN: 0, base: {} }); save('exitSim', {});
    const now = Date.parse(hot.at(-1).at) + 3600e3, ch = runTune(all, 3, now);
    assert.deepEqual(ch.map(c => [c.who, c.key, c.to]).sort(), [['DIANA', 'valX', 1.7], ['TARO_CODE', 'rsiHot', 65]]);
    const st = tuneState();
    assert.equal(st.knobs.TARO_CODE.rsiHot, 65); assert.equal(knobs('TARO_CODE').rsiHot, 65);
    assert.deepEqual([st.base.TARO_CODE.key, st.base.TARO_CODE.from, st.base.TARO_CODE.to], ['rsiHot', 75, 65]);
    assert.ok(st.log.some(l => l.who === 'TARO_CODE' && /💰/.test(l.why)));
    // 확인 중: 새 회의 0/40번 → 안 건드림
    assert.deepEqual(runTune(all, 6, now + 60e3).filter(c => c.who === 'TARO_CODE'), []);
    assert.match(tuneState().last.find(x => x.who === 'TARO_CODE').why, /💰 5분봉 과열 RSI 75 → 65 확인 중 \(바꾼 뒤 새 회의 0\/40번 · 2시간 칸 0\/5개\)/);
    // 바꾼 뒤 40회의: 과열 후보가 오히려 더 오름 → 되돌림
    const after = hotWorld({ meets: 40, seed: 21, start: now + 120e3, flip: true, flipAt: 0 });
    const rv = checkRevert([...all, ...after], tuneState());
    assert.equal(rv.length, 1); assert.deepEqual([rv[0].who, rv[0].key, rv[0].to], ['TARO_CODE', 'rsiHot', 75]); assert.match(rv[0].why, /되돌림: 바꾼 뒤 40회의에서 같은 회의 순위 실력이 예전 기준보다 -/);
    const ch2 = runTune([...all, ...after], 9, now + 7200e3);
    assert.ok(ch2.some(c => c.who === 'TARO_CODE' && c.to === 75)); assert.equal(knobs('TARO_CODE').rsiHot, 75);
    // 바꾼 뒤 40회의가 그대로 좋으면 확인 끝 (기준 유지 · 확인 표시 지움)
    save('tune', { knobs: { TARO_CODE: { rsiHot: 65 } }, log: [], lastN: 0, base: { TARO_CODE: { at: now, key: 'rsiHot', from: 75, to: 65 } } });
    const good = hotWorld({ meets: 40, seed: 22, start: now + 120e3 }), s2 = tuneState();
    assert.deepEqual(checkRevert([...all, ...good], s2), []); assert.equal(s2.base.TARO_CODE, undefined);
  } finally { save('tune', prev); save('exitSim', {}); }
});

// 📐 학습 세계: 1시간 VWAP 거리(vw)가 실제로 결과를 가름 (멀리 위면 덜 오름) · 앞 200회의(20분마다)로 시험 → 뒤 회의로 확인
const vwWorld = (seed, o = {}) => world({ meets: 200, seed, sig: x => -0.25 * x.vw, ...o });
const upto = (list, m) => list.filter(p => Date.parse(p.at) < T0 + m * 20 * 60e3);

test('📐 학습 공식 1단계(시험): 새 입력(VWAP 거리)이 진짜 결과를 가르면 무게 고정(후보) · 바로는 안 씀 · 아무 관계 없으면 후보도 안 됨 · 자료 적으면 기다림', () => {
  let cand = 0, neg = 0, off = 0;
  for (let s = 1; s <= 10; s++) {
    const v = taroLearnFit(vwWorld(s), K0, null);
    if (v.step === 'cand' && v.cand && !v.on) cand++; if (v.w.VW < -0.3) neg++;
    const z = taroLearnFit(world({ meets: 200, seed: 100 + s }), K0, null);
    if (z.step === 'off' && !z.on && !z.cand) off++;
  }
  assert.ok(cand >= 8, `VWAP 세계에서 후보 ${cand}/10`); assert.ok(neg >= 9, `VWAP 무게 − ${neg}/10`);
  assert.ok(off >= 9, `잡음 세계에서 꺼짐 ${off}/10`);
  const v = taroLearnFit(vwWorld(3), K0, null, 5), L = vwWorld(3);
  assert.equal(v.on, false, '1단계 통과만으론 안 씀'); assert.equal(v.step, 'cand');
  assert.equal(v.n, 600); assert.equal(v.m, 200); assert.equal(v.te, 180); assert.equal(v.mix, 0.75);
  assert.ok(v.rTest >= TL.minR && v.rTest > v.rRule + TL.margin && v.t >= TL.z && v.d > 0 && v.blocks >= TL.minB, JSON.stringify([v.rTest, v.rRule, v.d, v.t, v.blocks]));
  assert.deepEqual(v.cand, { at: Date.parse(L.at(-1).at), w: v.w, mu: v.mu, mix: 0.75 }, '고정: 마지막 회의 시각 · 전체로 배운 무게');
  assert.match(v.why, /🔎 학습 \+[\d.]+ vs 기본 규칙 [-+][\d.]+ \(최근 180건 시험 · 짝 비교 \+[\d.]+ t [\d.]+ · 2시간 칸 1\d개\) → 시험 통과 · 무게를 고정하고 새 회의 40번\(2시간 칸 8개\)에서 한 번 더 확인되면 씀/);
  assert.deepEqual(Object.keys(v.w), [...TARO_RULES, ...TARO_NEW]); assert.deepEqual(Object.keys(v.mu), TARO_NEW);
  assert.ok(Object.values(v.w).every(w => Math.abs(w) <= TL.wMax));
  assert.deepEqual(taroLearnFit(vwWorld(3), K0, null, 5), v, '같은 입력 → 같은 결과 (난수 없음)');
  const z = taroLearnFit(world({ meets: 200, seed: 101 }), K0, null);
  assert.match(z.why, /→ 확실히 낫지 않아 기본 규칙 \(상관이 기본 규칙보다 \+0\.03 넘게 · 0\.05 이상 · 짝 비교 t 2 이상 · 2시간 칸 8개 이상이면 후보\)/);
  // 자료가 적으면 기다림 (후보 150건 · 회의 50번)
  const few = taroLearnFit(vwWorld(3, { meets: 49 }), K0, null);
  assert.equal(few.on, false); assert.match(few.why, /같은 회의 후보 147\/150건 · 회의 49\/50번/);
  // 예전 줄(ti 없음 · 민재(코드) 예측 줄 inp 에 새 입력 없음)은 새 입력이 회의 평균(0)으로 채워져 VWAP 를 못 배움
  const old = vwWorld(3, { ti: false }).flatMap(p => [p, { src: 'TARO_CODE', at: p.at, market: p.market, inp: { ...p._x, vw: undefined, r30: undefined, atr: undefined, bo: undefined, sp: undefined } }]);
  const vo = taroLearnFit(old, K0, null);
  assert.equal(vo.n, 600, '예전 줄도 붙여서 씀'); assert.equal(vo.w.VW, 0); assert.equal(vo.on, false, vo.why); assert.equal(vo.cand, null);
});

test('📐 학습 공식 2단계(확인): 고정한 무게를 그 뒤 새 회의로만 한 번 판정 · 진짜 신호면 씀 · 잡음으로 배운 무게는 버림 · 모자라면 기다림', () => {
  let on = 0, drop = 0;
  for (let s = 1; s <= 10; s++) {
    const L = vwWorld(s, { meets: 300 }), a = taroLearnFit(upto(L, 200), K0, null);
    if (a.cand && taroLearnFit(L, K0, { on: false, cand: a.cand }).on) on++;
    // 잡음 세계: 1단계를 억지로 통과시켜(전체로 배운 무게를 고정) 새 회의 100번으로 확인 → 대부분 버림
    const N = world({ meets: 300, seed: 100 + s }), z = taroLearnFit(upto(N, 200), K0, null);
    const c = { at: Date.parse(upto(N, 200).at(-1).at), w: z.w, mu: z.mu, mix: z.mix };
    if (taroLearnFit(N, K0, { on: false, cand: c }).step === 'drop') drop++;
  }
  assert.ok(on >= 6, `VWAP 세계에서 새 회의로 확인돼 씀 ${on}/10`); assert.ok(drop >= 9, `잡음으로 배운 무게 버림 ${drop}/10`);
  const L = vwWorld(3, { meets: 300 }), a = taroLearnFit(upto(L, 200), K0, null);
  const w20 = taroLearnFit(upto(L, 220), K0, { on: false, cand: a.cand });
  assert.equal(w20.on, false); assert.equal(w20.step, 'cand'); assert.deepEqual(w20.cand, a.cand, '확인 전까지 고정한 무게 그대로');
  assert.match(w20.why, /🔎 시험 통과한 학습 공식\(무게 고정\) 확인 중: 새 회의 20\/40번 · 2시간 칸 4\/8개 \(그동안 기본 규칙\)/);
  const b = taroLearnFit(L, K0, { on: false, cand: a.cand });
  assert.equal(b.on, true, b.why); assert.equal(b.step, 'on'); assert.equal(b.cand, null); assert.equal(b.conf.n, 100); assert.ok(b.conf.t >= TL.z && b.conf.mean > 0 && b.conf.r >= TL.minR, JSON.stringify(b.conf));
  assert.match(b.why, /✓ 새 회의 100번에서도 확인 \(학습 \+[\d.]+ vs 기본 규칙 [-+][\d.]+ · 짝 비교 \+[\d.]+ t [\d.]+\) → 학습 공식 75% 섞어 씀/);
  assert.deepEqual([b.w, b.mu, b.mix], [a.cand.w, a.cand.mu, a.cand.mix], '🧪 v226.15 확인을 통과한 고정 무게 그대로 씀 (전체로 다시 배운 무게 아님)');
  assert.deepEqual(b.use, { at: a.cand.at, w: a.cand.w, mu: a.cand.mu, mix: a.cand.mix });
  const N = world({ meets: 300, seed: 101 }), z = taroLearnFit(upto(N, 200), K0, null), d = taroLearnFit(N, K0, { on: false, cand: { at: Date.parse(upto(N, 200).at(-1).at), w: z.w, mu: z.mu, mix: z.mix } });
  assert.equal(d.on, false); assert.equal(d.cand, null); assert.match(d.why, /새 회의 100번에서 확인 안 됨 .* → 기본 규칙 \(후보 버림 · 시험부터 다시\)/);
  assert.equal(taroLearnFit(N, K0, { on: false, cand: { at: NaN, w: z.w } }).step, 'off', '시각 없는 후보는 무시');
});

test('📐 쓰는 중 유지: 짝 비교 평균 ≥ 0 · t > −1 · 상관 > 0 일 때만 · 기본 규칙보다 못하거나 상관이 0 이하면 끔 (기본 규칙이 더 낮아도)', () => {
  // 결과가 기본 규칙 점수를 그대로 따르는 세계 → 학습 공식과 기본 규칙이 비슷 (쓰던 중이면 어떤 때는 유지 · 어떤 때는 끔)
  const ruleW = s => world({ meets: 200, seed: s, sig: x => 0.3 * ruleScore(x, K0) });
  let kept = null, back = null;
  for (let s = 1; s <= 12 && !(kept && back); s++) {
    const v = taroLearnFit(ruleW(s), K0, true);
    if (!kept && v.kept) kept = s;
    if (!back && v.step === 'back') back = s;
  }
  assert.ok(kept && back, JSON.stringify([kept, back]));
  const a0 = taroLearnFit(ruleW(kept), K0, false), a1 = taroLearnFit(ruleW(kept), K0, { on: true });
  assert.equal(a0.on, false, '안 쓰던 중이면 같은 기록으로도 안 켬'); assert.equal(a0.cand, null);
  assert.equal(a1.on, true); assert.equal(a1.kept, true); assert.ok(a1.d >= 0 && a1.t > TL.offT && a1.rTest > 0);
  assert.match(a1.why, /✓ .* → 쓰는 중이라 계속 75% 섞어 씀 \(짝 비교가 −가 되거나 상관 0 이하면 끔\)/);
  const b1 = taroLearnFit(ruleW(back), K0, { on: true });
  assert.equal(b1.on, false); assert.ok(b1.d < 0 || b1.t <= TL.offT); assert.match(b1.why, /기본 규칙보다 못해 기본 규칙으로 돌아감 \(다시 쓰려면 시험·확인 처음부터\)/);
  // 검증 지적: 학습 상관이 − 인데 기본 규칙이 더 낮아서 유지되던 경우 → 이제 끔
  let floor = null;
  for (let s = 201; s <= 240 && !floor; s++) { const v = taroLearnFit(world({ meets: 200, seed: s }), K0, true); if (v.d >= 0 && v.t > TL.offT && v.rTest <= 0 && v.rRule < v.rTest) floor = v; }
  assert.ok(floor, '학습 상관 ≤ 0 · 기본 규칙은 더 낮음 · 짝 비교는 + 인 기록 (예전 유지 조건 "학습 ≥ 기본 규칙"이면 계속 썼을 것)');
  assert.equal(floor.on, false); assert.equal(floor.step, 'back');
});

test('📐 앱처럼 차례로 (10분마다 다시 배움 · 상태 이어 받음 · 이어지는 기록): 잡음·기본 규칙이 정답인 세계에선 거의 안 켜짐 · 진짜 VWAP 신호면 켜지고 실제로 더 잘 고름', () => {
  const run = (sig, n, rho = 0.9) => [...Array(n)].map((_, i) => replay(acWorld({ meets: 600, seed: i + 1, sig, rho })));
  const noise = run(() => 0, 5), rule = run(x => 0.12 * ruleScore(x, K0), 5), avg = r => r.reduce((t, x) => t + x.on, 0) / r.length;
  assert.ok(noise.filter(r => r.on > 0).length <= 1 && avg(noise) < 0.03, '잡음: ' + noise.map(r => r.on.toFixed(2)));
  assert.ok(rule.filter(r => r.on > 0).length <= 1 && avg(rule) < 0.03, '기본 규칙이 정답: ' + rule.map(r => r.on.toFixed(2)));
  const vw = run(x => -0.25 * x.vw, 3, 0);
  assert.ok(vw.every(r => r.on > 0.2), 'VWAP: ' + vw.map(r => r.on.toFixed(2)));
  assert.ok(vw.every(r => r.fwA > r.fwB + 0.05), '켜진 동안 다음 회의 실제 상관: ' + vw.map(r => `${r.fwA.toFixed(3)} vs ${r.fwB.toFixed(3)}`));
});

test('📐 점수: −2~+2 로 자르고 0.25 단위 (기본 규칙은 0.5 단위 그대로) · 📈 점수판 크기 표(taroMap)는 0.25 단위·섞인 점수도 순서대로', () => {
  const U = rng(5), N = () => Math.sqrt(-2 * Math.log(U() || 1e-9)) * Math.cos(2 * Math.PI * U());
  const big = { w: Object.fromEntries([...TARO_RULES, ...TARO_NEW].map(k => [k, 3])), mu: { VW: 0, R30: 0, NM: 0, BO: 0, SP: 0 }, mix: 0.9 };
  const odd = { w: { ...big.w, R15: 0.37, VW: -0.61 }, mu: big.mu, mix: 0.43 };
  for (let i = 0; i < 300; i++) {
    const x = inpOf(U, N);
    for (const L of [big, odd]) { const s = taroScore(x, K0, L).score; assert.ok(s >= -2 && s <= 2 && Number.isInteger(s * 4), String(s)); }
    assert.ok(Number.isInteger(taroScore(x, K0).score * 2));
  }
  // 학습 섞인 점수(0.25 단위)와 기본 규칙(0.5 단위)이 섞인 코드 점수 → AI 크기 표
  const rows = [...Array(400)].map((_, i) => { const c = Math.round((N() * 0.8) * (i % 2 ? 4 : 2)) / (i % 2 ? 4 : 2); return { a: Math.round(Math.max(-2, Math.min(2, c + N() * 0.5)) * 2) / 2, c: Math.max(-2, Math.min(2, c)) }; });
  const map = taroMap(rows), avg = a => a.reduce((t, x) => t + x, 0) / a.length;
  assert.ok(map.some(([c]) => c * 4 % 2 !== 0), '0.25 칸이 표에 있음');
  assert.ok(map.every(([c, y], i) => !i || (c > map[i - 1][0] && y >= map[i - 1][1])), '순서 그대로 (작아지지 않음)');
  assert.ok(Math.abs(avg(rows.map(r => taroScale(map, r.c))) - avg(rows.map(r => r.a))) < 0.01, '맞춘 값 평균 = AI 평균');
  const [p, q] = map.slice(3, 5), mid = (p[0] + q[0]) / 2;
  assert.equal(taroScale(map, mid), +((p[1] + q[1]) / 2).toFixed(2), '칸 사이는 직선');
});

test('📐 계산표: 학습 공식을 쓸 땐 규칙마다 학습 무게와 점수 · 새 입력 줄 · 섞은 합계 (안 쓸 땐 예전 그대로)', () => {
  const x = { sc: true, ret5m: 0.3, ret15m: 0.6, up10: 7, valX: 2, pos: 70, ema: true, macd: 1, rsi: 60, down1h: false, vw: 1.5, r30: 0.8, atr: 0.3, bo: 0.2, sp: 0.05 };
  const plain = taroScore(x, K0);
  assert.equal(plain.score, 2);
  assert.deepEqual(plain.calc.at(-1), '합계 +2 → +2점');
  assert.ok(plain.calc.every(l => !/학습/.test(l)));
  const L = { w: { R15: 1.2, UP10: 0.8, VAL: 1, EMA: 0, MACD: 0.5, RSI: 1, TOP: 1, DOWN: 1, VW: -0.6, R30: 0, NM: 0.1, BO: 0, SP: 0 }, mu: { VW: 0.3, R30: 0, NM: 0.5, BO: 0.5, SP: 0.1 }, mix: 0.5 };
  const s = taroScore(x, K0, L);
  assert.equal(s.calc[0], '15분 +0.6% (기준 +0.3% 이상 +0.5, −0.5% 이하 −0.5) → +0.5점 × 학습 무게 1.2 = +0.6점');
  assert.equal(s.calc[3], '5분봉 EMA20 위 → +0.25점 × 학습 무게 0 = 0점');
  assert.ok(s.calc.includes('1시간 평균가(VWAP)와 거리 +1.5% (평균 0.3%) × 학습 무게 -0.6 → -0.72점'), s.calc.join('\n'));
  assert.ok(s.calc.includes('15분 움직임 ÷ 5분봉 ATR +2배 (평균 0.5배) × 학습 무게 0.1 → +0.15점'));
  assert.ok(s.calc.includes('1시간 박스 돌파 돌파 (평균 0.5) × 학습 무게 0 → 0점'));
  // 규칙 학습 합계 0.6+0.4+0.5+0+0.125+0+0+0 = 1.625 · 새 입력 −0.72+0.15 = −0.57 → 1.055 · 기본 2 와 반반 → 1.53 → 1.5
  assert.equal(s.calc.at(-1), '기본 규칙 합계 +2 · 학습 공식 +1.06 → 학습 50% 섞음 +1.53 → +1.5점 (−2~+2, 0.25 단위)');
  assert.equal(s.score, 1.5);
  assert.ok(s.ev.some(e => /1시간 평균가\(VWAP\)와 거리 \+1\.5% \(학습 -0\.72점\)/.test(e)), '크게 움직인 새 입력은 근거에도');
  assert.equal(taroItem({ market: 'KRW-A', ticker: { price: 1000 }, sf: { ret15m: 0.6, ret5m: 0.3, upBars10m: 7, value5mVsAvg: 2, posIn60mRangePct: 70, vsVwap60mPct: 1.5, m5: { aboveEma20: true, macdHist: 1, rsi14: 60 } } }, true, K0, L).score, taroScore({ ...x, ret30m: undefined, r30: null, atr: null, bo: null, sp: null }, K0, L).score);
  assert.equal(taroScore({ sc: false, q: 3 }, K0, L).score, 1.5, '스윙(차트 점수)은 학습 공식 안 씀');
});

test('📐 폰 저장 · 10분 기억 · 기준 숫자가 바뀌면 다시 배움 · 고정한 후보도 저장 · 회의 자료(taroLearnUse)는 확인돼 쓸 때만', () => {
  const prev = load('preds', []), prevL = load(TL_KEY, null), prevT = load('tune', null);
  try {
    save(TL_KEY, null); save('tune', null); _resetTaroLearn();
    const L = vwWorld(3, { meets: 300 });
    save('preds', upto(L, 200));
    const v = taroLearnNow(null, 1000);
    assert.equal(v.on, false); assert.equal(v.step, 'cand');
    const st = load(TL_KEY, null);
    assert.deepEqual(Object.keys(st).sort(), ['at', 'cand', 'mix', 'mu', 'n', 'on', 'rRule', 'rTest', 'use', 'w']);
    assert.equal(st.on, false); assert.equal(st.n, 600); assert.equal(st.at, 1000); assert.deepEqual(st.cand, v.cand, '고정한 후보 저장');
    assert.ok(JSON.stringify(st).length < 1000, '작게 저장: ' + JSON.stringify(st).length);
    assert.equal(taroLearnUse(2000), null, '후보(확인 중)는 안 씀');
    save('preds', L); // 자료가 바뀌어도 10분 안엔 그대로
    assert.equal(taroLearnNow(null, 1000 + 9 * 60e3), v);
    const v2 = taroLearnNow(null, 1000 + 11 * 60e3); // 10분 지나면 다시 → 저장된 후보를 새 회의 100번으로 확인
    assert.equal(v2.on, true, v2.why); assert.equal(v2.step, 'on'); assert.equal(load(TL_KEY, null).cand, null); assert.equal(load(TL_KEY, null).on, true);
    const u = taroLearnUse(1000 + 12 * 60e3);
    assert.deepEqual(Object.keys(u).sort(), ['mix', 'mu', 'w']); assert.equal(u.mix, 0.75); assert.equal(u.w.VW, v2.w.VW); assert.deepEqual(u.w, v.cand.w, '🧪 고정 무게'); assert.deepEqual(load(TL_KEY, null).use.w, v.cand.w);
    save('tune', { knobs: { TARO_CODE: { rsiHot: 65 } } }); // 기준 숫자가 바뀌면 바로 다시
    const v3 = taroLearnNow(null, 1000 + 12.5 * 60e3);
    assert.notEqual(v3, v2); assert.equal(v3.was, true, '쓰던 중인가는 폰 저장값');
    save('tune', null); save(TL_KEY, { on: false }); save('preds', world({ meets: 200, seed: 101 })); // 처음부터 (쓰던 중 아님) → 잡음 기록이면 기본 규칙
    const v4 = taroLearnNow(null, 1000 + 25 * 60e3);
    assert.equal(v4.on, false, v4.why); assert.equal(load(TL_KEY, null).on, false); assert.equal(load(TL_KEY, null).at, 1000 + 25 * 60e3); assert.equal(load(TL_KEY, null).cand, null);
    assert.equal(taroLearnUse(1000 + 26 * 60e3), null, '꺼지면 기본 규칙 (10분 기억 안)');
  } finally { save('preds', prev); save(TL_KEY, prevL); save('tune', prevT); _resetTaroLearn(); }
});

// ── 회의 (가짜 AI) ──
const SCALP_CFG = { ...DEFAULT_SETTINGS, stfPlan: 'off', style: 'scalp' };
const pick = (m, name, sf, extra = {}) => ({ market: m, name, ticker: { price: 1000, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price: 1000 }, sf, q: 0, sim: { boxHi: 990, atr5: 0.4 }, book: { spreadPct: 0.06 }, ...extra });
const SF = (vw) => ({ price: 1000, m5: { atrPct: 0.4, rsi14: 55, aboveEma20: true, macdHist: 1 }, ret5m: 0.3, ret15m: 0.6, ret30m: 0.9, upBars10m: 7, value5mVsAvg: 2.2, posIn60mRangePct: 70, vsVwap60mPct: vw });
function fakeLLM() {
  return { async ask({ who }) {
    if (who === 'VIBE') return { json: { regime: 'risk_off', summary: '조심', evidence: [], items: [] } };
    if (who === 'NOVA') { const j = { summary: '', mood: '', news: [], items: [] }; return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' }; }
    if (who === 'TARO') return { json: { summary: 'AI 민재', items: [{ market: 'KRW-AAA', score: 1, view: 'AI', evidence: ['AI 근거 1'] }, { market: 'KRW-BBB', score: 1, view: 'AI', evidence: ['AI 근거 1'] }] } };
    if (who === 'DIANA' || who === 'LEVI') return { json: { summary: who, items: [] } };
    throw new Error('토론까지 가면 안 됨: ' + who);
  } };
}
const mctx = (extra = {}) => ({
  cfg: { ...SCALP_CFG, codeCrew: false }, snap: { picks: [pick('KRW-AAA', '에이', SF(2)), pick('KRW-BBB', '비비', SF(-1))], market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-20', agentLessons: () => [], needConf: 65, weights: {},
  newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }), ...extra,
});
const io = () => { const said = [], notes = []; return { said, notes, say: (a, t) => said.push([a, t]), busy() {}, note: (a, n) => notes.push([a, n]), recall: () => [] }; };

test('🔧 회의: 점수판 기록에 ti (⚡스캘핑) · 학습 공식(ctx.taroLearn)이 있으면 민재 코드 점수(TC)·계산표가 학습 공식 · 없으면 기본 규칙', async () => {
  const L = { w: { R15: 1, UP10: 1, VAL: 1, EMA: 1, MACD: 1, RSI: 1, TOP: 1, DOWN: 1, VW: -0.8, R30: 0, NM: 0, BO: 0, SP: 0 }, mu: { VW: 0, R30: 0, NM: 0, BO: 0, SP: 0 }, mix: 0.6 };
  const o0 = io(), r0 = await runResearch(fakeLLM(), mctx(), o0);
  const b = r0.board.find(x => x.market === 'KRW-AAA');
  assert.deepEqual(b.ti, [0.3, 0.6, 7, 2.2, 70, 1, 1, 55, 0, 2, 0.9, 0.4, 1.01, 0.06], '본 숫자 그대로 (박스 990 대비 +1.01%)');
  assert.equal(b.parts.TC, 2); assert.equal(r0.board.find(x => x.market === 'KRW-BBB').parts.TC, 2, '기본 규칙: 새 입력(VWAP)은 점수에 안 들어감');
  const o1 = io(), r1 = await runResearch(fakeLLM(), mctx({ taroLearn: L }), o1);
  const exp = m => taroScore(taroInp(mctx().snap.picks.find(p => p.market === m)), K0, L).score;
  assert.equal(r1.board.find(x => x.market === 'KRW-AAA').parts.TC, exp('KRW-AAA')); assert.equal(r1.board.find(x => x.market === 'KRW-BBB').parts.TC, exp('KRW-BBB'));
  assert.ok(exp('KRW-AAA') < exp('KRW-BBB'), 'VWAP 보다 멀리 위인 코인이 낮게');
  const tn = o1.notes.filter(([a]) => a === 'TARO').at(-1)[1];
  assert.ok(tn.sections.some(s => /코드 그림자 점수/.test(s.h) && s.items.some(i => /× 학습 무게 1 =/.test(i.t)) && s.items.some(i => /학습 60% 섞음/.test(i.t))), '민재 계산표에 학습 무게');
  const swing = await runResearch(fakeLLM(), mctx({ cfg: { ...DEFAULT_SETTINGS, stfPlan: 'off', style: 'swing', codeCrew: false } }), io());
  assert.ok(swing.board.every(x => !('ti' in x)), '스윙은 ti 안 남김');
  const eng = readFileSync(new URL('../../app/js/engine.js', import.meta.url), 'utf8');
  assert.match(eng, /src: 'TEAM'.*\.\.\.\(b\.ti \? \{ ti: b\.ti \} : \{\}\)/, '엔진이 점수판 기록에 ti 를 남김');
  assert.match(eng, /taroLearn: taroLearnUse\(\)/);
});

test('🔧 엔진 회의 자료: 학습 공식이 시험·확인을 통과했을 때만 ctx.taroLearn', async () => {
  const prev = load('preds', []), prevL = load(TL_KEY, null);
  try {
    const { Engine } = await import('../../app/js/engine.js');
    const e = new Engine(new Proxy({}, { get: () => () => {} }));
    Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp' });
    e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
    const snap = { scalpRef: true, picks: [], market: {} };
    const L = vwWorld(3, { meets: 300 }), cand = taroLearnFit(upto(L, 200), K0, null).cand;
    save(TL_KEY, { on: false, cand }); _resetTaroLearn(); save('preds', upto(L, 220));
    assert.equal(e.meetCtx(snap, e.ph()).taroLearn, null, '후보 확인 중엔 기본 규칙');
    save(TL_KEY, { on: false, cand }); _resetTaroLearn(); save('preds', L);
    const c = e.meetCtx(snap, e.ph());
    assert.ok(c.taroLearn && c.taroLearn.mix === 0.75 && c.taroLearn.w.VW < 0, JSON.stringify(c.taroLearn)); assert.deepEqual(c.taroLearn.w, cand.w, '🧪 확인한 고정 무게');
    save(TL_KEY, null); _resetTaroLearn(); save('preds', world({ meets: 200, seed: 101 }));
    assert.equal(e.meetCtx(snap, e.ph()).taroLearn, null);
  } finally { save('preds', prev); save(TL_KEY, prevL); _resetTaroLearn(); }
});

test('🔧 카드: "🔧 코드 민재 학습" 칸 (지금 공식 · 시험 상관 · 무게 쉬운 말 · 돈 기준 조정 기록) · 이스케이프', () => {
  const W3 = vwWorld(3, { meets: 300 }), c = taroLearnFit(upto(W3, 200), K0, null), v = taroLearnFit(W3, K0, { on: false, cand: c.cand });
  const info = { L: v, last: '💰 지금 기준이 가장 나음', log: { at: '2026-12-20T03:00:00Z', who: 'TARO_CODE', why: '💰 5분봉 과열 RSI 75 → 65: …' } };
  const h = taroLearnCard(info);
  for (const s of ['🔧 코드 민재 학습', '학습 공식 75% 섞음', `${v.rTest > 0 ? '+' : ''}${v.rTest} vs`, `학습 vs 기본 규칙 · 짝 비교 t ${v.t}`, '💰 돈 기준', '쓰는 무게', '15분 상승 ×', '1시간 평균가(VWAP)와 거리 1%당 -', '마지막 변경: 🔧 💰 5분봉 과열 RSI 75 → 65', '(12-20 12:00)', '새 회의 40번에서 한 번 더']) assert.ok(h.includes(s), s);
  const ch = taroLearnCard({ L: c }); // 시험 통과 · 확인 중
  assert.match(ch, /<b>기본 규칙 \(학습 공식 확인 중\)<\/b>/); assert.match(ch, /고정한 무게 \(확인 중 · 아직 안 씀\)/); assert.ok(ch.includes(taroWeightText(c.cand.w).join(' · ')));
  const off = taroLearnCard({ L: taroLearnFit(world({ meets: 200, seed: 101 }), K0, null) });
  assert.match(off, /<b>기본 규칙<\/b>/); assert.match(off, /배운 무게 \(아직 안 씀\)/); assert.match(off, /아직 바꾼 적 없음/);
  assert.match(taroLearnCard({}), /후보 0건 · 회의 0번/);
  assert.doesNotMatch(taroLearnCard({ L: { why: '<b>x</b>' }, last: '<i>' }), /<b>x<\/b>|<i>/);
  assert.equal(taroWeightText(null).length, 0); assert.equal(taroWeightText(v.w).length, 13);
  // 📈 카드 아래에 붙음 (없으면 예전 그대로)
  const p = { on: false, why: '', ev: { n: 0, blocks: 0, ic: {} } };
  assert.ok(taroCard(p, SCALP_CFG, info).includes('🔧 코드 민재 학습')); assert.ok(!taroCard(p, SCALP_CFG).includes('🔧 코드 민재 학습'));
  // taroLearnInfo: 폰 저장 조정 기록에서 민재(코드) 것만
  const prevT = load('tune', null);
  try {
    save('tune', { last: [{ who: 'DIANA', why: 'd' }, { who: 'TARO_CODE', why: '💰 t' }], log: [{ who: 'DIANA', why: 'x' }, { who: 'TARO_CODE', why: '💰 y', at: 'z' }] });
    const i2 = taroLearnInfo(); assert.equal(i2.last, '💰 t'); assert.equal(i2.log.why, '💰 y');
  } finally { save('tune', prevT); _resetTaroLearn(); }
  const main = readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /taroCard\(taroPromoNow\(engine\.cfg\), engine\.cfg, taroLearnInfo\(\)\)/);
  assert.match(readFileSync(new URL('../../app/README.md', import.meta.url), 'utf8'), /\*\*🔧 민재 코드 강화\*\*/);
  assert.match(readFileSync(new URL('../../app/sw.js', import.meta.url), 'utf8'), /'js\/tarolearn\.js'/);
});

test('🧪 v226.15 쓰는 중: 고정 무게(use) 그대로 쓰고, 유지 시험도 그 무게로 고정 뒤 새 회의에서 · 예전 저장값(use 없음)은 마지막 무게를 고정으로', () => {
  const L = vwWorld(3, { meets: 300 }), a = taroLearnFit(upto(L, 200), K0, null), b = taroLearnFit(L, K0, { on: false, cand: a.cand });
  assert.equal(b.on, true);
  const L2 = vwWorld(3, { meets: 420 }), k = taroLearnFit(L2, K0, { on: true, cand: null, use: b.use });
  assert.equal(k.on, true, k.why); assert.equal(k.step, 'kept');
  assert.deepEqual(k.w, a.cand.w, '10분마다 다시 배운 무게가 아니라 고정 무게'); assert.deepEqual(k.use, b.use);
  assert.ok(k.conf && k.conf.n > 100, '유지 시험은 고정 뒤 새 회의로'); assert.match(k.why, /고정 무게 · 고정 뒤 새 회의 \d+번/);
  // 고정 무게가 엉터리(거꾸로)면 고정 뒤 새 회의에서 끔
  const bad = { ...b.use, w: Object.fromEntries(Object.entries(b.use.w).map(([q, x]) => [q, -x])) };
  const kb = taroLearnFit(L2, K0, { on: true, use: bad });
  assert.equal(kb.on, false); assert.equal(kb.step, 'back'); assert.equal(kb.use, null);
  // 예전 저장값: { on, at, w, mu, mix } → 그 무게를 그때 고정한 것으로
  const lg = taroLearnFit(L2, K0, { on: true, at: b.use.at, w: b.use.w, mu: b.use.mu, mix: b.use.mix });
  assert.equal(lg.on, true); assert.deepEqual(lg.w, b.use.w); assert.deepEqual(lg.use, b.use);
});
