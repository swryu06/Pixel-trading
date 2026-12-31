// 🔧 v183 검사 결과 반영: 🪟 이어받기 전 옛 보유로 안 팖 · 이어받으면 ⚙ 설정도 다시 읽음 · 승인 때 관문 다시 봄 · 🚦 거른 뒤 2순위 경계선 · 📰 AI 코인 표시 · 🔁 복구 keyVer
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const J = await import('../../app/js/journal.js');
const N = await import('../../app/js/news.js');
const { runResearch } = await import('../../app/js/agents.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

async function engine(px = 1000, cfg = {}) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push(t) : k === 'log' ? (a, t) => said.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, driftWait: false, waitEntry: false, confirmEntry: false, chaseWait: false, autopsy: false, splitBuy: false, strongExit: false, exitPick: false, dangerSize: false, agreeSize: false, ...cfg });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.api = {
    ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: px, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })),
    candles: async () => [], orderbook: async () => [], warnings: async () => [],
  };
  return { e, said };
}
const pos0 = (id, m) => ({ id, market: m, name: m.slice(4), qty: 1, entry: 1000, cost: 1000, stop: 990, target: 1100, openedAt: Date.now(), mode: 'dry', scalp: true });

test('🪟 이어받은 순간(다음 점검 전): 빠른 감시·실시간 시세·매도가 옛 보유로 팔지 않고 먼저 폰에서 다시 읽음', async () => {
  S.storeIssue.bigHold = ''; S.save('journal', []);
  const { e } = await engine(900); // 손절선 990 아래
  try {
    S.save('state', { ...e.st, positions: [pos0('a', 'KRW-BTC'), pos0('b', 'KRW-ETH')] });
    S.storeIssue.bigHold = 'ro';
    assert.equal(e.roTick(), true); assert.equal(e.st.positions.length, 2);
    const old = e.st.positions.slice();
    // 주인 창이 둘 다 팔고 새로 SOL 을 사고 닫힘 (이 창은 아직 점검 전)
    S.storeIssue.bigHold = '';
    S.saveState({ ...e.st, positions: [{ ...pos0('c', 'KRW-SOL'), stop: 500 }] });
    e.st.positions = old; // 얼어 있던 창: 옛 보유
    e.onLive('KRW-BTC', 900);
    await new Promise(r => setTimeout(r, 20));
    assert.equal(J.trades().length, 0, '실시간 시세로 옛 BTC 안 팖');
    assert.deepEqual(e.st.positions.map(p => p.id), ['c'], '보유를 폰에서 다시 읽음');
    assert.equal(e.roOn, false);
    // 매도 직접 부름: 옛 포지션 객체는 다시 읽은 보유에 없음 → 안 팖
    await e.close(old[0], 'stop', 900);
    assert.equal(J.trades().length, 0);
    assert.deepEqual(S.state().positions.map(p => p.id), ['c'], '옛 목록으로 덮어쓰지 않음');
  } finally { S.storeIssue.bigHold = ''; }
  // fastStop 도 같은 길
  const b = await engine(900);
  try {
    S.save('state', { ...b.e.st, positions: [pos0('a', 'KRW-BTC')] }); S.storeIssue.bigHold = 'ro'; b.e.roTick();
    const old = b.e.st.positions.slice();
    S.storeIssue.bigHold = ''; S.saveState({ ...b.e.st, positions: [] }); b.e.st.positions = old;
    await b.e.fastStop();
    assert.equal(J.trades().length, 0); assert.equal(b.e.st.positions.length, 0); assert.equal(b.e.roOn, false);
  } finally { S.storeIssue.bigHold = ''; }
  // close 가 roOn 중이면 팔지 않고 다시 읽기만
  const c = await engine(900);
  c.e.roOn = true; c.e.st.positions = [pos0('z', 'KRW-XRP')]; S.saveState({ ...c.e.st, positions: [] });
  await c.e.close(c.e.st.positions[0], 'stop', 900);
  assert.equal(J.trades().length, 0); assert.equal(c.e.roOn, false); assert.equal(c.e.st.positions.length, 0);
  // 큰 저장소가 이어받으면 엔진에 바로 알림
  assert.match(read('app/js/store.js'), /storeIssue\.bigHold = '';\n  for \(const f of takeCbs\) try \{ f\(\); \}/);
  assert.match(read('app/js/engine.js'), /S\.onTakeOver\?\.\(\(\) => \{ try \{ this\.roTick\(\);/);
});

test('🪟 이어받으면 ⚙ 설정(모드·한도·방식)도 주인 창이 쓴 값으로 · 보기만 동안에도 화면용으로 다시 읽음', async () => {
  S.save('settings', { ...S.DEFAULT_SETTINGS, wgtKeep: 'off', stfPlan: 'off', maxTradesPerDay: 9, style: 'scalp' });
  const { e } = await engine();
  e.cfg = S.settings();
  try {
    S.storeIssue.bigHold = 'ro';
    assert.equal(e.roTick(), true);
    S.save('settings', { ...S.DEFAULT_SETTINGS, wgtKeep: 'off', stfPlan: 'off', maxTradesPerDay: 3, style: 'swing' });
    e.roTick();
    assert.deepEqual([e.cfg.maxTradesPerDay, e.cfg.style], [3, 'swing'], '보기만: 화면용');
    S.save('settings', { ...S.DEFAULT_SETTINGS, wgtKeep: 'off', stfPlan: 'off', maxTradesPerDay: 1, style: 'swing', mode: 'dry' });
    S.storeIssue.bigHold = '';
    assert.equal(e.roTick(), false);
    assert.deepEqual([e.cfg.maxTradesPerDay, e.cfg.style, e.cfg.mode], [1, 'swing', 'dry']);
    assert.equal(e.broker.cfg ?? e.cfg, e.cfg, '주문 쪽도 새 설정');
  } finally { S.storeIssue.bigHold = ''; S.save('settings', S.DEFAULT_SETTINGS); }
});

const res = (o = {}) => ({
  market: 'KRW-AAA', name: '에이', regime: 'risk_on', decision: 'BUY', need: 2,
  pick: { market: 'KRW-AAA', name: '에이', seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7, weather: { tier: 'clear', mult: 1, word: '맑음', pctile: 20, hours: 70 } }, sf: { m5: { atrPct: 0.4 } }, f: { atrPct: 1 } },
  plan: { stop_price: 993, target_price: 1012 }, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: 90 },
  zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {}, ...o,
});
test('🎯🤝 승인을 기다리는 사이 관문이 꺼지거나 닫히면 승인해도 안 삼 · 열려 있으면 그대로', async () => {
  for (const [k, fn] of [['evIn', 'evLive'], ['cbIn', 'cnbLive']]) {
    for (const open of [false, true]) {
      S.save('journal', []);
      const { e, said } = await engine(1000, { style: 'swing' });
      e[fn] = () => true;
      await e.propose(res({ [k]: 1 }));
      assert.ok(e.st.pending, k + ' 승인 대기');
      assert.equal(e.st.pending[k], 1);
      e[fn] = () => open;
      await e.approve('승인');
      assert.equal(e.st.positions.length, open ? 1 : 0, `${k} ${open}`);
      if (!open) assert.ok(said.some(t => /기다리는 사이 꺼지거나 닫힘/.test(t)), k);
    }
  }
});

// ── 🚦 1등을 거르면 2등은 1순위처럼 (경계선 규칙 안 씀)
const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null });
const PICKS = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000)];
function fakeLLM(script, scores) {
  const calls = [];
  return { calls, async ask(q) {
    const { who } = q; calls.push(who);
    const items = PICKS.map((p, i) => ({ market: p.market, score: scores[i], view: '좋음', evidence: ['근거 1'] }));
    let j;
    if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
    else if (who === 'BULL' || who === 'BEAR') return { text: `${who} 의견`, json: null };
    else { if (!script[who]?.length) throw new Error('no script ' + who); j = script[who].shift(); }
    return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
  } };
}
const PLAN = { stop_price: 1960, target_price: 2060, size_pct: 50, rationale: '', summary: '계획' };
const SC = () => ({ ZEN: [ZEN('HOLD'), ZEN('HOLD')], BLITZ: [PLAN, PLAN], ACE: [{ decision: 'HOLD', confidence: 50, summary: '관망' }, { decision: 'HOLD', confidence: 50, summary: '관망' }] });
const ZEN = v => ({ verdict: v, conviction: 60, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: [] });
const W = { ...Object.fromEntries(['DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'].map(a => [a, { n: 20, w: 0 }])), TARO: { n: 20, w: 1.5 } };
const ctx = (extra = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, wgtKeep: 'off', stfPlan: 'off', codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 2 }, snap: { picks: PICKS.map(p => ({ ...p })), market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-20', weights: W, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, ...extra,
});
const io = () => { const said = []; return { said, busy() {}, say: (a, t) => said.push([a, t]), note() {}, recall: () => [] }; };
test('🚦 1등을 토론 전에 거르면 2등은 경계선(기준+0.5 아래)이어도 1순위처럼 심사 · 거르지 않으면 예전처럼 멈춤', async () => {
  mem.clear();
  const canBuy = p => (p.market === 'KRW-AAA' ? { kind: 'hour', why: '쉼' } : null);
  const llm = fakeLLM(SC(), [3, 0.8]), o = io();
  const r = await runResearch(llm, ctx({ canBuy }), o);
  const b = r.board.find(x => x.market === 'KRW-BBB'), need = r.need ?? null;
  assert.ok(b && (need == null || b.total < need + 0.5), `2등이 경계선이어야 함 (${b?.total} / ${need})`);
  assert.equal(llm.calls.filter(c => c === 'ZEN').length, 1, '2등 심사함');
  assert.ok(!/경계선/.test(r.notes['KRW-BBB'] || ''));
  // 거르지 않으면: 1등 심사 → 2등은 경계선이라 멈춤 (예전 그대로)
  mem.clear();
  const l2 = fakeLLM(SC(), [3, 0.8]);
  const r2 = await runResearch(l2, ctx(), io());
  assert.equal(l2.calls.filter(c => c === 'ZEN').length, 1, '1등만');
  assert.match(r2.notes['KRW-BBB'] || '', /경계선/);
});

test('📰 rssReuse: AI 가 지난 정리에서 그 코인에 붙인 기사가 있으면 재사용 안 함 (코드 이름 맞추기가 놓쳐도)', () => {
  const now = Date.now(), A = [{ id: N.articleId('OP 메인넷 업그레이드'), title: 'OP 메인넷 업그레이드', summary: '', at: now }];
  const op = { market: 'KRW-OP', name: '옵티미즘' };
  const C = news => ({ src: 'rss', date: '2026-12-21', fullAt: now - 10 * 60e3, ids: A.map(a => a.id), coins: ['KRW-BTC'], news });
  assert.equal(N.rssReuse(C([]), A, [op], '2026-12-21', now), true, '코드는 OP 를 못 찾음');
  assert.equal(N.rssReuse(C([{ title: A[0].title, market: 'KRW-OP' }]), A, [op], '2026-12-21', now), false, 'AI 표시 → 다시 정리');
  assert.equal(N.rssReuse(C([{ title: A[0].title, market: '*' }]), A, [op], '2026-12-21', now), true, "'*' 는 코인 아님");
});

test('🔁 복구(retryBad)는 keyVer 를 올림 (🔮 · 직급 화면 캐시가 복구한 값을 다시 읽게)', () => {
  localStorage.setItem('pt.journal', '{깨짐');
  S.load('journal', []);
  assert.ok(S.badKeys().includes('journal'));
  const v0 = S.keyVer('journal');
  localStorage.setItem('pt.journal', '[{"id":1}]');
  assert.equal(S.retryBad('journal'), true);
  assert.ok(S.keyVer('journal') > v0);
});
