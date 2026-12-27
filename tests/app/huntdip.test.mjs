// 🔥↘ v228.128 급등 사냥 → 첫 눌림 반등 (하준 · 그림자 먼저 → 증명되면 ×0.5 실전 · 한도 같이 · 관문 따로)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/huntdip.js');
const H = await import('../../app/js/hunt.js');
const J = await import('../../app/js/journal.js');
const JB = await import('../../app/js/jobs.js');
const U = await import('../../app/js/settingsui.js');
const PB = await import('../../app/js/proofboard.js');
const RF = await import('../../app/js/labrf.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const MIN = 60e3, DAY = 864e5;
const S0 = Date.parse('2026-12-21T12:00:00+09:00'), T = S0 + 5e3; // 찾은 때 (12:00:05)
const bar = (k, o, h, l, c, v = 100) => ({ at: S0 + k * MIN, o, h, l, c, v });
// 찾기 전 10분 (2000 근처) + 급등 (H 2050) + 눌림 (저가 2024) + 반등 양봉 (2033 > 앞 봉 고가 2031)
function surge({ deep = false, below = false, noRev = false } = {}) {
  const B = []; for (let k = -10; k < 0; k++) B.push(bar(k, 2000, 2002, 1998, 2000));
  B.push(bar(0, 2000, 2012, 2000, 2010, 500), bar(1, 2010, 2024, 2008, 2022, 500), bar(2, 2022, 2050, 2020, 2040, 400));
  B.push(bar(3, 2040, 2041, 2028, 2030, 200));
  if (below) B.push(bar(4, 2030, 2031, 1990, 1995, 300));
  else if (deep) B.push(bar(4, 2030, 2031, 2008, 2010, 300)); // (2050−2008)/52 = 81%
  else B.push(bar(4, 2030, 2031, 2024, 2025, 200));
  if (!deep && !below) B.push(noRev ? bar(5, 2025, 2029, 2022, 2023, 250) : bar(5, 2025, 2034, 2025, 2033, 250));
  return B;
}

test('① 바닥 L0 = 찾기 전 10분 저가 · 없으면 찾을 때 값 ÷ (1 + 10분 %)', () => {
  assert.equal(D.dipBase(surge(), T), 1998);
  assert.equal(Math.round(D.dipBase([], T, { px0: 1030, r10: 3 })), 1000);
  assert.equal(D.dipBase([], T, {}), null);
});

test('② 눌림 자리: 30~60% 되돌림 또는 VWAP 닿음 · 고점 H 따라감 · 닫힌 봉만', () => {
  const B = surge().filter(b => b.at < S0 + 4 * MIN); // 3번 봉까지
  const z = D.dipScan({ bars: B, at: T, L0: 1998, now: S0 + 4 * MIN });
  assert.equal(z.st, 'zone'); assert.equal(z.H, 2050); assert.equal(z.zAt, S0 + 3 * MIN);
  // 아직 안 닫힌 봉은 안 봄 (3번 봉 진행 중 → 아직 고점 뒤 눌림 없음)
  const w = D.dipScan({ bars: B, at: T, L0: 1998, now: S0 + 3 * MIN + 30e3 });
  assert.equal(w.st, 'wait');
  // VWAP 닿음 (되돌림 20% 라도)
  const V = [...surge().slice(0, 12), bar(2, 2022, 2050, 2020, 2040, 1), bar(3, 2040, 2041, 2039, 2040, 1)].filter((b, i, a) => a.findIndex(x => x.at === b.at) === i);
  const v2 = D.dipScan({ bars: [...surge().slice(0, 12), bar(2, 2022, 2050, 2020, 2040, 1), bar(3, 2040, 2042, 2015, 2041, 1)], at: T, L0: 1998, now: S0 + 4 * MIN });
  assert.ok(V.length && v2.vwap < 2025 && v2.st === 'zone', JSON.stringify(v2));
  // 새 고점 → 눌림 다시 셈
  const N = [...B, bar(4, 2030, 2060, 2029, 2058, 300)];
  assert.equal(D.dipScan({ bars: N, at: T, L0: 1998, now: S0 + 5 * MIN }).st, 'wait');
});

test('② 취소: 70% 넘게 되돌림 (실패한 급등) · 바닥 아래', () => {
  const d = D.dipScan({ bars: surge({ deep: true }), at: T, L0: 1998, now: S0 + 5 * MIN });
  assert.equal(d.st, 'cancel'); assert.match(d.why, /실패한 급등/);
  const b = D.dipScan({ bars: surge({ below: true }), at: T, L0: 1998, now: S0 + 5 * MIN });
  assert.equal(b.st, 'cancel'); assert.match(b.why, /바닥 아래/);
});

test('③ 반등 확인: 양봉이 앞 봉 고가 위 마감 + 거래량 ≥ 눌림 평균 × 0.8 · 저점 2번 높아짐은 매수 체결 55%↑ 일 때만', () => {
  const t = D.dipScan({ bars: surge(), at: T, L0: 1998, now: S0 + 6 * MIN });
  assert.equal(t.st, 'trig'); assert.equal(t.pbLo, 2024); assert.equal(t.tAt, S0 + 6 * MIN); assert.match(t.how, /양봉/);
  // 거래량이 모자라면 아님
  const lowV = surge(); lowV[lowV.length - 1] = { ...lowV.at(-1), v: 100 };
  assert.equal(D.dipScan({ bars: lowV, at: T, L0: 1998, now: S0 + 6 * MIN }).st, 'zone');
  // 앞 봉 고가 아래 마감이면 아님
  assert.equal(D.dipScan({ bars: surge({ noRev: true }), at: T, L0: 1998, now: S0 + 6 * MIN }).st, 'zone');
  // 저점 2번 높아짐 (음봉) + 매수 체결
  const hl = [...surge().slice(0, 14), bar(4, 2030, 2031, 2024, 2025, 200), bar(5, 2025, 2029, 2025.5, 2026, 200), bar(6, 2026, 2030, 2027, 2026.5, 250)];
  assert.equal(D.dipScan({ bars: hl, at: T, L0: 1998, now: S0 + 7 * MIN, br: 0.5 }).st, 'zone');
  const h2 = D.dipScan({ bars: hl, at: T, L0: 1998, now: S0 + 7 * MIN, br: 0.6 });
  assert.equal(h2.st, 'trig'); assert.match(h2.how, /저점 2번/);
});

test('④ 계획: 눌림 저가 − 1호가 · ATR×2 로 넓힘 · 1.2% 넘으면 안 삼 · 목표 = min(H − 1호가, 2R) · 비용 바닥 · 호가 3칸', () => {
  const p = D.dipPlan({ entry: 2034, pbLo: 2024, H: 2050, atr: 0.2, rt: 0.18 });
  assert.equal(p.sPx, 2023); assert.equal(p.stopPct, +((11 / 2034) * 100).toFixed(3)); assert.equal(p.wid, 0);
  assert.equal(p.tPx, 2049); assert.equal(p.tg, +((15 / 2034) * 100).toFixed(3)); assert.equal(p.floor, 0.43);
  const w = D.dipPlan({ entry: 2034, pbLo: 2024, H: 2050, atr: 0.4, rt: 0.18 });
  assert.equal(w.wid, 1); assert.equal(w.stopPct, 0.8);
  assert.match(D.dipPlan({ entry: 2034, pbLo: 2024, H: 2050, atr: 0.7, rt: 0.18 }).no, /손절 1\.4% > 1\.2%/);
  assert.match(D.dipPlan({ entry: 2034, pbLo: 1990, H: 2050, atr: 0.1 }).no, /> 1\.2%/);
  // 목표가 2R 로 잘림
  const r = D.dipPlan({ entry: 2034, pbLo: 2030, H: 2100, atr: 0.05, rt: 0.18 });
  assert.equal(r.tPx, 2034 + 2 * (2034 - 2029));
  // 비용 바닥 (0.18 + 0.25) · 왕복 비용이 더 크면 그 값
  assert.match(D.dipPlan({ entry: 2034, pbLo: 2024, H: 2041, atr: 0.1, rt: 0.18 }).no, /비용 바닥 0\.43%/);
  assert.match(D.dipPlan({ entry: 2034, pbLo: 2024, H: 2050, atr: 0.1, rt: 0.6 }).no, /비용 바닥 0\.85%/);
  // 호가 3칸 (호가 10원 코인 · 목표 2칸)
  assert.match(D.dipPlan({ entry: 10000, pbLo: 9950, H: 10030, atr: 0.05, rt: 0.18 }).no, /호가뿐|비용 바닥/);
  assert.match(D.dipPlan({ entry: 100000, pbLo: 99400, H: 100800, atr: 0.05, rt: 0.1, cap: 1.2 }).no || 'ok', /ok|호가/);
  assert.match(D.dipPlan({ entry: 2034, pbLo: 2040, H: 2050 }).no, /눌림 저가 아래/);
});

test('③ 매도벽: 매도호가 3칸 안 큰 벽 · 버티는 벽', () => {
  const units = (wall = -1) => Array.from({ length: 5 }, (_, i) => ({ ask_price: 2034 + i, bid_price: 2033 - i, ask_size: i === wall ? 1000 : 50, bid_size: 50 }));
  assert.equal(D.dipWallNo(units(), null, 2034), '');
  assert.match(D.dipWallNo(units(2), null, 2034), /3칸 안 매도벽/);
  assert.equal(D.dipWallNo(units(4), null, 2034), '', '4칸 위는 괜찮음');
  assert.match(D.dipWallNo(units(), { fresh: true, ask: [{ p: 2036, krw: 1e8 }] }, 2034), /버티는 매도벽/);
});

test('⑤ 그림자 채점: 산 봉 다음 닫힌 봉만 (미래 안 봄) · 같은 봉 둘 다 닿으면 손절 · 30분 · 비용 뺌', () => {
  const at = S0 + 6 * MIN + 10e3, row = { at, e: 2034, sPx: 2020, tPx: 2049, rt: 0.2 };
  // 산 봉(6번)에 목표가 닿아도 안 씀 · 아직 다음 봉 안 닫힘 → 열림
  const B = [bar(6, 2033, 2060, 2010, 2040)];
  assert.equal(D.dipSim(row, B, S0 + 7 * MIN), null);
  assert.equal(D.dipSim(row, [...B, bar(7, 2040, 2050, 2035, 2045)], S0 + 7 * MIN + 30e3), null, '닫히기 전 봉 안 씀');
  const t = D.dipSim(row, [...B, bar(7, 2040, 2050, 2035, 2045)], S0 + 8 * MIN);
  assert.equal(t.how, 'target'); assert.equal(t.net, +((2049 / 2034 - 1) * 100 - 0.2).toFixed(3)); assert.equal(t.win, 1);
  const s = D.dipSim(row, [...B, bar(7, 2040, 2060, 2010, 2045)], S0 + 8 * MIN);
  assert.equal(s.how, 'stop'); assert.ok(s.net < 0);
  // 30분 시간
  const flat = Array.from({ length: 40 }, (_, k) => bar(7 + k, 2034, 2040, 2030, 2036));
  const tm = D.dipSim(row, flat, S0 + 50 * MIN); assert.equal(tm.how, 'time'); assert.equal(tm.net, +((2036 / 2034 - 1) * 100 - 0.2).toFixed(3));
  // 봉이 없으면 기다리다 버림
  assert.equal(D.dipSim(row, [], S0 + 20 * MIN), null); assert.equal(D.dipSim(row, [], at + 46 * MIN).net, null);
});

// 증명용 그림자 줄: n 줄 · days 일 · coins 코인
const rowsOf = (n, days, coins, f = i => (i % 3 === 0 ? -0.3 : 0.6)) => Array.from({ length: n }, (_, i) => ({ t: S0 - days * DAY + Math.floor(i * days / n) * DAY + i * 7 * MIN, m: `KRW-C${i % coins}`, net: f(i) }));

test('⑥ 증명: 20줄·3일·코인 8개·평균 > 0·t > 1.5·앞뒤 절반 + · 🧪 운 거르기', () => {
  assert.equal(D.dipProof({ drows: rowsOf(19, 4, 9) }).st, 'few');
  assert.equal(D.dipProof({ drows: rowsOf(30, 2, 9) }).st, 'few');
  assert.equal(D.dipProof({ drows: rowsOf(30, 4, 5) }).st, 'few');
  assert.equal(D.dipProof({ drows: rowsOf(30, 4, 9, () => -0.1) }).st, 'fail');
  assert.equal(D.dipProof({ drows: rowsOf(30, 4, 9, i => (i < 15 ? -0.4 : 1)) }).ok, false, '앞 절반 손해');
  assert.equal(D.dipProof({ drows: rowsOf(30, 4, 9, i => (i % 2 ? 1.2 : -1.1)) }).ok, false, 't 낮음');
  const p = D.dipProof({ drows: rowsOf(30, 4, 9) });
  assert.equal(p.ok, true, p.why); assert.ok(p.t > 1.5 && p.coins === 9 && p.days >= 3);
});

test('⑥ 실전으로: 증명 + 🧮 심판 refOk(hu:dip) → 기억 · 실전 15번 손해 → 3일 쉼 (그림자 계속)', () => {
  mem.clear(); RF.rfArm(() => ({}));
  const hs = { drows: rowsOf(30, 4, 9), dpids: [] }, now = S0;
  const g = D.dipLiveGo(hs, { mode: 'live' }, [], now);
  assert.equal(g.on, true); assert.equal(hs.dlv.on, 1); assert.ok(RF.rfLoad().v['hu:dip'], '심판 기록');
  assert.equal(D.dipLiveGo({ drows: rowsOf(30, 4, 9) }, { mode: 'live', huntDip: 'shadow' }, [], now).on, false, '⚙ 그림자만');
  assert.equal(D.dipLiveGo({ drows: rowsOf(10, 4, 9) }, { mode: 'live' }, [], now).on, false, '증명 전');
  // 실전 거래 5번 합계 < 0 → 3일 쉼
  const tr = Array.from({ length: 5 }, (_, i) => ({ at: new Date(now - (5 - i) * MIN).toISOString(), via: 'hunt', thesis: '🔥↘ 첫 눌림 반등 (하준): x', pct: -0.5, mode: 'live', market: 'KRW-A' }));
  const r = D.dipLiveGo(hs, { mode: 'live' }, tr, now);
  assert.equal(r.on, false); assert.equal(hs.dlv.on, 0); assert.ok(hs.dlv.rest > now); assert.equal(D.dipState({}, hs, now), 'rest');
  assert.match(D.huntDipText({}, hs, now), /😴 3일 쉼/);
  // 예전 급등 순간 매수(thesis 다름)는 첫 눌림 관문에 안 셈
  assert.equal(D.dipRest(tr.map(t => ({ ...t, thesis: '🔥 급등 사냥 (하준)' })), now, 'live'), null);
  assert.equal(D.dipRest(tr.map(t => ({ ...t, thesis: '', pid: 'p1' })), now, 'live', ['p1']).until > now, true, 'pid 로도 셈');
  // 3일 뒤 다시 증명 → 실전
  const later = Date.parse(tr.at(-1).at) + 3 * DAY + 1;
  assert.equal(D.dipLiveGo(hs, { mode: 'live' }, tr, later).on, true);
  RF.rfArm(null);
});

// ── 엔진 (가짜 · 순수 메서드 붙임) ─────────────────────────────────────────
function fake({ cfg = {}, hs = null, bars = surge(), units = null, buy = true } = {}) {
  const said = [], buys = [];
  const e = { ...D.dipMethods, cfg: { mode: 'live', feePct: 0.04, slippagePct: 0.05, huntMode: 'auto', ...cfg }, names: {}, ui: { say: (a, t) => said.push(`${a}: ${t}`) },
    huS: hs || { hot: [{ m: 'KRW-H', at: T, x: 4, r10: 2, px0: 2040 }], days: {}, rows: [], open: [] },
    huntS() { return this.huS; }, huntHot(now) { return (this.huS.hot || []).filter(h => now - h.at < 3 * 3600e3); }, huntDay(k) { this.days[k] = (this.days[k] || 0) + 1; }, days: {},
    async huntBars() { return bars; }, async huntUnits() { return units || Array.from({ length: 5 }, (_, i) => ({ ask_price: 2034 + i, bid_price: 2033 - i, ask_size: 50, bid_size: 50 })); },
    huntPx() { return 2033.5; }, huntSave() {},
    async codeBuy(o) { buys.push(o); return buy ? { pos: { id: 'pos1', via: o.via, ...o.extra } } : { no: '테스트 막음' }; } };
  return { e, said, buys };
}

test('엔진: 찾은 급등 → 지켜봄 → 반등 ✓ → 그림자 줄 (증명 전 안 삼) · 지켜봄은 한 번만', async () => {
  mem.clear();
  const { e, said, buys } = fake();
  await e.huntDipTick(S0 + 3 * MIN);
  assert.equal(e.huS.dw.length, 1); assert.equal(e.huS.dw[0].L0, 1998); assert.equal(e.days.dw, 1);
  assert.ok(said.some(s => /급등 뒤 첫 눌림 기다림/.test(s)));
  await e.huntDipTick(S0 + 4 * MIN + 1e3); assert.equal(e.huS.dw[0].st, 'zone'); assert.ok(said.some(s => /눌림 자리/.test(s)));
  await e.huntDipTick(S0 + 6 * MIN + 5e3);
  assert.equal(e.huS.dw.length, 0, '끝남'); assert.equal(e.huS.dopen.length, 1); assert.equal(buys.length, 0, '증명 전엔 그림자만');
  const r = e.huS.dopen[0]; assert.equal(r.e, 2034); assert.equal(r.pb, 2024); assert.equal(r.H, 2050); assert.ok(r.s <= 1.2 && r.tg >= 0.43);
  assert.ok(said.some(s => /첫 눌림 반등 ✓.*그림자 기록/.test(s)));
  // 같은 급등을 다시 안 지켜봄
  await e.huntDipTick(S0 + 7 * MIN); assert.equal((e.huS.dw || []).length, 0);
  assert.deepEqual(D.dipCoins(e.huS), ['KRW-H'], '채점 중 코인은 체결·호가 메모 유지');
});

test('엔진: 취소 (깊은 되돌림 · 바닥 아래 값 · 45분 지남) · 늦은 반등 봉은 놓침', async () => {
  { const { e, said } = fake({ bars: surge({ deep: true }) }); await e.huntDipTick(S0 + 5 * MIN); assert.equal((e.huS.dw || []).length, 0); assert.ok(said.some(s => /실패한 급등/.test(s))); }
  { const { e } = fake(); e.huntPx = () => 1990; await e.huntDipTick(S0 + 3 * MIN); assert.equal(e.huS.dw.length, 0); }
  { const { e } = fake({ bars: surge({ noRev: true }) }); await e.huntDipTick(S0 + 3 * MIN); const w = e.huS.dw[0]; await e.huntDipTick(T + 45 * MIN); assert.equal(w.st, 'done'); assert.match(w.why, /45분/); }
  { const { e } = fake(); await e.huntDipTick(S0 + 3 * MIN); const w = e.huS.dw[0]; await e.huntDipTick(S0 + 9 * MIN); assert.equal(w.st, 'done'); assert.match(w.why, /놓침/); assert.equal((e.huS.dopen || []).length, 0); }
});

test('엔진: 마지막 확인 (호가 차이 · 매도벽 · 고점 × 0.995) 안 맞으면 반등 봉 2분 안 다시', async () => {
  const wide = Array.from({ length: 5 }, (_, i) => ({ ask_price: 2040 + i, bid_price: 2033 - i, ask_size: 50, bid_size: 50 }));
  const { e } = fake({ units: wide }); await e.huntDipTick(S0 + 3 * MIN); await e.huntDipTick(S0 + 6 * MIN + 5e3);
  assert.match(e.huS.dw[0].no, /호가 차이/); assert.equal(e.huS.dw[0].st !== 'done', true);
  e.huntUnits = async () => Array.from({ length: 5 }, (_, i) => ({ ask_price: 2034 + i, bid_price: 2033 - i, ask_size: i === 1 ? 2000 : 50, bid_size: 50 }));
  await e.huntDipTick(S0 + 6 * MIN + 10e3); assert.match(e.huS.dw[0].no, /매도벽/);
  e.huntUnits = async () => Array.from({ length: 5 }, (_, i) => ({ ask_price: 2046 + i, bid_price: 2045 - i, ask_size: 50, bid_size: 50 }));
  await e.huntDipTick(S0 + 6 * MIN + 15e3); assert.match(e.huS.dw[0].no, /고점/);
});

test('엔진: 증명되면 실전 → codeBuy via hunt · ×0.5 · pos.hu.dip = 1 · thesis 🔥↘ · pid 기억', async () => {
  mem.clear();
  const { e, buys, said } = fake({ hs: { hot: [{ m: 'KRW-H', at: T, x: 4 }], days: {}, rows: [], open: [], drows: rowsOf(30, 4, 9) } });
  await e.huntDipTick(S0 + 3 * MIN); await e.huntDipTick(S0 + 6 * MIN + 5e3);
  assert.equal(buys.length, 1); const b = buys[0];
  assert.equal(b.via, 'hunt'); assert.equal(b.sizeK, 0.5); assert.equal(b.extra.hu.dip, 1); assert.equal(b.extra.maxMin, 30); assert.match(b.thesis, /^🔥↘ 첫 눌림 반등/);
  assert.equal(b.px, 2034); assert.ok(b.stopPct <= 1.2);
  assert.deepEqual(e.huS.dpids, ['pos1']); assert.equal(e.huS.dopen[0].buy, 1, '산 자리도 그림자 줄');
  assert.equal(e.huDipM, null); assert.equal(e.huBuying, false);
  assert.ok(said.some(s => /증명 ✓/.test(s)));
  // ⚙ 그림자만이면 안 삼
  const f2 = fake({ cfg: { huntDip: 'shadow' }, hs: { hot: [{ m: 'KRW-H', at: T }], days: {}, drows: rowsOf(30, 4, 9) } });
  await f2.e.huntDipTick(S0 + 3 * MIN); await f2.e.huntDipTick(S0 + 6 * MIN + 5e3); assert.equal(f2.buys.length, 0); assert.equal(f2.e.huS.dopen.length, 1);
  // ⚙ huntMode 그림자면 증명돼도 실전 시도 안 함 (codeBuy 안 부름 · 그림자 줄은 남김)
  for (const hm of ['shadow', 'off']) {
    const f4 = fake({ cfg: { huntMode: hm }, hs: { hot: [{ m: 'KRW-H', at: T }], days: {}, drows: rowsOf(30, 4, 9), dlv: { on: 1 } } });
    await f4.e.huntDipTick(S0 + 3 * MIN); await f4.e.huntDipTick(S0 + 6 * MIN + 5e3); assert.equal(f4.buys.length, 0, hm); assert.equal(f4.e.huS.dopen.length, 1); assert.equal(f4.e.huS.dopen[0].try, undefined);
  }
  // ⚙ 끔이면 아무것도 안 함
  const f3 = fake({ cfg: { huntDip: 'off' } }); assert.equal(await f3.e.huntDipTick(S0 + 3 * MIN), null); assert.equal(f3.e.huS.dw, undefined);
});

test('엔진: 그림자 채점 → drows (산 줄 buy 표시)', async () => {
  const { e } = fake(); e.huS.dopen = [{ at: S0 + 6 * MIN + 5e3, m: 'KRW-H', e: 2034, sPx: 2020, tPx: 2049, s: 0.7, tg: 0.74, rt: 0.2, buy: 1 }];
  e.huntBars = async () => [bar(7, 2034, 2050, 2030, 2045)];
  assert.equal(await e.huntDipStep(S0 + 7 * MIN + 30e3), 0);
  assert.equal(await e.huntDipStep(S0 + 8 * MIN), 1); assert.equal(e.huS.dopen.length, 0);
  assert.equal(e.huS.drows[0].how, 'target'); assert.equal(e.huS.drows[0].buy, 1);
});

test('메모리: 지켜보기·채점이 끝나고 급등 목록에도 없는 코인은 체결·호가·1분봉 메모를 지움', async () => {
  const { e } = fake({ bars: surge({ deep: true }) });
  e.huFl = { 'KRW-H': [1], 'KRW-K': [1] }; e.huBk = { 'KRW-H': {} }; e.huBars = { 'KRW-H': {} }; e.huPx = { 'KRW-H': {} }; e.huSet = new Set(['KRW-H']);
  await e.huntDipTick(S0 + 5 * MIN); assert.equal((e.huS.dw || []).length, 0);
  assert.ok(e.huFl['KRW-H'], '아직 급등 목록에 있으면 그대로');
  e.huS.dw = [{ m: 'KRW-H', at: T, st: 'done' }]; e.huS.hot = [];
  await e.huntDipTick(S0 + 6 * MIN);
  assert.equal(e.huFl['KRW-H'], undefined); assert.equal(e.huBk['KRW-H'], undefined); assert.equal(e.huBars['KRW-H'], undefined); assert.equal(e.huPx['KRW-H'], undefined);
  assert.equal(e.huSet.has('KRW-H'), false); assert.ok(e.huFl['KRW-K'], '다른 코인은 그대로');
  // 그림자 채점 중이면 남김
  e.huFl['KRW-H'] = [1]; e.huS.dopen = [{ at: S0 + 6 * MIN, m: 'KRW-H', e: 2034, sPx: 2020, tPx: 2049, rt: 0.2 }];
  assert.equal(e.huntDipFree(['KRW-H'], S0 + 7 * MIN), 0); assert.ok(e.huFl['KRW-H']);
});

// ── 한도 같이 (진짜 엔진 huntNo → huntDipNo) ────────────────────────────────
function engine(o = {}) {
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? () => {} : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', huntMode: 'auto', ...o.cfg });
  e.st.positions = []; e.st.day.hunt = 0;
  e.huS = { hot: [], cool: {}, hist: [], days: {}, rows: [], open: [], mig: 1, dlv: { on: 1 }, ...o.hs };
  e.dkWarn = { at: Date.now(), set: new Set() }; e.deskWarnNo = () => '';
  return e;
}
test('한도: 급등 사냥과 같이 (보유 2 · 하루 20 · 코인 쉼) · 급등 성적 관문 대신 첫 눌림 관문 · 증명 전·⚙', () => {
  mem.clear(); const now = Date.now();
  let e = engine(); e.huDipM = 'KRW-X';
  assert.equal(e.huntNo('KRW-X', now), '', '급등 목록에 없어도 (첫 눌림 자기 판단)');
  e.st.positions = [{ via: 'hunt', market: 'KRW-A' }, { via: 'hunt', market: 'KRW-B' }]; assert.match(e.huntNo('KRW-X', now), /보유는 2개까지/);
  e = engine(); e.huDipM = 'KRW-X'; e.st.day.hunt = 20; assert.match(e.huntNo('KRW-X', now), /20번/);
  e = engine({ hs: { dlv: {} } }); e.huDipM = 'KRW-X'; assert.match(e.huntNo('KRW-X', now), /증명 전/);
  e = engine({ cfg: { huntDip: 'shadow' } }); e.huDipM = 'KRW-X'; assert.match(e.huntNo('KRW-X', now), /그림자만/);
  e = engine({ cfg: { huntMode: 'shadow' } }); e.huDipM = 'KRW-X'; assert.match(e.huntNo('KRW-X', now), /huntMode/);
  // 급등 그림자 관문(그림자 평균 ≤ 0)은 첫 눌림을 안 막음 · 예전 길은 그대로 막음
  const bad = Array.from({ length: 12 }, (_, i) => ({ t: now - i * MIN, ok: 1, net: -0.5 }));
  e = engine({ hs: { rows: bad } }); e.huDipM = 'KRW-X'; assert.equal(e.huntNo('KRW-X', now), '');
  assert.match(H.huntGate([], bad, null, H.HU, now), /그림자/);
  // 코인 쉼 (급등 사냥 손절 15분)은 같이 씀
  J.logTrade({ at: new Date(now - MIN).toISOString(), via: 'hunt', market: 'KRW-X', pct: -0.8, mode: 'live', thesis: '🔥 급등' });
  e = engine(); e.huDipM = 'KRW-X'; assert.match(e.huntNo('KRW-X', now), /15분 쉼/);
  // 첫 눌림 실전 5번 손해 → 3일 쉼 (자기 관문)
  for (let i = 0; i < 5; i++) J.logTrade({ at: new Date(now - 30 * 3600e3 - (20 - i) * MIN).toISOString(), via: 'hunt', market: `KRW-D${i}`, pct: -0.4, mode: 'live', thesis: '🔥↘ 첫 눌림 반등 (하준)' });
  e = engine(); e.huDipM = 'KRW-Y'; assert.match(e.huntNo('KRW-Y', now), /첫 눌림 실전 최근 5번/);
  // huDipM 아니면 예전 길 그대로
  e = engine(); assert.match(e.huntNo('KRW-Y', now), /급등 사냥 코인 아님/);
});

test('화면: 하준 카드·직원 줄 · 폰(보기만)은 같은 기록(huntSt)으로 같은 줄', () => {
  mem.clear(); const now = S0 + 10 * MIN;
  const hs = { hot: [], days: {}, rows: [], open: [], dw: [{ m: 'KRW-H', at: T, st: 'zone' }], drows: [{ t: S0, m: 'KRW-H', net: 0.5 }, { t: S0, m: 'KRW-I', net: -0.1 }], dopen: [{ m: 'KRW-J', at: now }] };
  const txt = D.huntDipText({}, hs, now);
  assert.equal(txt, '🔥↘ 첫 눌림: 지켜봄 1 · 그림자 2줄 평균 +0.2% · 🧪 표본 2/20줄 · 1/3일 · 코인 2/8 · 채점 중 1');
  const html = H.huntCardHtml({ cfg: {}, hs, trades: [], now });
  assert.ok(html.includes('🔥↘ 첫 눌림: 지켜봄 1'));
  // 폰: 서버가 보낸 huntSt 를 그대로 읽음 (엔진 없이)
  S.save('huntSt', hs);
  assert.equal(D.huntDipText({}, H.huLoad(), now), txt);
  assert.ok(read('app/js/synccore.js').match(/AUTH_KEYS = \[[^\]]*'huntSt'/), 'huntSt 는 서버 → 폰');
  const [w, line] = JB.devOf('huntDip').f({}); assert.equal(w, '✓ 켬 (증명되면 실전)'); assert.match(line, /^지켜봄 /);
  assert.ok(JB.JOBS.TAPE.devices.includes('huntDip'));
  assert.equal(D.huntDipText({ huntDip: 'off' }, hs, now), '🔥↘ 첫 눌림: ⚙ 끔');
  assert.match(D.huntDipText({ huntDip: 'shadow' }, hs, now), /⚙ 그림자만/);
  // 경로 카드: 하준(⚡ 하준) 그대로
  assert.match(read('app/js/routecard.js'), /hunt: 'TAPE'/);
  // 로직은 엔진 쪽만 (폰 보기 모드 huntTick 안 돎)
  assert.match(read('app/js/hunt.js'), /if \(!this\.huntOn\(\) \|\| this\.huntRO\(\) \|\| this\.huBusy\) return null;/);
  assert.match(read('app/js/hunt.js'), /try \{ await this\.huntDipTick\(now\); \}/);
});

test('⚙ huntDip: 기본 auto · 한 번만 옮김 · 4곳 (store · settingsui · index.html · main.js) · 📋 현황판', () => {
  assert.equal(S.DEFAULT_SETTINGS.huntDip, 'auto'); assert.equal(D.huntDipModeOf({}), 'auto'); assert.equal(D.huntDipModeOf({ huntDip: 'x' }), 'auto'); assert.equal(D.huntDipModeOf({ huntDip: 'shadow' }), 'shadow');
  const v = S.hdFixS({ huntDip: 'weird' }); assert.equal(v.huntDip, 'auto'); assert.equal(v.hdV1, 1); assert.equal(S.hdFixS({ huntDip: 'off' }).huntDip, 'off');
  const ls = { m: new Map([['pt.settings', JSON.stringify({ mode: 'live' })]]), getItem(k) { return this.m.get(k) ?? null; }, setItem(k, x) { this.m.set(k, x); } };
  assert.equal(S.hdMigrate(ls), true); assert.equal(JSON.parse(ls.getItem('pt.settings')).huntDip, 'auto'); assert.equal(S.hdMigrate(ls), false);
  const [g, label, hint] = U.FIELDS.huntDip; assert.equal(g, 'proof'); assert.ok([...label].length <= 24, label); assert.ok([...hint].length <= 40, hint);
  assert.match(read('app/index.html'), /<select name="huntDip"><option value="auto">/);
  const main = read('app/js/main.js'); assert.match(main, /f\.elements\.huntDip\.value = /); assert.match(main, /c\.huntDip = /);
  assert.match(read('app/js/backup.js'), /hdFixS\(o\)/);
  const L = PB.pbLanes().find(l => l.id === 'huntDip'); assert.ok(L); assert.equal(typeof L.progress, 'function');
  assert.equal(L.state({ cfg: { huntDip: 'off' }, now: Date.now() }), 'off');
  // 고정 파일은 안 건드림
  assert.doesNotMatch(read('app/js/engine.js'), /huntdip/);
});

test('README: v228 🔥 급등 사냥 → 첫 눌림 반등 (첫 ## 앞)', () => {
  const r = read('app/README.md'), i = r.indexOf('\n## ');
  const j = r.indexOf('\n## v228.128 🔥 급등 사냥 → 첫 눌림 반등'), k = r.indexOf('\n## ', i + 4); // 합치기: 앞 절 하나 (🧭 복기 업그레이드) 다음도 됨
  assert.ok(j === i || j === k, `${i} ${k} ${j}`);
});
