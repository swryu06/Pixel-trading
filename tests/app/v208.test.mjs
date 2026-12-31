// 📚 v208 매매법 공부 1단계: VWAP 눌림 반등 + VWAP 가족 · 시작 30분 돌파 · NR7·인사이드 · 3봉 · 쌍바닥 · RSI 다이버전스 · MACD 0 위 재가속
//  그림자(공부 중) → 1년 시험 성적이 믿을 만하고 기대 수익이 생겨야 살 자리 · 카드 · 직원 수첩(고정 지시문) · 📋 직무표 줄
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const ST = await import('../../app/js/store.js');
const U = await import('../../app/js/setups.js');
const Y = await import('../../app/js/setups2.js');
const SX = await import('../../app/js/sucardx.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

function series(n = 9000, seed0 = 7, u = 5) {
  let seed = seed0; const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const T0 = Date.parse('2026-09-01T00:00:00+09:00'), C = { n, t: new Float64Array(n), o: new Float64Array(n), h: new Float64Array(n), l: new Float64Array(n), c: new Float64Array(n), v: new Float64Array(n), u };
  let p = 1000;
  for (let i = 0; i < n; i++) {
    const o = p, dr = Math.sin(i / 53) * 0.0015 + Math.sin(i / 300) * 0.001, c = o * (1 + dr + (rnd() - 0.5) * 0.01), spike = rnd() < 0.03;
    C.t[i] = Math.round(T0 / 60e3) + i * u; C.o[i] = o; C.c[i] = c; C.h[i] = Math.max(o, c) * (1 + rnd() * 0.003); C.l[i] = Math.min(o, c) * (1 - rnd() * 0.003 - (spike ? 0.008 : 0));
    C.v[i] = 100 + rnd() * 400 + (spike || rnd() < 0.05 ? 600 : 0); p = c;
  }
  return C;
}
const SER = series(26000), SI = U.prep(SER);
const HITS = {}; for (let i = 130; i < SER.n; i++) for (const x of U.detectAt(SER, SI, i)) if (Y.S2_IDS.includes(x.id)) (HITS[x.id] ||= []).push({ i, x });
const kstStr = m => new Date((m + 540) * 60e3).toISOString().slice(0, 19);
const barsOf = (S, end) => Array.from({ length: end }, (_, i) => ({ t: kstStr(S.t[i]), open: S.o[i], high: S.h[i], low: S.l[i], close: S.c[i], value: S.v[i] }));
// 믿을 만한 성적 (코인 5개 · 200번 · 평균 +0.5% · 기준선 0)
// 🟢 v208 바로 실전: 1년 시험(5분봉 시간 칸 r5)이 확실히 손해인 성적 (코인 5개 × 10번 · 평균 −0.3%)
const lost = (ids, base = { coins: {} }) => { const o = structuredClone(base); for (const c of ['KRW-A', 'KRW-B', 'KRW-C', 'KRW-D', 'KRW-E']) { const r = (o.coins[c] ||= { v: 199, at: 1, u5: {} }); r.r5 = { b: { ...(r.r5?.b || {}), ...Object.fromEntries(ids.map(id => [id, [10, -3, 2, 0, 0, 0, 0, 0, 0]])) } }; } return o; };
const proven = (ids, m = 0.5) => ({ coins: Object.fromEntries(['KRW-A', 'KRW-B', 'KRW-C', 'KRW-D', 'KRW-E'].map(c => [c, { v: 199, at: 1, u5: { ...Object.fromEntries(ids.map(id => [id, [40, 26, 40 * m, 30, 10, -1]])), _b: [100, 50, 0, 50, 50, -1] } }])) });

test('📚 A 자리 9가지: 새 이름 (예전 자리와 겹침 없음) · 목록·이름표·@1m/@15m · 처음엔 새 자리(가점 0) · 반등형 하락 감점 없음', () => {
  assert.deepEqual(Y.S2_IDS, ['vp', 'vb', 'av', 'or', 'nr', 't3', 'db', 'dv', 'mz', 'kc', 'dc', 'ss', 'ha', 'pc', 'rn', 'tb', 'pd']); // 📚 2단계 8가지 더
  assert.equal(new Set(U.SU_IDS).size, U.SU_IDS.length, '이름 겹침 없음');
  assert.deepEqual(U.SU_IDS.slice(17), Y.S2_IDS);
  for (const id of Y.S2_IDS) {
    assert.ok(U.NEW_IDS.includes(id) && U.STUDY_IDS.includes(id), id);
    assert.ok(U.SU_KO[id] && U.SU_KO[`${id}@15m`] && U.SU_KO[`${id}@1m`], id);
    assert.ok(Y.S2_RULES[id]?.length === 2 && Y.S2_STOPS[id] && Y.S2_SHORT[id], id);
    assert.ok(SX.SU_RULES[id] && SX.SU_STOPS[id], `카드 규칙 ${id}`);
  }
  assert.equal(U.SU_KO.vp, '📉 VWAP 눌림 반등');
  for (const id of ['vb', 'db', 'dv']) assert.ok(!U.DOWN_FREE.includes(id), `${id} 증명 전엔 기본 감점 그대로`);
  assert.equal(U.partOf({ id: 'vp', ev: null, strength: 0.9, s0: 0.9 }, 0), 0, '성적 믿기 전엔 점수 칸 0');
});

test('📚 B 모두 찾아짐 · 무효선 < 값 · 세기 0~1 · 이유에 숫자 · 🔭 미래 엿보기 없음 (자른 봉 = 전체 봉)', () => {
  for (const id of Y.S2_IDS) {
    const hs = HITS[id] || []; assert.ok(hs.length >= 3, `${id}: ${hs.length}번`);
    for (const { i, x } of hs.slice(0, 30)) {
      assert.ok(x.stop > 0 && x.stop < SER.c[i], id); assert.ok(x.strength > 0 && x.strength <= 1, id); assert.equal(x.ko, U.SU_KO[id]);
      assert.match(x.why, /\d/, `${id} 이유에 숫자`); assert.ok(x.target == null || x.target > SER.c[i]); assert.ok(SER.c[i] > SER.o[i], `${id} 양봉`);
    }
    const lk = U.suLook(SER, hs.slice(0, 6).map(h => h.i)); assert.equal(lk.ok, true, `${id} ${JSON.stringify(lk.bad)}`);
  }
  // 공통 지표: 자른 봉으로 계산해도 같은 값 (봉 i 값은 0..i 만)
  const T = U.sliceCols(SER, 3000), a = U.prep(T).y, b = SI.y;
  for (const k of Object.keys(a)) for (let i = 0; i < 3000; i++) assert.ok(Object.is(a[k][i], b[k][i]), `${k} ${i}`);
  for (let i = 0; i < 3000; i++) { if (a.pl1[i] >= 0) assert.ok(a.pl1[i] <= i - U.SU.pivK && SI.piv.lo[a.pl1[i]] === 1); }
});

test('📚 C 📉 VWAP 눌림 반등: 세션 VWAP 위 추세 · VWAP ±0.15 ATR 눌림 · 거래 줄며 · 저점 높임 · 손절 VWAP − 0.3 ATR 아래', () => {
  const Yv = SI.y;
  for (const { i, x } of HITS.vp) {
    const A = SI.atr[i], d = Math.min(Math.abs(SER.l[i] - Yv.sv[i]), Math.abs(SER.l[i - 1] - Yv.sv[i - 1]));
    assert.ok(d <= 0.15 * A + 1e-9, 'VWAP 까지 눌림');
    let ab = 0; for (let k = i - 12; k <= i - 1; k++) if (SER.c[k] > Yv.sv[k]) ab++; assert.ok(ab >= 9);
    assert.ok(x.stop <= Yv.sv[i] - 0.3 * A + 1e-9 && x.stop <= Math.min(SER.l[i], SER.l[i - 1]) - 0.1 * A + 1e-9);
    assert.ok(SER.c[i] > Yv.sv[i]);
    assert.match(x.why, /세션 VWAP 위 \d+\/12봉 · VWAP까지 [\d.]+ ATR 눌림 · 거래 [\d.]+배로 줄며 · 저점 높임/);
  }
  // 세션 VWAP: KST 0시마다 새로 (첫 봉 = 그 봉 대표값)
  const d0 = SI.y.sMin.findIndex((m, i) => i > 0 && m === SER.u);
  assert.ok(d0 > 0); assert.ok(Math.abs(SI.y.sv[d0] - (SER.h[d0] + SER.l[d0] + SER.c[d0]) / 3) < 1e-9);
  // 📏 −2σ: 목표 = VWAP · 손절 −3σ 아래
  for (const { i, x } of HITS.vb) { assert.ok(Math.abs(x.target - SI.y.sv[i]) < 1e-9 || x.target == null); assert.ok(x.stop <= SI.y.sv[i] - 3 * SI.y.sd[i] + 1e-9); }
});

test('📚 D 🌄 시작 30분 돌파: KST 9시·0시 첫 30분 고저 · 첫 돌파만 · 3시간 안 · 목표 폭만큼', () => {
  const y = SI.y;
  for (const { i, x } of HITS.or) {
    const anc = y.orA[i] === 9 ? 540 : 0, kd = Math.floor((SER.t[i] + 540) / 1440), a0 = kd * 1440 + anc - 540;
    let H = -Infinity, L = Infinity; for (let k = 0; k < SER.n; k++) if (SER.t[k] >= a0 && SER.t[k] < a0 + 30) { H = Math.max(H, SER.h[k]); L = Math.min(L, SER.l[k]); }
    assert.equal(y.orH[i], H); assert.equal(y.orL[i], L);
    assert.ok(SER.t[i] + SER.u - a0 <= 180);
    for (let k = 0; k < i; k++) if (SER.t[k] >= a0 + 30) assert.ok(SER.c[k] <= H, '그 전엔 고점 위 마감 없음');
    assert.ok(Math.abs(x.stop - ((H + L) / 2 - 0.1 * SI.atr[i])) < 1e-9); assert.ok(Math.abs(x.target - (2 * H - L)) < 1e-9 || x.target == null);
  }
  assert.ok(HITS.or.length >= 3);
});

test('📚 E 🟢 v208 바로 실전: 성적 없는 공부 자리도 살 자리 (s2 · 기대 없음) · 1년 시험 확실히 손해면 뺌 · 믿을 만한 성적이 생기면 같은 길로 (기대 수익)', () => {
  const only = HITS.vp.concat(HITS.nr, HITS.mz, HITS.av).map(h => h.i).find(i => { const j = U.judgeAt(SER, SI, i, 0.18); return j.hits.length && j.hits.every(x => Y.S2_IDS.includes(x.id)); });
  assert.ok(only > 0, '공부 자리만 나온 봉');
  const bars = barsOf(SER, only + 1), at = (SER.t[only] + 5) * 60e3 + 1000;
  const a = U.liveSetup(bars, { at, st: { coins: {} }, market: 'KRW-Z' });
  assert.ok(Y.S2_IDS.includes(a.id) && a.ev == null && a.s2 === 1 && !a.trusted, '성적 없어도 실전 (×0.5 는 살 때)'); assert.ok(a.part <= 0, '점수 가점은 그대로 0 (감점만)');
  assert.ok(U.suLive(a, 0.15) && !U.suWorth(a, 0.15), '회의 길만 통과 · 회의 없는 코드 매수는 그대로');
  const ids = U.judgeAt(SER, SI, only, 0.18).hits.map(x => x.id);
  const z = U.liveSetup(bars, { at, st: lost(ids), market: 'KRW-Z' });
  assert.equal(z.id, null, '1년 시험 확실히 손해면 뺌'); assert.ok(z.hits.some(h => ids.includes(h.id)), '보이기는 함');
  const b = U.liveSetup(bars, { at, st: proven(ids), market: 'KRW-Z' });
  assert.ok(ids.includes(b.id) && Number.isFinite(b.ev) && b.ev > 0 && b.trusted, JSON.stringify(b));
  assert.ok(U.suWorth(b, 0.08));
});

test('📚 F 1년 시험: 자리마다 같은 모양 성적 (id · id|표시 · id@L) · 15분·1분봉은 자리 성적만 (저장 한도)', async () => {
  const S5 = series(4000, 11, 5), o5 = await U.backtest(S5, 0.18, { yieldEvery: 0 });
  const S15 = series(4000, 11, 15), o15 = await U.backtest(S15, 0.18, { yieldEvery: 0 });
  const st5 = Object.keys(o5).filter(k => Y.S2_IDS.includes(k.split(/[|@]/)[0])), st15 = Object.keys(o15).filter(k => Y.S2_IDS.includes(k.split(/[|@]/)[0]));
  assert.ok(st5.some(k => Y.S2_IDS.includes(k)) && st5.some(k => k.includes('|')) && st5.some(k => k.includes('@')), st5.join(','));
  for (const k of st5.filter(k => Y.S2_IDS.includes(k))) assert.equal(o5[k].length, 6);
  assert.ok(st15.length && st15.every(k => Y.S2_IDS.includes(k)), `15분봉은 자리만: ${st15.join(',')}`);
  assert.ok(st15.length <= Y.S2_IDS.length);
  // 저장 증가: 코인 하나 공부 자리 몫 (5분 + 15분) ≤ 9 × (1 + 감점 5 + 늦게 2) + 9 키
  assert.ok(st5.length + st15.length <= Y.S2_IDS.length * 9, `${st5.length + st15.length}`);
  assert.ok(JSON.stringify(Object.fromEntries(st5.concat(st15).map(k => [k, o5[k] || o15[k]]))).length < 700 * Y.S2_IDS.length); // 자리 하나 700자 안
});

test('📚 G 빠르기: 공통 지표 한 번 · 9가지 찾기는 전체 찾기의 20% 미만', () => {
  const add = () => {}; let best = Infinity, all = Infinity;
  for (let r = 0; r < 3; r++) {
    let t0 = performance.now(); Y.prepY(SER, SI, 3); for (let i = 130; i < SER.n; i++) Y.detectY(SER, SI, i, 0, add, null); best = Math.min(best, performance.now() - t0);
    t0 = performance.now(); U.prep(SER); for (let i = 130; i < SER.n; i++) U.detectAt(SER, SI, i); all = Math.min(all, performance.now() - t0);
  }
  assert.ok(best < 0.2 * (all - best), `공부 자리 ${best.toFixed(1)}ms · 나머지 ${(all - best).toFixed(1)}ms`);
});

test('📚 H 카드: 공부 중 n번 · 평균 x% · 합격하면 합격 · 📋 매매법 n개 공부 중 · m개 증명', () => {
  const st = { coins: { 'KRW-A': { v: 199, u5: { vp: [12, 7, 1.8, 3, 1.2, -0.6], _b: [10, 5, 0, 1, 1, -1] } } } };
  const html = SX.suSubs(st);
  assert.match(html, /data-su="vp"><summary>📉 VWAP 눌림 반등 <span class="su-badge ok">🟢 실전 \(첫 20번 절반 · 0\/20\)<\/span> <small class="su-s2">시험 12번 · 평균 \+0\.15%<\/small>/);
  assert.match(html, /data-su="mz"><summary>📶 MACD 0 위 재가속 <span class="su-badge ok">🟢 실전 \(첫 20번 절반 · 0\/20\)<\/span> <small class="su-s2">시험 0번<\/small>/);
  const tr = Array.from({ length: 7 }, () => ({ su: 'vp', mode: 'live', pct: 0.1, at: '2026-12-01T00:00:00Z' }));
  assert.match(SX.suSubs(st, undefined, tr, 'live'), /🟢 실전 \(첫 20번 절반 · 7\/20\)/); assert.match(SX.suSubs(st, undefined, tr, 'dry'), /0\/20/, '모드 따로');
  assert.match(SX.suSubs(lost(['mz'], st)), /data-su="mz"><summary>📶 MACD 0 위 재가속 <span class="su-badge no">⛔ 1년 시험 손해라 뺌<\/span>/);
  assert.match(html, /data-su="pb"><summary>📈 눌림 반등 <span class="su-badge no">아직 합격선 아래/);
  const p = proven(['vp', 'pb']);
  assert.match(SX.suSubs(p), /data-su="vp"><summary>📉 VWAP 눌림 반등 <span class="su-badge ok">🟢 실전/);
  assert.match(SX.suSubs(p), /data-su="pb"><summary>📈 눌림 반등 <span class="su-badge ok">합격/);
  assert.deepEqual(SX.studyCount(p, 0.08), { n: Y.S2_IDS.length - 1, m: 2, all: U.SETUPS.length, live: Y.S2_IDS.length, bad: 0 }, '공부 중 = 공부 자리(S2) 중 증명 전만');
  assert.equal(SX.studyLine(p), `🟢 새 매매법 ${Y.S2_IDS.length}개 실전 · 2개 증명`);
  assert.equal(SX.studyLine(lost(['mz', 'vb'], p)), `🟢 새 매매법 ${Y.S2_IDS.length - 2}개 실전 · 2개 뺌 · 2개 증명`);
  const body = SX.suSubBody('vp', { st: p });
  assert.match(body, /세션\(KST 0시\) VWAP 위/); assert.match(body, /VWAP − 0\.3 ATR/);
});

test('📚 I 직원 수첩: 증명된 자리만 이름+한 줄 · 4개·140자 안 · 6시간 같은 글 · 없으면 빈 글 · 고정 지시문(캐시)에 · 민재·강혁·동헌·도현·승우만', async () => {
  assert.equal(SX.pbText({ coins: {} }, 0.08), '');
  const p = proven(['vp', 'or', 'nr', 'pb', 'mz', 'db']); for (const c of Object.values(p.coins)) c.u5.vp = [40, 26, 36, 30, 10, -1]; // 📉 기대 가장 높음 → 맨 앞
  const t = SX.pbText(p, 0.08);
  assert.match(t, /^📚 증명된 매매법\(1년 시험 합격\): /); assert.ok(t.length <= SX.PB.chars && SX.tokEst(t) <= SX.PB.toks, `${t.length} ${SX.tokEst(t)}`);
  assert.ok((t.match(/=/g) || []).length <= SX.PB.max);
  assert.match(t, /VWAP 눌림 반등=VWAP 위 추세서 VWAP까지 거래 줄며 눌림→양봉/);
  // 6시간 기억
  SX._pbReset(); ST.save(U.SU.key, { coins: {} });
  assert.equal(SX.suPlaybook(1e12), '');
  ST.save(U.SU.key, p);
  assert.equal(SX.suPlaybook(1e12 + 3600e3), '', '6시간 안엔 같은 글 (캐시 안 깸)');
  const t2 = SX.suPlaybook(1e12 + 6 * 3600e3 + 1); assert.ok(t2.length > 10);
  const { preamble, PB_WHO } = await import('../../app/js/agents.js');
  const { splitSystem } = await import('../../app/js/llm.js');
  const ctx = { cfg: { ...ST.DEFAULT_SETTINGS, mode: 'live', style: 'scalp', chartScalp: 'on', feePct: 0.04, slippagePct: 0.05 }, window: '21:00', minutesLeft: 60 };
  assert.deepEqual([...PB_WHO], ['TARO', 'BULL', 'BEAR', 'ZEN', 'INSP', 'ACE']); // 📝 v229 다인 계획도
  for (const w of PB_WHO) { const s = splitSystem(preamble(w, ctx)); assert.ok(s.stat.includes(t2), `${w} 고정 지시문에`); assert.ok(!s.moved.join('').includes('📚 증명된'), w); }
  for (const w of ['DIANA', 'LEVI', 'VIBE', 'NOVA']) assert.ok(!preamble(w, ctx).includes('📚 증명된'), w);
  assert.ok(!preamble('TARO', { ...ctx, cfg: { ...ctx.cfg, chartScalp: 'off' } }).includes('📚 증명된'), '⚙ 끄면 없음');
  assert.equal(preamble('ACE', ctx), preamble('ACE', ctx), '같은 글');
  SX._pbReset(); ST.save(U.SU.key, { coins: {} });
});

test('📚 J 📋 직무표 · SW · README', async () => {
  const { JOBS, jobRows } = await import('../../app/js/jobs.js');
  assert.ok(JOBS.TARO.devices.includes('study'));
  const d = jobRows({ ...ST.DEFAULT_SETTINGS, style: 'scalp' }, { today: '2026-12-23' }).find(r => r.key === 'TARO').devices.find(x => x.id === 'study');
  assert.match(`${d.state} ${d.num ?? ''} ${JSON.stringify(d)}`, /🟢 새 매매법 \d+개 실전.* · \d+개 증명/);
  assert.match(read('app/sw.js'), /'js\/setups2\.js'/);
  const rd = read('app/README.md'); assert.match(rd, /v208/); assert.match(rd, /VWAP 눌림 반등/);
});

// ── 📚 v208 2단계: 8가지 더 (켈트너 · 돈치안 · 슈퍼트렌드 재시험 · 하이킨아시 · POC · 큰 수 · 추세선 · 전날 고점) ──
const S3 = ['kc', 'dc', 'ss', 'ha', 'pc', 'rn', 'tb', 'pd'];
test('📚 K 2단계 8가지: 예전 자리와 겹침 없음 (일목 ic · 리본 rb · 스윕 sp · 슈퍼트렌드 st 그대로) · 손절·목표·숫자 이유 · 처음엔 공부 중', () => {
  for (const id of ['ic', 'rb', 'sp', 'st', 'bo', 'sq', 'pb']) assert.ok(U.SU_IDS.includes(id) && !Y.S2_IDS.includes(id), id);
  assert.equal(U.SETUPS.length, 34);
  const y = SI.y, X = SI.x;
  for (const id of S3) {
    assert.ok(U.STUDY_IDS.includes(id) && U.NEW_IDS.includes(id) && !U.DOWN_FREE.includes(id), id);
    assert.ok((HITS[id] || []).length >= 3, `${id}: ${(HITS[id] || []).length}번`);
  }
  for (const { i } of HITS.kc) { assert.ok(SER.c[i] > SI.e20[i] + 2 * SI.atr[i]); for (let k = i - 5; k < i; k++) assert.ok(SER.c[k] <= SI.e20[k] + 2 * SI.atr[k]); }
  for (const { i, x } of HITS.dc) { let D = -Infinity; for (let k = i - 20; k < i; k++) D = Math.max(D, SER.h[k]); assert.ok(SER.c[i] > D && SER.c[i] - D <= SI.atr[i] + 1e-9); assert.ok(x.stop <= D - 0.8 * SI.atr[i] - 0.1 * SI.atr[i] + 1e-9 || x.stop < D); }
  for (const { i, x } of HITS.ss) { assert.equal(X.stUp[i], 1); assert.ok(x.stop <= X.stLine[i] - 0.15 * SI.atr[i] + 1e-9); assert.ok(!(X.stUp[i - 1] === 0), '바뀐 봉(st) 아님'); }
  for (const { i } of HITS.ha) { assert.ok(y.haC[i] > y.haO[i] && y.haC[i - 1] < y.haO[i - 1] && y.haC[i - 2] < y.haO[i - 2]); assert.ok(Math.abs(y.haC[i] - (SER.o[i] + SER.h[i] + SER.l[i] + SER.c[i]) / 4) < 1e-9); }
  for (const { i, x } of HITS.rn) {
    const R = +x.why.match(/큰 수 ([\d.]+)/)[1], b = 10 ** Math.floor(Math.log10(SER.c[i])), m = SER.c[i] / b, st = b * (m < 2 ? 0.1 : m < 5 ? 0.25 : 0.5);
    assert.ok(Math.abs(R / st - Math.round(R / st)) < 1e-6, `${R} 큰 수`); assert.ok(SER.c[i] > R && x.stop <= R - 0.4 * SI.atr[i] + 1e-9); assert.ok(Math.abs(x.target - (R + st)) < 1e-6);
  }
  for (const { i, x } of HITS.tb) {
    const q1 = y.ph1[i], q2 = y.ph2[i]; assert.ok(q1 <= i - U.SU.pivK && SI.piv.hi[q1] === 1 && SER.h[q1] < SER.h[q2]);
    const ln = k => SER.h[q1] + (SER.h[q1] - SER.h[q2]) / (q1 - q2) * (k - q1); assert.ok(SER.c[i] > ln(i)); for (let k = q1 + 1; k < i; k++) assert.ok(SER.c[k] <= ln(k));
    assert.ok(SER.l[y.pl1[i]] > SER.l[y.pl2[i]]); assert.ok(x.target === SER.h[q2] || (x.target == null && SER.h[q2] <= SER.c[i]));
  }
  for (const { i } of HITS.pd) {
    const kd = Math.floor((SER.t[i] + 540) / 1440); let H = -Infinity; for (let k = 0; k < SER.n; k++) if (Math.floor((SER.t[k] + 540) / 1440) === kd - 1) H = Math.max(H, SER.h[k]);
    assert.equal(y.pdH[i], H); assert.ok(SER.c[i] > H);
    for (let k = i - 1; k >= 0 && Math.floor((SER.t[k] + 540) / 1440) === kd; k--) assert.ok(SER.c[k] <= H, '오늘 첫 돌파');
  }
  for (const { i, x } of HITS.pc) { assert.match(x.why, /96봉 매물대 POC 되찾기 · 아래 [234]\/4봉/); assert.ok(x.target == null || x.target > SER.c[i]); }
  // 카드 규칙 · 직원 수첩 한 줄
  for (const id of S3) assert.ok(SX.SU_RULES[id] && SX.SU_STOPS[id] && Y.S2_SHORT[id], id);
  const t = SX.pbText(proven(['kc', 'pd', 'tb', 'rn', 'ha', 'ss']), 0.08); assert.ok(t.length <= SX.PB.chars && (t.match(/=/g) || []).length <= 4, t);
  assert.match(t, /(켈트너 돌파|전날 고점 돌파|하락 추세선 돌파|큰 수 되찾기)=/);
});

test('📚 L 2단계 빠르기: 17가지 찾기도 전체의 20% 미만 · 틱 1번(5분봉 600개 · 코인 30개) 공부 자리 몫 작음', () => {
  const T = U.sliceCols(SER, 600), add = () => {}; let y = Infinity, all = Infinity;
  for (let r = 0; r < 3; r++) {
    let t0 = performance.now(); for (let c = 0; c < 30; c++) { const I = U.prep(T); for (let i = 590; i < 600; i++) U.detectAt(T, I, i); } all = Math.min(all, performance.now() - t0);
    const I = U.prep(T); t0 = performance.now(); for (let c = 0; c < 30; c++) { Y.prepY(T, I, 3); for (let i = 590; i < 600; i++) Y.detectY(T, I, i, 0, add, null); } y = Math.min(y, performance.now() - t0);
  }
  assert.ok(y < 0.2 * (all - y), `공부 자리 ${y.toFixed(2)}ms · 나머지 ${(all - y).toFixed(2)}ms`);
  assert.ok(all < 200, `${all.toFixed(1)}ms`);
});

// ── 🔧 v208 검사 고침 ──
const cutH = (S, a, b) => { const o = { n: b - a, u: S.u }; for (const k of ['t', 'o', 'h', 'l', 'c', 'v']) o[k] = S[k].subarray(a, b); return o; };
const SESS = ['vp', 'vb', 'or', 'pd'];
test('📚 M 앞을 자른 봉: 세션·시작 30분·전날 첫 봉이 없으면 모름(NaN) · 봉 1100개 길 = 1년 시험 · 봉 200개 길은 시험에 없는 자리를 안 냄', () => {
  const y = SI.y;
  // 세션 중간부터 받은 봉 → 그 세션 VWAP·시작 30분·전날 고점 모름
  const a = 5000 + 37, T = cutH(SER, a, a + 900), Iy = U.prep(T).y, kd0 = Math.floor((T.t[0] + 540) / 1440);
  let sameDay = 0;
  for (let i = 0; i < T.n; i++) {
    const kd = Math.floor((T.t[i] + 540) / 1440);
    if (kd === kd0) { sameDay++; assert.ok(Number.isNaN(Iy.sv[i]) && Number.isNaN(Iy.sd[i]) && Number.isNaN(Iy.pdH[i]), `잘린 세션 ${i}`); }
    if (kd === kd0 + 1) assert.ok(Number.isNaN(Iy.pdH[i]), '전날이 잘림 → 전날 고점 모름');
    if (kd >= kd0 + 1) { for (const k of ['sv', 'sd', 'sHi', 'orH', 'orL']) assert.ok(Object.is(Iy[k][i], y[k][a + i]), `${k} ${i}`); }
    if (kd >= kd0 + 2) assert.ok(Object.is(Iy.pdH[i], y.pdH[a + i]), `pdH ${i}`);
  }
  assert.ok(sameDay > 10);
  // 세션 VWAP 은 세션 시작이 190봉 안일 때만
  for (let i = 0; i < SER.n; i++) if (Number.isFinite(y.sv[i])) assert.ok(y.sMin[i] - SER.u <= Y.S2.win * SER.u, `${i}`);
  // 봉 1100개(market HIST) 길: 마지막 봉 판정 = 전체 봉 판정 · 봉 200개 길: 세션 자리를 전체에 없이 내지 않음
  let n1100 = 0, n200 = 0;
  for (let i = 4000; i < 9000; i += 3) {
    const full = U.detectAt(SER, SI, i).map(x => x.id).filter(id => SESS.includes(id));
    const T1 = cutH(SER, i - 1099, i + 1), p1 = U.detectAt(T1, U.prep(T1), 1099).map(x => x.id).filter(id => SESS.includes(id));
    assert.deepEqual(p1, full, `1100봉 ${i}`); n1100 += full.length;
    const T2 = cutH(SER, i - 199, i + 1), p2 = U.detectAt(T2, U.prep(T2), 199).map(x => x.id).filter(id => ['vb', 'or', 'pd'].includes(id));
    for (const id of p2) assert.ok(full.includes(id), `200봉에만 ${id} ${i}`); n200 += p2.length;
    assert.ok(!p2.includes('pd'), '전날 전체가 없으면 전날 고점 자리 없음');
  }
  assert.ok(n1100 > 0, `${n1100} ${n200}`);
});

test('📚 N 공부 자리 거래는 공용 성적(🪤 _ci·_cc · 🕯 q:·_s0)에 안 섞음 · 🟢 v208 실전 공부 자리의 손절 멂은 막음 (뺀 자리만 안 셈)', async () => {
  const S5 = series(6000, 13, 5), o = await U.backtest(S5, 0.18, { yieldEvery: 0 });
  const old = Object.keys(o).filter(k => !/^_|^q:|[|@]/.test(k) && !Y.S2_IDS.includes(k)).reduce((t, k) => t + o[k][0], 0);
  const stu = Object.keys(o).filter(k => Y.S2_IDS.includes(k)).reduce((t, k) => t + o[k][0], 0);
  assert.ok(stu > 0, '공부 자리 거래 있음');
  assert.ok(o._ci[0] <= old && o._cc[0] <= old, `${o._ci[0]} ≤ ${old}`);
  assert.ok(o._s0[0] <= old && Object.keys(o).filter(k => k.startsWith('q:')).every(k => o[k][0] + o._s0[0] <= old));
  assert.match(read('app/js/setups.js'), /if \(pats && pq == null && !sh\)/);
  // 손절이 먼 공부 자리 (손실 한도 0.3% 로 일부러 멀게)
  let bar = -1, farIds = null;
  for (let i = 3000; i < SER.n - 1 && bar < 0; i++) { const j = U.judgeAt(SER, SI, i, 0.18, null, { cap: 0.3 }); if (!j.rd && j.far?.some(f => Y.S2_IDS.includes(f.id))) { bar = i; farIds = j.far.map(f => f.id); } }
  assert.ok(bar > 0);
  const bars = barsOf(SER, bar + 1), at = (SER.t[bar] + 5) * 60e3 + 1000, sid = farIds.find(id => Y.S2_IDS.includes(id));
  const a = U.liveSetup(bars, { at, st: { coins: {} }, market: 'KRW-Z', cap: 0.3 });
  assert.ok(a.far.some(f => f.id === sid), '🟢 실전이면 성적 없어도 손절 멂은 막음');
  const b = U.liveSetup(bars, { at, st: proven([sid]), market: 'KRW-Z', cap: 0.3 });
  assert.ok(b.far.some(f => f.id === sid), '믿을 성적이 생겨도 막음');
  const c = U.liveSetup(bars, { at, st: lost(farIds.filter(id => Y.S2_IDS.includes(id))), market: 'KRW-Z', cap: 0.3 });
  assert.ok(!(c.far || []).some(f => Y.S2_IDS.includes(f.id)), '뺀 자리는 안 셈');
  // 예전 자리의 손절 멂은 그대로 막음
  const oldFar = farIds.filter(id => !Y.S2_IDS.includes(id)); for (const id of oldFar) assert.ok(a.far.some(f => f.id === id));
});

test('📚 O 추세선 돌파: 그 뒤 더 낮은 저점 없음 · 손절 < 값 · 수첩 토큰 어림 120 안 · 📋 줄 1분 메모', () => {
  for (const { i, x } of HITS.tb) { const p1 = SI.y.pl1[i]; for (let k = p1 + 1; k <= i; k++) assert.ok(SER.l[k] > SER.l[p1]); assert.ok(x.stop < SER.c[i]); }
  assert.ok(SX.tokEst('가나') === 3 && SX.tokEst('ab') === 1 && SX.tokEst('📚') === 3);
  const all = SX.pbText(proven(U.SU_IDS), 0.08); assert.ok(all.length <= SX.PB.chars && SX.tokEst(all) <= SX.PB.toks, `${all.length} ${SX.tokEst(all)}`);
  SX._slReset(); ST.save(U.SU.key, { coins: {} });
  const l0 = SX.studyLine(null, 1e12); assert.equal(l0, `🟢 새 매매법 ${Y.S2_IDS.length}개 실전 · 0개 증명`);
  ST.save(U.SU.key, proven(['vp'])); assert.equal(SX.studyLine(null, 1e12 + 30e3), l0, '1분 안엔 메모');
  assert.match(SX.studyLine(null, 1e12 + 61e3), /1개 증명/);
  SX._slReset(); ST.save(U.SU.key, { coins: {} });
});
