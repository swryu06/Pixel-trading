// 📐✅📈 v228.70 추세선 묶음 (대표님 "바로 투입해")
//  ① 📐 추세선 돌파 (유진 신호 가족 'tl') · ② ✅ 돌파 마감 확인 (바로 실전 · 짝 기록 · 20번 되돌림) · ③ 📈 상승 추세선 매도 (남은 몫 · 손절 안 내림)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const R = await import('../../app/js/risk.js');
const TL = await import('../../app/js/tline.js');
const SH = await import('../../app/js/srvhost.js');
const VW = await import('../../app/js/viewer.js');
const B = await import('../../app/js/backup.js');
const U = await import('../../app/js/settingsui.js');
const CH = await import('../../app/js/chart.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const reset = () => mem.clear();

// 봉 열 만들기: 기본 봉 + 바꿀 봉 { i: {o,h,l,c,v} }
const T0 = Date.parse('2026-12-26T01:00:00Z');
function cols(n, base, over = {}, u = 1) {
  const S0 = { n, u, t: new Float64Array(n), o: new Float64Array(n), h: new Float64Array(n), l: new Float64Array(n), c: new Float64Array(n), v: new Float64Array(n) };
  for (let i = 0; i < n; i++) { const b = { ...base(i), ...(over[i] || {}) }; S0.t[i] = T0 / 60e3 + i * u; S0.o[i] = b.o; S0.h[i] = b.h; S0.l[i] = b.l; S0.c[i] = b.c; S0.v[i] = b.v; }
  return S0;
}
// 하락 추세선: 고점 피벗 20(10,300) · 32(10,200) → 50번 봉 선 값 10,050 · 50번 봉이 10,090 양봉 마감 · 거래대금 2배
const FALL = { 20: { h: 10300 }, 32: { h: 10200 }, 50: { o: 10010, h: 10100, l: 10030, c: 10090, v: 200 } };
const fallBase = () => ({ o: 10005, h: 10040, l: 9980, c: 10000, v: 100 });
// 오르는 추세선: 저점 피벗 20(9,800) · 32(9,900) → 50번 봉 선 값 10,050 · 50번 봉이 10,030 마감 (49번 봉은 10,100 · 선 위)
const RISE = { 20: { l: 9800 }, 32: { l: 9900 }, 50: { o: 10090, h: 10100, l: 10020, c: 10030 } };
const riseBase = () => ({ o: 10100, h: 10120, l: 10000, c: 10100, v: 100 });

test('피벗은 앞을 보지 않음: j + k ≤ upto 인 것만 · 뒤 봉을 바꿔도 그 전 피벗 그대로', () => {
  const S1 = cols(60, fallBase, { ...FALL, 46: { h: 10500 } });
  assert.deepEqual(TL.pivots(S1, 5, 49), [20, 32], '46번 고점은 49번 봉에선 아직 모름 (5봉 뒤 51번에 확정)');
  assert.deepEqual(TL.pivots(S1, 5, 51), [20, 32, 46]);
  const S2 = cols(60, fallBase, { ...FALL, 46: { h: 10500 }, 50: { h: 99999 }, 55: { h: 1 } }); // 뒤 봉을 마구 바꿈
  assert.deepEqual(TL.pivots(S2, 5, 49), TL.pivots(S1, 5, 49));
  assert.equal(TL.isPiv(S1, 20, 5, true), true); assert.equal(TL.isPiv(S1, 21, 5, true), false);
  assert.equal(TL.isPiv(cols(60, fallBase, { 20: { h: 10300 }, 23: { h: 10300 } }), 20, 5, true), false, '같은 높이면 피벗 아님');
  // tlSig 는 막 닫힌 봉(n−1)까지만 봄: 51번 봉 이후를 자른 열 = 그 시각에 알던 것
  const cut = (S0, n) => ({ ...S0, n });
  const g = TL.tlSig(cut(cols(60, fallBase, { ...FALL, 51: { h: 20000, c: 20000 } }), 51), { k: 5, cap: 1.2 });
  assert.ok(g && !g.no, '뒤 봉(51번)은 안 봄');
});

test('선 셈: 하락선(내려가는 두 고점) · 오르는 선(올라가는 두 저점) · 아니면 없음', () => {
  const S1 = cols(60, fallBase, FALL);
  const L = TL.fallLine(S1, 5, 49);
  assert.equal(L.i1, 20); assert.equal(L.i2, 32); assert.ok(Math.abs(L.slope + 100 / 12) < 1e-9);
  assert.ok(Math.abs(TL.lineAt(L, S1.t[50]) - 10050) < 1e-6);
  assert.equal(L.t2 - L.t1, 12 * 60e3);
  assert.equal(TL.fallLine(cols(60, fallBase, { 20: { h: 10200 }, 32: { h: 10300 } }), 5, 49), null, '올라가는 고점 = 하락선 아님');
  const S2 = cols(60, riseBase, RISE), L2 = TL.riseLine(S2, 5, 49);
  assert.ok(Math.abs(TL.lineAt(L2, S2.t[50]) - 10050) < 1e-6);
  assert.equal(TL.riseLine(cols(60, riseBase, { 20: { l: 9900 }, 32: { l: 9800 } }), 5, 49), null);
  // 차트: 봉 시각마다 선 값 (첫 피벗 봉부터)
  const ms = Array.from({ length: 60 }, (_, i) => T0 + i * 60e3), pts = TL.lnPoints(ms, { p1: L.p1, t1: L.t1, p2: L.p2, t2: L.t2 });
  assert.equal(pts[0][0], 20); assert.ok(Math.abs(pts.find(p => p[0] === 50)[1] - 10050) < 1e-6);
  assert.deepEqual(CH.tlPts(ms, { p1: L.p1, t1: L.t1, p2: L.p2, t2: L.t2 }), pts, '차트(chart.js)와 같은 셈');
});

test('① 📐 신호: 선 위 양봉 마감 + 거래량 1.5배 · 거르기 (거래량 · 1%/1R 넘게 뜸 · 손절 상한 · 이미 뚫은 선)', () => {
  const g = TL.tlSig(cols(51, fallBase, FALL), { k: 5, cap: 1.2 });
  assert.ok(g && !g.no, JSON.stringify(g));
  assert.equal(g.tf, 1); assert.equal(g.vr, 2); assert.equal(g.lv, 10050); assert.equal(g.stop, 10020); // 돌파 봉 저가 − 1호가
  assert.ok(g.d > 0.39 && g.d < 0.4); assert.ok(g.sl < 0, '기울기 음수');
  assert.equal(g.at, T0 + 51 * 60e3, '봉 끝 시각');
  assert.match(TL.tlSig(cols(51, fallBase, { ...FALL, 50: { ...FALL[50], v: 140 } }), { k: 5 }).no, /거래량 1\.4배/);
  assert.match(TL.tlSig(cols(51, fallBase, { ...FALL, 50: { o: 10010, h: 10200, l: 9990, c: 10170, v: 200 } }), { k: 5, cap: 5 }).no, /선 위로 1\.19\d*% 떠 있음/);
  assert.match(TL.tlSig(cols(51, fallBase, { ...FALL, 50: { o: 10010, h: 10100, l: 9900, c: 10090, v: 200 } }), { k: 5, cap: 1.2 }).no, /손절 폭 −1\.93\d*% > 1\.2%/); // 🎯 v228.118 빗썸 표: 9900원 칸 5원 (예전 1원 → −1.89%)
  assert.equal(TL.tlSig(cols(51, fallBase, { ...FALL, 50: { ...FALL[50], c: 10000, o: 10060 } }), { k: 5 }), null, '음봉·선 아래 마감은 신호 아님');
  assert.equal(TL.tlSig(cols(51, fallBase, { ...FALL, 45: { c: 10120, h: 10130 } }), { k: 5 }), null, '이미 뚫은 선');
});

test('② 짝 채점: 같은 손절·목표·30분 길 · 비용 0.18% · 확인 실패 = 안 삼(0) · 그림자는 신호 봉 종가로 판정', () => {
  const at = T0 + 30e3, B = [];
  for (let i = 0; i < 40; i++) B.push({ t: T0 + i * 60e3, o: 100, h: 100.2, l: 99.9, c: 100 });
  B[0] = { t: T0, o: 100, h: 100.5, l: 99.9, c: 100.4 }; // 신호 봉: 기준 100.2 위로 마감
  B[3] = { t: T0 + 3 * 60e3, o: 100.4, h: 102.5, l: 100.3, c: 102 }; // 목표 +2%
  const u = TL.walkArm(B, { e: 100.1, from: at, s: 1, tg: 2 }), c = TL.walkArm(B, { e: 100.4, from: T0 + 60e3, s: 1, tg: 2 });
  assert.equal(u, +((100.1 * 1.02 / 100.1 - 1) * 100 - 0.18).toFixed(3));
  assert.equal(c, +(2 - 0.18).toFixed(3));
  const sh = TL.gradePair({ at, lv: 100.2, e0: 100.1, s: 1, tg: 2 }, B);
  assert.equal(sh.ok, 1); assert.equal(sh.d, +(sh.conf - sh.unc).toFixed(3));
  const no = TL.gradePair({ at, lv: 100.2, e0: 100.1, s: 1, tg: 2, ok: 0, t1: T0 + 62e3 }, B);
  assert.equal(no.conf, 0); assert.equal(no.d, -no.unc, '확인 실패 = 안 삼 → 예전 팔 손익만큼 차이');
  // 손절 먼저 · 30분 시간 청산
  const D = B.map((b, i) => (i === 2 ? { ...b, l: 98.5 } : b));
  assert.equal(TL.walkArm(D, { e: 100, from: at, s: 1, tg: 2 }), +(-1 - 0.18).toFixed(3));
  const F = B.map((b, i) => (i === 3 ? { ...b, h: 100.2, c: 100 } : b));
  assert.equal(TL.walkArm(F, { e: 100, from: at, s: 1, tg: 2 }), -0.18, '30분 지나면 그 봉 종가');
  assert.equal(TL.walkArm(F.slice(0, 10), { e: 100, from: at, s: 1, tg: 5 }), null, '봉 모자라면 아직');
  assert.equal(TL.walkArm(B.slice(0, 10), { e: 100, from: at, s: 1, tg: 5 }), -0.18, '0.6R 넘으면 본전(비용)으로 올림 → 본전 손절');
  // 통계 · 되돌림 (실전 20줄 합 < 0)
  assert.equal(TL.pairStat([1, 1, 1]).m, 1);
  const rows = Array.from({ length: 20 }, (_, i) => ({ at: i + 10, live: 1, d: i < 19 ? 0.1 : -2 }));
  assert.deepEqual(TL.revDue(rows), { sum: -0.1, n: 20 });
  assert.equal(TL.revDue(rows.slice(1)), null, '20줄 안 되면 안 봄');
  assert.equal(TL.revDue(rows.map(r => ({ ...r, live: 0 }))), null, '그림자 줄은 안 셈');
  assert.equal(TL.revDue(rows, 15), null, '지난 되돌림 뒤 새 줄만');
});

test('③ 남은 몫: 오르는 선 아래 첫 마감만 · 일부 익절 뒤만 · risk.exitRules 가 trailstop (손절선은 그대로)', () => {
  const r = TL.runBreak(cols(51, riseBase, RISE), 5);
  assert.equal(r.brk, true); assert.equal(r.lv, 10050);
  assert.equal(TL.runBreak(cols(51, riseBase, { ...RISE, 49: { c: 10030 } }), 5).brk, false, '앞 봉이 이미 선 아래면 첫 마감 아님');
  assert.equal(TL.runBreak(cols(51, riseBase, { 20: { l: 9800 } }), 5), null, '저점 2개 없으면 예전 규칙');
  const CFG = { feePct: 0.04, slippagePct: 0.05, partialTakePct: 50, timeStopMin: 60, mode: 'live', posLock: 'off' };
  const pos = { market: 'KRW-X', mode: 'live', entry: 100, stop: 99, initStop: 98, target: 110, openedAt: Date.now() - 5 * 60e3, qty: 1, tp3: { t1: 1, t2: 10, n: 3, s: 1, tr: 1 }, tlr: { hx: 1 } };
  assert.equal(R.exitRules(pos, 103, { phase: 'trade' }, CFG), 'trailstop'); assert.equal(pos.stop, 99, '손절선 안 건드림');
  assert.equal(R.exitRules({ ...pos, tp3: { ...pos.tp3, s: 0 } }, 100.5, { phase: 'trade' }, CFG), '', 'T1 전(남은 몫 아님)은 추세선으로 안 팖');
  assert.equal(R.exitRules({ ...pos, mode: 'hand' }, 103, { phase: 'trade' }, CFG) === 'trailstop', false, '직접 주문은 안 씀');
  assert.equal(R.exitRules({ ...pos, stop: 104 }, 103, { phase: 'trade' }, CFG), 'stop', '손절이 먼저');
  assert.equal(R.isRunner({ partialDone: true, mode: 'live' }), true); assert.equal(R.isRunner({ tp3: { s: 1, n: 1 }, mode: 'live' }), false);
});

test('③ 판 때 짝 줄: 실전(추세선으로 팖) → 예전 규칙 다시 걷기 줄 · 일지 xt tl · 그림자(선 깨졌는데 안 팖) → 차이 줄', () => {
  reset();
  const eng = { cfg: { timeStopMin: 60, partialTakePct: 50 } }, now = Date.now();
  const pos = { id: 'p1', market: 'KRW-X', entry: 100, stop: 101, target: 110, qty: 2, openedAt: now - 30 * 60e3, partialDone: true, mode: 'live', tlr: { hx: 1, hxAt: now - 60e3 } };
  const tr = { exit: 104, why: 'trailstop', ai: { yk: 'tl' } };
  const it = TL.tlRunClose(eng, pos, tr, now);
  assert.equal(tr.ai.xt, 'tl'); assert.equal(tr.ai.yk, 'tl');
  assert.equal(it.x, 104); assert.equal(it.sn.tlr, undefined, '예전 규칙 다시 걷기엔 추세선 표시 없음'); assert.equal(TL.tlLoad().rq.length, 1);
  assert.equal(TL.tlRunClose(eng, pos, tr, now), null, '한 번만');
  const p2 = { id: 'p2', market: 'KRW-X', entry: 100, stop: 99, qty: 1, mode: 'live', partialDone: true, tlr: { sh: { t: now, px: 106 } } };
  const row = TL.tlRunClose(eng, p2, { exit: 103, why: 'trailstop' }, now);
  assert.equal(row.live, 0); assert.equal(row.d, +((106 * (1 - 0.0005) - 103)).toFixed(3));
  assert.equal(TL.tlRunClose(eng, { ...p2, id: 'p3', tlr: { sh: { px: 1 } } }, { exit: 1, why: 'partial' }, now), null, '몫 팔기(partial)엔 안 셈');
});

test('② 유진 돌파형 deskTry: 켬 → 1분봉 마감 확인 뒤 지금 호가로 원래 길 · 실패면 안 삼 · 그림자 → 바로 + 짝 · 돌파형 아니면 그대로', async () => {
  reset();
  const calls = [];
  const mk = cfg => ({ cfg, prices: { 'KRW-X': 101 }, deskBook: () => ({ bid: 100.9, ask: 101 }), log() {}, deskTry: async (m, x, now) => { calls.push({ m, x, now }); return { pos: 1 }; } });
  let e = mk({ brkClose: 'on' }); e.tlBarClose = async () => ({ ok: true, close: 100.8 }); TL.tlArm(e);
  const x = { at: Date.now(), name: 'X', why: '📐 자리', entry: 100.85, ask: 100.95, lvl: 100.5, stopPct: 1, tg: 2, su: 'bo', f: { A: 1 }, mkt: false };
  assert.deepEqual(await e.deskTry('KRW-X', x), { pos: 1 });
  assert.equal(calls.length, 1); assert.equal(calls[0].x.bc, 1); assert.equal(calls[0].x.ask, 100.95, '신호 때 매도호가 그대로 (데스크 ±0.3% 검사가 신호 값과 비교)'); assert.equal(calls[0].x.entry, 100.9, '지정가는 지금 매수호가');
  assert.match(calls[0].x.why, /마감 확인/);
  let v = TL.tlLoad(); assert.equal(v.bq.length, 1); assert.equal(v.bq[0].live, 1); assert.equal(v.bq[0].ok, 1); assert.equal(v.bq[0].e1, 101); assert.equal(v.bq[0].lv, 100.5); assert.equal(v.bq[0].fam, 'bo');
  e.tlBarClose = async () => ({ ok: false, close: 99 });
  const r = await e.deskTry('KRW-X', { ...x, at: Date.now() });
  assert.match(r.no, /마감 확인 실패/); assert.equal(calls.length, 1, '안 삼');
  v = TL.tlLoad(); assert.equal(v.bq.at(-1).ok, 0);
  // 돌파형 아님 · 재진입 · 이미 확인 → 그대로 (기다림·짝 없음)
  e.tlBarClose = async () => { throw new Error('부르면 안 됨'); };
  await e.deskTry('KRW-X', { ...x, su: 'pb', tk: ['rsi2'] }); await e.deskTry('KRW-X', { ...x, re: 1 }); await e.deskTry('KRW-X', { ...x, bc: 1 });
  assert.equal(calls.length, 4); assert.equal(TL.tlLoad().bq.length, 2);
  // 📐 은 선 값이 기준 · 봉 기술 o1 도 돌파형
  assert.equal(TL.isBrk({ sk: 'tl' }), true); assert.equal(TL.isBrk({ tk: ['o1'] }), true); assert.equal(TL.isBrk({ su: 'pb' }), false);
  // 그림자 · 3일 되돌림 중 → 바로 원래 길 + 짝(live 0)
  const e2 = mk({ brkClose: 'shadow' }); TL.tlArm(e2); e2.tlBarClose = async () => { throw new Error('안 기다림'); };
  await e2.deskTry('KRW-X', x); assert.equal(calls.length, 5); assert.equal(TL.tlLoad().bq.at(-1).live, 0);
  v = TL.tlLoad(); v.off = { bc: Date.now() + 86400e3 }; TL.tlSave(v);
  const e3 = mk({ brkClose: 'on' }); TL.tlArm(e3); e3.tlBarClose = async () => { throw new Error('안 기다림'); };
  await e3.deskTry('KRW-X', x); assert.equal(calls.length, 6, '되돌림 중엔 예전 방식');
  const e4 = mk({ brkClose: 'off' }); TL.tlArm(e4); const n0 = TL.tlLoad().bq.length; await e4.deskTry('KRW-X', x); assert.equal(TL.tlLoad().bq.length, n0, '끄면 기록도 없음');
});

test('② ⚡ 빠른 돌파 fastBuy: 바로 돌아오고(15초 감시 안 막음) 뒤에서 마감 확인 → 지금 매도호가로 원래 길', async () => {
  reset();
  const got = [];
  const e = { cfg: { brkClose: 'on' }, names: {}, prices: {}, log() {}, api: { orderbook: async () => [{ orderbook_units: [{ ask_price: 201 }] }] }, fastBuy: async (c, ex, now) => { got.push({ c, ex, now }); return { id: 1 }; } };
  let done; const p = new Promise(r => { done = r; });
  e.tlBarClose = async () => { await new Promise(r => setTimeout(r, 20)); setTimeout(done, 20); return { ok: true, close: 204 }; };
  TL.tlArm(e);
  const out = await e.fastBuy({ m: 'KRW-Y', hi: 200 }, { at: Date.now(), m: 'KRW-Y', px: 201, stopPct: 1, targetPct: 2 });
  assert.equal(out, null); assert.equal(got.length, 0, '아직 안 삼');
  await p;
  assert.equal(got.length, 1); assert.equal(got[0].ex.px, 201); assert.equal(got[0].ex.bc, 1);
  const q = TL.tlLoad().bq[0]; assert.equal(q.lane, 'fast'); assert.equal(q.lv, 200); assert.equal(q.e0, 201); assert.equal(q.e1, 201);
});

test('① 📐 tlFire: 그림자 줄(v.open sk tl · tl 특징) · 기대 넘고 🟢 코인이면 deskTry (sk tl · f {tl:1} · 관문 그대로) · 기대 모자라면 ev:0 그림자만', () => {
  reset();
  const tries = [];
  const v = { rows: [], open: [] }, ds = { prof: { 'KRW-X': { atrPct: 0.5, sK: 1, tK: 2 } }, since: {} };
  const e = { cfg: { deskTl: 'on', deskMode: 'auto', feePct: 0.04, slippagePct: 0.05 }, names: { 'KRW-X': '엑스' }, prices: { 'KRW-X': 10090 }, dkC: {}, log() {}, deskBook: () => ({ bid: 10080, ask: 10090 }), deskS: () => ds, deskL: () => v, deskNetK: () => 0.1, deskBtFor: () => null, deskTry: async (m, x) => { tries.push(x); return {}; } };
  Object.assign(e, TL.tlMethods);
  // 기록: 📐 그림자 이긴 줄 40개 → 맞을 확률 높음 → 기대 넘음
  for (let i = 0; i < 40; i++) v.rows.push({ t: i, m: 'KRW-Z', net: 0.8, fill: 1, win: 1, f: 'tl', sk: 'tl' });
  const g = TL.tlSig(cols(51, fallBase, FALL), { k: 5, cap: 1.2 });
  const out = e.tlFire('KRW-X', g, Date.now());
  assert.equal(out.live, true);
  const sh = v.open.at(-1); assert.equal(sh.sk, 'tl'); assert.equal(sh.f, 'tl'); assert.equal(sh.ev, undefined); assert.equal(sh.tl.vr, 2); assert.ok(sh.tl.sl < 0 && sh.tl.d >= 0);
  assert.equal(tries.length, 1); assert.equal(tries[0].sk, 'tl'); assert.deepEqual(tries[0].f, { tl: 1 }); assert.equal(tries[0].lvl, 10050); assert.equal(tries[0].mkt, false); assert.equal(tries[0].entry, 10080);
  assert.ok(Math.abs(tries[0].stopPct - (10080 - 10020) / 10080 * 100) < 0.01, '손절 = 돌파 봉 저가 아래');
  assert.equal(e.tlFire('KRW-X', g, Date.now()), null, '같은 코인 5분에 한 번');
  assert.equal(TL.tlLoad().n, 1); assert.ok(TL.tlLoad().dn['KRW-X']);
  // 기록 없음 → 기대 모자람 → ev:0 그림자만 (증명엔 안 셈)
  v.rows = []; e.dkC = {};
  assert.equal(e.tlFire('KRW-X', g, Date.now()).live, false); assert.equal(v.open.at(-1).ev, 0); assert.equal(tries.length, 1);
  // 끄면 아무것도
  e.cfg.deskTl = 'off'; e.dkC = {}; e.dkBars = { 'KRW-X': { 1: { S: cols(51, fallBase, FALL) } } };
  assert.equal(e.tlBars('KRW-X', 1, T0 + 51 * 60e3 + 3e3), null);
  // 데스크 줄에 sk·tl 이 남음 (끝난 줄 v.rows 화이트리스트) · 다른 가족 그림자 안 지움
  const dk = read('app/js/desk.js');
  assert.ok(dk.includes("...(s.sk ? { sk: s.sk } : {}), ...(s.tl ? { tl: s.tl } : {})"));
  assert.ok(dk.includes("!(s.m === m && s.st === 'wait' && !s.sk)"));
  assert.ok(dk.includes("x.sk === 'tl' ? '📐 추세선 돌파'"));
});

test('③ 남은 몫 틱: 켬 → 선 아래 마감이면 hx (말 한 줄) · 그림자면 sh 만 · 봉마다 한 번', async () => {
  reset();
  const S1 = cols(51, riseBase, RISE), raw = Array.from({ length: S1.n }, (_, i) => ({ candle_date_time_kst: new Date(S1.t[i] * 60e3 + 9 * 3600e3).toISOString().slice(0, 19), opening_price: S1.o[i], high_price: S1.h[i], low_price: S1.l[i], trade_price: S1.c[i], candle_acc_trade_price: S1.v[i] }));
  const now = S1.t[50] * 60e3 + 60e3 + 5e3, said = [];
  const pos = { id: 'a', market: 'KRW-X', name: '엑스', mode: 'live', entry: 9900, stop: 9950, target: 10500, openedAt: now - 20 * 60e3, partialDone: true, qty: 1 };
  const e = { cfg: { runTl: 'on' }, st: { positions: [pos] }, api: { candles: async () => raw }, ui: { say: (w, t) => said.push(t) }, save() {} };
  Object.assign(e, TL.tlMethods);
  assert.equal(await e.tlRunTick(now), 1);
  assert.equal(pos.tlr.hx, 1); assert.equal(pos.stop, 9950, '손절선 그대로'); assert.match(said[0], /오르는 추세선/); assert.ok(pos.tlr.ln.t2 > pos.tlr.ln.t1);
  assert.equal(await e.tlRunTick(now), 0, '이미 팔기로 함');
  const p2 = { ...pos, id: 'b', tlr: undefined }; e.st.positions = [p2]; e.cfg.runTl = 'shadow';
  await e.tlRunTick(now); assert.equal(p2.tlr.hx, undefined); assert.equal(p2.tlr.sh.px, 10030);
  assert.equal(await e.tlRunTick(now + 1000), 0, '같은 봉은 한 번');
});

test('되돌림: 실전 20번 합 < 0 → 3일 예전 방식 (채팅 GUARD 한 줄 · 텔레그램 키) · 📋 세 줄 · 서버 → 폰 · 차트 선', () => {
  reset();
  const v = TL.tlLoad();
  for (let i = 0; i < 20; i++) v.br.push({ at: i + 1, live: 1, d: -0.1 });
  for (let i = 0; i < 5; i++) v.rr.push({ at: i + 1, live: 0, d: 0.4 });
  TL.tlSave(v);
  const said = [], e = { cfg: {}, ui: { say: (w, t) => said.push([w, t]) } }; Object.assign(e, TL.tlMethods);
  assert.deepEqual(e.tlRevert(Date.now()), ['bc']);
  assert.equal(said[0][0], 'GUARD'); assert.match(said[0][1], /✅ 돌파 마감 확인: 실전 최근 20번 합 -2% .* 3일 예전 방식/);
  assert.deepEqual(e.tlRevert(Date.now()), [], '한 번만');
  assert.equal(TL.bcEff({ brkClose: 'on' }), 'shadow'); assert.equal(TL.rnEff({}), 'on');
  const x = TL.tlSum(Date.now(), TL.tlLoad(), 7, {}, { 'KRW-X': { p1: 1, t1: 1, p2: 2, t2: 2 } });
  const L = TL.tlLines(x);
  assert.equal(L[0], '📐 추세선 돌파: 오늘 신호 0 · 기록 7');
  assert.equal(L[1], '✅ 마감 확인: 그림자 20/40 · 차이 -0.1% · 3일 예전 방식');
  assert.equal(L[2], '📈 추세선 매도: 그림자 5/30 · 차이 +0.4%');
  assert.match(TL.tlHtml(x), /^<p class="note">📐/);
  // 서버 stSlice → 폰 viewer
  const eng = { st: { positions: [{ market: 'KRW-X', partialDone: true, mode: 'live', tlr: { ln: { p1: 10, t1: 1000, p2: 11, t2: 2000 } } }], day: {} }, cfg: {}, deskL: () => ({ rows: [{ sk: 'tl' }, { sk: 'tl' }, { f: 'AB' }] }), equity: () => 0 };
  const sl = SH.stSlice(eng, { now: Date.now() });
  assert.equal(sl.tl.m, 2); assert.equal(sl.tl.bc.off, 1); assert.deepEqual(sl.tl.up['KRW-X'], { p1: 10, t1: 1000, p2: 11, t2: 2000 });
  assert.deepEqual(TL.tlIn(JSON.parse(JSON.stringify(sl.tl))), sl.tl);
  assert.match(read('app/js/viewer.js'), /st\.tlView = M\.tl \? tlIn\(M\.tl\)/);
  assert.deepEqual(TL.tlChart('KRW-X', sl.tl), { up: { p1: 10, t1: 1000, p2: 11, t2: 2000 } });
  assert.equal(TL.tlChart('KRW-Q', sl.tl), null);
  assert.equal(TL.tlIn({ n: 1, dn: { bad: { p1: 1, t1: 1, p2: 1, t2: 2 }, 'KRW-A': { p1: 'x' } } }).dn['KRW-A'], undefined);
  const ch = read('app/js/chart.js'); assert.ok(ch.includes("color: '#3b82f6'") && ch.includes("color: '#f59e0b'")); assert.match(ch, /this\.tlDn, this\.tlUp\]\) x\?\.setData\(\[\]\)/);
  assert.match(read('app/js/main.js'), /tl: \(\(\) => \{ try \{ return tlChart\(m, S\.srvView/);
  assert.match(read('app/js/main.js'), /\+ tlnBoard\(\) \/\* 📐✅📈 v228\.70 \*\/ \+ jhHtml\(/);
});

test('설정 네 곳 · 기본값 on · 증명 묶음 아님 · 백업 LEVER_KEYS · sw · 설치 자리 · engine/broker/server 안 바꿈', () => {
  const d = S.DEFAULTS || S.defaults || null;
  const st = read('app/js/store.js');
  for (const k of ['deskTl', 'brkClose', 'runTl']) {
    assert.match(st, new RegExp(`^  ${k}: 'on',`, 'm'), k);
    const f = U.FIELDS[k]; assert.ok(f, k); assert.equal(f[0], 'rules', `${k}: 데스크·매도 규칙 묶음`); assert.ok(f[1].length <= 24 && f[2].length <= 40, k);
    assert.match(read('app/index.html'), new RegExp(`<select name="${k}"><option value="on">`), k);
    const mj = read('app/js/main.js'); assert.ok(mj.includes(`f.elements.${k}.value = `) && mj.includes(`c.${k} = `), k);
  }
  if (d) for (const k of ['deskTl', 'brkClose', 'runTl']) assert.equal(d[k], 'on');
  assert.equal(TL.tlMode({}), 'on'); assert.equal(TL.bcMode({}), 'on'); assert.equal(TL.rnMode({ runTl: 'x' }), 'on'); assert.equal(TL.bcMode({ brkClose: 'shadow' }), 'shadow');
  assert.ok(B.LEVER_KEYS.includes('tline'));
  const sw = read('app/sw.js'); assert.ok(sw.includes("'js/tline.js'")); assert.match(sw, /^const V = 'pt-v228.221';$/m);
  assert.match(read('app/js/simpass.js'), /import\('\.\/tline\.js'\)\.then\(m => m\.tlInstall\(Engine\)\)/);
  assert.match(read('app/js/main.js'), /try \{ tlArm\(engine\); \}/);
  assert.ok(read('app/README.md').indexOf('## v228.76 📐 추세선 돌파 · ✅ 돌파 마감 확인 · 📈 상승 추세선 매도') < read('app/README.md').indexOf('\n## v228.69'));
  // engine.js · broker.js · server/*.mjs 는 이 묶음에서 안 바꿈
  let diff = ''; try { diff = execFileSync('git', ['diff', '--name-only', 'HEAD', '--', 'app/js/engine.js', 'app/js/broker.js', 'server'], { cwd: new URL('../../', import.meta.url), encoding: 'utf8' }); } catch { diff = ''; }
  assert.equal(diff.trim(), '');
  assert.equal(read('app/js/engine.js').includes('tline'), false); assert.equal(read('app/js/broker.js').includes('tline'), false);
});

test('엔진 설치: tlInstall 은 한 번 · 프로토타입 메서드 · 데스크 봉 고리 · exitWatch 뒤 10초 일 (오류는 매매로 안 던짐)', async () => {
  TL.tlInstall(Engine); TL.tlInstall(Engine);
  const P = Engine.prototype;
  assert.equal(P.__tlInst, 1); assert.equal(typeof P.tlBars, 'function'); assert.equal(typeof P.tlTickE, 'function');
  assert.match(String(P.deskBarsChanged), /tlBars/); assert.match(String(P.exitWatch), /tlTickE/);
  // 일반 객체는 Object.prototype 을 건드리지 않음
  const o = { deskTry: async () => 1 }; TL.tlArm(o); assert.equal(({}).tlBars, undefined); assert.equal(o.__tlArm, 1);
  // 틱 일: 보기만 창이면 안 함 · 바쁘면 겹치지 않음
  const e = Object.assign({ roOn: true }, TL.tlMethods); assert.equal(await e.tlTickE(Date.now()), null);
});

// ── v228.70 검사 고침 (회귀) ────────────────────────────────────────
test('검사 1·3: 마감 확인 뒤 ±0.3% 움직임 · 📐 선 위 1% · 지금 값 기대 다시 셈 → 안 삼 · 기준선은 진짜 돌파 기준(lvl) · 기준 없으면 확인 안 함', async () => {
  reset();
  const calls = [];
  let book = { bid: 100.9, ask: 101 };
  const e = { cfg: { brkClose: 'on' }, prices: { 'KRW-X': 101 }, deskBook: () => book, deskL: () => ({ rows: [] }), log() {}, deskTry: async (m, x) => { calls.push(x); return { pos: 1 }; } };
  e.tlBarClose = async () => ({ ok: true, close: 100.8 }); TL.tlArm(e);
  const x = { at: Date.now(), name: 'X', why: '자리', entry: 100, ask: 100.1, lvl: 100, stopPct: 1, tg: 2, su: 'bo', f: { A: 1 }, mkt: false };
  // 신호 때 100.1 → 기다린 뒤 101 (+0.9%) → 안 삼 · 짝 줄 ok 0 (이유)
  let r = await e.deskTry('KRW-X', x);
  assert.match(r.no, /값이 움직임/); assert.equal(calls.length, 0);
  let q = TL.tlLoad().bq.at(-1); assert.equal(q.live, 1); assert.equal(q.ok, 0); assert.match(q.why, /움직임/);
  // 📐: 선 위로 1% 넘게 뜸 (신호 값 근처여도)
  book = { bid: 101.05, ask: 101.1 };
  r = await e.deskTry('KRW-X', { ...x, sk: 'tl', su: null, lvl: 100, ask: 101.05, entry: 101 });
  assert.match(r.no, /선 위로 1\.1% 떠 있음/); assert.equal(calls.length, 0);
  // 기대 다시 셈: 지금 값으로 기대 모자람 → 안 삼
  book = { bid: 100.05, ask: 100.1 };
  r = await e.deskTry('KRW-X', { ...x, need: 50, need0: 50, rt: 0.18 });
  assert.match(r.no, /기대/); assert.equal(calls.length, 0);
  // 다 됨 → 원래 길 (ask 는 신호 때 값)
  r = await e.deskTry('KRW-X', x); assert.deepEqual(r, { pos: 1 }); assert.equal(calls.at(-1).ask, 100.1); assert.equal(calls.at(-1).bc, 1);
  // 기준선이 없거나 봉 기술만이면 기다리지 않고 그대로 (기준 = 신호 매도호가로 보지 않음)
  e.tlBarClose = async () => { throw new Error('부르면 안 됨'); };
  const n0 = TL.tlLoad().bq.length;
  await e.deskTry('KRW-X', { ...x, lvl: undefined }); await e.deskTry('KRW-X', { ...x, su: null, tk: ['o1'] });
  assert.equal(calls.length, 3); assert.equal(TL.tlLoad().bq.length, n0);
  assert.equal(TL.lvOf({ su: 'bo', lvl: 5 }), 5); assert.equal(TL.lvOf({ su: 'pb', lvl: 5 }), null); assert.equal(TL.lvOf({ su: 'bo', ask: 5 }), null);
  // 데스크가 자리 봉 종가를 기준선으로 넘김 (두 곳)
  assert.equal(read('app/js/desk.js').split('...(A?.px > 0 ? { lvl: A.px } : {})').length - 1, 2);
});

test('검사 2: ⚡ 빠른 돌파 마감 확인 뒤 매도호가가 박스 위 띠 밖이면 안 삼 (짝 줄 ok 0 · 늦음)', async () => {
  reset();
  const got = [];
  const e = { cfg: { brkClose: 'on' }, names: {}, prices: {}, log() {}, api: { orderbook: async () => [{ orderbook_units: [{ ask_price: 206 }] }] }, fastBuy: async (c, ex) => { got.push(ex); return { id: 1 }; } };
  let done; const p = new Promise(res => { done = res; });
  e.tlBarClose = async () => { setTimeout(done, 20); return { ok: true, close: 205 }; };
  TL.tlArm(e);
  assert.equal(await e.fastBuy({ m: 'KRW-Y', hi: 200 }, { at: Date.now(), m: 'KRW-Y', px: 201, stopPct: 1, targetPct: 2 }), null);
  await p;
  assert.equal(got.length, 0, '+3% 뛴 뒤엔 안 삼');
  const q = TL.tlLoad().bq.at(-1); assert.equal(q.ok, 0); assert.equal(q.why, '늦음'); assert.equal(q.live, 1);
  assert.equal(TL.fastBand(200.5, 200), true); assert.equal(TL.fastBand(201.3, 200), false); assert.equal(TL.fastBand(200.1, 200), false);
});

test('검사 4: 실전 확인 매수 채점은 산 그 봉부터 (t1 을 분 단위로 내림 · 그 봉 손절을 건너뛰지 않음)', () => {
  const at = T0 + 30e3, B = [];
  for (let i = 0; i < 40; i++) B.push({ t: T0 + i * 60e3, o: 100, h: 100.2, l: 99.9, c: 100 });
  B[1] = { t: T0 + 60e3, o: 100.4, h: 100.4, l: 98.5, c: 99 }; // 확인 매수 봉(b0+60)에서 손절
  const g = TL.gradePair({ at, lv: 100.2, e0: 100.1, s: 1, tg: 2, ok: 1, e1: 100.4, t1: T0 + 62.5e3 }, B);
  assert.equal(g.conf, +(-1 - 0.18).toFixed(3), '산 봉의 손절이 들어감');
  assert.equal(g.unc, +(-1 - 0.18).toFixed(3), '예전 팔도 같은 봉부터');
});

test('검사 5: 📐 tlFire 도 🔬 증명된 깊은 거르기를 따름 (안 삼 · ×0.5 · 목표)', () => {
  reset();
  const tries = [];
  const v = { rows: [], open: [] }, ds = { prof: { 'KRW-X': { atrPct: 0.5, sK: 1, tK: 2 } }, since: {} };
  for (let i = 0; i < 40; i++) v.rows.push({ t: i, m: 'KRW-Z', net: 0.8, fill: 1, win: 1, f: 'tl', sk: 'tl' });
  const mk = dx => Object.assign({ cfg: { deskTl: 'on', deskMode: 'auto', feePct: 0.04, slippagePct: 0.05 }, names: {}, prices: { 'KRW-X': 10090 }, dkC: {}, log() {}, deskBook: () => ({ bid: 10080, ask: 10090 }), deskS: () => ds, deskL: () => v, deskNetK: () => 0.1, deskBtFor: () => null, deepTag: () => dx, deskTry: async (m, x) => { tries.push(x); return {}; } }, TL.tlMethods);
  const g = TL.tlSig(cols(51, fallBase, FALL), { k: 5, cap: 1.2 });
  const o = mk({ no: '4시간 내림 (증명됨)' }).tlFire('KRW-X', g, Date.now());
  assert.equal(o.live, false); assert.match(o.no, /증명됨/); assert.equal(tries.length, 0);
  mk({ half: true, tg: 0.3 }).tlFire('KRW-X', g, Date.now());
  assert.equal(tries.length, 1); assert.equal(tries[0].dsz, 0.5); assert.equal(tries[0].tg, 0.3);
});

test('검사 6: 추세선 x = 봉 시각 (거래 없는 분이 빠진 봉도 차트 선과 같은 값)', () => {
  const S1 = cols(51, fallBase, FALL);
  for (let i = 33; i < 51; i++) S1.t[i] += 6; // 32번 뒤 6분 빠짐
  const L = TL.fallLine(S1, 5, 49);
  assert.ok(Math.abs(L.slope - (10200 - 10300) / (S1.t[32] - S1.t[20])) < 1e-9, '분당 기울기');
  const ms = Array.from(S1.t, t => t * 60e3), pts = TL.lnPoints(ms, { p1: L.p1, t1: L.t1, p2: L.p2, t2: L.t2 });
  assert.ok(Math.abs(TL.lineAt(L, S1.t[50]) - pts.find(p => p[0] === 50)[1]) < 1e-6, '차트 선과 같음');
  const g = TL.tlSig(S1, { k: 5, cap: 1.2 });
  assert.ok(Math.abs(g.lv - +TL.lineAt(L, S1.t[50]).toFixed(4)) < 1e-6, '신호도 시각 기준 선');
});
