// 💱 v173 매수호가 대기 지정가 · 🕒 시간대 성적 → 나쁜 시간 새 매수 쉼
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const MK = await import('../../app/js/maker.js');
const HG = await import('../../app/js/hourgate.js');
const { Broker, limsOf, makerTries } = await import('../../app/js/broker.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

// 재현되는 난수
const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const gauss = r => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); };
const D0 = '2026-06-01', dayN = k => new Date(Date.parse(D0 + 'T00:00:00Z') + k * 86400e3).toISOString().slice(0, 10);
const kst = (d, h, m = 0) => Date.parse(`${d}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00+09:00`);
const cell = xs => [xs.length, xs.reduce((a, x) => a + x, 0), xs.reduce((a, x) => a + x * x, 0)];

// ── 💱 대상 매수 ──────────────────────────────────────────────────────────
test('💱 대상: 보통 회의 새 매수만 (정기·재회의·지금 분석) · 급한 매수는 늘 지금 방식', () => {
  for (const via of ['meet', 'remeet', 'manual']) assert.ok(MK.makerOk({ id: 'a', via }), via);
  assert.ok(MK.makerOk({ id: 'a' }), 'via 없으면 정기 회의');
  for (const via of ['fast', 'news', 'theme', 'listing', 'upbit', 'binance', 'surge', 'breakout', 'wait', 'wbreak', 'timing', 'rescue', 'recon']) assert.ok(!MK.makerOk({ id: 'a', via }), via);
  for (const k of ['probe', 'forceProbe', 'fast', 'dip', 'confirm', 'topUp', 'scout', 'urgent']) assert.ok(!MK.makerOk({ id: 'a', via: 'meet', [k]: 1 }), k);
  assert.deepEqual([...MK.MAKER_VIA], ['meet', 'remeet', 'manual']);
});

test('💱 실전 방식: ⚙ 자동 · 실전 · 증명돼 열림 · 🎲 표본(4개 중 1개)은 지금 방식 · 그림자·끔·가상은 안 씀', () => {
  const st = { on: 'p1_20' }, cfg = { ...S.DEFAULT_SETTINGS, mode: 'live' };
  const ids = Array.from({ length: 400 }, (_, i) => `id${i}`), hold = ids.filter(MK.holdout);
  assert.ok(hold.length > 60 && hold.length < 140, `표본 ${hold.length}/400`);
  const id = ids.find(x => !MK.holdout(x));
  assert.deepEqual(MK.makerPlan(cfg, { id, via: 'meet' }, st), { T: 20, skip: false, arm: 'p1_20' });
  assert.deepEqual(MK.makerPlan(cfg, { id, via: 'meet' }, { on: 'p2_60' }), { T: 60, skip: true, arm: 'p2_60' });
  assert.equal(MK.makerPlan(cfg, { id: hold[0], via: 'meet' }, st), null, '🎲 표본');
  assert.equal(MK.makerPlan({ ...cfg, makerBuy: 'shadow' }, { id, via: 'meet' }, st), null);
  assert.equal(MK.makerPlan({ ...cfg, makerBuy: 'off' }, { id, via: 'meet' }, st), null);
  assert.equal(MK.makerPlan({ ...cfg, mode: 'dry' }, { id, via: 'meet' }, st), null);
  assert.equal(MK.makerPlan({ ...cfg, limitBuy: false }, { id, via: 'meet' }, st), null);
  assert.equal(MK.makerPlan(cfg, { id, via: 'fast' }, st), null, '급한 매수');
  assert.equal(MK.makerPlan(cfg, { id, via: 'meet' }, {}), null, '증명 전');
  assert.equal(S.DEFAULT_SETTINGS.makerBuy, 'auto'); assert.equal(S.DEFAULT_SETTINGS.hourGate, 'auto');
});

test('💱 체결 규칙: 시세가 내 매수호가보다 아래(<)여야 체결 · 같은 값은 안 셈 · T초 때 마지막 시세', () => {
  const t0 = 1e12, r = MK.makerRec({ id: 'x', t: t0, m: 'KRW-A', pid: 'x', md: 'live', via: 'meet', bid: 100, ask: 101, px0: 100.5, ref: 101.1 });
  MK.makerSeeOne(r, 100, t0 + 5e3); assert.deepEqual(r.fill, [null, null], '= bid 는 체결 아님');
  MK.makerSeeOne(r, 102, t0 + 15e3);
  MK.makerSeeOne(r, 99.9, t0 + 30e3); assert.deepEqual(r.fill, [null, 30]);
  MK.makerSeeOne(r, 103, t0 + 70e3); // 60초 뒤는 무시
  assert.deepEqual(r.pT, [102, 99.9]); assert.equal(r.n, 3);
  assert.ok(!MK.makerDue(r, t0 + 62e3) && MK.makerDue(r, t0 + 64e3));
  const d = MK.armDelta(r, 1.2);
  assert.equal(d.dF, 1.1); // 101.1 / 100 − 1
  assert.equal(d.p1_20, +((100.5 / 102 - 1) * 100).toFixed(4), 'P1 20초 안 사짐: 20초 늦게 산 만큼');
  assert.equal(d.p2_20, -1.2, 'P2 20초 안 사짐: 이긴 거래를 놓침');
  assert.equal(d.p1_60, 1.1); assert.equal(d.p2_60, 1.1);
  assert.equal(MK.armDelta({ ...r, n: 0 }, 1), null, '시세를 못 봤으면 안 셈');
  assert.equal(MK.makerRec({ t: t0, bid: 0, ask: 1, px0: 1, ref: 1 }), null);
});

test('💱 하루 요약: 같은 코인 60분 안은 한 번 · 실전 매수(lv)는 따로 · 안 판 거래는 기다림 · 날짜 다시 안 읽음', () => {
  const d = dayN(0), mk = (i, h, m, extra = {}) => ({ ...MK.makerRec({ id: 'p' + i, t: kst(d, h), m, pid: 'p' + i, md: 'live', via: 'meet', bid: 100, ask: 100.2, px0: 100.1, ref: 100.25 }), n: 2, fill: [i % 2 ? 5 : null, 10], pT: [100.3, 100], ...extra });
  const log = [mk(1, 10, 'KRW-A'), mk(2, 10, 'KRW-A'), mk(3, 12, 'KRW-B'), mk(4, 13, 'KRW-C', { lv: 'p1_20', avg: 100.1 })];
  log[1].t = log[0].t + 20 * 60e3; // 같은 코인 20분 뒤 → 한 번만
  const pcts = new Map([['p1', 0.5], ['p2', 0.7], ['p3', -0.4], ['p4', 0.2]]);
  const r = MK.summarizeMakerDay(log, pid => pcts.get(pid) ?? null);
  assert.equal(r.f[0], 2, '묶음 2개 (A 한 번 · B)'); assert.equal(r.a.p1_20[0], 2); assert.equal(r.L[0], 1, '실전 매수는 L 칸');
  // 안 판 거래가 있으면 날 끝 + 16시간까지 기다림
  const now1 = Date.parse(dayN(1) + 'T03:00:00Z');
  const R1 = MK.rollMaker(log, new Map([['p1', 0.5]]), [], null, now1);
  assert.equal(R1.stop, d); assert.equal(R1.added.length, 0);
  const R2 = MK.rollMaker(log, pcts, [], null, now1);
  assert.deepEqual(R2.added, [d]); assert.equal(R2.last, dayN(0));
  const R3 = MK.rollMaker(log, pcts, R2.days, R2.last, now1 + 3600e3);
  assert.equal(R3.added.length, 0, '날짜 다시 안 읽음'); assert.equal(R3.days.length, 1);
});

// 날짜 요약 직접 만들기 (방식마다 같은 날 묶음 k 개 · 평균 mu · 흩어짐 sd · 방식끼리 많이 겹침)
function makerDays(nDays, { mu = 0, sd = 0.3, k = 3, seed = 1, p2 = null } = {}) {
  const r = rng(seed), out = [];
  for (let i = 0; i < nDays; i++) {
    const a = {}, base = Array.from({ length: k }, () => gauss(r) * sd);
    for (const arm of MK.ARMS) a[arm] = cell(base.map(b => b + mu + (arm.startsWith('p2') && p2 != null ? p2 - mu : 0) + gauss(r) * sd * 0.5));
    out.push({ d: dayN(i), r: { a, f: [k, 1, 2] } });
  }
  return out;
}
function runMaker(days) {
  let s = {}; const ev = [];
  for (let i = 1; i <= days.length; i++) { const { s: s2, change } = MK.makerStep(s, days.slice(0, i), 0); s = s2; if (change) ev.push({ i, ...change }); }
  return { s, ev };
}
test('💱 가짜 시험 (차이 없는 세계): 180일 동안 우연히 켜지는 비율 ≤ 5%', () => {
  let opens = 0; const N = 160;
  for (let k = 0; k < N; k++) if (runMaker(makerDays(180, { seed: 1000 + k })).ev.some(e => e.kind === 'mopen')) opens++;
  assert.ok(opens / N <= 0.05, `거짓 켜짐 ${opens}/${N}`);
});
test('💱 진짜 이득: 8일↑·2번 연속 뒤 켜짐 (P1 먼저) · 증명이 풀리면 바로 꺼짐', () => {
  const good = makerDays(30, { mu: 0.12, sd: 0.15, k: 4, seed: 7 });
  const { ev } = runMaker(good);
  const o = ev.find(e => e.kind === 'mopen');
  assert.ok(o, JSON.stringify(ev)); assert.ok(o.i >= MK.MAKER.minDays + 1, `날짜 ${o.i}`); assert.ok(o.arm.startsWith('p1'), o.arm);
  // 같은 날 첫 확인만으로는 안 켜짐 (같은 자료 두 번 = 한 번)
  let s = {}; for (let i = 1; i <= o.i - 1; i++) s = MK.makerStep(s, good.slice(0, i), 0).s;
  assert.equal(MK.makerStep(s, good.slice(0, o.i - 1), 0).change, null, '새 날짜 없으면 확인 아님');
  // 나쁜 날이 이어지면 꺼짐
  const bad = [...good.slice(0, o.i), ...makerDays(40, { mu: -0.3, sd: 0.15, k: 4, seed: 9 }).map((x, i) => ({ ...x, d: dayN(o.i + i) }))];
  const { ev: ev2 } = runMaker(bad);
  const c = ev2.find(e => e.kind === 'mclose');
  assert.ok(c && c.i <= o.i + MK.MAKER.closeDays + 2, JSON.stringify(ev2.slice(0, 4)));
});
test('💱 P2 는 P1 보다 같은 날 확실히 나을 때만 · 비슷하면 P1', () => {
  const same = runMaker(makerDays(30, { mu: 0.12, sd: 0.15, k: 4, seed: 11 })).ev.find(e => e.kind === 'mopen');
  assert.ok(same.arm.startsWith('p1'));
  const p2 = runMaker(makerDays(40, { mu: 0.05, p2: 0.5, sd: 0.1, k: 4, seed: 12 })).ev.find(e => e.kind === 'mopen');
  assert.ok(p2 && p2.arm.startsWith('p2'), JSON.stringify(p2));
});
test('💱 엔진 틱: 기록·일지로 닫힌 날 요약 → 증명 · ⚙ 끔이면 증명 기록 지움', () => {
  mem.clear();
  const now = Date.parse(dayN(2) + 'T03:00:00Z');
  const log = [MK.makerRec({ id: 'q1', t: kst(dayN(0), 11), m: 'KRW-A', pid: 'q1', md: 'live', via: 'meet', bid: 100, ask: 100.2, px0: 100.1, ref: 100.25 })];
  log[0].n = 3; log[0].fill = [4, 4];
  S.save('makerLog', log);
  const r = MK.makerTick({ makerBuy: 'auto' }, now, { trades: [{ pid: 'q1', pct: 0.4 }] });
  assert.deepEqual(r.added, [dayN(0)]); assert.equal(MK.makerDaily().length, 1); assert.equal(MK.makerState().last, dayN(1));
  assert.equal(MK.makerTick({ makerBuy: 'auto' }, now + 600e3), null, '하루 한 번');
  S.save('makerBar', { ...MK.makerState(), on: 'p1_20', up: { p1_20: 2 } });
  MK.makerTick({ makerBuy: 'off' }, now + 700e3);
  assert.equal(MK.makerState().on, undefined, '⚙ 끔 → 증명 기록 지움');
  // 카드·📸 줄
  assert.match(MK.makerCard({ makerBuy: 'auto' }), /P1 20초/); assert.equal(MK.makerKit({ makerBuy: 'off' })[0], '⚙ 끔');
});

// ── 💱 실전 주문 경로 (가짜 빗썸) ─────────────────────────────────────────
function fakeApi({ makerFill = 0, rest = 'done', bal = {} } = {}) {
  const calls = [], ords = {}; let n = 0;
  return {
    calls,
    accounts: async () => Object.entries({ KRW: 1e6, ...bal }).map(([currency, b]) => ({ currency, balance: String(b) })),
    orderbook: async () => [{ orderbook_units: [{ bid_price: 1000, ask_price: 1002 }] }],
    buyLimit: async (m, price, vol) => { const u = 'L' + ++n; calls.push(['limit', price, vol]); ords[u] = price === 1000 ? { state: 'cancel', price, vol: makerFill * vol } : { state: rest, price, vol }; return { uuid: u }; },
    buyMarketKRW: async (m, krw) => { calls.push(['market', krw]); ords.M = { state: 'done', price: 1003, vol: krw / 1003 }; return { uuid: 'M' }; },
    order: async u => { const o = ords[u]; return { state: o.state, price: String(o.price), trades: o.vol ? [{ volume: String(o.vol), funds: String(o.vol * o.price) }] : [], paid_fee: '0' }; },
    cancel: async u => { calls.push(['cancel', u]); },
  };
}
const lcfg = { mode: 'live', feePct: 0.04, slippagePct: 0.05, capitalKRW: 1e6 };
test('💱 실전 P1: 매수호가로 일부 사지면 남은 돈은 매도호가 지정가 · 주문 기록에 두 주문 다 (결과 몰라도 두 번 안 삼)', { timeout: 20000 }, async () => {
  const api = fakeApi({ makerFill: 0.4 }), st = { positions: [] };
  const f = await new Broker(api, lcfg).buy(st, 'KRW-A', 100000, 1001, { maker: { T: 20, skip: false } });
  assert.deepEqual(api.calls.map(c => c[0]), ['limit', 'limit'], '매수호가 → 매도호가 지정가 (시장가 없음)');
  assert.equal(api.calls[0][1], 1000); assert.equal(api.calls[1][1], 1002);
  assert.equal(f.mk.T, 20); assert.equal(f.mk.share, +(f.mk.qty / f.qty).toFixed(2)); assert.ok(f.mk.qty > 0 && f.qty > f.mk.qty);
  assert.deepEqual(f.ob, { bid: 1000, ask: 1002 }, '결정 순간 호가 (뒤 지정가가 덮지 않음)');
  assert.ok(f.cost <= 100000 + 1);
  assert.equal((st.orderIntents || []).length, 0, '확인되면 기록 지움');
  // 주문 기록 lims: 두 지정가 다 (오래된 기록 확인 · 남은 주문 취소가 앱 주문을 다 찾음)
  const it = { lims: [{ price: 1000, vol: 1 }, { price: 1002, vol: 2 }] };
  assert.equal(limsOf(it).length, 2); assert.equal(limsOf({ limit: { price: 1, vol: 1 } }).length, 1);
});
test('💱 실전 P2: 하나도 안 사지면 안 삼 (시장가 없음 · makerMiss) · 결과를 모르면 잔고로 (다시 주문 안 함)', { timeout: 20000 }, async () => {
  const api = fakeApi({ makerFill: 0 });
  await assert.rejects(new Broker(api, lcfg).buy({}, 'KRW-A', 100000, 1001, { maker: { T: 20, skip: true } }), e => e.makerMiss === true);
  assert.deepEqual(api.calls.map(c => c[0]), ['limit']);
  // P1 인데 매수호가에 하나도 안 사지면 지금 방식 그대로
  const api2 = fakeApi({ makerFill: 0 });
  const f2 = await new Broker(api2, lcfg).buy({}, 'KRW-A', 100000, 1001, { maker: { T: 20, skip: false } });
  assert.deepEqual(api2.calls.map(c => c[0]), ['limit', 'limit']); assert.equal(f2.mk.qty, 0);
  // 매수호가 주문을 보냈는데 결과를 모름 → 다시 주문 안 하고 잔고로 맞춤
  const api3 = fakeApi({ bal: { A: 0 } }); let k = 0;
  api3.buyLimit = async () => { k++; throw Object.assign(new Error('연결 끊김'), { status: 0 }); };
  api3.accounts = async () => [{ currency: 'KRW', balance: String(1e6 - (k ? 60000 : 0)) }, { currency: 'A', balance: String(k ? 59.9 : 0) }];
  const st3 = { positions: [] };
  const f3 = await new Broker(api3, lcfg).buy(st3, 'KRW-A', 100000, 1001, { maker: { T: 20, skip: false } });
  assert.equal(k, 1, '한 번만 보냄'); assert.ok(f3.recon && f3.qty > 59);
  assert.ok(!api3.calls.some(c => c[0] === 'market'));
  assert.equal(makerTries(20), 15); assert.equal(makerTries(60), 42);
});
test('💱 매도·손절엔 안 씀 · 지정가 끔이면 maker 계획도 무시', { timeout: 20000 }, async () => {
  const src = read('app/js/broker.js'), sell = src.slice(src.indexOf('async sell('), src.indexOf('_shift(st, market, f)'));
  assert.doesNotMatch(sell, /maker/);
  const api = fakeApi();
  await new Broker(api, { ...lcfg, limitBuy: false }).buy({}, 'KRW-A', 100000, 1001, { maker: { T: 20, skip: true } });
  assert.deepEqual(api.calls.map(c => c[0]), ['market']);
  const eng = read('app/js/engine.js');
  assert.match(eng, /const mk = !hand && !scoutPos \? this\.makerPre\?\.\(p\) : null/);
  assert.equal((eng.match(/maker: mk\.plan/g) || []).length, 1, '실전 매수호가 대기는 approveNow 한 곳만');
});

// ── 🕒 시간대 ────────────────────────────────────────────────────────────
test('🕒 칸·문구: 한국 시각 3시간 칸 · "🕒 이 시간대 새 매수 쉼 (21~24시 · 증명)"', () => {
  assert.equal(HG.blockOf(kst('2026-06-01', 22, 30)), 7); assert.equal(HG.blockOf(kst('2026-06-01', 0, 5)), 0); assert.equal(HG.blockOf(kst('2026-06-01', 9)), 3);
  assert.equal(HG.hourMsg(7), '🕒 이 시간대 새 매수 쉼 (21~24시 · 증명)');
  assert.equal(HG.hourMsg(0), '🕒 이 시간대 새 매수 쉼 (0~3시 · 증명)');
  assert.equal(HG.blockLab(3), '09~12시');
});
test('🕒 줄: 기준 넘은 점수판 후보 + 실제 거래 · 같은 코인 60분 안은 한 번 · 가상·직접 구분 없이 손 매매만 뺌', () => {
  const d = dayN(0), at = h => new Date(kst(d, h)).toISOString();
  const list = [{ src: 'TEAM', market: 'KRW-A', at: at(22), total: 2, need: 1.5, xr: -0.5 }, { src: 'TEAM', market: 'KRW-B', at: at(22), total: 1, need: 1.5, xr: 3 }, { src: 'TARO', market: 'KRW-C', at: at(22), xr: 1 }];
  const tl = [{ market: 'KRW-A', opened: new Date(kst(d, 22) + 30e3).toISOString(), pct: -0.6 }, { market: 'KRW-D', opened: at(10), pct: 5 }, { market: 'KRW-E', opened: at(10), pct: 1, mode: 'hand' }];
  const rows = HG.hourRows(list, tl);
  assert.equal(rows.length, 3, '기준 아래·다른 직원·손 매매 뺌');
  const r = HG.summarizeHourDay(rows);
  assert.deepEqual(r.b[7], [1, -0.5, 0.25], '회의 줄과 그 회의로 산 거래는 한 번'); assert.deepEqual(r.b[3], [1, 2.5, 6.25], '−2~+2.5 로 자름');
});
function hourDays(nDays, { bad = null, mu = -0.4, sd = 0.5, k = 2, seed = 1 } = {}) {
  const r = rng(seed), out = [];
  for (let i = 0; i < nDays; i++) {
    const b = {};
    for (let j = 0; j < HG.HOUR.n; j++) b[j] = cell(Array.from({ length: k }, () => gauss(r) * sd + (j === bad ? mu : 0)));
    out.push({ d: dayN(i), r: { b } });
  }
  return out;
}
function runHour(days) {
  const st = {}; const ev = [];
  for (let i = 1; i <= days.length; i++) for (let b = 0; b < HG.HOUR.n; b++) { const { s, change } = HG.hourStep(st[b], days.slice(0, i), b, 0); st[b] = s; if (change) ev.push({ i, ...change }); }
  return { st, ev };
}
test('🕒 가짜 시험 (차이 없는 세계): 180일 동안 어느 칸이든 우연히 쉬는 비율 ≤ 5%', () => {
  let offs = 0; const N = 80;
  for (let k = 0; k < N; k++) if (runHour(hourDays(180, { seed: 500 + k })).ev.some(e => e.kind === 'hoff')) offs++;
  assert.ok(offs / N <= 0.05, `거짓 쉼 ${offs}/${N}`);
});
test('🕒 진짜 나쁜 칸: 8일↑·2번 연속 뒤 그 칸만 쉼 · 좋아지면 다시 삼', () => {
  const days = hourDays(40, { bad: 7, mu: -0.6, sd: 0.3, k: 3, seed: 3 });
  const { ev } = runHour(days);
  const off = ev.filter(e => e.kind === 'hoff');
  assert.ok(off.length >= 1 && off.every(e => e.b === 7), JSON.stringify(off)); assert.ok(off[0].i >= HG.HOUR.minDays + 1);
  const more = [...days.slice(0, off[0].i), ...hourDays(60, { sd: 0.3, k: 3, seed: 4 }).map((x, i) => ({ ...x, d: dayN(off[0].i + i) }))];
  const on = runHour(more).ev.find(e => e.kind === 'hon' && e.b === 7);
  assert.ok(on, '쉰 뒤 좋아지면 다시');
});
test('🕒 엔진: 쉬는 칸이면 코인이 정해진 매수만 막음 (회의·손절·매도는 그대로) · ⚙ 그림자·끔이면 안 막음', async () => {
  mem.clear();
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  const b = HG.blockOf(Date.now());
  S.save('hourBar', { bl: { [b]: { off: true } } });
  e.cfg = { ...e.cfg, hourGate: 'auto' };
  const ph = e.ph();
  assert.equal(e.block(ph, 'KRW-BTC'), HG.hourMsg(b));
  assert.notEqual(e.block(ph), HG.hourMsg(b), '회의 자체는 안 막음 (기록이 쌓이게)');
  e.cfg = { ...e.cfg, hourGate: 'shadow' }; assert.notEqual(e.block(ph, 'KRW-BTC'), HG.hourMsg(b));
  e.cfg = { ...e.cfg, hourGate: 'off' }; assert.notEqual(e.block(ph, 'KRW-BTC'), HG.hourMsg(b));
  assert.match(HG.hourCard({ hourGate: 'auto' }), /21~24시/); assert.equal(HG.hourKit({ hourGate: 'auto' })[0].startsWith('✓ 쉼'), true);
  // 손절·매도 길은 block 을 안 거침
  const eng = read('app/js/engine.js'), close = eng.slice(eng.indexOf('  async close(pos, why, px'), eng.indexOf('  async close(pos, why, px') + 3000);
  assert.doesNotMatch(close, /this\.block\(/);
});
test('🕒 엔진 틱: 닫힌 날만 · 하루 한 번 · ⚙ 끔이면 증명 지움', () => {
  mem.clear();
  const d = dayN(0), now = Date.parse(dayN(1) + 'T20:00:00Z');
  S.save('preds', [{ src: 'TEAM', market: 'KRW-A', at: new Date(kst(dayN(-1), 10)).toISOString(), total: 2, need: 1.5, xr: 0.1 }, { src: 'TEAM', market: 'KRW-A', at: new Date(kst(d, 22)).toISOString(), total: 2, need: 1.5, xr: -0.3 }]);
  S.save('journal', []);
  const r = HG.hourTick({ hourGate: 'auto' }, now);
  assert.deepEqual(r.added, [d], '가장 오래된 날은 건너뜀 (잘렸을 수 있음)');
  assert.equal(HG.hourTick({ hourGate: 'auto' }, now + 60e3), null);
  S.save('hourBar', { ...HG.hourState(), bl: { 7: { off: true } } });
  HG.hourTick({ hourGate: 'off' }, now + 120e3);
  assert.equal(HG.hourState().bl, undefined);
});

// ── 화면·연결 ─────────────────────────────────────────────────────────────
test('📦 v173: ⚙ · 카드 · 칩 · 📸 줄 · 📋 장치 · 서비스 워커 pt-v173 · README', async () => {
  const html = read('app/index.html'), main = read('app/js/main.js'), sw = read('app/sw.js'), readme = read('app/README.md');
  for (const k of ['makerBuy', 'hourGate']) assert.match(html, new RegExp(`name="${k}"`));
  for (const id of ['makercard', 'hourcard', 'hourchip']) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(main, /renderV173\(\)/); assert.match(main, /hourPause\(cfg\)/);
  assert.match(sw, /const V = 'pt-v173'/); for (const f of ['maker', 'hourgate']) assert.match(sw, new RegExp(`'js/${f}\\.js'`));
  assert.match(readme, /## v173 /);
  const { kitRows } = await import('../../app/js/kit.js'), { JOBS } = await import('../../app/js/jobs.js'), { FOLD_KIT } = await import('../../app/js/owner.js');
  const kit = Object.fromEntries(kitRows({ ...S.DEFAULT_SETTINGS, mode: 'dry' }).map(r => [r[3], r]));
  assert.ok(kit.makerbuy && kit.hourgate, '📸 줄');
  assert.ok(JOBS.BLITZ.devices.includes('makerbuy') && JOBS.CONS.devices.includes('hourgate'));
  assert.equal(FOLD_KIT.makercard, 'makerbuy'); assert.equal(FOLD_KIT.hourcard, 'hourgate');
  const eng = read('app/js/engine.js');
  assert.match(eng, /this\.makerTick\?\.\(\); this\.hourTick\?\.\(\)/); assert.match(eng, /this\.makerSee\?\.\(pos\.market, px\)/);
  assert.match(read('app/js/maker.js'), /this\.ui\.say\('BLITZ'/); assert.match(read('app/js/hourgate.js'), /this\.ui\.say\('CONS'/);
});
