// 🚑 v228.147 가짜 브레이커 정지 고침: 잠깐 조회 실패는 브레이커에 안 셈 · 주문·인증 실패는 셈 · 겹친 점검 건너뜀
//  오류 폭풍 정지는 20분 건강하면 저절로 풀림 (오토도 되살림) · 손실·비용 정지는 그대로 · 서버 페이지를 다시 열어도 오토를 끄지 않음
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../../app/js/store.js';
import { Bithumb, BithumbError, TIMEOUT } from '../../app/js/bithumb.js';
import { CircuitBreaker } from '../../app/vendor/upstream.mjs';
import { makeSrvHost, SRV_HOST_KEY } from '../../app/js/srvhost.js';
import * as MX from '../../app/js/memfix.js';
const { Engine } = await import('../../app/js/engine.js');
MX.mxInstall(Engine);
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const MIN = 60e3;
const memLs = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m }; };

// 가짜 엔진 (진짜 브레이커 · 진짜 fail 과 같음)
class F {
  constructor() { this.breaker = new CircuitBreaker(() => ({ enabled: true, hardStop: true, errorStormLimit: 3 })); this.st = { kill: false, killWhy: null }; this.said = []; this.ui = { say: (w, t) => this.said.push([w, t]) }; this.cfg = {}; this.slow = 0; this.ran = 0; }
  fail(e) { if (!e?.bookSkip) this.breaker.recordError('FIRM'); return e; }
  async tick() { this.ran++; if (this.slow) await new Promise(r => setTimeout(r, this.slow)); if (this.boom) throw this.boom; }
  toggleKill() { this.st.kill = !this.st.kill; if (!this.st.kill) this.st.killWhy = null; }
  save() { this.saved = (this.saved || 0) + 1; }
}
MX.mxInstall(F);
const errs = f => f.breaker.get('FIRM').errorCount;

test('잠깐 조회 실패(GET 8초 · 연결 못 함 · 5xx · 429 · 모양 이상)는 브레이커에 안 셈 · 주문·인증 실패는 셈', async () => {
  const f = new F();
  const old = TIMEOUT.getMs; TIMEOUT.getMs = 30;
  try {
    const hang = new Bithumb({}, () => new Promise(() => {}));
    const e1 = await hang.ticker(['KRW-BTC']).catch(e => e);
    assert.equal(e1.timeout, true); assert.equal(e1.rd, true, 'GET 꼬리표');
    f.fail(e1);
  } finally { TIMEOUT.getMs = old; }
  const down = new Bithumb({}, async () => { throw new TypeError('Failed to fetch'); });
  const e2 = await down.candles('KRW-BTC', 1, 3).catch(e => e); assert.equal(e2.kind, 'network'); f.fail(e2);
  const r = (st, body = '{}') => async () => ({ ok: st < 400, status: st, text: async () => body });
  const e3 = await new Bithumb({}, r(503)).orderbook(['KRW-BTC']).catch(e => e); assert.equal(e3.status, 503); f.fail(e3);
  const e4 = await new Bithumb({}, r(200, '{"a":1}')).ticker(['KRW-BTC']).catch(e => e); assert.equal(e4.kind, 'shape'); f.fail(e4);
  assert.equal(errs(f), 0, '조회 실패 4번 → 브레이커 0');
  assert.equal(f.mxSkip, 4);
  // 주문 (POST) 연결 실패 → 셈
  const e5 = await down._do('POST', '/v1/orders', { body: { market: 'KRW-BTC' } }).catch(e => e); assert.equal(e5.kind, 'network'); assert.ok(!e5.rd); f.fail(e5);
  // 주문 시간 초과 (꼬리표 없음) → 셈
  f.fail(Object.assign(new BithumbError(0, '10초', 'network'), { timeout: true }));
  // 인증 오류 GET 401 → 셈
  const e6 = await new Bithumb({}, r(401, '{"error":{"name":"invalid_jwt"}}'))._do('GET', '/v1/accounts').catch(e => e); assert.equal(e6.status, 401); f.fail(e6);
  // AI 오류 · 보통 오류 → 셈
  f.fail(new Error('AI 오류'));
  assert.equal(errs(f), 4, '주문·인증·AI 는 셈');
  f.fail({ bookSkip: true }); assert.equal(errs(f), 4, '넓은 호가는 예전처럼 안 셈');
  assert.equal(MX.mxTransient(null), false);
});

test('8초 조회 실패가 이어져도 브레이커가 정지까지 안 감 (예전: 3번 → 정지)', () => {
  const f = new F(), to = () => Object.assign(new BithumbError(0, 'AWS 전달 서버·빗썸이 8초 넘게 응답하지 않아 끊었습니다', 'network'), { timeout: true, rd: true });
  let lvl = 'healthy';
  for (let i = 0; i < 12; i++) { f.fail(to()); lvl = f.breaker.tick([{ agentId: 'FIRM', sample: { ts: i * 5000 }, progressing: true }], i * 5000)[0].state.level; }
  assert.equal(lvl, 'healthy');
  const g = new F(); for (let i = 0; i < 12; i++) { g.breaker.recordError('FIRM'); lvl = g.breaker.tick([{ agentId: 'FIRM', sample: { ts: i * 5000 }, progressing: true }], i * 5000)[0].state.level; }
  assert.notEqual(lvl, 'healthy', '진짜 오류는 그대로 올라감');
});

test('겹친 점검 건너뛰기: 앞 점검이 도는 중(60초 안)이면 다음은 건너뜀 · 끝나면 다시 돎', async () => {
  const f = new F(); f.slow = 60;
  const a = f.tick(), b = f.tick();
  await Promise.all([a, b]);
  assert.equal(f.ran, 1); assert.equal(f.mxOver, 1);
  f.slow = 0; await f.tick(); assert.equal(f.ran, 2);
  f.mxRun = Date.now() - 61e3; await f.tick(); assert.equal(f.ran, 3, '60초 넘게 막혀 있으면 새로 돎');
  f.boom = new Error('x'); await assert.rejects(f.tick()); assert.equal(f.mxRun, 0, '실패해도 풀림');
  // 보유가 있거나 앞 점검이 회의 중이면 건너뛰지 않음 (손절 감시)
  for (const set of [g => { g.st.positions = [{ market: 'KRW-BTC' }]; }, g => { g.busy = true; }, g => { g.st.orderIntents = [{}]; }, g => { g.surging = true; }]) {
    const g = new F(); g.slow = 40; set(g);
    await Promise.all([g.tick(), g.tick()]);
    assert.equal(g.ran, 2, '겹쳐도 돎'); assert.ok(!g.mxOver);
  }
});

test('오류 폭풍 정지는 20분 건강하면 풀림 (GUARD · 텔레그램 글) · 오류 나면 처음부터 · 빗썸 이상이면 안 풀림', () => {
  const T = Date.parse('2026-12-28T01:00:00Z');
  const f = new F(); f.st = { kill: true, killWhy: { by: 'breaker', why: '서킷 브레이커 (오류가 연달아 남)', at: T - 5 * 3600e3 } };
  const ok = t => { f.mxTickOk = t; return f.mxCheck(t); };
  assert.equal(ok(T), false); assert.equal(f.st.killWhy.okFrom, T, '건강 시작 저장 (다시 열어도 이어 셈)');
  assert.equal(ok(T + 10 * MIN), false);
  f.down = { since: T, why: 'x' }; assert.equal(ok(T + 11 * MIN), false); assert.equal(f.st.killWhy.okFrom, undefined, '빗썸 이상 → 처음부터');
  f.down = null; ok(T + 12 * MIN);
  assert.equal(ok(T + 31 * MIN), false, '20분 안 됨');
  f.fail(new Error('주문 실패')); const bad = f.mxBadAt;
  assert.equal(f.mxCheck(bad + 1000), false);
  // 브레이커 안 건강
  f.breaker = { levelFor: () => 'steering', get: () => ({}) }; assert.equal(ok(bad + 25 * MIN), false);
  f.breaker = { levelFor: () => 'healthy' };
  ok(bad + 26 * MIN);
  assert.equal(ok(bad + 45 * MIN), false, '20분 안 됨 (오류 뒤 26분부터)');
  assert.equal(f.mxCheck(bad + 47 * MIN), false, '점검이 최근에 안 됨');
  assert.equal(ok(bad + 47 * MIN), true);
  assert.equal(f.st.kill, false);
  assert.ok(f.said.some(([w, t]) => w === 'GUARD' && t === '✅ 오류가 멎어 새 매수 다시 (서킷 브레이커 자동 풀림)'));
  assert.equal(MX.MX_MSG, '✅ 오류가 멎어 새 매수 다시 (서킷 브레이커 자동 풀림)');
});

test('손실·비용·반복 거절·대표님 멈춤은 안 풀림', () => {
  const T = Date.parse('2026-12-28T01:00:00Z');
  for (const kw of [{ by: 'breaker', why: '서킷 브레이커 (AI 비용 한도 초과)', at: 1 }, { by: 'breaker', why: '서킷 브레이커 (같은 주문이 반복 거절됨)', at: 1 }, { by: 'breaker', why: '서킷 브레이커 (오류가 연달아 남)', cause: 'spend', at: 1 }, { by: 'owner', why: '', at: 1 }, { by: 'guard', why: '하루 손실 한도', at: 1 }, { by: 'keychk', why: '오류가 연달아', at: 1 }]) {
    const f = new F(); f.st = { kill: true, killWhy: kw };
    for (let t = T; t <= T + 3 * 3600e3; t += 5 * MIN) { f.mxTickOk = t; f.mxCheck(t); }
    assert.equal(f.st.kill, true, JSON.stringify(kw));
  }
  assert.equal(MX.mxStorm({ by: 'breaker', cause: 'other' }), true);
});

// 진짜 엔진 + 서버 페이지 (nokill 과 같은 흉내)
const ls = memLs(); ls.setItem(SRV_HOST_KEY, '1');
function page({ fresh = false } = {}) {
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push([a, t]) : () => {} }));
  if (fresh) { e.st.kill = false; e.st.killWhy = null; e.st.auto = { on: true, coins: [], startedAt: 1 }; e.save(); }
  e.startAuto = function (p) { if (this.st.kill) throw new Error('kill'); this.st.auto = { ...(this.st.auto || {}), ...(p || {}), on: true }; this.save(); };
  e.stopAuto = function (why) { if (this.st.auto) { this.st.auto.on = false; this.st.auto.why = why; this.st.auto.endedAt = Date.now(); } this.save(); };
  const logs = [];
  const h = makeSrvHost({ engine: e, S, ls, emit: () => {}, log: t => logs.push(t), setI: () => 0, start: () => { e.timer = 1; }, stop: () => { e.timer = null; } });
  h.api.mode(true);
  return { e, h, said, logs };
}

test('서버: 오류 폭풍 정지 → 다시 열어도 오토를 끄지 않음 · 20분 건강하면 풀리고 오토 되살림 · 손실 정지는 예전처럼', () => {
  const p = page({ fresh: true }); p.h.api.start({ run: true, auto: true, kill: false });
  // 진짜 엔진: 주문 오류가 이어짐 → 정지 (cause other)
  p.e.breaker = { tick: () => [{ changed: true, action: 'pause', state: { level: 'stopped', cause: 'other' } }], levelFor: () => 'healthy' };
  p.e.brakeTick(); assert.equal(p.e.st.kill, true); assert.ok(MX.mxStorm(p.e.st.killWhy));
  p.e.stopAuto('새 매수 멈춤'); // 엔진 autoTick 이 하는 일
  const n = page(); n.h.api.start({ run: true, auto: true, kill: false });
  assert.equal(n.e.st.kill, true, '정지는 그대로');
  assert.ok(n.logs.some(t => /저절로 풀려요/.test(t)), JSON.stringify(n.logs));
  // 20분 건강
  const T = Date.now();
  for (let t = T; t <= T + 21 * MIN; t += MIN) { n.e.mxTickOk = t; n.e.mxCheck(t); }
  assert.equal(n.e.st.kill, false, '풀림');
  assert.equal(n.e.st.auto?.on, true, '오토 되살림');
  assert.ok(n.said.some(([w, t]) => w === 'GUARD' && /서킷 브레이커 자동 풀림/.test(t)));
  // 손실(다른 이유) 정지: 오토 끔 · 안 풀림
  const q = page({ fresh: true }); q.h.api.start({ run: true, auto: true, kill: false });
  q.e.breaker = { tick: () => [{ changed: true, action: 'pause', state: { level: 'stopped', cause: 'spend' } }], levelFor: () => 'healthy' };
  q.e.brakeTick(); q.e.stopAuto('새 매수 멈춤');
  const r = page(); r.h.api.start({ run: true, auto: true, kill: false });
  assert.ok(r.logs.some(t => /▶ 새 매수 다시로 풀어요/.test(t)));
  for (let t = T; t <= T + 60 * MIN; t += MIN) { r.e.mxTickOk = t; r.e.mxCheck(t); }
  assert.equal(r.e.st.kill, true, '비용 정지는 대표님만');
});

test('지금 걸려 있는 예전 정지(이유 글만 · cause 없음)도 풀림 · 설치 자리 · sw 목록', () => {
  assert.equal(MX.mxStorm({ by: 'breaker', why: '서킷 브레이커 (오류가 연달아 남)', at: 1 }), true);
  assert.match(read('app/js/simpass.js'), /import\('\.\/memfix\.js'\)\.then\(m => m\.mxInstall\(Engine\)\)/);
  assert.match(read('app/sw.js'), /'js\/memfix\.js'/);
  assert.match(read('app/js/srvhost.js'), /const storm = mxStorm\(kw\)/);
  assert.ok(Engine.prototype.mxInst && Engine.prototype.mxCheck);
});

// 🔧 v228.266
class G extends F { constructor() { super(); this.breaker = new CircuitBreaker(() => ({ enabled: true, hardStop: true, errorStormLimit: 3, repeatedToolLimit: 3 })); } exitFailed() { this.xf = (this.xf || 0) + 1; } }
const sellTry = (f, e, m = 'KRW-STRN') => { f.breaker.recordToolUse('FIRM', 'order', { market: m, side: 'ask' }); if (e) { f.fail(e); f.exitFailed({ market: m }, e); } };
const reps = f => f.breaker.get('FIRM').repeatCount;
const askErr = async st => new Bithumb({}, async () => { if (!st) throw new TypeError('Failed to fetch'); return { ok: false, status: st, text: async () => '{"error":{"name":"x","message":"x"}}' }; })._do('POST', '/v1/orders', { body: { market: 'KRW-STRN', side: 'ask' } }).catch(e => e);
MX.mxInstall(G); G.prototype.exitFailed = F.prototype.exitFailed; // F 에 붙은 것 (exitFailed 없이도 안 죽음)

test('🔧 266 빗썸 끊김 중 손절 재시도는 반복 주문·오류 폭풍으로 안 셈 · 정지까지 안 감', async () => {
  const f = new G(); let lvl = 'healthy';
  for (let i = 0; i < 20; i++) { sellTry(f, await askErr(i % 2 ? 500 : 0)); lvl = f.breaker.tick([{ agentId: 'FIRM', sample: { ts: i * 10e3 }, progressing: true }], i * 10e3)[0].state.level; }
  assert.equal(reps(f), 1); assert.equal(errs(f), 0); assert.equal(lvl, 'healthy'); assert.equal(f.mxAskN, 19);
});
test('🔧 266 진짜 거절(4xx)은 예전처럼 셈 · 끊김 뒤 거절이 오면 바로 다시 셈 · 매수 쪽은 그대로', async () => {
  const f = new G(), rej = await askErr(400); assert.equal(MX.mxAskDown(rej), false);
  for (let i = 0; i < 4; i++) sellTry(f, rej);
  assert.equal(reps(f), 4); assert.equal(errs(f), 4);
  const g = new G(); sellTry(g, await askErr(500)); sellTry(g, rej); assert.equal(reps(g), 1); sellTry(g, rej); sellTry(g, rej); assert.equal(reps(g), 3, '거절 뒤엔 셈');
  const h = new G(); h.down = true; sellTry(h, rej); sellTry(h, rej); assert.equal(reps(h), 2, '끊김 표시 중이어도 4xx 는 셈');
  const b = new G(); sellTry(b, await askErr(500)); for (let i = 0; i < 3; i++) b.breaker.recordToolUse('FIRM', 'order', { market: 'KRW-STRN', side: 'bid' }); assert.equal(reps(b), 3);
  const buy = await new Bithumb({}, async () => { throw new TypeError('x'); })._do('POST', '/v1/orders', { body: { side: 'bid' } }).catch(e => e); assert.equal(MX.mxAskDown(buy), false);
});
test('⏸ 266 자동 멈춤이 안 풀리면 30분마다 · 이유와 푸는 방법 · 대표님 멈춤·서버 비우기는 안 보냄', () => {
  const f = new G(), out = [], t0 = Date.now(), tell = t => out.push(t);
  f.st = { kill: true, killWhy: { by: 'breaker', why: '서킷 브레이커 (같은 주문이 반복 거절됨)', at: t0 } };
  for (let m = 1; m <= 95; m++) f.mxRemind(t0 + m * MIN, tell);
  assert.equal(out.length, 3); assert.match(out[0], /30분째/); assert.match(out[0], /반복 거절/); assert.match(out[0], /▶ 새 매수 다시/);
  f.st = JSON.parse(JSON.stringify(f.st)); assert.equal(f.mxRemind(t0 + 96 * MIN, tell), false, '다시 열어도 이어 셈');
  for (const by of ['owner', 'drain', 'lease', 'boot']) { f.st = { kill: true, killWhy: { by, at: t0 } }; assert.equal(f.mxRemind(t0 + 99 * MIN, tell), false); }
  f.st = { kill: false, killWhy: null }; assert.equal(f.mxRemind(t0 + 99 * MIN, tell), false);
  assert.equal(MX.killHow({ by: 'lease', why: '폰이 실전 매매 중' }), '');
  assert.match(MX.killHow({ by: 'breaker', why: '서킷 브레이커 (오류가 연달아 남)' }), /20분 뒤 저절로/);
});
