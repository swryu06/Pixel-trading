// 🔧 코드 직원 자동 조정 · 📏 계산표
import test from 'node:test';
import assert from 'node:assert/strict';
import { rescore, tuneAnalyst, tuneExit, runTune, tuneState, exitSimFor, saveExitSim, checkRevert, TUNE, resetTune } from '../../app/js/tune.js';
import { knobs, dianaItem, blitzPlan, riskTeamCode, KNOBS } from '../../app/js/codecrew.js';
import { save, load } from '../../app/js/store.js';

const t0 = Date.parse('2026-12-19T03:00:00Z');
// 재윤: 거래대금 1.6배 + 상승일 때 실제로 오름 → 기준 2배는 이걸 놓침, 1.7배로 낮추면 맞힘
const rowsDiana = () => {
  const out = [];
  for (let i = 0; i < 40; i++) out.push({ src: 'DIANA', at: new Date(t0 + i * 60e3).toISOString(), inp: { imb: 0, spread: 0.05, valX: 2.5, ret5m: 0.3 }, ret: i % 2 ? 0.5 : -0.5 }); // 반반 (50%)
  for (let i = 0; i < 30; i++) out.push({ src: 'DIANA', at: new Date(t0 + (40 + i) * 60e3).toISOString(), inp: { imb: 0, spread: 0.05, valX: 1.75, ret5m: 0.3 }, ret: 0.6 }); // 지금은 0점, 1.7배면 +1 → 맞음
  return out;
};

test('📏 계산표: 값 · 기준 · 몇 점을 모두 보여 줌 (걸리지 않은 기준도 0점으로)', () => {
  const it = dianaItem({ market: 'KRW-A', book: { imbalance: 0.42, spreadPct: 0.05 }, sf: { value5mVsAvg: 1.2, ret5m: 0.1 } });
  assert.equal(it.calc[0], '호가 쏠림 +0.42 → 점수 안 줌 (호가 두께는 하준이 봄 · 두 번 세지 않게)');
  assert.equal(it.calc[1], '호가 차이 0.05% (기준 0.3% 넘으면 −) → 0점');
  assert.match(it.calc[2], /5분 거래대금 평소 1.2배 · 5분 \+0.1% \(기준 2배 이상/);
  assert.match(it.calc.at(-1), /합계 0 → 0점/);
  assert.deepEqual(it.inp, { imb: 0.42, spread: 0.05, valX: 1.2, ret5m: 0.1, volZ: null, chg: null, kimchi: null, btcK: null });
  const pl = blitzPlan({ name: 'A', ticker: { price: 1000 }, sim: { stopPct: 0.8, targetPct: 1.2 } }, true, { stopX: 1.15, tgtX: 1 });
  assert.match(pl.calc[0], /시완 추천 손절 0.8% × 손절 배수 1.15 = 0.92%/);
  assert.equal(pl.stop_price, 990.8);
  const rk = riskTeamCode({ ticker: { price: 1000 }, sf: { ret15m: 0.3, ret5m: 0.1, posIn60mRangePct: 60, value5mVsAvg: 1, ret60m: 0, m5: { aboveEma20: true, rsi14: 50 } }, book: { imbalance: 0, spreadPct: 0.4 }, tape: { buyPct: 55 } }, true);
  assert.ok(rk.CONS.calc.some(x => /⚠ 걸림 · 호가 차이 0.4%/.test(x)));
  assert.ok(rk.CONS.calc.some(x => /✓ 통과 · 최근 체결 중 시장가 매수 55%/.test(x)));
  assert.match(rk.CONS.calc.at(-1), /→ 보수형: 큰 위험.* 1개라도 걸리면 반대 · 크기 1 − 0.35×1/);
});

test('🔧 분석가 조정: 기준만 바꿔 다시 채점 → 3%p 넘게 나을 때만 한 칸', () => {
  const rows = rowsDiana(), cur = knobs('DIANA', null);
  assert.deepEqual(rescore(rows, 'DIANA', cur), { dec: 40, said: 40, hit: 50 });
  const r = tuneAnalyst(rows, 'DIANA', cur);
  assert.deepEqual([r.change.key, r.change.from, r.change.to], ['valX', 2, 1.7]);
  assert.match(r.why, /거래대금 몰림 기준\(배\) 2 → 1.7: 최근 40건 다시 채점하면 적중 50% → 71.4%/);
  // 기록이 적으면 안 바꿈
  assert.equal(tuneAnalyst(rows.slice(0, 20), 'DIANA', cur).change, null);
  // 범위 밖으로는 안 감
  assert.ok(tuneAnalyst(rows, 'DIANA', { ...cur, valX: KNOBS.DIANA.valX.min }).change?.to !== 1.105);
});

test('🔧 가끔만 말해서 적중률 올리는 꼼수는 안 됨 (예측 수가 30% 넘게 줄면 안 바꿈)', () => {
  // 호가 차이 0.36%: 맞음 10, 0.32%: 틀림 30 → 기준을 올리면(0.345) 틀린 30건이 빠져 적중 100%지만 예측 수가 1/4로 줆
  const rows = [];
  for (let i = 0; i < 10; i++) rows.push({ src: 'DIANA', inp: { imb: 0, spread: 0.36 }, ret: -0.5 });
  for (let i = 0; i < 30; i++) rows.push({ src: 'DIANA', inp: { imb: 0, spread: 0.32 }, ret: 0.5 });
  assert.equal(rescore(rows, 'DIANA', knobs('DIANA', null)).dec, 40);
  const r = tuneAnalyst(rows, 'DIANA', knobs('DIANA', null));
  assert.equal(r.change, null);
});

test('🔧 성안 조정: 끝난 거래를 손절·목표 배수 9가지로 다시 돌려 평균이 0.05%p 넘게 나을 때 한 칸', () => {
  save('exitSim', {});
  const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  // 손절 0.8% 거래: 4분째 −0.9% 찍고 목표까지 오름 → 손절을 넓히면(×1.25=1%) 살아남음
  const bars = Array.from({ length: 70 }, (_, i) => { const [h, l, c] = i === 3 ? [1000, 991, 995] : i === 15 ? [1020, 1000, 1015] : [1001, 999, 1000]; return { t: kst(t0 + i * 60e3), open: c, high: h, low: l, close: c }; });
  const t = { at: new Date(t0 + 30 * 60e3).toISOString(), opened: new Date(t0).toISOString(), market: 'KRW-A', entry: 1000, stopPct0: 0.8, targetPct0: 1.36, kn: { stopX: 1, tgtX: 1, sb: 0.8, tb: 1.36 }, planSrc: 'BLITZ' };
  const sim = exitSimFor(t, bars, 0.2);
  assert.equal(sim['1|1'], -1); assert.equal(sim['1.25|1'], 1.5); // 성안 계획과 같은 식: 손절 1%면 목표도 손절×1.7(1.7%) 이상
  for (let i = 0; i < 25; i++) saveExitSim(`k${String(i).padStart(2, '0')}`, sim);
  const r = tuneExit({ stopX: 1, tgtX: 1 });
  assert.deepEqual([r.change.key, r.change.from, r.change.to], ['stopX', 1, 1.15]);
  assert.match(r.why, /손절 폭 배수 .* 1 → 1.15/);
  save('exitSim', {});
  assert.equal(tuneExit({ stopX: 1, tgtX: 1 }).change, null);
});

test('🔧 거래 3번마다만 · 바뀐 기록 · 나빠지면 되돌림', () => {
  save('tune', { knobs: {}, log: [], lastN: 10, base: {} }); save('exitSim', {});
  const preds = rowsDiana();
  assert.equal(runTune(preds, 12, t0), null); // 아직 2번
  const ch = runTune(preds, 13, t0);
  assert.equal(ch.length, 1); assert.equal(ch[0].who, 'DIANA');
  const st = tuneState();
  assert.equal(st.knobs.DIANA.valX, 1.7); assert.equal(st.lastN, 13); assert.equal(st.log[0].who, 'DIANA');
  assert.equal(knobs('DIANA').valX, 1.7);
  // 바꾼 뒤 40건 적중이 이전(50%)보다 5%p 넘게 나쁨 → 되돌림
  const fresh = Array.from({ length: 40 }, (_, i) => ({ src: 'DIANA', at: new Date(t0 + (i + 1) * 60e3).toISOString(), hit: i < 14 }));
  const rv = checkRevert(fresh, tuneState());
  assert.equal(rv.length, 1); assert.equal(rv[0].to, 2);
  const ch2 = runTune(fresh, 16, t0 + 3600e3);
  assert.ok(ch2.some(c => c.revert !== undefined || /되돌림/.test(c.why)));
  assert.equal(knobs('DIANA').valX, 2);
  resetTune(); assert.deepEqual(tuneState().knobs, {});
  assert.equal(TUNE.every, 3);
});

test('📏 손절 ×1.25 한 번만: 성안 손절 배수를 1.25로, 🔧 조정 기록에 남김, 다시 돌려도 그대로', async () => {
  const { stopWide } = await import('../../app/js/store.js');
  const mem = new Map(), st = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };
  st.setItem('pt.settings', JSON.stringify({ mode: 'dry' }));
  st.setItem('pt.tune', JSON.stringify({ knobs: { BLITZ: { stopX: 1, tgtX: 1.15 } }, log: [], lastN: 3, base: {} }));
  stopWide(st);
  const t = JSON.parse(st.getItem('pt.tune'));
  assert.equal(knobs('BLITZ', t).stopX, 1.25); assert.equal(knobs('BLITZ', t).tgtX, 1.15);
  assert.match(t.log[0].why, /1 → 1.25/); assert.equal(t.lastN, 3);
  t.knobs.BLITZ.stopX = 1.1; st.setItem('pt.tune', JSON.stringify(t));
  stopWide(st);
  assert.equal(JSON.parse(st.getItem('pt.tune')).knobs.BLITZ.stopX, 1.1, '한 번만');
  // 처음 쓰는 폰(조정 기록 없음)도 1.25
  const m2 = new Map(), s2 = { getItem: k => m2.get(k) ?? null, setItem: (k, v) => m2.set(k, String(v)) };
  s2.setItem('pt.settings', '{}'); stopWide(s2);
  assert.equal(JSON.parse(s2.getItem('pt.tune')).knobs.BLITZ.stopX, 1.25);
});
