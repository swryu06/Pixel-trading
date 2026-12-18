// 💾 폰 저장소가 꽉 찼을 때: 큰 기록을 줄여 새 대화·거래가 계속 저장되고, 옛 값이 읽히지 않음
import test from 'node:test';
import assert from 'node:assert/strict';

test('저장소 용량 초과: 큰 기록을 절반 줄이고 다시 저장, 그래도 안 되면 메모리의 최신 값을 읽음', async () => {
  const data = new Map(); let cap = 6000;
  const used = () => [...data.values()].reduce((s, v) => s + v.length, 0);
  globalThis.localStorage = {
    getItem: k => data.has(k) ? data.get(k) : null,
    setItem: (k, v) => { const before = data.get(k); data.set(k, String(v)); if (used() > cap) { if (before == null) data.delete(k); else data.set(k, before); throw Object.assign(new Error('quota'), { name: 'QuotaExceededError' }); } },
    removeItem: k => data.delete(k),
  };
  const S = await import('../../app/js/store.js?quota');
  data.set('pt.simcal', JSON.stringify(Array.from({ length: 100 }, (_, i) => ({ i, pad: 'x'.repeat(40) }))));
  for (let i = 0; i < 40; i++) S.append('console', { who: 'BLITZ', text: '익절 ' + i + ' ' + 'y'.repeat(30) });
  const c = S.load('console', []);
  assert.equal(c.at(-1).text.startsWith('익절 39'), true, '마지막 대화가 읽혀야 함');
  assert.ok(S.storeIssue.quota > 0);
  assert.ok(JSON.parse(data.get('pt.simcal')).length < 100, 'SIM 채점 기록을 줄임');
  // 줄일 게 없을 만큼 꽉 차면: 메모리 값이 옛 값보다 먼저
  cap = used();
  data.set('pt.simcal', '[]');
  S.save('lessons', [{ text: 'z'.repeat(5000) }]);
  assert.equal(S.load('lessons', []).length, 1);
  delete globalThis.localStorage;
});
