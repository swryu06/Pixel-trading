// v159 ⭐ 가산점 스위치 하나로: 가산점이 꺼지면(⭐ 점수대 성적이 기준 근처보다 못함 · ⚙ 끔)
//  📊 ⭐ 전액 크기 · ⭐ 2등 추가 매수 · 🔁 재회의 · 🚩 선발대도 같이 쉼. ⭐ 성적이 돌아오면 다시 켜짐
import test from 'node:test';
import assert from 'node:assert/strict';
import * as J from '../../app/js/journal.js';
import { save, DEFAULT_SETTINGS } from '../../app/js/store.js';
import { runResearch, scoreNeed } from '../../app/js/agents.js';

// 점수판 채점 기록 (TEAM): 기준 2점, ⭐ = 4점(기준 +2), 기준 근처 = 2.5점. xr = 규칙대로 팔았으면(비용 뺌)
const P = (total, ret, xr) => ({ src: 'TEAM', verdict: 'BUY', total, need: 2, ret, ...(xr != null ? { xr } : {}), market: 'KRW-Z', at: '', horizonH: 1 });
// ⭐ 점수대가 마이너스 (폰 기록처럼) → 가산점 자동 꺼짐
const BAD = [...Array(30)].map(() => P(4, -0.54, -0.3)).concat([...Array(20)].map(() => P(2.5, -0.12, -0.1)));
// ⭐ 점수대가 기준 근처보다 나음 → 켜짐
const GOOD = [...Array(30)].map(() => P(4, 0.5, 0.3)).concat([...Array(20)].map(() => P(2.5, 0.1, 0.05)));
const cfg0 = { ...DEFAULT_SETTINGS };
// 📏 v169: ⭐가 한 번 꺼지면(잠금) 새 날짜로 다시 증명된 뒤에만 켜짐 → 기록을 바꿔 끼우는 시험은 그때마다 잠금도 비움 (잠금 자체는 scorebar.test.mjs)
const put = rows => { save('preds', rows); save('scoreBar', {}); };

(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('⭐ 기록 준비: 폰 기록 모양(⭐ −0.54% · 기준 근처 −0.12%)이면 꺼짐, ⭐가 나으면 켜짐', () => {
  const phone = [...Array(380)].map(() => P(1, -0.03)).concat([...Array(144)].map(() => P(2.5, -0.12)), [...Array(76)].map(() => P(4, -0.54)));
  assert.equal(J.scoreBands(cfg0, 600, phone).off, true);
  assert.equal(J.scoreBands(cfg0, 600, BAD).off, true);
  assert.equal(J.scoreBands(cfg0, 600, GOOD).off, false);
  put(BAD); assert.equal(J.strongOn(cfg0), false);
  put(GOOD); assert.equal(J.strongOn(cfg0), true); assert.equal(J.strongOn({ ...cfg0, strongBonus: false }), false);
  put([]);
});

async function engine({ px = 1000 } = {}) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, dipWait: true, confirmEntry: false, minSizePct: 0, splitBuy: false, btcGuard: false, strongBonus: true, scoreSize: true, reMeet: true, scout: true });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.reMeet = null; e.st.reMeetDone = {};
  e.st.day.trades = 0; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.api = {
    markets: async () => [{ market: 'KRW-AAA' }], ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: px, acc_trade_price: 0, signed_change_rate: 0, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })),
    candles: async () => [], orderbook: async () => [], warnings: async () => [],
  };
  return { e, said };
}
const res = (o = {}) => ({
  market: 'KRW-AAA', name: '에이', regime: 'risk_on', decision: 'BUY',
  pick: { market: 'KRW-AAA', name: '에이', seenAt: Date.now(), ticker: { price: 1000 }, sim: { atr5: 0.4, stopPct: 0.7, weather: { tier: 'clear', mult: 1, word: '맑음', pctile: 20, hours: 70 } }, sf: { m5: { atrPct: 0.4 } }, f: { atrPct: 1 } },
  plan: { stop_price: 993, target_price: 1012 }, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: 90 },
  zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {}, ...o,
});

test('📊 점수별 크기: 가산점 켜짐이면 ⭐만 평소 크기 · 꺼짐(자동·⚙)이면 ⭐도 절반이라 크기 차이 없음', async () => {
  const need = scoreNeed('risk_on');
  const buy = async (total, rows, o = {}) => { put(rows); const { e, said } = await engine(); Object.assign(e.cfg, o); await e.propose(res({ board: [{ market: 'KRW-AAA', total }] })); return { krw: e.st.positions[0]?.cost ?? 0, said }; };
  try {
    // 켜짐: 예전 그대로 (⭐ 평소, ⭐ 미만 절반)
    const onStar = await buy(need + 2, GOOD), onMid = await buy(need + 0.5, GOOD);
    assert.ok(onStar.krw > 0, onStar.said.join(' / '));
    assert.ok(Math.abs(onMid.krw / onStar.krw - 0.5) < 0.02, `${onMid.krw} / ${onStar.krw}`);
    assert.ok(!onStar.said.some(t => /가산점 꺼짐/.test(t)));
    // 자동 꺼짐: ⭐도 절반 → ⭐ 미만과 같은 크기, 켜졌을 때보다 크지 않음
    const offStar = await buy(need + 2, BAD), offMid = await buy(need + 0.5, BAD);
    assert.ok(Math.abs(offStar.krw / onStar.krw - 0.5) < 0.02, `${offStar.krw} / ${onStar.krw}`);
    assert.ok(Math.abs(offStar.krw - offMid.krw) / offMid.krw < 0.02, `${offStar.krw} vs ${offMid.krw}`);
    assert.ok(offStar.said.some(t => /⭐ 점수 .*점이지만 ⭐ 점수대 성적이 안 좋아 가산점 꺼짐 → 크기 차이 없이 ×0.5/.test(t)), offStar.said.join(' / '));
    // ⚙ 끔도 같음
    const manual = await buy(need + 2, GOOD, { strongBonus: false });
    assert.ok(Math.abs(manual.krw / onStar.krw - 0.5) < 0.02, `${manual.krw} / ${onStar.krw}`);
    assert.ok(manual.said.some(t => /⚙에서 가산점을 꺼서 크기 차이 없이 ×0.5/.test(t)));
    // 📊 점수별 크기 자체를 끄면 예전처럼 평소 크기
    const noSize = await buy(need + 2, BAD, { scoreSize: false });
    assert.ok(Math.abs(noSize.krw - onStar.krw) / onStar.krw < 0.02, `${noSize.krw} vs ${onStar.krw}`);
  } finally { put([]); }
});

test('🔁 재회의: 가산점 꺼짐(자동·⚙)이면 재회의 대상 아님 · 예약 안 함 / 켜짐이면 예전 그대로', async () => {
  const need = scoreNeed('risk_on');
  const r = () => ({ regime: 'risk_on', market: 'KRW-A', board: [{ market: 'KRW-A', name: '에이', total: need + 2 }], zen: { verdict: 'HOLD' }, ace: { decision: 'HOLD', confidence: 60 } });
  try {
    put(GOOD);
    let { e } = await engine(); e.via = 'meet';
    assert.equal(e.willReMeet('KRW-A', need + 2, need), true);
    e.planReMeet(r(), 'zen'); assert.equal(e.st.reMeet?.market, 'KRW-A');
    put(BAD);
    ({ e } = await engine()); e.via = 'meet';
    assert.equal(e.willReMeet('KRW-A', need + 2, need), false);
    e.st.waits = [{ market: 'KRW-A', kind: 'breakout' }];
    e.planReMeet(r(), 'zen'); assert.equal(e.st.reMeet, null);
    assert.deepEqual(e.st.waits.map(w => w.market), ['KRW-A']); // 재회의를 안 잡으니 대기 작전도 그대로
    put(GOOD);
    ({ e } = await engine()); e.via = 'meet'; e.cfg.strongBonus = false;
    assert.equal(e.willReMeet('KRW-A', need + 2, need), false);
    e.planReMeet(r(), 'zen'); assert.equal(e.st.reMeet, null);
  } finally { put([]); }
});

test('🚩 선발대(엔진): 가산점 꺼짐이면 조건이 맞아도 안 삼 / 켜짐이면 삼', async () => {
  const pick = () => ({ market: 'KRW-A', name: '에이', ticker: { price: 1000 }, seenAt: Date.now(), tape: { buyPct: 91, paceX: 2.2 }, sim: { stopPct: 0.8, targetPct: 1.6, atr5: 0.5 }, f: {} });
  const prep = e => { Object.assign(e.cfg, { capitalKRW: 1e6, maxOpen: 2, maxTradesPerDay: 4 }); e.st.day.startEquity = 1e6; e.st.day.aiKRW = 0; };
  try {
    put(BAD);
    let { e } = await engine(); prep(e);
    assert.equal(await e.scout(pick(), 4, 2), null);
    assert.equal(e.st.positions.length, 0); assert.equal(e.st.day.trades, 0);
    put(GOOD);
    ({ e } = await engine()); prep(e); e.cfg.strongBonus = false;
    assert.equal(await e.scout(pick(), 4, 2), null);
    assert.equal(e.st.positions.length, 0);
    ({ e } = await engine()); prep(e);
    const s = await e.scout(pick(), 4, 2);
    assert.ok(s && s.krw > 5000); assert.equal(e.st.positions[0].scout, true);
  } finally { put([]); }
});

// 회의(가짜 AI): 후보 둘 다 ⭐ 점수
const mk = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, sf: { m5: { atrPct: 0.4 } }, q: 0, sim: null, book: null });
const PICKS = [mk('KRW-AAA', '에이', 1000), mk('KRW-BBB', '비비', 2000)];
function fakeLLM(script) {
  const calls = [];
  return {
    calls,
    async ask({ who }) {
      calls.push(who);
      const items = PICKS.map(p => ({ market: p.market, score: 3, view: '좋음', evidence: ['근거 1'] }));
      let j;
      if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
      else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
      else if (who === 'BULL' || who === 'BEAR') return { text: `${who} 의견`, json: null };
      else j = script[who].shift();
      return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
    },
  };
}
const ctx = (cfg, extra) => ({
  cfg: { ...DEFAULT_SETTINGS, aceMore: 'off' /* 👔 v228.111 승우 매수 늘리기 끔 = 예전 시험 */, stfPlan: 'off', codeCrew: false, relayUrl: '', strongFast: false, ...cfg }, snap: { picks: PICKS.map(p => ({ ...p })), market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-20', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, ...extra,
});
const io = () => { const said = []; return { said, say: (a, t) => said.push([a, t]), busy() {}, note() {}, recall: () => [] }; };
const ZEN = verdict => ({ verdict, conviction: 60, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: verdict === 'BUY' ? [] : ['sell_pressure'] });
const PLAN = { stop_price: 1900, target_price: 2100, size_pct: 50, rationale: '', summary: '' };
const GUARD = { aggressive: '', neutral: '', conservative: '', premortem: '부검', approve: true, size_multiplier: 1, summary: '' };
const ACE = { decision: 'BUY', confidence: 70, summary: '산다' };

test('🚩 선발대(회의): ctx.strongOn === false 면 ⭐ 점수여도 선발대를 안 부름 / 켜짐이면 부름', async () => {
  for (const on of [false, true]) {
    const called = [];
    const llm = fakeLLM({ ZEN: [ZEN('AVOID')] });
    const r = await runResearch(llm, ctx({ style: 'scalp', maxReview: 1 }, { strongOn: on, scout: async (pick, total, need) => { called.push([pick.market, total, need]); return null; } }), io());
    assert.ok(r.board[0].total >= scoreNeed(r.regime) + J.STRONG.margin, `1등 점수 ${r.board[0].total}`);
    assert.equal(called.length, on ? 1 : 0, `strongOn ${on}: 선발대 ${called.length}번`);
  }
});

test('⭐ 2등 추가 매수: ctx.strongOn === false 면 2등은 심사 안 함(AI 0원) + 카드에 이유 / 켜짐이면 심사', async () => {
  // 꺼짐: 1등만 심사, 2등은 AI 안 부름 (대본은 2등 몫까지 넉넉히: 부르면 호출 수로 드러남)
  const two = () => fakeLLM({ ZEN: [ZEN('BUY'), ZEN('BUY')], BLITZ: [PLAN, PLAN], GUARD: [GUARD, GUARD], ACE: [{ ...ACE }, { ...ACE }] });
  let llm = two();
  let o = io();
  let r = await runResearch(llm, ctx({ style: 'swing' }, { strongOn: false, extraOk: () => true }), o);
  assert.equal(r.market, 'KRW-AAA'); assert.equal(r.decision, 'BUY');
  assert.equal(llm.calls.filter(c => c === 'ZEN').length, 1);
  assert.equal(llm.calls.filter(c => c === 'ACE').length, 1);
  assert.equal(r.extras.length, 0);
  assert.equal(r.notes['KRW-BBB'], '심사 안 함: ⭐ 추가 매수 쉬는 중 (⭐ 점수대 성적이 안 좋아 가산점 꺼짐)');
  assert.ok(!o.said.some(([, t]) => /추가 매수 후보/.test(t)));
  // ⚙ 끔이면 이유가 ⚙
  llm = two();
  r = await runResearch(llm, ctx({ style: 'swing', strongBonus: false }, { strongOn: false, extraOk: () => true }), io());
  assert.equal(llm.calls.filter(c => c === 'ZEN').length, 1);
  assert.equal(r.extras.length, 0); assert.match(r.notes['KRW-BBB'], /⭐ 추가 매수 쉬는 중 \(⚙에서 가산점 꺼짐\)/);
  // 켜짐: 예전처럼 2등도 같은 기준으로 심사 → 추가 매수
  llm = two();
  o = io();
  r = await runResearch(llm, ctx({ style: 'swing' }, { strongOn: true, extraOk: () => true }), o);
  assert.equal(llm.calls.filter(c => c === 'ZEN').length, 2);
  assert.equal(r.extras.length, 1); assert.equal(r.extras[0].market, 'KRW-BBB');
  assert.ok(o.said.some(([, t]) => /추가 매수 후보/.test(t)));
});

// ── v159 검증 뒤 고친 것 ─────────────────────────────────────────────
import { readFileSync } from 'node:fs';
import { waitOf, breakoutOf } from '../../app/js/agents.js';

test('📊 대기 작전으로 살 때도 회의 점수대로 크기: ⏱ 늦은 재진입 · ⭐ 추가 매수 재진입(×0.7)이 바로 산 것과 같은 규칙', async () => {
  const need = scoreNeed('risk_on');
  // 회의 중 +1.5% 올라 'latewait' → 회의 가격으로 돌아오면 작전으로 삼 (scalpGo, 승우 결재 받은 가격)
  const late = async (total, rows, o = {}) => {
    put(rows);
    const { e, said } = await engine({ px: 1015 });
    const tag = await e.propose(res({ board: [{ market: 'KRW-AAA', total }], ...o }));
    assert.equal(tag, 'latewait');
    const w = e.st.waits[0];
    e.api.ticker = async m => [].concat(m).map(x => ({ market: x, trade_price: 1000, acc_trade_price: 0, signed_change_rate: 0, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() }));
    said.length = 0;
    await e.scalpGo(w, res().pick);
    return { w, krw: e.st.positions[0]?.cost ?? 0, said };
  };
  try {
    const onStar = await late(need + 2, GOOD);
    assert.ok(onStar.krw > 0, onStar.said.join(' / '));
    // ⭐ 가산점 꺼짐: 재진입도 ×0.5 (예전엔 점수표가 없어 평소 크기로 샀음)
    const offStar = await late(need + 2, BAD);
    assert.ok(Math.abs(offStar.krw / onStar.krw - 0.5) < 0.02, `${offStar.krw} / ${onStar.krw}`);
    assert.ok(offStar.said.some(t => /크기 차이 없이 ×0\.5/.test(t)), offStar.said.join(' / '));
    assert.equal(onStar.w.meetTotal, need + 2, '작전에 회의 점수가 남음');
    // ⭐ 미만은 켜짐이어도 ×0.5 (바로 샀을 때와 같음)
    const onMid = await late(need + 0.5, GOOD);
    assert.ok(Math.abs(onMid.krw / onStar.krw - 0.5) < 0.02, `${onMid.krw} / ${onStar.krw}`);
    // ⭐ 추가 매수가 늦어 재진입하면 ×0.7 그대로 (예전엔 빠져서 평소 크기)
    const extra = await late(need + 2, GOOD, { extra: true, sizeX: 0.7 });
    assert.equal(extra.w.sizeX, 0.7);
    assert.ok(Math.abs(extra.krw / onStar.krw - 0.7) < 0.02, `${extra.krw} / ${onStar.krw}`);
  } finally { put([]); }
});

test('📊 회의가 만든 눌림·돌파 작전에도 회의 점수가 남음 (작전 가격에 와서 살 때 같은 크기 규칙)', async () => {
  const out = { market: 'KRW-A', name: '에이', regime: 'risk_on', board: [{ market: 'KRW-B', total: 9 }, { market: 'KRW-A', total: 3.7 }], pick: { ticker: { price: 1000 }, sf: { m5: { atrPct: 0.4 } } }, zen: {}, debate: [], analysts: {} };
  assert.equal(waitOf(995, out, 'BLITZ', Date.now(), true).meetTotal, 3.7);
  assert.equal(breakoutOf(1005, out, 'BLITZ').meetTotal, 3.7);
  assert.equal(waitOf(995, { ...out, board: [] }, 'BLITZ', Date.now(), true).meetTotal, undefined);
  // 엔진: 작전 체결(scalpGo) 때 회의 점수로 📊 적용 — ⭐ 가산점 꺼짐이면 ⭐ 작전도 절반
  const need = scoreNeed('risk_on');
  const fill = async (rows, meetTotal) => {
    put(rows);
    const { e } = await engine();
    const w = { ...waitOf(995, { ...out, market: 'KRW-AAA', board: [{ market: 'KRW-AAA', total: meetTotal }], guardMult: 1, ace: { confidence: 90 } }, 'BLITZ', Date.now(), true), approved: true };
    await e.scalpGo(w, res().pick);
    return e.st.positions[0]?.cost ?? 0;
  };
  try {
    const on = await fill(GOOD, need + 2), off = await fill(BAD, need + 2);
    assert.ok(on > 0);
    assert.ok(Math.abs(off / on - 0.5) < 0.02, `${off} / ${on}`);
  } finally { put([]); }
});

test('⭐ 빠른 길 문구: ⭐ 기록이 15건 전이라 켜져 있을 때도 맞는 말만 (기록이 좋다고 주장하지 않음)', async () => {
  // 폰에서 막 깔았거나 기록 초기화: ⭐ 14건이 −1% 여도 아직 판단 전이라 켜짐
  const few = [...Array(14)].map(() => P(4, -1)).concat([...Array(40)].map(() => P(2.5, 0.4)));
  assert.equal(J.scoreBands(cfg0, 600, few).off, false);
  const R = { view: 'v', key_risk: 'k', approve: true, risk_codes: [], risk_evidence: '', size_multiplier: 1 };
  const llm = fakeLLM({ BLITZ: [PLAN], AGGR: [R], NEUT: [R], CONS: [R], ACE: [{ ...ACE }] });
  const o = io();
  const r = await runResearch(llm, ctx({ style: 'swing', strongFast: true }, { strongOn: true }), o);
  assert.equal(r.zen.skipped, true);
  assert.doesNotMatch(r.zen.thesis, /기록상|못하지 않/);
  assert.match(r.zen.thesis, /⭐ 가산점 켜짐/);
  const line = o.said.find(([a, t]) => a === 'ZEN' && /바로 갑니다/.test(t))?.[1] || '';
  assert.match(line, /⭐ 가산점이 켜져 있어서/);
  assert.doesNotMatch(line, /성적이|못하지 않/);
});

test('⚙·카드 문구: 타이밍 맛보기도 ⭐ 가산점 따라감 · ⭐ 카드에 "마이너스이면 꺼짐" 조건', () => {
  const html = readFileSync(new URL('../../app/index.html', import.meta.url), 'utf8');
  const opt = name => html.match(new RegExp(`name="${name}"><option value="true">([^<]*)</option>`))?.[1] || '';
  for (const k of ['timingProbe', 'scout', 'reMeet', 'strongFast']) assert.match(opt(k), /⭐ 가산점 켜졌을 때만/, k);
  const card = html.match(/<h2>⭐ 점수대별 실제 수익[^]*?<\/p>/)?.[0] || '';
  assert.match(card, /마이너스이거나 기준 근처보다 못하면/);
  assert.match(card, /플러스이고 기준 근처보다 나아지면 다시 켭니다/);
});

test('⭐ 카드 가산점 줄: ⚙ 끔이면 "꺼짐"을 한 번만 · 자동 꺼짐이면 이유 + 쉬는 기능 · 켜짐이면 이유만', () => {
  try {
    put(GOOD);
    const man = J.starLines({ ...cfg0, strongBonus: false });
    assert.equal(man.length, 1);
    assert.equal(man.join(' ').match(/꺼짐/g).length, 1, man.join(' / '));
    assert.match(man[0], /⚙/); assert.match(man[0], /빠른 길·전액 크기·2등 추가 매수·재회의·선발대/);
    const on = J.starLines(cfg0);
    assert.deepEqual(on, [J.scoreBands(cfg0).why]); assert.match(on[0], /가산점 유지/);
    put(BAD);
    const auto = J.starLines(cfg0);
    assert.equal(auto.length, 2); assert.match(auto[0], /가산점 자동 꺼짐/); assert.match(auto[1], /자동으로 다시 켜짐/);
  } finally { put([]); }
});

test('🔁 예약된 재회의: 때가 됐을 때 ⭐ 가산점이 꺼져 있으면 열지 않고 접음 / 켜져 있으면 엶', async () => {
  const run = async (rows, o = {}) => {
    put(rows);
    const { e } = await engine(); Object.assign(e.cfg, o);
    const met = [], logs = [];
    e.earlyMeet = async ev => { met.push(ev); };
    e.log = t => logs.push(t);
    e.st.reMeet = { market: 'KRW-A', name: '에이', total: 4, need: 2, why: '판정 관망', at: Date.now() - 1000 };
    return { out: await e.dueReMeet(), met, logs, left: e.st.reMeet };
  };
  try {
    const off = await run(BAD);
    assert.equal(off.out, 'staroff'); assert.equal(off.met.length, 0); assert.equal(off.left, null);
    assert.ok(off.logs.some(t => /⭐ 가산점이 꺼져 접습니다/.test(t)), off.logs.join(' / '));
    const man = await run(GOOD, { strongBonus: false });
    assert.equal(man.out, 'staroff'); assert.equal(man.met.length, 0);
    const on = await run(GOOD);
    assert.equal(on.out, 'meet'); assert.equal(on.met.length, 1); assert.equal(on.met[0].kind, 'remeet'); assert.equal(on.left, null);
  } finally { put([]); }
});

test('🏢 엔진이 회의에 넘기는 strongOn 은 늘 진짜 true/false (⭐ 성적·⚙ 따라)', async () => {
  const snap = { scalpRef: true, picks: [], market: {} };
  try {
    put(BAD);
    let { e } = await engine();
    let c = e.meetCtx(snap, e.ph());
    assert.equal(c.strongOn, false);
    assert.equal(typeof c.willReMeet, 'function');
    put(GOOD);
    ({ e } = await engine());
    c = e.meetCtx(snap, e.ph());
    assert.equal(c.strongOn, true);
    e.cfg.strongBonus = false;
    assert.equal(e.meetCtx(snap, e.ph()).strongOn, false);
  } finally { put([]); }
});

test('💾 채점 도중(봉 받는 사이) 회의가 남긴 점수판 예측이 채점 저장에 덮여 사라지지 않음', async () => {
  const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  const at = Math.floor((Date.now() - 2 * 3600e3) / 1000) * 1000, t = at + 3600e3;
  put([{ src: 'TEAM', market: 'KRW-A', at: new Date(at).toISOString(), price: 100, verdict: 'BUY', total: 4, need: 2, horizonH: 1, ret: null, hit: null }]);
  const api = { candles: async () => { await new Promise(r => setTimeout(r, 30)); return [{ candle_date_time_kst: kst(t), trade_price: 101, opening_price: 100, high_price: 101, low_price: 100 }]; } };
  try {
    const p = J.scorePredictions(api, cfg0);
    await new Promise(r => setTimeout(r, 5));
    J.recordPrediction({ at: new Date().toISOString(), market: 'KRW-B', name: '비', price: 1, verdict: 'BUY', total: 4, need: 2, src: 'TEAM', horizonH: 1 });
    assert.equal(await p, 1);
    const ps = J.preds();
    assert.deepEqual(ps.map(x => x.market), ['KRW-A', 'KRW-B']);
    assert.equal(ps[0].ret, 1, '채점 결과는 저장됨');
    assert.equal(ps[1].ret, null, '새 예측은 그대로 (다음 채점 차례)');
  } finally { put([]); }
});
