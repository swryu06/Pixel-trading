// 🗣🐘📊🪧 v190: 토론 바닥 · 큰 코인 11개 · 차트 특징 (여러 봉 방향 · 지지·저항 · 그림자 → 증명) · 책상 옆 합의 팻말 · 말풍선 두 줄
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const O = await import('../../app/js/opendebate.js');
const G = await import('../../app/js/biglane.js');
const C = await import('../../app/js/chartfeat.js');
const L = await import('../../app/js/levers.js');
const F = await import('../../app/js/famcrit.js');
const B = await import('../../app/js/backup.js');
const U = await import('../../app/js/settingsui.js');
const OF = await import('../../app/js/office.js');
const { runResearch } = await import('../../app/js/agents.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

// ── 회의 도구 (v188 과 같은 모양) ──────────────────────────────────────────
const pick = (m, name, price, cf) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: null, book: null, ...(cf ? { cf } : {}) });
const PICKS = [pick('KRW-AAA', '에이', 1000), pick('KRW-BBB', '비비', 2000), pick('KRW-CCC', '씨씨', 3000), pick('KRW-DDD', '디디', 4000), pick('KRW-EEE', '이이', 5000)];
function fakeLLM(sc, picks = PICKS) {
  const calls = [], reqs = [];
  return { calls, reqs, async ask(q) {
    const { who } = q; calls.push(who); reqs.push(q);
    const items = picks.map((p, i) => ({ market: p.market, score: sc[i] ?? 0, view: '보통', evidence: ['근거 1'] }));
    let j;
    if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
    else if (who === 'BULL' || who === 'BEAR') return { text: `${who} 의견`, json: null };
    else j = who === 'ZEN' ? { verdict: 'HOLD', conviction: 60, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: ['downtrend'], risk_evidence: 'x' } : who === 'ACE' ? { decision: 'HOLD', confidence: 40, summary: '관망' } : { stop_price: 980, target_price: 1030, size_pct: 50, rationale: '', summary: '계획' };
    return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
  } };
}
const Wt = w => ({ ...Object.fromEntries(['DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'].map(a => [a, { n: 20, w: 0 }])), TARO: { n: 20, w } });
const cfg0 = o => ({ ...S.DEFAULT_SETTINGS, stfPlan: 'off', codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 2, zenCheck: false, ...o });
const ctx = (extra = {}, cfg = {}, picks = PICKS) => ({
  cfg: cfg0(cfg), snap: { picks: picks.map(p => ({ ...p, ticker: { ...p.ticker } })), market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
  window: '21:00', minutesLeft: 150, today: '2026-12-22', weights: Wt(0.45), agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  needConf: 65, ...extra,
});
const OD = (extra = {}) => ({ openDebate: true, odMemo: {}, ...extra });
const io = () => { const said = []; return { said, busy() {}, say: (a, t) => said.push([a, t]), note() {}, recall: () => [], consensus() {} }; };
const judged = llm => llm.calls.filter(w => w === 'ZEN').length;
const NEG = [-2, -1.5, -1, -0.5, -0.2]; // 합계 모두 < 0

// ── ① 🗣 토론 바닥 ─────────────────────────────────────────────────────────
test('🗣 바닥 (순수): 점수 > 0 또는 합의 4/6↑ · 합의 없으면 점수만 · 메모 글', () => {
  assert.equal(O.OPEN.floorK, 4);
  assert.equal(O.odFloor({ total: 0.01 }), true);
  assert.equal(O.odFloor({ total: 0 }), false, '0 은 바닥 밑');
  assert.equal(O.odFloor({ total: -1, cnK: 4 }), true);
  assert.equal(O.odFloor({ total: -1, cnK: 3 }), false);
  assert.equal(O.odFloor({ total: -1 }), false, '합의 없음 → 점수만');
  assert.equal(O.odFloor(null), false);
  assert.equal(O.floorNote({ total: -1, cnK: 2 }), '토론 안 함: 점수 ≤ 0 · 합의 2/6');
  assert.equal(O.floorNote({ total: -1 }), '토론 안 함: 점수 ≤ 0 · 합의 —/6');
});

test('🗣 바닥: 모두 점수 ≤ 0 · 합의 없음 → 토론 없이 관망 (weak · 도현·강혁 0번 · 합의 장면 관망) · og 표시는 그대로', async () => {
  mem.clear();
  const llm = fakeLLM(NEG), o = io(), shows = []; o.consensus = c => shows.push(c);
  const r = await runResearch(llm, ctx(OD({ consensus: b => new Map(b.map(x => [x.market, { ev: -0.1, k: 2, d: 0.4 }])) })), o);
  assert.equal(r.decision, 'HOLD'); assert.equal(r.reason, 'weak');
  assert.equal(judged(llm), 0); assert.equal(llm.calls.filter(w => w === 'BULL').length, 0);
  for (const b of r.board.filter(x => !x.ai0)) { assert.ok(b.total <= 0); assert.equal(b.od, 1); assert.ok(b.og === 0 || b.og === 1); assert.ok(!b.dj); assert.equal(r.notes[b.market], '토론 안 함: 점수 ≤ 0 · 합의 2/6'); }
  assert.ok(o.said.some(([a, t]) => a === 'ZEN' && /🗣 토론 바닥/.test(t) && /토론 없이 관망/.test(t)), o.said.map(x => x[1]).join('\n'));
  assert.equal(shows.at(-1)?.tag, '관망');
});

test('🗣 바닥: 점수 ≤ 0 이어도 합의 4/6↑ 후보는 토론 · 바닥 밑 후보는 메모만 (dj 없음)', async () => {
  mem.clear();
  const llm = fakeLLM(NEG), o = io();
  const cn = new Map([['KRW-CCC', { ev: 0.05, k: 4, d: 0.5 }], ['KRW-AAA', { ev: -0.2, k: 3, d: 0.3 }]]);
  const r = await runResearch(llm, ctx(OD({ consensus: () => cn })), o);
  assert.equal(judged(llm), 1);
  assert.equal(r.market, 'KRW-CCC'); assert.equal(r.od, 1);
  assert.deepEqual(r.board.filter(b => b.dj).map(b => b.market), ['KRW-CCC']);
  assert.equal(r.notes['KRW-AAA'], '토론 안 함: 점수 ≤ 0 · 합의 3/6');
  assert.equal(r.notes['KRW-DDD'], '토론 안 함: 점수 ≤ 0 · 합의 —/6');
});

test('🗣 바닥: 점수 > 0 후보만 토론 (섞인 판) · ⚙ 끔은 예전 그대로 (바닥 안 봄)', async () => {
  mem.clear();
  const llm = fakeLLM([1, -1, 0.5, -0.5, -2]), r = await runResearch(llm, ctx(OD()), io());
  assert.deepEqual([r, ...r.others].map(x => x.market).sort(), ['KRW-AAA', 'KRW-CCC']);
  assert.match(r.notes['KRW-BBB'], /^토론 안 함: 점수 ≤ 0/);
  // ⚙ 끔 (엔진 표시 없음): 기준 아래 → 예전처럼 관망 · 바닥 메모 없음
  const l2 = fakeLLM(NEG), r2 = await runResearch(l2, ctx({}, { openDebate: false }), io());
  assert.equal(r2.reason, 'weak'); assert.equal(judged(l2), 0);
  assert.ok(Object.values(r2.notes).every(t => !/토론 안 함: 점수 ≤ 0/.test(t)));
  assert.ok(r2.board.every(b => !b.od));
});

// ── ② 🐘 큰 코인 11개 ───────────────────────────────────────────────────────
test('🐘 큰 코인 11개 · 규칙 버전 그대로 (예전 기록 유지) · 한 틱 직접 받기 3개 · 빗썸에 없는 코인 6시간 쉼', async () => {
  assert.deepEqual([...G.BIG_COINS], ['KRW-BTC', 'KRW-ETH', 'KRW-XRP', 'KRW-SOL', 'KRW-DOGE', 'KRW-ADA', 'KRW-TRX', 'KRW-LINK', 'KRW-AVAX', 'KRW-BCH', 'KRW-SUI']);
  assert.equal(G.BIG_V, 2, '증명 처음부터 아님');
  assert.equal(G.BIG.fetchPer, 3); assert.equal(G.BIG.missH, 6);
  assert.match(L.LEVERS.find(l => l.key === 'bigLane').eff, /큰 코인 11개/);
  mem.clear(); G._resetBigCache();
  const calls = [];
  const e = { ...G.methods, cfg: { bigLane: 'shadow', feePct: 0.04, slippagePct: 0.05 }, ph: () => ({ phase: 'trade', minutesLeft: 400 }), log() {}, ui: { say() {} }, names: {},
    api: { candles: async (m, u) => { calls.push(`${m}:${u}`); if (m === 'KRW-ETH') return []; if (m === 'KRW-XRP') { const x = new Error('빗썸 오류 404'); x.kind = 'api'; x.status = 404; throw x; } return [{ candle_date_time_kst: '2026-01-01T00:00:00', opening_price: 1, high_price: 1, low_price: 1, trade_price: 1, candle_acc_trade_volume: 1 }]; }, ticker: async () => [] } };
  const t = Date.now();
  await e.bigWatch(t);
  assert.deepEqual(calls, ['KRW-BTC:60', 'KRW-BTC:15', 'KRW-ETH:60', 'KRW-XRP:60'], 'ETH 빈 봉 → 15분봉 안 받음 · XRP 404');
  assert.ok(e.bigMissAt['KRW-ETH'] === t && e.bigMissAt['KRW-XRP'] === t);
  calls.length = 0; await e.bigWatch(t + 31 * 60e3);
  assert.ok(!calls.some(c => /ETH|XRP/.test(c)), '6시간 안은 안 받음');
  calls.length = 0; await e.bigWatch(t + 7 * 3600e3);
  assert.ok(calls.includes('KRW-ETH:60'), '6시간 뒤 다시 봄');
  // 네트워크 오류는 쉬지 않음
  const f = { ...e, bigMissAt: {}, bigGotAt: {}, bigSeenAt: {}, api: { candles: async () => { const x = new Error('net'); x.kind = 'network'; throw x; } } };
  await f.bigWatch(t); assert.deepEqual(f.bigMissAt, {});
});

// ── ③ 📊 차트 특징 ─────────────────────────────────────────────────────────
const KST = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; }
// 봉 (오래된 것 → 최근) · 마지막 봉 시작 = end − unit (만들어지는 봉 하나 포함)
function walk(unit, n, end, seed, drift = 0) {
  const r = rng(seed), out = []; let p = 1000;
  const t0 = Math.floor(end / (unit * 60e3)) * unit * 60e3 - (n - 1) * unit * 60e3;
  for (let i = 0; i < n; i++) { const o = p; p = p * (1 + drift + (r() - 0.5) * 0.01); const hi = Math.max(o, p) * (1 + r() * 0.003), lo = Math.min(o, p) * (1 - r() * 0.003); out.push({ t: KST(t0 + i * unit * 60e3), open: o, high: hi, low: lo, close: p }); }
  return out;
}
const END = Date.parse('2026-12-22T05:07:00Z');

test('📊 여러 봉 방향: EMA20/50 · 4시간은 다 찬 묶음만 · −3~+3', () => {
  const up = Array.from({ length: 60 }, (_, i) => ({ close: 100 + i })), dn = Array.from({ length: 60 }, (_, i) => ({ close: 200 - i }));
  assert.equal(C.tfDir(up), 1); assert.equal(C.tfDir(dn), -1); assert.equal(C.tfDir(up.slice(0, 20)), null);
  assert.equal(C.tfDir(up.slice(0, 30)), 1, '봉 21~50개: 종가 > EMA20 · EMA20 오름');
  const c60 = walk(60, 13, END, 1);
  const g = C.agg4h(c60);
  for (const b of g) assert.equal(((Date.parse(b.t + '+09:00') + 9 * 3600e3) / 3600e3) % 4, 0, '한국 0·4·8… 시 시작');
  assert.ok(g.length >= 2 && g.length <= 3);
  // 묶음 하나에 봉이 빠지면 그 묶음은 버림
  const k0 = g.length; assert.equal(C.agg4h(c60.filter((_, i) => i !== c60.length - 6)).length, k0 - 1);
  const c = C.cfOf(walk(15, 200, END, 2, 0.002), walk(60, 120, END, 3, 0.004), END);
  assert.equal(c.mtf, 3); assert.deepEqual(c.d, [1, 1, 1]);
  const d = C.cfOf(walk(15, 200, END, 2, -0.002), walk(60, 120, END, 3, -0.004), END);
  assert.equal(d.mtf, -3);
});

test('📊 지지·저항: 확인된 꼭지만 (오른쪽 3봉) · 0.5 ATR 안 꼭지는 한 줄 · ATR 단위 거리 · 근처 표시', () => {
  const bar = (h, l, c) => ({ high: h, low: l, close: c ?? (h + l) / 2 });
  const cs = [bar(10, 9), bar(11, 10), bar(12, 11), bar(15, 14), bar(12, 11), bar(11, 10), bar(10, 9), bar(11, 10), bar(13, 12)];
  assert.deepEqual(C.pivots(cs).hi, [15], '확인됨 (오른쪽 3봉 다 있음)');
  assert.deepEqual(C.pivots(cs.slice(0, 6)).hi, [], '오른쪽 봉이 2개뿐 → 아직 꼭지 아님 (엿보기 없음)');
  assert.deepEqual(C.pivots(cs).lo, [], '저점 9 (6번째) 는 오른쪽 봉이 2개뿐');
  assert.deepEqual(C.pivots([...cs, bar(14, 13), bar(15, 14)]).lo, [9]);
  assert.deepEqual(C.levels([10, 10.2, 13, 13.1, 20], 0.5), [10.1, 13.05, 20]);
  const f = C.cfFlags({ mtf: 3, sr: { r: 0.4, s: 0.6 } });
  assert.deepEqual([f.up, f.nR, f.nS], [true, true, false]);
  assert.deepEqual(C.cfRec({ mtf: 1, d: [1, 0, 0], r: 0.4, s: null }), { mtf: 1, sr: { r: 0.4, s: null } });
  assert.deepEqual(C.cfRec(null), {});
  assert.equal(C.cfAdj({ mtf: 3, r: 0.3, s: 0.2 }, { up: true, nR: true, nS: true }), 0.2, '+0.3 −0.3 +0.2');
  assert.equal(C.cfAdj({ mtf: 3, r: 0.3, s: 0.2 }, { up: true }), 0.3, '증명된 칸만');
  assert.equal(C.cfAdj({ mtf: 2, r: 3, s: 3 }, { up: true, nR: true, nS: true }), 0);
  assert.equal(C.cfAdj({ mtf: 3 }, null), 0);
  assert.deepEqual(C.CF.adj, { up: 0.3, nR: -0.3, nS: 0.2 });
  assert.match(C.cfLine({ mtf: 3, sr: { r: 0.4, s: 1.2 } }), /봉 방향 \+3 \(다 오름\) · 저항 0.4 ATR 위 ⚠ · 지지 1.2 ATR 아래/);
});

test('🔭 엿보기 검사: 결정 시각에 자른 봉 · 뒤 봉을 붙인 봉 · 만들어지는 봉을 바꾼 봉 → 특징이 똑같음 (닫힌 봉 · 확인된 꼭지만)', () => {
  const A15 = walk(15, 400, END + 2 * 86400e3, 11), A60 = walk(60, 200, END + 2 * 86400e3, 12);
  let n = 0, diffFuture = 0;
  for (let j = 0; j < 40; j++) {
    const T = END - 86400e3 + j * 47 * 60e3 + 13 * 60e3; // 봉 경계가 아닌 시각도 섞음
    const st = b => Date.parse(b.t + '+09:00');
    const full = C.cfOf(A15, A60, T);
    const cut15 = A15.filter(b => st(b) < T), cut60 = A60.filter(b => st(b) < T);
    assert.deepEqual(C.cfOf(cut15, cut60, T), full, `자른 봉 ${j}`);
    // 만들어지는 봉(지금 시각이 안에 있는 봉)을 마구 바꿔도 같음
    const wild = a => a.map(b => (st(b) < T && st(b) + (a === cut15 ? 15 : 60) * 60e3 > T ? { ...b, high: b.high * 3, low: b.low / 3, close: b.close * 2 } : b));
    assert.deepEqual(C.cfOf(wild(cut15), wild(cut60), T), full, `만들어지는 봉 ${j}`);
    // 검사가 진짜 잡는지: 미래 봉까지 닫힌 봉처럼 쓰면 대개 달라짐
    const leak = C.cfOf(A15, A60, T + 6 * 3600e3);
    if (JSON.stringify(leak) !== JSON.stringify(full)) diffFuture++;
    n++;
  }
  assert.equal(n, 40); assert.ok(diffFuture >= 30, `미래를 쓰면 달라짐 ${diffFuture}/40`);
  // 확인 안 된 꼭지를 쓰는 계산(오른쪽 봉 없이)은 잡힘
  const leakyPiv = cs => { const hi = []; for (let i = 3; i < cs.length; i++) if (cs.slice(i - 3, i).every(x => x.high < cs[i].high) && cs.slice(i + 1, i + 4).every(x => x.high <= cs[i].high)) hi.push(cs[i].high); return hi; };
  let caught = 0;
  for (let j = 0; j < 30; j++) { const k = 60 + j * 3, a = A60.slice(0, k), b = A60.slice(0, k + 3); const x = leakyPiv(a), y = leakyPiv(b).filter(v => x.includes(v) || false); if (x.length !== y.length) caught++; assert.deepEqual(C.pivots(a).hi, C.pivots(b).hi.slice(0, C.pivots(a).hi.length)); }
  assert.ok(caught > 0, '오른쪽 봉 없이 꼭지를 정하면 나중 봉에 따라 바뀜');
});

// 증명용 예측 기록: days 일 · 하루 cnt 줄 · flag 줄은 +eff
const D0 = Date.parse('2026-11-01T03:00:00Z');
function recs(days, cnt, mk) { const out = []; for (let d = 0; d < days; d++) for (let i = 0; i < cnt; i++) { const at = D0 + d * 86400e3 + i * 61 * 60e3; out.push({ at: new Date(at).toISOString(), src: 'TEAM', market: `KRW-C${i}`, total: 1, ...mk(d, i) }); } return out; }
test('📊 증명 (순수): 하루 묶음 · 날짜 차이 t · 8일↑ · 표시 줄 20개↑ · up/nS 는 표시 줄 평균 + · nR 은 아래쪽 · 2번 연속 → 켬 · 풀리면 끔', () => {
  F.setFamK(null);
  const good = recs(12, 6, (d, i) => (i < 3 ? { mtf: 3, sr: { r: 3, s: 3 }, xr: 0.5 + (((d * 7 + i * 3) % 5) - 2) * 0.05 } : { mtf: 0, sr: { r: 0.2, s: 3 }, xr: -0.1 + (((d * 5 + i) % 5) - 2) * 0.05 }));
  const R = C.cfRows(good, '2026-12-01');
  assert.equal(R.length, 72);
  const up = C.cfProof(R, 'up'), nR = C.cfProof(R, 'nR'), nS = C.cfProof(R, 'nS');
  assert.ok(up.ok, JSON.stringify(up)); assert.ok(up.t >= up.crit && up.n >= 20 && up.B === 12);
  assert.ok(nR.ok, JSON.stringify(nR)); assert.ok(nR.t <= -nR.crit);
  assert.ok(!nS.ok, '지지 근처 줄 없음');
  assert.ok(!C.cfProof(C.cfRows(good.slice(0, 6 * 7), '2026-12-01'), 'up').ok, '7일 → 모자람');
  // ai0 · 특징 없는 줄 · 채점 전 · 그날 줄은 안 셈
  assert.equal(C.cfRows([{ at: good[0].at, src: 'TEAM', ai0: 1, market: 'X', mtf: 3, xr: 1 }, { at: good[0].at, src: 'TEAM', market: 'X', xr: 1 }, { at: good[0].at, src: 'TEAM', market: 'X', mtf: 3, xr: null }]).length, 0);
  assert.equal(C.cfRows(good, '2026-11-05').length, 4 * 6);
  // 2번 연속
  let { s, changes } = C.cfStep({}, R, '2026-12-01', 1);
  assert.equal(changes.length, 0); assert.equal(s.up.up, 1);
  ({ s, changes } = C.cfStep(s, R, '2026-12-01', 2)); assert.equal(changes.length, 0, '같은 날 두 번은 안 셈');
  ({ s, changes } = C.cfStep(s, R, '2026-12-02', 3));
  assert.deepEqual(changes.map(c => [c.kind, c.key]).sort(), [['on', 'nR'], ['on', 'up']]);
  assert.equal(s.up.on, true); assert.equal(s.up.k, F.famK()); assert.equal(s.nR.k, null, '덜 사는 칸은 K 안 씀');
  // 증명이 풀리면 끔 · cut
  const bad = recs(12, 6, () => ({ mtf: 3, sr: { r: 3, s: 3 }, xr: 0.1 }));
  ({ s, changes } = C.cfStep(s, C.cfRows(bad, '2026-12-01'), '2026-12-03', 4));
  assert.deepEqual(changes.filter(c => c.kind === 'off').map(c => c.key).sort(), ['nR', 'up']);
  assert.equal(s.up.cut, '2026-12-02');
});

test('📊 틱 · ⚙: 하루 한 번 · 끔 → 지움 (cut 남김) · 켜진 칸은 ⚙ 자동일 때만 씀 · 그림자는 기록만', () => {
  mem.clear();
  const good = recs(12, 6, (d, i) => (i < 3 ? { mtf: 3, xr: 0.5 + (((d + i) % 3) - 1) * 0.05 } : { mtf: 1, xr: -0.1 + (((d * 3 + i) % 3) - 1) * 0.05 }));
  const t1 = Date.parse('2026-12-01T03:00:00Z');
  assert.equal(C.cfTick({}, t1, { list: good }).changes.length, 0);
  assert.equal(C.cfTick({}, t1 + 3600e3, { list: good }), null, '하루 한 번');
  const r = C.cfTick({}, t1 + 86400e3, { list: good });
  assert.deepEqual(r.changes.map(c => c.key), ['up']);
  assert.match(C.cfText(r.changes[0]), /여러 봉 오름 맞음' 증명/);
  assert.deepEqual(C.cfOn({}), { up: true, nR: false, nS: false });
  assert.equal(C.cfOn({ chartFeat: 'shadow' }), null);
  const row = L.leverRows({}).find(x => x.key === 'chartFeat');
  assert.equal(row.state, 'open'); assert.equal(row.kind, 'buy-more'); assert.equal(row.fam, true); assert.equal(row.m, 2); assert.equal(row.whoKo, '시완');
  assert.equal(L.leverRows({ chartFeat: 'shadow' }).find(x => x.key === 'chartFeat').state, 'shadow');
  C.cfTick({ chartFeat: 'off' }, t1 + 2 * 86400e3, { list: good });
  assert.equal(C.cfState().up?.on, undefined); assert.equal(C.cfOn({}), null);
  assert.equal(L.leverRows({ chartFeat: 'off' }).find(x => x.key === 'chartFeat').state, 'off');
  // 엔진 메서드
  const e = { ...C.methods, cfg: {} };
  assert.deepEqual(e.cfFor()(), { rec: true, on: null });
  e.cfg.chartFeat = 'off'; assert.equal(e.cfFor()(), null);
});

test('📊 회의: 점수판 줄에 mtf · sr 기록 (그림자 · 합계 그대로) · 켜진 칸만 합계 조정 cfA · ⚙ 끔 → 기록 없음', async () => {
  mem.clear();
  const P = [pick('KRW-AAA', '에이', 1000, { mtf: 3, d: [1, 1, 1], r: 2, s: 0.3 }), pick('KRW-BBB', '비비', 2000, { mtf: -1, d: [-1, 0, 0], r: 0.2, s: null }), pick('KRW-CCC', '씨씨', 3000)];
  const sh = await runResearch(fakeLLM([1, 1, 1], P), ctx({ chartFeat: () => ({ rec: true, on: null }) }, {}, P), io());
  const a = sh.board.find(b => b.market === 'KRW-AAA'), b0 = sh.board.find(b => b.market === 'KRW-BBB'), c0 = sh.board.find(b => b.market === 'KRW-CCC');
  assert.equal(a.mtf, 3); assert.deepEqual(a.sr, { r: 2, s: 0.3 }); assert.deepEqual(b0.sr, { r: 0.2, s: null });
  assert.equal(c0.mtf, undefined); assert.ok(!a.cfA);
  assert.equal(a.total, c0.total, '그림자: 합계 그대로');
  const on = await runResearch(fakeLLM([1, 1, 1], P), ctx({ chartFeat: () => ({ rec: true, on: { up: true, nR: true, nS: true } }) }, {}, P), io());
  const a2 = on.board.find(b => b.market === 'KRW-AAA'), b2 = on.board.find(b => b.market === 'KRW-BBB'), c2 = on.board.find(b => b.market === 'KRW-CCC');
  assert.equal(a2.cfA, 0.5); assert.equal(+(a2.total - c2.total).toFixed(2), 0.5, '+0.3 + 0.2');
  assert.equal(b2.cfA, -0.3); assert.equal(+(b2.total - c2.total).toFixed(2), -0.3);
  const off = await runResearch(fakeLLM([1, 1, 1], P), ctx({}, {}, P), io());
  assert.ok(off.board.every(b => b.mtf === undefined && !b.sr && !b.cfA));
  // 엔진: 점수판 기록 · 회의 ctx · 틱 · 스캔 (받은 봉 · 요청 0)
  const eng = read('app/js/engine.js');
  assert.match(eng, /\.\.\.\(Number\.isFinite\(b\.mtf\) \? \{ mtf: b\.mtf \} : \{\}\), \.\.\.\(b\.sr \? \{ sr: b\.sr \} : \{\}\), \.\.\.\(b\.cfA \? \{ cfA: b\.cfA, cfT: preCnb\(b\) \} : \{\}\)/);
  assert.match(eng, /chartFeat: this\.cfFor\?\.\(\) \|\| null/); assert.match(eng, /this\.cfTick\?\.\(\)/); assert.match(eng, /Object\.assign\(Engine\.prototype, cfMethods\)/);
  const mk = read('app/js/market.js');
  assert.match(mk, /const cf = cfg\.chartFeat !== 'off' \? cfOf\(c15, c60, Date\.now\(\)\) : null;/);
});

// ── ④ 🪧 사무실 ────────────────────────────────────────────────────────────
const fakeC = () => ({ font: '', fillStyle: '', textBaseline: '', measureText: s => ({ width: [...String(s)].length * 5 }), fillRect() {}, fillText() {}, save() {}, restore() {}, setTransform() {} });
const SEATS = { SIM: [52, 114], ACE: [312, 96], CHIEF: [272, 117], NOVA: [46, 204], TARO: [116, 204], DIANA: [186, 204], VIBE: [46, 278], LEVI: [116, 278], TAPE: [186, 278], BULL: [282, 204], BEAR: [336, 204], ZEN: [310, 278], INSP: [344, 278], BLITZ: [56, 360], WATCH: [142, 360], AGGR: [210, 360], NEUT: [270, 360], CONS: [330, 360] };
const hit = (a, b) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
test('🪧 팻말 글자: 4자까지 · 초록/빨강/회색 · 숫자 없으면 ✔ ✖', () => {
  assert.equal(OF.cnTagText(0.31, 1), '+0.3'); assert.equal(OF.cnTagText(-0.18, -1), '−0.2'); assert.equal(OF.cnTagText(0, 0), '0');
  assert.equal(OF.cnTagText(0.05, 1), '+.05'); assert.equal(OF.cnTagText(-0.04, -1), '−.04'); assert.equal(OF.cnTagText(0.001, 1), '0');
  assert.equal(OF.cnTagText(12, 1), '+9.9');
  assert.equal(OF.cnTagText(null, 1), '✔'); assert.equal(OF.cnTagText(undefined, -1), '✖'); assert.equal(OF.cnTagText(NaN, 0), '·');
  for (const v of [0.31, -0.18, 0.05, -0.04, 1.26, -9]) assert.ok([...OF.cnTagText(v, 1)].length <= 4);
});
test('🪧 팻말 자리: 책상 옆 (머리 위 아님) · 이름표·몸·다른 책상·팀 표지판·서로 안 겹침 · 사무실 안', () => {
  const c = fakeC(), people = Object.fromEntries(Object.keys(SEATS).map(k => [k, {}]));
  const bx = OF.Office.prototype.boxes.call({ ctx: c, people });
  const tags = {};
  for (const k of OF.CN_STAFF) {
    const t = OF.cnTagBox(c, k, '+0.3', SEATS); tags[k] = t;
    assert.ok(t[0] >= 3 && t[0] + t[2] <= OF.W - 3, k);
    assert.ok(t[1] > SEATS[k][1] - 20, `${k} 머리 위 아님`);
    for (const [j, b] of Object.entries(bx)) {
      assert.ok(!hit(t, b.tag), `${k} ↔ ${j} 이름표`);
      assert.ok(!hit(t, b.body), `${k} ↔ ${j} 몸`);
      if (j !== k) assert.ok(!hit(t, [b.desk[0] + 2, b.desk[1] + 2, b.desk[2] - 4, b.desk[3] - 4]), `${k} ↔ ${j} 책상`);
    }
  }
  for (const a of OF.CN_STAFF) for (const b of OF.CN_STAFF) if (a !== b) assert.ok(!hit(tags[a], tags[b]));
  // 팀 표지판 (background sign: 글자 너비 + 8 · 높이 10) · 서버실 벽 (x 101~108)
  const sign = (s, a, b) => [a, b, [...s].length * 5 + 8, 10];
  for (const sg of [sign('퀀트·서버실', 6, 126), sign('회의실', 108, 126), sign('분석팀', 68, 288)]) for (const k of OF.CN_STAFF) assert.ok(!hit(tags[k], sg), `${k} 표지판`);
  assert.ok(tags.SIM[0] + tags.SIM[2] < 101, '시완 팻말은 서버실 벽 안');
  assert.ok(tags.NOVA[1] + OF.CN_TAG_H < 221, '윗줄 팻말은 가운데 칸막이 위');
});
test('🪧 그리기: 합의 없으면 안 그림 · 새 합의면 바로 새 숫자 (매 프레임 this.cn) · 말풍선 두 줄 (…) · 누르면 전체 글 → 다시 누르면 자세히 · v185 한 줄·창 그대로', () => {
  const calls = [], c = { ...fakeC(), fillText: s => calls.push(s), fillRect() {} };
  assert.equal(OF.drawConsensus(c, null, SEATS), 0); assert.equal(calls.length, 0);
  assert.equal(OF.drawConsensus(c, { votes: { SIM: 0.3 }, dirs: { SIM: 1 } }, SEATS), 6);
  assert.deepEqual(calls, ['+0.3', '·', '·', '·', '·', '·']);
  const of = read('app/js/office.js');
  assert.match(of, /drawConsensus\(c, this\.cn, Object\.fromEntries\(CN_STAFF\.map\(k => \[k, SEATS\[k\]\]\)\)\)/);
  assert.match(of, /b\.classList\.toggle\('cut', tx\.scrollHeight > tx\.clientHeight \+ 1\)/);
  assert.match(of, /if \(bubbleTap\(b, Object\.values\(this\.bubbles\)\)\) \{ this\.place\(k\)/);
  assert.match(of, /this\.onOpen\?\.\(k\); \}\);/);
  assert.match(of, /className = 'cnline hide'/); assert.match(of, /className = 'cnpop'/);
  const css = read('app/style.css');
  assert.match(css, /\.bubble\{[^}]*max-width:44%[^}]*font-size:10px/);
  assert.match(css, /\.bubble \.bt\{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2/);
  assert.match(css, /\.bubble\.open \.bt\{display:block/);
  assert.match(css, /#overlay \.cnline\{[^}]*left:6px;bottom:4px/, 'v185 왼쪽 아래 한 줄 그대로');
});

// ── ⑤ 버전 · 설정 · 저장 ───────────────────────────────────────────────────
test('📦 v190: SW pt-v198 + chartfeat.js · ⚙ chartFeat (증명 묶음 · 기본 자동 · 화면 칸) · 💾 LEVER_KEYS · FAM.all 19 · README', () => {
  const sw = read('app/sw.js');
  assert.match(sw, /^const V = 'pt-v228.120';$/m); assert.ok(sw.includes("'js/chartfeat.js'"));
  assert.equal(U.FIELDS.chartFeat[0], 'proof'); assert.equal(S.DEFAULT_SETTINGS.chartFeat, 'auto');
  assert.ok(read('app/index.html').includes('<select name="chartFeat">'));
  assert.match(read('app/js/main.js'), /c\.chartFeat = CF_MODES\.includes\(v\) \? v : 'auto'/);
  assert.ok(B.LEVER_KEYS.includes('cfState'));
  assert.equal(F.FAM.all, 25); assert.ok(L.FAM_KEYS.includes('chartFeat')); assert.equal(L.FAM_KEYS.length, F.FAM.all);
  const md = read('app/README.md');
  assert.match(md, /## 🗣🐘📊🪧 v190/); assert.match(md, /서비스 워커 `pt-v198`/);
  assert.ok(md.indexOf('## 🗣🐘📊🪧 v190') < md.indexOf('## 📈📕🧪🔭 v189'));
});

// ── 🔧 v190 검사 반영 ──────────────────────────────────────────────────────
test('🔧 📊 점수판 기록 합계는 차트 특징 조정 전 (cfBase · 🤝 cbT 와 함께) · cfT 는 조정 합계 · gap 도 조정 전', () => {
  assert.equal(C.cfBase({ total: 2.1, cfA: 0.3 }), 1.8);
  assert.equal(C.cfBase({ total: 2.1 }), 2.1, 'CF 없으면 그대로');
  assert.equal(C.cfBase({ total: 1.4, cfA: -0.3 }), 1.7);
  assert.equal(C.cfBase({ total: 2.4, cbA: 1, cbT: 2.1, cfA: 0.5 }), 1.6, '가점 뺀 합계(cbT)에서 CF 도 뺌');
  assert.equal(C.preCnb({ total: 2.4, cbA: 1, cbT: 2.1, cfA: 0.5 }), 2.1);
  assert.equal(C.preCnb({ total: 2.4, cfA: 0.5 }), 2.4);
  // need−0.2 후보가 CF +0.3 으로 넘어도 기록은 기준 아래 (판정·gz 가 CF 켜짐과 무관)
  const need = 2, b = { total: 2.1, cfA: 0.3 };
  assert.ok(b.total >= need && C.cfBase(b) < need);
  const eng = read('app/js/engine.js');
  assert.match(eng, /const tt = cfBase\(b\); recTeam\(\{ at, market: b\.market, name: b\.name, price: b\.price, verdict: tt >= need/);
  assert.match(eng, /gap: \(b => b \? \+\(cfBase\(b\) - needOf\(res\)\)\.toFixed\(2\) : null\)/);
});
test('🔧 📊 증명: 잴 수 없었던 줄은 비교 무리에 안 넣음 (up: mtf 없음 · nR·nS: 지지·저항 없음)', () => {
  F.setFamK(null);
  const good = recs(12, 6, (d, i) => (i < 3 ? { mtf: 3, sr: { r: 3, s: 3 }, xr: 0.5 + (((d * 7 + i * 3) % 5) - 2) * 0.05 } : { mtf: 0, sr: { r: 0.2, s: 3 }, xr: -0.1 + (((d * 5 + i) % 5) - 2) * 0.05 }));
  const base = C.cfProof(C.cfRows(good, '2026-12-01'), 'up');
  // mtf 없는 줄 (sr 만) · sr 없는 줄 (mtf 만): 아주 나쁜 결과를 붙여도 up / nR 결과가 안 바뀌어야
  const noMtf = recs(12, 2, () => ({ sr: { r: 3, s: 3 }, xr: -3 })).map(p => ({ ...p, market: p.market + 'N', at: new Date(Date.parse(p.at) + 7 * 3600e3).toISOString() }));
  const noSr = recs(12, 2, () => ({ mtf: 1, xr: -3 })).map(p => ({ ...p, market: p.market + 'S', at: new Date(Date.parse(p.at) + 8 * 3600e3).toISOString() }));
  const R2 = C.cfRows([...good, ...noMtf, ...noSr], '2026-12-01');
  const up2 = C.cfProof(R2, 'up'); // noSr 줄은 mtf 가 있으니 up 비교엔 들어감
  const upOnlyNoMtf = C.cfProof(C.cfRows([...good, ...noMtf], '2026-12-01'), 'up');
  assert.deepEqual(upOnlyNoMtf, base, 'mtf 없는 줄은 up 비교에 안 들어감');
  const nRbase = C.cfProof(C.cfRows(good, '2026-12-01'), 'nR'), nRonlyNoSr = C.cfProof(C.cfRows([...good, ...noSr], '2026-12-01'), 'nR');
  assert.deepEqual(nRonlyNoSr, nRbase, '지지·저항 없는 줄은 nR 비교에 안 들어감');
  assert.notDeepEqual(up2, base, 'mtf 있는 줄은 (나쁜 결과면) up 비교에 들어감');
  // 한쪽만 없음 (위 저항 없음) 은 '근처 아님'으로 셈
  assert.equal(C.cfKnown(C.cfFlags({ sr: { r: null, s: 2 } }), 'nR'), true);
  assert.equal(C.cfKnown(C.cfFlags({ mtf: 3 }), 'nS'), false);
  assert.equal(C.cfKnown(C.cfFlags({ sr: { r: 1, s: null } }), 'up'), false);
});
test('🔧 🪧 말풍선 누르기: 잘림은 누른 때 다시 잼 (다른 탭에서 떴던 것) · 펼친 말풍선은 맨 앞 · 이미 펼쳤거나 안 잘렸으면 자세히', () => {
  const el = (cls, sh, ch) => { const c = new Set(cls); const tx = { scrollHeight: sh, clientHeight: ch }; return { classList: { contains: x => c.has(x), add: (...x) => x.forEach(y => c.add(y)), remove: x => c.delete(x) }, style: { zIndex: '' }, querySelector: s => (s === '.bt' ? tx : null), c, tx }; };
  // 다른 탭에서 뜸: 'cut' 없음 · 지금은 넘침 → 펼침
  const a = el(['bubble', 'show'], 65, 26), other = el(['bubble', 'show'], 20, 26); other.style.zIndex = 3; a.style.zIndex = 2;
  assert.equal(OF.bubbleTap(a, [a, other]), true);
  assert.ok(a.c.has('open') && a.c.has('cut')); assert.equal(a.style.zIndex, 4); assert.equal(other.style.zIndex, 2, '다른 말풍선은 뒤로');
  assert.equal(OF.bubbleTap(a, [a, other]), false, '두 번째는 자세히');
  assert.equal(OF.bubbleTap(el(['bubble', 'show'], 26, 26), []), false, '안 잘림 → 자세히');
  const b = el(['bubble', 'show', 'cut'], 0, 0); assert.equal(OF.bubbleTap(b, [b]), true, '처음에 잰 cut 도 그대로');
});
