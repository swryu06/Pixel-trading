// 🔒📡 v228.179 번 돈 지키기 (대표님: "이거 고쳐줘 · 블레스가 +500 가까이 갔는데 −40으로 끝났어, 익절 미리 했으면")
//  10:19 지훈 '블레스 1분 만에 -0.68% 급락 (지금 +0.47%)' → '회의가 안 됐어요 (AI 응답을 읽지 못했습니다 (응답이 잘림)). 규칙대로 그대로 지켜봅니다.'
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage ??= { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const R = await import('../../app/js/risk.js');
const F = await import('../../app/js/sellfix.js');
const A = await import('../../app/js/agents.js');
const { Engine } = await import('../../app/js/engine.js');
const CTX = () => ({ cfg: { ...S.DEFAULT_SETTINGS }, window: '21:00', minutesLeft: 100, weights: {}, agentLessons: () => [], agentRules: () => [] });
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const CFG = { feePct: 0.04, slippagePct: 0.05, mode: 'live', profitLock: 'live' };
const T0 = Date.parse('2026-12-29T01:10:00Z');
// 블레스 비슷한 보유: 산 값 1,000 · 손절 994.75 (−0.525%) · 목표 1,009 (+0.9%)
const bless = o => ({ id: 'bless', market: 'KRW-BLESS', name: '블레스', via: 'meet', mode: 'live', scalp: true, entry: 1000, stop: 994.75, initStop: 994.75, target: 1009, openedAt: T0, qty: 45, cost: 45000, ...o });
const reset = () => { S.save(F.SF.key, null); F.sfThReset(); };
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const k1 = (o, c, v, t = Date.now(), h = Math.max(o, c), l = Math.min(o, c)) => ({ candle_date_time_kst: kst(t), opening_price: o, trade_price: c, high_price: h, low_price: l, candle_acc_trade_price: v });

test('잘림 원인: 예전 800 토큰 → 2000 · 칸마다 글자 한도 · 잘리면 짧은 형식으로 한 번 더 (20초 안)', async () => {
  assert.ok(A.SELL_AI.maxTokens >= 2000 && A.SELL_AI.retryTokens > A.SELL_AI.maxTokens);
  assert.ok(A.SELL_AI.budgetMs < 20000 && A.SELL_AI.firstMs < A.SELL_AI.budgetMs);
  const qs = [];
  const llm = { ask: async q => { qs.push(q); if (qs.length === 1) throw new Error('AI 응답을 읽지 못했습니다 (응답이 잘림)'); return { json: { decision: 'RAISE_STOP', stop_price: 1002, summary: '번 돈 지킴' } }; } };
  const said = [];
  const j = await A.runSellMeeting(llm, CTX(), { coin: '블레스', price: 1004.7 }, ['HOLD', 'SELL_ALL', 'SELL_HALF', 'RAISE_STOP'], { say: (a, t) => said.push(`${a}: ${t}`) });
  assert.equal(qs.length, 2);
  assert.equal(qs[0].maxTokens, A.SELL_AI.maxTokens); assert.ok(qs[0].timeoutMs > 0 && qs[0].noThink && qs[0].effort === 'low');
  assert.match(qs[0].system, /40자 이내/);
  assert.deepEqual(Object.keys(qs[1].schema.properties).sort(), ['decision', 'stop_price', 'summary'], '다시 묻기는 짧은 형식');
  assert.equal(qs[1].maxTokens, A.SELL_AI.retryTokens); assert.ok(qs[1].timeoutMs <= A.SELL_AI.budgetMs);
  assert.equal(j.decision, 'RAISE_STOP'); assert.equal(j.retry, 1);
  assert.ok(!said.some(t => /undefined/.test(t)), '의견 칸이 없으면 말 안 함');
  // 잘림이 아닌 오류·충전금 → 다시 안 묻고 위로 (엔진 코드 판단)
  const q2 = []; await assert.rejects(A.runSellMeeting({ ask: async q => { q2.push(q); throw new Error('시간 초과'); } }, CTX(), { coin: 'x' }, ['HOLD']), /시간 초과/);
  assert.equal(q2.length, 1);
});

// 엔진 매도 회의 (sellmeet.test 와 같은 틀)
async function engine(px, ask) {
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, sellMeet: true, aiDailyBudgetKRW: 10000, profitLock: 'live' });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.api = { ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: px, trade_timestamp: Date.now() })), candles: async () => Array(21).fill(k1(px, px, 1e6)), orderbook: async () => [], warnings: async () => [] };
  e.broker = { sell: async (st, p, pr) => ({ proceeds: p.qty * pr, avg: pr, fee: 0, qty: p.qty }) };
  const calls = [];
  e.llm = { ready: true, ask: async q => { calls.push(q); return ask(q, calls.length); } };
  e.prices = { 'KRW-BLESS': px };
  F.sfInstall(e);
  return { e, said, calls };
}
const cut = () => { throw new Error('AI 응답을 읽지 못했습니다 (응답이 잘림)'); };

test('회의 실패(두 번 다 잘림) + 수익 중 센 하락 → 코드 판단: 팖 (예전엔 그대로 지켜봄)', async () => {
  reset();
  const { e, said, calls } = await engine(1004.7, cut);
  e.cfg.profitLock = 'shadow'; // 📡 바로 팔기(실전 몫)를 끄고 회의 실패 길만 봄
  const p = bless({ mode: 'dry', maxPx: 1011 }); e.st.positions = [p];
  const a = await e.sellMeeting(p, '1분 만에 -0.68% 급락 (거래대금 평소의 4.3배)', 1004.7, { type: 'dump', c1: [], book: null });
  assert.equal(calls.length, 2, '잘림 → 짧은 형식으로 한 번 더');
  assert.equal(a.act, 'sell'); assert.equal(a.fb, 1);
  assert.equal(e.st.positions.length, 0, '팔림');
  assert.ok(said.some(t => /📡 지훈: AI 회의 실패 \(AI 응답을 읽지 못했습니다 \(응답이 잘림\)\) → 코드 판단: 센 하락 신호/.test(t)), said.join('\n'));
  assert.ok(!said.some(t => /그대로 지켜봅니다/.test(t)));
  assert.equal(S.load('sellmeets', []).at(-1).fb, 1);
});

test('회의 실패 코드 판단: 약한 신호 수익 중 → 손절선 본전+비용 위로 · 손실 중 → 규칙대로 그대로', async () => {
  reset();
  const s1 = F.sfFallback(bless(), 1002, 'giveback', CFG);
  assert.equal(s1.act, 'stop'); assert.ok(Math.abs(s1.stop - Math.min(1000 * 1.0028, 1002 * 0.999)) < 1e-6);
  const s2 = F.sfFallback(bless(), 1004, 'book', CFG); assert.equal(s2.act, 'stop'); assert.ok(Math.abs(s2.stop - 1002.8) < 1e-6);
  assert.equal(F.sfFallback(bless(), 997, 'dump', CFG).act, 'hold', '손실 중 → 규칙대로');
  assert.equal(F.sfFallback(bless(), 1002.5, 'dump', CFG).act, 'stop', '센 하락이어도 비용+0.15% 미만이면 손절선만');
  assert.equal(F.sfFallback(bless({ stop: 1003 }), 1004, 'book', CFG).act, 'hold', '손절선은 내리지 않음');
  // 엔진: 약한 신호 + 시간 초과 → 손절선 올림
  const { e, said } = await engine(1004, () => new Promise((_, no) => setTimeout(() => no(new Error('시간 초과')), 5)));
  const p = bless({ mode: 'dry' }); e.st.positions = [p];
  const a = await e.sellMeeting(p, '호가가 매도 쪽', 1004, { type: 'book', c1: [], book: null });
  assert.equal(a.act, 'stop'); assert.ok(p.stop > 1002 && p.stop < 1004);
  assert.ok(said.some(t => /AI 회의 실패 \(시간 초과\) → 코드 판단: 수익 중/.test(t)));
});

test('📡 센 하락 알림 + 잠금선 위 수익 → 회의 없이 바로 팖 (실전 · AI 0번)', async () => {
  reset();
  const { e, said, calls } = await engine(1004.7, cut);
  const p = bless({ mode: 'dry', maxPx: 1011 }); e.st.positions = [p];
  const a = await e.sellMeeting(p, '1분 만에 -0.68% 급락', 1004.7, { type: 'dump' });
  assert.equal(a.act, 'sell'); assert.equal(calls.length, 0); assert.equal(e.st.positions.length, 0);
  assert.ok(said.some(t => /📡 지훈: 블레스 .*회의 없이 바로 팝니다/.test(t)));
  // 손실·잠금선 아래 · 약한 신호면 예전처럼 회의
  const r2 = await engine(1001, () => ({ json: { decision: 'HOLD', stop_price: 0, summary: '속임수' } }));
  const p2 = bless({ mode: 'dry' }); r2.e.st.positions = [p2];
  await r2.e.sellMeeting(p2, '1분 급락', 1001, { type: 'dump' });
  assert.equal(r2.calls.length, 1); assert.equal(r2.e.st.positions.length, 1);
});

test('이익 잠금: 최고 +0.45% 찍으면 손절선 = 본전+비용+0.1% (바로 · 1분 솟았다 꺼져도) · 목표 70% → 최고 수익 절반 따라 올림', () => {
  reset();
  const rt = R.roundTripPct(CFG), lock = 1000 * (1 + (rt + 0.1) / 100);
  const p = bless();
  assert.equal(F.sfStep(p, 1004, CFG, T0 + 60e3), '', '+0.4% 는 아직');
  assert.equal(p.stop, 994.75);
  assert.equal(F.sfStep(p, 1004.6, CFG, T0 + 70e3), 'lock');
  assert.ok(Math.abs(p.stop - lock) < 1e-6, `${p.stop}`); assert.ok(p.stopHi >= p.stop);
  assert.equal(p.sf.b0, 994.75, '잠그기 전 손절선 (채점용)');
  // 따라 올림: 목표(1,009) 거리 70% = 1,006.3 넘음 → 최고 1,008 의 절반 = 1,004
  assert.equal(F.sfStep(p, 1008, CFG, T0 + 80e3), 'trail'); assert.ok(Math.abs(p.stop - 1004) < 1e-6);
  // 내려와도 손절선은 그대로 (안 내림)
  assert.equal(F.sfStep(p, 1005, CFG, T0 + 90e3), ''); assert.ok(Math.abs(p.stop - 1004) < 1e-6);
  assert.equal(R.checkExit(p, 1003.9, { phase: 'trade' }, CFG), 'stop', '잠금선에 닿으면 팖');
  // 솟았다 꺼짐: 최고가(maxPx)는 +1.1% 였고 지금 +0.47% → 잠금선은 지금 값 아래 여유까지만, 그래도 바로 걸림
  const q = bless({ maxPx: 1011 });
  assert.equal(F.sfStep(q, 1004.7, CFG, T0 + 60e3), 'trail');
  assert.ok(q.stop >= lock - 1e-9 && q.stop < 1004.7, `${q.stop}`);
  // 지금 값이 산 값 근처면 산 값 밑으로는 안 둠
  const z = bless({ maxPx: 1006 });
  assert.equal(F.sfStep(z, 1000.2, CFG, T0), ''); assert.equal(z.stop, 994.75);
});

test('손절선은 절대 안 내림 · 다른 장치가 더 높게 올렸으면 그대로 · ✋ 직접 주문 · 끔 · 그림자', () => {
  reset();
  const hi = bless({ stop: 1005, stopHi: 1005 });
  assert.equal(F.sfStep(hi, 1008, CFG, T0), ''); assert.equal(hi.stop, 1005);
  const hand = bless({ mode: 'hand' }); assert.equal(F.sfStep(hand, 1006, CFG, T0), ''); assert.equal(hand.stop, 994.75);
  const off = bless(); assert.equal(F.sfStep(off, 1008, { ...CFG, profitLock: 'off' }, T0), ''); assert.equal(off.stop, 994.75); assert.equal(off.sf, undefined, '끔 = 예전 그대로');
  const sh = bless(); assert.equal(F.sfStep(sh, 1005, { ...CFG, profitLock: 'shadow' }, T0), ''); assert.equal(sh.stop, 994.75); assert.ok(sh.sf.sh.s > 1002);
  // 모든 길: 📦 박스 · 📐 기술 · 🎯 데스크도 잠금
  for (const o of [{ grid: { lo: 990 }, own: true, scalp: false }, { via: 'tk:brk', tk: { w: 1 } }, { via: 'desk', dk: 1 }]) { const x = bless(o); assert.equal(F.sfStep(x, 1005, CFG, T0), 'lock', JSON.stringify(o)); }
  // 평균 단가가 바뀌면 최고가 새로
  const av = bless(); F.sfStep(av, 1005, CFG, T0); av.entry = 1003; assert.equal(F.sfTrack(av, 1004), 1004);
});

test('엔진 고리: 빠른 감시·5초 점검의 wallHold 뒤에 잠금 · 한 번만 말함', () => {
  reset();
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, CFG, { wallTrade: 'off' });
  assert.ok(F.sfInstall(e)); assert.equal(F.sfInstall(e), false);
  const p = bless(); e.st.positions = [p];
  e.wallHold(p, 1004.6); e.wallHold(p, 1004.8);
  assert.ok(p.stop > 1002);
  assert.equal(said.filter(t => /🔒 지훈: 블레스 최고/.test(t)).length, 1);
});

test('자가 점검: 잠금으로 판 최근 20번이 원래 계획보다 합 −1% 넘게 나쁘면 3일 느슨하게 (0.55% · 80%) · 아니면 그대로', () => {
  reset();
  const now = T0 + 86400e3;
  const v = F.sfLoad(); v.rows = Array.from({ length: 20 }, (_, i) => ({ lv: 1, at: T0 + i, d: -0.04 })); // 합 −0.8%
  assert.equal(F.sfReview(v, now), null);
  v.rows.push({ lv: 1, at: T0 + 30, d: -0.5 }); // 마지막 20번 합 −1.26%
  const rv = F.sfReview(v, now); assert.ok(rv && rv.sum < -1);
  F.sfSave(v); F.sfThReset();
  assert.deepEqual(F.sfTh(now + 1), { a: F.SF.aL, t: F.SF.tL, loose: true });
  const p = bless(); assert.equal(F.sfStep(p, 1005, CFG, now + 1, F.sfTh(now + 1)), '', '느슨하게: +0.5% 는 아직');
  assert.equal(F.sfStep(p, 1005.6, CFG, now + 2, F.sfTh(now + 2)), 'lock');
  assert.equal(F.sfTh(now + 4 * 86400e3).loose, false, '3일 뒤 원래대로');
  assert.equal(F.sfReview(F.sfLoad(), now + 4 * 86400e3), null, '느슨하게 뒤 새 증거만 셈');
});

test('채점: 잠금으로 판 값 vs 원래 손절선·목표로 들고 갔다면 (1분봉)', () => {
  const m = n => T0 + n * 60e3;
  const bar = (t, o, h, l, c) => ({ t, o, h, l, c });
  // 판 뒤 목표까지 감 → 잠금이 손해
  const it = { pid: 'b', m: 'KRW-BLESS', e: 1000, x: 1002.8, c: m(10), end: m(60), tg: 1009, rt: 0.18, lv: 1, s: 1002.8, b0: 994.75 };
  const g1 = F.sfGrade(it, [bar(m(11), 1003, 1006, 1002, 1005), bar(m(12), 1005, 1010, 1004, 1009)]);
  assert.equal(g1.why, 'target'); assert.ok(g1.d < 0);
  // 판 뒤 원래 손절까지 빠짐 → 잠금이 이득 (블레스)
  const g2 = F.sfGrade(it, [bar(m(11), 1002, 1002, 996, 997), bar(m(12), 997, 997, 990, 991)]);
  assert.equal(g2.why, 'stop'); assert.ok(g2.d > 0.7);
  // 그림자: 잠금선에 닿았으면 그 값
  const g3 = F.sfGrade({ ...it, lv: 0, st: m(5), x: 996 }, [bar(m(6), 1004, 1005, 1002, 1002.5)]);
  assert.ok(g3.d > 0.6);
});

test('⚙ 네 곳 · 💾 백업 · SW · 고정 파일 안 건드림 · 버전', () => {
  assert.equal(S.DEFAULT_SETTINGS.profitLock, 'shadow', '기본 그림자 (증명되면 자동 실전)');
  assert.match(read('app/index.html'), /<select name="profitLock"><option value="shadow">/);
  assert.match(read('app/js/settingsui.js'), /^\s*profitLock: \['safe', /m);
  const m = read('app/js/main.js');
  assert.match(m, /f\.elements\.profitLock\.value = \['live', 'shadow', 'off'\]/); assert.match(m, /c\.profitLock = \['live', 'shadow', 'off'\]/);
  assert.match(m, /sfInstall\(engine\)/);
  assert.match(read('app/sw.js'), /'js\/sellfix\.js'/);
  assert.match(read('app/js/engine-sell.js'), /this\.sfFallback\(cur, nowPx/);
  for (const f of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js', 'app/js/exitx.js', 'app/js/labhr.js', 'app/js/sellmeet.js']) assert.ok(!/sellfix|profitLock|sfFallback/.test(read(f)), f);
  assert.match(read('app/README.md'), /## v228\.179 🔒📡/);
  assert.equal(F.sfMode({}), 'shadow'); assert.equal(F.sfMode({ profitLock: 'off' }), 'off');
  assert.match(F.sfSum(CFG), /🔒 이익 잠금 실전/); assert.match(F.sfSum({}), /그림자 \(증명/);
});
test('💾 백업 키', async () => {
  const B = await import('../../app/js/backup.js');
  assert.ok(B.LEVER_KEYS.includes('sellFixSt') && B.LEVER_KEYS.includes('laneLadSt'));
});

test('🔒 그림자 기본: 손절선 안 올리고 올린 때·값만 적음 → 채점은 그 시각부터 그 선 · 증명(30건·5일·합>0·t>1.5)되면 자동 실전', () => {
  reset();
  const sh = { ...CFG, profitLock: 'shadow' };
  const p = bless();
  F.sfStep(p, 1004.6, sh, T0 + 60e3); F.sfStep(p, 1008, sh, T0 + 120e3);
  assert.equal(p.stop, 994.75, '그림자는 손절선 그대로');
  assert.equal(p.sf.sh.p.length, 2);
  const it = F.sfQueue(p, { exit: 996 }, sh, T0 + 600e3);
  assert.equal(it.lv, 0);
  // 둘째 선(1,004)은 2분 뒤부터 → 1분봉 저가 1,003 에서 걸림
  const bar = (n, o, h, l, c) => ({ t: T0 + n * 60e3, o, h, l, c });
  const g = F.sfGrade(it, [bar(1, 1004, 1005, 1003.5, 1004), bar(3, 1006, 1007, 1003, 1003)]);
  assert.equal(g.w, 1004); assert.ok(g.d > 0.7);
  // 증명
  const v = F.sfLoad(); v.rows = Array.from({ length: 29 }, (_, i) => ({ lv: 0, at: T0 + i * 0.2 * 86400e3, d: i % 3 ? 0.2 : -0.05 }));
  assert.equal(F.sfProve(v, T0 + 7 * 86400e3), null, '29건은 아직');
  v.rows.push({ lv: 0, at: T0 + 6 * 86400e3, d: 0.1 });
  const pr = F.sfProve(v, T0 + 7 * 86400e3); assert.ok(pr && pr.t > 1.5 && v.pro > 0);
  F.sfSave(v); F.sfThReset();
  assert.equal(F.sfEff(sh), 'live');
  const q = bless(); assert.equal(F.sfStep(q, 1004.6, sh, T0 + 7 * 86400e3 + 1), 'lock', '증명 뒤엔 실전으로 올림');
  assert.equal(F.sfEff({ profitLock: 'off' }), 'off', '끔은 증명돼도 끔');
  // 5일 안 됨 · 합 < 0 → 증명 안 됨
  const v2 = { rows: Array.from({ length: 40 }, (_, i) => ({ lv: 0, at: T0 + i * 1e3, d: 0.3 })), pro: 0 };
  assert.equal(F.sfProve(v2, T0), null);
  reset();
});

test('📈 일지: 최고·최저 시각 · 판 뒤 20분 값 (post20 · p20)', async () => {
  reset(); S.save('journal', []);
  const p = bless();
  F.sfPk(p, 1003, T0 + 60e3); F.sfPk(p, 1011, T0 + 120e3); F.sfPk(p, 997, T0 + 300e3); F.sfPk(p, 1002, T0 + 400e3);
  const tr = { at: new Date(T0 + 600e3).toISOString(), pid: 'bless', market: 'KRW-BLESS', exit: 999.6, pct: -0.04 };
  F.sfMark(p, tr, T0 + 600e3);
  assert.equal(tr.peakAt, new Date(T0 + 120e3).toISOString()); assert.equal(tr.troughAt, new Date(T0 + 300e3).toISOString()); assert.equal(tr.minPct, -0.3);
  S.save('journal', [tr]);
  const due = T0 + 600e3 + 20 * 60e3;
  const e = { cfg: { ...CFG }, ui: { say: () => {} }, api: { candles: async () => [k1(1001, 1005, 1, due - 60e3), k1(1005, 1007, 1, due + 60e3)] } };
  await F.sfTick(e, due + 2 * 60e3);
  const j = S.load('journal', [])[0];
  assert.equal(j.post20, 1005); assert.ok(Math.abs(j.p20 - 0.54) < 0.01);
  assert.equal(F.sfLoad().p20.length, 0);
  reset();
});

// ── 🪜 사다리 ──
const L = await import('../../app/js/sellfix.js');
const tr = (via, pct, i, o = {}) => ({ at: new Date(T0 - 1e9 + i * 60e3).toISOString(), via, pct, mode: 'live', market: 'KRW-X', ...o });
test('🪜 길 크기 사다리: 증명 전 15,000 · 30번+합>0 30,000 · 60번+t>2 50,000 · 100번+최근30>0 100,000 · 최근 15번 합<0 한 칸 내림', () => {
  assert.equal(L.ldLevel([]), 0);
  assert.equal(L.ldLevel(Array(29).fill(0.1)), 0);
  assert.equal(L.ldLevel(Array.from({ length: 30 }, (_, i) => (i % 2 ? 0.3 : -0.1))), 1);
  const good = n => Array.from({ length: n }, (_, i) => (i % 3 ? 0.4 : -0.2));
  assert.equal(L.ldLevel(good(60)), 2);
  assert.equal(L.ldLevel(good(100)), 3);
  assert.equal(L.ldLevel([...good(100), ...Array(15).fill(-0.5)]) < 3, true, '최근 15번 손해 → 내림');
  assert.equal(L.ldLevel([...good(60), ...Array(15).fill(-0.05)]), 1);
});

function ladEng(trades, mode = 'live') {
  const said = [];
  S.save('journal', trades); S.save(L.LD.key, null);
  const e = { cfg: { ...CFG, mode }, ui: { say: (a, t) => said.push(`${a}: ${t}`) }, prices: { 'KRW-X': 1000 } };
  return { e, said };
}
test('🪜 금액 맨 마지막 한도 (실전만 · 더 키우지 않음) · 단계 바뀌면 🎯 유진 한 줄', () => {
  const { e, said } = ladEng([]);
  assert.equal(L.ldKrw(e, 'KRW-X', 40000, { via: 'tk:brk' }), 15000);
  assert.equal(L.ldKrw(e, 'KRW-X', 9000, { via: 'tk:brk' }), 9000, '원래 더 작으면 그대로');
  assert.equal(L.ldKrw({ ...e, cfg: { mode: 'dry' } }, 'KRW-X', 40000, { via: 'tk:brk' }), 40000, '모의는 그대로');
  S.save('journal', Array.from({ length: 30 }, (_, i) => tr('desk', i % 2 ? 0.3 : -0.1, i)));
  assert.equal(L.ldKrw(e, 'KRW-X', 40000, { via: 'desk' }), 30000);
  assert.ok(said.some(t => /^DESK: 🎯 유진: desk 길 크기 15,000 → 30,000원/.test(t)), said.join('\n'));
  assert.equal(L.ldKrw(e, 'KRW-X', 40000, { via: 'tk:brk' }), 15000, '길마다 따로');
  assert.equal(L.ldKrw(e, 'KRW-X', 40000, {}), 15000, '회의 길도 사다리');
});

test('🪜 나쁜 길 → 그림자 (실전 주문 안 함 · 연습 기록) → 연습 최근 합 > 0 이면 15,000원으로 다시 (그 뒤 거래만 셈)', async () => {
  const bad = Array.from({ length: 30 }, (_, i) => tr('grid', i % 4 ? -0.4 : 0.2, i));
  const { e, said } = ladEng(bad);
  await assert.rejects(async () => L.ldKrw(e, 'KRW-X', 40000, { via: 'grid', stopPct: 1, targetPct: 1 }, T0), err => err.nofill && err.ldShadow);
  assert.ok(said.some(t => /grid 길 .*그림자로 내림/.test(t)));
  let v = L.ldLoad(); assert.ok(v.lanes.grid.sh > 0); assert.equal(v.paper.length, 1);
  assert.equal(v.paper[0].mm, 60);
  // 연습 채점: 1분봉 목표 닿음 → +1% − 비용
  const bars = [k1(1000, 1011, 1, T0 + 60e3, 1011, 999)];
  e.api = { candles: async () => bars };
  await L.ldTick(e, T0 + 63 * 60e3);
  v = L.ldLoad(); assert.ok(Math.abs(v.paper[0].d - (1 - R.roundTripPct(e.cfg))) < 1e-6);
  // 연습 15번 + 합>0 → 다시 실전 (1단계)
  for (let i = 1; i < 15; i++) v.paper.push({ lane: 'grid', m: 'KRW-X', at: T0 + i, px: 1000, sp: 1, tp: 1, mm: 60, d: 0.2 });
  S.save(L.LD.key, v);
  assert.equal(L.ldKrw(e, 'KRW-X', 40000, { via: 'grid' }, T0 + 2 * 3600e3), 15000);
  assert.ok(said.some(t => /grid 길 연습 최근 15번 합 \+.*다시 실전/.test(t)));
  assert.equal(L.ldLoad().lanes.grid.sh, 0, '예전 나쁜 거래는 다시 산 뒤엔 안 셈');
  // 더 사기(posId)도 그림자면 실전 주문 안 함
  const v2 = L.ldLoad(); v2.lanes.grid.sh = T0 + 2.5 * 3600e3; S.save(L.LD.key, v2);
  await assert.rejects(async () => L.ldKrw(e, 'KRW-X', 40000, { via: 'grid', posId: 'p1' }, T0 + 3 * 3600e3), err => err.ldShadow);
});

test('🚫 유진 코드 길이 수익으로 판 코인 30분 금지 (회의 길 · 손해 · 더 사기는 그대로)', () => {
  const { e } = ladEng([], 'dry');
  assert.equal(L.ldClose(e, { market: 'KRW-X', via: 'desk', pct: 0.4 }, T0), true);
  assert.throws(() => L.ldKrw(e, 'KRW-X', 20000, { via: 'tk:brk' }, T0 + 10 * 60e3), err => err.nofill && /30분/.test(err.message));
  assert.equal(L.ldKrw(e, 'KRW-X', 20000, { via: 'meet' }, T0 + 10 * 60e3), 20000, '회의 길은 그대로');
  assert.equal(L.ldKrw(e, 'KRW-X', 20000, { via: 'desk', posId: 'a' }, T0 + 10 * 60e3), 20000, '더 사기는 그대로');
  assert.equal(L.ldKrw(e, 'KRW-X', 20000, { via: 'desk' }, T0 + 31 * 60e3), 20000, '30분 뒤 풀림');
  assert.equal(L.ldClose(e, { market: 'KRW-Y', via: 'desk', pct: -0.2 }, T0), false, '손해는 금지 없음');
  assert.equal(L.ldClose(e, { market: 'KRW-Y', via: 'meet', pct: 0.5 }, T0), false, '회의 길 수익은 금지 없음');
});

test('엔진 고리: brdKrw 뒤 사다리 · 판 때 일지 칸 · 30분 금지', () => {
  S.save('journal', []); S.save(L.LD.key, null); reset();
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? () => {} : () => {}) }));
  Object.assign(e.cfg, CFG, { wallTrade: 'off', mode: 'live' });
  F.sfInstall(e);
  assert.equal(e.brdKrw('KRW-X', 60000, { via: 'desk' }), 15000);
  const p = bless(); e.wallHold(p, 1003, T0 + 1e3); e.wallHold(p, 1001, T0 + 2e3);
  const trade = { at: new Date(T0 + 5e3).toISOString(), pid: 'bless', market: 'KRW-BLESS', via: 'desk', exit: 1002, pct: 0.1 };
  e.wallClose(p, trade);
  assert.ok(trade.peakAt && trade.troughAt);
  assert.ok(L.ldLoad().ban['KRW-BLESS'] > Date.now());
  reset(); S.save(L.LD.key, null);
});

test('검토: 회의로 산 거래(mno · 즉시·급등 회의 via)는 수익으로 팔아도 30분 금지 안 검', () => {
  const { e } = ladEng([], 'dry');
  S.save(L.LD.key, null);
  assert.equal(L.ldClose(e, { market: 'KRW-Q', via: 'upbit', mno: 12, pct: 0.6 }, T0), false, '회의 번호가 있으면 회의 길');
  assert.equal(L.ldClose(e, { market: 'KRW-Q', via: 'instant', pct: 0.6 }, T0), false);
  assert.equal(L.ldClose(e, { market: 'KRW-Q', via: 'surge', pct: 0.6 }, T0), false);
  assert.equal(L.ldClose(e, { market: 'KRW-Q', via: 'grid', pct: 0.6 }, T0), true, '코드 길은 금지');
});

test('검토: 주문 직전 관문이 금액을 키워도(🧱 벽 크기 ↑) 사다리 한도 위로 안 감', async () => {
  S.save('journal', []); S.save(L.LD.key, null); reset();
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  Object.assign(e.cfg, CFG, { mode: 'live' });
  e.preBuyGate = async () => ({ krw: 90000, px: 0 });
  F.sfInstall(e);
  const plan = { via: 'desk' };
  const k = e.brdKrw('KRW-Z', 40000, plan);
  assert.equal(k, 15000);
  const g = await e.preBuyGate('KRW-Z', k, 100, plan);
  assert.equal(g.krw, 15000);
  const g2 = await e.preBuyGate('KRW-Z', 40000, 100, {});
  assert.equal(g2.krw, 90000, '사다리 없는 매수는 그대로');
});
