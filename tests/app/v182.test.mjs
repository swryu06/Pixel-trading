// 🤝 v182 합의 가점: 분석 직원 5/6↑ 산다 · 합의 기대 + · 배운 합의 → 기준 바로 아래 후보 합계 +0.3 (그림자 → 엄격한 증명 뒤)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const N = await import('../../app/js/cnbonus.js');
const F = await import('../../app/js/famcrit.js');
const L = await import('../../app/js/levers.js');
const B = await import('../../app/js/backup.js');
const U = await import('../../app/js/settingsui.js');
const SB = await import('../../app/js/scorebar.js');
const { runResearch } = await import('../../app/js/agents.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const gauss = r => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
const dN = k => new Date(Date.parse('2026-11-01T00:00:00Z') + k * 86400e3).toISOString().slice(0, 10);
const strong = { cn: 0.2, cnK: 5 };

// ── 판정 ─────────────────────────────────────────────────────────────────
test('🤝 그림자: 합계 < 기준 ≤ 합계 + 0.3 · 5/6↑ 산다 · 합의 기대 > 0 · 배운 합의만 cbn (합계 그대로)', () => {
  assert.equal(N.CNB.bonus, 0.3); assert.equal(N.CNB.k, 5);
  const board = [
    { market: 'A', total: 1.97, ...strong },             // ✓ 1.97 < 2 ≤ 2.27
    { market: 'B', total: 1.7, ...strong },              // ✓ 경계 (1.7 + 0.3 = 2)
    { market: 'C', total: 1.69, ...strong },             // ✗ 0.3 으로 못 닿음
    { market: 'D', total: 2.1, ...strong },              // ✗ 이미 넘음
    { market: 'E', total: 1.9, cn: 0.2, cnK: 4 },        // ✗ 4/6
    { market: 'F', total: 1.9, cn: 0, cnK: 6 },          // ✗ 기대 0
    { market: 'G', total: 1.9, cn: -0.1, cnK: 6 },       // ✗ 기대 −
    { market: 'H', total: 1.9, ...strong, cnRaw: 1 },    // ✗ 임시 합의 (배운 무게 없음)
    { market: 'I', total: 1.9 },                         // ✗ 합의 없음
    { market: 'J', total: 1.9, ...strong, ai0: 1 },      // ✗ AI 직원 밖
  ];
  const got = N.cnbApply(board, 2, { mode: 'shadow', live: false });
  assert.deepEqual(got, []);
  assert.deepEqual(board.filter(b => b.cbn).map(b => b.market), ['A', 'B']);
  assert.ok(board.every(b => !b.cbA && b.cbT == null), '그림자: 합계 안 바뀜');
  assert.equal(board[0].total, 1.97);
  // 순수 판정
  assert.equal(N.cnbWould(1.97, 2, { ev: 0.1, k: 5 }), true);
  assert.equal(N.cnbWould(1.97, 2, { ev: 0.1, k: 5, raw: true }), false, '임시 값(raw)이면 안 씀');
  assert.equal(N.cnbWould(1.97, 2, { ev: 0.1, k: 5 }, true), false, '🛑 브레이크');
});
test('🤝 🛑 브레이크가 걸린 날 · ⚙ 끔 · 연결 없음 → 아무 표시도 없음', () => {
  const mk = () => [{ market: 'A', total: 1.97, ...strong }];
  let b = mk(); N.cnbApply(b, 2, { mode: 'auto', live: true }, { brake: true }); assert.ok(!b[0].cbn && b[0].total === 1.97);
  b = mk(); N.cnbApply(b, 2, { mode: 'off', live: false }); assert.ok(!b[0].cbn);
  b = mk(); N.cnbApply(b, 2, null); assert.ok(!b[0].cbn);
});
test('🤝 실전(live): 합계 +0.3 · cbT 원래 합계 · cbA · 다른 길로 들어온 후보(skip)엔 표시만', () => {
  const b = [{ market: 'A', total: 1.97, ...strong }, { market: 'B', total: 1.8, ...strong, evA: 'in' }];
  const got = N.cnbApply(b, 2, { mode: 'auto', live: true }, { skip: x => x.evA === 'in' });
  assert.deepEqual(got.map(x => x.market), ['A']);
  assert.equal(b[0].total, 2.27); assert.equal(b[0].cbT, 1.97); assert.equal(b[0].cbA, 1); assert.equal(b[0].cbn, 1);
  assert.equal(b[1].total, 1.8); assert.ok(!b[1].cbn, '다른 길로 들어온 후보: 그림자 근거(cbn)에도 안 셈'); assert.ok(!b[1].cbA);
  // 그림자에서도 skip 을 봄 (열린 회색 구간이 산 후보 등은 가점 근거가 아님)
  const sh = [{ market: 'A', total: 1.8, ...strong }]; N.cnbApply(sh, 2, { mode: 'shadow', live: false }, { skip: () => true }); assert.ok(!sh[0].cbn);
  // skip 이 터지면 안 씀 (예전 그대로)
  const c = [{ market: 'A', total: 1.97, ...strong }]; N.cnbApply(c, 2, { mode: 'auto', live: true }, { skip: () => { throw new Error('x'); } }); assert.equal(c[0].total, 1.97);
  // 📏 계산 보기
  assert.deepEqual(N.cnbCalc({ board: [{ market: 'A', cbn: 1 }] }, 'A'), ['🤝 합의 가점 +0.3 (그림자)']);
  assert.deepEqual(N.cnbCalc({ board: b }, 'A'), ['🤝 합의 가점 +0.3 (원래 1.97점 → 기준 넘음)']);
  assert.deepEqual(N.cnbCalc({ board: [{ market: 'A' }] }, 'A'), []);
});

// ── 하루 요약 · 묶음 ──────────────────────────────────────────────────────
test('🤝 하루 요약: cbn 줄(가점) · 지금 기준 통과 줄 · 같은 코인 60분 안은 한 번 · ai0 · 채점 중 날은 기다림', () => {
  const T0 = Date.parse('2026-11-01T00:00:00+09:00'), at = (d, h, m = 0) => new Date(T0 + d * 86400e3 + h * 3600e3 + m * 60e3).toISOString();
  const row = (o) => ({ src: 'TEAM', need: 2, needBase: 2, ...o });
  const list = [
    row({ at: at(0, 3), market: 'KRW-X', total: 1, xr: 0 }), // 첫 날 (건너뜀)
    row({ at: at(1, 10), market: 'KRW-A', total: 1.9, cbn: 1, xr: 0.4 }),
    row({ at: at(1, 10, 30), market: 'KRW-A', total: 1.95, cbn: 1, xr: -1 }), // 60분 안 → 안 셈
    row({ at: at(1, 12), market: 'KRW-B', total: 2.3, cbn: 1, cbA: 1, cbT: 2.0, xr: -0.2 }), // 실전 가점 (기록 합계는 가점 뒤)
    row({ at: at(1, 13), market: 'KRW-C', total: 2.5, xr: 0.3 }),
    row({ at: at(1, 14), market: 'KRW-D', total: 2.5, xr: -0.1 }),
    row({ at: at(1, 15), market: 'KRW-E', total: 1.9, cbn: 1, xr: 0.5, ai0: 1 }), // AI 밖 → 근거 아님
    row({ at: at(2, 9), market: 'KRW-A', total: 1.9, cbn: 1, xr: null }), // 채점 중
  ];
  const now = Date.parse('2026-11-04T01:00:00+09:00');
  const R = N.rollCnb(list, [], null, now);
  assert.deepEqual(R.added, ['2026-11-02']); assert.equal(R.stop, '2026-11-03');
  const r = R.days[0].r;
  assert.deepEqual(r.a, [2, 0.2, 0.2, 1]); // 0.4 · −0.2
  assert.deepEqual(r.b, [2, 0.2, 0.1, 1]); // 0.3 · −0.1 (가점 줄 B 는 통과 줄에 안 들어감)
  // 다시 굴려도 같은 날을 두 번 안 씀
  const R2 = N.rollCnb(list, R.days, R.last, now); assert.deepEqual(R2.added, []); assert.equal(R2.days.length, 1);
});

// ── 증명 ─────────────────────────────────────────────────────────────────
// 하루: 가점 묶음 k 개 (평균 mu · 흩어짐 sd) · 지금 기준 통과 묶음 4개 (승률 50%)
function worldRecs(days, mu, seed, k = 3, sd = 0.8) {
  const r = rng(seed), out = [];
  for (let d = 0; d < days; d++) {
    const ys = Array.from({ length: k }, () => mu + sd * gauss(r));
    out.push({ d: dN(d), r: { a: [k, ys.reduce((s, y) => s + y, 0), ys.reduce((s, y) => s + y * y, 0), ys.filter(y => y > 0).length], b: [4, 0, 1, 2] } });
  }
  return out;
}
const replay = (recs, mode = 'auto') => { let s = {}, first = null; for (let i = 1; i <= recs.length; i++) { const x = N.cnbStep(s, recs.slice(0, i), Date.parse(recs[i - 1].d + 'T20:00:00Z'), mode); s = x.s; if (x.change?.kind === 'open' && first == null) first = i; } return { s, first }; };

test('🤝 증명 우연(차이 없는 세계): 40번 × 40일 → 거의 안 켜짐 · 힘(+0.4%/묶음): 대부분 켜짐', () => {
  F.setFamK(null);
  let open0 = 0; for (let i = 0; i < 40; i++) if (replay(worldRecs(40, 0, 100 + i)).first != null) open0++;
  let open1 = 0; for (let i = 0; i < 40; i++) if (replay(worldRecs(40, 0.4, 500 + i)).first != null) open1++;
  console.log(`  차이 없음: ${open0}/40 켜짐 · 진짜 +0.4%: ${open1}/40 켜짐`);
  assert.ok(open0 <= 2, `우연 ${open0}`);
  assert.ok(open1 >= 28, `힘 ${open1}`);
  // 날짜 8일 · 묶음 20개 전엔 아무리 좋아도 안 켜짐
  const early = replay(worldRecs(7, 1, 7)); assert.equal(early.first, null); assert.equal(early.s.open, false);
});
test('🤝 증명 조건: 가점 줄 승률 < 지금 기준 통과 줄 승률이면 안 켬 · 2번 연속 (새 날짜)', () => {
  const recs = worldRecs(20, 0.6, 3).map(x => ({ ...x, r: { ...x.r, b: [4, 0, 1, 4] } })); // 통과 줄 승률 100%
  const P = N.cnbProof(recs); assert.equal(P.winOk, false); assert.equal(P.ok, false);
  const good = worldRecs(20, 0.6, 3), P2 = N.cnbProof(good); assert.equal(P2.ok, true, JSON.stringify(P2));
  let s = {}; let x = N.cnbStep(s, good, Date.parse('2026-11-21T00:00:00Z')); assert.equal(x.s.up, 1); assert.equal(x.change, null);
  x = N.cnbStep(x.s, good, Date.parse('2026-11-21T01:00:00Z')); assert.equal(x.s.up, 1, '같은 날짜로 다시 보면 안 셈');
  x = N.cnbStep(x.s, [...good, ...worldRecs(21, 0.6, 3).slice(20)], Date.parse('2026-11-22T00:00:00Z')); assert.equal(x.change?.kind, 'open'); assert.equal(x.s.open, true);
});
test('🤝 📋 열린 동안은 연 때 K (다른 장치가 바뀌어 K 가 커져도 자기 근거로만)', () => {
  const good = worldRecs(25, 0.6, 3);
  F.setFamK(2);
  const r = replay(good); assert.equal(r.s.open, true); assert.equal(r.s.k, 2);
  F.setFamK(16);
  const x = N.cnbStep(r.s, [...good, ...worldRecs(26, 0.6, 3).slice(25)], Date.parse('2026-11-27T00:00:00Z'));
  assert.equal(x.s.look.crit, +N.cnbCrit(x.s.look.B, 2).toFixed(2));
  assert.equal(N.cnbCrit(x.s.look.B, 2), F.riskCrit(x.s.look.B, SB.barCrit, 1, 2));
  assert.ok(F.riskCrit(x.s.look.B, SB.barCrit, 1, 16) > N.cnbCrit(x.s.look.B, 2), 'K 16 이면 더 엄격');
  F.setFamK(null);
});
test('🤝 시험 기간: 처음 5일 크기 ×0.5 (찔끔 바닥도) → 평균 + 면 보통 · ⚙ 그림자·끔이면 1', () => {
  F.setFamK(17); // 🐘 v187: 이 모의 기록(worldRecs)은 장치 17개 기준 경계값으로 만든 것 (18개면 기준이 조금 엄격해 넘지 못함)
  try {
  mem.clear();
  const s = { open: true, full: false, mode: 'auto', from: dN(10) };
  assert.equal(N.cnbSizeOf(s), 0.5); assert.equal(N.cnbSizeOf({ ...s, full: true }), 1); assert.equal(N.cnbSizeOf({}), 1);
  S.save(N.STATE_KEY, { g: s });
  assert.equal(N.methods.cnbSizeX.call({ cfg: { cnBonus: 'auto' } }), 0.5);
  assert.equal(N.methods.cnbSizeX.call({ cfg: { cnBonus: 'shadow' } }), 1);
  assert.equal(N.methods.cnbSizeX.call({ cfg: { cnBonus: 'off' } }), 1);
  assert.deepEqual(N.methods.cnbFor.call({ cfg: {} })(), { mode: 'auto', live: true, size: 0.5 });
  assert.equal(N.methods.cnbFor.call({ cfg: { cnBonus: 'off' } })(), null);
  assert.deepEqual(N.methods.cnbFor.call({ cfg: { cnBonus: 'shadow' } })(), { mode: 'shadow', live: false, size: 1 });
  S.save(N.STATE_KEY, { g: { ...s, mode: 'shadow' } }); // 그림자에서 열림 → 자동으로 바꿔도 틱이 맞추기 전엔 안 씀
  assert.equal(N.methods.cnbFor.call({ cfg: {} })().live, false);
  // 엔진: 가점 후보 시험 기간 크기 · 찔끔 바닥 · ✖ ×1.5 · 대기 작전 없음
  const eng = read('app/js/engine.js');
  assert.match(eng, /if \(res\.cbIn && !res\.evIn && !res\.gray && !res\.lr && evX === 1\) \{ const cx = this\.cnbSizeX\?\.\(\) \?\? 1; if \(cx < 1\) \{ evX = cx;/);
  assert.match(eng, /evX < 1 \? \{ floorMult: evX \}/);
  assert.match(eng, /\(mult \/ scoreCut\) < 1 - 1e-9 \|\| !!res\.cbIn \|\| !!\(res\.gray/);
  assert.match(eng, /if \(res\.cbIn\) o = \{ \.\.\.o, noWait: true \};/);
  assert.match(eng, /if \(sb && !res\.cbIn && Number\.isFinite\(sb\.cnD\)/);
  // 5일 뒤: 평균 + → full · − → 닫음 (cut)
  const good = worldRecs(25, 0.6, 3), r = replay(good); assert.equal(r.s.open, true);
  const after = (mu, seed) => [...good, ...worldRecs(31, mu, seed).slice(25)];
  const up = replay(after(0.6, 3)); assert.equal(up.s.full, true, '켠 뒤 평균 + → 보통 크기');
  const st = { ...r.s }; const dn = N.cnbStep(st, after(-1.5, 9), Date.parse('2026-12-02T00:00:00Z'));
  assert.equal(dn.change?.kind, 'close'); assert.equal(dn.s.open, false); assert.equal(dn.s.cut, dN(30));
  } finally { F.setFamK(null); }
});
test('🤝 🔧 시험 기간: 가점 줄이 없는 날(조용한 날·🛑 브레이크 날)은 안 셈 → 증거 없이 닫지 않음', () => {
  const all = worldRecs(25, 0.6, 3), r0 = replay(all), good = all.slice(0, r0.first), r = replay(good); assert.equal(r.s.open, true); assert.equal(r.s.full, false);
  let recs = good, s = r.s;
  for (let k = good.length; k < good.length + 7; k++) { recs = [...recs, { d: dN(k), r: { a: [0, 0, 0, 0], b: [4, 0, 1, 2] } }]; const x = N.cnbStep(s, recs, Date.parse(dN(k) + 'T20:00:00Z')); s = x.s; assert.equal(x.change, null, `${dN(k)} ${JSON.stringify(x.change)}`); }
  assert.equal(s.open, true); assert.equal(s.full, false); assert.equal(s.look.aB, 0); assert.equal(s.cut, undefined);
});
test('🤝 🔧 ⚙ 끔 → 열림·증명은 지우지만 cut 은 남김 (실패한 옛 날짜로 다시 증명 안 함)', () => {
  mem.clear();
  S.save(N.STATE_KEY, { g: { open: false, up: 1, cut: '2026-11-20' } });
  N.cnbTick({ cnBonus: 'off' }, Date.now(), { list: [] });
  assert.deepEqual(N.cnbState().g, { cut: '2026-11-20' });
});
test('🤝 닫힌 뒤엔 닫은 날 뒤 날짜로만 다시 증명 (옛 날짜로 바로 다시 안 켜짐)', () => {
  F.setFamK(17); // 🐘 v187: 이 모의 기록(worldRecs)은 장치 17개 기준 경계값으로 만든 것 (18개면 기준이 조금 엄격해 넘지 못함)
  try {
  const good = worldRecs(25, 0.6, 3), r = replay(good);
  const bad = [...good, ...worldRecs(31, -1.5, 9).slice(25)];
  const c = N.cnbStep(r.s, bad, Date.parse('2026-12-02T00:00:00Z')); assert.equal(c.s.open, false);
  const cut = c.s.cut; let s = c.s;
  // 그 뒤 좋은 날 3일: 옛 날짜는 안 셈 → 날짜 모자람 → 안 켜짐
  let recs = bad; for (let k = 31; k < 34; k++) { recs = [...recs, ...worldRecs(k + 1, 0.6, 77).slice(k)]; const x = N.cnbStep(s, recs, Date.parse(dN(k) + 'T20:00:00Z')); s = x.s; assert.notEqual(x.change?.kind, 'open'); }
  assert.ok(s.look.D <= 3, `cut ${cut} 뒤 날짜만 (${s.look.D})`);
  // 시험 기간 함수 (probFail) 는 famcrit 그대로
  assert.equal(F.probFail(6, -0.1), true);
  } finally { F.setFamK(null); }
});
test('🤝 틱: ⚙ 끔 → 열림 지움 · 하루 한 번 날짜 닫기 (같은 날 다시 안 읽음)', () => {
  mem.clear();
  S.save(N.STATE_KEY, { g: { open: true, up: 1 } });
  assert.equal(N.cnbTick({ cnBonus: 'off' }, Date.now(), { list: [] }), null);
  assert.deepEqual(N.cnbState().g, {});
  const T0 = Date.parse('2026-11-01T00:00:00+09:00'), list = [];
  for (let d = 0; d < 5; d++) list.push({ src: 'TEAM', at: new Date(T0 + d * 86400e3 + 5 * 3600e3).toISOString(), market: 'KRW-A', total: 1.9, need: 2, cbn: 1, xr: 0.2 });
  const now = Date.parse('2026-11-06T12:00:00+09:00');
  const r = N.cnbTick({}, now, { list }); assert.ok(r.added.length >= 3, JSON.stringify(r));
  assert.equal(N.cnbDaily().length, r.added.length);
  assert.equal(N.cnbState().chk, '2026-11-06');
  assert.deepEqual(N.cnbTick({}, now + 3600e3, { list }).added, [], '같은 날 다시 안 읽음');
});

// ── 📋 · ⚙ · 💾 ──────────────────────────────────────────────────────────
test('🤝 📋 장치 줄 (도현 · 더 삼 · 📋 · 칸 1) · FAM.all 16 · ⚙ FIELDS 증명 묶음 · 💾 LEVER_KEYS · 큰 저장소 하루 요약', () => {
  mem.clear();
  assert.equal(F.FAM.all, 25); assert.ok(L.FAM_KEYS.includes('cnBonus')); assert.equal(L.FAM_KEYS.length, F.FAM.all);
  const row = c => L.leverRows(c).find(r => r.key === 'cnBonus');
  assert.equal(row({}).who, 'ZEN'); assert.equal(row({}).whoKo, '다인', '🔧 v192 도현 빼기(기본 켬)면 다인'); assert.equal(row({ zenOff: false }).whoKo, '다인', '📝 v229 도현 빼기 늘 켬'); assert.equal(row({}).kind, 'buy-more'); assert.equal(row({}).fam, true); assert.equal(row({}).m, 1);
  assert.equal(row({}).state, 'wait'); assert.equal(row({ cnBonus: 'shadow' }).state, 'shadow'); assert.equal(row({ cnBonus: 'off' }).state, 'off');
  assert.equal(L.famCount(L.leverRows({ cnBonus: 'off' })).act, 24);
  S.save(N.STATE_KEY, { g: { open: true, mode: 'auto', at: 5, look: { day: '2026-12-20', B: 9, n: 25, m: 0.3, t: 5, crit: 4.5 } } });
  assert.equal(row({}).state, 'open');
  S.save(N.STATE_KEY, { g: { open: false, cut: '2026-12-10' } }); assert.equal(row({}).state, 'closed');
  assert.deepEqual(U.FIELDS.cnBonus?.[0], 'proof');
  assert.match(read('app/index.html'), /<select name="cnBonus"><option value="auto">/);
  assert.equal(S.DEFAULT_SETTINGS.cnBonus, 'auto');
  for (const k of [N.DAILY_KEY, N.STATE_KEY]) assert.ok(B.LEVER_KEYS.includes(k), k);
  assert.ok(S.IDB_KEYS.includes(N.DAILY_KEY)); assert.ok(!S.IDB_KEYS.includes(N.STATE_KEY), '작은 상태는 폰 저장소');
  const main = read('app/js/main.js');
  assert.match(main, /\.\.\.cnbCalc\(r, b\.market\)\.map\(esc\)/);
  assert.match(main, /c\.cnBonus = CNB_MODES\.includes\(v\) \? v : 'auto'/);
});

// ── 회의 연결 ─────────────────────────────────────────────────────────────
const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null });
const PICKS = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000)];
function fakeLLM(script, picks) {
  const calls = [];
  return { calls, async ask(q) {
    const { who } = q; calls.push(who);
    const items = picks.map((p, i) => ({ market: p.market, score: [2, 1][i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
    let j;
    if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
    else if (who === 'BULL' || who === 'BEAR') return { text: `${who} 의견`, json: null };
    else j = script[who].shift();
    return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
  } };
}
const ZEN = v => ({ verdict: v, conviction: 60, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: [] });
const PLAN = { stop_price: 980, target_price: 1030, size_pct: 50, rationale: '', summary: '계획' };
const BUY = { decision: 'BUY', confidence: 80, summary: '산다' };
// 에이 = 민재 2점 × 0.45 = 0.9 · 비비 = 0.45 · 위험 선호 기준 1 → 에이만 0.9 < 1 ≤ 1.2
const W = { ...Object.fromEntries(['DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'].map(a => [a, { n: 20, w: 0 }])), TARO: { n: 20, w: 0.45 } };
const ctx = (extra = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, wFloor: 'off', devil: 'off', scoreCenter: 'off' /* ⚖🗣 v228.x 끔 = 예전 합계·예전 결재 · ⚖ v228.x 영점 끔 */, barLow: 'off', wgtKeep: 'off', stfPlan: 'off', codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 2 }, snap: { picks: PICKS, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-20', weights: W, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, consensus: board => new Map(board.map(b => [b.market, { k: 5, n: 6, ev: 0.2, d: 0.1, raw: false }])), ...extra,
});
const io = () => { const said = []; return { said, busy() {}, say: (a, t) => said.push([a, t]), note() {}, recall: () => [] }; };

test('🤝 회의: ⚙ 자동 + 증명됨 → 에이 0.9 + 0.3 = 1.2 ≥ 기준 1 → 보통 회의로 삼 · r.cbIn · 대기 작전 없음', async () => {
  mem.clear();
  const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS), o = io();
  const r = await runResearch(llm, ctx({ cnBonus: () => ({ mode: 'auto', live: true, size: 0.5 }) }), o);
  assert.equal(r.need, 1);
  assert.equal(r.decision, 'BUY'); assert.equal(r.market, 'KRW-AAA'); assert.equal(r.cbIn, 1); assert.equal(r.wait, null);
  const a = r.board.find(b => b.market === 'KRW-AAA');
  assert.equal(a.total, 1.2); assert.equal(a.cbT, 0.9); assert.equal(a.cbA, 1); assert.equal(a.cbn, 1);
  assert.ok(!r.board.find(b => b.market === 'KRW-BBB').cbn);
  assert.ok(llm.calls.includes('ZEN') && llm.calls.includes('ACE'), '토론·도현·승우 그대로');
  assert.ok(o.said.some(([w, t]) => w === 'ZEN' && /🤝 에이 0\.9점 \+ 합의 가점 0\.3 = 1\.2점 .*5\/6 산다.*크기 ×0\.5/.test(t)));
  assert.match(r.notes['KRW-AAA'], /^🤝 합의 가점 \+0\.3 · /);
  assert.ok(!r.evIn && !r.gray && !r.lr, '다른 길 표시 없음');
});
test('🤝 회의: 그림자 · 끔 · 연결 함수가 터짐 · 🛑 브레이크 → 예전 그대로 (토론 없이 관망)', async () => {
  mem.clear();
  const llm = fakeLLM({}, PICKS), r = await runResearch(llm, ctx({ cnBonus: () => ({ mode: 'shadow', live: false, size: 1 }) }), io());
  assert.equal(r.reason, 'weak'); assert.ok(!llm.calls.includes('ZEN'));
  const a = r.board.find(b => b.market === 'KRW-AAA'); assert.equal(a.total, 0.9); assert.equal(a.cbn, 1); assert.ok(!a.cbA);
  mem.clear();
  const r2 = await runResearch(fakeLLM({}, PICKS), ctx({ cnBonus: () => null }), io());
  assert.equal(r2.reason, 'weak'); assert.ok(r2.board.every(b => !b.cbn));
  mem.clear();
  const r3 = await runResearch(fakeLLM({}, PICKS), ctx({ cnBonus: () => { throw new Error('x'); } }), io());
  assert.equal(r3.reason, 'weak'); assert.ok(r3.board.every(b => !b.cbn));
  mem.clear();
  const r4 = await runResearch(fakeLLM({}, PICKS), ctx({ cnBonus: () => ({ mode: 'auto', live: true, size: 1 }), bar: { risk_on: { add: 0.2, why: '손해' } } }), io());
  assert.equal(r4.need, 1.2); assert.equal(r4.reason, 'weak'); assert.ok(r4.board.every(b => !b.cbn), '🛑 브레이크: 가점 없음 (기록도 없음)');
  // 🔧 🏆 토너먼트가 열렸는데 안 고른 후보 → 가점 없음 (넘었으면 토너먼트가 보류했을 후보 · 근거 cbn 도 없음)
  mem.clear();
  const pickGate = () => ({ map: new Map([['KRW-AAA', { pick: 0, act: null }], ['KRW-BBB', { pick: 0, act: null }]]), w: 'cons', ko: '합의 투표', open: true, mode: 'auto', size: 1 });
  const r6 = await runResearch(fakeLLM({}, PICKS), ctx({ cnBonus: () => ({ mode: 'auto', live: true, size: 1 }), pickGate }), io());
  assert.equal(r6.reason, 'weak'); const a6 = r6.board.find(b => b.market === 'KRW-AAA'); assert.equal(a6.total, 0.9); assert.ok(!a6.cbn && !a6.cbA);
  // 임시 합의 (raw) → 실전이어도 가점 없음
  mem.clear();
  const r5 = await runResearch(fakeLLM({}, PICKS), ctx({ cnBonus: () => ({ mode: 'auto', live: true, size: 1 }), consensus: board => new Map(board.map(b => [b.market, { k: 6, n: 6, ev: 0.5, d: 0, raw: true }])) }), io());
  assert.equal(r5.reason, 'weak'); assert.ok(r5.board.every(b => !b.cbn));
});
test('🤝 엔진 연결 (소스): ctx.cnBonus · 10분 틱 · 점수판 줄 cbn·cbA·cbT · SW · README', () => {
  const eng = read('app/js/engine.js');
  assert.match(eng, /cnBonus: this\.cnbFor\?\.\(\) \|\| null/);
  assert.match(eng, /this\.cnbTick\?\.\(\)/);
  assert.match(eng, /\.\.\.\(b\.cbn \? \{ cbn: 1, \.\.\.\(b\.cbA \? \{ cbA: 1, cbT: b\.cbT, tB: b\.total \} : \{\}\) \} : \{\}\)/);
  // 🔧 점수판 줄 total·판정·gz·fb 는 원래 합계 (가점 켜짐과 무관하게 다른 장치 근거 같게)
  assert.match(eng, /const tt = cfBase\(b\); recTeam\(\{ at, market: b\.market, name: b\.name, price: b\.price, verdict: tt >= need && !b\.ai0 \? 'BUY' : tt <= -needBase \? 'AVOID' : 'HOLD', conf: null, total: tt, need, needBase, \.\.\.\(b\.market === topM \? \{ fb: fbOf\(tt\) \} : \{\}\)/);
  assert.match(eng, /SB\.inGray\(tt, need\) \? \{ gz: 1 \}/);
  assert.match(eng, /Object\.assign\(Engine\.prototype, cnbMethods\)/);
  const sw = read('app/sw.js'); assert.match(sw, /^const V = 'pt-v228.194';$/m); assert.ok(sw.includes("'js/cnbonus.js'"));
  const md = read('app/README.md'); assert.match(md, /## 🤝 v182 합의 가점/); assert.match(md, /그림자/); assert.match(md, /10일/);
});
