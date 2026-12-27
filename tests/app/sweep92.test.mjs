// 🧯 v228.92 오늘 바뀐 것 버그 점검 (관망 성적표 · 저항 완화 · 매수 직후 진단 · 서버 → 폰 칸)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const H = await import('../../app/js/holdbook.js');
const R = await import('../../app/js/rsoft.js');
const CF = await import('../../app/js/chartfeat.js');
const ED_ = await import('../../app/js/entrydip.js');
const TP = await import('../../app/js/tape.js');
const UG = await import('../../app/js/upgate.js');
const C = await import('../../app/js/crewnow.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const MIN = 60e3;
const T0 = Date.parse('2026-12-20T03:00:00Z');
const cfg = (o = {}) => ({ ...S.DEFAULT_SETTINGS, feePct: 0.04, slippagePct: 0.05, mode: 'dry', ...o });
const reset = () => { mem.clear(); R.rsMemoReset(); H.hbSlimReset(); H.hbSayDrain(); };
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const c5 = (from, n, px = 1000) => Array.from({ length: n }, (_, i) => ({ candle_date_time_kst: kst(from + i * 5 * MIN), opening_price: px, high_price: px * 1.001, low_price: px * 0.999, trade_price: px }));

// ① 채점 중 회의가 붙인 lv 를 채점 저장이 덮지 않음
test('🔭 채점 저장: 기다리는 동안 회의가 매수 줄에 붙인 lv 는 남김', async () => {
  reset();
  const old = { m: 'KRW-OLD', at: T0, px: 1000, rt: 0.18, k: 'ace', c: ['resistance'] };
  const buy = { m: 'KRW-BUY', at: T0 + 80 * MIN, px: 1000, rt: 0.18, k: 'buy', c: [] };
  S.save(H.HB.key, { v: 1, rows: [old, buy] });
  const now = T0 + 90 * MIN;
  const api = { async candles(m) { const s = H.hbRows(); S.save(H.HB.key, { v: 1, rows: s.map(r => (r.m === 'KRW-BUY' ? { ...r, lv: 1 } : r)) }); return c5(T0, 14); } };
  assert.ok(await H.hbGrade(api, cfg(), now, { trades: [], positions: [] }) >= 1);
  const rows = H.hbRows();
  assert.ok(rows.find(r => r.m === 'KRW-OLD').g, '채점됨');
  assert.equal(rows.find(r => r.m === 'KRW-BUY').lv, 1, 'lv 남음');
});

// ② 지금 가격이 닫힌 봉 위 줄들을 넘어도 그 위 줄을 봄
test('📊 srOf ru: 종가 아래 줄이 많아도 종가 위 가까운 줄 5개는 다 남김', () => {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let hit = 0;
  for (let k = 0; k < 300; k++) {
    const cs = []; let p = 100;
    for (let i = 0; i < 80; i++) { const o = p; p = Math.max(50, p + (rnd() - 0.5) * 3); cs.push({ open: o, high: Math.max(o, p) + rnd(), low: Math.min(o, p) - rnd(), close: p }); }
    const s = CF.srOf(cs); if (!s) continue;
    const atr = CF.atrAbs(cs), px = cs.at(-1).close, P = CF.pivots(cs), L = CF.levelsN([...P.hi, ...P.lo], CF.CF.cl * atr);
    const above = L.filter(x => x.v > px).sort((a, b) => a.v - b.v).slice(0, 5).map(x => +x.v.toPrecision(8));
    const oldRu = L.filter(x => x.v > px - 2 * atr).sort((a, b) => a.v - b.v).slice(0, 5).map(x => +x.v.toPrecision(8));
    for (const v of above) assert.ok(s.ru.some(x => x[0] === v), `위 줄 ${v} 빠짐`);
    assert.ok(s.ru.every((x, i) => !i || x[0] >= s.ru[i - 1][0]));
    if (above.some(v => !oldRu.includes(v))) hit++;
  }
  assert.ok(hit > 0, '예전 식이면 위 줄을 놓치는 경우가 있음 (테스트가 그 경우를 지남)');
  // 줄을 다 넘은 가격 → 다음 위 줄이 단단하고 가까우면 막음
  const J = R.rsJudge({ ticker: { price: 101.6 }, sim: { targetPct: 1 }, tape: { askCov: 2 }, cf: { rk: 1, ru: [[99, 2], [99.6, 2], [100.2, 2], [100.8, 2], [101.4, 2], [101.9, 3]] } }, cfg());
  assert.equal(J.block, true); assert.equal(J.rp, 0.3);
});

// ③ 포기한 1분봉은 대기로 안 셈
test('🩺 대기 수: 3번 실패해 포기한 거래는 대기로 안 셈', () => {
  const NOW = Date.parse('2026-12-27T03:00:00Z');
  const mk = i => ({ pid: 'q' + i, at: new Date(NOW - 3600e3).toISOString(), opened: new Date(NOW - 2 * 3600e3).toISOString(), market: 'KRW-Q' + i, entry: 100, pct: 0.3, mode: 'live' });
  const s = ED_.edSum({ trades: [mk(1), mk(2), mk(3)], cfg: { mode: 'live' }, now: NOW, v: { r: { q1: { t: 1, x: ED_.ED.tries }, q2: { t: 1, x: 1 } } } });
  assert.equal(s.pend, 2, '포기(q1) 빼고 q2 · q3');
});

// ④⑥ 매도벽: 체결·호가 못 읽음 · 0.5% 밖 · 한계까지 못 봄 → 약한 저항으로 안 봄
test('🧱 rsJudge 매도벽: 호가 없음·한계까지 못 봄 = 모름 · 0.5% 밖 큰 매도벽도 막음', () => {
  const c = cfg(), p = tape => ({ ticker: { price: 1000 }, sim: { targetPct: 1.2 }, book: { imbalance: -0.6 }, cf: { rk: 1, rp: 2.5, rn: 3 }, tape });
  assert.equal(R.rsJudge(p(null), c).weak, false, '체결·호가 없음 → 예전 규칙');
  assert.equal(R.rsJudge(p({ askWall: null }), c).weak, false, '0.5% 까지만 봄 (한계 1.2%) → 모름');
  assert.equal(R.rsJudge(p({ askWall: null, askCov: 0.9, askFar: null }), c).weak, false, '0.9% 까지만 봄 → 모름');
  assert.equal(R.rsJudge(p({ askWall: null, askCov: 2, askFar: null }), c).weak, true, '2% 까지 벽 없음 → 약함');
  const Jf = R.rsJudge(p({ askWall: null, askCov: 2, askFar: { distPct: 0.8 } }), c);
  assert.equal(Jf.block, true); assert.equal(Jf.weak, false); assert.equal(Jf.wall, 0.8);
  // tapeOf: 0.5% 밖 벽 · 본 호가 끝
  const u = []; for (let i = 0; i < 15; i++) u.push({ ask_price: 100.05 + i * 0.1, bid_price: 99.95 - i * 0.1, ask_size: i === 7 ? 40 : 1, bid_size: 1 });
  const t = TP.tapeOf([], { orderbook_units: u }, Date.now());
  assert.equal(t.askWall, null);
  assert.ok(t.askFar && Math.abs(t.askFar.distPct - 0.75) < 0.02, JSON.stringify(t.askFar));
  assert.ok(t.askCov > 1.4 && t.askCov < 1.5, String(t.askCov));
});

// ⑤ 꺼짐을 빈 칸 말고 값으로 보냄
test('☁️ 서버 → 폰: 민재 승격 0 · 다인 그림자 null · 관망 성적표 null (빈 칸이면 폰이 옛 값을 계속 씀)', () => {
  reset();
  assert.equal(C.tpSlim(), 0);
  assert.equal(C.dhSlim(Date.now(), {}), null);
  assert.deepEqual(JSON.parse(JSON.stringify({ tp: C.tpSlim(), dh: C.dhSlim(Date.now(), {}) })), { tp: 0, dh: null });
  const V = { tp: 1, dh: { p: 'promoted' } }; Object.assign(V, JSON.parse(JSON.stringify({ tp: C.tpSlim(), dh: C.dhSlim(Date.now(), {}) })));
  assert.equal(C.crewState(V).tp, false); assert.ok(!C.crewState(V).dh?.p);
  const src = read('app/js/srvhost.js');
  assert.match(src, /hb: \(\(\) => \{ try \{ return hbSlim\(cfg, now, \{ trades \}\) \|\| null; \} catch \{ return null; \} \}\)\(\)/);
  assert.match(src, /dh: \(\(\) => \{ try \{ return dhSlim\(now\); \} catch \{ return null; \} \}\)\(\)/);
});

// ⑦⑫ nr 30초 묶음
test('🔓 nr: 30초 묶음 (250ms 마다 문턱 기록을 다시 읽지 않음)', () => {
  reset(); UG.nrOutReset();
  const a = UG.nrOut(0.18, T0);
  S.save('upGate', Array.from({ length: 20 }, (_, i) => ({ kind: 'binance', ret: 1, ok: true, info: { noise: 99 }, at: T0 + i })));
  assert.equal(UG.nrOut(0.18, T0 + 10e3), a, '30초 안 = 같은 값');
  const b = UG.nrOut(0.18, T0 + 31e3);
  assert.notEqual(b, a); assert.equal(b.n, 20);
  assert.match(read('app/js/srvhost.js'), /nr: \(\(\) => \{ try \{ return nrOut\(/);
});

// ⑩ hbSlim 은 받은 일지를 씀
test('🔭 hbSlim: stSlice 가 읽은 일지(trades)를 씀 (일지를 다시 안 읽음)', () => {
  reset();
  const now = T0 + 3600e3;
  const trades = [{ market: 'KRW-A', mode: 'dry', pct: 0.7, at: new Date(T0).toISOString() }, { market: 'KRW-B', mode: 'dry', pct: -0.1, at: new Date(T0).toISOString() }];
  const s = H.hbSlim(cfg(), now, { trades, force: true });
  assert.equal(s.bn, 2);
});

// ⑪ 관망·대기 계획 줄을 실전 완화 중에 샀으면 lv
test('🧱 되돌림: 약한 저항 후보를 실전 완화 중 (대기 계획 등으로) 샀으면 lv · 끔이면 아님', async () => {
  for (const [mode, want] of [['on', 1], ['off', undefined]]) {
    reset();
    S.save(H.HB.key, { v: 1, rows: [{ m: 'KRW-W', at: T0, px: 1000, rt: 0.18, k: 'ace', c: ['sell_pressure'], rj: [2.5, 1, 1.2, 1] }] });
    const trades = [{ market: 'KRW-W', opened: new Date(T0 + 10 * MIN).toISOString(), pct: -0.4 }];
    await H.hbGrade({ async candles() { return []; } }, cfg({ resistSoft: mode }), T0 + 20 * MIN, { trades, positions: [] });
    const r = H.hbRows()[0];
    assert.equal(r.b, 1); assert.equal(r.lv, want, mode);
  }
});

// ⑬ 첫 체결 값으로 잼
test('🩺 산 값: 첫 체결 값(e0) 기준 · 평균이 섞였는데 e0 없으면 받지 않고 끝냄 (대기 아님)', async () => {
  mem.clear();
  const now = Date.now();
  const eng = { st: { positions: [{ id: 'a1', market: 'KRW-A', entry: 100, openedAt: now - 20e3 }] }, api: { orderbook: async () => [] } };
  await ED_.edSpr(eng, now);
  assert.equal(ED_.edLoad().r.a1.e0, 100, '호가를 못 받아도 첫 체결 값은 기록');
  const v = ED_.edLoad(), later = now + 10 * MIN;
  const pos = [{ id: 'a1', market: 'KRW-A', entry: 99.5, splitDone: true, openedAt: now - 20e3 }, { id: 'b1', market: 'KRW-B', entry: 99.5, splitDone: true, openedAt: now - 20e3 }, { id: 'c1', market: 'KRW-C', entry: 99, openedAt: now - 20e3 }];
  const td = ED_.edTodo({ positions: pos, trades: [], v, now: later, mode: 'live' });
  assert.equal(td.find(x => x.key === 'a1').e, 100, 'e0 씀');
  assert.equal(td.find(x => x.key === 'b1').skip, 1, '섞인 평균 · e0 없음');
  assert.equal(td.find(x => x.key === 'c1').e, 99);
  assert.equal(ED_.edTodo({ positions: [pos[2]], trades: [], v, now: later, mode: 'live', adds: new Set(['c1']) })[0].skip, 1, '유진 추가 매수');
  const calls = [];
  const e2 = { cfg: { mode: 'live' }, st: { positions: [pos[1]] }, api: { candles: async m => { calls.push(m); return []; } } };
  assert.equal(await ED_.edTick(e2, later), 1);
  assert.deepEqual(calls, [], '받지 않음');
  assert.equal(ED_.edLoad().r.b1.x, ED_.ED.tries);
  assert.equal(ED_.edTodo({ positions: [pos[1]], trades: [], v: ED_.edLoad(), now: later + MIN, mode: 'live' }).length, 0);
});
