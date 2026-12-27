// 🔀 v228.16: 두 줄기 합침 (origin v228.11~15 + 코인니스·🗜 스퀴즈 히스토그램·🎯 유진 완화) — 버전 하나 · 파일 다 캐시 · 두 쪽 기능 다 남음
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

test('v228.16 합침: 서비스 워커 V 와 APP_V 가 같음', () => {
  assert.match(read('app/sw.js'), /const V = 'pt-v228\.118'/);
  assert.match(read('app/js/update.js'), /export const APP_V = 'v228\.118'/);
});

test('v228.16 합침: app/js 파일이 하나도 빠짐없이 캐시 목록에 (두 줄기 새 파일 포함)', () => {
  const sw = read('app/sw.js');
  const files = readdirSync(new URL('../../app/js/', import.meta.url)).filter(f => f.endsWith('.js'));
  for (const f of files) assert.ok(sw.includes(`'js/${f}'`), f);
  for (const f of ['js/waitlive.js', 'js/bigcap.js', 'js/deskloose.js', 'js/sqzhist.js']) assert.ok(sw.includes(`'${f}'`), f);
});

test('v228.16 합침: 두 줄기 기능이 다 엔진·화면에 남음', () => {
  const main = read('app/js/main.js'), engine = read('app/js/engine.js');
  assert.match(main, /from '\.\/waitlive\.js'/); // origin v228.14
  assert.match(read('app/js/chart.js'), /from '\.\/waitlive\.js'/);
  assert.match(read('app/js/agents.js'), /from '\.\/bigcap\.js'/); // origin v228.13 대형 코인 승우
  assert.match(read('app/js/desk.js'), /from '\.\/deskloose\.js'/); // 이 줄기 v228.13 유진 완화
  assert.match(engine, /from '\.\/sqzhist\.js'/); // 이 줄기 v228.12 🗜
  assert.match(read('app/js/news.js'), /CN_FEED = \{ name: '코인니스'/); // 이 줄기 v228.11 코인니스
  const readme = read('app/README.md');
  assert.doesNotMatch(readme, /^(<<<<<<<|=======|>>>>>>>)/m);
  for (const h of ['## 🔀 v228.16', '## 🔧 v228.14', '## 🎯 v228.13', '## 🗜 v228.12', '## 💾 v228.15']) assert.ok(readme.includes(h), h);
});
