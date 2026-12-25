// 🔧 v211 검사 고침: 💸 지정가 취소 확인 · 지금 값 대신 · 찌꺼기 이유 유지 · 🟢 길 워밍업 · ⚡ 유의·악재 · 📏 덮어쓰기·되돌림 · ⚙ 설정 칸 · 그림자 시작 봉
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const R = await import('../../app/js/risk.js');
const X = await import('../../app/js/exitx.js');
const B = await import('../../app/js/book.js');
const { Broker } = await import('../../app/js/broker.js');
const S2C = await import('../../app/js/s2code.js');
const L = await import('../../app/js/leadlane.js');
const NP = await import('../../app/js/ngproof.js');
const V = await import('../../app/js/v211.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.UTC(2026, 11, 23, 1, 0, 0);
const sleep = async () => {};

// 가짜 빗썸: 지정가는 걸린 동안 코인이 locked 로 빠짐 (balance 에서 안 보임)
function fakeEx({ coin = 10, cancelWorks = true, fillLimit = 0, orderFails = false, limitTimeout = false } = {}) {
  const S = { coin, krw: 0, locked: 0, orders: {}, calls: [] };
  const api = {
    async accounts() { return [{ currency: 'XRP', balance: String(S.coin), locked: String(S.locked) }, { currency: 'KRW', balance: String(S.krw) }]; },
    async sellLimit(m, p, v) {
      S.calls.push('limit'); const q = +v; S.coin -= q; S.locked += q;
      S.orders.L1 = { uuid: 'L1', side: 'ask', ord_type: 'limit', price: String(p), volume: String(q), state: 'wait', executed_volume: '0', created_at: new Date().toISOString() };
      if (fillLimit) { S.locked -= fillLimit; S.krw += fillLimit * p; S.orders.L1.executed_volume = String(fillLimit); S.orders.L1.trades = [{ funds: String(fillLimit * p) }]; }
      if (limitTimeout) throw Object.assign(new Error('timeout'), { timeout: true });
      return { uuid: 'L1' };
    },
    async order(u) { S.calls.push('order:' + u); if (orderFails && u === 'L1') throw new Error('net'); return S.orders[u]; },
    async orders({ state }) { return Object.values(S.orders).filter(o => o.state === state); },
    async cancel(u) { S.calls.push('cancel:' + u); const o = S.orders[u]; if (cancelWorks && o && o.state === 'wait') { o.state = 'cancel'; const left = +o.volume - +o.executed_volume; S.locked -= left; S.coin += left; } return {}; },
    async sellMarket(m, v) { S.calls.push('market:' + v); const q = +v; S.coin -= q; S.krw += q * 999; S.orders.M1 = { uuid: 'M1', state: 'done', executed_volume: String(q), trades: [{ funds: String(q * 999) }], paid_fee: '0' }; return { uuid: 'M1' }; },
  };
  return { S, api };
}
const mkBr = api => new Broker(api, { mode: 'live', feePct: 0.04, slippagePct: 0 });
const pos = (o = {}) => ({ id: 'p1', market: 'KRW-XRP', qty: 10, mode: 'live', stop: 950, ...o });

test('💸 1: 취소가 확인 안 되면 판 것으로 안 봄 · 기록을 남기고 다음 매도 때 취소부터 확인', async () => {
  mem.clear(); X.xxReset(); B.bookClear(); R.XL.limit = true;
  try {
    B.bookPut('KRW-XRP', [{ ask_price: 1002, bid_price: 999, ask_size: 10, bid_size: 10 }]);
    const { S, api } = fakeEx({ cancelWorks: false });
    const br = mkBr(api), st = { positions: [], orderIntents: [] };
    await assert.rejects(br.sell(st, pos(), 1000, 'target', { pxNow: () => 1000 }), e => e.unknown && e.lsOpen === 'L1');
    assert.equal(st.orderIntents.length, 1, '기록 남김 (판 것으로 안 봄)'); assert.equal(st.orderIntents[0].ls, 'L1');
    assert.equal(S.calls.filter(c => c === 'cancel:L1').length, 3, '3번 다시 취소');
    // 다음 매도: 아직 취소가 안 되면 → 오류 (보유는 그대로 · 다시 시도)
    await assert.rejects(br.sell(st, pos(), 1000, 'target'), /지정가 매도 주문/);
    assert.equal(st.orderIntents.length, 1);
    // 취소가 되면 → 잔고로 맞춤: 하나도 안 팔림 → 평소대로 시장가
    api.cancel = async u => { const o = S.orders[u]; o.state = 'cancel'; S.locked -= 10; S.coin += 10; return {}; };
    S.calls.length = 0; R.XL.limit = false;
    const f = await br.sell(st, pos(), 1000, 'target');
    assert.equal(f.qty, 10); assert.ok(S.calls.includes('market:10')); assert.equal(st.orderIntents.length, 0);
    assert.equal(S.locked, 0);
  } finally { R.XL.limit = false; }
});

test('💸 1: 주문 조회가 안 되거나 지정가 걸기가 시간 초과여도 판 것으로 안 봄 (uuid 모르면 대기 주문에서 찾아 취소)', async () => {
  mem.clear(); X.xxReset(); B.bookClear(); R.XL.limit = true;
  try {
    B.bookPut('KRW-XRP', [{ ask_price: 1002, bid_price: 999, ask_size: 10, bid_size: 10 }]);
    let ex = fakeEx({ orderFails: true });
    let st = { positions: [], orderIntents: [] };
    await assert.rejects(mkBr(ex.api).sell(st, pos(), 1000, 'target', { pxNow: () => 1000 }), e => e.lsOpen === 'L1');
    assert.equal(st.orderIntents.length, 1);
    B.bookPut('KRW-XRP', [{ ask_price: 1002, bid_price: 999, ask_size: 10, bid_size: 10 }]); // 5초 지나 낡은 호가 다시
    ex = fakeEx({ limitTimeout: true, cancelWorks: true });
    st = { positions: [], orderIntents: [] };
    const br = mkBr(ex.api);
    await assert.rejects(br.sell(st, pos(), 1000, 'target', { pxNow: () => 1000 }), e => e.lsOpen === '?');
    assert.equal(st.orderIntents[0].ls, '?'); assert.equal(ex.S.locked, 10, '빗썸엔 지정가가 걸려 있음');
    R.XL.limit = false;
    const f = await br.sell(st, pos(), 1000, 'target');
    assert.ok(ex.S.calls.includes('cancel:L1'), '대기 주문에서 찾아 취소'); assert.equal(ex.S.locked, 0);
    assert.equal(f.qty, 10); assert.ok(!f.gone, "'수동 정리' 아님");
  } finally { R.XL.limit = false; }
});

test('💸 2: 호가가 신선하지 않으면 엔진 값으로 손절 근처 취소 · 값을 모르면 지정가 안 검', async () => {
  mem.clear(); X.xxReset(); B.bookClear();
  // flow: 값 모름 → 첫 확인에서 바로 취소 (nopx)
  const ex = fakeEx();
  let clock = 0; const now = () => (clock += 1000);
  const r = await X.limitSellFlow(ex.api, { market: 'KRW-XRP', qty: 10, ask: 1002, bid: 999, stop: 950 }, { sleep, now, pxNow: () => 0 });
  assert.equal(r.lim.cut, 'nopx'); assert.equal(ex.S.calls.filter(c => c === 'order:L1').length, 2, '한 번 보고 바로 취소');
  // broker: 1호가가 낡았을 때 opt.pxNow 로 손절 근처 취소
  R.XL.limit = true;
  try {
    B.bookPut('KRW-XRP', [{ ask_price: 1002, bid_price: 999, ask_size: 10, bid_size: 10 }]);
    const e2 = fakeEx(), st = { positions: [], orderIntents: [] };
    const orig = e2.api.order; let n = 0;
    e2.api.order = async u => { if (u === 'L1' && ++n === 1) B.bookClear(); return orig(u); }; // 첫 확인 뒤 호가가 낡음
    const f = await mkBr(e2.api).sell(st, pos({ stop: 998 }), 1000, 'target', { pxNow: () => 999 });
    assert.equal(f.ls.cut, 'stop', '엔진 값 999 ≤ 998×1.002 → 바로 취소'); assert.equal(f.qty, 10);
    // 호가도 엔진 값도 없으면 지정가 안 검 (바로 시장가)
    B.bookClear();
    const e3 = fakeEx();
    await mkBr(e3.api).sell({ positions: [], orderIntents: [] }, pos(), 1000, 'target', { pxNow: () => 0 });
    assert.ok(!e3.S.calls.includes('limit'));
  } finally { R.XL.limit = false; }
  assert.match(read('app/js/engine.js'), /broker\.sell\(this\.st, \{ \.\.\.pos, qty: want \}, px, why, \{ whole: fraction >= 1, pxNow:/);
});

test('💸 3: 일부만 팔리고 남은 양이 최소 주문 밑이면 전량 판 것으로 (원래 이유 유지 · 수동 정리 아님)', async () => {
  mem.clear(); X.xxReset(); B.bookClear(); R.XL.limit = true;
  try {
    B.bookPut('KRW-XRP', [{ ask_price: 1002, bid_price: 999, ask_size: 10, bid_size: 10 }]);
    const ex = fakeEx({ fillLimit: 7 }); // 7개 팔림 · 남은 3개 × 999 < 5000
    const f = await mkBr(ex.api).sell({ positions: [], orderIntents: [] }, pos(), 1000, 'target', { pxNow: () => 999 });
    assert.equal(f.qty, 10, '전량'); assert.ok(!f.gone && !f.dust); assert.equal(f.dustQty, 3);
    assert.ok(Math.abs(f.proceeds - (7 * 1001 + 3 * 999 * (1 - 0.0004))) < 1e-6, '찌꺼기는 지금 값으로 셈');
    assert.ok(!ex.S.calls.some(c => c.startsWith('market')), '최소 주문 밑은 시장가 안 보냄');
    // 절반 매도(나머지 보유가 있음)면 찌꺼기를 판 것으로 안 셈
    B.bookPut('KRW-XRP', [{ ask_price: 1002, bid_price: 999, ask_size: 10, bid_size: 10 }]);
    const e2 = fakeEx({ fillLimit: 7 });
    const g = await mkBr(e2.api).sell({ positions: [], orderIntents: [] }, pos({ qty: 10 }), 1000, 'partial', { whole: false, pxNow: () => 999 });
    assert.equal(g.qty, 7, '판 만큼만'); assert.equal(g.dustQty, undefined);
  } finally { R.XL.limit = false; }
});

test('💸 9: 그림자 채점은 판 순간이 든 1분봉을 안 씀', () => {
  const from = T0 + 30e3; // 판 순간: 1분봉 중간
  const bars = [{ t: T0, o: 1005, h: 1020, l: 990, c: 1005 }, { t: T0 + 60e3, o: 1005, h: 1006, l: 1004, c: 1005 }];
  const s = X.simHold(bars, { from, until: T0 + 2 * 60e3, stop: 1000, slip: 0 });
  assert.equal(s.why, 'end', '그 분의 앞선 저가 990 은 닿음으로 안 봄'); assert.equal(s.px, 1005);
});

test('🟢 4: s2code 길 워밍업 (이 길 20번↑ · 합계 ≥ 0 → ×1 · 아니면 ×0.5)', () => {
  const tr = (n, pct, o = {}) => Array.from({ length: n }, () => ({ via: 's2code', pct, mode: 'dry', ...o }));
  assert.equal(S2C.s2cSizeK([], 'dry').k, 0.5);
  assert.equal(S2C.s2cSizeK(tr(19, 1), 'dry').k, 0.5);
  assert.equal(S2C.s2cSizeK(tr(20, 0.1), 'dry').k, 1);
  assert.equal(S2C.s2cSizeK(tr(20, -0.1), 'dry').k, 0.5, '합계 −');
  assert.equal(S2C.s2cSizeK(tr(25, 1, { via: 'meet' }), 'dry').k, 0.5, '회의 길 거래는 안 셈');
  assert.equal(S2C.s2cSizeK(tr(25, 1, { mode: 'live' }), 'dry').k, 0.5, '다른 모드');
  assert.equal(S2C.s2cSizeK(tr(25, 1, { gone: true }), 'dry').k, 0.5, '수동 정리 뺌');
  assert.match(S2C.s2cBoard({ mode: 'dry' }, []), /지금 ×0\.5/);
});

test('⚡ 5: 선행 신호 실전 매수도 빗썸 유의 종목·큰 악재·유의 목록 못 읽음이면 안 삼', async () => {
  mem.clear();
  let got = null;
  const e = { names: {}, st: { day: {}, positions: [] }, scalpAuto: true, fastChk: {}, codeBuy: async (o, now, onBuy) => { got = o; onBuy(); return { pos: {} }; }, log() {}, api: { warnings: async () => [{ market: 'KRW-A' }], orderbook: async () => [{ orderbook_units: [{ ask_price: 100.1 }] }] } };
  const x = { m: 'KRW-A', px: 100, dp: 1e7, stopPct: 0.8, targetPct: 1.4, src: 'u', mv: 1.2, bt: 0.2, gap: 1, sp: 0.05 };
  assert.equal(await L.methods.leadBuy.call(e, x, T0), null); assert.equal(got, null, '유의 종목');
  e.api.warnings = async () => { throw new Error('net'); };
  assert.equal(await L.methods.leadBuy.call(e, x, T0), null); assert.equal(got, null, '목록 못 읽음');
  e.api.warnings = async () => [];
  mem.set('pt.newsLog', JSON.stringify([{ m: 'KRW-A', k: 'bad', t: '에이 해킹 사고', at: T0 - 60e3 }])); // ⚠ v228 큰 악재(막음)만 막음
  assert.equal(await L.methods.leadBuy.call(e, x, T0), null); assert.equal(got, null, '큰 악재');
  mem.clear();
  assert.ok(await L.methods.leadBuy.call(e, x, T0)); assert.equal(got.via, 'lead');
});

test('📏 6: ngProofTick 이 1분봉을 받는 사이 회의가 적은 줄을 덮지 않음', async () => {
  mem.clear();
  const s = NP.ngpLoad(); s.live = true; s.at = T0 - 3600e3; s.pend.push({ at: T0 - 70 * 60e3, m: 'KRW-A', k: 'cut', px: 100, stopPct: 0.8, targetPct: 1.4 }); NP.ngpSave(s);
  const e = { cfg: { feePct: 0.04, slippagePct: 0.05 }, api: { candles: async () => { NP.ngFlipNote({ m: 'KRW-B', c: 70, to: 60, need: 65, px: 100, sp: 0.8, tp: 1.4 }, T0); return []; } } };
  await V.methods.ngProofTick.call(e, T0);
  const after = NP.ngpLoad();
  assert.ok(after.pend.some(p => p.m === 'KRW-B'), '받는 사이 적은 줄이 남음');
  assert.ok(!after.pend.some(p => p.m === 'KRW-A'), '채점한 줄은 빠짐');
  mem.clear();
});

test('📏 7: 되돌림은 실전으로 켠 뒤 다시 센 줄만으로', () => {
  const s = { live: true, at: T0, why: '', pend: [], rows: [] };
  s.rows = Array.from({ length: 40 }, (_, i) => ({ at: T0 - 1e6 + i, net: -1 - (i % 3) * 0.1, src: 't' }));
  s.rows.push(...Array.from({ length: 19 }, (_, i) => ({ at: T0 + i, net: 0.5, src: 's' })));
  assert.equal(NP.ngEval(s), '', '19줄');
  s.rows.push({ at: T0 + 99, net: 0.5, src: 's' });
  assert.equal(NP.ngEval(s), 'off', '켜기 전 음수 줄 40개가 있어도 실전 뒤 20줄 평균 ≥ 0 이면 되돌림');
  const s2 = { live: true, at: T0, pend: [], rows: [...Array.from({ length: 20 }, (_, i) => ({ at: T0 - 1e5 + i, net: 1, src: 's' }))] };
  assert.equal(NP.ngEval(s2), '', '켜기 전 s 줄은 안 셈');
  assert.match(NP.ngProofLine({ live: true, at: T0, why: '', pend: [], rows: s2.rows }), /되돌림 확인 0\/20/);
});

test('⚙ 8: 설정 칸 (exitHold·wickConfirm·limitSell·leadLane) 이 화면·저장에 있음', () => {
  const h = read('app/index.html'), m = read('app/js/main.js'), u = read('app/js/settingsui.js');
  for (const k of ['exitHold', 'wickConfirm', 'limitSell', 'leadLane']) {
    assert.match(h, new RegExp(`<select name="${k}"><option value="on">[^<]*</option><option value="off">`), k);
    assert.match(u, new RegExp(`\\b${k}: \\['rules'`), k);
  }
  assert.equal((m.match(/'codeLane', 'staleExit', 'exitHold', 'wickConfirm', 'limitSell', 'leadLane'/g) || []).length, 2, '불러오기·저장');
});
