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
  assert.match(fn, /const rp = rpMerge\(sh, eds\);/); assert.match(fn, /rpEditLines\(rp, views, eds\)\.forEach/);
  assert.match(read('app/sw.js'), /^const V = 'pt-v228\.182';$/m);
  assert.match(read('app/js/update.js'), /APP_V = 'v228\.182'/);
  assert.match(read('app/README.md'), /## 🛡🗣 v226\.25: 리스크 팀이 숫자 고칠 때 각자 이유도 말하기/);
});

// 🩹 v226.25 고침 1
test('🩹 고칠 것 없음: 한도에 막혀 0이 된 칸의 이유는 안 씀 (말이 숫자와 반대가 안 되게)', () => {
  const sh = { entry: 'market', px: 1000, stop: 1.2, target: 2.5, sizeX: 1, time: 60, rt: 0.18, cap: 1.2, krw: 0 };
  const pk = { sf: { m5: { atrPct: 1.5 } }, book: { spreadPct: 0.05 } };
  const vA = { approve: false, size_multiplier: 1 };
  let eds = { AGGR: P.codeEdit('AGGR', vA, sh, pk), NEUT: null, CONS: null };
  assert.equal(eds.AGGR.stop, 0.3, '넓히자고 했지만');
  let rp = P.rpMerge(sh, eds);
  assert.equal(rp.ed.AGGR.stop, 0, '손실 한도(1.2%)라 0');
  assert.equal(rpEditLines(rp, { AGGR: vA }, eds)[0][1], '🛡 고칠 것 없음 (한도라 그대로)');
  const sh2 = { ...sh, time: P.RP.timeMin };
  eds = { AGGR: null, NEUT: null, CONS: P.codeEdit('CONS', vA, sh2, pk) };
  assert.equal(eds.CONS.time, -15);
  rp = P.rpMerge(sh2, eds);
  assert.equal(rpEditLines(rp, { CONS: vA }, eds)[0][1], '🛡 고칠 것 없음 (한도라 그대로)', "'위험이 커서'는 고친 게 없는데 이유로 안 씀");
});

test('🩹 고칠 것 없음: 위험 이름·주문 방식 말은 이유로 안 씀 · "…없음"과 유지 이유만', () => {
  const sh = P.planSheet(pick(), plan, { cfg, cap: 1.2 });
  const vC = { approve: false, size_multiplier: 1, risk_codes: ['sell_pressure'], key_risk: '매도 쏠림', view: '조심', plan_edit: { stop: 0, target: 0 } };
  let eds = { AGGR: null, NEUT: null, CONS: P.aiEdit(vC) };
  assert.equal(rpEditLines(P.rpMerge(sh, eds), { CONS: vC }, eds)[0][1], '🛡 고칠 것 없음');
  const vA = { approve: false, size_multiplier: 1, risk_codes: [], key_risk: '데이터로 확인된 큰 위험 없음', view: '좋아요' };
  eds = { AGGR: P.codeEdit('AGGR', vA, sh, pick()), NEUT: null, CONS: null };
  const t = rpEditLines(P.rpMerge(sh, eds), { AGGR: vA }, eds)[0][1];
  assert.ok(!t.includes('놓치지 않게'), t);
  assert.equal(t, '🛡 고칠 것 없음 (데이터로 확인된 큰 위험 없음)');
});

test('🩹 AI 고침이 한도에 걸리면 이유 속 원래 숫자를 말하지 않음 · 숫자는 그대로', () => {
  const sh = { entry: 'market', px: 1000, stop: 0.7, target: 2, sizeX: 1, time: 60, rt: 0.18, cap: 1.2, krw: 0 };
  const eds = { AGGR: P.aiEdit({ size_multiplier: 1, plan_edit: { stop: 0.9, stop_why: 'ATR 1.6%라 손절 0.9%p 넓힘', target: 0.3, target_why: '저항 1,020원까지 여유' } }), NEUT: null, CONS: null };
  const rp = P.rpMerge(sh, eds), t = rpEditLines(rp, null, eds)[0][1];
  assert.equal(t, '🛡 숫자 고치기: 손절 +0.5%p (한도까지) · 목표 +0.3%p (저항 1,020원까지 여유)');
  assert.equal(noWhy(t), `🛡 숫자 고치기: ${P.edLine(rp.ed.AGGR)}`);
});

test('🩹 whyShort: 천 단위 쉼표 앞에서 숫자 안 자름 · 상승 힘 0점뿐 · 같은 이유 두 번 안 말함', () => {
  const s0 = 'ATR 0.4567%와 최근 저점 1,234,567원 사이 여유가 너무 좁음';
  assert.equal(s0[P.WHY_MAX - 1], ',', '자르는 자리 바로 다음이 쉼표');
  assert.equal(P.whyShort(s0), 'ATR 0.4567%와 최근 저점…');
  assert.ok(!/1,234…/.test(P.whyShort(s0)));
  assert.equal(P.whyShort('상승 힘이 0점뿐이라 굳이 크게 갈 이유는 없어요.'), '상승 힘 0점뿐');
  assert.equal(P.whyShort('손익 비율 1.16 : 1'), '손익 비율 1.16:1');
  assert.equal(P.whyShort('권하는 크기 ×0.5 → 손절 −0.2%p 좁힘'), '크기 줄여 손절도 좁힘');
  const d = { stop: 0, target: 0.3, size: 0.5, off: 0, time: 0 };
  assert.equal(P.edSay(d, { target: '손익 비율 1.16 : 1 → 1.5 : 1 까지 목표 +0.3%p', size: '손익 비율 1.16 : 1' }), '목표 +0.3%p (손익 비율 1.16:1이라 1.5:1로) · 크기 ×0.5');
  // 기본 코드 리스크 팀(상승 힘 0점)이면 태오 크기 이유가 '…이유는…'로 끊기지 않음
  const { rp, v, eds } = codeRun(pick());
  const L = Object.fromEntries(rpEditLines(rp, v, eds));
  assert.ok(!/이유는…/.test(L.AGGR), L.AGGR);
  for (const [k] of P.WHO) if (rp.ed[k]) assert.ok(noWhy(L[k].split(' → 셋 합친 최종')[0]).endsWith(P.edLine(rp.ed[k])) || L[k].startsWith('🛡 고칠 것 없음'), k);
});

test('🩹 고침 2: 서진 크기 이유가 잘린 의견 첫 마디·엇갈린 손익 비율이면 안 씀 · 민호 손실 요인은 쉬운 말', () => {
  const run = (pl, atr) => {
    const pk = pick({ book: { spreadPct: 0.02 }, sf: { m5: { atrPct: atr } }, sim: { atr5: atr, stopPct: 0.7 } });
    const sh = P.planSheet(pk, pl, { cfg, cap: 1.2 }), v = riskTeamCode(pk, true, false, { plan: pl, rt: 0.18 });
    const eds = Object.fromEntries(P.WHO.map(([k]) => [k, P.codeEdit(k, v[k], sh, pk)]));
    const rp = P.rpMerge(sh, eds);
    return { rp, by: Object.fromEntries(rpEditLines(rp, v, eds)) };
  };
  const a = run({ stop_price: 985, target_price: 1008 }, 0.2);
  assert.ok(!/…\)/.test(a.by.NEUT), a.by.NEUT);
  assert.equal((a.by.NEUT.split(' → ')[0].match(/손익 비율/g) || []).length, 1, a.by.NEUT);
  assert.ok(a.by.NEUT.startsWith('🛡 숫자 고치기: 목표 +0.21%p (손익 비율 1.35:1이라 1.5:1로) · 크기 ×0.5 → 셋 합친 최종'), a.by.NEUT);
  assert.ok(a.by.NEUT.endsWith(P.sheetLine(a.rp.f)));
  const b = run(plan, 0.9);
  assert.equal(b.by.CONS, '🛡 숫자 고치기: 크기 ×0.8 (손실 위험 있어 작게)');
  assert.equal(noWhy(b.by.CONS), `🛡 숫자 고치기: ${P.edLine(b.rp.ed.CONS)}`);
  assert.equal(P.whyShort('위험 2개 · 아슬아슬 1개 · 손실 요인 −0.3. 작게(×0.5) 들어가요.'), '위험 2개라 작게');
  assert.equal(P.whyShort('아슬아슬 1개. 작게(×0.8) 들어가요.'), '아슬아슬한 위험 1개');
});

test('🩹 고침 2: whyShort 가 부호·단위 반쪽(×… −… %…)을 남기지 않음', () => {
  const xs = ['ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ 가나다라 크기 ×0.5 로 줄여요요', 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ 가나다라마 손절 −0.3%p 좁혀요', 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ 가나다라 0.25%p 좁혀요', 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ 가나다라마바 0.25%p 좁혀요'];
  for (const s of xs) {
    const t = P.whyShort(s);
    assert.ok(t.endsWith('…') && t.length <= P.WHY_MAX, t);
    assert.ok(!/[×−+~±%\d.]…$/.test(t), t);
  }
  assert.equal(P.whyShort(xs[0]), 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ 가나다라 크기…');
});
