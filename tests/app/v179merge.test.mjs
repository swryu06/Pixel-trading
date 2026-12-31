// 🔀 v179 합치기: 🎯 기대 수익 관문 ↔ v176 📋 전체 기준 · v177 ⚙ 묶음 · v178 공통 증명 줄 · 💾 백업 · ✖ 조합
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const E = await import('../../app/js/evgate.js');
const F = await import('../../app/js/famcrit.js');
const L = await import('../../app/js/levers.js');
const U = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const SB = await import('../../app/js/scorebar.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

test('📋 evCrit = riskCrit(날짜, 자기 기준, 문턱 4칸) · 열린 동안은 연 때 K (held) · null 은 자기 기준', () => {
  F.setFamK(null);
  for (const B0 of [8, 12, 20, 40]) {
    assert.equal(E.evCrit(B0), F.riskCrit(B0, E.evOwn, 4), `B=${B0}`);
    assert.ok(E.evCrit(B0) >= E.evOwn(B0) - 1e-9, '자기 기준보다 느슨하지 않음');
    assert.ok(E.evOwn(B0) >= SB.barCrit(B0) - 1e-9);
    assert.equal(E.evCrit(B0, 3), F.heldCrit(B0, E.evOwn, 4, 3));
    assert.equal(E.evCrit(B0, null), Math.max(E.evOwn(B0), F.FAM.tMin));
  }
  F.setFamK(2); assert.ok(E.evCrit(12) <= E.evCrit(12, F.FAM.all) + 1e-9, 'K 작으면 덜 엄격'); F.setFamK(null);
});

// 날짜 요약 (tests/app/v179.test.mjs 와 같은 모양): 기준 묶음 2개 · 관문 묶음 4개 (평균 m)
const dayRec = (d, b, g, a = g) => ({ d, r: { b, g: Object.fromEntries(E.EV.thrs.map(th => [String(th), g])), a: Object.fromEntries(E.EV.thrs.map(th => [String(th), a])), e: {}, h: [0, 0, 0, 0], lv: 1, wf: 0 } });
const dN = k => new Date(Date.parse('2026-11-01T00:00:00Z') + k * 86400e3).toISOString().slice(0, 10);
const good = (k, m = 0.3) => dayRec(dN(k), [2, 0, 1, 1], [4, +(4 * m + (k % 3) * 0.05).toFixed(3), 4 * (m * m + 0.04), 3]);
const lose = k => dayRec(dN(k), [2, 0, 1, 1], [4, -0.4 + (k % 3) * 0.05, 4 * (0.16 + 0.04), 1]);

test('📋 열 때 famK() 를 s.k 에 저장 · 닫으면 k 지움 · 열린 동안 증명은 s.k 기준', () => {
  F.setFamK(5);
  const recs = []; let s = {}, opened = null;
  for (let k = 0; k < 20 && !opened; k++) { recs.push(good(k)); const r = E.evStep(s, recs, 0.05); s = r.s; if (r.change?.kind === 'open') opened = r.change; }
  assert.ok(opened, '열림');
  assert.equal(s.k, 5, '연 때 K');
  F.setFamK(F.FAM.all);
  recs.push(good(recs.length)); const r = E.evStep(s, recs, 0.05); s = r.s;
  assert.equal(s.look.crit, +E.evCrit(s.look.B, 5).toFixed(2), '열린 동안 연 때 K 로');
  assert.ok(s.look.crit <= +E.evCrit(s.look.B).toFixed(2), '지금 K(14)보다 느슨하거나 같음');
  assert.ok(s.look.pB >= 1, '📋 시험 기간 창 날짜 수');
  F.setFamK(null);
});

test('📋 보통 크기가 된 뒤에도 📋 시험 기간(연 뒤 20일 안 · 5일↑ 평균 + 아님)이면 닫음 · 닫으면 k 지움', () => {
  F.setFamK(null);
  const recs = Array.from({ length: 30 }, (_, k) => good(k, 0.6));
  for (let k = 30; k < 37; k++) recs.push(lose(k));
  const s0 = { open: true, full: true, up: 0, seen: dN(35), from: dN(29), th: 0.05, at: 1, mode: 'auto', k: 14 };
  const r = E.evStep(s0, recs, 0.05);
  assert.equal(r.change?.kind, 'close', JSON.stringify(r.s.look));
  assert.equal(r.change.why, 'probation');
  assert.equal(r.s.k, null); assert.equal(r.s.cut, dN(36));
});

test('📋 장치 현황판: 🎯 기대 수익 관문 줄 (도현 · 더 삼 · 📋 · 문턱 4칸) · FAM.all 14', () => {
  assert.equal(F.FAM.all, 25);
  assert.ok(L.FAM_KEYS.includes('evGate')); assert.equal(L.FAM_KEYS.length, F.FAM.all);
  const row = () => L.leverRows({}).find(r => r.key === 'evGate');
  let r = row();
  assert.equal(r.who, 'ZEN'); assert.equal(r.kind, 'buy-more'); assert.equal(r.fam, true); assert.equal(r.m, 4); assert.equal(r.state, 'wait'); assert.ok(!r.err, r.err);
  assert.equal(L.leverRows({ evGate: 'off' }).find(x => x.key === 'evGate').state, 'off');
  assert.equal(L.leverRows({ evGate: 'shadow' }).find(x => x.key === 'evGate').state, 'shadow');
  S.save(E.STATE_KEY, { g: { open: true, full: true, at: 5, from: '2026-11-01', th: 0.05, mode: 'auto', look: { day: '2026-12-20', th: 0.05, D: 25, n: 120, B: 25, m: 0.2, t: 5, crit: 4.5, pB: 20, pM: 0.1 } } });
  r = row(); assert.equal(r.state, 'open'); assert.equal(r.pOk, true); assert.equal(r.ev.B, 25); assert.match(r.sub, /문턱 0\.05%/);
  S.save(E.STATE_KEY, { g: { open: false, cut: '2026-12-01', up: 1, look: { day: '2026-12-20', th: 0.1, D: 3, n: 10 } } });
  r = row(); assert.equal(r.state, 'closed'); assert.match(r.sub, /1\/2번 연속/);
  mem.clear();
});

test('⚙ v177 묶음: evGate 는 🧪 자동 증명 장치 · 💾 LEVER_KEYS 에 관문 기록 3개 · 공통 증명 줄 (ai0 뺌)', () => {
  assert.equal(U.FIELDS.evGate?.[0], 'proof');
  assert.match(read('app/index.html'), /name="evGate"/);
  for (const k of [E.DAILY_KEY, E.STATE_KEY, E.MODEL_KEY]) assert.ok(B.LEVER_KEYS.includes(k), k);
  assert.equal(E.teamRow({ src: 'TEAM', total: 1 }), true);
  assert.equal(E.teamRow({ src: 'TEAM', total: 1, ai0: 1 }), false);
  assert.equal(E.teamRow({ src: 'TARO', total: 1 }), false);
  assert.match(read('app/js/evgate.js'), /isEvidenceTeam\(p\)/);
});

test('✖ v178 조합: 관문으로 들어온 후보(evIn)는 ×1.5 안 씀 · comboFit 그대로 · 예측 줄 묶어 쓰기 안에서 ev 기록', () => {
  const eng = read('app/js/engine.js');
  assert.match(eng, /res\.pick\?\.via === 'rescue' \|\| res\.evIn\)/);
  assert.match(eng, /comboFit\(cx, sz\.krw/);
  const i = eng.indexOf('J.predBatch(() => { // ⚡ v178 이 회의의'), j = eng.indexOf('Number.isFinite(b.ev) ? { ev: b.ev', i);
  assert.ok(i > 0 && j > i && j - i < 4000, 'ev 는 v178 묶어 쓰기 안');
  assert.match(eng, /!b\.ai0 && \(b\.evA === 'in' \|\| b\.pkA === 'in'\) \? \{ xv: null \}/); // 🏆 v180 토너먼트로 들인 후보도
  assert.match(eng, /Object\.assign\(Engine\.prototype, leverMethods\);[\s\S]*Object\.assign\(Engine\.prototype, evMethods\);/);
});

test('📄 README: v179 절은 v178 바로 뒤 · 요약 줄 · 서비스 워커 pt-v198 · evgate.js', () => {
  const md = read('app/README.md'), a = md.indexOf('## 🔧 v178 버그 고침'), b = md.indexOf('## 🎯 기대 수익 관문 (v179)');
  assert.ok(a > 0 && b > a); assert.equal(md.slice(a + 5, b).indexOf('\n## '), -1, 'v178 과 v179 사이에 다른 절 없음');
  assert.match(md, /> - \*\*v179\*\* 🎯/); assert.match(md, /14개째/);
  const sw = read('app/sw.js'); assert.match(sw, /^const V = 'pt-v228.233';$/m); assert.ok(sw.includes("'js/evgate.js'") && sw.includes("'js/levers.js'") && sw.includes("'js/settingsui.js'"));
});

// 🔧 합치기 검사: 관문 시험 기간 ×0.5 가 v178 찔끔 바닥(50%)에 지워지지 않게 (회색과 같은 floorMult)
test('🎯 시험 기간 관문 매수는 정말 같은 조건 보통 ⭐ 미만 통과 매수의 절반 (바닥 × evSizeX)', async () => {
  const { sizePlan } = await import('../../app/js/risk.js');
  mem.clear(); S.save(E.STATE_KEY, { g: { open: true, full: false, mode: 'auto', th: 0.05 } });
  const ex = E.methods.evSizeX.call({ cfg: { evGate: 'auto' } });
  assert.equal(ex, E.EV.stageX);
  const base = { price: 1000, plan: { stop_price: 990, target_price: 1012 }, atrPct: 0.4, cfg: { ...S.DEFAULT_SETTINGS, style: 'scalp', minSizePct: 50 }, equity: 1e6, cash: 1e6, scalp: true, dayLossLeftKRW: 1e9 };
  for (const g of [1, 0.5]) { // g: 다른 줄이기 (예: 승우 ×0.5)
    const pass = sizePlan({ ...base, guardMult: g * 0.5 }); // ⭐ 미만 ×0.5
    const old = sizePlan({ ...base, guardMult: g * 0.5 * ex }); // 바닥 그대로 (예전)
    const evIn = sizePlan({ ...base, guardMult: g * 0.5 * ex, floorMult: ex });
    assert.ok(!pass.reject && !evIn.reject);
    if (g === 0.5) assert.equal(old.krw, pass.krw, '예전: 바닥이 ×0.5 를 지움 (버그)');
    assert.ok(Math.abs(evIn.krw / pass.krw - 0.5) < 0.01, `g=${g}: ${evIn.krw} / ${pass.krw}`);
  }
  // 자리 잡은 뒤(full)는 ×1 → 바닥 그대로
  S.save(E.STATE_KEY, { g: { open: true, full: true, mode: 'auto', th: 0.05 } });
  assert.equal(E.methods.evSizeX.call({ cfg: { evGate: 'auto' } }), 1);
  const eng = read('app/js/engine.js');
  assert.match(eng, /let evX = 1;[^\n]*\n\s*if \(res\.evIn && !res\.gray && !res\.lr\) \{ const ex = this\.evSizeX\?\.\(\) \?\? 1; if \(ex < 1\) \{ evX = ex; mult \*= ex;/);
  assert.match(eng, /res\.gray \? \{ floorMult: SB\.GRAY\.size \} : evX < 1 \? \{ floorMult: evX \} : \{\}/);
  const hdr = read('app/js/evgate.js').split('\nimport ')[0];
  assert.match(hdr, /4550줄/); assert.doesNotMatch(hdr, /5000줄/); assert.match(hdr, /riskCrit/); assert.match(hdr, /probFail/);
  mem.clear();
});
