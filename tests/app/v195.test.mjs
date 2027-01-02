// 📐 v195 차트 단타: 자리 찾기 9가지 · 나쁜 자리 · 1년 성적(미래 엿보기 없음) · 줄여 보기 · 후보 · 점수 칸 · 뉴스 깎기 없음/큰 악재 · 토론 바닥 · 성안 손절·목표 · ⚙ 끔 = 예전
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
Object.assign(S.DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
const U = await import('../../app/js/setups.js');
const BSm = await import('../../app/js/buystr.js'); BSm.bsSet({ buyStrength: 'safe' }); // 💪 v196: 이 파일은 v195 문턱 그대로 (🛡 신중 = 기대 0.15 · 합의 5/6)
const { blitzPlan } = await import('../../app/js/codecrew.js');
const { runResearch, aiPicksOf } = await import('../../app/js/agents.js');
const SL = await import('../../app/js/scorelearn.js');
const SB = await import('../../app/js/scorebar.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

// ── 가짜 봉 ──────────────────────────────────────────────────────────────
const T0 = Date.parse('2026-12-01T00:00:00+09:00');
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const bars = (spec, u = 5) => spec.map(([o, h, l, c, v], i) => ({ t: kst(T0 + i * u * 60e3), open: o, high: h, low: l, close: c, value: v }));
const K = (o, h, l, c, v = 100) => [o, h, l, c, v];
const trend = (n, p0, drift, v = 100, wig = 0.15) => { const out = []; let p = p0; for (let i = 0; i < n; i++) { const o = p, c = p * (1 + drift / 100 + (wig / 100) * Math.sin(i * 1.7)); out.push([o, Math.max(o, c) * 1.001, Math.min(o, c) * 0.999, c, v]); p = c; } return out; };
const osc = (n, lo, hi, v = 100) => Array.from({ length: n }, (_, i) => { const p = lo + (hi - lo) * (0.5 + 0.5 * Math.sin(i / 3)), q = lo + (hi - lo) * (0.5 + 0.5 * Math.sin((i + 1) / 3)); return K(p, Math.max(p, q) * 1.0005, Math.min(p, q) * 0.9995, q, v); });
const flat = n => Array.from({ length: n }, (_, i) => K(100, 100.05, 99.95, 100 + (i % 2 ? 0.01 : -0.01)));
const at = (spec, u = 5) => { const C = U.colsOf(bars(spec, u), u), I = U.prep(C); return { C, I, i: C.n - 1 }; };
const ids = spec => { const { C, I, i } = at(spec); return U.detectAt(C, I, i).map(x => x.id); };

const SC = {
  pb: () => { const a = trend(380, 100, 0.05, 100, 0.08); let p = a.at(-1)[3]; const d = trend(4, p, -0.08, 80, 0.02); p = d.at(-1)[3]; return [...a, ...d, K(p, p * 1.003, p * 0.9975, p * 1.0028, 150)]; },
  bo: () => { const a = osc(300, 100, 101), L = Math.max(...a.slice(-20).map(x => x[1])); return [...a, K(100.6, L * 1.006, 100.5, L * 1.005, 400), K(L * 1.005, L * 1.006, L * 1.001, L * 1.002, 120), K(L * 1.002, L * 1.003, L * 0.9995, L * 1.0005), K(L * 1.0005, L * 1.005, L, L * 1.0045, 150)]; },
  sr: () => [...osc(300, 100, 101.5), K(100.4, 100.45, 99.98, 100.35, 130)],
  os: () => { const d = trend(25, 100.5, -0.35, 120, 0.02), p = d.at(-1)[3]; return [...osc(250, 100, 101), ...d, K(p, p * 1.004, p * 0.999, p * 1.0035, 150)]; },
  sq: () => { const b = osc(80, 100.9, 101.1), p = b.at(-1)[3]; return [...osc(200, 99, 103), ...b, K(p, p * 1.009, p * 0.9995, p * 1.008, 500)]; },
  fl: () => { const s = osc(300, 100, 100.6); let p = s.at(-1)[3]; for (let k = 0; k < 5; k++) { s.push(K(p, p * 1.009, p * 0.999, p * 1.008, 350)); p *= 1.008; } const top = p; for (let k = 0; k < 6; k++) { const q = top * (1 - 0.002 * (k % 2)); s.push(K(q, q * 1.0015, q * 0.9975, q * 0.999, 80)); } p = s.at(-1)[3]; s.push(K(p, top * 1.006, p * 0.999, top * 1.005, 200)); return s; },
  vw: () => [...osc(300, 100, 101), ...Array.from({ length: 3 }, () => K(100.3, 100.35, 100.1, 100.15)), K(100.15, 101.2, 100.1, 101.1, 250)],
  gc: () => { const a = trend(300, 100, 0.02, 100, 0.05), d = trend(30, a.at(-1)[3], -0.05, 100, 0.02), u = trend(30, d.at(-1)[3], 0.06, 100, 0.01), all = [...a, ...d, ...u];
    const C = U.colsOf(bars(all), 5), I = U.prep(C); for (let i = 330; i < C.n; i++) if (U.detectAt(C, I, i).some(x => x.id === 'gc')) return all.slice(0, i + 1); return all; },
  vs: () => [...flat(300), K(100, 100.13, 99.99, 100.12, 600)],
};

test('📐 자리 9가지: 가짜 봉마다 맞음 · 평평한 봉엔 아무것도 없음 · 모양 { id, ko, hit, strength 0..1, stop < 값, why }', () => {
  assert.deepEqual(U.SU_IDS.slice(0, 9), ['pb', 'bo', 'sr', 'os', 'sq', 'fl', 'vw', 'gc', 'vs']); // v196: 뒤에 8가지 더
  for (const [id, mk] of Object.entries(SC)) {
    const { C, I, i } = at(mk()), hs = U.detectAt(C, I, i), h = hs.find(x => x.id === id);
    assert.ok(h, `${id} 맞음 (${hs.map(x => x.id)})`);
    assert.equal(h.hit, true); assert.equal(h.ko, U.SU_KO[id]); assert.ok(h.strength > 0 && h.strength <= 1, id); assert.ok(h.stop > 0 && h.stop < C.c[i], id); assert.ok(h.why.length > 3, id);
  }
  assert.deepEqual(ids(osc(400, 100, 100.3)), [], '잔잔한 물결: 자리 없음');
  assert.deepEqual(ids(trend(400, 100, 0, 100, 0.1)), []);
  assert.deepEqual(ids(trend(400, 120, -0.05, 100, 0.05)), [], '꾸준히 내림: 반등 신호 없음');
  assert.deepEqual(U.detectAt(...Object.values(at(flat(60)))), [], '봉 모자람 (120개 미만) → 없음');
});

test('📐 자리별 안 맞는 경우: 거래대금 없음 돌파 · 1시간 내림 눌림 · 과열 RSI · 늦은 급등', () => {
  const noVol = SC.bo().map((x, k, a) => (k === a.length - 4 ? [x[0], x[1], x[2], x[3], 100] : x));
  assert.ok(!ids(noVol).includes('bo'), '거래대금 2배 안 되는 돌파는 아님');
  const vsLate = [...flat(300), K(100, 100.45, 99.99, 100.44, 600)];
  assert.ok(!ids(vsLate).includes('vs'), '바닥에서 2 ATR 넘게 오른 뒤엔 늦음');
  const vsTwice = [...flat(298), K(100, 100.05, 99.99, 100.02, 400), K(100.02, 100.05, 99.98, 100, 100), K(100, 100.13, 99.99, 100.12, 600)];
  assert.ok(!ids(vsTwice).includes('vs'), '첫 거래량 봉이 아님');
  const vwNoVol = SC.vw().map((x, k, a) => (k === a.length - 1 ? [x[0], x[1], x[2], x[3], 100] : x));
  assert.ok(!ids(vwNoVol).includes('vw'), '거래대금 없이 VWAP 위는 아님');
  // 🕯 캔들: 확인 가점만 (자리 목록엔 없음)
  const { C, I } = at(SC.pb());
  assert.ok(U.candleAt(C, C.n - 1, I.atr[C.n - 1]), '상승 장악형');
  assert.ok(!U.SU_IDS.includes('cd'));
});

test('📐 나쁜 자리: 추격 · 윗꼬리 매물 · 저항 바로 밑 · 하락 추세 역행 (과매도 반등은 예외) · 감점 %p', () => {
  const ch = at([...osc(300, 100, 100.6), ...trend(4, 100.3, 1.0, 200, 0)]);
  assert.deepEqual(U.antiAt(ch.C, ch.I, ch.i).map(a => a.id), ['chase']);
  const s = osc(300, 100, 101), hh = Math.max(...s.slice(-48).map(x => x[1]));
  for (let k = 0; k < 3; k++) s.push(K(100.8, hh * 1.001, 100.75, 100.82, 120));
  const wk = at(s); assert.ok(U.antiAt(wk.C, wk.I, wk.i).some(a => a.id === 'wick'));
  const bo = at(SC.bo()); assert.ok(U.antiAt(bo.C, bo.I, bo.i).some(a => a.id === 'nearR'), '돌파 뒤 저항 0.5 ATR 안');
  const dn = at(trend(700, 120, -0.03, 100, 0.05), 15);
  assert.equal(dn.I.h1[dn.i], -1); assert.equal(dn.I.h4[dn.i], -1);
  assert.deepEqual(U.antiAt(dn.C, dn.I, dn.i).map(a => a.id), ['down']);
  assert.deepEqual(U.antiAt(dn.C, dn.I, dn.i, null, true).map(a => a.id), [], '과매도 반등이면 하락 역행 아님');
  assert.deepEqual(U.antiAt(dn.C, dn.I, dn.i, { h1: 1, h4: -1 }).map(a => a.id), [], '살 때는 차트 특징(1시간·4시간 방향)을 씀');
  assert.deepEqual(U.SU.pen, { chase: 0.3, wick: 0.15, nearR: 0.15, down: 0.25, rd: 1, bearR: 0.1 }); // v196: 🧨 진짜 하락 · 🕯 저항 근처 내림 캔들
  const fl = at(trend(400, 100, 0, 100, 0.1)); assert.deepEqual(U.antiAt(fl.C, fl.I, fl.i), []);
});

test('📐 손절·목표: 자리 무효선 → 0.5~1.2% (ATR·비용 바닥) · 목표 다음 저항 (손절×1.7·비용×3 ~ max(2.5, 손절×1.7)) · 손익비 < 1.5 표시', () => {
  const rt = 0.18;
  let p = U.planOf(100, { stop: 99.7 }, 103, 0.2, rt); assert.equal(p.stopPct, 0.5, '0.3% → 바닥 max(0.5, 0.5 ATR, 비용)');
  p = U.planOf(100, { stop: 99.7 }, 103, 1.4, rt); assert.equal(p.stopPct, 0.7, 'ATR 1.4% → 0.5 ATR = 0.7% 바닥');
  p = U.planOf(100, { stop: 99.7 }, 103, 0.2, 0.6); assert.equal(p.stopPct, 1.2, 'v196: 비용이 크면 손절도 비용×2 이상 (1.2% 상한)');
  p = U.planOf(100, { stop: 97 }, 103, 0.2, 0.18); assert.equal(p.stopPct, 1.2, '3% → 1.2% 상한'); assert.equal(p.wide, true);
  p = U.planOf(100, { stop: 99.2 }, 102, 0.3, 0.18); assert.equal(p.stopPct, 0.8); assert.equal(p.targetPct, 2, '저항 +2% (1.36~2.5 안)'); assert.equal(p.rr, 2.5); assert.equal(p.rrOk, true);
  p = U.planOf(100, { stop: 99.2 }, 100.5, 0.3, 0.18); assert.equal(p.targetPct, 1.36, '저항이 가까워도 목표는 손절×1.7'); assert.equal(p.rrOk, false);
  p = U.planOf(100, { stop: 99.2 }, 110, 0.3, 0.18); assert.equal(p.targetPct, 2.5, '먼 저항 → 2.5% 상한');
  p = U.planOf(100, { stop: 99.2, target: 101.5 }, 103, 0.3, 0.18); assert.equal(p.targetPct, 1.5, '자리 목표가 더 가까우면 그것');
  // 비용을 넘어야: 목표 ≥ 왕복 비용 × 3
  p = U.planOf(100, { stop: 99.5 }, null, 0.2, 0.4); assert.ok(p.targetPct >= 1.2);
});

test('📐 1년 성적: 다음 봉 시가 · 겹침 없음 · 비용 뺌 · 🔭 미래 엿보기 없음 (전체 봉 = 자른 봉)', async () => {
  const spec = [...trend(200, 100, 0.03, 100, 0.3)];
  for (let r = 0; r < 6; r++) { spec.push(...SC.bo().slice(-60).map(x => x.map((v, k) => (k < 4 ? v * (1 + r * 0.01) : v)))); spec.push(...osc(40, 100 + r, 101 + r)); }
  const C = U.colsOf(bars(spec), 5);
  const r1 = await U.backtest(C, 0.18, { yieldEvery: 0 }), r2 = await U.backtest(C, 0.18, { yieldEvery: 500 });
  assert.deepEqual(r1, r2, '쉬어 가도 같은 결과');
  assert.ok(Object.keys(r1).length > 0, '자리 몇 개는 나옴');
  for (const [id, a] of Object.entries(r1)) { if (id.startsWith('q:') || id === '_s0') { assert.equal(a.length, 3, id); continue; } /* v196 검사: 🕯 캔들 [n, 합, 제곱 합] */ assert.ok(U.SU_IDS.includes(id) || ['_b', '_ci', '_cc'].includes(id) || /^[a-z]+@[12]$/.test(id) && U.SU_IDS.includes(id.split('@')[0]) /* v199 늦게 본 자리 */ || (U.SU_IDS.includes(id.split('|')[0]) && U.ANTI_KO[id.split('|')[1]]), id); /* v199: 자리|나쁜 자리 */ /* v196: 🪤 매도 비교 */ assert.equal(a.length, 6); /* v196: [5] 가장 큰 손실 */ assert.ok(a[0] >= a[1]); }
  assert.ok(r1._b?.[0] > 5, '기준선: 자리 없이 아무 봉에서나 (겹치지 않게)');
  const hi = await U.backtest(C, 1.0, { yieldEvery: 0 }), sum = o => Object.values(o).reduce((s, a) => s + a[2], 0);
  assert.ok(sum(hi) < sum(r1), '비용이 크면 성적이 나쁨');
  const lk = U.suLook(C, [130, 200, 260, 330, 400, C.n - 2]); assert.equal(lk.ok, true, JSON.stringify(lk.bad));
  // 미래를 쓰는 지표면 잡힘
  const src = read('app/js/setups.js');
  assert.match(src, /const ent = S\.o\[i \+ 1\]/, '다음 봉 시가'); assert.match(src, /exitWhy\(ent, bars, p\.stopPct, p\.targetPct, o\); return \{ net: w\.r - rt/); // v196: 살 때와 같은 매도 규칙
  assert.match(src, /if \(S\.t\[i \+ mb\] - S\.t\[i\] > mb \* u\) continue/, '봉이 비면 건너뜀');
  assert.deepEqual(await U.backtest(U.colsOf(bars(flat(50)), 5), 0.18), {}, '봉 모자람 → 빈 성적');
});

test('📐 줄여 보기: 표본 적으면 전체 평균 쪽 · 전체도 적으면 −0.05% 쪽 · 20번↑ 믿음 · 코인 자체 20 미만이면 점수 칸 최대 +1.5', () => {
  assert.equal(+U.shrink(0, 0, 0, 0).toFixed(3), -0.05, '아무것도 없으면 사전값');
  const g = (100 * 0.4 + 40 * -0.05) / 140;
  assert.equal(+U.shrink(0, 0, 100, 40).toFixed(4), +g.toFixed(4), '코인 표본 0 → 줄인 전체 평균');
  assert.equal(+U.shrink(200, 200 * 0.8, 100, 40).toFixed(4), +((160 + 20 * g) / 220).toFixed(4));
  const st = { coins: { 'KRW-A': { at: 1, u5: { pb: [10, 6, 5, 7, 2] }, u15: { pb: [5, 3, 1, 2, 1] } }, 'KRW-B': { at: 1, u5: { pb: [30, 18, 9, 15, 6] } } } };
  assert.deepEqual(U.coinArr(st, 'KRW-A', 'pb'), [10, 6, 5, 7, 2, 0], '🔧 기대 수익은 5분봉만'); /* v196: [5] 가장 큰 손실 (예전 기록은 0) */
  assert.deepEqual(U.coinArr(st, 'KRW-A', 'pb', U.ALL_U), [15, 9, 6, 9, 3, 0], '화면: 5분 + 15분');
  assert.deepEqual(U.allArr(st, 'pb'), [40, 24, 14, 22, 8, 0]); assert.equal(U.allArr(st, 'pb').coins, 2);
  assert.deepEqual(U.allArr(st, 'pb', U.EV_U, 'KRW-A'), [30, 18, 9, 15, 6, 0], '🔧 이 코인은 뺌');
  let e = U.evStat(st, 'KRW-A', 'pb'); assert.equal(e.trusted, false, '🔧 코인 2개 → 아직 안 믿음 (5개·100번↑)'); assert.equal(e.coinOk, false); assert.equal(e.coin.n, 10); assert.equal(e.coin.w, 60); assert.equal(e.coin.pf, 3.5);
  for (const m of ['KRW-C', 'KRW-D', 'KRW-E']) st.coins[m] = { at: 1, u5: { pb: [25, 14, 5, 10, 5] } };
  e = U.evStat(st, 'KRW-A', 'pb'); assert.equal(e.trusted, true, '코인 5개 · 115번'); assert.equal(e.coinOk, false, '이 코인 10번 < 20');
  assert.equal(U.evStat(st, 'KRW-A', 'sq').trusted, false, '전체 표본 없음 → 성적 쌓는 중');
  assert.equal(U.suReady(st), true); assert.equal(U.suReady({ coins: { a: { u5: { pb: [1, 1, 1, 1, 0] } } } }), false, '콜드 스타트');
  assert.equal(U.suReady({ ...st, leak: { at: 1 } }), false, '🔭 엿보기 걸림 → 안 씀'); assert.equal(U.evStat({ ...st, leak: { at: 1 } }, 'KRW-A', 'pb').trusted, false);
  assert.equal(U.partOf({ ev: 1, coinOk: false, strength: 1 }), 1.5); assert.equal(U.partOf({ ev: 1, coinOk: true, strength: 1 }), 3);
  assert.equal(U.partOf({ ev: -1, coinOk: true }), -1.5); assert.equal(U.partOf({ ev: 0.2, coinOk: true }), 0.8);
  assert.equal(U.partOf({ ev: null, strength: 0.5 }), 0.15, '성적 없음 → +0.3 × 세기'); assert.equal(U.partOf({ ev: null, strength: 1 }, 0.3), -0.9);
  assert.equal(U.partOf(null, 0.15), -0.6, '자리 없음 → 감점만'); assert.equal(U.partOf(null, 0), 0);
});

test('📐 살 때 판단 (liveSetup): 닫힌 5분봉만 · 1년 성적으로 기대 수익 · 감점 · 한 줄', () => {
  const B5 = bars(SC.bo()), last = Date.parse(B5.at(-1).t + '+09:00');
  const st = { coins: Object.fromEntries(['KRW-X', 'KRW-P', 'KRW-Q', 'KRW-R', 'KRW-S'].map(m => [m, { at: 1, rt: 0.18, u5: { bo: [40, 26, 20, 30, 10] }, u15: { bo: [50, 30, 10, 20, 10] } }])) };
  const su = U.liveSetup(B5, { at: last + 5 * 60e3, rt: 0.18, st, market: 'KRW-X' });
  assert.equal(su.id, 'bo'); assert.ok(su.trusted);
  const pen = su.pen;
  const m = +U.shrink(40, 20, 160, 80).toFixed(3), want = +(m - pen).toFixed(3);
  assert.equal(su.ev, want, '줄인 평균(이 코인 빼고 전체 쪽) − 감점 (🔧 v199 세기 안 곱함) · 기준선 없음 → 그대로');
  assert.equal(su.part, +Math.min(3, Math.max(-1.5, want * 4)).toFixed(2));
  assert.ok(su.stopPx > 0 && su.stopPx < su.price && su.targetPx > su.price && su.stopLo >= 0.5, '성안이 쓸 무효선·목표 가격');
  assert.match(U.suLine(su), /^📐 💥 거래량 돌파 \+ 되돌림 · 5분 90일 65% · 평균 \+0\.5% \(40번\) · 1년\(15분\) 60% · 기대 /);
  // 🔧 v195 검사: 이 코인 실제 비용(호가 차이 0.5%)이 시험 비용(0.18%)보다 크면 그만큼 더 뺌
  const wide = U.liveSetup(B5, { at: last + 5 * 60e3, rt: 0.68, st, market: 'KRW-X' });
  assert.equal(wide.extra, 0.5); assert.equal(wide.ev, +(want - 0.5).toFixed(3)); assert.equal(U.suWorth(wide), false);
  // 🔧 기준선: 아무 봉에서나 사도 +0.4% (오르기만 한 코인) → 자리 평균 − 기준선만 셈
  const stB = JSON.parse(JSON.stringify(st)); for (const c of Object.values(stB.coins)) c.u5._b = [200, 140, 80, 120, 40];
  const tr = U.liveSetup(B5, { at: last + 5 * 60e3, rt: 0.18, st: stB, market: 'KRW-X' }), eB = U.evStat(stB, 'KRW-X', 'bo');
  assert.ok(eB.base > 0.35 && eB.raw > eB.base && Math.abs(eB.m - (eB.raw - (eB.base - 0.1) / 2)) < 0.0015, '🔧 v199 자리가 기준선보다 나으면 자리 평균 · 검토 뒤: 기준선 0.1 넘는 만큼 절반은 뺌'); assert.ok(tr.ev < su.ev && tr.ev > su.ev - eB.base, `${tr.ev} ${su.ev}`);
  const stC = JSON.parse(JSON.stringify(st)); for (const c of Object.values(stC.coins)) c.u5._b = [200, 160, 160, 170, 10];
  const eC = U.evStat(stC, 'KRW-X', 'bo'); assert.ok(eC.base > eC.raw && eC.m < eC.raw, '기준선보다 못한 자리 → 자리 평균 − 기준선'); assert.ok(U.liveSetup(B5, { at: last + 5 * 60e3, rt: 0.18, st: stC, market: 'KRW-X' }).ev < su.ev);
  const early = U.liveSetup(B5, { at: last + 4 * 60e3, rt: 0.18, st, market: 'KRW-X' });
  assert.notEqual(early.price, su.price, '마지막 봉이 안 닫혔으면 그 봉은 안 씀');
  const none = U.liveSetup(bars(trend(400, 100, 0, 100, 0.1)), { at: Date.now(), st, market: 'KRW-X' });
  assert.equal(none.id, null); assert.equal(none.part, 0); assert.equal(U.suWorth(none), false);
  assert.equal(U.liveSetup(bars(flat(50)), { at: Date.now() }), null, '봉 모자람');
});

test('📐 후보 고르기 (🔧 v226.8): 점수 순 후보 그대로 · 자리 기대로 안 바꾸고 안 거름 · 자리는 붙여 둠', () => {
  const s = (m, o = {}) => ({ market: m, name: m, sim: {}, ...o });
  const A = s('A', { su: { id: 'pb', ev: 0.3 } }), Bk = s('B', { su: { id: 'bo', ev: 0.6 } }), Cc = s('C', { su: { id: 'sq', ev: 0.1 } }), D = s('D', { su: { id: null, ev: null } }), E = s('E', { sim: { knn: { n: 30, ev: 0.2 } } }), F = s('F', { fav: true }), G = s('G', { su: { id: null } }), H = s('H', { focus: true });
  const scored = [D, E, G, Cc, A, Bk, F, H];
  const got = U.suPick(scored, [D, E, G, Cc, Bk], 5);
  assert.deepEqual(got.map(x => x.market), ['D', 'E', 'G', 'C', 'B', 'F', 'H'], '점수 순 그대로 (자리 없음·기대 낮음도 남김) · 빠진 고른 코인·박스 돌파 코인은 뒤에 붙임');
  assert.deepEqual(got.map(x => x.suWhy), ['score', 'score', 'score', 'score', 'setup', 'keep', 'keep']);
  assert.equal(got[3].su.ev, 0.1, '자리는 붙여 둠 (점수용)');
  assert.deepEqual(U.suPick([F, H], [F, H], 3).map(x => x.suWhy), ['keep', 'keep']);
  assert.deepEqual(U.suPick([D, G], [D, G], 3).map(x => x.market), ['D', 'G'], '자리 없어도 후보 그대로');
  assert.equal(U.SU.margin, 0.15);
  // AI 직원이 볼 후보: ↩ v226.7 자리 기대 순 뺌 → 코드 점검 없으면 예전 순서 그대로 (5번째 인자 무시)
  const ps = [{ market: 'a', su: { ev: 0.1 } }, { market: 'b', su: { ev: 0.5 } }, { market: 'c' }];
  assert.deepEqual(aiPicksOf(ps, null, 1, 2, p => p?.su?.ev).map(p => p.market), ['a', 'b']);
  assert.deepEqual(aiPicksOf(ps, null, 1, 1, p => p?.su?.ev).map(p => p.market), ['a'], 'v226.7: 자리 기대 높은 b 가 앞서지 않음');
  assert.deepEqual(aiPicksOf(ps, null, 1, 1).map(p => p.market), ['a'], '예전');
});

test('📰 뉴스·커뮤니티는 더하기만 · 큰 악재 키워드만 막음 (해제·호재는 아님)', () => {
  assert.equal(U.newsClamp('NOVA', -1.2, true), -0.36); assert.equal(U.newsClamp('VIBE', -0.5, true), -0.15); assert.equal(U.newsClamp('NOVA', 0.7, true), 0.7);
  assert.equal(U.newsClamp('TARO', -1, true), -1, '차트는 그대로'); assert.equal(U.newsClamp('NOVA', -1, false), -1, '⚙ 끔 → 예전');
  const n = t => ({ news: [{ market: 'KRW-ABC', title: t, summary: '', sentiment: '악재' }], items: [] });
  for (const t of ['ABC 상장폐지 결정', '거래지원 종료 안내', '투자 유의 종목 지정', '투자경고 지정', 'ABC 유의종목 지정', '입출금 중단 공지', '출금 중지', 'ABC 해킹 피해', '보안 사고 발생'])
    assert.match(U.hardVeto('KRW-ABC', n(t)), /큰 악재/, t);
  assert.equal(U.hardVeto('KRW-ABC', n('유의종목 지정 해제')), '', '해제는 호재');
  assert.equal(U.hardVeto('KRW-ABC', n('가격 급락 · 고래 매도')), '', '보통 악재는 안 막음 (단타)');
  assert.equal(U.hardVeto('KRW-XYZ', n('ABC 상장폐지')), '', '다른 코인');
  assert.equal(U.hardVeto('KRW-ABC', { news: [{ market: '*', title: 'ABC 거래지원 종료', sentiment: '악재' }] }), '큰 악재 뉴스 (막음): ABC 거래지원 종료', '심볼로 찾음');
  assert.equal(U.hardVeto('KRW-ABC', { news: [{ market: 'KRW-ABC', title: '해킹 피해 복구 완료', sentiment: '호재' }] }), '');
  assert.match(U.hardVeto('KRW-ABC', { items: [{ market: 'KRW-ABC', score: -2, view: '입출금 중단 우려', evidence: [] }] }), /기찬 큰 악재/);
  assert.equal(U.hardVeto('KRW-ABC', { items: [{ market: 'KRW-ABC', score: -1, view: '입출금 중단 우려' }] }), '', '강한 음수(−1.5↓)만');
});

test('🗣 토론 바닥 (차트 단타): 살 자리 기대 ≥ +0.15% 또는 합의 5/6↑ · 메모 글', () => {
  assert.equal(U.suFloor({ su: { id: 'pb', ev: 0.15 } }), true); assert.equal(U.suFloor({ su: { id: 'pb', ev: 0.14 } }), false);
  assert.equal(U.suFloor({ su: { id: null, ev: null }, cnK: 5 }), true); assert.equal(U.suFloor({ su: { id: null }, cnK: 4 }), false);
  assert.equal(U.suFloor({ su: { id: 'pb', ev: null } }), false, '성적 쌓는 중 자리는 토론 안 함');
  assert.equal(U.suFloorNote({ su: { id: null } }), '토론 안 함: 📐 차트 자리 없음 (AI 0원)');
  assert.equal(U.suFloorNote({ su: { id: 'pb', ev: 0.05 } }), '토론 안 함: 📐 📈 눌림 반등 기대 수익 +0.05% < 비용 문턱 +0.15% (AI 0원)');
});

// ── 회의 (점수판) ─────────────────────────────────────────────────────────
const pick = (m, name, price, su) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 1, sim: null, book: null, ...(su !== undefined ? { su } : {}) });
const SUA = { id: 'pb', ko: '📈 눌림 반등', ev: 0.4, part: 1.6, strength: 0.8, stopPct: 0.7, targetPct: 1.5, stopPx: 993, stopLo: 0.5, targetPx: 1015, price: 1000, at: Date.now(), st: { n: 30, w: 58, m: 0.42, pf: 1.4 }, anti: [] };
const SUB = { id: null, ev: null, part: -0.6, anti: [{ id: 'chase', ko: '추격', why: '15분 +3%' }] };
const PK = () => [pick('KRW-AAA', '에이', 1000, SUA), pick('KRW-BBB', '비비', 2000, SUB), pick('KRW-CCC', '씨씨', 3000)];
function fakeLLM(sc, picks, news = [], zv = 'HOLD') {
  const calls = [], reqs = [];
  return { calls, reqs, async ask(q) {
    const { who } = q; calls.push(who); reqs.push(q);
    const items = picks.map((p, i) => ({ market: p.market, score: (sc[who] || [])[i] ?? 0, view: '보통', evidence: ['근거 1'] }));
    let j;
    if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [], items };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: who === 'NOVA' ? news : [], items };
    else if (who === 'BULL' || who === 'BEAR') return { text: `${who} 의견`, json: null };
    else j = who === 'ZEN' ? (zv === 'BUY' ? { verdict: 'BUY', conviction: 80, thesis: '논리', key_evidence: ['근거 1'], invalidation: '무효', summary: '판정', risk_codes: [], risk_evidence: '' } : { verdict: 'HOLD', conviction: 60, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: ['downtrend'], risk_evidence: 'x' }) : who === 'ACE' ? { decision: 'HOLD', confidence: 40, summary: '관망' } : { stop_price: 980, target_price: 1030, size_pct: 50, rationale: '', summary: '계획' };
    return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
  } };
}
const W1 = Object.fromEntries(['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'].map(a => [a, { n: 20, w: 1 }]));
const cfg0 = o => ({ ...S.DEFAULT_SETTINGS, scoreCenter: 'off' /* ⚖ v228.x 영점 끔 = 예전 합계 */, stfPlan: 'off', buyStrength: 'safe', codeCrew: false, riskTeam: false, style: 'scalp', relayUrl: '', strongFast: false, maxReview: 2, zenCheck: false, openDebate: false, zenOff: false, preCheck: false, ...o });
const ctx = (picks, extra = {}, cfg = {}, su = true) => ({
  cfg: cfg0(cfg), snap: { picks: picks.map(p => ({ ...p, ticker: { ...p.ticker } })), market: {}, ...(su ? { su: true } : {}) }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: { ...W1, Q: { n: 8, w: 0.5 }, KNN: { n: 8, w: 0 }, SETUP: { n: 8, w: 1 } }, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, ...extra,
});
const io = () => { const said = []; return { said, busy() {}, say: (a, t) => said.push([a, t]), note() {}, recall: () => [], consensus() {} }; };
const tot = (r, m) => r.board.find(b => b.market === m).total;

test('📐 점수판: 차트 자리 칸 (−1.5~+3) · 민재 ×1.5 · 시완 차트 ×1.5 · 기찬·영민 감점 ×0.3 · parts.SETUP · ⚙ 끔/자리 계산 안 한 스캔 = 예전', async () => {
  mem.clear();
  const P = PK(), sc = { TARO: [1, 1, 1], NOVA: [-2, -2, -2], VIBE: [-1, -1, -1], DIANA: [0.5, 0.5, 0.5], LEVI: [0, 0, 0] };
  const old = await runResearch(fakeLLM(sc, P), ctx(P, {}, {}, false), io());
  const on = await runResearch(fakeLLM(sc, P), ctx(P), io());
  const off = await runResearch(fakeLLM(sc, P), ctx(P, {}, { chartScalp: 'off' }), io());
  assert.equal(tot(off, 'KRW-AAA'), tot(old, 'KRW-AAA'), '⚙ 끔 = 예전'); assert.equal(tot(off, 'KRW-BBB'), tot(old, 'KRW-BBB'));
  // 예전 = 민재 1 + 기찬 −2 + 재윤 0.5 + q 1 × 0.5 = 0 · 차트 단타 = 민재 1.5 + 0 + 0.5 + 0.75 = 2.75 (+ 자리 칸)
  // 🔧 v195 검사: 가점·×1.5·뉴스 못 깎음은 살 자리(기대 ≥ 문턱) 후보만 → 자리 없는·계산 못 한 후보는 예전 점수 그대로
  assert.equal(tot(old, 'KRW-CCC'), 0); assert.equal(tot(on, 'KRW-CCC'), 0, '자리 계산 못 한 후보: 예전 그대로'); assert.equal(tot(on, 'KRW-BBB'), tot(old, 'KRW-BBB'), '자리 없음: 예전 그대로');
  assert.equal(tot(on, 'KRW-AAA'), +(2.75 - 0.6 + 1.6).toFixed(2)); // 기찬 −2 → ×0.3 = −0.6
  const a = on.board.find(b => b.market === 'KRW-AAA');
  assert.equal(a.suD, +(2.75 - 0.6 + 1.6 - tot(old, 'KRW-AAA')).toFixed(2), 'suD = 차트 단타로 더해진 몫 (⭐·관문·기록은 뺀 합계로)');
  assert.ok(!('suD' in on.board.find(b => b.market === 'KRW-BBB')));
  assert.equal(a.parts.SETUP, 1.6); assert.equal(a.parts.NOVA, -2, '기록은 원래 점수'); assert.deepEqual(a.su, { id: 'pb', ev: 0.4, part: 1.6, st: SUA.st });
  assert.ok(!('SETUP' in on.board.find(b => b.market === 'KRW-CCC').parts)); assert.ok(!('SETUP' in on.board.find(b => b.market === 'KRW-BBB').parts)); assert.ok(!old.board.some(b => 'SETUP' in b.parts || b.su));
  // 계산 보기
  const L = SB.calcLines(on, 'KRW-AAA').join('\n');
  assert.match(L, /📐 차트 자리 \+1\.6점 \(📈 눌림 반등\)/); assert.match(L, /차트 품질 점수 q 1 × 0\.75 = \+0\.75점/); assert.match(L, /기찬 −2 × 성적 가중치 1 = −0\.6점/);
});

test('🗣 차트 단타 바닥: 자리 없음·기대 < 비용 후보는 토론 안 함 (AI 0원 · 메모) · 큰 악재는 차트가 좋아도 안 삼 · 승우 한 줄', async () => {
  mem.clear();
  const P = PK(), sc = { TARO: [2, 2, -2], DIANA: [2, 2, -2] };
  const llm = fakeLLM(sc, P, [], 'BUY'), say = io();
  const r = await runResearch(llm, ctx(P, {}, { openDebate: true }), say);
  assert.equal(r.notes['KRW-BBB'], '토론 안 함: 📐 차트 자리 없음 (AI 0원)');
  assert.ok(llm.calls.includes('BULL'), '에이는 자리 기대 +0.4% → 토론');
  const ace = llm.reqs.find(q => q.who === 'ACE');
  assert.ok(ace, '승우 결재'); { assert.match(ace.user, /📐 📈 눌림 반등 · 5분 90일 58% · 평균 \+0\.42% \(30번\) · 기대 \+0\.4%\n단타: 뉴스는 큰 악재만 막고 나머지는 참고/); assert.doesNotMatch(ace.system, /단타: 뉴스는/); }
  // 자리 있는 후보가 기대 < 문턱 → 토론 없이 관망 (AI 토론 0)
  const P2 = [pick('KRW-AAA', '에이', 1000, { ...SUA, ev: 0.1, part: 0.4 }), pick('KRW-BBB', '비비', 2000, SUB)];
  const l2 = fakeLLM(sc, P2), s2 = io();
  const r2 = await runResearch(l2, ctx(P2, {}, { openDebate: true }), s2);
  assert.equal(r2.reason, 'weak'); assert.ok(!l2.calls.includes('BULL') && !l2.calls.includes('ACE'));
  assert.match(r2.notes['KRW-AAA'], /기대 수익 \+0\.1% < 비용 문턱 \+0\.15%/);
  assert.ok(s2.said.some(([a, t]) => a === 'ZEN' && /📐 토론 안 함/.test(t)));
  // 합의 5/6 이면 자리 없어도 토론
  const r3 = await runResearch(fakeLLM(sc, P2), ctx(P2, { consensus: () => new Map([['KRW-BBB', { ev: 0.3, k: 5, d: 0.1 }]]) }, { openDebate: true }), io());
  assert.notEqual(r3.notes['KRW-BBB'], '토론 안 함: 📐 차트 자리 없음 (AI 0원)');
  // 예전 관문(openDebate 끔)도 같은 바닥
  const r4 = await runResearch(fakeLLM(sc, P2), ctx(P2), io());
  assert.equal(r4.reason, 'weak');
  // 큰 악재: 차트가 좋아도 안 삼
  const news = [{ market: 'KRW-AAA', title: '에이 거래지원 종료 안내', summary: '', sentiment: '악재' }];
  const l5 = fakeLLM(sc, P, news), s5 = io();
  const r5 = await runResearch(l5, ctx(P, {}, { openDebate: true }), s5);
  assert.match(r5.board.find(b => b.market === 'KRW-AAA').hv, /큰 악재 뉴스/);
  assert.match(r5.notes['KRW-AAA'], /🚫 큰 악재 뉴스/); assert.ok(!l5.calls.includes('BULL'));
  assert.ok(s5.said.some(([a, t]) => a === 'NOVA' && /큰 악재라 사지 않아요/.test(t)));
  assert.ok(s5.said.some(([a, t]) => a === 'NOVA' && /^🚫 큰 악재 \(막음\): /.test(t)), '🚫 큰 악재 (막음) 줄');
  // ⚠ v228 돈 흐름 통계('유출 1위')는 큰 악재가 아님 → 경고만 · 토론·리스크 팀·승우까지 가고 글에 경고 한 줄
  const newsW = [{ market: 'KRW-AAA', title: '[크립토 인앤아웃] 에이 8180만 달러로 유출 1위', summary: '', sentiment: '악재' }];
  const l7 = fakeLLM(sc, P, newsW, 'BUY'), s7 = io();
  const r7 = await runResearch(l7, ctx(P, {}, { openDebate: true }), s7);
  const b7 = r7.board.find(b => b.market === 'KRW-AAA');
  assert.equal(b7.hv, undefined, '막지 않음'); assert.match(b7.nw, /^뉴스 경고: /);
  assert.ok(l7.calls.includes('BULL'), '토론함');
  assert.doesNotMatch(String(r7.notes?.['KRW-AAA'] || ''), /큰 악재/);
  assert.ok(s7.said.some(([a, t]) => a === 'NOVA' && /^⚠ 뉴스 경고 \(막지 않음\): 에이/.test(t)), '경고 줄');
  assert.ok(!s7.said.some(([a, t]) => a === 'NOVA' && /큰 악재라 사지 않아요/.test(t)));
  const ace7 = l7.reqs.find(q => q.who === 'ACE'); assert.ok(ace7, '승우까지'); assert.match(ace7.user, /⚠ 뉴스 경고 \(막지 않음\): \[크립토 인앤아웃\] 에이 8180만 달러로 유출 1위 — /);
  const bull7 = l7.reqs.find(q => q.who === 'BULL'), zen7 = l7.reqs.find(q => q.who === 'ZEN');
  assert.match(`${bull7.shared || ''}${bull7.user || ''}`, /⚠ 뉴스 경고 \(막지 않음\)/, '토론도 봄'); assert.match(zen7.user, /⚠ 뉴스 경고 \(막지 않음\)/, '도현도 봄');
  // ⚙ 끔: 예전 바닥 그대로 (자리 없는 비비도 점수로 토론)
  const r6 = await runResearch(fakeLLM(sc, P), ctx(P, {}, { openDebate: true, chartScalp: 'off' }), io());
  assert.notEqual(r6.notes['KRW-BBB'], '토론 안 함: 📐 차트 자리 없음 (AI 0원)');
});

test('🔧 v195 검사: 자리 계산 못 한 후보도 바닥 (합의 5/6만) · 고른 코인·부른 코인은 예전처럼 · ⭐·🚩 선발대는 📐 몫 빼고', async () => {
  mem.clear();
  const P = [pick('KRW-CCC', '씨씨', 3000), pick('KRW-FFF', '에프', 4000)], sc = { TARO: [2, 2], DIANA: [2, 2] };
  P[1].focus = true;
  const l1 = fakeLLM(sc, P, [], 'BUY'), r1 = await runResearch(l1, ctx(P, {}, { openDebate: true }), io());
  assert.equal(r1.notes['KRW-CCC'], '토론 안 함: 📐 차트 자리 없음 (AI 0원)', '자리 계산 못 함(새 상장·봉 빠짐) = 자리 없음');
  assert.equal(r1.board.find(b => b.market === 'KRW-FFF').suK, 1); assert.ok(l1.calls.includes('BULL'), '박스 돌파·🐘·뉴스로 부른 코인은 바닥 없이 토론');
  // ⭐·🚩: 예전 합계 0.25 + 📐 몫(자리 칸 3 · 민재 ×1.5 등)으로 기준 + 1.5 를 넘어도 ⭐ 지름길·선발대 안 씀
  const SU3 = { ...SUA, ev: 1, part: 3 }, P2 = [pick('KRW-AAA', '에이', 1000, SU3)], sc2 = { TARO: [0.5], DIANA: [0.5], NOVA: [-1] };
  const scout = []; const said = io();
  const r2 = await runResearch(fakeLLM(sc2, P2, [], 'BUY'), ctx(P2, { strongOn: true, scout: async (...a) => { scout.push(a); } }), said);
  const b = r2.board[0];
  assert.ok(b.total >= r2.need + 1.5 && b.total - b.suD < r2.need + 1.5, `합계 ${b.total} · 예전 ${b.total - b.suD}`);
  assert.equal(scout.length, 0, '🚩 선발대 안 보냄'); assert.ok(!r2.strong, '⭐ 아님'); assert.ok(!said.said.some(([, t]) => /⭐ 가산점/.test(t)));
  // 같은 점수를 예전 합계로 받으면(⚙ 끔 · 점수 높음) 선발대 그대로
  const sc3 = { TARO: [3], DIANA: [3] }, s3 = [];
  await runResearch(fakeLLM(sc3, P2, [], 'BUY'), ctx(P2, { strongOn: true, scout: async (...a) => { s3.push(a); } }, { chartScalp: 'off' }), io());
  assert.equal(s3.length, 1, '예전 ⭐ 그대로');
  // 🎯 관문에도 예전 합계로
  let seen = null;
  await runResearch(fakeLLM(sc2, P2), ctx(P2, { evGate: bd => { seen = bd.map(x => x.total); return null; } }), io());
  assert.deepEqual(seen, [+(b.total - b.suD).toFixed(2)]);
  // 엔진 ⭐ 고득점 · 재회의도 같은 식
  const eng = read('app/js/engine.js');
  assert.match(eng, /\(Number\.isFinite\(b\.suD\) \? b\.total - b\.suD : b\.total\) >= needOf\(res\) \+ J\.STRONG\.margin/);
  assert.match(eng, /sx: 1, tSu: \+\(tt \+ b\.suD\)\.toFixed\(2\)/);
  const { cfBase } = await import('../../app/js/chartfeat.js');
  assert.equal(cfBase({ total: 5, suD: 3 }), 2, '기록 total = 예전 합계'); assert.equal(cfBase({ total: 5, suD: 3, cfA: 0.3 }), 1.7); assert.equal(cfBase({ total: 5 }), 5);
});

test('🔧 v195 검사: 큰 악재 낱말 넓힘 (상폐·거래 중지·상장 연기·유출·도난) · 해제·자금 유출·hackathon 은 아님', () => {
  const n = t => ({ news: [{ market: 'KRW-ABC', title: t, summary: '', sentiment: '악재' }], items: [] });
  for (const t of ['ABC 상폐 위기', 'ABC 거래 일시 중지', 'ABC 거래 정지', '상장 연기', '거래지원 철회', 'ABC 상장 보류', '개인키 유출', 'ABC 도난 사고', '거래 유의 지정', 'ABC hacked']) assert.match(U.hardVeto('KRW-ABC', n(t)), /큰 악재/, t);
  for (const t of ['ETF 자금 유출 지속', '거래 정지 해제', 'ABC hackathon 우승', '투자 유의 종목 지정 해제']) assert.equal(U.hardVeto('KRW-ABC', n(t)), '', t);
});

test('🔧 v195 검사: 학습은 차트 단타로 낸 줄(sx)을 회의가 쓴 식대로 (민재 ×1.5 · 품질 ×1.5 · 기찬·영민 감점 ×0.3)', () => {
  const row = (m, o) => ({ src: 'TEAM', at: '2026-12-22T00:00:00Z', market: m, total: 1, xr: 0.1, need: 1, ...o });
  const g = SL.learnRows([row('A', { parts: { TARO: 1, NOVA: -2, VIBE: 1, Q: 1, SETUP: 1 }, sx: 1 }), row('B', { parts: { TARO: 1, NOVA: -2, VIBE: 1, Q: 1 } })]);
  const [a, b] = g[0].rows, j = k => SL.ALL.indexOf(k);
  assert.equal(a.x[j('TARO')] - b.x[j('TARO')], 0.5, '민재 1.5 vs 1'); assert.equal(a.x[j('NOVA')] - b.x[j('NOVA')], 1.4, '기찬 −0.6 vs −2'); assert.equal(a.x[j('Q')] - b.x[j('Q')], 0.5);
  assert.equal(a.r[j('NOVA')], -2, '환산표용 원래 점수는 그대로'); assert.equal(a.sx, 1); assert.equal(SL.SX.taro, U.SU.taroX); assert.equal(SL.SX.sim, U.SU.simX);
});

test('📐 성안 계획: 자리 무효선·목표 가격 → 지금 가격 기준 % (0.5~1.2% · 목표 범위) · 계획 줄 · su 기록 · 🔧 오래되거나 가격이 달라진 자리는 안 씀', () => {
  const base = { market: 'KRW-AAA', name: '에이', ticker: { price: 1000 }, sim: { stopPct: 0.8, targetPct: 1.4 }, f: { atrPct: 1 } };
  const old = blitzPlan(base, true), K = { stopX: 1, tgtX: 2 };
  const pc = x => ({ s: +((1 - x.stop_price / 1000) * 100).toFixed(2), t: +((x.target_price / 1000 - 1) * 100).toFixed(2) });
  const su = () => ({ ...SUA, at: Date.now() });
  const p = blitzPlan({ ...base, su: su() }, true, K);
  assert.deepEqual(pc(p), { s: 0.7, t: 1.5 }, '무효선 993 · 목표 1015 (목표 배수 ×2 안 곱함)');
  assert.equal(p.su, 'pb'); assert.equal(p.kn, undefined, '🔧 배수 조정(kn)엔 안 섞음'); assert.equal(p.planSrc, undefined);
  assert.match(p.summary, /📐 📈 눌림 반등 · 5분 90일 58% · 평균 \+0\.42% \(30번\)/); assert.ok(p.calc.some(c => /무효선 993원/.test(c)));
  // 가격이 조금 움직였으면 % 를 지금 가격으로 다시 셈 (무효선은 그대로)
  const q = blitzPlan({ ...base, ticker: { price: 1002 }, su: su() }, true, K);
  assert.equal(q.stop_price, 993); assert.equal(q.su, 'pb');
  const w = blitzPlan({ ...base, su: { ...su(), stopPx: 970, targetPx: 1090 } }, true, K);
  assert.deepEqual(pc(w), { s: 1.2, t: 2.5 }, '손절 상한 1.2% · 목표 상한');
  const t = blitzPlan({ ...base, su: { ...su(), stopPx: 998, targetPx: 1003 } }, true, K);
  assert.deepEqual(pc(t), { s: 0.5, t: 0.85 }, '손절 바닥 0.5% · 목표 ≥ 손절 × 1.7');
  const lo = blitzPlan({ ...base, su: { ...su(), stopPx: 998, stopLo: 0.7 } }, true, K);
  assert.equal(pc(lo).s, 0.7, 'ATR·비용 바닥 (stopLo)');
  // 🔧 v195 검사: 10분 지난 자리 · 0.3% 넘게 움직인 가격 · 무효선 위 가격 → 예전 계획 (📐 표시·su 기록 없음)
  const kOld = blitzPlan(base, true, K);
  for (const [why, pk] of [['20분 지남', { ...base, su: { ...su(), at: Date.now() - 21 * 60e3 } }], ['무효선 아래', { ...base, ticker: { price: 1000 }, su: { ...su(), stopPx: 1001 } }]]) {
    const x = blitzPlan(pk, true, K); assert.equal(x.su, undefined, why); assert.doesNotMatch(x.summary, /📐/, why); assert.ok(x.kn, why);
    assert.equal(x.stop_price, kOld.stop_price, why);
  }
  assert.equal(U.suFresh(su(), 1000), true); assert.equal(U.suFresh({ ...su(), at: Date.now() - 21 * 60e3 }, 1000), false); assert.equal(U.suFresh({ ...su(), at: Date.now() - 15 * 60e3 }, 1005), true, '🔧 v199 회의 15분 · 가격 +0.5%여도 자리 무효선 그대로');
  assert.equal(old.su, undefined); assert.equal(blitzPlan({ ...base, su: SUB }, true).su, undefined, '자리 없음 → 예전');
  assert.equal(blitzPlan({ ...base, su: su() }, false).su, undefined, '스윙은 예전');
});

test('📐 학습·기록·엔진: parts.SETUP 를 학습이 봄 (쌓이기 전엔 무게 1) · 줄에 su · 매매에 su · 1분 한 코인 · 6시간', async () => {
  assert.ok(SL.KEYS.includes('SETUP')); assert.equal(SL.teamWeights({}, {}, { apply: false }, {}).SETUP.w, 1);
  const L = { apply: true, mix: 0.8, learned: { SETUP: 0, Q: 0.5, KNN: 0 }, setupN: 5 };
  assert.equal(SL.teamWeights({}, {}, L, {}).SETUP.w, 1, '차트 자리 줄 30 미만 → 원래 무게');
  assert.equal(SL.teamWeights({}, {}, { ...L, setupN: 40 }, {}).SETUP.w, 0.2, '쌓이면 배운 무게와 섞음');
  const eng = read('app/js/engine.js');
  assert.match(eng, /\.\.\.\(b\.su\?\.id \? \{ su: b\.su\.id/); assert.match(eng, /\.\.\.\(p\.plan\?\.su \? \{ su: p\.plan\.su \} : \{\}\)/); assert.match(eng, /\.\.\.\(pos\.su \? \{ su: pos\.su \} : \{\}\)/);
  assert.match(eng, /this\.suTick\?\.\(\)/); assert.match(eng, /this\.suSeen\?\.\(snap\.suList\)/); assert.match(eng, /Object\.assign\(Engine\.prototype, suMethods\)/);
  assert.match(read('app/js/yeartest.js'), /for \(const m of this\.suWant \|\| \[\]\) add\(m\)/);
  // 엔진 틱: 받아 둔 코인 중 오래된 코인 하나 · 6시간 안엔 다시 안 셈
  mem.clear();
  const spec = [...trend(200, 100, 0.03, 100, 0.3), ...SC.bo().slice(-80), ...osc(60, 101, 102)];
  const C = U.colsOf(bars(spec), 5);
  const me = { cfg: { style: 'scalp', chartScalp: 'on', feePct: 0.04, slippagePct: 0.05 }, yrCache: { idx: { a: { m: 'KRW-Q', u: 5, n: C.n } }, load: async (m, u) => (u === 5 ? { ...C } : null) } };
  Object.assign(me, U.methods);
  const t0 = Date.now();
  assert.equal(await me.suTick(t0), 'KRW-Q'); const st = U.suState(); assert.ok(st.coins['KRW-Q'].at === t0 && st.coins['KRW-Q'].u5);
  assert.equal(await me.suTick(t0 + 30e3), null, '1분 안');
  assert.equal(await me.suTick(t0 + 120e3), null, '6시간 안엔 다시 안 셈');
  assert.equal(st.coins['KRW-Q'].n5, C.n); assert.equal(st.coins['KRW-Q'].rt, 0.18); assert.ok(st.coins['KRW-Q'].u5._b, '기준선');
  me.yrCache.idx.a.n = Math.round(C.n * 1.5) + 60; assert.equal(await me.suTick(t0 + 180e3), 'KRW-Q', '🔧 받는 중이던 코인은 봉이 늘면 6시간 안이어도 다시 셈');
  assert.ok(U.suState().lookAt > 0, '🔭 하루 한 번 엿보기 검사'); assert.equal(U.suState().leak, undefined);
  me.cfg.chartScalp = 'off'; assert.equal(await me.suTick(t0 + 7 * 3600e3), null, '⚙ 끔');
  assert.ok((await import('../../app/js/backup.js')).SKIP.has('setupStats'), '🔧 백업엔 안 넣음');
  assert.match(read('app/js/setups.js'), /while \(this\.busy && Date\.now\(\) - t0 < SU\.busyMaxMin \* 60e3\)/, '회의 중엔 쉼');
  const L3 = [{ market: 'KRW-A', ev: 0.1 }, { market: 'KRW-B', ev: 0.5 }, { market: 'KRW-C', ev: null }];
  me.suSeen(L3); assert.deepEqual(me.suWant, [], '🔧 한 번 본 코인은 아직 (차트 저장소가 돌지 않게)');
  me.suSeen(L3.slice(1)); assert.deepEqual(me.suWant, ['KRW-B', 'KRW-C'], '🔧 v199 최근 6번 중 2번↑');
  for (let k = 0; k < 5; k++) me.suSeen(L3.slice(1)); assert.deepEqual(me.suWant, ['KRW-B', 'KRW-C'], 'A 는 6번 창을 벗어남');
  me.suSeen(L3); assert.deepEqual(me.suWant, ['KRW-B', 'KRW-C'], 'A 는 6번 중 1번뿐');
  // 카드
  const html = U.suCard({}, [{ su: 'pb', pct: 1.2 }, { su: 'pb', pct: -0.4 }], [{ src: 'TEAM', su: 'pb', xr: 0.3 }], st);
  assert.match(html, /📈 눌림 반등<\/td><td>2번 · 50%<br><b class="up">\+0\.4%<\/b>/); assert.match(html, /1번<br><b class="up">\+0\.3%/);
  assert.match(U.suCard({ chartScalp: 'off' }, [], [], { coins: {} }), /⚙에서 꺼짐/);
});

test('📦 v195: SW pt-v198 + setups.js · ⚙ chartScalp (켬 기본 · 👥 묶음 · 화면 칸) · 기록 카드 · 스캔 연결 · README', () => {
  const sw = read('app/sw.js');
  assert.match(sw, /^const V = 'pt-v228.294';$/m); assert.match(sw, /'js\/setups\.js'/);
  for (const f of fs.readdirSync(new URL('../../app/js/', import.meta.url))) if (f.endsWith('.js')) assert.ok(sw.includes(`'js/${f}'`), f);
  assert.equal(S.DEFAULT_SETTINGS.chartScalp, 'on'); assert.deepEqual(U.SU_MODES, ['on', 'off']);
  assert.equal(U.suOn({ style: 'scalp' }), true); assert.equal(U.suOn({ style: 'scalp', chartScalp: 'off' }), false); assert.equal(U.suOn({ style: 'swing' }), false);
  const html = read('app/index.html'); assert.match(html, /<select name="chartScalp"><option value="on">/); assert.match(html, /<div id="sucard"><\/div>/);
  const main = read('app/js/main.js'); assert.match(main, /c\.chartScalp = f\.elements\.chartScalp\.value === 'off' \? 'off' : 'on'/); assert.match(main, /suCard\(engine\.cfg, J\.trades\(\), J\.preds\(\)/);
  assert.match(read('app/js/settingsui.js'), /chartScalp: \['crew', '📐 차트 단타'/);
  const mk = read('app/js/market.js');
  assert.match(mk, /liveSetup\(bars, \{ cf, rt: rtOf\(spc, m\), st: suSt\(\), market: m, cap: stopCapOf\(cfg\), buyCap: capOf\(cfg\)/); assert.match(mk, /picks = suPick\(scored, old, cfg\.candidates, bsKnobs\(cfg\)\.ev\)/);
  assert.match(mk, /📐 후보 \$\{i \+ 1\}\. \$\{p\.name\}/); assert.doesNotMatch(mk, /차트 자리가 없거나 기대 수익이 비용보다 작아 후보에서 뺌/); // 🔧 v226.8
  assert.match(mk, /const suGo = scalp && suOn\(cfg\) && \(\(\) => \{ try \{ return suReady\(suSt\(\)\); \}/, '🔧 콜드 스타트엔 예전 후보'); assert.match(mk, /\.\.\.\(suGo \? \{ su: true \} : \{\}\)/);
  const rd = read('app/README.md'); assert.match(rd, /## 📐 v195 차트 단타/); assert.match(rd, /### 🔧 v195 검사 뒤 손봄/); assert.match(rd, /서비스 워커 `pt-v198`/);
});
