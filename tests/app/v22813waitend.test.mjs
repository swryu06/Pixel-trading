// 📈 v228.13 대표님 '대기 끝났으면 이거 없애줘': 끝난 대기 작전 · 이미 산 코인 · 신호 난/오름세 깨진/보유/길 끔 큰 코인 대기 → 칩·선 없음
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const H = await import('../../app/js/srvhost.js');
const VW = await import('../../app/js/viewer.js');
const { chartCoins, chartLines, chipTag } = await import('../../app/js/chart.js');
const B = await import('../../app/js/biglane.js');
const WL = await import('../../app/js/waitlive.js');
const { BOUNCE } = await import('../../app/js/engine-rules.js');
const fs = await import('node:fs');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const T0 = Date.parse('2026-12-20T00:00:00Z');
const bars = (n, unit, f, end = T0) => Array.from({ length: n }, (_, i) => { const s = end - (n - i) * unit * 60e3, c = f(i); return { t: kst(s), open: c, high: c * 1.001, low: c * 0.999, close: c }; });
const up60 = bars(80, 60, i => 100 + i);                          // 1시간 오름세 (종가 > EMA20 > EMA50)
const flat60 = bars(80, 60, i => (i < 79 ? 100 + i : 150));       // EMA20 > EMA50 이지만 마지막 1시간 종가가 EMA20 아래 → 오름세 깨짐
const dn60 = bars(80, 60, i => 200 - i);
const c15Above = bars(40, 15, i => 170 + i * 0.5);                // 쭉 EMA20 위 · 신호 없음 → 눌림 대기
const c15Below = bars(40, 15, i => (i < 35 ? 180 : 170));         // EMA20 아래로 막 내려감 → 반등 대기
const c15Fired = bars(40, 15, i => (i < 34 ? 180 : i < 37 ? 170 : 185)); // 눌렸다가 EMA20 위로 다시 (15분 신호 남) → 대기 끝

test('waitlive: 끝나는 시각 (end · expiresAt · 닿은 작전은 엔진처럼 닿은 뒤 BOUNCE.maxMin 분)', () => {
  assert.equal(WL.BOUNCE_MIN, BOUNCE.maxMin);
  assert.equal(WL.BW_FRESH_MIN, B.BIG_WAIT.freshMin);
  const now = T0;
  assert.equal(WL.waitEndAt({ expiresAt: now + 5 }), now + 5);
  assert.equal(WL.waitEndAt({ expiresAt: now, touch: { at: now - 60e3, low: 1 } }), now + 9 * 60e3);
  assert.equal(WL.waitEndAt({ expiresAt: now, touch: { low: 1 } }), now + 10 * 60e3); // 닿은 시각 모름 (예전 서버)
  assert.equal(WL.waitEndAt({ expiresAt: now, end: now + 3 }), now + 3);
  assert.equal(WL.waitEndAt({}), Infinity);
  const ws = [{ market: 'KRW-A', entry: 1, expiresAt: now - 1 }, { market: 'KRW-B', entry: 1, expiresAt: now + 60e3 }, { market: 'KRW-C', entry: 1, expiresAt: now + 60e3 }, { market: 'KRW-D', entry: 0, expiresAt: now + 60e3 }];
  assert.deepEqual(WL.liveWaits(ws, { now, held: [{ market: 'KRW-C' }] }).map(w => w.market), ['KRW-B']);
});

test('끝난 대기 작전 → 칩·선 없음 · 산 코인 → 보유 칩 + 매수·손절·익절 선만', () => {
  const now = T0;
  const st = { positions: [{ market: 'KRW-H', name: 'H' }], waits: [{ market: 'KRW-OLD', name: 'O', entry: 10, kind: 'dip', expiresAt: now - 60e3 }, { market: 'KRW-NEW', name: 'N', entry: 10, kind: 'dip', expiresAt: now + 60e3 }, { market: 'KRW-H', name: 'H', entry: 9, kind: 'dip', expiresAt: now + 60e3 }] };
  const c = chartCoins(st, null, null, Infinity, [], now);
  assert.deepEqual(c.map(x => x.market + '|' + chipTag(x)), ['KRW-H|보유', 'KRW-NEW|눌림 대기', 'KRW-BTC|']);
  // 선: 끝난 작전 → 없음
  assert.deepEqual(chartLines(null, [st.waits[0]], [], {}, now), []);
  assert.equal(chartLines(null, [st.waits[1]], [], {}, now)[0][2].startsWith('눌림 대기'), true);
  // 산 코인 (대기 작전이 남아 있어도) → 매수·손절·익절만
  const L = chartLines({ entry: 10, stop: 9.8, target: 10.4 }, [st.waits[2]], [{ k: 'dip', lv: 9.9, lv2: 9.7 }], {}, now);
  assert.deepEqual(L.map(x => x[2]), ['매수', '손절', '익절']);
  // 큰 코인 대기도 보유면 칩 없음
  const c2 = chartCoins({ positions: [{ market: 'KRW-BTC', name: '비트코인' }] }, null, null, Infinity, [{ m: 'KRW-BTC', name: '비트코인', k: 'dip', lv: 1 }], now);
  assert.deepEqual(c2.map(x => x.market + '|' + chipTag(x)), ['KRW-BTC|보유']);
});

test('보던 코인의 대기가 끝나도 차트는 그대로 (keep · 태그 없음) · 선만 없음', () => {
  const now = T0;
  const st = { waits: [{ market: 'KRW-OLD', name: 'O', entry: 10, kind: 'dip', expiresAt: now - 1 }] };
  const c = chartCoins(st, null, { market: 'KRW-OLD', name: 'O' }, Infinity, [], now);
  assert.ok(c.some(x => x.market === 'KRW-OLD' && x.tag === ''));
  assert.deepEqual(chartLines(null, st.waits, [], {}, now), []);
  const src = read('app/js/main.js');
  assert.match(src, /chartCoins\(engine\.st, lastResult, chSel\.market \? chSel : null, Infinity, bigw\)/);
  assert.match(src, /waits: pos \? \[\] : liveWaits\(engine\.st\.waits/);
});

test('🐘 큰 코인 대기: 오름세 + 신호 전만 · 신호 났음/오름세 깨짐/내림세/보유/길 끔 → 없음', () => {
  B._resetBigCache();
  const g = map => m => (map[m] ? { at: T0, c15: map[m][0], c60: map[m][1] } : null);
  const all = g({ 'KRW-BTC': [c15Above, up60], 'KRW-ETH': [c15Below, up60], 'KRW-XRP': [c15Fired, up60], 'KRW-SOL': [c15Above, flat60], 'KRW-DOGE': [c15Above, dn60] });
  const w = B.bigWaitsOf(T0 + 60e3, { get: all });
  assert.deepEqual(w.map(x => x.m + ':' + x.k), ['KRW-BTC:dip', 'KRW-ETH:reb']);
  assert.equal(w[0].at, T0);
  // 보유 · 길 끔
  assert.deepEqual(B.bigWaitsOf(T0 + 60e3, { get: all, held: [{ market: 'KRW-BTC' }] }).map(x => x.m), ['KRW-ETH']);
  assert.deepEqual(B.bigWaitsOf(T0 + 60e3, { get: all, cfg: { bigLane: 'off' } }), []);
  assert.equal(B.bigWaitsOf(T0 + 60e3, { get: all, cfg: { bigLane: 'shadow' } }).length, 2);
  // 신호가 실제로 bigSignal 과 같은 셈인지: c15Fired 마지막 닫힌 봉에서 bigSignal 이 신호 (EMA20 다시 위로)
  const s = B.bigSignal(up60, c15Fired);
  assert.equal(s.trend, true); assert.ok(s.why);
  // 신호 뒤 오래(8봉↑) 눌림 없이 위에 있으면 다시 '눌림 대기' (새 설정)
  const later = bars(60, 15, i => (i < 34 ? 180 : i < 37 ? 170 : 185 + (i - 37) * 0.2));
  assert.deepEqual(B.bigWaitsOf(T0 + 60e3, { get: g({ 'KRW-BTC': [later, up60] }) }).map(x => x.m + ':' + x.k), ['KRW-BTC:dip']);
  // 신호 뒤 새로 EMA20 아래로 → 새 설정 → 반등 대기
  const again = bars(42, 15, i => (i < 34 ? 180 : i < 37 ? 170 : i < 40 ? 185 : 160));
  assert.deepEqual(B.bigWaitsOf(T0 + 60e3, { get: g({ 'KRW-BTC': [again, up60] }) }).map(x => x.m + ':' + x.k), ['KRW-BTC:reb']);
  B._resetBigCache();
});

test('서버: 살아 있는 대기만 보냄 (끝남·보유 뺌 · end) · 큰 코인은 보유·길 끔 빼고 at', () => {
  const now = Date.now();
  const ws = H.waitsOf([{ market: 'KRW-A', entry: 10, expiresAt: now - 1 }, { market: 'KRW-B', entry: 10, expiresAt: now + 60e3 }, { market: 'KRW-C', entry: 10, expiresAt: now + 60e3 }, { market: 'KRW-T', entry: 10, expiresAt: now - 60e3, touch: { at: now - 2 * 60e3, low: 9 } }], { now, held: [{ market: 'KRW-C' }] });
  assert.deepEqual(ws.map(w => w.market), ['KRW-B', 'KRW-T']);
  assert.equal(ws[0].end, now + 60e3); assert.equal(ws[1].end, now + 8 * 60e3);
  B._resetBigCache();
  const get = m => (m === 'KRW-BTC' || m === 'KRW-ETH' ? { at: now - 60e3, c15: m === 'KRW-BTC' ? c15Above : c15Below, c60: up60 } : null);
  const bw = H.bwOf(now, get, { held: [{ market: 'KRW-ETH' }] });
  assert.deepEqual(bw.map(b => b.m), ['KRW-BTC']); assert.equal(bw[0].at, now - 60e3);
  assert.deepEqual(H.bwOf(now, get, { cfg: { bigLane: 'off' } }), []);
  // stSlice 가 보유·cfg 를 넘김
  const sl = H.stSlice({ st: { positions: [{ market: 'KRW-B', qty: 1, entry: 10 }], day: {}, waits: [{ market: 'KRW-B', entry: 10, expiresAt: now + 60e3 }, { market: 'KRW-Z', entry: 10, expiresAt: now - 1 }] }, cfg: { mode: 'live', bigLane: 'off' } }, { now });
  assert.deepEqual(sl.wt, []); assert.deepEqual(sl.bw, []);
  B._resetBigCache();
});

const mkViewer = () => {
  const engine = { cfg: { relayIP: '1.2.3.4', relayKey: 'k'.repeat(20), mode: 'live' }, st: { positions: [], day: {}, watch: { coins: [] } }, prices: {}, timer: null, stop() {}, start() {}, reload() {} };
  const v = VW.makeViewer({ engine, ui: {}, doc: null, ls: globalThis.localStorage, dev: 'ph-8', fetchImpl: async () => ({ ok: false, status: 404, text: async () => '{}' }), setI: () => 0, setT: () => 0, LP: null, toast: () => {}, tgMute: () => {}, pushLog: () => {}, confirm: () => true, lastRes: () => null });
  v.V.on = true;
  return { v, engine };
};

test('폰: 서버 st 가 묵어도 끝난 시각(end)·묵은 큰 코인(at 40분)은 칩·선에서 빠짐', () => {
  const { v, engine } = mkViewer();
  const t = Date.now();
  v.frame({ t: 'st', q: 1, d: {
    wt: [{ market: 'KRW-W', name: 'W', entry: 10, kind: 'dip', expiresAt: t + 60e3, end: t + 60e3 }, { market: 'KRW-X', name: 'X', entry: 10, kind: 'dip', expiresAt: t - 1, end: t - 1 }],
    bw: [{ m: 'KRW-ETH', name: '이더리움', k: 'dip', lv: 5000000, lv2: 4900000, px: 5100000, at: t - 10 * 60e3 }],
  } });
  const st = engine.st;
  assert.deepEqual(st.waits.map(w => w.market), ['KRW-W']); // 받을 때 이미 끝난 것은 뺌
  assert.equal(st.waits[0].end, t + 60e3);
  assert.equal(st.bw[0].at, t - 10 * 60e3);
  // 지금: 둘 다 보임
  let c = chartCoins(st, null, null, Infinity, WL.liveBig(st.bw, { now: t }), t);
  assert.deepEqual(c.filter(x => x.tag).map(x => x.market + '|' + x.tag), ['KRW-W|눌림 대기', 'KRW-ETH|눌림 대기']);
  // 새 st 없이 2분 뒤: 작전 끝 → 칩·선 없음 (큰 코인은 아직)
  const t2 = t + 2 * 60e3;
  c = chartCoins(st, null, null, Infinity, WL.liveBig(st.bw, { now: t2 }), t2);
  assert.deepEqual(c.filter(x => x.tag).map(x => x.market), ['KRW-ETH']);
  assert.deepEqual(chartLines(null, st.waits, [], {}, t2), []);
  // 40분 넘게 묵은 큰 코인 대기 → 없음
  const t3 = t + 31 * 60e3;
  assert.deepEqual(WL.liveBig(st.bw, { now: t3 }), []);
  assert.deepEqual(chartLines(null, [], st.bw, {}, t3), []);
  // main.js: 서버가 보낸 목록(빈 목록도)이 있으면 그것만 (폰 봉으로 따로 안 셈)
  const src = read('app/js/main.js');
  assert.match(src, /if \(sv\) return liveBig\(sv, \{ now: t, held \}\);/);
  assert.match(src, /bigWaitsOf\(t, \{ held, cfg: engine\.cfg \}\)/);
});

test('README: 파란 계단선은 📦 박스 · sw FILES 에 waitlive', () => {
  assert.match(read('app/README.md'), /파란 계단선\*\*은 대기가 아니라 📦 박스/);
  assert.match(read('app/sw.js'), /'js\/waitlive\.js'/);
});
