// 🎯 직원별 맞춤 과외: 약점 찾기 · 우연 거르기(표본·회의·코인 판·앞뒤 절반·120번 시험) · 지시문(바뀌는 쪽) · 과외 효과 추적 · 카드
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const T = await import('../../app/js/tutor.js');
const { save, load, DEFAULT_SETTINGS } = await import('../../app/js/store.js');
const { preamble } = await import('../../app/js/agents.js');
const { splitSystem } = await import('../../app/js/llm.js');

const AG = ['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function rng(seed) {
  let s = seed;
  const U = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  const N = () => { let u = 0; while (!u) u = U(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * U()); };
  return { U, N };
}
const T0 = Date.parse('2026-12-01T00:00:00Z');
// 회의 meets 번 (step 분 간격 · 후보 k개 · 코인마다 새 이름 → 코인 판이 안 겹침). 민재(TARO)는 15분 상승에 점수를 몰아 줌, 기찬(NOVA)은 무작위, 재윤(DIANA)은 늘 0
//  eff(줄, 회의 번호): 결과(xr)에 더할 값 (심은 약점·강점). 없으면 진짜 차이 없는 무작위 기록
//  follow: 이 회의부터 민재가 과외를 따름 (15분 +1% 넘게 오른 코인엔 + 점수 안 줌)
function world({ meets = 266, seed = 7, eff = () => 0, step = 37, k = 3, start = T0, tag = 'W', follow = null } = {}) {
  const { N } = rng(seed), out = [];
  for (let m = 0; m < meets; m++) {
    const at = new Date(start + m * step * 60e3).toISOString(), shock = N();
    for (let j = 0; j < k; j++) {
      const r15 = +(N() * 1.2 + 0.4).toFixed(2), valX = +Math.exp(N() * 1.1).toFixed(2);
      const parts = { TARO: clamp(Math.round(r15 * 0.6 + N()), -2, 2), NOVA: clamp(Math.round(N()), -2, 2), DIANA: 0, Q: 0 };
      if (follow != null && m >= follow && r15 >= 1 && parts.TARO >= 1) parts.TARO = 0;
      const row = { src: 'TEAM', at, market: `KRW-${tag}${m}x${j}`, total: 1, need: 2, parts, rk: { r15, pos: Math.round(clamp(50 + r15 * 15 + N() * 20, 0, 100)), valX, buy: 55, rsi: 50, ema: true, btc: 0 } };
      row.xr = +(shock + N() * 0.6 + eff(row, m)).toFixed(2);
      out.push(row);
    }
  }
  return out;
}
const chase = r => r.parts.TARO >= 1 && r.rk.r15 >= 1; // 민재가 이미 오른 코인에 +1점 이상
const PLANT = r => (chase(r) ? -0.8 : 0) + (r.parts.NOVA >= 1 && r.rk.valX >= 3 ? 0.9 : 0); // 민재 약점 · 기찬 강점
const cellOf = (list, a, id) => T.tutorCell(T.tutorRows(list).filter(r => +r.parts[a] >= 1), T.sitOf(id));
const naiveT = (a, b) => { const m = x => x.reduce((s, v) => s + v, 0) / x.length, v = (x, mu) => x.reduce((s, y) => s + (y - mu) ** 2, 0) / (x.length - 1); return (m(a) - m(b)) / Math.sqrt(v(a, m(a)) / a.length + v(b, m(b)) / b.length); };

test('🎯 심은 약점: 민재 "15분 +1% 넘게 오른 코인" → 과외 한 줄 (정해진 말투 · 무게·순위 말 안 함) · 기찬 강점 한 줄 · 아무 일 없는 직원은 없음', () => {
  const v = T.tutorTips(world({ eff: PLANT }));
  const taro = v.by.TARO;
  assert.equal(taro.weak?.id, 'r15', JSON.stringify(taro));
  assert.ok(taro.weak.avg <= -T.TUTOR.minAvg && taro.weak.gap <= -0.3 && taro.weak.t <= -T.tNeed(T.dfOf(taro.weak)), JSON.stringify(taro.weak));
  assert.ok(taro.weak.g1 < 0 && taro.weak.g2 < 0);
  assert.match(taro.lines[0], /^🎯 맞춤 과외: 당신이 '15분에 이미 1% 넘게 오른 코인'에 \+1점 이상 줬을 때 그 코인은 같은 회의 후보 평균보다 0\.\d\d%p 덜 올랐어요 \(\d+건 · 우리 매도 규칙대로 팔았으면, 비용 뺌\)\. 이런 코인엔 근거가 분명히 더 강할 때만 \+ 점수를 주세요\.$/);
  assert.ok(taro.lines[0].includes(`${Math.abs(taro.weak.avg).toFixed(2)}%p`) && taro.lines[0].includes(`(${taro.weak.n}건`));
  const nova = v.by.NOVA;
  assert.equal(nova.good?.id, 'vhi', JSON.stringify(nova.good));
  assert.match(nova.lines.at(-1), /^🎯 잘 맞는 상황: 당신이 '거래대금이 평소 3배 넘게 터진 코인'에 \+1점 이상 줬을 때 그 코인은 같은 회의 후보 평균보다 \+0\.\d\d%p로 잘 맞혔어요 \(\d+건 · 같은 기준\)\. 그 판단은 유지하세요\.$/);
  for (const a of AG) {
    assert.ok(v.by[a].lines.length <= 2, a);
    for (const l of v.by[a].lines) assert.doesNotMatch(l, /무게|가중치|순위|발언권/, a);
  }
  assert.deepEqual(v.by.DIANA.lines, []); // +1점 이상 준 적 없음
  assert.equal(v.by.DIANA.n, 0);
  // 회의 때 시장 상황(비트코인·밤)은 말투가 다름
  assert.match(T.weakLine({ id: 'btc', avg: -0.5, n: 30 }), /^🎯 맞춤 과외: 비트코인이 15분에 0\.3% 넘게 빠졌을 때 당신이 \+1점 이상 준 코인은 같은 회의 후보 평균보다 0\.50%p 덜 올랐어요 \(30건 · .*\)\. 이럴 땐 근거가 분명히 더 강할 때만 \+ 점수를 주세요\.$/);
  assert.match(T.weakLine({ id: 'night', avg: -0.5, n: 30 }), /^🎯 맞춤 과외: 밤\(한국 0~7시\)에 당신이 \+1점 이상 준 코인은/);
});

test('🎯 상황은 회의 때 남긴 숫자(rk)로만: 단위(%, 0~100, 배수) · 값이 없으면 모름(어느 쪽에도 안 셈)', () => {
  const S = id => T.sitOf(id).f;
  const r = rk => ({ at: '2026-12-01T00:00:00.000Z', rk });
  assert.equal(S('r15')(r({ r15: 1 })), true); assert.equal(S('r15')(r({ r15: 0.99 })), false); assert.equal(S('r15')(r({})), null);
  assert.equal(S('top')(r({ pos: 80 })), true); assert.equal(S('bot')(r({ pos: 20 })), true); assert.equal(S('bot')(r({ pos: null })), null);
  assert.equal(S('vhi')(r({ valX: 3 })), true); assert.equal(S('vlo')(r({ valX: 0.9 })), true); assert.equal(S('vlo')(r({ valX: 1 })), false);
  assert.equal(S('buy')(r({ buy: 65 })), true); assert.equal(S('rsi')(r({ rsi: 70 })), true); assert.equal(S('rsi')(r({ rsi: null })), null);
  assert.equal(S('ema')(r({ ema: false })), true); assert.equal(S('ema')(r({ ema: true })), false); assert.equal(S('ema')(r({})), null);
  assert.equal(S('btc')(r({ btc: -0.3 })), true); assert.equal(S('btc')(r({ btc: -0.29 })), false);
  assert.equal(T.kstHour('2026-12-01T00:00:00.000Z'), 9);
  assert.equal(S('night')({ at: '2026-12-01T00:00:00.000Z', rk: null }), false);
  assert.equal(S('night')({ at: '2026-11-30T15:30:00.000Z', rk: null }), true); // 한국 0:30
  assert.equal(S('night')({ at: '2026-11-30T22:00:00.000Z', rk: null }), false); // 한국 7:00
});

test('🎯 자료가 적으면 과외 없음 (같은 약점이어도 회의 20번이면 말 안 함)', () => {
  const v = T.tutorTips(world({ meets: 20, eff: PLANT }));
  for (const a of AG) assert.deepEqual(v.by[a].lines, [], a);
  const c = cellOf(world({ meets: 20, eff: PLANT }), 'TARO', 'r15');
  assert.ok(c.n < T.TUTOR.minN || c.m < T.TUTOR.minM, JSON.stringify(c));
  assert.equal(T.tutorPass(c, -1), false);
});

test('🎯 앞 절반·뒤 절반 방향이 다르면 과외 없음 (전체 t 는 넘어도)', () => {
  const list = world({ eff: (r, m) => (chase(r) ? (m < 133 ? -1.6 : 0.35) : 0) });
  const c = cellOf(list, 'TARO', 'r15');
  assert.ok(c.t <= -T.tNeed(T.dfOf(c)) && c.gap <= -0.3 && c.avg <= -T.TUTOR.minAvg, `전체로는 기준을 넘는 차이 ${JSON.stringify(c)}`);
  assert.ok(c.g1 < 0 && c.g2 > 0, JSON.stringify(c));
  assert.equal(T.tutorPass(c, -1), false);
  assert.notEqual(T.tutorTips(list).by.TARO.weak?.id, 'r15');
});

test('🎯 한 회의에 몰린 표본: 회의 3번의 24건은 통과 못 함 (줄마다 세면 t 가 크게 나와도)', () => {
  const bg = world({ meets: 200, seed: 11 });
  for (const r of bg) r.rk.r15 = Math.min(r.rk.r15, 0.9); // 평소엔 15분 +1% 코인 없음
  const { N } = rng(5), big = [];
  for (let m = 0; m < 3; m++) {
    const at = new Date(T0 + (200 * 37 + 60 + m * 120) * 60e3).toISOString();
    for (let j = 0; j < 10; j++) big.push({ src: 'TEAM', at, market: `KRW-B${m}x${j}`, total: 1, need: 2, parts: j < 8 ? { TARO: 2 } : { TARO: 0 }, rk: { r15: j < 8 ? 2 : 0, pos: 50, valX: 1 }, xr: +(j < 8 ? -1.5 + N() * 0.5 : 1 + N() * 0.5).toFixed(2) });
  }
  const list = [...bg, ...big];
  const rows = T.tutorRows(list).filter(r => r.parts.TARO >= 1), c = T.tutorCell(rows, T.sitOf('r15'));
  assert.equal(c.n, 24); assert.equal(c.m, 3);
  const S = T.sitOf('r15').f;
  assert.ok(naiveT(rows.filter(r => S(r)).map(r => r.y), rows.filter(r => S(r) === false).map(r => r.y)) <= -2.5, '줄마다 세면 우연 기준(2.5)을 넘는 모양');
  assert.equal(T.enough(c), false);
  assert.equal(T.tutorPass(c, -1), false);
  assert.ok(!(c.t <= -T.tNeed(T.dfOf(c))), `회의 3번 → 자유도 2 → 필요한 t ${T.tNeed(T.dfOf(c))}`);
  assert.equal(T.tutorTips(list).by.TARO.weak, null);
});

test('🎯 같은 코인이 15분마다 계속 나온 것(한 판)은 회의가 많아도 표본 하나로 셈 → 과외 없음', () => {
  const bg = world({ meets: 200, seed: 13 });
  for (const r of bg) r.rk.r15 = Math.min(r.rk.r15, 0.9);
  const { N } = rng(9), pump = [];
  const t1 = T0 + (200 * 37 + 60) * 60e3;
  for (let m = 0; m < 25; m++) {
    const at = new Date(t1 + m * 15 * 60e3).toISOString(), shock = N();
    pump.push({ src: 'TEAM', at, market: 'KRW-PUMP', total: 1, need: 2, parts: { TARO: 2 }, rk: { r15: 1.5, pos: 90, valX: 2 }, xr: +(shock - 1 + N() * 0.3).toFixed(2) });
    for (let j = 0; j < 2; j++) pump.push({ src: 'TEAM', at, market: `KRW-P${m}x${j}`, total: 1, need: 2, parts: { TARO: clamp(Math.round(N()), -2, 2) }, rk: { r15: 0.2, pos: 50, valX: 1 }, xr: +(shock + N() * 0.6).toFixed(2) });
  }
  const list = [...bg, ...pump];
  const c = cellOf(list, 'TARO', 'r15');
  assert.ok(c.n >= T.TUTOR.minN && c.m >= T.TUTOR.minM, JSON.stringify(c)); // 건수·회의 수는 넘음
  assert.equal(c.e, 1); // 그래도 코인 판은 하나
  assert.equal(T.tutorPass(c, -1), false);
  // 회의로만 묶었다면 (회의 평균끼리 t) 통과했을 모양
  const rows = T.tutorRows(list).filter(r => r.parts.TARO >= 1), S = T.sitOf('r15').f;
  const byM = f => { const g = new Map(); for (const r of rows.filter(f)) { if (!g.has(r.at)) g.set(r.at, []); g.get(r.at).push(r.y); } return [...g.values()].map(a => a.reduce((s, x) => s + x, 0) / a.length); };
  assert.ok(naiveT(byM(r => S(r)), byM(r => S(r) === false)) <= -4, '회의로만 묶으면 우연이 아닌 것처럼 보임');
  assert.equal(T.tutorTips(list).by.TARO.weak, null);
});

// 진짜 차이 없는 기록: 코인이 다음 회의에도 또 나오는 기록(결과·점수가 이어짐)과 안 나오는 기록을 섞어 수십 번
function nullWorld(seed, rep) {
  const { U, N } = rng(seed), list = [];
  const idio = () => { const u = U(); return u < 0.35 ? -1.2 + N() * 0.2 : u < 0.55 ? 1.6 + N() * 0.3 : -0.1 + N() * 0.6; }; // 손절·목표·시간 정리가 섞인 모양
  let t = T0, prev = [], id = 0;
  while (list.length < 820) {
    for (let m = 0; m < 24 && list.length < 820; m++, t += 15 * 60e3) {
      const at = new Date(t).toISOString(), k = 2 + Math.floor(U() * 4), shock = N() * 0.8, btc = +(N() * 0.35).toFixed(2), cur = [];
      for (let j = 0; j < k; j++) {
        const p = prev[j] && U() < rep ? prev[j] : null;
        const c = p ? { ...p, r15: p.r15 + N() * 0.4, e: 0.75 * p.e + 0.66 * idio(), sc: Object.fromEntries(Object.entries(p.sc).map(([a, v]) => [a, v + N() * 0.3])) }
          : { mk: `KRW-N${id++}`, r15: N() * 1.2 + 0.4, valX: Math.exp(N() * 0.8), buy: clamp(55 + N() * 12, 0, 100), e: idio(), sc: Object.fromEntries(AG.map(a => [a, N() * 0.9])) };
        cur.push(c);
        const f = (a, b, round) => { const v = clamp(b + c.sc[a], -2, 2); return round ? Math.round(v) : +v.toFixed(2); };
        const parts = { TARO: f('TARO', c.r15 * 0.6, 1), DIANA: f('DIANA', (c.valX - 1) * 0.6 + (c.buy - 55) / 20), NOVA: f('NOVA', 0.3, 1), LEVI: f('LEVI', 0), VIBE: f('VIBE', c.r15 * 0.4 + 0.3, 1), TAPE: f('TAPE', (c.buy - 55) / 10), Q: 0 };
        list.push({ src: 'TEAM', at, market: c.mk, total: 1, need: 2, parts, xr: +(shock + c.e).toFixed(2),
          rk: { r15: +c.r15.toFixed(2), pos: Math.round(clamp(50 + c.r15 * 18 + N() * 22, 0, 100)), valX: +c.valX.toFixed(2), buy: Math.round(c.buy), rsi: Math.round(clamp(55 + c.r15 * 6 + N() * 10, 0, 100)), ema: c.r15 + N() > 0, btc } });
      }
      prev = cur;
    }
    t += 10 * 3600e3; prev = [];
  }
  return list;
}
test('🎯 무작위 기록(진짜 차이 없음): 가짜 과외 비율이 직원 1명·한 번 계산에 2% 이하 · 기준을 2.5로 낮추면 훨씬 많음', () => {
  let n = 0, fake = 0, loose = 0;
  for (let w = 0; w < 60; w++) {
    const rows = T.tutorRows(nullWorld(1000 + w, w % 2 ? 0.6 : 0)), by = T.tutorOf(rows);
    for (const a of AG) {
      n++; if (by[a].lines.length) fake++;
      // 비교: 묶음 없이 줄마다 t ≤ −2.5 (리뷰 수칙 기준만) 였다면
      const H = rows.filter(r => +r.parts[a] >= 1);
      if (T.SITS.some(S => { const i = H.filter(r => S.f(r) === true).map(r => r.y), o = H.filter(r => S.f(r) === false).map(r => r.y); return i.length >= 20 && o.length >= 20 && Math.abs(naiveT(i, o)) >= 2.5; })) loose++;
    }
  }
  assert.ok(fake / n <= 0.02, `가짜 과외 ${fake}/${n}`);
  assert.ok(loose / n >= 0.1, `줄마다 2.5 기준이면 가짜가 ${loose}/${n}`);
});

test('🎯 지시문: 그 직원만 · 순위 성적 줄 바로 뒤 · 바뀌는 쪽(dyn)이라 고정 지시문 캐시는 그대로 · 판정·토론 직원엔 없음', () => {
  const tutor = T.tutorTips(world({ eff: PLANT }));
  const line = tutor.by.TARO.lines[0];
  assert.ok(line);
  const rank = { ic: -0.08, n: 120, s: -0.03, status: 'few' };
  const ctx = { cfg: { ...DEFAULT_SETTINGS, style: 'scalp' }, window: '23:00', minutesLeft: 60, weights: { TARO: { n: 4, w: 1, rank }, DIANA: { n: 4, w: 1, rank } }, tutor };
  const p = preamble('TARO', ctx), sp = splitSystem(p);
  assert.ok(p.includes(line));
  assert.ok(!sp.stat.includes('맞춤 과외'), '고정 지시문엔 안 들어감');
  const i = sp.moved.findIndex(t => t.includes('같은 회의 후보끼리 비교한 당신 점수 성적')), j = sp.moved.findIndex(t => t.includes('🎯 맞춤 과외'));
  assert.ok(i >= 0 && j === i + 1, `순위 줄 바로 뒤 (${i}, ${j})`);
  // 줄이 없는 직원 · 다른 직원 줄은 안 붙음
  assert.doesNotMatch(preamble('DIANA', ctx), /🎯/);
  for (const who of ['VIBE', 'ZEN', 'ACE', 'BULL', 'BEAR', 'BLITZ', 'AGGR', 'WATCH']) assert.ok(!preamble(who, ctx).includes(line), who);
  // 과외가 없으면 지시문은 예전과 똑같음 (비용 0)
  const { tutor: _, ...bare } = ctx;
  assert.equal(preamble('TARO', { ...ctx, tutor: null }), preamble('TARO', bare));
  // 고정 지시문은 과외가 있든 없든 같음 → 1시간 캐시 그대로
  assert.equal(splitSystem(preamble('TARO', bare)).stat, sp.stat);
});

test('🎯 엔진 회의 자료: ⚡스캘핑이면 ctx.tutor (10분 기억) · 스윙·끄면 없음 · 과외 시작을 폰에 저장', async () => {
  save('preds', world({ eff: PLANT })); save(T.TUTOR_KEY, {}); T._resetTutor();
  try {
    const { Engine } = await import('../../app/js/engine.js');
    const e = new Engine(new Proxy({}, { get: () => () => {} }));
    Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp' });
    e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
    const snap = { scalpRef: true, picks: [], market: {} };
    const c = e.meetCtx(snap, e.ph());
    assert.equal(c.tutor.by.TARO.weak.id, 'r15');
    assert.match(c.tutor.by.TARO.lines[0], /^🎯 맞춤 과외/);
    const st = load(T.TUTOR_KEY, {});
    assert.equal(st.TARO.s, 'r15'); assert.ok(Number.isFinite(st.TARO.since)); assert.equal(st.TARO.end, undefined);
    assert.match(JSON.stringify(st), /^[\x20-\x7e]*$/, '저장은 영어·숫자만');
    assert.ok(JSON.stringify(st).length < 200);
    save('preds', []); // 10분 기억: 바로 다시 불러도 같은 결과
    assert.equal(e.meetCtx(snap, e.ph()).tutor, c.tutor);
    e.cfg.tutor = false; assert.equal(e.meetCtx(snap, e.ph()).tutor, null);
    e.cfg.tutor = true; e.cfg.style = 'swing'; assert.equal(e.meetCtx(snap, e.ph()).tutor, null);
  } finally { save('preds', []); save(T.TUTOR_KEY, {}); T._resetTutor(); }
});

test('🎯 과외 기록: 시작(since) · 같은 약점이면 그대로 · 바뀌면 새로 · 없어지면 끝(end) · 하루 안에 다시 잡히면 이어 붙임 · 하루 넘으면 새로 시작', () => {
  save(T.TUTOR_KEY, {});
  const v = (o = {}) => ({ by: Object.fromEntries(AG.map(a => [a, { weak: o[a] ? { id: o[a] } : null }])) });
  let st = T.trackTutor(v({ TARO: 'r15' }), 1000);
  assert.deepEqual(st, { TARO: { s: 'r15', since: 1000 } });
  assert.deepEqual(load(T.TUTOR_KEY, {}), st);
  st = T.trackTutor(v({ TARO: 'r15', VIBE: 'top' }), 2000);
  assert.deepEqual(st, { TARO: { s: 'r15', since: 1000 }, VIBE: { s: 'top', since: 2000 } });
  st = T.trackTutor(v({ TARO: 'night' }), 3000);
  assert.deepEqual(st, { TARO: { s: 'night', since: 3000 }, VIBE: { s: 'top', since: 2000, end: 3000 } });
  st = T.trackTutor(v({ TARO: 'night' }), 4000);
  assert.deepEqual(st.VIBE, { s: 'top', since: 2000, end: 3000 }); // 끝난 시각은 그대로
  st = T.trackTutor(v({ TARO: 'night', VIBE: 'top' }), 5000);
  assert.deepEqual(st.VIBE, { s: 'top', since: 2000 }); // 하루 안에 같은 약점이 다시 잡히면 처음 시작 그대로 (끝 표시 지움)
  assert.deepEqual(load(T.TUTOR_KEY, {}), st);
  const H = 3600e3;
  st = T.trackTutor(v({ TARO: 'night' }), 10 * H);
  assert.deepEqual(st.VIBE, { s: 'top', since: 2000, end: 10 * H });
  st = T.trackTutor(v({ TARO: 'night', VIBE: 'top' }), 10 * H + T.TUTOR.rejoinH * H + 1);
  assert.deepEqual(st.VIBE, { s: 'top', since: 10 * H + T.TUTOR.rejoinH * H + 1 }); // 하루 넘게 쉬었으면 새로 시작 (그사이엔 과외를 안 받았으니)
  st = T.trackTutor(v({ TARO: 'night' }), 40 * H);
  st = T.trackTutor(v({ TARO: 'night', VIBE: 'rsi' }), 41 * H);
  assert.deepEqual(st.VIBE, { s: 'rsi', since: 41 * H }); // 다른 약점이면 하루 안이어도 새로 시작
  save(T.TUTOR_KEY, {});
});

test('🎯 과외 중인 약점은 느슨한 기준으로 계속 (켤 땐 엄격 · 끌 땐 느슨): 경계 근처 · 직원이 과외를 따라 표본이 줄어도 유지 · 비슷한 상황으로 안 바뀜', () => {
  // 약한 약점(−0.4): 새로 켜는 엄격한 기준은 못 넘지만, 과외 중이면 유지 기준(t −2.5 · 차이 −0.15%p)은 넘음
  const list = world({ eff: r => (chase(r) ? -0.4 : 0) }), rows = T.tutorRows(list), c = cellOf(list, 'TARO', 'r15');
  assert.equal(T.tutorPass(c, -1), false, JSON.stringify(c)); assert.equal(T.tutorKeep(c), true, JSON.stringify(c));
  assert.equal(T.tutorOf(rows).TARO.weak, null, '과외 중이 아니면 엄격한 기준');
  const k = T.tutorOf(rows, { TARO: 'r15' }).TARO;
  assert.equal(k.weak?.id, 'r15'); assert.equal(k.weak.kept, true);
  assert.match(k.lines[0], /^🎯 맞춤 과외: 당신이 '15분에 이미 1% 넘게 오른 코인'에 \+1점 이상 줬을 때 그 코인은 같은 회의 후보 평균보다 0\.\d\d%p 덜 올랐어요/);
  // 자료를 넘겨 부를 때 과외 상태(st)를 따름 · 끝난 과외는 유지 대상 아님
  assert.equal(T.tutorTips(list, 0, { TARO: { s: 'r15', since: 1 } }).by.TARO.weak?.id, 'r15');
  assert.equal(T.tutorTips(list, 0, { TARO: { s: 'r15', since: 1, end: 2 } }).by.TARO.weak, null);
  assert.deepEqual(T.activeOf({ TARO: { s: 'r15', since: 1 }, VIBE: { s: 'top', since: 1, end: 2 } }), { TARO: 'r15' });
  // 진짜 차이가 없으면 과외 중이어도 꺼짐
  for (const seed of [7, 8, 9]) assert.equal(T.tutorOf(T.tutorRows(world({ seed })), { TARO: 'r15' }).TARO.weak, null, `seed ${seed}`);
  // 민재가 과외를 따라 그 상황 +1점이 줄어 표본(20건·회의 15번)이 기준 아래로: 예전엔 여기서 꺼져서 버릇이 돌아오는 고리 → 이제 유지
  const fl = T.tutorRows(world({ meets: 400, eff: PLANT, follow: 165 })), fc = T.tutorCell(fl.filter(r => r.parts.TARO >= 1), T.sitOf('r15'));
  assert.ok(fc.n < T.TUTOR.minN && fc.avg < 0, JSON.stringify(fc));
  assert.equal(T.tutorOf(fl).TARO.weak, null);
  assert.equal(T.tutorOf(fl, { TARO: 'r15' }).TARO.weak?.id, 'r15');
  // 과외 중인 상황이 아직 기준을 넘으면, 비슷한 다른 상황(1시간 꼭대기) t 가 더 커도 안 바꿈
  const pr = T.tutorRows(world({ eff: PLANT }));
  assert.equal(T.tutorOf(pr).TARO.weak.id, 'r15');
  const top = T.tutorOf(pr, { TARO: 'top' }).TARO.weak;
  assert.equal(top.id, 'top'); assert.equal(top.kept, undefined);
});

test('🎯 경계 근처 약점이 10분마다 다시 재도 켜졌다 꺼졌다 하지 않음 → 과외 뒤 기록이 한 번 시작해 계속 쌓임', () => {
  save(T.TUTOR_KEY, {});
  try {
    for (const seed of [11, 23]) {
      const list = world({ meets: 800, seed, eff: r => (chase(r) ? -0.4 : 0) });
      let st = {}, changes = 0, prev = null;
      const since = new Set();
      for (let m = 266; m <= 800; m += 6) {
        const sub = list.slice(0, m * 3), at = Date.parse(sub.at(-1).at) + 60e3;
        const v = T.tutorTips(sub, at, st); st = T.trackTutor(v, at, st);
        const cur = v.by.TARO.weak?.id || null; if (cur !== prev) changes++; prev = cur;
        if (st.TARO && !st.TARO.end) since.add(st.TARO.since);
      }
      assert.ok(changes <= 2, `seed ${seed}: 켜짐·꺼짐 ${changes}번`);
      assert.equal(since.size, 1, `seed ${seed}: 과외 시작 시각 ${since.size}번 바뀜`);
      assert.equal(st.TARO?.s, 'r15'); assert.equal(st.TARO.end, undefined);
    }
  } finally { save(T.TUTOR_KEY, {}); }
});

test('🎯 카드: 지금 과외 · 약점 없음(건수) · 과외 뒤 같은 상황 평균 · 끝난 과외 · 코드 직원 표시', () => {
  const list = world({ eff: PLANT }), rows = T.tutorRows(list), v = T.tutorTips(list);
  const mid = Date.parse(rows[Math.floor(rows.length * 0.6)].at);
  const after = rows.filter(r => r.parts.TARO >= 1 && r.rk.r15 >= 1 && Date.parse(r.at) > mid);
  const avg = after.reduce((s, r) => s + r.y, 0) / after.length;
  const card = T.tutorCard(v, { TARO: { s: 'r15', since: mid } }, rows, new Set(['TAPE', 'DIANA', 'LEVI']));
  assert.deepEqual(card.map(r => r.a), AG);
  const taro = card.find(r => r.a === 'TARO').lines;
  assert.match(taro[0], /^🎯 15분 \+1%↑에 \+1점↑ 준 코인: 회의 평균보다 -0\.\d\d%p \(\d+건 · 회의 \d+번 · t -\d+(\.\d+)?\)$/);
  const md = ms => { const d = new Date(ms + 9 * 3600e3); return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`; };
  assert.ok(taro.includes(`과외 뒤(15분 +1%↑, ${md(mid)}부터) 같은 상황: 평균 ${(+avg.toFixed(2)).toFixed(2)}%p (${after.length}건)`), taro.join(' / '));
  // 저장된 과외가 지금 보이는 과외와 다르면(카드만 다시 계산됐거나 과외가 꺼진 채) 상황 이름을 붙여 '지난 과외'로
  const other = T.tutorCard(v, { TARO: { s: 'top', since: mid } }, rows).find(r => r.a === 'TARO').lines;
  assert.ok(other.some(l => l.startsWith(`지난 과외(1시간 꼭대기, ${md(mid)}부터) 뒤 같은 상황: `)), other.join(' / '));
  const nul = T.tutorRows(world({ seed: 7 })), nv = T.tutorTips(world({ seed: 7 }));
  assert.equal(nv.by.TARO.weak, null);
  const nl = T.tutorCard(nv, { TARO: { s: 'r15', since: mid } }, nul).find(r => r.a === 'TARO').lines;
  assert.ok(nl.some(l => l.startsWith(`지난 과외(15분 +1%↑, ${md(mid)}부터) 뒤 같은 상황: `)), nl.join(' / '));
  for (const l of [...taro, ...other, ...nl]) assert.doesNotMatch(l, /^과외 뒤 같은 상황/, '상황 이름 없는 줄 없음');
  // 느슨한 기준으로 유지 중인 과외는 카드에 표시
  const kv = { by: T.tutorOf(T.tutorRows(world({ eff: r => (chase(r) ? -0.4 : 0) })), { TARO: 'r15' }) };
  assert.ok(T.tutorCard(kv, {}, rows).find(r => r.a === 'TARO').lines[0].endsWith(`· 과외 중이라 유지 기준(t −${T.TUTOR.keepT} 또는 표본 줄어듦)으로 계속`));
  assert.match(card.find(r => r.a === 'DIANA').lines[0], /^과외할 약점 없음 \(\+1점 이상 0건\)$/);
  assert.match(card.find(r => r.a === 'NOVA').lines.join(' / '), /✓ 잘 맞는 상황 거래대금 3배↑: \+0\.\d\d%p \(\d+건\)/);
  // 끝난 과외: 그 기간만 · 아직 같은 상황이 없으면 '아직 없음'
  const ended = T.tutorCard(v, { VIBE: { s: 'night', since: Date.parse('2026-12-03T00:00:00Z'), end: Date.parse('2026-12-03T00:01:00Z') } }, rows).find(r => r.a === 'VIBE').lines;
  assert.ok(ended.includes('지난 과외(밤 0~7시, 12/3 끝남) 동안 같은 상황: 아직 없음'), ended.join(' / '));
  // 코드 직원(하준)은 지시문을 안 받는다고 표시
  const tape = T.tutorCard(v, { TAPE: { s: 'r15', since: mid } }, rows, new Set(['TAPE'])).find(r => r.a === 'TAPE').lines;
  assert.ok(tape.includes('코드 직원이라 지시문은 안 받음 (참고)'), tape.join(' / '));
});

test('🎯 기준 숫자: 120번 시험 5% (t 분포 꼬리) · 자유도가 적을수록 엄격', () => {
  assert.ok(Math.abs(T.tTail(2.228, 10) - 0.025) < 1e-3);
  assert.ok(Math.abs(T.tTail(1.96, 1e6) - 0.025) < 1e-3);
  const n9 = T.tNeed(9), n29 = T.tNeed(29), big = T.tNeed(1000);
  assert.ok(n9 > 4.5 && n9 < 5.2, n9); assert.ok(n29 > 3.6 && n29 < 3.9, n29); assert.ok(big > 3.3 && big < 3.4, big);
  assert.ok(n9 > n29 && n29 > big && big > 2.5);
});
