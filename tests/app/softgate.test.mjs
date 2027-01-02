// 🟠 v228.43 쉼 시간엔 절반 크기로 · 🏜 가뭄 모드 (대표님 "매수 횟수" → 1,2 ㄱ)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const SG = await import('../../app/js/softgate.js');
const HG = await import('../../app/js/hourgate.js');
const K = await import('../../app/js/kimp.js');
const H = await import('../../app/js/srvhost.js');
const B = await import('../../app/js/backup.js');
const U = await import('../../app/js/settingsui.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const iso = ms => new Date(ms).toISOString();
const reset = () => { for (const k of ['softGate', 'hourBar', 'journal', 'allin']) S.save(k, k === 'journal' ? [] : {}); };
// 지금 시간대 칸을 🕒 쉼으로
const hourOn = (now = Date.now()) => S.save('hourBar', { v: 1, bl: { [HG.blockOf(now)]: { off: true } } });
// 지금 📅 일정 창 안
const macroAt = (now = Date.now()) => { const d = new Date(now + 9 * 3600e3 + 10 * 60e3); return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)} TEST`; };

function engine(o = {}) {
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 30, maxTradesPerDay: 300, macroOn: true, macroList: '2020-01-01 00:00 OLD', hourGate: 'auto', breadth: false, btcGuard: false, ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.realized = 0; e.st.day.trades = 0; e.st.positions = [];
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  return { e, said };
}
const ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260 });

(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('🟠 크기: ×0.5 · 빗썸 최소 5천 원 · 평소보다 크게는 절대 안 함', () => {
  assert.equal(SG.softSize(100000, ['hour']), 50000);
  assert.equal(SG.softSize(100000, []), 100000);
  assert.equal(SG.softSize(8000, ['econ']), 5000);
  assert.equal(SG.softSize(4000, ['econ']), 4000, '5천 원 아래면 그대로 (키우지 않음)');
  for (const k of [5000, 6000, 9999, 1e7]) assert.ok(SG.softSize(k, ['hour', 'kimp']) <= k);
  assert.equal(SG.softSize(100000, ['hour', 'econ']), 50000, '종류가 여럿이어도 ×0.5 한 번');
});

test('🟠 🕒 시간대 쉼이 유일한 이유면 막지 않음 · ⚙ 끔 = 예전처럼 막음 · 직접 주문 = 막음 · raw(🌵 가뭄 셈)는 그대로', () => {
  reset(); hourOn();
  const { e } = engine();
  assert.equal(e.block(ph(), 'KRW-A'), '', '자동: 안 막음');
  assert.match(e.hourPaused(Date.now(), true), /시간대 새 매수 쉼/, 'raw 는 쉼 그대로');
  const off = engine({ cfg: { softGate: 'off' } });
  assert.match(off.e.block(ph(), 'KRW-A'), /시간대 새 매수 쉼/, '⚙ 끔: 예전처럼 막음');
  const hand = engine({ cfg: { mode: 'hand' } });
  assert.match(hand.e.block(ph(), 'KRW-A'), /시간대 새 매수 쉼/, '직접 주문: 막음');
});

test('🟠 📅 경제 일정 쉼도 · 회의도 열림 · 다른 막힘(하드)은 그대로 막음', () => {
  reset();
  const now = Date.now();
  const { e } = engine({ cfg: { macroList: macroAt(now) } });
  assert.equal(e.block(ph()), '', '회의 열림');
  assert.equal(e.block(ph(), 'KRW-A'), '');
  assert.equal(e.macroHit, null, '쉼 유령은 안 남김');
  const off = engine({ cfg: { macroList: macroAt(now), softGate: 'off' } });
  assert.match(off.e.block(ph(), 'KRW-A'), /발표 전후 새 매수 쉼/);
  // 하드: 빗썸 이상 · 브레이커 · 동시 보유 · 하루 횟수 · 하루 손실 · 유의 코인
  hourOn(now);
  const h = engine({ cfg: { macroList: macroAt(now) } });
  h.e.down = { why: 'x' }; assert.match(h.e.block(ph(), 'KRW-A'), /빗썸 응답 이상/); h.e.down = null;
  Object.defineProperty(h.e, 'brakeLevel', { value: 'stopped', configurable: true }); assert.match(h.e.block(ph(), 'KRW-A'), /서킷 브레이커/); delete h.e.brakeLevel;
  h.e.cfg.maxOpen = 1; h.e.st.positions = [{ id: 'p', market: 'KRW-Z', mode: 'live', qty: 1, entry: 1, cost: 1, openedAt: now }];
  assert.match(h.e.block(ph(), 'KRW-A'), /동시 보유/); h.e.cfg.maxOpen = 30; h.e.st.positions = [];
  h.e.st.day.trades = 300; assert.match(h.e.block(ph(), 'KRW-A'), /매수 300회/); h.e.st.day.trades = 0;
  h.e.st.day.realized = -1e9; assert.match(h.e.block(ph(), 'KRW-A'), /손실 한도/); h.e.st.day.realized = 0;
  h.e.st.upBlock = { 'KRW-A': now + 1e6 }; assert.match(h.e.block(ph(), 'KRW-A'), /유의/); h.e.st.upBlock = {};
  assert.equal(h.e.block(ph(), 'KRW-A'), '', '하드가 없으면 통과');
  assert.match(h.e.orderNo('KRW-A'), /^$/); h.e.st.kill = true; assert.match(h.e.orderNo('KRW-A'), /멈춤/, '새 매수 멈춤은 주문 직전에도 막음');
});

test('🟠 주문 금액 ×0.5 (🌊 brdKrw 다음 · 곱함) · 말 · 꼬리표 pos.soft → trade.soft · 쉼 아니면 그대로', () => {
  reset(); hourOn();
  const { e, said } = engine();
  assert.equal(e.brdKrw('KRW-A', 100000, {}), 50000);
  assert.ok(said.some(t => /🟠 A: 쉼 시간이지만 절반 크기로 \(🕒 나쁜 시간대\) → 50,000원/.test(t)), said.join('\n'));
  const pos = { id: 'p1', market: 'KRW-A', mode: 'live', openedAt: Date.now() + 10, qty: 1, entry: 1000, cost: 50000 };
  e.st.positions.push(pos);
  const m = e.exitMeas(pos, 'target', 1010);
  assert.deepEqual(m.soft, ['hour']); assert.deepEqual(pos.soft, ['hour']);
  // 쉼에 산 보유를 더 사기 (✂ 나머지) 도 ×0.5
  S.save('hourBar', {});
  assert.equal(e.brdKrw('KRW-A', 40000, { posId: 'p1' }), 20000);
  assert.equal(e.brdKrw('KRW-B', 40000, {}), 40000, '쉼 아님: 그대로');
  // 직접 주문 모드: 안 건드림
  hourOn(); e.cfg.mode = 'hand'; assert.equal(e.brdKrw('KRW-C', 40000, {}), 40000);
  // ⚙ 끔: 크기 그대로 (막는 건 block 이 함)
  e.cfg.mode = 'live'; e.cfg.softGate = 'off'; assert.equal(e.brdKrw('KRW-C', 40000, {}), 40000);
  // 이미 줄어든 금액(🌊 ×0.5 등)에 또 곱함 · 키우지 않음
  e.cfg.softGate = 'auto'; assert.equal(e.softKrw('KRW-D', 25000, {}), 12500);
});

test('🟠 🌏 김프 급등 벌점: 빼지 않고 맨 뒤 + kpSoft · 엔진이 20분 ×0.5 · ⚙ 끔이면 예전처럼 뺌', () => {
  reset();
  const st = { pen: { on: true } }, P = () => [{ market: 'KRW-A', kp: { f: 1 } }, { market: 'KRW-B', kp: { f: 0 } }, { market: 'KRW-C' }];
  const r = K.kimpApply(P(), { kimpLever: 'auto' }, st, true);
  assert.deepEqual(r.picks.map(p => p.market), ['KRW-B', 'KRW-C', 'KRW-A']); assert.equal(r.cut.length, 0); assert.equal(r.picks[2].kpSoft, 1);
  const r0 = K.kimpApply(P(), { kimpLever: 'auto' }, st, false);
  assert.ok(r0.picks.length + r0.cut.length === 3 && !r0.picks.some(p => p.kpSoft));
  const { e } = engine();
  e.kpSoftM = { 'KRW-A': Date.now() + 60e3 };
  assert.deepEqual(e.softTypes('KRW-A'), ['kimp']); assert.deepEqual(e.softTypes('KRW-B'), []);
  assert.equal(e.brdKrw('KRW-A', 60000, {}), 30000);
  assert.match(read('app/js/v175.js'), /K\.kimpApply\(snap\.picks, this\.cfg, undefined, !!this\.softLet\?\.\('kimp', now\)\)/);
});

test('🟠 😴 코인 3일 쉼은 🧪 맛보기(×0.5 · 하루 2번) 그대로 · 셈만 같이 (softOf)', () => {
  assert.deepEqual(SG.softOf({ ai: { rp: 1, lane: 'desk' } }), ['rest']);
  assert.deepEqual(SG.softOf({ soft: ['hour', 'x'] }), ['hour']);
  assert.match(read('app/js/desk.js'), /AL\.probeOk\(this\.cfg \|\| \{\}, 'desk', m, now\)/);
});

test('🟠 자동 되돌림: 그 종류 최근 20번(10번↑) 합계 < 0 원 → 그 종류만 3일 막음 · 한 번 말함', () => {
  reset(); hourOn();
  const now = Date.now(), t = (i, pnl, soft) => ({ at: iso(now - 1e6 + i * 1000), opened: iso(now - 2e6 + i * 1000), market: 'KRW-A', pnl, pct: pnl / 1000, mode: 'live', soft });
  let r = SG.softRevert(Array.from({ length: 9 }, (_, i) => t(i, -100, ['hour'])), {}, now, 'live');
  assert.equal(r.ch, false, '9번은 아직');
  r = SG.softRevert([...Array.from({ length: 12 }, (_, i) => t(i, -100, ['hour'])), ...Array.from({ length: 12 }, (_, i) => t(i, 300, ['econ']))], {}, now, 'live');
  assert.ok(r.ch && r.v.off.hour > now + 2.9 * 86400e3 && !r.v.off.econ, JSON.stringify(r.v));
  assert.equal(r.says.length, 1); assert.match(r.says[0], /🕒 나쁜 시간대 절반 매수 최근 12번 합계 -1,200원 → 3일 예전처럼 쉼/);
  assert.equal(SG.softRevert(Array.from({ length: 20 }, (_, i) => t(i, i % 2 ? 100 : -50, ['hour'])), {}, now, 'live').ch, false, '합계 + 면 그대로');
  // 엔진: 틱이 저장 → 그 종류는 다시 막고 다른 종류는 그대로
  S.save('journal', Array.from({ length: 12 }, (_, i) => t(i, -100, ['hour'])));
  const { e, said } = engine({ cfg: { macroList: macroAt(now) } });
  e.sgTick(now);
  assert.equal(said.filter(x => /예전처럼 쉼/.test(x)).length, 1);
  assert.match(e.block(ph(), 'KRW-A'), /시간대 새 매수 쉼/, '🕒 은 다시 막음');
  S.save('hourBar', {}); assert.equal(e.block(ph(), 'KRW-A'), '', '📅 은 여전히 ×0.5');
  e.sgAt = 0; e.sgTick(now + 6 * 60e3); assert.equal(said.filter(x => /예전처럼 쉼/.test(x)).length, 1, '말은 한 번');
  assert.equal(SG.softOk(e.cfg, 'hour', now + 3.1 * 86400e3, S.load('softGate')), true, '3일 뒤 다시');
});

test('🏜 가뭄 단계: 2시간 → 1단계 · 30분마다 +1 · 최대 3 · 실전 매수면 바로 0 · 45분 못 봤으면 다시 셈 · 안 되면 0', () => {
  const H0 = 3600e3, now = Date.parse('2026-12-20T05:00:00Z');
  assert.deepEqual([0, 1.99, 2, 2.49, 2.5, 3, 9].map(h => SG.drySteps(h * H0)), [0, 0, 1, 1, 2, 3, 3]);
  let s = { since: now - 2 * H0, seen: now - 60e3 };
  assert.equal(SG.dryStep(s, { now, ok: true }).steps, 1);
  assert.equal(SG.dryStep({ ...s, since: now - 2.5 * H0 }, { now, ok: true }).steps, 2);
  assert.equal(SG.dryStep({ ...s, since: now - 6 * H0 }, { now, ok: true }).steps, 3);
  assert.equal(SG.dryStep({ ...s, since: now - 6 * H0 }, { now, ok: true, lastBuy: now - 1000 }).steps, 0, '사면 바로 0');
  assert.equal(SG.dryStep({ since: now - 6 * H0, seen: now - 50 * 60e3 }, { now, ok: true }).steps, 0, '45분 넘게 못 봄 → 지금부터');
  assert.equal(SG.dryStep({ ...s, since: now - 6 * H0 }, { now, ok: false }).steps, 0, '멈춤·모의·끔 → 0');
  // 기준: −0.1 × 단계 · 바닥 −0.3 · 절대 0.7
  assert.deepEqual([[1, 0], [1, 1], [1, 3], [1, 9], [1.5, 3], [2, 2], [0.8, 3]].map(([n, k]) => SG.dryNeed(n, k)), [1, 0.9, 0.7, 0.7, 1.2, 1.8, 0.7]);
  assert.equal(SG.dryNeed(0.6, 3), 0.6, '원래보다 높아지지 않음');
});

test('🏜 엔진: 실전·켜짐·근무 중·멈춤 아님일 때만 · 모의·멈춤·⚙ 끔·자동 끔이면 안 켜짐 · 말 · ⭐ 는 원래 기준', () => {
  reset();
  const now = Date.now(), set = (since) => S.save('softGate', { dr: { since, seen: now - 1000 } });
  const { e, said } = engine(); e.timer = 1;
  set(now - 2.6 * 3600e3);
  assert.deepEqual(e.dryCtx(now), { steps: 2, sub: 0.2 });
  assert.ok(said.some(t => /🏜 가뭄 모드: 2\.6시간 새 매수 없음 → 회의 통과 기준 −0\.2점 \(2단계/.test(t)), said.join('\n'));
  // 실전 매수 → 바로 원래대로
  e.st.positions.push({ id: 'x', market: 'KRW-Q', mode: 'live', openedAt: now + 5 });
  assert.equal(e.dryCtx(now + 10), null); assert.ok(said.some(t => /가뭄 모드 끝/.test(t)));
  for (const [name, f] of [['모의', x => { x.cfg.mode = 'dry'; }], ['멈춤', x => { x.st.kill = true; }], ['⚙ 끔', x => { x.cfg.drought = 'off'; }], ['꺼짐', x => { x.timer = null; }], ['근무 밖', x => { x.ph = () => ({ phase: 'off' }); }]]) {
    reset(); set(now - 5 * 3600e3);
    const a = engine(); a.e.timer = 1; f(a.e);
    assert.equal(a.e.dryCtx(now), null, name);
  }
  reset(); S.save('softGate', { dr: { since: now - 5 * 3600e3, seen: now - 1000 }, drOff: now + 1e6 });
  const z = engine(); z.e.timer = 1; assert.equal(z.e.dryCtx(now), null, '자동 끔');
  // ⭐ 고득점은 원래 기준 (가뭄으로 낮춘 기준에 +1.5 아님)
  const hs = { market: 'KRW-A', board: [{ market: 'KRW-A', total: 2.3 }], need: 0.7 };
  assert.equal(e.highScore(hs, false, null), true);
  assert.equal(e.highScore({ ...hs, dry: { steps: 3, needN: 1 } }, false, null), false);
});

test('🏜 가뭄으로만 통과한 결재 → 꼬리표 trade.drought · 원래 기준 넘은 후보는 안 붙음', async () => {
  reset();
  const { e } = engine();
  // 결재(propose) 동안 주문이 나간다고 치고 그때 금액·꼬리표를 봄 (🔧 v228.43 검사 ④: 결재가 끝나면 sgDry 는 지움)
  let seen = null, krw = null;
  e.block = e.blockOrd = function () { seen = this.sgDry; if (seen) krw = this.brdKrw('KRW-A', 50000, {}); return 'x'; };
  const res = { market: 'KRW-A', name: 'A', pick: { ticker: { price: 1000 } }, ace: { confidence: 99 }, board: [{ market: 'KRW-A', total: 0.85 }], need: 1, dry: { steps: 2, needN: 1, need: 0.8 } };
  await e.propose(res);
  assert.equal(seen?.m, 'KRW-A'); assert.equal(seen.steps, 2);
  assert.equal(krw, 50000, '가뭄은 크기 안 줄임');
  assert.equal(e.sgDry, null, '결재가 끝나면 지움 (30분 변수 아님)');
  const pos = { id: 'd1', market: 'KRW-A', mode: 'live', openedAt: Date.now() + 5 };
  e.st.positions.push(pos);
  assert.deepEqual(e.exitMeas(pos, 'stop', 990), { drought: 2 });
  seen = 'z'; await e.propose({ ...res, board: [{ market: 'KRW-A', total: 1.2 }] });
  assert.equal(seen, null, '원래 기준 위 → 안 붙음');
  seen = 'z'; await e.propose({ ...res, board: [{ market: 'KRW-A', total: 0.75 }] });
  assert.equal(seen, null, '낮춘 기준 아래(🎯·🌫 같은 다른 길) → 안 붙음');
});

test('🏜 자동 끄기: 가뭄 매수 최근 15번(8번↑) 합계 < 0 원 → 3일 끔 · 모의 거래는 안 셈', () => {
  const now = Date.now(), t = (i, pnl, mode = 'live') => ({ opened: iso(now - 1e6 + i * 1000), pnl, mode, drought: 1 });
  assert.equal(SG.dryRevert(Array.from({ length: 7 }, (_, i) => t(i, -10)), {}, now).ch, false);
  const r = SG.dryRevert(Array.from({ length: 15 }, (_, i) => t(i, -10)), {}, now);
  assert.ok(r.ch && r.v.drOff > now); assert.match(r.say, /가뭄 모드 매수 최근 15번 합계 -150원 → 가뭄 모드 3일 끔/);
  assert.equal(SG.dryRevert(Array.from({ length: 15 }, (_, i) => t(i, -10, 'dry')), {}, now).ch, false, '모의');
  assert.equal(SG.dryRevert(r.v.drOff ? Array.from({ length: 15 }, (_, i) => t(i, -10)) : [], r.v, now + 1000).ch, false, '꺼진 동안 다시 말 안 함');
});

test('📋 ☁️ 서버 모드: stSlice.sg → 폰 sgIn · 두 줄 · 예전 엔진이면 null', () => {
  reset(); hourOn();
  const now = Date.now(), { e } = engine(); e.timer = 1;
  S.save('softGate', { dr: { since: now - 3.1 * 3600e3, seen: now - 1000 } }); e.dryCtx(now);
  const tr = [{ opened: iso(now - 3600e3), at: iso(now - 3000e3), pnl: 1200, mode: 'live', soft: ['hour'] }, { opened: iso(now - 4 * 3600e3), pnl: -200, mode: 'live', ai: { rp: 1, lane: 'desk' } }];
  const sl = H.stSlice(e, { trades: tr, now });
  assert.ok(sl.sg && sl.sg.s.on && sl.sg.d.on && sl.sg.d.live, JSON.stringify(sl.sg));
  assert.equal(sl.sg.d.steps, 3); assert.equal(sl.sg.s.k, 2); assert.equal(sl.sg.s.sum, 1000);
  const v = SG.sgIn(JSON.parse(JSON.stringify(sl.sg)));
  const L = SG.sgLines(v, now);
  assert.match(L[0], /^🟠 쉼 절반 매수 오늘 \d+건 · 최근 합계 \+1,000원 \(2번\)/);
  assert.match(L[1], /^🏜 가뭄 모드: 지금 3단계 \(기준 −0\.3\) · 마지막 매수 1\.0시간 전/);
  assert.equal(H.stSlice({ st: {}, cfg: {} }, { trades: [], now }).sg, null, '예전 엔진');
  assert.equal(SG.sgIn({ x: 1 }), null);
  assert.match(SG.sgHtml(v, now), /<li>🏜 가뭄 모드/);
  assert.match(read('app/js/viewer.js'), /st\.sgView = M\.sg \? sgIn\(M\.sg\) : undefined;/);
  assert.match(read('app/js/main.js'), /S\.srvView\?\.\(\) \? engine\.st\?\.sgView : engine\.softSum\?\.\(t\)/);
  // 서버 페이지도 같은 엔진 (설치는 engine.js 맨 끝)
  assert.match(read('app/js/engine.js'), /\nimport \{ installSoft \} from '\.\/softgate\.js';[^\n]*\ninstallSoft\(Engine\);\n(import \{ installSp \} from '\.\/simpass\.js';[^\n]*\ninstallSp\(Engine\);\n)?$/); // 🎯 v228.51 simpass 한 줄만 뒤에
});

test('⚙ 설정 네 곳 · 💾 LEVER_KEYS · SW · README · 회의 기준 낮추기는 agents 에서 원래 기준(needN)과 나눔', () => {
  const D = S.DEFAULT_SETTINGS;
  assert.equal(D.softGate, 'auto'); assert.equal(D.drought, 'auto');
  for (const k of ['softGate', 'drought']) { assert.equal(U.FIELDS[k][0], 'proof'); assert.ok(U.FIELDS[k][1].length <= 24 && U.FIELDS[k][2].length <= 40); }
  const html = read('app/index.html'), main = read('app/js/main.js');
  for (const k of ['softGate', 'drought']) assert.match(html, new RegExp(`<select name="${k}"><option value="auto">[^<]*</option><option value="off">`));
  assert.equal((main.match(/for \(const k of \['softGate', 'drought'\]\)/g) || []).length, 2);
  assert.ok(B.LEVER_KEYS.includes('softGate'));
  assert.match(read('app/sw.js'), /'js\/softgate\.js'/);
  const rd = read('app/README.md'); assert.ok(rd.indexOf('## v228.49 🟠 쉼 시간엔 절반 크기로 사기 · 🏜 가뭄 모드') < rd.indexOf('\n## v228.48'));
  const ag = read('app/js/agents.js');
  assert.match(ag, /const dry = !bAdd && ctx\.dry\?\.steps > 0 && !tdOn \? ctx\.dry : null, need = tdOn \? tdNeed\(needN\) : dry \? dryNeed\(needN, dry\.steps\) : needN/); // 🌊 v228.x 상승장 완화가 켜지면 가뭄 낮춤 대신 (더 낮음 · 안 겹침)
  assert.match(ag, /gLo = \+\(needN - GRAY_W\)/); assert.match(ag, /ctx\.simLow\?\.\(b, needN\)/); assert.equal((ag.match(/sT\(top\) >= needN \+ STRONG\.margin/g) || []).length, 2);
  assert.match(ag, /return dryOn \|\| tdM \? \[\]/); /* 🌊 v228.x 완화 중에도 🤝 가점 안 씀 */ assert.match(ag, /b\.dryNo = 1/);
});

// ── 🔧 v228.43 검사 고침 (돈 걸린 5개) ─────────────────────────────────────
const AG = await import('../../app/js/agents.js');

test('🔧① 가뭄은 크기 안전을 안 건드림: res.need = 원래 기준 · 낮춘 기준은 dry.need · ⭐·다인 예측·🚩 은 needN', () => {
  const ag = read('app/js/agents.js');
  assert.match(ag, /board, regime: v\.regime, need: needN, needBase, \.\.\.\(dryOn \? \{ dry: \{ steps: dry\.steps, needN, need \} \} : \{\}\)/);
  assert.equal((ag.match(/dprFeat\(\{ total: [^,]+, need: needN,/g) || []).length, 2, '다인 거절 예측: 배울 때·볼 때 모두 원래 기준');
  assert.match(ag, /ctx\.scout\(pick, top\.total, needN\)/);
  // 엔진 쪽 needOf(⭐ ×0.5 줄 · 재회의 · 의견 갈림 · 대기 작전)는 원래 기준
  const res = { market: 'KRW-A', regime: 'risk_on', need: 1.5, dry: { steps: 3, needN: 1.5, need: 1.2 }, board: [{ market: 'KRW-A', total: 2.8 }] };
  assert.equal(AG.needOf(res), 1.5);
  const { e } = engine();
  assert.equal(e.highScore(res, false, null), false, '2.8 < 1.5 + 1.5 → ⭐ 아님 (가뭄이 ⭐ 줄을 안 내림)');
  // 대기 작전이 싣는 기준도 원래 기준
  const w = AG.waitBase({ ...res, name: 'A', pick: { f: { atrPct: 1 }, ticker: { price: 1000 } }, analysts: {} }, 990, 1000, 'GUARD', Date.now(), false);
  assert.equal(w.need, 1.5);
});

test('🔧② 단단한 관문이 막는 동안 가뭄 시계는 멈춤 (손실 한도·브레이커·빗썸 이상·보유 꽉 참·오토 한도·여전히 막는 🕒📅)', () => {
  const now = Date.now();
  const cases = [
    ['하루 손실 한도', x => { x.st.day.blocked = '오늘 손실 한도'; }],
    ['손실 한도 숫자', x => { x.st.day.startEquity = 1e6; x.cfg.dailyLossPct = 3; x.st.day.realized = -40000; }],
    ['브레이커', x => { x.breaker.levelFor = () => 'stopped'; }],
    ['브레이커 제한', x => { x.breaker.levelFor = () => 'constrained'; }],
    ['빗썸 이상', x => { x.down = { why: 'x' }; }],
    ['보유 꽉 참', x => { x.cfg.maxOpen = 2; x.st.positions.push({ id: 'a', market: 'KRW-A', mode: 'live', openedAt: now - 5 * 3600e3 }, { id: 'b', market: 'KRW-B', mode: 'live', openedAt: now - 5 * 3600e3 }); }],
    ['오토 한도', x => { x.st.auto = { on: true, maxBuys: 3, bought: 3 }; }],
    ['🕒 ⚙ 끔이라 막음', x => { hourOn(now); x.cfg.softGate = 'off'; }],
    ['📅 자동 되돌림으로 막음', x => { x.cfg.macroList = macroAt(now); S.save('softGate', { ...S.load('softGate', {}), off: { econ: now + 1e6 } }); }],
  ];
  for (const [name, f] of cases) {
    reset(); S.save('softGate', { dr: { since: now - 5 * 3600e3, seen: now - 1000 } });
    const a = engine(); a.e.timer = 1; f(a.e);
    assert.ok(SG.dryHard(a.e, now), name);
    assert.equal(a.e.dryCtx(now), null, name);
    assert.equal(a.e.drS.since, now, `${name}: 시계를 지금으로 (풀리면 0부터)`);
  }
  // 🕒 쉼이 ×0.5 로 풀린 동안(자동)은 셈 (살 수 있으니)
  reset(); S.save('softGate', { dr: { since: now - 2.1 * 3600e3, seen: now - 1000 } }); hourOn(now);
  const b = engine(); b.e.timer = 1;
  assert.equal(SG.dryHard(b.e, now), ''); assert.equal(b.e.dryCtx(now)?.steps, 1);
});

test('🔧③ 가뭄으로만 통과: 비용 뺀 기대 > 0 이어야 함 · 🎯 ev 없으면 시완 기대 · 둘 다 없으면 보류', () => {
  assert.equal(SG.dryEvOk(0.2, null), true);
  assert.equal(SG.dryEvOk(0, 1), false, '🎯 ev 가 먼저');
  assert.equal(SG.dryEvOk(-0.1, 1), false);
  assert.equal(SG.dryEvOk(null, 0.3), true, '🎯 없음 → 시완');
  assert.equal(SG.dryEvOk(undefined, -0.2), false);
  assert.equal(SG.dryEvOk(null, null), false, '모르면 통과 안 함');
  assert.equal(SG.dryEvOk(NaN, undefined), false);
  assert.match(read('app/js/agents.js'), /b\.total >= need && b\.total < needN && !dryEvOkB\(b\)\) b\.dryNo = 1;/);
});

test('🔧④ 대기 작전으로 산 가뭄 매수도 꼬리표 (작전에 실음 · 재확인 동안 기억 · 30분 제한 없음)', async () => {
  const out = { market: 'KRW-A', name: 'A', regime: 'risk_on', need: 1, dry: { steps: 2, needN: 1, need: 0.8 }, board: [{ market: 'KRW-A', total: 0.9 }], pick: { f: { atrPct: 1 }, ticker: { price: 1000 } }, analysts: {} };
  const w = AG.waitBase(out, 990, 1000, 'GUARD', Date.now(), false);
  assert.deepEqual(w.dry, { steps: 2, needN: 1 });
  assert.equal(AG.waitBase({ ...out, board: [{ market: 'KRW-A', total: 1.1 }] }, 990, 1000, 'GUARD', Date.now(), false).dry, undefined, '원래 기준 위 → 안 실음');
  assert.equal(AG.waitBase({ ...out, board: [{ market: 'KRW-A', total: 0.7 }] }, 990, 1000, 'GUARD', Date.now(), false).dry, undefined, '낮춘 기준 아래 (다른 길) → 안 실음');
  assert.equal(SG.dryOf({ market: 'KRW-A' }, w), 2); assert.equal(SG.dryOf({ market: 'KRW-B' }, w), 0, '다른 코인');
  // 작전 재확인 → 다시 만든 res(dry 없음)로 결재 → 꼬리표
  reset();
  const { e } = engine();
  let seen = null;
  e.block = e.blockOrd = function () { seen = this.sgDry; if (seen) this.brdKrw('KRW-A', 50000, {}); return 'x'; };
  e.sgW = w; // recheck 감싸개가 하는 일
  await e.propose({ market: 'KRW-A', name: 'A', pick: { ticker: { price: 1000 } }, ace: { confidence: 99 }, need: 1, decision: 'BUY', via: 'wait' });
  e.sgW = null;
  assert.equal(seen?.steps, 2);
  const pos = { id: 'w1', market: 'KRW-A', mode: 'live', openedAt: Date.now() + 5 };
  e.st.positions.push(pos);
  assert.equal(e.exitMeas(pos, 'stop', 990).drought, 2);
  // recheck 감싸개: 끝나면 작전 기억을 지움
  const P = Engine.prototype; assert.ok(P.recheck.toString().includes('this.sgW = w'));
});

test('🔧⑤ 가진 코인 더 사기(➕·✂·🐘)는 쉼이 막던 길이 아님 → 🕒📅 쉼 중에도 그대로 · 쉼에 산 보유만 ×0.5', () => {
  reset(); hourOn();
  const { e, said } = engine({ cfg: { macroList: macroAt(Date.now()) } });
  e.st.positions.push({ id: 'h1', market: 'KRW-H', mode: 'live', openedAt: Date.now() - 1e6 }, { id: 'h2', market: 'KRW-S', mode: 'live', openedAt: Date.now() - 1e6, soft: ['econ'] });
  assert.equal(e.brdKrw('KRW-H', 40000, { posId: 'h1' }), 40000, '쉼 없이 산 보유 더 사기: 그대로');
  assert.equal(e.brdKrw('KRW-S', 40000, { posId: 'h2' }), 20000, '쉼에 산 보유: ×0.5');
  assert.equal(e.brdKrw('KRW-N', 40000, {}), 20000, '새 코인: ×0.5');
  assert.equal(said.filter(t => /KRW-H|H:/.test(t) && /절반/.test(t)).length, 0);
  assert.ok(!(e.sgPend || []).some(x => x.m === 'KRW-H'), '더 사기엔 꼬리표 안 남김');
});
