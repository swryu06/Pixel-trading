// 📐 v196 차트 단타 2: 🕯 캔들(technicalindicators) · 새 자리 8가지 · 🧨 진짜 하락 · 🪤 종가 확인 손절 · 🛑 손절 조이기 · 🎚 확신도 · 📐 자리 작은 카드 · 📦 버전
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const U = await import('../../app/js/setups.js');
const X = await import('../../app/js/setupsx.js');
const CPm = await import('../../app/js/candlepat.js');
const { PATTERNS } = await import('../../app/vendor/candles.mjs');
const RK = await import('../../app/js/risk.js');
const { exitWhy } = await import('../../app/js/analog.js');
const CG = await import('../../app/js/confgate.js');
const V6 = await import('../../app/js/v196.js');
const SX = await import('../../app/js/sucardx.js');
const J = await import('../../app/js/journal.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

// 고정 씨앗 5분봉 (오르내림 · 가끔 아래꼬리 · 거래 몰림)
function series(n = 6000, seed0 = 7) {
  let seed = seed0; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const T0 = Date.parse('2026-09-01T00:00:00+09:00'), C = { n, t: new Float64Array(n), o: new Float64Array(n), h: new Float64Array(n), l: new Float64Array(n), c: new Float64Array(n), v: new Float64Array(n), u: 5 };
  let p = 1000;
  for (let i = 0; i < n; i++) {
    const o = p, dr = Math.sin(i / 53) * 0.0015 + Math.sin(i / 300) * 0.001, c = o * (1 + dr + (rnd() - 0.5) * 0.01), spike = rnd() < 0.03;
    C.t[i] = Math.round(T0 / 60e3) + i * 5; C.o[i] = o; C.c[i] = c; C.h[i] = Math.max(o, c) * (1 + rnd() * 0.003); C.l[i] = Math.min(o, c) * (1 - rnd() * 0.003 - (spike ? 0.008 : 0));
    C.v[i] = 100 + rnd() * 400 + (spike || rnd() < 0.05 ? 600 : 0); p = c;
  }
  return C;
}
const SER = series(), SI = U.prep(SER);
const hitsOf = id => { const out = []; for (let i = 130; i < SER.n; i++) for (const x of U.detectAt(SER, SI, i)) if (x.id === id) out.push({ i, x }); return out; };

test('🕯 A1 캔들: technicalindicators 3.1.0 캔들만 (tfjs·predictPattern 없음) · MIT 라이선스 · 35가지', () => {
  const src = read('app/vendor/candles.mjs'), code = src.replace(/^\s*\/\/.*$/gm, '');
  assert.ok(!/tfjs|tensorflow|predictPattern|model\.bin|loadLayersModel/i.test(code), '모델 코드 없음');
  assert.match(src, /MIT/); assert.match(read('app/vendor/technicalindicators-LICENSE'), /MIT License/);
  assert.equal(Object.keys(PATTERNS).length, 35);
  for (const n of [...CPm.BULL, ...CPm.BEAR, ...CPm.NEUTRAL]) assert.equal(typeof PATTERNS[n], 'function', n);
  for (const n of [...CPm.BULL, ...CPm.BEAR]) assert.ok(CPm.CP_KO[n], `${n} 한글 이름`);
  // 상승 장악형: 음봉 뒤 그 몸통을 감싸는 양봉
  const mk = rows => ({ n: rows.length, o: Float64Array.from(rows, r => r[0]), h: Float64Array.from(rows, r => r[1]), l: Float64Array.from(rows, r => r[2]), c: Float64Array.from(rows, r => r[3]) });
  const B = mk([[105, 106, 104, 104.5], [104.5, 105, 103, 103.5], [103.5, 104, 102, 102.5], [102.5, 103, 101, 101.2], [101, 104.5, 100.8, 104.2]]);
  assert.ok(CPm.patternsAt(B, 4).bull.includes('bullishengulfingpattern'), JSON.stringify(CPm.patternsAt(B, 4)));
  assert.deepEqual(CPm.patternsAt(B, 2), { bull: [], bear: [] }, '봉 5개 전엔 안 봄');
  assert.equal(B.c.length, 5, '원래 봉을 안 바꿈');
});

test('🕯 A1 캔들 무게: 5분 90일 성적 n ≥ 30 · 비용 뺀 평균 > 0 · 기준선보다 나을 때만 + (0.03~0.15) · 아니면 0', () => {
  const W = (n, m, bm = 0) => CPm.patWeights({ hammerpattern: [n, n, m * n, m * n, 0] }, bm).hammerpattern ?? 0;
  assert.equal(W(29, 0.5), 0, '29번 → 0'); assert.equal(W(30, 0.5), 0.15, '30번 · +0.5% → 0.15 상한');
  assert.equal(W(30, 0.1), 0.05); assert.equal(W(30, 0.02), 0.03, '하한 0.03'); assert.equal(W(30, -0.1), 0, '비용 뺀 평균 − → 0');
  assert.equal(W(100, 0.1, 0.12), 0, '기준선(아무 봉)보다 못함 → 0'); assert.equal(W(100, 0.3, 0.1), 0.1, '기준선 뺀 만큼');
  assert.deepEqual(CPm.patWeights({ bearishengulfingpattern: [100, 100, 50, 50, 0] }), {}, '내림 캔들은 + 무게 없음');
  assert.deepEqual(CPm.CP, { minN: 30, wMin: 0.03, wMax: 0.15, wK: 0.5, bearPen: 0.1, nearA: 0.5 });
  // 시험이 캔들 성적을 쌓음 (지지 근처 봉 · p:이름)
  assert.match(read('app/js/setups.js'), /const atS = pats && A > 0 && S\.l\[i\] <= minL\(S, i - 48, i - 1\) \+ CP\.nearA \* A;/);
});

test('📐 B 새 자리 8가지: 같은 길(detectAt) · 무효선 < 값 · 세기 0~1 · 🔭 미래 엿보기 없음 (자른 봉 = 전체 봉)', () => {
  assert.deepEqual(U.SU_IDS.slice(9), ['md', 'ic', 'fb', 'st', 'mr', 'rb', 'sx', 'sp']);
  assert.deepEqual(X.SX.st, { n: 10, k: 3 }); assert.deepEqual(X.SX.ich, { conv: 9, base: 26, spanB: 52, shift: 26 });
  for (const id of X.SX_IDS) {
    const hs = hitsOf(id); assert.ok(hs.length >= 5, `${id}: ${hs.length}번`);
    for (const { i, x } of hs.slice(0, 20)) { assert.ok(x.stop > 0 && x.stop < SER.c[i], id); assert.ok(x.strength > 0 && x.strength <= 1, id); assert.equal(x.ko, U.SU_KO[id]); }
    const lk = U.suLook(SER, hs.slice(0, 6).map(h => h.i)); assert.equal(lk.ok, true, `${id} ${JSON.stringify(lk.bad)}`);
  }
  // 슈퍼트렌드 자리 = 선이 아래→위로 바뀐 봉 · 일목 구름 = 26봉 전 선행 값
  for (const { i } of hitsOf('st')) { assert.equal(SI.x.stUp[i], 1); assert.equal(SI.x.stUp[i - 1], 0); }
  const ic = SI.x.ic; for (let i = 100; i < 140; i++) { assert.equal(ic.ca[i], ic.sa[i - 26]); assert.equal(ic.cb[i], ic.sb[i - 26]); }
  const T = U.sliceCols(SER, 500), it = X.ichimoku(T), full = X.ichimoku(SER); for (let i = 0; i < 500; i++) assert.ok(Object.is(it.ca[i], full.ca[i]) && Object.is(it.cb[i], full.cb[i]), `구름 ${i}`);
  for (const { i, x } of hitsOf('md').slice(0, 10)) assert.ok(SER.c[i] > SER.o[i], 'MACD 자리는 양봉');
  // 슈퍼트렌드 선이 무효선보다 가까우면 손절 후보 (stopAlt)
  const alt = []; for (let i = 130; i < SER.n && alt.length < 3; i++) for (const x of U.detectAt(SER, SI, i)) if (x.stopAlt) alt.push({ i, x });
  assert.ok(alt.length > 0); for (const { i, x } of alt) { assert.ok(x.stopAlt > x.stop && x.stopAlt < SER.c[i]); assert.ok(Math.abs(x.stopAlt - (SI.x.stLine[i] - 0.1 * SI.atr[i])) < 1e-9); }
  for (const id of X.SX_IDS) assert.equal(X.SX_RULES[id].length, 2, id);
});

test('📐 B 새 자리는 믿을 만해지기 전엔 + 점수 0 (예전 9개는 그대로 +0.3×세기)', () => {
  assert.equal(U.partOf({ id: 'md', ev: null, strength: 1 }), 0, '새 자리 · 성적 없음 → 0');
  assert.equal(U.partOf({ id: 'pb', ev: null, strength: 0.5 }), 0.15, '예전 자리는 그대로');
  assert.ok(U.NEW_IDS.includes('sp') && !U.NEW_IDS.includes('pb'));
});

test('🧨 C 진짜 하락: 지지 아래 마감 · 거래대금 1.5배↑ · 아래 30% 안 마감 → −1.0 · 30분 안 삼 · 자리 없음', () => {
  const C = series(400, 11), n = C.n, k = n - 1;
  const sup = X.supportAt(C, U.prep(C), k); assert.ok(sup > 0);
  C.o[k] = C.c[k - 1]; C.h[k] = C.o[k] * 1.001; C.l[k] = sup * 0.99; C.c[k] = sup * 0.991; C.v[k] = 5000;
  const I = U.prep(C), rd = X.realDropAt(C, I, k);
  assert.ok(rd && rd.until === (C.t[k] + 5 + 30) * 60e3, JSON.stringify(rd));
  const a = U.antiAt(C, I, k).find(x => x.id === 'rd'); assert.ok(a && a.block && a.pen === 1);
  const j = U.judgeAt(C, I, k, 0.18); assert.deepEqual(j.hits, []); assert.ok(j.rd);
  // 거래대금이 안 실리면 진짜 하락 아님
  const C2 = series(400, 11); C2.o[k] = C.o[k]; C2.h[k] = C.h[k]; C2.l[k] = C.l[k]; C2.c[k] = C.c[k]; C2.v[k] = 200;
  assert.equal(X.realDropAt(C2, U.prep(C2), k), null);
  U.RD.set('KRW-RD', 2000); assert.equal(U.rdBlocked('KRW-RD', 1000), 2000); assert.equal(U.rdBlocked('KRW-RD', 2000), 0); assert.equal(U.RD.has('KRW-RD'), false);
  assert.deepEqual(X.SX.rd, { volX: 1.5, lowPart: 0.3, bars: 6, pen: 1 });
});

test('🪤 C 종가 확인 손절: 꼬리만 빠지면 안 팖(wk) · 5분봉 마감이 아래면 팖 · 비상 손절선은 바로 · ⚙ 끄면 예전 · 손절선 올라가면 예전', () => {
  assert.equal(RK.fdHard(100, 99, 1.5), 98.5, 'max(99 − 0.5, 98.5)'); assert.ok(Math.abs(RK.fdHard(100, 99.4, 1.5) - 99.1) < 1e-9); assert.equal(RK.fdHard(100, 98.8, 1.5), 98.5, '손실 한도가 바닥');
  const B = 300e3, t0 = 1000 * B;
  const mk = () => ({ entry: 100, stop: 99, initStop: 99, fd: { s0: 99, hard: 98.5 } }), on = { fakeDropStop: 'on' };
  let p = mk();
  assert.equal(RK.stopHit(p, 98.9, on, t0 + 10e3), '', '손절선 아래 꼬리 → 기다림'); assert.equal(p.fd.dip, 1);
  assert.equal(RK.stopHit(p, 99.3, on, t0 + 200e3), '', '봉 안에서 회복');
  assert.equal(RK.stopHit(p, 99.4, on, t0 + B + 5e3), '', '다음 봉: 위에서 마감했음'); assert.equal(p.fd.wk, 1, '꼬리 무시 1번');
  p = mk(); RK.stopHit(p, 98.9, on, t0 + 10e3); RK.stopHit(p, 98.8, on, t0 + 290e3);
  assert.equal(RK.stopHit(p, 99.2, on, t0 + B + 1e3), 'close', '아래에서 마감 → 팖'); assert.equal(p.fd.p, 'close');
  assert.equal(RK.stopHit(p, 99.5, on, t0 + B + 2e3), 'close', '한 번 확인되면 계속');
  p = mk(); assert.equal(RK.stopHit(p, 98.5, on, t0), 'hard'); assert.equal(p.fd.p, 'hard');
  assert.equal(RK.stopHit(mk(), 98.9, { fakeDropStop: 'off' }, t0), 'stop', '⚙ 끔 = 예전 즉시 손절');
  for (const f of ['checked', 'partialDone', 'locked', 'beDone', 'ran']) assert.equal(RK.stopHit({ ...mk(), [f]: true }, 98.9, on, t0), 'stop', f);
  p = mk(); p.stop = 99.5; assert.equal(RK.stopHit(p, 99.4, on, t0), 'stop', '손절선을 올렸으면 예전처럼 바로');
  assert.equal(RK.stopHit({ entry: 100, stop: 99 }, 98.9, on, t0), 'stop', 'fd 없는 보유(📐 아님)는 예전');
  // 강제 정리 · 시간 손절은 그대로 (checkExit 앞에서)
  assert.equal(RK.checkExit({ ...mk(), scalp: true }, 98.9, { phase: 'flatten' }, on, t0), 'cutoff');
});

test('🪤 C 시험 매도 · 증명: 꼬리는 버팀 · 마감·비상선 · 새 매도가 0.02%p 넘게 못하면(100번↑) 예전으로 · 엔진 필드', () => {
  const bars = [{ open: 100, high: 100.2, low: 99.0, close: 99.8 }, { open: 99.8, high: 100.1, low: 99.6, close: 100 }];
  const o = { rt: 0.18, cc: { hard: 98.5 } };
  assert.notEqual(exitWhy(100, bars, 0.8, 2, { rt: 0.18 }).why === undefined, true);
  const old = exitWhy(100, bars, 0.8, 2, { rt: 0.18 }), cc = exitWhy(100, bars, 0.8, 2, o);
  assert.equal(old.r, -0.8, '예전: 꼬리에 손절'); assert.notEqual(cc.why, 'stop'); assert.equal(o.cc.wk, 1, '꼬리 무시 1번');
  assert.equal(exitWhy(100, [{ open: 100, high: 100.1, low: 99.1, close: 99.15 }, ...bars], 0.8, 2, { rt: 0.18, cc: { hard: 98.5 } }).why, 'stopc');
  assert.equal(exitWhy(100, [{ open: 100, high: 100.1, low: 98.4, close: 99.6 }], 0.8, 2, { rt: 0.18, cc: { hard: 98.5 } }).why, 'hard');
  assert.equal(exitWhy(100, [{ open: 98.3, high: 98.6, low: 98.2, close: 98.5 }], 0.8, 2, { rt: 0.18, cc: { hard: 98.5 } }).why, 'gap');
  const st = n => ({ coins: { a: { u5: { _ci: [n, 0, n * 0.1, 0, 0], _cc: [n, 0, n * 0.07, 0, 0] } } } });
  assert.equal(U.suExitOk(st(99)).ok, true, '100번 전엔 씀'); assert.equal(U.suExitOk(st(100)).ok, false, '0.03%p 못함 → 예전');
  assert.equal(U.suExitOk({ coins: { a: { u5: { _ci: [200, 0, 20, 0, 0], _cc: [200, 0, 18, 0, 0] } } } }).ok, true, '0.01%p 차이는 씀');
  const self = { cfg: { style: 'scalp', chartScalp: 'on', maxLossPct: 1.5 } };
  assert.deepEqual(U.methods.suExitFields.call(self, { scalp: true }, 100, 99), { fd: { s0: 99, hard: 98.5 }, beSoon: 1 });
  assert.deepEqual(U.methods.suExitFields.call({ cfg: { ...self.cfg, fakeDropStop: 'off' } }, { scalp: true }, 100, 99), {});
  assert.deepEqual(U.methods.suExitFields.call(self, { scalp: true, big4: true }, 100, 99), {}, '🐘 은 안 함');
  const eng = read('app/js/engine.js');
  assert.match(eng, /\.\.\.\(p\.plan\?\.su \? this\.suExitFields\?\.\(p, f\.avg, stop\) \|\| \{\} : \{\}\)/);
  assert.match(eng, /\.\.\.\(pos\.fd \? \{ fd: \{ \.\.\.\(pos\.fd\.p \? \{ p: pos\.fd\.p \} : \{\}\), \.\.\.\(pos\.fd\.wk \? \{ wk: pos\.fd\.wk \} : \{\}\) \} \} : \{\}\)/, '거래 기록: 어느 길 · 꼬리 무시');
  assert.match(eng, /const sh = stopHit\(pos, px, this\.cfg\)/, '빠른 감시도 같은 규칙');
});

test('🛑 D 손절 조이기: 최소 max(0.5 ATR, 비용×2) · 손실 한도 1.5% 보다 멀면 안 삼(far) · 슈퍼트렌드 선 · 올리기만 · 본전 앞당김', () => {
  assert.equal(U.SU.maxLoss, 1.5); assert.equal(U.capOf({}), 1.5); assert.equal(U.capOf({ maxLossPct: 9 }), 5); assert.equal(U.capOf({ maxLossPct: 0.1 }), 0.5);
  assert.equal(S.DEFAULT_SETTINGS.maxLossPct, 1.5);
  assert.equal(U.planOf(100, { stop: 99.7 }, 103, 0.2, 0.3).stopPct, 0.6, '비용 0.3 × 2');
  assert.equal(U.planOf(100, { stop: 99.7 }, 103, 1.6, 0.18).stopPct, 0.8, '0.5 ATR');
  let p = U.planOf(100, { stop: 98 }, 103, 0.2, 0.18); assert.equal(p.far, true, '2% > 1.5%');
  p = U.planOf(100, { stop: 98, stopAlt: 99.2 }, 103, 0.2, 0.18); assert.equal(p.far, undefined); assert.equal(p.stopSrc, 'st'); assert.equal(p.stopUse, 99.2);
  assert.equal(U.planOf(100, { stop: 98 }, 103, 0.2, 0.18, 2.5).far, undefined, '⚙ 한도 2.5% 면 삼');
  const pos = { stop: 99 }; RK.ratchet(pos); pos.stop = 98; assert.equal(RK.ratchet(pos), 99, '내려가면 되돌림'); pos.stop = 99.5; assert.equal(RK.ratchet(pos), 99.5);
  const cfg = { feePct: 0.04, slippagePct: 0.05 }; // 왕복 0.18%
  assert.equal(RK.beTrig({ entry: 100, initStop: 99, beR: 1 }, cfg), 101, '보통: 1R');
  assert.ok(Math.abs(RK.beTrig({ entry: 100, initStop: 99, beR: 1, beSoon: 1 }, cfg) - 100.6) < 1e-9, '📐: max(0.6R, 0.45%) = 0.6%');
  assert.ok(Math.abs(RK.beTrig({ entry: 100, initStop: 99.6, beR: 1, beSoon: 1 }, cfg) - 100.4) < 1e-9, '1R(0.4%)가 더 낮으면 그것');
  assert.deepEqual(U.exitOpt(1, 0.18), { beAt: 0.6, cc: { hard: 1.5 } }); assert.deepEqual(U.exitOpt(1, 0.18, 1.5, false), {});
  // 엔진: 손절이 너무 멀면 안 삼 · 매도 회의도 손절선을 내리지 않음
  assert.match(read('app/js/engine.js'), /손절이 너무 멀어 안 삼 \(손절 −\$\{sz\.stopPct\}% > 손실 한도/);
  assert.match(read('app/js/v196.js'), /손절이 너무 멀어 안 삼 \(📐/);
  assert.match(read('app/js/engine-sell.js'), /cur\.stop = Math\.max\(cur\.stop \|\| 0, a\.stop\)/);
  assert.match(read('app/js/codecrew.js'), /\.\.\.\(suUse \? \{ su: pick\.su\.id, suRaw \} : \{\}\)/);
});

test('🎚 E 확신도: 칸 무게 · 있는 칸만 · 0~100 · 칸 3개↑일 때만 관문', () => {
  assert.deepEqual({ ...CG.CG.w }, { ev: 25, win: 10, str: 10, cons: 15, dain: 10, ace: 20, mtf: 10 });
  const all = CG.confOf({ su: { id: 'pb', ev: 0.3, st: { w: 65 }, y: { w: 65 }, strength: 1 }, cnK: 6, ip: { P: 2, C: 0 }, ace: 90, mtf: 3 });
  assert.equal(all.v, 100); assert.equal(all.parts.length, 7);
  const mid = CG.confOf({ su: { id: 'pb', ev: 0, st: { w: 50 }, strength: 0.5 }, cnK: 3, ip: { P: 1, C: 1 }, ace: 70, mtf: 0 });
  assert.equal(mid.v, 50);
  const two = CG.confOf({ ace: 90, cnK: 0 }); assert.equal(two.v, Math.round((20 * 1 + 15 * 0) / 35 * 100)); assert.equal(CG.cgReady(two), false, '칸 2개 → 관문 안 막음');
  assert.equal(CG.confOf({}).v, null); assert.equal(CG.cgReady(mid), true);
  assert.match(CG.confLine(mid), /🧑‍💼 승우 확신 50×20/);
});

test('🎚 E 관문 (엔진 v196Pre): 자동 매수만 · < 문턱이면 lowconf (👻 기록) · 직접 결재는 보여만 · 🔍 구조 매수 안 봄 · 🧨 rdrop · 🛑 sufar', () => {
  mem.clear(); U.RD.clear();
  const said = [], mk = (o = {}) => ({ cfg: { style: 'scalp', chartScalp: 'on', mode: 'dry', maxLossPct: 1.5, ...o }, scalpAuto: true, autoOn: false, ui: { say: (a, t) => said.push(t) }, ghostOf: () => ({ market: 'KRW-A', price: 100, stopPct: 1, targetPct: 2 }), ...V6.methods });
  const res = (o = {}) => ({ market: 'KRW-A', name: '에이', pick: { market: 'KRW-A' }, plan: {}, board: [{ market: 'KRW-A', cnK: 2, mtf: -1 }], ip: { P: 0, C: 1 }, ace: { confidence: 60 }, ...o });
  const e = mk(); let r = res();
  assert.equal(e.v196Pre(r, 100), 'lowconf'); assert.ok(r.cfd.v < 60 && r.cfd.thr === 60);
  assert.ok(said.at(-1).includes('승우가 사자고 해도 안 삽니다'));
  assert.equal(J.trades().length >= 0, true);
  const g = JSON.parse(localStorage.getItem('pt.cfGhost') || localStorage.getItem('cfGhost') || '[]'); assert.ok(g.length === 1 && g[0].cfv === r.cfd.v && g[0].type === 'lowconf', JSON.stringify([...mem.keys()]));
  assert.equal(mk({ confGate: 'off' }).v196Pre(res(), 100), '', '⚙ 끔 → 보여만');
  assert.equal(mk({ mode: 'hand' }).v196Pre(res(), 100), '', '직접 주문');
  assert.equal({ ...mk(), scalpAuto: false }.v196Pre(res(), 100), '', '직접 결재 → 보여만');
  assert.equal(mk().v196Pre(res({ via: 'rescue' }), 100), '', '🔍 구조 매수');
  r = res({ ace: { confidence: 90 }, ip: { P: 2, C: 0 }, board: [{ market: 'KRW-A', cnK: 5, mtf: 2 }] }); assert.equal(mk().v196Pre(r, 100), ''); assert.ok(r.cfd.v >= 60);
  U.RD.set('KRW-A', Date.now() + 10 * 60e3); assert.equal(mk().v196Pre(res(), 100), 'rdrop'); U.RD.clear();
  assert.equal(mk().v196Pre(res({ pick: { market: 'KRW-A', su: { rd: { until: Date.now() + 60e3 } } } }), 100), 'rdrop');
  assert.equal(mk().v196Pre(res({ plan: { su: 'pb', suRaw: 1.8 } }), 100), 'sufar'); assert.ok(said.at(-1).includes('손절이 너무 멀어 안 삼'));
  assert.equal(mk({ chartScalp: 'off' }).v196Pre(res({ plan: { su: 'pb', suRaw: 1.8 }, ace: { confidence: 90 }, ip: { P: 2, C: 0 }, board: [{ market: 'KRW-A', cnK: 5, mtf: 2 }] }), 100), '', '⚙ 차트 단타 끔 → 예전');
  const eng = read('app/js/engine.js');
  assert.match(eng, /\{ const v6 = this\.v196Pre\?\.\(res, price, scoutPos\); if \(v6\) return v6; \}/);
  assert.match(eng, /확신도 \$\{res\.cfd\.v\}/); assert.match(read('app/js/main.js'), /🎚 확신도 <b class=/);
  for (const k of ['lowconf', 'sufar', 'rdrop']) assert.ok(J.OUTCOME_LABEL[k], k);
});

test('🎚 E 문턱 학습: 처음 60 · 20줄마다 50~80 · 날짜 평균 최고 · 후보 30%↑ · 50 밑 안 감', () => {
  mem.clear();
  assert.equal(CG.cgThr(), 60); assert.deepEqual([CG.CG.min, CG.CG.max, CG.CG.every, CG.CG.keepMin], [50, 80, 20, 0.3]);
  const day = d => Date.parse(`2026-12-${String(d).padStart(2, '0')}T03:00:00Z`);
  // 확신도 높을수록 좋음 → 높은 문턱이 낫지만 30% 는 남겨야
  const rows = []; for (let d = 1; d <= 10; d++) for (let k = 0; k < 10; k++) { const cf = 40 + k * 5; rows.push({ at: day(d) + k, cf, pct: (cf - 62) / 20 }); }
  const t = CG.cgTune(rows, 60); assert.equal(t.thr, 75, JSON.stringify(t.table)); assert.ok(t.table[75].keep >= 0.3); assert.ok(t.table[80].keep < 0.3);
  // 낮은 확신도가 더 좋으면 → 50 (밑으로는 안 감)
  assert.equal(CG.cgTune(rows.map(r => ({ ...r, pct: -r.pct })), 60).thr, 50);
  // 날짜 묶음: 하루 큰 + 한 날은 하루 몫만
  const tr = (d, cf, pct) => ({ cfv: cf, pct, opened: new Date(day(d)).toISOString(), mode: 'dry' });
  const trades = []; for (let i = 0; i < 19; i++) trades.push(tr(1 + (i % 5), 70, 0.1));
  assert.equal(CG.cgMaybe(trades, []), null, '19줄 → 아직');
  trades.push(tr(6, 70, 0.1)); const m = CG.cgMaybe(trades, [], day(7)); assert.ok(m && m.n === 20);
  assert.equal(CG.cgMaybe(trades, [{ cfv: 55, pct: -1, at: day(7) }], day(8)), null, '20줄 더 늘어야 다시');
  assert.equal(CG.cgRows([{ cfv: 70, pct: 1, mode: 'hand', opened: '2026-12-01' }]).length, 0, '직접 주문은 뺌');
  assert.deepEqual(CG.cgRows([], [{ cfv: 55, sim: -0.4, at: 5 }, { cfv: 58, at: 6 }]), [{ at: 5, cf: 55, pct: -0.4 }], '👻 채점된 것만 (sim)');
});

test('📐 F 기록 카드: 자리마다 접힌 작은 카드 · 펼칠 때만 · 규칙표 · 칸 · 합격 · 계산 0.2초 · 차트 점', () => {
  const st = { coins: Object.fromEntries(['a', 'b', 'c', 'd', 'e'].map(m => [m, { u5: { pb: [30, 20, 9, 15, 6, -0.9], _b: [30, 15, 0, 5, 5, -1] } }])) };
  const sub = SX.subStat('pb', st); assert.equal(sub.n, 150); assert.equal(sub.ml, -0.9); assert.equal(sub.w, 67); assert.equal(sub.trusted, true); assert.equal(sub.pass, true, '기대 +0.3 ≥ 0.15');
  assert.equal(SX.subStat('md', st).pass, false);
  const html = SX.suSubs(st); assert.equal((html.match(/<details class="su-sub"/g) || []).length, 17); assert.match(html, /합격/); assert.match(html, /아직 합격선 아래/);
  assert.ok(!/<canvas/.test(html), '접힌 상태에선 차트 없음');
  const body = SX.suSubBody('pb', { st, ms: 200, trades: [{ su: 'pb', fd: { p: 'close', wk: 2 } }] });
  for (const w of ['살 때', '팔 때', '손절', '최대 손실 %', '이긴 거래 %', '거래 n번', '-0.9%', '67%', '150번', '계산 0.2초', '<canvas', '꼬리 무시 2번']) assert.ok(body.includes(w), w);
  const C = series(300, 3), pts = SX.suChartPts(C, [{ t: C.t[250], net: 0.5 }, { t: C.t[260], net: -0.4 }, { t: 1, net: 1 }]);
  assert.equal(pts.dots.length, 2); assert.equal(pts.dots[0].win, true); assert.equal(pts.dots[1].win, false); assert.ok(pts.dots[0].q > pts.dots[0].p);
  const main = read('app/js/main.js');
  assert.match(main, /el\.addEventListener\('toggle', ev => suSubOpen\(ev\.target\), true\)/); assert.match(main, /d\.dataset\.done = '1'/);
  assert.match(read('app/index.html'), /<div id="sucard"><\/div><div id="susubs"><\/div>/);
  // 시험이 자리 거래 목록을 돌려줌 (차트 점)
  const tr = { id: 'pb' }; return U.backtest(SER, 0.18, { yieldEvery: 0, trades: tr }).then(r => { assert.equal((tr.list || []).length, r.pb?.[0] || 0); assert.ok(r.pb[5] <= 0, '[5] 가장 큰 손실'); });
});

test('🧪 A2·A3: 기준 값 만드는 도구·파일 · Freqtrade 식 생각은 우리 코드로 (볼린저+RSI · EMA 리본 · 스토캐스틱 RSI)', () => {
  assert.ok(fs.existsSync(new URL('./tools/ta-ref.mjs', import.meta.url))); assert.ok(fs.existsSync(new URL('./fixtures/ta-ref.json', import.meta.url)));
  for (const id of ['mr', 'rb', 'sx']) assert.ok(U.SU_IDS.includes(id));
  const sx = read('app/js/setupsx.js'); assert.ok(!/GPL|Copyright|IStrategy|populate_(entry|buy)_trend|dataframe/i.test(sx), '베낀 코드·글 없음'); assert.match(sx, /우리 말·우리 코드로 새로 씀/);
});

test('📦 G v196: SW pt-v196 + 새 파일 · ⚙ fakeDropStop·maxLossPct·confGate (🛡 묶음 · 화면 칸) · README', () => {
  const sw = read('app/sw.js'); assert.match(sw, /^const V = 'pt-v196';$/m);
  for (const f of ['js/setupsx.js', 'js/candlepat.js', 'js/confgate.js', 'js/v196.js', 'js/sucardx.js', 'vendor/candles.mjs', 'vendor/technicalindicators-LICENSE']) assert.ok(sw.includes(`'${f}'`), f);
  for (const f of fs.readdirSync(new URL('../../app/vendor/', import.meta.url))) assert.ok(sw.includes(`'vendor/${f}'`), f);
  assert.equal(S.DEFAULT_SETTINGS.fakeDropStop, 'on'); assert.equal(S.DEFAULT_SETTINGS.confGate, 'on');
  const html = read('app/index.html'); for (const n of ['fakeDropStop', 'confGate']) assert.match(html, new RegExp(`<select name="${n}"><option value="on">`)); assert.match(html, /<input name="maxLossPct" type="number"/);
  const sui = read('app/js/settingsui.js'); for (const n of ['fakeDropStop', 'maxLossPct', 'confGate']) assert.match(sui, new RegExp(`${n}: \\['safe',`));
  const main = read('app/js/main.js'); assert.match(main, /const NUMS = \['maxLossPct',/); assert.match(main, /for \(const k of \['fakeDropStop', 'confGate'\]\) if \(f\.elements\[k\]\) c\[k\] = /);
  const rd = read('app/README.md'); assert.match(rd, /## 📐 v196 차트 단타 2/); assert.match(rd, /서비스 워커 `pt-v196`/);
  assert.match(read('NOTICE'), /technicalindicators v3\.1\.0/);
  assert.equal(U.SU.ver, 196);
});
