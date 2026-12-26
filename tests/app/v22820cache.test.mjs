// 💾 v228.22 다인 캐시: 서버 모드 폰 🧠 AI 비용 카드의 캐시 칸은 서버 요약으로 · 다인 교훈·승우 복기 장부 나눔 · 저장 5분/1시간
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js');
const J = await import('../../app/js/journal.js');
const H = await import('../../app/js/srvhost.js');
const VW = await import('../../app/js/viewer.js');
const AC = await import('../../app/js/acsum.js');
const N = await import('../../app/js/names.js');
const { LLM } = await import('../../app/js/llm.js');
const A = await import('../../app/js/agents.js');
const fs = await import('node:fs');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const D = '2026-12-25';

test('저장 5분·1시간: aicache 에 남김 · 저장 합계는 둘 중 큰 것 · 예전 기록(나눔 없음)도 그대로', () => {
  mem.clear(); S.save('aicache', {});
  J.addCache(D, 'INSP', { input_tokens: 100, cache_read_input_tokens: 0, cache_creation_input_tokens: 900, cache_creation_1h: 600, cache_creation_5m: 300 });
  J.addCache(D, 'INSP', { input_tokens: 100, cache_read_input_tokens: 900, cache_creation: { ephemeral_1h_input_tokens: 0, ephemeral_5m_input_tokens: 200 } }); // Batch 모양 · 합계 칸 없음
  const c = S.load('aicache', {})[D].INSP;
  assert.equal(c.w1h, 600); assert.equal(c.w5, 500); assert.equal(c.wr, 1100); assert.equal(c.in, 2200);
  // 예전 날 기록 (w1h 없음) + 새 기록
  const all = S.load('aicache', {}); all['2026-12-24'] = { INSP: { in: 1000, read: 500, n: 2, wr: 100 } }; S.save('aicache', all);
  const o = J.cacheByAgent('2026-12-24').INSP;
  assert.equal(o.n, 4); assert.equal(o.wr, 1200); assert.equal(o.w1h, 600); assert.equal(o.h1Pct, Math.round(600 / 1100 * 100));
  assert.equal(J.cacheByAgent('2026-12-24').INSP.pct, Math.round((900 + 500) / 3200 * 100));
  // 나눔 기록이 전혀 없으면 h1Pct 없음
  S.save('aicache', { [D]: { ACE: { in: 10, read: 0, n: 1, wr: 5 } } });
  assert.equal(J.cacheByAgent(D).ACE.h1Pct, null);
});

test('장부 나눔: bill 은 비용·캐시 키만 · 모델은 who(직원 설정) 그대로 · 하루 합계·예산에 그대로 들어감', async () => {
  mem.clear(); S.save('aicost', {}); S.save('aicache', {});
  const seen = [], models = [];
  const llm = new LLM({ apiKey: '', model: 'claude-sonnet-5-6', agentModels: { ACE: 'claude-opus-5-5' }, seenStore: { load: () => ({}), save() {} }, gapStore: { load: () => ({}), save() {} }, onCost: (usd, u, who) => { seen.push(who); J.addCost(D, who, usd * 1400); J.addCache(D, who, u, usd * 1400, usd); } });
  llm.client = { beta: { messages: { create: async b => { models.push(b.model); return { model: b.model, stop_reason: 'end_turn', usage: { input_tokens: 1000, output_tokens: 50, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 }, content: [{ type: 'text', text: '{"a":1}' }] }; } } } };
  const sch = { type: 'object', properties: { a: { type: 'number' } }, required: ['a'], additionalProperties: false };
  await llm.ask({ system: 's', user: 'u', schema: sch, who: 'ACE', effort: 'low' });
  await llm.ask({ system: 's', user: 'u', schema: sch, who: 'ACE', bill: 'ACE_REV', effort: 'low' });
  assert.deepEqual(seen, ['ACE', 'ACE_REV']);
  assert.equal(models[0], models[1]); // 복기도 승우 모델
  assert.ok(String(models[1]).includes('opus'));
  const cost = S.load('aicost', {})[D];
  assert.ok(cost.ACE > 0 && cost.ACE_REV > 0);
  const tot = cost.ACE + cost.ACE_REV;
  assert.ok(Math.abs(J.dayCost(D) - tot) < 1e-9); // 하루 합계 (예산 · 결산)
  assert.ok(Math.abs(J.netPnl('paper', D)[0].ai - Math.round(tot)) <= 1);
  assert.equal(J.cacheByAgent(D).ACE_REV.n, 1); assert.equal(J.cacheByAgent(D).ACE.n, 1);
  // 이름 · 원래 직원
  assert.equal(N.nameOf('INSP_REFL'), '다인 교훈'); assert.equal(N.nameOf('ACE_REV'), '승우 복기');
  assert.equal(J.baseWho('INSP_REFL'), 'INSP'); assert.equal(J.baseWho('ACE_REV'), 'ACE'); assert.equal(J.baseWho('BULL'), 'BULL');
  assert.ok(!N.rosterKo().includes('교훈')); // AI 지시문 명단은 그대로
});

test('장부 나눔: 다인 교훈(바로·Batch) · 승우 복기 부르는 곳', async () => {
  let got = null;
  await A.reflect({ ask: async o => { got = o; return { json: { lesson: 'x', tags: [], agents: [] } }; } }, { market: 'KRW-A' });
  assert.equal(got.who, 'INSP'); assert.equal(got.bill, 'INSP_REFL'); assert.equal(got.model, A.REFLECT_MODEL);
  assert.match(read('app/js/engine.js'), /this\.llm\.onCost\(x\.usd, \{ \.\.\.\(x\.usage \|\| \{\}\), side: 1 \}, 'INSP_REFL'\)/);
  assert.match(read('app/js/review.js'), /who: 'ACE', bill: 'ACE_REV', side: true/);
  const m = read('app/js/main.js');
  assert.match(m, /w === 'INSP_REFL' \? '📝 다인 교훈' : w === 'ACE_REV' \? '🧑‍💼 승우 복기'/);
  // 예전 기록(교훈이 INSP 에 섞인 날)도 그대로 보임: 키만 다름
  mem.clear(); S.save('aicost', { '2026-12-20': { INSP: 50 }, [D]: { INSP: 30, INSP_REFL: 5 } });
  assert.deepEqual(Object.fromEntries(J.costByAgent('2026-12-20')), { INSP: 80, INSP_REFL: 5 });
});

test('요약: 작고 · 이상한 키 버림 · 한도 넘으면 적게 부른 직원부터 뺌 · 폰에서 다시 풂', () => {
  const wk = { INSP: { n: 40, days: 7, pct: 81, wrPct: 12, h1Pct: 60, outPct: 30, max: 45000, read: 5, wr: 3, mk: 40, mk0: 0 }, 'bad key': { n: 3 }, ZERO: { n: 0 } };
  const td = { INSP: { n: 5, pct: 90, sv: 12.4 } };
  const p = AC.acPack(wk, td, D);
  assert.deepEqual(Object.keys(p.w), ['INSP']);
  const u = AC.acUnpack(p);
  assert.equal(u.ok, true); assert.equal(u.d, D);
  assert.deepEqual(u.cache.INSP, { n: 40, days: 7, pct: 81, wrPct: 12, h1Pct: 60, outPct: 30, max: 45000, read: 1, wr: 1, mk: 40, mk0: 0 });
  assert.deepEqual(u.cacheT.INSP, { n: 5, pct: 90, sv: 12 });
  // 큰 입력: 100명 → 한도 안
  const big = Object.fromEntries(Array.from({ length: 100 }, (_, i) => ['K' + i, { n: 1000 - i, days: 7, pct: 50, wrPct: 10, outPct: 20, max: 123456, read: 1, wr: 1, mk: 999, mk0: 3 }]));
  const pb = AC.acPack(big, big, D);
  assert.ok(JSON.stringify(pb).length <= AC.AC.max);
  assert.ok(Object.keys(pb.w).length <= AC.AC.keys);
  assert.ok('K0' in pb.w); // 많이 부른 직원은 남음
  assert.deepEqual(AC.acUnpack(null).cache, {}); assert.equal(AC.acUnpack({ w: { INSP: 'x' } }).ok, true);
});

test('서버: 캐시 요약은 따로 st 로 · 바뀔 때만 · 5초마다만 계산 · snap 에도', () => {
  const sent = []; let T = 1e6, calls = 0, val = AC.acPack({ INSP: { n: 3, days: 1, pct: 50 } }, {}, D);
  const ls = { getItem: k => (k === H.SRV_HOST_KEY ? '1' : null), setItem() {}, removeItem() {} };
  const h = H.makeSrvHost({ engine: { st: { positions: [], day: {} }, cfg: {}, tick: async () => {}, equity: () => 0 }, S: { load: () => null }, ls, emit: f => sent.push(f), ui: {}, setI: () => 0, now: () => T, acSum: () => { calls++; return val; } });
  h.emitLoop();
  const acs = () => sent.filter(f => f.t === 'st' && f.d.ac);
  assert.equal(acs().length, 1); assert.deepEqual(Object.keys(acs()[0].d), ['ac']);
  assert.ok(JSON.stringify(acs()[0]).length < H.EMIT.acMax + 50);
  T += 250; h.emitLoop(); assert.equal(calls, 1); assert.equal(acs().length, 1); // 5초 안: 계산도 안 함
  T += H.EMIT.acMs; h.emitLoop(); assert.equal(calls, 2); assert.equal(acs().length, 1); // 같음 → 안 보냄
  val = AC.acPack({ INSP: { n: 4, days: 1, pct: 60 } }, {}, D);
  T += H.EMIT.acMs; h.emitLoop(); assert.equal(acs().length, 2); assert.equal(acs()[1].d.ac.w.INSP[0], 4);
  assert.equal(h.api.snap().ac.w.INSP[0], 4);
  // 계산 실패 · 너무 큰 값: 지난 것 그대로 · 안 보냄
  val = { d: D, w: { X: 'y'.repeat(H.EMIT.acMax + 10) } };
  T += H.EMIT.acMs; h.emitLoop(); assert.equal(acs().length, 2);
  // acSum 없는 예전 호출: ac 없음
  const s2 = []; const h2 = H.makeSrvHost({ engine: { st: { positions: [], day: {} }, cfg: {}, tick: async () => {}, equity: () => 0 }, S: { load: () => null }, ls, emit: f => s2.push(f), ui: {}, setI: () => 0 });
  h2.emitLoop(); assert.ok(!s2.some(f => f.d?.ac)); assert.equal(h2.api.snap().ac, undefined);
});

test('폰: st·snap 의 ac 를 V.M 에 · 비용 카드는 서버 모드면 서버 요약 (서버) · 아니면 이 기기 aicache', () => {
  const engine = { cfg: { relayIP: '1.2.3.4', relayKey: 'k'.repeat(20), mode: 'live' }, st: { positions: [], day: {}, watch: { coins: [] } }, prices: {}, timer: null, stop() {}, start() {}, reload() {} };
  const v = VW.makeViewer({ engine, ui: {}, doc: null, ls: globalThis.localStorage, dev: 'ph-9', fetchImpl: async () => ({ ok: false, status: 404, text: async () => '{}' }), setI: () => 0, setT: () => 0, LP: null, toast: () => {}, tgMute: () => {}, pushLog: () => {}, confirm: () => true, lastRes: () => null });
  v.V.on = true;
  const ac = AC.acPack({ INSP: { n: 9, days: 2, pct: 77 } }, { INSP: { n: 2, pct: 80 } }, D);
  v.frame({ t: 'st', q: 1, d: { ac } });
  assert.deepEqual(v.V.M.ac, ac);
  assert.equal(AC.acUnpack(v.V.M.ac).cache.INSP.pct, 77);
  const m = read('app/js/main.js');
  assert.match(m, /function srvCacheView\(\) \{[^\n]*viewer\?\.on[^\n]*acUnpack\(V\.M\?\.ac\)/);
  assert.match(m, /\{ cache, cacheT \} = srvAc \|\| \{ cache: J\.cacheByAgent\(wk\), cacheT: J\.cacheByAgent\(today\) \}/);
  assert.match(m, /<th>💾 캐시\$\{svL\}<\/th><th>📤 출력\$\{svL\}<\/th><th>📏 최대\$\{svL\}<\/th>/);
  assert.match(m, /acSum: \(\) => \{[^\n]*acPack\(J\.cacheByAgent\(wk\), J\.cacheByAgent\(td\), td\)/);
  assert.match(read('app/js/viewdata.js'), /'aicache'/); // 폰 aicache 는 여전히 동기화 안 함 (서버가 요약을 보냄)
});

test("'기타' (who 없이 부른 AI) 캐시 줄도 서버 → 폰으로 감 (ASCII 키 ETC 로 보내고 다시 '기타')", () => {
  const c = { n: 3, days: 1, pct: 40, wrPct: 10, h1Pct: null, outPct: 20, max: 900, read: 1, wr: 1, mk: 0, mk0: 0 };
  const p = AC.acPack({ '기타': c, INSP: { ...c, n: 5 } }, { '기타': { n: 2, pct: 50, sv: 3 } }, D);
  assert.ok('ETC' in p.w && !('기타' in p.w)); assert.equal(p.w.ETC[11], 2);
  const u = AC.acUnpack(p);
  assert.equal(u.cache['기타'].n, 3); assert.equal(u.cacheT['기타'].n, 2); assert.equal(u.cache.INSP.n, 5);
  assert.ok(!('ETC' in u.cache));
  // 진짜 ETC 키와 '기타' 가 같이 있으면 '기타' 쪽만 (덮어쓰지 않음)
  const q = AC.acPack({ ETC: { ...c, n: 9 }, '기타': c }, {}, D);
  assert.equal(Object.keys(q.w).length, 1); assert.equal(q.w.ETC[0], 3);
  // 이상한 한글 키는 여전히 버림
  assert.deepEqual(AC.acPack({ '다른': c }, {}, D).w, {});
});
