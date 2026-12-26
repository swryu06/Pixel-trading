// ⏩ v228.69 과거 기록으로 빨리 증명 (replay.js · rpadj.js)
//  봉만으로 똑같이 걸을 수 있는 그림자 장치만 지난 14일을 다시 걸어 봄 → 과거 좋음/나쁨/모름 → 증명 관문을 조금만 바꿈 (실전 증명은 절대 안 건너뜀)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const RP = await import('../../app/js/replay.js');
const A = await import('../../app/js/rpadj.js');
const Q = await import('../../app/js/sqzhist.js');
const DLK = await import('../../app/js/desklock.js');
const PLM = await import('../../app/js/poslock.js');
const MF = await import('../../app/js/mfetgt.js');
const B = await import('../../app/js/backup.js');
const U = await import('../../app/js/settingsui.js');
const { colsOf } = await import('../../app/js/setups.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const NOW = Date.parse('2026-12-26T12:00:00+09:00'), DAY = 864e5;
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const tick = () => new Promise(r => setImmediate(r));

// 합성 5분봉 (v22629 와 같은 모양: 330봉부터 힘차게 → 340봉부터 내림)
function mk5(n = 400, t0 = NOW - 3 * DAY) {
  const bars = []; let px = 1000;
  for (let i = 0; i < n; i++) {
    let d = 0.0004; if (i >= 330 && i < 336) d = 0.0025; if (i >= 336 && i < 340) d = 0.001; if (i >= 340) d = -0.003;
    const op = px, c = px * (1 + d + (i % 2 ? 0.0003 : -0.0003));
    bars.push({ t: kst(t0 + i * 300e3), open: op, high: Math.max(op, c) * 1.0015, low: Math.min(op, c) * 0.9985, close: c, value: 1e6 }); px = c;
  }
  return { bars, end: t0 + n * 300e3 };
}
// 유진 거래 하나의 1분봉 길: 10분 동안 +0.8% 까지 → 25분까지 −1.5% 로 (목표 1% 못 닿음 · 잠금 70% 넘음)
function path1(o, e = 100) {
  const out = [], s0 = Math.floor(o / 60e3) * 60e3;
  for (let k = -1; k < 200; k++) {
    const m = k < 0 ? 0 : k, px = m <= 10 ? e * (1 + 0.008 * m / 10) : Math.max(e * 0.985, e * (1.008 - 0.0023 * (m - 10)));
    const prev = k <= 0 ? e : out[out.length - 1].c;
    out.push({ t: s0 + k * 60e3, o: prev, h: Math.max(prev, px) * 1.0002, l: Math.min(prev, px) * 0.9998, c: px });
  }
  return out;
}
const rawOf = b => ({ candle_date_time_kst: kst(b.t), opening_price: b.o, high_price: b.h, low_price: b.l, trade_price: b.c });
const deskTrades = (n = 120) => Array.from({ length: n }, (_, i) => { const o = NOW - 13 * DAY + i * 2.5 * 3600e3; return { at: new Date(o + 25 * 60e3).toISOString(), opened: new Date(o).toISOString(), market: `KRW-C${i % 9}`, entry: 100, exit: 100.18, pct: 0.0, via: 'desk', stopPct0: 1, targetPct0: 1, mode: 'live', pid: 'p' + i, maxPct: 0.8 }; });

test('⏩ 판정 기준: 나쁨 n≥100·평균<0·t<−2 · 좋음 n≥100·t>2 · 그 밖엔 모름', () => {
  assert.equal(RP.rpVerdict({ n: 100, mean: -0.1, t: -2.1 }), 'bad');
  assert.equal(RP.rpVerdict({ n: 99, mean: -0.1, t: -5 }), 'unk', 'n 모자람');
  assert.equal(RP.rpVerdict({ n: 100, mean: -0.1, t: -1.9 }), 'unk');
  assert.equal(RP.rpVerdict({ n: 150, mean: 0.2, t: 2.1 }), 'good');
  assert.equal(RP.rpVerdict({ n: 150, mean: 0.2, t: 2 }), 'unk', 't 2 는 아직');
  assert.equal(RP.rpVerdict({ n: 150, mean: null, t: 3 }), 'unk');
  // t 는 코인·날짜 묶음 평균들로 (같은 날 같은 코인 여러 줄은 하나로)
  const s = RP.rpStat([{ t: NOW, m: 'A', v: 1 }, { t: NOW, m: 'A', v: 3 }, { t: NOW, m: 'B', v: 1 }, { t: NOW - DAY, m: 'A', v: 2 }]);
  assert.equal(s.n, 4); assert.equal(s.nc, 3); assert.equal(s.mean, 1.75);
  // 미래 엿보기 의심이면 숫자가 좋아도 모름
  const rows = Array.from({ length: 120 }, (_, i) => ({ t: NOW - i * 3600e3, m: 'K' + (i % 5), v: 0.5 + (i % 3) * 0.1 }));
  assert.equal(RP.rpRes(rows).vd, 'good'); assert.equal(RP.rpRes(rows, { la: true }).vd, 'unk'); assert.match(RP.rpRes(rows, { la: true }).why, /미래 엿보기/);
});

test('⏩ 미래 엿보기 막기: 다음 봉을 보는 판단은 잡아냄 · 🗜 신호는 그 봉까지만 잘라도 같음', () => {
  const { bars, end } = mk5(), Sx = colsOf(bars, 5, end), Sc = { ...Sx, m: 'KRW-X', u: 5 };
  const peek = (S, i) => (i + 1 < S.n && S.c[i + 1] > S.c[i] ? 'up' : 'no'); // 다음 봉 종가를 엿봄
  assert.ok([300, 331, 345].some(i => !RP.rpCausal(Sc, i, peek)), '엿보는 판단은 잘린 봉 열에서 달라짐');
  const r = RP.rpSqz(Sc, { from: 0 });
  assert.ok(r.rows.length >= 1 && r.chk.includes(331), `신호 ${r.chk}`);
  const dec = (S, i) => { const g = Q.sqhSig(Q.sqhPrep(S), i); return g.ok ? `y${g.stopPct}` : 'n'; };
  for (const i of r.chk) assert.ok(RP.rpCausal(Sc, i, dec), `봉 ${i} 같은 판단`);
  // 같은 코인은 앞 거래가 끝난 뒤만 (그림자와 같음)
  assert.ok(r.rows.every((x, k) => k === 0 || x.t > r.rows[k - 1].t));
});

test('⏩ 비용: 수수료 0.04 + 미끄러짐 0.05 양쪽 (🗜 다음 봉 시가 · 🔒 왕복 0.18)', () => {
  const { bars, end } = mk5(), Sc = { ...colsOf(bars, 5, end), m: 'KRW-X', u: 5 };
  const r = RP.rpSqz(Sc, { from: 0 }), P = Q.sqhPrep(Sc), g = Q.sqhSig(P, 331), x = Q.sqhSim(P, 331, g.stopPct, { fee: 0.04, slip: 0.05 });
  assert.equal(r.rows[0].v, x.net);
  assert.ok(Math.abs(x.en - Sc.o[332] * 1.0005) < 1e-9, '시가 + 0.05%');
  assert.ok(Math.abs(x.net - +(((x.ex / x.en) - 1) * 100 - 0.08).toFixed(3)) < 1e-9, '수수료 0.04 × 2');
  assert.deepEqual(RP.RP_COST, { fee: 0.04, slip: 0.05 });
  // 🔒 유진 이익 잠금: 그림자와 같은 dlStep · 왕복 비용 0.18 (본전 바닥 = 산 값 × 1.0018)
  const T = deskTrades(1).map(RP.rpTrade), rows = RP.rpDesk(T, t => path1(t.o));
  assert.equal(rows.length, 1);
  const h = 100.8 * 1.0002, net = x2 => (x2 / 100 - 1) * 100 - 0.18, base = net(100.18 * 0.999), lock = net((100 + 0.5 * (h - 100)) * 0.999); // 바닥 = 산 값 × 1.0018 · 잠금 = 산 값 + 0.5 × (최고 − 산 값) · 손절 미끄러짐 0.1%
  assert.ok(Math.abs(rows[0].v - +(lock - base).toFixed(3)) < 0.002, `잠금 − 기본 ${rows[0].v} vs ${lock - base}`);
});

test('⏩ 거래 길: 칸·학습 목표는 그 거래를 산 때 이미 끝난 거래로만 (뒤 거래를 더해도 앞 결과 그대로)', () => {
  // 📏 학습 목표: 같은 길(meet) 거래 12건 (MFE 2%) 뒤에 14번째를 채점 · 그 뒤에 끝난 거래를 보태도 같은 값
  const mkT = (i, mfe, o0 = NOW - 12 * DAY) => { const o = o0 + i * 6 * 3600e3; return { at: new Date(o + 30 * 60e3).toISOString(), opened: new Date(o).toISOString(), market: 'KRW-M', entry: 100, exit: 100.4, pct: 0.3, via: 'meet', stopPct0: 1, targetPct0: 1, mode: 'live', pid: 'm' + i, maxPct: mfe }; };
  const hist = Array.from({ length: 13 }, (_, i) => mkT(i, 2)), T = [mkT(13, 0.5)].map(RP.rpTrade);
  const a = RP.rpMfe(T, () => null, RP.RP_COST, hist);
  const later = [...hist, ...Array.from({ length: 10 }, (_, i) => mkT(14 + i, 0.1))]; // 뒤에 끝난 거래 (산 때 모름)
  const b = RP.rpMfe(T, () => null, RP.RP_COST, later);
  assert.equal(a.length, 1); assert.deepEqual(a, b, '뒤 거래로 안 바뀜');
  // 🔒 칸 고르기: 거래 하나뿐이면 앞에 끝난 줄이 없어 기본 칸 (30줄 전엔 안 바꿈)
  const P = RP.rpPos([{ ...RP.rpTrade(mkT(0, 2)), via: 'meet' }], t => path1(t.o));
  assert.equal(P.length, 0, '기본 칸 그대로면 셀 것 없음');
});

test('⏩ 과거 기록 조정: 좋음 → 최소 수 반 (30→15 · 10 밑 안 감) · 나쁨 → t +0.5 · 낡음·끔·모름 → 그대로', () => {
  const v = r => ({ at: NOW, res: { deskLock: { vd: r } } });
  assert.deepEqual(A.replayAdj('deskLock', NOW, v('bad')), { minMul: 1, tAdd: 0.5, vd: 'bad' });
  assert.deepEqual(A.replayAdj('deskLock', NOW, v('good')), { minMul: 0.5, tAdd: 0, vd: 'good' });
  assert.equal(A.replayAdj('deskLock', NOW, v('unk')), A.RP_NONE);
  assert.equal(A.replayAdj('sqzHist', NOW, v('good')), A.RP_NONE, '다른 장치');
  assert.equal(A.replayAdj('deskLock', NOW + 4 * DAY, v('good')), A.RP_NONE, '3일 넘게 낡음');
  assert.equal(A.replayAdj('deskLock', NOW, { ...v('good'), off: 1 }), A.RP_NONE, '⚙ 끔');
  const g = A.replayAdj('deskLock', NOW, v('good')), b = A.replayAdj('deskLock', NOW, v('bad'));
  assert.equal(A.rpMinN(30, g), 15); assert.equal(A.rpMinN(30, b), 30); assert.equal(A.rpMinN(12, g), 10); assert.equal(A.rpMinN(30), 30);
  assert.equal(A.rpT(1, g), 1); assert.equal(A.rpT(0, g), 1, '좋음이어도 t>1'); assert.equal(A.rpT(1, b), 1.5); assert.equal(A.rpT(2.3, b), 2.8);
});

test('⏩ 실전 증명은 절대 안 건너뜀: 좋음이어도 평균 > 0 · t > 1 · 최소 15 · 나쁨이면 t > 1.5', () => {
  const good = { minMul: 0.5, tAdd: 0, vd: 'good' }, bad = { minMul: 1, tAdd: 0.5, vd: 'bad' };
  const rowsOf = (n, f) => Array.from({ length: n }, (_, i) => { const d = DLK.DL_CELLS.map(() => f(i)); const a = DLK.DL_CELLS.map(() => 1); return { t: i, m: 'X', src: 's', d, a }; });
  const pos = i => 0.2 + (i % 3) * 0.1, t13 = i => (i % 2 ? 0.5 : -0.35); // t13: 평균 + · t 약 1.1
  const run = (rows, a) => DLK.dlProof({ rows, st: {} }, 'auto', NOW, a);
  assert.equal(run(rowsOf(15, pos), good), 'live', '좋음: 15줄로 증명');
  assert.equal(run(rowsOf(15, pos), A.RP_NONE), null, '보통: 30줄 필요');
  assert.equal(run(rowsOf(15, i => -pos(i)), good), null, '좋음이어도 평균 − 면 안 켬');
  assert.equal(run(rowsOf(9, pos), good), null, '10줄 밑은 안 됨');
  const tr = rowsOf(40, t13), c = DLK.dlCell(tr, DLK.DL_DEF);
  assert.ok(c.t > 1 && c.t < 1.5, `t ${c.t}`);
  assert.equal(run(tr, A.RP_NONE), 'live'); assert.equal(run(rowsOf(40, t13), bad), null, '나쁨: t 1.5 넘어야');
  // 📏 길 증명 · 🔒 보유 칸 고르기 · 🗜 도 같은 조정
  const xs = n => Array.from({ length: n }, (_, i) => ({ act: 0, dl: pos(i), at: i }));
  assert.equal(MF.proofLane({}, xs(15), NOW, good), 'live'); assert.equal(MF.proofLane({}, xs(15), NOW, A.RP_NONE), null);
  assert.equal(MF.proofLane({}, xs(15).map(r => ({ ...r, dl: -r.dl })), NOW, good), null);
  const grid = n => Array.from({ length: n }, (_, i) => ({ g: Object.fromEntries(PLM.PLK.xs.flatMap(x => PLM.PLK.ys.map(y => [PLM.cellOf(x, y), x === 0.8 && y === 0.7 ? 0.5 + pos(i) : 0.1]))) }));
  assert.ok(PLM.plPick(grid(15), { x: 0.7, y: 0.5 }, good).best); assert.equal(PLM.plPick(grid(15), { x: 0.7, y: 0.5 }, A.RP_NONE).best, undefined);
  const sq = Array.from({ length: 16 }, (_, i) => ({ t: NOW - (i % 6) * DAY - i * 60e3, m: 'K' + (i % 4), net: 0.4 + (i % 3) * 0.1, d: 0.2 }));
  assert.equal(Q.sqhProof(sq, Q.SQH, A.RP_NONE).minN, 30); assert.equal(Q.sqhProof(sq, Q.SQH, good).minN, 15);
  assert.equal(Q.sqhProof(sq.map(r => ({ ...r, net: -r.net })), Q.SQH, good).ok, false, '좋음이어도 손해면 안 켬');
});

test('⏩ 한 번 돌리기: 저장된 코인 전부 + 거래 코인 · 빗썸 받기는 3초 간격 · 한 조각 50ms · 결과 → 조정', async () => {
  mem.clear();
  const tr = deskTrades(120), calls = [];
  const api = { candles: async (m, u, cnt, to) => { calls.push(T); const end = Date.parse(to + '+09:00'), t = tr.find(x => x.market === m && Date.parse(x.opened) < end && end - Date.parse(x.opened) <= 200 * 60e3 && end > Date.parse(x.opened) + 60e3); return t ? path1(Date.parse(t.opened)).filter(b => b.t < end).slice(-cnt).map(rawOf) : []; } };
  const { bars, end } = mk5(400, NOW - 2 * DAY), S5 = { ...colsOf(bars, 5, end) };
  const cc = { idx: { 'KRW-GONE|5': {}, 'KRW-GONE|15': {} }, init: async () => true, load: async (m, u) => (m === 'KRW-GONE' && u === 5 ? S5 : null) }; // 지금 목록에 없는 코인도 (살아남은 코인만 안 봄)
  let T = NOW; const say = []; const eng = { cfg: { replayChk: 'on' }, api, yrCache: cc, tfCache: null, ui: { say: (w, x) => say.push(x) } };
  assert.equal(RP.rpTick(eng, T, { idle: () => false, trades: tr }), null, '바쁘면 시작 안 함');
  let guard = 0, maxGap = Infinity, last = -Infinity;
  while (guard++ < 5000) {
    const n0 = calls.length; RP.rpTick(eng, T, { idle: () => true, trades: tr });
    if (calls.length > n0) { maxGap = Math.min(maxGap, T - last); last = T; }
    await tick(); if (!eng._rpJ && RP.rpLoad().at) break; T += 1000;
  }
  assert.ok(maxGap >= 3000, `받기 간격 ${maxGap}`);
  const v = RP.rpLoad();
  assert.ok(v.at > 0 && v.info.tr === 120 && v.info.coins >= 1, JSON.stringify(v.info));
  assert.equal(v.res.deskLock.vd, 'good', JSON.stringify(v.res.deskLock));
  assert.ok(v.res.deskLock.n >= 100 && v.res.deskLock.mean > 0);
  assert.ok(['good', 'bad', 'unk'].includes(v.res.sqzHist.vd)); assert.equal(v.res.posLock.vd, 'unk');
  assert.ok(say.some(x => /⏩ 과거 기록 검사/.test(x) && /🔒 유진 이익 잠금 과거 좋음/.test(x)));
  assert.equal(A.replayAdj('deskLock', T).vd, 'good');
  // 하루 안엔 다시 안 돎 · ⚙ 끔이면 조정도 끔
  assert.equal(RP.rpTick(eng, T + 3600e3, { idle: () => true, trades: tr }), null);
  eng.cfg.replayChk = 'off'; RP.rpTick(eng, T + 1, { trades: tr });
  assert.equal(RP.rpLoad().off, 1); assert.equal(A.replayAdj('deskLock', T), A.RP_NONE);
  // 📋 한 줄 · 카드
  const o = RP.rpOut({ ...v, off: 0 });
  assert.match(RP.rpLine(o, { replayChk: 'on' }), /^⏩ 과거 기록 검사: 기능 10개 · 좋음 [0-9]+ · 나쁨 [0-9]+ · 모름 [0-9]+ \(마지막 \d\d:\d\d\)$/);
  assert.match(RP.rpHtml(o, {}), /🔒 유진 이익 잠금<\/b> · 과거 좋음/); assert.match(RP.rpHtml(o, {}), /🛑 유진 손절 위치 학습<\/b> · 모름/);
  assert.equal(RP.rpLine(o, { replayChk: 'off' }), '⏩ 과거 기록 검사: ⚙ 끔');
  assert.deepEqual(RP.rpIn(JSON.parse(JSON.stringify(o))), o, '폰으로 같은 모양');
});

test('⏩ 조각이 틱을 막지 않음: 50ms 넘으면 멈췄다가 다음 틱에 이어서', () => {
  let c = 0; const J = { gen: (function* () { for (let i = 0; i < 10; i++) yield 0; return { res: {} }; })(), need: null, busy: 0, nextAt: 0 };
  RP.rpPump(J, { now: NOW, clock: () => (c += 30) }); assert.ok(!J.done, '한 조각에 다 안 함');
  for (let k = 0; k < 20 && !J.done; k++) RP.rpPump(J, { now: NOW, clock: () => (c += 30) });
  assert.ok(J.done);
});

test('⏩ 설정 네 곳 · 백업 · sw · 서버 → 폰 · engine.js·broker.js 안 바꿈', () => {
  assert.equal(S.DEFAULT_SETTINGS.replayChk, 'on');
  const f = U.FIELDS.replayChk; assert.equal(f[0], 'proof'); assert.ok(f[1].length <= 24 && f[2].length <= 40);
  const html = read('app/index.html'); assert.match(html, /<select name="replayChk"><option value="on">/);
  const main = read('app/js/main.js'); assert.match(main, /f\.elements\.replayChk\.value = c\.replayChk === 'off'/); assert.match(main, /c\.replayChk = f\.elements\.replayChk\.value === 'off'/);
  assert.match(main, /rpInstall\(engine, \{ idle: \(\) => srvIdle\(engine\) \}\)/); assert.match(main, /replayBoard\(\)/);
  assert.ok(B.LEVER_KEYS.includes('replayLog'));
  const sw = read('app/sw.js'); assert.match(sw, /'js\/replay\.js'/); assert.match(sw, /'js\/rpadj\.js'/);
  assert.match(read('app/js/srvhost.js'), /rck: \(\(\) => \{ try \{ return rpOut\(rpLoad\(\), !!engine\?\._rpJ\)/);
  assert.match(read('app/js/viewer.js'), /st\.rckView = M\.rck \? rpIn\(M\.rck\)/);
  for (const f2 of ['engine.js', 'broker.js']) assert.ok(!/replay|rpadj/.test(read('app/js/' + f2)), f2);
  for (const f3 of ['sqzhist.js', 'desklock.js', 'poslock.js', 'mfetgt.js']) assert.match(read('app/js/' + f3), /import \{ replayAdj, rpMinN, rpT \} from '\.\/rpadj\.js'/);
});

// 🔧 v228.69 검사 고침 1: 한 걸음이 50ms 를 넘지 않게 (거래 5건마다 쉼 · 📏 정렬 한 번 + 가리킴 · 1분봉 저장은 반 나눠 찾기)
test('⏩ 고침 1: 일지 1000건 · 14일 600건 · 30일 1분봉 저장 → 한 조각도 50ms 를 크게 넘지 않음 · 한 걸음은 짧음', async () => {
  const N = 1000, NR = 600, tr = [];
  for (let i = 0; i < N; i++) {
    const recent = i >= N - NR, o = recent ? NOW - 13.5 * DAY + (i - (N - NR)) * (13 * DAY / NR) : NOW - 200 * DAY + i * 3600e3, pct = ((i * 37) % 21 - 10) / 10;
    tr.push({ at: new Date(o + 25 * 60e3).toISOString(), opened: new Date(o).toISOString(), market: `KRW-C${i % 30}`, entry: 100, exit: 100 * (1 + pct / 100), pct, via: i % 3 ? 'meet' : 'desk', stopPct0: 1, targetPct0: 1 + (i % 4) * 0.3, mode: 'live', pid: 'p' + i, maxPct: Math.abs(pct) + 0.5, mfe: Math.abs(pct) + 0.5 });
  }
  const S1 = {};
  for (let c = 0; c < 30; c++) {
    const n = 30 * 1440, t = new Uint32Array(n), o = new Float32Array(n), h = new Float32Array(n), l = new Float32Array(n), cl = new Float32Array(n), t0 = Math.floor((NOW - 30 * DAY) / 60e3); let px = 100;
    for (let i = 0; i < n; i++) { t[i] = t0 + i; o[i] = px; px *= 1 + Math.sin(i * 0.013 + c) * 0.001; cl[i] = px; h[i] = Math.max(o[i], px) * 1.0005; l[i] = Math.min(o[i], px) * 0.9995; }
    S1[`KRW-C${c}`] = { n, t, o, h, l, c: cl, v: new Float32Array(n), u: 1 };
  }
  const tf = { init: async () => true, load: async m => S1[m] || null };
  const run = async budgetMs => {
    const J = RP.rpStart({ now: NOW, trades: tr, cc: null, tf, api: null }); let max = 0, k = 0;
    while (!J.done && k++ < 1e5) { const a = performance.now(); RP.rpPump(J, { now: NOW + k * 1000, budgetMs }); max = Math.max(max, performance.now() - a); await tick(); }
    return { J, max };
  };
  const one = await run(0); // 한 걸음씩
  assert.equal(one.J.err, ''); assert.ok(one.J.out.res.mfeTgt.n > 0 && one.J.out.res.posLock.n > 0);
  assert.ok(one.max < 25, `가장 긴 한 걸음 ${one.max.toFixed(1)}ms`);
  const sl = await run(RP.RP.sliceMs);
  assert.ok(sl.max <= RP.RP.sliceMs + 25, `가장 긴 조각 ${sl.max.toFixed(1)}ms`);
  assert.deepEqual(sl.J.out.res, one.J.out.res, '조각 크기와 상관없이 같은 결과');
  // 반 나눠 찾기 = 다 훑기
  const S = S1['KRW-C3'], w = { from: NOW - 5 * DAY, to: NOW - 5 * DAY + 3 * 3600e3 };
  const slow = []; for (let i = 0; i < S.n; i++) { const t = S.t[i] * 60e3; if (t >= w.from - 60e3 && t < w.to) slow.push(t); }
  assert.deepEqual(RP.fromS(S, w).map(b => b.t), slow);
});

// 🔧 v228.69 검사 고침 4: 이미 실전인 장치도 '과거 나쁨'이면 엄한 t 를 넘어야 계속
test('⏩ 고침 4: 과거 나쁨 → 이미 실전인 🔒 유진 잠금 · 📏 학습 목표 · 🔒 보유 칸도 엄한 t 못 넘으면 그림자로', () => {
  const bad = { minMul: 1, tAdd: 0.5, vd: 'bad' };
  const t13 = i => (i % 2 ? 0.5 : -0.35), strong = i => 0.2 + (i % 3) * 0.1;
  const rowsOf = (n, f) => Array.from({ length: n }, (_, i) => ({ t: i, m: 'X', src: 's', d: DLK.DL_CELLS.map(() => f(i)), a: DLK.DL_CELLS.map(() => 1) }));
  const [X, Y] = DLK.DL_CELLS[DLK.DL_DEF];
  const v1 = { rows: rowsOf(40, t13), st: { live: 1, liveAt: NOW - DAY, X, Y } };
  assert.equal(DLK.dlProof(v1, 'auto', NOW, A.RP_NONE), null, '보통이면 그대로 실전');
  assert.equal(DLK.dlProof(v1, 'auto', NOW, bad), 'replay'); assert.equal(v1.st.live, 0); assert.equal(v1.st.why, 'replay');
  assert.equal(DLK.dlProof(v1, 'auto', NOW + 1, bad), null, '엄한 t 전엔 다시 안 켬');
  const v2 = { rows: rowsOf(40, strong), st: { live: 1, liveAt: NOW - DAY, X, Y } };
  assert.equal(DLK.dlProof(v2, 'auto', NOW, bad), null); assert.equal(v2.st.live, 1, '엄한 t 도 넘으면 계속');
  // 📏
  const xs = (n, f) => Array.from({ length: n }, (_, i) => ({ act: 0, dl: f(i), at: i }));
  const s1 = { live: 1, liveAt: NOW - DAY };
  assert.equal(MF.proofLane(s1, xs(40, t13), NOW, A.RP_NONE), null); assert.equal(s1.live, 1);
  assert.equal(MF.proofLane(s1, xs(40, t13), NOW, bad), 'replay'); assert.equal(s1.live, 0);
  const s2 = { live: 1, liveAt: NOW - DAY }; assert.equal(MF.proofLane(s2, xs(40, strong), NOW, bad), null); assert.equal(s2.live, 1);
  // 🔒 보유 칸: 고를 때 t 가 엄한 기준 밑이고 그 뒤 줄도 모자라면 기본 칸으로 (줄은 그대로)
  const grid = (n, f) => Array.from({ length: n }, (_, i) => ({ g: Object.fromEntries(PLM.PLK.xs.flatMap(x => PLM.PLK.ys.map(y => [PLM.cellOf(x, y), x === 0.8 && y === 0.7 ? 0.1 + f(i) : 0.1]))) }));
  const tMin = A.rpT(PLM.PLK.tMin, bad);
  const p1 = { best: { x: 0.8, y: 0.7, t: tMin - 0.1 }, grid: grid(5, strong) };
  assert.equal(PLM.plReplayChk(p1, A.RP_NONE, NOW), null, '보통이면 그대로');
  assert.ok(PLM.plReplayChk(p1, bad, NOW)); assert.equal(p1.best, undefined); assert.equal(p1.grid.length, 5, '줄은 그대로');
  assert.equal(PLM.plReplayChk({ best: { x: 0.8, y: 0.7, t: tMin + 0.1 }, grid: [] }, bad, NOW), null, '고를 때 이미 엄한 t 넘음');
  const p3 = { best: { x: 0.8, y: 0.7 }, grid: grid(40, strong) }; assert.equal(PLM.plReplayChk(p3, bad, NOW), null, '그 뒤 줄이 엄한 t 넘음'); assert.ok(p3.best);
});
