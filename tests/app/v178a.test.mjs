// 🔧 v178 A: AI 안 본 후보(ai0) 증명 제외 · 🌫 회색 금액 · ✖ ×1.5 브레이크 · 🌏 김프 벌점 끄기 · 💸 비용 문턱 짝 검사 · 💾 예전 백업 · AI 비용 새는 곳 · 변화 없음 비교
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const SB = await import('../../app/js/scorebar.js');
const UP = await import('../../app/js/simup.js');
const P = await import('../../app/js/proof175.js');
const K = await import('../../app/js/kimp.js');
const F = await import('../../app/js/feelearn.js');
const C = await import('../../app/js/combo.js');
const L = await import('../../app/js/scorelearn.js');
const T = await import('../../app/js/talk.js');
const N = await import('../../app/js/numbers.js');
const R = await import('../../app/js/rescue.js');
const J = await import('../../app/js/journal.js');
const D = await import('../../app/js/dash.js');
const B = await import('../../app/js/backup.js');
const { sizePlan } = await import('../../app/js/risk.js');
const { unchanged, meetPicks } = await import('../../app/js/engine-rules.js');
const { LLM } = await import('../../app/js/llm.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const at = (d, h, m = 0) => new Date(Date.parse(d + 'T00:00:00Z') - 9 * 3600e3 + h * 3600e3 + m * 60e3).toISOString();
const day = (d0, k) => new Date(Date.parse(d0 + 'T00:00:00Z') + k * 86400e3).toISOString().slice(0, 10);

// ── ① ai0 줄은 증명·학습에서 빠짐 ─────────────────────────────────────
// 같은 날 같은 시각 회의: AI 본 줄 A(통과 · xr +1) · AI 안 본 줄 Z(코드 점수만 · 통과처럼 보임 · xr −2)
const row = (m, o = {}) => ({ src: 'TEAM', at: at('2026-12-10', 10), market: m, total: 1.2, need: 1, needBase: 1, xr: 1, pn: 10, parts: { NOVA: 1, VIBE: 1, TARO: 1, DIANA: 1 }, rk: { r15: 0.2, pos: 50, rsi: 50 }, sp: 0.7, tp: 1.2, ...o });
const A0 = row('KRW-A'), Z0 = row('KRW-Z', { ai0: 1, xr: -2, parts: { DIANA: 1 } });
test('🔟 isEvidenceTeam: AI 직원이 본 점수판 줄만 · dash teamRow 도 같은 규칙', () => {
  assert.equal(S.isEvidenceTeam(A0), true); assert.equal(S.isEvidenceTeam(Z0), false); assert.equal(S.isEvidenceTeam({ src: 'ZEN' }), false); assert.equal(S.isEvidenceTeam(null), false);
  assert.equal(D.teamRow(Z0), false); assert.equal(D.teamRow(A0), true);
});
test('🔟 ai0 줄은 📏 하루 요약(🛑·🌫·✖ 칸) · 🎲 낮은 위험 칸 · 🌏 공용 요약에서 빠짐 (김프만 일부러 씀)', () => {
  const s1 = SB.summarizeDay([A0]), s2 = SB.summarizeDay([A0, Z0]);
  assert.deepEqual(s2, s1, 'ai0 가 칸을 바꾸지 않음');
  assert.deepEqual(SB.summarizeDay([Z0]), SB.summarizeDay([]), 'ai0 만 있으면 빈 요약');
  // 🎲 시완 낮은 위험: 기준 바로 아래 ai0 줄(회의가 못 사는 줄)은 lo 칸에 안 들어감
  const near = { ...Z0, total: 0.8 };
  assert.deepEqual(UP.summarizeLow([near]), {}, 'ai0 기준 아래 줄 뺌');
  assert.ok(Object.keys(UP.summarizeLow([{ ...A0, total: 0.8 }])).length > 0, 'AI 본 줄은 셈');
  // 🌏 공용 요약: 보통 증명은 ai0 뺌 · 김프(kpCell.ai0)는 씀
  const cell = () => ['x'];
  assert.deepEqual(P.summarizeRows([Z0], cell), {});
  assert.equal(K.kpCell.ai0, true);
  assert.equal(P.summarizeRows([{ ...Z0, rk: { kf: 1 } }], K.kpCell).s?.[0], 1, '김프는 ai0 도 씀 (점수와 무관 · 10개 후보 전부에 걸림)');
  // 같은 코인 60분 안 첫 줄만 → 앞선 ai0 줄이 뒤의 AI 본 줄을 밀어내지 않음
  const early = { ...Z0, market: 'KRW-A', at: at('2026-12-10', 9, 50) };
  assert.deepEqual(P.summarizeRows([early, A0], cell), { x: [1, 1, 1] });
});
test('🔟 ai0 줄은 📐 학습·🎓 순위·📏 환산·🗣 교훈·🧮 숫자·🔍 구조·⭐ 점수대에서 빠짐', () => {
  const B2 = row('KRW-B', { xr: 0, parts: { NOVA: 0, VIBE: 0, TARO: 0, DIANA: 0 } });
  const g1 = L.learnRows([A0, B2]), g2 = L.learnRows([A0, B2, Z0]);
  assert.equal(g2.length, 1); assert.equal(g2[0].rows.length, 2, 'ai0 줄 안 들어감 (NOVA·VIBE 0점으로 착각 안 함)');
  assert.deepEqual(g2, g1);
  assert.equal(T.talkPoints([Z0]).length, 0); assert.equal(T.talkPoints([A0]).length, 1);
  assert.equal(N.numStats([Z0]).n?.above ?? 0, 0, '🧮 문턱 위 묶음에 ai0 없음');
  const below = r => ({ ...r, total: 0.5 });
  assert.equal(R.belowCount([below(Z0)]), 0); assert.equal(R.belowCount([below(A0)]), 1);
  const many = (r, n) => Array.from({ length: n }, (_, i) => ({ ...r, market: `KRW-${i}`, ret: 1, total: 3 }));
  assert.equal(J.scoreBands({ feePct: 0.04, slippagePct: 0.05 }, 600, many(Z0, 20)).strong.n, 0, '⭐ 끄기 점수대에 ai0 없음');
  assert.equal(J.scoreBands({ feePct: 0.04, slippagePct: 0.05 }, 600, many(A0, 20)).strong.n, 20);
});
test('🔟 엔진 기록: ai0 줄엔 🌫 gz · 📐 xv 를 안 붙임 · 증명 파일들이 같은 규칙(isEvidenceTeam)을 씀', () => {
  const E = read('app/js/engine.js');
  assert.match(E, /\.\.\.\(gzOn && !b\.ai0 && SB\.inGray\(tt, need\) \? \{ gz: 1 \} : \{\}\)/);
  assert.match(E, /\.\.\.\(!b\.ai0 && \(b\.total >= need \|\| \(gzOpen && SB\.inGray\(b\.total, need\)\)\) \? \{ xv: null \} : \{\}\)/);
  for (const f of ['scorebar', 'simup', 'proof175', 'talk', 'tutor', 'scorelearn', 'journal', 'numbers', 'rescue', 'inspect', 'entry', 'tune', 'taropromo', 'hourgate']) assert.match(read(`app/js/${f}.js`), /isEvidenceTeam/, f);
  assert.match(read('app/js/shortshadow.js'), /p\?\.src === 'TEAM' && !p\.ai0/);
});

// ── ② 🌫 회색 구간 금액 ─────────────────────────────────────────────────
const szBase = { price: 1000, plan: { stop_price: 993, target_price: 1012 }, atrPct: 0.4, cfg: { ...S.DEFAULT_SETTINGS, style: 'scalp', minSizePct: 50 }, equity: 1e6, cash: 1e6, scalp: true };
test('🌫 회색 매수는 정말 보통 통과 매수의 절반: 찔끔 바닥 × GRAY.size (예전엔 바닥 50%가 ×0.25 를 지워 보통과 같았음)', () => {
  const pass = sizePlan({ ...szBase, guardMult: 0.5 }); // 보통 통과 매수 (⭐ 미만 ×0.5)
  const grayOld = sizePlan({ ...szBase, guardMult: 0.25 }); // 회색 ×0.5 × ⭐ 미만 ×0.5 (바닥 그대로)
  const gray = sizePlan({ ...szBase, guardMult: 0.25, floorMult: SB.GRAY.size });
  assert.equal(grayOld.krw, pass.krw, '예전: 같은 금액 (버그)');
  assert.equal(gray.sizeK, 0.25); assert.ok(Math.abs(gray.krw / pass.krw - 0.5) < 0.01, `${gray.krw} / ${pass.krw}`);
  assert.equal(gray.raisedFrom, undefined, '바닥에 안 걸림');
  // 다른 줄이기(⚠·🤝)가 겹쳐도 회색 바닥(25%) 밑으로는 안 내려감
  assert.equal(sizePlan({ ...szBase, guardMult: 0.125, floorMult: SB.GRAY.size }).sizeK, 0.25);
  // 현금 바닥도 같은 비율 (회색은 작은 현금으로도 삼)
  const need = sizePlan({ ...szBase, guardMult: 0.5 }).krw;
  assert.ok(sizePlan({ ...szBase, guardMult: 0.25, cash: need * 0.4 }).reject, '보통 바닥이면 거절');
  assert.ok(!sizePlan({ ...szBase, guardMult: 0.25, cash: need * 0.6, floorMult: 0.5 }).reject, '회색 바닥이면 삼');
  assert.equal(sizePlan({ ...szBase, guardMult: 0.25 }).sizeK, 0.5, 'floorMult 없으면 예전 그대로');
  assert.match(read('app/js/engine.js'), /\.\.\.\(res\.gray \? \{ floorMult: SB\.GRAY\.size \} : evX < 1 \? \{ floorMult: evX \} : \{\}\)/);
  assert.match(SB.changeText({ kind: 'gopen', g: 'neutral', B: 9, m: 0.3, n: 30, t: 3, crit: 2 }), /보통 통과 매수의 절반 \(회색 ×0\.5 × ⭐ 미만 ×0\.5 = 평소의 ×0\.25/);
});

// ── ③ ✖ 조합 ×1.5 ──────────────────────────────────────────────────────
const stOn = { c: { 'neutral:pass': { on: true, at: 0 } } }, a = { regime: 'neutral', total: 1.8, needBase: 1.5, baseG: 0.5 };
test('✖ 🛑 브레이크가 기준을 올렸거나 ⭐ 가산점이 꺼져 있으면 ×1 · ⭐ 점수대 조합 없음 (조합 3개 · 유의수준 ÷3)', () => {
  assert.equal(C.comboX({ combo15: 'auto' }, a, stOn).x, 1.5);
  const br = C.comboX({ combo15: 'auto' }, { ...a, brake: true }, stOn);
  assert.equal(br.x, 1); assert.equal(br.ex, 1); assert.match(br.why, /🛑 브레이크/);
  const so = C.comboX({ combo15: 'auto' }, { ...a, starOff: true }, stOn);
  assert.equal(so.x, 1); assert.match(so.why, /⭐ 가산점이 꺼져/);
  assert.deepEqual(C.COMBOS, ['risk_on:pass', 'neutral:pass', 'risk_off:pass'].filter(k => C.COMBOS.includes(k)).length === 3 ? C.COMBOS : null);
  assert.ok(C.COMBOS.every(k => k.endsWith(':pass')) && C.COMBOS.length === 3);
  assert.equal(C.comboOf('neutral', 3.2, 1.5), null, '⭐ 줄(기준 +1.5↑)은 조합 아님');
  assert.equal(C.comboX({ combo15: 'auto' }, { ...a, total: 3.2, baseG: 0.5 }, { c: { 'neutral:star': { on: true } } }), null, '예전에 켜진 ⭐ 조합이 있어도 안 씀');
  const src = read('app/js/v175.js');
  assert.match(src, /brake = \+res\?\.bar\?\.add > 0 \|\| \(fin\(res\?\.need\) && needBase != null && res\.need > needBase \+ 1e-9\)/);
  assert.match(src, /starOff = typeof this\.starOn === 'function' && !this\.starOn\(\)/);
});
test('✖ 찔끔 바닥·계획 크기 때문에 금액이 같으면 ×1 (cbx 안 남김) · 실제로 커지면 실제 배수 · 켜지기 전엔 실제로 붙었을 때만 cbe', () => {
  const at1 = (g, plan) => k => { const s = sizePlan({ ...szBase, plan: { ...szBase.plan, ...plan }, guardMult: g * k }); return s.reject ? 0 : s.krw; };
  // 계획 size_pct 50 · ⭐ 미만 ×0.5 · ×1.5 → 0.375 → 바닥 0.5 → 금액 같음
  const cx = { key: 'neutral:pass', x: 1.5, ex: 1.5 };
  const k15 = sizePlan({ ...szBase, plan: { ...szBase.plan, size_pct: 50 }, guardMult: 0.75 }).krw;
  assert.deepEqual(C.comboFit(cx, k15, at1(0.75, { size_pct: 50 })), { same: true });
  // 계획 100 · ×0.5 × 1.5 = 0.75 → 실제 ×1.5
  const k2 = sizePlan({ ...szBase, guardMult: 0.75 }).krw;
  assert.deepEqual(C.comboFit(cx, k2, at1(0.75, {})), { cbx: 1.5 });
  // 꺼져 있음(x 1 · ex 1.5): 켜졌다면 실제로 커졌을 때만 cbe
  const k3 = sizePlan({ ...szBase, guardMult: 0.5 }).krw;
  assert.deepEqual(C.comboFit({ key: 'neutral:pass', x: 1, ex: 1.5 }, k3, at1(0.5, {})), { cbe: 1.5 });
  const k4 = sizePlan({ ...szBase, plan: { ...szBase.plan, size_pct: 50 }, guardMult: 0.5 }).krw;
  assert.deepEqual(C.comboFit({ key: 'neutral:pass', x: 1, ex: 1.5 }, k4, at1(0.5, { size_pct: 50 })), {}, '바닥에 걸려 어차피 같음 → cbe 없음');
  assert.deepEqual(C.comboFit({ key: 'neutral:pass', x: 1, ex: 1 }, k3, at1(0.5, {})), {}, '맛보기·위험 등 → cbe 없음');
  const E = read('app/js/engine.js');
  assert.match(E, /comboFit\(cx, sz\.krw, k => \{ const a = sizePlan\(\{ \.\.\.szIn, guardMult: szIn\.guardMult \* k \}\)/);
  assert.match(E, /×1 \(최소 크기와 같음\)/);
  assert.match(E, /\.\.\.\(cx\?\.key \? \{ cb: cx\.key, \.\.\.\(cbx > 1 \? \{ cbx \} : cbe > 1 \? \{ cbe \} : \{\}\) \} : \{\}\)/);
});
test('✖ 정리용(orphan)·수동 정리(gone) 거래는 하루 ×1.5 횟수·연속 손실·카드에 안 셈 · orphanBuy 는 조합을 안 옮김', () => {
  const now = Math.floor((Date.now() + 9 * 3600e3) / 86400e3) * 86400e3 + 3 * 3600e3 - 86400e3 /* 🕛 v226.10 어제 한국 낮 12시 (자정 직후 '몇 분 전'이 어제가 되어 깨지던 것) */, iso = t => new Date(t).toISOString();
  const real = { cb: 'neutral:pass', cbx: 1.5, pct: -0.5, pnl: -500, at: iso(now - 60e3) }, orphan = { cb: 'neutral:pass', cbx: 1.5, pct: -0.1, pnl: -100, at: iso(now), orphan: 1 };
  assert.equal(C.lossRun([real, orphan], 'neutral:pass'), false, '진짜 손실 1번 + 정리용 = 연속 2번 아님');
  assert.equal(C.lossRun([real, { ...real, at: iso(now) }], 'neutral:pass'), true);
  assert.equal(C.todayX([real, orphan, { ...real, gone: true }], [{ cbx: 1.5, openedAt: now, orphan: 1 }], now), 1);
  const pn = C.comboPnl([real, orphan, { cb: 'neutral:pass', pnl: 1000 }, { cb: 'neutral:pass', cbe: 1.5, pnl: 1000 }]);
  assert.deepEqual(pn['neutral:pass'], { n: 2, x: 1, extra: Math.round(-500 / 3 + 500) });
  const E = read('app/js/engine.js'), ob = E.slice(E.indexOf('  orphanBuy(pos, f, stopPct, targetPct) {'), E.indexOf('  orphanBuy(pos, f, stopPct, targetPct) {') + 1600);
  assert.match(ob, /orphan: 1/); assert.doesNotMatch(ob, /cb: pos\.cb/);
  assert.match(E, /\.\.\.\(pos\.orphan \? \{ orphan: 1 \} : \{\}\)/, '거래 기록에 orphan 표시');
});

// ── ④ 🌏 김프 벌점이 영영 안 꺼지는 일 ─────────────────────────────────────
const kDays = (n, s, o, { nS = 1, nO = 4 } = {}) => Array.from({ length: n }, (_, i) => ({ d: day('2026-11-01', i), c: { s: [nS, s(i) * nS, (s(i) ** 2) * nS], o: [nO, o(i) * nO, (o(i) ** 2) * nO] } }));
test('🌏 벌점이 켜진 동안 끄기 검사는 1/4 표본 기준 (켜기 기준 그대로면 증거가 모자라 영영 안 꺼짐)', () => {
  const days = kDays(6, () => 0.6, i => 0.1 + (i % 2) * 0.05); // 급등 코인 하루 1개(표본) · 나머지보다 나음 → 벌점이 틀림
  const off = K.penTest(days, null, false), on = K.penTest(days, null, true);
  assert.equal(off.chk.enough, false, '켜기 기준 (8일·20묶음)은 모자람');
  assert.equal(on.chk.enough, true); assert.equal(on.bad, true, '켜진 동안엔 6일·6묶음으로 끌 수 있음');
  assert.equal(K.penTest(days.slice(0, 3), null, true).bad, false, '날짜 짝 4일 미만이면 아직');
});
test('🌏 벌점 켠 지 30일이 넘었는데 끄기 증거가 모자라면 끄고 처음부터 다시 증명', async () => {
  mem.clear();
  const now = Date.parse('2026-12-20T03:00:00Z');
  // 표본이 거의 없음 (급등 2일)
  S.save(K.KP_KEY, { days: kDays(2, () => -0.5, () => 0.1), last: '2026-12-18', pen: { on: true, at: now - 31 * 86400e3, from: '2026-11-15', seen: '2026-11-01' } });
  const r = K.kimpTick({ kimpLever: 'auto' }, [], now);
  const c = r.changes.find(x => x.lv === 'pen');
  assert.ok(c && c.kind === 'close' && c.why === 'age', JSON.stringify(r.changes));
  assert.equal(K.kpState().pen.on, false);
  assert.match(K.kpText(c), /30일이 넘었는데 끄기 검사 증거가 모자라/);
  // 📋 v176 장치 현황판: '다시 증명' 줄에 왜 꺼졌는지
  assert.equal(K.kpState().pen.why, 'age');
  const LV = await import('../../app/js/levers.js'), pr = LV.leverRows({ kimpLever: 'auto' }, now).find(x => x.key === 'kimpPen');
  assert.equal(pr.state, 'closed'); assert.match(pr.sub, /켠 지 30일 넘도록 끄기 증거 모자라 꺼짐/);
  // 30일 안이면 그대로
  mem.clear();
  S.save(K.KP_KEY, { days: kDays(2, () => -0.5, () => 0.1), last: '2026-12-18', pen: { on: true, at: now - 5 * 86400e3, from: '2026-11-15', seen: '2026-11-01' } });
  assert.equal(K.kimpTick({ kimpLever: 'auto' }, [], now).changes.length, 0); assert.equal(K.kpState().pen.on, true);
});

// ── ⑤ 💸 비용 문턱: 시장 전체가 지는 날엔 안 오름 ─────────────────────────────
test('💸 막힐 칸 손해 + 남는 칸도 같이 손해(시장 전체) → 문턱 안 올림 · 남는 칸이 날짜 짝으로 확실히 나을 때만', () => {
  const mk = (bM, aM) => Array.from({ length: 12 }, (_, i) => {
    const b = bM + (i % 3) * 0.02, a0 = aM(i, b), c = {};
    for (const th of F.FL.ths) { const k = Math.round(th * 100); c[`big_b${k}`] = [3, b * 3, b * b * 3]; c[`big_a${k}`] = [3, a0 * 3, a0 * a0 * 3]; }
    return { d: day('2026-11-01', i), c };
  });
  const market = F.tierTest(mk(-0.5, (i, b) => b + (i % 2 ? 0.03 : -0.02)), 'big'); // 같은 날 차이 평균 +0.005 (우연) · 예전엔 '나쁘지 않음'으로 통과
  assert.equal(market.th, null, '둘 다 지는 날들(차이 ≈ 0)은 비용 효과가 아님');
  assert.ok(market.rows[0].vs >= 0, '예전 규칙(차이 ≥ 0)이면 올렸을 자료');
  const fee = F.tierTest(mk(-0.5, i => 0.3 + (i % 2) * 0.05), 'big');
  assert.equal(fee.th, F.FL.ths[0], '남는 칸이 확실히 나으면 올림');
});

// ── ⑥ 💾 예전 백업 ───────────────────────────────────────────────────────
test('💾 예전(v175 전) 백업을 불러오면 그 백업에 없는 증명 장치 상태는 지워 처음부터 다시 증명 · 백업에 있으면 그대로', () => {
  mem.clear();
  for (const k of B.LEVER_KEYS) mem.set('pt.' + k, JSON.stringify({ on: true, last: '2026-12-19' }));
  mem.set('pt.preds', '[]');
  const old = { app: B.BACKUP_APP, v: 1, at: '2026-11-01T00:00:00Z', data: { preds: '[{"src":"TEAM"}]', journal: '[]', scoreBar: '{"v":1}', scoreDaily: '[]' } };
  const r = B.restoreBackup(old, globalThis.localStorage);
  assert.equal(r.ok, true);
  assert.deepEqual(r.reset.sort(), B.LEVER_KEYS.filter(k => !['scoreBar', 'scoreDaily'].includes(k)).sort());
  for (const k of r.reset) assert.equal(mem.get('pt.' + k), undefined, k);
  assert.equal(mem.get('pt.scoreBar'), '{"v":1}', '백업에 있는 건 백업 값');
  for (const k of ['combo175', 'kimp175', 'feeLearn175', 'simUp', 'hourBar', 'makerBar', 'protOff', 'newsGate', 'posLock', 'deskLockLog', 'keyChkSt', 'srvHl', 'monthRepSt', 'btcLeadSt', 'exitWho', 'aceCondSt', 'aceNoteLog', 'tpLimitLog', 'replayLog', 'shPrune', 'deskScoreSt', 'tline', 'tyStopSt', 'mixaSt', 'holdBook', 'rsSoftSt', 'wgtSt', 'learnMoreSt', 'tgtFitLog', 'ubSt', 'refSt', 'barLowSt', 'rlSt', 'dainMixSt', 'mixreSt', 'seatOrgSt', 'gridGuardSt', 'mbSt', 'mbBook', 'techLaneSt', 'techLaneLog', 'yjlSt', 'yjlLog', 'aceMoreSt', 'aceMoreBook', 'tkSlip', 'techLaneOld']) assert.ok(B.LEVER_KEYS.includes(k), k);
  assert.match(B.restoreMsg(r), /증명 장치 167개는 처음부터 다시 증명/); // 🇰🇷 v228.183 stockKr // 🧪 v228.181 probeGuardSt // 🔒🪜 v228.179 sellFixSt · laneLadSt // 🎯 v228.178 yjContraSt // 🏅 v228.175 dainPassSt // 🔑 v228.174 stockLive // 📈 v228.172 stockMock // 👯 v228.x meetTwoSt // 🧪📈 v228.x aceLearnSt // 🌊 v228.x tideBarSt // 🔥 v228.x aceAggrSt // 🔎⚖🎯 v228.x zcSt · sigCandSt // 🏯 v228.x upShadowSt · upShadowLog // 🎯 v228.x tkTgSlSt (목표≥손절 건너뜀 기록) // 🎯 v228.x dangolSt // 🎲 v228.x shakeGateSt · shakeGateLog · sceneEvSt // 🔎 v228.x candFixSt // ⚖🗣 v228.x wfSt · dvaSt // 🔓 v228.x abMeetSt · abMeetLog · abGateDay // 💪 v228.x strong4St // 🏅 v228.x scoreBonusSt // 👔 v228.x meet3St · meet3Log // 🛎 meetFloorSt · meetFloorDay // 🌋 tkExhSt // ⏳⏳ v228.137 dupWaitSt · dupWaitLog // 🔧 점검 tkRrSt // 💱 v228.133 tkMakerSt // 🎯 v228.122 tkWinLog // 📐 v228.117 tkSlip · techLaneOld // 🎯 v228.111 yjlSt · yjlLog // 📐 v228.108 techLaneSt · techLaneLog // 🛒 v228.108 mbSt · mbBook // 🤝 v228.103 mixreSt // 🛡 v228.99 rlSt // 📉 v228.98 barLowSt // 🚪 v228.97 ubSt // 🧮 v228.92 refSt // ⚖️📐 v228.96 wgtSt · learnMoreSt // 💪🎯 v228.93~95 sgBook · sgPickSt · sgDeskSt · yjGate · tgtFitLog // 🔭🧱 v228.89 holdBook · rsSoftSt // 📍 v228.82 tyStopSt // 📐✅📈 v228.70 tline // 🧠 v228.70 deskScoreSt // 🎯 v228.69 tpLimitLog // ⏩🧹 v228.69 replayLog · shPrune // ⏳📊📝 v228.67 aceCondSt·aceCondLog·aceFlowSt·aceFlowLog·aceNoteSt·aceNoteLog // 🔗🧑‍⚖ v228.69 btcLeadSt · exitWho // 🔐🩺📅 v228.69 keyChkSt · srvHl · monthRepSt // 🔒 v228.66 posLock // 🔒 v228.64 deskLockLog // ➕ v228.65 deskAdd // 📉 v228.53 deskRgSt // 🎯 v228.62 simPassSt · simPassLog // ⏳ v228.48 jhTmLog · jhTmSt // 👔 v228.46 aceHkSt · aceHkLog // 🎯 v228.50 deskRes // 🛑 v228.47 deskStop · 🔄 v228.46 dcState · 📡 v228.53 jhSt · jhUpLog · jhFlowLog · jhCalLog // 🛡 v228.46 flagTune · depthLog // 📰🧭 v228.46 newsCalSt · regimeSt // 📏 v228.45 mfeTgtLog · 🔓 v228.44 gate5 · 🎲⏳ v228.45 rbLog · rbSt · tmLog · tmSt // 📏 v228.41 slipReal · 🟠🏜 v228.43 softGate · 📝 v228.39 dainHkSt · dainHkLog // 🔮👔 v228.34 dprSt · dprLog · acevoSt · acevoLog // 🗜 v226.29 sqzHistLog · ⚡ newsGateCn // 🤖 v228.4 lowCutSt // 🗳 v226.12 voteState (v226.19 묶음) · 🎯🔍 v226.19 deskSwap · inspRuleOff · inspGray // 🗣📏 v225.7 dvState // 📊 v190 cfState // v176 protOff · newsGate · v179 evDaily · evGate · evModel · v180 tnDaily · tnState · cnModel · v182 cnbDaily · cnbState · v186 bigLog · bigState · v187 bigDca 포함 // 합친 뒤: 안내 한 줄은 backup.js restoreMsg (main.js 가 씀)
  assert.match(read('app/js/main.js'), /restoreMsg\(r\)/);
  assert.ok(Array.isArray(r.failed) && r.partial === false, 'B 결과 모양도 그대로');
});

// ── ⑦ AI 비용 새는 곳 ────────────────────────────────────────────────────
const fakeLLM = steps => {
  const costs = [], llm = new LLM({ apiKey: 'x', model: 'claude-opus-5-5' });
  llm.onCost = (usd, tok, who) => costs.push({ usd, who });
  let i = 0;
  llm.client = { beta: { messages: { create: async () => { const s = steps[i++]; if (s instanceof Error) throw s; return s; } } } };
  llm.netWaits = [];
  return { llm, costs };
};
const resp = (stop, text = '') => ({ model: 'claude-opus-5-5', stop_reason: stop, usage: { input_tokens: 1000, output_tokens: 100 }, content: [{ type: 'text', text }] });
test('💸 이어 받기(웹 검색) 뒤 요청이 실패해도 앞에서 쓴 돈은 비용에 셈 · 오류에 usd', async () => {
  const bad = Object.assign(new Error('서버 오류'), { status: 500 });
  const { llm, costs } = fakeLLM([resp('pause_turn'), bad, bad, bad, bad, bad]);
  let err = null;
  try { await llm.ask({ system: 's', user: 'u', who: 'NOVA' }); } catch (e) { err = e; }
  assert.ok(err, '실패는 그대로 올라감');
  assert.equal(costs.length, 1); assert.ok(costs[0].usd > 0); assert.equal(costs[0].who, 'NOVA');
  assert.ok(err.usd > 0);
});
test('💸 답을 못 읽어도(JSON 깨짐) 오류에 usd → 🗣 복기 대화가 하루 횟수·원 한도에 셈', async () => {
  const { llm, costs } = fakeLLM([resp('end_turn', '이건 JSON 아님')]);
  let err = null;
  try { await llm.ask({ system: 's', user: 'u', schema: { type: 'object' }, who: 'ZEN' }); } catch (e) { err = e; }
  assert.match(err.message, /AI 응답을 읽지 못했습니다/); assert.ok(err.usd > 0); assert.equal(costs.length, 1);
  assert.match(read('app/js/talk.js'), /if \(Number\.isFinite\(e\?\.usd\) && e\.usd > 0\) \{ st\.n = \(st\.n \|\| 0\) \+ 1; st\.krw = /);
});
test('🔁 변화 없음 비교는 빼기 전 목록 (🔁·🚪·💸로 뺀 코인 때문에 같은 회의가 15분마다 다시 열리지 않게)', () => {
  const pk = (m, px) => ({ market: m, ticker: { price: px }, f: { atrPct: 1 } });
  const all = [pk('KRW-A', 100), pk('KRW-B', 200), pk('KRW-C', 300), pk('KRW-D', 400)], t0 = Date.now();
  const prevOld = { at: t0, decision: 'HOLD', picks: meetPicks(all.slice(1)) }; // 예전: A 를 🔁 로 뺀 뒤 목록
  const prevNew = { at: t0, decision: 'HOLD', picks: meetPicks(all) };
  assert.equal(unchanged(prevOld, { picks: all }, 15, t0 + 15 * 60e3), false, '예전: 늘 바뀜 → 같은 회의');
  assert.equal(unchanged(prevNew, { picks: all }, 15, t0 + 15 * 60e3), true);
  const E = read('app/js/engine.js'), i1 = E.indexOf('const met = meetPicks(snap.picks);'), i2 = E.indexOf('const same = !manual && !this.surging && unchanged(lm, snap');
  assert.ok(i1 > 0 && i1 < i2, '비교 바로 앞에서 남김');
  assert.ok(E.indexOf('recentlyNo(rec, p)') > i2, '🔁 빼기는 그 뒤');
});

// ── 버전 · README ────────────────────────────────────────────────────────
test('📄 서비스 워커 pt-v198 · README v178 버그 고침', () => {
  assert.match(read('app/sw.js'), /pt-v(19[89]|2[0-9][0-9])/);
  const md = read('app/README.md');
  assert.match(md, /## 🔧 v178 버그 고침/);
  assert.match(md, /회색 구간[^\n]*보통 통과 매수의 절반/);
});

// ── 🔀 합치기: A(증명 줄 = AI 본 점수판만) · B(묶어 쓰기 · 저장 우선순위) 가 같은 줄을 봄 ──
test('🔀 저장이 꽉 차면 ai0 줄부터 줄이고 · 묶어 쓴 줄도 증명에선 ai0 빠짐', () => {
  const rows = [];
  for (let i = 0; i < 300; i++) rows.push({ src: 'TEAM', ai0: 1, at: i });
  for (let i = 0; i < 300; i++) rows.push({ src: 'TEAM', at: 1000 + i });
  const kept = S.predShrink(rows, 450);
  assert.equal(kept.length, 450);
  assert.equal(kept.filter(S.isEvidenceTeam).length, 300, 'AI 본 점수판 줄은 하나도 안 잘림');
  assert.equal(kept.filter(r => r.ai0).length, 150);
  mem.clear();
  J.predBatch(() => { for (const r of [{ src: 'TEAM', ai0: 1 }, { src: 'TEAM' }, { src: 'TARO' }]) J.recordPrediction({ at: 1, market: 'KRW-X', price: 1, verdict: 'HOLD', horizonH: 1, ...r }); });
  const all = S.shared(() => J.preds());
  assert.equal(all.length, 3, '캐시·묶음은 줄을 그대로 돌려줌');
  assert.equal(all.filter(S.isEvidenceTeam).length, 1, '증명은 도우미가 ai0 를 거름');
});
