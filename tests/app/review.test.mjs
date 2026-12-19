import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const R = await import('../../app/js/review.js');
const { preamble } = await import('../../app/js/agents.js');
const { splitSystem } = await import('../../app/js/llm.js');

const reset = () => { S.save('journal', []); S.save('preds', []); S.save('rules', []); S.save('review', { last: '', day: '', count: 0, log: [] }); };
// 거래 n개: 앞 k개는 1시간 하락 추세(sit) + 손실, 나머지는 수익
const mk = (n, k, t0 = Date.parse('2026-12-01T00:00:00Z')) => Array.from({ length: n }, (_, i) => ({
  at: new Date(t0 + i * 600e3).toISOString(), market: 'KRW-X' + i, name: 'X' + i, mode: 'live', pct: i < k ? -0.8 : 0.6,
  sit: i < k ? ['trend_down_1h'] : [], via: 'meet', why: i < k ? 'stop' : 'target', holdMin: 15, conf: 65,
}));

test('누적 통계 줄: 조건별 평균·나머지·차이, 수동 거래 제외', () => {
  const list = [...mk(20, 10), { at: '2026-12-02T00:00:00Z', mode: 'hand', pct: -9, sit: ['trend_down_1h'] }];
  const row = R.tradeRows(list).find(r => r.id === 'sit:trend_down_1h');
  assert.equal(row.n, 10);
  assert.equal(row.avg, -0.8);
  assert.equal(row.rest, 0.6);
  assert.equal(row.gap, -1.4);
  assert.equal(row.win, 0);
});

test('검증: 거래 10건·차이 0.25%p 미만이면 적용 안 됨 · 예측 20건·적중 차이 10%p', () => {
  assert.equal(R.verifyRow({ id: 'sit:x', n: 9, gap: -2 }).ok, false);
  assert.equal(R.verifyRow({ id: 'sit:x', n: 10, gap: 0.2 }).ok, false);
  assert.equal(R.verifyRow({ id: 'sit:x', n: 10, gap: -0.3, avg: -0.5, rest: -0.2 }).ok, true);
  assert.equal(R.verifyRow({ id: 'p:TARO:up2', n: 19, hit: 80, base: 50 }).ok, false);
  assert.equal(R.verifyRow({ id: 'p:TARO:up2', n: 30, hit: 55, base: 50 }).ok, false);
  assert.equal(R.verifyRow({ id: 'p:TARO:up2', n: 30, hit: 70, base: 50 }).ok, true);
  assert.equal(R.verifyRow(null).ok, false);
});

test('예측 통계 줄: 점수대별 적중 vs 평소', () => {
  const ps = [...Array.from({ length: 20 }, () => ({ src: 'TAPE', score: 2, ret: 0.5, hit: true })), ...Array.from({ length: 20 }, () => ({ src: 'TAPE', score: -1, ret: 0.3, hit: false }))];
  const up = R.predRows(ps).find(r => r.id === 'p:TAPE:up2');
  assert.equal(up.n, 20); assert.equal(up.hit, 100); assert.equal(up.base, 50);
  assert.equal(R.verifyRow(up).ok, true);
});

test('승우 답 적용: 숫자 규칙·없는 줄·중복은 버림, 검증되면 적용, 아니면 관찰, 직원당 3개까지', () => {
  const rows = R.tradeRows(mk(20, 10));
  const out = { summary: 's', changes: [
    { action: 'add', agent: 'TARO', row: 'sit:trend_down_1h', text: '1시간 하락 추세 코인엔 +2점을 주지 마세요', drop_id: '' },
    { action: 'add', agent: 'TARO', row: 'sit:trend_down_1h', text: '같은 근거 또', drop_id: '' },
    { action: 'add', agent: 'BEAR', row: 'sit:nope', text: '없는 줄', drop_id: '' },
    { action: 'add', agent: 'BLITZ', row: 'why:stop', text: '손절 폭을 넓게 잡으세요', drop_id: '' },
    { action: 'add', agent: 'ZEN', row: 'sit:surge', text: '급등 뒤엔 조심', drop_id: '' },
    { action: 'add', agent: 'XXX', row: 'sit:surge', text: '모르는 직원', drop_id: '' },
  ] };
  const { list, applied } = R.applyReview(out, [], rows);
  assert.deepEqual(applied.map(([k]) => k), ['add', 'reject', 'reject', 'reject', 'watch']);
  assert.equal(list.length, 2);
  assert.equal(list[0].status, 'active');
  assert.equal(list[1].status, 'watch');
  assert.match(list[1].check, /거래 0\/10건/);
  // 직원당 적용 3개가 차면 검증돼도 관찰
  const full = ['a', 'b', 'c'].map(x => ({ id: x, agent: 'ACE', status: 'active', row: 'x:' + x }));
  const r2 = R.applyReview({ changes: [{ action: 'add', agent: 'ACE', row: 'sit:trend_down_1h', text: '하락 추세는 거절', drop_id: '' }] }, full, rows);
  assert.equal(r2.list.at(-1).status, 'watch');
  assert.match(r2.list.at(-1).check, /3개가 차서/);
  // drop
  const r3 = R.applyReview({ changes: [{ action: 'drop', agent: 'TARO', row: '', text: '', drop_id: list[0].id }] }, list, rows);
  assert.equal(list[0].status, 'dropped');
  assert.equal(r3.applied[0][0], 'drop');
  assert.equal(R.activeRules('TARO', list).length, 0);
});

test('다시 확인: 근거가 약해진 적용 수칙은 내리고, 검증된 관찰 수칙은 올림', () => {
  const rows = R.tradeRows(mk(20, 10));
  const list = [
    { id: '1', agent: 'TARO', status: 'active', row: 'sit:surge', at: new Date().toISOString() },
    { id: '2', agent: 'BEAR', status: 'watch', row: 'sit:trend_down_1h', at: new Date().toISOString() },
  ];
  const { list: out, changes } = R.recheck(list, rows);
  assert.equal(out[0].status, 'dropped');
  assert.match(out[0].droppedWhy, /근거가 약해짐/);
  assert.equal(out[1].status, 'active');
  assert.deepEqual(changes.map(([k]) => k), ['drop', 'up']);
});

test('복기할 때: 새 거래 3개, 또는 마지막 거래 뒤 2시간, 하루 6번까지', () => {
  const t = mk(3, 0), now = Date.parse(t.at(-1).at) + 60e3;
  const st = { last: '', day: '', count: 0 };
  assert.equal(R.reviewDue(st, [], 'd', now), false);
  assert.equal(R.reviewDue(st, t.slice(0, 2), 'd', now), false);
  assert.equal(R.reviewDue(st, t, 'd', now), true);
  assert.equal(R.reviewDue(st, t.slice(0, 1), 'd', Date.parse(t[0].at) + 121 * 60e3), true);
  assert.equal(R.reviewDue({ ...st, day: 'd', count: 6 }, t, 'd', now), false);
  assert.equal(R.reviewDue({ ...st, day: 'e', count: 6 }, t, 'd', now), true);
});

test('복기 한 번: 새 거래·누적 통계로 승우(Sonnet)에게 묻고, 수칙·기록 저장, 같은 거래는 다시 복기 안 함', async () => {
  reset();
  S.save('journal', mk(20, 10));
  const asks = [];
  const llm = { ask: async req => { asks.push(req); return { json: { summary: '하락 추세 매수가 손실의 원인', changes: [{ action: 'add', agent: 'TARO', row: 'sit:trend_down_1h', text: '1시간 하락 추세 코인엔 +2점 금지', drop_id: '' }] } }; } };
  const now = Date.parse('2026-12-01T05:00:00Z');
  const r = await R.runReview(llm, { today: '2026-12-01', now });
  assert.equal(asks.length, 1);
  assert.equal(asks[0].model, R.REVIEW_MODEL);
  assert.equal(asks[0].who, 'ACE');
  assert.match(asks[0].user, /새 거래 20건/);
  assert.match(asks[0].user, /\[sit:trend_down_1h\]/);
  assert.equal(r.n, 20);
  assert.equal(R.rules().length, 1);
  assert.equal(R.activeRules('TARO')[0].text, '1시간 하락 추세 코인엔 +2점 금지');
  const st = R.reviewState();
  assert.equal(st.count, 1); assert.equal(st.log[0].summary, '하락 추세 매수가 손실의 원인');
  assert.equal(await R.runReview(llm, { today: '2026-12-01', now }), null);
  assert.equal(asks.length, 1);
  // 두 번째 복기에는 지금 수칙이 보임
  S.save('journal', [...mk(20, 10), ...mk(3, 0, Date.parse('2026-12-01T06:00:00Z'))]);
  await R.runReview(llm, { today: '2026-12-01', now: Date.parse('2026-12-01T07:00:00Z') });
  assert.equal(asks.length, 2);
  assert.match(asks[1].user, /새 거래 3건/);
  assert.match(asks[1].user, /TARO: \{R.+\} 1시간 하락 추세 코인엔 \+2점 금지 \[근거 sit:trend_down_1h · 적용 중/);
  assert.equal(R.rules().length, 1, '같은 근거 수칙은 또 안 쌓임');
});

test('회의 지시문: 적용 중 수칙만 그 직원에게 (캐시 안 깨지게 바뀌는 자료 쪽)', () => {
  const ctx = { cfg: S.DEFAULT_SETTINGS, agentRules: a => R.activeRules(a, [{ agent: 'TARO', status: 'active', text: '하락 추세엔 +2점 금지', label: 'L', check: 'C' }, { agent: 'TARO', status: 'watch', text: '관찰만', label: 'L' }]), window: '23:00', minutesLeft: 60 };
  const p = preamble('TARO', ctx);
  assert.match(p, /개인 수칙[\s\S]*1\. 하락 추세엔 \+2점 금지/);
  assert.doesNotMatch(p, /관찰만/);
  assert.doesNotMatch(preamble('BEAR', ctx), /개인 수칙/);
  const sp = splitSystem(p);
  assert.doesNotMatch(sp.stat, /개인 수칙/);
  assert.match(sp.moved.join('\n'), /개인 수칙/);
});
