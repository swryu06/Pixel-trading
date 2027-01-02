// v228.41 💸 진짜 하루 AI 상한 · ⏳ 서버 새 버전 30분 간격 · 📏 실제 미끄러짐으로 비용 보정
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const { memLS, tick } = await import('./fakesrv.mjs');
const T = await import('../../app/js/aitrue.js');
const R = await import('../../app/js/risk.js');
const DP = await import('../../app/js/dainplan.js');
const MB = await import('../../app/js/multibuy.js');
const { AI } = await import('../../app/js/ai.js');
const H = await import('../../app/js/srvhost.js');
const VW = await import('../../app/js/viewer.js');
const U = await import('../../app/js/srvupd.js');
const UP = await import('../../app/js/update.js');
const SR = await import('../../app/js/slipreal.js');
const J = await import('../../app/js/journal.js');
const SL = await import('../../app/js/slippage.js');
const S = await import('../../app/js/store.js');
const B = await import('../../app/js/backup.js');
const SU = await import('../../app/js/settingsui.js');
const { Broker } = await import('../../app/js/broker.js');
await import('../../app/js/slipfill.js'); // 엔진이 읽는 고리
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const CFG = { aiDailyBudgetKRW: 30000, usdKrw: 1400 };

// ── 💸 1. 진짜 하루 AI 상한 ──
test('💸 aiTrue: 비용마다 더함 · 🧹 초기화(aiKRW=0)로 안 줄어듦 · 예전 기록(aiTrue 없음)은 aiKRW 보다 작게 안 봄', () => {
  const day = { date: '2026-12-26', aiKRW: 0 };
  for (let i = 0; i < 3; i++) { day.aiKRW += 10000; T.aiTrueAdd(day, 10000); }
  assert.equal(day.aiTrue, 30000);
  day.aiKRW = 0; // 🧹 초기화
  assert.equal(T.aiTrueOf(day), 30000, '초기화해도 그대로');
  day.aiKRW += 5000; T.aiTrueAdd(day, 5000);
  assert.equal(day.aiTrue, 35000);
  assert.equal(T.aiTrueOf({ aiKRW: 12000 }), 12000, '예전 기록');
  const old = { aiKRW: 20000 }; old.aiKRW += 1000; T.aiTrueAdd(old, 1000); assert.equal(old.aiTrue, 21000, '예전 기록에 처음 더할 때 두 번 안 셈');
  assert.equal(T.aiTrueNote(day), '실제 오늘 35,000원'); assert.equal(T.aiTrueNote({ aiKRW: 5, aiTrue: 5 }), '', '같으면 안 보임');
});

test('💸 상한 = max(45,000원, 예산×1.5) · 넘으면 회의·곁 일·다인·여러 코인 결재 모두 막힘 (초기화 뒤에도) · 코드 매수 관문(entryBlock)은 그대로', () => {
  assert.equal(T.trueCapKRW(CFG), 45000); assert.equal(T.trueCapKRW({ aiDailyBudgetKRW: 40000 }), 60000); assert.equal(T.trueCapKRW({}), 45000);
  const day = { aiKRW: 0, aiTrue: 44999 };
  assert.equal(R.aiMeetOut(day, CFG), ''); assert.equal(R.aiSideOut(day, CFG), ''); assert.equal(DP.budgetOut(day, CFG), false);
  day.aiTrue = 45000;
  const msg = '💸 오늘 진짜 AI 사용 45,000원 넘음 → 내일까지 AI 멈춤 (코드 직원은 계속)';
  assert.equal(R.aiMeetOut(day, CFG), msg); assert.equal(R.aiSideOut(day, CFG), msg); assert.equal(DP.budgetOut(day, CFG), true);
  assert.equal(MB.mjStop({ cfg: CFG, day }, 0), 'AI 진짜 하루 상한');
  assert.equal(R.entryBlock.toString().includes('aiTrue'), false, '매수 관문은 안 건드림');
});

test('💸 AI 창구 문지기: 막히면 Claude 를 안 부름 (ask · batchSubmit) · 엔진 문지기는 날짜가 맞을 때만 · 하루 한 번 말함', async () => {
  const ai = new AI({ claudeKey: '' });
  let called = 0; ai.claude = { ask: async () => { called++; return { ok: 1 }; } };
  let why = T.aiTrueMsg(CFG); ai.gate = () => why;
  await assert.rejects(ai.ask({ who: 'ACE' }), e => e.aiTrue === true && e.message === why);
  await assert.rejects(ai.batchSubmit([]), e => e.aiTrue === true);
  assert.equal(called, 0);
  const says = [];
  const eng = { st: { day: { date: '2026-12-26', aiKRW: 0, aiTrue: 50000 } }, cfg: CFG, ph: () => ({ kst: { date: '2026-12-26' } }), ui: { say: (w, t) => says.push([w, t]) } };
  assert.equal(T.aiTrueGate(eng), why); assert.equal(T.aiTrueGate(eng), why);
  assert.equal(says.length, 1, '하루 한 번'); assert.equal(says[0][1], why);
  eng.ph = () => ({ kst: { date: '2026-12-27' } });
  assert.equal(T.aiTrueGate(eng), '', '날짜가 넘어가면 어제 돈으로 안 막음');
  const src = read('app/js/engine.js');
  assert.match(src, /llm\.gate = \(\) => aiTrueGate\(this\)/); assert.match(src, /aiTrueAdd\(this\.st\?\.day/);
  assert.match(src, /this\.st\.day = \{ date: d, trades: 0, realized: 0, aiKRW: 0, startEquity: this\.equity\(\), blocked: '' \};/, '한국 날짜가 바뀌면 새 칸 (aiTrue 0)');
});

test('💸 서버 → 폰: stSlice day.at · 폰 이어받기(carryDay)는 큰 쪽 · 폰 초기화(resetDayAi)는 at 을 안 지움', () => {
  const sl = H.stSlice({ st: { positions: [], day: { date: '2026-12-26', aiKRW: 0, aiTrue: 47000.4 } }, cfg: { mode: 'live', bigLane: 'off' } }, { now: Date.parse('2026-12-26T03:00:00Z') });
  assert.equal(sl.day.at, 47000); assert.equal(sl.day.ai, 0);
  const st = { day: { date: '2026-12-26', aiKRW: 3000, aiTrue: 9000, trades: 0, realized: 0 } };
  assert.equal(VW.carryDay(st, { ...sl.day, d: '2026-12-26' }, '2026-12-26'), true);
  assert.equal(st.day.aiTrue, 47000); assert.equal(st.day.aiKRW, 3000);
  const st2 = { day: { date: '2026-12-26', aiKRW: 0, aiTrue: 60000 } };
  VW.carryDay(st2, { d: '2026-12-26', ai: 0, at: 47000, t: 0, real: 0 }, '2026-12-26');
  assert.equal(st2.day.aiTrue, 60000, '낮추지 않음');
  const vsrc = read('app/js/viewer.js');
  assert.match(vsrc, /resetDayAi\(\) \{ try \{ const d = V\.M\.day; if \(d\) d\.ai = 0;/);
  assert.equal(/resetDayAi\(\)[^\n]*\.at = 0/.test(vsrc), false, '초기화는 at 을 안 건드림');
  const hsrc = read('app/js/srvhost.js'), msrc = read('app/js/main.js');
  assert.equal(/aiTrue\s*=\s*0/.test(hsrc + msrc), false, '초기화 길에 aiTrue = 0 없음');
  assert.match(msrc, /aiTrueNote\(st\.day\)/);
});

// ── ⏳ 2. 서버 새 버전 30분 간격 ──
test('⏳ 서버 새 버전: 바뀐 뒤 30분은 기다림 ("n분 뒤 바꿈" 한 번) · 30분 지나 한가하면 보냄 · 급한 버전은 바로', async () => {
  const ls = memLS(); let t = 1e9; const logs = [], sent = [];
  const mk = (v, urgent = false) => U.makeSrvUpd({ appV: v, ls, now: () => t, urgent, log: x => logs.push(x), send: async () => { sent.push(t); return { ok: true, msg: `새 앱으로 (${v})` }; } });
  const u = mk('v9.2');
  assert.equal(u.step({ newVer: 'v9.2', bz: '', v: 'v9.1' }).state, 'going'); await tick();
  t += 30e3; assert.equal(u.step({ newVer: 'v9.2', bz: '', v: 'v9.2' }).state, 'done');
  assert.deepEqual(U.lastLoad(ls), { v: 'v9.2', at: t }, '바뀐 때 남김');
  const t0 = t;
  // 5분 뒤 다음 버전 (폰이 먼저 새 앱)
  t += 5 * 60e3; logs.length = 0;
  const u2 = mk('v9.3');
  const r = u2.step({ newVer: 'v9.3', bz: '', v: 'v9.2' });
  assert.equal(r.state, 'wait'); assert.equal(r.why, 'space');
  assert.deepEqual(logs, ['⏳ 서버 새 버전 v9.3 준비됨 · 25분 뒤 바꿈 (30분 간격)']);
  for (let i = 0; i < 40 && t < t0 + 30 * 60e3 - 30e3; i++) { t += 30e3; u2.step({ newVer: 'v9.3', bz: '', v: 'v9.2' }); }
  assert.equal(sent.length, 1, '30분 안엔 안 보냄'); assert.equal(logs.length, 1, '알림 한 번');
  t = t0 + 30 * 60e3 + 1; assert.equal(u2.step({ newVer: 'v9.3', bz: '', v: 'v9.2' }).state, 'going'); await tick();
  assert.equal(sent.length, 2, '30분 지나 한가 → 보냄');
  // 급한 버전: 30분 안이라도 바로
  t += 30e3; u2.step({ newVer: 'v9.3', bz: '', v: 'v9.3' });
  t += 60e3; const u3 = mk('v9.4', true);
  assert.equal(u3.step({ newVer: 'v9.4', bz: '', v: 'v9.3' }).state, 'going'); await tick();
  assert.equal(sent.length, 3, '급한 버전은 바로');
  assert.equal(UP.APP_URGENT, true, '🔄 v228.262 폰과 서버 같이 바꿈');
  assert.equal(U.spaceLeft({ last: { at: 100 }, now: 50 }), 0, '시계가 거꾸로면 안 막음');
});

test('⏳ 30분이 먼저 · 그다음 예전 바쁨 규칙 (주문 중엔 절대 안 · 20분 회의 넘기기는 30분이 끝난 때부터)', async () => {
  const ls = memLS(); let t = 2e9; const sent = [];
  ls.setItem(U.SU.lastKey, JSON.stringify({ v: 'v1.1', at: t }));
  const u = U.makeSrvUpd({ appV: 'v1.2', ls, now: () => t, log: () => {}, send: async () => { sent.push(t); return { ok: true, msg: '새 앱으로 (v1.2)' }; } });
  t += 60e3; u.step({ newVer: 'v1.2', bz: '회의', v: 'v1.1' }); // 처음 본 때 (since)
  for (let i = 0; i < 70; i++) { t += 30e3; u.step({ newVer: 'v1.2', bz: '회의', v: 'v1.1' }); } // 36분
  await tick();
  assert.equal(sent.length, 0, '30분 간격 뒤 회의 6분째 → 아직 (20분 넘기기는 30분 끝난 때부터)');
  for (let i = 0; i < 30; i++) { t += 30e3; u.step({ newVer: 'v1.2', bz: '회의', v: 'v1.1' }); } // +15분 = 간격 끝나고 21분
  await tick();
  assert.equal(sent.length, 1, '간격 끝나고 20분 넘게 회의 → 보냄');
  const ls2 = memLS(); const s2 = []; t = 3e9; ls2.setItem(U.SU.lastKey, JSON.stringify({ v: 'v1.1', at: t - 31 * 60e3 }));
  const u2 = U.makeSrvUpd({ appV: 'v1.2', ls: ls2, now: () => t, log: () => {}, send: async () => { s2.push(t); return { ok: true, msg: 'x' }; } });
  for (let i = 0; i < 80; i++) { u2.step({ newVer: 'v1.2', bz: '주문', v: 'v1.1' }); t += 30e3; }
  await tick(); assert.equal(s2.length, 0, '주문 중엔 절대 안 보냄');
  assert.match(read('app/js/viewer.js'), /makeSrvUpd\(\{ appV, ls, now, urgent: \(\) => appUrgent,/);
});

// ── 📏 3. 실제 미끄러짐 ──
test('📏 slipNote: 실전만 · 불리하면 + · 코인별·전체 30건 · 손절류 매도는 평균에서 뺌', () => {
  mem.clear(); SR.srReset();
  assert.equal(SR.slipNote({ side: 'buy', market: 'KRW-BTC', ref: 100, avg: 101, mode: 'dry' }), null, '모의는 안 적음');
  assert.equal(SR.slipNote({ side: 'buy', market: 'KRW-BTC', ref: 100, avg: 100.2 }), 0.2);
  assert.equal(SR.slipNote({ side: 'sell', market: 'KRW-BTC', ref: 100, avg: 99.9 }), 0.1);
  assert.equal(SR.slipNote({ side: 'sell', market: 'KRW-BTC', ref: 100, avg: 100.1 }), -0.1, '유리하면 −');
  SR.slipNote({ side: 'sell', market: 'KRW-BTC', ref: 100, avg: 97, why: 'stop' });
  const d = SR.srLoad(true);
  assert.equal(d.by['KRW-BTC'].length, 4); assert.equal(d.by['KRW-BTC'][3].st, 1);
  assert.equal(SR.slipAll(d).n, 3, '손절 매도는 평균에 안 씀');
  for (let i = 0; i < 40; i++) SR.slipNote({ side: 'buy', market: 'KRW-ETH', ref: 100, avg: 100.1 });
  const d2 = SR.srLoad(true);
  assert.equal(d2.all.length, 30); assert.equal(d2.by['KRW-ETH'].length, 30); assert.equal(d2.by['KRW-BTC'].length, 4);
  assert.ok(B.LEVER_KEYS.includes('slipReal'), '💾 백업');
});

test('📏 slipFor: 전체 5건부터 · 코인 평균을 전체 쪽으로 (k=10) · 설정값보다 낮게 안 함 · 0.6% 위로 안 함 · ⚙ off 면 null', () => {
  mem.clear(); SR.srReset();
  const cfg = { feePct: 0.04, slippagePct: 0.05, mode: 'live' };
  for (let i = 0; i < 4; i++) SR.slipNote({ side: 'buy', market: 'KRW-AAA', ref: 100, avg: 100.3 });
  assert.equal(SR.slipFor(cfg, 'KRW-AAA'), null, '4건: 아직');
  SR.slipNote({ side: 'buy', market: 'KRW-BBB', ref: 100, avg: 100 });
  // 전체 평균 = (0.3×4 + 0)/5 = 0.24 · AAA 4건 평균 0.3 → (4×0.3 + 10×0.24)/14
  assert.equal(SR.slipFor(cfg, 'KRW-AAA'), +((4 * 0.3 + 10 * 0.24) / 14).toFixed(4));
  assert.equal(SR.slipFor(cfg, 'KRW-ZZZ'), 0.24, '기록 없는 코인은 전체 평균');
  assert.equal(SR.slipFor({ ...cfg, slipAuto: 'off' }, 'KRW-AAA'), null);
  // 비용 계산에 들어감 (배운 값보다 낮게 안 감)
  assert.ok(J.slipPct(cfg, 'KRW-AAA') >= SR.slipFor(cfg, 'KRW-AAA') - 1e-3);
  assert.equal(J.roundTrip(cfg, 'KRW-ZZZ', 0), +(0.08 + 0.24 * 2).toFixed(3));
  assert.equal(SL.costOf('KRW-ZZZ', cfg, { book: false }), +(0.08 + 0.24 * 2).toFixed(3), 'costOf (기대 수익·데스크 관문)');
  assert.equal(J.roundTrip({ ...cfg, slipAuto: 'off' }, 'KRW-ZZZ', 0), 0.18, '끄면 예전 그대로');
  assert.equal(R.roundTripPct(cfg), 0.18, '손절선·본전선 계산(roundTripPct)은 그대로');
  // 유리한 체결뿐이면 설정값 그대로 (낮추지 않음)
  mem.clear(); SR.srReset();
  for (let i = 0; i < 8; i++) SR.slipNote({ side: 'sell', market: 'KRW-CCC', ref: 100, avg: 100.5 });
  assert.equal(SR.slipFor(cfg, 'KRW-CCC'), 0.05);
  assert.equal(J.roundTrip(cfg, 'KRW-CCC', 0) >= 0.18, true);
  // 아주 크면 0.6
  mem.clear(); SR.srReset();
  for (let i = 0; i < 8; i++) SR.slipNote({ side: 'buy', market: 'KRW-DDD', ref: 100, avg: 102 });
  assert.equal(SR.slipFor(cfg, 'KRW-DDD'), 0.6);
  assert.match(SR.slipRealText(cfg), /^📏 실제 미끄러짐 평균 2\.00% \(8건\) · 가정 0\.05% · 계산엔 0\.60%$/);
  mem.clear(); SR.srReset();
  assert.equal(SR.slipRealText(cfg), '📏 실제 미끄러짐 평균 — (0건) · 가정 0.05% · 5건부터 비용에 씀');
});

test('📏 broker: 실전 매수·매도 체결마다 결정 가격 대비 적음 · 모의는 안 적음', async () => {
  mem.clear(); SR.srReset();
  const api = { buyMarketKRW: async () => ({ uuid: 'u1' }), sellMarket: async () => ({ uuid: 'u2' }), cancel: async () => {}, order: async () => ({ state: 'done', trades: [{ volume: '0.001', funds: '100000' }], paid_fee: '40' }), accounts: async () => [{ currency: 'BTC', balance: '1' }, { currency: 'KRW', balance: '1000000' }] };
  const cfg = { mode: 'live', feePct: 0.04, slippagePct: 0.05, capitalKRW: 1e6, limitBuy: false };
  const b = new Broker(api, cfg);
  const f = await b.buy({}, 'KRW-BTC', 100000, 0.995e8);
  assert.equal(f.avg, 1e8);
  await b.sell({ cash: 0 }, { market: 'KRW-BTC', qty: 0.001, mode: 'live' }, 1.001e8, 'target');
  const d = SR.srLoad(true);
  assert.deepEqual(d.by['KRW-BTC'].map(x => x.s), ['b', 's']);
  assert.ok(Math.abs(d.by['KRW-BTC'][0].p - (1e8 / 0.995e8 - 1) * 100) < 1e-3, '매수: 결정 가격보다 비싸게 → +');
  assert.ok(Math.abs(d.by['KRW-BTC'][1].p - (1 - 1e8 / 1.001e8) * 100) < 1e-3, '매도: 결정 가격보다 싸게 → +');
  const p = new Broker(api, { ...cfg, mode: 'dry' });
  await p.buy({}, 'KRW-BTC', 100000, 1e8); await p.sell({ cash: 0 }, { market: 'KRW-BTC', qty: 0.001, mode: 'dry' }, 1e8);
  assert.equal(SR.srLoad(true).all.length, 2, '모의는 안 적음');
});

test('📏 ⚙ slipAuto 네 곳 (기본 · 설정 화면 줄 · index.html · main.js 읽기/쓰기) · 📋 한 줄 · SW · README', () => {
  assert.equal(S.DEFAULT_SETTINGS.slipAuto, 'auto');
  const [g, label, hint] = SU.FIELDS.slipAuto; assert.ok(g && label.length <= 24 && hint.length <= 40);
  assert.match(read('app/index.html'), /<select name="slipAuto"><option value="auto">[^<]+<\/option><option value="off">/);
  const m = read('app/js/main.js');
  assert.match(m, /f\.elements\.slipAuto\.value = c\.slipAuto === 'off' \? 'off' : 'auto'/);
  assert.match(m, /c\.slipAuto = f\.elements\.slipAuto\.value === 'off' \? 'off' : 'auto'/);
  assert.match(m, /slipRealText\(engine\.cfg\)/);
  const sw = read('app/sw.js'); assert.ok(sw.includes("'js/aitrue.js'") && sw.includes("'js/slipreal.js'") && sw.includes("'js/slipfill.js'"));
  assert.match(read('app/js/engine.js'), /^import '\.\/slipfill\.js';/m); assert.match(sw, /^const V = 'pt-v228.290';$/m);
  const rd = read('app/README.md'); assert.ok(rd.indexOf('## v228.43 💸 진짜 하루 AI 상한 · ⏳ 서버 새 버전 30분 간격 · 📏 실제 미끄러짐으로 비용 보정') >= 0 && rd.indexOf('## v228.43') < rd.indexOf('\n## ', rd.indexOf('## v228.43') + 5));
  assert.equal(UP.APP_V, 'v228.290');
});

// ── v228.41 검사 고침 ──
test('🔧 📏 roundTrip: 호가 차이가 있어도 예전(v228.40) 값보다 절대 안 낮아짐 (유리·0 미끄러짐 기록이 쌓여도)', () => {
  const cfg = { feePct: 0.04, slippagePct: 0.05, mode: 'live' };
  mem.clear(); SR.srReset();
  const before = [0, 0.05, 0.1, 0.3].map(sp => J.roundTrip(cfg, 'KRW-XRP', sp));
  assert.equal(before[2], 0.28);
  for (let i = 0; i < 6; i++) SR.slipNote({ side: 'buy', market: 'KRW-XRP', ref: 100, avg: 100 });
  assert.equal(SR.slipFor(cfg, 'KRW-XRP'), 0.05);
  [0, 0.05, 0.1, 0.3].forEach((sp, i) => assert.ok(J.roundTrip(cfg, 'KRW-XRP', sp) >= before[i], `sp ${sp}`));
  assert.equal(J.roundTrip(cfg, 'KRW-XRP', 0.1), 0.28);
  assert.equal(J.slipLearned(cfg, 'KRW-XRP'), null, 'slipLearned 는 예전 그대로 (실제 미끄러짐은 roundTrip 에서만)');
  mem.clear(); SR.srReset();
  for (let i = 0; i < 6; i++) SR.slipNote({ side: 'buy', market: 'KRW-XRP', ref: 100, avg: 100.06 });
  assert.equal(J.roundTrip(cfg, 'KRW-XRP', 0.1), +(0.08 + 0.06 * 2 + 0.1).toFixed(3), '높으면 설정값 대신 + 호가 차이');
  assert.equal(J.slipPct(cfg, 'KRW-XRP'), 0.06);
  mem.clear(); SR.srReset();
});

test('🔧 📏 지정가(매수호가) 체결은 실제 미끄러짐에 안 적음', async () => {
  mem.clear(); SR.srReset();
  const SF = await import('../../app/js/slipfill.js');
  assert.equal(SF.slipNoteFill('buy', 'KRW-BTC', 100, { uuid: 'u', qty: 1, avg: 99.9, mk: { qty: 0.5 } }), null);
  assert.equal(SF.slipNoteFill('buy', 'KRW-BTC', 100, { uuid: 'u', qty: 1, avg: 99.9, ex: { lq: 1 } }), null);
  assert.equal(SF.slipNoteFill('sell', 'KRW-BTC', 100, { uuid: 'u', qty: 1, avg: 100.1, ex: { sty: 'lim', share: 1 } }), null);
  assert.equal(SR.srLoad(true).all.length, 0);
  assert.equal(SF.slipNoteFill('buy', 'KRW-BTC', 100, { uuid: 'u', qty: 1, avg: 100.1 }), 0.1);
  mem.clear(); SR.srReset();
});

test('🔧 💸 묶음 반성 비용(llm.onCost)도 aiTrue 에 · 업그레이드 날 초기화 전에 aiTrue 를 박아 둠', () => {
  const src = read('app/js/engine.js');
  assert.match(src, /llm\.onCost = w; if \(c\) c\.onCost = w;/, 'llm.onCost 와 claude.onCost 둘 다 감쌈');
  assert.match(src, /this\.st\.day\.aiTrue = aiTrueOf\(this\.st\.day\)/, 'reload 때 박아 둠');
  // 감싼 함수 흉내: 같은 함수를 둘 다에 → 어느 길로 와도 aiTrue 에 더함
  const day = { date: 'd', aiKRW: 0 }; const llm = { onCost: usd => { day.aiKRW += usd * 1400; } }; llm.claude = { onCost: llm.onCost };
  const oc = llm.onCost, w = Object.assign((usd, u, who) => { oc(usd, u, who); T.aiTrueAdd(day, usd * 1400); }, { aiTrue: 1 });
  llm.onCost = w; llm.claude.onCost = w;
  llm.onCost(10); assert.equal(day.aiTrue, 14000);
  // 업그레이드 날: aiTrue 없이 이미 3만원 → 초기화 전에 박아 둠 → 예산이 다시 안 열림 수준으로 기억
  const old = { aiKRW: 30000 }; old.aiTrue = T.aiTrueOf(old); old.aiKRW = 0;
  assert.equal(T.aiTrueOf(old), 30000);
  const hsrc = read('app/js/srvhost.js'), msrc = read('app/js/main.js');
  assert.match(hsrc, /engine\.st\.day\.aiTrue = aiTrueOf\(engine\.st\.day\); engine\.st\.day\.aiKRW = 0;/);
  assert.equal((msrc.match(/engine\.st\.day\.aiTrue = aiTrueOf\(engine\.st\.day\); engine\.st\.day\.aiKRW = /g) || []).length, 2, '폰 두 곳 (버튼 · 서버 회신)');
});
