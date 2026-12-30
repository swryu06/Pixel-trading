// 📈 v225.6 급등 코드 민재 점수 두 개 (기본 · 배운 무게) 따로 증명
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const H = await import('../../app/js/hunt.js');
const T = await import('../../app/js/huntaro.js');
const TL = await import('../../app/js/tarolearn.js');
const { TARO_RULES, TARO_NEW } = await import('../../app/js/codecrew.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

function hunter(now, o = {}) {
  const said = [], buys = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, deskMode: 'auto', deskMaxOpen: 3, huntTight: 'off', /* 🔥🔒 v228.211 새 거름은 v228211 시험에서 */ ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px, plan) => { buys.push({ m, krw, px, plan }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  e.dkS = { coins: [], pins: [], prof: {}, cand: [], days: {}, selAt: now, hist: [], since: {} };
  e.huS = { hot: [{ m: 'KRW-H', at: now - 10 * 60e3, base: 1e7, x: 5, r10: 1, lowAt: 0, px0: 1000 }], cool: {}, hist: [], days: {}, rows: [], open: [], mig: 1, ...(o.hs || {}) };
  e.prices = { 'KRW-H': 1005 }; e.pxAt = { 'KRW-H': { at: now } }; e.dkWarn = { at: now, set: new Set() };
  const f = [];
  for (let k = 8 * 60; k > 60; k -= 10) f.push({ t: now - k * 1e3, v: 1.7e5, b: k % 20 ? 1 : 0, p: 1000 });
  for (let i = 0; i < 10; i++) f.push({ t: now - 55e3 + i * 5e3, v: 2e5, b: 1, p: 1004 });
  f.push({ t: now - 30e3, v: 1e5, b: 0, p: 1004 }, { t: now - 20e3, v: 1e5, b: 0, p: 1004 });
  e.huFl = { 'KRW-H': f.sort((a, b) => a.t - b.t) };
  const units = Array.from({ length: 5 }, (_, i) => ({ ask_price: 1005 + i, bid_price: 1004 - i, ask_size: 1000, bid_size: 1000 }));
  e.api = { ticker: async () => [], warnings: async () => [], orderbook: async () => [{ market: 'KRW-H', orderbook_units: units }],
    candles: async () => { const out = []; for (let k = 60; k >= 1; k--) { const at = now - k * 60e3, c = 990 + (60 - k) * 0.25; out.push({ candle_date_time_kst: new Date(at + 9 * 3600e3).toISOString().slice(0, 19), opening_price: c - 0.5, high_price: c + 1, low_price: k <= 6 ? 995 : c - 5, trade_price: c, candle_acc_trade_volume: 1000, candle_acc_trade_price: 1000 * c }); } return out; } };
  return { e, said, buys };
}
// 배운 무게 (규칙 ×2 · 새 입력 0)
const W = { w: Object.fromEntries([...TARO_RULES.map(k => [k, 2]), ...TARO_NEW.map(k => [k, 0])]), mu: Object.fromEntries(TARO_NEW.map(k => [k, 0])), mix: 0.6 };
const G = (B = { st: 'shadow' }, L = { st: 'shadow' }) => { const g = { B, L, use: '' }; g.use = T.huntTaroUse(g); return g; };
// 그림자 줄: 점수 kB(기본)·kL(배운 무게) 중 좋은 쪽 f 로 결과
const good = (tc, i) => (tc >= 0.5 ? 0.6 + (i % 4) * 0.05 : -0.5 - (i % 3) * 0.05);
const rows2 = (n, fB, fL, net) => Array.from({ length: n }, (_, i) => { const a = [1, -1, 0.5, -0.5, 1.5][i % 5], b = [-1, 1, 0.5, 1.5, -0.5][i % 5]; return { t: 1.7e12 + i * 31 * 60e3, m: `KRW-${i % 3}`, ok: 1, tcB: fB(a, b), tcL: fL(a, b), net: net(a, b, i), win: 0 }; });

test('📈 v225.6 점수 두 개: 기본 · 배운 무게 (맞춘 무게 없으면 null) · 그림자·보유·거래 모두', async () => {
  mem.clear(); S.save('journal', []); TL._resetTaroLearn();
  assert.equal(TL.taroLearnW(), null, '자료 없으면 맞춘 무게 없음');
  const now = Date.now();
  const a = hunter(now); a.e.huTL = { at: now, K: null, W: null };
  const r = await a.e.huntEval('KRW-H', now);
  assert.ok(r?.pos, JSON.stringify(r?.no || r));
  assert.ok(Number.isFinite(r.pos.hu.tcB)); assert.equal(r.pos.hu.tcL, null); assert.ok(!('tc' in r.pos.hu), '새 거래는 두 칸만');
  const sh = a.e.huntS().open[0]; assert.ok(Number.isFinite(sh.tcB)); assert.equal(sh.tcL, null); assert.ok(!('tc' in sh));
  // 맞춘 무게가 있으면 (회의에 안 써도) 배운 무게 점수도
  const b = hunter(now); b.e.huTL = { at: now, K: null, W };
  const r2 = await b.e.huntEval('KRW-H', now);
  assert.ok(Number.isFinite(r2.pos.hu.tcB) && Number.isFinite(r2.pos.hu.tcL), JSON.stringify(r2.pos.hu));
  assert.ok(Number.isFinite(b.e.huntS().open[0].tcL)); assert.ok(Number.isFinite(b.e.huntS().hot[0].tcL));
  assert.equal(T.huntTaroScore(Array.from({ length: 60 }, (_, i) => ({ at: 1.8e12 - (60 - i) * 60e3, o: 1000 + i, h: 1001 + i, l: 999 + i, c: 1000 + i, v: 100, val: 1e5 })), { L: W })?.s != null, true);
  // 그림자 줄로 넘어갈 때 두 칸 · 증명용 줄 수 따로
  const hs = b.e.huntS(); hs.open = [{ at: now - 40 * 60e3, m: 'KRW-H', st: 'done', net: 0.4, ok: 1, tcB: 1, tcL: null }, { at: now - 40 * 60e3, m: 'KRW-I', st: 'done', net: 0.4, ok: 1, tcB: 0.5, tcL: 1 }];
  b.e.huntStep(now); assert.deepEqual(hs.tgn, { B: 2, L: 1 }); assert.equal(hs.rows.at(-2).tcL, null); assert.equal(hs.rows.at(-1).tcL, 1);
  // 거래 기록 (engine): 두 칸 · 관문 점수
  assert.match(read('app/js/engine.js'), /tcB: pos\.hu\.tcB/); assert.match(read('app/js/engine.js'), /tg: pos\.hu\.tg/);
});

test('📈 v225.6 따로 증명: 기본만 맞으면 기본만 · 둘 다면 뒤 시험 거른 쪽 평균이 높은 것', () => {
  // 결과는 기본 점수를 따름 · 배운 무게 점수는 거꾸로
  const R1 = rows2(40, a => a, (a, b) => b, (a, b, i) => good(a, i));
  const hs = { rows: R1, tgs: G(), tgn: { B: 40, L: 40 } };
  const c = T.huntTaroJudge(hs, [], 'live', 1e12);
  assert.equal(hs.tgs.B.st, 'proven'); assert.equal(hs.tgs.L.st, 'shadow'); assert.equal(c.use, 'B'); assert.equal(hs.tgs.use, 'B');
  assert.ok(Number.isFinite(hs.tgs.B.wm) && hs.tgs.B.pf.wm === hs.tgs.B.wm);
  assert.match(T.huntTaroText({}, hs), /^📈 민재 차트 \(기본\) 증명됨 \(기준 [+-]?[\d.]+점\) · \(배운 무게\) 40묶음 아직 증명 안 됨 · 관문: 기본 \(기준 [+-]?[\d.]+점\)$/);
  // 관문은 기본 점수로만 (배운 무게 점수 낮아도 안 막음)
  assert.equal(T.huntTaroBlock({}, hs, { B: 1.5, L: -2 }), ''); assert.equal(T.huntTaroBlock({}, hs, { B: -2, L: 2 }), '📈 민재 차트 낮음');
  assert.equal(T.huntTaroGateOn({}, hs), 'B'); assert.equal(T.huntTaroGateOn({ huntTaro: 'shadow' }, hs), '');
  // 둘 다 증명 → wm 높은 쪽
  assert.equal(T.huntTaroUse({ B: { st: 'proven', thr: 0.5, wm: 0.3 }, L: { st: 'proven', thr: 0, wm: 0.5 } }), 'L');
  assert.equal(T.huntTaroUse({ B: { st: 'proven', thr: 0.5, wm: 0.5 }, L: { st: 'proven', thr: 0, wm: 0.5 } }), 'B', '같으면 기본');
  assert.equal(T.huntTaroUse({ B: { st: 'shadow' }, L: { st: 'proven', thr: 0, wm: 0.1 } }), 'L');
  const hL = { rows: R1, tgs: G({ st: 'shadow' }, { st: 'proven', thr: 1, wm: 0.4 }) };
  assert.equal(hL.tgs.use, 'L'); assert.equal(T.huntTaroBlock({}, hL, { B: 2, L: 0.5 }), '📈 민재 차트 낮음'); assert.equal(T.huntTaroBlock({}, hL, { B: -2, L: null }), '', '관문 점수 모르면 안 막음');
  assert.match(T.huntTaroText({}, hL), /관문: 배운 무게 \(기준 \+1점\)$/);
  // 결과가 배운 무게를 따르면 배운 무게만 증명
  const R2 = rows2(40, a => a, (a, b) => b, (a, b, i) => good(b, i));
  const h2 = { rows: R2, tgs: G(), tgn: { B: 40, L: 40 } }; T.huntTaroJudge(h2, [], 'live', 1e12);
  assert.equal(h2.tgs.L.st, 'proven'); assert.equal(h2.tgs.B.st, 'shadow'); assert.equal(h2.tgs.use, 'L');
  // 둘 다 맞으면 둘 다 증명 · 관문은 wm 높은 쪽
  const R3 = rows2(40, a => a, a => a, (a, b, i) => good(a, i));
  const h3 = { rows: R3, tgs: G(), tgn: { B: 40, L: 40 } }; T.huntTaroJudge(h3, [], 'live', 1e12);
  assert.equal(h3.tgs.B.st, 'proven'); assert.equal(h3.tgs.L.st, 'proven'); assert.equal(h3.tgs.use, 'B', '같은 wm → 기본');
});

test('📈 v225.6 운 거르기: t ≥ 2.0 (1.5 로는 통과하던 것도 떨어짐)', () => {
  assert.equal(T.HT.tMin, 2);
  // 잡음 섞인 줄을 여러 씨앗으로 만들어 t 1.5~2 사이를 찾음
  let found = null;
  for (let seed = 1; seed < 400 && !found; seed++) {
    let x = seed; const rnd = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
    const R = Array.from({ length: 40 }, (_, i) => { const tc = [1, -1, 0.5, -0.5, 1.5][i % 5]; return { t: 1.7e12 + i * 31 * 60e3, m: `KRW-${i % 3}`, ok: 1, tcB: tc, net: (tc >= 0.5 ? 0.15 : -0.2) + (rnd() - 0.5) * 1.6 }; });
    const p15 = T.huntTaroProof(R, { ...T.HT, tMin: 1.5 }), p2 = T.huntTaroProof(R);
    if (p15.ok && !p2.ok) found = { p15, p2 };
  }
  assert.ok(found, 't 1.5~2 사이 예를 찾음');
  assert.match(found.p2.why, /t [\d.]+ < 2/); assert.ok(found.p2.t >= 1.5 && found.p2.t < 2);
});

test('📈 v225.6 예전 줄 옮기기: 학습 안 쓰는 중 → 기본 · 쓰는 중 → 둘 다에서 뺌 · tc 는 그대로 · 예전 관문은 바로 t ≥ 2 로 다시 판정', () => {
  const old = () => ({ rows: [{ t: 1, m: 'a', ok: 1, tc: 1, net: 0.2 }, { t: 2, m: 'a', ok: 1, tc: null, net: 0.1 }, { t: 3, m: 'b', ok: 0, tc: -1, net: -0.1 }], open: [{ at: 4, m: 'c', tc: 0.5 }], tgN: 1, tg: { st: 'proven', thr: 0.5, j: 30, on: 9 } });
  const a = old(); assert.equal(T.huntTaroMig(a, false), true); assert.equal(T.huntTaroMig(a, false), false, '한 번만');
  assert.equal(a.tgOld, 'B'); assert.deepEqual(a.rows.map(r => r.tcB), [1, null, -1]); assert.deepEqual(a.rows.map(r => r.tc), [1, null, -1], 'tc 그대로');
  assert.equal(a.open[0].tcB, 0.5); assert.deepEqual(a.tgn, { B: 1, L: 0 }); assert.ok(!('tg' in a) && !('tgN' in a));
  assert.equal(a.tgs.B.st, 'proven'); assert.equal(a.tgs.B.thr, 0.5); assert.ok(!('j' in a.tgs.B), '다음 판정에서 바로 다시'); assert.equal(a.tgs.use, 'B', '다시 판정 전까지 예전 관문 그대로 (안 풂)');
  assert.equal(T.tcRows(a.rows, 0, 'B').length, 1); assert.equal(T.tcRows(a.rows, 0, 'L').length, 0);
  const b = old(); T.huntTaroMig(b, true);
  assert.equal(b.tgOld, 'skip'); assert.ok(b.rows.every(r => !('tcB' in r) && 'tc' in r)); assert.deepEqual(b.tgn, { B: 0, L: 0 }); assert.equal(b.tgs.B.st, 'shadow');
  assert.equal(b.tgs.L.st, 'proven'); assert.equal(b.tgs.L.legacy, 1); assert.equal(b.tgs.use, 'L', '학습 쓰는 중 예전 관문 → 배운 무게 관문 (끄지 않음)');
  assert.equal(T.tcRows(b.rows, 0, 'B').length, 0, '섞였을 수 있는 예전 점수는 안 셈');
  // 옮긴 뒤 끝나는 예전 그림자도 같은 규칙
  assert.deepEqual(T.tcRowOf({ tc: 1, tw: 'x' }, { tgOld: 'B' }), { tc: 1, tcB: 1, tw: 'x' }); assert.deepEqual(T.tcRowOf({ tc: 1 }, { tgOld: 'skip' }), { tc: 1 });
  assert.deepEqual(T.tcRowOf({ tcB: 1, tcL: null }, {}), { tcB: 1, tcL: null }); assert.deepEqual(T.tcRowOf({}, {}), {});
  // 엔진: 폰 저장 학습 상태로 정함
  mem.clear(); S.save('taroLearn', { on: true });
  const { e } = hunter(Date.now(), { hs: { rows: [{ t: 1, m: 'a', ok: 1, tc: 1, net: 0.2 }], tgN: 1 } });
  assert.equal(e.huntTg().tgOld, 'skip'); assert.equal(e.huDirty, true);
  mem.clear();
  const { e: e2 } = hunter(Date.now(), { hs: { rows: [{ t: 1, m: 'a', ok: 1, tc: 1, net: 0.2 }], tgN: 1 } });
  assert.equal(e2.huntTg().tgOld, 'B'); assert.equal(e2.huntS().rows[0].tcB, 1);
});

test('📈 v225.6 엔진: 배운 무게로 관문 → 그 점수로 막고 거래에 tg L · 말에 어느 점수인지', async () => {
  mem.clear(); S.save('journal', []);
  const now = Date.now();
  const { e, buys, said } = hunter(now, { hs: { tgs: G({ st: 'shadow' }, { st: 'proven', thr: 2, wm: 0.3, j: 40, on: now - 1e3 }), tgn: { B: 0, L: 40 } } });
  e.huTL = { at: now, K: null, W }; const hits = []; e.fnLaneHit = (l, k, w) => hits.push(w);
  const r = await e.huntEval('KRW-H', now);
  assert.equal(buys.length, 0, JSON.stringify(r)); assert.equal(r.why, '📈 민재 차트 낮음'); assert.ok(said.some(s => /\(배운 무게\) < 기준 2점 → 안 삼/.test(s)), said.join('\n'));
  // 배운 무게 점수 없으면 (맞춘 무게 없음) 안 막음 · tn
  const x = hunter(now, { hs: { tgs: G({ st: 'shadow' }, { st: 'proven', thr: 2, wm: 0.3, j: 40, on: now - 1e3 }), tgn: { B: 0, L: 40 } } });
  x.e.huTL = { at: now, K: null, W: null };
  const r2 = await x.e.huntEval('KRW-H', now); assert.equal(x.buys.length, 1, JSON.stringify(r2?.no || r2)); assert.equal(r2.pos.hu.tn, 1); assert.ok(!r2.pos.hu.tg);
  // 기준 넘으면 삼 · tg 'L'
  const y = hunter(now, { hs: { tgs: G({ st: 'shadow' }, { st: 'proven', thr: -2, wm: 0.3, j: 40, on: now - 1e3 }), tgn: { B: 0, L: 40 } } });
  y.e.huTL = { at: now, K: null, W };
  const r3 = await y.e.huntEval('KRW-H', now); assert.equal(y.buys.length, 1); assert.equal(r3.pos.hu.tg, 'L');
  // 증명 바뀌면 말 (점수마다 · 관문 점수)
  const z = hunter(1.9e12, { hs: { rows: rows2(40, a => a, (a, b) => b, (a, b, i) => good(b, i)), tgs: G(), tgn: { B: 40, L: 40 } } });
  const c = z.e.huntTaroTick([], 1.9e12); assert.equal(c.use, 'L');
  assert.ok(z.said.some(s => /민재 차트 \(배운 무게\) 증명됨/.test(s)) && z.said.some(s => /관문: 배운 무게 점수 \(기준 [+-]?[\d.]+점\) → 켬/.test(s)), z.said.join('\n'));
  // 화면: 하준 카드 · 일 게시판
  const html = H.huntCardHtml({ cfg: { mode: 'live' }, hs: { hot: [], rows: [], days: {}, tgs: G({ st: 'proven', thr: 0.5, wm: 0.2 }) }, trades: [], now });
  assert.match(html, /📈 민재 차트 \(기본\) 증명됨 \(기준 \+0\.5점\) · \(배운 무게\) 0\/30 · 관문: 기본 \(기준 \+0\.5점\)/);
  const { JOBS } = await import('../../app/js/jobs.js'); assert.ok(JOBS.TARO.devices.includes('huntTaro'));
  assert.match(read('app/README.md'), /v225\.6 급등 코드 민재 점수 두 개/);
  assert.ok(!/claude-|opus|sonnet|haiku|https?:/i.test(read('app/js/huntaro.js')), '모델·주소 없음');
});

test('🔧 v225.6 검사: 예전 관문 안 풂 (학습 쓰는 중 → L legacy) · 0.25 단위 예전 점수는 뺌 · 판정 기본은 조심 쪽', () => {
  // (a) 학습 쓰는 중 + 예전 증명된 관문 → L legacy · 30묶음 전엔 그대로 · 막음
  const hs = { rows: [{ t: 1, m: 'a', ok: 1, tc: 0.75, net: 0.2 }], open: [], tg: { st: 'proven', thr: 0.5, j: 30, on: 9 } };
  T.huntTaroMig(hs, true);
  assert.equal(hs.tgs.use, 'L'); assert.equal(T.huntTaroGateOn({}, hs), 'L');
  assert.equal(T.huntTaroBlock({}, hs, { B: 0, L: 0.25 }), '📈 민재 차트 낮음');
  assert.equal(T.huntTaroBlock({}, hs, { B: 0, L: null }), '📈 민재 차트 낮음', '배운 무게 점수 없으면 기본 점수를 예전 기준에');
  assert.deepEqual(T.huntTaroPick({}, hs, { B: 1, L: null }), { k: 'L', v: 1, thr: 0.5, by: 'B' });
  assert.equal(T.huntTaroBlock({}, hs, { B: null, L: null }), '');
  hs.tgn.L = 29; assert.equal(T.huntTaroJudge(hs, [], 'live', 1e12), null); assert.equal(hs.tgs.L.st, 'proven', '30묶음 전엔 그대로');
  // (b) 0.25 단위 예전 tc → 학습 안 쓰는 중이어도 skip (기본으로 안 붙임)
  const q = { rows: [{ t: 1, m: 'a', ok: 1, tc: 0.75, net: 0.2 }, { t: 2, m: 'a', ok: 1, tc: 1, net: 0.2 }], open: [], tg: { st: 'proven', thr: 0.5 } };
  T.huntTaroMig(q, false); assert.equal(q.tgOld, 'skip'); assert.ok(q.rows.every(r => !('tcB' in r))); assert.equal(q.tgs.use, 'L');
  assert.deepEqual(T.tcRowOf({ tc: 0.25 }, { tgOld: 'B' }), { tc: 0.25 }, '0.25 단위는 기본으로 안 붙임');
  // 판정이 옮기지 않은 상태로 불리면 조심 쪽
  const u = { rows: [{ t: 1, m: 'a', ok: 1, tc: 1, net: 0.2 }], open: [] }; T.huntTaroJudge(u, [], 'live', 1e12); assert.equal(u.tgOld, 'skip');
  // 기본으로 옮긴 예전 관문: 옮길 때 한 번 t ≥ 2 판정 → wm (줄 충분하면)
  const R1 = rows2(40, a => a, () => null, (a, b, i) => good(a, i)).map(({ tcB, tcL, ...r }) => ({ ...r, tc: tcB }));
  const w = { rows: R1, open: [], tg: { st: 'proven', thr: 0.5 } }; T.huntTaroMig(w, false);
  assert.equal(w.tgs.B.st, 'proven'); assert.ok(Number.isFinite(w.tgs.B.wm)); assert.equal(w.tgs.B.j, 40);
});

test('🔧 v225.6 검사: 관문 점수 없으면 다른 증명 점수로 · 되돌리기 실전 tg:1 은 기본만 · 점수는 그때 값 그대로', () => {
  // (c) use L · tcL null · B 증명 → B 로 막음
  const g = { tgs: G({ st: 'proven', thr: 0.5, wm: 0.1 }, { st: 'proven', thr: 0, wm: 0.4 }) };
  assert.equal(g.tgs.use, 'L');
  assert.equal(T.huntTaroBlock({}, g, { B: 0, L: null }), '📈 민재 차트 낮음');
  assert.deepEqual(T.huntTaroPick({}, g, { B: 1, L: null }), { k: 'B', v: 1, thr: 0.5, by: 'B' });
  assert.equal(T.huntTaroBlock({ huntTaro: 'shadow' }, g, { B: 0, L: null }), '');
  // (e) 예전 tg:1 은 B 실전에만 · L 거래는 B 에 안 섞임
  const tr = (pct, tg, i) => ({ via: 'hunt', mode: 'live', at: new Date(2e12 + i * 60e3).toISOString(), pct, hu: { tg } });
  const Ts = [...Array.from({ length: 20 }, (_, i) => tr(-0.2, 1, i)), ...Array.from({ length: 20 }, (_, i) => tr(0.5, 'L', 30 + i))];
  assert.equal(T.gatedTrades(Ts, 'live', 0, 'B').length, 20); assert.equal(T.gatedTrades(Ts, 'live', 0, 'L').length, 20);
  assert.ok(T.gatedTrades(Ts, 'live', 0, 'L').every(t => t.hu.tg === 'L'));
  const h = { rows: [], tgs: G({ st: 'proven', thr: 0.5, wm: 0.1, on: 1, j: 0 }, { st: 'proven', thr: 0, wm: 0.4, on: 1, j: 0 }), tgn: { B: 0, L: 0 }, tgOld: 'B' };
  const c = T.huntTaroJudge(h, Ts, 'live', 3e12);
  assert.equal(h.tgs.B.st, 'shadow', '예전 tg:1 실전 합계 < 0 → B 되돌림'); assert.equal(h.tgs.L.st, 'proven'); assert.equal(c.use, 'L');
  // (d) 무게가 바뀌어도 이미 적은 줄 점수·증명은 그대로 (다시 계산 안 함)
  const R = rows2(40, a => a, (a, b) => b, (a, b, i) => good(b, i)).map(r => ({ ...r, tlv: 'v1' }));
  const before = JSON.stringify(T.huntTaroProof(R, T.HT, 0, 'L'));
  TL._resetTaroLearn(); mem.clear(); S.save('taroLearn', { on: true, w: W.w, mu: W.mu, mix: 0.9 });
  assert.equal(JSON.stringify(T.huntTaroProof(R, T.HT, 0, 'L')), before); assert.equal(T.huntTaroProof(R, T.HT, 0, 'L').nv, 1);
  assert.deepEqual(T.tcRowOf({ tcB: 1, tcL: 0.75, tlv: 'v1' }, {}), { tcB: 1, tcL: 0.75, tlv: 'v1' });
  assert.deepEqual(T.tcRowOf({ tcB: 1, tcL: null, tlv: 'v1' }, {}), { tcB: 1, tcL: null });
  // 점수 두 개 한 번에 = 따로 계산
  const bars = Array.from({ length: 60 }, (_, i) => ({ at: 1.8e12 - (60 - i) * 60e3, o: 1000 + i, h: 1001 + i, l: 999 + i, c: 1000 + i, v: 100, val: 1e5 }));
  const two = T.huntTaroScore2(bars, { W });
  assert.deepEqual(two.B, T.huntTaroScore(bars)); assert.deepEqual(two.L, T.huntTaroScore(bars, { L: W }));
  assert.equal(T.huntTaroScore2(bars).L, null); assert.ok(T.tlvOf(W) && T.tlvOf(W) === T.tlvOf({ ...W })); assert.notEqual(T.tlvOf(W), T.tlvOf({ ...W, mix: 0.5 }));
  // (f) 화면: 둘 다 증명 · ⚙ 그림자만
  const hs2 = { rows: [], tgs: G({ st: 'proven', thr: 0.5, wm: 0.1 }, { st: 'proven', thr: 1, wm: 0.4 }) };
  assert.equal(T.huntTaroText({ huntTaro: 'shadow' }, hs2), '📈 민재 차트 (기본) 증명됨 (기준 +0.5점) · (배운 무게) 증명됨 (기준 +1점) · 관문: 배운 무게 (기준 +1점) · ⚙ 그림자만 · 안 막음');
});

test('🔧 v225.6 검사: 엔진 · 배운 무게 관문인데 배운 무게 점수 없으면 증명된 기본으로 막고 tg B · 그림자 줄에 무게 판', async () => {
  mem.clear(); S.save('journal', []);
  const now = Date.now();
  const x = hunter(now, { hs: { tgs: G({ st: 'proven', thr: 2, wm: 0.1, j: 40, on: now - 1e3 }, { st: 'proven', thr: -2, wm: 0.3, j: 40, on: now - 1e3 }), tgn: { B: 40, L: 40 } } });
  x.e.huTL = { at: now, K: null, W: null };
  const r = await x.e.huntEval('KRW-H', now); assert.equal(x.buys.length, 0, JSON.stringify(r?.no || r)); assert.equal(r.why, '📈 민재 차트 낮음');
  const y = hunter(now, { hs: { tgs: G({ st: 'proven', thr: -2, wm: 0.1, j: 40, on: now - 1e3 }, { st: 'proven', thr: 2, wm: 0.3, j: 40, on: now - 1e3 }), tgn: { B: 40, L: 40 } } });
  y.e.huTL = { at: now, K: null, W: null };
  const r2 = await y.e.huntEval('KRW-H', now); assert.equal(y.buys.length, 1, JSON.stringify(r2?.no || r2)); assert.equal(r2.pos.hu.tg, 'B'); assert.ok(!r2.pos.hu.tn);
  const z = hunter(now); z.e.huTL = { at: now, K: null, W };
  await z.e.huntEval('KRW-H', now); assert.equal(z.e.huntS().open[0].tlv, T.tlvOf(W));
});
