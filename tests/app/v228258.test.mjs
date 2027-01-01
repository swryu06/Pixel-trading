// v228.258 🚦 거절 2단계: 절대 차단 4개 · 나머지는 6,000원 통과 · 꼬리표 · 성적 경고
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), K = await import('../../app/js/acesign.js'), W = await import('../../app/js/twotier.js'), B = await import('../../app/js/smallbuy.js'), G = await import('../../app/js/simgate.js'), A = await import('../../app/js/agents.js'), T = await import('../../app/js/techrun.js'), F = await import('../../app/js/yjfinal.js'), C = await import('../../app/js/codebuy.js'), D = await import('../../app/js/meetcode.js');
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const ON = { aceSign: 'code', meetCode: 'on', ksVote: 'on', meetEase: 'on', meetSmall: 'on', twoTier: 'on', mode: 'live' }, P3 = { DIANA: 1, LEVI: 1, NOVA: 1 };
const sign = (parts = P3, o = {}, io = {}) => K.ksSign({ cfg: ON, hk: { verdict: 'approve', mc: { verdict: 'PASS', k: 1, why: [] } }, pick: { market: 'KRW-A', ticker: { price: 100 }, sf: {} }, row: { cnK: Object.values(parts).filter(x => x > 0).length, parts }, score: 3, need: 1.25, conf: 50, J: { F: { spread: 0.05 } }, ...o }, { bad: () => [], held: async () => ({ n: 0, names: [] }), ...io });
test('회의: 애매한 거절은 6,000원 + 이유 꼬리표 · 걸린 것 없으면 평소 크기', async () => {
  const ok = async (tt, ...a) => { const r = await sign(...a); assert.equal(r.a.decision, 'BUY', r.a.summary); assert.equal(r.tt, tt); assert.equal(r.log.tt, tt); assert.ok(r.a.size_multiplier <= 1); if (tt) assert.match(r.a.summary, /6,000원/); return r; };
  const c = await ok(undefined); assert.equal(c.a.size_multiplier, 1);
  await ok('cheer', { LEVI: 1 }); await ok('levi', { ...P3, LEVI: 0, VIBE: 1 }); await ok('cheer', { DIANA: 1, TAPE: 1, LEVI: 1 });
  await ok('score', { ...P3, VIBE: 1 }, { score: 1.3 }, { bad: () => ['DIANA', 'NOVA'] });
  await ok('hot', P3, { pick: { market: 'KRW-A', ticker: { price: 1 }, sf: { ret30m: 2 } } }); await ok('same', P3, {}, { held: async () => ({ n: 2, names: ['B', 'C'] }) });
  const r = await ok('cheer', { LEVI: 1 }, { hk: { verdict: 'approve', mc: { verdict: 'REDUCE', k: 0.5, minOnly: true, why: ['민호 반대'] } } }); assert.equal(r.a.size_multiplier, 0.5);
});
test('회의: 절대 차단·가진 코인·점수 기준 아래는 그대로 거절 · 호가·매도벽은 서진만 봄', async () => {
  const no = async (...a) => { const r = await sign(...a); assert.equal(r.a.decision, 'HOLD', r.a.summary); assert.equal(r.tt, undefined); };
  await no(P3, { hk: { verdict: 'reject', mc: { verdict: 'REJECT', why: ['큰 악재'] } } }); await no(P3, { hk: { verdict: 'approve', mc: { verdict: 'REJECT', why: ['호가 차이 0.3%'] } } }); await no({ LEVI: 1 }, { hk: { verdict: 'approve', floor: 'x', mc: { verdict: 'PASS' } } });
  await no(P3, {}, { held: async () => ({ dup: true }) }); await no(P3, { score: 1 }); await no(P3, { score: null });
  const J = { F: { spread: 0.3 }, bear: { wall: { distPct: 0.3, x: 4 } } }; assert.equal((await sign(P3, { J })).a.decision, 'BUY'); await no(P3, { J, hk: { verdict: 'approve' } }); // 서진 코드가 못 돌았으면 승우가 봄
  const v = (o = {}) => D.decide_risk_verdict({ spread: 0.1, bids: 3e5, orderKRW: 1e5, ...o }).verdict;
  assert.deepEqual([v(), v({ spread: 0.25 }), v({ bids: 19e4 }), v({ bear: { wall: { distPct: 0.5, x: 3 } } }), v({ hv: '해킹 발생' })], ['PASS', 'REJECT', 'REJECT', 'REJECT', 'REJECT']);
});
test('끔 · 6,000원 장치 끔 · 직접 주문이면 예전 거절', async () => {
  for (const x of [{ twoTier: 'off' }, { meetSmall: 'off' }, { mode: 'hand' }]) { const r = await sign({ LEVI: 1 }, { cfg: { ...ON, ...x } }); assert.equal(r.a.decision, 'HOLD'); }
  const pk = { market: 'KRW-A', name: 'A', sf: { ret30m: 3 } }, ctx = cfg => ({ cfg, snap: { scalpRef: 1, picks: [pk] }, dpr: { via: 'meet' } });
  assert.equal(G.chaseCut(ctx(ON)).length, 0); assert.equal(G.chaseCut(ctx({ ...ON, twoTier: 'off' })).length, 1); assert.equal(G.chaseCut(ctx({ ...ON, aceSign: 'haiku' })).length, 1);
});
test('순서: 깨끗한 후보 먼저 (추격·찬성 2명은 뒤)', () => {
  const o = { cfg: ON, need: 1.25, spread: 0.05 }, row = parts => ({ total: 3, parts, cnK: Object.values(parts).filter(x => x > 0).length });
  assert.equal(K.ksLike(row(P3), { ...o, pick: { sf: {} } }, []), true); assert.equal(K.ksLike(row(P3), { ...o, pick: { sf: { ret30m: 2 } } }, []), false); assert.equal(K.ksLike(row({ DIANA: 1, LEVI: 1 }), o, []), false);
});
test('꼬리표: 기다렸다 살 때도 6,000원 · 승우 성적과 안 섞음', () => {
  class X { scalpGo(w, p) { return p; } propose(r) { return r; } inspVeto() { return 'no'; } } K.ksInstall(X); B.sbInstall(X); const x = new X(); x.cfg = ON;
  const p = x.scalpGo({ approved: true, ks: 1, tt: 'hot', m6: 1 }, {}); assert.equal(p.nc6, 2); const r = x.propose({ via: 'wait', pick: p }); assert.equal(r.ai.tt, 'hot'); assert.equal(B.sbWeak(r), true); assert.equal(x.inspVeto(r), null); assert.equal(x.inspVeto({}), 'no');
  const w = A.waitBase({ market: 'KRW-A', name: 'A', pick: { ticker: { price: 100 } }, ace: { ks: 1, decision: 'BUY' }, ai: { mc6: 1, tt: 'levi' } }, 99, 100, 'GUARD', 1, true); assert.equal(w.tt, 'levi'); assert.equal(w.m6, 1);
  assert.equal(K.ksSum([{ at: new Date().toISOString(), mode: 'live', pct: -1, ai: { ks: 1, tt: 'hot' } }], { since: 0 }).n, 0);
});
// ── 유진 ──
const NOW = Date.now(), kst = t => new Date(t + 9 * 3600e3).toISOString().slice(0, 19);
const bars = f => Array.from({ length: 40 }, (_, i) => { const t = Math.floor(NOW / 60e3) * 60e3 - (40 - i) * 60e3; return { t: kst(t), o: 100, h: 100, l: 100, c: f(i), v: 1 }; });
const rt = (sp = 0.05, bid = 103) => ({ ob: { 'KRW-A': { at: NOW, sp, bid, ask: bid * 1.0005, bd: 1e9 } }, coinAt: {}, famAt: {}, why: {}, B: { 'KRW-A': { at: NOW, bars: bars(() => 100) } } });
test('유진: 급등 추격·호가 0.15~0.25%는 이유만 담음 · 0.25%↑·보유 중은 막음 · 예전 길은 그대로', () => {
  const e = { cfg: { ...S.DEFAULT_SETTINGS, mode: 'live' }, st: { positions: [], day: {} }, prices: {} }, no = (R, soft, x = e) => T.tkNo(x, T.tkLoad(), R, { id: 'st', m: 'KRW-A' }, NOW, soft);
  let s = []; assert.equal(no(rt(), s), ''); assert.deepEqual(s, ['surge']); assert.match(no(rt(), null), /급등 추격/);
  s = []; assert.equal(no(rt(0.2, 100), s), ''); assert.deepEqual(s, ['spread']); assert.match(no(rt(0.2, 100), null), /호가 차이/); assert.match(no(rt(0.25, 100), []), /호가 차이/);
  const h = { ...e, st: { day: {}, positions: [{ market: 'KRW-A', via: 'desk', mode: 'live' }] } }; assert.match(no(rt(), [], h), /보유/);
});
test('유진 관문: 이유 이름 · 연속 손실 쉼만 black', async () => {
  F.yfSt(); const g = (o, tr = []) => F.yfGate({ cfg: { tkFlow55: 'on', yjBlack: 'on', mode: 'live' } }, 'KRW-A', tr, NOW, o); assert.equal((await g({ b: 40 })).k, 'flow'); assert.equal((await g({ b: 60 })).k, undefined);
  const L = [1, 2, 3].map(i => ({ via: 'tk:st', market: 'KRW-A', pct: -1, mode: 'live', at: new Date(NOW - i * 60e3).toISOString() })); assert.equal((await g({ b: 60 }, L)).k, 'black');
});
const jr = (n, pct, o = {}) => Array.from({ length: n }, (_, i) => ({ at: new Date(2e12 + i * 1e3).toISOString(), mode: 'live', pct, ai: { tt: 'flow', ...o } }));
test('성적 경고: 20건부터 10건마다 · 기준보다 나쁠 때만 · 늘어난 거래만 · 끄면 새로', () => {
  mem.clear(); const sent = [], e = { cfg: { ...ON }, ui: { say() {} } }, tick = now => W.ttTick(e, now, { tg: t => sent.push(t) }); tick(1.9e12);
  S.save('journal', [...jr(19, -0.2), ...jr(30, -1, { tt: undefined })]); tick(2.1e12); assert.equal(sent.length, 0);
  S.save('journal', [...jr(10, -0.2), ...jr(10, -0.3, { ks: 1, tt: 'levi' })]); tick(2.1e12); tick(2.1e12 + 1); assert.equal(sent.length, 1); assert.match(sent[0], /20건이 1만원당 -25원/); assert.match(sent[0], /회의 10건 -30원 · 유진 10건 -20원/); assert.match(sent[0], /헌재 0점/);
  S.save('journal', jr(30, 0.1)); tick(2.1e12 + 2); assert.equal(sent.length, 1); S.save('journal', jr(40, -0.1)); tick(2.1e12 + 3); assert.equal(sent.length, 2); assert.match(W.ttLine(ON, jr(40, -0.1)), /40\/20건/);
  e.cfg.twoTier = 'off'; tick(2.2e12); assert.equal(W.ttSt().since, undefined); assert.equal(W.ttLine(e.cfg, []), '');
});
test('연결: 설정 · AI 0원 · 하준 제외', () => {
  assert.equal(S.DEFAULT_SETTINGS.twoTier, 'on'); const ag = read('app/js/agents.js'), cb = read('app/js/codebuy.js');
  assert.equal(ag.split('novaLast(llm, ctx, pick, io, !!ksK?.tt)').length, 3); assert.match(ag, /budget: free \|\| budgetOut/); assert.match(cb, /g\.k !== 'black' && o\.via !== 'hunt' && ttOn/); assert.match(cb, /!add && !!o\.sm/);
  for (const [f, r] of [['app/index.html', /<select name="twoTier"><option value="on">/], ['app/js/main.js', /c\.twoTier = f\.elements\.twoTier/], ['app/js/settingsui.js', /twoTier: \['crew'/], ['app/js/proofboard.js', /'twoTier'/], ['app/sw.js', /js\/twotier\.js/]]) assert.match(read(f), r, f);
});
// 실제 codeBuy 길
const { Engine } = await import('../../app/js/engine.js'); void C;
function engine(cfg = {}) {
  const eq = 1e6, buys = [], e = new Engine(new Proxy({}, { get: () => () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, capitalKRW: eq, maxPositionPct: 10, yjNight: 'off', tkFlow55: 'on', yjBlack: 'on', twoTier: 'on', yjAlways: 'off', ...cfg });
  Object.assign(e.st, { kill: false, pending: null, cash: eq, waits: [], positions: [], orderIntents: [], coinBase: {} }); Object.assign(e.st.day, { aiKRW: 0, realized: 0, trades: 0 });
  e.equity = () => eq; e.block = () => ''; e.codeNo = () => ''; e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.broker = { live: true, cashKRW: async () => eq, leftover: () => [], buy: async (st, m, krw, px) => { buys.push(krw); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  const tk = (n, b) => Array.from({ length: n }, (_, i) => ({ timestamp: Date.now() - i * 100, trade_price: 100, trade_volume: 1, ask_bid: i < b ? 'BID' : 'ASK' }));
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [], ticks: async () => tk(20, e.bid ?? 2) }; e.sspPlanBuy = () => null; e.makerPre = () => null; return { e, buys };
}
test('codeBuy: 데스크·기술은 6,000원 + 꼬리표 · 하준은 거절 · 연속 손실 쉼은 거절 · 체결 좋으면 평소 크기 · 끔이면 거절', async () => {
  const o = { m: 'KRW-A', name: 'A', px: 1000, stopPct: 0.8, targetPct: 1.5, sizeK: 0.5, scalp: false }; mem.clear();
  for (const via of ['desk', 'sqzh']) { const { e, buys } = engine(), r = await e.codeBuy({ ...o, via }, Date.now()); assert.equal(buys[0], 6000, via + JSON.stringify(r)); assert.equal(r.pos.ai.tt, 'flow'); }
  { const { e, buys } = engine(), r = await e.codeBuy({ ...o, via: 'tk:st', yf: 1, sm: 1, ai: { tt: 'surge,flow' }, extra: () => ({ tk: { id: 'st', v: 'B' } }) }, Date.now()); assert.equal(buys[0], 6000); assert.equal(r.pos.ai.tt, 'surge,flow'); assert.equal(r.pos.tk.adNo, 1); }
  { const { e, buys } = engine(), r = await e.codeBuy({ ...o, via: 'hunt' }, Date.now()); assert.match(r.no, /매수 체결/); assert.equal(buys.length, 0); }
  { const { e, buys } = engine({ twoTier: 'off' }), r = await e.codeBuy({ ...o, via: 'desk' }, Date.now()); assert.match(r.no, /매수 체결/); assert.equal(buys.length, 0); }
  { const { e, buys } = engine(); e.bid = 19; const r = await e.codeBuy({ ...o, m: 'KRW-B', via: 'desk' }, Date.now()); assert.ok(buys[0] > 6000, JSON.stringify(r)); assert.equal(r.pos.ai?.tt, undefined); }
  S.save('journal', [1, 2, 3].map(i => ({ via: 'desk', market: 'KRW-A', pct: -1, mode: 'live', at: new Date(Date.now() - i * 60e3).toISOString() }))); { const { e, buys } = engine(), r = await e.codeBuy({ ...o, via: 'desk' }, Date.now()); assert.match(r.no, /연속 손실/); assert.equal(buys.length, 0); }
});
