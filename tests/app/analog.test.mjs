// 🔎 시완 비슷한 장면 찾기 · 60분 뒤 채점 · 보정
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildScenes, analogOf, exitWalk } from '../../app/js/analog.js';
import { recordSimScalp, scoreSimScalp, anCalib, anCalibrate, simScalpCard } from '../../app/js/journal.js';
import { save, load } from '../../app/js/store.js';
import { knnTie } from '../../app/js/market.js';

const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
// 무작위 걸음 + 심어 둔 무늬: 거래대금 4배 + 양봉이면 그 뒤 1시간 오름, 거래대금 4배 + 음봉이면 내림
function series(seed, n = 900, t0 = Date.parse('2026-12-16T00:00:00Z')) {
  let s = seed, px = 1000; const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  const b = []; let push = 0;
  for (let i = 0; i < n; i++) {
    const spike = i % 37 === 0 && i > 60, dir = (i / 37) % 2 === 0 ? 1 : -1;
    if (spike) push = dir * 12;
    const drift = push ? Math.sign(push) * 0.003 : 0; if (push) push -= Math.sign(push);
    const o = px, c = px * (1 + drift + (rnd() - 0.5) * 0.004 + (spike ? dir * 0.004 : 0));
    b.push({ t: kst(t0 + i * 300e3), open: o, high: Math.max(o, c) * 1.0008, low: Math.min(o, c) * 0.9992, close: c, value: (spike ? 4 : 1) * (1e8 + rnd() * 2e7) });
    px = c;
  }
  return b;
}

test('🔎 매도 규칙 따라가기: 손절 먼저 · 목표 · 20분 점검에서 본전 못 넘으면 정리 · 60분 정리', () => {
  const bar = (o, h, l, c) => ({ open: o, high: h, low: l, close: c });
  assert.equal(exitWalk(100, [bar(100, 102, 98, 101)], 1, 2), -1); // 같은 봉이면 손절 먼저
  assert.equal(exitWalk(100, [bar(100, 102.5, 99.5, 102)], 1, 2), 2);
  assert.ok(Math.abs(exitWalk(100, [bar(98, 98, 97, 97)], 1, 2) + 2) < 1e-9); // 시가가 손절 아래면 그 시가
  const flat = Array.from({ length: 12 }, () => bar(100, 100.3, 99.8, 99.9));
  assert.ok(Math.abs(exitWalk(100, flat, 1, 2) - -0.1) < 1e-9); // 4봉째 본전 못 넘음 → 정리
  const up = Array.from({ length: 12 }, (_, i) => bar(100 + i * 0.1, 100.2 + i * 0.1, 99.9 + i * 0.1, 100.1 + i * 0.1));
  assert.ok(Math.abs(exitWalk(100, up, 1, 5) - 1.2) < 1e-9); // 60분(12봉) 정리
  // 점검 통과 뒤 최고가 추적: 최고 102 찍고 내려오면 추적선(손절 1%의 절반 = 0.5%)에서 팖
  const run = [bar(100, 100.3, 99.9, 100.2), bar(100.2, 100.5, 100.1, 100.4), bar(100.4, 100.6, 100.3, 100.5), bar(100.5, 100.7, 100.4, 100.6), bar(100.6, 102, 100.6, 101.9), bar(101.9, 101.9, 100, 100.2)];
  assert.ok(Math.abs(exitWalk(100, run, 1, 5) - (102 * 0.995 - 100)) < 1e-9);
  // +1R 닿으면 손절선 본전(비용 0.2% 포함)
  const be = [bar(100, 101.1, 99.9, 100.8), bar(100.8, 100.9, 100.1, 100.2)];
  assert.ok(Math.abs(exitWalk(100, be, 1, 5, { rt: 0.2 }) - 0.2) < 1e-9);
  // 점검 완화: −0.05%면 기본은 정리, 완화는 버팀 · 90분은 18봉까지
  const dip = Array.from({ length: 18 }, (_, i) => bar(100, 100.2, 99.9, i < 4 ? 99.95 : 100 + (i - 3) * 0.1));
  assert.ok(Math.abs(exitWalk(100, dip, 1, 5) + 0.05) < 1e-9);
  assert.ok(exitWalk(100, dip, 1, 5, { keep: -0.1 }) > 0.5);
  assert.ok(exitWalk(100, dip, 1, 5, { keep: -0.1, maxBars: 18 }) > exitWalk(100, dip, 1, 5, { keep: -0.1 }));
});

test('🔎 비슷한 장면: 심어 둔 무늬(거래대금 급증 양봉 뒤 상승)를 다른 코인에서 찾아 승률이 기준선보다 높음 · 음봉 쪽은 낮음', () => {
  const a = series(11), b = series(22), c = series(33);
  // 지금 코인: 마지막 마감 봉이 거래대금 급증 + 양봉 (마지막 봉은 진행 중)
  const q = series(44, 875);
  const last = q.slice(0, -1); const lb = last.at(-1);
  const prev = last.at(-2);
  last[last.length - 1] = { ...lb, open: prev.close, close: prev.close * 1.006, high: prev.close * 1.007, low: prev.close * 0.9995, value: 4.2e8 };
  const upNow = [...last, { ...lb, t: 'x' }];
  const scenes = buildScenes([{ market: 'A', bars: a }, { market: 'B', bars: b }, { market: 'C', bars: c }, { market: 'Q', bars: upNow }], a);
  assert.ok(scenes.rows.length > 2000);
  const plan = { stopPct: 0.6, targetPct: 1.2, rtPct: 0.2 };
  const k = analogOf(scenes, 'Q', plan);
  assert.equal(k.n, 60); assert.ok(k.coins >= 2);
  assert.ok(k.edge > 0, JSON.stringify(k));
  const dn = upNow.slice(); dn[dn.length - 2] = { ...dn.at(-2), close: prev.close * 0.994, low: prev.close * 0.993, high: prev.close * 1.0005 };
  const s2 = buildScenes([{ market: 'A', bars: a }, { market: 'B', bars: b }, { market: 'C', bars: c }, { market: 'Q', bars: dn }], a);
  const k2 = analogOf(s2, 'Q', plan);
  assert.ok(k2.ev < k.ev, `${k2.ev} < ${k.ev}`);
  assert.equal(analogOf(scenes, 'NONE', plan), null);
  // 순서는 살짝만: ±0.5 안
  assert.ok(knnTie(k) > 0 && knnTie(k) <= 0.5); assert.ok(knnTie({ n: 60, ev: -5, baseEv: 0 }) === -0.5); assert.equal(knnTie(null), 0);
});

test('🔎 60분 뒤 채점 → 구간별 실제 승률로 예측을 당김 (건수/(건수+30)) · 성적표에 표', async () => {
  save('simcal', []);
  const at = new Date(Date.parse('2026-12-19T03:00:00Z')).toISOString();
  const sim = [{ market: 'KRW-A', name: 'A', price: 100, stopPct: 1, targetPct: 2, rtPct: 0.2, stopMap: null, knn: { n: 60, pWin: 65, ev: 0.3, baseEv: -0.1 } }];
  recordSimScalp({ sim, picks: [] }, at);
  assert.equal(load('simcal')[0].anNet, null);
  const t0 = Date.parse(at);
  const k = (i, o, h, l, c) => ({ candle_date_time_kst: kst(t0 + i * 300e3), opening_price: o, high_price: h, low_price: l, trade_price: c });
  const api = { candles: async () => Array.from({ length: 13 }, (_, i) => k(i, 100, 100.3, 99.7, i < 3 ? 100.2 : 99.9)) };
  await scoreSimScalp(api, t0 + 40 * 60e3); // 30분 채점만
  let r = load('simcal')[0];
  assert.ok(r.ret30 != null); assert.equal(r.anNet, null);
  await scoreSimScalp(api, t0 + 70 * 60e3);
  r = load('simcal')[0];
  assert.ok(Math.abs(r.anNet - (-0.1 - 0.2)) < 1e-6, String(r.anNet)); // 4봉째 99.9 → 정리 -0.1% − 비용 0.2%
  // 보정: 60~100% 구간 예측 65% 인데 실제 0% (30건) → 절반만큼 당김
  const list = Array.from({ length: 30 }, () => ({ anP: 65, anEv: 0.3, anNet: -0.3 }));
  const cal = anCalib(list);
  assert.equal(cal.n, 30); assert.equal(cal.w, 0.5);
  const b = cal.bands.find(x => x.a === 60); assert.equal(b.real, 0); assert.equal(b.pred, 65);
  const c = anCalibrate({ pWin: 70, ev: 0.3 }, cal);
  assert.equal(c.pWinCal, Math.round(70 - 65 * 0.5)); assert.equal(c.evCal, +(0.3 - 0.6 * 0.5).toFixed(3)); assert.equal(c.calN, 30);
  assert.equal(anCalibrate(null, cal), null);
  assert.equal(simScalpCard(load('simcal')).an.n, 1);
});
