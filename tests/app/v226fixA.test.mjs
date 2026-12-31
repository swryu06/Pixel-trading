// 🐞 v226.15a 전체 오류 분석 고침 (A): AI 회의 흐름 · 시세 자료
//  회의: 2번째 후보 심사 오류가 앞에서 결재한 매수를 버리지 않음 · 애널리스트 한 명 오류로 회의가 멈추지 않음 · AI 시간 초과 · 끊긴 요청 비용 · 확신 1 · 근거 없는 큰 점수 · 뉴스 가볍게 찾기
//  시세: 유의 목록 못 읽으면 닫힘 · 투자유의 · 김프 테더 · volZ 닫힌 봉 · 1분봉 '지금' 기준 · 봉 429 · 하루 등락 이름 · PING 낡음 · 중간부터 본 첫 봉
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
globalThis.fetch = async () => ({ ok: false, status: 500, json: async () => ({}), text: async () => '' });
const A = await import('../../app/js/agents.js');
const L = await import('../../app/js/llm.js');
const NG = await import('../../app/js/numground.js');
const M = await import('../../app/js/market.js');
const B = await import('../../app/js/bithumb.js');
const TA = await import('../../app/js/ta.js');
const R = await import('../../app/js/realtime.js');
const K = await import('../../app/js/kimp.js');
const { methods: W } = await import('../../app/js/engine-watch.js');
const { DEFAULT_SETTINGS } = await import('../../app/js/store.js');
Object.assign(DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);

const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null });
const PICKS = () => [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000)];
const io = said => ({ say: (a, t) => said?.push([a, t]), busy() {}, note() {}, recall: () => [] });
const baseCtx = (picks, o = {}) => ({ cfg: { ...DEFAULT_SETTINGS, barLow: 'off', stfPlan: 'off', codeCrew: false, style: 'swing', relayUrl: '', ...(o.cfg || {}) }, snap: { picks, market: {} }, day: { trades: 0, realized: 0, aiKRW: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-17', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }), needConf: 65, ...o, cfg: { ...DEFAULT_SETTINGS, barLow: 'off', stfPlan: 'off', codeCrew: false, style: 'swing', relayUrl: '', ...(o.cfg || {}) } });
const fakeLLM = (picks, { fail = null, zenFail = 0 } = {}) => { let zenN = 0; const calls = []; return { calls, async ask({ who }) {
  calls.push(who);
  if (who === fail) throw new Error('AI가 이 요청을 거절했습니다');
  const items = picks.map(p => ({ market: p.market, score: 2, view: '좋음 5%', evidence: ['근거 1 3%'] }));
  if (who === 'VIBE') return { json: { regime: 'risk_on', summary: '좋음', evidence: [], items } };
  if (['TARO', 'NOVA', 'DIANA', 'LEVI'].includes(who)) { const j = { summary: who, mood: '', news: [], items, tags: [] }; return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```', sources: [], searchErrors: [] }; }
  if (who === 'BULL' || who === 'BEAR') return { json: { conclusion: who, text: '5%', claims: [] }, text: '' };
  if (who === 'ZEN') { zenN++; if (zenN === zenFail) throw new Error('AI 응답을 읽지 못했습니다 (응답이 잘림)');
    return { json: { verdict: 'BUY', conviction: 80, bull_best: 'x 5%', bear_best: 'y', risk_codes: [], risk_evidence: '', thesis: '3% 상승', key_evidence: [], invalidation: 'z', summary: 'BUY' } }; }
  if (who === 'ACE') return { json: { decision: 'BUY', confidence: 80, size_multiplier: 1, premortem: '2%', risk_codes: [], risk_evidence: '', summary: '산다 3%' } };
  if (who === 'BLITZ') return { json: { stop_price: 990, target_price: 1030, size_pct: 50, rationale: '', summary: '' } };
  throw new Error('unexpected ' + who);
} }; };

// ── ① 2번째 후보 심사 오류 ──
test('🩹 ① 여러 코인 결재 중 2번째 후보 AI 오류: 앞에서 승우가 결재한 매수는 그대로 · 오류 후보만 관망(error) · 크레딧 부족은 그대로 던짐', async () => {
  mem.clear(); A.novaFailReset();
  const P = PICKS(), said = [];
  const r = await A.runResearch(fakeLLM(P, { zenFail: 2 }), baseCtx(P, { cfg: { codeCrew: true, zenOff: false, multiJudge: 3 }, multiWhy: () => '' }), io(said));
  assert.equal(r.decision, 'BUY'); assert.equal(r.market, 'KRW-AAA', '승우가 결재한 첫 코인');
  const er = (r.others || []).find(x => x.reason === 'error');
  assert.ok(er, '오류 후보는 관망 결과로 남음'); assert.equal(er.market, 'KRW-BBB'); assert.equal(er.decision, 'HOLD'); assert.match(er.err, /응답이 잘림/);
  assert.ok(Array.isArray(r.board) && r.board.length, '점수판·직원 기록 그대로');
  assert.match(A.verdictLine(er, { cfg: DEFAULT_SETTINGS }), /AI 오류/);
  assert.ok(said.some(([, t]) => /비비 심사 중 AI 오류/.test(t)));
  // 크레딧 부족은 엔진이 멈추게 그대로
  const P2 = PICKS(), cr = fakeLLM(P2); const ask0 = cr.ask; cr.ask = async a => { if (a.who === 'ZEN') throw new Error('Your credit balance is too low'); return ask0(a); };
  await assert.rejects(A.runResearch(cr, baseCtx(P2, { cfg: { codeCrew: true, zenOff: false } }), io()), /credit balance/);
  assert.match(read('app/js/engine.js'), /r\?\.reason === 'error'\); if \(er \|\| res\.anErr\?\.length\) this\.fail\(/, '오류는 예전처럼 브레이커에 셈');
});

// ── ② 애널리스트 한 명 오류 ──
test('🩹 ② 기찬·민재·영민·AI 재윤 중 한 명이 AI 오류여도 회의는 끝까지 · 영민 오류면 중립 · 기찬 오류 뒤 10분은 다시 안 부름 · 처리 안 된 거절 없음', async () => {
  const unh = []; const on = e => unh.push(e); process.on('unhandledRejection', on);
  try {
    for (const who of ['NOVA', 'TARO', 'VIBE', 'DIANA']) {
      mem.clear(); A.novaFailReset();
      const P = PICKS(), said = [];
      const r = await A.runResearch(fakeLLM(P, { fail: who }), baseCtx(P), io(said));
      assert.ok(['BUY', 'HOLD', 'AVOID'].includes(r.decision), `${who}: 회의가 끝남`);
      assert.deepEqual(r.anErr, [who], `${who}: 오류 직원 표시`);
      assert.ok(said.some(([a, t]) => a === who && /AI 오류/.test(t)), `${who}: 말풍선`);
      if (who === 'VIBE') assert.equal(r.regime, 'neutral', '영민 오류 → 중립 (위험 선호보다 기준 높음)');
    }
    // 기찬 오류 뒤 10분: 다시 부르지 않음 (AI 0원)
    mem.clear(); A.novaFailReset();
    const P = PICKS(), llm = fakeLLM(P, { fail: 'NOVA' });
    await A.runResearch(llm, baseCtx(P), io());
    const n0 = llm.calls.filter(c => c === 'NOVA').length;
    const again = await A.nova(llm, baseCtx(P));
    assert.equal(llm.calls.filter(c => c === 'NOVA').length, n0, '10분 안엔 안 부름'); assert.equal(again.mode, 'fail'); assert.deepEqual(again.items, []);
    A.novaFailReset();
    await new Promise(r => setTimeout(r, 20));
    assert.deepEqual(unh, [], '처리 안 된 거절 없음');
  } finally { process.off('unhandledRejection', on); A.novaFailReset(); }
});

// ── ③④ AI 요청 시간 초과 · 끊긴 요청 비용 ──
test('🩹 ③④ AI 요청: 시간 초과 한도 · 시간 초과는 다시 안 보냄 · 끊겨서 다시 보낸 요청은 보낸 글 크기로 비용을 추정해 셈', async () => {
  assert.equal(L.LLM_TIMEOUT_MS, 300e3);
  let n = 0; const to = Object.assign(new Error('Request timed out.'), { name: 'APIConnectionTimeoutError' });
  await assert.rejects(L.withNetRetry(async () => { n++; throw to; }, [1, 1]), /timed out/); assert.equal(n, 1, '시간 초과는 한 번만');
  n = 0; const drops = [];
  assert.equal(await L.withNetRetry(async () => { if (++n < 3) throw new TypeError('Load failed'); return 'ok'; }, [1, 1], e => drops.push(e.message)), 'ok'); assert.deepEqual(drops, ['Load failed', 'Load failed']);
  // ask: 끊긴 2번도 비용에 (입력 추정) · create 에 timeout 옵션
  let recorded = 0, tok = null, sends = 0; const opts = [];
  const llm = new L.LLM({ apiKey: 'x', model: 'claude-opus-5-5', onCost: (usd, t) => { recorded += usd; tok = t; } });
  llm.netWaits = [1, 1];
  const usage = { input_tokens: 20000, output_tokens: 2000 };
  llm.client = { beta: { messages: { create: async (body, o) => { sends++; opts.push(o); if (sends < 3) throw new TypeError('Load failed'); return { model: 'claude-opus-5-5', usage, stop_reason: 'end_turn', content: [{ type: 'text', text: '{"a":1}' }] }; } } } };
  const big = 'x'.repeat(60000);
  await llm.ask({ system: big, user: 'u', schema: { type: 'object' }, who: 'ACE' });
  const one = L.costUSD('claude-opus-5-5', usage);
  assert.equal(sends, 3); assert.equal(tok.netDrop, 2);
  assert.ok(recorded > one + 0.05, `끊긴 요청 추정 비용도 셈 (${recorded} > ${one})`);
  assert.ok(opts.every(o => o?.timeout === L.llmTimeout(16000, false)), 'timeout 옵션');
});

// ── ⑤ 토론 항상 열기 설명 ──
test('🩹 ⑤ 토론 항상 열기여도 AI 부르기 전 코드 점검(💸)은 그대로라고 설정·말풍선에 밝힘', async () => {
  const U = await import('../../app/js/settingsui.js');
  assert.match(U.FIELDS.openDebate[2], /코드 점수 너무 낮으면 안 엶/);
  mem.clear();
  const P = [{ ...pick('KRW-AAA', '에이', 1000), q: -3.5 }], said = [], calls = [];
  const ctx = { ...baseCtx(P, { cfg: { style: 'scalp', codeCrew: true } }), openDebate: true, tapeRead: async () => ({ summary: '', items: [{ market: 'KRW-AAA', score: -3.5 }], data: {} }), scene2: {}, gray: {} };
  const r = await A.runResearch({ async ask({ who }) { calls.push(who); throw new Error('x'); } }, ctx, io(said));
  assert.equal(r.reason, 'precheck'); assert.deepEqual(calls, []);
  assert.ok(said.some(([, t]) => /토론 항상 열기여도 이 점검은 그대로/.test(t)));
});

// ── ⑥⑦ 확신 1 · 근거 없는 큰 점수 ──
test('🩹 ⑥⑦ 확신 정수 1 은 1% (0~1 소수만 ×100) · 숫자 근거 없는 6점은 합계에 +1 (근거 있는 점수 상한 +2 의 절반)', () => {
  assert.equal(A.pct100(1), 1); assert.equal(A.pct100(0.5), 50); assert.equal(A.pct100(2), 2); assert.equal(A.pct100(100), 100);
  const g = NG.groundRep({ items: [{ market: 'KRW-A', score: 6, view: '좋아 보임', evidence: ['느낌상 좋음'] }] });
  const it = g.rep.items[0];
  if (Number.isFinite(it.ngS)) assert.ok(it.ngS <= 1, `ngS ${it.ngS}`); else assert.ok(!Number.isFinite(it.ngShadow) || it.ngShadow <= 1);
});

// ── ⑧ 뉴스 가볍게 찾기 답을 못 읽음 ──
test('🩹 ⑧ 뉴스 가볍게 찾기에서 답을 못 읽으면 저장 안 함 (옛 정리를 방금 본 것으로 저장하지 않게) · 말풍선 꼬리도 안 붙음', async () => {
  A.novaFailReset();
  const now = Date.now(), P = PICKS(), saved = [];
  const cache = { date: '2026-12-17', at: now - 40 * 60e3, fullAt: now - 40 * 60e3, coins: P.map(p => p.market), summary: '옛 정리', mood: 'm', news: [], items: [] };
  const ctx = { ...baseCtx(P), newsCache: cache, saveNews: c => saved.push(c) };
  const out = await A.nova({ async ask() { return { text: '정리 못 함', sources: [{ url: 'https://a.kr/1', title: 't' }], searchErrors: [] }; } }, ctx);
  assert.equal(out.mode, 'light'); assert.equal(out.failed, 'parse'); assert.match(out.summary, /옛 정리$/);
  assert.deepEqual(saved, [], '저장 안 함');
});

// ── 시세 자료 ──
function fakeApi(now, P = { 'KRW-BTC': 140000000, 'KRW-ONE': 30, 'KRW-ETH': 5000000 }) {
  const candles = (m, unit, count, to = '') => {
    const base = P[m] || 100, end = to ? Date.parse(String(to).replace(' ', 'T').slice(0, 19) + '+09:00') - unit * 60e3 : now, out = [];
    const step = unit === 'day' ? 86400e3 : unit * 60e3;
    for (let i = count - 1; i >= 0; i--) {
      const t = end - i * step, k = Math.round(t / step), p = base * (1 + 0.004 * Math.sin(k / 3) + 0.00001 * (k % 1000));
      out.push({ market: m, candle_date_time_kst: kst(t), opening_price: p * 0.999, high_price: p * 1.004, low_price: p * 0.996, trade_price: p, candle_acc_trade_volume: 10 + (k % 5), candle_acc_trade_price: (10 + (k % 5)) * p });
    }
    return out;
  };
  return {
    markets: async () => Object.keys(P).map(m => ({ market: m, korean_name: m.slice(4), english_name: m })),
    warnings: async () => [],
    ticker: async ms => [].concat(ms).flatMap(s => String(s).split(',')).map(m => ({ market: m, trade_price: P[m], signed_change_rate: 0.012, acc_trade_price_24h: 5e10, trade_timestamp: now })),
    orderbook: async ms => [].concat(ms).map(m => ({ market: m, orderbook_units: Array.from({ length: 10 }, (_, i) => ({ ask_price: P[m] * (1 + 0.0004 * (i + 1)), bid_price: P[m] * (1 - 0.0004 * (i + 1)), ask_size: 10, bid_size: 10 })) })),
    candles: async (m, unit, count, to) => candles(m, unit, count, to),
  };
}
const SCFG = { ...DEFAULT_SETTINGS, barLow: 'off', stfPlan: 'off', style: 'scalp', favorites: [], coinMode: 'auto', candidates: 3, analog: false, squeeze: false, fut5: false, mcap: false };

test('🚨 ⑯ 빗썸 유의 목록을 못 읽으면 닫힘: 기억 없으면 새 후보 0 · 30분 안 기억이면 그 목록으로 · engine.block 도 막음 · 테마·뉴스·훑기도 같은 함수', async () => {
  M.warnReset(); mem.clear();
  const now = Date.now(), logs = [];
  const bad = { ...fakeApi(now), warnings: async () => { throw Object.assign(new Error('빗썸 오류 429'), { status: 429 }); } };
  const s0 = await M.snapshot(bad, SCFG, t => logs.push(t), { hourValue: null });
  assert.deepEqual(s0.picks, [], '기억 없음 → 새 후보 없음 (예전: 유의 종목도 후보)');
  assert.ok(logs.some(t => /빗썸 유의 목록을 못 읽음/.test(t)));
  assert.equal(M.warnBlock('KRW-BTC'), '빗썸 유의 목록을 못 읽음 (새로 안 삼)');
  // 한 번 받으면 기억 → 그 뒤 실패해도 30분은 그 목록으로
  const ok = { ...fakeApi(now), warnings: async () => [{ market: 'KRW-ONE', warning_type: 'PRICE_SUDDEN_FLUCTUATION' }] };
  const s1 = await M.snapshot(ok, SCFG, () => {}, { hourValue: null });
  assert.ok(s1.picks.length && !s1.picks.some(p => p.market === 'KRW-ONE'));
  assert.equal(M.warnBlock('KRW-ONE'), '빗썸 유의 종목'); assert.equal(M.warnBlock('KRW-BTC'), '');
  const s2 = await M.snapshot(bad, SCFG, () => {}, { hourValue: null });
  assert.ok(s2.picks.length && !s2.picks.some(p => p.market === 'KRW-ONE'), '기억한 목록으로 뺌');
  const w31 = await M.warnRead(bad, { now: now + 31 * 60e3 }); assert.equal(w31.ok, false, '30분 넘은 기억은 안 씀');
  assert.equal(M.warnBlock('KRW-BTC', now + 31 * 60e3), '빗썸 유의 목록을 못 읽음 (새로 안 삼)');
  // 쓰는 곳 (실패하면 빈 목록으로 보던 곳들)
  for (const f of ['app/js/themelane.js', 'app/js/newswatch.js', 'app/js/engine-watch.js', 'app/js/engine.js']) assert.match(read(f), /warnRead\(this\.api\)/, f);
  assert.match(read('app/js/engine.js'), /const wb = warnBlock\(market\); if \(wb\) return wb;/);
  for (const f of ['app/js/themelane.js', 'app/js/newswatch.js', 'app/js/engine-watch.js', 'app/js/engine.js', 'app/js/market.js']) assert.doesNotMatch(read(f), /warnings\(\)\.catch\(\(\) => (\[\]|null)\)/, f + ' 실패를 빈 목록으로 보지 않음');
  M.warnReset();
});

test('🚨 ⑰ 빗썸 투자유의(CAUTION): markets 를 isDetails 로 받아 유의 목록에 더함 (후보 빼기 · engine.block)', async () => {
  M.warnReset(); mem.clear();
  const calls = []; const b = new B.Bithumb({}, async url => { calls.push(decodeURIComponent(url)); return { ok: true, status: 200, text: async () => '[]' }; });
  await b.markets(); assert.match(calls[0], /isDetails=true/);
  assert.deepEqual(M.cautionOf([{ market: 'KRW-A', market_warning: 'CAUTION' }, { market: 'KRW-B', market_warning: 'NONE' }, { market: 'KRW-C', market_event: { warning: true } }]), ['KRW-A', 'KRW-C']);
  const now = Date.now(), api = fakeApi(now);
  api.markets = async () => [{ market: 'KRW-BTC', korean_name: 'b', market_warning: 'NONE' }, { market: 'KRW-ETH', korean_name: 'e', market_warning: 'NONE' }, { market: 'KRW-ONE', korean_name: 'o', market_warning: 'CAUTION' }];
  const s = await M.snapshot(api, SCFG, () => {}, { hourValue: null });
  assert.ok(s.picks.length && !s.picks.some(p => p.market === 'KRW-ONE'), '투자유의는 후보에서 뺌');
  assert.equal(M.warnBlock('KRW-ONE'), '빗썸 투자유의 종목');
  M.warnReset();
});

test('🌏 ⑱ 김프: pollAll 이 KRW-USDT 시세도 받음 (매매 목록·px 엔 안 넣음) → 김프 계산이 됨', async () => {
  const coins = ['BTC', 'ETH', 'XRP', 'SOL', 'DOGE', 'ADA', 'TRX', 'LINK', 'DOT', 'AVAX', 'USDT'];
  const asked = [];
  const api = { markets: async () => coins.map(s => ({ market: 'KRW-' + s, korean_name: s })), ticker: async ms => { asked.push(...ms); return ms.map(m => ({ market: m, trade_price: m === 'KRW-USDT' ? 1450 : 1000, acc_trade_price: 1e9 })); } };
  const eng = { krwMarkets: W.krwMarkets, api, cfg: { btcGuard: false }, st: { positions: [] }, polls: [] };
  const now = Date.now();
  await W.pollAll.call(eng, now);
  const last = eng.polls.at(-1);
  assert.ok(asked.includes('KRW-USDT')); assert.equal(last.usdt, 1450); assert.ok(!('KRW-USDT' in last.px), 'px·매매 목록엔 테더 없음'); assert.ok(!eng.allM.list.includes('KRW-USDT'));
  const n = await K.kimpPoll({ ...last.px, 'KRW-USDT': last.usdt }, async () => Object.fromEntries(coins.map(s => [s, 0.69])), now, now);
  assert.ok(n > 0, '김프 계산됨'); assert.ok(!K.kpInfo.err);
  assert.match(read('app/js/v175.js'), /last\.usdt > 0 \? \{ \.\.\.px, 'KRW-USDT': last\.usdt \} : px/);
});

test('📊 ⑲ volZ: 아직 차는 봉이 크게 튀어도 닫힌 봉 값보다 안 커짐 (점수 기준은 예전보다 안 느슨 → 예전 값·닫힌 봉 값 중 작은 쪽)', () => {
  const b0 = Date.parse('2026-12-24T01:00:00Z'); // 한국 10:00
  const mk = n => Array.from({ length: n }, (_, i) => { const t = b0 - (n - 1 - i) * 15 * 60e3, v = 1e8 * (1 + 0.2 * Math.sin(i)); return { t: kst(t), open: 100, high: 101, low: 99, close: 100 + Math.sin(i), volume: v / 100, value: v }; });
  const c60 = Array.from({ length: 60 }, (_, i) => ({ t: kst(b0 - (59 - i) * 3600e3), open: 100, high: 101, low: 99, close: 100 + Math.sin(i / 3), volume: 10, value: 1000 }));
  const vz = [1, 5, 10, 14].map(m => { const c = mk(80); c.at(-1).value = 2.5e8 * m / 15; return TA.features(c, c60, b0 + m * 60e3).volZ; });
  const cz = +TA.zscore(mk(80).slice(0, -1).map(k => k.value)).toFixed(2);
  assert.ok(vz.every(v => v <= cz), `닫힌 봉 값(${cz}) 이하 ${vz}`);
  const c = mk(80); c.at(-1).value = 1e10; assert.equal(TA.features(c, c60, b0 + 60e3).volZ, cz, '차는 봉이 크게 튀어도(+10 같은 값) 닫힌 봉 값');
  const closed = mk(80); assert.equal(TA.closedBars(closed, 15, b0 + 15 * 60e3).length, 80, '시각이 지나 닫힌 봉은 그대로');
  assert.equal(TA.closedBars(closed, 15, b0 + 60e3).length, 79);
});

test('⏱ ⑳ 스캘핑 1분봉 수치는 지금 기준 (실시간만): 40분째 거래 없는 코인은 최근 5분 0 · 지난 봉 재생(now 없음)은 예전 그대로', () => {
  const now = Date.parse('2026-12-24T10:00:00Z'), c1 = [];
  for (let i = 120; i >= 40; i--) { const t = now - i * 60e3, burst = i <= 44, px = burst ? 100 + (45 - i) : 100; c1.push({ t: kst(t), open: px, high: px + 0.2, low: px - 0.2, close: px + (burst ? 0.5 : 0), volume: burst ? 5000 : 100, value: (burst ? 5000 : 100) * px }); }
  const live = TA.scalpFeatures(c1, null, now);
  assert.equal(live.ret5m, 0); assert.equal(live.value5mVsAvg, 0); assert.equal(live.upBars10m, 0); assert.equal(live.lastTradeAgoMin, 40);
  const old = TA.scalpFeatures(c1, null);
  assert.ok(old.value5mVsAvg > 10, '재생은 예전 그대로'); assert.equal(old.lastTradeAgoMin, undefined);
  assert.match(read('app/js/market.js'), /c1 = normCandles\(await api\.candles\(p\.market, 1, 120\)\.catch\(\(\) => \[\]\)\); p\.sf = scalpFeatures\(c1, p\.c5, Date\.now\(\)\)/);
});

test('🩹 ㉑ 지난 봉(to) 요청: 429·5xx 는 다른 형식으로 다시 안 보냄 (9번 → 3번) · 빈 배열·오류로 형식을 굳히지 않음', async () => {
  let calls = 0;
  const b = new B.Bithumb({}, async () => { calls++; return { ok: false, status: 429, text: async () => '{"error":{"name":"too_many_requests"}}' }; });
  B.Bithumb.toWay = undefined;
  await assert.rejects(b.candles('KRW-BTC', 1, 200, '2026-12-24T10:00:00'), e => e.status === 429);
  assert.equal(calls, 3, '_do 재시도만 (형식 3개 × 3번이 아님)'); assert.equal(B.Bithumb.toWay, undefined);
  // 400(형식 오류) → 다음 형식 · 빈 배열은 안 굳힘 · 봉이 오면 굳힘
  const seen = []; let mode = 'empty';
  const b2 = new B.Bithumb({}, async url => { const to = new URL(url).searchParams.get('to'); seen.push(to); if (to.includes(' ')) return { ok: false, status: 400, text: async () => '{"error":{"name":"invalid"}}' }; return { ok: true, status: 200, text: async () => (mode === 'empty' ? '[]' : JSON.stringify([{ candle_date_time_kst: '2026-12-24T09:59:00', trade_price: 1 }])) }; });
  assert.deepEqual(await b2.candles('KRW-BTC', 1, 200, '2026-12-24T10:00:00'), []); assert.equal(B.Bithumb.toWay, undefined, '빈 배열은 안 굳힘');
  mode = 'bars'; assert.equal((await b2.candles('KRW-BTC', 1, 200, '2026-12-24T10:00:00')).length, 1); assert.equal(B.Bithumb.toWay, 1);
  B.Bithumb.toWay = undefined;
});

test('🩹 ㉒ 빗썸 등락은 하루 기준 시각부터 (24시간 아님): AI 자료 이름 chgToday · 자료 읽는 법 한 줄 · 비트코인 약세 브레이크는 더 나쁜 쪽', async () => {
  assert.match(A.DATA_GUIDE, /chgToday·bithumbChgToday·btcChgToday: 빗썸 하루 기준 시각/);
  const src = read('app/js/agents.js');
  assert.match(src, /chgToday: p\.ticker\.chg24h, value24hKRW/); assert.match(src, /bithumbChgToday: p\.ticker\.chg24h/); assert.match(src, /cj\(mktOf\(ctx\.snap\.market\)\)/);
  assert.doesNotMatch(src, /bithumbChg24h|chg24h: p\.ticker\.chg24h/);
  assert.match(read('app/js/market.js'), /Math\.min\(btcChg0, btcR24\)/);
  const t = M.teamCheck({ trend1h: 'down', aboveEma20: false, ema20over50: false, rsi14: 50, atrPct: 1, macdTurn: 'none', volZ: 0 }, null, -4, {});
  assert.match(t.why, /비트코인 하루 등락 -4%/);
});

test('⚡ ㉓㉔ 실시간: PING 답만 오고 비트코인 시세가 20초 없으면 다시 연결 · 건강은 시세 기준 · 중간부터 본 첫 5분봉은 안 알림', () => {
  let T = Date.parse('2026-12-24T01:00:00Z'); // 봉 경계
  class WS { constructor() { WS.last = this; this.sent = []; } send(x) { this.sent.push(x); } close() { this.closed = true; } }
  const bars = []; const rt = new R.Realtime({ WS, now: () => T, timers: false, onBar: b => bars.push(b) });
  rt.start(); rt.want(['KRW-BTC']); WS.last.onopen();
  rt.handle(JSON.stringify({ type: 'ticker', code: 'KRW-BTC', trade_price: 100, trade_timestamp: T }), T);
  assert.equal(rt.healthy(T), true);
  const st = [];
  for (let s = 1; s <= 25; s++) { T += 1000; if (s % 10 === 0) rt.handle('{"status":"UP"}', T); st.push(rt.check(T)); }
  assert.ok(st.includes('stale'), 'PING 답만으론 살아 있다고 안 봄'); assert.equal(rt.stats.drops, 1);
  // 중간부터 본 첫 봉: 처음 본 코인의 첫 체결이 봉 시작 3분 20초 뒤 → 닫혀도 part (안 알림)
  const lb = new R.LiveBars(), k0 = R.barKey(T), mid = R.barStart(k0) + 200e3;
  lb.push('KRW-X', 100, mid, 1); lb.push('KRW-X', 101, mid + 10e3, 1);
  const closed = lb.push('KRW-X', 102, R.barStart(k0 + 1) + 1000, 1);
  assert.equal(closed.part, 1);
  const next = lb.push('KRW-X', 103, R.barStart(k0 + 2) + 1000, 1); assert.equal(next.part, undefined, '그다음 봉은 온전');
  // 받기 시작한 시각(since)이 봉 중간이면 첫 봉은 일부
  const lb2 = new R.LiveBars(), s0 = R.barStart(k0);
  lb2.push('KRW-Y', 100, s0 + 1000, 1, s0 + 60e3);
  assert.equal(lb2.push('KRW-Y', 100, s0 + 300e3 + 1000, 1, s0 + 60e3).part, 1);
  // 일부만 본 봉은 emitBar 가 안 냄
  const rt2 = new R.Realtime({ WS, now: () => T, timers: false, onBar: b => bars.push(b) }); rt2.start(); rt2.want(['KRW-BTC']); WS.last.onopen(); rt2.handle(JSON.stringify({ type: 'ticker', code: 'KRW-BTC', trade_price: 100, trade_timestamp: T }), T);
  const n0 = bars.length; assert.equal(rt2.emitBar({ m: 'KRW-Z', part: 1, ep: rt2.epoch }, T), false); assert.equal(bars.length, n0);
});
