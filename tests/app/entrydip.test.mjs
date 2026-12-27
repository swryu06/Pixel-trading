// 🩺 v228.89 매수 직후 빠짐 진단 (기록만)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const ED_ = await import('../../app/js/entrydip.js');
const H = await import('../../app/js/srvhost.js');
const { ED, gateSp, SP_NONE, edSpr, laneKo, edPath, edTodo, edSum, edIn, edLine, edKit, edCardHtml, edVerdict, edLane, edHour, edChase, edSp, edSc, edInstall, edTick, edLoad, edSave } = ED_;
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
  // 산 뒤 4분 넘는 봉이 없으면 덜 받은 것 → null (다시 받음 · 3번까지)
  assert.equal(edPath([bar(t0 - 60e3, 100, 101, 99, 100)], 100, op, 1), null);
  assert.equal(edPath(bars.slice(0, 4), 100, op, 1), null, '3분까지만 받음');
  // 얇은 코인: 5분 안엔 체결 없고 그 뒤에만 봉 → 제자리
  assert.deepEqual(edPath([bar(t0 - 60e3, 100, 101, 99, 100), bar(t0 + 6 * 60e3, 100, 103, 97, 100)], 100, op, 1).d, [0, 0, 0]);
  // k분 칸: 봉 가운데가 k분 안이면 넣음 (01:00:50 체결 → 01:02 봉은 1분 칸 밖)
  const op2 = t0 + 50e3, b2 = [bar(t0, 100, 100, 100, 100), bar(t0 + 60e3, 100, 100, 99.8, 100), bar(t0 + 2 * 60e3, 100, 100, 95, 100), bar(t0 + 5 * 60e3, 100, 100, 100, 100)];
  assert.deepEqual(edPath(b2, 100, op2, 0).d, [-0.2, -5, -5]);
  assert.equal(edPath([], 100, op, 1), null);
  assert.equal(edPath(bars, 0, op, 1), null);
});

test('🩺 꼬리표: 길 · 시간대(한국 3시간) · 추격 · 호가 차이 · 점수', () => {
  assert.equal(edLane({ via: 'desk' }), 'desk');
  assert.equal(edLane({ via: 'desk', hot: 1 }), 'hunt');
  assert.equal(edLane({ via: 'meet', ch: 1 }), 'chase');
  assert.equal(edLane({ via: 'binance' }), 'binance');
  assert.equal(edLane({ via: 'upbit' }), 'upbit'); assert.equal(laneKo('upbit'), '📈 업비트 선행'); assert.notEqual(laneKo('upbit'), laneKo('binance'));
  assert.equal(edLane({ via: 'lead' }), 'lead');
  for (const v of ['remeet', 'instant', 'breakout', 'surge', 'manual']) assert.equal(edLane({ via: v }), 'meet', v); // 같은 칸 이름 = 같은 칸
  assert.equal(edLane({ via: 'wbreak' }), 'wait'); assert.equal(edLane({ via: 'codeLane' }), 'code'); assert.equal(edLane({ via: 'upListing' }), 'list');
  assert.equal(edLane({ via: 'zzz' }), 'meet');
  assert.equal(edLane({ via: 'desk', pid: 'p1' }, new Set(['p1'])), 'add');
  assert.equal(edHour(Date.parse('2026-12-27T01:10:00Z')), '09~12시'); // 한국 10시
  assert.equal(edHour(Date.parse('2026-12-26T15:10:00Z')), '00~03시');
  assert.equal(edChase({ sit: ['surge'] }), '추격 자리');
  assert.equal(edChase({ sit: [] }), '보통 자리');
  assert.equal(edSp(0.05), '0.1% 아래'); assert.equal(edSp(0.2), '0.1~0.25%'); assert.equal(edSp(0.3), '0.25% 넘음'); assert.equal(edSp(null), SP_NONE); assert.equal(edSp(undefined), '호가 기록 없음');
  assert.equal(edSc({ conf: 70 }), '65~79'); assert.equal(edSc({ conf: null }), '코드 매수');
});

const mkT = (i, o = {}) => ({ pid: 'p' + i, at: new Date(NOW - 3600e3 + i * 60e3).toISOString(), opened: new Date(NOW - 2 * 3600e3 + i * 60e3).toISOString(), market: 'KRW-C' + i, name: 'C' + i, entry: 100, pct: 0.5, mode: 'live', via: 'meet', holdMin: 30, why: 'target', stopPct0: 1, sit: [], conf: 70, thesis: '거래대금 몰림', ...o });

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
  assert.deepEqual(v.r.a.d, [0, -0.5, -0.5], '체결 10초 뒤 → 다음 봉 가운데는 1분 밖'); assert.equal(v.r.a.s, 0);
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

test('🩺 호가 차이: 일지엔 없음 → 산 직후 기록(spr) · 예전 거래는 🚧 문턱 기록 · 없으면 "호가 기록 없음"', () => {
  const ts = [mkT(1), mkT(2), mkT(3), mkT(4)], r = {};
  for (const t of ts) r[t.pid] = { t: Date.parse(t.opened), d: [0, -0.1, -0.2], u: [0.1, 0.2, 0.3], s: 0 };
  r.p1.spr = 0.05; r.p2.spr = 0.4;
  const o3 = Date.parse(ts[2].opened);
  const gl = [{ at: o3 - 60e3, m: 'KRW-C3', info: { spread: 0.18 } }, { at: o3 - 10 * 60e3, m: 'KRW-C4', info: { spread: 0.01 } }, { at: o3 - 30e3, m: 'KRW-ZZ', info: { spread: 0.01 } }];
  assert.equal(gateSp(gl, 'KRW-C3', o3), 0.18); assert.equal(gateSp(gl, 'KRW-C4', Date.parse(ts[3].opened)), null, '3분 밖');
  assert.equal(gateSp([{ at: o3 - 60e3, m: 'KRW-C3', why: ['호가 차이 넓음 (0.31%)'] }], 'KRW-C3', o3), 0.31, '예전 기록은 이유 문장에서');
  const s = edSum({ trades: ts, cfg: { mode: 'live' }, now: NOW, v: { r }, gl });
  const m = Object.fromEntries(s.groups.sp.map(g => [g.k, g.n]));
  assert.deepEqual(m, { '0.1% 아래': 1, '0.25% 넘음': 1, '0.1~0.25%': 1, [SP_NONE]: 1 });
  assert.equal(edIn(s).groups.sp.length, 4, '폰으로도 그대로');
  assert.ok(!JSON.stringify(s.groups.sp).includes('모름'));
});

test('🩺 길 칸: 같은 이름은 한 줄로 합쳐 셈 (5건 기준도 합친 수로)', () => {
  const ts = [], r = {};
  ['meet', 'remeet', 'instant', 'breakout', 'surge', 'manual'].forEach((v, i) => { const t = mkT(i, { via: v, pct: -1 }); ts.push(t); r[t.pid] = { t: 1, d: [-0.5, -0.6, -0.7], u: [0, 0, 0], s: 0 }; });
  ['binance', 'upbit'].forEach((v, i) => { const t = mkT(10 + i, { via: v }); ts.push(t); r[t.pid] = { t: 1, d: [0, 0, 0], u: [0, 0, 0], s: 0 }; });
  const s = edSum({ trades: ts, cfg: { mode: 'live' }, now: NOW, v: { r } });
  const names = s.groups.lane.map(g => laneKo(g.k));
  assert.equal(new Set(names).size, names.length, `이름 겹침 없음: ${names}`);
  assert.equal(s.groups.lane.find(g => g.k === 'meet').n, 6);
  assert.equal(s.worst.dim, 'lane'); assert.equal(s.worst.k, 'meet'); assert.equal(s.worst.n, 6);
  assert.ok(s.groups.lane.some(g => g.k === 'upbit') && s.groups.lane.some(g => g.k === 'binance'));
});

test('🩺 산 직후 호가: 새 보유(3분 안)만 호가 1번 · 한 번만 · 1분봉 기록과 합쳐짐', async () => {
  mem.clear();
  const now = Date.now(), calls = [];
  const eng = { st: { positions: [{ id: 'n1', market: 'KRW-N', entry: 100, openedAt: now - 20e3 }, { id: 'o1', market: 'KRW-O', entry: 100, openedAt: now - 10 * 60e3 }, { id: 'r1', market: 'KRW-R', entry: 100, openedAt: now - 5e3, recon: 1 }] },
    api: { orderbook: async ms => { calls.push(ms[0]); return [{ market: ms[0], orderbook_units: [{ ask_price: 100.2, bid_price: 100, ask_size: 1, bid_size: 1 }] }]; } } };
  assert.equal(await edSpr(eng, now), 1);
  assert.deepEqual(calls, ['KRW-N']);
  const sp = edLoad().r.n1.spr; assert.ok(sp > 0.15 && sp < 0.25, String(sp));
  assert.equal(await edSpr(eng, now + 1000), null, '같은 보유는 한 번만');
  assert.equal(edTodo({ positions: [{ ...eng.st.positions[0], openedAt: now - 10 * 60e3 }], trades: [], v: edLoad(), now, mode: 'live' }).length, 1, '호가만 있으면 아직 1분봉 할 일');
  assert.equal(await edSpr({ st: eng.st }, now), null, '호가 함수 없으면 안 함');
});
