// 2순위 재심사 · 눌림 대기 (가짜 AI로)
import test from 'node:test';
import assert from 'node:assert/strict';
import { runResearch, waitOf, passes } from '../../app/js/agents.js';
import { DEFAULT_SETTINGS } from '../../app/js/store.js';

const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null });
const PICKS = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000)];

function fakeLLM(script) {
  const calls = [];
  return {
    calls,
    async ask({ who, schema }) {
      calls.push(who);
      const items = PICKS.map(p => ({ market: p.market, score: p.market === 'KRW-AAA' ? 2 : 1.5, view: '좋음', evidence: ['근거'] }));
      let j;
      if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
      else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
      else if (who === 'BULL' || who === 'BEAR') return { text: `${who} 의견`, json: null };
      else j = script[who].shift();
      return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
    },
  };
}
const ctx = extra => ({
  cfg: { ...DEFAULT_SETTINGS, relayUrl: '' }, snap: { picks: PICKS, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-17', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }),
  needConf: 65, ...extra,
});
const io = () => { const said = []; return { said, say: (a, t) => said.push([a, t]), busy() {}, note() {}, recall: () => [] }; };
const ZEN = (verdict, wait = 0) => ({ verdict, conviction: 60, thesis: '논리', key_evidence: [], invalidation: '무효', wait_price: wait, summary: '판정' });
const PLAN = { stop_price: 1900, target_price: 2100, size_pct: 50, rationale: '', summary: '' };
const GUARD = { aggressive: '', neutral: '', conservative: '', premortem: '부검', approve: true, size_multiplier: 1, summary: '' };

test('1순위가 ZEN에서 멈추면 2순위를 같은 기준으로 심사하고, 1순위는 눌림 대기로 남김', async () => {
  const llm = fakeLLM({ ZEN: [ZEN('HOLD', 990), ZEN('BUY')], BLITZ: [PLAN], GUARD: [GUARD], ACE: [{ decision: 'BUY', confidence: 70, wait_price: 0, summary: '산다' }] });
  const o = io();
  const r = await runResearch(llm, ctx(), o);
  assert.equal(r.market, 'KRW-BBB');
  assert.equal(r.decision, 'BUY');
  assert.equal(r.others.length, 1);
  assert.equal(r.others[0].market, 'KRW-AAA');
  assert.equal(r.waits.length, 1);
  assert.equal(r.waits[0].entry, 990);
  assert.equal(r.waits[0].by, 'ZEN');
  assert.ok(o.said.some(([, t]) => /2순위 비비/.test(t)));
  assert.equal(llm.calls.filter(c => c === 'ZEN').length, 2);
});

test('1순위가 통과하면 2순위는 심사하지 않음 (AI 비용 그대로)', async () => {
  const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], GUARD: [GUARD], ACE: [{ decision: 'BUY', confidence: 70, wait_price: 0, summary: '산다' }] });
  const r = await runResearch(llm, ctx(), io());
  assert.equal(r.market, 'KRW-AAA');
  assert.equal(r.others.length, 0);
  assert.equal(llm.calls.filter(c => c === 'ZEN').length, 1);
});

test('secondLook 끄면 1순위만', async () => {
  const llm = fakeLLM({ ZEN: [ZEN('AVOID')] });
  const c = ctx(); c.cfg.secondLook = false;
  const r = await runResearch(llm, c, io());
  assert.equal(r.decision, 'AVOID');
  assert.equal(r.waits.length, 0);
});

test('waitOf: 현재가보다 낮고 한 시간 안에 닿을 만한 거리만', () => {
  const out = { market: 'KRW-AAA', name: '에이', pick: PICKS[0], analysts: {}, debate: [] };
  assert.equal(waitOf(0, out, 'ZEN'), null);
  assert.equal(waitOf(1000, out, 'ZEN'), null);      // 지금 가격
  assert.equal(waitOf(1010, out, 'ZEN'), null);      // 더 비쌈
  assert.equal(waitOf(900, out, 'ZEN'), null);       // -10%: 너무 멂 (ATR 1% → 최대 3%)
  assert.equal(waitOf(999, out, 'ZEN'), null);       // -0.1%: 너무 가까움
  const w = waitOf(985, out, 'ACE', 0);
  assert.equal(w.dropPct, 1.5);
  assert.equal(w.expiresAt, 60 * 60e3);
});

test('passes: 확신이 맛보기 폭 안이면 제안 가능', () => {
  const c = ctx();
  assert.equal(passes({ decision: 'BUY', ace: { confidence: 56 } }, c), true);   // 65-10
  assert.equal(passes({ decision: 'BUY', ace: { confidence: 54 } }, c), false);
  assert.equal(passes({ decision: 'HOLD', ace: { confidence: 90 } }, c), false);
});
