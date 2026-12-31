// ☁️ v228.1 서버 모드: 유진·지훈 불빛은 서버 상태로 (이 폰은 근무를 안 켜서 가짜 🔴 '근무 전' 이 떴음)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const src = read('app/js/main.js');
const body = src.slice(src.indexOf('function srvLt(who) {'), src.indexOf('function deskLt()'));
const mk = viewer => new Function('viewer', body + '\nreturn srvLt;')(viewer);
const V = (o = {}) => ({ on: true, V: { M: { run: {}, pos: [], snapAt: 1, ...o.M }, ...o.V } });

test('☁️ 서버 모드 불빛: 서버 근무 중이면 빨강 아님 · 보유 있으면 지훈 🟢 · 없으면 🟡 · 새 매수 멈춤이면 유진 🟡', () => {
  let f = mk(V({ M: { run: { on: true }, pos: [{ m: 'KRW-XRP' }] } }));
  assert.equal(f('WATCH').k, 'g'); assert.match(f('WATCH').t, /서버가 보유 1개 감시 중/);
  assert.equal(f('DESK').k, 'g');
  f = mk(V({ M: { run: { on: true } } }));
  assert.equal(f('WATCH').k, 'y'); assert.match(f('WATCH').t, /보유 코인 없음/);
  f = mk(V({ M: { run: { on: true, kill: true } } }));
  assert.equal(f('DESK').k, 'y'); assert.match(f('DESK').t, /새 매수 멈춤/);
});
test('☁️ 서버 근무 꺼짐이면 🔴 서버 근무 전 · 연결 끊김·첫 화면 전이면 🟡 확인 중 · 서버 모드 아니면 null (이 폰 불빛 그대로)', () => {
  assert.equal(mk(V())('DESK').k, 'r'); assert.match(mk(V())('WATCH').t, /서버 근무 전/);
  assert.equal(mk(V({ V: { lostAt: 5 }, M: { run: { on: true } } }))('WATCH').k, 'y');
  assert.equal(mk(V({ M: { run: { on: true }, snapAt: 0 } }))('DESK').k, 'y');
  assert.equal(mk({ on: false, V: {} })('DESK'), null);
  assert.equal(mk(null)('DESK'), null);
  assert.match(src, /function deskLt\(\) \{ try \{ const l = srvLt\('DESK'\) \|\| engine\.deskLightNow/);
  assert.match(src, /function watchLt\(\) \{ try \{ const l = srvLt\('WATCH'\) \|\| engine\.watchLightNow/);
  assert.match(src, /if \(!e\.timer && !srvLt\('DESK'\)\) office\.deskLight = office\.watchLight = 'r';/);
  assert.match(read('app/sw.js'), /^const V = 'pt-v228\.241';$/m);
});
