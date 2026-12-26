// 👔 v228.68 승우 모델 고르기에 Haiku (aceHk 와 같이 움직임)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { formDefault } from '../../app/js/settingsui.js';
const rd = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');
test('👔 승우 칸에 Haiku · 기본 · 저장은 aceHk 로', () => {
  assert.match(rd('index.html'), /<select name="am-ACE"><option value="hk">Haiku\+Sonnet/);
  assert.equal(formDefault('am-ACE'), 'hk');
  assert.equal(formDefault('am-ACE', { aceHk: 'off', agentModels: { ACE: 'claude-fable-5-2' } }), 'claude-fable-5-2');
  const m = rd('js/main.js');
  assert.match(m, /if \(f\.elements\['am-ACE'\] && c\.aceHk !== 'off'\) f\.elements\['am-ACE'\]\.value = 'hk'/);
  assert.match(m, /\['hk', 'stf'\]\.includes\(f\.elements\['am-' \+ a\]\.value\) \? \(S\.settings\(\)\.agentModels/, "'hk' 는 모델 칸에 안 들어감 (🧠 v228.76 'stf' 도)");
  assert.match(m, /hk\.value = am\.value === 'hk' \? 'on' : 'off'/);
});
test('🔀 v228.79 승우 칸 hk = Haiku+Sonnet 섞어 쓰기 (값 hk 그대로 · 설정 읽기·저장 그대로)', () => {
  const h = rd('index.html'), sel = h.match(/<select name="am-ACE">([\s\S]*?)<\/select>/)[1];
  assert.match(sel, /^<option value="hk">Haiku\+Sonnet \(기본 · v228\.79 · 코드 점수 1\.5 아래 Haiku 아주 깊게 · 1\.5 이상 Sonnet 5\.6 보통 · 손해면 3일 Fable\)<\/option>/);
  assert.equal((sel.match(/value="hk"/g) || []).length, 1);
  assert.equal(formDefault('am-ACE'), 'hk');
  assert.equal(formDefault('am-ACE', { aceHk: 'on', agentModels: { ACE: 'claude-fable-5-2' } }), 'hk');
  const m = rd('js/main.js');
  assert.match(m, /\['hk', 'stf'\]\.includes\(f\.elements\['am-' \+ a\]\.value\) \? \(S\.settings\(\)\.agentModels/, "'hk' 는 모델 칸에 안 들어감 (Fable 그대로 · 되돌릴 때 씀 · 🔀 v228.80 합침: 🧠 'stf' 도)");
});
