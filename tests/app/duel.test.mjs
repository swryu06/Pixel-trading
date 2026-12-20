// ⚔ AI 선택 vs 코드 1등 그림자 대결 · 🧪 출구 규칙 백테스트
import test from 'node:test';
import assert from 'node:assert/strict';
import { simTrade, runGrid, btTrades, combos, openedOf } from '../../app/js/backtest.js';
import { duelOf, logDuel, duels, duelDue, scoreDuel, saveDuel, duelStats, teamCostDiff, teamVsCode } from '../../app/js/duel.js';
import { save } from '../../app/js/store.js';

const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const t0 = Date.parse('2026-12-19T03:00:00Z');
// n개 1분봉, f(i) → [high, low, close]
const mk = (n, f, start = t0) => Array.from({ length: n }, (_, i) => { const [h, l, c] = f(i); return { t: kst(start + i * 60e3), open: c, high: h, low: l, close: c }; });
const P = { stopPct: 1, targetPct: 1.7, rtPct: 0.2 };

test('백테스트 출구: 목표 · 손절 · 본전 보호 · 20분 점검 · 60분', () => {
  // 3분째 목표 도달
  let r = simTrade(mk(70, i => i === 2 ? [1018, 1000, 1015] : [1001, 999, 1000]), 1000, t0, P);
  assert.deepEqual([r.why, r.pct, r.min], ['target', 1.5, 3]);
  // 손절
  r = simTrade(mk(70, i => i === 4 ? [1000, 985, 990] : [1001, 999, 1000]), 1000, t0, P);
  assert.deepEqual([r.why, r.pct], ['stop', -1.2]);
  // 1R(+1%) 닿은 뒤 밀리면 본전(비용만큼 위)에서 나감 (밀린 봉은 본전 위에서 열림: 이 helper 는 시가 = 종가)
  r = simTrade(mk(70, i => i === 1 ? [1011, 1000, 1008] : i === 3 ? [1003, 1001, 1003] : [1005, 1003, 1004]), 1000, t0, P);
  assert.equal(r.pct, 0);
  // 0.6R이면 더 일찍 본전으로
  assert.equal(simTrade(mk(70, i => i === 1 ? [1007, 1000, 1006] : i === 3 ? [1003, 1001, 1003] : [1005, 1003, 1004]), 1000, t0, { ...P, beR: 0.6 }).pct, 0);
  assert.equal(simTrade(mk(70, i => i === 1 ? [1007, 1000, 1006] : i === 3 ? [1003, 1001, 1003] : [1005, 1003, 1004]), 1000, t0, P).why, 'scalpmax');
  // 20분에 손실이면 정리 / 점검 끄면 60분까지
  r = simTrade(mk(70, () => [1000, 997, 998]), 1000, t0, P);
  assert.deepEqual([r.why, r.min, r.pct], ['scalptime', 20, -0.4]);
  r = simTrade(mk(70, () => [1000, 997, 998]), 1000, t0, { ...P, check: false });
  assert.deepEqual([r.why, r.min], ['scalpmax', 60]);
  // 매수 전 봉은 안 봄 · 봉 모자라면 계산 안 함
  assert.equal(simTrade(mk(80, i => i < 10 ? [1000, 900, 950] : [1018, 1000, 1015], t0 - 10 * 60e3), 1000, t0, P).why, 'target');
  assert.equal(simTrade(mk(10, () => [1000, 999, 1000]), 1000, t0, P), null);
});

test('백테스트 묶음: 90개 조합, 지금 규칙 · 실제 결과 비교', () => {
  assert.equal(combos().length, 90);
  const tr = (k, pct) => ({ at: new Date(t0 + 40 * 60e3 + k).toISOString(), opened: new Date(t0).toISOString(), market: 'KRW-A' + k, entry: 1000, stopPct0: 1, targetPct0: 1.7, pct, holdMin: 20, mode: 'live' });
  const ts = btTrades([tr(1, 1.5), tr(2, -1.2), { ...tr(3, 0), stopPct0: null }, { ...tr(4, 0), holdMin: 300 }, { ...tr(5, 0), mode: 'hand' }]);
  assert.equal(ts.length, 2);
  assert.equal(openedOf({ at: new Date(t0 + 30 * 60e3).toISOString(), holdMin: 30 }), t0);
  const up = mk(70, i => i === 2 ? [1018, 1000, 1015] : [1001, 999, 1000]), dn = mk(70, i => i === 4 ? [1000, 985, 990] : [1001, 999, 1000]);
  const r = runGrid(ts, t => t.market === 'KRW-A1' ? up : dn, 0.2);
  assert.equal(r.n, 2);
  assert.equal(r.base.avg, 0.15);
  assert.equal(r.actual.avg, 0.15);
  assert.ok(r.rows[0].avg >= r.base.avg);
  assert.equal(r.rows.length, 90);
});

test('그림자 대결: 기록 → 1시간 뒤 같은 규칙으로 채점 → 통계', () => {
  save('duel', []);
  const picks = [{ market: 'KRW-A', sim: { stopPct: 1, targetPct: 1.7 } }, { market: 'KRW-B', sim: { stopPct: 1, targetPct: 1.7 } }];
  const board = [{ market: 'KRW-A', name: 'A', total: 3, price: 1000 }, { market: 'KRW-B', name: 'B', total: 2, price: 1000 }];
  // AI가 B를 삼 (코드 1등은 A)
  const d1 = duelOf({ board, decision: 'BUY', market: 'KRW-B', name: 'B' }, picks, 2.5, t0);
  assert.deepEqual([d1.top, d1.ai, d1.pass, d1.aiPx], ['KRW-A', 'KRW-B', true, 1000]);
  // AI가 안 삼
  const d2 = duelOf({ board, decision: 'HOLD' }, picks, 2.5, t0 + 1000);
  assert.equal(d2.ai, undefined);
  assert.equal(duelOf({ board: [], decision: 'HOLD' }, picks, 2.5), null);
  assert.equal(duelOf({ board, decision: 'HOLD' }, [], 2.5), null); // 손절·목표 모르면 기록 안 함
  logDuel(d1); logDuel(d2);
  assert.equal(duelDue(t0 + 30 * 60e3).length, 0);
  assert.equal(duelDue(t0 + 70 * 60e3).length, 2);
  const up = mk(70, i => i === 2 ? [1018, 1000, 1015] : [1001, 999, 1000]), dn = mk(70, i => i === 4 ? [1000, 985, 990] : [1001, 999, 1000]);
  const barsOf = m => m === 'KRW-A' ? up : dn;
  assert.deepEqual(scoreDuel(d1, barsOf, 0.2), { topRet: 1.5, aiRet: -1.2 });
  assert.deepEqual(scoreDuel(d2, barsOf, 0.2), { topRet: 1.5 });
  saveDuel(d1.at, scoreDuel(d1, barsOf, 0.2));
  saveDuel(d2.at, scoreDuel(d2, barsOf, 0.2));
  const s = duelStats();
  assert.deepEqual([s.bought.n, s.bought.ai, s.bought.code, s.bought.codeBetter, s.skipped.n, s.skipped.code, s.wait], [1, -1.2, 1.5, 1, 1, 1.5, 0]);
  // 봉을 끝내 못 받으면 기한 끝에 지움
  logDuel({ ...d2, at: t0 + 5000 });
  saveDuel(t0 + 5000, null, t0 + 16 * 3600e3);
  assert.equal(duels().length, 2);
});

test('🏢 지금 팀 vs 코드 결재 팀: 성안 계획 채점 · 회의 합계 · 아낀 비용', () => {
  save('duel', []);
  const picks = [{ market: 'KRW-A', sim: { stopPct: 1, targetPct: 1.7 } }, { market: 'KRW-B', sim: { stopPct: 1, targetPct: 1.7 } }];
  const board = [{ market: 'KRW-A', name: 'A', total: 3, price: 1000 }, { market: 'KRW-B', name: 'B', total: 2, price: 1000 }];
  // 성안이 손절 0.5%로 잡음 → 4분째 0.6% 하락에 손절 (시완 계획 1%면 안 걸림)
  const d = duelOf({ board, decision: 'BUY', market: 'KRW-A', name: 'A' }, picks, 2.5, t0, { teamPlan: { stopPct: 0.5, targetPct: 0.85 }, cost: 420 });
  assert.deepEqual([d.teamPlan.stopPct, d.cost], [0.5, 420]);
  const bars = mk(70, i => i === 3 ? [1000, 994, 996] : i === 10 ? [1018, 1000, 1015] : [1001, 999, 1000]);
  const r = scoreDuel(d, () => bars, 0.2);
  assert.deepEqual(r, { topRet: 1.5, aiRet: 1.5, teamRet: -0.7 });
  // 회의 3번: ① 위 회의 ② 팀은 안 샀고 코드는 삼 ③ 팀은 샀고 코드는 기준 미달이라 안 삼
  const done = [{ ...d, ...r }, { at: 2, top: 'KRW-A', pass: true, topRet: -1.2, cost: 80 }, { at: 3, top: 'KRW-B', pass: false, topRet: 0.4, ai: 'KRW-B', aiRet: 0.9, cost: 500 }];
  const t = teamVsCode(done);
  assert.deepEqual([t.n, t.teamSum, t.codeSum, t.teamBuys, t.codeBuys, t.teamWin, t.codeWin], [3, 0.2, 0.3, 2, 2, 50, 50]);
  assert.deepEqual(t.plan, { n: 1, team: -0.7, code: 1.5 });
  assert.deepEqual(t.cost, { n: 3, sum: 1000, avg: 333 });
  // 회의 전·후 비용 차이: 분석가(민재 TARO·기찬 NOVA) 비용은 빼고 토론·결재 팀만
  assert.equal(teamCostDiff({ D: { TARO: 100, BULL: 50 } }, { D: { TARO: 300, BULL: 80, ACE: 200, ZEN: 90 } }, 'D'), 320);
  assert.equal(teamCostDiff({}, { D: { ACE: 10.4 } }, 'D'), 10);
  logDuel(d); saveDuel(d.at, r);
  assert.equal(duelStats().team.n, 1);
});

// v154: 손절선 아래에서 열린 봉은 그 시가에 팔림 (엔진 시장가 매도 · analog.exitWhy 와 같음). 산 봉의 시가(사기 전 값)는 안 씀
test('🧪 simTrade: 손절선 아래에서 열린 봉은 시가에 · 산 봉은 손절선 그대로 · 보유 중간부터(from)는 첫 봉부터 시가', () => {
  const gapBars = (k, open) => Array.from({ length: 70 }, (_, i) => ({ t: kst(t0 + i * 60e3), open: i === k ? open : 1000, high: 1001, low: i === k ? Math.min(open - 2, 988) : 999, close: i === k ? open : 1000 }));
  let r = simTrade(gapBars(4, 980), 1000, t0 + 20e3, P); // 4분째 봉이 −2%에서 열림
  assert.deepEqual([r.why, r.px, r.pct], ['stop', 980, -2.2]);
  r = simTrade(gapBars(4, 995), 1000, t0 + 20e3, P); // 손절선 위에서 열리고 아래로 닿음 → 손절선
  assert.deepEqual([r.px, r.pct], [990, -1.2]);
  r = simTrade(gapBars(0, 980), 1000, t0 + 20e3, P); // 산 봉(t0 에 열림, 산 건 20초 뒤)의 시가는 사기 전 값 → 손절선
  assert.equal(r.px, 990);
  // 매도 회의 채점: 결정 뒤 첫 봉부터 보유 중 → 첫 봉 시가가 손절선 아래면 시가
  r = simTrade(gapBars(0, 985), 1000, t0, { ...P, from: { stop: 990, age: 10 } });
  assert.deepEqual([r.why, r.px], ['stop', 985]);
  // 시가가 없는 봉은 예전처럼 손절선
  assert.equal(simTrade(gapBars(4, 980).map(({ open, ...b }) => b), 1000, t0 + 20e3, P).px, 990);
});
