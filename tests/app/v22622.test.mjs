// v226.22: ⏸ 승우 관망 HOLD 간판 + 🔟 '후보 밖' 표시 바로잡기
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
Object.assign(S.DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
const A = await import('../../app/js/agents.js');
const { boardRows, aiSplit, calcLines } = await import('../../app/js/scorebar.js');
const { fxOf, reactPlan, TINT, SIGNLOOK } = await import('../../app/js/fx3d.js');
const { aceHoldPop, HOLD_SIGN } = await import('../../app/js/engine.js');
const read = f => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');

// ── 🔟 진짜 runResearch 를 가짜 AI 로 (위험 회피 · AI 직원은 본 코인마다 같은 점수)
const pick = (m, i, o = {}) => ({ market: m, name: `코인${i}`, ticker: { price: 1000 + i, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price: 1000 + i }, q: 0, sim: null, book: null, ...o });
function fakeLLM(picks, aiScore, regime) {
  const seen = {};
  return { seen, async ask({ who, user }) {
    seen[who] = (seen[who] || '') + String(user || '');
    const items = picks.filter(p => String(user || '').includes(p.market)).map(p => ({ market: p.market, score: aiScore, view: '위험 회피 15% 하락', evidence: ['숫자 근거 -15%'] }));
    let j;
    if (who === 'VIBE') j = { regime, summary: '회피', evidence: [], items };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items };
    else return { text: `${who}`, json: null };
    return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
  } };
}
async function run({ tape, sqz = [], focus = [], aiScore = -1, regime = 'risk_off', calib, cfgX = {} }) {
  S.save('preds', []);
  const picks = tape.map((_, i) => pick(`KRW-P${i}`, i, { ...(sqz.includes(i) ? { sim: { squeeze: { fired: true } }, sqStats: { enough: true, avg: 0.3 } } : {}), ...(focus.includes(i) ? { focus: true } : {}) }));
  const llm = fakeLLM(picks, aiScore, regime);
  const ctx = { cfg: { ...S.DEFAULT_SETTINGS, scoreCenter: 'off' /* ⚖ v228.x 영점 끔 = 예전 합계 */, barLow: 'off', stfPlan: 'off', style: 'scalp', relayUrl: '', maxReview: 1, candidates: picks.length, ...cfgX }, snap: { picks, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
    window: '21:00', minutesLeft: 150, today: '2026-12-25', weights: {}, agentLessons: () => [], needConf: 65, ...(calib ? { calib } : {}),
    newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
    tapeRead: async () => ({ summary: '', items: picks.map((p, i) => ({ market: p.market, score: tape[i] })), data: {} }) };
  const said = [];
  const r = await A.runResearch(llm, ctx, { say: (w, m) => said.push(String(m)), busy() {}, note() {}, recall: () => [] });
  return { r, llm, said };
}

test('🔟 A 위험 회피 (스크린샷 모양): 화면 위 5줄은 AI 직원이 본 코인 · 자리 = 코드 점수 1~5등 · AI 몫이 보임', async () => {
  const { r } = await run({ tape: [1, 1, 1, 1, 1, 0.75, 0.75, 0.5, 0.5, 0.5], aiScore: -2 });
  assert.equal(r.regime, 'risk_off');
  const seen = r.board.filter(b => !b.ai0), out = r.board.filter(b => b.ai0);
  assert.deepEqual(seen.map(b => b.market).sort(), ['KRW-P0', 'KRW-P1', 'KRW-P2', 'KRW-P3', 'KRW-P4'], 'AI 자리 = 코드 1점 코인 5개');
  // 자리는 코드 점수 순: 자리 밖 코인의 코드 점수 ≤ 자리 받은 코인의 코드 점수 (화면에 보이는 cs 그대로)
  assert.ok(Math.max(...out.map(b => b.cs)) <= Math.min(...seen.map(b => b.cs)), '자리 밖 코드 점수가 자리 받은 코인보다 높지 않음');
  // 점수판 합계 순으로는 AI 감점 받은 코인이 아래 (예전 화면 그대로 그리면 1~5등이 '후보 밖')
  assert.ok(r.board.slice(0, 5).every(b => b.ai0), '합계 순 그대로면 위 5줄이 ai0 (버그 모양 재현)');
  // 화면 순서 (boardRows): AI 본 줄 먼저 → 머리 줄 → 안 본 줄 코드 점수 순
  const rows = boardRows(r.board);
  assert.ok(rows.slice(0, 5).every(b => !b.ai0 && !b.hd), '화면 위 5줄에 후보 밖 없음');
  assert.match(rows[5].hd, /🔟 AI 직원.*안 본 후보 5개 · 코드 점수 순/);
  const o = rows.slice(6); assert.deepEqual(o.map(b => b.cs), [...o.map(b => b.cs)].sort((a, b) => b - a));
  // AI 본 줄: '코드 1점 · AI 직원 −N점' (왜 내려갔는지)
  for (const b of seen) { assert.equal(b.cs, 1); assert.match(aiSplit(b), /^코드 1점 · AI 직원 -\d/); }
  for (const b of out) { assert.equal(aiSplit(b), '', 'ai0 줄은 AI 몫 줄 없음'); assert.equal(b.total, b.cs); }
  // 설명: 자리 꽉 참 (5등 코드 점수) · 숫자는 코드 점수
  assert.match(r.notes['KRW-P5'], /🔟 AI 직원 안 봄: AI 자리 5개는 코드 점수 더 높은 코인 몫 \(5등 1점\) · 코드 점수만 0\.75점/);
  assert.match(r.notes['KRW-P0'], /기준\(2점\) 미달/);
});

test('🔟 B 스퀴즈 가점도 자리 고르기에: 화면 1등(코드 1.4)이 AI 자리 밖이 되지 않음 (매매 영향 고침)', async () => {
  const { r, llm } = await run({ tape: [1, 1, 1, 1, 1, 1, 1, 0.9, 0.5, 0.5], sqz: [7], aiScore: 0, regime: 'risk_on' });
  const p7 = r.board.find(b => b.market === 'KRW-P7');
  assert.ok(!p7.ai0, '스퀴즈 코인은 AI 자리');
  assert.ok(['TARO', 'NOVA', 'VIBE'].some(w => String(llm.seen[w] || '').includes('KRW-P7')), 'AI 직원이 실제로 봄');
  assert.ok(['TARO', 'NOVA', 'VIBE'].every(w => !String(llm.seen[w] || '').includes('KRW-P9')), '코드 0.5점 코인은 AI 글에 없음');
  const seen = r.board.filter(b => !b.ai0), out = r.board.filter(b => b.ai0);
  assert.equal(seen.length, 5);
  assert.ok(Math.max(...out.map(b => b.cs)) <= Math.min(...seen.map(b => b.cs)));
});

test('🔟 C 📏 환산표가 0점을 마이너스로: 자리 밖 줄 합계 = 진짜 코드 점수 · 이유는 "기준에 못 닿아 AI 안 부름"', async () => {
  const neg = [-1, -0.6, -0.3, -0.2, -0.1];
  const { r } = await run({ tape: [1.5, 1.5, 1, 1, 0.75, 0.75, 0.75, 0.75, 0.75, 0.5], aiScore: -2, calib: { mix: 1, TARO: neg, NOVA: neg, VIBE: neg } });
  const p2 = r.board.find(b => b.market === 'KRW-P2');
  assert.ok(p2.ai0); assert.equal(p2.total, 1, '예전엔 0점 환산값이 섞여 0.1점'); assert.equal(p2.cs, 1);
  assert.match(r.notes['KRW-P2'], /🔟 AI 직원 안 부름: AI 직원이 최고 점수를 줘도 기준\(1점\)에 못 닿아요 \(코드 1점 \+ AI 최고 -?[\d.]+점\) · 코드 점수만 1점/);
  assert.doesNotMatch(r.notes['KRW-P2'], /후보 밖/);
  const rows = boardRows(r.board);
  assert.ok(rows.slice(0, 2).every(b => !b.ai0 && !b.hd), 'AI 본 2개가 맨 위');
});

test('🔟 화면 순서: AI 본 줄만 · 안 본 줄만 · 예전 기록(cs 없음)은 그대로 / 머리 줄 없음', () => {
  const a = [{ market: 'A', total: 2 }, { market: 'B', total: 1 }];
  assert.deepEqual(boardRows(a), a);
  const z = [{ market: 'A', total: 1, ai0: 1 }, { market: 'B', total: 2, ai0: 1 }];
  assert.deepEqual(boardRows(z), z, '전부 ai0 면 그대로');
  const m = boardRows([{ market: 'X', total: 0.5, ai0: 1 }, { market: 'Y', total: 0.9, ai0: 1 }, { market: 'S', total: -1 }]);
  assert.deepEqual(m.map(b => b.market || 'hd'), ['S', 'hd', 'Y', 'X'], 'cs 없으면 합계로 정렬');
  assert.equal(aiSplit({ total: 1, cs: 1 }), ''); assert.equal(aiSplit({ total: 1.5, cs: 1 }), '코드 1점 · AI 직원 +0.5점'); assert.equal(aiSplit({ total: 1, pre: true, cs: 0 }), '');
  // main.js 가 boardRows·aiSplit 으로 그림
  const mj = read('app/js/main.js');
  assert.match(mj, /boardRows\(r\.board\)\.map\(b => b\.hd \?/); assert.match(mj, /aiSplit\(b\)/);
});

test('🔟 회의 전 자리 고르기 = 점수판과 같은 코드 가점 (스퀴즈·차트 특징·매매법 자리·몰림 한 번만)', () => {
  const ag = read('app/js/agents.js');
  assert.match(ag, /SUW \* suPart\(p\), code = c0 \+ sqB\(p\) \* qXo\(p\) \+ cfA\(p\) \+ s2B\(p\) - \(bc0\(p\)\?\.dup \|\| 0\)/);
  assert.equal((ag.match(/const sqB = /g) || []).length, 1, '한 곳에서만 정의');
  assert.equal((ag.match(/const cfo = /g) || []).length, 1);
  assert.match(ag, /out = aiOut\.has\(p\.market\) \? aiSet : null/);
});

// ── ⏸ HOLD 간판
const aceR = (m, o = {}) => ({ market: m, name: `코인${m}`, reason: 'ace', decision: 'HOLD', ace: { decision: 'HOLD', confidence: 22, risk_codes: [], summary: '거래량이 약해서 지금은 기다립니다. 다음에' }, ...o });

test('⏸ fxOf: HOLD 회색 간판 · 알약 "코인 · 확신 22%" · 짧은 이유 · 꽃종이·반응·조명 없음', () => {
  const f = fxOf({ kind: 'hold', name: '헤데라', conf: 22, by: '승우', why: '거래량 약함' });
  assert.equal(f.fx, 'hold'); assert.equal(f.big, 'HOLD'); assert.equal(f.color, '#9aa4b2');
  assert.equal(f.pill.name, '헤데라'); assert.equal(f.pill.main, '확신 22%'); assert.equal(f.pill.tone, 'pass'); assert.equal(f.pill.why, '거래량 약함');
  assert.deepEqual(f.card, ['HOLD 헤데라', '승우 관망 · 확신 22%']);
  assert.match(f.sr, /^HOLD 헤데라 승우 관망 · 확신 22% · 거래량 약함$/);
  assert.deepEqual(reactPlan('hold', { zen: 'ZEN', meet: ['ACE', 'BULL'] }), {});
  assert.equal(TINT.hold, undefined); assert.deepEqual(SIGNLOOK.hold, SIGNLOOK.pass);
  const fx = read('app/js/fx3d.js');
  assert.match(fx, /c\.cf = !reduced && \(info\.fx === 'win' \|\| info\.fx === 'bonus' \|\| info\.fx === 'buy'\)/, '꽃종이는 WIN·BONUS·BUY 만');
  assert.match(read('app/style.css'), /\.fxpill\.pass,\.fxpill\.hold\{background:#f7f4f0\}/);
  // 픽셀 사무실: PASS 와 같은 pxPop 길
  const mj = read('app/js/main.js');
  assert.match(mj, /o\.kind === 'hold' \? \['⏸ HOLD', '#9aa4b2'\]/); assert.match(mj, /o\.kind !== 'hold' && o\.pnl >= 0/);
});

test('⏸ aceHoldPop: 승우 관망만 · 산 회의·도현 PASS·AI 오류·다인·맛보기 코인은 안 띄움 · 같은 코인 10분에 한 번', () => {
  const now = 1e12;
  const p = aceHoldPop(aceR('KRW-A'), { now, who: '승우' });
  assert.deepEqual(p, { market: 'KRW-A', pop: { kind: 'hold', name: '코인KRW-A', conf: 22, by: '승우', why: '거래량이 약해서 지금은 기다립니다' } }, '첫 문장만');
  assert.equal(aceHoldPop({ ...aceR('KRW-A'), ace: { decision: 'HOLD', confidence: 22, summary: '거래량이 너무 약하고 저항선 바로 아래라 지금은 기다립니다' } }, { now }).pop.why, '거래량이 너무 약하고 저항선 바…', '길면 18자로');
  assert.equal(aceHoldPop({ ...aceR('KRW-A'), decision: 'BUY', ace: { decision: 'BUY', confidence: 80 } }, { now }), null, 'BUY');
  assert.equal(aceHoldPop({ ...aceR('KRW-A'), reason: 'zen', zen: { verdict: 'HOLD' } }, { now }), null, '도현 PASS');
  assert.equal(aceHoldPop({ market: 'KRW-A', reason: 'error', decision: 'HOLD', err: 'x' }, { now }), null, 'AI 오류');
  assert.equal(aceHoldPop({ market: 'KRW-A', reason: 'insp', decision: 'HOLD', ace: { decision: 'HOLD', confidence: 30 } }, { now }), null, '다인');
  assert.equal(aceHoldPop({ market: 'KRW-A', reason: 'zocap', decision: 'HOLD' }, { now }), null, '승우 한도');
  assert.equal(aceHoldPop({ ...aceR('KRW-A'), decision: 'HOLD', ace: { decision: 'BUY', confidence: 40 } }, { now }), null, '매수 의견·확신 부족은 관망 간판 아님');
  assert.equal(aceHoldPop({ board: [], decision: 'HOLD', reason: 'weak' }, { now }), null, '토론 안 한 회의');
  assert.equal(aceHoldPop(aceR('KRW-A'), { now, skip: 'KRW-A' }), null, '⏱ 맛보기로 지금 사는 코인');
  assert.equal(aceHoldPop(aceR('KRW-A'), { now, last: { 'KRW-A': now - 9 * 60e3 } }), null, '10분 안');
  assert.ok(aceHoldPop(aceR('KRW-A'), { now, last: { 'KRW-A': now - HOLD_SIGN.gapMin * 60e3 } }), '10분 지나면 다시');
  assert.ok(aceHoldPop(aceR('KRW-A'), { now, last: { 'KRW-B': now } }), '다른 코인은 그대로');
  // 여러 후보 회의: 하나만 (승우가 마지막으로 관망한 후보 aceHold)
  const multi = { ...aceR('KRW-A'), others: [aceR('KRW-B', { ace: { decision: 'HOLD', confidence: 35, risk_codes: [] } }), { market: 'KRW-C', reason: 'error', decision: 'HOLD' }], aceHold: 'KRW-B' };
  const m = aceHoldPop(multi, { now }); assert.equal(m.market, 'KRW-B'); assert.equal(m.pop.conf, 35);
  assert.equal(aceHoldPop({ ...multi, aceHold: undefined }, { now }).market, 'KRW-B', 'aceHold 없으면 마지막');
  // 맨 앞 후보가 오류여도 다른 후보가 승우 관망이면 그 하나
  assert.equal(aceHoldPop({ market: 'KRW-C', reason: 'error', decision: 'HOLD', others: [aceR('KRW-A')] }, { now }).market, 'KRW-A');
  // 이유: 리스크 코드가 있으면 그것
  assert.equal(aceHoldPop({ ...aceR('KRW-A'), ace: { decision: 'HOLD', confidence: 22, risk_codes: ['thin_book'], summary: '긴 글' } }, { now }).pop.why, '호가 얇음·밀림 큼');
});

test('⏸ 엔진: 회의 끝에 한 번만 (도현 PASS 와 else · 대기 작전 재확인 길엔 없음) · 회의는 aceHold 를 넘김', () => {
  const eng = read('app/js/engine.js');
  assert.match(eng, /this\.ui\.popup\?\.\(zenNope\([^\n]+\n\s+else \{ try \{ const hp = aceHoldPop\(res, \{ last: \(this\.holdAt \|\|= \{\}\), now: Date\.now\(\), skip: tp\?\.market \|\| null, who: nameOf\('ACE'\), remeet: this\.st\.reMeet\?\.market \|\| null \}\)/);
  assert.equal((eng.match(/aceHoldPop\(res, \{ last: /g) || []).length, 1, '정기·재회의 결과 한 곳에서만');
  const rc = eng.slice(eng.indexOf('  async recheck(w, p) {'), eng.indexOf('  async recheck(w, p) {') + 4000);
  assert.doesNotMatch(rc, /aceHoldPop|kind: 'hold'/, '대기 작전 재확인엔 간판 없음');
  const ag = read('app/js/agents.js');
  assert.match(ag, /const aH = results\.filter\(r => r\?\.reason === 'ace' && r\.decision === 'HOLD' && r\.ace\?\.decision === 'HOLD'\)\.at\(-1\)/);
  assert.match(ag, /\.\.\.\(aH \? \{ aceHold: aH\.market \} : \{\}\)/);
});

// ── 🔧 v226.22 고침 1
test('🔧 고침 1: 🎯 부른 코인이 코드 점수 낮아도 자리를 받으면 "코드 점수 더 높은 코인 몫" 대신 진짜 이유', async () => {
  const { r } = await run({ tape: [1, 1, 1, 1, 1, 0.9, 0.5, 0.5, 0.5, 0.3], focus: [9], aiScore: -2 });
  assert.ok(!r.board.find(b => b.market === 'KRW-P9').ai0, '부른 코인(코드 0.3)은 자리');
  const p4 = r.board.find(b => b.market === 'KRW-P4'); assert.ok(p4.ai0); assert.equal(p4.cs, 1);
  assert.match(r.notes['KRW-P4'], /🔟 AI 직원 안 봄: AI 자리 5개 꽉 참 · 🎯 부른 코인 먼저 \(코인9\) · 코드 점수만 1점/);
  assert.doesNotMatch(r.notes['KRW-P4'], /코드 점수 더 높은 코인 몫/);
  // 📐 차트 자리 후보(AI 최고점 ×1.5)도 같은 길
  const ag = read('app/js/agents.js');
  assert.match(ag, /ovL = low\.filter\(s => !fo\.includes\(s\) && ov\(s\.p\) && !ov\(r\.p\)\)/);
  assert.match(ag, /📐 차트 자리 후보는 AI 최고점 ×1\.5라 앞/);
});

test('🔧 고침 1: 💸 회의 열기는 예전 점수 그대로 (가점으로 회의가 새로 열리지 않음 · AI 비용·매수 기회 그대로) · 계산 보기 합이 맞음', async () => {
  const neg = [-1, -0.6, -0.3, -0.2, -0.1];
  // 코드 1.2 + 스퀴즈 +0.5 = 1.7 · AI 최고 −0.3 → 새 점수면 1.4 ≥ 1 (회의 열림) · 예전 점수 0.9 < 1 → 그대로 안 엶
  const { r, said } = await run({ tape: [1.2, 0.5], sqz: [0], aiScore: 0, regime: 'risk_on', calib: { mix: 1, TARO: neg, NOVA: neg, VIBE: neg } });
  assert.equal(r.reason, 'precheck');
  assert.ok(said.some(m => /코드 점수 1\.2점 \+ AI 직원이 평소 주는 높은 점수 -0\.3점 = 0\.9점/.test(m)));
  const b = r.board.find(x => x.market === 'KRW-P0'); assert.equal(b.total, 1.2, '회의 전 점수판 = 회의를 정한 점수');
  assert.equal(r.calc['KRW-P0'].ai, -0.3);
  assert.ok(b.total + r.calc['KRW-P0'].ai < r.pre.min, '계산 보기 "AI 회의 안 함"과 맞음');
  const ag = read('app/js/agents.js');
  assert.match(ag, /if \((?:!topP \|\| topP|top)\.best0 < minNeed\) \{/); // 💪 v228.91: 더한 강한 코인(sgInj)만으론 회의 안 엶
  assert.match(ag, /rows\.filter\(r => \(r\.best0 \?\? r\.best\) >= minNeed\)\.sort\(\(a, b\) => fo\(b\.p\) - fo\(a\.p\) \|\| b\.best - a\.best/, '자격은 예전 · 순서는 새 점수');
});

test('🔧 고침 1: aiPicksOf 자격은 best0 · 순서는 best', () => {
  const P = ['a', 'b', 'c'].map(m => ({ market: m }));
  const rows = [{ p: P[0], best: 3, best0: 0.5 }, { p: P[1], best: 1.2, best0: 1.2 }, { p: P[2], best: 2, best0: 1.1 }];
  assert.deepEqual(A.aiPicksOf(P, rows, 1, 1).map(p => p.market), ['c'], 'a 는 가점으로만 닿음 → 자격 없음 · c 가 b 보다 앞');
  assert.deepEqual(A.aiPicksOf(P, [{ p: P[0], best: 3 }], 1, 5).map(p => p.market), ['a'], 'best0 없으면 best');
});

test('🔧 고침 1: 🤖 코드가 승우 대신 정한 관망은 "승우 관망" 간판 안 띄움', () => {
  const now = 1e12;
  assert.equal(aceHoldPop({ ...aceR('KRW-A'), ace: { decision: 'HOLD', confidence: 30, risk_codes: [], summary: '리스크 팀 2명이 반대', code: true } }, { now, who: '승우' }), null);
  assert.equal(aceHoldPop({ ...aceR('KRW-A'), others: [aceR('KRW-B', { ace: { decision: 'HOLD', confidence: 30, code: true } })], aceHold: 'KRW-B' }, { now }).market, 'KRW-A', '진짜 승우 관망만');
});

// ── 🔧 v226.22 고침 2
test('🔧 고침 2: 가점으로만 기준에 닿는 코인은 "최고 점수를 줘도 못 닿아요" 대신 진짜 이유 (자격은 그대로 가점 빼고)', async () => {
  const neg = [-1, -0.6, -0.3, -0.2, -0.1];
  const { r, said } = await run({ tape: [1.2, 1.3, 0.2], sqz: [0], aiScore: 0, regime: 'risk_on', calib: { mix: 1, TARO: neg, NOVA: neg, VIBE: neg } });
  const p0 = r.board.find(b => b.market === 'KRW-P0'); assert.ok(p0.ai0, '자격은 그대로 (가점 빼고 0.9 < 1)'); assert.equal(p0.cs, 1.7);
  assert.match(r.notes['KRW-P0'], /가점 빼면 코드 1\.2점 \+ AI 최고 -0\.3점 = 0\.9점으로 기준\(1점\) 미달 → AI 자리 자격 없음 \(가점 넣으면 1\.4점/);
  assert.doesNotMatch(r.notes['KRW-P0'], /최고 점수를 줘도/);
  assert.match(r.notes['KRW-P2'], /AI 직원이 최고 점수를 줘도 기준\(1점\)에 못 닿아요 \(코드 0\.2점/, '가점 없는 코인은 예전 글');
  assert.ok(said.some(m => /가점 빼면\(1개는 가점 넣어야만 닿음\)/.test(m)));
});

test('🔧 고침 2: 💸 회의 전 점수판은 가점 빼고라고 이름표 · 계산 보기도', async () => {
  const neg = [-1, -0.6, -0.3, -0.2, -0.1];
  const { r } = await run({ tape: [1.2, 0.5], sqz: [0], aiScore: 0, regime: 'risk_on', calib: { mix: 1, TARO: neg, NOVA: neg, VIBE: neg } });
  assert.equal(r.reason, 'precheck');
  assert.match(r.notes['KRW-P0'], /\(가점 빼고 코드 1\.2점 \+ AI 최고 -0\.3점 · AI 회의 안 함 · 회의가 열리면 가점 넣어 코드 1\.7점\)/);
  assert.doesNotMatch(r.notes['KRW-P1'], /가점/);
  assert.equal(r.calc['KRW-P0'].g0, 0.5); assert.equal(r.calc['KRW-P1'].g0, undefined);
  const L = calcLines(r, 'KRW-P0').join('\n');
  assert.match(L, /가점 \+0\.5점은 💸 회의 전 점검에 안 셈 · 회의가 열리면 코드 점수 \+1\.7점/);
  assert.match(L, /코드 점수 합 \(가점 빼고\) \+1\.2점/);
});

test('🔧 고침 2: 바로 재회의할 코인의 HOLD 간판엔 "🔁 바로 재회의"', () => {
  const now = 1e12;
  assert.match(aceHoldPop(aceR('KRW-A'), { now, remeet: 'KRW-A' }).pop.why, /· 🔁 바로 재회의$/);
  assert.doesNotMatch(aceHoldPop(aceR('KRW-A'), { now, remeet: 'KRW-B' }).pop.why, /재회의/);
  assert.match(read('app/js/engine.js'), /remeet: this\.st\.reMeet\?\.market \|\| null \}\)/);
});

test('🔧 고침 3: 승우 매수지만 확신 모자라 아무도 통과 못 한 회의(noPass)는 다른 후보의 관망 간판을 가리지 않음', () => {
  const now = 1e12;
  const A0 = { market: 'KRW-A', name: 'A', reason: 'ace', decision: 'BUY', ace: { decision: 'BUY', confidence: 50 } };
  const res = { ...A0, others: [aceR('KRW-B')], extras: [], aceHold: 'KRW-B', noPass: 1 };
  assert.equal(aceHoldPop(res, { now }).market, 'KRW-B');
  assert.equal(aceHoldPop({ ...res, noPass: undefined }, { now }), null, '통과한 매수 회의는 그대로 안 띄움');
  assert.match(read('app/js/agents.js'), /\.\.\.\(!win && main\.decision === 'BUY' \? \{ noPass: 1 \} : \{\}\) \}/);
});

test('🔧 고침 3: 다인(insp)·한도(zocap) 결론 회의는 다른 후보가 승우 관망이어도 간판 안 띄움 · AI 오류는 그대로 다른 후보', () => {
  const now = 1e12;
  assert.equal(aceHoldPop({ market: 'KRW-C', name: 'C', reason: 'insp', decision: 'HOLD', others: [aceR('KRW-A')], aceHold: 'KRW-A' }, { now }), null);
  assert.equal(aceHoldPop({ market: 'KRW-C', name: 'C', reason: 'zocap', decision: 'HOLD', others: [aceR('KRW-A')], aceHold: 'KRW-A' }, { now }), null);
  assert.equal(aceHoldPop({ market: 'KRW-C', reason: 'error', decision: 'HOLD', others: [aceR('KRW-A')] }, { now }).market, 'KRW-A');
});

test('🔧 고침 3: 회의 전 코드 점수가 없으면(⚙ 미리 점검 끔) 자리 밖 줄은 "시완 순서 앞 5개만" 진짜 이유', async () => {
  const { r } = await run({ tape: [0.1, 0.1, 0.1, 0.1, 0.1, 1, 1, 1], aiScore: -2, cfgX: { preCheck: false } });
  const out = r.board.filter(b => b.ai0); assert.ok(out.length >= 1);
  for (const b of out) { assert.match(r.notes[b.market], /🔟 AI 직원 안 봄: 회의 전 코드 점수가 없어\(스윙·⚙ 미리 점검 끔\) 🎯 부른 코인·🎲 시완 추천·시완 순서 앞 5개만 봐요 · 코드 점수만 /); assert.doesNotMatch(r.notes[b.market], /후보 밖/); }
});

test('🔧 고침 4: 절전 중 HOLD·PASS 가 뒤에 와도 돈 결과(WIN·LOSE·BUY·BONUS)가 남음 · 같은 급이면 마지막', async () => {
  const { FxQueue, fxRank } = await import('../../app/js/fx3d.js');
  const run = items => { const played = []; let mode = 'stop', t = 0, pend = null;
    const q = new FxQueue({ play: o => { played.push(fxOf(o).big + ' ' + o.name); return 10; }, mode: () => mode, now: () => t, timer: f => { pend = f; return 1; }, clear() { pend = null; } });
    for (const o of items) { t += 1000; q.push(o); }
    t += 5000; pend && pend(); mode = 'render'; q.kick(); while (pend) { const f = pend; pend = null; f(); }
    return { played, dropped: q.dropped }; };
  assert.deepEqual(run([{ kind: 'sell', name: '비트코인', pct: 1.2, pnl: 3400 }, { kind: 'hold', name: '헤데라', conf: 22 }]), { played: ['WIN! 비트코인'], dropped: 1 });
  assert.deepEqual(run([{ kind: 'buy', name: '리플', krw: 5e4 }, { kind: 'nope', name: '이더' }, { kind: 'hold', name: '헤데라' }]).played, ['BUY! 리플']);
  assert.deepEqual(run([{ kind: 'sell', name: '가', pnl: -100 }, { kind: 'buy', name: '나', krw: 1 }, { kind: 'hold', name: '다' }]).played, ['BUY! 나']); // 같은 급이면 마지막
  assert.deepEqual(run([{ kind: 'hold', name: '가' }, { kind: 'hold', name: '나' }]).played, ['HOLD 나']);
  assert.equal(fxRank({ kind: 'hold' }), 0); assert.equal(fxRank({ kind: 'nope' }), 0); assert.equal(fxRank({ kind: 'part' }), 1);
});

test('🔧 고침 4: 🚦 깔때기 ai0 줄 이유 = 회의 노트와 같은 말 (기준 미달 · 자리 꽉 참 · 앞 N개)', async () => {
  const F = await import('../../app/js/funnel.js');
  const notes = {
    'KRW-R': '🔟 AI 직원 안 부름: AI 직원이 최고 점수를 줘도 기준(3점)에 못 닿아요 (코드 1점 + AI 최고 1점) · 코드 점수만 1점',
    'KRW-L': '🔟 AI 직원 안 부름: 가점 빼면 코드 1점 + AI 최고 1점 = 2점으로 기준(3점) 미달 → AI 자리 자격 없음 (가점 넣으면 3점 · 자격은 가점 빼고 봐요) · 코드 점수 2점 (가점 포함)',
    'KRW-F': '🔟 AI 직원 안 봄: AI 자리 5개는 코드 점수 더 높은 코인 몫 (5등 2점) · 코드 점수만 1점',
    'KRW-G': '🔟 AI 직원 안 봄: AI 자리 5개 꽉 참 · 🎯 부른 코인 먼저 (가) · 코드 점수만 1점',
    'KRW-T': '🔟 AI 직원 안 봄: 회의 전 코드 점수가 없어(스윙·⚙ 미리 점검 끔) 🎯 부른 코인·🎲 시완 추천·시완 순서 앞 5개만 봐요 · 코드 점수만 1점',
  };
  const res = { board: [...Object.keys(notes), 'KRW-X'].map(m => ({ market: m, ai0: 1 })), notes };
  const d = Object.fromEntries(F.meetDrops(res).map(x => [x.m, [x.st, x.why]]));
  assert.deepEqual(d, { 'KRW-R': ['ai', '🔟 기준 미달이라 AI 안 부름'], 'KRW-L': ['ai', '🔟 기준 미달이라 AI 안 부름'], 'KRW-F': ['ai', '🔟 AI 자리 꽉 참'], 'KRW-G': ['ai', '🔟 AI 자리 꽉 참'], 'KRW-T': ['ai', '🔟 AI 직원 앞 5개만 봐요'], 'KRW-X': ['ai', '🔟 AI 직원 후보 밖'] });
  assert.doesNotMatch(read('app/js/funnel.js'), /앞 5개 밖/);
});
