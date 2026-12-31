// 🤝 v197 합의 카드: 마지막 회의의 합의 있는 후보 전부 (그림만 · 사무실 1등 표지판은 그대로)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const { runResearch } = await import('../../app/js/agents.js');
const K = await import('../../app/js/cncard.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null });
const PICKS = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000), pick('KRW-CCC', '씨씨', 3000)];
function fakeLLM(script, picks) {
  const calls = [];
  return { calls, async ask(q) {
    const { who } = q; calls.push(who);
    const items = picks.map((p, i) => ({ market: p.market, score: [2, 1, 0.5][i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
    let j;
    if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
    else if (who === 'BULL' || who === 'BEAR') return { text: `${who} 의견`, json: null };
    else j = script[who].shift();
    return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
  } };
}
const ZEN = v => ({ verdict: v, conviction: 60, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: [] });
const PLAN = { stop_price: 980, target_price: 1030, size_pct: 50, rationale: '', summary: '계획' };
const BUY = { decision: 'BUY', confidence: 80, summary: '산다' };
const Wt = w => ({ ...Object.fromEntries(['DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'].map(a => [a, { n: 20, w: 0 }])), TARO: { n: 20, w } });
const CNS = { 'KRW-AAA': { k: 3, n: 6, ev: 0.1, d: 0.5, g: [0.1, -0.2, 0.3, 0, -0.1, 0.1], dirs: [1, -1, 1, 0, -1, 1], raw: false },
  'KRW-BBB': { k: 5, n: 6, ev: 0.3, d: 0.2, g: [0.1, 0.1, 0.2, 0.1, 0, 0.1], dirs: [1, 1, 1, 1, 0, 1], raw: true },
  'KRW-CCC': { k: 3, n: 6, ev: 0.2, d: 0.5, g: [0, 0, 0, 0, 0, 0], dirs: [1, 1, 1, -1, -1, -1], raw: false } };
const ctx = (w, extra = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, wFloor: 'off', devil: 'off', scoreCenter: 'off' /* ⚖🗣 v228.x 끔 = 예전 합계·예전 결재 · ⚖ v228.x 영점 끔 */, barLow: 'off', wgtKeep: 'off', stfPlan: 'off', codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 2 }, snap: { picks: PICKS.map(p => ({ ...p })), market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-21', weights: Wt(w), agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, consensus: board => new Map(board.filter(b => CNS[b.market]).map(b => [b.market, { ...CNS[b.market] }])), ...extra,
});
const io = (all = true) => { const cons = [], alls = []; return { cons, alls, busy() {}, say() {}, note() {}, recall: () => [], consensus: c => cons.push(c), ...(all ? { consensusAll: d => alls.push(d) } : {}) }; };

test('🤝 관망 회의: 합의 있는 후보 전부 · k 큰 순 → 점수 큰 순 → 기대 큰 순 · 1등 표지판은 예전 그대로', async () => {
  mem.clear();
  const o = io(), r = await runResearch(fakeLLM({}, PICKS), ctx(0.45), o);
  assert.equal(r.reason, 'weak');
  assert.equal(o.alls.length, 2, '회의 처음 + 🔍 v223 토론 안 한 이유를 붙여 한 번 더');
  const d = o.alls[1]; assert.equal(d.wv, 1);
  assert.deepEqual(d.rows.map(x => x.m), ['KRW-BBB', 'KRW-AAA', 'KRW-CCC']); // 🤝 v228.17 같은 3/6이면 점수 높은 에이(점수판 1등)가 먼저
  assert.deepEqual(d.rows.map(x => x.nm), ['비비', '에이', '씨씨']);
  assert.equal(d.rows[0].raw, 1); assert.ok(!d.rows[1].raw);
  assert.deepEqual(d.rows[0].g, [...CNS['KRW-BBB'].g, null]); assert.deepEqual(d.rows[1].dirs, [...CNS['KRW-AAA'].dirs, null]); // v210.2 7칸 (옛 6명 값은 하준 칸 빈칸)
  assert.ok(d.rows.every(x => !x.deb)); assert.deepEqual(d.none, []);
  // 사무실 1등 표지판 그대로 (점수판 1등 · 관망)
  assert.equal(o.cons.length, 1); assert.equal(o.cons[0].market, 'KRW-AAA'); assert.equal(o.cons[0].tag, '관망');
  // 카드가 없어도 결정·표지판 같음
  mem.clear();
  const o2 = io(false), r2 = await runResearch(fakeLLM({}, PICKS), ctx(0.45), o2);
  assert.equal(r2.reason, r.reason); assert.deepEqual(o2.cons, o.cons);
});
test('🤝 심사 회의: 토론한 후보 표시 (통과) · 합의 없는 후보는 none (이름만)', async () => {
  mem.clear();
  const o = io();
  const c = ctx(1.5, { consensus: board => new Map(board.filter(b => b.market !== 'KRW-CCC').map(b => [b.market, { ...CNS[b.market] }])) });
  const r = await runResearch(fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS), c, o);
  assert.equal(r.decision, 'BUY'); assert.equal(r.market, 'KRW-AAA');
  assert.equal(o.alls.length, 2, '회의 처음 한 번 + 심사 끝 한 번');
  const d = o.alls[1];
  assert.deepEqual(d.rows.map(x => x.m), ['KRW-BBB', 'KRW-AAA']);
  const a = d.rows.find(x => x.m === 'KRW-AAA'); assert.equal(a.deb, 1); assert.equal(a.o, 'B');
  assert.ok(!d.rows.find(x => x.m === 'KRW-BBB').deb);
  assert.deepEqual(d.none, ['씨씨']);
  assert.equal(o.cons.length, 2); assert.ok(o.cons.every(x => x.market === 'KRW-AAA' && !x.tag), '1등 표지판 예전 그대로');
});
test('🤝 합의 없음·터짐 → 카드 안 바꿈 · 결정 그대로', async () => {
  for (const consensus of [undefined, () => null, () => { throw new Error('x'); }]) {
    mem.clear();
    const o = io(), r = await runResearch(fakeLLM({}, PICKS), ctx(0.45, { consensus }), o);
    assert.equal(r.reason, 'weak'); assert.equal(o.alls.length, 0);
  }
});
test('🤝 cnRows: ai0 은 none · 같은 코인 한 번 · NaN 기대 = 합의 없음', () => {
  const board = [{ market: 'KRW-A', name: '가' }, { market: 'KRW-B', name: '나', ai0: 1 }, { market: 'KRW-A', name: '가' }, { market: 'KRW-C' }];
  const cns = new Map([['KRW-A', { k: 4, n: 6, ev: 0.12, g: [], dirs: [] }], ['KRW-B', { k: 6, ev: 1 }], ['KRW-C', { k: 1, ev: NaN }]]);
  const d = K.cnRows(board, cns, { at: 5 });
  assert.equal(d.at, 5); assert.deepEqual(d.rows.map(x => x.m), ['KRW-A']); assert.deepEqual(d.none, ['나', 'C']);
  assert.equal(K.cnRowText(d.rows[0]), '가 4/6 · +0.12%');
  assert.equal(K.cnRowText({ ...d.rows[0], deb: 1, o: 'B', raw: 1 }), '가 4/6 · +0.12% · 🗣 토론함 · ✅ 통과 (임시)');
  assert.equal(K.cnRowText({ nm: '비트코인', k: 5, n: 6, ev: 0.3, deb: 1, o: 'H' }), '비트코인 5/6 · +0.30% · 🗣 토론함 · 관망');
  assert.equal(K.cnRowText({ nm: '비트코인', k: 5, n: 6, ev: 0.3, deb: 1, o: 'A' }), '비트코인 5/6 · +0.30% · 🗣 토론함 · ✋ 피함');
  assert.equal(K.cnRowText({ nm: '비트코인', k: 5, n: 6, ev: 0.3 }), '비트코인 5/6 · +0.30%');
});
test('🤝 카드 그림: 줄 · 6칸 점 · 임시 · 펼침(6명 이름) · AI 안 봄 · 빈 카드', () => {
  const now = 10 * 60e3 + 1;
  const d = { at: 1, rows: [{ m: 'KRW-B', nm: '비비', k: 5, n: 6, ev: 0.3, raw: 1, deb: 1, o: 'H', g: [0.1, 0.1, 0.2, 0.1, 0, -0.1], dirs: [1, 1, 1, 1, 0, -1] }, { m: 'KRW-A', nm: '<에이>', k: 2, n: 6, ev: -0.05, g: [], dirs: [] }], none: ['씨씨', '디디'] };
  const h = K.cnCardHtml(d, { now });
  assert.match(h, /🤝 합의 \(후보 2개\)/); assert.match(h, /10분 전/);
  assert.equal((h.match(/class="cn-row[" ]/g) || []).length, 2);
  assert.match(h, /\(임시\)/); assert.match(h, /🗣 토론함/); assert.match(h, /&lt;에이&gt;/); assert.ok(!h.includes('<에이>'));
  assert.equal((h.match(/<i class="y">/g) || []).length, 4); assert.equal((h.match(/<i class="n">/g) || []).length, 1);
  assert.match(h, /AI 안 봄 2개/); assert.ok(!h.includes('씨씨'), '접힘');
  assert.ok(!h.includes('cn-staff'));
  const h2 = K.cnCardHtml(d, { now, open: new Set(['KRW-B']), noneOpen: true });
  assert.equal((h2.match(/class="cn-s /g) || []).length, 7);
  for (const n of ['시완', '기찬', '민재', '재윤', '영민', '헌재', '하준']) assert.ok(h2.includes(n), n);
  assert.match(h2, /안 사요/); assert.match(h2, /씨씨 · 디디/); assert.match(h2, /임시 값/);
  assert.match(K.cnCardHtml(null), /🤝 합의 \(후보 0개\).*아직 합의 기록이 없어요/s);
  assert.match(K.cnCardHtml({ at: 1, rows: [], none: ['가'] }), /합의를 낸 후보가 없어요.*AI 안 봄 1개/s);
  assert.equal(K.ago(0, 1), ''); assert.equal(K.ago(1000, 30e3), '방금'); assert.equal(K.ago(0 + 1, 3 * 3600e3 + 1), '3시간 전');
});
test('🤝 화면 연결: 저장 → 다시 켜도 마지막 회의 · 누르면 펼침', () => {
  mem.clear();
  const els = {}; let handler = null;
  const el = { innerHTML: '', addEventListener: (t, f) => { handler = f; } };
  const $ = s => (s === '#cncard' ? el : els[s]);
  const c1 = K.setupCnCard({ $, S, now: () => 120e3 + 1 });
  assert.match(el.innerHTML, /아직 합의 기록이 없어요/);
  c1.set({ at: 1, rows: [{ m: 'KRW-B', nm: '비비', k: 5, n: 6, ev: 0.3, g: [], dirs: [] }], none: [] });
  assert.match(el.innerHTML, /비비/); assert.match(el.innerHTML, /2분 전/);
  handler({ target: { closest: () => ({ dataset: { m: 'KRW-B' } }) } });
  assert.match(el.innerHTML, /cn-staff/);
  c1.set({ bad: 1 }); assert.match(el.innerHTML, /비비/, '깨진 값은 무시');
  const el2 = { innerHTML: '', addEventListener() {} };
  K.setupCnCard({ $: () => el2, S, now: () => 180e3 + 1 });
  assert.match(el2.innerHTML, /비비/); assert.match(el2.innerHTML, /3분 전/);
});
test('🤝 배선: 엔진 io · main ui · 사무실 탭 자리 · 서비스 워커 · 사무실 1등 줄 그대로', () => {
  assert.match(read('app/js/engine.js'), /consensusAll: d => this\.ui\.consensusAll\?\.\(d\)/);
  const m = read('app/js/main.js');
  assert.match(m, /consensusAll: d => \{ try \{ cncard\?\.set\(d\); \}/);
  assert.match(m, /consensus: c => office\.consensus\?\.\(c\) \?\? floorCoin\(c\)/);
  assert.match(m, /cncard = setupCnCard\(\{ \$, S \}\)/);
  const h = read('app/index.html'); assert.ok(h.indexOf('id="steps"') < h.indexOf('id="cncard"') && h.indexOf('id="cncard"') < h.indexOf('id="feed"'));
  assert.match(read('app/sw.js'), /'js\/cncard\.js'/);
});

test('🤝 검사 뒤: 저장소 값이 깨져도 HTML 로 안 들어감 · 다시 정렬 · 매초 render 는 글이 같으면 안 다시 그림', () => {
  const bad = { at: 1, rows: [
    { m: 'KRW-X', nm: '<img src=x onerror=alert(1)>', k: '<b>9</b>', n: '<i>', ev: 0.1, dirs: ['<s>', 1], g: ['<u>', 0.2], o: '<o>', deb: 1 },
    { m: 'KRW-Y"><script>', nm: 'y', k: 6, n: 6, ev: 0.5 } ], none: [{ toString: () => '<z>' }, null] };
  const c = K.cnClean(bad);
  assert.deepEqual(c.rows.map(r => r.k), [6, 0]); assert.equal(c.rows[1].n, 6); assert.equal(c.rows[1].o, 'H');
  assert.deepEqual(c.rows[1].dirs.slice(0, 2), [null, 1]); assert.deepEqual(c.none, ['<z>', '']);
  const h = K.cnCardHtml(bad, { now: 2, open: new Set(['KRW-X']), noneOpen: true });
  for (const x of ['<img', '<b>9', '/<i>', '<s>', '<u>', '<script', '<z>', '<o>']) assert.ok(!h.includes(x), x);
  assert.match(h, /🗣 토론함 · 관망/);
  // 매초 render: 'n분 전' 이 같으면 innerHTML 안 씀
  let writes = 0, t = 60e3 + 1; const el = { set innerHTML(v) { writes++; }, get innerHTML() { return ''; }, addEventListener() {} };
  const cc = K.setupCnCard({ $: () => el, S: null, now: () => t });
  cc.set({ at: 1, rows: [{ m: 'KRW-B', nm: '비비', k: 5, ev: 0.3 }], none: [] });
  const w0 = writes; for (let i = 0; i < 30; i++) { t += 1000; cc.render(); }
  assert.ok(writes - w0 <= 1, `writes ${writes - w0}`);
  t += 60e3; cc.render(); assert.ok(writes > w0, '분이 바뀌면 다시 그림');
});
test('🤝 snap.picks 없어도 카드 이름은 시장 이름으로', () => {
  const d = K.cnRows([{ market: 'KRW-QQ' }], new Map([['KRW-QQ', { k: 2, ev: 0.1 }]]));
  assert.equal(d.rows[0].nm, 'QQ');
});
