// v226.29 🗜 스퀴즈 모멘텀 히스토그램 매매 · 🎯 유진(DESK) 담당 · 그림자 먼저 → 증명되면 실전 · 유진 데스크와 완전히 따로
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const Q = await import('../../app/js/sqzhist.js');
const R = await import('../../app/js/risk.js');
const D = await import('../../app/js/desk.js');
const CB = await import('../../app/js/codebuy.js');
const L = await import('../../app/js/levers.js');
const B = await import('../../app/js/backup.js');
const U = await import('../../app/js/settingsui.js');
const { colsOf } = await import('../../app/js/setups.js');
const { squeezeSeries } = await import('../../app/js/sim.js');
const read = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');

const T0 = Date.parse('2026-12-20T00:00:00+09:00');
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
// 합성 5분봉: 오랫동안 천천히 오름(1시간 위 · 좁은 폭 = 압축) → 330봉부터 6봉 힘차게 → 340봉부터 내림
function mkBars(n = 400, o = {}) {
  const bars = []; let px = 1000;
  for (let i = 0; i < n; i++) {
    let d = 0.0004; if (i >= 330 && i < 336) d = o.up ?? 0.0025; if (i >= 336 && i < 340) d = 0.001; if (i >= 340) d = o.dn ?? -0.003;
    const op = px, c = px * (1 + d + (i % 2 ? 0.0003 : -0.0003)); let h = Math.max(op, c) * 1.0015, l = Math.min(op, c) * 0.9985;
    if (o.crash && i === o.crash) l = op * 0.95;
    bars.push({ t: kst(T0 + i * 300e3), open: op, high: h, low: l, close: c, value: 1e6 }); px = c;
  }
  return bars;
}
const endOf = n => T0 + n * 300e3; // n 봉이 다 닫힌 때
const colsN = (bars, n) => colsOf(bars.slice(0, n), 5, endOf(n));
const cost = { fee: 0.04, slip: 0.05 };

test('🗜 신호: 막대 2봉 연속 오름 + 최근 3봉 안 풀림 + 1시간 위 · 손절 폭 상한 · 스퀴즈 계산은 sim.js 그대로 (복제 안 함)', () => {
  const bars = mkBars(), P = Q.sqhPrep(colsN(bars, 400));
  const ok = [...Array(P.S.n).keys()].filter(i => Q.sqhSig(P, i).ok);
  assert.ok(ok.length >= 1 && ok[0] === 331, `첫 신호 ${ok}`);
  const g = Q.sqhSig(P, 331);
  assert.ok(g.rel === 331 && g.stopPct >= Q.SQH.minStop && g.stopPct <= Q.SQH.cap);
  assert.ok(P.ss[330].on && !P.ss[331].on, '압축이 331 봉에서 풀림');
  assert.ok(Q.histUp2(P, 331));
  // 같은 계산: sim.js squeezeSeries
  const ss = squeezeSeries(bars.slice(0, 400).map(b => ({ open: b.open, high: b.high, low: b.low, close: b.close })));
  assert.deepEqual(P.ss[331], ss[331]);
  const src = read('js/sqzhist.js'); assert.match(src, /import \{ squeezeSeries, sqzFired, SQZ \} from '\.\/sim\.js'/); assert.ok(!/function linregLast/.test(src), '계산 복제 없음');
  // 1시간 방향 아래면 안 함
  const P2 = { ...P, h1: P.h1.map(() => -1) }; assert.equal(Q.sqhSig(P2, 331).ok, false); assert.match(Q.sqhSig(P2, 331).why, /1시간/);
  // 손절 폭 > 1.2% 면 안 함 (힘찬 봉)
  const P3 = Q.sqhPrep(colsN(mkBars(400, { up: 0.004 }), 400));
  assert.ok(![...Array(P3.S.n).keys()].some(i => Q.sqhSig(P3, i).ok && Q.sqhSig(P3, i).stopPct > 1.2));
  // 압축 중엔 안 함 · 풀림이 3봉 넘게 지났으면 안 함
  assert.equal(Q.sqhSig(P, 329).ok, false); assert.equal(Q.relBar(P, 336), -1);
});

test('🗜 미래 봉 안 씀: 신호 봉까지만 있는 봉 열과 전체 봉 열의 판단이 같음 · 닫힌 봉만 (진행 중 봉 뺌)', () => {
  const bars = mkBars();
  const full = Q.sqhPrep(colsN(bars, 400));
  for (const i of [320, 329, 331, 332, 333, 345]) {
    const part = Q.sqhPrep(colsN(bars, i + 1));
    assert.deepEqual(Q.sqhSig(part, i), Q.sqhSig(full, i), `봉 ${i}`);
  }
  // 진행 중 봉(아직 안 닫힘)은 colsOf 가 뺌
  const S = colsOf(bars.slice(0, 332), 5, endOf(332) - 60e3); assert.equal(S.n, 331);
});

test('🗜 다음 봉 시가에 삼 · 수수료·미끄러짐 양쪽 · 막대 2봉 줄면 다음 봉 시가에 팖', () => {
  const P = Q.sqhPrep(colsN(mkBars(), 400)), g = Q.sqhSig(P, 331), r = Q.sqhSim(P, 331, g.stopPct, cost);
  assert.equal(r.done, true); assert.equal(r.e, 332);
  assert.ok(Math.abs(r.en - P.S.o[332] * 1.0005) < 1e-9, '다음 봉 시가 + 미끄러짐');
  assert.equal(r.why, 'hist');
  const j = r.x - 1; assert.ok(Q.histDn2(P, j) && !Q.histDn2(P, j - 1), '처음 2봉 연속 줄어든 봉');
  assert.ok(Math.abs(r.ex - P.S.o[r.x] * 0.9995) < 1e-9, '그다음 봉 시가 − 미끄러짐');
  assert.ok(Math.abs(r.net - +(((r.ex / r.en) - 1) * 100 - 0.08).toFixed(3)) < 1e-9, '수수료 0.04 × 2');
  // 다음 봉이 아직 없으면 끝나지 않음
  assert.equal(Q.sqhSim(Q.sqhPrep(colsN(mkBars(), 332)), 331, g.stopPct, cost).done, false);
  const Pj = Q.sqhPrep(colsN(mkBars(), r.x)); assert.equal(Q.sqhSim(Pj, 331, g.stopPct, cost).done, false, '팔 봉 시가가 아직 없음');
});

test('🗜 손절 (닿으면 · 시가가 아래면 시가) · 120분 정리', () => {
  const bars = mkBars(400, { crash: 334 }), P = Q.sqhPrep(colsN(bars, 400)), g = Q.sqhSig(P, 331);
  const r = Q.sqhSim(P, 331, g.stopPct, cost);
  assert.equal(r.why, 'stop'); assert.equal(r.x, 334);
  assert.ok(Math.abs(r.ex - r.en * (1 - g.stopPct / 100) * 0.9995) < 1e-6);
  assert.ok(r.net < -g.stopPct, '손절 + 비용');
  // 120분: 막대가 계속 오르면 24봉째 종가
  const up = mkBars(400, { dn: 0.002 }), Pu = Q.sqhPrep(colsN(up, 400)), gu = Q.sqhSig(Pu, 331);
  const ru = Q.sqhSim(Pu, 331, gu.stopPct, cost, { ...Q.SQH, maxMin: 30 });
  assert.equal(ru.why, 'max'); assert.equal(ru.x, 332 + 5);
  assert.ok(Math.abs(ru.ex - Pu.S.c[337] * 0.9995) < 1e-9);
  assert.equal(Q.SQH.maxMin, 120);
  // 실전 보유: risk.checkExit 는 120분 → sqzhmax (목표가·본전·시간 손절 없음) · 손절은 먼저
  const now = Date.now(), pos = { via: 'sqzh', sqh: { maxMin: 120 }, mode: 'dry', entry: 100, stop: 99, initStop: 99, target: 103, openedAt: now - 10 * 60e3, own: 1 };
  const cfg = { ...S.DEFAULT_SETTINGS }, ph = { phase: 'trade' };
  assert.equal(R.checkExit({ ...pos }, 105, ph, cfg, now), '', '목표가 넘어도 안 팖 (막대로만)');
  assert.equal(R.checkExit({ ...pos }, 100.8, ph, cfg, now), '', '본전 올리기 없음');
  assert.equal(R.checkExit({ ...pos }, 98.9, ph, cfg, now), 'stop');
  assert.equal(R.checkExit({ ...pos, openedAt: now - 121 * 60e3 }, 101, ph, cfg, now), 'sqzhmax');
  assert.ok(R.isSqzhPos(pos) && !R.isDeskPos(pos), 'isDeskPos 아님 → deskExit 안 씀');
});

test('🗜 그림자 기록: 처음 본 코인은 지금부터 · 봉 시각으로 한 번만 · 화면 꺼졌다 켜져도 이어서 (중복 없음) · 열린 거래 동안 같은 코인 새 신호 없음', () => {
  const bars = mkBars(), m = 'KRW-AAA', v = { rows: [], open: [], c: {} };
  let r = Q.sqhStep(v, m, Q.sqhPrep(colsN(bars, 300)), cost, endOf(300)); // 처음: 지난 봉은 기록 안 함
  assert.equal(v.open.length + v.rows.length, 0); assert.equal(v.c[m].last, colsN(bars, 300).t[299]);
  // 신호 봉이 막 닫힘 → 열린 그림자 + 실전 후보(fresh)
  r = Q.sqhStep(v, m, Q.sqhPrep(colsN(bars, 332)), cost, endOf(332) + 10e3);
  assert.equal(v.open.length, 1); assert.ok(r.fresh && r.fresh.t === colsN(bars, 332).t[331]);
  // 같은 봉 다시 (틱 반복) → 그대로
  r = Q.sqhStep(v, m, Q.sqhPrep(colsN(bars, 332)), cost, endOf(332) + 20e3); assert.equal(v.open.length, 1); assert.equal(r.fresh, null);
  // 화면 꺼짐 → 60봉 뒤 켜짐: 닫힌 봉으로 한 번에 끝냄 · 한 줄만
  r = Q.sqhStep(v, m, Q.sqhPrep(colsN(bars, 392)), cost, endOf(392) + 10e3);
  assert.equal(v.open.length, 0); assert.equal(v.rows.length, 1); assert.equal(r.fresh, null, '지난 봉 신호는 실전 후보 아님');
  const row = v.rows[0]; assert.equal(row.why, 'hist'); assert.equal(row.m, m); assert.ok(Number.isFinite(row.b) && Number.isFinite(row.d));
  assert.equal(row.d, +(row.net - row.b).toFixed(3));
  // 같은 봉으로 또 → 늘지 않음
  Q.sqhStep(v, m, Q.sqhPrep(colsN(bars, 392)), cost, endOf(392) + 99e3); Q.sqhStep(v, m, Q.sqhPrep(colsN(bars, 400)), cost, endOf(400));
  assert.equal(v.rows.length, 1);
  // 저장·불러오기 왕복 뒤에도 그대로 (다시 켬)
  mem.clear(); Q.sqhSave(v); const v2 = Q.sqhLoad(); Q.sqhStep(v2, m, Q.sqhPrep(colsN(bars, 400)), cost, endOf(400) + 5e3); assert.equal(v2.rows.length, 1);
});

test('🗜 ⚡ 🗜 스퀴즈 풀림 길과 짝: 같은 풀림을 그 길이 샀으면 30분 결과 · 안 샀으면 0', () => {
  const P = Q.sqhPrep(colsN(mkBars(), 400));
  const b = Q.sqhBase(P, 331, cost);
  const { sqzFired } = { sqzFired: (ss, i) => ss[i] && !ss[i].on && ss[i].mom > 0 && ss[i - 1]?.on && ss[i - 2]?.on };
  if (sqzFired(P.ss, 331)) assert.ok(Math.abs(b - +((P.S.c[338] * 0.9995) / (P.S.o[332] * 1.0005) * 100 - 100 - 0.08).toFixed(3)) < 1e-9);
  assert.equal(Q.sqhBase(P, 320, cost), 0, '풀림이 아니면 그 길은 안 삼 = 0');
  assert.equal(Q.sqhBase(Q.sqhPrep(colsN(mkBars(), 335)), 331, cost), null, '30분 봉이 아직 없음');
});

const day = d => T0 + d * 86400e3;
const rowsOf = (n, days, f) => Array.from({ length: n }, (_, k) => ({ t: day(k % days) + (k % 7) * 3600e3, m: `KRW-C${k % 5}`, ...f(k) }));
test('🗜 증명: 30건·5일·t ≥ 📋 묶음 기준·앞뒤 반·🧪 운 거르기 + 풀림 길 짝 평균 > 0 · 날마다 확인 · 시험 기간 · ⚙ on/off', () => {
  const good = rowsOf(40, 8, k => ({ net: 0.3 + (k % 3) * 0.05, b: 0.1, d: 0.2 + (k % 3) * 0.05 }));
  const p = Q.sqhProof(good); assert.equal(p.ok, true); assert.ok(p.t >= p.crit && p.B === 8 && p.n === 40 && p.pm > 0);
  assert.equal(Q.sqhProof(good.slice(0, 29)).ok, false, '30건 모자람');
  assert.equal(Q.sqhProof(rowsOf(40, 4, k => ({ net: 0.3, b: 0, d: 0.3 }))).ok, false, '5일 모자람');
  assert.equal(Q.sqhProof(rowsOf(40, 8, k => ({ net: 0.3 + (k % 3) * 0.05, b: 0.6, d: -0.3 }))).ok, false, '풀림 길보다 못하면 안 켬');
  const lucky = rowsOf(40, 8, k => ({ net: k % 8 === 0 ? 5 : -0.05, b: 0, d: k % 8 === 0 ? 5 : -0.05 })); assert.equal(Q.sqhProof(lucky).ok, false, '운 거르기');
  // 날마다: 증명되면 ⚙ 자동일 때만 켬
  const v = { rows: good, open: [], c: {}, on: false, day: '' };
  assert.equal(Q.sqhDaily(v, day(9), 'auto'), 'on'); assert.equal(v.on, true); assert.equal(Q.sqhLive({ sqzHist: 'auto' }, v), true);
  assert.equal(Q.sqhDaily(v, day(9) + 3600e3, 'auto'), '', '하루 한 번');
  // 시험 기간: 켠 뒤 5일 평균 − → 끔
  for (let d = 10; d < 16; d++) v.rows.push({ t: day(d), m: 'KRW-C1', net: -0.4, b: 0, d: -0.4 });
  assert.equal(Q.sqhDaily(v, day(16), 'auto'), 'off'); assert.equal(v.on, false); assert.ok(v.was > 0);
  // ⚙ 그림자 쪽(auto 아님): 켜 둔 것도 끔 · 'on' 은 증명 없이 실전 · 'off' 는 아무것도 안 함
  const w = { rows: [], open: [], c: {}, on: true, at: 1, day: '' }; Q.sqhDaily(w, day(1), 'off'); assert.equal(w.on, false);
  assert.equal(Q.sqhLive({ sqzHist: 'on' }, { rows: [], on: false }), true); assert.equal(Q.sqhLive({ sqzHist: 'off' }, { rows: [], on: true }), false);
  assert.equal(Q.sqhLive({}, { rows: [], on: false }), false, '기본 자동 = 그림자 먼저');
  assert.equal(Q.sqhModeOf({}), 'auto'); assert.equal(Q.sqhModeOf({ sqzHist: 'x' }), 'auto');
});

// 엔진 흉내 (공통 코드 매수 길 + 🗜 길)
function fakeEng(o = {}) {
  const said = [], logs = [], bought = [], closed = [];
  const e = Object.assign(Object.create(null), CB.methods, Q.methods, {
    cfg: { ...S.DEFAULT_SETTINGS, mode: 'dry', ...(o.cfg || {}) }, st: { positions: o.positions || [], day: o.day || {}, kill: false, auto: {} }, prices: {}, autoOn: false, scalpAuto: true,
    ph: () => ({ phase: 'trade' }), block: () => o.block || '', busy: false, buyN: 0, deskS: () => ({ coins: o.coins || ['KRW-AAA'] }), deskWarnNo: () => o.warn || '', dkBars: o.dkBars || {},
    ui: { say: (w, t) => said.push([w, t]) }, log: (t, w) => logs.push([w, t]), closing: new Set(),
    close: async (p, why, px) => { closed.push([p.market, why, px]); },
  });
  if (o.fakeBuy) e.codeBuy = async (x, now) => { const no = e.codeNo(x.m, now, x.via); if (no) return { no }; bought.push(x); return { pos: { id: 'p1' } }; };
  return { e, said, logs, bought, closed };
}

test('🗜 실전 길: 공통 코드 매수 잠금(codeIn·block·회의 중·결재 대기)을 그대로 · 자기 보유 2 · 하루 8 · 유진 코인만 · 데스크 몫과 따로', () => {
  mem.clear();
  const now = Date.now(), live = { cfg: { sqzHist: 'on' } };
  let { e } = fakeEng(live);
  assert.equal(e.codeNo('KRW-AAA', now, 'sqzh'), '');
  assert.equal(CB.codeStrict('sqzh'), true);
  e.codeIn = 'KRW-BBB'; assert.match(e.codeNo('KRW-AAA', now, 'sqzh'), /다른 코드 매수 중/); e.codeIn = null;
  e.busy = true; assert.equal(e.codeNo('KRW-AAA', now, 'sqzh'), '회의 중'); e.busy = false;
  e.st.pending = { market: 'KRW-CCC' }; assert.match(e.codeNo('KRW-AAA', now, 'sqzh'), /결재·매수 대기 중/); delete e.st.pending;
  ({ e } = fakeEng({ ...live, block: '🛑 하루 손실 한도' })); assert.equal(e.codeNo('KRW-AAA', now, 'sqzh'), '🛑 하루 손실 한도');
  ({ e } = fakeEng({ ...live, coins: ['KRW-ZZZ'] })); assert.equal(e.codeNo('KRW-AAA', now, 'sqzh'), '유진 감시 코인 아님');
  ({ e } = fakeEng({ ...live, positions: [{ via: 'sqzh', market: 'KRW-X1', sqh: {} }, { via: 'sqzh', market: 'KRW-X2', sqh: {} }] })); assert.match(e.codeNo('KRW-AAA', now, 'sqzh'), /보유는 2개까지/);
  // 데스크 보유 3개가 다 차도 🗜 는 따로 (그리고 반대로 🗜 보유는 데스크 몫을 안 씀)
  const deskP = [1, 2, 3].map(k => ({ via: 'desk', dk: {}, market: `KRW-D${k}` }));
  ({ e } = fakeEng({ ...live, positions: deskP })); assert.equal(e.codeNo('KRW-AAA', now, 'sqzh'), '');
  ({ e } = fakeEng({ ...live, day: { sqzh: 8, desk: 0 } })); assert.match(e.codeNo('KRW-AAA', now, 'sqzh'), /8번을 다 씀/);
  ({ e } = fakeEng({ ...live, day: { desk: 40 } })); assert.equal(e.codeNo('KRW-AAA', now, 'sqzh'), '', '데스크 하루 40번과 따로');
  ({ e } = fakeEng({ ...live, warn: '유의 종목' })); assert.equal(e.codeNo('KRW-AAA', now, 'sqzh'), '유의 종목');
  ({ e } = fakeEng({})); assert.match(e.codeNo('KRW-AAA', now, 'sqzh'), /그림자만/, '기본 자동 = 증명 전엔 안 삼');
  ({ e } = fakeEng({ cfg: { sqzHist: 'off' } })); assert.match(e.codeNo('KRW-AAA', now, 'sqzh'), /꺼짐/);
  // 크기: 첫 20번 ×0.5 · 그 뒤 최근 20번 합계 ≥ 0 이면 ×1
  assert.equal(Q.sqhSizeK([]), 0.5);
  assert.equal(Q.sqhSizeK(Array.from({ length: 20 }, () => ({ via: 'sqzh', pct: 0.1 }))), 1);
  assert.equal(Q.sqhSizeK(Array.from({ length: 20 }, () => ({ via: 'sqzh', pct: -0.1 }))), 0.5);
});

test('🗜 틱: 데스크가 받아 둔 5분봉으로 그림자 → 실전이면 방금 닫힌 신호에 코드 매수 (DESK · 🎯 유진 · 🗜 히스토그램) · 그림자는 말 없음', async () => {
  mem.clear();
  const bars = mkBars(), m = 'KRW-AAA', dk = S5 => ({ [m]: { 5: { S: S5 } } });
  // 그림자 (기본 자동 · 증명 전)
  let F = fakeEng({ fakeBuy: true, dkBars: dk(colsN(bars, 300)) });
  F.e.sqzhTick(endOf(300)); F.e.dkBars = dk(colsN(bars, 332)); F.e.sqzhTick(endOf(332) + 5e3);
  await new Promise(r => setTimeout(r, 0));
  assert.equal(F.bought.length, 0); assert.equal(F.said.length, 0, '그림자는 말 안 함');
  assert.equal(Q.sqhLoad().open.length, 1);
  // 실전 (⚙ on)
  mem.clear();
  F = fakeEng({ fakeBuy: true, cfg: { sqzHist: 'on' }, dkBars: dk(colsN(bars, 300)) });
  F.e.sqzhTick(endOf(300)); F.e.dkBars = dk(colsN(bars, 332)); F.e.prices[m] = 1150; F.e.sqzhTick(endOf(332) + 5e3);
  await new Promise(r => setTimeout(r, 0));
  assert.equal(F.bought.length, 1); const x = F.bought[0];
  assert.equal(x.via, 'sqzh'); assert.equal(x.who, 'DESK'); assert.match(x.text, /^🎯 유진 · 🗜 히스토그램: AAA/); assert.equal(x.scalp, false);
  assert.equal(x.sizeK, 0.5); assert.ok(x.extra.sqh.maxMin === 120 && x.stopPct === x.extra.sqh.sp && x.stopPct <= 1.2);
  assert.equal(Q.sqhLoad().open[0].live, 1, '그림자 줄에도 실전 표시');
  // 봉이 늦게 닫힌 걸 늦게 보면(2분↑) 실전 안 삼 · 그림자만
  mem.clear(); F = fakeEng({ fakeBuy: true, cfg: { sqzHist: 'on' }, dkBars: dk(colsN(bars, 300)) });
  F.e.sqzhTick(endOf(300)); F.e.dkBars = dk(colsN(bars, 332)); F.e.sqzhTick(endOf(332) + 3 * 60e3);
  await new Promise(r => setTimeout(r, 0)); assert.equal(F.bought.length, 0); assert.equal(Q.sqhLoad().open.length, 1);
});

test('🗜 실전 보유 매도: 막대 2봉 연속 줄면 DESK 가 "🗜 ○○ 히스토그램 2봉 연속 줄어 팝니다" · 120분 정리 · 교체로 빠진 코인도 끝까지 봄', async () => {
  mem.clear();
  const bars = mkBars(), m = 'KRW-AAA', P = Q.sqhPrep(colsN(bars, 400));
  const openedAt = endOf(332) + 20e3, pos = { id: 'q1', via: 'sqzh', market: m, name: 'AAA', sqh: { maxMin: 120 }, mode: 'dry', entry: 1150, stop: 1140, openedAt };
  const F = fakeEng({ cfg: { sqzHist: 'on' }, positions: [pos], coins: ['KRW-OTHER'] }); // 교체로 데스크 목록에서 빠짐
  F.e.sqhB = { [m]: { at: endOf(400), bars, S: colsN(bars, 340) } }; // 내 작은 캐시
  F.e.api = { candles: async () => [] };
  F.e.sqzhTick(endOf(340) + 5e3); await new Promise(r => setTimeout(r, 0));
  assert.equal(F.closed.length, 0, '아직 안 줄었음');
  const r = Q.sqhSim(P, 331, Q.sqhSig(P, 331).stopPct, cost), j = r.x - 1;
  F.e.sqhB[m].S = colsN(bars, j + 1); F.e.sqzhTick(endOf(j + 1) + 5e3); await new Promise(r2 => setTimeout(r2, 0));
  assert.deepEqual(F.closed.map(c => c.slice(0, 2)), [[m, 'sqzh']]);
  assert.ok(F.said.some(([w, t]) => w === 'DESK' && t === '🎯 유진 · 🗜 히스토그램: 🗜 AAA 히스토그램 2봉 연속 줄어 팝니다.'), JSON.stringify(F.said));
  assert.ok(!F.said.some(([w]) => w === 'WATCH'));
  // 120분
  const F2 = fakeEng({ cfg: { sqzHist: 'on' }, positions: [{ ...pos, id: 'q2', openedAt: Date.now() - 121 * 60e3 }] });
  F2.e.sqzhTick(Date.now()); await new Promise(r2 => setTimeout(r2, 0));
  assert.equal(F2.closed[0][1], 'sqzhmax'); assert.ok(F2.said.some(([w, t]) => w === 'DESK' && /120분이 지나 정리/.test(t)));
  // 빠진 코인 봉은 5분에 한 번 · 3요청까지 (보유·열린 그림자만)
  let calls = 0; const F3 = fakeEng({ cfg: { sqzHist: 'on' }, positions: [pos], coins: ['KRW-OTHER'] }); F3.e.api = { candles: async () => { calls++; return []; } };
  await F3.e.sqzhOrphans(endOf(400)); await F3.e.sqzhOrphans(endOf(400) + 60e3); assert.equal(calls, 1);
});

test('🎯 데스크 회귀: 🗜 길은 데스크 기록·증명·보유 수·매도·교체에 안 섞임 (데스크 코드 그대로)', () => {
  mem.clear();
  const sqPos = { via: 'sqzh', market: 'KRW-AAA', sqh: { maxMin: 120 }, mode: 'dry', entry: 100, stop: 99, initStop: 99, target: 101, openedAt: Date.now() };
  assert.equal(R.isDeskPos(sqPos), false);
  // 데스크 매도 규칙 그대로
  const now = Date.now(), dp = { via: 'desk', dk: {}, mode: 'dry', entry: 100, stop: 99, initStop: 99, target: 101, openedAt: now - 5 * 60e3 };
  const cfg = { ...S.DEFAULT_SETTINGS };
  assert.equal(R.checkExit({ ...dp }, 101.2, { phase: 'trade' }, cfg, now), 'target');
  assert.equal(R.checkExit({ ...dp, openedAt: now - 31 * 60e3 }, 100.2, { phase: 'trade' }, cfg, now), 'scalpmax');
  // 데스크 보유 수 (deskNo) 는 🗜 보유를 안 셈
  const eng = Object.assign(Object.create(null), D.methods, { cfg: { ...cfg, deskMode: 'auto' }, st: { positions: [sqPos, { ...sqPos, market: 'KRW-BBB' }, { ...sqPos, market: 'KRW-CCC' }], day: {} } });
  const no = eng.deskNo('KRW-AAA', now); assert.ok(!/보유는/.test(no), no);
  // 데스크 기록·상태는 🗜 가 안 씀 (다른 저장 칸)
  const v = { rows: [], open: [], c: {} }; Q.sqhStep(v, 'KRW-AAA', Q.sqhPrep(colsN(mkBars(), 300)), cost, endOf(300)); Q.sqhSave(v);
  assert.ok(mem.has('pt.' + Q.SQH.key)); assert.ok(!mem.has('pt.' + D.DK.key) && !mem.has('pt.' + D.DK.stKey));
  assert.notEqual(Q.SQH.key, D.DK.key); assert.notEqual(Q.SQH.key, D.DK.stKey);
  // 데스크 증명(coinEvidence)은 via 'desk' 거래만 · 🗜 거래는 안 셈
  const ev = D.coinEvidence('KRW-AAA', [], [{ via: 'sqzh', market: 'KRW-AAA', pct: 5, mode: 'dry' }]); assert.equal(ev.dn, 0);
  // 데스크 파일은 🗜 를 모름 (데스크 쪽 코드 안 바뀜)
  for (const f of ['js/desk.js', 'js/deskswap.js', 'js/deskplus.js', 'js/desktech.js', 'js/desktechx.js']) assert.ok(!/sqzh|sqzHist|sqzhist/.test(read(f)), f);
  // 하루 횟수 칸 따로
  const src = read('js/codebuy.js'); assert.match(src, /via === 'sqzh' \? 'sqzh'/);
});

test('🗜 ⚙ sqzHist · 📋 장치 줄 · 💾 백업 · 📸 SW · README', () => {
  assert.equal(S.DEFAULT_SETTINGS.sqzHist, 'auto');
  assert.ok(U.FIELDS.sqzHist && U.FIELDS.sqzHist[0] === 'proof');
  const html = read('index.html'); assert.match(html, /<select name="sqzHist"><option value="auto">[^<]+<\/option><option value="off">끔<\/option><option value="on">/);
  const mj = read('js/main.js'); assert.match(mj, /f\.elements\.sqzHist\.value = \['auto', 'off', 'on'\]/); assert.match(mj, /c\.sqzHist = \['auto', 'off', 'on'\]/);
  assert.ok(B.LEVER_KEYS.includes('sqzHistLog'));
  mem.clear();
  const row = L.leverRows({}).find(r => r.key === 'sqzHist');
  assert.ok(row && row.kind === 'buy-more' && row.who === 'DESK' && row.state === 'wait', JSON.stringify(row));
  assert.ok(L.FAM_KEYS.includes('sqzHist'));
  assert.equal(L.leverRows({ sqzHist: 'off' }).find(r => r.key === 'sqzHist').state, 'off');
  assert.equal(L.leverRows({ sqzHist: 'on' }).find(r => r.key === 'sqzHist').state, 'open');
  const sw = read('sw.js'); assert.match(sw, /^const V = 'pt-v226\.29';$/m); assert.ok(sw.includes("'js/sqzhist.js'"));
  assert.match(read('js/update.js'), /APP_V = 'v226\.29'/);
  assert.match(read('README.md'), /## 🗜 v226\.29: 🗜 스퀴즈 히스토그램 매매/);
  assert.match(read('js/engine.js'), /this\.sqzhTick\?\.\(\)/);
});
