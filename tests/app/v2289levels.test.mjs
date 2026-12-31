// 📈 v228.9 차트 탭: 보유 · 눌림 대기 · 반등 대기 (🐘 큰 코인 포함) 칩 · 매수·손절·익절·눌림·반등 대기 선 (서버 모드 폰도)
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const H = await import('../../app/js/srvhost.js');
const VW = await import('../../app/js/viewer.js');
const { chartCoins, chartLines, chipTag, waitTag, LINE_COL } = await import('../../app/js/chart.js');
const B = await import('../../app/js/biglane.js');
const fs = await import('node:fs');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

// KST 봉 시각 문자열
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const T0 = Date.parse('2026-12-20T00:00:00Z');
const bars = (n, unit, f, end = T0) => Array.from({ length: n }, (_, i) => { const s = end - (n - i) * unit * 60e3, c = f(i); return { t: kst(s), open: c, high: c * 1.001, low: c * 0.999, close: c }; });
const up60 = bars(80, 60, i => 100 + i);              // 1시간 오름세
const dn60 = bars(80, 60, i => 200 - i);              // 내림세
const c15Above = bars(40, 15, i => 170 + i * 0.5);    // 15분 EMA20 위 → 눌림 대기
const c15Below = bars(40, 15, i => (i < 35 ? 180 : 170)); // 마지막에 EMA20 아래로 → 반등 대기

test('🐘 bigWaitsOf: 오름세 + 15분 EMA20 위 → 눌림 대기 · 아래 → 반등 대기 · 내림세·묵은 봉은 뺌', () => {
  B._resetBigCache();
  B.bigSeen('KRW-BTC', c15Above, up60, T0);
  B.bigSeen('KRW-ETH', c15Below, up60, T0);
  B.bigSeen('KRW-XRP', c15Above, dn60, T0);
  B.bigSeen('KRW-SOL', c15Above, up60, T0 - 60 * 60e3); // 묵음 (60분 전)
  const w = B.bigWaitsOf(T0 + 60e3);
  assert.deepEqual(w.map(x => x.m + ':' + x.k), ['KRW-BTC:dip', 'KRW-ETH:reb']);
  assert.equal(w[0].name, '비트코인'); assert.equal(w[1].name, '이더리움');
  assert.ok(w[0].lv > 0 && w[0].lv < w[0].px); // 눌림 값은 지금 값 아래
  assert.ok(w[1].lv > w[1].px); // 반등 값은 지금 값 위
  assert.equal(B.bigFreshN(T0 + 60e3), 3);
  B._resetBigCache();
  assert.deepEqual(B.bigWaitsOf(T0), []);
});

test('chartCoins: 보유 → 결재 대기 → 눌림·반등 대기(대기 작전 · 큰 코인) → 후보 → SIM → 비트코인 · 태그', () => {
  const st = {
    positions: [{ market: 'KRW-P', name: 'P' }, { market: 'KRW-XRP', name: '리플' }],
    pdView: { market: 'KRW-Q', name: 'Q' },
    waits: [{ market: 'KRW-D', kind: 'dip', entry: 1 }, { market: 'KRW-R', kind: 'breakout', entry: 1 }, { market: 'KRW-T', kind: 'dip', touch: { low: 1 }, entry: 1 }, { market: 'KRW-XRP', kind: 'dip', entry: 1 }],
    watch: { coins: [{ m: 'KRW-S1' }, { m: 'KRW-D' }] },
  };
  const bigw = [{ m: 'KRW-ETH', name: '이더리움', k: 'dip' }, { m: 'KRW-SOL', name: '솔라나', k: 'reb' }];
  const c = chartCoins(st, { board: [{ market: 'KRW-H1' }, { market: 'KRW-ETH' }] }, null, Infinity, bigw);
  // 📈 v228.14: 산 코인(KRW-XRP)엔 대기 태그를 안 붙임 (보유 선만)
  assert.deepEqual(c.map(x => x.market + '|' + chipTag(x)), ['KRW-P|보유', 'KRW-XRP|보유', 'KRW-Q|결재 대기', 'KRW-D|눌림 대기', 'KRW-R|반등 대기', 'KRW-T|반등 대기', 'KRW-ETH|눌림 대기', 'KRW-SOL|반등 대기', 'KRW-H1|후보', 'KRW-S1|SIM', 'KRW-BTC|']);
  // 7칸: SIM → 비트코인 → 후보 순으로 빠지고 보유·대기는 남음
  const c7 = chartCoins(st, { board: [{ market: 'KRW-H1' }] }, null, 7, bigw);
  assert.equal(c7.length, 7);
  assert.ok(!c7.some(x => x.tag === 'SIM' || x.tag === '후보'));
  assert.ok(['KRW-P', 'KRW-XRP', 'KRW-D', 'KRW-R'].every(m => c7.some(x => x.market === m)));
  // 큰 코인 대기는 회의 후보보다 앞
  const c2 = chartCoins({}, { board: [{ market: 'KRW-H1' }] }, null, Infinity, [{ m: 'KRW-BTC', k: 'reb', name: '비트코인' }]);
  assert.deepEqual(c2.map(x => x.market + '|' + x.tag), ['KRW-BTC|반등 대기', 'KRW-H1|후보']);
  assert.equal(waitTag({ kind: 'breakout' }), '반등 대기'); assert.equal(waitTag({ kind: 'dip' }), '눌림 대기');
});

test('chartLines: 보유 → 매수·손절·익절 (+1차 익절 · 추가 매수) · 대기 → 눌림/반등 대기 · 0·NaN 빼기', () => {
  const pos = { entry: 100, stop: 98, target: 104, tp3: { t1: 1.5, t2: 4, s: 0 }, dca: { e0: 100, legs: [{ f: 1 }, { d: 1, f: 0 }, { d: 2, f: 0, off: 1 }] } };
  const L = chartLines(pos);
  const by = t => L.find(x => x[2] === t);
  assert.equal(by('매수')[0], 100); assert.equal(by('손절')[0], 98); assert.equal(by('익절')[0], 104);
  assert.ok(Math.abs(by('1차 익절')[0] - 101.5) < 1e-9); assert.equal(by('추가 매수')[0], 99);
  assert.equal(L.length, 5);
  assert.equal(new Set(L.map(x => x[1])).size, 5); // 색이 다 다름
  // tp3 1단계 지나면 1차 익절 없음
  assert.ok(!chartLines({ ...pos, tp3: { t1: 1.5, s: 1 } }).some(x => x[2] === '1차 익절'));
  // 서버 폰 보유 (tp1Px · dcaPx)
  const S = chartLines({ entry: 100, stop: 0, target: NaN, tp1Px: 101, dcaPx: [99] });
  assert.deepEqual(S.map(x => x[2]), ['매수', '1차 익절', '추가 매수']);
  // 대기 작전
  const exp = Date.parse('2026-12-20T05:05:00Z'); // KST 14:05
  const W = chartLines(null, [{ entry: 50, kind: 'dip', expiresAt: exp, plan: { stop_price: 49, target_price: 53 } }, { entry: 60, kind: 'breakout' }, { entry: 40, kind: 'dip', touch: { low: 39 }, atrPct: 1 }], [], {}, exp - 60e3); // 📈 v228.14 now: 끝나기 전
  assert.deepEqual(W.find(x => x[0] === 50).slice(1), [LINE_COL.dip, '눌림 대기 ~14:05']);
  assert.ok(W.some(x => x[2] === '손절(계획)' && x[0] === 49) && W.some(x => x[2] === '익절(계획)' && x[0] === 53));
  assert.deepEqual(W.find(x => x[0] === 60).slice(1), [LINE_COL.reb, '반등 대기']);
  const reb = W.find(x => x[2] === '반등 대기' && x[0] !== 60);
  assert.ok(Math.abs(reb[0] - 39 * 1.003) < 1e-9); // 닿은 최저가 × (1 + max(0.15, 0.3×ATR)%)
  // 큰 코인
  const G = chartLines(null, [], [{ k: 'dip', lv: 10, lv2: 9 }, { k: 'reb', lv: 11 }]);
  assert.deepEqual(G.map(x => x[0] + x[2]), ['10눌림 대기 (15분 EMA20)', '9눌림 대기 2 (1시간 EMA20)', '11반등 대기 (15분 EMA20)']);
  assert.deepEqual(chartLines(null, [{ entry: 0 }, null], [{ k: 'dip', lv: NaN }]), []);
  // ChartView.load 가 chartLines 를 씀 (진입·목표 대신 매수·익절)
  const src = read('app/js/chart.js');
  assert.match(src, /const L3 = chartLines\(pos, extra\.waits \|\| \[\], extra\.bigw \|\| \[\]/);
  assert.doesNotMatch(src, /'진입'\]|'목표'\]/);
});

test('서버: waitsOf sp·tp·tch·at · posOf t1·dc · stSlice bw·pd', () => {
  const ws = H.waitsOf([{ market: 'KRW-A', entry: 10, kind: 'dip', plan: { stop_price: 9, target_price: 12 }, touch: { at: 1, low: 9.8 }, atrPct: 0.7 }, { market: 'KRW-B', entry: 5 }]);
  assert.deepEqual([ws[0].sp, ws[0].tp, ws[0].tch, ws[0].at], [9, 12, { low: 9.8 }, 0.7]);
  assert.ok(!('sp' in ws[1]) && !('tch' in ws[1]));
  const p = H.posOf({ market: 'KRW-A', qty: 1, entry: 100, stop: 98, target: 104, tp3: { t1: 1.5, s: 0 }, dca: { e0: 100, legs: [{ f: 1 }, { d: 1, f: 0 }, { d: 2, f: 0 }, { d: 3, f: 0 }] } });
  assert.equal(p.t1, 101.5); assert.deepEqual(p.dc, [99, 98]);
  const p2 = H.posOf({ market: 'KRW-A', qty: 1, entry: 100, stop: 98, target: 104 });
  assert.ok(!('t1' in p2) && !('dc' in p2));
  B._resetBigCache(); B.bigSeen('KRW-BTC', c15Above, up60, Date.now());
  const sl = H.stSlice({ st: { positions: [], day: {}, pending: { market: 'KRW-Q', name: 'Q' } }, cfg: { mode: 'live' } });
  assert.deepEqual(sl.pd, { m: 'KRW-Q', n: 'Q' });
  assert.ok(Array.isArray(sl.bw));
  assert.ok(sl.bw.length <= 11);
  assert.ok(JSON.stringify(sl.bw).length < 15000);
  const bw2 = H.bwOf(T0 + 60e3, m => (m === 'KRW-ETH' ? { at: T0, c15: c15Below, c60: up60 } : null));
  assert.deepEqual(bw2.map(x => x.m + x.k), ['KRW-ETHreb']);
  assert.equal(H.stSlice({ st: { positions: [], day: {} }, cfg: {} }).pd, null);
  B._resetBigCache();
});

test('서버: 큰 코인 대기(bw)·후보(res)는 따로 st 로 · 서버 다시 열어도 저장된 후보(lastResult)로 res', () => {
  const src = read('app/js/srvhost.js');
  assert.match(src, /if \(bw\) emit\(\{ t: 'st', d: \{ bw \} \}\);/);
  const sent = [];
  const S = { load: k => (k === 'lastResult' ? { at: 777, board: [{ market: 'KRW-C1', name: 'C1', total: 2 }] } : null) };
  const ls = { getItem: k => (k === H.SRV_HOST_KEY ? '1' : null), setItem() {}, removeItem() {} };
  B._resetBigCache(); B.bigSeen('KRW-BTC', c15Above, up60, Date.now());
  const h = H.makeSrvHost({ engine: { st: { positions: [], day: {} }, cfg: {}, tick: async () => {}, equity: () => 0 }, S, ls, emit: f => sent.push(f), ui: {}, setI: () => 0 });
  {
    assert.ok(h.host);
    assert.equal(h.tap.office.res?.sat, 777);
    assert.equal(h.tap.office.res.board[0].market, 'KRW-C1');
    h.emitLoop();
    const st = sent.filter(f => f.t === 'st');
    assert.ok(st.some(f => f.d.res && Object.keys(f.d).length === 1));
    assert.ok(st.some(f => Array.isArray(f.d.bw) && f.d.bw.length && Object.keys(f.d).length === 1));
    for (const f of st) assert.ok(JSON.stringify(f).length < 16000);
  }
  B._resetBigCache();
});

const mkViewer = () => {
  const engine = { cfg: { relayIP: '1.2.3.4', relayKey: 'k'.repeat(20), mode: 'live' }, st: { positions: [], day: {}, watch: { coins: [] } }, prices: {}, timer: null, stop() {}, start() {}, reload() {} };
  const v = VW.makeViewer({ engine, ui: {}, doc: null, ls: globalThis.localStorage, dev: 'ph-8', fetchImpl: async () => ({ ok: false, status: 404, text: async () => '{}' }), setI: () => 0, setT: () => 0, LP: null, toast: () => {}, tgMute: () => {}, pushLog: () => {}, confirm: () => true, lastRes: () => null });
  v.V.on = true;
  return { v, engine };
};

test('폰: 서버 st 의 bw·wt(sp·tp·tch·at)·pos(t1·dc)·pd → 차트 칩·선 · 예전 서버(칸 없음)도 안 깨짐', () => {
  const { v, engine } = mkViewer();
  const fut = Date.now() + 3600e3;
  v.frame({ t: 'st', q: 1, d: {
    pos: [{ m: 'KRW-A', n: 'A', q: 1, e: 100, s: 98, tg: 104, t1: 101.5, dc: [99] }],
    wt: [{ market: 'KRW-W', name: 'W', entry: 10, kind: 'dip', expiresAt: fut, sp: 9, tp: 12, tch: { low: 9.8 }, at: 0.5 }],
    bw: [{ m: 'KRW-ETH', name: '이더리움', k: 'reb', lv: 5000000, px: 4900000 }, { m: 'bad', k: 'dip', lv: 1 }],
    pd: { m: 'KRW-Q', n: 'Q' },
  } });
  const st = engine.st;
  assert.equal(st.positions[0].tp1Px, 101.5); assert.deepEqual(st.positions[0].dcaPx, [99]);
  assert.deepEqual(st.waits[0].plan, { stop_price: 9, target_price: 12 });
  assert.deepEqual(st.waits[0].touch, { low: 9.8 }); assert.equal(st.waits[0].atrPct, 0.5);
  assert.deepEqual(st.bw.map(b => b.m), ['KRW-ETH']);
  assert.equal(st.pending, null); assert.deepEqual(st.pdView, { market: 'KRW-Q', name: 'Q' });
  const c = chartCoins(st, null, null, Infinity, st.bw);
  assert.deepEqual(c.map(x => x.market + '|' + chipTag(x)), ['KRW-A|보유', 'KRW-Q|결재 대기', 'KRW-W|반등 대기', 'KRW-ETH|반등 대기', 'KRW-BTC|']);
  const L = chartLines(st.positions[0], [], []);
  assert.deepEqual(L.map(x => x[2]), ['매수', '손절', '익절', '1차 익절', '추가 매수']);
  assert.ok(chartLines(null, st.waits, []).some(x => x[2].startsWith('반등 대기')));
  // 예전 서버: wt·bw·wc·pd 없음 → 안 깨짐 · 빈 목록
  const o = mkViewer();
  assert.doesNotThrow(() => o.v.frame({ t: 'st', q: 1, d: { pos: [{ m: 'KRW-A', n: 'A', q: 1, e: 100, s: 98, tg: 104 }] } }));
  assert.deepEqual(o.engine.st.waits, []); assert.equal(o.engine.st.bw, undefined); assert.equal(o.engine.st.pdView, null);
  assert.deepEqual(chartLines(o.engine.st.positions[0]).map(x => x[2]), ['매수', '손절', '익절']);  // 시간이 지난 대기는 뺌 · 눌림에 닿은 뒤(반등 확인 중)는 서버가 아직 들고 있으니 남김
  const x = mkViewer(), past = Date.now() - 60e3;
  x.v.frame({ t: 'st', q: 1, d: { pos: [], wt: [{ market: 'KRW-OLD', entry: 10, kind: 'dip', expiresAt: past }, { market: 'KRW-TCH', entry: 10, kind: 'dip', expiresAt: past, tch: { low: 9.9 } }] } });
  assert.deepEqual(x.engine.st.waits.map(w => w.market), ['KRW-TCH']);
});

test('main: 차트 칩·선에 큰 코인 대기 · 서버 모드는 서버 bw · 예전 서버면 폰이 15분에 한 번 직접', () => {
  const src = read('app/js/main.js');
  assert.match(src, /chartCoins\(engine\.st, lastResult, chSel\.market \? chSel : null, Infinity, bigw\)/);
  assert.match(src, /bigw: pos \? \[\] : bigw\.filter\(b => b\.m === m\)/); // 📈 v228.14 보유면 대기 선 없음
  assert.match(src, /15 \* 60e3/);
  assert.match(src, /chipTag\(c\)/);
});
