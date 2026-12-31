// 🔧 v228.31 검사: 거래량 늘리기 (대표님 "7,9 빼고 ㄱ"): ① 잠깐 막힘엔 대기 유지 · ② 막힌 대기 다시 줄에 · ③ 서진 한 번 더 · ④ 쉼 맛보기 ×0.5
//  · ⑤ 유진 기대 관문(본전·30분 · ×1.0 · ev:0 그림자) · ⑥ 눌림 대기 그림자 → 실전 · ⑧ 시장 폭 20~30% 유령 → 20%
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
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 30, maxTradesPerDay: 300, deskMode: 'auto', waitEntry: true, dipBounce: false, dipWait: true, ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0; e.st.positions = [];
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.api = { ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: e.px ?? 1000 })), warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px) => { buys.push({ m, krw, px }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  return { e, said, buys };
}
const wait = (m, o = {}) => ({ market: m, name: m.slice(4), kind: 'wait', entry: 995, ref: 1000, dropPct: 0.5, atrPct: 0.4, scalp: true, setAt: Date.now(), expiresAt: Date.now() + 30 * 60e3, by: 'BLITZ', views: {}, plan: { stop_price: 988, target_price: 1010 }, ...o });
const RL = await import('../../app/js/waitlive.js');

test('🔧 ⑧ 회의 새 매수(결재 줄 id)도 20~30% 구간이면 ×0.5 · 하루 10번에 셈 · 꼬리표 · ✂/➕ 더 사기는 첫 매수가 구간이면 ×0.5', async () => {
  reset();
  const { e, buys } = engine(); e.cfg.breadth = true;
  const T = Date.now(), px = n => Object.fromEntries(Array.from({ length: 40 }, (_, i) => ['KRW-' + i, n(i)]));
  e.brHist = [{ at: T - 6 * 60e3, px: px(() => 100) }, { at: T, px: px(i => (i < 10 ? 101 : 99)) }]; // 25%
  S.save('allin', { brd: { on: T - 1 } });
  // 엔진 생성자가 broker.buy 를 감싸므로 감싼 뒤의 broker 로 다시
  const b0 = e.broker.buy; e.broker.buy = (st, m, krw, p, plan = {}) => b0(st, m, e.brdKrw(m, krw, plan), p, plan);
  await e.broker.buy(e.st, 'KRW-M', 100000, 1000, { posId: 'pend-1', via: 'meet' }); // 회의 길: posId = 결재 줄 id (아직 보유 아님)
  assert.equal(buys.at(-1).krw, 50000, '회의 새 매수도 ×0.5');
  assert.equal(AL.brdDayN(), 1, '하루 10번에 셈');
  assert.equal(AL.brdOf({ market: 'KRW-M', openedAt: Date.now() }), true, 'ai.brd 꼬리표');
  // 구간에서 산 보유에 ✂ 나머지 · ➕ 더 사기 → ×0.5 (하루 횟수는 안 셈)
  e.st.positions = [{ id: 'pM', market: 'KRW-M', name: 'M', openedAt: Date.now() }, { id: 'pN', market: 'KRW-N', name: 'N', openedAt: T - 3600e3 }];
  assert.equal(e.brdKrw('KRW-M', 30000, { posId: 'pM', ssp: {} }), 15000);
  assert.equal(AL.brdDayN(), 1);
  assert.equal(e.brdKrw('KRW-N', 30000, { posId: 'pN' }), 30000, '구간 밖에서 산 보유 더 사기는 그대로');
  e.cfg.brdBand = false; assert.equal(e.brdKrw('KRW-M', 30000, { posId: 'pM' }), 30000, '⚙ 끔');
  // 하루 10번이 되면 block 이 회의 매수도 막음
  e.cfg.brdBand = true; for (let i = 0; i < 9; i++) AL.brdBuy('KRW-X' + i);
  assert.equal(e.brdLet({ pct: 25 }, 'KRW-Z'), false);
});

test('🔧 ⑥ 결재받은 회의 중 오름 눌림은 그림자·승격 눌림이 아님 · 승격 눌림 ×0.5 는 결재받은 길에도', () => {
  reset();
  for (const live of [0, Date.now()]) {
    S.save('allin', live ? { dip: { live } } : {});
    const { e, said } = engine({ cfg: { dipWait: false, dipGo: false } }) /* 🟢 v228.x 예전 그림자·승격 길 (dipGo 기본 켬이면 바로 실전) */;
    const ap = wait('KRW-AP', { approved: true, guardMult: 1 }), sh = wait('KRW-SH');
    e.addWaits([ap, sh]);
    assert.ok(!e.st.waits.includes(ap), live ? '자동 실전: 결재받은 눌림 안 세움' : '그림자: 결재받은 눌림 안 세움');
    assert.ok(!ap.dwl && !ap.sh);
    assert.equal(live ? sh.dwl : sh.sh, 1);
    assert.ok(said.some(t => /결재받은 AP 눌림 대기는 안 세웁니다/.test(t)));
    assert.ok(!W.waitLog().some(r => r.m === 'KRW-AP'), '그림자 증거에 안 섞임');
  }
  const { e } = engine({ cfg: { dipWait: true } }); const ap = wait('KRW-AP', { approved: true }); e.addWaits([ap]);
  assert.ok(e.st.waits.includes(ap), '⚙ 실전(true)은 예전 그대로');
  const src = read('app/js/engine.js'), i = src.indexOf('async scalpGo('), j = src.indexOf('const it = x => x ?', i), body = src.slice(i, j);
  const k = body.indexOf('if (w.dwl) guard.size_multiplier'), el = body.lastIndexOf('ace = { decision: \'BUY\', confidence: r.confidence');
  assert.ok(k > el && el > 0, '×0.5 는 결재받은 길·검토 길 둘 다 (if/else 뒤)');
});

test('🔧 ⑥ 실전 → 그림자로 되돌리면 남은 승격 눌림은 바로 접고 안 삼', async () => {
  reset();
  S.save('allin', { dip: { live: Date.now() } });
  const { e, buys } = engine({ cfg: { dipWait: false, dipGo: false } }) /* 🟢 v228.x 예전 그림자·승격 길 (dipGo 기본 켬이면 바로 실전) */; e.block = () => '';
  let rc = 0; e.recheck = async () => { rc++; return 'buy'; };
  const w = wait('KRW-D'); e.addWaits([w]); assert.equal(w.dwl, 1);
  S.save('allin', { dip: { live: 0, was: Date.now(), why: 't' } });
  assert.equal(AL.dipMode(e.cfg), 'shadow');
  assert.equal(await e.waitHit(w, 994), 'shadow'); assert.equal(rc, 0); assert.equal(buys.length, 0);
  assert.equal(AL.dayCapN(AL.aiLoad(), 'dip'), 0, '하루 3번도 안 씀');
  const w2 = wait('KRW-E'); w2.dwl = 1; e.st.waits = [w2]; e.px = 1000;
  await e.checkWaits(); assert.deepEqual(e.st.waits, [], '줄에 남은 승격 눌림도 접음');
});

test('🔧 ② ⚙ waitKeep 끔이면 막힌 대기를 다시 줄에 안 넣음', async () => {
  reset();
  const { e } = engine({ cfg: { dipWait: true, waitKeep: false } }); e.block = (ph, m) => (m ? '막힘' : '');
  const w = wait('KRW-K'); e.addWaits([w]); e.st.waits = [];
  assert.equal(await e.waitHit(w, 994), 'block'); assert.ok(!e.st.waits.includes(w)); assert.equal(w.reblk, undefined);
});

test('🔧 ⑧ 시장 폭 유령은 실제 매수 시도(blockOrd)에서만 · 불빛·줄 고르기 block 은 안 남김', () => {
  reset();
  const { e } = engine(); e.cfg.breadth = true; e.prices = { 'KRW-G': 1000 };
  const T = Date.now(), px = n => Object.fromEntries(Array.from({ length: 40 }, (_, i) => ['KRW-' + i, n(i)]));
  e.brHist = [{ at: T - 6 * 60e3, px: px(() => 100) }, { at: T, px: px(i => (i < 10 ? 101 : 99)) }];
  assert.ok(e.block(e.ph(), 'KRW-G')); assert.equal(S.load('brdGhost', []).length, 0);
  assert.ok(e.blockOrd(e.ph(), 'KRW-G')); assert.equal(S.load('brdGhost', []).length, 1);
  assert.equal(e.brdOrd, undefined, '끝나면 되돌림');
  const src = f => read('app/js/' + f);
  assert.match(src('engine.js'), /block = this\.blockOrd\(this\.ph\(\), w\.market\)/);
  assert.match(src('engine.js'), /const block = this\.blockOrd\(ph, p\.market, scoutPos \|\| lotOf, wasScout\)/); // 🤝 v228.32 코드 몫
  assert.match(src('engine.js'), /const block = this\.blockOrd\(ph, res\.market/);
  assert.match(src('codebuy.js'), /this\.brdOrd = true; let no; try \{ no = this\.codeNo\(o\.m, now, o\.via[,)]/); // 🟡 v228.32 유진 시험 표시도 넘김
  assert.match(src('codebuy.js'), /try \{ return \(add \? this\.block\(this\.ph\(\), m, add, false\) : this\.block\(this\.ph\(\), m\)\) \|\| ''; \}/, '데스크 불빛(codeNo)은 그대로 block'); // ➕ v228.62 추가 매수만 그 보유를 빼고 봄
  for (const f of ['chartsig.js', 'codelane.js', 'engine-fast.js']) assert.match(src(f), /this\.blockOrd\(/, f);
});

test('🔧 ⑤ ev:0 그림자: 고르기·다시 세기·깊은 길 적중에서 뺌 · 다시 세기도 관문과 같은 기대 공식 · 진짜 그림자 자리를 안 뺏음', () => {
  reset();
  const rows = [...Array.from({ length: 10 }, () => ({ m: 'KRW-A', net: 0.5 })), ...Array.from({ length: 30 }, () => ({ m: 'KRW-A', net: -1, ev: 0 }))];
  const ce = D.coinEvidence('KRW-A', rows, [], null);
  assert.ok(ce.n === undefined || ce.n >= 0);
  assert.equal(JSON.stringify(D.coinEvidence('KRW-A', rows, [], null)), JSON.stringify(D.coinEvidence('KRW-A', rows.filter(r => r.ev !== 0), [], null)));
  // stepEv: evx 면 expNetX (관문과 같음)
  const p = D.hitEst(null, [], 1, 1.5), old = D.expNet(p, 1, 1.5, 0.2), nx = AL.expNetX(p, 1, 1.5, 0.2, [], D.DK.beR);
  assert.ok(nx > old);
  const need = +((old + nx) / 2).toFixed(3), a = { ask: 100, entry: 100, stopPct: 1, tg: 1.5, rt: 0.2, need };
  assert.match(D.stepEv(a).no, /다시 센 기대/, '예전 공식');
  assert.equal(D.stepEv({ ...a, evx: true }).no, '', '관문 공식이면 통과');
  assert.match(read('app/js/desk.js'), /evx: this\.cfg\?\.deskEvLoose !== false, beR: DK\.beR[^}]*\}\)\.no/);
  assert.match(read('app/js/deskdeep.js'), /r\.m === m && r\.ev !== 0/);
  // 저장 상한: ev:0 은 따로
  const open = [...Array.from({ length: 80 }, (_, i) => ({ at: i, ev: 0 })), ...Array.from({ length: 90 }, (_, i) => ({ at: 100 + i }))];
  const k = D.evSplitCap(open, D.DK.openMax, AL.AI.ev.openMax);
  assert.equal(k.filter(x => x.ev !== 0).length, 90, '진짜 그림자 90개 그대로'); assert.equal(k.filter(x => x.ev === 0).length, 45);
  assert.deepEqual(k.map(x => x.at), [...k.map(x => x.at)].sort((x, y) => x - y), '순서 그대로');
  const small = [{ at: 1 }, { at: 2, ev: 0 }]; assert.equal(D.evSplitCap(small, 90, 45), small);
});

test('🔧 ⑥ 그림자 눌림(주문 없음)은 구조 매수를 안 막고 차트·서버 보기에 안 그림', () => {
  const now = Date.now(), w = { market: 'KRW-A', entry: 1, expiresAt: now + 60e3 };
  assert.equal(RL.waitLive(w, now), true); assert.equal(RL.waitLive({ ...w, sh: 1 }, now), false);
  assert.equal(RL.liveWaits([w, { ...w, sh: 1 }], { now }).length, 1);
  assert.match(read('app/js/rescue.js'), /some\(w => w\.market === x\.m && !w\.sh\)/);
  assert.match(read('app/js/engine.js'), /const go = w\.sh \? '주문 없이 기록만/);
});
