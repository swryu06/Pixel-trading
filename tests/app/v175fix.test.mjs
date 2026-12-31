// 🔧 v175 검사 결과 반영: AI 직원 후보(최대 5 · 시완 추천 먼저) · 변화 없음 비교(앞 3개) · 조합 ×1.5 는 점수대 몫만 · 비용 문턱(되돌린 뒤 새 날짜 · BUY 줄만)
//  김프(빗썸 시세 시각 · 체결 없는 코인 · 얼어붙은 바이낸스 가격) · 경제 일정(지난 값 안 남김 · 유령 스캔은 기록 안 건드림)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
Object.assign(S.DEFAULT_SETTINGS, { meetCode: 'off', aceNoCap: 'off', aceFast: 'off' }); // 🧮 v228.237 이 파일은 끔 = 예전 회의를 시험 (켬은 v228237.test.mjs)
const K = await import('../../app/js/kimp.js');
const F = await import('../../app/js/feelearn.js');
const C = await import('../../app/js/combo.js');
const A = await import('../../app/js/agents.js');
const { unchanged } = await import('../../app/js/engine-rules.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const at = (d, h, m = 0) => new Date(Date.parse(d + 'T00:00:00Z') - 9 * 3600e3 + h * 3600e3 + m * 60e3).toISOString();
const ms = (d, h, m = 0) => Date.parse(at(d, h, m));
const day = (d0, k) => new Date(Date.parse(d0 + 'T00:00:00Z') + k * 86400e3).toISOString().slice(0, 10);
const rng = seed => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const gauss = r => { const u = Math.max(1e-12, r()), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

// ── 🔟 AI 직원 후보 ─────────────────────────────────────────────────────
test('🔟 aiPicksOf: 닿을 수 있는 후보가 10개여도 가장 나은 5개만 · 🎲 시완 추천 먼저 · 코드 점검이 없어도 맨 뒤 시완 추천이 안 잘림 · 원래 순서', () => {
  const ps = Array.from({ length: 10 }, (_, i) => ({ market: `KRW-P${i}` }));
  const rows = ps.map((p, i) => ({ p, best: 2 + i * 0.1 }));
  const a = A.aiPicksOf(ps, rows, 1);
  assert.equal(a.length, A.AI_PICKS); assert.deepEqual(a.map(p => p.market), ['KRW-P5', 'KRW-P6', 'KRW-P7', 'KRW-P8', 'KRW-P9'], '점수 높은 5개 (원래 순서)');
  assert.deepEqual(A.aiPicksOf(ps, rows.map((r, i) => ({ ...r, best: i < 2 ? 2 : 0 })), 1).map(p => p.market), ['KRW-P0', 'KRW-P1'], '못 닿는 후보는 뺌');
  const ri = ps.map((p, i) => (i >= 8 ? { ...p, sim: { ri: 1 } } : p));
  assert.deepEqual(A.aiPicksOf(ri, null, null).map(p => p.market), ['KRW-P0', 'KRW-P1', 'KRW-P2', 'KRW-P8', 'KRW-P9'], '시완 추천(맨 뒤)이 앞 5개 안에');
  assert.ok(A.aiPicksOf(ri, ri.map((p, i) => ({ p, best: 1 + i * 0.01 })), 1).some(p => p.market === 'KRW-P8'));
  assert.deepEqual(A.aiPicksOf(ps.slice(0, 3), null, null).map(p => p.market), ['KRW-P0', 'KRW-P1', 'KRW-P2']);
});

const pick = (m, i) => ({ market: m, name: `코인${i}`, ticker: { price: 1000 + i, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price: 1000 + i }, q: 0, sim: null, book: null });
function fakeLLM(picks) {
  const calls = [], users = {};
  return { calls, users, async ask({ who, user }) {
    calls.push(who); users[who] = (users[who] || '') + String(user || '');
    const items = picks.map(p => ({ market: p.market, score: 1, view: '좋음', evidence: ['근거 1'] }));
    let j;
    if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
    else if (who === 'ZEN') j = { verdict: 'AVOID', conviction: 60, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: ['sell_pressure'] };
    else return { text: `${who} 의견`, json: null };
    return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
  } };
}
test('🔟 회의: 10개 모두 기준에 닿아도 AI 직원(민재·영민)은 5개만 봄 · 점수판·기록은 10개 · AI 밖 후보는 토론 안 함', async () => {
  mem.clear(); S.save('preds', []);
  const flat = [-2, -1, 0, 0, 0];
  const picks = Array.from({ length: 10 }, (_, i) => pick(`KRW-P${i}`, i)), llm = fakeLLM(picks), said = [];
  const ctx = { cfg: { ...S.DEFAULT_SETTINGS, stfPlan: 'off', style: 'scalp', relayUrl: '', maxReview: 3, candidates: 10 }, snap: { picks, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
    window: '21:00', minutesLeft: 150, today: '2026-12-17', weights: {}, agentLessons: () => [], needConf: 65, calib: { mix: 1, TARO: flat, NOVA: flat, VIBE: flat },
    newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
    tapeRead: async () => ({ summary: '', items: picks.map((p, i) => ({ market: p.market, score: i === 9 ? 2 : 1 })), data: {} }) };
  const r = await A.runResearch(llm, ctx, { say: (a, t) => said.push(t), busy() {}, note() {}, recall: () => [] });
  for (const who of ['TARO', 'VIBE']) { const u = llm.users[who] || ''; const n = picks.filter(p => u.includes(p.market)).length; assert.ok(n <= A.AI_PICKS, `${who} ${n}개`); }
  assert.ok(String(llm.users.TARO || '').includes('KRW-P9'), '코드 점수 가장 높은 후보는 AI 가 봄');
  assert.equal(r.board.length, 10); assert.equal(r.board.filter(b => b.ai0).length, 5);
  assert.ok(said.some(t => /코드 점수가 높은 5개만/.test(t)), said.join('\n'));
  assert.ok(!(r.others || []).some(x => r.board.find(b => b.market === x.market)?.ai0), 'AI 밖 후보는 심사 안 함');
  if (r.market) assert.ok(!r.board.find(b => b.market === r.market)?.ai0);
});

// ── 변화 없음 (회의 건너뛰기) ─────────────────────────────────────────────
test('🔁 변화 없음: 앞 3개가 같은 코인·같은 가격이면 뒤쪽 후보가 바뀌거나 섞여도 건너뜀 · 앞 3개가 바뀌면 회의', () => {
  const now = Date.now(), P = (m, px = 100) => ({ market: m, ticker: { price: px }, f: { atrPct: 1 } });
  const prev = { at: now - 10 * 60e3, decision: 'HOLD', picks: ['A', 'B', 'C', 'D', 'E', 'F'].map(m => ({ m: `KRW-${m}`, px: 100, atr: 1 })) };
  assert.equal(unchanged(prev, { picks: ['B', 'A', 'C', 'X', 'Y', 'Z', 'W'].map(m => P(`KRW-${m}`)) }, 45, now), true, '뒤쪽만 바뀜');
  assert.equal(unchanged(prev, { picks: ['A', 'B', 'X', 'C'].map(m => P(`KRW-${m}`)) }, 45, now), false, '앞 3개에 새 코인');
  assert.equal(unchanged(prev, { picks: [P('KRW-A', 101), P('KRW-B'), P('KRW-C')] }, 45, now), false, '앞 3개 가격 1%');
  assert.equal(unchanged({ ...prev, picks: prev.picks.slice(0, 2) }, { picks: ['A', 'B', 'C'].map(m => P(`KRW-${m}`)) }, 45, now), false, '개수 다름 (3개 미만)');
});

// ── ✖ 조합 ×1.5 ────────────────────────────────────────────────────────
test('✖ 조합 ×1.5: 점수대(⭐ 미만 ×0.5) 몫만 되돌림 · ⚠·🤝·위험 크기 등 다른 줄이기가 걸리면 ×1', () => {
  const st = { c: { 'neutral:pass': { on: true } } }, a = { regime: 'neutral', total: 1.6, needBase: 1.5 };
  assert.equal(C.comboX({ combo15: 'auto' }, { ...a, baseG: 0.5 }, st).x, 1.5);
  const r = C.comboX({ combo15: 'auto' }, { ...a, baseG: 0.5, risk: true }, st);
  assert.equal(r.x, 1); assert.equal(r.shadow, true); assert.match(r.why, /다른 위험 줄이기/);
  const eng = read('app/js/engine.js');
  assert.match(eng, /scoreCut = SCORE_SIZE\.below/); assert.match(eng, /this\.comboFor\?\.\(res, sb, probe, scoutPos, scoreCut, riskShrink\)/);
  assert.match(eng, /const riskShrink = \(res\.guard\?\.size_multiplier \?\? 1\) \* \(probe \? PROBE_MULT : 1\) \* \(mult \/ scoreCut\) < 1 - 1e-9/);
});

// ── 💸 비용 문턱 ────────────────────────────────────────────────────────
const feeRows = (d, lo, hi, v24 = 50, n = 4, seed = 1, verdict = 'BUY') => {
  const r = rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    out.push({ src: 'TEAM', at: at(d, 9 + i), market: `KRW-L${i}${verdict}`, verdict, total: 1, need: 1, v24, tp: 0.32, rt: 0.2, xr: +(lo + gauss(r) * 0.3).toFixed(3) });
    out.push({ src: 'TEAM', at: at(d, 9 + i), market: `KRW-H${i}${verdict}`, verdict, total: 1, need: 1, v24, tp: 0.8, rt: 0.2, xr: +(hi + gauss(r) * 0.3).toFixed(3) });
  }
  return out;
};
test('💸 되돌린 뒤엔 그 뒤 새 날짜로만 다시 올림 (옛 손해 날짜로 이틀 만에 다시 올리지 않음)', () => {
  mem.clear();
  const d0 = '2026-11-01', all = [];
  for (let i = 0; i < 16; i++) all.push(...feeRows(day(d0, i), -0.5, 0.3, 50, 4, i + 1));
  for (let i = 16; i < 50; i++) all.push(...feeRows(day(d0, i), 0.02, 0.3, 50, 4, 100 + i)); // 되돌린 뒤 새 날짜는 살짝 + (옛 손해 날짜와 합치면 아직 −)
  let raised = 0, back = null, again = null;
  for (let i = 9; i <= 50; i++) {
    const t = F.flTick({ feeLearn: 'auto' }, all.filter(p => Date.parse(p.at) < ms(day(d0, i), 0)), ms(day(d0, i), 12));
    for (const c of t.changes) { if (c.kind === 'raise') { raised++; if (back) again = i; } if (c.kind === 'back' && !back) back = i; }
  }
  assert.equal(raised, 1, '한 번만 올림'); assert.ok(back, '되돌림'); assert.equal(again, null, `되돌린 ${back}일째 뒤 다시 올림: ${again}`);
  assert.equal(F.flState().t.mid.th, 0.1); assert.ok(F.flState().t.mid.back);
});
test('💸 위약: 기준 아래(관망) 줄만 손해이고 살 수 있던(BUY) 줄은 차이 없으면 문턱이 안 오름 · 예전 칸 요약은 한 번 다시 만듦', () => {
  mem.clear();
  const d0 = '2026-11-01', all = [];
  for (let i = 0; i < 40; i++) { all.push(...feeRows(day(d0, i), -0.8, 0.3, 50, 4, i + 1, 'HOLD')); all.push(...feeRows(day(d0, i), 0.1, 0.1, 50, 2, 500 + i, 'BUY')); }
  S.save(F.FL_KEY, { days: [{ d: '2026-10-01', c: { mid_b15: [99, -99, 99] } }], last: '2026-10-01' });
  for (let i = 9; i <= 40; i++) F.flTick({ feeLearn: 'auto' }, all.filter(p => Date.parse(p.at) < ms(day(d0, i), 0)), ms(day(d0, i), 12));
  const st = F.flState();
  assert.equal(st.t.mid.th, 0.1, JSON.stringify(st.t.mid)); assert.equal(st.cv, F.FL_CV); assert.ok(!st.days.some(x => x.d === '2026-10-01'), '예전 칸 요약은 버림');
  assert.ok(st.days.length >= 20 && st.days.every(x => (x.c.mid_b15?.[0] || 0) <= 2), 'BUY 줄만 셈');
});

// ── 🌏 김프 ────────────────────────────────────────────────────────────
const snaps = (t0, n, { bnA = k => 10, pxA = k => 14070, q = () => null } = {}) => {
  const hs = [];
  for (let k = 0; k < n; k++) {
    const px = { 'KRW-USDT': 1400, 'KRW-A': pxA(k) }, bn = { A: bnA(k) };
    for (let i = 0; i < 10; i++) { px[`KRW-C${i}`] = 14070 * (1 + 0.001 * Math.sin(k + i)); bn[`C${i}`] = 10 * (1 + 0.001 * Math.sin(k + i)); }
    hs.push(K.premSnap(px, bn, t0 + k * 60e3, q(k)));
  }
  return hs;
};
test('🌏 바이낸스 가격이 15분 넘게 그대로(거래 멈춘 짝)면 빗썸이 올라도 급등 표시 안 함 · 숫자도 안 씀', () => {
  const t0 = 1e12, n = 20, hs = snaps(t0, n, { pxA: k => 14070 * (1 + (k >= n - 5 ? 0.02 : 0)) });
  assert.equal(K.bnFrozen('KRW-A', hs), true); assert.equal(K.premFeat('KRW-A', t0 + (n - 1) * 60e3, hs), null);
  const live = snaps(t0, n, { bnA: k => 10 * (1 + 0.0001 * k), pxA: k => 14070 * (1 + (k >= n - 5 ? 0.02 : 0)) });
  assert.equal(K.bnFrozen('KRW-A', live), false); assert.equal(K.premFeat('KRW-A', t0 + (n - 1) * 60e3, live).f, 1, '바이낸스가 살아 있으면 그대로 급등');
  assert.equal(K.bnFrozen('KRW-C1', hs), false);
});
test('🌏 이번 1분 빗썸 체결이 없던 코인(묵은 가격)은 급등·늦음 표시 안 함', () => {
  const t0 = 1e12, n = 20, args = { bnA: k => 10 * (1 + (k >= n - 5 ? 0.01 : 0)) + 1e-6 * k };
  const lag = snaps(t0, n, args);
  assert.equal(K.premFeat('KRW-A', t0 + (n - 1) * 60e3, lag).f, -1, '체결이 있으면 늦음 표시');
  const stale = snaps(t0, n, { ...args, q: k => (k === n - 1 ? { 'KRW-A': 1 } : null) }), x = K.premFeat('KRW-A', t0 + (n - 1) * 60e3, stale);
  assert.equal(x.f, 0); assert.equal(x.qt, 1);
});
test('🌏 엔진: 빗썸 시세를 방금 받았을 때만 · 15초 넘게 묵은 시세는 안 씀 · 기록 시각 = 빗썸 시각 · 체결 없는 코인 표시', async () => {
  const V = await import('../../app/js/v175.js');
  let got = null; const orig = K.kimpPoll;
  const e = { cfg: {}, polls: [{ at: 1000, acc: { 'KRW-A': 5, 'KRW-B': 1 }, px: { 'KRW-A': 1 } }, { at: 61000, acc: { 'KRW-A': 5, 'KRW-B': 2 }, px: { 'KRW-A': 1 } }] };
  K._resetKimp();
  globalThis.fetch = async () => { got = 1; return { ok: true, status: 200, json: async () => [] }; };
  V.methods.kimpPollTick.call(e, 61000 + 20e3); await new Promise(r => setTimeout(r, 5)); assert.equal(got, null, '20초 묵음 → 안 받음');
  V.methods.kimpPollTick.call(e, 61000 + 3e3); await new Promise(r => setTimeout(r, 5)); assert.equal(got, 1, '방금 받은 시세 → 받음');
  delete globalThis.fetch; void orig;
  const src = read('app/js/v175.js');
  assert.match(src, /K\.kimpPoll\(last\.usdt > 0 \? \{ \.\.\.px, 'KRW-USDT': last\.usdt \} : px, o => bnAll\(o\), now, last\.at, quiet\)/); // 🌏 v226.15 테더 시세는 따로 assert.match(src, /last\.acc\[m\] === prev\.acc\[m\]/);
  assert.doesNotMatch(read('app/js/engine.js'), /if \(scalp\) this\.kimpPollTick/);
});

// ── 📅 경제 일정 ────────────────────────────────────────────────────────
test('📅 block 이 먼저 다른 이유로 막혀도 지난 macroHit 이 안 남음 · 빗썸 이상이면 유령 스캔 안 함 · 유령 스캔은 시완 추천·장면·요청 수 기록을 안 건드리고 오토 코인 범위 그대로', async () => {
  const eng = read('app/js/engine.js'), v = read('app/js/v175.js'), mk = read('app/js/market.js');
  assert.ok(eng.indexOf('this.macroHit = null;') < eng.indexOf("if (['constrained', 'stopped'].includes(this.brakeLevel))"));
  assert.match(v, /if \(!e \|\| this\.down \|\|/); assert.match(v, /ghost: true/); assert.match(v, /favorites: this\.st\.auto\.coins, coinMode: 'only'/);
  assert.match(mk, /if \(scalp && !ghost\) \{ try \{ picks = simPick/); assert.match(mk, /if \(!ghost\) try \{ sceneStep/); assert.match(mk, /const wideNote = ghost \? \(\) => \{\} : wideNote0;/);
  const V = await import('../../app/js/v175.js');
  const r = await V.methods.macroSkip.call({ down: { why: 'x' }, cfg: {}, st: { positions: [] } }, { minutesLeft: 100 }, { name: 'CPI', src: 'x' }, Date.now());
  assert.equal(r, null);
});
