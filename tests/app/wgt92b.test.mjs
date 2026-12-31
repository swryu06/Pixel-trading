// ⚖️📐⏱ v228.92 리뷰 고침: 🎯 보류는 실제 합계 · 📐 학습 "쓰는 중" 채점 시간마다 · 📈 승격 무게도 30분 채점 · 하준 빈 답이면 합계에서 뺌 · 🔮 다인 예측 예전 크기 · 끔이면 x30 안 적음
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const WK = await import('../../app/js/wgtkeep.js');
const XB = await import('../../app/js/scorelearn.js');
const J = await import('../../app/js/journal.js');
const EV = await import('../../app/js/evgate.js');
const TP = await import('../../app/js/taropromo.js');
const DP = await import('../../app/js/dainpred.js');
const { runResearch } = await import('../../app/js/agents.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const gauss = r => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
const scalpList = (seed = 3, G = 70) => {
  const r = rng(seed), list = [], t0 = Date.parse('2026-12-01T00:00:00Z');
  for (let g = 0; g < G; g++) {
    const at = new Date(t0 + g * 15 * 60e3).toISOString();
    for (let k = 0; k < 2; k++) { const d = gauss(r); list.push({ src: 'TEAM', at, market: `KRW-${k}`, total: 1 + d, xr: d * 0.3, x30: d * 0.5, parts: { TARO: d > 0 ? 1 : -1, DIANA: 0.5 } }); list.push({ src: 'DIANA', at, market: `KRW-${k}`, verdict: d > 0 ? 'UP' : 'DOWN', hit: false, ret: 0 }); }
  }
  return list;
};

test('🎯 무게 합계 유지로만 기준을 넘은 코인도 보류(hold) 판단 · 모델 입력만 예전 합계 (liveRow 가 wkD 를 실음)', () => {
  const F = EV.FEATS.length, m = { w: new Array(F).fill(0), b: -0.5, mu: new Array(F).fill(0), sd: new Array(F).fill(1), th: 0.1 };
  const st = { g: { open: true, mode: 'auto', th: 0.1 } };
  // 새 합계 1.2 ≥ 기준 1 · 예전 합계 0.7 < 1 (wkD 0.5) · 기대 −0.5
  const b = { market: 'KRW-A', total: 1.2, wkD: 0.5, t0: 1.4, parts: { TARO: 1 } };
  const out = EV.evBoard({ evGate: 'auto' }, [b], [], { regime: 'risk_on', need: 1, needBase: 1, m, st });
  assert.equal(out.map.get('KRW-A').act, 'hold', '실제 합계로 기준 통과 → 기대 < 0 이면 보류');
  const row = EV.liveRow(b, null, { need: 1, needBase: 1, now: 0 });
  assert.equal(row.wkD, 0.5);
  const fNew = EV.featOf(row), fOld = EV.featOf(EV.liveRow({ ...b, total: 0.7, t0: 0.9, wkD: undefined }, null, { need: 1, needBase: 1, now: 0 }));
  assert.ok([...fNew].every((v, i) => Math.abs(v - fOld[i]) < 1e-9), '모델 입력 = 예전 합계 (t0 몫도 같음)');
  assert.ok(!('wkD' in EV.liveRow({ market: 'KRW-B', total: 1 }, null, { need: 1 })), 'wkD 없으면 안 실음');
  // 회의 코드: 관문에 넘길 때 total 을 wkD 로 다시 쓰지 않음 (두 번 빼지 않음)
  const src = read('app/js/agents.js');
  assert.ok(!/sT\(b\) - \(b\.wkD/.test(src) && !/t0: \+\(b\.t0 - b\.wkD/.test(src));
});

test('📐 학습 공식 "쓰는 중" 은 채점 시간(xr·x30)마다 따로 · 기억도 따로 · 다른 칸이면 엄격 시험부터', () => {
  mem.clear(); XB._resetLearn(); XB._resetLearnY();
  const now = Date.parse('2026-12-20T00:00:00Z');
  S.save(XB.LEARN_KEY, { on: true, at: now - 1 }); // 예전 저장 (y 없음 = xr)
  const a = XB.learnWeights(null, now, null, null, null, 'xr');
  assert.equal(a.was, true, 'xr 공식은 쓰던 중');
  const b = XB.learnWeights(null, now, null, null, null, 'x30');
  assert.equal(b.was, false, 'x30 은 xr 의 "쓰는 중" 을 물려받지 않음');
  assert.deepEqual(S.load(XB.LEARN_KEY, null)?.y, 'x30', '바뀐 칸을 같이 적음');
  assert.equal(S.load(XB.LEARN_KEY, null)?.on, false);
  assert.equal(XB.learnWeights(null, now + 1, null, null, null, 'x30'), b, 'x30 기억');
  assert.equal(XB.learnWeights(null, now + 1, null, null, null, 'xr'), a, 'xr 기억은 x30 을 불러도 안 지워짐');
  XB._resetLearn();
  assert.equal(XB.learnWeights(null, now + 2, null, null, null, 'xr').was, false, '다시 xr 로 와도 x30 저장이면 엄격 시험부터');
  // 화면도 회의와 같은 칸
  const mainSrc = read('app/js/main.js');
  assert.ok(/XB\.learnWeights\(null, Date\.now\(\), null, null, undefined, XB\.learnY\(engine\.cfg\)\)/.test(mainSrc));
  assert.ok(/R = XB\.rankSkill\(undefined, y\)/.test(mainSrc));
  assert.ok(!/XB\.learnWeights\(\)/.test(mainSrc));
});

test('📈 민재 코드 승격 중 무게도 30분 채점 (⚖️ 켬 · ⚡스캘핑 · 120줄↑) · 끔이면 예전 적중', () => {
  mem.clear(); XB._resetLearn(); XB._resetLearnY(); WK._resetWk();
  const list = scalpList();
  const cfg = { style: 'scalp', wgtKeep: 'auto' };
  assert.equal(XB.learnY(cfg, list), 'x30');
  const p = TP.taroPromoNow(cfg, list, Date.parse('2026-12-20T00:00:00Z'));
  const wx = TP.taroWeights(cfg, J.agentStats(list, undefined, 'x30'), XB.rankSkill(list, 'x30'));
  const wh = TP.taroWeights(cfg, J.agentStats(list, undefined, 'hit'), XB.rankSkill(list, 'xr'));
  assert.deepEqual(p.W.DIANA, wx.DIANA);
  assert.notDeepEqual(wx.DIANA, wh.DIANA, '시험 자료에선 두 채점이 다름');
  mem.clear();
  const off = TP.taroPromoNow({ ...cfg, wgtKeep: 'off' }, list, Date.parse('2026-12-20T00:00:00Z'));
  assert.deepEqual(off.W.DIANA, wh.DIANA, '끔 = 예전 1시간 적중');
});

// 회의: 하준이 체결을 못 읽으면(빈 답) 합계는 나머지 5명 = 5
const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null });
const PICKS = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000)];
const fakeLLM = picks => ({ async ask(q) {
  const { who } = q; const items = picks.map((p, i) => ({ market: p.market, score: [2, 1][i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
  let j;
  if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
  else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
  else return { text: '모름', json: null };
  return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
} });
const W = { ...Object.fromEntries(['DIANA', 'NOVA', 'LEVI', 'VIBE'].map(a => [a, { n: 20, w: 0 }])), TARO: { n: 20, w: 0.45 }, TAPE: { n: 20, w: 2 } };
const ctx = (cfg, extra = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, stfPlan: 'off', codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 2, learnMore: 'off', ...cfg }, snap: { picks: PICKS.map(p => ({ ...p })), market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-20', weights: W, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }), needConf: 65, ...extra,
});
const io = () => ({ said: [], busy() {}, say(a, t) { this.said.push([a, t]); }, note() {}, recall: () => [] });
test('⚖️ 하준 체결 못 읽음(빈 답) → 하준 칸 빼고 맞춤 (합계 5) · 읽었으면 6명', async () => {
  mem.clear(); WK._resetWk();
  await runResearch(fakeLLM(PICKS), ctx({ wgtKeep: 'auto' }, { tapeRead: async () => { throw new Error('끊김'); } }), io());
  const w0 = WK.wkLast().w;
  assert.deepEqual(w0.map(x => x[0]), ['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE'], '빈 답이면 하준 없음');
  assert.ok(Math.abs(w0.reduce((t, x) => t + x[2], 0) - 5) < 0.05, '점수판에 더하는 5명 합 = 5');
  mem.clear(); WK._resetWk();
  const items = PICKS.map(p => ({ market: p.market, score: 1 }));
  await runResearch(fakeLLM(PICKS), ctx({ wgtKeep: 'auto' }, { tapeRead: async () => ({ summary: '', items }) }), io());
  const w1 = WK.wkLast().w;
  assert.deepEqual(w1.map(x => x[0]), ['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE']);
  assert.ok(Math.abs(w1.reduce((t, x) => t + x[2], 0) - 6) < 0.05);
});

test('🔮 다인 거절 예측: wkD 빼고 예전 크기로 비교 (지금 회의·지난 기록 모두)', () => {
  assert.equal(DP.dprFeat({ total: 2.5, need: 1, wkD: 1 }).g, 0.5);
  assert.equal(DP.dprFeat({ total: 2.5, need: 1 }).g, 1.5);
  assert.equal(DP.dprFeat({ total: 2.5, need: 1, wkD: null }).g, 1.5);
  const src = read('app/js/agents.js');
  assert.equal((src.match(/dprFeat\(\{ total: (top|c)\.total, need: needN, pick, regime: v\?\.regime \|\| null, wkD: (top|c)\.wkD \}\)/g) || []).length, 2);
  assert.ok(/at, wkD: t\.wkD \}\)/.test(read('app/js/dainpred.js')));
});

test('⏱ ⚙ wgtKeep 끔이면 x15·x30 안 적음 (예전 그대로)', async () => {
  mem.clear();
  S.save('settings', { ...S.DEFAULT_SETTINGS, wgtKeep: 'off' });
  const t0 = Date.parse('2026-12-10T00:00:00Z'), now = t0 + 70 * 60e3, at = new Date(t0).toISOString();
  const candle = (t, close) => ({ candle_date_time_kst: new Date(t + 9 * 3600e3).toISOString().slice(0, 19), opening_price: close, high_price: close, low_price: close, trade_price: close });
  S.save('preds', [
    { src: 'TEAM', at, market: 'KRW-A', price: 100, sp: 1, tp: 2, rt: 0.2, xr: null, total: 1, need: 1 },
    { src: 'TEAM', at: new Date(t0 - 3 * 3600e3).toISOString(), market: 'KRW-A', price: 100, sp: 1, tp: 2, rt: 0.2, xr: 0.1, xw: 'time', xv: 0, total: 1, need: 1 },
  ]);
  const cs = Array.from({ length: 60 }, (_, i) => candle(t0 - 4 * 3600e3 + i * 300e3 * 1, 100)).concat(Array.from({ length: 14 }, (_, i) => candle(t0 + i * 300e3, 100 + i)));
  await J.scorePredictions({ candles: async () => cs.slice().reverse() }, { feePct: 0.05, slippagePct: 0.05 }, now);
  const out = J.preds();
  assert.ok(Number.isFinite(out[0].xr), '보통 채점은 그대로');
  assert.ok(out.every(p => !('x30' in p) && !('x15' in p)), 'x15·x30 없음');
});

test('📋 쉬는 중엔 맞춘 무게를 안 보여 줌 (쓰지 않는 무게) · 줄에 "회의 전" 도 안 붙음', () => {
  mem.clear(); WK._resetWk();
  const now = Date.now();
  S.save(WK.WK.st, { at: now - 5 * 86400e3, ph: 'rest', until: now + 86400e3, lw: { at: now - 1, w: [['TARO', 0.5, 0.8], ['DIANA', 1, 1.3]] } });
  const s = WK.wkSlim({ wgtKeep: 'auto' }, [], now);
  assert.deepEqual(s.w, []);
  assert.equal(s.ph, 1);
  const line = WK.wkLine({ wgtKeep: 'auto' }, WK.wkIn(s));
  assert.ok(!/회의 전/.test(line) && /쉬는 중/.test(line));
  // 켜져 있으면 그대로 보여 줌
  S.save(WK.WK.st, { at: now - 5 * 86400e3, ph: 'on', lw: { at: now - 1, w: [['TARO', 0.5, 0.8]] } });
  assert.deepEqual(WK.wkSlim({ wgtKeep: 'auto' }, [], now).w, [['TARO', 0.5, 0.8]]);
});

test('📝 README 맨 위 칸 · 고친 점 적음', () => {
  const R = read('app/README.md'), i0 = R.search(/\n## v228\.\d+ ⚖️ 직원 무게 합계 유지/), first = R.slice(i0 + 1, R.indexOf('\n## ', i0 + 1)); // 📉 v228.98 맨 위 칸은 기준 점수 반만 내리기 (이 칸은 그 아래) // 🔧 v228.97 합친 뒤: 맨 위가 아니어도 칸이 있는지만
  assert.ok(i0 >= 0, '칸 있음');
  assert.match(first, /^## v228\.\d+ ⚖️ 직원 무게 합계 유지 \+ 📐 학습 공식 넓히기 \+ ⏱ 스캘핑 채점/); // 판 번호는 배포 때 앱 판에 맞춤
  for (const s of ['보류 판단', '다인 거절 예측', '하준 칸', '시험한 공식과 조금 다름', '민재 코드 승격 중 무게']) assert.ok(first.includes(s), s);
});
