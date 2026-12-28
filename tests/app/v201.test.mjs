// 🔬 v201 수빈 전략 연구 · 📊 앱 전체 성적 시험 · 🛡 안전망
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const J = await import('../../app/js/journal.js');
const B = await import('../../app/js/buystr.js');
const U = await import('../../app/js/setups.js');
const R = await import('../../app/js/research.js');
const FT = await import('../../app/js/fulltest.js');
const SN = await import('../../app/js/safetynet.js');
const F = await import('./fixtures/v201fx.mjs');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const END = Date.parse('2026-12-22T00:00:00+09:00');
const clear = () => { mem.clear(); SN.snReset(); B.bsReset(); };

// ── 🔬 A ─────────────────────────────────────────────────────────────────────
test('🔬 규칙 검사: 모르는 특징·비교·칸 · 범위 밖 · 늘 참 · == 는 정수만 · 같은 특징 두 번 → 버림 · 맞는 것은 정리', () => {
  const ok = R.validRule({ all: [{ f: 'vol5x', op: '>=', a: 3 }, { f: 'rsi14', op: 'between', a: 55, b: 65 }, { f: 'ema20up', op: '==', a: 1 }], side: 'buy', why: '<b>급등</b> 앞' });
  assert.equal(ok.ok, true); assert.deepEqual(ok.rule.all.map(c => c.f), ['ema20up', 'rsi14', 'vol5x'], '특징 이름 순'); assert.equal(ok.rule.why, 'b급등/b 앞', '꺾쇠 지움');
  const bad = [
    [{ all: [{ f: 'evil', op: '>=', a: 1 }], side: 'buy' }, /모르는 특징/],
    [{ all: [{ f: '__proto__', op: '>=', a: 1 }], side: 'buy' }, /모르는 특징/],
    [{ all: [{ f: 'rsi14', op: '!=', a: 1 }], side: 'buy' }, /모르는 비교/],
    [{ all: [{ f: 'rsi14', op: '>=', a: 150 }], side: 'buy' }, /범위 밖/],
    [{ all: [{ f: 'rsi14', op: 'between', a: 70, b: 60 }], side: 'buy' }, /범위 밖/],
    [{ all: [{ f: 'rsi14', op: '>=', a: 0 }], side: 'buy' }, /늘 참/],
    [{ all: [{ f: 'rsi14', op: '==', a: 50 }], side: 'buy' }, /정수 특징/],
    [{ all: [{ f: 'rsi14', op: '>=', a: '50' }], side: 'buy' }, /범위 밖/],
    [{ all: [{ f: 'rsi14', op: '>=', a: 50 }, { f: 'rsi14', op: '<=', a: 60 }], side: 'buy' }, /두 번/],
    [{ all: [{ f: 'rsi14', op: '>=', a: 50, code: 'x' }], side: 'buy' }, /모르는 칸/],
    [{ all: [{ f: 'rsi14', op: '>=', a: 50 }], side: 'buy', eval: '1' }, /모르는 칸/],
    [{ all: [{ f: 'rsi14', op: '>=', a: 50 }], side: 'sell' }, /side/],
    [{ all: [], side: 'buy' }, /조건 수/],
    [{ all: Array.from({ length: 5 }, (_, k) => ({ f: R.FEAT_KEYS[k], op: '>=', a: 0.5 })), side: 'buy' }, /조건 수/],
  ];
  for (const [x, re] of bad) { const v = R.validRule(x); assert.equal(v.ok, false, JSON.stringify(x)); assert.match(v.why, re); }
  assert.equal(R.match(ok.rule, { vol5x: 3, rsi14: 60, ema20up: 1 }), true);
  assert.equal(R.match(ok.rule, { vol5x: 2.9, rsi14: 60, ema20up: 1 }), false); assert.equal(R.match(ok.rule, { vol5x: 3, rsi14: null, ema20up: 1 }), false);
  assert.match(R.ruleKo(ok.rule), /EMA20 오름 · RSI\(14\) 55~65 · 거래대금\(평소 대비 배\) 3↑ → 🟢 살 자리/);
  // AI 답 고르기: between 아니면 b(0) 무시 · 비슷한 것·이미 쓰는 것과 비슷하면 뺌 · 최대 5개
  const p = R.rsPick({ rules: [{ all: [{ f: 'vol5x', op: '>=', a: 3, b: 0 }], side: 'buy', why: 'a' }, { all: [{ f: 'vol5x', op: '>=', a: 3.5, b: 0 }], side: 'buy', why: 'b' }, { all: [{ f: 'zzz', op: '>=', a: 3, b: 0 }], side: 'buy', why: 'c' }, ...Array.from({ length: 8 }, (_, k) => ({ all: [{ f: 'hourK', op: '==', a: k * 3, b: 0 }], side: 'avoid', why: 'h' }))] }, [{ all: [{ f: 'hourK', op: '==', a: 0 }], side: 'avoid' }]);
  assert.equal(p.rules.length, 5); assert.equal(p.rules[0].all[0].a, 3); assert.ok(p.bad.includes('비슷함')); assert.ok(p.bad.some(x => /모르는 특징/.test(x)));
  assert.equal(R.rsPick(null).rules.length, 0);
});

test('🔬 90일 시험: 심은 급등 → 살 규칙 합격 · 심은 급락 → 피할 규칙 합격 · 그냥 규칙 탈락 · 코인 5개·100번 미만이면 안 믿음', async () => {
  const rules = [{ all: [{ f: 'vol5x', op: '>=', a: 4 }], side: 'buy' }, { all: [{ f: 'vol5x', op: '>=', a: 4 }], side: 'avoid' }, { all: [{ f: 'rsi14', op: '>=', a: 50 }], side: 'buy' }];
  const run = async (plant, k = 6) => { const acc = R.btInit(rules); for (let i = 0; i < k; i++) await R.btCoin(acc, F.series(i + 1, 2400, plant), { rt: 0.18 }); return R.btDone(acc, 0.08); };
  const up = await run('up');
  assert.equal(up[0].pass, true, JSON.stringify(up[0])); assert.equal(up[0].trusted, true); assert.ok(up[0].edge > up[0].se);
  assert.equal(up[1].pass, false, '오르는 자리는 피할 자리 아님'); assert.equal(up[2].pass, false, 'RSI 50↑ 만으로는 기준선보다 확실히 안 나음');
  const dn = await run('down');
  assert.equal(dn[0].pass, false); assert.equal(dn[1].pass, true); assert.ok(dn[1].pen >= 0.05 && dn[1].pen <= 0.5);
  const few = await run('up', 3); assert.equal(few[0].trusted, false); assert.equal(few[0].pass, false, '코인 3개면 안 믿음');
  // 같은 입력 → 같은 답
  assert.deepEqual(await run('up'), up);
  // 판정 순수 함수: 문턱보다 작으면 탈락
  assert.equal(R.btJudge({ n: 200, sum: 200 * 0.1, sq: 200 * 0.0101, w: 120, coins: 6 }, { n: 1000, sum: 0, sq: 1000 * 0.04 }, 'buy', 0.15).pass, false);
  assert.equal(R.btJudge({ n: 200, sum: 200 * 0.3, sq: 200 * 0.0901, w: 120, coins: 6 }, { n: 1000, sum: 0, sq: 1000 * 0.04 }, 'buy', 0.15).pass, true);
});

test('🔬 그림자 → 채택 → 은퇴: 기준선 초과(x) 30줄에서 딱 한 번 판정 · 2 SE · 1시간 묶음 SE · 살 규칙은 손익도 + · 채점 못 한 줄 많으면 은퇴 · 피할 규칙은 반대', () => {
  const mk = (side, xs, o = {}) => ({ id: 'rs:1', n: 1, all: [{ f: 'vol5x', op: '>=', a: 4 }], side, stage: 'shadow', sh: xs.map(([net, x], k) => ({ t: k * 60, m: 'KRW-A', net, x })), ...o });
  const good = k => [0.3 + (k % 3) * 0.05, 0.25 + (k % 3) * 0.05];
  const r = mk('buy', Array.from({ length: 29 }, (_, k) => good(k)));
  assert.equal(R.stepRule(r), null, '29줄은 아직');
  r.sh.push({ t: 99 * 60, m: 'KRW-A', net: 0.3 }); assert.equal(R.stepRule(r), null, '초과(x) 없는 줄은 안 셈');
  r.sh.at(-1).x = 0.25; assert.equal(R.stepRule(r, 5), 'proven'); assert.equal(r.stage, 'proven'); assert.equal(r.vn, 30); assert.ok(r.vx > 0.2);
  for (let k = 0; k < 30; k++) r.sh.push({ t: (200 + k) * 60, m: 'KRW-B', net: 0.1, x: -0.1 - (k % 2) * 0.05 });
  assert.equal(R.stepRule(r, 9), 'retired', '손익은 + 지만 기준선보다 못함'); assert.match(r.whyOff, /최근 30줄/);
  // 시장 전체가 올라 손익만 + (기준선보다 안 나음) → 채택 안 함 · 한 번 판정 뒤 은퇴
  const beta = mk('buy', Array.from({ length: 30 }, (_, k) => [0.4 + (k % 2) * 0.1, (k % 2 ? 0.05 : -0.05)]));
  assert.equal(R.stepRule(beta), 'retired'); assert.match(beta.whyOff, /증명 못 함/);
  // 초과는 + 인데 평균 손익이 − 면 살 규칙 채택 안 함
  assert.equal(R.stepRule(mk('buy', Array.from({ length: 30 }, (_, k) => [-0.1 - (k % 2) * 0.02, 0.3 + (k % 2) * 0.02]))), 'retired');
  // 같은 시간에 몰린 줄: 묶음 SE 가 커서 채택 안 함 (보통 SE 로는 합격했을 것)
  const clu = mk('buy', Array.from({ length: 30 }, () => [1, 0]));
  clu.sh.forEach((z, k) => { z.t = k < 15 ? 0 : 600; z.x = k < 15 ? 0.9 + (k % 3) * 0.01 : -0.3 + (k % 3) * 0.01; });
  const iid = (() => { const xs = clu.sh.map(z => z.x), m = xs.reduce((a, x) => a + x, 0) / 30, v = xs.reduce((a, x) => a + (x - m) ** 2, 0) / 29; return { m, se: Math.sqrt(v / 30) }; })();
  assert.ok(iid.m > 2 * iid.se, '보통 SE 로는 합격'); assert.ok(R.cse(clu.sh).se > iid.se * 2); assert.equal(R.stepRule(clu), 'retired');
  // 채점 못 한 줄(후보에서 빠짐)이 채점한 줄보다 많으면 치우침 → 은퇴
  const dr = mk('buy', Array.from({ length: 30 }, (_, k) => good(k)), { drop: 31 }); assert.equal(R.stepRule(dr), 'retired'); assert.match(dr.whyOff, /치우침/);
  const a = mk('avoid', Array.from({ length: 30 }, (_, k) => [-0.4 + (k % 2) * 0.1, -0.3 + (k % 2) * 0.1])); assert.equal(R.stepRule(a), 'proven', '피할 규칙: 초과가 − 로 확실');
  // 엿보기 없음: 30줄째 한 번만 · 그 뒤 줄이 늘어도 다시 판정 안 함
  const once = mk('buy', Array.from({ length: 30 }, (_, k) => [0.1, (k % 2 ? 0.05 : -0.04)])); assert.equal(R.stepRule(once), 'retired');
  for (let k = 0; k < 30; k++) once.sh.push({ t: (300 + k) * 60, m: 'KRW-A', net: 0.5, x: 0.5 }); assert.equal(R.stepRule(once), null); assert.equal(once.stage, 'retired');
});

test('🔬 시험 통계: z 는 2↑ · 후보가 많으면 더 엄함(본페로니) · 묶음 SE · 기준선 SE 더함 · 최근 48시간 빼고 시험', async () => {
  assert.equal(R.zOf(1), 2); assert.ok(R.zOf(5) > 2.5 && R.zOf(5) < 2.7, String(R.zOf(5)));
  const x = { n: 4, sum: 4, sq: 4 + 4 * 0.01, g: { 1: [2, 2.2], 2: [2, 1.8] } };
  assert.ok(R.seOf(x) >= R.seOf({ n: 4, sum: 4, sq: 4.04 }));
  // 같은 기준선·같은 규칙이라도 후보 5개면 탈락할 수 있음
  const xr = { n: 200, sum: 200 * 0.3, sq: 200 * (0.09 + 0.6 * 0.6), w: 120, coins: 6 }, b = { n: 1000, sum: 0, sq: 1000 * 0.04 };
  const j1 = R.btJudge(xr, b, 'buy', 0.15, 1), j5 = R.btJudge(xr, b, 'buy', 0.15, 5);
  assert.ok(j1.edge > j1.z * j1.seD && j1.pass, JSON.stringify(j1)); assert.ok(j5.z > j1.z);
  assert.ok(j1.seD > j1.se, '차이 SE 는 기준선 SE 도 더함');
  // 최근 48시간 빼기: endT 뒤 거래 0
  const S = F.series(1, 2400, 'up'), endT = S.t[1500];
  const all = R.btInit([{ all: [{ f: 'vol5x', op: '>=', a: 4 }], side: 'buy' }]); await R.btCoin(all, S, { rt: 0.18 });
  const cut = R.btInit([{ all: [{ f: 'vol5x', op: '>=', a: 4 }], side: 'buy' }]); await R.btCoin(cut, S, { rt: 0.18, endT });
  assert.ok(cut.r[0].n > 0 && cut.r[0].n < all.r[0].n); assert.ok(cut.b.n < all.b.n);
  assert.ok(Object.keys(cut.r[0].g).every(k => (+k + 1) * 240 > 0 && +k * 240 <= endT), '묶음은 끝 전');
});

test('🔬 스캔마다: 맞으면 그림자 줄 → 60분 뒤 채점 · 같은 코인 60분 안 한 번 · 채택된 살 규칙은 📐 자리 rs:<n> · 피할 규칙은 감점', () => {
  clear();
  const Sx = F.series(3, 700, null), bars = F.barsOf(Sx), last = bars.length - 14, rt = 0.18;
  const now0 = (Sx.t[last] + 10) * 60e3; // 봉 last 가 닫힌 뒤
  // 지금 봉 특징에 딱 맞는 규칙 (rsi14 · between 넓게)
  const I = U.prep(U.colsOf(bars.slice(0, last + 1), 5, now0)), fv = R.featAt(U.colsOf(bars.slice(0, last + 1), 5, now0), I, last);
  const rule = { all: [{ f: 'rsi14', op: 'between', a: Math.max(0, +(fv.rsi14 - 5).toFixed(2)), b: Math.min(100, +(fv.rsi14 + 5).toFixed(2)) }], side: 'buy' };
  const st = { n: 1, list: [{ id: 'rs:1', n: 1, ...rule, ko: R.ruleKo(rule), stage: 'shadow', bt: { ev: 0.3, n: 200 }, sh: [], pd: [] }], hist: [], log: [] };
  let saved = 0; const put = () => { saved++; };
  const su0 = { id: null, ev: null, pen: 0, part: 0, anti: [] };
  const a = R.rsLive('KRW-X', bars.slice(0, last + 1), su0, { rt, now: now0, st, put });
  assert.deepEqual(a, su0, '그림자는 자리를 안 바꿈'); assert.equal(st.list[0].pd.length, 1); assert.equal(saved, 1);
  assert.equal(st.bpd.length, 1, '같은 때 기준선 줄도 적음'); assert.equal(st.list[0].pd[0].rt, rt, '그때 비용도 적음');
  R.rsLive('KRW-X', bars.slice(0, last + 1), su0, { rt, now: now0 + 60e3, st, put }); assert.equal(st.list[0].pd.length, 1, '같은 봉 두 번 안 적음'); assert.equal(st.bpd.length, 1);
  const nowE = (Sx.t[Sx.n - 1] + 10) * 60e3;
  R.rsLive('KRW-X', bars, su0, { rt, now: nowE, st, put });
  assert.equal(st.list[0].sh.length, 1, '60분 뒤 채점'); assert.equal(st.list[0].pd.length, 0); assert.ok(Number.isFinite(st.list[0].sh[0].net)); assert.equal(st.base.length, 1);
  assert.equal(st.list[0].sh[0].x, undefined, '기준선 초과는 2시간 뒤');
  // 같은 때 다른 코인 기준선 3줄 → 2시간 뒤 x = 손익 − 기준선 평균 (같은 코인 기준선은 안 씀)
  const t0 = st.list[0].sh[0].t; st.base.push(...[0.1, 0.2, 0.3].map((net, k) => ({ t: t0 + k * 5, m: `KRW-B${k}`, net })));
  R.rsLive('KRW-X', bars, su0, { rt, now: t0 * 60e3 + 2.1 * 3600e3, st, put });
  assert.equal(st.list[0].sh[0].x, +(st.list[0].sh[0].net - 0.2).toFixed(3));
  // 4시간 방향: 받은 봉으로 셈하지 않고 chartfeat(cf.d) 값 · 없으면 그 조건은 안 맞음
  const rH = { all: [{ f: 'h4', op: '==', a: 0 }], side: 'buy' };
  const sH = () => ({ n: 9, list: [{ id: 'rs:9', n: 9, ...rH, ko: R.ruleKo(rH), stage: 'shadow', bt: {}, sh: [], pd: [] }], hist: [], log: [] });
  const h0 = sH(); R.rsLive('KRW-X', bars.slice(0, last + 1), su0, { rt, now: now0, st: h0, put }); assert.equal(h0.list[0].pd.length, 0, 'cf 없으면 h4 조건 안 맞음');
  const h1 = sH(); R.rsLive('KRW-X', bars.slice(0, last + 1), su0, { rt, now: now0, st: h1, put, cf: { d: [0, 1, 0] } }); assert.equal(h1.list[0].pd.length, 1, 'cf.d[2] = 0 → 맞음');
  const h2 = sH(); R.rsLive('KRW-X', bars.slice(0, last + 1), su0, { rt, now: now0, st: h2, put, cf: { d: [0, 1, 1] } }); assert.equal(h2.list[0].pd.length, 0);
  // 6시간 지나도 채점 못 하면 버리고 '채점 못 함' 셈
  const lost = { n: 1, list: [{ ...st.list[0], all: [{ f: 'vol5x', op: '>=', a: 49 }], sh: [], pd: [{ t: Sx.t[last], m: 'KRW-GONE' }], drop: 0 }], hist: [], log: [], bpd: [{ t: Sx.t[last], m: 'KRW-GONE' }], base: [] };
  R.rsLive('KRW-X', bars.slice(0, last + 1), su0, { rt, now: now0 + 7 * 3600e3, st: lost, put }); assert.equal(lost.list[0].drop, 1); assert.equal(lost.bpd.filter(p => p.m === 'KRW-GONE').length, 0);
  // 채택된 살 규칙 → 📐 자리 (기대 = min(시험, 그림자 판정 때 기준선 초과) · 승률은 낮은 쪽)
  const pv = { n: 2, list: [{ ...st.list[0], id: 'rs:2', n: 2, stage: 'proven', vx: 0.2, bt: { ev: 0.3, n: 200, w: 40, m: 0.35 }, sh: Array.from({ length: 30 }, (_, k) => ({ t: k, m: 'KRW-Q', net: k % 2 ? 0.5 : -0.1 })), pd: [] }], hist: [], log: [] };
  const b = R.rsLive('KRW-X', bars.slice(0, last + 1), { ...su0, ev: null }, { rt, now: now0, st: pv, put });
  assert.equal(b.id, 'rs:2'); assert.equal(b.ev, 0.2, 'min(시험 0.3, 초과 0.2)'); assert.equal(b.st.w, 40); assert.equal(b.st.n, 200); assert.ok(b.stopPct > 0 && b.targetPct > 0); assert.ok(b.stopPx < b.price || b.stopPx < Sx.c[last]);
  const c = R.rsLive('KRW-X', bars.slice(0, last + 1), { ...su0, id: 'pb', ev: 0.5 }, { rt, now: now0, st: pv, put }); assert.equal(c.id, 'pb', '더 좋은 자리는 그대로');
  // 피할 규칙 → 감점
  const av = { n: 3, list: [{ ...pv.list[0], id: 'rs:3', n: 3, side: 'avoid', stage: 'proven', bt: { pen: 0.2 }, sh: Array.from({ length: 30 }, (_, k) => ({ t: k, m: 'KRW-Q', net: -0.3, x: -0.2 })) }], hist: [], log: [] };
  const d = R.rsLive('KRW-X', bars.slice(0, last + 1), { ...su0, id: 'pb', ev: 0.5, part: 2 }, { rt, now: now0, st: av, put });
  assert.equal(d.id, 'pb'); assert.equal(d.ev, 0.3); assert.equal(d.pen, 0.2); assert.equal(d.part, 1.2); assert.equal(d.anti.at(-1).id, 'rs:3');
  // ⚙ 끔 · 자리 없음 · 깨진 입력 → 그대로
  assert.equal(R.rsLive('KRW-X', bars, su0, { on: false, st: pv, put }), su0); assert.equal(R.rsLive('KRW-X', bars, null, { st: pv, put }), null); assert.equal(R.rsLive('KRW-X', 'x', su0, { st: pv, put }), su0);
});

test('🔬 하루 한 번 (01시 뒤 · 저장) · 연구 비용 한도 · 예산 · 자료 없으면 AI 안 부름 · 탈락/합격 기록 · 수빈 보고 요약', async () => {
  clear();
  const cfg = { claudeKey: 'k', aiDailyBudgetKRW: 30000, research: 'on', style: 'scalp', chartScalp: 'on', mode: 'dry', feePct: 0.04, slippagePct: 0.05, buyStrength: 'normal' };
  const T = Date.parse('2026-12-22T01:30:00+09:00');
  assert.equal(R.rsSkip({ cfg, ready: true, now: Date.parse('2026-12-22T00:30:00+09:00'), coins: 9 }), '01시 전');
  assert.equal(R.rsSkip({ cfg: { ...cfg, research: 'off' }, ready: true, now: T, coins: 9 }), '⚙에서 꺼짐');
  assert.equal(R.rsSkip({ cfg, ready: true, now: T, coins: 9, costToday: 300 }), '연구 하루 한도 300원');
  assert.equal(R.rsSkip({ cfg, ready: true, now: T, coins: 9, st: { day: { aiKRW: 30000 } } }), '오늘 AI 예산 다 씀');
  assert.equal(R.rsSkip({ cfg, ready: true, now: T, coins: 2 }), '받아 둔 차트 코인 모자람');
  assert.equal(R.rsSkip({ cfg, ready: true, now: T, coins: 9, day: { date: '2026-12-22', done: 1 } }), '오늘 연구 끝');
  assert.equal(R.rsSkip({ cfg, ready: true, now: T, coins: 9, day: { date: '2026-12-21', done: 1 } }), '');
  // 엔진 메서드로: 가짜 AI · 가짜 차트 저장소
  const series = Array.from({ length: 6 }, (_, k) => ({ ...F.series(k + 1, 2400, 'up', T), m: `KRW-C${k}` }));
  const cc = { idx: Object.fromEntries(series.map(s => [`${s.m}|5`, { m: s.m, u: 5, n: s.n }])), load: async m => series.find(s => s.m === m) };
  let asks = 0; const llm = { ready: true, ask: async q => { asks++; assert.equal(q.who, 'CHIEF_RS'); assert.ok(q.schema.properties.rules); return { usd: 0.05, json: { rules: [{ all: [{ f: 'vol5x', op: '>=', a: 4, b: 0 }], side: 'buy', why: '급등 앞 거래대금' }, { all: [{ f: 'rsi14', op: '>=', a: 50, b: 0 }], side: 'buy', why: 'x' }, { all: [{ f: 'nope', op: '>=', a: 1, b: 0 }], side: 'buy', why: 'y' }] } }; } };
  const said = [], eng = { cfg, st: { day: { aiKRW: 0 } }, llm, yrCache: cc, ui: { say: (w, t) => said.push(t), busy: () => {} }, busy: false };
  const r0 = await R.methods.rsTick.call(eng, T); assert.equal(asks, 0, '자료(거래·급등) 없으면 AI 안 부름'); assert.equal(r0.row.skip, '자료 없음 (AI 안 부름)');
  S.save('rsDay', {}); eng.rsAt = 0;
  const op = (S0, i) => new Date((S0.t[i] + 540) * 60e3).toISOString().slice(0, 19) + '+09:00';
  S.save('journal', [{ at: new Date(T - 3600e3).toISOString(), opened: op(series[0], 2300), market: 'KRW-C0', mode: 'dry', pnl: -500, pct: -0.6, why: 'stop' }, { at: new Date(T - 3500e3).toISOString(), opened: op(series[1], 2350), market: 'KRW-C1', mode: 'dry', pnl: 900, pct: 0.9, why: 'target' }]);
  const r1 = await R.methods.rsTick.call(eng, T + 60e3);
  assert.equal(asks, 1); assert.equal(r1.row.cand, 2, '모르는 특징은 버림'); assert.equal(r1.row.pass, 1, JSON.stringify(r1.row)); assert.equal(r1.row.krw, 73);
  const st = R.rsState(); assert.deepEqual(st.list.map(x => x.stage).sort(), ['fail', 'shadow']); assert.equal(st.list.find(x => x.stage === 'shadow').id, `rs:${st.list.find(x => x.stage === 'shadow').n}`);
  assert.match(U.SU_KO[st.list.find(x => x.stage === 'shadow').id], /🔬 수빈 #/);
  eng.rsAt = 0; const r2 = await R.methods.rsTick.call(eng, T + 3 * 3600e3); assert.equal(r2.skip, '오늘 연구 끝'); assert.equal(asks, 1, '하루 한 번 (저장)');
  assert.ok(said.some(t => /후보 2개 → 90일 시험 합격 1개/.test(t)));
  assert.deepEqual(R.rsBrief().shadow, 1);
  const html = R.rsCard(cfg); assert.match(html, /오늘 후보/); assert.match(html, /👻 그림자/); assert.match(html, /✗ 탈락/);
  // 연구 비용 한도: 오늘 CHIEF_RS 300원 쓰면 다음 날 전이라도 안 부름 (날짜 바뀐 뒤)
  const T2 = T + 864e5; J.addCost('2026-12-23', 'CHIEF_RS', 300); eng.rsAt = 0;
  assert.equal((await R.methods.rsTick.call(eng, T2)).skip, '연구 하루 한도 300원'); assert.equal(asks, 1);
});

test('🔬 검사 고침: 빠진 코인도 받아 둔 차트로 채점 · 오래된 봉이면 밤 자료 안 씀 · 자료 없음이 그림자 줄을 안 덮음 · AI 답 받자마자 하루 한 번 표시 · 잘린 답 표시', async () => {
  clear();
  // 후보에서 빠진 코인: rsSweep 이 chartcache 로 채점 (기준선 줄도)
  const Sx = F.series(4, 700, null), last = 600, t = Sx.t[last], now = (Sx.t[Sx.n - 1] + 10) * 60e3;
  const rule = { all: [{ f: 'vol5x', op: '>=', a: 49 }], side: 'buy' };
  const st = { n: 1, list: [{ id: 'rs:1', n: 1, ...rule, ko: R.ruleKo(rule), stage: 'shadow', bt: {}, sh: [], pd: [{ t, m: 'KRW-OUT', rt: 0.2 }] }], hist: [], log: [], bpd: [{ t, m: 'KRW-OUT', rt: 0.2 }, { t: Sx.t[Sx.n - 2], m: 'KRW-OUT' }], base: [] };
  let loads = 0; const n = await R.rsSweep({ loadS: async m => { loads++; return m === 'KRW-OUT' ? Sx : null; }, now, st, put: () => {} });
  assert.equal(loads, 1); assert.equal(n, 2); assert.equal(st.list[0].sh.length, 1); assert.equal(st.list[0].pd.length, 0); assert.equal(st.base.length, 1); assert.equal(st.bpd.length, 1, '아직 60분 안 지난 줄은 그대로');
  // 밤 자료: 그때까지 차트가 없으면 (마지막 봉이 오래됨) 안 씀
  const S6 = F.series(5, 400, null), endMs = (S6.t[S6.n - 1] + 5) * 60e3;
  const trade = at => ({ at: new Date(at + 600e3).toISOString(), opened: new Date(at).toISOString(), market: 'KRW-A', mode: 'dry', pnl: -1, pct: -0.5, why: 'stop' });
  const f1 = await R.rsFacts({ trades: [trade(endMs)], loadS: async () => S6, now: endMs + 3600e3, mode: 'dry' }); assert.equal(f1.stopped.length, 1);
  const f2 = await R.rsFacts({ trades: [trade(endMs + 3 * 3600e3)], loadS: async () => S6, now: endMs + 4 * 3600e3, mode: 'dry' }); assert.equal(f2.stopped.length, 0, '3시간 전 봉으로 지금 거래 특징을 만들지 않음');
  // 자료 없음: 차트 읽는 동안 저장된 그림자 줄을 덮지 않음
  S.save('rsRules', { n: 1, list: [{ id: 'rs:1', n: 1, ...rule, ko: 'x', stage: 'shadow', sh: [], pd: [] }], hist: [], log: [] });
  const surges = [{ m: 'KRW-A', c: 'n', t0: endMs, up: 5 }];
  await R.rsNight({ llm: { ask: async () => { throw new Error('부르면 안 됨'); } }, loadS: async () => { const s1 = R.rsState(); s1.list[0].sh.push({ t: 1, m: 'KRW-Z', net: 0.1 }); R.rsSave(s1); return null; }, surges, now: endMs + 3600e3 });
  assert.equal(R.rsState().list[0].sh.length, 1, '덮지 않음'); assert.equal(R.rsState().log[0].skip, '자료 없음 (AI 안 부름)');
  // AI 답 받자마자 onAsk (시험 전에) · 잘린 답이면 표시
  const order = [];
  const row = await R.rsNight({ llm: { ask: async () => { order.push('ask'); return { usd: 0.01, json: null }; } }, loadS: async m => { order.push('load'); return S6; }, coins: ['KRW-A'], trades: [trade(endMs)], now: endMs + 3600e3, onAsk: () => order.push('done') });
  assert.deepEqual(order.slice(-2), ['ask', 'done']); assert.equal(row.skip, 'AI 답이 비었거나 잘림'); assert.equal(row.cand, 0);
  const order2 = [];
  await R.rsNight({ llm: { ask: async () => { order2.push('ask'); return { usd: 0.01, json: { rules: [{ all: [{ f: 'vol5x', op: '>=', a: 4, b: 0 }], side: 'buy', why: 'x' }] } }; } }, loadS: async () => { order2.push('load'); return S6; }, coins: ['KRW-A'], trades: [trade(endMs)], now: endMs + 3600e3, onAsk: () => order2.push('done') });
  assert.equal(order2.indexOf('done'), order2.indexOf('ask') + 1, '시험(차트 읽기) 전에 하루 한 번 표시'); assert.ok(order2.lastIndexOf('load') > order2.indexOf('done'));
});

// ── 📊 B ─────────────────────────────────────────────────────────────────────
test('📊 전체 시험: 같은 봉 → 같은 신호·같은 표 · 매수 강도 3 × 동시 보유 3 = 9줄 · 문턱·동시 보유·현금·최소 주문', async () => {
  const evOf = (m, id, s0) => 0.05 + s0 * 0.1, sig = async () => { const out = []; for (let k = 0; k < 4; k++) out.push(...await FT.ftCoin(F.series(k + 1, 2400, 'up'), { m: `KRW-C${k}`, evOf })); return out; };
  const a = await sig(), b = await sig();
  assert.ok(a.length > 100); assert.deepEqual(a, b, '같은 입력 → 같은 신호');
  const t1 = FT.ftTable(a), t2 = FT.ftTable(b);
  assert.equal(t1.length, 9); assert.deepEqual(t1, t2); assert.deepEqual(t1.map(r => `${r.pre}${r.maxOpen}`), ['safe8', 'safe15', 'safe30', 'normal8', 'normal15', 'normal30', 'aggr8', 'aggr15', 'aggr30']);
  const n = p => t1.find(r => r.pre === p && r.maxOpen === 15).n; assert.ok(n('safe') <= n('normal') && n('normal') <= n('aggr'), '엄할수록 덜 삼');
  for (const r of t1) { assert.ok(r.mdd >= 0); assert.ok(Number.isFinite(r.ret)); }
  // 돈 흐름 단위
  const s = (t, m, o = {}) => ({ t, m, id: 'pb', ev: 0.2, conf: 70, raw: 1, net: 1, min: 30, ...o });
  const x = FT.ftSim([s(0, 'A'), s(0, 'B'), s(0, 'C'), s(5, 'A'), s(40, 'D')], { pre: 'normal', maxOpen: 2, start: 100000 });
  assert.equal(x.n, 3, 'A·B 삼 · C 는 자리 없음 · 5분 뒤 A 는 이미 보유 · 40분엔 A·B 판 뒤 D'); assert.equal(x.win, 100);
  assert.equal(FT.ftSim([s(0, 'A', { ev: 0.1 })], { pre: 'safe' }).n, 0, '신중 기대 문턱 0.15'); assert.equal(FT.ftSim([s(0, 'A', { conf: 55 })], { pre: 'safe' }).n, 0, '확신도 60');
  assert.equal(FT.ftSim([s(0, 'A', { raw: 2.2 })], { pre: 'normal' }).n, 0, '손실 한도 2.0'); assert.equal(FT.ftSim([s(0, 'A', { raw: 2.2 })], { pre: 'aggr' }).n, 1);
  assert.equal(FT.ftSim([s(0, 'A')], { start: 4000 }).n, 0, '최소 주문 5,000원');
  const dd = FT.ftSim([s(0, 'A', { net: 10 }), s(40, 'A', { net: -20 })], { maxOpen: 1, start: 100000 }); assert.equal(dd.mdd, 20); assert.equal(dd.by.pb.n, 2);
  assert.equal(FT.confOf(0.5, 0.1), 65);
  // 🔧 검사: 낙폭은 들고 있는 동안 손실도 셈 (동시에 들고 있다가 둘 다 손실 → 판 뒤가 아니라 산 순간 반영)
  const both = FT.ftSim([s(0, 'A', { net: -10, min: 100 }), s(1, 'B', { net: 20 })], { maxOpen: 2, start: 100000 });
  assert.equal(both.mdd, 5, '예전 방식(판 뒤만)이면 4.55');
  // ⚙ maxLossPct 직접 적은 값 · 맞춘 문턱 → 표에 반영 (bsKnobs)
  const cfgL = { maxLossPct: 3 }, rowsL = FT.ftTable([s(0, 'A', { raw: 2.8 })], { cfg: cfgL });
  assert.equal(rowsL.find(r => r.pre === 'safe').n, 1, '직접 적은 3% 가 이김'); assert.equal(FT.ftTable([s(0, 'A', { raw: 2.8 })]).find(r => r.pre === 'aggr').n, 0);
  // 실제 크기 계산 (sizePlan): 한 번 손실 한도로 크기 · 너무 작으면 안 삼
  const cfgS = { feePct: 0.04, slippagePct: 0.05, riskPerTradePct: 1, maxPositionPct: 20, minSizePct: 50 };
  const sz = FT.ftSim([s(0, 'A', { sp: 1, atr: 0.5, net: 1 })], { start: 1e6, cfg: cfgS, maxOpen: 15 });
  assert.equal(sz.n, 1); assert.ok(Math.abs(sz.end - (1e6 + 1e6 * 0.2 * 0.01)) < 100, String(sz.end));
  assert.equal(FT.ftSim([s(0, 'A', { sp: 1, atr: 0.5 })], { start: 20000, cfg: cfgS }).n, 0, '5,000원 못 채움');
});

test('📊 나눠 돌림 · 멈춤 · 결과 저장 · 차트 없음 · 카드 (AI 판단 빼고 코드만)', async () => {
  clear();
  const series = Array.from({ length: 4 }, (_, k) => ({ ...F.series(k + 1, 1500, 'up'), m: `KRW-C${k}` }));
  const cc = { idx: Object.fromEntries(series.map(s => [`${s.m}|5`, { m: s.m, u: 5, n: s.n }])), load: async m => series.find(s => s.m === m) };
  let k = 0; const c1 = await FT.ftRun({ cc, stop: () => ++k > 2 }); assert.deepEqual(c1, { cancelled: true }); assert.equal(FT.ftLast(), null, '멈추면 저장 안 함');
  assert.equal(await FT.ftCoin(series[0], { evOf: () => 0.2, pause: async () => {}, stop: () => true }), null);
  const pr = []; const r = await FT.ftRun({ cc, onProg: (f, t) => pr.push(f), st: { coins: {} } });
  assert.equal(r.coins, 4); assert.equal(r.rows.length, 9); assert.equal(r.sigs, 0, '1년 성적이 없으면(믿을 수 없음) 코드만으론 안 삼'); assert.equal(pr.at(-1), 1);
  assert.deepEqual(FT.ftLast().rows.length, 9);
  assert.match((await FT.ftRun({ cc: null })).error, /받아 둔 차트/);
  const h = FT.ftCard(FT.ftLast()); assert.match(h, /AI 판단 빼고 코드만/); assert.match(h, /id="ft-run"/); assert.match(h, /🛡 신중 · 8/);
  assert.match(FT.ftCard(null, undefined, '30% · KRW-A'), /id="ft-stop"/);
});

// ── 🛡 C ─────────────────────────────────────────────────────────────────────
const NOW = Date.parse('2026-12-22T15:00:00+09:00');
const tr = (dayBack, hour, pnl, o = {}) => ({ at: new Date(NOW - dayBack * 864e5 - (15 - hour) * 3600e3).toISOString(), market: 'KRW-A', mode: 'dry', pnl, pct: pnl / 1000, why: pnl < 0 ? 'stop' : 'target', ...o });
const hist = () => { const out = []; for (let d = 1; d <= 12; d++) { out.push(tr(d, 10, d % 2 ? 4000 : -3000), tr(d, 11, d % 3 ? -2000 : 2500), tr(d, 12, 1500)); } return out; };

test('🛡 안전망: 하루 손실 · 연속 손실 · 오늘 낙폭이 평소보다 훨씬 크면 켜짐 · 작은 숫자(바닥)·평소 범위는 안 켜짐', () => {
  const h = hist();
  const big = SN.snCheck([...h, tr(0, 9, -30000), tr(0, 10, -35000)], { now: NOW, mode: 'dry' });
  assert.equal(big.trip, true); assert.ok(big.why.some(w => w.k === 'loss')); assert.ok(big.why.some(w => w.k === 'dd')); assert.equal(big.days, 12);
  const small = SN.snCheck([...h, tr(0, 9, -9000), tr(0, 10, 3000)], { now: NOW, mode: 'dry' }); assert.equal(small.trip, false, '평소 범위'); assert.equal(small.thr.loss, 20000, '바닥 2만 원');
  assert.equal(SN.snCheck([...h, tr(0, 9, -30000)], { now: NOW, mode: 'dry', equity: 5e6 }).trip, false, '자산 500만 원이면 바닥 5만 원');
  const run = SN.snCheck([...h, ...[9, 10, 11, 12, 13].map(x => tr(0, x, -500))], { now: NOW, mode: 'dry' });
  assert.equal(run.now.run, 5); assert.equal(run.trip, true); assert.deepEqual(run.why.map(w => w.k), ['run']);
  assert.equal(SN.snCheck([...h, ...[9, 10, 11, 12].map(x => tr(0, x, -500))], { now: NOW, mode: 'dry' }).trip, false, '4번까지는 평소');
  // 평소 기록 모자람 → 바닥 × 2
  const none = SN.snCheck([tr(0, 9, -30000)], { now: NOW, mode: 'dry' }); assert.equal(none.trip, false); assert.equal(none.thr.loss, 40000);
  assert.equal(SN.snCheck([tr(0, 9, -45000)], { now: NOW, mode: 'dry' }).trip, true);
  assert.equal(SN.snCheck([tr(0, 9, -45000, { mode: 'live' })], { now: NOW, mode: 'dry' }).trip, false, '다른 모드 안 셈');
  assert.equal(SN.snCheck([tr(0, 9, -45000, { gone: true })], { now: NOW, mode: 'dry' }).trip, false, '수동 정리 안 셈');
  assert.equal(SN.quant([1, 2, 3, 4], 0.5), 2.5); assert.equal(SN.median([]), null);
});

test('🛡 켜지면 오늘만 매수 강도 🛡 신중 · 🌵 가뭄 완화 멈춤 · 고른 값·손절 그대로 · 대표님 한 번 끄면 오늘은 다시 안 켬 · 다음 날 원래대로 · 수빈 보고 한 번', async () => {
  clear();
  const cfg = { buyStrength: 'aggr', mode: 'dry', claudeKey: 'k', aiDailyBudgetKRW: 30000, style: 'scalp', chartScalp: 'on' };
  S.save('buyStr', { day: B.kstDay(NOW), relax: 0, dry: 0, lastT: null, loss: 0 });
  assert.equal(B.bsKnobs(cfg, { now: NOW }).pre, 'aggr');
  S.save('journal', [...hist(), tr(0, 9, -30000), tr(0, 10, -35000)]);
  let asks = 0; const said = [];
  const eng = { cfg, st: { day: { aiKRW: 0 } }, llm: { ready: true, ask: async q => { asks++; assert.equal(q.who, 'CHIEF_SN'); return { usd: 0.01, json: { text: '오늘 손절이 몰렸어요. <b>평소</b>의 3배예요.' } }; } }, ui: { say: (w, t) => said.push(t) }, log: () => {}, equity: () => 1e6, snReport: SN.methods.snReport };
  const s = SN.methods.snTick.call(eng, NOW); assert.ok(s?.on); assert.match(said[0], /🛡 안전망: .*매수 강도 🛡 신중/);
  await new Promise(r => setTimeout(r, 20));
  assert.equal(asks, 1); assert.match(SN.snState(NOW + 5000).rep, /손절이 몰렸어요. b평소\/b/);
  B.bsReset(); const k = B.bsKnobs(cfg, { now: NOW + 5000 });
  assert.deepEqual([k.pre, k.eff, k.ev, k.conf, k.sn], ['safe', 'safe', 0.15, 60, true]); assert.match(B.bsLine(k), /🛡 안전망 \(오늘만\)/);
  assert.equal(cfg.buyStrength, 'aggr', '대표님이 고른 값은 그대로');
  assert.equal(B.bsKnobs(cfg, { now: NOW + 5000, relax: false }).pre, 'aggr', '1년 시험 계산(relax false)은 안 건드림');
  assert.equal(U.stopCapOf(cfg), 1.5, '손절 규칙 한도 고정 그대로');
  // 🌵 가뭄 완화: 켜진 동안 완화 안 씀 · 가뭄 시간도 안 셈
  S.save('buyStr', { day: B.kstDay(NOW), relax: 1, dry: 0, lastT: NOW - 600e3, loss: 0 });
  const cfgN = { ...cfg, buyStrength: 'normal' };
  assert.equal(B.bsKnobs(cfgN, { now: NOW + 6000 }).relax, 0);
  const bsEng = { cfg: cfgN, autoOn: true, ui: { say: () => {} }, hourPaused: () => false };
  B.methods.bsTick.call(bsEng, { picks: [1] }, { phase: 'trade' }, NOW + 7000, true); assert.equal(B.bsState(NOW + 7000).dry, 0, '안전망 동안 가뭄 안 셈');
  // 두 번째 검사: 이미 켬 → 다시 안 켬 · 보고도 한 번
  eng.snAt = 0; assert.equal(SN.methods.snTick.call(eng, NOW + 120e3), null); assert.equal(asks, 1);
  // 대표님 끔
  assert.equal(SN.snCancel(NOW + 200e3), true); assert.equal(SN.snOn(NOW + 200e3), false);
  B.bsReset(); assert.equal(B.bsKnobs(cfgN, { now: NOW + 201e3 }).relax, 1, '끄면 🌵 완화도 원래대로'); assert.equal(B.bsKnobs(cfg, { now: NOW + 201e3 }).pre, 'aggr');
  eng.snAt = 0; assert.equal(SN.methods.snTick.call(eng, NOW + 400e3), null, '오늘은 다시 안 켬');
  assert.match(SN.snCard(cfg, undefined, NOW + 400e3), /대표님이 끔/);
  // 다음 날: 새로 (어제 손실은 평소 기록으로)
  const D2 = NOW + 864e5; assert.equal(SN.snOn(D2), false); assert.equal(SN.snState(D2), null);
  // 🔧 검사: 수빈 보고 하루 비용 한도 100원 (다른 날 다시 켜져도 이미 100원 썼으면 사실만)
  { clear(); J.addCost(SN.kstDay(NOW), 'CHIEF_SN', 100); S.save('journal', [...hist(), tr(0, 9, -30000), tr(0, 10, -35000)]); const e2 = { ...eng, snAt: 0 }; const a0 = asks; SN.methods.snTick.call(e2, NOW); await new Promise(r => setTimeout(r, 20)); assert.equal(asks, a0, '한도 넘으면 AI 안 부름'); }
  // 손으로 산 모드는 안 봄
  assert.equal(SN.snStep({ trades: [tr(0, 9, -90000)], now: NOW, mode: 'hand' }), null);
});

test('🛡 안전망 카드: 켜짐이면 빨간 상자 + 한 번 끄기 버튼 · 평소엔 설명', () => {
  clear();
  assert.match(SN.snCard({}, undefined, NOW), /평소 범위 안/);
  SN.snStep({ trades: [...hist(), tr(0, 9, -80000)], now: NOW, mode: 'dry' });
  const h = SN.snCard({ buyStrength: 'normal' }, undefined, NOW + 3000); assert.match(h, /sn-on/); assert.match(h, /id="sn-cancel"/); assert.match(h, /손절·매도 규칙은 그대로/);
});

// ── 📦 ────────────────────────────────────────────────────────────────────────
test('📦 v201: SW 새 파일 · ⚙ research (기본 on · 화면 칸) · 기록 탭 카드 · 비용표 이름 · 수빈 보고에 연구 요약 · README · 버전 그대로', () => {
  const sw = read('app/sw.js'); for (const f of ['research', 'fulltest', 'safetynet']) assert.ok(sw.includes(`'js/${f}.js'`), f);
  assert.match(sw, /const V = 'pt-v228.160'/);
  assert.equal(S.DEFAULT_SETTINGS.research, 'on');
  const html = read('app/index.html'); assert.match(html, /<select name="research"><option value="on">/); for (const id of ['rscard', 'ftcard', 'sncard']) assert.ok(html.includes(`id="${id}"`), id);
  assert.match(read('app/js/settingsui.js'), /research: \['crew', '🔬 수빈 전략 연구'/);
  const main = read('app/js/main.js'); assert.match(main, /'CHIEF_RS' \? '🔬 수빈 연구'/); assert.match(main, /mountV201\(engine, esc, \$\)/); assert.match(main, /c\.research = f\.elements\.research\.value === 'off' \? 'off' : 'on'/);
  assert.match(read('app/js/chief.js'), /research: \(\(\) => \{ try \{ return rsBrief\(\); \}/);
  assert.match(read('app/js/market.js'), /su = rsLive\(m, bars, su,/);
  const eng = read('app/js/engine.js'); assert.match(eng, /this\.snTick\?\.\(\); if \(!this\.busy\) this\.rsTick/); assert.match(eng, /Object\.assign\(Engine\.prototype, rsMethods, snMethods\)/);
  assert.match(read('app/README.md'), /## 🔬📊🛡 v201/);
  for (const f of ['research', 'fulltest', 'safetynet']) assert.doesNotMatch(read(`app/js/${f}.js`), /claude-[a-z]+-\d/, '모델 이름 안 씀');
});
