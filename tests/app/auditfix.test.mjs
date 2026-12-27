// 🔧 점검 결과 고치기: ① 매수 금액 마지막 한도 ② 키움 다 합쳐 ×1.5 ③ 같은 코인 2분 안 손절 = 한 번 ④ 코인 7일 쉼 문턱 ⑤ 📐 목표 1.5배 그림자 ⑥ 🔥↘ 눌림이 급등 사냥 쉼에 안 섞임 ⑦ 나머지 반은 하루 횟수 안 셈 · 화면 3개
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const C = await import('../../app/js/codebuy.js');
const RK = await import('../../app/js/risk.js');
const Y = await import('../../app/js/yjlearn.js');
const L = await import('../../app/js/labmemo.js');
const H = await import('../../app/js/hunt.js');
const D = await import('../../app/js/huntdip.js');
const W = await import('../../app/js/amwait.js');
const RR = await import('../../app/js/tkrr.js');
const TR = await import('../../app/js/techrun.js');
const TL = await import('../../app/js/techlanes.js');
const RF = await import('../../app/js/labrf.js');
const BK = await import('../../app/js/backup.js');
const UI = await import('../../app/js/settingsui.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

// ── 엔진 (진짜 codeBuy · 가짜 주문) ─────────────────────────────────────────
function engine(o = {}) {
  const buys = [];
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, capitalKRW: 1e6, riskPerTradePct: 1, maxPositionPct: 20, dailyLossPct: 2, minSizePct: 50, maxLossPct: 2.5, ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = o.realized ?? 0; e.st.day.trades = 0; e.st.day.startEquity = 1e6;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.equity = () => 1e6; e.dayUnreal = () => 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  e.broker = { cashKRW: async () => o.cash ?? 1e6, buy: async (st, m, krw, px, plan) => { buys.push({ m, krw, px, plan }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  return { e, buys };
}
const caps = (cfg, eq, cash, lossLeft, stopPct) => { const rt = (cfg.feePct + cfg.slippagePct) * 2; return { byCap: eq * cfg.maxPositionPct / 100, byRisk: Math.min(eq * cfg.riskPerTradePct / 100, lossLeft) / ((stopPct + rt) / 100), cash: cash * 0.995 }; };

test('① codeSize 가 한도 낸 크기에 ×k(>1) 를 곱해도 codeBuy 마지막 한도가 한 코인·한 번 손실·하루 손실·현금 안으로 (p1 재현)', async () => {
  // p1: sizePlan krw 149,250 (하루 손실 남은 1,500원 · 현금 15만) × 1.323 → 197,457 (현금·손실 넘음)
  const sp = RK.sizePlan({ price: 1000, plan: { stop_price: 992, target_price: 1016, size_pct: 100 }, atrPct: 0.4, cfg: { riskPerTradePct: 1, maxPositionPct: 20, feePct: 0.04, slippagePct: 0.05, minSizePct: 50 }, equity: 1e6, cash: 150000, guardMult: 1, dayLossLeftKRW: 1500, scalp: true });
  const cz = C.codeSize(sp, 1.323); assert.ok(cz.krw > 150000 * 0.995, '예전 codeSize 는 그대로 곱함 (그래서 마지막 한도가 필요)');
  const cc = C.codeCap(cz, { cfg: { feePct: 0.04, slippagePct: 0.05, maxPositionPct: 20, riskPerTradePct: 1 }, eq: 1e6, cash: 150000, lossLeft: 1500 });
  assert.ok(cc.krw <= 150000 * 0.995 && cc.maxLossKRW <= 1500 + 1, JSON.stringify(cc)); assert.ok(cc.cut.length);
  // 진짜 엔진: 하루 손실 남은 돈 3,000원 · 손절 0.8% → 한 번 손실 ≤ 3,000원
  const { e, buys } = engine({ realized: -17000 });
  const r = await e.codeBuy({ m: 'KRW-A', px: 1000, stopPct: 0.8, targetPct: 1.6, via: 'tk:vwap', scalp: false, sizeK: 1.32 });
  assert.ok(r.pos, JSON.stringify(r));
  const k = buys[0].krw, c = caps(e.cfg, 1e6, 1e6, 3000, 0.8);
  assert.ok(k <= c.byRisk + 1 && k <= c.byCap && k <= c.cash, `${k} ${JSON.stringify(c)}`);
  assert.ok(k * (0.8 + 0.18) / 100 <= 3000 + 1, '손절까지 잃는 돈 ≤ 하루 손실 남은 돈');
  assert.ok(r.pos.szx?.cut?.length, JSON.stringify(r.pos.szx));
});

test('① 무작위 크기 배수 쌓기: 마지막 금액 ≤ 모든 한도 · 키움 곱 ≤ ×1.5', async () => {
  let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  let bought = 0;
  for (let i = 0; i < 60; i++) {
    const sizeK = +(0.1 + rnd() * 1.9).toFixed(3), upK = rnd() < 0.4 ? 1.5 : 1, gu = rnd() < 0.5 ? 1.15 : 1, lm = rnd() < 0.5 ? 1.15 : 1;
    const cash = Math.round(20000 + rnd() * 600000), realized = -Math.round(rnd() * 19000), stopPct = +(0.4 + rnd() * 1.4).toFixed(2);
    const { e, buys } = engine({ cash, realized, cfg: { riskPerTradePct: +(0.3 + rnd()).toFixed(2), maxPositionPct: Math.round(10 + rnd() * 30) } });
    const o = { m: 'KRW-A', px: 1000, stopPct, targetPct: +(stopPct * 2).toFixed(2), via: 'tk:vwap', scalp: false, sizeK, ...(upK > 1 ? { upK } : {}), szx: { ...(gu > 1 ? { gu } : {}), ...(lm > 1 ? { lm } : {}) } };
    const r = await e.codeBuy(o);
    if (!r.pos) { assert.ok(r.no, JSON.stringify(r)); continue; }
    bought++;
    const lossLeft = 1e6 * 0.02 + realized, c = caps(e.cfg, 1e6, cash, lossLeft, r.pos.entry > 0 ? +((1 - r.pos.stop / r.pos.entry) * 100).toFixed(2) : stopPct), k = buys[0].krw;
    assert.ok(k <= c.byCap + 1 && k <= c.byRisk + 2 && k <= c.cash + 1, `#${i} ${k} ${JSON.stringify({ c, o })}`);
    const up = (upK > 1 ? upK : 1) * gu * lm;
    if (r.pos.szx) assert.ok(r.pos.szx.up * (r.pos.szx.uc ?? 1) <= 1.5 + 1e-3, JSON.stringify(r.pos.szx));
    assert.equal(C.szUp(o).up, Math.round(up * 1e4) / 1e4); assert.ok(C.szUp(o).up * C.szUp(o).k <= 1.5 + 1e-9);
  }
  assert.ok(bought >= 30, `산 것 ${bought}/60`);
});

test('② 키움 합계: 🤝 겹침 ×1.5 위에 ⬆ ×1.15 · 메모 ✅ ×1.15 가 더 안 쌓임 (p1 고리 재현) · lmB = 키우기 전 기본', async () => {
  mem.clear(); const now = Date.now();
  S.save('yjgSt', { g: { 'desk:hk1': { id: 'desk:hk1', key: 'desk', rid: 'hk1', k: 1.15, ko: 'h>=0', t: 3 }, 'tk:hk2': { id: 'tk:hk2', key: 'tk', rid: 'hk2', k: 1.15, ko: 'h>=0', t: 3 } }, c: [{ id: 'hk1', key: 'desk', rule: { key: 'h', op: '>=', thr: 0 } }, { id: 'hk2', key: 'tk', rule: { key: 'h', op: '>=', thr: 0 } }] });
  S.save('labMemoSt', { mem: [{ id: 'lmA', ph: 'live', dir: 1, cond: { d: 'hs', b: 'a' }, at: now, ko: 'tight' }], log: [], tk: [] });
  const mk = () => { const seen = []; const eng = { cfg: { mode: 'paper' }, prices: {}, roOn: false, async codeBuy(o) { seen.push(o); return { no: 'test' }; }, async close() {}, addCum() {}, async tick() {} }; L.lmReset(); L.lmInstall(eng, { on: () => true }); Y.yjlInstall(eng, { on: () => true }); L.lmInstallOuter(eng); return { eng, seen }; };
  const base = { m: 'KRW-XRP', px: 1000, stopPct: 0.8, targetPct: 1.6, spread: 0.02 };
  for (const [o, B] of [[{ ...base, via: 'tk:vwap', sizeK: 0.75, upK: 1.5 }, 0.5], [{ ...base, via: 'tk:vwap', sizeK: 0.5 }, 0.5], [{ ...base, via: 'desk', sizeK: 1 }, 1]]) {
    const { eng, seen } = mk(); await eng.codeBuy(o, now); const x = seen[0];
    assert.equal(x.szB, B, '길 기본 (겹침 빼고)');
    const u = C.szUp(x), fin = x.sizeK * u.k / B;
    assert.ok(fin <= 1.5 + 1e-3, `${o.via} ×${fin} (예전 ×1.725)`);
  }
});

test('③ 같은 코인 코드 몫 + 회의 몫이 1분 안 같이 손절 = 손실 한 번 (run2 XRP)', () => {
  const now = Date.parse('2026-12-20T03:00:00Z'), cfg = { capitalKRW: 1e6, dailyLossPct: 2, mode: 'live' };
  const T = (min, o) => ({ at: new Date(now - min * 60e3).toISOString(), market: 'KRW-XRP', name: '리플', pnl: -900, pct: -0.9, stopPct0: 0.8, mode: 'live', ...o });
  const two = [T(30, { via: 'tk:macd' }), T(29.2, { via: 'meet' })];
  assert.equal(RK.protectBlock(two, cfg, '', now), '', '1시간 매수 쉼 아님');
  assert.equal(RK.lossEvents(two).length, 1); assert.equal(RK.lossEvents(two)[0].pnl, -1800);
  const ws = RK.coinHits(two, 'KRW-XRP', now + 3 * 3600e3, RK.PROTECT, 1e6); assert.deepEqual(ws.map(h => h.rule), [], '22시간 코인 쉼 아님');
});

test('④ 코인 7일 쉼: −14원 합계 · 5번 중 4번 이김 → 안 쉼 · 큰 손실일수록 길게 (4~22시간)', () => {
  const now = Date.parse('2026-12-20T03:00:00Z');
  const T = (min, pnl, pct) => ({ at: new Date(now - min * 60e3).toISOString(), market: 'KRW-B', name: '비', pnl, pct, stopPct0: 0.8, mode: 'live' });
  assert.equal(RK.coinProtect([T(600, -414, -1), T(500, 100, 0.3), T(400, 100, 0.3), T(300, 100, 0.3), T(200, 100, 0.3)], 'KRW-B', now, RK.PROTECT, {}, 1e6), '');
  const h1 = RK.coinHits([T(60, -400, -0.8), T(50, -300, -0.6)], 'KRW-B', now, RK.PROTECT, 1e6).find(h => h.rule === 'week'); // 0.07% → 4시간 쯤
  const h2 = RK.coinHits([T(60, -4000, -0.8), T(50, -3000, -0.6)], 'KRW-B', now, RK.PROTECT, 1e6).find(h => h.rule === 'week'); // 0.7% → 22시간
  const hrs = h => +h.why.match(/(\d+)시간 쉽니다/)[1];
  assert.ok(h1 && h2 && hrs(h1) <= 4 && hrs(h2) >= 21, `${h1?.why} / ${h2?.why}`);
});

test('⑤ 목표 1.5배 규칙: 비용 뺀 목표 ≥ 손절 × 1.5 · 상한 넘으면 안 삼 · 넓힌 손절 > 목표 상한이면 안 삼', () => {
  assert.deepEqual(RR.rrPlan({ tg: 0.5, sl: 0.3, mm: 20 }, { fam: 'dip', rt: 0.18 }), { tg: 0.63, skip: '', w: 1 }, '0.45 + 0.18 = 0.63');
  assert.equal(RR.rrPlan({ tg: 0.8, sl: 0.3 }, { fam: 'dip', rt: 0.18 }).same, 1, '이미 충분하면 그대로');
  assert.match(RR.rrPlan({ tg: 0.5, sl: 0.7 }, { fam: 'trend', rt: 0.18 }).skip, /상한/, '1.05 + 0.18 = 1.23 > 1.2');
  assert.match(RR.rrPlan({ tg: 0.5, sl: 0.6, vw: 1 }, { fam: 'dip', rt: 0.18 }).skip, /넓힌 손절/, '흔들림으로 넓힌 손절 0.6 > 되돌림 목표 상한 0.5');
  assert.equal(RR.rrPlan({ tg: 0.5, sl: 0.3 }, { fam: 'dip', rt: 0.18, xs: 0.1 }).tg, 0.73, '예상 밀림도 뺌');
  assert.equal(RR.rrMode({}), 'auto'); assert.equal(RR.rrMode({ tkRR: 'x' }), 'auto'); assert.equal(RR.rrMode({ tkRR: 'shadow' }), 'shadow');
});

test('⑤ 그림자 짝 채점 (신호 다음 1분봉부터 · 미래 안 봄) → 증명 → 실전 → 실전 20번 손해면 되돌림', () => {
  mem.clear(); RR.rrReset(); RF.rfReset?.(); RF.rfArm?.(null);
  // 1분봉: 신호 다음 봉(j0t=100)에 999 아래로 찍혀 사짐 → 102 봉에서 +0.65% 위로 (지금 목표 0.5 · 1.5배 목표 0.63 둘 다 닿음 → 1.5배가 더 범)
  const Sb = { n: 6, t: [99, 100, 101, 102, 103, 104], o: [1000, 1000, 1000, 1001, 1006, 1006], h: [1001, 1001, 1002, 1007, 1008, 1008], l: [999, 998, 999, 1000, 1004, 1004], c: [1000, 1000, 1001, 1006, 1006, 1006] };
  const R = { B: { 'KRW-A': { S: Sb } } }, now = 104 * 60e3 + 5e3;
  RR.rrQueue(R, { m: 'KRW-A', a: 99 * 60e3, e: 1000, j0t: 100, id: 'rsi', cur: { tg: 0.5, sl: 0.3, mm: 20 }, rr: { tg: 0.63, sl: 0.3, mm: 20 }, L: 0 }, now);
  RR.rrQueue(R, { m: 'KRW-A', a: 99 * 60e3, e: 1000, j0t: 200, id: 'rsi', cur: { tg: 0.5, sl: 0.3, mm: 20 }, rr: null, L: 0 }, now);
  assert.equal(RR.rrResolve(R, now, { fee: 0.04, slip: 0.05 }), 1);
  const s = RR.rrLoad(); assert.equal(s.pr.length, 1); assert.ok(s.pr[0][4] > s.pr[0][3], JSON.stringify(s.pr)); assert.equal(R.rrq.length, 1, '아직 봉이 없는 줄은 기다림');
  // 증명: 30짝 · 평균 > 0 · t > 1.5
  s.pr = []; const T0 = Date.parse('2026-12-20T00:00:00Z');
  for (let i = 0; i < 29; i++) s.pr.push([Math.round(T0 / 60e3) + i * 7, 'A' + (i % 6), 'rsi', 0.1, 0.1 + 0.05 + (i % 3) * 0.02, 0]);
  assert.equal(RR.rrJudge({}, T0 + 864e5, s), 'shadow', '29짝');
  s.pr.push([Math.round(T0 / 60e3) + 300, 'A1', 'rsi', 0.1, 0.17, 0]);
  assert.equal(RR.rrJudge({ tkRR: 'shadow' }, T0 + 864e5, s), 'shadow', '기록만이면 실전 안 감');
  const said = []; const t1 = T0 + 2 * 864e5;
  assert.equal(RR.rrJudge({}, t1, s, x => said.push(x)), 'live'); assert.ok(RR.rrLive({}, s)); assert.match(said[0], /증명됨/);
  for (let i = 0; i < 19; i++) s.pr.push([Math.round(t1 / 60e3) + 1 + i, 'A', 'rsi', 0.2, 0.1, 1]);
  assert.equal(RR.rrJudge({}, t1 + 3600e3, s), 'live', '19번');
  s.pr.push([Math.round(t1 / 60e3) + 30, 'A', 'rsi', 0.2, 0.1, 1]);
  assert.equal(RR.rrJudge({}, t1 + 3600e3, s, x => said.push(x)), 'shadow'); assert.equal(s.live, 0); assert.match(said.at(-1), /되돌림/);
  const v = RR.rrIn(RR.rrView({}, t1 + 3600e3, s)); assert.equal(v.on, 0); assert.match(RR.rrLine(v), /그림자 0\/30/);
  assert.match(RR.rrLine({ ...v, md: 'off' }), /끔/);
});

test('⑤ 📐 카드 · ⚙ 네 곳 · 옮기기 · 💾 백업 · SW', () => {
  const v = TL.tkIn({ md: 'live', today: { n: 0, pnl: 0, buy: 0 }, t: [], rr: { md: 'auto', on: 1, n: 30, m: 0.1, t: 2, ln: 3, lm: 0.05, w: 2, s: 1 } });
  assert.ok(v.rr); assert.match(TL.tkHtml(v), /목표 1\.5배 .*실전/); assert.ok(TL.tkSlim(v).rr);
  assert.equal(S.DEFAULT_SETTINGS.tkRR, 'auto'); assert.equal(S.DEFAULT_SETTINGS.rrV1, 1);
  const [g, label, hint] = UI.FIELDS.tkRR; assert.equal(g, 'proof'); assert.ok([...label].length <= 24 && [...hint].length <= 40);
  assert.match(read('app/index.html'), /<select name="tkRR"><option value="auto">/);
  const main = read('app/js/main.js'); assert.match(main, /f\.elements\.tkRR\.value = \[/); assert.match(main, /c\.tkRR = \[/);
  assert.deepEqual(S.rrFixS({ tkRR: 'zz' }), { tkRR: 'auto', rrV1: 1 }); assert.deepEqual(S.rrFixS({ tkRR: 'off' }), { tkRR: 'off', rrV1: 1 });
  const ls = new Map(), Ls = { getItem: k => ls.get(k) ?? null, setItem: (k, x) => ls.set(k, x) }; ls.set('pt.settings', JSON.stringify({ mode: 'live' }));
  assert.equal(S.rrMigrate(Ls), true); assert.equal(JSON.parse(ls.get('pt.settings')).tkRR, 'auto'); assert.equal(S.rrMigrate(Ls), false);
  assert.ok(BK.LEVER_KEYS.includes('tkRrSt')); assert.match(read('app/js/backup.js'), /rrFixS\(o\)/);
  assert.ok(read('app/sw.js').includes("'js/tkrr.js'"));
  assert.match(read('app/js/proofboard.js'), /id: 'tkRR'/);
  assert.doesNotMatch(read('app/js/tkrr.js'), /claude|opus|sonnet|haiku|fable/i);
});

test('⑥ 🔥↘ 첫 눌림 손실은 예전 🔥 급등 사냥 관문·3일 쉼에 안 섞임 (p2 재현) · 오늘 연속 손절·코인 15분은 같이', () => {
  const now = Date.now();
  const dip = (i, pct) => ({ via: 'hunt', market: 'KRW-C' + i, pct, at: new Date(now - (10 - i) * 600e3).toISOString(), mode: 'paper', thesis: `${D.DIP_TAG} 첫 눌림 반등 (하준)`, hu: { dip: 1 }, pid: 'p' + i });
  const T = [dip(1, -0.6), dip(2, -0.5), dip(3, 0.3), dip(4, -0.7), dip(5, -0.4), dip(6, 0.2)];
  assert.equal(H.huntGate(T, [], 'paper', H.HU, now), '');
  assert.equal(H.huntRest(T, null, now, 'paper')?.kind === '3d', false);
  assert.ok(D.dipRest(T, now, 'paper'), '눌림은 자기 3일 쉼');
  const surge = T.map(t => ({ ...t, thesis: '🔥 급등', hu: {} }));
  assert.match(H.huntGate(surge, [], 'paper', H.HU, now), /급등 실전/, '예전 급등 거래는 그대로 막음');
  assert.equal(H.huntRest(surge, null, now, 'paper')?.kind, '3d');
  const pid = T.map(t => ({ ...t, thesis: '', hu: {} }));
  assert.equal(H.huntGate(pid, [], 'paper', H.HU, now, T.map(t => t.pid)), '', '보유 id 로도 알아봄');
  assert.equal(H.huntRest([dip(9, -0.5)], 'KRW-C9', now, 'paper')?.kind, 'cool', '코인 15분은 같이');
});

test('⑦ 📐 나머지 반 더 사기는 오늘 매수 횟수를 안 셈 (회의 선발대 채우기와 같음)', async () => {
  const pos = { id: 'p1', market: 'KRW-A', name: '에이', via: 'tk:vwap', mode: 'live', entry: 1000, qty: 10, cost: 10000, stop: 990, target: 1010, openedAt: Date.now() - 60e3, tk: { id: 'vwap', v: 'B', k: 20000, e0: 1000 } };
  const calls = [];
  const eng = { codeIn: null, buyN: 0, closing: new Set(), st: { positions: [pos], day: { trades: 3 }, kill: false }, prices: { 'KRW-A': 1003 }, cfg: { mode: 'live' },
    ph: () => ({ phase: 'trade' }), block: (ph, m, skip, same) => { calls.push(same); return ''; }, autoWhy: () => '',
    broker: { cashKRW: async () => 1e6, buy: async (st, m, krw, px) => ({ qty: krw / px, avg: px, cost: krw }) }, save() {}, ui: { say() {}, deskSig() {} }, log() {}, tradeBack() { throw new Error('안 불려야 함'); } };
  const r = await TR.tkAddOne(eng, pos);
  assert.ok(r, '더 삼'); assert.equal(eng.st.day.trades, 3, '하루 횟수 그대로'); assert.deepEqual(calls, [true], '같은 매수로 봄');
});

test('화면: 🔍 산 것 ✅ 초록 위 초록 아님 · 📐 표 좁은 폰 · 기다림 이유에 다른 코인 말 안 붙임 (p3)', () => {
  const cn = read('app/js/cncard.js'), css = read('app/style.css');
  assert.match(cn, /' cn-buy'/); assert.doesNotMatch(cn, /buy \? ' ok'/);
  assert.match(css, /\.cncard \.cn-why\.cn-buy\{[^}]*background:none/);
  assert.match(css, /\.tk-wrap\{overflow-x:auto/); assert.match(css, /@media \(max-width:420px\)\{table\.tk \.tk-lo\{display:none\}\}/);
  const h = TL.tkHtml(TL.tkIn({ md: 'live', today: { n: 0, pnl: 0, buy: 0 }, t: [] }));
  assert.match(h, /<div class="tk-wrap"><table class="tk">/); assert.match(h, /<th class="tk-lo">체결률<\/th>/); assert.match(h, /<th>비용 뺀 평균<\/th>/);
  assert.equal(W.wnPick(['🤝 솔라나: 유진 몫은 따로 · 회의 몫으로 삽니다'], { name: '비트코인', market: 'KRW-BTC' }), '');
  assert.equal(W.wnPick(['🤝 솔라나: 따로', '➕ 비트코인: 한 코인 한도'], { name: '비트코인', market: 'KRW-BTC' }), '한 코인 한도');
  assert.equal(W.wnPick(['매수 제안을 막았습니다: 오늘 매수 한도(5회)'], { name: '에이', market: 'KRW-A' }), '오늘 매수 한도', '코인 이름 없는 공통 말은 씀');
});

test('README · 모델 이름 없음', () => {
  const rd = read('app/README.md'), j = rd.indexOf('\n## ');
  assert.match(rd.slice(j, j + 120), /^\n## v228\.\S+ 🔧 점검 결과 고치기 \(매수 금액 한도/, '첫 ## 자리');
  for (const f of ['codebuy.js', 'risk.js', 'tkrr.js', 'hunt.js', 'amwait.js']) assert.doesNotMatch(read(`app/js/${f}`).split('\n').filter(l => /점검/.test(l)).join('\n'), /claude|opus|sonnet|haiku|fable/i, f);
});

test('검토: 📐 나눠 사기(반 먼저)는 나머지 반까지 합쳐 한도 · 넓힌 손절로 한 번 손실 · 크기를 키우지 않음', async () => {
  // 한 코인 한도 20만 · 손절 0.5% → 한 번 손실 1만/0.68% ≈ 147만 → 한 코인 한도가 묶음. 반 먼저 sizeK 0.75 (×1.5 겹침 × 0.5)
  const { e, buys } = engine();
  const r = await e.codeBuy({ m: 'KRW-A', px: 1000, stopPct: 0.5, targetPct: 1, via: 'tk:vwap', scalp: false, sizeK: 0.75, upK: 1.5, splitX: 2 });
  assert.ok(r.pos, JSON.stringify(r)); assert.ok(buys[0].krw * 2 <= 200000, `반 ${buys[0].krw} × 2 ≤ 한 코인 한도`);
  // 같은 조건 splitX 없으면 (한 번에) 15만 그대로 (한도 안 · 안 키움)
  const b = engine(); const r2 = await b.e.codeBuy({ m: 'KRW-A', px: 1000, stopPct: 0.5, targetPct: 1, via: 'tk:vwap', scalp: false, sizeK: 0.75, upK: 1.5 });
  assert.ok(r2.pos); assert.equal(b.buys[0].krw, 150000);
  // 넓힌 손절 1.5% (크기 계산엔 0.5%) · sizeK 1.5 → 한 번 손실 1만 ÷ 1.68% ≈ 595,238 > 한 코인 20만 → 20만 · 손실 ≤ 1만
  const c = engine({ cfg: { maxPositionPct: 100 } }); const r3 = await c.e.codeBuy({ m: 'KRW-A', px: 1000, stopPct: 0.5, targetPct: 1, via: 'tk:vwap', scalp: false, sizeK: 1.5, slAct: 1.5 });
  assert.ok(r3.pos); assert.ok(c.buys[0].krw * (1.5 + 0.18) / 100 <= 10000 + 1, `${c.buys[0].krw}`);
  // 한도 안이면 금액 그대로 (키우지 않음) · 최소 주문 아래로 줄면 깨끗이 안 삼
  const d = engine(); const r4 = await d.e.codeBuy({ m: 'KRW-A', px: 1000, stopPct: 0.8, targetPct: 1.6, via: 'tk:vwap', scalp: false, sizeK: 0.2 });
  const sp = RK.sizePlan({ price: 1000, plan: { stop_price: 992, target_price: 1016, size_pct: 100 }, atrPct: 0.4, cfg: d.e.cfg, equity: 1e6, cash: 1e6, guardMult: 1, dayLossLeftKRW: 20000, scalp: false });
  assert.ok(r4.pos); assert.equal(d.buys[0].krw, Math.floor(sp.krw * 0.2));
  const f = engine({ realized: -19990 }); const r5 = await f.e.codeBuy({ m: 'KRW-A', px: 1000, stopPct: 0.8, targetPct: 1.6, via: 'tk:vwap', scalp: false, sizeK: 1.4 });
  assert.ok(r5.no && !f.buys.length, JSON.stringify(r5));
});

test('검토: 📐 나머지 반도 한 코인 남은 자리 안 (lotRoom)', async () => {
  const pos = { id: 'p1', market: 'KRW-A', name: '에이', via: 'tk:vwap', mode: 'live', entry: 1000, qty: 10, cost: 10000, stop: 990, target: 1010, openedAt: Date.now() - 60e3, tk: { id: 'vwap', v: 'B', k: 40000, e0: 1000 } };
  const got = [];
  const eng = { codeIn: null, buyN: 0, closing: new Set(), st: { positions: [pos], day: { trades: 0 }, kill: false }, prices: { 'KRW-A': 1003 }, cfg: { mode: 'live' },
    ph: () => ({ phase: 'trade' }), block: () => '', autoWhy: () => '', lotRoom: () => 12000,
    broker: { cashKRW: async () => 1e6, buy: async (st, m, krw, px) => { got.push(krw); return { qty: krw / px, avg: px, cost: krw }; } }, save() {}, ui: { say() {}, deskSig() {} }, log() {} };
  await TR.tkAddOne(eng, pos); assert.deepEqual(got, [12000]);
  const p2 = { ...pos, id: 'p2', tk: { ...pos.tk } }; eng.st.positions = [p2]; eng.lotRoom = () => 3000; got.length = 0;
  assert.equal(await TR.tkAddOne(eng, p2), null); assert.equal(got.length, 0); assert.equal(p2.tk.adNo, 1);
});

test('검토: 2분 묶음은 첫 줄부터 (사슬로 안 늘어남) · 공통 보호 말은 기다림 이유로 씀', () => {
  const now = Date.parse('2026-12-20T03:00:00Z');
  const T = sec => ({ at: new Date(now - 3600e3 + sec * 1e3).toISOString(), market: 'KRW-X', name: '엑스', pnl: -500, pct: -0.9, stopPct0: 0.8, mode: 'live' });
  assert.equal(RK.lossEvents([T(0), T(90), T(180)]).length, 2, '0·90초 = 한 번 · 180초는 따로');
  assert.equal(W.wnPick(['🛡 보호: 90분 안에 손실 2번이라 30분 쉽니다'], { name: '비트코인', market: 'KRW-BTC' }), '🛡 보호: 90분 안에 손실 2번이라 30분 쉽니다');
  assert.equal(W.wnPick(['솔라나: 승우 수정'], { name: '비트코인', market: 'KRW-BTC' }), '');
});
