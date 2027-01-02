// ⚡ 스캘핑 후보 풀 · 박스 돌파 · 변동성 날씨 · 늦은 신호 · 시완 참고 자료와 채점
import test from 'node:test';
import assert from 'node:assert/strict';
import { stopMap, breakoutNow, breakoutStats, weatherOf, mergeBars, simScalpRef, BOX, STOPS } from '../../app/js/sim.js';
import { scalpPool, history5, _resetHist, SCALP_TOP } from '../../app/js/market.js';
import { scalpReport } from '../../app/js/simtalk.js';
import { simRefOf } from '../../app/js/agents.js';
import { DEFAULT_SETTINGS } from '../../app/js/store.js';
import * as J from '../../app/js/journal.js';

const iso = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
// 오래된 → 최신, normCandles 모양. amp: 봉마다 흔들림(%)
function series(n, { amp = 0.3, drift = 0, seed = 7, t0 = Date.parse('2026-12-01T00:00:00Z'), value = 1e8 } = {}) {
  let s = seed, p = 1000; const out = [];
  const r = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648 - 0.5; };
  for (let i = 0; i < n; i++) {
    const o = p; p = p * (1 + drift / 100 + r() * amp / 100);
    out.push({ t: iso(t0 + i * 300e3), open: o, close: p, high: Math.max(o, p) * (1 + amp / 400), low: Math.min(o, p) * (1 - amp / 400), volume: 1, value });
  }
  return out;
}

(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('손절 거리표: 흔들림이 클수록 넓은 손절을 추천, 손절이 넓을수록 20분 흔들림 손절 확률은 작아짐', () => {
  const calm = stopMap(series(600, { amp: 0.15 }), 0.18);
  const wild = stopMap(series(600, { amp: 0.9 }), 0.18);
  assert.equal(calm.rows.length, STOPS.length);
  for (const m of [calm, wild]) for (let i = 1; i < m.rows.length; i++) assert.ok(m.rows[i].pNoise20 <= m.rows[i - 1].pNoise20);
  assert.equal(calm.recommend, 0.5);
  assert.ok(wild.recommend == null || wild.recommend > calm.recommend, JSON.stringify(wild.rows));
  assert.ok(calm.rows.every(r => r.target >= r.stop * 1.5));
  assert.equal(stopMap(series(20), 0.18), null); // 봉이 모자라면 없음
});

test('박스 돌파: 1시간 최고가 위 + 거래대금 1.5배면 돌파, 1% 넘게 지나쳤으면 늦음', () => {
  const b = series(40, { amp: 0.1 });
  const hi = Math.max(...b.slice(-1 - BOX.bars, -1).map(x => x.high));
  b.at(-1).value = 3e8;
  const bo = breakoutNow(b, hi * 1.004);
  assert.ok(bo && !bo.late && bo.volX >= 1.5 && bo.upPct > 0, JSON.stringify(bo));
  assert.equal(breakoutNow(b, hi * 1.02).late, true);
  assert.equal(breakoutNow(b, hi * 0.999), null); // 아직 박스 안
  b.at(-1).value = 1e8;
  assert.equal(breakoutNow(b, hi * 1.004), null); // 거래대금이 안 붙음
});

test('돌파 성적: 돌파 뒤 오르는 코인은 플러스, 10번 미만이면 판단 보류', () => {
  // 1시간마다 거래대금이 터지며 박스를 넘고, 그 뒤로 계속 오르는 봉
  const mk = up => { const b = series(800, { amp: 0.05, seed: up ? 3 : 5 }); for (let i = 30; i < b.length - 10; i += 30) { const p = Math.max(...b.slice(i - 12, i).map(x => x.high)) * 1.003; b[i] = { ...b[i], close: p, high: p, value: 5e8 }; for (let k = 1; k <= 8; k++) { const q = p * (1 + (up ? 0.002 : -0.002) * k); b[i + k] = { ...b[i + k], open: q, close: q, high: q, low: q }; } } return b; };
  const good = breakoutStats([mk(true)], 0.18), bad = breakoutStats([mk(false)], 0.18);
  assert.ok(good.n >= 10 && good.enough && good.avg > 0, JSON.stringify(good));
  assert.ok(bad.avg < 0, JSON.stringify(bad));
  assert.equal(breakoutStats([series(100)], 0.18).enough, false);
});

test('변동성 날씨: 최근 1시간이 평소보다 훨씬 흔들리면 폭풍(절반 크기)', () => {
  const b = series(500, { amp: 0.1 });
  assert.notEqual(weatherOf(b).tier, 'storm');
  const s = b.slice(); let p = s.at(-14).close;
  for (let i = s.length - 13; i < s.length; i++) { const o = p; p = p * (i % 2 ? 1.012 : 0.988); s[i] = { ...s[i], open: o, close: p, high: Math.max(o, p), low: Math.min(o, p) }; }
  const w = weatherOf(s);
  assert.equal(w.tier, 'storm'); assert.equal(w.mult, 0.5); assert.equal(w.word, '폭풍');
});

test('봉 합치기 · 시완 참고 자료 (관문 아님)', () => {
  const a = series(10), b = series(10, { t0: Date.parse('2026-12-01T00:25:00Z'), seed: 9 });
  const m = mergeBars(a, b);
  assert.equal(m.length, 15); assert.equal(m.at(-1).t, b.at(-1).t); assert.equal(m[5], b[0]);
  const r = simScalpRef(series(600), 0.2, 1000);
  assert.equal(r.pass, true); assert.equal(r.ref, true);
  assert.ok(r.stopPct >= 0.5 && r.stopPct <= 1.2 && r.targetPct >= r.stopPct * 1.7 - 1e-9);
  assert.ok(r.stopMap && r.weather && r.boxHi > 0);
});

test('후보 풀: 24시간 거래대금 상위 20 + 최근 1시간 상위 20(급등) + 고른 코인 + 돌파 코인', () => {
  const tk = Array.from({ length: 60 }, (_, i) => ({ market: `KRW-C${i}`, acc_trade_price_24h: (60 - i) * 1e9 }));
  tk.push({ market: 'KRW-THIN', acc_trade_price_24h: 1e7 });
  const hv = { 'KRW-C50': 9e9, 'KRW-C55': 8e9, 'KRW-C1': 7e9, 'KRW-THIN': 1e12 };
  const p = scalpPool(tk, ['KRW-C40'], { 'KRW-C59': 0.9 }, hv, ['KRW-C45']);
  assert.equal(p.top.length, SCALP_TOP);
  assert.deepEqual(p.hot, ['KRW-C50', 'KRW-C55']); // 상위 20 안(C1)과 거래대금 미달(THIN)은 급등 후보 아님
  assert.deepEqual(p.pool.slice(0, 2), ['KRW-C40', 'KRW-C45']);
  assert.equal(p.pool.length, 2 + SCALP_TOP + 2);
  assert.equal(scalpPool(tk, [], {}, null).hot.length, 0); // 1시간 기록이 아직 없으면 급등 후보 없음
});

test('5분봉 기록: 옛 봉을 to 로 거슬러 받아 합치고, 1시간 안에는 다시 받지 않음', async () => {
  _resetHist();
  const all = series(900);
  const raw = b => ({ candle_date_time_kst: b.t, opening_price: b.open, high_price: b.high, low_price: b.low, trade_price: b.close, candle_acc_trade_volume: b.volume, candle_acc_trade_price: b.value });
  const calls = [];
  const api = { candles: async (m, unit, n, to) => { calls.push(to); const end = to ? all.findIndex(b => `${b.t}+09:00` === to) : all.length; return all.slice(Math.max(0, end - n), end).map(raw); } };
  const fresh = all.slice(-200);
  const bars = await history5(api, 'KRW-X', fresh, 1e6);
  assert.equal(bars.length, 900);
  assert.equal(bars[0].t, all[0].t);
  assert.ok(calls.every(c => /\+09:00$/.test(c)));
  const n = calls.length;
  await history5(api, 'KRW-X', fresh, 1e6 + 30 * 60e3);
  assert.equal(calls.length, n); // 캐시
});

// ── 엔진
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
async function engine({ px = 1000, c5 = null } = {}) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, dipWait: true });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = [];
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.st.lastCycle = 0; e.st.lastEarly = 0;
  e.api = {
    markets: async () => [{ market: 'KRW-AAA' }, { market: 'KRW-BBB' }, { market: 'KRW-USDT' }],
    ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: typeof px === 'function' ? px(x) : px, acc_trade_price: e._acc?.[x] ?? 0, signed_change_rate: 0, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })),
    candles: async () => c5 || [], orderbook: async () => [], warnings: async () => [],
  };
  return { e, said };
}

test('1분 시세로 최근 1시간 거래대금: 20분 쌓여야 쓰고, 하루 기준 시각에 0으로 돌아가도 이어서 셈', async () => {
  const { e } = await engine();
  const t0 = 1e12;
  e._acc = { 'KRW-AAA': 0, 'KRW-BBB': 0 };
  for (let i = 0; i <= 30; i++) {
    e._acc = { 'KRW-AAA': i === 20 ? 0 : i > 20 ? (i - 20) * 1e6 : i * 1e6, 'KRW-BBB': i * 5e6 };
    await e.pollAll(t0 + i * 60e3);
    if (i === 10) assert.equal(e.hourValues(t0 + i * 60e3), null);
  }
  assert.ok(!('KRW-USDT' in e.polls.at(-1).acc)); // 스테이블코인 제외
  const hv = e.hourValues(t0 + 30 * 60e3);
  // AAA: 1분에 1백만씩 30분(0으로 돌아간 순간은 0) → 1시간 환산 2배
  assert.equal(hv['KRW-AAA'], 29e6 * 2);
  assert.equal(hv['KRW-BBB'], 150e6 * 2);
});

test('박스 돌파 감시: 박스 위로 올라간 코인을 새 5분봉으로 확인하고 30분에 한 번만 부름, 늦은 돌파는 안 부름', async () => {
  const now = Date.now();
  const bars = Array.from({ length: 40 }, (_, i) => ({ candle_date_time_kst: kst(now - (40 - i) * 300e3), opening_price: 1000, high_price: 1002, low_price: 998, trade_price: 1000, candle_acc_trade_volume: 1, candle_acc_trade_price: i >= 38 ? 4e8 : 1e8 }));
  const { e } = await engine({ px: 1006, c5: bars });
  e.st.watch = { at: now - 5 * 60e3, coins: [{ m: 'KRW-AAA', name: '에이', px: 1000, atr: 0.3, hi: 1002 }] };
  e.polls = [{ at: now, acc: {}, px: { 'KRW-AAA': 1006 } }];
  const bo = await e.breakouts(now);
  assert.equal(bo.market, 'KRW-AAA'); assert.equal(bo.breakout.late, false); assert.ok(bo.breakout.volX >= 1.5);
  assert.equal(await e.breakouts(now + 6 * 60e3), null); // 같은 코인은 30분에 한 번
  const late = await engine({ px: 1020, c5: bars });
  late.e.st.watch = e.st.watch; late.e.polls = [{ at: now, acc: {}, px: { 'KRW-AAA': 1020 } }];
  assert.equal(await late.e.breakouts(now), null);
  late.e.st.lastCycle = now - 60e3; // 지난 회의 3분 안이면 안 봄
  e.boSeen = {};
  e.st.lastCycle = now - 60e3;
  assert.equal(await e.breakouts(now), null);
});

const res = (o = {}) => ({
  market: 'KRW-AAA', name: '에이', regime: 'risk_on', decision: 'BUY',
  pick: { market: 'KRW-AAA', name: '에이', seenAt: Date.now(), ticker: { price: 1000 }, sim: { atr5: 0.4, stopPct: 0.7, weather: { tier: 'clear', mult: 1, word: '맑음', pctile: 20, hours: 70 } }, sf: { m5: { atrPct: 0.4 } }, f: { atrPct: 1 } },
  plan: { stop_price: 993, target_price: 1012 }, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: 90 },
  zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {}, ...o,
});

test('늦은 신호: 10분 지난 회의 가격이면 안 삼 / 1% 넘게 오르면 회의 가격 눌림 대기 / 떨어졌으면 안 삼', async () => {
  const a = await engine({ px: 1000 });
  const old = res(); old.pick.seenAt = Date.now() - 11 * 60e3;
  assert.equal(await a.e.propose(old), 'late');
  assert.equal(a.e.st.positions.length, 0);
  const b = await engine({ px: 1015 });
  assert.equal(await b.e.propose(res()), 'latewait');
  assert.equal(b.e.st.waits.length, 1);
  assert.equal(b.e.st.waits[0].entry, 1000); assert.equal(b.e.st.waits[0].scalp, true);
  assert.ok(b.e.st.waits[0].expiresAt - Date.now() <= 20 * 60e3 + 1000);
  const c = await engine({ px: 985 });
  assert.equal(await c.e.propose(res()), 'late');
  assert.equal(c.e.st.waits.length, 0);
  const d = await engine({ px: 1004 });
  assert.equal(await d.e.propose(res()), 'buy');
  // ⏱ 타이밍 맛보기(결재받은 매수가 아님)는 올라 버려도 '결재받은 대기 작전'으로 바꾸지 않음 (원래 작전은 그대로)
  const t = await engine({ px: 1015 });
  t.e.st.waits = [{ market: 'KRW-AAA', name: '에이', entry: 1006, kind: 'breakout', scalp: true, setAt: Date.now(), expiresAt: Date.now() + 20 * 60e3 }];
  assert.equal(await t.e.propose(res({ via: 'timing', forceProbe: true, ace: { decision: 'BUY', confidence: 60 } })), 'late');
  assert.equal(t.e.st.waits.length, 1); assert.equal(t.e.st.waits[0].entry, 1006); assert.ok(!t.e.st.waits[0].approved);
  assert.equal(t.e.st.positions.length, 0);
  assert.ok(b.e.st.waits[0].approved); // 진짜 결재받은 매수만 approved
  assert.equal(d.e.st.positions.length, 1);
});

test('크기 배수: 날씨 × 급등 후보 절반 × 돌파 성적 마이너스면 돌파 매수 절반', async () => {
  const { scalpMult } = await import('../../app/js/engine.js');
  assert.equal(scalpMult(res().pick).mult, 1);
  const p = res().pick;
  p.sim.weather = { tier: 'storm', mult: 0.5, word: '폭풍', pctile: 90, hours: 70 };
  p.hot = true;
  p.sim.breakout = { late: false, upPct: 0.3, volX: 2 };
  p.boStats = { n: 30, avg: -0.2, winRate: 40, enough: true };
  const m = scalpMult(p);
  assert.equal(m.mult, 0.125); assert.equal(m.why.length, 3);
  p.boStats.enough = false;
  assert.equal(scalpMult(p).mult, 0.25); // 판단 보류면 돌파 감액 안 함
  // 실제 주문 금액도 줄어듦
  const full = await engine({ px: 1000 }), half = await engine({ px: 1000 });
  await full.e.propose(res());
  const r = res(); r.pick.hot = true;
  await half.e.propose(r);
  const k = e => e.st.positions[0].cost;
  assert.ok(Math.abs(k(half.e) / k(full.e) - 0.5) < 0.02, `${k(half.e)} / ${k(full.e)}`);
});

test('시완 채점: 기록 → 30분 뒤 5분봉으로 손절 닿음·수익, 성적표에 예측 vs 실제', async () => {
  const at = Date.parse('2026-12-01T03:00:00Z');
  const snap = { picks: [{ market: 'KRW-AAA' }], sim: [
    { market: 'KRW-AAA', name: '에이', price: 1000, stopPct: 0.7, stopMap: { recommend: 0.7, rows: [{ stop: 0.7, pNoise20: 30 }] }, breakout: { late: false }, weather: { tier: 'clear' }, top: true },
    { market: 'KRW-BBB', name: '비', price: 1000, stopPct: 0.5, stopMap: { recommend: 0.5, rows: [{ stop: 0.5, pNoise20: 10 }] }, hot: true },
  ] };
  const before = J.simcal().length;
  assert.equal(J.recordSimScalp(snap, new Date(at).toISOString()), 2);
  const c = m => Array.from({ length: 10 }, (_, i) => ({ candle_date_time_kst: kst(at + i * 300e3), low_price: m === 'KRW-AAA' && i === 2 ? 990 : 999, trade_price: m === 'KRW-AAA' ? 995 : 1006 }));
  const api = { candles: async m => c(m) };
  assert.equal(await J.scoreSimScalp(api, at + 10 * 60e3), 0); // 아직 30분 안 됨
  assert.equal(await J.scoreSimScalp(api, at + 40 * 60e3), 2);
  const rs = J.simcal().slice(before);
  assert.deepEqual(rs.map(r => [r.hit20, r.ret30, r.picked, r.bo, r.hot]), [[true, -0.5, true, true, false], [false, 0.6, false, false, true]]);
  const card = J.simScalpCard(rs);
  assert.equal(card.picked.avg, -0.5); assert.equal(card.other.avg, 0.6); assert.equal(card.bo.n, 1);
  assert.equal(card.bands.find(b => b.band === '20~35%').real, 100);
});

test('시완 보고 · AI에 주는 참고 자료', () => {
  const s = { ...simScalpRef(series(600), 0.2, 1000), market: 'KRW-AAA', name: '에이', price: 1000, top: true };
  s.breakout = { boxHi: 999, boxLo: 990, upPct: 0.3, volX: 2.1, widthPct: 0.9, late: false };
  const snap = { sim: [s, { ...s, market: 'KRW-B', name: '비', top: false, hot: true, breakout: null }], picks: [{ market: 'KRW-AAA', name: '에이', sim: s }], boStats: { n: 4, avg: 0.1, winRate: 50, enough: false } };
  const r = scalpReport(snap);
  assert.match(r.text, /상위 1개 \+ 최근 1시간 급등 1개/);
  assert.match(r.text, /에이 \+0\.3%/);
  assert.match(r.text, /판단 보류/);
  assert.ok(r.note.sections[0].items.length === 2);
  const ref = simRefOf({ sim: s, hot: false, sizeMult: 1, boStats: snap.boStats });
  assert.equal(ref.recommendStopPct, s.stopPct);
  assert.equal(ref.stopTable.length, 4);
  assert.ok('baselineAvgAnyEntry' in ref.stopTable[0] && !('avg' in ref.stopTable[0]));
  assert.match(ref.baselineNote, /아무 때나/);
  assert.equal(ref.breakout.valueX, 2.1);
  assert.match(ref.note, /관문이 아님/);
  assert.ok(DEFAULT_SETTINGS);
});

// ── 🧾 하준 (체결·호가)
import { tapeOf, tapeScore, fakeBreakout, readTape } from '../../app/js/tape.js';
const tick = (ago, buy, v = 1e6, now = 1e12) => ({ timestamp: now - ago * 1000, trade_price: 1000, trade_volume: v / 1000, ask_bid: buy ? 'BID' : 'ASK' });
const book = (bidX = 1, askWall = false) => ({ market: 'KRW-A', orderbook_units: Array.from({ length: 15 }, (_, i) => ({ ask_price: 1000.5 + i, ask_size: i === 2 && askWall ? 50 : 5, bid_price: 999.5 - i, bid_size: 5 * bidX })) });

test('체결·호가: 사는 체결 쏠림 · 속도 · 고래 · 호가 두께 · 매도벽', () => {
  const now = 1e12;
  const ticks = [...Array.from({ length: 30 }, (_, i) => tick(i * 5, i % 10 < 8, 1e6, now)), tick(20, true, 3e7, now), ...Array.from({ length: 10 }, (_, i) => tick(200 + i * 60, i % 2, 1e6, now))];
  const m = tapeOf(ticks, book(2), now);
  assert.equal(m.n, 31); assert.ok(m.buyPct >= 80, String(m.buyPct));
  assert.ok(m.paceX >= 2, String(m.paceX)); assert.equal(m.whaleN, 1); assert.equal(m.whaleSell, 0);
  assert.ok(m.depthRatio > 1.9 && m.depthRatio <= 2, String(m.depthRatio));
  const s = tapeScore(m);
  assert.equal(s.score, 2); assert.match(s.view, /사는 힘/); assert.ok(s.evidence.length >= 4);
  const sell = tapeScore(tapeOf(Array.from({ length: 20 }, (_, i) => tick(i * 5, i % 10 < 2, 1e6, now)), book(0.5, true), now));
  assert.ok(sell.score <= -2 + 1e-9, JSON.stringify(sell));
  assert.ok(sell.evidence.some(e => /매도벽/.test(e)));
  assert.equal(tapeScore(tapeOf([tick(1, true)], null, now)).score, 0); // 체결이 적으면 판단 안 함
});

test('체결·호가: 후보마다 받고, 못 받은 코인은 0점 / 매도 쪽 돌파는 가짜 돌파', async () => {
  const now = Date.now();
  const api = { orderbook: async () => [book(1)], ticks: async m => { if (m === 'KRW-B') throw new Error('404'); return Array.from({ length: 20 }, (_, i) => tick(i * 5, true, 1e6, now)); } };
  const r = await readTape(api, [{ market: 'KRW-A', name: '에이' }, { market: 'KRW-B', name: '비' }], now);
  assert.equal(r.items.length, 2); assert.ok(r.items[0].score >= 1.5); assert.equal(r.items[1].score, 0);
  assert.ok(r.data['KRW-A'] && !r.data['KRW-B']);
  assert.match(r.summary, /에이 \+/);
  const sellApi = { ticks: async () => Array.from({ length: 20 }, (_, i) => tick(i * 5, i % 10 < 3, 1e6, now)) };
  assert.ok((await fakeBreakout(sellApi, 'KRW-A', now)).buyPct < 45);
  assert.equal(await fakeBreakout(api, 'KRW-A', now), null);
  assert.equal(await fakeBreakout({ ticks: async () => { throw new Error('x'); } }, 'KRW-A', now), null);
});

test('⏳ 확인 매수: 꼭대기 위험이면 바로 안 사고 확인 대기 · 힘이 확실하면 바로 · 끄면 바로', async () => {
  const { save } = await import('../../app/js/store.js');
  save('confirmOff', {});
  const risky = () => { const r = res(); r.pick.sf = { m5: { atrPct: 0.4, rsi14: 72 }, ret30m: 1.5 }; return r; };
  const a = await engine({ px: 1000 }); a.e.cfg.confirmEntry = true;
  assert.equal(await a.e.propose(risky()), 'buy');
  assert.equal(a.e.st.positions.length, 0);
  assert.equal(a.e.st.pending.confirm.px0, 1000);
  assert.ok(a.e.st.pending.confirm.cancelPct >= 0.3);
  const b = await engine({ px: 1000 }); b.e.cfg.confirmEntry = true;
  assert.equal(await b.e.propose({ ...risky(), strong: true }), 'buy');
  assert.equal(b.e.st.positions.length, 1);
  const c = await engine({ px: 1000 }); c.e.cfg.confirmEntry = true;
  c.e.cfg.confirmEntry = false;
  assert.equal(await c.e.propose(risky()), 'buy');
  assert.equal(c.e.st.positions.length, 1);
  assert.ok(c.e.st.positions[0].beR > 0);
});

test('📊 점수별 크기: 회의 점수가 ⭐(기준 +1.5) 미만이면 절반, ⭐면 평소, 끄면 평소', async () => {
  const { scoreNeed } = await import('../../app/js/agents.js');
  const need = scoreNeed('risk_on');
  const buy = async (total, o = {}) => { const { e, said } = await engine({ px: 1000 }); Object.assign(e.cfg, { confirmEntry: false, minSizePct: 0, splitBuy: false }, o); e.st.day.trades = 0; e.st.day.realized = 0; await e.propose(res({ board: [{ market: 'KRW-AAA', total }] })); return { krw: e.st.positions[0]?.cost ?? 0, said }; };
  const star = await buy(need + 2), mid = await buy(need + 0.5), off = await buy(need + 0.5, { scoreSize: false });
  assert.ok(star.krw > 0, star.said.join(" / "));
  assert.ok(Math.abs(mid.krw / star.krw - 0.5) < 0.02, `${mid.krw} / ${star.krw}`);
  assert.ok(mid.said.some(t => /⭐ 기준.*미만 ×0.5/.test(t)));
  assert.ok(Math.abs(off.krw - star.krw) / star.krw < 0.02);
});

test('⭐ 고득점 옵션: ✂ 70% 먼저 → 10분 뒤 산 값 위면 30% 더 (아래면 접음) · 매도 방식 자동 선택', async () => {
  const { scoreNeed } = await import('../../app/js/agents.js');
  const { save } = await import('../../app/js/store.js');
  const need = scoreNeed('risk_on');
  save('preds', []);
  const buy = async (total, o = {}) => { const { e, said } = await engine({ px: 1000 }); Object.assign(e.cfg, { confirmEntry: false, minSizePct: 0 }, o); e.st.day.trades = 0; e.st.day.realized = 0; await e.propose(res({ board: [{ market: 'KRW-AAA', total }] })); return { e, said, pos: e.st.positions[0] }; };
  const full = await buy(need + 2, { splitBuy: false }), a = await buy(need + 2);
  assert.ok(Math.abs(a.pos.cost / full.pos.cost - 0.7) < 0.02, `${a.pos.cost} / ${full.pos.cost}`);
  assert.ok(a.pos.split.rest > 0 && a.pos.split.at > Date.now());
  assert.ok(a.said.some(t => /✂/.test(t)));
  const stop0 = a.pos.stop, opened = a.pos.openedAt;
  await a.e.splitFill(a.pos, 1001);
  assert.ok(Math.abs(a.pos.cost / full.pos.cost - 1) < 0.03, `${a.pos.cost} / ${full.pos.cost}`);
  assert.equal(a.pos.split, undefined); assert.equal(a.pos.stop, stop0); assert.equal(a.pos.openedAt, opened);
  const b = await buy(need + 2);
  const c0 = b.pos.cost;
  await b.e.splitFill(b.pos, 999);
  assert.equal(b.pos.cost, c0); assert.equal(b.pos.split, undefined);
  // 기준 근처 점수(⭐ 미만)는 나눠 사지 않음
  const mid = await buy(need + 0.5);
  assert.equal(mid.pos.split, undefined);
  // 매도 방식: 고득점 후보 30건 계산에서 '목표 없이 추적'이 가장 나으면 그 방식 (목표가 안 봄)
  save('preds', Array.from({ length: 30 }, () => ({ src: 'TEAM', xv: { base: 0.1, long: 0.12, trail: 0.4, loose: 0.05 } })));
  const t = await buy(need + 2);
  assert.equal(t.pos.exitStyle, 'trail'); assert.equal(t.pos.ran, true);
  const { checkExit } = await import('../../app/js/risk.js');
  assert.notEqual(checkExit(t.pos, t.pos.target * 1.01, { phase: 'trade', minutesLeft: 100 }, t.e.cfg), 'target');
  save('preds', Array.from({ length: 30 }, () => ({ src: 'TEAM', xv: { base: 0.1, long: 0.3, trail: 0.12, loose: 0.05 } })));
  const l = await buy(need + 2);
  assert.equal(l.pos.exitStyle, 'long'); assert.equal(l.pos.maxMin, 90);
  save('preds', Array.from({ length: 29 }, () => ({ src: 'TEAM', xv: { base: 0.1, long: 0.3, trail: 0.12, loose: 0.05 } })));
  assert.equal((await buy(need + 2)).pos.exitStyle, undefined); // 30건 전엔 기본
  save('preds', []);
});
