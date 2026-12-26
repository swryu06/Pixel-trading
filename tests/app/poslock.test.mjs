// 🔒 v228.66 보유 이익 잠금 (대표님: "이럴때 손절선올려서 승률 지켰으면해")
//  니어프로토콜 화면(17:40): 진입 3,011 · 손절 2,993 · 목표 3,063 · 지금 3,035 · 53분/60분 · 손절선 그대로
//  a 본전 보호 · b 목표 70% 넘으면 최고 수익 절반 · c 막판 본전 · 올리기만 · 지금 값 − 1호가 − 0.05% 위로는 안 올림
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const R = await import('../../app/js/risk.js');
const P = await import('../../app/js/poslock.js');
const SH = await import('../../app/js/srvhost.js');
const VW = await import('../../app/js/viewer.js');
const DS = await import('../../app/js/dash.js');
const B = await import('../../app/js/backup.js');
const U = await import('../../app/js/settingsui.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const CFG = { feePct: 0.04, slippagePct: 0.05, partialTakePct: 50, timeStopMin: 60, mode: 'live', posLock: 'on' };
const T0 = Date.parse('2026-12-26T07:47:00Z'), PH = { phase: 'trade' }, M = n => T0 + n * 60e3;
const BE = 3011 * (1 + R.roundTripPct(CFG) / 100); // 3,016.42 (본전 + 왕복 비용)
const near = o => ({ id: 'near1', market: 'KRW-NEAR', name: '니어프로토콜', via: 'meet', mode: 'live', scalp: true, entry: 3011, stop: 2993, initStop: 2993, target: 3063, openedAt: T0, qty: 10, cost: 30110, ...o });
const reset = () => { mem.clear(); R.PLX.x = R.PL.x; R.PLX.y = R.PL.y; R.PLX.b = 'on'; R.PLX.c = 'on'; };

test('니어프로토콜 그대로 다시 걷기: 예전 규칙만으로도 3,035 면 손절선이 올라감 → 화면의 2,993 은 폰 카드가 서버 보유를 모르고 그린 것 (원인)', () => {
  reset();
  // 예전 규칙만 (잠금 끔): ⚡ 스캘핑 20분 점검 통과 → 추적 · 스윙 → 1R(3,029) 본전 → 어느 길이든 3,035 면 2,993 이 아님
  for (const v of [{ scalp: true }, { scalp: false }]) {
    const pos = near(v), off = { ...CFG, posLock: 'off' };
    for (const [m, px] of [[1, 3005], [10, 3000], [20, 3012], [30, 3020], [45, 3030], [53, 3035]]) { pos.maxPx = Math.max(pos.maxPx || 0, px); assert.ok(['', 'trail'].includes(R.checkExit(pos, px, PH, off, M(m)))); }
    assert.ok(pos.stop >= BE - 1e-6, `${v.scalp ? '스캘핑' : '스윙'}: 손절선 ${pos.stop}`);
  }
  // 폰(서버 보기) 카드: 예전 toPos 는 scalp 없음 · 처음 손절선 = 지금 손절선 → 스윙 문구 "⏱ 60분 넘어 0.5R(3,020원)" (서버가 실제로 쓰는 규칙과 다름)
  const srv = near({ initStop: 2980, maxMin: 60 }); // 서버 보유: 처음 손절선이 더 넓으면 1R = 3,042 (3,035 는 아직 1R 아님)
  const old = VW.toPos({ m: 'KRW-NEAR', n: '니어프로토콜', q: 10, e: 3011, s: 2993, tg: 3063, o: T0 });
  assert.equal(old.initStop, 2993); assert.equal(!!old.scalp, false);
  assert.match(DS.holdView(old, 3035, CFG, M(53)).rule, /60분 넘어 0\.5R\(3,020원\)/, '예전 폰 카드 = 스윙 문구 (서버와 다름)');
  // 고침: posOf → toPos 가 ⚡ · 처음 손절선 · 보유 한도 · 점검 · 잠금을 같이 넘김
  const now = VW.toPos(SH.posOf(srv));
  assert.equal(now.scalp, true); assert.equal(now.initStop, 2980); assert.equal(now.maxMin, 60);
  assert.doesNotMatch(DS.holdView(now, 3035, CFG, M(53)).rule, /0\.5R/, '서버와 같은 ⚡ 규칙 문구');
  // 이 서버 보유는 1R(3,042)·BE+ 전이라 예전 규칙으론 본전이 아직 → 🔒 c 막판 본전이 53분에 잠금
  const live = near({ initStop: 2980, scalp: false });
  assert.equal(R.checkExit(live, 3035, PH, { ...CFG, posLock: 'off' }, M(53)), '', '예전 규칙: 그대로 (2,993)');
  assert.equal(live.stop, 2993);
  assert.equal(R.checkExit(live, 3035, PH, CFG, M(53)), 'trail', '🔒 손절선만 올림 (팔지 않음)');
  assert.ok(Math.abs(live.stop - BE) < 1e-6, `막판 본전 ${live.stop}`); assert.equal(live.pl.k, 'c'); assert.equal(live.pl.only, 1);
  assert.equal(R.plNote(live, CFG), '🔒 막판 본전');
  assert.ok(live.stop < 3035 * (1 - R.PL.bufPct / 100) - 1, '지금 값 − 1호가 − 버퍼 밑');
});

test('a 본전 보호: 최고가 ≥ 산 값 + max(1R, 비용 × 2.5) → 본전선 · 내리지 않음 · 지금 값이 본전 + 버퍼 밑이면 기다림', () => {
  reset();
  const pos = near({ scalp: false, initStop: 2980, timeStopMin: 0 }), cfg = { ...CFG, timeStopMin: 0 }; // R 31 → 3,042
  assert.equal(R.checkExit(pos, 3040, PH, cfg, M(5)), ''); assert.equal(pos.stop, 2993);
  pos.maxPx = 3043; // 실시간으로 1R 넘음 · 지금은 3,040
  assert.equal(R.checkExit(pos, 3040, PH, cfg, M(6)), 'trail'); assert.ok(Math.abs(pos.stop - BE) < 1e-6); assert.equal(pos.pl.k, 'a');
  assert.equal(R.plNote(pos, cfg), '🔒 본전 보호');
  const s = pos.stop; assert.equal(R.checkExit(pos, 3030, PH, cfg, M(7)), ''); assert.equal(pos.stop, s, '내리지 않음');
  // 비용 × 2.5 가 1R 보다 크면 그쪽 (R 아주 좁음)
  const tight = near({ scalp: false, initStop: 3008, target: 3100, maxPx: 3020 }); // 1R 3,014 · 비용 2.5배 3,024.6
  assert.equal(R.plLevels(tight, 3020, cfg, M(5)).a, 0, '비용 2.5배 전엔 안 올림'); tight.maxPx = 3025; assert.ok(R.plLevels(tight, 3025, cfg, M(5)).a > 0);
  const dip = near({ scalp: false, initStop: 2980, maxPx: 3050 }); // 최고가는 넘었지만 지금 3,017 → 본전 + 버퍼 아래
  assert.equal(R.plStep(dip, 3017, cfg, M(5)), false, '걸자마자 팔리지 않게 기다림'); assert.equal(dip.stop, 2993);
});

test('b 목표 잠금: 목표까지 70% 넘으면 최고 수익 50% (본전 밑 아님) · 최고가 따라 올라감 · 내리지 않음 · 지금 값 − 버퍼 위로 안 올림', () => {
  reset();
  const cfg = { ...CFG, timeStopMin: 0 }, pos = near({ scalp: false, initStop: 2970 }); // R 41 → 1R 3,052 · 70% = 3,047.4
  pos.maxPx = 3048; assert.equal(R.checkExit(pos, 3048, PH, cfg, M(10)), 'trail');
  assert.equal(pos.pl.k, 'b'); assert.ok(Math.abs(pos.stop - Math.max(BE, 3011 + 0.5 * 37)) < 1e-6, `${pos.stop}`);
  assert.match(R.plNote(pos, cfg), /^🔒 이익 잠금 \+0\.4\d% \(목표 70% 넘음\)$/);
  pos.maxPx = 3060; R.checkExit(pos, 3060, PH, cfg, M(11)); assert.ok(Math.abs(pos.stop - (3011 + 0.5 * 49)) < 1e-6, '따라 올라감');
  const s = pos.stop; pos.maxPx = 3060; R.checkExit(pos, 3040, PH, cfg, M(12)); assert.equal(pos.stop, s, '내려가도 그대로');
  // 지금 값이 잠금선 바로 위면 지금 값 − 1호가 − 0.05% 까지만
  const q = near({ scalp: false, initStop: 2970, maxPx: 3062 }); R.checkExit(q, 3037, PH, cfg, M(10));
  assert.ok(q.stop <= 3037 * (1 - 0.0005) - 1 + 1e-9 && q.stop > BE, `${q.stop}`);
});

test('c 막판 본전: 시간 한도 10분 전부터 수익 ≥ 왕복 비용일 때만 · 스캘핑은 보유 한도 · 스윙은 시간 손절', () => {
  reset();
  const sw = () => near({ scalp: false, initStop: 2960 }); // 1R 멀리
  let p = sw(); assert.equal(R.checkExit(p, 3020, PH, CFG, M(49)), ''); assert.equal(p.stop, 2993, '49분 아직');
  p = sw(); assert.equal(R.checkExit(p, 3020, PH, CFG, M(50)), 'trail'); assert.ok(Math.abs(p.stop - BE) < 1e-6);
  p = sw(); assert.equal(R.checkExit(p, 3015, PH, CFG, M(55)), ''); assert.equal(p.stop, 2993, '수익 < 비용이면 안 함');
  const sc = near({ scalp: true, maxMin: 90, checked: true, peak: 3020, trailPct: 0.8 }); // 90분 보유 → 80분부터
  R.checkExit(sc, 3020, PH, CFG, M(70)); const s70 = sc.stop; assert.ok(!sc.pl?.kc);
  R.checkExit(sc, 3022, PH, CFG, M(81)); assert.ok(sc.pl?.kc && sc.stop >= BE - 1e-6 && sc.stop >= s70);
  assert.equal(R.plLimit(near({ scalp: true }), CFG), 60);
});

test('뺄 보유 · 끔 · 그림자 · 다른 장치가 올린 선과 큰 쪽 · 팔 이유가 있으면 안 건드림', () => {
  reset();
  const run = (o, cfg = CFG) => { const p = near({ scalp: false, initStop: 2960, maxPx: 3060, ...o }); R.checkExit(p, 3055, PH, cfg, M(55)); return p; };
  for (const o of [{ via: 'desk', dk: { s: 1 } }, { mode: 'hand' }, { grid: { sell: 3100 } }, { big4: { tp: 2 } }, { own: 1 }, { tp3: { own: 1, t1: 2, t2: 3, n: 3, s: 0 } }, { dk: { hot: 1 } }, { via: 'sqzh', sqh: { maxMin: 120 } }]) assert.equal(run(o).pl, undefined, JSON.stringify(o));
  assert.equal(run({}, { ...CFG, posLock: 'off' }).stop, 2993, '끔');
  assert.equal(run({}, { ...CFG }).pl.k, 'b', '켬');
  const sh = run({}, { ...CFG, posLock: 'shadow' }); assert.equal(sh.stop, 2993, '그림자: 손절선 그대로'); assert.ok(sh.pl.sh.b.s > BE && sh.pl.sh.c.s > 2993);
  R.PLX.b = 'shadow'; const bs = run({}); assert.equal(bs.pl.k, 'c', '목표 잠금만 그림자 → 막판 본전은 실전'); assert.ok(bs.pl.sh.b); R.PLX.b = 'on';
  const hi = run({ stop: 3045 }); assert.equal(hi.stop, 3045, '지훈·벽이 더 올렸으면 그대로'); assert.equal(hi.pl, undefined);
  const tg = near({ scalp: false, initStop: 2960 }); assert.equal(R.checkExit(tg, 3063, PH, CFG, M(55)), 'partial', '목표가 = 예전 그대로'); assert.equal(tg.pl, undefined);
  const st = near({ scalp: false }); assert.equal(R.checkExit(st, 2990, PH, CFG, M(55)), 'stop', '손절 = 예전 그대로');
});

test('채점: 1분봉 걷기 · 실전 줄 (잠금 − 안 잠금) · 9칸 그림자 · 30건↑ t > 1 일 때만 바꿈 · 최근 20번 합 < 0 → 3일 그림자', () => {
  reset();
  const bars = []; let px = 3011;
  for (let i = 0; i < 60; i++) { const up = i < 30 ? 1.6 : -2.2; const o = px; px += up; bars.push({ t: T0 + i * 60e3, o, h: Math.max(o, px) + 0.5, l: Math.min(o, px) - 0.5, c: px }); }
  const it = { pid: 'p', m: 'KRW-NEAR', e: 3011, x: 3040, q: 10, o: T0, c: M(45), end: M(60), lim: 60, tg: 3063, s0: 2993, be: BE, rt: 0.18, lk: { base: 2993, t1: M(25), ka: 0, kb: 1, kc: 0, n: 3, s: 3040, x: 0.7, y: 0.5 } };
  const g = P.plGrade(it, bars, M(70));
  assert.ok(g.row && g.row.live && g.row.kb === 1); assert.ok(g.row.dp > 0, `잠금이 지킨 % ${g.row.dp}`); assert.equal(g.row.krw, Math.round((3040 - P.plWalk(bars, { e: 3011, tg: 3063, end: M(60), be: BE, rt: 0.18, s0: 2993, from: M(25), stop: 2993, lock: null }).px) * 10));
  assert.equal(Object.keys(g.grid.g).length, 9);
  assert.equal(P.plGrade(it, bars.slice(5), M(70)).drop, '봉 모자람');
  // 칸 고르기: 29건 → 그대로 · 30건 + 0.8,0.3 이 늘 낫다 → 바꿈 (흩어짐 있게)
  const row = i => ({ g: Object.fromEntries(P.PLK.xs.flatMap(x => P.PLK.ys.map(y => [P.cellOf(x, y), x === 0.8 && y === 0.3 ? 0.3 + (i % 3) * 0.05 : 0]))) });
  assert.equal(P.plPick(Array.from({ length: 29 }, (_, i) => row(i))).best, undefined);
  const pk = P.plPick(Array.from({ length: 30 }, (_, i) => row(i)));
  assert.deepEqual([pk.best.x, pk.best.y], [0.8, 0.3]); assert.ok(pk.best.ms < 0.35 && pk.best.t > 1, '줄인 평균');
  const noisy = P.plPick(Array.from({ length: 30 }, (_, i) => ({ g: { ...row(i).g, '0.8,0.3': i % 2 ? 1 : -0.9 } })));
  assert.equal(noisy.best, undefined, 't ≤ 1 이면 안 바꿈');
  // 되돌림
  const v = { q: [], grid: [], off: {}, best: null, rows: Array.from({ length: 20 }, (_, i) => ({ at: M(i), live: 1, kb: i % 2, kc: i % 2 ? 0 : 1, dp: i % 2 ? -0.2 : 0.1 })) };
  const out = P.plRevert(v, M(100));
  assert.deepEqual(out.map(o => o.p), ['b']); assert.ok(v.off.b > M(100) + 2.9 * 86400e3 && !v.off.c);
  assert.deepEqual(P.plRevert(v, M(101)), [], '같은 증거로 두 번 안 함');
  assert.deepEqual(P.plRevert({ ...v, off: {}, rows: v.rows.slice(1) }, M(100)), [], '20번 모자람');
  P.plSave(v); const sy = P.plSync(CFG, M(100)); assert.equal(sy.b, 'shadow'); assert.equal(sy.c, 'on');
  assert.equal(P.plSync(CFG, M(100) + 3.1 * 86400e3).b, 'on', '3일 뒤 다시 실전');
  reset();
});

test('엔진 고리: 잠금만 올린 trail → 🔒 한 줄 · 예전 본전 말·beDone 없음 · 판 뒤 채점 줄 · 오늘 수 · 📋 한 줄 (서버 → 폰 같은 글)', async () => {
  reset();
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', feePct: 0.04, slippagePct: 0.05, timeStopMin: 60, partialTakePct: 50 });
  assert.equal(e.cfg.posLock, 'on', '기본 켬');
  assert.equal(P.plInstall(e), true); assert.equal(P.plInstall(e), false, '한 번만');
  e.save = () => {};
  const pos = near({ scalp: false, initStop: 2980, openedAt: Date.now() - 53 * 60e3 });
  e.st.positions = [pos];
  const why = R.checkExit(pos, 3035, PH, e.cfg);
  assert.equal(why, 'trail');
  await e.exitAct(pos, why, 3035, {});
  assert.ok(said.some(t => /🔒 니어프로토콜 막판 본전/.test(t)), said.join('\n')); assert.ok(!said.some(t => /손절 폭만큼/.test(t)), '예전 본전 말 아님');
  assert.equal(pos.beDone, undefined); assert.equal(pos.pl.fresh, undefined); assert.equal(e.st.day.plN, 1);
  // 예전 규칙의 trail 은 예전 길 그대로
  const p2 = near({ scalp: false, openedAt: Date.now() - 5 * 60e3 }); e.st.positions.push(p2);
  assert.equal(R.checkExit(p2, 3035, PH, e.cfg), 'trail'); assert.equal(p2.pl?.only, undefined);
  await e.exitAct(p2, 'trail', 3035, {}); assert.ok(said.some(t => /손절 폭만큼/.test(t)));
  // 판 뒤: 일지 trade 에 pl · 채점 줄
  const trade = { exit: 3017, pct: 0.0 }; e.wallClose(pos, trade);
  assert.deepEqual(trade.pl, { k: 'c', n: 1, c: 1 }); assert.equal(P.plLoad().q.length, 1);
  const x = P.plSum(Date.now(), undefined, e.st.day); assert.equal(x.n, 1);
  const line = P.plLine(P.plIn(x), e.cfg); assert.match(line, /^🔒 보유 이익 잠금: 오늘 1번 · 지킨 금액 \+0원 · 최근 \d+번 합 \+0% · 목표 70% 넘으면 50% 지킴$/);
  // 서버 → 폰: 같은 숫자
  const sl = SH.stSlice(e, { now: Date.now() }); assert.deepEqual(VW.toPos(sl.pos[0]).pl, { k: 'c', s: pos.stop });
  assert.equal(sl.pk.n, 1); assert.equal(P.plLine(P.plIn(sl.pk), e.cfg), line);
  assert.equal(DS.holdView(VW.toPos(sl.pos[0]), 3035, e.cfg, Date.now()).rule.includes('🔒 막판 본전'), true, '폰 보유 카드 한 줄');
  assert.ok(P.plHtml(x, { posLock: 'shadow' }).includes('· 그림자'));
  reset();
});

test('설정 4곳 · 백업 · sw · 엔진·broker·서버 본문 그대로', () => {
  assert.equal(S.DEFAULTS?.posLock ?? S.settings().posLock, 'on');
  const row = U.ROWS?.posLock || read('app/js/settingsui.js').match(/posLock: \['safe', '([^']+)', '([^']+)'\]/).slice(1);
  assert.ok(row[0 + (row.length === 3 ? 1 : 0)].length <= 24 && row[1 + (row.length === 3 ? 1 : 0)].length <= 40);
  assert.match(read('app/index.html'), /<select name="posLock"><option value="on">[^<]+<\/option><option value="shadow">[^<]+<\/option><option value="off">/);
  const mn = read('app/js/main.js'); assert.ok(mn.includes("f.elements.posLock.value = ['on', 'shadow', 'off'].includes(c.posLock)") && mn.includes("c.posLock = ['on', 'shadow', 'off'].includes(f.elements.posLock.value)") && mn.includes('plInstall(engine)') && mn.includes('+ plBoard()'));
  assert.ok(B.LEVER_KEYS.includes('posLock'));
  assert.ok(read('app/sw.js').includes("'js/poslock.js'"));
  const d = execFileSync('git', ['diff', '--name-only', 'HEAD', '--', 'app/js/engine.js', 'app/js/broker.js', 'server'], { cwd: new URL('../../', import.meta.url) }).toString().trim();
  assert.equal(d, '', '엔진·broker·server 안 바꿈');
});

// ── v228.66 검사 고침 (회귀)
test('검사 1: ✂ 나머지 반·➕ 추가 매수로 평균이 바뀌면 예전 최고가로 잠그지 않음 (새 평균 뒤 최고가만)', () => {
  reset();
  const cfg = { ...CFG, timeStopMin: 0 };
  const pos = near({ scalp: false, entry: 3000, stop: 2982, initStop: 2982, target: 3060, maxPx: 3012 });
  assert.equal(R.checkExit(pos, 3010, PH, cfg, M(5)), ''); assert.equal(pos.stop, 2982); assert.equal(pos.plMx, 3012, '처음 봄: 엔진 최고가 그대로');
  pos.pl = { t1: M(4), base: 2982, k: 'a', cnt: 1, ka: 1 }; // (예전 잠금 기록이 있었다 치고)
  pos.entry = 2992.5; // ✂ 나머지 반 2,985 → 평균 2,992.5 (새 트리거 ≈ 3,006 · maxPx 3,012 는 예전 평균 때 것)
  assert.equal(R.checkExit(pos, 3001, PH, cfg, M(6)), '', '예전 최고가로 본전 잠금 안 함');
  assert.equal(pos.stop, 2982); assert.deepEqual(pos.pl, { cnt: 1 }, '잠금 기록 새로 (오늘 셈만 남김)'); assert.equal(pos.plMx, 3001);
  assert.equal(R.checkExit(pos, 3002.5, PH, cfg, M(7)), ''); assert.equal(pos.stop, 2982, 'maxPx 3,012 는 그대로여도 안 씀');
  pos.maxPx = 3013; assert.equal(R.plPeak(pos, 3002.8), 3013, '평균 바뀐 뒤 새 최고가는 씀');
  // 새 평균 뒤 진짜로 3,006 넘게 올랐다가 지금 3,002.8 (예전 1R 본전 3,003 전) → 🔒 본전 잠금
  assert.equal(R.checkExit(pos, 3002.8, PH, cfg, M(8)), 'trail'); assert.equal(pos.pl.k, 'a'); assert.ok(Math.abs(pos.stop - 2992.5 * (1 + R.roundTripPct(cfg) / 100)) < 1e-6);
});

test('검사 2: 채점의 "안 잠갔다면"은 예전 규칙(⚡ 20분 점검·추적 · 1R 본전 · 시간 정리)도 같이 걸음', () => {
  reset();
  const bars = []; let px = 3011;
  for (let i = 0; i < 60; i++) { const o = px; px += i < 24 ? 1.2 : -2; bars.push({ t: T0 + i * 60e3, o, h: Math.max(o, px) + 0.3, l: Math.min(o, px) - 0.3, c: px }); }
  const pos = near({ maxMin: 60 }), sn = R.plSnap(pos, 2993);
  assert.equal(sn.scalp, true); assert.equal(sn.stop, 2993); assert.equal(sn.pl, undefined);
  const base = { e: 3011, tg: 3063, end: M(60), be: BE, rt: 0.18, s0: 2993, from: M(10), stop: 2993, lock: null };
  const flat = P.plWalk(bars, base), real = P.plWalk(bars, { ...base, sn, cf: { feePct: 0.04, slippagePct: 0.05, timeStopMin: 60 } });
  assert.ok(real.px > flat.px + 20, `예전 규칙 추적이 먼저 팖: ${real.px} vs 손절선 그대로 ${flat.px}`); assert.equal(real.why, 'stop');
  assert.ok(real.px > 3020, `20분 점검 뒤 추적 손절 ${real.px}`);
  // 실전 줄: 같은 잠금 결과(3,030 에 팔림)라도 지킨 % 가 부풀지 않음
  const it = { pid: 'p', m: 'KRW-NEAR', e: 3011, x: 3030, q: 10, o: T0, c: M(40), end: M(60), lim: 60, tg: 3063, s0: 2993, be: BE, rt: 0.18, lk: { base: 2993, t1: M(10), ka: 1, kb: 0, kc: 0, n: 1, s: BE, x: 0.7, y: 0.5 } };
  const old = P.plGrade(it, bars, M(70)).row.dp, now = P.plGrade({ ...it, sn, cf: { feePct: 0.04, slippagePct: 0.05, timeStopMin: 60 } }, bars, M(70)).row.dp;
  assert.ok(now < old - 0.5, `지킨 % ${now} < 예전 셈 ${old}`);
  // 판 때 줄에 모습·설정이 붙음
  reset();
  const lp = near({ scalp: false, initStop: 2980 }); assert.equal(R.checkExit(lp, 3035, PH, CFG, M(53)), 'trail');
  assert.equal(lp.pl.sn.stop, 2993, '잠그기 직전 손절선'); assert.equal(lp.pl.sn.scalp, false);
  const q = P.plQueue(lp, { exit: 3017 }, CFG, M(56));
  assert.equal(q.sn.stop, 2993); assert.equal(q.s1.stop, 2980, '처음 산 때 모습 = 처음 손절선'); assert.equal(q.cf.timeStopMin, 60);
});

test('검사 3·4: 오늘 n번은 보유마다 한 번 · 그림자 a 는 a 를 켜고 걸음 · 몫마다 한 줄', async () => {
  reset();
  const said = [], e = { st: { day: {} }, cfg: CFG, ui: { say: (a, t) => said.push(t) }, save() {}, exitAct: async () => 'old', wallClose() {} };
  assert.equal(P.plInstall(e), true);
  const pos = near({ pl: { k: 'b', fresh: 1, only: 1 } });
  for (let i = 0; i < 3; i++) { pos.pl.fresh = 1; pos.pl.only = 1; await e.exitAct(pos, 'trail', 3050, {}); }
  assert.equal(e.st.day.plN, 1, '손절선을 세 번 올려도 한 보유');
  const p2 = near({ id: 'n2', pl: { k: 'a', fresh: 1 } }); // 예전 규칙도 trail → 예전 길이지만 셈은 함
  assert.equal(await e.exitAct(p2, 'trail', 3050, {}), 'old'); assert.equal(e.st.day.plN, 2);
  // 그림자 a·b
  const bars = []; let px = 3011;
  for (let i = 0; i < 60; i++) { const o = px; px += i < 25 ? 1.5 : -2.5; bars.push({ t: T0 + i * 60e3, o, h: Math.max(o, px) + 0.3, l: Math.min(o, px) - 0.3, c: px }); }
  const it = { pid: 'p', m: 'KRW-NEAR', e: 3011, x: 2993, q: 10, o: T0, c: M(45), end: M(60), lim: 60, tg: 3063, s0: 2993, be: BE, rt: 0.18, sh: { b: { s: 3030, t: M(18), b: 2993 }, a: { s: BE, t: M(14), b: 2993 } } };
  const g = P.plGrade(it, bars, M(70));
  assert.equal(g.rows.length, 2); const ra = g.rows.find(r => r.ka);
  assert.ok(ra && ra.dp > 0.4, `a 를 켜면 본전 근처에서 팖: ${ra?.dp}`); assert.ok(g.rows.find(r => r.kb));
});
