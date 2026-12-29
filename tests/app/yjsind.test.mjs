// 📈 v228.186 유진 주식 두뇌 3단계 · 지표 (yjsind.js) — 셈만:
//  손으로 센 값·알려진 값과 비교 (EMA 씨앗 · 와일더 RSI/ATR · MACD · 장 VWAP · RVOL 같은 분 맞춤) · 앞날 안 봄 · 덜 끝난 봉 무시 · 오래됨/빈 분 → null · 장 경계 (🇰🇷/🇺🇸 서머타임 · 늦게 여는 날 · 반일장)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const I = await import('../../app/js/yjsind.js');
const Y = await import('../../app/js/yjsdata.js');
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const MIN = 60e3, D = '2026-12-29';
const kst = (hm, d = D) => { const [y, mo, dd] = d.split('-').map(Number), [h, mi, s = 0] = hm.split(':').map(Number); return Date.UTC(y, mo - 1, dd, h - 9, mi, s); };
const SESS = { s: kst('09:00'), e: kst('15:30') };
// 종가 목록 → 1분봉 (첫 봉 = 장 시작 뒤 1분 · 시가 = 앞 종가 · 고저 = 시가·종가 범위)
const fromCloses = (cs, { sess = SESS, v = 10, i0 = 1 } = {}) => cs.map((c, i) => { const o = i ? cs[i - 1] : c; return [sess.s + (i0 + i) * MIN, o, Math.max(o, c), Math.min(o, c), c, typeof v === 'function' ? v(i) : v]; });
const hlc = (rows, sess = SESS) => rows.map(([h, l, c, v = 10], i) => [sess.s + (i + 1) * MIN, c, h, l, c, v]);
const prep = (bars, ct, sess = SESS) => I.yjiPrep(bars, sess, ct ?? bars[bars.length - 1][0]);
const near = (a, b, eps = 1e-9, msg = '') => assert.ok(typeof a === 'number' && Math.abs(a - b) <= eps, `${msg} ${a} ≠ ${b}`);
// 흔들리는 봉 (씨앗 고정 · 시험마다 같은 값)
function walk(n, { sess = SESS, seed = 7, p0 = 100 } = {}) {
  let x = seed, p = p0; const rnd = () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; }, out = [];
  for (let i = 1; i <= n; i++) { const o = p, c = Math.max(1, +(p + (rnd() - 0.48) * 0.8).toFixed(2)), h = +(Math.max(o, c) + rnd() * 0.3).toFixed(2), l = +(Math.min(o, c) - rnd() * 0.3).toFixed(2); out.push([sess.s + i * MIN, o, h, l, c, Math.round(50 + rnd() * 100)]); p = c; }
  return out;
}

test('📈 EMA: 처음 n 개 평균(SMA)으로 씨앗 · 그 전은 null (warmup) · 9/20/50 · 1분·5분·15분', () => {
  assert.deepEqual(I.emaArr([2, 4, 6, 8, 12], 3), [null, null, 4, 6, 9], '씨앗 (2+4+6)/3=4 → k=0.5: 8→6 · 12→9');
  assert.deepEqual(I.emaArr([1, 2], 3), [null, null]);
  const cs = Array.from({ length: 60 }, (_, i) => 100 + i), bars = fromCloses(cs);
  const e8 = I.yjiEma(prep(bars.slice(0, 8)), 9); assert.deepEqual(e8, { v: null, st: 'warmup' });
  const e9 = I.yjiEma(prep(bars.slice(0, 9)), 9); assert.equal(e9.st, 'ok'); near(e9.v, 104, 1e-12, '첫 9개 평균');
  // 한 칸씩 오르는 값: 씨앗 = 가운데 값 → EMA_n = 종가 − (n−1)/2 (손 셈)
  const P = prep(bars);
  near(I.yjiEma(P, 9).v, 159 - 4, 1e-9); near(I.yjiEma(P, 20).v, 159 - 9.5, 1e-9); near(I.yjiEma(P, 50).v, 159 - 24.5, 1e-9);
  assert.deepEqual(I.yjiEma(prep(bars.slice(0, 49)), 50), { v: null, st: 'warmup' });
  // 5분·15분 (끝난 칸의 종가로) : 60분 = 5분 12칸 · 15분 4칸
  const P5 = I.yjiTf(P, 5, SESS), P15 = I.yjiTf(P, 15, SESS);
  assert.equal(P5.tail.length, 12); assert.equal(P15.tail.length, 4);
  assert.deepEqual(P5.tail.slice(0, 2).map(b => b.c), [104, 109]);
  near(I.yjiEma(P5, 9).v, I.emaArr(P5.tail.map(b => b.c), 9)[11], 1e-12); near(I.yjiEma(P5, 9).v, 159 - 20, 1e-9, '5칸씩 오름 · (9−1)/2×5=20 뒤');
  assert.equal(I.yjiEma(P5, 20).st, 'warmup'); assert.equal(I.yjiEma(P15, 9).st, 'warmup'); assert.equal(I.yjiEma(P15, 9).v, null);
  const all = I.yjiAll({ bars, sess: SESS, ct: bars[59][0] });
  assert.deepEqual(Object.keys(all.ema1), ['9', '20', '50']); assert.equal(all.ema1[50].st, 'ok'); assert.equal(all.ema5[9].st, 'ok'); assert.equal(all.ema5[50].st, 'warmup'); assert.equal(all.ema15[50].st, 'warmup');
});

test('📈 RSI (와일더 14): 책에 나오는 값 · 다 오르면 100 · 안 움직이면 50 · 봉 15개 전엔 null', () => {
  const cs = [44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.10, 45.42, 45.84, 46.08, 45.89, 46.03, 45.61, 46.28, 46.28, 46.00, 46.03, 46.41, 46.22, 45.64, 46.21];
  const bars = fromCloses(cs), want = [70.53, 66.32, 66.55, 69.41, 66.36, 57.97, 62.93];
  assert.deepEqual(I.yjiRsi(prep(bars.slice(0, 14))), { v: null, st: 'warmup' });
  // 손 셈: 오름 합 3.34 · 내림 합 1.40 (14번) → RS 2.3857 → 70.464 · 다음 −0.28 → 오름 0.221531 · 내림 0.112857 → 66.250 · 다음 +0.03 → 66.481
  [70.4641, 66.2496, 66.4809].forEach((w, k) => near(I.yjiRsi(prep(bars.slice(0, 15 + k))).v, w, 0.001, `RSI 손 셈 #${k}`));
  want.forEach((w, k) => near(I.yjiRsi(prep(bars.slice(0, 15 + k))).v, w, 0.15, `RSI 책 값 #${k} (책은 반올림 전 종가로 셈 → 조금 다름)`));
  // 손 셈 (n=2): 변화 +1, −1 → 평균 오름 0.5 · 내림 0.5 → 50 · 다음 +2 → 오름 (0.5+2)/2=1.25 · 내림 0.25 → 100−100/(1+5)=83.33
  near(I.yjiRsi(prep(fromCloses([10, 11, 10, 12])), 2).v, 100 - 100 / 6, 1e-9);
  assert.equal(I.yjiRsi(prep(fromCloses(Array.from({ length: 20 }, (_, i) => 10 + i)))).v, 100);
  assert.equal(I.yjiRsi(prep(fromCloses(Array(20).fill(10)))).v, 50);
  near(I.yjiRsi(prep(fromCloses(Array.from({ length: 20 }, (_, i) => 100 - i)))).v, 0, 1e-12);
});

test('📈 ATR (와일더): TR = max(고−저, |고−앞 종가|, |저−앞 종가|) · 장 첫 봉은 고−저 · 앞 장 종가는 안 씀', () => {
  const rows = [[10, 8, 9], [11, 9, 10], [12, 9, 11], [11, 10, 10.5]], bars = hlc(rows);
  near(I.yjiAtr(prep(bars.slice(0, 3)), 3).v, 7 / 3, 1e-12, 'TR 2·2·3');
  near(I.yjiAtr(prep(bars), 3).v, (7 / 3 * 2 + 1) / 3, 1e-12, '와일더: (앞×2 + 1)/3 = 17/9');
  assert.deepEqual(I.yjiAtr(prep(bars.slice(0, 2)), 3), { v: null, st: 'warmup' });
  // 갭: 앞 종가 9 → 고 15 저 14 → TR = |15−9| = 6
  near(I.yjiAtr(prep(hlc([[10, 8, 9], [15, 14, 14.5]])), 2).v, (2 + 6) / 2, 1e-12);
  // 앞 장 봉이 같이 들어와도 (종가 50) 오늘 첫 봉은 고−저만
  const ySess = { s: kst('09:00', '2026-12-28'), e: kst('15:30', '2026-12-28') };
  const yday = [[ySess.e, 50, 50, 50, 50, 10]];
  near(I.yjiAtr(prep([...yday, ...bars.slice(0, 3)], bars[2][0]), 3).v, 7 / 3, 1e-12);
  assert.equal(I.yjiAtr(prep(walk(13))).st, 'warmup'); assert.equal(I.yjiAtr(prep(walk(14))).st, 'ok');
});

test('📈 MACD (12, 26, 9): 한 칸씩 오르는 값 → 선 7 · 신호 7 · 막대 0 (손 셈) · 34개 전엔 null · emaArr 로 다시 셈', () => {
  const cs = Array.from({ length: 40 }, (_, i) => 50 + i), bars = fromCloses(cs);
  assert.deepEqual(I.yjiMacd(prep(bars.slice(0, 33))), { v: null, st: 'warmup' });
  const m = I.yjiMacd(prep(bars)); assert.equal(m.st, 'ok');
  near(m.v.macd, 7, 1e-9, 'EMA12 = 종가−5.5 · EMA26 = 종가−12.5'); near(m.v.sig, 7, 1e-9); near(m.v.hist, 0, 1e-9);
  const w = walk(80), c = w.map(b => b[4]), e12 = I.emaArr(c, 12), e26 = I.emaArr(c, 26), line = c.map((_, i) => (i >= 25 ? e12[i] - e26[i] : null)).filter(x => x != null), sig = I.emaArr(line, 9);
  const m2 = I.yjiMacd(prep(w));
  near(m2.v.macd, line[line.length - 1], 1e-12); near(m2.v.sig, sig[sig.length - 1], 1e-12); near(m2.v.hist, line[line.length - 1] - sig[sig.length - 1], 1e-12);
  assert.ok(Math.abs(m2.v.hist) > 0);
});

test('📈 장 VWAP: Σ(대표값×거래량)/Σ거래량 · 장마다 새로 (앞 장 봉 안 섞임) · 거래량 0 → null · 거리 %', () => {
  // 대표값 (고+저+종)/3: 봉1 (12,9,9)→10 ×100 · 봉2 (21,18,21)→20 ×300 → (1000+6000)/400 = 17.5
  const bars = [[SESS.s + MIN, 9, 12, 9, 9, 100], [SESS.s + 2 * MIN, 18, 21, 18, 21, 300]];
  const v = I.yjiVwap(prep(bars));
  assert.equal(v.st, 'ok'); near(v.v, 17.5, 1e-12); near(v.dist, (21 - 17.5) / 17.5 * 100, 1e-12); near(v.val, 7000, 1e-9); assert.equal(v.vol, 400);
  // 앞 장 (거래량 큰 봉) 이 같이 들어와도 오늘 VWAP 그대로 · 앞 장만 따로 세면 앞 장 값
  const yS = { s: kst('09:00', '2026-12-28'), e: kst('15:30', '2026-12-28') }, yb = [[yS.s + MIN, 500, 500, 500, 500, 1e6], [yS.e, 600, 600, 600, 600, 1e6]];
  near(I.yjiVwap(prep([...yb, ...bars], bars[1][0])).v, 17.5, 1e-12);
  near(I.yjiVwap(I.yjiPrep([...yb, ...bars].slice(0, 1), yS, yS.s + MIN)).v, 500, 1e-12);
  // 🇺🇸 이틀 (서머타임 날): 날마다 09:30 ET 부터 새로
  const u1 = Y.yjsDefaultSession('US', '2026-07-01'), u2 = Y.yjsDefaultSession('US', '2026-07-02');
  const ub = [[u1.s + MIN, 10, 10, 10, 10, 5], [u1.e, 30, 30, 30, 30, 5], [u2.s + MIN, 40, 40, 40, 40, 5]];
  near(I.yjiVwap(I.yjiPrep(ub.slice(0, 1), u1, u1.s + MIN)).v, 10, 1e-12); near(I.yjiVwap(I.yjiPrep(ub, u2, u2.s + MIN)).v, 40, 1e-12);
  // 거래량 0
  const z = I.yjiVwap(prep([[SESS.s + MIN, 9, 12, 9, 9, 0]]));
  assert.equal(z.v, null); assert.equal(z.st, 'warmup'); assert.equal(z.dist, null);
  // 빈 분 (09:02 없음) → VWAP 은 지어내지 않음
  const g = I.yjiVwap(prep([bars[0], [SESS.s + 3 * MIN, 18, 21, 18, 21, 300]]));
  assert.equal(g.v, null); assert.equal(g.st, 'gap');
});

test('📈 RVOL: 장 시작 뒤 같은 분까지 쌓인 거래량 ÷ 지난 장 평균 · 늦게 연 날·반일장 맞춤 · 2장 미만이면 need_history (지어내지 않음)', () => {
  const day = (d, open, mins, vol) => { const s = kst(open, d); return { date: d, s, e: s + mins * MIN, tv: Array.from({ length: mins }, (_, i) => [s + (i + 1) * MIN, typeof vol === 'function' ? vol(i) : vol]) }; };
  const today = fromCloses(Array(30).fill(100), { v: 30 }); // 30분 · 분당 30 → 900
  const P = prep(today);
  const p1 = day('2026-12-28', '09:00', 390, 10), p2 = day('2026-12-24', '09:00', 390, 20);
  const r = I.yjiRvol(P, SESS, [p1, p2]);
  assert.equal(r.st, 'ok'); near(r.v, 900 / ((300 + 600) / 2), 1e-12); assert.equal(r.n, 2); assert.equal(r.k, 30); assert.equal(r.cum, 900); assert.equal(r.avg, 450);
  assert.deepEqual(I.yjiRvol(P, SESS, [p1]), { v: null, st: 'need_history', n: 1, k: 30 });
  assert.deepEqual(I.yjiRvol(P, SESS, []), { v: null, st: 'need_history', n: 0, k: 30 });
  assert.equal(I.yjiRvol(P, SESS, null).st, 'need_history');
  // 늦게 연 날 (10:00 시작): 시계 10:30 이 아니라 '시작 뒤 30분' 과 비교 → 30분 × 40 = 1200
  const late = day('2026-12-23', '10:00', 330, 40);
  near(I.yjiRvol(P, SESS, [p1, late]).v, 900 / ((300 + 1200) / 2), 1e-12);
  // 같은 분 맞춤: 앞 30분만 큰 거래량인 날 (뒤는 0) → 30분째엔 3000 · 31분째에도 3000
  const front = day('2026-12-22', '09:00', 390, i => (i < 30 ? 100 : 0));
  near(I.yjiRvol(P, SESS, [p1, front]).v, 900 / ((300 + 3000) / 2), 1e-12);
  // 반일장 (20분만 연 날): 30분째가 없음 → 그 날은 안 씀 (2장 미만이면 need_history) · 20분째까지는 씀
  const half = day('2026-12-21', '09:00', 20, 50);
  assert.equal(I.yjiRvol(P, SESS, [p1, half]).st, 'need_history');
  near(I.yjiRvol(prep(today.slice(0, 20)), SESS, [p1, half]).v, 600 / ((200 + 1000) / 2), 1e-12);
  // 오늘이 반일장이어도 (13:00 마감) 같은 식
  const hs = { s: SESS.s, e: kst('13:00') };
  near(I.yjiRvol(I.yjiPrep(today, hs, today[29][0]), hs, [p1, p2]).v, 2, 1e-12);
  // 지난 장에 그 분까지 빈 분이 있으면 안 씀 · 그 분 뒤의 빈 분은 괜찮음
  const holeEarly = { ...p2, tv: p2.tv.filter((_, i) => i !== 5) }, holeLate = { ...p2, tv: p2.tv.filter((_, i) => i !== 200) };
  assert.equal(I.yjiRvol(P, SESS, [p1, holeEarly]).st, 'need_history'); assert.equal(I.yjiRvol(P, SESS, [p1, holeLate]).st, 'ok');
  // 가까운 5장까지만 (6번째로 오래된 큰 날은 안 섞임) · 오늘·앞날 것은 안 씀
  const five = ['2026-12-28', '2026-12-24', '2026-12-23', '2026-12-22', '2026-12-21'].map(d => day(d, '09:00', 390, 10)), old = day('2026-12-18', '09:00', 390, 1e6);
  const r5 = I.yjiRvol(P, SESS, [old, ...five]); assert.equal(r5.n, 5); near(r5.v, 3, 1e-12);
  const future = day('2026-12-30', '09:00', 390, 1e6), same = { ...day(D, '09:00', 390, 1e6) };
  near(I.yjiRvol(P, SESS, [p1, p2, future, same]).v, 2, 1e-12);
  // 오늘 빈 분 → gap · 지난 장 거래량이 0 → 지어내지 않음
  assert.equal(I.yjiRvol(prep(today.filter((_, i) => i !== 3)), SESS, [p1, p2]).st, 'gap');
  assert.equal(I.yjiRvol(P, SESS, [day('2026-12-28', '09:00', 390, 0), day('2026-12-24', '09:00', 390, 0)]).st, 'need_history');
  // 마지막 봉 ÷ 앞 20봉 평균 (마지막 봉은 평균에 안 넣음)
  const vb = fromCloses(Array(21).fill(100), { v: i => (i === 20 ? 50 : 10) });
  near(I.yjiVolRatio(prep(vb)).v, 5, 1e-12); assert.deepEqual(I.yjiVolRatio(prep(vb.slice(0, 20))), { v: null, st: 'warmup' });
});

test('📈 값 움직임: 5분봉 고점·저점 높이기 · 시초 범위 5분·15분 · 하루 고저 거리 · 갭 %', () => {
  // 5분 칸 3개: 고가 10·12·14 저가 8·9·11 → 둘 다 높아짐
  const five = (h, l, i) => Array.from({ length: 5 }, (_, j) => [SESS.s + (i * 5 + j + 1) * MIN, l + 0.5, j === 2 ? h : l + 1, j === 3 ? l : l + 0.5, l + 0.7, 10]);
  const up = [...five(10, 8, 0), ...five(12, 9, 1), ...five(14, 11, 2)], P = prep(up), P5 = I.yjiTf(P, 5, SESS);
  assert.deepEqual(P5.tail.map(b => [b.h, b.l]), [[10, 8], [12, 9], [14, 11]]);
  assert.deepEqual(I.yjiHhHl(P5, 3), { v: { hh: true, hl: true }, st: 'ok' });
  const mix = [...five(10, 8, 0), ...five(12, 7, 1), ...five(14, 11, 2)];
  assert.deepEqual(I.yjiHhHl(I.yjiTf(prep(mix), 5, SESS), 3).v, { hh: true, hl: false });
  assert.equal(I.yjiHhHl(I.yjiTf(prep(up.slice(0, 14)), 5, SESS), 3).st, 'warmup', '세 번째 5분 칸이 아직 안 끝남');
  // 시초 범위
  assert.deepEqual(I.yjiOpenRange(P, SESS, 5), { v: { hi: 10, lo: 8 }, st: 'ok' });
  assert.deepEqual(I.yjiOpenRange(P, SESS, 15), { v: { hi: 14, lo: 8 }, st: 'ok' });
  assert.equal(I.yjiOpenRange(prep(up.slice(0, 4)), SESS, 5).st, 'warmup'); assert.equal(I.yjiOpenRange(prep(up.slice(0, 14)), SESS, 15).st, 'warmup');
  assert.equal(I.yjiOpenRange(prep(up.filter((_, i) => i !== 2)), SESS, 5).st, 'gap', '첫 5분 안에 빈 분');
  assert.deepEqual(I.yjiOpenRange(prep(up.filter((_, i) => i !== 12)), SESS, 5).v, { hi: 10, lo: 8 }, '첫 5분 뒤의 빈 분은 상관없음');
  // 하루 고저 (마지막 종가 11.7 · 고 14 · 저 8)
  const d = I.yjiDayRange(P); assert.equal(d.v.hi, 14); assert.equal(d.v.lo, 8); near(d.v.dHi, (11.7 - 14) / 14 * 100, 1e-9); near(d.v.dLo, (11.7 - 8) / 8 * 100, 1e-9);
  assert.equal(I.yjiDayRange(prep(up.filter((_, i) => i !== 7))).st, 'gap');
  // 갭: 첫 봉 시가 8.5 · 앞 종가 8 → +6.25% · 모르면 need_history · 첫 봉이 없으면 gap
  near(I.yjiGap(P, SESS, 8).v, 6.25, 1e-12); assert.deepEqual(I.yjiGap(P, SESS, null), { v: null, st: 'need_history' }); assert.equal(I.yjiGap(P, SESS, 0).st, 'need_history');
  assert.equal(I.yjiGap(prep(up.slice(1)), SESS, 8).st, 'gap');
});

test('📈 앞날 안 봄: 뒤의 봉을 바꾸거나 지워도 앞 시각의 값은 그대로 · 아직 안 끝난 봉 (t > ct) 은 무시', () => {
  const full = walk(240);
  const prior = [{ date: '2026-12-28', s: kst('09:00', '2026-12-28'), e: kst('15:30', '2026-12-28'), tv: walk(390, { sess: { s: kst('09:00', '2026-12-28') }, seed: 3 }).map(b => [b[0], b[5]]) },
    { date: '2026-12-24', s: kst('09:00', '2026-12-24'), e: kst('15:30', '2026-12-24'), tv: walk(390, { sess: { s: kst('09:00', '2026-12-24') }, seed: 5 }).map(b => [b[0], b[5]]) }];
  for (const k of [10, 34, 61, 150, 239]) {
    const ct = full[k - 1][0];
    const a = I.yjiAll({ bars: full, sess: SESS, ct, prior, prevClose: 99 });
    const b = I.yjiAll({ bars: full.slice(0, k), sess: SESS, ct, prior, prevClose: 99 });
    const c = I.yjiAll({ bars: full.map((x, i) => (i >= k ? [x[0], 9999, 99999, 1, 5000, 1e9] : x)), sess: SESS, ct, prior, prevClose: 99 });
    assert.deepEqual(a, b, `k=${k} 뒤의 봉을 지워도 같음`); assert.deepEqual(a, c, `k=${k} 뒤의 봉을 바꿔도 같음`);
    assert.equal(a.asOf, ct); assert.equal(a.n1, k); assert.equal(a.px, full[k - 1][4]);
    // ct 가 분 중간 (만드는 봉 t = ct 뒤) 이어도 그 봉은 안 씀
    assert.deepEqual(I.yjiAll({ bars: full, sess: SESS, ct: ct + 30e3, prior, prevClose: 99 }), a);
  }
  const all = I.yjiAll({ bars: full, sess: SESS, ct: full[239][0], prior, prevClose: 99 });
  for (const key of ['vwap', 'rsi', 'macd', 'atr', 'rvol', 'volr', 'hhhl', 'or5', 'or15', 'day', 'gap']) assert.equal(all[key].st, 'ok', key);
  assert.equal(all.ema5[20].st, 'ok'); assert.equal(all.ema15[9].st, 'ok'); assert.equal(all.ema5[50].st, 'warmup', '5분 EMA50 은 250분 뒤');
  // 5분 칸: 09:07 까지 끝났으면 09:05 칸만 (09:05~09:10 칸은 아직) → 뒤에 끝나도 앞 칸 값은 그대로
  const p7 = I.yjiTf(prep(full.slice(0, 7)), 5, SESS), p10 = I.yjiTf(prep(full.slice(0, 10)), 5, SESS);
  assert.equal(p7.tail.length, 1); assert.deepEqual(p10.tail[0], p7.tail[0]);
});

test('📈 오래됨·빈 분·이상한 입력 → null (지어내지 않음) · 빈 분 뒤 이어진 봉이 충분하면 그 부분만으로 다시 셈', () => {
  const bars = walk(60);
  // 마지막 봉이 3분 넘게 전 → 전부 stale
  const st = I.yjiAll({ bars, sess: SESS, ct: bars[59][0] + 4 * MIN });
  assert.equal(st.st, 'stale'); assert.equal(st.px, null);
  for (const k of ['vwap', 'rsi', 'macd', 'atr', 'rvol', 'volr', 'hhhl', 'or5', 'or15', 'day', 'gap']) { assert.equal(st[k].v, null, k); assert.equal(st[k].st, 'stale', k); }
  for (const tf of ['ema1', 'ema5', 'ema15']) for (const n of [9, 20, 50]) assert.deepEqual(st[tf][n], { v: null, st: 'stale' });
  assert.equal(I.yjiAll({ bars, sess: SESS, ct: bars[59][0] + 3 * MIN }).st, 'ok', '딱 3분까지는 괜찮음');
  // 빈 분 (40번째 봉 없음): 뒤에 20개만 이어짐 → EMA9 는 그 20개로 · EMA50·MACD 는 gap · VWAP·하루 고저 gap
  const holed = bars.filter((_, i) => i !== 39), P = prep(holed);
  assert.equal(P.holes, 1); assert.equal(P.cut, true); assert.equal(P.tail.length, 20);
  near(I.yjiEma(P, 9).v, I.emaArr(bars.slice(40).map(b => b[4]), 9)[19], 1e-12);
  assert.deepEqual(I.yjiEma(P, 50), { v: null, st: 'gap' }); assert.deepEqual(I.yjiMacd(P), { v: null, st: 'gap' });
  assert.equal(I.yjiRsi(P).st, 'ok'); near(I.yjiRsi(P).v, I.yjiRsi(I.yjiPrep(bars.slice(40).map((b, i) => [SESS.s + (i + 1) * MIN, ...b.slice(1)]), SESS, SESS.s + 20 * MIN)).v, 1e-9, '이어진 20개만으로');
  assert.equal(I.yjiVwap(P).st, 'gap'); assert.equal(I.yjiDayRange(P).st, 'gap'); assert.equal(I.yjiRvol(P, SESS, []).st, 'gap');
  // 5분: 빈 분이 낀 칸 (09:35~09:40) 은 못 씀 → 그 뒤 4칸만 이어짐
  const P5 = I.yjiTf(P, 5, SESS); assert.equal(P5.tail.length, 4); assert.equal(P5.cut, true); assert.equal(I.yjiEma(P5, 9).st, 'gap');
  // 이상한 봉 (고가 < 저가 · 거래량 음수 · 0원) 은 없는 봉으로 → 빈 분
  const bad = bars.map((b, i) => (i === 30 ? [b[0], 10, 5, 9, 10, 1] : i === 45 ? [b[0], b[1], b[2], b[3], b[4], -1] : b));
  assert.equal(prep(bad).holes, 2); assert.equal(prep(bad).tail.length, 14);
  // 입력 이상
  for (const x of [{ bars: null, sess: SESS, ct: 1 }, { bars, sess: null, ct: bars[59][0] }, { bars, sess: { s: 5, e: 1 }, ct: bars[59][0] }, { bars, sess: SESS, ct: NaN }, {}]) {
    const r = I.yjiAll(x); assert.equal(r.st, 'stale'); assert.equal(r.vwap.v, null); assert.equal(r.rsi.v, null); assert.equal(r.ema1[9].v, null);
  }
  // 장 막 열림 (봉 0개) → warmup · 장 연 지 한참인데 봉 0개 → stale
  assert.equal(I.yjiAll({ bars: [], sess: SESS, ct: SESS.s + MIN }).st, 'warmup'); assert.equal(I.yjiAll({ bars: [], sess: SESS, ct: SESS.s + 10 * MIN }).st, 'stale');
  // 상태 이름은 다섯 가지뿐
  const seen = new Set(); JSON.stringify([st, I.yjiAll({ bars: holed, sess: SESS, ct: holed[58][0] }), I.yjiAll({ bars: bars.slice(0, 5), sess: SESS, ct: bars[4][0] })], (k, v) => { if (k === 'st' || /St$/.test(k)) seen.add(v); return v; });
  for (const s of seen) assert.ok(I.YJI_ST.includes(s), s);
  assert.deepEqual([...I.YJI_ST], ['ok', 'warmup', 'stale', 'gap', 'need_history']);
});

test('📈 장 경계: 🇰🇷/🇺🇸 정규장 밖 봉은 안 씀 · 서머타임 앞뒤 · 5분·15분 칸은 2단계 엔진 (yjsAgg) 과 같음 · 반일장 잘린 칸', () => {
  // 🇰🇷: 08:59 봉 (장 전) · 15:31 봉 (장 뒤) 은 빠짐
  const kb = [[SESS.s, 1, 1, 1, 1, 9], ...walk(390), [SESS.e + MIN, 1, 1, 1, 1, 9]];
  const P = I.yjiPrep(kb, SESS, SESS.e + 10 * MIN); assert.equal(P.all.length, 390); assert.equal(P.all[0].t, kst('09:01')); assert.equal(P.last, SESS.e); assert.equal(P.cut, false);
  // 🇺🇸 서머타임 (EDT 13:30Z) 과 겨울 (EST 14:30Z): 같은 '09:30 ET' 에서 시작 · 다른 장 봉은 안 섞임
  for (const d of ['2026-07-01', '2026-12-01', '2026-03-06', '2026-03-09', '2026-10-30', '2026-11-02']) {
    const us = Y.yjsDefaultSession('US', d), w = walk(390, { sess: us });
    assert.equal(Y.tzHm(us.s, 'America/New_York'), '09:30', d);
    const Pu = I.yjiPrep([[us.s, 1, 1, 1, 1, 1], ...w, [us.e + MIN, 1, 1, 1, 1, 1]], us, us.e);
    assert.equal(Pu.all.length, 390); assert.equal(Pu.all[0].t, us.s + MIN);
    const mine = I.yjiTf(Pu, 5, us).all, ref = Y.yjsAgg(w, 5, us, us.e).filter(k => k.complete);
    assert.equal(mine.length, 78); assert.deepEqual(mine.map(k => [k.s, k.t, k.o, k.h, k.l, k.c, k.v]), ref.map(k => [k.s, k.t, k.o, k.h, k.l, k.c, k.v]), d);
    assert.equal(Y.tzHm(mine[0].s, 'America/New_York'), '09:30'); assert.equal(I.yjiTf(Pu, 15, us).all.length, 26);
    // 한국 장 시각으로 잘못 넣으면 (다른 장) 하나도 안 잡힘
    assert.equal(I.yjiPrep(w, { s: us.s + 24 * 3600e3, e: us.e + 24 * 3600e3 }, us.e + 24 * 3600e3).all.length, 0);
  }
  // 서머타임 바뀌는 주: 3월 6일 (EST) 봉은 3월 9일 (EDT) 장에 안 섞임 · 시초 범위도 그날 것만
  const a = Y.yjsDefaultSession('US', '2026-03-06'), b = Y.yjsDefaultSession('US', '2026-03-09');
  assert.equal(b.s - a.s, 3 * 24 * 3600e3 - 3600e3, '한 시간 당겨짐');
  const both = [...walk(390, { sess: a, p0: 500 }), ...walk(20, { sess: b, p0: 100 })];
  const Pb = I.yjiPrep(both, b, b.s + 20 * MIN); assert.equal(Pb.all.length, 20); assert.ok(I.yjiOpenRange(Pb, b, 15).v.hi < 200); assert.ok(I.yjiVwap(Pb).v < 200);
  // 반일장 (13:07 마감): 마지막 5분 칸은 2분짜리 (다 차면 씀) · 15분 칸도 2단계와 같음
  const early = { s: kst('09:00'), e: kst('13:07') }, eb = walk(247, { sess: early });
  const Pe = I.yjiPrep(eb, early, early.e);
  for (const m of [5, 15]) assert.deepEqual(I.yjiTf(Pe, m, early).all.map(k => [k.s, k.t, k.o, k.h, k.l, k.c, k.v, k.exp]), Y.yjsAgg(eb, m, early, early.e).filter(k => k.complete).map(k => [k.s, k.t, k.o, k.h, k.l, k.c, k.v, k.exp]));
  const lastK = I.yjiTf(Pe, 5, early).all.at(-1); assert.deepEqual([lastK.s, lastK.t, lastK.exp, lastK.n], [kst('13:05'), kst('13:07'), 2, 2]);
  // 늦게 연 날 (10:00 시작): 09:30 봉은 장 밖 · 칸은 10:00 부터
  const lateS = { s: kst('10:00'), e: kst('15:30') }, lb = [[kst('09:30'), 1, 1, 1, 1, 1], ...walk(10, { sess: lateS })];
  const Pl = I.yjiPrep(lb, lateS, kst('10:10')); assert.equal(Pl.all.length, 10); assert.deepEqual(I.yjiTf(Pl, 5, lateS).all.map(k => k.s), [kst('10:00'), kst('10:05')]);
});

test('📈 시장 방향 (지수 ETF 읽기만): 5분 EMA20 대 EMA50 · 값 대 VWAP · 봉이 모자라면 그 부분만 warmup', () => {
  const upC = Array.from({ length: 260 }, (_, i) => 100 + i * 0.1), dnC = Array.from({ length: 260 }, (_, i) => 200 - i * 0.1);
  const up = I.yjiDirection(prep(fromCloses(upC)), SESS), dn = I.yjiDirection(prep(fromCloses(dnC)), SESS);
  assert.deepEqual(up, { v: { ema: 'up', vwap: 'above' }, st: 'ok', emaSt: 'ok', vwapSt: 'ok' });
  assert.deepEqual(dn, { v: { ema: 'down', vwap: 'below' }, st: 'ok', emaSt: 'ok', vwapSt: 'ok' });
  const early = I.yjiDirection(prep(fromCloses(upC.slice(0, 60))), SESS);
  assert.deepEqual(early, { v: { ema: null, vwap: 'above' }, st: 'warmup', emaSt: 'warmup', vwapSt: 'ok' });
  const stale = I.yjiDirection(I.yjiPrep(fromCloses(upC), SESS, SESS.s + 300 * MIN), SESS);
  assert.deepEqual(stale.v, { ema: null, vwap: null }); assert.equal(stale.st, 'stale');
  assert.equal(I.yjiDirection(I.yjiPrep(null, SESS, 1), SESS).st, 'stale');
});

test('📈 지킴: yjsind.js 는 아무것도 import 안 함 · 조회·저장·타이머·주문 이름 없음 · 같은 입력 = 같은 답 · 입력을 안 바꿈', () => {
  const src = read('app/js/yjsind.js');
  assert.equal(/^\s*import\s/m.test(src), false, 'import 없음'); assert.equal(/\bimport\s*\(/.test(src), false);
  for (const re of [/\bfetch\b/, /setTimeout|setInterval/, /indexedDB|localStorage|openKV|putMany/, /Date\.now|new Date/, /Math\.random/, /tossRun|__ptToss/, /engine|broker|stockmock|stockkr|stocklive/i,
    /['"`](order|plan|cancelOwn|krOrder|krGet|krSnap|snap|check|tx|sellable|resolve)['"`]/, /\b(order|cancel|buy|sell)[A-Z(]/i]) assert.equal(re.test(src), false, String(re));
  const bars = walk(100), frozen = JSON.stringify(bars), a = I.yjiAll({ bars, sess: SESS, ct: bars[99][0] }), b = I.yjiAll({ bars, sess: SESS, ct: bars[99][0] });
  assert.deepEqual(a, b); assert.equal(JSON.stringify(bars), frozen);
  assert.deepEqual(I.yjiAll({ bars: [...bars].reverse(), sess: SESS, ct: bars[99][0] }), a, '순서와 무관');
});
