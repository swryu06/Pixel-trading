// 💾 폰 저장소가 꽉 찼을 때: 화면용 기록(대화·회의·결재)부터 줄이고, 예측·시완 채점은 바닥(800·1000건) 밑으로 안 줄임.
//  보유 기록(state)을 못 저장하면 새로 안 삼 · 📏 카드용 저장 공간 · 줄인 횟수는 폰에 남음
import test from 'node:test';
import assert from 'node:assert/strict';

// 글자 수로 용량을 재는 가짜 localStorage (cap 을 넘으면 QuotaExceededError)
function fakeLS(data, capOf) {
  const used = () => [...data.values()].reduce((s, v) => s + v.length, 0);
  return {
    used,
    get length() { return data.size; }, key: i => [...data.keys()][i] ?? null,
    getItem: k => data.has(k) ? data.get(k) : null,
    setItem: (k, v) => { const before = data.get(k); data.set(k, String(v)); if (used() > capOf()) { if (before == null) data.delete(k); else data.set(k, before); throw Object.assign(new Error('quota'), { name: 'QuotaExceededError' }); } },
    removeItem: k => data.delete(k),
  };
}

test('저장소 용량 초과: 회의·대화 같은 화면용 기록의 오래된 쪽부터 줄이고, 시완 채점은 바닥 밑이면 안 줄임, 그래도 안 되면 메모리의 최신 값', async () => {
  const data = new Map(); let cap = Infinity;
  const fake = fakeLS(data, () => cap);
  globalThis.localStorage = fake;
  const S = await import('../../app/js/store.js?quota');
  data.set('pt.simcal', JSON.stringify(Array.from({ length: 100 }, (_, i) => ({ i, pad: 'x'.repeat(40) }))));
  data.set('pt.meetings', JSON.stringify(Array.from({ length: 20 }, (_, i) => ({ i, name: '회의', lines: 'z'.repeat(200) }))));
  cap = fake.used() + 1500;
  for (let i = 0; i < 40; i++) S.append('console', { who: 'BLITZ', text: '익절 ' + i + ' ' + 'y'.repeat(30) });
  const c = S.load('console', []);
  assert.equal(c.at(-1).text.startsWith('익절 39'), true, '마지막 대화가 읽혀야 함');
  assert.ok(S.storeIssue.quota > 0);
  const ms = JSON.parse(data.get('pt.meetings'));
  assert.ok(ms.length < 20, '회의 기록을 줄임');
  assert.equal(ms.at(-1).i, 19, '최근 회의는 남김 (오래된 쪽부터)');
  assert.equal(JSON.parse(data.get('pt.simcal')).length, 100, '시완 채점은 바닥(1000건) 밑이라 안 줄임');
  const q = JSON.parse(data.get('pt.quotaLog'));
  assert.ok(q.cut > 0 && q.learn === 0 && q.lastKey === 'meetings', '줄인 횟수가 폰에 남음');
  assert.equal(S.storeIssue.stateFail, 0);
  // 줄일 게 없을 만큼 꽉 차면: 메모리 값이 옛 값보다 먼저
  cap = fake.used();
  S.save('lessons', [{ text: 'z'.repeat(5000) }]);
  assert.equal(S.load('lessons', []).length, 1);
  assert.deepEqual(S.storeUsage().mem.includes('lessons'), true, '📏 카드에 메모리에만 있는 기록 표시');
  delete globalThis.localStorage;
});

test('학습 기록은 화면용 기록이 없을 때만, 바닥(예측 800 · 시완 1000)까지만 · 예측은 직원 줄 먼저 · 점수판은 마지막 (v178)', async () => {
  const data = new Map(); let cap = Infinity;
  const fake = fakeLS(data, () => cap);
  globalThis.localStorage = fake;
  const S = await import('../../app/js/store.js?learnfloor');
  const preds = Array.from({ length: 1200 }, (_, i) => ({ i, src: i % 4 === 0 ? 'DIANA' : 'TEAM', at: String(i).padStart(5, '0') }));
  data.set('pt.preds', JSON.stringify(preds));
  data.set('pt.simcal', JSON.stringify(Array.from({ length: 1100 }, (_, i) => ({ i }))));
  cap = fake.used() + 100;
  S.save('lessons', [{ text: 'q'.repeat(30000) }]); // 큰 값: 학습 기록을 바닥까지 줄여도 안 들어감 → 메모리
  const p = JSON.parse(data.get('pt.preds')), sc = JSON.parse(data.get('pt.simcal'));
  // 🛡 v178: 예측은 직원 줄을 먼저 줄이고 점수판은 800 까지만 (점수판 근거를 가장 오래 지킴) → 점수판 800 + 재윤 30
  assert.ok(p.length >= 800 && p.length <= 830, `예측은 800건 밑으로 안 줄임 (${p.length})`);
  assert.equal(sc.length, 1000, '시완 채점은 1000건 밑으로 안 줄임');
  assert.equal(p.at(-1).i, 1199, '최근 예측은 남김');
  const diana = p.filter(x => x.src === 'DIANA').length;
  assert.equal(diana, 30, `재윤 줄은 점수판보다 먼저 줄임 (${diana})`);
  assert.equal(p.filter(x => x.src === 'TEAM').length, 800, '점수판은 800 까지만 줄임');
  assert.ok(p.every((x, k) => k === 0 || x.i > p[k - 1].i), '순서 그대로');
  assert.ok(S.quotaLog().learn >= 2);
  assert.equal(S.load('lessons', []).length, 1);
  delete globalThis.localStorage;
});

test('보유 기록(state)을 못 저장하면 stateFail → 새로 안 삼, 공간이 나면 풀림', async () => {
  const data = new Map(); let cap = Infinity;
  const fake = fakeLS(data, () => cap);
  globalThis.localStorage = fake;
  const S = await import('../../app/js/store.js?statefail');
  S.saveState({ ...S.DEFAULT_STATE, positions: [{ id: 'old' }] });
  cap = fake.used() + 10;
  const t0 = Date.now();
  S.saveState({ ...S.DEFAULT_STATE, positions: [{ id: 'new', market: 'KRW-XRP', pad: 'p'.repeat(500) }] });
  assert.ok(S.storeIssue.stateFail >= t0, '보유 기록 저장 실패');
  assert.equal(JSON.parse(data.get('pt.state')).positions[0].id, 'old', '옛 보유 기록은 지우지 않음');
  assert.equal(S.state().positions[0].id, 'new', '앱이 켜져 있는 동안은 최신 값');
  const u = S.storeUsage();
  assert.ok(u.stateFail && u.keys.some(k => k.k === 'state' && k.bytes > 0) && u.quota === 5 * 1024 * 1024);
  cap = Infinity;
  S.saveState(S.state());
  assert.equal(S.storeIssue.stateFail, 0, '저장되면 풀림');
  delete globalThis.localStorage;
});

test('엔진: 보유 기록 저장 실패 중이면 새로 안 삼', async () => {
  const S = await import('../../app/js/store.js');
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, breadth: false, btcGuard: false });
  e.st.kill = false; e.st.positions = []; e.st.cash = 1e6;
  const ph = { phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } };
  S.storeIssue.stateFail = Date.now();
  try { assert.match(e.block(ph, 'KRW-Z'), /저장 공간이 꽉 차/); } finally { S.storeIssue.stateFail = 0; }
  assert.doesNotMatch(e.block(ph, 'KRW-Z') || '', /저장 공간/);
});

test('저장 바이트: 한글이 섞이면 글자당 2바이트 (아이폰 WebKit)', async () => {
  const S = await import('../../app/js/store.js');
  assert.equal(S.strBytes('abc'), 3);
  assert.equal(S.strBytes('ab리플'), 8);
});

test('꽉 찬 채 대화(화면용)를 저장하면 대화 자신부터 줄임 · 예측을 저장하면 예측 자신을 바닥까지 줄여 저장 (통째로 지우지 않음)', async () => {
  const data = new Map(); let cap = Infinity;
  const fake = fakeLS(data, () => cap);
  globalThis.localStorage = fake;
  const S = await import('../../app/js/store.js?ownshrink');
  data.set('pt.preds', JSON.stringify(Array.from({ length: 1500 }, (_, i) => ({ i, src: i % 10 ? 'TEAM' : 'DIANA', pad: 'x'.repeat(30) })))); // 출처별 몫 안 (재윤 150)
  data.set('pt.console', JSON.stringify(Array.from({ length: 600 }, (_, i) => ({ who: 'W', text: 'y'.repeat(60), t: i }))));
  cap = fake.used() + 50;
  for (let i = 0; i < 20; i++) S.append('console', { who: 'W', text: '새 대화 ' + i + ' ' + 'z'.repeat(60), t: 1e9 + i });
  assert.equal(JSON.parse(data.get('pt.preds')).length, 1500, '대화 때문에 예측을 줄이지 않음');
  const c = JSON.parse(data.get('pt.console'));
  assert.ok(c.length < 600 && c.at(-1).text.startsWith('새 대화 19'), '대화는 오래된 쪽부터 줄여 폰에 저장');
  assert.equal(S.storeUsage().mem.includes('console'), false);
  assert.ok(S.quotaLog().cut > 0 && S.quotaLog().learn === 0 && S.quotaLog().lastKey === 'console');
  // 화면용 기록이 모자라고 예측 저장이 넘치면: 예측 자신을 출처별 비율로 줄여 저장 (예전: 폰에서 통째로 지움 → 앱 다시 켜면 0건)
  data.set('pt.console', '[]');
  cap = fake.used() + 50;
  const ps = S.load('preds', []);
  S.append('preds', { i: 1500, src: 'TEAM', pad: 'n'.repeat(4000) });
  const p = JSON.parse(data.get('pt.preds'));
  assert.ok(p.length >= 800 && p.length < 1500, `예측은 바닥(800) 위에서 줄여 저장 (${p.length})`);
  assert.equal(p.at(-1).i, 1500, '새 예측도 폰에 저장됨');
  assert.ok(p.filter(x => x.src === 'TEAM').length > p.filter(x => x.src === 'DIANA').length * 2, '출처별 비율로');
  assert.equal(S.storeUsage().mem.includes('preds'), false);
  assert.ok(S.quotaLog().learn > 0 && S.quotaLog().lastKey === 'preds');
  assert.ok(ps.length === 1500);
  delete globalThis.localStorage;
});
