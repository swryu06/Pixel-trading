// 🪑 v228.x 보통 AI 자리 → 증명된 출처로 · ✋ bePlus 끔
//  출처 고르기 (n 30↑ · 보통보다 0.15%p↑ · 평균 높은 순) · 보통 자리 1개 남김 · 거르기 (스테이블·호가·얇은·기준·보유/쉬는 코인) · 앞을 안 봄 · 자동 끔 3일
//  · 🎯 유진 신호 자리 한도 (실전이면 없음 · 끔이면 1~2개) · 꼬리표 (💪 sgBook o·q) · 카드 줄 · 설정 네 곳 · ✋ bePlus 한 번 끔 · 다시 켜면 그대로
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../../app/js/store.js';
import * as Q from '../../app/js/seatq.js';
import * as M from '../../app/js/meet3.js';
import * as SS from '../../app/js/seatsplit.js';
import { STABLE } from '../../app/js/market.js';
import { sgMeetRows } from '../../app/js/strong.js';
const U = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const PB = await import('../../app/js/proofboard.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const MIN = 60e3, DAY = 86400e3;
const NOW = Date.parse('2026-12-28T03:00:00Z');
const cfg0 = (o = {}) => ({ ...S.DEFAULT_SETTINGS, mode: 'dry', ...o });
const reset = () => { S.save(Q.SQ.st, {}); S.save('sgBook', { rows: [] }); S.save('seatSplit', { rows: [] }); S.save(M.M3.st, {}); M._m3Reset(); Q.sqReset(); SS.ssReset(); };
const P = (m, o = {}) => ({ market: `KRW-${m}`, name: m, book: { spreadPct: 0.05 }, ...o });
// 💪 sgBook 'c' 줄: 출신 o · 60분 뒤 g[1] · 코인마다 다른 이름 (60분 안 같은 코인 줄은 앞 줄만이라)
const rowsOf = (o, n, g, at0 = NOW - 2 * DAY, ex = {}) => Array.from({ length: n }, (_, i) => ({ m: `KRW-${o}${i}`, at: at0 + i * MIN, k: 'c', o, g: [0, g], ...ex }));
const stats = (o = {}) => ({ o: { n: { n: 300, m: -0.35 }, y: { n: 0, m: null }, j: { n: 0, m: null }, s: { n: 0, m: null }, ...o }, sw: { n: 0, m: null, bn: 0, bm: null } });

test('🪑 출처 고르기: n 30↑ · 보통보다 0.15%p↑ · 평균 높은 순 · 보통 n 30 미만이면 없음', () => {
  assert.deepEqual(Q.sqSources(stats({ y: { n: 40, m: 0.1 }, j: { n: 50, m: -0.1 }, s: { n: 31, m: -0.25 } })).map(x => x.k), ['y', 'j'], 's 는 0.10%p 만 나음');
  assert.deepEqual(Q.sqSources(stats({ y: { n: 29, m: 0.5 } })), [], 'n 29 → 아직');
  assert.deepEqual(Q.sqSources(stats({ y: { n: 40, m: -0.2 } })).map(x => x.k), ['y'], '딱 0.15%p');
  assert.deepEqual(Q.sqSources({ o: { n: { n: 20, m: -0.35 }, y: { n: 40, m: 0.5 } } }), [], '보통 표본 적음');
});

test('🪑 자리 바꾸기: 더 나은 출처 후보로 · 보통 자리 1개 남김 · 자리 수 그대로 · 거르기 (스테이블·호가·얇은·기준·보유/쉬는 코인) · 한 줄 말', () => {
  reset();
  const a = P('A'), b = P('B'), c = P('C'), d = P('D', { focus: 1 });
  const j1 = P('J1', { sgInj: 1 }), y1 = P('Y1'), s1 = P('S1', { sim: { near: true } }), y2 = P('Y2');
  const st = P('USDT', { sgInj: 1 }), wide = P('W', { sgInj: 1, book: { spreadPct: 0.8 } }), thin = P('T', { sgInj: 1, thin: 1 }), low = P('L', { sgInj: 1 }), held = P('H', { sgInj: 1 });
  const all = [a, b, c, d, j1, y1, s1, y2, st, wide, thin, low, held], sub = [a, b, c, d];
  const code = { A: 5, B: 1, C: 3, D: 9, J1: 2, Y1: 4, S1: 6, Y2: 1, USDT: 9, W: 9, T: 9, L: 9, H: 9 };
  const rows = all.map(p => ({ p, code: code[p.name], best0: p === low ? 0.2 : 2 }));
  const hot = m => (['KRW-Y1', 'KRW-Y2'].includes(m) ? 'sig' : '');
  const skip = m => m === 'KRW-H';
  const S0 = stats({ y: { n: 40, m: 0.05 }, j: { n: 60, m: 0.3 }, s: { n: 10, m: 1 } });
  const M0 = { old: sub.map(p => p.market), alt: sub.map(p => p.market), live: 0, o: { 'KRW-A': 'n', 'KRW-B': 'n', 'KRW-C': 'n', 'KRW-D': 'n' } };
  const r = Q.sqSwap({ cfg: cfg0(), all, sub, rows, min: 1, M: M0, hot, skip, stats: S0, ph: 'live' });
  assert.equal(r.sub.length, 4, '자리 수 그대로');
  assert.deepEqual(r.ins.map(x => [x.out.name, x.k, x.p.name]), [['B', 'j', 'J1'], ['C', 'y', 'Y1']], '보통 자리 약한 순 B(1)·C(3) → 💪 (+0.30) 먼저 · 그다음 🎯 (+0.05) 코드 높은 Y1 · 시완 n 10 은 안 씀');
  assert.deepEqual(r.sub.map(p => p.name), ['A', 'J1', 'Y1', 'D'], 'A 는 대조군으로 남음 · 🎯 부른 D 안 뺌');
  assert.equal(r.say, '🪑 보통 자리 B → 💪 강한 코인 J1 (보통 −0.35% · 💪 강한 코인 +0.30%) · 보통 자리 C → 🎯 유진 신호 Y1 (보통 −0.35% · 🎯 유진 신호 +0.05%)');
  assert.ok(!r.ins.some(x => ['USDT', 'W', 'T', 'L', 'H'].includes(x.p.name)), '스테이블·호가 넓음·얇음·기준 못 닿음·보유/쉬는 코인 안 씀');
  // 꼬리표: 💪 sgM o·q → sgBook 'c' 줄 o·q (💪 되돌림 lv 에는 안 셈)
  Q.sqTag(M0, r.ins, NOW);
  assert.deepEqual(M0.old, ['KRW-A', 'KRW-J1', 'KRW-Y1', 'KRW-D']); assert.equal(M0.o['KRW-J1'], 'j'); assert.equal(M0.q['KRW-Y1'], 'y'); assert.equal(Q.sqToday(NOW), 2);
  const picks = all.map(p => ({ ...p, ticker: { price: 100 } }));
  const sgR = sgMeetRows({ board: [] }, { picks, sgM: { ...M0, live: 1, alt: [...M0.old] } }, null, cfg0(), NOW);
  const rJ = sgR.find(x => x.m === 'KRW-J1' && x.k === 'c'), rA = sgR.find(x => x.m === 'KRW-A' && x.k === 'c');
  assert.equal(rJ.o, 'j'); assert.equal(rJ.q, 'j'); assert.equal(rJ.lv, undefined, '바꾼 자리는 💪 되돌림에 안 셈'); assert.equal(rA.q, undefined);
  // 보통 자리가 1개뿐이면 그대로 · 출처 없음 · 끔
  const one = { ...M0, o: { 'KRW-A': 'n', 'KRW-B': 'j', 'KRW-C': 'u', 'KRW-D': 'n' } };
  assert.equal(Q.sqSwap({ cfg: cfg0(), all, sub, rows, min: 1, M: one, hot, skip, stats: S0, ph: 'live' }), null, '보통 자리 1개 → 대조군');
  assert.equal(Q.sqSwap({ cfg: cfg0(), all, sub, rows, min: 1, M: M0, hot, skip, stats: stats(), ph: 'live' }), null, '나은 출처 없음 → 보통 그대로');
  assert.equal(Q.sqSwap({ cfg: cfg0({ seatSwap: 'off' }), all, sub, rows, min: 1, M: M0, hot, skip, stats: S0 }), null, '⚙ 끔');
  assert.equal(Q.sqSwap({ cfg: cfg0(), all, sub, rows, min: 1, M: M0, hot, skip, stats: stats({ j: { n: 29, m: 1 } }), ph: 'live' }), null, 'n < 30 → 보통 그대로');
  assert.deepEqual([...Q.SQ_STABLE].sort(), [...STABLE].sort(), 'market.js STABLE 과 같음');
  assert.equal(Q.SQ.yjMax, M.M3.yjMax);
});

test('🪑 셈은 앞을 안 봄: 회의 뒤 60분 안 줄 · 채점 안 된 줄 · 7일 넘은 줄은 안 셈 · 시완 장면 = 쪼개 보기 자리 길 nr', () => {
  const sg = [...rowsOf('n', 30, -0.4), ...rowsOf('j', 30, 0.2), ...rowsOf('j', 10, -5, NOW - 30 * MIN), ...rowsOf('y', 5, 1, NOW - 8 * DAY), { m: 'KRW-Z', at: NOW - 3 * 3600e3, k: 'c', o: 'n' }];
  const ss = rowsOf('n', 30, 0).slice(0, 3).map(r => ({ m: r.m, at: r.at + 20e3, w: 'nr' }));
  const c = Q.sqCalc(sg, ss, NOW);
  assert.deepEqual(c.o.n, { n: 30, m: -0.4 }); assert.deepEqual(c.o.j, { n: 30, m: 0.2 }, '60분 안 줄(−5%)은 아직 모름'); assert.equal(c.o.y.n, 0, '7일 넘음');
  assert.deepEqual(c.o.s, { n: 3, m: -0.4 }, '시완 아깝게 보통 자리');
  // 🎯·💪 줄이 시완 아깝게여도 그 출처에만 셈 (두 번 안 셈)
  const ssJ = rowsOf('j', 30, 0.2).slice(0, 4).map(r => ({ m: r.m, at: r.at, w: 'nr' }));
  assert.equal(Q.sqCalc(sg, ssJ, NOW).o.s.n, 0, '💪 줄은 시완에 안 셈');
  // 같은 코인 60분 안 두 줄 → 앞 줄만 (🔬 쪼개 보기와 같게)
  assert.equal(Q.sqCalc([{ m: 'KRW-X', at: NOW - DAY, k: 'c', o: 'n', g: [0, 1] }, { m: 'KRW-X', at: NOW - DAY + 10 * MIN, k: 'c', o: 'n', g: [0, 1] }], [], NOW).o.n.n, 1);
});

test('🪑 자동 끔: 바꾼 자리 최근 40건(20건↑)이 같은 기간 보통보다 나쁘면 3일 끔 → 끝나면 다시 실전 (그 뒤만 셈)', () => {
  reset();
  const base = rowsOf('n', 40, -0.3, NOW - 3 * DAY);
  const bad = rowsOf('y', 25, -0.6, NOW - 3 * DAY + 5 * MIN, { q: 'y' });
  let c = Q.sqCalc([...base, ...bad], [], NOW);
  assert.equal(c.sw.n, 25); assert.equal(c.sw.m, -0.6); assert.ok(c.sw.bn >= 5); assert.equal(c.sw.bm, -0.3);
  const few = Q.sqCalc([...base, ...bad.slice(0, 19)], [], NOW);
  assert.equal(Q.sqGo(cfg0(), NOW, { stats: few }).ph, 'live', '19건 → 아직 안 봄');
  const g = Q.sqGo(cfg0(), NOW, { stats: c });
  assert.equal(g.ph, 'rest'); assert.match(g.say, /^↩ 🪑 보통 자리 바꾸기: 바꾼 자리 최근 25건 60분 뒤 −0\.60% < 같은 기간 보통 −0\.30% → 3일 끔/);
  assert.equal(Q.sqPhase(cfg0(), NOW + DAY), 'rest'); assert.equal(Q.sqUncap(cfg0(), NOW + DAY), false, '끈 동안 유진 신호 자리 한도 그대로');
  assert.equal(Q.sqSwap({ cfg: cfg0(), now: NOW + DAY, all: [P('A'), P('B'), P('C')], sub: [P('A'), P('B')], stats: c }), null, '끈 동안 바꾸지 않음');
  const back = Q.sqGo(cfg0(), NOW + 3 * DAY + MIN, { stats: c });
  assert.equal(back.ph, 'live'); assert.match(back.say, /3일 끔 끝 → 다시 실전/);
  assert.equal(Q.sqState().from, NOW + 3 * DAY, '그 뒤 줄만 셈');
  c = Q.sqCalc([...base, ...bad], [], NOW + 3 * DAY + 2 * MIN, Q.sqState().from); assert.equal(c.sw.n, 0);
  // 좋은 바꾼 자리는 그대로
  reset(); const good = rowsOf('y', 25, 0.4, NOW - 3 * DAY + 5 * MIN, { q: 'y' });
  assert.equal(Q.sqGo(cfg0(), NOW, { stats: Q.sqCalc([...base, ...good], [], NOW) }).ph, 'live');
});

test('🪑 🎯 유진 신호 자리 한도: 실전이면 1~2개 한도 없음 (보통 자리 1개 남김 · 3번째부터 바꾼 자리 q) · 끔이면 2개', () => {
  reset();
  const ps = ['A', 'B', 'C', 'D', 'E'].map(n => P(n)), ys = ['Y1', 'Y2', 'Y3', 'Y4'].map(n => P(n));
  const all = [...ps, ...ys], sub = [...ps], rows = all.map((p, i) => ({ p, code: i, best0: 2 })), hot = m => (/Y/.test(m) ? 'sig' : '');
  // 🎯 가 아직 증명 안 된 출처면 예전 1~2개 (한도는 🎯 가 보통보다 0.15%p↑ · n 30↑ 일 때만 없앰)
  assert.equal(M.yjSeats({ cfg: cfg0(), all, sub, rows, min: 1, hot }).ins.length, 2, '🎯 증명 전 → 2개');
  const T = Date.now() - DAY;
  S.save('sgBook', { rows: [...rowsOf('n', 30, -0.4, T), ...rowsOf('y', 30, 0.1, T + 30e3)] }); Q.sqReset();
  const on = M.yjSeats({ cfg: cfg0(), all, sub, rows, min: 1, hot });
  assert.equal(on.ins.length, 4); assert.equal(on.sub.filter(p => !/Y/.test(p.name)).length, 1, '보통 자리 1개 남김');
  const off = M.yjSeats({ cfg: cfg0({ seatSwap: 'off' }), all, sub, rows, min: 1, hot });
  assert.equal(off.ins.length, 2, '끔 → 예전 1~2개');
  // 출신 꼬리표가 있으면 진짜 보통('n') 자리 1개를 남김 (🚪·📉 자리는 보통 아님) · 한도 없을 땐 보유·쉬는 코인 거름
  const MO = { o: { 'KRW-A': 'u', 'KRW-B': 'b', 'KRW-C': 'n', 'KRW-D': 'n', 'KRW-E': 'n' } };
  const MO2 = { o: { ...MO.o, 'KRW-E': 'u' } }; // 보통은 C·D 둘뿐
  const on2 = M.yjSeats({ cfg: cfg0(), all, sub, rows, min: 1, hot, M: MO2 });
  assert.equal(on2.ins.length, 4); assert.equal(on2.sub.filter(p => MO2.o[p.market] === 'n').length, 1, '보통(n) 자리 1개 남김 (🚪·📉 자리가 대신 빠짐)');
  const on3 = M.yjSeats({ cfg: cfg0(), all, sub, rows, min: 1, hot, M: MO, skip: m => m === 'KRW-Y4' });
  assert.equal(on3.ins.length, 3); assert.ok(!on3.ins.some(x => x.p.name === 'Y4'), '쉬는 코인 안 씀');
  const MM = { old: sub.map(p => p.market), alt: [], live: 0 };
  assert.equal(Q.sqMarkY(MM, on.ins, NOW), 2); assert.deepEqual(Object.keys(MM.q).sort(), [on.ins[2].p.market, on.ins[3].p.market].sort());
  assert.equal(Q.sqMarkY(MM, off.ins, NOW), 0);
});

test('🪑 카드 줄 (🔬 쪼개 보기) · 서버 → 폰 작게 · 설정 네 곳 · 💾 · 📋 · 연결', () => {
  reset();
  S.save(Q.SQ.st, { d: { '2026-12-28': 3 } });
  const sq = Q.sqSum(NOW, [...rowsOf('n', 10, -0.35, NOW - DAY), ...rowsOf('y', 4, 0.2, NOW - DAY + 30e3, { q: 'y' })], [], cfg0());
  assert.deepEqual(sq, [0, 3, 4, 0.2, 9, -0.35], '보통은 첫 바꾼 자리 뒤 줄만 (같은 기간)');
  const v = SS.ssViewC(NOW, { sg: [], hb: [], ss: [] }); assert.ok(Array.isArray(v.sq), 'seatsplit 이 같이 셈');
  const w = SS.ssIn(SS.ssSlim({ ...v, sq }));
  assert.deepEqual(w.sq, [0, 3, 4, 0.2, 9, -0.35]);
  assert.equal(SS.ssSqLine(w.sq), '🪑 자리 바꿈 오늘 3 · 바꾼 자리 성적 4건 +0.20% vs 보통 9건 −0.35%');
  assert.match(SS.ssCardHtml(w), /🪑 자리 바꿈 오늘 3/);
  assert.equal(SS.SS_KO.o.s, '⏳ 시완 장면');
  // 설정
  assert.equal(S.DEFAULT_SETTINGS.seatSwap, 'live'); assert.equal(S.DEFAULT_SETTINGS.sqV1, 1);
  const f = U.FIELDS.seatSwap; assert.equal(f[0], 'proof'); assert.ok(f[1].length <= 24); assert.ok(f[2].length <= 40);
  assert.match(read('app/index.html'), /<select name="seatSwap"><option value="live">[^<]+<\/option><option value="off">[^<]+<\/option><\/select>/);
  const m = read('app/js/main.js');
  assert.match(m, /if \(f\.elements\.seatSwap\) f\.elements\.seatSwap\.value = c\.seatSwap === 'off' \? 'off' : 'live'/);
  assert.match(m, /if \(f\.elements\.seatSwap\) c\.seatSwap = f\.elements\.seatSwap\.value === 'off' \? 'off' : 'live'/);
  const ls = new Map(), store = { getItem: k => ls.get(k) ?? null, setItem: (k, v2) => ls.set(k, v2) };
  ls.set('pt.settings', JSON.stringify({ mode: 'dry' })); assert.equal(S.sqMigrate(store), true); assert.equal(JSON.parse(ls.get('pt.settings')).seatSwap, 'live'); assert.equal(S.sqMigrate(store), false, '한 번만');
  ls.set('pt.settings', JSON.stringify({ seatSwap: 'off' })); S.sqMigrate(store); assert.equal(JSON.parse(ls.get('pt.settings')).seatSwap, 'off', '직접 고른 값 그대로');
  assert.match(read('app/js/backup.js'), /if \(!\(o\.sqV1 >= 1\)\) sqFixS\(o\)/);
  assert.ok(B.LEVER_KEYS.includes('seatSwapSt'));
  const ln = PB.pbLanes().find(l => l.id === 'seatSwap'); assert.equal(ln.set, 'seatSwap');
  assert.equal(ln.state({ cfg: cfg0(), now: NOW }), 'live'); assert.equal(ln.state({ cfg: cfg0({ seatSwap: 'off' }), now: NOW }), 'off');
  assert.match(read('app/sw.js'), /'js\/seatq\.js'/);
  assert.match(read('app/README.md'), /\n## v228\.\d+ 🪑 보통 AI 자리 → 증명된 출처로 · ✋ bePlus 끔\n/);
  assert.doesNotMatch(read('app/js/seatq.js'), /claude|opus|sonnet|haiku|fable/i);
  assert.match(read('app/js/simpass.js'), /import\('\.\/seatq\.js'\)\.then\(m => m\.sqInstall\(Engine\)\)/);
  assert.match(read('app/js/agents.js'), /const q = sqSwap\(\{ cfg: ctx\.cfg, all, sub, rows: kPreRows, min: kPreMin, M: ctx\.snap\.sgM, hot: ctx\.yjHot, skip: ctx\.sqSkip \}\)/);
  for (const f2 of ['app/js/engine.js', 'app/js/broker.js', 'app/js/notify.js', 'app/js/exitx.js', 'app/js/labhr.js']) assert.ok(!/seatq|seatSwap|beOffV1|beOffFixS/.test(read(f2)), f2);
  assert.match(read('app/js/engine.js').trimEnd(), /installSp\(Engine\);$/);
  // 메모리: 새 타이머·폴러 없음
  assert.doesNotMatch(read('app/js/seatq.js'), /setInterval|setTimeout/);
});

test('🪑 엔진 연결: 회의 자료에 빼야 하는 코인 (보유·작전·매수 중·업비트 막힘)', async () => {
  class E { constructor() { this.cfg = { protect: false }; this.st = { positions: [{ market: 'KRW-H' }], pending: { market: 'KRW-P' }, waits: [{ market: 'KRW-W' }], upBlock: { 'KRW-U': Date.now() + MIN } }; } meetCtx() { return { a: 1 }; } }
  await Q.sqInstall(E);
  const ctx = new E().meetCtx();
  assert.equal(ctx.a, 1);
  for (const m of ['KRW-H', 'KRW-P', 'KRW-W', 'KRW-U']) assert.equal(ctx.sqSkip(m), true, m);
  assert.equal(ctx.sqSkip('KRW-OK'), false);
});

test('✋ bePlus 끔: 기본 끔 · 한 번 옮기기로 저장된 켬도 끔 · 다시 켜면 그대로 · 💾 · 📋 증명 실패 표시', () => {
  assert.equal(S.DEFAULT_SETTINGS.bePlus, false); assert.equal(S.DEFAULT_SETTINGS.beOffV1, 1);
  const ls = new Map(), store = { getItem: k => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v) };
  ls.set('pt.settings', JSON.stringify({ mode: 'dry', bePlus: true }));
  assert.equal(S.beOffMigrate(store), true); let v = JSON.parse(ls.get('pt.settings')); assert.equal(v.bePlus, false); assert.equal(v.beOffV1, 1);
  v.bePlus = true; ls.set('pt.settings', JSON.stringify(v)); // 대표님이 ⚙ 에서 다시 켬
  assert.equal(S.beOffMigrate(store), false, '한 번만'); assert.equal(JSON.parse(ls.get('pt.settings')).bePlus, true, '다시 켠 값 그대로');
  assert.deepEqual(S.beOffFixS({ bePlus: true }), { bePlus: false, beOffV1: 1 });
  assert.match(read('app/js/backup.js'), /if \(!\(o\.beOffV1 >= 1\)\) beOffFixS\(o\)/);
  const ln = PB.pbLanes().find(l => l.id === 'bePlus');
  assert.equal(ln.offKo, '✋ 꺼짐 (증명 실패)'); assert.equal(ln.state({ cfg: cfg0(), now: NOW }), 'off'); assert.notEqual(ln.state({ cfg: cfg0({ bePlus: true }), now: NOW }), 'off', '다시 켤 수 있음');
  const html = PB.pbHtml({ at: NOW, p: [['bePlus', 'o', 3, 15, 0, 0, 0, null, null, null, null, null]], s: { o: [] } }, NOW);
  assert.match(html, /✋ 꺼짐 \(증명 실패\)/);
  assert.match(PB.pbHtml({ at: NOW, p: [], s: { o: ['bePlus'] } }, NOW), /🛟 본전 보호 BE\+ ✋ 꺼짐 \(증명 실패\)/);
  assert.match(read('app/index.html'), /<select name="bePlus">/, '설정 칸은 그대로');
  // BE+ 를 꺼도 본전 시점 고르기(beTune)는 엄격한 확인 그대로 (끔이 다른 길을 느슨하게 하지 않음)
  assert.match(read('app/js/entry.js'), /beTuneFor = cfg => \{ const b = beTune\(undefined, \{ hold: true \}\)/);
});
