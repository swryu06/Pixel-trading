// v226.21: 🛡 숫자 고치기는 리스크 팀 세 명이 각자 자기 이름으로 말하고 서진(NEUT)이 최종 계획서 정리 (계산·주문은 그대로 · 말만)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const P = await import('../../app/js/rplan.js');
const S = await import('../../app/js/store.js');
const { rpEditLines } = await import('../../app/js/agents.js');
const { stepOf } = await import('../../app/js/floor.js');
const { riskTeamCode } = await import('../../app/js/codecrew.js');
const cfg = { ...S.DEFAULT_SETTINGS, feePct: 0.04, slippagePct: 0.05 };
const pick = (o = {}) => ({ market: 'KRW-AAA', name: '에이', ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7 }, sf: { m5: { atrPct: 0.4 } }, ...o });
const plan = { stop_price: 993, target_price: 1012 };
const e = (stop, target, size, off, time) => ({ stop, target, size, off, time, why: {} });

test('🗣 고친 사람만 각자 자기 이름으로 한 줄 (고칠 것 없음 포함) → 마지막에 서진이 최종 정리', () => {
  const sh = P.planSheet(pick(), plan, { cfg, cap: 1.2 });
  const rp = P.rpMerge(sh, { AGGR: e(0, 0.3, 0.5, 0, 0), NEUT: e(0, 0, 1, 0, 0), CONS: null });
  const L = rpEditLines(rp);
  assert.deepEqual(L.map(x => x[0]), ['AGGR', 'NEUT'], '의견 없는 민호는 말 안 함 · 서진 정리가 마지막 · 서진은 한 줄만');
  assert.equal(L[0][1], '🛡 숫자 고치기: 목표 +0.3%p · 크기 ×0.5');
  assert.equal(L[1][1], `🛡 고칠 것 없음 → 셋 합친 최종: ${P.sheetLine(rp.f)}`, '서진 고침 + 최종 정리를 한 줄로 (말풍선 덮임 없음 · 🛡 한 번만 · v226.25 고칠 것 없음은 짧게)');
  assert.equal((L[1][1].match(/🛡/g) || []).length, 1, '🛡 두 번 안 씀');
  assert.ok(!L.some(([w]) => w === 'BLITZ'), '성안은 숫자 고치기를 말하지 않음');
  assert.deepEqual(rpEditLines(null), [], '고친 사람이 없으면(rp 없음) 아무 말 없음');
  for (const [w] of L) assert.equal(stepOf(w, 3), 3, '사무실 진행 단계는 리스크 점검 그대로');
  const L2 = rpEditLines(P.rpMerge(sh, { AGGR: e(0, 0.3, 0.5, 0, 0), NEUT: null, CONS: null }));
  assert.deepEqual(L2.map(x => x[0]), ['AGGR', 'NEUT']);
  assert.ok(L2[1][1].startsWith('🛡 최종 계획서 정리: '), '서진 고침이 없으면 정리 줄만');
  for (const x of [L, L2]) assert.equal(new Set(x.map(([w]) => w)).size, x.length, '한 사람이 같은 틱에 두 번 말하지 않음');
});

test('🗣 코드 리스크 팀 세 명 모두 고치면 태오·서진·민호 순서 + 서진 정리 · 계산(rpMerge)은 말과 무관', () => {
  const pk = pick({ book: { spreadPct: 0.3 }, sf: { m5: { atrPct: 0.9 } } });
  const sh = P.planSheet(pk, plan, { cfg, cap: 1.2 });
  const v = riskTeamCode(pk, true, false, { plan, rt: 0.18 });
  const eds = Object.fromEntries(P.WHO.map(([k]) => [k, P.codeEdit(k, v[k], sh, pk)]));
  const rp = P.rpMerge(sh, eds);
  const L = rpEditLines(rp);
  assert.deepEqual(L.map(x => x[0]), ['AGGR', 'CONS', 'NEUT'], '최대 3줄');
  for (const [k] of P.WHO) assert.ok(L.find(([w]) => w === k)[1].replace(/ \([^)]*\)/g, '').startsWith(`🛡 숫자 고치기: ${P.edLine(rp.ed[k])}`), 'v226.25: 이유 괄호를 빼면 숫자는 예전 그대로');
  assert.ok(L[2][1].endsWith(` → 셋 합친 최종: ${P.sheetLine(rp.f)}`));
  assert.ok(L.every(([, t]) => t.length < 160), '짧은 줄');
});

test('🗣 rpEditSay 는 BLITZ 로 숫자 고치기를 말하지 않음 (소스)', () => {
  const ag = fs.readFileSync(new URL('../../app/js/agents.js', import.meta.url), 'utf8');
  const fn = ag.slice(ag.indexOf('function rpEditSay('), ag.indexOf('const rpAceLine'));
  assert.ok(!/io\.say\('BLITZ'/.test(fn));
  assert.match(fn, /rpEditLines\(rp, views, eds\)\.forEach/);
  assert.match(fn, /const rp = rpMerge\(sh, eds\);/, '계산 그대로');
});
