// 📈 v225.2 급등 매수에 코드 민재 (그림자 → 증명되면 관문) · v225.6: 점수 두 개(tcB·tcL) · t ≥ 2 · hs.tgs 로 고침
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const H = await import('../../app/js/hunt.js');
const T = await import('../../app/js/huntaro.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

function engine(o = {}) {
  const said = [], buys = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, deskMode: 'auto', deskMaxOpen: 3, huntTight: 'off', /* 🔥🔒 v228.211 새 거름은 v228211 시험에서 */ ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px, plan) => { buys.push({ m, krw, px, plan }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  return { e, said, buys };
}
const hotOf = (now, o = {}) => ({ m: 'KRW-H', at: now - 10 * 60e3, base: 1e7, x: 5, r10: 1, lowAt: 0, px0: 1000, ...o });
function hunter(now = Date.now(), o = {}) {
  const r = engine(o); const { e } = r;
  e.dkS = { coins: [], pins: [], prof: {}, cand: [], days: {}, selAt: now, hist: [], since: {} };
  e.huS = { hot: [hotOf(now)], cool: {}, hist: [], days: {}, rows: [], open: [], mig: 1, ...(o.hs || {}) };
  e.prices = { 'KRW-H': 1005 }; e.pxAt = { 'KRW-H': { at: now } }; e.dkWarn = { at: now, set: new Set() };
  return r;
}
function tape(now) {
  const f = [];
  for (let k = 8 * 60; k > 60; k -= 10) f.push({ t: now - k * 1e3, v: 1.7e5, b: k % 20 ? 1 : 0, p: 1000 });
  for (let i = 0; i < 10; i++) f.push({ t: now - 55e3 + i * 5e3, v: 2e5, b: 1, p: 1004 });
  f.push({ t: now - 30e3, v: 1e5, b: 0, p: 1004 }, { t: now - 20e3, v: 1e5, b: 0, p: 1004 });
  return f.sort((a, b) => a.t - b.t);
}
const units = () => Array.from({ length: 5 }, (_, i) => ({ ask_price: 1005 + i, bid_price: 1004 - i, ask_size: 1000, bid_size: 1000 }));
// 1분봉 n개 (천천히 오름 · 최근 6개 저점 995) · 빗썸 원본 모양
function candles(now, n = 30) {
  const out = [];
  for (let k = n; k >= 1; k--) { const at = now - k * 60e3, c = 990 + (n - k) * (15 / n); out.push({ candle_date_time_kst: new Date(at + 9 * 3600e3).toISOString().slice(0, 19), opening_price: c - 0.5, high_price: c + 1, low_price: k <= 6 ? 995 : c - 5, trade_price: c, candle_acc_trade_volume: 1000, candle_acc_trade_price: 1000 * c }); }
  return out;
}
const hbars = (n, now = 1.8e12) => Array.from({ length: n }, (_, i) => { const c = 1000 + i * 0.3; return { at: now - (n - i) * 60e3, o: c - 0.2, h: c + 0.5, l: c - 0.5, c, v: 100 + (i > n - 6 ? 400 : 0), val: (100 + (i > n - 6 ? 400 : 0)) * c }; });
// 그림자 줄: n줄 · 30분마다 다른 묶음 · 점수 높으면 +, 낮으면 −
const rowsOf = (n, f, t0 = 1.7e12) => Array.from({ length: n }, (_, i) => { const tc = [1, -1, 0.5, -0.5, 1.5][i % 5]; return { t: t0 + i * 31 * 60e3, m: `KRW-${i % 3}`, ok: 1, tcB: tc, net: f(tc, i), win: 0 }; });
// 📈 v225.6 관문 상태 (기본 B · 배운 무게 L)
const G = (B = { st: 'shadow' }, L = { st: 'shadow' }) => { const g = { B, L, use: '' }; g.use = T.huntTaroUse(g); return g; };
const good = (tc, i) => (tc >= 0.5 ? 0.6 + (i % 4) * 0.05 : -0.5 - (i % 3) * 0.05);

test('📈 점수 (순수): 1분봉 30개↑ 면 민재 코드 점수 · 5분봉은 1분봉을 묶음 · 모자라면 null', () => {
  assert.equal(T.huntTaroScore(hbars(20)), null);
  assert.equal(T.huntTaroScore(null), null);
  const r = T.huntTaroScore(hbars(60), { sp: 0.05 });
  assert.ok(r && Number.isFinite(r.s) && r.s >= -2 && r.s <= 2, JSON.stringify(r)); assert.equal(typeof r.why, 'string'); assert.equal(r.m5, 0, '5분봉 12개 → 5분봉 칸 빈칸');
  const r2 = T.huntTaroScore(hbars(200)); assert.equal(r2.m5, 1, '1분봉 200개 → 5분봉 40개');
  const c5 = T.to5m(hbars(10, 1.8e12)); assert.ok(c5.length >= 2 && c5.length <= 3); assert.ok(c5.every(b => b.high >= b.low && b.volume > 0));
  assert.equal(T.tcText(1.5), '📈 민재 차트 +1.5점'); assert.equal(T.tcText(null), '📈 민재 차트 —');
});

test('📈 그림자: 하준 판단마다 점수를 그림자 줄·보유·거래에 적음 · 증명 전엔 안 막음 (산 것 그대로)', async () => {
  mem.clear(); S.save('journal', []);
  const now = Date.now();
  const { e, buys, said } = hunter(now);
  e.huFl = { 'KRW-H': tape(now) }; e.api.orderbook = async () => [{ market: 'KRW-H', orderbook_units: units() }];
  let asked = 0; e.api.candles = async (m, u, n) => { asked = n; return candles(now, 60); };
  const r = await e.huntEval('KRW-H', now);
  assert.equal(asked, 200, '같은 요청 · 1분봉 200개');
  assert.ok(r?.pos, JSON.stringify(r?.no || r)); assert.equal(buys.length, 1, '증명 전엔 점수와 상관없이 삼');
  assert.ok(Number.isFinite(r.pos.hu.tcB), JSON.stringify(r.pos.hu)); assert.equal(r.pos.hu.tcL, null, '배운 무게 없으면 null'); assert.ok(!r.pos.hu.tg, '관문 꺼진 채 삼');
  const sh = e.huntS().open.find(s => s.m === 'KRW-H'); assert.ok(Number.isFinite(sh.tcB) && sh.ok === 1);
  assert.ok(Number.isFinite(e.huntS().hot[0].tcB), '하준 카드용 지금 점수');
  assert.ok(said.some(s => /^TAPE: 🔥 하준 체결 ✓ · 📈 민재 차트 기본 [+-]?[\d.]+점 · 배운 무게 — → 매수$/.test(s)), said.join('\n'));
  // 그림자 줄로 넘어갈 때 예전 tc 같이 (옮길 때 학습 안 쓰는 중 → 기본 tcB) · 증명용 줄 수 tgn.B
  const hs = e.huntS(); hs.open = [{ at: now - 40 * 60e3, m: 'KRW-H', st: 'done', net: 0.4, win: 1, ok: 1, tc: 1, tw: 'x' }, { at: now - 40 * 60e3, m: 'KRW-Z', st: 'done', net: -0.3, ok: 0, tc: null }];
  e.huntStep(now); const R = hs.rows.slice(-2); assert.equal(R[0].tc, 1); assert.equal(R[0].tcB, 1); assert.equal(R[0].tw, 'x'); assert.equal(R[1].tc, null); assert.equal(hs.tgn.B, 1); assert.equal(hs.tgOld, 'B');
  // 점수를 못 내도 안 막음 (1분봉 없음 → huntPlan 이 막는 건 원래 그대로)
  const { e: e2 } = hunter(now); e2.huFl = { 'KRW-H': tape(now) }; e2.api.orderbook = async () => [{ market: 'KRW-H', orderbook_units: units() }];
  e2.api.candles = async () => candles(now, 20); const r3 = await e2.huntEval('KRW-H', now);
  assert.ok(r3?.pos || r3?.no, '판단은 계속'); assert.equal(e2.huntS().open[0].tcB, null, '못 내면 null 기록');
  // 거래 기록에 민재 점수
  const src = read('app/js/engine.js'); assert.match(src, /trade\.hu = \{/);
});

test('📈 증명 수학: 30줄↑ · 코인×30분 묶음 · 앞 60%에서 기준 고르고 뒤 40% 시험 · t ≥ 2 (v225.6)', () => {
  assert.equal(T.huntTaroProof(rowsOf(29, good)).st, 'few');
  const p = T.huntTaroProof(rowsOf(40, good));
  assert.equal(p.st, 'ok', p.why); assert.ok(T.HT.grid.includes(p.thr)); assert.ok(p.km > p.am && p.km > 0 && p.t >= 2 && p.wf.ok);
  // 점수와 결과가 상관없음 → 실패
  assert.notEqual(T.huntTaroProof(rowsOf(40, (tc, i) => (i % 2 ? 0.3 : -0.35))).st, 'ok');
  // 앞부분만 좋고 뒤에서 뒤집힘 → 뒤 시험 실패
  const flip = T.huntTaroProof(rowsOf(40, (tc, i) => (i < 24 ? good(tc, i) : -good(tc, i))));
  assert.equal(flip.st, 'fail'); assert.ok(!flip.ok);
  // 거른 쪽도 손해면 실패 (전체보다 나아도)
  assert.equal(T.huntTaroProof(rowsOf(40, (tc, i) => (tc >= 0.5 ? -0.05 - (i % 3) * 0.01 : -0.8))).ok, false);
  // 확인 안 된 줄 · 점수 없는 줄은 안 셈
  assert.equal(T.tcRows([...rowsOf(5, good), { t: 1, m: 'a', ok: 0, tcB: 1, net: 1 }, { t: 2, m: 'a', ok: 1, tcB: null, net: 1 }]).length, 5);
  // 같은 코인·같은 30분 묶음은 한 번
  const st = T.clStat([{ t: 0, m: 'A', net: 1 }, { t: 60e3, m: 'A', net: 3 }, { t: 0, m: 'B', net: 0 }]); assert.equal(st.n, 2); assert.equal(st.m, 1);
});

test('📈 다시 판정은 +10줄마다만 · 증명되면 관문 (기준 아래는 안 삼 · 이유 📈 민재 차트 낮음) · 그림자는 계속', async () => {
  mem.clear(); S.save('journal', []);
  const hs = { rows: rowsOf(40, good), tgs: G(), tgn: { B: 29, L: 0 } };
  assert.equal(T.huntTaroJudge(hs, [], 'live', 1e12), null, '29줄이면 판정 안 함'); assert.equal(hs.tgs.B.st, 'shadow');
  hs.tgn.B = 30; const c = T.huntTaroJudge(hs, [], 'live', 1e12);
  assert.equal(c.ch[0].to, 'proven'); assert.equal(c.use, 'B'); assert.equal(hs.tgs.B.j, 30); assert.ok(Number.isFinite(hs.tgs.B.thr));
  // +10 전엔 다시 안 봄 (나쁜 줄이 와도 깜빡이지 않음)
  hs.rows = rowsOf(40, (tc, i) => (i % 2 ? 0.3 : -0.35)); hs.tgn.B = 39;
  assert.equal(T.huntTaroJudge(hs, [], 'live', 2e12), null); assert.equal(hs.tgs.B.st, 'proven');
  hs.tgn.B = 40; const c2 = T.huntTaroJudge(hs, [], 'live', 2e12); assert.equal(c2.ch[0].to, 'shadow', '다시 판정에서 떨어지면 그림자로'); assert.equal(c2.use, ''); assert.equal(hs.tgs.B.j, 40);
  // 화면 문구
  assert.equal(T.huntTaroText({}, { rows: rowsOf(12, good) }), '📈 민재 차트 (기본) 그림자 12/30 · (배운 무게) 0/30 · 관문: 없음');
  const ph = { rows: rowsOf(40, good), tgs: G({ st: 'proven', thr: 0.5 }) };
  assert.equal(T.huntTaroText({}, ph), '📈 민재 차트 (기본) 증명됨 (기준 +0.5점) · (배운 무게) 0/30 · 관문: 기본 (기준 +0.5점)');
  assert.match(T.huntTaroText({ huntTaro: 'shadow' }, ph), /⚙ 그림자만/);
  // 관문 (순수)
  assert.equal(T.huntTaroBlock({}, ph, { B: 0 }), '📈 민재 차트 낮음'); assert.equal(T.huntTaroBlock({}, ph, { B: 0.5 }), ''); assert.equal(T.huntTaroBlock({}, ph, { B: null, L: -2 }), '', '점수 모르면 안 막음 (다른 점수로 안 막음)');
  assert.equal(T.huntTaroBlock({}, { tgs: G({ st: 'shadow', thr: 0.5 }) }, { B: -2 }), '', '증명 전엔 안 막음');
  assert.equal(T.huntTaroBlock({ huntTaro: 'shadow' }, ph, { B: -2 }), ''); assert.equal(T.huntTaroBlock({ huntTaro: 'off' }, ph, { B: -2 }), '');
  // 엔진: 증명 + 점수 기준 아래 → 안 삼 · 깔때기 이유 · 그림자 줄은 그대로
  const now = Date.now();
  const { e, buys } = hunter(now, { hs: { tg: { st: 'proven', thr: 2, j: 40, on: now - 1e3 } } });
  const hits = []; e.fnLaneHit = (l, k, w) => hits.push([l, k, w]);
  e.huFl = { 'KRW-H': tape(now) }; e.api.orderbook = async () => [{ market: 'KRW-H', orderbook_units: units() }]; e.api.candles = async () => candles(now, 60);
  const r = await e.huntEval('KRW-H', now);
  assert.equal(buys.length, 0, '기준(+2점) 아래 → 안 삼'); assert.equal(r.why, '📈 민재 차트 낮음'); assert.equal(r.gated, 1);
  assert.ok(hits.some(h => h[0] === 'hunt' && h[2] === '📈 민재 차트 낮음'), JSON.stringify(hits));
  assert.equal(e.huntS().open.filter(s => s.m === 'KRW-H' && s.ok === 1).length, 1, '그림자는 계속');
  // 직접 huntTry 도 관문
  assert.equal((await e.huntTry('KRW-H', { name: 'H', why: 'x', ask: 1000, last: 1000, sp: 0.05, stopPct: 0.8, tg: 2, en: 0.4, tcB: 0, tcL: null }, now)).no, '📈 민재 차트 낮음');
  // 기준 넘으면 삼 + 관문 켜고 산 표시 tg
  const { e: e2, buys: b2 } = hunter(now, { hs: { tg: { st: 'proven', thr: -2, j: 40, on: now - 1e3 } } });
  e2.huFl = { 'KRW-H': tape(now) }; e2.api.orderbook = async () => [{ market: 'KRW-H', orderbook_units: units() }]; e2.api.candles = async () => candles(now, 60);
  const r2 = await e2.huntEval('KRW-H', now); assert.equal(b2.length, 1, JSON.stringify(r2?.no || r2)); assert.equal(r2.pos.hu.tg, 'B', '어느 점수로 관문 켰는지');
  // ⚙ 그림자만: 증명돼도 안 막음
  const { e: e3, buys: b3 } = hunter(now, { cfg: { huntTaro: 'shadow' }, hs: { tg: { st: 'proven', thr: 2, j: 40, on: now - 1e3 } } });
  e3.huFl = { 'KRW-H': tape(now) }; e3.api.orderbook = async () => [{ market: 'KRW-H', orderbook_units: units() }]; e3.api.candles = async () => candles(now, 60);
  await e3.huntEval('KRW-H', now); assert.equal(b3.length, 1); assert.ok(Number.isFinite(e3.huntS().open[0].tcB), '점수는 기록');
});

test('📈 되돌림: 증명 뒤 관문 켜고 산 실전 20번 합계 < 0 → 그림자 · 그 전 거래·관문 없이 산 거래는 안 셈', () => {
  const on = Date.parse('2026-01-01T00:00:00Z'), at = k => new Date(on + k * 60e3).toISOString();
  const hs = { rows: rowsOf(40, good), tgn: { B: 40, L: 0 }, tgs: G({ st: 'proven', thr: 0.5, j: 40, on }) };
  const tr = (pct, k, o = {}) => ({ via: 'hunt', market: 'KRW-Q', pct, mode: 'live', at: at(k), hu: { tc: 1, tg: 1 }, ...o });
  const L19 = Array.from({ length: 19 }, (_, k) => tr(-0.2, k + 1));
  assert.equal(T.huntTaroJudge(hs, L19, 'live', on + 1e6), null, '19번이면 아직');
  assert.equal(T.huntTaroJudge(hs, [...L19, tr(-0.2, 30, { hu: { tc: 1 } }), tr(-0.2, -5)], 'live', on + 1e6), null, '관문 없이 산 것 · 증명 전 거래는 안 셈');
  assert.equal(T.huntTaroJudge(hs, [...L19, tr(-0.2, 40, { mode: 'paper' })], 'live', on + 1e6), null, '다른 모드 안 셈');
  const c = T.huntTaroJudge(hs, [...L19, tr(5, 40)], 'live', on + 1e6); assert.equal(c, null, '합계 + 면 그대로');
  assert.equal(T.huntTaroJudge(hs, [...L19, tr(-0.2, 40, { hu: { tcL: 1, tg: 'L' } })], 'live', on + 1e6), null, '배운 무게로 관문 켜고 산 건 기본에 안 셈');
  const c2 = T.huntTaroJudge(hs, [...L19, tr(-0.2, 40, { hu: { tcB: 1, tg: 'B' } })], 'live', on + 1e6);
  assert.equal(c2.ch[0].to, 'shadow'); assert.equal(hs.tgs.B.st, 'shadow'); assert.match(hs.tgs.B.why, /실전 20번 합계/); assert.equal(hs.tgs.B.j, 40, '+10줄 뒤에 다시 판정');
  assert.equal(T.huntTaroJudge(hs, [], 'live', on + 2e6), null);
  assert.equal(T.huntTaroBlock({}, hs, { B: -2 }), '', '그림자로 돌아가면 안 막음');
});

test('📈 ⚙ huntTaro off: 점수 안 냄 · 기록 안 함 · 안 막음 · 설정 왕복', async () => {
  mem.clear(); S.save('journal', []);
  const now = Date.now();
  const { e, buys } = hunter(now, { cfg: { huntTaro: 'off' }, hs: { tg: { st: 'proven', thr: 2, j: 40, on: now - 1e3 } } });
  e.huFl = { 'KRW-H': tape(now) }; e.api.orderbook = async () => [{ market: 'KRW-H', orderbook_units: units() }]; e.api.candles = async () => candles(now, 60);
  const r = await e.huntEval('KRW-H', now);
  assert.equal(buys.length, 1, JSON.stringify(r?.no || r)); assert.ok(!('tcB' in e.huntS().open[0]) && !('tc' in e.huntS().open[0]), '기록 안 함'); assert.ok(!('tcB' in r.pos.hu));
  assert.equal(e.huntTaroTick([], now), null); assert.equal(T.huntTaroText({ huntTaro: 'off' }, {}), '📈 민재 차트 관문: ⚙ 끔');
  assert.equal(T.huntTaroModeOf({}), 'auto'); assert.equal(T.huntTaroModeOf({ huntTaro: 'x' }), 'auto');
  assert.equal(S.DEFAULT_SETTINGS.huntTaro, 'auto');
  assert.match(read('app/index.html'), /<select name="huntTaro"><option value="auto">/);
  assert.match(read('app/js/main.js'), /f\.elements\.huntTaro\.value = /); assert.match(read('app/js/main.js'), /c\.huntTaro = /);
  assert.match(read('app/js/settingsui.js'), /huntTaro: \['proof'/);
  assert.match(read('app/sw.js'), /'js\/huntaro\.js'/);
  // 화면: 하준 카드 · 일 게시판
  const html = H.huntCardHtml({ cfg: { mode: 'live' }, hs: { hot: [{ m: 'KRW-H', at: now, x: 4, tcB: 1, tcL: null }, { m: 'KRW-O', at: now, x: 4, tc: 0.5 }], rows: [], days: {} }, trades: [], now });
  assert.match(html, /📈 민재 차트 \(기본\) 그림자 0\/30 · \(배운 무게\) 0\/30 · 관문: 없음/); assert.match(html, /📈 민재 차트 기본 \+1점 · 배운 무게 —/); assert.match(html, /📈 민재 차트 \+0\.5점/, '예전 tc 도 읽음');
  const { JOBS } = await import('../../app/js/jobs.js'); assert.match(JOBS.TARO.job, /🔥 급등은 코드 민재\(그림자→증명\)/); assert.ok(JOBS.TARO.devices.includes('huntTaro'));
  // 모델 이름 없음
  assert.ok(!/claude-|opus|sonnet|haiku/i.test(read('app/js/huntaro.js')));
});

// ── 🔧 검사 고침 ────────────────────────────────────────────────────────────
// 같은 코인·같은 30분 묶음에 줄 여러 개 (cl 묶음 × per 줄)
const clRows = (cl, per, f, t0 = Math.floor(1.7e12 / 1.8e6) * 1.8e6 + 60e3) => { const out = []; for (let c = 0; c < cl; c++) for (let j = 0; j < per; j++) { const tc = [1, -1, 0.5, -0.5, 1.5][c % 5]; out.push({ t: t0 + c * 31 * 60e3 + j * 10e3, m: `KRW-${c % 3}`, ok: 1, tcB: tc, net: f(tc, c), win: 0 }); } return out; };

test('🔧 검사: 하준 VWAP·체결 판단은 1분봉 60개 그대로 (200개 받아도 매매 안 바뀜 · 점수만 200개)', async () => {
  const now = Date.now();
  // 2시간 반 된 급등 · 앞 140개는 비싼 값(1100) → 200개로 VWAP 내면 '값이 급등 VWAP 아래'가 됨
  const raw = (n) => { const out = []; for (let k = 200; k >= 1; k--) { const at = now - k * 60e3, c = k > 60 ? 1100 : 990 + (60 - k) * 0.25; out.push({ candle_date_time_kst: new Date(at + 9 * 3600e3).toISOString().slice(0, 19), opening_price: c - 0.5, high_price: c + 1, low_price: k <= 6 ? 995 : c - 5, trade_price: c, candle_acc_trade_volume: 1000, candle_acc_trade_price: 1000 * c }); } return out.slice(-n); };
  const run = async n => {
    const { e, buys } = hunter(now, { hs: { hot: [hotOf(now, { at: now - 150 * 60e3 })] } });
    e.huFl = { 'KRW-H': tape(now) }; e.api.orderbook = async () => [{ market: 'KRW-H', orderbook_units: units() }]; e.api.candles = async () => raw(n);
    const r = await e.huntEval('KRW-H', now); return { r, buys, sh: e.huntS().open[0] };
  };
  const a = await run(200), b = await run(60);
  assert.equal(a.sh.ok, b.sh.ok, '체결 판단 같음'); assert.equal(a.sh.no, b.sh.no);
  assert.equal(a.buys.length, b.buys.length, '산 것 같음');
  assert.equal(a.sh.ok, 1, JSON.stringify(a.sh));
  assert.ok(Number.isFinite(a.sh.tcB) && Number.isFinite(b.sh.tcB));
});

test('🔧 검사: 개수는 묶음 수 (한 묶음에 줄 많아도 증명 안 됨) · 묶음 단위로 앞/뒤 나눔', () => {
  // 리뷰 재현: 35줄 7묶음 (묶음마다 5줄) → 묶음 7/30
  const p = T.huntTaroProof(clRows(7, 5, good)); assert.equal(p.st, 'few'); assert.equal(p.nc, 7); assert.equal(p.n, 35);
  assert.equal(T.huntTaroText({}, { rows: clRows(7, 5, good) }), '📈 민재 차트 (기본) 그림자 7/30 · (배운 무게) 0/30 · 관문: 없음');
  // 30묶음↑ 이어도 기준 넘는 묶음이 적으면 (앞 8 · 뒤 4 미만) 실패
  const rare = Array.from({ length: 40 }, (_, c) => Array.from({ length: 4 }, (__, j) => ({ t: 1.7e12 + c * 31 * 60e3 + j * 60e3, m: `KRW-${c % 3}`, ok: 1, tcB: c % 6 === 0 ? 1.5 : -1, net: c % 6 === 0 ? 0.8 : -0.3 }))).flat();
  const pr = T.huntTaroProof(rare); assert.equal(pr.ok, false, pr.why);
  // 묶음 여러 줄이어도 묶음 충분하고 좋으면 통과 · 뒤 시험 묶음 수 ≤ 뒤 묶음 수
  const ok = T.huntTaroProof(clRows(40, 3, good)); assert.equal(ok.st, 'ok', ok.why); assert.equal(ok.nc, 40); assert.ok(ok.wf.n <= 16 && ok.wf.n >= T.HT.minKeepTest); assert.ok(ok.kc >= T.HT.minKeep);
  // 묶음은 첫 시각 순 · 한 묶음은 통째로
  const C = T.clusters(clRows(5, 3, good)); assert.equal(C.length, 5); assert.ok(C.every(c => c.length === 3 && new Set(c.map(r => r.m)).size === 1)); assert.ok(C.every((c, i) => !i || c[0].t > C[i - 1][0].t));
});

test('🔧 검사: 되돌린 뒤 +10줄 → 예전 줄로 바로 다시 증명 안 됨 · 새 30묶음이면 다시 판정', () => {
  const on = 1.75e12, at = k => new Date(on + k * 60e3).toISOString();
  const hs = { rows: rowsOf(40, good, on - 40 * 31 * 60e3), tgn: { B: 40, L: 0 }, tgs: G({ st: 'proven', thr: 0.5, j: 40, on }) };
  const L = Array.from({ length: 20 }, (_, k) => ({ via: 'hunt', pid: `p${k}`, pct: -0.2, mode: 'live', at: at(k + 1), hu: { tc: 1, tg: 1 } })); // 예전 tg:1 은 기본으로 셈
  const rvAt = on + 30 * 60e3; assert.equal(T.huntTaroJudge(hs, L, 'live', rvAt).ch[0].to, 'shadow'); assert.equal(hs.tgs.B.rv, rvAt);
  hs.tgn.B = 50; assert.equal(T.huntTaroJudge(hs, L, 'live', rvAt + 1e3), null, '예전 줄만 → 그대로 그림자'); assert.equal(hs.tgs.B.st, 'shadow'); assert.equal(hs.tgs.B.pf.st, 'few');
  assert.match(T.huntTaroText({}, hs), /\(기본\) 그림자 0\/30 되돌린 뒤 새로/);
  hs.rows.push(...rowsOf(40, good, rvAt + 60e3)); hs.tgn.B = 90;
  const c = T.huntTaroJudge(hs, L, 'live', rvAt + 2e3); assert.equal(c?.ch[0]?.to, 'proven', JSON.stringify(hs.tgs)); assert.equal(hs.tgs.B.on, rvAt + 2e3);
  // 같은 보유(pid) 거래는 한 번만
  assert.equal(T.gatedTrades([...L, { ...L[0], at: at(50) }], 'live', 0).length, 20);
});

test('🔧 검사: 저장 → 다시 읽어도 관문 상태 그대로 · +10 지점에서 다시 판정', () => {
  mem.clear();
  const hs = { ...H.huLoad(), rows: rowsOf(40, good), tgs: G(), tgn: { B: 30, L: 0 } };
  assert.equal(T.huntTaroJudge(hs, [], 'live', 1e12).ch[0].to, 'proven');
  H.huSave(hs); const h2 = H.huLoad();
  assert.equal(h2.tgs.B.st, 'proven'); assert.equal(h2.tgs.B.j, 30); assert.equal(h2.tgn.B, 30); assert.equal(h2.tgs.B.thr, hs.tgs.B.thr); assert.equal(h2.tgs.use, 'B');
  h2.tgn.B = 39; assert.equal(T.huntTaroJudge(h2, [], 'live', 2e12), null); assert.equal(h2.tgs.B.j, 30);
  h2.tgn.B = 40; T.huntTaroJudge(h2, [], 'live', 2e12); assert.equal(h2.tgs.B.j, 40);
});

test('🔧 검사: 30초 막힘 (거래 기록은 막힘 뒤에만 읽음) · 바뀌면 저장 표시 · ⚙ 그림자만이면 안 막는다고 말함', () => {
  const now = 1.9e12;
  const { e, said } = hunter(now, { cfg: { huntTaro: 'shadow' }, hs: { rows: rowsOf(40, good), tgs: G(), tgn: { B: 30, L: 0 } } });
  let reads = 0; const get = () => { reads++; return []; };
  const c = e.huntTaroTick(get, now); assert.equal(c?.ch[0]?.to, 'proven'); assert.equal(c.use, 'B'); assert.equal(reads, 1); assert.equal(e.huDirty, true);
  assert.ok(said.some(s => /관문: 기본 점수 \(기준 [+-]?[\d.]+점\) → ⚙ 그림자만 · 안 막음/.test(s)), said.join('\n'));
  assert.equal(e.huntTaroTick(get, now + 10e3), null); assert.equal(reads, 1, '30초 안엔 안 읽음');
  e.huntTaroTick(get, now + 31e3); assert.equal(reads, 2);
});

test('🔧 검사: 관문 켜졌어도 점수 모르는 매수는 tg 아님 (tn · 되돌림 실전에 안 셈)', async () => {
  const now = Date.now();
  const { e } = hunter(now, { hs: { tg: { st: 'proven', thr: -2, j: 40, on: now - 1e3 } } });
  e.huFl = { 'KRW-H': tape(now) }; e.api.orderbook = async () => [{ market: 'KRW-H', orderbook_units: units() }]; e.api.candles = async () => candles(now, 60);
  e.huntTaroOf = () => null;
  const r = await e.huntEval('KRW-H', now);
  assert.ok(r?.pos, JSON.stringify(r?.no || r)); assert.equal(r.pos.hu.tcB, null); assert.ok(!r.pos.hu.tg); assert.equal(r.pos.hu.tn, 1);
  // 버린 코인은 점수 캐시도 지움
  assert.match(read('app/js/hunt.js'), /'huBars', 'huTc'\]/);
});
