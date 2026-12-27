// 🩺 v228.89 매수 직후 빠짐 진단 (기록만)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const ED_ = await import('../../app/js/entrydip.js');
const H = await import('../../app/js/srvhost.js');
const { ED, edPath, edTodo, edSum, edIn, edLine, edKit, edCardHtml, edVerdict, edLane, edHour, edChase, edSp, edSc, edInstall, edTick, edLoad, edSave } = ED_;
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-27T03:00:00Z');
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
// 1분봉 (normCandles 꼴) · 시각은 한국 시간 문자열
const bar = (ms, o, h, l, c) => ({ t: kst(ms), open: o, high: h, low: l, close: c });

test('🩺 경로: 산 시각이 든 봉은 산 값~종가만 (사기 전 저가 안 씀) · 1·3·5분 MAE/MFE · 5분 안 손절', () => {
  const t0 = Date.parse('2026-12-27T01:00:00Z'), op = t0 + 30e3; // 01:00:30 체결
  const bars = [
    bar(t0 - 60e3, 100, 100, 90, 100), // 산 전 (안 씀)
    bar(t0, 100, 105, 95, 100.2), // 산 봉: 저가 95 · 고가 105 는 산 전일 수 있음 → 100~100.2 로 자름
    bar(t0 + 60e3, 100, 100.5, 99.5, 100), // 1분 안 (01:01:00 < 01:01:30)
    bar(t0 + 2 * 60e3, 100, 100.1, 99.0, 99.2),
    bar(t0 + 4 * 60e3, 99, 99.5, 98.0, 98.5),
    bar(t0 + 9 * 60e3, 98, 120, 80, 100), // 5분 넘음 (안 씀)
  ];
  const p = edPath(bars, 100, op, 1.5);
  assert.deepEqual(p.d, [-0.5, -1, -2]);
  assert.deepEqual(p.u, [0.5, 0.5, 0.5]);
  assert.equal(p.s, 1, '5분 안 −2% ≤ −1.5% 손절');
  assert.equal(edPath(bars, 100, op, 3).s, 0);
  // 산 뒤 봉이 없으면 (체결 없음) 제자리
  assert.deepEqual(edPath([bar(t0 - 60e3, 100, 101, 99, 100)], 100, op, 1).d, [0, 0, 0]);
  assert.equal(edPath([], 100, op, 1), null);
  assert.equal(edPath(bars, 0, op, 1), null);
});

test('🩺 꼬리표: 길 · 시간대(한국 3시간) · 추격 · 호가 차이 · 점수', () => {
  assert.equal(edLane({ via: 'desk' }), 'desk');
  assert.equal(edLane({ via: 'desk', hot: 1 }), 'hunt');
  assert.equal(edLane({ via: 'meet', ch: 1 }), 'chase');
  assert.equal(edLane({ via: 'binance' }), 'binance');
  assert.equal(edLane({ via: 'zzz' }), 'meet');
  assert.equal(edLane({ via: 'desk', pid: 'p1' }, new Set(['p1'])), 'add');
  assert.equal(edHour(Date.parse('2026-12-27T01:10:00Z')), '09~12시'); // 한국 10시
  assert.equal(edHour(Date.parse('2026-12-26T15:10:00Z')), '00~03시');
  assert.equal(edChase({ sit: ['surge'] }), '추격 자리');
  assert.equal(edChase({ sit: [] }), '보통 자리');
  assert.equal(edSp({ sp: 0.05 }), '0.1% 아래'); assert.equal(edSp({ sp: 0.3 }), '0.25% 넘음'); assert.equal(edSp({}), '모름'); assert.equal(edSp({ sp: null }), '모름');
  assert.equal(edSc({ conf: 70 }), '65~79'); assert.equal(edSc({ conf: null }), '코드 매수');
});

const mkT = (i, o = {}) => ({ pid: 'p' + i, at: new Date(NOW - 3600e3 + i * 60e3).toISOString(), opened: new Date(NOW - 2 * 3600e3 + i * 60e3).toISOString(), market: 'KRW-C' + i, name: 'C' + i, entry: 100, pct: 0.5, mode: 'live', via: 'meet', holdMin: 30, why: 'target', stopPct0: 1, sit: [], conf: 70, sp: 0.05, thesis: '거래대금 몰림', ...o });

test('🩺 셈: 7일 · 같은 모드만 · 나쁜 칸 먼저 · 5건 넘는 가장 나쁜 칸 한 줄 · 대기 수', () => {
  const ts = [], r = {};
  for (let i = 0; i < 6; i++) { const t = mkT(i, { via: 'desk', pct: -0.8 }); ts.push(t); r[t.pid] = { t: Date.parse(t.opened), d: [-0.2, -0.5, -0.9], u: [0.1, 0.1, 0.1], s: 0 }; }
  for (let i = 6; i < 12; i++) { const t = mkT(i, { pct: 0.6 }); ts.push(t); r[t.pid] = { t: Date.parse(t.opened), d: [0, -0.1, -0.2], u: [0.3, 0.5, 0.6], s: 0 }; }
  ts.push(mkT(12, { via: 'desk', pct: -1, why: 'stop', holdMin: 3 })); r.p12 = { t: NOW, d: [-0.1, -0.2, -0.3], u: [0, 0, 0], s: 0 }; // 일지로 5분 안 손절
  ts.push(mkT(13)); // 기록 없음 → 대기
  ts.push(mkT(14, { mode: 'dry' })); ts.push(mkT(15, { at: new Date(NOW - 8 * 86400e3).toISOString() })); ts.push(mkT(16, { gone: true }));
  const s = edSum({ trades: ts, cfg: { mode: 'live' }, now: NOW, v: { r } });
  assert.equal(s.n, 13); assert.equal(s.pend, 1);
  assert.equal(s.dip3, Math.round(6 / 13 * 100));
  assert.equal(s.sl5, Math.round(1 / 13 * 100));
  assert.equal(s.groups.lane[0].k, 'desk', '나쁜 칸 먼저');
  assert.equal(s.groups.lane[0].n, 7); assert.equal(s.groups.lane[0].win, 0);
  assert.equal(s.worst.k, 'desk'); assert.equal(s.worst.dim, 'lane');
  assert.match(edVerdict(s), /^가장 새는 곳: 🎯 유진 매수 · 3분 안 빠짐 86%/);
  assert.equal(s.rows[0].d3, -0.5);
  // 폰으로: 숫자·정해진 이름만 · 작음
  const x = edIn(s);
  assert.deepEqual(x.groups.lane.map(g => g.k), s.groups.lane.map(g => g.k));
  assert.ok(JSON.stringify(x).length < 4000, `${JSON.stringify(x).length}`);
  const bad = edIn({ ...s, groups: { lane: [{ k: '<script>', n: 3 }], hour: [{ k: 'x', n: 1 }] }, worst: { dim: 'lane', k: '<b>' } });
  assert.equal(bad.groups.lane.length, 0); assert.equal(bad.worst, null); assert.equal(bad.groups.hour.length, 0);
  assert.equal(edIn(null), null);
  assert.match(edLine(x), /🩺 매수 직후 \(7일 13건\): 3분 안 −0\.3% 빠짐 46%/);
  assert.equal(edKit(x)[0], '3분 빠짐 46%');
  const h = edCardHtml(x, s => String(s).replace(/</g, '&lt;'));
  assert.ok(h.includes('가장 새는 곳') && h.includes('산 길별') && h.includes('시간대별') && h.includes('추격별') && h.includes('호가 차이별'));
  assert.match(edCardHtml(edIn({ ...s, n: 0, pend: 2 })), /1분봉 받는 중 2건/);
});

test('🩺 할 일: 산 뒤 6분 지난 보유·거래 · 이미 한 것/3번 실패는 빼기 · 최근 것 먼저', () => {
  const v = { r: { p1: { t: 1, d: [0, 0, 0], u: [0, 0, 0], s: 0 }, p2: { t: 1, x: 3 }, p3: { t: 1, x: 1 } } };
  const ts = [mkT(1), mkT(2), mkT(3), mkT(4, { opened: new Date(NOW - 3 * 60e3).toISOString() }), mkT(5, { mode: 'dry' })];
  const pos = [{ id: 'q1', market: 'KRW-Q', entry: 50, openedAt: NOW - 10 * 60e3, initStop: 49 }, { id: 'q2', market: 'KRW-R', entry: 50, openedAt: NOW - 60e3 }];
  const td = edTodo({ positions: pos, trades: ts, v, now: NOW, mode: 'live' });
  assert.deepEqual(td.map(x => x.key), ['q1', 'p3']);
  assert.equal(td[0].sp, 2); assert.equal(td[1].n, 1);
});

test('🩺 고리: 틱 뒤 1분에 2개 · 1분봉 1번씩 · 저장 · 실패는 횟수만 · 매매로 안 던짐', async () => {
  mem.clear();
  const t0 = Math.floor((Date.now() - 20 * 60e3) / 60e3) * 60e3 + 10e3;
  const calls = [];
  const raw = ms => [0, 1, 2, 3, 4, 5, 6].map(i => ({ candle_date_time_kst: kst(ms - (ms % 60e3) + i * 60e3), opening_price: 100, high_price: 100.4, low_price: 99.5, trade_price: 100 }));
  const eng = { cfg: { mode: 'live' }, st: { positions: [{ id: 'a', market: 'KRW-A', entry: 100, openedAt: t0, initStop: 99 }, { id: 'b', market: 'KRW-B', entry: 100, openedAt: t0 - 60e3 }, { id: 'c', market: 'KRW-C', entry: 100, openedAt: t0 - 120e3 }] },
    api: { candles: async (m, u, n, to) => { calls.push([m, n, to]); if (m === 'KRW-B') throw new Error('x'); return raw(t0); } },
    tick: async function () { return 7; } };
  assert.equal(edInstall(eng, { grade: () => true }), true); assert.equal(edInstall(eng), false, '한 번만');
  assert.equal(await eng.tick(), 7);
  await new Promise(r => setTimeout(r, 20));
  assert.equal(calls.length, 2); assert.equal(calls[0][1], ED.bars);
  const v = edLoad();
  assert.deepEqual(v.r.a.d, [-0.5, -0.5, -0.5]); assert.equal(v.r.a.s, 0);
  assert.equal(v.r.b.x, 1);
  assert.equal(await edTick(eng, Date.now()), null, '1분 안엔 다시 안 함');
  // 보관 한도
  const big = { r: {} }; for (let i = 0; i < ED.keep + 50; i++) big.r['k' + i] = { t: NOW - i * 1000, d: [0, 0, 0], u: [0, 0, 0], s: 0 };
  big.r.old = { t: NOW - 30 * 86400e3, x: 1 };
  edSave(big, NOW); assert.equal(Object.keys(edLoad().r).length, ED.keep); assert.equal(edLoad().r.old, undefined);
});

test('🩺 서버 → 폰: stSlice ed · viewer · 화면 고리 · sw · 새 주소 없음 · 엔진 안 건드림', () => {
  const e = { st: { positions: [], day: {} }, cfg: { mode: 'live' }, equity: () => 0 };
  const sl = H.stSlice(e, { now: NOW, trades: [] });
  assert.ok('ed' in sl); assert.ok(sl.ed === null || typeof sl.ed === 'object');
  const mn = read('app/js/main.js'), vw = read('app/js/viewer.js'), sh = read('app/js/srvhost.js'), html = read('app/index.html'), sw = read('app/sw.js'), kit = read('app/js/kit.js');
  assert.ok(mn.includes('edInstall(engine, { grade: () => !S.srvView() })') && mn.includes("$('#edcard')") && mn.includes('edBoard() /* 🩺 v228.89 */'));
  assert.ok(sh.includes('ed: (() => { try { return edIn(edSumC(cfg, now))') && vw.includes('st.edView = M.ed ? edIn(M.ed)'));
  assert.ok(html.includes('id="edcard"') && html.includes('🩺 매수 직후 진단 (7일)') && sw.includes("'js/entrydip.js'") && kit.includes("add('entrydip'"));
  assert.equal(/https?:\/\/|fetch\(|binance\.com|upbit\.com/i.test(read('app/js/entrydip.js')), false);
  assert.ok(!read('app/js/engine.js').includes('entrydip'));
});
