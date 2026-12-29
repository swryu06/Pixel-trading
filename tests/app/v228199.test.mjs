// 🛡📈 v228.199 리스크팀 기각 줄이기 · 재설치 없는 시세
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i], get length() { return mem.size; } };
const R = await import('../../app/js/riskease.js'), C = await import('../../app/js/stkchart.js'), VD = await import('../../app/js/viewdata.js');
const T0 = Date.parse('2026-12-30T03:00:00Z');
const views = ({ n = ['downtrend'], c = null, a = null, hk = {}, neut = { verdict: 'reject' } } = {}) => ({
  AGGR: { risk_codes: a || [] }, CONS: { risk_codes: c || [] }, NEUT: { risk_codes: n, haiku: neut },
  hk: { verdict: 'reject', rejects: [...(a ? ['AGGR'] : []), 'NEUT', ...(c ? ['CONS'] : [])], hard: '', floor: '', changed: [], size: null, ...hk } });
test('🛡 타이밍 위험뿐인 기각 → 조건부 승인 ×0.5 까지 · 크기는 줄이기만', () => {
  mem.clear(); const v = views({ c: ['resistance'] }); assert.deepEqual(R.reApply({}, v, T0), { size: 0.5 });
  assert.equal(v.hk.verdict, 'modify'); assert.equal(v.hk.size, 0.5);
  const w = views({ neut: { verdict: 'reject', size: 0.3 } }); assert.equal(R.reApply({}, w, T0).size, 0.3);
});
test('🛡 진짜 위험은 그대로 기각', () => {
  mem.clear();
  for (const v of [views({ n: ['notice'] }), views({ n: ['downtrend', 'thin_book'] }), views({ n: ['btc_drop'] }), views({ n: ['no_volume'] }), views({ n: ['data_conflict'] }), views({ n: [] }),
    views({ c: ['notice'] }), views({ a: ['downtrend'] }), views({ hk: { hard: 'liquidity' } }), views({ hk: { floor: '코드 2명' } }), views({ neut: null }), views({ hk: { verdict: 'approve' } }), null]) {
    assert.equal(R.reApply({}, v, T0), null); }
  assert.equal(R.reApply({ riskEase: 'off' }, views(), T0), null);
});
test('🛡 하루 8번 · 15번 합 손해면 3일 쉼 → 다시', () => {
  mem.clear(); for (let i = 0; i < 8; i++) assert.ok(R.reApply({}, views(), T0)); assert.equal(R.reApply({}, views(), T0), null); assert.ok(R.reApply({}, views(), T0 + 864e5));
  const tr = []; for (let i = 0; i < 15; i++) { R.reMark({ market: 'KRW-A', mno: i + 1 }, T0); tr.push({ mno: i + 1, market: 'KRW-A', pnl: -10, at: new Date(T0 + i).toISOString() }); }
  assert.match(R.reTick({}, tr, T0), /3일 쉬어요/); assert.equal(R.reApply({}, views(), T0 + 864e5 * 2), null); assert.equal(R.reTick({}, tr, T0 + 864e5 * 4), null); assert.ok(R.reApply({}, views(), T0 + 864e5 * 4));
});
test('🛡 엔진에 붙이기: 산 것만 기록 · 오류가 매매를 안 막음', async () => {
  mem.clear(); const e = { cfg: {}, meetCtx: () => 7, propose: async () => 'buy' }; R.reInstall(e, { trades: () => { throw new Error('x'); } });
  assert.equal(e.meetCtx(), 7); assert.equal(await e.propose({ riskEased: 1, market: 'KRW-A', mno: 3 }), 'buy'); await e.propose({ market: 'KRW-B', mno: 4 }); assert.deepEqual(R.reState().log.map(x => x.m), ['KRW-A']);
});
test('📈 재설치 없는 시세: 조회 명령만 · 폰으로 가는 기록 · 전달 서버 400 이어도 나옴', async () => {
  assert.equal(VD.viewOk(C.MQ.key), true); let st = null; const ops = [];
  const run = async (op, a) => { ops.push(op); return op === 'snap' ? { ok: true, fx: 1440.5 } : { ok: true, bars: [{ d: '2026-12-29', o: 90, h: 95, l: 85, c: 90 }, { d: '2026-12-30', o: 90, h: 99, l: 90, c: 99 }] }; };
  assert.equal(await C.mqPull(run, { load: () => st, save: (k, v) => { st = v; }, now: () => T0 }), true);
  assert.deepEqual([...new Set(ops)], ['snap', 'krCandles']);
  const src = C.makeStkSource({ srv: () => st, base: () => 'https://x', fetchImpl: async () => ({ ok: false, status: 400 }), now: () => T0 });
  const k = await src.get('091160.KS'); assert.equal(C.stripCell('091160.KS', k.bars).chg, '+10.00%');
  const f = await src.get('KRW=X'); assert.equal(C.stripCell('KRW=X', f.bars).px, '1,440.5원'); assert.equal(C.stripCell('KRW=X', f.bars).chg, '오늘부터 모음');
  const w = await C.makeStkSource({ note: () => '서버 새 버전 기다리는 중 (지금 v228.197)', base: () => 'https://x', fetchImpl: async () => ({ ok: false, status: 400 }) }).get('069500.KS'); assert.equal(C.stripCell('069500.KS', w.bars, w.err).chg, '서버 새 버전 뒤');
  st = C.mqPut(st, { fx: 1454.905 }, T0 + 864e5); assert.equal(C.stripCell('KRW=X', C.mqBars(st, 'KRW=X')).chg, '+1.00%');
  assert.equal(C.mqPut(st, { fx: 0 }), null); assert.equal(await C.mqPull(async () => ({ ok: false, why: '토스 키 없음' }), {}), false);
});
test('🎯 유진이 판 것은 유진이 말함 · 회의 코인·산 말은 그대로 · 폰에 보내는 이름도', async () => {
  const Y = await import('../../app/js/yjsay.js'), said = []; const d = { via: 'desk', dk: {}, no: 182, name: '니어프로토콜' };
  const ui = { say: (a, t) => said.push(a) }; ui.say.__fwd = 1; const e = { ui, st: { positions: [d, { via: 'meet', no: 183, name: '밈코인' }] } };
  assert.equal(Y.yjSayInstall(e), true); assert.equal(Y.yjSayInstall(e), false); assert.equal(ui.say.__fwd, 1);
  ui.say('BLITZ', '🎯 니어프로토콜 ☁️T-182 목표가 도달! 50% 먼저 팔아 13원 챙겼습니다.');
  e.st.positions = e.st.positions.slice(1);
  ui.say('BLITZ', '추적 손절: 니어프로토콜 ☁️T-182 +0.40% (12원, 수수료 포함)');
  ui.say('BLITZ', '익절: 밈코인 ☁️T-183 +0.40% (12원, 수수료 포함)'); ui.say('BLITZ', '니어프로토콜 ☁️T-182 1.000000개를 평균 10원에 샀습니다. 손절 9 · 목표 11');
  ui.say('WATCH', '니어프로토콜 ☁️T-182 손절선에 닿아 팝니다'); ui.say('ACE', 'T-182 팔');
  assert.deepEqual(said, ['DESK', 'DESK', 'BLITZ', 'BLITZ', 'WATCH', 'ACE'].map((x, i) => (i === 4 ? 'DESK' : x)));
});
test('🎯 v228.200 복기에 산 이유: 켜졌던 신호 이름 · 특별한 점 없음은 안 나옴 · 예전 노트도', async () => {
  const Y = await import('../../app/js/yjrv.js'), L = await import('../../app/js/yjlearn.js');
  assert.equal(Y.yrWhyOf({ dk: { f: 'BDE' } }), '눌림 반등 + 오름 추세 + 사는 체결이 많음'); assert.equal(Y.yrWhyOf({ dk: { f: 'C', sk: 'flow', re: 1 } }), '눌림 재진입 + 체결 몰림 + 사려는 호가가 많음');
  assert.equal(Y.yrWhyOf(null, 'RSI 과매도 반등'), '기술 신호 RSI 과매도 반등'); assert.equal(Y.yrWhyOf(null), '');
  const n = { id: 'a', nm: '니어프로토콜', L: 'desk', G: 'desk:E', d: 0.15, wy: '눌림 반등 + 오름 추세', f: {}, w: 'trail' };
  assert.equal(Y.yrWinLine(n, [], []), '산 이유: 눌림 반등 + 오름 추세 · 이긴 이유는 아직 못 가림 (숫자는 평소와 비슷)');
  assert.match(Y.yrWinLine({ ...n, wy: undefined }, [], []), /^산 이유: 눌림 반등 · /);
  const s = L.ylScript(n, L.ylLoad(), [], T0); assert.equal(s.lines.filter(x => /산 이유/.test(x.t)).length, 1); assert.ok(s.lines.length <= 8); assert.doesNotMatch(JSON.stringify(s), /특별한 점/);
});
