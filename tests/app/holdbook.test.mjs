// 🔭🧱 v228.89 관망 성적표 (기록·채점·이유별·보관·서버 요약) + '바로 위 저항' 기준 연습 (새 규칙·증명·실전·되돌림·⚙)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const H = await import('../../app/js/holdbook.js');
const R = await import('../../app/js/rsoft.js');
const CC = await import('../../app/js/codecrew.js');
const CF = await import('../../app/js/chartfeat.js');
const AN = await import('../../app/js/analog.js');
const SH = await import('../../app/js/srvhost.js');
const U = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const DAY = 86400e3, MIN = 60e3;
const T0 = Date.parse('2026-12-20T03:00:00Z');
const cfg = (o = {}) => ({ ...S.DEFAULT_SETTINGS, feePct: 0.04, slippagePct: 0.05, mode: 'dry', ...o }); // 왕복 비용 0.18%
const reset = () => { mem.clear(); R.rsMemoReset(); H.hbSlimReset(); };

const pick = (m, o = {}) => ({ market: m, name: m.slice(4), ticker: { price: 1000 }, book: { spreadPct: 0.2, imbalance: 0.1 }, sim: { stopPct: 0.8, targetPct: 1.2 }, cf: { rk: 1, r: 1, s: 1, rp: 2.5, rn: 1 }, tape: { askCov: 2 }, ...o }); // 🔧 v228.92 호가를 2% 까지 봄 (못 보면 '모름')
const brow = (m, total, o = {}) => ({ market: m, name: m.slice(4), price: 1000, total, plan: { sp: 0.8, tp: 1.2, rt: 0.2 }, ...o });
const meet = () => {
  const res = {
    market: 'KRW-AAA', decision: 'HOLD', reason: 'ace', need: 1, ace: { decision: 'HOLD', risk_codes: ['resistance'] }, zen: { verdict: 'BUY', risk_codes: [] },
    others: [
      { market: 'KRW-BBB', decision: 'HOLD', reason: 'risk', guard: { team: { AGGR: { approve: true, risk_codes: [] }, NEUT: { approve: false, risk_codes: ['thin_book', 'resistance'] }, CONS: { approve: false, risk_codes: ['sell_pressure'] } } } },
      { market: 'KRW-CCC', decision: 'BUY', reason: 'ace', ace: { decision: 'BUY', risk_codes: [] } },
      { market: 'KRW-EEE', decision: 'HOLD', reason: 'insp' },
    ],
    board: [brow('KRW-AAA', 1.4), brow('KRW-BBB', 1.2), brow('KRW-CCC', 1.6), brow('KRW-DDD', 0.4), brow('KRW-EEE', 1.1), brow('KRW-FFF', 1.3), brow('KRW-ZZZ', 2, { ai0: 1 }), brow('KRW-PRE', 3, { pre: true })],
  };
  const snap = { picks: ['AAA', 'BBB', 'CCC', 'DDD', 'EEE', 'FFF', 'ZZZ'].map(c => pick('KRW-' + c)) };
  return { res, snap };
};

// ── 🔭 기록 · 중복 ─────────────────────────────────────────────────
test('🔭 기록: 사지 않은 회의 후보 · 이유 꼬리표 (승우 → 도현 → 리스크 팀) · AI 밖·미리보기 줄 빼고 · 기준 가격 = 현재가 + 호가 차이 절반', () => {
  reset();
  const { res, snap } = meet();
  assert.equal(H.hbMeet(res, snap, cfg(), T0), 6);
  const rows = H.hbRows(), by = Object.fromEntries(rows.map(r => [r.m, r]));
  assert.deepEqual(Object.keys(by).sort(), ['KRW-AAA', 'KRW-BBB', 'KRW-CCC', 'KRW-DDD', 'KRW-EEE', 'KRW-FFF']);
  assert.deepEqual(by['KRW-AAA'].c, ['resistance']); assert.equal(by['KRW-AAA'].k, 'ace');
  assert.deepEqual(by['KRW-BBB'].c.sort(), ['resistance', 'sell_pressure', 'thin_book']); assert.equal(by['KRW-BBB'].k, 'risk');
  assert.equal(by['KRW-CCC'].k, 'buy'); assert.deepEqual(by['KRW-CCC'].c, []);
  assert.deepEqual(by['KRW-DDD'].c, ['below_bar']); assert.deepEqual(by['KRW-FFF'].c, ['more']); assert.deepEqual(by['KRW-EEE'].c, ['insp']);
  assert.equal(by['KRW-AAA'].px, 1001, '1000 × (1 + 0.2/200)');
  assert.equal(by['KRW-AAA'].rt, 0.18); assert.equal(by['KRW-AAA'].sp, 0.8); assert.equal(by['KRW-AAA'].tp, 1.2);
  assert.ok(!rows.some(r => r.m === 'KRW-ZZZ' || r.m === 'KRW-PRE'));
});
test('🔭 중복: 같은 코인 60분 안 다시 본 회의는 첫 줄만 (채점 60분 창이 안 겹치게) · 60분 지나면 새 줄', () => {
  reset();
  const { res, snap } = meet();
  H.hbMeet(res, snap, cfg(), T0);
  assert.equal(H.hbMeet(res, snap, cfg(), T0 + 10 * MIN), 0, '10분 뒤 재회의 → 안 셈');
  assert.equal(H.hbMeet(res, snap, cfg(), T0 + 31 * MIN), 0, '🔧 v228.92 31분 뒤도 한 줄 (예전엔 새 줄 → 60분 창 절반 겹침)');
  assert.equal(H.hbMeet(res, snap, cfg(), T0 + 59 * MIN), 0);
  assert.equal(H.hbMeet(res, snap, cfg(), T0 + 61 * MIN), 6);
  assert.equal(H.hbRows().length, 12);
});

// ── 🔭 채점 (같은 매도 규칙 · 비용) ─────────────────────────────────
const bars = (path, t0 = T0) => path.map((c, i) => ({ t: t0 + i * 5 * MIN, open: i ? path[i - 1] : 1001, high: Math.max(c, i ? path[i - 1] : 1001) + 0.5, low: Math.min(c, i ? path[i - 1] : 1001) - 0.5, close: c }));
test('🔭 결과: 🔮 이때 샀다면과 같은 매도 규칙(exitWhy) · 30분·60분 − 왕복 비용 · 60분 최고 상승', () => {
  const row = { px: 1001, rt: 0.18, sp: 0.8, tp: 1.2 };
  const w = bars([1002, 1003, 1004, 1005, 1006, 1004, 1003, 1003, 1002, 1002, 1001, 1001]);
  const g = H.hbOutcome(row, w);
  const e60 = AN.exitWhy(1001, w, 0.8, 1.2, { rt: 0.18, maxBars: 12 }).r, e30 = AN.exitWhy(1001, w.slice(0, 6), 0.8, 1.2, { rt: 0.18, maxBars: 6 }).r;
  assert.equal(g[0], +(e30 - 0.18).toFixed(3)); assert.equal(g[1], +(e60 - 0.18).toFixed(3));
  assert.equal(g[2], +((1006.5 / 1001 - 1) * 100).toFixed(2));
  // 목표 닿음: +1.2% − 비용 0.18 = +1.02
  const up = bars([1003, 1007, 1014, 1016, 1016, 1016, 1016, 1016, 1016, 1016, 1016, 1016]);
  assert.equal(H.hbOutcome(row, up)[1], 1.02);
  assert.equal(H.hbOutcome(row, up.slice(0, 5)), null, '봉 모자람 (6개 아래)');
  // 계획 없음 → 그냥 들고 있기
  assert.equal(H.hbOutcome({ px: 1000, rt: 0.2 }, bars(Array(12).fill(1010)))[1], 0.699, '진입 = 첫 봉 시가 1001');
});
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const apiOf = (path, t0 = T0) => ({ calls: [], async candles(m, u, n) { this.calls.push([m, u, n]); return path.map((c, i) => ({ candle_date_time_kst: kst(t0 + i * 5 * MIN), opening_price: i ? path[i - 1] : 1001, high_price: c + 0.5, low_price: c - 0.5, trade_price: c })).reverse(); } });
test('🔭 채점: 65분 뒤 · 산 것은 빼고 b·x · 매수 판정인데 안 산 것 → 매수 직전 관문 · 16시간 지나면 버림', async () => {
  reset();
  const { res, snap } = meet();
  H.hbMeet(res, snap, cfg(), T0);
  const api = apiOf([1002, 1003, 1004, 1005, 1006, 1004, 1003, 1003, 1002, 1002, 1001, 1001, 1000, 1000]);
  assert.equal(await H.hbGrade(api, cfg(), T0 + 30 * MIN, { trades: [], positions: [] }) >= 1, true); // CCC 30분 → gate
  assert.equal(api.calls.length, 0, '65분 전엔 봉 안 받음');
  const trades = [{ market: 'KRW-FFF', opened: new Date(T0 + 3 * MIN).toISOString(), at: new Date(T0 + 40 * MIN).toISOString(), pct: 0.7, mode: 'dry' }];
  await H.hbGrade(api, cfg(), T0 + 70 * MIN, { trades, positions: [] });
  const by = Object.fromEntries(H.hbRows().map(r => [r.m, r]));
  assert.deepEqual(by['KRW-CCC'].c, ['gate']);
  assert.equal(by['KRW-FFF'].b, 1); assert.equal(by['KRW-FFF'].x, 0.7);
  assert.ok(Array.isArray(by['KRW-AAA'].g) && by['KRW-AAA'].g.length === 3);
  assert.deepEqual(api.calls[0].slice(1), [5, 200]);
  const S1 = H.hbSum(cfg(), T0 + 70 * MIN, H.hbRows(), trades);
  assert.equal(S1.n, 5, '산 FFF 빼고 5건'); assert.equal(S1.bn, 1); assert.equal(S1.bm, 0.7);
  // 16시간 지나 못 채점한 줄은 버림 표시
  reset(); H.hbMeet(res, snap, cfg(), T0);
  await H.hbGrade({ async candles() { throw new Error('x'); } }, cfg(), T0 + 17 * 3600e3, { trades: [], positions: [] });
  assert.ok(H.hbRows().every(r => r.gx === 1));
});

// ── 🔭 이유별 · t · 판정 ───────────────────────────────────────────
const gRow = (m, at, n60, c = ['resistance'], o = {}) => ({ m, at, px: 1000, rt: 0.18, k: 'ace', c, g: [n60 / 2, n60, Math.max(0, n60 + 0.3)], ...o });
test('🔭 이유별: 건수 · 맞음% (60분 ≤ 0) · 평균 · t · 놓친 돈 평균 · 쉬운 말 판정', () => {
  const rows = [];
  for (let i = 0; i < 12; i++) rows.push(gRow('KRW-R' + i, T0 + i * 3600e3, 0.4 + (i % 3) * 0.1)); // 저항: 늘 + (놓침)
  for (let i = 0; i < 12; i++) rows.push(gRow('KRW-S' + i, T0 + i * 3600e3, -0.5 - (i % 2) * 0.2, ['sell_pressure'])); // 매도 쏠림: 늘 − (잘 거름)
  rows.push(gRow('KRW-B', T0, 2, ['resistance'], { b: 1 })); // 산 것 → 빼기
  const s = H.hbSum(cfg(), T0 + 13 * 3600e3, rows, []);
  assert.equal(s.n, 24); assert.equal(s.ok, 50);
  assert.equal(s.ms, +(((0.4 + 0.5 + 0.6) * 4) / 12).toFixed(3));
  const r = Object.fromEntries(s.r.map(x => [x[0], x]));
  assert.equal(r.resistance[1], 12); assert.equal(r.resistance[2], 0); assert.ok(r.resistance[4] > 1.5);
  assert.equal(r.sell_pressure[2], 100); assert.ok(r.sell_pressure[3] < 0);
  assert.match(H.hbVerdict(r.resistance), /바로 위 저항 관망이 돈을 놓침 \(t .+ > 1\.5\)/);
  assert.equal(H.hbVerdict(r.sell_pressure), '체결 매도 쏠림 관망은 잘 거름');
  assert.match(H.hbVerdict(['resistance', 4, 50, 0.1, 0.3]), /모으는 중 \(4\/10\)/);
  const card = H.hbCard(cfg(), T0 + 13 * 3600e3, H.hbSlim(cfg(), T0, { force: true }) && s);
  assert.match(card, /관망 24건 · 관망이 맞음 50%/); assert.match(card, /<table class="sb">/); assert.match(card, /저항 완화 연습/);
});

// ── 🔭 보관 한도 ────────────────────────────────────────────────────
test('🔭 보관: 7일 · 하루 120줄 · 새로고침(저장소)에도 남음', () => {
  reset();
  const now = T0 + 10 * DAY;
  const rows = [...Array(1200)].map((_, i) => ({ m: 'KRW-X' + (i % 50), at: now - i * 8 * MIN, px: 1, rt: 0.2, k: 'ace', c: ['nocode'] }));
  const old = { m: 'KRW-OLD', at: now - 8 * DAY, px: 1, rt: 0.2, k: 'ace', c: ['nocode'] };
  const kept = H.hbPrune([...rows, old], now);
  assert.ok(kept.length <= 7 * H.HB.dayCap); assert.ok(!kept.some(r => r.m === 'KRW-OLD'));
  assert.ok(kept.every(r => now - r.at <= 7 * DAY));
  S.save(H.HB.key, { v: 1, rows: kept });
  assert.equal(JSON.parse(mem.get('pt.' + H.HB.key)).rows.length, kept.length, '저장소에 그대로');
  assert.ok(mem.get('pt.' + H.HB.key).length < 200e3, '약 150KB 안');
});

// ── 🔭 서버 요약 (폰은 보여 주기만) ────────────────────────────────
test('🔭 서버 요약: stSlice hb → 폰 hbIn · 1.5KB 안 · 폰 카드·📋 줄이 서버 값으로', () => {
  reset();
  const rows = [];
  for (let i = 0; i < 40; i++) rows.push(gRow('KRW-R' + i, T0 + i * 600e3, (i % 5) - 2, ['resistance', 'sell_pressure', 'chasing_top', 'no_volume', 'thin_book', 'downtrend'].slice(0, 1 + (i % 6))));
  S.save(H.HB.key, { v: 1, rows });
  const now = T0 + 8 * 3600e3;
  const sl = SH.stSlice({ st: { positions: [], day: {} }, cfg: cfg(), equity: () => 0 }, { trades: [], now });
  assert.ok(sl.hb && sl.hb.n === 40, JSON.stringify(sl.hb));
  assert.ok(JSON.stringify(sl.hb).length <= 1500, String(JSON.stringify(sl.hb).length));
  const v = H.hbIn(JSON.parse(JSON.stringify(sl.hb)));
  assert.deepEqual(v.r, sl.hb.r); assert.equal(v.p.ph, 'shadow');
  assert.equal(H.hbIn({ n: 'x' }), null); assert.equal(H.hbIn(null), null);
  assert.deepEqual(H.hbIn({ n: 3, r: [['<b>', 1], ['resistance', 2, 50, 0.1, 1]] }).r, [['resistance', 2, 50, 0.1, 1]], '이상한 꼬리표 버림');
  mem.clear();
  assert.deepEqual(H.hbLines(cfg(), now, sl.hb), H.hbLines(cfg(), now, v), '폰 = 서버 값');
  assert.match(H.hbLines(cfg(), now, sl.hb)[0], /🔭 관망 성적표 \(7일\): 40건/);
  assert.match(H.hbLines(cfg(), now, sl.hb)[1], /🧱 저항 완화 연습 0\/30/);
  assert.match(read('app/js/viewer.js'), /st\.hb = hbIn\(M\.hb\)/);
  assert.match(read('app/js/main.js'), /hbHtml\(engine\.cfg, Date\.now\(\), S\.srvView\(\) \? engine\.st\.hb : null, S\.srvView\(\)\)/);
  assert.match(read('app/js/main.js'), /hbCard\(engine\.cfg, Date\.now\(\), S\.srvView\(\) \? engine\.st\.hb : null, S\.srvView\(\)\)/);
  assert.match(read('app/index.html'), /<h2>📉 점수 진단<\/h2>[\s\S]{0,400}<\/div><\/div>\n\s*<div class="px card"><h2>🔭 관망 성적표 \(7일\)<\/h2>[\s\S]*id="hbcard"/);
});

// ── 🧱 새 규칙 (가깝고 단단할 때만) ───────────────────────────────────
test('🧱 새 규칙: 한계 = max(목표, 비용×2) · 가깝고 2번↑ 닿은 저항 또는 가까운 큰 매도벽만 막음 · 못 재면 모름', () => {
  const c = cfg(); // 비용 0.18 → ×2 = 0.36 · 목표 1.2 → 한계 1.2
  assert.equal(R.rsJudge(pick('KRW-A', { cf: { rk: 1, rp: 0.8, rn: 3 } }), c).block, true, '가깝고 단단함');
  const J1 = R.rsJudge(pick('KRW-A', { cf: { rk: 1, rp: 0.8, rn: 1 } }), c); assert.equal(J1.weak, true, '가깝지만 한 번만 닿음'); assert.equal(J1.lim, 1.2);
  assert.equal(R.rsJudge(pick('KRW-A', { cf: { rk: 1, rp: 2.5, rn: 4 } }), c).weak, true, '단단하지만 멂');
  assert.equal(R.rsJudge(pick('KRW-A', { cf: { rk: 1, rp: null, rn: null } }), c).weak, true, '위 저항 없음');
  assert.equal(R.rsJudge(pick('KRW-A', { cf: { rk: 1, rp: 0.3, rn: 2 }, sim: { targetPct: 0.2 } }), c).lim, 0.36, '목표가 작으면 비용×2');
  assert.equal(R.rsJudge(pick('KRW-A', { cf: { rk: 1, rp: 3, rn: 1 }, tape: { askWall: { distPct: 0.4, eatPct: 10 } } }), c).block, true, '가까운 큰 매도벽');
  assert.equal(R.rsJudge(pick('KRW-A', { cf: { rk: 1, rp: 3, rn: 1 }, tape: { askCov: 2, askWall: { distPct: 0.4, eatPct: 60 } } }), c).weak, true, '먹히는 중인 벽은 안 막음');
  assert.equal(R.rsJudge(pick('KRW-A', { cf: { rk: 1, rp: 3, rn: 1 }, tape: { askCov: 2, askWall: { distPct: 1.5, eatPct: 0 } } }), c).weak, true, '먼 벽');
  const U0 = R.rsJudge(pick('KRW-A', { cf: null }), c); assert.equal(U0.known, false); assert.equal(U0.weak, false, '차트 못 잼 → 예전 규칙');
});
test('🧱 그림자: 이유가 저항 하나뿐이고 새 규칙이면 안 막혔을 관망만 s · 다른 이유가 섞이면 아님', () => {
  reset();
  const { res, snap } = meet();
  snap.picks.find(p => p.market === 'KRW-BBB').cf = { rk: 1, rp: 3, rn: 1 };
  H.hbMeet(res, snap, cfg(), T0);
  const by = Object.fromEntries(H.hbRows().map(r => [r.m, r]));
  assert.equal(by['KRW-AAA'].s, 1, '저항만 · 약함'); assert.deepEqual(by['KRW-AAA'].rj, [2.5, 1, 1.2, 1]);
  assert.equal(by['KRW-BBB'].s, undefined, '호가 얇음·매도 쏠림 섞임');
  reset();
  const m2 = meet(); m2.snap.picks.find(p => p.market === 'KRW-AAA').cf = { rk: 1, rp: 0.5, rn: 3 };
  H.hbMeet(m2.res, m2.snap, cfg(), T0);
  assert.equal(H.hbRows().find(r => r.m === 'KRW-AAA').s, undefined, '가깝고 단단한 저항 → 새 규칙도 막음');
});
const sRow = (i, n60, day = 0) => ({ m: 'KRW-S' + (i % 20), at: T0 + day * DAY + i * 20 * MIN, px: 1000, rt: 0.18, k: 'ace', c: ['resistance'], s: 1, g: [n60, n60, n60 + 0.2] });
const good = (n = 30, days = 3) => [...Array(n)].map((_, i) => sRow(i, 0.3 + (i % 3) * 0.1, i % days));
test('🧱 증명: 30건↑ · 3일↑ · 평균 + · t > 1.5 · 앞·뒤 절반 + · 산 거래 평균 이상', () => {
  assert.equal(R.rsProof(good()).pass, true);
  assert.equal(R.rsProof(good(29)).pass, false, '29건');
  assert.equal(R.rsProof(good(30, 2)).pass, false, '2일');
  const noisy = good().map((r, i) => ({ ...r, g: [0, i % 2 ? 2.2 : -2, 0] }));
  const P = R.rsProof(noisy); assert.ok(P.m > 0 && P.t < 1.5); assert.equal(P.pass, false, 't 낮음');
  const half = good().map((r, i) => ({ ...r, g: [0, i < 15 ? -0.05 : 1, 0], at: T0 + Math.floor(i / 10) * DAY + i * MIN }));
  const H2 = R.rsProof(half); assert.ok(H2.h1 < 0); assert.equal(H2.pass, false, '앞 절반 −');
  assert.equal(R.rsProof(good(), 0, 0.9).pass, false, '산 거래 평균(+0.9)보다 나쁨');
  assert.equal(R.rsProof(good(), 0, 0.2).pass, true);
  assert.equal(R.rsProof(good().map(r => ({ ...r, b: 1 }))).n, 0, '산 줄은 안 셈');
  assert.equal(R.rsProof(good(), T0 + 5 * DAY).n, 0, 'since 뒤 것만');
});
test('🧱 자동 실전 · ⚙ 끔·켬 · 되돌림 (20건↑ 평균 − · t < −1 → 3일) · 쉼 뒤 새로 셈', () => {
  reset();
  const now = T0 + 4 * DAY;
  assert.equal(R.rsStep(cfg({ resistSoft: 'off' }), good(), null, now), null, '끔: 안 바뀜');
  assert.equal(R.rsLive(cfg({ resistSoft: 'off' }), now), false);
  assert.equal(R.rsLive(cfg({ resistSoft: 'on' }), now), true, '켬: 늘 실전');
  reset();
  R.rsStep(cfg(), [], null, T0 - DAY); // since 적음
  const s = R.rsStep(cfg(), good(), null, now);
  assert.equal(s.ph, 'live'); assert.match(s.say, /실전/);
  assert.equal(R.rsLive(cfg(), now), true); assert.equal(R.rsPhase(now), 'live');
  const lv = (n, x) => [...Array(n)].map((_, i) => ({ m: 'KRW-L' + i, at: now + (i + 1) * 30 * MIN, px: 1, rt: 0.18, k: 'buy', c: [], lv: 1, b: 1, x: x + (i % 3) * 0.05 }));
  assert.equal(R.rsStep(cfg(), lv(19, -0.4), null, now + DAY), null, '19건은 아직');
  const back = R.rsStep(cfg(), lv(20, -0.4), null, now + DAY);
  assert.equal(back.ph, 'rest'); assert.equal(R.rsLive(cfg(), now + DAY + 1), false);
  assert.equal(R.rsPhase(now + DAY + 2 * DAY), 'rest');
  const fresh = R.rsStep(cfg(), good(), null, now + DAY + 3 * DAY + 1);
  assert.equal(fresh.ph, 'shadow'); assert.equal(R.rsState().since, now + DAY + 3 * DAY, '쉼 끝 시각부터 새로 셈');
  assert.equal(R.rsStep(cfg(), good(), null, now + 5 * DAY), null, '예전 그림자 줄은 안 셈');
});

// ── 🧱 실전 효과: 저항만 · 안전 장치는 그대로 ──────────────────────────
const rpick = o => ({ market: 'KRW-A', name: 'A', ticker: { price: 1000 }, book: { spreadPct: 0.05, imbalance: -0.6 }, tape: { buyPct: 60, askCov: 2 }, cf: { rk: 1, rp: 3, rn: 1 }, sim: { targetPct: 1.2 },
  sf: { ret5m: 0.1, ret15m: 0.2, ret60m: 0.5, posIn60mRangePct: 50, value5mVsAvg: 1.2, m5: { rsi14: 55, aboveEma20: true, atrPct: 0.4 } }, ...o });
test('🧱 실전: 코드 리스크 팀 호가 매도벽 저항 → 아슬 · 꼭대기 추격·호가 얇음·매도 쏠림은 그대로 걸림', () => {
  reset();
  const off = CC.riskChecks(rpick(), true).find(r => r.code === 'resistance');
  assert.equal(off.on, true, '그림자: 예전대로 걸림');
  S.save('settings', cfg({ resistSoft: 'on' })); R.rsMemoReset();
  const on = CC.riskChecks(rpick(), true).find(r => r.code === 'resistance');
  assert.equal(on.on, false); assert.equal(on.near, true); assert.match(on.text, /저항 있음\(약함\)/);
  assert.equal(CC.riskChecks(rpick({ cf: { rk: 1, rp: 0.5, rn: 3 } }), true).find(r => r.code === 'resistance').on, true, '단단한 저항은 실전에도 막음');
  const bad = rpick({ book: { spreadPct: 0.9, imbalance: -0.6 }, tape: { buyPct: 30, askCov: 2 }, sf: { ...rpick().sf, ret15m: 3, m5: { rsi14: 80, aboveEma20: true, atrPct: 0.4 } } });
  const rows = CC.riskChecks(bad, true), on2 = c => rows.find(r => r.code === c)?.on;
  assert.equal(on2('chasing_top'), true); assert.equal(on2('thin_book'), true); assert.equal(on2('sell_pressure'), true);
  const v = CC.riskTeamCode(bad, true, false, { rt: 0.2 });
  assert.equal(v.CONS.approve, false, '민호: 큰 위험이면 그대로 반대');
  S.save('settings', cfg({ resistSoft: 'off' })); R.rsMemoReset();
  assert.equal(CC.riskChecks(rpick(), true).find(r => r.code === 'resistance').on, true, '끔: 예전 규칙');
});
test('🧱 실전: 도현·승우 관망 이유에서 약한 저항만 뺌 (다른 이유 그대로) · AI 한 줄 · 그림자·끔이면 안 건드림', () => {
  reset();
  const j = { decision: 'HOLD', risk_codes: ['resistance', 'chasing_top'] };
  assert.equal(R.rsDrop(j, rpick(), cfg()), null, '그림자: 안 건드림'); assert.deepEqual(j.risk_codes, ['resistance', 'chasing_top']);
  assert.equal(R.rsNote(rpick(), cfg()), '');
  const J = R.rsDrop(j, rpick(), cfg({ resistSoft: 'on' }));
  assert.ok(J); assert.deepEqual(j.risk_codes, ['chasing_top'], '꼭대기 추격은 그대로 (은호)'); assert.equal(j.rsc, 1);
  const k = { decision: 'HOLD', risk_codes: ['resistance'] };
  assert.equal(R.rsDrop(k, rpick({ cf: { rk: 1, rp: 0.4, rn: 2 } }), cfg({ resistSoft: 'on' })), null, '단단한 저항');
  assert.equal(R.rsDrop(k, rpick({ cf: null }), cfg({ resistSoft: 'on' })), null, '못 잼');
  assert.match(R.rsNote(rpick(), cfg({ resistSoft: 'on' })), /🧱 저항 있음\(약함\): 위 저항 \+3% · 닿음 1번/);
  const A = read('app/js/agents.js');
  assert.match(A, /if \(z\.verdict === 'HOLD'\) \{ const rj = rsDrop\(z, pick, ctx\.cfg\);[^\n]+\n\s+enforceRisk\(z, 'verdict', io, 'ZEN'\);/);
  assert.match(A, /if \(!skip && !av && a\.decision === 'HOLD'\) \{ const rj = rsDrop\(a, pick, ctx\.cfg\);[^\n]+\n\s+if \(!skip && !av\) enforceRisk\(a, 'decision', io, 'ACE', bar\.min\);/);
  // 안전 장치(유동성·공지·예산·동시 보유·손절)는 이 기능이 안 건드림
  for (const f of ['app/js/rsoft.js', 'app/js/holdbook.js']) { const src = read(f); assert.ok(!/entryBlock|protectBlock|maxOpen\s*=|checkExit|budgetOut/.test(src), f); }
  assert.match(read('app/js/engine.js').trimEnd(), /installSp\(Engine\);$/);
  for (const f of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js']) assert.ok(!/holdbook|rsoft/.test(read(f)), f);
});
test('🧱 실전 영향 표시 lv: 실전 · 약한 저항 · 저항이 걸렸던 매수 판정만', () => {
  reset();
  const { res, snap } = meet();
  res.others[1].ace.rsc = 1; // CCC: 승우 관망 이유에서 저항을 뺀 매수
  H.hbMeet(res, snap, cfg({ resistSoft: 'on' }), T0);
  assert.equal(H.hbRows().find(r => r.m === 'KRW-CCC').lv, 1);
  reset(); const m2 = meet(); m2.res.others[1].ace.rsc = 1;
  H.hbMeet(m2.res, m2.snap, cfg(), T0);
  assert.equal(H.hbRows().find(r => r.m === 'KRW-CCC').lv, undefined, '그림자면 영향 없음');
});

// ── 📊 차트 저항 % · 닿은 횟수 ────────────────────────────────────────
test('📊 srOf: 위 저항까지 % (rp) · 그 줄 꼭지 수 (rn) · rk', () => {
  assert.deepEqual(CF.levelsN([10, 10.2, 13, 13.1, 20], 0.5), [{ v: 10.1, n: 2 }, { v: 13.05, n: 2 }, { v: 20, n: 1 }].map(x => ({ ...x, v: CF.levels([10, 10.2, 13, 13.1, 20], 0.5)[[10.1, 13.05, 20].indexOf(x.v)] })));
  const bar = (h, l, c) => ({ high: h, low: l, close: c ?? (h + l) / 2 });
  const cs = [];
  for (let k = 0; k < 3; k++) cs.push(bar(10, 9), bar(10.5, 9.5), bar(11, 10), bar(12, 11), bar(11, 10), bar(10.5, 9.5), bar(10, 9)); // 12 에 세 번 닿음
  cs.push(bar(10.3, 9.8, 10), bar(10.4, 9.9, 10.2), bar(10.5, 10, 10.3), bar(10.6, 10.1, 10.4));
  const s = CF.srOf(cs);
  assert.ok(s.rp > 0); assert.ok(s.rn >= 3, JSON.stringify(s));
  assert.equal(s.rp, +((12 / 10.4 - 1) * 100).toFixed(2));
});

// ── ⚙ 네 곳 · 💾 · SW · README ───────────────────────────────────────
test('⚙ resistSoft 네 곳 · LEVER_KEYS · SW · README 첫 칸', () => {
  assert.equal(S.DEFAULT_SETTINGS.resistSoft, 'auto');
  const f = U.FIELDS.resistSoft; assert.equal(f[0], 'proof'); assert.ok(f[1].length <= 24, f[1]); assert.ok(f[2].length <= 40, f[2]);
  assert.match(read('app/index.html'), /<select name="resistSoft"><option value="auto">[^<]+<\/option><option value="off">[^<]+<\/option><option value="on">/);
  const m = read('app/js/main.js');
  assert.match(m, /f\.elements\.resistSoft\.value = \['off', 'on'\]\.includes\(c\.resistSoft\)/); assert.match(m, /c\.resistSoft = \['off', 'on'\]\.includes\(f\.elements\.resistSoft\.value\)/);
  assert.ok(B.LEVER_KEYS.includes('holdBook') && B.LEVER_KEYS.includes('rsSoftSt'));
  const sw = read('app/sw.js'); assert.match(sw, /'js\/holdbook\.js'/); assert.match(sw, /'js\/rsoft\.js'/); assert.match(sw, /pt-v228\.255/);
  assert.match(read('app/js/update.js'), /APP_V = 'v228\.255'/);
  const Rd = read('app/README.md'); assert.ok(Rd.indexOf('\n## v228.89 🔭 관망 성적표 + 🧱 저항 기준 연습') > 0);
  for (const f2 of ['app/js/holdbook.js', 'app/js/rsoft.js']) assert.ok(!/claude-|budget_tokens/.test(read(f2)), f2);
});
