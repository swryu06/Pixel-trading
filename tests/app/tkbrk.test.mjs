// 📐 v228.117 돌파는 되돌림 확인 후 · 실제 밀림 · 목표 상한 (18:32 센트리퓨즈 사고: 거래량 급증 돌파 신호 봉 꼭대기에서 사고 한 번도 못 오름 · 손절선보다 0.24% 아래 체결 → −1.52R)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const TL = await import('../../app/js/techlanes.js');
const TR = await import('../../app/js/techrun.js');
const TB = await import('../../app/js/tkbrk.js');
const HR = await import('../../app/js/labhr.js');
const B = await import('../../app/js/backup.js');
const { deskCols, prepTf } = await import('../../app/js/desktech.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const { TK, FAM, TECH, tkBar, tkPrep } = TL;
const T0 = Date.parse('2026-12-20T00:00:00Z');

function rng(seed) { let x = seed; return () => ((x = (x * 16807) % 2147483647) / 2147483647); }
const flat = (n, px = 1000, seed = 5) => { const r = rng(seed); return Array.from({ length: n }, () => { const c = px * (1 + (r() - 0.5) * 0.001); return { o: px, h: Math.max(px, c) * 1.0003, l: Math.min(px, c) * 0.9997, c, v: 1e6 }; }); };
const raw = bars => bars.map((b, i) => ({ t: T0 + i * 60e3, open: b.o, high: b.h, low: b.l, close: b.c, value: b.v ?? 1e6 }));
const colsOf = bars => deskCols(raw(bars), 1);
const P = bars => { const S1 = colsOf(bars); return tkPrep(S1, prepTf(S1, { vw: true })); };
// 거래량 급증 돌파 신호 봉 (마지막) · 돌파선
const sigBars = () => { const b = flat(90); b.push({ o: 1000, h: 1004, l: 1000, c: 1003, v: 2e7 }); return b; };
const lineOf = b => { const x = P(b), r = tkBar('vol', x, x.S.n - 1); assert.ok(r && r.line > 0, 'vol 신호 · 돌파선'); return r.line; };

function fakeEng(o = {}) {
  const calls = [];
  const eng = {
    cfg: { mode: 'dry', techLanes: 'live', feePct: 0.04, slippagePct: 0.05, capitalKRW: 1e6, riskPerTradePct: 1, maxPositionPct: 30, ...(o.cfg || {}) }, st: { positions: [], day: { trades: 0 } }, prices: {}, names: {},
    api: { candles: async () => [], orderbook: async () => [], ticks: async () => [] },
    ph: () => ({ phase: 'trade' }), ui: { say: (w, t) => calls.push(['say', w, t]), deskSig: () => {} }, broker: { live: false }, log: t => calls.push(['log', t]),
    codeBuy: async (a, now, onBuy) => { calls.push(['buy', a]); onBuy?.(); return { pos: { id: 'n' } }; },
  };
  return { eng, calls };
}
const obOk = (o = {}) => ({ 'KRW-A': { bid: 1000, ask: 1000.5, sp: 0.05, at: T0, depth: 1e8, bd: 1e8, ...o } });

test('① 돌파 신호 봉에선 안 삼 → 되돌림 대기 · 다음 봉이 돌파선까지 내려와 선 위 양봉 마감 → 그때 삼 (예전 방식은 그림자 비교만)', () => {
  mem.clear(); TR.tkReset();
  const { eng } = fakeEng(), g = TR.tkLoad(), R = TR.tkRt(), cost = { fee: 0.04, slip: 0.05 }, m = 'KRW-A';
  R.seeded.add(m);
  const b = sigBars(), L = lineOf(b), n = b.length;
  TR.tkOnBars(eng, g, R, m, raw(b), T0 + n * 60e3 + 5e3, cost);
  assert.ok(R.pend.some(p => p.id === 'vol' && Math.abs(p.line - L) < 1e-9), '되돌림 대기 걸림');
  assert.ok(!R.sig.some(s => s.id === 'vol'), '신호 봉에서 매수 신호 없음');
  assert.ok(R.sims.some(q => q.id === 'vol' && q.o === 1), '예전(신호 때 삼) 그림자 비교 줄 대기');
  assert.ok(!R.sims.some(q => q.id === 'vol' && !q.o), '새 방식 줄은 되돌림 뒤에만');
  // 되돌림 봉: 저가가 선 +0.1% · 마감 선 위 양봉
  b.push({ o: L * 1.003, h: L * 1.004, l: L * 1.001, c: L * 1.0035, v: 2e6 });
  TR.tkOnBars(eng, g, R, m, raw(b), T0 + (n + 1) * 60e3 + 5e3, cost);
  assert.ok(!R.pend.some(p => p.id === 'vol'), '대기 풀림');
  const s = R.sig.find(x => x.id === 'vol'); assert.ok(s && s.rt && Math.abs(s.rt.line - L) < 1e-9 && Math.abs(s.rt.lo - L * 1.001) < 1e-9, JSON.stringify(s));
  assert.match(s.why, /되돌림 확인/);
  assert.ok(g.rt.some(e => e[0] === 'vol' && e[1] === 'buy'), '성공 기록');
  // 예전 방식 그림자 줄은 g.old (성적 g.rows 와 따로)
  for (const q of R.sims.filter(q => q.o)) assert.equal(q.id === 'vol' || q.id === 'box' || q.id === 'hh' || TB.isBrk(q.id), true);
});

test('① 되돌림 판정: 달아남 → 놓침 · 선 × 0.997 아래 마감 → 실패 · 3봉 지남 → 놓침 · 아직이면 대기', () => {
  const b0 = sigBars(), L = lineOf(b0), i0 = b0.length - 1;
  const scan = extra => { const S = colsOf([...b0, ...extra]); return TB.tkRtScan(S, i0, L); };
  assert.equal(scan([]).k, '', '봉 없음 → 대기');
  assert.equal(scan([{ o: L * 1.004, h: L * 1.009, l: L * 1.004, c: L * 1.008 }]).k, 'run', '안 내려오고 +0.6%↑ → 놓침');
  assert.equal(scan([{ o: L * 1.002, h: L * 1.002, l: L * 0.99, c: L * 0.995 }]).k, 'fail', '선 × 0.997 아래 마감 → 실패');
  const hover = { o: L * 1.0035, h: L * 1.004, l: L * 1.0025, c: L * 1.003 };
  assert.equal(scan([hover, hover]).k, '', '2봉은 아직 대기');
  assert.equal(scan([hover, hover, hover]).k, 'exp', '3봉 지남 → 놓침');
  // 선까지 왔어도 음봉이면 안 삼 · 다음 봉 양봉이면 삼
  const touchRed = { o: L * 1.003, h: L * 1.003, l: L * 1.0005, c: L * 1.001 };
  assert.equal(scan([touchRed]).k, '');
  const r = scan([touchRed, { o: L * 1.0008, h: L * 1.003, l: L * 1.0004, c: L * 1.002 }]); assert.equal(r.k, 'buy'); assert.equal(r.j, i0 + 2);
  // 1호가 안도 닿음으로 봄
  assert.equal(TB.tkRtScan(colsOf([...b0, { o: L * 1.004, h: L * 1.005, l: L * 1.002, c: L * 1.0045 }]), i0, L, L * 0.003).k, 'buy');
  // 이름 · 놓침/실패 셈
  assert.deepEqual(TB.tkRtCount([['vol', 'buy', 1], ['vol', 'run', 2], ['vol', 'exp', 3], ['vol', 'fail', 4], ['box', 'buy', 5]], 'vol'), { ok: 1, miss: 2, fail: 1 });
});

test('① 되돌림 자리 손절: 되돌림 저가 − 1호가 · 돌파선 − 평소 손절 중 좁은 쪽 (0.3%↑ · 호가 3칸↑) · 목표 상한', () => {
  const plan = { tg: 1.3, sl: 0.6, mm: 35 };
  // 저가 − 1호가가 더 좁음
  let p = TB.tkRtPlan(plan, { line: 2e6, lo: 2005000 }, 2008000); assert.equal(p.sl, 0.3, '0.3% 바닥');
  p = TB.tkRtPlan(plan, { line: 2e6, lo: 2001000 }, 2008000); assert.equal(p.sl, Math.ceil((2008000 - 2000000) / 2008000 * 1e4 - 1e-9) / 100, '저가 − 1호가 (1,000원)');
  // 저가가 선 한참 아래 → 선 − 0.6% 쪽
  p = TB.tkRtPlan(plan, { line: 1000, lo: 990 }, 1002); assert.equal(p.sl, Math.ceil((1002 - 994) / 1002 * 1e4 - 1e-9) / 100);
  assert.ok(p.tg >= 2 * p.sl - 1e-9 && p.tg <= TB.tkTgHi(p.sl) + 1e-9, JSON.stringify(p));
  // 호가 3칸↑ (한 칸 0.2%)
  p = TB.tkRtPlan(plan, { line: 1000, lo: 1003.9 }, 1004, 2); assert.ok(p.sl >= 0.6 - 1e-9, JSON.stringify(p));
});

test('① 실전: 돌파 신호가 되돌림 없이 오면 안 삼 · 되돌림 신호면 그 손절로 삼 · 돌파 아닌 묶음은 예전 그대로', async () => {
  mem.clear(); TR.tkReset();
  const { eng, calls } = fakeEng(), g = TR.tkLoad(), Rt = { U: ['KRW-A'], ob: obOk(), famAt: {}, coinAt: {}, B: {} };
  const r = await TR.tkTry(eng, g, Rt, { id: 'vol', m: 'KRW-A', at: T0, e: 1000, c: 1000, why: 'x' }, T0 + 1000);
  assert.match(r.no, /되돌림/); assert.ok(!calls.some(c => c[0] === 'buy'));
  const r2 = await TR.tkTry(eng, g, Rt, { id: 'vol', m: 'KRW-A', at: T0, e: 1000, c: 1000, why: 'x → 돌파선 되돌림 확인', rt: { line: 998, lo: 998.5 } }, T0 + 1000);
  assert.ok(r2.pos); const a = calls.find(c => c[0] === 'buy')[1];
  assert.ok(a.stopPct >= 0.3 && a.stopPct < FAM.brk.sl, String(a.stopPct)); assert.ok(a.targetPct >= Math.max(a.stopPct, 0.43) - 1e-9 && a.targetPct <= 1 + 1e-9, String(a.targetPct)); // 🎯 v228.121 ① 목표 가깝게 (손절 × 1 · 비용 + 0.25% 바닥)
  assert.equal(a.extra({ cost: 10000, avg: 1000 }).tk.rt, 1);
  // 되돌림 묶음 아님 (rsi): 신호 그대로 · 예전 크기
  const { eng: e2, calls: c2 } = fakeEng();
  const r3 = await TR.tkTry(e2, TR.tkLoad(), { ...Rt, famAt: {} }, { id: 'rsi', m: 'KRW-A', at: T0, e: 1000, c: 1000, why: 'y' }, T0 + 1000);
  assert.ok(r3.pos); const b = c2.find(c => c[0] === 'buy')[1]; assert.equal(b.sizeK, 0.0625); assert.equal(b.stopPct, FAM.dip.sl); assert.equal(b.targetPct, 0.5); // 🎯 v228.121 ① 되돌림 목표 +0.5%
  // 돌파 아닌 기술은 신호 봉에서 바로 (대기 안 걸림)
  const g2 = TR.tkLoad(), R = TR.tkRt(); R.seeded.add('KRW-A');
  const bb = flat(90); bb.push({ o: 1000, h: 1000, l: 990, c: 991, v: 1e6 }); bb.push({ o: 991, h: 1000, l: 991, c: 999.5, v: 1e6 });
  TR.tkOnBars(e2, g2, R, 'KRW-A', raw(bb), T0 + bb.length * 60e3 + 5e3, { fee: 0.04, slip: 0.05 });
  assert.ok(R.cfp.some(s => s.id === 'bb'), '볼린저 하단 반등은 되돌림 대기 없이 ⑤ 확인 봉 대기 (🎯 v228.121)'); assert.ok(!R.pend.some(p => p.id === 'bb'));
});

test('② 실제 밀림 EWMA (코인·전체) · 크기 줄여 손절까지 잃는 돈 그대로 · 손절은 안 넓힘', async () => {
  const d = { all: { e: 0, n: 0 }, by: {}, last: 0 };
  assert.equal(TB.slipOf(d, 'KRW-A'), 0, '모르면 0 (왕복 비용에 이미 ⚙ 미끄러짐)');
  const tr = [
    { mode: 'live', market: 'KRW-A', overStop: 0.24, at: new Date(T0).toISOString() },
    { mode: 'live', market: 'KRW-A', overStop: 0.3, at: new Date(T0 + 60e3).toISOString() },
    { mode: 'dry', market: 'KRW-A', overStop: 5, at: new Date(T0 + 120e3).toISOString() },
    { mode: 'live', market: 'KRW-B', overStop: 0.1, at: new Date(T0 + 180e3).toISOString() },
    { mode: 'live', market: 'KRW-B', at: new Date(T0 + 240e3).toISOString() },
  ];
  assert.equal(TB.slipScan(d, tr), 3, '실전 손절 체결만');
  assert.equal(TB.slipScan(d, tr), 0, '같은 거래 두 번 안 셈');
  assert.equal(d.by['KRW-A'].n, 2); assert.ok(Math.abs(d.by['KRW-A'].e - (0.24 + 0.3 * (0.3 - 0.24))) < 1e-3, JSON.stringify(d));
  assert.equal(d.all.n, 3); assert.ok(TB.slipOf(d, 'KRW-A') > 0.24);
  assert.equal(TB.slipOf(d, 'KRW-B'), TB.slipOf({ ...d, all: { e: 0, n: 0 } }, 'KRW-B') * 0 + Math.round((0.1 + d.all.e) / 2 * 1e3) / 1e3, '코인 1건 → 코인·전체 반반');
  // 크기: (손절 + 밀림 + 왕복) × 크기 = 계획 손실
  const sl = 0.6, xs = 0.24, rt = 0.18, base = 100000, k = TB.slipK(sl, xs, rt);
  assert.ok(k < 1); assert.ok(Math.abs(base * k * (sl + xs + rt) - base * (sl + rt)) < 1e-6, '손실(원) 그대로');
  assert.equal(TB.slipK(sl, 0, rt), 1);
  // tkTry: 크기만 줄이고 손절 % 는 그대로
  mem.clear(); TR.tkReset(); const S0 = TB.slipLoad(); TB.slipAdd(S0, 'KRW-A', 0.2, T0); TB.slipAdd(S0, 'KRW-A', 0.2, T0); TB.slipSave(S0);
  const { eng, calls } = fakeEng();
  const r = await TR.tkTry(eng, TR.tkLoad(), { U: ['KRW-A'], ob: obOk(), famAt: {}, coinAt: {}, B: {} }, { id: 'rsi', m: 'KRW-A', at: T0, e: 1000, c: 1000, why: 'y' }, T0 + 1000);
  assert.ok(r.pos); const a = calls.find(c => c[0] === 'buy')[1];
  assert.equal(a.stopPct, FAM.dip.sl, '손절 안 넓힘');
  assert.ok(Math.abs(a.sizeK - 0.0625 * (0.5 + 0.18) / (0.5 + 0.2 + 0.18)) < 1e-6, String(a.sizeK));
  assert.equal(a.extra({ cost: 10000, avg: 1000 }).tk.xs, 0.2); assert.match(a.thesis, /예상 밀림 0\.2%:/, '🧯 하람 시간표 이유에 보임');
  assert.ok(calls.some(c => c[0] === 'say' && /예상 밀림 0\.2%/.test(c[2])));
});

test('② 얇은 호가는 기술 길에서 뺌 (thin) · 기술마다 오늘 셈 · 📐 카드', async () => {
  mem.clear(); TR.tkReset();
  assert.match(TB.thinNo(1e5, 1e4, 0), /^thin: 매수 1~3호가/, '30만 원 바닥');
  assert.match(TB.thinNo(4e5, 1e5, 0), /^thin/, '주문 × 5');
  assert.equal(TB.thinNo(6e5, 1e5, 0), '');
  assert.match(TB.thinNo(1e9, 1e4, 0.3), /예상 밀림/);
  assert.equal(TB.thinNo(undefined, 1e4, 0), '', '깊이 모르면 거르지 않음');
  const { eng, calls } = fakeEng(), g = TR.tkLoad();
  const r = await TR.tkTry(eng, g, { U: ['KRW-A'], ob: obOk({ bd: 2e5 }), famAt: {}, coinAt: {}, B: {} }, { id: 'rsi', m: 'KRW-A', at: T0, e: 1000, c: 1000, why: 'y' }, T0 + 1000);
  assert.equal(r.no, 'thin'); assert.ok(!calls.some(c => c[0] === 'buy'));
  assert.equal(eng.st.day.tkThin, 1); assert.equal(eng.st.day.tkThinBy.rsi, 1);
  const v = TL.tkIn(JSON.parse(JSON.stringify(TL.tkSlim(TL.tkIn(TR.tkView(eng, T0 + 2000))))));
  assert.equal(v.b.th.n, 1); assert.equal(v.b.th.by.rsi, 1);
  assert.match(TL.tkHtml(v), /얇은 호가[^<]*<b>1건/);
});

test('③ 목표 상한 [손절×2, min(손절×2.5, 1.5%)] · 호가 3칸↑ · 자동 맞춤도 상한 안 (돌파가 +2.6% 까지 올라갔던 것)', () => {
  assert.equal(TB.tkTgCap(2.6, 0.6), 1.5); assert.equal(TB.tkTgCap(1.0, 0.6), 1.2); assert.equal(TB.tkTgCap(1.3, 0.6), 1.3);
  assert.equal(TB.tkTgCap(2.6, 0.8), 1.6, '손절 × 2 가 1.5% 보다 크면 손절 × 2');
  assert.equal(TB.tkTgCap(1.0, 0.3), 0.75);
  assert.equal(TB.tkTgCap(1.0, 0.5, 1000, 6), 1.8, '호가 3칸 (한 칸 0.6%)'); // 🎯 v228.118 빗썸 표: 100원은 1원 칸(1%) → 1000원·칸 6원으로
  for (const F of Object.values(FAM)) assert.equal(TB.tkTgCap(F.tg, F.sl), F.tg, `${F.ko} 기본값은 그대로`);
  // 자동 맞춤: 큰 MFE 로 목표를 끌어도 상한 안
  const rows = Array.from({ length: 60 }, (_, i) => ({ i: 'vol', v: 'B', s: 1, f: 1, a: T0 + i * 60e3, m: 'A', d: 0.1, x: i % 3 ? 3 : 1, n: i % 4 ? -0.1 : -0.4, e: 0.2 }));
  for (const id of ['vol', 'box', 'rsi', 'ema']) { const t = TL.tkTune(rows.map(r => ({ ...r, i: id })), id); assert.ok(t.tg <= TB.tkTgHi(t.sl) + 1e-9 && t.tg >= 2 * t.sl - 1e-9, `${id} ${JSON.stringify(t)}`); assert.ok(t.tg <= 1.5 || t.tg <= 2 * t.sl + 1e-9); }
  // 실전 계획도 상한 (맞춤 캐시를 +2.6% 로 바꿔도)
  mem.clear(); TR.tkReset(); const g = TR.tkLoad(); g.tune = { vol: { at: T0, plan: { tg: 2.6, sl: 0.6, mm: 35 } } };
  const p = TR.tkPlanOf(g, { id: 'vol', m: 'KRW-A', e: 1000 }, { bid: 1000 }, { fee: 0.04, slip: 0.05 }, T0 + 1000);
  assert.equal(p.tg, 0.7, '🎯 v228.121 ① 돌파 목표 +0.7%'); assert.equal(p.mm, 35, '시간은 그대로');
});

test('📐 카드: 돌파 되돌림 대기·성공·놓침·실패 · 예전 vs 새 비교 · 밀림 · 서버 → 폰 · 하람 예상 밀림 · 💾 · SW · README', () => {
  mem.clear(); TR.tkReset();
  const g = TR.tkLoad();
  g.rt.push(['vol', 'buy', T0 / 60e3], ['vol', 'run', T0 / 60e3], ['vol', 'fail', T0 / 60e3]);
  g.old.push({ i: 'vol', v: 'B', s: 1, f: 1, d: -0.9, a: T0, m: 'A' }); g.rows.push({ i: 'vol', v: 'B', s: 1, q: 1, f: 1, d: 0.4, a: T0, m: 'A', h: 9 });
  const d = TB.slipLoad(); TB.slipAdd(d, 'KRW-CTF', 0.24, T0); TB.slipAdd(d, 'KRW-CTF', 0.24, T0); TB.slipSave(d);
  const eng = { cfg: { mode: 'dry' }, st: { day: {} }, __tk: { pend: [{ id: 'vol', m: 'KRW-A' }] } };
  const v = TL.tkIn(JSON.parse(JSON.stringify(TL.tkSlim(TL.tkIn(TR.tkView(eng, T0 + 3600e3))))));
  assert.deepEqual(v.b.rt.vol, [1, 1, 1, 1]); assert.equal(v.b.cm.vol[0], 1); assert.equal(v.b.cm.vol[3], 1);
  assert.deepEqual(v.b.sl[0], ['CTF', 0.24, 2]);
  const h = TL.tkHtml(v);
  assert.match(h, /거래량 급증 돌파: 되돌림 대기 1 · 성공 1 · 놓침 1 · 실패 1 · 예전\(신호 때\) 1번 합 −0\.9%p vs 새\(되돌림\) 1번 합 \+0\.4%p/);
  assert.match(h, /CTF 0\.24%/); assert.match(h, /목표 상한/);
  assert.ok(JSON.stringify(TL.tkSlim(TL.tkIn(TR.tkView(eng, T0 + 3600e3)))).length < 3000);
  // 줄 묶음: q(되돌림) 칸 저장 · 예전 줄은 따로 저장 · 성적 줄엔 안 섞임
  assert.equal(TL.rowUnpack(TL.rowPack({ i: 'vol', v: 'B', s: 1, q: 1, f: 1, a: T0, m: 'A', d: 0.4 })).q, 1);
  TR.tkSave(g); TR.tkReset(); const g2 = TR.tkLoad(); assert.equal(g2.old.length, 1); assert.equal(g2.rt.length, 3); assert.ok(!g2.rows.some(r => r.d === -0.9));
  // 하람: 기술 길 이유(thesis) 앞쪽에 예상 밀림 → 시간표 '이유' 80자 안 (labhr.js 는 안 바꿈)
  const t = { via: 'tk:vol', market: 'KRW-CTF', name: '센트리퓨즈', entry: 83, exit: 82, opened: new Date(T0).toISOString(), at: new Date(T0 + 600e3).toISOString(), stopPct0: 0.6, targetPct0: 1.5, why: 'stop', overStop: 0.24, pct: -0.91, pnl: -114, mode: 'live', thesis: `${TK.lane} · 거래량 급증 돌파 · 예상 밀림 0.24%: 거래 ×3.07 · 20봉 고점 위로 → 돌파선 되돌림 확인` };
  assert.ok(HR.hrTimeline(t).some(l => /이유: .*예상 밀림 0\.24%/.test(l)));
  for (const k of ['tkSlip', 'techLaneOld']) assert.ok(B.LEVER_KEYS.includes(k), k);
  assert.match(read('app/sw.js'), /js\/tkbrk\.js/);
  assert.match(read('app/README.md'), /## v228\.\d+ 📐 돌파는 되돌림 확인 후 · 실제 밀림 · 목표 상한/);
  for (const f of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js']) assert.ok(!/tkbrk/.test(read(f)), f);
  assert.ok(TECH.filter(T => T.fam === 'brk').every(T => TB.isBrk(T.id)) && TB.BRK_IDS.length === 5);
});

test('검토: 전체 밀림 평균만 높아도 자기 기록 없는 코인은 thin 아님 · 호가 합 0(모름)은 안 거름 · 목표 반올림이 손절 × 2 밑으로 안 감 · 되돌림 뒤 무너진 값은 안 삼', async () => {
  mem.clear(); TR.tkReset();
  const S0 = TB.slipLoad(); for (let i = 0; i < 5; i++) TB.slipAdd(S0, 'KRW-Z', 0.5, T0 + i); TB.slipSave(S0);
  assert.ok(TB.slipOf(TB.slipLoad(), 'KRW-A') > TB.TB.slipMax, '전체 기본값은 0.25% 넘음');
  const { eng, calls } = fakeEng();
  const r = await TR.tkTry(eng, TR.tkLoad(), { U: ['KRW-A'], ob: obOk(), famAt: {}, coinAt: {}, B: {} }, { id: 'rsi', m: 'KRW-A', at: T0, e: 1000, c: 1000, why: 'y' }, T0 + 1000);
  assert.ok(r.pos, JSON.stringify(r)); const a = calls.find(c => c[0] === 'buy')[1]; assert.ok(a.sizeK < 0.0625, '크기는 전체 기본값으로 줄임');
  const { eng: e2 } = fakeEng();
  const rz = await TR.tkTry(e2, TR.tkLoad(), { U: ['KRW-Z'], ob: { 'KRW-Z': obOk()['KRW-A'] }, famAt: {}, coinAt: {}, B: {} }, { id: 'rsi', m: 'KRW-Z', at: T0, e: 1000, c: 1000, why: 'y' }, T0 + 1000);
  assert.equal(rz.no, 'thin', '자기 기록이 높은 코인은 thin');
  assert.equal(TB.thinNo(0, 1e4, 0), '', '호가 합 0 = 모름');
  for (let s = 0.3; s <= 1.2; s += 0.0013) { const t = TB.tkTgCap(9, s); assert.ok(t >= 2 * s - 1e-9, `${s} → ${t}`); }
  mem.clear(); TR.tkReset();
  const { eng: e3, calls: c3 } = fakeEng();
  const r3 = await TR.tkTry(e3, TR.tkLoad(), { U: ['KRW-A'], ob: obOk({ bid: 990 }), famAt: {}, coinAt: {}, B: {} }, { id: 'vol', m: 'KRW-A', at: T0, e: 1000, c: 1000, why: 'x', rt: { line: 998, lo: 998.5 } }, T0 + 1000);
  assert.match(r3.no, /돌파선/); assert.ok(!c3.some(c => c[0] === 'buy'));
});
