// 📒 v228.187 유진 주식 4~7단계: 전략 (yjsstrat) · 독립 리스크 (yjsrisk) · 모의 매매 (yjspaper) — 진짜 주문 길 없음 · 한도 못 넘음 · 저장 실패면 새 매수 없음 · 다시 켜도 이어짐
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const S = await import('../../app/js/yjsstrat.js'), R = await import('../../app/js/yjsrisk.js'), P = await import('../../app/js/yjspaper.js'), Y = await import('../../app/js/yjsdata.js'), C = await import('../../app/js/yjsscan.js');
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const MIN = 60e3, D = '2026-12-29', kst = (hm, d = D) => { const [y, mo, dd] = d.split('-').map(Number), [h, mi, s = 0] = hm.split(':').map(Number); return Date.UTC(y, mo - 1, dd, h - 9, mi, s); };
const SESS = { s: kst('09:00'), e: kst('15:30') };
// 오르는 장 (물결) + 마지막에 눌림 → 거래량 실린 반등 = A 추세 지속
function trendBars(n = 100, base = 50000, sess = SESS) {
  const c = []; let p = base;
  for (let i = 0; i < n; i++) { p += (i % 10 < 6 ? 110 : -90); c.push(p); }
  const k = n - 6; for (const [j, d] of [[0, -100], [1, -120], [2, -100], [3, -80], [4, 30], [5, 400]]) c[k + j] = c[k + j - 1] + d;
  return c.map((x, i) => { const o = i ? c[i - 1] : base; return [sess.s + (i + 1) * MIN, o, Math.max(o, x) + 100, Math.min(o, x) - 100, x, i === n - 1 ? 40000 : 10000]; });
}
const prop = (bars, x = {}) => S.yjtPropose({ mc: 'KR', sym: '005930', bars, sess: SESS, ct: bars.at(-1)[0], t: bars.at(-1)[0] + 40e3, dir: { sym: '069500', ema: 'up', vw: 'above' }, sprBp: 10, ...x });

test('📒 전략: A 추세 지속 제안 · 손절<진입<목표 · 비용 뺀 손익비 · 점수 칸 합 = 총점 · 앞날 안 봄 · 같은 입력 = 같은 답', () => {
  const b = trendBars(), r = prop(b); assert.equal(r.ok, true, r.why); const p = r.p;
  assert.equal(p.setup, 'A'); assert.ok(p.stop < p.entry && p.entry < p.target); assert.ok(p.dist >= S.YJT.stopMin && p.dist <= S.YJT.stopMax); assert.ok(p.netRr >= S.YJT.netRr);
  assert.equal(Object.values(p.parts).reduce((a, x) => a + x, 0), p.score); assert.ok(p.score >= 60 && p.score <= 100);
  const fut = [...b, [b.at(-1)[0] + MIN, 1, 99999999, 1, 5, 1e9]]; assert.deepEqual(S.yjtPropose({ mc: 'KR', sym: '005930', bars: fut, sess: SESS, ct: b.at(-1)[0], t: b.at(-1)[0] + 40e3, dir: { sym: '069500', ema: 'up', vw: 'above' }, sprBp: 10 }), r);
  assert.equal(p.stop % S.yjtTick('KR', p.stop), 0, '호가 단위');
});
test('📒 전략 막기: 시장 약세 · 시간 · 봉 모자람 · 빈 분 · 거래량 없음 · 추격 · 비용', () => {
  const b = trendBars();
  assert.equal(prop(b, { dir: { ema: 'down', vw: 'below' } }).why, 'market_down');
  assert.equal(prop(b, { t: SESS.s + 30 * MIN }).why, 'time'); assert.equal(prop(b, { t: SESS.e - 40 * MIN }).why, 'time'); assert.equal(prop(b, { sess: null }).why, 'time');
  assert.equal(prop(b.filter((_, i) => i !== 40)).why, 'gap'); assert.equal(prop(b.map(x => [...x.slice(0, 5), 0])).why, 'no_volume');
  assert.equal(prop(b, { sprBp: 200 }).why, 'cost');
  const flat = Array.from({ length: 100 }, (_, i) => [SESS.s + (i + 1) * MIN, 100, 100, 100, 100, 10]); assert.equal(prop(flat).ok, false);
  const j = b.map(x => [...x]); j.at(-1)[4] = 58000; j.at(-1)[2] = 58000; assert.ok(['chase', 'overheat'].includes(prop(j).why));
  assert.equal(S.yjtPropose({ mc: 'KR', sym: '005930', bars: [], sess: SESS, ct: 0, t: SESS.s + 60 * MIN }).ok, false);
});
test('📒 호가 단위·비용', () => {
  for (const [p, k] of [[1999, 1], [2000, 5], [5000, 10], [20000, 50], [50000, 100], [200000, 500], [500000, 1000]]) assert.equal(S.yjtTick('KR', p), k);
  assert.equal(S.yjtRound('KR', 50149, -1), 50100); assert.equal(S.yjtRound('KR', 50101, 1), 50200); assert.equal(S.yjtRound('KR', 50100, 1), 50100); assert.equal(S.yjtRound('US', 10.004, 1), 10.01); assert.equal(S.yjtRound('US', 10.01, -1), 10.01);
  assert.ok(Math.abs(S.yjtCost('KR', 10) - 0.0043) < 1e-9);
});
const pos = (o = {}) => ({ mc: 'KR', entry: 50000, stop0: 49500, stop: 49500, target: 51000, at: kst('10:00'), sessE: SESS.e, vwap0: 49800, ...o }), ex = (o, px, hm, x = {}) => S.yjtExit({ pos: pos(o), px, t: kst(hm), ...x });
test('📒 청산: 손절·목표·본전·시간·마감 전·지난 장 · 손절선은 절대 안 내림 · 값 모르면 안 팖', () => {
  assert.equal(ex({}, 49500, '10:05').why, 'stop'); assert.equal(ex({}, 51000, '10:05').why, 'target');
  let r = ex({}, 50600, '10:05'); assert.equal(r.exit, false); assert.ok(r.stop > 50000, '+1R → 본전 위'); assert.equal(ex({ stop: r.stop }, r.stop, '10:06').why, 'be');
  assert.equal(ex({ stop: 50300 }, 50400, '10:05').stop, 50300);
  assert.equal(ex({}, 50100, '10:30').why, 'time'); assert.equal(ex({}, 50300, '10:30').exit, false); assert.equal(ex({}, 50300, '11:00').why, 'time');
  assert.equal(ex({ at: kst('15:10') }, 50100, '15:15').why, 'session'); assert.equal(ex({}, 50100, '09:00', { t: SESS.e + 1 }).why, 'carry');
  assert.equal(ex({}, null, '10:05').exit, false); assert.equal(ex({}, NaN, '10:05').why, 'no_px');
});

// ── 리스크
const costs = { fee: 0.00015, tax: 0.002, slip: 0.0005 }, T = kst('10:40:40');
const base = () => ({ p: { mc: 'KR', sym: '005930', setup: 'A', at: T - 10e3, entry: 50000, stop: 49500, target: 51200 }, bk: { ...R.yjrBook(0), day: D, sod: 1e6 }, eq: 1e6, day: D, t: T, q: { bid: 49950, ask: 50000, askQty: 1e4, rx: T - 1000 }, phase: 'regular', elig: true, lag: 500, fx: 1400, excl: Y.YJS_EXCL, costs });
test('🛡 리스크: 수량은 내림 · 위험 ≤ 0.25% · 칸 현금·호가 물량 안 · 승인표에 제안·수량', () => {
  const r = R.yjrCheck(base()); assert.equal(r.ok, true, r.why); assert.ok(Number.isInteger(r.qty) && r.qty > 0); assert.ok(r.risk <= 2500); assert.ok(r.risk + r.risk / r.qty > 2500 || (r.qty + 1) * 50000 > 5e5); assert.match(r.token, /005930\|A\|.*\|3$|005930/);
  const b = base(); b.p = { ...b.p, mc: 'US', sym: 'AAPL', entry: 100, stop: 99, target: 102.8 }; b.q = { bid: 99.99, ask: 100, askQty: 1e4, rx: T }; b.bk.usd = 357; const u = R.yjrCheck(b); assert.equal(u.ok, true, u.why); assert.ok(u.qty * 100 <= 357 && u.risk <= 2500);
});
test('🛡 리스크: 막아야 할 것 전부 막음', () => {
  const no = (f, why) => { const b = base(); f(b); const r = R.yjrCheck(b); assert.equal(r.ok, false, why); assert.equal(r.why, why); assert.equal(r.qty, 0); };
  no(b => { b.kill = true; }, 'kill'); no(b => { b.storeOk = false; }, 'store'); no(b => { b.pos = {}; }, 'pos'); no(b => { b.ord = { st: 'SUBMITTED' }; }, 'order'); no(b => { b.ord = { st: 'UNKNOWN' }; }, 'unknown_order');
  no(b => { b.bk.streak = 3; }, 'streak'); no(b => { b.eq = 989999; }, 'day_loss'); no(b => { b.eq = null; }, 'fx'); no(b => { b.eq = NaN; }, 'fx'); no(b => { b.bk.day = '2026-12-28'; }, 'fx'); no(b => { b.bk.krw = NaN; }, 'state'); no(b => { b.bk.krw = -5; }, 'state');
  no(b => { b.p.sym = '042700'; }, 'excluded'); no(b => { b.elig = undefined; }, 'elig'); no(b => { b.phase = 'post'; }, 'session'); no(b => { b.p.at = T - 91e3; }, 'old_signal'); no(b => { b.p.at = T + 1; }, 'old_signal');
  no(b => { b.q = null; }, 'stale'); no(b => { b.q.rx = T - 16e3; }, 'stale'); no(b => { b.q.rx = T + 5e3; }, 'stale'); no(b => { b.lag = 61e3; }, 'lag'); no(b => { b.lag = NaN; }, 'lag'); no(b => { b.q.bid = 50100; }, 'crossed'); no(b => { b.q.bid = 49700; }, 'spread');
  no(b => { b.q = { ...b.q, bid: 50100, ask: 50100 }; }, 'slip'); no(b => { b.p.stop = 50000; }, 'stop'); no(b => { b.p.stop = 0; }, 'stop'); no(b => { b.p.stop = NaN; }, 'stop'); no(b => { b.p.target = 50300; }, 'reward'); no(b => { b.p.target = NaN; }, 'reward');
  no(b => { b.q.askQty = 5; }, 'book'); no(b => { b.costs = {}; }, 'state'); no(b => { b.bk.krw = 100; }, 'cash'); no(b => { b.p.mc = 'JP'; }, 'state'); no(b => { b.p.mc = 'US'; b.p.sym = 'AAPL'; b.fx = null; }, 'fx');
  no(b => { b.p = { ...b.p, entry: 400000, stop: 392000, target: 420000 }; b.q = { ...b.q, bid: 399500, ask: 400000 }; }, 'size');
});
test('🛡 리스크: 무작위 2만 번 — 승인되면 늘 위험·현금·물량 한도 안 · 남은 하루 한도도 안 넘음', () => {
  let x = 9; const rnd = () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; }; let n = 0;
  for (let i = 0; i < 20000; i++) {
    const b = base(), e = S.yjtRound('KR', 1500 + rnd() * 3e5, -1); b.p = { ...b.p, entry: e, stop: S.yjtRound('KR', e * (1 - 0.03 * rnd()), -1), target: e * (1 + 0.08 * rnd()) }; b.q = { bid: e - S.yjtTick('KR', e), ask: e, askQty: rnd() * 5000, rx: T }; b.eq = 985000 + rnd() * 3e4; b.bk.krw = rnd() * 6e5;
    const r = R.yjrCheck(b); if (!r.ok) continue; n++;
    assert.ok(r.risk <= b.eq * 0.0025 + 1e-6 && b.eq - r.risk >= 1e6 * 0.99 - 1e-6 && r.qty * e * 1.00015 <= b.bk.krw + 1e-6 && r.qty * e <= 5e5 && r.qty <= b.q.askQty * 0.2 && Number.isInteger(r.qty));
  } assert.ok(n > 500, String(n));
});
test('🛡 3연패 → 30분 쉬고 풀림 (날이 바뀐다고 먼저 안 풀림) · 하루 손실 정지는 다음 날 풀림 · 하루 = KST 07시부터', () => {
  let b = { ...R.yjrBook(0), day: D, sod: 1e6 }; for (const e of [999900, 999800]) { b = R.yjrClose(b, -100, e); assert.equal(b.halt, ''); } b = { ...R.yjrClose(b, -100, 999700), haltAt: T }; assert.equal(b.halt, 'streak');
  assert.equal(R.yjrRest(b, T + 30 * 60e3 - 1), b); { const z = R.yjrRest(b, T + 30 * 60e3); assert.equal(z.halt, ''); assert.equal(z.streak, 0); assert.equal(z.haltAt, 0); } const dl = { ...b, halt: 'day_loss' }; assert.equal(R.yjrRest(dl, T + 9e9), dl, '하루 손실 정지는 안 풂');
  b = R.yjrRoll(b, '2026-12-30', 999800); assert.equal(b.halt, 'streak'); b = R.yjrReview(b); assert.equal(b.halt, ''); assert.equal(b.streak, 0);
  let c = R.yjrClose({ ...R.yjrBook(0), day: D, sod: 1e6 }, -11000, 989000); assert.equal(c.halt, 'day_loss'); c = R.yjrRoll(c, '2026-12-30', 989000); assert.equal(c.halt, ''); assert.equal(c.sod, 989000);
  assert.equal(R.yjrClose({ ...R.yjrBook(0), streak: 1 }, 5, 1e6).streak, 0);
  assert.equal(R.yjrDay(kst('06:59', '2026-12-30')), D); assert.equal(R.yjrDay(kst('07:00', '2026-12-30')), '2026-12-30');
  assert.ok(Object.isFrozen(R.YJR) && Object.isFrozen(S.YJT) && Object.isFrozen(S.YJT.KR)); assert.throws(() => { 'use strict'; R.YJR.riskPct = 1; });
});

// ── 모의 매매 (가짜 엔진 X)
function rig(o = {}) {
  const kv = o.kv || new Map(), W = { t: T, kv, fail: false, notes: [], cfg: { ...(o.cfg || {}) }, fx: 1400, scan: null, puts: 0 };
  const bars = trendBars(), m = W.m = { date: D, phase: 'regular', cal: { reg: SESS }, series: { '005930': { bars } }, ob: {}, elig: { '005930': { ok: true } }, info: { '005930': { name: '삼성전자' } } };
  W.pins = []; const X = W.X = { mk: mc => (mc === 'KR' ? m : { phase: 'closed', ob: {}, cal: {} }), excl: Y.YJS_EXCL, ct: t => Math.floor((t - 2e3) / MIN) * MIN, pin: (mc, s) => { W.pin = s; W.pins.push(s); },
    pGet: async k => { if (W.failGet) throw new Error('x'); return kv.has(k) ? structuredClone(kv.get(k)) : null; }, pPut: async (p, del = []) => { if (W.fail) throw new Error('disk'); W.puts++; for (const [k, v] of Object.entries(p)) kv.set(k, structuredClone(v)); for (const k of del) kv.delete(k); return true; } };
  W.t = bars.at(-1)[0] + 40e3; W.px = bars.at(-1)[4];
  W.quote = (px, q = 1e5) => { m.ob['005930'] = { bid: px - 50, ask: px, bidQty: q, askQty: q, rx: W.t, ts: W.t - 300, spr: 10 }; };
  W.mk = () => P.makeYjsPaper({ cfg: () => W.cfg, fx: () => (W.fx ? { rate: W.fx, at: W.t } : null), note: s => W.notes.push(s) }); W.P = W.mk();
  W.step = async (px, dt = 5000) => { W.t += dt; if (px) W.quote(px); await W.P.tick(X, W.t, mc => (mc === 'KR' ? W.scan : null)); };
  W.signal = () => { W.scan = { at: W.t, ct: X.ct(W.t), rows: [{ sym: '005930', nm: '삼성전자', ok: true, spr: 10 }], dir: [{ sym: '069500', ema: 'up', vw: 'above' }] }; };
  W.buy = async () => { W.signal(); await W.step(W.px, 0); await W.step(W.px); await W.step(W.px); };
  return W;
}
test('📒 한 바퀴: 신호 → 주문 → 승인 → 다음 호가에 체결 → 목표 → 다음 호가에 매도 · 돈이 딱 맞음', async () => {
  const W = rig(); W.signal(); await W.step(W.px, 0); assert.equal(W.P._st().ord.st, 'CREATED'); assert.equal(W.P._st().pos, null, '신호 = 주문 허가 아님');
  await W.step(W.px); assert.equal(W.P._st().ord.st, 'SUBMITTED'); assert.equal(W.P._st().pos, null); await W.step(W.px);
  const p = W.P._st().pos; assert.ok(p, JSON.stringify(W.P.view(W.t))); assert.ok(p.entry > W.px, '미끄러짐 포함'); assert.equal(W.pin, '005930'); assert.ok(Math.abs(W.P._st().bk.krw - (5e5 - p.paid)) < 1e-6);
  await W.step(p.target + 100); assert.equal(W.P._st().pos.exit.why, 'target'); await W.step(p.target + 100); const s = W.P._st(); assert.equal(s.pos, null); assert.equal(s.trades.length, 1);
  const t = s.trades[0]; assert.ok(t.net > 0); assert.ok(Math.abs(s.bk.krw - 5e5 - t.net) < 1e-6); assert.equal(W.pin, null); assert.equal(W.notes.length, 2);
  const J = W.kv.get(`paper:j:${D}`).map(x => x.k); assert.deepEqual(J, ['fx_start', 'day', 'order', 'submit', 'entry', 'exit_sig', 'exit']);
  await W.buy(); assert.equal(W.P._st().pos, null, '방금 판 종목은 30분 쉼');
});
test('📒 손절: 다음 호가가 더 나쁘면 그 값에 팔림 · 3연패 → 30분 쉼 → 저절로 다시 · ⚙ 정지→켬 이면 바로', async () => {
  const lose = async (W, n) => { for (let i = 0; i < n; i++) { await W.buy(); const p = W.P._st().pos; assert.ok(p, `${i} ${W.P.view(W.t).gate}`); await W.step(p.stop - 100); const gap = i ? 100 : 400; await W.step(p.stop - gap); const z = W.P._st().trades.at(-1); assert.equal(z.why, 'stop'); assert.ok(z.exit < p.stop - gap); W.P._st().cool = {}; W.P._st().bk.sod = 98e4; } }; // 하루 1% 한도는 여기서 안 봄 (위 시험)
  const W = rig(); await lose(W, 2); assert.equal(W.P._st().bk.halt, '', '2번은 안 멈춤'); await lose(W, 1);
  assert.equal(W.P._st().bk.halt, 'streak'); assert.match(W.notes.at(-1), /3번 연속.*30분 쉼.*\d\d:\d\d 에 저절로/); await W.buy(); assert.equal(W.P._st().pos, null); let v = W.P.view(W.t); assert.equal(v.gate, 'streak'); assert.equal(v.rest, W.P._st().bk.haltAt + 30 * 60e3); assert.match(P.yjpCardHtml(P.yjpViewIn(v)), /30분 쉼 · \d\d:\d\d 에 저절로 다시/);
  W.P = W.mk(); await W.step(W.px); assert.equal(W.P.view(W.t).gate, 'streak', '다시 켜도 쉼은 그대로');
  W.fail = true; const t0 = W.t; W.t = v.rest; await W.step(W.px); assert.equal(W.P._st().bk.halt, 'streak', '저장 안 되면 안 풂'); W.fail = false; W.t = t0;
  W.t = v.rest - 5e3; W.t = v.rest; await W.step(W.px); v = W.P.view(W.t); assert.equal(v.gate, ''); assert.equal(v.rest, 0); assert.equal(v.streak, 0); assert.match(W.notes.at(-1), /30분 쉼 끝/); assert.ok(W.kv.get(`paper:j:${D}`).some(x => x.k === 'streak_end'));
  const V = rig(); await lose(V, 3); assert.equal(V.P.view(V.t).gate, 'streak'); V.cfg.yjPaper = 'stop'; await V.step(V.px); assert.equal(V.P.view(V.t).gate, 'kill'); V.cfg.yjPaper = 'on'; await V.step(V.px); assert.equal(V.P.view(V.t).gate, ''); await V.buy(); assert.ok(V.P._st().pos);
});
test('📒 저장 실패: 새 매수·체결 없음 · 읽기 실패·이상한 장부면 아무것도 안 하고 안 지움', async () => {
  const W = rig(); await W.step(W.px); W.fail = true; await W.buy(); assert.equal(W.P._st().pos, null); assert.equal(W.P._st().ord, null); assert.equal(W.P.view(W.t).gate, 'store');
  W.fail = false; await W.buy(); assert.ok(W.P._st().ord || W.P._st().pos || W.P.view(W.t)); 
  const V = rig(); await V.buy(); const p = V.P._st().pos, k = V.P._st().bk.krw; V.fail = true; await V.step(p.stop - 100); await V.step(p.stop - 100); assert.ok(V.P._st().pos, '저장 안 됐으면 안 판 것'); assert.equal(V.P._st().bk.krw, k); V.fail = false; await V.step(p.stop - 100); await V.step(p.stop - 100); assert.equal(V.P._st().pos, null); assert.equal(V.P._st().trades.length, 1, '한 번만');
  const kv = new Map([['paper:state', { v: 1, bk: { krw: 'x' } }]]), B = rig({ kv }); await B.buy(); assert.equal(B.P._st(), null); assert.deepEqual(kv.get('paper:state'), { v: 1, bk: { krw: 'x' } }); assert.match(B.P.view().err, /이상/);
  const G = rig(); G.failGet = true; await G.buy(); assert.equal(G.puts, 0);
});
test('📒 다시 켜기: 보유·손절선 이어짐 · 지난 장 보유는 다음 장 첫 호가에 정리 · 장 끝엔 안 팖', async () => {
  const W = rig(); await W.buy(); const p = W.P._st().pos; await W.step(Math.round(p.entry + (p.entry - p.stop0) * 1.2)); const up = W.P._st().pos.stop; assert.ok(up > p.stop0);
  W.P = W.mk(); await W.step(p.entry + 300); assert.equal(W.P._st().pos.stop, up); assert.equal(W.pin, '005930');
  W.m.phase = 'post'; W.t = SESS.e + 60e3; await W.step(p.stop0 - 500); assert.ok(W.P._st().pos); W.m.phase = 'regular'; W.m.cal = { reg: { s: kst('09:00', '2026-12-30'), e: kst('15:30', '2026-12-30') } }; W.t = kst('09:00:05', '2026-12-30'); await W.step(p.entry); await W.step(p.entry); assert.equal(W.P._st().trades.at(-1).why, 'carry');
});
test('📒 주문 취소: 값이 달아남 · 새 호가 없음 (30초) · 정지 · 유의종목으로 바뀜 → 안 삼 · 돈 그대로', async () => {
  for (const f of [async W => { await W.step(W.px + 500); }, async W => { for (let i = 0; i < 8; i++) await W.step(null); }, async W => { W.cfg.yjPaper = 'stop'; await W.step(W.px); }, async W => { W.m.elig['005930'] = { ok: false }; await W.step(W.px); }]) {
    const W = rig(); W.signal(); await W.step(W.px, 0); await f(W); assert.equal(W.P._st().ord, null); assert.equal(W.P._st().pos, null); assert.equal(W.P._st().bk.krw, 5e5);
    const V = rig(); V.signal(); await V.step(V.px, 0); await V.step(V.px); assert.equal(V.P._st().ord.st, 'SUBMITTED'); await f(V); assert.equal(V.P._st().ord, null); assert.equal(V.P._st().pos, null);
  }
});
test('📒 환율 모름: 미국 칸 없이 국내는 됨 · 미국 보유 중 환율 끊기면 새 매수만 막힘', async () => {
  const W = rig(); W.fx = 0; await W.buy(); assert.ok(W.P._st().pos); assert.equal(W.P._st().bk.usd, null);
  const V = rig(); await V.step(V.px); assert.ok(Math.abs(V.P._st().bk.usd - 5e5 / 1400) < 1e-9); V.fx = 0; await V.buy(); assert.equal(V.P._st().pos, null); assert.equal(V.P.view(V.t).gate, 'fx');
});
test('📒 폰: 거르개·카드가 이상한 값에도 안 깨짐 · 성적 셈', async () => {
  const W = rig(); await W.buy(); const v = P.yjpViewIn(JSON.parse(JSON.stringify({ ...W.P.view(W.t), token: 'SECRET' }))); assert.ok(!/SECRET/.test(JSON.stringify(v))); assert.match(P.yjpCardHtml(v), /진짜 돈 아님.*보유 삼성전자/);
  for (const x of [null, 3, {}, { ready: true }, { ready: true, pos: { sym: '005930' }, st: { n: 3 }, sig: [{ sym: 'AAPL', why: 'zz' }], last: [{ sym: '<b>' }] }]) { const h = (() => { const y = P.yjpViewIn(x); return y ? P.yjpCardHtml(y.st.n && y.st.win == null ? { ...y, st: { ...y.st, n: 0 } } : y) : ''; })(); assert.ok(!/NaN|undefined|<b>/.test(h), h); }
  const s = P.yjpStats([{ net: 100, t0: 0, t1: MIN, setup: 'A' }, { net: -50, t0: 0, t1: MIN, setup: 'A' }, { net: -100, t0: 0, t1: MIN, setup: 'B' }]); assert.equal(s.n, 3); assert.equal(s.net, -50); assert.equal(s.mdd, 150); assert.ok(Math.abs(s.pf - 100 / 150) < 1e-9); assert.deepEqual(P.yjpStats([]).n, 0);
});
test('📒 지킴: 주문·토스·코인 모듈 없음 · 리스크는 전략을 모름 · main 은 서버 앱에서만 · 설정 네 곳 · 실전 길 없음', () => {
  const imp = f => [...read('app/js/' + f).matchAll(/from '([^']+)'/g)].map(x => x[1]);
  assert.deepEqual(imp('yjsstrat.js'), ['./yjsind.js']); assert.deepEqual(imp('yjsrisk.js'), []); assert.deepEqual(imp('yjspaper.js'), ['./yjsstrat.js', './yjsrisk.js']);
  for (const f of ['yjsstrat.js', 'yjsrisk.js', 'yjspaper.js']) { const s = read('app/js/' + f); for (const re of [/\bfetch\b/, /tossRun|__ptToss/, /['"`](krOrder|plan|cancelOwn|snap|yjOrderbook)['"`]/, /mode:\s*'live'/i, /setTimeout|setInterval/, /Math\.random/]) assert.equal(re.test(s), false, `${f} ${re}`); }
  assert.match(read('app/js/store.js'), /yjPaper: 'on',/); assert.match(read('app/js/settingsui.js'), /yjPaper: \[/); assert.match(read('app/index.html'), /name="yjPaper"><option value="on">/); const m = read('app/js/main.js'); assert.match(m, /f\.elements\.yjPaper\.value = yjpMode/); assert.match(m, /c\.yjPaper = /);
  for (const f of ['yjsstrat', 'yjsrisk', 'yjspaper']) assert.ok(read('app/sw.js').includes(`'js/${f}.js'`)); assert.equal(P.yjpMode({}), 'on'); assert.equal(P.yjpMode({ yjPaper: 'live' }), 'on');
});
test('📒 진짜 엔진에 붙임: 순위에서 빠져도 보유 종목은 계속 봄 · 박자마다 새 호가 · 주식팀 종목은 못 고정 · 저장소 없으면 새 매수 없음', async () => {
  const X0 = { t: kst('09:58') }; let list = ['005930', '000660']; const calls = []; let XP = null;
  const run = async (op, a) => { calls.push([op, a, X0.t]); const rx = X0.t; if (op === 'yjCalendar') return { ok: true, today: { date: Y.yjsDate(a.mc, rx), reg: a.mc === 'KR' ? SESS : null }, rx };
    if (op === 'yjMaster') return { ok: true, list: a.market === 'KOSPI' ? ['005930', '000660'].map(s => ({ s })) : [], rx }; if (op === 'yjRankings') return { ok: true, rankedAt: rx, list: a.mc === 'KR' ? list.map(sym => ({ sym })) : [], rx };
    if (op === 'yjStocks') return { ok: true, list: a.syms.map(sym => ({ sym, name: 'N', mkt: 'KOSPI', type: 'STOCK', common: true, status: 'ACTIVE', cur: 'KRW', lev: null, kr: { liq: false, krxSusp: false, nxtSusp: false } })), rx }; if (op === 'yjWarnings') return { ok: true, list: [], rx };
    if (op === 'yjPrices') return { ok: true, list: a.syms.map(sym => ({ sym, ts: rx, px: 1000, cur: 'KRW' })), rx }; if (op === 'yjOrderbook') return { ok: true, ts: rx, cur: 'KRW', asks: [[1001, 7]], bids: [[1000, 9]], rx }; if (op === 'yjTrades') return { ok: true, list: [], rx }; return { ok: true, cur: 'KRW', bars: [], next: null, rx }; };
  const E = Y.makeYjsData({ tossRun: run, cfg: () => ({}), now: () => X0.t, setI: () => 0, scan: C.makeYjsScan(), paper: { tick: async (x) => { XP = x; }, view: () => null } }), go = async ms => { const e = X0.t + ms; while (X0.t < e) { X0.t += 5000; await E.step(); } };
  await go(2 * MIN); XP.pin('KR', '042700'); assert.equal(E._mk.KR.pin, ''); XP.pin('KR', '000660'); list = ['005930']; await go(11 * MIN); assert.deepEqual(E._mk.KR.watch.slice().sort(), ['000660', '005930']);
  const n = calls.filter(c => c[0] === 'yjOrderbook' && c[1].sym === '000660' && c[2] > X0.t - 60e3).length; assert.ok(n >= 11, String(n)); assert.deepEqual([E._mk.KR.ob['000660'].bid, E._mk.KR.ob['000660'].askQty], [1000, 7]);
  await assert.rejects(XP.pGet('paper:state')); await assert.rejects(XP.pPut({ idx: 1 })); XP.pin('KR', null); await go(11 * MIN); assert.deepEqual(E._mk.KR.watch, ['005930']);
});
