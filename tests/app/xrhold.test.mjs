// 🎯 v161 ✋ 관망 이유 막기 · 🚪 회의 문턱을 '규칙대로 팔았으면'(xr · anNet, 비용 뺌)으로 판단 (⚙ zenXr · gateNet)
//  ✋ xr 15건 넘게 · 절반 넘게 남음 · 평균 + · t ≥ 1.5 일 때만 막음 · xr 없는 관망은 뺌(1시간 뒤 가격으로 대신 안 함)
//     막은 판정의 xr 평균 < 0(10건) 또는 막아서 산 실제 거래(zb) 평균 < 0(10건)이면 풂
//  🚪 anNet 30건이면 평균 anNet < 0, 아니면 30분 뒤 − 왕복 비용 · 쫓는 후보(ch, 문턱 전 기록)가 나머지보다 정말 못할 때만 뺌
import test from 'node:test';
import assert from 'node:assert/strict';
import * as J from '../../app/js/journal.js';
import * as G from '../../app/js/meetgate.js';
import * as S from '../../app/js/store.js';
import { DEFAULT_SETTINGS } from '../../app/js/store.js';

const cfg = { feePct: 0.04, slippagePct: 0.05 }; // 왕복 0.18%
const T0 = Date.parse('2026-12-01T00:00:00Z');
const iso = ms => new Date(ms).toISOString();
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
// 회의 i: 도현 판정 줄(ZEN) + 같은 회의·같은 코인 점수판 줄(TEAM, xr = 규칙대로 팔았으면) — 회의마다 다른 코인 (같은 코인 60분 안 줄은 한 묶음)
const meet = (i, { verdict = 'HOLD', codes = ['chasing_top'], ret = 0.6, xr = -0.3, zb, mk = `KRW-A${i}` } = {}) => {
  const at = iso(T0 + i * 15 * 60e3);
  return [{ src: 'ZEN', at, market: mk, verdict, ret, ...(codes ? { codes } : {}), ...(zb ? { zb } : {}) }, ...(xr == null ? [] : [{ src: 'TEAM', at, market: mk, ret, xr }])];
};
const rowOf = (w, k = 'chasing_top') => w.rows.find(r => r.k === k);

(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('✋ 1시간 뒤엔 올랐지만 규칙대로 팔았으면 손해인 관망 이유는 안 막음 (예전엔 막아서 억지 매수) · ⚙ 끄면 예전 그대로', () => {
  const list = many(20, i => meet(i, { ret: 0.6, xr: i % 2 ? -0.2 : -0.4 })).flat();
  const w = J.zenWhy(cfg, list, []);
  assert.equal(w.xr, true);
  assert.deepEqual(w.block, [], '규칙대로 팔았으면 평균 −0.3% → 막지 않음');
  const r = rowOf(w);
  assert.equal(r.xn, 20); assert.equal(r.xAvg, -0.3); assert.equal(r.xUp, 0);
  assert.equal(r.n, 20); assert.equal(r.avg, 0.6); assert.equal(r.up, 100, '1시간 뒤 가격은 보여 주기만');
  assert.deepEqual(J.zenWhy({ ...cfg, zenXr: false }, list, []).block, ['chasing_top'], '⚙ zenXr 끔 = 예전 (1시간 뒤 가격)');
});

test('✋ 막기는 xr 로만: 15건 넘게 · 절반 넘게 남음 · 평균 + · t ≥ 1.5 (1시간 뒤 가격이 비용 아래여도)', () => {
  const sure = many(16, i => meet(i, { ret: 0.05, xr: 0.3 + (i % 4) * 0.05 })).flat();
  const w = J.zenWhy(cfg, sure, []);
  assert.deepEqual(w.block, ['chasing_top']);
  assert.ok(rowOf(w).xt >= 1.5, String(rowOf(w).xt));
  // 절반 넘게 남고 평균도 + 지만 흩어짐이 커서 t < 1.5 → 안 막음
  const noisy = many(16, i => meet(i, { ret: 0.05, xr: i < 9 ? 0.6 : -0.7 })).flat();
  const n = rowOf(J.zenWhy(cfg, noisy, []));
  assert.ok(n.xUp > 50 && n.xAvg > 0 && n.xt < 1.5, JSON.stringify(n));
  assert.equal(n.block, false);
  // 14건이면 아직 판단 안 함
  assert.equal(rowOf(J.zenWhy(cfg, sure.slice(0, 28), [])).block, false);
  assert.equal(rowOf(J.zenWhy(cfg, sure.slice(0, 28), [])).xn, 14);
});

test('✋ 점수판 xr 이 없는 관망은 빼고 1시간 뒤 가격으로 대신하지 않음', () => {
  const list = many(20, i => meet(i, { ret: 0.6, xr: null })).flat();
  const w = J.zenWhy(cfg, list, []);
  assert.equal(w.noXr, 20);
  assert.equal(rowOf(w).xn, 0);
  assert.deepEqual(w.block, []);
  // 다른 회의 시각·다른 코인의 xr 은 안 붙음
  const off = many(20, i => [{ src: 'ZEN', at: iso(T0 + i * 15 * 60e3), market: 'KRW-A', verdict: 'HOLD', ret: 0.1, codes: ['chasing_top'] }, { src: 'TEAM', at: iso(T0 + i * 15 * 60e3 + 1), market: 'KRW-A', xr: 0.5 }, { src: 'TEAM', at: iso(T0 + i * 15 * 60e3), market: 'KRW-B', xr: 0.5 }]).flat();
  assert.equal(rowOf(J.zenWhy(cfg, off, [])).xn, 0);
});

test('✋ 풀기: 막은 판정(zb)의 xr 평균 < 0 (10건) · 막아서 산 실제 거래(zb) 평균 < 0 (10건)', () => {
  const base = many(16, i => meet(i, { ret: 0.6, xr: 0.3 + (i % 4) * 0.05 })).flat();
  assert.deepEqual(J.zenWhy(cfg, base, []).block, ['chasing_top']);
  // 막은 뒤 판정 10건: 1시간 뒤엔 올랐지만(예전엔 안 풂) 규칙대로 팔았으면 손해 → 풂
  const zbRows = many(10, i => meet(100 + i, { verdict: 'BUY', codes: null, zb: ['chasing_top'], ret: 0.5, xr: -0.2 })).flat();
  const w = J.zenWhy(cfg, base.concat(zbRows), []);
  assert.equal(rowOf(w).after, 10); assert.equal(rowOf(w).afterAvg, -0.2);
  assert.equal(rowOf(w).block, false);
  // 막아서 산 실제 거래 10건 평균 −0.25% → 풂 (9건이면 아직)
  const tr = n => many(n, i => ({ at: iso(T0 + i * 3600e3), market: `KRW-A${i}`, mode: 'live', pct: -0.25, zb: ['chasing_top'] }));
  const live = { ...cfg, mode: 'live' };
  assert.equal(rowOf(J.zenWhy(live, base, tr(9))).block, true);
  const w2 = J.zenWhy(live, base, tr(10));
  assert.equal(rowOf(w2).tn, 10); assert.equal(rowOf(w2).tAvg, -0.25); assert.equal(rowOf(w2).block, false);
  assert.equal(rowOf(J.zenWhy(live, base, tr(10).map(t => ({ ...t, mode: 'dry' })))).block, true, '다른 모드 거래는 안 셈');
  assert.equal(rowOf(J.zenWhy(live, base, tr(10).map(t => ({ ...t, gone: true })))).block, true, '수동 정리는 안 셈');
});

test('🚪 문턱: 규칙대로 팔았으면 30건이 평균 마이너스 + (🔧 v199) 안 고른 코인보다 정말 못할 때만 켬 · 모자라면 30분 뒤 − 왕복 비용 · ⚙ 끄면 예전', () => {
  const at = i => iso(T0 + i * 15 * 60e3), rest = (n, v = 0.1) => many(n, i => ({ at: at(i), picked: false, ret30: 0, xn: v + (i % 3 - 1) * 0.05 }));
  const rows = [...many(40, i => ({ at: at(i), picked: true, ret30: 0.2, anNet: i % 2 ? -0.1 : -0.2 })), ...rest(40)];
  const g = G.gateState(rows, G.GATE, { net: true, rt: 0.18 });
  assert.equal(g.on, true); assert.equal(g.lab, 'an'); assert.equal(g.avg, -0.15); assert.match(g.why, /규칙대로 팔았으면 평균 -0.15%/); assert.equal(g.vs.ok, true);
  assert.equal(G.gateState(rows).on, false, '⚙ gateNet 끔 = 예전 (30분 뒤 +0.2%)');
  assert.equal(G.gateState(rows.filter(r => r.picked), G.GATE, { net: true }).on, false, '🔧 안 고른 코인 기록이 없으면 안 켬');
  assert.equal(G.gateState([...rows.filter(r => r.picked), ...rest(40, -0.4)], G.GATE, { net: true }).on, false, '🔧 안 고른 코인이 더 못하면 안 켬 (회의 후보 탓이 아님)');
  // 채점 29건 → 30분 뒤 − 왕복 비용 (행의 rt, 없으면 설정)
  const few = [...many(40, i => ({ at: at(i), picked: true, ret30: 0.1, ...(i < 29 ? { anNet: -0.5 } : {}) })), ...rest(40).map(r => ({ ...r, ret30: 0.3 }))];
  const f = G.gateState(few, G.GATE, { net: true, rt: 0.18 });
  assert.equal(f.lab, 'ret'); assert.equal(f.on, true); assert.equal(f.avg, -0.08);
  assert.equal(G.gateState(few.map(r => ({ ...r, rt: 0.05 })), G.GATE, { net: true, rt: 0.18 }).on, false, '행의 실제 왕복 비용 0.05 → +0.05');
  assert.equal(G.gateState(few.slice(0, 20), G.GATE, { net: true, rt: 0.18 }).on, false, '20건 → 아직 문턱 없음');
  assert.equal(G.gateState(many(40, () => ({ picked: false, ret30: -1, anNet: -1 })), G.GATE, { net: true }).on, false, '회의 후보만');
  // 🔧 v199 새 줄(pg)은 실제 계획 ln 으로 · 채점 전(ln null)이면 안 셈
  assert.equal(G.netOf({ pg: 1, ln: 0.3, anNet: -1 }), 0.3); assert.equal(G.netOf({ pg: 1, ln: null, anNet: -1 }), null); assert.equal(G.netOf({ anNet: -1, xn: 2 }), -1); assert.equal(G.netOf({ xn: 2 }), 2);
});

test('🚪 쫓는 후보 전제: 양쪽 30건 넘게, 쫓는 후보가 나머지보다 못하고 t ≥ 1 일 때만 뺌 · 🔧 v199 모자라면 안 뺌', () => {
  const at = i => iso(T0 + i * 15 * 60e3), rest = many(120, i => ({ at: at(i), picked: false, xn: 0.2 + (i % 3 - 1) * 0.05 }));
  const bad = many(40, i => ({ at: at(i), picked: true, ret30: -0.1, anNet: -0.2, ch: 0 }));
  const ch = (a, n = 40) => many(n, i => ({ at: at(40 + i), picked: true, ret30: -0.1, anNet: a + (i % 3 - 1) * 0.1, ch: 1 }));
  const nonN = many(40, i => ({ at: at(80 + i), picked: true, ret30: -0.1, anNet: -0.1 + (i % 3 - 1) * 0.1, ch: 0 }));
  let g = G.gateState([...bad, ...ch(-0.4), ...nonN, ...rest], G.GATE, { net: true });
  assert.equal(g.on, true); assert.equal(g.prem.ok, true); assert.equal(g.cut, true);
  assert.ok(g.prem.t >= 1 && g.prem.a1 < g.prem.a0, JSON.stringify(g.prem));
  // 쫓는 후보가 나머지와 비슷하면(같은 평균) 빼지 않음
  g = G.gateState([...bad, ...ch(-0.1), ...nonN, ...rest], G.GATE, { net: true });
  assert.equal(g.on, true); assert.equal(g.prem.ok, false); assert.equal(g.cut, false);
  // 🔧 v199 29건이면 판단 전 → 빼지 않음 (예전엔 뺐음)
  g = G.gateState([...bad, ...ch(-0.1, 29), ...nonN, ...rest], G.GATE, { net: true });
  assert.equal(g.prem.ok, null); assert.equal(g.cut, false); assert.equal(g.prem.n1, 29);
  // 쫓는 후보 표시(ch)가 없는 예전 기록은 비교에 안 씀
  assert.equal(G.chasePremise(many(80, () => ({ picked: true, anNet: -1 }))).n1, 0);
});

test('🚪 시완 채점 기록에 회의 후보가 쫓는 자리였나(ch)를 문턱 전에 남김 (고르지 않은 코인은 안 남김)', () => {
  S.save('simcal', []);
  const sim = m => ({ market: m, price: 1000, stopPct: 0.7 });
  const pick = (m, sf, f = { trend1h: 'up' }) => ({ market: m, name: m, sf, f });
  J.recordSimScalp({ sim: [sim('KRW-A'), sim('KRW-B'), sim('KRW-C')], picks: [pick('KRW-A', { ret30m: 2.1 }), pick('KRW-B', { ret30m: 0.2, vsVwap60mPct: 0.1, m5: { rsi14: 50 } })] }, iso(T0));
  const rs = J.simcal();
  assert.deepEqual(rs.map(r => [r.market, r.picked, r.ch]), [['KRW-A', true, 1], ['KRW-B', true, 0], ['KRW-C', false, undefined]]);
  assert.ok(!JSON.stringify(rs).match(/[^\x00-\x7f]/), '저장은 ASCII');
  S.save('simcal', []);
});

test('🎯 엔진 연결: 회의 문턱은 ⚙ gateNet 으로 · 막힌 관망 이유로 산 거래는 zb 가 결재 대기 → 포지션 → 거래 일지까지', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../../app/js/engine.js', import.meta.url), 'utf8');
  assert.match(src, /gateState\(J\.simcal\(\), undefined, \{ net: this\.cfg\.gateNet !== false/);
  assert.match(src, /if \(gs\.on && gs\.cut !== false\)/);
  assert.equal(DEFAULT_SETTINGS.zenXr, true); assert.equal(DEFAULT_SETTINGS.gateNet, true);
  const html = (await import('node:fs')).readFileSync(new URL('../../app/index.html', import.meta.url), 'utf8');
  assert.match(html, /name="zenXr"/); assert.match(html, /name="gateNet"/);
  S.save('journal', []); S.save('autRules', { active: [] });
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05 });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.api = { ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: 1000, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })), candles: async () => [], orderbook: async () => [], warnings: async () => [] };
  const res = zen => ({ market: 'KRW-AAA', name: '에이', regime: 'risk_on', decision: 'BUY',
    pick: { market: 'KRW-AAA', name: '에이', seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7, weather: { tier: 'clear', mult: 1, word: '맑음', pctile: 20, hours: 70 } }, sf: { m5: { atrPct: 0.4 } }, f: { atrPct: 1 } },
    plan: { stop_price: 993, target_price: 1012 }, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: 90 },
    zen: { thesis: 't', invalidation: 'i', key_evidence: [], ...zen }, debate: [], analysts: {} });
  assert.equal(await e.propose(res({ verdict: 'BUY', forced: 'HOLD', zb: ['chasing_top'] })), 'buy');
  const pos = e.st.positions[0];
  assert.deepEqual(pos.zb, ['chasing_top']);
  await e.close(pos, 'scalptime', 998);
  assert.deepEqual(J.trades().at(-1).zb, ['chasing_top']);
  // 다른 이유가 남아 관망 그대로였던 판정(zb 있지만 매수 아님)에서 나온 매수는 표시 안 함
  e.st.positions = []; e.st.pending = null;
  assert.equal(await e.propose({ ...res({ verdict: 'HOLD', zb: ['chasing_top'] }), market: 'KRW-BBB', pick: { ...res({}).pick, market: 'KRW-BBB' } }), 'buy');
  assert.equal(e.st.positions[0].zb, undefined);
  S.save('journal', []);
});
