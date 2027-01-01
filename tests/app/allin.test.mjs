// 🚀 거래량 늘리기 (대표님 "7,9 빼고 ㄱ"): ① 잠깐 막힘엔 대기 유지 · ② 막힌 대기 다시 줄에 · ③ 서진 한 번 더 · ④ 쉼 맛보기 ×0.5
//  · ⑤ 유진 기대 관문(본전·30분 · ×1.0 · ev:0 그림자) · ⑥ 눌림 대기 그림자 → 실전 · ⑧ 시장 폭 20~30% 유령 → 20%
//  새 매수 길마다: ×0.5 · 하루 한도 · 일지 꼬리표 ai · 자동 되돌리기(채팅 + 📋) · ⚙ 끄기
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const AL = await import('../../app/js/allin.js');
const D = await import('../../app/js/desk.js');
const J = await import('../../app/js/journal.js');
const W = await import('../../app/js/waitscore.js');
const DP0 = await import('../../app/js/dainplan.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const T0 = Date.parse('2026-12-20T03:00:00Z');
const reset = () => { for (const k of ['allin', 'journal', 'waitLog', 'entryOff', 'brdGhost', 'autGhost', 'outcomes', 'waitTune']) S.save(k, k === 'allin' || k === 'entryOff' || k === 'waitTune' ? {} : []); };
const iso = ms => new Date(ms).toISOString();
const tr = (ms, pct, o = {}) => ({ at: iso(ms + 10 * 60e3), opened: iso(ms), market: 'KRW-A', pct, pnl: pct * 100, mode: 'live', via: 'desk', ...o });

function engine(o = {}) {
  const said = [], buys = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 30, maxTradesPerDay: 300, deskMode: 'auto', waitEntry: true, dipBounce: false, dipWait: true, tkFlow55: 'off', yjWide: 'off', yjHalf: 'off', yjBlack: 'off', /* 🏁 v228.209 새 규칙은 v228209b 에서 */ ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0; e.st.positions = [];
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.api = { ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: e.px ?? 1000 })), warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px) => { buys.push({ m, krw, px }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  return { e, said, buys };
}
const wait = (m, o = {}) => ({ market: m, name: m.slice(4), kind: 'wait', entry: 995, ref: 1000, dropPct: 0.5, atrPct: 0.4, scalp: true, setAt: Date.now(), expiresAt: Date.now() + 30 * 60e3, by: 'BLITZ', views: {}, plan: { stop_price: 988, target_price: 1010 }, ...o });

test('① 잠깐 막힘엔 대기 유지 · 멈춤·브레이커·깨진 저장만 접음 · ⚙ waitKeep 끔 = 예전', async () => {
  reset();
  assert.equal(AL.waitHard({}), '');
  assert.match(AL.waitHard({ kill: true }), /멈춤/);
  assert.match(AL.waitHard({ brake: 'constrained' }), /제한/);
  assert.match(AL.waitHard({ brake: 'stopped' }), /정지/);
  assert.equal(AL.waitHard({ brake: 'caution' }), '');
  assert.match(AL.waitHard({ bad: ['state'] }), /깨짐/);
  const { e, said } = engine();
  e.st.waits = [wait('KRW-A')]; e.block = () => '🕒 나쁜 시간대';
  await e.checkWaits();
  assert.equal(e.st.waits.length, 1, '잠깐 막힘이면 그대로 둠');
  assert.ok(said.some(t => /접지 않고 둡니다/.test(t)));
  const n0 = J.outcomes?.() ?? null; void n0;
  await e.checkWaits(); assert.equal(said.filter(t => /접지 않고 둡니다/.test(t)).length, 1, '말은 한 번');
  e.st.kill = true; await e.checkWaits();
  assert.equal(e.st.waits.length, 0, '새 매수 멈춤이면 접음');
  const b = engine({ cfg: { waitKeep: false } }); b.e.st.waits = [wait('KRW-B')]; b.e.block = () => '🕒 나쁜 시간대';
  await b.e.checkWaits(); assert.equal(b.e.st.waits.length, 0, '⚙ 끔 = 예전처럼 접음');
  const c = engine(); c.e.st.waits = [wait('KRW-C', { expiresAt: Date.now() - 1 })]; c.e.block = () => '🕒 나쁜 시간대';
  await c.e.checkWaits(); assert.equal(c.e.st.waits.length, 0, '자기 끝 시각은 그대로');
  assert.match(read('app/js/engine.js'), /J\.addOutcome\('waitHold'\)/);
});

test('② 가격이 왔는데 코인 막힘 → 줄에 되돌림 (3번까지 · 끝 시각 전) · fill 은 통과한 뒤에만 · 막힌 시도는 채점 안 함', async () => {
  reset();
  const w = { expiresAt: T0 + 60e3 };
  assert.equal(AL.reblk(w, T0), true); assert.equal(w.reblk, 1); assert.equal(w.rbAt, T0);
  assert.equal(AL.reblk(w, T0), true); assert.equal(AL.reblk(w, T0), true);
  assert.equal(AL.reblk(w, T0), false, '3번 넘으면 끝');
  assert.equal(AL.reblk({ expiresAt: T0 - 1 }, T0), false, '끝 시각 지나면 안 되돌림');
  const { e, said } = engine({ cfg: { dipWait: true } });
  let blk = '⚡ 빠른 돌파로 사는 중인 코인'; e.block = (ph, m) => (m ? blk : '');
  let rc = 0; e.recheck = async () => { rc++; return 'waitno'; };
  const w1 = wait('KRW-A'); e.addWaits([w1]); e.px = 994;
  assert.equal(await e.waitHit(w1, 994), 'reblk');
  assert.equal(rc, 0); assert.ok(e.st.waits.includes(w1)); assert.equal(W.waitLog().at(-1).out, undefined, '채점 줄은 안 끝냄 (fill 없음)');
  assert.ok(said.some(t => /다시 기다립니다 \(1\/3\)/.test(t)));
  w1.reblk = 3; e.st.waits = e.st.waits.filter(x => x !== w1);
  assert.equal(await e.waitHit(w1, 994), 'block');
  assert.equal(W.waitLog().at(-1).out, 'blk');
  blk = ''; const w2 = wait('KRW-B'); e.addWaits([w2]);
  assert.equal(await e.waitHit(w2, 994), 'waitno'); assert.equal(rc, 1);
  assert.equal(W.waitLog().at(-1).out, 'fill', '통과하면 fill');
  // 채점: 막힌 줄('blk')은 짝 채점 대상 아님
  const now = Date.now() + 3 * 3600e3;
  S.save('waitLog', [{ id: 'x1', at: Date.now(), m: 'KRW-A', kind: 'wait', exp: Date.now(), out: 'blk', end: Date.now() }, { id: 'x2', at: Date.now(), m: 'KRW-A', kind: 'wait', exp: Date.now(), out: 'exp', end: Date.now() }]);
  assert.deepEqual(W.waitDue(now).map(r => r.id), ['x2']);
  // 막혀 되돌린 작전은 5분 뒤 다시 봄
  assert.match(read('app/js/engine.js'), /w\.rbAt && now - w\.rbAt < AL\.AI\.rbMs/);
});

test('③ 서진 오류·시간 초과 → 짧게 한 번 더 · 또 실패면 기각 · AI 비용은 그 한 번만', () => {
  const src = read('app/js/agents.js');
  assert.equal(DP0.DP.retryMs, 20e3); // ⏱ v228.85 20초 (딱 한 번)
  assert.ok(DP0.DP.retryMs < DP0.DP.timeoutMs);
  assert.match(src, /if \(who !== 'NEUT' \|\| budgetOut\(ctx\.day, ctx\.cfg\) \|\| isCreditErr\(e0\) \|\| \/응답이 잘림\/\.test\(String\(e0\?\.message \|\| ''\)\)\) throw e0;/, '충전금 부족·잘림은 다시 안 부름');
  assert.match(src, /addOutcome\('neutRetry'\)/);
  assert.match(src, /const rt2 = so\?\.retryMs \|\| DP\.retryMs;/); assert.match(src, /r = await call\(rt2, so\); \/\/ 한 번만/);
  assert.match(src, /k === 'NEUT' && neutFail \? \{ verdict: 'reject'/);
  const c = DP0.riskCommittee({ NEUT: { verdict: 'reject', risk_codes: [], failed: 1 }, AGGR: { verdict: 'approve' }, CONS: { verdict: 'approve' } }, { stop_price: 99, target_price: 102 }, 100, {}, 0.2);
  assert.equal(c.verdict, 'reject');
});


test('④ 쉼 맛보기: 하루 한도 · ×0.5 · 자동 끔 3일 · ⚙ 끔', () => {
  reset();
  const now = T0;
  assert.equal(AL.probeOk({ restProbe: false }, 'desk', 'KRW-A', now).ok, false);
  assert.equal(AL.probeOk({ mode: 'hand' }, 'desk', 'KRW-A', now).ok, false);
  let p = AL.probeOk({}, 'desk', 'KRW-A', now); assert.equal(p.ok, true); assert.equal(p.k, 0.5);
  AL.probeUse('desk', 'KRW-A', now); AL.probeUse('desk', 'KRW-A', now);
  assert.equal(AL.probeOk({}, 'desk', 'KRW-A', now).ok, false, '데스크 코인 하루 2번');
  assert.equal(AL.probeOk({}, 'desk', 'KRW-B', now).ok, true, '다른 코인은 따로');
  for (let i = 0; i < 3; i++) AL.probeUse('sqzh', '', now);
  assert.equal(AL.probeOk({}, 'sqzh', '', now).ok, false, '유형 하루 3번');
  assert.equal(AL.probeOk({}, 'sqzh', '', now + 86400e3).ok, true, '다음 날 다시');
  // 자동 끔: 맛보기 최근 10번(5번↑) 합계 < 0
  const T = Array.from({ length: 4 }, (_, i) => tr(now - (10 - i) * 3600e3, -0.3, { ai: { rp: 1, lane: 'desk' } }));
  assert.deepEqual(AL.probeTick(T, now), [], '5번 미만이면 안 봄');
  T.push(tr(now - 3600e3, 0.5, { ai: { rp: 1, lane: 'desk' } }));
  const says = AL.probeTick(T, now);
  assert.equal(says.length, 1); assert.match(says[0], /3일 끔/);
  assert.equal(AL.probeOk({}, 'desk', 'KRW-C', now + 60e3).ok, false);
  assert.equal(AL.probeOk({}, 'desk', 'KRW-C', now + 3 * 86400e3 + 1).ok, true, '3일 뒤 다시');
  assert.deepEqual(AL.probeTick(T, now + 3 * 86400e3 + 1), [], '끈 뒤 거래로만 다시 셈');
  assert.ok(AL.aiLoad().log.some(x => x.k === 'probe'), '📋 기록');
  const ok = Array.from({ length: 6 }, (_, i) => tr(now - i * 3600e3, 0.4, { ai: { rp: 1, lane: 'sqzh' } }));
  assert.deepEqual(AL.probeTick(ok, now), []);
});

test('④ 유진 쉼: 3일 쉼은 맛보기로 열림 (15분·오늘 쉼은 그대로) · 완화 매수는 쉼에 안 셈 · 불빛에 쉼', () => {
  reset();
  const now = T0, m = 'KRW-A';
  const t = (ago, pct, o = {}) => ({ at: iso(now - ago), market: m, pct, via: 'desk', mode: 'live', ...o });
  const loss5 = Array.from({ length: 5 }, (_, i) => t((50 + i) * 3600e3, -0.4));
  assert.equal(D.coinRest(loss5, m, now, 'live').kind, '3d');
  const loose5 = Array.from({ length: 5 }, (_, i) => t((50 + i) * 3600e3, -0.4, { dk: { loose: 1 } }));
  assert.equal(D.coinRest(loose5, m, now, 'live'), null, '완화 손실은 3일 쉼에 안 셈');
  const cool = [...loss5, t(5 * 60e3, -0.2)];
  assert.equal(D.coinRest(cool, m, now, 'live').also.kind, 'cool', '3일 쉼과 15분 쉼이 같이 걸림');
  const { e } = engine();
  assert.equal(e.deskRestNo(loss5, m, now), '', '3일 쉼 → 맛보기로 삼');
  assert.match(e.deskRestNo(cool, m, now), /15분/);
  e.cfg.restProbe = false; assert.match(e.deskRestNo(loss5, m, now), /3일 쉼/);
  e.cfg.restProbe = true; AL.probeUse('desk', m, now); AL.probeUse('desk', m, now);
  assert.match(e.deskRestNo(loss5, m, now), /하루 2번|2번 다 씀/);
  const lt = D.deskLight({ now, running: true, coins: 3, beatAt: now, tickAt: now, deskMode: 'auto', mode: 'live', phase: 'trade', autoBuy: true, liveN: 3, restN: 2, probeN: 1, dataFresh: true });
  assert.equal(lt.k, 'g'); assert.match(lt.t, /😴 쉼 2 \(🧪 맛보기 1\)/);
  assert.equal(D.deskLight({ now, running: true, coins: 2, beatAt: now, tickAt: now, deskMode: 'auto', mode: 'live', phase: 'trade', autoBuy: true, liveN: 2, restN: 2, probeN: 1, dataFresh: true }).k, 'g', '맛보기 되는 쉼은 모두 쉼이 아님');
  const src = read('app/js/desk.js');
  assert.match(src, /\* \(rp \? AL\.AI\.probe\.k : 1\)/, '데스크 맛보기 ×0.5');
  assert.match(src, /ai: \{ rp: 1, lane: 'desk' \}/, '일지 꼬리표');
  assert.match(src, /AL\.probeUse\('desk', m, now\)/, '하루 한도 셈');
});

test('④ 유형 쉼: 1일 · 완화 매수 안 셈 · 코드 매수 맛보기 ×0.5 + ai.rp', async () => {
  reset();
  assert.equal(J.ENTRY.offDays, 1);
  const now = Date.now();
  const bad = Array.from({ length: 16 }, (_, i) => ({ at: iso(now - (20 - i) * 3600e3), market: 'KRW-Z', pct: -0.6 - (i % 3) * 0.05, pnl: -60, mode: 'live', via: 'sqzh' }));
  S.save('journal', bad);
  const off = J.entryOff({ mode: 'live' }, 'sqzh', now);
  assert.ok(off?.until > now); assert.ok(off.until - now <= 86400e3 + 1000, '1일 쉼');
  S.save('entryOff', {});
  S.save('journal', bad.map(t => ({ ...t, dk: { loose: 1 } })));
  assert.equal(J.entryOff({ mode: 'live' }, 'sqzh', now), null, '완화 매수는 유형 쉼에 안 셈');
  // 코드 매수: 쉬는 중이면 맛보기 ×0.5
  S.save('journal', bad); S.save('entryOff', {});
  const { e, buys } = engine();
  e.codeNo = () => ''; e.block = () => '';
  const o = { m: 'KRW-Z', name: '제트', px: 1000, last: 1000, stopPct: 0.8, targetPct: 1.6, via: 'sqzh', sizeK: 1, tag: '🗜' };
  const r = await e.codeBuy(o, now);
  assert.ok(r.pos, r.no); assert.deepEqual((({ yc, ...x }) => x)(r.pos.ai), { rp: 1, lane: 'sqzh' }); /* 🎯 v228.178 유진 반박 점수 꼬리표 yc 는 따로 */
  const full = engine(); full.e.codeNo = () => ''; full.e.block = () => ''; S.save('entryOff', {}); S.save('journal', []);
  const r2 = await full.e.codeBuy({ ...o, m: 'KRW-Y' }, now);
  assert.ok(r2.pos); assert.ok(buys[0].krw <= full.buys[0].krw * 0.5 + 1, `맛보기 ${buys[0].krw} ≤ 보통 ${full.buys[0].krw} × 0.5`);
  assert.equal(AL.aiLoad().probe.n['lane:sqzh'], 1);
  S.save('journal', bad); S.save('entryOff', {}); e.cfg.restProbe = false; e.cfg.yjAlways = 'off';
  const r3 = await e.codeBuy({ ...o, m: 'KRW-X' }, now);
  assert.match(r3.no || '', /성적 쉼/, '⚙ 끔이면 안 삼');
});

test('⑤ 유진 기대: 본전·30분 청산 반영 · 비용 ×1.0 · 그림자 ev:0 · 실전 20번↑ t < −1.5 → ×1.5', () => {
  reset();
  const p = 0.35, s = 1, tg = 2, rt = 0.2;
  const old = D.expNet(p, s, tg, rt), nx = AL.expNetX(p, s, tg, rt);
  assert.ok(nx > old, `본전·시간 청산 반영 ${nx} > 예전 ${old}`);
  assert.ok(AL.expNetX(0.7, s, tg, rt) >= D.expNet(0.7, s, tg, rt) - 1e-9);
  const rows = Array.from({ length: 24 }, (_, i) => ({ fill: 1, net: i % 2 ? -1.2 : -0.2, why: i % 2 ? 'stop' : 'be', rt: 0.2 }));
  const er = AL.expNetX(p, s, tg, rt, rows); // 목표 아닌 줄 평균 (비용 전) = (−1.0 + 0)/2 = −0.5
  assert.equal(er, +(tg * p - 0.5 * (1 - p) - rt).toFixed(3));
  const now = T0;
  assert.equal(AL.deskNetK({ deskEvLoose: false }, [], now).k, 1.5);
  assert.equal(AL.deskNetK({}, [], now).k, 1.0);
  const at0 = AL.aiLoad().ev.at;
  const loss = Array.from({ length: 22 }, (_, i) => tr(at0 + (i + 1) * 3600e3, -0.5 - (i % 4) * 0.1, { market: 'KRW-' + i }));
  const r = AL.deskNetK({}, loss, at0 + 30 * 3600e3);
  assert.equal(r.k, 1.5); assert.match(r.say, /되돌립니다/);
  assert.equal(AL.deskNetK({}, [], at0 + 31 * 3600e3).k, 1.5, '되돌림은 남음');
  assert.ok(AL.aiLoad().log.some(x => x.k === 'ev'));
  reset();
  const few = loss.slice(0, 19);
  AL.deskNetK({}, [], at0); assert.equal(AL.deskNetK({}, few, at0 + 30 * 3600e3).k, 1.0, '20번 전엔 안 봄');
  // ev:0 줄은 증명·⛔·적중 추정에서 뺌
  const R = Array.from({ length: 40 }, (_, i) => ({ t: T0 + i * 40 * 60e3, m: 'KRW-A', net: -0.8, fill: 1, ev: 0 }));
  assert.equal(D.coinProof(R, 'KRW-A', null, 0).live, true, 'ev:0 손해 줄은 코인을 안 뺌');
  assert.equal(D.deskPooled(R).n, 0);
  const src = read('app/js/desk.js');
  assert.match(src, /\.\.\.\(s\.ev === 0 \? \{ ev: 0 \} : \{\}\)/, '그림자 줄에 ev:0');
  assert.match(src, /DK\.badHourK : evx \? this\.deskNetK\(now\) : DK\.netK/, '나쁜 시간 ×2 그대로');
  assert.match(src, /if \(!lx\) this\.deskEvShadow\(/);
});

test('⑤ deskEvShadow: 코인마다 5분 · 열린 줄 45개 · ⚙ 끔', () => {
  reset();
  const { e } = engine();
  const v = { rows: [], open: [] }; e.deskL = () => v; e.deskS = () => ({ days: {} }); e.dkSaveLater = () => {};
  const c = {}, o = { bid: 99, ask: 100, mkt: false, sto: { stopPct: 0.8 }, tg: 1.6, rt: 0.2, f: { A: 1, B: 1, F: 1 } };
  assert.equal(e.deskEvShadow('KRW-A', T0, c, o).ev, 0);
  assert.equal(e.deskEvShadow('KRW-A', T0 + 60e3, c, o), null, '5분 안 다시 안 씀');
  assert.ok(e.deskEvShadow('KRW-A', T0 + 6 * 60e3, c, o));
  v.open = Array.from({ length: 45 }, () => ({ ev: 0 }));
  assert.equal(e.deskEvShadow('KRW-B', T0 + 20 * 60e3, {}, o), null, '45개까지');
  v.open = []; e.cfg.deskEvLoose = false; assert.equal(e.deskEvShadow('KRW-B', T0 + 20 * 60e3, {}, o), null);
});

test('⑥ 눌림 대기 그림자: 모드 · 그림자 기록만 · 증명 → 실전 ×0.5 하루 3번 · 실전 손해 → 그림자', async () => {
  reset();
  // 🟢 v228.x 눌림 대기 바로 실전(⚙ dipGo)이 기본 켬 → 이 시험은 예전 그림자 길을 보려고 dipGo: false (끄면 예전 그대로) · 기본값은 waitgo.test 에서
  assert.equal(AL.dipMode({}), 'live'); assert.equal(AL.dipMode({ dipWait: false, dipShadow: false }), 'off', '⚙ 끔을 고른 것은 그대로 끔');
  assert.equal(AL.dipMode({ dipGo: false, dipWait: true }), 'live');
  assert.equal(AL.dipMode({ dipGo: false, dipWait: false }), 'shadow', '예전 끔 저장도 그림자 (주문 없음)');
  assert.equal(AL.dipMode({ dipGo: false, dipWait: false, dipShadow: false }), 'off');
  assert.equal(AL.dipMode({ dipGo: false, dipWait: 'shadow', dipShadow: false }), 'shadow');
  assert.equal(S.DEFAULT_SETTINGS.dipShadow, true);
  const { e, buys } = engine({ cfg: { dipWait: false, dipGo: false } });
  let rc = 0; e.recheck = async () => { rc++; return 'buy'; };
  e.block = () => '';
  const w = wait('KRW-A'); e.addWaits([w]);
  assert.equal(w.sh, 1); assert.equal(W.waitLog().at(-1).sh, 1);
  e.px = 994; await e.checkWaits();
  assert.equal(rc, 0, '주문·재확인 없음'); assert.equal(buys.length, 0);
  const row = W.waitLog().at(-1); assert.equal(row.out, 'fill'); assert.equal(row.r, 'shadow');
  // 승격: 가격 온 30묶음↑ · t > 0 · 비용 뺀 평균 > 0 (🔧 v228.31 검사: full 은 이미 비용을 뺀 값 · 안 온 줄은 안 셈)
  const mk = (i, full, o = {}) => ({ id: 'r' + i, at: T0 + i * 3 * 3600e3, m: 'KRW-' + (i % 7), kind: 'wait', sh: 1, full, rt: 0.2, out: 'fill', fp: 995, ...o });
  const weak = Array.from({ length: 32 }, (_, i) => mk(i, -0.1 - (i % 3) * 0.02));
  assert.equal(AL.dipTick({ dipGo: false }, weak, [], T0).md, 'shadow', '비용 뺀 평균이 마이너스면 안 올림');
  const never = Array.from({ length: 32 }, (_, i) => mk(i, 0.5 + (i % 3) * 0.1, { out: 'exp', fp: undefined }));
  assert.equal(AL.dipTick({ dipGo: false }, never, [], T0).md, 'shadow', '가격이 안 온 그림자는 증거 아님');
  const good = Array.from({ length: 32 }, (_, i) => mk(i, 0.5 + (i % 3) * 0.1));
  assert.equal(AL.dipTick({ dipGo: false }, good.slice(0, 29), [], T0).md, 'shadow', '30묶음 전엔 안 올림');
  const up = AL.dipTick({ dipGo: false }, good, [], T0 + 1);
  assert.equal(up.md, 'auto'); assert.match(up.say, /실전으로 올립니다/);
  assert.equal(AL.dipMode({ dipGo: false }), 'auto');
  // 실전: 하루 3번 · ×0.5 · 꼬리표
  const a = engine({ cfg: { dipWait: false, dipGo: false } }); a.e.block = () => '';
  let rc2 = 0; a.e.recheck = async () => { rc2++; return 'waitno'; };
  for (let i = 0; i < 4; i++) { const x = wait('KRW-L' + i); a.e.addWaits([x]); assert.equal(x.dwl, 1); await a.e.waitHit(x, 994); }
  assert.equal(rc2, 3, '하루 3번까지만 실전 재확인 (넷째는 기록만)');
  const src = read('app/js/engine.js');
  assert.match(src, /if \(w\.dwl\) guard\.size_multiplier = \+\(\(\+guard\.size_multiplier \|\| 1\) \* AL\.AI\.dip\.k\)/);
  assert.match(src, /\.\.\.\(w\.dwl \? \{ ai: \{ dw: 1 \} \} : \{\}\)/);
  // 되돌림: 실전 15번↑ t < −1
  const at = AL.aiLoad().dip.live;
  const L = Array.from({ length: 15 }, (_, i) => tr(at + (i + 1) * 3600e3, -0.4 - (i % 3) * 0.1, { via: 'wait', ai: { dw: 1 } }));
  const dn = AL.dipTick({ dipGo: false }, good, L, at + 20 * 3600e3);
  assert.equal(dn.md, 'shadow'); assert.match(dn.say, /그림자로/);
  assert.equal(AL.dipMode({ dipGo: false }), 'shadow');
  assert.equal(AL.dipTick({ dipGo: false }, good, [], at + 21 * 3600e3).md, 'shadow', '되돌린 뒤 새 그림자로만 다시 증명');
  // 그림자 작전은 실전 작전 자리(3개)를 안 뺏음
  const b = engine({ cfg: { dipWait: false, dipGo: false } });
  b.e.addWaits([wait('KRW-B1', { kind: 'breakout', entry: 1005 }), wait('KRW-B2', { kind: 'breakout', entry: 1005 }), wait('KRW-B3', { kind: 'breakout', entry: 1005 })]);
  b.e.addWaits([wait('KRW-S1')]);
  assert.equal(b.e.st.waits.filter(x => x.kind === 'breakout').length, 3);
  assert.match(read('app/js/agents.js'), /!\['off', 'shadow'\]\.includes\(dipMode\(ctx\.cfg\)\)/, '그림자 눌림은 사전 검토 안 함');
});

test('⑧ 시장 폭 20~30%: 유령 → 30건↑ t > 0 이면 20% · 구간 ×0.5 하루 10번 · 실전 15번↑ t < −1 → 30%', () => {
  reset();
  const now = T0;
  assert.equal(AL.brdMin({}), 30);
  const g = (i, pct) => ({ kind: 'brd', at: now + i * 40 * 60e3, market: 'KRW-' + i, pct });
  const G = Array.from({ length: 31 }, (_, i) => g(i, 0.3 + (i % 4) * 0.05));
  assert.equal(AL.brdTick({}, G.slice(0, 29), [], now).on, false, '30건 전');
  assert.equal(AL.brdTick({ brdBand: false }, G, [], now).on, false, '⚙ 끔');
  const up = AL.brdTick({}, G, [], now + 1);
  assert.equal(up.on, true); assert.match(up.say, /20%로 낮춥니다/);
  assert.equal(AL.brdMin({}), 20); assert.equal(AL.brdMin({ brdBand: false }), 30);
  assert.equal(AL.inBand(25, {}), true); assert.equal(AL.inBand(19, {}), false); assert.equal(AL.inBand(30, {}), false);
  // 엔진: 구간이면 통과 (하루 10번) · 매수 직전 ×0.5
  const { e } = engine(); e.cfg.breadth = true;
  assert.equal(e.brdLet({ pct: 25 }, 'KRW-A', now), true);
  for (let i = 0; i < 10; i++) AL.brdBuy('KRW-' + i, now);
  assert.equal(e.brdLet({ pct: 25 }, 'KRW-A', now), false, '하루 10번');
  assert.equal(AL.brdOf({ market: 'KRW-3', openedAt: now + 60e3 }), true, '꼬리표: 같은 코인 3분 안');
  assert.equal(AL.brdOf({ market: 'KRW-3', openedAt: now + 10 * 60e3 }), false);
  // 되돌림
  const at = AL.aiLoad().brd.on;
  const L = Array.from({ length: 15 }, (_, i) => tr(at + (i + 1) * 3600e3, -0.3 - (i % 3) * 0.1, { ai: { brd: 1 } }));
  const dn = AL.brdTick({}, G, L, at + 20 * 3600e3);
  assert.equal(dn.on, false); assert.match(dn.say, /30%로 되돌립니다/);
  assert.equal(AL.brdMin({}), 30);
  assert.equal(AL.brdTick({}, G, [], at + 21 * 3600e3).on, false, '되돌린 뒤엔 새 유령으로만');
  // 증명 전: 유령만 남김 (코인 30분에 한 번)
  reset(); const b = engine(); b.e.prices = { 'KRW-Q': 1000 };
  assert.equal(b.e.brdLet({ pct: 24 }, 'KRW-Q', now), false); assert.equal(S.load('brdGhost', []).length, 0, '🔧 v228.31 검사: 주문 시도가 아닌 확인(불빛·줄 고르기)은 유령 없음');
  b.e.brdOrd = true;
  assert.equal(b.e.brdLet({ pct: 24 }, 'KRW-Q', now), false);
  b.e.brdLet({ pct: 24 }, 'KRW-Q', now + 60e3);
  const gs = S.load('brdGhost', []);
  assert.equal(gs.length, 1); assert.equal(gs[0].kind, 'brd'); assert.equal(gs[0].stopPct, 0.8);
  assert.equal(b.e.brdLet({ pct: 15 }, 'KRW-Q', now), false); assert.equal(S.load('brdGhost', []).length, 1, '20% 아래는 유령 없음');
  assert.match(read('app/js/autopsy.js'), /scoreGhosts\(api, 'brdGhost'/);
  assert.match(read('app/js/engine.js'), /b0\(st, m, this\.brdKrw\(m, krw, plan\), px, plan\)/);
});

test('⑧ 주문 금액 ×0.5 (20~30% 구간 · 기준 20% 일 때만) · 이미 가진 코인 더 사기는 그대로', () => {
  reset();
  const { e } = engine(); e.cfg.breadth = true;
  const T = Date.now(), px = n => Object.fromEntries(Array.from({ length: 40 }, (_, i) => ['KRW-' + i, n(i)]));
  e.brHist = [{ at: T - 6 * 60e3, px: px(() => 100) }, { at: T, px: px(i => (i < 10 ? 101 : 99)) }]; // 10/40 = 25%
  assert.equal(e.brdKrw('KRW-A', 100000, {}), 100000, '기준 30% 그대로면 안 줄임 (block 이 막음)');
  S.save('allin', { brd: { on: T } });
  assert.equal(e.brdKrw('KRW-A', 100000, {}), 50000);
  assert.equal(e.brdKrw('KRW-A', 8000, {}), 5000, '빗썸 최소 5천 원');
  assert.equal(e.brdKrw('KRW-A', 100000, { posId: 'p' }), 50000, '🔧 v228.31 검사: 회의 새 매수의 결재 줄 id 는 더 사기가 아님');
  e.st.positions = [{ id: 'h', market: 'KRW-A', name: 'A', openedAt: T - 3600e3 }];
  assert.equal(e.brdKrw('KRW-A', 100000, { posId: 'h' }), 100000, '이미 가진 코인 더 사기는 그대로');
  e.cfg.brdBand = false; assert.equal(e.brdKrw('KRW-A', 100000, {}), 100000, '⚙ 끔');
  assert.equal(AL.brdDayN(), 3);
});

test('🚀 일지 꼬리표 · 자동 되돌리기 5분마다 · 📋 현황판 · ⚙ 칸', () => {
  reset();
  const src = read('app/js/engine.js');
  assert.match(src, /if \(Object\.keys\(ai\)\.length\) trade\.ai = ai;/);
  assert.match(src, /\.\.\.\(res\.ai \? \{ ai: \{ \.\.\.res\.ai \} \} : \{\}\)/);
  assert.match(src, /\.\.\.\(p\.ai \? \{ ai: \{ \.\.\.p\.ai \} \} : \{\}\)/);
  const { e, said } = engine();
  e.alAt = 0; assert.deepEqual(e.allinTick(T0), []);
  assert.deepEqual(e.allinTick(T0 + 60e3), [], '5분 안엔 안 돎');
  void said;
  const h = AL.allinHtml({}, T0);
  for (const k of ['대기 유지', '서진', '맛보기', '기대 관문', '눌림 대기', '시장 폭']) assert.ok(h.includes(k), k);
  const html = read('app/index.html');
  for (const k of ['restProbe', 'deskEvLoose', 'waitKeep', 'brdBand']) { assert.ok(html.includes(`name="${k}"`), k); assert.equal(S.DEFAULT_SETTINGS[k], true, k); }
  assert.match(html, /<option value="shadow">그림자: 주문 없이 기록만/);
  const main = read('app/js/main.js');
  assert.match(main, /allinHtml\(engine\.cfg, Date\.now\(\), esc\)/);
  assert.match(main, /c\.dipShadow = dv !== 'false';/);
});
