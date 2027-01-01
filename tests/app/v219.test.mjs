// 🔥 v219 급등 사냥을 하준에게: 하준이 찾고(v225.1부터) 체결·호가로 확인 → 성안이 codeBuy (via 'hunt') · 유진(데스크)과 성적·쉼·한도 따로
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/desk.js');
const H = await import('../../app/js/hunt.js');
const J = await import('../../app/js/journal.js');
const CB = await import('../../app/js/codebuy.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const K = i => `KRW-C${String(i).padStart(2, '0')}`;

function engine(o = {}) {
  const said = [], buys = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, deskMode: 'auto', deskMaxOpen: 3, huntTight: 'off', /* 🔥🔒 v228.211 새 거름은 v228211 시험에서 */ ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px, plan) => { buys.push({ m, krw, px, plan }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  return { e, said, buys };
}
const ds0 = (o = {}) => ({ coins: Array.from({ length: 10 }, (_, i) => K(i)), pins: [], prof: {}, cand: [], days: {}, selAt: Date.now(), hist: [], since: {}, ...o });
const iso = ms => new Date(ms).toISOString();
const tr = (pct, o = {}) => ({ via: 'hunt', market: 'KRW-Q', pct, pnl: pct * 100, mode: 'live', at: iso(Date.now() - 3600e3), ...o });
const X = { name: 'H', why: '체결 확인', ask: 1000, last: 1000, sp: 0.05, stopPct: 0.8, tg: 2, en: 0.4 };
const hotOf = (now, o = {}) => ({ m: 'KRW-H', at: now - 10 * 60e3, base: 1e7, x: 5, r10: 1, lowAt: 0, px0: 1000, ...o });
function hunter(now = Date.now(), o = {}) {
  const r = engine(o); const { e } = r;
  e.dkS = ds0(); e.huS = { hot: [hotOf(now)], cool: {}, hist: [], days: {}, rows: [], open: [], mig: 1 };
  e.prices = { 'KRW-H': 1005 }; e.pxAt = { 'KRW-H': { at: now } }; e.dkWarn = { at: now, set: new Set() };
  return r;
}
// 체결: 8분 동안 1분마다 1백만 원(매수·매도 섞임) · 마지막 60초 매수 10건(20만) + 매도 2건(10만)
function tape(now, { br = 'good', one = false } = {}) {
  const f = [];
  for (let k = 8 * 60; k > 60; k -= 10) f.push({ t: now - k * 1e3, v: 1.7e5, b: k % 20 ? 1 : 0, p: 1000 });
  if (br === 'good') for (let i = 0; i < 10; i++) f.push({ t: now - 55e3 + i * 5e3, v: one && i === 0 ? 5e6 : 2e5, b: 1, p: 1004 });
  else for (let i = 0; i < 10; i++) f.push({ t: now - 55e3 + i * 5e3, v: 2e5, b: i % 3 ? 0 : 1, p: 1004 });
  f.push({ t: now - 30e3, v: 1e5, b: 0, p: 1004 }, { t: now - 20e3, v: 1e5, b: 0, p: 1004 });
  return f.sort((a, b) => a.t - b.t);
}
const units = (o = {}) => Array.from({ length: 5 }, (_, i) => ({ ask_price: 1005 + i, bid_price: 1004 - i, ask_size: o.askWall && i === 2 ? 5000 : 1000, bid_size: 1000 }));
// 1분봉 30개 (오름 · 최근 6개 저점 995 → 손절 약 1%) · 빗썸 원본 모양
function candles(now) {
  const out = [];
  for (let k = 30; k >= 1; k--) { const at = now - k * 60e3, c = 990 + (30 - k) * 0.5; out.push({ candle_date_time_kst: new Date(at + 9 * 3600e3).toISOString().slice(0, 19), opening_price: c - 0.5, high_price: c + 1, low_price: k <= 6 ? 995 : c - 5, trade_price: c, candle_acc_trade_volume: 1000, candle_acc_trade_price: 1000 * c }); }
  return out;
}

// ── 데스크는 급등 코인을 안 봄 ─────────────────────────────────────────────
test('🎯 데스크는 급등 코인을 안 봄·안 삼 (deskAll = 정규 10개 · deskTick 이 급등을 안 찾음 · 🔥 줄 없음)', async () => {
  mem.clear();
  const { e, buys } = engine(), now = Date.now();
  e.dkS = ds0({ hot: [hotOf(now)] });
  assert.deepEqual(e.deskAll(), e.dkS.coins, '정규 10개만');
  assert.equal(e.deskHotTick, undefined); assert.equal(e.deskIsHot, undefined); assert.equal(e.deskHotNo, undefined);
  assert.match(e.deskNo('KRW-H', now), /전담 코인 아님/);
  const r = await e.deskTry('KRW-H', { name: 'H', why: 'x', entry: 1000, ask: 1001, last: 1000, sp: 0.1, stopPct: 0.6, tg: 1.2, mkt: true, f: { A: 1, B: 1, F: 1 }, en: 0.4 });
  assert.match(String(r.no), /전담 코인 아님/); assert.equal(buys.length, 0);
  const src = read('app/js/desk.js'); assert.ok(!/deskHot|deskIsHot|ds\.hot\b|hot \? DK\.half/.test(src), '데스크 코드에 🔥 연결 없음');
  assert.ok(!/🔥 \d/.test(D.deskBoardText({ deskMode: 'auto' }, e.dkS, { rows: [], open: [] }, [])));
});

test('🔥 하준 체결 확인 (순수): 매수 체결 60% · 몰림 · 한 건 쏠림 · 매도벽 · 매수 받침 · VWAP 위 · 기록 부족이면 안 삼', () => {
  const now = 1.8e12, W0 = { fresh: true, bid: [], ask: [] }, ok = H.huntTape({ buf: tape(now), units: units(), W: W0, px: 1005, vwap: 1000, now });
  assert.equal(ok.ok, true, ok.why); assert.ok(ok.br >= 0.6 && ok.x >= 1.3 && ok.one <= 0.5);
  assert.match(H.tapeText(ok), /체결 매수 \d+% · 몰림/);
  assert.match(H.huntTape({ buf: tape(now, { br: 'bad' }), units: units(), W: W0, px: 1005, vwap: 1000, now }).why, /매수 체결 \d+% < 60%/);
  assert.match(H.huntTape({ buf: tape(now, { one: true }), units: units(), W: W0, px: 1005, vwap: 1000, now }).why, /큰 매수 한 건/);
  assert.match(H.huntTape({ buf: tape(now), units: units({ askWall: true }), W: W0, px: 1005, vwap: 1000, now }).why, /위 매도벽/);
  const thin = units().map(u => ({ ...u, bid_size: 300 })); assert.match(H.huntTape({ buf: tape(now), units: thin, W: W0, px: 1005, vwap: 1000, now }).why, /매수 받침 없음|위 매도벽/);
  assert.match(H.huntTape({ buf: tape(now), units: units(), W: W0, px: 995, vwap: 1000, now }).why, /VWAP 아래/);
  assert.match(H.huntTape({ buf: tape(now), units: units(), W: W0, px: 1005, vwap: null, now }).why, /VWAP 모름/);
  assert.match(H.huntTape({ buf: tape(now).filter(x => x.t > now - 3 * 60e3), units: units(), W: W0, px: 1005, vwap: 1000, now }).why, /체결 기록 부족/);
  assert.match(H.huntTape({ buf: [], units: units(), W: W0, px: 1005, vwap: 1000, now }).why, /체결 없음/);
  assert.match(H.huntTape({ buf: tape(now), units: null, W: W0, px: 1005, vwap: 1000, now }).why, /호가 모름/);
  // 차트 확인: 손절 ≤ 1.2% · 기대 ≥ 비용×1.5
  const bars = Array.from({ length: 20 }, (_, i) => ({ at: i, o: 1000, h: 1006, l: 996, c: 1003, v: 1, val: 1003 }));
  const p = H.huntPlan({ bars, ask: 1005, sp: 0.1, rt: 0.2, cap: 1.2 }); assert.ok(p.stopPct > 0.8 && p.stopPct <= 1.2, JSON.stringify(p)); assert.equal(p.tg, +(2.5 * p.stopPct).toFixed(3)); assert.equal(p.ok, true);
  assert.match(H.huntPlan({ bars: bars.map(b => ({ ...b, l: 980 })), ask: 1005, rt: 0.2, cap: 1.2 }).no, /손절 자리 멂/);
  assert.equal(H.huntPlan({ bars, ask: 1005, rt: 0.5, cap: 1.2 }).ok, false, '비용이 크면 기대 모자람');
  assert.match(H.huntPlan({ bars: bars.slice(0, 3), ask: 1005 }).no, /1분봉 없음/);
  assert.ok(Math.abs(H.huntVwap(bars, 0) - 1003) < 1e-6);
});

test('🔥 하준 판단 → 성안 매수: 체결 확인되면 codeBuy via hunt · 늘 ×0.5 · noUp · 하루 횟수 st.day.hunt (데스크와 따로) · 확인 안 되면 안 삼 + 그림자', async () => {
  mem.clear(); S.save('journal', []);
  const now = Date.now();
  let { e, buys, said } = hunter(now);
  e.huFl = { 'KRW-H': tape(now) }; e.api.orderbook = async () => [{ market: 'KRW-H', orderbook_units: units() }]; e.api.candles = async () => candles(now);
  const r = await e.huntEval('KRW-H', now);
  assert.ok(r?.pos, JSON.stringify(r?.no || r)); assert.equal(r.pos.via, 'hunt'); assert.equal(r.pos.maxMin, 30); assert.equal(buys[0].plan.noUp, 1);
  assert.equal(e.st.day.hunt, 1); assert.equal(e.st.day.desk || 0, 0, '데스크 하루 횟수는 안 셈');
  assert.ok(said.some(s => /^TAPE: 🔥 H: 체결 매수/.test(s)), said.join('\n'));
  const k1 = buys[0].krw;
  assert.ok(e.huntS().open.some(s => s.ok === 1 && s.m === 'KRW-H'), '산 신호도 그림자 (관문용)');
  // ×0.5 늘 (실전 성적이 좋아도 졸업 없음)
  S.save('journal', Array.from({ length: 30 }, (_, i) => tr(0.8, { market: 'KRW-Z', at: iso(now - (40 - i) * 3600e3) })));
  ({ e, buys } = hunter(now)); await e.huntTry('KRW-H', X, now);
  const { e: e2, buys: b2 } = engine(); await e2.codeBuy({ m: 'KRW-H', name: 'H', px: 1000, stopPct: 0.8, targetPct: 2, via: 'listing', tag: 'listing', sizeK: 1 }, now);
  assert.ok(buys[0].krw > 0 && Math.abs(buys[0].krw / b2[0].krw - 0.5) < 0.02, `${buys[0].krw} vs ×1 ${b2[0].krw}`);
  assert.ok(k1 > 0);
  // 확인 안 됨 → 안 삼 · 그림자 줄 (ok 0 · 이유) · 하준이 말함
  S.save('journal', []);
  ({ e, buys, said } = hunter(now));
  e.huFl = { 'KRW-H': tape(now, { br: 'bad' }) }; e.api.orderbook = async () => [{ market: 'KRW-H', orderbook_units: units() }]; e.api.candles = async () => candles(now);
  const r2 = await e.huntEval('KRW-H', now);
  assert.equal(r2.ok, false); assert.equal(buys.length, 0); assert.match(r2.why, /매수 체결/);
  const sh = e.huntS().open.find(s => s.m === 'KRW-H'); assert.equal(sh.ok, 0); assert.match(sh.no, /매수 체결/);
  assert.ok(said.some(s => /^TAPE: 🔥 H: 아직 안 삼/.test(s)));
  // 그림자 걸음 → 줄 (안 산 것도 '샀다면')
  e.prices['KRW-H'] = 1005; e.pxAt['KRW-H'] = { at: now + 1e3 }; e.huntStep(now + 1e3);
  e.prices['KRW-H'] = 900; e.pxAt['KRW-H'] = { at: now + 2e3 }; e.huntStep(now + 2e3);
  const row = e.huntS().rows.at(-1); assert.equal(row.ok, 0); assert.ok(row.net < 0); assert.match(row.no, /매수 체결/);
  // 5초에 한 번 · 그림자는 5분에 한 번
  assert.equal(await e.huntEval('KRW-H', now + 1e3), null);
  await e.huntEval('KRW-H', now + 6e3); assert.equal(e.huntS().open.filter(s => s.m === 'KRW-H').length, 0, '5분 안엔 새 그림자 없음');
});

test('🔥 한도: 보유 2개 (예전 데스크 🔥 보유도 셈) · 하루 20번 · 전체 보유 수·하루 손실(block) 같이 · 손절 폭 1.2%', async () => {
  mem.clear(); S.save('journal', []);
  const now = Date.now();
  let { e, buys } = hunter(now);
  e.st.positions = [{ market: 'KRW-A', via: 'hunt', qty: 1, entry: 1, stop: 0.9 }, { market: 'KRW-B', via: 'desk', dk: { hot: 1 }, qty: 1, entry: 1, stop: 0.9 }];
  assert.match(e.huntNo('KRW-H', now), /보유는 2개까지/);
  assert.match(String((await e.huntTry('KRW-H', X, now)).no), /보유는 2개까지/); assert.equal(buys.length, 0);
  assert.ok(!/데스크 보유/.test(e.deskNo(K(0), now)), '예전 🔥 보유는 데스크 3개에 안 셈');
  ({ e, buys } = hunter(now)); e.st.day.hunt = 20; assert.match(e.huntNo('KRW-H', now), /20번을 다 씀/);
  ({ e, buys } = hunter(now)); e.block = () => '동시 보유 5개 다 참'; assert.match(String((await e.huntTry('KRW-H', X, now)).no), /동시 보유/);
  ({ e, buys } = hunter(now)); e.block = () => '하루 손실 한도'; assert.match(String((await e.huntTry('KRW-H', X, now)).no), /하루 손실 한도/);
  ({ e, buys } = hunter(now)); assert.equal((await e.huntTry('KRW-H', { ...X, stopPct: 1.5 }, now)).no, '손실 한도');
  ({ e, buys } = hunter(now)); assert.match(e.huntNo('KRW-OTHER', now), /급등 사냥 코인 아님/);
  ({ e, buys } = hunter(now)); e.st.kill = true; assert.match(String((await e.huntTry('KRW-H', X, now)).no), /새 매수 멈춤/);
  assert.equal(buys.length, 0);
  assert.equal(CB.codeStrict('hunt'), true, '엄한 쪽 (회의 중·결재 대기 안 삼 · 손절 상한)');
});

test('😴 쉼 (하준 따로): 진 코인 15분 · 오늘 3연패 → 오늘 · 최근 15번 합계 < 0 → 3일 · 관문: 실전 6번 3번↑ 합계 < 0 · 산 그림자 10줄 평균 ≤ 0', () => {
  const now = Date.parse(new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10) + 'T12:00:00+09:00'); // 🔧 v219 검사: 그날 정오 (자정 직후에도 확인)
  assert.match(H.huntRest([tr(-0.5, { market: 'KRW-H', at: iso(now - 60e3) })], 'KRW-H', now, 'live').why, /15분/);
  assert.equal(H.huntRest([tr(-0.5, { market: 'KRW-H', at: iso(now - 60e3) })], 'KRW-X', now, 'live'), null, '다른 코인은 됨');
  const day0 = Date.parse(new Date(now + 9 * 3600e3).toISOString().slice(0, 10) + 'T00:00:00+09:00');
  const two = [tr(-0.3, { at: iso(day0 + 60e3), market: 'KRW-A' }), tr(-0.4, { at: iso(day0 + 120e3), market: 'KRW-B' })];
  assert.equal(H.huntRest(two, 'KRW-H', now, 'live'), null, '2연패는 안 쉼 (v228: 3번)');
  assert.equal(H.huntRest([...two, tr(-0.2, { at: iso(day0 + 180e3), market: 'KRW-C' })], 'KRW-H', now, 'live').kind, 'day');
  const many = Array.from({ length: 15 }, (_, i) => tr(i % 2 ? 0.5 : -0.7, { at: iso(now - (20 - i) * 86400e3 / 10) }));
  assert.equal(H.huntRest(many, null, now, 'live').kind, '3d');
  assert.equal(H.huntRest(many, null, now, 'paper'), null, '모드 따로');
  assert.match(H.huntGate([tr(-1), tr(0.2), tr(0.3)], [], 'live'), /급등 실전 최근 3번/);
  assert.match(H.huntGate([], Array.from({ length: 10 }, () => ({ ok: 1, net: 0 }))), /그림자 10줄/);
});

test('🎯 데스크 쉼은 하준 손실과 상관없음 (coinRest · 크기 · 매수 유형 쉼 entryOff) · 예전 데스크 🔥 거래는 하준 몫', () => {
  mem.clear();
  const now = Date.now(), m = K(0);
  const hl = [tr(-0.8, { market: m, at: iso(now - 60e3) }), tr(-0.9, { market: m, at: iso(now - 120e3) }), tr(-0.5, { via: 'desk', hot: 1, market: m, at: iso(now - 30e3) })];
  assert.equal(D.coinRest(hl, m, now, 'live'), null, '하준 손실로 데스크 코인이 안 쉼');
  assert.equal(D.liveCount(hl, m, 'live'), 0); assert.equal(D.deskSizeK(hl, m, 'live'), 0.5);
  assert.ok(H.huntRest(hl, m, now, 'live'), '하준은 쉼');
  // 매수 유형 쉼: 하준 손실 20번이 데스크 유형 쉼을 안 켬
  S.save('journal', Array.from({ length: 20 }, (_, i) => tr(-1 - (i % 3) * 0.1, { via: i % 2 ? 'hunt' : 'desk', hot: 1, at: iso(now - (30 - i) * 60e3) })));
  assert.equal(J.entryOff({ mode: 'live' }, 'desk', now), null, '데스크 유형은 안 쉼');
  assert.ok(J.entryOff({ mode: 'live' }, 'hunt', now), '급등 사냥 유형은 쉼 (따로)');
  assert.equal(J.ENTRY_LABEL.hunt, '🔥 급등 사냥');
});

test('📵 빗썸 유의 목록을 못 읽으면 안 넣고 안 삼 (닫힘) · 유의 지정이면 뺌', async () => {
  mem.clear(); S.save('journal', []);
  const now = Date.now();
  let { e, buys } = hunter(now); e.dkWarn = null; e.api.warnings = async () => null;
  assert.match(e.huntNo('KRW-H', now), /유의 목록을 못 읽음/);
  assert.match(String((await e.huntTry('KRW-H', X, now)).no), /유의 목록/); assert.equal(buys.length, 0);
  ({ e } = hunter(now)); e.dkWarn = { at: now - 11 * 60e3, set: new Set() }; assert.match(e.huntNo('KRW-H', now), /못 읽음/, '10분 넘게 낡음');
  ({ e } = hunter(now)); e.dkWarn = { at: now, set: new Set(['KRW-H']) }; assert.match(e.huntNo('KRW-H', now), /유의 종목/);
  // 찾기도 닫힘
  const t0 = 1.8e12, polls = []; let acc = 0;
  for (let k = 70; k >= 0; k--) { const v = k < 10 ? 1e8 : 2e7; acc += v; polls.push({ at: t0 - k * 60e3, acc: { 'KRW-H': acc }, px: { 'KRW-H': k < 10 ? 1000 * (1 + 0.01 * (10 - k) / 10) : 1000 } }); }
  ({ e } = engine()); e.dkS = ds0(); e.polls = polls; e.dkWarn = null; e.api.orderbook = async ms => ms.map(m => ({ market: m, orderbook_units: [{ ask_price: 1000.5, bid_price: 1000, ask_size: 1, bid_size: 1 }] }));
  assert.deepEqual((await e.huntScan(t0)).ins, []);
  e.dkWarn = { at: t0, set: new Set() }; e.huScanAt = 0; assert.deepEqual((await e.huntScan(t0 + 1)).ins, ['KRW-H']);
  assert.equal(e.huntS().days[new Date(t0 + 1 + 9 * 3600e3).toISOString().slice(0, 10)].found, 1);
});

test('🔁 옮기기: v213 데스크 🔥 자리·쉼·기록 → 하준 (한 번) · 데스크 상태에서 지움 · 예전 보유는 그대로 (dk.hot · 매도 규칙)', () => {
  mem.clear();
  const now = Date.now();
  S.save(D.DK.stKey, ds0({ hot: [hotOf(now, { m: 'KRW-OLD1' }), hotOf(now, { m: 'KRW-OLD2' })], hotCool: { 'KRW-Z': now + 3600e3 }, hotHist: [{ at: now, m: 'KRW-OLD1', in: 1 }] }));
  S.save(D.DK.key, { rows: [{ t: now - 1, m: 'KRW-OLD1', net: 0.3, win: 1, hot: 1 }, { t: now - 2, m: K(0), net: 0.1 }], open: [] });
  const { e } = engine();
  const hs = e.huntS();
  assert.deepEqual(hs.hot.map(h => h.m), ['KRW-OLD1', 'KRW-OLD2']); assert.equal(hs.cool['KRW-Z'], now + 3600e3); assert.equal(hs.hist.length, 1);
  assert.equal(hs.rows.length, 1); assert.equal(hs.rows[0].ok, 1); assert.equal(hs.mig, 1);
  assert.equal(D.dsLoad().hot, undefined, '데스크 상태에서 지움'); assert.equal(D.dsLoad().hotCool, undefined);
  assert.equal(H.huLoad().hot.length, 2, '저장');
  // 두 번째는 안 옮김
  const ds = D.dsLoad(); ds.hot = [hotOf(now, { m: 'KRW-NEW' })]; S.save(D.DK.stKey, ds);
  const { e: e2 } = engine(); assert.deepEqual(e2.huntS().hot.map(h => h.m), ['KRW-OLD1', 'KRW-OLD2']);
  assert.ok(e2.huntCodes().includes('KRW-OLD1'), '실시간 구독');
  // 예전 보유: via desk · dk.hot · maxMin 그대로 → 거래 기록 hot 1 → 하준 성적
  assert.match(read('app/js/engine.js'), /if \(pos\.dk\?\.hot\) trade\.hot = 1;/);
  assert.equal(H.isHuntPos({ via: 'desk', dk: { hot: 1 } }), true); assert.equal(H.isHunt({ via: 'desk', hot: 1 }), true); assert.equal(H.isHunt({ via: 'desk' }), false);
});

test('⚙ huntMode: auto(기본) · shadow(기록만 · 안 삼) · off(안 찾음) · 설정 화면 왕복', async () => {
  mem.clear(); S.save('journal', []);
  assert.equal(S.DEFAULTS?.huntMode ?? read('app/js/store.js').match(/huntMode: '(\w+)'/)[1], 'auto');
  assert.equal(H.huntModeOf({}), 'auto'); assert.equal(H.huntModeOf({ huntMode: 'shadow' }), 'shadow'); assert.equal(H.huntModeOf({ huntMode: 'x' }), 'auto');
  const now = Date.now();
  let { e, buys } = hunter(now, { cfg: { huntMode: 'shadow' } });
  assert.match(e.huntNo('KRW-H', now), /그림자만/);
  e.huFl = { 'KRW-H': tape(now) }; e.api.orderbook = async () => [{ market: 'KRW-H', orderbook_units: units() }]; e.api.candles = async () => candles(now);
  const r = await e.huntEval('KRW-H', now); assert.equal(r.ok, true, r.why); assert.equal(buys.length, 0, '그림자만');
  assert.equal(e.huntS().open.at(-1).ok, 1);
  ({ e } = hunter(now, { cfg: { huntMode: 'off' } })); assert.equal(e.huntOn(), false); assert.equal(await e.huntTick(now), null); assert.deepEqual(e.huntCodes(), []);
  ({ e } = hunter(now, { cfg: { mode: 'hand' } })); assert.equal(e.huntOn(), false);
  const html = read('app/index.html'); assert.match(html, /<select name="huntMode"><option value="auto">/); assert.match(html, /value="shadow"/);
  const main = read('app/js/main.js'); assert.match(main, /f\.elements\.huntMode\.value = \['auto', 'shadow', 'off'\]\.includes\(c\.huntMode\)/); assert.match(main, /c\.huntMode = \['auto', 'shadow', 'off'\]\.includes\(f\.elements\.huntMode\.value\)/);
  assert.match(read('app/js/settingsui.js'), /huntMode: \['proof', '🔥 급등 사냥/);
});

test('📋 화면·연결: 하준 카드·현황판 줄 · 하준이 찾음 · 엔진 연결 · 깔때기 · 서비스 워커 · README', () => {
  mem.clear();
  const now = Math.floor((Date.now() + 9 * 3600e3) / 86400e3) * 86400e3 + 3 * 3600e3 - 86400e3 /* 🕛 v226.10 어제 한국 낮 12시 (자정 직후 '몇 분 전'이 어제가 되어 깨지던 것) */, hs = { ...H.huLoad(), hot: [hotOf(now, { xNow: 3.1 })], days: { [new Date(now + 9 * 3600e3).toISOString().slice(0, 10)]: { found: 2, ok: 1, rej: 3, buy: 1 } } };
  const T = [tr(0.5, { at: iso(now - 60e3) }), tr(-0.2, { at: iso(now - 120e3) })];
  assert.equal(H.huntBoardText({ mode: 'live' }, hs, T, now), '🔥 급등 사냥: 지금 1개 · 오늘 2번 · 승 1 · 합계 0.3%');
  assert.match(H.huntBoardText({ mode: 'live', huntMode: 'shadow' }, hs, T, now), /⚙ 그림자만/);
  const html = H.huntCardHtml({ cfg: { mode: 'live' }, hs, trades: T, now });
  assert.match(html, /🔥 H/); assert.match(html, /남은 170분/); assert.match(html, /하준 확인 1 · 안 삼 3 · 산 것 1/);
  const eng = read('app/js/engine.js');
  assert.match(eng, /Object\.assign\(Engine\.prototype, huntMethods\)/); assert.match(eng, /this\.huntSee\?\.\(t, now\)/); assert.match(eng, /this\.huntTick\?\.\(\)/); assert.match(eng, /this\.huntCodes\?\.\(\)/); assert.match(eng, /this\.huntBook\?\.\(b\)/);
  assert.match(read('app/js/codebuy.js'), /via === 'hunt'\) \{ const hn = typeof this\.huntNo === 'function'/);
  assert.match(read('app/js/funnel.js'), /hunt: '🔥 급등 사냥'/);
  assert.match(read('app/js/main.js'), /k === 'TAPE' \? `<h4>🔥 급등 사냥<\/h4>\$\{huntHtml\(\)\}`/);
  assert.match(read('app/js/v204.js'), /this\.huntBoard\?\.\(now\)/);
  assert.match(read('app/js/hunt.js'), /ui\?\.say\?\.\('TAPE', `🔥 .* 급등 찾음/);
  assert.ok(!/claude-|anthropic|https?:\/\//.test(read('app/js/hunt.js').replace(/\/\/.*$/gm, '')), 'AI·새 주소 없음');
  const sw = read('app/sw.js'); assert.ok(sw.includes("'js/hunt.js'")); assert.match(sw, /^const V = 'pt-v228.254';$/m);
  assert.match(read('app/README.md'), /v219 급등 사냥은 하준에게/);
});

test('🔧 v219 검사: 관문 기간 (실전 3일 · 그림자 20줄) · 체결 기록은 시간으로 자름 · 값 없는 체결 · 낡은 값 · 벽 모르면 안 삼 · 회의 ➕ 안 함 · 데스크 쉼 다시 채점', async () => {
  mem.clear(); S.save('journal', []);
  const now = Date.now();
  // 1 관문: 4일 전 실전 손실은 안 셈 · 그림자는 최근 20줄만
  assert.equal(H.huntGate([tr(-1, { at: iso(now - 4 * 86400e3) }), tr(-1, { at: iso(now - 4 * 86400e3) }), tr(0.2, { at: iso(now - 4 * 86400e3) })], [], 'live', H.HU, now), '');
  assert.match(H.huntGate([tr(-1, { at: iso(now - 3600e3) }), tr(-1), tr(0.2)], [], 'live', H.HU, now), /급등 실전/);
  const rows = [...Array.from({ length: 30 }, () => ({ ok: 1, net: -1 })), ...Array.from({ length: 20 }, () => ({ ok: 1, net: 0.2 }))];
  assert.equal(H.huntGate([], rows, 'live', H.HU, now), '', '최근 20줄이 좋으면 풀림');
  assert.ok(!/hot\.length < HU\.hotN && !gate/.test(read('app/js/hunt.js')), '관문이 닫혀도 찾기·그림자는 계속');
  // 2 체결 기록: 1분에 1200건씩 10분 → 5분 넘게 남음 · 기록 부족 아님
  let { e } = hunter(now); e.huSet = new Set(['KRW-H']);
  const t0 = now - 10 * 60e3;
  for (let i = 0; i < 12000; i++) e.huntSee({ market: 'KRW-H', price: 1000, vol: 1, ab: i % 3 ? 'BID' : 'ASK', at: t0 + i * 50 }, t0 + i * 50);
  const f = e.huFl['KRW-H']; assert.ok(f.length <= 4 * H.HU.flKeep, String(f.length)); assert.ok(now - f[0].t >= 8 * 60e3, '시간 기준으로 남김');
  const tp = H.huntTape({ buf: f, units: units(), W: { fresh: true, bid: [], ask: [] }, px: 1005, vwap: 1000, now });
  assert.ok(!/기록 부족/.test(tp.why), tp.why);
  const v0 = 12000 * 1000; assert.ok(Math.abs(f.reduce((a, x) => a + x.v, 0) - v0) < 1e-6, '거래대금 합은 그대로');
  // 7 값 없는 체결 → 저가·고가 NaN 안 됨
  ({ e } = hunter(now)); e.huSet = new Set(['KRW-H']); e.huntSee({ market: 'KRW-H', price: NaN, vol: 1 }, now); e.huntSee({ market: 'KRW-H', price: 0, vol: 1 }, now);
  assert.equal(e.huPx?.['KRW-H'], undefined); e.huntSee({ market: 'KRW-H', price: 1000, vol: 1 }, now); assert.deepEqual(e.huPx['KRW-H'], { lo: 1000, hi: 1000 });
  // 4 낡은 값: 10초 넘은 시세 · 호가도 없으면 안 삼 · 새 호가 있으면 중간값
  ({ e } = hunter(now)); e.pxAt['KRW-H'] = { at: now - 30e3 };
  assert.match(e.huntNo('KRW-H', now), /지금 값 모름/);
  e.huBk = { 'KRW-H': { units: units(), at: now - 2e3 } }; assert.equal(e.huntPx('KRW-H', now), 1004.5); assert.equal(e.huntNo('KRW-H', now), '');
  // 5 버티는 벽 모름 → 안 삼
  assert.match(H.huntTape({ buf: tape(now), units: units(), px: 1005, vwap: 1000, now }).why, /벽 모름/);
  // 3 회의 ➕ 추가 매수는 하준 보유에 안 함
  assert.match(read('app/js/engine.js'), /if \(scoutPos && isHuntPos\(scoutPos\)\) \{[^\n]*return 'block'; \}/);
  // 6 데스크 쉼 다시 채점 (예전 🔥 손실로 켜진 쉼)
  mem.clear();
  S.save('journal', Array.from({ length: 20 }, (_, i) => tr(-1, { via: 'desk', hot: 1, at: iso(now - (30 - i) * 60e3) })));
  S.save('entryOff', { desk: { until: now + 86400e3, at: now - 3600e3, why: '최근 20번 평균 -1%' } });
  assert.ok(J.entryOff({ mode: 'live' }, 'desk', now), '옮기기 전엔 쉼');
  S.save(D.DK.stKey, ds0({ hot: [hotOf(now)] }));
  ({ e } = engine()); e.huntS();
  assert.equal(J.entryOff({ mode: 'live' }, 'desk', now), null, '옮길 때 다시 채점 → 데스크 쉼 풀림');
  S.save('entryOff', { desk: { until: now + 86400e3, at: now, why: 'x' } }); assert.equal(J.entryRecheck('desk', now), true);
  S.save('journal', Array.from({ length: 20 }, (_, i) => tr(-1, { via: 'desk', at: iso(now - (30 - i) * 60e3) })));
  assert.ok(J.entryOff({ mode: 'live' }, 'desk', now), '데스크 자기 손실이면 다시 쉼');
});
