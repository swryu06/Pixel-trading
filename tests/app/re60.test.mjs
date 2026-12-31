// 🔁 v161 판 지 60분 안 된 코인(힘 빠져 판 것·손실) 다시 안 사기 (⚙ re60) + 🧪 부검 막기 규칙 정직한 시험 (⚙ autT)
//  re60: 미리 정한 규칙 하나 · 매번 따로 시험(원인 고르기 밖 · 제 자리) · 예전 거래는 일지로 '판 뒤 몇 분'을 채워 첫날부터 판단
//  정직한 시험: 막힌 거래 vs 남긴 거래 Welch t ≥ 2 · 앞·뒤 절반 모두 남긴 쪽이 나아야 켬 · 켠 뒤엔 t ≥ 1 동안 유지
//   t 가 모자란 규칙은 ⚠ 표시만, 같은 자리를 통과 규칙이 차지하거나 남긴 거래 평균 ≥ 0 일 때만 내림
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../../app/js/autopsy.js';
import * as J from '../../app/js/journal.js';
import * as S from '../../app/js/store.js';
import { DEFAULT_SETTINGS } from '../../app/js/store.js';

const T0 = Date.parse('2026-12-01T00:00:00Z');
const iso = ms => new Date(ms).toISOString();
const M = 60e3;
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const tr = (mk, openMin, holdMin, o = {}) => ({ market: mk, opened: iso(T0 + openMin * M), at: iso(T0 + (openMin + holdMin) * M), holdMin, mode: 'live', pct: 0.1, why: 'target', ...o });
const rule = id => A.RULES.find(r => r.id === id);

test('🔁 일지로 채우기: 같은 코인 직전 거래 중 판 시각이 이번에 산 시각보다 앞선 것 · 180분 넘으면 없음 · 매수 때 숫자가 있으면 그대로', () => {
  const a = tr('KRW-A', 0, 30, { why: 'scalptime', pct: -0.2 });          // 30분에 팖
  const b = tr('KRW-A', 50, 20, { pct: -0.6, why: 'stop' });              // 20분 뒤 다시 삼
  const c = tr('KRW-A', 300, 10);                                          // 230분 뒤
  const d = tr('KRW-B', 55, 10);                                           // 다른 코인
  const e = tr('KRW-A', 75, 10, { ent: { pos: 40, re: 3, reWhy: 'target', rePct: 1 } });
  const g = { ghost: 1, kind: 'skip', at: iso(T0 + 100 * M), market: 'KRW-A', pct: -0.4 }; // 👻 유령: 막힌 시각 기준
  const gone = tr('KRW-A', 80, 5, { gone: true });
  const rows = A.reFill([a, b, c, d, e, g], [a, b, c, d, e, g, gone]);
  assert.equal(rows[0].rb, undefined);
  assert.deepEqual(rows[1].rb, { re: 20, reWhy: 'scalptime', rePct: -0.2 });
  assert.equal(rows[2].rb, undefined, '180분 넘음');
  assert.equal(rows[3].rb, undefined);
  assert.equal(rows[4], e, '매수 때 숫자 그대로');
  assert.deepEqual(rows[5].rb, { re: 15, reWhy: 'target', rePct: 0.1 }, '유령은 막힌 시각 · 수동 정리는 판 것으로 안 셈');
  assert.ok(rows[1] !== b && b.rb === undefined, '원본은 안 바꿈');
});

test('🔁 re60 규칙: 60분 안 · (20분 점검·60분 정리·매도 회의로 판 것 또는 손실로 판 것)', () => {
  const hit = e => rule('re60').skip({ ent: e });
  assert.equal(hit({ re: 30, reWhy: 'scalptime', rePct: 0.1 }), true);
  for (const w of ['scalpmax', 'meetsell', 'meethalf']) assert.equal(hit({ re: 59, reWhy: w, rePct: 0.3 }), true, w);
  assert.equal(hit({ re: 30, reWhy: 'stop', rePct: -0.8 }), true, '손실');
  assert.equal(hit({ re: 30, reWhy: 'trailstop', rePct: 0 }), true, '본전');
  assert.equal(hit({ re: 30, reWhy: 'target', rePct: 1.2 }), false, '목표가로 이익');
  assert.equal(hit({ re: 60, reWhy: 'scalptime', rePct: -0.2 }), false, '60분');
  assert.equal(hit({ pos: 40 }), false);
  assert.equal(rule('re60').skip({ ent: { pos: 40 }, rb: { re: 10, reWhy: 'meetsell', rePct: 0.2 } }), true, '일지로 채운 값');
  assert.equal(A.autCheck({ ent: { re: 10, reWhy: 'scalptime', rePct: -0.1 } }, { active: ['re60'] }).ids[0], 're60');
});

// 평균이 마이너스인 거래: 아무 관계 없는 규칙(꼭대기 pos85)이 40%를 막아도 예전 시험은 통과
const rc = n => many(n, i => ({ at: iso(T0 + i * 3600e3), market: 'KRW-X' + i, pct: [0.4, -0.6, -0.5][i % 3], ent: { pos: i % 5 < 2 ? 95 : 40 }, sit: [] }));
const randomCase = () => rc(40);
test('🧪 정직한 시험: 막힌 비율 × 평균 손실만으로 통과하던 무작위 규칙은 불통 · 진짜 나쁜 거래를 막는 규칙은 통과', () => {
  const ts = randomCase();
  const old = A.testRule(rule('pos85'), ts);
  assert.ok(old.pass, '예전 시험은 통과 (무작위 수준)');
  const h = A.testRule(rule('pos85'), ts, {}, { honest: true });
  assert.equal(h.pass, false); assert.match(h.why, /t /); assert.ok(Math.abs(h.t) < 1, String(h.t));
  assert.equal(h.hon, 1); assert.ok(Number.isFinite(h.kw) && Number.isFinite(h.bw));
  // 꼭대기 거래가 정말 나쁨 (막힌 −1 vs 남긴 +0.2 근처)
  const real = many(40, i => ({ at: iso(T0 + i * 3600e3), market: 'KRW-X' + i, pct: i % 4 === 0 ? -1 - (i % 3) * 0.1 : 0.2 + (i % 3) * 0.05, ent: { pos: i % 4 === 0 ? 95 : 40 }, sit: [] }));
  const r = A.testRule(rule('pos85'), real, {}, { honest: true });
  assert.ok(r.pass, r.why); assert.ok(r.t >= 2); assert.equal(r.bw, 0); assert.equal(r.kw, 100);
  // 앞 절반만 나쁘고 뒤 절반은 막힌 쪽이 더 나으면 불통 (전체 t 는 넘어도)
  const half = real.map((t, i) => i >= 20 && t.ent.pos > 85 ? { ...t, pct: 0.6 } : i < 20 && t.ent.pos > 85 ? { ...t, pct: -3 } : t);
  const hh = A.testRule(rule('pos85'), half, {}, { honest: true });
  assert.ok(hh.gain >= A.AUT.minGain, String(hh.gain)); assert.equal(hh.pass, false); assert.match(hh.why, /절반/);
  // 막기 규칙이 아닌 것(넓힘·눌림·회의)은 예전 그대로
  assert.equal(A.testRule(rule('wide'), real, {}, { honest: true }).hon, undefined);
});

test('🧪 적용 중인 규칙: t ≥ 1 이면 유지 · 못 미치면 ⚠ 표시하고 남긴 거래 평균이 마이너스면 유지(손해 거래만 다시 들이지 않게) · 0 이상이면 내림', () => {
  const ts = randomCase();                                            // 남긴 거래 평균 마이너스, pos85 t ≈ 0
  const aut = {};
  const ev = A.evalRules(ts, aut, ['pos85'], { honest: true });
  assert.ok(ev.active.includes('pos85'));
  const x = ev.tests.find(t => t.id === 'pos85');
  assert.equal(x.flag, true); assert.ok(x.km < 0);
  // 남긴 거래 평균이 플러스면 내림
  const up = ts.map(t => ({ ...t, pct: t.pct + 0.6 }));             // 막힌 거래도 평균 +: 예전 시험이면 이득 없음 → 예전에도 내림
  const up2 = ts.map((t, i) => ({ ...t, pct: t.ent.pos > 85 ? (i % 2 ? -0.6 : 0.55) : (i % 2 ? 0.1 : 0) })); // 막힌 쪽 평균 약간 − (흩어짐 큼), 남긴 쪽 +
  const t2 = A.testRule(rule('pos85'), up2, {}, { honest: true });
  assert.ok(t2.gain > 0 && t2.g2 > 0 && t2.t < 1 && t2.km >= 0, JSON.stringify(t2));
  assert.ok(A.evalRules(up2, aut, ['pos85']).active.includes('pos85'), '예전 시험이면 유지');
  assert.ok(!A.evalRules(up2, aut, ['pos85'], { honest: true }).active.includes('pos85'), '남긴 거래 평균 ≥ 0 → 내림');
  assert.ok(!A.evalRules(up, aut, ['pos85'], { honest: true }).active.includes('pos85'));
  // t ≥ 1 이면 ⚠ 없이 유지
  const ok = ts.map(t => (t.ent.pos > 85 ? { ...t, pct: t.pct - 0.3 } : t));
  const e3 = A.evalRules(ok, aut, ['pos85'], { honest: true });
  assert.ok(e3.active.includes('pos85')); assert.equal(e3.tests.find(t => t.id === 'pos85').flag, undefined);
});

test('🧪 ⚠ 규칙은 같은 자리를 통과 규칙이 차지하면 내림 · 같은 자리는 t 큰 순 (새 규칙은 처음 통과 뒤 새 거래 15건으로 한 번 더 확인하고 켬)', () => {
  // 꼭대기(pos85)는 무작위 수준, 급등(surge)은 진짜 나쁜 거래를 막음 → 원인 'chase' 자리는 surge
  const mk = n => rc(n).map((t, i) => (i % 7 === 3 ? { ...t, sit: ['surge'], pct: -1.2 - (i % 2) * 0.1 } : t));
  const autOf = ts => Object.fromEntries(ts.filter(t => t.pct < 0).map(t => [A.autKey(t), { at: t.at, pct: t.pct, pnl: -100, main: 'chase', cs: ['chase'] }]));
  const ts = mk(40), aut = autOf(ts);
  const ev = A.evalRules(ts, aut, ['pos85'], { honest: true });
  const sx = ev.tests.find(t => t.id === 'surge');
  assert.ok(sx.pass); assert.match(sx.wait, /처음 통과/);
  assert.deepEqual(ev.active, ['pos85'], '처음 통과한 규칙은 아직 안 켬 → ⚠ 규칙이 자리를 지킴');
  assert.equal(ev.cand.surge, Date.parse(ts.at(-1).at));
  const ts2 = mk(56), ev2 = A.evalRules(ts2, autOf(ts2), ['pos85'], { honest: true, cand: ev.cand });
  assert.deepEqual(ev2.active, ['surge'], '새 거래 16건(급등 2건)에서도 막힌 쪽이 나쁨 → 켜고 ⚠ 규칙은 내림');
  assert.equal(ev2.cand, undefined);
  assert.ok(A.evalRules(ts, aut, ['pos85']).active.includes('pos85'), '예전: 적용 중 규칙이 먼저');
});

// 다시 산 거래(판 지 20분, 20분 점검으로 판 코인)는 손실, 나머지는 소폭 이익
const reCase = (k1 = 10, n1 = 20) => {
  const out = [];
  for (let k = 0; k < k1; k++) {
    const o = k * 360;
    out.push(tr(`KRW-R${k}`, o, 30, { why: 'scalptime', pct: -0.1 }));
    out.push(tr(`KRW-R${k}`, o + 50, 30, { why: 'stop', pct: -0.8 - (k % 3) * 0.05 }));
  }
  for (let i = 0; i < n1; i++) out.push(tr(`KRW-N${i}`, i * 180 + 100, 20, { pct: 0.2 + (i % 3) * 0.05 }));
  return out.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
};
test('🔁 re60 은 원인 고르기 밖에서 매번 시험 · 일지로 채운 예전 거래로 첫날 판단 · 제 자리 (적용 2개 한도와 따로) · ⚙ 끄면 안 시험', () => {
  const ts = reCase(), rows = A.reFill(ts);
  const ev = A.evalRules(rows, {}, [], { re60: true });
  const x = ev.tests.find(t => t.id === 're60');
  assert.equal(x.blocked, 10); assert.ok(x.pass, x.why); assert.ok(x.t >= 2);
  assert.deepEqual(ev.top, []); assert.deepEqual(ev.active, [], '첫날: 일지로 판단해 처음 통과 → 새 거래로 한 번 더 확인');
  assert.match(x.wait, /처음 통과/); assert.ok(ev.cand.re60 > 0);
  const more = A.reFill(reCase(15, 30)), ev1 = A.evalRules(more, {}, [], { re60: true, cand: ev.cand });
  assert.deepEqual(ev1.active, ['re60'], '그 뒤 새 거래 20건(다시 산 것 5건)에서도 나쁨 → 켬');
  assert.equal(A.evalRules(ts, {}, [], { re60: true }).active.length, 0, '일지로 안 채우면 매수 때 숫자가 없어 모름');
  assert.equal(A.evalRules(rows, {}, ['re60']).tests.find(t => t.id === 're60'), undefined, '⚙ 끄면 시험도 적용도 안 함');
  // 다른 규칙 2개가 적용 중이어도 re60 은 제 자리
  const both = rows.map((t, i) => ({ ...t, ent: { ...(t.ent || {}), btc: i % 6 === 0 ? -0.3 : 0.1, pos: i % 6 === 1 ? 95 : 40 } }));
  const e2 = A.evalRules(both, {}, ['btc02', 'pos85', 're60'], { re60: true });
  assert.ok(e2.active.includes('re60'));
  assert.ok(e2.active.filter(id => id !== 're60').length <= A.AUT.maxActive);
  // 다시 산 거래가 다른 거래만큼 괜찮으면 안 켬
  const fine = A.reFill(ts.map(t => (t.why === 'stop' ? { ...t, pct: 0.25 } : t)));
  assert.ok(!A.evalRules(fine, {}, [], { re60: true }).active.includes('re60'));
});

test('🔁 autopsyRun: 일지로 채워 첫날 켬 (1분봉 안 받음) · 엔진 매수 때 숫자에 판 뒤 몇 분 · 적용 중이면 매수 직전에 막고 유령 남김', async () => {
  S.save('autopsy', {}); S.save('autRules', { active: [] }); S.save('autGhost', []);
  const api = { candles: async () => { throw new Error('안 불러야 함'); } };
  const ts = reCase();
  const r1 = await A.autopsyRun(api, ts, 0.18, { now: T0 + 7 * 86400e3, wait: 0, mode: 'live', re60: true, honest: true });
  assert.deepEqual(r1.added, []); assert.ok(A.autRules().cand.re60 > 0, '첫날 처음 통과 → 후보');
  const r = await A.autopsyRun(api, reCase(15, 30), 0.18, { now: T0 + 7 * 86400e3, wait: 0, mode: 'live', re60: true, honest: true });
  assert.deepEqual(r.added, ['re60']);
  S.save('autRules', { active: [] });
  const r0 = await A.autopsyRun(api, ts, 0.18, { now: T0 + 7 * 86400e3, wait: 0, mode: 'live' });
  assert.deepEqual(r0.ev.active, [], '⚙ re60 끔');
  assert.equal(DEFAULT_SETTINGS.re60, true); assert.equal(DEFAULT_SETTINGS.autT, true);
  // 엔진: 매수 때 숫자(ent)에 이 모드에서 판 지 몇 분
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05 });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.api = { ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: 1000, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })), candles: async () => [], orderbook: async () => [], warnings: async () => [] };
  const now = Date.now();
  S.save('journal', [{ market: 'KRW-AAA', at: iso(now - 20 * M), mode: 'dry', why: 'scalptime', pct: -0.12 }, { market: 'KRW-AAA', at: iso(now - 10 * M), mode: 'live', why: 'target', pct: 1 }]);
  const pick = { market: 'KRW-AAA', name: '에이', seenAt: now, ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7, weather: { tier: 'clear', mult: 1, word: '맑음', pctile: 20, hours: 70 } }, sf: { m5: { atrPct: 0.4 } }, f: { atrPct: 1 } };
  const ent = e.entOf(pick);
  assert.deepEqual([ent.re, ent.reWhy, ent.rePct], [20, 'scalptime', -0.12], '실전 거래는 안 셈 (모드)');
  e.cfg.re60 = false; assert.equal(e.entOf(pick).re, undefined, '⚙ 끄면 예전 숫자 그대로'); e.cfg.re60 = true;
  S.save('autRules', { active: ['re60'] });
  const res = { market: 'KRW-AAA', name: '에이', regime: 'risk_on', decision: 'BUY', pick, plan: { stop_price: 993, target_price: 1012 }, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: 90 }, zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {} };
  assert.equal(await e.propose(res), 'autopsy');
  assert.equal(e.st.positions.length, 0);
  const g = A.ghosts().at(-1);
  assert.deepEqual([g.kind, g.ids, g.ent.re], ['skip', ['re60'], 20]);
  S.save('autRules', { active: [] }); S.save('autGhost', []); S.save('journal', []); S.save('autopsy', {});
});
