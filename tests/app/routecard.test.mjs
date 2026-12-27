// 👥 v228.118 루트별 매수 성적표
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const R = await import('../../app/js/routecard.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const NOW = Date.parse('2026-12-27T06:00:00Z'); // 한국 15시
const iso = h => new Date(NOW - h * 3600e3).toISOString();
const T = (via, pct, pnl, h = 1, o = {}) => ({ at: iso(h), via, pct, pnl, mode: 'dry', ...o });
const B = o => new TextEncoder().encode(JSON.stringify(o)).length;

test('routeOf: 산 길 → 직원 루트 · 승우 꼬리표 나눔', () => {
  assert.deepEqual(R.routeOf({ via: 'desk' }), { r: 'yj', s: 'desk' });
  assert.deepEqual(R.routeOf({ via: 'tk:vol' }), { r: 'yj', s: 'tk' });
  assert.deepEqual(R.routeOf({}), { r: 'sw', s: 'base' });
  assert.deepEqual(R.routeOf({ via: 'meet', ai: { am: '1' } }), { r: 'sw', s: 'more' });
  assert.deepEqual(R.routeOf({ via: 'instant', ai: { am: '4' } }), { r: 'sw', s: 'cond' });
  assert.deepEqual(R.routeOf({ via: 'box', ai: { am: '7' } }), { r: 'sw', s: 'cond' });
  assert.equal(R.routeOf({ via: 'fast' }).r, 'hj'); assert.equal(R.routeOf({ via: 'upbit' }).r, 'hj'); assert.equal(R.routeOf({ via: 'hunt' }).r, 'hj');
  assert.equal(R.routeOf({ via: 'wait' }).r, 'di'); assert.equal(R.routeOf({ via: 'wbreak' }).r, 'di'); assert.equal(R.routeOf({ via: 'btclead' }).r, 'di');
  assert.equal(R.routeOf({ via: 'chartSig' }).r, 'mj'); assert.equal(R.routeOf({ via: 'nearMiss' }).r, 'mj');
  assert.equal(R.routeOf({ via: 'grid' }).r, 'gd'); assert.equal(R.routeOf({ via: 'newlist' }).r, 'nv');
  for (const v of ['breakout', 'news', 'theme', 'surge', 'listing', 'binance', 'manual', 'remeet']) assert.equal(R.routeOf({ via: v }).r, 'sw', v); // 회의 종류 (meetKind)
  assert.equal(R.routeOf({ via: 's2code' }).r, 'mj'); assert.equal(R.routeOf({ via: 'sqzh' }).r, 'yj'); assert.equal(R.routeOf({ via: 'lead' }).r, 'hj'); assert.equal(R.routeOf({ via: 'upListing' }).r, 'nv');
  assert.equal(R.routeOf({ via: 'reentry' }).r, 'jh'); assert.equal(R.routeOf({ via: 'recon' }).r, 'etc'); assert.equal(R.routeOf({ via: 'zzz' }).r, 'etc');
});

test('rcView: 묶기 · 모드만 · gone 뺌 · 7일/전체 · 주요 5명은 0건도', () => {
  const tr = [T('desk', 1, 1000), T('desk', -0.5, -500), T('tk:x', 0.4, 300, 30), T('meet', 0.8, 800, 2, { ai: { am: '1' } }), T('meet', -1, -900, 3), T('box', 0.3, 200, 4, { ai: { am: '4' } }),
    T('fast', -0.4, -400), T('desk', 5, 9999, 1, { gone: true }), T('desk', 5, 9999, 1, { mode: 'live' }), T('desk', 2, 2000, 24 * 10), T('desk', null, 0)];
  const v = R.rcView({ mode: 'dry' }, NOW, { trades: tr });
  const yj = v.r.find(r => r[0] === 'yj'), sw = v.r.find(r => r[0] === 'sw'), di = v.r.find(r => r[0] === 'di');
  assert.deepEqual(yj.slice(0, 9), ['yj', 2, 3, 67, 0.3, 800, 4, 75, 2800]); // 오늘 2(30시간 전은 어제) · 7일 3 · 전체 4 (10일 전 포함)
  assert.deepEqual(sw[9].map(s => s[0]).sort(), ['base', 'cond', 'more']);
  assert.equal(sw[5], 100);
  assert.deepEqual(di.slice(1, 9), [0, 0, null, null, 0, 0, null, 0]);
  for (const id of R.RC_MAIN) assert.ok(v.r.some(r => r[0] === id), id);
  assert.equal(v.r[0][0], 'yj'); // 7일 합계 순
  assert.ok(v.r.findIndex(r => r[0] === 'di') > v.r.findIndex(r => r[0] === 'hj')); // 0건은 뒤
  assert.deepEqual(v.top, [6, 200, 7, 500, 4]); // 끝 칸 = 7일 이긴 수 (요약 승률)
  const lv = R.rcView({ mode: 'live' }, NOW, { trades: tr });
  assert.equal(lv.r.find(r => r[0] === 'yj')[2], 1);
});

test('rcSlim/rcIn: 왕복 · 1.5KB 아래 · 이상한 값 거름', () => {
  const tr = []; const vias = ['desk', 'tk:a', 'meet', 'instant', 'early', 'box', 'rescue', 'big', 'timing', 'fast', 'lead', 'upbit', 'wait', 'wbreak', 'chartSig', 'codeLane', 'nearMiss', 'grid', 'newlist', 'upListing', 'reentry', 'recon', 'hunt', 'sqzh', 'btclead', 'zz1', 'zz2'];
  for (let i = 0; i < 400; i++) tr.push(T(vias[i % vias.length], (i % 7) - 3.123, (i % 7 - 3) * 1234, (i % 200) * 1.5, { ai: { am: String(i % 8) } }));
  const v = R.rcView({}, NOW, { trades: tr }), s = R.rcSlim(v);
  assert.ok(B(s) <= R.RC.max, B(s));
  const back = R.rcIn(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(back.r.map(r => r.slice(0, 9)), s.r.map(r => r.slice(0, 9)));
  for (const id of R.RC_MAIN) assert.ok(back.r.some(r => r[0] === id));
  const small = R.rcSlim(R.rcView({}, NOW, { trades: [T('meet', 1, 10, 1, { ai: { am: '2' } })] }));
  assert.deepEqual(R.rcIn(small).r.find(r => r[0] === 'sw')[9].map(x => x[0]), ['more']);
  assert.equal(R.rcIn(null), null); assert.equal(R.rcIn({ r: 'x' }), null);
  const bad = R.rcIn({ md: 'x', top: ['a'], r: [['<b>', 1], ['yj', '<script>', 2, 'z'], 'no'] });
  assert.equal(bad.r.length, 1); assert.equal(bad.r[0][1], 0); assert.equal(bad.md, 'dry');
});

test('화면: 이름 · 표본 적음 · 회색 · 펼침 줄 · 옛 이름 안 보임', () => {
  const tr = [T('desk', 1, 1000), T('meet', -1, -900, 2), T('meet', 0.5, 300, 2, { ai: { am: '7' } }), T('wait', 0.2, 50), T('fast', -0.3, -100)];
  const h = R.rcCardHtml(R.rcIn(JSON.parse(JSON.stringify(R.rcSlim(R.rcView({}, NOW, { trades: tr }))))));
  for (const s of ['🎯 유진', '👔 승우', '⚡ 하준', '📝 다인', '🧠 민재', '표본 적음', 'opacity:.45', 'data-rcp="sw"', '⏳🧱 조건 주문', '회의 기본', '제일 잘함', '제일 못함', '7일 5건']) assert.ok(h.includes(s), s);
  assert.ok(!/성안|도현/.test(h));
  assert.ok(R.rcCardHtml(null).includes('서버 값'));
  assert.ok(!/성안|도현/.test(Object.keys(R.RC_ROUTES).map(R.rcName).join()));
});

test('연결: 서버 → 폰 (srvhost rc · viewer rcView · 기록 탭 카드 · sw)', () => {
  assert.match(read('app/js/srvhost.js'), /rc: \(\(\) => \{ try \{ return rcSumC\(engine, now, \{ trades \}\)/);
  assert.match(read('app/js/viewer.js'), /st\.rcView = M\.rc \? rcIn\(M\.rc\)/);
  assert.match(read('app/js/main.js'), /S\.srvView\(\) \? engine\.st\?\.rcView/);
  const ix = read('app/index.html'); assert.ok(ix.indexOf('id="rccard"') > 0 && ix.indexOf('id="rccard"') < ix.indexOf('id="yjlcard"'));
  assert.match(read('app/sw.js'), /'js\/routecard\.js'/);
});

test('rcViewC: 같은 분 · 같은 일지면 다시 안 훑음 · 거래 늘면 새로', () => {
  const tr = [T('desk', 1, 1000), T('meet', -1, -900, 2)];
  const a = R.rcViewC({ mode: 'dry' }, NOW, { trades: tr }), b = R.rcViewC({ mode: 'dry' }, NOW + 1000, { trades: tr });
  assert.equal(a, b);
  tr.push(T('fast', 0.5, 100));
  const c = R.rcViewC({ mode: 'dry' }, NOW + 2000, { trades: tr });
  assert.notEqual(c, a); assert.equal(c.top[2], 3);
  assert.notEqual(R.rcViewC({ mode: 'live' }, NOW + 2000, { trades: tr }), c);
  assert.notEqual(R.rcViewC({ mode: 'dry' }, NOW + 61e3, { trades: tr }), c);
  // 요약 승률은 7일 이긴 수로 (예전 서버 4칸이면 줄에서 셈)
  const h = R.rcCardHtml(R.rcIn(JSON.parse(JSON.stringify(R.rcSlim(c)))));
  assert.match(h, /승률 67%/);
  const old = R.rcSlim(c); old.top = old.top.slice(0, 4);
  assert.match(R.rcCardHtml(R.rcIn(JSON.parse(JSON.stringify(old)))), /승률 67%/);
});
