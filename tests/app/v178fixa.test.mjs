// 🔧 v178 검사 결과 반영 (A)
//  ① 폰에 못 쓰고 메모리에만 있는 예측이, 다른 기록이 꽉 찰 때 폰의 옛 예측으로 되돌아가지 않음
//  ② 비슷한 장면: 애널리스트 줄은 그 직원 점수가 있는 장면만 이웃으로 (ai0 줄이 자리만 차지하지 않게)
//  ③ 📏 하루 요약 · 🎲 시완 ① 요약: v175~v177 에 ai0 가 섞여 닫힌 날을 한 번 다시 요약
//  ④ 백업 불러오기: 예측은 AI 밖 줄 → 직원 줄 순으로 줄임 · 자리 내느라 비운 기록을 못 쓰면 '그대로'라고 안 함
import test from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const SB = await import('../../app/js/scorebar.js');
const U = await import('../../app/js/simup.js');
const SC = await import('../../app/js/scenes.js');
const B = await import('../../app/js/backup.js');

test('① 메모리에만 있는 최신 예측은 다른 기록 저장이 꽉 차도 폰의 옛 값으로 바뀌지 않음', async () => {
  const data = new Map(); let cap = Infinity;
  const used = () => [...data].reduce((s, [k, v]) => s + k.length + v.length, 0);
  const saved = globalThis.localStorage;
  globalThis.localStorage = { get length() { return data.size; }, key: i => [...data.keys()][i] ?? null, getItem: k => (data.has(k) ? data.get(k) : null), removeItem: k => data.delete(k),
    setItem: (k, v) => { const b = data.get(k); data.set(k, String(v)); if (used() > cap) { if (b == null) data.delete(k); else data.set(k, b); throw Object.assign(new Error('q'), { name: 'QuotaExceededError' }); } } };
  try {
    const S2 = await import('../../app/js/store.js?v178fixa');
    S2.save('preds', Array.from({ length: 1000 }, (_, i) => ({ src: 'TEAM', i })));
    cap = used() + 200;
    assert.equal(S2.save('preds', Array.from({ length: 1200 }, (_, i) => ({ src: 'TEAM', i, pad: 'x'.repeat(40) }))), null, '폰엔 못 씀');
    assert.deepEqual(S2.memOnlyKeys(), ['preds']);
    assert.equal(S2.load('preds', []).at(-1).i, 1199, '메모리엔 최신');
    S2.save('newsLog', Array.from({ length: 300 }, (_, i) => ({ i, t: 'n'.repeat(20) }))); // 다른 기록이 꽉 참
    const p = S2.load('preds', []);
    assert.equal(p.at(-1).i, 1199, '최신 예측이 남음 (예전엔 폰의 옛 값 i=999 로 되돌아감)');
    assert.ok(p.at(-1).pad, '최신 줄 그대로');
    assert.deepEqual(S2.memOnlyKeys().includes('preds'), true, '알림도 사실대로 (아직 폰엔 못 씀)');
  } finally { globalThis.localStorage = saved; }
});

test('② 비슷한 장면: 애널리스트 줄은 그 직원 점수가 있는 장면만 가까운 자리를 다툼', () => {
  SC._resetScenes();
  const NOW = { r15: 1.2, pos: 85, valX: 2.1 };
  let seq = 0; const at = () => new Date(Date.UTC(2026, 11, 1) + (seq++) * 60e3).toISOString();
  const list = [];
  // AI 직원이 안 본 줄(ai0): 지금과 똑같은 장면 · NOVA 점수 없음
  for (let i = 0; i < 18; i++) list.push({ src: 'TEAM', ai0: 1, at: at(), market: `KRW-Z${i}`, total: 1, need: 1, parts: { TAPE: 1 }, rk: { ...NOW }, xr: 0 });
  // NOVA 가 +2 준 장면 10번 (조금 떨어짐 · 그래도 비슷함)
  for (let i = 0; i < 10; i++) list.push({ src: 'TEAM', at: at(), market: `KRW-N${i}`, total: 1, need: 1, parts: { TAPE: 1, NOVA: 2 }, rk: { r15: 1.25 + (i % 3) * 0.05, pos: 84 - (i % 4), valX: 2.2 + (i % 2) * 0.1 }, xr: -0.3 });
  const idx = SC.sceneIndex(list);
  const l = SC.analystLine('NOVA', '에이', NOW, idx);
  assert.match(l, /비슷한 장면 10번 — 당신이 \+1점 이상 준 10번 평균 -0\.30%/, `예전엔 ai0 18줄이 K=20 자리를 차지해 줄이 안 나왔음: ${l}`);
  // 판정 직원 줄은 그대로 · only 옵션도 함께 씀
  assert.equal(SC.analystLine('NOVA', '에이', NOW, idx, { only: r => !r.market.endsWith('9') && !r.market.endsWith('8') && !r.market.endsWith('7') }), '', '9개 미만 → 안 보여 줌 (only 와 함께)');
});

// 📏 · 🎲: v175~v177 에 ai0 가 섞여 닫힌 날
const at = (d, h, m = 0) => new Date(Date.parse(d + 'T00:00:00Z') - 9 * 3600e3 + h * 3600e3 + m * 60e3).toISOString();
const ms = (d, h) => Date.parse(at(d, h));
const DAYS = ['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'];
const dayRows = d => [
  { src: 'TEAM', at: at(d, 10), market: 'KRW-A', total: 2.3, need: 2, needBase: 2, xr: 0.5, pn: 10, parts: { VIBE: 0 } },
  { src: 'TEAM', at: at(d, 12), market: 'KRW-B', total: 2.2, need: 2, needBase: 2, xr: 0.3, pn: 10, parts: { VIBE: 0 } },
  { src: 'TEAM', ai0: 1, at: at(d, 14), market: 'KRW-C', total: 2.4, need: 2, needBase: 2, xr: -1.5, pn: 10, parts: { TAPE: 1 } },
];
const strip = r => r.map(({ ai0, ...x }) => x); // v175~v177 때처럼 ai0 를 안 빼고 요약한 것

test('③ 📏 하루 요약: 칸 규칙 버전이 바뀌면 예측 기록으로 다시 만들 수 있는 날을 한 번 다시 요약 (ai0 빠진 값) · 다음엔 그대로', () => {
  mem.clear(); SC._resetScenes();
  const list = DAYS.flatMap(dayRows);
  S.save('preds', list);
  const old = [{ d: '2026-12-01', r: { neutral: { m: [1, 1, 1, 1, 1] } } }, ...DAYS.map(d => ({ d, r: SB.summarizeDay(strip(dayRows(d))) }))];
  S.save(SB.DAILY_KEY, old);
  S.save(SB.BAR_KEY, { v: 1, last: '2026-12-13', chk: '2026-12-14' });
  const r = SB.barTick({ ...S.DEFAULT_SETTINGS }, ms('2026-12-14', 9), { oldOn: () => true });
  assert.notEqual(r, null, '예전엔 오늘 이미 확인했다고 바로 끝 (섞인 날 그대로)');
  const days = SB.dailyLoad();
  assert.deepEqual(days.map(x => x.d), ['2026-12-01', ...DAYS]);
  assert.deepEqual(days[0], old[0], '예측 기록보다 오래된 날은 그대로');
  assert.deepEqual(days[1], old[1], '예측 기록의 가장 오래된 날(앞이 잘렸을 수 있음)도 그대로');
  for (const i of [2, 3, 4]) assert.deepEqual(days[i].r, SB.summarizeDay(dayRows(DAYS[i - 1])), `${DAYS[i - 1]} 은 ai0 빼고 다시`);
  assert.notDeepEqual(days[2].r, old[2].r);
  assert.equal(SB.barState().cv, SB.DAILY_CV);
  assert.equal(SB.barTick({ ...S.DEFAULT_SETTINGS }, ms('2026-12-14', 20)), null, '같은 날 두 번째는 바로 끝');
  assert.deepEqual(SB.dailyLoad(), days);
});

test('③ 🎲 시완 ① 하루 요약도 한 번 다시 (ai0 빠진 값)', () => {
  mem.clear();
  const list = DAYS.flatMap(dayRows);
  const old = DAYS.map(d => ({ d, c: U.summarizeLow(strip(dayRows(d))) }));
  assert.notDeepEqual(old[1].c, U.summarizeLow(dayRows(DAYS[1])), '섞이면 값이 다름');
  S.save(U.UP_KEY, { v: 1, lo: { days: old, last: '2026-12-13' } });
  U.simUpTick({ ...S.DEFAULT_SETTINGS }, ms('2026-12-14', 9), { list, items: [] });
  const st = U.upState();
  assert.equal(st.lcv, SB.DAILY_CV);
  assert.deepEqual(st.lo.days.map(x => x.d), DAYS);
  assert.deepEqual(st.lo.days[0], old[0]);
  for (const i of [1, 2, 3]) assert.deepEqual(st.lo.days[i].c, U.summarizeLow(dayRows(DAYS[i])));
  // 다음 틱: 다시 안 지움
  const before = JSON.stringify(st.lo.days);
  U.simUpTick({ ...S.DEFAULT_SETTINGS }, ms('2026-12-14', 10), { list, items: [] });
  assert.equal(JSON.stringify(U.upState().lo.days), before);
});

// 글자 수로 용량을 재는 가짜 폰 저장소
function capLS(init, cap) {
  const data = new Map(Object.entries(init));
  const used = () => [...data].reduce((s, [k, v]) => s + k.length + v.length, 0);
  return { data, used, get length() { return data.size; }, key: i => [...data.keys()][i] ?? null, getItem: k => (data.has(k) ? data.get(k) : null), removeItem: k => data.delete(k),
    setItem(k, v) { const b = data.get(k); data.set(k, String(v)); if (used() > cap) { if (b == null) data.delete(k); else data.set(k, b); throw Object.assign(new Error('quota'), { name: 'QuotaExceededError' }); } } };
}
test('④ 백업 불러오기: 예측을 줄일 때 AI 밖 점수판 줄 → 직원 줄부터 (점수판 근거를 지킴)', () => {
  const rows = [];
  for (let i = 0; i < 3000; i++) rows.push(i % 3 === 0 ? { src: 'TEAM', i } : i % 3 === 1 ? { src: 'TEAM', ai0: 1, i } : { src: 'TAPE', i });
  const preds = JSON.stringify(rows);
  const phone = capLS({}, preds.length * 0.85);
  const r = B.restoreBackup({ app: B.BACKUP_APP, data: { preds, journal: '[]' } }, phone, { quota: preds.length * 0.85 });
  assert.equal(r.ok, true); assert.ok(r.cut.preds);
  const p = JSON.parse(phone.getItem('pt.preds'));
  assert.equal(p.filter(x => x.src === 'TEAM' && !x.ai0).length, 1000, '점수판(AI 본 줄)은 하나도 안 잘림 (예전엔 오래된 것부터 같이 잘림)');
  assert.equal(p.filter(x => x.src === 'TEAM' && !x.ai0)[0].i, 0, '가장 오래된 점수판 줄도 남음');
  assert.ok(p.every((x, j) => !j || x.i > p[j - 1].i), '순서 그대로');
});

test('④ 백업 불러오기: 자리를 내느라 폰 옛 값을 비운 기록을 못 쓰면 "폰에 있던 것 그대로"라고 하지 않음', () => {
  const big = n => JSON.stringify(['z'.repeat(n)]); // 1줄짜리 → 더 못 줄임
  const oldPreds = JSON.stringify([{ src: 'TEAM', i: 0 }]);
  const phone = capLS({ 'pt.preds': oldPreds, 'pt.scene2': JSON.stringify(Array.from({ length: 50 }, (_, i) => ({ i, s: 'y'.repeat(20) }))) }, 3000);
  // 예측(먼저 씀)이 안 들어가 자리를 내려고 아직 안 쓴 장면 기록의 폰 옛 값을 비움 → 장면 기록도 안 들어감
  const r = B.restoreBackup({ app: B.BACKUP_APP, data: { journal: '[]', preds: big(5000), scene2: big(5000) } }, phone, { quota: 1e9 });
  assert.equal(r.ok, true);
  assert.deepEqual(r.failed, ['preds', 'scene2']);
  assert.equal(phone.getItem('pt.preds'), oldPreds, '예측은 폰에 있던 것 그대로');
  assert.equal(phone.getItem('pt.scene2'), null, '장면 기록 폰 옛 값은 자리 내느라 이미 비워짐');
  assert.deepEqual(r.emptied, ['scene2']);
  const msg = B.restoreMsg(r);
  assert.match(msg, /못 불러온 기록: 예측 채점 \(이 기록은 폰에 있던 것 그대로\)/, msg);
  assert.doesNotMatch(msg, /장면 기록[^.]*그대로/, msg);
  assert.match(msg, /장면 기록 \(자리를 내느라 폰에 있던 것도 비워져/);
  // 비우지 않은 기록은 예전 글 그대로
  assert.match(B.restoreMsg({ ok: true, n: 1, failed: ['rules'], cut: {} }), /못 불러온 기록: rules \(이 기록은 폰에 있던 것 그대로\)/);
});
