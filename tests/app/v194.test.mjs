// 🎨 v194 사무실 탭 = 승인 시안: 위쪽 카드(floor.js) 도움 함수 · 3D 시안 배치 · 머리/메뉴 · 버전
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { stepOf, advance, doneCount, floorCoins, shortPx, fullPx, agoText, STEPS6, BIG6 } from '../../app/js/floor.js';
import { SEAT3, MEET3, SELL3, spotOf, route3, seatSpot, FX3, FZ3, CARD_RATIO } from '../../app/js/office3d.js';
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

test('6단계: 말한 직원 → 단계 · 성안은 승우 앞이면 리스크 · 뒤면 실행', () => {
  assert.equal(STEPS6.length, 6); assert.equal(BIG6[2], '다인 계획');
  assert.equal(stepOf('SIM'), 0); assert.equal(stepOf('시장 스캔'), 0);
  assert.equal(stepOf('BULL'), 1); assert.equal(stepOf('BEAR'), 1);
  assert.equal(stepOf('INSP'), 2); assert.equal(stepOf('ZEN'), 1, '도현 = 토론 심판');
  assert.equal(stepOf('AGGR'), 3); assert.equal(stepOf('CONS'), 3);
  assert.equal(stepOf('ACE'), 4);
  assert.equal(stepOf('BLITZ', 3), 3); assert.equal(stepOf('BLITZ', 4), 5);
  assert.equal(stepOf('CHIEF'), -1);
});

test('진행: 실제 순서대로 (다인이 토론 앞이면 앞) · 승우 ⭐ 알림은 다른 단계 전엔 결재 아님 · 완료 수', () => {
  const m = { step: 0, stepAt: 0, seen: 1 };
  advance(m, 'TARO', 1); assert.equal(m.step, 0);
  advance(m, 'ACE', 2); assert.equal(m.step, 0, '분석 중 승우 점수 알림은 결재 아님');
  advance(m, 'INSP', 3); assert.equal(m.step, 2); assert.equal(m.stepAt, 3);
  advance(m, 'BULL', 4); assert.equal(m.step, 1);
  advance(m, 'ACE', 5); assert.equal(m.step, 4);
  assert.equal(doneCount(m), 3); // 분석 · 토론 · 감사 (리스크는 건너뜀)
  advance(m, 'BLITZ', 6); assert.equal(m.step, 5); assert.equal(doneCount(m), 4);
});

test('코인 알약: 보유 → 결재 대기 → 회의 상위 → 5대 코인 · 겹치지 않음', () => {
  const st = { positions: [{ market: 'KRW-ADA', name: '에이다' }], pending: { market: 'KRW-XRP', name: '엑스알피' } };
  const c = floorCoins(st, { board: [{ market: 'KRW-PEPE', name: '페페' }, { market: 'KRW-ADA', name: '에이다' }] });
  assert.deepEqual(c.map(x => x.market), ['KRW-ADA', 'KRW-XRP', 'KRW-PEPE', 'KRW-BTC', 'KRW-ETH', 'KRW-SOL', 'KRW-DOGE']);
  assert.equal(c.find(x => x.market === 'KRW-XRP').name, '리플');
  assert.deepEqual(floorCoins({}, null).map(x => x.name), ['비트코인', '이더리움', '리플', '솔라나', '도지']);
});

test('가격 글씨 · 시간 글씨', () => {
  assert.equal(shortPx(142180000), '142.2M'); assert.equal(shortPx(5230000), '5.23M'); assert.equal(shortPx(0), '—');
  assert.equal(fullPx(142180000), '142,180,000'); assert.equal(fullPx(0.01234), '0.01234');
  assert.equal(agoText(1000, 30000), '방금'); assert.equal(agoText(0, 5 * 60e3), '5분 전');
});

test('3D 시안 배치: 자리 · 토론방 · 리스크팀 방 · 모두 바닥 안 · 회의 길은 끝이 목표', () => {
  for (const k of Object.keys(SEAT3)) { const s = seatSpot(k); assert.ok(Math.abs(s.x) < FX3 && Math.abs(s.z) < FZ3, k); }
  for (const k of Object.keys(MEET3)) { const s = spotOf(k, { atMeet: true }); assert.equal(s.key, 'meet'); assert.ok(s.z < -4.5, k + ' 토론방은 위쪽'); }
  for (const k of Object.keys(SELL3)) { const s = spotOf(k, { atSell: true }); assert.equal(s.key, 'sell'); assert.ok(s.x > 5, k + ' 리스크팀 방은 오른쪽'); }
  const zen = spotOf('ZEN', { atMeet: true }), path = route3('ZEN', seatSpot('ZEN'), 'seat', zen);
  assert.deepEqual(path.at(-1), { x: zen.x, z: zen.z });
  const back = route3('ZEN', zen, 'meet', spotOf('ZEN', {})); assert.deepEqual(back.at(-1), { x: seatSpot('ZEN').x, z: seatSpot('ZEN').z });
  assert.equal(spotOf('SIM', { atMeet: true }).key, 'seat'); // 회의 자리 없는 직원은 자기 자리
  assert.ok(Math.abs(CARD_RATIO - 300 / 358) < 1e-9);
});

test('머리 · ☰ 메뉴 · 사무실 위쪽 카드 · 예전 칩은 메뉴 안 (id 그대로)', () => {
  const h = read('app/index.html');
  for (const id of ['b-bell', 'bell-dot', 'b-menu', 'ver', 'menusheet', 'coins', 'pcard', 'ccard', 'cc-cv', 'oh-stage', 'oh-el', 'stcard', 'st-prog', 'steps', 'feed', 'console', 'mode', 'phase', 'aicost', 'b-sleep', 'approval', 'stage-name', 'crew'])
    assert.match(h, new RegExp(`id="${id}"`), id);
  assert.ok(h.indexOf('id="menusheet"') < h.indexOf('id="mode"') && h.indexOf('id="mode"') < h.indexOf('id="sleep"'), '실전/모의 칩은 ☰ 메뉴 창 안');
  for (const t of ['office', 'trade', 'chart', 'record', 'settings']) assert.match(h, new RegExp(`data-go="${t}"`));
  assert.match(read('app/js/owner.js'), /querySelector\('\.strip'\)/);
  const m = read('app/js/main.js');
  assert.match(m, /setupFloor\(/); assert.match(m, /floor\?\.stage\(name, step\)/); assert.match(m, /document\.body\.dataset\.tab = name/);
  assert.match(read('app/style.css'), /body\[data-tab=office\] \.top \.tabs\{display:none\}/);
});

test('서비스 워커 pt-v198 · 모든 js · vendor 파일이 목록에', () => {
  const sw = read('app/sw.js');
  assert.match(sw, /const V = 'pt-v228.19'/);
  for (const f of readdirSync(new URL('../../app/js/', import.meta.url))) if (f.endsWith('.js')) assert.ok(sw.includes(`'js/${f}'`), f);
  for (const f of readdirSync(new URL('../../app/vendor/', import.meta.url))) assert.ok(sw.includes(`vendor/${f}`), f);
});

test('걷다가 목표가 바뀌면 가까운 길목부터 (되돌아가지 않음)', async () => {
  const { cutPath } = await import('../../app/js/office3d.js');
  const p = [{ x: 0, z: 0 }, { x: 5, z: 0 }, { x: 5, z: 5 }, { x: 9, z: 9 }];
  assert.deepEqual(cutPath(p, { x: 5.1, z: 4.8 }), p.slice(2));
  assert.deepEqual(cutPath([{ x: 1, z: 1 }], { x: 0, z: 0 }), [{ x: 1, z: 1 }]);
  assert.deepEqual(cutPath(p, { x: 0, z: 0 }).at(-1), { x: 9, z: 9 });
});

test('결재 대기 중에는 6단계가 승우 결재에 머묾 · 도현 말은 토론 단계', () => {
  const f = read('app/js/floor.js');
  assert.match(f, /pend \? \{ step: 4,/);
  assert.match(read('app/js/main.js'), /consensus: c => office\.consensus\?\.\(c\) \?\? floorCoin\(c\)/);
});
