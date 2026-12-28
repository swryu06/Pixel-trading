// 📈 v228.167 주식팀 자리 (태민 · 아이): 이름 · 네트워크 없음 · 카드 글 · 서머타임 · 이름 겹침 없음 · sw · README
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const K = await import('../../app/js/stockseats.js');
const { NAMES } = await import('../../app/js/names.js');
const { LAB_STAFF } = await import('../../app/js/lab.js');
const src = readFileSync(new URL('../../app/js/stockseats.js', import.meta.url), 'utf8');

test('두 직원: 🤖 태민 (코드) · 🧠 아이 (AI 최종 결재)', () => {
  assert.equal(K.STK_STAFF.length, 2);
  assert.equal(K.stkStaff('STK_CODE').name, '태민');
  assert.equal(K.stkStaff('STK_AI').name, '아이');
  assert.equal(K.stkStaff('STK_CODE').emoji, '🤖');
  assert.equal(K.stkStaff('STK_AI').emoji, '🧠');
  assert.equal(K.stkStaff('nope'), null);
});

test('새 모듈엔 네트워크·AI·저장 없음', () => {
  for (const re of [/\bfetch\s*\(/, /XMLHttpRequest/, /WebSocket/, /EventSource/, /sendBeacon/, /localStorage/, /indexedDB/, /from '\.\/(?:llm|ai|agents|broker|engine|store|news)\.js'/]) assert.doesNotMatch(src, re, String(re));
});

test('카드: 거래 안 함 · 상태 · 다음 단계 · 하는 일', () => {
  const now = Date.UTC(2026, 11, 28, 3);
  for (const s of K.STK_STAFF) {
    const h = K.stkSheetHtml(s.id, now);
    assert.match(h, /거래 안 함/);
    assert.ok(h.includes('모의 준비 중 · 토스 키 아직 없음 · 거래 안 함'));
    assert.ok(h.includes('다음 단계'));
    assert.ok(h.includes('토스 키(서버 sudo pt-keys) → 시세 연결 → 모의 매매'));
    assert.ok(h.includes('id="sheet-x"'));
    for (const l of s.lines) assert.ok(h.includes(l), l);
  }
  assert.ok(K.stkSheetHtml('STK_AI', now).includes('반대 이유 2 → 찬성 이유 2'));
  assert.ok(K.stkSheetHtml('STK_CODE', now).includes('AI 비용 0원'));
  assert.equal(K.stkSheetHtml('x', now), '');
});

test('미국 서머타임 → 정규장 한국 시각', () => {
  const summer = Date.UTC(2026, 6, 15, 12), winter = Date.UTC(2026, 0, 15, 12);
  assert.equal(K.usDst(summer), true);
  assert.equal(K.usDst(winter), false);
  assert.equal(K.usHoursKst(summer).hours, '22:30~05:00');
  assert.equal(K.usHoursKst(winter).hours, '23:30~06:00');
  assert.ok(K.stkSheetHtml('STK_CODE', summer).includes('22:30~05:00 (지금 서머타임)'));
  assert.ok(K.stkSheetHtml('STK_CODE', winter).includes('23:30~06:00 (지금 평시)'));
  // 경계: 2026 시작 3/8 07:00 UTC · 끝 11/1 06:00 UTC · 2025 시작 3/9 · 끝 11/2
  assert.equal(K.usDst(Date.UTC(2026, 2, 8, 6, 59)), false);
  assert.equal(K.usDst(Date.UTC(2026, 2, 8, 7)), true);
  assert.equal(K.usDst(Date.UTC(2026, 10, 1, 5, 59)), true);
  assert.equal(K.usDst(Date.UTC(2026, 10, 1, 6)), false);
  assert.equal(K.usDst(Date.UTC(2025, 2, 9, 7)), true);
  assert.equal(K.usDst(Date.UTC(2025, 2, 8, 12)), false);
  assert.equal(K.usDst(Date.UTC(2025, 10, 2, 5)), true);
  assert.equal(K.usDst(NaN), false);
});

test('이름 겹침 없음 (사무실 · B1 연구소 · 주식팀)', () => {
  const office = [...new Set(Object.values(NAMES).map(v => v[0]))];
  const all = [...office, ...LAB_STAFF.map(s => s.name), ...K.STK_STAFF.map(s => s.name)];
  for (const n of ['태민', '아이']) assert.equal(all.filter(x => x === n).length, 1, n);
  const old = '강혁 동헌 지훈 하준 유진 승우 다인 민재 시완 기찬 재윤 영민 헌재 수빈 서진 은호 채원 하람 규리 보미 소율 이안'.split(' ');
  for (const s of K.STK_STAFF) assert.ok(!old.includes(s.name), s.name);
});

test('자리 누르기 · 그림 겹침 없음', () => {
  assert.equal(K.stkHit(...K.STK_SEATS.STK_CODE), 'STK_CODE');
  assert.equal(K.stkHit(...K.STK_SEATS.STK_AI), 'STK_AI');
  assert.equal(K.stkHit(20, 20), null);
  const [a, b] = [K.STK_SEATS.STK_CODE[0], K.STK_SEATS.STK_AI[0]];
  assert.ok(b - a >= 60); // 책상 폭 40 → 안 겹침
  assert.equal(K.mountStock(null), null);
});

test('sw · 화면 · README', () => {
  const sw = readFileSync(new URL('../../app/sw.js', import.meta.url), 'utf8');
  assert.ok(sw.includes("'js/stockseats.js'"));
  const html = readFileSync(new URL('../../app/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="stkcard"') && html.includes('data-stk="STK_CODE"') && html.includes('data-stk="STK_AI"'));
  const rd = readFileSync(new URL('../../app/README.md', import.meta.url), 'utf8');
  assert.match(rd, /^## v228\.\S+ 📈 주식팀 자리 \(태민 · 아이\) · 모의 준비$/m); // 📈 v228.168 합침: 맨 앞 절은 주식팀 모의 기본일 수 있음
});
