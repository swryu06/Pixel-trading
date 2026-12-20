// 🔧 코드 직원 자동 조정 v154: 우연(노이즈)으로는 안 바뀌고, 진짜 신호는 찾고, 확인 전엔 다시 안 건드리고, 성안 배수는 계단식으로 안 밀림
import test from 'node:test';
import assert from 'node:assert/strict';
import { tuneAnalyst, tuneRisk, tuneExit, exitTable, exitSimFor, knOf, flips, runTune, tuneState, TUNE } from '../../app/js/tune.js';
import { knobs, blitzPlan, blitzPct } from '../../app/js/codecrew.js';
import { save } from '../../app/js/store.js';

// 같은 결과가 나오게 씨앗 있는 난수
const rng = (seed = 7) => { const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; return { rnd, nrm: () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd()), U: (a, b) => a + (b - a) * rnd() }; };
const r2 = x => +x.toFixed(2);
const T0 = Date.parse('2026-12-01T00:00:00Z'), iso = ms => new Date(ms).toISOString();

const dianaInp = R => ({ imb: 0, spread: r2(R.U(0.02, 0.6)), valX: r2(Math.exp(R.nrm() * 0.6)), ret5m: r2(R.nrm() * 0.3), kimchi: r2(R.U(0, 4)), btcK: r2(R.U(0, 2)) });
const tapeInp = R => ({ n: 20, buyPct: Math.round(R.U(30, 80)), paceX: r2(R.U(0.5, 4)), whaleN: 0, depthRatio: r2(R.U(0.3, 3)) });
const rkInp = R => ({ sc: true, buy: Math.round(R.U(25, 75)), r15: r2(R.nrm() * 1.2 + 0.5), r5: r2(R.nrm() * 0.5), pos: Math.round(R.U(0, 100)), rsi: Math.round(R.U(35, 90)), r60: r2(R.nrm() * 1.5), valX: r2(Math.exp(R.nrm() * 0.6)), ema: R.rnd() < 0.5, spread: r2(R.U(0.02, 0.6)), imb: r2(R.U(-1, 1)), btc: r2(R.nrm() * 0.8) });

test('🎲 분석가: 아무 관계 없는 기록(노이즈)으로는 거의 안 바꿈 (예전엔 20~40%) · 심어 둔 진짜 신호는 찾음', () => {
  const R = rng(11), N = 100;
  for (const [who, gen] of [['DIANA', dianaInp], ['TAPE', tapeInp]]) {
    let ch = 0;
    for (let k = 0; k < N; k++) {
      const rows = Array.from({ length: 120 }, (_, i) => ({ src: who, at: iso(T0 + i * 6e4), inp: gen(R), ret: r2(R.nrm() * 0.6) }));
      if (tuneAnalyst(rows, who, knobs(who, null)).change) ch++;
    }
    assert.ok(ch / N < 0.1, `${who} 노이즈에서 ${ch}/${N}번 바꿈`);
  }
  // 거래대금 1.7~2배 + 5분 상승이면 실제로 오름 → 기준 2 → 1.7
  let ok = 0, wrong = 0;
  for (let k = 0; k < 30; k++) {
    const rows = Array.from({ length: 120 }, (_, i) => {
      const inp = dianaInp(R); if (R.rnd() < 0.25) { inp.valX = r2(R.U(1.7, 1.99)); inp.ret5m = r2(R.U(0.05, 0.5)); }
      const sig = inp.valX >= 1.7 && inp.valX < 2 && inp.ret5m > 0;
      return { src: 'DIANA', at: iso(T0 + i * 6e4), inp, ret: r2(sig ? 0.5 + R.nrm() * 0.3 : R.nrm() * 0.6) };
    });
    const c = tuneAnalyst(rows, 'DIANA', knobs('DIANA', null)).change;
    if (c?.key === 'valX' && c.to === 1.7) ok++; else if (c) wrong++;
  }
  assert.ok(ok >= 24 && wrong <= 2, `신호 찾음 ${ok}/30 · 엉뚱한 기준 ${wrong}`);
});

test('🎲 분석가: 앞 2/3에서 좋아 보여도 최근 1/3에서 확인 안 되면 안 바꿈 · 짝 비교는 b − c ≥ max(3, 2√(b+c))', () => {
  // 거래대금 1.75배 줄이 앞쪽에선 오르고(맞음) 최근엔 내림(틀림) → 앞에서 고른 1.7은 최근에서 확인 안 됨
  const rows = [];
  for (let i = 0; i < 40; i++) rows.push({ src: 'DIANA', at: iso(T0 + i * 6e4), inp: { imb: 0, spread: 0.05, valX: 2.5, ret5m: 0.3 }, ret: i % 2 ? 0.5 : -0.5 });
  for (let i = 0; i < 60; i++) rows.push({ src: 'DIANA', at: iso(T0 + (40 + i) * 6e4), inp: { imb: 0, spread: 0.05, valX: 1.75, ret5m: 0.3 }, ret: i < 27 ? 0.6 : -0.6 });
  const r = tuneAnalyst(rows, 'DIANA', knobs('DIANA', null));
  assert.equal(r.change, null);
  assert.match(r.why, /최근 33건에선 확인 안 됨/);
  // 짝 비교: 같은 줄을 두 기준으로 채점 (말 안 함 → 맞음은 나아짐, 맞음 → 말 안 함은 나빠짐)
  const K = knobs('DIANA', null);
  assert.deepEqual(flips(rows.slice(40, 67), 'DIANA', K, { ...K, valX: 1.7 }), { b: 27, c: 0, z: 5.2 });
  assert.deepEqual(flips(rows.slice(67), 'DIANA', K, { ...K, valX: 1.7 }), { b: 0, c: 33, z: -5.74 });
});

test('🎲 리스크 팀: 노이즈로는 거의 안 바꿈 (예전엔 절반) · 심어 둔 매도 쏠림 신호는 찾고 엉뚱한 기준은 거의 안 건드림', () => {
  const R = rng(5), rows = xrOf => Array.from({ length: 200 }, (_, i) => { const rk = rkInp(R); return { src: 'TEAM', at: iso(T0 + i * 6e4), rk, xr: r2(xrOf(rk)) }; });
  let ch = 0;
  for (let k = 0; k < 100; k++) if (tuneRisk(rows(() => R.nrm() * 0.6), knobs('RISK', null)).change) ch++;
  assert.ok(ch < 10, `노이즈에서 ${ch}/100번 바꿈`);
  // 시장가 매수 46% 이하가 실제로 나빴음 → 매도 쏠림 걸림 40 → 46
  let ok = 0, wrong = 0;
  for (let k = 0; k < 50; k++) {
    const c = tuneRisk(rows(x => R.nrm() * 0.6 - (x.buy <= 46 ? 0.6 : 0)), knobs('RISK', null)).change;
    if (c?.key === 'sell' && c.to === 46) ok++; else if (c) wrong++;
  }
  assert.ok(ok >= 20 && wrong <= 5, `신호 찾음 ${ok}/50 · 엉뚱한 기준 ${wrong}`);
  // 걸린 후보가 20건 안 되면 안 바꿈
  const few = Array.from({ length: 90 }, (_, i) => ({ src: 'TEAM', at: iso(T0 + i * 6e4), rk: { sc: true, spread: i % 10 === 9 ? 0.27 : 0.05 }, xr: i % 10 === 9 ? -0.8 : 0.3 }));
  assert.equal(tuneRisk(few, knobs('RISK', null)).change, null);
  assert.equal(TUNE.risk.minFlag, 20); assert.equal(TUNE.revertN, 40);
});

test('🔒 바꾼 기준은 확인(새 기록 40건)이 끝나기 전엔 다시 안 건드림 → 확인되면 다음 칸', () => {
  save('tune', { knobs: {}, log: [], lastN: 0, base: {} }); save('exitSim', {});
  // 거래대금 1.75배 · 1.5배 + 상승 줄이 실제로 오름 → 2 → 1.7, 그다음엔 1.7 → 1.44 를 원함
  const rows = Array.from({ length: 100 }, (_, i) => { const j = i % 10, valX = j < 4 ? 2.5 : j < 7 ? 1.75 : 1.5; return { src: 'DIANA', at: iso(T0 + i * 6e4), inp: { imb: 0, spread: 0.05, valX, ret5m: 0.3 }, ret: valX === 2.5 ? (i % 20 < 10 ? 0.5 : -0.5) : 0.6 }; });
  const now1 = T0 + 200 * 6e4;
  assert.equal(runTune(rows, 3, now1)[0].to, 1.7);
  assert.equal(tuneState().base.DIANA.to, 1.7);
  assert.equal(tuneAnalyst(rows, 'DIANA', knobs('DIANA')).change.to, 1.44); // 잠금이 없으면 또 바꿀 상황
  assert.deepEqual(runTune(rows, 6, now1 + 3600e3), []);
  assert.match(tuneState().last.find(x => x.who === 'DIANA').why, /확인 중 \(바꾼 뒤 새 기록 0\/40건\)/);
  assert.equal(knobs('DIANA').valX, 1.7);
  // 바꾼 뒤 40건 적중 60% (바꾸기 전 50%) → 확인 끝 → 다음 칸
  const fresh = Array.from({ length: 40 }, (_, i) => ({ src: 'DIANA', at: iso(now1 + (i + 1) * 6e4), hit: i % 5 < 3 }));
  const ch = runTune([...rows, ...fresh], 9, now1 + 7200e3);
  assert.equal(ch.length, 1); assert.equal(ch[0].to, 1.44);
  // 리스크 팀도 확인 중이면 안 건드림. 걸린 후보가 드물어도 새 후보 120건(40 × 3)이면 확인 끝
  save('tune', { knobs: { RISK: { btc: 0.85 } }, log: [], lastN: 0, base: { RISK: { at: T0, key: 'btc', from: 1, to: 0.85 } } });
  const team = n => Array.from({ length: n }, (_, i) => ({ src: 'TEAM', at: iso(T0 + (i + 1) * 6e4), rk: { sc: true, spread: 0.05 }, xr: 0.1 }));
  runTune(team(60), 3, T0 + 864e5);
  assert.ok(tuneState().base.RISK); assert.match(tuneState().last.find(x => x.who === 'RISK').why, /확인 중/);
  runTune(team(120), 6, T0 + 864e5);
  assert.equal(tuneState().base.RISK, undefined);
  save('tune', null);
});

// ── 성안 ───────────────────────────────────────────────────────────
const G = TUNE.exit.grid;
// 계획 때 배수 K로 산 거래 한 건의 9칸: 거래마다 공통 운(b) + 손절 절대 배수에 따른 차이 h + 작은 흔들림
const exitRec = (R, op, K, h, noise = 0.05) => { const v = { kn: { stopX: K.stopX, tgtX: K.tgtX }, op }, b = R.nrm() * 0.8; for (const sx of G) for (const tx of G) v[`${sx}|${tx}`] = +(b + h(K.stopX * sx) + R.nrm() * noise).toFixed(3); return v; };

test('🪜 성안: 예전 배수로 산 거래 표를 지금 배수에 또 곱하던 계단식 밀림(1 → 1.15 → 1.32 → 1.5)이 없음', () => {
  const R = rng(3), h = a => -1.5 * (a - 1.25) ** 2, m = {}; // 손절 절대 배수 1.25가 가장 좋음
  for (let i = 0; i < 60; i++) m[iso(T0 + i * 3600e3) + 'KRW-A'] = exitRec(R, T0 + i * 3600e3, { stopX: 1, tgtX: 1 }, h);
  save('exitSim', m); save('tune', { knobs: {}, log: [], lastN: 0, base: {} });
  const seen = [];
  for (let k = 0; k < 10; k++) { // 3거래마다 한 번, 새 거래 3건씩 (지금 배수로 계획)
    const now = T0 + (60 + 3 * k) * 3600e3;
    if (k) { const K = knobs('BLITZ'), mm = { ...m }; for (let j = 0; j < 3; j++) { const op = now - (3 - j) * 3600e3 + 60e3; mm[iso(op) + 'KRW-B'] = exitRec(R, op, K, h); } Object.assign(m, mm); save('exitSim', m); }
    runTune([], 3 * (k + 1), now);
    seen.push(knobs('BLITZ').stopX);
  }
  assert.deepEqual(seen.slice(0, 3), [1.15, 1.15, 1.15]); // 예전엔 1.15 → 1.32 → 1.5
  assert.ok(seen.every(x => x === 1.15), seen.join());
  const st = tuneState();
  assert.equal(st.log.filter(l => l.who === 'BLITZ').length, 1);
  assert.match(st.log[0].why, /손절 폭 배수 .* 1 → 1\.15: 지금 배수로 산 거래 60건을 다시 돌리면 손절 ×1\.25/);
  assert.equal(st.base.BLITZ, undefined); // 새 배수 거래 20건 넘게 모여 확인 끝 (1.15가 가장 나아 그대로)
  // 바꾼 직후엔 새 배수로 산 거래가 20건 모일 때까지 기다림 (그 전 거래는 안 셈)
  save('tune', { knobs: { BLITZ: { stopX: 1.15, tgtX: 1 } }, log: [], lastN: 0, base: { BLITZ: { at: T0 + 100 * 3600e3, key: 'stopX', from: 1, to: 1.15 } } });
  runTune([], 3, T0 + 101 * 3600e3);
  assert.match(tuneState().last.find(x => x.who === 'BLITZ').why, /바꾼 뒤 새 거래 0\/20건/);
  assert.ok(tuneState().base.BLITZ);
  save('tune', null); save('exitSim', {});
});

test('🪜 성안: 계획 배수(kn)가 없는 예전 기록은 안 씀 · 거래 하나가 크게 이긴 평균은 t < 2라 안 바꿈 · 노이즈로는 거의 안 바꿈', () => {
  const R = rng(9), h = a => -1.5 * (a - 1.25) ** 2;
  // 예전 기록 (kn 없음): 아무리 좋아 보여도 안 씀
  const legacy = {};
  for (let i = 0; i < 60; i++) { const v = exitRec(R, T0 + i * 3600e3, { stopX: 1, tgtX: 1 }, h); delete v.kn; legacy[iso(T0 + i * 3600e3)] = v; }
  assert.equal(exitTable(legacy, { stopX: 1, tgtX: 1 }).n, 0);
  assert.match(tuneExit({ stopX: 1, tgtX: 1 }, legacy).why, /0\/20건/);
  // 한 거래만 손절 ×1.25 칸이 +20%, 나머지는 조금씩 나쁨 → 평균은 높지만 짝지은 t 가 낮음
  const lucky = {};
  for (let i = 0; i < 45; i++) { const v = exitRec(R, T0 + i * 3600e3, { stopX: 1, tgtX: 1 }, () => 0, 0); for (const tx of G) v[`1.25|${tx}`] = +(v['1|1'] + (i === 3 ? 20 : -0.05)).toFixed(3); lucky[iso(T0 + i * 3600e3)] = v; }
  const lt = exitTable(lucky, { stopX: 1, tgtX: 1 });
  assert.ok(lt.rows[0].avg > 0.3 && lt.rows[0].tt < 2);
  assert.equal(tuneExit({ stopX: 1, tgtX: 1 }, lucky).change, null);
  // 노이즈: 칸마다 차이가 우연뿐 → 바꾸는 건 드묾
  let ch = 0;
  for (let k = 0; k < 100; k++) { const mm = {}; for (let i = 0; i < 60; i++) mm[iso(T0 + i * 3600e3)] = exitRec(R, T0 + i * 3600e3, { stopX: 1, tgtX: 1 }, () => 0, 0.4); if (tuneExit({ stopX: 1, tgtX: 1 }, mm).change) ch++; }
  assert.ok(ch < 10, `노이즈에서 ${ch}/100번 바꿈`);
});

test('🪜 성안 계획에 배수(kn)를 남기고, 실제 손절·목표가 계획과 같을 때만 다시 돌림', () => {
  const P = sim => ({ name: 'A', ticker: { price: 1000 }, sim });
  const K = { stopX: 1.15, tgtX: 1 };
  for (const pick of [P({ stopPct: 0.8, targetPct: 1.2 }), P({ stopPct: 0.6, targetPct: 1.2, breakout: { boxHi: 991 } }), P({ stopPct: 3 }), P({ stopPct: 0.7, targetPct: 2.2 })]) {
    const pl = blitzPlan(pick, true, K), q = blitzPct(pl.kn);
    assert.equal(pl.planSrc, 'BLITZ'); assert.equal(pl.kn.stopX, 1.15); assert.equal(pl.kn.tgtX, 1);
    assert.ok(Math.abs((1000 - pl.stop_price) / 10 - q.stopPct) < 0.001 && Math.abs((pl.target_price - 1000) / 10 - q.targetPct) < 0.001, JSON.stringify(pl.kn)); // 같은 식으로 다시 계산됨
  }
  assert.equal(blitzPlan(P({ stopPct: 0.6, targetPct: 1.2, breakout: { boxHi: 991 } }), true, K).kn.bs, 1.0982); // 박스 손절은 배수와 무관
  assert.equal(blitzPlan({ name: 'A', ticker: { price: 1000 }, f: { atrPct: 1 } }, false).kn, undefined); // 스캘핑 아니면 배수 안 씀
  // 실제 거래: 계획과 같으면 kn 사용, 부검이 손절을 넓혔거나 kn 이 없으면 안 씀
  const kn = blitzPlan(P({ stopPct: 0.8, targetPct: 1.2 }), true, K).kn, t = { stopPct0: 0.92, targetPct0: 1.56, kn, planSrc: 'BLITZ' };
  assert.equal(knOf(t), kn);
  assert.equal(knOf({ ...t, stopPct0: 1.1 }), null);
  assert.equal(knOf({ ...t, planSrc: undefined }), null);
  assert.equal(knOf({ stopPct0: 0.92, targetPct0: 1.56 }), null);
  // 다시 돌린 표: 칸마다 계획 배수 × 칸 = 절대 배수로 계산 (손절 ×1.15 계획의 ×0.8 칸 = 손절 0.8 × 0.92)
  const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  const bars = Array.from({ length: 70 }, (_, i) => ({ t: kst(T0 + i * 60e3), open: 1000, high: 1001, low: i === 5 ? 992 : 999, close: 1000 }));
  const sim = exitSimFor({ ...t, opened: iso(T0), entry: 1000 }, bars, 0.2);
  assert.deepEqual(sim.kn, { stopX: 1.15, tgtX: 1 }); assert.equal(sim.op, T0);
  assert.equal(sim['0.8|1'], -0.936); // 손절 0.736% 에 걸림
  assert.ok(sim['1|1'] > -0.5); // 손절 0.92% 는 버팀
  assert.equal(exitSimFor({ ...t, kn: undefined, opened: iso(T0), entry: 1000 }, bars, 0.2).kn, undefined);
});

test('🪜 v154 리뷰: 손절·목표 9칸 재시뮬은 산 뒤 62분부터 (일찍 끝난 거래를 x로 버리지 않음) · 봉이 잘리면 계산 안 함 · 예전 일정의 x는 다시', async () => {
  const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  const kn = { stopX: 1, tgtX: 1, sb: 0.8, tb: 1.6 }, p = blitzPct(kn);
  const t = { stopPct0: +p.stopPct.toFixed(2), targetPct0: +p.targetPct.toFixed(2), kn, planSrc: 'BLITZ', entry: 1000 };
  const flat = (from, n) => Array.from({ length: n }, (_, i) => ({ t: kst(from + i * 60e3), open: 1000, high: 1001, low: 999, close: 1000 }));
  assert.equal(exitSimFor({ ...t, opened: iso(T0) }, flat(T0, 33), 0.2), null, '33분치 봉만: 60분 끝까지 못 봄 → 계산 안 함 (예전: 잘린 값)');
  assert.ok(exitSimFor({ ...t, opened: iso(T0) }, flat(T0, 70), 0.2)?.['1|1'] != null);
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', relayIP: '' });
  const now = Date.now(), tr = (openMin, holdMin, m) => ({ ...t, opened: iso(now - openMin * 60e3), at: iso(now - (openMin - holdMin) * 60e3), market: m, mode: 'dry', pct: -0.3 });
  const early = tr(10, 5, 'KRW-E'), short = tr(70, 3, 'KRW-S'), oldX = tr(180, 8, 'KRW-O'), newX = tr(120, 8, 'KRW-N');
  save('journal', [oldX, newX, short, early]); save('confirmLog', []); save('upGate', []); save('duel', []); save('beSim', {});
  save('exitSim', { [oldX.at + oldX.market]: 'x', [newX.at + newX.market]: { x: 1 } });
  const asked = [];
  e.api = { candles: async (m, u, n, to) => { asked.push(m); const st = Date.parse(to + '+09:00') - 130 * 60e3; return Array.from({ length: 140 }, (_, i) => ({ candle_date_time_kst: kst(st - 5 * 60e3 + i * 60e3), opening_price: 1000, high_price: 1001, low_price: 999, trade_price: 1000, candle_acc_trade_volume: 1, candle_acc_trade_price: 1 })); } };
  await e.shadowScore(now);
  const { exitSims } = await import('../../app/js/tune.js'), m = exitSims();
  assert.equal(m[early.at + early.market], undefined, '산 지 62분 전엔 안 함');
  assert.ok(m[short.at + short.market]?.kn, '3분 만에 끝난 거래도 채점 (예전: x)');
  assert.ok(m[oldX.at + oldX.market]?.kn, '예전 일정의 x는 다시');
  assert.deepEqual(m[newX.at + newX.market], { x: 1 }, '새 실패는 다시 안 함');
  save('exitSim', {}); save('journal', []); save('beSim', {});
});
