// 🎯 v228.121 유진 시간 손절 줄이기 (18:41~20:18 기술 길 18번 3승 15패 · 15패 중 11번이 '시간 손절' −0.03~−0.57%)
//  ① 목표 가깝게 + 시간 익절 · ② 코인 맞춤 목표 · ④ 시간 끝 → 본전 지정가 · ⑤ 확인 매수 · 항목마다 자동 되돌리기
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const X = await import('../../app/js/tktime.js');
const XR = await import('../../app/js/tktimerun.js');
const TL = await import('../../app/js/techlanes.js');
const TR = await import('../../app/js/techrun.js');
const R = await import('../../app/js/risk.js');
const J = await import('../../app/js/journal.js');
const { Engine, EXIT_LABEL } = await import('../../app/js/engine.js');
const { deskCols } = await import('../../app/js/desktech.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const { TT } = X;
const T0 = Date.parse('2026-12-20T00:00:00Z');
const raw = bars => bars.map((b, i) => ({ t: T0 + i * 60e3, open: b.o, high: b.h, low: b.l, close: b.c, value: b.v ?? 1e6 }));
const cols = bars => deskCols(raw(bars), 1);
const bar = (o, h, l, c) => ({ o, h, l, c });
const flatN = (n, px = 1000, w = 0.001) => Array.from({ length: n }, () => bar(px, px * (1 + w), px * (1 - w), px));

test('① 목표 가깝게: 묶음 상한 (되돌림·지지·호가 0.5 · 추세·돌파 0.7 · 다른 시장 0.6) · 손절 × 1 · 비용 + 0.25% · 호가 3칸 바닥', () => {
  const t = o => X.ttTarget({ f1: 1, f2: 0, rt: 0.18, tg0: 1.3, ...o });
  assert.equal(t({ fam: 'dip', sl: 0.5 }), 0.5); assert.equal(t({ fam: 'sup', sl: 0.5 }), 0.5); assert.equal(t({ fam: 'book', sl: 0.5 }), 0.5);
  assert.equal(t({ fam: 'trend', sl: 0.6 }), 0.7); assert.equal(t({ fam: 'brk', sl: 0.6 }), 0.7); assert.equal(t({ fam: 'mkt', sl: 0.5 }), 0.6);
  assert.equal(t({ fam: 'dip', sl: 0.8 }), 0.8, '손절 × 1 바닥 (손절은 그대로)');
  assert.equal(t({ fam: 'dip', sl: 0.3, rt: 0.3 }), 0.55, '왕복 비용 + 0.25%');
  assert.equal(t({ fam: 'dip', sl: 0.3 }), 0.5); assert.ok(t({ fam: 'dip', sl: 0.3 }) >= 0.18 + 0.25);
  assert.equal(t({ fam: 'dip', sl: 0.5, px: 1000, seen: 2 }), 0.6, '호가 3칸 (한 칸 0.2%)');
  assert.equal(X.ttTarget({ fam: 'dip', sl: 0.5, tg0: 1.0, f1: 0, f2: 0 }), 1.0, '둘 다 끄면 예전 목표 그대로');
  // 예전 '손절 × 2' 바닥은 안 씀 (R:R ≥ 1)
  assert.ok(t({ fam: 'trend', sl: 0.6 }) < 2 * 0.6);
});

test('② 코인 맞춤 목표: min(상한, max(0.5%, 움직임 × 0.8)) · 움직임 × 0.8 > 1.0% 일 때만 1.0% · 움직임은 15분 (고가−저가)÷종가 가운데값', () => {
  const t = (fam, mv, o = {}) => X.ttTarget({ fam, sl: 0.5, tg0: 1.3, rt: 0.18, f1: 1, f2: 1, mv, ...o });
  assert.equal(t('trend', 0.5), 0.5, '조용한 코인: 0.4 → 바닥 0.5');
  assert.equal(t('trend', 0.8), 0.64); assert.equal(t('trend', 1.0), 0.7, '상한');
  assert.equal(t('trend', 1.5), 1, '× 0.8 = 1.2 > 1.0 → 1.0 까지만'); assert.equal(t('dip', 2), 1);
  assert.equal(t('dip', 1.2), 0.5, '되돌림 상한 0.5 (× 0.8 = 0.96 ≤ 1.0)');
  assert.equal(t('trend', null), 0.7, '모르면 ① 상한');
  assert.equal(t('trend', 1.0, { f1: 0 }), 0.8, '① 꺼짐: 예전 목표가 상한');
  // 움직임: 15분 창 (고가−저가) ÷ 종가 (봉마다 ±0.1% · 창 안 0.2% 폭)
  const S = cols(flatN(60)); assert.equal(X.ttMove(S), 0.2);
  const S2 = cols([...flatN(40), ...Array.from({ length: 20 }, (_, i) => bar(1000 + i * 2, 1000 + i * 2 + 1, 1000 + i * 2 - 1, 1000 + i * 2))]);
  assert.ok(X.ttMove(S2) > 0.2, String(X.ttMove(S2)));
  assert.equal(X.ttMove(cols(flatN(12))), null, '봉 모자람');
  // 계획: 실전 계획 (tkPlanOf) 이 ①② 로 바뀌고 예전 목표를 기억 (짝 채점)
  mem.clear(); TR.tkReset();
  const pl = XR.ttPlanFor({ tg: 1.3, sl: 0.6, mm: 45 }, 'trend', 1000, 0, S, { fee: 0.04, slip: 0.05 }, T0);
  assert.equal(pl.tg, 0.6, '조용한 코인 → 손절 × 1 바닥'); assert.equal(pl.tt.tg0, 1.3); assert.equal(pl.tt.mv, 0.2); assert.equal(pl.sl, 0.6); assert.equal(pl.mm, 45);
});

// ── 진짜 Engine · tplimit · 가짜 빗썸 ────────────────────────────────────
const M = 'KRW-XRP';
function fakeApi(o = {}) {
  const calls = [], ords = {}; let n = 0;
  const api = {
    calls, ords, free: o.free ?? 30,
    sellLimit: async (m, px, q) => { calls.push(['lim', m, px, q]); const u = `L${++n}`; ords[u] = { uuid: u, state: 'wait', side: 'ask', price: String(px), volume: String(q), executed_volume: '0', trades: [] }; return { uuid: u }; },
    cancel: async u => { calls.push(['cancel', u]); const x = ords[u]; if (x && x.state === 'wait') { x.state = 'cancel'; if (o.onCancel) o.onCancel(x); } },
    order: async u => { calls.push(['order', u]); const x = ords[u]; if (!x) throw new Error('없음'); return { ...x }; },
    orders: async ({ state }) => { calls.push(['orders', state]); return []; },
    accounts: async () => [{ currency: 'XRP', balance: String(api.free), locked: '0' }, { currency: 'KRW', balance: '1000000', locked: '0' }],
    ticker: async ms => [].concat(ms).map(market => ({ market, trade_price: '1000' })),
  };
  return api;
}
function engine(o = {}) {
  const said = [], sells = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', feePct: 0.04, slippagePct: 0.05, capitalKRW: 1e6, tpLimit: 'auto', mfeTgt: 'off', deskLock: 'off', partialTakePct: 50, techLanes: 'live', ...o.cfg });
  e.st.kill = false; e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {}; e.st.tlReg = []; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.api = o.api || fakeApi();
  e.broker = { cashKRW: async () => 1e6, leftover: () => [], busy: () => false, seq: () => 0, sell: async (st, p, pr, why) => { sells.push({ id: p.id, qty: p.qty, why }); return { proceeds: p.qty * pr * 0.9996, avg: pr, fee: p.qty * pr * 0.0004, qty: p.qty }; } };
  e._tlSleep = async () => {};
  e._tlV = { v: 1, rows: [], st: {} };
  e.prices = { [M]: 1000 };
  TR.tkInstall(e, { on: () => false });
  try { Object.assign(EXIT_LABEL, X.TT_LABEL); } catch { /* main.js 가 함 */ }
  return { e, said, sells, api: e.api };
}
const NOW = Date.now();
const tkPos = (o = {}) => ({ id: 'p' + Math.random().toString(36).slice(2, 7), market: M, name: '리플', qty: 30, entry: 1000, cost: 30012, stop: 995, initStop: 995, target: 1005, openedAt: NOW - 31 * 60e3, mode: 'live', scalp: false, via: 'tk:vwap', tk: { id: 'vwap', fam: 'dip', v: 'A', mm: 30, ss: 0, tr: 0.35, at: 0.6, e0: 1000, k: 30012, lv: 0, tt: { i1: 1, i2: 1, be: 1, i5: 1 } }, ...o });

test('① 시간 익절: 시간 끝 비용 뺀 +0.2%↑ → 시장가 그대로 · 일지 이름 "⏱ 시간 익절" (손절 아님) · tt 없는 예전 보유는 그대로 시간 손절', async () => {
  mem.clear(); TR.tkReset();
  const { e, api, sells } = engine();
  const p = tkPos(); e.st.positions.push(p); await e.tlTick(NOW);
  assert.deepEqual(api.calls.filter(c => c[0] === 'lim'), [['lim', M, 1005, 30]]);
  assert.equal(R.tkExit(p, 1004, e.cfg, NOW), 'time', '+0.4% − 비용 0.18% = +0.22%'); assert.equal(p.tk.tt.tk, 1); assert.equal(p.tk.be, undefined);
  await e.close(p, 'time', 1004);
  assert.ok(api.calls.findIndex(c => c[0] === 'cancel') >= 0, '걸린 목표가 먼저 취소'); assert.deepEqual(sells.map(s => s.why), ['time']);
  const t = J.trades().at(-1); assert.equal(t.why, 'tktake'); assert.equal(EXIT_LABEL[t.why], '⏱ 시간 익절');
  // 예전 보유 (tt 없음): 손해여도 시간 손절 그대로
  assert.equal(R.tkExit(tkPos({ tk: { id: 'vwap', mm: 30 } }), 999, e.cfg, NOW), 'time');
  assert.equal(X.ttRelabel({ why: 'time', pct: -0.1 }, { i1: 1, tk: 1 }), '', '손해면 이름 안 바꿈');
});

test('④ 시간 끝 손익 < +0.2% → 본전 지정가: 걸린 목표가 먼저 취소 확인 → 본전 값에 다시 걺 → 체결 = "⏱→본전 지정가" · 다시 켜도 이어감', async () => {
  mem.clear(); TR.tkReset();
  const { e, api, sells, said } = engine();
  const p = tkPos(); e.st.positions.push(p); await e.tlTick(NOW);
  assert.equal(R.tkExit(p, 999, e.cfg, NOW), '', '시장가로 안 팖 (기다림)');
  const be = X.ttBePx(1000, 0.18); assert.equal(be, 1003, '1000 × 1.0018 + 1호가 → 올림'); assert.equal(p.tk.be.px, be);
  assert.deepEqual(TR.tkTlWant(p, e.cfg), { px: be, qty: 30, why: 'target' });
  // 기다리는 중엔 손절 말고는 안 팖 · 본전 값에 닿아도 걸린 지정가가 받음 (시장가 안 함)
  assert.equal(R.exitRules(p, 1003.5, { phase: 'trade' }, e.cfg, NOW + 60e3), '');
  // 다음 점검: 목표가 1005 취소 확인 → 본전 1003 에 걺 (취소가 먼저 · 두 주문 동시 없음)
  await e.tlTick(NOW + 61e3); await e.tlTick(NOW + 62e3);
  const seq = api.calls.filter(c => c[0] === 'lim' || c[0] === 'cancel').map(c => c.join(' '));
  assert.deepEqual(seq, [`lim ${M} 1005 30`, 'cancel L1', `lim ${M} 1003 30`]); assert.equal(p.tl.px, 1003);
  // 말 한 줄 (틱 고리)
  XR.ttTick(e, e.__tk || TR.tkRt(), NOW + 63e3, R.isTkPos); assert.ok(said.some(s => /⏱→본전 지정가 리플/.test(s)), said.join('\n')); assert.equal(p.tk.be.said, 1);
  // 저장 왕복 (다시 켜짐): be 가 남아 있으면 그대로 이어감
  const q = JSON.parse(JSON.stringify(p)); assert.equal(R.tkExit(q, 999, e.cfg, NOW + 5 * 60e3), ''); assert.equal(q.tk.be.at, p.tk.be.at);
  // 체결 → 일지 '본전 지정가'
  Object.assign(api.ords.L2, { state: 'done', executed_volume: '30', trades: [{ volume: '30', funds: '30090' }], paid_fee: '12' });
  await e.tlTick(NOW + 70e3);
  assert.equal(e.st.positions.length, 0); assert.equal(sells.length, 0, '시장가 없음');
  const t = J.trades().at(-1); assert.equal(t.why, 'tkbe'); assert.equal(EXIT_LABEL.tkbe, '⏱→본전 지정가');
  const v = XR.ttViewOf(e, NOW + 80e3, []); assert.equal(v.c.be, 1); assert.equal(v.c.bef, 1);
});

test('④ 기다리는 중 손절선에 닿음 → 본전 지정가 먼저 취소 확인 뒤 시장가 손절 · 10분 지나면 취소 뒤 시장가 (시간 손절)', async () => {
  mem.clear(); TR.tkReset();
  let { e, api, sells } = engine();
  let p = tkPos(); e.st.positions.push(p); await e.tlTick(NOW);
  R.tkExit(p, 999, e.cfg, NOW); await e.tlTick(NOW + 61e3); await e.tlTick(NOW + 62e3); assert.equal(p.tl.px, 1003);
  assert.equal(R.exitRules(p, 994, { phase: 'trade' }, e.cfg, NOW + 3 * 60e3), 'stop', '손절선은 그대로 살아 있음');
  await e.close(p, 'stop', 994);
  const c = api.calls.map(x => x.join(' ')); assert.ok(c.indexOf('cancel L2') >= 0); assert.deepEqual(sells.map(s => s.why), ['stop']);
  assert.equal(J.trades().at(-1).why, 'stop');
  // 10분 지남
  ({ e, api, sells } = engine()); p = tkPos(); e.st.positions.push(p); await e.tlTick(NOW);
  R.tkExit(p, 999, e.cfg, NOW); await e.tlTick(NOW + 61e3); await e.tlTick(NOW + 62e3);
  assert.equal(R.tkExit(p, 999, e.cfg, NOW + 9 * 60e3), '');
  assert.equal(R.tkExit(p, 999, e.cfg, NOW + 10 * 60e3), 'time');
  await e.close(p, 'time', 999);
  assert.ok(api.calls.some(x => x[0] === 'cancel' && x[1] === 'L2'), '본전 지정가 먼저 취소'); assert.deepEqual(sells.map(s => [s.qty, s.why]), [[30, 'time']], '두 번 안 팖');
  assert.equal(J.trades().at(-1).why, 'time');
  const v = XR.ttViewOf(e, NOW + 11 * 60e3, []); assert.equal(v.c.bes, 1); assert.equal(v.c.bet, 1);
  // 걸린 지정가가 없을 때 (모의 · 못 걸음): 본전 값에 닿으면 'target' 으로 팖
  const m = tkPos({ mode: 'dry' }); assert.equal(R.tkExit(m, 999, e.cfg, NOW), ''); assert.equal(R.tkExit(m, 1003, e.cfg, NOW + 60e3), 'target');
  // 나눠 판 뒤 · ④ 꺼진 때 산 보유는 예전처럼 시장가
  assert.equal(R.tkExit(tkPos({ partialDone: true }), 999, e.cfg, NOW), 'time');
  const off = tkPos(); off.tk.tt.be = 0; assert.equal(R.tkExit(off, 999, e.cfg, NOW), 'time');
});

test('④ 그림자 채점: 시간 끝 손해 → 본전 값에 닿으면 본전 · 못 닿으면 10분 뒤 시장가 · 그 사이 손절', () => {
  const plan = { tg: 0.5, sl: 0.5, mm: 3 };
  const base = [bar(1000, 1001, 999, 1000), bar(1000, 1001, 999.5, 1000), bar(1000, 1001, 999.5, 1000)];
  const S1 = cols([bar(1000, 1000, 1000, 1000), ...base, bar(1000, 1004, 1000, 1003), ...flatN(12)]);
  const a = X.ttSim(S1, 1, 1000, plan, { be: 1 }), b = X.ttSim(S1, 1, 1000, plan, { be: 0 });
  assert.equal(a.why, 'be'); assert.equal(b.why, 'time'); assert.ok(a.d > b.d, `${a.d} > ${b.d}`); assert.ok(a.d > 0);
  const S2 = cols([bar(1000, 1000, 1000, 1000), ...base, bar(1000, 1000, 994, 995), ...flatN(12)]);
  assert.equal(X.ttSim(S2, 1, 1000, plan, { be: 1 }).why, 'stop');
  const S3 = cols([bar(1000, 1000, 1000, 1000), ...base, ...flatN(12)]);
  assert.equal(X.ttSim(S3, 1, 1000, plan, { be: 1 }).why, 'time');
  assert.equal(X.ttSim(cols([bar(1000, 1000, 1000, 1000), ...base, ...flatN(3)]), 1, 1000, plan, { be: 1 }), null, '봉 모자람');
  const S4 = cols([bar(1000, 1000, 1000, 1000), bar(1000, 1001, 999, 1000), bar(1000, 1001, 999.5, 1000), bar(1000, 1004.6, 999.5, 1004.5), ...flatN(12)]);
  assert.equal(X.ttSim(S4, 1, 1000, plan, { be: 1 }).why, 'take', '+0.45% − 비용 → 시간 익절');
});

test('⑤ 확인 봉: 다음 1분봉 양봉 (종가 ≥ 신호 × 0.999) → 삼 · 음봉 · +0.4% 넘게 달아남 · 2봉 지남 → 안 삼', () => {
  const S = bs => cols([bar(1000, 1000, 1000, 1000), ...bs]);
  assert.equal(X.ttCfScan(S([bar(1000, 1003, 999, 1002)]), T0 / 60e3 + 1, 1000).k, 'buy');
  assert.equal(X.ttCfScan(S([bar(1000, 1001, 997, 998)]), T0 / 60e3 + 1, 1000).k, 'red');
  assert.equal(X.ttCfScan(S([bar(1000, 1006, 999, 1005)]), T0 / 60e3 + 1, 1000).k, 'chase');
  assert.equal(X.ttCfScan(S([bar(997, 999, 996, 998)]), T0 / 60e3 + 1, 1000).k, '', '양봉이지만 신호 × 0.999 밑 → 한 봉 더');
  assert.equal(X.ttCfScan(S([bar(1000, 1000, 1000, 1000), bar(1000, 1002, 999, 1001)]), T0 / 60e3 + 1, 1000).k, 'buy', '십자 뒤 양봉');
  assert.equal(X.ttCfScan(S([bar(1000, 1000, 1000, 1000), bar(1000, 1000, 1000, 1000)]), T0 / 60e3 + 1, 1000).k, 'exp');
  assert.equal(X.ttCfScan(S([]), T0 / 60e3 + 1, 1000).k, '');
});

test('⑤ 실전 흐름: 돌파 아닌 신호는 확인 대기 → 양봉이면 신호 다시 (cf) → 산 뒤 +0.4% 넘게 오르면 안 삼 · 음봉이면 걸러짐 · 짝(예전=신호 때 삼)', async () => {
  mem.clear(); TR.tkReset();
  const g = TR.tkLoad(), Rt = TR.tkRt(), m = 'KRW-A', cost = { fee: 0.04, slip: 0.05 };
  const base = flatN(70); Rt.seeded.add(m);
  TR.tkOnBars({}, g, Rt, m, raw(base), T0 + 70 * 60e3 + 5e3, cost);
  const s = { id: 'rsi', m, at: T0 + 70 * 60e3, e: 1000, c: 1000, why: 'RSI', j0t: T0 / 60e3 + 70 };
  XR.ttArm(Rt, s); assert.equal(Rt.cfp.length, 1); assert.equal(Rt.sig.length, 0);
  assert.equal(XR.ttArm(Rt, { ...s, cf: 1 }), false, '확인된 신호는 다시 안 걺');
  // 다음 봉 양봉 → 신호
  TR.tkOnBars({}, g, Rt, m, raw([...base, bar(1000, 1003, 999, 1002)]), T0 + 71 * 60e3 + 5e3, cost);
  assert.ok(!Rt.cfp.some(p => p.id === 'rsi' && p.at === s.at), JSON.stringify(Rt.cfp)); const c = Rt.sig.find(x => x.cf && x.id === 'rsi'); assert.ok(c, JSON.stringify(Rt.sig)); assert.equal(c.e, 1002); assert.equal(c.sp, 1000); assert.match(c.why, /✅/);
  assert.equal(Rt.ttq.filter(q => q.q === 5).length, 1, '예전(신호 때) 짝 대기');
  assert.equal(XR.ttNo(c, { bid: 1004.1 }), `확인 뒤 +${TT.chase}% 넘게 올라 안 삼`); assert.equal(XR.ttNo(c, { bid: 1003 }), '');
  // 음봉 → 걸러짐
  XR.ttArm(Rt, { ...s, m: 'KRW-B' }); Rt.seeded.add('KRW-B');
  TR.tkOnBars({}, g, Rt, 'KRW-B', raw([...base, bar(1000, 1001, 996, 997)]), T0 + 71 * 60e3 + 5e3, cost);
  assert.ok(!Rt.cfp.some(p => p.m === 'KRW-B' && p.id === 'rsi')); assert.ok(!Rt.sig.some(x => x.m === 'KRW-B' && x.id === 'rsi'));
  const v = XR.ttViewOf({}, T0 + 72 * 60e3, []); assert.equal(v.c.cf, 1); assert.equal(v.c.cfr, 1);
  // 짝 채점: 봉이 쌓이면 예전(신호 때 1000) vs 새(1002) → 짝 하나
  const more = [...base, bar(1000, 1003, 999, 1002), ...Array.from({ length: 45 }, () => bar(1002, 1003, 999.5, 1001))];
  Rt.B[m] = { S: cols(more) }; XR.ttResolve(Rt, T0 + 120 * 60e3, cost);
  assert.equal(Rt.ttq.filter(q => q.q === 5 && q.m === m).length, 0, '채점 끝'); assert.equal(Rt.ttq.filter(q => q.q === 5 && q.m === 'KRW-B').length, 1, '음봉 짝은 봉 더 기다림');
  const p5 = XR.ttLoad().pr[5]; assert.equal(p5.length, 1); assert.ok(p5[0][2] !== p5[0][3]);
  // 실전 매수: 확인 뒤 신호에 cf 꼬리표 · 산 때 켜진 항목
  const { eng, calls } = (() => { const calls = []; return { calls, eng: { cfg: { mode: 'dry', techLanes: 'live', feePct: 0.04, slippagePct: 0.05, capitalKRW: 1e6, riskPerTradePct: 1, maxPositionPct: 30 }, st: { positions: [], day: { trades: 0 } }, prices: {}, names: {}, ui: { say: () => {}, deskSig: () => {} }, broker: { live: false }, log: () => {}, codeBuy: async (a, now, onBuy) => { calls.push(a); onBuy?.(); return { pos: { id: 'n' } }; } } }; })();
  const R2 = { U: [m], ob: { [m]: { bid: 1002, ask: 1002.5, sp: 0.05, at: T0 + 71 * 60e3, depth: 1e8, bd: 1e8 } }, famAt: {}, coinAt: {}, B: { [m]: { S: cols(base) } } };
  const r = await TR.tkTry(eng, TR.tkLoad(), R2, c, T0 + 71 * 60e3 + 6e3); assert.ok(r.pos, JSON.stringify(r));
  const tk = calls[0].extra({ cost: 10000, avg: 1002 }).tk; assert.equal(tk.cf, 1); assert.deepEqual(tk.tt, { i1: 1, i2: 1, be: 1, i5: 1 });
  assert.equal(calls[0].targetPct, 0.5, '되돌림 ① (조용한 코인 ② 바닥 0.5)');
  const r3 = await TR.tkTry(eng, TR.tkLoad(), { ...R2, famAt: {}, ob: { [m]: { ...R2.ob[m], bid: 1005 } } }, { ...c, m }, T0 + 71 * 60e3 + 7e3);
  assert.match(String(r3.no), /넘게 올라 안 삼/);
});

test('되돌리기: 항목마다 예전보다 15번 평균 < 0 · t < −1 → 그 항목만 3일 끔 (산 때 꼬리표도 꺼짐) → 3일 뒤 다시 켬', () => {
  mem.clear(); TR.tkReset();
  const st = XR.ttLoad();
  for (let k = 0; k < 14; k++) X.ttPairAdd(st, 4, T0 / 60e3 + k, 'A', -0.3 - (k % 3) * 0.05, 0.1);
  assert.equal(X.ttJudge(st, T0 + 3600e3).length, 0, '14번은 아직');
  assert.equal(X.ttPairAdd(st, 4, T0 / 60e3 + 20, 'A', 0.1, 0.1), false, '같으면 짝 아님');
  X.ttPairAdd(st, 4, T0 / 60e3 + 21, 'A', -0.4, 0.1);
  const ev = X.ttJudge(st, T0 + 3600e3); assert.equal(ev.length, 1); assert.equal(ev[0].i, 4); assert.equal(ev[0].kind, 'off');
  assert.equal(XR.ttOn(4, T0 + 3600e3), false); assert.equal(XR.ttOn(1, T0 + 3600e3), true, '다른 항목은 그대로');
  assert.deepEqual(XR.ttTag(T0 + 3600e3), { tt: { i1: 1, i2: 1, be: 0, i5: 1 } });
  assert.equal(XR.ttArm({}, { id: 'rsi', m: 'X', at: T0, e: 1 }, T0 + 3600e3), true, '⑤ 는 켜짐');
  const v = X.ttView(st, T0 + 3600e3); assert.equal(v.it[4][0], 0); assert.ok(v.it[4][1] > 0);
  assert.match(X.ttHtml(X.ttIn(v)), /④ 시간 끝 본전 지정가: .*꺼짐 \(~/);
  // 3일 뒤 다시 켬 · 켜진 뒤 짝만 셈
  const ev2 = X.ttJudge(st, T0 + 3600e3 + TT.offMs); assert.equal(ev2[0].kind, 'on'); assert.equal(XR.ttOn(4, T0 + 3600e3 + TT.offMs), true);
  assert.equal(X.ttPairStat(st, 4).n, 0);
  // 좋으면 안 끔
  const s2 = X.ttSt0(); for (let k = 0; k < 20; k++) X.ttPairAdd(s2, 1, k, 'A', 0.2 + (k % 2) * 0.1, -0.2); assert.equal(X.ttJudge(s2, T0).length, 0);
});

test('①②④ 짝 채점: 같은 신호로 항목 하나씩 예전과 비교 (달라진 거래만)', () => {
  mem.clear(); TR.tkReset();
  const R1 = { B: {} }, m = 'KRW-A', cost = { fee: 0.04, slip: 0.05 };
  const pl = XR.ttPlanFor({ tg: 1.3, sl: 0.6, mm: 5 }, 'trend', 1000, 0, null, cost, T0);
  assert.equal(pl.tg, 0.7);
  XR.ttQueue(R1, { m, at: T0, e: 1000, j0t: T0 / 60e3 + 1 }, pl, T0);
  // 신호 뒤 +0.8% 까지 갔다가 내려옴 → 새 목표(0.7) 익절 · 예전(1.3) 시간 손절
  const bs = [bar(1000, 1000, 1000, 1000), bar(1000, 1001, 999, 1000), bar(1000, 1008, 1000, 1006), bar(1006, 1006, 1000, 1001), bar(1001, 1001, 999, 1000), bar(1000, 1000, 998, 999), ...flatN(15, 999)];
  R1.B[m] = { S: cols(bs) }; XR.ttResolve(R1, T0 + 30 * 60e3, cost);
  const p1 = XR.ttLoad().pr[1]; assert.equal(p1.length, 1); assert.ok(p1[0][2] > 0 && p1[0][3] < 0, JSON.stringify(p1));
  assert.equal(R1.ttq.length, 0);
});

test('📐 카드 · 서버 → 폰 · 이름표 · README · SW · 고정 파일', () => {
  mem.clear(); TR.tkReset();
  const st = XR.ttLoad(); X.ttEvAdd(st, 'cf', T0); X.ttEvAdd(st, 'cfr', T0); X.ttEvAdd(st, 'tk', T0); X.ttEvAdd(st, 'be', T0);
  const v = TL.tkSum({}, {}, [], [], T0 + 1000); v.tt = X.ttView(st, T0 + 1000, [0.55, 4]);
  const h = TL.tkHtml(TL.tkIn(TL.tkSlim(v)), s => String(s));
  assert.match(h, /✅ 확인 매수: 1 · 걸러짐 1/); assert.match(h, /⏱ 시간 익절 1건/); assert.match(h, /걸음 1/); assert.match(h, /최근 목표 평균 \+0\.55% \(4건\)/);
  assert.equal(X.ttIn({ it: 'x' }), null); assert.equal(X.ttIn(null), null);
  assert.ok(/'js\/tktime\.js'/.test(read('app/sw.js')) && /'js\/tktimerun\.js'/.test(read('app/sw.js')));
  assert.match(read('app/js/main.js'), /Object\.assign\(EXIT_LABEL, TT_LABEL\)/);
  assert.match(read('app/README.md'), /## v228\.\d+ 🎯 유진 시간 손절 줄이기 \(목표 가깝게 · 코인 맞춤 목표 · 본전 지정가 · 확인 매수\)/);
  for (const f of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js', 'app/js/exitx.js', 'app/js/labhr.js']) assert.ok(!/tktime|ttEnd/.test(read(f)), f);
  const tx = read('app/js/tktime.js') + read('app/js/tktimerun.js'); assert.ok(!/claude-|gpt-|sonnet|opus|haiku/i.test(tx), '모델 이름 없음');
});

test('🔧 검사: 비용이 큰 설정 → 나눠 팔기 자리(목표 60%)가 본전+비용 위 · 일부 체결 뒤 나머지도 같은 이름표 (사건은 한 번)', () => {
  const tg = X.ttTarget({ fam: 'dip', sl: 0.3, tg0: 1, rt: 0.5, f1: 1, f2: 0 });
  assert.ok(TT.splitAt * tg > 0.5, `${tg}`);
  assert.equal(X.ttTarget({ fam: 'dip', sl: 0.5, tg0: 1, rt: 0.18, f1: 1, f2: 0 }), 0.5, '보통 비용에선 그대로');
  mem.clear(); TR.tkReset();
  const p = { id: 'pX', market: 'KRW-XX', via: 'tk:vwap', entry: 1000, target: 1005, tk: { id: 'vwap', tt: { i1: 1, i2: 1, be: 1, i5: 1 }, be: { at: NOW, px: 1003 } } };
  XR.ttMark(p);
  const a = { pid: 'pX', why: 'target', exit: 1003, pct: 0.1 }, b = { pid: 'pX', why: 'target', exit: 1002, pct: 0.05 };
  assert.equal(XR.ttOnTrade(a, NOW), 'tkbe'); XR.ttMark(p); assert.equal(XR.ttOnTrade(b, NOW), 'tkbe');
  const v = XR.ttViewOf({}, NOW + 1e3, []); assert.equal(v.c.bef, 1, '한 번만 셈');
});
