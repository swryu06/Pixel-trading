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
  for (const k of Object.keys(SELL3)) { const s = spotOf(k, { atSell: true }); assert.equal(s.key, 'sell'); assert.ok(s.x < -6 && s.z > 1.5 && s.z < 4.35, k + ' 📚 v228.41 매도 회의는 복기·매도실 (왼쪽 가운데)'); }
  // 🗣 회의 때 다인이 리스크방 → 회의실 1 로 걸어갔다 옴 (도현·성안은 3D 에 없음)
  const ins = spotOf('INSP', { atMeet: true }), path = route3('INSP', seatSpot('INSP'), 'seat', ins);
  assert.ok(path.length >= 3); assert.deepEqual(path.at(-1), { x: ins.x, z: ins.z });
  const back = route3('INSP', ins, 'meet', spotOf('INSP', {})); assert.deepEqual(back.at(-1), { x: seatSpot('INSP').x, z: seatSpot('INSP').z });
  assert.equal(SEAT3.ZEN, undefined); assert.equal(SEAT3.BLITZ, undefined); assert.equal(MEET3.ZEN, undefined);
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
  assert.match(m, /setupFloor\(/); assert.match(m, /floor\?\.stage\(name, step, at\)/); assert.match(m, /document\.body\.dataset\.tab = name/);
  assert.match(read('app/style.css'), /body\[data-tab=office\] \.top \.tabs\{display:none\}/);
});

test('서비스 워커 pt-v198 · 모든 js · vendor 파일이 목록에', () => {
  const sw = read('app/sw.js');
  assert.match(sw, /const V = 'pt-v228.287'/);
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

test('🏢 3D 새 배치: 다인은 리스크팀 유리방(회의실 2) 안 태오·서진·민호와 한 탁자 · 수빈은 승우를 마주 봄 · 승우는 대표실', () => {
  const R2 = [5.2, -2.8, FX3, 3.2]; // 회의실 2 (리스크팀) [x0, z0, x1, z1]
  const inR2 = s => s.x > R2[0] && s.x < R2[2] && s.z > R2[1] && s.z < R2[3];
  for (const k of ['INSP', 'AGGR', 'NEUT', 'CONS']) assert.ok(inR2(seatSpot(k)), `${k} 리스크방 안`);
  assert.equal(seatSpot('INSP').desk, false, '다인: 탁자 의자에 앉음');
  const a = seatSpot('ACE'), c = seatSpot('CHIEF');
  assert.ok(a.x < -6.4 && a.z > 5.4 && c.x < -6.4 && c.z > 5.4, '승우·수빈 둘 다 왼쪽 앞 대표실');
  const to = Math.atan2(a.x - c.x, a.z - c.z), d = Math.abs(((c.yaw - to) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI);
  assert.ok(d < 0.2, `수빈이 승우 쪽을 봄 (${d})`);
  const back = Math.atan2(c.x - a.x, c.z - a.z), d2 = Math.abs(((a.yaw - back) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI);
  assert.ok(d2 < 0.2, '승우도 수빈(문·카메라) 쪽을 봄');
  const u = seatSpot('DESK'); assert.ok(u.x > 7 && u.z > 5, '유진: 오른쪽 앞 트레이딩룸');
});
