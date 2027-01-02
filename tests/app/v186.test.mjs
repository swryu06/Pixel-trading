// 🐘 v186 큰 코인 4시간 길: BTC·ETH·XRP·SOL 4시간 보유 신호 (그림자 기록 · 245분 뒤 채점 → 증명 뒤에만 회의)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const G = await import('../../app/js/biglane.js');
const F = await import('../../app/js/famcrit.js');
const L = await import('../../app/js/levers.js');
const B = await import('../../app/js/backup.js');
const U = await import('../../app/js/settingsui.js');
const SB = await import('../../app/js/scorebar.js');
const R = await import('../../app/js/risk.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const gauss = r => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
const dN = k => new Date(Date.parse('2026-11-01T00:00:00Z') + k * 86400e3).toISOString().slice(0, 10);
const bars = cl => cl.map((c, i) => ({ open: i ? cl[i - 1] : c, close: c, high: Math.max(c, i ? cl[i - 1] : c) * 1.002, low: Math.min(c, i ? cl[i - 1] : c) * 0.998 }));
const up60 = bars(Array.from({ length: 80 }, (_, i) => 100 * (1 + 0.003 * i) * (1 + (i % 2 ? 0.001 : -0.001))));
const dn60 = bars(Array.from({ length: 80 }, (_, i) => 100 * (1 - 0.003 * i)));
const rsi15 = bars([...Array.from({ length: 40 }, (_, i) => 100 + 0.1 * i), ...Array.from({ length: 6 }, (_, i) => 104 - 0.5 * (i + 1)), 101.2, 101.9, 102.8]);
const ema15 = bars([...Array.from({ length: 40 }, (_, i) => 100 + (i % 2 ? 0.05 : -0.05)), 99.9, 99.95, 99.97, 99.9, 100.3]);
const flat15 = bars(Array.from({ length: 45 }, (_, i) => 100 + 0.05 * i));

// ── ① 신호 ───────────────────────────────────────────────────────────────
(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('🐘 신호: 1시간 EMA20 > EMA50 · 값 > EMA20 + 15분 RSI 눌렸다 50 위 또는 EMA20 다시 위 · BTC 15분 급락 아님 · 봉 모자라면 short', () => {
  assert.deepEqual([...G.BIG_COINS].slice(0, 4), ['KRW-BTC', 'KRW-ETH', 'KRW-XRP', 'KRW-SOL']); assert.equal(G.BIG_COINS.length, 11); // 🐘 v190 11개
  const a = G.bigSignal(up60, rsi15, 0.1);
  assert.equal(a.ok, true); assert.equal(a.why, 'rsi'); assert.ok(a.rsiMin < 45 && a.rsi >= 50); assert.ok(a.atr > 0);
  const b = G.bigSignal(up60, ema15, 0);
  assert.equal(b.ok, true); assert.equal(b.why, 'ema');
  assert.equal(G.bigSignal(dn60, rsi15, 0.1).ok, false, '1시간 내림세');
  assert.equal(G.bigSignal(dn60, rsi15, 0.1).trend, false);
  assert.equal(G.bigSignal(up60, flat15, 0).ok, false, '눌림 없이 계속 오름 (쫓아가지 않음)');
  const d = G.bigSignal(up60, rsi15, -0.7); assert.equal(d.ok, false); assert.equal(d.dump, true, 'BTC 15분 −0.7% 면 안 봄');
  assert.equal(G.bigSignal(up60, rsi15, null).ok, true, 'BTC 모름 → 막지 않음');
  assert.equal(G.bigSignal(up60.slice(0, 40), rsi15, 0).why, 'short');
  assert.equal(G.bigSignal(up60, rsi15.slice(0, 20), 0).why, 'short');
  // 지표
  const e = G.emaSeries([1, 2, 3, 4, 5], 3); assert.equal(e[1], null); assert.equal(e[2], 2); assert.equal(e[3], 3); assert.equal(e[4], 4);
  const r = G.rsiSeries(Array.from({ length: 20 }, (_, i) => i)); assert.equal(r[13], null); assert.equal(r[19], 100);
  // 계획: 손절 max(0.8, 1.2×ATR) · 목표 max(1.2, 1.8×ATR) · 본전 +0.6% · 240분
  assert.deepEqual(G.bigPlan(0.3, 0.18), { sl: 0.8, tp: 1.2, be: 0.6, bt: 0.18, maxMin: 240 });
  assert.deepEqual(G.bigPlan(1, 0.2), { sl: 1.2, tp: 1.8, be: 0.6, bt: 0.2, maxMin: 240 });
});

// ── ② 채점 (되짚기) ───────────────────────────────────────────────────────
const T0 = Date.parse('2026-12-10T01:00:00Z'); // 한국 10:00
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const b5 = (k, o, h, l, c) => ({ t: kst(T0 + k * 300e3), open: o, high: h, low: l, close: c });
const flat = (n = 50, px = 100) => Array.from({ length: n }, (_, k) => b5(k, px, px * 1.001, px * 0.999, px));
const E = { at: T0 + 60e3, m: 'KRW-BTC', px: 100, sl: 0.8, tp: 1.2, be: 0.6, bt: 0.18 };
test('📏 되짚기: 같은 봉 손절·목표 둘 다 → 손절 먼저 · 들어간 봉은 손절만 · 본전 이동은 다음 봉부터 · 240분 정리 · 비용·👻 보정 뺌 · 봉 모자라면 null', () => {
  // 손절 먼저
  let bs = flat(); bs[3] = b5(3, 100, 101.5, 99, 100);
  let s = G.replay4h(E, bs, 0.18, 0.02);
  assert.equal(s.xw, 's'); assert.equal(s.g, -0.8); assert.equal(s.net, -1, '−0.8 − 비용 0.18 − 보정 0.02');
  // 들어간 봉(0)에서 목표가 닿아도 안 셈
  bs = flat(); bs[0] = b5(0, 100, 102, 99.9, 100);
  s = G.replay4h(E, bs, 0.18); assert.equal(s.xw, 'tm'); assert.equal(s.g, 0);
  // 들어간 봉의 손절은 셈
  bs = flat(); bs[0] = b5(0, 100, 100.1, 99, 100);
  assert.equal(G.replay4h(E, bs, 0.18).xw, 's');
  // 목표
  bs = flat(); bs[5] = b5(5, 100, 101.3, 99.9, 101);
  s = G.replay4h(E, bs, 0.18); assert.equal(s.xw, 't'); assert.equal(s.g, 1.2); assert.equal(s.net, 1.02);
  // 시가가 손절선 아래 (갭) → 시가에
  bs = flat(); bs[4] = b5(4, 98.5, 99, 98, 98.7);
  s = G.replay4h(E, bs, 0.18); assert.equal(s.xw, 's'); assert.equal(s.g, -1.5);
  // 본전 이동: +0.6% 닿은 봉에서 본전선 아래로 내려가도 그 봉은 원래 손절 → 다음 봉부터 본전 (+bt%)
  bs = flat(); bs[2] = b5(2, 100, 100.7, 99.95, 100.5); bs[3] = b5(3, 100.5, 100.5, 100.1, 100.1);
  s = G.replay4h(E, bs, 0.18); assert.equal(s.xw, 'b'); assert.equal(s.g, 0.18); assert.equal(s.net, 0, '본전(비용 포함) → net 0');
  // 240분 정리: 마지막 봉 종가
  bs = flat(); bs[48] = b5(48, 100, 100.5, 99.9, 100.4);
  s = G.replay4h(E, bs, 0.18); assert.equal(s.xw, 'tm'); assert.equal(s.g, 0.4); assert.equal(s.net, 0.22);
  // 240분 뒤 봉은 안 봄
  bs = flat(); bs[49] = b5(49, 100, 103, 99.9, 102.5);
  assert.equal(G.replay4h(E, bs, 0.18).xw, 'tm');
  // 봉 모자람
  assert.equal(G.replay4h(E, flat(30), 0.18), null);
  assert.equal(G.replay4h({ ...E, px: 0 }, flat(), 0.18), null);
});

// ── ③ 묶음 · 날짜 ─────────────────────────────────────────────────────────
test('🧺 묶음: 같은 코인 60분 안은 한 묶음 (이어지면 계속) · 다른 코인은 따로 · 날짜: 오늘 전 · 채점 대기 날에서 멈춤 · 규칙 버전(pv) 따로', () => {
  const at = T0, m = 60e3;
  const log = [
    { at, m: 'KRW-BTC', net: 1, pv: 1 }, { at: at + 30 * m, m: 'KRW-BTC', net: 0, pv: 1 }, { at: at + 80 * m, m: 'KRW-BTC', net: -1, pv: 1 }, // 이어짐 (30 · 50분)
    { at: at + 200 * m, m: 'KRW-BTC', net: 2, pv: 1 }, // 새 묶음
    { at: at + 10 * m, m: 'KRW-ETH', net: 0.5, pv: 1 },
    { at: at + 20 * m, m: 'KRW-SOL', pv: 1 }, // 채점 전 → 묶음에 안 셈
  ];
  const c = G.bigClusters(log);
  assert.deepEqual(c.map(x => [x.m, x.n, x.x]), [['KRW-BTC', 3, 0], ['KRW-ETH', 1, 0.5], ['KRW-BTC', 1, 2]]);
  // 날짜: 다음 날엔 그날이 닫히지만 채점 대기(KRW-SOL)가 있으면 멈춤
  const now = T0 + 86400e3;
  assert.deepEqual(G.bigDays(log, now), []);
  log[5].x = 1; // 못 채점 → 닫힘
  assert.deepEqual(G.bigDays(log, now), [{ d: '2026-12-10', xs: [0, 0.5, 2] }]);
  assert.deepEqual(G.bigDays(log, T0 + 3600e3), [], '오늘은 안 닫음');
  assert.deepEqual(G.bigDays(log, now, 2), [], '다른 규칙 버전은 안 셈');
});

// ── ④ 증명 ───────────────────────────────────────────────────────────────
function world(seed, mu, sd, per, D) {
  const r = rng(seed), days = [];
  for (let k = 0; k < D; k++) days.push({ d: dN(k), xs: Array.from({ length: per }, () => mu + sd * gauss(r)) });
  let s = null;
  for (let k = 1; k <= D; k++) { const o = G.bigStep(s, days.slice(0, k), Date.parse(dN(k)) + 3600e3); s = o.s; if (o.change?.kind === 'open') return k; }
  return 0;
}
test('🎲 가짜 세계(차이 0) 30일 · 하루 묶음 3개: 운으로 켜질 확률 ≤ 5% · 진짜 +0.4%/거래 (σ 1%) 는 40일 안 대부분 켜짐', () => {
  F.setFamK(null);
  const W = 300;
  let n = 0; for (let w = 0; w < W; w++) if (world(500 + w, 0, 1, 3, 30)) n++;
  assert.ok(n / W <= 0.05, `가짜 ${n}/${W}`);
  let p = 0; const at = [];
  for (let w = 0; w < W; w++) { const k = world(9000 + w, 0.4, 1, 3, 40); if (k) { p++; at.push(k); } }
  assert.ok(p / W >= 0.7, `진짜 ${p}/${W}`);
  assert.ok(Math.min(...at) >= G.BIG.minDays, '8일 전엔 안 켜짐');
});
test('🔒 증명 조건: 8일↑ · 묶음 20↑ · 평균 + · t ≥ 기준 · 앞·뒤 절반 + · 2번 연속 · 켤 때 K 고정 (heldCrit)', () => {
  const good = Array.from({ length: 10 }, (_, k) => ({ d: dN(k), xs: [0.5, 0.7, 0.6] }));
  const P = G.bigProof(good);
  assert.equal(P.B, 10); assert.equal(P.n, 30); assert.equal(P.ok, true); assert.ok(P.t >= P.crit);
  assert.equal(G.bigProof(good.slice(0, 7)).ok, false, '7일');
  assert.equal(G.bigProof(good.map(x => ({ ...x, xs: x.xs.slice(0, 1) }))).ok, false, '묶음 10개');
  const bad1 = good.map((x, k) => (k < 5 ? { ...x, xs: [-0.1, -0.2, 0] } : { ...x, xs: [1.5, 1.6, 1.4] }));
  assert.equal(G.bigProof(bad1).h1 < 0, true); assert.equal(G.bigProof(bad1).ok, false, '앞 절반 −');
  // 2번 연속
  let o = G.bigStep(null, good.slice(0, 9), Date.parse(dN(9)) + 3600e3);
  assert.equal(o.change, null); assert.equal(o.s.up, 1);
  assert.equal(G.bigStep(o.s, good.slice(0, 9), Date.parse(dN(9)) + 7200e3).change, null, '같은 날짜로 다시 봐도 안 셈');
  F.setFamK(12);
  o = G.bigStep(o.s, good, Date.parse(dN(10)) + 3600e3);
  assert.equal(o.change.kind, 'open'); assert.equal(o.s.open, true); assert.equal(o.s.k, 12, '켤 때 K');
  // 켜진 동안 K 가 바뀌어도 켤 때 K 로 봄
  F.setFamK(3);
  assert.equal(G.bigCrit(10, 12), F.heldCrit(10, SB.barCrit, 1, 12));
  assert.ok(G.bigCrit(10, 12) > G.bigCrit(10, 3));
  assert.equal(G.bigCrit(10), F.riskCrit(10, SB.barCrit, 1));
  F.setFamK(null);
  assert.equal(G.bigSizeOf(o.s), 0.5); assert.equal(G.bigSizeOf({ open: true, full: true }), 1); assert.equal(G.bigSizeOf({}), 1);
});
test('🧪 시험 기간: 켠 뒤 5일 평균 + 면 보통 크기 · − 면 닫힘(cut) → 그 뒤 날짜로만 다시 · 증명이 풀려도 닫힘', () => {
  const good = Array.from({ length: 10 }, (_, k) => ({ d: dN(k), xs: [0.5, 0.7, 0.6] }));
  let s = { open: true, full: false, up: 0, seen: dN(9), from: dN(9), at: 1, mode: 'auto', k: 17 };
  // 켠 뒤 5일 평균 − → 닫힘
  const neg = [...good, ...Array.from({ length: 5 }, (_, k) => ({ d: dN(10 + k), xs: [-0.05, -0.1, 0.05] }))];
  let o = G.bigStep(s, neg, Date.parse(dN(15)) + 3600e3);
  assert.equal(o.change.kind, 'close'); assert.equal(o.change.why, 'probation'); assert.equal(o.s.cut, dN(14)); assert.equal(o.s.open, false);
  // cut 뒤 날짜만 다시 셈
  const P = G.bigProof(neg, o.s.cut); assert.equal(P.B, 0);
  // + 면 보통 크기
  const pos = [...good, ...Array.from({ length: 5 }, (_, k) => ({ d: dN(10 + k), xs: [0.5, 0.6, 0.4] }))];
  o = G.bigStep({ ...s }, pos, Date.parse(dN(15)) + 3600e3);
  assert.equal(o.change.kind, 'full'); assert.equal(o.s.full, true);
  // 증명 풀림 (나쁜 날 많아짐) → 닫힘
  const sour = [...good, ...Array.from({ length: 12 }, (_, k) => ({ d: dN(10 + k), xs: [-1, -0.8, -1.2] }))];
  o = G.bigStep({ ...s, full: true }, sour, Date.parse(dN(22)) + 3600e3);
  assert.equal(o.change.kind, 'close');
  assert.match(G.bigText({ ...o.change, mode: 'auto' }), /🐘 큰 코인 4시간 길 끔/);
});
test('⚙ 끔 → 열림·증명 지움 (cut 은 남김) · 💽 큰 저장소를 못 연 동안(bigHold)·🪟 보기만 창은 날짜를 안 닫음 · 그림자에서 자동으로 바꾸면 시험 기간 다시', () => {
  mem.clear();
  S.save(G.STATE_KEY, { pv: 1, g: { open: true, up: 0, cut: '2026-11-03', mode: 'auto', full: true } });
  assert.equal(G.bigProofTick({ bigLane: 'off' }), null);
  assert.deepEqual(G.bigState().g, { cut: '2026-11-03' });
  S.storeIssue.bigHold = 'ro';
  try { assert.equal(G.bigProofTick({ bigLane: 'auto' }), null); } finally { S.storeIssue.bigHold = ''; }
  S.storeIssue.bigHold = 'idb';
  try { assert.equal(G.bigProofTick({ bigLane: 'auto' }), null); } finally { S.storeIssue.bigHold = ''; }
  const g = { open: true, full: true, mode: 'shadow' };
  assert.equal(G.bigSync(g, 'auto', '2026-12-01'), true); assert.equal(g.full, false); assert.equal(g.from, '2026-12-01');
  assert.equal(G.liveOpen('auto', { open: true, mode: 'auto' }), true);
  assert.equal(G.liveOpen('shadow', { open: true, mode: 'shadow' }), false);
  assert.equal(G.liveOpen('auto', { open: false, mode: 'auto' }), false);
});

// ── ⑤ 회의 고르기 · 몫 ────────────────────────────────────────────────────
test('🎯 회의 고르기: 신선(5분) · 같은 코인 60분 · 보유·유의·막힌 코인 빼고 · 반납까지 240분 안 남으면 안 엶', () => {
  const now = T0, plan = G.bigPlan(0.5, 0.18);
  const q = [{ at: now - 6 * 60e3, m: 'KRW-BTC', plan }, { at: now - 60e3, m: 'KRW-ETH', plan }, { at: now, m: 'KRW-XRP', plan }, { at: now, m: 'KRW-SOL', plan }];
  assert.equal(G.bigQPick(q, { now }).pick.m, 'KRW-ETH', '6분 지난 BTC 버림');
  assert.equal(G.bigQPick(q, { now, held: new Set(['KRW-ETH']) }).pick.m, 'KRW-XRP');
  assert.equal(G.bigQPick(q, { now, cool: { 'KRW-ETH': now - 30 * 60e3 } }).pick.m, 'KRW-XRP');
  assert.equal(G.bigQPick(q, { now, cool: { 'KRW-ETH': now - 61 * 60e3 } }).pick.m, 'KRW-ETH');
  assert.equal(G.bigQPick(q, { now, warn: new Set(['KRW-ETH', 'KRW-XRP']) }).pick.m, 'KRW-SOL');
  assert.equal(G.bigQPick(q, { now, blockOf: m => (m !== 'KRW-SOL' ? 'x' : '') }).pick.m, 'KRW-SOL');
  const t = G.bigQPick(q, { now, left: 239 }); assert.equal(t.pick, null); assert.equal(t.why, 'time');
  assert.equal(G.bigQPick(q, { now, left: 240 }).pick.m, 'KRW-ETH');
});
test('🚫 겹쳐 안 삼: 🐘 로 연 회의의 그 코인만 · 다른 길(🎯 · 🤝 · 🏆 · 🌫 · 🎲 · 🔍 · ⭐ · 맛보기 · 작전)이나 가진 코인이면 아무것도 안 붙임', () => {
  const plan = G.bigPlan(0.5, 0.18), focus = [{ market: 'KRW-BTC', name: '비트코인', big: plan }];
  const r = { market: 'KRW-BTC' };
  assert.deepEqual(G.bigOwns(r, focus, 'big'), plan);
  assert.equal(G.bigOwns(r, focus, 'news'), null);
  assert.equal(G.bigOwns({ market: 'KRW-ETH' }, focus, 'big'), null);
  assert.equal(G.bigOwns(r, focus, 'big', true), null, '가진 코인 (더 사기)');
  for (const k of ['evIn', 'cbIn', 'pkIn', 'gray', 'lr', 'extra', 'sizeX', 'forceProbe']) assert.equal(G.bigOwns({ ...r, [k]: 1 }, focus, 'big'), null, k);
  assert.equal(G.bigOwns({ ...r, via: 'rescue' }, focus, 'big'), null);
  assert.equal(G.bigOwns({ ...r, via: 'wait' }, focus, 'big'), null, '대기 작전 채움');
  assert.equal(G.bigOwns({ ...r, pick: { via: 'rescue' } }, focus, 'big'), null);
  // 크기: 넓은 손절이면 같은 손실 한도가 되게 줄임
  const z = G.bigSize({ krw: 100000, stopPct: 0.7 }, { sl: 1.2, tp: 1.8 }, 0.18);
  assert.equal(z.krw, Math.floor(100000 * 0.88 / 1.38)); assert.equal(z.stopPct, 1.2); assert.equal(z.targetPct, 1.8);
  assert.equal(G.bigSize({ krw: 100000, stopPct: 1.2 }, { sl: 0.8, tp: 1.2 }, 0.18).krw, 100000, '좁으면 안 늘림');
});

// ── ⑥ 4시간 계획 매도 ─────────────────────────────────────────────────────
test('🕓 4시간 계획 매도: 목표 → target · 240분 → time · +0.6% 넘으면 손절선을 본전(비용 포함)으로 · 손절 · 4시간 계획 없는 보유는 예전 그대로', () => {
  const cfg = { feePct: 0.04, slippagePct: 0.05, style: 'scalp' }, now = T0, PH = { phase: 'trade' };
  const mk = (o = {}) => ({ market: 'KRW-BTC', scalp: true, entry: 100, initStop: 99.2, stop: 99.2, target: 101.2, openedAt: now, big4: { sl: 0.8, tp: 1.2, be: 0.6, bt: 0.18, maxMin: 240 }, maxMin: 240, ...o });
  assert.equal(R.checkExit(mk(), 101.3, PH, cfg, now + 60e3), 'target');
  assert.equal(R.checkExit(mk(), 99.1, PH, cfg, now + 60e3), 'stop');
  assert.equal(R.checkExit(mk(), 100.2, PH, cfg, now + 239 * 60e3), '', '4시간 안: 스캘핑 시간 정리(scalptime·scalpmax) 안 함');
  assert.equal(R.checkExit(mk(), 100.2, PH, cfg, now + 240 * 60e3), 'time');
  const p = mk(); assert.equal(R.checkExit(p, 100.65, PH, cfg, now + 60e3), 'trail'); assert.equal(+p.stop.toFixed(4), 100.18);
  assert.equal(R.checkExit(p, 100.65, PH, cfg, now + 120e3), '', '한 번만');
  assert.equal(R.checkExit(p, 100.1, PH, cfg, now + 180e3), 'stop', '본전선 아래 → 손절');
  // 4시간 계획 없는 스캘핑 보유: 예전 scalpExit 그대로 (240분 넘으면 scalpmax 등)
  const n = mk({ big4: undefined, maxMin: undefined });
  assert.notEqual(R.checkExit(n, 100.2, PH, cfg, now + 240 * 60e3), 'time');
  assert.notEqual(R.checkExit(n, 100.2, PH, cfg, now + 240 * 60e3), '');
});

// ── ⑦ 엔진 ───────────────────────────────────────────────────────────────
async function engine(px = 1000) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : k === 'log' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, driftWait: false, waitEntry: false, confirmEntry: false, chaseWait: false, autopsy: false, splitBuy: false, strongExit: false, exitPick: false, dangerSize: false, agreeSize: false, bigLane: 'auto' });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 400, end: 1260, kst: { date: e.st.day.date, min: 900 } });
  const calls = [];
  e.api = {
    ticker: async m => { calls.push('ticker'); return [].concat(m).map(x => ({ market: x, trade_price: px, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })); },
    candles: async (m, u) => { calls.push(`${m}:${u}`); return [{ candle_date_time_kst: '2026-01-01T00:00:00', opening_price: 1, high_price: 1, low_price: 1, trade_price: 1, candle_acc_trade_volume: 1 }]; }, // 🐘 v190 봉 하나 (빈 봉 = 빗썸에 없는 코인) orderbook: async () => [], warnings: async () => [],
  };
  return { e, said, calls };
}
const res = (o = {}) => ({
  market: 'KRW-AAA', name: '에이', regime: 'risk_on', decision: 'BUY', need: 2,
  pick: { market: 'KRW-AAA', name: '에이', seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7, weather: { tier: 'clear', mult: 1, word: '맑음', pctile: 20, hours: 70 } }, sf: { m5: { atrPct: 0.4 } }, f: { atrPct: 1 } },
  plan: { stop_price: 993, target_price: 1012 }, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: 90 },
  zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {}, ...o,
});
const openSt = (o = {}) => S.save(G.STATE_KEY, { pv: G.BIG_V, g: { open: true, full: false, mode: 'auto', at: 1, k: 17, look: { day: '2026-12-20', B: 9, n: 25, m: 0.3, t: 5, crit: 4.5 }, ...o } });
const clean = () => { mem.clear(); S.storeIssue.bigHold = ''; S.save('journal', []); G._resetBigCache(); };
const plan = G.bigPlan(0.5, 0.18);
// 스캔 봉처럼 시각 붙이기: 모두 닫힌 봉 (마지막 봉이 at 전에 끝남) + 만들어지는 봉 하나 (빼야 함)
const kstOf = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const stamp = (cs, unit, at) => { const u = unit * 60e3, end = Math.floor(at / u) * u; return [...cs.map((b, i) => ({ ...b, t: kstOf(end - (cs.length - i) * u) })), { ...cs.at(-1), close: cs.at(-1).close * 0.9, low: cs.at(-1).close * 0.89, t: kstOf(end) }]; };
const seeBtc = t => G.bigSeen('KRW-BTC', stamp(rsi15, 15, t), stamp(up60, 60, t), t);

test('🎯 앞당긴 회의: 증명 + ⚙ 자동 + ⚡스캘핑일 때만 · big 표시 · 그림자·닫힘·🪟 보기만·반납 4시간 안이면 안 엶', async () => {
  clean();
  let { e } = await engine();
  const q = () => [{ at: Date.now(), m: 'KRW-BTC', plan }];
  e.bigQ = q(); assert.equal(e.bigEarly(), null, '증명 전');
  assert.deepEqual(e.bigQ, [], '닫혀 있으면 줄 비움');
  openSt();
  e.bigQ = q();
  const r = e.bigEarly();
  assert.equal(r.kind, 'big'); assert.equal(r.who, 'SIM'); assert.equal(r.focus[0].market, 'KRW-BTC'); assert.deepEqual(r.focus[0].big, plan);
  assert.match(r.text, /4시간 계획/);
  assert.ok(e.st.bigCool['KRW-BTC'] > 0);
  e.bigQ = q(); assert.equal(e.bigEarly(), null, '같은 코인 60분');
  ({ e } = await engine()); e.cfg.bigLane = 'shadow'; e.bigQ = q(); assert.equal(e.bigEarly(), null, '⚙ 그림자');
  ({ e } = await engine()); e.cfg.style = 'swing'; e.bigQ = q(); assert.equal(e.bigEarly(), null, '스윙');
  ({ e } = await engine()); e.ph = () => ({ phase: 'trade', minutesLeft: 200, end: 1260, kst: { date: e.st.day.date, min: 900 } }); e.bigQ = q(); assert.equal(e.bigEarly(), null, '반납까지 4시간 안');
  ({ e } = await engine()); S.storeIssue.bigHold = 'ro';
  try { e.bigQ = q(); assert.equal(e.bigEarly(), null, '🪟 보기만'); assert.equal(await e.bigTick(), null); } finally { S.storeIssue.bigHold = ''; }
  // 엔진 연결 (소스)
  const eng = read('app/js/engine.js');
  assert.match(eng, /this\.themeEarly\?\.\(Date\.now\(\)\) \|\| this\.bigEarly\?\.\(Date\.now\(\)\)/);
  assert.match(read('app/js/engine-watch.js'), /const bg = this\.bigEarly\?\.\(now\); if \(bg\) return bg;/);
  assert.match(eng, /p\.bigNote = BIG_NOTE/);
  assert.match(eng, /\.\.\.\(bigM\?\.has\(b\.market\) \? \{ big: 1 \} : \{\}\)/);
  assert.match(read('app/js/agents.js'), /p\.bigNote \? \{ plan4h: p\.bigNote \}/);
  assert.equal(G.BIG_NOTE, '🐘 큰 코인 4시간 길 (증명됨): 4시간 보유 계획');
});

test('🛒 🐘 회의로 산 것만 4시간 계획 (big4 · 240분) · 처음 5일 ×0.5 · ×1.5 없음 · 다른 길·보통 회의는 그대로', async () => {
  clean(); openSt();
  const big = { market: 'KRW-AAA', name: '에이', big: { ...plan, sl: 1.2, tp: 1.8 } };
  const a = await engine(); a.e.via = 'big'; a.e.focus = [big];
  assert.equal(await a.e.propose(res()), 'buy');
  const p = a.e.st.positions[0];
  assert.ok(p, a.said.join('\n'));
  assert.deepEqual(p.big4, big.big); assert.equal(p.maxMin, 240);
  assert.ok(Math.abs(p.target / p.entry - 1.018) < 0.002, `목표 ${p.target / p.entry}`);
  assert.ok(Math.abs(p.stop / p.entry - 0.988) < 0.002, `손절 ${p.stop / p.entry}`);
  assert.ok(a.said.some(t => /🐘 큰 코인 4시간 길 시험 기간/.test(t)), a.said.join('\n'));
  // 같은 회의, 보통 크기 (시험 기간 끝)
  clean(); openSt({ full: true });
  const b = await engine(); b.e.via = 'big'; b.e.focus = [big];
  assert.equal(await b.e.propose(res()), 'buy');
  const q = b.e.st.positions[0];
  assert.ok(Math.abs(p.cost / q.cost - 0.5) < 0.03, `×0.5: ${p.cost} / ${q.cost}`);
  // 보통 회의 (via 없음) → 4시간 계획 안 붙음
  clean(); openSt();
  const c = await engine();
  assert.equal(await c.e.propose(res()), 'buy');
  assert.equal(c.e.st.positions[0].big4, undefined); assert.ok(!c.said.some(t => /🐘/.test(t)));
  // 다른 길로 들어온 후보 (🎯) → 🐘 몫 아님
  clean(); openSt();
  const d = await engine(); d.e.via = 'big'; d.e.focus = [big]; d.e.evLive = () => true;
  await d.e.propose(res({ evIn: 1 }));
  assert.equal(d.e.st.positions[0]?.big4, undefined, '겹쳐 안 삼');
  // 소스: ×1.5 없음 (riskShrink) · 대기 작전 없음 · 거래 기록 big:1
  const eng = read('app/js/engine.js');
  assert.match(eng, /const cx = scalp && !res\.extra && !res\.bigIn \? this\.comboFor/);
  assert.match(eng, /if \(res\.bigIn\) o = \{ \.\.\.o, noWait: true \};/);
  assert.match(eng, /big4 \? \{ big: 1 \}/);
});

test('🚪 회의 중에 🐘 길이 꺼지면 안 삼 (gateGone · ×1 로 사지 않음)', async () => {
  clean(); openSt();
  const big = { market: 'KRW-AAA', name: '에이', big: plan };
  const a = await engine(); a.e.via = 'big'; a.e.focus = [big]; a.e.bigLive = () => false;
  assert.equal(await a.e.propose(res()), 'block');
  assert.equal(a.e.st.positions.length, 0);
  assert.ok(a.said.some(t => /🐘 큰 코인 4시간 길이 회의 중에 꺼지거나 닫힘/.test(t) && /4시간 계획 후보라/.test(t)), a.said.join('\n'));
  // ⚙ 를 그림자로 바꿔도 같음
  const b = await engine(); b.e.via = 'big'; b.e.focus = [big]; b.e.cfg.bigLane = 'shadow';
  assert.equal(await b.e.propose(res()), 'block');
});

test('📡 요청 예산: 스캔 봉이 있으면 요청 0 · 없으면 코인마다 30분에 한 번 (봉 2번) · 15분에 한 번만 봄 · 켜졌을 때만 회의 줄 · 그림자는 기록만', async () => {
  clean();
  const { e, calls } = await engine();
  const t = Date.now();
  // 스캔이 받은 봉 (BTC 신호 · 나머지는 없음 → 직접 받기 · 빈 봉이라 신호 없음)
  seeBtc(t);
  e.polls = [{ at: t, px: { 'KRW-BTC': 102.8 } }];
  assert.equal(await e.bigWatch(t), 1);
  assert.deepEqual(calls.filter(c => c.startsWith('KRW-BTC')), [], 'BTC 는 스캔 봉 · 값은 폴링');
  assert.equal(calls.filter(c => /:(60|15)$/.test(c)).length, 6, 'ETH · XRP · SOL 직접 (2번씩 · 🐘 v190 한 틱에 3개 코인까지)');
  assert.equal(e.bigReqN(t), 6);
  const lg = G.bigLog(); assert.equal(lg.length, 1); assert.equal(lg[0].m, 'KRW-BTC'); assert.equal(lg[0].px, 102.8); assert.equal(lg[0].w, 'rsi'); assert.ok(lg[0].sl >= 0.8 && lg[0].tp >= 1.2 && lg[0].bt > 0);
  assert.equal(e.bigQ, undefined, '증명 전: 회의 줄 없음');
  // 15분 안 다시 → 아무것도 안 봄
  // 🐘 v190: 다음 틱엔 다음 3개 코인 (DOGE · ADA · TRX) · 받은 코인은 30분 안 다시 안 받음
  assert.equal(await e.bigWatch(t + 5 * 60e3), 0); assert.equal(calls.length, 12);
  assert.deepEqual(calls.slice(6).filter(c => c.endsWith(':60')), ['KRW-DOGE:60', 'KRW-ADA:60', 'KRW-TRX:60']);
  // 16분 뒤: BTC 는 스캔 봉이 20분 안이라 다시 봄 (요청 0) · 다음 3개 (LINK · AVAX · BCH)
  assert.equal(await e.bigWatch(t + 16 * 60e3), 0, '같은 봉 묶음은 두 번 안 봄 (🔧 v186 검사)'); assert.equal(calls.length, 18);
  seeBtc(t + 14 * 60e3);
  assert.equal(await e.bigWatch(t + 17 * 60e3), 1, 'BTC 다시 봄 (새 스캔 봉 · 요청 0)');
  assert.deepEqual(calls.slice(18), ['ticker', 'KRW-SUI:60', 'KRW-SUI:15'], '값(폴링·봉)이 3분·2분 넘게 지나면 ticker 한 번만 (셈) · 남은 SUI'); assert.equal(e.bigReqN(t + 17 * 60e3), 21);
  assert.equal(await e.bigWatch(t + 20 * 60e3), 0); assert.equal(calls.length, 21, '11개 다 받은 뒤엔 30분까지 요청 없음');
  // 31분 뒤 → 다시 직접 받음
  const n0 = calls.length; await e.bigWatch(t + 31 * 60e3); assert.ok(calls.length - n0 >= 6);
  // 켜지면 회의 줄
  clean(); openSt();
  const k = await engine(); seeBtc(t); k.e.polls = [{ at: t, px: { 'KRW-BTC': 102.8 } }];
  await k.e.bigWatch(t);
  assert.equal(k.e.bigQ?.length, 1); assert.equal(k.e.bigQ[0].m, 'KRW-BTC');
  // 유의 코인은 안 봄
  clean(); const w = await engine(); seeBtc(t); G.bigWarnSeen(['KRW-BTC'], t); w.e.polls = [{ at: t, px: { 'KRW-BTC': 102.8 } }];
  await w.e.bigWatch(t); assert.equal(G.bigLog().length, 0);
});

test('📏 채점 틱: 245분 뒤 · 3건씩 · 3번 못 하면 닫음 · 7일 넘으면 닫음 (🔧 v186 검사: 24시간 → 7일)', async () => {
  clean();
  const { e } = await engine();
  const now = Date.now();
  G.logBig([{ at: now - 250 * 60e3, m: 'KRW-BTC', px: 100, sl: 0.8, tp: 1.2, be: 0.6, bt: 0.18 }, { at: now - 100 * 60e3, m: 'KRW-ETH', px: 100 }, { at: now - 8 * 86400e3, m: 'KRW-SOL', px: 100 }, { at: now - 25 * 3600e3, m: 'KRW-XRP', px: 100 }]);
  assert.equal(G.bigDue(now).length, 2, '25시간 지난 것도 채점 (지난 봉)');
  await e.bigScore(now); // 봉이 빈 배열 → 못 함 (tries 1)
  let l = G.bigLog(); assert.equal(l.find(x => x.m === 'KRW-SOL').x, 1); assert.equal(l.find(x => x.m === 'KRW-BTC').tries, 1);
  await e.bigScore(now); await e.bigScore(now);
  l = G.bigLog(); assert.equal(l.find(x => x.m === 'KRW-BTC').x, 1, '3번 못 하면 닫음');
  // 봉이 있으면 채점
  clean();
  const z = await engine(); const at = T0 + 60e3;
  z.e.api.candles = async () => flat(50).map(b => ({ candle_date_time_kst: b.t, opening_price: b.open, high_price: b.high, low_price: b.low, trade_price: b.close, candle_acc_trade_volume: 1 }));
  G.logBig([{ at, m: 'KRW-BTC', px: 100, sl: 0.8, tp: 1.2, be: 0.6, bt: 0.18 }]);
  await z.e.bigScore(at + 250 * 60e3);
  const s = G.bigLog()[0]; assert.equal(s.xw, 'tm'); assert.ok(s.net < 0, '비용 뺌');
});

// ── ⑧ 화면 · 설정 · 저장 ─────────────────────────────────────────────────
test('📋 장치 줄 (시완 · 더 삼 · 📋 · 칸 1) · FAM.all 17 · ⚙ FIELDS 증명 묶음 · 💾 LEVER_KEYS · 💽 IDB_KEYS · GUARD_LABEL · 카드 · 칩 · SW · README', () => {
  mem.clear();
  assert.equal(F.FAM.all, 25); assert.ok(L.FAM_KEYS.includes('bigLane')); assert.equal(L.FAM_KEYS.length, F.FAM.all);
  const row = c => L.leverRows(c).find(r => r.key === 'bigLane');
  assert.equal(row({}).ko, '🐘 큰 코인 4시간'); assert.equal(row({}).who, 'SIM'); assert.equal(row({}).whoKo, '시완'); assert.equal(row({}).kind, 'buy-more'); assert.equal(row({}).fam, true); assert.equal(row({}).m, 1);
  assert.equal(row({}).state, 'wait'); assert.equal(row({ bigLane: 'shadow' }).state, 'shadow'); assert.equal(row({ bigLane: 'off' }).state, 'off');
  openSt(); assert.equal(row({}).state, 'open');
  S.save(G.STATE_KEY, { g: { cut: '2026-12-01' } }); assert.equal(row({}).state, 'closed');
  assert.equal(U.FIELDS.bigLane[0], 'proof');
  assert.equal(S.DEFAULT_SETTINGS.bigLane, 'auto');
  assert.ok(B.LEVER_KEYS.includes('bigLog') && B.LEVER_KEYS.includes('bigState'));
  assert.ok(S.IDB_KEYS.includes('bigLog'));
  assert.equal(S.GUARD_LABEL.bigLog, '🐘 큰 코인 4시간 기록');
  assert.equal(G.LOG_KEY, 'bigLog');
  // 카드
  mem.clear();
  G.logBig([{ at: T0, m: 'KRW-BTC', px: 100, net: 0.5 }, { at: T0 + 1, m: 'KRW-BTC', px: 100, net: -0.3 }, { at: T0 + 2, m: 'KRW-ETH', px: 100 }]);
  const h = G.bigCard({ cfg: {}, names: { 'KRW-BTC': '비트코인' }, now: T0 + 3600e3, req: 4 });
  assert.match(h, /비트코인/); assert.match(h, /50%/); assert.match(h, /\+0\.1%/); assert.match(h, /기록만 \(그림자\)/); assert.match(h, /빗썸 요청 4번/); assert.match(h, /신호가 드물 수/);
  assert.match(G.bigCard({ cfg: { bigLane: 'off' } }), /⚙ 꺼짐/);
  assert.equal(G.bigKit({ bigLane: 'off' })[0], '⚙ 끔');
  // 화면 연결 (소스)
  assert.match(read('app/index.html'), /<div id="bigcard"><\/div>/);
  assert.match(read('app/index.html'), /<select name="bigLane"><option value="auto">/);
  const main = read('app/js/main.js');
  assert.match(main, /f\.elements\.bigLane\.value = BIG_MODES\.includes\(c\.bigLane\)/);
  assert.match(main, /c\.bigLane = BIG_MODES\.includes\(v\) \? v : 'auto'/);
  assert.match(main, /\$\('#bigcard'\)/);
  assert.match(read('app/js/owner.js'), /bigcard: 'big'/);
  assert.match(read('app/js/kit.js'), /add\('big', '🐘 큰 코인 4시간', \(\) => bigKit\(c\)\)/);
  assert.match(read('app/js/jobs.js'), /big: \{ label: '🐘 큰 코인 4시간', kit: 'big' \}/);
  assert.match(read('app/js/journal.js'), /big: '🐘 큰 코인 4시간'/);
  const sw = read('app/sw.js');
  assert.match(sw, /const V = 'pt-v228.289'/); assert.match(sw, /'js\/biglane\.js'/);
  const md = read('app/README.md');
  assert.match(md, /## 🐘 v186 큰 코인 4시간 길/); assert.match(md, /최소 약 10일/); assert.match(md, /신호가 드물 수 있어요/);
});

// ── 🔧 v186 검사 반영 ──────────────────────────────────────────────────────
const bigPos = (o = {}) => ({ id: 'b1', market: 'KRW-BTC', name: '비트코인', scalp: true, mode: 'dry', qty: 1, entry: 100, cost: 100, stop: 98.8, initStop: 98.8, target: 101.8, openedAt: Date.now(), big4: { sl: 1.2, tp: 1.8, be: 0.6, bt: 0.18, maxMin: 240 }, maxMin: 240, ...o });
test('🔧 빠른 감시: 🐘 4시간 계획 보유는 목표가에서 매도 회의 없이 바로 익절 · 보통 스캘핑은 예전대로 회의', async () => {
  clean();
  const { e, said } = await engine();
  const met = [], closed = [];
  e.sellMeeting = async (p, why) => { met.push(why); }; e.close = async (p, why, px) => { closed.push([why, px]); };
  const p = bigPos(); e.st.positions = [p];
  await e.fastCheck(p, 101.9);
  assert.deepEqual(met, [], '🐘 는 매도 회의 안 엶');
  assert.deepEqual(closed, [['target', 101.9]]); assert.ok(said.some(t => /🐘.*목표가 도달/.test(t)));
  await e.fastCheck(p, 101); assert.deepEqual(met, []); assert.equal(closed.length, 1, '목표 아래 → 아무것도 안 함');
  const n = bigPos({ id: 'n1', big4: undefined, maxMin: undefined }); e.st.positions = [n];
  await e.fastCheck(n, 101.9); await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(met, ['target'], '보통 스캘핑은 그대로 회의');
});

test('🔧 🐘 보유에 보통 회의가 ➕ 더 사면 4시간 계획을 지움 (보통 스캘핑 규칙으로)', async () => {
  clean(); openSt();
  const { e, said } = await engine(100);
  const p = bigPos({ openedAt: Date.now() - 30 * 60e3 }); e.st.positions = [p]; e.prices['KRW-BTC'] = 100;
  const r = await e.propose(res({ market: 'KRW-BTC', name: '비트코인', pick: { ...res().pick, market: 'KRW-BTC', name: '비트코인', ticker: { price: 100 } }, plan: { stop_price: 99.3, target_price: 101.2 } }));
  assert.equal(r, 'buy', said.join('\n'));
  const q = e.st.positions.find(x => x.market === 'KRW-BTC');
  assert.ok(q.qty > 1, '➕ 더 삼');
  assert.equal(q.big4, undefined); assert.equal(q.maxMin, undefined);
  assert.notEqual(R.checkExit(q, 100.1, { phase: 'trade', minutesLeft: 400 }, e.cfg, Date.now() + 200 * 60e3), '', '스캘핑 시간 정리로 돌아옴');
});

test('🔧 화면 꺼진 동안: 🐘 목표가를 찍었으면 계획대로 정리 · +0.6% 만 넘었으면 손절선을 계획 본전(+bt%)으로', async () => {
  clean();
  const { e } = await engine();
  const closed = []; e.close = async (p, why, px) => { closed.push([p.id, why, px]); };
  const from = Date.now() - 30 * 60e3;
  const cs = hi => Array.from({ length: 30 }, (_, i) => ({ candle_date_time_kst: kstOf(from + i * 60e3), opening_price: 100, high_price: i === 10 ? hi : 100.1, low_price: i > 10 ? lowAfter : 99.9, trade_price: 100 })); // 📵 v200: 최고가 뒤 최저가가 본전 아래면 팖 (아래 끝)
  let hiNow = 102, lowAfter = 100.3;
  e.api.candles = async () => cs(hiNow);
  const a = bigPos(); e.st.positions = [a];
  await e.catchUp(from, 30 * 60e3, [{ market: 'KRW-BTC', trade_price: 100.5 }]);
  assert.deepEqual(closed, [['b1', 'target', 100.5]]);
  hiNow = 100.7; const b = bigPos({ id: 'b2' }); e.st.positions = [b];
  await e.catchUp(from, 30 * 60e3, [{ market: 'KRW-BTC', trade_price: 100.4 }]);
  assert.equal(closed.length, 1); assert.equal(+b.stop.toFixed(4), 100.18, '계획 본전 (BE+ 아님)'); assert.equal(b.beDone, true);
  lowAfter = 99.9; const c = bigPos({ id: 'b3', openedAt: from - 60e3 }); /* 🔧 v200 검사: 꺼지기 전에 산 보유 (산 뒤 봉만 봄) */ e.st.positions = [c]; // 📵 v200 +0.6% 를 넘은 뒤 본전 아래로 내려왔었으면 → 지금 정리
  await e.catchUp(from, 30 * 60e3, [{ market: 'KRW-BTC', trade_price: 100.4 }]);
  assert.deepEqual(closed.at(-1), ['b3', 'stop', 100.4]);
});

test('🔧 ⚙ 끔 틱 → 열림·증명 지움 (cut 만 남김) → 다시 자동이면 바로 실전 아님 · 규칙 버전이 바뀌면 증명 처음부터', async () => {
  clean();
  S.save(G.STATE_KEY, { pv: G.BIG_V, g: { open: true, full: true, mode: 'auto', k: 17, up: 0, cut: '2026-11-03', seen: '2026-12-01' } });
  const { e } = await engine();
  assert.equal(e.bigLive(), true);
  e.cfg.bigLane = 'off';
  assert.equal(await e.bigTick(), null);
  assert.deepEqual(G.bigState().g, { cut: '2026-11-03' });
  e.cfg.bigLane = 'auto';
  assert.equal(e.bigLive(), false, '새로 2번 증명해야 켜짐');
  assert.match(read('app/js/engine.js'), /if \(!this\.bigBusy\) \{ try \{ this\.bigTick\?\.\(\)/, '⚙ 끔이어도 틱에서 부름');
  // 규칙 버전
  clean(); S.save(G.STATE_KEY, { pv: 1, g: { open: true, full: true, mode: 'auto', k: 17, cut: '2026-11-03' } });
  G.bigProofTick({ bigLane: 'auto' }, Date.now(), { log: [] });
  const st = G.bigState(); assert.equal(st.pv, G.BIG_V); assert.equal(st.g.open, false); assert.equal(st.g.cut, '2026-11-03');
});

test('🔧 묶음은 한국 날짜를 안 넘음: 닫힌 날짜 값이 다음 날 채점으로 안 바뀜', () => {
  const a = Date.parse('2026-12-10T14:50:00Z'), b = Date.parse('2026-12-10T15:30:00Z'), now = Date.parse('2026-12-11T03:00:00Z'); // 한국 12-10 23:50 · 12-11 00:30
  const log = [{ at: a, m: 'KRW-BTC', net: 1, pv: 2 }, { at: b, m: 'KRW-BTC', pv: 2 }];
  assert.deepEqual(G.bigDays(log, now, 2), [{ d: '2026-12-10', xs: [1] }]);
  log[1].net = -2;
  assert.deepEqual(G.bigDays(log, now, 2), [{ d: '2026-12-10', xs: [1] }], '닫힌 날 그대로');
  assert.equal(G.bigClusters(log).length, 2);
});

test('🔧 반납 전 4시간을 못 채우는 신호는 기록만 (ok4 0) · 회의 줄 안 올림 · 증명에 안 셈 · 닫힌 봉만 봄 · 승인 카드 손절·목표도 4시간 계획', async () => {
  clean(); openSt();
  const { e } = await engine(); const t = Date.now();
  e.ph = () => ({ phase: 'trade', minutesLeft: 200, end: 1260, kst: { date: e.st.day.date, min: 900 } });
  seeBtc(t); e.polls = [{ at: t, px: { 'KRW-BTC': 102.8 } }];
  assert.equal(await e.bigWatch(t), 1);
  const lg = G.bigLog(); assert.equal(lg[0].ok4, 0); assert.equal(lg[0].pv, G.BIG_V); assert.equal(e.bigQ, undefined, '회의 줄 없음');
  const d0 = Date.parse('2026-12-10T03:00:00Z'), nw = d0 + 86400e3;
  assert.deepEqual(G.bigDays([{ at: d0, m: 'KRW-BTC', net: 1, pv: 2, ok4: 0 }], nw, 2), []);
  assert.deepEqual(G.bigDays([{ at: d0, m: 'KRW-BTC', net: 1, pv: 2, ok4: 1 }], nw, 2), [{ d: '2026-12-10', xs: [1] }]);
  // 만들어지는 봉 빼기
  const c = G.closedBars([{ t: kstOf(t - 30 * 60e3) }, { t: kstOf(t - 15 * 60e3) }, { t: kstOf(t - 60e3) }], 15, t);
  assert.equal(c.length, 2);
  // 승인 카드 값
  const z = G.bigSize({ krw: 100000, stopPct: 0.7, targetPct: 1.2, stop: 1, target: 2 }, { sl: 1.5, tp: 3 }, 0.18, 1000);
  assert.equal(z.stop, 985); assert.equal(z.target, 1030);
});

test('🔧 보유 카드: 🐘 4시간 계획은 20분 점검 글 대신 계획 글', async () => {
  const { holdView } = await import('../../app/js/dash.js');
  const v = holdView(bigPos({ openedAt: Date.now() - 5 * 60e3 }), 100.2, { feePct: 0.04, slippagePct: 0.05 });
  const txt = JSON.stringify(v);
  assert.match(txt, /🐘 4시간 계획 · 목표 \+1\.8%/); assert.doesNotMatch(txt, /20분 점검/);
});
