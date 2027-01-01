// 🎯 v198 즉시 회의: 신호 4가지(📐 시완 · 📈 업비트 · 🌏 바이낸스 · ⚡ 실시간) · 지킴(같은 코인 20분 · 3분 간격 · 1시간 8번 · 줄 하나 · 막힘) · 신호 코인 맨 앞
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const J = await import('../../app/js/journal.js');
const I = await import('../../app/js/instant.js');
const A = await import('../../app/js/agents.js');
const { IM } = I;
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.UTC(2026, 11, 22, 3, 0); // 한국 12:00

// ── 신호 ──────────────────────────────────────────────────────────
test('📈 업비트: 1분 +0.8%↑ · 거래대금 3배↑ · 빗썸 아직 → 신호 · 빗썸이 따라왔거나 거래대금이 평소면 안 냄 · BTC 는 안 씀', () => {
  const f = new I.ImFlow();
  // 5분 동안 분당 100 씩 쌓이다 마지막 1분에 400
  const K = 1e5; // 분당 1천만 원 → 마지막 1분 4천만 원
  for (let i = 0; i <= 5; i++) f.push(T0 + i * 60e3, { 'KRW-XRP': 1000, 'KRW-A': 500, 'KRW-BTC': 1e8 }, { 'KRW-XRP': (1000 + i * 100) * K, 'KRW-A': (1000 + i * 100) * K, 'KRW-BTC': i * 100 * K });
  const now = T0 + 6 * 60e3;
  f.push(now, { 'KRW-XRP': 1012, 'KRW-A': 505, 'KRW-BTC': 1.02e8 }, { 'KRW-XRP': (1500 + 400) * K, 'KRW-A': (1500 + 100) * K, 'KRW-BTC': 1000 * K });
  const x = f.info('KRW-XRP', now); assert.equal(x.p1, 1.2); assert.equal(x.vx, 4); assert.equal(x.v1, 4e7);
  assert.equal(f.info('KRW-A', now).vx, 1);
  const lead = m => ({ 'KRW-XRP': { bt1m: 0.2, gapPct: -0.5, usualGapPct: 0.1 } }[m] || null);
  const s = I.upSigs(f, lead, ['KRW-XRP', 'KRW-A', 'KRW-BTC'], now);
  assert.deepEqual(s.map(x => x.m), ['KRW-XRP']); assert.equal(s[0].src, 'upbit');
  assert.equal(I.imText(s[0], '리플'), '🎯 업비트 선행: 리플 1분 +1.2% · 거래량 4배 (빗썸 +0.2%) → 즉시 회의');
  assert.deepEqual(I.upSigs(f, () => ({ bt1m: 0.9, gapPct: -0.5, usualGapPct: 0.1 }), ['KRW-XRP'], now), [], '빗썸이 이미 따라옴');
  assert.deepEqual(I.upRows([{ market: 'KRW-A', trade_price: '5', acc_trade_price: 10 }, { market: 'KRW-B', trade_price: 0 }]), { px: { 'KRW-A': 5 }, acc: { 'KRW-A': 10 } });
  // 기록이 3분이 안 되거나 누적이 줄면(하루 기준 시각) 거래대금 배수는 모름 → 신호 없음
  const g = new I.ImFlow(); for (let i = 4; i >= 1; i--) g.push(now - i * 60e3, { 'KRW-A': 100 }, { 'KRW-A': (5 - i) * 1e8 }); g.push(now, { 'KRW-A': 102 }, { 'KRW-A': 50 });
  assert.equal(g.info('KRW-A', now).vx, null); assert.deepEqual(I.upSigs(g, () => null, ['KRW-A'], now), []);
});

test('🌏 바이낸스: 코인 1분 +0.8%↑ 인데 빗썸 아직 · BTC·ETH 는 +0.5%↑ 먼저 · 빗썸을 모르면 안 냄', () => {
  const f = new I.ImFlow(), now = T0 + 60e3;
  f.push(T0, { 'KRW-SOL': 100, 'KRW-ETH': 3000, 'KRW-BTC': 60000, 'KRW-DOGE': 1 });
  f.push(now, { 'KRW-SOL': 101, 'KRW-ETH': 3018, 'KRW-BTC': 60200, 'KRW-DOGE': 1.01 });
  const lead = m => ({ 'KRW-SOL': { bt1m: 0.1, gapPct: -0.6, usualGapPct: 0 }, 'KRW-ETH': { bt1m: 0 }, 'KRW-BTC': { bt1m: 0.3 } }[m] || null);
  const s = I.bnSigs(f, lead, ['KRW-SOL', 'KRW-ETH', 'KRW-BTC', 'KRW-DOGE'], now);
  assert.deepEqual(s.map(x => x.m), ['KRW-SOL', 'KRW-ETH'], 'SOL 1%/0.8 > ETH 0.6%/0.5');
  assert.equal(s.find(x => x.m === 'KRW-ETH').major, true);
  assert.ok(!s.some(x => x.m === 'KRW-BTC'), 'BTC +0.33% < 0.5%'); assert.ok(!s.some(x => x.m === 'KRW-DOGE'), '빗썸 모름');
  assert.match(I.imText(s[1], '이더리움'), /^🎯 바이낸스 선행: 이더리움 1분 \+0\.6% \(빗썸 0%\) · 큰 코인이 먼저 움직임 → 즉시 회의$/);
});

test('⚡ 실시간: 1분 안 저점 대비 +1%↑ (20초 넘게 · 3번↑ · 저점이 앞) · 보유/후보 표시 · 고리는 90초만', () => {
  const ring = [];
  I.rtPush(ring, 100, T0); I.rtPush(ring, 99, T0 + 10e3); I.rtPush(ring, 100.1, T0 + 30e3);
  assert.equal(I.rtMove(ring, T0 + 30e3), 1.11);
  assert.equal(I.rtMove([[T0, 99], [T0 + 5e3, 100.5], [T0 + 10e3, 101]], T0 + 10e3), null, '20초 안 됨');
  assert.equal(I.rtMove([[T0, 101], [T0 + 15e3, 100], [T0 + 30e3, 99]], T0 + 30e3), null, '내림');
  const s = I.rtSigs({ 'KRW-A': ring, 'KRW-B': [[T0, 100], [T0 + 30e3, 100.2], [T0 + 31e3, 100.3]] }, ['KRW-A', 'KRW-B', 'KRW-C'], new Set(['KRW-A']), T0 + 30e3);
  assert.deepEqual(s.map(x => [x.m, x.held, x.px]), [['KRW-A', true, 100.1]]);
  assert.match(I.imText(s[0], '에이'), /실시간 급변: 에이 1분 저점 대비 \+1\.11% \(보유\)/);
  I.rtPush(ring, 101, T0 + 200e3); assert.equal(ring.length, 1, '90초 지난 것은 버림');
});

test('📐 시완 가벼운 훑기: 자리 기대 ≥ 매수 강도 문턱 · 또는 장면 기대 ≥ 문턱 (평소보다 +) → 신호 · 미만이면 없음', () => {
  const bars = n => Array.from({ length: n }, (_, i) => ({ close: 100 + i * 0.01 }));
  const series = [{ market: 'KRW-A', bars: bars(10) }, { market: 'KRW-B', bars: bars(10) }, { market: 'KRW-C', bars: bars(10) }];
  const setupOf = (b, o) => ({ 'KRW-A': { id: 'pb', ev: 0.2 }, 'KRW-B': { id: 'pb', ev: 0.1 } }[o.market] || { id: null, ev: null });
  const sceneOf = (sc, m) => ({ 'KRW-B': { n: 40, ev: 0.3, baseEv: 0.05, pWin: 55 }, 'KRW-C': { n: 40, ev: 0.3, baseEv: 0.4 }, 'KRW-A': { n: 10, ev: 0.9, baseEv: 0 } }[m] || null);
  const r = I.scanRows(series, { floor: 0.15, su: true, analog: true, setupOf, sceneOf, scenesOf: () => ({}) });
  assert.deepEqual(r.map(x => [x.m, x.kind, x.ev]), [['KRW-B', 'scene', 0.3], ['KRW-A', 'su', 0.2]], 'C 는 평소보다 못함');
  assert.equal(I.scanRows(series, { floor: 0.35, su: true, analog: true, setupOf, sceneOf, scenesOf: () => ({}) }).length, 0, '문턱 올리면 없음');
  assert.equal(I.scanRows(series, { floor: 0.15, su: false, analog: false, setupOf, sceneOf }).length, 0, '둘 다 끔');
  assert.match(I.imText(r[1], '에이', 0.15), /^🎯 시완 자리: 에이 📐 .+ 기대 \+0\.2% \(문턱 \+0\.15%\) → 즉시 회의$/);
  assert.match(I.imText(r[0], '비', 0.15), /비슷한 장면 40번 기대 \+0\.3%/);
  assert.doesNotThrow(() => I.scanRows([{ market: 'KRW-X', bars: bars(300) }], { floor: 0.1 }), '진짜 계산도 안 터짐');
});

// ── 지킴 ──────────────────────────────────────────────────────────
test('🛡 지킴: 즉시 회의끼리 3분 · 1시간 8번 · 같은 코인 20분 (1% 넘게 움직이면 엶) · 줄은 하나 (5분 지나면 바꿈)', () => {
  const g = I.imBlank(T0), sig = (m, px = 100, src = 'rt') => ({ src, m, px });
  assert.equal(I.imGuard(g, sig('KRW-A'), T0).ok, true);
  I.imRecord(g, sig('KRW-A'), T0); assert.deepEqual(g.meet, { rt: 1 }); assert.equal(g.tot.meet, 1);
  assert.match(I.imGuard(g, sig('KRW-B'), T0 + 179e3).why, /3분 간격/);
  assert.equal(I.imGuard(g, sig('KRW-B'), T0 + 180e3).ok, true);
  assert.match(I.imGuard(g, sig('KRW-A', 100.9), T0 + 10 * 60e3).why, /같은 코인 20분/);
  assert.equal(I.imGuard(g, sig('KRW-A', 101.1), T0 + 10 * 60e3).ok, true, '1% 넘게 움직임');
  assert.equal(I.imGuard(g, sig('KRW-A', 98.8), T0 + 10 * 60e3).ok, false, '🔧 오름 신호는 내린 것은 안 셈');
  assert.equal(I.imGuard(g, sig('KRW-A', 98.8, 'setup'), T0 + 10 * 60e3).ok, true, '📐 자리는 내려도 1% 넘으면');
  assert.equal(I.imGuard(g, sig('KRW-A', 100), T0 + 20 * 60e3).ok, true, '20분 지남');
  const h = I.imBlank(T0); for (let i = 0; i < 8; i++) I.imRecord(h, sig(`KRW-${i}`), T0 + i * 4 * 60e3);
  assert.match(I.imGuard(h, sig('KRW-Z'), T0 + 32 * 60e3).why, /1시간 8번/);
  assert.equal(I.imGuard(h, sig('KRW-Z'), T0 + 60 * 60e3 + 1).ok, true, '첫 번째가 1시간 지나면 다시');
  // 줄
  const q = I.imBlank(T0);
  assert.equal(I.imQueue(q, sig('KRW-A'), T0), true); assert.equal(I.imQueue(q, sig('KRW-B'), T0 + 1000), false); assert.equal(q.q.sig.m, 'KRW-A');
  assert.equal(I.imQueue(q, sig('KRW-B'), T0 + IM.qMs + 1), true); assert.equal(q.q.sig.m, 'KRW-B');
  // 하루가 바뀌면 오늘 수는 0 · 누적은 그대로 · 2시간 넘은 기록은 버림
  S.save(IM.key, { day: '2026-12-21', meet: { rt: 3 }, buy: { rt: 1 }, log: [{ at: T0 - 3 * 3600e3, m: 'KRW-A', src: 'rt' }], tot: { meet: 3, buy: 1 } });
  const l = I.imLoad(T0); assert.deepEqual([l.meet, l.buy, l.log.length, l.tot.meet], [{}, {}, 0, 3]);
});

test('🎯 신호 코인 맨 앞: imFront · AI 직원이 보는 앞 5개 안 (기준에 닿을 때만 · 원래 순서 그대로 돌려줌)', () => {
  const P = n => Array.from({ length: n }, (_, i) => ({ market: `KRW-${i}`, name: `${i}` }));
  const ps = P(8);
  assert.deepEqual(I.imFront(ps, [{ market: 'KRW-6' }]).map(p => p.market).slice(0, 3), ['KRW-6', 'KRW-0', 'KRW-1']);
  assert.equal(I.imFront(ps, []), ps); assert.deepEqual(I.imFront(ps, [{ market: 'KRW-X' }]), ps);
  const q = I.imFront(ps, [{ market: 'KRW-7' }]); q[0].focus = true;
  const sub = A.aiPicksOf(q, null, 0, A.AI_PICKS);
  assert.equal(sub.length, 5); assert.equal(sub[0].market, 'KRW-7');
  // 🔧 검사: 점수 줄이 있으면 부른 코인도 기준에 닿을 수 있을 때만 맨 앞 · 못 닿으면 살 수 있는 후보 자리를 안 뺏음
  const ps2 = P(8); ps2[7].focus = true;
  const rows = ps2.map((p, i) => ({ p, best: i === 7 ? 1 : 10 - i }));
  assert.deepEqual(A.aiPicksOf(ps2, rows, 5, A.AI_PICKS).map(p => p.market), ['KRW-0', 'KRW-1', 'KRW-2', 'KRW-3', 'KRW-4'], '못 닿는 부른 코인은 뺌');
  const rows2 = ps2.map((p, i) => ({ p, best: i === 7 ? 5 : 10 - i }));
  assert.deepEqual(A.aiPicksOf(ps2, rows2, 5, A.AI_PICKS).map(p => p.market), ['KRW-0', 'KRW-1', 'KRW-2', 'KRW-3', 'KRW-7'], '닿으면 맨 앞 (점수 낮아도)');
  // 부른 코인 없으면 예전 그대로
  const ps3 = P(8), rows3 = ps3.map((p, i) => ({ p, best: 10 - i }));
  assert.deepEqual(A.aiPicksOf(ps3, rows3, 5, A.AI_PICKS).map(p => p.market), ['KRW-0', 'KRW-1', 'KRW-2', 'KRW-3', 'KRW-4']);
});

// ── 엔진 메서드 (가짜 엔진) ─────────────────────────────────────────
function eng(o = {}) {
  S.save(IM.key, null); // 엔진마다 새 기록
  const said = [], met = [];
  const self = {
    ...I.methods,
    cfg: { style: 'scalp', instantMeet: 'on', aiDailyBudgetKRW: 5000, upbit: true, binance: true, mode: 'dry', ...(o.cfg || {}) },
    st: { kill: false, positions: [], day: { aiKRW: 0 }, watch: { coins: [] }, waits: [], lastCycle: 0, pending: null, upBlock: {} },
    llm: { ready: true }, brakeLevel: 'normal', prices: {}, names: { 'KRW-XRP': '리플' }, busy: false,
    block: () => '', hourPaused: () => '', creditWait: () => false, ph: () => ({ phase: 'trade' }),
    log: t => said.push(t), save() {}, imScanAt: Infinity,
    earlyMeet: async x => { met.push(x); },
  };
  for (const [k, v] of Object.entries(o)) if (k !== 'cfg') self[k] = v;
  return { e: self, said, met };
}
const LEAD = (o = {}) => ({ info: () => ({ bt1m: 0, gapPct: -0.5, usualGapPct: 0, n: 9, ...o }), sane: x => Math.abs(x.usualGapPct) < 8 });
const rtSig = (e, m, now, held = false) => { (e.imRt ||= {})[m] = [[now - 40e3, 100], [now - 30e3, 99], [now, 100.5]]; if (!held) e.st.watch.coins.push({ m }); };

test('🎯 엔진: 실시간 신호 → 바로 회의 (매수 유형 instant · 신호 코인이 focus · 콘솔 한 줄 · 출처별 수)', async () => {
  mem.clear();
  const { e, met } = eng(); const now = T0;
  rtSig(e, 'KRW-XRP', now);
  const r = await e.imTick(e.ph(), true, now);
  assert.equal(r.m, 'KRW-XRP'); assert.equal(met.length, 1);
  assert.equal(met[0].kind, 'instant'); assert.deepEqual(met[0].focus.map(f => [f.market, f.name, f.im]), [['KRW-XRP', '리플', 'rt']]);
  assert.match(met[0].text, /^🎯 실시간 급변: 리플 1분 저점 대비 \+1\.52% \(후보\) → 즉시 회의$/);
  assert.equal(met[0].who, 'TAPE'); // 🔥 v226.5 후보 급변은 하준
  assert.deepEqual(S.load(IM.key).meet, { rt: 1 });
  assert.equal(await e.imTick(e.ph(), true, now + 60e3), null, '3분 간격');
  // 업비트 · 바이낸스 · 시완 신호도 같은 길 (우선: 업비트 → 바이낸스 → 실시간 → 시완)
  const b = eng(); b.e.imCand = [{ src: 'setup', kind: 'su', m: 'KRW-S', px: 10, ev: 0.3, id: 'pb', at: now }]; b.e.imFloor = 0.15;
  b.e.imUp = { h: [{ px: { 'KRW-U': 1 } }], info: () => ({ p1: 1, vx: 5, v1: 5e7 }) }; b.e.up = LEAD();
  await b.e.imTick(b.e.ph(), true, now); assert.equal(b.met[0].focus[0].market, 'KRW-U'); assert.equal(b.met[0].who, 'DIANA');
  b.e.imCand[0].at = now + 2 * 60e3; await b.e.imTick(b.e.ph(), true, now + 3 * 60e3); assert.equal(b.met[1].focus[0].market, 'KRW-S', '업비트 코인은 20분 쉼 → 다음 신호'); assert.match(b.met[1].text, /시완 자리.*문턱 \+0\.15%/);
  assert.deepEqual(b.met[1].focus[0].su, { id: 'pb', ev: 0.3 });
  const c = eng(); c.e.imBn = { h: [{ px: { 'KRW-ETH': 1 } }], info: () => ({ p1: 0.6 }) }; c.e.bn = LEAD();
  await c.e.imTick(c.e.ph(), true, now); assert.equal(c.met[0].focus[0].market, 'KRW-ETH'); assert.match(c.met[0].text, /바이낸스 선행/);
  // 오래된 시완 후보(2분 넘음)는 안 씀 · ⚙ 업비트 끔이면 업비트 신호 안 봄
  const d = eng({ cfg: { upbit: false } }); d.e.imCand = [{ src: 'setup', kind: 'su', m: 'KRW-S', px: 10, ev: 0.3, at: now - IM.candMs - 1 }];
  d.e.imUp = b.e.imUp; d.e.up = b.e.up;
  assert.equal(await d.e.imTick(d.e.ph(), true, now), null);
});

test('🎯 엔진: 보유 코인은 실시간 신호만 · 코인 막힘(업비트 공지·🛡)은 건너뜀', async () => {
  const now = T0;
  const { e, met } = eng();
  e.st.positions = [{ market: 'KRW-H', via: 'meet' }];
  e.imUp = { h: [{ px: { 'KRW-H': 1 } }], info: () => ({ p1: 2, vx: 9, v1: 5e7 }) }; e.up = LEAD();
  assert.equal(await e.imTick(e.ph(), true, now), null, '보유 코인 업비트 신호는 안 씀');
  rtSig(e, 'KRW-H', now, true);
  await e.imTick(e.ph(), true, now); assert.equal(met[0].focus[0].market, 'KRW-H'); assert.match(met[0].text, /\(보유\)/);
  const x = eng(); rtSig(x.e, 'KRW-B', now); x.e.st.upBlock = { 'KRW-B': now + 1e6 };
  assert.equal(await x.e.imTick(x.e.ph(), true, now), null);
  const y = eng({ block: (ph, m) => (m === 'KRW-B' ? '🛡 손실 코인 쿨다운' : '') }); rtSig(y.e, 'KRW-B', now);
  assert.equal(await y.e.imTick(y.e.ph(), true, now), null);
});

test('🎯 엔진: 회의 중·결재 대기·매수 중이면 하나만 줄 세워 끝나면 바로 · 5분 지난 줄은 버림', async () => {
  mem.clear();
  const now = T0;
  const { e, met, said } = eng(); rtSig(e, 'KRW-XRP', now); e.busy = true;
  assert.equal(await e.imTick(e.ph(), false, now), null); assert.equal(met.length, 0);
  assert.equal(e.imG(now).q.sig.m, 'KRW-XRP'); assert.match(said[0], /회의 끝나면 바로/);
  rtSig(e, 'KRW-B', now); await e.imTick(e.ph(), false, now); assert.equal(e.imG(now).q.sig.m, 'KRW-XRP', '줄은 하나');
  e.busy = false; e.imRt = {}; // 회의 끝 · 지금은 새 신호 없음
  await e.imTick(e.ph(), true, now + 30e3); assert.equal(met.length, 1); assert.equal(met[0].focus[0].market, 'KRW-XRP'); assert.equal(e.imG(now).q, null);
  // 결재 대기 · 매수 중도 줄
  const p = eng(); rtSig(p.e, 'KRW-A', now); p.e.st.pending = { market: 'KRW-Z' };
  await p.e.imTick(p.e.ph(), true, now); assert.equal(p.met.length, 0); assert.ok(p.e.imG(now).q);
  const b = eng(); rtSig(b.e, 'KRW-A', now); b.e.buyN = 1; await b.e.imTick(b.e.ph(), true, now); assert.equal(b.met.length, 0);
  // 5분 넘게 기다린 줄은 버림
  mem.clear();
  const o = eng(); rtSig(o.e, 'KRW-A', now); o.e.busy = true; await o.e.imTick(o.e.ph(), false, now);
  o.e.busy = false; o.e.imRt = {}; await o.e.imTick(o.e.ph(), true, now + IM.qMs + 1); assert.equal(o.met.length, 0); assert.equal(o.e.imG(now).q, null);
});

test('🎯 엔진: 절대 안 엶 — 새 매수 멈춤 · 서킷 브레이커 · 쉬는 시간 · 장 마감 · AI 예산 · 키 없음 · 매수 유형 쉼 · 코드 막힘 · ⚙ 끔 · 스윙 (줄도 버림)', async () => {
  const now = T0;
  const cases = [
    ['새 매수 멈춤', e => { e.st.kill = true; }],
    ['서킷 브레이커', e => { e.brakeLevel = 'stopped'; }],
    ['쉬는 시간', e => { e.hourPaused = () => '🕒 증명된 나쁜 시간대'; }],
    ['장 마감', e => { e.ph = () => ({ phase: 'closed' }); }],
    ['AI 예산', e => { e.st.day.aiKRW = 5000; }],
    ['AI 예산', e => { e.st.credit = true; }],
    ['AI 키 없음', e => { e.llm.ready = false; }],
    ['📅', e => { e.block = () => '📅 FOMC 전후 새 매수 쉼'; }],
    ['⚙ 꺼짐', e => { e.cfg.instantMeet = 'off'; }],
    ['', e => { e.cfg.style = 'swing'; }],
  ];
  for (const [w, f] of cases) {
    mem.clear();
    const { e, met } = eng(); rtSig(e, 'KRW-A', now); e.imG(now).q = { at: now, sig: { src: 'rt', m: 'KRW-B', px: 1 } };
    f(e);
    assert.equal(await e.imTick(e.ph(), true, now), null, w); assert.equal(met.length, 0, w);
    if (w) assert.ok((e.imWhy || '').includes(w.replace('📅', '📅')) || e.cfg.instantMeet === 'off' || e.cfg.style === 'swing', `${w}: ${e.imWhy}`);
    if (e.cfg.instantMeet !== 'off' && e.cfg.style === 'scalp') assert.equal(e.imG(now).q, null, `${w}: 줄도 버림`);
  }
  // 매수 유형 '즉시 회의'가 성적 나빠 쉬는 중이면 안 엶
  mem.clear(); S.save('entryOff', { instant: { until: now + 86400e3, why: '최근 8번 평균 -0.4%' } });
  const { e, met } = eng(); rtSig(e, 'KRW-A', now);
  assert.equal(await e.imTick(e.ph(), true, now), null); assert.equal(met.length, 0); assert.match(e.imWhy, /성적 나빠 쉼/);
  mem.clear();
});

test('🎯 엔진: 매수 수는 출처별로 한 번만 · 📋 현황판 한 줄 · 회의 중에도 업비트·바이낸스를 받음 · 받는 간격 10초', async () => {
  mem.clear();
  const now = T0, { e } = eng(); rtSig(e, 'KRW-XRP', now);
  await e.imTick(e.ph(), true, now);
  e.st.positions = [{ market: 'KRW-XRP', via: 'instant' }, { market: 'KRW-Q', via: 'meet' }];
  assert.equal(e.imBuys(now), 1); assert.equal(e.imBuys(now), 0, '한 번만');
  const g = e.imG(now); assert.deepEqual([g.buy, g.tot.buy], [{ rt: 1 }, 1]);
  const t = I.imBoardText(g, e.cfg, { why: '' });
  assert.equal(t, '🎯 즉시 회의 (오늘): 1번 (📐 시완 0 · 📈 업비트 0 · 🌏 바이낸스 0 · ⚡ 실시간 1 · 🌊 체결 강도 0 · 📊 거래대금 0) → 그 뒤 매수 1번 (⚡ 실시간 1) · 누적 1번 → 매수 1번');
  assert.match(I.imBoardText(g, e.cfg, { why: '새 매수 멈춤' }), /지금 안 엶: 새 매수 멈춤$/);
  assert.equal(I.imBoardText(g, { instantMeet: 'off' }), '🎯 즉시 회의: 꺼짐 (설정)');
  assert.equal(e.imLeadMs(15e3), 10e3); e.cfg.instantMeet = 'off'; assert.equal(e.imLeadMs(15e3), 15e3); e.cfg.instantMeet = 'on';
  e.busy = true; assert.equal(e.imBusyPoll({ phase: 'trade' }), true); e.busy = false; assert.equal(e.imBusyPoll({ phase: 'trade' }), false);
  e.st.kill = true; e.busy = true; assert.equal(e.imBusyPoll({ phase: 'trade' }), false);
  // 기록 넣기 (요청 0): 업비트 줄 · 바이낸스 달러 · 실시간 체결
  e.imUpPush(now, [{ market: 'KRW-A', trade_price: 10, acc_trade_price: 5 }]); assert.equal(e.imUp.h.at(-1).px['KRW-A'], 10);
  e.imBnPush(now, { 'KRW-BTC': 60000 }); assert.equal(e.imBn.h.at(-1).px['KRW-BTC'], 60000);
  e.imRtPush('KRW-A', 5, now); assert.deepEqual(e.imRt['KRW-A'], [[now, 5]]);
  e.cfg.instantMeet = 'off'; e.imRtPush('KRW-B', 5, now); assert.equal(e.imRt['KRW-B'], undefined, '끄면 기록도 안 함');
});

test('📐 엔진 훑기: 지난 스캔 코인 6개씩 돌아가며 (보유·BTC 뺌) · 장면 계산 · 결과는 시완 후보로', async () => {
  const calls = [];
  const bars = Array.from({ length: 200 }, (_, i) => ({ candle_date_time_kst: new Date(T0 - (200 - i) * 300e3 + 9 * 3600e3).toISOString().slice(0, 19), opening_price: 100, high_price: 101, low_price: 99, trade_price: 100 + Math.sin(i) , candle_acc_trade_price: 1e6, candle_acc_trade_volume: 1e4 }));
  const { e } = eng({ api: { candles: async (m, u, n) => { calls.push(m); return bars.slice().reverse(); } } });
  e.st.watch.coins = Array.from({ length: 9 }, (_, i) => ({ m: `KRW-C${i}` })).concat([{ m: 'KRW-BTC' }, { m: 'KRW-H' }]);
  e.st.positions = [{ market: 'KRW-H' }];
  const r = await e.imScan(T0);
  assert.ok(Array.isArray(r)); assert.deepEqual(calls, ['KRW-C0', 'KRW-C1', 'KRW-C2', 'KRW-C3', 'KRW-C4', 'KRW-C5', 'KRW-BTC'], '6개 + 장면용 BTC');
  calls.length = 0; await e.imScan(T0 + 90e3);
  assert.deepEqual(calls.slice(0, 6), ['KRW-C6', 'KRW-C7', 'KRW-C8', 'KRW-C0', 'KRW-C1', 'KRW-C2']);
  assert.equal(e.imScanning, false); assert.ok(Number.isFinite(e.imFloor));
  for (const c of e.imCand) { assert.equal(c.src, 'setup'); assert.equal(c.at, T0 + 90e3); }
  // 엔진 5초 점검이 1분 반마다·회의 1분 뒤부터·안 바쁠 때만 훑기 시작
  const { e: f } = eng({ api: { candles: async () => [] } }); f.imScanAt = 0; f.st.watch.coins = [{ m: 'KRW-A' }];
  f.st.lastCycle = T0 - 30e3; await f.imTick(f.ph(), true, T0); assert.equal(f.imScanAt, 0, '회의 1분 안');
  f.st.lastCycle = T0 - 61e3; await f.imTick(f.ph(), true, T0); assert.equal(f.imScanAt, T0);
  await f.imTick(f.ph(), true, T0 + 60e3); assert.equal(f.imScanAt, T0, '1분 반 안');
});

test('🎯 엔진 연결: 진짜 엔진에 붙음 · 체결 기록 · 업비트·바이낸스 기록 · 회의 후보 맨 앞 · 매수 유형 이름', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  Object.assign(e.cfg, { style: 'scalp', instantMeet: 'on' });
  e.st.positions = [];
  assert.equal(typeof e.imTick, 'function'); assert.equal(typeof e.imScan, 'function');
  e.onRtTick({ market: 'KRW-A', price: 100, at: Date.now() }); assert.equal(e.imRt['KRW-A'].length, 1);
  assert.equal(J.ENTRY_LABEL.instant, '🎯 즉시 회의');
  const eng0 = read('app/js/engine.js'), w = read('app/js/engine-watch.js');
  assert.match(eng0, /imGo = await this\.imTick\?\.\(ph, free, Date\.now\(\), due\)/);
  assert.match(eng0, /if \(imGo\) \{[^}]*\} else if \(free && due\) await this\.cycle\(\);/);
  assert.match(eng0, /if \(this\.via === 'instant'\) snap\.picks = imFront\(snap\.picks, this\.focus\);/);
  assert.match(eng0, /this\.imLeadMs\?\.\(UPBIT\.everySec \* 1e3\)/); assert.match(eng0, /this\.imLeadMs\?\.\(BINANCE\.everySec \* 1e3\)/);
  assert.match(w, /this\.imUpPush\?\.\(now, j\)/); assert.match(w, /this\.imBnPush\?\.\(now, usd\)/);
  assert.equal(S.DEFAULT_SETTINGS.instantMeet, 'on'); assert.deepEqual(I.IM_MODES, ['on', 'off']);
});

test('📦 v198: SW pt-v198 + instant.js · ⚙ instantMeet (켬 기본 · 화면 칸) · 📋 현황판 줄 · README', () => {
  const sw = read('app/sw.js'); assert.match(sw, /^const V = 'pt-v228.261';$/m); assert.match(sw, /'js\/instant\.js'/);
  assert.match(read('app/index.html'), /<select name="instantMeet"><option value="on">/);
  const main = read('app/js/main.js'); assert.match(main, /c\.instantMeet = f\.elements\.instantMeet\.value === 'off' \? 'off' : 'on'/); assert.match(main, /rtBoardHtml\(\) \+ imBoardHtml\(\)/);
  assert.match(read('app/js/settingsui.js'), /instantMeet: \['rules', '🎯 즉시 회의'/);
  const md = read('app/README.md'); assert.match(md, /## 🎯 v198 즉시 회의/); assert.match(md, /서비스 워커 `pt-v198`/); assert.match(md, /→ 즉시 회의/);
});
