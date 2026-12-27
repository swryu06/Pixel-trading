// 🟢 v228.x 👔 조건 닿으면 그냥 삼 (대표님: "첫번째 눌렸는데 안 삼 · 두번째 대기주문이 있어서 안 사는 게 뭐야 그냥 사라고")
//  겹친 작전: 먼저 닿은 쪽이 사고 같은 코인 다른 작전은 정리 (두 번 안 삼) · 다른 일로 바쁘면 조건 시간 안에서 다시 · 같은 코인 주문이 돌면 1분
//  눌림 줄 닿으면 바로 (양봉 안 기다림) · 손절 아래면 취소 · 다시 켜도 실전 이어 봄 · 회의·승우 눌림 대기 바로 실전 · 막는 관문은 그대로
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const AMm = await import('../../app/js/acemore.js');
const AC = await import('../../app/js/acecond.js');
const WG = await import('../../app/js/waitgo.js');
const W = await import('../../app/js/waitscore.js');
const AL = await import('../../app/js/allin.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const MIN = 60e3;
const t0 = Date.parse('2026-12-20T03:00:00Z'), kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const cfg = (o = {}) => ({ ...S.DEFAULT_SETTINGS, feePct: 0.04, slippagePct: 0.05, mode: 'dry', ...o });
const reset = () => { mem.clear(); AMm._amReset(); };
// 1분봉 (빗썸 모양): 앞 20개 평평 + t0 봉 (o.k 마지막 봉 종가 · o.low · o.vol) + 더 (o.more: [{ k, close, low }])
const raw = (o = {}) => [...Array.from({ length: 20 }, (_, i) => ({ candle_date_time_kst: kst(t0 - (20 - i) * MIN), opening_price: 1000, high_price: 1001, low_price: 999, trade_price: 1000, candle_acc_trade_volume: 10 })),
  { candle_date_time_kst: kst(t0), opening_price: 1000, high_price: Math.max(1001, o.close ?? 1000), low_price: o.low ?? 999, trade_price: o.close ?? 1000, candle_acc_trade_volume: o.vol ?? 20 },
  ...(o.more || []).map(b => ({ candle_date_time_kst: kst(t0 + b.k * MIN), opening_price: b.open ?? 1000, high_price: Math.max(1001, b.close), low_price: b.low ?? Math.min(999, b.close), trade_price: b.close, candle_acc_trade_volume: 10 }))];
class E { async propose(res) { if (this.no) return this.no; (this.got ||= []).push(res); return 'buy'; } async buyStep() { return 'zen'; } tick() { return Promise.resolve(); } stop() {} v175Tick() {} s2SizeX() { return null; } save() {} }
AMm.amInstall(E); AC.acInstall(E); WG.wgInstall(E);
const mk = (c = cfg()) => { const e = new E(); e.cfg = c; e.said = []; e.ui = { say: (w, t) => e.said.push([w, t]), busy() {} }; e.st = { positions: [], waits: [], day: { trades: 0, realized: 0 } }; e.timer = 1; e.needConf = () => 65; e.block = () => ''; e.ph = () => ({}); e.acLoaded = 1; return e; };
const W4 = (o = {}) => ({ lvl: 1003, brk: 1004, sup: 990, lo: 987.03, stop: 980, px0: 1000, sp: 2, tp: 3, until: t0 + 15 * MIN, live: true, ...o });
const r0 = (m = 'KRW-W', o = {}) => ({ market: m, name: '더블유', decision: 'HOLD', amW: W4(), pick: { market: m, ticker: { price: 1000 } }, plan: { stop_price: 980, target_price: 1030 }, ace: { decision: 'HOLD', confidence: 40, risk_codes: ['resistance'] }, guard: { approve: false, size_multiplier: 1 }, ...o });
const said = (e, re) => e.said.some(([, t]) => re.test(t));

test('겹친 작전: 같은 코인 ⏳ 대기 작전(그림자 포함)·⏳ 조건부가 있어도 👔 조건이 먼저 닿으면 삼 → 나머지는 정리 (두 번 안 삼)', async () => {
  reset();
  const e = mk(); e.api = { candles: async () => raw({ close: 1004 }) };
  const w = { market: 'KRW-W', name: '더블유', entry: 990, kind: 'dip', atrPct: 1, sh: 1, setAt: t0, expiresAt: t0 + 30 * MIN };
  W.waitNew(w, e.cfg, { now: t0 }); assert.ok(w.wl, '대기 작전 채점 줄');
  e.st.waits = [w];
  e.acOn = [{ id: 'ac1', m: 'KRW-W', c: { k: 'priceAbove', op: '>=', v: 1003, ttl: 5 }, until: t0 + 5 * MIN, live: true, res: r0(), px0: 1000, sp: 2, n: '더블유', at: t0 }];
  e.amAdd(r0(), t0);
  assert.equal(e.amNo(e.amOn[0], 1004, 1004), '', '같은 코인 대기 작전이 있어도 막지 않음 (예전: wait)');
  assert.equal(e.wgOthers('KRW-W', e.amOn[0]).length, 2);
  await e.amTickE(t0 + 61e3);
  assert.equal(e.got?.length, 1, e.said.map(x => x[1]).join('\n')); assert.equal(e.got[0].am, '4');
  assert.ok(said(e, /👔 더블유: 조건 닿음 → 삽니다 \(같은 코인 다른 작전은 정리\)/));
  assert.ok(said(e, /같은 코인 다른 작전 2개는 정리/));
  assert.deepEqual(e.st.waits, [], '⏳ 대기 작전 정리'); assert.equal(W.waitLog().find(r => r.id === w.wl).out, 'merged');
  assert.equal((e.acOn || []).length, 0, '⏳ 조건부 정리'); assert.equal(AC.acLog().length, 0);
  assert.equal(e.amOn.length, 0); assert.ok(!said(e, /대기 주문이 있어/));
  // 정리된 작전은 다시 안 삼: 같은 코인 새 확인을 돌려도 그대로 1번
  await e.amTickE(t0 + 75e3); await e.acTickE(t0 + 75e3); assert.equal(e.got.length, 1, '두 번 안 삼');
});

test('겹친 작전: 엔진 대기 작전 등 다른 길이 먼저 사면 같은 코인 👔 조건 주문·⏳ 조건부도 정리 · 못 사면(막힘) 그대로 둠 · 다른 코인은 안 건드림', async () => {
  reset();
  const e = mk(); e.api = { candles: async () => raw() };
  e.amAdd(r0('KRW-W'), t0); e.amAdd(r0('KRW-Q'), t0);
  e.no = 'block'; assert.equal(await e.propose({ market: 'KRW-W', name: '더블유' }), 'block');
  assert.equal(e.amOn.length, 2, '못 샀으면 정리 안 함');
  e.no = null; assert.equal(await e.propose({ market: 'KRW-W', name: '더블유' }), 'buy');
  assert.deepEqual(e.amOn.map(x => x.m), ['KRW-Q'], '산 코인만 정리');
  // ⚙ 끔: 예전 그대로 (정리 안 함 · 겹치면 wait)
  const o = mk(cfg({ waitGo: false })); o.amAdd(r0('KRW-W'), t0); o.st.waits = [{ market: 'KRW-W', entry: 990 }];
  assert.equal(o.amNo(o.amOn[0], 1004, 1004), 'wait'); await o.propose({ market: 'KRW-W' }); assert.equal(o.amOn.length, 1); assert.equal(o.st.waits.length, 1);
  assert.deepEqual(WG.wgOthers(o, 'KRW-W'), []);
});

test('다른 코인 주문·회의로 바쁨 → 조건 시간 안에서 다시 (지금 값으로) → 한가해지면 삼 · 기다리는 사이 손절 아래면 취소', async () => {
  reset();
  let px = 1004; const e = mk(); e.api = { candles: async (m, u, n) => (n <= 3 ? raw({ close: px }).slice(-2) : raw({ close: 1004 })) };
  e.amAdd(r0(), t0); e.busy = true;
  await e.amTickE(t0 + 61e3); assert.ok(e.amOn[0].trig); assert.equal(e.got, undefined);
  for (const dt of [20e3, 80e3, 200e3]) { await e.amTickE(t0 + 61e3 + dt); assert.equal(e.amOn.length, 1, `${dt / 1e3}초: 그대로 다시`); }
  e.busy = false; px = 1003; await e.amTickE(t0 + 61e3 + 210e3);
  assert.equal(e.got?.length, 1); assert.equal(e.got[0].pick.ticker.price, 1003, '지금 값으로 삼 (낡은 값 아님)');
  // 손절 아래로 내려감 → 취소
  reset(); px = 1004; const s = mk(); s.api = e.api; s.amAdd(r0(), t0); s.busy = true; await s.amTickE(t0 + 61e3);
  px = 979; await s.amTickE(t0 + 100e3); assert.equal(s.amOn.length, 0); assert.ok(said(s, /손절 980원 아래로 내려가 조건 주문 취소/)); assert.equal(s.got, undefined);
});

test('눌리면 사: 눌림 줄에 닿으면 바로 (양봉 안 기다림) · 이미 줄 아래여도 손절 위면 지금 값으로 · 손절 아래 마감이면 취소 · 너무 튀면 기다림', () => {
  const w = W4(), base = Array.from({ length: 20 }, (_, i) => ({ t: kst(t0 - (20 - i) * MIN), open: 1000, high: 1001, low: 999, close: 1000, volume: 10 }));
  const b = (k, o) => ({ t: kst(t0 + k * MIN), open: 1000, high: 1001, low: 999, close: 1000, volume: 10, ...o });
  // 닫힌 봉이 줄(990)에 닿고 음봉 마감 991 → 바로 삼 (예전: 다음 봉 양봉까지 기다림)
  let x = { at: t0, w }; let r = AMm.amBarStep(x, [...base, b(0, { low: 989, close: 991, open: 995 })], t0 + 61e3, true);
  assert.deepEqual([r.act, r.px, r.ref], ['pull', 991, 990]);
  x = { at: t0, w }; assert.equal(AMm.amBarStep(x, [...base, b(0, { low: 989, close: 991, open: 995 })], t0 + 61e3, false).act, null, '⚙ 끔: 예전처럼 양봉 기다림');
  // 대표님 화면처럼 줄(6.599 → 여기선 990) 아래로 더 내려감 (예전 띠 −0.3% 아래라 아예 안 셈) → 손절 위면 지금 값으로 삼
  x = { at: t0, w }; r = AMm.amBarStep(x, [...base, b(0, { low: 982, close: 983, open: 995 })], t0 + 61e3, true);
  assert.deepEqual([r.act, r.px], ['pull', 983]);
  x = { at: t0, w }; AMm.amBarStep(x, [...base, b(0, { low: 982, close: 983, open: 995 })], t0 + 61e3, false); assert.equal(x.pb, undefined, '예전: 띠 아래로 뚫으면 눌림 아님');
  // 만드는 중인 봉이 줄에 닿음 → 바로 (지금 값)
  x = { at: t0, w }; r = AMm.amBarStep(x, [...base, b(0, { low: 999, close: 1000 }), b(1, { low: 989.5, close: 990.5 })], t0 + 61e3 + 20e3, true);
  assert.deepEqual([r.act, r.px], ['pull', 990.5]);
  // 지금 값이 손절 아래 → 취소 · 꼬리만 손절 아래 찍고 올라온 닫힌 봉은 그대로
  x = { at: t0, w }; assert.equal(AMm.amBarStep(x, [...base, b(0, { low: 999, close: 1000 }), b(1, { low: 978, close: 979 })], t0 + 61e3 + 20e3, true).act, 'stop');
  x = { at: t0, w }; assert.equal(AMm.amBarStep(x, [...base, b(0, { low: 979, close: 979.5 })], t0 + 61e3, true).act, 'stop', '손절 아래 마감');
  x = { at: t0, w }; r = AMm.amBarStep(x, [...base, b(0, { low: 979, close: 989 })], t0 + 61e3, true); assert.equal(r.act, 'pull', '꼬리만 → 줄 아래 손절 위 값으로 삼');
  // 닿은 뒤 줄에서 추격 한도(+min(0.5%, 손절폭 2%×0.5)=+0.5%) 넘게 튐 → 기다림 · 다시 내려오면 삼
  x = { at: t0, w }; assert.equal(AMm.amBarStep(x, [...base, b(0, { low: 989, close: 996 })], t0 + 61e3, true).act, null); assert.equal(x.tc, t0);
  r = AMm.amBarStep(x, [...base, b(0, { low: 989, close: 996 }), b(1, { low: 993, close: 994 })], t0 + 121e3 + 5e3, true); assert.deepEqual([r.act, r.px], ['pull', 994]);
  // 줄에 안 닿음 → 없음 · 돌파는 예전 그대로 (닫힌 봉 + 거래량)
  x = { at: t0, w }; assert.equal(AMm.amBarStep(x, [...base, b(0, { low: 995, close: 997 })], t0 + 61e3, true).act, null);
  x = { at: t0, w }; assert.equal(AMm.amBarStep(x, [...base, b(0, { close: 1004, high: 1005, volume: 13 })], t0 + 61e3, true).act, 'brk');
});

test('엔진: 눌림 닿음 → 바로 삼 (손절·목표 같은 %) · 화면 글 · ⚙ 끔은 예전 글', async () => {
  reset();
  const e = mk(); e.api = { candles: async () => raw({ close: 983, low: 982 }) }; e.amAdd(r0(), t0);
  await e.amTickE(t0 + 61e3);
  assert.equal(e.got?.length, 1, e.said.map(x => x[1]).join('\n')); assert.equal(e.got[0].pick.ticker.price, 983); assert.equal(+e.got[0].plan.stop_price.toFixed(2), +(980 * 0.983).toFixed(2));
  assert.match(AMm.amWatchText(W4()), /990원까지 눌리면 바로 사요/); assert.match(AMm.amWatchText(W4(), false), /눌렸다 양봉이면/);
});

test('다시 켬: 실전이던 조건은 실전으로 이어 봄 (줄인 회의 결과 · 크기 한도) · 연습·쉼·시간 지남·끔이면 기록만', async () => {
  reset();
  const big = r0('KRW-W', { pick: { market: 'KRW-W', ticker: { price: 1000 }, f: { atrPct: 0.5 }, candles: Array.from({ length: 500 }, (_, i) => ({ c: i })), note: 'x'.repeat(5000) } });
  const e = mk(); e.amAdd(big, t0);
  const sv = JSON.parse(mem.get('pt.aceMoreW'))[0];
  assert.ok(sv.r && sv.r.market === 'KRW-W' && sv.r.pick.f.atrPct === 0.5 && !sv.r.pick.candles, '긴 목록 버림'); assert.ok(JSON.stringify(sv.r).length <= 12000);
  assert.equal(sv.res, undefined);
  const e2 = mk(); e2.api = { candles: async () => raw({ close: 1004 }) }; await e2.amTickE(t0 + 61e3);
  assert.equal(e2.got?.length, 1); assert.ok(said(e2, /다시 켜서 조건 주문을 실전으로 이어 봐요/));
  // 연습 모드면 다시 켜도 기록만
  reset(); mk().amAdd(r0(), t0); const e3 = mk(cfg({ aceMore: 'shadow' })); e3.api = { candles: async () => raw({ close: 1004 }) }; await e3.amTickE(t0 + 61e3); assert.equal(e3.got, undefined);
  // 시간 지남 → 안 불러옴
  reset(); mk().amAdd(r0(), t0); const e4 = mk(); e4.api = { candles: async () => raw({ close: 1004 }) }; await e4.amTickE(t0 + 16 * MIN); assert.equal(e4.got, undefined); assert.equal((e4.amOn || []).length, 0);
  // 연습으로 건 것(live 아님)은 줄인 결과도 저장 안 함
  reset(); const e5 = mk(); e5.amAdd(r0('KRW-W', { amW: W4({ live: false }) }), t0); assert.equal(JSON.parse(mem.get('pt.aceMoreW'))[0].r, undefined);
  // 아주 큰 결과는 꼭 쓰는 칸만 · 그래도 크면 null
  const fat = AMm.amResSlim({ market: 'KRW-W', name: '와이', zen: { a: 'y'.repeat(300), b: 'z'.repeat(300) }, plan: { stop_price: 1 }, pick: { market: 'KRW-W', ticker: { price: 1 }, f: { atrPct: 1 }, story: 'q'.repeat(300) } }, 400);
  assert.equal(fat?.pick?.f?.atrPct, 1); assert.equal(fat.zen, undefined); assert.equal(fat.pick.story, undefined);
  assert.equal(AMm.amResSlim({ market: 'KRW-W', name: 'y'.repeat(300) }, 50), null);
});

test('막는 관문은 그대로: 새 매수 멈춤 · 브레이커/하루 손실 등 block · 손실 중 보유(물타기 안 함) · 같은 코인 주문이 1분 넘게 돌면 취소', async () => {
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? () => {} : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, maxOpen: 5, maxTradesPerDay: 50, capitalKRW: 1e6 });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.day.trades = 0; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  Object.assign(e, AMm.amMethods);
  const x = { m: 'KRW-W', w: { sp: 2 } };
  e.st.waits = [{ market: 'KRW-W', entry: 990 }];
  e.st.kill = true; assert.equal(e.amNo(x, 1000, 1000), 'kill', '새 매수 멈춤');
  e.st.kill = false; e.block = () => '하루 손실 한도'; assert.equal(e.amNo(x, 1000, 1000), 'block');
  e.block = () => ''; e.st.positions = [{ market: 'KRW-W', entry: 1010, via: 'meet' }]; assert.equal(e.amNo(x, 1000, 1000), 'held', '손실 중 보유 → 물타기 안 함');
  e.st.positions = []; assert.equal(e.amNo(x, 1000, 1000), '');
  // 같은 코인 주문이 돎 → 1분까지만
  reset(); const f = mk(); f.api = { candles: async (m, u, n) => (n <= 3 ? raw({ close: 1004 }).slice(-2) : raw({ close: 1004 })) }; f.amAdd(r0(), t0); f.st.pending = { market: 'KRW-W' };
  await f.amTickE(t0 + 61e3); assert.equal(f.amOn[0].trigM, 1);
  await f.amTickE(t0 + 61e3 + 65e3); assert.equal(f.amOn.length, 0); assert.ok(said(f, /다른 주문이 오래 걸려 취소/)); assert.equal(f.got, undefined);
  // 소스: propose 안 관문(한 코인 한도·손실 중 물타기·현금·손절 폭·스프레드·보유 수)은 고정 파일 그대로 · 고정 파일에 waitgo 흔적 없음
  for (const p of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js', 'app/js/exitx.js', 'app/js/labhr.js']) assert.ok(!/waitgo|wgMerge|waitGo|dipGo/.test(read(p)), p);
  assert.match(read('app/js/engine.js'), /물타기는 하지 않습니다/);
  assert.ok(read('app/js/engine.js').trimEnd().endsWith('installSp(Engine);'));
});

test('회의·승우 눌림 대기: 기본 바로 실전 (평소 크기 · 그림자·×0.5 승격 안 씀) · ⚙ 끔을 고르면 그대로 끔 · ⚙ dipGo 끄면 예전 그림자', () => {
  mem.clear();
  assert.equal(S.DEFAULT_SETTINGS.dipGo, true); assert.equal(S.DEFAULT_SETTINGS.waitGo, true);
  assert.equal(AL.dipMode(S.DEFAULT_SETTINGS), 'live');
  assert.equal(AL.dipMode({ dipWait: 'shadow', dipShadow: true }), 'live', '예전 기본(그림자) 저장도 실전');
  assert.equal(AL.dipMode({ dipWait: false, dipShadow: false }), 'off', '⚙ 끔은 그대로');
  assert.equal(AL.dipMode({ dipGo: false }), 'shadow'); assert.equal(AL.dipMode({ dipGo: false, dipWait: true }), 'live');
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? () => {} : () => {}) }));
  Object.assign(e.cfg, S.DEFAULT_SETTINGS, { claudeKey: '', mode: 'live', style: 'scalp' }); e.st.waits = [];
  const w = { market: 'KRW-D', name: '디', entry: 990, kind: 'dip', atrPct: 1, setAt: Date.now(), expiresAt: Date.now() + 30 * MIN, scalp: true };
  e.addWaits([w]); assert.equal(e.st.waits.length, 1); assert.equal(w.sh, undefined, '그림자 아님'); assert.equal(w.dwl, undefined, '×0.5 승격 길 아님 (평소 크기)');
  const e2 = new Engine(new Proxy({}, { get: () => () => {} })); Object.assign(e2.cfg, S.DEFAULT_SETTINGS, { claudeKey: '', mode: 'live', style: 'scalp', dipGo: false }); e2.st.waits = [];
  const w2 = { ...w, market: 'KRW-E' }; e2.addWaits([w2]); assert.equal(w2.sh, 1, '⚙ 끄면 예전 그림자');
});

test('설정·화면·설치 자리', () => {
  const h = read('app/index.html');
  assert.match(h, /<select name="waitGo">/); assert.match(h, /<select name="dipGo">/);
  const m = read('app/js/main.js'); assert.equal((m.match(/'waitKeep', 'brdBand', 'waitGo', 'dipGo'\]/g) || []).length, 2);
  const u = read('app/js/settingsui.js'); assert.match(u, /waitGo: \['rules'/); assert.match(u, /dipGo: \['rules'/);
  assert.match(read('app/sw.js'), /'js\/waitgo\.js'/);
  assert.match(read('app/js/simpass.js'), /import\('\.\/waitgo\.js'\)\.then\(m => m\.wgInstall\(Engine\)\)/);
  assert.doesNotMatch(read('app/js/waitgo.js'), /claude|opus|sonnet|haiku|fable/i);
  assert.match(read('app/js/acemore.js'), /조건 닿음 → 삽니다 \(같은 코인 다른 작전은 정리\)/);
});

// 🔧 검토 (적대적 리뷰) 고친 것
test('검토: 바빠서 다시 볼 때 돌파가 저항 아래로 되돌아왔으면 낡은 돌파로 안 삼 → 다시 지켜봄 · 너무 올랐어도 다시 지켜봄', async () => {
  reset();
  let px = 1004; const e = mk(); e.api = { candles: async (m, u, n) => (n <= 3 ? raw({ close: px }).slice(-2) : raw({ close: 1000 })) };
  e.api.candles = async (m, u, n) => (n <= 3 ? raw({ close: px }).slice(-2) : raw({ close: 1004 }));
  e.amAdd(r0(), t0); e.busy = true; await e.amTickE(t0 + 61e3); assert.equal(e.amOn[0].trig?.act, 'brk');
  e.busy = false; px = 1001; await e.amTickE(t0 + 75e3);
  assert.equal(e.got, undefined, '저항(1003) 아래 1001 → 안 삼'); assert.equal(e.amOn.length, 1); assert.equal(e.amOn[0].trig, null, '다시 지켜봄');
  e.amOn[0].trig = { act: 'brk', px: 1004, ref: 1004 }; e.amOn[0].trigAt = t0 + 80e3; px = 1020; await e.amTickE(t0 + 90e3);
  assert.equal(e.got, undefined, '돌파 줄에서 +0.5% 넘게 → 안 삼'); assert.equal(e.amOn[0].trig, null);
});

test('검토: 🛎 바닥 매수가 도는 중이면 👔 조건 주문·⏳ 조건부는 기다림 (같은 코인 두 번 안 삼)', async () => {
  reset();
  const e = mk(); e.api = { candles: async () => raw({ close: 1004 }) }; e.amAdd(r0(), t0); e.busyFloor = true;
  await e.amTickE(t0 + 61e3); assert.equal(e.got, undefined); assert.ok(e.amOn[0].trig, '다시 볼 신호로 둠');
  const x = { m: 'KRW-W', n: '더블유', res: r0(), px0: 1000, c: { k: 'priceAbove' } };
  assert.equal(await e.acGo(x, 1004, t0 + 61e3), 'busy');
});

test('검토: 다시 켤 때 가상↔실전 모드가 바뀌었으면 실전으로 안 이어 봄 (기록만)', async () => {
  reset(); mk().amAdd(r0(), t0); assert.equal(JSON.parse(mem.get('pt.aceMoreW'))[0].md, 'dry');
  const e = mk(cfg({ mode: 'live' })); e.api = { candles: async () => raw({ close: 1004 }) }; await e.amTickE(t0 + 61e3);
  assert.equal(e.got, undefined); assert.ok(!said(e, /실전으로 이어 봐요/));
  // 모드 표시 없는 예전 저장도 실전으로 안 이어 봄
  reset(); mem.set('pt.aceMoreW', JSON.stringify([{ id: 'a', m: 'KRW-W', n: 'W', w: W4(), at: t0, live: true, r: r0() }]));
  const e2 = mk(); e2.api = e.api; await e2.amTickE(t0 + 61e3); assert.equal(e2.got, undefined);
});

test('검토: ⚙ 눌림 대기 바로 실전으로만 실전이 된 눌림 작전은 ⏳⏳ 겹침 ×1.5 안 붙음 (평소보다 안 키움) · ⚙ dipGo 끄거나 직접 켠 실전은 예전 그대로', async () => {
  const DW = await import('../../app/js/dupwait.js');
  const now = t0 + 10 * MIN;
  const prevD = { market: 'KRW-D', kind: 'dip', setAt: t0, expiresAt: t0 + 60 * MIN, md: 'dry' };
  const prevB = { market: 'KRW-D', kind: 'breakout', setAt: t0, expiresAt: t0 + 60 * MIN, md: 'dry' };
  const nw = () => ({ market: 'KRW-D', kind: 'dip', setAt: now, expiresAt: now + 30 * MIN });
  const nb = () => ({ market: 'KRW-D', kind: 'breakout', setAt: now, expiresAt: now + 30 * MIN });
  assert.equal(DW.dwMark([prevB], [nw()], { cfg: cfg(), now }).length, 0, '새 눌림 (dipGo 실전) → ×1 그대로');
  assert.equal(DW.dwMark([prevD], [nb()], { cfg: cfg(), now }).length, 0, '앞 작전이 dipGo 눌림 → 예전 그림자처럼 안 셈');
  assert.equal(DW.dwMark([prevB], [nb()], { cfg: cfg(), now }).length, 1, '돌파 둘은 예전 그대로 ×1.5');
  assert.equal(DW.dwMark([prevD], [nw()], { cfg: cfg({ dipWait: true }), now }).length, 1, '⚙ 눌림 대기 직접 켬(실전) → 예전 그대로');
});
