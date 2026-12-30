// 💸 v228.203 승우: 손해여도 Fable 로 안 돌아감
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i], get length() { return mem.size; } };
const H = { ...await import('../../app/js/acehk.js'), ...await import('../../app/js/acefab.js') }, S = await import('../../app/js/store.js');
const DAY = 864e5, T0 = Date.parse('2026-12-20T00:00:00Z');
const seed = () => { mem.clear(); const T = []; for (let i = 0; i < 10; i++) { const at = T0 + i * 3600e3; H.ahMark({ m: 'KRW-A', mno: i + 1, e: 's' }, at); T.push({ mode: 'live', pct: -1, mno: i + 1, market: 'KRW-A', at: new Date(at).toISOString() }); } return T; };
test('💸 기본값 끔 · 예전에 저장한 설정에도 적용 · 결재 규칙은 켬 그대로', () => {
  assert.equal(S.DEFAULT_SETTINGS.aceFab, 'off'); mem.clear(); mem.set('pt.settings', JSON.stringify({ aceHk: 'on', mode: 'live' })); const c = S.settings(); assert.equal(c.aceFab, 'off'); assert.equal(H.ahUse(c), true);
});
test('💸 10건 손해: 끔이면 안 돌아감 · 켬이면 예전처럼 3일 Fable', () => {
  const now = T0 + DAY; let T = seed(); assert.equal(H.ahTick({ aceFab: 'off' }, T, now), null); assert.equal(H.ahUse({ aceFab: 'off' }, now), true);
  T = seed(); assert.ok(H.ahTick({ aceFab: 'on' }, T, now)?.until); assert.equal(H.ahUse({ aceFab: 'on' }, now), false);
});
test('💸 이미 쉬는 중이면 점검 전이라도 바로 싼 모델 · 점검 때 한 번 말하고 끝냄', () => {
  const now = T0 + DAY, c = { aceFab: 'off' }, T = seed(); S.save(H.AH.st, { ph: 'rest', until: now + 2 * DAY });
  assert.equal(H.ahUse(c, now), true); assert.equal(H.ahPick({ cs: 2 }).model, 'claude-sonnet-5-6'); assert.equal(H.ahPick({ cs: 1.2 }).model, 'claude-haiku-5-5');
  assert.ok(!/쉬는 중|일 Fable/.test(H.ahLine(c, T, now))); assert.ok(!/Fable 결재/.test(H.ahCard(c, T, now)));
  assert.match(H.ahLine(c, T, now), /손해여도 Fable 안 씀$/); assert.match(H.ahHtml(c, T, now), /^<p class="note acehk">.*손해여도 Fable 안 씀<\/p>$/); assert.match(H.ahLine({ aceFab: 'on' }, T, now), /쉬는 중/);
  assert.match(H.ahLine(c, T, now, { ph: 'rest', until: now + DAY, n: 10, sum: -5 }), /10건 합계 -5%.*손해여도/); // 서버 값
  assert.match(H.ahTick(c, T, now).say, /돌아왔어요/); assert.equal(H.ahState().ph, 'on'); assert.equal(H.ahTick(c, T, now + 1), null);
  assert.equal(H.ahTick({ aceFab: 'on' }, T, now + 2), null, '다시 켜도 예전 손해로 바로 안 돌아감');
});
test('💸 승우 섞어 쓰기를 직접 끈 설정은 그대로 존중', () => { assert.equal(H.ahUse({ aceHk: 'off', aceFab: 'off' }), false); });
