// ➕ v228.62 유진 보유 코인 추가 매수 (대표님: "이미보유도 서게해둬 이유가있겠지")
//  수익 중(평균 × (1 + 왕복 비용) 이상)일 때만 · 물타기 없음 · 보유 하나에 1번 · 처음 금액 × 0.5 · 평소 크기 × 0.5 · 한 코인 한도 안
//  손절 = max(예전, 새 평균 기준) 절대 안 내림 · 목표 새 평균 같은 % · 60분 시계 그대로 · 최근 10번 합 < 0 → 3일 쉼
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/desk.js');
const A = await import('../../app/js/deskadd.js');
const BK = await import('../../app/js/book.js');
const B = await import('../../app/js/backup.js');
const U = await import('../../app/js/settingsui.js');
const R = await import('../../app/js/deskres.js');
const SH = await import('../../app/js/srvhost.js');
const J = await import('../../app/js/journal.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

function engine(o = {}) {
  const said = [], buys = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, deskMode: 'auto', deskMaxOpen: 3, maxLossPct: 2.5, ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = o.block || (() => '');
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px, plan) => { buys.push({ m, krw, px, plan }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  return { e, said, buys };
}
const now0 = Date.now();
const goodA = Array.from({ length: 5 }, (_, i) => ({ m: 'KRW-A', t: now0 - 2 * 86400e3 + i * 40 * 60e3, net: 0.5 }));
const book = (bid, ask) => BK.bookPut('KRW-A', [{ bid_price: bid, ask_price: ask, bid_size: 300, ask_size: 100 }], Date.now());
const fresh = () => { mem.clear(); book(1000, 1001); S.save(D.DK.key, { rows: goodA, open: [] }); };
const X0 = { name: '에이', why: 'VWAP 눌림', entry: 1000, ask: 1001, last: 1000, sp: 0.1, tg: 2.4, mkt: true, su: null, f: { A: 1, B: 1, C: 1, F: 1 }, en: 0.4, stopPct: 1.2 };
const at = px => ({ ...X0, entry: px, ask: px + 1, last: px });
// 처음 사고 → 값이 px 로 오른 뒤 같은 신호
async function held(o = {}) {
  fresh(); const x = engine(o); const r0 = await x.e.deskTry('KRW-A', X0); assert.ok(r0.pos, JSON.stringify(r0));
  return { ...x, p: r0.pos, k0: x.buys[0].krw };
}

test('수익 중일 때만 (평균 × (1 + 왕복 비용) 이상) · 손실 중이면 물타기 안 함', async () => {
  let { e, buys, p } = await held();
  const rt = (0.04 + 0.05) * 2;
  book(990, 991); let r = await e.deskTry('KRW-A', at(990)); assert.match(r.no, /보유 중 · 추가 매수 조건 아님: 손실 중/); assert.equal(buys.length, 1);
  book(1001, 1002); r = await e.deskTry('KRW-A', at(1001)); assert.match(r.no, /보유 중 · 추가 매수 조건 아님: 수익 .*< 왕복 비용/); assert.equal(buys.length, 1);
  assert.equal(p.qty, buys[0].krw / 1000, '보유 그대로'); assert.equal(p.dka, undefined);
  book(1010, 1011); r = await e.deskTry('KRW-A', at(1010)); assert.ok(r.pos && r.add, JSON.stringify(r)); assert.equal(buys.length, 2);
  assert.ok(1010 >= 1000 * (1 + rt / 100));
  assert.equal(buys[1].plan.posId, p.id, '그 보유에 (결과 모르면 잔고 확인이 합침)');
  // 순수 함수
  assert.match(A.daProfitNo({ entry: 100 }, 99.9, 0.18), /손실 중/); assert.match(A.daProfitNo({ entry: 100 }, 100.1, 0.18), /왕복 비용/); assert.equal(A.daProfitNo({ entry: 100 }, 100.18, 0.18), '');
  assert.equal(A.daProfitNo({ entry: 100 }, 0, 0.18), '값 모름');
});

test('평균·수량·금액 합침 · 크기 ≤ 처음 × 0.5 · ≤ 평소 × 0.5 · 손절 안 내림 · 목표 같은 % · 시계 그대로', async () => {
  let { e, buys, p, k0 } = await held();
  const q0 = p.qty, c0 = p.cost, o0 = p.openedAt, s0 = p.stop, tp0 = p.target / p.entry - 1;
  book(1010, 1011); const r = await e.deskTry('KRW-A', at(1010)); assert.ok(r.add, JSON.stringify(r));
  const k1 = buys[1].krw; assert.ok(k1 <= Math.floor(c0 * 0.5), `${k1} ≤ 처음 × 0.5`); assert.ok(k1 <= Math.floor(k0 * 0.5) + 1, '평소 크기 × 0.5');
  assert.ok(k1 >= 5000);
  const q1 = k1 / 1010; assert.ok(Math.abs(p.qty - (q0 + q1)) < 1e-9); assert.equal(p.cost, c0 + k1);
  const avg = (1000 * q0 + 1010 * q1) / (q0 + q1); assert.ok(Math.abs(p.entry - avg) < 1e-9); assert.equal(p.origCost, c0 + k1);
  assert.ok(p.stop >= s0, '안 내림'); assert.ok(Math.abs(p.stop - Math.max(s0, avg * (1 - 1.2 / 100))) < 1e-9);
  assert.ok(Math.abs(p.target - avg * (1 + tp0)) < 1e-6, '새 평균 같은 %'); assert.equal(p.openedAt, o0, '60분 시계 그대로');
  assert.deepEqual([p.dka.n, p.dka.a0, Math.round(p.dka.a1 * 1e6)], [1, 1000, Math.round(avg * 1e6)]);
  assert.equal(e.st.positions.length, 1, '보유 하나 (자리 안 늘어남)'); assert.equal(e.st.day.desk, 2, '하루 횟수 +1');
  assert.equal(A.daNote(p), `➕ 추가 1번 (평균 1,000→${(+avg.toPrecision(6)).toLocaleString('ko-KR')})`);
  // 올려 둔 손절선(본전 위)은 그대로 · 본전 보호 걸린 보유는 새 평균 본전선 아래로 안 둠
  const m2 = A.daMerge({ qty: 10, entry: 100, cost: 1000, stop: 100.5, stopHi: 100.5, target: 102, initStop: 98.8, beDone: true }, { qty: 5, avg: 104, cost: 520 }, { stopPct: 1.2, rt: 0.18, cfg: { feePct: 0.04, slippagePct: 0.05 } });
  const a2 = (1000 + 520) / 15; assert.ok(Math.abs(m2.entry - a2) < 1e-9); assert.ok(m2.stop >= 100.5 && m2.stop >= a2 * 1.0018 - 1e-9, String(m2.stop));
  const m3 = A.daMerge({ qty: 10, entry: 100, cost: 1000, stop: 101.9, target: 103, initStop: 98.8 }, { qty: 1, avg: 102, cost: 102 }, { stopPct: 1.2, rt: 0.18 });
  assert.equal(m3.stop, 101.9, '높은 손절은 그대로 (안 내림)');
  // 본전선이 지금 값 위면 안 삼
  assert.match(A.daBeNo({ qty: 10, entry: 100, beDone: true }, 100.2, 5000, { feePct: 0.04, slippagePct: 0.05 }), /본전 보호선/);
  assert.equal(A.daBeNo({ qty: 10, entry: 100, beDone: true }, 101, 500, { feePct: 0.04, slippagePct: 0.05 }), '');
});

test('보유 하나에 1번 · 30분 간격 · 한 코인 한도 · 특별한 보유는 안 건드림', async () => {
  let { e, buys, p } = await held();
  book(1010, 1011); let r = await e.deskTry('KRW-A', at(1010)); assert.ok(r.add);
  book(1030, 1031); r = await e.deskTry('KRW-A', at(1030)); assert.match(r.no, /한 번 이미 더 삼/); assert.equal(buys.length, 2);
  // 30분 간격 (다른 코인이라도)
  const v = A.daLoad(); assert.equal(v.adds.length, 1); assert.match(A.daRestNo(v, Date.now()), /30분 간격/); assert.equal(A.daRestNo(v, Date.now() + 31 * 60e3), '');
  // 한 코인 한도: 지금 금액이 한도 가까이면 안 삼
  ({ e, buys, p } = await held()); e.cfg.maxPositionPct = (p.cost + 4000) / Math.min(e.equity(), e.cfg.capitalKRW * 2) * 100;
  book(1010, 1011); r = await e.deskTry('KRW-A', at(1010)); assert.match(r.no, /한 코인 한도/); assert.equal(buys.length, 1);
  assert.equal(A.daSize({ normal: 100000, p: { cost: 60000 }, capKrw: 100000 }), 30000); assert.equal(A.daSize({ normal: 40000, p: { cost: 60000 }, capKrw: 100000 }), 20000);
  assert.equal(A.daSize({ normal: 100000, p: { cost: 60000 }, capKrw: 70000 }), 10000); assert.equal(A.daSize({ normal: 100000, p: { cost: 60000 }, capKrw: 64000 }), 0);
  // 모양
  for (const [k, re] of [[{ ride: 1 }, /더 들고/], [{ grid: {} }, /그리드/], [{ split: {} }, /나눠 사기/], [{ met: { target: 1 } }, /목표 뒤/], [{ mode: 'hand' }, /직접 주문/], [{ partialDone: true }, /일부 판/], [{ lad: { st: 'wait' } }, /🪜/], [{ via: 'hunt' }, /hunt 보유/], [{ via: 'grid' }, /grid 보유/], [{ dka: { n: 1 } }, /한 번 이미/]])
    assert.match(A.daShapeNo({ market: 'KRW-A', via: 'desk', mode: 'live', ...k }, []), re, JSON.stringify(k));
  assert.equal(A.daShapeNo({ market: 'KRW-A', via: 'desk' }, []), ''); assert.equal(A.daShapeNo({ market: 'KRW-A', via: 'meet' }, []), '', '회의 보유는 됨 (회의 ➕ 와 같은 길)');
  assert.match(A.daShapeNo({ market: 'KRW-A', via: 'desk' }, [{ market: 'KRW-A' }, { market: 'KRW-A' }]), /두 몫/);
  // 그 밖의 관문은 그대로 (브레이커·하루 손실 등 block) · 보유는 빼고 봄 · 하루 횟수는 +1 로 봄
  let seen = null; ({ e, buys, p } = await held({ block: (ph, m, skip, same) => { seen = { skip, same }; return skip ? '오늘 손실 한도 -3% 도달' : ''; } }));
  book(1010, 1011); r = await e.deskTry('KRW-A', at(1010)); assert.match(r.no, /손실 한도/); assert.equal(buys.length, 1); assert.equal(seen.skip, p); assert.equal(seen.same, false);
});

test('⚙ 끔이면 예전 (이미 보유) · 못 산 이유는 정직하게 · 결과 한 줄', async () => {
  let { e, buys } = await held({ cfg: { deskAdd: 'off' } });
  book(1010, 1011); let r = await e.deskTry('KRW-A', at(1010)); assert.equal(r.no, '이미 보유'); assert.equal(buys.length, 1);
  // 결과 한 줄 (deskres 고리)
  let said; ({ e, buys, said } = await held()); R.drInstall(e);
  book(1010, 1011); r = await e.deskTry('KRW-A', at(1010)); assert.ok(r.add);
  assert.ok(said.some(s => /✅ 에이 추가 체결 [\d,]+원 \(평균 1,000→1,00\d\.?\d*\)/.test(s)), said.join('\n'));
  book(1030, 1031); r = await e.deskTry('KRW-A', at(1030));
  assert.ok(said.some(s => /✗ 에이 못 삼: 보유 중 · 추가 매수 조건 아님: 한 번 이미 더 삼/.test(s)), said.join('\n'));
});

test('판 뒤 일지·손익: 합친 금액 기준 · 추가 몫 결과로 최근 10번 합 · 합 < 0 이면 3일 쉼', async () => {
  let { e, buys, p } = await held();
  book(1010, 1011); await e.deskTry('KRW-A', at(1010)); const cost = p.cost, qty = p.qty;
  e.broker.sell = async (st, pos, px) => ({ qty: pos.qty, avg: px, proceeds: pos.qty * px * (1 - 0.0004), fee: 0 });
  await e.close(p, 'target', 1030);
  assert.equal(e.st.positions.length, 0);
  const t = J.trades().findLast(x => x.pid === p.id); assert.ok(t, '일지');
  assert.equal(t.pnl, Math.round(qty * 1030 * (1 - 0.0004) - cost), '합친 금액·수량으로 손익'); assert.ok(Math.abs(t.pct - (qty * 1030 * 0.9996 - cost) / cost * 100) < 0.01);
  const v = A.daLoad(); A.daResolve(v, J.trades(), 0.18); assert.ok(Math.abs(v.adds[0].pct - ((1030 / 1010 - 1) * 100 - 0.18)) < 0.01, JSON.stringify(v.adds));
  // 10번 합 < 0 → 3일 쉼 (유진 한 줄)
  const now = Date.now(), w = { adds: Array.from({ length: 10 }, (_, i) => ({ id: `x${i}`, m: 'KRW-B', at: now - 86400e3 + i, px: 100, k: 10000, md: 'live', pct: i < 4 ? 0.5 : -0.5 })), from: 0 };
  const tk = A.daTick(w, { mode: 'live' }, [], now); assert.ok(w.off && tk.say.includes('3일')); assert.equal(w.off.until, now + 3 * 86400e3);
  assert.match(A.daRestNo(w, now + 3600e3), /쉼/);
  const t2 = A.daTick(w, { mode: 'live' }, [], w.off.until + 1); assert.match(t2.say, /쉼 끝/); assert.equal(w.off, undefined); assert.equal(A.daRecent(w, 'live').n, 0, '그 뒤 것부터 다시 셈');
  const w9 = { adds: w.adds.slice(0, 9), from: 0 }; A.daTick(w9, { mode: 'live' }, [], now); assert.equal(w9.off, undefined, '9번이면 아직');
  // 엔진: 쉼이면 정직한 이유
  ({ e, buys } = await held()); A.daSave({ ...w, off: { at: now, until: now + 86400e3, sum: -1 } });
  book(1010, 1011); const r = await e.deskTry('KRW-A', at(1010)); assert.match(r.no, /추가 매수 조건 아님: 최근 10번 합 -1% → .* 까지 쉼/); assert.equal(buys.length, 1);
  // 현황판 한 줄
  assert.match(A.daLine(A.daSum(now, { adds: [{ at: now, pct: 0.3, md: 'live' }], from: 0 }, 'live')), /^➕ 유진 추가 매수: 오늘 1 · 최근 10번 합 \+0\.3% \(1번\)$/);
});

test('설정 네 곳 · 백업 · 서버 보유 카드 · 현황판', () => {
  assert.equal(S.DEFAULT_SETTINGS.deskAdd, 'on'); assert.equal(A.deskAddOf({}), 'on'); assert.equal(A.deskAddOf({ deskAdd: 'off' }), 'off');
  const [, label, hint] = U.FIELDS.deskAdd; assert.ok(label.length <= 24 && hint.length <= 40, `${label.length} ${hint.length}`);
  assert.match(read('app/index.html'), /<select name="deskAdd"><option value="on">/);
  const main = read('app/js/main.js');
  assert.match(main, /f\.elements\.deskAdd\.value = c\.deskAdd === 'off' \? 'off' : 'on'/); assert.match(main, /c\.deskAdd = f\.elements\.deskAdd\.value === 'off' \? 'off' : 'on'/);
  assert.match(main, /daNote\(p\)/); assert.match(main, /drBoard\(\) \+ (spBoard\(\) \+ )?(dlkBoard\(\) \+ )?daBoard\(\)/); // 합친 뒤: 🎯 v228.62 spBoard 사이
  assert.ok(B.LEVER_KEYS.includes('deskAdd'));
  const o = SH.posOf({ market: 'KRW-A', qty: 1, entry: 1005, stop: 990, target: 1030, via: 'desk', dka: { n: 1, a0: 1000, a1: 1005 } });
  assert.deepEqual(o.da, [1, 1000, 1005]);
  assert.match(read('app/js/viewer.js'), /dka: \{ n: Math\.round\(\+p\.da\[0\]\), a0: \+p\.da\[1\], a1: \+p\.da\[2\] \}/);
  assert.equal(SH.posOf({ market: 'KRW-A', qty: 1, entry: 1 }).da, undefined);
  assert.deepEqual(A.daIn({ n: 2, sum: -0.4, rn: 10, off: '12-29' }), { n: 2, sum: -0.4, rn: 10, off: '12-29' });
});

// 🔧 v228.62 검사 고침
test('검사 1: 값 움직임 한도 안에서 산 값이 신호보다 낮아도 평균 아래로 안 삼 (물타기 없음)', async () => {
  // 신호 1002 (왕복 비용 0.18% 바로 위) → 수익 여유 < 0.05% → 안 삼
  let { e, buys, p } = await held();
  book(1002, 1003); let r = await e.deskTry('KRW-A', at(1002)); assert.match(r.no, /추가 매수 조건 아님: 수익 여유 < 값 움직임 한도/); assert.equal(buys.length, 1);
  // 신호 1004: 여유 ≈ 0.22% → maxMove·단계 down 을 그 안으로 · 한도 끝까지 낮게 사져도 새 평균 ≥ 예전 평균 × (1 + 왕복 비용)
  ({ e, buys, p } = await held());
  e.broker.buy = async (st, m, krw, px, plan) => { buys.push({ m, krw, px, plan }); const a = px * (1 - plan.maxMove / 100); return { qty: krw / a, avg: a, cost: krw, fee: 0 }; };
  const rt = 0.18, room = A.daRoom({ entry: 1000 }, 1004, rt);
  book(1004, 1005); r = await e.deskTry('KRW-A', { ...at(1004), mkt: false }); assert.ok(r.add, JSON.stringify(r));
  const pl = buys[1].plan; assert.ok(pl.maxMove <= room + 1e-3 && pl.maxMove < 0.3, String(pl.maxMove));
  assert.ok(pl.maker?.step, '단계별 매수 계획'); assert.ok(pl.maker.step.down <= room + 1e-9 && pl.maker.step.down === pl.maxMove, String(pl.maker.step.down));
  assert.ok(buys[1].px * (1 - pl.maxMove / 100) >= 1000 * (1 + rt / 100) - 1e-6, '가장 낮게 사져도 평균 × (1 + 왕복 비용) 이상');
  assert.ok(p.entry >= 1000, `새 평균 ${p.entry} ≥ 예전 1000`);
  // 순수
  assert.ok(A.daRoom({ entry: 1000 }, 1002, rt) < A.DA_ROOM_MIN); assert.equal(A.daRoom({ entry: 0 }, 1002, rt), 0);
});

test('검사 2: 결과를 모르는 추가 매수도 1번·30분 한도에 셈 · 안 사짐(nofill)만 되돌림', async () => {
  let { e, buys, p } = await held();
  const buy0 = e.broker.buy;
  e.broker.buy = async () => { throw new Error('주문 결과를 아직 몰라요 (timeout). 1분 뒤 잔고를 다시 확인해 맞추겠습니다'); };
  book(1010, 1011); let r = await e.deskTry('KRW-A', at(1010)); assert.ok(r.no, JSON.stringify(r));
  assert.equal(p.dka?.n, 1, '주문 전 표시 그대로'); assert.equal(p.dka.pend, 1); assert.equal(p.adding, undefined);
  let v = A.daLoad(); assert.equal(v.adds.length, 1); assert.equal(v.adds[0].pend, 1); assert.match(A.daRestNo(v, Date.now()), /30분 간격/);
  // 💾 잔고 확인이 합침 (settleIntents 모양: 수량·금액만) → 다음 신호는 안 삼
  p.qty += 37; p.cost += 37 * 1010; e.broker.buy = buy0;
  v.adds[0].at -= 31 * 60e3; A.daSave(v); // 30분 지나도
  book(1030, 1031); r = await e.deskTry('KRW-A', at(1030)); assert.match(r.no, /한 번 이미 더 삼/); assert.equal(buys.length, 1, '두 번째 추가 없음');
  // 안 사진 게 확실(nofill)하면 되돌림 → 다음 신호에 삼 · 체결 뒤 기록은 하나 · n = 1
  ({ e, buys, p } = await held()); const b1 = e.broker.buy;
  e.broker.buy = async () => { throw Object.assign(new Error('🎯 단계별 매수에 안 사져서 사지 않았어요 (호가 모름)'), { nofill: true, makerMiss: true }); };
  book(1010, 1011); r = await e.deskTry('KRW-A', at(1010)); assert.ok(r.no); assert.equal(p.dka, undefined, '되돌림'); assert.equal(A.daLoad().adds.length, 0);
  e.broker.buy = b1; r = await e.deskTry('KRW-A', at(1010)); assert.ok(r.add, JSON.stringify(r)); assert.equal(p.dka.n, 1); assert.equal(p.dka.pend, undefined);
  v = A.daLoad(); assert.equal(v.adds.length, 1); assert.equal(v.adds[0].pend, undefined); assert.equal(v.adds[0].px, 1010);
  // 순수: daMerge 는 미리 표시한 것을 다시 안 셈
  assert.equal(A.daMerge({ qty: 1, entry: 100, cost: 100, stop: 99, target: 102, dka: { n: 1, pend: 1 } }, { qty: 1, avg: 101, cost: 101 }, { stopPct: 1.2 }).dka.n, 1);
  assert.equal(A.daMerge({ qty: 1, entry: 100, cost: 100, stop: 99, target: 102 }, { qty: 1, avg: 101, cost: 101 }, { stopPct: 1.2 }).dka.n, 1);
});

test('검사 3: 성적 쉼 맛보기(🧪) 중엔 추가 매수 안 함 (맛보기 하루 횟수를 안 거침)', () => {
  const s = read('app/js/codebuy.js');
  assert.match(s, /if \(lp\) \{[^\n]*성적 쉼 중/);
  const i = s.indexOf('성적 쉼 중'), j = s.indexOf('this.broker.buy(this.st, o.m, sz.krw, px, { posId: add.id'); assert.ok(i > 0 && j > i, '주문 전에 막음');
});
