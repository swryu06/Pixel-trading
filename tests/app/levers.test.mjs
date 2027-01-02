// 📋 v176 장치 현황판 · 증명 전체 기준 (더 사게 하는 장치끼리 유의수준을 나눔 · 켜진 뒤 시험 기간)
//  차이 없는 세계(평균 0) 180일 · 날마다 다시 봄: 장치 14개(🛡 보호 장치 풀기 · 🎯 기대 수익 관문 포함) 중 하나라도 운으로 켜질 확률 ≤ 10% · 진짜 +0.3%/거래면 대부분 켜짐
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const F = await import('../../app/js/famcrit.js');
const L = await import('../../app/js/levers.js');
const SB = await import('../../app/js/scorebar.js');
const UPm = await import('../../app/js/simup.js');
const C = await import('../../app/js/combo.js');
const MK = await import('../../app/js/maker.js');
const KP = await import('../../app/js/kimp.js');
const NW = await import('../../app/js/newswatch.js');
const TK = await import('../../app/js/talk.js');
const { tCrit } = await import('../../app/js/numbers.js');
const { kitRows } = await import('../../app/js/kit.js');
const { FOLD_KIT } = await import('../../app/js/owner.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const bad = /undefined|NaN|\[object Object\]/;

// ── 모의 (결정적 난수) ────────────────────────────────────────────────────
//  장치 하나 = 날마다 묶음 n ~ 포아송(2) · 묶음 값 = 효과 + 그날 흐름(표준편차 0.3) + 묶음 흔들림(1.2) · −2~+2.5 로 자름 (점수판과 같음)
//  날마다 한 번 확인: 날짜 8↑ · 묶음 20↑ · 날짜 평균 > 0 · 날짜 t ≥ 기준 · 2번 연속 → 켬 (모든 장치의 가장 느슨한 공통 모양 · 🔧 v176 검사로 📰 뉴스·🛡 보호 장치 풀기도 이 모양)
//  켠 뒤: 시험 기간 (켠 뒤 새 날짜 5~20일 평균이 + 아니면 끔 → 그 뒤 날짜로 다시 증명)
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function sim(crit, mu, seed, { days = 180, lam = 2, sd = 1.2, dsd = 0.3, prob = true } = {}) {
  const r = rng(seed), g = () => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
  const pois = l => { const e = Math.exp(-l); let k = 0, p = 1; do { k++; p *= r(); } while (p > e); return k - 1; };
  let B = 0, N = 0, s1 = 0, s2 = 0, up = 0, open = false, first = null, pB = 0, ps = 0, openDays = 0;
  for (let d = 0; d < days; d++) {
    const n = pois(lam), de = g() * dsd;
    let m = null; if (n > 0) { let s = 0; for (let i = 0; i < n; i++) s += Math.max(-2, Math.min(2.5, mu + de + g() * sd)); m = s / n; }
    if (!open) {
      if (m != null) { B++; N += n; s1 += m; s2 += m * m; }
      const mean = B ? s1 / B : 0, v = B > 1 ? (s2 - B * mean * mean) / (B - 1) : 0, t = B > 1 && v > 0 ? mean / Math.sqrt(v / B) : null;
      const ok = B >= 8 && N >= 20 && mean > 0 && t != null && t >= crit(B);
      up = ok ? up + 1 : 0;
      if (up >= 2) { open = true; first ??= d; up = 0; pB = 0; ps = 0; }
    } else {
      openDays++;
      if (m != null) { pB++; ps += m; }
      if (prob && F.probFail(pB, pB ? ps / pB : null)) { open = false; B = 0; N = 0; s1 = 0; s2 = 0; } // 꺼지면 그 뒤 날짜로 처음부터
    }
  }
  return { first, open, openDays };
}
const base = B => SB.barCrit(B); // 예전 기준 (모든 장치의 바닥)
const famOf = K => B => F.riskCrit(B, SB.barCrit, 1, K);
// 차이 없는 세계: worlds 번 × 장치 K 개 (서로 다른 자료) → 하나라도 켜진 세계 비율
function placebo(critOf, K, worlds, seed0) {
  let any = 0, one = 0, days = 0;
  for (let w = 0; w < worlds; w++) { let hit = false; for (let k = 0; k < K; k++) { const x = sim(critOf, 0, seed0 + w * 97 + k * 7919); if (x.first != null) { hit = true; one++; } days += x.openDays; } if (hit) any++; }
  return { fw: any / worlds, per: one / (worlds * K), openDays: days / (worlds * K) };
}
function power(critOf, mu, runs, seed0) {
  const f = []; let open = 0;
  for (let i = 0; i < runs; i++) { const x = sim(critOf, mu, seed0 + i * 131); if (x.first != null) f.push(x.first); if (x.open) open++; }
  f.sort((a, b) => a - b);
  return { ever: f.length / runs, open: open / runs, med: f.length ? f[Math.floor(f.length / 2)] : null, by60: f.filter(d => d < 60).length / runs };
}

test('📋 전체 기준 riskCrit: 자기 기준보다 늘 같거나 엄격 · K·칸 수가 많을수록 엄격 · 날짜 2개 미만이면 자기 기준', () => {
  assert.equal(F.FAM.a, 0.006); assert.equal(F.FAM.all, 25); assert.equal(F.FAM.probMin, 5); assert.equal(F.FAM.probMax, 20);
  for (const B of [8, 10, 15, 30, 90, 180]) {
    assert.ok(F.riskCrit(B, SB.barCrit, 1, 1) >= SB.barCrit(B) - 1e-9, `K=1 B=${B}`);
    assert.equal(F.riskCrit(B, SB.barCrit, 1, 2), Math.max(SB.barCrit(B), tCrit(0.003, B - 1)), 'K=2 → p 0.003 = 예전 기준과 같음');
    let prev = 0; for (const K of [1, 2, 4, 8, 12]) { const c = F.riskCrit(B, SB.barCrit, 1, K); assert.ok(c >= prev - 1e-9); prev = c; }
    assert.ok(F.riskCrit(B, 2, 6, 12) > F.riskCrit(B, 2, 1, 12), '칸 6개면 더 엄격');
    assert.equal(F.riskCrit(B, 2, 1, 12), Math.max(2, tCrit(0.006 / 12, B - 1)));
  }
  assert.equal(F.riskCrit(1, 3), 3); assert.equal(F.riskCrit(0, () => 99), 99);
  // K: 정하기 전엔 가장 엄격(12) · 1~12 로 자름
  F.setFamK(null); assert.equal(F.famK(), 25);
  assert.equal(F.setFamK(5), 5); assert.equal(F.setFamK(99), 25); assert.equal(F.setFamK(0), 1); F.setFamK(null);
  // 시험 기간: 새 날짜 5~20일 · 평균 + 아니면 끔
  assert.equal(F.probFail(4, -1), false); assert.equal(F.probFail(5, 0), true); assert.equal(F.probFail(5, 0.01), false); assert.equal(F.probFail(20, -0.1), true); assert.equal(F.probFail(21, -0.1), false); assert.equal(F.probFail(6, null), true);
});

test('📋 모의: 차이 없는 세계 180일 · 더 사게 하는 장치 14개 · 하나라도 운으로 켜질 확률 ≤ 10% (예전 기준이면 20%↑)', () => {
  const K = F.FAM.all, W = 400;
  const old = placebo(base, K, W, 11), fam = placebo(famOf(K), K, W, 11);
  console.log(`  예전 기준: 장치 하나 ${(old.per * 100).toFixed(2)}% · ${K}개 중 하나라도 ${(old.fw * 100).toFixed(1)}% · 장치당 켜진 날 ${old.openDays.toFixed(2)}일`);
  console.log(`  전체 기준: 장치 하나 ${(fam.per * 100).toFixed(2)}% · ${K}개 중 하나라도 ${(fam.fw * 100).toFixed(1)}% · 장치당 켜진 날 ${fam.openDays.toFixed(2)}일`);
  assert.ok(old.per >= 0.015 && old.per <= 0.06, `예전 장치 하나 ${old.per}`); // 2~5% (문제)
  assert.ok(old.fw >= 0.2, `예전 12개 ${old.fw}`);
  assert.ok(fam.fw <= 0.10, `전체 기준 12개 ${fam.fw}`);
  assert.ok(fam.openDays < old.openDays / 2, '운으로 켜진 날도 줄어듦 (시험 기간)');
  // K 가 작아도 (장치 5개만 켬) ≤ 10%
  const f5 = placebo(famOf(5), 5, W, 23);
  console.log(`  전체 기준 (5개만 켬): 하나라도 ${(f5.fw * 100).toFixed(1)}%`);
  assert.ok(f5.fw <= 0.10, `5개 ${f5.fw}`);
});

test('📋 모의: 진짜 효과 +0.3%/거래 (통과 구간) → 켜지는 힘 (예전 vs 전체 기준 · 시험 기간 포함)', () => {
  const R = 300, a = power(base, 0.3, R, 5), b = power(famOf(F.FAM.all), 0.3, R, 5);
  console.log(`  예전 기준: 180일 안에 켜짐 ${(a.ever * 100).toFixed(0)}% · 60일 안 ${(a.by60 * 100).toFixed(0)}% · 가운데 ${a.med}일 · 180일째 켜져 있음 ${(a.open * 100).toFixed(0)}%`);
  console.log(`  전체 기준: 180일 안에 켜짐 ${(b.ever * 100).toFixed(0)}% · 60일 안 ${(b.by60 * 100).toFixed(0)}% · 가운데 ${b.med}일 · 180일째 켜져 있음 ${(b.open * 100).toFixed(0)}%`);
  assert.ok(b.ever >= 0.7, `전체 기준 힘 ${b.ever}`);
  assert.ok(b.ever <= a.ever + 1e-9 && b.med >= a.med, '대신 조금 늦게 켜짐');
  assert.ok(b.open >= 0.5, `180일째 켜져 있음 ${b.open}`);
});

test('📋 실제 코드 모의: 🎲 손절 위험 낮은 후보(leverStep · lowTest) 차이 없는 세계 → 전체 기준이 예전보다 덜 켜짐 · 켠 뒤 시험 기간이 끔', () => {
  const day = k => new Date(Date.parse('2026-01-01T00:00:00Z') + k * 86400e3).toISOString().slice(0, 10);
  const run = (K, seed, mu = 0) => {
    F.setFamK(K);
    const r = rng(seed), g = () => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
    const cell = (n, m) => { let s = 0, q = 0; for (let i = 0; i < n; i++) { const x = Math.max(-2, Math.min(2.5, m + g() * 1.2)); s += x; q += x * x; } return [n, s, q]; };
    let st = {}, days = [], opened = false;
    for (let d = 0; d < 120; d++) {
      const de = g() * 0.3; days.push({ d: day(d), c: { lo_n: cell(2, mu + de), mi_n: cell(2, de), hi_n: cell(1, de) } });
      const o = UPm.leverStep(st, days, UPm.lowTest, Date.parse(day(d)) + 86400e3, ds => UPm.poolC(ds, ['lo_n'])); st = o.st;
      if (o.change?.kind === 'open') opened = true;
    }
    return opened;
  };
  let o1 = 0, o12 = 0; const R = 150;
  for (let i = 0; i < R; i++) { if (run(1, 1000 + i)) o1++; if (run(12, 1000 + i)) o12++; }
  console.log(`  🎲 lowTest 차이 없는 세계 120일: 예전 기준 ${o1}/${R} · 전체 기준(K 12) ${o12}/${R}`);
  assert.ok(o12 <= o1, `${o12} ≤ ${o1}`); assert.ok(o12 / R <= 0.02, `전체 기준 ${o12}`);
  // 시험 기간: 켜진 뒤 새 날짜 5일 평균 ≤ 0 → 바로 끔 (why 'prob')
  F.setFamK(12);
  const mk = (d, m) => ({ d: day(d), c: { lo_n: [3, 3 * m, 3 * m * m + 1], mi_n: [3, -0.3, 1], hi_n: [2, -0.2, 1] } });
  const pre = Array.from({ length: 6 }, (_, k) => mk(k + 20, -0.4));
  const st0 = { on: true, from: day(19), at: 1, up: 0, dn: 0, seen: day(19) };
  const o = UPm.leverStep(st0, pre, UPm.lowTest, Date.parse(day(27)), ds => UPm.poolC(ds, ['lo_n']));
  assert.equal(o.change?.kind, 'close'); assert.equal(o.change?.why, 'prob'); assert.equal(o.change?.pB, 6); assert.equal(o.st.on, false);
  assert.match(UPm.upText({ lv: 'lo', ...o.change }), /📋 🎲 손절 위험 낮은 후보 우대 끔 \(켠 뒤 시험 기간\): 켠 뒤 새 날짜 6일 평균 −?0\.4%/);
  // 4일이면 아직 안 끔 · post 없이 부르면 (덜 사게 하는 장치) 시험 기간 없음
  assert.equal(UPm.leverStep(st0, pre.slice(0, 4), UPm.lowTest, Date.parse(day(25)), ds => UPm.poolC(ds, ['lo_n'])).change, null);
  assert.equal(UPm.leverStep(st0, pre, UPm.lowTest, Date.parse(day(27))).change, null);
  F.setFamK(null);
});

test('📋 각 장치 기준 자리: 더 사게 하는 장치만 전체 기준 · 덜 사게 하는 장치는 그대로', () => {
  F.setFamK(12);
  const recs = Array.from({ length: 10 }, (_, i) => ({ d: `2026-01-${String(i + 1).padStart(2, '0')}`, r: { neutral: { c: { gz: [3, 0.9 + (i % 3) * 0.1, 1] } } } }));
  assert.equal(SB.grayTest(recs, 'neutral').crit, +F.riskCrit(10, SB.barCrit, 3).toFixed(2), '🌫 회색: 분위기 3개로 나눈 몫');
  assert.ok(C.comboCrit(15) >= Math.max(SB.barCrit(15), tCrit(0.003 / 3, 14)) && C.comboCrit(15) === F.riskCrit(15, 2, 3), '✖ 조합: 3개로 나눈 몫');
  assert.equal(MK.makerCrit(10), F.riskCrit(10, MK.MAKER.tMin, 4), '💱 방식 4개');
  // 🌏 가점은 전체 기준 · 🔺 벌점은 예전 기준
  const kd = Array.from({ length: 10 }, (_, i) => ({ d: `2026-02-${String(i + 1).padStart(2, '0')}`, c: { s: [3, -1, 1], l: [3, 1.5, 1], o: [3, 0.3, 1] } }));
  assert.equal(KP.bonTest(kd).chk.crit, +F.riskCrit(10, SB.barCrit).toFixed(2));
  assert.equal(KP.penTest(kd).chk.crit, +SB.barCrit(10).toFixed(2));
  // 📰 뉴스 (🔧 v176 검사): 켜기 = 날짜 평균 t ≥ 전체 기준(날짜 수) · 하루 한 번 · 2번 연속
  const D0 = Date.parse('2026-03-01T00:00:00Z');
  const log = Array.from({ length: 30 }, (_, i) => ({ s: '호재', m: `KRW-N${i}`, at: D0 + i * 86400e3, n30: 0.3 + ((i * 7) % 5 - 2) * 0.4 }));
  const dd = NW.newsDays(log); assert.equal(dd.B, 30); assert.ok(dd.t >= 2 && dd.t < F.riskCrit(30, 2), `t ${dd.t}`);
  assert.equal(NW.newsGate(log, { up: 1, seen: '2000-01-01' }).on, false, '예전엔 t ≥ 2 면 켜짐 → 이제 전체 기준');
  const sure = log.map(e => ({ ...e, n30: 0.3 + ((e.at / 86400e3) % 5 - 2) * 0.02 }));
  assert.equal(NW.newsGate(sure, null).on, false, '확실해도 첫 확인은 1/2');
  assert.equal(NW.newsGate(sure, { up: 1, seen: '2000-01-01' }).on, true, '확실하면 2번째에 켜짐');
  // 켜진 뒤 새 날짜 5일 평균 − → 시험 기간으로 끔 · 4일은 아직
  const onAt = Date.parse('2026-03-31T00:00:00Z');
  const after = Array.from({ length: 6 }, (_, i) => ({ s: '호재', m: 'KRW-Z', at: Date.parse('2026-04-01T03:00:00Z') + i * 86400e3, n30: -0.2 }));
  const g5 = NW.newsGate([...sure, ...after], { on: true, at: onAt }, Date.parse('2026-04-07T00:00:00Z'));
  assert.equal(g5.on, false); assert.equal(g5.why, 'prob'); assert.equal(g5.from, Date.parse('2026-04-07T00:00:00Z'));
  assert.equal(NW.newsGate([...sure, ...after.slice(0, 4)], { on: true, at: onAt }).on, true, '4일은 아직');
  // 🔧 끈 뒤 다음 확인에서 같은 기록으로 다시 켜지지 않음 (예전: 다음 틱에 바로 다시 켜지고 5일 뒤 또 꺼짐 반복)
  const s1 = NW.gateSave(g5), n1 = NW.newsGate([...sure, ...after], s1, Date.parse('2026-04-08T00:00:00Z')), n2 = NW.newsGate([...sure, ...after], NW.gateSave(n1), Date.parse('2026-04-09T00:00:00Z'));
  assert.equal(n1.on, false); assert.equal(n2.on, false); assert.equal(n2.D.B, 0, '끈 뒤 새 기사가 없으니 증명할 것도 없음');
  // 오래 꺼져 있다 켜져도 (켠 뒤 25일치) 처음 20일로 시험 기간
  const late = Array.from({ length: 25 }, (_, i) => ({ s: '호재', m: 'KRW-L', at: onAt + (i + 1) * 86400e3 + 3 * 3600e3, n30: i < 20 ? -0.05 : 2 }));
  assert.equal(NW.newsGate([...sure, ...late], { on: true, at: onAt }, onAt + 30 * 86400e3).why, 'prob', '예전엔 날짜가 20을 넘어 시험을 건너뜀');
  const src = read('app/js/talk.js'); assert.match(src, /crit = r2\(dir > 0 && K !== 0 \? riskCrit\(T\.B, own, Math\.max\(1, m\), K \?\? famK\(\)\) : own\)/);
  for (const [f, re] of [['app/js/simup.js', /riskCrit\(L\.B, barCrit\)/], ['app/js/simup.js', /riskCrit\(d\.B, barCrit, 2\)/], ['app/js/simup.js', /riskCrit\(vN\.B, barCrit\)/], ['app/js/rescue.js', /fam \? riskCrit\(B, tCrit\(p, B - 1\)\)/], ['app/js/themelane.js', /fam \? riskCrit\(B, tCrit\(p, B - 1\)\)/], ['app/js/fastlane.js', /riskCrit\(b\.m, onTOf\(f, P\)\)/], ['app/js/hourgate.js', /hourCrit = B => Math\.max\(HOUR\.tMin/], ['app/js/scorebar.js', /crit = r2\(barCrit\(pass\.B\)\)/]]) assert.match(read(f), re, f);
  F.setFamK(null);
});

test('📋 장치 목록: 모든 장치 · 종류 · 담당 · K(끔 빼고 · 시험 기간 넘긴 켜진 장치 빼고) · 카드 · 📸 줄 · 화면 연결', () => {
  mem.clear(); F.setFamK(null);
  const rows = L.leverRows({});
  const kinds = Object.fromEntries(rows.map(r => [r.key, r.kind]));
  assert.deepEqual(kinds, { gray: 'buy-more', simLow: 'buy-more', scene: 'buy-more', simPick: 'buy-more', combo: 'size', kimpBon: 'buy-more', maker: 'order', rescue: 'buy-more', theme: 'buy-more', news: 'buy-more', newsCn: 'buy-more', talkUp: 'buy-more', fast: 'buy-more', protRel: 'buy-more', evGate: 'buy-more', tourney: 'buy-more', cnBonus: 'buy-more', bigLane: 'buy-more', bigDca: 'buy-more', scalpSplit: 'order', chartFeat: 'buy-more', sqzHist: 'buy-more', deskTrial: 'buy-more', deskWide: 'buy-more', yjUp: 'buy-more', yjFlow: 'buy-more', yjTune: 'info', yjLadder: 'order', deskSwap: 'buy-more', inspRule: 'buy-more', inspGray: 'buy-more',
    brake: 'buy-less', hour: 'buy-less', fee: 'buy-less', kimpPen: 'buy-less', insp: 'buy-less', talkDown: 'buy-less', macro: 'buy-less', cnSplit: 'buy-less', voteSize: 'size', jhUp: 'exit', jhCal: 'exit', jhFlow: 'exit', /* 📡 v228.45 */ taroPromo: 'info', taroLearn: 'info', aceCode: 'info', voteEsc: 'info', exitPick: 'info', scoreLearn: 'info', wgtKeep: 'info', barLow: 'info', moreBuys: 'info', aceMore: 'info', dainMix: 'info', meetUnblock: 'info', learnMore: 'info' });
  assert.deepEqual(L.FAM_KEYS, ['gray', 'simLow', 'scene', 'simPick', 'combo', 'kimpBon', 'maker', 'rescue', 'theme', 'news', 'newsCn', 'talkUp', 'fast', 'protRel', 'evGate', 'tourney', 'cnBonus', 'bigLane', 'bigDca', 'scalpSplit', 'chartFeat', 'deskSwap', 'inspRule', 'inspGray', 'voteSize']);
  assert.equal(L.FAM_KEYS.length, F.FAM.all);
  for (const r of rows) { assert.ok(r.whoKo && r.ko && r.eff, r.key); assert.ok(!r.err, `${r.key} ${r.err}`); assert.ok(['off', 'shadow', 'wait', 'open', 'closed', 'base'].includes(r.state)); }
  assert.equal(rows.find(r => r.key === 'combo').whoKo, '승우'); assert.equal(rows.find(r => r.key === 'gray').whoKo, '영민');
  const now = Date.parse('2026-12-21T03:00:00Z');
  assert.equal(L.famCount(rows, now).K, 25);
  // ⚙ 끔 → K 줄어듦 · 그림자는 셈 (⚙ 자동으로 바꾸면 바로 켜짐)
  assert.equal(L.famCount(L.leverRows({ grayZone: 'off', combo15: 'off', simLow: 'shadow', newsWatch: false }), now).K, 21);
  // 🔧 v176 검사: 켜진 지 20일 넘었다고 빠지지 않음 · 칸이 여럿인 장치(조합)는 안 빠짐 · 칸 하나 + 시험 기간 통과한 것만 빠짐 (Holm)
  S.save(C.CB_KEY, { c: { 'neutral:pass': { on: true, at: now - 25 * 86400e3, chk: { day: '2026-12-20', n: 40, B: 18, m: 0.3, t: 5.1, crit: 4.6 } } } });
  S.save(SB.BAR_KEY, { gray: { neutral: { open: true, at: now - 2 * 86400e3, chk: { day: '2026-12-20', B: 9, n: 25, m: 0.2, t: 4.4, crit: 4.3 } } } });
  S.save(UPm.UP_KEY, { lo: { on: true, at: now - 25 * 86400e3, chk: { day: '2026-12-20', B: 30, n: 70, m: 0.2, t: 5, crit: 4.8, post: { B: 12, m: 0.1 } } } });
  let r2 = L.leverRows({}, now);
  assert.equal(r2.find(r => r.key === 'combo').state, 'open'); assert.equal(r2.find(r => r.key === 'gray').state, 'open'); assert.equal(r2.find(r => r.key === 'simLow').state, 'open');
  assert.deepEqual(L.famCount(r2, now), { K: 25, act: 25, done: 0 }, '시험 기간 12일 · 조합은 칸 6개');
  S.save(UPm.UP_KEY, { lo: { on: true, at: now - 25 * 86400e3, chk: { day: '2026-12-20', B: 30, n: 70, m: 0.2, t: 5, crit: 4.8, post: { B: 20, m: 0.1 } } } });
  r2 = L.leverRows({}, now);
  assert.deepEqual(L.famCount(r2, now), { K: 24, act: 25, done: 1 }, '시험 기간 20일 + 통과');
  const s = L.leverSync({}, now, true); assert.equal(s.K, 24); assert.equal(F.famK(), 24);
  // 정렬: 켜짐 먼저 → 증명에 가까운 순
  const so = L.leverSort(r2); assert.equal(so[0].state, 'open'); assert.ok(so.findIndex(r => r.state === 'wait') > so.findIndex(r => r.state === 'open'));
  // 카드
  const card = L.leverCard({}, now);
  assert.match(card, /켜짐 \d+개 · 증명 대기 \d+개 · 꺼짐 \d+개 · 운으로 켜질 확률 전체 ≤ 10%/);
  assert.match(card, /날짜 18\/15 · 묶음 40\/30 · t \+5\.1 \/ 기준 4\.6/);
  assert.match(card, /그림자|대기/); assert.ok(!bad.test(card), card);
  assert.match(L.leverCard({ grayZone: 'off' }, now), /🌫 회색 구간<\/b><span class="lvw">영민<\/span><span class="lvk">더 삼 · 📋<\/span><span class="lvc">꺼짐 \(⚙\)/);
  assert.match(card, /💱 매수호가 대기<\/b><span class="lvw">[^<]+<\/span><span class="lvk">주문 방식 · 📋/); assert.ok(!/한쪽 p|p 0\./.test(card), '통계 p 글자 안 씀');
  // 📸 줄
  const k = kitRows({}).find(x => x[3] === 'levers');
  assert.ok(k && /켜짐 \d+ · 대기 \d+ · 꺼짐 \d+/.test(k[1]) && /📋 묶음 \d+개 · 운으로 켜질 확률 ≤ 10%/.test(k[2]), JSON.stringify(k));
  // 화면 연결
  const html = read('app/index.html'), rec = html.slice(html.indexOf('id="tab-record"'));
  assert.ok(rec.indexOf('id="leverscard"') > 0 && rec.indexOf('id="leverscard"') < rec.indexOf('id="stats"'), '기록 탭 맨 위');
  assert.equal(FOLD_KIT.leverscard, 'levers');
  assert.match(read('app/js/main.js'), /renderLevers\(\); \/\/ 📋 v176/);
  const eng = read('app/js/engine.js'); assert.ok(eng.indexOf('this.leverTick?.()') > 0 && eng.indexOf('this.leverTick?.()') < eng.indexOf('this.barTick(); //'), '증명 검사 앞에서 K');
  assert.match(read('app/style.css'), /\.lvh\{display:flex;flex-wrap:wrap/);
  const sw = read('app/sw.js'); assert.match(sw, /const V = 'pt-v228.287'/); for (const f of ['js/famcrit.js', 'js/levers.js']) assert.ok(sw.includes(`'${f}'`), f);
  assert.match(read('app/README.md'), /## 📋 v176 장치 현황판/);
  F.setFamK(null); mem.clear();
});

test('🔧 v176 검사: 켜진 장치는 켤 때 K 로 다시 봄 (🌫 회색 · 💱 · 🗣) · v176 전에 켜진 것은 예전 기준', () => {
  F.setFamK(13);
  // 날짜 12개 · 날짜 평균 0.26 ± 0.2 → t 가 예전 기준과 전체 기준 사이
  const recs = Array.from({ length: 12 }, (_, i) => { const m = 0.26 + (i % 2 ? 0.2 : -0.2); return { d: `2026-05-${String(i + 1).padStart(2, '0')}`, r: { neutral: { c: { gz: [3, 3 * m, 3 * m * m] } } } }; });
  const now = SB.grayTest(recs, 'neutral'), legacy = SB.grayTest(recs, 'neutral', null), k13 = SB.grayTest(recs, 'neutral', 13);
  assert.ok(legacy.ok && !now.ok && !k13.ok, `t ${now.t} · 예전 ${legacy.crit} · 지금 ${now.crit}`);
  assert.equal(legacy.crit, +SB.barCrit(12).toFixed(2));
  const s0 = { open: true, up: 0, seen: '2026-05-11', at: 1, from: null };
  assert.equal(SB.grayStep(s0, recs, 'neutral').change, null, 'v175 에 열린 회색 구간은 업데이트 뒤 첫 확인에서 안 닫힘 (예전 기준)');
  assert.equal(SB.grayStep({ ...s0, k: 13 }, recs, 'neutral').change?.kind, 'gclose', '켤 때 K 13 이면 그 기준');
  F.setFamK(2); assert.equal(SB.grayStep({ ...s0, k: 2 }, recs, 'neutral').change, null, '다른 장치를 ⚙ 로 바꿔 K 가 커져도 켤 때 K(2)로');
  F.setFamK(13); assert.equal(SB.grayStep({ ...s0, k: 2 }, recs, 'neutral').change, null);
  const op = SB.grayStep({ open: false, up: 1, seen: '2026-05-11' }, recs.map(x => ({ ...x, r: { neutral: { c: { gz: [3, 3, 1] } } } })), 'neutral');
  assert.equal(op.change?.kind, 'gopen'); assert.equal(op.s.k, 13, '켤 때 K 저장');
  // 💱 · 🗣
  assert.equal(MK.makerCrit(10, null), Math.max(MK.MAKER.tMin, tCrit(MK.MAKER.p / MK.ARMS.length, 9)), '💱 예전 기준');
  assert.equal(MK.makerCrit(10, 3), F.riskCrit(10, MK.makerCrit(10, null), MK.ARMS.length, 3));
  assert.match(read('app/js/maker.js'), /makerTest\(recs, a, null, a === s\.on \? \(s\.k \?\? null\) : undefined\)/);
  assert.match(read('app/js/maker.js'), /k: change\.kind === 'mopen' \? famK\(\) : null/);
  const tk = read('app/js/talk.js');
  assert.match(tk, /l\.st === 'proven' && up \? \(l\.k \?\? 0\) : undefined/); assert.match(tk, /if \(up\) l\.k = famK\(\)/);
  assert.match(tk, /probFail\(P\.B, P\.mean\)\) \{ l\.st = 'expired'/, "🗣 '더 벌었음' 교훈도 시험 기간");
  F.setFamK(null);
});

test('🔧 v176 검사: 시험 기간 창 · 🧭 장면 · ⚡ · 방식 줄 · 확인 날짜 · 🛡 보호 장치 줄', async () => {
  mem.clear(); F.setFamK(null);
  // 시험 기간 창: 처음 20개 날짜만 (오래 꺼져 있다 켜져도 건너뛰지 않음)
  const xs = Array.from({ length: 30 }, (_, i) => ({ d: `2026-06-${String(i + 1).padStart(2, '0')}` }));
  assert.equal(F.probWin(xs, x => x.d).length, 20); assert.equal(F.probWin(xs, x => x.d).at(-1).d, '2026-06-20');
  assert.equal(F.probPassed(20, 0.1), true); assert.equal(F.probPassed(19, 0.1), false); assert.equal(F.probPassed(20, 0), false);
  assert.equal(F.heldCrit(10, SB.barCrit, 3, null), SB.barCrit(10)); assert.equal(F.heldCrit(10, SB.barCrit, 3, 5), F.riskCrit(10, SB.barCrit, 3, 5));
  // 🎲 leverStep: 켠 뒤 25일이 한꺼번에 → 처음 20일로 시험
  const day = k => new Date(Date.parse('2026-01-01T00:00:00Z') + k * 86400e3).toISOString().slice(0, 10);
  const ds = Array.from({ length: 25 }, (_, k) => ({ d: day(k + 1), c: { lo_n: [3, k < 20 ? -0.3 : 6, 1], mi_n: [3, 0, 1], hi_n: [2, 0, 1] } }));
  const o = UPm.leverStep({ on: true, from: day(0), at: 1, up: 0, dn: 0, seen: day(0) }, ds, UPm.lowTest, Date.parse(day(26)), d => UPm.poolC(d, ['lo_n']));
  assert.equal(o.change?.why, 'prob'); assert.equal(o.change?.pB, 20);
  // 🧭 장면: ⚙ 끔이면 예전 증명도 안 씀 · 줄은 예전 증명이 켜져 있으면 ⚙ 그림자여도 '켜짐'
  const { sceneProven, sceneProofs } = await import('../../app/js/scene2.js');
  const st = { sc: { old: { on: true, at: 5, chk: { day: '2026-12-20' } } } };
  assert.equal(sceneProven({ scene2: 'off' }, st), null); assert.deepEqual(sceneProofs({ scene2: 'off' }, st), { new: false, old: false });
  S.save(UPm.UP_KEY, st);
  const sc = c => L.leverRows(c).find(r => r.key === 'scene');
  assert.equal(sc({ scene2: 'shadow' }).state, 'open'); assert.equal(sc({ scene2: 'off' }).state, 'off');
  assert.equal(L.famCount(L.leverRows({ scene2: 'shadow' })).act, 25);
  const { sceneFor } = await import('../../app/js/agents.js');
  assert.equal(sceneFor({ cfg: {}, scene: { ok: true }, scene2: {} }, { sim: { knn: { n: 40 } } }).ok, false, 'v171 sceneRank 만으로는 안 엶');
  // ⚡: 확인 실패 횟수(f)는 '켰다가 꺼짐'이 아님
  assert.notEqual(L.leverRows({}).find(r => r.key === 'fast').state, 'closed');
  // 방식 줄: '기본' · 머리줄 대기 수에서 뺌
  const rows = L.leverRows({});
  assert.equal(rows.find(r => r.key === 'exitPick').state, 'base'); assert.equal(L.STATE_KO.base, '기본'); assert.equal(L.STATE_KO.closed, '다시 증명');
  const S0 = L.leverSummary(rows); assert.equal(S0.open + S0.wait + S0.off, rows.filter(r => r.kind !== 'info').length);
  // 확인 날짜: 'YYYY-MM-DD' 와 'MM/DD' 모두 'MM/DD 확인' (빈 칸 '·  확인' 없음)
  S.save('rescue', { rv: 1, rules: [], mode: 'shadow', last: { n: 12, B: 4, day: 0.1, t: 1, crit: 5, at: Date.parse('2026-12-18T03:00:00Z') } });
  S.save(SB.BAR_KEY, { gray: { neutral: { open: false, chk: { day: '2026-12-20', B: 3, n: 5, m: 0.1, t: 1, crit: 4 } } } });
  const card = L.leverCard({}, Date.parse('2026-12-21T03:00:00Z'));
  assert.ok(!/·\s+확인/.test(card.replace(/\d{2}\/\d{2} 확인/g, '')), card.match(/[^>]{0,20}확인/g)?.join(' | '));
  assert.match(card, /12\/18 확인/); assert.match(card, /12\/20 확인/);
  // 🛡 보호 장치 자동 풀기 줄 (📋 · 칸 4개)
  S.save('protOff', { dry: { cool: { off: false, up: 1, seen: '2026-12-20', chk: { day: '2026-12-20', B: 9, n: 36, m: 0.3, t: 4, crit: 6.1, ok: false } } } });
  const pr = L.leverRows({}).find(r => r.key === 'protRel');
  assert.equal(pr.fam, true); assert.equal(pr.m, 4); assert.equal(pr.state, 'wait'); assert.equal(pr.ev.crit, 6.1); assert.match(pr.sub, /손실 코인 쿨다운/);
  assert.equal(L.leverRows({ protectAuto: false }).find(r => r.key === 'protRel').state, 'off');
  S.save('protOff', { dry: { cool: { off: true, at: Date.now() - 3600e3 } } });
  assert.equal(L.leverRows({}).find(r => r.key === 'protRel').state, 'open');
  assert.ok(read('app/sw.js').includes("'js/protgate.js'")); assert.match(read('app/js/engine.js'), /import '\.\/protgate\.js';/);
  mem.clear(); F.setFamK(null);
});
