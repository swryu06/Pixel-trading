// ⚡ v197 실시간 시세 (빗썸 웹소켓 2.0): 메시지 읽기 · 구독 목록 · 다시 연결 · 낡음 · 조회 되돌아감 · 체결 → 매도 점검 · 실시간 5분봉 · 실패 많으면 끔
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const J = await import('../../app/js/journal.js');
const R = await import('../../app/js/realtime.js');
const L = await import('../../app/js/links.js');
const { RT } = R;
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const enc = s => new TextEncoder().encode(s);

// 가짜 웹소켓 (만든 것을 모아 둠)
function fakeWS() {
  const made = [];
  class FakeWS { constructor(u) { this.u = u; this.sent = []; made.push(this); } send(x) { if (this.boom) throw new Error('보내기 실패'); this.sent.push(x); } close() { this.closed = true; } }
  return { made, FakeWS };
}
function rt(o = {}) {
  let t = o.t0 ?? 1_700_000_000_000;
  const { made, FakeWS } = fakeWS(), ticks = [], bars = [], errs = [];
  const r = new R.Realtime({ onTick: x => ticks.push(x), onBar: b => bars.push(b), onError: m => errs.push(m), WS: o.WS ?? FakeWS, now: () => t, rand: () => 0.5, timers: false, ...(o.onTick ? { onTick: o.onTick } : {}) });
  return { r, made, ticks, bars, errs, at: v => { t = v; }, now: () => t, step: ms => { t += ms; return t; } };
}

test('⚡ 메시지 읽기: 글자·바이너리(ArrayBuffer·Uint8Array·Blob) · 기본·짧은 이름 · 모르는 것은 무시', async () => {
  const d = { type: 'ticker', code: 'KRW-BTC', trade_price: 95000000, trade_timestamp: 1700000000123, trade_volume: 0.01, acc_trade_volume: 120 };
  assert.deepEqual(R.parseMsg(JSON.stringify(d)), { kind: 'tick', type: 'ticker', market: 'KRW-BTC', price: 95000000, ts: 1700000000123, vol: 0.01, acc: 120 });
  assert.deepEqual(R.parseMsg('{"ty":"trade","cd":"KRW-ETH","tp":"5000000","ttms":1700000000","tv":2}'), null, '깨진 JSON 은 무시');
  assert.deepEqual(R.parseMsg('{"ty":"trade","cd":"KRW-ETH","tp":"5000000","ttms":1700000000,"tv":2,"atv":9}'), { kind: 'tick', type: 'trade', market: 'KRW-ETH', price: 5000000, ts: 1700000000000, vol: 2, acc: 9 }, '짧은 이름 · 초 단위 시각 → ms');
  assert.deepEqual(R.parseMsg('{"status":"UP"}'), { kind: 'status', status: 'UP' });
  assert.equal(R.parseMsg('{"error":{"name":"INVALID","message":"bad"}}').kind, 'error');
  for (const x of ['x', '[]', '{"type":"orderbook","code":"KRW-BTC"}', '{"code":"KRW-BTC","trade_price":0}', '{"code":"BTC","trade_price":1}', 'null']) assert.equal(R.parseMsg(x), null, x);
  assert.equal(await R.decodeData('{"a":1}'), '{"a":1}');
  assert.equal(await R.decodeData(enc('{"cd":"KRW-A","tp":1}').buffer), '{"cd":"KRW-A","tp":1}');
  assert.equal(await R.decodeData(enc('한글')), '한글');
  assert.equal(await R.decodeData(new Blob([enc('{"cd":"KRW-A"}')])), '{"cd":"KRW-A"}');
  assert.equal(await R.decodeData(null), null);
});

test('⚡ 구독 목록: 보유는 늘 · BTC · 결재·대기 · 후보 · 30개까지 · 구독 메시지 모양', () => {
  const held = Array.from({ length: 3 }, (_, i) => `KRW-H${i}`), cands = Array.from({ length: 40 }, (_, i) => `KRW-C${i}`);
  const c = R.rtCodes({ held, pending: ['KRW-P', 'KRW-H0'], cands });
  assert.equal(c.length, 30); assert.deepEqual(c.slice(0, 5), ['KRW-H0', 'KRW-H1', 'KRW-H2', 'KRW-BTC', 'KRW-P']);
  const many = Array.from({ length: 35 }, (_, i) => `KRW-X${i}`);
  assert.equal(R.rtCodes({ held: many, cands }).length, 35, '보유가 30개 넘어도 보유는 다');
  assert.deepEqual(R.rtCodes({ held: ['bad', 'KRW-A'], cands: [null, 'KRW-A'] }), ['KRW-A', 'KRW-BTC']);
  const m = JSON.parse(R.subMsg(['KRW-A'], { ticket: 't1' }));
  assert.deepEqual(m, [{ ticket: 't1' }, { type: 'ticker', codes: ['KRW-A'] }, { format: RT.format }]);
  assert.equal(JSON.parse(R.subMsg(['KRW-A'], { trade: true, format: 'SIMPLE' })).length, 4);
  assert.equal(RT.url, 'wss://ws-api.bithumb.com/websocket/v1');
});

test('⚡ 처음엔 바로 연결 · 바뀐 목록은 2초 모아 한 번만 다시 구독 · 같은 목록이면 그대로', () => {
  const x = rt(); const { r, made } = x;
  r.start(); r.want(['KRW-B', 'KRW-A']);
  assert.equal(made.length, 1); assert.equal(made[0].u, RT.url);
  made[0].onopen();
  assert.deepEqual(JSON.parse(made[0].sent[0])[1].codes, ['KRW-A', 'KRW-B']);
  assert.equal(r.want(['KRW-A', 'KRW-B']), false, '같은 목록');
  r.want(['KRW-A', 'KRW-B', 'KRW-C']); x.step(500); r.want(['KRW-A', 'KRW-C']); // 바뀜 → 다시 바뀜: 2초 다시 셈
  x.step(1600); r.check(); assert.equal(made[0].sent.length, 1, '아직 2초 안 됨');
  x.step(500); r.check(); assert.equal(made[0].sent.length, 2);
  assert.deepEqual(JSON.parse(made[0].sent[1])[1].codes, ['KRW-A', 'KRW-C']); assert.equal(made.length, 1, '같은 연결에서 다시 구독');
  r.want(['KRW-A', 'KRW-D']); r.want(['KRW-A', 'KRW-C']); x.step(3000); r.check(); assert.equal(made[0].sent.length, 2, '되돌아오면 안 보냄');
});

test('⚡ 다시 연결: 1초 → 30초 두 배 (±20%) · 메시지 받으면 처음부터', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 10].map(n => R.backoffMs(n, 0.5)), [1000, 2000, 4000, 8000, 16000, 30000, 30000, 30000]);
  assert.equal(R.backoffMs(2, 0), 3200); assert.equal(R.backoffMs(2, 1), 4800); assert.equal(R.backoffMs(0, 0), 1000, '1초 아래로 안 감'); assert.equal(R.backoffMs(9, 1), 30000, '30초 위로 안 감');
  const x = rt(); const { r, made } = x;
  r.start(); r.want(['KRW-A']); made[0].onopen();
  made[0].onclose(); assert.equal(r.ws, null); assert.equal(r.retryAt, x.now() + 1000);
  x.step(999); r.check(); assert.equal(made.length, 1);
  x.step(1); r.check(); assert.equal(made.length, 2, '1초 뒤 다시');
  made[1].onclose(); assert.equal(r.retryAt, x.now() + 2000, '두 번째는 2초');
  x.step(2000); r.check(); made[2].onopen(); r.handle('{"code":"KRW-A","trade_price":5}', x.now());
  assert.equal(r.tries, 0, '받으면 처음부터');
  assert.equal(r.stats.drops, 1, '열린 적 없는 연결(두 번째)은 끊김으로 안 셈');
  made[2].onclose(); assert.equal(r.stats.drops, 2);
});

test('⚡ 낡음: 구독 중 20초 동안 메시지 없으면 끊고 다시 · PING 10초마다 · 연결 10초 안 열리면 실패', () => {
  const x = rt(); const { r, made } = x;
  r.start(); r.want(['KRW-A']); made[0].onopen();
  x.step(RT.pingMs); r.check(); assert.equal(made[0].sent.at(-1), 'PING');
  r.handle('{"status":"UP"}', x.now()); assert.equal(r.healthy(), false, '🩹 v226.15 PING 답만으로는 건강 아님 (시세가 와야)');
  x.step(RT.staleMs); r.check(); assert.equal(r.ws, made[0], '딱 20초는 아직');
  x.step(1); assert.equal(r.check(), 'stale'); assert.equal(made[0].closed, true); assert.equal(r.ws, null);
  x.step(1000); r.check(); assert.equal(made.length, 2);
  x.step(RT.connectMs + 1); assert.equal(r.check(), 'timeout'); assert.equal(made[1].closed, true);
});

test('⚡ 신선함: 코인별 5초 · 건강 · 불빛 (초록 실시간 · 노랑 다시 연결 · 회색 꺼짐)', () => {
  const x = rt(); const { r, made } = x, cfg = {};
  assert.equal(R.rtLight(null, cfg).c, 'off'); assert.equal(R.rtLight(r.view(), { realtimeWs: 'off' }).t, '꺼짐 (설정)'); assert.equal(R.rtLight(r.view(), { livePrice: false }).c, 'off');
  r.start(); r.want(['KRW-A', 'KRW-B']);
  assert.equal(R.rtLight(r.view(), cfg).c, 'warn', '연결 중');
  made[0].onopen(); r.handle('{"code":"KRW-A","trade_price":5}', x.now());
  assert.equal(r.fresh('KRW-A'), true); assert.equal(r.fresh('KRW-B'), false);
  x.step(3000);
  const l = R.rtLight(r.view(), cfg); assert.equal(l.c, 'ok'); assert.match(l.t, /^실시간 · 마지막 체결 3초 전 · 2개 코인$/);
  assert.equal(R.rtChip(r.view(), cfg), '⚡🟢3초');
  x.step(2001); assert.equal(r.fresh('KRW-A'), false); assert.equal(r.state(), 'retry'); assert.equal(R.rtChip(r.view(), cfg), '⚡🟡');
  // 🔌 불빛 줄: rt 를 주면 맨 앞 줄 (안 주면 예전 6줄 그대로)
  assert.deepEqual(L.lightRows({ cfg: {} }).map(r => r.k), ['bithumb', 'relay', 'claude', 'upbit', 'binance', 'cg']);
  assert.deepEqual(L.lightRows({ cfg: {}, rt: R.rtLight(r.view(), cfg) })[0], { k: 'ws', label: '⚡ 실시간', c: 'warn', t: '다시 연결 중 · 그동안 조회로 지킴' });
  r.stop(); assert.equal(r.state(), 'off'); assert.equal(made[0].closed, true);
  const t = R.rtBoardText(r.view(), cfg, { stop: 2, take: 1 });
  assert.match(t, /연결 5초 · 끊김 0번 · 평균 지연 — · 실시간으로 처리한 손절 2번 · 익절 1번/);
});

test('⚡ 5분 안에 5번 실패하면 10분 끔 → 지나면 다시 · 오류는 기록 · 웹소켓 없는 브라우저는 꺼짐', () => {
  const x = rt(); const { r, made, errs } = x;
  r.start(); r.want(['KRW-A']);
  for (let i = 0; i < 4; i++) { made.at(-1).onclose(); x.step(r.retryAt - x.now()); r.check(); }
  assert.equal(r.disabled(), false); assert.equal(made.length, 5);
  made.at(-1).onclose();
  assert.equal(r.disabled(), true); assert.equal(r.state(), 'off'); assert.equal(r.stats.offs, 1);
  assert.ok(errs.some(m => /10분 끔/.test(m))); assert.ok(errs.every(m => m.startsWith('⚡ 실시간 시세: ')));
  assert.match(R.rtLight(r.view(), {}, x.now()).t, /^쉬는 중 \(실패 많음 · 10분 뒤 다시 · 조회로 지킴\)$/);
  x.step(RT.offMs - 1); r.check(); assert.equal(made.length, 5, '10분 동안 안 붙음');
  x.step(1); r.check(); assert.equal(made.length, 6, '10분 뒤 다시'); assert.equal(r.disabled(), false);
  // 실패가 5분에 걸쳐 띄엄띄엄이면 안 끔
  const y = rt(); y.r.start(); y.r.want(['KRW-A']);
  for (let i = 0; i < 6; i++) { y.made.at(-1).onclose(); y.step(RT.failWinMs / 4); y.r.check(); }
  assert.equal(y.r.disabled(), false);
  // 만들다 터짐 · 보내다 터짐 · 처리하다 터짐도 실패로 셈 (앱은 그대로)
  const z = rt({ WS: class { constructor() { throw new Error('막힘'); } } });
  z.r.start(); assert.doesNotThrow(() => z.r.want(['KRW-A'])); assert.match(z.errs[0], /연결 못 만듦/);
  const w = rt({ onTick: () => { throw new Error('엔진 버그'); } }); w.r.start(); w.r.want(['KRW-A']); w.made[0].onopen();
  assert.doesNotThrow(() => w.r.handle('{"code":"KRW-A","trade_price":5}')); assert.match(w.errs[0], /시세 처리 오류: 엔진 버그/);
  const none = new R.Realtime({ WS: null, timers: false }); none.start(); none.want(['KRW-A']); assert.equal(none.state(), 'off'); assert.match(R.rtLight(none.view(), {}).t, /웹소켓 없음/);
});

test('⚡ 화면을 다시 보면: 건강하지 않으면 기다림 없이 바로 다시 연결 · 건강하면 그대로', () => {
  const x = rt(); const { r, made } = x;
  r.start(); r.want(['KRW-A']); made[0].onopen(); r.handle('{"code":"KRW-A","trade_price":5}');
  assert.equal(r.onVisible(), false, '건강함');
  x.step(60e3); // 아이폰이 멈춰 있던 동안
  assert.equal(r.onVisible(), true); assert.equal(made[0].closed, true); assert.equal(made.length, 2); assert.equal(r.stats.drops, 1);
  made[1].onclose(); x.step(500); assert.equal(r.onVisible(), true, '다시 연결 기다리는 중이어도 바로'); assert.equal(made.length, 3);
});

test('⚡ 실시간 5분봉: 한국 시각 5분 경계 · 경계 넘는 체결 또는 1.5초 뒤 마감 · 늦은 체결·끊긴 봉은 안 씀', () => {
  const K = 9 * 3600e3, b0 = Date.UTC(2026, 11, 22, 1, 5) ; // 한국 10:05:00
  assert.equal(R.barStart(R.barKey(b0 + 299_999)), b0); assert.equal(R.barStart(R.barKey(b0 + 300_000)), b0 + 300e3);
  assert.equal(new Date(R.barStart(R.barKey(b0 + 123_456)) + K).toISOString().slice(11, 19), '10:05:00');
  const lb = new R.LiveBars();
  assert.equal(lb.push('KRW-A', 100, b0 + 1000), null); lb.push('KRW-A', 98, b0 + 2000); lb.push('KRW-A', 101, b0 + 3000); lb.push('KRW-A', 99, b0 + 299_000);
  const c = lb.push('KRW-A', 102, b0 + 300_100);
  assert.deepEqual([c.t0, c.o, c.h, c.l, c.c, c.n], [b0, 100, 101, 98, 99, 4]);
  assert.equal(lb.push('KRW-A', 50, b0 + 299_500), null, '닫힌 봉의 늦은 체결');
  assert.deepEqual(lb.flush(b0 + 600e3 + RT.barGraceMs - 1), []);
  const f = lb.flush(b0 + 600e3 + RT.barGraceMs); assert.equal(f.length, 1); assert.equal(f[0].c, 102);
  // Realtime: 같은 연결로 끝까지 받았을 때만 봉을 알림
  const x = rt({ t0: b0 + 2e3 }); const { r, made, bars } = x; // 🩹 v226.15 봉 시작 5초 안에 연결·첫 체결 (그보다 늦으면 일부만 본 봉이라 안 알림)
  r.start(); r.want(['KRW-A']); made[0].onopen();
  r.handle(JSON.stringify({ code: 'KRW-A', trade_price: 99, trade_timestamp: b0 + 2e3 }), x.now());
  x.at(b0 + 299e3); r.handle(JSON.stringify({ code: 'KRW-A', trade_price: 97, trade_timestamp: b0 + 299e3 }), x.now());
  x.at(b0 + 300e3 + 500); r.handle('{"status":"UP"}', x.now()); r.check(); assert.equal(bars.length, 0, '1.5초 기다림');
  x.at(b0 + 300e3 + RT.barGraceMs); r.check(); assert.equal(bars.length, 1); assert.deepEqual([bars[0].m, bars[0].c, bars[0].l, bars[0].src], ['KRW-A', 97, 97, 'ws']);
  // 봉 중간에 끊겼다 다시 붙음 → 그 봉은 안 알림 (조회 방식으로)
  r.handle(JSON.stringify({ code: 'KRW-A', trade_price: 96, trade_timestamp: x.now() }), x.now());
  made[0].onclose(); x.step(1000); r.check(); made[1].onopen();
  r.handle(JSON.stringify({ code: 'KRW-A', trade_price: 95, trade_timestamp: x.now() }), x.now());
  x.at(b0 + 600e3 + RT.barGraceMs); r.handle('{"status":"UP"}', x.now()); r.check(); assert.equal(bars.length, 1);
});

// ── 엔진: 체결 → 매도 점검 · 조회 되돌아감 ─────────────────────────────
async function engine(px = 1000, cfg = {}) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [], calls = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : k === 'log' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, autopsy: false, sellMeet: false, ...cfg });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.api = { ticker: async m => { calls.push([].concat(m)); return [].concat(m).map(x => ({ market: x, trade_price: e.restPx ?? px, trade_timestamp: Date.now() })); }, candles: async () => [], orderbook: async () => [], warnings: async () => [] };
  return { e, said, calls };
}
const pos0 = (id, m, o = {}) => ({ id, market: m, name: m.slice(4), qty: 1, entry: 1000, cost: 1000, stop: 990, initStop: 990, target: 1100, openedAt: Date.now(), mode: 'dry', scalp: true, ...o });
const wait = (ms = 20) => new Promise(r => setTimeout(r, ms));

test('⚡ 체결이 손절선 아래 → 딱 한 번 팖 (같은 코인 한 번에 하나 · 매도 잠금 · 5초 점검과 겹쳐도)', async () => {
  S.save('journal', []); S.save('rtStats', {});
  const { e } = await engine(1000);
  e.st.positions = [pos0('a', 'KRW-A')];
  for (let i = 0; i < 5; i++) e.onRtTick({ market: 'KRW-A', price: 985, at: Date.now(), src: 'ws' });
  e.wsExit('KRW-A', 984); e.close(e.st.positions[0], 'stop', 985); // 겹친 점검
  await wait(30);
  assert.equal(J.trades().length, 1, '한 번만 팖'); assert.equal(e.st.positions.length, 0);
  assert.deepEqual(S.load('rtStats', {}), { stop: 1 });
  assert.equal(e.pxAt['KRW-A'].src, 'ws'); assert.equal(e.prices['KRW-A'], 985);
});

test('⚡ 체결 → 5초 점검과 같은 규칙: 본전 올림 · 절반 익절 · 목표 회의는 빠른 감시가 한 번 · ✋ 직접 주문은 안 건드림 · 0.3초 간격', async () => {
  S.save('journal', []); S.save('rtStats', {});
  const { e, said } = await engine(1000, { partialTakePct: 50 });
  const sw = pos0('s', 'KRW-S', { scalp: false, target: 1050, qty: 100, cost: 100000 }); // 스윙 보유: 목표 → 절반 익절
  e.st.positions = [sw];
  await e.wsExit('KRW-S', 1011); assert.equal(sw.stop > 1000, true, '손절 폭만큼 → 본전'); assert.ok(said.some(t => /본전으로 올립니다/.test(t)));
  await e.wsExit('KRW-S', 1051);
  assert.ok(sw.partialDone); assert.ok(sw.qty < 100 && sw.qty > 0); assert.deepEqual(S.load('rtStats', {}), { take: 1 });
  // ⚡ 스캘핑 목표: 매도 회의는 한 번만 (빠른 감시) · 직접 주문 보유는 안 건드림
  const met = []; e.sellMeeting = async (p, sig) => { met.push(sig); };
  const sc = pos0('t', 'KRW-T'), hd = pos0('h', 'KRW-T', { mode: 'hand' });
  e.st.positions = [sc, hd];
  await e.wsExit('KRW-T', 1101); assert.deepEqual(met, ['target']);
  e.st.positions = [hd]; await e.wsExit('KRW-T', 900); assert.equal(e.st.positions.length, 1, '✋ 직접 주문은 5초 점검이 물어봄');
  // 같은 코인 0.3초 간격
  let n = 0; e.wsExit = async () => { n++; }; e.st.positions = [pos0('q', 'KRW-Q')];
  e.onRtTick({ market: 'KRW-Q', price: 1000 }); e.onRtTick({ market: 'KRW-Q', price: 1001 }); assert.equal(n, 1);
  e.liveAt['KRW-Q'] -= RT.throttleMs; e.onRtTick({ market: 'KRW-Q', price: 1002 }); assert.equal(n, 2);
  e.onRtTick({ market: 'KRW-NONE', price: 5 }); assert.equal(n, 2, '보유 아닌 코인은 가격만'); assert.equal(e.prices['KRW-NONE'], 5);
  e.cfg.fastStop = false; e.liveAt['KRW-Q'] = 0; e.onRtTick({ market: 'KRW-Q', price: 1003 }); assert.equal(n, 2, '⚙ 빠른 감시 끔이면 5초 점검만');
});

test('⚡ 조회 되돌아감: 실시간이 신선하면 5초 점검 조회는 15초에 한 번 · 낡거나 끊기거나 화면 다시 보면 바로 매번', async () => {
  S.save('journal', []);
  const { e, calls } = await engine(1000);
  e.st.positions = [pos0('a', 'KRW-A', { stop: 500, initStop: 500 })]; e.lastHealth = Date.now() + 3600e3; e.lastWarnCheck = Date.now() + 3600e3;
  const fake = { fresh: () => true, state: () => 'live', last: {}, stop() {}, onVisible() { this.vis = 1; }, view: () => null };
  e.rt = fake; e.liveSync = () => {};
  e.prices['KRW-A'] = 1001; e.prices['KRW-BTC'] = 9e7;
  await e.tick(); assert.equal(calls.length, 1, '처음은 조회');
  await e.tick(); assert.equal(calls.length, 1, '신선하면 건너뜀');
  e.heldRestAt -= 5000 * RT.slowX; await e.tick(); assert.equal(calls.length, 2, '15초 지나면 한 번');
  fake.fresh = m => m !== 'KRW-A'; await e.tick(); assert.equal(calls.length, 3, '하나라도 낡으면 바로');
  fake.fresh = () => true; await e.tick(); assert.equal(calls.length, 3);
  e.rtWake(); assert.equal(fake.vis, 1); await e.tick(); assert.equal(calls.length, 4, '화면 다시 보면 조회 한 번');
  await e.tick(); assert.equal(calls.length, 4);
  fake.state = () => 'retry'; await e.tick(); assert.equal(calls.length, 5, '끊기면 바로 예전 간격');
  e.cfg.realtimeWs = 'off'; fake.state = () => 'live'; await e.tick(); assert.equal(calls.length, 6, '⚙ 끔이면 예전');
  // 조회 값이 실시간보다 늦게 도착하면 덮지 않음
  e.cfg.realtimeWs = 'on';
  e.prices['KRW-A'] = 1005; e.pxAt['KRW-A'] = { src: 'ws', at: Date.now() }; fake.last['KRW-A'] = Date.now() + 1;
  e.pxRest('KRW-A', 999, Date.now() - 10); assert.equal(e.prices['KRW-A'], 1005);
  e.pxRest('KRW-A', 999, Date.now() + 10); assert.equal(e.prices['KRW-A'], 999); assert.equal(e.pxAt['KRW-A'].src, 'rest');
  // 빠른 감시도: 모두 신선하면 4.5초에 한 번
  e.restPx = 1000; calls.length = 0; e.fastRestAt = 0;
  await e.fastStop(); assert.equal(calls.length, 1); await e.fastStop(); assert.equal(calls.length, 1);
  fake.fresh = () => false; await e.fastStop(); assert.equal(calls.length, 2);
});

test('⚡ 🪤 실시간 5분봉 마감: 아래에서 마감하면 경계에서 바로 팖 · 위에서 마감(꼬리)이면 안 팖 · 비상선은 체결 즉시', async () => {
  S.save('journal', []); S.save('rtStats', {});
  const { e, said } = await engine(1000, { fakeDropStop: 'on' });
  const now = Date.now(), prevBar = (Math.floor(now / 300e3) - 1) * 300e3;
  const fdPos = id => pos0(id, 'KRW-F', { fd: { s0: 990, hard: 980 } });
  // 꼬리: 봉 안에서 985 까지 빠졌지만 995 에서 마감
  let p = fdPos('f1'); e.st.positions = [p];
  assert.equal(e.onRtBar({ m: 'KRW-F', t0: prevBar, o: 1000, h: 1000, l: 985, c: 995 }), 1);
  await wait(); assert.equal(e.st.positions.length, 1, '꼬리는 안 팖'); assert.equal(p.fd.wk, 1, '꼬리 무시 1번');
  // 아래 마감
  p = fdPos('f2'); e.st.positions = [p]; e.prices['KRW-F'] = 991;
  e.onRtBar({ m: 'KRW-F', t0: prevBar, o: 1000, h: 1000, l: 985, c: 988 });
  await wait(); assert.equal(e.st.positions.length, 0, '아래에서 마감 → 팖'); assert.ok(said.some(t => /5분봉 마감/.test(t)));
  assert.equal(J.trades().length, 1);
  // 비상 손절선: 체결 즉시
  p = fdPos('f3'); e.st.positions = [p];
  await e.wsExit('KRW-F', 979); assert.equal(e.st.positions.length, 0); assert.ok(said.some(t => /비상 손절선/.test(t)));
  // 손절선 아래 체결만으로는 기다림 (꼬리일 수 있음)
  p = fdPos('f4'); e.st.positions = [p];
  await e.wsExit('KRW-F', 986); assert.equal(e.st.positions.length, 1); assert.equal(p.fd.dip, 1);
  // 이미 다음 봉으로 넘어간 보유(조회가 먼저 봄)는 건드리지 않음 · ✋ 직접 주문 · 🪤 아닌 보유도
  p = fdPos('f5'); p.fd.b = Math.floor(now / 300e3); e.st.positions = [p, pos0('h', 'KRW-F', { mode: 'hand', fd: { s0: 990, hard: 980 } }), pos0('n', 'KRW-F')];
  assert.equal(e.onRtBar({ m: 'KRW-F', t0: prevBar, o: 1, h: 1, l: 1, c: 1 }), 0);
  assert.doesNotThrow(() => e.onRtBar(null)); assert.equal(e.onRtBar({ m: 'KRW-F', c: 0 }), 0);
});

test('⚡ 엔진 연결: 근무 중·⚙ 켬일 때만 · 구독 목록 = 보유·BTC·결재·대기·후보 · 끄면 닫음 · 보기만 창은 안 붙음', async () => {
  const { e } = await engine(1000);
  const { made, FakeWS } = fakeWS();
  const old = globalThis.WebSocket; globalThis.WebSocket = FakeWS;
  try {
    e.st.positions = [pos0('a', 'KRW-A')]; e.st.pending = { market: 'KRW-P' }; e.st.waits = [{ market: 'KRW-W' }]; e.st.watch = { coins: [{ m: 'KRW-C' }, { m: 'KRW-A' }] };
    e.liveSync(); assert.equal(e.rt, undefined, '근무 전엔 안 만듦');
    e.timer = 1; e.liveSync();
    assert.equal(made.length, 1); made[0].onopen();
    assert.deepEqual(JSON.parse(made[0].sent[0])[1].codes, ['KRW-A', 'KRW-BTC', 'KRW-C', 'KRW-P', 'KRW-W']);
    assert.equal(e.rtInfo().st, 'retry');
    e.cfg.realtimeWs = 'off'; e.liveSync(); assert.equal(made[0].closed, true); assert.equal(e.rt.state(), 'off');
    e.cfg.realtimeWs = 'on'; e.liveSync(); assert.equal(made.length, 2);
    e.stop(); assert.equal(made[1].closed, true);
  } finally { globalThis.WebSocket = old; e.timer = null; try { e.rt?.stop(); } catch { /* */ } }
});

test('📦 v197: SW pt-v198 + realtime.js · ⚙ realtimeWs (켬 기본 · 화면 칸) · 🔌 칩 · 📋 현황판 줄 · 화면 다시 보면 깨움 · README', () => {
  const sw = read('app/sw.js'); assert.match(sw, /^const V = 'pt-v228.286';$/m); assert.match(sw, /'js\/realtime\.js'/);
  assert.equal(S.DEFAULT_SETTINGS.realtimeWs, 'on');
  assert.match(read('app/index.html'), /<select name="realtimeWs"><option value="on">/);
  const main = read('app/js/main.js'); assert.match(main, /c\.realtimeWs = f\.elements\.realtimeWs\.value === 'off' \? 'off' : 'on'/); assert.match(main, /engine\.rtWake\?\.\(\)/); assert.match(main, /leverCard\(engine\.cfg, Date\.now\(\)\) \+ rtBoardHtml\(\)/);
  assert.match(read('app/js/owner.js'), /rtChip\(engine\.rtInfo\?\.\(\), engine\.cfg, now\)/);
  assert.match(read('app/js/settingsui.js'), /realtimeWs: \['rules', '⚡ 실시간 시세'/);
  const md = read('app/README.md'); assert.match(md, /## ⚡ v197 실시간 시세/); assert.match(md, /서비스 워커 `pt-v198`/);
});

// ── 🔧 v197 검사 뒤 손봄 ─────────────────────────────────────────
test('🔧 튄 체결: 마지막 가격보다 15% 넘게 벗어나면 바로 안 팖 (비상선도) · 다음 체결이나 조회가 확인하면 그때 · 5분봉·신선함에도 안 씀', async () => {
  S.save('journal', []); S.save('rtStats', {});
  const { e } = await engine(1000, { fakeDropStop: 'on' });
  const p = pos0('o', 'KRW-O', { stop: 950, initStop: 950, fd: { s0: 950, hard: 930 } }); e.st.positions = [p];
  e.pxRest('KRW-O', 1000);
  assert.equal(e.onRtTick({ market: 'KRW-O', price: 10, at: Date.now() }), false);
  await wait(); assert.equal(e.st.positions.length, 1, '튄 체결 한 건으로는 안 팖'); assert.equal(e.prices['KRW-O'], 1000); assert.equal(e.pxAt['KRW-O'].src, 'rest');
  e.liveAt = {}; assert.equal(e.onRtTick({ market: 'KRW-O', price: 11, at: Date.now() }), true, '다음 체결이 근처 → 확인');
  await wait(); assert.equal(e.st.positions.length, 0); assert.equal(J.trades().length, 1);
  // 조회가 확인: 튄 체결 뒤 조회 값이 들어오면(실시간이 더 새 것처럼 보여도) 조회 값을 씀
  const q = pos0('o2', 'KRW-O2', { stop: 950, initStop: 950 }); e.st.positions = [q];
  e.onRtTick({ market: 'KRW-O2', price: 1000, at: Date.now() - 100 }); await wait();
  assert.equal(e.onRtTick({ market: 'KRW-O2', price: 1300, at: Date.now() }), false);
  e.pxRest('KRW-O2', 1290, Date.now() - 50); assert.equal(e.prices['KRW-O2'], 1290); assert.equal(e.rtOdd['KRW-O2'], undefined);
  assert.equal(e.rtSane('KRW-O2', 1300, Date.now()), true, '조회 근처면 그대로');
  // 오래된(60초 넘은) 기준이면 그대로 씀 · 15% 안 움직임은 그대로
  e.pxAt['KRW-O2'].at = Date.now() - 61e3; assert.equal(e.rtSane('KRW-O2', 500, Date.now()), true);
  e.prices.X = 100; e.pxAt.X = { src: 'ws', at: Date.now() }; assert.equal(e.rtSane('X', 114, Date.now()), true); assert.equal(e.rtSane('X', 80, Date.now()), false);
  // Realtime: 엔진이 false 면 신선함·5분봉에 안 씀
  const x = rt({ onTick: t => t.price < 50 ? false : undefined }); x.r.start(); x.r.want(['KRW-A']); x.made[0].onopen();
  assert.equal(x.r.handle('{"code":"KRW-A","trade_price":5}', x.now()), null); assert.equal(x.r.fresh('KRW-A'), false); assert.equal(x.r.bars.cur['KRW-A'], undefined);
  assert.ok(x.r.handle('{"code":"KRW-A","trade_price":100}', x.now())); assert.equal(x.r.fresh('KRW-A'), true); assert.equal(x.r.bars.cur['KRW-A'].c, 100);
});

test('🔧 매도 실패: 같은 점검에서 또 팔지 않음 · 10초 동안 실시간 점검은 건너뜀 (절반 익절 실패도) · 조회 감시는 그대로', async () => {
  S.save('journal', []); S.save('rtStats', {});
  const { e } = await engine(1000, { partialTakePct: 50 });
  let n = 0; e.broker.sell = async () => { n++; throw new Error('400 bad request'); };
  const p = pos0('a', 'KRW-A'); e.st.positions = [p];
  await e.wsExit('KRW-A', 985); assert.equal(n, 1, '한 번만 시도'); assert.ok(p.sellAgain);
  await e.wsExit('KRW-A', 984); assert.equal(n, 1, '바로 다음 체결은 건너뜀 (5초 점검이 10초 뒤 다시)');
  await e.fastCheck(p, 984); assert.equal(n, 2, '1.5초 빠른 감시는 그대로 지킴');
  const sw = pos0('s', 'KRW-S', { scalp: false, target: 1050, qty: 100, cost: 100000 }); e.st.positions = [sw];
  await e.wsExit('KRW-S', 1051); assert.equal(n, 3); assert.equal(sw.sellAgain, undefined, '절반 실패는 sellAgain 없음');
  await e.wsExit('KRW-S', 1052); assert.equal(n, 3, '그래도 10초 동안 실시간으로 다시 안 팖');
  e.sellFailAt.s -= 10e3; await e.wsExit('KRW-S', 1052); assert.equal(n, 4, '10초 뒤 다시');
  assert.deepEqual(S.load('rtStats', {}), {}, '못 판 것은 안 셈');
});

test('🔧 간격에 걸린 체결도 0.3초 뒤 마지막 가격으로 한 번 더 · 실시간 처리 수는 이유로 (본전 위 손절은 손절)', async () => {
  S.save('journal', []); S.save('rtStats', {});
  const { e } = await engine(1000);
  const seen = []; const real = e.wsExit.bind(e); e.wsExit = async (m, px) => { seen.push(px); return 0; };
  e.st.positions = [pos0('q', 'KRW-Q')];
  e.onRtTick({ market: 'KRW-Q', price: 1000 }); e.onRtTick({ market: 'KRW-Q', price: 985 }); e.onRtTick({ market: 'KRW-Q', price: 984 });
  assert.deepEqual(seen, [1000]);
  await wait(RT.throttleMs + 50); assert.deepEqual(seen, [1000, 984], '뒤처리 한 번 (마지막 가격)');
  e.wsExit = real;
  const be = pos0('b', 'KRW-B', { stop: 1005, beDone: true }); e.st.positions = [be];
  await e.wsExit('KRW-B', 1004); assert.equal(e.st.positions.length, 0); assert.deepEqual(S.load('rtStats', {}), { stop: 1 });
});

test('🔧 🪤 마감 판단: 실시간이면 폰 시계 경계에서 바로 닫지 않고 실시간 5분봉을 기다림 · 5초 넘으면 예전 방식 · 폰이 느려도 덮지 않음 · 앞 봉 먼저', async () => {
  const K = await import('../../app/js/risk.js'), B = 300e3, k = Math.floor(Date.now() / B), cfg = {};
  const mk = () => ({ entry: 1000, stop: 990, initStop: 990, fd: { s0: 990, hard: 980 } });
  let p = mk();
  assert.equal(K.stopHit(p, 995, cfg, k * B + 1000), ''); assert.equal(K.stopHit(p, 985, cfg, k * B + 299e3), ''); assert.equal(p.fd.dip, 1);
  p.fd.rt = (k + 1) * B + 500;
  assert.equal(K.stopHit(p, 996, cfg, (k + 1) * B + 600), '', '실시간 5분봉 기다림'); assert.equal(p.fd.b, k); assert.equal(p.fd.lp, 985);
  assert.equal(K.fdBarClose(p, k, 995, 985, 996), '', '진짜 종가 995 → 꼬리'); assert.equal(p.fd.wk, 1); assert.equal(p.fd.b, k + 1); assert.equal(p.fd.lp, 996);
  assert.equal(K.fdBarClose(p, k, 980.5, 980.5, 996), '', '이미 넘긴 봉은 다시 안 봄');
  // 기다려도 안 오면 예전처럼 본 가격으로
  p = mk(); K.stopHit(p, 985, cfg, k * B + 299e3); p.fd.rt = (k + 1) * B + 4000;
  assert.equal(K.stopHit(p, 996, cfg, (k + 1) * B + 4500), ''); assert.equal(K.stopHit(p, 996, cfg, (k + 1) * B + FD_WAIT(K)), 'close');
  // 실시간이 낡았으면 기다리지 않음 (v196 그대로)
  p = mk(); K.stopHit(p, 985, cfg, k * B + 299e3); p.fd.rt = k * B; assert.equal(K.stopHit(p, 996, cfg, (k + 1) * B + 10), 'close');
  // 폰 시계가 느림: 실시간 봉이 먼저 닫음 → 아직 k 봉 시각의 stopHit 이 다음 봉 가격으로 덮어도 k 봉 판단은 그대로
  p = mk(); K.stopHit(p, 995, cfg, k * B + 1000);
  assert.equal(K.fdBarClose(p, k, 989, 985, 1001), 'close'); assert.equal(p.fd.cc, 1);
  p = mk(); K.stopHit(p, 995, cfg, k * B + 1000); K.fdBarClose(p, k, 995, 994, 985);
  assert.equal(K.stopHit(p, 985, cfg, k * B + 299_900), ''); assert.equal(p.fd.b, k + 1, '느린 폰 시계가 되돌리지 않음');
  // 앞 봉을 아직 판단 안 했으면 먼저 (#6)
  p = mk(); K.stopHit(p, 985, cfg, (k - 1) * B + 1000); assert.equal(K.fdBarClose(p, k, 999, 999, 999), 'close', '앞 봉이 손절선 아래 마감');
  p = mk(); K.stopHit(p, 985, cfg, (k - 1) * B + 1000); K.stopHit(p, 995, cfg, (k - 1) * B + 2000); assert.equal(K.fdBarClose(p, k, 999, 999, 999), ''); assert.equal(p.fd.wk, 1, '앞 봉 꼬리 1번');
  // 엔진: 체결이 오면 보유에 실시간 표시 · 봉으로 판단
  const { e } = await engine(1000, { fakeDropStop: 'on' });
  const q = pos0('f', 'KRW-F', { fd: { s0: 990, hard: 980 } }); e.st.positions = [q];
  e.onRtTick({ market: 'KRW-F', price: 995 }); assert.ok(Date.now() - q.fd.rt < 1000);
});
const FD_WAIT = K => K.FD.rtWaitMs;

test('🔧 폰 시계가 거래소보다 빠르면 봉 마감도 거래소 시각으로 · 다시 연결 기다림 중엔 바뀐 목록으로 바로 연결 안 함 · 실시간만으로 본 5초 점검은 출처 그대로', async () => {
  const b0 = Date.UTC(2026, 11, 22, 1, 5), fast = 3000; // 폰이 3초 빠름
  const x = rt({ t0: b0 + 2e3 + fast }); const { r, made, bars } = x; // 🩹 v226.15 봉 시작 5초 안에 연결
  r.start(); r.want(['KRW-A']); made[0].onopen();
  r.handle(JSON.stringify({ code: 'KRW-A', trade_price: 99, trade_timestamp: b0 + 2e3 }), x.now());
  x.at(b0 + 299e3 + fast); r.handle(JSON.stringify({ code: 'KRW-A', trade_price: 97, trade_timestamp: b0 + 299e3 }), x.now());
  x.at(b0 + 300e3 + RT.barGraceMs + 100); r.handle('{"status":"UP"}', x.now()); r.check(); assert.equal(bars.length, 0, '폰 시계로는 지났지만 거래소 시각으로는 아직');
  r.handle(JSON.stringify({ code: 'KRW-A', trade_price: 96, trade_timestamp: b0 + 299_800 }), x.now()); // 같은 봉의 늦은 체결
  x.at(b0 + 300e3 + RT.barGraceMs + fast + 50); r.check(); assert.equal(bars.length, 1); assert.equal(bars[0].c, 96, '진짜 마지막 체결');
  // 다시 연결 기다림
  const y = rt(); y.r.start(); y.r.want(['KRW-A']); y.r.tries = 4; y.made[0].onclose(); const ra = y.r.retryAt; assert.ok(ra - y.now() > RT.debounceMs);
  y.r.want(['KRW-A', 'KRW-B']); y.step(RT.debounceMs); y.r.check(); assert.equal(y.made.length, 1, '기다림 시각 지킴'); assert.deepEqual(y.r.codes, ['KRW-A', 'KRW-B']);
  y.at(ra); y.r.check(); assert.equal(y.made.length, 2);
  // 5초 점검이 실시간 가격으로만 보면 출처·시각은 ws 그대로
  const { e } = await engine(1000);
  e.st.positions = [pos0('a', 'KRW-A', { stop: 500, initStop: 500 })]; e.lastHealth = Date.now() + 3600e3; e.lastWarnCheck = Date.now() + 3600e3;
  e.rt = { fresh: () => true, state: () => 'live', last: {}, stop() {}, onVisible() {}, view: () => null }; e.liveSync = () => {};
  await e.tick();
  const t1 = Date.now() - 2000; e.prices['KRW-A'] = 1002; e.pxAt['KRW-A'] = { src: 'ws', at: t1 }; e.prices['KRW-BTC'] = 9e7;
  await e.tick(); assert.deepEqual(e.pxAt['KRW-A'], { src: 'ws', at: t1 });
});
