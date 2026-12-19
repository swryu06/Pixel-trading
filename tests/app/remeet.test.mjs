// 🔁 고득점 재회의 · 💸 AI 전 코드 점수 · ⚠ 바로 손절 패턴 · 📊 존버 비교 · 기준 넘은 코인은 다시 봄
import test from 'node:test';
import assert from 'node:assert/strict';
import { runResearch, scoreNeed } from '../../app/js/agents.js';
import { DEFAULT_SETTINGS, save } from '../../app/js/store.js';
import * as J from '../../app/js/journal.js';
import { recentlyNo, REMEET } from '../../app/js/engine-rules.js';

test('💸 AI 직원이 높은 점수를 다 줘도 기준 못 넘으면 AI 회의 안 엶 · 넘을 수 있으면 엶', async () => {
  save('preds', []);
  const calls = [];
  const llm = { async ask({ who }) { calls.push(who); throw new Error('불리면 안 됨'); } };
  const pick = q => ({ market: 'KRW-AAA', name: '에이', ticker: { price: 1000, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'down', price: 1000 }, sf: { m5: { atrPct: 0.4 } }, q, sim: null, book: null });
  const ctx = q => ({ cfg: { ...DEFAULT_SETTINGS, style: 'scalp' }, snap: { picks: [pick(q)], market: {} }, weights: {}, tapeRead: async () => ({ summary: '', items: [{ market: 'KRW-AAA', score: -1 }] }) });
  const said = [], io = { say: (a, t) => said.push(t), busy() {}, note() {}, recall: () => [] };
  const r = await runResearch(llm, ctx(-12), io);
  assert.equal(calls.length, 0); assert.equal(r.reason, 'precheck'); assert.equal(r.decision, 'HOLD');
  assert.ok(r.board[0].pre); assert.ok(said.some(t => /AI 회의를 열지 않아요/.test(t)));
  // 끄면 그대로 AI 회의
  const c2 = ctx(-12); c2.cfg.preCheck = false;
  const calls2 = [], hang = { ask({ who }) { calls2.push(who); return new Promise(() => {}); } };
  runResearch(hang, c2, io).catch(() => {});
  await new Promise(r => setTimeout(r, 20));
  assert.ok(calls2.length > 0, 'AI 직원을 부름');
  // AI 직원이 평소 0점만 주면(최근 30건 이상) 천장이 낮아짐
  save('preds', ['TARO', 'NOVA', 'VIBE'].flatMap(src => Array.from({ length: 40 }, () => ({ src, score: 0 }))));
  assert.equal(J.aiCeil('TARO'), 0);
  save('preds', []);
});

test('🔁 기준 넘었던 코인은 "30분 안 다시 안 봄"에서 빼지 않음', () => {
  const p = { market: 'KRW-A', ticker: { price: 1000 }, f: { atrPct: 1 } };
  assert.equal(recentlyNo({ 'KRW-A': { at: Date.now(), px: 1000, atr: 1 } }, p), true);
  assert.equal(recentlyNo({ 'KRW-A': { at: Date.now(), px: 1000, atr: 1, pass: true } }, p), false);
});

async function engine() {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp' });
  e.st.reMeet = null; e.st.reMeetDone = {}; e.meetKind = 'meet';
  return { e, said };
}
test('🔁 고득점인데 결론이 애매(도현 관망·확신 조금 부족)면 바로 재회의 예약 · 회피·점수 낮음·재회의 결과는 안 함', async () => {
  const need = scoreNeed('risk_on');
  const res = (total, o = {}) => ({ regime: 'risk_on', market: 'KRW-A', board: [{ market: 'KRW-A', name: '에이', total }], zen: { verdict: 'HOLD' }, ace: { decision: 'HOLD', confidence: 60 }, ...o });
  let { e, said } = await engine();
  e.st.waits = [{ market: 'KRW-A', kind: 'breakout' }, { market: 'KRW-B', kind: 'dip' }];
  e.planReMeet(res(need + 2), 'zen');
  assert.equal(e.st.reMeet.market, 'KRW-A'); assert.ok(e.st.reMeet.at <= Date.now() + 1000); // 바로
  assert.deepEqual(e.st.waits.map(w => w.market), ['KRW-B']); // 재회의 코인의 대기 작전은 취소
  assert.match(e.block({ phase: 'trade', minutesLeft: 999 }, 'KRW-A'), /재회의/); // 재회의 전엔 그 코인 매수 막음
  assert.doesNotMatch(e.block({ phase: 'trade', minutesLeft: 999 }, 'KRW-B') || '', /재회의/);
  assert.ok(said.some(t => /한 번 더 회의/.test(t)));
  e.st.reMeet = null; e.planReMeet(res(need + 2), 'zen'); assert.equal(e.st.reMeet, null); // 30분에 한 번
  ({ e } = await engine()); e.planReMeet(res(need + 0.5), 'zen'); assert.equal(e.st.reMeet, null);
  ({ e } = await engine()); e.planReMeet(res(need + 2, { zen: { verdict: 'AVOID' } }), 'zen'); assert.equal(e.st.reMeet, null);
  ({ e } = await engine()); e.planReMeet(res(need + 2), 'buy'); assert.equal(e.st.reMeet, null);
  ({ e } = await engine()); e.meetKind = 'remeet'; e.planReMeet(res(need + 2), 'zen'); assert.equal(e.st.reMeet, null);
  ({ e } = await engine()); e.planReMeet(res(need + 2, { zen: { verdict: 'BUY' }, ace: { decision: 'BUY', confidence: e.needConf() - 5 } }), 'conf'); assert.equal(e.st.reMeet.why.includes('확신'), true);
  ({ e } = await engine()); e.planReMeet(res(need + 2, { zen: { verdict: 'BUY' }, ace: { decision: 'BUY', confidence: e.needConf() - 30 } }), 'conf'); assert.equal(e.st.reMeet, null);
  ({ e } = await engine()); e.planReMeet(res(need + 2, { zen: { verdict: 'BUY' }, ace: { decision: 'HOLD', confidence: 40 }, guard: { team: { AGGR: { approve: true }, NEUT: { approve: false }, CONS: { approve: false } } } }), 'ace'); assert.equal(e.st.reMeet, null); // 리스크 팀 둘 반대 보류는 재회의 안 함
  ({ e } = await engine()); e.planReMeet(res(need + 2, { zen: { verdict: 'BUY' }, ace: { decision: 'HOLD', confidence: 40 }, guard: { team: { AGGR: { approve: true }, NEUT: { approve: true }, CONS: { approve: false } } } }), 'ace'); assert.ok(e.st.reMeet);
});

test('⚠ 산 직후 10분 안 손절이 많은 상황 태그 · 📊 존버 비교', () => {
  const t = (sit, quick) => ({ mode: 'dry', sit, holdMin: quick ? 4 : 40, why: quick ? 'stop' : 'target', pnl: quick ? -100 : 100, pct: quick ? -1 : 1 });
  save('journal', [...Array.from({ length: 10 }, (_, i) => t(['surge'], i < 7)), ...Array.from({ length: 30 }, (_, i) => t([], i < 3))]);
  const q = J.quickStops('dry');
  assert.equal(q.all.n, 40); assert.equal(q.all.rate, 25);
  assert.deepEqual(q.danger, ['surge']);
  save('journal', []);
  const h = J.hodlCompare(1.1e6, 9e7, { at: '2026-12-19T00:00:00Z', eq: 1e6, btc: 1e8, mode: 'live' });
  assert.equal(h.myPct, 10); assert.equal(h.btcPct, -10); assert.equal(h.hodl, 9e5); assert.equal(h.diff, 2e5);
  assert.equal(J.hodlCompare(1e6, 1e8, null), null);
});
