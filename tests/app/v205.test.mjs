// ⚡ v205 차트 신호 → 매매: 마감된 봉만 · 꼭대기 거르기 · 시험(거르기 포함) · 코드 매수 vs 즉시 회의 · 지킴 · 계획 계산
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const J = await import('../../app/js/journal.js');
const C = await import('../../app/js/chartsig.js');
const I = await import('../../app/js/instant.js');
const { CS } = C;
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.UTC(2026, 11, 22, 3, 0); // 한국 12:00
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
// 1분봉 만들기: f(i, 앞 종가) → { c, v }
function series(n, f, tf = 1, p0 = 100) {
  const out = []; let prev = p0;
  for (let i = 0; i < n; i++) { const x = f(i, prev); out.push({ t: kst(T0 + i * tf * 60e3), open: prev, close: x.c, high: Math.max(prev, x.c) + (x.hw ?? 0.05), low: Math.min(prev, x.c) - (x.lw ?? 0.05), value: x.v ?? 1000 }); prev = x.c; }
  return out;
}
// 잔잔하다가 80번 봉에서 거래대금 5배로 박스 돌파 → 81번 스퀴즈 풀림
const BO = () => series(120, (i, p) => (i === 80 ? { c: 100.5, v: 5000 } : i > 80 ? { c: p + (i < 90 ? 0.08 : -0.02) } : { c: 100 + 0.1 * Math.sin(i) }));

test('① 신호: 마감된 봉에서만 (진행 중 봉 안 봄) · 봉 i 판단은 i 까지 자른 봉과 같음 (미래 봉 안 씀)', () => {
  const s = BO();
  assert.deepEqual(C.sigsAt(s, 80), ['bo']); assert.deepEqual(C.sigsAt(s, 81), ['sq']);
  for (let i = 0; i < s.length; i++) assert.deepEqual(C.sigsAt(s, i), C.sigsAt(s.slice(0, i + 1), i), `봉 ${i}`);
  // 81개 봉을 받았는데 80번 봉이 아직 진행 중 → 신호 없음 · 마감되면 그 봉 신호
  const bars = s.slice(0, 81), t80 = C.barMs(bars[80]);
  const a = C.liveSigs(bars, 1, t80 + 30e3); assert.equal(a.i, 79); assert.deepEqual(a.sigs, []);
  const b = C.liveSigs(bars, 1, t80 + 60e3 + 1); assert.equal(b.i, 80); assert.deepEqual(b.sigs, ['bo']); assert.equal(b.t, t80);
  // 1년 차트 열(분) → 봉
  assert.deepEqual(C.colsToBars({ n: 1, t: [10], o: [1], h: [2], l: [0.5], c: [1.5], v: [9] }), [{ ms: 600e3, open: 1, high: 2, low: 0.5, close: 1.5, value: 9 }]);
});

test('② 꼭대기 거르기: 30분 +1%↑ · 같은 오름 3번째 ⚡ · 1시간 VWAP 위 +1%↑ · RSI 75↑ · 5분봉은 +1.5%', () => {
  const none = new Array(200).fill(false);
  // 30분 +1.2%
  const run = series(100, (i, p) => (i >= 69 ? { c: p * 1.0004 } : { c: 100 }));
  const r = C.topCheck(run, 99, 1, CS, { bo: none }); assert.equal(r.code, 'run'); assert.equal(r.why, '꼭대기라 안 삼 (30분 +1.21%)');
  // 3번째 ⚡ (최근 저점 뒤 박스 돌파 2번 + 지금)
  const flat = series(100, () => ({ c: 100 }));
  flat[70].low = 99; // 저점
  const bo = none.slice(); bo[75] = bo[88] = true;
  const leg = C.topCheck(flat, 99, 1, CS, { bo }); assert.equal(leg.code, 'leg'); assert.equal(leg.why, '꼭대기라 안 삼 (같은 오름 3번째 ⚡)');
  assert.equal(C.legCount(flat, 99, 1, bo), 3);
  const bo2 = none.slice(); bo2[60] = bo2[88] = true; // 저점 앞 ⚡ 은 다른 오름
  assert.equal(C.topCheck(flat, 99, 1, CS, { bo: bo2 }).ok, true);
  // VWAP: 큰 거래대금이 98원에 · 최근 30분은 99.2→99.5 (적은 거래대금)
  const vw = series(100, (i, p) => (i < 69 ? { c: 98, v: 1e6 } : i === 69 ? { c: 99.2, v: 10 } : { c: Math.min(99.5, p + 0.01), v: 10 }));
  const v = C.topCheck(vw, 99, 1, CS, { bo: none }); assert.equal(v.code, 'vwap'); assert.match(v.why, /^꼭대기라 안 삼 \(1시간 VWAP 위 \+1\.\d+%\)$/);
  // RSI: 쉬지 않고 조금씩 오름 (30분 +0.6% · VWAP 위 +0.6%)
  const up = series(100, (i, p) => ({ c: p * 1.0002, hw: 0.001, lw: 0.001 }));
  const q = C.topCheck(up, 99, 1, CS, { bo: none }); assert.equal(q.code, 'rsi'); assert.equal(q.why, '꼭대기라 안 삼 (RSI 100)');
  // 5분봉: 30분(6봉) +1.2% 는 통과 (5분봉 문턱 +1.5%)
  const r5 = series(100, (i, p) => (i >= 94 ? { c: p * 1.002, hw: 0.001, lw: 0.001 } : { c: 100 + 0.2 * Math.sin(i), hw: 0.001, lw: 0.001 }), 5);
  assert.notEqual(C.topCheck(r5, 99, 5, { ...CS, rsiMax: 101, vwapPct: 9 }, { bo: none }).code, 'run');
  assert.equal(C.topCheck(r5, 99, 1, { ...CS, rsiMax: 101, vwapPct: 9 }, { bo: none }).code, 'run', '1분봉 문턱이면 걸림');
  assert.equal(C.rsiAt(flat, 5), null, '봉이 모자라면 모름');
});

test('③ 계획: 손절 = 박스 최저 −0.1% (한도보다 멀면 안 삼) · 목표 = 박스 높이 (최소 비용×2) · 본전 = 목표 절반 · 따라가기 · 20분/60분', () => {
  const box = Array.from({ length: 13 }, (_, i) => ({ t: kst(T0 + i * 60e3), open: 99.5, high: 100, low: 99, close: 99.5, value: 1 }));
  const p = C.planAt(box, 12, 100.2, 0.1, 1.5, 1);
  assert.equal(p.stopPct, 1.296); assert.equal(p.targetPct, 0.998); assert.equal(p.beAt, 0.499); assert.equal(p.trail, 0.648); assert.equal(p.maxMin, 20);
  assert.deepEqual([p.boxHi, p.boxLo], [100, 99]);
  const far = C.planAt(box, 12, 100.2, 0.1, 1.2, 1); assert.equal(far.far, true); assert.equal(far.why, '손절이 너무 멂 (−1.3% > 한도 1.2%) → 안 삼');
  assert.equal(C.planAt(box, 12, 98.9, 0.1, 1.5, 1), null, '이미 박스 아래');
  const thin = box.map(b => ({ ...b, high: 100, low: 99.95 })), t = C.planAt(thin, 12, 100.02, 0.2, 1.5, 5);
  assert.equal(t.targetPct, 0.4, '목표는 최소 비용×2'); assert.equal(t.stopPct, 0.25, '손절도 최소'); assert.equal(t.maxMin, 60);
  // 걷기: 손절 먼저 · 목표 절반에서 본전 · 목표 뒤 따라가기 · 시간
  const P = { stopPct: 1, targetPct: 1, beAt: 0.5, trail: 0.5 }, b = (o, h, l, c) => ({ open: o, high: h, low: l, close: c });
  const w0 = C.walkPlan(100, [b(100, 101.5, 98.9, 100)], P, 0.1); assert.equal(w0.why, 'stop', '같은 봉이면 손절 먼저'); assert.equal(+w0.r.toFixed(6), -1);
  assert.equal(C.walkPlan(100, [b(100, 100.6, 99.9, 100.5), b(100.5, 100.5, 99.5, 99.6)], P, 0.1).why, 'be');
  assert.equal(+C.walkPlan(100, [b(100, 100.6, 99.9, 100.5), b(100.5, 100.5, 99.5, 99.6)], P, 0.1).r.toFixed(3), 0.1, '본전+비용');
  const tr = C.walkPlan(100, [b(100, 102, 99.9, 101.9), b(101.9, 102.2, 101.4, 101.7)], P, 0.1);
  assert.equal(tr.why, 'trail'); assert.equal(+tr.r.toFixed(2), 1.49, '102 × (1 − 0.5%)');
  assert.equal(C.walkPlan(100, [b(100, 100.3, 99.8, 100.2)], P, 0.1).why, 'time');
});

test('④ 시험: 같은 계획 · 비용 뺌 · 거르기 통과한 신호만 성적 (걸러진 건 따로) · 문턱을 바꾸면 성적도 바뀜 · 1분봉 쌓기 30일', () => {
  const s = BO(), { evs, lastT } = C.sigBacktest(s, 1, 0.1);
  const bo = evs.find(e => e.k === 'bo');
  assert.equal(bo.t, C.barMs(s[80])); assert.equal(bo.p, 1);
  const ent = s[81].open, p = C.planAt(s, 80, ent, 0.1, 1.5, 1);
  assert.equal(bo.net, +(C.walkPlan(ent, s.slice(81, 101), p, 0.1).r - 0.1).toFixed(3), '다음 봉 시가 · 20봉 · 비용 뺌');
  assert.ok(evs.some(e => e.k === '_b'), '기준선'); assert.equal(lastT, C.barMs(s[s.length - 1 - CS.hold[1]]));
  for (const e of evs.filter(x => x.k !== '_b')) { const i = s.findIndex(x => C.barMs(x) === e.t); assert.equal(e.p, C.topCheck(s, i, 1).ok ? 1 : 0); }
  // 문턱이 시험의 일부: 30분 문턱을 아주 낮추면 같은 ⚡ 가 걸러진 칸으로
  const K2 = { ...CS, runPct: { 1: 0.01, 5: 0.01 } }, e2 = C.sigBacktest(s, 1, 0.1, { K: K2 }).evs.find(e => e.k === 'bo');
  assert.equal(e2.p, 0); assert.equal(e2.c, 'run');
  const a = C.aggOf(C.sigBacktest(s, 1, 0.1, { K: K2 }).evs); assert.equal(a.bo, undefined); assert.equal(a.box[0], 1, '걸러진 ⚡');
  // 손절이 한도보다 먼 신호는 시험에서도 안 삼
  assert.equal(C.sigBacktest(s, 1, 0.1, { cap: 0.3 }).evs.filter(e => e.k === 'bo').length, 0);
  // 1분봉 쌓기: 새 신호만 붙이고 30일 지난 것은 버림
  mem.clear();
  const st = C.csState(); C.learn1(st, 'KRW-A', evs, lastT, T0 + 3 * 3600e3);
  const n0 = st.u1['KRW-A'].e.length; assert.ok(n0 >= 2);
  C.learn1(st, 'KRW-A', evs, lastT, T0 + 3 * 3600e3); assert.equal(st.u1['KRW-A'].e.length, n0, '같은 신호 두 번 안 셈');
  assert.deepEqual(C.coinAgg(st, 1, 'KRW-A').bo, C.aggOf(evs).bo);
  C.learn1(st, 'KRW-A', [], null, T0 + 31 * 86400e3); assert.equal(st.u1['KRW-A'].e.length, 0, '30일');
});

// 코인 n 개 × 신호 25번 평균 m · 기준선 b
const stOf = (n, m = 0.5, b = 0, k = 'bo') => ({
  u1: Object.fromEntries(Array.from({ length: n }, (_, i) => [`KRW-C${i}`, { e: [...Array.from({ length: 25 }, (_, j) => [j, k === 'bo' ? 0 : 1, Math.round(m * 1000), 1]), ...Array.from({ length: 25 }, (_, j) => [j, 2, Math.round(b * 1000), 1])], last: 0, at: T0 }])),
  u5: Object.fromEntries(Array.from({ length: n }, (_, i) => [`KRW-C${i}`, { a: { [k]: [25, 15, 25 * m], _b: [25, 12, 25 * b] }, at: T0 }])) });

test('④ 기대: 줄여 보기 · 기준선 뺌 · 코인 5개·100번↑ 믿음 · 길: 믿고 기대 ≥ 문턱×2 → 코드 매수 · 아니면 즉시 회의', () => {
  const x = C.evOf(stOf(5), 5, 'KRW-C0', 'bo');
  assert.deepEqual(C.evOf(stOf(5), 1, 'KRW-C0', 'bo'), x, '1분봉 쌓은 기록도 같은 셈');
  assert.equal(x.trusted, true); assert.equal(x.coins, 5); assert.equal(x.N, 125);
  assert.ok(x.ev > 0.3 && x.ev < 0.5, `줄여 봄 ${x.ev}`);
  assert.equal(C.csRoute(x, 0.15), 'code'); assert.equal(C.csRoute(x, 0.3), 'meet', '기대 < 문턱×2');
  const four = C.evOf(stOf(4), 5, 'KRW-C0', 'bo'); assert.equal(four.trusted, false); assert.equal(C.csRoute(four, 0.01), 'meet', '코인 4개면 못 믿음');
  const based = C.evOf(stOf(5, 0.5, 0.4), 5, 'KRW-C0', 'bo'); assert.ok(based.ev < x.ev - 0.3, '기준선(아무 봉)이 + 면 뺌');
  assert.equal(C.evOf(stOf(5), 5, null, 'bo').trusted, true, '전체'); assert.equal(C.evOf(stOf(5), 5, 'KRW-C0', 'sq').N, 0);
  // 처음 20번 ×0.5 · 1시간 6번
  const tr = Array.from({ length: 19 }, () => ({ via: 'chartSig', mode: 'dry', pct: 0.1 }));
  assert.equal(C.csSizeX(tr, 'dry'), 0.5); assert.equal(C.csSizeX([...tr, tr[0]], 'dry'), 1); assert.equal(C.csSizeX([...tr, tr[0]], 'live'), 0.5, '모드마다');
  assert.equal(C.csHourOk(Array(5).fill(T0), T0 + 60e3), true); assert.equal(C.csHourOk(Array(6).fill(T0), T0 + 60e3), false); assert.equal(C.csHourOk(Array(6).fill(T0), T0 + 3601e3), true);
  // 글
  const s = { m: 'KRW-BTC', tf: 1, k: 'bo' };
  assert.equal(C.csText(s, '비트코인', { act: 'code', ev: 0.31 }), '⚡ 차트 신호: 비트코인 1분 박스 돌파 → 코드 매수 (시험 기대 +0.31%)');
  assert.equal(C.csText(s, '비트코인', { act: 'meet' }), '⚡ 차트 신호: 비트코인 1분 박스 돌파 → 즉시 회의');
  assert.equal(C.csText({ ...s, tf: 5, k: 'sq' }, '리플', { act: 'skip', why: '꼭대기라 안 삼 (30분 +1.2%)' }), '🗜 차트 신호: 리플 5분 스퀴즈 풀림 → 꼭대기라 안 삼 (30분 +1.2%)');
});

// 가짜 엔진 (chartsig 메서드만)
function eng(o = {}) {
  const said = [], bought = [];
  const self = {
    ...C.methods,
    cfg: { style: 'scalp', mode: 'dry', feePct: 0.04, slippagePct: 0.01, dailyLossPct: 3, capitalKRW: 1e6, riskPerTradePct: 1, maxPositionPct: 30, minSizePct: 50, instantMeet: 'on', ...(o.cfg || {}) },
    st: { kill: false, positions: [], day: { trades: 0, realized: 0, startEquity: 1e6 }, watch: { coins: [] }, pending: null, upBlock: {}, auto: { on: false } },
    prices: { 'KRW-BTC': 100.52 }, names: { 'KRW-BTC': '비트코인' }, autoOn: false, scalpAuto: true, buyN: 0,
    block: () => '', ph: () => ({ phase: 'trade' }), log: t => said.push(t), save() {}, equity: () => 1e6, unrealized: () => 0,
    async buyLock(fn) { this.buyN++; try { return await fn(); } finally { this.buyN--; } },
    api: { warnings: async () => [], orderbook: async () => [{ market: 'KRW-BTC', orderbook_units: [{ ask_price: 100.52, bid_price: 100.5, ask_size: 9, bid_size: 9 }] }] },
    broker: { cashKRW: async () => 1e6, buy: async (st, m, krw, px) => { bought.push({ m, krw, px }); return { uuid: 'u', avg: px, qty: krw / px, cost: krw }; } },
    breaker: { recordToolUse() {} }, ui: { say: (w, t) => said.push(t), fx() {}, popup() {} },
  };
  for (const [k, v] of Object.entries(o)) if (k !== 'cfg') self[k] = v;
  return { e: self, said, bought };
}
const sig = s => ({ m: 'KRW-BTC', tf: 1, k: 'bo', t: C.barMs(s[80]) });
const rOf = s => ({ done: s.slice(0, 81), i: 80 });

test('⑤ 엔진: 믿을 만하면 회의 없이 코드 매수 (chartSig · 계획 · 처음 ×0.5) · 아니면 즉시 회의 후보 · 꼭대기 · 지킴', async () => {
  mem.clear(); S.save(CS.key, stOf(5, 1)); // 기대 높음 · 믿음
  const s = BO(), now = C.barMs(s[80]) + 65e3;
  const { e, said, bought } = eng();
  const r = await e.csAct(sig(s), rOf(s), now);
  assert.equal(r.act, 'code'); assert.equal(bought.length, 1);
  const p = e.st.positions[0];
  assert.equal(p.via, 'chartSig'); assert.equal(p.maxMin, 20); assert.equal(p.cs.tf, 1); assert.equal(p.cs.k, 'bo'); assert.equal(p.extendUntil, undefined);
  const plan = C.planAt(s, 80, 100.52, 0.1, e.csCap(), 1);
  assert.ok(Math.abs((1 - p.stop / p.entry) * 100 - plan.stopPct) < 1e-9, '손절 = 박스 최저 −0.1%');
  assert.ok(Math.abs((p.target / p.entry - 1) * 100 - plan.targetPct) < 1e-9); assert.equal(p.beR, +(plan.beAt / plan.stopPct).toFixed(3));
  assert.match(said.join('\n'), /⚡ 차트 신호: 비트코인 1분 박스 돌파 → 코드 매수 \(시험 기대 \+0\.\d+%\)/);
  assert.equal(e.st.day.trades, 1); assert.equal(C.csLog().at(-1).act, 'code');
  // 처음 20번은 ×0.5: 거래가 20번 쌓이면 크기 2배
  const { e: e2, bought: b2 } = eng();
  await e2.csAct(sig(s), rOf(s), now); const k1 = b2[0].krw;
  for (let i = 0; i < 20; i++) S.append('journal', { at: new Date(T0).toISOString(), via: 'chartSig', mode: 'dry', pct: 0.2, pnl: 10 });
  const { e: e3, bought: b3 } = eng(); await e3.csAct(sig(s), rOf(s), now);
  assert.ok(Math.abs(b3[0].krw / k1 - 2) < 0.01, `${b3[0].krw} vs ${k1}`);
  // 못 믿으면 즉시 회의 후보 (instant.js 신호에 들어감)
  mem.clear(); S.save(CS.key, stOf(4, 1));
  const { e: m, bought: mb } = eng(); m.cfg.instantMeet = 'on';
  const q = await m.csAct(sig(s), rOf(s), now);
  assert.equal(q.act, 'meet'); assert.equal(mb.length, 0); assert.equal(m.csCand[0].src, 'chart');
  assert.match(q.text, /→ 즉시 회의 \(시험 기대 \+[\d.]+% · 아직 못 믿음\)$/);
  const sigs = I.methods.imSigs.call({ ...m, cfg: m.cfg, imCand: [], st: m.st }, now); assert.equal(sigs.find(x => x.src === 'chart')?.m, 'KRW-BTC');
  assert.equal(I.imText(m.csCand[0], '비트코인'), m.csCand[0].text); assert.equal(I.IM_WHO.chart, 'SIM');
  const { e: off } = eng({ cfg: { instantMeet: 'off' } }); assert.equal((await off.csAct(sig(s), rOf(s), now)).why, '즉시 회의 꺼짐 (⚙)');
  // 꼭대기 → 안 삼 (차트 표시 ✖ · 누르면 이유)
  mem.clear(); S.save(CS.key, stOf(5, 1));
  const hot = series(120, (i, p) => (i >= 50 && i < 80 ? { c: p * 1.0004 } : i === 80 ? { c: p * 1.004, v: 5000 } : { c: i > 80 ? p : 100 + 0.1 * Math.sin(i) }));
  const { e: h, bought: hb } = eng();
  const hr = await h.csAct({ ...sig(hot), t: C.barMs(hot[80]) }, rOf(hot), now);
  assert.equal(hr.act, 'skip'); assert.match(hr.text, /^⚡ 차트 신호: 비트코인 1분 박스 돌파 → 꼭대기라 안 삼 \(30분 \+1\.\d+%\)$/); assert.equal(hb.length, 0);
  const ev = C.csEvents(C.csLog(), 'KRW-BTC', 1); assert.equal(ev.at(-1).m.text, '✖'); assert.equal(ev.at(-1).why, hr.text); assert.equal(ev.at(-1).m.time, Math.floor((C.barMs(hot[80]) + 9 * 3600e3) / 1000));
  assert.equal(C.csEvents(C.csLog(), 'KRW-BTC', 5).length, 0, '5분 차트엔 1분 신호 안 그림');
});

test('⑤ 지킴: 새 매수 멈춤 · 브레이크(block) · 직접 주문 · 보유 · 🧨 · 악재 · 유의 · 호가 · 1시간 6번 · 🧭 성적 쉼 → 회의로', async () => {
  const s = BO(), now = C.barMs(s[80]) + 65e3;
  const go = async (o, cfg) => { mem.clear(); S.save(CS.key, stOf(5, 1)); const x = eng({ ...o, cfg }); const r = await x.e.csAct(sig(s), rOf(s), now); return { r, ...x }; };
  let t = await go({}, {}); t.e.st.kill = true; // 재사용 안 함 (아래 각각)
  assert.match((await go({ st: { kill: true, positions: [], day: { trades: 0 }, pending: null, upBlock: {} } })).r.why, /코드 매수 안 함 \(새 매수 멈춤\)/);
  assert.match((await go({ block: () => '서킷 브레이커 제한 단계' })).r.why, /서킷 브레이커/);
  assert.match((await go({}, { mode: 'hand' })).r.why, /직접 주문 모드/);
  assert.match((await go({ fastIn: 'KRW-X' })).r.why, /다른 매수 주문이 도는 중/);
  mem.clear(); S.save(CS.key, stOf(5, 1)); S.save('newsLog', [{ m: 'KRW-BTC', s: '악재', at: now - 60e3 }]);
  { const x = eng(); assert.match((await x.e.csAct(sig(s), rOf(s), now)).why, /큰 악재 뉴스/); }
  assert.match((await go({ api: { warnings: async () => [{ market: 'KRW-BTC' }], orderbook: async () => [] } })).r.why, /빗썸 유의 종목/);
  assert.match((await go({ api: { warnings: async () => [], orderbook: async () => [{ orderbook_units: [{ ask_price: 102, bid_price: 100, ask_size: 1, bid_size: 1 }] }] } })).r.why, /호가 차이/);
  const hr = await go({ csBuys: Array(6).fill(now - 60e3) }); assert.equal(hr.r.act, 'meet', '1시간 6번 다 쓰면 즉시 회의로'); assert.equal(hr.bought.length, 0);
  mem.clear(); S.save(CS.key, stOf(5, 1)); S.save('entryOff', { chartSig: { until: now + 3600e3, at: now, why: '최근 15번 평균 -0.5%' } });
  { const x = eng(); const r = await x.e.csAct(sig(s), rOf(s), now); assert.equal(r.act, 'meet', '🧭 성적 쉼 → 즉시 회의'); assert.equal(x.bought.length, 0); }
  assert.equal(J.ENTRY_LABEL.chartSig, '⚡ 차트 신호');
  // 손절이 한도보다 멀면 안 삼
  mem.clear(); S.save(CS.key, stOf(5, 1));
  { const x = eng({ csCap: () => 0.3 }); const r = await x.e.csAct(sig(s), rOf(s), now); assert.equal(r.act, 'skip'); assert.match(r.why, /손절이 너무 멂/); }
});

test('③ 목표가 → 회의 없이 따라가기 (손절선 올리기만) · 5분봉은 60분 (20분 점검 건너뜀) · 볼 코인 · 봉 받기 아낌', async () => {
  const { e } = eng();
  const pos = { name: '비트코인', entry: 100, stop: 99, initStop: 99, target: 101, cs: { tf: 1, k: 'bo', trail: 0.5 } };
  e.csAtTarget(pos, 101.2);
  assert.equal(pos.ran, true); assert.equal(pos.checked, true); assert.equal(pos.trailPct, 0.5); assert.ok(Math.abs(pos.stop - 101.2 * 0.995) < 1e-9);
  const p2 = { ...pos, ran: false, stop: 101.5 }; e.csAtTarget(p2, 101.2); assert.equal(p2.stop, 101.5, '내리지 않음');
  assert.match(read('app/js/engine-sell.js'), /if \(sig === 'target' && !pos\.ran && pos\.cs && this\.csAtTarget\) return this\.csAtTarget\(pos, px\);/);
  const R = await import('../../app/js/risk.js');
  const now = T0, p5 = { scalp: true, entry: 100, stop: 99, initStop: 99, target: 101, openedAt: now, maxMin: 60, extendUntil: now + 3600e3 };
  assert.equal(R.checkExit(p5, 100.05, { phase: 'trade' }, { feePct: 0.04, slippagePct: 0.01 }, now + 25 * 60e3), '', '5분봉: 20분 점검 건너뜀');
  assert.equal(R.checkExit(p5, 100.05, { phase: 'trade' }, { feePct: 0.04, slippagePct: 0.01 }, now + 61 * 60e3), 'scalpmax', '60분');
  const p1 = { scalp: true, entry: 100, stop: 99, initStop: 99, target: 101, openedAt: now, maxMin: 20 };
  assert.equal(R.checkExit(p1, 100.05, { phase: 'trade' }, { feePct: 0.04, slippagePct: 0.01 }, now + 20 * 60e3), 'scalpmax', '1분봉: 20분');
  // 볼 코인: 후보 + 거래대금 상위 + 15분 많이 오른 코인 · 보유·스테이블·공지 뺌 · 6개
  e.st.watch.coins = [{ m: 'KRW-A' }, { m: 'KRW-H' }, { m: 'KRW-USDT' }];
  e.st.positions = [{ market: 'KRW-H' }]; e.st.upBlock = { 'KRW-N': now + 1e6 };
  e.hourValues = () => ({ 'KRW-A': 9, 'KRW-B': 8, 'KRW-N': 7, 'KRW-C': 6 });
  e.polls = [{ at: now - 15 * 60e3, px: { 'KRW-D': 100, 'KRW-E': 100, 'KRW-F': 100, 'KRW-G': 100 } }, { at: now, px: { 'KRW-D': 103, 'KRW-E': 102, 'KRW-F': 99, 'KRW-G': 101 } }];
  assert.deepEqual(e.csCoins(now), ['KRW-A', 'KRW-B', 'KRW-C', 'KRW-D', 'KRW-E', 'KRW-G']);
  // 봉 받기: 처음 200 · 그 뒤 빠진 만큼 + 3
  const calls = [], raw = n => Array.from({ length: n }, (_, i) => ({ candle_date_time_kst: kst(now - (n - i) * 60e3), opening_price: 1, high_price: 1, low_price: 1, trade_price: 1, candle_acc_trade_price: 1 })).reverse();
  e.api = { candles: async (m, u, n) => { calls.push(n); return raw(n); } };
  await e.csBars('KRW-A', 1, now); await e.csBars('KRW-A', 1, now + 60e3);
  assert.deepEqual(calls, [200, 4]);
  // 새 1분봉이 닫혔을 때만 일함
  const f = eng().e; let runs = 0; f.csRun = async () => { runs++; return []; };
  f.csTick(now); f.csTick(now + 5e3); assert.equal(runs, 1, '15초 간격 · 겹치면 건너뜀');
  f.cfg.chartSig = 'off'; f.csAt = 0; f.csTick(now + 60e3); assert.equal(runs, 1, '⚙ 끔');
});

test('📒 카드 · 배선 · SW · README', async () => {
  mem.clear(); const st = stOf(5, 0.4); st.u5['KRW-C0'].a.box = [10, 2, -1.5];
  const h = C.csCard({ mode: 'dry' }, [{ via: 'chartSig', mode: 'dry', pct: 0.3 }], [{ at: Date.now(), act: 'code' }, { at: Date.now(), act: 'skip' }], st, s => s);
  assert.match(h, /5분 ⚡ 박스 돌파/); assert.match(h, /1분 🗜 스퀴즈 풀림/); assert.match(h, /10번 · 20%/); assert.match(h, /실제 코드 매수 1번/); assert.match(h, /코드 매수 1 · 즉시 회의 0 · 안 삼 1/);
  assert.doesNotMatch(h, /NaN|undefined/);
  const eng0 = read('app/js/engine.js');
  assert.match(eng0, /import \{ methods as csMethods \} from '\.\/chartsig\.js';/); assert.match(eng0, /Object\.assign\(Engine\.prototype, csMethods\);/); assert.match(eng0, /this\.csTick\?\.\(\)\?\.catch\?\.\(\(\) => \{\}\)/);
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} })); assert.equal(typeof e.csTick, 'function'); assert.equal(typeof e.csAtTarget, 'function');
  assert.match(read('app/js/instant.js'), /for \(const c of this\.csCand \|\| \[\]\)/);
  assert.match(read('app/js/chart.js'), /extra\.csEv/); assert.match(read('app/js/main.js'), /csEv: \(\(\) => \{ try \{ return csEvents\(csLog\(\), m, chSel\.unit\)/); assert.match(read('app/js/main.js'), /csCard\(engine\.cfg/);
  assert.match(read('app/index.html'), /<div id="cscard"><\/div>/);
  const sw = read('app/sw.js'); assert.match(sw, /'js\/chartsig\.js'/); assert.match(sw, /^const V = 'pt-v198';$/m);
  assert.match(read('app/README.md'), /## ⚡ v205 차트 신호/);
});
