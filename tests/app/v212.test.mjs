// 🎯 v212 전담 코인 데스크 (유진): 고르기(줄이기·버티기) · 합의 규칙 · 그림자 지정가 체결 · 그림자 → 실전 · 쉼 · 재진입 · 미래 안 봄 · 매수는 늘 공통 관문
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/desk.js');
const SU_ID0 = (await import('../../app/js/setups.js')).SU_IDS[0];
const DU = await import('../../app/js/deskui.js');
const BK = await import('../../app/js/book.js');
const J = await import('../../app/js/journal.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const KST = s => Date.parse(s + '+09:00');

test('🎯 ① 고르기 때: 처음 · 6시간 · 한국 09:00 을 넘을 때', () => {
  assert.equal(D.selDue(0), true);
  const a = KST('2026-12-01T08:30:00');
  assert.equal(D.selDue(a, a + 20 * 60e3), false, '08:50 아직');
  assert.equal(D.selDue(a, a + 40 * 60e3), true, '09:10 → 09시를 넘음');
  const b = KST('2026-12-01T09:05:00');
  assert.equal(D.selDue(b, b + 3 * 3600e3), false);
  assert.equal(D.selDue(b, b + 6 * 3600e3), true, '6시간');
});

test('🎯 ① 풀: 거래대금 상위 30 · 호가 차이 ≤ 0.1% · 스테이블·유의 뺌', () => {
  const tk = Array.from({ length: 40 }, (_, i) => ({ market: `KRW-C${i}`, acc_trade_price_24h: 1e9 * (40 - i) }));
  tk.push({ market: 'KRW-USDT', acc_trade_price_24h: 9e12 }, { market: 'KRW-BAD', acc_trade_price_24h: 8e12 });
  const spreads = Object.fromEntries(tk.map(t => [t.market, 0.05])); spreads['KRW-C1'] = 0.3;
  const p = D.deskPool(tk, { warn: new Set(['KRW-BAD']), spreads });
  assert.ok(!p.includes('KRW-USDT') && !p.includes('KRW-BAD'), '스테이블·유의');
  assert.ok(!p.includes('KRW-C1'), '호가 차이 0.3%');
  assert.ok(p.includes('KRW-C0') && p.includes('KRW-C29') && !p.includes('KRW-C30'), '상위 30');
  assert.equal(p.length, 29);
});

test('🎯 ① 줄이기: 증거 없으면 풀 평균 · 많으면 제 평균 쪽 · 표준오차는 줄수록 작아짐', () => {
  const z = D.deskShrink({ m: 'A', n: 0, mean: null, sd: 1 }, 0.1);
  assert.equal(z.s, 0.1); assert.equal(z.se, +(1 / Math.sqrt(20)).toFixed(3));
  const big = D.deskShrink({ m: 'A', n: 380, mean: 0.5, sd: 1 }, 0);
  assert.ok(Math.abs(big.s - 0.475) < 1e-9, String(big.s)); // (380·0.5)/(400)
  assert.ok(big.se < z.se);
  // 증거 합치기: 데스크 그림자·실전 + 자리 시험 (자리 시험은 최대 60줄 무게)
  const rows = Array.from({ length: 10 }, (_, i) => ({ m: 'KRW-A', t: i, net: 0.2 }));
  const tr = [{ via: 'desk', market: 'KRW-A', pct: -0.4, at: new Date().toISOString() }, { via: 'codeLane', market: 'KRW-A', pct: 9 }];
  const st = { coins: { 'KRW-A': { u5: { [SU_ID0]: [600, 300, 60, 0, 0, 0] } } } };
  const ev = D.coinEvidence('KRW-A', rows, tr, st);
  assert.equal(ev.dn, 11, '데스크 줄만 (다른 길 매매는 안 셈)');
  assert.equal(ev.bn, 600); assert.equal(ev.n, 71, '11 + 60');
  assert.ok(Math.abs(ev.mean - (0.2 * 10 - 0.4 + 0.1 * 60) / 71) < 1e-3, String(ev.mean));
});

test('🎯 ① 버티기 (n = 10 으로 · 🎯 v226.24 기본 15는 v22624): 도전 코인은 표준오차 1배 넘게 나아야 바뀜 · 📌 고정은 늘 들어감', () => {
  const inc = Array.from({ length: 10 }, (_, i) => `KRW-I${i}`);
  const c = inc.map((m, i) => ({ m, s: 0.1 + i * 0.001, se: 0.05 }));
  // 조금 나은 도전 코인 → 안 바뀜
  let r = D.deskPick([...c, { m: 'KRW-X', s: 0.15, se: 0.05 }], inc, [], 10);
  assert.deepEqual(r.coins.sort(), [...inc].sort()); assert.deepEqual(r.in, []);
  // 확실히 나은 도전 코인 → 가장 약한 코인과 바뀜
  r = D.deskPick([...c, { m: 'KRW-X', s: 0.4, se: 0.02 }], inc, [], 10);
  assert.ok(r.coins.includes('KRW-X')); assert.deepEqual(r.out, ['KRW-I0']);
  // 풀에서 빠진 코인은 자리 내줌 (버티기는 풀 안에서만)
  r = D.deskPick(c.slice(1).concat({ m: 'KRW-Y', s: 0, se: 0.2 }), inc, [], 10);
  assert.ok(!r.coins.includes('KRW-I0') && r.coins.includes('KRW-Y'));
  // 📌 고정: 풀에 없어도 · 성적이 나빠도 들어감
  r = D.deskPick(c, inc, ['KRW-PIN'], 10);
  assert.ok(r.coins.includes('KRW-PIN')); assert.equal(r.coins.length, 10);
  // 처음 (지키던 코인 없음) → 점수 순
  r = D.deskPick([...c, { m: 'KRW-X', s: 0.4, se: 0.02 }], [], [], 10);
  assert.equal(r.coins[0], 'KRW-X'); assert.equal(r.coins.length, 10);
});

test('🎯 ④ 합의 규칙: (A 또는 E) · (B 또는 C) · (D 또는 E) · F · 2개↑', () => {
  const ok = f => D.deskConf(f).ok;
  assert.equal(ok({ A: 1, B: 1, D: 1, F: 1 }), true);
  assert.equal(ok({ E: 1, C: 1, F: 1 }), true, 'E 는 D 몫도 함');
  assert.equal(ok({ A: 1, B: 1, C: 1, F: 1 }), false, '추세·눌림 없음');
  assert.equal(ok({ B: 1, C: 1, D: 1, F: 1 }), false, '자리·눌림 없음');
  assert.equal(ok({ A: 1, D: 1, F: 1 }), false, '체결·호가 없음');
  assert.equal(ok({ A: 1, B: 1, C: 1, D: 1, E: 1 }), false, 'BTC 약함');
  assert.match(D.deskConf({ A: 1, B: 1, D: 1 }).why, /BTC/);
  // 가족 계산
  assert.equal(D.famF(-0.6).ok, false); assert.equal(D.famF(-0.2).ok, true); assert.equal(D.famF(null).ok, false);
  const now = 1e12, buf = [{ t: now - 70e3, v: 9e9, b: 0 }, { t: now - 30e3, v: 8e6, b: 1 }, { t: now - 10e3, v: 2e6, b: 0 }];
  const fs1 = D.flowStat(buf, now); assert.equal(fs1.val, 1e7); assert.equal(fs1.br, 0.8, '60초 밖은 안 셈');
  assert.equal(D.famB(fs1, {}).ok, true, '표본 없으면 기본 p80 0.62');
  assert.equal(D.famB(fs1, { br: Array(40).fill(0.9), val: Array(40).fill(1e6) }).ok, false, '이 코인 p80 0.9 > 0.8');
  assert.equal(D.famB(fs1, { br: Array(40).fill(0.5), val: Array(40).fill(1e7) }).ok, false, '거래대금 몰림 아님 (1.5배 안 됨)');
  const units = [{ bid_price: 100, bid_size: 300, ask_price: 101, ask_size: 100 }];
  assert.equal(D.imbOf(units), +((30000 - 10100) / 40100).toFixed(3));
  assert.equal(D.famC(0.5, [], null, 101).ok, true); assert.equal(D.famC(0.05, [], null, 101).ok, false);
  // E: VWAP −1.5σ + RSI<25 + 반등 봉
  const ms = { vw: 100, sd: 1, rsiMin: 20, rev: true, lo60: 90, last: 98 };
  assert.equal(D.famE(ms, 98.4, 98.4).ok, true); assert.equal(D.famE({ ...ms, rsiMin: 30 }, 98.4).ok, false); assert.equal(D.famE({ ...ms, rev: false }, 98.4).ok, false); assert.equal(D.famE(ms, 99.5).ok, false);
});

test('🎯 ⑥ 손절: 구조 아래 · 최소 폭 · 1.2% 넘으면 안 삼 · 기대(목표×맞을 확률 − 손절×틀릴 확률 − 비용)', () => {
  assert.ok(D.deskStop({ px: 1000, swingLow: 980, rt: 0.2 }).no, '2% 아래 저점 → 안 삼');
  const s = D.deskStop({ px: 1000, swingLow: 999.5, rt: 0.2 }); assert.equal(s.stopPct, 0.3, '최소 폭 0.3%');
  assert.equal(D.deskStop({ px: 1000, swingLow: 999.5, rt: 0.2, sp: 0.25 }).stopPct, 0.5, '호가 차이 ×2');
  const w = D.deskStop({ px: 1000, wallP: 995, atrPct: 0.5, rt: 0.18 }); assert.ok(w.stopPct > 0.5 && w.stopPct <= 1.2, JSON.stringify(w)); assert.equal(w.src, 'wall');
  assert.equal(D.expNet(0.5, 0.5, 1, 0.2), 0.05);
  const p = D.hitEst({ p: 0.6, pn: 80 }, [], 0.5, 1); assert.ok(Math.abs(p - (48 + 20 / 3) / 100) < 1e-3, String(p));
  assert.equal(D.hitEst(null, [], 1, 2), +(1 / 3).toFixed(3), '증거 없으면 공정 확률 → 기대 = −비용');
});

test('🎯 ⑦ 그림자 지정가: 매수호가 아래로 체결이 찍혀야 사짐 · 20초 지나면 안 사짐 · 바로 사기는 매도호가 · 손절 미끄러짐 · 본전 · 30분', () => {
  const t0 = 1e12, mk = o => ({ at: t0, m: 'KRW-A', bid: 100, ask: 100.1, mk: 0, s: 0.5, tg: 1, st: 'wait', ...o });
  let sh = D.shStep(mk(), { px: 100, lo: 100, hi: 100.1, now: t0 + 5e3 });
  assert.equal(sh.st, 'wait', '매수호가에 닿기만 하면 줄 뒤라 안 사짐');
  sh = D.shStep(sh, { px: 99.99, lo: 99.99, hi: 100, now: t0 + 8e3 });
  assert.equal(sh.st, 'open'); assert.equal(sh.e, 100);
  const miss = D.shStep(mk(), { px: 100.2, lo: 100.1, now: t0 + 21e3 });
  assert.equal(miss.st, 'done'); assert.equal(miss.fill, 0); assert.equal(miss.net, null);
  const m2 = D.shStep(mk({ mk: 1 }), { px: 100.1, now: t0 + 1e3 }); assert.equal(m2.e, 100.1, '바로 사기 = 매도호가');
  // 손절 (미끄러짐 0.1%)
  let a = D.shStep(mk(), { px: 99.9, lo: 99.9, now: t0 + 1e3 });
  a = D.shStep(a, { px: 99.4, lo: 99.4, hi: 99.9, now: t0 + 60e3, rt: 0.2 });
  assert.equal(a.why, 'stop'); assert.ok(a.net < -0.5 - 0.2, String(a.net));
  // 0.6R 뒤 본전
  let b = D.shStep(mk(), { px: 99.9, lo: 99.9, now: t0 + 1e3 });
  b = D.shStep(b, { px: 100.35, lo: 100.2, hi: 100.35, now: t0 + 60e3, rt: 0.2 }); assert.equal(b.be, 1);
  b = D.shStep(b, { px: 100.1, lo: 100.1, hi: 100.2, now: t0 + 120e3, rt: 0.2 }); assert.equal(b.why, 'be'); assert.ok(Math.abs(b.net + 0.1) < 0.01, `본전도 시장가 미끄러짐 0.1% · ${b.net}`);
  // 목표 · 30분
  let c = D.shStep(mk(), { px: 99.9, lo: 99.9, now: t0 + 1e3 }); c = D.shStep(c, { px: 101, lo: 100.5, hi: 101.2, now: t0 + 60e3, rt: 0.2 }); assert.equal(c.why, 'target'); assert.equal(c.win, 1); assert.equal(c.net, 0.8);
  let d = D.shStep(mk(), { px: 99.9, lo: 99.9, now: t0 + 1e3 }); d = D.shStep(d, { px: 100.2, lo: 100.1, hi: 100.25, now: t0 + 31 * 60e3, rt: 0.2 }); assert.equal(d.why, 'time');
});

const rowsOf = (m, n, f) => Array.from({ length: n }, (_, i) => ({ m, t: 1e12 + i * 3600e3, net: f(i), fill: 1 }));
test('🎯 ⑦ 그림자 → 🟢 실전: 30줄 · 평균 > 0 · t ≥ 1.5 · 데스크 전체 🧪 안 됨이면 안 됨', () => {
  // 🔧 v212 대표님: 바로 실전 (첫 20번 ×0.5) · 확실히 손해일 때만 뺌
  assert.equal(D.coinProof([], 'A').live, true, '기록 없어도 바로 실전');
  const good = rowsOf('A', 30, i => (i % 2 ? 0.6 : 0.1));
  assert.equal(D.coinProof(good, 'A').live, true);
  assert.equal(D.coinProof(rowsOf('A', 40, i => (i % 2 ? 0.2 : -0.5)), 'A').live, false, '확실히 손해 → 뺌');
  assert.equal(D.coinProof(rowsOf('A', 20, i => (i % 2 ? 0.2 : -0.5)), 'A').live, true, '30묶음 전엔 손해라도 계속 (성적 쌓기)');
  assert.equal(D.coinProof(rowsOf('A', 40, i => (i % 2 ? 1.5 : -1.6)), 'A').live, true, '조금 손해(t 작음)는 계속');
  assert.equal(D.coinProof(good, 'A', { st: 'fail', why: '뒤 −' }).live, false, '전체 🧪 안 됨');
});

test('🎯 ⑥ 쉼 · 재진입: 이긴 뒤 바로 · 진 뒤 15분 · 오늘 연속 3번 짐 → 오늘 · 최근 15번 합계 < 0 → 3일', () => {
  const now = KST('2026-12-01T14:00:00'), at = ms => new Date(ms).toISOString(), t = (dt, pct, o = {}) => ({ via: 'desk', market: 'KRW-A', at: at(now - dt), pct, mode: 'live', ...o });
  assert.equal(D.coinRest([t(60e3, 0.8)], 'KRW-A', now), null, '이긴 뒤 다시 삼');
  assert.equal(D.coinRest([t(5 * 60e3, -0.5)], 'KRW-A', now).kind, 'cool');
  assert.equal(D.coinRest([t(20 * 60e3, -0.5)], 'KRW-A', now), null, '15분 지나면 다시');
  assert.equal(D.coinRest([t(90 * 60e3, -0.5), t(40 * 60e3, -0.5)], 'KRW-A', now), null, '2번은 안 쉼 (v228: 3번)');
  const two = D.coinRest([t(120 * 60e3, -0.5), t(90 * 60e3, -0.5), t(20 * 60e3, -0.5)], 'KRW-A', now);
  assert.equal(two.kind, 'day'); assert.equal(two.until, now + 10 * 60e3); // 🚫 v228.240 오늘 끝까지 → 30분
  assert.equal(D.coinRest([t(90 * 60e3, -0.5), t(40 * 60e3, -0.5)], 'KRW-B', now), null, '다른 코인은 그대로');
  assert.equal(D.coinRest([t(90 * 60e3, -0.5), t(40 * 60e3, -0.5, { via: 'codeLane' })], 'KRW-A', now), null, '데스크 매매만 셈');
  const many = Array.from({ length: 15 }, (_, i) => t((2 + i) * 86400e3 / 10, i % 3 ? 0.2 : -0.6));
  assert.equal(D.coinRest(many, 'KRW-A', now).kind, '3d');
  assert.equal(D.coinRest(many, 'KRW-A', now + 4 * 86400e3), null, '3일 뒤 풀림');
});

// 미래를 안 봄: 봉 i 판단은 0..i 봉만 · 결과는 i+1 시가부터
function walk(n, seed = 7) {
  let x = seed, p = 1000; const o = [], h = [], l = [], c = [], t = [], v = [];
  for (let i = 0; i < n; i++) { x = (x * 1103515245 + 12345) % 2147483648; const r = (x / 2147483648 - 0.5) * 0.01; const op = p; p = p * (1 + r); o.push(op); c.push(p); h.push(Math.max(op, p) * 1.002); l.push(Math.min(op, p) * 0.998); t.push(29e6 + i * 5); v.push(1e6); }
  const F = a => Float64Array.from(a);
  return { n, t: F(t), o: F(o), h: F(h), l: F(l), c: F(c), v: F(v), u: 5 };
}
const cut = (S, k) => ({ n: k, t: S.t.subarray(0, k), o: S.o.subarray(0, k), h: S.h.subarray(0, k), l: S.l.subarray(0, k), c: S.c.subarray(0, k), v: S.v.subarray(0, k), u: 5 });
test('🎯 ② 미래 안 봄: 자리 표시는 앞 봉만 · 거래는 다음 봉 시가 · 성격 칸은 기본 또는 🧪 통과만', async () => {
  const S = walk(900), f = D.deskFlags(S);
  for (const k of [200, 450, 700]) { const g = D.deskFlags(cut(S, k)); for (let i = 0; i < k; i++) assert.equal(g[i], f[i], `봉 ${i}`); }
  // 뒤 봉을 망가뜨려도 앞 표시는 그대로
  const S2 = walk(900); for (let i = 600; i < 900; i++) { S2.c[i] *= 3; S2.h[i] *= 3; S2.o[i] *= 3; }
  const f2 = D.deskFlags(S2); for (let i = 0; i < 600; i++) assert.equal(f2[i], f[i]);
  // 거래: k 시가에 삼 · 같은 봉에 손절·목표 다 닿으면 손절
  const T = { n: 3, o: Float64Array.from([100, 100, 100]), h: Float64Array.from([101, 103, 100]), l: Float64Array.from([99, 98, 100]), c: Float64Array.from([100, 100, 100]), t: Float64Array.from([0, 5, 10]) };
  const x = D.simTrade(T, 1, 1, 2, 0.2, 2); assert.equal(x.win, 0); assert.equal(x.net, -1.2);
  assert.equal(D.simTrade(T, 2, 1, 2, 0.2, 6), null, '끝까지 못 본 거래는 안 셈');
  // 칸 줄은 판단 봉 다음 봉부터 · 겹치지 않음
  const atr = new Float64Array(S.n).fill(0.4), R = D.gridRows(S, f, atr, 1, 2, 0.2);
  for (let i = 1; i < R.length; i++) assert.ok(R[i].t > R[i - 1].t);
  for (const r of R) { const k = Math.round(r.t / 60e3 - 29e6) / 5; assert.equal(f[k - 1], 1, '판단 봉 = 거래 앞 봉'); }
  // 성격: 막 걷는 값이면 기본(1.0·2.0) · 칸은 늘 정해 둔 값 중 하나
  const p = await D.deskProfile(S, { rt: 0.2 });
  assert.ok(D.DK.stops.includes(p.sK) && D.DK.tgts.includes(p.tK));
  if (p.rb !== 'ok') { assert.equal(p.sK, 1); assert.equal(p.tK, 2); }
  assert.ok(p.atrPct > 0 && p.range30 > 0);
  const few = await D.deskProfile(walk(50)); assert.equal(few.sK, 1); assert.equal(few.why, '봉 부족');
});

// 엔진: 데스크 매수는 늘 codeNo → codeBuy (block·잠금·주문 직전 확인·손절 폭 상한) 를 지남
function engine(o = {}) {
  const said = [], buys = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, deskMode: 'auto', deskMaxOpen: 3, ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px, plan) => { buys.push({ m, krw, px, plan }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  return { e, said, buys };
}
const X = { name: '에이', why: 'VWAP 눌림 + 매수벽', entry: 1000, ask: 1001, last: 1000, sp: 0.1, stopPct: 0.6, tg: 1.2, mkt: false, su: null, f: { A: 1, B: 1, C: 1, D: 1, F: 1 }, en: 0.4 };
const prove = m => S.save(D.DK.key, { rows: rowsOf(m, 30, i => (i % 2 ? 0.6 : 0.1)), open: [] });

test('🎯 ⑤ 실전 매수: 증명 전엔 안 삼 · 증명되면 공통 길 (via desk · 지정가 20초 · 첫 20번 ×0.5 · 보유에 30분·0.6R)', async () => {
  mem.clear();
  let { e, buys } = engine();
  S.save(D.DK.key, { rows: rowsOf('KRW-A', 40, i => (i % 2 ? 0.2 : -0.5)), open: [] }); // 확실히 손해 → 안 삼
  assert.match((await e.deskTry('KRW-A', X)).no, /이 코인 뺌/); assert.equal(buys.length, 0);
  prove('KRW-A');
  ({ e, buys } = engine());
  const r = await e.deskTry('KRW-A', X);
  assert.ok(r.pos, JSON.stringify(r)); assert.equal(buys.length, 1);
  assert.equal(buys[0].plan.maker.T, 20); assert.equal(buys[0].plan.maker.skip, true, '매수호가 20초 · 안 사지면 안 삼');
  assert.equal(typeof buys[0].plan.maker.paperFill, 'function', '모의 모드: 그림자처럼 매수호가 아래 체결이 찍혀야 사짐');
  assert.equal(r.pos.via, 'desk'); assert.equal(r.pos.maxMin, 30); assert.equal(r.pos.beR, 0.6); assert.equal(r.pos.scalp, true);
  assert.equal(e.st.day.desk, 1, '하루 횟수 따로');
  // 바로 사기 (A·B·C + 1호가) → maker 없음
  ({ e, buys } = engine());
  await e.deskTry('KRW-A', { ...X, mkt: true }); assert.equal(buys[0].plan.maker, undefined);
  // 첫 20번은 ×0.5 · 그 뒤는 ×1
  const half = buys[0].krw;
  S.save('journal', Array.from({ length: 20 }, (_, i) => ({ via: 'desk', market: 'KRW-A', pct: 0.5, pnl: 100, mode: 'live', at: new Date(Date.now() - (30 - i) * 3600e3).toISOString() })));
  ({ e, buys } = engine());
  await e.deskTry('KRW-A', { ...X, mkt: true }); assert.ok(buys[0].krw > half * 1.5, `${buys[0].krw} vs ${half}`);
});

test('🎯 ⑤ 관문은 하나도 안 풂: block · 새 매수 멈춤 · 그림자만 · 데스크 보유 수 · 손절 폭 상한 · 쉼 · 같은 코인 회의 · 매수 잠금', async () => {
  mem.clear(); prove('KRW-A');
  const no = async (setup, re) => { const { e, buys } = engine(); setup(e); const r = await e.deskTry('KRW-A', X); assert.match(String(r.no), re); assert.equal(buys.length, 0); };
  await no(e => { e.block = () => '하루 손실 한도'; }, /하루 손실 한도/);
  await no(e => { e.st.kill = true; }, /새 매수 멈춤/);
  await no(e => { e.cfg.deskMode = 'shadow'; }, /그림자만/);
  await no(e => { e.cfg.deskMode = 'off'; }, /꺼짐/);
  await no(e => { e.cfg.deskMaxOpen = 1; e.st.positions = [{ market: 'KRW-Z', via: 'desk', qty: 1, entry: 1, stop: 0.9 }]; }, /보유는 1개까지/);
  await no(e => { e.apM = { m: 'KRW-A', at: Date.now() }; }, /회의가 방금 이 코인/); // 🎯 v228.26 회의 중엔 삼 (같은 코인을 회의가 사기 시작했으면 안 삼)
  await no(e => { e.buyN = 1; e.dkWaitMs = 600; e.dkWaitStep = 20; /* ⏳ v228.60 잠깐 기다려도 안 풀리면 그대로 못 삼 */ }, /매수 주문이 도는 중/);
  await no(e => { e.cfg.mode = 'hand'; }, /직접 주문/);
  await no(e => { e.ph = () => ({ phase: 'off' }); }, /매매 시간 아님/);
  // 주문 직전 확인 (현금을 받는 사이 block 이 바뀜)
  await no(e => { let n = 0; e.block = () => (n++ ? '동시 보유 한도' : ''); }, /동시 보유 한도/);
  // 손절 폭 상한 1.2%
  { const { e, buys } = engine(); const r = await e.deskTry('KRW-A', { ...X, stopPct: 1.5 }); assert.ok(r.no); assert.equal(buys.length, 0); }
  // 진 뒤 15분 쉼
  S.save('journal', [{ via: 'desk', market: 'KRW-A', pct: -0.6, pnl: -300, mode: 'live', at: new Date(Date.now() - 60e3).toISOString() }]);
  await no(() => {}, /15분/);
  // 안 사진 지정가 → 하루 횟수 돌려줌 · 실패 말 안 함
  S.save('journal', []);
  const { e, said } = engine(); e.broker.buy = async () => { throw Object.assign(new Error('매수호가 20초 대기에 안 사져서 사지 않았어요'), { makerMiss: true, nofill: true }); };
  const r = await e.deskTry('KRW-A', X); assert.ok(r.miss); assert.equal(e.st.day.desk, 0); assert.ok(!said.some(s => /GUARD/.test(s)), said.join('\n'));
});

test('🎯 ④ 1초 판단: 가족이 겹치면 그림자 기록 · 증명된 코인만 deskTry · 같은 코인 5분에 한 번', () => {
  mem.clear(); BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], Date.now());
  const { e } = engine(), now = Date.now(), calls = []; e.cfg.deskMode = 'shadow'; // ⚙ 그림자만 → 기록만
  e.dkS = { coins: ['KRW-A'], pins: [], prof: { 'KRW-A': { atrPct: 0.5, sK: 1, tK: 2, p: 0.9, pn: 400, bad: [] } }, days: {}, cand: [], hist: [], selAt: now };
  e.prices = { 'KRW-A': 1000.5 };
  e.dkC = { 'KRW-A': { A: { id: 'bo', ev: 0.3, at: now, px: 1001 }, D: { ok: true }, DAt: now, swing: 996 } };
  e.dkFl = { 'KRW-A': [{ t: now - 5e3, v: 5e6, b: 1 }] };
  e.dkBk = { 'KRW-A': { units: [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], at: now } };
  e.dkBtc = [{ t: now - 5 * 60e3, p: 1e8 }]; e.prices['KRW-BTC'] = 1.001e8;
  e.deskTry = async (m, x) => { calls.push([m, x]); return {}; };
  const r = e.deskEval('KRW-A', now);
  assert.ok(r, '신호'); assert.equal(r.live, false, '⚙ 그림자만');
  const v = D.dkLoad(); assert.equal(v.open.length, 1); assert.equal(v.open[0].mk, 1, 'A·B·C + 1호가 → 바로 사기 그림자'); assert.equal(calls.length, 0);
  assert.equal(e.deskEval('KRW-A', now + 2e3), null, '5분 안 같은 코인 신호는 다시 안 셈');
  // 증명되면 실전으로
  e.cfg.deskMode = 'auto'; e.dkL = null; prove('KRW-A'); e.dkC['KRW-A'].sigAt = 0; e.dkC['KRW-A'].A.at = now + 4e3; e.dkFl['KRW-A'].push({ t: now + 3e3, v: 1e6, b: 1 });
  const r2 = e.deskEval('KRW-A', now + 4e3); assert.equal(r2.live, true); assert.equal(calls.length, 1); assert.equal(calls[0][1].stopPct >= 0.3, true);
  // BTC 약하면 아무것도 안 함
  e.dkC['KRW-A'].sigAt = 0; e.prices['KRW-BTC'] = 0.99e8; e.dkBtc = [{ t: now + 8e3 - 5 * 60e3, p: 1e8 }];
  assert.equal(e.deskEval('KRW-A', now + 8e3), null);
});

test('🎯 ⑧ 화면·연결: 엔진 고리 · 직원 유진 · 기록 라벨 · 깔때기 · 설정 · 서비스 워커 · README', () => {
  const eng = read('app/js/engine.js');
  assert.match(eng, /Object\.assign\(Engine\.prototype, deskMethods\)/);
  assert.match(eng, /this\.deskSee\?\.\(t, now\)/); assert.match(eng, /this\.deskTick\?\.\(\)/); assert.match(eng, /this\.deskCodes\?\.\(\)/);
  assert.match(read('app/js/codebuy.js'), /via === 'desk'/);
  assert.equal(J.ENTRY_LABEL.desk, '🎯 전담 데스크');
  assert.match(read('app/js/funnel.js'), /desk: '🎯 전담 데스크'/);
  assert.match(read('app/js/names.js'), /DESK: \['유진', '전담 코인 데스크'\]/);
  assert.match(read('app/js/office.js'), /DESK: \{ kind: 'headset'/); assert.match(read('app/js/office3d.js'), /DESK: \[10\.4, 7\.35, '-z', \{ trade: true/); // 🎯 3D: 오른쪽 앞 트레이딩룸
  assert.equal(S.DEFAULT_SETTINGS.deskMode, 'auto'); assert.equal(S.DEFAULT_SETTINGS.deskMaxOpen, 10); // 🎯 데스크 동시 보유 기본 3 → 5 · 📦 v228.68 → 10
  const sw = read('app/sw.js'); for (const f of ['desk', 'deskui']) assert.ok(sw.includes(`'js/${f}.js'`), f);
  assert.match(read('app/README.md'), /v212/);
  // 카드·일지 (빈 설치에서도 안 깨짐)
  mem.clear();
  assert.match(DU.deskCardHtml({ cfg: { deskMode: 'auto', mode: 'live' } }), /아직 고른 코인이 없어요/);
  S.save(D.DK.stKey, { coins: ['KRW-A', 'KRW-B'], pins: ['KRW-B'], prof: {}, days: { [new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10)]: { sig: 3, sh: 2 } }, hist: [], cand: [], selAt: Date.now() });
  prove('KRW-A');
  const html = DU.deskCardHtml({ cfg: { deskMode: 'auto', mode: 'live' } });
  assert.match(html, /🟢 실전 · 절반 0\/20/); assert.match(html, /📌 풀기/);
  assert.match(DU.deskLogHtml({ cfg: { mode: 'live' } }), /<table/);
  assert.match(D.deskBoardText({ deskMode: 'auto' }, D.dsLoad(), D.dkLoad(), []), /코인 2개 \(🟢 실전 2\) · 오늘 신호 3/);
});
