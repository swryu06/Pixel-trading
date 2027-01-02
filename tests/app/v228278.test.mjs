// v228.278 📰 기찬 AI 켬 (애매한 기사만 · 회의당 1번) · 🚪 회의 문턱은 새 회의에서 안 씀 (추격 막기는 그대로)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map([['pt.settings', JSON.stringify({ gichanAi: 'off', meetKrw: '20000' })]]);
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
delete process.env.GICHAN_AI_ENABLED;
const S = await import('../../app/js/store.js'), saved = JSON.parse(mem.get('pt.settings')), G = await import('../../app/js/gichan.js'), MG = await import('../../app/js/meetgate.js'), O = await import('../../app/js/meetone.js'), A = await import('../../app/js/agents.js');
const { Engine } = await import('../../app/js/engine.js'); await new Promise(r => setTimeout(r, 600));
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8'), c = { ...S.DEFAULT_SETTINGS, style: 'scalp' };

test('옮기기: 저장된 끔 → 켬 한 번만 · 다시 끄면 그대로 · 다른 칸 그대로', () => {
  assert.deepEqual([saved.gichanAi, saved.gcV1, saved.meetKrw], ['on', 1, '15000']); assert.equal(c.gichanAi, 'on'); assert.equal(G.gcOn(c), true);
  const ls = { v: JSON.stringify({ gichanAi: 'off', gcV1: 1 }), getItem() { return this.v; }, setItem(k, v) { this.v = v; } }; assert.equal(S.gcMigrate(ls), false); assert.match(ls.v, /"off"/); assert.match(read('app/js/backup.js'), /if \(!\(o\.gcV1 >= 1\)\) gcFixS\(o\)/);
});
const pick = (m, name, o = {}) => ({ market: m, name, f: { chgToday: 3, trend1h: 'up', rsi14: 60 }, q: 1, sim: { pUp60m: 55, stopPct: 0.9, stopMap: { rows: [{ stop: 0.9, pNoise20: 20 }] } }, ticker: { price: 1000, chg24h: 3, value24hKRW: 1e10 }, book: { imbalance: 0.4, spreadPct: 0.05 }, h4: { c4: [100, 100, 100, 100, 100, 101, 101, 102, 102, 103], d1: Array.from({ length: 20 }, (_, i) => [1005, 960 + i * 2]) }, cf: { mtf: 3 }, sf: { price: 1000, ret5m: 0.4, ret30m: 0.8, ret60m: 1, posIn60mRangePct: 60, vsVwap60mPct: 0.3, value5mVsAvg: 2.5, m5: { rsi14: 58, atrPct: 0.5, aboveEma20: true } }, tape: { buyPct: 65, buyPct1: 66, n: 50 }, mx: { e60: 1, atr: 8, h15: [1018], h60: [1025], vt: 1020, sup: 992 }, obk: { a: Array.from({ length: 10 }, (_, i) => [1001 + i, 2e6]), b: Array.from({ length: 10 }, (_, i) => [1000 - i, 3e7]), sp: 0.1 }, ...o });
const meet = async (titles, ans, o = {}) => { mem.delete('pt.meetOneLog'); G.gcReset(); O.cmReset(); const calls = [], said = []; const llm = { ready: true, ask: async q => { calls.push(q); return { json: { verdict: ans, why: '시험' } }; } }, now = Date.now(), xml = `<rss><channel>${titles.map(t => `<item><title>${t}</title><link>https://x.com/${encodeURIComponent(t)}</link><pubDate>${new Date(now - 6e5).toUTCString()}</pubDate></item>`).join('')}</channel></rss>`;
  const r = await A.runResearch(llm, { cfg: { ...c, mode: 'dry', prescan: false, relayIP: '1.2.3.4', relayKey: 'k', ...o }, snap: { at: new Date(now).toISOString(), market: { btcChg24h: 1 }, picks: [pick('KRW-AAA', '에이코인'), pick('KRW-BBB', '비이코인')] }, btc50: true, btc15: 0, weights: {}, day: { trades: 0, realized: 0, startEquity: 1e6 }, today: '2027-01-02', needConf: 99, communityFetch: o.cf || (async () => { throw new Error('x'); }), newsFetch: async () => ({ ok: true, status: 200, text: async () => xml }) }, { say: (w, t) => said.push(`${w} ${t}`), busy() {}, note() {}, recall: () => [] }); return { r, calls, said }; };
test('진짜 회의: 애매한 기사만 AI 1번 · 명확하면 0번 · 끄면 0번 · 다른 직원은 AI 0번', async () => {
  const mix = ['에이코인, 대형 은행과 제휴', '에이코인 대량 매도에 급락', '비이코인, 대형 은행과 제휴', '비이코인 대량 매도에 급락'];
  const a = await meet(mix, 'BULLISH'); assert.equal(a.calls.length, 1, `회의당 1번 ${a.calls.length}`); assert.equal(a.calls[0].who, 'NOVA'); assert.ok(a.calls[0].timeoutMs <= 8000);
  assert.equal((await meet(mix, 'BULLISH', { gichanAi: 'off' })).calls.length, 0); assert.equal((await meet(['에이코인, 대형 은행과 제휴'], 'BULLISH')).calls.length, 0); assert.equal((await meet(['에이코인 거래지원 종료 공지'], 'BULLISH')).calls.length, 0);
  const b = await meet(mix.slice(0, 2), 'BLOCK_BAD_NEWS'); assert.equal(b.calls.length, 1); assert.notEqual(b.r.market && b.r.decision === 'BUY' ? b.r.market : '', 'KRW-AAA', 'AI 가 막으라면 안 삼');
});
test('금액: 기본 15,000원 (v228.293) · 기찬 옮기기는 금액을 안 건드림', async () => { const L = await import('../../app/js/meetline.js'); assert.equal(c.meetKrw, '15000'); assert.equal(S.gcFixS({ meetKrw: '6000' }).meetKrw, '6000'); assert.equal(S.gcFixS({ meetKrw: 'risk' }).meetKrw, 'risk'); assert.equal(L.moSize({ ...c, maxPositionPct: 40, riskPerTradePct: 2 }, { equity: 7e5, cash: 1e6, sp: 1, room: 1e6, lossLeft: 1e5 }), 15000); assert.match(read('app/index.html'), /value="15000"/); assert.equal(O.halfOk({ stop: 988 }, 1000, 15000), true); });
test('문턱: 새 회의면 안 뺌 · 끄면 예전처럼 · 추격은 회의가 그대로 막음', async () => {
  const hot = { market: 'KRW-A', sf: { ret30m: 3 }, f: {} }, dn = { market: 'KRW-B', sf: {}, f: { trend1h: 'down' } }; assert.equal(MG.applyGate([hot, dn]).cut.length, 2, '엔진 없으면 예전');
  const e = Object.create(Engine.prototype); e.cfg = { ...c }; e.st = {}; e.busy = true; await e.cycle(); assert.equal(MG.applyGate([hot, dn]).cut.length, 0); e.cfg.meetOne = 'off'; assert.equal(MG.applyGate([hot, dn]).cut.length, 2); e.cfg.meetOne = 'on';
  const r = await meet(['평범한 소식'], 'NEUTRAL'); assert.equal(r.calls.length, 0);
  const H = await import('../../app/js/simgate.js'); assert.match(H.hotNow(hot, c), /30분/); assert.match(read('app/js/meetskills.js'), /no\('CHASE'/); assert.match(read('app/js/meetone.js'), /hotNow\(pick/);
});

test('영민 심리: 공포·탐욕 · 인기 검색 · 글 수 · 약세 비율을 숫자로 · 모르면 안 막음 · 오래된 것·나중 것은 안 씀', () => {
  const N = (x, r = 4) => O.moodOf(x, r).no; assert.equal(N({}), ''); assert.match(O.moodOf({}).t, /모름/); assert.match(N({ fg: 85 }), /탐욕/); assert.equal(N({ fg: 85 }, 1), ''); assert.equal(N({ fg: 10 }), ''); assert.match(N({ rank: 2 }), /인기/); assert.equal(N({ rank: 9 }), ''); assert.match(N({ surge: 6 }), /6배/); assert.equal(N({ surge: 6 }, null), ''); assert.match(N({ bear: 75 }, 0), /약세/);
  O.cmReset(); const t = Date.now(); O.cmPut({ fearGreed: { value: 61 }, coins: { A: { trendingRank: 4, votes: { upPct: 80 }, social: { stocktwits: { surge: 7, n1h: 20, bull: 2, bear: 9 }, bluesky: { surge: 30, n1h: 2 } } }, B: { trendingRank: null, votes: null } } }, t);
  assert.deepEqual(O.cmOf('A', t), { fg: 61, rank: 4, up: 80, surge: 7, bear: 82 }); assert.deepEqual(O.cmOf('B', t), { fg: 61, rank: null, up: null, surge: null, bear: null }); assert.equal(O.cmOf('A', t + 31 * 6e4).fg, null); assert.equal(O.cmOf('A', t - 1).fg, null);
});
test('진짜 회의: 영민 말에 심리가 나옴 · AI 0번 · 느리면 4초만 기다림 · 못 받아도 회의 됨', async () => {
  const C = await import('../../app/js/community.js'); C._reset(); C._resetCg?.();
  const cf = async u => ({ ok: true, status: 200, headers: { get: () => null }, text: async () => '', json: async () => (/fng/.test(u) ? { data: [{ value: '72', value_classification: 'Greed' }, { value: '60' }] } : /trending/.test(u) ? { coins: [{ item: { symbol: 'AAA', name: 'A', id: 'a' } }] } : {}) });
  const a = await meet(['평범한 소식'], 'NEUTRAL', { cf, social: false }); const v = a.said.find(x => /^VIBE 에이코인/.test(x)); assert.match(v, /공포·탐욕 72.*인기 검색 1위/, a.said.join('\n')); assert.equal(a.calls.length, 0);
  C._reset(); C._resetCg?.(); const t = Date.now(), b = await meet(['평범한 소식'], 'NEUTRAL', { cf: () => new Promise(() => {}), social: false }); assert.ok(Date.now() - t < 5500, '4초쯤'); assert.match(b.said.find(x => /^VIBE 에이코인/.test(x)), /모름/); assert.equal(b.r.decision, 'BUY');
});
