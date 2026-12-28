// ⚖️📐⏱ v228.92 직원 무게 합계 유지 + 최소 ×0.8 · 학습 공식 다른 직원에게도 · 스캘핑 30분 채점
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const WK = await import('../../app/js/wgtkeep.js');
const LM = await import('../../app/js/learnmore.js');
const CC = await import('../../app/js/codecrew.js');
const TP = await import('../../app/js/tape.js');
const XB = await import('../../app/js/scorelearn.js');
const J = await import('../../app/js/journal.js');
const EV = await import('../../app/js/evgate.js');
const U = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const L = await import('../../app/js/levers.js');
const { TL } = await import('../../app/js/tarolearn.js');
const { runResearch } = await import('../../app/js/agents.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const gauss = r => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
const DAY = 86400e3;
const sum = o => Object.values(o).reduce((s, x) => s + x, 0);

// ── ② ③ 합계 유지 · 최소 ×0.8 ───────────────────────────────────────────
test('⚖️ keepSum: 합계 = 직원 수 · 최소 ×0.8 · 최대 ×2 · 순서 그대로 · 늘 끝남 (무작위 2000번)', () => {
  const r = rng(7);
  for (let i = 0; i < 2000; i++) {
    const n = 5 + (r() < 0.5 ? 1 : 0), ks = ['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'].slice(0, n);
    const raw = Object.fromEntries(ks.map(k => [k, r() < 0.15 ? 0 : +(r() * 2.2).toFixed(2)]));
    const o = WK.keepSum(raw);
    assert.ok(Math.abs(o.sum - n) <= 0.035, `합계 ${o.sum} ${JSON.stringify(raw)}`);
    for (const k of ks) { assert.ok(o.w[k] >= 0.8 - 1e-9 && o.w[k] <= 2 + 1e-9, `${k} ${o.w[k]}`); }
    for (const a of ks) for (const b of ks) if (raw[a] > raw[b] + 1e-9) assert.ok(o.w[a] >= o.w[b] - 1e-9, '잘 맞히는 직원이 더 작아지지 않음');
  }
  // 대표님 숫자 (민재·헌재 ×0.55 · 영민 ×0.96 · 하준 ×0.33 · 재윤·기찬 ×1)
  const o = WK.keepSum({ TARO_CODE: 0.55, DIANA: 1, NOVA: 1, LEVI: 0.55, VIBE: 0.96, TAPE: 0.33 });
  assert.deepEqual(o.w, { TARO_CODE: 0.8, DIANA: 1.22, NOVA: 1.22, LEVI: 0.8, VIBE: 1.17, TAPE: 0.8 });
  assert.equal(Math.round(o.sum), 6);
  // 정지(⛔)는 0 그대로 · 그 몫은 나머지 · 모두 0 → 모두 1 · 다 같으면 1
  const m = WK.keepSum({ TARO: 0, DIANA: 1, NOVA: 1, LEVI: 1, VIBE: 1 }, { mute: ['TARO'] });
  assert.equal(m.w.TARO, 0); assert.equal(m.w.DIANA, 1.25); assert.ok(Math.abs(m.sum - 5) < 0.02);
  assert.deepEqual(WK.keepSum({ A: 0, B: 0 }).w, { A: 1, B: 1 });
  assert.deepEqual(WK.keepSum({ A: 1, B: 1, C: 1 }).w, { A: 1, B: 1, C: 1 });
  // 살아 있는 직원이 너무 적어 못 맞추면 가장 가까운 값 (천장 2)
  const f = WK.keepSum({ A: 0, B: 0, C: 0, D: 1 }, { mute: ['A', 'B', 'C'] }); assert.equal(f.w.D, 2);
});

test('⚖️ wkFix: 끔 · 쉬는 중 → null (예전 그대로) · 켬 → 점수판 직원 칸만 (원래 wk0 · 맞춘 w) · 8건 미만은 원래 1 · ⛔ 정지 0 그대로', () => {
  mem.clear(); WK._resetWk();
  const W = { TARO: { n: 20, w: 1.45 }, DIANA: { n: 20, w: 0.5 }, NOVA: { n: 3, w: 1.5 }, LEVI: { n: 20, w: 0, rank: { status: 'mute' } }, VIBE: { n: 20, w: 1.2 }, TAPE: { n: 20, w: 0.33 }, TARO_CODE: { n: 9, w: 0.6 }, Q: { n: 8, w: 0.5 } };
  assert.equal(WK.wkFix(W, { wgtKeep: 'off' }), null);
  assert.equal(WK.wkFix(W, {}), null, '칸 없는 옛 설정 조각 = 예전');
  const o = WK.wkFix(W, { wgtKeep: 'auto' }, { taro: 'TARO_CODE', tape: true });
  assert.deepEqual(Object.keys(o), ['TARO_CODE', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE']);
  assert.equal(o.NOVA.wk0, 1, '8건 미만 = 1 (회의 W() 와 같음)'); assert.equal(o.LEVI.w, 0); assert.equal(o.TARO_CODE.wk0, 0.6);
  assert.ok(Math.abs(sum(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.w]))) - 6) < 0.03);
  assert.ok(Object.values(o).every(v => v.w === 0 || v.w >= 0.8));
  assert.ok(!('Q' in o), '차트 칸은 직원 아님');
  const o2 = WK.wkFix(W, { wgtKeep: 'on' }); assert.deepEqual(Object.keys(o2), ['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE'], '스윙: 하준 없음');
  S.save('wgtSt', { at: 1, ph: 'rest', until: Date.now() + DAY });
  assert.equal(WK.wkFix(W, { wgtKeep: 'auto' }), null, '쉬는 중 = 예전');
  assert.ok(WK.wkFix(W, { wgtKeep: 'on' }), "'on' 은 쉬지 않음");
});

// ── ↩ 되돌림 · 새로 셈 ─────────────────────────────────────────────────
const tr = (t, pct, o = {}) => ({ mode: 'live', pct, mno: 1, at: new Date(t).toISOString(), opened: new Date(t).toISOString(), ...o });
test('↩ wkTick: 바꾼 때 적기 → 바꾼 뒤 20건↑ · 전 40건보다 나쁨 · t < −1 → 3일 예전 방식 → 다시 켬 (그 뒤 거래만) · on 은 안 쉼 · off 는 아무것도 안 함', () => {
  mem.clear(); WK._resetWk();
  const t0 = Date.parse('2026-12-01T00:00:00Z');
  assert.equal(WK.wkTick({ wgtKeep: 'off' }, [], t0), null); assert.deepEqual(WK.wkState(), {});
  const s1 = WK.wkTick({ wgtKeep: 'auto' }, [], t0); assert.match(s1.say[0], /합계 유지를 켰어요/); assert.equal(WK.wkState().at, t0);
  const before = Array.from({ length: 40 }, (_, i) => tr(t0 - (i + 1) * 3600e3, i % 2 ? 0.6 : 0.2));
  const bad = Array.from({ length: 19 }, (_, i) => tr(t0 + (i + 1) * 3600e3, i % 2 ? -0.5 : -0.1));
  assert.equal(WK.wkTick({ wgtKeep: 'auto' }, [...before, ...bad], t0 + 30 * 3600e3), null, '19건은 아직');
  assert.ok(WK.wkLive({ wgtKeep: 'auto' }, t0 + 30 * 3600e3));
  const all = [...before, ...bad, tr(t0 + 21 * 3600e3, -0.3), tr(t0 + 22 * 3600e3, -0.4)], now = t0 + 40 * 3600e3;
  assert.equal(WK.wkTick({ wgtKeep: 'on' }, all, now), null, "'on' 은 되돌리지 않음");
  const s2 = WK.wkTick({ wgtKeep: 'auto' }, all, now);
  assert.match(s2.say[0], /^↩ ⚖️ .*21건 평균 .* < 전 40건 평균 \+0\.4% .*3일 예전 무게 방식/);
  const st = WK.wkState(); assert.equal(st.ph, 'rest'); assert.equal(st.until, now + 3 * DAY); assert.equal(st.cut, now);
  assert.equal(WK.wkLive({ wgtKeep: 'auto' }, now + DAY), false); assert.equal(XB.learnY({ wgtKeep: 'auto', style: 'scalp' }, [], now + DAY), 'xr', '⏱ 30분 채점도 같이 쉼');
  // 3일 뒤: 다시 켬 · 그 뒤 거래만 셈 (예전 나쁜 21건은 안 셈)
  const s3 = WK.wkTick({ wgtKeep: 'auto' }, all, now + 3 * DAY + 1);
  assert.match(s3.say[0], /다시 켬/); const st2 = WK.wkState(); assert.equal(st2.ph, 'on'); assert.equal(st2.cut, now + 3 * DAY); assert.equal(st2.at, t0, '비교 기준(전 40건)은 처음 바꾼 때 그대로');
  assert.equal(WK.wkTick({ wgtKeep: 'auto' }, all, now + 3 * DAY + 2), null, '새로 셈 = 0건');
  const r = J.trades ? null : null; void r;
  const sl = WK.wkSlim({ wgtKeep: 'auto' }, all, now + 3 * DAY + 2); assert.equal(sl.n, 0, '📋 바꾼 뒤 수도 새로 셈');
  // 회의 밖 거래(유진 데스크·사냥)·모의·회의 번호 없음은 안 셈
  mem.clear(); WK._resetWk(); WK.wkTick({ wgtKeep: 'auto' }, [], t0);
  const odd = Array.from({ length: 30 }, (_, i) => tr(t0 + (i + 1) * 3600e3, -1, i % 3 === 0 ? { via: 'desk' } : i % 3 === 1 ? { mode: 'dry' } : { mno: undefined }));
  assert.equal(WK.wkTick({ wgtKeep: 'auto' }, [...before, ...odd], t0 + 40 * 3600e3), null);
});

// ── 회의: 합계 유지 · wkD · 🎯 관문은 예전 합계 · 끔 = 예전 ─────────────
const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null });
const PICKS = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000)];
const fakeLLM = picks => ({ calls: [], async ask(q) {
  const { who } = q; this.calls.push(who);
  const items = picks.map((p, i) => ({ market: p.market, score: [2, 1][i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
  let j;
  if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
  else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
  else return { text: '모름', json: null };
  return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
} });
// 민재만 ×0.45 · 나머지 직원 ×0 (예전이면 합계 = 민재 몫만)
const W = { ...Object.fromEntries(['DIANA', 'NOVA', 'LEVI', 'VIBE'].map(a => [a, { n: 20, w: 0 }])), TARO: { n: 20, w: 0.45 } };
const ctx = (cfg, extra = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, wFloor: 'off', devil: 'off', scoreCenter: 'off' /* ⚖🗣 v228.x 끔 = 예전 합계·예전 결재 · ⚖ v228.x 영점 끔 */, stfPlan: 'off', codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 2, ...cfg }, snap: { picks: PICKS.map(p => ({ ...p })), market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-20', weights: W, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }), needConf: 65, ...extra,
});
const io = () => ({ said: [], busy() {}, say(a, t) { this.said.push([a, t]); }, note() {}, recall: () => [] });
test('⚖️ 회의: 끔 = 예전 합계 그대로 (민재 몫만) · 켬 = 합계 유지 · 줄마다 wkD · 🎯 관문엔 예전 합계 · 점수판 기록 wk·wkD · AI 지시문 무게 그대로', async () => {
  mem.clear(); WK._resetWk();
  const seen = [];
  const evGate = board => { seen.push(board.map(b => [b.market, +((b.total - (b.wkD || 0)).toFixed(2))])); return null; }; // 관문엔 실제 합계 + wkD (모델 입력만 예전 합계)
  const r0 = await runResearch(fakeLLM(PICKS), ctx({ wgtKeep: 'off' }, { evGate }), io());
  const a0 = r0.board.find(b => b.market === 'KRW-AAA'), b0 = r0.board.find(b => b.market === 'KRW-BBB');
  assert.equal(a0.total, 0.9); assert.equal(b0.total, 0.45); assert.ok(!('wkD' in a0)); assert.deepEqual(WK.wkTeam('KRW-AAA'), {});
  const old = seen.at(-1);
  const llm = fakeLLM(PICKS), r1 = await runResearch(llm, ctx({ wgtKeep: 'auto' }, { evGate }), io());
  const a1 = r1.board.find(b => b.market === 'KRW-AAA'), b1 = r1.board.find(b => b.market === 'KRW-BBB');
  // 민재 1.8 (합계 5 − 바닥 0.8×4) · 재윤·헌재 0.8 → 에이 1.8·2 + 0.8·2 + 0.8·2 = 6.8 · 비비 3.4
  assert.equal(a1.total, 6.8); assert.equal(b1.total, 3.4);
  assert.equal(a1.wkD, 5.9); assert.equal(b1.wkD, 2.95);
  assert.deepEqual(seen.at(-1), old, '🎯 관문 모델 입력은 예전 합계 (두 번 세지 않음)');
  assert.deepEqual(WK.wkTeam('KRW-AAA'), { wk: 1, wkD: 5.9 });
  assert.deepEqual(WK.wkLast().w.map(x => x[0]), ['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE']);
  assert.ok(r1.board.every(b => b.parts?.TARO !== undefined), '기록(parts)은 원래 점수');
  assert.equal(r1.board.find(b => b.market === 'KRW-AAA').parts.TARO, 2);
  // 🎯 관문 학습 줄도 예전 합계로: featOf 가 wkD 를 뺌
  const fx = EV.featOf({ src: 'TEAM', total: 6.8, wkD: 5.9, need: 1, needBase: 1, parts: {} }), fo = EV.featOf({ src: 'TEAM', total: 0.9, need: 1, needBase: 1, parts: {} });
  assert.ok([...fx].every((v, i) => Math.abs(v - fo[i]) < 1e-9), '같은 입력');
});

// ── ⏱ 30분 채점 · 앞을 안 봄 · 봉 더 안 받음 ─────────────────────────────
const candle = (t, close, o = {}) => ({ candle_date_time_kst: new Date(t + 9 * 3600e3).toISOString().slice(0, 19), opening_price: o.open ?? close, high_price: o.high ?? close, low_price: o.low ?? close, trade_price: close });
test('⏱ x15·x30: 회의 뒤 3·6번째 5분봉 종가 (비용 뺌) · 회의 앞 봉은 안 봄 · 예전 줄은 다른 채점으로 받은 봉으로만 채움 (봉 더 안 받음)', async () => {
  const t0 = Date.parse('2026-12-10T00:00:00Z'), w = Array.from({ length: 12 }, (_, i) => ({ t: t0 + i * 300e3, open: 100, high: 101, low: 99, close: 100 + i }));
  const p = J.x3Set({ price: 100, rt: 0.2 }, w);
  assert.equal(p.x15, +(2 - 0.2).toFixed(3)); assert.equal(p.x30, +(5 - 0.2).toFixed(3));
  assert.deepEqual(J.x3Set({ price: 100 }, w.slice(0, 4)), { price: 100, x15: 2, x30: null }, '봉 모자라면 null (다시 안 받음)');
  // 채점: 회의 앞 봉(가격 500)은 안 셈 · 같은 코인 봉 한 번
  mem.clear();
  const now = t0 + 70 * 60e3, at = new Date(t0).toISOString(), old = new Date(t0 - 3 * 3600e3).toISOString();
  const rows = [
    { src: 'TEAM', at, market: 'KRW-A', price: 100, sp: 1, tp: 2, rt: 0.2, xr: null, total: 1, need: 1 },
    { src: 'TEAM', at: old, market: 'KRW-A', price: 100, sp: 1, tp: 2, rt: 0.2, xr: 0.1, xw: 'time', xv: 0, total: 1, need: 1 }, // 예전 줄 (x30 없음)
    { src: 'TEAM', at: old, market: 'KRW-Z', price: 100, sp: 1, tp: 2, rt: 0.2, xr: 0.1, xw: 'time', xv: 0, total: 1, need: 1 }, // 다른 채점 없음 → 봉 안 받음
  ];
  S.save('preds', rows);
  const calls = [], cs = [...Array.from({ length: 40 }, (_, i) => candle(t0 - 3 * 3600e3 - 60 * 60e3 + i * 300e3, 500)), ...Array.from({ length: 14 }, (_, i) => candle(t0 + i * 300e3, 100 + i))];
  const api = { candles: async (m, u) => { calls.push(`${m}|${u}`); return cs.slice().reverse(); } };
  await J.scorePredictions(api, { feePct: 0.05, slippagePct: 0.05 }, now);
  const out = J.preds();
  const a = out.find(x => x.market === 'KRW-A' && x.at === at), b = out.find(x => x.market === 'KRW-A' && x.at === old), z = out.find(x => x.market === 'KRW-Z');
  assert.equal(a.x30, +(5 - 0.2).toFixed(3)); assert.equal(a.x15, +(2 - 0.2).toFixed(3));
  assert.ok(Number.isFinite(b.x30), '예전 줄도 같은 봉으로'); assert.equal(z.x30, undefined, '봉을 따로 받지 않음');
  assert.deepEqual(calls.filter(c => c.endsWith('|5')), ['KRW-A|5'], '코인마다 5분봉 한 번 (KRW-Z 는 안 받음)');
});

test('⏱ 학습 결과 칸: 끔·스윙·짝 120줄 전 = xr · 켬+스캘핑+120줄↑ = x30 · 성적표 적중도 x30 (같은 회의 평균 빼고 ±0.2) · 끔이면 teamWeights 예전과 같음', () => {
  mem.clear(); WK._resetWk(); XB._resetLearnY(); XB._resetLearn();
  const r = rng(3), list = [], t0 = Date.parse('2026-12-01T00:00:00Z');
  for (let g = 0; g < 70; g++) {
    const at = new Date(t0 + g * 15 * 60e3).toISOString();
    for (let k = 0; k < 2; k++) { const d = gauss(r); list.push({ src: 'TEAM', at, market: `KRW-${k}`, total: 1 + d, xr: d * 0.3, x30: d * 0.5, x15: d * 0.2, parts: { TARO: d > 0 ? 1 : -1, DIANA: 0.5 } }); list.push({ src: 'DIANA', at, market: `KRW-${k}`, verdict: d > 0 ? 'UP' : 'DOWN', hit: false, ret: 0 }); }
  }
  assert.equal(XB.learnY({ wgtKeep: 'auto', style: 'scalp' }, list), 'x30');
  assert.equal(XB.learnY({ wgtKeep: 'off', style: 'scalp' }, list), 'xr');
  assert.equal(XB.learnY({ wgtKeep: 'auto', style: 'swing' }, list), 'xr');
  assert.equal(XB.learnY({ wgtKeep: 'auto', style: 'scalp' }, list.slice(0, 200)), 'xr', '짝 줄 120 전');
  assert.equal(XB.learnRows(list, 'x30')[0].rows[0].y, XB.learnRows(list, 'x30')[0].rows[0].y);
  const g0 = XB.learnRows(list, 'x30')[0], g1 = XB.learnRows(list, 'xr')[0];
  assert.ok(Math.abs(g0.rows[0].y / g1.rows[0].y - 0.5 / 0.3) < 1e-6, 'x30 로 배움');
  const a0 = J.agentStats(list, null), a1 = J.agentStats(list, null, 'x30');
  assert.equal(a0.DIANA.hit, 0); assert.equal(a1.DIANA.hit, 100, 'x30 이 같은 회의 평균보다 높은 쪽을 UP 이라 했으니 적중');
  assert.deepEqual(J.preds(), [], '기록은 안 바꿈');
  // teamWeights: 끔 = 칸 없는 옛 설정 = 예전 (자료 없이 부를 때)
  S.save('preds', list);
  XB._resetLearn(); XB._resetLearnY(); const t1 = XB.teamWeights({ style: 'scalp' });
  XB._resetLearn(); XB._resetLearnY(); const t2 = XB.teamWeights({ style: 'scalp', wgtKeep: 'off' });
  assert.deepEqual(t1, t2);
});

// ── 📐 학습 공식 다른 직원에게도 ─────────────────────────────────────────
test('📐 규칙 조각 합 = 지금 점수 (재윤·헌재·하준 · 무작위 3000번 · 학습 없으면 점수 그대로)', () => {
  const r = rng(11), pickN = (a, b, nul = 0.1) => (r() < nul ? null : +(a + r() * (b - a)).toFixed(2));
  const KD = CC.knobs('DIANA', null), KL = CC.knobs('LEVI', null), KK = CC.knobs('TAPE', null);
  for (let i = 0; i < 3000; i++) {
    const d = { imb: pickN(-1, 1), spread: pickN(0, 0.8), valX: pickN(0, 5, 0.2), ret5m: pickN(-2, 2), volZ: pickN(-1, 4), chg: pickN(-5, 5), kimchi: pickN(-3, 5, 0.3), btcK: pickN(-1, 2, 0.3) };
    assert.equal(LM.lmScore('DIANA', d, KD).score, CC.dianaScore(d, KD).score, JSON.stringify(d));
    const l = { fund: pickN(-0.1, 0.3), oi: pickN(-20, 40), ls: pickN(0.4, 4), taker: pickN(0.7, 1.4), ret: pickN(-3, 3, 0) ?? 0 };
    assert.equal(LM.lmScore('LEVI', l, KL).score, CC.leviScore(l, KL).score, JSON.stringify(l));
    const wall = r() < 0.5 ? null : { price: 100, distPct: 0.3, x: 4, krw: 1e7, eatPct: Math.round(r() * 100), eatKRW: 1 };
    const k = { n: Math.round(r() * 30), valKRW: 1e7, buyPct: Math.round(r() * 100), buyPct1: pickN(0, 100), paceX: pickN(0.3, 5), whaleN: Math.round(r() * 3), whaleBuy: Math.round(r() * 1e7), whaleSell: Math.round(r() * 1e7), depthRatio: pickN(0.2, 4), askWall: wall, bidWall: r() < 0.5 ? null : { price: 99, distPct: 0.2, x: 4, krw: 1e7 } };
    assert.equal(LM.lmScore('TAPE', k, KK).score, TP.tapeScore(k, KK).score, JSON.stringify(k));
  }
  assert.equal(LM.lmScore('LEVI', null, KL).score, 0);
});

// 재윤: 호가 쏠림(imb)이 결과를 가름 · 기본 규칙(거래대금)은 상관 없음
const T0 = Date.parse('2026-11-20T00:00:00Z');
function dianaData(nMeet, seed, { from = 0, sign = 1 } = {}) {
  const r = rng(seed), list = [];
  for (let g = 0; g < nMeet; g++) {
    const at = new Date(T0 + (from + g) * 15 * 60e3).toISOString();
    for (let k = 0; k < 3; k++) {
      const imb = +(r() * 2 - 1).toFixed(2), up = r() < 0.5, inp = { imb, spread: 0.1, valX: r() < 0.5 ? 1 : 2.5, ret5m: up ? 0.3 : -0.3, volZ: null, chg: 0, kimchi: null, btcK: null };
      list.push({ src: 'DIANA', at, market: `KRW-${k}`, inp, verdict: 'FLAT', score: 0 });
      list.push({ src: 'TEAM', at, market: `KRW-${k}`, xr: +(sign * imb + 0.15 * gauss(r)).toFixed(3) });
    }
  }
  return list;
}
test('📐 재윤 학습: 시험 통과 → 무게 고정(그림자) · 확인은 고정 뒤 새 회의만 (시험 자료로 다시 배우지 않음) · 통과 → 실전 · 나빠지면 되돌림 · ⚙ on 은 확인 건너뜀', () => {
  mem.clear(); LM._resetLm();
  const K = CC.knobs('DIANA', null), base = dianaData(200, 5);
  const v1 = LM.lmFit('DIANA', base, K, null, T0 + 60 * 3600e3);
  assert.equal(v1.step, 'cand', v1.why); assert.equal(v1.on, false); assert.ok(v1.w.IMB > 0, JSON.stringify(v1.w));
  assert.equal(v1.cand.at, Date.parse(base.at(-1).at));
  const on = LM.lmFit('DIANA', base, K, null, T0, 'on'); assert.equal(on.step, 'on'); assert.ok(on.use?.w);
  // 확인 중: 새 회의 모자람 → 고정 무게 그대로 · 예전 자료를 바꿔도 확인 판정엔 안 들어감
  const more = dianaData(20, 9, { from: 200 });
  const v2 = LM.lmFit('DIANA', [...base, ...more], K, { on: false, cand: v1.cand }, T0);
  assert.equal(v2.step, 'cand'); assert.deepEqual(v2.cand, v1.cand); assert.equal(v2.conf.n, 20);
  const flipped = dianaData(200, 5, { sign: -1 }); // 예전 회의 결과를 거꾸로 바꿔도
  const post = dianaData(60, 13, { from: 200 });
  const ok = LM.lmFit('DIANA', [...base, ...post], K, { on: false, cand: v1.cand }, T0), ok2 = LM.lmFit('DIANA', [...flipped, ...post], K, { on: false, cand: v1.cand }, T0);
  assert.equal(ok.step, 'on', ok.why); assert.deepEqual(ok.use.w, v1.cand.w, '확인한 그 고정 무게를 씀');
  assert.deepEqual(ok2.conf, ok.conf, '확인은 고정 뒤 새 회의만 (예전 줄은 안 봄)'); assert.equal(ok2.step, 'on');
  const badPost = dianaData(60, 17, { from: 200, sign: -1 });
  assert.equal(LM.lmFit('DIANA', [...base, ...badPost], K, { on: false, cand: v1.cand }, T0).step, 'drop');
  // 쓰는 중: 쓴 뒤 새 회의가 나쁘면 되돌림 · 좋으면 유지
  const prevOn = { on: true, use: ok.use };
  assert.equal(LM.lmFit('DIANA', [...base, ...post, ...dianaData(60, 21, { from: 260 })], K, prevOn, T0).step, 'kept');
  assert.equal(LM.lmFit('DIANA', [...base, ...post, ...dianaData(60, 23, { from: 260, sign: -1 })], K, prevOn, T0).step, 'back');
});

test('📐 실전 적용: 재윤 회의 점수가 학습 점수로 (계산표 한 줄) · 그림자는 점수판 줄 lmS 만 · 끔이면 계산도 안 함 · 하준 체결 결과에도', () => {
  mem.clear(); LM._resetLm();
  const base = dianaData(260, 5), K = CC.knobs('DIANA', null), v = LM.lmFit('DIANA', base, K, null, T0, 'on');
  S.save('preds', base);
  const picks = [{ market: 'KRW-0', book: { imbalance: 0.9, spreadPct: 0.1 }, sf: { value5mVsAvg: 1, ret5m: 0.3 }, ticker: { chg24h: 0 } }, { market: 'KRW-1', book: { imbalance: -0.9, spreadPct: 0.1 }, sf: { value5mVsAvg: 1, ret5m: 0.3 }, ticker: { chg24h: 0 } }];
  const off = CC.dianaCode({ snap: { picks }, cfg: { learnMore: 'off' } });
  assert.ok(off.items.every(i => i.score === 0 && !i.lm)); assert.deepEqual(LM.lmState(), {}, '끔: 계산·저장 안 함');
  S.save(LM.LM_KEY, { DIANA: { on: true, use: v.use, at: T0 } });
  const live = CC.dianaCode({ snap: { picks }, cfg: { learnMore: 'auto' } });
  const a = live.items.find(i => i.market === 'KRW-0'), b = live.items.find(i => i.market === 'KRW-1');
  assert.ok(a.score > 0 && b.score < 0, `${a.score} ${b.score}`); assert.equal(a.lm, 1); assert.match(a.calc.at(-1), /📐 학습 공식 .*기본 규칙 0점 → \+/);
  assert.equal(a.view, '돈이 들어오는 쪽');
  assert.deepEqual(Object.keys(LM.lmTeam('KRW-0').lmS), ['D']);
  // 그림자 (후보만): 점수는 그대로 · lmS 만
  LM._resetLm(); S.save(LM.LM_KEY, { DIANA: { on: false, cand: v.use, step: 'cand' } });
  const sh = CC.dianaCode({ snap: { picks }, cfg: { learnMore: 'auto' } });
  assert.ok(sh.items.every(i => i.score === 0 && !i.lm)); assert.ok(LM.lmTeam('KRW-0').lmS.D > 0);
  // 하준: 체결 결과 감싸기 (실전 무게가 없으면 그대로)
  const r0 = { items: [{ market: 'KRW-0', score: 1, view: 'x', evidence: [], inp: { n: 20, buyPct: 62, buyPct1: 70, paceX: 1, whaleN: 0, depthRatio: 1 } }] };
  assert.equal(LM.lmWrapTape(r0, { learnMore: 'auto' }), r0);
  assert.equal(LM.lmWrapTape(null, { learnMore: 'auto' }), null);
});

// ── ☁️ 서버 → 폰 · 📋 · ⚙ · 💾 ───────────────────────────────────────
test('☁️ 서버 → 폰 작은 칸 (wkSlim → wkIn · lmSlim → lmIn) · 📋 줄 · stSlice · viewer · main', () => {
  mem.clear(); WK._resetWk(); LM._resetLm();
  const now = Date.parse('2026-12-05T00:00:00Z');
  S.save('wgtSt', { at: now - DAY, ph: 'on', lw: { at: now, w: [['TARO_CODE', 0.55, 0.8], ['DIANA', 1, 1.22], ['NOVA', 1, 1.22], ['LEVI', 0.55, 0.8], ['VIBE', 0.96, 1.17], ['TAPE', 0.33, 0.8]] } });
  const s = WK.wkSlim({ wgtKeep: 'auto' }, [], now, undefined, { y: 'x30', nx: 300, hm: 31 });
  assert.ok(JSON.stringify(s).length < 400, JSON.stringify(s).length);
  const v = WK.wkIn(JSON.parse(JSON.stringify(s)));
  assert.equal(v.ph, undefined); assert.equal(v.y, 1); assert.equal(v.nx, 300); assert.equal(v.hm, 31); assert.equal(v.w.length, 6);
  assert.deepEqual(WK.wkIn({ w: [['HACK', 1, 1], ['DIANA', 'x', 2]], n: -3 }), { n: 0, w: [] });
  const line = WK.wkLine({ wgtKeep: 'auto' }, { ...v, ph: 1, u: Date.now() + DAY });
  assert.match(line, /⚖️ 직원 무게 합계 유지: ↩ 쉬는 중 .* · 민재 ×0\.55→×0\.8 · 재윤 ×1→×1\.22 .* 하준 ×0\.33→×0\.8 · 합계 4\.39→6\.01 · 최소 ×0\.8 · 채점 30분 \(짝 300줄\) · 보유 가운데 31분/);
  assert.match(WK.wkLine({ wgtKeep: 'off' }, {}), /끔/);
  assert.equal(WK.wkSlim({ wgtKeep: 'off' }, [], now), undefined);
  S.save(LM.LM_KEY, { DIANA: { step: 'cand', n: 300, rTest: 0.31, rRule: 0.01, t: 4.2, cn: 12, cb: 3, mix: 0.6 }, TAPE: { step: 'on', on: true, n: 200, rTest: 0.2, rRule: 0.1, t: 2.5, mix: 0.5 } });
  const ls = LM.lmSlim({ learnMore: 'auto' }); assert.ok(JSON.stringify(ls).length < 200);
  const li = LM.lmIn(JSON.parse(JSON.stringify(ls)));
  const lines = LM.lmLines({ learnMore: 'auto' }, li);
  assert.equal(lines.length, 3);
  assert.match(lines[0], /📐 재윤 학습 공식: 🔎 그림자 확인 중 · 후보 300건 · 시험 \+0\.31 vs \+0\.01 · t 4\.2 · 새 회의 12\/40번 · 칸 3\/8/);
  assert.match(lines[1], /헌재 학습 공식: 회의 전/); assert.match(lines[2], /하준 학습 공식: ✓ 학습 공식 실전 50% 섞음/);
  assert.deepEqual(LM.lmIn({ D: ['x'], Z: [1, 2, 3, 4, 5, 6, 7, 8] }), {});
  assert.match(read('app/js/srvhost.js'), /wk: \(\(\) => \{ try \{ const y = learnY\(cfg\); return wkSlim\(cfg, trades, now/);
  assert.match(read('app/js/srvhost.js'), /lm: \(\(\) => \{ try \{ return lmSlim\(cfg\)/);
  assert.match(read('app/js/viewer.js'), /st\.wk = wkIn\(M\.wk\) \|\| undefined; st\.lm = lmIn\(M\.lm\) \|\| undefined;/);
  assert.match(read('app/js/main.js'), /wkBoard\(\) \+ (?:ubBoard\(\) \+ )?lmHtml\(engine\.cfg, S\.srvView\(\) \? lmIn\(engine\.st\.lm\) \|\| \{\} : null\)/);
  assert.match(read('app/js/v175.js'), /\.\.\.wkTeam\(market\), \.\.\.lmTeam\(market\)/);
});

test('⚙ 설정 네 곳 · 옮기기(칸 없으면 auto) · 💾 LEVER_KEYS · 📋 장치 목록 · SW · README', () => {
  for (const k of ['wgtKeep', 'learnMore']) {
    assert.equal(S.DEFAULT_SETTINGS[k], 'auto');
    const f = U.FIELDS[k]; assert.equal(f[0], 'proof'); assert.ok(f[1].length <= 24, f[1]); assert.ok(f[2].length <= 40, f[2]); assert.match(f[2], /자동/);
    assert.match(read('app/index.html'), new RegExp(`<select name="${k}"><option value="auto">[^<]+</option><option value="on">[^<]+</option><option value="off">`));
    assert.ok(B.LEVER_KEYS.includes(k === 'wgtKeep' ? 'wgtSt' : 'learnMoreSt'));
  }
  const m = read('app/js/main.js'); assert.match(m, /for \(const k of \['wgtKeep', 'learnMore'\]\) if \(f\.elements\[k\]\) f\.elements\[k\]\.value =/); assert.match(m, /for \(const k of \['wgtKeep', 'learnMore'\]\) if \(f\.elements\[k\]\) \{ const v = f\.elements\[k\]\.value; c\[k\] =/);
  const ls = new Map([['pt.settings', JSON.stringify({ style: 'scalp' })]]), store = { getItem: k => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v) };
  assert.equal(S.wkMigrate(store), true); const v = JSON.parse(ls.get('pt.settings')); assert.equal(v.wgtKeep, 'auto'); assert.equal(v.learnMore, 'auto'); assert.equal(v.wkV1, 1);
  ls.set('pt.settings', JSON.stringify({ wgtKeep: 'off', wkV1: 0 })); S.wkMigrate(store); assert.equal(JSON.parse(ls.get('pt.settings')).wgtKeep, 'off', '직접 고른 값은 그대로');
  assert.equal(S.wkMigrate(store), false, '한 번만');
  const keys = L.LEVERS.map(l => l.key); assert.ok(keys.includes('wgtKeep') && keys.includes('learnMore'));
  assert.match(read('app/sw.js'), /'js\/wgtkeep\.js', 'js\/learnmore\.js'/);
  const md = read('app/README.md'); assert.ok(md.indexOf('## v228.92 ⚖️ 직원 무게 합계 유지 + 📐 학습 공식 넓히기 + ⏱ 스캘핑 채점') < md.indexOf('\n## v228.91'));
  assert.ok(!/claude-|opus|sonnet|haiku/i.test(read('app/js/wgtkeep.js') + read('app/js/learnmore.js')), '모델 이름 없음');
  void TL; void XB;
});
