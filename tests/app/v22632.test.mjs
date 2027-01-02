// v226.32: 🤖 코드 점수 1점 이하 회의 후보는 AI(강혁·동헌 토론 · 도현 · 승우) 안 부르고 코드가 관망 · 거른 후보 그림자 · 잘 오르면 0.5점으로
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
Object.assign(S.DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
const A = await import('../../app/js/agents.js');
const L = await import('../../app/js/lowcut.js');
const { aceHoldPop } = await import('../../app/js/engine.js');
const read = f => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');

const pick = (m, i, o = {}) => ({ market: m, name: `코인${i}`, ticker: { price: 1000 + i, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price: 1000 + i }, q: 0, sim: null, book: null, ...o });
const MEET = ['BULL', 'BEAR', 'ZEN', 'ACE'];
function fakeLLM(picks, aiScore, regime) {
  const seen = {};
  return { seen, async ask({ who, user }) {
    seen[who] = (seen[who] || 0) + 1;
    const items = picks.filter(p => String(user || '').includes(p.market)).map(p => ({ market: p.market, score: typeof aiScore === 'function' ? aiScore(p.market) : aiScore, view: '좋음 +5%', evidence: ['숫자 근거 +5%'] }));
    let j;
    if (who === 'VIBE') j = { regime, summary: '선호', evidence: [], items };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items };
    else return { text: `${who}`, json: null };
    return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
  } };
}
async function run({ tape, aiScore = 2, regime = 'risk_on', lowCut = 1, cfgX = {}, maxReview = 3 }) {
  S.save('preds', []);
  const picks = tape.map((_, i) => pick(`KRW-P${i}`, i));
  const llm = fakeLLM(picks, aiScore, regime);
  const ctx = { cfg: { ...S.DEFAULT_SETTINGS, stfPlan: 'off', style: 'scalp', relayUrl: '', maxReview, candidates: picks.length, openDebate: false, ...cfgX }, snap: { picks, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
    window: '21:00', minutesLeft: 150, today: '2026-12-25', weights: {}, agentLessons: () => [], needConf: 65, lowCut, openDebate: cfgX.openDebate === true, // 🗣 토론 항상 열기는 ctx·설정 둘 다 켜야 열림 (고침 2)
    newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
    tapeRead: async () => ({ summary: '', items: picks.map((p, i) => ({ market: p.market, score: tape[i] })), data: {} }) };
  const said = [];
  const r = await A.runResearch(llm, ctx, { say: (w, m) => said.push(String(m)), busy() {}, note() {}, recall: () => [] });
  return { r, llm, said, meetCalls: MEET.reduce((s, w) => s + (llm.seen[w] || 0), 0) };
}
const today = () => L.lcDay(Date.now());

test('🤖 코드 점수 1점이면 거름 · 1.01점이면 그대로 AI 심사 (점수판 cs = 화면 "코드 ○점")', async () => {
  mem.clear();
  const x = await run({ tape: [1, 1.01] });
  const b0 = x.r.board.find(b => b.market === 'KRW-P0'), b1 = x.r.board.find(b => b.market === 'KRW-P1');
  assert.equal(b0.cs, 1); assert.equal(b1.cs, 1.01);
  assert.ok(b0.total >= x.r.need && b1.total >= x.r.need, '둘 다 기준 넘은 회의 후보');
  assert.equal(b0.lc, 1); assert.equal(b0.lcs, 1); assert.equal(b1.lc, undefined);
  assert.equal(x.r.notes['KRW-P0'], '🤖 코드 점수 1점 ≤ 1 → AI 안 부름');
  assert.deepEqual(x.r.lcut.map(c => c.market), ['KRW-P0']);
  assert.ok(x.llm.seen.BULL >= 1 && x.llm.seen.BEAR >= 1, '1.01점은 토론');
  assert.equal(x.r.reason === 'lowcut', false);
  assert.ok(L.isLowCut({ cs: 1 }, 1) && !L.isLowCut({ cs: 1.01 }, 1) && L.isLowCut({ cs: -3 }, 1) && !L.isLowCut({ cs: 0.8 }, null) && !L.isLowCut({ total: 0.2 }, 1), 'cs 없는 줄(ai0·예전)은 안 거름');
});

test('🤖 일부만 거름: 남은 후보만 토론·승우 · 거른 후보는 심사 수에 안 셈 · 기준 위 관망은 비교 묶음 lcA', async () => {
  mem.clear();
  const x = await run({ tape: [0.5, 2], maxReview: 2, aiScore: m => (m === 'KRW-P0' ? 2 : 0) });
  const [b0, b1] = ['KRW-P0', 'KRW-P1'].map(m => x.r.board.find(b => b.market === m));
  assert.ok(b0.total > b1.total && b1.total >= x.r.need, '1순위가 1점 이하 · 2순위는 기준 위');
  assert.deepEqual(x.r.lcut.map(c => c.market), ['KRW-P0']);
  assert.ok(x.meetCalls > 0, '남은 후보는 AI 회의');
  assert.equal(x.r.market, 'KRW-P1', '1순위를 걸러도 회의 후보 안의 다음 후보를 1순위처럼 심사');
  assert.equal(x.r.board.find(b => b.market === 'KRW-P1').lcA, 1, '기준 위로 심사했는데 안 산 후보');
  assert.ok(x.said.some(t => /코인0: 🤖 코드 점수 0\.5점 ≤ 1 → AI 안 부름/.test(t)));
  assert.ok(!x.said.some(t => /2순위 코인0/.test(t)));
});

test('🤖 회의 후보가 다 1점 이하: 토론·도현·승우 AI 0번 · 결과 lowcut 관망 · ⏸ HOLD 간판 없음', async () => {
  mem.clear();
  const x = await run({ tape: [0.5, 0.8, -1] });
  assert.equal(x.r.reason, 'lowcut'); assert.equal(x.r.decision, 'HOLD');
  assert.equal(x.meetCalls, 0, JSON.stringify(x.llm.seen));
  assert.ok(x.llm.seen.NOVA >= 1, '분석 직원은 예전 그대로');
  assert.ok(!x.r.ace && !x.r.others?.length);
  const od = await run({ tape: [0.5, 0.8, 1], cfgX: { openDebate: true } }); // 🗣 토론 항상 열기(기본)여도 같음
  assert.equal(od.r.reason, 'lowcut'); assert.equal(od.meetCalls, 0, JSON.stringify(od.llm.seen));
  assert.ok(od.said.some(t => /🗣|토론 항상 열기|합의·점수 순위/.test(t)) || Object.values(od.r.notes).some(t => /🗣/.test(t)) || od.r.lcut.length === 3, '토론 항상 열기 길');
  assert.ok(!od.said.some(t => /다음 후보 .+를 심사합니다/.test(t)), '거를 후보를 심사한다고 말하지 않음: ' + od.said.join(' | '));
  assert.equal(aceHoldPop(x.r, { last: {}, now: Date.now() }), null, '코드가 정한 관망은 HOLD 간판 안 띄움');
  // 일부만 거른 회의: 승우 관망 후보만 간판 (거른 후보는 간판 후보가 아님)
  const mixed = { decision: 'HOLD', reason: 'ace', market: 'KRW-A', name: 'A', ace: { decision: 'HOLD', confidence: 30, summary: '약함' }, lcut: [{ market: 'KRW-B' }] };
  assert.equal(aceHoldPop(mixed, { last: {}, now: Date.now() })?.market, 'KRW-A');
});

test('🤖 ⚙ 끔(lowCut null): 예전처럼 1점 이하도 AI 심사 · 설정 칸 · 기본 자동 · 백업 열쇠', async () => {
  mem.clear();
  const x = await run({ tape: [0.5, 0.8], lowCut: null });
  assert.equal(x.r.lcut, undefined); assert.notEqual(x.r.reason, 'lowcut');
  assert.ok(x.llm.seen.BULL >= 1);
  assert.equal(S.DEFAULT_SETTINGS.lowCut, 'auto');
  assert.equal(L.lcCut({ lowCut: 'off' }), null); assert.equal(L.lcCut({ lowCut: 'auto' }), 1); assert.equal(L.lcCut({}), 1);
  const html = read('app/index.html'); assert.match(html, /<select name="lowCut"><option value="auto">[^<]+<\/option><option value="off">/);
  const U = await import('../../app/js/settingsui.js'); assert.equal(U.FIELDS.lowCut[0], 'proof');
  const main = read('app/js/main.js'); assert.match(main, /f\.elements\.lowCut\.value = c\.lowCut === 'off' \? 'off' : 'auto'/); assert.match(main, /c\.lowCut = f\.elements\.lowCut\.value === 'off' \? 'off' : 'auto'/);
  const B = await import('../../app/js/backup.js'); assert.ok(B.LEVER_KEYS.includes(L.LC.key));
  // 끄면 자동 낮추기도 안 함
  S.save('preds', rows(25, 0.6, 4)); assert.equal(L.lcTick({ lowCut: 'off' }, S.load('preds', [])), null); assert.equal(L.lcState().cut, undefined);
});

// 거른 후보 기록 줄 (점수판 TEAM 줄 lc:1 · xr = 우리 매도 규칙대로 팔았으면 · 비용 뺌)
const T0 = Date.parse('2026-12-20T03:00:00Z');
function rows(n, avg, days, o = {}) { return Array.from({ length: n }, (_, i) => ({ src: 'TEAM', at: new Date(T0 + (i % days) * 86400e3 + i * 60e3).toISOString(), market: `KRW-C${i}`, xr: +(avg + (i % 2 ? 0.2 : -0.2)).toFixed(3), lc: 1, lcs: 0.5, ...o })); }

test('🕯 그림자: 거른 후보는 점수판 기록 줄에 lc · lcs (관망 후보와 같은 xr 채점) · 비교 lcA · 성적 계산', () => {
  const eng = read('app/js/engine.js');
  assert.match(eng, /\.\.\.\(b\.lc \? \{ lc: 1, lcs: b\.lcs \} : \{\}\), \.\.\.\(b\.lcA \? \{ lcA: 1 \} : \{\}\)/);
  assert.match(eng, /lowCut: this\.lowCutNow\(\)/);
  assert.match(eng, /res\.lcut\?\.some\(x => x\.market === b\.market\)/, '거른 1등은 재회의 안 함');
  const g = L.lcStats([...rows(20, 0.3, 3), ...rows(5, -0.4, 2, { lc: undefined, lcA: 1 }), { src: 'TEAM', lc: 1, xr: null, at: new Date(T0).toISOString() }, { src: 'ZEN', lc: 1, xr: 9, at: new Date(T0).toISOString() }], { bar: 0.15 });
  assert.equal(g.n, 20); assert.equal(g.days, 3); assert.equal(g.avg, 0.3); assert.equal(g.win, 100); assert.equal(g.upN, 5); assert.equal(g.upAvg, -0.44);
  assert.equal(g.lower, true); assert.equal(g.why, 'bar');
});

test('📉 자동 낮추기: 20건↑ · 3일↑ · 평균 > 살 만함 기준이면 1 → 0.5 (한 번 알림 · 저장) · 다시 안 올림', () => {
  mem.clear();
  const cfg = { ...S.DEFAULT_SETTINGS };
  assert.equal(L.lcTick(cfg, rows(19, 0.6, 4)), null, '19건은 아직');
  mem.clear(); assert.equal(L.lcTick(cfg, rows(25, 0.6, 2)), null, '2일은 아직');
  mem.clear(); assert.equal(L.lcTick(cfg, rows(25, -0.1, 4)), null, '손해면 그대로');
  assert.equal(L.lcCut(cfg), 1);
  mem.clear();
  const t = L.lcTick(cfg, rows(25, 0.6, 4), Date.now());
  assert.ok(t?.say.startsWith('🤖 1점 이하 후보가 생각보다 잘 올라서 기준을 0.5점으로 낮춥니다'), t?.say);
  assert.equal(L.lcCut(cfg), 0.5); assert.equal(L.lcState().cut, 0.5);
  assert.equal(L.lcTick(cfg, rows(25, -2, 4), Date.now() + 3600e3), null, '나빠져도 다시 안 올림 · 알림도 한 번');
  assert.equal(L.lcCut(cfg), 0.5);
  assert.ok(L.isLowCut({ cs: 0.5 }, L.lcCut(cfg)) && !L.isLowCut({ cs: 0.9 }, L.lcCut(cfg)));
  // 10분에 한 번만 점검
  mem.clear(); const now = Date.now();
  assert.equal(L.lcTick(cfg, rows(5, 0.6, 4), now), null);
  assert.equal(L.lcTick(cfg, rows(25, 0.6, 4), now + 60e3), null, '10분 안엔 다시 안 봄');
  assert.ok(L.lcTick(cfg, rows(25, 0.6, 4), now + 11 * 60e3)?.say);
  // 살 만함 기준 아래여도 기준 위 관망 묶음보다 확실히 나으면
  const up = rows(25, -0.6, 4, { lc: undefined, lcA: 1 }).map((p, i) => ({ ...p, xr: -0.6 + (i % 2 ? 0.05 : -0.05) }));
  const g = L.lcStats([...rows(25, 0.05, 4).map((p, i) => ({ ...p, xr: 0.05 + (i % 2 ? 0.05 : -0.05) })), ...up], { bar: 0.15 });
  assert.equal(g.lower, true); assert.equal(g.why, 'up');
});

test('💸 아낀 돈 = 실제 직원 평균 비용(7일 비용 ÷ 부른 수) · 강혁+동헌+승우(+도현) · 오늘 횟수 · 현황판 한 줄', async () => {
  mem.clear();
  const d = today();
  S.save('aicost', { [d]: { BULL: 30, BEAR: 20, ACE: 100, ZEN: 40 } });
  S.save('aicache', { [d]: { BULL: { in: 10, read: 0, n: 3 }, BEAR: { in: 10, read: 0, n: 2 }, ACE: { in: 10, read: 0, n: 4 }, ZEN: { in: 10, read: 0, n: 4 } } });
  assert.equal(L.perCall('BULL'), 10); assert.equal(L.perCall('ACE'), 25); assert.equal(L.perCall('NOPE'), 0);
  assert.equal(L.lcSaveKrw(false), 10 + 10 + 25); assert.equal(L.lcSaveKrw(true), 10 + 10 + 25 + 10);
  const x = await run({ tape: [0.5, 0.8], cfgX: { zenOff: true } });
  assert.equal(x.r.reason, 'lowcut');
  const st = L.lcState().days[d], zo = A.zoOn ? null : null; void zo;
  assert.equal(st.n, 2);
  assert.ok(st.krw === 2 * 45 || st.krw === 2 * 55, String(st.krw));
  const line = L.lcLine(S.DEFAULT_SETTINGS, [], Date.now());
  assert.match(line, new RegExp(`^🤖 1점 이하 코드 판정: 오늘 2회 · AI 약 ${st.krw}원 아낌 · 거른 후보 성적`));
  assert.match(L.lcLine({ lowCut: 'off' }, []), /⚙ 끔/);
  assert.match(read('app/js/main.js'), /lcHtml\(engine\.cfg, J\.preds\(\), Date\.now\(\)\)/);
});

test('🤖 버전 · SW · README', () => {
  const sw = read('app/sw.js'); assert.match(sw, /^const V = 'pt-v228\.295';$/m); assert.ok(sw.includes("'js/lowcut.js'"));
  assert.match(read('app/js/update.js'), /APP_V = 'v228\.295'/);
  assert.match(read('app/README.md'), /v228\.4/);
  assert.match(read('app/js/journal.js'), /lowcut: \['🤖 코드 점수 1점 이하'/);
});

test('🤖 고침 2 → 🔓 v228.44 ③: 🗣 토론 항상 열기에서 거른 후보는 3개 자리를 안 씀 (4번째 후보가 대신 심사 · AI 심사 수는 그대로 3개)', async () => {
  const judged = x => [x.r.market, ...(x.r.others || []).map(o => o.market)].filter(Boolean).sort();
  mem.clear();
  const off = await run({ tape: [0.5, 2, 1.99, 1.98, 1.97], lowCut: null, aiScore: m => (m === 'KRW-P0' ? 5 : 0), cfgX: { openDebate: true } });
  mem.clear();
  const on = await run({ tape: [0.5, 2, 1.99, 1.98, 1.97], aiScore: m => (m === 'KRW-P0' ? 5 : 0), cfgX: { openDebate: true } });
  assert.deepEqual(on.r.lcut?.map(c => c.market), ['KRW-P0']);
  const jOff = judged(off), jOn = judged(on);
  assert.equal(jOff.length, 3, '끄면 앞 3개 심사: ' + jOff);
  assert.equal(jOn.length, 3, '거른 1개는 자리 안 씀 → 다음 후보로 3개: ' + jOn); // 🔓 v228.44 ③
  assert.ok(!jOn.includes('KRW-P0') && jOn.includes('KRW-P3'), '4번째 후보가 심사받음');
  assert.ok((on.llm.seen.BULL || 0) <= (off.llm.seen.BULL || 0), `AI 안 늘어남: 강혁 ${on.llm.seen.BULL} ≤ ${off.llm.seen.BULL}`);
  assert.equal(L.lcState().days[today()].n, 1);
  assert.ok(!on.said.some((t, i) => /다음 후보 코인0/.test(t)), '거른 후보를 심사한다고 안 함');
});

test('🤖 고침 2: 🔍 구조 매수는 코드가 관망으로 정한 1점 이하 후보를 같은 틱에 사지 않음 (회의 몫 met)', () => {
  const src = read('app/js/rescue.js');
  assert.match(src, /\.\.\.\(res\?\.lcut \|\| \[\]\)\.map\(x => x\?\.market\)\]\.filter\(Boolean\)\)/);
});

test('🤖 고침 2: 자동 낮추기 살 만함 갈래도 2 표준오차 · 🌵 완화 안 한 문턱', () => {
  const noisy = Array.from({ length: 20 }, (_, i) => ({ src: 'TEAM', at: new Date(T0 + (i % 4) * 86400e3 + i * 60e3).toISOString(), market: `KRW-N${i}`, xr: i % 2 ? 1.7 : -1.3, lc: 1, lcs: 0.5 })); // 평균 +0.2 · 표준편차 ~1.5
  const g = L.lcStats(noisy, { bar: 0.08 });
  assert.equal(g.avg, 0.2); assert.equal(g.enough, true);
  assert.equal(g.lower, false, '평균이 문턱 위여도 잡음이면 안 낮춤');
  assert.match(read('app/js/lowcut.js'), /bsKnobs\(cfg \|\| \{\}, \{ relax: false \}\)/);
});

test('🤖 고침 3: 점수 관문에서 1순위를 거르면 2순위 경계선 후보는 ⚙ 끔일 때처럼 심사 안 함 (거른 후보도 심사한 수로 셈)', async () => {
  for (const lowCut of [null, 1]) {
    mem.clear();
    const x = await run({ tape: [0.5, 1.2], maxReview: 2, lowCut, aiScore: m => (m === 'KRW-P0' ? 5 : 0) });
    const b1 = x.r.board.find(b => b.market === 'KRW-P1');
    assert.ok(b1.cs > 1 && b1.total < x.r.need + 0.5, '2순위는 기준 바로 위 경계선 (거름 기준 위)');
    assert.match(x.r.notes['KRW-P1'], /경계선/, `lowCut=${lowCut}: 2순위 경계선은 심사 안 함`);
    assert.ok(![x.r.market, ...(x.r.others || []).map(o => o.market)].includes('KRW-P1'));
    assert.equal(x.llm.seen.ACE || 0, 0);
  }
  assert.ok(!/다음 후보가 1순위처럼/.test(read('app/js/lowcut.js')) && !/다음 후보가 1순위처럼/.test(read('app/js/agents.js')));
});

test('🤖 고침 3: 🚦 어차피 못 사는 후보는 🚦 로 먼저 거름 (🤖 아낀 돈·횟수에 안 셈)', async () => {
  mem.clear();
  const d = today();
  S.save('aicost', { [d]: { BULL: 30, BEAR: 20, ACE: 100, ZEN: 40 } });
  S.save('aicache', { [d]: { BULL: { in: 10, read: 0, n: 3 }, BEAR: { in: 10, read: 0, n: 2 }, ACE: { in: 10, read: 0, n: 4 }, ZEN: { in: 10, read: 0, n: 4 } } });
  S.save('preds', []);
  const picks = [0.5, 0.8].map((_, i) => pick(`KRW-P${i}`, i)), llm = fakeLLM(picks, 2, 'risk_on'), before = L.lcState().days?.[d]?.n || 0;
  const ctx = { cfg: { ...S.DEFAULT_SETTINGS, stfPlan: 'off', style: 'scalp', relayUrl: '', maxReview: 3, candidates: 2, openDebate: false }, snap: { picks, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0, window: '21:00', minutesLeft: 150, today: d, weights: {}, agentLessons: () => [], needConf: 65, lowCut: 1, openDebate: false,
    canBuy: () => ({ why: '🕒 시간대 쉼' }), newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
    tapeRead: async () => ({ summary: '', items: picks.map((p, i) => ({ market: p.market, score: [0.5, 0.8][i] })), data: {} }) };
  const r = await A.runResearch(llm, ctx, { say() {}, busy() {}, note() {}, recall: () => [] });
  assert.equal(r.reason, 'pskip'); assert.equal(r.lcut, undefined); assert.equal(r.pskip.length, 2);
  assert.equal(L.lcState().days?.[d]?.n || 0, before, '🤖 횟수·아낀 돈 안 늘어남');
  assert.equal(MEET.reduce((s, w) => s + (llm.seen[w] || 0), 0), 0);
});

test('🤖 고침 3: 스윙에선 그림자 채점이 없음을 현황판 줄에 표시', () => {
  mem.clear();
  assert.match(L.lcLine({ style: 'swing' }, []), /⚡ 스캘핑에서만 채점/);
  assert.match(L.lcLine({ style: 'scalp' }, []), /아직 채점 전/);
});
