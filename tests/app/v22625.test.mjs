// v226.25: 🛡 숫자 고치기 말에 각자 짧은 이유 (이미 계산된 why → 짧게 · 고친 칸 바로 뒤) · 계산·주문·카드는 그대로 (말만)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const P = await import('../../app/js/rplan.js');
const S = await import('../../app/js/store.js');
const { rpEditLines } = await import('../../app/js/agents.js');
const { riskTeamCode } = await import('../../app/js/codecrew.js');
const read = f => fs.readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const cfg = { ...S.DEFAULT_SETTINGS, feePct: 0.04, slippagePct: 0.05 };
const pick = (o = {}) => ({ market: 'KRW-AAA', name: '에이', ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7 }, sf: { m5: { atrPct: 0.4 } }, ...o });
const plan = { stop_price: 993, target_price: 1012 };
const noWhy = s => s.replace(/ \([^)]*\)/g, '');
const codeRun = pk => {
  const sh = P.planSheet(pk, plan, { cfg, cap: 1.2 });
  const v = riskTeamCode(pk, true, false, { plan, rt: 0.18 });
  const eds = Object.fromEntries(P.WHO.map(([k]) => [k, P.codeEdit(k, v[k], sh, pk)]));
  return { sh, v, eds, rp: P.rpMerge(sh, eds) };
};

test('🗣 태오·민호·서진: 고친 칸 바로 뒤에 짧은 이유 · 서진은 한 줄에 자기 고침 → 셋 합친 최종', () => {
  const { rp, v } = codeRun(pick({ book: { spreadPct: 0.3 }, sf: { m5: { atrPct: 0.9 } } }));
  const L = rpEditLines(rp, v), by = Object.fromEntries(L);
  assert.deepEqual(L.map(x => x[0]), ['AGGR', 'CONS', 'NEUT']);
  assert.equal(by.AGGR, '🛡 숫자 고치기: 손절 +0.2%p (흔들림 0.9%라 털리면 안 돼요) · 크기 ×0.75 (아슬아슬: 호가 차이 0.3%)');
  assert.equal(by.CONS, '🛡 숫자 고치기: 크기 ×0.65 (아슬아슬: 호가 차이 0.3%)');
  assert.ok(by.NEUT.startsWith('🛡 숫자 고치기: 목표 +0.3%p (손익 비율 1.16:1이라 1.5:1로) · 크기 ×0.4 (아슬아슬: 호가 차이 0.3%)'), by.NEUT);
  assert.ok(by.NEUT.endsWith(` → 셋 합친 최종: ${P.sheetLine(rp.f)}`));
  assert.equal((by.NEUT.match(/🛡/g) || []).length, 1);
  for (const [k] of P.WHO) assert.ok(noWhy(by[k]).startsWith(`🛡 숫자 고치기: ${P.edLine(rp.ed[k])}`), `${k}: 이유 빼면 숫자는 예전 edLine 그대로`);
  for (const [k, t] of L) assert.ok((k === 'NEUT' ? t.split(' → 셋 합친 최종')[0] : t).length <= 90, `${k} 짧은 줄 (앞머리까지 90자)`);
});

test('🗣 고칠 것 없음은 이유 하나 (계산된 why) · 의견 없는 사람은 말 안 함', () => {
  const sh = P.planSheet(pick(), plan, { cfg, cap: 1.2 });
  const e = (o, why) => ({ stop: 0, target: 0, size: 1, off: 0, time: 0, ...o, why });
  const rp = P.rpMerge(sh, { AGGR: null, NEUT: e({}, { target: '손익 비율 1.8 : 1 이라 그대로', off: '호가 차이 작아 바로', stop: '손절 그대로', time: '시간 그대로', size: '권하는 크기 ×1' }), CONS: e({}, { stop: '손절 그대로', time: '시간 그대로', off: '바로', target: '목표 그대로', size: '권하는 크기 ×1' }) });
  const L = rpEditLines(rp);
  assert.deepEqual(L.map(x => x[0]), ['CONS', 'NEUT']);
  assert.equal(L[0][1], '🛡 고칠 것 없음', '쓸 만한 이유가 없으면 이유 없이');
  assert.equal(L[1][1], `🛡 고칠 것 없음 (손익 비율 이미 1.8:1) → 셋 합친 최종: ${P.sheetLine(rp.f)}`);
  const rp2 = P.rpMerge(sh, { AGGR: null, NEUT: null, CONS: e({}, { stop: '좁히면 ATR 0.9%보다 좁아 털림 → 그대로' }) });
  assert.equal(rpEditLines(rp2)[0][1], '🛡 고칠 것 없음 (ATR 0.9%보다 좁히면 털림)');
  assert.ok(rpEditLines(rp2)[1][1].startsWith('🛡 최종 계획서 정리: '), '서진 고침 없으면 정리 줄만');
});

test('🗣 AI 리스크 팀(plan_edit *_why) 이유 · 긴 이유는 25자 안으로 (숫자 안 자름) · 없는 칸은 이유 없이', () => {
  const sh = P.planSheet(pick(), plan, { cfg, cap: 1.2 });
  const ai = P.aiEdit({ size_multiplier: 1, plan_edit: { stop: -0.2, target: 0.5, time: -10, stop_why: '최근 5분 동안 저점이 계속 높아지고 있어서 손절을 0.25% 정도 좁혀도 안전합니다. 그리고…', target_why: '저항 1,020원까지 여유', time_why: '' } });
  const rp = P.rpMerge(sh, { AGGR: ai, NEUT: null, CONS: null });
  const t = rpEditLines(rp)[0][1];
  assert.equal(noWhy(t), `🛡 숫자 고치기: ${P.edLine(rp.ed.AGGR)}`, '숫자는 그대로');
  assert.match(t, /손절 −0\.2%p \(([^)]+)\)/); const r = t.match(/손절 −0\.2%p \(([^)]+)\)/)[1];
  assert.ok(r.length <= P.WHY_MAX && r.endsWith('…'), r);
  assert.match(t, /목표 \+0\.5%p \(저항 1,020원까지 여유\)/);
  assert.match(t, /시간 −10분$/, '이유 없는 칸은 숫자만');
  assert.ok(t.length <= 90, t);
  // 숫자 중간에서 안 자름
  const s = P.whyShort('가나다라마바사아자차카타파하 가나다라 0.123456% 위험');
  assert.ok(!/\d…$/.test(s) && s.length <= P.WHY_MAX, s);
  assert.equal(P.whyShort('손절 그대로'), ''); assert.equal(P.whyShort(''), ''); assert.equal(P.whyShort(undefined), '');
  assert.equal(P.whyShort('권하는 크기 ×0.5', 'size'), '', '숫자 되풀이는 이유 아님');
  assert.equal(P.whyShort('호가 차이 0.3%라 위험. 다음 문장'), '호가 차이 0.3%라 위험', '소수점에서는 안 자름');
});

test('🗣 SAY_MAX 넘으면 뒤 칸 이유부터 빼고 숫자는 남김', () => {
  const d = { stop: 0.3, target: 0.5, size: 0.5, off: -0.2, time: -15 };
  const L = 'ㄱ'.repeat(20);
  const t = P.edSay(d, { stop: L, target: L, size: L, off: L, time: L });
  assert.ok(t.length <= P.SAY_MAX, t);
  assert.equal(noWhy(t), P.edLine(d));
  assert.match(t, /^손절 \+0\.3%p \(ㄱ+\)/, '앞 칸 이유는 남음');
});

test('🗣 말만: 합치기·카드·주문은 그대로 · 버전', () => {
  const { rp, v, eds } = codeRun(pick({ book: { spreadPct: 0.3 }, sf: { m5: { atrPct: 0.9 } } }));
  const before = JSON.stringify({ f: rp.f, ed: rp.ed, why: rp.why });
  rpEditLines(rp, v);
  assert.equal(JSON.stringify({ f: rp.f, ed: rp.ed, why: rp.why }), before, 'rp 안 바뀜');
  assert.deepEqual(P.rpMerge(rp.o, eds).f, rp.f);
  const n = P.rpNote(rp, true); assert.ok(n.items.some(x => x.t === `🛡 태오: ${P.edLine(rp.ed.AGGR)}`), '📝 카드 글은 예전 그대로');
  const ag = read('app/js/agents.js');
  const fn = ag.slice(ag.indexOf('function rpEditSay('), ag.indexOf('const rpAceLine'));
  assert.match(fn, /const rp = rpMerge\(sh, eds\);/); assert.match(fn, /rpEditLines\(rp, views\)\.forEach/);
  assert.match(read('app/sw.js'), /^const V = 'pt-v226\.25';$/m);
  assert.match(read('app/js/update.js'), /APP_V = 'v226\.25'/);
  assert.match(read('app/README.md'), /## 🛡🗣 v226\.25: 리스크 팀이 숫자 고칠 때 각자 이유도 말하기/);
});
