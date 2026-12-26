// 👔 v228.68 승우 모델 고르기에 Haiku (aceHk 와 같이 움직임)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { formDefault } from '../../app/js/settingsui.js';
const rd = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');
test('👔 승우 칸에 Haiku · 기본 · 저장은 aceHk 로', () => {
  assert.match(rd('index.html'), /<select name="am-ACE"><option value="hk">Haiku 5\.5/);
  assert.equal(formDefault('am-ACE'), 'hk');
  assert.equal(formDefault('am-ACE', { aceHk: 'off', agentModels: { ACE: 'claude-fable-5-2' } }), 'claude-fable-5-2');
  const m = rd('js/main.js');
  assert.match(m, /if \(f\.elements\['am-ACE'\] && c\.aceHk !== 'off'\) f\.elements\['am-ACE'\]\.value = 'hk'/);
  assert.match(m, /\['hk', 'stf'\]\.includes\(f\.elements\['am-' \+ a\]\.value\) \? \(S\.settings\(\)\.agentModels/, "'hk' 는 모델 칸에 안 들어감 (🧠 v228.76 'stf' 도)");
  assert.match(m, /hk\.value = am\.value === 'hk' \? 'on' : 'off'/);
});
