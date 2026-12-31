// 📉⚖ v228.195 승우 매수 금액 조절 · 지훈 파는 방법 고르기
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage ??= { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/dynsize.js');
const X = await import('../../app/js/exitev.js');
const F = await import('../../app/js/sellfix.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-29T10:00:00Z'), M = 60e3;
const T = (pnl, ago, o = {}) => ({ at: new Date(NOW - ago * M).toISOString(), market: `KRW-A${ago}`, pid: `p${ago}`, mode: 'live', pnl, pct: pnl / 100, ...o });
const flat = r => Array.from({ length: 50 }, (_, i) => [NOW - (50 - i) * M, i === 20 ? 100 * (1 + r / 100) : 100]);
const L = { mode: 'live', capitalKRW: 1e6, dailyLossPct: 3 };

test('📉 배수: 줄이기만 (1 넘지 않음 · 0.25 밑으로 안 감) · 자료 없으면 ×1', () => {
  assert.equal(D.dzCalc({ cfg: L }, NOW).mul, 1);
  assert.equal(D.dzCalc({ cfg: L, trades: Array.from({ length: 20 }, (_, i) => T(500, i + 1)), dayPnl: 9e4, dayLimit: 3e4, btcHist: flat(0.1) }, NOW).mul, 1, '연승·수익이어도 안 키움');
  const s = n => D.dzCalc({ cfg: L, trades: Array.from({ length: n }, (_, i) => T(-500, 10 * i + 10)) }, NOW).mul;
  assert.deepEqual([1, 2, 3, 4].map(s), [1, 0.75, 0.6, 0.45]);
  assert.equal(D.dzCalc({ cfg: L, trades: [T(500, 5), ...Array.from({ length: 4 }, (_, i) => T(-500, 10 * i + 20))] }, NOW).mul, 1, '한 번 벌면 연속 손실 끝');
  assert.equal(D.dzDay(-3000, 30000).k, 1); assert.ok(Math.abs(D.dzDay(-24000, 30000).k - 0.4) < 1e-9);
  assert.equal(D.dzVol(flat(0.5), NOW).k, 1); assert.equal(D.dzVol(flat(3), NOW).k, 0.5); assert.equal(D.dzVol([[NOW - 5 * M, 1], [NOW, 9]], NOW).k, 1, '30분 자료가 없으면 모름');
  assert.equal(D.dzCalc({ cfg: L, trades: Array.from({ length: 12 }, (_, i) => T(-500, 10 * i + 10)), dayPnl: -29000, dayLimit: 3e4, btcHist: flat(5) }, NOW).mul, 0.25);
  assert.equal(D.dzCalc({ cfg: L, trades: [T(-5, 10, { mode: 'dry' }), T(-5, 20, { mode: 'dry' }), T(-5, 30, { gone: 1 })] }, NOW).mul, 1, '가상·수동 정리는 안 셈');
});
test('📉 금액 바닥 6,000원', () => {
  assert.equal(D.dzKrw(15000, 0.25), 6000); assert.equal(D.dzKrw(50000, 0.25), 12500); assert.equal(D.dzKrw(5500, 0.25), 5500); assert.equal(D.dzKrw(15000, 1), 15000);
  assert.ok(!Number.isFinite(D.dzKrw(undefined, 0.5)));
});
test('📉 엔진 고리: 실전만 · 사다리 다음 · 앞 고리가 던지면 그대로 던짐 · 관문이 다시 못 키움', () => {
  S.save(D.DZ.key, null); const said = [];
  const now = Date.now(), tr = [1, 2, 3].map(i => ({ ...T(-500, i), at: new Date(now - i * 10 * M).toISOString() }));
  const e = { cfg: { ...L }, st: { day: { realized: 0, startEquity: 1e6 }, positions: [] }, ui: { say: (a, t) => said.push(t) }, brdKrw: (m, k, p) => { if (m === 'X') throw new Error('금지'); p.ldCap = 15000; return Math.min(k, 15000); } };
  assert.ok(D.dzInstall(e, { trades: () => tr })); assert.ok(!D.dzInstall(e));
  const p = { name: '블레스' };
  assert.equal(e.brdKrw('KRW-B', 40000, p), 9000); assert.equal(p.ldCap, 9000);
  assert.match(said[0], /15,000원 → 9,000원으로 줄여 삽니다 \(3번 연속 손실\)/);
  assert.throws(() => e.brdKrw('X', 1, {}), /금지/);
  const t = { pct: -2 }; e.wallClose({ market: 'KRW-B', openedAt: Date.now() }, t);
  assert.equal(t.dz, 0.6); assert.equal(D.dzSaved(), 120);
  e.cfg.mode = 'dry'; assert.equal(e.brdKrw('KRW-B', 40000, {}), 15000);
  e.cfg.mode = 'live'; e.cfg.dynSize = 'off'; assert.equal(e.brdKrw('KRW-B', 40000, {}), 15000);
});

const bar = (i, o, h, l, c) => ({ t: NOW + i * M, o, h, l, c });
const O = { px: 1010, at: NOW, e: 1000, st: 995, be: 1001.8, tr: 1, y: 0, lim: 30 };
test('⚖ 1분봉 굴리기: 오르면 ③·② 이득 · 떨어지면 본전 손절 · 모자란 봉은 버림', () => {
  const up = X.xeWalk(Array.from({ length: 31 }, (_, i) => bar(i, 1010 + i, 1011 + i, 1009 + i, 1011 + i)), O);
  assert.equal(up.a, 0); assert.ok(Math.abs(up.c - (1015 / 1010 - 1) * 100) < 1e-3); assert.ok(up.b > up.c);
  const dn = X.xeWalk(Array.from({ length: 31 }, () => bar(0, 1010, 1010, 990, 990)).map((b, i) => ({ ...b, t: NOW + i * M })), O);
  const s = (1001.8 * 0.9995 / 1010 - 1) * 100; assert.ok(Math.abs(dn.c - s) < 1e-3); assert.ok(Math.abs(dn.b - s / 2) < 1e-3);
  assert.equal(X.xeWalk([bar(0, 1010, 1011, 1009, 1010)], O), null); assert.equal(X.xeWalk([], O), null);
  assert.equal(X.xeWalk(Array.from({ length: 31 }, (_, i) => bar(i, 1010 + i, 1011 + i, 1009 + i, 1011 + i)), { ...O, half: 0 }).b, 0);
});
const rows = (n, f) => Array.from({ length: n }, (_, i) => ({ at: Date.now() - (n - i) * M, k: 't', a: 0, ...f(i) }));
const goodB = n => rows(n, i => ({ b: 0.3 + (i % 3) * 0.1, c: -0.1, z: -0.1 + (i % 2) * 0.05 }));
test('⚖ 고르기: 20번 전엔 안 고름 · 지금 방식보다 확실히 나을 때만 · 실전 줄은 비교에서 뺌', () => {
  assert.equal(X.xePick(goodB(19), 't').pick, null); assert.equal(X.xePick(goodB(20), 't').pick, 'b'); assert.equal(X.xePick(goodB(20), 'p').pick, null);
  assert.equal(X.xePick(rows(30, i => ({ b: 0.1, c: 0, z: i % 2 ? 1 : -0.8 })), 't').pick, null, '들쭉날쭉이면 그대로');
  assert.equal(X.xePick(goodB(20).map(r => ({ ...r, lv: 'b' })), 't').n, 0);
  const v = { rows: rows(15, () => ({ lv: 'b', b: 0, c: 0, z: -0.2 })), off: 0, offAt: 0 };
  assert.equal(X.xeRevert(v), -3); assert.ok(v.off > Date.now()); assert.equal(X.xeRevert(v), null);
});
test('⚖ 지난 회의 기록 가져오기: 목표가 회의만 · 유진·자리 거래 뺌', () => {
  const at = new Date(NOW - 60 * M).toISOString(), tr = { pid: 'a', entry: 1000, exit: 1005, stopPct0: 0.6, opened: new Date(NOW - 70 * M).toISOString(), why: 'meethalf' };
  const m = { at, sig: 'target', pid: 'a', px: 1010, act: 'half', market: 'KRW-A' };
  const r = X.xeBackfill([m, { ...m, sig: 'soft' }, { ...m, pid: 'd' }, { ...m, pid: 'zz' }], [tr, { ...tr, pid: 'd', via: 'desk' }], {}, NOW);
  assert.equal(r.length, 1); assert.equal(r[0].lim, 50); assert.ok(Math.abs(r[0].z - (1005 / 1010 - 1) * 50) < 1e-3);
});

function engine(px, seed) {
  S.save(X.XE.key, { rows: seed || [], bf: 1 });
  const said = []; const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(t) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', sellMeet: false, profitLock: 'off', exitEv: 'auto', partialTakePct: 50 });
  e.st.cash = 1e6; e.st.waits = []; e.prices = { 'KRW-B': px };
  e.api = { ticker: async () => [], candles: async () => [], orderbook: async () => [], warnings: async () => [] };
  const sold = []; e.broker = { sell: async (st, p, pr, why) => { sold.push([p.qty, pr, why]); return { proceeds: p.qty * pr, avg: pr, fee: 0, qty: p.qty }; } };
  F.sfInstall(e); e.tick = async () => {}; X.xeInstall(e);
  const pos = o => { const p = { id: 'b' + Math.random(), market: 'KRW-B', name: '비', via: 'meet', mode: 'dry', scalp: true, entry: 1000, stop: 994, initStop: 994, target: 1009, openedAt: Date.now() - 5 * M, qty: 50, cost: 50000, ...o }; e.st.positions = [p]; return p; };
  return { e, said, sold, pos };
}
test('⚖ 증거 없으면 예전 방식 그대로 + 채점 줄', async () => {
  const { e, sold, pos } = engine(1010); const p = pos();
  await e.sellMeeting(p, 'target', 1010);
  assert.deepEqual(sold, [[50, 1010, 'target']]);
  const q = X.xeLoad().q; assert.equal(q.length, 1); assert.equal(q[0].z, 0); assert.ok(!q[0].lv);
});
test('⚖ ② 절반 팔고 본전 손절 (목표가에서 또 안 팔림 · 5번에 1번 예전 방식)', async () => {
  const { e, said, sold, pos } = engine(1010, goodB(25)); let p = pos();
  await e.sellMeeting(p, 'target', 1010);
  assert.deepEqual(sold, [[25, 1010, 'partial']]); assert.equal(p.qty, 25); assert.ok(p.stop > 1000 && p.stop < 1010); assert.ok(p.ran && p.partialDone);
  assert.ok(said.some(t => /절반 팔고 나머지는 본전에 손절/.test(t)));
  const { checkExit } = await import('../../app/js/risk.js');
  assert.ok(['', 'trail'].includes(checkExit(p, 1010, { phase: 'trade', minutesLeft: 100 }, e.cfg)));
  p = pos({ qty: 10, cost: 10000 }); await e.sellMeeting(p, 'target', 1010); assert.deepEqual(sold.at(-1), [10, 1010, 'target'], '절반이 6,000원 밑이면 전부');
  for (let i = 0; i < 2; i++) { p = pos(); await e.sellMeeting(p, 'target', 1010); assert.equal(sold.at(-1)[2], 'partial'); }
  p = pos(); await e.sellMeeting(p, 'target', 1010); assert.equal(sold.at(-1)[2], 'target', '다섯 번째는 예전 방식');
});
test('⚖ ③ 5분 더: 기다리는 동안 안 팔고 손절은 살아 있음 · 끝나면 팖', async () => {
  const { e, sold, pos } = engine(1010, rows(25, i => ({ b: 0, c: 0.4 + (i % 2) * 0.1, z: -0.1 }))); const p = pos();
  await e.sellMeeting(p, 'target', 1010); await e.sellMeeting(p, 'target', 1012); await e.exitAct(p, 'target', 1012, {}); await e.tick();
  assert.equal(sold.length, 0); assert.ok(p.stop > 1000 && p.locked);
  p.xw.until = Date.now() - 1; e.prices['KRW-B'] = 1015; await e.tick();
  assert.deepEqual(sold, [[50, 1015, 'target']]);
  const p2 = pos(); await e.sellMeeting(p2, 'target', 1010); assert.ok(p2.xw);
  await e.exitAct(p2, 'stop', 1001, {}); assert.equal(sold.at(-1)[2], 'trailstop', '기다리는 중에도 손절');
});
test('⚖ 유진 코인·직접 주문·꺼짐은 안 건드림', async () => {
  const { e, sold, pos } = engine(1010, goodB(25));
  for (const o of [{ via: 'desk' }, { via: 'tk:rsi', tk: {} }, { tp3: {} }, { big4: {} }, { su: 'x' }]) assert.ok(!X.xeOk(e, pos(o)), JSON.stringify(o));
  assert.ok(X.xeOk(e, pos()));
  e.cfg.exitEv = 'off'; await e.sellMeeting(pos(), 'target', 1010); assert.equal(sold.at(-1)[2], 'target'); assert.equal(X.xeLoad().q.length, 0);
  e.cfg.exitEv = 'shadow'; await e.sellMeeting(pos(), 'target', 1010); assert.equal(sold.at(-1)[2], 'target'); assert.equal(X.xeLoad().q.length, 1);
});
test('⚖ 채점: 봉이 다 지난 줄만 · 조회 실패는 세 번까지', async () => {
  const { e } = engine(1010); const now = Date.now(), at = now - 40 * M, kst = t => new Date(t + 9 * 3600e3).toISOString().slice(0, 19);
  S.save(X.XE.key, { bf: 1, rows: [], q: [{ pid: 'n', k: 't', m: 'KRW-B', ...O, at: now, z: 0 }, { pid: 'o', k: 't', m: 'KRW-B', ...O, at, z: 0.1 }] });
  e.api.candles = async () => { throw new Error('x'); }; await X.xeTick(e, {}, now); assert.equal(X.xeLoad().q.length, 2);
  e.api.candles = async () => Array.from({ length: 34 }, (_, i) => ({ candle_date_time_kst: kst(at + i * M), opening_price: 1010, high_price: 1011, low_price: 1009, trade_price: 1010 }));
  const w = await X.xeTick(e, {}, now + 61e3); assert.equal(w.c, 0);
  const v = X.xeLoad(); assert.equal(v.rows.length, 1); assert.deepEqual(v.q.map(x => x.pid), ['n']);
});
test('설정·고리·서비스 워커', () => {
  assert.equal(S.DEFAULT_SETTINGS.dynSize, 'on'); assert.equal(S.DEFAULT_SETTINGS.exitEv, 'auto');
  const m = read('app/js/main.js'), sw = read('app/sw.js'), h = read('app/index.html');
  assert.ok(m.indexOf('sfInstall(engine)') < m.indexOf('dzInstall(engine')); assert.ok(m.indexOf('sfInstall(engine)') < m.indexOf('xeInstall(engine'));
  for (const f of ['dynsize', 'exitev']) assert.ok(sw.includes(`'js/${f}.js'`)); for (const n of ['dynSize', 'exitEv']) assert.equal(h.split(`name="${n}"`).length, 2);
});
