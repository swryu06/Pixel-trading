// 🔎 v228.x 후보 고르기 고침 (⚙ candFix) · 🛡 시완 장면 예측 거꾸로 구간 막기 (⚙ sceneGuard)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const J = await import('../../app/js/journal.js');
const C = await import('../../app/js/candscene.js');
const A = await import('../../app/js/agents.js');
const CC = await import('../../app/js/codecrew.js');
const IN = await import('../../app/js/instant.js');
const SP = await import('../../app/js/simpass.js');
const SU = await import('../../app/js/simup.js');
const B = await import('../../app/js/backup.js');
const PB = await import('../../app/js/proofboard.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

// 대표님 카드 비슷한 채점 줄: 칸마다 (예측 승률, 건수, 평균, 흩어짐) · anNet 은 비용 뺀 값
function rows(spec, t0 = Date.parse('2026-12-20T00:00:00Z')) {
  const out = []; let i = 0;
  for (const [p, n, m, sd, win] of spec) for (let k = 0; k < n; k++) { const z = ((k % 7) - 3) / 3; const v = +(m + sd * z).toFixed(3); out.push({ at: new Date(t0 + (i++) * 60e3).toISOString(), market: 'KRW-X' + (i % 9), anP: p, anNet: win != null ? (k < Math.round(n * win) ? Math.abs(v) + 0.01 : -Math.abs(v) - 0.01) : v }); }
  return out;
}
const OWNER = [[20, 547, -0.319, 0.5], [45, 37, -0.91, 0.6], [51, 14, -1.067, 0.6], [73, 2, 0.002, 0.1]];

test('🛡 장면 칸: 실제 평균 < 0 또는 실제 승률 < 예측 − 15%p 인 10건↑ 칸을 막음 · 2건 칸은 안 막음', () => {
  const G = C.sgBands(rows(OWNER));
  const by = Object.fromEntries(G.bands.map(b => [b.band, b]));
  assert.equal(by['0~40%'].blk, true); assert.equal(by['40~50%'].blk, true); assert.equal(by['50~60%'].blk, true); assert.equal(by['60~100%'].blk, false);
  assert.equal(by['40~50%'].inv, true, '40~50 는 아래 칸보다 뚜렷이 낮음 (t < −2 · 30건↑)');
  assert.equal(by['50~60%'].inv, false, '14건은 감점까지는 안 감');
  assert.equal(by['0~40%'].inv, false, '맨 아래 칸은 비교할 아래 칸이 없음');
  assert.equal(C.sgLine(G), '0~60%');
});

test('🛡 장면 칸: 낮은 칸이 플러스면 40~60% 만 막음 (카드 줄)', () => {
  const G = C.sgBands(rows([[20, 300, 0.2, 0.3, 0.6], [45, 37, -0.91, 0.6], [55, 14, -1.0, 0.6], [73, 2, 0.002, 0.1]]));
  assert.equal(C.sgLine(G), '40~60%');
  const v = C.csIn(C.csSum({}, Date.now(), { rows: [], G, st: {} }));
  assert.match(C.csCard(v), /🛡 거꾸로 구간 막음: 40~60%/);
  assert.ok(JSON.stringify(v).length <= 1500);
});

test('🛡 sgMark · sgTie: 막힌 칸만 꼬리표 · 끔 · 새 장면 예측(v2)은 안 봄 · 순위 장면 점수 0 (뚜렷이 거꾸로면 −0.2)', () => {
  const G = C.sgBands(rows(OWNER));
  const k = { n: 40, pWin: 46, ev: 0.6, baseEv: 0.1 };
  const m = C.sgMark(k, {}, G);
  assert.deepEqual(m.gd, { b: '40~50%', inv: 1 });
  assert.equal(C.sgMark(k, { sceneGuard: 'off' }, G), k);
  assert.equal(C.sgMark({ ...k, v2: true }, {}, G).gd, undefined);
  assert.equal(C.sgMark({ ...k, pWin: 80 }, {}, G).gd, undefined);
  assert.equal(C.sgTie(m, 0.5), -C.SG.pen);
  assert.equal(C.sgTie(C.sgMark({ ...k, pWin: 52 }, {}, G), 0.5), 0);
  assert.equal(C.sgTie(k, 0.5), 0.5);
  // 막기는 '올리지 못함'만: − 장면 점수는 그대로 (0 으로 올려 앞당기지 않음)
  assert.equal(C.sgTie(C.sgMark({ ...k, pWin: 52 }, {}, G), -0.4), -0.4);
  assert.equal(C.sgTie(m, -0.5), -0.5);
  assert.equal(C.sgHide(m), true);
  assert.equal(C.sgHide({ ...m, ev: -0.2 }), false, '− 예측은 숨기지 않음');
  assert.equal(C.sgHide(k), false);
});

test('🛡 막힌 장면은 AI 자료 · 장면 문 · 점수판 · 서진 · 즉시 회의 · 정찰 자리 · 시완 재정렬에서 올리지 않음', () => {
  const gd = { b: '40~50%', inv: 1 };
  const sim = { ref: 1, stopPct: 0.8, targetPct: 1.6, knn: { n: 40, coins: 5, pWin: 46, ev: 0.6, baseEv: 0.1, calN: 600, pWinCal: 30, evCal: 0.55, gd } };
  const ss = A.simRefOf({ sim, boStats: null, sqStats: null }).similarScenes;
  assert.deepEqual(ss, { n: 40, coins: 5, guard: '장면 예측 이 구간 안 맞음' });
  const plain = A.simRefOf({ sim: { ...sim, knn: { ...sim.knn, gd: undefined } } }).similarScenes;
  assert.ok('winRate' in plain && !('guard' in plain), '막힘 없으면 예전 자료 그대로');
  assert.equal(A.sceneFor({ scene2: { old: true, new: true } }, { sim }).ok, false);
  assert.equal(A.sceneFor({ scene2: { old: true } }, { sim: { knn: { n: 3 } } }).ok, true);
  assert.equal(CC.rrEv({ sim }, 0.8).scene, null, '+ 평균은 근거 아님');
  assert.equal(CC.rrEv({ sim: { ...sim, knn: { ...sim.knn, evCal: -0.4 } } }, 0.8).scene, -0.4, '− 평균은 예전대로');
  assert.equal(SP.spNet(null, { sim }, null), null);
  assert.equal(SP.spNet(null, { sim: { knn: { n: 3, ev: 0.3 } } }, null), 0.3);
  assert.equal(SU.provenEdge({ knn: sim.knn }, {}, { sc: { old: { on: true } } }), 0, '+ 차이는 0');
  assert.ok(SU.provenEdge({ knn: { ...sim.knn, gd: undefined } }, {}, { sc: { old: { on: true } } }) > 0, '막힘 없으면 예전대로');
  const bars = Array.from({ length: 60 }, (_, i) => ({ open: 100 + i * 0.1, high: 101 + i * 0.1, low: 99 + i * 0.1, close: 100 + i * 0.1, volume: 1 }));
  const sceneOf = () => ({ n: 50, pWin: 46, ev: 1, baseEv: 0, calN: 0 });
  const on = IN.scanRows([{ market: 'KRW-A', bars }], { floor: 0.1, scenesOf: () => [1], sceneOf, cal: k => k });
  const off = IN.scanRows([{ market: 'KRW-A', bars }], { floor: 0.1, scenesOf: () => [1], sceneOf, cal: k => ({ ...k, gd }) });
  assert.equal(on.length, 1); assert.equal(off.length, 0);
  assert.match(read('app/js/agents.js'), /return k\.gd \? Math\.min\(0, e\) : e; \}; \/\* 🛡/);
  assert.match(read('app/js/numbers.js'), /!sgHide\(p\.sim\.knn\)/);
  // − 장면은 막힌 칸이어도 그대로 (AI 자료 · 정찰 · 시완 재정렬)
  const neg = { ...sim.knn, ev: -0.3, evCal: -0.35 };
  assert.ok('winRate' in A.simRefOf({ sim: { ...sim, knn: neg } }).similarScenes, '− 예측은 AI 자료 그대로 (해시 그대로)');
  assert.equal(SP.spNet(null, { sim: { knn: neg } }, null), -0.3);
  assert.ok(Math.abs(SU.provenEdge({ knn: neg }, {}, { sc: { old: { on: true } } }) + 0.45) < 1e-9);
  assert.match(read('app/js/market.js'), /sgTie\(s\.sim\.knn, knnTie\(s\.sim\.knn\)\)/);
  assert.match(read('app/js/market.js'), /if \(s\.sim\?\.knn\) s\.sim\.knn = sgMark\(s\.sim\.knn, cfg\)/);
});

const c5 = (n, step, last = null) => { const a = Array.from({ length: n }, (_, i) => { const c = 100 + i * step; return { open: c, high: c * 1.001, low: c * 0.999, close: c, volume: 10, value: c * 10 }; }); if (last) a.at(-1).close = last; return a; };

test('🔎 후보 고침: 돌파 가점은 돌파 성적이 + (30건↑)일 때만 · 이미 오른 코인 감점 (−1.5 까지)', () => {
  const s = { sim: { breakout: { late: false, volX: 4 } }, c5: c5(40, 0) };
  assert.equal(C.cfDelta(s, { n: 42, avg: -0.06 }), -(14 - C.CF.boBonus));
  assert.equal(C.cfDelta(s, { n: 42, avg: 0.05 }), 0);
  assert.equal(C.cfDelta({ ...s, sim: { breakout: { late: true, volX: 4 } } }, null), 0);
  const e = C.extOf(c5(40, 0.3));
  assert.ok(e.r30 > 1 && e.rsi >= 68, JSON.stringify(e));
  assert.equal(C.extPen(e), Math.max(C.CF.pMax, C.CF.pR + (e.vw > C.CF.vw ? C.CF.pV : 0) + C.CF.pS));
  assert.equal(C.extPen(C.extOf(c5(40, 0))), 0);
  assert.equal(C.extPen(null), 0);
});

// 🔎 v228.x 실전 기본('live') 뒤: 예전 'auto' (그림자 → 증명) 길은 candFix 'auto' 로 직접 봄
const AUTO = { candFix: 'auto' };
test('🔎 후보 고침: 스캔마다 예전·고친 상위에 cb·ca 꼬리표 · 그림자면 예전 순위 · 끔이면 꼬리표 없음', () => {
  mem.clear();
  const mk = (m, q, bo) => ({ market: m, q, sim: { ...(bo ? { breakout: { late: false, volX: 2 } } : {}) }, c5: c5(40, 0) });
  const sc = [mk('A', 0, true), mk('B', 3), mk('C', 2)], r0 = s => s.q + (s.sim.breakout ? 12 : 0);
  const r = C.cfRank(sc, r0, { n: 5, avg: -1 }, AUTO, 1);
  assert.equal(r.live, false); assert.equal(r.rank, r0);
  assert.equal(sc[0].sim.cb, 1); assert.equal(sc[0].sim.ca, undefined); assert.equal(sc[1].sim.ca, 1);
  const sc2 = [mk('A', 0, true), mk('B', 3)];
  C.cfRank(sc2, r0, null, { candFix: 'off' }, 1);
  assert.equal(sc2[0].sim.cb, undefined);
  // 실전 상태면 고친 순위
  S.save(C.CF.st, { on: true, at: 1, from: 0 });
  const r2 = C.cfRank([mk('A', 0, true), mk('B', 3)], r0, null, AUTO, 1);
  assert.equal(r2.live, true); assert.notEqual(r2.rank, r0);
  assert.equal(C.cfRank([mk('A', 0, true)], r0, null, { candFix: 'shadow' }, 1).live, false);
  mem.clear();
});

test('🔎 증명: 같은 스캔 고친 쪽만 − 예전 쪽만 40스캔↑ + · t>1 → 실전 · 최근 40스캔 − → 그림자', () => {
  mem.clear(); C._cfReset();
  const t0 = Date.parse('2026-12-20T00:00:00Z');
  const scan = (i, a, b) => { const at = new Date(t0 + i * 5 * 60e3).toISOString(); return [{ at, market: 'A', ret30: a, rt: 0.2, ca: 1, picked: true }, { at, market: 'B', ret30: b, rt: 0.2, cb: 1 }, { at, market: 'C', ret30: 0, rt: 0.2, ca: 1, cb: 1, picked: true }]; };
  const good = Array.from({ length: 45 }, (_, i) => scan(i, 0.3 + (i % 3) * 0.1, -0.1)).flat();
  assert.equal(C.cfDiffs(good).length, 45);
  let st = C.cfStep(AUTO, t0 - 1, { rows: good, force: true });
  assert.equal(st.on, undefined); assert.ok(Number.isFinite(st.from));
  st = C.cfStep(AUTO, t0 + 10 * 3600e3, { rows: good, force: true });
  assert.equal(st.on, true);
  assert.equal(C.cfPhase(AUTO), 'live'); assert.equal(C.cfPhase({ candFix: 'shadow' }), 'shadow'); assert.equal(C.cfPhase({ candFix: 'off' }), 'off');
  const bad = [...good, ...Array.from({ length: 45 }, (_, i) => scan(200 + i, -0.5, 0.1)).flat()];
  S.save(C.CF.st, { ...st, at: t0 + 100 * 5 * 60e3 });
  st = C.cfStep(AUTO, t0 + 30 * 3600e3, { rows: bad, force: true });
  assert.equal(st.on, false); assert.ok(st.rev);
  // 그림자 모드는 실전으로 안 감
  mem.clear(); C.cfStep({ candFix: 'shadow' }, t0 - 1, { rows: good, force: true });
  assert.notEqual(C.cfStep({ candFix: 'shadow' }, t0 + 10 * 3600e3, { rows: good, force: true }).on, true);
  // 48시간 지나 25스캔↑ + 면 실전
  mem.clear(); C.cfStep(AUTO, t0 - 1, { rows: [], force: true });
  const few = Array.from({ length: 26 }, (_, i) => scan(i, 0.2, 0.1)).flat();
  assert.equal(C.cfStep(AUTO, t0 + 49 * 3600e3, { rows: few, force: true }).on, true);
  mem.clear();
});

test('📊 고른 이유별: 같은 스캔 안 고른 코인 평균보다 (30분 · 비용 뺌) · 시완 채점 줄에 w·ca·cb', () => {
  const now = Date.parse('2026-12-21T00:00:00Z'), at = new Date(now - 3600e3).toISOString();
  const r = [{ at, picked: true, w: 'bo', ret30: -0.5, rt: 0.2 }, { at, picked: true, w: 'q', ret30: 0.3, rt: 0.2 }, { at, picked: false, ret30: 0.1, rt: 0.2 }, { at, picked: false, ret30: -0.1, rt: 0.2 }];
  const mon = Object.fromEntries(C.cfMon(r, now).map(x => [x.w, x]));
  assert.equal(mon.bo.m, -0.5); assert.equal(mon.q.m, 0.3); assert.equal(mon.all.n, 2);
  mem.clear();
  const snap = { picks: [{ market: 'KRW-A', sim: { breakout: { late: false } } }, { market: 'KRW-B', focus: true, sim: {} }], sim: [{ market: 'KRW-A', price: 1, stopPct: 0.8, ca: 1, cb: 1 }, { market: 'KRW-B', price: 1, stopPct: 0.8, cb: 1 }, { market: 'KRW-C', price: 1, stopPct: 0.8, ca: 1 }] };
  J.recordSimScalp(snap, '2026-12-21T00:00:00Z');
  const rs = J.simcal();
  assert.deepEqual(rs.map(x => [x.market, x.ca || 0, x.cb || 0, x.w || '']), [['KRW-A', 1, 1, 'bo'], ['KRW-B', 0, 1, 'fo'], ['KRW-C', 1, 0, '']]);
  assert.equal(C.wOf({ sgInj: 1, focus: true }), 'sg'); assert.equal(C.wOf({ sim: { ri: 1 } }), 'ri'); assert.equal(C.wOf({}), 'q');
  mem.clear();
});

test('📱 폰 조각 · 카드: 1.5KB 안 · 모르는 이유 버림 · 끔 표시', () => {
  const big = { g: 'live', gb: '40~60%', gi: '40~50%', p: 'shadow', n: 12, m: 0.1, t: 0.8, mon: [['all', 9, 0.1, 1], ['bo', 40, -0.2, -2.1], ['zz', 3, 1, 1], ['q', 30, 0.1, 0.5]] };
  const v = C.csIn(big);
  assert.deepEqual(v.mon.map(x => x[0]), ['all', 'bo', 'q']);
  assert.ok(JSON.stringify(v).length <= 1500);
  assert.match(C.csCard(v), /그림자/); assert.match(C.csCard(v), /📦 박스 돌파 −?-0\.20%p/);
  assert.match(C.csCard({ ...v, g: 'off', p: 'off' }), /🛡 장면 예측 막기: ⚙ 끔.*🔎 후보 고치기: ⚙ 끔/s);
  assert.equal(C.csIn(null), null);
});

test('⚙ 네 곳 · 옮기기 · 백업 · LEVER_KEYS · 증명판 · SW · 서버 조각', () => {
  assert.equal(S.DEFAULT_SETTINGS.candFix, 'live'); // 🔎 v228.x 실전 (대표님 결정 1) assert.equal(S.DEFAULT_SETTINGS.sceneGuard, 'live');
  assert.deepEqual(S.csFixS({ candFix: 'x' }), { candFix: 'live', sceneGuard: 'live', csV1: 1 }); // 🔎 v228.x 모르는 값 → 'live'
  assert.deepEqual(S.csFixS({ candFix: 'off', sceneGuard: 'off' }), { candFix: 'off', sceneGuard: 'off', csV1: 1 });
  assert.match(read('app/js/backup.js'), /if \(!\(o\.csV1 >= 1\)\) csFixS\(o\)/);
  assert.ok(B.LEVER_KEYS.includes('candFixSt'));
  const html = read('app/index.html'), main = read('app/js/main.js'), ui = read('app/js/settingsui.js');
  for (const k of ['candFix', 'sceneGuard']) { assert.match(html, new RegExp(`name="${k}"`)); assert.match(main, new RegExp(`f\\.elements\\.${k}`)); assert.match(ui, new RegExp(`  ${k}: \\['proof'`)); }
  const ids = PB.pbLanes().map(l => l.id);
  assert.ok(ids.includes('candFix') && ids.includes('sceneGuard'));
  assert.match(read('app/sw.js'), /'js\/candscene\.js'/);
  assert.match(read('app/js/srvhost.js'), /cs: \(\(\) => \{ try \{ return csIn\(csSum\(cfg, now\)\)/);
  assert.match(read('app/js/viewer.js'), /st\.cs = csIn\(M\.cs\)/);
});

test('📌 고정 파일 안 바꿈 (engine.js 끝 installSp(Engine);)', () => {
  assert.match(read('app/js/engine.js').trimEnd(), /installSp\(Engine\);$/);
  for (const f of ['engine.js', 'broker.js', 'notify.js', 'exitx.js', 'labhr.js']) assert.doesNotMatch(read('app/js/' + f), /candscene|sgMark|cfRank/);
});
