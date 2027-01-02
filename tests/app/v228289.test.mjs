// 📐 v228.289 민재 차트 카드 · 재윤 체력 카드: 정한 모양 · 기록만 (표·합계 그대로)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const C = await import('../../app/js/crew4.js'), S4 = await import('../../app/js/shadow4.js'), read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const IN = { px: 1000, a: { s4: 1, s1: 2 }, d1: [[1050, 1]], mx: { e1: 1, e5: -1, e60: 1, h15: [990, 1004], h60: [1020], sup: 980, v5: 2.13 }, mo: 1, up50: true };
test('정한 모양: 방향·점수·핵심 가격·20자 이유 · 5개 시간대 · 지지·저항·거래량·비트코인 50일', () => {
  const c = C.taroCard(IN); assert.deepEqual([c.bias, c.score, c.key_level, c.sup, c.res, c.vol, c.btc50], ['BULL', 0.6, 1004, 980, 1004, 2.13, 1]); assert.deepEqual(c.tf, { m1: 1, m5: -1, h1: 1, h4: 1, d1: 1 }); assert.ok(c.reason.length <= 20, c.reason);
  const d = C.taroCard({ ...IN, a: { s4: -1, s1: -2 }, mx: { ...IN.mx, e1: -1, e60: -1, sup: 999 } }); assert.deepEqual([d.bias, d.score, d.key_level], ['BEAR', -1, 999]); assert.equal(C.taroCard({ ...IN, a: { s4: 0, s1: 0 }, mx: { e1: 1, e5: -1, e60: 0 } }).bias, 'FLAT');
  assert.ok(C.taroCard({ ...IN, mx: { ...IN.mx, v5: 12345.678 } }).reason.length <= 20); assert.match(C.taroSay(c), /차트 상승 · 핵심 가격 1,004원/); assert.doesNotMatch(C.taroSay(c) + c.reason, /호가|뉴스|매수|주문/);
});
test('모자라거나 깨진 값은 0으로 안 채움 · 안 터짐', () => {
  for (const x of [undefined, {}, { px: NaN, mx: null, a: null, d1: null }, { px: 1000, mx: { e1: 1, e5: 1 } }, { px: 1000, mx: { e1: NaN, e5: Infinity, sup: NaN, h15: [NaN] }, a: { s4: null } }]) { const c = C.taroCard(x); assert.equal(c.bias, null); assert.equal(c.score, null); assert.equal(C.taroSay(c), ''); assert.doesNotMatch(JSON.stringify(c), /NaN|Infinity/); } assert.equal(C.taroSay(null), '');
});
test('기록만: 표 만드는 줄에 안 들어감 · 새 요청 없음 · 방향별 성적 · 화면 · 오래된 줄은 줄임', () => {
  const m = read('app/js/meetone.js'), T = m.match(/T = team4\(\[A, B, C, D\]\)/); assert.ok(T); assert.ok(m.indexOf('tv = taroCard(') > T.index); const rest = m.replace(/let tv = null; try \{ tv = taroCard.*/, '').match(/\btv\b/g); assert.equal(rest.length, 3, '말과 기록에만'); assert.doesNotMatch(C.taroCard.toString(), /candles|fetch|await/);
  const c = C.taroCard(IN), now = Date.now(), rows = Array.from({ length: 205 }, (_, i) => ({ t: now, k: 'j', m: 'KRW-' + i, p: 1, v: [1, 1, 1, 1], o: [1, 1, 1, 1], tv: c, y: [null, i % 2, null, null] })); S4.s4Put({ rows, day: {} }, now); const b = S4.s4Book(); assert.equal(b.rows[0].tv.tf, undefined); assert.equal(b.rows[0].tv.bias, 'BULL'); assert.ok(b.rows.at(-1).tv.tf);
  assert.deepEqual(S4.tvStat(b.rows)[0], { k: 'BULL', n: 205, all: 205, y: 0.5 }); const h = S4.s4Html(b, now); assert.match(h, /민재 차트 방향과 결과/); assert.match(h, /받쳐주는 값/); assert.doesNotMatch(h, /undefined|NaN/); assert.doesNotMatch(S4.s4Html({ rows: [], day: {} }, now), /undefined|NaN/);
});
const D = { val: 2e10, cap: 50000, b: { sp: 0.05, dep: 5e6, str: 150 }, warn: '' };
test('재윤: 튼튼·약함 · 점수 · 사고팔기 쉬움 · 20자 이유 · 유의면 약함 · 모르면 비움', () => {
  const c = C.dianaCard(D); assert.deepEqual([c.health, c.score, c.liq_ok, c.warn], ['STRONG', 1, true, 0]); const k = o => C.dianaCard({ ...D, ...o });
  assert.deepEqual([k({ warn: '빗썸 유의 종목' }).health, k({ warn: '빗썸 유의 종목' }).warn, k({ warn: '유의 목록을 못 읽음' }).warn], ['WEAK', 1, null]); assert.equal(k({ b: { ...D.b, sp: 0.26 } }).liq_ok, false); assert.equal(k({ b: { ...D.b, sp: 0.26 } }).score, 0.6); assert.equal(k({ b: { ...D.b, sp: 0.25 } }).liq_ok, true); assert.equal(k({ val: 1e9 }).liq_ok, false); assert.equal(k({ val: 1e9, cap: 10, b: { sp: 0.3, dep: 1e5, str: 50 } }).score, -1); assert.equal(k({ cap: null }).score, 1);
  for (const x of [undefined, {}, { val: NaN, cap: Infinity, b: null }, { val: 1e10, b: { sp: NaN } }]) { const q = C.dianaCard(x); assert.deepEqual([q.health, q.score, q.liq_ok], [null, null, null]); assert.equal(C.dianaSay(q), ''); assert.doesNotMatch(JSON.stringify(q), /NaN|Infinity/); }
  for (const x of [c, k({ val: 1, cap: 1, b: { sp: 1, dep: 1, str: 1 } })]) assert.ok(x.reason.length <= 20, x.reason); assert.match(C.dianaSay(c), /체력 튼튼 · 하루 거래 200억 · 시총 50,000억/); assert.doesNotMatch(C.dianaSay(c), /목표|차트|\d점/);
});
test('재윤도 기록만: 표에 안 들어감 · 체력별 성적 · 화면', () => {
  const m = read('app/js/meetone.js'); assert.ok(m.indexOf('dv = dianaCard(') > m.indexOf('T = team4([A, B, C, D])')); assert.equal(m.replace(/let dv = null; try \{ dv = dianaCard.*/, '').match(/\bdv\b/g).length, 3); assert.doesNotMatch(C.dianaCard.toString(), /fetch|await/);
  const now = Date.now(), c = C.dianaCard(D), rows = Array.from({ length: 205 }, (_, i) => ({ t: now, k: 'j', m: 'KRW-' + i, p: 1, v: [1, 1, 1, 1], o: [1, 1, 1, 1], dv: c, y: [null, 1, null, null] })); S4.s4Put({ rows, day: {} }, now); const b = S4.s4Book(); assert.equal(b.rows[0].dv.pt, undefined); assert.equal(b.rows[0].tv, undefined); assert.ok(b.rows.at(-1).dv.pt); assert.deepEqual(S4.dvStat(b.rows)[0], { k: 'STRONG', n: 205, all: 205, y: 1 }); const h = S4.s4Html(b, now); assert.match(h, /재윤 코인 체력과 결과/); assert.match(h, /50,000억 원/); assert.doesNotMatch(h, /undefined|NaN/);
});
