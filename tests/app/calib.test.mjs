// 📏 직원별 점수 환산표: 점수 칸(-2~+2)별 같은 회의 비교 결과로 환산 · 시험 통과할 때만 · 📐 학습도 환산 점수로 · 기록은 원래 점수
import test from 'node:test';
import assert from 'node:assert/strict';
import { calibWeights, learnWeights, calOf, scoreCalib, teamWeights, rankSkill, CALIB, CALIB_KEY, LV, AG, LEARN_KEY, _resetCalib, _resetLearn } from '../../app/js/scorelearn.js';
import { save, load, DEFAULT_SETTINGS } from '../../app/js/store.js';
DEFAULT_SETTINGS.meetOne = 'off'; // 🪑 v228.277 새 회의 전 점수 회의 길 시험

// 회의마다 후보 3개 (같은 회의 비교). kind:
//  over   민재(TARO)가 흥분: +1 은 잘 맞는데 +2 는 +1 보다 나쁨 (전체로는 맞히는 쪽)
//  loud   재윤(DIANA)은 늘 ±2 인데 실제 차이는 아주 작음 · 하준(TAPE)은 0·±0.5·±1 로 조용한데 잘 맞힘
//  null   아무 점수도 실제 결과와 상관없음
//  contra 민재가 거꾸로 맞힘 (전체 기울기 −)
//  loudpos  loud 인데 재윤이 거의 늘 + (줄이면 합계 수준이 내려감) · quietpos  loud 인데 하준이 거의 늘 + (키우면 합계 수준이 올라감)
function world(nMeet, seed, kind, noise = 0.75) {
  let s = (seed * 2654435761) >>> 0 || 1;
  const U = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const N = () => Math.sqrt(-2 * Math.log(U() || 1e-9)) * Math.cos(2 * Math.PI * U()), half = x => Math.round(Math.max(-2, Math.min(2, x)) * 2) / 2;
  const out = [];
  for (let m = 0; m < nMeet; m++) {
    const at = new Date(Date.parse('2026-11-01T00:00:00Z') + m * 20 * 60e3).toISOString(), mkt = N() * 0.5, mood = half(N());
    for (let j = 0; j < 3; j++) {
      const parts = { TARO: half(N() * 0.9), DIANA: half(N()), NOVA: U() < 0.08 ? Math.round(Math.max(-2, Math.min(2, N() * 1.5))) : 0, LEVI: half(N() * 0.6), VIBE: U() < 0.2 ? half(N()) : mood, TAPE: half(N() * 1.1), Q: +(0.5 + N() * 0.8).toFixed(2) };
      let mu = 0;
      if (kind === 'over') { const z = N(); parts.TARO = half(z * 1.3); mu = (Math.abs(z) <= 0.8 ? 0.25 * z : Math.sign(z) * Math.max(-0.05, 0.2 - 0.3 * (Math.abs(z) - 0.8))) + 0.05 * parts.TAPE; }
      if (kind === 'loud') { const d = N(), t = N(); parts.DIANA = half(d * 3); parts.TAPE = half(t * 0.55); parts.TARO = half(N() * 1.6); mu = 0.025 * d + 0.16 * t; }
      if (kind === 'contra') mu = -0.1 * parts.TARO + 0.08 * parts.TAPE;
      if (kind === 'loudpos') { const d = N(), t = N(); parts.DIANA = half(1.2 + d * 1.5); parts.TAPE = half(t * 0.55); parts.TARO = half(N() * 1.6); mu = 0.025 * d + 0.16 * t; }
      if (kind === 'quietpos') { const d = N(), t = N(); parts.DIANA = half(d * 3); parts.TAPE = half(0.6 + t * 0.55); parts.TARO = half(N() * 1.6); mu = 0.025 * d + 0.16 * t; }
      out.push({ src: 'TEAM', at, market: 'KRW-' + j, total: +Object.values(parts).reduce((t, v) => t + v, 0).toFixed(2), need: 1, parts, xr: +(mkt + mu + N() * noise).toFixed(3) });
    }
  }
  return out;
}
const AGW = Object.fromEntries(AG.map(a => [a, { n: 40, w: 1 }]));
const cw = (list, was = false) => calibWeights(list, 0, structuredClone(AGW), was);
const tabs = C => AG.filter(a => C.T[a].tab).map(a => C.T[a].tab);

test('📏 자료가 적으면 원래 점수 그대로 (표 없음 · 안 씀) · 0 아닌 점수가 적은 직원(기찬)도 그대로', () => {
  const few = cw(world(20, 1, 'over', 0.5));
  assert.equal(few.apply, false); assert.match(few.why, /자료 부족 60\/120건/);
  assert.deepEqual(tabs(few), []); assert.equal(few.T.TARO.why, 'few');
  assert.equal(scoreCalib(few), null);
  assert.equal(calOf(null, 1.5), 1.5); assert.equal(calOf(undefined, -2), -2); assert.equal(calOf(null, '1'), 1);
  const big = cw(world(270, 1, 'over', 0.5));
  assert.ok(big.T.NOVA.nz < CALIB.minNZ, JSON.stringify(big.T.NOVA)); // 소식 없으면 0점 → 0 아닌 점수가 적음
  assert.equal(big.T.NOVA.tab, null); assert.equal(big.T.NOVA.why, 'few');
});

test('📏 +2 가 +1 보다 나쁜 직원(흥분): +2 를 +1 아래로 · 시험(예전 70% → 최근 30%) 통과하면 씀', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const t = cw(world(270, seed, 'over', 0.5)).T.TARO.tab;
    assert.ok(t && t[4] < t[3] && t[3] > 1, `seed ${seed}: ${JSON.stringify(t)}`);
  }
  const C = cw(world(270, 38, 'over', 0.5));
  assert.equal(C.apply, true, C.why);
  assert.ok(C.T.TARO.tab[4] < C.T.TARO.tab[3], JSON.stringify(C.T.TARO.tab));
  assert.ok(C.rCal >= CALIB.minR && C.rCal > C.rRaw + CALIB.margin, JSON.stringify([C.rCal, C.rRaw]));
  assert.equal(C.mix, +(C.n / (C.n + CALIB.k)).toFixed(2));
  assert.match(C.why, new RegExp(`✓ 쓰는 중 ${Math.round(C.mix * 100)}% 섞음 · 환산 상관 ${C.rCal} vs 원래 ${C.rRaw}`));
});

test('📏 늘 ±2 인 약한 직원은 줄이고 조용히 잘 맞히는 직원은 키움 · 시험 통과', () => {
  for (const seed of [1, 2, 5, 7, 9, 10]) {
    const T = cw(world(270, seed, 'loud', 0.5)).T;
    assert.ok(T.TAPE.tab[3] >= 1.5 && T.TAPE.tab[1] <= -1.5, `하준 +1 → ${T.TAPE.tab[3]}`); // 조용한데 잘 맞힘 → +1 이 거의 +2 만큼
    assert.ok(T.DIANA.tab[4] < 1.5 && T.DIANA.tab[0] > -1.5 && T.DIANA.tab[4] < T.TAPE.tab[3], `재윤 ±2 → ${JSON.stringify(T.DIANA.tab)}`); // 늘 ±2 → 줄임
  }
  const C = cw(world(270, 24, 'loud', 0.5));
  assert.equal(C.apply, true, C.why);
});

// 회의가 실제로 쓰는 합계 (기본 공식: 🎓 관문 무게 × 직원 점수 + 차트 ×0.5) 로 최근 800건을 매김
const TH = [1, 1.5, 2, 2.5, 3, 3.5]; // 기준 1·1.5·2점 · ⭐ 기준 +1.5
function live(list, C) {
  const S = scoreCalib(C), rows = list.slice(-800), W = teamWeights({}, structuredClone(AGW), { apply: false }, rankSkill(list)), w = a => (W[a]?.n >= 8 ? W[a].w : 1);
  const tot = (p, cal) => AG.reduce((t, a) => t + w(a) * (cal ? calOf(S?.[a], p.parts[a]) : p.parts[a]), 0) + 0.5 * p.parts.Q;
  return { shift: Math.max(...TH.map(th => Math.abs(rows.filter(p => tot(p, true) >= th - 1e-9).length - rows.filter(p => tot(p, false) >= th - 1e-9).length) / rows.length * 100)) };
}
test('📏 기준(1·1.5·2점 · ⭐ +1.5)이 그대로 통함: 기준 넘는 후보 비율이 원래와 5%p 안 (±2 에 붙어 흔들림이 줄거나 점수가 한쪽으로 몰린 직원이 있어도)', () => {
  const on = {}, low = [];
  for (const kind of ['loud', 'over', 'loudpos', 'quietpos']) for (let seed = 1; seed <= 20; seed++) {
    const list = world(270, seed, kind, 0.5), C = cw(list);
    if (!C.apply) continue;
    on[kind] = (on[kind] || 0) + 1;
    assert.ok(live(list, C).shift <= 5 + 1e-6, `${kind} seed ${seed}: 기준 넘는 비율 ${live(list, C).shift.toFixed(1)}%p 바뀜 (섞는 양 ${C.mix})`);
    assert.ok(C.shift <= CALIB.shareMax, JSON.stringify([kind, seed, C.shift]));
    if (C.mix < C.mix0) low.push(`${kind}${seed}`);
  }
  assert.ok(Object.values(on).reduce((t, v) => t + v, 0) >= 20 && Object.keys(on).length === 4, JSON.stringify(on));
  assert.ok(low.length >= 3, `섞는 양을 줄인 경우 ${low}`); // 몰린 직원이 있는 세계에선 실제로 줄여서 지킴
});

test('📏 기준 지키기: 기준 넘는 비율이 5%p 넘게 바뀔 섞는 양이면 줄여서 씀 · 줄인 양 그대로 시험 · 카드 문구 · 회의 값도 줄인 양', () => {
  const list = world(300, 3, 'loudpos', 0.5), C = cw(list); // 재윤이 거의 늘 + → 줄이면 합계 수준이 내려감 (v226.15: 🎓 정지 관문이 엄격해져 270회의 세계는 5%p 안이라 300회의)
  assert.equal(C.apply, true, C.why);
  assert.ok(C.shift0 > CALIB.shareMax && C.mix < C.mix0 && C.shift <= CALIB.shareMax, JSON.stringify([C.shift0, C.mix0, C.shift, C.mix]));
  assert.equal(C.mix0, +(C.n / (C.n + CALIB.k)).toFixed(2));
  assert.match(C.why, new RegExp(`^✓ 쓰는 중 ${Math.round(C.mix * 100)}% 섞음 · 기준 넘는 비율이 ${C.shift0}%p 바뀌어 ${Math.round(C.mix0 * 100)}%→${Math.round(C.mix * 100)}%로 줄임 · 환산 상관`));
  const S = scoreCalib(C);
  assert.equal(S.mix, C.mix);
  for (const a of AG) if (C.T[a].tab) assert.deepEqual(S[a], LV.map((l, i) => +((1 - C.mix) * l + C.mix * C.T[a].tab[i]).toFixed(2)), a);
  assert.ok(live(list, C).shift <= CALIB.shareMax + 1e-6);
  // 기준 지키기를 빼면 (예전) 그대로 다 섞어서 기준 넘는 비율이 크게 바뀜
  const m0 = CALIB.shareMax; CALIB.shareMax = Infinity;
  try { const D = cw(list); assert.equal(D.mix, D.mix0); assert.ok(live(list, D).shift > 5, String(live(list, D).shift)); } finally { CALIB.shareMax = m0; }
});

test('📏 효과 없는 세계는 안 켜짐 · 거꾸로인 직원은 원래 점수 (🎓 관문이 따로 다룸)', () => {
  const on = [];
  for (let seed = 1; seed <= 12; seed++) if (cw(world(270, seed, 'null')).apply) on.push(seed);
  assert.deepEqual(on, []);
  for (let seed = 1; seed <= 4; seed++) {
    const C = cw(world(270, seed, 'contra'));
    assert.equal(C.T.TARO.tab, null); assert.equal(C.T.TARO.why, 'neg'); assert.ok(C.T.TARO.b < 0);
  }
});

test('📏 표 규칙: 0점은 늘 0 · ±2 안 · +를 −로(−를 +로) 안 바꿈 · 칸 사이는 직선', () => {
  let n = 0;
  for (const kind of ['over', 'loud', 'null', 'contra']) for (let seed = 1; seed <= 4; seed++) for (const t of tabs(cw(world(270, seed, kind)))) {
    n++;
    assert.equal(t.length, 5); assert.equal(t[2], 0);
    t.forEach((v, i) => { assert.ok(v >= -2 && v <= 2, String(t)); assert.ok(v * LV[i] >= 0, `부호 뒤집힘 ${t}`); });
  }
  assert.ok(n >= 20, `표 ${n}개 확인`);
  const t = [-1.4, -0.8, 0, 1.1, 0.6];
  assert.equal(calOf(t, 0), 0); assert.equal(calOf(t, 2), 0.6); assert.equal(calOf(t, 1.5), 0.85); assert.equal(calOf(t, -0.5), -0.4);
  assert.equal(calOf(t, 3), 0.6); assert.equal(calOf(t, -9), -1.4); // 점수는 ±2 안
});

test('📏 한 번 통과하면 원래보다 낮아질 때까지 계속 · 낮아지면 원래 점수로 · 자료 모자라면 끔', () => {
  const m0 = CALIB.margin; CALIB.margin = 1; // 새로 켜지는 건 막고 "계속 쓰기"만 봄
  try {
    const list = world(270, 38, 'over', 0.5), off = cw(list, false), on = cw(list, true);
    assert.ok(off.rCal >= off.rRaw, JSON.stringify([off.rCal, off.rRaw]));
    assert.equal(off.apply, false); assert.match(off.why, /^시험 중: 환산 상관 .* → 확실히 낫지 않아 원래 점수/);
    assert.equal(on.apply, true); assert.equal(on.kept, true); assert.match(on.why, /쓰던 중이라 원래보다 낮아질 때까지 계속/);
  } finally { CALIB.margin = m0; }
  const bad = cw(world(270, 2, 'null'), true); // 쓰던 중이어도 원래 점수보다 낮음
  assert.ok(bad.rCal < bad.rRaw, JSON.stringify([bad.rCal, bad.rRaw]));
  assert.equal(bad.apply, false); assert.equal(bad.kept, false); assert.match(bad.why, /^원래 점수로 돌아감/);
  assert.equal(cw(world(20, 4, 'over', 0.5), true).apply, false);
});

test('📏 쓰는 중인지 폰에 저장(작게·영어만) → 앱 다시 켜도 이어감 · 바뀔 때만 저장 · 10분 기억', () => {
  const prev = load('preds', []), prevOn = load(CALIB_KEY, null), m0 = CALIB.margin;
  try {
    save('preds', world(270, 38, 'over', 0.5)); save(CALIB_KEY, { on: false }); _resetCalib();
    const now = Date.now(), a = calibWeights(null, now);
    assert.equal(a.was, false); assert.equal(a.apply, true, a.why);
    const st = load(CALIB_KEY, {});
    assert.equal(st.on, true); assert.match(JSON.stringify(st), /^[\x20-\x7e]*$/); assert.ok(JSON.stringify(st).length < 40);
    assert.equal(calibWeights(null, now + 60e3), a, '10분 안엔 같은 값');
    assert.notEqual(calibWeights(null, now + 11 * 60e3), a);
    CALIB.margin = 1; save(CALIB_KEY, { on: true, at: 5 }); _resetCalib();
    const b = calibWeights(null, now);
    assert.equal(b.kept, true); assert.deepEqual(load(CALIB_KEY, {}), { on: true, at: 5 }, '그대로면 다시 안 씀');
    save(CALIB_KEY, { on: false }); _resetCalib();
    assert.equal(calibWeights(null, now).apply, false, '저장값이 꺼짐이면 같은 자료라도 새로 켜려면 시험 통과가 필요');
    save('preds', world(270, 2, 'null')); save(CALIB_KEY, { on: true }); _resetCalib();
    const c = calibWeights(null, now);
    assert.equal(c.was, true); assert.equal(c.apply, false); assert.equal(load(CALIB_KEY, {}).on, false, '꺼짐 저장');
  } finally { CALIB.margin = m0; save('preds', prev); save(CALIB_KEY, prevOn); _resetCalib(); }
});

test('📏 회의에 넘길 환산표: 시험 통과하면 (📐 학습 공식이 돌 때도) · 섞은 값 · 0점은 0', () => {
  const C = cw(world(270, 38, 'over', 0.5)), S = scoreCalib(C);
  assert.equal(S.mix, C.mix);
  assert.deepEqual(S.TARO, LV.map((l, i) => +((1 - C.mix) * l + C.mix * C.T.TARO.tab[i]).toFixed(2)));
  assert.equal(S.TARO[2], 0); assert.ok(S.TARO[4] < S.TARO[3]);
  for (const a of AG) if (!C.T[a].tab) assert.equal(S[a], undefined, a); // 표 없는 직원은 원래 점수
  assert.equal(scoreCalib({ ...C, apply: false }), null);
  assert.equal(scoreCalib({ ...C, T: Object.fromEntries(AG.map(a => [a, { ...C.T[a], tab: null }])) }), null, '표가 하나도 없으면 null');
});

test('📏 + 📐 학습 공식도 환산 점수로 배움: 시험 줄은 예전 70%로 만든 표 · 비교 기준 = 기본 공식 + 환산', () => {
  const list = world(270, 38, 'over', 0.5), C = cw(list);
  assert.equal(C.apply, true, C.why);
  const L0 = learnWeights(list, 0, structuredClone(AGW), false), L1 = learnWeights(list, 0, structuredClone(AGW), false, C);
  assert.equal(L0.calOn, false); assert.equal(L1.calOn, true);
  assert.equal(L0.rRef, C.rRaw, '환산 없으면 기준 = 기본 공식 + 원래 점수');
  assert.equal(L1.rRef, C.rCal, '환산 중이면 기준 = 기본 공식 + 환산 (학습이 안 돌 때 실제로 도는 공식, 같은 시험 줄)');
  assert.notDeepEqual(L1.learned, L0.learned); assert.match(L1.why, /📏 환산 점수로 배움/); assert.doesNotMatch(L0.why, /📏/);
  assert.equal(learnWeights(list, 0, structuredClone(AGW), false, { ...C, apply: false }).rRef, C.rRaw, '환산을 안 쓰면 원래대로');
});

test('📏 + 📐 폰 자료로 부르면 지금 환산표 상태를 따라 배움 · 환산이 켜지고 꺼지면 10분 기억도 새로', () => {
  const prev = load('preds', []), prevOn = load(CALIB_KEY, null), prevL = load(LEARN_KEY, null), m0 = CALIB.margin;
  try {
    save('preds', world(270, 38, 'over', 0.5)); save(CALIB_KEY, { on: false }); save(LEARN_KEY, { on: false }); _resetCalib(); _resetLearn();
    const now = Date.now(), a = learnWeights(null, now);
    assert.equal(a.calOn, true, calibWeights(null, now).why);
    assert.equal(learnWeights(null, now + 60e3), a, '10분 안엔 같은 값');
    CALIB.margin = 1; save(CALIB_KEY, { on: false }); _resetCalib(); // 환산이 꺼짐
    const b = learnWeights(null, now + 60e3);
    assert.notEqual(b, a); assert.equal(b.calOn, false);
  } finally { CALIB.margin = m0; save('preds', prev); save(CALIB_KEY, prevOn); save(LEARN_KEY, prevL); _resetCalib(); _resetLearn(); }
});

// 회의 점수판: 가짜 AI (research.test 와 같은 방식)
const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null });
const PICKS = () => [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000)];
function fakeLLM(picks, sc) {
  const calls = [], sys = {};
  return { calls, sys, async ask({ who, system }) {
    calls.push(who); sys[who] = system;
    const items = picks.map((p, i) => ({ market: p.market, score: sc[i], view: '좋음', evidence: ['근거 1'] }));
    let j;
    if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
    else if (who === 'ZEN') j = { verdict: 'AVOID', conviction: 60, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: ['sell_pressure'] };
    else return { text: `${who} 의견`, json: null };
    return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
  } };
}
const mctx = (picks, extra = {}) => ({
  cfg: { ...DEFAULT_SETTINGS, stfPlan: 'off', codeCrew: false, style: 'swing', relayUrl: '', maxReview: 1 }, snap: { picks, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-17', weights: {}, agentLessons: () => [], needConf: 65,
  newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }), ...extra,
});
const io = () => ({ say() {}, busy() {}, note() {}, recall: () => [] });

test('📏 회의 점수판: 환산 점수로 합계 · 기록(parts)은 원래 점수 · 직원 지시문엔 안 나옴', async () => {
  const { runResearch } = await import('../../app/js/agents.js');
  const calib = { mix: 0.8, TARO: [-2, -1, 0, 1, 0.2] }; // 민재 +2 → 0.2
  const p1 = PICKS(), l1 = fakeLLM(p1, [2, 1]), r1 = await runResearch(l1, mctx(p1, { calib }), io());
  const p0 = PICKS(), l0 = fakeLLM(p0, [2, 1]), r0 = await runResearch(l0, mctx(p0), io());
  const A1 = r1.board.find(b => b.market === 'KRW-AAA'), A0 = r0.board.find(b => b.market === 'KRW-AAA');
  assert.equal(A0.total, 6); // 원래: 민재 2 + 재윤 2 + 헌재 2
  assert.equal(A1.total, 4.2); // 환산: 민재 2 → 0.2
  assert.equal(A1.parts.TARO, 2, '기록은 원래 점수'); assert.deepEqual(A1.parts, A0.parts);
  assert.equal(r1.board.find(b => b.market === 'KRW-BBB').total, 3); // +1 은 그대로 1
  assert.deepEqual(r1.board.map(b => b.market), ['KRW-AAA', 'KRW-BBB']);
  for (const who of ['TARO', 'DIANA', 'LEVI', 'VIBE', 'ZEN']) assert.equal(l1.sys[who], l0.sys[who], `${who} 지시문은 환산표와 상관없음`);
});

test('📏 회의 전 코드 점검(⚡스캘핑)도 같은 환산: AI 직원이 평소 주는 높은 점수도 환산값으로', async () => {
  const { runResearch } = await import('../../app/js/agents.js');
  const prev = load('preds', []); save('preds', []);
  try {
    const run = async calib => {
      const calls = [], llm = { ask({ who }) { calls.push(who); return new Promise(() => {}); } }; // AI 를 부르면 기록만 (답 없음)
      const picks = PICKS(), c = { ...mctx(picks), cfg: { ...DEFAULT_SETTINGS, stfPlan: 'off', style: 'scalp' }, ...(calib ? { calib } : {}),
        tapeRead: async () => ({ summary: '', items: picks.map(p => ({ market: p.market, score: 0 })), data: {} }) };
      const r = await Promise.race([runResearch(llm, c, io()), new Promise(ok => setTimeout(() => ok({ pending: true }), 80))]);
      return { r, calls };
    };
    const flat = [-2, -1, 0, 0, 0]; // +점수는 0으로 환산되는 직원들 → AI 직원이 최고점을 줘도 합계가 안 오름
    const a = await run({ mix: 1, TARO: flat, NOVA: flat, VIBE: flat });
    assert.equal(a.r.reason, 'precheck', JSON.stringify(a.r).slice(0, 200)); assert.equal(a.calls.length, 0, 'AI 0원');
    const b = await run(null); // 환산이 없으면 AI 직원 최고점(2점 × 3명)으로 기준을 넘을 수 있어 회의를 엶
    assert.equal(b.r.pending, true); assert.ok(b.calls.length > 0, 'AI 회의 시작');
  } finally { save('preds', prev); }
});

test('📏 엔진 회의 자료: ctx.calib = 시험 통과한 환산표 (10분 기억) · 안 통과면 null', async () => {
  const prev = load('preds', []), prevOn = load(CALIB_KEY, null), prevL = load(LEARN_KEY, null);
  try {
    save('preds', world(270, 38, 'over', 0.5)); save(CALIB_KEY, { on: false }); save(LEARN_KEY, { on: false }); _resetCalib(); _resetLearn();
    const { Engine } = await import('../../app/js/engine.js');
    const e = new Engine(new Proxy({}, { get: () => () => {} }));
    Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp' });
    e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
    const snap = { scalpRef: true, picks: [], market: {} }, c = e.meetCtx(snap, e.ph());
    assert.ok(c.calib && c.calib.TARO.length === 5, JSON.stringify(c.calib));
    assert.equal(c.calib.TARO[2], 0); assert.ok(c.calib.TARO[4] < c.calib.TARO[3]);
    assert.equal(load(CALIB_KEY, {}).on, true);
    save('preds', world(270, 2, 'null')); save(CALIB_KEY, { on: false }); _resetCalib();
    assert.equal(e.meetCtx(snap, e.ph()).calib, null, '효과 없는 자료면 원래 점수');
  } finally { save('preds', prev); save(CALIB_KEY, prevOn); save(LEARN_KEY, prevL); _resetCalib(); _resetLearn(); }
});
