import test from 'node:test';
import assert from 'node:assert/strict';
import { causesOf, mainCause, autopsyOf, ledger, testRule, evalRules, autCheck, RULES, AUT, entSnap, autKey } from '../../app/js/autopsy.js';

const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const T0 = Date.parse('2026-12-19T01:00:00Z');
const mkBars = (from, n, f) => Array.from({ length: n }, (_, i) => { const c = f(i); return { t: kst(from + i * 60e3), open: c, high: c * 1.001, low: c * 0.999, close: c, value: 1e6 }; });

test('causesOf: 손실만, 원인 여러 개 → 대표 하나', () => {
  assert.deepEqual(causesOf({ pct: 0.5 }), []);
  const cs = causesOf({ pct: -0.8, why: 'stop', holdMin: 6, ent: { pos: 92, bo: 1 }, maxPct: 0.1 }, { recov: true, btc: -0.6 });
  assert.deepEqual(cs, ['btc', 'noise', 'fakebo', 'chase']);
  assert.equal(mainCause(cs), 'btc');
  assert.deepEqual(causesOf({ pct: -0.2, why: 'scalpmax' }), ['weak']);
  assert.deepEqual(causesOf({ pct: -0.2, why: 'meetsell' }), ['meet']);
  assert.deepEqual(causesOf({ pct: -0.9, why: 'stop', holdMin: 40 }, { recov: false }), ['drop']);
  assert.deepEqual(causesOf({ pct: -0.2, why: 'cutoff' }), ['other']);
  assert.deepEqual(causesOf({ pct: -0.5, why: 'stop', sit: ['surge'] }), ['chase']);
});

test('autopsyOf: 1분봉으로 회복·BTC 변화·손절 넓힘 재시뮬', () => {
  const opened = T0, sold = T0 + 5 * 60e3;
  const bars = mkBars(T0 - 60e3, 100, i => i <= 5 ? 100 - i * 0.15 : 99.25 + (i - 5) * 0.1); // 1% 빠졌다가 회복
  const btc = mkBars(T0 - 60e3, 100, () => 1e8);
  const t = { at: new Date(sold).toISOString(), opened: new Date(opened).toISOString(), market: 'KRW-X', entry: 100, pct: -0.9, pnl: -900, why: 'stop', holdMin: 5, stopPct0: 0.8, targetPct0: 1.6 };
  const a = autopsyOf(t, bars, btc, 0.18);
  assert.equal(a.recov, true);
  assert.equal(a.btc, 0);
  assert.equal(a.main, 'noise');
  assert.ok(Number.isFinite(a.base) && Number.isFinite(a.wide));
  assert.ok(a.wide >= a.base, `${a.wide} vs ${a.base}`); // 넓힌 손절은 흔들림을 버팀
});

test('ledger: 원인별 손실 금액 순', () => {
  const led = ledger([{ main: 'chase', pnl: -500, pct: -1 }, { main: 'btc', pnl: -2000, pct: -1 }, { main: 'chase', pnl: -700, pct: -1 }, { main: null, pnl: 300, pct: 1 }]);
  assert.equal(led[0].c, 'btc'); assert.equal(led[1].n, 2); assert.equal(led[0].share, 63);
});

// 꼭대기(pos ≥ 85) 거래는 늘 손실, 나머지는 소폭 수익 → pos85 통과. 수익 거래를 막으면 그만큼 뺌
const trades = Array.from({ length: 40 }, (_, i) => { const top = i % 4 === 0; return { at: kst(T0 + i * 3600e3), market: 'KRW-X', pct: top ? -1 : 0.2, pnl: top ? -1000 : 200, ent: { pos: top ? 95 : 40 }, sit: [] }; });
test('testRule: 막힌 손실은 이득, 앞·뒤 절반 다 나아져야 통과', () => {
  const r = testRule(RULES.find(x => x.id === 'pos85'), trades);
  assert.equal(r.n, 40); assert.equal(r.blocked, 10); assert.equal(r.missed, 0);
  assert.equal(r.gain, 0.25); assert.ok(r.pass, r.why);
  // 꼭대기인데 수익이면 막으면 손해
  const t2 = trades.map(t => t.ent.pos > 85 ? { ...t, pct: 1 } : t);
  const r2 = testRule(RULES.find(x => x.id === 'pos85'), t2);
  assert.ok(!r2.pass); assert.equal(r2.missed, 10);
  // 숫자 없는 예전 거래는 ent 규칙에서 빠짐
  assert.equal(testRule(RULES.find(x => x.id === 'pos85'), trades.map(({ ent, ...t }) => t)).n, 0);
  // 한쪽 절반만 좋으면 불통
  const t3 = trades.map((t, i) => i >= 20 && t.ent.pos > 85 ? { ...t, pct: 0.5 } : t);
  assert.match(testRule(RULES.find(x => x.id === 'pos85'), t3).why, /둘 다/);
});

test('evalRules: 손실 큰 원인 규칙만 시험, 원인마다 하나 적용', () => {
  const aut = Object.fromEntries(trades.filter(t => t.pct < 0).map(t => [autKey(t), { at: t.at, pct: t.pct, pnl: t.pnl, main: 'chase', cs: ['chase'] }]));
  const ev = evalRules(trades, aut);
  assert.deepEqual(ev.top, ['chase']);
  assert.ok(ev.tests.every(x => x.c === 'chase'));
  assert.deepEqual(ev.active, ['pos85']);
  assert.equal(autCheck({ ent: { pos: 90 } }, ev).block, RULES.find(x => x.id === 'pos85').ko);
  assert.equal(autCheck({ ent: { pos: 50 } }, ev).block, '');
  assert.equal(autCheck({ ent: { pos: 90 } }, { active: [] }).block, '');
});

test('wide 규칙: 1분봉 재시뮬 차이로 시험', () => {
  const aut = Object.fromEntries(trades.map((t, i) => [autKey(t), { at: t.at, base: -0.8, wide: i % 2 ? 0.3 : -0.9, main: 'noise' }]));
  const r = testRule(RULES.find(x => x.id === 'wide'), trades, aut);
  assert.equal(r.n, 40); assert.ok(r.gain > 0.4); assert.ok(r.pass, r.why);
  assert.equal(autCheck({}, { active: ['wide'] }).wide, true);
});

test('entSnap: 위험 점검 숫자 + 돌파·스퀴즈', () => {
  assert.deepEqual(entSnap({ pos: 80 }, { sim: { breakout: { late: true }, squeeze: { fired: true } } }), { pos: 80, bo: 2, sq: 1 });
  assert.deepEqual(entSnap(null, {}), { bo: 0 });
  assert.ok(AUT.minN >= 20);
});

test('dip 규칙: 5분 안에 내려오면 그 값에 산 결과, 안 오면 0 (놓친 수익 셈)', () => {
  const opened = T0, sold = T0 + 5 * 60e3;
  const bars = mkBars(T0 - 60e3, 100, i => i <= 5 ? 100 - i * 0.15 : 99.25 + (i - 5) * 0.1);
  const t = { at: new Date(sold).toISOString(), opened: new Date(opened).toISOString(), market: 'KRW-X', entry: 100, pct: -0.9, pnl: -900, why: 'stop', holdMin: 5, stopPct0: 0.8, targetPct0: 1.6 };
  const a = autopsyOf(t, bars, bars, 0.18);
  assert.equal(a.v, AUT.v);
  assert.equal(a.dip['0.2'].f, 1); assert.ok(a.dip['0.2'].pct > a.base, JSON.stringify(a));
  const flat = autopsyOf(t, mkBars(T0 - 60e3, 100, () => 100), bars, 0.18);
  assert.equal(flat.dip['0.3'].f, 0);
  // 시험: 내려온 거래는 개선, 안 내려온 수익 거래는 놓침
  const ts = Array.from({ length: 24 }, (_, i) => ({ at: kst(T0 + i * 3600e3), market: 'KRW-X', pct: 0 }));
  const aut = Object.fromEntries(ts.map((x, i) => [autKey(x), { base: i % 3 ? -0.8 : 0.5, dip: { 0.2: i % 3 ? { f: 1, pct: 0.4 } : { f: 0 } } }]));
  const r = testRule(RULES.find(x => x.id === 'dip02'), ts, aut);
  assert.equal(r.n, 24); assert.equal(r.blocked, 8); assert.equal(r.missed, 8);
  assert.ok(r.gain > 0.5 && r.pass, r.why);
  assert.equal(autCheck({}, { active: ['dip02'] }).dip, 0.2);
});

test('evalRules: 규칙 없는 원인(기타·매도 회의)은 안 고름', () => {
  const aut = Object.fromEntries(trades.filter(t => t.pct < 0).map((t, i) => [autKey(t), { at: t.at, pct: -1, pnl: -1000, main: i < 6 ? 'other' : 'chase', cs: [] }]));
  assert.deepEqual(evalRules(trades, aut).top, ['chase']);
});

test('noMeetLoss: 손실 중 회의 매도 vs 규칙대로 (재시뮬 낙관 보정)', () => {
  const ts = Array.from({ length: 30 }, (_, i) => ({ at: kst(T0 + i * 3600e3), market: 'KRW-X', why: i % 3 === 0 ? 'meetsell' : 'stop', pct: i % 3 === 0 ? -0.6 : -0.5 }));
  // 규칙대로 끝난 거래는 재시뮬이 실제보다 0.1 좋게 나옴 → 회의 매도 거래 재시뮬 +0.2 는 실제로 +0.1
  const aut = Object.fromEntries(ts.map(t => [autKey(t), { base: t.why === 'stop' ? -0.4 : 0.2 }]));
  const r = testRule(RULES.find(x => x.id === 'noMeetLoss'), ts, aut);
  assert.equal(r.bias, 0.1); assert.equal(r.blocked, 10); assert.equal(r.missed, 0);
  assert.ok(Math.abs(r.gain - 0.7 / 3) < 0.002, String(r.gain)); assert.ok(r.pass, r.why);
  // 회의가 더 나았으면 불통
  const aut2 = Object.fromEntries(ts.map(t => [autKey(t), { base: t.why === 'stop' ? -0.4 : -1.2 }]));
  assert.ok(!testRule(RULES.find(x => x.id === 'noMeetLoss'), ts, aut2).pass);
  assert.equal(autCheck({}, { active: ['noMeetLoss'] }).noMeetLoss, true);
});

test('통과 기준: 앞·뒤 절반 각각 +minGain/2 이상', () => {
  const t4 = trades.map((t, i) => i < 20 && t.ent.pos > 85 ? { ...t, pct: -0.02 } : t); // 앞 절반 거의 0
  const r = testRule(RULES.find(x => x.id === 'pos85'), t4);
  assert.ok(!r.pass); assert.match(r.why, /이상이어야/);
});

test('evalRules: 규칙이 전부 손해인 원인은 건너뛰고 다음 원인 시험', () => {
  // 회의 매도 손실이 가장 큼, 그런데 회의가 규칙보다 나았음 → 건너뛰고 꼭대기 추격(pos85) 시험
  const ts = trades.map((t, i) => i % 4 === 1 ? { ...t, why: 'meetsell', pct: -0.5, pnl: -3000 } : t);
  const aut = Object.fromEntries(ts.map(t => [autKey(t), { at: t.at, pct: t.pct, pnl: t.pnl, base: t.why === 'meetsell' ? -1.5 : t.pct, main: t.why === 'meetsell' ? 'meet' : t.pct < 0 ? 'chase' : null, cs: [] }]));
  const ev = evalRules(ts, aut);
  assert.deepEqual(ev.skip, ['meet']);
  assert.deepEqual(ev.top, ['chase']);
  assert.ok(ev.tests.some(x => x.id === 'noMeetLoss' && x.gain < 0));
  assert.ok(ev.active.includes('pos85'));
  assert.ok(!ev.active.includes('noMeetLoss'));
});

// ── 👻 막힌 매수(유령 거래): 적용 중인 규칙이 제 증거를 지우지 않게 ─────────
const A2 = await import('../../app/js/autopsy.js');
const S2 = await import('../../app/js/store.js');

test('👻 유령 기록: 최대 300건 · 같은 코인·같은 이유는 30분에 한 번 · 손절·목표 없으면 안 남김', () => {
  S2.save('autGhost', []);
  const g = { kind: 'skip', market: 'KRW-X', price: 100, stopPct: 0.8, targetPct: 1.6, mode: 'live', ids: ['pos85'] };
  assert.ok(A2.addGhost(g, T0));
  assert.equal(A2.addGhost(g, T0 + 10 * 60e3), null);
  assert.ok(A2.addGhost({ ...g, kind: 'dipmiss', d: 0.2 }, T0 + 10 * 60e3), '다른 이유는 따로');
  assert.ok(A2.addGhost(g, T0 + 31 * 60e3));
  assert.equal(A2.addGhost({ ...g, stopPct: 0 }, T0 + 90 * 60e3), null);
  for (let i = 0; i < 320; i++) A2.addGhost({ ...g, market: `KRW-${i}` }, T0 + i);
  assert.equal(A2.ghosts().length, AUT.ghostKeep);
  S2.save('autGhost', []);
});

test('👻 유령 채점: 실제 거래 부검과 같은 1분봉 재시뮬 − 재시뮬 보정', () => {
  const bars = mkBars(T0 - 60e3, 100, i => 100 + i * 0.05); // 천천히 오름 → 목표
  const g = A2.scoreGhost({ at: T0, market: 'KRW-X', price: 100, stopPct: 0.8, targetPct: 1.6 }, bars, 0.18, 0.1);
  assert.ok(Number.isFinite(g.sim)); assert.equal(g.pct, +(g.sim - 0.1).toFixed(3));
  const none = A2.scoreGhost({ at: T0, market: 'KRW-X', price: 100, stopPct: 0.8, targetPct: 1.6 }, bars.slice(0, 5), 0.18);
  assert.equal(none.sim, undefined); assert.equal(none.tries, 1); // 봉이 모자라면 다시 (몇 번 뒤 포기)
});

// 꼭대기 규칙이 켜진 뒤: 꼭대기 거래는 더 안 생기고(막힘) 나머지만 쌓임 → 유령 없으면 거래당 이득이 0 쪽으로 희석돼 스스로 내려감
const ghostCase = () => {
  const pre = trades.slice(0, 24);                                                     // 켜기 전 24건 (꼭대기 6건 손실)
  const post = Array.from({ length: 60 }, (_, i) => ({ at: kst(T0 + (40 + i) * 3600e3), market: 'KRW-X', pct: 0.05, pnl: 50, ent: { pos: 40 }, sit: [] }));
  const gs = Array.from({ length: 20 }, (_, i) => ({ kind: 'skip', at: Date.parse(post[i * 3].at) + 60e3, market: 'KRW-G', price: 100, stopPct: 0.8, targetPct: 1.6, mode: 'live', ent: { pos: 95 }, sit: [], ids: ['pos85'], sim: -0.5, pct: -0.6 }));
  return { ts: [...pre, ...post], gs };
};
test('👻 testRule: 막힌 매수(유령)가 증거로 남아 규칙이 스스로 안 내려감', () => {
  const { ts, gs } = ghostCase(), r = RULES.find(x => x.id === 'pos85');
  const bare = testRule(r, ts);
  assert.ok(!bare.pass, '유령 없이 → 뒤 절반이 0 근처라 불통 (지금까지의 버그)');
  const rows = A2.withGhosts(ts, gs, 'live');
  assert.equal(rows.length, ts.length + 20); assert.ok(rows.every((x, i) => !i || Date.parse(rows[i - 1].at) <= Date.parse(x.at)));
  const w = testRule(r, rows);
  assert.equal(w.blocked, 6 + 20); assert.ok(w.pass, w.why); assert.ok(w.g2 > 0.05);
  // 다른 모드 유령 · 다른 규칙이 막은 유령은 이 규칙을 안 바꿈
  assert.equal(A2.withGhosts(ts, gs, 'dry').length, ts.length);
  assert.equal(testRule(RULES.find(x => x.id === 'surge'), rows).blocked, 0);
  // 눌림·넓힘 규칙은 skip 유령을 안 셈
  assert.equal(testRule(RULES.find(x => x.id === 'wide'), rows).n, 0);
});

test('👻 눌림 규칙: 안 내려와서 못 산 매수(dipmiss)는 0 − 바로 샀다면, 더 깊은 눌림도 못 산 걸로', () => {
  const ts = Array.from({ length: 20 }, (_, i) => ({ at: kst(T0 + i * 3600e3), market: 'KRW-X', pct: 0 }));
  const aut = Object.fromEntries(ts.map(x => [autKey(x), { base: -0.3, dip: { 0.2: { f: 1, pct: 0.1 }, 0.3: { f: 1, pct: 0.2 } } }]));
  const gs = [0.2, 0.2, 0.3].map((d, i) => ({ kind: 'dipmiss', d, at: Date.parse(ts[i * 5 + 1].at) + 60e3, market: 'KRW-G', price: 100, mode: 'live', sim: 0.9, pct: 0.8 }));
  const rows = A2.withGhosts(ts, gs);
  const r2 = testRule(RULES.find(x => x.id === 'dip02'), rows, aut), r3 = testRule(RULES.find(x => x.id === 'dip03'), rows, aut);
  assert.equal(r2.n, 22); assert.equal(r2.blocked, 2); assert.equal(r2.missed, 2); // 0.3%에서 못 산 건 0.2%에선 모름 → 뺌
  assert.equal(r3.n, 23); assert.equal(r3.blocked, 3);
  assert.ok(r2.gain < testRule(RULES.find(x => x.id === 'dip02'), ts, aut).gain, '놓친 수익이 반영됨');
});

test('🔬 부검 기준: 눌림으로 산 거래는 원래 값·시각, 손절 넓혀 산 거래는 원래 손절 (두 번 안 넓힘)', () => {
  const bars = mkBars(T0 - 60e3, 100, i => i <= 3 ? 100 - i * 0.1 : 99.7 + (i - 3) * 0.02);
  const t = { at: new Date(T0 + 40 * 60e3).toISOString(), opened: new Date(T0 + 3 * 60e3).toISOString(), market: 'KRW-X', entry: 99.7, pct: 0.3, pnl: 300, why: 'scalpmax', holdMin: 37, stopPct0: 0.8, targetPct0: 1.6 };
  const plain = autopsyOf(t, bars, bars, 0.18), dipT = autopsyOf({ ...t, px0: 100, t0: T0 }, bars, bars, 0.18);
  assert.equal(plain.dip['0.2'].f, 0, '눌림 값(99.7)에서 또 0.2% 아래를 시험 → 안 옴 (예전 버그)');
  assert.equal(dipT.dip['0.2'].f, 1, '원래 값 100에서 0.2% 아래 → 내려왔음');
  assert.ok(dipT.base < plain.base, `바로 샀다면(100)이 기준: ${dipT.base} vs ${plain.base}`);
  // 넓힘: 기준은 원래 손절 0.8, 넓힘 결과는 실제 손절 1.0 (×1.25 를 또 하지 않음)
  const deep = mkBars(T0 - 60e3, 100, i => i <= 5 ? 100 - i * 0.18 : 99.1 + (i - 5) * 0.03); // −0.9%까지 빠졌다가 회복
  const w = { ...t, entry: 100, opened: new Date(T0).toISOString(), stopPct0: 1.0, targetPct0: 1.7, sp0: 0.8, tp0: 1.6 };
  const a = autopsyOf(w, deep, deep, 0.18);
  assert.ok(a.base < 0 && a.wide > a.base, JSON.stringify(a));
  const twice = autopsyOf({ ...w, sp0: undefined, tp0: undefined }, deep, deep, 0.18);
  assert.notEqual(twice.base, a.base, '예전: 넓힌 손절을 기준으로 씀');
});

test('🗣 손실 중 회의 매도를 규칙이 막은 거래: 회의대로 팔았다면(정확한 값)과 비교', () => {
  const bars = mkBars(T0 - 60e3, 100, () => 100);
  const t = { at: new Date(T0 + 40 * 60e3).toISOString(), opened: new Date(T0).toISOString(), market: 'KRW-X', entry: 100, pct: -0.8, pnl: -800, why: 'stop', holdMin: 40, stopPct0: 0.8, targetPct0: 1.6, nml: { at: T0 + 10 * 60e3, px: 99.6 } };
  assert.equal(autopsyOf(t, bars, bars, 0.18).nml, -0.58);
  assert.equal(autopsyOf({ ...t, nml: { ...t.nml, half: 1 } }, bars, bars, 0.18).nml, -0.69); // 절반만 팔려던 거면 나머지는 실제
  // 규칙이 막은 거래가 회의보다 나빴으면(실제 −0.8 vs 회의 −0.58) 손해로 셈
  const ts = Array.from({ length: 24 }, (_, i) => ({ at: kst(T0 + i * 3600e3), market: 'KRW-X', why: 'stop', pct: i % 3 ? -0.3 : -0.8 }));
  const aut = Object.fromEntries(ts.map((x, i) => [autKey(x), { base: x.pct, ...(i % 3 ? {} : { nml: -0.58 }) }]));
  const r = testRule(RULES.find(x => x.id === 'noMeetLoss'), ts, aut);
  assert.equal(r.blocked, 8); assert.equal(r.missed, 8); assert.ok(r.gain < 0 && !r.pass);
});

test('🔬 히스테리시스: 적용 중인 규칙은 원인이 상위에서 빠져도 시험하고, 확실히 안 맞을 때만 내림', () => {
  const { ts, gs } = ghostCase(), rows = A2.withGhosts(ts, gs);
  // 꼭대기 손실이 줄어 상위 원인은 '힘 없음'뿐 (규칙이 막아서)
  const aut = Object.fromEntries(ts.filter(t => t.pct < 0).slice(0, 4).map(t => [autKey(t), { at: t.at, pct: -0.3, pnl: -300, main: 'weak', cs: ['weak'] }]));
  assert.ok(!evalRules(rows, aut).active.includes('pos85'), '처음이면 원인이 상위가 아니라 안 켬');
  const ev = evalRules(rows, aut, ['pos85']);
  assert.ok(ev.active.includes('pos85'), JSON.stringify(ev.tests.map(x => [x.id, x.gain, x.why])));
  // 통과 기준엔 조금 못 미쳐도(거래당 +0.05 미만) 아직 이득이면 유지
  const weak = gs.map(g => ({ ...g, pct: -0.06 })), rw = A2.withGhosts(ts, weak);
  const t2 = testRule(RULES.find(x => x.id === 'pos85'), rw);
  assert.ok(!t2.pass && t2.gain > 0 && t2.g2 > 0, JSON.stringify(t2));
  const ev2 = evalRules(rw, aut, ['pos85']);
  assert.ok(ev2.active.includes('pos85')); assert.ok(ev2.tests.find(x => x.id === 'pos85').hold);
  // 막힌 매수가 샀다면 수익이었으면 내림
  const good = gs.map(g => ({ ...g, pct: 0.4 }));
  assert.ok(!evalRules(A2.withGhosts(ts, good), aut, ['pos85']).active.includes('pos85'));
});

test('👻 autopsyRun: 60분 지난 유령을 1분봉으로 채점 → 규칙 유지 · 켠 시각 기록 · 카드 숫자', async () => {
  const { ts, gs } = ghostCase();
  S2.save('autopsy', {}); S2.save('autRules', { active: ['pos85'], since: { pos85: T0 } });
  // 채점 전 유령 (sim 없음) + 아직 60분 안 된 것 하나
  S2.save('autGhost', gs.map(({ sim, pct, ...g }) => g).concat([{ kind: 'skip', at: T0 + 200 * 3600e3, market: 'KRW-N', price: 100, stopPct: 0.8, targetPct: 1.6, mode: 'live', ent: { pos: 95 }, ids: ['pos85'] }]));
  const down = mkBars(T0 - 60e3, 200, i => 100 - i * 0.01);
  const calls = [];
  const api = { candles: async (m, u, n, to) => { calls.push(m); const ms = Date.parse(to + '+09:00') - (SCALP_MAX + 2) * 60e3; return down.map((b, i) => ({ candle_date_time_kst: kst(ms - 60e3 + i * 60e3), opening_price: b.open, high_price: b.high, low_price: b.low, trade_price: b.close, candle_acc_trade_price: 1e6 })); } };
  const aut0 = Object.fromEntries(ts.filter(t => t.pct < 0).map(t => [autKey(t), { v: AUT.v, at: t.at, pct: t.pct, pnl: t.pnl, main: 'chase', cs: ['chase'] }]));
  S2.save('autopsy', aut0);
  const r = await A2.autopsyRun(api, ts, 0.18, { now: T0 + 201 * 3600e3, max: 30, wait: 0, mode: 'live' });
  assert.equal(calls.length, 20, '60분 안 된 유령은 아직 안 채점');
  const scored = A2.ghosts().filter(g => Number.isFinite(g.sim));
  assert.equal(scored.length, 20); assert.ok(scored.every(g => g.pct < 0));
  assert.ok(r.ev.active.includes('pos85'), JSON.stringify(r.ev.tests.find(x => x.id === 'pos85')));
  assert.deepEqual(r.dropped, []); assert.equal(A2.autRules().since.pos85, T0, '켠 시각은 그대로');
  const st = A2.ghostStat('pos85');
  assert.equal(st.n, 21); assert.equal(st.scored, 20); assert.ok(st.avg < 0);
  S2.save('autGhost', []); S2.save('autopsy', {}); S2.save('autRules', { active: [] });
});
const SCALP_MAX = 60;

// ── v154: 눌림 체결은 산 뒤 시작한 봉에서 뚫고 내려가야 · 눌림 체결률 · 🎲 무작위 기준 · 재시뮬 방식 바뀐 부검 다시 하기 ─────────
test('⬇ 눌림 체결: 산 봉(사기 전 저점)은 안 셈 · 닿기만 하면 안 셈(0.03% 넘게 뚫어야) · 규칙에 체결률', () => {
  const opened = T0 + 30e3; // 1분봉 중간에 삼
  const t = { at: new Date(T0 + 40 * 60e3).toISOString(), opened: new Date(opened).toISOString(), market: 'KRW-X', entry: 100, pct: 0.1, pnl: 100, why: 'scalpmax', holdMin: 40, stopPct0: 0.8, targetPct0: 1.6 };
  const bar = (i, low) => ({ t: kst(T0 + i * 60e3), open: 100, high: 100.1, low, close: 100 });
  const flat = i => bar(i, 99.95);
  // 산 봉(T0, 사기 전 30초 포함)만 99.7까지 → 예전엔 0.2% 눌림 체결로 셈
  let a = autopsyOf(t, [bar(-1, 99.95), bar(0, 99.7), ...Array.from({ length: 80 }, (_, i) => flat(i + 1))], [], 0.18);
  assert.equal(a.dip['0.2'].f, 0, '산 봉의 저점은 사기 전일 수 있음');
  // 산 뒤 봉이 99.8(=눌림 값)에 닿기만 함 → 안 셈, 99.76(0.04% 뚫음) → 셈
  a = autopsyOf(t, [bar(0, 99.95), bar(1, 99.8), ...Array.from({ length: 80 }, (_, i) => flat(i + 2))], [], 0.18);
  assert.equal(a.dip['0.2'].f, 0);
  a = autopsyOf(t, [bar(0, 99.95), bar(1, 99.76), ...Array.from({ length: 80 }, (_, i) => flat(i + 2))], [], 0.18);
  assert.equal(a.dip['0.2'].f, 1); assert.equal(a.dip['0.3'].f, 0);
  // 시험 결과에 체결률 (안 온 것 · 못 산 유령 포함)
  const ts = Array.from({ length: 24 }, (_, i) => ({ at: kst(T0 + i * 3600e3), market: 'KRW-X', pct: 0 }));
  const aut = Object.fromEntries(ts.map((x, i) => [autKey(x), { base: -0.3, dip: { 0.2: i % 4 ? { f: 1, pct: 0.1 } : { f: 0 } } }]));
  const r = testRule(RULES.find(x => x.id === 'dip02'), ts, aut);
  assert.equal(r.fill, 75); assert.equal(r.rnd, undefined);
});

test('🎲 막기 규칙: 같은 비율을 무작위로 막았다면(막힌 비율 × −평균)을 옆에 · 시험 통과 기준은 그대로', () => {
  // 평균이 마이너스인 거래에서 아무 관계 없는 규칙(돌파 거래대금)이 40%를 막음 → 거래당 이득은 거의 무작위 수준
  const ts = Array.from({ length: 40 }, (_, i) => ({ at: kst(T0 + i * 3600e3), market: 'KRW-X', pct: i % 2 ? -0.4 : 0.1, ent: { pos: i % 5 < 2 ? 95 : 40 }, sit: [] }));
  const r = testRule(RULES.find(x => x.id === 'pos85'), ts);
  assert.equal(r.blocked, 16); assert.equal(r.rnd, +(16 / 40 * 0.15).toFixed(3)); // 평균 −0.15 × 40%
  assert.ok(Math.abs(r.gain - r.rnd) < 0.03, `${r.gain} ≈ ${r.rnd}`);
  assert.equal(r.fill, undefined);
  // 넓힘·회의 규칙엔 무작위 기준 없음
  assert.equal(testRule(RULES.find(x => x.id === 'wide'), ts, {}).rnd, undefined);
});

test('🔬 재시뮬 보정: 지금 방식(v) 부검이 5건 넘으면 그것만 · 다시 부검하다 1분봉 못 받으면 예전 부검 유지(눌림 결과만 뺌)', async () => {
  const ts = Array.from({ length: 12 }, (_, i) => ({ at: kst(T0 + i * 3600e3), market: 'KRW-X', why: 'stop', pct: -0.5 }));
  // 예전 방식 6건은 +0.3 낙관, 지금 방식 6건은 +0.1
  const aut = Object.fromEntries(ts.map((t, i) => [autKey(t), { v: i < 6 ? AUT.v - 1 : AUT.v, base: i < 6 ? -0.2 : -0.4 }]));
  assert.equal(A2.simBias(ts, aut), 0.1);
  const few = Object.fromEntries(ts.map((t, i) => [autKey(t), { v: i < 9 ? AUT.v - 1 : AUT.v, base: i < 9 ? -0.2 : -0.4 }]));
  assert.equal(A2.simBias(ts, few), 0.25); // 지금 방식 3건뿐 → 전부
  // 다시 부검: 1분봉을 못 받으면(오류 · 빈 봉) 예전 원인·기준은 그대로, 다시 안 함
  const tr = [0, 1].map(i => ({ at: new Date(T0 + i * 3600e3).toISOString(), opened: new Date(T0 + i * 3600e3 - 10 * 60e3).toISOString(), market: 'KRW-X', entry: 100, pct: -0.9, pnl: -900, why: 'stop', holdMin: 10, stopPct0: 0.8, targetPct0: 1.6 }));
  const old = t => ({ v: AUT.v - 1, k: autKey(t), at: t.at, main: 'noise', cs: ['noise'], pct: -0.9, pnl: -900, base: -0.98, dip: { 0.2: { f: 1, pct: 0.3 } } });
  S2.save('autopsy', Object.fromEntries(tr.map(t => [autKey(t), old(t)]))); S2.save('autGhost', []); S2.save('autRules', { active: [] });
  let n = 0;
  const api = { candles: async () => { if (n++ < 1) throw new Error('net'); return []; } }; // 첫 거래는 오류, 둘째는 빈 봉
  await A2.autopsyRun(api, tr, 0.18, { now: T0 + 5 * 3600e3, wait: 0 });
  const log = A2.autLog();
  for (const t of tr) {
    const a = log[autKey(t)];
    assert.deepEqual([a.main, a.base, a.redo, a.v, a.failed], ['noise', -0.98, AUT.v, AUT.v - 1, undefined]);
    assert.deepEqual(a.dip, {});
  }
  // 한 번 시도한 건 다시 안 받음
  n = 0; await A2.autopsyRun(api, tr, 0.18, { now: T0 + 6 * 3600e3, wait: 0 });
  assert.equal(n, 0);
  S2.save('autopsy', {}); S2.save('autRules', { active: [] });
});
test('🔬 다시 부검은 새 거래 부검 다음', async () => {
  const mk = i => ({ at: new Date(T0 + i * 3600e3).toISOString(), opened: new Date(T0 + i * 3600e3 - 10 * 60e3).toISOString(), market: 'KRW-' + i, entry: 100, pct: -0.9, pnl: -900, why: 'stop', holdMin: 10, stopPct0: 0.8, targetPct0: 1.6 });
  const tr = [0, 1, 2, 3].map(mk);
  S2.save('autopsy', Object.fromEntries(tr.slice(0, 3).map(t => [autKey(t), { v: AUT.v - 1, k: autKey(t), at: t.at, main: 'noise', cs: [], base: -1 }]))); S2.save('autGhost', []); S2.save('autRules', { active: [] });
  const asked = [];
  await A2.autopsyRun({ candles: async m => { asked.push(m); return []; } }, tr, 0.18, { now: T0 + 9 * 3600e3, wait: 0, max: 2 });
  assert.deepEqual(asked.filter(m => m !== 'KRW-BTC'), ['KRW-3', 'KRW-0']);
  S2.save('autopsy', {}); S2.save('autRules', { active: [] });
});

// v154 리뷰: 회의 전 점검(pre)에 막힌 유령은 AI가 사자고 한 적 없는 후보 → 규칙 시험에서 뺌 (비용만큼 마이너스라 규칙이 제 자리를 지키던 것)
test('👻 v154 리뷰: 회의 전 점검(pre) 유령은 규칙 시험에서 뺌 · 매수 직전 유령과는 따로 기록', () => {
  const ts = Array.from({ length: 40 }, (_, i) => ({ at: kst(T0 + i * 3600e3), market: 'KRW-X', pct: 0, pnl: 0, ent: { pos: 40 }, sit: [] }));
  const gs = Array.from({ length: 25 }, (_, i) => ({ kind: 'skip', pre: 1, at: Date.parse(ts[i].at) + 60e3, market: 'KRW-G', price: 100, stopPct: 0.8, targetPct: 1.6, mode: 'live', ent: { pos: 95 }, sit: [], ids: ['pos85'], sim: -0.25, pct: -0.25 }));
  assert.equal(A2.withGhosts(ts, gs, 'live').length, ts.length, 'pre 유령은 안 끼움');
  const ev = evalRules(A2.withGhosts(ts, gs, 'live'), {}, ['pos85']);
  assert.deepEqual(ev.active, [], '증거 없는 규칙은 내려감 (예전: pre 유령 −0.25 때문에 유지)');
  // AI가 사자고 한 것을 매수 직전이 막은 유령(pre 없음)은 그대로 씀
  const ai = gs.map(g => ({ ...g, pre: undefined }));
  assert.equal(A2.withGhosts(ts, ai, 'live').length, ts.length + 25);
  // 같은 코인을 회의 전 점검이 막은 뒤 회의(4번에 1번)에서 매수 직전이 막아도 'AI가 산다고 한' 유령은 남음
  S2.save('autGhost', []);
  const g = { kind: 'skip', market: 'KRW-Q', price: 100, stopPct: 0.8, targetPct: 1.6, mode: 'live', ids: ['pos85'] };
  assert.ok(A2.addGhost({ ...g, pre: 1 }, T0)); assert.ok(A2.addGhost(g, T0 + 5 * 60e3)); assert.equal(A2.addGhost(g, T0 + 9 * 60e3), null);
  assert.equal(A2.ghosts().length, 2);
  S2.save('autGhost', []);
});

test('🔬 v154 리뷰: 재시뮬 보정은 눌림·넓힘 규칙으로 산 거래(기준이 규칙 없이 샀다면)를 뺌', () => {
  const ts = Array.from({ length: 10 }, (_, i) => ({ at: kst(T0 + i * 3600e3), market: 'KRW-X', why: 'scalpmax', pct: -0.03, ...(i < 5 ? { px0: 100, t0: T0 } : { sp0: 0.8, tp0: 1.6 }) }));
  const aut = Object.fromEntries(ts.map(t => [autKey(t), { v: AUT.v, base: -0.23 }]));
  assert.equal(A2.simBias(ts, aut), 0, '규칙 효과(−0.2)가 보정으로 들어가지 않음');
  const plain = ts.map(({ px0, t0, sp0, tp0, ...t }) => t);
  assert.equal(A2.simBias(plain, aut), -0.2);
});

test('⬇ v154 리뷰: 눌림 규칙으로 실제로 산 거래는 그 칸을 실제 체결로 · 기다리기 시작한 봉도 봄', () => {
  const bars = mkBars(T0 - 60e3, 120, i => (i <= 1 ? 100 : 100.2 + i * 0.03)).map((b, i) => (i === 1 ? { ...b, low: 99.6 } : b));
  const fill = T0 + 45e3, t = { at: new Date(fill + 40 * 60e3).toISOString(), opened: new Date(fill).toISOString(), market: 'KRW-D', entry: 99.8, px0: 100, t0: T0 + 30e3, dipD: 0.2, pct: 1.2, pnl: 1200, why: 'target', holdMin: 40, stopPct0: 0.8, targetPct0: 1.4 };
  const a = autopsyOf(t, bars, bars, 0.18);
  assert.equal(a.dip[0.2].f, 1, '첫 1분 안에 실제로 산 것 (예전: f 0 → 못 산 걸로)');
  assert.equal(a.dip[0.3].f, 1, '더 깊은 칸: 기다리기 시작한 봉의 저점 99.6');
  // 닿기만 한 값에 실제로 산 것도 체결 (예전: 0.03% 뚫어야)
  const touch = mkBars(T0 - 60e3, 120, i => (i <= 2 ? 100 : 100.2 + i * 0.03)).map((b, i) => (i === 2 ? { ...b, low: 99.8 } : b));
  assert.equal(autopsyOf({ ...t, opened: new Date(T0 + 75e3).toISOString() }, touch, touch, 0.18).dip[0.2].f, 1);
  // 20건 다 실제로 샀으면 눌림 규칙이 '못 산 것'으로 손해 보지 않음
  const trs = Array.from({ length: 20 }, (_, i) => ({ ...t, at: new Date(fill + i * 3600e3).toISOString() }));
  const r = testRule(RULES.find(x => x.id === 'dip02'), trs, Object.fromEntries(trs.map(x => [autKey(x), a])));
  assert.deepEqual([r.blocked, r.fill], [0, 100]);
});

test('🗣 v154 리뷰: 코드가 AI 없이 그대로 둔 값(nml.code)은 막은 회의 매도로 안 셈', () => {
  const bars = mkBars(T0 - 60e3, 100, () => 100);
  const t = { at: new Date(T0 + 30 * 60e3).toISOString(), opened: new Date(T0).toISOString(), market: 'KRW-X', entry: 100, pct: -0.5, pnl: -500, why: 'stop', holdMin: 30, stopPct0: 0.8, targetPct0: 1.6 };
  assert.equal(autopsyOf({ ...t, nml: { px: 99.8, code: 1 } }, bars, bars, 0.18).nml, undefined);
  assert.equal(autopsyOf({ ...t, nml: { px: 99.8 } }, bars, bars, 0.18).nml, -0.38);
});

test('🔬 v154 리뷰: 부검 기록이 꽉 차면(300건) 지운 옛 거래 말고 새 거래를 먼저', async () => {
  const mk = i => ({ at: new Date(T0 + i * 60e3).toISOString(), opened: new Date(T0 + i * 60e3 - 10 * 60e3).toISOString(), market: 'KRW-' + i, entry: 100, pct: -0.9, pnl: -900, why: 'stop', holdMin: 10, stopPct0: 0.8, targetPct0: 1.6 });
  const tr = Array.from({ length: 402 }, (_, i) => mk(i));
  S2.save('autopsy', Object.fromEntries(tr.slice(100, 400).map(t => [autKey(t), { v: AUT.v, k: autKey(t), at: t.at, main: null, cs: [], base: -1 }]))); S2.save('autGhost', []); S2.save('autRules', { active: [] });
  const asked = [];
  await A2.autopsyRun({ candles: async m => { asked.push(m); return []; } }, tr, 0.18, { now: T0 + 9 * 3600e3, wait: 0 });
  assert.deepEqual(asked.filter(m => m !== 'KRW-BTC'), ['KRW-400', 'KRW-401'], '지워진 옛 거래(0~99)는 다시 안 함');
  S2.save('autopsy', {}); S2.save('autRules', { active: [] });
});
