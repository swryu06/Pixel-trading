// 🔧 검사 결과 반영 (🧮 숫자 재검사 · 🔍 코드 검사팀 · 🗣 숫자 토론):
//  ① 🔍 🪝 대기 판정은 ⏱ 회의 가격 대기로 바뀌지 않음 (눌림 값 또는 안 삼) · ② 기록 다이어트 (dc · ip.f) · 점수판 기록 약 9~10일 안에 닿는 문턱 (🧮 90(v226.23 · 예전 150) · 🔍 8일)
//  ③ 규칙 t 3 · 2구간 숫자는 규칙 하나 · ✅ 은 흐름도 한쪽일 때만 · ④ 회의실 매수 표시는 확신 기준까지 · 기록 단계 거래 일지 한 번
//  ⑤ 🗣 '확실'은 날짜 수에 맞는 기준 · ⑥ 카드 말 (못해요 앞 부호 · 덜 나쁜 구간) · ⑦ 증명 = 거부한 거래 vs 통과시킨 거래
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const N = await import('../../app/js/numbers.js');
const I = await import('../../app/js/inspect.js');
const E = await import('../../app/js/entry.js');
const D = await import('../../app/js/debatestats.js');
const read = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');

const DAY = 86400e3, T0 = Date.parse('2026-11-01T03:00:00Z');
const iso = ms => new Date(ms).toISOString();
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const reset = () => { mem.clear(); N.numStatsReset(); };
// 결정적 난수 (mulberry32) · 정규 난수
const prng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = r => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
const R = (x, d) => +x.toFixed(d);
// 점수판 TEAM 줄 (숫자는 결과와 상관없음 · signal 로만 관계를 넣음)
function teamRow(r, t, i, { above = true, mu = -0.3, signal = null } = {}) {
  const g = () => gauss(r);
  const rk = { r5: R(g() * 0.6, 2), r15: R(g() * 1 + 0.4, 2), r30: R(g() * 1.3, 2), r60: R(g() * 1.8, 2), am: R(g() * 1.5, 2), pos: Math.round(60 + g() * 25), rsi: R(55 + g() * 12, 1), vw: R(g() * 0.8, 2), bo: R(g(), 2), ub: Math.max(0, Math.round(5 + g() * 2)), ema: r() < 0.6, td: r() < 0.5 ? 1 : -1,
    valX: R(Math.exp(g() * 0.6), 2), vx: R(Math.exp(g() * 0.7), 1), buy: Math.round(55 + g() * 12), b1: Math.round(55 + g() * 15), pc: R(Math.exp(g() * 0.5), 1), dp: R(Math.exp(g() * 0.4), 2), spread: R(0.05 + Math.abs(g()) * 0.05, 3), wl: R(Math.abs(g()) * 1.5, 2), btc: R(g() * 0.3, 2),
    ul: R(g() * 0.4, 2), nl: R(g() * 0.4, 2), kg: R(g() * 0.5, 2), fd: R(0.01 + g() * 0.01, 3), oi: R(g() * 5, 1), hr: R(Math.abs(g()) * 1.5, 2), nz: Math.round(30 + g() * 15), sa: R(1 + Math.abs(g()), 2), ke: R(g() * 0.3, 2), kw: Math.round(50 + g() * 10), mc: R(g() * 0.3, 2) };
  const parts = { TARO: Math.round(g()), TC: R(g() * 0.8, 2), DIANA: Math.round(g()), NOVA: Math.round(g() * 0.7), LEVI: Math.round(g() * 0.5), VIBE: Math.round(g() * 0.7), TAPE: Math.round(g()), Q: R(g() * 0.5, 2) };
  const xr = R(mu + (signal ? signal(rk) : 0) + g(), 3);
  return { at: iso(t), market: `KRW-C${i}`, src: 'TEAM', total: above ? 2 + Math.abs(g()) * 1.2 : 1.9 - Math.abs(g()), need: 2, rk, parts, sp: 0.8, tp: 1.2, rt: 0.12, knn: R(g() * 0.2, 3), xr };
}

// ── ③ 규칙 맞추기: 우연 거르기 ──────────────────────────────────────────────
(await import('../../app/js/store.js')).DEFAULT_SETTINGS.meetLine = 'off'; // 📏 v228.275: 이 파일은 예전 회의 규칙(⚙ 끔 = 되돌리기) 시험
test('🧮 규칙: t 3 이상 (약 100번 시험) → 아무 관계 없는 기록에선 거의 0개 · 진짜 차이는 잡음 · 2구간 숫자는 규칙 하나만', () => {
  assert.equal(N.CAL.minT, 3); assert.equal(N.REPLAY.tSure, 3);
  let noise = 0, none = 0;
  for (let s = 1; s <= 40; s++) {
    const r = prng(s * 7919), list = many(220, i => teamRow(r, T0 + i * 61 * 60e3, i));
    const n = N.calibrate(N.replayStats(list)).rules.length; noise += n; if (!n) none++;
  }
  assert.ok(noise / 40 <= 0.6, `관계 없는 기록의 규칙 평균 ${noise / 40}개 (t 2 일 땐 약 4개)`); assert.ok(none >= 28, `규칙 0개인 맞추기 ${none}/40`);
  // 진짜 차이 (15분 1.5%↑ 이면 −1%p): 잡음
  let hit = 0;
  for (let s = 1; s <= 10; s++) {
    const r = prng(s * 104729), list = many(300, i => teamRow(r, T0 + i * 61 * 60e3, i, { signal: rk => (rk.r15 >= 1.2 ? -1 : 0) }));
    if (N.calibrate(N.replayStats(list)).rules.some(x => x.metric === 'r15' && x.side === 'con')) hit++;
  }
  assert.ok(hit >= 8, `진짜 차이 ${hit}/10`);
  // 2구간 숫자 (참/거짓 ema): 두 끝이 서로 반대편 → 규칙 하나만 (건수 적은 쪽)
  const r = prng(3), list = many(240, i => { const p = teamRow(r, T0 + i * 61 * 60e3, i); p.rk.ema = i % 4 === 0; p.xr = R((p.rk.ema ? -1.2 : 0.2) + (r() - 0.5) * 0.4 + (i % 2 ? 0.05 : -0.05), 3); return p; });
  const st = N.replayStats(list), m = st.pools.above.metrics.ema;
  assert.equal(m.bins.length, 2); assert.ok(Math.abs(m.bins[0].t) >= 3 && Math.abs(m.bins[1].t) >= 3);
  const ema = N.calibrate(st).rules.filter(x => x.metric === 'ema');
  assert.equal(ema.length, 1, JSON.stringify(ema)); assert.equal(ema[0].id, 'ema_hi'); assert.equal(ema[0].side, 'con');
});

test('🧮 ✅ · 가르는 숫자: t 3 이상 + 숫자 전체 흐름(높을수록 이득/손해)이 한쪽일 때만 · 아무 관계 없는 기록에선 거의 없음', () => {
  reset();
  let marks = 0, lines = 0, flatMarks = 0;
  for (let s = 1; s <= 10; s++) {
    N.numStatsReset(); mem.clear();
    const r = prng(s * 31337), list = many(220, i => teamRow(r, T0 + i * 61 * 60e3, i));
    const html = N.numCard(list, T0).replace(/<p class="note">✅ =[^<]*<\/p>/, ''); // 맨 아래 ✅ 설명 줄은 빼고 셈
    for (const ln of html.split('<div class="row">').slice(1)) { lines++; if (ln.includes('✅')) { marks++; if (ln.includes('차이 없음')) flatMarks++; } }
  }
  assert.equal(flatMarks, 0, "'차이 없음' 줄엔 ✅ 없음"); assert.ok(marks / lines < 0.02, `✅ ${marks}/${lines} (t 2 일 땐 약 17%)`);
  // 진짜 흐름이 있는 숫자는 ✅ · 가르는 숫자로 셈
  reset();
  const r = prng(9), strong = many(260, i => teamRow(r, T0 + i * 61 * 60e3, i, { signal: rk => -0.8 * rk.r15 }));
  S.save('preds', strong);
  const h = N.numCard(strong, T0);
  assert.match(h, /15분 등락 <small class="muted">높을수록 손해<\/small><\/span><small>[^<]*<b[^>]*>[^<]*<\/b> ✅/);
  assert.ok(N.numSummary(strong, T0).sep >= 1);
  assert.match(h, /✅ = 그 구간이 나머지와 확실히 다름 \(t 3 이상 · 25건 이상 · 숫자 칸은 '높을수록 이득\/손해'일 때만\)/);
  S.save('preds', []);
});

test('🧮 카드 말: 거꾸로 경고에 − 부호 안 붙임 · 다 손해인 숫자는 "덜 나쁜 구간" · 👍 규칙 평균이 손해면 "손해지만 나머지보다 덜함"', () => {
  reset();
  const r = prng(77), list = [...many(60, i => ({ ...teamRow(r, T0 + i * 61 * 60e3, i), xr: -1 + (i % 3) * 0.05 })), ...many(60, i => ({ ...teamRow(r, T0 + (60 + i) * 61 * 60e3, 60 + i, { above: false }), xr: 0.5 + (i % 3) * 0.05 }))];
  const h = N.numCard(list, T0);
  assert.match(h, /⚠ 점수가 거꾸로예요: 문턱 위 후보가 문턱 아래보다 1\.\d+%p 못해요\./); assert.doesNotMatch(h, /-\d[\d.]*%p 못해요/);
  assert.match(h, /덜 나쁜 구간/); assert.doesNotMatch(h, /좋은 구간 [^<]*<b class="dn">/, '평균이 손해인 구간을 "좋은 구간"이라 안 부름');
  const up = [...many(60, i => ({ ...teamRow(r, T0 + i * 61 * 60e3, i), xr: 0.9 + (i % 3) * 0.05 })), ...many(60, i => ({ ...teamRow(r, T0 + (60 + i) * 61 * 60e3, 60 + i, { above: false }), xr: 0.1 }))];
  N.numStatsReset();
  assert.match(N.numCard(up, T0), /✓ 문턱 위 후보가 문턱 아래보다 0\.\d+%p 나아요\./);
  // 👍 규칙인데 평균이 손해
  S.save(N.CAL_KEY, { pv: 1, at: T0, nAbove: 200, rules: [{ id: 'buy_hi', metric: 'buy', op: '>=', thr: 60, side: 'pro', contrast: 0.4, t: 3.2, n: 51, mean: -0.1 }] });
  N.numStatsReset();
  assert.match(N.numCard(up, T0), /👍 3분 체결 중 시장가 매수 60% 이상<\/span><small>51건 <b class="dn">-0\.1%<\/b> \(손해지만 나머지보다 덜함\) · 나머지보다 \+0\.4%p/);
  mem.clear();
});

// ── ⑦ 증명 (회의실이 살 후보 안 · 거부한 거래 vs 통과시킨 거래) ─────────────────────
test('🔍 증명: 회의실이 지는 날이 많아도 아무렇게나 막는 검사팀은 실전에 안 감 · 진짜 잘 막는 검사팀은 감', () => {
  // 시뮬: 문턱 위 하루 12건 · 회의실 매수 40% · 회의실 평균 −0.3% · 40일
  const run = (seed, skill) => {
    reset();
    // 🎭 가짜 신호의 '호가 차이 넓음' 규칙 (안 사기 · 🏔 이미 오름 규칙이 아니라 🪝 대기가 아닌 '안 사기')
    const r = prng(seed), CALR = { pv: 1, at: T0, nAbove: 200, rules: [{ id: 'spread_hi', metric: 'spread', op: '>=', thr: 0.1, side: 'con', contrast: -0.6, t: -3.5, n: 40, mean: -0.5 }] };
    S.save(N.CAL_KEY, CALR);
    const list = [];
    for (let d = 0; d < 40; d++) for (let k = 0; k < 12; k++) {
      const now = T0 + d * DAY + (k + 1) * (DAY / 13);
      const st = I.inspDaily({ inspectPanel: 'shadow' }, list, now, CALR);
      if (st?.mode === 'live') return d;
      const p = teamRow(r, now, d * 100 + k, { signal: skill ? rk => (rk.spread >= 0.1 ? -0.8 : 0) : null });
      const x = I.inspRow(N.rowNums(p), CALR, st), buy = r() < 0.4;
      if (x) p.ip = { ...x.ip, ...(buy ? { a: 1 } : {}) };
      if (x) assert.notEqual(x.ip.v, 'W');
      list.push(p);
    }
    return null;
  };
  let placebo = 0, real = 0;
  for (let s = 1; s <= 12; s++) { if (run(s * 101, false) != null) placebo++; if (run(s * 101, true) != null) real++; }
  assert.ok(placebo <= 1, `아무렇게나 막음: 실전 ${placebo}/12 (예전 방식은 약 절반)`); assert.ok(real >= 9, `잘 막음: 실전 ${real}/12`);
  mem.clear();
});

// ── ② 점수판 기록 약 9~10일 안에 닿는 문턱 · 기록 다이어트 ───────────────────────
test('🧮🔍 문턱이 점수판 기록 자리(출처별 몫 뒤 약 1,140건 ≈ 9~10일) 안에서 닿음: 🧮 문턱 위 90 · 🔍 비교한 날 8일 · 모으는 중엔 n/need', () => {
  reset();
  assert.equal(N.CAL.needN, 90); assert.equal(I.PROOF.minDays, 8); assert.equal(I.PROOF.minN, 20);
  // 30일 동안 회의 하루 39번 × 점수판 3줄 + 직원 기록 → 예측 기록 자르기(출처별 몫)를 지난 뒤 남는 점수판 줄로 맞출 수 있나
  const reach = share => {
    const all = []; let k = 0;
    for (let d = 0; d < 30; d++) for (let m = 0; m < 39; m++) {
      const t = T0 + d * DAY + m * (DAY / 39), at = iso(t);
      for (let r = 0; r < 3; r++) { const above = (k++ % 100) < share * 100; all.push({ src: 'TEAM', at, market: `KRW-C${(d * 39 + m) % 997}${r}`, total: above ? 2 : 0, need: 1.5, xr: 0.1, rk: { r15: 1, pos: 50 } }); for (const src of ['TARO', 'NOVA', 'VIBE', 'DIANA', 'TAPE', 'TARO_CODE', 'LEVI']) all.push({ src, at, market: 'x' }); }
      all.push({ src: 'ZEN', at, market: 'x' }, { src: 'ACE', at, market: 'x' });
    }
    const kept = S.capBySource(all, S.RETENTION.preds.bySrc, S.RETENTION.preds.max);
    N.numStatsReset(); mem.clear();
    return { team: kept.filter(p => p.src === 'TEAM').length, c: N.numCalNow(kept, T0 + 30 * DAY) };
  };
  const lo = reach(0.14);
  assert.ok(lo.team >= 2200 && lo.team <= 2600, // 🔟 v175 전체 5000 → 💾 v178 4550 · AI 밖 줄 몫(TEAM0) 400 은 이 모의엔 없어 점수판이 씀 → 약 2,370 (예전 약 1,140)
    `점수판 ${lo.team}건`); assert.ok(lo.c.cal, `문턱 위 14%: ${lo.c.nAbove}/${lo.c.need} (예전 200 이면 못 맞춤)`); assert.ok(lo.c.nAbove < 0.16 * lo.team, `${lo.c.nAbove}`); // v175 자리가 늘어 예전 200 근처 · 문턱 위는 14% 만큼만
  // 모으는 중: 📋 한 줄 · 카드에 n/need 그대로
  reset();
  const few = many(40, i => ({ src: 'TEAM', at: iso(T0 + i * 3600e3), market: `KRW-F${i}`, total: 2, need: 1.5, xr: 0.1 }));
  assert.deepEqual(I.inspKit({ inspectPanel: 'auto' }, few, T0 + 2 * DAY), ['모으는 중', '🧮 규칙이 생기면 시작 (문턱 위 40/90건)']);
  assert.match(I.inspCard(few, {}, T0 + 2 * DAY), /문턱 위 후보 40\/90건/); assert.match(N.numCard(few, T0 + 2 * DAY), /기록 40\/90건 모으는 중/);
  // 🔍 비교한 날 8일이면 증명 (7일은 아직) · t 기준은 날짜 수에 맞춰 (자유도 7 → 2.998)
  const day = (d, n = 3) => many(n, j => [
    { src: 'TEAM', at: iso(T0 + d * DAY + j * 7200e3), market: `KRW-V${d}-${j}`, total: 2.5, need: 2, xr: -1 - 0.1 * ((d + j) % 3), ip: { v: 'N', P: 0, C: 1, pv: 1, a: 1 } },
    { src: 'TEAM', at: iso(T0 + d * DAY + j * 7200e3 + 3600e3), market: `KRW-P${d}-${j}`, total: 2.5, need: 2, xr: 0.3 + 0.05 * ((d + j) % 2), ip: { v: 'B', P: 0, C: 0, pv: 1, a: 1 } },
  ]).flat();
  const g8 = I.proofStats(I.roomRows(many(8, d => day(d)).flat(), 1)), g7 = I.proofStats(I.roomRows(many(7, d => day(d)).flat(), 1));
  assert.equal(g8.B, 8); assert.equal(g8.n, 24); assert.equal(g8.crit, 2.998); assert.equal(g8.ok, true, JSON.stringify(g8));
  assert.equal(g7.B, 7); assert.equal(g7.n, 21); assert.equal(g7.ok, false, '7일');
  mem.clear();
});

test('🗣🔍 기록 다이어트: 도현 dc 는 성적에 쓰는 것만 (w · k · a 키 · ok) · 예전 { k, op, t } 모양도 성적에 그대로 · 검사팀 ip.f 는 센 규칙 3개', async () => {
  const A = await import('../../app/js/agents.js');
  const table = N.numTable({ market: 'KRW-A', sf: { ret15m: 1.1, posIn60mRangePct: 70, m5: { rsi14: 61 } }, tape: { buyPct: 64 } }, {});
  const ck = A.checkClaims([{ metric: 'r15', op: '>=', thr: 1 }, { metric: 'pos', op: '>=', thr: 60, and: { metric: 'rsi', op: '>=', thr: 60 } }, { metric: 'buy', op: '>=', thr: 70 }], table);
  const dc = A.dcOf([{ who: 'BULL', num: { claims: ck } }]);
  assert.deepEqual(dc, [{ w: 'B', k: 'r15', ok: 1 }, { w: 'B', k: 'pos', a: 'rsi', ok: 1 }, { w: 'B', k: 'buy', ok: 0 }]);
  assert.ok(JSON.stringify(dc).length < 100, `dc ${JSON.stringify(dc).length}B (예전 모양은 약 170B)`);
  // 성적: 새 모양(a: 키) · 예전 모양(a: { k, op, t }) 둘 다 두 숫자에 넣음
  const rows = [];
  for (let d = 0; d < 6; d++) for (let k = 0; k < 10; k++) {
    const at = iso(T0 + d * DAY + k * 90 * 60e3), m = `KRW-${d}-${k}`, on = k % 2 === 0;
    rows.push({ src: 'TEAM', at, market: m, total: 3, need: 2, xr: on ? 0.8 : -0.4 });
    rows.push({ src: 'ZEN', at, market: m, dc: on ? [d % 2 ? { w: 'B', k: 'pos', a: 'rsi', ok: 1 } : { w: 'B', k: 'pos', op: '>=', t: 60, a: { k: 'rsi', op: '>=', t: 60 }, ok: 1 }] : [{ w: 'B', k: 'r15', ok: 0 }] });
  }
  const s = D.debateStats(rows);
  const mk = Object.fromEntries(s.by.B.metrics.map(x => [x.k, x]));
  assert.equal(mk.pos.n, 30); assert.equal(mk.rsi.n, 30, '함께 든 숫자도 (새·예전 모양 모두)'); assert.equal(mk.pos.right, true);
  // ip.f: 센 규칙 3개까지만
  assert.equal(I.INSP.fTop, 3);
  const rules = ['r15', 'r30', 'r60', 'r5', 'pos'].map((k, i) => ({ id: `${k}_hi`, metric: k, op: '>=', thr: 0, side: 'con', contrast: -0.6 - i * 0.01, t: -3.5, n: 40, mean: 0 }));
  const x = I.inspRow({ ...Object.fromEntries(N.CATALOG.map(d => [d.key, null])), r15: 1, r30: 1, r60: 1, r5: 1, pos: 1 }, { pv: 1, rules }, { pv: 1, calPv: 1, w: {} });
  assert.equal(x.ip.f.length, 3); assert.ok(x.r.by.find(b => b.id === 'top').fired.length >= 4, '판정에는 맞은 규칙을 다 씀');
});

// ── ④ 회의실 매수 표시 · 기록 단계 거래 일지 한 번 ───────────────────────────────
test('🔍 회의실 매수 표시 a:1 = 승우 매수 + 확신이 매수 직전 기준 이상 (⭐ 완화 · 🧪 맛보기 폭) · 판 지 몇 분은 기록 단계 함수로', () => {
  reset();
  const CALR = { pv: 1, at: T0, nAbove: 200, rules: [{ id: 'r15_hi', metric: 'r15', op: '>=', thr: 1, side: 'con', contrast: -0.6, t: -3.5, n: 40, mean: 0 }] };
  S.save(N.CAL_KEY, CALR);
  let engineReOf = 0, passed = 0;
  const ctx = { cfg: { inspectPanel: 'auto', style: 'scalp', probeBand: 10 }, needConf: () => 65, btc15: () => 0, reOf: () => { engineReOf++; return { re: 99 }; } };
  const picks = ['A', 'B', 'C', 'D', 'E'].map(k => ({ market: `KRW-${k}`, sf: { ret15m: 2 } }));
  const res = { market: 'KRW-A', ace: { decision: 'BUY', confidence: 40 }, others: [{ market: 'KRW-B', ace: { decision: 'BUY', confidence: 55 } }, { market: 'KRW-C', ace: { decision: 'BUY', confidence: 52, }, strong: true }, { market: 'KRW-D', ace: { decision: 'HOLD', confidence: 90 } }], extras: [{ market: 'KRW-E', ace: { decision: 'BUY', confidence: 50 } }] };
  const f = I.methods.inspPrep.call(ctx, res, { picks, market: {} }, T0, m => { passed++; return { re: m === 'KRW-A' ? 12 : null }; });
  const a = m => f({ market: m, parts: {} }).ip?.a;
  assert.equal(a('KRW-A'), undefined, '확신 40 < 65 − 10 → 어차피 안 삼');
  assert.equal(a('KRW-B'), 1, '🧪 맛보기 폭 안 (55 ≥ 55)');
  assert.equal(a('KRW-C'), 1, '⭐ 완화 5 + 맛보기 10 (52 ≥ 50)');
  assert.equal(a('KRW-D'), undefined, '승우 관망');
  assert.equal(a('KRW-E'), undefined, '50 < 55');
  assert.equal(engineReOf, 0); assert.equal(passed, 5, '기록 단계에서 받은 함수만 씀');
  // 기준을 못 읽으면 예전처럼 승우 매수면 표시
  const g = I.methods.inspPrep.call({ ...ctx, needConf: () => { throw new Error('x'); } }, res, { picks, market: {} }, T0);
  assert.equal(g({ market: 'KRW-A', parts: {} }).ip.a, 1); assert.equal(engineReOf, 1, '함수가 없으면 엔진 reOf');
  // 엔진: 거래 일지는 기록 단계에서 한 번 (코인마다 기억)
  const src = read('js/engine.js');
  assert.match(src, /reMemo\(now = Date\.now\(\)\) \{\n\s*let ts = null; try \{ ts = this\.modeTrades\(\); \} catch \{ ts = null; \}/);
  mem.clear();
});

test('🔍 기록 단계 reMemo: 거래 일지는 한 번만 읽고 코인마다 기억 · 실패하면 빈 값', async () => {
  reset();
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  Object.assign(e.cfg, { mode: 'dry' });
  S.save('journal', [{ at: iso(Date.now() - 20 * 60e3), market: 'KRW-A', mode: 'dry', why: 'stop', pct: -0.5 }, { at: iso(Date.now() - 5 * 60e3), market: 'KRW-B', mode: 'live', why: 'stop', pct: -0.5 }]);
  let reads = 0;
  const gi = globalThis.localStorage.getItem;
  globalThis.localStorage.getItem = k => { if (k === 'pt.journal') reads++; return gi(k); };
  try {
    const re = e.reMemo();
    const a1 = re('KRW-A'), a2 = re('KRW-A'), b = re('KRW-B');
    assert.equal(reads, 1, `거래 일지 읽은 횟수 ${reads}`);
    assert.equal(a1, a2); assert.ok(a1.re >= 19 && a1.re <= 21, JSON.stringify(a1)); assert.equal(b.re, undefined, '다른 모드 거래는 안 셈');
    assert.deepEqual(e.reOf('KRW-A').re, a1.re, '예전 reOf 와 같은 값');
  } finally { globalThis.localStorage.getItem = gi; }
  e.reOf = () => { throw new Error('boom'); };
  assert.deepEqual(e.reMemo()('KRW-A'), {});
  mem.clear();
});

// ── ① 🪝 대기 판정은 ⏱ 회의 가격 대기로 안 바뀜 ──────────────────────────────────
const cfgE = { mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, confirmEntry: false, chaseWait: false, inspectPanel: 'auto', driftWait: true, waitEntry: true, dipWait: true }; // ⏳ 늦은 신호 대기도 켬 (새는 길 둘 다 확인)
async function engine(o = {}) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  let px = 1000;
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}|${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', ...cfgE, ...o });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.day.trades = 0; e.st.day.realized = 0;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.api = { ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: px, acc_trade_price_24h: 1e10, trade_timestamp: Date.now() })), candles: async () => [], orderbook: async () => [], warnings: async () => [] };
  e.setPx = v => { px = v; };
  return { e, said };
}
const CALW = { pv: 1, at: Date.now(), nAbove: 200, rules: [{ id: 'r15_hi', metric: 'r15', op: '>=', thr: 1, side: 'con', contrast: -0.6, t: -3.5, n: 40, mean: 0 }] };
const tbl = o => ({ ...Object.fromEntries(N.CATALOG.map(d => [d.key, null])), ...o });
const resW = (w = true) => {
  const x = I.inspRow(tbl({ r15: w ? 2 : 0 }), CALW, { pv: 1, calPv: 1, w: {} });
  return { market: 'KRW-AAA', name: '에이', regime: 'risk_on', decision: 'BUY', ip: x.ip, ipd: x.r,
    pick: { market: 'KRW-AAA', name: '에이', seenAt: Date.now(), ticker: { price: 1000 }, book: { spreadPct: 0.05 }, sim: { atr5: 0.4, stopPct: 0.7, weather: { tier: 'clear', mult: 1, word: '맑음', pctile: 20, hours: 70 } }, sf: { m5: { atrPct: 0.4 }, ret30m: 0.2 }, f: { atrPct: 1 } },
    plan: { stop_price: 993, target_price: 1012 }, guard: { size_multiplier: 1, premortem: '' }, ace: { decision: 'BUY', confidence: 90 },
    zen: { thesis: 't', invalidation: 'i', key_evidence: [] }, debate: [], analysts: {} };
};
const liveSt = () => { S.save(N.CAL_KEY, CALW); S.save(I.INSP_KEY, { pv: 1, calPv: 1, at: Date.now() - 5 * DAY, w: { go: 1, room: 1, top: 1, fake: 1 }, mode: 'live', since: Date.now() - DAY, looks: 2, day: I.kstDay(Date.now()), hist: [] }); S.save('driftGate', { dry: { at: Date.now(), why: '시험: 켬' } }); };

test('🔍 🪝 대기 + 회의 중 조금 오름(⏱ 켬): 회의 가격 대기로 안 바뀌고 🪝 눌림 값(회의 가격 × (1 − 깊이))에서만 삼', async () => {
  reset(); liveSt();
  assert.equal(E.driftGate({ ...cfgE }).on, true, '⏱ 관문 켬 (시험)');
  const a = await engine();
  const r = resW();
  assert.equal(r.ip.v, 'W');
  a.e.setPx(1005); // 회의 중 +0.5% (손절 폭 0.7%의 0.3배 넘음 · 1% 안)
  assert.equal(await a.e.propose(r), 'buy');
  assert.equal(a.e.st.waits.length, 0, '⏱ 회의 가격 대기 안 만듦');
  const d = a.e.st.pending?.dip;
  assert.ok(d && d.ip === 1, JSON.stringify(a.e.st.pending)); assert.ok(Math.abs(d.px - 1000 * (1 - d.d / 100)) < 1e-9, '🪝 값은 회의 가격 기준');
  assert.ok(a.said.some(t => t.startsWith('INSP|🔍 감사: 🪝 대기')), a.said.join('\n'));
  assert.ok(!a.said.some(t => /회의 가격으로 돌아오면/.test(t)));
  a.e.setPx(1000); // 회의 가격으로 돌아와도 🪝 값 위라 안 삼
  assert.notEqual(await a.e.checkDip(), 'buy'); assert.equal(a.e.st.positions.length, 0);
  a.e.setPx(d.px - 0.01);
  assert.equal(await a.e.checkDip(), 'buy'); assert.equal(a.e.st.positions.length, 1);
});

test('🔍 🪝 대기 + 회의 중 1% 넘게 오름: ⏳ 회의 가격 대기 없이 안 삼 · 🔍 판정이 없으면 예전처럼 ⏱·⏳ 대기', async () => {
  reset(); liveSt();
  const a = await engine();
  a.e.setPx(1015);
  assert.equal(await a.e.propose(resW()), 'late');
  assert.equal(a.e.st.waits.length, 0); assert.equal(a.e.st.pending, null);
  // 사기 판정(또는 그림자)이면 예전 그대로: +1.5% → ⏳ 늦은 신호 대기 · +0.5% → ⏱ 회의 가격 대기
  reset(); liveSt();
  const b = await engine();
  b.e.setPx(1015);
  assert.equal(await b.e.propose(resW(false)), 'latewait'); assert.equal(b.e.st.waits.length, 1); assert.equal(b.e.st.waits[0].approved, true);
  reset(); liveSt();
  const c = await engine();
  c.e.setPx(1005);
  assert.equal(await c.e.propose(resW(false)), 'driftwait'); assert.equal(c.e.st.waits[0].entry, 1000);
  // 🔍 그림자 (실전 거부권 아님) + 🪝 대기 판정: 예전 그대로 ⏱
  reset(); liveSt(); S.save(I.INSP_KEY, { ...S.load(I.INSP_KEY, {}), mode: 'shadow' });
  const g = await engine();
  g.e.setPx(1005);
  assert.equal(await g.e.propose(resW()), 'driftwait');
});

// ── ⑤ 🗣 '확실' ────────────────────────────────────────────────────────────
test("🗣 '확실'은 날짜 5일부터 · 날짜 수에 맞는 기준(양쪽 5%) · 아무 관계 없는 기록에선 거의 안 나옴", () => {
  assert.equal(D.sureOf({ t: 3.5, days: 3 }), false, '3일: t 3.5 여도 (기준 4.3)');
  assert.equal(D.sureOf({ t: 2.5, days: 5 }), false, '5일 기준 2.776'); assert.equal(D.sureOf({ t: -2.8, days: 5 }), true);
  assert.equal(D.sureOf({ t: 2.3, days: 10 }), true, '10일 기준 2.262'); assert.equal(D.sureOf({ t: null, days: 10 }), false);
  let sure = 0, shown = 0;
  for (let s = 1; s <= 60; s++) {
    const r = prng(s * 13), list = [];
    for (let d = 0; d < 5; d++) for (let k = 0; k < 8; k++) {
      const t = T0 + d * DAY + k * 90 * 60e3, m = `KRW-${s}-${k}`;
      list.push({ src: 'TEAM', at: iso(t), market: m, total: 3, need: 2, xr: R(gauss(r), 3) });
      list.push({ src: 'ZEN', at: iso(t), market: m, dc: [{ w: 'B', k: 'r15', op: '>=', t: 1, ok: r() < 0.5 ? 1 : 0 }, { w: 'R', k: 'pos', op: '>=', t: 80, ok: r() < 0.5 ? 1 : 0 }] });
    }
    const html = D.debateCard(list, {});
    shown += (html.match(/\(t -?[\d.]+ · \d일/g) || []).length; sure += (html.match(/ · 확실\)/g) || []).length;
  }
  assert.ok(shown > 50); assert.ok(sure / shown < 0.06, `확실 ${sure}/${shown}`);
  assert.match(D.debateCard([{ src: 'ZEN', at: iso(T0), market: 'KRW-A', dc: [{ w: 'B', k: 'r15', op: '>=', t: 1, ok: 1 }] }]), /'확실'은 5일부터, 날짜 수에 맞는 기준을 넘을 때만/);
});

// ── 서비스 워커 ─────────────────────────────────────────────────────────────
test('🔧 서비스 워커: 버전 pt-v198 · 모든 js 파일 목록에 있음', () => {
  const sw = read('sw.js');
  assert.match(sw, /^const V = 'pt-v228.276';$/m);
  for (const f of ['numbers.js', 'inspect.js', 'debatestats.js', 'agents.js', 'engine.js']) assert.ok(sw.includes(`'js/${f}'`), f);
});
