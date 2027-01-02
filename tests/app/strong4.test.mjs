// 💪 v228.x 압도적 합의는 다인 관망이어도 삼 (사요 ≥ 4 · 안 사요 ≤ 1 · 점수 ≥ 4.0 → ×1 · 조심 관문만 넘김 · 예외 4가지 · 막는 관문 그대로) ·
//  🤝 바탕 크기별 (대형 · 그 외 · 20줄 모자라면 절반) · 📝 ×0.5 · 🛎 ×0.3 과 안 겹침 · 설정 네 곳 · 폰 보기
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../../app/js/store.js';
import * as M from '../../app/js/strong4.js';
import * as CB from '../../app/js/cnbase.js';
import * as CS from '../../app/js/consensus.js';
import { cnMath } from '../../app/js/whynot.js';
import { cnRows, cnClean } from '../../app/js/cncard.js';
import { mfCand } from '../../app/js/meetfloor.js';
const U = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const PB = await import('../../app/js/proofboard.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const MIN = 60e3, DAY = 86400e3;
const cfg0 = (o = {}) => ({ ...S.DEFAULT_SETTINGS, mode: 'dry', feePct: 0.04, slippagePct: 0.05, ...o });
const reset = () => { S.save(M.S4.st, {}); S.save('journal', []); M._s4Reset(); };

// 01:58 화면: 비트코인 +5.4점 · 사요 4 (시완·기찬·민재·하준) · 안 사요 0 · 몰라요 3 · 합의 −0.17
const btcRow = (o = {}) => ({ market: 'KRW-BTC', name: '비트코인', total: 5.4, cn: -0.17, cnK: 4, cnV: 4, cnD: 0.5, ...o });
const dainZ = (o = {}) => ({ verdict: 'HOLD', conviction: 42, risk_codes: ['resistance', 'no_volume'], summary: '바로 위 저항·매도벽 · 거래대금 없이 오름', thesis: '저항 아래라 관망', risk_evidence: '매도벽', wait: { entry: 1010 }, ...o });
const pick = (o = {}) => ({ market: 'KRW-BTC', name: '비트코인', seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7, weather: { tier: 'clear', mult: 1, word: '맑음', pctile: 20, hours: 70 } }, sf: { m5: { atrPct: 0.4 } }, f: { atrPct: 1 }, ...o });
const res = (o = {}) => ({ market: 'KRW-BTC', name: '비트코인', regime: 'risk_on', decision: 'HOLD', reason: 'ace', pick: pick(), plan: { stop_price: 993, target_price: 1015 }, guard: { size_multiplier: 0.5, premortem: '' }, ace: { decision: 'HOLD', confidence: 42 }, zen: { thesis: 't', invalidation: 'i', key_evidence: [], s4: { buy: 4, no: 0, sc: 5.4 } }, debate: [], analysts: {}, board: [btcRow()], ...o });

(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('표·점수: 사요 ≥ 4 · 안 사요 ≤ 1 · 점수 ≥ 4.0 (화면 사례 통과) · 모자라면 아님', () => {
  assert.deepEqual(M.s4Votes(btcRow()), { buy: 4, no: 0, sc: 5.4, ok: true });
  assert.equal(M.s4Votes(btcRow({ cnK: 3, cnV: 3 })).ok, false, '사요 3');
  assert.equal(M.s4Votes(btcRow({ cnV: 6 })).ok, false, '안 사요 2');
  assert.equal(M.s4Votes(btcRow({ cnV: 5 })).ok, true, '안 사요 1');
  assert.equal(M.s4Votes(btcRow({ total: 3.99 })).ok, false, '점수 4.0 미만');
  assert.equal(M.s4Votes(btcRow({ total: 4 })).ok, true);
  assert.equal(M.s4Votes(btcRow({ ai0: 1 })), null); assert.equal(M.s4Votes({ market: 'X', total: 5 }), null, '표 없음');
  assert.equal(M.s4Say('비트코인', M.s4Votes(btcRow())), '💪 비트코인: 사요 4 · 안 사요 0 · 5.4점 → 압도적 합의라 다인 관망이어도 삽니다');
});

test('회의 자리 (s4Dain): 화면 사례 다인 관망 (저항·거래대금) → 넘김 · 예외 4가지 · 끔 · 3일 쉼 · 같은 코인 2시간', () => {
  reset();
  const said = [], io = { say: (w, t) => said.push(t) }, base = { z: dainZ(), dp: { ok: true, d: { decision: 'WAIT', warn: [] } }, top: btcRow(), pick: pick(), cfg: cfg0(), io };
  const r = M.s4Dain(base);
  assert.ok(r, said.join('\n')); assert.deepEqual([r.q.buy, r.q.no, r.q.sc], [4, 0, 5.4]); assert.match(r.warn, /다인 관망을 넘겨 리스크 위원회·승우가 봄 \(사면 ×1\)/);
  assert.equal(M.s4Dain({ ...base, cfg: cfg0({ strongBuy: 'off' }) }), null, '⚙ 끔');
  assert.equal(M.s4Dain({ ...base, z: dainZ({ verdict: 'AVOID' }) }), null, '회피는 아님');
  assert.equal(M.s4Dain({ ...base, top: btcRow({ cnK: 3, cnV: 3 }) }), null);
  for (const [z, why] of [[dainZ({ risk_codes: ['notice'] }), /공지·유의라 관망 그대로/], [dainZ({ risk_codes: ['btc_drop'] }), /BTC 급락/], [dainZ({ risk_codes: ['thin_book'] }), /호가 얇음/],
    [dainZ({ summary: '손절이 너무 멀어 손실이 큼' }), /손절이 너무 멂/], [dainZ({ thesis: '거래 유의 종목 지정' }), /공지·유의/], [dainZ({ risk_evidence: '비트코인 급락 중' }), /BTC 급락/], [dainZ({ summary: '호가가 얇아 밀림 큼' }), /호가 넓음·얇음/]]) {
    said.length = 0; assert.equal(M.s4Dain({ ...base, z }), null, String(why)); assert.match(said.join('\n'), why);
  }
  said.length = 0; assert.equal(M.s4Dain({ ...base, pick: pick({ book: { spreadPct: 0.6 } }) }), null); assert.match(said[0], /호가 차이 0\.6% > 0\.5%/);
  assert.equal(M.s4Dain({ ...base, hv: 1 }), null, '큰 악재 뉴스');
  assert.ok(M.s4Dain({ ...base, z: dainZ({ summary: '공지 없음 · 저항 아래' }) }), '공지 없음은 예외 아님');
  // 같은 코인 2시간
  const st = M.s4State(); st.buys.push({ at: Date.now() - 30 * MIN, m: 'KRW-BTC', md: 'dry' });
  assert.equal(M.s4Dain(base), null, '2시간 안'); st.buys[0].at = Date.now() - 121 * MIN; assert.ok(M.s4Dain(base), '2시간 지남');
  reset();
});

test('자동 쉼: 💪 거래 최근 10건(5건↑) 합 < 0 → 3일 쉼 → 다시 (그 뒤만)', () => {
  reset();
  const T0 = Date.parse('2026-12-20T03:00:00Z'), tr = (i, pct, o = {}) => ({ opened: new Date(T0 + i * MIN).toISOString(), at: new Date(T0 + i * MIN + 5 * MIN).toISOString(), mode: 'dry', via: 'meet', pct, ai: { s4: 1 }, ...o });
  const st = M.s4State(), four = [1, 2, 3, 4].map(i => tr(i, -1));
  assert.deepEqual(M.s4Guard(st, four, { now: T0 + DAY, mode: 'dry' }), [], '4건은 안 봄');
  assert.deepEqual(M.s4Guard(st, [...four, tr(5, 4)], { now: T0 + DAY, mode: 'dry' }), [], '합 0 은 그대로');
  assert.match(M.s4Guard(st, [...four, tr(5, 3.9)], { now: T0 + DAY, mode: 'dry' })[0], /^↩ 💪 압도적 합의 매수: 최근 5건 합 -0\.10% < 0 → 3일 쉼/);
  assert.equal(M.s4Phase(cfg0(), T0 + DAY + MIN, st), 'rest'); assert.equal(M.s4Phase(cfg0(), T0 + 3 * DAY, st), 'rest');
  assert.match(M.s4Guard(st, [...four, tr(5, 3.9)], { now: T0 + 4 * DAY + MIN, mode: 'dry' })[0], /3일 쉼 끝 → 다시 실전/);
  assert.equal(M.s4Phase(cfg0(), T0 + 4 * DAY + MIN, st), 'live', '그 뒤 거래만 셈');
  assert.equal(M.s4Phase(cfg0({ strongBuy: 'off' }), T0, st), 'off');
  reset();
});

// ── 엔진 (진짜 buyStep · propose · approveNow)
async function engine(o = {}) {
  const { Engine } = await import('../../app/js/engine.js');
  M.s4Install(Engine);
  const MF = await import('../../app/js/meetfloor.js'); MF.mfInstall(Engine);
  const M3 = await import('../../app/js/meet3.js'); M3.m3Install(Engine);
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, confirmEntry: false, chaseWait: false, driftWait: false, minSizePct: 0, splitBuy: false, autopsy: false, strongBuy: 'live', meetFloor: 'off', buyMore: 'off' /* 🚀 v228.219 예전 규칙 시험 */, ...o });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.st.lastCycle = 0; e.st.lastEarly = 0;
  e.api = { markets: async () => [{ market: 'KRW-BTC' }], ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: 1000, acc_trade_price: 0, signed_change_rate: 0, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })), candles: async () => [], orderbook: async () => [], warnings: async () => [] };
  e.planReMeet = () => {};
  return { e, said };
}
const fresh = e => { e.st.positions = []; e.st.pending = null; e.st.cash = 1e6; e.st.day.trades = 0; e.st.waits = []; };

test('엔진: 화면 사례 (다인 관망을 넘겼는데 승우 관망 확신 42) → ×1 로 삼 · 말 한 줄 · 꼬리표 · 같은 코인 2시간 · 끔이면 예전 그대로', async () => {
  reset();
  const { e, said } = await engine();
  fresh(e); assert.equal(await e.propose({ ...res(), decision: 'BUY', ace: { decision: 'BUY', confidence: 95 }, guard: { size_multiplier: 1 }, zen: { thesis: 't', invalidation: 'i', key_evidence: [] } }), 'buy'); const c1 = e.st.positions[0].cost; assert.ok(c1 > 20000, `평소 ${c1}`);
  S.save('journal', []);
  fresh(e); said.length = 0;
  const out = await e.buyStep(res(), null);
  assert.equal(out, 'buy', said.join('\n'));
  const p = e.st.positions[0]; assert.ok(p); assert.equal(p.ai.s4, 1); assert.ok(Math.abs(p.cost / c1 - 1) < 0.02, `×1 (${c1} → ${p.cost})`);
  assert.ok(said.includes('💪 비트코인: 사요 4 · 안 사요 0 · 5.4점 → 압도적 합의라 다인 관망이어도 삽니다'), said.join('\n'));
  assert.equal(M.s4State().buys.length, 1);
  // 같은 코인 2시간 → 관망 그대로 (다인 관망을 넘긴 회의는 HOLD 로 되돌림)
  fresh(e); assert.equal(await e.buyStep(res({ decision: 'BUY', ace: { decision: 'BUY', confidence: 95 } }), null), 'zen'); assert.equal(e.st.positions.length, 0, '2시간 안 · 넘긴 회의는 안 삼');
  // 승우 매수인데 확신 기준에 막힘 (다인은 처음부터 매수) → 조심 관문 넘김
  reset(); fresh(e); said.length = 0;
  assert.equal(await e.buyStep(res({ decision: 'BUY', ace: { decision: 'BUY', confidence: 20 }, zen: { thesis: 't', invalidation: 'i', key_evidence: [] } }), null), 'buy', said.join('\n'));
  assert.equal(e.st.positions[0].ai.s4, 1); assert.ok(said.some(t => /압도적 합의라 조심 관문 없이 ×1로 삽니다/.test(t)));
  // 리스크 위원회 반대 (승우 없음)
  reset(); fresh(e); said.length = 0;
  assert.equal(await e.buyStep(res({ reason: 'risk', ace: undefined, guard: { approve: false, size_multiplier: 0.25, summary: '반대' }, zen: { thesis: 't', invalidation: 'i', key_evidence: [] } }), null), 'buy', said.join('\n'));
  assert.ok(said.some(t => /리스크 위원회가 막아도 삽니다/.test(t)));
  // 표 모자람 → 예전 그대로 (승우 관망 → 안 삼)
  reset(); fresh(e);
  assert.equal(await e.buyStep(res({ board: [btcRow({ cnK: 3, cnV: 3 })], zen: { thesis: 't' } }), null), 'ace'); assert.equal(e.st.positions.length, 0);
  // 예외: 호가 넓음 · 손실 중 보유 · 같은 코인 대기 주문
  reset(); fresh(e);
  assert.equal(await e.buyStep(res({ pick: pick({ book: { spreadPct: 0.7 } }) }), null), 'zen'); assert.equal(e.st.positions.length, 0, '호가 넓음');
  // ⚙ 끔
  reset(); fresh(e); e.cfg.strongBuy = 'off';
  assert.equal(await e.buyStep(res({ zen: { thesis: 't' } }), null), 'ace'); assert.equal(e.st.positions.length, 0, '끔 = 예전 그대로'); e.cfg.strongBuy = 'live';
  // 막는 관문은 그대로 (킬)
  reset(); fresh(e); e.st.kill = true; said.length = 0;
  assert.notEqual(await e.buyStep(res(), null), 'buy'); assert.equal(e.st.positions.length, 0, '킬 그대로'); e.st.kill = false;
  reset();
});

test('검토: 회의 결론이 다른 후보(🔍 다인 거름)여도 같은 회의의 💪 후보를 삼 · 💪 후보가 막히면 🛎 바닥도 안 붙음 · 예외 글 부정·가정은 예외 아님', async () => {
  reset();
  const { e, said } = await engine();
  const eth = { ...res({ market: 'KRW-ETH', name: '이더리움', reason: 'insp', decision: 'HOLD', ace: undefined, zen: undefined, plan: undefined, pick: pick({ market: 'KRW-ETH', name: '이더리움' }) }) };
  fresh(e); said.length = 0;
  const main = { ...eth, others: [res()] };
  assert.equal(await e.buyStep(main, null), 'buy', said.join('\n'));
  assert.equal(e.st.positions[0].market, 'KRW-BTC'); assert.equal(e.st.positions[0].ai.s4, 1);
  assert.ok(main.s4 && main.others[0].s4, '같은 회의 후보에 표시 (🛎 바닥 안 붙음)');
  // 막힘 (호가 넓음 · 다인 관망을 넘긴 회의) → 관망 + 🛎 후보 아님
  reset(); fresh(e);
  const r1 = res({ decision: 'BUY', ace: { decision: 'BUY', confidence: 95 }, pick: pick({ book: { spreadPct: 0.7 } }) });
  assert.equal(await e.buyStep(r1, null), 'zen'); assert.equal(e.st.positions.length, 0);
  assert.equal(mfCand(r1, 'zen', cfg0()), null, '💪 막힌 회의에 🛎 ×0.3 안 붙음');
  for (const t of ['유의미한 거래량 증가', '비트코인 급락 위험은 낮음', 'BTC가 급락하면 손절', '손절을 넓게 잡음', '호가 얇지 않음', '공지 없음']) assert.equal(M.s4Exc({ texts: [t] }), '', t);
  // 토론 전 (agents): 💪 조건이면 다인 거름·거절 예측으로 안 끊음
  assert.equal(M.s4Pre(cfg0(), btcRow()), true); assert.equal(M.s4Pre(cfg0(), btcRow({ hv: 1 })), false); assert.equal(M.s4Pre(cfg0({ strongBuy: 'off' }), btcRow()), false); assert.equal(M.s4Pre(cfg0(), btcRow({ total: 3.9 })), false);
  assert.match(read('app/js/agents.js'), /zx && !s4P && !dprBlock/);
  reset();
});

test('겹치지 않음: 💪 매수 결과는 📝 ×0.5 · 🛎 ×0.3 · 👔 꼬리표를 뗌 · ⏳⏳ 는 ×1 · 키운 배수는 빼고 평소 크기까지만', () => {
  const r = M.s4Res(res({ am: '3', amK: 0.3, ad: '2', adF: 1, dw5: 1, mf: 1, forceProbe: true, wait: { x: 1 }, ai: { am: '3', dw5: 1, dw5k: 0.5, mf: 1, rp: 1 }, ace: { decision: 'HOLD', confidence: 42, av: { v: 1 }, avX: 0.5, am: '3' }, zen: { dw5: 1, s4: { buy: 4 } } }), { buy: 4, no: 0, sc: 5.4 });
  for (const k of ['am', 'amK', 'ad', 'adF', 'dw5', 'mf', 'forceProbe', 'wait']) assert.equal(r[k], undefined, k);
  assert.deepEqual(r.ai, { rp: 1, s4: 1 }); assert.equal(r.ace.av, undefined); assert.equal(r.ace.avX, undefined); assert.equal(r.zen.dw5, undefined);
  assert.equal(r.decision, 'BUY'); assert.equal(r.guard.size_multiplier, 1); assert.equal(r.guard.approve, true); assert.equal(r.pick.s4, 1); assert.deepEqual(r.extras, []);
  assert.equal(mfCand(r, 'conf', cfg0()), null, '🛎 바닥 후보 아님');
  const r2 = M.s4Res(res({ ace: undefined }), { buy: 4, no: 0, sc: 5 }); assert.equal(r2.ace.confidence, 0); assert.equal(r2.ace.noCal, true, '리스크 위원회 반대: 확신 없음 → 보정에서 뺌');
  // 키운 배수 빼기 (⏳⏳ ×1.5 · 조합 ×1.5)
  const pd = { ai: { s4: 1, dwk: 1.5 }, krw: 30000, stopPct: 0.7, cbx: 1.2, maxLossKRW: 999999 };
  const c = M.s4Cap(pd, cfg0()); assert.equal(c.krw, Math.floor(30000 / 1.8)); assert.equal(pd.krw, c.krw); assert.ok(pd.maxLossKRW < 999999);
  assert.equal(M.s4Cap(pd, cfg0()), null, '한 번만');
  assert.equal(M.s4Cap({ ai: { s4: 1 }, krw: 30000 }, cfg0()), null, '키운 게 없으면 그대로');
  assert.match(read('app/js/dupwait.js'), /pd\.ai\?\.s4 \? '💪 압도적 합의 ×1'/);
});

test('🤝 바탕 크기별: 대형 · 그 외 따로 (20줄↑) · 모자라면 전체 절반 · 합의 값(cn)이 바뀜 · 카드 글', () => {
  const big = m => m === 'KRW-BTC' || m === 'KRW-ETH';
  const rows = [...Array.from({ length: 25 }, () => ({ m: 'KRW-BTC', y: 0.1 })), ...Array.from({ length: 30 }, () => ({ m: 'KRW-AAA', y: -0.6 })), { m: 'KRW-ETH', y: null }];
  const mb = CB.cbTrain(rows, { big }); assert.deepEqual(mb, { big: { n: 25, m0: 0.1 }, oth: { n: 30, m0: -0.6 }, src: {} }); // 🔓 v228.x src: 출처별 (줄에 so 없으면 빈칸)
  const m = { m0: -0.37, mb };
  assert.deepEqual(CB.cbPick(m, 'KRW-BTC', cfg0(), big), { b: 0.1, k: 'big', n: 25 });
  assert.deepEqual(CB.cbPick(m, 'KRW-AAA', cfg0(), big), { b: -0.6, k: 'oth', n: 30 });
  assert.deepEqual(CB.cbPick({ m0: -0.37, mb: { big: { n: 19, m0: 0.5 }, oth: mb.oth } }, 'KRW-BTC', cfg0(), big), { b: -0.185, k: 'half', n: 19 }, '19줄 → 절반');
  assert.deepEqual(CB.cbPick({ m0: -0.37 }, 'KRW-BTC', cfg0(), big), { b: -0.185, k: 'half', n: 0 }, '크기별 없음 → 절반');
  assert.equal(CB.cbPick(m, 'KRW-BTC', cfg0({ baseBySize: 'off' }), big), null);
  assert.equal(CB.cbLabel('big', 25), '바탕(대형 n=25)'); assert.equal(CB.cbLabel('oth', 30), '바탕(그 외 n=30)'); assert.equal(CB.cbLabel('half', 3), '바탕 절반(자료 부족)');
  // 진짜 합의 셈: 비트코인 (대형 목록) · 몫 합 +0.20 + 바탕 −0.37 = −0.17 → 대형 바탕 +0.1 이면 +0.30
  const ns = CS.CS_STAFF.length, e = Array.from({ length: ns }, () => [-0.37, -0.37, -0.37]); e[0] = [-0.37, -0.37, -0.17];
  const model = { m0: -0.37, e, w: new Array(ns).fill(1), mb: { big: { n: 25, m0: 0.1 }, oth: { n: 30, m0: -0.6 } } };
  const b = [{ market: 'KRW-BTC', knn: 0.5, parts: {} }, { market: 'KRW-ZZZ', knn: 0.5, parts: {} }];
  const off = CS.csBoard(b, { m: model, cfg: cfg0({ baseBySize: 'off' }), use: ns }), on = CS.csBoard(b, { m: model, cfg: cfg0(), use: ns });
  assert.equal(off.get('KRW-BTC').ev, -0.17); assert.equal(off.get('KRW-BTC').bk, undefined, '끔 = 예전 그대로');
  assert.equal(on.get('KRW-BTC').ev, 0.3); assert.equal(on.get('KRW-BTC').bk, 'big'); assert.equal(on.get('KRW-BTC').bn, 25);
  assert.equal(on.get('KRW-ZZZ').ev, -0.4); assert.equal(on.get('KRW-ZZZ').bk, 'oth');
  // 카드 (폰도 같은 cnClean)
  const d = cnClean(cnRows([{ market: 'KRW-BTC', name: '비트코인', total: 5.4 }], on));
  const row = d.rows[0]; assert.equal(row.bk, 'big'); assert.equal(row.bn, 25);
  assert.equal(cnMath(row), '몫 합 +0.20 + 바탕(대형 n=25) +0.10 = +0.30');
  assert.equal(cnMath({ ...row, b: 0.1, ev: 0.6 }), '몫 합 +0.20 + 바탕(대형 n=25) +0.10 + 가점 +0.30 = +0.60', '🏅 가점(다른 작업)이 더해져도 식이 맞음');
  assert.equal(cnMath({ ...row, bk: 'half', bn: 3, b: -0.185, ev: 0.015 }), '몫 합 +0.20 + 바탕 절반(자료 부족) −0.18 = +0.01');
  assert.equal(cnMath({ ...cnClean({ rows: [{ ...row, bk: 'x' }] }).rows[0] }), '몫 합 +0.20 + 바탕 +0.10 = +0.30', '모르는 칸은 버림');
  // 배울 때 같이 저장 · 크기별 없는 예전 모델은 바로 다시 배움
  const t = read('app/js/tourney.js'); assert.match(t, /mb: cbTrain\(R, \{ lo: CS\.lo, hi: CS\.hi \}\)/); assert.match(t, /\(Array\.isArray\(m0\.e\) && !m0\.mb\)/);
});

test('⚙ strongBuy · baseBySize 네 곳 · 한 번 옮기기 · 💾 · 📋 · SW · README · 고정 파일 · 연결 · 폰', () => {
  for (const k of ['strongBuy', 'baseBySize']) {
    assert.equal(S.DEFAULT_SETTINGS[k], 'live', k);
    const f = U.FIELDS[k]; assert.equal(f[0], 'proof'); assert.ok(f[1].length <= 24, f[1]); assert.ok(f[2].length <= 40, f[2]);
    assert.match(read('app/index.html'), new RegExp(`<select name="${k}"><option value="live">[^<]+</option><option value="off">[^<]+</option></select>`));
    const ln = PB.pbLanes().find(l => l.id === k); assert.equal(ln.set, k); assert.equal(ln.state({ cfg: cfg0(), now: Date.now() }), 'live'); assert.equal(ln.state({ cfg: cfg0({ [k]: 'off' }), now: Date.now() }), 'off');
  }
  assert.equal(S.DEFAULT_SETTINGS.s4V1, 1);
  const m = read('app/js/main.js');
  assert.match(m, /for \(const k of \['strongBuy', 'baseBySize'\]\) if \(f\.elements\[k\]\) f\.elements\[k\]\.value = c\[k\] === 'off' \? 'off' : 'live'/);
  assert.match(m, /for \(const k of \['strongBuy', 'baseBySize'\]\) if \(f\.elements\[k\]\) c\[k\] = f\.elements\[k\]\.value === 'off' \? 'off' : 'live'/);
  const ls = new Map(), store = { getItem: k => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v) };
  ls.set('pt.settings', JSON.stringify({ mode: 'dry' })); assert.equal(S.s4Migrate(store), true); const v = JSON.parse(ls.get('pt.settings')); assert.deepEqual([v.strongBuy, v.baseBySize, v.s4V1], ['live', 'live', 1]);
  assert.equal(S.s4Migrate(store), false, '한 번만');
  ls.set('pt.settings', JSON.stringify({ strongBuy: 'off' })); S.s4Migrate(store); assert.equal(JSON.parse(ls.get('pt.settings')).strongBuy, 'off', '직접 고른 값 그대로');
  assert.deepEqual(S.s4FixS({ baseBySize: 'x' }), { baseBySize: 'live', strongBuy: 'live', s4V1: 1 }); assert.match(read('app/js/backup.js'), /if \(!\(o\.s4V1 >= 1\)\) s4FixS\(o\)/);
  assert.ok(B.LEVER_KEYS.includes('strong4St'));
  assert.match(read('app/sw.js'), /'js\/strong4\.js', 'js\/cnbase\.js'/);
  assert.match(read('app/README.md'), /\n## v228\.\w+ 💪 압도적 합의는 다인 관망이어도 삼 · 바탕 대형\/그 외 따로/);
  for (const f2 of ['app/js/strong4.js', 'app/js/cnbase.js']) assert.doesNotMatch(read(f2), /claude|opus|sonnet|haiku|fable/i, f2);
  assert.match(read('app/js/engine.js').trimEnd(), /installSp\(Engine\);$/);
  for (const f2 of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js', 'app/js/exitx.js', 'app/js/labhr.js']) assert.ok(!/strong4|strongBuy|baseBySize|cnbase|\.s4\b/.test(read(f2)), f2);
  assert.match(read('app/js/simpass.js'), /import\('\.\/strong4\.js'\)\.then\(m => m\.s4Install\(Engine\)\)/);
  assert.match(read('app/js/agents.js'), /const s4 = s4Dain\(\{ z, dp, top, pick, cfg: ctx\.cfg, io, hv: top\.hv \}\);/);
  // 폰: 서버 요약 → 같은 한 줄
  const x = M.s4In(JSON.parse(JSON.stringify({ ph: 'live', d: 2, n: 5, tn: 3, tw: 2, ts: 0.42, junk: '<b>' })));
  assert.deepEqual(x, { ph: 'live', d: 2, n: 5, tn: 3, tw: 2, ts: 0.42 });
  assert.equal(M.s4Line(x), '💪 압도적 합의 매수 오늘 2 · 성적 3건 2승 합 +0.42%');
  assert.equal(M.s4Line(M.s4In({ ph: 'off' })), '💪 압도적 합의 매수 오늘 0 · 성적 아직 없음 · ⚙ 끔');
  assert.match(M.s4Card(x), /^<p class="note">💪 압도적 합의 매수 오늘 2/);
  assert.match(read('app/js/srvhost.js'), /s4: \(\(\) => \{ try \{ return s4Sum\(cfg, now, \{ trades \}\); \}/);
  assert.match(read('app/js/viewer.js'), /st\.s4 = s4In\(M\.s4\) \|\| undefined;/);
  assert.match(m, /mfCard\(mfNow\(true\)\) \+ s4Card\(s4Now\(\)\)/);
});

// 🔀 합치기: 🤝 바탕 크기별(여기) + 🏅 점수 가산(wt-bonus) → 합의 기대 = 몫 합 + 새 바탕 + 가산 (식은 한 번)
test('합치기: 화면 사례 비트코인 5.4점 → 몫 합 +0.20 + 바탕(대형) + 🏅 +0.30 · 자료 부족이면 절반 바탕 + 🏅 · 💪 도 그대로', async () => {
  const SBm = await import('../../app/js/scorebonus.js');
  S.save(SBm.SB.st, {});
  const ns = CS.CS_STAFF.length, e = Array.from({ length: ns }, () => [-0.37, -0.37, -0.37]); e[0] = [-0.37, -0.37, -0.17];
  const run = mb => {
    const model = { m0: -0.37, e, w: new Array(ns).fill(1), ...(mb ? { mb } : {}) };
    const board = [{ market: 'KRW-BTC', name: '비트코인', total: 5.4, knn: 0.5, parts: {} }];
    const cns = CS.csBoard(board, { m: model, cfg: cfg0(), use: ns });
    for (const b of board) { const c = cns.get(b.market); b.cn = c.ev; b.cnK = c.k; }
    SBm.sbApply(board, cns, cfg0(), { trades: [], bands: {} });
    return { b: board[0], row: cnClean(cnRows(board, cns)).rows[0] };
  };
  const a = run({ big: { n: 25, m0: 0.1 }, oth: { n: 30, m0: -0.6 } });
  assert.equal(a.b.cn, 0.6, '+0.20 + 0.10 + 0.30');
  assert.equal(cnMath(a.row), '몫 합 +0.20 + 바탕(대형 n=25) +0.10 + 🏅 점수 가산 +0.30 (고정) = +0.60');
  const h = run(null);
  assert.equal(h.b.cn, 0.315, '+0.20 − 0.185 + 0.30');
  assert.equal(cnMath(h.row), '몫 합 +0.20 + 바탕 절반(자료 부족) −0.18 + 🏅 점수 가산 +0.30 (고정) = +0.32');
  assert.equal(M.s4Votes(btcRow({ cn: h.b.cn })).ok, true, '💪 는 표·점수로만 (합의 값과 상관없음)');
  S.save(SBm.SB.st, {});
});

test('🎚 v228.210 압도적 합의엔 확신도 문턱 없음: 말도 막음도 없음 · 보통 후보는 그대로', () => {
  const said = [], ui = { say: (w, t) => said.push(t) };
  class X { v196Pre() { this.ui.say('GUARD', '🎚 비트코인: 확신도 35 < 문턱 60 → 승우가 사자고 해도 안 삽니다'); this.ui.say('GUARD', '다른 말'); this.nmArmFrom(); return this.r || 'lowconf'; } nmArmFrom() { this.arm = (this.arm || 0) + 1; } }
  M.s4Install(X); const x = Object.assign(new X(), { cfg: {}, ui });
  assert.equal(x.v196Pre({ s4: 1 }), ''); assert.deepEqual(said, ['다른 말']); assert.equal(x.ui, ui); assert.equal(x.arm, undefined);
  x.r = 'rdrop'; assert.equal(x.v196Pre({ s4: 1 }), 'rdrop', '진짜 하락은 그대로 막음'); x.r = '';
  said.length = 0; assert.equal(x.v196Pre({}), 'lowconf'); assert.equal(said.length, 2); assert.equal(x.arm, 1);
});
