// 👔 v228.x 회의 매수 늘리기 3가지: ① 다인 약한 관망 ×0.5 (WEAK/STRONG 나누기 · 꼬리표 · 크기 · 3일 쉼) · ② 작전 현실화 (30분 움직임 · 당김 · 손익 비율 · 꼬리표 · 그림자)
//  ③ 유진 신호 코인 회의 자리 (자리 수 그대로 · 약한 자리와 바꿈 · 출신 'y') · 카드 · 폰 보기 · 설정 네 곳 · 연결
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../../app/js/store.js';
import * as M from '../../app/js/meet3.js';
import { breakoutOf } from '../../app/js/agents.js';
import { waitsOf } from '../../app/js/srvhost.js';
import { waitIn } from '../../app/js/viewer.js';
import { STABLE } from '../../app/js/market.js';
import { SS_KO } from '../../app/js/seatsplit.js';
import { sgMeetRows } from '../../app/js/strong.js';
const U = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const PB = await import('../../app/js/proofboard.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const MIN = 60e3, DAY = 86400e3;
const cfg0 = (o = {}) => ({ ...S.DEFAULT_SETTINGS, mode: 'dry', ...o });
const reset = () => { S.save(M.M3.st, {}); S.save(M.M3.log, []); S.save('journal', []); S.save('waitLog', []); S.save('sgBook', { rows: [] }); M._m3Reset(); };
const dp0 = (o = {}) => ({ ok: true, d: { decision: 'HOLD', conf: null, warn: [], ...o.d }, plan: { stop_price: 990, target_price: 1020 }, ...o, ...(o.d ? { d: { decision: 'HOLD', conf: null, warn: [], ...o.d } } : {}) });

test('① 다인 관망 이유 나누기: WEAK (1분 매도 우세·거래량·확신 조금) vs STRONG (손절 멂·추세·호가·공지·목표<비용·보유·한도·꼭대기·모르는 칸)', () => {
  const W = (z, dp = dp0()) => M.dsClass({ verdict: 'HOLD', risk_codes: [], ...z }, dp);
  assert.deepEqual(W({ summary: '체결은 세지만 1분 매도 우세라 이번엔 관망' }), { weak: ['1분 매도 우세'], strong: [] });
  assert.deepEqual(W({ risk_codes: ['sell_pressure'] }).strong, []); assert.deepEqual(W({ risk_codes: ['sell_pressure'] }).weak, ['1분 매도 우세']);
  assert.deepEqual(W({ risk_codes: ['no_volume'], summary: '거래량이 조금 부족' }).weak, ['거래량 조금 부족']);
  assert.deepEqual(W({ summary: '확신이 조금 모자람' }).weak, ['확신 조금 모자람']);
  assert.deepEqual(W({ summary: '기대 수익이 조금 모자라' }).weak, ['기대 조금 모자람']);
  assert.deepEqual(W({}, dp0({ mx: 'mid' })).weak, ['확신 조금 모자람 (위험 칸 없음)'], '섞은 계획 · 위험 칸 없음');
  assert.deepEqual(W({}).weak, ['위험 근거 없음']);
  for (const [z, ko] of [[{ summary: '손절이 너무 멀어 손실 한도 넘음' }, '손절이 멂·손실 한도'], [{ risk_codes: ['downtrend'] }, '하락 추세'], [{ summary: '지지선 아래로 이탈' }, '지지선 아래'],
    [{ summary: '스프레드가 넓음' }, '호가 넓음'], [{ risk_codes: ['notice'] }, '공지·유의'], [{ summary: '목표가 비용보다 작음' }, '목표 < 비용'], [{ summary: '이미 보유 중' }, '보유·한도'],
    [{ risk_codes: ['chasing_top'] }, '꼭대기 추격'], [{ risk_codes: ['resistance'] }, '바로 위 저항·매도벽'], [{ risk_codes: ['thin_book'] }, '호가 얇음'], [{ risk_codes: ['zzz'] }, '위험 zzz'], [{ summary: 'BTC 급락 중' }, 'BTC 급락']]) {
    const c = W({ ...z, summary: `1분 매도 우세 · ${z.summary || ''}` }); assert.ok(c.strong.includes(ko), `${ko}: ${JSON.stringify(c)}`);
  }
  assert.ok(W({}, dp0({ d: { hold: { v: 1010 } } })).strong.some(x => /목표 < 비용/.test(x)), '동헌 매도벽이 목표 바닥 아래');
  assert.ok(W({ wait: 1 }).strong.length, '작전 기다림');
  assert.ok(W({ summary: '1분 매도 우세' }, dp0({ d: { conf: 40 } })).strong.some(x => /확신 40%/.test(x)), '확신 45% 아래');
  assert.deepEqual(W({ summary: '1분 매도 우세' }, dp0({ d: { conf: 52 } })).strong, [], '조금 모자람 (45%↑)');
  assert.equal(M.dsClass({ verdict: 'BUY' }, dp0()), null); assert.equal(M.dsClass({ verdict: 'HOLD' }, { ok: false }), null); assert.equal(M.dsClass({ verdict: 'AVOID' }, dp0()), null);
});

test('① dsTry: 약하면 ×0.5 로 넘김 (말 한 줄 · 오늘 수) · 강함·감사 보류·뉴스 거부권·곧 재회의·리스크 팀 반대·쉼·끔이면 관망 그대로', () => {
  reset();
  const said = [], io = { say: (w, t) => said.push(t) }, pick = { market: 'KRW-SOL', name: '솔라나' }, now = Date.parse('2026-12-27T12:00:00Z');
  const base = { z: { verdict: 'HOLD', risk_codes: [], summary: '체결은 세지만 1분 매도 우세라 이번엔 관망' }, dp: dp0(), pick, cfg: cfg0(), io, now, risk: () => '' };
  const r = M.dsTry(base); assert.equal(r.k, 0.5); assert.match(r.warn, /1분 매도 우세/);
  assert.equal(said.at(-1), '📝 솔라나: 다인 관망 이유가 약해 (1분 매도 우세) ×0.5로 삽니다 (리스크 위원회·승우 결재·관문은 그대로)');
  assert.equal(M.m3Today('a', now), 1);
  assert.equal(M.dsTry({ ...base, z: { ...base.z, risk_codes: ['downtrend'] } }), null, '강한 이유');
  for (const k of ['held', 'hv', 'rmSoon']) assert.equal(M.dsTry({ ...base, [k]: 1 }), null, k);
  said.length = 0; assert.equal(M.dsTry({ ...base, risk: () => '위험 thin_book' }), null); assert.match(said[0], /리스크 팀이 막아 관망 그대로/);
  assert.equal(M.dsTry({ ...base, cfg: cfg0({ dainSoft: 'off' }) }), null, '⚙ 끔');
  S.save(M.M3.st, { a: { rest: { until: now + DAY, at: now } } }); M._m3Reset();
  said.length = 0; assert.equal(M.dsTry(base), null, '3일 쉼'); assert.match(said[0], /^📝👻 솔라나: .*3일 쉼이라 관망 그대로/);
  assert.equal(M.dsPhase(cfg0(), now), 'rest'); assert.equal(M.dsPhase(cfg0(), now + 2 * DAY), 'live');
});

test('① 꼬리표 · 크기: 승우가 사야만 · 다른 줄이기와 겹치면 작은 쪽 하나 · 주문 직전 ×0.5 (키운 배수 빼고) · 🛎 바닥·맛보기는 그대로', () => {
  const z = { dw5: 1 }, A = { decision: 'BUY' };
  assert.deepEqual(M.dsTag(z, A, '', {}, { ai: { x: 1 } }), { dw5: 1, ai: { x: 1, dw5: 1, dw5k: 0.5 } });
  assert.deepEqual(M.dsTag(z, { decision: 'HOLD' }), {}); assert.deepEqual(M.dsTag(z, A, '기준 아래'), {}); assert.deepEqual(M.dsTag({}, A), {});
  assert.equal(M.dsTag(z, A, '', { am: '5', amK: 0.7, ai: { am: '5' } }).ai.dw5k, 0.714, '×0.7 × 0.714 = ×0.5');
  assert.equal(M.dsTag(z, A, '', { ad: '1', adK: 0.3, ai: { ad: '1' } }).ai.dw5k, 1, '×0.3 이 이미 더 작음 → 안 곱함');
  const pd = (o = {}) => ({ market: 'KRW-SOL', krw: 100000, stopPct: 1, ai: { dw5: 1, dw5k: 0.5 }, humanQA: [{ q: '솔라나 100,000원 매수' }], ...o });
  const a = pd(); assert.deepEqual(M.dsShrink(a, cfg0()), { krw: 50000, tot: 100000, k: 0.5 }); assert.equal(a.krw, 50000); assert.equal(a.dsDone, 1); assert.match(a.humanQA[0].q, /📝 다인 약한 관망 ×0\.5 \(50,000원\)$/);
  assert.equal(M.dsShrink(a, cfg0()), null, '두 번 안 줄임');
  const up = pd({ sizeK: 1.5, krw: 150000 }); M.dsShrink(up, cfg0()); assert.equal(up.krw, 50000, '키운 배수는 빼고');
  const sp = pd({ krw: 60000, split: { rest: 40000 } }); M.dsShrink(sp, cfg0()); assert.equal(sp.krw + sp.split.rest, 50000);
  for (const o of [{ ai: { dw5: 1, mf: 1 } }, { probe: 1 }, { topUp: 1 }]) { const x = pd(o); M.dsShrink(x, cfg0()); assert.equal(x.krw, 100000, JSON.stringify(o)); }
  const tiny = pd({ krw: 8000 }); M.dsShrink(tiny, cfg0()); assert.equal(tiny.krw, 6000, '혼자 팔 수 있는 최소');
});

test('② 30분 움직임 · 호가 단위 · 당김 규칙 (한 가지: 지금 값 + 0.8×움직임 · 원래보다 높이지 않음 · 손익 비율 1.2↑)', () => {
  const bars = Array.from({ length: 60 }, (_, i) => ({ open: 1000, high: 1000 + (i % 6 === 0 ? 4 : 1), low: 1000 - 1, close: 1000 }));
  assert.equal(M.mv30Of(bars), 0.5, '(1004−999)/1000'); assert.equal(M.mv30Of(bars.slice(0, 30)), null, '칸 6개 안 됨'); assert.equal(M.mv30Of(null), null);
  assert.equal(M.tickUp(67_100_123), 67_101_000); assert.equal(M.tickUp(1234.2), 1235); assert.equal(M.tickUp(5.0001), 5.001);
  const W = (o = {}) => ({ market: 'KRW-BTC', name: '비트코인', kind: 'breakout', ref: 66_826_000, entry: 67_367_300, upPct: 0.81, mv30: 0.4, plan: { stop_price: 67_367_300 * 0.995, target_price: 67_367_300 * 1.01 }, ...o });
  const a = M.wrAdjust(W(), { rt: 0.18 });
  assert.equal(a.e1, M.tickUp(66_826_000 * (1 + 0.32 / 100))); assert.ok(a.e1 > 66_826_000 && a.e1 < 67_367_300); assert.equal(a.src, 'bar'); assert.equal(a.rr, 1.64);
  const w = M.wrApply(W(), a); assert.deepEqual(w.wr, { e0: 67_367_300, mv: 0.4 }); assert.equal(w.entry, a.e1); assert.ok(Math.abs((1 - w.plan.stop_price / w.entry) - 0.005) < 1e-6, '손절 같은 %');
  assert.equal(M.wrTag(w), `🎯 조정: 67,367,300 → ${a.e1.toLocaleString()} (30분 움직임 안)`);
  assert.equal(M.wrAdjust(W({ mv30: 1 })), null, '30분 움직임 안이면 그대로');
  assert.equal(M.wrAdjust(W({ mv30: undefined })).src, 'fb', '없으면 0.5%'); assert.equal(M.wrAdjust(W({ mv30: undefined })).mv, 0.5);
  assert.equal(M.wrAdjust(W({ kind: 'dip' })), null, '눌림은 안 봄'); assert.equal(M.wrAdjust(W({ sh: 1 })), null); assert.equal(M.wrAdjust(W({ approved: 1 })), null); assert.equal(M.wrAdjust(w), null, '두 번 안 당김');
  assert.deepEqual(M.wrAdjust(W({ plan: { stop_price: 67_367_300 * 0.995, target_price: 67_367_300 * 1.007 } }), { rt: 0.18 }), { drop: 'rr', rr: 1.04 }, '손익 비율 < 1.2 → 그대로');
  assert.ok(M.wrAdjust(W({ mv30: 0.05, entry: 66_826_000 * 1.003 })).up1 >= 0.1, '최소 +0.1%');
  const off = M.wrMark([W()], cfg0({ waitReal: 'off' })); assert.equal(off.out.length, 0);
  const bo = breakoutOf(1008, { market: 'KRW-AAA', name: '에이', pick: { market: 'KRW-AAA', ticker: { price: 1000 }, mv30: 0.3, sf: { m5: { atrPct: 0.3 } } } }, 'INSP', Date.now());
  assert.equal(bo.mv30, 0.3, '회의 작전에 30분 움직임이 따라감'); assert.equal(M.wrAdjust(bo).e1, 1003);
});

test('② 엔진: 먼 돌파 작전 당김 (말 · 기록 · 오늘 수) → 사면 꼬리표 pos.ai.wr · 결재 카드 · ⚙ 끔은 그대로', async () => {
  reset();
  const { Engine } = await import('../../app/js/engine.js');
  M.m3Install(Engine);
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', waitEntry: true, waitReal: 'live' });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.st.lastCycle = 0; e.st.lastEarly = 0;
  e.api = { markets: async () => [{ market: 'KRW-AAA' }], ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: 1004, acc_trade_price: 0, signed_change_rate: 0, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })), candles: async () => [], orderbook: async () => [], warnings: async () => [] };
  const mk = () => ({ ...breakoutOf(1010, { market: 'KRW-AAA', name: '에이', pick: { market: 'KRW-AAA', ticker: { price: 1000 }, mv30: 0.4, sf: { m5: { atrPct: 0.4 } } } }, 'INSP', Date.now()), plan: { stop_price: 1004, target_price: 1027 } });
  e.addWaits([mk()]);
  const w = e.st.waits[0]; assert.equal(w.entry, 1004); assert.deepEqual(w.wr, { e0: 1010, mv: 0.4 }); assert.equal(w.upPct, 0.4);
  assert.ok(said.some(t => /^⚡ 에이 작전: 1,004원\(지금보다 \+0\.4%\)을 넘으면/.test(t)), said.join('\n'));
  assert.ok(said.some(t => /^🎯 에이 작전 현실화: 1,010원\(\+1%\)은 보통 30분 움직임\(0\.4%\)보다 멀어 1,004원\(\+0\.4%\)으로 당김/.test(t)), said.join('\n'));
  assert.equal(M.m3Today('b'), 1); const row = M.m3Log().find(r => r.k === 'b'); assert.equal(row.e0, 1010); assert.equal(row.e1, 1004); assert.ok(row.id);
  // 결재 카드 (재확인이 카드만 만듦)
  e.recheck = async () => { e.st.pending = { id: 'c1', market: 'KRW-AAA', name: '에이', krw: 100000, stopPct: 1, status: 'blocked', ai: { x: 1 } }; return 'buy'; };
  await e.waitHit(w, 1004, Date.now());
  assert.deepEqual(e.st.pending.ai, { x: 1, wr: 1, wr0: 1010, wr1: 1004 }); assert.equal(e.st.pending.wrDone, 1);
  assert.equal(M.wrFor(w, e.st.pending, null), false, '한 번만');
  e.cfg.waitReal = 'off'; e.st.waits = []; e.addWaits([mk()]); assert.equal(e.st.waits[0].entry, 1010, '⚙ 끔'); assert.equal(e.st.waits[0].wr, undefined);
  // ① 주문 직전 ×0.5 (approveNow 앞)
  const P = { approveNow() { return this.st.pending.krw; } }; class F {} Object.assign(F.prototype, P); M.m3Install(F);
  const f = new F(); f.cfg = cfg0(); f.log = () => {}; f.st = { pending: { market: 'KRW-SOL', krw: 100000, stopPct: 1, ai: { dw5: 1, dw5k: 0.5 } } };
  assert.equal(await f.approveNow(), 50000);
  f.st.pending = { market: 'KRW-SOL', krw: 100000, stopPct: 1, ai: { dw5: 1, dw5k: 0.5, mf: 1 } }; assert.equal(await f.approveNow(), 100000, '🛎 바닥 ×0.3 만 (안 곱함)');
});

test('② 자동 되돌림 · 👻 원래 작전 그림자 · ① 3일 쉼 (최근 거래 합 < 0)', () => {
  reset();
  const now = Date.parse('2026-12-27T12:00:00Z'), T = (i, o) => ({ id: 't' + i, market: 'KRW-AAA', mode: 'dry', at: new Date(now - (20 - i) * MIN).toISOString(), ...o });
  assert.deepEqual(M.wrShadow({ pct: 1, maxPct: 0.7, ai: { wr: 1, wr0: 1010, wr1: 1004 } }), { hit: true, pct: 0.4 });
  assert.deepEqual(M.wrShadow({ pct: -0.5, maxPct: 0.2, ai: { wr: 1, wr0: 1010, wr1: 1004 } }), { hit: false, pct: 0 }, '원래 가격까지 못 감 → 안 삼');
  const tr = Array.from({ length: 6 }, (_, i) => T(i, { pct: -0.3, maxPct: 0.1, ai: { wr: 1, wr0: 1010, wr1: 1004 } })), tr1 = Array.from({ length: 5 }, (_, i) => T(10 + i, { pct: -0.2, ai: { dw5: 1 } }));
  const says = M.m3Step(cfg0(), [...tr, ...tr1], now);
  assert.ok(says.some(t => /^↩ 🎯 작전 현실화: 최근 6건 수익률 합 -1\.80% → 3일 쉼/.test(t)), says.join('\n'));
  assert.ok(says.some(t => /^↩ 📝 다인 약한 관망 ×0\.5: 최근 5건 수익률 합 -1\.00% → 3일 쉼/.test(t)), says.join('\n'));
  assert.equal(M.wrPhase(cfg0(), now), 'rest'); assert.equal(M.wrMark([{ kind: 'breakout', ref: 1000, entry: 1010, mv30: 0.4 }], cfg0(), now).out.length, 0, '쉼 = 원래 규칙');
  const back = M.m3Step(cfg0(), [...tr, ...tr1], now + 3 * DAY + MIN); assert.ok(back.some(t => /3일 쉼 끝 → 다시 실전/.test(t)));
  assert.equal(M.wrPhase(cfg0(), now + 3 * DAY + 2 * MIN), 'live'); assert.deepEqual(M.m3Step(cfg0(), [...tr, ...tr1], now + 3 * DAY + 2 * MIN), [], '그 뒤 거래만 셈');
  assert.deepEqual(M.m3Step(cfg0({ dainSoft: 'off', waitReal: 'off' }), tr, now), []);
});

test('③ 유진 신호 코인 회의 자리: 가장 약한 자리 1~2개와 바꿈 · 자리 수 그대로 · 부른 코인·기준 못 닿음·스테이블·호가 넓음·끔은 안 바꿈 · 출신 y', () => {
  reset();
  const P = (m, o = {}) => ({ market: `KRW-${m}`, name: m, book: { spreadPct: 0.05 }, ...o });
  const a = P('A', { focus: 1 }), b = P('B'), c = P('C'), d = P('D'), x = P('X'), y = P('Y'), z = P('Z'), st = P('USDT'), wide = P('W', { book: { spreadPct: 0.8 } });
  const all = [a, b, c, d, x, y, z, st, wide], sub = [a, b, c, d];
  const rows = all.map((p, i) => ({ p, code: [9, 5, 2, 7, 1, 3, 0, 4, 4][i], best0: p === z ? 0.1 : 2 }));
  const hot = m => ({ 'KRW-X': 'hot', 'KRW-Y': 'sig', 'KRW-Z': 'sig', 'KRW-USDT': 'sig', 'KRW-W': 'sig' })[m] || '';
  const r = M.yjSeats({ cfg: cfg0(), all, sub, rows, min: 1, hot });
  assert.deepEqual(r.sub.map(p => p.name), ['A', 'X', 'Y', 'D']);
  assert.equal(r.sub.length, 4, '자리 수 그대로'); assert.deepEqual(r.ins.map(i => [i.p.name, i.out.name, i.k]), [['Y', 'C', 'sig'], ['X', 'B', 'hot']], '신호 먼저 · 가장 약한 자리 (C 2점 → B 5점) · 🎯 부른 A 안 뺌');
  assert.match(r.ins[0].say, /^🎯→👔 유진 신호 코인 Y 회의 자리에 \(10분 안 유진 신호 · C 자리와 바꿈/);
  assert.equal(M.yjSeats({ cfg: cfg0({ yjSeat: 'off' }), all, sub, rows, min: 1, hot }), null, '⚙ 끔');
  assert.equal(M.yjSeats({ cfg: cfg0(), all, sub, rows, min: 1, hot: () => '' }), null, '신호 없음');
  assert.equal(M.yjSeats({ cfg: cfg0(), all, sub, rows, min: 1 }), null, '엔진 연결 없음 → 예전 그대로');
  const M0 = { old: ['KRW-A', 'KRW-B', 'KRW-C', 'KRW-D'], alt: ['KRW-A', 'KRW-B', 'KRW-C', 'KRW-D'], live: 0, o: { 'KRW-A': 'n' } };
  M.yjTag(M0, r.ins); assert.deepEqual(M0.old, ['KRW-A', 'KRW-X', 'KRW-Y', 'KRW-D']); assert.equal(M0.o['KRW-Y'], 'y'); assert.equal(M0.o['KRW-A'], 'n'); assert.equal(M.m3Today('c'), 2);
  assert.deepEqual([...M.M3_STABLE].sort(), [...STABLE].sort(), 'market.js STABLE 과 같음');
  // 유진 신호·🔥 집중 셈 (엔진 __tk)
  const now = Date.now(), eng = { __tk: { sims: [{ m: 'KRW-Y', a: now - 5 * MIN }, { m: 'KRW-Q', a: now - 5 * MIN, o: 1 }], live: [{ m: 'KRW-L', at: now - MIN }], hf: { c: [{ m: 'KRW-X', at: now - 5 * MIN }, { m: 'KRW-OLD', at: now - 30 * MIN }] } } };
  assert.equal(M.yjHotOf(eng, 'KRW-Y', now), 'sig'); assert.equal(M.yjHotOf(eng, 'KRW-L', now), 'sig'); assert.equal(M.yjHotOf(eng, 'KRW-X', now), 'hot');
  assert.equal(M.yjHotOf(eng, 'KRW-Q', now), '', '그림자 되짚기 아님'); assert.equal(M.yjHotOf(eng, 'KRW-OLD', now), '', '집중 20분 지남'); assert.equal(M.yjHotOf(eng, 'KRW-Y', now + 11 * MIN), '', '10분 지남');
  // 💪 기록 줄 출신 'y' → 🔬 쪼개 보기 칸
  const snap = { sgM: M0, picks: all.map(p => ({ ...p, ticker: { price: 1000 } })) };
  const rs = sgMeetRows({ board: [] }, snap, null, cfg0(), now); assert.equal(rs.find(r2 => r2.m === 'KRW-Y').o, 'y'); assert.equal(rs.find(r2 => r2.m === 'KRW-Y').lv, undefined, '💪 되돌림에 안 셈');
  assert.equal(SS_KO.o.y, '🎯 유진 신호');
  // 엔진 회의 자료에 yjHot (meetCtx 고리)
  class F { meetCtx() { return { a: 1 }; } } M.m3Install(F); const f = new F(); f.__tk = eng.__tk; assert.equal(f.meetCtx().yjHot('KRW-Y'), 'sig');
});

test('카드 · 서버 → 폰 (m3 · 대기 목록 wr) · 화면 줄', () => {
  reset();
  const now = Date.parse('2026-12-27T12:00:00Z');
  M.m3Count('a', now); M.m3Count('b', now, 2); M.m3Count('c', now);
  S.save(M.M3.log, [{ k: 'b', at: now - MIN, m: 'KRW-AAA', id: 'w1', e0: 1010, e1: 1004 }, { k: 'b', at: now - MIN, m: 'KRW-BBB', id: 'w2', e0: 1010, e1: 1004 }]);
  S.save('waitLog', [{ id: 'w1', out: 'buy' }, { id: 'w2', out: 'exp' }]);
  S.save('sgBook', { rows: [{ m: 'KRW-Y', at: now - 2 * 3600e3, k: 'c', o: 'y', g: [0.1, 0.4, 1], b: 1 }, { m: 'KRW-N', at: now - 3600e3, k: 'c', o: 'n', g: [0, -1, 1] }] });
  const trades = [{ market: 'KRW-AAA', mode: 'dry', at: new Date(now - MIN).toISOString(), pct: 0.8, maxPct: 1, ai: { wr: 1, wr0: 1010, wr1: 1004 } }, { market: 'KRW-SOL', mode: 'dry', at: new Date(now - MIN).toISOString(), pct: -0.45, ai: { dw5: 1 } }];
  const x = M.m3In(M.m3Sum(cfg0(), now, { trades }));
  assert.deepEqual(x.a, { ph: 'live', t: 1, n: 1, s: -0.45 }); assert.equal(x.b.t, 2); assert.equal(x.b.f, 1); assert.equal(x.b.x, 1); assert.equal(x.b.n, 1); assert.equal(x.b.sn, 1); assert.equal(x.b.sh, 0.2);
  assert.deepEqual(x.c, { ph: 'live', t: 1, n: 1, m: 0.4, b: 1 });
  const L = M.m3Lines(x); assert.equal(L.length, 3);
  assert.equal(L[0], '① 📝 다인 약한 관망 ×0.5: 실전 · 오늘 1번 넘김 · 산 거래 최근 1건 합 -0.45%');
  assert.match(L[1], /^② 🎯 작전 현실화: 실전 · 오늘 2번 당김 · 7일 가격 옴 1 · 안 옴 1 · 산 거래 최근 1건 합 \+0\.80% vs 원래 작전이었다면 \+0\.20% \(1건 삼\)$/);
  assert.equal(L[2], '③ 🎯→👔 유진 신호 자리: 실전 · 오늘 1자리 · 7일 1자리 60분 뒤 +0.40% (산 것 1)');
  assert.match(M.m3Card(x), /^<p class="note">① 📝/); assert.match(M.m3Card(null), /아직 셈이 없어요/);
  assert.equal(M.m3In(null), null); assert.equal(M.m3In({ a: { ph: 'x', t: -3 }, junk: 1 }).a.ph, 'live'); assert.equal(M.m3In({ a: { ph: 'x', t: -3 } }).junk, undefined);
  assert.match(M.m3Lines(M.m3In({ a: { ph: 'rest', u: now + DAY }, b: { ph: 'off' }, c: { ph: 'off' } }))[0], /쉼 ~12\/28/);
  // 대기 목록 → 폰
  const ws = waitsOf([{ market: 'KRW-AAA', name: '에이', entry: 1004, kind: 'breakout', upPct: 0.4, setAt: now, expiresAt: Date.now() + 10 * MIN, wr: { e0: 1010, mv: 0.4 } }], { now: Date.now() });
  assert.deepEqual(ws[0].wr, { e0: 1010, mv: 0.4 }); assert.equal(M.wrTag(waitIn(ws[0])), '🎯 조정: 1,010 → 1,004 (30분 움직임 안)');
  assert.equal(M.wrTag({ entry: 1004, wr: { e0: 'x' } }), ''); assert.equal(M.wrTag({ entry: 1004 }), '');
  const m = read('app/js/main.js'); assert.match(m, /\$\{wrTag\(w\) \? ` <small class="wrj">\$\{esc\(wrTag\(w\)\)\}<\/small>` : ''\}/); assert.match(m, /\$\('#m3card'\)/);
  assert.match(read('app/js/srvhost.js'), /m3: \(\(\) => \{ try \{ return m3Sum\(cfg, now, \{ trades \}\); \}/); assert.match(read('app/js/viewer.js'), /st\.m3 = m3In\(M\.m3\)/);
  assert.match(read('app/index.html'), /<h2>👔 회의 매수 늘리기 3가지<\/h2>.*<div id="m3card"><\/div>/);
});

test('⚙ dainSoft · waitReal · yjSeat 네 곳 · 한 번 옮기기 · 💾 · 📋 · SW · README · 고정 파일 · 연결', () => {
  for (const k of ['dainSoft', 'waitReal', 'yjSeat']) {
    assert.equal(S.DEFAULT_SETTINGS[k], 'live', k);
    const f = U.FIELDS[k]; assert.equal(f[0], 'proof', k); assert.ok(f[1].length <= 24, f[1]); assert.ok(f[2].length <= 40, f[2]);
    assert.match(read('app/index.html'), new RegExp(`<select name="${k}"><option value="live">[^<]+</option><option value="off">[^<]+</option></select>`), k);
    const ln = PB.pbLanes().find(l => l.id === k); assert.equal(ln.set, k); assert.equal(ln.state({ cfg: cfg0(), now: Date.now() }), 'live'); assert.equal(ln.state({ cfg: cfg0({ [k]: 'off' }), now: Date.now() }), 'off');
  }
  assert.equal(S.DEFAULT_SETTINGS.m3V1, 1);
  const m = read('app/js/main.js');
  assert.match(m, /for \(const k of \['dainSoft', 'waitReal', 'yjSeat'\]\) if \(f\.elements\[k\]\) f\.elements\[k\]\.value = c\[k\] === 'off' \? 'off' : 'live'/);
  assert.match(m, /for \(const k of \['dainSoft', 'waitReal', 'yjSeat'\]\) if \(f\.elements\[k\]\) c\[k\] = f\.elements\[k\]\.value === 'off' \? 'off' : 'live'/);
  const ls = new Map(), store = { getItem: k => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v) };
  ls.set('pt.settings', JSON.stringify({ mode: 'dry' })); assert.equal(S.m3Migrate(store), true); const v = JSON.parse(ls.get('pt.settings')); assert.deepEqual([v.dainSoft, v.waitReal, v.yjSeat], ['live', 'live', 'live']); assert.equal(S.m3Migrate(store), false, '한 번만');
  ls.set('pt.settings', JSON.stringify({ waitReal: 'off' })); S.m3Migrate(store); assert.equal(JSON.parse(ls.get('pt.settings')).waitReal, 'off', '직접 고른 값 그대로');
  assert.deepEqual(S.m3FixS({ yjSeat: 'x' }), { yjSeat: 'live', dainSoft: 'live', waitReal: 'live', m3V1: 1 }); assert.match(read('app/js/backup.js'), /if \(!\(o\.m3V1 >= 1\)\) m3FixS\(o\)/);
  assert.ok(B.LEVER_KEYS.includes('meet3St') && B.LEVER_KEYS.includes('meet3Log'));
  assert.match(read('app/sw.js'), /'js\/meet3\.js'/);
  assert.match(read('app/README.md'), /\n## v228\.\d+ 👔 회의 매수 늘리기 \(다인 약한 관망 ×0\.5 · 작전 현실화 · 유진 신호 자리\)\n/);
  assert.doesNotMatch(read('app/js/meet3.js'), /claude|opus|sonnet|haiku|fable/i);
  assert.match(read('app/js/engine.js').trimEnd(), /installSp\(Engine\);$/);
  for (const f2 of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js', 'app/js/exitx.js', 'app/js/labhr.js']) assert.ok(!/meet3|dainSoft|waitReal|yjSeat|dw5/.test(read(f2)), f2);
  assert.match(read('app/js/simpass.js'), /import\('\.\/meet3\.js'\)\.then\(m => m\.m3Install\(Engine\)\)/);
  const ag = read('app/js/agents.js');
  assert.match(ag, /const ds = dsTry\(\{ z, dp, pick, cfg: ctx\.cfg, io, hv: top\.hv, held:/); assert.match(ag, /if \(ds\) \{ z\.verdict = 'BUY'; z\.dw5 = 1;/);
  assert.match(ag, /\.\.\.adPart, \.\.\.dsPart,/); assert.match(ag, /const y = yjSeats\(\{ cfg: ctx\.cfg, all, sub, rows: kPreRows, min: kPreMin, hot: ctx\.yjHot(, M: ctx\.snap\.sgM, skip: ctx\.sqSkip)? \}\)/);
  assert.match(read('app/js/market.js'), /p\.mv30 = mv/);
});

test('🔧 검토: ⏳⏳ 겹침 ×1.5 뒤에도 ×0.5 · 🐘 나눠 사기도 ×0.5 · 당긴 돌파 가격은 늘 지금 값 위 (회의 사이 오른 값 기준)', () => {
  const pd = (o = {}) => ({ market: 'KRW-SOL', krw: 100000, stopPct: 1, ai: { dw5: 1, dw5k: 0.5 }, ...o });
  const dw = pd({ krw: 150000, ai: { dw5: 1, dw5k: 0.5, dwx: 1, dwk: 1.5 } }); M.dsShrink(dw, cfg0()); assert.equal(dw.krw, 50000, '겹침 ×1.5 빼고 ×0.5');
  const dc = pd({ krw: 40000, dca: { S: 100000, k1: 40000, k2: 30000, d1: 1, d2: 2, l3: 1 } }); M.dsShrink(dc, cfg0());
  assert.equal(dc.dca.S, 50000); assert.equal(dc.krw, 20000); assert.equal(dc.dca.k2, 15000);
  const dc2 = pd({ krw: 8000, dca: { S: 20000, k1: 8000, k2: 6000 } }); M.dsShrink(dc2, cfg0()); assert.equal(dc2.dca, undefined); assert.equal(dc2.krw, 10000, '나눈 몫이 너무 작으면 한 번에 ×0.5');
  const W = { market: 'KRW-AAA', kind: 'breakout', ref: 1000, entry: 1010, upPct: 1, mv30: 0.4 };
  const a = M.wrAdjust({ ...W }, { cur: 1005 }); assert.ok(a.e1 > 1005 && a.e1 < 1010, String(a.e1)); assert.equal(a.e1, 1009);
  assert.equal(M.wrAdjust({ ...W }, { cur: 1008 }), null, '지금 값에서 30분 움직임 안 → 그대로');
  assert.equal(M.wrAdjust({ ...W }, { cur: 1012 }), null, '이미 넘음 → 안 고침');
  const mk = M.wrMark([{ ...W }], cfg0(), Date.now(), () => 1005); assert.ok(mk.out[0].w.entry > 1005);
});

test('🔧 검토: 글로만 말한 저항·매도벽·급락은 STRONG', () => {
  for (const t of ['바로 위 저항이 두꺼워 관망', '위에 매도벽이 있어 1분 매도 우세', '코인이 급락 중이라 관망']) { const c = M.dsClass({ verdict: 'HOLD', summary: t }, { ok: true, d: { decision: 'HOLD', warn: [] } }); assert.ok(c.strong.length > 0, t); }
});

test('🔧 검토 2: 강한 글(고점·매물대·손익비·변동성·이탈) · ⏱ 대기로 바뀐 ×0.5 회의도 ×0.5 · ⏳⏳ ×1.5 안 키움 · 손실 한도 안 올림 · 유진 자리는 💪 되돌림(lv) 안 셈', () => {
  const W = z => M.dsClass({ verdict: 'HOLD', risk_codes: [], ...z }, dp0());
  for (const t of ['고점 근처라 관망', '위 매물대가 두꺼움', '손익비가 안 나옴', '변동성이 너무 큼', '지지선 이탈']) assert.ok(W({ summary: t }).strong.length, t);
  const w = { market: 'KRW-A', dw5: 1, entry: 1000 }, pd = { market: 'KRW-A', status: 'ask', ai: { x: 1 } };
  assert.equal(M.wrFor(w, pd, null), true); M.wrTagPd(w, pd);
  assert.deepEqual(pd.ai, { x: 1, dw5: 1, dw5k: 0.5 }, '대기 매수: wr 꼬리표 없이 dw5 만');
  const x = { market: 'KRW-A', krw: 100000, stopPct: 1, maxLossKRW: 500, ai: { dw5: 1, dw5k: 0.5 } }; M.dsShrink(x, cfg0());
  assert.equal(x.krw, 50000); assert.ok(x.maxLossKRW <= 500, '손실 한도는 줄이기만');
  assert.match(read('app/js/dupwait.js'), /pd\.ai\?\.dw5 \? '📝 다인 약한 관망 ×0\.5'/);
  assert.match(read('app/js/agents.js'), /\.\.\.\(out\.dw5 \? \{ dw5: 1 \} : \{\}\)/);
  assert.match(read('app/js/strong.js'), /live && O\?\.\[m\] !== 'y' &&/);
});

test('🛎 회의 매수 바닥과 합치기: 둘 다면 작은 크기 하나 (×0.3 · 안 곱함) · 설치 순서 무관 · 바닥 거래는 📝·🎯 성적에 안 셈', async () => {
  reset();
  const F = await import('../../app/js/meetfloor.js');
  const mk = () => ({ market: 'KRW-A', krw: 100000, stopPct: 1, ai: { dw5: 1, dw5k: 0.5, mf: 1 } });
  const a = mk(); F.mfShrink(a, cfg0()); M.dsShrink(a, cfg0()); assert.equal(a.krw, 30000, '바닥 먼저');
  const b = mk(); M.dsShrink(b, cfg0()); F.mfShrink(b, cfg0()); assert.equal(b.krw, 30000, '📝 먼저여도 ×0.3 하나');
  const now = Date.parse('2026-12-27T12:00:00Z');
  const tr = Array.from({ length: 6 }, (_, i) => ({ id: 'f' + i, market: 'KRW-A', mode: 'dry', at: new Date(now - (20 - i) * MIN).toISOString(), pct: -0.5, ai: { dw5: 1, wr: 1, wr0: 1010, wr1: 1004, mf: 1 } }));
  assert.deepEqual(M.m3Step(cfg0(), tr, now), [], '바닥 거래는 바닥 쪽 성적');
});
