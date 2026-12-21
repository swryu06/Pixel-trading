// 📋 v176 장치 현황판 · 증명 전체 기준 (더 사게 하는 장치끼리 유의수준을 나눔 · 켜진 뒤 시험 기간)
//  차이 없는 세계(평균 0) 180일 · 날마다 다시 봄: 장치 12개 중 하나라도 운으로 켜질 확률 ≤ 10% · 진짜 +0.3%/거래면 대부분 켜짐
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
//  날마다 한 번 확인: 날짜 8↑ · 묶음 20↑ · 날짜 평균 > 0 · 날짜 t ≥ 기준 · 2번 연속 → 켬 (모든 장치의 가장 느슨한 공통 모양)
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
  assert.equal(F.FAM.a, 0.006); assert.equal(F.FAM.all, 12); assert.equal(F.FAM.probMin, 5); assert.equal(F.FAM.probMax, 20);
  for (const B of [8, 10, 15, 30, 90, 180]) {
    assert.ok(F.riskCrit(B, SB.barCrit, 1, 1) >= SB.barCrit(B) - 1e-9, `K=1 B=${B}`);
    assert.equal(F.riskCrit(B, SB.barCrit, 1, 2), Math.max(SB.barCrit(B), tCrit(0.003, B - 1)), 'K=2 → p 0.003 = 예전 기준과 같음');
    let prev = 0; for (const K of [1, 2, 4, 8, 12]) { const c = F.riskCrit(B, SB.barCrit, 1, K); assert.ok(c >= prev - 1e-9); prev = c; }
    assert.ok(F.riskCrit(B, 2, 6, 12) > F.riskCrit(B, 2, 1, 12), '칸 6개면 더 엄격');
    assert.equal(F.riskCrit(B, 2, 1, 12), Math.max(2, tCrit(0.006 / 12, B - 1)));
  }
  assert.equal(F.riskCrit(1, 3), 3); assert.equal(F.riskCrit(0, () => 99), 99);
  // K: 정하기 전엔 가장 엄격(12) · 1~12 로 자름
  F.setFamK(null); assert.equal(F.famK(), 12);
  assert.equal(F.setFamK(5), 5); assert.equal(F.setFamK(99), 12); assert.equal(F.setFamK(0), 1); F.setFamK(null);
  // 시험 기간: 새 날짜 5~20일 · 평균 + 아니면 끔
  assert.equal(F.probFail(4, -1), false); assert.equal(F.probFail(5, 0), true); assert.equal(F.probFail(5, 0.01), false); assert.equal(F.probFail(20, -0.1), true); assert.equal(F.probFail(21, -0.1), false); assert.equal(F.probFail(6, null), true);
});

test('📋 모의: 차이 없는 세계 180일 · 더 사게 하는 장치 12개 · 하나라도 운으로 켜질 확률 ≤ 10% (예전 기준이면 20%↑)', () => {
  const K = 12, W = 400;
  const old = placebo(base, K, W, 11), fam = placebo(famOf(K), K, W, 11);
  console.log(`  예전 기준: 장치 하나 ${(old.per * 100).toFixed(2)}% · 12개 중 하나라도 ${(old.fw * 100).toFixed(1)}% · 장치당 켜진 날 ${old.openDays.toFixed(2)}일`);
  console.log(`  전체 기준: 장치 하나 ${(fam.per * 100).toFixed(2)}% · 12개 중 하나라도 ${(fam.fw * 100).toFixed(1)}% · 장치당 켜진 날 ${fam.openDays.toFixed(2)}일`);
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
  const R = 300, a = power(base, 0.3, R, 5), b = power(famOf(12), 0.3, R, 5);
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
  // 📰 뉴스: 켜기 t ≥ 전체 기준(묶음 수) · 🗣 '덜 벌었음' 교훈은 예전 기준
  const log = Array.from({ length: 30 }, (_, i) => ({ s: '호재', m: `KRW-N${i}`, at: Date.parse('2026-03-01T00:00:00Z') + i * 5 * 3600e3, n30: 0.3 + ((i * 7) % 5 - 2) * 0.4 }));
  const st = NW.newsStats(log); assert.ok(st.t >= 2 && st.t < F.riskCrit(st.n, 2), `t ${st.t}`);
  assert.equal(NW.newsGate(log, null).on, false, '예전엔 t ≥ 2 면 켜짐 → 이제 전체 기준');
  assert.equal(NW.newsGate(log.map(e => ({ ...e, n30: 0.3 + ((e.at / 18e6) % 5 - 2) * 0.02 })), null).on, true, '확실하면 켜짐');
  // 켜진 뒤 새 날짜 5일 평균 − → 시험 기간으로 끔
  const after = Array.from({ length: 6 }, (_, i) => ({ s: '호재', m: 'KRW-Z', at: Date.parse('2026-04-01T03:00:00Z') + i * 86400e3, n30: -0.2 }));
  assert.equal(NW.newsGate([...log, ...after], { on: true, at: Date.parse('2026-03-31T00:00:00Z') }).on, false);
  assert.equal(NW.newsGate([...log, ...after.slice(0, 4)], { on: true, at: Date.parse('2026-03-31T00:00:00Z') }).on, true, '4일은 아직');
  const src = read('app/js/talk.js'); assert.match(src, /crit = r2\(dir > 0 \? riskCrit\(T\.B, own, Math\.max\(1, m\)\) : own\)/);
  for (const [f, re] of [['app/js/simup.js', /riskCrit\(L\.B, barCrit\)/], ['app/js/simup.js', /riskCrit\(d\.B, barCrit, 2\)/], ['app/js/simup.js', /riskCrit\(vN\.B, barCrit\)/], ['app/js/rescue.js', /fam \? riskCrit\(B, tCrit\(p, B - 1\)\)/], ['app/js/themelane.js', /fam \? riskCrit\(B, tCrit\(p, B - 1\)\)/], ['app/js/fastlane.js', /riskCrit\(b\.m, onTOf\(f, P\)\)/], ['app/js/hourgate.js', /hourCrit = B => Math\.max\(HOUR\.tMin/], ['app/js/scorebar.js', /crit = r2\(barCrit\(pass\.B\)\)/]]) assert.match(read(f), re, f);
  F.setFamK(null);
});

test('📋 장치 목록: 모든 장치 · 종류 · 담당 · K(끔 빼고 · 시험 기간 넘긴 켜진 장치 빼고) · 카드 · 📸 줄 · 화면 연결', () => {
  mem.clear(); F.setFamK(null);
  const rows = L.leverRows({});
  const kinds = Object.fromEntries(rows.map(r => [r.key, r.kind]));
  assert.deepEqual(kinds, { gray: 'buy-more', simLow: 'buy-more', scene: 'buy-more', simPick: 'buy-more', combo: 'size', kimpBon: 'buy-more', maker: 'buy-less', rescue: 'buy-more', theme: 'buy-more', news: 'buy-more', talkUp: 'buy-more', fast: 'buy-more',
    brake: 'buy-less', hour: 'buy-less', fee: 'buy-less', kimpPen: 'buy-less', insp: 'buy-less', talkDown: 'buy-less', macro: 'buy-less', taroPromo: 'info', taroLearn: 'info', aceCode: 'info', exitPick: 'info', scoreLearn: 'info' });
  assert.deepEqual(L.FAM_KEYS, ['gray', 'simLow', 'scene', 'simPick', 'combo', 'kimpBon', 'maker', 'rescue', 'theme', 'news', 'talkUp', 'fast']);
  assert.equal(L.FAM_KEYS.length, F.FAM.all);
  for (const r of rows) { assert.ok(r.whoKo && r.ko && r.eff, r.key); assert.ok(!r.err, `${r.key} ${r.err}`); assert.ok(['off', 'shadow', 'wait', 'open', 'closed'].includes(r.state)); }
  assert.equal(rows.find(r => r.key === 'combo').whoKo, '승우'); assert.equal(rows.find(r => r.key === 'gray').whoKo, '영민');
  const now = Date.parse('2026-12-21T03:00:00Z');
  assert.equal(L.famCount(rows, now).K, 12);
  // ⚙ 끔 → K 줄어듦 · 그림자는 셈 (⚙ 자동으로 바꾸면 바로 켜짐)
  assert.equal(L.famCount(L.leverRows({ grayZone: 'off', combo15: 'off', simLow: 'shadow', newsWatch: false }), now).K, 9);
  // 켜진 지 20일 넘은 장치는 빠짐 (Holm) · 막 켠 것은 셈
  S.save(C.CB_KEY, { c: { 'neutral:pass': { on: true, at: now - 25 * 86400e3, chk: { day: '2026-12-20', n: 40, B: 18, m: 0.3, t: 5.1, crit: 4.6 } } } });
  S.save(SB.BAR_KEY, { gray: { neutral: { open: true, at: now - 2 * 86400e3, chk: { day: '2026-12-20', B: 9, n: 25, m: 0.2, t: 4.4, crit: 4.3 } } } });
  const r2 = L.leverRows({}, now);
  assert.equal(r2.find(r => r.key === 'combo').state, 'open'); assert.equal(r2.find(r => r.key === 'gray').state, 'open');
  assert.deepEqual(L.famCount(r2, now), { K: 11, act: 12, done: 1 });
  const s = L.leverSync({}, now, true); assert.equal(s.K, 11); assert.equal(F.famK(), 11);
  // 정렬: 켜짐 먼저 → 증명에 가까운 순
  const so = L.leverSort(r2); assert.equal(so[0].state, 'open'); assert.ok(so.findIndex(r => r.state === 'wait') > so.findIndex(r => r.state === 'open'));
  // 카드
  const card = L.leverCard({}, now);
  assert.match(card, /켜짐 \d+개 · 증명 대기 \d+개 · 꺼짐 \d+개 · 운으로 켜질 확률 전체 ≤ 10%/);
  assert.match(card, /날짜 18\/15 · 묶음 40\/30 · t \+5\.1 \/ 기준 4\.6/);
  assert.match(card, /그림자|대기/); assert.ok(!bad.test(card), card);
  assert.match(L.leverCard({ grayZone: 'off' }, now), /🌫 회색 구간<\/b><span class="lvw">영민<\/span><span class="lvk">더 삼 · 📋<\/span><span class="lvc">꺼짐 \(⚙\)/);
  // 📸 줄
  const k = kitRows({}).find(x => x[3] === 'levers');
  assert.ok(k && /켜짐 \d+ · 대기 \d+ · 꺼짐 \d+/.test(k[1]) && /📋 묶음 \d+개 · 장치마다 p [\d.]+ · 운으로 켜질 확률 ≤ 10%/.test(k[2]), JSON.stringify(k));
  // 화면 연결
  const html = read('app/index.html'), rec = html.slice(html.indexOf('id="tab-record"'));
  assert.ok(rec.indexOf('id="leverscard"') > 0 && rec.indexOf('id="leverscard"') < rec.indexOf('id="stats"'), '기록 탭 맨 위');
  assert.equal(FOLD_KIT.leverscard, 'levers');
  assert.match(read('app/js/main.js'), /renderLevers\(\); \/\/ 📋 v176/);
  const eng = read('app/js/engine.js'); assert.ok(eng.indexOf('this.leverTick?.()') > 0 && eng.indexOf('this.leverTick?.()') < eng.indexOf('this.barTick(); //'), '증명 검사 앞에서 K');
  assert.match(read('app/style.css'), /\.lvh\{display:flex;flex-wrap:wrap/);
  const sw = read('app/sw.js'); assert.match(sw, /const V = 'pt-v178'/); for (const f of ['js/famcrit.js', 'js/levers.js']) assert.ok(sw.includes(`'${f}'`), f);
  assert.match(read('app/README.md'), /## 📋 v176 장치 현황판/);
  F.setFamK(null); mem.clear();
});
