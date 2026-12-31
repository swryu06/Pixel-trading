// 🔧 v198 검사 뒤 손봄: 같은 코인 지킴에 다른 회의도 · 업비트·바이낸스 🚧 문턱 · aiPicksOf 기준 · 정기 회의 시계 · 매수 유형 · 훑기 · 실시간 반등 · 오래된 시세 · 요청
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const I = await import('../../app/js/instant.js');
const W = await import('../../app/js/engine-watch.js');
const { IM } = I;
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.UTC(2026, 11, 22, 3, 0);
const LEAD = (o = {}) => ({ info: () => ({ bt1m: 0, gapPct: -0.5, usualGapPct: 0, n: 9, ...o }), sane: x => Math.abs(x.usualGapPct) < 8 });

function eng(o = {}) {
  S.save(IM.key, null);
  const said = [], met = [];
  const self = {
    ...I.methods,
    cfg: { style: 'scalp', instantMeet: 'on', aiDailyBudgetKRW: 5000, upbit: true, binance: true, mode: 'dry', ...(o.cfg || {}) },
    st: { kill: false, positions: [], day: { aiKRW: 0 }, watch: { coins: [] }, waits: [], lastCycle: 0, pending: null, upBlock: {} },
    llm: { ready: true }, brakeLevel: 'normal', prices: {}, names: { 'KRW-XRP': '리플' }, busy: false,
    block: () => '', hourPaused: () => '', creditWait: () => false, ph: () => ({ phase: 'trade' }),
    log: t => said.push(t), save() {}, imScanAt: Infinity,
    earlyMeet: async x => { met.push(x); },
  };
  for (const [k, v] of Object.entries(o)) if (k !== 'cfg') self[k] = v;
  return { e: self, said, met };
}
const rtSig = (e, m, now, px = 100.5) => { (e.imRt ||= {})[m] = [[now - 40e3, 100], [now - 30e3, 99], [now, px]]; e.st.watch.coins.push({ m, px: 100 }); };

test('1 같은 코인: 정기·앞당긴 회의가 본 코인도 20분 지킴 (1% 넘게 오르면 엶) · earlyMeet 이 focus 를 기록', async () => {
  mem.clear();
  const { e, met } = eng(); const now = T0;
  rtSig(e, 'KRW-XRP', now);
  e.imMark(['KRW-XRP', 'KRW-A'], now - 60e3); // 방금 정기 회의가 본 후보
  assert.equal(await e.imTick(e.ph(), true, now), null, '정기 회의 1분 뒤 같은 코인은 안 엶'); assert.equal(met.length, 0);
  assert.equal(e.imG(now).seen['KRW-XRP'].px, 100, '후보 가격 기록');
  const b = eng(); rtSig(b.e, 'KRW-XRP', now, 101.5); b.e.imMark(['KRW-XRP'], now - 60e3);
  assert.equal((await b.e.imTick(b.e.ph(), true, now)).m, 'KRW-XRP', '1% 넘게 오르면 엶');
  // 20분 지나면 기록 버림
  assert.deepEqual(I.imPrune({ a: { at: now - 21 * 60e3 }, b: { at: now - 60e3 } }, now), { b: { at: now - 60e3 } });
  // earlyMeet (예전 업비트·바이낸스·박스 돌파 회의) 도 기록
  const marks = [];
  const fake = { cfg: {}, st: {}, ui: { say() {}, fx() {} }, imMark: ms => marks.push(ms), cycle: async () => {} };
  await W.methods.earlyMeet.call(fake, { kind: 'upbit', focus: [{ market: 'KRW-Q', name: 'Q' }], who: 'DIANA', text: 'x' });
  assert.deepEqual(marks, [['KRW-Q']]);
  // ⚙ 꺼짐이면 기록 안 함
  const c = eng({ cfg: { instantMeet: 'off' } }); c.e.imMark(['KRW-A'], now); assert.equal(c.e.imState, undefined);
  // 엔진 연결
  const src = read('app/js/engine.js');
  assert.match(src, /this\.imMark\?\.\(snap\.picks\.map\(p => p\.market\)\)/);
  assert.match(read('app/js/engine-watch.js'), /this\.imMark\?\.\(\(focus \|\| \[\]\)\.map\(f => f\?\.market\)\)/);
});

test('1 예전 선행 감시가 방금 본 코인(leadSeen) · 다른 앞당긴 회의 3분 안이면 안 엶 (줄은 그대로)', async () => {
  mem.clear();
  const now = T0;
  const { e, met } = eng(); e.imUp = { h: [{ px: { 'KRW-U': 1 } }], info: () => ({ p1: 1, vx: 5, v1: 5e7 }) }; e.up = LEAD();
  e.leadSeen = { 'KRW-U': now - 5 * 60e3 };
  assert.equal(await e.imTick(e.ph(), true, now), null); assert.equal(met.length, 0);
  const b = eng(); rtSig(b.e, 'KRW-A', now); b.e.st.lastEarly = now - 60e3;
  assert.equal(await b.e.imTick(b.e.ph(), true, now), null);
  b.e.busy = true; b.e.st.lastEarly = now - 60e3; await b.e.imTick(b.e.ph(), false, now); assert.ok(b.e.imG(now).q, '줄');
  b.e.busy = false; b.e.imRt = {};
  assert.equal(await b.e.imTick(b.e.ph(), true, now + 30e3), null); assert.ok(b.e.imG(now).q, '줄은 남음');
  assert.equal((await b.e.imTick(b.e.ph(), true, now + 2 * 60e3 + 1)).m, 'KRW-A', '3분 지나면 줄 코인');
});

test('2 업비트·바이낸스: 빗썸 모름·평소 차이 이상(다른 코인)·차이 안 벌어짐·거래대금 적음·오래된 시세면 신호 없음', () => {
  const f = new I.ImFlow(), K = 1e5;
  for (let i = 0; i <= 5; i++) f.push(T0 + i * 60e3, { 'KRW-X': 1000 }, { 'KRW-X': (1000 + i * 100) * K });
  const now = T0 + 6 * 60e3; f.push(now, { 'KRW-X': 1012 }, { 'KRW-X': 1900 * K });
  const ok = { bt1m: 0.1, gapPct: -0.5, usualGapPct: 0 };
  assert.equal(I.upSigs(f, () => ok, ['KRW-X'], now).length, 1);
  assert.equal(I.upSigs(f, () => ok, ['KRW-X'], now)[0].lead, ok, '🚧 문턱용 자료');
  assert.equal(I.upSigs(f, () => null, ['KRW-X'], now).length, 0, '빗썸 모름');
  assert.equal(I.upSigs(f, () => ({ ...ok, gapPct: -0.05 }), ['KRW-X'], now).length, 0, '차이 안 벌어짐');
  assert.equal(I.upSigs(f, () => ok, ['KRW-X'], now + 31e3).length, 0, '30초 넘은 시세');
  // 엔진 lead: 기록 5번↑ · sane
  const { e } = eng(); e.imUp = f; e.up = LEAD({ usualGapPct: 20, gapPct: 19 });
  assert.equal(e.imSigs(now).filter(s => s.src === 'upbit').length, 0, '평소 차이 20% = 같은 기호 다른 코인');
  e.up = LEAD({ n: 3 }); assert.equal(e.imSigs(now).filter(s => s.src === 'upbit').length, 0, '기록 3번');
  e.up = LEAD(); assert.equal(e.imSigs(now).filter(s => s.src === 'upbit').length, 1);
  // 거래대금 적은 코인 (1분 4백만 원): 배수가 커도 안 씀
  const g = new I.ImFlow();
  for (let i = 0; i <= 5; i++) g.push(T0 + i * 60e3, { 'KRW-X': 1000 }, { 'KRW-X': i * 1e5 });
  g.push(now, { 'KRW-X': 1012 }, { 'KRW-X': 5e5 + 4e6 });
  assert.ok(g.info('KRW-X', now).vx >= 3); assert.equal(I.upSigs(g, () => ok, ['KRW-X'], now).length, 0);
  // 바이낸스: 큰 코인 아니면 차이 벌어져야
  const b = new I.ImFlow(); b.push(T0, { 'KRW-SOL': 100 }); b.push(T0 + 60e3, { 'KRW-SOL': 101 });
  assert.equal(I.bnSigs(b, () => ({ bt1m: 0, gapPct: 0, usualGapPct: 0 }), ['KRW-SOL'], T0 + 60e3).length, 0);
  assert.equal(I.bnSigs(b, () => ({ bt1m: 0, gapPct: -0.9, usualGapPct: 0 }), ['KRW-SOL'], T0 + 60e3).length, 1);
});

test('2 업비트·바이낸스 즉시 회의도 🚧 문턱: 막히면 회의·셈 없음 + 그 코인 20분 쉼 · 통과면 엶', async () => {
  mem.clear();
  const now = T0, gates = [];
  const { e, met } = eng({ upbitGate: async ev => { gates.push(ev); return false; } });
  e.imUp = { h: [{ px: { 'KRW-U': 1 } }], info: () => ({ p1: 1, vx: 5, v1: 5e7 }) }; e.up = LEAD();
  assert.equal(await e.imTick(e.ph(), true, now), null); assert.equal(met.length, 0);
  assert.equal(gates[0].kind, 'upbit'); assert.equal(gates[0].focus[0].market, 'KRW-U'); assert.equal(gates[0].focus[0].lead.gapPct, -0.5);
  const g = e.imG(now); assert.equal(g.tot.meet, 0, '셈 안 함'); assert.ok(g.seen['KRW-U']); assert.equal(e.leadSeen['KRW-U'], now);
  assert.equal(await e.imTick(e.ph(), true, now + 60e3), null); assert.equal(gates.length, 1, '다시 문턱 안 봄');
  const b = eng({ upbitGate: async () => true }); b.e.imBn = { h: [{ px: { 'KRW-ETH': 1 } }], info: () => ({ p1: 0.6 }) }; b.e.bn = LEAD();
  await b.e.imTick(b.e.ph(), true, now); assert.equal(b.met[0].focus[0].market, 'KRW-ETH'); assert.equal(b.e.imG(now).tot.meet, 1);
  // 실시간·시완은 문턱 안 거침 (예전대로)
  const c = eng({ upbitGate: async () => { throw new Error('부르면 안 됨'); } }); rtSig(c.e, 'KRW-A', now);
  assert.equal((await c.e.imTick(c.e.ph(), true, now)).m, 'KRW-A');
});

test('4 정기 회의 시계: 즉시 회의가 lastCycle 을 원래대로 (단 3분 뒤부터) · 신호 코인 아닌 후보는 매수 유형 meet', async () => {
  mem.clear();
  const now = T0, every = 10;
  const { e } = eng({ everyMin: () => every });
  e.st.lastCycle = now - 4 * 60e3;
  e.earlyMeet = async () => { e.st.lastCycle = Date.now(); };
  rtSig(e, 'KRW-A', now); await e.imTick(e.ph(), true, now);
  assert.ok(e.st.lastCycle < Date.now() - 6 * 60e3, '즉시 회의 시각으로 안 바뀜 (정기 회의 시계 그대로)');
  // 오토 모드가 0으로 둔 것은 그대로
  const b = eng({ everyMin: () => every }); b.e.st.lastCycle = now - 4 * 60e3; b.e.earlyMeet = async () => { b.e.st.lastCycle = 0; };
  rtSig(b.e, 'KRW-A', now); await b.e.imTick(b.e.ph(), true, now); assert.equal(b.e.st.lastCycle, 0);
  const { Engine } = await import('../../app/js/engine.js');
  const x = Object.create(Engine.prototype); x.via = 'instant'; x.focus = [{ market: 'KRW-A' }];
  assert.equal(x.viaFor('KRW-A'), 'instant'); assert.equal(x.viaFor('KRW-B'), 'meet');
  x.via = 'breakout'; assert.equal(x.viaFor('KRW-B'), 'breakout'); x.via = ''; assert.equal(x.viaFor('KRW-B'), 'meet');
  const src = read('app/js/engine.js');
  assert.match(src, /via: res\.via \|\| this\.viaFor\(res\.market\)/); assert.match(src, /via: this\.viaFor\(pick\.market\)/);
  assert.match(src, /if \(p\.via === 'instant' && scoutPos\.via !== 'instant'\) this\.imAddBuy\?\.\(p\.market\)/);
});

test('4 매수 수: 기록에 없는 코인은 출처를 지어내지 않음 (기타) · ➕ 더 산 것도 셈', () => {
  mem.clear();
  const { e } = eng(); const g = e.imG(T0); I.imRecord(g, { src: 'upbit', m: 'KRW-A', px: 1 }, T0);
  e.st.positions = [{ market: 'KRW-Z', via: 'instant' }];
  e.imBuys(T0); assert.deepEqual(g.buy, { 기타: 1 });
  e.imAddBuy('KRW-A', T0); assert.deepEqual([g.buy.upbit, g.tot.buy], [1, 2]);
});

test('5 📐 훑기: 새로 된 코인만 (이어지는 자리는 안 냄) · 장면은 30번↑ · 보정 전·후 중 낮은 값', async () => {
  const bars = Array.from({ length: 200 }, (_, i) => ({ candle_date_time_kst: new Date(T0 - (200 - i) * 300e3 + 9 * 3600e3).toISOString().slice(0, 19), opening_price: 100, high_price: 101, low_price: 99, trade_price: 100, candle_acc_trade_price: 1e6, candle_acc_trade_volume: 1e4 }));
  const { e } = eng({ api: { candles: async () => bars.slice().reverse() } });
  e.st.watch.coins = [{ m: 'KRW-A' }];
  // scanRows 를 직접 바꾸기 어려워 imHot 로 확인: 처음엔 기록만
  e.imHot = {};
  await e.imScan(T0); assert.equal(e.imHot['KRW-A'], false); assert.deepEqual(e.imCand, []);
  // 순수 함수: 장면
  const s = [{ market: 'KRW-A', bars: [{ close: 1 }] }];
  const r = (k, o = {}) => I.scanRows(s, { floor: 0.15, analog: true, scenesOf: () => ({}), sceneOf: () => k, ...o });
  assert.equal(r({ n: 20, ev: 0.5, baseEv: 0 }).length, 0, '20번');
  assert.equal(r({ n: 40, ev: 0.5, baseEv: 0, calN: 30, evCal: 0.1 }).length, 0, '보정이 낮으면 낮은 값');
  assert.equal(r({ n: 40, ev: 0.2, baseEv: 0, calN: 30, evCal: 0.6 })[0].ev, 0.2, '보정이 높아도 낮은 값');
  // 엣지: 지난번 아님 → 이번 됨만
  const st = { imHot: { 'KRW-A': true, 'KRW-B': false } };
  const rows = [{ m: 'KRW-A' }, { m: 'KRW-B' }], fresh = rows.filter(x => st.imHot[x.m] === false);
  assert.deepEqual(fresh.map(x => x.m), ['KRW-B']);
  assert.match(read('app/js/instant.js'), /fresh = rows\.filter\(r => hot\[r\.m\] === false\)/);
});

test('6 ⚡ 실시간: 폭락 뒤 +1% 반등은 급변 아님 (1분 전보다 아래)', () => {
  assert.equal(I.rtMove([[T0, 105], [T0 + 10e3, 100], [T0 + 30e3, 101.2]], T0 + 30e3), null);
  assert.equal(I.rtMove([[T0, 100], [T0 + 10e3, 99.5], [T0 + 30e3, 101]], T0 + 30e3), 1.51);
});

test('8·9·11 같은 점검 뒤 회의 안 엶 · 훑기는 결재 대기·매수 중·정기 회의 때 안 함 (시작한 점검은 회의 안 엶) · 열 수 없으면 덜 받음', async () => {
  const src = read('app/js/engine.js');
  assert.match(src, /if \(imGo\) \{ this\.ui\.render\(this\); return;/);
  assert.match(src, /if \(this\.via === 'instant' && !\(this\.focus \|\| \[\]\)\.some\(f => snap\.picks\.some\(p => p\.market === f\.market\)\)\) \{/);
  const { e } = eng({ api: { candles: async () => [] } }); e.imScanAt = 0; e.st.watch.coins = [{ m: 'KRW-A' }]; e.st.lastCycle = T0 - 2 * 60e3;
  e.st.pending = { market: 'KRW-Z' }; await e.imTick(e.ph(), false, T0); assert.equal(e.imScanAt, 0, '결재 대기');
  e.st.pending = null; e.buyN = 1; await e.imTick(e.ph(), false, T0); assert.equal(e.imScanAt, 0, '매수 중');
  e.buyN = 0; await e.imTick(e.ph(), true, T0, true); assert.equal(e.imScanAt, 0, '정기 회의 때');
  rtSig(e, 'KRW-B', T0);
  const met = []; e.earlyMeet = async x => met.push(x);
  assert.equal(await e.imTick(e.ph(), true, T0), null); assert.equal(e.imScanAt, T0); assert.equal(met.length, 0, '훑기 시작한 점검');
  assert.equal((await e.imTick(e.ph(), true, T0 + 5e3)).m, 'KRW-B', '다음 점검');
  // 받는 간격·회의 중 받기
  const b = eng().e; b.imWhy = '쉬는 시간: 🕒'; assert.equal(b.imLeadMs(15e3), 15e3);
  b.busy = true; assert.equal(b.imBusyPoll({ phase: 'trade' }), false, '열 수 없는 때');
  b.imWhy = ''; assert.equal(b.imBusyPoll({ phase: 'trade' }, T0), true);
  b.imG(T0).q = { at: T0, sig: { m: 'KRW-A' } }; assert.equal(b.imBusyPoll({ phase: 'trade' }, T0 + 1e3), false, '이미 줄 섬');
  assert.equal(b.imBusyPoll({ phase: 'trade' }, T0 + IM.qMs + 1), true);
});
