// v228.260 🔁 유진 6,000원 상시 가동 (eugene_6k_always) · 🏎 시완 신호 패스트트랙 (fasttrack_6k)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), K = await import('../../app/js/acesign.js'), W = await import('../../app/js/twotier.js'), B = await import('../../app/js/smallbuy.js'), T = await import('../../app/js/techrun.js'), FT = await import('../../app/js/fasttrack.js'), SX = await import('../../app/js/setups.js');
const { Engine } = await import('../../app/js/engine.js'); await new Promise(r => setTimeout(r, 400)); // 밖에서 감싸기가 다 붙을 때까지
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const ON = { aceSign: 'code', meetCode: 'on', ksVote: 'on', meetEase: 'on', meetSmall: 'on', twoTier: 'on', yjAlways: 'on', fastTrack: 'on', mode: 'live' }, P3 = { DIANA: 1, LEVI: 1, NOVA: 1 };
const sign = (o = {}, io = {}) => K.ksSign({ cfg: ON, hk: { verdict: 'approve', mc: { verdict: 'PASS', k: 1, why: [] } }, pick: { market: 'KRW-A', ticker: { price: 100 }, sf: {}, sim: { pass: true } }, row: { cnK: 3, parts: P3 }, score: 1, need: 1.25, conf: 50, J: { F: { spread: 0.05 } }, ...o }, { bad: () => [], held: async () => ({ n: 0, names: [] }), full: () => false, ...io });
test('회의: 시완 신호를 지나면 기준 아래도 6,000원 · 안 지났으면·끄면·치명 위험·보유 중은 거절', async () => {
  const r = await sign(); assert.equal(r.a.decision, 'BUY', r.a.summary); assert.equal(r.tt, 'low'); assert.match(r.a.summary, /점수가 기준 아래 → 막지 않고 6,000원/);
  const no = async (...a) => assert.equal((await sign(...a)).a.decision, 'HOLD');
  await no({ pick: { market: 'KRW-A', ticker: { price: 100 }, sf: {}, sim: { pass: false } } }); await no({ cfg: { ...ON, fastTrack: 'off' } }); await no({ hk: { verdict: 'approve', mc: { verdict: 'REJECT', why: ['호가 차이 0.3%'] } } }); await no({}, { held: async () => ({ dup: true }) }); await no({ score: null });
});
test('회의: 1시간 5번을 채우면 소액만 쉼 · 평소 크기 결재는 그대로', async () => {
  const r = await sign({}, { full: () => true }); assert.equal(r.a.decision, 'HOLD'); assert.match(r.a.summary, /1시간에 5번/); assert.equal(r.tt, undefined);
  assert.equal((await sign({ score: 3 }, { full: () => true })).a.decision, 'BUY');
  const now = Date.now(), k = { ks: 1 }, ps = [1, 2, 3].map(i => ({ id: 'p' + i, mode: 'live', ai: k, openedAt: now - i * 60e3 })), tr = [...[0, 1].map(() => ({ pid: 'x', mode: 'live', ai: k, opened: new Date(now - 9e5).toISOString() })), { pid: 'y', mode: 'live', ai: k, opened: new Date(now - 7e6).toISOString() }, { pid: 'z', mode: 'live', via: 'tk:st', opened: new Date(now).toISOString() }];
  assert.equal(W.ftCount(ps, tr, 'live', now), 4); assert.equal(W.ftCount(ps, tr, 'dry', now), 0);
});
// ── 엔진 길: propose ──
function eng(cfg = {}, bars = true) {
  const eq = 1e6, buys = [], says = [], e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (w, t) => says.push(t) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, capitalKRW: eq, maxPositionPct: 10, yjNight: 'off', tkFlow55: 'on', yjBlack: 'on', ...ON, ...cfg });
  Object.assign(e.st, { kill: false, pending: null, cash: eq, waits: [], positions: [], orderIntents: [], coinBase: {} }); Object.assign(e.st.day, { aiKRW: 0, realized: 0, trades: 0 });
  e.equity = () => eq; e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.broker = { live: true, cashKRW: async () => eq, leftover: () => [], buy: async (st, m, krw, px) => { buys.push(krw); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [], ticks: async () => Array.from({ length: 20 }, (_, i) => ({ timestamp: Date.now() - i * 100, trade_price: 100, trade_volume: 1, ask_bid: i < (e.bid ?? 2) ? 'BID' : 'ASK' })) }; e.sspPlanBuy = () => null; e.makerPre = () => null; void bars; return { e, buys, says };
}
test('패스트트랙: 대기(⏱🪝🔬⏳)·📏 점검을 안 하고 바로 6,000원 결재 · 소액이 아니거나 끄면 예전 그대로', async () => {
  class X {
    constructor(cfg) { this.cfg = { ...ON, ...cfg }; this.st = {}; this.ok = 0; this.L = []; this.ui = { say: (w, t) => this.L.push(t) }; }
    save() {} heldOf() { return this.held || null; } async approve() { this.ok++; } tick() {} cycle() {}
    v196Pre(r) { if (this.v && this.v !== 'x') { this.ui.say('G', '안 삽니다'); return this.v; } r.cfd = { v: 1 }; return this.autoOn ? 'lowconf' : ''; }
    async lateCheck(r, now, o = {}) { return o.noWait ? null : 'driftwait'; } chaseStart() { return true; } sprCheck() { return { skip: 1 }; }
    async propose(r) { const v = this.v196Pre(r); if (v) return v; const l = await this.lateCheck(r); if (l) return l; if (this.sprCheck(r.pick)?.skip) return 'spr'; this.st.pending = { market: r.market, ai: r.ai, dip: { d: 0.3 } }; if (this.chaseStart(r)) return 'chase'; return 'buy'; }
  }
  FT.ftInstall(X); const go = async (cfg, r = {}, o = {}) => { const x = new X(cfg); x.autoOn = true; Object.assign(x, o); const res = { market: 'KRW-A', name: 'A', pick: {}, ai: { ks: 1, tt: 'levi' }, ...r }; return { x, res, out: await x.propose(res) }; };
  const a = await go(); assert.equal(a.out, 'buy'); assert.equal(a.x.ok, 1); assert.equal(a.x.st.pending.dip, undefined); assert.equal(a.res.ai.tag, 'fasttrack_6k'); assert.ok(!a.x.L.includes('안 삽니다')); assert.deepEqual(a.x.sprCheck(a.res.pick), { skip: 1 });
  const b = await go({}, {}, { v: 'rdrop' }); assert.equal(b.out, 'buy'); assert.equal(b.res.ai.tt, 'levi,rd'); assert.equal((await go({}, {}, { v: 'sufar' })).out, 'sufar'); assert.equal((await go({}, { plan: { su: 'z', suRaw: 9 } }, { v: 'rdrop' })).out, 'rdrop');
  const w = await go({}, { via: 'wait', ai: {}, pick: { tt: 'hot' } }); assert.equal(w.res.ai.tag, 'fasttrack_6k');
  for (const c of [await go({ fastTrack: 'off' }), await go({}, { ai: { ks: 1 } }), await go({}, {}, { held: {} })]) { assert.equal(c.out, 'lowconf'); assert.equal(c.x.ok, 0); assert.equal(c.res.ai.tag, undefined); }
});
test('설치: 진짜 엔진에 붙음', () => { assert.equal(Engine.prototype.__ftIn, 1); assert.equal(Engine.prototype.sbInst, 1); void B; });
// ── 유진 ──
const NOW = Date.now(), kst = t => new Date(t + 9 * 3600e3).toISOString().slice(0, 19);
const bars = Array.from({ length: 40 }, (_, i) => ({ t: kst(Math.floor(NOW / 60e3) * 60e3 - (40 - i) * 60e3), o: 100, h: 100, l: 100, c: 100, v: 1 }));
const rt = (sp = 0.05) => ({ ob: { 'KRW-A': { at: NOW, sp, bid: 100, ask: 100.05, bd: 1e9 } }, coinAt: {}, famAt: {}, why: {}, B: { 'KRW-A': { at: NOW, bars } } });
test('유진: 꺼 둔 신호·3일 꺼짐·손절 뒤 쉼은 이유만 · 보유 중·0.25%↑·보유 한도·비상 정지는 막음 · 끄면 예전', () => {
  mem.clear(); const E = (cfg = {}, st = {}) => ({ cfg: { ...S.DEFAULT_SETTINGS, mode: 'live', ...cfg }, st: { positions: [], day: {}, ...st }, prices: {} }), no = (e, R, id = 'st', g = T.tkLoad()) => { const s = []; return [T.tkNo(e, g, R, { id, m: 'KRW-A' }, NOW, s), s]; };
  assert.deepEqual(no(E(), rt(), 'wall'), ['', ['off']]); assert.match(no(E({ yjAlways: 'off' }), rt(), 'wall')[0], /꺼 둔/); assert.match(no(E({ twoTier: 'off' }), rt(), 'wall')[0], /꺼 둔/); assert.match(T.tkNo(E(), T.tkLoad(), rt(), { id: 'wall', m: 'KRW-A' }, NOW), /꺼 둔/); // 이유 담을 곳이 없으면(연습 비교) 예전
  const c = { ...rt(), coinAt: { 'KRW-A': NOW + 6e5 } }; assert.deepEqual(no(E(), c), ['', ['cool']]); assert.match(no(E({ yjAlways: 'off' }), c)[0], /쉼/);
  assert.match(no(E(), rt(0.25))[0], /호가 차이/); assert.match(no(E({}, { kill: true }), rt())[0], /멈춤/); assert.match(no(E({}, { positions: [{ market: 'KRW-A', via: 'desk', mode: 'live' }] }), rt())[0], /보유/);
  assert.match(no(E({}, { positions: Array.from({ length: 10 }, (_, i) => ({ market: 'KRW-' + i, via: 'tk:ema', mode: 'live' })) }), rt())[0], /보유 10개/); assert.match(no(E({}, { day: { tkN: 120 } }), rt())[0], /120번/);
});
test('codeBuy: 연속 손실 쉼·손절 쿨다운·호가 한 칸 큼도 6,000원 + 꼬리표 · 손절선은 안 넓힘 · 하준·끔은 예전', async () => {
  const o = { m: 'KRW-A', name: 'A', px: 1000, stopPct: 0.8, targetPct: 1.5, sizeK: 0.5, scalp: false, via: 'tk:st' }; mem.clear();
  S.save('journal', [1, 2, 3].map(i => ({ via: 'tk:st', market: 'KRW-A', pct: -1, why: 'stop', mode: 'live', at: new Date(Date.now() - i * 60e3).toISOString() })));
  { const { e, buys } = eng(), r = await e.codeBuy({ ...o }, Date.now()); assert.equal(buys[0], 6000, JSON.stringify(r)); assert.equal(r.pos.ai.tag, 'eugene_6k_always'); assert.match(r.pos.ai.tt, /cool/); assert.match(r.pos.ai.tt, /black/); }
  { const { e, buys } = eng({ yjAlways: 'off' }), r = await e.codeBuy({ ...o }, Date.now()); assert.ok(r.no); assert.equal(buys.length, 0); }
  { const { e, buys } = eng(); e.bid = 19; const r = await e.codeBuy({ ...o, via: 'hunt' }, Date.now()); assert.ok(r.no, JSON.stringify(r)); assert.equal(buys.length, 0); }
  { const { e, buys } = eng({ dailyLossPct: 5 }); e.st.kill = true; const r = await e.codeBuy({ ...o }, Date.now()); assert.ok(r.no); assert.equal(buys.length, 0); }
  { const { e, buys } = eng(); e.st.day.startEquity = 1e6; e.st.day.realized = -2e5; const r = await e.codeBuy({ ...o }, Date.now()); assert.ok(r.no); assert.equal(buys.length, 0); }
  mem.clear(); { const { e, buys } = eng(); e.bid = 19; const r = await e.codeBuy({ ...o, m: 'KRW-B', stopPct: 0.8, tick: 12 }, Date.now()); assert.equal(buys[0], 6000, JSON.stringify(r)); assert.match(r.pos.ai.tt, /tick/); assert.ok(Math.abs((1 - r.pos.stop / r.pos.entry) * 100 - 0.8) < 0.01); }
  { const { e, buys } = eng(); e.bid = 19; const r = await e.codeBuy({ ...o, m: 'KRW-C' }, Date.now()); assert.ok(buys[0] > 6000); assert.equal(r.pos.ai?.tag, undefined); } // 걸린 것 없으면 평소 크기 · 꼬리표 없음
});
test('따로 집계: 꼬리표 vs 기존 · 카드 표', () => {
  const at = new Date(2e12).toISOString(), t = (pct, o) => ({ at, mode: 'live', pct, ...o }), J = [t(1, { via: 'tk:st', ai: { tt: 'off', tag: 'eugene_6k_always' } }), t(-0.5, { via: 'tk:st' }), t(-0.2, { ai: { ks: 1, tt: 'low', tag: 'fasttrack_6k' } }), t(0.4, { ai: { ks: 1 } }), t(3, { via: 'hunt' })], g = W.tagStat(J, 'live');
  assert.deepEqual([g.yj.nw.n, g.yj.nw.per, g.yj.old.n, g.yj.old.per, g.ft.nw.per, g.ft.old.per], [1, 100, 1, -50, -20, 40]);
  mem.clear(); S.save('twoTierSt', { since: 1, step: 0, tg0: 1 }); assert.match(W.ttLine(ON, J), /유진 상시 6,000원<\/td><td>1<\/td><td>100%<\/td><td>\+100원/); assert.doesNotMatch(W.ttLine({ ...ON, yjAlways: 'off', fastTrack: 'off' }, J), /<table/);
});
test('연결: 설정 · 파일', () => {
  assert.equal(S.DEFAULT_SETTINGS.yjAlways, 'on'); assert.equal(S.DEFAULT_SETTINGS.fastTrack, 'on');
  for (const [f, r] of [['app/index.html', /<select name="yjAlways"><option value="on">/], ['app/index.html', /<select name="fastTrack"><option value="on">/], ['app/js/settingsui.js', /yjAlways: \['proof'/], ['app/js/proofboard.js', /'yjAlways', 'fastTrack'/], ['app/sw.js', /js\/fasttrack\.js/], ['app/js/simpass.js', /ftInstall/]]) assert.match(read(f), r, f); void SX;
});
