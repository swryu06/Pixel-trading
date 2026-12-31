// ⚡ 20분 스캘핑: 시뮬 규칙 · 보유 점검 · 크기 · 시장 분위기 · 회의 · 작전 실행
import test from 'node:test';
import assert from 'node:assert/strict';
import { walk, simCoin, SCALP, scalpPlan, isScalp } from '../../app/js/sim.js';
import { scalpExit, checkExit, sizePlan } from '../../app/js/risk.js';
import { scalpFeatures } from '../../app/js/ta.js';
import { runResearch } from '../../app/js/agents.js';
import { DEFAULT_SETTINGS } from '../../app/js/store.js';
Object.assign(DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
import * as J from '../../app/js/journal.js';

const L = x => Math.log(1 + x / 100);
const bar = (o, h, l, c) => [L(o), L(h), L(l), L(c)]; // 직전 종가 대비 %

test('기본 보유 스타일은 스캘핑', () => {
  assert.equal(DEFAULT_SETTINGS.style, 'scalp');
  assert.equal(isScalp(DEFAULT_SETTINGS), true);
  assert.equal(isScalp({ style: 'swing' }), false);
});

test('시뮬 규칙: 20분 점검에서 +0.3% 못 가면 정리, 넘으면 추적, 목표가면 전량', () => {
  const opt = { stopPct: 0.7, targetPct: 1.2, rtPct: 0.2, checkBar: 4, keepPct: 0.3, trailPct: 0.35 };
  const flat = Array(12).fill(bar(0, 0.05, -0.05, 0));
  assert.equal(walk(flat, opt).out, 'time');
  const up = [bar(0, 0.2, -0.05, 0.15), bar(0, 0.2, -0.05, 0.15), bar(0, 0.1, -0.05, 0.05), bar(0, 0.1, -0.05, 0.05), bar(0, 0.2, 0, 0.2), bar(0, 0.1, -0.6, -0.5)];
  const r = walk(up, opt);
  assert.equal(r.out, 'breakeven'); // 점검 통과 뒤 최고가에서 0.35% 빠져 정리 (수익 쪽)
  assert.ok(r.pct > 0.2, String(r.pct));
  const tgt = [bar(0, 1.3, -0.1, 1.0)];
  assert.equal(walk(tgt, opt).out, 'target');
  assert.equal(walk([bar(0, 0.1, -0.8, -0.6)], opt).out, 'stop');
});

function c5(n, drift, seed = 3) {
  let s = seed, p = 1000; const out = [];
  const r = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648 - 0.5; };
  for (let i = 0; i < n; i++) { const o = p; p = p * (1 + drift + r() * 0.003); out.push({ t: i * 300000, open: o, close: p, high: Math.max(o, p) * 1.001, low: Math.min(o, p) * 0.999, volume: 1 }); }
  return out;
}
test('스캘핑 시뮬은 5분봉으로 최대 60분을 봄', () => {
  const cfg = { ...DEFAULT_SETTINGS, stfPlan: 'off', simPaths: 3000, simMinWin: 40 };
  const up = simCoin(c5(250, 0.002), { atrPct: 1 }, cfg, 240, null, 0.05, c5(250, 0.002));
  const down = simCoin(c5(250, -0.002), { atrPct: 1 }, cfg, 240, null, 0.05, c5(250, -0.002));
  assert.equal(up.scalp, true); assert.equal(up.bars, 12); assert.equal(up.barMin, 5);
  assert.ok(up.stopPct >= SCALP.stopMin && up.stopPct <= SCALP.stopMax);
  assert.equal(up.pass, true, up.why);
  assert.equal(down.pass, false);
  // 반납까지 시간이 짧으면 그만큼만
  assert.equal(simCoin(c5(250, 0.002), { atrPct: 1 }, cfg, 65, null, 0, c5(250, 0.002)).bars, 7); // 65분 - 반납 정리 30분 = 35분 → 5분봉 7개
  assert.equal(simCoin([], {}, cfg, 240, null, 0, null).pass, false);
});

test('스캘핑 손절·목표: 손절 0.5~1.2%, 목표는 손절의 1.7배 이상', () => {
  assert.deepEqual(scalpPlan(0.1, 0.2), { stopPct: 0.5, targetPct: 0.85 });
  assert.equal(scalpPlan(2, 0.2).stopPct, 1.2);
  const cfg = { ...DEFAULT_SETTINGS };
  const sz = sizePlan({ price: 1000, plan: { stop_price: 950, target_price: 1010 }, atrPct: 0.4, cfg, equity: 1e6, cash: 1e6, scalp: true });
  assert.equal(sz.stopPct, 1.2);
  const far = sizePlan({ price: 1000, plan: { stop_price: 993, target_price: 1050 }, atrPct: 0.4, cfg, equity: 1e6, cash: 1e6, scalp: true });
  assert.equal(far.targetPct, 2.5); // 목표 +5%는 60분 스캘핑에 너무 멀어서 2.5%로
  const near = sizePlan({ price: 1000, plan: { stop_price: 993, target_price: 1003 }, atrPct: 0.4, cfg, equity: 1e6, cash: 1e6, scalp: true });
  assert.equal(near.targetPct, 1.19); // 손절 0.7%의 1.7배
});

test('보유 점검: 20분에 손실이면 정리, 수익이면 계속 들고 최고가 추적, 60분이면 정리', () => {
  const cfg = { ...DEFAULT_SETTINGS };
  const t0 = Date.now() - 21 * 60e3;
  const pos = o => ({ entry: 1000, initStop: 993, stop: 993, target: 1012, openedAt: t0, scalp: true, ...o });
  const ph = { phase: 'trade' };
  assert.equal(checkExit(pos(), 999, ph, cfg), 'scalptime');
  const small = pos();                                                        // 비용 전 작은 수익: 정리 안 하고 계속, 본전선은 아직 안 걺(걸면 바로 팔림)
  assert.equal(checkExit(small, 1001, ph, cfg), 'trail');
  assert.ok(small.checked && small.stop < 1001, String(small.stop));
  assert.equal(checkExit(small, 1001, ph, cfg), '');
  assert.equal(checkExit(pos(), 1013, ph, cfg), 'target');
  assert.equal(checkExit(pos(), 990, ph, cfg), 'stop');
  const p = pos();
  assert.equal(checkExit(p, 1005, ph, cfg), 'trail');
  assert.equal(p.checked, true);
  assert.ok(p.stop >= 1000 * 1.0018, String(p.stop)); // 본전 위로
  assert.equal(scalpExit(p, 1009, cfg), 'trail'); // 최고가 따라 올림
  assert.ok(p.stop > 1005);
  assert.equal(scalpExit(p, p.stop + 0.5, cfg), '');
  assert.equal(checkExit(p, p.stop - 0.5, ph, cfg), 'stop');
  assert.equal(checkExit(pos({ openedAt: Date.now() - 61 * 60e3, checked: true, peak: 1005 }), 1004, ph, cfg), 'scalpmax');
  // 점검 전: 손절 폭만큼 오르면 본전으로
  const q = pos({ openedAt: Date.now() - 5 * 60e3 });
  assert.equal(checkExit(q, 1007.5, ph, cfg), 'trail');
  assert.ok(q.stop > 1000);
  assert.equal(checkExit(pos({ openedAt: Date.now() - 5 * 60e3 }), 1002, ph, cfg), '');
});

test('1분봉·5분봉 수치', () => {
  const k = (i, p, v) => ({ open: p - 0.1, high: p + 0.2, low: p - 0.2, close: p, volume: v / p, value: v });
  const c1 = Array.from({ length: 120 }, (_, i) => k(i, 1000 + i * 0.1, i >= 115 ? 5e6 : 1e6));
  const f = scalpFeatures(c1, c5(100, 0.001));
  assert.equal(f.value5mVsAvg, 5);
  assert.ok(f.ret5m > 0 && f.ret60m > f.ret5m);
  assert.equal(f.upBars10m, 10);
  assert.ok(f.m5 && Number.isFinite(f.m5.rsi14) && f.m5.atrPct > 0);
  assert.equal(scalpFeatures([], null), null);
});

// 가짜 AI 회의
const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, sf: { m5: { atrPct: 0.4 } }, q: 0, sim: null, book: null });
function fakeLLM(script) {
  const calls = [];
  return {
    calls,
    async ask({ who, schema }) {
      calls.push(who);
      if (who === 'VIBE') return { json: { regime: 'risk_on', summary: '좋음', evidence: [] } };
      if (who === 'NOVA') { const j = { summary: '', mood: '', news: [], items: [] }; return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' }; }
      if (['TARO', 'DIANA', 'LEVI'].includes(who)) return { json: { summary: who, items: [{ market: 'KRW-AAA', score: 2, view: '좋음', evidence: ['근거 1'] }] } };
      if (who === 'BULL' || who === 'BEAR') return { text: `${who} 의견`, json: null };
      const j = script[who].shift();
      if (schema && j) for (const k of Object.keys(schema.properties)) assert.ok(k in j, `${who} 스키마의 ${k}`);
      return { json: j };
    },
  };
}
const ctx = () => ({
  cfg: { ...DEFAULT_SETTINGS, aceMore: 'off' /* 👔 v228.111 승우 매수 늘리기 끔 = 예전 시험 */, stfPlan: 'off', codeCrew: false }, snap: { picks: [pick('KRW-AAA', '에이', 1000)], market: { btcChg24h: 2, breadthUpPct: 60 } }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-18', weights: {}, agentLessons: () => [], needConf: 65, newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
});
const io = () => { const said = []; return { said, say: (a, t) => said.push([a, t]), busy() {}, note() {}, recall: () => [] }; };

test('스캘핑 회의: 직원 전원이 회의하고, ACE가 돌파 작전을 남기면 대기 목록으로', async () => {
  const ZEN = { verdict: 'BUY', conviction: 70, bull_best: '강세', bear_best: '약세', risk_codes: [], risk_evidence: '', thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정' };
  const llm = fakeLLM({
    ZEN: [ZEN], BLITZ: [{ stop_price: 993, target_price: 1012, size_pct: 100, rationale: '', summary: '' }, { wait_price: 0, breakout_price: 1006, stop_price: 1001, target_price: 1015, rationale: '매도벽 위', summary: '1006 넘으면' }],
    ACE: [{ decision: 'HOLD', confidence: 70, size_multiplier: 0.8, premortem: '', risk_codes: ['resistance'], risk_evidence: '[K1] 1006 매도벽', summary: '저항 아래' }],
  });
  const o = io();
  const r = await runResearch(llm, ctx(), o);
  for (const a of ['NOVA', 'VIBE', 'LEVI', 'TARO', 'DIANA']) assert.ok(llm.calls.includes(a), a + ' ' + llm.calls.join(','));
  assert.equal(r.regime, 'risk_on');
  assert.equal(r.waits.length, 1);
  const w = r.waits[0];
  assert.equal(w.kind, 'breakout'); assert.equal(w.entry, 1006); assert.equal(w.scalp, true);
  assert.equal(w.guardMult, 0.8); assert.equal(w.conf, 70);
  assert.equal(w.by, 'BLITZ'); assert.deepEqual(w.plan, { stop_price: 1001, target_price: 1015 });
  assert.ok(w.expiresAt - w.setAt === SCALP.waitMin * 60e3);
});

test('🔢 코드 직원 회의: 재윤·헌재·성안·태오·서진·민호는 AI 안 부름, 결과 모양은 그대로', async () => {
  const ZEN = { verdict: 'BUY', conviction: 70, bull_best: '강세', bear_best: '약세', risk_codes: [], risk_evidence: '', thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정' };
  const llm = fakeLLM({ ZEN: [ZEN], ACE: [{ decision: 'BUY', confidence: 75, size_multiplier: 0.9, premortem: '', risk_codes: [], risk_evidence: '', summary: '삼' }] });
  const c = ctx(); c.cfg = { ...DEFAULT_SETTINGS, aceMore: 'off' /* 👔 v228.111 승우 매수 늘리기 끔 = 예전 시험 */, stfPlan: 'off' }; // codeCrew 기본 켬 · 🧠 v228.76 예전 길(민재 AI)을 시험 (1층 모델은 stfplan.test)
  c.snap.picks[0].sim = { stopPct: 0.8, targetPct: 1.4 };
  c.snap.picks[0].sf = { m5: { atrPct: 0.4, rsi14: 55, aboveEma20: true, macdHist: 1 }, ret5m: 0.3, ret15m: 0.6, upBars10m: 7, value5mVsAvg: 2.2, posIn60mRangePct: 70, ret60m: 1, hi60m: 1010, vsVwap60mPct: 0.4 };
  c.snap.picks[0].book = { imbalance: 0.4, spreadPct: 0.05 };
  const o = io();
  const r = await runResearch(llm, c, o);
  for (const a of ['DIANA', 'LEVI', 'BLITZ', 'AGGR', 'NEUT', 'CONS']) assert.ok(!llm.calls.includes(a), a + ' 는 AI 안 부름: ' + llm.calls.join(','));
  for (const a of ['NOVA', 'TARO', 'VIBE', 'BULL', 'BEAR', 'ZEN', 'ACE']) assert.ok(llm.calls.includes(a), a);
  assert.equal(r.decision, 'BUY');
  assert.equal(r.plan.code, true);
  assert.equal(r.plan.stop_price, 992); assert.equal(r.plan.target_price, 1014); // 손절 0.8% · 목표 시완 1.4% (0.8×1.7=1.36 이상)
  assert.deepEqual(Object.keys(r.guard.team), ['AGGR', 'NEUT', 'CONS']);
  assert.ok(Object.values(r.guard.team).every(v => v.approve && v.code));
  assert.equal(r.analysts.d.code, true); assert.equal(r.analysts.l.code, true);
  assert.ok(r.analysts.d.items[0].score > 0, '매수벽 + 거래대금 몰림');
  assert.equal(r.analysts.tc.items[0].market, 'KRW-AAA'); // 민재 코드 그림자
  assert.ok(o.said.some(([a, t]) => a === 'CONS' && /코드 계산/.test(t)));
});

// 작전 실행 (엔진)
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const bars = (n, step) => { const t0 = Date.now() - n * step * 60e3; return Array.from({ length: n }, (_, i) => { const p = 1000 + i * 0.2 + Math.sin(i / 3) * 0.6; return { candle_date_time_kst: kst(t0 + i * step * 60e3), opening_price: p - 0.1, high_price: p * 1.001, low_price: p * 0.999, trade_price: p, candle_acc_trade_price: 1e8, candle_acc_trade_volume: 1e5 }; }).reverse(); };
async function engine(px) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, simGate: false });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = [];
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.st.lastCycle = Date.now();
  e.api = {
    ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: x === 'KRW-BTC' ? 1e8 : px, signed_change_rate: 0.01, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })),
    candles: async (m, unit, n) => bars(n, unit === 'day' ? 1440 : unit),
    orderbook: async () => [], warnings: async () => [],
  };
  e.llm = { ready: true, ask: async () => { throw new Error('작전 실행에서 AI를 부르면 안 됨'); } };
  return { e, said };
}
const wItem = o => ({ market: 'KRW-XRP', name: '엑스알피', entry: 1006, ref: 1000, upPct: 0.6, dropPct: 0, atrPct: 0.4, by: 'ACE', kind: 'breakout', scalp: true, conf: 70, guardMult: 1, setAt: Date.now() - 60e3, expiresAt: Date.now() + 20 * 60e3, regime: 'risk_on', zen: { thesis: '논리', invalidation: '무효', key_evidence: [] }, bull: '', bear: '', views: {}, ...o });

test('돌파 작전: 가격을 넘으면 리스크 팀(코드) 검토 → 승우 결재를 받고 삼 (결재 크기로)', async () => {
  const { e, said } = await engine(1007);
  const asked = [];
  const reqs = [];
  e.llm = { ready: true, ask: async q => { asked.push(q.who); reqs.push(q); return ['AGGR', 'NEUT', 'CONS'].includes(q.who) ? { json: { verdict: 'approve', reasons: '거래량과 함께 넘어 괜찮아요 (코드 계산 참고)', risk_codes: [], stop: 0, target: 0, size: 0 } } : { json: { decision: 'BUY', confidence: 72, size_multiplier: 0.6, premortem: '돌파 실패 시 박스 안으로', risk_codes: [], risk_evidence: '', summary: '거래량과 함께 넘었어요' } }; } };
  e.st.waits = [wItem()];
  const tag = await e.checkWaits();
  assert.equal(tag, 'buy', said.join('\n'));
  assert.deepEqual(asked.slice().sort(), ['ACE', 'AGGR', 'CONS', 'NEUT']); // 📝 v229 리스크 팀은 Haiku(깊게 생각) 셋 → 결재는 승우
  assert.equal(asked.at(-1), 'ACE');
  for (const q of reqs.filter(x => x.who !== 'ACE')) { assert.equal(q.model, 'claude-haiku-5-5'); assert.equal(q.think, 'adaptive'); assert.equal(q.effort, 'medium'); assert.equal(q.maxTokens, 8000); } // 🧠 v228.76 1층 모델 · ⏱ v228.85 8000 · ⚡ v228.87 보통
  assert.equal(e.st.pending, null);
  assert.equal(e.st.positions.length, 1);
  const p = e.st.positions[0];
  assert.equal(p.scalp, true); assert.equal(p.market, 'KRW-XRP');
  assert.ok((p.entry - p.stop) / p.entry * 100 <= SCALP.stopMax + 1e-9);
  assert.ok(said.some(t => t.includes('작전 조건 도착') && t.includes('결재')));
  assert.ok(said.some(t => /^(✅ 승우 승인|✏️ 승우 수정승인): /.test(t)), said.join('\n')); // 👔 v229 승우 최종 승인 줄 (크기 ×0.6 은 수정승인)
  assert.ok(said.some(t => /코드 계산/.test(t)), '태오·서진·민호 의견');
});

test('돌파 작전: 승우가 결재 안 하면 안 삼', async () => {
  const { e, said } = await engine(1007);
  e.llm = { ready: true, ask: async () => ({ json: { decision: 'HOLD', confidence: 40, size_multiplier: 0.25, premortem: '', risk_codes: ['sell_pressure'], risk_evidence: '[K1] 매도 쏠림', summary: '체결이 매도 쪽이에요' } }) };
  e.st.waits = [wItem()];
  assert.equal(await e.checkWaits(), 'waitno');
  assert.equal(e.st.positions.length, 0);
  assert.equal(e.st.waits.length, 0);
  assert.ok(said.some(t => t.includes('결재가 안 나서')));
});

test('돌파 작전: 코드 직원을 끄면 리스크 팀도 AI로 셋 다 의견 → 승우 결재', async () => {
  const { e, said } = await engine(1007);
  e.cfg.codeCrew = false;
  const asked = [];
  e.llm = { ready: true, ask: async q => { asked.push(q.who); return q.who === 'ACE'
    ? { json: { decision: 'BUY', confidence: 70, size_multiplier: 0.5, premortem: '', risk_codes: [], risk_evidence: '', summary: '삽니다' } }
    : { json: { view: '괜찮아요', key_risk: '없음', approve: true, risk_codes: [], risk_evidence: '', size_multiplier: 0.7, premortem: '밀리면' } }; } };
  e.st.waits = [wItem()];
  assert.equal(await e.checkWaits(), 'buy', said.join('\n'));
  assert.deepEqual(asked.slice().sort(), ['ACE', 'AGGR', 'CONS', 'NEUT']);
  assert.equal(asked.at(-1), 'ACE'); // 리스크 팀 다음에 승우
});

test('돌파 작전: 결재받는 사이 추격 한도(+0.5%)를 넘으면 안 삼', async () => {
  const { e, said } = await engine(1007);
  e.llm = { ready: true, ask: async () => { const t = e.api.ticker; e.api.ticker = async m => (await t(m)).map(x => ({ ...x, trade_price: x.market === 'KRW-BTC' ? 1e8 : 1013 })); return { json: { decision: 'BUY', confidence: 72, size_multiplier: 0.6, premortem: '', risk_codes: [], risk_evidence: '', summary: '삽니다' } }; } };
  e.st.waits = [wItem()];
  assert.equal(await e.checkWaits(), 'waitchase', said.join('\n'));
  assert.equal(e.st.positions.length, 0);
  assert.ok(said.some(t => t.includes('결재받는 사이')));
});

test('돌파 작전: 결재 중 충전금이 떨어지면 안 사고 회의 쉼', async () => {
  const { e } = await engine(1007);
  e.llm = { ready: true, ask: async () => { throw Object.assign(new Error('Your credit balance is too low'), { status: 400 }); } };
  e.st.waits = [wItem()];
  assert.equal(await e.checkWaits(), 'waiterr');
  assert.equal(e.st.positions.length, 0);
  assert.ok(e.st.credit);
});

test('돌파 작전: 회의에서 이미 결재받은 가격(approved)이면 AI 없이 바로 삼', async () => {
  const { e, said } = await engine(1007);
  e.st.waits = [wItem({ approved: true })];
  assert.equal(await e.checkWaits(), 'buy', said.join('\n'));
  assert.equal(e.st.positions.length, 1);
  assert.ok(said.some(t => t.includes('이미 리스크 팀 검토·승우 결재')));
});

test('돌파 작전: 이미 너무 올라갔으면 추격하지 않음, 아직이면 기다림', async () => {
  const { e, said } = await engine(1003);
  e.st.waits = [wItem()];
  assert.equal(await e.checkWaits(), null);
  assert.equal(e.st.waits.length, 1);
  const b = await engine(1012);
  b.e.st.waits = [wItem()];
  assert.equal(await b.e.checkWaits(), null);
  assert.equal(b.e.st.waits.length, 0);
  assert.equal(b.e.st.positions.length, 0);
  assert.ok(b.said.some(t => t.includes('추격')));
});

test('스캘핑 엔진: 분석 15분마다, 예측 채점 1시간 뒤', async () => {
  const { e } = await engine(1000);
  e.cfg.analysisEveryMin = 45;
  assert.equal(e.everyMin(), 15);
  assert.equal(e.horizonH(), 1);
  e.cfg.style = 'swing';
  assert.equal(e.everyMin(), 45);
});

test('waitPlan: 성안이 정한 손절·목표를 실제 체결가 비율로 옮기고, 말이 안 되면 시뮬로', async () => {
  const { waitPlan } = await import('../../app/js/engine.js');
  const p = waitPlan({ entry: 1000, plan: { stop_price: 990, target_price: 1020 } }, 1002);
  assert.ok(Math.abs(p.stop_price - 1002 * 0.99) < 1e-9 && Math.abs(p.target_price - 1002 * 1.02) < 1e-9);
  assert.equal(waitPlan({ entry: 1000 }, 1000), null);                                            // 가격 없음
  assert.equal(waitPlan({ entry: 1000, plan: { stop_price: 1001, target_price: 1020 } }, 1000), null); // 손절이 위
  assert.equal(waitPlan({ entry: 1000, plan: { stop_price: 900, target_price: 1300 } }, 1000), null);  // 손절 -10%: 너무 멂
  assert.equal(waitPlan({ entry: 1000, plan: { stop_price: 990, target_price: 1005 } }, 1000), null);  // 목표가 손절 폭보다 작음
});

// v154: 대기 작전에 손절·목표가 없을 때(🔢 코드 성안은 늘 0) 회의와 같은 코드 성안 계획 · 서진 기대 수익 · 대기 작전은 늘 승우 결재
const wPick = (o = {}) => ({ market: 'KRW-XRP', name: '엑스알피', ticker: { price: 1007 }, f: { atrPct: 0.5 }, book: { imbalance: 0.1, spreadPct: 0.02 }, tape: { buyPct: 60 },
  sf: { ret15m: 0.3, ret5m: 0.1, posIn60mRangePct: 60, value5mVsAvg: 1.2, ret60m: 0.5, m5: { aboveEma20: true, rsi14: 55, atrPct: 0.3 } },
  sim: { ref: true, scalp: true, stopPct: 0.5, targetPct: 0.85, rtPct: 0.2, knn: { n: 60, ev: 0.12, calN: 0, baseEv: -0.2 }, stopMap: { rows: [{ stop: 0.5, target: 0.85, ev: -0.18 }] } }, ...o });
test('⚡ 작전 계획이 없으면 코드 성안 계획(🔧 손절 배수 반영)으로 결재 · 대기 작전은 기록이 좋아도 코드가 대신하지 않음', async () => {
  const { save, load } = await import('../../app/js/store.js');
  const { blitzPlan } = await import('../../app/js/codecrew.js');
  const { e } = await engine(1007);
  const asked = [];
  e.llm = { ready: true, ask: async q => { asked.push(q); return { json: { decision: 'HOLD', confidence: 40, size_multiplier: 0.25, premortem: '', risk_codes: ['sell_pressure'], risk_evidence: '[K1]', summary: '보류' } }; } };
  const good = { code: 'BUY', ace: 'BUY', conf: 80, need: 60, probe: false, size: 0.6, codeSize: 0.6 };
  save('tune', { knobs: { BLITZ: { stopX: 1.25, tgtX: 1 } } });
  save('aceShadow', [...Array(60).fill(good), ...Array(60).fill({ ...good, via: 'wait' })]);
  try {
    const pk = wPick(), exp = blitzPlan(pk, true);
    assert.ok(Math.abs((1 - exp.stop_price / 1007) * 100 - 0.625) < 0.01, '시완 0.5% × 손절 배수 1.25');
    assert.equal(await e.scalpGo(wItem(), pk), 'waitno');
    const ace = asked.filter(q => q.who === 'ACE');
    assert.equal(ace.length, 1); // 대기 작전 결재는 늘 진짜 승우
    assert.ok(ace[0].user.includes(`"stop_price":${exp.stop_price},"target_price":${exp.target_price}`), ace[0].user.slice(0, 400));
    const row = load('aceShadow', []).at(-1);
    assert.deepEqual([row.via, row.need, row.ace], ['wait', e.needConf(), 'HOLD']);
  } finally { save('tune', null); save('aceShadow', []); }
});

test('⚡ 최소 손절 작전(0.5%·0.85%): 비슷한 장면이 비용 빼고 플러스면 서진이 반대 안 해 코드 매수 판정이 나옴 (그림자 기록)', async () => {
  const { save, load } = await import('../../app/js/store.js');
  const { e, said } = await engine(1007);
  e.llm = { ready: true, ask: async () => ({ json: { decision: 'HOLD', confidence: 40, size_multiplier: 0.25, premortem: '', risk_codes: ['sell_pressure'], risk_evidence: '[K1]', summary: '보류' } }) };
  save('aceShadow', []);
  try {
    assert.equal(await e.scalpGo(wItem(), wPick()), 'waitno');
    assert.ok(said.some(t => /손익 비율 0.93 : 1로 1이 조금 안 되지만/.test(t)), said.join('\n')); // 왕복 0.2(수수료 관문과 같은 비용 · 호가 차이 0.02 포함)
    assert.equal(load('aceShadow', []).at(-1).code, 'BUY'); // 예전엔 서진 반대로 null (코드 판정 시험이 안 쌓였음)
    // 비슷한 장면이 마이너스면 예전처럼 반대 → 코드 판정 없음 (🧭 v171: 장면 순위 증명 전에도 마이너스 근거는 씀)
    const b = await engine(1007);
    b.e.llm = e.llm;
    const n0 = load('aceShadow', []).length;
    assert.equal(await b.e.scalpGo(wItem(), wPick({ sim: { ...wPick().sim, knn: { n: 60, ev: -0.1, calN: 0, baseEv: -0.2 } } })), 'waitno');
    // 🛡 v228.16 서진(코드 판정)의 반대가 위원회 결론 → 승우 결재 없이 접음 (코드 판정 그림자 줄도 안 쌓임 · 예전엔 승우까지 가서 code null)
    assert.equal(load('aceShadow', []).length, n0);
    assert.ok(b.said.some(t => /리스크 위원회 기각/.test(t)), b.said.join('\n'));
  } finally { save('aceShadow', []); }
});
