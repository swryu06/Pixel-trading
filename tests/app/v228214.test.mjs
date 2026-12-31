import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), B = await import('../../app/js/buystr.js'), SN = await import('../../app/js/safetynet.js'), CL = await import('../../app/js/codelane.js');
const now = Date.parse('2026-12-31T05:00:00Z'), on = o => ({ conf50: 'on', ...o });
const reset = () => { mem.clear(); B.bsReset(); SN.snReset(); };
test('🎚 문턱 50까지만: 신중·자동 맞춤 위로 안 올라감 · 다른 숫자는 그대로 · 끔 = 예전', () => {
  reset(); assert.equal(S.DEFAULT_SETTINGS.conf50, 'on');
  const a = B.bsKnobs(on({ buyStrength: 'safe' }), { now }), b = B.bsKnobs({ conf50: 'off', buyStrength: 'safe' }, { now });
  assert.equal(a.conf, 50); assert.equal(b.conf, 60); assert.deepEqual([a.ev, a.loss, a.cons], [b.ev, b.loss, b.cons], '기대·손실 한도·합의 그대로');
  assert.match(B.bsLine(a), /확신도 문턱 50 \(⚙ 50까지만\)/);
  const up = { thr: 55, n: 60, base: 50 }; assert.equal(B.bsKnobs(on({ buyStrength: 'normal' }), { now, cs: up }).conf, 50); assert.equal(B.bsKnobs({ buyStrength: 'normal' }, { now, cs: up }).conf, 55);
  assert.equal(B.bsKnobs(on({ buyStrength: 'normal' }), { now, cs: { thr: 45, n: 60, base: 50 } }).conf, 45, '더 낮은 값은 그대로'); assert.equal(B.bsKnobs(on({ buyStrength: 'aggr' }), { now }).conf, 45);
});
test('🛡 안전망 켜진 날은 60 그대로 · 📐 코드 매수 기준은 안 바뀜 · 화면 연결', () => {
  reset(); S.save(SN.SN.key, { day: B.kstDay(now), on: true }); SN.snReset();
  assert.equal(B.bsKnobs(on({ buyStrength: 'normal' }), { now }).conf, 60); assert.equal(SN.snOn(now), true);
  reset(); const src = readFileSync(new URL('../../app/js/codelane.js', import.meta.url), 'utf8'); assert.match(src, /fin\(k\?\.conf0\) \? k\.conf0/); assert.ok(CL);
  const html = readFileSync(new URL('../../app/index.html', import.meta.url), 'utf8'); assert.match(html, /name="conf50"/);
});
