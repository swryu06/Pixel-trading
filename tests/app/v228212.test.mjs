// 📚 v228.212 유진 공부 성적표: 말 → 기록 · 풀이 · 되살리기 · 진행 표 · 카드 · 말풍선 이동
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const Y = await import('../../app/js/yjstudy.js');
const X = await import('../../app/js/sellfix.js');
const T = await import('../../app/js/techlanes.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const NOW = Date.now(), p = x => Y.stuParse({ t: NOW, x }), yes = x => { assert.ok(Y.isStudy('DESK', x), x); return p(x); };
const tr = (via, pct, i) => ({ via, mode: 'live', pct, at: new Date(NOW - (100 - i) * 6e4).toISOString() });

test('🪜 진짜 사다리가 하는 말을 그대로 풀이: 연습 → 실전 1단계 · 실전 → 연습 · 단계 올림·내림', () => {
  const v = { lanes: { 'tk:ema': { lv: -1, sh: 1, pr: 0 } }, paper: Array.from({ length: 30 }, (_, i) => ({ lane: 'tk:ema', at: 10 + i, d: 0.016 })), ban: {} };
  const a = yes(X.ldEval('tk:ema', v, [], NOW).say); assert.equal(a.k, 'up'); assert.equal(a.from, '연습'); assert.equal(a.to, '실전 1단계 (15,000원)'); assert.deepEqual([a.n, a.v, a.sw], [30, 0.48, 1]); assert.match(a.nm, /tk:ema/);
  const b = yes(X.ldEval('desk', { lanes: { desk: { lv: 0 } }, paper: [] }, Array.from({ length: 30 }, (_, i) => tr('desk', i % 5 ? -0.5 : 0.2, i)), NOW).say); assert.equal(b.k, 'down'); assert.equal(b.to, '연습'); assert.equal(b.n, 30); assert.ok(b.v < 0 && b.back);
  const c = yes(X.ldEval('desk', { lanes: { desk: { lv: 0 } }, paper: [] }, Array.from({ length: 30 }, (_, i) => tr('desk', i % 2 ? 0.5 : -0.1, i)), NOW).say); assert.deepEqual([c.k, c.from, c.to, c.n], ['up', '실전 1단계 (15,000원)', '실전 2단계 (30,000원)', 30]);
});
test('📐 신호 켬·끔·크기 · 그 밖의 유진 말 · 방향이 맞음', () => {
  const o = yes('🎯 유진 · 📐 RSI: 3일 끔 (연습만 계속) · 실전 최근 15번 평균 -0.21% · t -1.4'); assert.deepEqual([o.k, o.nm, o.n, o.v, o.to], ['down', 'RSI', 15, -0.21, '3일 연습']);
  assert.equal(yes('🎯 유진 · 📐 RSI: 다시 켬 (×0.25) · 꺼진 뒤 그림자 22번 평균 +0.11% · t 1.3').n, 22); assert.equal(yes('🎯 유진 · 📐 RSI: 크기 올림 ×1 · ×0.5 실전 30번 평균 +0.1% → ×1').to, '실전 ×1');
  for (const [k, x] of [['down', '🎯 유진: 🧪 맛보기 최근 30번 −1,200원 (t -0.9) → 그림자로 (실전 주문 안 함 · 막힌 매수는 👻 기록으로 계속 공부 · 연습 최근 합 > 0 이면 다시 실전)'], ['up', '🎯 유진: 🧪 맛보기 그림자 연습 최근 12번 합 +0.9% → 다시 실전 (×0.5 맛보기 매수 다시 함 · 이제부터 거래로 새로 셈)'],
    ['up', '🎯 유진 단골: 3일 쉼 끝 → 다시 실전 (그 뒤 거래만 셈)'], ['down', '↩ 🎯 유진 단골: 최근 10번 합 -2% → 3일 쉼 (단골 혜택 끔 · 다른 코인 그대로 · 01/02 뒤 다시)'], ['down', '↩ 넓힌 목표·손절 5번 연속 손실 → 예전 폭으로 되돌렸어요'],
    ['down', '💱 유진 지정가 먼저: 실전 최근 20번 평균 차이 -0.05%p < 0 → 예전 방식으로 되돌림 (그림자에서 다시 증명)'], ['up', '🎯 유진 손절 공부: ✅ 실전 · 📐 추세 고점에 붙어 삼 안 사기'], ['down', '🎯 유진 손절 공부: ↩ 3일 쉼 · 📐 추세 막은 신호 15개 평균 +0.2% (이긴 걸 막음)'], ['down', '➕ 유진 추가 매수 최근 10번 합 -1.2% (비용 뺌)라 3일 동안 쉽니다 (자동 안전)']]) assert.equal(yes(x).k, k, x);
  const f = yes('🔧 유진 되돌림 기준 rvMin 0.3 → 0.35 (신호 40개 평균 +0.1%)'); assert.deepEqual([f.k, f.sw, f.from, f.to], ['fix', 0, '0.3', '0.35']);
  for (const x of ['🎯 유진 · 📐 RSI → 리플 지정가 매수 걸기 (증명 → ×0.5)', '🎯 리플: 자리 → 안 삼 (기대 부족)', '🎯 전담 코인 10개: BTC', '🎯 리플: 자리 → 그림자 기록 (성적 되돌림)', '🗜: 리플 손절선에 닿아 팝니다.']) assert.ok(!Y.isStudy('DESK', x), x);
  assert.ok(!Y.isStudy('TAPE', '3일 쉼 끝 → 다시 실전'), '다른 직원 말은 안 셈');
});
test('쌓기: 60초 같은 말 한 번 · 지난 대화에서 되살림 한 번 · 손절 공부 배수 · 1,000건', () => {
  mem.clear(); const x = '🎯 유진 단골: 3일 쉼 끝 → 다시 실전 (그 뒤 거래만 셈)'; assert.ok(Y.stuAdd('DESK', x, NOW)); assert.ok(!Y.stuAdd('DESK', x, NOW + 5e3)); assert.ok(Y.stuAdd('DESK', x, NOW + 9e4)); assert.ok(!Y.stuAdd('DESK', '안녕하세요', NOW));
  const G = [{ ko: '고점에 붙음', from: 1, to: 0.85, n: 12, nl: 7, t: -1.6, at: NOW - 100 }]; S.save('yjgSt', { ev: G });
  S.save('laneLadSt', { lanes: { 'tk:ema': { lv: 0, sh: 0, pr: NOW - 5000 }, desk: { lv: 0, pr: NOW - 5000 } }, paper: Array.from({ length: 20 }, (_, i) => ({ lane: 'tk:ema', at: NOW - 9e6 + i, d: 0.1 })), ban: {} });
  const logs = [{ who: 'DESK', text: '🧠 유진 점수: 기록 부족 → 예전 방식 (3건)', t: NOW - 9e5 }, { who: 'ACE', text: '→ 다시 실전', t: NOW - 9e5 }, { who: 'DESK', text: x, t: NOW }];
  assert.equal(Y.stuSync(logs, NOW), 3, '대화 1 + 길 상태 1 + 배수 1'); assert.equal(Y.stuSync(logs, NOW + 1e5), 0, '두 번 안 넣음');
  const e = Y.stuLoad().a.map(Y.stuParse).find(r => /고점/.test(r.nm)); assert.deepEqual([e.k, e.to, e.n], ['down', '금액 ×0.85', 12]);
  S.save('yjStudyLog', { sd: 1, a: Array.from({ length: 1200 }, (_, i) => ({ t: i + 1, x })) }); Y.stuAdd('DESK', x, NOW); assert.equal(Y.stuLoad().a.length, 1000);
});
test('③ 진행 표 · 카드: 최근 5건 + 더보기 · 최신순 · 글 안전 · 빈 화면', () => {
  mem.clear(); const id = T.TECH.find(t => !['stoch', 'wall', 'bb', 'hh', 'adx'].includes(t.id)).id;
  S.save('laneLadSt', { lanes: { 'tk:ema': { lv: -1, sh: NOW - 1e6 } }, paper: [0.3, -0.1, 0.2, null].map((d, i) => ({ lane: 'tk:ema', at: NOW - 100 + i, d })), ban: {} });
  S.save('techLaneLog', [0.2, -0.4, 0.1].map((d, i) => T.rowPack({ i: id, v: 'A', s: 1, p: 0, f: 1, a: NOW - 1e6 + i, m: 'XRP', d }))); S.save('techLaneSt', { st: { [id]: { ...T.tkSt0(), v: 'A' } } });
  const P = Y.stuPractice({ tkOffSig: 'on' }, { p: [['yjContra', 's', 12, 40, 0, 0, 0, null, null, 0.05]], s: {} }), g = n => P.rows.find(r => r.nm.includes(n));
  assert.deepEqual([g('tk:ema').n, g('tk:ema').need, g('tk:ema').sum, g('tk:ema').win], [3, 15, 0.4, 67]); const k = g(T.TECH_BY[id].ko); assert.deepEqual([k.n, k.need, k.sum, k.win], [3, 30, -0.1, 67]); assert.deepEqual([g('반박').n, g('반박').need, g('반박').avg], [12, 40, 0.05]); assert.ok(P.zero.length > 3);
  for (let i = 0; i < 8; i++) Y.stuAdd('DESK', `🎯 유진 단골: ${i + 1}일 쉼 끝 → 다시 실전 <img src=x>`, NOW + i * 1e3);
  const esc = s => String(s).replace(/</g, '&lt;'), ui = { more: {}, open: new Set() }, h = Y.stuCard({}, null, { esc, ui });
  assert.equal((h.match(/<details/g) || []).length, 5); assert.match(h, /더보기 \(전체 8건\)/); assert.ok(h.indexOf('8일 쉼') < h.indexOf('7일 쉼')); assert.doesNotMatch(h, /<img|undefined|NaN/);
  ui.more.fix = true; assert.equal((Y.stuCard({}, null, { esc, ui }).match(/<details/g) || []).length, 8); mem.clear(); assert.match(Y.stuCard({}, null, {}), /아직 없어요/);
});
test('말풍선 요약 · 연결 · SW', () => {
  const s = Y.stuShort('🎯 유진: tk:ema 길 연습 최근 30번 합 +0.48% → 다시 실전 (1단계 15,000원부터)'); assert.ok(Y.isShort(s)); assert.match(s, /연습 → 실전 1단계 \(15,000원\) \(30회 합계 \+0\.48%\)/);
  assert.match(read('app/js/office.js'), /onBubble\?\.\(k, b\._say\)/); assert.match(read('app/js/main.js'), /openOnly\?\.\('yjstudy'\)/); assert.match(read('app/sw.js'), /js\/yjstudy\.js/); assert.match(read('app/index.html'), /id="yjstudy"/);
});
