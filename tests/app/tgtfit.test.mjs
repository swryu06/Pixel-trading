// 🎯 v228.91 목표가를 실제 오름 폭에 맞추기: MFE (미래 안 봄) · 맞춘 목표·범위 · 같은 매도 규칙 다시 걷기 · 묶음 · 그림자 짝 · 증명·되돌림 · 엔진 고리 · 서버 요약 · 설정
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const F = await import('../../app/js/tgtfit.js');
const M = await import('../../app/js/mfetgt.js');
const S = await import('../../app/js/store.js');
const AN = await import('../../app/js/analog.js');
const B = await import('../../app/js/backup.js');
const U = await import('../../app/js/settingsui.js');
const SH = await import('../../app/js/srvhost.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const MIN = 60e3, DAY = 864e5;
const T = Date.parse('2026-12-20T03:00:30Z'); // 산 시각 (분 가운데)
const bar = (ms, o, h, l, c) => ({ ms, open: o, high: h, low: l, close: c });
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const raw = b => ({ candle_date_time_kst: kst(b.ms), opening_price: b.open, high_price: b.high, low_price: b.low, trade_price: b.close, candle_acc_trade_volume: 1, candle_acc_trade_price: 1 });
// 산 값 1000 · 산 전 봉 (고가 1050) · 산 봉 (산 전 고가 1030 · 종가 1001) · 5분에 +1.0% · 15분에 −0.7% 로 떨어짐
function path() {
  const m0 = Math.floor(T / MIN) * MIN, xs = [bar(m0 - MIN, 990, 1050, 980, 1000), bar(m0, 999, 1030, 995, 1001)];
  const px = [1002, 1004, 1006, 1008, 1010, 1008, 1006, 1004, 1003, 1002, 1001, 1000, 998, 995, 993, 992, 992, 992, 992, 992];
  px.forEach((c, i) => xs.push(bar(m0 + (i + 1) * MIN, i ? px[i - 1] : 1001, Math.max(c, i ? px[i - 1] : 1001), Math.min(c, i ? px[i - 1] : 1001), c)));
  for (let i = px.length + 1; i <= 70; i++) xs.push(bar(m0 + i * MIN, 992, 993, 991, 992));
  return xs;
}
const G = (o = {}) => ({ l: 'meet', v: 'lo', s: 'md', q: 'md', ...o });
const row = (i, mfe, o = {}) => ({ k: 'r' + i, at: T - 10 * DAY + i * 3600e3, c: T - 10 * DAY + i * 3600e3 + 30 * MIN, m: 'KRW-X' + (i % 9), g: G(), e: 1000, sp: 0.6, t0: 2.1, rt: 0.18, hold: 60, pct: -0.3, fw: 0, mfe, ...o });
const CFG = { feePct: 0.04, slippagePct: 0.05, posLock: 'off' };
const pos0 = (o = {}) => ({ id: 'w', market: 'KRW-A', entry: 1000, stop: 994, initStop: 994, target: 1021, openedAt: T, scalp: true, maxMin: 60, via: 'meet', mode: 'dry', ...o });
// 산 때 모습이 있는 그림자 줄 (진짜 매도 규칙 다시 걷기)
const wrow = (o = {}, p = {}, cfg = CFG) => { const w = F.tfWay(pos0(p), cfg, T); return { k: 'a', at: T, c: T + 20 * MIN, m: 'KRW-A', g: G(), e: 1000, sp: 0.6, t0: 2.1, rt: 0.18, hold: 60, pct: 0, fw: 1, L: 0.8, w, ...o }; };

test('MFE: 산 전 봉·산 봉의 산 전 고가는 안 봄 (미래 엿보기·과거 섞기 없음) · 보유 시간까지 · 거기까지 분', () => {
  const B0 = F.tfBars(path(), 1000, T);
  assert.equal(B0[0].high, 1001, '산 봉은 산 값~종가만 (1030 안 씀)'); assert.equal(B0[0].open, 1000);
  assert.ok(B0.every(b => b.ms + MIN > T), '산 전 봉 버림 (1050 안 씀)');
  const P = F.tfPath(B0, 1000, T, 60);
  assert.equal(P.mfe, 1); assert.equal(P.tm, 6, "산 뒤 5.5분 봉 끝");
  assert.equal(F.tfPath(B0, 1000, T, 3).mfe, 0.6, '3분까지만 보면 +0.6%');
  // 원래 봉 형태(빗썸) → normCandles → 같은 값
  const r = { k: 'a', at: T, c: T + 20 * MIN, m: 'KRW-A', g: G(), e: 1000, sp: 0.6, t0: 2.1, rt: 0.18, hold: 60, pct: 0, fw: 1, L: 0.8 };
  assert.equal(F.tfFill(r, path().map(raw)), true); assert.equal(r.mfe, 1); assert.equal(r.tm, 6); assert.equal(r.cv, undefined, '산 때 모습 없음 → MFE 만');
});

test('다시 걷기: 진짜 매도 규칙 (exitRules · plWalk) · 목표만 바꿈 · 비용 뺌 · 그림자 짝 · 실전 짝 · 다시 걷기 오차', () => {
  const B0 = F.tfGap(F.tfBars(path(), 1000, T), 1000, T, T + 61 * MIN), r = wrow();
  assert.ok(Math.abs(F.tfWalk(B0, r, 0.8) - 0.62) < 1e-9, '+0.8% 목표 찍음 − 비용');
  assert.ok(Math.abs(F.tfWalk(B0, r, 2.1)) < 1e-9, '+2.1% 못 찍고 본전선(비용)에서 팔림 = 0');
  const C = F.tfCurve(B0, r);
  assert.equal(C.cv.length, F.GRID.length); assert.equal(C.b0, 0); assert.equal(C.cv[F.GRID.indexOf(0.8)], 62);
  F.tfFill(r, path().map(raw)); assert.equal(r.d, 0.62, '맞춘 0.8% − 지금 2.1% (같은 규칙 짝)'); assert.equal(r.w, undefined, '산 때 모습은 다 쓰면 지움');
  assert.equal(r.cg, 0, '다시 걷기 0 − 실제 0'); assert.equal(r.dl, undefined, '그림자 줄엔 실전 짝 없음');
  const a = wrow({ act: 1, pct: 0.5 }); F.tfFill(a, path().map(raw)); assert.equal(a.dl, 0.5, '실전 = 실제 − 예전 목표 다시 걷기'); assert.equal(a.cg, -0.5);
  // 🐘·유진·차트 신호·스윙은 규칙이 달라 산 때 안 넣음
  for (const o of [{ big4: { maxMin: 240 } }, { via: 'desk', dk: {} }, { cs: { tf: 1 } }, { scalp: false }, { exitStyle: 'trail', ran: true }]) assert.equal(F.tfExit(pos0(o)), false, JSON.stringify(o));
  assert.equal(F.tfExit(pos0()), true);
  // 🔒 목표 잠금 (목표 거리 70% 넘으면 최고 수익 50%) 은 목표에 따라 다름 → 다시 걷기에 들어감
  const lk = wrow({}, {}, { ...CFG, posLock: 'on' }); assert.ok(lk.w.lk && lk.w.lk.b === 1);
  assert.ok(F.tfWalk(B0, lk, 1.2) > F.tfWalk(B0, r, 1.2) + 0.1, '1.2% 목표: 잠금이 +0.5% 근처를 지킴');
  // 📐 본전 앞당김 (beSoon) · BE+ (beLvl) 도 산 때 모습에서
  assert.equal(wrow({}, { beSoon: true, beLvl: 0.3 }).w.sn.beSoon, true);
});

test('1분봉: 빈 분은 앞 종가 그대로 · 마지막 봉이 일찍 끝나도 (거래 적은 코인) 마지막 번엔 받음', () => {
  const xs = path().filter((b, i) => i < 12 || i % 5 === 0); // 10분부터 듬성듬성 · 끝 50분쯤
  const G1 = F.tfGap(F.tfBars(xs, 1000, T), 1000, T, T + 61 * MIN);
  assert.equal(G1.length, 62, '산 봉(03:00)부터 04:01 까지'); assert.ok(G1.every((b, i) => !i || b.ms - G1[i - 1].ms === MIN));
  const r = wrow(), short = path().slice(0, 30).map(raw);
  assert.equal(F.tfFill(r, short), false); assert.equal(F.tfFill(r, short), false); assert.equal(r.x, 2);
  assert.equal(F.tfFill(r, short), true, '3번째엔 빈 분 = 거래 없음'); assert.equal(r.mfe, 1); assert.ok(Array.isArray(r.cv)); assert.equal(r.x, undefined);
  assert.equal(F.tfFill(wrow(), []), false, '봉 없음은 다시');
});

test('맞추기: q 분위 · 범위 [max(0.2, 비용×2+0.1, 손절×0.5+비용×1.5), min(4, 목표×1.5)] · 0.1 단위 · 묶음 모자라면 없음', () => {
  assert.equal(F.quant([1, 2, 3, 4, 5], 50), 3); assert.equal(F.quant([1, 2], 70), 1.7);
  const rows = Array.from({ length: 12 }, (_, i) => row(i, 0.5 + i * 0.1)); // 0.5 ~ 1.6
  const f = F.fitL(rows, { g: G(), t0: 2.1, sp: 0.6, rt: 0.18, q: 50 });
  assert.equal(f.L, 1.1); assert.equal(f.src, 'lvsq'); assert.equal(f.n, 12);
  assert.equal(F.fitL(rows, { g: G(), t0: 2.1, sp: 0.6, rt: 0.18, q: 70 }).L, 1.3);
  assert.equal(F.tfLo(0.18, 0.6), 0.57, '0.5×0.6 + 1.5×0.18'); assert.equal(F.tfLo(0.2, 0.6), 0.6); assert.equal(F.tfHi(2.1), 3.15); assert.equal(F.tfHi(3), 4);
  // 아래로 자름: 비용 0.4 → 0.9 · 손절 2% → 1.3 (비용 포함 보상/위험 ≥ 0.5)
  assert.equal(F.fitL(rows, { g: G(), t0: 2.1, sp: 0.6, rt: 0.4, q: 40 }).L, 0.9);
  assert.equal(F.fitL(rows, { g: G(), t0: 2.1, sp: 2, rt: 0.18, q: 40 }).L, 1.3);
  // 위로 자름: 목표 0.6 → 0.9 까지
  assert.equal(F.fitL(rows, { g: G(), t0: 0.6, sp: 0.6, rt: 0.18, q: 70 }).L, 0.9);
  assert.equal(F.fitL(rows.slice(0, 9), { g: G(), t0: 2.1, sp: 0.6, rt: 0.18 }), null, '묶음 10건 미만');
  assert.equal(F.fitL(rows, { g: G({ l: 'desk' }), t0: 2.1, sp: 0.6, rt: 0.18 }), null, '다른 길');
});

test('묶음: 같은 길 같은 코인 8건↑ → 코인 · 아니면 길·흔들림·점수·호가 → 길·흔들림·점수 → 길·흔들림 → 길', () => {
  const rows = [...Array.from({ length: 8 }, (_, i) => row(i, 3, { m: 'KRW-C' })), ...Array.from({ length: 12 }, (_, i) => row(20 + i, 0.8, { m: 'KRW-Z' + i }))];
  assert.equal(F.poolOf(rows, { m: 'KRW-C', g: G() }).src, 'coin');
  assert.equal(F.fitL(rows, { m: 'KRW-C', g: G(), t0: 2.1, sp: 0.6, rt: 0.18 }).L, 3);
  assert.equal(F.poolOf(rows.slice(1), { m: 'KRW-C', g: G() }).src, 'lvsq', '코인 7건이면 묶음');
  assert.equal(F.poolOf(rows, { m: 'KRW-C', g: G({ l: 'desk' }) }), null, '코인도 같은 길 안에서만');
  const mix = Array.from({ length: 12 }, (_, i) => row(i, 1, { g: G({ q: i % 2 ? 'hi' : 'lo', s: i % 3 ? 'md' : 'hi' }) }));
  assert.equal(F.poolOf(mix, { g: G() }).src, 'lv');
  assert.equal(F.poolOf(mix, { g: G({ q: 'na' }) }).src, 'lv', '호가 모름 → 그 칸 건너뜀');
  assert.equal(F.poolOf(Array.from({ length: 12 }, (_, i) => row(i, 1, { g: G({ v: i % 2 ? 'hi' : 'md' }) })), { g: G() }).src, 'l');
  assert.deepEqual(F.grpOf({ via: 'desk', sp: 0.8, conf: 82, spr: 0.05 }), { l: 'desk', v: 'md', s: 'hi', q: 'hi' });
  assert.deepEqual(F.grpOf({ via: 'meet', big: 1, sp: 1.2, conf: null }), { l: 'big', v: 'hi', s: 'code', q: 'na' });
});

test('q 고르기: 거래마다 그 거래를 산 때 이미 끝난 거래로만 (미래 줄은 안 씀) · 평균 가장 큰 q', () => {
  const cvOf = best => F.GRID.map(L => Math.round((L <= best ? L - 0.18 : -0.3) * 100)); // best 까지 목표는 찍음 · 넘으면 −0.3%
  const rows = Array.from({ length: 30 }, (_, i) => { const mfe = 0.8 + (i % 10) * 0.1; return row(i, mfe, { cv: cvOf(mfe), b0: -30 }); });
  const P = F.tfPick(rows);
  assert.equal(P.n, 30); assert.equal(P.base, -0.3);
  assert.ok(Object.values(P.by).every(x => x > -0.3), JSON.stringify(P.by));
  assert.equal(P.q, F.TF.qs.reduce((a, q) => (P.by[q] > P.by[a] + 1e-9 ? q : a), F.TF.q0));
  assert.ok(!P.per.has('r0') && !P.per.has('r9'), '앞 10건은 그 전에 끝난 거래가 10건 미만 → 지금 목표');
  // 미래 줄을 바꿔도 앞 거래의 맞춘 목표는 그대로
  const fut = rows.map((r, i) => (i >= 20 ? { ...r, mfe: 3.5, cv: cvOf(3.5) } : r));
  const P2 = F.tfPick(fut, [50]), P1 = F.tfPick(rows, [50]);
  for (let i = 0; i < 20; i++) assert.equal(P2.per.get('r' + i), P1.per.get('r' + i), 'r' + i);
  assert.equal(F.tfPick(rows.slice(0, 15)).q, 50, '20건 전엔 기본 50%');
  // 🔧 판 시각이 아니라 MFE 창 끝(+2분) 전에 끝난 줄만: 창이 r 을 산 뒤까지 가는 줄은 안 씀
  const dense = Array.from({ length: 30 }, (_, i) => row(i, 0.8 + (i % 10) * 0.1, { at: T + i * 10 * MIN, c: T + i * 10 * MIN + 5 * MIN, cv: cvOf(1), b0: -30 }));
  const Pd = F.tfPick(dense, [50]);
  assert.ok(!Pd.per.has('r15'), '10분 간격 · 60분 창: r15 앞에 창이 끝난 줄은 9개');
  assert.ok(Pd.per.has('r17'));
  // 예전 거래(MFE 만)도 묶음엔 들어감 · 채점은 다시 걸은 줄만
  const P3 = F.tfPick([...Array.from({ length: 12 }, (_, i) => row(100 + i, 1, { at: T - 20 * DAY + i * 3600e3 })), ...rows.slice(0, 3)], [50]);
  assert.equal(P3.n, 3); assert.ok(P3.per.has('r0'));
});

// ── 증명 · 되돌림 ────────────────────────────────────────────────────
const sh = (n, f, o = {}) => Array.from({ length: n }, (_, i) => ({ k: 's' + i, at: T + Math.floor(i / 10) * DAY + (i % 10) * 3600e3, fw: 1, L: 1, d: f(i), dl: f(i), cg: 0.05 * ((i % 3) - 1), ...o }));
test('증명: 30건 · 3일 · 평균 > 0 · t > 1.5 · 앞뒤 절반 + · 켠 뒤(cut) 것만 · 실전 줄(act)은 안 셈', () => {
  const good = i => 0.3 + (i % 3) * 0.1;
  assert.equal(F.tfProof(sh(30, good), T).pass, true);
  assert.equal(F.tfProof(sh(29, good), T).pass, false, '29건');
  assert.equal(F.tfProof(sh(30, good).map(r => ({ ...r, at: T + (r.at - T) / 10 })), T).pass, false, '날짜 하루뿐');
  assert.equal(F.tfProof(sh(30, i => (i % 2 ? 1 : -0.9)), T).pass, false, 't 낮음');
  assert.equal(F.tfProof(sh(30, i => (i < 15 ? -0.1 : 1)), T).pass, false, '앞 절반 −');
  assert.equal(F.tfProof(sh(30, good), T + 1).n, 29, '켠 시각 전 줄은 안 셈');
  assert.equal(F.tfProof(sh(30, good, { act: 1 }), T).n, 0);
  assert.equal(F.tfProof(sh(30, good, { fw: 0 }), T).n, 0, '예전(과거) 거래는 증명에 안 씀');
  assert.equal(F.tfProof(sh(30, good, { d: undefined }), T).n, 0, '1분봉 아직');
  assert.equal(F.tfProof(sh(30, good, { mf: 1 }), T).n, 0, '📏 가 바꾼 보유는 안 셈');
  const P0 = F.tfProof(sh(30, good, { cg: 0.3 }), T); assert.equal(P0.pass, false, '다시 걷기 오차 +0.3%p'); assert.equal(P0.cg, 0.3);
  assert.equal(F.tfProof(sh(30, good, { cg: -0.2 }), T).pass, false, '오차 −0.2%p');
  assert.equal(F.tfProof(sh(30, good, { cg: undefined }), T).pass, false, '오차 모름');
});
test('한 걸음: 연습 → 실전 → (나쁨 20건·t<−1) 3일 쉼 → 연습 새로 셈 · off 는 실전 안 감 · on 은 바로 실전', () => {
  const cfg = { tgtFit: 'auto' }, v = { rows: sh(30, i => 0.3 + (i % 3) * 0.1), st: { since: T, md: 'auto' } };
  const now = T + 4 * DAY;
  assert.equal(F.tfLive(cfg, v, now), false);
  assert.equal(F.tfStep({ tgtFit: 'off' }, v, now), null); assert.equal(F.tfLive({ tgtFit: 'off' }, v, now), false);
  assert.equal(F.tfLive({ tgtFit: 'on' }, { st: {} }, now), true);
  const s1 = F.tfStep(cfg, v, now); assert.equal(s1.ph, 'live'); assert.match(s1.say, /증명/); assert.equal(F.tfLive(cfg, v, now), true);
  v.rows.push(...sh(19, () => -0.4, { act: 1, at: now + 1000 }).map((r, i) => ({ ...r, k: 'a' + i, at: now + i * 3600e3 })));
  assert.equal(F.tfStep(cfg, v, now + DAY), null, '19건');
  v.rows.push({ k: 'a19', at: now + 20 * 3600e3, fw: 1, act: 1, L: 1, d: 0.5, dl: -0.2 });
  const s2 = F.tfStep(cfg, v, now + DAY); assert.equal(s2.ph, 'rest'); assert.equal(F.tfLive(cfg, v, now + DAY), false);
  assert.equal(v.st.until, now + DAY + 3 * DAY);
  assert.equal(F.tfStep(cfg, v, now + 2 * DAY), null, '쉬는 중');
  const s3 = F.tfStep(cfg, v, now + 5 * DAY); assert.equal(s3.ph, 'shadow'); assert.equal(v.st.since, now + 4 * DAY, '쉼 끝 뒤 것만 새로 셈');
  assert.equal(F.tfProof(v.rows, v.st.since).n, 0);
  assert.equal(F.tfRevert(sh(20, () => -0.4, { act: 1 }).map((r, i) => ({ ...r, dl: i % 2 ? -0.1 : -0.7 })), T).bad, true);
  assert.equal(F.tfRevert(sh(20, () => 0.4, { act: 1 }).map((r, i) => ({ ...r, dl: i % 2 ? -0.1 : -0.7 })), T).bad, true, '다시 걷기(d)가 + 여도 실제(dl)가 − 면 되돌림');
  assert.equal(F.tfRevert(sh(20, () => -0.4, { act: 1, dl: undefined }), T).n, 0);
  // 'auto' 로 바꾼 때부터 새로 셈 (꺼 둔 동안 줄로 바로 실전 안 감 · 실전 → 끔 → auto 도 다시 증명)
  const w = { rows: sh(30, i => 0.3 + (i % 3) * 0.1), st: { since: T } };
  assert.equal(F.tfMd({ tgtFit: 'off' }, w, T + DAY), true); assert.equal(w.st.since, T, '처음엔 적기만');
  assert.equal(F.tfMd({ tgtFit: 'auto' }, w, T + 4 * DAY), true); assert.equal(w.st.since, T + 4 * DAY); assert.equal(F.tfStep(cfg, w, T + 5 * DAY), null);
  assert.equal(F.tfMd({ tgtFit: 'auto' }, w, T + 5 * DAY), false);
  const lv = { rows: [], st: { ph: 'live', since: T, md: 'auto', liveAt: T } };
  assert.equal(F.tfLive(cfg, lv, T), true); F.tfMd({ tgtFit: 'off' }, lv, T); F.tfMd(cfg, lv, T + 1); assert.equal(F.tfLive(cfg, lv, T + 1), false);
  assert.equal(F.tfLive(cfg, { st: { ph: 'live' } }, T), false, "설정 'auto' 를 아직 못 봄 → 실전 안 감");
});

// ── 엔진 고리 ─────────────────────────────────────────────────────────
async function engine(tf = 'auto') {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(t) : () => {}) }));
  e.cfg.claudeKey = ''; e.cfg.mode = 'dry'; e.cfg.tgtFit = tf; e.cfg.feePct = 0.04; e.cfg.slippagePct = 0.05; e.st.positions = []; e.st.cash = 1e6;
  return { e, said };
}
const posX = (o = {}) => ({ id: 'q1', market: 'KRW-XRP', name: '엑스알피', qty: 100, entry: 1000, cost: 100000, stop: 994, initStop: 994, target: 1021, openedAt: Date.now() - 10e3, mode: 'dry', via: 'meet', scalp: true, maxMin: 60, conf: 75, meas: { sp: 0.2 }, ...o });
const seed = (st = {}) => S.save(F.TF.key, { v: 1, rows: Array.from({ length: 12 }, (_, i) => row(i, 0.8 + i * 0.05, { cv: F.GRID.map(() => 0), b0: 0 })), st: { since: Date.now() - DAY, md: 'auto', ...st }, bf: 1, pk: { q: 50 } });

test('엔진: 실전이면 새 매수만 맞춘 목표 (산 뒤 3분 안 · 처음 한 번) · 이미 가진 보유·목표에서 안 파는 보유는 그대로 · 🪜 lad.tp 도', async () => {
  mem.clear(); seed({ ph: 'live', liveAt: Date.now() - 1000 });
  const { e } = await engine('auto');
  assert.equal(typeof e.tgfSync, 'function');
  const p = posX(); e.fastCheck?.(p, 1000); e.tgfSync(p);
  assert.equal(p.tf.act, 1); assert.equal(p.tf.t0, 2.1); assert.equal(p.tf.L, 1.1); assert.ok(Math.abs(p.target - 1011) < 1e-6, String(p.target));
  e.tgfSync(p); assert.ok(Math.abs(p.target - 1011) < 1e-6, '두 번 안 씀');
  const old = posX({ id: 'q2', openedAt: Date.now() - 10 * MIN }); e.tgfSync(old);
  assert.equal(old.target, 1021, '이미 가진 보유는 그대로'); assert.ok(!old.tf.act); assert.equal(old.tf.L, 1.1, '그림자로는 적음');
  for (const o of [{ tp3: { t1: 1 } }, { exitStyle: 'ride' }, { via: 'sqzh' }, { ssp: { live: 1 } }, { dca: {} }, { met: { target: 1 } }, { big4: { maxMin: 240 } }, { via: 'desk', dk: {} }, { cs: { tf: 1 } }, { scalp: false }]) {
    const q = posX({ id: 'x' + JSON.stringify(o), ...o }); e.tgfSync(q); assert.equal(q.target, 1021, JSON.stringify(o)); assert.equal(q.tf.L, undefined);
  }
  const lad = posX({ id: 'q3', lad: { st: 'wait', tp: 2.1 } }); e.tgfSync(lad); assert.equal(lad.lad.tp, 1.1);
  assert.ok(p.tf.w?.sn && p.tf.w.sn.target === 1021, '산 때 모습 (바꾸기 전 목표)'); assert.equal(p.tf.hold, 60);
  // 연습(그림자)이면 목표 그대로
  mem.clear(); seed(); const { e: e2 } = await engine('auto'); const s = posX(); e2.tgfSync(s);
  assert.equal(s.target, 1021); assert.ok(!s.tf.act); assert.equal(s.tf.L, 1.1);
  const { e: e3 } = await engine('on'); const o3 = posX(); e3.tgfSync(o3); assert.equal(o3.tf.act, 1, "'on' 바로 실전");
});

test('겹침 없음: 📏 먼저 · 📏 가 바꾼 보유는 🎯 가 안 바꾸고 증명에 안 셈 (기준 = 📏 뒤 목표) · 🎯 가 바꾼 보유는 📏 가 안 배움', async () => {
  mem.clear(); seed({ ph: 'live', liveAt: Date.now() - 1000 });
  M.mtSave({ v: 1, rows: Array.from({ length: 20 }, (_, i) => ({ at: i, m: 'KRW-XRP', ln: 'meet', c: 0.2, mfe: 1.55, pct: -0.5 })), sh: [], pend: [], st: { lns: { meet: { live: 1, liveAt: Date.now() - 1000, offUntil: 0 } } }, bf: 1 });
  const { e } = await engine('auto'); e.cfg.mfeTgt = 'auto';
  const p = posX(); e.st.positions = [p];
  e.fastCheck(p, 1000); // 설치 순서: 📏 mfeSync 먼저 → 🎯 tgfSync
  assert.equal(p.mft.act, 1); assert.ok(!p.tf.act); assert.equal(p.tf.mf, 1);
  assert.ok(Math.abs(p.tf.t0 - (p.target / 1000 - 1) * 100) < 0.01 && p.tf.t0 !== 2.1, '기준 = 📏 가 정한 목표');
  // 틱 길로 처음 봐도 📏 먼저
  const q = posX({ id: 'q8' }); e.st.positions = [q]; await e.tgfTick(Date.now());
  assert.equal(q.mft?.act, 1); assert.equal(q.tf.mf, 1); assert.ok(!q.tf.act);
  // 📏 가 그림자면 🎯 가 바꿈
  M.mtSave({ ...M.mtLoad?.() ?? {}, v: 1, rows: [], sh: [], pend: [], st: { lns: {} }, bf: 1 }); e._mfeV = null;
  const r = posX({ id: 'q7' }); e.fastCheck(r, 1000); assert.equal(r.tf.act, 1); assert.ok(!r.mft?.act); assert.ok(Math.abs(r.target - 1011) < 1e-6);
  const src = read('app/js/mfetgt.js');
  assert.match(src, /this\.mfeSync\(pos, px\); \} catch \{[^}]*\} try \{ this\.tgfSync\(pos\)/);
  assert.match(src, /tgtExit\(pos\) && !pos\.tf\?\.act\)/);
  // 🔧 📐 1분봉 차트 틱(setupstf.tfTick)을 덮어쓰지 않음
  const { Engine } = await import('../../app/js/engine.js'); const STF = await import('../../app/js/setupstf.js');
  assert.equal(Engine.prototype.tfTick, STF.methods.tfTick);
  for (const k of Object.keys(F.methods)) assert.ok(k.startsWith('tgf'), k);
});

test('거래 끝: 그림자 줄 (처음 목표 t0 · 맞춘 L · act) · 일지에 tf · 평균이 바뀐 보유는 뺌 · 예전 거래로 채울 때 처음 목표로', async () => {
  mem.clear(); seed();
  const { e } = await engine('auto');
  const p = posX(); e.st.positions = [p]; e.tgfSync(p);
  const t = { pid: 'q1', market: 'KRW-XRP', mode: 'dry', pct: -0.3, pnl: -300, exit: 997, targetPct0: 2.1, at: new Date().toISOString() };
  e.addCum(t);
  assert.equal(t.tf, undefined, '그림자면 일지에 안 씀 (다른 학습이 t0 로 헷갈리지 않게)');
  const r = F.tfLoad().rows.find(x => x.k === 'q1');
  assert.equal(r.fw, 1); assert.equal(r.t0, 2.1); assert.equal(r.L, 1.1); assert.ok(!r.act); assert.equal(r.cv, undefined, '1분봉은 보유 시간 지난 뒤'); assert.ok(r.w?.sn);
  assert.equal(F.tfDue(F.tfLoad(), Date.now()), null); assert.ok(F.tfDue(F.tfLoad(), Date.now() + 65 * MIN));
  const q = posX({ id: 'q5' }); e.tgfSync(q); q.entry = 1005;
  e.addCum({ ...t, pid: 'q5' }); assert.ok(!F.tfLoad().rows.some(x => x.k === 'q5'), '더 사서 평균 바뀜');
  // 🔧 산 뒤 목표에서 회의가 더 들고 가기(ran)·🏃 ride·목표 찍음 → 빼지 않음 (목표를 찍은 거래만 빠지는 치우침)
  const g = posX({ id: 'q6' }); e.tgfSync(g); Object.assign(g, { ran: true, ride: 1, met: { target: 1 }, checked: true });
  e.addCum({ ...t, pid: 'q6', pct: 1.5 }); assert.ok(F.tfLoad().rows.some(x => x.k === 'q6' && x.pct === 1.5));
  // 실전이면 일지에 tf · 📏 가 안 배움
  mem.clear(); seed({ ph: 'live', liveAt: Date.now() - 1000 });
  const { e: e9 } = await engine('auto'); const a = posX({ id: 'q4' }); e9.tgfSync(a); const ta = { ...t, pid: 'q4' }; e9.addCum(ta);
  assert.deepEqual(ta.tf, { L: 1.1, t0: 2.1, act: 1 }); assert.equal(F.tfLoad().rows.find(x => x.k === 'q4').act, 1);
  const old = F.rowOfT({ pid: 7, market: 'KRW-A', opened: new Date(T).toISOString(), at: new Date(T + 9 * MIN).toISOString(), entry: 1000, pct: 0.5, stopPct0: 0.6, targetPct0: 1.1, tf: { L: 1.1, t0: 2.1, act: 1 }, via: 'meet', conf: 75 });
  assert.equal(old.t0, 2.1, '맞춘 목표로 산 거래도 처음(예전) 목표로 배움');
  assert.equal(M.rowOfTrade({ market: 'KRW-A', pct: 0.5, maxPct: 1, targetPct0: 1.1, tf: { L: 1.1, t0: 2.1, act: 1 } }), null, '📏 는 맞춘 목표로 판 거래를 안 배움');
  assert.equal(M.rowOfTrade({ market: 'KRW-A', pct: 0.5, maxPct: 1, targetPct0: 1.1 }).tg, 1.1);
  const RP = await import('../../app/js/replay.js');
  assert.equal(RP.rpTrade({ market: 'KRW-A', opened: new Date(T).toISOString(), at: new Date(T + 9 * MIN).toISOString(), entry: 1000, exit: 1011, pct: 0.9, targetPct0: 1.1, tf: { L: 1.1, t0: 2.1, act: 1 } }).tg, 1.1, '⏩ 다시 보기는 실제로 걸었던 목표');
  assert.ok(F.rowOfT({ pid: 9, market: 'KRW-A', opened: new Date(T).toISOString(), at: new Date(T + 9 * MIN).toISOString(), entry: 1000, pct: 1.1, stopPct0: 0.6, targetPct0: 1.1, ran: true, ride: 1 }), '산 뒤 ran·ride 는 안 거름');
  for (const o of [{ exitStyle: 'trail', ran: true }, { via: 'desk' }, { via: 'chartSig' }, { big: 1 }]) assert.equal(F.rowOfT({ pid: 10, market: 'KRW-A', opened: new Date(T).toISOString(), at: new Date(T + 9 * MIN).toISOString(), entry: 1000, pct: 1.1, stopPct0: 0.6, targetPct0: 1.1, ...o }), null, JSON.stringify(o));
  assert.equal(F.rowOfT({ pid: 8, market: 'KRW-A', opened: new Date(T).toISOString(), at: new Date(T + 9 * MIN).toISOString(), entry: 1000, pct: 0.5, stopPct0: 0.6, targetPct0: 1.1, exitStyle: 'ride' }), null);
});

test('틱: 1분봉은 30초에 1번 · 한 번에 1개 · 200개 안 · 산 시각 전엔 안 씀 · 10분마다 q 고르기·증명', async () => {
  mem.clear();
  const now = T + 3 * 3600e3;
  S.save(F.TF.key, { v: 1, rows: [wrow()], st: { since: T - 1 }, bf: 1 });
  const { e } = await engine('auto'); const calls = [];
  e.api = { candles: async (m, u, n, to) => { calls.push([m, u, n, to]); return path().map(raw); } };
  await e.tgfTick(now); await e.tgfTick(now + 1000);
  assert.equal(calls.length, 1); assert.ok(calls[0][2] <= 200 && calls[0][1] === 1);
  const v = F.tfLoad(); assert.equal(v.rows[0].d, 0.62); assert.equal(v.pk.q, 50);
});

test('서버 요약 → 폰: stSlice tf · 1.2KB 안 · tfIn 검사 · 폰 줄 = 서버 줄 · 카드', () => {
  mem.clear(); F.tfMemoReset();
  const rows = Array.from({ length: 40 }, (_, i) => row(i, 0.8 + (i % 7) * 0.1, { cv: F.GRID.map(L => Math.round((L <= 1 ? L - 0.18 : -0.3) * 100)), b0: -30, g: G({ l: ['meet', 'desk', 'wait'][i % 3], v: ['lo', 'md'][i % 2] }) }));
  S.save(F.TF.key, { v: 1, rows, st: { since: T }, bf: 1, pk: { q: 60, by: { 60: 0.5 }, base: -0.3, per: { r30: 1 } } });
  const sl = SH.stSlice({ st: { positions: [], day: {} }, cfg: { ...S.DEFAULT_SETTINGS }, equity: () => 0 }, { trades: [], now: T + DAY });
  assert.ok(sl.tf && sl.tf.pn === 40, JSON.stringify(sl.tf)); assert.ok(JSON.stringify(sl.tf).length <= 1200, String(JSON.stringify(sl.tf).length));
  const v = F.tfIn(JSON.parse(JSON.stringify(sl.tf)));
  assert.equal(F.tfLine(sl.tf), F.tfLine(v)); assert.match(F.tfLine(v), /🎯 목표가 맞추기: 연습 0\/30 · 0\/3일/); assert.match(F.tfLine(v), /맞춘 목표\(60%\)였다면 \+0\.5% vs 지금 목표 -0\.3%/);
  assert.ok(v.g.length >= 4 && v.g.length <= 6); assert.match(F.tfCard(v), /실제 최고 오름/);
  assert.equal(F.tfIn({ n: 1, g: [['<x>|lo', 1]] }).g.length, 0, '이상한 이름은 버림');
  assert.match(read('app/js/viewer.js'), /st\.tf = tfIn\(M\.tf\)/);
  assert.match(read('app/js/main.js'), /tfBoard\(\) \/\* 🎯 v228\.91 \*\//); assert.match(read('app/js/main.js'), /\$\('#tfcard'\)/);
  assert.match(read('app/index.html'), /<div id="tfcard"><\/div>/);
  assert.match(F.tfStatus({ md: 'auto', ph: 'rest', u: T }), /쉬는 중/); assert.match(F.tfStatus({ md: 'auto', ph: 'live', ln: 3, lm: 0.2 }), /실전 3건/);
});

test('설정 네 곳 · 증명 묶음 · LEVER_KEYS · 손대면 안 되는 파일', () => {
  assert.equal(S.DEFAULT_SETTINGS.tgtFit, 'auto');
  const f = U.FIELDS.tgtFit; assert.equal(f[0], 'proof'); assert.ok(f[1].length <= 24, f[1]); assert.ok(f[2].length <= 40, f[2]);
  const html = read('app/index.html'); assert.match(html, /<select name="tgtFit"><option value="auto">[^<]+<\/option><option value="off">[^<]+<\/option><option value="on">/);
  const mj = read('app/js/main.js'); assert.match(mj, /f\.elements\.tgtFit\.value = \['auto', 'off', 'on'\]/); assert.match(mj, /c\.tgtFit = \['auto', 'off', 'on'\]/);
  assert.ok(B.LEVER_KEYS.includes('tgtFitLog'));
  assert.equal(F.tfMode({}), 'auto'); assert.equal(F.tfMode({ tgtFit: 'x' }), 'auto'); assert.equal(F.tfMode({ tgtFit: 'off' }), 'off');
  assert.match(read('app/js/engine.js'), /installSp\(Engine\);\n?$/);
  assert.ok(read('app/sw.js').includes("'js/tgtfit.js'"));
  assert.ok(!/claude-|api\.anthropic|fetch\(/.test(read('app/js/tgtfit.js')), 'AI·새 주소 없음');
});
