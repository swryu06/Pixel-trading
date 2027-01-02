// 🛎 v228.x 회의 매수 바닥: 근무 중 회의 길이 90분 못 사면 조심 관문(SOFT)에만 걸린 승우 사자 후보 1개를 ×0.3 · 막는 관문(HARD)은 그대로 ·
//  한도 (45분 1번 · 하루 8번 · 같은 코인 3시간 · 호가 반 0.12% · 손절 1.2% · 목표−비용 ≥ 손절×1.2) · 스스로 지키기 (8건 합 < −1.5% → 하루 쉼 · 오늘 손실 ≥ 자산 0.3%) ·
//  깔때기 셈 · 폰 보기 · 설정 네 곳
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../../app/js/store.js';
import * as M from '../../app/js/meetfloor.js';
const U = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const PB = await import('../../app/js/proofboard.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const MIN = 60e3, DAY = 86400e3;
const cfg0 = (o = {}) => ({ ...S.DEFAULT_SETTINGS, mode: 'dry', feePct: 0.04, slippagePct: 0.05, ...o });
const reset = () => { S.save(M.MF.st, {}); S.save(M.MF.dayKey, null); S.save('journal', []); S.save('waitLog', []); M._mfReset(); };

const pick = (o = {}) => ({ market: 'KRW-AAA', name: '에이', seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7, weather: { tier: 'clear', mult: 1, word: '맑음', pctile: 20, hours: 70 } }, sf: { m5: { atrPct: 0.4 } }, f: { atrPct: 1 }, ...o });
const res = (o = {}) => ({ market: 'KRW-AAA', name: '에이', regime: 'risk_on', decision: 'BUY', reason: 'ace', pick: pick(), plan: { stop_price: 993, target_price: 1015 }, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: 30 }, zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {}, ...o });

(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('후보: 조심 관문에만 걸린 승우 사자 · 막는 관문·다인 관망·리스크 위원회는 아님 · 관망은 작전+기대>0 이거나 기준 아래 매수 의견만 · 한도', () => {
  const c = cfg0();
  for (const out of ['conf', 'lowconf', 'rdrop', 's2rest', 'late', 'latewait', 'fee', 'insp']) assert.ok(M.mfCand(res(), out, c)?.res, out);
  for (const out of ['block', 'busy', 'size', 'spr', 'sufar', 'autopsy', 'buy', 'probe', 'zen']) assert.equal(M.mfCand(res(), out, c)?.res, undefined, out);
  assert.equal(M.mfCand(res({ decision: 'HOLD', reason: 'zen' }), 'zen', c), null, '다인 관망: 승우 안 봄');
  assert.equal(M.mfCand(res({ decision: 'HOLD', reason: 'risk' }), 'risk', c), null, '리스크 위원회');
  const hold = o => res({ decision: 'HOLD', ace: { decision: 'HOLD', confidence: 70 }, ...o });
  assert.match(M.mfCand(hold(), 'ace', c).no, /사자 쪽 아님/);
  assert.ok(M.mfCand(hold({ wait: { market: 'KRW-AAA' } }), 'ace', c).ev > 0, '관망 + 작전 + 기대 > 0');
  assert.match(M.mfCand(hold({ wait: {}, ace: { decision: 'HOLD', confidence: 20 } }), 'ace', c).no, /사자 쪽 아님/, '기대 ≤ 0');
  assert.ok(M.mfCand(hold({ bh: 1, ace: { decision: 'HOLD', confidence: 50, bar: { from: 'BUY' } } }), 'ace', c)?.res, '🎚 기준 아래 매수 의견');
  assert.match(M.mfCand(res({ pick: pick({ book: { spreadPct: 0.3 } }) }), 'conf', c).no, /호가 차이 반 0\.15% > 0\.12%/);
  assert.match(M.mfCand(res({ plan: { stop_price: 985, target_price: 1040 } }), 'conf', c).no, /손절 −1\.5% > 1\.2%/);
  assert.match(M.mfCand(res({ plan: { stop_price: 993, target_price: 1008 } }), 'conf', c).no, /목표 − 비용/);
  assert.match(M.mfCand(res({ plan: { stop_price: 0, target_price: 1015 } }), 'conf', c).no, /손절선 없음/);
  const x = M.mfCand(res({ plan: { stop_price: 999.5, target_price: 1015 } }), 'conf', c); assert.equal(x.sp, 0.23, '비용만큼 최소 손절'); assert.equal(x.rt, 0.23);
  assert.equal(M.mfCand(res({ extra: true }), 'conf', c), null, '⭐ 추가 매수 아님'); assert.equal(M.mfCand(res({ bigIn: 1 }), 'conf', c), null);
  const r2 = M.mfRes(M.mfCand(res({ guard: { size_multiplier: 1.2 }, wait: {}, extras: [1] }), 'conf', c));
  assert.equal(r2.mf, 1); assert.equal(r2.ai.mf, 1); assert.equal(r2.pick.mf, 1); assert.equal(r2.decision, 'BUY'); assert.equal(r2.guard.size_multiplier, 1, '키우기 없음'); assert.equal(r2.wait, undefined); assert.equal(r2.extras, undefined);
  assert.equal(M.mfRes(M.mfCand(res({ guard: { size_multiplier: 0 } }), 'conf', c)).guard.size_multiplier, 1, '관망 크기 0 → ×1 (그 뒤 ×0.3)');
});

test('스스로 지키기: 최근 8건(5건↑) 합 < −1.5% → 하루 쉼 → 다시 (그 뒤만) · 오늘 손실 ≥ 자산 0.3% → 오늘 그만', () => {
  reset();
  const T0 = Date.parse('2026-12-20T03:00:00Z'), tr = (i, pct, o = {}) => ({ opened: new Date(T0 + i * MIN).toISOString(), at: new Date(T0 + i * MIN + 5 * MIN).toISOString(), market: 'KRW-AAA', mode: 'dry', via: 'meet', pct, pnl: pct * 100, ai: { mf: 1 }, ...o });
  const st = M.mfState(), four = [1, 2, 3, 4].map(i => tr(i, -1));
  assert.deepEqual(M.mfGuard(st, four, { now: T0 + DAY, eq: 0, mode: 'dry' }), [], '4건은 안 봄');
  assert.deepEqual(M.mfGuard(st, [...four, tr(6, 5, { ai: {} }), tr(7, 5, { mode: 'live' })], { now: T0 + DAY, mode: 'dry' }), [], '꼬리표 없는 거래·다른 방식은 안 셈');
  const bad = [...four, tr(5, 2.6)]; assert.deepEqual(M.mfGuard(st, bad, { now: T0 + DAY, mode: 'dry' }), [], '합 −1.4 ≥ −1.5');
  const says = M.mfGuard(st, [...four, tr(5, 2)], { now: T0 + DAY, mode: 'dry' }); assert.match(says[0], /최근 5건 합 -2\.00% < -1\.5% → 하루 쉼/);
  assert.equal(M.mfPhase(cfg0(), T0 + DAY + MIN, st), 'rest');
  const back = M.mfGuard(st, [...four, tr(5, 2)], { now: T0 + 2 * DAY + MIN, mode: 'dry' }); assert.match(back[0], /하루 쉼 끝 → 다시 실전/);
  assert.equal(M.mfPhase(cfg0(), T0 + 2 * DAY + MIN, st), 'live', '그 뒤 거래만 셈 (옛 손해로 바로 다시 쉬지 않음)');
  // 오늘 손실 한도: 자산 100만 × 0.3% = 3,000원
  const now = Date.parse('2026-12-21T05:00:00Z'), td = i => ({ opened: new Date(now - (60 - i) * MIN).toISOString(), at: new Date(now - (50 - i) * MIN).toISOString(), mode: 'dry', via: 'meet', pct: -1, pnl: -1500, ai: { mf: 1 } });
  M._mfReset(); S.save(M.MF.st, {}); const s2 = M.mfState();
  assert.deepEqual(M.mfGuard(s2, [td(1)], { now, eq: 1e6, mode: 'dry' }), []);
  assert.match(M.mfGuard(s2, [td(1), td(2)], { now, eq: 1e6, mode: 'dry' })[0], /오늘 바닥 매수 손실 3,000원 ≥ 자산 0\.3% → 오늘은 그만/);
  assert.equal(M.mfPhase(cfg0(), now, s2), 'day'); assert.equal(M.mfPhase(cfg0(), now + DAY, s2), 'live', '다음 날 다시');
  assert.equal(M.mfPhase(cfg0({ meetFloor: 'off' }), now, s2), 'off');
});

// ── 엔진 (진짜 buyStep · propose · approveNow)
async function engine(o = {}) {
  const { Engine } = await import('../../app/js/engine.js');
  M.mfInstall(Engine); // installSp 의 동적 설치와 같은 것 (두 번 붙지 않음)
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, confirmEntry: false, chaseWait: false, driftWait: false, minSizePct: 0, splitBuy: false, autopsy: false, meetFloor: 'live', meetSmall: 'off' /* v228.241 켜면 확신 부족은 바로 6,000원으로 사서 이 길까지 안 옴 */, ...o });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.st.lastCycle = 0; e.st.lastEarly = 0;
  let px = 1000;
  e.api = { markets: async () => [{ market: 'KRW-AAA' }], ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: px, acc_trade_price: 0, signed_change_rate: 0, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })), candles: async () => [], orderbook: async () => [], warnings: async () => [] };
  e.setPx = v => { px = v; };
  e.planReMeet = () => {};
  return { e, said };
}
const fresh = e => { e.st.positions = []; e.st.pending = null; e.st.cash = 1e6; e.st.day.trades = 0; e.st.waits = []; };

test('엔진: 90분 못 산 뒤 확신 기준에 막힌 승우 매수 → ×0.3 로 삼 (꼬리표 · 말 한 줄) · 90분 안·끔·같은 코인 3시간·45분 1번은 안 삼', async () => {
  reset();
  const { e, said } = await engine();
  // 평소 크기 (확신 충분)
  fresh(e); assert.equal(await e.propose(res({ ace: { decision: 'BUY', confidence: 95 } })), 'buy'); const c1 = e.st.positions[0].cost; assert.ok(c1 > 20000, `평소 ${c1}`);
  S.save('journal', []); // 평소 매수는 보유만 (일지 비움 → 보유를 지우면 회의 매수 없음)
  // 90분 안: 막힌 채 그대로
  fresh(e); e.mfSince = Date.now() - 30 * MIN; said.length = 0;
  assert.equal(await e.buyStep(res(), null), 'conf'); assert.equal(e.st.positions.length, 0, '90분 안');
  // 90분 지남 → 바닥 ×0.3
  fresh(e); e.mfSince = Date.now() - 91 * MIN; said.length = 0;
  assert.equal(await e.buyStep(res(), null), 'conf', '회의 결과 글은 그대로');
  const p = e.st.positions[0]; assert.ok(p, said.join('\n')); assert.equal(p.ai.mf, 1); assert.ok(Math.abs(p.cost / c1 - 0.3) < 0.02, `×0.3 (${c1} → ${p.cost})`);
  assert.ok(said.some(t => /^🛎 에이: 회의가 9\d분째 못 사서 작게 삽니다 \(×0\.3 · 넘긴 관문: 승우 확신 기준/.test(t)), said.join('\n'));
  assert.equal(M.mfState().buys.length, 1);
  // 같은 코인 3시간 · 45분 1번 · 회의 매수가 방금 있었음(바닥 매수도 회의 매수)
  fresh(e); e.st.positions = [];
  assert.match(M.mfWhyNot(e, Date.now()), /바닥 매수 0분 전|회의 매수 0분 전/);
  // ⚙ 끔
  reset(); fresh(e); e.cfg.meetFloor = 'off'; e.mfSince = Date.now() - 91 * MIN;
  assert.equal(await e.buyStep(res(), null), 'conf'); assert.equal(e.st.positions.length, 0, '끔 = 예전 그대로'); e.cfg.meetFloor = 'live';
  // 직접 주문 모드는 안 함
  e.cfg.mode = 'hand'; assert.equal(M.mfWhyNot(e, Date.now()), '자동 매수 아님'); e.cfg.mode = 'dry';
  // 근무 시간 아님
  const ph0 = e.ph; e.ph = () => ({ phase: 'off' }); assert.equal(M.mfWhyNot(e, Date.now()), '근무 시간 아님'); M.mfSinceTick(e); assert.equal(e.mfSince, 0, '근무 밖이면 90분 다시'); e.ph = ph0;
  M.mfSinceTick(e, 123); assert.equal(e.mfSince, 123);
});

test('엔진: 막는 관문은 그대로 (새 매수 멈춤 · 보유 수 · 하루 횟수 · 호가 넓음 · 손절 멂) · 하루 8번 · 같은 코인 3시간', async () => {
  reset();
  const { e, said } = await engine();
  const go = async (o = {}, setup = () => {}) => { fresh(e); setup(); e.mfSince = Date.now() - 100 * MIN; said.length = 0; const out = await e.buyStep(res(o), null); return { out, n: e.st.positions.length }; };
  assert.equal((await go({}, () => { e.st.kill = true; })).n, 0, '⏸ 새 매수 멈춤'); e.st.kill = false;
  assert.ok(said.some(t => /🛎 에이: 바닥 매수도 막는 관문에 걸려 안 삽니다 \(block\)/.test(t)), said.join('\n'));
  assert.equal((await go({}, () => { e.st.day.trades = e.cfg.maxTradesPerDay + 1; })).n, 0, '하루 매수 한도');
  assert.equal((await go({ pick: pick({ book: { spreadPct: 0.4 } }) })).n, 0, '호가 넓음 (후보 아님)');
  assert.equal((await go({ plan: { stop_price: 980, target_price: 1050 } })).n, 0, '손절 멂');
  assert.equal(M.mfState().buys.length, 0, '못 산 시도는 한도에 안 셈');
  // 하루 8번 · 45분 · 같은 코인 3시간 (시각을 앞당겨 놓고)
  const st = M.mfState(), now = Date.now();
  st.buys = Array.from({ length: 8 }, (_, i) => ({ at: now - 50 * MIN - i * MIN, m: `KRW-X${i}`, md: 'dry' }));
  fresh(e); e.mfSince = now - 100 * MIN;
  const kst = new Date(now + 9 * 3600e3).toISOString().slice(0, 10), first = new Date(now - 58 * MIN + 9 * 3600e3).toISOString().slice(0, 10);
  if (kst === first) assert.match(M.mfWhyNot(e, now), /오늘 바닥 매수 8번 다 씀/);
  st.buys = [{ at: now - 50 * MIN, m: 'KRW-AAA', md: 'dry' }];
  assert.equal(M.mfWhyNot(e, now), '', '45분 지남');
  const r = await go(); assert.equal(r.n, 0, '같은 코인 3시간 안');
  st.buys = [{ at: now - 20 * MIN, m: 'KRW-BBB', md: 'dry' }]; assert.match(M.mfWhyNot(e, now), /바닥 매수 20분 전 \(45분에 1번\)/);
  st.buys = [{ at: now - 20 * MIN, m: 'KRW-BBB', md: 'live' }]; assert.equal(M.mfWhyNot(e, now), '', '다른 거래 방식은 따로 셈');
});

test('엔진: ⏳ 작전이 못 닿고 끝남 → 값이 작전 가격 0.4% 안 · 손절선 위면 그 회의 후보로 ×0.3 · 멀면 안 삼', async () => {
  reset();
  const { e, said } = await engine();
  const T = Date.now(), w = (o = {}) => ({ market: 'KRW-AAA', name: '에이', entry: 996, setAt: T - 31 * MIN, expiresAt: T - MIN, kind: 'dip', scalp: true, plan: { stop_price: 990, target_price: 1015 }, ...o });
  const hold = () => res({ decision: 'HOLD', reason: 'ace', ace: { decision: 'HOLD', confidence: 70 }, wait: w() });
  // 회의 (90분 안이라 지금은 안 삼 · 작전 후보로 기억)
  fresh(e); e.mfSince = T - 30 * MIN; assert.equal(await e.buyStep(hold(), null), 'ace'); assert.equal(e.st.positions.length, 0); assert.ok(e.mfPool.has('KRW-AAA'));
  // 멀리 있음 → 안 삼
  e.mfSince = T - 100 * MIN; e.st.waits = [w()]; e.setPx(1003); await e.checkWaits(T); assert.equal(e.st.positions.length, 0, '0.4% 밖');
  // 0.4% 안 → 삼
  e.mfPool.set('KRW-AAA', { at: T, res: hold(), out: 'ace' }); said.length = 0;
  e.st.waits = [w()]; e.setPx(999); await e.checkWaits(T);
  const p = e.st.positions[0]; assert.ok(p, said.join('\n')); assert.equal(p.ai.mf, 1); assert.ok(said.some(t => /⏳ 작전 끝 무렵 가격 근처/.test(t)));
  assert.equal(e.busy, false, '바쁨 풀림');
  // 손절선 아래면 안 삼
  reset(); fresh(e); e.mfPool.set('KRW-AAA', { at: T, res: hold(), out: 'ace' }); e.st.waits = [w()]; e.setPx(989); await e.checkWaits(T); assert.equal(e.st.positions.length, 0);
});

test('깔때기: 회의마다 셈 · 작전 (실전·그림자) · 실제 매수·바닥 매수 · 결과 · 폰 보기 같음', () => {
  reset();
  const now = Date.now();
  M.mfCount(res(), 'buy', now); M.mfCount(res(), 'conf', now); M.mfCount(res({ decision: 'HOLD', reason: 'zen', ace: undefined }), 'zen', now);
  M.mfCount(res(), 'fee', now); M.mfCount(res({ decision: 'HOLD', bh: 1, ace: { decision: 'HOLD', bar: { from: 'BUY' } } }), 'ace', now); M.mfCount(res({ decision: 'HOLD', ace: { decision: 'HOLD' } }), 'risk', now);
  const d = M.mfDay(now); assert.deepEqual([d.m, d.ace, d.zen, d.conf, d.fee, d.etc], [6, 4, 1, 2, 1, 1]);
  S.save('waitLog', [{ at: now, out: 'fill' }, { at: now, out: 'exp' }, { at: now, out: 'buy' }, { at: now, sh: 1, out: 'exp' }, { at: now - 3 * DAY, out: 'exp' }]);
  const o = new Date(now - 5 * MIN).toISOString();
  const trades = [{ opened: o, at: o, mode: 'dry', via: 'meet', pct: 0.4, pnl: 40, ai: { mf: 1 } }, { opened: o, at: o, mode: 'dry', via: 'desk', pct: 1, pnl: 10 }, { opened: o, at: o, mode: 'dry', via: 'wait', pct: -0.2, pnl: -2, ai: { mf: 1 } }];
  const x = M.mfIn(M.mfSum(cfg0(), now, { trades, positions: [{ via: 'meet', openedAt: now - MIN, mode: 'dry' }] }));
  assert.deepEqual([x.w, x.wf, x.we, x.wsh, x.b, x.fb, x.rn, x.ra, x.rsum, x.ago], [3, 2, 1, 1, 3, 2, 2, 0.1, 0.2, 1]);
  assert.equal(M.mfFunnel(x), '회의 6번 → 승우 사자 4 → 다인 관망 1 · 확신도 막힘 2 · 기대<비용 1 · 기타 1 → 작전 3 (체결 2 · 만료 1 · 👻 1) → 실제 매수 3 (바닥 매수 2)');
  assert.equal(M.mfLine(x), '🛎 오늘 회의 6 → 승우 사자 4 → 실제 매수 3 (바닥 2) · 마지막 회의 매수 1분 전');
  assert.match(M.mfCard(x), /바닥 매수 결과 \(최근 20건\): 2건 · 평균 \+0\.10% · 합계 \+0\.20%/);
  // 폰: 서버가 보낸 값 그대로 (이상한 칸은 버림)
  const y = M.mfIn(JSON.parse(JSON.stringify({ ...x, junk: '<b>' }))); assert.deepEqual(y, x); assert.equal(y.junk, undefined);
  assert.equal(M.mfIn(null), null); assert.match(M.mfLine(M.mfIn({ ph: 'rest', u: now + DAY, rn: 6, rs: -2 })), /바닥 하루 쉼 ~\d\d\/\d\d \d\d:\d\d \(최근 6건 합 -2\.00%\)/);
  assert.match(read('app/js/srvhost.js'), /mf: \(\(\) => \{ try \{ return mfSum\(cfg, now, \{ trades, positions: st\.positions \|\| \[\] \}\); \}/);
  assert.match(read('app/js/viewer.js'), /st\.mf = mfIn\(M\.mf\) \|\| undefined;/);
  const m = read('app/js/main.js'); assert.match(m, /mfCard\(mfNow\(true\)\)/); assert.match(m, /mfLine\(mfNow\(\)\)/); assert.match(m, /S\.srvView\?\.\(\)\) return engine\.st\?\.mf/);
  const h = read('app/index.html'); assert.match(h, /<h2>🛎 회의 매수 깔때기 \(오늘\)<\/h2>/); assert.match(h, /id="mfcard"/); assert.match(h, /id="mfline"/);
});

test('⚙ meetFloor 네 곳 · 한 번 옮기기 · 💾 · 📋 · SW · README · 고정 파일 · 연결', () => {
  assert.equal(S.DEFAULT_SETTINGS.meetFloor, 'live'); assert.equal(S.DEFAULT_SETTINGS.mfV1, 1);
  const f = U.FIELDS.meetFloor; assert.equal(f[0], 'proof'); assert.ok(f[1].length <= 24, f[1]); assert.ok(f[2].length <= 40, f[2]);
  assert.match(read('app/index.html'), /<select name="meetFloor"><option value="live">[^<]+<\/option><option value="off">[^<]+<\/option><\/select>/);
  const m = read('app/js/main.js');
  assert.match(m, /f\.elements\.meetFloor\.value = c\.meetFloor === 'off' \? 'off' : 'live'/); assert.match(m, /c\.meetFloor = f\.elements\.meetFloor\.value === 'off' \? 'off' : 'live'/);
  const ls = new Map(), store = { getItem: k => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v) };
  ls.set('pt.settings', JSON.stringify({ mode: 'dry' })); assert.equal(S.mfMigrate(store), true); assert.equal(JSON.parse(ls.get('pt.settings')).meetFloor, 'live'); assert.equal(S.mfMigrate(store), false, '한 번만');
  ls.set('pt.settings', JSON.stringify({ meetFloor: 'off' })); S.mfMigrate(store); assert.equal(JSON.parse(ls.get('pt.settings')).meetFloor, 'off', '직접 고른 값 그대로');
  assert.deepEqual(S.mfFixS({ meetFloor: 'x' }), { meetFloor: 'live', mfV1: 1 }); assert.match(read('app/js/backup.js'), /if \(!\(o\.mfV1 >= 1\)\) mfFixS\(o\)/);
  assert.ok(B.LEVER_KEYS.includes('meetFloorSt') && B.LEVER_KEYS.includes('meetFloorDay'));
  const ln = PB.pbLanes().find(l => l.id === 'meetFloor'); assert.equal(ln.set, 'meetFloor'); assert.equal(ln.state({ cfg: cfg0(), now: Date.now() }), 'live'); assert.equal(ln.state({ cfg: cfg0({ meetFloor: 'off' }), now: Date.now() }), 'off');
  assert.match(read('app/sw.js'), /'js\/meetfloor\.js'/);
  assert.match(read('app/README.md'), /\n## v228\.\d+ 🛎 회의 매수 바닥 \(오래 못 사면 작게 삼\) · 회의 깔때기/);
  assert.doesNotMatch(read('app/js/meetfloor.js'), /claude|opus|sonnet|haiku|fable/i);
  assert.match(read('app/js/engine.js').trimEnd(), /installSp\(Engine\);$/);
  for (const f2 of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js', 'app/js/exitx.js', 'app/js/labhr.js']) assert.ok(!/meetfloor|meetFloor|\.mf\b/.test(read(f2)), f2);
  assert.match(read('app/js/simpass.js'), /import\('\.\/meetfloor\.js'\)\.then\(m => m\.mfInstall\(Engine\)\)/);
});

test('🔧 검사: 다른 장치 꼬리표 뗌 · 👔 실전 조건 주문이 지켜보는 코인은 후보 아님 · 🐘 나눠 사기 계획도 ×0.3 (되돌려 키우지 않음)', () => {
  const c = cfg0();
  const r = M.mfRes(M.mfCand(res({ am: '3', amK: 0.3, ad: '2', adF: 1, acd: { k: 'x' }, forceProbe: true, ai: { am: '3', ad: '2', adX: 1, rp: 1 }, ace: { decision: 'BUY', confidence: 70, av: { verdict: 'reject' }, am: '3', amS: 1 } }), 'conf', c));
  for (const k of ['am', 'amK', 'ad', 'adF', 'acd', 'forceProbe']) assert.equal(r[k], undefined, k);
  assert.deepEqual(r.ai, { rp: 1, mf: 1 }); assert.equal(r.ace.av, undefined); assert.equal(r.ace.am, undefined); assert.equal(r.ace.amS, undefined);
  const hold = o => res({ decision: 'HOLD', ace: { decision: 'HOLD', confidence: 70 }, wait: {}, ...o });
  assert.match(M.mfCand(hold({ amW: { live: true, g: '4' } }), 'ace', c).no, /조건 주문/);
  assert.ok(M.mfCand(hold({ amW: { live: false, g: '4' } }), 'ace', c)?.res, '연습 조건 주문은 그대로 후보');
  const pd = { ai: { mf: 1 }, krw: 25000, stopPct: 0.7, dca: { S: 50000 }, split: { rest: 0 } };
  const x = M.mfShrink(pd, c); assert.equal(x.tot, 50000); assert.equal(pd.krw, 15000); assert.equal(pd.dca, undefined); assert.equal(pd.split, undefined);
  assert.equal(M.mfShrink(pd, c), null, '한 번만');
});

test('🔧 검사: 🔁 재회의 코인은 고르지 않음 · 산 뒤 같은 코인 👔·⏳·한 봉 더 보기 끝', async () => {
  reset();
  const { e } = await engine();
  fresh(e); e.mfSince = Date.now() - 100 * MIN; e.st.reMeet = { market: 'KRW-AAA' };
  assert.equal(await e.buyStep(res(), null), 'conf'); assert.equal(e.st.positions.length, 0, '재회의 코인'); assert.equal(M.mfState().buys.length, 0);
  delete e.st.reMeet;
  const ended = [];
  e.amOn = [{ m: 'KRW-AAA', live: true }, { m: 'KRW-BBB', live: true }]; e.amEnd = (x, o) => { ended.push(['am', x.m, o]); e.amOn = e.amOn.filter(y => y !== x); };
  e.acOn = [{ m: 'KRW-AAA', live: true }]; e.acEnd = (x, o) => { ended.push(['ac', x.m, o]); e.acOn = e.acOn.filter(y => y !== x); };
  e.nmW = [{ m: 'KRW-AAA' }, { m: 'KRW-CCC' }];
  fresh(e); e.mfSince = Date.now() - 100 * MIN;
  await e.buyStep(res(), null);
  assert.equal(e.st.positions[0]?.ai?.mf, 1);
  assert.deepEqual(ended, [['am', 'KRW-AAA', 'floor'], ['ac', 'KRW-AAA', 'floor']]);
  assert.deepEqual(e.amOn.map(x => x.m), ['KRW-BBB']); assert.deepEqual(e.nmW.map(x => x.m), ['KRW-CCC']);
  delete e.amOn; delete e.acOn; delete e.amEnd; delete e.acEnd; delete e.nmW;
});

test('🔧 검사: 🎚 cfd 는 복사 · 바닥 매수엔 🔓 구제 꼬리표 안 붙음', async () => {
  const c = cfg0(), r0 = res({ cfd: { v: 50, thr: 60, cc: [50, 50, 60, 0] } }), r = M.mfRes(M.mfCand(r0, 'conf', c));
  assert.notEqual(r.cfd, r0.cfd); assert.notEqual(r.cfd.cc, r0.cfd.cc);
  class F { v196Pre(x) { x.cfd.cgr = 1; x.cfd.cc = [...x.cfd.cc.slice(0, 4), 1]; return 'lowconf'; } }
  M.mfInstall(F); const f = new F();
  assert.equal(f.v196Pre(r), '', '🎚 넘김'); assert.equal(r.cfd.cgr, undefined); assert.equal(r.cfd.cc.length, 4);
  const plain = res({ cfd: { cc: [1, 2, 3, 0] } }); assert.equal(f.v196Pre(plain), 'lowconf', '보통 회의는 그대로'); assert.equal(plain.cfd.cgr, 1);
});
