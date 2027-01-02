// 🪙🧱⏱ v228.232 회의 AI 반대·확신도 낮음 6,000원 · 막힌 이유 '매도벽' 나누기 · 완화 뒤만 · 실험칸 지연·벽 앞 익절
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const { Engine } = await import('../../app/js/engine.js');
const S = await import('../../app/js/store.js'), J = await import('../../app/js/journal.js'), B = await import('../../app/js/smallbuy.js'), MB = await import('../../app/js/minbuy.js'), P = await import('../../app/js/yjspeed.js'), Z = await import('../../app/js/zlab.js'), WL = await import('../../app/js/wall.js'), R = await import('../../app/js/risk.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
MB.mbInstall(Engine); B.sbInstall(Engine); B.sbInstall(Engine);
const on = { meetSmall: 'on', feePct: 0.04, slippagePct: 0.05 };

(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('🪙 대상: AI 반대·확신도 낮음만 · 4점↑·보통 매수·끔은 그대로', () => {
  const r = (x, t = 3.2) => ({ market: 'KRW-A', board: [{ market: 'KRW-A', total: t }], ...x });
  for (const x of [{ bm: 1 }, { ai: { nc: 1 } }, { riskEased: 1 }, { cfd: { cgr: 1 } }]) { assert.equal(B.sbWeak(r(x)), true); assert.equal(B.sbWeak(r(x, 4)), false); assert.equal(B.sbWeak(r(x, 3.99)), true); }
  assert.equal(B.sbWeak(r({})), false); for (const [v, t, w] of [['wait', 3, true], ['wbreak', 4.2, false], ['meet', 3, false]]) assert.equal(B.sbWeak({ via: v, meetTotal: t, pick: { nc6: 1 } }), w); assert.equal(S.DEFAULT_SETTINGS.meetSmall, 'on');
  const pd = o => ({ krw: 40000, stopPct: 1, plan: { sm6: 1 }, ...o });
  let p = pd({ split: { rest: 30000 }, dca: { S: 80000 } }); assert.equal(B.sbFix(p, on), true); assert.equal(p.krw, 6000); assert.equal(p.split, undefined); assert.equal(p.dca, undefined); assert.equal(p.maxLossKRW, Math.round(6000 * 1.18 / 100));
  for (const [q, c] of [[pd({ plan: {} }), on], [pd(), { ...on, meetSmall: 'off' }], [pd(), { ...on, mode: 'hand' }], [pd({ krw: 5500 }), on]]) { const k = q.krw; assert.equal(B.sbFix(q, c), false); assert.equal(q.krw, k); }
});
const cfg = { feePct: 0.04, slippagePct: 0.05, riskPerTradePct: 2, maxPositionPct: 30, minSizePct: 50, maxOpen: 3 };
function mk(c = {}) {
  const said = [], e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(t) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, ...cfg, capitalKRW: 700000, confirmEntry: false, chaseWait: false, driftWait: false, splitBuy: false, autopsy: false, meetFloor: 'off', confGate: 'off', meetSmall: 'on', ...c });
  Object.assign(e.st, { kill: false, pending: null, positions: [], cash: 700000, waits: [] }); Object.assign(e.st.day, { trades: 0, realized: 0, startEquity: 700000 });
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.api = { markets: async () => [], ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: 1000, acc_trade_price: 0, signed_change_rate: 0, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })), candles: async () => [], orderbook: async () => [], warnings: async () => [] };
  return { e, said };
}
const res = (o = {}, total = 3.2, plan = {}) => ({ market: 'KRW-B', name: 'B', regime: 'risk_on', decision: 'BUY', board: [{ market: 'KRW-B', total }], pick: { market: 'KRW-B', name: 'B', seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: 0.02 }, sim: { atr5: 0.4, stopPct: 0.7 }, sf: { m5: { atrPct: 0.4 } }, f: { atrPct: 1 } }, plan: { stop_price: 995, target_price: 1011, ...plan }, guard: { size_multiplier: 0.5, premortem: [] }, zen: { thesis: 't', key_evidence: [], invalidation: 'x' }, ace: { confidence: 90 }, debate: [], analysts: {}, ai: { nc: 1 }, ...o });
test('🪙 진짜 엔진: 3.2점 AI 반대는 6,000원 · 4점↑·끔은 ×0.5 그대로 · 매수는 늘 됨', async () => {
  let { e, said } = mk(); assert.equal(await e.propose(res()), 'buy', said.join('\n')); assert.ok(Math.abs(e.st.positions[0].cost - 6000) < 40, String(e.st.positions[0].cost)); assert.ok(said.some(t => /6,000원만 삽니다/.test(t)));
  for (const [c, r] of [[{}, res({}, 4.1)], [{ meetSmall: 'off' }, res()], [{}, res({ ai: {} })]]) { ({ e, said } = mk(c)); assert.equal(await e.propose(r), 'buy', said.join('\n')); assert.ok(e.st.positions[0].cost > 20000, String(e.st.positions[0].cost)); }
});
test("🧱 막힌 이유: 매도벽은 'wallno' · 진짜 금액 작음은 'size'", async () => {
  let { e, said } = mk(); assert.equal(await e.propose(res({}, 3.2, { wt: { p: 1005, tg: 1004 } })), 'wallno', said.join('\n')); assert.equal(e.st.recentNo['KRW-B'].code, 'wallno'); assert.equal(e.st.positions.length, 0);
  ({ e, said } = mk()); e.st.cash = 3000; e.broker.cashKRW = async () => 3000; assert.equal(await e.propose(res()), 'size', said.join('\n')); assert.equal(R.wtMissed(), false);
  assert.match(J.OUTCOME_LABEL.wallno[0], /매도벽/); assert.equal(J.OUTCOME_LABEL.size[0], '금액 너무 작음');
  assert.equal(new Date(B.EASE_AT).toISOString(), '2026-12-31T06:39:00.000Z'); assert.match(read('app/js/main.js'), /J\.outcomeStats\(EASE_AT\)/);
});
test('⏱ 지연: 신호→접수→체결 · 결과 그대로 · 하준·추가 매수·연습·보기만이면 안 적음', async () => {
  mem.clear(); P.spReset(); let how = 'ok'; class E { constructor() { this.cfg = { mode: 'live' }; this.api = { buyLimit: async () => { await new Promise(r => setTimeout(r, 30)); return { uuid: 'u' }; } }; } async codeBuy(o) { await this.api.buyLimit(o.m, 1, 1); await new Promise(r => setTimeout(r, 40)); return how === 'ok' ? { pos: { id: o.id } } : { no: 'x', miss: true }; } wallSee() { return 7; } tick() { return 9; } }
  P.spInstall(E); const e = new E(), tick = () => new Promise(r => setTimeout(r, 5)); assert.equal(e.tick(), 9); assert.ok(P.spLoad().t0 > 0); assert.equal(e.wallSee({}), 7);
  const s = Date.now() - 500; assert.equal((await e.codeBuy({ m: 'KRW-A', via: 'tk:st', id: 'a' }, s)).pos.id, 'a'); await tick(); const r = P.spLoad().lat.a; assert.ok(r[0] >= 520 && r[0] < 900, String(r)); assert.ok(r[1] >= 35 && r[1] < 300, String(r));
  await e.codeBuy({ m: 'KRW-A', via: 'hunt', id: 'h' }); await e.codeBuy({ m: 'KRW-A', via: 'tk:st', add: 1, id: 'd' }); how = 'no'; await e.codeBuy({ m: 'KRW-A', via: 'tk:st', id: 'n' }); how = 'ok'; e.cfg.mode = 'dry'; await e.codeBuy({ m: 'KRW-A', via: 'tk:st', id: 'y' }); e.cfg.mode = 'live'; e.roOn = true; await e.codeBuy({ m: 'KRW-A', via: 'tk:st', id: 'z' }); await tick();
  assert.deepEqual(Object.keys(P.spLoad().lat), ['a']);
  e.roOn = false; e.api.buyLimit = Object.assign(async () => { throw new Error('빗썸 거절'); }); e.api.__sp = 0; await assert.rejects(e.codeBuy({ m: 'KRW-A', via: 'desk', id: 'q' }), /빗썸 거절/);
  const b = P.latBands(P.latPairs([{ id: 'a', d: 1 }, { id: 'b', d: -1 }, { id: 'c', d: 2 }], { a: [100, 200], b: [4000, 1000] })); assert.deepEqual(b.map(x => x.xs.length), [1, 0, 1, 0]); assert.deepEqual(b.map(x => x.ko), ['2초 안', '2~5초', '5~10초', '10초 넘게']);
});
test('🧱 벽 앞 익절: 벽이 있어야 걸고 · 매수호가가 와야 팔림 · 사라지면 취소 · 남는 게 없으면 안 검', () => {
  const o = { e: 1000, tg: 1010, tick: () => 1, c2: 0.13 }, W = p => ({ fresh: true, ask: p ? [{ p, krw: 9e6 }] : [] });
  let r = P.wtStep(null, { ...o, bid: 1001, W: W(1006) }); assert.equal(r.st.q, 1005); assert.equal(P.wtStep(r.st, { ...o, bid: 1004, W: W(1006) }).hit, undefined); assert.equal(P.wtStep(r.st, { ...o, bid: 1005, W: W(1006) }).hit, 0.37);
  assert.equal(P.wtStep(r.st, { ...o, bid: 1003, W: W(0) }).st, null); assert.deepEqual(P.wtStep(r.st, { ...o, bid: 1003, W: { fresh: false } }).st, r.st);
  for (const p of [1003, 1011]) assert.equal(P.wtStep(null, { ...o, bid: 1001, W: W(p) }).st, null);
});
test('🧱 진짜 호가 흐름: 20초 버틴 벽 → 닿으면 한 줄 · 회의 보유는 안 봄 · 주문 함수 없음', () => {
  mem.clear(); P.spReset(); WL.wallClear(); const t = Date.now(), e = { cfg: on, st: { positions: [{ id: 'p', market: 'KRW-A', mode: 'live', via: 'tk:st', entry: 1000, target: 1010, openedAt: t }, { id: 'm', market: 'KRW-A', mode: 'live', via: 'meet', entry: 1000, target: 1010, openedAt: t }] } };
  const bk = (bid, wall) => ({ market: 'KRW-A', units: Array.from({ length: 15 }, (_, i) => ({ bid_price: bid - i, bid_size: 100, ask_price: bid + 1 + i, ask_size: bid + 1 + i === wall ? 90000 : 100 })) });
  for (let i = 0; i <= 25; i++) { const b = bk(1001, 1006), n = t + i * 1000; WL.wallFeed('KRW-A', b.units, n); P.spBook(e, b, n); } assert.deepEqual(P.spLoad().wall, {});
  const b = bk(1005, 1006); WL.wallFeed('KRW-A', b.units, t + 26e3); assert.equal(P.spBook(e, b, t + 26e3), 1); const w = P.spLoad().wall; assert.deepEqual(Object.keys(w), ['p']); assert.equal(w.p[0], 0.37); assert.equal(w.p[2], 26);
  assert.equal(P.wtPairs([{ id: 'p', a: Date.now() + 1e6, d: -0.5 }, { id: 'q', a: Date.now() + 1e6, d: 0.2 }, { id: 'old', a: 1, d: 1 }], P.spLoad()).map(x => `${x.x}/${x.cut}`).join(), '0.37/1,0.2/0');
  assert.doesNotMatch(read('app/js/yjspeed.js'), /\.buy\(|\.sell\(|\.close\(|sellLimit|\bLLM\b/);
});
test('🧪🪦 화면·설정·설치', () => {
  const M = Z.zlabModel({ cfg: S.settings(), trades: [] }), h = Z.zlabHtml(M), g = Z.zlabHtml(M, 'grave'); assert.match(h, /매수 지연 시간/); assert.match(h, /매도벽 1틱 앞 익절/); assert.match(g, /상관계수 0\.8/); assert.match(g, /직전 1~3분봉 저가 손절/); for (const id of ['cor8', 'low3']) assert.doesNotMatch(g, new RegExp(`data-id="${id}"`)); assert.doesNotMatch(h + g, /지금 못 그렸어요/);
  M.notes = [{ id: 'a', a: 5, d: 0.5 }, { id: 'b', a: 6, d: -0.7 }]; M.sp = { t0: 1, lat: { a: [300, 900], b: [400, 7000] }, wall: { b: [0.2, 900, 60] } }; const x = Z.zlabHtml(M); assert.match(x, /신호 → 접수 <b>300ms/); assert.match(x, /벽 앞 익절<\/td><td>1번/); assert.doesNotMatch(x, /지금 못 그렸어요/);
  for (const f of ['smallbuy', 'yjspeed']) { assert.match(read('app/js/simpass.js'), new RegExp(`${f}\\.js`)); assert.match(read('app/sw.js'), new RegExp(`js/${f}\\.js`)); } assert.match(read('app/index.html'), /name="meetSmall"/); assert.match(read('app/js/main.js'), /c\.meetSmall = /);
});
