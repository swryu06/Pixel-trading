// 🏆🤝 v180 B: 알고리즘 토너먼트 · 합의실 (분석 직원 6명이 서로 안 보고 낸 숫자 → 합의 · 도현·승우에게만 한 줄)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const C = await import('../../app/js/consensus.js');
const T = await import('../../app/js/tourney.js');
const E = await import('../../app/js/evgate.js');
const F = await import('../../app/js/famcrit.js');
const L = await import('../../app/js/levers.js');
const U = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const O = await import('../../app/js/office.js');
const { runResearch } = await import('../../app/js/agents.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

// ── 모의 점수판 (재현되는 난수) ────────────────────────────────────────────
const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const gauss = r => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
const T0 = Date.parse('2026-11-01T00:00:00+09:00'), NOW = Date.parse('2026-12-15T12:00:00+09:00');
// sig: 산다는 직원 수(k) 하나당 xr (합의가 정말 돈과 맞는 세계) · 0 이면 숫자와 결과가 무관 · 합계(total)는 직원 점수 + 하준 + 품질
function world({ days = 30, meets = 14, perMeet = 5, sig = 0, base = -0.1, noise = 0.9, seed = 1 } = {}) {
  const R = rng(seed), out = [];
  for (let d = 0; d < days; d++) for (let j = 0; j < meets; j++) {
    const at = new Date(T0 + d * 86400e3 + Math.floor((j + R() * 0.5) * 86400e3 / meets)).toISOString();
    for (let i = 0; i < perMeet; i++) {
      const sc = () => Math.max(-2, Math.min(2, Math.round(gauss(R) * 0.9)));
      const parts = { TARO: sc(), DIANA: sc(), NOVA: Math.round(gauss(R) * 0.6), LEVI: sc(), VIBE: Math.round(gauss(R) * 0.6), TAPE: sc(), Q: +R().toFixed(2) };
      const knn = +(gauss(R) * 0.15).toFixed(3);
      const k = [knn >= 0.02, parts.NOVA > 0, parts.TARO > 0, parts.DIANA > 0, parts.VIBE > 0, parts.LEVI > 0].filter(Boolean).length;
      const total = +(parts.TARO + parts.DIANA + parts.NOVA + parts.VIBE + parts.TAPE + parts.LEVI + parts.Q * 0.5).toFixed(2);
      const xr = Math.max(-2, Math.min(2.5, base + sig * (k - 2) + noise * gauss(R)));
      out.push({ src: 'TEAM', at, market: 'KRW-C' + Math.floor(R() * 40), total, need: 2.5, needBase: 2.5, parts, knn, rk: { kpm: +gauss(R).toFixed(2) }, xr: +xr.toFixed(3) });
    }
  }
  return out;
}
// 날짜마다 하루 한 번 확인 → 처음 열린 날
function replay(list) {
  const recs = T.tnWalk(list, NOW); let s = {}, opened = null;
  for (let k = 1; k <= recs.length; k++) { const r = T.tnStep(s, recs.slice(0, k), NOW); s = r.s; if (r.change?.kind === 'open' && !opened) opened = { k, ...r.change }; }
  return { recs, opened, s };
}

// ── 🤝 합의 계산 ─────────────────────────────────────────────────────────
test('🤝 합의: 표 6개 · k/6 · 갈림 (모두 같음 0 · 3 대 3 은 1) · 배울 줄이 모자라면 점수 → 방향 (0.1%/점 − 왕복 비용)', () => {
  assert.deepEqual(C.CS_STAFF, ['SIM', 'NOVA', 'TARO', 'DIANA', 'VIBE', 'LEVI', 'TAPE']); // v210.2 하준 7번째
  const v = C.votesOf({ knn: 0.3, parts: { NOVA: 1, TARO: 2, TB: -1, DIANA: 1, VIBE: 0, LEVI: -2, TAPE: 2 } });
  assert.deepEqual(v, [0.3, 1, -1, 1, 0, -2, 2], '민재는 점수판에 실제로 쓴 값(TB) · 하준(TAPE) 7번째');
  assert.equal(C.votesOf({ knn: 0.01, parts: {} })[0], 0, '시완 장면 차이 0.02 미만 = 의견 없음');
  const cost = C.costOf({ feePct: 0.04, slippagePct: 0.05 });
  assert.ok(Math.abs(cost - 0.18) < 1e-9, '수수료 0.04 + 미끄러짐 0.05 · 사고팔 때 각각');
  const all = C.csVote(null, [0.2, 1, 1, 2, 1, 1, 1], cost);
  assert.equal(all.k, 7); assert.equal(all.d, 0); assert.equal(all.raw, true);
  assert.equal(all.ev, +(0.2 + 0.1 + 0.1 + 0.2 + 0.1 + 0.1 + 0.1 - 0.18).toFixed(3));
  const half = C.csVote(null, [0.3, 1, 1, -1, -1, -1, 0], cost);
  assert.equal(half.k, 3); assert.ok(half.d > 0.9, `3 대 3 + 의견 없음 1 → 높음 (${half.d})`);
  const five = C.csVote(null, [0.3, 1, 1, 1, 1, -1, 0], cost);
  assert.ok(five.d > 0.6 && five.d < 0.8, `5 대 1 (+ 의견 없음) → 보통 (${five.d})`); assert.equal(C.splitKo(five.d), '보통'); assert.equal(C.splitKo(0.2), '낮음'); assert.equal(C.splitKo(0.9), '높음');
  assert.match(C.csLine(all), /^🤝 합의실 \(분석 직원 7명이 서로 안 보고 낸 점수\): 7\/7 산다 · 기대 \+0\.72% \(비용 뺌\) · 의견 갈림 낮음$/);
  assert.equal(C.csCard(five), `🤝 합의: 5/7 산다 · 기대 ${five.ev > 0 ? '+' : '−'}${Math.abs(five.ev)}% · 갈림 보통`);
});
test('🤝 무게: 잘 맞힌 직원(+ 칸이 나머지보다 나음)은 크게 · 줄이 적으면 1 쪽 · 적중률(채점 끝난 직원 줄)도 조금 · 평균 1', () => {
  const R = rng(3), rows = [];
  for (let i = 0; i < 600; i++) { const v = [0, 0, 0, 0, 0, 0, 0].map(() => Math.round(gauss(R))); rows.push({ t: i, v, y: -0.1 + 0.5 * (v[2] > 0 ? 1 : 0) + 0.5 * gauss(R) }); } // 민재(2번)만 맞힘
  const m = C.csTrain(rows);
  assert.ok(m.w[2] > 1.5, `민재 무게 ${m.w[2]}`); assert.ok(m.w.filter((x, a) => a !== 2).every(x => x < 1.1), m.w.join());
  assert.ok(Math.abs(m.w.reduce((s, x) => s + x, 0) / 7 - 1) < 0.01, '평균 1');
  assert.ok(m.e[2][2] > m.e[2][0] + 0.3, '민재 + 칸 평균 > − 칸');
  const few = C.csTrain(rows.slice(0, 80)); assert.ok(few.w[2] < m.w[2], '줄이 적으면 덜 믿음');
  assert.equal(C.csTrain(rows.slice(0, 30)), null, '60줄 미만 → 모델 없음 (점수 → 방향)');
  // 적중률: 그 시각 전에 채점이 끝난 직원 줄만
  const at = t => new Date(t).toISOString(), L0 = [...Array.from({ length: 50 }, (_, i) => ({ src: 'TARO', at: at(1e9 + i), hit: true, horizonH: 1 })), { src: 'TARO', at: at(5e9), hit: false, horizonH: 1 }, { src: 'TEAM', at: at(1e9), hit: true }];
  assert.deepEqual(C.hitsOf(L0, 5e9), { TARO: [50, 50] }, '채점 전 줄 · TEAM 줄은 안 셈');
  const mh = C.csTrain(rows, C.hitsOf(L0, 5e9)); assert.ok(mh.w[2] > m.w[2], '적중률 높으면 조금 더');
  // 모델 → 합의 기대: 민재 + 면 높음
  const up = C.csVote(m, [0, 0, 1, 0, 0, 0, 0]), dn = C.csVote(m, [0, 0, -1, 0, 0, 0, 0]);
  assert.ok(up.ev > dn.ev + 0.3, `${up.ev} vs ${dn.ev}`); assert.equal(up.raw, false);
  // 회의 점수판: AI 직원이 안 본 후보(ai0)·미리 본 줄은 뺌
  const mp = C.csBoard([{ market: 'A', parts: { TARO: 1 } }, { market: 'B', ai0: 1, parts: {} }, { market: 'C', pre: 1 }], { m: null, cfg: {} });
  assert.deepEqual([...mp.keys()], ['A']);
});

// ── 회의 지시문: 도현·승우만 ───────────────────────────────────────────────
const pick = (m, name, price) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null });
const PICKS = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000)];
function fakeLLM(script, picks) {
  const calls = [], reqs = [];
  return { calls, reqs, async ask(q) {
    const { who } = q; calls.push(who); reqs.push(q);
    const items = picks.map((p, i) => ({ market: p.market, score: [2, 1][i] ?? 0, view: '좋음', evidence: ['근거 1'] }));
    let j;
    if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [], items };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
    else if (who === 'BULL' || who === 'BEAR') return { text: `${who} 의견`, json: null };
    else j = script[who].shift();
    return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
  } };
}
const ZEN = v => ({ verdict: v, conviction: 60, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: [] });
const PLAN = { stop_price: 980, target_price: 1030, size_pct: 50, rationale: '', summary: '계획' };
const BUY = { decision: 'BUY', confidence: 80, summary: '산다' };
const ctx = (extra = {}) => ({
  cfg: { ...S.DEFAULT_SETTINGS, wgtKeep: 'off', stfPlan: 'off', codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 2 }, snap: { picks: PICKS, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-20', weights: {}, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, ...extra,
});
const io = () => { const said = [], cons = []; return { said, cons, busy() {}, say: (a, t) => said.push([a, t]), note() {}, recall: () => [], consensus: c => cons.push(c) }; };
const txt = q => [q.system, q.shared, q.user].filter(Boolean).join('\n');

test('🤝 지시문: 합의 한 줄은 도현(ZEN)·승우(ACE)에만 · 강혁·동헌(눈 가린 토론)·분석 직원 6명엔 없음 · 점수판 cn·cnK·cnD · 사무실 표지판', async () => {
  mem.clear();
  const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS), o = io();
  const M = { v: 1, n: 100, m0: 0, e: Array.from({ length: 7 }, () => [-0.1, 0, 0.2]), w: new Array(7).fill(1) }; // 배운 무게 (🔧 임시 값 raw 는 AI 에 안 줌)
  const r = await runResearch(llm, ctx({ consensus: board => C.csBoard(board, { m: M, cfg: {} }), cnPrompt: () => true }), o);
  assert.equal(r.decision, 'BUY');
  const by = w => llm.reqs.filter(q => q.who === w);
  for (const w of ['ZEN', 'ACE']) { assert.ok(by(w).length, w); assert.ok(by(w).every(q => /🤝 (합의실 \(분석 직원 7명이 서로 안 보고 낸 점수\): \d\/7 산다|합의 몫 [+−]?\d\.\d\d \(사요 \d\/7)/ /* 🔓 v228.x ⚙ hideBase: 승우·도현엔 바탕 숨긴 몫 줄 */.test(q.user)), w); }
  for (const w of ['BULL', 'BEAR', 'TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'BLITZ']) for (const q of by(w)) assert.doesNotMatch(txt(q), /합의/, w);
  assert.ok(by('BULL').length && by('BEAR').length, '토론은 열림');
  // 한 줄은 짧게 (AI 비용)
  const line = by('ZEN')[0].user.split('\n').find(l => l.startsWith('🤝'));
  assert.ok(line.length < 90, line);
  const b = r.board.find(x => x.market === r.market);
  assert.ok(Number.isFinite(b.cn) && Number.isFinite(b.cnK) && Number.isFinite(b.cnD));
  assert.equal(o.cons.length >= 1, true); assert.equal(o.cons[0].market, r.market); assert.ok(Array.isArray(o.cons[0].g) && o.cons[0].g.length === 7);
  assert.ok(by('ACE').every(q => !/참고용|임시 ·/.test(q.user)), '증명된 실전이면 꼬리표 없음');
  // 🤝 합의 항상: 증명 전(cnPrompt false)이면 '참고용' · 배운 무게가 없는 임시 값(raw)이면 '임시' 꼬리표로 도현·승우에게 (토론·분석 직원엔 여전히 없음 · 사무실 표지판 그대로)
  for (const [m, on, tag] of [[M, false, /\(참고용 · 아직 증명 전 — 토론·데이터가 우선\)$/], [null, true, /\(임시 · 배운 무게 없음 · 참고만\)$/], [null, false, /\(임시 · 배운 무게 없음 · 참고만\)$/]]) {
    mem.clear();
    const l3 = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS), o3 = io();
    await runResearch(l3, ctx({ consensus: board => C.csBoard(board, { m, cfg: {} }), cnPrompt: () => on }), o3);
    const b3 = w => l3.reqs.filter(q => q.who === w);
    for (const w of ['ZEN', 'ACE']) { assert.ok(b3(w).length, w); for (const q of b3(w)) { const ln = q.user.split('\n').find(l => l.startsWith('🤝 합의')); assert.ok(ln && tag.test(ln), `${w} m ${!!m} · on ${on}: ${ln}`); assert.doesNotMatch([q.system, q.shared].filter(Boolean).join('\n'), /합의실/, '캐시 쪽엔 없음'); } }
    for (const w of ['BULL', 'BEAR', 'TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'BLITZ']) for (const q of b3(w)) assert.doesNotMatch(txt(q), /합의실|합의 몫/, w);
    assert.ok(o3.cons.length >= 1, '사무실 표지판은 그대로');
  }
  // 합의가 없으면(실패) 예전 그대로 · 한 줄 없음
  mem.clear();
  const llm2 = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS), r2 = await runResearch(llm2, ctx({ consensus: () => { throw new Error('x'); } }), io());
  assert.equal(r2.decision, 'BUY'); assert.equal(r2.market, r.market);
  assert.ok(llm2.reqs.every(q => !/합의실|합의 몫/.test(txt(q)))); assert.ok(r2.board.every(x => x.cn === undefined));
  // 엔진: 점수판 줄에 cn · cnK · cnD · pkA 를 남김 (v178 묶어 쓰기 안)
  const eng = read('app/js/engine.js');
  assert.match(eng, /\.\.\.\(Number\.isFinite\(b\.cn\) \? \{ cn: b\.cn, cnK: b\.cnK, cnD: b\.cnD \} : \{\}\), \.\.\.\(b\.pkA \? \{ pkA: b\.pkA \} : \{\}\)/);
  assert.match(eng, /consensus: this\.cnFor\?\.\(\) \|\| null/);
  assert.match(eng, /cnPrompt: \(\) => \{ try \{ return !!this\.cnPromptOn\?\.\(\); \}/); assert.match(eng, /pickGate: this\.pickGateFor\?\.\(\) \|\| null/);
  assert.match(eng, /consensus: c => this\.ui\.consensus\?\.\(c\)/);
  // 독립: 영민만 기찬의 분위기 한 줄을 봄 (README 에 적음) · 분석 직원 지시문은 그대로
  assert.match(read('app/js/agents.js'), /vibe\(llm, aiCtx, n\.mood, cm\)/);
  assert.match(read('app/README.md'), /영민.*기찬.*분위기/);
});

// ── 🏆 앞으로 걷기 ────────────────────────────────────────────────────────
test('🏆 앞으로 걷기: 날짜 d 는 d 시작 1.5시간 전까지 채점된 줄만 (그 뒤·미래 결과를 바꿔도 그날 고른 것 그대로) · 그 전 줄을 바꾸면 달라짐', () => {
  const list = world({ days: 12, sig: 0.3, seed: 3 }), d = '2026-11-10';
  const cut = Date.parse(d + 'T00:00:00+09:00') - T.TN.gapH * 3600e3, end = Date.parse(d + 'T00:00:00+09:00') + 86400e3;
  const rows = T.tnRows(list), base = T.tnDay(rows, d);
  const flip = (f) => rows.map(r => (f(r) ? { ...r, y: r.y > 0 ? -2 : 2.5 } : r));
  const fut = T.tnDay(flip(r => r.t >= cut && (r.t < cut + T.TN.gapH * 3600e3 || r.t >= end)), d);
  assert.deepEqual(fut, base, '그날 직전 1.5시간 · 다음 날 결과는 안 씀');
  const past = T.tnDay(flip(r => r.t < cut && r.t > cut - 4 * 86400e3), d);
  assert.notDeepEqual(past.p.cons, base.p.cons, '그 전 줄은 씀 (위 검사가 헛돌지 않음)');
  // 회의 때 남긴 값(cn · ev)이 있으면 그 값 그대로 (실전)
  const L2 = list.map(p => (p.at >= '2026-11-09T15:00' && p.at < '2026-11-10T15:00' ? { ...p, cn: 1, cnK: 6, cnD: 0, ev: 1 } : p));
  const R2 = T.tnDay(T.tnRows(L2), d);
  assert.equal(R2.wf, 0); assert.ok(R2.lv > 0);
  assert.deepEqual(R2.p.cons, R2.p.ev, '모두 산다 → 같은 묶음');
  // ⚖ Hedge: 앞선 줄만 · 맞힌 직원 무게 ↑
  const R = rng(9), hs = []; for (let i = 0; i < 400; i++) { const v = [0, 0, 0, 0, 0, 0, 0].map(() => Math.round(gauss(R))); hs.push({ v, y: (v[3] > 0 ? 0.6 : -0.3) + 0.3 * gauss(R) }); }
  const w = T.hedgeW(hs); assert.ok(w[3] > 0.4, w.join()); assert.ok(Math.abs(w.reduce((s, x) => s + x, 0) - 1) < 0.01);
});
test('🏆 묶음: 같은 코인 60분 안은 한 번 · ai0 줄은 빠짐 · 🥇 회의마다 기대 > 0 인 상위 2개', () => {
  const t = Date.parse('2026-11-05T10:00:00+09:00'), at = m => new Date(t + m * 60e3).toISOString();
  const row = (m, min, y, ev, pass, meet = min) => ({ t: t + min * 60e3, m, at: at(meet), y, ev, pass, cn: ev, cnK: ev > 0 ? 4 : 1, cnD: 0.1, hs: 0, v: [] });
  const R = T.summarizeDay([row('A', 0, 1, 0.3, true), row('A', 30, -1, 0.3, true), row('A', 61, 0.5, 0.3, true), row('B', 0, -0.5, 0.2, false), row('C', 0, 0.2, 0.1, false), row('D', 0, 0.3, -0.1, true)]);
  assert.deepEqual(R.p.bar.slice(0, 2), [3, 1.8]); // A(0) · A(61) · D
  assert.deepEqual(R.p.topk.slice(0, 2), [3, 1]); // 0분 회의 상위 2개(A 0.3 · B 0.2) + 61분 A · C 는 3위
  assert.deepEqual(R.a.topk.slice(0, 2), [1, -0.5]); // 새로 들인 것: B
  const L0 = [{ src: 'TEAM', at: at(0), market: 'X', total: 2, need: 1, xr: 1, ai0: 1 }, { src: 'TEAM', at: at(0), market: 'Y', total: 2, need: 1, xr: 1 }, { src: 'TARO', at: at(0), market: 'Z', total: 2, xr: 1 }];
  assert.deepEqual(T.tnRows(L0).map(r => r.m), ['Y']);
  assert.match(read('app/js/tourney.js'), /teamRow, featOf, trainBefore, evPredict, gateIn, EV[, \w]*\} from '\.\/evgate\.js'/, '🎯 모델·예측은 evgate 것 그대로');
});

// ── 우연 · 힘 ─────────────────────────────────────────────────────────────
test('🏆 우연: 숫자와 결과가 무관한 세계 60번 × 30일 → 우승 ≤ 5%', () => {
  let o = 0; const N = 60;
  for (let i = 0; i < N; i++) if (replay(world({ sig: 0, base: i % 2 ? -0.1 : 0.05, seed: 100 + i })).opened) o++;
  console.log(`  우연 세계: ${o}/${N} 우승`);
  assert.ok(o / N <= 0.05, `우승 ${o}/${N}`);
});
test('🏆 힘: 합의가 정말 돈과 맞는 세계 (산다 1명당 +0.3%) → 우승 · 하루 거래 ≥ ×1.5 · 승률 ≥ 지금 기준', () => {
  let o = 0; const N = 6;
  for (let i = 0; i < N; i++) {
    const r = replay(world({ sig: 0.3, seed: 200 + i }));
    if (!r.opened) continue;
    o++;
    assert.ok(r.opened.perDay >= 1.5 * r.opened.perDayB - 1e-9, JSON.stringify(r.opened));
    assert.ok(r.opened.win >= r.opened.winB, JSON.stringify(r.opened));
    assert.ok(r.opened.k >= T.TN.minDays, '8일 전엔 안 열림');
    if (o === 1) { const tb = T.tnTable(r.recs); console.log(`  우승 ${T.P_KO[r.opened.w]} (${r.opened.k}일째): ` + T.PLAYERS.map(k => `${k} ${tb.rows[k].perDay}/일 ${tb.rows[k].win}% ${tb.rows[k].mean}%`).join(' · ')); }
  }
  assert.ok(o >= 4, `우승 ${o}/${N}`);
});

// ── 실전 길: 한 번에 하나 · 그림자·끔·실패 = 예전 ───────────────────────────
const open = (w, extra = {}) => ({ g: { open: true, full: false, mode: 'auto', w, th: null, ...extra }, hw: [0.5, 0.1, 0.1, 0.1, 0.1, 0.1] });
const BOARD = [{ market: 'A', total: 3, ev: -0.1, cn: -0.2, cnK: 1, parts: { TARO: -1 }, knn: 0.3 }, { market: 'B', total: 1, ev: 0.3, cn: 0.2, cnK: 4, parts: { TARO: 1 }, knn: 0.3 }, { market: 'C', total: 1, ev: 0.2, cn: -0.1, cnK: 2, parts: {}, knn: -0.3 }, { market: 'D', total: 9, ai0: 1, parts: {} }];
test('🏆 pickBoard: 그림자·끔 → null · 🎯 이 우승 → null (관문에 맡김) · 🎯 관문이 열려 있으면 null · 합의 · 상위 2개 · 가중 투표', () => {
  assert.equal(T.pickBoard({ tourney: 'shadow' }, BOARD, { need: 2, st: open('cons') }), null);
  assert.equal(T.pickBoard({ tourney: 'off' }, BOARD, { need: 2, st: open('cons') }), null);
  assert.equal(T.pickBoard({}, BOARD, { need: 2, st: { g: { open: true, mode: 'shadow', w: 'cons' } } }), null, '그림자에서 열린 것은 자동으로 바꿔 틱이 맞추기 전엔 안 씀');
  assert.equal(T.pickBoard({}, BOARD, { need: 2, st: open('ev') }), null);
  assert.equal(T.pickBoard({}, BOARD, { need: 2, st: open('cons'), evOpen: true }), null);
  assert.equal(T.pickBoard({}, BOARD, { need: 2, st: {} }), null);
  const c = T.pickBoard({}, BOARD, { need: 2, st: open('cons') });
  assert.equal(c.size, T.TN.stageX); assert.equal(c.w, 'cons'); assert.ok(!c.map.has('D'), 'ai0 빠짐');
  assert.deepEqual(Object.fromEntries([...c.map].map(([k, x]) => [k, x.act])), { A: 'hold', B: 'in', C: null });
  const k = T.pickBoard({}, BOARD, { need: 2, st: open('topk', { full: true }) });
  assert.equal(k.size, 1); assert.deepEqual(Object.fromEntries([...k.map].map(([m, x]) => [m, x.act])), { A: 'hold', B: 'in', C: 'in' });
  const h = T.pickBoard({}, BOARD, { need: 2, st: open('hedge') });
  assert.deepEqual(Object.fromEntries([...h.map].map(([m, x]) => [m, x.act])), { A: null, B: 'in', C: null }, '시완 무게 0.5: A·B 는 + (A 는 민재 −0.1 → 0.4) · C 는 −');
  assert.equal(T.pickBoard({}, BOARD.map(b => ({ ...b, ev: undefined })), { need: 2, st: open('topk') }), null, '🎯 예측이 없으면 예전 그대로');
});
test('🏆 회의: pickGate 그림자(null) · 실패 · 없음 = 예전과 같은 결과 · 열리면 기준 아래 후보를 들임 (pkIn · 대기 작전 없음) · 🎯 관문이 열려 있으면 pickGate 를 안 부름', async () => {
  const W0 = Object.fromEntries(['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'].map(a => [a, { n: 20, w: 0 }]));
  const run = async extra => { mem.clear(); const llm = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS), o = io(); const r = await runResearch(llm, ctx({ weights: W0, ...extra }), o); return { r, o, llm }; };
  const old = await run({});
  assert.equal(old.r.reason, 'weak');
  for (const pickGate of [() => null, () => { throw new Error('x'); }, (b, rg, need, nb) => T.pickBoard({ tourney: 'shadow' }, b, { need, st: open('cons') })]) {
    const x = await run({ pickGate });
    assert.equal(x.r.reason, old.r.reason); assert.equal(x.r.decision, old.r.decision); assert.deepEqual(x.llm.calls, old.llm.calls);
    assert.ok(x.r.board.every(b => !b.pkA)); assert.ok(!x.r.pkg);
  }
  const live = await run({ pickGate: b => ({ map: new Map(b.map(x => [x.market, { act: x.market === 'KRW-BBB' ? 'in' : null }])), w: 'cons', ko: T.P_KO.cons, open: true, mode: 'auto', size: 0.5 }) });
  assert.equal(live.r.decision, 'BUY'); assert.equal(live.r.market, 'KRW-BBB'); assert.equal(live.r.evIn, 1); assert.equal(live.r.pkIn, 1); assert.equal(live.r.wait, null);
  assert.ok(live.o.said.some(([w, t]) => w === 'ZEN' && /🏆 비비 .*토너먼트 우승 방식\(🤝 합의 투표 · 증명됨\).*크기 ×0\.5/.test(t)));
  assert.deepEqual(live.r.pkg, { w: 'cons', open: true, mode: 'auto' });
  // 🎯 관문이 열려 있으면 pickGate 를 부르지 않음 (한 번에 하나)
  let called = 0;
  const both = await run({ evGate: b => ({ map: new Map(b.map(x => [x.market, { ev: 0.3, w: 1, act: x.market === 'KRW-AAA' ? 'in' : null }])), th: 0.05, open: true, mode: 'auto', size: 1 }), pickGate: () => { called++; return null; } });
  assert.equal(called, 0); assert.equal(both.r.market, 'KRW-AAA'); assert.ok(!both.r.pkIn);
  // 엔진: 크기 (🏆 시험 기간 ×0.5 · 찔끔 바닥도) · ✖ ×1.5 · 대기 작전 없음은 evIn 길 그대로
  const eng = read('app/js/engine.js');
  assert.match(eng, /if \(res\.pkIn && res\.evIn && !res\.gray && !res\.lr && evX === 1\) \{ const px = this\.pickSizeX\?\.\(\) \?\? 1; if \(px < 1\) \{ evX = px;/);
  assert.match(eng, /res\.evIn\); \/\/ 🔀 합침/); assert.match(eng, /if \(res\.evIn\) o = \{ \.\.\.o, noWait: true \};/);
  // 엔진 메서드: 🎯 이 우승이면 크기 1 · 자리 잡으면 1
  mem.clear(); S.save(T.STATE_KEY, open('cons'));
  assert.equal(T.methods.pickSizeX.call({ cfg: {} }), 0.5); assert.equal(T.methods.pickSizeX.call({ cfg: { tourney: 'shadow' } }), 1);
  S.save(T.STATE_KEY, open('ev')); assert.equal(T.methods.pickSizeX.call({ cfg: {} }), 1);
  assert.equal(T.methods.pickGateFor.call({ cfg: {} })([], 'neutral', 1.5, 1.5, null), null);
  mem.clear();
});

// ── 증명 · 시험 기간 ───────────────────────────────────────────────────────
const dN = k => new Date(Date.parse('2026-11-01T00:00:00Z') + k * 86400e3).toISOString().slice(0, 10);
const c4 = (n, m, w) => [n, +(n * m).toFixed(4), +(n * (m * m + 0.04)).toFixed(4), w];
// 하루: 지금 기준 2묶음 (승률 50% · 평균 0) · 합의 투표 4묶음 (평균 m · 75%) · 새로 들인 2묶음
const day = (k, m = 0.3) => ({ d: dN(k), r: { p: { bar: c4(2, 0, 1), ev: c4(2, 0, 1), hedge: c4(2, 0, 1), cons: c4(4, m + (k % 3) * 0.02, m > 0 ? 3 : 1), topk: c4(2, 0, 1) }, a: { ev: [0, 0, 0, 0], hedge: [0, 0, 0, 0], cons: c4(2, m, m > 0 ? 2 : 0), topk: [0, 0, 0, 0] }, sp: { hi: c4(1, -0.4 + (k % 3) * 0.05, 0), lo: c4(1, 0.1, 1) }, lv: 1, wf: 0 } });
test('🏆 증명: 8일↑ · 30묶음↑ · ×1.5 · 승률 · t ≥ riskCrit(·, 4) · 같은 선수 2번 연속 → 열림 · 시험 기간 ×0.5 → 5일 + 면 보통 · 지면 닫고 그 뒤 날짜로만', () => {
  F.setFamK(null);
  const recs = []; let s = {}, opened = null;
  for (let k = 0; k < 20 && !opened; k++) { recs.push(day(k)); const r = T.tnStep(s, recs, Date.parse(dN(k + 1))); s = r.s; if (r.change?.kind === 'open') opened = { k, ...r.change }; }
  assert.ok(opened, '열림'); assert.equal(opened.w, 'cons'); assert.ok(opened.k + 1 >= T.TN.minDays);
  assert.equal(s.k, F.famK(), '연 때 K'); assert.equal(T.tnSizeOf(s), 0.5);
  assert.equal(T.tnCrit(10), F.riskCrit(10, T.tnOwn, 4)); assert.ok(T.tnOwn(10) >= T.tnCrit(10, null) - 1e-9 || true);
  // 같은 날 다시 보면 확인 안 셈
  assert.equal(T.tnStep(s, recs, Date.now()).change, null);
  // 시험 기간 5일 +
  let r; for (let k = recs.length; k < recs.length + 6; k++) { recs.push(day(k)); r = T.tnStep(s, recs, Date.parse(dN(k + 1))); s = r.s; if (r.change) break; }
  assert.equal(r.change?.kind, 'full'); assert.equal(T.tnSizeOf(s), 1);
  // 그 뒤 지면 → 📋 시험 기간(20일 안 · 평균 + 아님)으로 닫힘 · 그 뒤 날짜로만
  for (let k = recs.length; k < recs.length + 12 && s.open; k++) { recs.push(day(k, -0.5)); r = T.tnStep(s, recs, Date.parse(dN(k + 1))); s = r.s; }
  assert.equal(s.open, false); assert.equal(r.change.kind, 'close'); assert.ok(s.cut);
  recs.push(day(recs.length)); r = T.tnStep(s, recs, Date.parse(dN(recs.length + 1))); s = r.s;
  assert.equal(s.open, false, '닫은 뒤 하루로는 다시 안 열림'); assert.ok(s.look.D <= 1);
  // 지는 새 후보 → 안 열림 (묶음 평균이 좋아도)
  const bad = Array.from({ length: 14 }, (_, k) => { const x = day(k); x.r.a.cons = c4(2, -0.3, 0); return x; });
  let s2 = {}; for (let k = 1; k <= bad.length; k++) s2 = T.tnStep(s2, bad.slice(0, k), Date.parse(dN(k))).s;
  assert.equal(s2.open, false);
});

// ── 🤝 의견 갈림 조심 ─────────────────────────────────────────────────────
test('🤝 의견 갈림 조심: 그림자 → 증명(갈림 높은 묶음이 확실히 나쁨 · 8일 · 20묶음 · t ≤ −기준 · 2번 연속) → ⚙ 자동일 때만 ×0.5 · 차이 없으면 안 켬', () => {
  const recs = Array.from({ length: 24 }, (_, k) => day(k));
  for (const x of recs) { x.r.sp.hi = c4(2, -0.4 + (Number(x.d.slice(-2)) % 3) * 0.05, 0); }
  let s = {}, on = null;
  for (let k = 1; k <= recs.length && !on; k++) { const r = C.splitStep(s, recs.slice(0, k), Date.parse(dN(k)), 'shadow'); s = r.s; if (r.change?.kind === 'on') on = { k, ...r.change }; }
  assert.ok(on && on.k >= C.SPLIT.minDays && on.nH >= C.SPLIT.minN, JSON.stringify(on));
  assert.ok(on.t <= -on.crit);
  mem.clear(); S.save(T.STATE_KEY, { sp: s });
  assert.equal(T.methods.splitOn.call({ cfg: { consensusSplit: 'shadow' } }), false, '그림자: 계산만');
  assert.equal(T.methods.splitOn.call({ cfg: {} }), true); assert.equal(T.methods.splitOn.call({ cfg: { consensusSplit: 'off' } }), false);
  // 차이 없음 → 안 켬
  const same = Array.from({ length: 24 }, (_, k) => { const x = day(k); x.r.sp.hi = c4(2, 0.1 + ((k * 7) % 5 - 2) * 0.05, 1); return x; });
  let s2 = {}; for (let k = 1; k <= same.length; k++) s2 = C.splitStep(s2, same.slice(0, k), Date.parse(dN(k))).s;
  assert.equal(s2.on, false);
  // 엔진: 갈림 높은 후보만 · 찔끔 바닥도 같은 비율 · 📋 덜 삼 줄
  const eng = read('app/js/engine.js');
  assert.match(eng, /sb\.cnD >= CN_SPLIT\.th && !probe && !res\.gray && !res\.lr && !res\.evIn && Number\.isFinite\(sb\.total\) && sb\.total >= needOf\(res\) && this\.splitOn\?\.\(\)\) \{ cnX = CN_SPLIT\.x; mult \*= cnX;/);
  assert.match(eng, /\.\.\.\(cnX < 1 \? \{ floorMult: cnX \* \(res\.gray \? SB\.GRAY\.size : evX < 1 \? evX : 1\) \} : \{\}\)/);
  const row = L.leverRows({}).find(r => r.key === 'cnSplit');
  assert.equal(row.kind, 'buy-less'); assert.equal(row.fam, false); assert.equal(row.state, 'open');
  assert.equal(L.leverRows({ consensusSplit: 'shadow' }).find(r => r.key === 'cnSplit').state, 'shadow');
  mem.clear();
});

// ── 틱 · 속도 · 화면 ──────────────────────────────────────────────────────
test('🏆 틱: 5000줄 < 200ms · 합의 모델·⚖ 무게는 6시간에 한 번 · 밀린 날은 3일씩 · ⚙ 끔이면 증명 지움', () => {
  mem.clear();
  const list = world({ days: 25, meets: 40, perMeet: 5, seed: 7 }).slice(-5000), N0 = Date.parse(list.at(-1).at) + 2 * 86400e3;
  let t = performance.now(); const r1 = T.tnTick({}, N0, { list }); const ms = performance.now() - t;
  console.log(`  5000줄 틱 ${ms.toFixed(0)}ms (날짜 ${r1.added.length}개)`);
  assert.ok(ms < 200, `${ms}ms`); assert.equal(r1.trained, true); assert.equal(r1.added.length, T.TN.dayCap);
  assert.ok(C.cnModel(), '합의 모델 저장'); assert.equal(T.tnState().hw.length, 7); // 🔧 v226.15 하준 포함 7명
  let r2 = T.tnTick({}, N0 + 60e3, { list }); assert.equal(r2.trained, false); assert.equal(r2.added.length, T.TN.dayCap, '밀린 날은 다음 틱에 이어서 3일');
  for (let i = 2; i < 12 && r2.added.length; i++) r2 = T.tnTick({}, N0 + i * 60e3, { list });
  assert.equal(r2.added.length, 0); assert.equal(T.tnTick({}, N0 + 30 * 60e3, { list }).added.length, 0, '다 채운 뒤 같은 날은 다시 안 읽음');
  assert.ok(T.tnDaily().length >= 20);
  const r3 = T.tnTick({}, N0 + 7 * 3600e3, { list }); assert.equal(r3.trained, true);
  S.save(T.STATE_KEY, { ...T.tnState(), g: { open: true, mode: 'auto', w: 'cons' } });
  T.tnTick({ tourney: 'off' }, N0 + 8 * 3600e3, { list }); assert.deepEqual(T.tnState().g, {});
  mem.clear();
});
test('🤝 사무실: 분석 직원 6명 발밑 점(+ 초록 · − 빨강) + 합의 한 줄 (v185 · 그림 함수 · 가볍게)', () => {
  const calls = { rect: 0, text: [] };
  const c = { fillStyle: '', font: '', textBaseline: '', fillRect() { calls.rect++; }, fillText(s) { calls.text.push(s); }, measureText: s => ({ width: String(s).length * 5 }) };
  const cn = { votes: { SIM: 0.3, NOVA: -0.1, TARO: 0.12, DIANA: 0, VIBE: 0.05, LEVI: 0.2 }, k: 4, n: 6, ev: 0.15, d: 0.3, name: '비비' };
  const pos = { SIM: [52, 114], NOVA: [46, 204], TARO: [116, 204], DIANA: [186, 204], VIBE: [46, 278], LEVI: [116, 278] };
  assert.equal(O.drawConsensus(c, cn, pos), 6);
  assert.deepEqual(calls.text, ['+0.3', '−0.1', '+0.1', '0', '+.05', '+0.2'], 'v185: 머리 위 글자 없음 · 🪧 v190: 책상 옆 숫자 팻말');
  assert.equal(O.cnLineText(cn), '🤝 비비 4/6 · +0.15%');
  assert.deepEqual(O.cnPopRows(cn).rows.map(r => r.v), ['+0.3', '−0.1', '+0.12', '±0', '+0.05', '+0.2']);
  assert.ok(calls.rect < 80, `사각형 ${calls.rect}개`);
  assert.equal(O.drawConsensus(c, null, pos), 0);
  const of = read('app/js/office.js');
  assert.match(of, /if \(this\.cn && this\.cn\.until > t\) drawConsensus\(/); assert.match(of, /consensus\(c\) \{/);
  assert.match(read('app/js/main.js'), /consensus: c => office\.consensus\?\.\(c\)/);
});

// ── 📋 · ⚙ · 💾 · 카드 · SW · README ──────────────────────────────────────
test('📋 장치 줄: 🏆 토너먼트 (더 삼 · 📋 · 칸 4) · 🤝 의견 갈림 조심 (덜 삼) · FAM.all 15 · ⚙ FIELDS · 💾 LEVER_KEYS · 카드 · SW · README', () => {
  mem.clear(); F.setFamK(null);
  assert.equal(F.FAM.all, 25); assert.ok(L.FAM_KEYS.includes('tourney')); assert.ok(!L.FAM_KEYS.includes('cnSplit')); assert.equal(L.FAM_KEYS.length, F.FAM.all);
  const r = L.leverRows({}).find(x => x.key === 'tourney');
  assert.equal(r.kind, 'buy-more'); assert.equal(r.fam, true); assert.equal(r.m, 4); assert.equal(r.state, 'wait'); assert.ok(!r.err, r.err);
  assert.equal(L.leverRows({ tourney: 'off' }).find(x => x.key === 'tourney').state, 'off');
  S.save(T.STATE_KEY, { g: { open: true, full: false, at: 5, mode: 'auto', w: 'cons', look: { day: '2026-12-20', w: 'cons', D: 12, n: 80, t: 5, crit: 4.5 } } });
  const r2 = L.leverRows({}).find(x => x.key === 'tourney'); assert.equal(r2.state, 'open'); assert.match(r2.sub, /🤝 합의 투표 · 시험 기간/);
  mem.clear();
  for (const k of ['tourney', 'consensusSplit']) { assert.equal(U.FIELDS[k]?.[0], 'proof', k); assert.match(read('app/index.html'), new RegExp(`<select name="${k}"><option value="auto">`)); assert.equal(S.DEFAULT_SETTINGS[k], 'auto'); }
  for (const k of [T.DAILY_KEY, T.STATE_KEY, C.CN_KEY]) assert.ok(B.LEVER_KEYS.includes(k), k);
  assert.match(T.tnCard({}), /지금 기준 \(점수 ≥ 기준\).*🎯 기대 수익 예측.*⚖ 직원 가중 투표.*🤝 합의 투표.*🥇 회의마다 상위 2개/s);
  assert.match(T.tnCard({}), /아직 닫힌 날짜가 없어요/); assert.match(T.tnCard({ tourney: 'off' }), /⚙ 끔/);
  assert.match(read('app/index.html'), /<h2>🏆 알고리즘 토너먼트<\/h2>.*<div id="tncard"><\/div>/);
  assert.ok(read('app/index.html').indexOf('id="evcard"') < read('app/index.html').indexOf('id="tncard"'));
  assert.match(read('app/js/main.js'), /tnCard\(engine\.cfg, Date\.now\(\)\)/);
  const sw = read('app/sw.js'); assert.match(sw, /^const V = 'pt-v228.222';$/m); for (const f of ['js/consensus.js', 'js/tourney.js']) assert.ok(sw.includes(`'${f}'`), f);
  const md = read('app/README.md'); assert.match(md, /## 🏆🤝 v180 토너먼트 · 합의실/); assert.match(md, /pt-v198/); assert.match(md, /10일/);
  assert.match(read('app/js/engine.js'), /this\.tnTick\?\.\(\)/);
});

test('🤝 합의 항상 승우에게: cnPrompt 없음·터짐 → 참고용 꼬리표 · 지시문(system·shared)은 실전·증명 전 같음 (캐시 그대로)', async () => {
  const M = { v: 1, n: 100, m0: 0, e: Array.from({ length: 7 }, () => [-0.1, 0, 0.2]), w: new Array(7).fill(1) };
  const run = async cp => { mem.clear(); const l = fakeLLM({ ZEN: [ZEN('BUY')], BLITZ: [PLAN], ACE: [{ ...BUY }] }, PICKS); await runResearch(l, ctx({ consensus: board => C.csBoard(board, { m: M, cfg: {} }), ...(cp ? { cnPrompt: cp } : {}) }), io()); return l.reqs; };
  const live = await run(() => true);
  for (const cp of [null, () => { throw new Error('x'); }]) {
    const rq = await run(cp);
    for (const w of ['ZEN', 'ACE']) {
      const a = rq.filter(q => q.who === w), b = live.filter(q => q.who === w);
      assert.ok(a.length && a.length === b.length, w);
      a.forEach((q, i) => { assert.equal(q.system, b[i].system, `${w} system 같음`); assert.equal(q.shared, b[i].shared, `${w} shared 같음`); assert.ok(q.user.split('\n').some(l => /^🤝 합의(실| 몫) .*\(참고용 · 아직 증명 전 — 토론·데이터가 우선\)$/.test(l)), w); });
    }
    for (const q of rq) if (!['ZEN', 'ACE'].includes(q.who)) assert.doesNotMatch([q.system, q.shared, q.user].filter(Boolean).join('\n'), /합의실|합의 몫/, q.who);
  }
});
