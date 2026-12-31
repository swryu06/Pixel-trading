// 🧪 v228.76 B1 픽셀 랩스 (백그라운드 연구소) 미리보기: 직원 7명 · 모두 준비 중 · 위층 사무실과 같은 분위기 · 보일 때만 그림
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const L = await import('../../app/js/lab.js');
const U = await import('../../app/js/labui.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const src3d = read('app/js/lab3d.js'), css = read('app/style.css'), html = read('app/index.html'), sw = read('app/sw.js');

test('🧪 명단: 정확히 9명 (은호·채원·이안·무진·하람·태윤·소율 + 🧮 v228.92 규리·보미) · 모두 준비 중 · 가짜 숫자 없음', () => {
  assert.deepEqual(L.LAB_STAFF.map(s => s.emoji + s.name), ['🔬은호', '🧾채원', '📏이안', '👀무진', '🧯하람', '📍태윤', '🗂소율', '🧮규리', '🩺보미']);
  assert.deepEqual(L.LAB_STAFF.map(s => s.role), ['연구소장', '성적 분석', '체결·속도', '관제실장', '사고 보고', '손절 위치', '살림', '증명 심판', '매매 품질']);
  assert.equal(L.LAB_WAIT, '⏳ 준비 중 (대표님 ㄱ 대기)');
  for (const s of L.LAB_STAFF) {
    assert.equal(s.status, 'wait'); assert.equal(L.labStatusText(s), L.LAB_WAIT);
    assert.ok(s.zone in L.LAB_ZONES, s.name); assert.ok(s.desc.length > 3);
    assert.ok(Array.isArray(s.nos) && (s.nos.length ? s.nos[0] === s.no : s.no === 0)); // 🧮🩺 v228.92 규리·보미는 대표님이 고른 새 직원 (아이디어 번호 없음)
  }
  assert.equal(new Set(L.LAB_STAFF.map(s => s.id)).size, 9);
  assert.match(L.LAB_STAFF[0].desc, /새 아이디어 실험.*아이디어 수첩.*놓친 급등/);
  assert.match(L.labStaff('guard').desc, /1분 사고 점검.*자가 진단.*버그 사냥/);
});

test('🧪 빠진 사람·구역: 라온·가온·보람·윤슬·로운·준서·시후·다온·예린·미르 · DJ 부스 · 강의 코너 없음', () => {
  const all = JSON.stringify(L.LAB_STAFF) + JSON.stringify(L.LAB_ZONES) + src3d;
  for (const n of ['라온', '가온', '보람', '윤슬', '로운', '준서', '시후', '다온', '예린', '미르', 'DJ', 'ON AIR', '강의', '오늘의 매매 수업', 'IcosahedronGeometry(0.22']) assert.ok(!all.includes(n), n);
  assert.deepEqual(Object.values(L.LAB_ZONES), ['소장실', '분석 데스크', '관제 모니터 벽', '손절 연구 벤치', '살림 선반', '심판석']);
});

test('🧪 3D 자리: 9명 모두 자리·모습 있음 · 위층 사무실 도구(바닥·벽·책상·의자·화분·빛)를 그대로 씀', () => {
  for (const s of L.LAB_STAFF) { assert.match(src3d, new RegExp(`\\n  ${s.id}: \\{ x:`), 'SEAT ' + s.id); assert.match(src3d, new RegExp(`\\n  ${s.id}: \\{ hair:`), 'LOOK ' + s.id); }
  for (const k of ['floorTex()', 'C.wall', 'desk3(', 'chair3(', 'plant(', 'glassBox(', 'roundTable(', "'#fff7ec', '#b9a58c'", 'toneMappingExposure = 1.02']) assert.ok(src3d.includes(k), k);
  assert.ok(!/#aebacb|#3c4658|#4f86d8/.test(src3d), '파란 지하 바닥·벽 없음');
  assert.ok(src3d.includes('B1') && src3d.includes('픽셀 랩스'), '간판');
  const kit = read('app/js/office3d.js').match(/export function kit3[^\n]+/)[0];
  for (const k of ['floorTex', 'rugTex', 'glassBox', 'desk3', 'plant', 'person']) assert.ok(kit.includes(k), k);
});

test('🧪 카드: 제목 보임(어두운 글씨 · 사무실 머리표 모양) · 7명 배지 · 이름표 11px 이상', () => {
  assert.ok(html.includes('🧪 B1 픽셀 랩스 · 백그라운드 연구소') && /id="labcnt"[^>]*>9명</.test(html) /* 🧪 v228.89 머리 줄은 labui 가 진짜 상태로 채움 (labhead.test) */);
  const ttl = css.match(/\.labttl\{[^}]+\}/)[0];
  assert.match(ttl, /color:var\(--ink\)/); assert.match(ttl, /background:rgba\(255,253,249/);
  const card = css.match(/\.labcard\{[^}]+\}/)[0];
  assert.match(card, /#f6f0e6/, '사무실 카드와 같은 밝은 바탕');
  for (const m of css.matchAll(/\.labtag[^{]*\{[^}]*?(\d+(?:\.\d+)?)px\/[^}]*\}/g)) assert.ok(+m[1] >= 11, m[0]);
  assert.match(css, /\.labtag\{[^}]*font:800 11px/);
  assert.ok(src3d.includes('pillLayout('), '이름표 겹침 풀기');
  for (const f of ['js/lab.js', 'js/labui.js', 'js/lab3d.js']) assert.ok(sw.includes(`'${f}'`), f);
});

test('🧪 그릴지: 서버 페이지 숨김 · 끔/WebGL 없음 칩 · 안 보이거나 절전·숨은 탭이면 멈춤 · 20fps', () => {
  assert.equal(L.labMode({ srv: true }), 'off');
  assert.equal(L.labMode({ on: false }), 'chips');
  assert.equal(L.labMode({ gl: false }), 'chips');
  assert.equal(L.labMode({ soft: true }), 'chips');
  assert.equal(L.labMode({ soft: true, force: true }), 'render');
  assert.equal(L.labMode({ visible: false }), 'stop');
  assert.equal(L.labMode({ paused: true }), 'stop');
  assert.equal(L.labMode({ hidden: true }), 'stop');
  assert.equal(L.labMode({}), 'render');
  assert.equal(L.LAB_FPS, 20); assert.equal(L.labDue(30), false); assert.equal(L.labDue(49), true);
  assert.ok(src3d.includes('IntersectionObserver') && src3d.includes('visibilitychange'));
});

test('🧪 칩 목록·작은 카드: 9명 · 구역 여섯 · 아이디어 번호 · 상태 바꾸기', () => {
  const h = U.labChipsHtml();
  assert.equal((h.match(/class="labchip"/g) || []).length, 9);
  assert.equal((h.match(/class="labzone"/g) || []).length, 6); // 🧮 v228.92 심판석
  assert.ok(U.labPopHtml(L.labStaff('ref')).includes('대표님이 고른 새 직원') && !U.labPopHtml(L.labStaff('ref')).includes('#undefined'));
  const p = U.labPopHtml(L.labStaff('lead'));
  assert.ok(p.includes('은호') && p.includes('연구소장') && p.includes('#1 · #33 · #2') && p.includes(L.LAB_WAIT));
  assert.equal(U.labPopHtml(null), '');
  let got = null; const off = L.onLabChange(s => { got = s.id; });
  assert.equal(L.setLabStatus('stop', 'work', '🟢 근무 중'), true); assert.equal(got, 'stop'); assert.equal(L.labStatusText(L.labStaff('stop')), '🟢 근무 중');
  assert.equal(L.setLabStatus('stop', 'wait'), true); assert.equal(L.labStatusText(L.labStaff('stop')), L.LAB_WAIT);
  assert.equal(L.setLabStatus('nobody', 'work'), false); assert.equal(L.setLabStatus('stop', 'zzz'), false);
  off();
});
