// v228.243 🔄 지갑 5분 맞추기 · 📰 기찬 매수 직전만·45분 캐시
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), W = await import('../../app/js/walletchk.js'), N = await import('../../app/js/novagate.js'), A = await import('../../app/js/agents.js');
const pos = (c, qty, entry, o = {}) => ({ id: `${c}${o.via || ''}`, market: `KRW-${c}`, name: c, mode: 'live', qty, entry, cost: qty * entry, origQty: qty, origCost: qty * entry, stop: entry * 0.99, initStop: entry * 0.99, target: entry * 1.02, scalp: true, ...o });
const acc = o => [{ currency: 'KRW', balance: '100000', locked: '0' }, ...Object.entries(o).map(([c, q]) => ({ currency: c, balance: String(q), locked: '0', avg_buy_price: '1000' }))];
function eng(ps, wallets, o = {}) {
  let i = 0; const tg = [], closed = [], sold = [];
  const e = { cfg: { mode: 'live', feePct: 0.04 }, st: { positions: ps, orderIntents: [], ...o.st }, prices: {}, pxAt: {}, timer: 1, closing: new Set(), ui: { say() {} }, log() {}, save() { e.saves = (e.saves || 0) + 1; }, tick() { e.ticks = (e.ticks || 0) + 1; },
    pxFresh: m => e.prices[m] || 0, broker: { busy: () => false, seq: () => o.seq?.() ?? 1, sell: async (st, p) => { sold.push(p.market); return { qty: p.qty, proceeds: 1, avg: 1, fee: 0 }; } },
    api: { accounts: async () => { const w = wallets[Math.min(i++, wallets.length - 1)]; if (w instanceof Error) throw w; return w; }, orders: async () => o.orders || [], ticker: async ms => ms.map(m => ({ market: m, trade_price: 1000 })) },
    async close(p, why, px) { const f = await e.broker.sell(e.st, p, px, why); if (f.gone) { e.st.positions = e.st.positions.filter(x => x.id !== p.id); closed.push([p.market, why, !!f.dust]); } } };
  for (const p of ps) { e.prices[p.market] = p.entry; e.pxAt[p.market] = { at: Date.now() }; }
  W.wsInstall(e, { tg: t => tg.push(t), sleep: async () => {}, timer: false });
  return { e, tg, closed, sold, calls: () => i };
}
const SHOW = process.env.SHOW;
test('정상: 아무것도 안 바꾸고 알림 없음 (1% 안 차이 포함)', async () => {
  mem.clear(); const x = eng([pos('AAA', 10, 1000), pos('BBB', 5, 2000)], [acc({ AAA: 9.95, BBB: 5 })]), r = await x.e.walletSync();
  assert.equal(r.r, 'ok'); assert.deepEqual([r.fix, r.un, r.re], [[], [], []]); assert.equal(x.tg.length, 0); assert.equal(x.calls(), 1); assert.equal(x.e.st.positions[0].qty, 10); if (SHOW) console.log(W.wsTx(r));
});
test('불일치: 손으로 판 코인은 장부에서 빼고 · 일부 판 코인은 줄이고 · 모르는 코인은 알림만 · 주문은 0번', async () => {
  mem.clear(); const x = eng([pos('AAA', 10, 1000), pos('BBB', 20, 1000), pos('BBB', 10, 1000, { via: 'tk:x', tk: 1 }), pos('CCC', 7, 1000)], [acc({ BBB: 15, CCC: 7, ZZZ: 12, TINY: 2 })]), r = await x.e.walletSync();
  assert.deepEqual(x.closed, [['KRW-AAA', 'gone', false]]); assert.deepEqual(x.sold, []); const b = x.e.st.positions.filter(p => p.market === 'KRW-BBB'); assert.ok(Math.abs(b[0].qty - 10) < 1e-9 && Math.abs(b[1].qty - 5) < 1e-9); assert.ok(Math.abs(b[0].cost - 10000) < 1e-6); assert.equal(b[0].stop, 990);
  assert.deepEqual(r.un, [{ m: 'KRW-ZZZ', krw: 12000 }]); assert.equal(x.tg.length, 1); assert.match(x.tg[0], /AAA.*장부에서 뺐어요[\s\S]*BBB.*맞췄어요[\s\S]*ZZZ 약 12,000원.*팔지도 관리하지도/); assert.ok(!x.e.st.positions.some(p => p.market === 'KRW-ZZZ')); if (SHOW) { console.log(W.wsTx(r)); console.log(x.tg[0]); }
  await x.e.broker.sell({}, { market: 'q' }); assert.deepEqual(x.sold, ['q'], '매도 길은 원래대로'); x.tg.length = 0; await x.e.walletSync(Date.now() + 60e3); assert.equal(x.tg.length, 0, '같은 미등록 코인은 다시 안 알림');
});
test('지갑이 더 많으면 장부에 안 더함 (대표님 코인을 봇이 팔지 않게)', async () => {
  mem.clear(); const x = eng([pos('AAA', 10, 1000)], [acc({ AAA: 30 })]), r = await x.e.walletSync(); assert.equal(x.e.st.positions[0].qty, 10); assert.equal(r.un[0].krw, 20000); assert.match(x.tg[0], /앱 보유분 말고 더/);
  mem.clear(); S.save('dustLeft', { seed: 1, m: { 'KRW-DDD': { qty: 8 } } }); const y = eng([pos('AAA', 10, 1000)], [acc({ AAA: 10, DDD: 8 })]); assert.deepEqual((await y.e.walletSync()).un, [], '앱이 못 팔고 남긴 코인은 이미 앎');
});
test('조회 오류: 3번 다 실패·이상한 답이면 장부 그대로 · 2번 실패 뒤 성공은 정상', async () => {
  for (const bad of [new Error('timeout 13.1.1.1'), [], [{ currency: 'AAA', balance: '1' }], { error: 1 }, [{ currency: 'KRW', balance: 'x' }]]) {
    mem.clear(); const x = eng([pos('AAA', 10, 1000)], [bad]), r = await x.e.walletSync(); assert.equal(r.r, 'fail'); assert.equal(x.calls(), 3); assert.equal(x.e.st.positions[0].qty, 10); assert.equal(x.closed.length, 0); assert.doesNotMatch(x.tg[0], /13\.1/);
  }
  mem.clear(); const t = new Error('x'), y = eng([pos('AAA', 10, 1000)], [t, t, acc({ AAA: 10 })]), r = await y.e.walletSync(); assert.equal(r.r, 'ok'); assert.equal(r.tries, 3);
  mem.clear(); const z = eng([pos('AAA', 10, 1000)], [acc({}), t]); assert.equal((await z.e.walletSync()).r, 'fail', '다시 읽기 실패 → 안 고침'); assert.equal(z.e.st.positions.length, 1);
  mem.clear(); const w = eng([pos('AAA', 10, 1000)], [acc({}), acc({ AAA: 10 })]); assert.deepEqual((await w.e.walletSync()).fix, [], '잠깐 안 보인 것 → 안 고침'); assert.equal(w.e.st.positions.length, 1);
});
test('주문 중·주문 사이·여러 개 한꺼번에 사라짐은 바로 안 고침', async () => {
  mem.clear(); const a = eng([pos('AAA', 10, 1000)], [acc({})], { st: { orderIntents: [{ market: 'KRW-AAA' }] } }); await a.e.walletSync(); assert.equal(a.e.st.positions.length, 1);
  let s = 0; mem.clear(); const b = eng([pos('AAA', 10, 1000)], [acc({})], { seq: () => s++ }); assert.equal((await b.e.walletSync()).r, 'busy'); assert.equal(b.e.st.positions.length, 1);
  mem.clear(); const c = eng(['AAA', 'BBB', 'CCC'].map(k => pos(k, 10, 1000)), [acc({})]); assert.equal((await c.e.walletSync()).r, 'hold'); assert.equal(c.e.st.positions.length, 3); await c.e.walletSync(Date.now() + 300e3); assert.equal(c.e.st.positions.length, 0);
  mem.clear(); const d = eng([pos('AAA', 10, 1000, { tl: { id: 'u' } })], [acc({})]); await d.e.walletSync(); assert.equal(d.e.st.positions.length, 1, '걸어 둔 목표가 매도는 tplimit 이 맞춤');
});
test('5,000원 밑으로 남으면 찌꺼기로 적어 둠 · 모의 모드는 아무것도 안 함', async () => {
  mem.clear(); const a = eng([pos('AAA', 10, 1000)], [acc({ AAA: 3 })]); await a.e.walletSync(); assert.deepEqual(a.closed, [['KRW-AAA', 'gone', true]]); assert.equal(S.load('dustLeft', null).m['KRW-AAA'].qty, 3);
  const b = eng([pos('AAA', 10, 1000)], [acc({})]); b.e.cfg.mode = 'dry'; assert.equal(await b.e.walletSync(), null); assert.equal(b.calls(), 0);
});
test('감시 다시 등록: 빈 손절·목표는 채우고 있는 손절선은 안 건드림 · 멈춘 가격 감시는 깨움 · 모르는 매도 주문 알림', async () => {
  mem.clear(); const a = eng([pos('AAA', 10, 1000, { stop: 0, target: undefined }), pos('BBB', 10, 1000, { stop: NaN, initStop: null }), pos('CCC', 10, 1000, { stop: 1010 })], [acc({ AAA: 10, BBB: 10, CCC: 10 })]); a.e.pxAt['KRW-CCC'].at = 0;
  const r = await a.e.walletSync(), [p, q, c] = a.e.st.positions; assert.equal(p.stop, 990); assert.ok(p.target > 1000); assert.equal(q.stop, 988); assert.equal(c.stop, 1010); assert.equal(a.e.ticks, 1); assert.equal(a.e.rtForce, true); assert.equal(r.re.length, 3); assert.match(a.tg[0], /지훈에게 다시 맡겼어요/);
  assert.equal(W.wsGuard(pos('X', 1, 1000, { via: 'desk', dk: {}, target: null })), null); 
  mem.clear(); const b = eng([pos('AAA', 10, 1000)], [acc({ AAA: 10 })], { orders: [{ uuid: 'z', side: 'ask', market: 'KRW-AAA', created_at: '2026-12-01T00:00:00+09:00' }] }); await b.e.walletSync(); assert.match(b.tg[0], /앱이 안 건 매도 주문/); assert.equal(b.sold.length, 0);
});
test('실제 엔진: 지갑에 없는 보유는 일지에 수동 정리로 · 주문 0번', async () => {
  mem.clear(); const { Engine } = await import('../../app/js/engine.js'); assert.equal(typeof Engine.prototype.close, 'function');
  const e = Object.create(Engine.prototype); Object.assign(e, { cfg: { ...S.DEFAULT_SETTINGS, mode: 'live' }, st: { positions: [pos('AAA', 10, 1000, { openedAt: Date.now() - 6e5 })], orderIntents: [], day: { date: '', trades: 0, realized: 0 }, auto: {} }, prices: { 'KRW-AAA': 990 }, pxAt: { 'KRW-AAA': { at: Date.now() } }, ui: new Proxy({}, { get: () => () => {} }), breaker: { recordToolUse() {} }, timer: 1, llm: {}, save() {}, api: { accounts: async () => acc({}), orders: async () => [] } });
  let post = 0; e.broker = { live: true, busy: () => false, seq: () => 1, sell: async () => { post++; } };
  W.wsInstall(e, { tg: () => {}, sleep: async () => {}, timer: false }); const r = await e.walletSync(); assert.equal(post, 0); assert.equal(e.st.positions.length, 0); assert.equal(r.fix.length, 1);
  const J = await import('../../app/js/journal.js'), t = J.trades().at(-1); assert.equal(t.gone, true); assert.equal(t.why, 'gone');
});
// ── 📰 ─────
const art = (c, title, at = Date.now()) => ({ market: `KRW-${c}`, name: c, news: { title, src: 't', pub: at } }), P = c => ({ market: `KRW-${c}`, name: `코인${c}`, ticker: { price: 1000 } });
const cfg = { ...S.DEFAULT_SETTINGS, style: 'scalp' }, off = async () => { throw new Error('x'); };
const start = (llm, focus, picks) => A.nova(llm, { cfg, snap: { picks }, today: '2027-01-01', newsF: picks.map(p => p.market), newsFocus: focus, newsFetch: off });
const LLM = (score = 1) => { const q = []; return { q, ask: async r => { q.push(r); return { json: { score, view: '이유', evidence: [] }, usd: 0.0003 }; } }; };
test('기찬: 회의 시작 AI 0번 · 매수 직전 MISS 1번 → 45분 안 HIT · 시간 지나면 MISS · 기사 없으면 0원', async () => {
  mem.clear(); N.ngReset(); const L = LLM(), ps = [P('A'), P('B')], r = await start(L, [art('A', '코인A 대형 협력')], ps); assert.equal(L.q.length, 0); assert.equal(r.mode, 'code'); assert.equal(r.items[0].score, 0);
  const now = Date.now(), ctx = { cfg }, g = (p, t = now) => N.ngCheck({ llm: L, ctx, pick: p, now: t });
  const a = await g(ps[0]); assert.equal(a.kind, 'MISS'); assert.equal(a.score, 1); assert.ok(a.krw > 0); assert.equal(L.q[0].noThink, true); assert.equal(L.q[0].who, 'NOVA'); assert.match(L.q[0].user, /대형 협력/);
  const b = await g(ps[0], now + 14 * 60e3); assert.equal(b.kind, 'HIT'); assert.equal(b.krw, 0); assert.equal(L.q.length, 1); if (SHOW) console.log(a.line + '\n' + b.line);
  await start(L, [art('A', '코인A 대형 협력')], ps); assert.equal((await start(L, [art('A', '코인A 대형 협력')], ps)).items[0].score, 1, '저장 점수는 회의 점수에 0원으로'); assert.equal(L.q.length, 1);
  assert.equal((await g(ps[1])).kind, 'NONE'); assert.equal(L.q.length, 1);
  N.ngReset(); await start(L, [art('A', '코인A 대형 협력')], ps); assert.equal((await g(ps[0], now + 1000)).kind, 'HIT', '다시 켜도 저장된 것');
  assert.match(N.ngTx(), /HIT 2 · AI 새로 MISS 1/);
});
test('RSS 기사: 말풍선에 건수·제목 · 목록 그대로 · 저장해서 코드 매수 길도 큰 악재를 막음 · 못 받으면 이유 표시·지난 저장 유지', async () => {
  const { clBad } = await import('../../app/js/codelane.js'); mem.clear(); N.ngReset(); let sv = null; const ctx = { today: '2027-01-01', snap: { picks: [P('A'), P('B')] }, saveNews: x => { sv = x; } }, now = Date.now(), a = (c, t) => ({ id: t, title: t, source: 's', at: now, summary: '', url: 'u', market: c });
  const r = N.ngStart(ctx, { articles: [a('KRW-A', '코인A 해킹 피해 발생'), a('', '비트코인 소식')], status: [{ ok: true }] }); assert.match(r.summary, /RSS 기사 2건.*🔴 위험 낱말 1건.*해킹/); assert.equal(r.news.length, 2); assert.equal(r.news[0].sentiment, '악재');
  assert.ok(clBad('KRW-A', '코인A', sv, [])); assert.equal(clBad('KRW-B', '코인B', sv, []), ''); sv = null;
  const f = N.ngStart(ctx, { articles: [], status: [{ ok: false }] }, [{ err: 'HTTP 502' }]); assert.match(f.summary, /못 받았어요 \(HTTP 502\)/); assert.equal(sv, null);
});
test('캐시 무시: 시간·긴급 기사·±5% 급변만 · 분은 30~60 사이', () => {
  const now = Date.now(), c = { at: now - 20 * 60e3, px: 1000, ids: ['a1'], score: 1 }, s = (o, x = c) => N.ngStale(x, { now, px: 1000, ...o });
  assert.equal(s({}), ''); assert.equal(s({ arts: [{ id: 'z', title: '코인A 신규 협력' }] }), ''); assert.equal(s({ arts: [{ id: 'z', title: '코인A 거래지원 종료' }] }), '긴급 기사'); assert.equal(s({ arts: [{ id: 'a1', title: '코인A 거래지원 종료' }] }), '');
  assert.equal(s({ log: [{ m: 'x', at: now, sev: 'block' }] }), '긴급 기사'); assert.match(s({ jump: -5.2, px: 950 }), /5분/); assert.equal(s({ jump: 4.9 }), ''); assert.equal(N.ngStale({ ...c, at: now - 60e3, px: 950 }, { now, jump: -5.2, px: 951 }), '', '급변 뒤 이미 본 것'); assert.equal(s({}, { ...c, at: now - 46 * 60e3 }), '시간 지남');
  assert.equal(N.ngTtl({ ...N.NEWS_CACHE_CONFIG, ttlMin: 5 }), 30 * 60e3); assert.equal(N.ngTtl({ ...N.NEWS_CACHE_CONFIG, ttlMin: 500 }), 60 * 60e3);
  assert.equal(N.ngJump([{ at: now - 300e3, px: { m: 100 } }, { at: now - 900e3, px: { m: 50 } }], 'm', 106, now), 6);
});
test('큰 악재면 멈춤 · AI 오류·이상한 답은 0점으로 계속', async () => {
  const ps = [P('A')]; for (const [l, k, stop] of [[LLM(-2), 'MISS', true], [LLM(-1), 'MISS', false], [{ ask: async () => { throw new Error('529'); } }, 'FAIL', false], [{ ask: async () => ({ json: null }) }, 'FAIL', false]]) {
    mem.clear(); N.ngReset(); await start(l, [art('A', '코인A 소식')], ps); const r = await N.ngCheck({ llm: l, ctx: { cfg }, pick: ps[0] }); assert.equal(r.kind, k); assert.equal(r.stop, stop);
  }
});
// ── 회의 처음부터 끝까지 ─────
const M = await import('../../app/js/meetcode.js');
const pickR = over => ({ market: 'KRW-AAA', name: '에이', f: { chgToday: 3, trend1h: 'up', aboveVwap: true, rsi14: 60, atr: 5, atrPct: 0.5, macdHist: 1, ret24h: 3 }, q: 1, sim: { ref: true, pUp60m: 55 }, team: {}, ticker: { price: 1000, chg24h: 3, value24hKRW: 1e10 }, book: { imbalance: 0.4, spreadPct: 0.05 },
  sf: { price: 1000, ret5m: 0.4, ret15m: 0.6, ret30m: 0.8, ret60m: 1, posIn60mRangePct: 60, vsVwap60mPct: 0.3, value5mVsAvg: 2.5, upBars10m: 6, m5: { rsi14: 58, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 65, buyPct1: 66, paceX: 1.6, depthRatio: 1.4 },
  mx: { e1: 1, e5: 1, e15: 1, e60: 1, s1: 1, s5: 1, s15: 1, s60: 1, bb: 0.7, v5: 2.5, atr: 8, h15: [1018], h60: [1025], vt: 1020, sup: 992, w1: 0, w5: 0, r1h: 2, r4h: 3 }, obk: { a: Array.from({ length: 10 }, (_, i) => [1001 + i, 2e6]), b: Array.from({ length: 10 }, (_, i) => [1000 - i, 3e7]), sp: 0.1 }, ...over });
const run = async ({ nova = 0, title = '에이 대형 협력', bids = null } = {}) => {
  mem.clear(); M._mcReset(); N.ngReset(); const P = [pickR(bids ? { obk: bids } : {})], calls = [], reqs = [], said = [];
  const ans = { CONS: { verdict: 'approve', reasons: '민호', risk_codes: [], stop: 0, target: 0, size: 1, premortem: '급락', hard: '' }, ACE: { verdict: 'approve', confidence: 80, size: 1, stop: 0, target: 0, reason: 'r', premortem: 'p', risk_codes: [], risk_evidence: '', summary: '삼' }, NOVA: { score: nova, view: '기사 이유', evidence: [] }, VIBE: { regime: 'risk_on', summary: 'v', evidence: [], items: [] } };
  const llm = { ready: true, ask: async q => { calls.push(q.who); reqs.push(q); return { json: structuredClone(ans[q.who] || { summary: '', items: P.map(p => ({ market: p.market, score: 2, view: '', evidence: [] })), mood: '', tags: [] }), text: '', model: q.model }; } };
  const cfg = { ...S.DEFAULT_SETTINGS, aceSign: 'haiku', style: 'scalp', meetCode: 'on', mode: 'dry', claudeKey: '', prescan: false };
  const ctx = { cfg, snap: { at: new Date().toISOString(), market: { btcChg24h: 1 }, picks: P }, weights: { TARO: { n: 0, w: 1 } }, day: { trades: 0, realized: 0, startEquity: 1e6 }, openCount: 0, today: '2026-12-31', minutesLeft: 300, needConf: 50, zenOff: true, newsFetch: async () => { throw new Error('x'); }, communityFetch: async () => { throw new Error('x'); }, newsFocus: title ? [art('AAA', title)] : [], tapeRead: async () => ({ summary: '체결', items: [{ market: 'KRW-AAA', score: 2, view: '', evidence: [] }], data: { 'KRW-AAA': P[0].tape } }) };
  const r = await A.runResearch(llm, ctx, { say: (w, t) => said.push([w, t]), busy: () => {}, note: () => {}, recall: () => [] });
  return { r, calls, reqs, said, ctx };
};
test('회의 끝까지: 기찬은 민호 다음·승우 바로 앞 한 번 · 점수가 승우 5줄에 · 큰 악재면 승우 안 부름 · 코드에서 막히면 기찬도 안 부름', async () => {
  const a = await run({ nova: 1 }), c = a.calls; assert.equal(a.r.decision, 'BUY', JSON.stringify(a.said.slice(-5))); assert.equal(c.filter(x => x === 'NOVA').length, 1, c.join()); assert.ok(c.indexOf('NOVA') > c.indexOf('CONS') && c.indexOf('NOVA') === c.indexOf('ACE') - 1, c.join()); const u = a.reqs.find(q => q.who === 'ACE').user; assert.match(u, /뉴스 \+1점/); assert.equal(u.split('\n').length, 5);
  const b = await run({ nova: -2, title: '에이 악소문 확산' }); assert.equal(b.r.decision, 'HOLD'); assert.match(b.r.riskWhy, /큰 악재/); assert.ok(!b.calls.includes('ACE'));
  const d = await run({ title: '에이 해킹 피해 발생' }); assert.equal(d.r.decision, 'HOLD'); assert.ok(!d.calls.includes('ACE') && !d.calls.includes('NOVA'), d.calls.join());
  const e = await run({ bids: { a: [[1001, 2e6], [1002, 2e6], [1003, 9e7], [1004, 2e6], [1005, 2e6], [1006, 2e6], [1007, 2e6], [1008, 2e6]], b: [[1000, 3e7], [999, 3e7], [998, 3e7]], sp: 0.1 } }); assert.equal(e.r.reason, 'risk'); assert.ok(!e.calls.includes('NOVA'), e.calls.join());
});
test('연결: 승우 앞·대기 작전 앞에서만 부름 · 파일 목록 · 안전선 파일 그대로', () => {
  const s = readFileSync('app/js/agents.js', 'utf8'); assert.equal(s.match(/await novaLast\(/g).length, 2); const i = s.indexOf('await novaLast('); assert.ok(i > s.indexOf("const veto = (!!au?.live && au.act === 'N') || cf;") && i < s.indexOf('const aReq = skip ? null'));
  for (const f of ['walletchk', 'novagate']) assert.ok(readFileSync('app/sw.js', 'utf8').includes(`'js/${f}.js'`)); assert.match(readFileSync('app/js/main.js', 'utf8'), /wsInstall\(engine/);
  assert.doesNotMatch(readFileSync('app/js/walletchk.js', 'utf8'), /sellMarket|sellLimit|buyMarket|buyLimit|\.cancel\(/);
});
