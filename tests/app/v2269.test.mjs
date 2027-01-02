// v226.9: 📝 성안 계획서 + 🛡 리스크 팀 숫자 고치기 (그림자 먼저 → 엄격 증명 → ⚙ 자동일 때만 실전)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const P = await import('../../app/js/rplan.js');
const S = await import('../../app/js/store.js');
const { SCALP } = await import('../../app/js/sim.js');
const { AUT } = await import('../../app/js/autopsy.js');
const { riskTeamCode } = await import('../../app/js/codecrew.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const cfg = { ...S.DEFAULT_SETTINGS, feePct: 0.04, slippagePct: 0.05 };
const T0 = Date.UTC(2026, 11, 23, 1, 0, 0);
const pick = (o = {}) => ({ market: 'KRW-AAA', name: '에이', ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7 }, sf: { m5: { atrPct: 0.4 } }, ...o });
const plan = { stop_price: 993, target_price: 1012 };
const reset = () => { mem.clear(); P.rpReset(); };

(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('📝 계획서 = 지금 실전 규칙 (sizePlan 과 같은 범위 · 비용 0.18% · 대기 작전은 지정가)', () => {
  const sh = P.planSheet(pick(), plan, { cfg, cap: 1.2 });
  assert.equal(sh.entry, 'market'); assert.equal(sh.px, 1000);
  assert.equal(sh.stop, 0.7); assert.equal(sh.target, 1.2, '1.2 ≥ 0.7×1.7 = 1.19');
  assert.equal(sh.rt, 0.18); assert.equal(sh.time, SCALP.maxMin); assert.equal(sh.sizeX, 1);
  assert.ok(sh.krw > 0, '금액 (승우 크기 전)');
  const lo = P.planSheet(pick(), { stop_price: 999, target_price: 1001 }, { cfg });
  assert.equal(lo.stop, SCALP.stopMin, '손절 범위'); assert.ok(lo.target >= Math.max(SCALP.stopMin * SCALP.targetMult, 0.18 * 3) - 1e-9);
  const w = P.planSheet(pick(), { stop_price: 985, target_price: 1010 }, { cfg, w: { entry: 995 } });
  assert.equal(w.entry, 'limit'); assert.equal(w.px, 995);
  assert.equal(P.planSheet(pick(), plan, { cfg, sc: false }), null, '⚡스캘핑만');
  assert.equal(P.planSheet(pick(), { stop_price: 0 }, { cfg }), null);
});

test('🛡 코드 한도: 손절 ±0.5%p · 손실 한도보다 안 넓힘 · 목표 ±1%p 이면서 비용 위 · 크기 0.25~1 · 진입 ±0.5% · 시간은 늘리지 않음', () => {
  const sh = P.planSheet(pick(), plan, { cfg, cap: 1.0 });
  const b = P.rpBound(sh, { stop: 2, target: 5, size: 3, off: -2, time: 30 });
  assert.equal(b.stop, 1.0, '0.7+0.5=1.2 이지만 손실 한도 1.0 까지만');
  assert.equal(b.target, 2.2, '+1%p 까지');
  assert.equal(b.sizeX, 1); assert.equal(b.off, -0.5); assert.equal(b.time, 60, '60분 넘게 안 늘림');
  const c = P.rpBound(sh, { stop: -2, target: -5, size: 0.01, off: 2, time: -100 });
  assert.equal(c.stop, SCALP.stopMin, '0.7−0.5=0.2 → 최소 0.5');
  assert.ok(c.target >= c.stop * SCALP.targetMult - 1e-9 && c.target > 0.18 * 3 - 1e-9, '목표는 최종 손절×1.7 · 비용×3 이상 (비용보다 위)');
  assert.equal(c.sizeX, 0.25); assert.equal(c.off, 0.5); assert.equal(c.time, SCALP.checkMin);
  // 원래가 이미 손실 한도보다 넓으면 더 안 넓힘
  const wide = { ...sh, stop: 1.1, cap: 0.9 };
  assert.equal(P.rpBound(wide, { stop: 0.5 }).stop, 1.1);
  assert.equal(P.rpBound(wide, { stop: -0.3 }).stop, 0.8);
  assert.deepEqual(P.rpBound(sh, {}), { ...sh }, '안 고치면 그대로');
});

test('🛡 합치기: 칸마다 가운데값 · 민호가 좁히면 더 좁은 쪽 · 순서 무관 · 사람 빠져도 됨', () => {
  const sh = P.planSheet(pick(), plan, { cfg, cap: 1.2 });
  const e = (stop, target, size, off, time) => ({ stop, target, size, off, time, why: {} });
  const a = P.rpMerge(sh, { AGGR: e(0.3, 0.3, 1, 0, 0), NEUT: e(0, 0.5, 0.8, -0.2, 0), CONS: e(-0.2, 0, 0.5, -0.3, -15) });
  assert.equal(a.f.stop, 0.5, '가운데값 0 → 민호 −0.2 가 더 좁아서 민호 (0.7−0.2)');
  assert.equal(a.f.target, 1.5, '가운데값 +0.3'); assert.equal(a.f.sizeX, 0.8); assert.equal(a.f.off, -0.2); assert.equal(a.f.time, 60);
  const b = P.rpMerge(sh, { CONS: e(-0.2, 0, 0.5, -0.3, -15), NEUT: e(0, 0.5, 0.8, -0.2, 0), AGGR: e(0.3, 0.3, 1, 0, 0) });
  assert.deepEqual(a.f, b.f, '같은 입력 같은 답');
  const c = P.rpMerge(sh, { AGGR: e(-0.4, 0, 1, 0, 0), NEUT: e(-0.4, 0, 1, 0, 0), CONS: e(-0.1, 0, 1, 0, 0) });
  assert.equal(c.f.stop, 0.5, '가운데값 −0.4 가 민호 −0.1 보다 좁으면 가운데값 (0.3 → 최소 0.5)');
  const d = P.rpMerge(sh, { AGGR: e(0.4, 0, 1, 0, 0), NEUT: null, CONS: e(0, 0, 0.6, 0, 0) });
  assert.equal(d.f.stop, 0.9, '둘이면 평균 (0.2) · 민호가 안 좁혔으니 그대로');
  assert.equal(d.f.sizeX, 0.8); assert.equal(d.ed.NEUT, undefined);
  assert.equal(a.ed.AGGR.stop, 0.3); assert.equal(a.ed.CONS.time, -15);
});

test('🛡 코드 리스크 팀 숫자 고치기 (riskTeamCode 의견 → 칸마다 한 줄 이유) · AI 답 plan_edit 도 같은 모양', () => {
  const pk = pick({ book: { spreadPct: 0.3 }, sf: { m5: { atrPct: 0.9 } } });
  const sh = P.planSheet(pk, plan, { cfg, cap: 1.2 });
  const v = riskTeamCode(pk, true, false, { plan, rt: 0.18 });
  const eds = Object.fromEntries(P.WHO.map(([k]) => [k, P.codeEdit(k, v[k], sh, pk)]));
  assert.equal(eds.AGGR.stop, 0.2, 'ATR 0.9 > 손절 0.7 → 넓힘 (최대 0.3)');
  assert.equal(eds.NEUT.off, -0.15, '호가 차이 0.3 → 반만큼 아래');
  for (const k of ['AGGR', 'NEUT', 'CONS']) for (const f of ['stop', 'target', 'size', 'off', 'time']) assert.ok(typeof eds[k].why[f] === 'string' && eds[k].why[f].length > 0, `${k} ${f} 이유`);
  const rp = P.rpMerge(sh, eds);
  assert.ok(rp.f.stop >= SCALP.stopMin && rp.f.stop <= 1.2);
  const ai = P.aiEdit({ size_multiplier: 0.6, plan_edit: { stop: -0.2, stop_why: '좁힘', target: 0.4, target_why: '', size: 0.5, size_why: '', entry_off: -0.1, entry_why: '', time: -10, time_why: '' } });
  assert.deepEqual([ai.stop, ai.target, ai.size, ai.off, ai.time], [-0.2, 0.4, 0.5, -0.1, -10]);
  assert.equal(P.aiEdit({ size_multiplier: 0.5 }), null, 'plan_edit 없으면 코드로');
  // 승우 노트: 원래 vs 사람별 vs 최종
  const n = P.rpNote(rp, true);
  assert.match(n.items[0].t, /📝 코드 원래: 바로\(시장가\) · 손절 −0.7% · 목표 \+1.2%/);
  assert.match(n.items[1].t, /^🛡 태오: 손절 \+0.2%p/); assert.match(n.items[4].t, /^✅ 최종: /); assert.match(n.items[4].body, /그림자 \(주문은 원래 계획서\)/);
  assert.match(P.rpNote(rp, false).items[4].t, /^✖ 최종/);
});

// 1분봉
const bar = (i, o, h, l, c) => ({ t: T0 + i * 60e3, o, h, l, c });
const flat = (i0, n, px) => Array.from({ length: n }, (_, k) => bar(i0 + k, px, px, px, px));
test('🔁 다시 셈: 손절 먼저 · 목표 · 시간 한도 (실전 출구 순서 simTrade) · 지정가 5분 못 사면 0 · 비용 뺌 · 크기 곱함', () => {
  const o = { from: T0, e: 1000, stop: 0.7, target: 1.2, time: 60, off: 0, sizeX: 1, rt: 0.18 };
  const up = [bar(0, 1000, 1001, 999, 1000), bar(1, 1000, 1013, 999, 1012), ...flat(2, 60, 1012)];
  const a = P.rpSim(up, o);
  assert.equal(a.why, 'target'); assert.equal(a.net, 1.02, '+1.2 − 0.18');
  const both = [bar(0, 1000, 1000, 1000, 1000), bar(1, 1000, 1020, 990, 1000), ...flat(2, 60, 1000)];
  assert.equal(P.rpSim(both, o).why, 'stop', '같은 봉에 둘 다 닿으면 손절 (보수적)');
  assert.equal(P.rpSim(both, o).net, -0.88);
  const t = P.rpSim(flat(0, 100, 1003), { ...o, time: 20 });
  assert.equal(t.why, 'scalpmax'); assert.equal(t.net, 0.12);
  // 지정가 −0.3%: 5분 안 997×(1−0.03%) 밑이면 997에 삼
  const dip = [bar(0, 1000, 1000, 1000, 1000), bar(2, 999, 999, 996.6, 998), ...flat(3, 60, 1009), ...flat(63, 5, 1009)];
  const d = P.rpSim(dip, { ...o, off: -0.3, target: 1.2 });
  assert.equal(d.filled, true); assert.equal(d.ep, 997); assert.equal(d.why, 'target');
  const miss = [bar(0, 1000, 1000, 1000, 1000), ...flat(1, 4, 999), bar(6, 999, 999, 990, 995), ...flat(7, 60, 1010)];
  assert.deepEqual(P.rpSim(miss, { ...o, off: -0.3 }), { filled: false, ep: null, px: null, why: 'nofill', net: 0, res: 0 });
  assert.equal(P.rpSim(up, { ...o, sizeX: 0.5 }).res, 0.51, '결과 × 크기');
  assert.equal(RPfill(), true);
});
const RPfill = () => P.RP.fillMin === AUT.dipMin && P.RP.fillThru === AUT.dipThru; // 🔬 부검 눌림과 같은 5분 · 같은 지나침

test('🔁 채점 줄: 원래 · 최종 · 사람별 (같은 봉 · 같은 규칙) → 차이 = 최종 − 원래', () => {
  const sh = P.planSheet(pick(), plan, { cfg, cap: 1.2 });
  const e = (stop, target, size, off, time) => ({ stop, target, size, off, time, why: {} });
  const rp = P.rpMerge(sh, { AGGR: e(0, 0, 1, 0, 0), NEUT: e(0, 0, 0.5, 0, 0), CONS: e(0, 0, 0.5, 0, 0) });
  const down = [bar(0, 1000, 1000, 1000, 1000), bar(1, 1000, 1000, 990, 991), ...flat(2, 60, 991)];
  const g = P.rpGrade({ t: 1, m: 'KRW-AAA', from: T0, e: 1000, rt: 0.18, act: -0.95, rp }, down);
  assert.equal(rp.f.sizeX, 0.5); assert.equal(g.o, -0.88); assert.equal(g.f, -0.88, '🔧 크기는 안 곱함 (승우 크기로 이미 실제 주문에)');
  assert.equal(g.diff, 0, '크기만 줄인 계획서는 나음이 아님'); assert.equal(g.mm.CONS, 0); assert.equal(g.mm.AGGR, 0);
  assert.equal(g.act, -0.95);
});

test('🧪 증명: 30줄↑ · 5일↑ · 평균 > 0 · 하루 묶음 t ≥ 전체 기준 · 운 거르기 · 실전 손해면 되돌림 · ⚙ 그림자면 실전 안 함', () => {
  reset();
  const few = { rows: Array.from({ length: 10 }, (_, i) => ({ t: T0 + i * 86400e3, diff: 0.1 })), pend: [] };
  assert.equal(P.rpProof(few, T0, { fresh: true }).ok, false); assert.match(P.rpProof(few, T0, { fresh: true }).why, /그림자 10\/30줄/);
  const oneDay = { rows: Array.from({ length: 40 }, (_, i) => ({ t: T0 + i * 60e3, diff: 0.1 + (i % 3) * 0.01 })), pend: [] };
  assert.match(P.rpProof(oneDay, T0, { fresh: true }).why, /1\/5일/);
  const neg = { rows: Array.from({ length: 60 }, (_, i) => ({ t: T0 + i * 86400e3 / 3, diff: (i % 2 ? -0.2 : 0.1) })), pend: [] };
  assert.match(P.rpProof(neg, T0, { fresh: true }).why, /평균 차이 .* ≤ 0/);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const good = { rows: Array.from({ length: 120 }, (_, i) => ({ t: T0 + i * 86400e3 / 4, diff: +(0.3 + (rnd() - 0.5) * 0.2).toFixed(3) })), pend: [] };
  const pg = P.rpProof(good, T0, { fresh: true });
  assert.equal(pg.ok, true, pg.why); assert.ok(pg.t >= pg.crit);
  assert.equal(P.rpArm({ riskPlan: 'shadow' }, good, T0), false, '⚙ 그림자(기본)면 증명돼도 실전 안 함');
  assert.equal(P.rpArm({ riskPlan: 'auto' }, good, T0), true);
  P.rpReset();
  const back = { rows: [...good.rows, ...Array.from({ length: 6 }, (_, i) => ({ t: T0 + 5 * 86400e3 + i, diff: -0.5, live: 1 }))], pend: [] };
  const pb = P.rpProof(back, T0 + 6 * 86400e3, { fresh: true });
  assert.equal(pb.ok, false); assert.match(pb.why, /실전 최근 6번 합계 -3% → 그림자로 되돌림/);
  assert.equal(S.DEFAULT_SETTINGS.riskPlan, 'shadow'); assert.equal(P.rpMode({}), 'shadow'); assert.equal(P.rpMode({ riskPlan: 'x' }), 'shadow');
});

async function engine(px = 1000) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, confirmEntry: false, chaseWait: false, driftWait: false, autopsy: false });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.st.lastCycle = 0; e.st.lastEarly = 0;
  e.api = { ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: px, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })), candles: async () => [], orderbook: async () => [], warnings: async () => [] };
  return { e, said };
}
const res = (o = {}) => ({
  market: 'KRW-AAA', name: '에이', regime: 'risk_on', decision: 'BUY',
  pick: { market: 'KRW-AAA', name: '에이', seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7, weather: { tier: 'clear', mult: 1, word: '맑음', pctile: 20, hours: 70 } }, sf: { m5: { atrPct: 0.4 } } },
  plan: { ...plan }, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: 90 },
  zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {}, ...o,
});
const rpOf = () => { const sh = P.planSheet(pick(), plan, { cfg, cap: 1.2 }); const e = (stop, target, size) => ({ stop, target, size, off: 0, time: -20, why: {} }); return P.rpSlim(P.rpMerge(sh, { AGGR: e(-0.2, 0.5, 0.5), NEUT: e(-0.2, 0.5, 0.5), CONS: e(-0.2, 0.5, 0.5) })); };

test('🛡 그림자: 계획서가 붙어도 주문(손절·목표·금액·시간)은 예전 그대로 · 보유에 계획서 · 끝나면 채점 대기 줄 → 1분봉으로 채점', async () => {
  reset();
  const a = await engine(); const t1 = await a.e.propose(res());
  const p0 = a.e.st.positions[0];
  reset();
  const b = await engine(); const t2 = await b.e.propose(res({ rp: rpOf() }));
  const p1 = b.e.st.positions[0];
  assert.equal(t1, t2); assert.ok(p0 && p1, '둘 다 삼');
  for (const k of ['stop', 'target', 'initStop', 'maxMin']) assert.equal(p1[k], p0[k], k);
  assert.ok(Math.abs(p1.cost - p0.cost) < 1e-6, '금액 같음');
  assert.ok(p1.rp?.o && p1.rp.f, '보유에 계획서'); assert.equal(p1.rp.live, undefined);
  assert.ok(!b.said.some(t => /증명된 🛡 리스크 팀 최종 계획서로 주문/.test(t)));
  // 끝남 → 대기 줄 → 채점
  assert.equal(b.e.rpClose(p1, { avg: p1.entry * 0.99 }, T0 + 30 * 60e3), true);
  const v = P.rpLoad(); assert.equal(v.pend.length, 1); assert.equal(v.pend[0].m, 'KRW-AAA'); assert.ok(Math.abs(v.pend[0].act - ((0.99 - 1) * 100 - 0.08)) < 1e-3);
  const from = v.pend[0].from, kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  b.e.api.candles = async () => Array.from({ length: 70 }, (_, i) => ({ candle_date_time_kst: kst(from - 60e3 + i * 60e3), opening_price: p1.entry, high_price: p1.entry, low_price: i === 3 ? p1.entry * 0.99 : p1.entry, trade_price: p1.entry }));
  const g = await b.e.rpGradeOne(v.pend[0].until + 3 * 60e3);
  assert.ok(g && Number.isFinite(g.diff), JSON.stringify(g));
  assert.equal(P.rpLoad().rows.length, 1); assert.equal(P.rpLoad().pend.length, 0);
  assert.match(P.rpBoardText({}), /📝🛡 리스크 팀 계획서: 그림자 1\/30 \(⚙ 그림자/);
  assert.match(P.rpBoardText({}), /최종 .* vs 원래 .* vs 실제/); assert.match(P.rpBoardText({}), /도움\(원래 대비\): 태오 .* · 서진 .* · 민호/);
  assert.match(P.rpBoardText({ riskPlan: 'off' }), /⚙ 꺼짐/);
});

test('🟢 증명 + ⚙ 자동이면 최종 계획서 숫자로 주문 (손절·목표·크기·시간)', async () => {
  reset();
  const b = await engine(); b.e.cfg.riskPlan = 'auto';
  P.RPL.live = true;
  try {
    await b.e.propose(res({ rp: rpOf() }));
    const p = b.e.st.positions[0];
    assert.ok(p); assert.equal(p.rp.live, 1); assert.equal(p.maxMin, 40);
    assert.ok(Math.abs((1 - p.initStop / 1000) * 100 - 0.5) < 0.05, `손절 −0.5% (${p.initStop})`);
    assert.ok(b.said.some(t => /증명된 🛡 리스크 팀 최종 계획서로 주문/.test(t)));
    assert.equal(P.rpLiveFor(rpOf(), { riskPlan: 'shadow' }, 1000), null, '⚙ 그림자면 null');
  } finally { P.rpReset(); }
});

test('연결: agents 회의·대기 작전 · 엔진 · ⚙ · 장치 현황판 · sw · README', () => {
  const ag = read('app/js/agents.js'), en = read('app/js/engine.js'), mn = read('app/js/main.js');
  assert.match(ag, /const rpSh0 = ctx\.cfg\.riskTeam !== false \? rpSheetSay\(pick, plan, ctx, sc, null, io\) : null;/);
  assert.match(ag, /const rpSh0 = ctx\.cfg\.riskTeam !== false \? rpSheetSay\(pick, plan, ctx, sc, w, io\) : null;/);
  // v226.17 묶음: 🔧 v226.16 서진 다시 계획(replan)이면 계획서 원래 숫자도 새 계획으로 (회의·대기 작전 둘 다)
  assert.match(ag, /if \(views\?\.NEUT\?\.replan\) plan = views\.NEUT\.replan;[^\n]*\n\s*const rpSh = rpReSheet\(rpSh0, views, pick, ctx, null\);/);
  assert.match(ag, /const rpSh = rpReSheet\(rpSh0, views, pick, ctx, w\);/);
  assert.match(ag, /const p2 = views\?\.NEUT\?\.replan; if \(!sh \|\| !p2\) return sh; return planSheet\(pick, p2,/);
  assert.match(ag, /plan_edit: obj\(\{ stop: num, stop_why: str, target: num/, 'AI 리스크 팀: 같은 호출의 양식에 칸 추가');
  assert.match(ag, /approve: bool, risk_codes: arr/, 'approve·크기는 그대로');
  assert.equal((ag.match(/rpNote\(rp, a\.decision === 'BUY'/g) || []).length, 2, '승우 노트 둘 다');
  assert.match(en, /Object\.assign\(Engine\.prototype, rpMethods\);/);
  assert.match(en, /this\.rpTick\?\.\(\);/); assert.match(en, /this\.rpClose\?\.\(pos, f, Date\.now\(\), pct\);/);
  assert.match(en, /rpLiveFor\(res\.rp, this\.cfg, price, scalp\)/);
  assert.match(read('app/index.html'), /<select name="riskPlan"><option value="shadow">/);
  assert.match(mn, /c\.riskPlan = RP_MODES\.includes\(v\) \? v : 'shadow'/); assert.match(mn, /slipBoardHtml\(\) \+ rpBoardHtml\(\)/);
  assert.match(read('app/sw.js'), /'js\/rplan\.js'/); assert.match(read('app/sw.js'), /pt-v228\.281'/);
  assert.match(read('app/README.md'), /v226\.9: 📝 성안 계획서/);
});

// ── 🔧 v226.9 검사 고침 ─────────────────────────────────────────────────────
test('🔧 검사 1: 크기만 줄인 계획서는 증명에서 나음이 아님 · 실전은 크기를 두 번 안 줄임', async () => {
  const sh = P.planSheet(pick(), plan, { cfg, cap: 1.2 });
  const v = { approve: true, size_multiplier: 0.5, risk_codes: [] };
  const eds = Object.fromEntries(P.WHO.map(([k]) => [k, P.codeEdit(k, v, sh, {})]));
  const rp = P.rpMerge(sh, eds);
  assert.equal(rp.f.sizeX, 0.5);
  const lose = [bar(0, 1000, 1000, 1000, 1000), ...Array.from({ length: 70 }, (_, i) => { const c = 1000 - 0.2 * (i + 1); return bar(i + 1, c + 0.2, c + 0.5, c - 0.5, c); })];
  const g = P.rpGrade({ t: 1, m: 'KRW-AAA', from: T0, e: 1000, rt: 0.18, act: -1, rp }, lose);
  assert.ok(g.o < 0, '손해 거래'); assert.equal(g.mm.AGGR, 0); assert.equal(g.mm.NEUT, 0);
  // 크기 말고 바뀐 숫자(민호 손절 좁힘 · 시간)만 차이를 냄 → 크기만이면 0
  const only = P.rpMerge(sh, Object.fromEntries(P.WHO.map(([k]) => [k, { stop: 0, target: 0, size: 0.5, off: 0, time: 0, why: {} }])));
  assert.equal(P.rpGrade({ t: 1, m: 'KRW-AAA', from: T0, e: 1000, rt: 0.18, act: -1, rp: only }, lose).diff, 0);
  P.RPL.live = true;
  try { assert.equal('sizeX' in P.rpLiveFor(only, { riskPlan: 'auto' }, 1000), false, '실전 숫자에 크기 없음'); } finally { P.rpReset(); }
  assert.doesNotMatch(read('app/js/engine.js'), /mult \*= rpL\.sizeX/);
  // 엔진: 크기만 줄인 최종 계획서로 실전 주문해도 금액이 그림자와 같음 (승우 크기 guard 만)
  reset();
  const a = await engine(); await a.e.propose(res({ guard: { size_multiplier: 0.5, premortem: '' }, rp: P.rpSlim(only) }));
  reset();
  const b = await engine(); b.e.cfg.riskPlan = 'auto'; P.RPL.live = true;
  try {
    await b.e.propose(res({ guard: { size_multiplier: 0.5, premortem: '' }, rp: P.rpSlim(only) }));
    const p0 = a.e.st.positions[0], p1 = b.e.st.positions[0];
    assert.ok(p0 && p1); assert.equal(p1.rp.live, 1);
    assert.ok(Math.abs(p1.cost - p0.cost) < 1e-6, `금액 같음 (${p0.cost} vs ${p1.cost})`);
  } finally { P.rpReset(); }
});

test('🔧 검사 2: 지정가 눌림은 산 때 뒤에 시작한 봉만 (미리 본 눌림으로 안 삼)', () => {
  const o = { from: T0, e: 1000, stop: 0.7, target: 1.2, time: 60, off: -0.5, sizeX: 1, rt: 0.18 };
  const before = [bar(-1, 1000, 1000, 994, 1000), ...flat(0, 70, 1000)];
  assert.equal(P.rpSim(before, o).why, 'nofill', '정각에 샀으면 앞 봉(산 때 전)은 안 봄');
  const mid = [bar(0, 1000, 1000, 994, 1000), ...flat(1, 70, 1000)];
  assert.equal(P.rpSim(mid, { ...o, from: T0 + 30e3 }).why, 'nofill', '산 때가 든 봉도 안 봄');
  const after = [bar(0, 1000, 1000, 1000, 1000), bar(1, 1000, 1000, 994.5, 996), ...flat(2, 70, 1000)];
  const r = P.rpSim(after, { ...o, from: T0 + 30e3 });
  assert.equal(r.filled, true); assert.equal(r.ep, 995);
});

test('🔧 검사 3: 지정가로 산 봉 안에서 손절선까지 빠지면 손절 (건너뛰지 않음)', () => {
  const o = { from: T0, e: 1000, stop: 1, target: 1.7, time: 60, off: -0.5, sizeX: 1, rt: 0.18 };
  const crash = [bar(0, 1000, 1000, 1000, 1000), bar(1, 1000, 1000, 970, 1000), ...flat(2, 70, 1003)];
  const r = P.rpSim(crash, o);
  assert.equal(r.why, 'stop'); assert.equal(r.net, -1.18);
  const mk = P.rpSim(crash, { ...o, off: 0 });
  assert.equal(mk.why, 'stop', '바로 산 쪽도 손절 (같은 봉)');
});

test('🔧 검사 4: AI 리스크 팀 지시문의 후보 숫자는 dyn() 으로 (고정 지시문 캐시가 후보마다 안 깨짐)', async () => {
  const ag = read('app/js/agents.js');
  assert.match(ag, /dyn\(`📝 성안 계획서: \$\{sheetLine\(rpSh\)\}`\)/);
  assert.doesNotMatch(ag, /성안 계획서\(\$\{sheetLine\(rpSh\)\}\)/);
  assert.match(ag, /approve·size_multiplier 는 평소 기준 그대로/);
  assert.match(ag, /maxTokens: rpSh \? 2000 : 1500/);
  const { dyn, splitSystem } = await import('../../app/js/llm.js');
  const sys = s => '고정 ' + dyn(`📝 성안 계획서: ${P.sheetLine(s)}`);
  const s1 = P.planSheet(pick(), plan, { cfg }), s2 = P.planSheet(pick({ ticker: { price: 1001 } }), plan, { cfg });
  assert.equal(splitSystem(sys(s1)).stat, splitSystem(sys(s2)).stat);
});

test('🔧 검사 5·6·7·8: 카드에 대략 표시 · 결재받은 작전도 계획서 · 글자 수수료 · 실제 = 전체 수익률', async () => {
  reset();
  const sh = P.planSheet(pick(), { stop_price: 990, target_price: 1020 }, { cfg: { feePct: '0.04', slippagePct: '0.05' } });
  assert.equal(sh.rt, 0.18); assert.ok(Number.isFinite(sh.target) && sh.target > 0); assert.doesNotMatch(P.sheetLine(sh), /null/);
  // 실제 = 엔진이 넘긴 전체 수익률 (일부 매도 포함)
  const { e } = await engine();
  const pos = { market: 'KRW-AAA', entry: 1000, openedAt: T0, scalp: true, rp: rpOf() };
  assert.equal(e.rpClose(pos, { avg: 1020 }, T0 + 60e3, -0.42), true);
  assert.equal(P.rpLoad().pend[0].act, -0.42);
  P.rpSave({ rows: [{ t: T0, o: -0.5, f: -0.3, diff: 0.2, act: -0.4, mm: {} }], pend: [] });
  assert.match(P.rpBoardText({}), /대략/);
  assert.match(read('app/README.md'), /크기는 안 곱함/);
  // 결재받은 작전 (⏱ 회의 가격 대기 · 늦은 회의 대기) 에도 계획서
  assert.match(read('app/js/engine.js'), /approved: true, \.\.\.\(res\.rp \? \{ rp: res\.rp \} : \{\}\) \}\]\);/);
  assert.match(read('app/js/engine-shadow.js'), /approved: true, dw: id, \.\.\.\(res\.rp \? \{ rp: res\.rp \} : \{\}\) \}\]\);/);
  let got = null;
  e.propose = async r => { got = r; return 'buy'; };
  const rp = rpOf();
  await e.scalpGo({ market: 'KRW-AAA', name: '에이', entry: 1000, ref: 1000, kind: 'dip', scalp: true, conf: 90, guardMult: 1, approved: true, rp, setAt: Date.now(), expiresAt: Date.now() + 6e5, regime: 'risk_on', zen: {}, bull: '', bear: '', views: {} }, pick());
  assert.ok(got?.rp?.o && got.rp.f, '결재받은 작전으로 사도 계획서가 보유로');
});
