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
  for (let e = 6; e <= 20; e += 2) MK.makerSeeOne(r, 102, t0 + e * 1e3);
  MK.makerSeeOne(r, 99.9, t0 + 30e3); assert.deepEqual(r.fill, [null, null], 'bid 아래 한 번은 아직 (작은 매도일 수 있음)');
  MK.makerSeeOne(r, 99.9, t0 + 31e3); assert.deepEqual(r.fill, [null, 31], 'bid 아래 2번째에 체결');
  for (let e = 33; e <= 59; e += 2) MK.makerSeeOne(r, 99.9, t0 + e * 1e3);
  MK.makerSeeOne(r, 103, t0 + 70e3); // 60초 뒤는 무시
  assert.deepEqual(r.pT, [102, 99.9]); assert.equal(r.n, 25);
  assert.ok(!MK.makerDue(r, t0 + 62e3) && MK.makerDue(r, t0 + 64e3));
  const d = MK.armDelta(r, 1.2);
  assert.equal(d.dF, 1.1); // 101.1 / 100 − 1
  assert.equal(d.p1_20, +((100.5 / 102 - 1) * 100).toFixed(4), 'P1 20초 안 사짐: 20초 늦게 산 만큼');
  assert.equal(d.p2_20, -1.2, 'P2 20초 안 사짐: 이긴 거래를 놓침');
  assert.equal(d.p1_60, 1.1); assert.equal(d.p2_60, 1.1);
  assert.equal(MK.armDelta({ ...r, n: 0 }, 1), null, '시세를 못 봤으면 안 셈');
  // 시세가 5초 만에 끊김 (앱 멈춤·일찍 팜): '안 사짐'으로 치지 않고 뺌 (P1·P2 둘 다)
  const s5 = MK.makerRec({ id: 'y', t: t0, m: 'KRW-A', pid: 'y', md: 'live', via: 'meet', bid: 100, ask: 101, px0: 100.5, ref: 101.1 });
  for (let e = 1; e <= 5; e++) MK.makerSeeOne(s5, 100.4, t0 + e * 1e3);
  const d5 = MK.armDelta(s5, -1.5);
  assert.deepEqual([d5.p1_20, d5.p2_20, d5.p1_60, d5.p2_60], [null, null, null, null]);
  assert.equal(MK.summarizeMakerDay([s5], () => -1.5).a, undefined, '증명 칸에 안 들어감');
  assert.equal(MK.makerRec({ t: t0, bid: 0, ask: 1, px0: 1, ref: 1 }), null);
});

test('💱 하루 요약: 같은 코인 60분 안은 한 번 · 실전 매수(lv)는 따로 · 안 판 거래는 기다림 · 날짜 다시 안 읽음', () => {
  const d = dayN(0), mk = (i, h, m, extra = {}) => ({ ...MK.makerRec({ id: 'p' + i, t: kst(d, h), m, pid: 'p' + i, md: 'live', via: 'meet', bid: 100, ask: 100.2, px0: 100.1, ref: 100.25 }), n: 30, k: [10, 30], le: [19.5, 59.5], fill: [i % 2 ? 5 : null, 10], pT: [100.3, 100], ...extra });
  const log = [mk(1, 10, 'KRW-A'), mk(2, 10, 'KRW-A'), mk(3, 12, 'KRW-B'), mk(4, 13, 'KRW-C', { lv: 'p1_20', avg: 100.1 })];
  log[1].t = log[0].t + 20 * 60e3; // 같은 코인 20분 뒤 → 한 번만
  const pcts = new Map([['p1', 0.5], ['p2', 0.7], ['p3', -0.4], ['p4', 0.2]]);
  const r = MK.summarizeMakerDay(log, pid => pcts.get(pid) ?? null);
  assert.equal(r.f[0], 2, '묶음 2개 (A 한 번 · B)'); assert.equal(r.a.p1_20[0], 2); assert.equal(r.L[0], 1, '실전 매수는 L 칸');
  // 60초 실전 매수: 산 뒤엔 이미 60초가 지나 시세(n) 0 → 그래도 L 칸에 셈 (연 뒤 실제 이득 닫기 규칙이 돎)
  const r60 = MK.summarizeMakerDay([{ ...mk(5, 15, 'KRW-D', { lv: 'p1_60', avg: 100.05 }), n: 0 }], () => 0.3);
  assert.equal(r60.L?.[0], 1);
  // 가상(ap: 호가를 시세 양쪽에 둔 값)은 증명 칸에 안 씀 (화면 숫자만)
  const rp = MK.summarizeMakerDay([{ ...mk(1, 10, 'KRW-A'), ap: 1 }], () => 0.5);
  assert.equal(rp.a, undefined); assert.equal(rp.f[0], 1);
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
  api3.orders = async () => []; // 🐞 v226.14 지정가 기록은 빗썸 대기 목록을 읽어 걸린 주문이 없을 때만 잔고로 (목록 조회가 없으면 결과 모름)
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
  assert.equal(HG.blockLab(3), '9~12시'); assert.equal(HG.blockLab(0), '0~3시', '칩·알림·카드 같은 모양');
  assert.equal(HG.hourChip(4), '🕒 12~15시 쉼', '칩은 짧게');
  assert.match(HG.hourText({ kind: 'hoff', b: 0, B: 8, m: -1, pm: -1, pt: -3, crit: 2 }), /^🕒 0~3시/);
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
  e.cfg = { ...e.cfg, hourGate: 'auto', softGate: 'off' }; // 🟠 v228.43 기본(자동)은 ×0.5 로 삼 → 예전 막기는 ⚙ 끔으로 확인 (softgate.test.mjs)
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
test('📦 v173: ⚙ · 카드 · 칩 · 📸 줄 · 📋 장치 · 서비스 워커 pt-v198 · README', async () => {
  const html = read('app/index.html'), main = read('app/js/main.js'), sw = read('app/sw.js'), readme = read('app/README.md');
  for (const k of ['makerBuy', 'hourGate']) assert.match(html, new RegExp(`name="${k}"`));
  for (const id of ['makercard', 'hourcard', 'hourchip']) assert.match(html, new RegExp(`id="${id}"`));
  assert.match(main, /renderV173\(\)/); assert.match(main, /hourPause(Now)?\(cfg\)/);
  assert.match(sw, /const V = 'pt-v228.168'/); for (const f of ['maker', 'hourgate']) assert.match(sw, new RegExp(`'js/${f}\\.js'`));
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

// ── 🔧 v173 검사 결과 반영 ─────────────────────────────────────────────────
test('🔧 💱 눌림·추격·확인 대기로 산 매수는 대기 표시를 지운 뒤에도 매수호가 대기 안 씀', () => {
  for (const k of ['px0', 'dipD', 'ch', 'cfw']) assert.ok(!MK.makerOk({ id: 'a', via: 'meet', [k]: 1 }), k);
  assert.match(read('app/js/engine-shadow.js'), /delete p\.confirm; p\.cfw = 1;/);
  assert.match(read('app/js/engine.js'), /const free = [^\n]*!\(this\.buyN > 0\)/, '매수가 도는 동안 새 회의·대기 작전 안 함');
});
test('🔧 💱 자르기는 양쪽 같은 폭 (±2.5) · 증명 쪽으로 기울지 않음', () => {
  assert.equal(MK.MAKER.lo, -MK.MAKER.hi);
  const r = MK.makerRec({ id: 'z', t: 0, m: 'KRW-A', pid: 'z', md: 'live', via: 'meet', bid: 100, ask: 100.1, px0: 100, ref: 100 });
  for (let e = 1; e <= 60; e += 1.5) MK.makerSeeOne(r, 100.05, e * 1e3);
  assert.equal(MK.armDelta(r, 4).p2_20, -2.5); assert.equal(MK.armDelta(r, -4).p2_20, 2.5);
});
// 끝까지 거친 가짜 시험: 시세 무작위 걷기 + 거래 % 무작위 (차이 없음: 체결돼도 아낀 값 0) → 기록·체결·짝 비교·하루 요약·증명 그대로
test('🔧 💱 끝까지 가짜 시험 (기록 → 체결 → 짝 비교 → 하루 요약 → 증명): 180일 동안 우연히 켜지는 비율 ≤ 5%', () => {
  let opens = 0; const N = 60;
  for (let k = 0; k < N; k++) {
    const r = rng(7000 + k), days = [];
    let s = {}, opened = false;
    for (let i = 0; i < 180 && !opened; i++) {
      const d = dayN(i), recs = [], pct = new Map();
      for (let j = 0; j < 3; j++) {
        const px0 = 1000, sp = 0.1 + r() * 0.3, bid = px0 * (1 - sp / 200), ask = px0 * (1 + sp / 200), id = `${i}_${j}`;
        const rec = MK.makerRec({ id, t: kst(d, 9 + j * 4), m: `KRW-C${j}`, pid: id, md: 'live', via: 'meet', bid, ask, px0, ref: bid });
        let px = px0;
        for (let e = 0.75; e <= 60; e += 1.5) { px *= 1 + gauss(r) * 0.0008; MK.makerSeeOne(rec, px, rec.t + e * 1e3); }
        pct.set(id, gauss(r) * 2.2 + (r() < 0.1 ? gauss(r) * 4 : 0)); // 꼬리 두꺼운 거래 % (평균 0)
        recs.push(rec);
      }
      const o = MK.summarizeMakerDay(recs, pid => pct.get(pid));
      if (Object.keys(o).length) days.push({ d, r: o });
      const st = MK.makerStep(s, days, 0); s = st.s;
      if (st.change?.kind === 'mopen') opened = true;
    }
    if (opened) opens++;
  }
  assert.ok(opens / N <= 0.05, `거짓 켜짐 ${opens}/${N}`);
});
test('🔧 💱 P2 는 P1 이 증명 전이어도 같은 T초 P1 보다 확실히 나을 때만', () => {
  // P2 만 + 로 증명되는데 같은 날 P1 과 비교할 자료가 없음 → P2 혼자 안 켜짐
  const days = makerDays(30, { mu: 0.12, sd: 0.15, k: 4, seed: 21 }).map(x => ({ ...x, r: { ...x.r, a: { p2_20: x.r.a.p2_20, p2_60: x.r.a.p2_60 } } }));
  assert.equal(runMaker(days).ev.filter(e => e.kind === 'mopen').length, 0);
  // P1 이 0 근처(증명 전)이고 P2 가 같은 날 확실히 나으면 P2
  const d2 = makerDays(30, { mu: 0.12, sd: 0.15, k: 4, seed: 21 }).map(x => ({ ...x, r: { ...x.r, a: { ...x.r.a, p1_20: cell([-0.05, 0.05, -0.02, 0.01]), p1_60: cell([-0.05, 0.05, -0.02, 0.01]) } } }));
  const ev = runMaker(d2).ev.filter(e => e.kind === 'mopen');
  assert.ok(ev.length && ev[0].arm.startsWith('p2'), JSON.stringify(ev));
});
test('🔧 💱 실전: 매수호가 주문 취소가 확인 안 되면(아직 wait) 남은 돈을 안 사고 결과 모름 → 기록 남겨 잔고로', { timeout: 30000 }, async () => {
  const api = fakeApi({ makerFill: 0.3 }); const st = { positions: [] };
  const o0 = api.order; let q = 0;
  api.order = async u => { const o = await o0(u); if (u === 'L1') { q++; return { ...o, state: 'wait' }; } return o; };
  api.cancel = async u => { api.calls.push(['cancel', u]); throw new Error('취소 실패'); };
  api.orders = async () => [];
  const b = new Broker(api, lcfg);
  await assert.rejects(b.buy(st, 'KRW-A', 100000, 1001, { maker: { T: 0, skip: false } }), /결과를 아직 몰라요|사지지 않았습니다/);
  assert.deepEqual(api.calls.filter(c => c[0] !== 'cancel').map(c => c[0]), ['limit'], '남은 돈 지정가·시장가 없음');
  assert.ok(api.calls.filter(c => c[0] === 'cancel').length >= 1 + 3, '취소를 몇 번 더');
  assert.ok(q >= 4);
  // P2 도 makerMiss 로 끝내지 않음 (상태 모름)
  const api2 = fakeApi({ makerFill: 0 }); const o2 = api2.order;
  api2.order = async u => ({ ...(await o2(u)), state: 'wait' }); api2.orders = async () => [];
  await assert.rejects(new Broker(api2, lcfg).buy({ positions: [] }, 'KRW-A', 100000, 1001, { maker: { T: 0, skip: true } }), e => !e.makerMiss);
  // 취소가 2번째에 확인되면 그대로 진행
  const api3 = fakeApi({ makerFill: 0.3 }); const o3 = api3.order; let c3 = 0;
  api3.order = async u => { const o = await o3(u); return u === 'L1' && c3 < 2 ? { ...o, state: 'wait' } : o; };
  api3.cancel = async u => { c3++; api3.calls.push(['cancel', u]); };
  const f3 = await new Broker(api3, lcfg).buy({ positions: [] }, 'KRW-A', 100000, 1001, { maker: { T: 0, skip: false } });
  assert.ok(f3.mk.qty > 0 && f3.qty > f3.mk.qty);
});
test('🔧 💱 실전 P1: 기다리는 사이 0.7% 넘게 움직이면 남은 돈은 안 삼 (산 만큼만) · 하나도 안 사졌으면 매수 안 함', { timeout: 30000 }, async () => {
  const api = fakeApi({ makerFill: 0.4 }); let ob = 0;
  api.orderbook = async () => [{ orderbook_units: [{ bid_price: 1000, ask_price: ob++ ? 1030 : 1002 }] }];
  const f = await new Broker(api, { ...lcfg, approvalMaxMovePct: 0.7 }).buy({ positions: [] }, 'KRW-A', 100000, 1001, { maker: { T: 0, skip: false } });
  assert.deepEqual(api.calls.map(c => c[0]), ['limit'], '쫓아 사지 않음'); assert.equal(f.mk.share, 1); assert.ok(f.mk.moved > 0.7);
  assert.ok(f.cost < 50000);
  const api2 = fakeApi({ makerFill: 0 }); let ob2 = 0;
  api2.orderbook = async () => [{ orderbook_units: [{ bid_price: 1000, ask_price: ob2++ ? 1030 : 1002 }] }];
  await assert.rejects(new Broker(api2, { ...lcfg, approvalMaxMovePct: 0.7 }).buy({ positions: [] }, 'KRW-A', 100000, 1001, { maker: { T: 0, skip: false } }), /움직여 사지 않았어요/);
  assert.deepEqual(api2.calls.map(c => c[0]), ['limit']);
});
test('🔧 💱 다시 켠 뒤 확인: 매수호가 대기 주문은 대기 시간만큼 넓게 찾고 · 상한은 가장 낮은 지정가로', async () => {
  const at = Date.now() - 10 * 60e3, it = { side: 'bid', market: 'KRW-A', krw: 100000, price: 1001, at, sess: 'old', maker: 1, mkT: 60, lims: [{ price: 1000, vol: 99.9 }, { price: 1060, vol: 40 }], limit: { price: 1060, vol: 40 }, coinBefore: 0, krwBefore: 1e6 };
  const mk = (u, sec, vol, price) => ({ uuid: u, side: 'bid', ord_type: 'limit', price: String(price), volume: String(vol), executed_volume: String(vol), created_at: new Date(at + sec * 1e3).toISOString(), trades: [{ volume: String(vol), funds: String(vol * price) }], paid_fee: '0' });
  const os = [mk('A', 1, 99.9, 1000)];
  const api = { orders: async ({ state }) => (state === 'done' ? os : []), order: async u => os.find(o => o.uuid === u), cancel: async () => {}, accounts: async () => [{ currency: 'A', balance: '99.9' }, { currency: 'KRW', balance: '900000' }] };
  const b = new Broker(api, lcfg);
  const f = await b.reconcileBuy(it, 1001);
  assert.ok(Math.abs(f.qty - 99.9) < 1e-9, `상한이 마지막 지정가(1060)면 잘렸을 양: ${f.qty}`);
  // 늦게(2분 넘어) 낸 매도호가 지정가도 찾음
  os[0] = mk('A', 150, 99.9, 1000);
  assert.ok((await b._ownFill(it, 1001)).vol > 99);
  assert.equal((await b._ownFill({ ...it, maker: 0 }, 1001)).vol, 0, '보통 매수는 2분 그대로');
});
test('🔧 💱 화면이 꺼져 있으면 실전 매수호가 대기 안 씀 · 다시 보면 남은 주문 확인', () => {
  const cfg = { ...S.DEFAULT_SETTINGS, mode: 'live' }, id = Array.from({ length: 50 }, (_, i) => `v${i}`).find(x => !MK.holdout(x));
  globalThis.document = { visibilityState: 'hidden' };
  try { assert.equal(MK.makerPlan(cfg, { id, via: 'meet' }, { on: 'p1_20' }), null); } finally { delete globalThis.document; }
  assert.ok(MK.makerPlan(cfg, { id, via: 'meet' }, { on: 'p1_20' }));
  assert.match(read('app/js/main.js'), /engine\.settleIntents\?\.\(\)/);
});
test('🔧 🕒 그날 산 게 아직 보유 중이면 날짜를 닫지 않고 기다림', () => {
  const d = dayN(0), list = [{ src: 'TEAM', market: 'KRW-A', at: new Date(kst(d, 22)).toISOString(), total: 2, need: 1.5, xr: -0.3 }];
  const now = Date.parse(dayN(1) + 'T03:00:00Z');
  const R1 = HG.rollHour(list, [], [], dayAdd0(d, -1), now, [kst(d, 23)]);
  assert.equal(R1.stop, d); assert.equal(R1.added.length, 0);
  const R2 = HG.rollHour(list, [], [], dayAdd0(d, -1), now, []);
  assert.deepEqual(R2.added, [d]);
});
function dayAdd0(d, k) { return new Date(Date.parse(d + 'T00:00:00Z') + k * 86400e3).toISOString().slice(0, 10); }
test('🔧 🕒 쉬는 시간에도 빠른 돌파·뉴스·테마 후보 기록은 쌓임 (실제 주문 길만 쉼)', async () => {
  mem.clear();
  const { Engine } = await import('../../app/js/engine.js');
  const e = new Engine(new Proxy({}, { get: () => () => {} }));
  const b = HG.blockOf(Date.now());
  S.save('hourBar', { bl: { [b]: { off: true } } }); e.cfg = { ...e.cfg, hourGate: 'auto', softGate: 'off' }; // 🟠 v228.43 ⚙ 끔 = 예전 막기
  const ph = e.ph();
  assert.equal(e.block(ph, 'KRW-BTC'), HG.hourMsg(b));
  assert.notEqual(e.block(ph, 'KRW-BTC', null, true, true), HG.hourMsg(b));
  for (const f of ['engine-fast', 'newswatch', 'themelane']) assert.match(read(`app/js/${f}.js`), /this\.block\(ph, (x\.)?m, null, true, true\)/, f);
  assert.match(read('app/js/engine-fast.js'), /return \(this\.blockOrd \? this\.blockOrd\(this\.ph\(\), m\) : this\.block\(this\.ph\(\), m\)\) \|\| ''/, '빠른 돌파 실제 매수는 쉼 (🔧 v228.31 blockOrd = 같은 block + 🌊 유령)');
});
test('🔧 ⚙ 그림자에서 증명된 채로 자동으로 바꾸면 한 줄 알림 (💱 성안 · 🕒 민호)', () => {
  mem.clear();
  const said = [], eng = { cfg: { makerBuy: 'shadow', hourGate: 'shadow' }, ui: { say: (w, t) => said.push([w, t]) }, log: () => {} };
  S.save('makerBar', { on: 'p1_20' }); S.save('hourBar', { bl: { 2: { off: true } } });
  MK.methods.makerModeSay.call(eng); HG.methods.hourModeSay.call(eng);
  assert.equal(said.length, 0, '그림자: 알림 없음 (기억만)');
  eng.cfg = { makerBuy: 'auto', hourGate: 'auto' };
  MK.methods.makerModeSay.call(eng); HG.methods.hourModeSay.call(eng);
  assert.deepEqual(said.map(x => x[0]), ['BLITZ', 'CONS']); assert.match(said[1][1], /6~9시/);
  MK.methods.makerModeSay.call(eng); HG.methods.hourModeSay.call(eng);
  assert.equal(said.length, 2, '한 번만');
});
test('🔧 화면 문구: 💱 표 짧은 이름 · 그림자 표시 · "안 사진 N개 중 이긴 거래" · 💾 저장이 꽉 차도 기록 200건은 남김', () => {
  mem.clear();
  const log = [{ ...MK.makerRec({ id: 'q1', t: kst(dayN(0), 11), m: 'KRW-A', pid: 'q1', md: 'live', via: 'meet', bid: 100, ask: 100.2, px0: 100.1, ref: 100.25 }), n: 30, k: [10, 30], le: [19, 59], pT: [100.3, 100.3] }];
  S.save('makerLog', log); S.save('journal', [{ pid: 'q1', pct: 0.4 }]);
  const c = MK.makerCard({ makerBuy: 'shadow' });
  assert.match(c, /그림자만/); assert.match(c, />P1 20초</); assert.doesNotMatch(c, /안 안/);
  assert.match(c, /안 사진 1개 중 이긴 거래/);
  assert.equal(S.SHRINK_FLOOR.makerLog, 200);
});
