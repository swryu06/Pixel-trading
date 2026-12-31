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
  assert.ok(K.stkSheetHtml('STK_AI', now).includes('😴 v1.0 은 AI 를 안 불러요 (코드만 · 하루 한 번)')); // 📈 v228.173 주식 AI 끔 · 결재 말 없음
  for (const st of K.STK_STAFF) assert.ok(!st.lines.some(l => /결재|확률|찬성|반대 이유/.test(l)) && !/결재/.test(st.role), st.name);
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
  assert.ok(!html.includes('id="stkcard"') && !html.includes('data-stk='), '📈 v228.169 사무실 아래 따로 카드 없앰');
  const css = readFileSync(new URL('../../app/style.css', import.meta.url), 'utf8');
  assert.ok(!/\.stkcard\b/.test(css));
  const rd = readFileSync(new URL('../../app/README.md', import.meta.url), 'utf8');
  assert.match(rd, /^## v228\.\S+ 📈 태민·아이 → B1 픽셀 랩스 안으로$/m); // 📈 v228.170 합침: 맨 앞 절은 새 판
});

// ── 📈 v228.169 태민 · 아이 → B1 픽셀 랩스 안 (3D 구석 + 칩 목록 · 회색 점 · 연구소 근무 수에 안 셈 · 누르면 주식팀 카드)
const U = await import('../../app/js/labui.js');
const L = await import('../../app/js/lab.js');
const main = readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
const ui = readFileSync(new URL('../../app/js/labui.js', import.meta.url), 'utf8');
const l3 = readFileSync(new URL('../../app/js/lab3d.js', import.meta.url), 'utf8');

test('연구소 안: main 이 mountLab 에 주식팀을 넘김 · 따로 mountStock 안 함', () => {
  assert.match(main, /mountLab\(\$\('#labcard'\), \{[^\n]*stock: \{ staff: STK_STAFF, open: openStk \}/);
  assert.doesNotMatch(main, /mountStock\(/);
  assert.doesNotMatch(main, /#stkcard/);
  assert.match(main, /function openStk\(k\)/); // 카드 만드는 함수는 그대로
  assert.equal(typeof K.stkSheetHtml, 'function');
});

test('칩 목록 (3D 없음): 📈 주식팀 구역 · 태민 · 아이 · 회색 점 · 연구소 직원 아님', () => {
  const h = U.labChipsHtml(K.STK_STAFF);
  assert.ok(h.includes('📈 주식팀 (모의 준비)'));
  for (const s of K.STK_STAFF) assert.ok(h.includes(`data-lab="${s.id}"`) && h.includes(`<b>${s.name}</b>`) && h.includes(s.emoji), s.name);
  const stk = h.slice(h.indexOf('labstkz'));
  assert.equal((stk.match(/class="labchip labstk"/g) || []).length, 2);
  assert.ok(stk.includes(`background:${L.LAB_DOT.off}`) && !stk.includes(L.LAB_DOT.work), '회색 점 (근무 초록 아님)');
  assert.equal((U.labChipsHtml().match(/labstk/g) || []).length, 0, '안 넘기면 예전 그대로');
  for (const s of K.STK_STAFF) assert.equal(L.labStaff(s.id), null);
  assert.equal(L.LAB_STAFF.length, 9);
});

test('머리 줄: 연구소 9명 근무 수 그대로 · 주식팀 꼬리 없음 (390 제목 잘림 막음)', () => {
  for (const s of L.LAB_STAFF) L.setLabStatus(s.id, 'work', '🟢');
  assert.equal(L.labHeadText(), '9명 · 🟢 근무 9');
  assert.equal(U.labStkTail, undefined);
  for (const s of L.LAB_STAFF) L.setLabStatus(s.id, 'wait');
  assert.match(ui, /const t = labHeadText\(\);/);
  assert.doesNotMatch(ui, /📈 \$\{[^}]*\} 준비/);
});

test('mountLab (가짜 DOM · 칩 길): 태민·아이 누르면 주식팀 카드 · 연구소 판 안 열림', () => {
  const ev = () => { const s = new Set(); return { add: k => s.add(k), remove: k => s.delete(k), contains: k => s.has(k), toggle() {} }; };
  const cnt = { textContent: '' };
  let html = '', clicks = null;
  const box = { get innerHTML() { return html; }, set innerHTML(v) { html = v; }, get firstChild() { return html ? {} : null; }, querySelector: q => (q === '.labchips' && html.includes('labchips') ? {} : null), addEventListener: (t, f) => { if (t === 'click') clicks = f; } };
  const card = { hidden: false, classList: ev(), querySelector: q => (q === '#labcnt' ? cnt : q === '#labbox' ? box : null), appendChild() { throw new Error('연구소 판 열리면 안 됨'); } };
  const g = globalThis, had = 'document' in g, old = g.document;
  g.document = { addEventListener() {}, removeEventListener() {}, body: { style: {} } };
  const opened = [];
  try {
    const m = U.mountLab(card, { srv: false, on: () => false, stock: { staff: K.STK_STAFF, open: id => opened.push(id) } });
    assert.equal(cnt.textContent, '9명 · ⏳ 준비 중 9');
    assert.ok(html.includes('data-lab="STK_CODE"') && html.includes('data-lab="STK_AI"'));
    for (const id of ['STK_AI', 'STK_CODE']) clicks({ target: { closest: () => ({ dataset: { lab: id } }) } });
    assert.deepEqual(opened, ['STK_AI', 'STK_CODE']);
    m.destroy();
    const f = { ...card, querySelector: card.querySelector, hidden: false };
    U.mountLab(f, { srv: true, stock: { staff: K.STK_STAFF, open() {} } }); assert.equal(f.hidden, true, '☁️ 서버 페이지는 그대로 숨김');
  } finally { if (had) g.document = old; else delete g.document; }
});

test('누름 칸: 태민·아이 이름표 넓힌 칸이 서로 안 덮음', () => {
  const css = readFileSync(new URL('../../app/style.css', import.meta.url), 'utf8');
  assert.match(css, /\.labtag\.labstk\{z-index:1\}\.labtag\.labstk::before\{inset:-2px -4px\}/);
});

test('3D: 주식팀 구석은 연구소 길·회의·상태와 안 이어짐 · 자리 안 겹침', async () => {
  // 주식팀 사람은 people 배열에 안 넣음 (회의 meetSync · api.meeting · status 는 people 만 봄)
  assert.match(l3, /const stkPeople = \[\]/);
  assert.doesNotMatch(l3, /people\.push\([^)]*stk/);
  assert.ok(!/ROUTE\s*=\s*\{[^}]*STK_/.test(l3) && !/MEET_EXIT\s*=\s*\{[^}]*STK_/.test(l3));
  assert.match(l3, /labtag labstk[\s\S]{0,300}LAB_DOT\.off/);
  // 자리: 다른 연구소 자리·회의 탁자와 1.5m 넘게 떨어짐 (책상 폭 1.6)
  const src = l3.slice(l3.indexOf('const SEAT = {'), l3.indexOf('};', l3.indexOf('const SEAT = {')));
  const seats = [...src.matchAll(/(\w+): \{ x: (-?[\d.]+), z: (-?[\d.]+)/g)].map(m => [m[1], +m[2], +m[3]]);
  assert.equal(seats.length, 9);
  const st = [...l3.matchAll(/(STK_\w+): Object\.freeze\(\{ x: (-?[\d.]+), z: (-?[\d.]+)/g)].map(m => [m[1], +m[2], +m[3]]);
  assert.equal(st.length, 2);
  assert.ok(Math.abs(st[0][1] - st[1][1]) >= 1.8, '두 책상 안 겹침');
  for (const [id, x, z] of st) {
    for (const [o, ox, oz] of seats) assert.ok(Math.hypot(x - ox, z - oz) > 1.9, `${id} vs ${o}`);
    assert.ok(Math.hypot(x - 2.0, z - 4.7) > 2.6, `${id} vs 회의 탁자`);
    assert.ok(Math.abs(x) < 9 - 0.5 && Math.abs(z) < 6.5 - 0.5, `${id} 벽 안`);
  }
});

test('새 연결 없음: labui · lab3d · main 주식팀 길에 네트워크·AI·저장 없음', () => {
  for (const s of [ui]) for (const re of [/\bfetch\s*\(/, /XMLHttpRequest/, /WebSocket/, /localStorage/, /indexedDB/]) assert.doesNotMatch(s, re, String(re));
  const blk = l3.slice(l3.indexOf('📈 v228.169 주식팀 구석'), l3.indexOf('// 🏛 v228.103 연구실 회의실 (앞 가운데'));
  for (const re of [/\bfetch\s*\(/, /localStorage/, /import\(/]) assert.doesNotMatch(blk, re);
  assert.doesNotMatch(l3, /\bfetch\s*\(/);
});
