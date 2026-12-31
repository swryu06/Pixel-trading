// ⚖ v228.235 청문회 탭: 판결 규칙 · 횟수 이어짐 · 전후 성적 · 읽기만
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.localStorage ??= (() => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), key: i => [...m.keys()][i], get length() { return m.size; } }; })();
const C = await import('../../app/js/court.js'), U = await import('../../app/js/courtui.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8'), T0 = Date.UTC(2026, 0, 5);
const tr = (i, pct, o = {}) => ({ pid: 'p' + i, mode: 'live', via: 'tk:st', pct, pnl: pct * 100, why: 'stop', at: new Date(T0 + i * 36e5).toISOString(), opened: new Date(T0 + i * 36e5 - 6e5).toISOString(), ...o });

test('⚖ 피고: 유진·하준·회의팀 · 직접 산 것·사라진 것은 뺌', () => {
  assert.equal(C.caseOf(tr(1, -1)).who, 'DESK'); assert.equal(C.caseOf(tr(1, -1, { via: 'hunt' })).who, 'TAPE'); assert.equal(C.caseOf(tr(1, -1, { via: 'upbit' })).key, 'meet');
  for (const o of [{ via: 'manual' }, { gone: 1 }, { mode: 'hand' }, { pct: null }]) assert.equal(C.caseOf(tr(1, -1, o)), null);
});
test('⚖ 판사: 적으면 실험칸 · 최근 벌면 무덤칸 · 30번 앞뒤 손해면 결재', () => {
  assert.equal(C.judge(10, -5, 9)[0], 'lab'); assert.equal(C.judge(30, -5, 1)[0], 'grave'); assert.equal(C.judge(30, -5, -1)[0], 'ok'); assert.equal(C.judge(20, -5, -1)[0], 'lab'); assert.equal(C.judge(40, 5, -9)[0], 'lab');
});
test('⚖ 자동 사건: 10·20·30·50번에서만 · 벌고 있으면 안 열림 · 모드 안 섞임', () => {
  const J = Array.from({ length: 34 }, (_, i) => tr(i, i % 3 ? -0.5 : 0.4)), v = C.trials(J); assert.deepEqual(v.map(x => x.n), [30, 20, 10]); assert.equal(v[0].k, 'ok'); assert.ok(v[0].cut === true && v[0].save > 0);
  assert.equal(C.trials(J.map(t => ({ ...t, pct: 1, pnl: 100 }))).length, 0); assert.equal(C.trials(J, { mode: 'dry' }).length, 0);
  assert.equal(C.trials(J.map(t => ({ ...t, pnl: t.pct * 60 })))[0].fix, '연습으로 돌리기');
});
test('⚖ 일지가 잘려도 횟수가 이어짐 · 옛 판결은 남고 두 번 안 생김', () => {
  const J = Array.from({ length: 50 }, (_, i) => tr(i, -0.5)), a = C.trials(J.slice(0, 34)), b = C.trials(J.slice(25), { old: a }); assert.deepEqual(b.map(x => x.n), [50, 30, 20, 10]);
  assert.deepEqual(C.trials(J, { old: b }).map(x => x.id), b.map(x => x.id));
});
test('⚖ 판결 뒤·바꾼 뒤: 산 시각으로 나눔 · 표본 수와 개선 폭', () => {
  const J = Array.from({ length: 12 }, (_, i) => tr(i, -0.5)), v = C.trials(J)[0]; assert.equal(C.afterOf(v, J).length, 2); assert.equal(C.afterOf(v, [...J, tr(12, -0.5, { opened: J[0].opened })]).length, 2); // 판결 때 이미 산 거래는 안 셈
  const r = C.RULES.find(x => x.id === 'night6'), at = r.at + 864e5 * 2, day = Math.floor((at + 9 * 36e5) / 864e5) * 864e5 - 9 * 36e5, n = (d, p) => tr(0, p, { opened: new Date(day + d * 864e5 + 36e5).toISOString(), at: new Date(day + d * 864e5 + 2 * 36e5).toISOString() });
  const s = C.ruleStat(r, { J: [n(-9, -0.4), n(0, 0.2)] }); assert.equal(s.b.n, 1); assert.equal(s.a.n, 1); assert.match(U.gainHtml(s, 1), /1건 누적, \+60\.0원 개선 ↑/);
});
test('⚖ 사건 목록: 규칙 사건 다 나옴 · 기록이 없어도 안 죽음 · 카드 세 단계', () => {
  const L = C.courtCases({ J: [], mode: 'live', notes: [], qu: {}, sp: { t0: 0, wall: {} }, hb: { rows: [] }, hu: {}, seed: 7e5 }).list; assert.equal(L.length, C.RULES.length); assert.equal(new Set(L.map(v => v.id)).size, L.length);
  for (const v of L) { const h = U.caseHtml(v); for (const t of ['1. 청문회', '2. 바꾼 점', '3. 성적 변화', '검사', '변호사', '판사']) assert.ok(h.includes(t)); assert.doesNotMatch(h, /undefined|NaN|\[object/); }
  assert.match(U.caseHtml({ ...L[0], ko: '<img src=x>' }), /&lt;img/);
});
test('⚖ 5초 순서 · 보기만: 저장·주문 안 함 · 탭·앱 등록', () => {
  assert.deepEqual([0, 1800, 3500, 5000].map(U.phase), ['pro', 'def', 'jud', 'end']);
  for (const f of ['court', 'courtui']) { const s = read(`app/js/${f}.js`); assert.doesNotMatch(s, /\bsave\(|fetch\(|saveSettings|from '\.\/(engine|broker|bithumb|llm)/); assert.ok(read('app/sw.js').includes(`'js/${f}.js'`)); }
  const h = read('app/index.html'); assert.match(h, /data-tab="court"/); assert.match(h, /id="tab-court"/); assert.match(h, /data-go="court"/);
});
