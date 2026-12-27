// 🔧 v228.7: 승우 짧은 답 규칙이 summary 에 확신 숫자를 적게 해도 📏 숫자 근거 깎기(aceGround)가 그대로 걸리게
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const NG = await import('../../app/js/numground.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

test('📏 summary 에 "확신 72%" 만 있는 BUY 는 숫자 근거 없음(bare)으로 판정 · 그림자 값 기록', () => {
  NG.ngSetLive(false);
  const g = NG.aceGround({ decision: 'BUY', confidence: 72, summary: '매수 · 확신 72%', premortem: '', risk_evidence: '' });
  assert.equal(g.a.ng, 'bare');
  assert.equal(NG.aceGround({ decision: 'BUY', confidence: 72, summary: '매수 · 확신 72% · 흐름이 좋아 보임' }).a.ng, 'vague', '느낌 말'); assert.equal(g.a.ngShadow, 61); assert.equal(g.cut, null);
  for (const s of ['매수 확신도 72', '확신: 72%', 'confidence 72', '매수 확신 72.5%', 'Conviction=80%'])
    assert.notEqual(NG.aceGround({ decision: 'BUY', confidence: 72, summary: `${s} 좋아 보임` }).a.ng, 0, s);
});

test('📏 켜졌을 때: 확신 숫자만 있는 BUY 는 50 쪽으로 깎임 · 진짜 근거 숫자가 있으면 그대로', () => {
  NG.ngSetLive(true);
  try {
    const g = NG.aceGround({ decision: 'BUY', confidence: 72, summary: '매수 · 확신 72%', premortem: '' });
    assert.deepEqual(g.cut, { from: 72, to: 61, why: '근거 없음' }); assert.equal(g.a.confidence, 61);
    const ok = NG.aceGround({ decision: 'BUY', confidence: 72, summary: '매수 · 확신 72% · 5분 거래대금 2.1배', premortem: '꺾이면 실패' });
    assert.equal(ok.cut, null); assert.equal(ok.a.ng, 0); assert.equal(ok.a.confidence, 72);
    const pm = NG.aceGround({ decision: 'BUY', confidence: 72, summary: '확신 72%', premortem: 'RSI 71 넘으면 실패' });
    assert.equal(pm.a.ng, 0, 'premortem 숫자는 근거');
  } finally { NG.ngSetLive(false); }
});

test('✂ 승우 짧은 답 규칙: summary 에 확신을 적으라고 하지 않음 · 버전 v228.7', () => {
  const ag = read('app/js/agents.js');
  assert.ok(!/결론·확신·이유/.test(ag));
  assert.match(ag, /확신 숫자는 confidence 에만/);
  assert.match(read('app/sw.js'), /^const V = 'pt-v228\.139';$/m);
  assert.match(read('app/js/update.js'), /APP_V = 'v228\.139'/);
  assert.match(read('app/sw.js'), /'js\/fabtier\.js'/);
});
