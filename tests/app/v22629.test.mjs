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
  const src = read('js/sqzhist.js'); assert.match(src, /import \{ squeezeSeries, sqzFired \} from '\.\/sim\.js'/); assert.ok(!/function linregLast/.test(src), '계산 복제 없음');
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

test('🗜 ⚡ 🗜 스퀴즈 풀림 길과 짝 (고침 1): chartsig 진짜 규칙 (planAt · topCheck · walkPlan 12봉) · 그 길이 안 샀으면 0', async () => {
  const CSG = await import('../../app/js/chartsig.js'), { sqzFired } = await import('../../app/js/sim.js');
  // 반복 압축 → 힘찬 오름 → 내림 (600봉): 앞 풀림들은 꼭대기 거르기로 그 길이 안 삼 → 0 · 산 풀림은 walkPlan 결과
  const n = 600, S5 = { n, t: new Float64Array(n), o: new Float64Array(n), h: new Float64Array(n), l: new Float64Array(n), c: new Float64Array(n), v: new Float64Array(n), u: 5 }; let px = 100;
  for (let i = 0; i < n; i++) { const ph = i % 60, d = ph < 30 ? Math.sin(i) * 0.02 : ph < 42 ? 0.35 : -0.12, o = px; px = px * (1 + d / 100) + 0.0001 * i; S5.t[i] = T0 / 60e3 + 5 * i; S5.o[i] = o; S5.c[i] = px; S5.h[i] = Math.max(o, px) * 1.0008; S5.l[i] = Math.min(o, px) * 0.9992; S5.v[i] = 1e6; }
  const P = Q.sqhPrep(S5), done = CSG.colsToBars(S5), rt = 2 * (cost.fee + cost.slip);
  const evs = CSG.sigBacktest(done, 5, rt, { cap: 1.2, base: false }).evs.filter(e => e.k === 'sq');
  assert.ok(evs.length >= 6 && evs.some(e => !e.p) && evs.some(e => e.p));
  for (const e of evs) { const i = done.findIndex(b => b.ms === e.t); assert.equal(Q.sqhBase(P, i, { ...cost, cap: 1.2 }), e.p ? e.net : 0, `봉 ${i}`); }
  // 예전 규칙(6봉 뒤 종가)과 다름: 꼭대기라 안 산 풀림은 + 가 아니라 0
  const rej = evs.find(e => !e.p), ri = done.findIndex(b => b.ms === rej.t); assert.ok(sqzFired(P.ss, ri)); assert.equal(Q.sqhBase(P, ri, cost), 0);
  assert.equal(Q.SQH.baseHold, CSG.CS.hold[5]);
  const P1 = Q.sqhPrep(colsN(mkBars(), 400));
  assert.equal(Q.sqhBase(P1, 320, cost), 0, '풀림이 아니면 그 길은 안 삼 = 0');
  assert.equal(Q.sqhBase(Q.sqhPrep(colsN(mkBars(), 340)), 331, cost), null, '12봉이 아직 없음');
  assert.ok(Number.isFinite(Q.sqhBase(Q.sqhPrep(colsN(mkBars(), 344)), 331, cost)));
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
  e.busy = true; assert.equal(e.codeNo('KRW-AAA', now, 'sqzh'), '', '🎯 v228.26 회의 중에도 삼'); e.busy = false;
  e.st.pending = { market: 'KRW-CCC' }; assert.equal(e.codeNo('KRW-AAA', now, 'sqzh'), '', '🎯 v228.26 다른 코인 결재 대기는 안 막음');
  e.st.pending = { market: 'KRW-AAA' }; assert.equal(e.codeNo('KRW-AAA', now, 'sqzh'), '', '🤝 v228.32 같은 코인 결재 대기도 코드 길은 삼 (회의 승인은 따로 회의 몫)'); delete e.st.pending;
  e.apM = { m: 'KRW-AAA', at: now }; assert.match(e.codeNo('KRW-AAA', now, 'sqzh'), /회의가 방금 이 코인/); e.apM = null;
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

test('🗜 실전 보유 매도: 막대 2봉 연속 줄면 DESK 가 "○○ 막대 2봉 연속 줄어 팝니다" · 120분 정리 · 교체로 빠진 코인도 끝까지 봄', async () => {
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
  assert.ok(F.said.some(([w, t]) => w === 'DESK' && t === '🎯 유진 · 🗜 히스토그램: AAA 막대 2봉 연속 줄어 팝니다.'), JSON.stringify(F.said));
  assert.ok(!F.said.some(([w]) => w === 'WATCH'));
  // 120분
  const F2 = fakeEng({ cfg: { sqzHist: 'on' }, positions: [{ ...pos, id: 'q2', openedAt: Date.now() - 121 * 60e3 }] });
  F2.e.sqzhTick(Date.now()); await new Promise(r2 => setTimeout(r2, 0));
  assert.equal(F2.closed.length, 0, '🐞 v228.16 모의: 지금 값을 모르면 산 값으로 120분 정리를 적지 않음 (값이 오면 다음 점검)');
  F2.e.prices[m] = 1150; F2.e.sqzhTick(Date.now()); await new Promise(r2 => setTimeout(r2, 0));
  assert.equal(F2.closed[0][1], 'sqzhmax'); assert.ok(F2.said.some(([w, t]) => w === 'DESK' && /120분이 지나 정리/.test(t)));
  // 빠진 코인 봉은 5분에 한 번 · 3요청까지 (보유·열린 그림자만)
  let calls = 0; const F3 = fakeEng({ cfg: { sqzHist: 'on' }, positions: [pos], coins: ['KRW-OTHER'] }); F3.e.api = { candles: async () => { calls++; return []; } };
  await F3.e.sqzhOrphans(endOf(400)); await F3.e.sqzhOrphans(endOf(400) + 60e3); assert.equal(calls, 1);
});

test('🗜 고침 1: 유진 목록에서 빠졌다 돌아온 코인 · 쉰 뒤 · 12시간↑ 못 본 뒤엔 지난 봉을 한꺼번에 안 채움 (화면 꺼짐은 이어서)', () => {
  const bars = mkBars(), m = 'KRW-AAA', P300 = Q.sqhPrep(colsN(bars, 300)), P400 = Q.sqhPrep(colsN(bars, 400));
  const run = (prep, all, now0) => { const v = { rows: [], open: [], c: {} }; Q.sqhWatch(v, all, endOf(300)); Q.sqhStep(v, m, P300, cost, endOf(300)); prep(v); Q.sqhWatch(v, [m], now0); Q.sqhStep(v, m, P400, cost, now0); return v; };
  // 화면 꺼짐 (계속 목록에 있음 · 8시간): 닫힌 봉으로 이어서 1건
  const a = run(() => {}, [m], endOf(400)); assert.equal(a.rows.length, 1, '화면 꺼짐은 이어서');
  // 목록에서 빠졌다 돌아옴: 0건 (지금부터)
  const b = run(v => Q.sqhWatch(v, ['KRW-OTHER'], endOf(310)), [m], endOf(400)); assert.equal(b.rows.length + b.open.length, 0, '빠졌다 돌아온 코인'); assert.equal(b.c[m].last, P400.S.t[399]); assert.ok(!b.c[m].out);
  // 쉰 뒤 (⚙ 끔·직접 주문·데스크 꺼짐 = v.pz): 0건
  const c = run(v => { v.pz = endOf(305); }, [m], endOf(400)); assert.equal(c.rows.length + c.open.length, 0, '쉰 뒤'); assert.ok(!c.pz);
  // 12시간↑ 못 봄: 0건
  const d = run(() => {}, [m], endOf(300) + 13 * 3600e3); assert.equal(d.rows.length + d.open.length, 0, '12시간↑');
  // 엔진: ⚙ 끔 틱 → v.pz 저장 · 다시 켜면 지난 봉 안 채움
  mem.clear(); const dk = S5 => ({ [m]: { 5: { S: S5 } } });
  const F = fakeEng({ dkBars: dk(colsN(bars, 300)) }); F.e.sqzhTick(endOf(300));
  F.e.cfg.sqzHist = 'off'; F.e.dkBars = dk(colsN(bars, 400)); F.e.sqzhTick(endOf(400)); assert.ok(Q.sqhLoad().pz > 0);
  F.e.cfg.sqzHist = 'auto'; F.e.sqzhTick(endOf(400) + 5e3); const v = Q.sqhLoad(); assert.equal(v.rows.length + v.open.length, 0); assert.ok(!v.pz);
  // 유진 데스크 꺼짐도 쉼
  const G = fakeEng({}); G.e.deskOn = () => false; assert.equal(G.e.sqzhOn(), false); assert.match(Q.sqhText({ deskMode: 'off' }, { rows: [] }), /유진 데스크 꺼짐 → 쉼/);
  assert.match(L.leverRows({ deskMode: 'off' }).find(r => r.key === 'sqzHist').sub, /유진 데스크 꺼짐/);
});

test('🗜 고침 1: 🗜 보유는 ⚙ 끔·데스크 꺼짐·데스크 봉 낡음이어도 막대 2봉 줄면 팖 · 120분은 5초 점검이 잡아도 DESK 가 말함', async () => {
  mem.clear();
  const bars = mkBars(), m = 'KRW-AAA', P = Q.sqhPrep(colsN(bars, 400)), r = Q.sqhSim(P, 331, Q.sqhSig(P, 331).stopPct, cost), j = r.x - 1;
  const openedAt = endOf(332) + 20e3, pos = () => ({ id: 'q1', via: 'sqzh', market: m, name: 'AAA', sqh: { maxMin: 120 }, mode: 'dry', entry: 1150, stop: 1140, openedAt, own: 1 });
  for (const o of [{ cfg: { sqzHist: 'off' } }, { cfg: { sqzHist: 'on', deskMode: 'off' }, deskOff: 1 }]) {
    const F = fakeEng({ ...o, positions: [pos()], dkBars: { [m]: { 5: { S: colsN(bars, 340) } } } }); if (o.deskOff) F.e.deskOn = () => false;
    F.e.sqzhTick(endOf(340) + 5e3); assert.equal(F.closed.length, 0);
    F.e.dkBars[m][5].S = colsN(bars, j + 1); F.e.sqzhTick(endOf(j + 1) + 5e3); await new Promise(r2 => setTimeout(r2, 0));
    assert.deepEqual(F.closed.map(c => c.slice(0, 2)), [[m, 'sqzh']], JSON.stringify(o));
  }
  // 데스크 목록엔 있지만 데스크 5분봉이 멈춤(낡음) → 보유 코인만 직접 받음 · 새 봉으로 팖
  let calls = 0; const F = fakeEng({ cfg: { sqzHist: 'on' }, positions: [pos()], coins: [m], dkBars: { [m]: { 5: { S: colsN(bars, 340) } } } });
  F.e.api = { candles: async () => { calls++; return bars.slice(0, j + 1).map(b => ({ candle_date_time_kst: b.t, opening_price: b.open, high_price: b.high, low_price: b.low, trade_price: b.close, candle_acc_trade_price: b.value })); } };
  F.e.sqzhTick(endOf(j + 1) + 5e3); await new Promise(r2 => setTimeout(r2, 5));
  assert.equal(calls, 1, '낡은 데스크 봉 → 직접 받음');
  assert.ok(F.e.sqhB[m]?.S?.n === j + 1, String(F.e.sqhB[m]?.S?.n));
  F.e.sqzhTick(endOf(j + 1) + 6e3); await new Promise(r2 => setTimeout(r2, 0));
  assert.deepEqual(F.closed.map(c => c.slice(0, 2)), [[m, 'sqzh']]);
  // 데스크 봉이 새것이면 안 받음
  calls = 0; const F2 = fakeEng({ cfg: { sqzHist: 'on' }, positions: [pos()], coins: [m], dkBars: { [m]: { 5: { S: colsN(bars, 340) } } } }); F2.e.api = F.e.api;
  F2.e.sqzhTick(endOf(340) + 5e3); await new Promise(r2 => setTimeout(r2, 5)); assert.equal(calls, 0);
  // 120분: exitAct 'sqzhmax' 도 DESK 말
  assert.equal(Q.sqhMaxLine({ name: 'AAA', sqh: { maxMin: 120 } }), '🎯 유진 · 🗜 히스토그램: AAA 120분이 지나 정리합니다.');
  assert.match(read('js/engine.js'), /if \(isSqzhPos\(pos\) && why === 'sqzhmax' && !this\.closing\?\.has\(pos\.id\) && sqhMaxSay\(pos\)\) this\.ui\.say\('DESK', sqhMaxLine\(pos\)\);/);
});

test('🗜 고침 1: 결과를 모르던 🗜 매수를 잔고로 맞춰도 own · 스캘핑 아님 → 😴·AI 매도 회의·목표가 회의 안 탐', async () => {
  const { intentX } = await import('../../app/js/broker.js'), { staleSkip } = await import('../../app/js/stale.js'), SE = await import('../../app/js/engine-sell.js');
  // codeBuy 가 broker.buy 에 넘기는 계획: scalp = o.scalp !== false
  const cb = read('js/codebuy.js'); assert.match(cb, /targetPct: sz\.targetPct, scalp: o\.scalp !== false, name, via: o\.via/);
  // sqzhTry 가 넘기는 extra 에 own:1
  let got = null; const F = fakeEng({ cfg: { sqzHist: 'on' } }); F.e.codeBuy = async x => { got = x; return { pos: {} }; }; F.e.prices['KRW-AAA'] = 100;
  await F.e.sqzhTry('KRW-AAA', { t: 1, rel: 1, sp: 0.8, px: 100 }, Date.now()); assert.equal(got.scalp, false); assert.equal(got.extra.own, 1);
  // settleIntents 와 같은 모양으로 다시 만듦 ({ ...x, ..., scalp: !!it.scalp, ... })
  assert.match(read('js/engine.js'), /this\.st\.positions\.push\(\{ \.\.\.x, id: uid\(\), auto: true, scalp: !!it\.scalp,/);
  const plan = { stopPct: 0.8, targetPct: 3, scalp: got.scalp !== false, name: 'AAA', via: 'sqzh', tag: '🗜', x: got.extra };
  const it = { side: 'bid', market: 'KRW-AAA', scalp: !!plan.scalp, ...intentX(plan), at: Date.now() - 10 * 60e3 };
  const pos = { ...it.x, id: 'r', auto: true, scalp: !!it.scalp, market: it.market, name: 'AAA', qty: 10, entry: 100, cost: 1000, stop: 99.2, initStop: 99.2, target: 103, openedAt: it.at, mode: 'live', via: it.via, recon: 1, tag: it.tag };
  assert.ok(R.isSqzhPos(pos) && pos.own === 1 && pos.scalp === false);
  assert.notEqual(staleSkip(pos, 100.1, { mode: 'live' }), '', '😴 제자리 정리 대상 아님');
  assert.equal(await SE.methods.softWatch.call({}, pos, 100, Date.now()), null, 'AI 매도 회의 없음');
  assert.equal(R.checkExit({ ...pos }, 103.5, { phase: 'trade' }, { ...S.DEFAULT_SETTINGS, mode: 'live' }), '', '목표가로 안 팖');
  assert.equal(R.xhOk(pos, S.DEFAULT_SETTINGS), false);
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
  assert.ok(!L.FAM_KEYS.includes('sqzHist') && row.sep === true && row.fam === false, '🔧 고침 2: 📋 묶음 K 밖'); // 유진 기존 매매·다른 장치 기준 그대로
  assert.equal(L.leverRows({ sqzHist: 'off' }).find(r => r.key === 'sqzHist').state, 'off');
  assert.equal(L.leverRows({ sqzHist: 'on' }).find(r => r.key === 'sqzHist').state, 'open');
  const sw = read('sw.js'); assert.match(sw, /^const V = 'pt-v228\.292';$/m); assert.ok(sw.includes("'js/sqzhist.js'"));
  assert.match(read('js/update.js'), /APP_V = 'v228\.292'/);
  assert.match(read('README.md'), /## 🗜 v228\.12: 🗜 스퀴즈 히스토그램 매매/);
  assert.match(read('js/engine.js'), /this\.sqzhTick\?\.\(\)/);
});

test('🔧 고침 2: 막대 2봉 줄어 팔기로 정한 뒤 매도가 실패해도 다음 막대와 상관없이 팔릴 때까지 다시 팖 (말은 한 번)', async () => {
  mem.clear();
  const bars = mkBars(), m = 'KRW-AAA', P = Q.sqhPrep(colsN(bars, 400)), r = Q.sqhSim(P, 331, Q.sqhSig(P, 331).stopPct, cost), j = r.x - 1;
  const openedAt = endOf(332) + 20e3, pos = { id: 'q1', via: 'sqzh', market: m, name: 'AAA', sqh: { maxMin: 120 }, mode: 'dry', entry: 1150, stop: 1100, initStop: 1100, openedAt, own: 1 };
  const F = fakeEng({ cfg: { sqzHist: 'on' }, positions: [pos] }); let tries = 0, saved = 0;
  F.e.close = async () => { tries++; throw new Error('매도가 체결되지 않았습니다'); }; F.e.save = () => { saved++; };
  assert.equal(F.e.sqzhExitBar(pos, Q.sqhPrep(colsN(bars, j + 1)), endOf(j + 1) + 5e3), 'sqzh'); await new Promise(r2 => setTimeout(r2, 0));
  assert.equal(tries, 1); assert.equal(pos.sqh.hx, P.S.t[j], '팔기로 정한 봉을 보유에 적음'); assert.ok(saved >= 1, '바로 저장 (재시작해도 다시 팖)');
  // 다음 봉에서 막대가 다시 올라도(새 2봉 줄음 없음) 5초 점검이 계속 'sqzh'
  let k = j + 1; const PP = n => Q.sqhPrep(colsN(bars, n)); while (k < 399 && Q.histDn2(PP(k + 1), k)) k++;
  const cfg = { ...S.DEFAULT_SETTINGS }, now = endOf(j + 2) + 5e3;
  assert.equal(R.checkExit(pos, 2000, { phase: 'trade' }, cfg, now), 'sqzh', '팔릴 때까지 5초마다 다시');
  assert.equal(R.sqzhExit({ ...pos, sqh: { maxMin: 120 } }, cfg, openedAt + 60e3), '', 'hx 없으면 예전 그대로');
  assert.equal(R.checkExit(pos, 1000, { phase: 'trade' }, cfg, now), 'stop', '손절이 먼저');
  const n0 = F.said.length; assert.equal(F.e.sqzhExitBar(pos, PP(k + 1), endOf(k + 1) + 5e3), 'sqzh'); assert.equal(F.said.length, n0, '말은 한 번');
  assert.equal(F.said.filter(([w, t]) => w === 'DESK' && /막대 2봉 연속 줄어 팝니다/.test(t)).length, 1);
  // 데스크 보유엔 영향 없음
  const dpos = { id: 'd1', via: 'desk', desk: { v: 1 }, market: m, entry: 1150, stop: 1100, initStop: 1100, target: 1300, openedAt, mode: 'dry', sqh: { hx: 1 } };
  assert.equal(R.isSqzhPos(dpos), false); assert.notEqual(R.checkExit(dpos, 1150, { phase: 'trade' }, cfg, openedAt + 60e3), 'sqzh');
});

test('🔧 고침 2: 🗜 실전 손절·반납 정리·꺼진 동안 손절도 🎯 유진(DESK)이 🗜 이름으로 말함 · 정리 줄에 🗜 (데스크·스캘핑 말 그대로)', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [], e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push([a, t]) : () => {} }));
  const closed = []; e.close = async (p, why) => { closed.push(why); }; e.closing = new Set(); e.save = () => {};
  const sp = () => ({ id: 's1', via: 'sqzh', market: 'KRW-AAA', name: 'AAA', sqh: { maxMin: 120 }, mode: 'dry', entry: 100, stop: 99, openedAt: Date.now(), own: 1 });
  await e.exitAct(sp(), 'stop', 98.9); await e.exitAct(sp(), 'cutoff', 99.5);
  assert.deepEqual(said.map(x => x[0]), ['DESK', 'DESK']);
  assert.equal(said[0][1], '🎯 유진 · 🗜 히스토그램: AAA 손절선에 닿아 팝니다.'); assert.equal(said[1][1], '🎯 유진 · 🗜 히스토그램: AAA 반납 전 정리라 팝니다.');
  assert.deepEqual(closed, ['stop', 'cutoff']);
  said.length = 0; const p2 = sp(); e.closing.add(p2.id); await e.exitAct(p2, 'stop', 98.9); assert.equal(said.length, 0, '파는 중이면 말 안 함');
  // 데스크 보유 손절은 예전 그대로 (DESK 🗜 말 없음)
  said.length = 0; await e.exitAct({ id: 'd1', via: 'desk', desk: { v: 1 }, market: 'KRW-AAA', name: 'AAA', entry: 100, stop: 99, mode: 'dry', openedAt: Date.now() }, 'stop', 98.9);
  assert.ok(!said.some(([, t]) => /🗜/.test(t)), JSON.stringify(said));
  const src = read('js/engine.js');
  assert.match(src, /if \(isSqzhPos\(pos\)\) this\.ui\.say\('DESK', `\$\{SQH_KO\}: 꺼진 동안 /);
  assert.match(src, /\$\{isSqzhPos\(pos\) && !String\(label\)\.includes\('🗜'\) \? '🗜 ' : ''\}\$\{label\}: \$\{pos\.name\}/);
});

test('🔧 고침 2: 🗜 는 📋 묶음 K 밖 → 유진 1시간 교체 등 다른 장치 기준 그대로 (K 25 · v228 묶음) · 🗜 자기 기준은 K+1 만큼 엄격', async () => {
  mem.clear();
  const F = await import('../../app/js/famcrit.js'), I = await import('../../app/js/inspplus.js');
  F.setFamK(null); assert.equal(F.FAM.all, 25);
  const now = Date.parse('2026-12-21T03:00:00Z'), rows = L.leverRows({}, now);
  assert.equal(L.famCount(rows, now).K, 25, '🗜 auto 여도 K 그대로');
  assert.equal(L.famCount(L.leverRows({ sqzHist: 'on' }, now), now).K, 25); assert.equal(L.famCount(L.leverRows({ sqzHist: 'off' }, now), now).K, 25);
  // 유진 1시간 교체 증명 기준 (ydProof 기본 K) 예전 그대로
  for (const B of [10, 20]) assert.equal(F.riskCrit(B, 2, 1), F.riskCrit(B, 2, 1, 25));
  // 🗜 자기 기준 = K+1
  assert.equal(Q.sqhK(), 26); F.setFamK(10); assert.equal(Q.sqhK(), 11); F.setFamK(null);
  const xs = []; for (let d = 0; d < 10; d++) for (let i = 0; i < 4; i++) xs.push({ t: T0 + d * 86400e3 + i * 3600e3, net: 0.2 + 0.05 * ((d * 4 + i) % 3), d: 0.1, m: 'KRW-A' + (i % 3) });
  const pr = Q.sqhProof(xs.map(x => ({ ...x }))); assert.ok(Math.abs(pr.crit - F.riskCrit(pr.B, 2, 1, 26)) < 0.006, `${pr.crit}`);
  assert.ok(pr.crit > I.ydProof(xs.map(x => ({ t: x.t, v: x.net, g: x.m })), {}).crit, '🗜 는 묶음보다 조금 더 엄격');
  assert.match(read('js/levers.js'), /r\.sep \? ' · 📋 따로'/);
});

test('🔧 고침 2: 🗜 기록은 600줄까지 (폰 저장소 덜 씀) · README LTE 수치 (처음 받는 코인 약 50KB)', () => {
  assert.equal(Q.SQH.keep, 600);
  mem.clear(); const v = { rows: Array.from({ length: 700 }, (_, i) => ({ t: T0 + i * 60e3, m: 'KRW-AAA', net: 0.1 })), open: [], c: {} }; Q.sqhSave(v);
  const got = Q.sqhLoad(); assert.equal(got.rows.length, 600); assert.ok(JSON.stringify(got).length < 100e3);
  const rd = read('README.md'); assert.match(rd, /처음 받는 코인은 200봉 · 약 40~50KB/);
});

test('🔧 고침 3: 그림자 거래가 끝나면 같은 코인 다음 신호를 비교 길(12봉) 기다리지 않고 셈 · 실전 후보(fresh)도 나옴', () => {
  const T = 29500000, on = i => (i < 10) || i === 14 || i === 15;
  const momA = { 8: 1, 9: 2, 10: 3, 11: 2.5, 12: 2, 13: 1.5, 14: 0.5, 15: 1, 16: 1.5, 17: 2, 18: 2.5 };
  const P = n => { const S = { n, u: 5, t: [], o: [], h: [], l: [], c: [], v: [] };
    for (let i = 0; i < n; i++) { S.t.push(T + i * 5); S.o.push(100); S.h.push(100.1); S.l.push(99.9); S.c.push(100); S.v.push(1); }
    return { S, ss: Array.from({ length: n }, (_, i) => ({ on: on(i), mom: momA[i] ?? (i < 8 ? 0 : 2.5 - (i - 18) * 0.01) })), h1: new Int8Array(n).fill(1) }; };
  const v = { rows: [], open: [], c: {} }, fresh = [];
  for (let n = 9; n <= 40; n++) { const r = Q.sqhStep(v, 'KRW-X', P(n), cost, (T + n * 5) * 60e3 + 1000); if (r.fresh) fresh.push((r.fresh.t - T) / 5); }
  assert.deepEqual(fresh, [10, 16], '봉 16 신호도 실전 후보');
  assert.deepEqual(v.rows.map(r => [(r.t / 60e3 - T) / 5, r.why]), [[10, 'hist'], [16, 'hist']]);
  assert.equal(v.open.length, 0);
  // 끝난 그림자는 비교 길 결과 전까지 열린 칸에 남지만 다음 신호를 막지 않음
  const w = { rows: [], open: [], c: {} }; for (let n = 9; n <= 17; n++) Q.sqhStep(w, 'KRW-X', P(n), cost, (T + n * 5) * 60e3 + 1000);
  assert.ok(w.open.some(o => o.t === T + 50 && o.x === T + 65 && o.why === 'hist'), JSON.stringify(w.open));
  assert.ok(w.open.some(o => o.t === T + 80 && !o.x), '봉 16 신호 열림');
});

test('🔧 고침 3: 빠른 감시(fastCheck)가 잡은 🗜 손절도 🎯 유진(DESK) · 데스크·스캘핑 손절 말은 지훈 그대로', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [], e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push([a, t]) : () => {} }));
  const closed = []; e.close = async (p, why) => { closed.push(why); }; e.closing = new Set(); e.save = () => {};
  const pos = { id: 's1', via: 'sqzh', market: 'KRW-AAA', name: 'AAA', sqh: { maxMin: 120 }, mode: 'dry', entry: 100, stop: 99, initStop: 99, openedAt: Date.now(), own: 1, auto: true, scalp: false };
  e.st.positions = [pos];
  assert.equal(await e.fastCheck(pos, 98.5), 'stop');
  assert.deepEqual(said, [['DESK', '🎯 유진 · 🗜 히스토그램: AAA 손절선에 닿아 팝니다.']]); assert.deepEqual(closed, ['stop']);
  said.length = 0; const d = { id: 'd1', via: 'desk', desk: { v: 1 }, market: 'KRW-AAA', name: 'AAA', entry: 100, stop: 99, initStop: 99, mode: 'dry', openedAt: Date.now(), auto: true, scalp: true };
  e.st.positions = [d]; await e.fastCheck(d, 98.5);
  assert.equal(said[0][0], 'WATCH'); assert.ok(!/🗜/.test(said[0][1]));
});

test('🔧 고침 3: 시험 기간 실패로 끈 뒤엔 끈 뒤 새 기록만으로 다시 증명 (다음 날 바로 다시 켜지 않음)', () => {
  const t0 = Date.parse('2026-11-01T03:00:00Z'), dd = 86400e3, rows = [];
  for (let d = 0; d < 40; d++) for (let k = 0; k < 3; k++) rows.push({ t: t0 + d * dd + k * 3600e3, m: 'KRW-C' + ((d + k) % 7), net: 0.6 + ((d * 7 + k * 3) % 5) * 0.1, b: 0, d: 0.6 + ((d * 7 + k * 3) % 5) * 0.1 });
  const v = { rows, open: [], c: {}, on: false, day: '' };
  assert.equal(Q.sqhDaily(v, t0 + 40 * dd + 3600e3), 'on');
  const got = [];
  for (let d = 41; d <= 52; d++) { for (let k = 0; k < 2; k++) v.rows.push({ t: t0 + d * dd + k * 3600e3, m: 'KRW-C' + k, net: -0.3, b: 0, d: -0.3 }); got.push(Q.sqhDaily(v, t0 + d * dd + 5 * 3600e3)); }
  assert.equal(got.filter(x => x === 'off').length, 1); assert.equal(got.filter(x => x === 'on').length, 0, '다시 안 켬');
  assert.equal(v.on, false); assert.ok(v.cut > 0 && v.chk.ok === false && v.chk.n < 30);
  assert.match(Q.sqhText({}, v), /시험 기간 실패 → 다시 그림자/);
  // 끈 뒤 새 기록으로 다시 증명되면 켬
  for (let d = 53; d < 75; d++) for (let k = 0; k < 3; k++) v.rows.push({ t: t0 + d * dd + k * 3600e3, m: 'KRW-C' + ((d + k) % 7), net: 0.6 + ((d * 7 + k * 3) % 5) * 0.1, b: 0, d: 0.6 + ((d * 7 + k * 3) % 5) * 0.1 });
  assert.equal(Q.sqhDaily(v, t0 + 75 * dd + 3600e3), 'on');
});

test('🔧 고침 3: 그림자 결과·매수 안 함 줄은 콘솔만(SYS) · 120분은 다시 팔기 기다리는 동안 또 안 팖 · 120분 말은 한 번', async () => {
  const src = read('js/sqzhist.js');
  assert.ok(!/히스토그램 그림자[^\n]*'DESK'\)/.test(src)); assert.ok(!/히스토그램 매수 안 함[^\n]*'DESK'\)/.test(src));
  mem.clear();
  const pos = { id: 'q2', via: 'sqzh', market: 'KRW-AAA', name: 'AAA', sqh: { maxMin: 120 }, mode: 'dry', entry: 1150, stop: 1100, openedAt: Date.now() - 121 * 60e3 };
  const F = fakeEng({ cfg: { sqzHist: 'on' }, positions: [pos] }); F.e.prices['KRW-AAA'] = 1150;
  F.e.close = async (p, why) => { F.closed.push([p.market, why]); p.sellAgain = { why, at: Date.now() }; };
  F.e.sqzhTick(Date.now()); await new Promise(r => setTimeout(r, 0));
  F.e.sqzhTick(Date.now()); F.e.sqzhTick(Date.now()); await new Promise(r => setTimeout(r, 0));
  assert.equal(F.closed.length, 1, '다시 팔기는 5초 점검(10초 뒤)이 맡음');
  delete pos.sellAgain; F.e.sellBusy = new Set([pos.id]); assert.equal(F.e.sqzhMaxHold(pos), ''); F.e.sellBusy = new Set();
  assert.equal(F.e.sqzhMaxHold(pos), 'sqzhmax'); assert.equal(F.closed.length, 2);
  assert.equal(F.said.filter(([w, t]) => w === 'DESK' && /120분이 지나 정리/.test(t)).length, 1, '말은 한 번');
  // exitAct 길도 이미 말했으면 안 함
  const { Engine } = await import('../../app/js/engine.js');
  const said = [], e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push([a, t]) : () => {} }));
  e.close = async () => {}; e.closing = new Set(); e.save = () => {};
  const p2 = { id: 's2', via: 'sqzh', market: 'KRW-AAA', name: 'AAA', sqh: { maxMin: 120 }, mode: 'dry', entry: 100, stop: 99, openedAt: Date.now() - 121 * 60e3, own: 1 };
  await e.exitAct(p2, 'sqzhmax', 100); await e.exitAct(p2, 'sqzhmax', 100);
  assert.equal(said.filter(([w, t]) => w === 'DESK' && /120분/.test(t)).length, 1);
});
