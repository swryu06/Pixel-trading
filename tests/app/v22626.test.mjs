// ✂ v226.26 스캘핑도 나눠 사기: 반 먼저 · 20분 안 눌렸다 버티면 나머지 반 · 짝 그림자 → 증명 → 실전 (🐘 v187 을 ⚡ 스캘핑 자동 매수로)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const P = await import('../../app/js/scalpsplit.js');
const F = await import('../../app/js/famcrit.js');
const L = await import('../../app/js/levers.js');
const B = await import('../../app/js/backup.js');
const U = await import('../../app/js/settingsui.js');
const H = await import('../../app/js/dash.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const kstOf = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const MIN = 60e3;
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;
// 1분봉: [시작 ms, low, close, high?]
const bar = (s, low, close, high = Math.max(close, low) * 1.0005) => ({ t: kstOf(s), open: close, high, low, close });

// ── ① 자격 · 자리 ─────────────────────────────────────────────────────────
(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('✂ 자격: 넣는 길 · 빼는 길 (🎯·🐘·📢·🆕·📦·🚩·➕·⭐·🧪·💱·직접·사람 결재) · 최소 주문이면 한 번에', () => {
  const ok = o => P.sspPlan({ lane: 'meet', scalp: true, auto: true, krw: 100000, stopPct: 0.7, atrPct: 0.4, ...o });
  for (const lane of ['meet', 'fast', 'chartSig', 'codeLane', 'reentry', 's2code', 'nearMiss', 'hunt', 'lead']) assert.equal(ok({ lane }).ok, true, lane);
  for (const lane of ['desk', 'grid', 'upListing', 'newlist', 'big', 'scout', 'zzz']) assert.equal(ok({ lane }).ok, false, lane);
  for (const k of ['scout', 'add', 'big', 'split', 'probe', 'maker', 'hand']) assert.equal(ok({ [k]: true }).ok, false, k);
  assert.equal(ok({ auto: false }).ok, false, '사람이 누른 결재'); assert.equal(ok({ scalp: false }).ok, false, '스윙');
  const a = ok(); assert.deepEqual([a.S, a.k1, a.rest, a.d], [100000, 50000, 50000, 0.3]); assert.ok(a.k1 + a.rest <= a.S, '합계 ≤ 한 번에');
  assert.equal(ok({ krw: 10999 }).ok, false, '반 5,499원 < 5,000 × 1.1 → 한 번에'); assert.match(ok({ krw: 10999 }).why, /한 번에/);
  assert.equal(ok({ krw: 11000 }).ok, true);
  // d = max(0.3, 0.5 × ATR) · 손절 × 0.6 보다 작게 · 0.1 아래로 깎이면 한 번에
  assert.equal(P.sspD(1, 1), 0.5); assert.equal(P.sspD(1, 0.2), 0.3); assert.equal(P.sspD(0.6, 2), 0.35, '0.6 × 0.6 = 0.36 보다 작게');
  assert.equal(P.sspD(0.5, 0.4), 0.29, '최소 0.3 도 손절 × 0.6 = 0.3 보다 작게 깎음'); assert.equal(P.sspD(0.15), null); assert.equal(P.sspD(0), null);
  assert.equal(P.sspD(1.2), 0.4, 'ATR 모르면 손절 ÷ 1.5');
  for (const s of [0.3, 0.5, 0.7, 1, 1.5, 3]) { const d = P.sspD(s, 5); assert.ok(d == null || d < 0.6 * s, `${s}`); }
});

// ── ② 버팀 판정 ───────────────────────────────────────────────────────────
const at = Date.parse('2026-12-20T03:00:30Z'), m0 = Math.ceil(at / MIN) * MIN, e0 = 1000, d = 0.3, trig = e0 * (1 - d / 100), stop = 993;
const o = { at, trig, stop, e0, d, until: at + 20 * MIN };
test('✂ 눌림 + 버팀: 1분 저점↑ 또는 5분봉 자리 위 마감 · 손절 · 안 눌림 · 자리 근처 아니면(따라 안 삼) · 20분 넘으면 안 봄 · 산 봉 안 봄', () => {
  const hl = P.sspHold([bar(m0, 999.5, 999.8), bar(m0 + MIN, 996.8, 997.2), bar(m0 + 2 * MIN, 996.9, 997.4)], o);
  assert.equal(hl.t, m0 + 3 * MIN); assert.equal(hl.px, 997.4); assert.equal(hl.why, '1분 저점↑');
  const ref = P.sspHold([bar(m0 + MIN, 996.8, 997.2), bar(m0 + 2 * MIN, 996.7, 997.0)], o); assert.deepEqual(ref, { touch: true }, '저점이 더 낮아지면 아직');
  // 5분봉 마감: 5분 경계에 끝나는 1분봉 종가 ≥ 자리
  const s5 = Math.ceil((m0 + MIN) / (5 * MIN)) * 5 * MIN - MIN; // 5분봉 마지막 1분
  const c5 = P.sspHold([bar(s5 - MIN, 996.9, 997.1), bar(s5, 996.5, 997.3)], o); assert.equal(c5.t, s5 + MIN); assert.equal(c5.why, '5분봉 마감');
  assert.deepEqual(P.sspHold([bar(m0, 999.5, 999.8), bar(m0 + MIN, 999.2, 999.9)], o), { touch: false }, '안 눌림');
  assert.deepEqual(P.sspHold([bar(m0, 996.8, 997.2), bar(m0 + MIN, 992.5, 994)], o), { stop: m0 + 2 * MIN }, '손절선 닿음');
  assert.deepEqual(P.sspHold([bar(m0, 996.8, 997.2), bar(m0 + MIN, 997, 999.6)], o), { touch: true }, '버텼지만 첫 값 근처까지 오름 → 따라 안 삼');
  const late = P.sspHold([bar(m0 + 19 * MIN, 996.8, 997.2), bar(m0 + 20 * MIN, 996.9, 997.4)], o); assert.ok(!late.t, '20분 넘어 끝나는 봉은 안 봄');
  assert.deepEqual(P.sspHold([bar(m0 - MIN, 996, 997.2), bar(m0, 999.5, 999.8)], o), { touch: false }, '산 봉(산 때가 걸친 봉)은 안 봄');
  assert.equal(P.sspHold(null, o), null);
  // 호가
  const ob = (b, a) => ({ orderbook_units: [{ bid_price: 1000, bid_size: b, ask_price: 1001, ask_size: a }] });
  assert.equal(P.sspBookOk(ob(1000, 1000), 50000), true); assert.equal(P.sspBookOk(ob(400, 1000), 50000), false, '매수 벽 무너짐');
  assert.equal(P.sspBookOk(ob(60, 60), 50000), false, '살 금액 × 2 보다 얕음'); assert.equal(P.sspBookOk(null, 1), false, '모르면 안 삼');
});

// ── ③ 짝 채점 ─────────────────────────────────────────────────────────────
test('✂ 짝 채점 (S 의 %): 안 눌림 → 나눠서 = 반 × 한 번에 · 눌려 삼 → 두 몫 · 평균이 낮아져 새 목표 먼저 → 그 값 · 실전은 반대로', () => {
  const rt = 0.18, sp = P.sspInit({ ok: true, lane: 'meet', S: 100000, k1: 50000, rest: 50000, d, stopPct: 0.7 }, { avg: e0, cost: 100000 }, { tp: 1.2, at });
  assert.equal(sp.live, 0); assert.equal(sp.st, 'shadow'); assert.equal(sp.until, at + 20 * MIN);
  const base = { ssp: sp, stop, rt, exitAt: at + 30 * MIN };
  const none = P.sspScore({ ...base, pct: 0.8, bars: [bar(m0, 999.5, 1000.2), bar(m0 + MIN, 999.8, 1003)] });
  assert.deepEqual(none, { one: 0.8, split: 0.4, nl: 1 });
  const bars = [bar(m0, 996.8, 997.2), bar(m0 + MIN, 996.9, 997.4), bar(m0 + 2 * MIN, 997.3, 999)];
  const X = e0 * (1 + (0.5 + rt) / 100), q = 997.4, leg = p => (X / p - 1) * 100 - rt;
  const two = P.sspScore({ ...base, pct: 0.5, bars });
  assert.equal(two.nl, 2); assert.equal(two.q, q); assert.ok(near(two.split, +(0.5 * leg(e0) + 0.5 * leg(q)).toFixed(3), 1e-3), JSON.stringify(two)); assert.ok(two.split > two.one, '눌림에 산 몫이 더 벎');
  const lose = P.sspScore({ ...base, pct: -0.88, bars }); assert.ok(lose.split > lose.one, '손절이면 나눠서가 덜 잃음 (자리 < 손절 폭 × 0.6)');
  // 새 목표: 평균(조화) × 1.012 에 한 번에 판 값보다 먼저 닿음
  const avg = 2 / (1 / e0 + 1 / q), T = avg * 1.012;
  const tgt = P.sspScore({ ...base, pct: 1.3, bars: [...bars, bar(m0 + 5 * MIN, 1005, T + 0.1, T + 0.2)] });
  assert.ok(near(tgt.split, +(0.5 * ((T / e0 - 1) * 100 - rt) + 0.5 * ((T / q - 1) * 100 - rt)).toFixed(3), 1e-3), JSON.stringify(tgt));
  assert.equal(P.sspScore({ ...base, pct: 1, bars: [bar(at + 5 * MIN, 999, 1000)] }), null, '산 때 둘레 봉이 없으면 모름');
  // 실전 (반만 샀고 안 눌림): 나눠서 = 실제 손익 ÷ S · 한 번에 = 같은 판 값을 첫 값으로
  const lv = { ...sp, live: 1, st: 'time', k1: 50000 };
  const r = P.sspScore({ ssp: lv, pct: 0.6, pnl: 300, entry: e0, rt });
  assert.equal(r.split, 0.3); assert.ok(near(r.one, 0.6, 1e-3)); assert.equal(r.nl, 1);
  const lv2 = { ...lv, st: 'done', q: 997 }, r2 = P.sspScore({ ssp: lv2, pct: 0.6, pnl: 600, entry: 998.5, rt });
  assert.equal(r2.split, 0.6); assert.ok(r2.one < r2.split, '평균이 낮아 같은 판 값이면 나눠서가 나음'); assert.equal(r2.nl, 2);
});

// ── ④ 증명 · 자동 켜짐 ───────────────────────────────────────────────────
const DAY = 86400e3, T0 = Date.parse('2026-11-01T03:00:00Z');
const rows = (days, f) => { const out = []; for (let i = 0; i < days; i++) for (let j = 0; j < 5; j++) out.push({ v: 1, at: T0 + i * DAY + j * 600e3, m: `KRW-C${(i * 5 + j) % 7}`, one: 0.1, split: 0.1 + f(i, j), nl: 2 }); return out; };
test('✂ 증명: 10일↑ · 40건↑ · t ≥ 📋 기준 · 운 거르기(좋은 날·코인 빼도 + · 앞뒤 절반) · 최악 안 나쁨 · 2번 연속 → 실전 · ⚙ off · on', () => {
  mem.clear(); F.setFamK(null);
  const good = rows(14, (i, j) => 0.08 + 0.02 * ((i * 3 + j) % 5) / 5);
  const ds = P.sspDays(good, T0 + 14 * DAY); assert.equal(ds.length, 14); assert.equal(ds[0].xs.length, 5);
  const pf = P.sspProof(ds); assert.equal(pf.ok, true, JSON.stringify(pf)); assert.equal(pf.luck.ok, true); assert.equal(pf.worstOk, true);
  assert.equal(P.sspProof(ds.slice(0, 9)).ok, false, '9일');
  const lucky = rows(14, (i) => (i === 3 ? 5 : -0.01)); assert.equal(P.sspProof(P.sspDays(lucky, T0 + 14 * DAY)).ok, false, '한 날 운');
  const worse = good.map((r, k) => (k === 7 ? { ...r, split: -2 } : r)); const pw = P.sspProof(P.sspDays(worse, T0 + 14 * DAY)); assert.equal(pw.worstOk, false, '최악 거래가 한 번에보다 나쁨');
  // 오늘 날짜는 안 셈 · v 다른 줄 안 셈
  assert.equal(P.sspDays([{ v: 1, at: T0, m: 'a', one: 0, split: 1 }], T0).length, 0); assert.equal(P.sspDays([{ v: 9, at: T0, m: 'a', one: 0, split: 1 }], T0 + DAY).length, 0);
  // 틱: 새 날짜로 2번 연속 → 열림 → 실전 (auto)
  S.save(P.SSP_LOG, good.slice(0, 65));
  assert.equal(P.sspLiveOf({}), false);
  let r = P.sspProofTick({}, T0 + 13 * DAY); assert.equal(r.changes.length, 0); assert.equal(P.sspState().g.up, 1);
  assert.equal(P.sspProofTick({}, T0 + 13 * DAY + 3600e3).changes.length, 0, '같은 날짜는 다시 안 셈');
  S.save(P.SSP_LOG, good); r = P.sspProofTick({}, T0 + 14 * DAY);
  assert.equal(r.changes[0]?.kind, 'open', JSON.stringify(P.sspState().g)); assert.equal(P.sspState().g.open, true);
  assert.equal(P.sspLiveOf({}), true); assert.equal(P.sspLiveOf({ scalpSplit: 'auto' }), true); assert.match(P.sspText(r.changes[0]), /나눠 사기 켬/);
  // 📋 줄
  const row = L.leverRows({}).find(x => x.key === 'scalpSplit'); assert.equal(row.state, 'open'); assert.equal(row.kind, 'order'); assert.ok(L.FAM_KEYS.includes('scalpSplit'));
  // ⚙ off → 열림 지움 (cut 남김 없음) · 기록 안 함
  assert.equal(P.sspProofTick({ scalpSplit: 'off' }, T0 + 15 * DAY), null); assert.equal(P.sspState().g.open, undefined); assert.equal(P.sspLiveOf({ scalpSplit: 'off' }), false);
  assert.equal(L.leverRows({ scalpSplit: 'off' }).find(x => x.key === 'scalpSplit').state, 'off');
  // ⚙ on → 증명 없이 실전
  mem.clear(); assert.equal(P.sspLiveOf({ scalpSplit: 'on' }), true); assert.equal(L.leverRows({ scalpSplit: 'on' }).find(x => x.key === 'scalpSplit').state, 'open');
  assert.equal(L.leverRows({}).find(x => x.key === 'scalpSplit').state, 'wait', '기본 = 그림자로 증명 대기');
  // 열린 뒤 증명 풀림 → 닫음 (cut)
  S.save(P.SSP_KEY, { pv: 1, g: { open: true, at: 1, from: '2026-10-01', k: 24, seen: '2026-10-30' } }); S.save(P.SSP_LOG, rows(14, () => -0.05));
  r = P.sspProofTick({}, T0 + 14 * DAY); assert.equal(r.changes[0].kind, 'close'); assert.equal(P.sspState().g.open, false); assert.ok(P.sspState().g.cut);
});

// ── ⑤ 엔진 (실전) ─────────────────────────────────────────────────────────
async function engine(px = 1000) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : k === 'log' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, driftWait: false, waitEntry: false, confirmEntry: false, chaseWait: false, autopsy: false, splitBuy: false, strongExit: false, exitPick: false, dangerSize: false, agreeSize: false, capitalKRW: 1e7 });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e7; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0; e.st.day.startEquity = 1e7;
  e.ph = () => ({ phase: 'trade', minutesLeft: 400, end: 1260, kst: { date: e.st.day.date, min: 900 } });
  const x = { bars: [], ob: [{ orderbook_units: [{ bid_price: 999, bid_size: 1e4, ask_price: 1000, ask_size: 1e4 }] }], calls: [] };
  e.api = {
    ticker: async m => [].concat(m).map(k => ({ market: k, trade_price: px, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })),
    candles: async (m, u) => { x.calls.push(`${m}:${u}`); return u === 1 ? x.bars.map(b => ({ candle_date_time_kst: b.t, opening_price: b.open, high_price: b.high, low_price: b.low, trade_price: b.close, candle_acc_trade_volume: 1, candle_acc_trade_price: 1 })) : []; }, orderbook: async () => x.ob, warnings: async () => [],
  };
  const buys = []; const b0 = e.broker.buy.bind(e.broker); e.broker.buy = async (...a) => { buys.push(a); return b0(...a); };
  return Object.assign(x, { e, said, buys });
}
const res = (o = {}) => ({
  market: 'KRW-AAA', name: '에이', regime: 'risk_on', decision: 'BUY', need: 2,
  pick: { market: 'KRW-AAA', name: '에이', seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7, weather: { tier: 'clear', mult: 1, word: '맑음', pctile: 20, hours: 70 } }, sf: { m5: { atrPct: 0.4 } }, f: { atrPct: 1 } },
  plan: { stop_price: 993, target_price: 1012 }, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: 90 },
  zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {}, ...o,
});
async function bought(cfg = { scalpSplit: 'on' }) {
  mem.clear(); S.save('journal', []); F.setFamK(null);
  const x = await engine(); Object.assign(x.e.cfg, cfg);
  assert.equal(await x.e.propose(res()), 'buy', x.said.join('\n'));
  return Object.assign(x, { p: x.e.st.positions[0] });
}
// 지금 막 닫힌 1분봉으로 눌림 + 1분 저점↑ (확인 봉 끝 = 이번 분 시작) · 산 때는 5분 전으로
function dipNow(x, k = 1.0005) {
  const s = x.p.ssp, T = Math.floor(Date.now() / MIN) * MIN, c = s.trig * k;
  s.at = T - 5 * MIN; s.until = s.at + 20 * MIN;
  x.bars = [bar(T - 3 * MIN, s.e0 * 0.9995, s.e0), bar(T - 2 * MIN, s.trig * 0.9995, c), bar(T - MIN, s.trig * 0.9998, c)];
  x.e.prices['KRW-AAA'] = c; (x.e.pxAt ||= {})['KRW-AAA'] = { src: 'ws', at: Date.now() };
  return c;
}
test('🛒 실전(⚙ on): 반만 사고 pos.ssp 대기 · 눌렸다 버티면 나머지 반 (같은 보유 · 손절선 그대로 · 목표는 평균 · 합계 ≤ S) · 말 · 카드', async () => {
  const x = await bought(), { e, p, said, buys } = x;
  const a = await bought({ scalpSplit: 'auto' }), full = a.p.cost; // 증명 전 = 한 번에 (그림자 짝만)
  assert.equal(a.p.ssp.live, 0); assert.equal(a.p.ssp.st, 'shadow'); assert.ok(Math.abs(a.p.ssp.S / full - 1) < 0.01, 'S = 한 번에 산 금액');
  assert.equal(p.ssp.live, 1); assert.equal(p.ssp.st, 'wait'); assert.ok(Math.abs(p.cost / full - 0.5) < 0.01, `${p.cost} / ${full}`);
  assert.equal(p.ssp.d, 0.3); assert.ok(said.some(t => /✂ 에이: 나눠 사요 → 먼저/.test(t)), said.join('\n'));
  assert.match(H.holdView(p, p.entry, e.cfg).rule, /✂ 반 들고 있음 · 나머지 [\d,]+원 아래 대기 \(\d+분 남음\)/);
  const stop0 = p.stop, init0 = p.initStop, tp = p.ssp.tp, c = dipNow(x);
  await e.sspWatch(p, c);
  assert.equal(buys.length, 2, said.join('\n'));
  assert.equal(buys[1][4].posId, p.id, '결과를 모르면 같은 보유에 합침 (posId)');
  const q = e.st.positions[0];
  assert.equal(e.st.positions.length, 1); assert.equal(q.ssp.st, 'done'); assert.equal(q.stop, stop0, '손절선 그대로'); assert.equal(q.initStop, init0);
  assert.ok(q.entry < q.ssp.e0, '평균이 낮아짐'); assert.ok(near(q.target / q.entry, 1 + tp / 100, 1e-9), '목표 = 평균 × (1 + 목표%)');
  assert.ok(q.ssp.k1 + q.ssp.k2 <= q.ssp.S + 1, '합계 ≤ 한 번에 금액'); assert.equal(e.st.day.trades, 1, '하루 매수 횟수 그대로 (한 거래)');
  assert.ok(said.some(t => /✂ 에이 나머지 반 −0\.\d+%에서 샀어요 · 평균 [\d,]+원/.test(t)), said.join('\n'));
  assert.doesNotMatch(H.holdView(q, q.entry, e.cfg).rule, /✂ 반 들고 있음/);
  await e.sspWatch(q, c * 0.999); assert.equal(buys.length, 2, '다 샀으면 더 안 삼');
});

test('🛑 오르면 따라 안 삼 · 20분 지나면 반만 (말) · 재시작 뒤 지난 자리·지난 확인으로 안 삼 · 손절 · 막힘 · 호가 · 손실 한도', async () => {
  // 오름 → 아무것도 안 함 (1분봉도 안 받음)
  let x = await bought(); await x.e.sspWatch(x.p, x.p.ssp.e0 * 1.004); assert.equal(x.buys.length, 1); assert.equal(x.calls.length, 0); assert.equal(x.p.ssp.st, 'wait');
  // 20분 지남 → 끝 · '안 눌려서 반만'
  x.p.ssp.seen = x.p.ssp.until - 5000; // 🔧 고침 2: 20분 동안 계속 봄 (📵 틈 없음)
  await x.e.sspWatch(x.p, x.p.ssp.e0 * 1.004, x.p.ssp.until + 1); assert.equal(x.p.ssp.st, 'time'); assert.ok(x.said.some(t => /✂ 에이 안 눌려서 반만 들고 가요/.test(t)), x.said.join('\n'));
  // 재시작 (저장 → 다시 읽음): 20분 지난 대기는 눌린 값이어도 안 삼
  x = await bought(); const c = dipNow(x); const saved = JSON.parse(JSON.stringify(x.e.st)); saved.positions[0].ssp.until = Date.now() - 1; saved.positions[0].ssp.at = Date.now() - 21 * MIN;
  x.e.st = saved; const p2 = x.e.st.positions[0]; await x.e.sspWatch(p2, c); assert.equal(x.buys.length, 1); assert.equal(p2.ssp.st, 'time');
  // 📵 꺼졌다 켜짐: 확인 봉이 2분 넘게 지났으면 안 삼 (기다림은 그대로)
  x = await bought(); dipNow(x); const T = Math.floor(Date.now() / MIN) * MIN; x.p.ssp.at = T - 12 * MIN; x.p.ssp.until = x.p.ssp.at + 20 * MIN;
  x.bars = [bar(T - 10 * MIN, x.p.ssp.trig * 0.9995, x.p.ssp.trig * 1.0005), bar(T - 9 * MIN, x.p.ssp.trig * 0.9998, x.p.ssp.trig * 1.0005)];
  await x.e.sspWatch(x.p, x.p.ssp.trig * 1.0005); assert.equal(x.buys.length, 1, '지난 확인'); assert.equal(x.p.ssp.st, 'wait');
  // 손절선 아래 → 끝
  x = await bought(); await x.e.sspWatch(x.p, x.p.stop * 0.999); assert.equal(x.p.ssp.st, 'stop'); assert.equal(x.buys.length, 1);
  // 막힘 (브레이커 · 새 매수 멈춤 · 하루 한도) → 이번엔 안 삼 · 끝은 아님
  x = await bought(); let px = dipNow(x); x.e.block = () => '서킷 브레이커 제한 단계'; await x.e.sspWatch(x.p, px); assert.equal(x.buys.length, 1); assert.equal(x.p.ssp.st, 'wait');
  // 호가 무너짐 → 안 삼
  x = await bought(); px = dipNow(x); x.ob = [{ orderbook_units: [{ bid_price: 999, bid_size: 10, ask_price: 1000, ask_size: 1e4 }] }]; await x.e.sspWatch(x.p, px); assert.equal(x.buys.length, 1); assert.equal(x.p.ssp.st, 'wait');
  // 새 평균에서 손절선까지가 손실 한도를 넘음 → 안 삼 (끝)
  x = await bought(); px = dipNow(x); x.e.cfg.maxLossPct = 0.5; await x.e.sspWatch(x.p, px); assert.equal(x.buys.length, 1); assert.equal(x.p.ssp.st, 'cap', x.said.join('\n'));
  // 파는 중 → 끝
  x = await bought(); px = dipNow(x); x.p.sellAgain = { why: 'stop', at: 0 }; await x.e.sspWatch(x.p, px); assert.equal(x.buys.length, 1); assert.equal(x.p.ssp.st, 'exit');
  // ⚙ 끔 → 끝 (그만)
  x = await bought(); px = dipNow(x); x.e.cfg.scalpSplit = 'off'; await x.e.sspWatch(x.p, px); assert.equal(x.buys.length, 1); assert.equal(x.p.ssp.st, 'gone');
  // 주문 실패 → 그 뒤로 안 삼
  x = await bought(); px = dipNow(x); x.e.broker.buy = async () => { throw Object.assign(new Error('주문 거절'), { nofill: true }); }; await x.e.sspWatch(x.p, px); assert.equal(x.p.ssp.st, 'fail'); assert.equal(x.p.adding, undefined);
  // 🔧 고침 1: 결과를 모르는 실패 → 'unk' (다시 안 삼 · 💾 가 합침)
  x = await bought(); px = dipNow(x); x.e.broker.buy = async () => { throw new Error('응답 없음'); }; await x.e.sspWatch(x.p, px); assert.equal(x.p.ssp.st, 'unk'); assert.equal(x.p.adding, undefined);
});

test('🔒 두 번 안 삼: 동시에 두 번 불러도 한 번 · 다른 더 사기(➕·🐘) 중이면 안 삼 · 결재 대기 같은 코인이면 안 삼', async () => {
  let x = await bought(); let px = dipNow(x);
  const r1 = x.e.sspWatch(x.p, px), r2 = x.e.sspWatch(x.p, px); await r1; await r2;
  assert.equal(r2, null); assert.equal(x.buys.length, 2);
  await x.e.sspWatch(x.e.st.positions[0], px); assert.equal(x.buys.length, 2);
  x = await bought(); px = dipNow(x); x.p.adding = true; await x.e.sspWatch(x.p, px); assert.equal(x.buys.length, 1); delete x.p.adding;
  x.e.dcaBusy = new Set([x.p.id]); await x.e.sspWatch(x.p, px); assert.equal(x.buys.length, 1); x.e.dcaBusy.clear();
  x.e.st.pending = { market: 'KRW-AAA' }; await x.e.sspWatch(x.p, px); assert.equal(x.buys.length, 1);
  // 15초 안에 다시 봐도 1분봉 안 받음
  x = await bought(); px = dipNow(x); x.bars = []; await x.e.sspWatch(x.p, px); const n = x.calls.length; await x.e.sspWatch(x.p, px); assert.equal(x.calls.length, n);
});

test('🧾 그림자: 증명 전엔 한 번에 · 보유 끝에 짝 줄 하나 (매매와 무관) · 최소 주문·🐘·⚙ off 는 그림자 없음 · 일지 한 거래', async () => {
  const x = await bought({ scalpSplit: 'auto' }), { e, p } = x;
  assert.equal(x.buys.length, 1); assert.equal(p.ssp.live, 0);
  const T = Math.floor(Date.now() / MIN) * MIN; p.ssp.at = T - 6 * MIN; p.ssp.until = p.ssp.at + 20 * MIN; p.ssp.e0 = 1000; p.ssp.trig = 997;
  x.bars = [bar(T - 5 * MIN, 996.8, 997.2), bar(T - 4 * MIN, 996.9, 997.4), bar(T - 3 * MIN, 997.5, 999)];
  const r = await e.sspClose(p, { pnl: 500, pct: 0.5, px: 1007 });
  assert.equal(r, true); const lg = P.sspLog(); assert.equal(lg.length, 1); assert.equal(lg[0].nl, 2); assert.equal(lg[0].one, 0.5); assert.equal(lg[0].v, 1); assert.equal(lg[0].m, 'KRW-AAA');
  assert.ok(x.calls.includes('KRW-AAA:1'));
  e.cfg.scalpSplit = 'off'; assert.equal(e.sspClose(p, { pnl: 1, pct: 0.1 }), null, '⚙ off 는 기록 안 함');
  assert.equal(e.sspPlanBuy({ lane: 'meet', scalp: true, auto: true, krw: 1e5, stopPct: 0.7 }), null);
  e.cfg.scalpSplit = 'auto'; assert.equal(e.sspPlanBuy({ lane: 'meet', scalp: true, auto: true, krw: 1e4, stopPct: 0.7 }), null, '최소 주문');
  assert.equal(e.sspPlanBuy({ lane: 'desk', scalp: true, auto: true, krw: 1e5, stopPct: 0.7 }), null, '🎯 데스크');
  assert.equal(e.sspPlanBuy({ lane: 'meet', scalp: true, auto: true, krw: 1e5, stopPct: 0.7 }).live, false);
  // 일지: 실전 나눠 산 거래는 한 줄 · ssp 1/2
  const src = read('app/js/engine.js');
  assert.match(src, /\.\.\.\(pos\.ssp\?\.live \? \{ ssp: pos\.ssp\.st === 'done' \? 2 : 1 \} : \{\}\)/);
  assert.match(src, /if \(pos\.ssp\) \{ try \{ this\.sspClose\?\.\(pos, \{ pnl, pct, px: f\.avg \|\| px \}\); \}/);
});

// ── ⑥ 연결 · ⚙ · 💾 · 📋 · SW · README ───────────────────────────────────
test('📦 v226.26: ⚙ scalpSplit (기본 자동 · 증명 묶음) · 💾 LEVER_KEYS · 📋 FAM.all 24 · 길 연결 · SW pt-v226.26 · README', () => {
  assert.equal(S.DEFAULT_SETTINGS.scalpSplit, 'auto'); assert.equal(U.FIELDS.scalpSplit[0], 'proof');
  assert.match(read('app/index.html'), /<select name="scalpSplit"><option value="auto">/);
  const main = read('app/js/main.js'); assert.match(main, /c\.scalpSplit = SSP_MODES\.includes\(v\) \? v : 'auto'/); assert.match(main, /\+ sspCard\(\{ cfg: engine\.cfg \}\)/);
  assert.ok(B.LEVER_KEYS.includes('sspState') && B.LEVER_KEYS.includes('sspLog'));
  assert.equal(F.FAM.all, 25); assert.equal(L.FAM_KEYS.length, F.FAM.all);
  for (const [f, re] of [['app/js/codebuy.js', /sspPlanBuy\?\.\(\{ lane: o\.via \|\| 'code'/], ['app/js/engine-fast.js', /lane: 'fast'/], ['app/js/chartsig.js', /lane: 'chartSig'/], ['app/js/codelane.js', /lane: 'codeLane'/], ['app/js/engine.js', /lane: 'meet'/]]) assert.match(read(f), re, f);
  assert.match(read('app/js/engine.js'), /this\.sspProofNow\?\.\(\)/);
  const sw = read('app/sw.js'); assert.match(sw, /^const V = 'pt-v228\.280';$/m); assert.ok(sw.includes("'js/scalpsplit.js'"));
  const rd = read('app/README.md'); assert.ok(rd.indexOf('## ✂ v226.31') >= 0 && rd.indexOf('## ✂ v226.31') < rd.indexOf('## 🎯 v226.24'), 'README v226.26 가 맨 위');
  assert.match(P.sspCard({ cfg: { scalpSplit: 'off' } }), /꺼짐/); assert.match(P.sspCard({ cfg: {} }), /그림자/);
});

// ── ⑦ v226.26 고침 1 ──────────────────────────────────────────────────────
test('🔧 고침 1: 나머지 주문 보내기 전에 st=buy 저장 → 주문 중 앱이 꺼졌다 켜져도 다시 안 삼 · 💾 settleIntents 가 합치고 done', async () => {
  const x = await bought(), { e, p } = x; let persisted = null; const real = e.broker.buy;
  e.broker.buy = async (...a) => { persisted = JSON.parse(JSON.stringify(e.st)); return real(...a); };
  const c = dipNow(x); await e.sspWatch(p, c);
  assert.equal(x.buys.length, 2); const pp = persisted.positions.find(q => q.id === p.id);
  assert.equal(pp.ssp.st, 'buy', '주문 보낼 때 저장된 상태는 사는 중'); assert.ok(pp.ssp.sent > 0);
  // 재시작: 저장된 상태(사는 중)로 다시 읽음 → 눌린 값 · 새 확인이어도 안 삼
  e.st = persisted; e.sspBusy?.clear(); const q = e.st.positions[0]; delete q.adding; q.ssp.chk = 0; e.cfg.maxPositionPct = 60;
  await e.sspWatch(q, c); assert.equal(x.buys.length, 2, '세 번째 매수 없음'); assert.equal(q.ssp.st, 'buy');
  assert.doesNotMatch(H.holdView(q, q.entry, e.cfg).rule, /✂ 반 들고 있음/);
  // 💾 결과를 모르던 나머지 주문을 잔고로 확인 → 같은 보유에 합치고 done (손절선 그대로)
  const stop0 = q.stop, cost0 = q.cost, f = { qty: 1400, avg: c, cost: 1400 * c };
  const it = { id: 'i1', side: 'bid', market: 'KRW-AAA', posId: q.id, name: '에이', price: c, stopPct: 0.7, targetPct: 1.2 };
  e.cfg.mode = 'live'; e.st.orderIntents = [it];
  Object.assign(e.broker, { leftover: () => [it], reconcileBuy: async () => f, drop: () => { e.st.orderIntents = []; }, busy: () => false, seq: () => 1 });
  await e.settleIntents();
  assert.equal(e.st.positions.length, 1); assert.equal(q.ssp.st, 'done'); assert.equal(q.ssp.q, c); assert.equal(q.stop, stop0, '손절선 그대로');
  assert.ok(near(q.cost, cost0 + f.cost, 1e-6)); assert.ok(near(q.target / q.entry, 1 + q.ssp.tp / 100, 1e-9), '목표는 새 평균으로');
  e.cfg.mode = 'dry'; q.ssp.chk = 0; await e.sspWatch(q, c); assert.equal(x.buys.length, 2);
  // 알 수 있는 안 사짐(넓은 호가 bookSkip) → 대기로 되돌림 (아직 20분 안)
  const y = await bought(), py = dipNow(y); y.e.broker.buy = async () => { throw Object.assign(new Error('호가 넓음'), { nofill: true, bookSkip: true }); };
  await y.e.sspWatch(y.p, py); assert.equal(y.p.ssp.st, 'wait'); assert.equal(y.p.adding, undefined);
});

test('🔧 고침 1: ✂ 나머지 대기 중 회의 ➕ 더 사기 → 나머지 끝 (합계 ≤ 한 번에) · 짝 줄 안 씀 · ✂ 주문 중엔 ➕ 안 함 · 다른 길이 더 샀으면 안 삼', async () => {
  const x = await bought(), { e } = x;
  e.st.day.trades = 0; e.apM = null; e.cfg.maxPositionPct = 60;
  assert.equal(await e.propose(res()), 'buy', x.said.join('\n'));
  const q = e.st.positions[0]; assert.equal(x.buys.length, 2, '➕'); assert.equal(q.ssp.st, 'add'); assert.equal(q.ssp.x, 1);
  assert.doesNotMatch(H.holdView(q, q.entry, e.cfg).rule, /✂ 반 들고 있음/);
  x.p = q; const c = dipNow(x); q.ssp.st = 'add'; await e.sspWatch(q, c); assert.equal(x.buys.length, 2, '나머지 안 삼');
  assert.equal(e.sspClose(q, { pnl: 100, pct: 0.1 }), null, '섞인 보유는 짝 줄 안 씀'); assert.equal(P.sspLog().length, 0);
  // ✂ 나머지 주문 중이면 ➕ 안 함
  const y = await bought(); y.e.sspBusy = new Set([y.p.id]); y.e.st.day.trades = 0; y.e.apM = null; y.e.cfg.maxPositionPct = 60;
  await y.e.propose(res()); assert.equal(y.buys.length, 1); assert.ok(y.said.some(t => /✂ 나머지 반을 사는 중/.test(t)), y.said.join('\n'));
  // 다른 길이 이미 더 산 보유(비용 > 첫 반) → sspAddNow 가 끝냄
  const z = await bought(), pz = dipNow(z); z.p.cost *= 1.5; z.e.cfg.maxPositionPct = 60; await z.e.sspWatch(z.p, pz); assert.equal(z.buys.length, 1); assert.equal(z.p.ssp.st, 'add');
});

test('🔧 고침 1: 그림자 두 번째 몫도 매수 미끄러짐 (같은 비용) · 목표에 판 값은 미끄러짐 한 번', () => {
  const fee = 0.04, slip = 0.05, rt = (fee + slip) * 2, S0 = 100000, at1 = Date.parse('2026-12-20T00:00:30Z'), t0 = Date.parse('2026-12-20T00:00:00Z');
  const plan = P.sspPlan({ lane: 'fast', scalp: true, auto: true, krw: S0, stopPct: 1.5 }), e1 = 1000;
  const sp = P.sspInit(plan, { avg: e1 }, { live: false, at: at1 }); delete sp.tp;
  const nr = e1 * (1 - plan.d / 200), bs = [];
  for (let i = 0; i < 15; i++) { let lo = 999, cl = 999.5; if (i === 2) { lo = sp.trig - 0.1; cl = sp.trig + 0.2; } if (i === 3) { lo = sp.trig + 0.05; cl = Math.min(nr, sp.trig + 0.5); } bs.push(bar(t0 + i * MIN, lo, cl, 1000)); }
  const Xf = 1010, qty = S0 * (1 - fee / 100) / e1, pnl = qty * Xf * (1 - fee / 100) - S0, pct = pnl / S0 * 100;
  const r = P.sspScore({ ssp: sp, pct, pnl, entry: e1, stop: e1 * 0.985, rt, slip, bars: bs, exitAt: t0 + 14 * MIN });
  const k = S0 / 2, q1 = k * (1 - fee / 100) / e1, q2 = k * (1 - fee / 100) / (r.q * (1 + slip / 100));
  const proper = ((q1 + q2) * Xf * (1 - fee / 100) - S0) / S0 * 100;
  assert.equal(r.nl, 2); assert.ok(Math.abs(r.split - proper) < 0.003, `${r.split} vs ${proper}`);
  const r0 = P.sspScore({ ssp: sp, pct, pnl, entry: e1, stop: e1 * 0.985, rt, bars: bs, exitAt: t0 + 14 * MIN });
  assert.ok(r0.split - proper > 0.02, '고치기 전 (미끄러짐 0) 은 나눠서 쪽으로 기움');
  // 엔진은 미끄러짐을 넘김
  assert.match(read('app/js/scalpsplit.js'), /slip: \+this\.cfg\.slippagePct \|\| 0/);
});

test('🔧 고침 1: ⚡ 빠른 돌파 · ⚡ 차트 신호 · 📐 코드 매수 말 = 실제로 사는 금액 + ✂ 말 · 싼 코인 값은 0원 아님', () => {
  for (const [f, lane] of [['app/js/engine-fast.js', 'fast'], ['app/js/chartsig.js', 'chartSig'], ['app/js/codelane.js', 'codeLane']]) {
    const src = read(f), i = src.indexOf(`lane: '${lane}'`), j = src.indexOf('this.sspSayKo?.(ssp)');
    assert.ok(i > 0 && j > i, `${f}: ✂ 계획 → 말`); assert.match(src, /\(ssp\?\.live \? ssp\.k1 : (sz\.krw|krw)\)\.toLocaleString\(\)/, f);
  }
  assert.equal(P.sspKo(null), ''); assert.equal(P.sspKo({ live: false, k1: 1, rest: 1, d: 0.3 }), '');
  assert.match(P.sspKo({ live: true, k1: 50000, rest: 50000, d: 0.3 }), /✂ 반 먼저 50,000원 \(나머지 50,000원은 20분 안에 −0\.3%까지/);
  assert.equal(P.sspPx(0.0213), '0.0213'); assert.equal(P.sspPx(12.345), '12.35'); assert.equal(P.sspPx(1234.4), '1,234');
  const now = Date.now(), p = { market: 'KRW-T', name: '티', entry: 0.0214, qty: 1e8, cost: 2.14e6, stop: 0.0212, initStop: 0.0212, target: 0.0217, openedAt: now, scalp: true, ssp: { live: 1, st: 'wait', trig: 0.02133, until: now + 15 * MIN } };
  const rule = H.holdView(p, 0.0214, {}).rule; assert.match(rule, /나머지 0\.02133원 아래 대기/); assert.doesNotMatch(rule, /나머지 0원/);
});

// ── ⑧ v226.26 고침 2 ──────────────────────────────────────────────────────
test('🔧 고침 2: 다른 길 주문을 기다린 사이 20분이 지나면 안 삼 · 버팀 확인이 오래되면 안 삼 (마지막 점검에서 다시)', async () => {
  // 20분이 1.5초 뒤 끝남 · 📢/🎯 코드 주문이 2.5초 걸림 → 주문 안 보냄 · 끝 = time
  let x = await bought(); let c = dipNow(x);
  x.p.ssp.until = Date.now() + 1500;
  x.e.codeIn = 'KRW-BBB'; x.e.codeDone = async () => { await new Promise(r => setTimeout(r, 2500)); x.e.codeIn = null; return true; };
  await x.e.sspWatch(x.p, c);
  assert.equal(x.buys.length, 1, '20분 지나 산 나머지'); assert.equal(x.p.ssp.st, 'time'); assert.equal(x.p.adding, undefined);
  // 버팀 확인이 2분 − 1초 전 · 기다림 2.5초 → 확인이 오래됨 → 이번엔 안 삼 (대기 그대로)
  x = await bought(); dipNow(x); const s = x.p.ssp, end = Math.floor((Date.now() - P.SSP.freshMs + 1000) / 1000) * 1000;
  s.at = end - 6 * MIN; s.until = s.at + 20 * MIN; c = s.trig * 1.0005;
  x.bars = [bar(end - 3 * MIN, s.e0 * 0.9995, s.e0), bar(end - 2 * MIN, s.trig * 0.9995, c), bar(end - MIN, s.trig * 0.9998, c)];
  assert.ok(P.sspHold(x.bars, { at: s.at, trig: s.trig, stop: x.p.stop, e0: s.e0, d: s.d, until: s.until }).t === end, '확인 봉 끝');
  x.e.codeIn = 'KRW-BBB'; x.e.codeDone = async () => { await new Promise(r => setTimeout(r, 2500)); x.e.codeIn = null; return true; };
  await x.e.sspWatch(x.p, c);
  assert.equal(x.buys.length, 1, '오래된 확인으로 삼'); assert.equal(x.p.ssp.st, 'wait');
  // 기다림이 짧으면 (확인 새것) 그대로 삼
  x = await bought(); c = dipNow(x); x.e.codeIn = 'KRW-BBB'; x.e.codeDone = async () => { x.e.codeIn = null; return true; };
  await x.e.sspWatch(x.p, c); assert.equal(x.buys.length, 2); assert.equal(x.p.ssp.st, 'done');
});

test('🔧 고침 2: 그림자 · 낮아진 평균의 새 목표에 닿으면 늘 그 값에 다 팖 (한 번에가 그 뒤 떨어져 손절해도)', () => {
  const MINs = 60e3, at0 = Date.UTC(2026, 0, 5, 1, 0, 30), b0 = Date.UTC(2026, 0, 5, 1, 1, 0);
  const bb = (i, h, l, c) => ({ t: kstOf(b0 + i * MINs), open: c, high: h, low: l, close: c });
  const sp = { v: 1, live: 0, lane: 'fast', S: 100000, k1: 100000, rest: 0, d: 0.5, e0: 1000, trig: 995, sp: 1.5, tp: 1, at: at0, until: at0 + 20 * MINs, st: 'shadow' };
  const rt = 0.18, slip = 0.05, fee2 = rt - 2 * slip;
  const bars = [bb(0, 1000, 994, 994.5), bb(1, 995, 994.2, 994.6), bb(2, 1002, 995, 1001), bb(3, 1008, 1000, 1004), bb(4, 1004, 990, 990)];
  const pct = (990 * (1 - slip / 100) / 1000 - 1) * 100 - fee2;
  const r = P.sspScore({ ssp: sp, pct, pnl: pct * 1000, entry: 1000, stop: 985, rt, slip, bars, exitAt: b0 + 5 * MINs });
  const qf = 994.6 * (1 + slip / 100), avg = 2 / (1 / 1000 + 1 / qf), T = avg * 1.01, leg = p => (T * (1 - slip / 100) / p - 1) * 100 - fee2;
  assert.ok(T < 1008 && T < 1010, '새 목표 < 1008 < 한 번에 목표');
  assert.equal(r.nl, 2); assert.ok(Math.abs(r.split - (0.5 * leg(1000) + 0.5 * leg(qf))) < 2e-3, JSON.stringify(r)); assert.ok(r.split > 0.5 && r.one < -1, '새 목표에 판 나눠서가 + · 한 번에는 −');
  // 새 목표에 안 닿음 → 한 번에와 같은 판 값
  const bars2 = [bb(0, 1000, 994, 994.5), bb(1, 995, 994.2, 994.6), bb(2, 1002, 995, 1001), bb(3, 1005, 990, 990)];
  const r2 = P.sspScore({ ssp: sp, pct, pnl: 0, entry: 1000, stop: 985, rt, slip, bars: bars2, exitAt: b0 + 4 * MINs });
  const X = 990 * (1 - slip / 100), leg2 = p => (X / p - 1) * 100 - fee2;
  assert.ok(Math.abs(r2.split - (0.5 * leg2(1000) + 0.5 * leg2(qf))) < 2e-3, JSON.stringify(r2));
});

test('🔧 고침 2: ✂ 증명 점검은 10분마다 (5초마다 전체 기록을 다시 읽지 않음)', async () => {
  const x = await engine(); const t = Date.now();
  assert.ok(x.e.sspProofNow(t) != null, '처음은 봄');
  assert.equal(x.e.sspProofNow(t + 5000), null, '5초 뒤 안 봄');
  assert.equal(x.e.sspProofNow(t + 9 * MIN), null);
  assert.ok(x.e.sspProofNow(t + 10 * MIN) != null, '10분 뒤 봄');
});

test('🔧 고침 2: 🔥·⚡ 선행·🟢·⏳·🔁 코드 길 말도 실제로 사는 금액 (✂ 계획이 말보다 먼저)', () => {
  const src = read('app/js/codebuy.js'), i = src.indexOf("sspPlanBuy?.({ lane: o.via || 'code'"), j = src.indexOf('if (o.text) this.ui?.say?.'), k = src.indexOf("${head} ${name}: 회의 없이");
  assert.ok(i > 0 && j > i && k > i, '✂ 계획 → 말');
  assert.match(src, /const amt = \(ssp\?\.live \? ssp\.k1 : sz\.krw\)\.toLocaleString\(\)/);
  assert.doesNotMatch(src.slice(j, k + 200), /sz\.krw\.toLocaleString\(\)/, '말에 처음 금액 없음');
});

test('🔧 고침 2: 20분 끝 말 · 안 눌림 / 눌렸지만 안 버팀 / 호가 얇음 / 📵 못 봄', async () => {
  const end = async prep => { const x = await bought(); prep(x); x.said.length = 0; await x.e.sspWatch(x.p, x.p.ssp.e0 * 1.004, x.p.ssp.until + 1); assert.equal(x.p.ssp.st, 'time'); return x.said.join('\n'); };
  assert.match(await end(x => { x.p.ssp.seen = x.p.ssp.until - 5000; }), /✂ 에이 안 눌려서 반만 들고 가요/);
  // 눌렸지만 안 버팀: 값이 자리 아래로 (봉은 아직 안 버팀)
  assert.match(await end(x => { const s = x.p.ssp; x.bars = []; x.e.sspWatch(x.p, s.trig * 0.9999); s.seen = s.until - 5000; }), /✂ 에이 눌렸지만 안 버텨서 반만 들고 가요/);
  assert.match(await end(x => { x.p.ssp.seen = x.p.ssp.until - 5000; x.p.ssp.thin = 1; }), /✂ 에이 호가가 얇아 반만 들고 가요/);
  // 📵 꺼져 못 본 채 20분 지남 (그 사이 눌렸는지 모름)
  assert.match(await end(x => { x.p.ssp.seen = x.p.ssp.at + 3 * MIN; }), /✂ 에이 20분 동안 다 못 봐서\(📵\) 반만 들고 가요/);
  // 호가 무너짐을 본 적 있음 → 얇아
  const x = await bought(); const px = dipNow(x); x.ob = [{ orderbook_units: [{ bid_price: 999, bid_size: 10, ask_price: 1000, ask_size: 1e4 }] }]; await x.e.sspWatch(x.p, px);
  assert.equal(x.p.ssp.thin, 1); assert.equal(x.p.ssp.touch, 1);
});

// ── ⑨ v226.26 고침 3 ──────────────────────────────────────────────────────
test('🔧 고침 3: 기다리는 사이 자동 매수가 꺼지면 (⚡ → 스윙) 나머지 반 안 삼 · 끝 = auto', async () => {
  let x = await bought(); let c = dipNow(x);
  x.e.cfg.style = 'swing'; assert.equal(x.e.scalpAuto, false); assert.ok(!x.e.autoOn);
  await x.e.sspWatch(x.p, c); assert.equal(x.buys.length, 1, '자동 매수 꺼졌는데 삼'); assert.equal(x.p.ssp.st, 'auto');
  assert.ok(x.said.some(t => /✂ 에이 나머지 반 안 삼: 자동 매수가 꺼짐/.test(t)), x.said.join('\n'));
  // sspAddNow 를 바로 불러도 (감시를 지난 뒤 꺼짐)
  x = await bought(); c = dipNow(x); x.e.cfg.style = 'swing';
  assert.equal(await x.e.sspAddNow(x.p), null); assert.equal(x.buys.length, 1); assert.equal(x.p.ssp.st, 'auto');
  // 다른 길 주문을 기다리는 사이 꺼짐 → 주문 직전에 막힘
  x = await bought(); c = dipNow(x); x.e.codeIn = 'KRW-BBB'; x.e.codeDone = async () => { x.e.cfg.style = 'swing'; x.e.codeIn = null; return true; };
  await x.e.sspWatch(x.p, c); assert.equal(x.buys.length, 1); assert.notEqual(x.p.ssp.st, 'done'); assert.equal(x.p.adding, undefined);
  // 스캘핑 그대로면 삼 (회귀)
  x = await bought(); c = dipNow(x); await x.e.sspWatch(x.p, c); assert.equal(x.buys.length, 2); assert.equal(x.p.ssp.st, 'done');
});

test('🔧 고침 3: ⚙ 켬(on)이면 증명 열림·닫힘을 소리 내 말하지 않고 기록만 (실제 매수는 그대로 나눠 삼) · auto 는 말함', () => {
  const run = mode => {
    mem.clear(); F.setFamK(null);
    S.save(P.SSP_KEY, { pv: 1, g: { open: true, at: 1, from: '2026-10-01', k: 24, seen: '2026-10-30' } }); S.save(P.SSP_LOG, rows(14, () => -0.05));
    const say = [], log = [], fake = { cfg: { scalpSplit: mode }, ui: { say: (a, t) => say.push(t) }, log: t => log.push(t), sspPendNow: P.methods.sspPendNow };
    const r = P.methods.sspProofNow.call(fake, T0 + 14 * DAY);
    assert.equal(r.changes[0].kind, 'close'); return { say, log };
  };
  const on = run('on');
  assert.equal(on.say.length, 0, on.say.join('\n')); assert.match(on.log.join('\n'), /✂ 스캘핑 나눠 사기 끔.*⚙ 켬이라 실제 매수는 그대로 반씩 나눠 사요/);
  assert.equal(P.sspLiveOf({ scalpSplit: 'on' }), true);
  const au = run('auto'); assert.equal(au.say.length, 1); assert.match(au.say[0], /✂ 스캘핑 나눠 사기 끔/); assert.equal(au.log.length, 0);
});

test('🔧 고침 3: 실전 나머지까지 산 줄의 한 번에 = 그림자와 같은 규칙 (같은 값 길 → 같은 차이) · 손절 · 못 덮으면 모름', () => {
  const MINs = 60e3, at0 = Date.UTC(2026, 0, 5, 1, 0, 30), b0 = Date.UTC(2026, 0, 5, 1, 1, 0);
  const bb = (i, h, l, c) => ({ t: kstOf(b0 + i * MINs), open: c, high: h, low: l, close: c });
  const rt = 0.18, slip = 0.05, fee2 = rt - 2 * slip, e0 = 1000, O = 1010, stop = 985;
  const sp = { v: 1, live: 0, lane: 'fast', S: 100000, k1: 100000, rest: 0, d: 0.5, e0, trig: 995, sp: 1.5, tp: 1, at: at0, until: at0 + 20 * MINs, st: 'shadow' };
  const fill = (from, n, h = 1009, l = 1003) => Array.from({ length: n }, (_, k) => bb(from + k, h, l, 1006));
  // 눌림·버팀(1분 저점↑) → 낮아진 새 목표(≈1007.3) → 한 번에 목표 1010 까지 오름
  const path = [bb(0, 1000, 994, 994.5), bb(1, 995, 994.2, 994.6), bb(2, 1002, 995, 1001), bb(3, 1008, 1000, 1004), bb(4, 1011, 1003, 1010), ...fill(5, 40)];
  const oneReal = (O * (1 - slip / 100) / e0 - 1) * 100 - fee2;
  const sh = P.sspScore({ ssp: sp, pct: oneReal, pnl: oneReal * 1000, entry: e0, stop, rt, slip, bars: path.slice(0, 5), exitAt: b0 + 5 * MINs });
  assert.equal(sh.nl, 2); assert.ok(near(sh.one, oneReal, 1e-3));
  // 같은 길을 실전으로: 나눠서가 실제 (새 목표 1007.x 에 3번 봉에서 판) · 한 번에는 판 뒤 30분 더 본 1분봉으로
  const lv = { ...sp, live: 1, st: 'done', k1: 50000, rest: 50000, q: 994.6, at2: b0 + 2 * MINs };
  const exitAt = b0 + 4 * MINs, old = P.sspScore({ ssp: lv, pct: sh.split, pnl: sh.split * 1000, entry: 2 / (1 / e0 + 1 / 994.6), rt });
  const one = P.sspOneAfter(path, { from: lv.at2, at: exitAt, e0, O, stop, slip, fee2, one: old.one });
  assert.ok(near(one, sh.one, 2e-3), `${one} vs ${sh.one}`);
  assert.ok(near(sh.split - one, sh.split - sh.one, 2e-3), '그림자와 같은 차이');
  assert.ok(old.one < one, '예전 방식(새 목표 값에 판 것으로 셈)은 한 번에를 낮게 → 나눠서 쪽으로 기움');
  // 판 뒤 손절선까지 떨어짐 → 한 번에도 손절선
  const down = [...path.slice(0, 4), bb(4, 1004, 984, 986), ...fill(5, 40, 990, 980)];
  assert.ok(near(P.sspOneAfter(down, { from: lv.at2, at: exitAt, e0, O, stop, slip, fee2, one: old.one }), (stop * (1 - slip / 100) / e0 - 1) * 100 - fee2, 1e-3));
  // 둘 다 안 닿음 → 같은 판 값 (예전 값)
  assert.equal(P.sspOneAfter([...path.slice(0, 4), ...fill(4, 41)], { from: lv.at2, at: exitAt, e0, O, stop, slip, fee2, one: old.one }), old.one);
  // 봉이 판 뒤 30분을 못 덮음 → 모름
  assert.equal(P.sspOneAfter(path.slice(0, 10), { from: lv.at2, at: exitAt, e0, O, stop, slip, fee2, one: old.one }), null);
});

test('🔧 고침 3: 실전 나머지까지 산 보유 끝 → 기다리는 줄 (증명에 안 섞임) → 30분 뒤 1분봉으로 채움 · 못 받으면 다음에 · 오래되면 같은 판 값', async () => {
  const x = await bought(), { e, p } = x; let c = dipNow(x);
  await e.sspWatch(p, c); assert.equal(p.ssp.st, 'done');
  const s = p.ssp, now = Date.now(), T = Math.floor(now / MIN) * MIN, exitAt = T - 40 * MIN, O = s.e0 * (1 + s.tp / 100), st0 = p.initStop || p.stop;
  s.at = exitAt - 10 * MIN; s.at2 = exitAt - 5 * MIN;
  p.closedWhy = 'target'; // 🔧 고침 4: 되짚기는 나눠서의 낮아진 목표에 판 경우만
  assert.equal(e.sspClose(p, { pnl: 400, pct: 0.4, px: p.target }, exitAt), true);
  let lg = P.sspLog(); assert.equal(lg.length, 1); assert.ok(lg[0].pend, '기다리는 줄'); assert.equal(lg[0].one, undefined); assert.equal(lg[0].live, 1);
  assert.equal(P.sspDays(lg, now + 3 * DAY).length, 0, '채우기 전엔 증명에 안 들어감'); assert.equal(P.sspStats(lg).n, 0);
  assert.equal(e.sspPendNow(exitAt + 20 * MIN), null, '30분 전엔 안 봄');
  // 1분봉: 판 뒤 10분에 한 번에 목표 닿음
  x.bars = []; for (let t = s.at2 - MIN; t < T; t += MIN) x.bars.push(bar(t, Math.max(st0 + 1, s.e0 * 0.999), s.e0, t === exitAt + 10 * MIN ? O * 1.001 : s.e0 * 1.001));
  x.e.api.candles = async () => { throw new Error('끊김'); };
  await e.sspPendNow(now); assert.ok(P.sspLog()[0].pend, '못 받으면 다음에');
  x.e.api.candles = async (m, u) => x.bars.map(b => ({ candle_date_time_kst: b.t, opening_price: b.open, high_price: b.high, low_price: b.low, trade_price: b.close, candle_acc_trade_volume: 1, candle_acc_trade_price: 1 }));
  await e.sspPendNow(now);
  lg = P.sspLog(); assert.equal(lg[0].pend, undefined); const slip = +e.cfg.slippagePct;
  assert.ok(near(lg[0].one, (O * (1 - slip / 100) / s.e0 - 1) * 100 - (2 * (+e.cfg.feePct)), 2e-3), JSON.stringify(lg[0]));
  assert.equal(P.sspDays(lg, now + 3 * DAY).length, 1); assert.equal(P.sspStats(lg).n, 1);
  // 200분 넘게 지남 → 되짚지 못함 (fb) · 🔧 고침 4: 같은 판 값으로 채우지 않고 증명에서 뺌
  P.sspAdd({ v: 1, at: now - 300 * MIN, m: 'KRW-OLD', lane: 'fast', split: 0.2, nl: 2, live: 1, pend: { from: now - 305 * MIN, e0: 1000, O: 1010, stop: 990, slip: 0.05, fee2: 0.08, one: 0.11 } });
  await e.sspPendNow(now); const o = P.sspLog().find(r => r.m === 'KRW-OLD'); assert.equal(o.one, undefined); assert.equal(o.fb, 1); assert.equal(o.pend, undefined);
  assert.equal(P.sspDays(P.sspLog(), now + 3 * DAY).reduce((n, d) => n + d.xs.length, 0), 1, 'fb 줄은 증명에 안 섞임'); assert.equal(P.sspStats(P.sspLog()).n, 1);
  // 반만 산 실전 (나머지 안 삼) 은 바로 씀 (목표가 같아 되짚을 것 없음)
  const y = await bought(); y.p.ssp.st = 'time'; assert.equal(y.e.sspClose(y.p, { pnl: 100, pct: 0.2 }), true); assert.equal(P.sspLog()[0].pend, undefined); assert.ok(fin2(P.sspLog()[0].one));
});
const fin2 = Number.isFinite;

// ── ⑩ v226.26 고침 4 ──────────────────────────────────────────────────────
test('🔧 고침 4: 기다린 사이 매도 회의가 절반을 팖 (halfDone·partialDone) → 나머지 반 안 삼 · 끝 = exit', async () => {
  for (const k of ['halfDone', 'partialDone']) {
    const x = await bought(); const c = dipNow(x);
    x.e.codeIn = 'KRW-BBB'; x.e.codeDone = async () => { x.p[k] = true; x.e.codeIn = null; return true; };
    await x.e.sspWatch(x.p, c);
    assert.equal(x.buys.length, 1, `${k}: 판 뒤 삼`); assert.equal(x.p.ssp.st, 'exit', k); assert.equal(x.p.adding, undefined);
  }
  // 이미 반을 팔았으면 sspAddNow 를 바로 불러도 안 삼
  const y = await bought(); dipNow(y); y.p.halfDone = true;
  assert.equal(await y.e.sspAddNow(y.p), null); assert.equal(y.buys.length, 1); assert.equal(y.p.ssp.st, 'exit');
});

test('🔧 고침 4: 되짚지 못한 줄(fb)은 증명·카드에 안 섞임 (예전 줄 포함)', () => {
  const now = Date.now(), at = now - 5 * DAY;
  const log = [{ v: 1, at, m: 'KRW-A', one: 0.1, split: 0.2, nl: 2 }, { v: 1, at, m: 'KRW-B', one: 0.596, split: 0.87, nl: 2, live: 1, fb: 1 }, { v: 1, at, m: 'KRW-C', split: 0.5, nl: 2, live: 1, fb: 1 }];
  assert.equal(P.sspDays(log, now)[0].xs.length, 1); assert.equal(P.sspStats(log).n, 1);
  assert.equal(P.sspRowOk(log[1]), false); assert.equal(P.sspRowOk(log[0]), true);
});

test('🔧 고침 4: 실전 나눠 산 보유가 시간·손절 등 다른 이유로 끝 → 한 번에도 같은 판 값 (30분 되짚기 없음) · 낮아진 목표에 판 경우만 되짚음', async () => {
  const mk = async () => { const x = await bought(); const c = dipNow(x); await x.e.sspWatch(x.p, c); assert.equal(x.p.ssp.st, 'done'); return x; };
  // ⏱ 스캘핑 시간 끝 · 첫 값에 팖 · 값은 낮아진 목표에 안 닿음 → 바로 씀 (같은 판 값)
  let x = await mk(); const s = x.p.ssp; x.p.closedWhy = 'scalptime'; x.p.maxPx = s.e0;
  assert.equal(x.e.sspClose(x.p, { pnl: 1, pct: 0.01, px: s.e0 }), true);
  let r = P.sspLog()[0]; assert.equal(r.pend, undefined); assert.ok(fin2(r.one));
  const rt = 2 * (+x.e.cfg.feePct + +x.e.cfg.slippagePct);
  assert.ok(near(r.one, (x.p.entry * (1 + (0.01 + rt) / 100) / s.e0 - 1) * 100 - rt, 2e-3), JSON.stringify(r)); // 같은 판 값의 한 번에 (되짚기 없음)
  // 🛑 손절 → 같은 판 값
  x = await mk(); x.p.closedWhy = 'stop'; x.p.maxPx = x.p.ssp.e0;
  assert.equal(x.e.sspClose(x.p, { pnl: -500, pct: -0.6, px: x.p.stop }), true); assert.equal(P.sspLog()[0].pend, undefined);
  // 🎯 낮아진 목표에 닿아 회의로 팖 (meetsell) → 되짚음
  x = await mk(); x.p.closedWhy = 'meetsell'; x.p.maxPx = x.p.target * 1.0001;
  assert.equal(x.e.sspClose(x.p, { pnl: 400, pct: 0.4, px: x.p.target }), true); assert.ok(P.sspLog()[0].pend);
  // 판 값이 한 번에 목표 이상 → 되짚을 것 없음
  x = await mk(); const O = x.p.ssp.e0 * (1 + x.p.ssp.tp / 100); x.p.closedWhy = 'target'; x.p.maxPx = O * 1.001;
  assert.equal(x.e.sspClose(x.p, { pnl: 900, pct: 0.9, px: O * 1.001 }), true); assert.equal(P.sspLog()[0].pend, undefined);
});

test('🔧 고침 4: 첫 버팀 신호를 놓쳐도 (📵) 20분 안 새 버팀이면 삼 · 놓친 채 끝나면 "버틸 때를 놓쳐서" · 그림자는 첫 신호', async () => {
  const x = await bought(), s = x.p.ssp, T = Math.floor(Date.now() / MIN) * MIN;
  s.at = T - 12 * MIN; s.until = s.at + 20 * MIN; const c = s.trig * 1.0005;
  // 첫 버팀: T−9분 끝 (오래됨) · 다시 눌렸다 새 버팀: 지금 막 닫힌 봉
  // 🔧 고침 5: 첫 봉 종가는 자리 아래 (지금 분이 5의 배수면 그 봉이 '5분봉 마감' 으로 먼저 잡혀 시계 따라 깨지던 시험)
  x.bars = [bar(T - 11 * MIN, s.trig * 0.9995, s.trig * 0.9999), bar(T - 10 * MIN, s.trig * 0.9998, c), bar(T - 9 * MIN, s.e0 * 0.9999, s.e0 * 0.9999), bar(T - 3 * MIN, s.trig * 0.9994, c), bar(T - 2 * MIN, s.trig * 0.9993, c), bar(T - MIN, s.trig * 0.9996, c)];
  const o = { at: s.at, trig: s.trig, stop: x.p.stop, e0: s.e0, d: s.d, until: s.until };
  assert.equal(P.sspHold(x.bars, o).t, T - 9 * MIN, '그림자 = 첫 신호'); assert.equal(P.sspHold(x.bars, { ...o, last: true }).t, T, '실전 = 가장 늦은 신호');
  x.e.prices['KRW-AAA'] = c; (x.e.pxAt ||= {})['KRW-AAA'] = { src: 'ws', at: Date.now() }; await x.e.sspWatch(x.p, c);
  assert.equal(x.buys.length, 2, x.said.join('\n')); assert.equal(x.p.ssp.st, 'done');
  // 늦은 신호 뒤 손절선 닿음 → 끝 (stop)
  assert.ok(P.sspHold([...x.bars, bar(T, x.p.stop * 0.999, c)], { ...o, until: T + 2 * MIN, last: true }).stop);
  // 버팀을 놓친 채 20분 끝 → 말
  const y = await bought(), s2 = y.p.ssp; s2.at = T - 12 * MIN; s2.until = s2.at + 20 * MIN;
  y.bars = [bar(T - 11 * MIN, s2.trig * 0.9995, s2.trig * 1.0005), bar(T - 10 * MIN, s2.trig * 0.9998, s2.trig * 1.0005)];
  await y.e.sspWatch(y.p, s2.trig * 1.0005); assert.equal(y.buys.length, 1); assert.equal(s2.held, 1);
  s2.seen = s2.until - 5000; y.said.length = 0; await y.e.sspWatch(y.p, s2.e0 * 1.004, s2.until + 1);
  assert.match(y.said.join('\n'), /✂ 에이 버틸 때를 놓쳐서 반만 들고 가요/);
});

// ── ⑪ v226.26 고침 5 ──────────────────────────────────────────────────────
test('🔧 고침 5: 산 뒤 손절선이 올라감 (🧱 벽) → 자리 d 가 지금 손절 폭 × 0.6 넘으면 나머지 반 안 삼 · 끝 = be · 말함', async () => {
  // 손절 −0.70% → −0.40% (d 0.3 / 0.4 = 0.75 ≥ 0.6)
  const x = await bought(), s = x.p.ssp; assert.equal(s.d, 0.3);
  x.p.stop = s.e0 * (1 - 0.4 / 100); const c = dipNow(x);
  await x.e.sspWatch(x.p, c);
  assert.equal(x.buys.length, 1, x.said.join('\n')); assert.equal(s.st, 'be'); assert.equal(x.p.stop, s.e0 * (1 - 0.4 / 100), '손절선 그대로');
  assert.match(x.said.join('\n'), /✂ 에이 손절선이 올라가 반만 들고 가요/);
  // 아직 0.6 안 (−0.55% → 0.3 / 0.55 = 0.545) → 삼
  const y = await bought(); y.p.stop = y.p.ssp.e0 * (1 - 0.55 / 100); const c2 = dipNow(y);
  await y.e.sspWatch(y.p, c2); assert.equal(y.buys.length, 2, y.said.join('\n')); assert.equal(y.p.ssp.st, 'done');
  // 다른 길 주문을 기다린 사이 손절선이 올라감 → 주문 직전 다시 봄 → 안 삼
  const z = await bought(); const c3 = dipNow(z);
  z.e.codeIn = 'KRW-BBB'; z.e.codeDone = async () => { z.p.stop = z.p.ssp.e0 * (1 - 0.4 / 100); z.e.codeIn = null; return true; };
  await z.e.sspWatch(z.p, c3); assert.equal(z.buys.length, 1); assert.equal(z.p.ssp.st, 'be'); assert.equal(z.p.adding, undefined);
  // sspAddNow 를 바로 불러도 지금 손절선으로 봄
  const w = await bought(); dipNow(w); w.p.stop = w.p.ssp.e0 * (1 - 0.45 / 100);
  assert.equal(await w.e.sspAddNow(w.p), null); assert.equal(w.buys.length, 1); assert.equal(w.p.ssp.st, 'be');
});

test('🔧 고침 5: 지금 값이 손절선 바로 위 (d × 0.4 % 안) → 이번엔 안 삼 · 대기 그대로', async () => {
  const x = await bought(), s = x.p.ssp; dipNow(x);
  const px = x.p.stop * (1 + s.d * 0.3 / 100); x.e.prices['KRW-AAA'] = px; x.e.pxFresh = () => px;
  await x.e.sspAddNow(x.p);
  assert.equal(x.buys.length, 1); assert.equal(s.st, 'wait');
});

test('🔧 고침 5: 오르면 (본전 손절선 = trail) 반만 · 끝 = be (파는 중 아님) · 지훈이 "올라서" 말함 · 틱 길은 trail 을 매도로 안 봄', async () => {
  const x = await bought(), s = x.p.ssp; s.seen = Date.now();
  x.p.maxPx = s.e0 * 1.005; x.p.stop = s.e0 * 1.0018; // 🛟 본전으로 올림
  await x.e.sspWatch(x.p, s.e0 * 1.005);
  assert.equal(s.st, 'be'); assert.equal(x.buys.length, 1);
  assert.match(x.said.join('\n'), /✂ 에이 올라서 반만 들고 가요 \(나머지 [\d,]+원은 안 삼\)/);
  const src = read('app/js/engine.js');
  assert.match(src, /if \(why && why !== 'trail'\) this\.sspEnd\?\.\(pos, 'exit', nowMs\); else this\.sspWatch/);
});

test('🔧 고침 5: 새 매수 멈춤·브레이커로 막힌 채 20분 끝 → "막혀서" (버틸 때를 놓쳐서 아님)', async () => {
  const x = await bought(), s = x.p.ssp; const c = dipNow(x);
  x.e.block = () => '⏸ 새 매수 멈춤 중';
  await x.e.sspWatch(x.p, c);
  assert.equal(x.buys.length, 1); assert.equal(s.blk, 1); assert.equal(s.held, 1); assert.equal(s.st, 'wait');
  s.seen = s.until - 5000; x.said.length = 0; await x.e.sspWatch(x.p, s.e0 * 1.001, s.until + 1);
  assert.match(x.said.join('\n'), /✂ 에이 막혀서\(새 매수 멈춤 등\) 반만 들고 가요/); assert.doesNotMatch(x.said.join('\n'), /놓쳐서/);
});

test('🔧 고침 5: 그림자 짝 — 한 번에가 먼저 일부를 팔면 (회의 절반·분할 익절) 그 뒤 눌림·버팀으로 나머지 반을 안 삼 (실전과 같음 · 앞일 안 봄)', async () => {
  const at = Date.parse('2026-12-20T03:00:30Z'), m0 = Math.ceil(at / MIN) * MIN, e0 = 1000;
  const sp = P.sspInit(P.sspPlan({ lane: 'meet', scalp: true, auto: true, krw: 100000, stopPct: 1, atrPct: 0.4 }), { avg: e0, cost: 100000 }, { live: false, tp: 1.2, at });
  const bars = [bar(m0, 999.8, 1000.5), bar(m0 + MIN, 1000.2, 1001), bar(m0 + 2 * MIN, 999, 999.5), bar(m0 + 3 * MIN, 996.8, 997.2), bar(m0 + 4 * MIN, 997.0, 997.6), bar(m0 + 5 * MIN, 997.3, 998.5)];
  for (let i = 6; i < 15; i++) bars.push(bar(m0 + i * MIN, 999, 1000));
  const fee = 0.04, slip = 0.05, rt = 2 * (fee + slip), pct = (1000.5 / e0 - 1) * 100 - 2 * fee;
  const base = { ssp: sp, pct, pnl: pct * 1000, entry: e0, stop: 990, rt, slip, bars, exitAt: m0 + 15 * MIN };
  assert.equal(P.sspScore(base).nl, 2, '일부 판 기록 없음 → 예전처럼 둘 다');
  const r = P.sspScore({ ...base, outAt: m0 + 2 * MIN });
  assert.equal(r.nl, 1); assert.ok(near(r.split, 0.5 * r.one, 1e-3), JSON.stringify(r));
  // 버팀이 판 때보다 먼저면 그대로 둘 다
  assert.equal(P.sspScore({ ...base, outAt: m0 + 10 * MIN }).nl, 2);
  // sspClose 가 pos.outs 첫 때를 넘김 (그림자)
  const x = await bought({ scalpSplit: 'auto' }), p = x.p; assert.equal(p.ssp.st, 'shadow');
  const T = Math.floor(Date.now() / MIN) * MIN; p.ssp.at = T - 15 * MIN + 30e3; p.ssp.until = p.ssp.at + 20 * MIN;
  const ps = p.ssp, b0 = Math.ceil(ps.at / MIN) * MIN;
  x.bars = [bar(b0, ps.e0 * 0.9998, ps.e0), bar(b0 + MIN, ps.e0 * 1.0003, ps.e0 * 1.0005), bar(b0 + 2 * MIN, ps.e0 * 0.9995, ps.e0 * 0.9996), bar(b0 + 3 * MIN, ps.trig * 0.9997, ps.trig * 1.0003), bar(b0 + 4 * MIN, ps.trig * 0.9999, ps.trig * 1.0004), bar(b0 + 5 * MIN, ps.trig * 1.0001, ps.trig * 1.0006)];
  for (let t = b0 + 6 * MIN; t < T; t += MIN) x.bars.push(bar(t, ps.e0 * 0.9995, ps.e0));
  S.save(P.SSP_LOG, []); await x.e.sspClose(p, { pnl: 10, pct: 0.01 }, T);
  assert.equal(P.sspLog().at(-1).nl, 2, '일부 판 기록 없음');
  p.outs = [[b0 + 2 * MIN, ps.e0 * 1.001, 1]]; S.save(P.SSP_LOG, []); await x.e.sspClose(p, { pnl: 10, pct: 0.01 }, T);
  const lr = P.sspLog().at(-1); assert.equal(P.sspLog().length, 1); assert.equal(lr.nl, 1, JSON.stringify(lr)); assert.ok(near(lr.split, 0.5 * lr.one, 1e-3));
});

// ── ⑫ v226.26 고침 6 ──────────────────────────────────────────────────────
test('🔧 고침 6: 주문 직전(orderNo) 다시 — broker.buy 를 기다린 사이 20분이 지나면 (📵·앱 멈춤) 안 삼 · 끝 = time', async () => {
  const x = await bought(), s = x.p.ssp, cost0 = x.p.cost; const c = dipNow(x);
  const now0 = Date.now, pre0 = x.e.broker.preBuy;
  x.e.broker.preBuy = async (...a) => { const r = pre0 ? await pre0(...a) : null; const j = s.until + 26 * MIN - now0(); Date.now = () => now0() + j; return r; };
  try { await x.e.sspWatch(x.p, c); } finally { Date.now = now0; x.e.broker.preBuy = pre0; }
  assert.equal(x.buys.length, 2, '주문 길까지는 감'); assert.equal(x.p.cost, cost0, '보내지 않음 (안 삼)'); assert.equal(s.st, 'time', x.said.join('\n'));
  assert.equal(x.e.st.positions.length, 1); assert.equal(x.p.adding, undefined);
});

test('🔧 고침 6: 주문 직전(orderNo) 다시 — 기다린 사이 값이 올라 띠를 벗어남 · 손절선 바로 위 · 값 모름 → 안 삼 · 대기 그대로', async () => {
  for (const k of ['up', 'gap', 'stale']) {
    const x = await bought(), s = x.p.ssp, cost0 = x.p.cost; const c = dipNow(x);
    const pre0 = x.e.broker.preBuy;
    x.e.broker.preBuy = async (...a) => {
      const r = pre0 ? await pre0(...a) : null;
      if (k === 'up') x.e.prices['KRW-AAA'] = s.e0 * 1.001;
      if (k === 'gap') x.e.prices['KRW-AAA'] = x.p.stop * (1 + s.d * 0.2 / 100);
      if (k === 'stale') x.e.pxAt['KRW-AAA'].at = Date.now() - 60e3;
      return r;
    };
    await x.e.sspWatch(x.p, c);
    assert.equal(x.buys.length, 2, k); assert.equal(x.p.cost, cost0, `${k}: 안 삼`); assert.equal(s.st, 'wait', `${k}: 다음에 다시 (20분 안)`);
  }
  // 순수: 20분 · 띠 · 손절선 틈
  const s = { until: 1e6, e0: 1000, d: 0.3 }, g = P.sspGuard(s);
  assert.equal(P.sspOrderNo(null, 0, 0, 0), '', '나머지 반 주문 아님 → 상관 없음');
  assert.equal(P.sspOrderNo(g, 997, 990, 1e6 - 1), '');
  assert.match(P.sspOrderNo(g, 997, 990, 1e6), /20분/); assert.match(P.sspOrderNo(g, 0, 990, 1), /모름/);
  assert.match(P.sspOrderNo(g, 998.6, 990, 1), /따라 안 삼/); assert.match(P.sspOrderNo(g, 990.5, 990, 1), /손절선/);
  // 다른 매수(plan.ssp 없음)는 그대로
  const y = await engine(); assert.equal(y.e.orderNo('KRW-AAA', {}), '');
});

test('🔧 고침 6: 그림자 = 실전 규칙 — 손절선 바로 위 버팀은 둘 다 안 삼 · 올라간 손절선(추적·벽)도 그림자가 기록해 둘 다 반만', async () => {
  // ① 손절선 틈: 같은 봉으로 실전은 안 삼 → 그림자도 반만
  const x = await bought(), s = x.p.ssp, T = Math.floor(Date.now() / MIN) * MIN, st = x.p.stop;
  s.at = T - 5 * MIN; s.until = s.at + 20 * MIN;
  x.bars = [bar(T - 3 * MIN, s.e0 * 0.9995, s.e0), bar(T - 2 * MIN, st * 1.0005, st * 1.001), bar(T - MIN, st * 1.0007, st * 1.001)];
  x.e.prices['KRW-AAA'] = st * 1.001; (x.e.pxAt ||= {})['KRW-AAA'] = { src: 'ws', at: Date.now() };
  await x.e.sspAddNow(x.p); assert.equal(x.buys.length, 1, '실전 안 삼'); assert.equal(s.st, 'wait');
  const sh = { ...s, live: 0, st: 'shadow', k1: s.S, rest: 0 }, base = { ssp: sh, pct: -0.5, pnl: -500, entry: s.e0, stop: st, rt: 0.18, slip: 0.05, bars: x.bars, exitAt: T };
  assert.equal(P.sspScore(base).nl, 1, '그림자도 안 삼');
  const ok = [bar(T - 3 * MIN, s.e0 * 0.9995, s.e0), bar(T - 2 * MIN, st * 1.0005, st * 1.002), bar(T - MIN, st * 1.0007, st * 1.002)];
  assert.equal(P.sspScore({ ...base, bars: ok }).nl, 2, '틈이 d × 0.4 % 넘으면 그림자도 삼');
  // ② 올라간 손절선: 자리 d 가 지금 손절 폭 × 0.6 이상 → 그 뒤 버팀은 안 셈 (실전 'be' 와 같음)
  const e0 = 1000, at = Date.parse('2026-12-20T03:00:30Z'), m0 = Math.ceil(at / MIN) * MIN;
  const sp = P.sspInit(P.sspPlan({ lane: 'meet', scalp: true, auto: true, krw: 100000, stopPct: 1, atrPct: 0.4 }), { avg: e0, cost: 100000 }, { live: false, tp: 1.2, at });
  const bs = [bar(m0, 999.5, 999.8), bar(m0 + MIN, 996.8, 997.2), bar(m0 + 2 * MIN, 996.9, 997.4)], b2 = { ssp: sp, pct: -0.3, pnl: -300, entry: e0, stop: 990, rt: 0.18, slip: 0.05, bars: bs, exitAt: m0 + 10 * MIN };
  assert.equal(P.sspScore(b2).nl, 2, '손절선 그대로 → 삼');
  assert.equal(P.sspScore({ ...b2, ssp: { ...sp, stops: [[m0 + 30e3, 995.5]] } }).nl, 1, '산 뒤 −0.45% 로 올라감 (0.3 ≥ 0.6 × 0.45) → 반만');
  assert.equal(P.sspScore({ ...b2, ssp: { ...sp, stops: [[m0 + 5 * MIN, 995.5]] } }).nl, 2, '버틴 뒤에 올라감 → 그대로 삼');
  assert.equal(P.sspHold(bs, { at, trig: sp.trig, stop: 990, e0, d: sp.d, stops: [[m0 + 30e3, 995.5]] }).be, m0 + MIN);
  assert.ok(P.sspHold(bs, { at, trig: sp.trig, stop: 990, e0, d: sp.d, stops: [[m0 + MIN + 30e3, 996.9]] }).stop, '올라간 손절선에 닿음 → 손절');
  // ③ 엔진: 그림자 보유의 손절선이 20분 안에 오르면 기록 (매매와 무관) · 20분 뒤·실전은 기록 안 함
  const y = await bought({ scalpSplit: 'auto' }), p = y.p, ps = p.ssp; assert.equal(ps.st, 'shadow');
  y.e.sspShadow(p); assert.equal(ps.stops, undefined, '안 올라감 → 기록 없음');
  p.stop = p.initStop * 1.002; y.e.sspShadow(p, ps.at + MIN); y.e.sspShadow(p, ps.at + 2 * MIN); assert.equal(ps.stops.length, 1);
  p.stop *= 1.001; y.e.sspShadow(p, ps.until + 1); assert.equal(ps.stops.length, 1, '20분 뒤엔 안 셈');
  const z = await bought(); z.p.stop *= 1.001; z.e.sspShadow(z.p); assert.equal(z.p.ssp.stops, undefined, '실전은 sspWatch 가 봄');
  const src = read('app/js/engine.js');
  assert.match(src, /else if \(pos\.ssp\) this\.sspShadow\?\.\(pos\)/); assert.match(src, /if \(pos\.ssp && !pos\.ssp\.live\) this\.sspShadow\?\.\(pos, nowMs\)/);
});
