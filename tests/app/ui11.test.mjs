// 📱 v228.71 아이폰 글자·대비 정리: 3D 이름표 11px · 겹침 피하기(흔들림 없음 · 말풍선 아래 이름표 흐리게) · 대비 4.5:1 · 누르는 곳 44px
//  화면만 바뀜: 매매 파일(엔진·브로커·데스크·리스크·서버)은 그대로
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
const ROOT = new URL('../../', import.meta.url);
const read = p => readFileSync(new URL(p, ROOT), 'utf8');
const O3 = await import('../../app/js/office3d.js');

const css = read('app/style.css'), html = read('app/index.html');
// 규칙들을 파일 순서대로 (미디어 쿼리 안 규칙도 그 자리에서) → 선택자마다 마지막 값
const RULES = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({ sel: m[1].trim().split(',').map(s => s.trim()), body: m[2] }));
const lastProp = (sel, prop) => {
  let v = null;
  for (const r of RULES) {
    if (!r.sel.includes(sel)) continue;
    const re = prop === 'font-size' ? /(?:^|;)\s*font-size:\s*([\d.]+)px|(?:^|;)\s*font:[^;]*?\s([\d.]+)px/g : new RegExp(`(?:^|;)\\s*${prop}:\\s*([^;]+)`, 'g');
    for (const m of r.body.matchAll(re)) v = (m[1] ?? m[2]).trim();
  }
  return v;
};
const px = (sel, prop = 'font-size') => parseFloat(lastProp(sel, prop));

// WCAG 대비
const hex = h => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
const lum = h => { const [r, g, b] = hex(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => p - q); return (y + 0.05) / (x + 0.05); };
const ROOTV = Object.fromEntries([...css.match(/:root\{([^}]*)\}/)[1].matchAll(/--([\w-]+):([^;]+)/g)].map(m => [m[1], m[2].trim()]));
const col = v => (v.startsWith('var(') ? ROOTV[v.match(/var\(--([\w-]+)/)[1]] : v);

test('📱 글자 크기: 3D 이름표 11px · 불빛 12px 이상 · 확대 단추 12px · 아래 줄 둘째 줄 11px · 차트·코인 단추 12px', () => {
  const MIN = {
    '.o3pill': 11, '.o3pill .lt': 12, '.o3tag': 11, '#overlay .o3zoom': 12, '.bar .kill small': 11,
    '.seg2 button': 12, '.ctabs button': 12, '.bname small': 10, '.ver': 11,
    '.officebox .ohead': 11, '.officebox .elapsed': 11, '.crew small': 11, '.steps .step b': 11, '.steps .step small': 10,
    '.fd-txt': 11, '.st-sub': 11, '.o3d #overlay .bubble': 11, '.pc-h .lbl': 11, '.pc-hl .lbl': 11, '.pchip': 11,
  };
  for (const [s, m] of Object.entries(MIN)) assert.ok(px(s) >= m, `${s} ${px(s)}px ≥ ${m}px`);
  assert.equal(lastProp('.bar .kill small', 'opacity'), '1', '멈춤 둘째 줄 흐림 없앰 (#857a71 → --mute 그대로)');
});

test('📱 누르는 곳 44px: 🔍 확대 · 차트 시간 단추 · 코인 탭', () => {
  assert.ok(px('#overlay .o3zoom', 'min-height') >= 44 && px('#overlay .o3zoom', 'min-width') >= 44);
  assert.ok(px('.seg2 button', 'min-height') >= 44);
  assert.ok(px('.ctabs button', 'min-height') >= 44);
});

test('📱 머리 PIXEL TRADING: 글자 간격 0.2em 이하', () => {
  const ls = lastProp('.bname small', 'letter-spacing'); assert.match(ls, /em$/);
  assert.ok(parseFloat(ls) <= 0.2, ls);
});

test('📱 대비: 회색 글자 (--sub) · 강조색 · 승우 이름표 · 단추 · 멈춤 둘째 줄 → 4.5:1 이상', () => {
  const sub = ROOTV.sub; assert.ok(sub, '--sub 변수');
  for (const bg of ['#fffdf9', '#ffffff', '#f4eee6', '#f3ece2', '#f2ebe1', '#f5efe7', '#efebe6']) assert.ok(ratio(sub, bg) >= 4.5, `--sub on ${bg} ${ratio(sub, bg).toFixed(2)}`);
  for (const sel of ['.lbl', '.seg2 button', '.steps .step.off b', '.ctabs button', '.filters button', '.o3pill .t', '.o3tag.z', '.pchip']) assert.equal(lastProp(sel, 'color'), 'var(--sub)', sel);
  for (const old of ['#a0968b', '#8a7f75;', '#8f857b', '#7b7067', '#7d746b', '#b0633b']) assert.ok(!css.includes(old), `옛 낮은 대비 색 ${old} 없음`);
  assert.ok(ratio(ROOTV.acc, '#ece4d7') >= 4.5, `--acc on 바탕 ${ratio(ROOTV.acc, '#ece4d7').toFixed(2)}`);
  assert.ok(ratio('#ffffff', '#ad613a') >= 4.5, '흰 글자 단추 (#ad613a 위)'); assert.match(css, /linear-gradient\(180deg,#ad613a,#9a4f2b\)/);
  const gb = lastProp('.o3pill.gold', 'background'), gc = lastProp('.o3pill.gold', 'color'), gd = lastProp('.o3pill.gold.dim', 'color');
  assert.ok(ratio(gc, gb) >= 4.5 && ratio(gd, gb) >= 4.5, `승우 이름표 ${ratio(gc, gb).toFixed(2)} / ${ratio(gd, gb).toFixed(2)}`);
  assert.ok(ratio(col(lastProp('.bar .kill small', 'color')), '#fffdf9') >= 4.5, '멈춤 둘째 줄');
  assert.ok(ratio(lastProp('.o3d #overlay .bubble .bw', 'color'), '#ffffff') >= 4.5, '말풍선 이름');
  assert.ok(ratio(lastProp('.o3d #overlay .bubble .bw', 'color'), '#eefaf0') >= 4.5, '말풍선 이름 (일하는 중)');
  for (const c of [...html.matchAll(/style="color:(#[0-9a-f]{6})"/gi)].map(m => m[1])) assert.ok(ratio(c, '#fffdf9') >= 4.5, `index.html 글자 색 ${c}`);
  assert.ok(!/#5ad1ff/i.test(html), '하늘색 글자 (#5ad1ff) → 진한 하늘색');
});

test('📱 제목 순서: 백업 h2 다음은 h3 (h4 건너뛰기 없음 · 모양은 그대로)', () => {
  assert.ok(!html.includes('<h4>지금 상태</h4>'));
  assert.match(html, /<h3 class="mh">지금 상태<\/h3>/);
  assert.match(css, /\.menu-card h3\.mh\{margin:12px 0 6px;font-size:13px;font-weight:700;color:var\(--mute\)\}/);
});

test('📱 이름표 겹침 풀기: 지난 순서 기억 → 같은 높이 둘이 0.3px 씩 흔들려도 위·아래가 안 바뀜', () => {
  let prev = null, last = null; const seen = [];
  for (let f = 0; f < 30; f++) {
    const d = f % 2 ? 0.3 : -0.3;
    const items = [{ k: 'A', x: 100, y: 80 + d, w: 40, h: 18 }, { k: 'B', x: 104, y: 80 - d, w: 40, h: 18 }];
    const lay = O3.tagSettle(O3.pillLayout(items, 300, 200, { prev }), prev || {});
    prev = Object.fromEntries(lay.map(b => [b.k, { left: b.left, top: b.top }]));
    assert.ok(!O3.overlaps(lay[0], lay[1]), '안 겹침');
    seen.push(lay[0].top < lay[1].top ? 'A' : 'B');
    const pos = lay.map(b => [b.left, b.top]);
    if (f > 3) assert.deepEqual(pos, last, `프레임 ${f} 자리 그대로 (흔들림 없음)`);
    last = pos;
  }
  assert.equal(new Set(seen.slice(1)).size, 1, `순서 고정 ${seen.join('')}`);
  // prev 없으면 옛 결과 그대로 (v193 시험과 같음)
  const one = O3.pillLayout([{ k: 'A', x: 100, y: 80, w: 40, h: 12 }], 300, 200);
  assert.deepEqual([one[0].left, one[0].top], [80, 68]);
});

test('📱 이름표 흔들림 막기 (hysteresis): 작은 움직임은 그대로 · 큰 움직임은 따라감 · 겹치면 새 자리', () => {
  const prev = { A: { left: 10, top: 10 }, B: { left: 100, top: 10 } };
  const lay = [{ k: 'A', left: 10.8, top: 9.4, w: 40, h: 18 }, { k: 'B', left: 130, top: 10, w: 40, h: 18 }];
  const s = O3.tagSettle(lay, prev, 1.5);
  assert.deepEqual([s[0].left, s[0].top, s[0].kept], [10, 10, true], '1px 안쪽 → 지난 자리');
  assert.deepEqual([s[1].left, s[1].top, s[1].kept], [130, 10, false], '30px → 새 자리');
  // 지난 자리로 두면 이웃과 겹침 → 새 자리
  const s2 = O3.tagSettle([{ k: 'A', left: 11, top: 10, w: 40, h: 18 }, { k: 'B', left: 51.5, top: 10, w: 40, h: 18 }], { A: { left: 12, top: 10 } }, 1.5);
  assert.equal(s2[0].left, 11); assert.ok(!O3.overlaps(s2[0], s2[1]));
  // 매 프레임 같은 입력이면 같은 결과
  assert.deepEqual(O3.tagSettle(lay, prev), O3.tagSettle(lay, prev));
});

test('📱 말풍선이 덮는 이름표: 다른 사람 것만 · 말하는 사람 자기 이름표는 빼고 · 가장자리 스침은 그대로', () => {
  const tags = [{ k: 'ACE', left: 50, top: 60, w: 40, h: 18 }, { k: 'TAPE', left: 60, top: 30, w: 40, h: 18 }, { k: 'NOVA', left: 200, top: 30, w: 40, h: 18 }, { k: 'EDGE', left: 149, top: 30, w: 40, h: 18 }];
  const bub = [{ k: 'ACE', left: 40, top: 20, w: 110, h: 36 }];
  const u = O3.tagsUnder(tags, bub);
  assert.ok(u.has('TAPE'), '덮인 다른 사람'); assert.ok(!u.has('ACE'), '말하는 사람 자기 것은 안 흐림');
  assert.ok(!u.has('NOVA')); assert.ok(!u.has('EDGE'), '1px 스침은 그대로');
  assert.equal(O3.tagsUnder(tags, []).size, 0);
  // 3D 연결: 초당 5번 · 흐림 class · 말풍선 아래로 가면 자기 이름표 밑 (anchor h)
  const o3 = read('app/js/office3d.js'), off = read('app/js/office.js');
  assert.match(o3, /if \(now - lastUnderAt > 200\)/);
  assert.match(o3, /pl\.e\.classList\.toggle\('under', u\)/);
  assert.match(o3, /tagSettle\(pillLayout\(items, BW, BH, \{ pad: 3, gap: 2, prev: lastLay \}\), lastLay\)/);
  assert.match(off, /Math\.max\(top0, ay \+ 4 \+ \(a3\?\.h \|\| 0\)\)/);
  assert.match(css, /\.o3pill\.under,\.o3tag\.under\{opacity:\.15\}/);
});

test('📱 🔴 불빛 뜻: 유진·지훈 빨강/노랑/초록 설명 · 이름표에 aria-label·title', () => {
  for (const k of ['DESK', 'WATCH']) for (const c of ['g', 'y', 'r']) assert.ok(O3.lightTip(k, c).length > 8, `${k} ${c}`);
  assert.match(O3.lightTip('DESK', 'r'), /유진.*멈춤.*근무 시작 전/);
  assert.match(O3.lightTip('WATCH', 'r'), /지훈.*근무 시작 전.*가격/);
  assert.match(O3.lightTip('X', 'r'), /멈춤/); assert.equal(O3.lightTip('X', ''), '');
  const o3 = read('app/js/office3d.js');
  assert.match(o3, /<span class="lt" role="img" hidden><\/span>/);
  assert.match(o3, /pl\.lt\.setAttribute\('aria-label', tip\); pl\.lt\.title = tip;/);
  assert.match(o3, /const dot = DK_DOT\[o\.lightOf\?\.\(k\)\]/, 'v224·v226.30 불빛 그대로');
});

test('📱 화면만 바뀜: 매매 파일 (엔진·브로커·데스크·리스크·서버) 그대로', t => {
  const sh = c => execSync(c, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  let files;
  try {
    const h = sh('git log --reverse --no-merges --format=%H --grep="📱 아이폰 글자·대비 정리" -- app/sw.js').split('\n')[0];
    files = (h ? sh(`git diff --name-only ${h}^ ${h}`) : sh('git diff --name-only HEAD')).split('\n').filter(Boolean);
  } catch { t.skip('git 기록 없음'); return; }
  const OK = new Set(['app/index.html', 'app/style.css', 'app/sw.js', 'app/js/update.js', 'app/js/office.js', 'app/js/office3d.js', 'app/README.md']);
  for (const f of files) assert.ok(OK.has(f) || f.startsWith('tests/'), `바뀐 파일 ${f}`);
  for (const f of files) assert.ok(!/^server\/|engine\.js$|broker\.js$|desk[^/]*\.js$|risk[^/]*\.js$/.test(f), `매매 파일 ${f}`);
});

test('📱 README v228.75 칸 있음 · 서비스 워커 pt-v228.265', () => {
  const rd = read('app/README.md');
  assert.ok(rd.split('\n## ').some(x => x.startsWith('v228.75 📱 아이폰 글자·대비 정리 (3D 이름표 11px · 겹침 피하기 · 대비 기준 · 버튼 크기)'))); // 🔀 v228.76 합침: 맨 위 자리 대신 찾기
  assert.match(read('app/sw.js'), /pt-v228\.265/);
});
