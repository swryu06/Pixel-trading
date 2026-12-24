// 🐞 v226.15a 검사 고침: volZ 기준 안 느슨 · 뉴스 AI 오류 때 지난 호재 안 씀 · AI 오류 코인 30분 안 막음 · 글자 · AI 시간 한도 · 유의 기억 · 한산한 코인 첫 봉
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
globalThis.fetch = async () => ({ ok: false, status: 500, json: async () => ({}), text: async () => '' });
const A = await import('../../app/js/agents.js');
const L = await import('../../app/js/llm.js');
const M = await import('../../app/js/market.js');
const TA = await import('../../app/js/ta.js');
const R = await import('../../app/js/realtime.js');
const J = await import('../../app/js/journal.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);

test('📊 volZ: 점수 보너스(+0.7 · DIANA ±0.5)는 예전(차는 봉 포함)보다 자주 안 붙음 · 닫힌 봉 값보다도 안 큼', () => {
  let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const ln = () => Math.exp((rnd() + rnd() + rnd() - 1.5) * 0.8);
  const b0 = Date.parse('2026-12-24T01:00:00Z');
  const c60 = Array.from({ length: 60 }, (_, i) => ({ t: kst(b0 - (59 - i) * 3600e3), open: 100, high: 101, low: 99, close: 100 + Math.sin(i / 3), volume: 10, value: 1000 }));
  let old = 0, nw = 0;
  for (let w = 0; w < 300; w++) {
    const c = Array.from({ length: 98 }, (_, i) => { const v = 1e8 * ln(); return { t: kst(b0 - (97 - i) * 15 * 60e3), open: 100, high: 101, low: 99, close: 100 + Math.sin(i), volume: v / 100, value: v }; });
    c.at(-1).value = 1e8 * ln() * rnd(); // 아직 차는 봉
    const zo = TA.zscore(c.map(k => k.value)), zc = TA.zscore(c.slice(0, -1).map(k => k.value));
    const vz = TA.features(c, c60, b0 + Math.floor(rnd() * 14 + 1) * 60e3).volZ;
    assert.ok(vz <= +zo.toFixed(2) + 1e-9 && vz <= +zc.toFixed(2) + 1e-9, `${vz} ≤ 예전 ${zo} · 닫힌 봉 ${zc}`);
    if (zo > 1.5) old++; if (vz > 1.5) nw++;
  }
  assert.ok(nw <= old, `보너스 횟수 ${nw} ≤ 예전 ${old}`);
});

test('📰 뉴스 AI 오류: 오늘 정리한 지난 뉴스의 호재(+)는 0점 · 악재(−)는 그대로 · 새 예측으로 다시 기록 안 함(reused)', async () => {
  A.novaFailReset();
  const cache = { date: '2026-12-24', at: Date.now() - 5 * 3600e3, mood: 'm', news: [], items: [{ market: 'KRW-AAA', score: 2 }, { market: 'KRW-BBB', score: -1 }, { market: 'KRW-CCC', score: 0 }] };
  const r = A.novaFailed(new Error('x'), { newsCache: cache, today: '2026-12-24' });
  assert.deepEqual(r.items.map(i => i.score), [0, -1, 0]); assert.equal(r.reused, true);
  assert.equal(cache.items[0].score, 2, '저장된 정리는 안 바꿈');
  const r2 = await A.nova(null, { newsCache: cache, today: '2026-12-24', snap: { picks: [] } }); // 10분 쉬는 동안
  assert.deepEqual(r2.items.map(i => i.score), [0, -1, 0]); assert.equal(r2.reused, true);
  A.novaFailReset();
  assert.match(read('app/js/engine.js'), /rep\?\.reused \? \[\] : rep\?\.items/, '엔진은 reused 면 예측 기록 안 함');
});

test('🩹 AI 오류로 심사 못 한 코인은 "30분 다시 토론 안 함" 기록에 안 넣음', () => {
  assert.match(read('app/js/engine.js'), /r\.decision !== 'BUY' && r\.reason !== 'error'\) rec\[r\.market\]/);
});

test('🔤 글자: 멈춘 곳 "error" 이름 · 영민 오류 말은 "중립" · 빈 말풍선 안 냄', () => {
  assert.ok(J.OUTCOME_LABEL.error?.[0] && !/error/i.test(J.OUTCOME_LABEL.error[0]));
  const src = read('app/js/agents.js');
  assert.match(src, /who === 'VIBE' \? '이번엔 중립 기준으로 볼게요\.'/);
  assert.match(src, /if \(v\.summary\) io\.say\('VIBE', v\.summary\)/);
});

test('⏱ AI 시간 한도: 최소 5분 · 긴 답·웹 검색은 더 (최대 10분) · 마지막 끊김·시간 초과도 추정 비용에 셈', async () => {
  assert.equal(L.llmTimeout(2000, false), 300e3);
  assert.equal(L.llmTimeout(16000, false), 400e3);
  assert.equal(L.llmTimeout(16000, true), 520e3);
  assert.equal(L.llmTimeout(64000, true), 600e3);
  let recorded = 0, tok = null, sends = 0; const opts = [];
  const llm = new L.LLM({ apiKey: 'x', model: 'claude-opus-5-5', onCost: (usd, t) => { recorded += usd; tok = t; } });
  llm.netWaits = [1];
  llm.client = { beta: { messages: { create: async (body, o) => { sends++; opts.push(o); throw Object.assign(new Error('Request timed out.'), { name: 'APIConnectionTimeoutError' }); } } } };
  await assert.rejects(llm.ask({ system: 'x'.repeat(30000), user: 'u', schema: { type: 'object' }, who: 'ACE' }), /timed out/);
  assert.equal(sends, 1, '시간 초과는 다시 안 보냄');
  assert.equal(tok?.netDrop, 1); assert.ok(recorded > 0, '시간 초과된 요청도 비용 추정');
  assert.equal(opts[0].timeout, L.llmTimeout(16000, false));
});

test('🚨 길별 유의 확인: 읽히면 기억 갱신(못 읽음 막힘 풀림) · 투자유의 기억이 낡으면 시장 목록 다시 받음 · 못 받으면 안 삼', async () => {
  M.warnReset();
  const now = Date.now();
  const bad = { warnings: async () => { throw new Error('x'); } };
  await M.warnRead(bad, { now });
  assert.equal(M.warnBlock('KRW-AAA', now), '빗썸 유의 목록을 못 읽음 (새로 안 삼)');
  let mk = 0;
  const api = { warnings: async () => [{ market: 'KRW-BAD' }], markets: async () => { mk++; return [{ market: 'KRW-CAU', market_warning: 'CAUTION' }, { market: 'KRW-AAA', market_warning: 'NONE' }]; } };
  assert.equal(await M.laneWarn(api, 'KRW-AAA', now), '');
  assert.equal(M.warnBlock('KRW-AAA', now), '', '길이 읽은 목록으로 막힘 풀림');
  assert.equal(await M.laneWarn(api, 'KRW-BAD', now), '빗썸 유의 종목');
  assert.equal(await M.laneWarn(api, 'KRW-CAU', now), '빗썸 투자유의 종목');
  assert.equal(mk, 1, '투자유의는 30분 안이면 다시 안 받음');
  const later = now + 31 * 60e3;
  assert.equal(await M.laneWarn(api, 'KRW-CAU', later), '빗썸 투자유의 종목'); assert.equal(mk, 2, '낡으면 다시 받음');
  const noMk = { warnings: async () => [], markets: async () => { throw new Error('x'); } };
  assert.equal(await M.laneWarn(noMk, 'KRW-AAA', now + 70 * 60e3), '빗썸 투자유의 목록을 못 읽음', '못 받으면 안 삼 (닫힘)');
  assert.equal(await M.laneWarn({ warnings: async () => null }, 'KRW-AAA', now), '빗썸 유의 목록을 못 읽음');
  for (const f of ['codelane', 'leadlane', 's2code', 'v206']) assert.match(read(`app/js/${f}.js`), /bad = await laneWarn\(this\.api, /, f);
  for (const f of ['chartsig', 'desk', 'uplist']) assert.match(read(`app/js/${f}.js`), /warnNote\(/, f);
  M.warnReset();
});

test('⚡ 봉 전부터 받던 한산한 코인: 첫 체결이 늦어도 그 봉은 온전 (일부 표시 안 함)', () => {
  const k0 = R.barKey(Date.parse('2026-12-24T01:00:00Z')), s0 = R.barStart(k0);
  const lb = new R.LiveBars();
  lb.push('KRW-Q', 100, s0 + 200e3, 1, s0 - 60e3);
  assert.equal(lb.push('KRW-Q', 101, s0 + 300e3 + 1000, 1, s0 - 60e3).part, undefined);
  const lb2 = new R.LiveBars(); lb2.push('KRW-Q', 100, s0 + 200e3, 1);
  assert.equal(lb2.push('KRW-Q', 101, s0 + 300e3 + 1000, 1).part, 1, '받기 시작한 시각 모르면 예전처럼 일부');
});
