// 💪🎯 v228.91 혼자 강한 코인 찾기 (점수 · 추격 벌점 · 시장 몫 빼기 · 그림자 기록·채점 · 증명·실전·되돌림) + 유진 막힘 이유 (관문 셈 · 서버 요약 · 폰)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const G = await import('../../app/js/strong.js');
const SL = await import('../../app/js/strongslot.js');
const H = await import('../../app/js/holdbook.js');
const W = await import('../../app/js/widescan.js');
const A = await import('../../app/js/agents.js');
const SH = await import('../../app/js/srvhost.js');
const U = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const DAY = 86400e3, MIN = 60e3;
const T0 = Date.parse('2026-12-20T03:00:00Z');
const cfg = (o = {}) => ({ ...S.DEFAULT_SETTINGS, feePct: 0.04, slippagePct: 0.05, mode: 'dry', ...o });
const reset = () => { mem.clear(); SL.sgMemoReset(); G.sgSlimReset(); };

// 70분 1분 시세: BTC·보통 코인 20개는 빠짐 · STR 꾸준히 오름 · SPK 마지막 5분 급등(거래 몰림) · LOW 거래 작음 · USDC 스테이블
function polls(o = {}) {
  const h = [], acc = {};
  const coins = { 'KRW-BTC': i => 1e8 * (1 - 0.0003 * i), 'KRW-STR': i => 100 * (1 + 0.0004 * i), 'KRW-SPK': i => (i < 65 ? 100 : 100 * (1 + 0.005 * (i - 64))), 'KRW-LOW': i => 50 * (1 + 0.001 * i), 'KRW-USDC': () => 1400 };
  for (let k = 0; k < 20; k++) coins[`KRW-F${k}`] = i => (100 + k) * (1 - 0.0004 * i + (k % 3 - 1) * 0.0001 * (i % 2));
  Object.assign(coins, o.coins || {});
  const vol = (m, i) => (m === 'KRW-LOW' ? 1e5 : m === 'KRW-SPK' && i >= 65 ? 2e7 : m === 'KRW-BTC' ? 1e9 : 2e6);
  for (let i = 0; i < 70; i++) {
    const px = {}, a = {};
    for (const [m, f] of Object.entries(coins)) { px[m] = +f(i).toFixed(6); acc[m] = (acc[m] || 0) + (o.vol ? o.vol(m, i) : vol(m, i)); a[m] = acc[m]; }
    h.push({ at: T0 + i * MIN, acc: a, px });
  }
  return h;
}

// ── A 💪 점수 ─────────────────────────────────────────────────────
test('💪 혼자 강한 점수: 시장(가운데값·BTC)보다 더 오른 몫 · 확인 꼬리표 · 스테이블·거래 작은 코인 뺌', () => {
  const r = G.rsScan(polls());
  assert.ok(r && r.n >= 21);
  assert.ok(!r.by['KRW-USDC'] && !r.by['KRW-LOW'], '스테이블·1시간 거래대금 5천만 미만 뺌');
  const x = r.by['KRW-STR'];
  assert.ok(x.e15 > 0.8 && x.e60 > 3, JSON.stringify(x));
  for (const t of ['ex', 'vw', 'hl', 'st']) assert.ok(x.tg.includes(t), t);
  assert.equal(x.ok, 1); assert.ok(x.s >= G.SG.strongS);
  assert.deepEqual(r.strong, ['KRW-STR']);
  assert.equal(r.list[0].m, 'KRW-STR');
  // 시장 = (가운데값 + BTC) / 2
  const mk15 = r.mk[15]; assert.ok(mk15 < 0 && mk15 > -1, String(mk15));
  assert.equal(G.rsTags(x)[0], '시장보다 강함');
});
test('💪 추격 벌점 (은호): 막 터진 급등 · 과열 → 강한 코인 아님 · 비트 따라 오름은 점수 상한 0.5', () => {
  const r = G.rsScan(polls());
  const sp = r.by['KRW-SPK'];
  assert.ok(sp.tg.includes('sp') && sp.tg.includes('hot'), JSON.stringify(sp));
  assert.ok(!sp.ok, '급등·과열은 💪 아님');
  // 시장도 같이 오르는 장: 같이 오른 코인은 '비트 따라 오름'
  const up = i => 100 * (1 + 0.0005 * i);
  const r2 = G.rsScan(polls({ coins: { 'KRW-BTC': i => 1e8 * (1 + 0.0005 * i), 'KRW-SYN': up, ...Object.fromEntries(Array.from({ length: 20 }, (_, k) => [`KRW-F${k}`, i => (100 + k) * (1 + 0.0005 * i)])) } }));
  const sy = r2.by['KRW-SYN'];
  assert.ok(sy.tg.includes('sync') && sy.s <= 0.5 && !sy.ok, JSON.stringify(sy));
  // 1시간 평균보다 너무 위
  const r3 = G.rsScan(polls({ coins: { 'KRW-FAR': i => (i < 50 ? 100 : 100 * (1 + 0.003 * (i - 49))) } }));
  assert.ok(r3.by['KRW-FAR'].tg.includes('far'), JSON.stringify(r3.by['KRW-FAR']));
  assert.equal(G.rsScan(polls().slice(0, 5)), null, '시세 6번 전엔 모름');
});

// ── B 시장 몫 빼기 · AI 자리 ───────────────────────────────────────
test('💪 시장 몫 빼기: 1시간 추세 ±1 → 시장보다 1시간 더 올랐나 · 모르면 그대로', () => {
  assert.equal(SL.qMood({ f: { trend1h: 'down' }, sgr: { e60: 1 } }, 0.5), -1, '내림인데 시장보다 강함 → c0 에서 −1 빼기(+1)');
  assert.equal(SL.qMood({ f: { trend1h: 'up' }, sgr: { e60: -0.5 } }, 0.5), 1);
  assert.equal(SL.qMood({ f: { trend1h: 'down' } }, 0.5), 0);
  assert.equal(SL.qMood({ f: { trend1h: 'up' }, sgr: { e60: 2 } }, 0.5), 0);
});
test('💪 AI 자리: 새 순서도 최대 AI_PICKS 개 · 닿을 수 있는 코인 중 시장 몫 뺀 점수로 자리 · 못 닿는 코인은 자리 못 뺏음 · 부른 코인 먼저', () => {
  const P = n => ({ market: `KRW-${n}`, name: n });
  const ps = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'Z'].map(P);
  ps[0].sgr = { s: 2.5, e60: 2 }; ps[1].sgr = { s: -1 }; ps[7].focus = true; ps[8].sgr = { s: 3, e60: 3 };
  const b0 = [1.02, 1.5, 1.4, 1.3, 1.2, 1.1, 1.05, 1.0, 0.8], bN = [1.9, 1.5, 1.4, 1.3, 1.2, 1.1, 1.05, 1.0, 2.5];
  const rows = ps.map((p, i) => ({ p, best0: b0[i], best: b0[i], bestN: bN[i] }));
  const old = A.aiPicksOf(ps, rows, 1, A.AI_PICKS), alt = SL.sgAlt(ps, rows, 1, A.AI_PICKS);
  assert.equal(A.AI_PICKS, 5);
  assert.equal(old.length, 5); assert.equal(alt.length, 5, 'AI 자리 수 그대로 (AI 비용 그대로)');
  assert.ok(!old.includes(ps[0]) && alt.includes(ps[0]), '혼자 강한 A 는 새 순서에서만');
  assert.ok(!alt.includes(ps[8]), '예전 점수로 기준에 못 닿는 Z 는 bestN 이 높아도 자리 못 받음 (못 사는 코인)');
  assert.ok(alt.includes(ps[7]), '부른 코인 먼저');
  // 같은 점수면 시완 추천(ri) 먼저
  const q = ['X', 'Y'].map(P); q[1].sim = { ri: 1 };
  assert.equal(SL.sgAlt(q, q.map(p => ({ p, best0: 1.2, best: 1.2, bestN: 1.2 })), 1, 1)[0], q[1]);
  // 아무도 못 닿으면 빈 자리
  assert.equal(SL.sgAlt(ps, rows.map(r => ({ ...r, best0: 0.1, bestN: 5 })), 1, 5).length, 0);
  // 점수 없음: 혼자 강함 순
  assert.ok(SL.sgAlt(ps, null, 1, 2).includes(ps[8]));
  const src = read('app/js/agents.js');
  assert.match(src, /sgAlt\(all, kPreRows, kPreMin, Math\.min\(AI_PICKS, sub0\.length\)\)/, '예전 순서가 고른 수까지만 (바꾸기만)'); assert.match(src, /bestN: bN/);
  assert.match(src, /bN = \+\(code - qMood\(/, 'bestN 은 가점 넣은 code 에서 (자리 순서 가점 그대로)');
  assert.match(src, /topP = rows\.find\(r => !r\.p\.sgInj\)/, '더한 강한 코인만으로 회의 안 엶');
  assert.match(src, /if \(!topP \|\| topP\.best0 < minNeed\)/);
  assert.match(src, /const needBase = scoreNeed\(v\.regime\)|needBase/, '매수 기준 줄 그대로');
  assert.match(read('app/js/market.js'), /!s\.listing && s\.sim\?\.pass\)\.slice\(0, 2\)/, '더하는 강한 코인도 시완 통과만');
});
test('💪 1단계 훑기: 실전일 때 강한 코인 최대 2개를 깊게 볼 목록 맨 앞 (거래대금·호가 차이 기준 통과만)', () => {
  const t = (m, v) => ({ market: m, trade_price: 100, acc_trade_price_24h: v });
  const list = [t('KRW-A', 9e9), t('KRW-B', 8e9), t('KRW-S1', 5e8), t('KRW-S2', 4e8), t('KRW-S3', 4e8), t('KRW-THIN', 1e8)];
  const r = W.stage1(list, { strong: ['KRW-THIN', 'KRW-S1', 'KRW-S2', 'KRW-S3'], deep: 3 });
  assert.ok(r.pool.includes('KRW-S1') && r.pool.includes('KRW-S2') && !r.pool.includes('KRW-THIN'));
  assert.ok(!W.stage1(list, { deep: 2 }).pool.includes('KRW-S1'), '그림자(넘기지 않음)면 예전 그대로');
  assert.match(read('app/js/market.js'), /s\.sgInj = 1/);
});

// ── B 기록 · 채점 ───────────────────────────────────────────────────
const pick = (m, o = {}) => ({ market: m, name: m.slice(4), ticker: { price: 1000 }, book: { spreadPct: 0.2 }, sim: { stopPct: 0.8, targetPct: 1.2 }, ...o });
test('💪 회의 기록: 그림자(새 순서만 a · 후보 밖 강한 코인 i) · 비교(지금 AI c) · 실전이면 c 에 실전 표시 (a·i 없음)', () => {
  const snap = { picks: ['A', 'B', 'C', 'D'].map(c => pick('KRW-' + c)), sgM: { old: ['KRW-A', 'KRW-B'], alt: ['KRW-A', 'KRW-C'], live: 0 } };
  const res = { board: snap.picks.map(p => ({ market: p.market, price: 1000, plan: { sp: 0.8, tp: 1.2 } })) };
  const rs = { strong: ['KRW-C', 'KRW-X', 'KRW-Y', 'KRW-Z', 'KRW-H'], by: { 'KRW-X': { px: 50 }, 'KRW-Y': { px: 20 }, 'KRW-Z': { px: 10 }, 'KRW-H': { px: 5 } } };
  const rows = G.sgMeetRows(res, snap, rs, cfg(), T0, ['KRW-X']);
  const k = x => rows.filter(r => r.k === x).map(r => r.m);
  assert.deepEqual(k('c'), ['KRW-A', 'KRW-B']); assert.deepEqual(k('a'), ['KRW-C']); assert.deepEqual(k('i'), ['KRW-Y', 'KRW-Z'], '보유·후보는 빼고 최대 2개');
  const r0 = rows.find(r => r.m === 'KRW-A'); assert.equal(r0.px, 1001); assert.equal(r0.sp, 0.8); assert.equal(r0.rt, 0.18);
  assert.ok(rows.filter(r => r.k !== 'c').every(r => r.s === 1));
  const live = G.sgMeetRows(res, { ...snap, sgM: { ...snap.sgM, live: 1 } }, rs, cfg(), T0);
  assert.deepEqual(live.map(r => [r.m, r.k, r.lv || 0]), [['KRW-A', 'c', 0], ['KRW-C', 'c', 1]]);
  assert.deepEqual(G.sgMeetRows(res, { picks: snap.picks }, rs, cfg(), T0), [], 'AI 자리 고르기 없던 회의(회의 전 점검에서 끝)는 안 셈');
  // 30분 안 같은 코인·같은 묶음은 한 줄
  const M = G.sgMerge(rows, G.sgMeetRows(res, snap, rs, cfg(), T0 + 10 * MIN, ['KRW-X']));
  assert.equal(M.n, 0);
});
const kst = t => new Date(t + 9 * 3600e3).toISOString().slice(0, 19);
const bar = (t, o, c, hi = Math.max(o, c), lo = Math.min(o, c)) => ({ candle_date_time_kst: kst(t), opening_price: o, high_price: hi, low_price: lo, trade_price: c });
test('💪 채점: 회의 뒤 첫 5분봉부터만 (미래·과거 엿보기 없음) · 65분 전엔 안 함 · 관망 성적표와 같은 계산', async () => {
  reset();
  const at = T0 + 2 * MIN, row = { m: 'KRW-A', at, px: 1001, rt: 0.18, k: 'a', s: 1, sp: 0.8, tp: 1.2, hs: 0.1 };
  S.save('sgBook', { v: 1, rows: [row, { ...row, m: 'KRW-B', at: T0 + 30 * MIN }] });
  const bars = [];
  for (let t = T0 - 30 * MIN; t < T0 + 120 * MIN; t += 5 * MIN) bars.push(t < at ? bar(t, 2000, 2000) : bar(t, 1000, 1004));
  const api = { candles: async () => [...bars].reverse() };
  const n = await G.sgGrade(api, cfg(), T0 + 70 * MIN);
  assert.ok(n >= 1);
  const rows = G.sgRows(), a = rows.find(r => r.m === 'KRW-A'), b = rows.find(r => r.m === 'KRW-B');
  const w = bars.map(k => ({ t: Date.parse(k.candle_date_time_kst + '+09:00'), open: k.opening_price, high: k.high_price, low: k.low_price, close: k.trade_price })).filter(k => k.t >= at && k.t < at + 60 * MIN);
  assert.deepEqual(a.g, H.hbOutcome(row, w));
  assert.ok(a.g[2] < 1, '회의 앞 2000원 봉은 안 봄');
  assert.equal(b.g, undefined, '65분 안 된 줄은 아직');
});

// ── 증명 · 실전 · 되돌림 ─────────────────────────────────────────────
const gr = (n, f, o = {}) => Array.from({ length: n }, (_, i) => ({ m: `KRW-C${i}`, at: T0 + Math.floor(i / 10) * DAY + (i % 10) * 3600e3, px: 1, rt: 0.18, k: 'a', s: 1, g: [0, f(i), 1], ...o }));
test('💪 증명 (엄격): 30건↑ · 3일↑ · 평균 > 0 · t > 1.5 · 앞뒤 절반 + · 지금 순서 평균 이상 — 하나라도 빠지면 안 됨', () => {
  const ok = gr(30, i => 0.3 + (i % 3) * 0.1);
  assert.equal(G.sgProofB(ok).pass, true);
  assert.equal(G.sgProofB(ok.slice(0, 29)).pass, false, 'n');
  assert.equal(G.sgProofB(gr(30, i => 0.3 + (i % 3) * 0.1).map(r => ({ ...r, at: T0 + (r.at - T0) % (2 * DAY) }))).pass, false, '3일');
  assert.equal(G.sgProofB(gr(30, i => -0.3 + (i % 3) * 0.1)).pass, false, '평균');
  assert.equal(G.sgProofB(gr(30, i => (i % 2 ? 2 : -1.8))).pass, false, 't');
  assert.equal(G.sgProofB(gr(30, i => (i < 15 ? -0.05 + (i % 2) * 0.02 : 1 + (i % 3) * 0.1))).pass, false, '앞 절반');
  const base = [...ok, ...gr(30, () => 0.9, { k: 'c', s: undefined })];
  const P = G.sgProofB(base); assert.equal(P.base, 0.9); assert.equal(P.pass, false, '지금 순서 평균보다 낮음');
  assert.equal(G.sgProofB(ok, T0 + 2 * DAY).pass, false, 'since 뒤 것만');
  // D: 유진 실제 평균 이상 (없으면 0 이상)
  const y = gr(30, i => 0.3 + (i % 3) * 0.1, { k: 'y' });
  assert.equal(G.sgProofD(y, 0, null).pass, true); assert.equal(G.sgProofD(y, 0, 0.5).pass, false);
});
test('💪 자동: 그림자 → 증명 → 실전 · 실전 나쁨 20건 → 3일 쉼 → 다시 그림자 · off/on', () => {
  reset();
  const c = cfg(); let now = T0 + 4 * DAY;
  SL.sgPut('pick', { ph: 'shadow', since: T0 - 1 });
  assert.equal(SL.sgLive(c, 'pick', now), false);
  const s1 = G.sgStep('pick', c, gr(30, i => 0.3 + (i % 3) * 0.1), [], now);
  assert.equal(s1.ph, 'live'); assert.match(s1.say, /증명/); assert.equal(SL.sgLive(c, 'pick', now), true);
  const liveAt = SL.sgState('pick').liveAt;
  const bad = Array.from({ length: 20 }, (_, i) => ({ m: `KRW-L${i}`, at: liveAt + i * MIN, k: 'c', lv: 1, b: 1, x: -0.6 + (i % 2) * 0.1 }));
  assert.equal(G.sgStep('pick', c, bad.slice(0, 19), [], now + MIN), null, '19건이면 아직');
  const s2 = G.sgStep('pick', c, bad, [], now + MIN); assert.equal(s2.ph, 'rest'); assert.equal(SL.sgLive(c, 'pick', now + DAY), false);
  const s3 = G.sgStep('pick', c, [], [], now + 3 * DAY + 2 * MIN); assert.equal(s3.ph, 'shadow'); assert.ok(SL.sgState('pick').since > now, '새로 셈');
  assert.equal(SL.sgLive(cfg({ strongPick: 'on' }), 'pick', now), true); assert.equal(SL.sgLive(cfg({ strongPick: 'off' }), 'pick', now), false);
  SL.sgPut('pick', { ph: 'shadow', since: T0 - 1 });
  assert.equal(G.sgStep('pick', cfg({ strongPick: 'off' }), gr(30, i => 0.3 + (i % 3) * 0.1), [], now), null, 'off 는 그림자 기록만');
  // D 되돌림: 일지 꼬리표 ai.sgF
  const tr = Array.from({ length: 20 }, (_, i) => ({ at: new Date(T0 + i * MIN).toISOString(), via: 'desk', mode: 'dry', pct: -0.5 + (i % 2) * 0.1, ai: { sgF: 1 } }));
  const R = G.sgRevertD(tr, T0 - 1); assert.equal(R.n, 20); assert.equal(R.bad, true);
  assert.equal(G.sgRevertD(tr.map(t => ({ ...t, ai: {} })), T0 - 1).n, 0);
  assert.equal(G.deskAvg(tr, 'dry', T0 + DAY).n, 20);
});

// ── C 🎯 유진 막힘 이유 ─────────────────────────────────────────────
test('🎯 관문 이름: 가족 합의 (BTC 5분 먼저 · 빠진 것 전부) · 매수 길 거절 글 · 시장 전체 관문', () => {
  assert.deepEqual(G.confFails({ A: true, B: true, D: true, F: false }, 'BTC 5분 약함'), ['btc5']);
  assert.deepEqual(G.confFails({ F: false }, ''), ['btc5', 'ae', 'bc', 'de', 'n2']);
  assert.deepEqual(G.confFails({ F: true, B: true, D: true }, '', { rg: true }), ['st_rg']);
  assert.deepEqual(G.confFails({ F: true, A: true }, ''), ['bc', 'de', 'n2']);
  assert.deepEqual(G.confFails({ F: true, A: true, B: true, D: true }, '🧭 1시간·4시간 둘 다 내림'), ['st_tr']);
  const T = { '서킷 브레이커 제한 단계': 'brk', 'BTC가 15분 사이 -1.20% 급락 중 (회복할 때까지 새로 안 삼)': 'btc15', '오늘 전담 데스크 매수 6번을 다 씀': 'day', '😴 손실 뒤 15분 쉼': 'rest', '빗썸 유의 종목': 'warn', '이미 보유': 'held', '다른 데스크 매수 중': 'busy', '값이 움직임 (0.4%)': 'move', '주문 길: 지정가 안 사짐': 'order', '이 코인 뺌 (기록이 손해)': 'proof', '🕒 나쁜 시간대 쉼': 'hour', '': 'buy' };
  for (const [w, c] of Object.entries(T)) assert.equal(G.tryGate(w), c, w);
  for (const c of ['btc5', 'brd', 'btc15', 'brk']) assert.ok(G.GATE_MKT.has(c));
  for (const c of ['stop', 'ev', 'proof', 'warn']) assert.ok(!G.GATE_MKT.has(c));
});
test('🎯 1분 칸: 가장 멀리 간 단계가 남음 · 2분 뒤 셈 · 관문·시간마다 표본 1개 · 3일만', () => {
  const cur = {}, st = { days: {} }, t = T0 + 10 * MIN + 5e3;
  G.ygMark(cur, 'KRW-A', t, 'conf', 'btc5', ['btc5', 'ae'], 100);
  G.ygMark(cur, 'KRW-A', t + 1e3, 'ev', 'ev', null, 101);
  G.ygMark(cur, 'KRW-A', t + 2e3, 'conf', 'btc5', ['btc5'], 102); // 뒤에 와도 낮은 단계는 안 덮음
  G.ygMark(cur, 'KRW-B', t, 'conf', 'btc5', ['btc5', 'bc'], 50);
  G.ygMark(cur, 'KRW-C', t, 'try', 'buy', null, 10); G.ygMark(cur, 'KRW-C', t, 'buy', 'buy', null, 10);
  assert.deepEqual(G.ygFlush(st, cur, t + MIN), [], '2분 전엔 안 셈 (주문 결과 기다림)');
  const samp = G.ygFlush(st, cur, t + 3 * MIN);
  const d = st.days[S.kstDay ? S.kstDay(t) : new Date(t + 9 * 3600e3).toISOString().slice(0, 10)];
  assert.equal(d.n, 3); assert.equal(d.buy, 1); assert.deepEqual(d.f, { ev: 1, btc5: 1, buy: 1 });
  assert.equal(d.a.btc5, 2); assert.equal(d.a.ae, 1); assert.equal(d.a.bc, 1);
  assert.deepEqual(samp.map(s => [s.m, s.c]), [['KRW-A', 'ev'], ['KRW-B', 'btc5']]);
  assert.equal(samp[0].px, 101, '가장 멀리 간 때 가격');
  // 같은 시간·같은 관문은 표본 하나
  G.ygMark(cur, 'KRW-D', t + MIN, 'conf', 'btc5', ['btc5'], 7);
  assert.equal(G.ygFlush(st, cur, t + 4 * MIN).length, 0);
  assert.equal(Object.keys(cur).length, 0, '메모리 비움');
  for (let i = 1; i <= 5; i++) { G.ygMark(cur, 'KRW-A', t + i * DAY, 'ev', 'ev', null, 1); G.ygFlush(st, cur, t + i * DAY + 3 * MIN); }
  assert.equal(Object.keys(st.days).length, G.SG.gDays, '3일만 보관');
  const sum = G.ygSum(st, [{ m: 'KRW-A', at: t + 5 * DAY, k: 'g', c: ['ev'], g: [-0.4, -0.5, 0.1] }], t + 5 * DAY);
  assert.equal(sum.seen, 1); assert.deepEqual(sum.g[0], ['ev', 1, 1, -0.4, 1]);
});

// ── 엔진 고리 (설치 · 1분 시세 · 넘김 · 유진) ─────────────────────────
test('💪 엔진 고리: 1분 시세 뒤 점수 · 그림자면 1단계 그대로 · 실전이면 강한 코인 넘김 · 후보에 점수 · 유진 결과 셈 · 강한 코인만 완화', async () => {
  reset();
  class E { kimpPollTick() { return 'k'; } v175Wide() { return { px5: 1 }; } v175Picks() {} v175Res() {} v175Tick() { return null; } async deskTry(m) { return m === 'KRW-STR' ? { pos: {} } : { no: '빗썸 유의 종목' }; } }
  G.sgInstall(E);
  const e = new E(); e.polls = polls(); e.cfg = cfg({ meetUnblock: 'off' }); e.st = { positions: [] }; e.prices = { 'KRW-STR': 103, 'KRW-F1': 99 };
  const now = e.polls.at(-1).at, realNow = Date.now; Date.now = () => now;
  try {
  assert.equal(e.kimpPollTick(e.polls.at(-1).at), 'k', '원래 일 그대로');
  assert.deepEqual(e.skRs.strong, ['KRW-STR']);
  assert.deepEqual(e.v175Wide(), { px5: 1 }, '그림자: 1단계 그대로');
  const snap = { picks: [pick('KRW-STR'), pick('KRW-F1')] }; e.v175Picks(snap);
  assert.ok(snap.picks[0].sgr.ok && snap.picks[0].sgr.e60 > 0);
  e.cfg = cfg(); assert.deepEqual(e.v175Wide().strong, ['KRW-STR'], '🚪 v228.97 회의 막힘 풀기 실전이면 증명 없이 더함');
  e.cfg = cfg({ strongPick: 'on', meetUnblock: 'off' }); SL.sgMemoReset();
  assert.deepEqual(e.v175Wide().strong, ['KRW-STR']); e.st.positions = [{ market: 'KRW-STR' }]; assert.deepEqual(e.v175Wide().strong, [], '보유 코인은 안 넘김');
  // 유진 강한 코인: 강하지 않으면 null · 그림자 'sh' · 실전 'live'
  assert.equal(e.yjStrongF('KRW-F1', now), null);
  SL.sgMemoReset(); S.saveSettings?.(cfg());
  assert.ok(['sh', 'live'].includes(e.yjStrongF('KRW-STR', now)));
  const row = e.yjStrongRow('KRW-STR', now, { ask: 103, sp: 0.8, tp: 1.2, rt: 0.18, hs: 0.05 });
  assert.equal(row.k, 'y'); assert.equal(e.yjStrongRow('KRW-STR', now + MIN, { ask: 103, sp: 0.8, tp: 1.2 }), null, '코인마다 5분에 한 번');
  await e.deskTry('KRW-STR', {}, now); await e.deskTry('KRW-F1', {}, now);
  e.ygTick(now + 3 * MIN);
  const d = Object.values(e.ygSt.days)[0]; assert.equal(d.buy, 1); assert.equal(d.f.warn, 1);
  assert.ok(e.skPend.some(r => r.k === 'g' && r.c[0] === 'warn'));
  } finally { Date.now = realNow; }
  assert.match(read('app/js/simpass.js'), /import\('\.\/strong\.js'\)\.then\(m => m\.sgInstall\(Engine\)\)/);
  assert.ok(read('app/js/engine.js').trimEnd().endsWith('installSp(Engine);'), 'engine.js 끝 그대로');
});
test('🛡 유진 완화는 BTC 5분 관문만: 손절·기대·코인 증명·매수 길(deskNo·codeNo·block) 그대로 · 일지 꼬리표', () => {
  const d = read('app/js/desk.js');
  assert.match(d, /const fT = \{ \.\.\.f, F: true \}, c2 = deskConf\(fT, fv\)/);
  assert.match(d, /if \(!cf\.ok && !f\.F && !sg\?\.no\)/, '공부 관문(sg.no)에 막힌 건 안 풂');
  assert.match(d, /if \(sto\.no\) \{ if \(sgF === 'sh'\) return null;/);
  assert.match(d, /if \(sgF\) \{ if \(ygOn\)[^\n]*return sgF === 'sh' \? null : note/, '기대 관문 그대로 · 점수 매수 안 씀');
  assert.match(d, /this\.deskNo\(m, now, \{ trial: !!x\.trial/, '데스크 관문 그대로'); assert.match(d, /this\.codeNo\?\.\(m, now, 'desk'/);
  assert.match(d, /\.\.\.\(x\.sgF \? \{ sgF: 1 \} : \{\}\)/);
  assert.match(read('app/js/codebuy.js'), /this\.block\(this\.ph\(\), m\)/, 'BTC 15분 급락·시장 폭·서킷 브레이커 (engine.block) 그대로');
});

// ── 서버 → 폰 ──────────────────────────────────────────────────────
test('💪🎯 서버 요약: stSlice sk → 폰 sgIn · 1.6KB 안 · 📋 줄 · 카드', () => {
  reset();
  const eng = { st: { positions: [], day: {} }, cfg: cfg(), equity: () => 0, skRs: G.rsScan(polls()) };
  const now = eng.skRs.at;
  const yg = { days: { [new Date(now + 9 * 3600e3).toISOString().slice(0, 10)]: { n: 40, buy: 1, cs: ['KRW-A', 'KRW-B'], f: { btc5: 30, ev: 9, buy: 1 }, a: { btc5: 35, ev: 9, bc: 20 }, h: {}, smN: 0, smH: {} } } };
  S.save('yjGate', yg);
  const sl = SH.stSlice(eng, { trades: [], now });
  assert.ok(sl.sk && JSON.stringify(sl.sk).length <= G.SG.slimMax, JSON.stringify(sl.sk).length);
  const v = G.sgIn(JSON.parse(JSON.stringify(sl.sk)));
  assert.equal(v.top[0][0], 'STR'); assert.equal(v.C.seen, 2); assert.equal(v.C.buy, 1); assert.equal(v.C.g[0][0], 'btc5'); assert.equal(v.C.mk, 77);
  const L = G.sgLines(v);
  assert.match(L[0], /^💪 강한 코인 \(지금\): STR /); assert.match(L[2], /🎯 유진이 오늘 본 코인 2 · 산 것 1 · 가장 많이 막은 조건 BTC 5분 약함 \(30번\)/);
  assert.match(L[1], /연습 0\/30/); assert.match(L[3], /유진 강한 코인 완화/);
  const card = G.sgCard(v); assert.match(card, /<table class="sb">/); assert.match(card, /BTC 5분 약함 🌐/);
  assert.equal(G.sgIn({ top: [['<b>', 1]], C: { g: [['xx', 1]] } }).top.length, 0, '모양 검사');
  assert.equal(G.sgIn(null), null); assert.match(G.sgLines(null)[0], /서버 값 기다리는 중/);
  assert.match(read('app/js/viewer.js'), /st\.sk = skIn\(M\.sk\)/);
  assert.match(read('app/js/main.js'), /S\.srvView\(\) \? engine\.st\?\.sk/);
  assert.match(read('app/index.html'), /<div id="sgcard"><\/div>/);
});
test('💪 보관: 종류별 300줄 · 실전 줄 120줄 30일 · 7일', () => {
  const rows = [];
  for (let i = 0; i < 400; i++) rows.push({ m: 'KRW-A', at: T0 + i * MIN, k: 'g', c: ['ev'] }, { m: 'KRW-B', at: T0 + i * MIN, k: 'a', s: 1 }, { m: 'KRW-C', at: T0 + i * MIN, k: 'c', lv: i % 2 });
  rows.push({ m: 'KRW-OLD', at: T0 - 8 * DAY, k: 'a' }, { m: 'KRW-LV', at: T0 - 20 * DAY, k: 'c', lv: 1 });
  const p = G.sgPrune(rows, T0 + 400 * MIN);
  assert.equal(p.filter(r => r.k === 'g').length, 300); assert.equal(p.filter(r => r.lv).length, 120);
  assert.ok(!p.some(r => r.m === 'KRW-OLD'));
});

// ── ⚙ 네 곳 · 💾 · SW · README ─────────────────────────────────────
test('⚙ strongPick · deskStrong 네 곳 · LEVER_KEYS · SW · README 첫 칸', () => {
  for (const k of ['strongPick', 'deskStrong']) {
    assert.equal(S.DEFAULT_SETTINGS[k], 'auto');
    const f = U.FIELDS[k]; assert.equal(f[0], 'proof'); assert.ok(f[1].length <= 24, f[1]); assert.ok(f[2].length <= 40, f[2]);
    assert.match(read('app/index.html'), new RegExp(`<select name="${k}"><option value="auto">[^<]+</option><option value="off">[^<]+</option><option value="on">`));
  }
  const m = read('app/js/main.js');
  assert.match(m, /for \(const k of \['strongPick', 'deskStrong'\]\) if \(f\.elements\[k\]\) f\.elements\[k\]\.value = \['off', 'on'\]\.includes\(c\[k\]\)/);
  assert.match(m, /for \(const k of \['strongPick', 'deskStrong'\]\) if \(f\.elements\[k\]\) c\[k\] = \['off', 'on'\]\.includes\(f\.elements\[k\]\.value\)/);
  for (const k of ['sgBook', 'sgPickSt', 'sgDeskSt', 'yjGate']) assert.ok(B.LEVER_KEYS.includes(k), k);
  const sw = read('app/sw.js'); assert.match(sw, /'js\/strong\.js'/); assert.match(sw, /'js\/strongslot\.js'/);
  assert.ok(read('app/README.md').includes('\n## v228.93 💪 혼자 강한 코인 찾기 + 🎯 유진 막힘 이유'));
  for (const f2 of ['app/js/strong.js', 'app/js/strongslot.js']) assert.ok(!/claude-|opus|sonnet|haiku|budget_tokens|https?:\/\//i.test(read(f2)), f2);
});

// ── 🔧 검사 고침 (v228.91 리뷰) ─────────────────────────────────────
test('🔧 검사 1: 1시간 꼭대기에서 15분 +1%↑ 계속 오르며 거래 몰린 코인 = 추격 (과열 · 💪 아님) · 버팀 없는 코인도 💪 아님', () => {
  const ph = [], t0 = T0, N = 30;
  for (let i = 0; i <= 75; i++) {
    const px = {}, acc = {};
    px['KRW-BTC'] = 1e8 * (1 - 0.0001 * i); acc['KRW-BTC'] = 1e9 * i;
    for (let k = 0; k < N; k++) { px['KRW-C' + k] = 1000 * (1 - 0.0001 * i); acc['KRW-C' + k] = 2e6 * i; }
    const r = i < 15 ? 0 : i < 60 ? (i - 15) / 45 * 0.008 : 0.008 + (i - 60) / 15 * 0.014;
    px['KRW-X'] = 1000 * (1 + r); acc['KRW-X'] = 3e6 * i + (i > 70 ? 6e6 * (i - 70) : 0);
    ph.push({ at: t0 + i * MIN, px, acc });
  }
  const x = G.rsScan(ph, { minHv: 1e6 }).by['KRW-X'];
  assert.ok(x.tg.includes('hot'), 'entry.js 추격 규칙 (15분 +1%↑ · 1시간 범위 85%↑)');
  assert.ok(!x.ok, '💪 아님');
  assert.ok(!x.tg.includes('vol'), '5분 오르는 중 거래 늘어남은 가점 없음');
  // 버팀 조건: 저점 높아짐 + 평균가 위 + 5분 +0.2% 이하 (또는 눌림 버팀)
  const src = read('app/js/strong.js');
  assert.match(src, /const held = tg\.includes\('pb'\) \|\| \(hl && above && fin\(x\.r5\) && x\.r5 <= 0\.2\)/);
  assert.match(src, /&& x\.v5 > 0 && held;/);
  assert.match(src, /pump = e15 >= 0\.8 && \(\(fin\(e5\) && e5 > 0\) \|\| \(fin\(x\.r5\) && x\.r5 >= 0\.3\)\)/);
});
test('🔧 검사 5·9: 본 코인 수는 60개 넘어도 셈 · 매수 길 결과 기다리는 칸은 늦게 와도 한 번만 셈', () => {
  const cur = {}, st = { days: {} }, t = T0 + 10 * MIN + 5e3;
  for (let i = 0; i < 90; i++) G.ygMark(cur, `KRW-K${i}`, t, 'conf', 'btc5', ['btc5'], 10);
  G.ygFlush(st, cur, t + 3 * MIN);
  G.ygMark(cur, 'KRW-K1', t + 3 * MIN, 'conf', 'btc5', ['btc5'], 10); G.ygFlush(st, cur, t + 6 * MIN);
  assert.equal(G.ygSum(st, [], t + 6 * MIN).seen, 90, '같은 코인은 한 번 · 60개 상한 없음');
  // 늦은 결과: 기다리는 표시(w) 칸은 8분까지 남김 → 결과가 같은 칸에 → 한 번 셈
  const c2 = {}, s2 = { days: {} };
  const e = G.ygMark(c2, 'KRW-A', t, 'ev', 'ev', null, 5); e.w = 1;
  G.ygFlush(s2, c2, t + 4 * MIN);
  assert.ok(c2['KRW-A'], '결과 기다리는 칸은 안 셈');
  e.w = 0; G.ygMark(c2, 'KRW-A', t, 'try', 'cap', null, 5);
  G.ygFlush(s2, c2, t + 5 * MIN);
  const d = Object.values(s2.days)[0];
  assert.equal(d.n, 1); assert.deepEqual(d.f, { cap: 1 });
  const src = read('app/js/strong.js');
  assert.match(src, /e\.w = \(e\.w \|\| 0\) \+ 1/, 'deskTry 앞에서 칸을 잡음');
  const dk = read('app/js/desk.js');
  assert.match(dk, /if \(!\(px > 0\)\) \{ try \{ this\.yjMark\?\.\(m, now, 'data', 'data'\)/, '시세 없음도 셈');
  assert.match(dk, /deskModeOf\(this\.cfg\) !== 'auto' \? 'time' : 'proof'/, '⚙ 그림자만 = 매수 모드 아님');
});
test('🔧 검사 6: 실전에서 더한 강한 코인(sgInj)이 예전 순서에도 들어가도 실전 표시 (되돌림 셈)', () => {
  const pk = m => ({ market: m, ticker: { price: 1000 }, book: { spreadPct: 0.1 }, sim: { stopPct: 0.8, targetPct: 1.2 } });
  const snap = { picks: [pk('KRW-A'), { ...pk('KRW-S'), sgInj: 1 }], sgM: { old: ['KRW-A', 'KRW-S'], alt: ['KRW-A', 'KRW-S'], live: 1 } };
  const res = { board: snap.picks.map(p => ({ market: p.market, price: 1000, plan: { sp: 0.8, tp: 1.2 } })) };
  const rows = G.sgMeetRows(res, snap, null, cfg(), T0);
  assert.deepEqual(rows.map(r => [r.m, r.lv || 0]), [['KRW-A', 0], ['KRW-S', 1]]);
});
test('🔧 검사 7·8: 채점 중이면 표본을 안 꺼냄 · AI 자리 되돌림은 회의 길로 산 거래만', async () => {
  reset();
  // 8: 유진(desk) 거래는 안 셈 · 회의 길(via 없음 = meet)은 셈
  const row = { m: 'KRW-A', at: T0, k: 'c' }, op = new Date(T0 + MIN).toISOString();
  const V = new Set(SL.SG_MEET_VIA);
  assert.equal(H.hbBought(row, [{ market: 'KRW-A', opened: op, pct: 1, via: 'desk' }], [], { via: V }), null);
  assert.equal(H.hbBought(row, [{ market: 'KRW-A', opened: op, pct: 1, via: 'codeLane' }], [], { via: V }), null);
  assert.deepEqual(H.hbBought(row, [{ market: 'KRW-A', opened: op, pct: 1 }], [], { via: V }), { b: 1, x: 1 });
  assert.deepEqual(H.hbBought(row, [{ market: 'KRW-A', opened: op, pct: 1, via: 'desk' }], []), { b: 1, x: 1 }, '관망 성적표는 예전 그대로');
  const eng = read('app/js/engine.js').match(/export const MEET_VIA = Object\.freeze\((\[[^\]]*\])\)/)[1];
  assert.deepEqual(JSON.parse(eng.replace(/'/g, '"')), [...SL.SG_MEET_VIA], 'engine MEET_VIA 와 같음');
  // 7: 채점 중 skTick → 표본 그대로
  let rel; const api = { candles: () => new Promise(r => { rel = () => r([]); }) };
  S.save(G.SG.key, { v: 1, rows: [{ m: 'KRW-A', at: T0 - 70 * MIN, px: 1, rt: 0.1, k: 'a', s: 1 }] });
  const p1 = G.sgGrade(api, cfg(), T0);
  assert.ok(G.sgBusy());
  function E() {} G.sgInstall(E);
  const e = new E(); e.api = api; e.cfg = cfg(); e.skPend = [{ m: 'KRW-B', at: T0, px: 1, rt: 0.1, k: 'y', s: 1 }];
  assert.equal(e.skTick(T0 + 11 * MIN), null);
  assert.equal(e.skPend.length, 1, '표본 안 잃음');
  rel(); await p1;
  assert.ok(!G.sgBusy());
});
test('🔧 검사 4: 유진 완화 실전 신호는 그림자·공부 기록·점수 매수 길에 안 들어감', () => {
  const dk = read('app/js/desk.js');
  assert.match(dk, /if \(!sgX\) v\.open\.push\(sh\);/);
  assert.match(dk, /if \(!sgX\) \{ try \{ this\.ladShadow/);
  assert.match(dk, /if \(!sgX\) \{\n\s+this\.deskLogSave\(now\); dayBump\(ds, 'sig', now\)/);
  assert.match(dk, /if \(!sgX\) \{\n\s+try \{ if \(ys\) this\.ysOpen/);
  assert.match(dk, /&& sh && !xp\.sgF/);
});
