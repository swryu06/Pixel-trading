// 🚀 v228.219 회의 매수 더 사기 (buymore.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage ??= { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i], get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), M = await import('../../app/js/buymore.js'), CB = await import('../../app/js/cnbase.js'), RK = await import('../../app/js/risk.js'), CC = await import('../../app/js/codecrew.js'), IM = await import('../../app/js/instant.js'), CN = await import('../../app/js/cncard.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const MIN = 60e3, MK = 'KRW-ABC';
const cfg0 = (o = {}) => ({ ...S.DEFAULT_SETTINGS, mode: 'dry', style: 'scalp', feePct: 0.04, slippagePct: 0.05, ...o });
const pick = (o = {}) => ({ market: MK, name: '에이', ticker: { price: 1000, value24hKRW: 5e10 }, book: { spreadPct: 0.05 }, aw: [], f: { atrPct: 0.4, trend1h: 'up' }, sf: { m5: { atrPct: 0.4 } }, sim: { atr5: 0.4 }, ...o });
const plan = { stop_price: 992, target_price: 1016, size_pct: 100 };
const row = (o = {}) => ({ market: MK, name: '에이', total: 3.6, cnK: 4, ...o });
const res = (o = {}) => ({ market: MK, name: '에이', pick: pick(), decision: 'HOLD', reason: 'ace', plan, board: [row()], ace: { decision: 'HOLD', confidence: 40 }, guard: { approve: true, size_multiplier: 1 }, zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, analysts: {}, debate: [], ...o });
const reset = () => { S.save(M.BM.st, null); S.save('journal', []); M._bmReset(); };
// 1분 시세 40개 · 마지막 5분만 k배
const polls = (k, m = MK, now = Date.now(), up = 0.01) => { let a = 0; return Array.from({ length: 41 }, (_, i) => { a += i > 35 ? 1e7 * k : 1e7; return { at: now - (40 - i) * MIN, acc: { [m]: a }, px: { [m]: 1000 * (i > 35 ? 1 + up : 1) } }; }); };
async function engine(o = {}) {
  const { Engine } = await import('../../app/js/engine.js'); M.bmInstall(Engine);
  const said = [], e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(t) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, confirmEntry: false, chaseWait: false, driftWait: false, minSizePct: 50, splitBuy: false, autopsy: false, strongBuy: 'off', meetFloor: 'off', buyMore: 'on', aggr15: 'on', maxOpen: 2, meetSmall: 'off', ...o });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.api = { markets: async () => [{ market: 'KRW-BTC' }], ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: 1000, acc_trade_price: 0, signed_change_rate: 0, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })), candles: async () => [], orderbook: async () => [], warnings: async () => [] };
  e.planReMeet = () => {}; e.prices = { [MK]: 1000 };
  return { e, said };
}
const buyRes = o => res({ decision: 'BUY', reason: undefined, ace: { decision: 'BUY', confidence: 95 }, ...o });

(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('AI 반대(승우·다인·감사·리스크·확신)는 ×0.5 로 삼 · 결함·손익·끔·킬은 안 삼 · 같은 코인 2시간', async () => {
  reset(); const { e, said } = await engine(), fresh = () => { reset(); e.st.positions = []; e.st.pending = null; e.st.cash = 1e6; e.st.day.trades = 0; e.st.waits = []; said.length = 0; };
  assert.equal(await e.propose(buyRes()), 'buy', said.join('\n')); const full = e.st.positions[0].cost;
  for (const r of [res(), res({ reason: 'zen', ace: undefined, guard: undefined, plan: undefined, bmP: plan }), res({ reason: 'insp', ace: undefined, plan: undefined }), res({ reason: 'risk', ace: undefined, guard: { approve: false, size_multiplier: 0.25 } }), buyRes({ ace: { decision: 'BUY', confidence: 20 } }), res({ board: [row({ total: 2.1 })] })]) {
    fresh(); assert.equal(await e.buyStep(r, null), 'buy', `${r.reason}\n${said.join('\n')}`);
    const p = e.st.positions[0]; assert.equal(p.ai.bm, 1); assert.ok(p.cost < full * 0.65 && p.cost > full * 0.35, `${r.reason} ${full} → ${p.cost}\n${said.join('\n')}`);
  }
  e.st.positions = []; e.st.pending = null; await e.buyStep(res(), null); assert.equal(e.st.positions.length, 0, '2시간 안');
  const bad = [res({ board: [row({ hv: '해킹' })] }), res({ pick: pick({ aw: [{ p: 1005, k: 9e8 }] }) }), res({ plan: { stop_price: 990, target_price: 1002, size_pct: 100 } })];
  for (const r of bad) { fresh(); assert.notEqual(await e.buyStep(r, null), 'buy', said.join('\n')); assert.equal(e.st.positions.length, 0); }
  fresh(); e.st.kill = true; await e.buyStep(res(), null); assert.equal(e.st.positions.length, 0, '킬'); e.st.kill = false;
  fresh(); e.st.waits = [{ market: MK, level: 990 }]; await e.buyStep(res(), null); assert.equal(e.st.positions.length, 0, '가격 대기는 그대로');
  fresh(); e.cfg.buyMore = 'off'; await e.buyStep(res(), null); assert.equal(e.st.positions.length, 0, '끔'); e.cfg.buyMore = 'on'; reset();
});
test('승률 방어: ×0.5 매수 6건↑ 합 −1.5% 아래 → 하루 쉼 → 다시', () => {
  reset(); const now = Date.now(), T = Array.from({ length: 6 }, (_, i) => ({ mode: 'dry', pct: -0.3, ai: { bm: 1 }, opened: new Date(now - (9 - i) * 3600e3).toISOString() })), st = M.bmState();
  assert.equal(M.bmGuard(st, T.slice(1), cfg0(), now), ''); assert.match(M.bmGuard(st, T, cfg0(), now), /하루 쉼/); assert.ok(st.rest);
  assert.equal(M.bmGuard(st, T, cfg0(), now + 86400e3 + 1), ''); assert.equal(st.rest, undefined); reset();
});
test('태오 ×1.5: 조건 · 1회 한도 안 · 손절 폭 그대로 · 3번 중 2번 손절이면 ×1 + 알림 · 껐다 켜면 풀림', async () => {
  reset(); const p = pick(), ok = o => M.up15Ok({ cfg: cfg0(), score: 5, buy: 5, pick: p, plan, ...o });
  assert.equal(ok(), true); assert.equal(ok({ score: 4.99 }), false); assert.equal(ok({ buy: 4 }), false); assert.equal(ok({ hv: '상폐' }), false); assert.equal(ok({ cfg: cfg0({ aggr15: 'off' }) }), false); assert.equal(ok({ pick: pick({ aw: [{ p: 1005, k: 9e8 }] }) }), false);
  const sz = (g, up, sp = 100) => RK.sizePlan({ price: 1000, plan: { ...plan, size_pct: sp, ...(up ? { up15: 1 } : {}) }, atrPct: 0.4, cfg: cfg0(), equity: 1e6, cash: 1e6, guardMult: g, scalp: true });
  assert.equal(sz(1.5, 1).krw, sz(1, 0).krw, '평소 크기를 안 넘음'); assert.ok(sz(1.5, 1, 60).krw > sz(1, 0, 60).krw); assert.equal(sz(1.5, 1).stopPct, sz(1, 0).stopPct);
  assert.ok(sz(9, 1).krw <= sz(1, 0).krw);
  const now = Date.now(), t = (i, pct, why) => ({ mode: 'dry', pct, why, ai: { u15: 1 }, opened: new Date(now + i * MIN).toISOString(), at: new Date(now + i * MIN + 1e3).toISOString() }), sent = [];
  assert.equal(M.upTick(cfg0(), now + 9 * MIN, [t(1, -0.8, 'stop'), t(2, 0.9, 'target')], x => sent.push(x)), '');
  assert.match(M.upTick(cfg0(), now + 9 * MIN, [t(1, -0.8, 'stop'), t(2, 0.9, 'target'), t(3, -0.8, 'stop')], x => sent.push(x)), /×1\.0/); assert.equal(sent.length, 1);
  assert.equal(ok(), false, '브레이크'); M.upTick(cfg0(), now + 10 * MIN, [], x => sent.push(x)); assert.equal(sent.length, 1, '한 번만');
  M.upTick(cfg0({ aggr15: 'off' }), now + 11 * MIN, []); assert.equal(ok(), true, '껐다 켜면 풀림'); assert.ok(M.upBad([t(1, -1, 'stop'), t(2, -1, 'stop')], 'dry')); reset();
  const hot = pick({ sf: { m5: { atrPct: 0.4, trend: 'up' } } }), v = CC.riskTeamCode(hot, true, false, { plan }); assert.ok(v.AGGR.size_multiplier <= 1, '조건 없으면 ×1 까지');
});
test('엔진: 1회 한도 = ×1.5 여도 평소 크기까지', async () => {
  reset(); const { e, said } = await engine(); assert.equal(await e.propose(buyRes()), 'buy', said.join('\n')); const c = e.st.positions[0].cost;
  e.st.positions = []; e.st.pending = null; e.st.cash = 1e6; S.save('journal', []);
  assert.equal(await e.propose(buyRes({ guard: { approve: true, size_multiplier: 1.5, team: { AGGR: { up15: 1 } } }, board: [row({ total: 5.6, cnK: 6 })] })), 'buy', said.join('\n'));
  assert.equal(e.st.positions[0].ai.u15, 1); assert.ok(e.st.positions[0].cost <= c * 1.001, `${c} → ${e.st.positions[0].cost}`); reset();
});
test('거래대금 급증 · 즉시 회의 신호 (떨어지는 급증은 뺌)', async () => {
  const now = Date.now(); const s = M.volSurge(polls(5), MK, now); assert.ok(s.x > 4 && s.up > 0.9, JSON.stringify(s)); assert.equal(M.isSurge(s), true); assert.equal(M.isSurge(M.volSurge(polls(1), MK, now)), false); assert.equal(M.volSurge([], MK, now), null);
  const { e } = await engine(); e.polls = polls(5, MK, now); e.hourValues = () => ({ [MK]: 5e8 }); assert.deepEqual(e.bmSigs(now).map(x => [x.src, x.m]), [['vol', MK]]); assert.match(IM.imText(e.bmSigs(now)[0], '에이'), /5분 거래대금 평소의/);
  e.polls = polls(5, MK, now + 1, -0.01); assert.deepEqual(e.bmSigs(now + 1), []); assert.ok(e.imSigs(now + 1));
});
test('손절 뒤 쉬기 예외: 5.5점 · 찬성 5 · 거래대금 급증이면 ×0.5 · 하나라도 모자라면 그대로 막음', async () => {
  for (const [o, k, want] of [[{ total: 5.6, cnK: 5 }, 5, 1], [{ total: 5.4, cnK: 5 }, 5, 0], [{ total: 5.6, cnK: 4 }, 5, 0], [{ total: 5.6, cnK: 5 }, 1, 0]]) {
    reset(); const { e, said } = await engine({ protect: true });
    S.save('journal', [{ market: MK, mode: 'dry', auto: true, pct: -0.8, pnl: -500, why: 'stop', at: new Date(Date.now() - 5 * MIN).toISOString(), opened: new Date(Date.now() - 20 * MIN).toISOString(), ai: {} }]);
    e.polls = polls(k); assert.ok(e.protNow(MK).some(h => h.rule === 'cool' && !h.off), '쉬는 중');
    const cut = (() => { const off = e.protOff(); e.ghostOf(pick()); return off.cool; })(); assert.equal(!!cut, k === 5);
    const out = await e.propose(buyRes({ board: [row(o)] })); assert.equal(e.st.positions.length, want, `${JSON.stringify(o)} ${out}\n${said.join('\n')}`);
    if (want) assert.equal(e.st.positions[0].ai.bm, 1); assert.ok(e.protNow(MK).some(h => h.rule === 'cool' && !h.off), '끝나면 다시 막음');
  } reset();
});
test('자리 교체: 유진 정체 5점↑ 먼저 · 회의 정체 4.5점↑ · 직접 산 것·하준·큰 코인·움직인 것은 안 건드림', async () => {
  const now = Date.now(), P = o => ({ id: 'a', market: 'KRW-X', name: 'X', entry: 1000, stop: 990, target: 1020, auto: true, scalp: true, mode: 'dry', openedAt: now - 30 * MIN, qty: 1, ...o }), px = () => 1000.5, v = (ps, s) => M.bmVictim(ps, px, s, cfg0(), now)?.p.id || null;
  assert.equal(v([P()], 4.5), 'a'); assert.equal(v([P()], 4.4), null); assert.equal(v([P({ openedAt: now - 10 * MIN })], 6), null);
  for (const o of [{ mode: 'hand' }, { auto: false }, { big4: 1 }, { hodl: 1 }, { via: 'hunt' }, { adding: 1 }, { stop: 1001 }, { entry: 980 }]) assert.equal(v([P(o)], 6), null, JSON.stringify(o));
  assert.equal(v([P(), P({ id: 'y', via: 'desk', dk: { k: 'tk:ma' }, openedAt: now - 16 * MIN })], 5), 'y', '유진 먼저');
  reset(); const { e, said } = await engine({ maxOpen: 1 }); e.st.positions = [P({ cost: 1000 })]; e.prices = { 'KRW-X': 1000, [MK]: 1000 }; let sold = 0;
  e.close = async p => { sold++; e.st.positions = e.st.positions.filter(x => x !== p); };
  assert.equal(e.block(e.ph()), '', '회의는 열림'); assert.match(e.block(e.ph(), MK), /^동시 보유/);
  assert.equal(await e.buyStep(buyRes({ board: [row({ total: 5.1, cnK: 5 })] }), null), 'buy', said.join('\n')); assert.equal(sold, 1); assert.equal(e.st.positions[0].market, MK);
  e.st.positions = [P({ id: 'b' })]; await e.buyStep(buyRes({ market: 'KRW-Q', board: [{ ...row({ total: 4 }), market: 'KRW-Q' }] }), null); assert.equal(sold, 1, '약한 신호는 안 비움'); reset();
});
test('주문: 4.5점↑ 시장가 · 그 아래 지정가 20초 · 정정 폭은 남은 기대 안', async () => {
  const { e } = await engine(), ob = { orderbook_units: [{ ask_price: 1001, bid_price: 1000, ask_size: 1e5, bid_size: 1e5 }, { ask_price: 1002, bid_price: 999, ask_size: 1e5, bid_size: 1e5 }] };
  const P = Object.create(Object.getPrototypeOf(e)); void P; const pk = { sty: 'lim', T: 60, ask: 1001 }; class X { epBuy() { return pk; } } M.bmInstall(X); const x = Object.assign(new X(), { cfg: cfg0(), broker: { _makerBuy: (m, k, i, s, q, a, pl) => pl } });
  const call = s => { x.bmOrd = { id: 'p', s, sp: 0.8, tp: 1.6 }; return x.epBuy(MK, 20000, 1000, { posId: 'p' }, ob); };
  assert.equal(call(4.6).sty, 'mkt'); assert.equal(call(3.9).T, 20); assert.equal(call(3.9).sty, 'lim');
  const mm = x.broker._makerBuy(MK, 1, {}, {}, {}, 1, { posId: 'p', maxMove: 0.3 }).maxMove; assert.ok(mm > 0.3 && mm <= 0.7, `${mm}`); assert.equal(x.broker._makerBuy(MK, 1, {}, {}, {}, 1, { posId: 'z', maxMove: 0.3 }).maxMove, 0.3, '유진 주문은 그대로');
  assert.equal(M.bmMove({ sp: 0.8, tp: 1.0 }, cfg0()), 0.3); assert.equal(x.epBuy(MK, 1, 1, { posId: 'other' }, ob).T, 60);
});
test('바탕 점수 구간별 · 저성과 ×0.5 · 카드 글', () => {
  const rows = [...Array(15)].map(() => ({ m: 'KRW-A', y: 0.3, sc: 5.5 })).concat([...Array(20)].map(() => ({ m: 'KRW-A', y: -0.1, sc: 4 })), [...Array(30)].map(() => ({ m: 'KRW-A', y: -0.4, sc: 1 }))), mb = CB.cbTrain(rows, { big: () => false }), m = { m0: -0.19, mb }, f = (s, c = {}) => CB.cbPick(m, 'KRW-A', c, () => false, 'n', s);
  assert.deepEqual(f(5), { b: 0.3, k: 'band', s: 'b5', n: 15 }); assert.equal(f(3.5).b, -0.1); assert.equal(f(1).b, -0.4); assert.equal(f(5, { buyMore: 'off' }).k, 'oth'); assert.equal(f(null).k, 'oth');
  assert.match(CB.cbLabel('band', 15, 'b5'), /\+5점↑ n=15/); assert.match(read('app/js/cncard.js'), /'band'/); assert.ok(CN.cnClean);
  assert.deepEqual(M.lowSkill({ TARO: { ic: -0.02, n: 300 }, NOVA: { ic: 0.1, n: 300 }, LEVI: { ic: -0.5, n: 20 } }), ['TARO']); assert.equal(M.bmWeight(['TARO'], 'TARO_CODE'), 0.5); assert.equal(M.bmWeight(['TARO'], 'NOVA'), 1);
});
test('압도적 신호 지름길 · 연결 · 설정', () => {
  assert.equal(M.bmFast(cfg0(), { total: 5.5, cnK: 5 }), true); assert.equal(M.bmFast(cfg0(), { total: 5.4, cnK: 7 }), false); assert.equal(M.bmFast(cfg0({ buyMore: 'off' }), { total: 6, cnK: 7 }), false);
  assert.match(read('app/js/simpass.js'), /buymore\.js'\)\.then\(m => m\.bmInstall/); assert.match(read('app/sw.js'), /js\/buymore\.js/); assert.equal(S.DEFAULT_SETTINGS.buyMore, 'on'); assert.match(read('app/index.html'), /name="aggr15"/);
});
