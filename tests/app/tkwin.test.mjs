// 🎯 유진 겹침 보너스 · 이긴 매매 키우기 (W)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const W = await import('../../app/js/tkwin.js');
const WR = await import('../../app/js/tkwinrun.js');
const TR = await import('../../app/js/techrun.js');
const TL = await import('../../app/js/techlanes.js');
const RK = await import('../../app/js/risk.js');
const B = await import('../../app/js/backup.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const { TW } = W;
const T0 = Date.parse('2026-12-20T00:00:00Z');

function fakeEng(o = {}) {
  const calls = [];
  const eng = {
    cfg: { mode: 'dry', techLanes: 'live', feePct: 0.04, slippagePct: 0.05, capitalKRW: 1e6, riskPerTradePct: 1, maxPositionPct: 30, ...(o.cfg || {}) }, st: { positions: [], day: { trades: 0 } }, prices: {}, names: {},
    api: { candles: async () => [], orderbook: async () => [], ticks: async () => [] },
    ph: () => ({ phase: 'trade' }), ui: { say: (w, t) => calls.push(['say', w, t]), deskSig: () => {} }, broker: { live: false }, log: t => calls.push(['log', t]),
    codeBuy: async (a, now, onBuy) => { calls.push(['buy', a]); onBuy?.(); const tk = a.extra({ cost: 10000, avg: 1000 }); const pos = { id: `p${calls.length}`, market: a.m, via: a.via, mode: 'dry', entry: 1000, qty: 10, openedAt: now, ...tk }; eng.st.positions.push(pos); return { pos }; },
  };
  return { eng, calls };
}
const obOk = (o = {}) => ({ 'KRW-A': { bid: 1000, ask: 1000.5, sp: 0.05, at: T0, depth: 1e8, bd: 1e8, ...o }, 'KRW-B': { bid: 1000, ask: 1000.5, sp: 0.05, at: T0, depth: 1e8, bd: 1e8, ...o } });
const reset = () => { mem.clear(); TR.tkReset(); WR.twReset(); };

test('겹침 찾기: 다른 묶음만 · 2분 안 · 같은 코인 · 쓴 신호는 안 셈', () => {
  const seen = [
    { id: 'rsi', fam: 'dip', m: 'KRW-A', at: T0 },
    { id: 'bb', fam: 'dip', m: 'KRW-A', at: T0 + 10e3 }, // 같은 묶음
    { id: 'ema', fam: 'trend', m: 'KRW-A', at: T0 + 100e3 }, // 다른 묶음 · 2분 안
    { id: 'wall', fam: 'book', m: 'KRW-A', at: T0 + 130e3 }, // 2분 넘음 (rsi 기준)
    { id: 'macd', fam: 'trend', m: 'KRW-B', at: T0 }, // 다른 코인
  ];
  assert.deepEqual(W.twComboOf(seen, { id: 'rsi', m: 'KRW-A', at: T0 }, 'dip'), ['ema']);
  assert.deepEqual(W.twComboOf(seen.filter(x => x.id !== 'ema'), { id: 'rsi', m: 'KRW-A', at: T0 }, 'dip'), [], '같은 묶음끼리는 겹침 아님');
  assert.deepEqual(W.twComboOf(seen, { id: 'wall', m: 'KRW-A', at: T0 + 130e3 }, 'book'), ['bb', 'ema'], '2분 밖 rsi 는 안 셈 · 묶음마다 하나');
  assert.deepEqual(W.twComboOf(seen.map(x => ({ ...x, used: 1 })), { id: 'rsi', m: 'KRW-A', at: T0 }, 'dip'), []);
  // 크기 배수: 겹침 + 실전일 때만 ×1.5 · 다른 키움과 합쳐 ×1.5 까지
  assert.equal(W.twCbK(true, false), 1); assert.equal(W.twCbK(false, true), 1); assert.equal(W.twCbK(true, true), 1.5);
  assert.equal(W.twCbK(true, true, 1.2), 1.25); assert.equal(W.twCbK(true, true, 2), 1);
});

test('겹침 실전 매수: 그림자면 크기 그대로(표시만) · 증명 뒤 ×1.5 · 한 코인 한 번만 삼', async () => {
  reset();
  const { eng, calls } = fakeEng(), g = TR.tkLoad(), R = { U: ['KRW-A'], ob: obOk(), famAt: {}, coinAt: {}, B: {} };
  WR.twSeen(R, { id: 'ema', m: 'KRW-A', at: T0 - 60e3 }, 'trend', T0);
  WR.twSeen(R, { id: 'rsi', m: 'KRW-A', at: T0 }, 'dip', T0);
  const r = await TR.tkTry(eng, g, R, { id: 'rsi', m: 'KRW-A', at: T0, e: 1000, c: 1000, why: 'y' }, T0 + 1000);
  assert.ok(r.pos); const a = calls.find(c => c[0] === 'buy')[1];
  assert.equal(a.sizeK, 0.0625, '그림자: 크기 그대로');
  assert.equal(r.pos.tk.cb, 1); assert.ok(!r.pos.tk.cbl);
  assert.ok(calls.some(c => c[0] === 'say' && /🤝 겹침/.test(c[2])));
  // 같은 코인 다시: 보유가 있어 안 삼 (겹침도 한 번)
  const r2 = await TR.tkTry(eng, g, { ...R, famAt: {} }, { id: 'ema', m: 'KRW-A', at: T0, e: 1000, c: 1000, why: 'z' }, T0 + 2000);
  assert.ok(r2.no); assert.equal(calls.filter(c => c[0] === 'buy').length, 1);
  assert.ok(R.tw.seen.filter(x => x.m === 'KRW-A').every(x => x.used), '산 코인 신호는 씀');
  // 실전 겹침 → ×1.5 (상한: 기술 크기 × 1.5 ≤ 평소 계획)
  WR.twLoad().st.cb = { mode: 'live', liveAt: T0 };
  const { eng: e2, calls: c2 } = fakeEng(), R2 = { U: ['KRW-B'], ob: obOk(), famAt: {}, coinAt: {}, B: {} };
  WR.twSeen(R2, { id: 'ema', m: 'KRW-B', at: T0 }, 'trend', T0);
  const r3 = await TR.tkTry(e2, TR.tkLoad(), R2, { id: 'rsi', m: 'KRW-B', at: T0, e: 1000, c: 1000, why: 'y' }, T0 + 1000);
  assert.ok(r3.pos); const b = c2.find(c => c[0] === 'buy')[1];
  assert.equal(b.sizeK, 0.0625 * 1.5); assert.ok(b.sizeK <= 1); assert.equal(r3.pos.tk.cbl, 1);
  // 단독은 실전이어도 그대로
  const { eng: e3, calls: c3 } = fakeEng(), R3 = { U: ['KRW-B'], ob: obOk(), famAt: {}, coinAt: {}, B: {} };
  await TR.tkTry(e3, TR.tkLoad(), R3, { id: 'rsi', m: 'KRW-B', at: T0, e: 1000, c: 1000, why: 'y' }, T0 + 1000);
  assert.equal(c3.find(c => c[0] === 'buy')[1].sizeK, 0.0625);
});

const cbRows = (nC, mC, nS, mS, from = T0, live = 0) => {
  const out = [];
  for (let i = 0; i < nC; i++) out.push({ c: 1, d: mC + (i % 2 ? 0.1 : -0.1), m: `C${i % 8}`, a: from + i * 3600e3, ...(live ? { l: 1 } : {}) });
  for (let i = 0; i < nS; i++) out.push({ c: 0, d: mS + (i % 2 ? 0.1 : -0.1), m: `S${i % 8}`, a: from + i * 3600e3 + 1 });
  return out;
};
test('겹침 증명·실전·되돌림 (20건↑ · t > 1.5 · 앞뒤 절반 + · 심판 · 실전 15건 나쁨 → 3일 그림자)', () => {
  let r = W.twCbJudge(null, cbRows(19, 0.5, 30, 0), T0 + 864e5);
  assert.equal(r.st.mode, 'shadow', '19건 → 아직');
  r = W.twCbJudge(null, cbRows(20, 0.5, 30, 0), T0 + 864e5, () => false);
  assert.equal(r.st.mode, 'shadow', '심판 보류 → 그림자');
  r = W.twCbJudge(null, cbRows(20, 0.5, 30, 0), T0 + 864e5);
  assert.equal(r.st.mode, 'live'); assert.equal(r.ev[0].kind, 'on');
  r = W.twCbJudge(null, cbRows(25, 0, 30, 0), T0 + 864e5); assert.equal(r.st.mode, 'shadow', '단독과 같으면 아님');
  // 실전 겹침 15건 나쁨 → 3일 그림자
  const L = T0 + 2 * 864e5, rows = [...cbRows(15, -0.5, 20, 0.2, L, 1)];
  let s = W.twCbJudge({ mode: 'live', liveAt: L }, rows.slice(0, 14 + 20), L + 864e5).st;
  s = W.twCbJudge({ mode: 'live', liveAt: L }, rows, L + 864e5).st;
  assert.equal(s.mode, 'shadow'); assert.ok(s.until > L + 864e5 + 2.9 * 864e5);
  // 3일 안에는 증명돼도 그대로 · 되돌린 뒤 새 줄만
  const again = W.twCbJudge(s, cbRows(20, 0.5, 30, 0), L + 2 * 864e5); assert.equal(again.st.mode, 'shadow');
  const after = W.twCbJudge(s, [...rows, ...cbRows(20, 0.5, 30, 0, s.from + 1)], s.until + 1); assert.equal(after.st.mode, 'live');
});

// ── W ──
const posOf = (o = {}) => ({ id: 'p1', market: 'KRW-A', via: 'tk:rsi', mode: 'live', entry: 1000, qty: 10, openedAt: T0, stop: 995, initStop: 995, target: 1010, ...o, tk: { id: 'rsi', fam: 'dip', v: 'A', mm: 30, ss: 0, tr: 0.35, at: 0.6, e0: 1000, rc: 0.18, atr: 0.1, w: 1, ...(o.tk || {}) } });
test('W 실전(tkExit): +0.5R → 본전+비용 · 목표 80% → 목표 지정가 취소(tkTlOk false) 뒤 따라 팔기 · 손절선 안 내림 · 시간 그대로', () => {
  const cfg = { partialTakePct: 0 }, p = posOf();
  assert.equal(RK.tkExit(p, 1001, cfg, T0 + 60e3), ''); assert.equal(p.stop, 995);
  assert.equal(TR.tkTlOk({}, p), true, '처음엔 목표 지정가 걸 수 있음');
  assert.equal(RK.tkExit(p, 1002.5, cfg, T0 + 120e3), 'trail', '+0.5R (R = 5원)');
  assert.ok(Math.abs(p.stop - 1000 * 1.0018) < 1e-9); assert.equal(p.tk.wq, 'be');
  assert.equal(RK.tkExit(p, 1007, cfg, T0 + 180e3), '', '80% 전: 따라 팔기 없음');
  assert.ok(!p.tk.wt);
  const s0 = p.stop;
  assert.equal(RK.tkExit(p, 1008.5, cfg, T0 + 240e3), 'trail', '목표 80% 넘음 → 따라 팔기');
  assert.equal(p.tk.wt, 1); assert.equal(TR.tkTlOk({}, p), false, '걸린 목표 지정가는 tplimit 이 먼저 취소');
  const trW = W.twTrail(0.5, 0.1); assert.equal(trW, 0.25);
  assert.ok(Math.abs(p.stop - 1008.5 * (1 - trW / 100)) < 1e-9 && p.stop > s0);
  assert.equal(RK.tkExit(p, 1012, cfg, T0 + 300e3), 'trail', '목표 넘어도 팔지 않고 따라감');
  const hi = p.stop; assert.equal(RK.tkExit(p, 1009, cfg, T0 + 360e3), '', '내려와도 손절선은 그대로');
  assert.equal(p.stop, hi);
  assert.equal(RK.tkExit(p, 1011, cfg, T0 + 30 * 60e3), 'time', '시간 한도 그대로');
  // W 아니면 예전 그대로 (목표에서 팖)
  const q = posOf({ tk: { w: 0 } }); assert.equal(RK.tkExit(q, 1010, cfg, T0 + 60e3), 'target');
  // ATR 넓으면 폭 = ATR × 2
  assert.equal(W.twTrail(0.5, 0.3), 0.6);
});

test('W 검토: 본전+비용 선이 지금 값 위면 안 올림 · 따라 팔기로 바뀜은 손절선 그대로여도 저장(trail)', () => {
  const cfg = { partialTakePct: 0 };
  // 손절 폭 0.2% → +0.5R = +0.1% < 왕복 비용 0.18% → 올리면 바로 손해 매도 → 안 올림
  const p = posOf({ stop: 998, initStop: 998 });
  assert.equal(RK.tkExit(p, 1001, cfg, T0 + 60e3), ''); assert.equal(p.stop, 998);
  assert.equal(RK.tkExit(p, 1002, cfg, T0 + 90e3), 'trail'); assert.ok(Math.abs(p.stop - 1001.8) < 1e-9 && p.stop < 1002);
  // 80% 넘었는데 손절선이 이미 따라 팔기 선 위 → 그래도 'trail' 로 저장 (wt 가 다시 켜져도 남음)
  const q = posOf({ stop: 1008.4 }); q.tk.wp = 1008.5;
  assert.equal(RK.tkExit(q, 1008.5, cfg, T0 + 60e3), 'trail'); assert.equal(q.tk.wt, 1); assert.equal(q.stop, 1008.4);
  assert.equal(RK.tkExit(q, 1008.5, cfg, T0 + 70e3), '', '두 번째부턴 조용히');
});

test('W + (B) 나눠 팔기: 나눠 판 뒤면 W 는 남은 반에만 · 그 전엔 나눠 팔기 먼저', () => {
  const cfg = { partialTakePct: 50 }, p = posOf({ tk: { v: 'B', ss: 1 } });
  assert.equal(RK.tkExit(p, 1002.5, cfg, T0 + 60e3), 'trail', '+0.5R 본전 (나눠 팔기 자리 1006 전)');
  assert.equal(RK.tkExit(p, 1006.2, cfg, T0 + 120e3), 'partial', '목표의 60% → 반 팖 (엔진)');
  p.partialDone = true; p.stop = Math.max(p.stop, 1001.8); // 엔진: 손절선 본전+비용
  assert.equal(RK.tkExit(p, 1007, cfg, T0 + 180e3), '', '남은 반: 80% 전엔 예전 0.35% 따라 팔기 대신 본전 그대로');
  assert.equal(RK.tkExit(p, 1008.2, cfg, T0 + 240e3), 'trail'); assert.equal(p.tk.wt, 1);
  // 예전 규칙(W 아님) 나눠 판 뒤: 바로 0.35% 따라 팔기
  const q = posOf({ tk: { v: 'B', ss: 1, w: 0 } }); q.partialDone = true; q.stop = 1001.8;
  assert.equal(RK.tkExit(q, 1007, cfg, T0 + 180e3), 'trail');
});

test('W 그림자 흉내 (같은 값 길 · 앞을 안 봄): 목표 뒤 계속 오름 → W 이김 · 목표 찍고 무너짐 → 지금 방식 이김 · 시간 정리', () => {
  const pos = posOf(), P = W.twPlanOf(pos, { partialTakePct: 0 }), path = xs => xs.map((px, i) => [T0 + (i + 1) * 15e3, px]);
  // 계속 오름: A 는 목표 1010 에서 팜 · W 는 따라가 더 높게
  const up = path([1001, 1003, 1006, 1009, 1012, 1016, 1020, 1018, 1015, 1010]);
  const b = W.twSimBase(up, P, T0), w = W.twSimW(up, P, T0);
  assert.equal(b.why, 'target'); assert.ok(Math.abs(b.d - (1 - 0.18)) < 1e-9);
  assert.equal(w.why, 'trail'); assert.ok(w.d > b.d, `${w.d} > ${b.d}`); assert.ok(w.wt);
  // 목표 찍기 전 80% 넘고 무너짐: W 는 따라 팔기로 · A 는 시간까지 들다 손절
  const fade = path([1003, 1009, 1008, 1003, 1000, 996, 994]);
  const b2 = W.twSimBase(fade, P, T0), w2 = W.twSimW(fade, P, T0);
  assert.equal(b2.why, 'stop'); assert.equal(w2.why, 'trail'); assert.ok(w2.d > b2.d);
  // 따라 팔기 안 닿고 시간 한도 → 시간 정리 (둘 다)
  const flat = Array.from({ length: 130 }, (_, i) => [T0 + (i + 1) * 15e3, 1001 + (i % 2) * 0.5]);
  const b3 = W.twSimBase(flat, P, T0), w3 = W.twSimW(flat, P, T0);
  assert.equal(b3.why, 'time'); assert.equal(w3.why, 'time'); assert.equal(b3.d, w3.d);
  // 길이 덜 왔으면 아직 (끝 아님)
  assert.equal(W.twSimW(path([1001, 1002]), P, T0, false), null);
  // 나눠 팔기 흉내: 반 + 남은 반
  const Ps = W.twPlanOf(posOf({ tk: { v: 'B', ss: 1 } }), { partialTakePct: 50 });
  const bs = W.twSimBase(up, Ps, T0), ws = W.twSimW(up, Ps, T0);
  assert.ok(bs.d > 0 && ws.d > 0 && ws.d >= bs.d - 1e-9, `${ws.d} ${bs.d}`);
});

test('W 따라가기 (엔진 고리): 산 뒤 15초 값 길 → 판 뒤·시간 끝에 W·지금 방식 줄 · 묶음마다 증명 → 실전 · 15건 나쁨 → 3일', () => {
  reset();
  const { eng } = fakeEng(), R = {}, pos = posOf({ tk: { w: 0 } });
  assert.ok(WR.twOpen(eng, R, pos, T0));
  const seq = [1001, 1003, 1006, 1009, 1012, 1016, 1020, 1018, 1015];
  seq.forEach((px, i) => { eng.prices['KRW-A'] = px; WR.twTick(eng, R, T0 + (i + 1) * 15e3); });
  assert.equal(WR.twLoad().wr.length, 0, '아직 안 팜 · 시간 안 끝남');
  WR.twClosed(eng, R, pos, { d: 0.82, m: 'A', a: T0, i: 'rsi' });
  eng.prices['KRW-A'] = 1010; WR.twTick(eng, R, T0 + 11 * 15e3);
  const row = WR.twLoad().wr.at(-1); assert.ok(row, '줄 생김'); assert.equal(row.f, 'dip'); assert.ok(row.w > row.b); assert.equal(row.x, 0.82);
  assert.equal(WR.twLoad().cr.at(-1).c, 0, '단독 결과 줄');
  // 묶음 증명
  const rows = Array.from({ length: 20 }, (_, i) => ({ f: 'dip', b: 0.2, w: 0.5 + (i % 2) * 0.1, a: T0 + i * 3600e3, m: `C${i % 7}` }));
  assert.equal(W.twWJudge(null, rows.slice(0, 19), 'dip', T0 + 864e5).st.mode, 'shadow');
  assert.equal(W.twWJudge(null, rows, 'trend', T0 + 864e5).st.mode, 'shadow', '다른 묶음 줄은 안 셈');
  const on = W.twWJudge(null, rows, 'dip', T0 + 864e5); assert.equal(on.st.mode, 'live');
  // 실전 15건 나쁨 → 3일
  const L = on.st.liveAt, bad = Array.from({ length: 15 }, (_, i) => ({ f: 'dip', b: 0.5, w: 0.1 + (i % 2) * 0.05, a: L + i * 60e3, m: 'X', l: 1 }));
  const off = W.twWJudge(on.st, [...rows, ...bad], 'dip', L + 864e5); assert.equal(off.st.mode, 'shadow'); assert.ok(off.st.until > L + 3 * 864e5);
  // 실전 묶음이면 산 보유에 w (techrun twTk)
  WR.twLoad().st.w.dip = { mode: 'live' };
  assert.equal(WR.twTk('dip', null, null, 0.18).w, 1); assert.ok(!WR.twTk('trend', null, null, 0.18).w);
});

test('W 말: 손절선 올림은 한 종류 한 번 (예전 본전 말 대신) · 카드 칸 · 백업 · sw · README', async () => {
  const said = []; let base = 0;
  const eng = { cfg: {}, ui: { say: (w, t) => said.push(t) }, save: () => {}, exitAct: async () => { base++; } };
  WR.twInstall(eng);
  const p = posOf(); p.tk.wq = 'be';
  await eng.exitAct(p, 'trail', 1003); p.tk.wq = 'tr'; await eng.exitAct(p, 'trail', 1004); p.tk.wq = 'be'; await eng.exitAct(p, 'trail', 1004);
  assert.equal(base, 0); assert.equal(said.length, 1); assert.match(said[0], /본전\+비용/);
  await eng.exitAct(p, 'stop', 1000); assert.equal(base, 1, '팔기는 그대로');
  // 카드
  reset(); WR.twLoad().cr.push({ c: 1, d: 0.4, m: 'A', a: T0 }, { c: 0, d: 0.1, m: 'B', a: T0 }); WR.twLoad().wr.push({ f: 'dip', b: 0.1, w: 0.3, a: T0, m: 'A' });
  const v = TR.tkView({ cfg: { techLanes: 'live' }, st: { day: {} } }, T0);
  const back = TL.tkIn(TL.tkSlim(TL.tkIn(v)));
  assert.equal(back.x.c[0], 1); assert.equal(back.x.w.dip[0], 1);
  const h = TL.tkHtml(back);
  assert.match(h, /🤝 겹침: 1건 · 평균 \+0\.4% · 단독 평균 \+0\.1% · 연습/);
  assert.match(h, /📉 되돌림 W: 연습 1 · 차이 \+0\.2%p · 연습/);
  assert.equal(W.twIn(null), null); assert.deepEqual(W.twIn({ c: 'x' }).c, [0, null, null, 's']);
  assert.ok(B.LEVER_KEYS.includes('tkWinLog'));
  assert.match(read('app/sw.js'), /js\/tkwin\.js', 'js\/tkwinrun\.js'/);
  assert.match(read('app/README.md'), /## v228\.\d+ 🎯 유진 겹침 보너스 · 이긴 매매 키우기/);
});
