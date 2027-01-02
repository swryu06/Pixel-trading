// 🌏 v175: 김프 · 큰 경제 일정 쉬기 · 비용 문턱 학습 · 전체 코인 1단계 훑기 · 회의 후보 10 · 잘 맞는 조합 ×1.5
//  레버는 모두 그림자 → 증명(날짜 t · 2번 연속) → 켬 · 차이 없는 세계에서 우연히 켜지는 비율 ≤ 5% · 빨리 끄기
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
S.DEFAULT_SETTINGS.meetOne = 'off'; // 🪑 v228.277 새 회의 전 점수 회의 길 시험
const K = await import('../../app/js/kimp.js');
const M = await import('../../app/js/macro.js');
const F = await import('../../app/js/feelearn.js');
const C = await import('../../app/js/combo.js');
const W = await import('../../app/js/widescan.js');
const P = await import('../../app/js/proof175.js');
const SB = await import('../../app/js/scorebar.js');
const V = await import('../../app/js/v175.js');
const { kitRows } = await import('../../app/js/kit.js');
const { JOBS } = await import('../../app/js/jobs.js');
const { makeBackup } = await import('../../app/js/backup.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const bad = /undefined|NaN|\[object Object\]/;
const reset = () => { mem.clear(); K._resetKimp(); };
const at = (d, h, m = 0) => new Date(Date.parse(d + 'T00:00:00Z') - 9 * 3600e3 + h * 3600e3 + m * 60e3).toISOString();
const ms = (d, h, m = 0) => Date.parse(at(d, h, m));
const day = (d0, k) => new Date(Date.parse(d0 + 'T00:00:00Z') + k * 86400e3).toISOString().slice(0, 10);
const rng = seed => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const gauss = r => { const u = Math.max(1e-12, r()), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
// 날짜별 칸 (모의 세계): f(cell, rnd, 그날 시장) → 값 · 칸마다 하루 nPer 묶음
const mkDays = (D, cells, nPer, f, seed = 1) => {
  const r = rng(seed), out = [];
  for (let i = 0; i < D; i++) {
    const d = day('2026-01-01', i), c = {}, mkt = gauss(r) * 0.3;
    for (const k of cells) { const v = [0, 0, 0]; for (let j = 0; j < nPer; j++) { const x = Math.max(-2, Math.min(2.5, f(k, r, mkt))); v[0]++; v[1] += x; v[2] += x * x; } c[k] = v; }
    out.push({ d, c });
  }
  return out;
};
const runLooks = (days, test, from0 = 8) => { let st = {}, opened = false; for (let i = from0; i <= days.length; i++) { const r = P.leverStep(st, days.slice(0, i), test); st = r.st; if (r.change?.kind === 'open') opened = true; } return { opened, st }; };

// ── 🌏 김프 ────────────────────────────────────────────────────────────
test('🌏 김프 계산: 빗썸 원화 ÷ (바이낸스 달러 × 빗썸 USDT 원화) − 1 · 스테이블·이상한 값 뺌 · 코인 8개 안 되면 없음', () => {
  assert.ok(Math.abs(K.premiumPct(1_400_000, 1000, 1380) - (1_400_000 / 1_380_000 - 1) * 100) < 1e-12);
  assert.ok(Math.abs(K.premiumPct(1380, 1, 1380)) < 1e-12);
  assert.equal(K.premiumPct(0, 1, 1380), null); assert.equal(K.premiumPct(100, 0, 1380), null); assert.equal(K.premiumPct(100, 1, NaN), null);
  assert.equal(K.median([3, 1, 2]), 2); assert.equal(K.median([4, 1, 2, 3]), 2.5); assert.equal(K.median([]), null);
  const px = { 'KRW-USDT': 1400, 'KRW-USDC': 1400 }, bn = { USDC: 1 };
  for (let i = 0; i < 10; i++) { px[`KRW-C${i}`] = 1400 * 10 * (1 + i / 1000); bn[`C${i}`] = 10; }
  px['KRW-FAKE'] = 1400 * 10 * 1.5; bn.FAKE = 10; // 김프 +50% → 다른 코인 (뺌)
  px['KRW-NOBN'] = 5000; // 바이낸스에 없음
  const s = K.premSnap(px, bn, 1000);
  assert.equal(Object.keys(s.p).length, 10); assert.ok(!('KRW-FAKE' in s.p) && !('KRW-USDC' in s.p) && !('KRW-NOBN' in s.p));
  assert.equal(s.p['KRW-C0'], 0); assert.equal(s.p['KRW-C9'], 0.9); assert.equal(s.med, 0.45); assert.equal(s.usdt, 1400);
  assert.equal(K.premSnap({ ...px, 'KRW-USDT': 0 }, bn), null, 'USDT 원화 가격이 없으면 계산 안 함');
  const few = { 'KRW-USDT': 1400, 'KRW-A': 1400 }; assert.equal(K.premSnap(few, { A: 1 }), null);
});

// 시장 김프 0.5% 근처 · 코인 A 는 15분 새 김프만 2%p 뜀 (바이낸스 그대로) · B 는 바이낸스 +1% 인데 빗썸 그대로 (김프 −1%p)
const hist = (t0, { aJump = 2, bBn = 1.01, fx = 0 } = {}) => {
  const hs = [];
  for (let k = 0; k <= 60; k += 5) {
    const t = t0 + k * 60e3, last = k === 60, mid = k >= 45, px = { 'KRW-USDT': 1400 * (1 + fx * k / 60) }, bn = {};
    for (let i = 0; i < 10; i++) { bn[`C${i}`] = 10; px[`KRW-C${i}`] = 10 * 1400 * 1.005; }
    bn.A = 10; px['KRW-A'] = 10 * 1400 * (1.005 + (mid && last ? aJump / 100 : 0));
    bn.B = last ? 10 * bBn : 10; px['KRW-B'] = 10 * 1400 * 1.005;
    hs.push(K.premSnap(px, bn, t));
  }
  return hs;
};
test('🌏 김프 숫자: 가운데 값과의 차이 · 15분·1시간 변화 · 🔺 급등(15분 +1%p↑) · 🌏 바이낸스 먼저·빗썸 늦음 · 환율이 움직여도 가운데 값 기준은 안 흔들림', () => {
  const t0 = 1e12, hs = hist(t0), now = t0 + 60 * 60e3;
  const a = K.premFeat('KRW-A', now, hs), b = K.premFeat('KRW-B', now, hs), c = K.premFeat('KRW-C1', now, hs);
  assert.equal(a.f, 1, JSON.stringify(a)); assert.ok(a.dm15 >= 1.5 && a.d15 >= 1.5); assert.ok(a.pm > 1.5);
  assert.equal(b.f, -1, JSON.stringify(b)); assert.ok(b.bn15 >= 0.99 && b.dm15 <= -0.9);
  assert.equal(c.f, 0); assert.ok(Math.abs(c.dm15) < 0.01 && Math.abs(c.dm60) < 0.01);
  // 환율(USDT 원화)이 1시간 2% 움직여도: 가운데 값과의 차이(dm)는 그대로 → 신호 없음
  const fx = hist(t0, { aJump: 0, bBn: 1, fx: 0.02 }), c2 = K.premFeat('KRW-C1', now, fx);
  assert.ok(Math.abs(c2.d60) > 1.5, '김프 자체는 움직임'); assert.ok(Math.abs(c2.dm60) < 0.01, '가운데 값 기준은 그대로'); assert.equal(c2.f, 0);
  // 15분 전 기록이 없으면 신호 없음 (warm) · 5분 넘게 지난 기록이면 null
  const w = K.premFeat('KRW-A', now, hs.slice(-1)); assert.equal(w.f, 0); assert.equal(w.warm, 1);
  assert.equal(K.premFeat('KRW-A', now + 6 * 60e3, hs), null);
  // 점수판 줄 rk 칸 · 증명 칸 · 계산 보기 한 줄
  assert.deepEqual(Object.keys(K.kpRk(a)).sort(), ['kf', 'kp', 'kp15', 'kp60', 'kpm']);
  assert.deepEqual(K.kpCell({ rk: { kf: 1 } }), ['s']); assert.deepEqual(K.kpCell({ rk: { kf: -1 } }), ['l']); assert.deepEqual(K.kpCell({ rk: { kf: 0 } }), ['o']); assert.deepEqual(K.kpCell({ rk: {} }), []);
  assert.match(K.kpLine(a), /🔺 급등/); assert.doesNotMatch(K.kpLine(a), bad);
  assert.deepEqual(V.kpCalc({ kp: { 'KRW-A': a } }, 'KRW-A'), [K.kpLine(a)]); assert.deepEqual(V.kpCalc({}, 'KRW-A'), []);
});

test('🌏 바이낸스 받기: 1분에 한 번만 · 실패하면 5분 쉼 (빗썸 매매엔 영향 없음)', async () => {
  reset();
  const px = { 'KRW-USDT': 1400 }, bn = {};
  for (let i = 0; i < 10; i++) { px[`KRW-C${i}`] = 14000; bn[`C${i}`] = 10; }
  let n = 0; const ok = async () => { n++; return bn; }, fail = async () => { n++; throw new Error('429'); };
  const t = 1e12;
  assert.equal(await K.kimpPoll(px, ok, t), 10); assert.equal(await K.kimpPoll(px, ok, t + 30e3), 0); assert.equal(n, 1, '1분 안엔 다시 안 받음');
  assert.equal(await K.kimpPoll(px, fail, t + 61e3), 0); assert.equal(n, 2);
  assert.equal(await K.kimpPoll(px, ok, t + 2 * 61e3), 0); assert.equal(n, 2, '실패 뒤 5분 쉼');
  assert.equal(await K.kimpPoll(px, ok, t + 61e3 + 5 * 60e3 + 1), 10); assert.equal(n, 3);
  assert.equal(K.kimpHist().length, 2);
  // binance.js: 전체 가격은 USDT 짝만 · 무게 4 요청 한 번
  const B = await import('../../app/js/binance.js');
  let url = ''; const r = await B.bnAll({ fetchImpl: async u => { url = u; return { ok: true, status: 200, json: async () => [{ symbol: 'BTCUSDT', price: '100000' }, { symbol: 'ETHBTC', price: '0.03' }, { symbol: 'XRPUSDT', price: '2.5' }] }; }, now: Date.now() });
  assert.match(url, /^https:\/\/api\.binance\.com\/api\/v3\/ticker\/price$/); assert.deepEqual(r, { BTC: 100000, XRP: 2.5 });
});

const kpDays = (D, f, seed) => mkDays(D, ['s', 'l', 'o'], 3, f, seed);
test('🌏 김프 증명: 급등 코인이 같은 날 나머지보다 확실히 나쁘면 벌점 켬 (2번 연속) · 늦은 코인이 나으면 가점 · 차이 없는 세계에서 우연히 켜지는 비율 ≤ 5%', () => {
  const pen = kpDays(30, (k, r, m) => (k === 's' ? -0.6 : 0) + m + gauss(r) * 0.5, 3);
  assert.equal(runLooks(pen, K.penTest).opened, true); assert.equal(runLooks(pen, K.bonTest).opened, false);
  const bon = kpDays(30, (k, r, m) => (k === 'l' ? 0.6 : -0.1) + m * 0.2 + gauss(r) * 0.5, 4);
  assert.equal(runLooks(bon, K.bonTest).opened, true); assert.equal(runLooks(bon, K.penTest).opened, false);
  // 7일 · 20묶음 안 되면 안 켬
  assert.equal(K.penTest(kpDays(7, (k, r) => (k === 's' ? -2 : 0) + gauss(r) * 0.1, 5)).ok, false);
  const Wn = 120; let a = 0, b = 0;
  for (let w = 0; w < Wn; w++) {
    const d = kpDays(120, (k, r, m) => m + gauss(r) * 1.0, 200 + w);
    if (runLooks(d, K.penTest).opened) a++;
    if (runLooks(d, K.bonTest).opened) b++;
  }
  assert.ok(a / Wn <= 0.05, `벌점 ${a}/${Wn}`); assert.ok(b / Wn <= 0.05, `가점 ${b}/${Wn}`);
});

test('🌏 김프 적용: 증명 + ⚙ 자동일 때만 · 급등 코인 뺌 (4개 중 1개는 증거로 남김) · 늦은 코인 앞으로 · 그림자/끔이면 그대로', () => {
  const pk = f => Array.from({ length: 8 }, (_, i) => ({ market: `KRW-X${i}`, kp: { f: i < 4 ? f : 0 } }));
  const st = { pen: { on: true }, bon: { on: true } };
  const r = K.kimpApply(pk(1), { kimpLever: 'auto' }, st);
  assert.equal(r.cut.length, 3); assert.equal(r.picks.length, 5); assert.equal(r.picks.filter(p => p.kpSample).length, 1);
  const u = K.kimpApply(pk(-1), { kimpLever: 'auto' }, st);
  assert.deepEqual(u.picks.slice(0, 4).map(p => p.market), ['KRW-X0', 'KRW-X1', 'KRW-X2', 'KRW-X3']); assert.equal(u.cut.length, 0);
  for (const kimpLever of ['shadow', 'off']) { const x = K.kimpApply(pk(1), { kimpLever }, st); assert.equal(x.picks.length, 8); assert.equal(x.cut.length, 0); }
  const none = K.kimpApply(pk(1), { kimpLever: 'auto' }, {}); assert.equal(none.picks.length, 8, '증명 전엔 그대로');
});

test('🌏 점수판 줄 → 하루 칸: TEAM 줄 rk.kf · 같은 코인 60분 안은 한 번 · 닫힌 날만 · 10분 틱이 상태 저장', () => {
  reset();
  const d1 = '2026-12-01', d2 = '2026-12-02', d3 = '2026-12-03';
  const row = (d, h, mk, kf, xr) => ({ src: 'TEAM', at: at(d, h), market: mk, total: 1, need: 1, xr, rk: { kf } });
  const list = [row(d1, 10, 'KRW-A', 1, 1), row(d2, 10, 'KRW-A', 1, -1), row(d2, 10, 'KRW-B', 0, 0.5), { ...row(d2, 10, 'KRW-A', 1, 2), at: at(d2, 10, 30) }, row(d3, 10, 'KRW-C', -1, 0.3)];
  const R = P.rollRows(list, [], null, ms('2026-12-04', 3), K.kpCell);
  assert.deepEqual(R.days.map(x => x.d), [d2, d3]); assert.deepEqual(R.days[0].c.s, [1, -1, 1]); assert.deepEqual(R.days[0].c.o, [1, 0.5, 0.25]);
  const t = K.kimpTick({ kimpLever: 'auto' }, list, ms('2026-12-04', 3));
  assert.deepEqual(t.changes, []); assert.equal(K.kpState().days.length, 2);
  assert.deepEqual(K.kimpTick({ kimpLever: 'off' }, list, ms('2026-12-04', 3)).changes, []);
});

// ── 📅 경제 일정 ─────────────────────────────────────────────────────────
test('📅 경제 일정: 30분 전 ~ 60분 뒤 새 매수 쉼 · 경계 · ⚙ 끔 · 고친 목록 · 틀린 줄 건너뜀', () => {
  const L = M.parseMacro('2027-01-28 04:00 FOMC\n틀린 줄\n2027-13-01 25:00 X\n2027-01-13 22:30 CPI');
  assert.deepEqual(L.map(e => [e.name, e.src]), [['CPI', '2027-01-13 22:30'], ['FOMC', '2027-01-28 04:00']]);
  const e = L[1], cfg = { macroOn: true, macroList: '2027-01-28 04:00 FOMC' };
  assert.equal(e.at, Date.parse('2027-01-27T19:00:00Z'), '한국 시간 04:00 = 전날 19:00 UTC (미국 동부 오후 2시)');
  assert.equal(M.macroNow(cfg, e.at - 31 * 60e3), null);
  assert.equal(M.macroNow(cfg, e.at - 30 * 60e3)?.name, 'FOMC');
  assert.equal(M.macroNow(cfg, e.at + 59 * 60e3)?.name, 'FOMC');
  assert.equal(M.macroNow(cfg, e.at + 60 * 60e3), null);
  assert.equal(M.macroNow({ ...cfg, macroOn: false }, e.at), null);
  assert.equal(M.macroChip(e), '📅 FOMC 발표 전후 새 매수 쉼');
  assert.equal(V.macroChipText(cfg, e.at), '📅 FOMC 발표 전후 새 매수 쉼'); assert.equal(V.macroChipText(cfg, e.at + 2 * 3600e3), '');
  assert.equal(M.macroNext(cfg, e.at + 61 * 60e3), null);
  // 기본 일정 (빈 칸): FOMC 는 한국 새벽 3시(미국 서머타임) · 4시 · CPI 는 밤 9시 30분 · 10시 30분 · 정책 결정 없는 10월 FOMC 는 없음 · 12월 FOMC 는 11/16~17 로 옮겨짐 · 12월 10일 CPI 있음
  const D = M.macroList({}), f = D.filter(x => x.name === 'FOMC'), c = D.filter(x => x.name === 'CPI');
  assert.equal(f.length, 7); assert.equal(c.length, 12);
  assert.ok(f.every(x => ['03:00', '04:00'].includes(x.src.slice(11)))); assert.ok(c.every(x => ['21:30', '22:30'].includes(x.src.slice(11))));
  assert.ok(!D.some(x => x.src.startsWith('2027-10-2')), '10월 26~27일 회의는 결정 없음'); assert.deepEqual(D.filter(x => x.src.startsWith('2027-12')).map(x => `${x.src} ${x.name}`), ['2027-12-10 22:30 CPI']);
  // 일정이 곧 끝나면 경고 (30일 안 · 남은 일정 없음) · 끄면 경고 없음
  assert.equal(M.macroStale({}, Date.parse('2027-06-01T00:00:00+09:00')), '');
  assert.match(M.macroStale({}, Date.parse('2027-11-20T00:00:00+09:00')), /일정 업데이트 필요/);
  assert.match(M.macroStale({}, Date.parse('2028-01-01T00:00:00+09:00')), /남은 일정 없음/);
  assert.equal(M.macroStale({ macroOn: false }, Date.parse('2028-01-01T00:00:00+09:00')), '');
  assert.match(V.v175Kit({}, 'macro', Date.parse('2028-01-01T00:00:00+09:00'))[0], /일정 업데이트 필요/);
  // 서머타임(3월 14일 ~ 11월 7일)과 맞는지
  const dst = s => { const d = s.slice(0, 10); return d >= '2027-03-14' && d < '2027-11-08'; };
  for (const x of f) assert.equal(x.src.slice(11), dst(x.src) || x.src.startsWith('2027-03-18') ? '03:00' : '04:00', x.src);
  for (const x of c) assert.equal(x.src.slice(11), dst(x.src) ? '21:30' : '22:30', x.src);
});

test('📅 엔진: 쉬는 창이면 새 매수 막고 칩 · 보유·매도는 block 을 안 거침 (소스) · 쉬는 동안 15분에 한 번 \'샀다면\' 유령', async () => {
  reset();
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, softGate: 'off' }); // 🟠 v228.43 ⚙ 끔 = 예전 막기 (기본 자동은 ×0.5 · softgate.test.mjs)
  const now = Date.now(), hm = new Date(now + 9 * 3600e3).toISOString();
  e.cfg.macroList = `${hm.slice(0, 10)} ${hm.slice(11, 16)} FOMC`;
  assert.match(e.block(e.ph()), /📅 FOMC 발표 전후 새 매수 쉼/);
  e.cfg.macroOn = false; assert.doesNotMatch(e.block(e.ph()) || '', /FOMC/);
  e.cfg.macroOn = true; e.cfg.macroList = '2020-01-01 00:00 FOMC'; assert.doesNotMatch(e.block(e.ph()) || '', /FOMC/);
  const src = read('app/js/engine.js');
  assert.match(src, /\{ const mw = this\.macroBlock\?\.\(\); if \(mw\) return mw; \}/);
  assert.match(src, /this\.macroHit && ph\.phase === 'trade'\) await this\.macroSkip\?\.\(ph\)/);
  // 유령: 같은 코인·같은 일정은 30분에 한 번 · 자동 채점(부검)
  const g = { market: 'KRW-A', price: 100, stopPct: 0.8, targetPct: 1.6, mode: 'dry' }, ev = { name: 'CPI', src: '2027-01-13 22:30' };
  M.macroGhost(g, ev, now); M.macroGhost(g, ev, now + 60e3);
  assert.equal(M.macroGhosts().length, 1); assert.equal(M.macroGhosts()[0].kind, 'macro'); assert.equal(M.macroGhosts()[0].type, 'CPI');
  assert.match(read('app/js/autopsy.js'), /scoreGhosts\(api, 'macroGhost'/);
  const st = M.macroStats([{ type: 'CPI', pct: -0.5 }, { type: 'CPI', pct: 0.3 }, { type: 'FOMC' }]);
  assert.deepEqual([st.n, st.scored, st.avg, st.win], [3, 2, -0.1, 50]);
});

// ── 💸 비용 문턱 ─────────────────────────────────────────────────────────
// 하루: 규모 tier 마다 남는 몫 작은 줄(net 0.12) nLo 개 · 큰 줄(net 0.6) nHi 개 (코인 다 다름)
const feeRows = (d, lo, hi, v24 = 50, n = 4, seed = 1) => {
  const r = rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    out.push({ src: 'TEAM', at: at(d, 9 + i), market: `KRW-L${i}`, verdict: 'BUY', total: 1, need: 1, v24, tp: 0.32, rt: 0.2, xr: +(lo + gauss(r) * 0.3).toFixed(3) });
    out.push({ src: 'TEAM', at: at(d, 9 + i), market: `KRW-H${i}`, verdict: 'BUY', total: 1, need: 1, v24, tp: 0.8, rt: 0.2, xr: +(hi + gauss(r) * 0.3).toFixed(3) });
  }
  return out;
};
test('💸 비용 문턱: 칸 (규모 · 남는 몫) · 0.1 아래 남는 몫은 칸 없음 · 규모 나누기', () => {
  assert.equal(F.tierOf(500), 'big'); assert.equal(F.tierOf(300), 'big'); assert.equal(F.tierOf(50), 'mid'); assert.equal(F.tierOf(29.9), 'small'); assert.equal(F.tierOf(null), null);
  assert.deepEqual(F.flCells({ verdict: 'BUY', v24: 50, tp: 0.32, rt: 0.2 }), ['mid_b15', 'mid_a20', 'mid_a25', 'mid_a30', 'mid_a40'].map((x, i) => i === 0 ? x : x.replace('_a', '_b')));
  assert.deepEqual(F.flCells({ verdict: 'BUY', v24: 50, tp: 0.8, rt: 0.2 }), ['mid_a15', 'mid_a20', 'mid_a25', 'mid_a30', 'mid_a40']);
  assert.deepEqual(F.flCells({ verdict: 'BUY', v24: 50, tp: 0.25, rt: 0.2 }), [], '0.1 아래는 이미 막힘');
  assert.deepEqual(F.flCells({ verdict: 'BUY', tp: 0.8, rt: 0.2 }), []);
  assert.deepEqual(F.flCells({ verdict: 'HOLD', v24: 50, tp: 0.8, rt: 0.2 }), [], '기준 아래(관망) 줄은 원래 안 사므로 증거에서 뺌');
});

test('💸 비용 문턱 학습: 증명 2번 연속이면 올림 · 내리지는 않음 (0.1 아래 절대 안 감) · 막은 칸이 새 날짜로 + 면 0.1 로 되돌림 · ⚙ 그림자는 0.1', () => {
  reset();
  const d0 = '2026-11-01', all = [];
  for (let i = 0; i < 30; i++) all.push(...feeRows(day(d0, i), -0.5, 0.3, 50, 4, i + 1));
  let raised = null, looks = [];
  for (let i = 9; i <= 30; i++) {
    const now = ms(day(d0, i), 12), list = all.filter(p => Date.parse(p.at) < ms(day(d0, i), 0));
    const t = F.flTick({ feeLearn: 'auto' }, list, now);
    looks.push(F.flState().t.mid.th);
    if (t.changes.length && !raised) raised = { i, c: t.changes[0] };
  }
  assert.ok(raised, JSON.stringify(F.flState().t.mid));
  assert.equal(raised.c.tier, 'mid'); assert.equal(raised.c.kind, 'raise'); assert.equal(raised.c.to, 0.15); assert.equal(raised.c.from, 0.1);
  assert.ok(looks.every((v, k) => k === 0 || v >= looks[k - 1]), '올리기만');
  assert.equal(F.flState().t.big.th, 0.1); assert.equal(F.flState().t.small.th, 0.1);
  assert.equal(F.feeMin({ feeLearn: 'auto' }, 50e8), 0.15); assert.equal(F.feeMin({ feeLearn: 'auto' }, 500e8), 0.1);
  assert.equal(F.feeMin({ feeLearn: 'shadow' }, 50e8), 0.1); assert.equal(F.feeMin({ feeLearn: 'off' }, 50e8), 0.1);
  // 이상한 저장 값이어도 0.1 아래로는 안 감
  assert.equal(F.feeMin({ feeLearn: 'auto' }, 50e8, { t: { mid: { th: 0.02 } } }), 0.1); assert.equal(F.feeMin({}, null), 0.1);
  // 더 나쁜 자료가 와도 내리지 않음 · 막은 칸이 + 로 바뀌면 (새 날짜 8일↑) 2번 연속 → 0.1
  const more = [];
  for (let i = 30; i < 50; i++) more.push(...feeRows(day(d0, i), 0.4, 0.3, 50, 4, 100 + i));
  let back = null;
  for (let i = 31; i <= 50; i++) {
    const now = ms(day(d0, i), 12), list = [...all, ...more].filter(p => Date.parse(p.at) < ms(day(d0, i), 0));
    const t = F.flTick({ feeLearn: 'auto' }, list, now);
    if (t.changes.some(c => c.kind === 'back')) { back = i; break; }
  }
  assert.ok(back, '되돌림'); assert.equal(F.flState().t.mid.th, 0.1);
  assert.match(F.flText({ tier: 'mid', from: 0.1, to: 0.15, kind: 'raise' }), /중형/);
  // engine: 매수 직전만 배운 문턱 (회의 전 점검은 0.1 그대로)
  const src = read('app/js/engine.js');
  assert.match(src, /feeGate\(targetPct, rt, minNet = FEE_GATE\.minNet\)/); assert.match(src, /this\.feeMinFor\?\.\(res\.pick\)/);
});

test('💸 위약: 남는 몫 작은 칸과 큰 칸이 같은 세계에서 문턱이 우연히 올라가는 비율 ≤ 5%', () => {
  const Wn = 100; let up = 0;
  const cells = F.FL.ths.flatMap(t => [`mid_b${Math.round(t * 100)}`, `mid_a${Math.round(t * 100)}`]);
  for (let w = 0; w < Wn; w++) {
    const days = mkDays(90, cells, 3, (k, r, m) => m + gauss(r) * 1.0, 700 + w);
    let s = { up: 0, cand: null, th: 0.1 };
    for (let i = 8; i <= days.length; i++) {
      const T = F.tierTest(days.slice(0, i), 'mid');
      if (T.th != null && T.th > s.th) { s.up = s.cand != null && T.th >= s.cand ? s.up + 1 : 1; s.cand = s.up > 1 ? Math.min(s.cand, T.th) : T.th; } else { s.up = 0; s.cand = null; }
      if (s.up >= 2) { up++; break; }
    }
  }
  assert.ok(up / Wn <= 0.05, `${up}/${Wn}`);
});

// ── 🔭 전체 코인 훑기 ────────────────────────────────────────────────────
const tk = (m, v24, px = 100) => ({ market: m, trade_price: px, acc_trade_price_24h: v24 });
test('🔭 1단계: 거래대금 문턱 · 호가 차이 · 점수 순 · 깊게 볼 코인 30개 (고른 코인·부른 코인은 늘) · 1억 아래로는 안 내림', () => {
  const T = Array.from({ length: 400 }, (_, i) => tk(`KRW-C${i}`, (400 - i) * 2e7)); // 80억 ~ 0.2억
  const s = W.stage1(T, { minKRW: 3e8, spreads: { 'KRW-C0': 0.8 }, fav: ['KRW-C399'], focus: ['KRW-C398', 'KRW-NONE'] });
  assert.equal(s.all, 400); assert.equal(s.thinN, 400 - 386 + 1 - 1); // 3억 미만 = 거래대금 순위 386 이후
  assert.equal(s.wideN, 1); assert.ok(!s.pool.includes('KRW-C0'));
  assert.equal(s.pool.length, 30); assert.ok(s.pool.includes('KRW-C399') && s.pool.includes('KRW-C398') && !s.pool.includes('KRW-NONE'));
  assert.equal(s.pool[2], 'KRW-C1');
  // 1시간 돈 몰림 · 15분 움직임이 순위를 바꿈
  const hv = Object.fromEntries(T.map((t, i) => [t.market, (400 - i) * 1e5])); hv['KRW-C300'] = 9e9;
  const s2 = W.stage1(T, { hourValue: hv, px15: { 'KRW-C300': 97 }, deep: 60 }); // 🔧 v199 점수 순 자리는 deep − 15 (나머지 15는 거래대금 순)
  assert.ok(!s.pool.includes('KRW-C300') && s2.pool.includes('KRW-C300'), s2.pool.join(',')); // 1시간 돈 몰림 → 깊게 볼 30개 안으로
  assert.equal(W.wideMin({ wideMinKRW: 5e7 }), 3e8); assert.equal(W.wideMin({ wideMinKRW: 5e8 }), 5e8); assert.equal(W.wideMin({}), 3e8);
  assert.equal(W.wideOn({}), true); assert.equal(W.wideOn({ wideScan: false }), false); assert.equal(W.wideOn({ coinMode: 'only' }), false);
});

test('🔭 스캔 한 번 (가짜 빗썸 원화 코인 400개): 봉은 깊게 볼 코인만 · 빗썸 요청 수를 세어 기록 · 끄면 예전 방식', async () => {
  reset();
  const { snapshot } = await import('../../app/js/market.js');
  const now = Date.now(), MK = ['KRW-BTC', ...Array.from({ length: 400 }, (_, i) => `KRW-Q${i}`)];
  const PX = Object.fromEntries(MK.map((m, i) => [m, m === 'KRW-BTC' ? 140000000 : 100 + i]));
  const kst = t => new Date(t + 9 * 3600e3).toISOString().slice(0, 19);
  const candles = (m, unit, count) => {
    const step = unit === 'day' ? 86400e3 : unit * 60e3, end = Math.floor(now / step) * step, out = [], sd = (MK.indexOf(m) % 7) + 1;
    for (let i = count - 1; i >= 0; i--) { const t = end - i * step, k = Math.round(t / step), p = PX[m] * (1 + 0.006 * Math.sin(k / (2 + sd))); out.push({ market: m, candle_date_time_kst: kst(t), opening_price: p * 0.999, high_price: p * 1.004, low_price: p * 0.996, trade_price: p, candle_acc_trade_volume: 10, candle_acc_trade_price: 10 * p }); }
    return out.reverse();
  };
  const seen = new Set(); let cn = 0;
  const api = {
    markets: async () => MK.map(m => ({ market: m, korean_name: m.slice(4), english_name: m.slice(4) })), warnings: async () => [],
    ticker: async xs => [].concat(xs).flatMap(s => String(s).split(',')).map(m => ({ market: m, trade_price: PX[m], signed_change_rate: 0.01, acc_trade_price_24h: 6e10 - MK.indexOf(m) * 1e8, trade_timestamp: now })),
    orderbook: async xs => [].concat(xs).flatMap(s => String(s).split(',')).map(m => ({ market: m, orderbook_units: [{ ask_price: PX[m] * 1.0004, bid_price: PX[m] * 0.9996, ask_size: 10, bid_size: 10 }] })),
    candles: async (m, unit, count) => { cn++; seen.add(m); return candles(m, unit, count); },
  };
  const real = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: false, status: 404, json: async () => ({}) });
  try {
    const cfg = { ...S.DEFAULT_SETTINGS, stfPlan: 'off', style: 'scalp', favorites: [], coinMode: 'auto', squeeze: false, fut5: false, mcap: false };
    const logs = [], snap = await snapshot(api, cfg, t => logs.push(t), { hourValue: null });
    assert.equal(snap.wide.all, 401); assert.ok(snap.wide.deep <= 31, String(snap.wide.deep));
    assert.ok(seen.size <= 32, `봉 받은 코인 ${seen.size}개 (BTC 포함)`);
    assert.ok(snap.reqN >= cn, `${snap.reqN} ≥ 봉 ${cn}`);
    assert.ok(snap.reqN <= 30 * 6 + 40, `빗썸 요청 ${snap.reqN}번 (깊게 볼 30개 × 봉 몇 종류 + 시세·호가 묶음)`); // 실측 약 190번 (예전 20개 약 100번)
    assert.ok(logs.some(t => /🔭 1단계: 빗썸 원화 코인 401개/.test(t)), logs.join('\n'));
    assert.ok(W.wideLog.at(-1)?.n === snap.reqN);
    assert.ok(snap.picks.length <= 10);
    // ⚙ 끄면 예전 방식 (1단계 기록 없음)
    seen.clear();
    const off = await snapshot(api, { ...cfg, wideScan: false }, () => {}, { hourValue: null });
    assert.equal(off.wide, undefined); assert.ok(Number.isFinite(off.reqN)); assert.ok(seen.size <= 22 && off.reqN < snap.reqN, `${off.reqN} · ${seen.size}`);
  } finally { globalThis.fetch = real; }
});

// ── 🔟 회의 후보 10 ──────────────────────────────────────────────────────
test('🔟 회의 후보: 기본 10 · 예전 기본 3 인 설정만 한 번 10 으로 (직접 고른 값은 그대로) · ⚙ 최대 10', () => {
  assert.equal(S.DEFAULT_SETTINGS.candidates, 10);
  const ls = new Map(), L = { getItem: k => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v) };
  ls.set('pt.settings', JSON.stringify({ candidates: 3 })); S.cand10(L); assert.equal(JSON.parse(ls.get('pt.settings')).candidates, 10);
  ls.set('pt.settings', JSON.stringify({ ...JSON.parse(ls.get('pt.settings')), candidates: 3 })); S.cand10(L); assert.equal(JSON.parse(ls.get('pt.settings')).candidates, 3, '한 번만 (대표님이 다시 3 으로 고르면 둠)');
  ls.set('pt.settings', JSON.stringify({ candidates: 5 })); S.cand10(L); assert.equal(JSON.parse(ls.get('pt.settings')).candidates, 5);
  assert.match(read('app/index.html'), /name="candidates"[^>]*max="10"/);
  // 예측 기록 몫: 코드 직원 240 · AI 밖 점수판 줄 800 · 전체 5000 (AI 본 점수판 자리 1,800건↑)
  const q = S.RETENTION.preds; assert.equal(q.max, 4550); assert.equal(q.bySrc.TEAM0, 400); // 💾 v178 저장 예산: 5000 → 4550 · AI 밖 줄 800 → 400
  assert.ok(q.max - Object.values(q.bySrc).reduce((s, x) => s + x, 0) >= 1800);
  assert.match(q.why, /약 9일/); assert.doesNotMatch(q.why, /회의마다 약 18건/);
});

test('🔟 예측 기록 자리: 후보 10개 × 회의 하루 40번이어도 AI 본 점수판 줄은 9일↑ · AI 밖 줄은 2일↑ (v178) · 코드 직원은 몫만큼', () => {
  const T0 = Date.parse('2026-12-01T00:00:00Z'), all = [];
  for (let d = 0; d < 14; d++) for (let m = 0; m < 40; m++) {
    const at = new Date(T0 + d * 86400e3 + m * 36 * 60e3).toISOString();
    for (let r = 0; r < 10; r++) all.push({ src: 'TEAM', at, market: `KRW-C${r}`, ...(r >= 5 ? { ai0: 1 } : {}) });
    for (const src of ['DIANA', 'TAPE', 'TARO_CODE', 'LEVI']) for (let r = 0; r < 10; r++) all.push({ src, at, market: `KRW-C${r}` });
    for (const src of ['TARO', 'NOVA', 'VIBE']) for (let r = 0; r < 5; r++) all.push({ src, at, market: `KRW-C${r}` });
    all.push({ src: 'ZEN', at }, { src: 'ACE', at });
  }
  const kept = S.capBySource(all, S.RETENTION.preds.bySrc, S.RETENTION.preds.max), days = rs => new Set(rs.map(p => p.at.slice(0, 10))).size;
  const ai = kept.filter(p => p.src === 'TEAM' && !p.ai0), a0 = kept.filter(p => p.src === 'TEAM' && p.ai0);
  assert.ok(ai.length / 200 >= 9, `AI 본 점수판 ${ai.length}줄 = ${ai.length / 200}일`); assert.ok(days(ai) >= 9, `${days(ai)}일`);
  assert.ok(a0.length / 200 >= 1.9, `AI 밖 줄 ${a0.length}`); // 💾 v178 AI 밖 줄은 가장 덜 중요 → 약 2일 assert.equal(kept.filter(p => p.src === 'DIANA').length, 240);
  assert.equal(S.srcKey({ src: 'TEAM', ai0: 1 }), 'TEAM0'); assert.equal(S.srcKey({ src: 'TEAM' }), 'TEAM');
});

const pick = (m, i) => ({ market: m, name: `코인${i}`, ticker: { price: 1000 + i, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price: 1000 + i }, q: 0, sim: null, book: null });
function fakeLLM(picks) {
  const calls = [], users = {};
  return { calls, users, async ask({ who, user }) {
    calls.push(who); users[who] = (users[who] || '') + String(user || '');
    const items = picks.map(p => ({ market: p.market, score: 1, view: '좋음', evidence: ['근거 1'] }));
    let j;
    if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
    else if (who === 'ZEN') j = { verdict: 'AVOID', conviction: 60, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: ['sell_pressure'] };
    else return { text: `${who} 의견`, json: null };
    return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
  } };
}
test('🔟 AI 직원은 기준에 닿을 수 있는 후보만: 후보 10개여도 AI 부름 수·글 길이가 3개일 때의 3.3배가 되지 않음 · 못 닿는 후보 이름은 AI 글에 없음', async () => {
  reset(); S.save('preds', []);
  const { runResearch, AI_PICKS } = await import('../../app/js/agents.js');
  const flat = [-2, -1, 0, 0, 0]; // AI 직원 + 점수는 0 으로 환산 → 코드 점수만으로 기준 판단
  const run = async (n, alive) => {
    const picks = Array.from({ length: n }, (_, i) => pick(`KRW-P${i}`, i)), llm = fakeLLM(picks), said = [];
    const ctx = { cfg: { ...S.DEFAULT_SETTINGS, stfPlan: 'off', style: 'scalp', relayUrl: '', maxReview: 1, candidates: n }, snap: { picks, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
      window: '21:00', minutesLeft: 150, today: '2026-12-17', weights: {}, agentLessons: () => [], needConf: 65, calib: { mix: 1, TARO: flat, NOVA: flat, VIBE: flat },
      newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
      tapeRead: async () => ({ summary: '', items: picks.map((p, i) => ({ market: p.market, score: i < alive ? 2 : -2 })), data: {} }) };
    const r = await runResearch(llm, ctx, { say: (a, t) => said.push(t), busy() {}, note() {}, recall: () => [] });
    return { r, llm, said, ctx, chars: Object.values(llm.users).reduce((s, x) => s + x.length, 0) };
  };
  const a3 = await run(3, 3), a10 = await run(10, 3);
  assert.ok(a3.llm.calls.length > 0 && a10.llm.calls.length > 0);
  assert.equal(a10.ctx.aiCut, 7); assert.ok(a10.said.some(t => /🔟 후보 10개 중 7개는/.test(t)));
  assert.ok(a10.llm.calls.length <= a3.llm.calls.length * 1.2, `AI 부름 ${a3.llm.calls.length} → ${a10.llm.calls.length}`);
  assert.ok(a10.chars < a3.chars * 1.5, `AI 글 길이 ${a3.chars} → ${a10.chars} (3.3배 아님)`);
  for (const who of ['TARO', 'NOVA', 'VIBE']) if (a10.llm.users[who]) for (let i = 3; i < 10; i++) assert.ok(!a10.llm.users[who].includes(`KRW-P${i}`), `${who} 글에 못 닿는 후보 KRW-P${i}`);
  // 코드 직원·점수판·기록은 10개 전부: AI 밖 7개는 ai0 · AI 칸 없음 (0점이 아니라 없음) · 토론·매수 안 함
  assert.deepEqual(a10.r.board.map(b => b.market).sort(), Array.from({ length: 10 }, (_, i) => `KRW-P${i}`).sort());
  assert.equal(a10.ctx.snap.picks.length, 10, '회의 후보 목록은 그대로 (엔진 기록·다음 회의 비교용)');
  const cut = a10.r.board.filter(b => b.ai0);
  assert.deepEqual(cut.map(b => b.market).sort(), Array.from({ length: 7 }, (_, i) => `KRW-P${i + 3}`).sort());
  for (const b of cut) { for (const k of ['TARO', 'NOVA', 'VIBE']) assert.ok(!(k in b.parts), `${b.market} ${k} 없음`); assert.ok('TAPE' in b.parts && 'DIANA' in b.parts, '코드 직원 칸은 그대로'); }
  for (const b of a10.r.board.filter(b => !b.ai0)) assert.ok('NOVA' in b.parts);
  assert.match(String(a10.r.notes?.['KRW-P9'] || ''), /🔟 AI 직원 (후보 밖|안 부름|안 봄)/); // 🔟 v226.22 진짜 이유 (기준에 못 닿음 · 자리 꽉 참)
  // 엔진: 점수판 기록(TEAM)은 ai0 줄도 남김 (BUY 판정은 아님) · 구조 매수 안 함
  const eng = read('app/js/engine.js'), rsc = read('app/js/rescue.js');
  assert.match(eng, /verdict: tt >= need && !b\.ai0 \? 'BUY'/); assert.match(eng, /\.\.\.\(b\.ai0 \? \{ ai0: 1 \} : \{\}\)/);
  assert.match(rsc, /if \(x\.ai0\) return/);
  // 코드 점검이 없으면(⚙ preCheck 끔) AI 직원은 앞 5개만 · 코드·점수판은 10개
  assert.equal(AI_PICKS, 5);
  const picks = Array.from({ length: 10 }, (_, i) => pick(`KRW-Z${i}`, i)), llm = fakeLLM(picks);
  const ctx = { cfg: { ...S.DEFAULT_SETTINGS, stfPlan: 'off', style: 'swing', codeCrew: false, relayUrl: '', maxReview: 1 }, snap: { picks, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0, window: '21:00', minutesLeft: 150, today: '2026-12-17', weights: {}, agentLessons: () => [], needConf: 65,
    newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }) };
  const rz = await runResearch(llm, ctx, { say() {}, busy() {}, note() {}, recall: () => [] });
  assert.equal(ctx.snap.picks.length, 10); assert.ok(!String(llm.users.TARO || '').includes('KRW-Z7')); assert.ok(String(llm.users.TARO || '').includes('KRW-Z4'));
  assert.equal(rz.board.length, 10); assert.equal(rz.board.filter(b => b.ai0).length, 5);
  // 💸 AI 하루 예산 3만 원 지킴은 그대로 (엔진 소스)
  assert.match(read('app/js/engine.js'), /aiBudget|budget/i);
});

// ── ✖ 잘 맞는 조합 ×1.5 ──────────────────────────────────────────────────
const recs = (D, g, f, seed, nPer = 3) => {
  const r = rng(seed), out = [];
  for (let i = 0; i < D; i++) {
    const c = {}, mkt = gauss(r) * 0.3;
    for (const id of ['p0', 'p1', 'p2', 's0', 's1', 's2']) { const v = [0, 0, 0]; for (let j = 0; j < (id.startsWith('p') ? nPer : 1); j++) { const x = Math.max(-2, Math.min(2.5, f(id, r, mkt))); v[0]++; v[1] += x; v[2] += x * x; } c[id] = v; }
    out.push({ d: day('2026-01-01', i), r: { [g]: { c } } });
  }
  return out;
};
const tickAll = (rs, trades = [], cfg = { combo15: 'auto' }, from = 1) => { let opened = null, closed = null; for (let i = from; i <= rs.length; i++) { const t = C.comboTick(cfg, trades, ms(day('2026-01-01', i), 10), rs.slice(0, i)); for (const c of t.changes) { if (c.kind === 'open' && !opened) opened = { i, c }; if (c.kind === 'close' && !closed) closed = { i, c }; } } return { opened, closed }; };
test('✖ 조합: 분위기 × 점수대 (통과 기준~+1.5 · ⭐ +1.5↑) · 기준 아래는 조합 없음', () => {
  assert.equal(C.comboOf('neutral', 1.6, 1.5), 'neutral:pass'); assert.equal(C.comboOf('neutral', 3.0, 1.5), null, '🔧 v178: ⭐ 점수대는 조합 아님');
  assert.equal(C.comboOf('neutral', 1.4, 1.5), null); assert.equal(C.comboOf('x', 3, 1.5), null); assert.equal(C.comboOf('risk_on', NaN, 1), null);
  assert.equal(C.COMBOS.length, 3, '🔧 v178: 통과 점수대만');
});

test('✖ 조합 증명 (엄격): 15일·30묶음·평균 +·t ≥ 기준 · 2번 연속 → 켬 · 14일이면 안 켬 · 차이 없는 세계(평균 0)에서 켜지는 비율 ≤ 5%', () => {
  const good = recs(30, 'neutral', (id, r, m) => (id.startsWith('p') ? 0.5 : -0.3) + m * 0.2 + gauss(r) * 0.6, 3);
  const T14 = C.comboTest(good.slice(0, 14), 'neutral:pass'); assert.equal(T14.ok, false, '14일은 모자람');
  const T15 = C.comboTest(good.slice(0, 15), 'neutral:pass'); assert.equal(T15.ok, true, JSON.stringify(T15.chk));
  reset();
  const g = tickAll(good);
  assert.ok(g.opened, '켬'); assert.equal(g.opened.c.key, 'neutral:pass'); assert.ok(g.opened.i >= 16, `2번 연속 (${g.opened.i}일째)`);
  assert.equal(C.cbState().c['neutral:star'], undefined, '🔧 v178: ⭐ 조합 없음');
  assert.match(C.cbText(g.opened.c), /잘 맞는 조합 켬/); assert.doesNotMatch(C.cbText(g.opened.c), bad);
  // 위약
  const Wn = 150; let fp = 0;
  for (let w = 0; w < Wn; w++) { reset(); if (tickAll(recs(120, 'neutral', (id, r, m) => m + gauss(r) * 1.0, 900 + w), [], { combo15: 'auto' }, 10).opened) fp++; }
  assert.ok(fp / Wn <= 0.05, `${fp}/${Wn}`);
  // 켠 뒤 새 날짜 평균이 + 아니면 2번 연속 → 끔 (4일↑)
  reset();
  const worse = [...good, ...recs(12, 'neutral', (id, r) => -0.6 + gauss(r) * 0.3, 8).map((x, i) => ({ ...x, d: day('2026-03-01', i) }))];
  let closed = null;
  for (let i = 1; i <= worse.length; i++) { const t = C.comboTick({ combo15: 'auto' }, [], ms(worse[i - 1].d, 23) + 86400e3, worse.slice(0, i)); const c = t.changes.find(x => x.kind === 'close'); if (c && !closed) closed = { i, c }; }
  assert.ok(closed && closed.c.why === 'proof' && closed.i > good.length + 3, JSON.stringify(closed));
});

test('✖ ×1.5 실제: 증명 + ⚙ 자동 · 맛보기·추가 매수·하루 3번 넘으면 ×1 · 크기 배수가 이미 1 이상이면 안 키움 (최종 ≤ 한도) · ×1.5 거래 2번 연속 손실이면 바로 끔', () => {
  const st = { c: { 'neutral:pass': { on: true, at: 0 } } }, a = { regime: 'neutral', total: 1.8, needBase: 1.5 };
  assert.deepEqual(C.comboX({ combo15: 'auto' }, { ...a, baseG: 0.5 }, st).x, 1.5);
  assert.equal(C.comboX({ combo15: 'auto' }, { ...a, baseG: 0.8 }, st).x, 1.25, '0.8 × 1.25 = 1 (한도 위로 안 감)');
  for (const baseG of [0.2, 0.5, 0.67, 0.8, 1, 1.2]) { const x = C.comboX({ combo15: 'auto' }, { ...a, baseG }, st).x; assert.ok(x * baseG <= Math.max(1, baseG) + 1e-9 && x <= 1.5 && x >= 1, `${baseG} × ${x}`); }
  assert.equal(C.comboX({ combo15: 'auto' }, { ...a, baseG: 1 }, st).x, 1);
  assert.equal(C.comboX({ combo15: 'auto' }, { ...a, baseG: 0.5, probe: true }, st).x, 1);
  assert.equal(C.comboX({ combo15: 'auto' }, { ...a, baseG: 0.5, held: true }, st).x, 1);
  assert.equal(C.comboX({ combo15: 'auto' }, { ...a, baseG: 0.5, nToday: 3 }, st).x, 1);
  assert.equal(C.comboX({ combo15: 'shadow' }, { ...a, baseG: 0.5 }, st).x, 1); assert.equal(C.comboX({ combo15: 'off' }, a, st), null);
  assert.deepEqual(C.comboX({ combo15: 'auto' }, { ...a, baseG: 0.5 }, {}), { key: 'neutral:pass', x: 1, ex: 1.5, shadow: false }, '증명 전 ×1 (조합 이름만 기록 · ex = 켜졌다면)');
  // 오늘 ×1.5 수 (일지 + 보유)
  const now = Date.now(), kst = t => new Date(t + 9 * 3600e3).toISOString().slice(0, 19);
  const iso = t => new Date(t).toISOString(); // 🔧 v178: 거래 시각은 ISO(UTC) — 시간대 없는 글은 시각에 따라 날짜가 어긋나 테스트가 흔들렸음
  assert.equal(C.todayX([{ cbx: 1.5, at: iso(now) }, { cbx: 1.5, at: iso(now - 3 * 86400e3) }, { at: iso(now) }], [{ cbx: 1.5, openedAt: now }]), 2);
  // ×1.5 거래 2번 연속 손실 → 바로 끔
  reset();
  S.save(C.CB_KEY, { c: { 'neutral:pass': { on: true, at: now - 3600e3 } }, seen: '2099-01-01' });
  const tr = [{ cb: 'neutral:pass', cbx: 1.5, pct: -0.4, at: kst(now - 1800e3) }, { cb: 'neutral:pass', cbx: 1.5, pct: -0.2, at: kst(now - 600e3) }];
  assert.deepEqual(C.comboTick({ combo15: 'auto' }, tr.slice(0, 1), now, []).changes, []);
  const t = C.comboTick({ combo15: 'auto' }, tr, now, []);
  assert.deepEqual(t.changes.map(c => [c.key, c.kind, c.why]), [['neutral:pass', 'close', 'loss']]);
  assert.equal(C.cbState().c['neutral:pass'].on, false);
  assert.ok(C.lossRun([...tr, { cb: 'neutral:pass', cbx: 1.5, pct: 0.3, at: kst(now) }], 'neutral:pass') === false, '마지막이 이기면 아님');
  // 카드 '×1.5 였다면'
  const pn = C.comboPnl([{ cb: 'neutral:pass', cbe: 1.5, pnl: 1000 }, { cb: 'neutral:pass', cbx: 1.5, pnl: 1500 }, { cb: 'neutral:pass', pnl: 9999 }]); // 🔧 v178: cb 만 있는 줄(어차피 ×1)은 안 셈
  assert.deepEqual(pn['neutral:pass'], { n: 2, x: 1, extra: 1000 });
  // 엔진: 크기 배수에 곱하고(guard × 승우 clamp · sizePlan 한도) · 거래에 cb·cbx 가 이어짐
  const src = read('app/js/engine.js');
  assert.match(src, /if \(cx\?\.x > 1\) \{ mult \*= cx\.x; multWhy\.push\(cx\.why\); \}/);
  assert.ok((src.match(/cb: (pos|p)\.cb/g) || []).length >= 2 || /cb: pos\.cb/.test(src));
});

// ── 화면 · 📸 · 📋 · ⚙ · 백업 · 서비스 워커 · README ─────────────────────────
test('🧾 카드 · 📸 줄 · 📋 장치 · ⚙ 칸 · 백업(키 없음) · 서비스 워커 · README', () => {
  reset();
  const html = V.v175Card({ ...S.DEFAULT_SETTINGS }, [], [], Date.now());
  for (const h of ['🌏 김프 신호', '📅 큰 경제 일정 쉬기', '💸 비용 문턱 자동 학습', '🔭 전체 코인 1단계 훑기', '✖ 잘 맞는 조합 ×1.5']) assert.ok(html.includes(h), h);
  assert.doesNotMatch(html, bad); assert.doesNotMatch(html, /못 그렸어요/);
  const rows = kitRows({ ...S.DEFAULT_SETTINGS }, {});
  const flat = JSON.stringify(rows);
  for (const k of ['🌏', '📅', '💸', '🔭', '✖']) assert.ok(flat.includes(k), `📸 ${k}`);
  assert.doesNotMatch(flat, bad);
  for (const w of ['kimp', 'macro', 'feelearn', 'wide', 'combo']) { const r = V.v175Kit({}, w); assert.equal(r.length, 2); assert.doesNotMatch(r.join(' '), bad); }
  const devs = JSON.stringify(JOBS);
  for (const d of ['kimp', 'macro', 'feelearn', 'widescan', 'combo']) assert.ok(devs.includes(`'${d}'`) || devs.includes(`"${d}"`), d);
  // ⚙ 칸 저장 · 불러오기
  const el = n => ({ value: '' }), f = { elements: { kimpLever: el(), feeLearn: el(), combo15: el(), macroOn: el(), macroList: el(), wideScan: el(), wideMinEok: el() } };
  const c0 = { ...S.DEFAULT_SETTINGS }; V.v175FormLoad(f, c0);
  assert.equal(f.elements.kimpLever.value, 'auto'); assert.equal(f.elements.macroList.value, M.MACRO_2027); assert.equal(f.elements.wideMinEok.value, '3');
  f.elements.combo15.value = 'shadow'; f.elements.macroOn.value = 'false'; f.elements.wideMinEok.value = '0.2'; f.elements.macroList.value = '2027-01-01 10:00 테스트';
  const c1 = {}; V.v175FormSave(f, c1);
  assert.deepEqual([c1.combo15, c1.macroOn, c1.wideMinKRW, c1.macroList], ['shadow', false, 3e8, '2027-01-01 10:00 테스트']);
  f.elements.macroList.value = M.MACRO_2027; V.v175FormSave(f, c1); assert.equal(c1.macroList, '', '기본 일정 그대로면 빈 칸 (나중에 기본이 고쳐지면 따라감)');
  const ix = read('app/index.html');
  for (const n of ['kimpLever', 'macroOn', 'macroList', 'feeLearn', 'combo15', 'wideScan', 'wideMinEok']) assert.match(ix, new RegExp(`name="${n}"`), n);
  assert.match(ix, /id="macrochip"/); assert.match(ix, /id="v175card"/);
  // 백업: 새 상태는 들어가고 키는 안 들어감
  S.save('kimp175', { pen: { on: true } }); S.save('feeLearn175', { t: {} }); S.save('combo175', { c: {} }); S.save('macroGhost', []);
  S.save('settings', { ...S.DEFAULT_SETTINGS, stfPlan: 'off', claudeKey: 'sk-secret', bithumbSecret: 'sec' });
  const b = makeBackup(globalThis.localStorage);
  for (const k of ['kimp175', 'feeLearn175', 'combo175', 'macroGhost']) assert.ok(k in b.data, k);
  assert.doesNotMatch(JSON.stringify(b), /sk-secret|"sec"/);
  // 서비스 워커
  const sw = read('app/sw.js');
  assert.match(sw, /const V = 'pt-v228.294'/);
  for (const f2 of ['proof175', 'kimp', 'macro', 'feelearn', 'combo', 'widescan', 'v175']) assert.ok(sw.includes(`'js/${f2}.js'`), f2);
  // 새 바깥 주소 없음: 바이낸스는 이미 쓰던 api.binance.com 만
  for (const f2 of ['kimp', 'macro', 'feelearn', 'combo', 'widescan', 'v175', 'proof175']) assert.doesNotMatch(read(`app/js/${f2}.js`), /https?:\/\//, f2);
  const md = read('app/README.md');
  assert.match(md, /v175/); assert.match(md, /김프/); assert.match(md, /FOMC/); assert.match(md, /×1\.5/);
});
