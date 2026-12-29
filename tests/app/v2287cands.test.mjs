// ☁️ v228.7 서버 모드 폰: 차트 탭 '후보' 칩 (회의 점수판 위 8줄을 st 'res' · snap office.res 로) · 칩 순서 · 토론 탭에 승우 결재
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const H = await import('../../app/js/srvhost.js');
const VW = await import('../../app/js/viewer.js');
const { chartCoins } = await import('../../app/js/chart.js');
const { logPassOf, DEBATE_WHO } = await import('../../app/js/names.js');
const fs = await import('node:fs');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const u8 = s => Buffer.byteLength(s, 'utf8');

const bigBoard = (n = 20, nameLen = 80) => Array.from({ length: n }, (_, i) => ({ market: `KRW-C${i}`, name: '가'.repeat(nameLen), total: 1.23456 + i, cs: 1, calc: { s: [['A', 1, 1, 1, 1]] }, plan: { x: 'y'.repeat(500) }, ...(i % 3 === 0 ? { ai0: true } : {}) }));

test('서버: resultLite 는 점수판 위 8줄 {market,name,total,ai0} · 이상한 코인 뺌 · 크기 한도', () => {
  const r = { decision: 'HOLD', market: 'KRW-C1', name: '코인', need: 1.5, needBase: 1.5, regime: 'neutral', board: [{ market: 'bad', name: 'x', total: 9 }, ...bigBoard()], calc: { big: 'z'.repeat(9000) }, notes: { 'KRW-C1': 'n' } };
  const o = H.resultLite(r, 1234);
  assert.equal(o.sat, 1234);
  assert.ok(o.board.length >= 1 && o.board.length <= H.EMIT.resRows);
  assert.ok(o.board.every(b => /^KRW-C\d+$/.test(b.market) && b.name.length <= 30 && Object.keys(b).every(k => ['market', 'name', 'total', 'ai0'].includes(k))));
  assert.equal(o.board[0].total, 1.23);
  assert.ok(H.resBytes(o) <= H.EMIT.resMax, `${H.resBytes(o)}`);
  assert.equal(o.calc, undefined); assert.equal(o.notes, undefined);
  // 평범한 이름이면 8줄 다
  const o2 = H.resultLite({ decision: 'BUY', board: bigBoard(20, 4) }, 1);
  assert.equal(o2.board.length, 8);
  assert.equal(H.resultLite(null), null);
  assert.deepEqual(H.resultLite({ decision: 'HOLD' }, 5).board, []);
  assert.ok(H.resultLite({ decision: 'HOLD', reason: 'precheck', board: [] }, 5).pre);
});

test('서버: ui result 프레임 4096바이트 아래 · office.res 기억 · snap office.res · st 루프에 res', () => {
  const sent = [];
  const ui = { result() {} };
  const tap = H.wrapUi(ui, e => sent.push(e), { now: () => 777 });
  ui.result({ decision: 'HOLD', market: 'KRW-C1', name: '코인', board: bigBoard(), calc: { x: 'z'.repeat(20000) } });
  const f = sent.find(e => e.t === 'ui' && e.d.f === 'result');
  assert.ok(f && u8(JSON.stringify(f)) < 4096, `${u8(JSON.stringify(f))}`);
  assert.equal(tap.office.res.sat, 777);
  assert.ok(tap.office.res.board.length > 0);
  const src = read('app/js/srvhost.js');
  assert.match(src, /\.\.\.\(tap\.office\.res \? \{ res: tap\.office\.res \} : \{\}\)/);
  assert.match(src, /if \(tap\.office\.res\) sl\.res = tap\.office\.res;/);
  // 후보는 따로 st 로 (큰 st 가 16000 자를 넘어 통째로 버려지지 않게)
  assert.match(src, /const rs = d\.res; delete d\.res;/);
  assert.match(src, /if \(rs\) emit\(\{ t: 'st', d: \{ res: rs \} \}\);/);
});

test('차트 칩 max: 보던 코인(keep)이 SIM 칩이어도 잘리지 않음', () => {
  const st = { positions: [], waits: [{ market: 'KRW-W1', entry: 1 }], watch: { coins: [1, 2, 3, 4, 5, 6].map(i => ({ m: 'KRW-S' + i })) } };
  const lr = { board: [1, 2, 3, 4, 5].map(i => ({ market: 'KRW-C' + i })) };
  const c = chartCoins(st, lr, { market: 'KRW-S6' }, 7);
  assert.equal(c.length, 7);
  assert.ok(c.some(x => x.market === 'KRW-S6'));
  assert.deepEqual(c.slice(0, 6).map(x => x.tag), ['눌림 대기', '후보', '후보', '후보', '후보', '후보']); // 📈 v228.9 대기 작전이 후보 앞
});

test('서버: SIM 코인(wc) 6개까지 · 폰은 서버 SIM 칩으로 (옛 폰 SIM 칩 대신)', () => {
  const coins = [{ m: 'KRW-A', name: 'A', px: 1 }, { m: 'nope' }, ...Array.from({ length: 9 }, (_, i) => ({ m: 'KRW-B' + i, name: 'B' }))];
  const sl = H.stSlice({ st: { positions: [], day: {}, watch: { coins } }, cfg: { mode: 'live' } });
  assert.equal(sl.wc.length, 6); assert.deepEqual(sl.wc[0], { m: 'KRW-A', name: 'A' });
});

test('차트 칩 순서: 보유 → 결재 대기 → 대기 작전 → 후보 → SIM → 비트코인 · 7칸이면 SIM 이 남는 칸만 (📈 v228.9)', () => {
  const st = { positions: [{ market: 'KRW-P', name: 'P' }], pending: { market: 'KRW-Q', name: 'Q' }, waits: [{ market: 'KRW-W', name: 'W', entry: 1 }], watch: { coins: Array.from({ length: 6 }, (_, i) => ({ m: 'KRW-S' + i, name: 'S' + i })) } };
  const last = { board: Array.from({ length: 8 }, (_, i) => ({ market: 'KRW-H' + i, name: 'H' + i })) };
  const all = chartCoins(st, last);
  assert.deepEqual(all.map(c => c.tag), ['보유', '결재 대기', '눌림 대기', '후보', '후보', '후보', '후보', '후보', 'SIM', 'SIM', 'SIM', 'SIM', 'SIM', 'SIM', '']);
  const s7 = chartCoins(st, last, null, 7);
  assert.equal(s7.length, 7);
  assert.equal(s7.filter(c => c.tag === '후보').length, 4); // 📈 v228.9 대기 작전은 안 잘림 → 후보가 1칸 양보
  // 후보가 적으면 SIM 이 남는 칸 · 비트코인 남음
  const s7b = chartCoins({ ...st, pending: null, waits: [] }, { board: [{ market: 'KRW-H0' }] }, null, 7);
  assert.deepEqual(s7b.map(c => c.tag), ['보유', '후보', 'SIM', 'SIM', 'SIM', 'SIM', '']);
  // 보던 코인(keep)은 남음
  const k = chartCoins(st, last, { market: 'KRW-K', name: 'K' }, 7);
  assert.ok(k.some(c => c.market === 'KRW-K')); assert.equal(k.length, 7);
  // 서버 모드 폰처럼 점수판 줄에 계산 칸이 없어도
  assert.equal(chartCoins({}, { board: [{ market: 'KRW-X', name: 'X', total: 1 }, null] }).map(c => c.market).join(), 'KRW-X,KRW-BTC');
  assert.match(read('app/js/main.js'), /chartCoins\(engine\.st, lastResult, null, 7, chartBig\(\)\)/);
});

const mkViewer = (last = () => null) => {
  const engine = { cfg: { relayIP: '1.2.3.4', relayKey: 'k'.repeat(20), mode: 'live' }, st: { positions: [], day: {}, watch: { coins: [{ m: 'KRW-OLDSIM', name: 'old' }], btc: 5 } }, prices: {}, timer: null, stop() {}, start() {}, reload() {} };
  const got = [];
  const ui = { result: r => got.push(r) };
  const v = VW.makeViewer({ engine, ui, doc: null, ls: globalThis.localStorage, dev: 'ph-7', fetchImpl: async () => ({ ok: false, status: 404, text: async () => '{}' }), setI: () => 0, setT: () => 0, LP: null, toast: () => {}, tgMute: () => {}, pushLog: () => {}, confirm: () => true, lastRes: last });
  v.V.on = true;
  return { v, got, engine };
};
const res = (sat, m = 'KRW-H0') => ({ decision: 'HOLD', market: m, name: 'H', sat, board: [{ market: m, name: 'H', total: 1 }] });

test('폰: snap office.res 는 더 새 것만 · st res 도 · 점수판 없는 ui result 는 무시 (받은 뒤)', () => {
  const { v, got, engine } = mkViewer();
  v.frame({ t: 'snap', q: 1, d: { pos: [], run: {}, day: {}, wc: [{ m: 'KRW-S1', name: 'S1' }], office: { meet: null, stage: { n: '', s: -1 }, busy: [], sell: false, res: res(100) } } });
  assert.equal(got.length, 1); assert.equal(got[0].sat, 100);
  assert.deepEqual(engine.st.watch.coins.map(c => c.m), ['KRW-S1']); assert.equal(engine.st.watch.btc, 5);
  v.frame({ t: 'snap', q: 2, d: { pos: [], run: {}, day: {}, office: { res: res(100) } } });
  v.frame({ t: 'snap', q: 3, d: { pos: [], run: {}, day: {}, office: { res: res(50) } } });
  assert.equal(got.length, 1, '같거나 예전 것은 다시 안 그림');
  v.frame({ t: 'ui', q: 4, d: { f: 'result', a: [{ decision: 'BUY', market: 'KRW-Z' }] } });
  assert.equal(got.length, 1, 'runner 가 점수판을 뺀 result 는 받은 후보를 지우지 않음');
  v.frame({ t: 'st', q: 5, d: { res: res(200, 'KRW-H9') } });
  assert.equal(got.length, 2); assert.equal(got[1].market, 'KRW-H9');
  // 페이지가 답 없을 때 runner snap: 위에 덧씌운 st res (더 새 것)를 씀
  v.frame({ t: 'snap', q: 6, d: { pos: [], run: {}, day: {}, res: res(300, 'KRW-N'), office: { res: res(250) } } });
  assert.equal(got.at(-1).market, 'KRW-N');
  // 같은 서버가 wc 를 빠뜨린 snap: V.M 에 덧써서 받은 SIM 칩 유지 (wc 없는 예전 서버는 v22810autoupd 시험)
  v.frame({ t: 'snap', q: 7, d: { pos: [], run: {}, day: {} } });
  assert.ok(engine.st.watch.coins.some(c => c.m === 'KRW-S1'), 'snap 은 V.M 에 덧씀 (wc 유지)');
});

test('폰: 이 폰의 더 새 결과(점수판 있음)는 서버 예전 결과로 덮지 않음 · 받은 적 없으면 점수판 없는 result 도 그대로', () => {
  const { v, got } = mkViewer(() => ({ at: 1000, board: [{ market: 'KRW-L' }] }));
  v.frame({ t: 'snap', q: 1, d: { pos: [], run: {}, day: {}, office: { res: res(900) } } });
  assert.equal(got.length, 0);
  v.frame({ t: 'st', q: 2, d: { res: res(1100) } });
  assert.equal(got.length, 1);
  const b = mkViewer();
  b.v.frame({ t: 'ui', q: 1, d: { f: 'result', a: [{ decision: 'BUY', market: 'KRW-Z' }] } });
  assert.equal(b.got.length, 1, '예전 서버 (res 안 보냄): 예전처럼');
  // sat 를 가진 폰 결과 (서버에서 받은 것)는 sat 로 비교
  const c = mkViewer(() => ({ at: 5000, sat: 400, board: [] }));
  c.v.frame({ t: 'snap', q: 1, d: { pos: [], run: {}, day: {}, office: { res: res(400) } } });
  c.v.frame({ t: 'snap', q: 2, d: { pos: [], run: {}, day: {}, office: { res: res(401) } } });
  assert.deepEqual(c.got.map(r => r.sat), [401]);
});

test('main.js: 서버 결과(sat)를 그 시각으로 · 점수판이 배열일 때만 · 차트 탭이면 칩 바로', () => {
  const m = read('app/js/main.js');
  assert.match(m, /const sat = \+res\?\.sat > 0 \? \+res\.sat : 0; lastResult = \{ at: sat \|\| Date\.now\(\), \.\.\.\(sat \? \{ sat \} : \{\}\)/);
  assert.match(m, /board: Array\.isArray\(res\.board\) \? res\.board : undefined/);
  assert.match(m, /renderChart\(\)\.catch\(\(\) => \{\}\)/);
  assert.match(m, /lastRes: \(\) => lastResult/);
});

test('기록 거르기: 토론 탭에 승우 결재 · 승우는 에이전트 탭에도 · SYS 는 에이전트 탭에 안 나옴', () => {
  assert.ok(DEBATE_WHO.has('ACE'));
  for (const w of ['BULL', 'BEAR', 'ZEN', 'ACE']) assert.equal(logPassOf('debate', w), true, w);
  for (const w of ['SIM', 'NOVA', 'SYS', 'GUARD']) assert.equal(logPassOf('debate', w), false, w);
  assert.equal(logPassOf('agent', 'ACE'), true);
  assert.equal(logPassOf('agent', 'BULL'), false);
  assert.equal(logPassOf('agent', 'SYS'), false);
  assert.equal(logPassOf('agent', 'SIM'), true);
  assert.equal(logPassOf('all', 'SYS'), true);
  const m = read('app/js/main.js');
  assert.match(m, /const logPass = l => logPassOf\(filter, l\.who\);/);
  assert.doesNotMatch(m, /const DEBATE = /);
});

test('버전 v228.7', () => {
  assert.match(read('app/sw.js'), /^const V = 'pt-v228\.194';$/m);
  assert.match(read('app/js/update.js'), /APP_V = 'v228\.194'/);
});
