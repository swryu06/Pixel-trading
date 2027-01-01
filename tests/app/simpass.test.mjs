// 🎯🔭 v228.51 시완 통과 순서 · 넓게 훑기 (그림자 → 증명 → 실전 · 되돌리기)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const SP = await import('../../app/js/simpass.js');
const G5 = await import('../../app/js/gate5.js');
const B = await import('../../app/js/backup.js');
const U = await import('../../app/js/settingsui.js');
const H = await import('../../app/js/srvhost.js');
const AN = await import('../../app/js/analog.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const reset = () => { mem.clear(); SP._resetSp(); };
const H1 = 3600e3;

// 통과 = 점수 여유 큼 · 30분 등락 작음 (배울 수 있는 모양)
function dprRows(n, now, o = {}) {
  return Array.from({ length: n }, (_, i) => { const g = (i % 10) / 5 - 0.5, y = g > 0.5 ? 0 : 1; return { at: now - (n - i) * 60e3 * 7, m: `KRW-C${i % 13}`, y, f: { g, r30: y ? 2.5 : 0.4, pos: 60, vw: 0.3, sp: 0.1, by: 55, hr: 10 }, ...o }; });
}

test('모드: 기본 auto · shadow · off · 이상한 값은 auto', () => {
  assert.equal(SP.spMode({}), 'auto'); assert.equal(SP.spMode({ simPass: 'shadow' }), 'shadow'); assert.equal(SP.spMode({ simPass: 'off' }), 'off'); assert.equal(SP.spMode({ simPass: 'x' }), 'auto');
  assert.equal(S.DEFAULT_SETTINGS.simPass, 'auto');
});

test('🎯 로지스틱: 통과 모양을 배움 · 줄이 모자라면 기본률 · Haiku 줄 40개↑(무게 맞출 만큼)면 그 줄만', () => {
  const now = Date.now();
  const m0 = SP.spTrain(dprRows(10, now).map(r => ({ ...r, y: 1 - r.y })), undefined, now);
  assert.equal(m0.w, null); assert.ok(m0.base > 0 && m0.base < 1);
  const rows = SP.spRows(dprRows(200, now), []);
  assert.equal(rows.length, 200);
  const m = SP.spTrain(rows, undefined, now);
  assert.ok(m.w && m.n === 200 && m.hk === 0);
  const pGood = SP.spProb(m, { g: 1.3, r30: 0.4, pos: 60, vw: 0.3, sp: 0.1, by: 55, hr: 10 }), pBad = SP.spProb(m, { g: -0.4, r30: 2.5, pos: 60, vw: 0.3, sp: 0.1, by: 55, hr: 10 });
  assert.ok(pGood > 0.7 && pBad < 0.3, `${pGood} ${pBad}`);
  // Haiku 줄 (꼬리표) 30개↑ → 그 줄만 (여기선 모두 거절 → 낮게)
  // 🔧 검사: 30~39줄이면 Haiku 줄만으론 무게를 못 맞춤 → 전체 줄로 (P 가 모두 같아지지 않게)
  const hk35 = Array.from({ length: 35 }, (_, i) => ({ at: now - i * 60e3, m: 'KRW-H', y: 0, hk: 1, f: { g: 1.3, r30: 0.4, hr: 10 } }));
  const m35 = SP.spTrain([...rows, ...hk35], undefined, now);
  assert.equal(m35.hk, 0); assert.ok(m35.w, '무게 있음'); assert.equal(m35.n, 235);
  assert.notEqual(SP.spProb(m35, { g: 1.3, r30: 0.4, pos: 60, vw: 0.3, sp: 0.1, by: 55, hr: 10 }), SP.spProb(m35, { g: -0.4, r30: 2.5, pos: 60, vw: 0.3, sp: 0.1, by: 55, hr: 10 }));
  const hk = Array.from({ length: 45 }, (_, i) => ({ at: now - i * 60e3, m: 'KRW-H', y: 0, hk: 1, f: { g: 1.3, r30: 0.4, hr: 10 } }));
  const m2 = SP.spTrain([...rows, ...hk], undefined, now);
  assert.equal(m2.hk, 1); assert.equal(m2.n, 45); assert.ok(m2.w); assert.ok(SP.spProb(m2, { g: 1.3, r30: 0.4, hr: 10 }) < 0.2);
  // 최근 무게: 오래된 줄은 덜 셈 (반감기 2일)
  const old = Array.from({ length: 60 }, (_, i) => ({ at: now - 20 * 86400e3, m: 'KRW-O', y: 1, f: { g: 0, hr: 10 } })), fresh = Array.from({ length: 60 }, (_, i) => ({ at: now - i * 60e3, m: 'KRW-O', y: 0, f: { g: 0, hr: 10 } }));
  assert.ok(SP.spTrain([...old, ...fresh], undefined, now).base < 0.1);
  assert.ok(SP.isHk({ ace: 'hk' }) && SP.isHk({ hk: 1 }) && !SP.isHk({}));
});

test('기대 순수익: 🎯 → 📐 → 🔎 → 점수판 xr 보정 · 점수 = P × max(0,E) + 탐색', () => {
  assert.equal(SP.spNet({ ev: 0.3, su: { ev: 0.9 } }, null, null), 0.3);
  assert.equal(SP.spNet({ su: { ev: 0.9 } }, null, null), 0.9);
  assert.equal(SP.spNet({}, { sim: { knn: { ev: -0.2 } } }, null), -0.2);
  assert.equal(SP.spNet({}, null, { a: 0.1, b: 0.2, mx: 0 }, 1), 0.3);
  assert.equal(SP.spNet({}, null, null), null);
  const list = Array.from({ length: 40 }, (_, i) => ({ src: 'TEAM', at: new Date().toISOString(), market: 'KRW-A', total: i / 10, need: 1, xr: (i / 10 - 1) * 0.5 }));
  const c = SP.xrCal(list); assert.ok(Math.abs(c.b - 0.5) < 1e-3 && c.n === 40);
  assert.ok(SP.spScore(0.8, 0.5) > SP.spScore(0.3, 0.5));
  assert.ok(SP.spScore(0.8, -1) > 0 && SP.spScore(0.8, -1) < 0.05, '기대 − 면 탐색 몫만');
  assert.ok(SP.spScore(0.5, 0, 0) > SP.spScore(0.5, 0, 100), '드물게 본 코인 조금 더');
});

const isCut = b => b.cs != null && b.cs <= 1;
const pf = r => G5.odPick(r, isCut, 5), grp = b => (b.cs > 1 ? 0 : 1);
function board(now) {
  return [
    { market: 'KRW-A', name: 'A', total: 2.0, cs: 2, ev: -0.5 },
    { market: 'KRW-B', name: 'B', total: 1.8, cs: 2, ev: 0.1 },
    { market: 'KRW-L', name: 'L', total: 1.7, cs: 0.5, ev: 2 }, // 🤖 걸러질 후보 (자리 안 씀)
    { market: 'KRW-C', name: 'C', total: 1.6, cs: 2, ev: 0.2 },
    { market: 'KRW-D', name: 'D', total: 1.5, cs: 2, ev: 0.6 },
    { market: 'KRW-E', name: 'E', total: 1.4, cs: 2, ev: 0.9 },
    { market: 'KRW-F', name: 'F', total: 1.3, cs: 2, ev: 1.2 },
  ];
}

test('① 그림자: 지금 순서 그대로 쓰고 두 순서의 심사 3자리를 기록 · 앞 5개·🤖 처리 그대로 (안에서 순서만) · 결과는 3자리 후보에만', () => {
  reset(); const now = Date.now();
  const rk = board(now), o = SP.spMeet({ ranked: pf(rk), grp, isCut, feat: b => ({ g: b.total - 1, hr: 10 }), cfg: {}, via: 'meet', now });
  assert.deepEqual(o.cands.map(b => b.market), pf(rk).map(b => b.market), '그림자 = 예전 순서');
  assert.equal(o.live, false);
  assert.deepEqual(o.rec.cur, ['KRW-A', 'KRW-B', 'KRW-C']);
  assert.deepEqual(o.rec.nw, ['KRW-E', 'KRW-D', 'KRW-C'], '기대 순수익 큰 순 (P 같음) · 앞 5개 밖(F)은 안 들어옴');
  assert.ok(!o.rec.nw.includes('KRW-L') && !o.rec.cur.includes('KRW-L'), '🤖 후보는 자리 안 씀');
  assert.equal(new Set(o.cands.map(b => b.market)).size, o.cands.length);
  assert.equal(SP.spSeen('KRW-A', false, { now: now + 1000 }), true);
  assert.equal(SP.spSeen('KRW-Z', true, { now: now + 1000 }), false, '3자리 밖');
  assert.deepEqual(SP.spLog().at(-1).r, { 'KRW-A': 0 });
  // 끔 · 긴급 회의는 기록 없음
  const n0 = SP.spLog().length;
  assert.equal(SP.spMeet({ ranked: pf(rk), grp, isCut, cfg: { simPass: 'off' }, via: 'meet', now }).rec, null);
  assert.equal(SP.spMeet({ ranked: pf(rk), grp, isCut, cfg: {}, via: 'instant', now }).rec, null);
  assert.equal(SP.spLog().length, n0);
});

test('① 실전: 증명돼 켜지면 새 순서 (같은 후보 묶음 · 순서만) · ⚙ 그림자면 안 씀 · 쉬는 중이면 안 씀', () => {
  reset(); const now = Date.now();
  S.save('simPassSt', { on: true, onAt: now - H1 });
  const rk = board(now), o = SP.spMeet({ ranked: pf(rk), grp, isCut, feat: () => ({ hr: 10 }), cfg: {}, via: 'meet', now });
  assert.equal(o.live, true); assert.deepEqual(o.cands.map(b => b.market), ['KRW-E', 'KRW-D', 'KRW-C', 'KRW-B', 'KRW-A', 'KRW-L'], '🤖 후보는 뒤 묶음 그대로');
  assert.deepEqual(new Set(o.cands.map(b => b.market)), new Set(pf(rk).map(b => b.market)), '같은 후보 묶음');
  assert.equal(SP.spMeet({ ranked: pf(rk), grp, isCut, cfg: { simPass: 'shadow' }, via: 'meet', now }).live, false);
  S.save('simPassSt', { on: true, offUntil: now + H1 });
  assert.equal(SP.spLive({}, SP.spState(), now), false);
});

// 가짜 회의 기록: 새 순서 후보가 더 잘 통과하고 xr 도 나음
function seed(now, n = 45) {
  const log = [], list = [];
  for (let i = 0; i < n; i++) {
    const at = now - 5 * H1 - i * 10 * 60e3, cur = [`KRW-A${i}`, `KRW-B${i}`, `KRW-C${i}`], nw = [`KRW-C${i}`, `KRW-D${i}`, `KRW-E${i}`];
    const p = { [cur[0]]: 0.1, [cur[1]]: 0.1, [cur[2]]: 0.6, [nw[1]]: 0.6, [nw[2]]: 0.5 };
    // 심사(지금 순서): A·B 거절 · C 는 둘 중 하나 통과
    log.push({ k: 'm', at, cur, nw, live: 0, p, e: {}, f: {}, r: { [cur[0]]: 0, [cur[1]]: 0, [cur[2]]: i % 2 } });
    for (const [m, xr] of [[cur[0], -0.4], [cur[1], -0.3], [cur[2], 0.3], [nw[1], 0.4 + (i % 3) * 0.1], [nw[2], 0.2]]) list.push({ src: 'TEAM', at: new Date(at + 60e3).toISOString(), market: m, xr });
  }
  return { log: log.sort((a, b) => a.at - b.at), list };
}

test('✅ 증명: 다른 회의 40번↑ · 예측·실제 통과율 새 > 지금 · xr 짝 t > −0.5 → 실전 (한 번 말함)', () => {
  reset(); const now = Date.now();
  const { log, list } = seed(now, 30);
  const g0 = SP.spEval({ log, list, now });
  assert.equal(g0.n, 30); assert.equal(g0.proven, false, '40번 전');
  const s = seed(now, 45), g = SP.spEval({ log: s.log, list: s.list, now });
  assert.equal(g.n, 45); assert.ok(g.pn > g.pc, `${g.pn} ${g.pc}`); assert.ok(g.rn > g.rc, `${g.rn} ${g.rc}`); assert.ok(g.t > 0); assert.equal(g.proven, true);
  // 실제 통과율이 같으면(버린 후보도 같은 비율) 증명 안 됨
  const flat = s.log.map(r => ({ ...r, r: Object.fromEntries(Object.keys(r.r).map(m => [m, 0])) }));
  assert.equal(SP.spEval({ log: flat, list: s.list, now }).proven, false);
  // xr 이 확실히 나쁘면 안 됨
  const badL = s.list.map(p => (/KRW-[DE]/.test(p.market) ? { ...p, xr: -1 - Math.random() } : p));
  assert.equal(SP.spEval({ log: s.log, list: badL, now }).proven, false);
  S.save('simPassLog', s.log);
  const t = SP.spTick({}, { now, list: s.list, trs: [] });
  assert.match(t.say, /시완 통과 순서 증명/); assert.equal(SP.spState().on, true);
  assert.equal(SP.spTick({}, { now: now + 60e3, list: s.list, trs: [] }), null, '10분 안 다시 안 봄');
  // ⚙ 그림자만이면 켜지 않음
  reset(); S.save('simPassLog', s.log); assert.equal(SP.spTick({ simPass: 'shadow' }, { now, list: s.list, trs: [] }), null); assert.notEqual(SP.spState().on, true);
});

test('↩ 되돌리기: 실전 회의 20번 산 거래 합 < 0 이고 지금 순서 추정보다 나쁘면 3일 그림자', () => {
  reset(); const now = Date.now(), log = [], list = [], trs = [];
  for (let i = 0; i < 22; i++) {
    const at = now - 5 * H1 - i * 10 * 60e3, cur = [`KRW-A${i}`], nw = [`KRW-N${i}`];
    log.push({ k: 'm', at, cur, nw, live: 1, p: { [cur[0]]: 0.5, [nw[0]]: 0.6 }, r: { [nw[0]]: 1 } });
    list.push({ src: 'TEAM', at: new Date(at).toISOString(), market: cur[0], xr: 0.2 });
    trs.push({ market: nw[0], opened: new Date(at + 2 * 60e3).toISOString(), pct: -0.5, mode: 'live' });
  }
  S.save('simPassLog', log.sort((a, b) => a.at - b.at)); S.save('simPassSt', { on: true, onAt: now - 10 * H1, w: true });
  const t = SP.spTick({}, { now, list, trs });
  assert.match(t.say, /3일 그림자로 되돌립니다/); const st = SP.spState();
  assert.equal(st.on, false); assert.equal(st.w, false); assert.ok(st.offUntil > now + 2.9 * 86400e3);
  assert.equal(SP.spLive({}, st, now), false);
  // 합은 − 지만 지금 순서 추정이 더 나쁘면 그대로
  reset(); const list2 = list.map(p => ({ ...p, xr: -2 }));
  S.save('simPassLog', log); S.save('simPassSt', { on: true, onAt: now - 10 * H1 });
  assert.equal(SP.spTick({}, { now, list: list2, trs }), null); assert.equal(SP.spState().on, true);
  // 순서 추정: 차례로 심사 · 통과하면 멈춤
  assert.deepEqual(SP.seqEv(['a', 'b'], { a: 0.5, b: 0.5 }, {}, { a: 1, b: 2 }), { buy: 0.75, val: 1 });
  assert.deepEqual(SP.seqEv(['a', 'b'], { a: 0.5, b: 0.5 }, { a: 1 }, { a: 1, b: 2 }), { buy: 1, val: 1 });
});

const c5 = (n = 40, px = 100) => Array.from({ length: n }, (_, i) => ({ t: new Date(Date.parse('2026-12-26T00:00:00Z') + i * 5 * 60e3 + 9 * H1).toISOString().slice(0, 19), open: px, high: px * 1.002, low: px * 0.998, close: px * (1 + i * 0.0005), volume: 10 }));
test('🔭 넓게 훑기: 깊게 볼 자리 밖 다음 30개 중 10개씩 돌아가며 · 들고 있는·막힌 코인 뺌 · ⚙ 끔이면 없음', () => {
  reset();
  const w1 = { list: Array.from({ length: 80 }, (_, i) => ({ market: `KRW-X${i}` })) }, pool = w1.list.slice(0, 30).map(x => x.market);
  const sp = { held: ['KRW-X31'], blk: ['KRW-X32'] };
  const a = SP.spWideList(w1, pool, {}, sp), b = SP.spWideList(w1, pool, {}, sp), c = SP.spWideList(w1, pool, {}, sp), d = SP.spWideList(w1, pool, {}, sp);
  assert.equal(a.length, 10); assert.ok(!a.includes('KRW-X31') && !a.includes('KRW-X32'));
  for (const x of [...a, ...b, ...c]) assert.ok(!pool.includes(x));
  assert.equal(new Set([...a, ...b, ...c]).size, 30, '세 번이면 30개 다 봄');
  assert.deepEqual(d, a, '돌아옴');
  assert.ok(Math.max(...[...a, ...b, ...c].map(m => +m.slice(5))) <= 61);
  assert.deepEqual(SP.spWideList(w1, pool, { simPass: 'off' }, sp), []);
  assert.deepEqual(SP.spWideList(w1, pool, {}, null), [], '엔진 자료 없으면 (유령 스캔) 안 함');
});

test('🔧 검사: 🆕 신규 감시 코인은 넓게 훑기에 안 들어감 (📐 자리 검사·×0.5 없이 후보가 되지 않게)', () => {
  reset();
  const w1 = { list: Array.from({ length: 40 }, (_, i) => ({ market: `KRW-X${i}` })) }, pool = w1.list.slice(0, 30).map(x => x.market);
  const skip = w1.list.slice(30, 35).map(x => x.market);
  for (let k = 0; k < 3; k++) { const a = SP.spWideList(w1, pool, {}, { held: [], blk: [] }, { skip, log: [] }); assert.ok(a.length && !a.some(m => skip.includes(m)), a.join()); }
  const mk = read('app/js/market.js');
  assert.match(mk, /spXs = spWideList\(w1, pool, cfg, wide\?\.sp, \{ skip: lstWatching\(\) \}\)/);
});

test('🔧 검사: 채점 못 한 바꾼 코인은 65분 뒤 다음 훑기에 먼저 (최대 3개 · 들고 있는·막힌·목록 밖 코인 빼고) → 오른 코인만 채점되는 쏠림 없음', () => {
  reset(); const now = Date.now();
  const w1 = { list: Array.from({ length: 80 }, (_, i) => ({ market: `KRW-X${i}` })) }, pool = w1.list.slice(0, 30).map(x => x.market);
  const xs = ms => ms.map(m => ({ m, px: 100, st: 0.8, tg: 1.6 }));
  const log = [
    { k: 'w', at: now - 70 * 60e3, x: xs(['KRW-X70', 'KRW-X71', 'KRW-X72', 'KRW-X73']) },
    { k: 'w', at: now - 90 * 60e3, x: [{ m: 'KRW-X74', xn: 0.2 }, { m: 'KRW-X75', xn: null }, ...xs(['KRW-NOPE', 'KRW-X31'])] },
    { k: 'w', at: now - 30 * 60e3, x: xs(['KRW-X76']) }, { k: 'w', at: now - 17 * H1, x: xs(['KRW-X77']) },
  ];
  const a = SP.spWideList(w1, pool, {}, { held: ['KRW-X31'], blk: [] }, { log, now });
  assert.deepEqual(a.slice(0, 3), ['KRW-X70', 'KRW-X71', 'KRW-X72'], '최대 3개 먼저');
  for (const m of ['KRW-X73', 'KRW-X74', 'KRW-X75', 'KRW-NOPE', 'KRW-X31', 'KRW-X76', 'KRW-X77']) assert.ok(a.indexOf(m) < 0 || a.indexOf(m) >= 3, m);
  assert.ok(!a.includes('KRW-X31') && !a.includes('KRW-NOPE'));
  assert.ok(a.length <= 13);
});

test('🔧 검사: 5분봉 기억은 1시간 안에 다시 받아도 합친 봉을 기억에 남김 (🔭 채점이 최신 봉을 봄)', async () => {
  const MK = await import('../../app/js/market.js');
  MK._resetHist();
  const bar = (i, px = 100) => ({ t: new Date(Date.parse('2026-12-26T00:00:00Z') + i * 5 * 60e3 + 9 * H1).toISOString().slice(0, 19), open: px, high: px, low: px, close: px, volume: 1 });
  const api = { candles: async () => [] };
  const t0 = Date.now();
  await MK.history5(api, 'KRW-Q', [bar(0), bar(1)], t0);
  assert.equal(MK.hist5Bars('KRW-Q'), 2);
  const got = await MK.history5(api, 'KRW-Q', [bar(1), bar(2), bar(3)], t0 + 10 * 60e3);
  assert.equal(got.length, 4); assert.equal(MK.hist5Bars('KRW-Q'), 4, '합친 봉을 기억에도');
  MK._resetHist();
});

test('🔭 바꾸기: 그림자면 후보 그대로(기록만) · 실전(①+② 증명)이면 낮은 후보를 더 나은 코인으로 · 고른·부른 코인·개수 그대로', () => {
  reset(); const now = Date.now();
  const mk = (m, ev, o = {}) => ({ market: m, name: m.slice(4), c5: c5(), f: { price: 100 }, sim: { price: 100, stopPct: 0.8, targetPct: 1.6, rtPct: 0.2 }, su: { ev }, ...o });
  const picks = [mk('KRW-P1', 0.9), mk('KRW-P2', -1, { fav: true }), mk('KRW-P3', -0.5), mk('KRW-P4', 0.1)], xs = [mk('KRW-X1', 1.5), mk('KRW-X2', 0.3), mk('KRW-P1', 3)];
  const out = SP.spWide(picks, xs, {}, { now });
  assert.equal(out, picks, '그림자: 같은 목록');
  const rec = SP.spLog().at(-1); assert.equal(rec.k, 'w'); assert.equal(rec.live, 0);
  assert.deepEqual(rec.x.map(x => x.m), ['KRW-X1', 'KRW-X2']); assert.deepEqual(rec.o.map(o => o.m), ['KRW-P3', 'KRW-P4']);
  assert.ok(!rec.o.some(o => o.m === 'KRW-P2'), '고른 코인은 안 바꿈');
  S.save('simPassSt', { on: true, w: true });
  const live = SP.spWide(picks, xs, {}, { now });
  assert.equal(live.length, 4); assert.deepEqual(live.map(p => p.market), ['KRW-P1', 'KRW-P2', 'KRW-X1', 'KRW-X2']);
  assert.ok(live[2].spx === 1);
  S.save('simPassSt', { on: true, w: false });
  assert.equal(SP.spWide(picks, xs, {}, { now }), picks, '② 증명 전엔 ① 실전이어도 안 바꿈');
  assert.equal(SP.spWide(picks, xs, { simPass: 'off' }, { now }), picks);
});

test('🔭 그림자 채점: 바꿀 코인 = 5분봉 기억으로 규칙대로 60분 (비용 뺌) · 바뀔 후보 = 시완 기록 xn · 40번↑ 짝 t > −0.5', () => {
  reset(); const now = Date.now(), at = now - 3 * H1;
  const bars = Array.from({ length: 30 }, (_, i) => { const t = new Date(at + i * 5 * 60e3 + 9 * H1).toISOString().slice(0, 19); return { t, open: 100, high: 100.1 + i * 0.2, low: 99.9, close: 100 + i * 0.2 }; });
  SP.spBars(m => (m === 'KRW-X' ? bars : null));
  const log = [{ k: 'w', at, x: [{ m: 'KRW-X', px: 100, st: 0.8, tg: 1.6, rt: 0.2 }, { m: 'KRW-Y', px: 100, st: 0.8, tg: 1.6, rt: 0.2 }], o: [{ m: 'KRW-O' }] }];
  assert.equal(SP.spGradeWide(log, now), 1);
  const w60 = bars.filter(k => { const t = Date.parse(k.t + '+09:00'); return t >= at && t < at + 60 * 60e3; });
  assert.equal(log[0].x[0].xn, Math.round((AN.exitWalk(100, w60, 0.8, 1.6, { rt: 0.2 }) - 0.2) * 1000) / 1000); assert.equal(log[0].x[1].xn, undefined, '봉 없으면 기다림');
  const W = Array.from({ length: 42 }, (_, i) => ({ k: 'w', at: now - 3 * H1 - i * 60e3, x: [{ m: 'KRW-X', xn: 0.3 + (i % 3) * 0.1 }], o: [{ m: `KRW-O${i}` }] }));
  S.save('simcal', W.map((r, i) => ({ at: new Date(r.at).toISOString(), market: `KRW-O${i}`, xn: 0.1 })));
  const g = SP.spEval({ log: W, list: [], now });
  assert.equal(g.wn, 42); assert.equal(g.wProven, true); assert.equal(g.wc, 1);
  // 🔧 검사: 채점 못 한 코인(null · 아직 없음)이 10% 넘으면 증명 안 됨 (오른 코인만 채점되는 쏠림)
  const W2 = W.map((r, i) => (i % 5 === 0 ? { ...r, x: [{ m: 'KRW-X', xn: 0.5 }, { m: 'KRW-Z', xn: null }] } : i % 7 === 0 ? { ...r, x: [{ m: 'KRW-X', xn: 0.5 }, { m: 'KRW-Z' }] } : r));
  const g2 = SP.spEval({ log: W2, list: [], now });
  assert.equal(g2.wn, 42); assert.ok(g2.wc < 0.9, String(g2.wc)); assert.equal(g2.wProven, false);
});

test('🔌 엔진 고리: 훑기 자료에 들고 있는·대기·결재·업비트 막힘 코인 · ⚙ 끔이면 그대로', () => {
  reset();
  function E() {} E.prototype.v175Wide = function () { return { px5: { a: 1 } }; };
  SP.installSp(E); SP.installSp(E);
  const e = new E(); e.cfg = { protect: false }; e.st = { positions: [{ market: 'KRW-H' }], pending: { market: 'KRW-P' }, waits: [{ market: 'KRW-W' }], upBlock: { 'KRW-U': Date.now() + 1e6, 'KRW-OLD': 1 } };
  const w = e.v175Wide();
  assert.deepEqual(w.px5, { a: 1 }); assert.deepEqual(w.sp.held, ['KRW-H', 'KRW-P', 'KRW-W']); assert.deepEqual(w.sp.blk, ['KRW-U']);
  e.cfg = { simPass: 'off' }; assert.equal(e.v175Wide().sp, undefined);
});

test('📋 현황판 한 줄 · ☁️ 서버 요약 (작게 · 고침)', () => {
  reset();
  const x = SP.spSum({}, Date.now());
  assert.match(SP.spLine(x), /^🎯 시완 통과 순서: 그림자 0\/40 · 새 순서 통과율 — vs 지금 —/);
  assert.match(SP.spLine(SP.spIn({ mode: 'auto', on: false, n: 12, rn: 0.42, rc: 0.3 })), /그림자 12\/40 · 새 순서 통과율 42% vs 지금 30%/);
  assert.match(SP.spLine(SP.spIn({ mode: 'auto', on: true, w: true, n: 50 })), /실전 \(새 순서 · 🔭 넓게 훑기\)/);
  assert.match(SP.spLine({ mode: 'off' }), /끔/);
  assert.equal(SP.spIn(null), null); assert.equal(SP.spIn({ mode: 'zz', n: -3 }).mode, 'auto');
  assert.match(SP.spHtml(x), /class="note simpass"/);
  const o = H.spOut({ cfg: {} }); assert.equal(o.mode, 'auto'); assert.equal(o.n, 0);
  assert.ok('sp' in H.stSlice({ cfg: {}, st: {}, equity: () => 0 }, { trades: [] }));
});

test('⚙ 설정 네 곳 · 💾 LEVER_KEYS · SW · README · 엔진·회의·훑기 고리', () => {
  const f = U.FIELDS.simPass; assert.ok(f && f[0] === 'proof' && f[1].length <= 24 && f[2].length <= 40, JSON.stringify(f));
  const html = read('app/index.html'), main = read('app/js/main.js');
  assert.match(html, /<select name="simPass"><option value="auto">[^<]*<\/option><option value="shadow">[^<]*<\/option><option value="off">/);
  assert.match(main, /f\.elements\.simPass\.value = \['shadow', 'off'\]\.includes\(c\.simPass\)/); assert.match(main, /c\.simPass = \['shadow', 'off'\]\.includes\(f\.elements\.simPass\.value\)/);
  assert.match(main, /S\.srvView\?\.\(\) \? engine\.st\?\.spView : spSum\(engine\.cfg/); assert.match(main, /\+ spBoard\(\)/);
  assert.match(read('app/js/viewer.js'), /st\.spView = M\.sp \? spIn\(M\.sp\) : undefined;/);
  for (const k of ['simPassSt', 'simPassLog']) assert.ok(B.LEVER_KEYS.includes(k), k);
  assert.match(read('app/sw.js'), /'js\/simpass\.js'/);
  const rd = read('app/README.md'); assert.ok(rd.indexOf('## v228.62 🎯 시완 통과 순서 · 🔭 더 넓게 훑기') >= 0 && rd.indexOf('## v228.62 🎯 시완 통과 순서 · 🔭 더 넓게 훑기') < rd.indexOf('\n## v228.50'));
  const eng = read('app/js/engine.js'); assert.ok(eng.trimEnd().endsWith("installSp(Engine);"), '엔진 맨 끝');
  const ag = read('app/js/agents.js');
  assert.match(ag, /cands = od \? mixOd\(spOd\(odPick\(hiUp\(openRank\(board\.filter\(b => odF\(b\)\)\)\), b => isLowCut\(b, Number\.isFinite\(ctx\.lowCut\) \? ctx\.lowCut : null\), OPEN\.pool\)\)\) : over\.slice\(0, maxReview\(ctx\.cfg\)\)/, '앞 5개(🤖 처리 gate5)는 그대로 · 그 안에서 순서만');
  assert.match(ag, /grp: b => \(Number\.isFinite\(b\?\.cs\) && !\(b\.cs > 1\) \? 1 : 0\)/, '코드 점수 1 넘는 후보 먼저 (묶음 안에서만)');
  assert.match(ag, /catch \{ return cs; \} \};/, '실패하면 예전 순서');
  const mk = read('app/js/market.js');
  assert.match(mk, /await mapLimit\(\[\.\.\.pool, \.\.\.spXs\], 6,/); assert.match(mk, /picks = spWide\(picks, scoredX, cfg, \{ log \}\)/);
  assert.match(mk, /if \(scalp && w1 && !ghost\) \{ try \{ spXs = spWideList\(w1, pool, cfg, wide\?\.sp, /);
});

// 🔧 v228.51 검사: 회의 단위 — 실전 새 순서여도 심사(승우 판정)는 최대 3개 · 심사 받은 후보는 앞 5개(odPick) 안
test('🔧 검사: runResearch 실전 새 순서 → 판정 ≤ 3번 · 심사 후보 ⊂ 앞 5개 · 순서는 통과 × 기대 순', async () => {
  reset();
  const { runResearch } = await import('../../app/js/agents.js');
  S.save('simPassSt', { on: true, onAt: Date.now() - H1 });
  const pk = (m, name, price, ev) => ({ market: m, name, ticker: { price, chg24h: 1, value24hKRW: 1e10 }, f: { atrPct: 1, trend1h: 'up', price }, q: 0, sim: { knn: { ev } }, book: null });
  const PICKS = [pk('KRW-AAA', '에이', 1000, 0.1), pk('KRW-BBB', '비비', 2000, 0.2), pk('KRW-CCC', '씨씨', 3000, 0.3), pk('KRW-DDD', '디디', 4000, 0.8), pk('KRW-EEE', '이이', 5000, 0.9)];
  const ZEN = { verdict: 'HOLD', conviction: 60, thesis: '논리', key_evidence: [], invalidation: '무효', summary: '판정', risk_codes: ['downtrend'], risk_evidence: 'x' };
  const PLAN = { stop_price: 980, target_price: 1030, size_pct: 50, rationale: '', summary: '계획' };
  const calls = [], llm = { calls, async ask({ who }) {
    calls.push(who);
    const items = PICKS.map((p, i) => ({ market: p.market, score: [2, 1.5, 1, 0.5, 0.2][i], view: '좋음', evidence: ['근거'] }));
    let j;
    if (who === 'VIBE') j = { regime: 'risk_on', summary: '좋음', evidence: [] };
    else if (['TARO', 'DIANA', 'LEVI', 'NOVA'].includes(who)) j = { summary: who, mood: '', news: [], items: who === 'NOVA' ? [] : items };
    else if (who === 'BULL' || who === 'BEAR') return { text: `${who} 의견`, json: null };
    else j = who === 'ZEN' ? ZEN : who === 'ACE' ? { decision: 'HOLD', confidence: 40, summary: '관망' } : PLAN;
    return { json: j, text: '```json\n' + JSON.stringify(j) + '\n```' };
  } };
  const Wt = { ...Object.fromEntries(['DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'].map(a => [a, { n: 20, w: 0 }])), TARO: { n: 20, w: 0.45 } };
  const ctx = { cfg: { ...S.DEFAULT_SETTINGS, codeCrew: false, riskTeam: false, style: 'swing', relayUrl: '', strongFast: false, maxReview: 3, zenCheck: false }, snap: { picks: PICKS, market: {} }, day: { trades: 0, realized: 0 }, openCount: 0,
    window: '21:00', minutesLeft: 150, today: '2026-12-26', weights: Wt, agentLessons: () => [], newsFetch: async () => ({ ok: false, status: 404, text: async () => '' }), communityFetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
    needConf: 65, openDebate: true, odMemo: {}, dpr: { via: 'meet', held: [] } };
  const said = [], io = { busy() {}, say: (a, t) => said.push([a, t]), note() {}, recall: () => [], consensus() {} };
  const r = await runResearch(llm, ctx, io);
  assert.ok(calls.filter(w => w === 'ZEN').length <= 3, '판정 최대 3번');
  const rec = SP.spLog().filter(x => x.k === 'm').at(-1);
  assert.ok(rec && rec.live === 1, '실전 회의 기록');
  assert.notDeepEqual(rec.cur, rec.nw, '순서가 바뀜');
  const reviewed = [r, ...(r.others || [])].map(x => x.market).filter(Boolean);
  assert.ok(reviewed.length >= 1 && reviewed.length <= 3, reviewed.join());
  for (const m of reviewed) assert.ok(PICKS.some(p => p.market === m), m);
  assert.deepEqual(reviewed, rec.nw.slice(0, reviewed.length), '심사 순서 = 새 순서');
  assert.equal(rec.nw[0], 'KRW-EEE');
});
