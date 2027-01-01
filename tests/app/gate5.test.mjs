// 🔓 v228.44 매수 관문 고침 ①②③④⑥ (회의 건너뛰기 창 · 회의 중 📐 매수 · 유진 비용 한 번만 · 걸러진 후보 자리 · 확신도 구제 · 유진 60초 재시도)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const G = await import('../../app/js/gate5.js');
const D = await import('../../app/js/desk.js');
const AL = await import('../../app/js/allin.js');
const CG = await import('../../app/js/confgate.js');
const V6 = await import('../../app/js/v196.js');
const J = await import('../../app/js/journal.js');
const B = await import('../../app/js/backup.js');
const U = await import('../../app/js/settingsui.js');
const BK = await import('../../app/js/book.js');
const { unchanged } = await import('../../app/js/engine-rules.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const iso = ms => new Date(ms).toISOString();

function engine(o = {}) {
  const said = [], buys = [], logs = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, breadth: false, feePct: 0.04, slippagePct: 0.05, capitalKRW: 1e6, maxOpen: 5, maxTradesPerDay: 50, dailyLossPct: 3, deskMode: 'auto', deskMaxOpen: 3, codeLane: 'on', tkFlow55: 'off', yjWide: 'off', yjHalf: 'off', yjBlack: 'off', /* 🏁 v228.209 새 규칙은 v228209b 에서 */ ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0; e.st.upBlock = {};
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {}; delete e.st.auto;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => ''; e.fastRe = () => false;
  e.log = t => logs.push(t);
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px, plan) => { buys.push({ m, krw, px, plan }); if (o.miss?.length) { const w = o.miss.shift(); if (w) throw Object.assign(new Error(w), { makerMiss: true, nofill: true }); } return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  return { e, said, buys, logs };
}
const X0 = { name: '에이', why: 'VWAP 눌림', entry: 1000, ask: 1001, last: 1000, sp: 0.1, stopPct: 0.6, tg: 1.2, rt: 0.18, need: -5, mkt: true, su: null, f: { A: 1, B: 1, C: 1, F: 1 }, en: 0.4 };
const book = (ask, bid = 1000, now = Date.now()) => BK.bookPut('KRW-A', [{ bid_price: bid, ask_price: ask, bid_size: 300, ask_size: 100 }], now);

// ── ① ─────────────────────────────────────────────────────────────────
test('🔓 ① 회의 건너뛰기 창 = 실제 회의 간격 × 3 (⚙ 분석 간격 45분 × 3 = 135분 아님)', () => {
  const src = read('app/js/engine.js');
  assert.match(src, /unchanged\(lm, snap, this\.everyMin\(\) \/\* 🔓 v228\.44 ① 실제 회의 간격 × 3 \*\/\)/);
  assert.ok(!src.includes('unchanged(lm, snap, this.cfg.analysisEveryMin)'));
  const { e } = engine({ cfg: { analysisEveryMin: 45 } }); e.paceMin = null;
  assert.equal(e.everyMin(), 15, '스캘핑 15분');
  const P = (m, px = 100) => ({ market: m, ticker: { price: px }, f: { atrPct: 1 } }), ps = ['KRW-A', 'KRW-B', 'KRW-C'].map(m => P(m)), t0 = 1e12;
  const prev = { at: t0, decision: 'HOLD', picks: ps.map(p => ({ m: p.market, px: 100, atr: 1 })) };
  assert.equal(unchanged(prev, { picks: ps }, e.everyMin(), t0 + 44 * 60e3), true, '45분 안은 건너뜀');
  assert.equal(unchanged(prev, { picks: ps }, e.everyMin(), t0 + 50 * 60e3), false, '45분 넘으면 회의');
  assert.equal(unchanged(prev, { picks: ps }, 45, t0 + 50 * 60e3), true, '예전 135분 창');
  // 엔진 고정 비교: 바꾼 한 줄은 되돌림 목록에
  const undo = JSON.parse(read('tests/app/allin-engine-undo.json'));
  assert.ok(undo.some(([a, b]) => a.includes('this.everyMin() /* 🔓 v228.44') && b === 'unchanged(lm, snap, this.cfg.analysisEveryMin)'));
});

test('🔓 ① 📐 코드 매수: 회의 중·다른 코인 결재 대기에도 삼 · 같은 코인 결재 대기·잠금·멈춤·block 은 그대로 · 주문 직전 막힘은 깔때기에', async () => {
  mem.clear();
  const { e } = engine({ cfg: { mode: 'dry' } }); assert.ok(e.scalpAuto, '스캘핑 자동');
  assert.equal(e.clNo('KRW-A'), '');
  e.busy = true; assert.equal(e.clNo('KRW-A'), '', '회의 중'); e.busy = false;
  e.st.pending = { market: 'KRW-B' }; assert.equal(e.clNo('KRW-A'), '', '다른 코인 결재 대기');
  e.st.pending = { market: 'KRW-A' }; assert.equal(e.clNo('KRW-A'), '이 코인 결재·매수 대기 중'); e.st.pending = null;
  e.buyN = 1; assert.match(e.clNo('KRW-A'), /매수 주문이 도는 중/); e.buyN = 0;
  e.codeIn = 'KRW-Z'; assert.match(e.clNo('KRW-A'), /다른 코드 매수 중/); e.codeIn = null;
  e.st.kill = true; assert.equal(e.clNo('KRW-A'), '새 매수 멈춤'); e.st.kill = false;
  e.block = () => '서킷 브레이커'; assert.equal(e.clNo('KRW-A'), '서킷 브레이커'); e.block = () => '';
  e.apM = { m: 'KRW-A', at: Date.now() }; assert.match(e.clNo('KRW-A'), /회의가 방금/); e.apM = null;
  // 주문 직전 (현금 조회 뒤) 다른 길이 잡았으면 조용히 안 끝냄 → 기록·깔때기
  const hits = []; e.fnLaneHit = (...a) => hits.push(a); e.fastIn = 'KRW-Z';
  const r = await e.clBuyNow({ m: 'KRW-A', s: { id: 'pb', ev: 0.3, stopPct: 0.8, targetPct: 1.4 }, name: '에이', px: 1000, sp: 0.1, cf: { v: 60 }, k: { need: 0.1 } }, Date.now());
  assert.equal(r, null); assert.equal(e.clL.at(-1).why, '그새 다른 길이 삼'); assert.ok(hits.some(h => h[2] === '그새 다른 길이 삼'));
  assert.equal(e.st.positions.length, 0); e.fastIn = null;
  const src = read('app/js/codelane.js');
  assert.ok(!/if \(this\.busy\) return '회의 중';/.test(src)); assert.ok(!/this\.fastIn \|\| this\.busy \|\|/.test(src));
});

// ── ② ─────────────────────────────────────────────────────────────────
test('🔓 ② 유진 적중 추정: 데스크 전체 그림자 적중률(ev:0 포함 · 30줄↑) 쪽으로 k=8 · 모자라면 본전 승률', () => {
  const rows = [...Array.from({ length: 20 }, (_, i) => ({ fill: 1, net: 0.5, win: 1, m: 'KRW-X', ...(i % 2 ? { ev: 0 } : {}) })), ...Array.from({ length: 20 }, () => ({ fill: 1, net: -0.5, win: 0, m: 'KRW-Y', ev: 0 })), { fill: 1, net: 1, win: 1, wd: 1 }, { fill: 0, net: null }];
  assert.deepEqual(G.deskPrior(rows), { p: 0.5, n: 40 }, 'ev:0 포함 · 넓은 손절·안 사진 줄 뺌');
  assert.equal(G.deskPrior(rows.slice(0, 29)), null, '30줄 미만 → 본전 승률');
  const p0 = 1 / (1 + 2), old = D.hitEst(null, [], 1, 2);
  assert.equal(old, +p0.toFixed(3), '예전 그대로 (k=20 · 본전)');
  const own = Array.from({ length: 4 }, () => ({ fill: 1, net: 1, win: 1 }));
  assert.equal(D.hitEst(null, own, 1, 2, { p: 0.5, k: 8 }), +((4 + 8 * 0.5) / 12).toFixed(3));
  assert.equal(D.hitEst(null, own, 1, 2, { k: 8 }), +((4 + 8 * p0) / 12).toFixed(3), 'p 없으면 본전 승률 쪽으로');
  assert.equal(D.hitEst(null, own, 1, 2), +((4 + 20 * p0) / 24).toFixed(3));
});

test('🔓 ② 문턱 = 비용 × 0.3 (기대는 이미 비용 뺌) · 예전이면 못 산 것만 evx · 첫 20번 ×0.5 · 15번 손해면 3일 예전 · ⚙ 끔', () => {
  mem.clear();
  assert.deepEqual(G.evPick({ en: 0.1, need: 0.18 }, { en: 0.1, need: 0.054 }), { ok: true, en: 0.1, need: 0.054, evx: 1 });
  assert.deepEqual(G.evPick({ en: 0.3, need: 0.18 }, { en: 0.3, need: 0.054 }), { ok: true, en: 0.3, need: 0.054, evx: 0 }, '예전에도 샀으면 evx 아님');
  assert.equal(G.evPick({ en: 0.01, need: 0.18 }, { en: 0.01, need: 0.054 }).ok, false);
  assert.deepEqual(G.evPick({ en: 0.1, need: 0.18 }, null), { ok: false, en: 0.1, need: 0.18, evx: 0 }, '⚙ 끔 = 예전');
  assert.equal(G.G5.ev.k, 0.3); assert.equal(+(0.18 * D.DK.badHourK * G.G5.ev.k).toFixed(3), 0.108, '나쁜 시간 × 0.6');
  const src = read('app/js/desk.js');
  assert.match(src, /need: r3\(rt \* kOld \* G5\.ev\.k\)/); assert.match(src, /hp = nk\?\.on \? \{ p: nk\.pr\?\.p, k: G5\.ev\.hk \}/);
  assert.match(src, /evx && !lx \? this\.deskEvNet\(now\)/, '완화 신호는 예전 그대로');
  // 크기
  const T = (n, pct = 0.2, t0 = Date.now() - 86400e3) => Array.from({ length: n }, (_, i) => ({ via: 'desk', mode: 'live', pct, dk: { evx: 1 }, opened: iso(t0 + i * 3600e3) }));
  assert.equal(G.evxSizeK(T(19), [], 'live'), 0.5); assert.equal(G.evxSizeK(T(19), [{ via: 'desk', mode: 'live', dk: { evx: 1 } }], 'live'), 1, '보유도 셈');
  assert.equal(G.evxSizeK(T(25), [], 'dry'), 0.5, '모드 따로');
  // 자동 되돌리기
  const cfg = { mode: 'live' }, now = Date.now();
  assert.equal(G.evNetState(cfg, T(14, -1), now).on, true, '15번 전');
  const r = G.evNetState(cfg, [...T(10, 0.5), ...T(15, -0.4, now - 3600e3 * 15)], now);
  assert.equal(r.on, false); assert.match(r.say, /3일 예전 문턱/); assert.match(r.why, /최근 15번 합 -[\d.]+% < 0|t -/);
  assert.equal(G.evNetState(cfg, [], now + 1000).on, false, '3일 동안 예전'); assert.equal(G.evNetState(cfg, [], now + 1000).say, undefined, '말은 한 번');
  assert.equal(G.evNetState(cfg, T(20, -1, now - 86400e3), now + 3 * 86400e3 + 1).on, true, '3일 뒤 · 되돌린 때 이후 거래로만 다시 셈');
  assert.equal(G.evNetState({ deskEvNet: 'off' }, [], now).on, false);
  assert.deepEqual(S.DEFAULT_SETTINGS.deskEvNet, 'auto');
});

test('🔓 ② 엔진: evx 매수는 첫 20번 크기 ×0.5 · 보유 dk.evx · 같은 적중 추정이 다시 세기에도', async () => {
  mem.clear(); book(1001);
  let g = engine(); await g.e.deskTry('KRW-A', { ...X0, at: Date.now() });
  mem.clear(); book(1001);
  const h = engine(); const r = await h.e.deskTry('KRW-A', { ...X0, at: Date.now(), evx: 1, hp: { p: 0.5, k: 8 } });
  assert.ok(r?.pos, JSON.stringify(r)); assert.equal(r.pos.dk.evx, 1); assert.match(r.pos.thesis, /비용 한 번만 ×0\.5/);
  assert.ok(Math.abs(h.buys[0].krw / g.buys[0].krw - 0.5) < 0.02, `${h.buys[0].krw} / ${g.buys[0].krw}`);
  assert.match(read('app/js/engine.js'), /if \(pos\.dk\?\.evx\) trade\.dk = \{ \.\.\.\(trade\.dk \|\| \{\}\), evx: 1 \};/, '일지에도 evx');
  assert.match(read('app/js/desk.js'), /pr: x\.hp \|\| null, keepTg: deskRtyOf\(this\.cfg\) !== 'off' \}\)\.no/);
  assert.match(read('app/js/desk.js'), /beR: DK\.beR, pr: x\.hp \|\| null \}\)\.no \|\| ''/, '↩ 재진입 다시 세기도');
  g = engine({ cfg: { deskEvNet: 'off' } }); g.e.deskL = () => ({ rows: Array.from({ length: 40 }, () => ({ fill: 1, net: 1, win: 1 })) });
  assert.equal(g.e.deskEvNet(Date.now()).on, false);
  g = engine(); g.e.deskL = () => ({ rows: Array.from({ length: 40 }, (_, i) => ({ fill: 1, net: 1, win: i % 4 ? 0 : 1 })) });
  assert.deepEqual(g.e.deskEvNet(Date.now()), { on: true, why: 'evx 실전 0번', pr: { p: 0.25, n: 40 } });
});

// ── ③ ─────────────────────────────────────────────────────────────────
test('🔓 ③ 🗣 심사 후보: 🤖 걸러질 후보는 셈에 안 넣고 앞 5개 · 코드 점수 1 넘는 후보 먼저 · 모르는 점수는 제자리 · AI 심사 수 3개 그대로', () => {
  const b = (m, cs) => ({ market: m, ...(cs == null ? {} : { cs }) });
  const cut = x => Number.isFinite(x.cs) && x.cs <= 1;
  const r = G.odPick([b('A', 0.5), b('B', 0.8), b('C', 2), b('D', null), b('E', 1.5), b('F', 3), b('G', 4), b('H', 5)], cut, 5);
  assert.deepEqual(r.map(x => x.market), ['C', 'D', 'E', 'F', 'G', 'A', 'B'], '걸러질 2개 + 5개 · 걸러질 후보는 뒤로');
  assert.deepEqual(G.odPick([b('A', 1), b('B', 1.2)], () => false, 5).map(x => x.market), ['B', 'A'], '1 이하 후보는 뒤로');
  const src = read('app/js/agents.js');
  assert.match(src, /odPick\(hiUp\(openRank\(board\.filter\(b => odF\(b\)\)\)\), b => isLowCut\(b, Number\.isFinite\(ctx\.lowCut\) \? ctx\.lowCut : null\), OPEN\.pool\)/);
  assert.match(src, /const rn = ri \+ \(od \? 0 : lcut\.length\) \+ ocut\.length;/);
  assert.match(src, /if \(rn >= OPEN\.top\) \{ cands\.slice\(i\)\.forEach\(x => \{ if \(!lcSkip\(x, true\)\)/, '심사 3개 뒤 남은 🤖 후보도 관망 표시');
  assert.match(src, /lcRecord\(lcut\.length, lcut\.filter\(x => !x\.late\)\.length \* lcSaveKrw/, '아낀 돈은 정말 안 부른 만큼');
});

// ── ④ ─────────────────────────────────────────────────────────────────
test('🔓 ④ 확신도 예전 식: 📐 기대 < 0 칸은 빼고 셈 (자리 없는 후보와 같게) · 기대 ≥ 0 은 그대로', () => {
  const rest = { cnK: 3, ip: { P: 1, C: 1 }, ace: 70, mtf: 0 };
  const neg = CG.confOf({ ...rest, su: { ev: -0.25 } }), none = CG.confOf({ ...rest, su: null });
  assert.equal(neg.v, none.v); assert.ok(!neg.parts.some(p => p.k === 'ev'));
  const pos = CG.confOf({ ...rest, su: { ev: 0.15 } }); assert.ok(pos.parts.some(p => p.k === 'ev' && p.s === 0.75));
  assert.ok(CG.confOf({ ...rest, su: { ev: -0.25, id: 'pb', strength: 0.5 } }).parts.every(p => p.k !== 'ev'));
});

test('🔓 ④ 확신도 구제: 문턱 바로 아래(−6 안) → ×0.5 · cfc[4] · 매수 유형 쉼 · 15번 합 < 0 → 3일 끔 · ⚙ 끔이면 예전처럼 막음', () => {
  mem.clear();
  assert.equal(G.cgBand(44, 50), true); assert.equal(G.cgBand(49, 50), true); assert.equal(G.cgBand(43, 50), false); assert.equal(G.cgBand(50, 50), false);
  const said = [], mk = (o = {}) => ({ cfg: { style: 'scalp', chartScalp: 'on', mode: 'dry', maxLossPct: 1.5, buyStrength: 'normal', ...o }, scalpAuto: true, ui: { say: (a, t) => said.push(t) }, log: () => {}, ghostOf: () => ({ market: 'KRW-A', price: 100, stopPct: 1, targetPct: 2 }), ...V6.methods });
  const res = ace => ({ market: 'KRW-A', name: '에이', pick: { market: 'KRW-A', su: null }, plan: {}, board: [{ market: 'KRW-A', cnK: 3, mtf: 0 }], ip: { P: 0, C: 0 }, ace: { confidence: ace } });
  const e = mk(), r0 = res(90); assert.equal(e.v196Pre(r0, 100), ''); const thr = r0.cfd.thr;
  let ace = 90; for (let a = 90; a >= 40; a--) { const x = res(a); e.v196Pre(x, 100); if (x.cfd.v < thr && x.cfd.v >= thr - 6) { ace = a; break; } }
  const r = res(ace); assert.equal(e.v196Pre(r, 100), '', `구제 v ${r.cfd.v} 문턱 ${thr}`);
  assert.equal(r.cfd.cgr, 1); assert.equal(r.cfd.cc[4], 1); assert.equal(G.isCgr({ cfc: r.cfd.cc }), true);
  assert.deepEqual(e.s2SizeX(r).m, 0.5); assert.match(e.s2SizeX(r).why, /확신도 구제/);
  assert.ok(said.some(t => /확신도 구제 ×0\.5/.test(t)));
  let lo = 40; for (let a = 40; a < 90; a++) { const x = res(a); e.v196Pre(x, 100); if (x.cfd.v < thr - 6) lo = a; }
  assert.equal(e.v196Pre(res(lo), 100), 'lowconf', '6점 넘게 아래면 그대로 막음');
  assert.equal(mk({ cgRescue: 'off' }).v196Pre(res(ace), 100), 'lowconf', '⚙ 끔');
  assert.equal(e.v196Pre({ ...res(ace), extra: 1 }, 100), 'lowconf', '⭐ 추가 매수는 구제 안 함');
  // 매수 유형 쉼 (15번↑ t < −1.5 → 하루)
  const now = Date.now(), tr = (n, pct, t0 = now - 20 * 3600e3) => Array.from({ length: n }, (_, i) => ({ mode: 'dry', via: 'meet', pct: pct + (i % 2 ? 0.01 : -0.01), pnl: pct * 100, at: iso(t0 + i * 60e3), opened: iso(t0 + i * 60e3), cfc: [46, 46, 50, 0, 1] }));
  S.save('journal', tr(15, -0.5));
  assert.equal(J.ENTRY_LABEL['cg-rescue'], '🎚 확신도 구제');
  assert.ok(J.entryOff({ mode: 'dry' }, 'cg-rescue', now), '유형 쉼');
  assert.ok(J.entryStats('dry', now).some(x => x.k === 'cg-rescue' && x.n === 15));
  assert.equal(e.v196Pre(res(ace), 100), 'lowconf', '쉬는 중이면 막음');
  // 자체 되돌리기: 최근 15번 합 < 0 → 3일 끔 · 말 한 번
  mem.clear();
  const c1 = G.cgState({ mode: 'dry' }, tr(15, -0.1), now); assert.equal(c1.on, false); assert.match(c1.say, /3일 끕니다/);
  assert.equal(G.cgState({ mode: 'dry' }, [], now + 1).on, false); assert.equal(G.cgState({ mode: 'dry' }, [], now + 3 * 86400e3 + 1).on, true);
  mem.clear(); assert.equal(G.cgState({ mode: 'dry' }, tr(14, -0.1), now).on, true, '14번은 아직');
  assert.equal(G.cgState({ cgRescue: 'off' }, [], now).on, false);
});

// ── ⑥ ─────────────────────────────────────────────────────────────────
test('🔓 ⑥ 재시도 이유: 잠깐 막힘·주문 놓침만 (값 오름 = ↩ 재진입 · 기대·한도·멈춤·쉼은 아님)', () => {
  for (const w of ['다른 데스크 매수 중', '다른 코드 매수 중', '회의·선발대 매수 주문이 도는 중', '그새 다른 길이 사기 시작함', '🎯 단계별 매수에 안 사져서 사지 않았어요 (안 사짐)', '🎯 단계별 매수에 안 사져서 사지 않았어요 (지정가 거절)']) assert.equal(G.rtyOk(w), true, w);
  for (const w of ['🎯 단계별 매수에 안 사져서 사지 않았어요 (값이 신호보다 0.2% 올라 시장가 안 함)', '값이 움직임 (0.4%)', '🎯 단계별 매수에 안 사져서 사지 않았어요 (다시 센 기대 0.1% < 0.2%)', '새 매수 멈춤', '전담 데스크 보유는 3개까지', '오늘 손실 한도', '😴 손절 뒤 15분 쉼', '🔍 다인 감사: 안 사기', '주문 직전: 서킷 브레이커', '']) assert.equal(G.rtyOk(w), false, w);
});

test('🔓 ⑥ 엔진: 다른 데스크 매수 중이면 60초 뒤 같은 신호 한 번 더 (sigAt 되돌림) · 신호마다 한 번 · 값 오름·⚙ 끔·재진입은 안 함', async () => {
  mem.clear(); book(1001);
  const now = Date.now(), { e } = engine();
  e.dkC = { 'KRW-A': { sigAt: now } }; e.dkBuying = true; e.dkWaitMs = 0; /* ⏳ v228.60 기다림은 busyrt 시험 */
  const x = { ...X0, at: now, sh: { at: now, m: 'KRW-A' } };
  const r = await e.deskTry('KRW-A', x);
  assert.equal(r.no, '다른 데스크 매수 중');
  const c = e.dkC['KRW-A']; assert.equal(c.rty.st, 'wait'); assert.equal(c.rty.sig, now); assert.equal(c.rty.sh, x.sh);
  assert.ok(c.sigAt <= Date.now() + 60e3 - D.DK.sigMs + 50 && c.sigAt >= now + 60e3 - D.DK.sigMs, '60초 뒤 신호가 다시 남');
  assert.ok(!(Date.now() - c.sigAt < D.DK.sigMs - 61e3), '바로는 아님');
  const s0 = c.sigAt; await e.deskTry('KRW-A', x); assert.equal(c.sigAt, s0, '같은 신호는 한 번만');
  await e.deskTry('KRW-A', { ...x, rty: 1 }); assert.equal(c.sigAt, s0);
  e.dkBuying = false;
  // 값 오름 → ↩ 재진입 몫 (재시도 안 함)
  mem.clear(); book(1001);
  const g = engine({ miss: ['🎯 단계별 매수에 안 사져서 사지 않았어요 (값이 신호보다 0.20% 올라 시장가 안 함)'] }); g.e.dkC = { 'KRW-A': { sigAt: now } };
  await g.e.deskTry('KRW-A', { ...X0, at: now }); assert.equal(g.e.dkC['KRW-A'].rty, undefined); assert.equal(g.e.dkC['KRW-A'].sigAt, now); assert.ok(g.e.dkRe['KRW-A'], '↩ 재진입이 기억');
  // 주문 놓침 (지정가 안 사짐) → 재시도
  mem.clear(); book(1001);
  const k = engine({ miss: ['🎯 단계별 매수에 안 사져서 사지 않았어요 (안 사짐)'] }); k.e.dkC = { 'KRW-A': { sigAt: now } };
  await k.e.deskTry('KRW-A', { ...X0, at: now }); assert.equal(k.e.dkC['KRW-A'].rty?.st, 'wait'); assert.equal(k.e.dkRe?.['KRW-A'], undefined, '재진입과 안 겹침');
  // ⚙ 끔
  mem.clear(); book(1001);
  const o = engine({ cfg: { deskRty: 'off' } }); o.e.dkC = { 'KRW-A': { sigAt: now } }; o.e.dkBuying = true; o.e.dkWaitMs = 0;
  await o.e.deskTry('KRW-A', { ...X0, at: now }); assert.equal(o.e.dkC['KRW-A'].rty, undefined); assert.equal(o.e.dkC['KRW-A'].sigAt, now);
  // deskEval: 다시 난 신호는 첫 신호의 그림자·감사를 그대로 (두 번 안 셈)
  const src = read('app/js/desk.js');
  assert.match(src, /const rty = c\.rty\?\.st === 'wait' && now - c\.rty\.sig <= DK\.sigMs && deskRtyOf\(this\.cfg\) !== 'off' \? c\.rty : null;/);
  assert.match(src, /let sh = rty\?\.sh \|\| null, dx = rty \? rty\.dx \|\| null : null;\n    if \(!rty\) \{/);
  assert.match(src, /\.\.\.\(rty \? \{ rty: 1 \} : \{\}\) \};\n\s*if \(live\) this\.deskTry\(m, xp, now\)\.catch/); // 🧠 v228.70 값은 xp 로 (점수도 같은 값)
});

test('🔓 ⑥ 단계별 매수 다시 세기: 신호 때 목표 % 그대로 (낮춘 목표로 다시 안 셈) · 목표 값을 넘으면 그래도 안 삼 · 보유 목표도 산 값 × 목표 %', async () => {
  const o = { entry: 100, stopPct: 0.6, tg: 1.5, rt: 0.2, need: 0.05, cap: 1.2 };
  const a = D.stepEv({ ...o, ask: 100 }), b = D.stepEv({ ...o, ask: 100.15 }), k = D.stepEv({ ...o, ask: 100.15, keepTg: true });
  assert.ok(b.tg < 1.5); assert.equal(k.tg, 1.5); assert.equal(k.en, a.en); assert.ok(k.en > b.en);
  assert.match(D.stepEv({ ...o, ask: 101.45, keepTg: true }).no, /목표/, '목표 값 넘음');
  assert.deepEqual(D.entRebase({ avg: 100.15, mk: { ent: 'mt' } }, { entry: 100, stopPct: 0.6, tg: 1.5, keep: true }), {});
  assert.ok(D.entRebase({ avg: 100.15, mk: { ent: 'mt' } }, { entry: 100, stopPct: 0.6, tg: 1.5 }).target > 0, '⚙ 끔이면 예전 (신호 값)');
  // 엔진: 기본은 산 값 × (1 + 목표 %)
  mem.clear(); book(1001);
  const { e } = engine(); e.broker.buy = async (st, m, krw) => ({ qty: krw / 1001.2, avg: 1001.2, cost: krw, fee: 0, mk: { ent: 'mt' } });
  const r = await e.deskTry('KRW-A', { ...X0, at: Date.now() });
  assert.ok(Math.abs(r.pos.target - 1001.2 * 1.012) < 1e-6, `${r.pos.target}`);
});

// ── 설정 · 백업 · 버전 ─────────────────────────────────────────────────
test('🔓 ⚙ 설정 4곳 · 💾 백업 gate5 · SW · README', () => {
  const html = read('app/index.html'), main = read('app/js/main.js');
  for (const k of ['deskEvNet', 'cgRescue', 'deskRty']) {
    assert.equal(S.DEFAULT_SETTINGS[k], 'auto', k);
    const f = U.FIELDS[k]; assert.ok(f && f[1].length <= 24 && f[2].length <= 40, k);
    assert.match(html, new RegExp(`<select name="${k}"><option value="auto">[^<]+</option><option value="off">`), k);
  }
  assert.match(main, /for \(const k of \['deskEvNet', 'cgRescue', 'deskRty'\]\) if \(f\.elements\[k\]\) f\.elements\[k\]\.value = c\[k\] === 'off' \? 'off' : 'auto';/);
  assert.match(main, /for \(const k of \['deskEvNet', 'cgRescue', 'deskRty'\]\) if \(f\.elements\[k\]\) c\[k\] = f\.elements\[k\]\.value === 'off' \? 'off' : 'auto';/);
  assert.ok(B.LEVER_KEYS.includes('gate5'));
  assert.ok(read('app/sw.js').includes("'js/gate5.js'"));
  const rd = read('app/README.md'), i = rd.indexOf('## v228.46 🔓 매수 관문 고침 (회의 건너뛰기 45분 · 회의 중 📐 매수 · 유진 비용 한 번만 · 걸러진 후보는 자리 안 씀 · 확신 44~49 절반 · 유진 60초 재시도)');
  assert.ok(i > 0, 'README 절 (🛑 v228.49 · 🎲⏳ v228.47 절이 위에)');
  assert.match(G.g5Line({}), /유진 비용 ×0\.3 · 🎚 확신도 구제 켬 · 🎯 유진 재시도 켬/);
});

test('🔓 검사: 재시도 끔 · evx 아닌 신호는 다시 세기 때 예전 문턱 (새 낮은 문턱으로 ×1 매수 안 됨)', () => {
  assert.equal(D.stepNeed({ need: 0.054, need0: 0.18 }), 0.18); assert.equal(D.stepNeed({ need: 0.054, need0: 0.18, evx: 1 }), 0.054);
  assert.equal(D.stepNeed({ need: 0.18 }), 0.18, '예전 기록 (need0 없음)');
  const x = { entry: 100, stopPct: 0.6, tg: 1.4, rt: 0.18, need: 0.054, need0: 0.18, cap: 1.2, prof: { p: 0.5, pn: 1000 } };
  const { e } = engine({ cfg: { deskRty: 'off', deskEntry: 'step' } }); e.deskL = () => ({ rows: [] });
  const o = { ...x, rows: [], evx: e.cfg?.deskEvLoose !== false };
  const s0 = D.stepEv({ ...o, need: -5, ask: 100 }), s1 = D.stepEv({ ...o, need: -5, ask: 100.35 });
  assert.ok(s0.en >= 0.18, `신호 때 예전 문턱 통과 ${s0.en}`); assert.ok(s1.en < 0.18 && s1.en >= 0.054, `다시 센 기대는 두 문턱 사이 ${s1.en}`);
  const ev = e.deskMaker('KRW-A', x).step.ev;
  assert.match(ev(100.35), /다시 센 기대 .* < 0\.18%/, 'evx 아님 → 예전 문턱으로 막음'); assert.equal(ev(100), '');
  assert.equal(e.deskMaker('KRW-A', { ...x, evx: 1 }).step.ev(100.35), '', 'evx (×0.5·표시) 는 새 문턱');
  const src = read('app/js/desk.js');
  assert.match(src, /mkt, rt, need, need0: r3\(rt \* kOld\), cap/); assert.equal((src.match(/need: stepNeed\(x\)/g) || []).length, 3, 'deskMaker · ↩ 재진입 · ⏳ 기다린 뒤 (v228.60) 셋 다');
});
