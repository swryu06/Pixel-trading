// 🔒 v228.64 유진 목표 근처 이익 잠금 · 📏 유진 학습 목표 (mfetgt 데스크 길) — 순수 · 엔진 고리 · 설정 네 곳 · 서버 보기
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const L = await import('../../app/js/desklock.js');
const M = await import('../../app/js/mfetgt.js');
const S = await import('../../app/js/store.js');
const B = await import('../../app/js/backup.js');
const U = await import('../../app/js/settingsui.js');
const R = await import('../../app/js/risk.js');
const { posOf } = await import('../../app/js/srvhost.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} ≈ ${b}`);

test('잠금 선: 목표 거리 70% 전엔 없음 · 넘으면 산 값 + 0.5×번 폭 · 바닥은 본전+비용', () => {
  assert.equal(L.lockLevel({ e: 1000, tp: 1010, h: 1006.9, rt: 0.1 }), 0);
  near(L.lockLevel({ e: 1000, tp: 1010, h: 1008, rt: 0.1 }), 1004);
  near(L.lockLevel({ e: 1000, tp: 1010, h: 1008, X: 0.8, Y: 0.3, rt: 0.1 }), 1002.4);
  near(L.lockLevel({ e: 1000, tp: 1002, h: 1001.6, rt: 0.2 }), 1002); // 번 폭의 반(1000.8)보다 본전+비용(1002)이 높음
  assert.equal(L.lockLevel({ e: 1000, tp: 990, h: 1008 }), 0, '목표가 산 값 아래');
  assert.equal(L.DL_CELLS.length, 9); assert.deepEqual(L.DL_CELLS[L.DL_DEF], [0.7, 0.5]);
});

test('신호 그림자: 목표 80% 까지 갔다가 본전으로 → 기본은 본전 · 잠금 칸은 번 것 일부 · 70% 못 간 길은 같은 결과', () => {
  const o = L.dlNew({ at: 0, m: 'KRW-XRP', bid: 1000, ask: 1000, mk: 1, s: 1, tg: 1, rt: 0.1 });
  L.dlStep(o, { px: 1000, now: 1 }); assert.equal(o.st, 'open'); assert.equal(o.e, 1000);
  L.dlStep(o, { px: 1008, lo: 1000, hi: 1008, now: 2000 }); // 0.6R 본전 · 80% → 잠금
  assert.equal(o.be, 1); near(o.ls[L.DL_DEF], 1004);
  L.dlStep(o, { px: 999, lo: 999, hi: 1003, now: 3000 });
  assert.equal(o.st, 'done');
  const row = L.dlRowOf(o);
  assert.equal(row.src, 's');
  const sl = 1 - L.DL.slip / 100;
  near(o.b, +((1001 * sl / 1000 - 1) * 100 - 0.1).toFixed(3), 1e-3); // 본전선 1001
  near(row.d[L.DL_DEF], +(((1004 - 1001) * sl) / 1000 * 100).toFixed(3), 2e-3);
  assert.ok(row.d[L.DL_DEF] > 0); assert.equal(row.a[L.DL_DEF], 1);
  const i8 = L.DL_CELLS.findIndex(([X, Y]) => X === 0.8 && Y === 0.5); assert.equal(row.a[i8], 1, '정확히 80% → 80% 칸도 걸림');
  // 목표 60% 만 간 길: 60% 칸만 걸림
  const q = L.dlNew({ at: 0, m: 'KRW-XRP', bid: 1000, ask: 1000, mk: 1, s: 1, tg: 1, rt: 0.1 });
  L.dlStep(q, { px: 1000, now: 1 }); L.dlStep(q, { px: 1006, lo: 1000, hi: 1006, now: 2 }); L.dlStep(q, { px: 990, lo: 989, hi: 1006, now: 3 });
  const r2 = L.dlRowOf(q); assert.equal(r2.a[L.DL_DEF], 0); assert.equal(r2.d[L.DL_DEF], 0, '안 걸린 칸 = 기본과 같음');
  // 목표 먼저 닿으면 모두 같음
  const t = L.dlNew({ at: 0, m: 'KRW-XRP', bid: 1000, ask: 1000, mk: 1, s: 1, tg: 1, rt: 0.1 });
  L.dlStep(t, { px: 1000, now: 1 }); L.dlStep(t, { px: 1010, lo: 1000, hi: 1011, now: 2 });
  assert.deepEqual(L.dlRowOf(t).d, L.DL_CELLS.map(() => 0));
  // 지정가 안 사짐
  const w = L.dlNew({ at: 0, m: 'KRW-XRP', bid: 1000, ask: 1001, s: 1, tg: 1 }); L.dlStep(w, { px: 1001, lo: 1001, now: L.DL.makerMs + 1 });
  assert.equal(w.fill, 0); assert.equal(L.dlRowOf(w), null);
});

test('고르기·증명·되돌리기: 30줄↑ 칸 중 줄인 평균 최고 · t > 1 → 실전 · 실전 20번 합 < 0 → 3일 그림자 · 산 신호 줄은 뺌', () => {
  const mk = (n, f) => Array.from({ length: n }, (_, i) => ({ t: i, m: 'KRW-XRP', src: 's', d: L.DL_CELLS.map((_, j) => f(i, j)), a: L.DL_CELLS.map(() => 1) }));
  const best = L.DL_CELLS.findIndex(([X, Y]) => X === 0.6 && Y === 0.7);
  const rows = mk(40, (i, j) => (j === best ? 0.3 + (i % 3) * 0.1 : (i % 2 ? 0.2 : -0.15)));
  const c = L.dlPick(rows); assert.equal(c.i, best); assert.equal(c.n, 40);
  assert.equal(L.dlPick(rows.slice(0, 20)).i, L.DL_DEF, '30줄 전엔 기본 칸');
  assert.equal(L.dlPick(rows.map(r => ({ ...r, lv: 1 }))).n, 0, '산 신호 줄은 증명에 안 셈');
  const v = { rows: rows.slice(), st: {} };
  assert.equal(L.dlProof(v, 'shadow', 10), null); assert.ok(!v.st.live);
  assert.equal(L.dlProof(v, 'auto', 10), 'live'); assert.equal(v.st.X, 0.6); assert.equal(v.st.Y, 0.7);
  assert.ok(L.dlLive(v, {})); assert.ok(!L.dlLive(v, { deskLock: 'shadow' }));
  for (let i = 0; i < 19; i++) v.rows.push({ t: 20 + i, m: 'KRW-XRP', act: 1, dl: -0.1 });
  assert.equal(L.dlProof(v, 'auto', 50), null, '19번은 아직');
  v.rows.push({ t: 60, m: 'KRW-XRP', act: 1, dl: 0.5 });
  assert.equal(L.dlProof(v, 'auto', 70), 'revert'); assert.ok(!v.st.live); assert.ok(v.st.offUntil > 70);
  assert.equal(L.dlProof(v, 'auto', 100), null, '3일 쉼');
  assert.equal(L.dlProof(v, 'auto', 70 + L.DL.offMs + 1), 'live', '3일 뒤 다시 증명');
  assert.equal(L.dlProof(v, 'off', 70 + L.DL.offMs + 2), 'off'); assert.ok(!v.st.live);
  // 평균 + 이지만 흔들려 t ≤ 1
  const w = { rows: mk(40, i => (i % 2 ? 3 : -2.9)), st: {} };
  assert.equal(L.dlProof(w, 'auto', 1), null); assert.ok(w.st.last.t <= 1);
});

test('보유 길 채점: 실제 판 값과 같은 길 · 잠금 칸 − 실제 (값 차이 %)', () => {
  const k = L.dlPosInit({ openedAt: 1, entry: 1000 });
  for (const px of [1003, 1008, 1006]) L.dlPosSee(k, px, { tp: 1010, rt: 0.1, stop: 1001 });
  near(k.ls[L.DL_DEF], 1004);
  L.dlPosSee(k, 1003.5, { tp: 1010, rt: 0.1, stop: 1001 });
  assert.ok(k.x[L.DL_DEF] > 0);
  const row = L.dlPosRow(k, 1000.5, { t: 9, m: 'KRW-XRP' });
  near(row.d[L.DL_DEF], +((1004 * (1 - L.DL.slip / 100) - 1000.5) / 1000 * 100).toFixed(3), 1e-3);
  assert.equal(row.src, 'p');
});

// ── 엔진 ─────────────────────────────────────────────────────────────
async function engine(mode = 'auto') {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(t) : () => {}) }));
  e.cfg.claudeKey = ''; e.cfg.mode = 'dry'; e.cfg.deskLock = mode; e.cfg.mfeTgt = 'off'; e.st.positions = []; e.st.cash = 1e6;
  e._dlV = null;
  return { e, said };
}
const deskPos = (o = {}) => ({ id: 'd1', market: 'KRW-XRP', name: '엑스알피', qty: 100, entry: 1000, cost: 100000, stop: 990, initStop: 990, target: 1010, openedAt: Date.now() - 10e3, mode: 'dry', via: 'desk', scalp: true, maxMin: 30, beR: 0.6, dk: { f: 'A' }, ...o });

test('엔진 그림자: 데스크 보유만 · 손절선 안 바꿈 · 보유 카드에 걸었을 선 · 끝나면 그림자 줄', async () => {
  mem.clear();
  const { e } = await engine('auto');
  assert.ok(e.constructor.prototype.__dlk, 'installMfe 가 같이 설치'); assert.equal(typeof e.dlSync, 'function');
  const p = deskPos(); e.st.positions = [p];
  e.dlSync(p, 1003); e.dlSync(p, 1008);
  assert.equal(p.stop, 990, '그림자: 손절선 그대로');
  near(p.dlk.lsv, 1004); assert.equal(p.dlk.act, 0);
  assert.equal(L.dlLine(p), '🔒 이익 잠금 +0.4% (목표 70% 넘음) · 그림자');
  const meet = deskPos({ id: 'm1', via: 'meet', dk: undefined }); e.dlSync(meet, 1008); assert.equal(meet.dlk, undefined, '데스크 아님');
  const hot = deskPos({ id: 'h1', dk: { hot: 1 } }); e.dlSync(hot, 1008); assert.equal(hot.dlk, undefined, '🔥 급등(하준) 아님');
  const srv = deskPos({ id: 's1', srv: true }); e.dlSync(srv, 1008); assert.equal(srv.dlk, undefined, '서버 보기 보유');
  e.dlSync(p, 1003.9); // 잠금 칸(1004) 아래
  e.addCum({ pid: 'd1', market: 'KRW-XRP', mode: 'dry', pnl: -50, pct: -0.05, exit: 1000.5, why: 'stop', at: new Date().toISOString() });
  const v = L.dlLoad(); assert.equal(v.rows.length, 1); assert.equal(v.rows[0].src, 'p'); assert.ok(v.rows[0].d[L.DL_DEF] > 0.2);
  assert.equal(e.cumOf('dry').n, 1, '누적은 그대로');
});

test('엔진 실전: 증명 뒤 손절선을 올리기만 (톱니) · 지금 값 위로 안 걺 · 더 사기 뒤 평균으로 · 잠금에 팔리면 안 잠갔다면 길을 보고 실전 줄', async () => {
  mem.clear();
  L.dlSave({ v: 1, rows: [], open: [], pend: [], st: { live: 1, liveAt: 1, X: 0.7, Y: 0.5 } });
  const { e, said } = await engine('auto');
  const rt = R.roundTripPct(e.cfg);
  const p = deskPos(); e.st.positions = [p];
  e.dlSync(p, 1006); assert.equal(p.stop, 990, '70% 전');
  e.dlSync(p, 1008); near(p.stop, Math.max(1004, 1000 * (1 + rt / 100))); assert.equal(p.dlk.act, 1); assert.equal(said.filter(s => /🔒/.test(s)).length, 1);
  const s1 = p.stop;
  e.dlSync(p, 1005); assert.equal(p.stop, s1, '내려가도 그대로');
  e.dlSync(p, 1009); near(p.stop, 1004.5); assert.ok(p.stop > s1, '최고가 오르면 따라 올림');
  assert.equal(said.filter(s => /🔒/.test(s)).length, 1, '말은 한 번');
  p.stop = 1006; e.dlSync(p, 1009); assert.equal(p.stop, 1006, '다른 장치가 더 올린 선은 안 내림');
  p.stop = 1004.5;
  assert.equal(L.dlLine(p), '🔒 이익 잠금 +0.45% (목표 70% 넘음)');
  // 잠금에 팔림 → 판 뒤 길 (안 잠갔다면: 본전선) → 목표 닿음 → 실전 줄 dl < 0
  e.addCum({ pid: 'd1', market: 'KRW-XRP', mode: 'dry', pnl: 30, pct: 0.3, exit: 1004.4, why: 'trailstop', at: new Date().toISOString() });
  let v = L.dlLoad(); assert.equal(v.pend.length, 1); assert.equal(v.rows.length, 0);
  near(v.pend[0].sp, 1006); // 다른 장치가 올렸던 선(1006)은 안 잠갔어도 있었음 assert.equal(v.pend[0].tp, 1010);
  e.prices = { 'KRW-XRP': 1011 }; e._dlPt = 0; e.dlTick(Date.now() + 10e3);
  v = L.dlLoad(); assert.equal(v.pend.length, 0); assert.equal(v.rows.length, 1);
  assert.equal(v.rows[0].act, 1); near(v.rows[0].dl, +((1004.4 - 1010) / 1000 * 100).toFixed(3), 1e-3);
  // 더 사기(평균 바뀜): 선은 새 평균·목표로 · 그림자 채점에서는 뺌
  const q = deskPos({ id: 'd2' }); e.st.positions = [q];
  e.dlSync(q, 1002); Object.assign(q, { entry: 1001, qty: 200, target: 1011 });
  e.dlSync(q, 1007.5); assert.equal(q.stop, 990, '예전 평균(1000) 기준이면 75% 지만 새 평균(1001)·목표(1011) 기준 65% → 아직');
  e.dlSync(q, 1009); near(q.stop, 1001 + 0.5 * 8); assert.equal(q.dlk.moved, 1);
});

test('엔진 끔 · 그림자 설정: 손절선 안 바꿈 · 끔이면 기록도 없음', async () => {
  mem.clear();
  L.dlSave({ v: 1, rows: [], open: [], pend: [], st: { live: 1, liveAt: 1, X: 0.7, Y: 0.5 } });
  const { e } = await engine('shadow'); const p = deskPos(); e.dlSync(p, 1009); assert.equal(p.stop, 990); assert.ok(p.dlk.lsv > 0);
  const { e: e2 } = await engine('off'); const p2 = deskPos({ id: 'o1' }); e2.dlSync(p2, 1009); assert.equal(p2.dlk, undefined); assert.equal(p2.stop, 990);
  assert.equal(e2.dlOpen({ at: 1, m: 'KRW-XRP', bid: 1, ask: 1, s: 1, tg: 1 }), null);
});

test('신호 그림자 고리: dlOpen → dlFast(1초 lo·hi) → 줄 · 산 신호는 보유가 생기면 증명에서 뺌', async () => {
  mem.clear();
  const { e } = await engine('auto');
  const t0 = Date.now() - 5000;
  e.dlOpen({ at: t0, m: 'KRW-XRP', bid: 1000, ask: 1000, mk: 1, s: 1, tg: 1, rt: 0.1 }, t0);
  e.prices = { 'KRW-XRP': 1000 }; e.dlFast({}, t0 + 1000);
  e.prices['KRW-XRP'] = 1008; e.dlFast({ 'KRW-XRP': { lo: 1000, hi: 1008 } }, t0 + 2000);
  const p = deskPos({ openedAt: t0 }); e.dlSync(p, 1008);
  e.prices['KRW-XRP'] = 999; e.dlFast({ 'KRW-XRP': { lo: 999, hi: 1003 } }, t0 + 3000);
  const v = e.dlV(); assert.equal(v.rows.length, 1); assert.equal(v.rows[0].lv, 1); assert.equal(L.dlShadow(v.rows).length, 0);
  const d = read('app/js/desk.js');
  assert.match(d, /this\.dlOpen\?\.\(\{ at: now, m, bid, ask, mk: mkt, s: sto\.stopPct, tg, rt \}, now\)/);
  assert.match(d, /this\.dlFast\?\.\(Pq, now\)/);
});

test('v228.64 검사 고침: 팔고 3분 안에 다시 사도 지난 실제 보유 줄(src:p)은 증명에서 안 빠짐 · 신호 그림자만 하나 뺌', async () => {
  mem.clear();
  const { e } = await engine('auto');
  const now = Date.now(), v = e.dlV(), n = L.DL_CELLS.length;
  const pr = { t: now - 60e3, m: 'KRW-XRP', src: 'p', d: Array(n).fill(0.4), a: Array(n).fill(1) };
  const old = { t: now - 150e3, m: 'KRW-XRP', src: 's', d: Array(n).fill(0.1), a: Array(n).fill(1) };
  const sig = { t: now - 20e3, m: 'KRW-XRP', src: 's', d: Array(n).fill(0.2), a: Array(n).fill(1) };
  v.rows.push(old, pr, sig);
  const before = L.dlCell(v.rows, L.DL_DEF).n;
  const p = deskPos({ id: 'r2', openedAt: now - 10e3 }); e.dlSync(p, 1001);
  assert.equal(pr.lv, undefined, '실제 보유 줄은 그대로'); assert.equal(old.lv, undefined, '예전 신호 그림자도 그대로');
  assert.equal(sig.lv, 1, '이번에 산 신호 그림자만 뺌');
  assert.equal(L.dlCell(v.rows, L.DL_DEF).n, before - 1);
  assert.ok(L.dlShadow(v.rows).includes(pr));
});

test('📏 유진 학습 목표: 데스크 보유는 mfetgt 길 desk 로 덮임 · 목표가가 파는 자리 · 30분 규칙으로 판 뒤 길 · 🪜 ② 체결도 학습 목표 유지', async () => {
  const p = deskPos();
  assert.equal(M.laneOf(p), 'desk'); assert.equal(M.tgtExit(p), true); assert.equal(R.isDeskPos(p), true);
  assert.equal(R.deskExit({ ...p }, 1010, {}, Date.now()), 'target', '데스크 매도도 pos.target 을 씀');
  assert.equal(M.tgtExit({ ...p, adding: true }), false, '더 사는 중(add-on)은 뺌');
  // 실전 증명된 desk 길: 새 데스크 매수 목표만 학습 목표로 · 🪜 나눠 사기 ② 기다리면 그 목표 %도 같이
  mem.clear();
  M.mtSave({ v: 1, rows: Array.from({ length: 20 }, (_, i) => ({ at: i, m: 'KRW-XRP', ln: 'desk', c: 0.2, ...(i % 5 ? { mfe: 1.05, pct: -0.5 } : { mfe: 0.2, pct: -1 }) })), sh: [], pend: [], st: { lns: { desk: { live: 1, liveAt: 1, offUntil: 0 } } }, bf: 1 });
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} })); e.cfg.mode = 'dry'; e.cfg.mfeTgt = 'auto'; e.cfg.deskLock = 'off'; e._mfeV = null;
  const q = deskPos({ id: 'L1', target: 1020, lad: { st: 'wait', tp: 2 } });
  e.mfeSync(q, 1000);
  assert.equal(q.mft.ln, 'desk'); assert.equal(q.mft.act, 1); near(q.target, 1000 * (1 + q.mft.L / 100)); assert.equal(q.lad.tp, q.mft.L);
  assert.equal(q.stop, 990, '손절선 그대로');
  // 판 뒤 길은 데스크 30분까지만
  e.mfeSync(q, 1000 * (1 + q.mft.L / 100));
  const now = Date.now();
  e.addCum({ pid: 'L1', market: 'KRW-XRP', mode: 'dry', pnl: 1, pct: q.mft.L - 0.2, exit: q.target, why: 'target', at: new Date().toISOString() });
  const v = M.mtLoad(); assert.equal(v.pend.length, 1);
  assert.ok(v.pend[0].until <= Math.max(now + 5 * 60e3, q.openedAt + 30 * 60e3) + 2000, '60분(스캘핑)이 아닌 30분');
  // 📋 길별 줄: 유진 길 먼저
  assert.match(M.mfeBoard({}, v), /^📏 학습 목표가: 🎯 유진 ✓ 실전 /);
  assert.equal(M.mfeBoard({ mfeTgt: 'off' }, v), '📏 학습 목표가: ⚙ 끔');
});

test('📋 장치 현황판 줄 · 보유 카드 · ☁️ 서버 보기 (posOf → viewer)', () => {
  const rows = Array.from({ length: 12 }, (_, i) => ({ t: i, m: 'KRW-XRP', src: 's', d: L.DL_CELLS.map(() => 0.2), a: L.DL_CELLS.map(() => 1) }));
  assert.equal(L.dlBoard({}, { rows, st: {} }), '🔒 유진 이익 잠금: 그림자 12/30 · 잠갔으면 +0.2% (목표 70% 넘으면 번 것의 0.5 지킴 · t 99)');
  assert.equal(L.dlBoard({ deskLock: 'off' }, { rows, st: {} }), '🔒 유진 이익 잠금: ⚙ 끔');
  assert.match(L.dlBoard({}, { rows: [{ t: 5, act: 1, dl: 0.3 }], st: { live: 1, liveAt: 1, X: 0.6, Y: 0.7 } }), /^🔒 유진 이익 잠금: ✓ 실전 \(목표 60% 넘으면 번 것의 0\.7 지킴\) · 실전 1번 합 \+0\.3%$/);
  assert.match(L.dlBoard({ deskLock: 'shadow' }, { rows, st: {} }), /⚙ 그림자만$/);
  const o = posOf({ market: 'KRW-XRP', qty: 1, entry: 1000, stop: 1004, target: 1010, openedAt: 1, via: 'desk', dlk: { lsv: 1004, X: 0.7, act: 1, ls: [1, 2] } });
  assert.deepEqual(o.lk, [1004, 0.7, 1]);
  assert.equal(posOf({ market: 'KRW-XRP', qty: 1, entry: 1000, stop: 990, target: 1010, openedAt: 1 }).lk, undefined);
  const vw = read('app/js/viewer.js');
  assert.match(vw, /dlk: \{ lsv: \+p\.lk\[0\], X: \+p\.lk\[1\] \|\| 0\.7, act: p\.lk\[2\] \? 1 : 0 \}/);
  assert.match(vw, /st\.dlkView = typeof M\.dlk === 'string'/);
  assert.match(read('app/js/srvhost.js'), /dlk: \(\(\) => \{ try \{ return \[dlBoard\(cfg, engine\?\.dlV\?\.\(\), now\), mfeBoard\(/);
  const main = read('app/js/main.js');
  assert.match(main, /p\.via === 'desk' \? dlLine\(p\) : ''/); assert.match(main, /\+ dlkBoard\(\)( \+ daBoard\(\))?( \+ plBoard\(\))?; \}/);
  assert.equal(L.dlLine({ entry: 1000, dlk: { lsv: 998, X: 0.8, act: 1 } }), '🔒 이익 잠금 −0.2% (목표 80% 넘음)');
  assert.equal(L.dlLine({ entry: 1000, dlk: {} }), '');
});

test('설정 네 곳 · 💾 LEVER_KEYS · SW · README · engine.js·broker.js 안 바꿈', () => {
  assert.equal(S.DEFAULT_SETTINGS.deskLock, 'auto');
  const [g, label, hint] = U.FIELDS.deskLock; assert.equal(g, 'proof'); assert.ok(label.length <= 24 && hint.length <= 40, `${label.length} ${hint.length}`);
  assert.match(read('app/index.html'), /<select name="deskLock"><option value="auto">/);
  const main = read('app/js/main.js');
  assert.match(main, /f\.elements\.deskLock\.value = \['auto', 'shadow', 'off'\]\.includes\(c\.deskLock\)/);
  assert.match(main, /c\.deskLock = \['auto', 'shadow', 'off'\]\.includes\(f\.elements\.deskLock\.value\)/);
  assert.equal(L.dlModeOf({}), 'auto'); assert.equal(L.dlModeOf({ deskLock: 'x' }), 'auto'); assert.equal(L.dlModeOf({ deskLock: 'shadow' }), 'shadow');
  assert.ok(B.LEVER_KEYS.includes('deskLockLog'));
  assert.ok(read('app/sw.js').includes("'js/desklock.js'"));
  assert.ok(read('app/README.md').split('\n## ').some(x => x.startsWith('v228.66 🔒 유진 목표 근처 이익 잠금 · 📏 유진 학습 목표가 (그림자 → 증명 후 실전)')));
  assert.equal(read('app/js/engine.js').includes('desklock'), false, 'engine.js 는 그대로 (mfetgt 설치 안에서)');
  assert.equal(read('app/js/broker.js').includes('desklock'), false);
  assert.match(read('app/js/mfetgt.js'), /installDeskLock\(P\)/);
});
