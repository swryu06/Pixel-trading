// 🤝 v185: 합의 표지판 → 사무실 맨 아래 한 줄 · 누르면 작은 창 (그림만 · 결정·지시문·AI 호출 그대로)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const O = await import('../../app/js/office.js');

const CN = { votes: { SIM: 0.3, NOVA: -0.1, TARO: 0.12, DIANA: 0, VIBE: 0.05, LEVI: 0.2 }, dirs: { SIM: 1, NOVA: -1, TARO: 1, DIANA: 0, VIBE: 1, LEVI: 1 }, k: 5, n: 6, ev: 0.15, d: 0.3, name: 'BTC', tag: '', raw: false };
const fake = () => { const calls = { rect: [], text: [] }; return { calls, c: { fillStyle: '', font: '', textBaseline: '', fillRect(x, y, w, h) { calls.rect.push([x, y, w, h, this.fillStyle]); }, fillText(s) { calls.text.push(s); }, measureText: s => ({ width: String(s).length * 5 }) } }; };
const POS = { SIM: [52, 114], NOVA: [46, 204], TARO: [116, 204], DIANA: [186, 204], VIBE: [46, 278], LEVI: [116, 278] };

test('🤝 한 줄: 코인 k/6 · 기대 % · 태그(있을 때만) · 긴 이름 줄임', () => {
  assert.equal(O.cnLineText(CN), '🤝 BTC 5/6 · +0.15%');
  assert.equal(O.cnLineText({ ...CN, tag: '관망' }), '🤝 BTC 5/6 · +0.15% · 관망');
  assert.equal(O.cnLineText({ ...CN, ev: -0.05, k: 2 }), '🤝 BTC 2/6 · −0.05%');
  assert.equal(O.cnLineText({ ...CN, name: '아주아주긴코인이름입니다' }), '🤝 아주아주긴코인… 5/6 · +0.15%');
  assert.equal(O.cnLineText({ ...CN, name: '' }), '🤝 5/6 · +0.15%');
  assert.equal(O.cnLineText(null), '');
});
test('🤝 눌러서 자세히: 합의 · 기대(비용 뺀) · 갈림 · 직원 6줄 (한글 이름 · 사요/몰라요/안 사요 · 숫자) · 아랫줄', () => {
  const r = O.cnPopRows(CN);
  assert.equal(r.name, 'BTC');
  assert.deepEqual(r.head, ['합의 5/6 산다', '기대 (비용 뺀) +0.15%', '갈림 낮음']);
  assert.deepEqual(r.rows.map(x => [x.name, x.say, x.v]), [['시완', '사요', '+0.3'], ['기찬', '안 사요', '−0.1'], ['민재', '사요', '+0.12'], ['재윤', '몰라요', '±0'], ['영민', '사요', '+0.05'], ['헌재', '사요', '+0.2']]);
  assert.equal(r.foot, '그림·기록만 · 매매엔 증명 뒤에만 써요');
  assert.deepEqual(O.cnPopRows({ ...CN, d: 0.6 }).head[2], '갈림 보통'); assert.deepEqual(O.cnPopRows({ ...CN, d: 0.9 }).head[2], '갈림 높음');
  // dirs 없으면 숫자 부호로 · 숫자 없으면 '—'
  const r2 = O.cnPopRows({ ...CN, dirs: {}, votes: { SIM: -0.2 } });
  assert.deepEqual(r2.rows.map(x => [x.say, x.v]).slice(0, 2), [['안 사요', '−0.2'], ['몰라요', '—']]);
  assert.equal(O.cnPopRows(null), null);
});
test('🤝 성적 기록이 적으면(raw) 아랫줄: 점수로만 계산', () => {
  assert.match(O.cnPopRows({ ...CN, raw: true }).foot, /^성적 기록이 적어 점수로만 계산/);
});
test('🤝 머리 위 표지판 없음: 글자 0개 · 발밑 3×3 점 6개 (초록·빨강·회색)', () => {
  const { c, calls } = fake();
  assert.equal(O.drawConsensus(c, CN, POS), 6);
  assert.equal(calls.text.length, 0);
  const dots = calls.rect.filter(r => r[2] === 3 && r[3] === 3);
  assert.equal(dots.length, 6);
  assert.deepEqual(dots.map(r => r[4]), ['#3cc46a', '#e0505a', '#3cc46a', '#9aa0b4', '#3cc46a', '#3cc46a']);
  for (const [i, k] of O.CN_STAFF.entries()) assert.ok(dots[i][1] >= POS[k][1], '발밑 (머리 위 아님)');
  assert.equal(O.drawConsensus(c, null, POS), 0);
});
test('🤝 그림만: 사무실 연결·내리는 때 그대로 · HTML 한 줄 · 창 · CSS', () => {
  const of = read('app/js/office.js');
  assert.match(of, /if \(this\.cn\) this\.cn\.until = Math\.min\(this\.cn\.until, this\.t \+ 8000\)/);
  assert.match(of, /until: this\.t \+ 180000/);
  assert.match(of, /className = 'cnline hide'/); assert.match(of, /className = 'cnpop'/);
  assert.doesNotMatch(of, /p\[1\] - 34/, '머리 위 표지판 없앰');
  assert.match(read('app/js/main.js'), /consensus: c => office\.consensus\?\.\(c\)/);
  const css = read('app/style.css');
  assert.match(css, /#overlay \.cnline\{[^}]*z-index:5[^}]*pointer-events:auto/); assert.match(css, /#overlay \.cnpop\{/);
});
test('📦 서비스 워커 pt-v186 · README v185', () => {
  assert.match(read('app/sw.js'), /^const V = 'pt-v186';$/m);
  const md = read('app/README.md'); assert.match(md, /## 🤝 v185 합의 한 줄 · 눌러서 자세히/); assert.ok(md.indexOf('## 🤝 v185') < md.indexOf('## 🤝 v184'));
});
test('🔧 v185 검사: 한 줄은 왼쪽 라운지 (매도 회의 서진 안 가림) · 다시 누르면 닫힘 · 새 합의면 창도 새로', () => {
  const css = read('app/style.css'); const m = css.match(/#overlay \.cnline\{([^}]*)\}/)[1];
  assert.match(m, /left:6px/); assert.doesNotMatch(m, /translateX/); assert.match(m, /max-width:calc\(56% - 6px\)/);
  assert.ok(0.56 * O.W < 210, '매도 테이블(서진 x≈248~) 앞에서 끝남');
  const of = read('app/js/office.js');
  assert.match(of, /if \(this\.cnPop\) this\.cnClose\(\); else this\.cnOpen\(\);/);
  assert.match(of, /this\._cnRef = this\.cn;[^\n]*if \(this\.cnPop\) this\.cnOpen\(\);/);
  assert.match(of, /if \(!on && this\.cnPop\) this\.cnClose\(\);/);
});
