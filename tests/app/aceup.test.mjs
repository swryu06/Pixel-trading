// ⏳📊📝 v228.67 👔 승우 승인률 올리기: 조건부 승인 · 체결 힘 먼저 · 놓친 수익 오답노트
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const C = await import('../../app/js/acecond.js');
const F = await import('../../app/js/aceflow.js');
const N = await import('../../app/js/acenote.js');
const U = await import('../../app/js/aceup.js');
const W = await import('../../app/js/waitshow.js');
const B = await import('../../app/js/backup.js');
const UI = await import('../../app/js/settingsui.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const DAY = 86400e3, T0 = Date.UTC(2026, 11, 20, 3, 0, 0);
const reset = () => { mem.clear(); U._auReset(); };

// ── ⏳ 조건부 승인
test('⏳ acParse: 고정 목록·방향·범위만 · 가격 조건은 추격 한도·손절 사이 · 시간 1~5분', () => {
  const o = { px0: 1000, sp: 1 };
  assert.deepEqual(C.acParse({ kind: 'flowSpeed', op: '>=', value: 1, ttlMin: 5 }, o), { k: 'flowSpeed', op: '>=', v: 1, ttl: 5 });
  assert.deepEqual(C.acParse({ kind: 'buyRatio', op: '>=', value: 60, ttlMin: 3.4 }, o), { k: 'buyRatio', op: '>=', v: 60, ttl: 3 });
  assert.equal(C.acParse({ kind: 'flowSpeed', op: '>=', value: 1, ttlMin: 30 }, o).ttl, 5, '5분 넘으면 5');
  assert.equal(C.acParse({ kind: 'flowSpeed', op: '>=', value: 1, ttlMin: 0 }, o).ttl, 5, '없으면 5');
  for (const bad of [{ kind: 'none', op: '>=', value: 1, ttlMin: 5 }, { kind: 'rsi', op: '>=', value: 50, ttlMin: 5 }, { kind: 'flowSpeed', op: '<=', value: 1, ttlMin: 5 }, { kind: 'flowSpeed', op: '>=', value: 0.1, ttlMin: 5 }, { kind: 'buyRatio', op: '>=', value: 40, ttlMin: 5 }, { kind: 'bigShare', op: '>=', value: 30, ttlMin: 5 }, { kind: 'wallEaten', op: '>=', value: 5, ttlMin: 5 }, { kind: 'flowSpeed', op: '>=', value: NaN, ttlMin: 5 }, null, 'x'])
    assert.equal(C.acParse(bad, o), null, JSON.stringify(bad));
  // 가격 위: 지금보다 위 · min(0.5%, 손절×0.5)=0.5% 안
  assert.ok(C.acParse({ kind: 'priceAbove', op: '>=', value: 1004, ttlMin: 5 }, o));
  assert.equal(C.acParse({ kind: 'priceAbove', op: '>=', value: 1006, ttlMin: 5 }, o), null, '추격 한도 밖');
  assert.equal(C.acParse({ kind: 'priceAbove', op: '>=', value: 999, ttlMin: 5 }, o), null, '지금보다 아래');
  assert.equal(C.acRunPct(0.6), 0.3, '손절 0.6% → 0.3%');
  assert.equal(C.acParse({ kind: 'priceAbove', op: '>=', value: 1004, ttlMin: 5 }, { px0: 1000, sp: 0.6 }), null);
  // 눌림: 지금보다 아래 · 손절 위
  assert.ok(C.acParse({ kind: 'pullbackTo', op: '<=', value: 995, ttlMin: 5 }, o));
  assert.equal(C.acParse({ kind: 'pullbackTo', op: '<=', value: 990, ttlMin: 5 }, o), null, '손절 값');
  assert.equal(C.acParse({ kind: 'pullbackTo', op: '<=', value: 1001, ttlMin: 5 }, o), null);
  assert.equal(C.acText({ k: 'flowSpeed', op: '>=', v: 1, ttl: 5 }), '체결 속도 1배 넘으면 삼 (5분)');
  assert.equal(C.acSay({ k: 'flowSpeed', op: '>=', v: 1, ttl: 5 }, true), '⏳ 승우 조건부: 체결 속도 1배 넘으면 삼 (5분)');
  assert.match(C.acSay({ k: 'flowSpeed', op: '>=', v: 1, ttl: 5 }, false), /👻 기록만/);
  const sc = C.AC_SCHEMA();
  assert.deepEqual(sc.properties.kind.enum, [...C.AC_KINDS, 'none']); assert.equal(sc.additionalProperties, false);
  assert.ok(C.AC_RULE.length < 600);
});

test('⏳ acVal·acMet: 체결 수 적으면 모름 · 큰 체결 비중 · 벽 없어지면 다 먹힘', () => {
  const t = { n: 12, paceX: 1.2, buyPct1: 70, buyPct: 60, valKRW: 1e7, whaleBuy: 6e6, whaleSell: 0, askWall: { eatPct: 30 } };
  assert.equal(C.acMet({ k: 'flowSpeed', op: '>=', v: 1 }, t, 100), true);
  assert.equal(C.acMet({ k: 'flowSpeed', op: '>=', v: 1.5 }, t, 100), false);
  assert.equal(C.acMet({ k: 'buyRatio', op: '>=', v: 65 }, t, 100), true);
  assert.equal(C.acVal('bigShare', t, 100), 60); assert.equal(C.acMet({ k: 'bigShare', op: '<=', v: 50 }, t, 100), false);
  assert.equal(C.acMet({ k: 'wallEaten', op: '>=', v: 50 }, t, 100), false);
  assert.equal(C.acVal('wallEaten', { ...t, askWall: null }, 100, { ob: true, wallPx: 100 }), 100, '본 벽 가격 위에서 거래 + 벽 없음 → 먹힘');
  assert.equal(C.acMet({ k: 'flowSpeed', op: '>=', v: 1 }, { ...t, n: 3 }, 100), false, '체결 3건이면 모름');
  assert.equal(C.acMet({ k: 'priceAbove', op: '>=', v: 101 }, null, 101), true);
  assert.equal(C.acMet({ k: 'pullbackTo', op: '<=', v: 99 }, null, 99.5), false);
});

// 1분봉 (KST 글자 시각)
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const barsFrom = (at, n, f) => Array.from({ length: n }, (_, i) => { const t = at - (at % 60e3) + i * 60e3, p = f(i); return { t: kst(t), open: p, high: p * 1.0005, low: p * 0.9995, close: p }; });

test('⏳ 채점: x0(회의 때) · x1(조건 닿을 때) · 비용 뺌 · 봉 모자라면 null', () => {
  const at = T0, e = { at, px0: 1000, sp: 1, tp: 1.5, mAt: at + 2 * 60e3, mPx: 1002 };
  const up = barsFrom(at, 80, i => 1000 + i * 0.6); // 천천히 올라 목표 닿음
  const g = C.acGradeRow(e, up, 0.2);
  assert.ok(Number.isFinite(g.x0) && Number.isFinite(g.x1)); assert.ok(g.x0 > 1 && g.x1 > 1);
  assert.equal(C.acGradeRow({ ...e, mAt: 0 }, up, 0.2).x1, undefined, '안 닿았으면 x1 없음');
  assert.equal(C.acGradeRow(e, up.slice(0, 5), 0.2), null);
  const dn = barsFrom(at, 80, i => 1000 - i * 0.5);
  assert.ok(C.acGradeRow(e, dn, 0.2).x0 < 0, '손절');
});

const xRows = (n, f, o = {}) => Array.from({ length: n }, (_, i) => ({ id: 'r' + i, at: T0 + i * 60e3, m: 'KRW-A', k: 'flowSpeed', op: '>=', v: 1, ttl: 5, px0: 100, sp: 1, tp: 1.5, out: 'met', mAt: T0 + i * 60e3 + 1, mPx: 100, x0: 0, x1: f(i), ...o }));
test('⏳ 증명 → 실전 · 실전 20건 합 < 0 → 3일 그림자 → 다시 실전 · ⚙ shadow·off', () => {
  reset();
  const cfg = { aceCond: 'auto' };
  S.save(C.AC.st, { go: 1, ph: 'shadow' }); // v228.221: 3일 연습 뒤 심판 보류로 다시 증명하는 길
  S.save(C.AC.log, xRows(29, i => 0.3 + (i % 3) * 0.1));
  assert.equal(C.acTick(cfg, { trades: () => [], preds: () => [] }, T0), null, '29건이면 아직');
  assert.equal(C.acLive(cfg, T0), false);
  S.save(C.AC.log, xRows(30, i => 0.3 + (i % 3) * 0.1));
  assert.equal(C.acTick({ aceCond: 'shadow' }, { trades: () => [], preds: () => [] }, T0), null, '⚙ shadow 는 기록만');
  const t1 = C.acTick(cfg, { trades: () => [], preds: () => [] }, T0);
  assert.match(t1.say, /증명/); assert.equal(C.acLive(cfg, T0), true); assert.equal(C.acLive({ aceCond: 'shadow' }, T0), false);
  // 보통 승인보다 0.1%p 넘게 나쁘면 증명 안 됨
  const preds = [];
  for (let i = 0; i < 20; i++) { const at = new Date(T0 - DAY + i * 60e3).toISOString(); preds.push({ src: 'TEAM', at, market: 'KRW-B', xr: 0.8 }, { src: 'ACE', at, market: 'KRW-B', verdict: 'BUY', conf: 70 }); }
  assert.equal(C.acProof(S.load(C.AC.log, []), preds).ok, false, '보통 승인 0.8% > 조건부 0.4%+0.1');
  const tr = Array.from({ length: 20 }, (_, i) => ({ mode: 'live', pct: -0.3, at: new Date(T0 + 1000 + i).toISOString(), ai: { acd: 1 }, market: 'KRW-A' }));
  const t2 = C.acTick(cfg, { trades: () => tr, preds: () => [] }, T0 + 1e5);
  assert.match(t2.say, /3일 그림자/); assert.equal(C.acLive(cfg, T0 + 2e5), false);
  const t3 = C.acTick(cfg, { trades: () => tr, preds: () => [] }, T0 + 1e5 + 3 * DAY + 1);
  assert.match(t3.say, /다시 실전/); assert.equal(C.acLive(cfg, T0 + 1e5 + 3 * DAY + 2), true);
  assert.equal(C.acTick(cfg, { trades: () => tr, preds: () => [] }, T0 + 1e5 + 3 * DAY + 5), null, '그 뒤 거래만 셈');
  assert.equal(C.acLive({ aceCond: 'off' }, T0 + 1e5 + 3 * DAY + 2), false);
});

// 가짜 엔진 (acMethods 만)
function fakeEng({ live = false, ticks = [], busy = false } = {}) {
  const said = [], props = [];
  const e = Object.assign({
    cfg: { aceCond: live ? 'auto' : 'shadow', feePct: 0.04, slippagePct: 0.05 }, st: { positions: [], waits: [] }, busy, buyN: 0, said, props, timer: 1,
    ui: { say: (w, t) => said.push([w, t]), busy: () => {} }, save() {}, needConf: () => 65,
    api: { ticks: async () => ticks, orderbook: async () => [], candles: async () => [] },
    async propose(res) { props.push(res); return 'buy'; },
  }, C.acMethods);
  if (live) S.save(C.AC.st, { go: 1, ph: 'live', from: 0 });
  return e;
}
const tk = (n, px, now, buy = true) => Array.from({ length: n }, (_, i) => ({ timestamp: now - (n - i) * 1000, trade_price: px, trade_volume: 1, ask_bid: buy ? 'BID' : 'ASK' }));
const res0 = (o = {}) => ({ market: 'KRW-A', name: '에이', mno: 7, decision: 'HOLD', reason: 'ace', acd: { k: 'priceAbove', op: '>=', v: 1003, ttl: 5 }, pick: { ticker: { price: 1000 } }, plan: { stop_price: 990, target_price: 1015 }, ace: { decision: 'HOLD', confidence: 55 }, guard: { size_multiplier: 0.8 }, ...o });

test('⏳ 엔진 그림자: 조건 닿으면 기록만 (주문 없음) · 시간 지나면 exp · 같은 코인 새 조건이 덮음', async () => {
  reset();
  const now = T0, e = fakeEng({ ticks: tk(10, 1004, T0) });
  e.acAdd(res0(), now);
  let lg = S.load(C.AC.log, []);
  assert.equal(lg.length, 1); assert.deepEqual([lg[0].k, lg[0].px0, lg[0].sp, lg[0].tp, lg[0].mno, lg[0].live], ['priceAbove', 1000, 1, 1.5, 7, undefined]);
  await e.acTickE(now + 11e3);
  lg = S.load(C.AC.log, []);
  assert.equal(lg[0].out, 'met'); assert.equal(lg[0].mPx, 1004); assert.equal(e.props.length, 0, '그림자는 안 삼');
  assert.ok(e.said.some(([, t]) => /그림자: 주문 없이 기록만/.test(t)));
  // 안 닿고 시간 지남
  const e2 = fakeEng({ ticks: tk(10, 1001, T0) }); reset();
  e2.acAdd(res0(), now); e2.acAdd(res0({ acd: { k: 'priceAbove', op: '>=', v: 1002, ttl: 1 } }), now + 1);
  lg = S.load(C.AC.log, []); assert.equal(lg[0].out, 'repl'); assert.equal(e2.acOn.length, 1);
  await e2.acTickE(now + 2 * 60e3);
  assert.equal(S.load(C.AC.log, []).at(-1).out, 'exp');
  // 손절 값 아래로 → stop
  reset(); const e3 = fakeEng({ ticks: tk(10, 989, T0) }); e3.acAdd(res0(), now); await e3.acTickE(now + 11e3);
  assert.equal(S.load(C.AC.log, [])[0].out, 'stop');
  // 결과가 BUY 거나 조건 없으면 안 받음 · ⚙ 끔
  reset(); const e4 = fakeEng(); assert.equal(e4.acAdd(res0({ decision: 'BUY' }), now), null); assert.equal(e4.acAdd(res0({ acd: null }), now), null);
  e4.cfg.aceCond = 'off'; assert.equal(e4.acAdd(res0(), now), null);
});

test('⏳ 엔진 실전: 닿으면 회의 결과 그대로 · 지금 가격에 손절·목표 같은 % · 엔진 propose · 표시 · 추격 한도·바쁨·보유', async () => {
  reset();
  const now = Date.now(), e = fakeEng({ live: true, ticks: tk(10, 1004, now) }); // 표시(acwOf)는 지금 시각으로 끝 검사
  e.st.reMeet = { market: 'KRW-A' };
  e.acAdd(res0(), now);
  assert.equal(e.st.acW.m, 'KRW-A'); assert.equal(e.st.acW.px, 1003, '가격 조건이면 그 값');
  const wb = W.waitBuyOf(e.st);
  assert.equal(wb.k, 'acond'); assert.equal(W.KIND_KO.acond, '⏳ 승우 조건부'); assert.deepEqual(W.wbIn(wb), wb);
  await e.acTickE(now + 11e3);
  assert.equal(e.props.length, 1);
  const r = e.props[0];
  assert.equal(r.decision, 'BUY'); assert.equal(r.pick.ticker.price, 1004); assert.equal(r.pick.seenAt, now + 11e3);
  assert.ok(Math.abs(r.plan.stop_price - 990 * 1.004) < 1e-6 && Math.abs(r.plan.target_price - 1015 * 1.004) < 1e-6, '같은 %');
  assert.deepEqual([r.ace.decision, r.ace.confidence, r.ace.noCal, r.ace.acd, r.ai.acd, r.guard.size_multiplier, r.mno], ['BUY', 65, true, 1, 1, 0.5, 7]);
  assert.equal(e.st.reMeet, null, '샀으니 재회의 안 함'); assert.equal(e.st.acW, undefined, '표시 지움');
  assert.equal(S.load(C.AC.log, [])[0].out, 'buy'); assert.equal(e.busy, false);
  // 추격 한도 넘음 (회의 1000 · 손절 1% → 0.5%) → run · 안 삼
  reset(); const e2 = fakeEng({ live: true, ticks: tk(10, 1006, now) });
  e2.acAdd(res0({ acd: { k: 'priceAbove', op: '>=', v: 1003, ttl: 5 } }), now);
  await e2.acTickE(now + 11e3);
  assert.equal(e2.props.length, 0); assert.equal(S.load(C.AC.log, []).at(-1).out, 'run');
  // 바쁘면 다음에 (끝내지 않음)
  reset(); const e3 = fakeEng({ live: true, ticks: tk(10, 1004, now), busy: true });
  e3.acAdd(res0(), now); await e3.acTickE(now + 11e3);
  assert.equal(e3.props.length, 0); assert.equal(e3.acOn.length, 1); assert.equal(S.load(C.AC.log, [])[0].out, undefined);
  e3.busy = false; await e3.acTickE(now + 22e3); assert.equal(e3.props.length, 1);
  // 이미 들고 있으면 안 삼
  reset(); const e4 = fakeEng({ live: true, ticks: tk(10, 1004, now) }); e4.st.positions = [{ market: 'KRW-A' }];
  e4.acAdd(res0(), now); await e4.acTickE(now + 11e3);
  assert.equal(e4.props.length, 0); assert.equal(S.load(C.AC.log, [])[0].out, 'held');
  // 10초 안 다시 부르면 안 봄
  reset(); const e5 = fakeEng({ live: true, ticks: tk(10, 1004, now) }); e5.acAt = now; e5.acAdd(res0(), now); await e5.acTickE(now + 5e3); assert.equal(e5.props.length, 0);
});

test('⏳ 엔진 설치: buyStep 뒤 조건 받기 · tick 뒤 보기 (설치 자리 simpass · engine.js 안 바꿈)', async () => {
  reset();
  class E { constructor() { this.cfg = { aceCond: 'auto' }; this.st = { positions: [], waits: [] }; this.ui = { say() {} }; this.ticks = 0; } async buyStep() { return 'zen'; } async tick() { this.ticks++; return 1; } save() {} }
  C.acInstall(E);
  const e = new E(); let seen = 0; e.acTickE = async () => { seen++; };
  assert.equal(await e.buyStep({ ...res0(), others: [res0({ market: 'KRW-B', name: '비' })] }), 'zen');
  assert.deepEqual(e.acOn.map(x => x.m), ['KRW-A', 'KRW-B']);
  assert.equal(await e.tick(), 1); assert.equal(seen, 1);
  assert.match(read('app/js/simpass.js'), /import\('\.\/acecond\.js'\)\.then\(m => m\.acInstall\(Engine\)\)/, '설치 자리');
  const { Engine } = await import('../../app/js/engine.js'); await new Promise(r => setTimeout(r, 50));
  assert.equal(typeof Engine.prototype.acTickE, 'function'); assert.equal(Engine.prototype.acInst, 1);
  assert.equal(execFileSync('git', ['diff', 'HEAD', '--', 'app/js/engine.js', 'app/js/broker.js', 'server'], { cwd: new URL('../../', import.meta.url) }).toString(), '', 'engine.js·broker.js·서버 그대로');
});

// ── 📊 체결 힘 먼저
const PK = { tape: { n: 7, valKRW: 8e6, paceX: 0.5, buyPct1: 98, buyPct: 95, whaleN: 1, whaleBuy: 6.99e6, whaleSell: 0, askWall: { distPct: 0.07, eatPct: 4, krw: 2e7 }, depthRatio: 1.3 }, book: { spreadPct: 0.12 }, upbit: { bithumbVsUpbitPct: -0.3, usualPct: 0.1 }, ubt: { buy: 62 } };
test('📊 체결 힘 묶음: 숫자만 · ≤ 400자 · 없으면 빈 글 · 짧은 기록 글', () => {
  const s = F.afBlock(PK);
  assert.ok(s.startsWith('📊 체결 힘')); assert.ok(s.length <= 400, s.length);
  for (const w of ['3분 체결 7건', '속도 평소의 0.5배', '시장가 매수 1분 98% · 3분 95%', '큰 체결 1건 = 체결 금액의 87%', '위 0.07% 매도벽 소진 4%', '호가 차이 0.12%', '업비트보다 0.4%p 덜 오름', '업비트 사는 체결 62%']) assert.ok(s.includes(w), w);
  assert.equal(F.afBlock({}), ''); assert.equal(F.afBlock(null), '');
  assert.equal(F.afShort(PK), '속도0.5배·매수1분98%·큰체결87%·벽소진4%');
  assert.ok(F.afBlock({ tape: { ...PK.tape, n: 3 } }).includes('(적음)'));
  assert.ok(F.afBlock(PK, 50).length <= 50);
});

test('📊 기록 · 승인률 전/후 · 자동 빼기 (켠 뒤 승인 실전 20건 합 < 0 이고 전보다 나쁨) → 3일 → 다시', () => {
  reset();
  const cfg = { aceFlow: 'on' };
  assert.equal(F.afUse(cfg, T0), true); assert.equal(F.afUse({ aceFlow: 'off' }, T0), false);
  // 그 전 Haiku 승인 (acehk 기록) 20건 +0.1
  S.save('aceHkLog', Array.from({ length: 20 }, (_, i) => ({ at: T0 - DAY + i, m: 'KRW-P', mno: 100 + i, e: 'h' })));
  const tr = [];
  for (let i = 0; i < 20; i++) tr.push({ mode: 'live', pct: 0.1, mno: 100 + i, market: 'KRW-P', at: new Date(T0 - DAY + i * 1000).toISOString() });
  for (let i = 0; i < 20; i++) { F.afMark({ m: 'KRW-A', mno: 200 + i, f: 1, ok: 1, s: 'x' }, T0 + i); tr.push({ mode: 'live', pct: -0.2, mno: 200 + i, market: 'KRW-A', at: new Date(T0 + i * 1000).toISOString() }); }
  assert.equal(F.afState().first, T0);
  const x = F.afTrades(tr); assert.equal(x.after.length, 20); assert.equal(x.before.length, 20);
  const t1 = F.afTick(cfg, () => tr, T0 + 1e5);
  assert.match(t1.say, /3일 뺌/); assert.equal(F.afUse(cfg, T0 + 2e5), false);
  const t2 = F.afTick(cfg, () => tr, T0 + 1e5 + 3 * DAY + 1); assert.match(t2.say, /다시 켬/);
  assert.equal(F.afUse(cfg, T0 + 1e5 + 3 * DAY + 2), true);
  assert.equal(F.afTick(cfg, () => tr, T0 + 1e5 + 3 * DAY + 5), null, '그 뒤 거래만');
  // 승인률 전/후
  reset();
  const preds = [];
  for (let i = 0; i < 4; i++) { const at = new Date(T0 - DAY + i * 6e5).toISOString(); preds.push({ src: 'TEAM', at, market: 'KRW-Q', xr: i - 1 }, { src: 'ACE', at, market: 'KRW-Q', verdict: i % 2 ? 'BUY' : 'HOLD' }); }
  const at2 = T0 + 6e5; preds.push({ src: 'TEAM', at: new Date(at2 - 60e3).toISOString(), market: 'KRW-R', xr: 0.9 });
  F.afMark({ m: 'KRW-R', f: 1, ok: 1 }, at2); F.afMark({ m: 'KRW-S', f: 1, ok: 0 }, at2 + 1);
  const st = F.afStats(preds);
  assert.deepEqual(st.before, { n: 4, rate: 50, xn: 2, xr: 1 }); assert.deepEqual(st.after, { n: 2, rate: 50, xn: 1, xr: 0.9 });
  assert.match(F.afLine(cfg, preds, [], at2), /승인률 후 50% \(2건\) \/ 전 50% \(4건\)/);
});

// ── 📝 오답노트
const pAt = (i, m, v, xr, conf = 60, codes) => { const at = new Date(T0 - i * 3600e3).toISOString(); return [{ src: 'TEAM', at, market: m, xr }, { src: 'ACE', at, market: m, verdict: v, conf, ...(codes ? { codes } : {}) }]; };
test('📝 노트: 놓침(관망 · xr ≥ +0.5)·손해(승인 · xr < 0) 둘 다 있어야 · 최근 것 2개씩 · 짧게 · 1시간 캐시', () => {
  reset();
  const P = [...pAt(1, 'KRW-A', 'HOLD', 1.2, 55, ['sell_pressure']), ...pAt(2, 'KRW-B', 'HOLD', 0.3), ...pAt(3, 'KRW-C', 'HOLD', 0.9), ...pAt(4, 'KRW-D', 'HOLD', 2), ...pAt(6, 'KRW-F', 'BUY', 0.5), { src: 'ACE', at: 'x', market: 'KRW-Z', verdict: 'HOLD', code: true }];
  assert.equal(N.anNotes(P, T0), '', '손해 승인이 없으면 안 씀');
  P.push(...pAt(5, 'KRW-E', 'BUY', -0.4, 72), ...pAt(7, 'KRW-G', 'BUY', -1));
  const s = N.anNotes(P, T0), L = s.split('\n');
  assert.equal(L.length, 5); assert.ok(s.length <= N.AN.maxChars);
  assert.equal(L[1], '· ❌ 놓침: A 관망(확신 55 · 위험 체결 매도 쏠림) → 규칙대로 샀으면 +1.2%');
  assert.equal(L[2], '· ❌ 놓침: C 관망(확신 60) → 규칙대로 샀으면 +0.9%');
  assert.equal(L[3], '· ❌ 손해: E 승인(확신 72) → -0.4%'); assert.ok(L[4].includes('G 승인'));
  assert.equal(N.anNotes(P, T0 + 8 * DAY), '', '7일 지나면 안 씀');
  assert.ok(!/sk-|KEY|secret/i.test(s));
  assert.equal(N.anText(P, T0), s); assert.equal(N.anText([], T0 + 1000), s, '1시간 안엔 그대로 (캐시)'); assert.equal(N.anText([], T0 + 3600e3 + 1), '');
});

test('📝 A/B: 짝수 회의만 노트 · 증명(회의 40번씩 · 회의당 승인 xr 더 큼 · t > 0.5) → 모든 회의 · 손해면 3일 쉼 → 다시 A/B', () => {
  reset();
  const cfg = { aceNote: 'auto' };
  assert.deepEqual([2, 3, 4, 0, undefined].map(m => N.anArm(cfg, m, T0)), [1, 0, 1, 0, 0]);
  assert.equal(N.anArm({ aceNote: 'off' }, 2, T0), 0); assert.equal(N.anAB(cfg, T0), true); assert.equal(N.anAB({ aceNote: 'off' }, T0), false);
  const P = [];
  for (let k = 0; k < 80; k++) {
    const mno = k + 2, arm = mno % 2 === 0 ? 1 : 0, at = T0 + k * 60e3, m = 'KRW-' + k;
    const xr = arm ? 0.3 + (k % 3) * 0.1 : -0.1 + (k % 3) * 0.1;
    P.push({ src: 'TEAM', at: new Date(at - 30e3).toISOString(), market: m, xr });
    N.anMark({ m, mno, arm, ok: 1, ab: true }, at);
  }
  const s = N.anStats(P);
  assert.equal(s[1].meet.length, 40); assert.equal(s[0].meet.length, 40); assert.equal(N.anProofOk(s), true);
  assert.equal(N.anProofOk(N.anStats(P, S.load(N.AN.log, []).slice(2))), false, '40번 안 되면 아직');
  const t1 = N.anTick(cfg, () => P, T0 + DAY); assert.match(t1.say, /모든 회의에 노트/);
  assert.equal(N.anArm(cfg, 3, T0 + DAY), 1); assert.equal(N.anAB(cfg, T0 + DAY), false);
  // 실전 노트 승인 20건 손해 · 없음 칸(+)보다 나쁨 → 3일 쉼
  for (let k = 0; k < 20; k++) { const at = T0 + DAY + 1000 + k * 60e3, m = 'KRW-L' + k; P.push({ src: 'TEAM', at: new Date(at - 10e3).toISOString(), market: m, xr: -0.2 }); N.anMark({ m, mno: 500 + k, arm: 1, ok: 1 }, at); }
  const t2 = N.anTick(cfg, () => P, T0 + 2 * DAY); assert.match(t2.say, /3일 쉼/);
  assert.equal(N.anArm(cfg, 2, T0 + 2 * DAY + 1), 0);
  const t3 = N.anTick(cfg, () => P, T0 + 5 * DAY + 1); assert.match(t3.say, /다시 A\/B/); assert.equal(N.anArm(cfg, 3, T0 + 5 * DAY + 2), 0); assert.equal(N.anArm(cfg, 4, T0 + 5 * DAY + 2), 1);
  assert.match(N.anLine(cfg, P, T0 + 5 * DAY + 2), /🎲 A\/B/);
});

test('📝 teamXrNear: 결재 전 30분 안 같은 코인 가장 가까운 회의 · 뒤 회의는 안 씀', () => {
  const P = [{ src: 'TEAM', at: new Date(T0 - 40 * 60e3).toISOString(), market: 'KRW-A', xr: 9 }, { src: 'TEAM', at: new Date(T0 - 10 * 60e3).toISOString(), market: 'KRW-A', xr: 1 }, { src: 'TEAM', at: new Date(T0 + 10 * 60e3).toISOString(), market: 'KRW-A', xr: 5 }];
  assert.equal(N.teamXrNear(P, 'KRW-A', T0), 1); assert.equal(N.teamXrNear(P, 'KRW-A', T0 - 35 * 60e3), 9); assert.equal(N.teamXrNear(P, 'KRW-B', T0), null);
  assert.equal(N.teamXrNear(P.slice(0, 1), 'KRW-A', T0), null, '30분 넘음');
});

// ── 승우 회의 · 설정 · 백업 · 서버 · 화면
test('👔 승우 회의 결재: 조건부 칸·문장(켬일 때 늘 같게) · 체결 힘 자료 맨 앞 · 노트는 가끔 바뀌는 칸 · 실전 조건이면 대기 작전 대신', () => {
  const a = read('app/js/agents.js');
  assert.match(a, /schema: hk \? ACE_HK_SCHEMA\(acOn(, amP)?\) :/); // 👔 v228.111 amP: 🤏 small_buy 칸
  assert.match(a, /\(acOn \? AC_RULE : ''\) \+ (\(amP \? AM_SMALL_RULE : ''\) \+ )?\(anT \? dynS\(anT, 3\) : ''\) \+ sceneDyn\(aScn\)/); // 👔 v228.111 고정 문장
  assert.match(a, /user: `\$\{afB \? `\$\{afB\}\\n\\n` : ''\}\$\{(riskData|aceData)\}/); // 🔓 v228.x B3 (대표님 승인): ⚡ 스캘핑 기준 실전이면 승우 자료는 하루 VaR 뺀 aceData (아니면 riskData 그대로)
  assert.match(a, /const wait = !acLv && !odOut/);
  assert.match(a, /\.\.\.\(acd \? \{ acd \} : \{\}\)/);
  assert.match(a, /afTick\(ctx\.cfg[\s\S]{0,200}anTick\(ctx\.cfg/);
  assert.equal((a.match(/ACE_HK_SCHEMA\(\)/g) || []).length, 1, '대기 작전 결재는 조건 칸 없음');
});

test('⚙ 설정 네 곳 · 💾 LEVER_KEYS · SW · README · ☁️ 서버 → 폰 · 📋 세 줄', () => {
  assert.deepEqual([S.DEFAULT_SETTINGS.aceCond, S.DEFAULT_SETTINGS.aceFlow, S.DEFAULT_SETTINGS.aceNote], ['auto', 'on', 'auto']);
  for (const k of ['aceCond', 'aceFlow', 'aceNote']) {
    const [g, label, hint] = UI.FIELDS[k]; assert.equal(g, k === 'aceFlow' ? 'crew' : 'proof', k); assert.ok(label.length <= 24 && hint.length <= 40, k);
    assert.match(read('app/index.html'), new RegExp(`<select name="${k}">`));
    assert.ok(read('app/js/main.js').includes(`f.elements.${k}.value =`) && read('app/js/main.js').includes(`c.${k} = `), k);
  }
  for (const k of ['aceCondSt', 'aceCondLog', 'aceFlowSt', 'aceFlowLog', 'aceNoteSt', 'aceNoteLog']) assert.ok(B.LEVER_KEYS.includes(k), k);
  for (const f of ['acecond', 'aceflow', 'acenote', 'aceup']) assert.ok(read('app/sw.js').includes(`'js/${f}.js'`), f);
  assert.match(read('app/sw.js'), /^const V = 'pt-v228\.225';$/m);
  const rd = read('app/README.md'); assert.ok(rd.includes('\n## v228.69 👔 승우 승인률 올리기 (⏳ 조건부 승인 · 📊 체결 힘 먼저 · 📝 놓친 수익 오답노트)'));
  assert.match(read('app/js/srvhost.js'), /au: \(\(\) => \{ try \{ return auBoard\(/);
  assert.match(read('app/js/viewer.js'), /st\.auView = typeof M\.au === 'string'/);
  assert.match(read('app/js/main.js'), /\/\* 👔 v228\.46 \*\/ \+ auBoardH\(\) \/\* ⏳📊📝 v228\.67 \*\//);
  reset();
  const b = U.auBoard({}, [], [], T0);
  const L = b.split('\n'); assert.equal(L.length, 3);
  assert.match(L[0], /^⏳ 승우 조건부 승인: 🟢 실전/); assert.match(L[1], /^📊 승우 체결 힘 먼저: 켬/); assert.match(L[2], /^📝 승우 놓친 수익 오답노트: 🎲 A\/B/);
  assert.equal(U.auBoard({}, [], [], T0 + 1000), b, '1분 캐시');
  assert.match(U.auBoard({ aceCond: 'off', aceFlow: 'off', aceNote: 'off' }, [], [], T0 + 2000), /⚙ 끔\n.*⚙ 끔\n.*⚙ 끔/);
});

// ── v228.67 검사 고침
test('⏳ 고침1: 위 매도벽 — 호가 못 읽음·벽을 그냥 치움은 모름 (먹힘 아님)', () => {
  const t = { n: 20, askWall: null };
  assert.equal(C.acVal('wallEaten', t, 100), null, '호가 못 읽음');
  assert.equal(C.acMet({ k: 'wallEaten', op: '>=', v: 80 }, t, 100), false);
  assert.equal(C.acVal('wallEaten', t, 100, { ob: true }), null, '전에 본 벽 없음');
  assert.equal(C.acVal('wallEaten', t, 99, { ob: true, wallPx: 100 }), null, '벽 가격 아래 → 치운 것일 수 있음');
  assert.equal(C.acVal('wallEaten', { n: 20, askWall: { eatPct: 40, price: 101 } }, 100, { ob: true }), 40);
});

test('⏳ 고침2: 그림자도 실전이 안 살 것(추격 한도·보유·대기·킬·막힘)은 닿음으로 안 셈', async () => {
  const now = T0;
  for (const [set, out] of [[e => {}, 'run'], [e => { e.st.positions = [{ market: 'KRW-A' }]; }, 'held'], [e => { e.st.waits = [{ market: 'KRW-A' }]; e.cfg.waitGo = false; /* 🟢 v228.x 조건 닿으면 그냥 삼(기본 켬)이면 같은 코인 대기 작전이 있어도 실전이 삼 (산 뒤 정리) → 닿음으로 셈 · 예전 길은 끔으로 */ }, 'wait'], [e => { e.st.kill = 1; }, 'kill'], [e => { e.block = () => '🔁 재회의 기다리는 중'; e.ph = () => 'x'; }, 'block']]) {
    reset(); const e = fakeEng({ ticks: tk(10, out === 'run' ? 1006 : 1004, now) }); set(e);
    e.acAdd(res0(), now); await e.acTickE(now + 11e3);
    const r = S.load(C.AC.log, [])[0];
    assert.equal(r.out, out); assert.equal(r.mAt, undefined, `${out}: 닿음 기록 없음`);
    assert.equal(C.acProof(S.load(C.AC.log, [])).n, 0);
  }
  // 🟢 v228.x 켬(기본): 같은 코인 대기 작전은 막지 않음 → 그림자도 닿음 (실전이면 삼)
  reset(); const e = fakeEng({ ticks: tk(10, 1004, now) }); e.st.waits = [{ market: 'KRW-A' }];
  e.acAdd(res0(), now); await e.acTickE(now + 11e3); assert.equal(S.load(C.AC.log, [])[0].out, 'met');
});

test('⏳ 고침3: 기다리는 사이 멈춤·다시 불러오기면 주문 안 함 · stop() 이 실전 조건 끝냄', async () => {
  reset(); const now = Date.now(), e = fakeEng({ live: true, ticks: tk(10, 1004, now) });
  e.acAdd(res0(), now);
  e.api.ticks = async () => { e.timer = null; return tk(10, 1004, now); }; // 기다리는 사이 멈춤
  await e.acTickE(now + 11e3);
  assert.equal(e.props.length, 0); assert.equal(S.load(C.AC.log, [])[0].out, 'halt');
  reset(); const e2 = fakeEng({ live: true, ticks: tk(10, 1004, now) }); e2.reloading = true;
  e2.acAdd(res0(), now); await e2.acTickE(now + 11e3); assert.equal(e2.props.length, 0);
  // 설치된 stop 이 실전 조건을 끝냄
  class E { constructor() { this.cfg = { aceCond: 'auto' }; this.st = { positions: [], waits: [] }; this.ui = { say() {} }; this.timer = 1; } stop() { this.timer = null; } async buyStep() {} async tick() {} save() {} }
  C.acInstall(E); reset(); S.save(C.AC.st, { go: 1, ph: 'live', from: 0 });
  const e3 = new E(); e3.acAdd(res0(), now); assert.equal(e3.acOn.length, 1);
  e3.stop(); assert.equal(e3.timer, null); assert.equal(e3.acOn.length, 0); assert.equal(S.load(C.AC.log, [])[0].out, 'halt');
});

test('⏳ 고침4: 🔁 재회의 기다리는 코인은 조건부 안 받음 (agents·buyStep 둘 다)', async () => {
  reset();
  class E { constructor() { this.cfg = { aceCond: 'shadow' }; this.st = { positions: [], waits: [], reMeet: { market: 'KRW-A' } }; this.ui = { say() {} }; } async buyStep() {} async tick() {} save() {} }
  C.acInstall(E);
  const e = new E(); await e.buyStep({ ...res0(), others: [res0({ market: 'KRW-B' })] });
  assert.deepEqual(e.acOn.map(x => x.m), ['KRW-B']);
  const ag = read('app/js/agents.js');
  assert.match(ag, /if \(acOn && !veto && !cf && !bh && !rmSoon && (!amW && )?a\.decision === 'HOLD'\)/, 'acd 도 대기 작전과 같은 재회의 규칙');
  assert.match(ag, /a\.decision === 'HOLD' && !rmSoon \? await timingWait\(a, '승우'\)/); assert.match(ag, /!bh && !amW && a\.decision === 'HOLD' && !rmSoon/, '👔 v228.111 ⏳ 조건 주문(실전)이면 대기 작전 안 겹침');
});

test('⏳ 고침5: 채점 못 하는 줄은 바로 버림 · 실패한 줄은 뒤로 (앞자리 막지 않음)', async () => {
  reset(); const now = T0 + 2 * 3600e3;
  const row = (id, o = {}) => ({ id, at: T0, m: 'KRW-' + id, k: 'flowSpeed', op: '>=', v: 1, ttl: 5, px0: 1000, sp: 1, tp: 1.5, out: 'exp', end: T0 + 5 * 60e3, ...o });
  S.save(C.AC.log, [row('a', { sp: undefined }), row('b', { tp: undefined }), row('c'), row('d'), row('e')]);
  const asked = []; const e = fakeEng(); e.api.candles = async m => { asked.push(m); return []; };
  await e.acGrade(now);
  let lg = S.load(C.AC.log, []);
  assert.deepEqual(lg.filter(x => x.ng).map(x => x.id), ['a', 'b'], '손절·목표 없음 → 바로 버림');
  assert.deepEqual(asked, ['KRW-c', 'KRW-d']);
  asked.length = 0; await e.acGrade(now + 5 * 60e3);
  assert.deepEqual(asked, ['KRW-e', 'KRW-c'], '실패한 줄은 뒤로');
});
