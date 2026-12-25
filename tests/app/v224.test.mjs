// 🟢 v224 유진 작동 불빛 · 왜 아직 안 샀나 (보기만 · 셈만 더함 · 매수 판단은 그대로)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/desk.js');
const DU = await import('../../app/js/deskui.js');
const BK = await import('../../app/js/book.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const base = (o = {}) => ({ now: 1e12, running: true, ro: false, deskMode: 'auto', mode: 'live', phase: 'trade', beatAt: 1e12 - 5e3, coins: 10, kill: false, brake: false, autoBuy: true, warnNo: '', proofFail: '', liveN: 10, restN: 0, capNo: '', dataFresh: true, ...o });

test('🟢 불빛: 다 괜찮으면 초록 · 코인 수', () => {
  const l = D.deskLight(base());
  assert.equal(l.k, 'g'); assert.equal(l.t, '🟢 작동 중 · 코인 10 감시');
  assert.match(D.deskLight(base({ liveN: 7 })).t, /실전 7/);
});

test('🔴 불빛: 근무 전 · 보기만 창 · ⚙ 꺼짐 · 직접 주문 · 2분 넘게 안 돎', () => {
  const r = o => { const l = D.deskLight(base(o)); assert.equal(l.k, 'r', JSON.stringify(o)); return l.t; };
  assert.match(r({ running: false }), /근무 시작 전/);
  assert.match(r({ ro: true }), /보기만/);
  assert.match(r({ deskMode: 'off' }), /꺼짐/);
  assert.match(r({ mode: 'hand' }), /직접 주문/);
  assert.match(r({ beatAt: 1e12 - 3 * 60e3 }), /3분째 안 돎/);
  assert.match(r({ beatAt: 0 }), /한 번도/);
});

test('🟡 불빛: 그림자만 · 쉼 · 준비 중 (이유 함께)', () => {
  const y = o => { const l = D.deskLight(base(o)); assert.equal(l.k, 'y', JSON.stringify(o)); return l.t; };
  assert.match(y({ phase: 'off' }), /근무 시간 아님/);
  assert.match(y({ beatAt: 1e12 - 45e3 }), /45초 전/);
  assert.match(y({ coins: 0 }), /코인 고르는 중/);
  assert.match(y({ deskMode: 'shadow' }), /그림자만/);
  assert.match(y({ kill: true }), /새 매수 멈춤/);
  assert.match(y({ brake: true }), /브레이커/);
  assert.match(y({ autoBuy: false }), /자동 매수 아님/);
  assert.match(y({ phase: 'noentry' }), /새 매수 시간 아님/);
  assert.match(y({ warnNo: '빗썸 유의 목록을 못 읽음' }), /유의 목록/);
  assert.match(y({ proofFail: '⛔ 데스크 전체 🧪 x', liveN: 0 }), /데스크 전체/);
  assert.match(y({ liveN: 0 }), /모두 뺌/);
  assert.match(y({ restN: 10 }), /모두 쉬는 중/);
  assert.match(y({ capNo: '유진 보유 3개 다 참' }), /다 참/);
  assert.match(y({ dataFresh: false }), /시세·호가/);
});

test('🤔 깔때기 셈: 단계 · 이유 위 3개 · 마지막 거절 · 12개 넘으면 기타', () => {
  const ds = { days: {} }, now = Math.floor((Date.now() + 9 * 3600e3) / 86400e3) * 86400e3 + 3 * 3600e3 - 86400e3 /* 🕛 v226.10 어제 한국 낮 12시 (자정 직후 '몇 분 전'이 어제가 되어 깨지던 것) */;
  D.fuBump(ds, 'sig', '', 'KRW-A', now - 10 * 60e3); D.fuBump(ds, 'sig', '', 'KRW-B', now - 5 * 60e3);
  D.fuBump(ds, 'cf', '', 'KRW-A', now);
  for (let i = 0; i < 3; i++) D.fuBump(ds, null, '기대 0.1% < 0.3%', 'KRW-A', now - 4 * 60e3);
  D.fuBump(ds, null, '가족 부족: BTC 5분 약함', 'KRW-B', now - 3 * 60e3);
  const w = D.deskWhy(ds, now);
  assert.deepEqual(w.n, { sig: 2, cf: 1, ev: 0, gate: 0, buy: 0 });
  assert.deepEqual(w.top[0], ['기대가 비용 기준보다 작음', 3]); assert.equal(w.last.why, '가족 부족: BTC 5분 약함');
  assert.equal(w.last.m, 'KRW-B'); assert.equal(w.last.ago, '3분 전'); assert.equal(w.sigAgo, '5분 전');
  for (let i = 0; i < 20; i++) D.fuBump(ds, null, `이유${String.fromCharCode(65 + i)}`, 'KRW-A', now);
  assert.ok(Object.keys(D.deskWhy(ds, now).top).length <= 3);
  assert.ok(ds.days[Object.keys(ds.days)[0]].fu.w['기타'] > 0);
  const h = DU.deskWhyHtml({ ds, now, light: { k: 'y', t: '🟡 그림자만 · ⚙ 그림자만' } });
  assert.match(h, /감시 코인 0 · 자리 신호 2 · 가족 합의 통과 1 · 기대≥비용 기준 0 · 관문 통과 0 · 실전 매수 0/);
  assert.match(h, /지금은 실전으로 못 삼: 그림자만/);
  assert.match(h, /마지막 거절/);
});

function engine(o = {}) {
  const buys = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? () => {} : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, deskMode: 'auto', deskMaxOpen: 3, ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px, plan) => { buys.push({ m, krw, px }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  return { e, buys };
}

test('🟢 엔진 불빛: 근무 전 🔴 → 근무 중 · 박동 · 데이터 신선 → 🟢 · 3초 메모', () => {
  mem.clear(); const { e } = engine(), now = Date.now();
  e.dkS = { coins: ['KRW-A', 'KRW-B'], pins: [], prof: {}, days: {}, cand: [], hist: [], selAt: now };
  assert.equal(e.deskLightNow(now).k, 'r');
  e.timer = 1; e.dkTickAt = now; e.dkWarn = { at: now, set: new Set() }; e.dkBk = { 'KRW-A': { at: now - 2e3 } };
  assert.equal(e.deskLightNow(now + 1000).k, 'r', '3초 메모');
  const l = e.deskLightNow(now + 4000); assert.equal(l.k, 'g', l.t); assert.match(l.t, /코인 2 감시/);
  e.st.kill = true; assert.equal(e.deskLightNow(now + 8000).k, 'y');
  e.st.kill = false; e.dkWarn = null; assert.match(e.deskLightNow(now + 12000).t, /유의 목록/);
  e.timer = null;
});

test('🤔 1초 판단이 깔때기에 셈 (신호 → 가족 합의 → 기대 → 그림자만 이유) · 판단은 그대로', () => {
  mem.clear(); BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], Date.now());
  const { e } = engine(), now = Date.now(); e.cfg.deskMode = 'shadow';
  e.dkS = { coins: ['KRW-A'], pins: [], prof: { 'KRW-A': { atrPct: 0.5, sK: 1, tK: 2, p: 0.9, pn: 400, bad: [] } }, days: {}, cand: [], hist: [], selAt: now };
  e.prices = { 'KRW-A': 1000.5, 'KRW-BTC': 1.001e8 };
  e.dkC = { 'KRW-A': { A: { id: 'bo', ev: 0.3, at: now, px: 1001 }, D: { ok: true }, DAt: now, swing: 996 } };
  e.dkFl = { 'KRW-A': [{ t: now - 5e3, v: 5e6, b: 1 }] };
  e.dkBk = { 'KRW-A': { units: [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], at: now } };
  e.dkBtc = [{ t: now - 5 * 60e3, p: 1e8 }];
  e.deskTry = async () => ({});
  const r = e.deskEval('KRW-A', now); assert.ok(r); assert.equal(r.live, false);
  let w = D.deskWhy(e.dkS, now);
  assert.deepEqual(w.n, { sig: 1, cf: 1, ev: 1, gate: 0, buy: 0 });
  assert.equal(w.top[0][0], '⚙ 그림자만'); assert.equal(w.last.m, 'KRW-A');
  e.deskEval('KRW-A', now + 2e3); w = D.deskWhy(e.dkS, now + 2e3);
  assert.equal(w.n.sig, 1, '같은 코인 5분 창은 한 번만');
});

test('🤔 deskTry: 관문에서 막히면 이유 · 통과하면 관문 통과 + 실전 매수', async () => {
  mem.clear();
  const X = { name: '에이', why: 'x', entry: 1000, ask: 1001, last: 1000, sp: 0.1, stopPct: 0.6, tg: 1.2, mkt: true, su: null, f: { A: 1, B: 1, C: 1, D: 1, F: 1 }, en: 0.4 };
  let { e, buys } = engine(); e.st.kill = true;
  await e.deskTry('KRW-A', X); let w = D.deskWhy(e.deskS());
  assert.equal(w.n.gate, 0); assert.match(w.top[0][0], /새 매수 멈춤/);
  ({ e, buys } = engine()); e.dkS = null; S.save(D.DK.stKey, { coins: ['KRW-A'], pins: [], prof: {}, cand: [], days: {}, selAt: 0, hist: [] });
  const r = await e.deskTry('KRW-A', X); assert.ok(r.pos, JSON.stringify(r)); assert.equal(buys.length, 1);
  w = D.deskWhy(e.deskS()); assert.equal(w.n.gate, 1); assert.equal(w.n.buy, 1);
});

test('🟢 화면: 직원 카드 줄 · 유진 카드 머리 · 사무실 점 · 판단 코드 그대로 · sw 파일', () => {
  const main = read('app/js/main.js');
  assert.match(main, /deskLightNow/); assert.match(main, /light: deskLt\(\)/); assert.match(main, /office\.deskLight/);
  assert.match(read('app/js/office.js'), /k === 'DESK' \? this\.deskLight/); assert.match(read('app/js/office.js'), /DK_LT\[this\.lightOf\(k\)\]/); // 📡 v226.30 지훈과 같이 쓰는 lightOf
  assert.match(read('app/js/office3d.js'), /DK_DOT\[o\.lightOf\?\.\(k\)\]/);
  const h = DU.deskCardHtml({ cfg: { deskMode: 'auto', mode: 'live' }, ds: { coins: [], days: {} }, v: { rows: [] }, light: { k: 'g', t: '🟢 작동 중 · 코인 10 감시' } });
  assert.match(h, /dklight dk-g/); assert.match(h, /왜 아직 안 샀나/);
  const sw = read('app/sw.js');
  for (const f of fs.readdirSync(new URL('../../app/js/', import.meta.url))) if (f.endsWith('.js')) assert.ok(sw.includes(`'js/${f}'`), f);
  assert.match(read('app/README.md'), /v224/);
});

test('🔧 검사: 숫자가 다른 이유는 한 칸 (기대 x% < y% 20번 → 1칸 20)', () => {
  const ds = { days: {} }, now = Date.now();
  for (let i = 0; i < 20; i++) D.fuBump(ds, null, `기대 0.${i + 10}% < 0.${i + 30}%`, 'KRW-A', now);
  const w = ds.days[Object.keys(ds.days)[0]].fu.w;
  assert.equal(Object.keys(w).length, 1); assert.equal(Object.values(w)[0], 20);
  assert.equal(D.fuKey('값이 움직임 (0.35%)'), D.fuKey('값이 움직임 (-0.5%)'));
  assert.equal(D.fuKey('이 코인 뺌 (⛔ 기록 7묶음 평균 -0.3%)'), D.fuKey('이 코인 뺌 (⛔ 기록 9묶음 평균 -0.1%)'));
  assert.equal(D.fuKey('주문 길: 성적 쉼 (a 1%)'), D.fuKey('주문 길: 성적 쉼 (b 2%)'));
  assert.equal(D.fuKey('손절 자리 멂 −0.9% > 0.6%'), D.fuKey('손절 자리 멂 −1.2% > 0.6%'));
});

test('🔧 검사: 5초 점검이 2분 넘게 멈추면 🟡 · 코드 관문이 다 막으면 🟡', () => {
  assert.equal(D.deskLight(base({ tickAt: 1e12 - 3 * 60e3 })).k, 'y');
  assert.match(D.deskLight(base({ tickAt: 1e12 - 3 * 60e3 })).t, /5초 점검이 멈춤/);
  const l = D.deskLight(base({ codeNo: '오토 모드에서 고른 코인이 아님' })); assert.equal(l.k, 'y'); assert.match(l.t, /고른 코인이 아님/);
});

test('🔧 검사: 엔진 불빛 · 오토 모드 코인 목록에 데스크 코인이 없으면 초록 아님 · macroHit 그대로', () => {
  mem.clear(); const { e } = engine(), now = Date.now();
  e.dkS = { coins: ['KRW-A', 'KRW-B'], pins: [], prof: {}, days: {}, cand: [], hist: [], selAt: now };
  e.timer = 1; e.dkTickAt = now; e.dkWarn = { at: now, set: new Set() }; e.dkBk = { 'KRW-A': { at: now - 2e3 } };
  assert.equal(e.deskLightNow(now).k, 'g');
  e.st.auto = { on: true, coins: ['XRP'], bought: 0, maxBuys: 0 }; e.macroHit = { x: 1 };
  e.dkLt = null; e.dkLtNo = null;
  const l = e.deskLightNow(now + 1); assert.notEqual(l.k, 'g', l.t); assert.match(l.t, /고른 코인이 아님/);
  assert.deepEqual(e.macroHit, { x: 1 });
  e.st.auto = null; e.timer = null;
});

test('🔧 검사: 가족 부족은 A·E 가 다시 안 켜져도 창이 끝나면 셈 · 그림자 쉼 · 주문 오류', async () => {
  mem.clear(); BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], Date.now());
  const { e } = engine(), now = Date.now(); e.cfg.deskMode = 'shadow';
  e.dkS = { coins: ['KRW-A'], pins: [], prof: { 'KRW-A': { atrPct: 0.5, sK: 1, tK: 2, p: 0.9, pn: 400, bad: [] } }, days: {}, cand: [], hist: [], selAt: now };
  e.prices = { 'KRW-A': 1000.5, 'KRW-BTC': 1.001e8 };
  e.dkC = { 'KRW-A': { fuSt: 'sig', fuWhy: 'BTC 약함', fuAt: now - 10 * 60e3 } };
  e.dkFl = { 'KRW-A': [] }; e.dkBk = { 'KRW-A': { units: [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], at: now } };
  e.dkBtc = [{ t: now - 5 * 60e3, p: 1e8 }];
  try { e.deskEval('KRW-A', now); } catch { /* 판단은 그대로 */ }
  const w = D.deskWhy(e.dkS, now);
  assert.ok(Object.keys(e.dkS.days[Object.keys(e.dkS.days)[0]].fu.w).some(k => /가족 부족/.test(k)), JSON.stringify(e.dkS.days));
  assert.match(w.last.why, /가족 부족/);
  // 주문 오류
  const X = { name: '에이', why: 'x', entry: 1000, ask: 1001, last: 1000, sp: 0.1, stopPct: 0.6, tg: 1.2, mkt: true, su: null, f: { A: 1 }, en: 0.4 };
  const g = engine(); g.e.dkS = null; S.save(D.DK.stKey, { coins: ['KRW-A'], pins: [], prof: {}, cand: [], days: {}, selAt: 0, hist: [] });
  g.e.codeBuy = async () => { throw new Error('x'); };
  await assert.rejects(g.e.deskTry('KRW-A', X));
  assert.equal(D.deskWhy(g.e.deskS()).last.why, '주문 오류');
});
