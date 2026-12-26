// ⏳ v228.52 대기 매수 표시: 결정 카드 (진입·손절·목표 · 남은 시간) · 차트 대기 선 · 칩 '대기 매수' · 서버 모드 (stSlice wb → 폰 st.wbView)
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const W = await import('../../app/js/waitshow.js');
const H = await import('../../app/js/srvhost.js');
const VW = await import('../../app/js/viewer.js');
const { chartCoins, chipTag } = await import('../../app/js/chart.js');
const fs = await import('node:fs');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const T = Date.parse('2026-12-26T06:47:00Z');
// 15:47 화면: 🔬 매직에덴 48.25 → 0.3% 아래 48.105 · 5분
const pend = (x = {}) => ({ id: 'p1', market: 'KRW-ME', name: '매직에덴', price: 48.25, stopPct: 1.2, targetPct: 2, stop: 47.67, target: 49.21, krw: 50000, status: 'blocked', ...x });
const PX = +(48.25 * 0.997).toPrecision(10);
const dipAut = pend({ dip: { since: T, d: 0.3, px: 48.25 * 0.997, until: T + 5 * 60e3 } });

test('waitBuyOf: 🔬 부검 · 🪝 추격 · 🔍 다인 · ⏳ 확인 매수 → 한 모양 · 대기 아니면 null', () => {
  const w = W.waitBuyOf({ pending: dipAut });
  assert.deepEqual(w, { m: 'KRW-ME', n: '매직에덴', k: 'aut', px: PX, s: T, u: T + 300e3, sp: 1.2, tp: 2, px0: 48.25 });
  assert.equal(W.waitBuyOf({ pending: pend({ dip: { since: T, px: 48, until: T + 1, chase: 1 } }) }).k, 'chase');
  assert.equal(W.waitBuyOf({ pending: pend({ dip: { since: T, px: 48, until: T + 1, chase: 1, ip: 1 } }) }).k, 'insp');
  const c = W.waitBuyOf({ pending: pend({ confirm: { since: T, px0: 48.3, cancelPct: 0.6 } }) });
  assert.equal(c.k, 'confirm'); assert.equal(c.px, 48.3); assert.equal(c.u, T + 3 * 60e3);
  assert.equal(W.waitBuyOf({ pending: pend() }), null, '결재 대기 (기다리는 값 없음)');
  assert.equal(W.waitBuyOf({ pending: null }), null);
  assert.equal(W.waitBuyOf({ pending: pend({ market: 'bad', dip: { px: 1 } }) }), null);
  assert.equal(W.waitBuyOf(null), null);
});

test('손절·목표: 기다리는 값 기준 % (브로커가 체결가에 같은 % 씀) · 남은 시간 m:ss', () => {
  const w = W.waitBuyOf({ pending: dipAut });
  assert.ok(Math.abs(W.wbStop(w) - PX * 0.988) < 1e-9);
  assert.ok(Math.abs(W.wbTarget(w) - PX * 1.02) < 1e-9);
  assert.equal(W.wbLeft(w, T + 48e3), '4:12');
  assert.equal(W.wbLeft(w, T + 400e3), '0:00');
  assert.equal(W.wbStop({ px: 10 }), null);
});

test('결정 카드: 대기 매수 → BUY · ⏳ 값 · 손절·목표 · 남은 시간 / 끝나면 ✗ 안 옴 (5분) 잠깐 / 계획 값 (pl)', () => {
  const fmt = v => (+(+v).toPrecision(5)).toString();
  const w = W.waitBuyOf({ pending: dipAut });
  const c = W.waitCard({ wb: w, lr: { decision: 'BUY', market: 'KRW-ME' }, now: T + 48e3, fmt });
  assert.equal(c.side, 'BUY'); assert.equal(c.entry, '⏳ 48.105'); assert.equal(c.label, '대기 4:12'); assert.equal(c.wait, 1);
  assert.equal(c.stop, '47.528'); assert.equal(c.target, '49.067');
  // 끝남 (안 옴): 만기 지남 · 보유 없음
  let t = W.wbTrack(null, w, { now: T + 1e3 });
  assert.equal(t.last, w); assert.equal(t.miss, null);
  t = W.wbTrack(t.last, null, { now: T + 301e3, held: [] });
  assert.deepEqual(t.miss, { m: 'KRW-ME', n: '매직에덴', at: T + 301e3, why: 'miss', min: 5 });
  const m = W.waitCard({ miss: t.miss, lr: { decision: 'BUY', market: 'KRW-ME' }, now: T + 310e3, fmt });
  assert.equal(m.entry, '✗ 안 옴 (5분)'); assert.equal(m.stop, '—');
  // 20초 뒤 지움
  const t2 = W.wbTrack(null, null, { now: T + 330e3, miss: t.miss });
  assert.equal(t2.miss, null);
  assert.equal(W.waitCard({ miss: t.miss, now: T + 330e3, lr: null }), null);
  // 일찍 없어짐 → ✗ 취소 · 산 것(보유)·사는 중(결재 남음)이면 표시 없음
  assert.equal(W.wbTrack(w, null, { now: T + 60e3 }).miss.why, 'cancel');
  assert.equal(W.wbTrack(w, null, { now: T + 60e3, held: ['KRW-ME'] }).miss, null);
  assert.equal(W.wbTrack(w, null, { now: T + 60e3, busyM: 'KRW-ME' }).miss, null);
  // 보통 BUY: 서버 resultLite pl → 진입·손절·목표 (예전엔 —)
  const p = W.waitCard({ lr: { decision: 'BUY', market: 'KRW-X', pl: { e: 1000, s: 988, t: 1020 } }, fmt });
  assert.deepEqual([p.side, p.entry, p.stop, p.target, p.label], ['BUY', '1000', '988', '1020', '진입']);
  // ⏱ 회의 가격 대기 작전 (st.waits) 도
  const d = W.waitCard({ lr: { decision: 'BUY', market: 'KRW-D' }, waits: [{ market: 'KRW-D', entry: 500, expiresAt: T + 90e3, plan: { stop_price: 490, target_price: 520 } }], now: T, fmt });
  assert.deepEqual([d.entry, d.stop, d.target, d.label], ['⏳ 500', '490', '520', '대기 1:30']);
  assert.equal(W.waitCard({ lr: { decision: 'HOLD', market: 'KRW-X' } }), null);
  assert.equal(W.waitCard({ lr: { decision: 'BUY', market: 'KRW-X' } }), null, '값 모르면 예전 그대로');
});

test('planOf: BUY 만 · 진입 = 시세 · 손절 < 진입 < 목표 만', () => {
  assert.deepEqual(W.planOf({ decision: 'BUY', market: 'KRW-A', pick: { ticker: { price: 100 } }, plan: { stop_price: 98, target_price: 104 } }), { e: 100, s: 98, t: 104 });
  assert.deepEqual(W.planOf({ decision: 'BUY', market: 'KRW-A', board: [{ market: 'KRW-A', price: 50 }], plan: { stop_price: 60, target_price: 40 } }), { e: 50 });
  assert.deepEqual(W.planOf({ decision: 'BUY', pl: { e: 10, s: 9, t: 11 } }), { e: 10, s: 9, t: 11 });
  assert.equal(W.planOf({ decision: 'HOLD', pick: { ticker: { price: 1 } } }), null);
  assert.equal(W.planOf({ decision: 'BUY' }), null);
});

test('차트: 칩 결재 대기 → 대기 매수 · 대기 선 (굵은 점선 + 손절·익절 얇은 선) · 만기 지나면 없음 · 남은 시간 고침', () => {
  const w = W.waitBuyOf({ pending: dipAut });
  const coins = W.wbChip(chartCoins({ positions: [], pending: dipAut }, null), w);
  assert.deepEqual(coins.map(c => c.market + '|' + chipTag(c)), ['KRW-ME|대기 매수', 'KRW-BTC|']);
  const fmt = v => (+(+v).toPrecision(5)).toString();
  const L = W.wbLines(w, T + 48e3, fmt);
  assert.deepEqual(L.map(x => x[2]), ['⏳ 대기 매수 48.105 · 4:12', '손절(대기 매수)', '익절(대기 매수)']);
  assert.deepEqual(L.map(x => x[3]), [2, 1, 1]);
  assert.deepEqual(W.wbLines(w, T + 301e3), []);
  // 가짜 차트
  const made = [];
  const ch = { L: { LineStyle: { Dashed: 2, Dotted: 1 } }, lines: [], marks: [1], candles: { createPriceLine: o => { const ln = { o, applyOptions(x) { Object.assign(this.o, x); } }; made.push(ln); return ln; } } };
  const h = W.drawWb(ch, w, { now: T + 48e3, fmt });
  assert.equal(ch.lines.length, 3); assert.equal(ch.marks.length, 4); assert.equal(made[0].o.lineStyle, 2); assert.equal(made[1].o.lineStyle, 1);
  assert.equal(W.tickWb(h, T + 60e3, fmt), true); assert.equal(made[0].o.title, '⏳ 대기 매수 48.105 · 4:00');
  assert.equal(W.tickWb(h, T + 301e3, fmt), false);
  assert.equal(W.drawWb(ch, null), null); assert.equal(W.drawWb({}, w), null);
});

test('서버: stSlice wb (숫자·짧은 글만) · resultLite pl · 폰 viewer → st.wbView · 예전 서버면 null', () => {
  const sl = H.stSlice({ st: { positions: [], day: {}, pending: dipAut }, cfg: { mode: 'live' } }, { now: T });
  assert.equal(sl.wb.m, 'KRW-ME'); assert.equal(sl.wb.px, PX); assert.equal(sl.wb.u, T + 300e3);
  assert.deepEqual(Object.keys(sl.wb).sort(), ['k', 'm', 'n', 'px', 'px0', 's', 'sp', 'tp', 'u']);
  assert.ok(JSON.stringify(sl.wb).length < 200);
  assert.equal(H.stSlice({ st: { positions: [], day: {}, pending: pend() }, cfg: {} }).wb, null);
  assert.equal(H.stSlice({ st: { positions: [], day: {} }, cfg: {} }).wb, null);
  const r = H.resultLite({ decision: 'BUY', market: 'KRW-A', name: 'A', pick: { ticker: { price: 100 } }, plan: { stop_price: 98, target_price: 104 }, board: [] }, T);
  assert.deepEqual(r.pl, { e: 100, s: 98, t: 104 });
  assert.equal(H.resultLite({ decision: 'HOLD', market: 'KRW-A', board: [] }, T).pl, undefined);
  // 폰
  const engine = { cfg: { relayIP: '1.2.3.4', relayKey: 'k'.repeat(20), mode: 'live' }, st: { positions: [], day: {}, watch: { coins: [] } }, prices: {}, timer: null, stop() {}, start() {}, reload() {} };
  const v = VW.makeViewer({ engine, ui: {}, doc: null, ls: globalThis.localStorage, dev: 'ph-9', fetchImpl: async () => ({ ok: false, status: 404, text: async () => '{}' }), setI: () => 0, setT: () => 0, LP: null, toast: () => {}, tgMute: () => {}, pushLog: () => {}, confirm: () => true, lastRes: () => null });
  v.V.on = true;
  v.frame({ t: 'st', q: 1, d: { pos: [], wb: { ...sl.wb, evil: 'x', k: '??' }, pd: { m: 'KRW-ME', n: '매직에덴' } } });
  assert.equal(engine.st.pending, null);
  assert.equal(engine.st.wbView.px, PX); assert.equal(engine.st.wbView.k, 'aut'); assert.equal(engine.st.wbView.evil, undefined);
  assert.deepEqual(W.wbChip(chartCoins(engine.st, null), engine.st.wbView).map(chipTag), ['대기 매수', '']);
  v.frame({ t: 'st', q: 2, d: { wb: null } });
  assert.equal(engine.st.wbView, null);
  assert.equal(W.wbIn({ m: 'KRW-A', px: 0 }), null); assert.equal(W.wbIn('x'), null);
});

test('main · 보기만: 카드·차트에 연결 · 매매 코드(engine·broker)는 안 바뀜 · sw 목록', () => {
  const src = read('app/js/main.js');
  assert.match(src, /waitCard\(\{ wb, miss: wbMiss/);
  assert.match(src, /wbChip\(chartCoins\(engine\.st, lastResult, chSel\.market/);
  assert.match(src, /drawWb\(chart, wbc/);
  assert.match(src, /tickWb\(wbH/);
  assert.ok(!/waitshow/.test(read('app/js/engine.js')) && !/waitshow/.test(read('app/js/broker.js')));
  assert.ok(read('app/sw.js').includes("'js/waitshow.js'"));
  const ws = read('app/js/waitshow.js');
  assert.ok(!/approve|broker|\.buy\(|save\(/.test(ws.replace(/\/\/.*$/gm, '')), '매매·저장 안 부름');
});

// v228.52 검사 고침 ① 대기로 산 코인을 나중에 팔아도 '✗ 안 옴' 안 뜸 (보유 중에도 wbTrack 이 돎)
test('검사 고침 ①: 대기 → 보유(산 것) → 판 뒤에도 miss 없음 · renderVerdict 는 pos 보다 먼저 wbTrack', () => {
  const w = W.waitBuyOf({ pending: dipAut });
  const a = W.wbTrack(w, null, { now: T + 60e3, held: ['KRW-ME'] });
  assert.equal(a.miss, null); assert.equal(a.last, null);
  const b = W.wbTrack(a.last, null, { now: T + 900e3, held: [] });
  assert.equal(b.miss, null, '판 뒤 안 옴 안 뜸');
  // 서버 스냅샷이 wb:null 과 새 pos 를 같이 보낸 경우도 같음
  const c = W.wbTrack(w, null, { now: T + 400e3, held: ['KRW-ME'] });
  assert.equal(c.miss, null);
  const src = read('app/js/main.js'), rv = src.slice(src.indexOf('function renderVerdict()'));
  const iT = rv.indexOf('wbTrack(wbLast'), iP = rv.indexOf('if (pos) {');
  assert.ok(iT > 0 && iP > 0 && iT < iP, 'wbTrack 이 if (pos) 앞');
});

// ② 서버 모드 결재 대기: 카드는 sizePlan 뒤 손절·목표 (회의 계획 raw 값 아님)
test('검사 고침 ②: stSlice pd 에 크기 맞춘 px·s·t → viewer pdView → waitCard 가 pl 보다 먼저', () => {
  const sl = H.stSlice({ st: { positions: [], day: {}, pending: pend({ price: 1000, stop: 988, target: 1015 }) }, cfg: { mode: 'live' } }, { now: T });
  assert.deepEqual(sl.pd, { m: 'KRW-ME', n: '매직에덴', px: 1000, s: 988, t: 1015 });
  const engine = { cfg: { relayIP: '1.2.3.4', relayKey: 'k'.repeat(20), mode: 'live' }, st: { positions: [], day: {}, watch: { coins: [] } }, prices: {}, timer: null, stop() {}, start() {}, reload() {} };
  const v = VW.makeViewer({ engine, ui: {}, doc: null, ls: globalThis.localStorage, dev: 'ph-8', fetchImpl: async () => ({ ok: false, status: 404, text: async () => '{}' }), setI: () => 0, setT: () => 0, LP: null, toast: () => {}, tgMute: () => {}, pushLog: () => {}, confirm: () => true, lastRes: () => null });
  v.V.on = true;
  v.frame({ t: 'st', q: 1, d: { pos: [], pd: { ...sl.pd, evil: 'x' } } });
  assert.deepEqual(engine.st.pdView, { market: 'KRW-ME', name: '매직에덴', price: 1000, stop: 988, target: 1015 });
  const fmt = x => String(+(+x).toFixed(3));
  const lr = { decision: 'BUY', market: 'KRW-ME', pl: { e: 1000, s: 970, t: 1060 } }; // 회의 raw: -3%
  const c = W.waitCard({ lr, pd: engine.st.pdView, fmt });
  assert.deepEqual([c.entry, c.stop, c.target], ['1000', '988', '1015']);
  // 다른 코인 결재면 pl 그대로 · 값 없는 예전 서버 pd 도 pl
  assert.equal(W.waitCard({ lr, pd: { market: 'KRW-X', price: 5, stop: 4, target: 6 }, fmt }).stop, '970');
  assert.equal(W.waitCard({ lr, pd: { market: 'KRW-ME', name: 'x' }, fmt }).stop, '970');
  assert.match(read('app/js/main.js'), /waitCard\(\{[^)]*pd: engine\.st\.pdView/);
});

// ③ 차트: 샀거나 취소·새 대기면 15초 기다리지 않고 5초 안에 다시 그림
test('검사 고침 ③: wbStale', () => {
  const w = W.waitBuyOf({ pending: dipAut }), h = { line: {}, w };
  assert.equal(W.wbStale(h, w, 'KRW-ME'), false, '같은 대기면 그대로');
  assert.equal(W.wbStale(h, null, 'KRW-ME'), true, '샀거나 취소');
  assert.equal(W.wbStale(h, { ...w, s: w.s + 1 }, 'KRW-ME'), true, '새 대기');
  assert.equal(W.wbStale(h, { ...w, m: 'KRW-X' }, 'KRW-ME'), true);
  assert.equal(W.wbStale(null, w, 'KRW-ME', T + 60e3), true, '이 코인에 새 대기 → 선 그림');
  assert.equal(W.wbStale(null, w, 'KRW-BTC'), false);
  assert.equal(W.wbStale(null, null, 'KRW-ME'), false);
  assert.equal(W.wbStale(null, w, null), false, '보유 코인 차트');
  assert.equal(W.wbStale(null, w, 'KRW-ME', w.u + 1), false, '끝난 대기 → 다시 그리기 안 돎');
  const src = read('app/js/main.js'), lv = src.slice(src.indexOf('chLive = setInterval'));
  const iS = lv.indexOf('wbStale(wbH, curWb(),'), iK = lv.indexOf('tickWb(wbH');
  assert.ok(iS > 0 && iS < iK, 'chLive 에서 tickWb 앞');
});
