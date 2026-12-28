// v226.30: 📡 지훈 작동 불빛 (보유 감시 🟢 · 보유 없음 🟡 · 멈춤/가격 끊김 🔴) · 보기만 · 요청 0 · 매매 그대로
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const W = await import('../../app/js/wlight.js');
const DU = await import('../../app/js/deskui.js');
const { Engine } = await import('../../app/js/engine.js');
const { Office } = await import('../../app/js/office.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const N = 1e12;
const P = (name, ago) => ({ m: 'KRW-' + name, name, at: ago == null ? 0 : N - ago });

test('📡 순수 불빛: 🟢 보유 감시 · 🟡 보유 없음 · 🔴 근무 전', () => {
  assert.deepEqual(W.watchLight({ now: N, running: false, pos: [P('A', 1e3)] }), { k: 'r', t: '🔴 지훈: 근무 전' });
  assert.deepEqual(W.watchLight({ now: N, running: true, pos: [] }), { k: 'y', t: '🟡 지훈: 보유 코인 없음' });
  assert.deepEqual(W.watchLight({ now: N, running: true, pos: [P('A', 1e3), P('B', 20e3), P('C', 30e3)] }), { k: 'g', t: '🟢 지훈: 보유 3개 감시 중' });
});

test('🔴 가격 끊김: 한 코인이라도 30초 넘으면 빨강 · 가장 오래된 코인 이름 · 여러 개면 외 n개', () => {
  assert.deepEqual(W.watchLight({ now: N, running: true, pos: [P('BTC', 2e3), P('엑스알피', 45e3)] }), { k: 'r', t: '🔴 지훈: 엑스알피 가격 45초째 안 들어옴' });
  const l = W.watchLight({ now: N, running: true, pos: [P('A', 40e3), P('B', 5 * 60e3), P('C', 1e3)] });
  assert.equal(l.k, 'r'); assert.equal(l.t, '🔴 지훈: B 가격 5분째 안 들어옴 (외 1개)');
  assert.equal(W.watchLight({ now: N, running: true, pos: [P('A', null)] }).t, '🔴 지훈: A 가격이 아직 안 들어옴');
  assert.equal(W.watchLight({ now: N, running: true, pos: [P('A', 31e3)], grace: true }).k, 'y', '따라잡는 중엔 가짜 빨강 없음');
  assert.match(W.watchLight({ now: N, running: true, pos: [P('A', 31e3)], grace: true }).t, /따라잡는 중/);
  assert.equal(W.watchLight({ now: N, running: false, pos: [], grace: true }).k, 'r', '근무 전은 따라잡기와 상관없이 빨강');
});

function engine() {
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  e.st.positions = []; e.rtLive = () => null;
  return e;
}

test('📡 엔진 불빛: 근무 전 🔴 → 보유 없음 🟡 → 보유·가격 신선 🟢 → 끊김 🔴 · 중복 코인 한 번', () => {
  mem.clear(); const e = engine(), t = Date.now();
  assert.equal(e.watchLightNow(t).k, 'r');
  e.timer = 1;
  assert.equal(e.watchLightNow(t + 1e3).k, 'y');
  e.st.positions = [{ market: 'KRW-XRP', name: '엑스알피' }, { market: 'KRW-XRP', name: '엑스알피' }, { market: 'KRW-ETH', name: '이더리움' }];
  e.pxAt = { 'KRW-XRP': { src: 'ws', at: t + 1e3 }, 'KRW-ETH': { src: 'rest', at: t + 1e3 } };
  // 막 켠 직후 10초는 따라잡기 · 그 뒤 1초 그리기 틱
  for (let s = 2; s <= 12; s++) e.watchLightNow(t + s * 1e3);
  let l = e.watchLightNow(t + 13e3); assert.equal(l.k, 'g', l.t); assert.equal(l.t, '🟢 지훈: 보유 2개 감시 중');
  for (let s = 14; s <= 46; s++) { e.pxAt['KRW-ETH'].at = t + s * 1e3; l = e.watchLightNow(t + s * 1e3); }
  assert.equal(l.k, 'r'); assert.equal(l.t, '🔴 지훈: 엑스알피 가격 45초째 안 들어옴');
  e.rtLive = () => ({ fresh: m => m === 'KRW-XRP' }); // 실시간이 살아 있으면 신선
  assert.equal(e.watchLightNow(t + 47e3).k, 'g');
  e.timer = null; assert.equal(e.watchLightNow(t + 48e3).t, '🔴 지훈: 근무 전');
});

test('📱 화면 다시 켬: 그리기가 10초 넘게 멈췄다 오면 10초 동안 🟡 따라잡기 (가짜 빨강 없음) · 그 뒤에도 낡으면 🔴', () => {
  mem.clear(); const e = engine(), t = Date.now();
  e.timer = 1; e.st.positions = [{ market: 'KRW-A', name: '에이' }]; e.pxAt = { 'KRW-A': { at: t } };
  for (let s = 0; s <= 15; s++) e.watchLightNow(t + s * 1e3);
  assert.equal(e.watchLightNow(t + 16e3).k, 'g');
  // 화면 꺼짐 5분 (그리기 틱 없음) → 다시 켬: 가격은 5분 전
  const back = t + 316e3;
  let l = e.watchLightNow(back); assert.equal(l.k, 'y', l.t); assert.match(l.t, /따라잡는 중/);
  assert.equal(e.watchLightNow(back + 5e3).k, 'y');
  assert.equal(e.watchLightNow(back + 9e3).k, 'y');
  l = e.watchLightNow(back + 11e3); assert.equal(l.k, 'r', '따라잡기 끝나도 가격이 안 오면 진짜 빨강'); assert.match(l.t, /에이 가격 5분째/);
  // 첫 점검 뒤 가격이 들어오면 🟢
  e.pxAt['KRW-A'].at = back + 11e3; assert.equal(e.watchLightNow(back + 12e3).k, 'g');
  // gapBusy(꺼진 동안 따라잡기 중) · resumeAt 도 따라잡기로 봄
  e.gapBusy = true; assert.equal(e.watchLightNow(back + 60e3).k, 'y'); e.gapBusy = false;
  for (let s = 61; s < 100; s++) e.watchLightNow(back + s * 1e3); // 1초 그리기 틱 (그리기 멈춤 아님)
  e.resumeAt = back + 100e3; assert.equal(e.watchLightNow(back + 100e3).k, 'y');
  for (let s = 101; s <= 109; s++) assert.equal(e.watchLightNow(back + s * 1e3).k, 'y');
  assert.equal(e.watchLightNow(back + 111e3).k, 'r');
});

test('🖼 사무실 · 3D · 카드 · 자료 창 연결 (같은 색·같은 자리)', () => {
  const off = read('app/js/office.js'), o3 = read('app/js/office3d.js'), main = read('app/js/main.js');
  assert.match(off, /lightOf\(k\) \{ return k === 'DESK' \? this\.deskLight \|\| '' : k === 'WATCH' \? this\.watchLight \|\| '' : ''; \}/);
  assert.match(off, /const lt = DK_LT\[this\.lightOf\(k\)\]; if \(lt\) \{ R\(c, OL, bx \+ w \+ 1, by - 6, 7, 7\); R\(c, lt, bx \+ w \+ 2, by - 5, 5, 5\); \}/);
  assert.match(o3, /const dot = DK_DOT\[o\.lightOf\?\.\(k\)\]/);
  assert.match(main, /function watchLt\(\) \{ try \{ const l = srvLt\('WATCH'\) \|\| engine\.watchLightNow\?\.\(\) \|\| null; office\.watchLight = l\?\.k \|\| ''; return l; \}/);
  assert.match(main, /k === 'WATCH' \? watchLt\(\) : null/);
  assert.match(main, /office\.deskLight = office\.watchLight = 'r'/);
  assert.match(main, /k === 'WATCH' \? deskLightHtml\(watchLt\(\), esc\)/);
  assert.match(DU.deskLightHtml({ k: 'g', t: '🟢 지훈: 보유 3개 감시 중' }), /dklight dk-g.*지훈: 보유 3개 감시 중/);
  // 사무실 lightOf 동작 (유진 · 지훈만 · 나머지는 점 없음)
  const o = { deskLight: 'g', watchLight: 'r' }, lo = k => Office.prototype.lightOf.call(o, k);
  assert.equal(lo('DESK'), 'g'); assert.equal(lo('WATCH'), 'r'); assert.equal(lo('ACE'), '');
  o.watchLight = undefined; assert.equal(lo('WATCH'), '');
});

test('📦 버전 · 서비스 워커 · README', () => {
  const sw = read('app/sw.js');
  assert.match(sw, /^const V = 'pt-v228\.152';$/m); assert.match(sw, /'js\/wlight\.js'/);
  assert.match(read('app/js/update.js'), /APP_V = 'v228\.152'/);
  assert.match(read('app/README.md'), /## 📡 v226\.30: 지훈 작동 불빛/);
  assert.match(read('app/js/engine.js'), /Object\.assign\(Engine\.prototype, wlMethods\)/);
  assert.doesNotMatch(read('app/js/wlight.js'), /fetch\(|api\.|broker|sell|buy/, '요청·매매 없음');
});

test('🔧 고침 1: 보기만 창은 가격을 안 받으니 🟡 보기만 (가짜 빨강 없음) · 근무 전은 그대로 🔴', () => {
  assert.deepEqual(W.watchLight({ now: N, running: true, ro: true, pos: [P('엑스알피', null)] }), { k: 'y', t: '🟡 지훈: 보기만 창 (다른 창이 감시 중)' });
  assert.equal(W.watchLight({ now: N, running: true, ro: true, pos: [P('A', 90e3)] }).k, 'y');
  assert.equal(W.watchLight({ now: N, running: false, ro: true, pos: [] }).k, 'r');
  mem.clear(); const e = engine(), t = Date.now();
  e.timer = 1; e.roOn = true; e.st.positions = [{ market: 'KRW-XRP', name: '엑스알피' }];
  for (let s = 0; s <= 20; s++) { const l = e.watchLightNow(t + s * 1e3); assert.equal(l.k, 'y', l.t); assert.doesNotMatch(l.t, /안 들어옴/); }
  e.roOn = false; e.deskRO = () => false;
  for (let s = 21; s <= 30; s++) e.watchLightNow(t + s * 1e3);
  assert.equal(e.watchLightNow(t + 31e3).t, '🔴 지훈: 엑스알피 가격이 아직 안 들어옴', '이어받은 뒤에도 가격이 안 오면 진짜 빨강');
});

test('🔧 고침 1: 따라잡기 이유는 실제 이유대로 (근무 막 켬 · 화면 다시 켬 · 꺼진 동안 점검 중)', () => {
  assert.equal(W.watchLight({ now: N, running: true, grace: true, pos: [P('A', null)] }).t, '🟡 지훈: 보유 1개 가격 따라잡는 중');
  mem.clear(); const e = engine(), t = Date.now();
  e.timer = 1; e.st.positions = [{ market: 'KRW-A', name: '에이' }];
  assert.equal(e.watchLightNow(t).t, '🟡 지훈: 보유 1개 가격 따라잡는 중 (근무 막 켬)');
  e.pxAt = { 'KRW-A': { at: t } }; for (let s = 1; s <= 15; s++) e.watchLightNow(t + s * 1e3);
  assert.equal(e.watchLightNow(t + 316e3).t, '🟡 지훈: 보유 1개 가격 따라잡는 중 (화면 다시 켬)');
  e.gapBusy = true; assert.equal(e.watchLightNow(t + 317e3).t, '🟡 지훈: 보유 1개 가격 따라잡는 중 (꺼진 동안 점검 중)');
});

test('🔧 고침 1: 카드는 말풍선만으로 불빛을 안 가림 (일하는 중·매도 회의 때만)', () => {
  const main = read('app/js/main.js');
  assert.match(main, /lt = k === 'WATCH' && \(p\?\.busy \|\| p\?\.atSell\) \? null : lt0/);
  assert.doesNotMatch(main, /s === 'work' \|\| s === 'talk'\) \? null : lt0/);
});
