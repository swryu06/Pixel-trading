// 🖥 v228.197 사무실 화질·크기 · 💵 환율·주식 시세 줄
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prMax, prGov } from '../../app/js/office3d.js';
import * as C from '../../app/js/stkchart.js';
const rd = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const yj = (cs, off = 0) => ({ chart: { result: [{ meta: { gmtoffset: off }, timestamp: cs.map((_, i) => Date.UTC(2026, 11, 20 + i) / 1e3), indicators: { quote: [{ open: cs, high: cs, low: cs, close: cs }] } }] } });

test('선명도: 최대 3배 · 느릴 때만 0.5씩 내림 · 1.5 아래로는 안 감 · 멈췄다 온 간격은 안 셈', () => {
  assert.equal(prMax(3), 3); assert.equal(prMax(4), 3); assert.equal(prMax(2), 2); assert.equal(prMax(undefined), 1);
  const g = prGov(3, 3); for (let i = 0; i < 400; i++) assert.equal(g.push(33), 0); assert.equal(g.pr, 3);
  for (let i = 0; i < 39; i++) g.push(60); assert.equal(g.push(200), 0); for (let i = 0; i < 39; i++) assert.equal(g.push(60), 0); assert.equal(g.push(60), 2.5);
  for (let i = 0; i < 1000; i++) g.push(80); assert.equal(g.pr, 1.5);
  const one = prGov(1, 1); for (let i = 0; i < 200; i++) assert.equal(one.push(90), 0);
});
test('환율·국내 봉: 빈 봉 버림 · 전날 대비 · 원 표시', () => {
  const b = C.xBars(yj([1300, null, 1310, 1323.1])); assert.equal(b.length, 3);
  const c = C.stripCell('KRW=X', b); assert.equal(c.px, '1,323.1원'); assert.equal(c.chg, '+1.00%'); assert.equal(c.cls, 'up');
  assert.equal(C.stripCell('091160.KS', C.xBars(yj([90000, 88000], 32400))).px, '88,000원');
  assert.equal(C.stripCell('KRW=X', null, '시세 응답 400').chg, '서버 재설치 필요'); assert.equal(C.stripCell('VOO', null, 'x').chg, '못 받음');
  assert.deepEqual(C.xBars(null), []); assert.equal(C.lastChg([]), null);
});
test('시세 길: 전달 서버만 · 10분 기억 · 엔진 일봉에 안 물음 · 목록 밖은 거절', async () => {
  let t = 1e9; const calls = [];
  const S = C.makeStkSource({ local: () => { throw new Error('부르면 안 됨'); }, base: () => 'https://r', key: () => 'k', now: () => t, fetchImpl: async u => { calls.push(u); return { ok: true, json: async () => yj([1, 2]) }; } });
  assert.equal((await S.get('KRW=X')).bars.length, 2); await S.get('KRW=X'); assert.deepEqual(calls, ['https://r/yahoo/chart/KRW=X']);
  t += 11 * 60e3; await S.get('KRW=X'); assert.equal(calls.length, 2);
  assert.equal((await S.get('JPY=X')).bars, null); assert.equal(calls.length, 2);
  assert.ok(C.pickable('069500.KS') && C.pickable('VOO') && !C.pickable('../x') && !C.pickable('toString'));
  const cf = rd('../../relay/Caddyfile'); for (const k of Object.keys(C.XTRA)) assert.ok(cf.includes(k.replace('.', '\\.')), k);
});
test('화면: 시세 줄 자리', () => { assert.match(rd('../../app/index.html'), /id="mkstrip"/); assert.match(rd('../../app/js/floor.js'), /if \(on\(\) && n % 5 === 3\) loadStrip\(\)/); });
