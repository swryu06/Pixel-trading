import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const R = await import('../../app/js/review.js');
const { preamble } = await import('../../app/js/agents.js');
const { splitSystem } = await import('../../app/js/llm.js');

const reset = () => { S.save('journal', []); S.save('preds', []); S.save('rules', []); S.save('review', { last: '', day: '', count: 0, log: [] }); };
const T0 = Date.parse('2026-12-01T00:00:00Z');
// 작은 흔들림: 5개마다 합이 0 (평균은 그대로, 분산은 0이 아님)
const jit = i => [-0.1, 0.1, 0, 0.05, -0.05][i % 5];
const trade = (i, bad, t0 = T0, sit = 'trend_down_1h') => ({
  at: new Date(t0 + i * 600e3).toISOString(), market: 'KRW-X' + i, name: 'X' + i, mode: 'live', pct: +((bad ? -0.8 : 0.6) + jit(i)).toFixed(2),
  sit: bad ? [sit] : [], via: 'meet', why: bad ? 'stop' : 'target', holdMin: 15, conf: 65,
});
// 거래 n개: every 개마다 1개는 1시간 하락 추세(sit) + 손실, 나머지는 수익 (시간 순 앞·뒤 절반에 고루 섞임). every 0 이면 모두 수익
const mk = (n, every = 2, t0 = T0) => Array.from({ length: n }, (_, i) => trade(i, every > 0 && i % every === 0, t0));
// 두 패턴: 4개 중 1개는 하락 추세 손실, 1개는 과열 손실
const two = (n, t0 = T0) => Array.from({ length: n }, (_, i) => i % 4 === 0 ? trade(i, true, t0) : i % 4 === 2 ? trade(i, true, t0, 'overheat') : trade(i, false, t0));
const ok = { id: 'sit:x', n: 12, gap: -0.5, avg: -0.3, rest: 0.2, t: -2.6, g1: -0.4, g2: -0.6 };

test('누적 통계 줄: 조건별 평균·나머지·차이·t·앞뒤 절반, 수동 거래 제외', () => {
  const list = [...mk(20, 2), { at: '2026-12-02T00:00:00Z', mode: 'hand', pct: -9, sit: ['trend_down_1h'] }];
  const row = R.tradeRows(list).find(r => r.id === 'sit:trend_down_1h');
  assert.equal(row.n, 10);
  assert.equal(row.avg, -0.8);
  assert.equal(row.rest, 0.6);
  assert.equal(row.gap, -1.4);
  assert.equal(row.win, 0);
  assert.ok(row.t < -2.5);
  assert.equal(row.g1, -1.4); assert.equal(row.g2, -1.4);
  assert.equal(R.verifyRow(row, 'TARO').ok, true);
});

test('검증: 거래 10건·차이 0.25%p 미만이면 적용 안 됨 · 예측 20건·적중 차이 10%p', () => {
  assert.equal(R.verifyRow({ ...ok, n: 9 }, 'TARO').ok, false);
  assert.equal(R.verifyRow({ ...ok, gap: 0.2 }, 'TARO').ok, false);
  assert.equal(R.verifyRow(ok, 'TARO').ok, true);
  const p = { id: 'p:TARO:up2', n: 30, hit: 70, restHit: 50, base: 55, z: 2.6 };
  assert.equal(R.verifyRow({ ...p, n: 19 }).ok, false);
  assert.equal(R.verifyRow({ ...p, hit: 55 }).ok, false);
  assert.equal(R.verifyRow(p).ok, true);
  assert.equal(R.verifyRow(null).ok, false);
});

test('검증: Welch t 2.5 미만이면 우연일 수 있어 적용 안 됨 · t 계산 (분산 하한으로 무한대 안 됨)', () => {
  assert.equal(R.REVIEW.tMin, 2.5); assert.equal(R.REVIEW.zMin, 2.5);
  assert.equal(R.verifyRow({ ...ok, t: -2.6 }, 'TARO').ok, true);
  const v = R.verifyRow({ ...ok, t: -2.4 }, 'TARO');
  assert.equal(v.ok, false); assert.match(v.why, /우연일 수 있음 \(t -2\.4, 2\.5 미만\)/);
  assert.equal(R.verifyRow({ ...ok, t: null }, 'TARO').ok, false);
  // 손 계산: 조건 [1,2,3] (평균 2·분산 1) vs 나머지 [0,0,1,1] (평균 0.5·분산 1/3) → 1.5 / √(1/3 + 1/12) = 2.32
  const at = i => new Date(T0 + i * 600e3).toISOString();
  const l = [[1, 1], [2, 1], [3, 1], [0], [0], [1], [1]].map(([pct, s], i) => ({ at: at(i), mode: 'live', pct, sit: s ? ['overheat'] : [] }));
  assert.equal(R.tradeRows(l).find(r => r.id === 'sit:overheat').t, 2.32);
  // 값이 다 같아도 (분산 0) 표준편차 하한 0.1 로 유한한 t
  const flat = Array.from({ length: 10 }, (_, i) => ({ at: at(i), mode: 'live', pct: i % 2 ? 0.6 : -0.8, sit: i % 2 ? [] : ['overheat'] }));
  assert.equal(R.tradeRows(flat).find(r => r.id === 'sit:overheat').t, -22.14);
});

test('검증: 시간 순 앞·뒤 절반 모두 같은 방향이어야 (요즘 뒤집힌 패턴·한쪽에만 있는 패턴은 안 됨)', () => {
  assert.match(R.verifyRow({ ...ok, g1: 0.3 }, 'TARO').why, /앞뒤 절반 방향이 다름/);
  assert.equal(R.verifyRow({ ...ok, g2: 0 }, 'TARO').ok, false);
  assert.match(R.verifyRow({ ...ok, g2: null }, 'TARO').why, /앞뒤 절반 중 표본 부족/);
  const at = i => new Date(T0 + i * 600e3).toISOString();
  // 앞 절반엔 과열 매수가 -1.5%, 뒤 절반엔 +0.8% → 전체로는 손해(t -3.2)지만 뒤집힘
  const rev = Array.from({ length: 40 }, (_, i) => { const inn = i % 2 === 0; return { at: at(i), mode: 'live', pct: inn ? (i < 20 ? -1.5 : 0.8) : 0.5 + jit(i), sit: inn ? ['overheat'] : [] }; });
  const r = R.tradeRows(rev).find(x => x.id === 'sit:overheat');
  assert.ok(r.t <= -2.5 && r.gap < -0.25 && r.n >= 10);
  assert.equal(r.g1, -2); assert.equal(r.g2, 0.3);
  assert.match(R.verifyRow(r, 'TARO').why, /앞뒤 절반 방향이 다름/);
  // 앞 절반에만 있는 패턴: 뒤 절반 표본 부족
  const early = [...mk(20, 2), ...mk(20, 0, T0 + 20 * 600e3)];
  const e = R.tradeRows(early).find(x => x.id === 'sit:trend_down_1h');
  assert.equal(e.n, 10); assert.equal(e.g2, null);
  assert.equal(R.verifyRow(e, 'TARO').ok, false);
});

test('결과로 정해지는 줄(어떻게 팔았나·10분 안에 끝남)은 근거 못 됨 · 매도 회의 정리·절반만 WATCH 근거', () => {
  const strong = id => ({ ...ok, id, n: 30, gap: -1, t: -6, g1: -1, g2: -1 });
  for (const id of ['why:stop', 'why:target', 'why:trailstop', 'why:scalptime', 'why:autoend', 'hold:short']) {
    for (const a of [...R.RULE_AGENTS, undefined]) {
      const v = R.verifyRow(strong(id), a);
      assert.equal(v.ok, false, `${id} ${a}`); assert.equal(v.never, true); assert.match(v.why, /결과로 정해지는 줄/);
    }
  }
  for (const id of ['why:meetsell', 'why:meethalf']) {
    assert.equal(R.verifyRow(strong(id), 'WATCH').ok, true);
    assert.equal(R.RULE_AGENTS.filter(a => R.verifyRow(strong(id), a).ok).join(), 'WATCH');
  }
  // 같은 기록에서 상황 줄은 통과, 판 방식 줄(손절·익절)은 아무 직원에게도 안 됨
  const rows = R.tradeRows(mk(20, 2));
  const by = id => rows.find(r => r.id === id);
  assert.equal(R.verifyRow(by('sit:trend_down_1h'), 'TARO').ok, true);
  for (const id of ['why:stop', 'why:target']) assert.ok(R.RULE_AGENTS.every(a => !R.verifyRow(by(id), a).ok), id);
  // 승우가 골라도 버림 (관찰로도 안 쌓음) · WATCH 매도 회의 줄은 받음
  const meet = mk(20, 2).map(t => ({ ...t, why: t.sit.length ? 'meetsell' : 'target' }));
  const mrows = R.tradeRows(meet);
  const { list, applied } = R.applyReview({ changes: [
    { action: 'add', agent: 'TARO', row: 'why:target', text: '익절로 끝날 코인을 고르세요', drop_id: '' },
    { action: 'add', agent: 'BEAR', row: 'why:meetsell', text: '매도 회의 정리 코인은 반대', drop_id: '' },
    { action: 'add', agent: 'WATCH', row: 'why:meetsell', text: '매도 회의에서 정리하면 손해가 컸으니 더 일찍 판단하세요', drop_id: '' },
  ] }, [], mrows);
  assert.deepEqual(applied.map(([k]) => k), ['reject', 'reject', 'add']);
  assert.match(applied[0][2], /결과로 정해지는 줄/);
  assert.equal(list.length, 1); assert.equal(list[0].agent, 'WATCH');
  // 다시 확인: 예전에 들어간 결과 줄 수칙은 적용·관찰 모두 내림, WATCH 매도 회의 수칙은 유지
  const old = [
    { id: '1', agent: 'TARO', status: 'active', row: 'why:target', at: new Date().toISOString() },
    { id: '2', agent: 'ZEN', status: 'watch', row: 'hold:short', at: new Date().toISOString() },
    { id: '3', agent: 'WATCH', status: 'active', row: 'why:meetsell', at: new Date().toISOString() },
  ];
  const re = R.recheck(old, mrows);
  assert.deepEqual(re.list.map(r => r.status), ['dropped', 'dropped', 'active']);
  assert.deepEqual(re.changes.map(([k, r]) => k + r.id), ['drop1', 'drop2']);
});

test('사고판 시각 줄은 산 시각(판 시각 - 들고 있던 분)으로', () => {
  const l = [{ at: '2026-12-01T03:10:00Z', mode: 'live', pct: 1, holdMin: 30 }, { at: '2026-12-01T03:10:00Z', mode: 'live', pct: 1 }];
  const rows = R.tradeRows(l), h = id => rows.find(r => r.id === id);
  assert.equal(h('hour:6').n, 1); assert.equal(h('hour:12').n, 1);
  assert.match(h('hour:6').label, /6~12시\(한국\)에 산 거래/);
  // 시각이 깨진 기록 하나로 복기 전체가 멈추면 안 됨 (예전엔 toISOString 오류)
  const bad = R.tradeRows([...l, { mode: 'live', pct: 1, holdMin: 5 }]);
  assert.equal(bad.find(r => r.id === 'hour:6').n, 1);
});

test('예측 통계 줄: 점수대 적중 vs 나머지 예측 적중, 두 비율 z 2.5 이상만', () => {
  const ps = [...Array.from({ length: 20 }, () => ({ src: 'TAPE', score: 2, ret: 0.5, hit: true })), ...Array.from({ length: 20 }, () => ({ src: 'TAPE', score: -1, ret: 0.3, hit: false }))];
  const up = R.predRows(ps).find(r => r.id === 'p:TAPE:up2');
  assert.equal(up.n, 20); assert.equal(up.hit, 100); assert.equal(up.base, 50); assert.equal(up.restHit, 0);
  assert.equal(R.verifyRow(up).ok, true);
  // 같은 70% vs 50% 라도 표본이 적으면 z 1.8 → 관찰, 두 배면 z 2.55 → 적용
  const P = (n, h, score) => Array.from({ length: n }, (_, i) => ({ src: 'TAPE', score, ret: 0.1, hit: i < h }));
  const row = m => R.predRows([...P(30 * m, 21 * m, 2), ...P(30 * m, 15 * m, -1), ...P(30 * m, 15 * m, 0.5)]).find(r => r.id === 'p:TAPE:up2');
  const a = row(1), b = row(2);
  assert.equal(a.hit, 70); assert.equal(a.restHit, 50); assert.equal(a.base, 57); assert.equal(a.z, 1.8);
  assert.match(R.verifyRow(a).why, /우연일 수 있음 \(z 1\.8/);
  assert.equal(b.z, 2.55); assert.equal(R.verifyRow(b).ok, true);
  assert.equal(R.verifyRow({ ...b, hit: 59, restHit: 50, z: 3 }).ok, false, '10%p 바닥은 그대로');
});

// 🎲 순수 잡음: 조건과 수익이 아무 관계 없을 때 통과하는 줄은 2%보다 훨씬 적어야 (예전 기준은 10% 넘게 통과)
const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const SIT = ['surge', 'far_vwap', 'overheat', 'breakout', 'late_breakout', 'trend_down_1h'], VIA = ['meet', 'wait', 'wbreak', 'upbit', 'box', 'timing', 'early'], WHY = ['stop', 'target', 'trailstop', 'scalptime', 'scalpmax', 'meetsell', 'meethalf', 'autoend'], REG = ['risk_on', 'neutral', 'risk_off'], AN = ['TARO', 'NOVA', 'DIANA', 'LEVI', 'TAPE'];
const noiseTrades = (seed, N = 300) => {
  const r = rng(seed), pick = a => a[Math.floor(r() * a.length)], g = () => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());
  return Array.from({ length: N }, (_, i) => ({ at: new Date(T0 + i * 25 * 60e3 + Math.floor(r() * 20 * 60e3)).toISOString(), mode: 'live', pct: +(g() * 1.2).toFixed(2),
    sit: SIT.filter(() => r() < 0.2), via: pick(VIA), scout: r() < 0.1, probe: r() < 0.1, why: pick(WHY), regime: pick(REG), fast: r() < 0.2, gap: +(r() * 3 - 0.5).toFixed(2),
    conf: 45 + Math.floor(r() * 35), holdMin: 1 + Math.floor(r() * 60), views: Object.fromEntries(AN.map(a => [a, `${Math.round((r() * 4 - 2) * 2) / 2}점 근거`])) }));
};

test('순수 잡음 거래 300건 × 150번: 줄마다 통과율 2%보다 훨씬 적음 (예전 기준은 10%↑)', () => {
  let n = 0, pass = 0, old = 0, outcome = 0;
  for (let seed = 1; seed <= 150; seed++) {
    for (const row of R.tradeRows(noiseTrades(seed))) {
      if (R.isOutcomeRow(row.id)) { outcome += R.RULE_AGENTS.some(a => R.verifyRow(row, a).ok) && row.id !== 'why:meetsell' && row.id !== 'why:meethalf'; continue; }
      if (row.n < R.REVIEW.minN || row.rest == null) continue;
      n++; pass += R.verifyRow(row, 'TARO').ok; old += Math.abs(row.gap) >= 0.25;
    }
  }
  assert.ok(n > 4000, `줄 ${n}`);
  assert.ok(pass / n < 0.02, `잡음 통과율 ${(pass / n * 100).toFixed(2)}%`);
  assert.ok(old / n > 0.1, `예전 기준 통과율 ${(old / n * 100).toFixed(2)}%`);
  assert.equal(outcome, 0);
});

test('순수 잡음 예측 (적중 반반) × 150번: 줄마다 통과율 2%보다 훨씬 적음', () => {
  let n = 0, pass = 0;
  for (let seed = 1; seed <= 150; seed++) {
    const r = rng(seed * 7919);
    const ps = AN.flatMap(a => Array.from({ length: 300 }, () => ({ src: a, score: Math.round((r() * 4 - 2) * 2) / 2, ret: +(r() - 0.5).toFixed(2), hit: r() < 0.5 })));
    for (const row of R.predRows(ps)) { if (row.n < R.REVIEW.predMinN) continue; n++; pass += R.verifyRow(row).ok; }
  }
  assert.ok(n > 2000, `줄 ${n}`);
  assert.ok(pass / n < 0.02, `잡음 통과율 ${(pass / n * 100).toFixed(2)}%`);
});

test('승우 답 적용: 숫자 규칙·없는 줄·중복은 버림, 검증되면 적용, 아니면 관찰, 직원당 3개까지', () => {
  const rows = R.tradeRows(mk(20, 2));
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
  const rows = R.tradeRows(mk(20, 2));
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
  S.save('journal', two(40));
  const asks = [];
  const llm = { ask: async req => { asks.push(req); return { json: { summary: '하락 추세 매수가 손실의 원인', changes: [{ action: 'add', agent: 'TARO', row: 'sit:trend_down_1h', text: '1시간 하락 추세 코인엔 +2점 금지', drop_id: '' }] } }; } };
  const now = Date.parse('2026-12-01T08:00:00Z');
  const r = await R.runReview(llm, { today: '2026-12-01', now });
  assert.equal(asks.length, 1);
  assert.equal(asks[0].model, R.REVIEW_MODEL);
  assert.equal(asks[0].who, 'ACE');
  assert.match(asks[0].user, /새 거래 40건/);
  assert.match(asks[0].user, /\[sit:trend_down_1h\][^\n]* t -\d[^\n]* ✓\n/);
  assert.match(asks[0].user, /\[why:stop\][^\n]*\(결과로 정해지는 줄 · 참고만\)\n/);
  assert.match(asks[0].system, /\|t\|≥2\.5[\s\S]*앞·뒤 절반[\s\S]*결과로 정해지는 줄[\s\S]*WATCH/);
  assert.equal(r.n, 40); assert.equal(r.skipped, undefined);
  assert.equal(R.rules().length, 1);
  assert.equal(R.activeRules('TARO')[0].text, '1시간 하락 추세 코인엔 +2점 금지');
  const st = R.reviewState();
  assert.equal(st.count, 1); assert.equal(st.log[0].summary, '하락 추세 매수가 손실의 원인');
  assert.equal(await R.runReview(llm, { today: '2026-12-01', now }), null);
  assert.equal(asks.length, 1);
  // 두 번째 복기: 과열 줄이 아직 수칙 없이 확실 → 승우를 부름, 지금 수칙이 보임
  S.save('journal', [...two(40), ...mk(3, 0, Date.parse('2026-12-01T07:00:00Z'))]);
  await R.runReview(llm, { today: '2026-12-01', now: Date.parse('2026-12-01T09:00:00Z') });
  assert.equal(asks.length, 2);
  assert.match(asks[1].user, /새 거래 3건/);
  assert.match(asks[1].user, /\[sit:overheat\][^\n]* ✓\n/);
  assert.match(asks[1].user, /TARO: \{R.+\} 1시간 하락 추세 코인엔 \+2점 금지 \[근거 sit:trend_down_1h · 적용 중/);
  assert.equal(R.rules().length, 1, '같은 근거 수칙은 또 안 쌓임');
  assert.equal(R.reviewState().count, 2);
});

test('복기 건너뜀: 새로 확실해진 줄도 내린 수칙도 없으면 승우 안 부름 (0원 · 하루 횟수 안 셈 · 같은 거래 다시 안 봄)', async () => {
  reset();
  S.save('journal', mk(20, 2));
  const at = new Date().toISOString();
  S.save('rules', [{ id: 'R1', agent: 'TARO', status: 'active', row: 'sit:trend_down_1h', text: '하락 추세엔 +2점 금지', label: 'L', at }]);
  S.save('review', { last: '', day: '2026-12-01', count: 2, log: [{ at: '2026-12-01T00:00:00Z', n: 3, summary: '예전 복기', applied: [{ k: 'add', agent: 'TARO', text: 'x', why: '' }], dropped: [] }] });
  const asks = [];
  const llm = { ask: async req => { asks.push(req); return { json: { summary: '불림', changes: [] } }; } };
  const now = Date.parse('2026-12-01T08:00:00Z');
  const r = await R.runReview(llm, { today: '2026-12-01', now });
  assert.equal(asks.length, 0);
  assert.deepEqual(r, { summary: R.SKIP_SUMMARY, applied: [], dropped: [], n: 20, skipped: true });
  assert.match(R.SKIP_SUMMARY, /새로 확실해진 패턴이 없어 AI 복기는 건너뛰었어요 \(0원\)/);
  let st = R.reviewState();
  assert.equal(st.count, 2, '하루 횟수 안 셈');
  assert.equal(st.last, mk(20, 2).at(-1).at, '같은 거래로 다시 안 불림');
  assert.deepEqual(st.log[0], { at: new Date(now).toISOString(), n: 20, summary: R.SKIP_SUMMARY, skipped: true, applied: [], dropped: [] });
  assert.equal(st.log[1].summary, '예전 복기');
  assert.equal(R.rules()[0].status, 'active');
  assert.match(R.rules()[0].check, /t -?\d/, '다시 확인 결과는 저장');
  assert.equal(await R.runReview(llm, { today: '2026-12-01', now }), null);
  // 연달아 건너뛰면 기록 한 줄로 합침
  S.save('journal', [...mk(20, 2), ...mk(3, 0, Date.parse('2026-12-01T05:00:00Z'))]);
  const r2 = await R.runReview(llm, { today: '2026-12-01', now: now + 3600e3 });
  assert.equal(r2.skipped, true); assert.equal(r2.n, 3); assert.equal(asks.length, 0);
  st = R.reviewState();
  assert.equal(st.log.length, 2); assert.equal(st.log[0].n, 23); assert.equal(st.count, 2);
  // 모두 수익뿐(패턴 없음) + 수칙 없음 → 건너뜀
  reset();
  S.save('journal', mk(20, 0));
  assert.equal((await R.runReview(llm, { today: '2026-12-01', now })).skipped, true);
  assert.equal(asks.length, 0); assert.equal(R.reviewState().count, 0);
  // 다시 확인에서 수칙을 내렸으면 (대신할 수칙을 정하러) 승우를 부름
  reset();
  S.save('journal', mk(20, 2));
  S.save('rules', [{ id: 'R1', agent: 'BEAR', status: 'active', row: 'sit:trend_down_1h', text: '하락 추세는 반대', label: 'L', at }, { id: 'R2', agent: 'TARO', status: 'active', row: 'why:target', text: '익절될 코인 고르기', label: 'L', at }]);
  const r3 = await R.runReview(llm, { today: '2026-12-01', now });
  assert.equal(asks.length, 1); assert.equal(r3.skipped, undefined);
  assert.deepEqual(r3.dropped.map(x => x.id), ['R2']);
  assert.equal(R.reviewState().count, 1);
});

test('엔진: 건너뛴 복기는 채팅에 안 띄우고 기록에만 한 줄', async () => {
  reset();
  S.save('journal', mk(20, 0));
  const { methods } = await import('../../app/js/engine-shadow.js');
  const says = [], logs = [];
  const eng = { cfg: { aiDailyBudgetKRW: 1e9 }, llm: { ready: true, ask: async () => { throw new Error('부르면 안 됨'); } }, st: { day: { aiKRW: 0 } }, ph: () => ({ kst: { date: '2026-12-01' } }),
    ui: { say: (...a) => says.push(a) }, log: (...a) => logs.push(a) };
  const r = await methods.reviewMaybe.call(eng, Date.parse('2026-12-01T08:00:00Z'));
  assert.equal(r.skipped, true);
  assert.equal(says.length, 0);
  assert.equal(logs.length, 1); assert.match(logs[0][0], /📚 복기: 새 거래 20건 · 새로 확실해진 패턴이 없어/);
  assert.equal(eng.reviewing, false);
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
