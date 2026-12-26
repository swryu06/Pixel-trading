// 🤖 승우 코드 판정 · 🧊 연패 브레이크 · 💱 지정가 먼저 매수 · 🏃 매도 회의 자동 교정
import test from 'node:test';
import assert from 'node:assert/strict';
import { aceCode, aceSkip, aceStats, aceAgree, aceRow, ACE_CODE } from '../../app/js/acecode.js';
import { strongExit } from '../../app/js/scorelearn.js';
import { Broker } from '../../app/js/broker.js';
import { normalize, keptTooLong } from '../../app/js/sellmeet.js';
import { sellMeetStats } from '../../app/js/journal.js';

const V = (a, b, c) => ({ AGGR: a, NEUT: b, CONS: c });
const yes = (s = 0.8) => ({ approve: true, size_multiplier: s, risk_codes: [] });
const no = code => ({ approve: false, size_multiplier: 0.25, risk_codes: [code], risk_evidence: 'x' });

test('🤖 분명한 매수 · 분명한 보류 · 애매하면 null', () => {
  const buy = aceCode({ verdict: 'BUY', conviction: 70 }, V(yes(1), yes(0.6), yes(0.5)), 60);
  assert.equal(buy.decision, 'BUY'); assert.equal(buy.confidence, 70); assert.equal(buy.size_multiplier, 0.6);
  const hold = aceCode({ verdict: 'BUY', conviction: 80 }, V(yes(), no('chase'), no('thin')), 60);
  assert.equal(hold.decision, 'HOLD'); assert.deepEqual(hold.risk_codes, ['chase', 'thin']);
  assert.equal(aceCode({ verdict: 'BUY', conviction: 55 }, V(yes(), yes(), yes()), 60), null); // 확신 미달
  assert.equal(aceCode({ verdict: 'BUY', conviction: 80 }, V(yes(), yes(), no('chase')), 60), null); // 한 명 반대
  assert.equal(aceCode({ verdict: 'BUY', conviction: 80 }, null, 60), null); // 리스크 팀 꺼짐
});

test('🤖 50건 · 일치 90% 넘어야 대신하고, 5번 중 1번은 진짜 승우', () => {
  const code = { decision: 'BUY' };
  // v154: 확신 기준(need)·크기가 남은 기록만 셈 (예전 기록은 따로 시험)
  const row = ace => ({ code: 'BUY', ace, conf: 70, need: 60, probe: false, size: 0.6, codeSize: 0.6 });
  const mk = (n, ok) => Array.from({ length: n }, (_, i) => row(i < ok ? 'BUY' : 'HOLD'));
  assert.equal(aceSkip({ aceCode: true }, code, mk(49, 49)), false);
  assert.equal(aceSkip({ aceCode: true }, code, mk(50, 44)), false); // 88%
  assert.equal(aceSkip({ aceCode: false }, code, mk(50, 50)), false);
  assert.equal(aceSkip({ aceCode: true }, null, mk(50, 50)), false);
  const log = mk(50, 50);
  let skips = 0;
  for (let i = 0; i < ACE_CODE.audit * 4; i++) { const s = aceSkip({ aceCode: true }, code, log); if (s) skips++; log.push(s ? { code: 'BUY', ace: null, skip: true } : row('BUY')); }
  assert.equal(skips, ACE_CODE.audit * 4 - 4);
  assert.equal(aceStats(log).skipped, skips);
});

test('🏃 매도 회의 교정 중이면 ⭐ 매도 방식에서 목표 없이 추적은 안 고름', () => {
  const list = Array.from({ length: 40 }, () => ({ src: 'TEAM', xv: { base: 0.1, long: 0.12, trail: 0.4, loose: 0.05 } }));
  assert.equal(strongExit(list).pick, 'trail');
  assert.equal(strongExit(list, { noTrail: true }).pick, 'base');
  list.forEach(p => { p.xv.long = 0.3; });
  assert.equal(strongExit(list, { noTrail: true }).pick, 'long');
});

function limitApi({ limitDone }) {
  const calls = [];
  return {
    calls,
    orderbook: async () => [{ orderbook_units: [{ ask_price: 1000, bid_price: 999 }] }],
    accounts: async () => [], // 주문 전 잔고 기록 (v154)
    buyLimit: async (m, p, v) => { calls.push(['limit', m, p, v]); return { uuid: 'L' }; },
    buyMarketKRW: async (m, krw) => { calls.push(['market', m, krw]); return { uuid: 'M' }; },
    cancel: async u => { calls.push(['cancel', u]); },
    order: async u => u === 'L'
      ? (limitDone ? { state: 'done', trades: [{ volume: '99.96', funds: '99960' }], paid_fee: '40' } : { state: 'cancel', trades: [{ volume: '40', funds: '40000' }], paid_fee: '16' })
      : { state: 'done', trades: [{ volume: '59', funds: '59950' }], paid_fee: '24' },
  };
}
const cfg = { mode: 'live', feePct: 0.04, slippagePct: 0.05, capitalKRW: 1e6 };

test('💱 지정가로 다 사지면 시장가 안 씀', async () => {
  const api = limitApi({ limitDone: true });
  const f = await new Broker(api, cfg).buy({}, 'KRW-X', 100000, 1000);
  assert.equal(api.calls[0][0], 'limit'); assert.equal(api.calls[0][2], 1000); assert.equal(api.calls[0][3], 99.96001599);
  assert.ok(!api.calls.some(c => c[0] === 'market'));
  assert.equal(f.qty, 99.96); assert.equal(f.cost, 100000); assert.ok(Math.abs(f.avg - 1000) < 1e-9); assert.equal(f.uuid, 'L');
});

test('💱 일부만 사지면 남은 돈은 시장가로, 합쳐서 기록', async () => {
  const api = limitApi({ limitDone: false });
  const f = await new Broker(api, cfg).buy({}, 'KRW-X', 100000, 1000);
  const m = api.calls.find(c => c[0] === 'market');
  assert.equal(m[2], 59984); // 100000 - (40000 + 16)
  assert.equal(f.qty, 99); assert.equal(f.cost, 40016 + 59974); assert.equal(f.fee, 40);
  assert.equal(f.limit.qty, 40);
});

test('💱 호가를 못 읽거나 꺼져 있으면 바로 시장가', async () => {
  const api = limitApi({ limitDone: true });
  api.orderbook = async () => { throw new Error('x'); };
  await new Broker(api, cfg).buy({}, 'KRW-X', 100000, 1000);
  assert.equal(api.calls[0][0], 'market');
  const api2 = limitApi({ limitDone: true });
  await new Broker(api2, { ...cfg, limitBuy: false }).buy({}, 'KRW-X', 100000, 1000);
  assert.equal(api2.calls[0][0], 'market');
});

test('🏃 더 들고 가기 채점이 나쁘면 목표가·20분 점검에서 그냥 팖 (원래 뜻은 기록)', () => {
  const pos = { entry: 100, stop: 99, target: 102 };
  const run = normalize({ decision: 'LET_RUN' }, 'target', pos, 102.5, { sellKept: true });
  assert.equal(run.act, 'sell'); assert.equal(run.want, 'run'); assert.ok(run.note);
  const more = normalize({ decision: 'HOLD_MORE' }, 'scalptime', pos, 100.1, { sellKept: true });
  assert.equal(more.act, 'sell'); assert.equal(more.want, 'more');
  assert.equal(normalize({ decision: 'LET_RUN' }, 'target', pos, 102.5, {}).act, 'run');
  const list = [...Array(5)].map((_, i) => ({ act: i < 2 ? 'run' : 'sell', want: i < 2 ? undefined : 'more', good: true, ret20: i < 2 ? 0.5 : -0.4 }));
  const st = sellMeetStats(list);
  assert.equal(st.ran.n, 5); assert.equal(st.ran.good, 40);
  assert.equal(keptTooLong(st), true);
  assert.equal(keptTooLong(sellMeetStats(list.slice(0, 4))), false);
});

test('📏 직원 방향은 5분봉 정확한 시각 + 같은 회의 후보 평균 빼고 채점', async () => {
  const { save, load } = await import('../../app/js/store.js');
  const { scorePredictions } = await import('../../app/js/journal.js');
  const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  const at0 = Math.floor((Date.now() - 3 * 3600e3) / 300e3) * 300e3, t = at0 + 3600e3, at = new Date(at0).toISOString();
  const px = { 'KRW-A': 103, 'KRW-B': 101, 'KRW-C': 99 }; // 평균 +1%
  const api = { candles: async (m, unit) => unit === 5
    ? [{ candle_date_time_kst: kst(t - 300e3), trade_price: 1 }, { candle_date_time_kst: kst(t), trade_price: px[m] }]
    : [{ candle_date_time_kst: kst(t), trade_price: 500 }] };
  save('preds', ['KRW-A', 'KRW-B', 'KRW-C'].map(m => ({ at, market: m, price: 100, verdict: 'UP', src: 'DIANA', horizonH: 1, ret: null })));
  await scorePredictions(api, { feePct: 0.04, slippagePct: 0.05 });
  const ps = load('preds', []);
  assert.deepEqual(ps.map(p => p.ret), [3, 1, -1]); // 1시간봉(500)이 아니라 5분봉 정확한 시각
  assert.deepEqual(ps.map(p => p.ex), [2, 0, -2]);
  assert.deepEqual(ps.map(p => p.hit), [true, null, false]); // B는 다 같이 오른 만큼만 → 판정 없음
  save('preds', []);
});

test('⏱ 1분봉은 개수가 아니라 시각으로: 거래 없는 분이 빠져도 n분 전과 비교 · 안 움직인 봉은 양봉 아님', async () => {
  const { scalpFeatures } = await import('../../app/js/ta.js');
  const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  const t0 = Date.UTC(2026, 11, 1, 0, 0);
  // 120분 중 짝수 분에만 거래 (60개). 가격은 분마다 +1
  const c1 = [];
  for (let m = 0; m < 120; m += 2) c1.push({ t: kst(t0 + m * 60e3), open: 1000 + m, high: 1000 + m, low: 1000 + m, close: 1000 + m, volume: 1, value: 1000 });
  const f = scalpFeatures(c1, null);
  // 마지막 118분 · 5분 전(113분) 이전 마지막 거래는 112분 → +6 (개수로 셌으면 10개 전=98분 → +20)
  assert.equal(f.ret5m, +((1118 / 1112 - 1) * 100).toFixed(2));
  assert.equal(f.upBars10m, 0); // 시가=종가인 봉은 양봉으로 안 셈
  assert.equal(f.value5mVsAvg, 1.2); // 최근 5분 3번(3000) ÷ 그 전 60분 30번의 5분 평균(2500), 거래 없던 분은 0
});

test('⏱ 재윤·하준은 ⚡스캘핑에서 20분 뒤 채점, 시장 평균은 같은 채점 시점끼리만', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../../app/js/engine.js', import.meta.url), 'utf8');
  assert.match(src, /SHORT_SRC = new Set\(\['DIANA', 'TAPE'\]\), SHORT_H = 1 \/ 3/);
  const { save, load } = await import('../../app/js/store.js');
  const { scorePredictions } = await import('../../app/js/journal.js');
  const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  const at0 = Math.floor((Date.now() - 3 * 3600e3) / 300e3) * 300e3, at = new Date(at0).toISOString();
  const t20 = at0 + 20 * 60e3, t60 = at0 + 3600e3;
  const px = { 'KRW-A': [102, 110], 'KRW-B': [100, 110], 'KRW-C': [98, 110] };
  const api = { candles: async (m, unit) => unit === 5 ? [{ candle_date_time_kst: kst(t20), trade_price: px[m][0] }, { candle_date_time_kst: kst(t60), trade_price: px[m][1] }] : [] };
  save('preds', [
    ...['KRW-A', 'KRW-B', 'KRW-C'].map(m => ({ at, market: m, price: 100, verdict: 'UP', src: 'DIANA', horizonH: 1 / 3, ret: null })),
    ...['KRW-A', 'KRW-B', 'KRW-C'].map(m => ({ at, market: m, price: 100, verdict: 'HOLD', src: 'TEAM', horizonH: 1, ret: null })),
  ]);
  await scorePredictions(api, { feePct: 0.04, slippagePct: 0.05 });
  const d = load('preds', []).filter(p => p.src === 'DIANA');
  assert.deepEqual(d.map(p => p.ret), [2, 0, -2]); // 20분 뒤 가격
  assert.deepEqual(d.map(p => p.ex), [2, 0, -2]); // 1시간 채점(+10%)과 안 섞임
  save('preds', []);
});

test('🔧 자동 조정: 하준 기준도 다시 채점, 리스크 팀은 걸린 후보가 더 나빴는지로 한 칸', async () => {
  const { tuneAnalyst, tuneRisk, riskSep, runTune, tuneState } = await import('../../app/js/tune.js');
  const { knobs, riskRows, riskChecks, KNOBS } = await import('../../app/js/codecrew.js');
  const { tapeScore } = await import('../../app/js/tape.js');
  const { save } = await import('../../app/js/store.js');
  save('tune', null);
  // 기본값에선 예전과 똑같은 점수 · 점검
  assert.equal(tapeScore({ n: 20, buyPct: 65, paceX: 1, whaleN: 0, depthRatio: 0.67 }).score, 0.5);
  assert.equal(riskChecks({ tape: { buyPct: 44 }, book: { spreadPct: 0.25, imbalance: -0.3 } }, true, {}).map(r => r.lv).join(), '0.5,0,0,0.5,0.5'); // 매도 쏠림 · (1분봉 없어 15분봉 점검 2개) · 호가 차이 · 매도벽 아슬
  // 하준: 매수 56%가 실제로 계속 오름 → 기준을 60에서 51로 내리면 맞음
  const t0 = Date.now() - 864e5, rows = [];
  for (let i = 0; i < 40; i++) { // 섞어서 (최근 1/3 확인에도 같은 줄이 있게)
    rows.push({ src: 'TAPE', at: new Date(t0 + 2 * i * 6e4).toISOString(), inp: { n: 20, buyPct: 57, paceX: 1, whaleN: 0 }, ret: 0.5 });
    rows.push({ src: 'TAPE', at: new Date(t0 + (2 * i + 1) * 6e4).toISOString(), inp: { n: 20, buyPct: 75, paceX: 1, whaleN: 0 }, ret: i % 2 ? 0.5 : -0.5 });
  }
  const tr = tuneAnalyst(rows, 'TAPE', knobs('TAPE', null));
  assert.equal(tr.change?.key, 'buy'); assert.equal(tr.change.to, 52);
  // 리스크: 호가 차이 0.22%인 후보들이 실제로 나빴음 → 걸림 기준 0.3 → 0.255로 낮춤
  const team = []; // 10건마다 0.05% 6 · 0.27% 3 · 0.4% 1 (걸린 후보 20건 이상 + 최근 1/3 확인용)
  for (let i = 0; i < 90; i++) { const j = i % 10, spread = j < 6 ? 0.05 : j < 9 ? 0.27 : 0.4; team.push({ src: 'TEAM', at: new Date(t0 + i * 6e4).toISOString(), rk: { sc: true, spread }, xr: spread === 0.05 ? 0.3 : spread === 0.27 ? -0.6 : -0.8 }); }
  assert.equal(riskSep(team, 'spread', knobs('RISK', null)).on, 9);
  const rr = tuneRisk(team, knobs('RISK', null));
  assert.equal(rr.change?.key, 'spread'); assert.equal(rr.change.to, 0.255);
  assert.ok(riskRows({ sc: true, spread: 0.27 }, { ...knobs('RISK', null), spread: 0.255 }).some(r => r.code === 'thin_book' && r.on));
  assert.equal(tuneRisk(team.slice(0, 20), knobs('RISK', null)).change, null); // 60건 전엔 안 바꿈
  // runTune 에서 저장 · 기록
  const ch = runTune([...rows, ...team], 99);
  assert.ok(ch.some(c => c.who === 'RISK') && ch.some(c => c.who === 'TAPE'));
  assert.equal(tuneState().knobs.RISK.spread, 0.255);
  assert.ok(KNOBS.TAPE && KNOBS.RISK);
  save('tune', null);
});

test('🔍 출구 규칙 진단: 어디서 팔렸나 · 그냥 1시간과 비교', async () => {
  const { exitWhy, exitWalk } = await import('../../app/js/analog.js');
  const { xrWhy } = await import('../../app/js/scorelearn.js');
  const bar = (o, h, l, c) => ({ open: o, high: h, low: l, close: c });
  const flat = Array.from({ length: 12 }, () => bar(100, 100.1, 99.9, 100));
  assert.deepEqual(exitWhy(100, [bar(100, 100, 98, 99), ...flat], 1, 2), { r: -1, why: 'stop', min: 5 });
  assert.equal(exitWhy(100, [bar(98, 99, 97, 98), ...flat], 1, 2).why, 'gap');
  assert.deepEqual(exitWhy(100, [bar(100, 102.5, 100, 102), ...flat], 1, 2), { r: 2, why: 'target', min: 5 });
  const c = exitWhy(100, [bar(100, 100.2, 99.5, 99.8), bar(99.8, 100, 99.5, 99.7), bar(99.7, 99.9, 99.5, 99.6), bar(99.6, 99.8, 99.4, 99.7), ...flat], 1, 2);
  assert.equal(c.why, 'check'); assert.equal(c.min, 20);
  assert.equal(exitWhy(100, [bar(100, 100.2, 99.9, 100), ...Array.from({ length: 3 }, () => bar(100, 100.2, 99.9, 100))], 1, 2, { maxBars: 4 }).why, 'time'); // 정확히 본전(0%)은 엔진처럼 '미만' 아님 → 계속 들고 → 4봉에서 끝
  assert.equal(exitWalk(100, [bar(100, 100, 98, 99), ...flat], 1, 2), -1);
  const ps = [];
  for (let i = 0; i < 25; i++) ps.push({ src: 'TEAM', xr: -0.7, xw: i < 15 ? 'stop' : 'check', xm: i < 15 ? 10 : 20, xh: 0.3, x0: 0 });
  const d = xrWhy(ps);
  assert.equal(d.n, 25); assert.equal(d.rule, -0.7); assert.equal(d.hold, 0.3); assert.equal(d.verdict, 'rules'); assert.equal(d.cut, 100);
  assert.equal(d.rows.find(r => r.k === 'stop').n, 15);
});

test('💱 업비트 문턱: 막은 쪽도 호가 차이 빼고 채점 · 호가 차이만으로 막힌 게 남았으면 기준 올림', async () => {
  const { upGateStats, spreadMaxOf, spOf, upGateCheck, UPGATE } = await import('../../app/js/upgate.js');
  const e = (sp, ret, ok = false) => ({ kind: 'upbit', ok, ret, tags: ok ? [] : ['spread'], why: ok ? [] : [`호가 차이 넓음 (${sp}%)`], info: {} });
  assert.equal(spOf(e(0.31, 1)), 0.31);
  const st = upGateStats([e(0.3, 0.5), e(0.4, 0.4)], 0.2);
  assert.equal(st.block.raw, 0.45); assert.equal(st.block.avg, 0.1); assert.equal(st.block.up, 0);
  // 0.3% 이하 15건: 호가·비용 빼고 +0.2 → 0.3까지 올림. 0.4%짜리는 빼면 손해라 0.35·0.4 는 안 됨
  const list = [...Array.from({ length: 15 }, () => e(0.28, 0.7)), ...Array.from({ length: 10 }, () => e(0.4, 0.3))];
  const sm = spreadMaxOf(list, 0.2);
  assert.equal(sm.max, 0.3);
  assert.equal(spreadMaxOf(list.slice(0, 10), 0.2).max, UPGATE.spreadMax);
  const book = { spreadPct: 0.28, imbalance: 0 }, lead = { usualGapPct: 2, gapPct: 0 };
  assert.ok(upGateCheck({ lead, book }).why.some(w => /호가 차이/.test(w)));
  assert.ok(!upGateCheck({ lead, book, spreadMax: 0.3 }).why.some(w => /호가 차이/.test(w)));
  assert.equal(upGateCheck({ lead, book }).info.spread, 0.28);
});

test('✋ 도현 거절 팝업 내용', async () => {
  const { zenNope } = await import('../../app/js/engine.js');
  const p = zenNope({ name: '비트', zen: { verdict: 'HOLD', conviction: 42.4, risk_codes: [] } }, true);
  assert.equal(p.kind, 'nope'); assert.equal(p.verdict, '관망'); assert.equal(p.conf, 42); assert.match(p.why, /재회의/);
  assert.equal(zenNope({ name: 'x', zen: { verdict: 'AVOID' } }).verdict, '회피');
});

test('✋ 도현 거절 맞음 비율 · 💸 수수료 못 넘는 매수 막기', async () => {
  const J = await import('../../app/js/journal.js');
  const { feeGate, zenNope } = await import('../../app/js/engine.js');
  const cfg = { feePct: 0.04, slippagePct: 0.05 }; // 왕복 0.18%
  const z = (verdict, ret) => ({ src: 'ZEN', verdict, ret });
  const st = J.zenNoStats(cfg, [z('HOLD', -0.5), z('AVOID', 0.1), z('HOLD', 0.9), z('BUY', 2), { ...z('HOLD', 3), expired: true }]);
  assert.equal(st.n, 3); assert.equal(st.right, 67); assert.equal(st.missN, 1); assert.equal(st.missAvg, 0.9);
  assert.equal(zenNope({ name: 'a', zen: { verdict: 'HOLD' } }, false, { n: 12, right: 75 }).score, '거절 맞음 75% (12건)');
  assert.equal(zenNope({ name: 'a', zen: { verdict: 'HOLD' } }, false, { n: 3, right: 75 }).score, undefined);
  assert.match(feeGate(0.25, 0.18), /사지 않습니다/);
  assert.equal(feeGate(0.3, 0.18), '');
  assert.equal(feeGate(undefined, 0.18), '');
});

test('✋ 거절 채점 관망·회피 따로 · 관망 이유별 성적과 막기·풀기', async () => {
  const J = await import('../../app/js/journal.js');
  const cfg = { feePct: 0.04, slippagePct: 0.05 };
  const P = (verdict, ret, extra = {}) => ({ src: 'ZEN', verdict, ret, ...extra });
  const st = J.zenNoStats(cfg, [...Array(20)].map((_, i) => P('HOLD', i < 10 ? 0.5 : -0.2)).concat([...Array(7)].map(() => P('AVOID', -1))));
  assert.equal(st.HOLD.n, 20); assert.equal(st.HOLD.right, 50); assert.deepEqual(st.warn, ['HOLD']);
  assert.equal(st.AVOID.right, 100);
  const holds = [...Array(16)].map((_, i) => P('HOLD', i < 10 ? 0.6 : -0.1, { codes: ['resistance'] }))
    .concat([...Array(16)].map(() => P('HOLD', -0.5, { codes: ['sell_pressure'] })));
  const cfg0 = { ...cfg, zenXr: false }; // ⚙ zenXr 끔 = 예전 1시간 뒤 가격 기준 (켬은 xrhold.test.mjs)
  let w = J.zenWhy(cfg0, holds);
  assert.deepEqual(w.block, ['resistance']);
  assert.equal(w.rows.find(r => r.k === 'sell_pressure').block, false);
  w = J.zenWhy(cfg0, holds.concat([...Array(10)].map(() => P('BUY', -0.3, { zb: ['resistance'] }))));
  assert.deepEqual(w.block, []); // 막은 뒤 산 게 평균 마이너스 → 다시 풀어 줌
});

test('✋ 막힌 관망 이유만 대면 도현 관망이 매수로 바뀜', async () => {
  const { runResearch } = await import('../../app/js/agents.js');
  const { DEFAULT_SETTINGS } = await import('../../app/js/store.js');
  const pick = { market: 'KRW-AAA', name: '에이', ticker: { price: 1000, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price: 1000 }, q: 0, sim: null, book: null };
  const script = { ZEN: [{ verdict: 'HOLD', conviction: 70, bull_best: '', bear_best: '', risk_codes: ['resistance'], risk_evidence: '', thesis: '', key_evidence: [], invalidation: '', wait_price: 0, summary: '판정' }],
    BLITZ: [{ stop_price: 990, target_price: 1030, size_pct: 50, rationale: '', summary: '' }], GUARD: [{ approve: true, risk_codes: [], size_multiplier: 1, summary: '' }], ACE: [{ decision: 'BUY', confidence: 70, size_multiplier: 1, risk_codes: [], wait_price: 0, summary: '' }] };
  const llm = { async ask(a) { const items = [{ market: 'KRW-AAA', score: 2, view: '', evidence: [] }]; let j;
    if (a.who === 'VIBE') j = { regime: 'risk_on', summary: '', evidence: [] }; else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(a.who)) j = { summary: '', items: a.who === 'NOVA' ? [] : items };
    else if (a.who === 'BULL' || a.who === 'BEAR') return { text: 'x', json: null }; else j = script[a.who].shift(); return { json: j, text: JSON.stringify(j) }; } };
  const said = [];
  const ctx = { cfg: { ...DEFAULT_SETTINGS, stfPlan: 'off', codeCrew: false, style: 'swing', relayUrl: '', maxReview: 1, debateRounds: 1 }, snap: { picks: [pick], market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
    window: '21:00', minutesLeft: 150, today: '2026-12-19', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }), needConf: 65, zenBlock: ['resistance'] };
  const r = await runResearch(llm, ctx, { say: (a, t) => said.push([a, t]), busy() {}, note() {}, recall: () => [] });
  assert.equal(r.zen.verdict, 'BUY'); assert.equal(r.zen.forced, 'HOLD'); assert.deepEqual(r.zen.zb, ['resistance']);
  assert.ok(said.some(([w, t]) => w === 'ZEN' && /자주 틀려서/.test(t)));
});

test('🔍 관망 이유 코드 검산', async () => {
  const { riskContra } = await import('../../app/js/codecrew.js');
  assert.match(riskContra('sell_pressure', { buy: 62 }), /매수 62%/);
  assert.equal(riskContra('sell_pressure', { buy: 40 }), '');
  assert.equal(riskContra('sell_pressure', {}), ''); // 자료 없으면 그대로
  assert.match(riskContra('chasing_top', { r15: 0.2, pos: 50 }), /15분/);
  assert.equal(riskContra('chasing_top', { r15: 0.2, pos: 90 }), ''); // 범위 꼭대기면 추격 맞을 수 있음
  assert.match(riskContra('btc_drop', { btc: 0.1 }), /BTC/);
  assert.match(riskContra('thin_book', { spread: 0.05 }), /호가 차이/);
  assert.match(riskContra('no_volume', { valX: 2 }), /거래대금/);
  assert.match(riskContra('downtrend', {}, 'up'), /상승/);
  assert.equal(riskContra('resistance', { buy: 90 }), '');
});

test('🔍 검산에서 이유가 다 빠지면 도현 관망이 매수로', async () => {
  const { runResearch } = await import('../../app/js/agents.js');
  const { DEFAULT_SETTINGS } = await import('../../app/js/store.js');
  const pick = { market: 'KRW-AAA', name: '에이', ticker: { price: 1000, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price: 1000 }, q: 0, sim: null, book: null, tape: { buyPct: 65 } };
  const script = { ZEN: [{ verdict: 'HOLD', conviction: 70, risk_codes: ['sell_pressure', 'downtrend'], wait_price: 0, summary: '판정' }],
    BLITZ: [{ stop_price: 990, target_price: 1030, size_pct: 50, rationale: '', summary: '' }], GUARD: [{ approve: true, risk_codes: [], size_multiplier: 1, summary: '' }], ACE: [{ decision: 'BUY', confidence: 70, size_multiplier: 1, risk_codes: [], wait_price: 0, summary: '' }] };
  const llm = { async ask(a) { const items = [{ market: 'KRW-AAA', score: 2, view: '', evidence: [] }]; let j;
    if (a.who === 'VIBE') j = { regime: 'risk_on', summary: '', evidence: [] }; else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(a.who)) j = { summary: '', items: a.who === 'NOVA' ? [] : items };
    else if (a.who === 'BULL' || a.who === 'BEAR') return { text: 'x', json: null }; else j = script[a.who].shift(); return { json: j, text: JSON.stringify(j) }; } };
  const said = [];
  const ctx = { cfg: { ...DEFAULT_SETTINGS, stfPlan: 'off', codeCrew: false, style: 'swing', relayUrl: '', maxReview: 1, debateRounds: 1 }, snap: { picks: [pick], market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
    window: '21:00', minutesLeft: 150, today: '2026-12-19', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }), needConf: 65 };
  const r = await runResearch(llm, ctx, { say: (a, t) => said.push([a, t]), busy() {}, note() {}, recall: () => [] });
  assert.equal(r.zen.verdict, 'BUY'); assert.deepEqual(r.zen.zc, ['sell_pressure', 'downtrend']);
  assert.ok(said.some(([w, t]) => w === 'ZEN' && /코드 검산/.test(t)));
});

test('⚡ 실시간 시세: 메시지 읽기 · 구독 · 끊기면 다시 연결', async () => {
  const { parseLive, LivePrices, LIVE } = await import('../../app/js/live.js');
  assert.deepEqual(parseLive('{"type":"ticker","code":"KRW-BTC","trade_price":95000000}'), { market: 'KRW-BTC', price: 95000000 });
  assert.deepEqual(parseLive('{"ty":"ticker","cd":"KRW-ETH","tp":5000000}'), { market: 'KRW-ETH', price: 5000000 });
  assert.equal(parseLive('{"status":"UP"}'), null); assert.equal(parseLive('x'), null);
  const made = [];
  class FakeWS { constructor(u) { this.u = u; this.sent = []; made.push(this); } send(x) { this.sent.push(x); } close() { this.closed = true; } }
  const got = [];
  const lp = new LivePrices({ onPrice: (m, p) => got.push([m, p]), WS: FakeWS });
  lp.set(['KRW-B', 'KRW-A', 'KRW-A']);
  assert.equal(made.length, 1); assert.equal(made[0].u, LIVE.url);
  made[0].onopen(); assert.deepEqual(JSON.parse(made[0].sent[0])[1].codes, ['KRW-A', 'KRW-B']);
  made[0].onmessage({ data: '{"code":"KRW-A","trade_price":10}' });
  made[0].onmessage({ data: new TextEncoder().encode('{"code":"KRW-B","trade_price":20}').buffer });
  assert.deepEqual(got, [['KRW-A', 10], ['KRW-B', 20]]); assert.equal(lp.fresh('KRW-A'), true); assert.equal(lp.fresh('KRW-C'), false);
  lp.set(['KRW-A', 'KRW-B']); assert.equal(made.length, 1); // 같은 목록이면 그대로
  made[0].onclose(); assert.ok(lp.timer); // 끊기면 다시 연결 예약
  lp.close(); assert.equal(lp.timer, null);
});

test('🎯 빠른 감시: 목표가 닿으면 바로 매도 회의 · 🔒 회의 전에 손절선부터 잠금', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp' });
  const pos = { id: 'p1', market: 'KRW-A', name: '에이', mode: 'dry', scalp: true, entry: 100, stop: 99, initStop: 99, target: 101, openedAt: Date.now() };
  e.st.positions = [pos];
  const met = [];
  e.sellMeeting = async (p, sig, px) => { met.push([sig, px]); };
  await e.fastCheck(pos, 101.2);
  assert.deepEqual(met, [['target', 101.2]]);
  // 잠금: 실제 sellMeeting 안에서 (회의 꺼진 상태 → 규칙대로)
  delete e.sellMeeting;
  e.sellMeetOn = () => true; e.llm = { ask: () => new Promise(() => {}) };
  e.api = { candles: async () => [], orderbook: async () => [] };
  const p2 = { ...pos, id: 'p2', stop: 99 }; e.st.positions = [p2];
  e.sellMeeting(p2, 'target', 101.2);
  await new Promise(r => setTimeout(r, 5));
  assert.ok(p2.locked); assert.ok(Math.abs(p2.stop - 101 * 0.997) < 1e-3);
  assert.ok(said.some(t => /먼저 올렸어요/.test(t)));
  // 잠근 손절선에 닿으면 추적 손절로 팖
  const closed = []; e.close = async (p, why) => { closed.push(why); };
  e.sellBusy.delete('p2');
  await e.fastCheck(p2, 100.6);
  assert.deepEqual(closed, ['trailstop']);
});

test('🔓 문턱 이유별 자동 완화', async () => {
  const { looseOf, gateLimits, UPGATE, upGateCheck } = await import('../../app/js/upgate.js');
  const E = (rsi, ret) => ({ kind: 'upbit', ok: false, tags: ['rsi'], ret, info: { rsi, spread: 0 } });
  const list = [...Array(6)].map(() => E(69, 0.6)).concat([...Array(5)].map(() => E(71, 0.5)), [...Array(5)].map(() => E(74, 0.4)));
  const x = looseOf('rsi', list, 0.2);
  assert.equal(x.loosened, true); assert.equal(x.v, 75);
  assert.equal(looseOf('rsi', list.map(e => ({ ...e, ret: -0.3 })), 0.2).loosened, false); // 결과 나쁘면 안 풂
  const lim = gateLimits(list, 0.2);
  assert.equal(lim.rsiMax, 75); assert.equal(lim.noiseMax, UPGATE.noiseMax); assert.ok(lim.why.some(w => /RSI 68→75/.test(w)));
  const g = upGateCheck({ lead: { usualGapPct: 2, gapPct: 0, up1m: 1 }, sf: { m5: { rsi14: 72, atrPct: 0.4 } }, rtPct: 0.2, lim });
  assert.ok(!g.why.some(w => /RSI/.test(w)));
  assert.ok(upGateCheck({ lead: { usualGapPct: 2, gapPct: 0, up1m: 1 }, sf: { m5: { rsi14: 72, atrPct: 0.4 } }, rtPct: 0.2 }).why.some(w => /RSI/.test(w)));
});

test('🩹 변동(ATR) 0인 장면이 섞여도 비슷한 장면 점수가 무한대가 안 됨', async () => {
  const { analogOf } = await import('../../app/js/analog.js');
  const { knnTie } = await import('../../app/js/market.js');
  const bars = [...Array(40)].map((_, i) => ({ close: 100 + (i % 3), high: 102 + (i % 3), low: 99 + (i % 3), open: 100 }));
  const flat = [...Array(40)].map(() => ({ close: 100, high: 100, low: 100, open: 100 }));
  const rows = [];
  for (let i = 0; i < 30; i++) rows.push({ market: `KRW-A${i}`, i: 0, b: bars, f: [i / 30, 0, 0], atr: 0.5 });
  for (let i = 0; i < 30; i++) rows.push({ market: `KRW-Z${i}`, i: 0, b: flat, f: [i / 30, 0, 0], atr: 0 });
  const an = analogOf({ rows, now: { 'KRW-X': { f: [0, 0, 0], atr: 0.5 } } }, 'KRW-X', { stopPct: 0.5, targetPct: 0.8, rtPct: 0.18 });
  assert.ok(an && Number.isFinite(an.ev) && Number.isFinite(an.baseEv) && Number.isFinite(an.edge));
  assert.equal(knnTie({ n: 5, ev: Infinity, baseEv: Infinity }), 0);
});

test('🌊 시장 폭: 5분 새 오른 코인 비율 · 30% 미만이면 막음', async () => {
  const { pushBreadth, breadthOf, breadthBlock } = await import('../../app/js/breadth.js');
  const t0 = Date.parse('2026-12-19T10:00:00Z');
  const mk = (n, f) => Object.fromEntries([...Array(n)].map((_, i) => [`KRW-C${i}`, f(i)]));
  let h = pushBreadth([], t0, mk(40, () => 100));
  assert.equal(breadthOf(h, t0), null); // 5분 전 기록 없음
  h = pushBreadth(h, t0 + 5 * 60e3, mk(40, i => i < 10 ? 101 : 99));
  const b = breadthOf(h, t0 + 5 * 60e3);
  assert.equal(b.pct, 25); assert.equal(b.n, 40);
  assert.match(breadthBlock(b), /25%/);
  h = pushBreadth(h, t0 + 6 * 60e3, mk(40, i => i < 20 ? 101 : 99));
  assert.equal(breadthBlock(breadthOf(h, t0 + 6 * 60e3)), '');
  assert.equal(breadthOf(h, t0 + 20 * 60e3), null); // 오래된 자료는 안 씀
});

test('🤝 직원 의견 일치도 · 지는 구간 찾기', async () => {
  const { agreeOf, agreeStats, agreeBad } = await import('../../app/js/scorelearn.js');
  assert.equal(agreeOf({ TARO: 2, DIANA: 1, NOVA: -1, LEVI: 0, VIBE: 0.5, TAPE: 1 }), 80);
  assert.equal(agreeOf({ TARO: 2, DIANA: 0 }), null); // 의견 3개 미만
  const P = (parts, xr) => ({ src: 'TEAM', verdict: 'BUY', parts, xr });
  const lo = { TARO: 2, DIANA: -1, NOVA: -0.5, TAPE: 1 }, hi = { TARO: 1, DIANA: 1, NOVA: 1, TAPE: 1 };
  const list = [...Array(30)].map(() => P(lo, -0.3)).concat([...Array(30)].map(() => P(hi, 0.4)));
  const st = agreeStats(list);
  assert.equal(st.bands[0].n, 30); assert.equal(st.bands[0].bad, true); assert.equal(st.bands[2].bad, false);
  assert.ok(agreeBad(50, st)); assert.equal(agreeBad(100, st), null);
});

test('🧱 매도벽 소진: 벽 가격에서 사는 체결이 많으면 저항 감점 대신 가점', async () => {
  const { tapeOf, tapeScore } = await import('../../app/js/tape.js');
  const now = Date.now();
  const ob = { orderbook_units: [{ ask_price: 100, ask_size: 1, bid_price: 99.9, bid_size: 1 }, { ask_price: 100.2, ask_size: 30, bid_price: 99.8, bid_size: 1 }, ...[...Array(8)].map((_, i) => ({ ask_price: 100.5 + i, ask_size: 1, bid_price: 99 - i, bid_size: 1 }))] };
  const ticks = [...Array(20)].map((_, i) => ({ timestamp: now - i * 5000, trade_price: 100.2, trade_volume: 2, ask_bid: 'BID' }));
  const m = tapeOf(ticks, ob, now);
  assert.ok(m.askWall && m.askWall.eatPct >= 50, JSON.stringify(m.askWall));
  const K = { buy: 60, pace: 2, depth: 1.5 };
  assert.ok(tapeScore(m, K).evidence.some(e => /먹히는 중/.test(e)));
  const m2 = tapeOf(ticks.map(t => ({ ...t, trade_price: 100 })), ob, now);
  assert.ok(tapeScore(m2, K).evidence.some(e => /저항/.test(e)));
});

test('🤖 v154 일치 = 실제로 살 것이 같음 · 매수·보류 따로 · 대기 작전은 늘 승우 · 예전 기록으론 안 켜짐', () => {
  const B = (o = {}) => ({ code: 'BUY', ace: 'BUY', conf: 70, need: 65, probe: false, size: 0.6, codeSize: 0.6, ...o });
  const H = (o = {}) => ({ code: 'HOLD', ace: 'HOLD', conf: 40, need: 65, probe: false, size: 0.25, codeSize: 0.25, ...o });
  const n = (k, f) => Array.from({ length: k }, (_, i) => f(i));
  // 승우 매수라도 기준 아래(거절)·맛보기(1/4)·크기 차이 큼이면 코드 매수와 다름
  assert.equal(aceAgree(B()), true);
  assert.equal(aceAgree(B({ conf: 60 })), false);
  assert.equal(aceAgree(B({ conf: 60, probe: true })), false);
  assert.equal(aceAgree(B({ size: 1 })), false);
  assert.equal(aceAgree(B({ size: 0.85 })), true); // 0.25 차이까지는 같음
  // 코드 보류: 승우가 기준 한참 아래로 매수라 해도 엔진이 안 사니 같음, 맛보기는 사는 것이라 다름
  assert.equal(aceAgree(H({ ace: 'BUY', conf: 50 })), true);
  assert.equal(aceAgree(H({ ace: 'BUY', conf: 60, probe: true })), false);
  assert.equal(aceAgree({ code: 'BUY', ace: 'BUY', conf: 70 }), null); // 예전 기록: 판단 못 함
  // 라벨만 보면 100% 일치지만 다 맛보기였던 매수 60건 → 일치 0%, 안 켜짐
  const probes = n(60, () => B({ conf: 60, probe: true }));
  assert.equal(aceStats(probes).buy.agree, 0);
  assert.equal(aceSkip({ aceCode: true }, { decision: 'BUY' }, probes), false);
  // 쉬운 보류 200건이 매수 일치(80%)를 부풀리지 않음 (전체로는 96%)
  const mixed = [...n(200, () => H()), ...n(50, i => B(i < 40 ? {} : { conf: 50 }))];
  const s = aceStats(mixed);
  assert.equal(s.buy.agree, 80); assert.equal(s.hold.agree, 100); assert.equal(s.agree, 96);
  assert.equal(aceSkip({ aceCode: true }, { decision: 'BUY' }, mixed), false);
  assert.equal(aceSkip({ aceCode: true }, { decision: 'HOLD' }, mixed), true); // 보류는 보류 기록으로 따로 (201번째 → 검산 차례 아님)
  assert.equal(aceSkip({ aceCode: true }, { decision: 'BUY' }, [...mixed.slice(0, 200), ...n(49, () => B())]), false); // 매수 기록 49건
  // 예전 기록(기준·크기 없음) 300건 → 안 켜짐
  const old = n(300, () => ({ code: 'BUY', ace: 'BUY', conf: 80 }));
  assert.equal(aceSkip({ aceCode: true }, { decision: 'BUY' }, old), false);
  assert.deepEqual([aceStats(old).n, aceStats(old).old], [0, 300]);
  // 대기 작전 기록은 회의 셈에 안 들어가고, 대기 작전은 기록이 좋아도 코드가 대신하지 않음
  const waits = n(60, () => B({ via: 'wait' }));
  assert.equal(aceStats(waits).n, 0); assert.equal(aceStats(waits, 'wait').buy.n, 60);
  assert.equal(aceSkip({ aceCode: true }, { decision: 'BUY' }, waits), false);
  const good = n(60, () => B());
  assert.equal(aceSkip({ aceCode: true }, { decision: 'BUY' }, good), true);
  assert.equal(aceSkip({ aceCode: true }, { decision: 'BUY' }, [...good, ...waits], 'wait'), false);
  assert.equal(aceSkip({ aceCode: true }, { decision: 'HOLD' }, n(60, () => H({ via: 'wait' })), 'wait'), false);
  // ⭐ 빠른 길: 도현 확신이 없어 코드가 대신하지 않음 (따로 세고 비교만)
  assert.equal(aceSkip({ aceCode: true }, { decision: 'HOLD' }, n(60, () => H())), true);
  assert.equal(aceSkip({ aceCode: true }, { decision: 'BUY' }, good, 'fast'), false);
  assert.equal(aceSkip({ aceCode: true }, { decision: 'HOLD' }, n(60, () => H()), 'fast'), false);
  const fast = n(60, () => B({ via: 'fast' }));
  assert.equal(aceStats(fast).n, 0); assert.equal(aceStats(fast, 'fast').buy.n, 60);
  // 기록 한 줄: 규칙 보정 뒤 답 + 이 후보의 기준 + 맛보기 여부 + 크기
  const r = aceRow({ market: 'KRW-A', code: { decision: 'BUY', confidence: 72, size_multiplier: 0.6 }, a: { decision: 'BUY', confidence: 61, size_multiplier: 0.5 }, need: 65, probeBand: 10, via: 'meet' });
  assert.deepEqual([r.code, r.ace, r.conf, r.codeConf, r.need, r.probe, r.size, r.codeSize, r.via], ['BUY', 'BUY', 61, 72, 65, true, 0.5, 0.6, 'meet']);
  assert.equal(aceAgree(r), false);
  const sk = aceRow({ market: 'KRW-A', code: { decision: 'HOLD', confidence: 50, size_multiplier: 0.25 }, a: { decision: 'HOLD', confidence: 50, size_multiplier: 0.25 }, skip: true, need: 65 });
  assert.deepEqual([sk.ace, sk.skip, sk.probe], [null, true, false]);
  assert.equal(aceAgree(sk), null);
});
