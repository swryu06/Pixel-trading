// 🧱 v210 호가 벽 매매: 벽 찾기(20초 버팀 · 깜빡임 거르기) · ① 벽 아래 손절(그림자 → 증명) · ② 위 매도벽 막기 · ③ 받침 벽 빠짐 → 손절 올림
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const W = await import('../../app/js/wall.js');
const R = await import('../../app/js/realtime.js');
const { Broker } = await import('../../app/js/broker.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

// 값 10000 근처 호가 15줄 (10원 단위) · bw/aw: { 값: 양 } 로 벽 · bid0: 1호가 매수
function book({ bid0 = 10000, bw = {}, aw = {} } = {}) {
  return Array.from({ length: 15 }, (_, i) => {
    const bp = bid0 - 10 * i, ap = bid0 + 10 + 10 * i;
    return { bid_price: bp, ask_price: ap, bid_size: bw[bp] ?? 100, ask_size: aw[ap] ?? 100 };
  });
}
// t0 부터 1초마다 n번 넣기
function feed(m, n, t0, b) { let s; for (let i = 0; i <= n; i++) s = W.wallFeed(m, typeof b === 'function' ? b(i) : b, t0 + i * 1000); return s; }

test('🧱 벽 찾기: 가운데값 ×5 · 200만 원↑ · 0.6% 안만', () => {
  const x = W.wallScan(book({ bw: { 9970: 1000, 9900: 5000 }, aw: { 10030: 1000 } }));
  assert.deepEqual(x.bids.map(w => w.p), [9970], '0.6% 밖(9900)은 안 봄');
  assert.deepEqual(x.asks.map(w => w.p), [10030]);
  assert.equal(W.wallScan(book({ bw: { 9970: 150 } })).bids.length, 0, '가운데값 ×5 안 됨');
  assert.equal(W.wallScan(book({ bw: { 9970: 1000 } }), { minKRW: 2e7 }).bids.length, 0, '금액 문턱');
  assert.equal(W.wallScan([]), null);
  assert.equal(W.tickOf(10000), 10); assert.equal(W.tickOf(1500), 1);
});

test('🧱 20초 버텨야 믿음 · 깜빡이면 안 믿음 · 빠짐/먹힘 구분', () => {
  W.wallClear();
  const t0 = 1e12;
  feed('KRW-A', 10, t0, book({ bw: { 9970: 1000 } }));
  assert.equal(W.wallsNow('KRW-A', t0 + 10e3).bid.length, 0, '10초는 아직');
  feed('KRW-A', 11, t0 + 11e3, book({ bw: { 9970: 1000 } }));
  assert.deepEqual(W.wallsNow('KRW-A', t0 + 22e3).bid.map(w => w.p), [9970], '20초 넘게 → 버티는 벽');
  assert.equal(W.wallsNow('KRW-A', t0 + 40e3).fresh, false, '호가가 낡으면 아무것도 안 믿음');
  // 빠짐 (가격은 그대로)
  feed('KRW-A', 5, t0 + 23e3, book());
  assert.ok(W.wallPulled('KRW-A', 9970, t0), '체결 없이 사라짐 = 빠짐');
  // 먹힘 (가격이 벽까지 내려옴)
  W.wallClear();
  feed('KRW-B', 22, t0, book({ bw: { 9970: 1000 } }));
  feed('KRW-B', 5, t0 + 23e3, book({ bid0: 9970 }));
  assert.equal(W.wallPulled('KRW-B', 9970, t0), false, '먹힌 건 빠짐 아님');
  // 깜빡임: 1분 안에 생겼다 사라짐 2번 → 그 뒤 25초 버텨도 안 믿음
  W.wallClear();
  let t = t0;
  for (let k = 0; k < 2; k++) { feed('KRW-C', 3, t, book({ bw: { 9970: 1000 } })); t += 4e3; feed('KRW-C', 5, t, book()); t += 6e3; }
  feed('KRW-C', 25, t, book({ bw: { 9970: 1000 } }));
  assert.equal(W.wallsNow('KRW-C', t + 25e3).bid.length, 0, '깜빡이는 벽은 안 믿음');
  // 1초에 한 번만 셈
  const s = W.wallFeed('KRW-C', book(), t + 25e3 + 100);
  assert.equal(s.at, t + 25e3, '1초 안 메시지는 안 셈');
});

test('🧱 ① 벽 아래 손절: 좁을 때만 · 최소 폭 · 크기 ×1.5까지 · ② 위 매도벽 막기', () => {
  W.wallClear();
  const t0 = 2e12;
  feed('KRW-A', 22, t0, book({ bw: { 9970: 1000 } }));
  const N = W.wallsNow('KRW-A', t0 + 22e3);
  const d = W.wallEntry(N, 10010, { stopPct: 1.2, targetPct: 2 }, { sp: 0.1, rt: 0.2 });
  assert.equal(d.block, ''); assert.equal(d.w, 9970);
  assert.ok(d.tight && d.tight.s < 9970 && d.tight.s >= 9970 - 13, `벽 − max(0.1%, 1호가, 0.15 ATR): ${d.tight?.s}`);
  assert.ok(d.tight.ds < 1.2 && d.tight.ds >= 0.3); assert.equal(d.tight.x, 1.5, '×1.5 상한');
  assert.equal(W.wallEntry(N, 10010, { stopPct: 0.4, targetPct: 2 }, { sp: 0.1, rt: 0.2 }).tight, null, '계획보다 넓으면 안 씀 (넓히지 않음)');
  assert.equal(W.wallEntry(N, 10010, { stopPct: 1.2 }, { sp: 0.4, rt: 0.2 }).tight, null, '호가 차이 ×2 보다 좁으면 안 씀');
  // ② 위 매도벽
  W.wallClear();
  feed('KRW-B', 22, t0, book({ aw: { 10030: 1000 } }));
  const b = W.wallEntry(W.wallsNow('KRW-B', t0 + 22e3), 10010, { stopPct: 1.2, targetPct: 2 });
  assert.match(b.block, /🧱 위 매도벽/);
  W.wallClear();
  feed('KRW-C', 22, t0, book({ aw: { 10060: 1000 } }));
  const C = W.wallsNow('KRW-C', t0 + 22e3);
  assert.match(W.wallEntry(C, 10010, { stopPct: 1.2, targetPct: 2 }).block, /보상÷위험/, '+0.5% 벽 · 손절 1.2% → 0.42 < 1.2');
  assert.equal(W.wallEntry(C, 10010, { stopPct: 1.2, targetPct: 0.4 }).block, '', '목표가 벽 아래면 안 막음');
  assert.equal(W.wallEntry({ fresh: false, bid: [], ask: [] }, 10010, { stopPct: 1 }).block, '', '호가를 모르면 예전대로');
});

test('🧱 증명: 30줄↑ · 평균 ≥ 0 · t ≥ 1.5 · 운 거르기', () => {
  const g = W.wlGrade({ s: 99, ds: 0.6, x: 1.5, lo: 98.9 }, 0.8, 0.2);
  assert.deepEqual(g, { hit: 1, would: -1.2, diff: -2 }, '벽 손절에 닿았으면 −(폭 + 비용) × 크기');
  assert.deepEqual(W.wlGrade({ s: 99, ds: 0.6, x: 1.5, lo: 99.5 }, 0.8, 0.2), { hit: 0, would: 1.2, diff: 0.4 });
  const rows = n => Array.from({ length: n }, (_, i) => ({ t: 1e12 + i * 7200e3, diff: 0.3 + 0.2 * Math.sin(i * 1.7) }));
  assert.equal(W.wlProof({ rows: rows(20) }, 0, { fresh: true }).ok, false, '줄 모자람');
  assert.equal(W.wlProof({ rows: rows(60) }, 0, { fresh: true }).ok, true);
  assert.equal(W.wlProof({ rows: rows(60).map(r => ({ ...r, diff: -r.diff })) }, 0, { fresh: true }).ok, false, '손해면 그림자');
  assert.equal(W.wlProof({ rows: rows(60).map(r => ({ ...r, live: 1 })) }, 0, { fresh: true }).ok, false, '실전 줄은 증명에 안 씀');
  assert.match(W.wallBoardText({ rows: [], blk: 2, pull: 1 }), /🧱 호가 벽: 위 매도벽으로 안 산 2번 · 받침 벽 빠져 손절 올림 1번 · 벽 아래 손절 그림자/);
});

const ctx = (o = {}) => ({ cfg: { mode: 'dry', capitalKRW: 1e6, maxPositionPct: 30, feePct: 0.04, slippagePct: 0.06 }, st: { positions: [], cash: 1e6 }, equity: () => 1e6, broker: { cashKRW: async () => 1e6 }, ui: { say: (a, t) => (o.said || []).push(t) }, ...o });

test('🧱 매수 관문: 그림자면 크기 그대로 · 증명되면 크기 ↑(한도 안) + 사자마자 손절을 벽 아래로 · 막기는 바로', async () => {
  W.wallClear(); mem.clear();
  const now = Date.now(), m = 'KRW-A';
  feed(m, 22, now - 22e3, book({ bw: { 9970: 1000 } }));
  const c = ctx(); Object.assign(c, W.methods);
  assert.equal(await c.wallGate(m, 100000, 10010, { stopPct: 1.2, targetPct: 2 }, now), '', '그림자: 크기 그대로');
  assert.equal(c.wlPend[m].live, 0); assert.ok(c.wlPend[m].s > 0);
  const p = { id: 'x', market: m, name: 'A', entry: 10010, stop: 10010 * 0.988, initStop: 10010 * 0.988, openedAt: now + 50, mode: 'dry' };
  c.wallHold(p, 10010, now + 100);
  assert.ok(p.wl?.s > 0 && p.wl.live === 0); assert.equal(p.stop, 10010 * 0.988, '그림자면 손절 그대로');
  // 증명됨
  c.wallLive = () => true; c.wlPend = {};
  const r = await c.wallGate(m, 100000, 10010, { stopPct: 1.2, targetPct: 2 }, now);
  assert.deepEqual(r, { krw: 150000 }, '×1.5');
  c.st.positions = [{ market: 'KRW-Z', cost: 0 }];
  c.cfg.maxPositionPct = 12; c.wlPend = {};
  assert.deepEqual(await c.wallGate(m, 100000, 10010, { stopPct: 1.2, targetPct: 2 }, now), { krw: 120000 }, '한 코인 한도 안');
  c.broker.cashKRW = async () => 50000; c.wlPend = {};
  assert.equal(await c.wallGate(m, 100000, 10010, { stopPct: 1.2, targetPct: 2 }, now), '', '현금 모자라면 안 키움');
  const q = { id: 'y', market: m, name: 'A', entry: 10010, stop: 10010 * 0.988, initStop: 10010 * 0.988, openedAt: now + 50, mode: 'dry' };
  c.wallHold(q, 10010, now + 100);
  assert.ok(q.stop > 9950 && q.stop < 9970, `손절이 벽 아래로 좁혀짐 ${q.stop}`); assert.equal(q.stopHi, q.stop, '올리기만');
  // 위 매도벽: 바로 막음 (증명 없이)
  W.wallClear();
  feed('KRW-B', 22, now - 22e3, book({ aw: { 10030: 1000 } }));
  const said = []; const c2 = ctx({ said }); Object.assign(c2, W.methods);
  assert.match(await c2.wallGate('KRW-B', 100000, 10010, { stopPct: 1.2, targetPct: 2 }, now), /🧱 위 매도벽/);
  assert.equal(W.wlLoad().blk, 1);
  c2.cfg.wallTrade = 'off'; assert.equal(await c2.wallGate('KRW-B', 100000, 10010, { stopPct: 1.2 }, now), '', '⚙ 끄면 예전대로');
});

test('🧱 ③ 받침 벽 빠짐 → 손절선 올림 (올리기만 · 먹힘이면 안 함) · 채점', () => {
  W.wallClear(); mem.clear();
  const t0 = Date.now() - 60e3, m = 'KRW-A';
  feed(m, 22, t0, book({ bw: { 9970: 1000 } }));
  const said = [], c = ctx({ said }); Object.assign(c, W.methods);
  const p = { id: 'p', market: m, name: 'A', entry: 9990, stop: 9890, initStop: 9890, openedAt: t0, mode: 'dry' };
  assert.equal(c.wallHold(p, 10000, t0 + 22e3), ''); assert.equal(p.wl.w, 9970, '받치는 벽을 붙임');
  feed(m, 5, t0 + 23e3, book());
  assert.equal(c.wallHold(p, 10010, t0 + 28e3), '', '벽 +0.3% 밖이면 안 함'); assert.equal(c.wallHold(p, 9995, t0 + 29e3), 'pull');
  assert.ok(p.stop > 9890 && p.stop < 9970); assert.match(said.join(), /🧱 받침 벽 빠짐/);
  const s1 = p.stop; assert.equal(c.wallHold(p, 9995, t0 + 30e3), '', '한 번만'); assert.equal(p.stop, s1);
  // 이미 손절이 더 높으면 안 내림
  W.wallClear(); feed(m, 22, t0, book({ bw: { 9970: 1000 } }));
  const q = { id: 'q', market: m, name: 'A', entry: 9990, stop: 9985, initStop: 9890, openedAt: t0, mode: 'dry' };
  c.wallHold(q, 10000, t0 + 22e3); feed(m, 5, t0 + 23e3, book()); assert.equal(c.wallHold(q, 9995, t0 + 29e3), 'seen');
  assert.equal(q.stop, 9985, '안 내림');
  // 직접 주문 보유는 안 건드림
  assert.equal(c.wallHold({ ...q, mode: 'hand', wl: undefined }, 10000, t0 + 29e3), '');
  // 채점 → 기록
  const z = { market: m, wl: { s: 9960, ds: 0.5, d0: 1, x: 1.4, live: 0, lo: 9950 } };
  assert.deepEqual(c.wallClose(z, { pct: -1.1 }), { hit: 1, would: -0.98, diff: 0.12 });
  assert.equal(W.wlLoad().rows.length, 1);
});

test('🧱 엔진 연결 · 호가 구독 10개 · 브로커 크기 · 서비스 워커', async () => {
  const codes = Array.from({ length: 20 }, (_, i) => `KRW-C${i}`);
  const sm = JSON.parse(R.subMsg(codes, { ticket: 't', book: true }));
  assert.equal(sm[1].codes.length, 20); assert.equal(sm[2].codes.length, 10, '호가는 앞 10개만');
  // 브로커: 관문이 { krw } 를 주면 그만큼 (가상)
  const b = new Broker({ mode: 'dry', feePct: 0, slippagePct: 0, capitalKRW: 1e6 }, {});
  let seen = null; b.preBuy = async (m, krw, px, plan) => { seen = plan; return { krw: 150000 }; };
  const st = { cash: 1e6, positions: [] };
  const f = await b.buy(st, 'KRW-A', 100000, 1000, { stopPct: 1.2, targetPct: 2 });
  assert.equal(f.cost, 150000); assert.equal(st.cash, 850000); assert.equal(seen.stopPct, 1.2, '계획 손절·목표를 관문에 넘김');
  const eng = read('app/js/engine.js');
  assert.match(eng, /this\.wallHold\?\.\(pos, px\)/); assert.match(eng, /this\.wallHold\?\.\(pos, px, nowMs\)/); assert.match(eng, /this\.wallClose\?\.\(pos, trade\)/);
  assert.match(read('app/js/book.js'), /this\.wallSee\?\.\(b\)/);
  const sw = read('app/sw.js'); assert.match(sw, /^const V = 'pt-v210';$/m); assert.ok(sw.includes("'js/wall.js'"));
  assert.match(read('app/README.md'), /## 🧱 v210 호가 벽 매매/);
  // 엔진: 증명된 대기값이 있으면 빠른 감시가 사자마자 손절을 벽 아래로
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  e.st.positions = [];
  const pos = { id: 'e1', market: 'KRW-Q', name: 'Q', qty: 10, entry: 10000, cost: 1e5, stop: 9880, initStop: 9880, target: 10200, openedAt: Date.now(), mode: 'dry' };
  e.st.positions.push(pos);
  e.wlPend = { 'KRW-Q': { at: Date.now() - 1000, w: 9970, s: 9955, ds: 0.45, d0: 1.2, x: 1.5, live: 1, krw0: 1e5 } };
  await e.fastCheck(pos, 10000);
  assert.equal(pos.stop, 9955); assert.equal(pos.wl.live, 1);
});
