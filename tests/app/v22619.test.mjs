// v226.19 유진·다인 강화: 🎯 1시간 교체 (그림자 먼저 · ⛔ 코인 절대 안 데려옴) · 🔍 🪝 대기 고침 · 📏 규칙 하나씩 채점 · 🌫 회색 ×0.5
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const D = await import('../../app/js/desk.js');
const W = await import('../../app/js/deskswap.js');
const P = await import('../../app/js/inspplus.js');
const I = await import('../../app/js/inspect.js');
const F = await import('../../app/js/famcrit.js');
const S = await import('../../app/js/store.js');
const read = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');
const DAY = 86400e3, T0 = Date.parse('2026-12-01T03:00:00Z');
const iso = ms => new Date(ms).toISOString();

// ── 🎯 유진 ──────────────────────────────────────────────────────────────
test('🎯 ⛔ 코인이 빠졌다 다시 들어와도 ⛔ (🔧 v226.16 since 남김 · deskBanOf 전체 기록·저장된 ⛔) · 30일 지나면 둘 다 지움', () => {
  mem.clear();
  const t0 = Date.parse('2026-12-01T09:00:00Z'), rows = [];
  for (let i = 0; i < 40; i++) rows.push({ m: 'KRW-XRP', t: t0 + i * 31 * 60e3, net: -0.35 + (i % 5) * 0.05, fill: 1, win: 0 });
  for (let i = 0; i < 160; i++) rows.push({ m: 'KRW-ETH', t: t0 + i * 31 * 60e3 + 7, net: 0.5 + (i % 3) * 0.05, fill: 1, win: 1 });
  const ds = { coins: ['KRW-XRP'], since: { 'KRW-XRP': t0 - 1 }, tlock: {} };
  assert.equal(D.coinProof(rows, 'KRW-XRP', null, ds.since['KRW-XRP']).live, false);
  assert.ok(W.deskBanKeep(ds, rows, t0 + 50 * 31 * 60e3), '⛔ 를 ds.ban 에 남김');
  assert.match(ds.ban['KRW-XRP'].why, /⛔/);
  const eng = { deskSince: D.methods.deskSince };
  eng.deskSince(ds, [], ['KRW-XRP'], Date.now()); ds.coins = [];
  eng.deskSince(ds, ['KRW-XRP'], [], t0 + 41 * 31 * 60e3); ds.coins = ['KRW-XRP'];
  assert.equal(ds.since['KRW-XRP'], t0 - 1, '🔧 v226.16 묶음: 다시 들어와도 since 는 첫 때');
  assert.equal(D.coinProof(rows, 'KRW-XRP', null, ds.since['KRW-XRP']).live, false, '🔧 v226.16 since 로도 ⛔ 그대로');
  assert.match(W.deskBanOf(ds, rows, 'KRW-XRP'), /⛔/, '저장된 ⛔ 는 남음');
  assert.match(W.deskBanOf({}, rows, 'KRW-XRP'), /⛔/, 'ds.ban 이 없어도 전체 기록 ⛔');
  assert.equal(W.deskBanOf({}, rows, 'KRW-ETH'), '');
});

const tr = (m, n, net, t1, jit = 0.02) => Array.from({ length: n }, (_, i) => ({ t: t1 - i * 31 * 60e3, m, id: 'x', net: net + ((i % 3) - 1) * jit, dk: 1 }));
test('🎯 교체 계획: 확실히 나은 후보만 · 보유·주문·고정·새 코인 안 뺌 · ⛔·방금 뺀 코인 안 데려옴 · 1시간 2번', () => {
  const now = T0 + 10 * DAY, trows = [...tr('KRW-XRP', 12, -0.2, now), ...tr('KRW-ADA', 12, 0.05, now), ...tr('KRW-ENA', 12, 0.3, now), ...tr('KRW-SUI', 12, 0.25, now), ...tr('KRW-PEPE', 12, 0.6, now)];
  const base = { coins: ['KRW-XRP', 'KRW-ADA'], pool: ['KRW-XRP', 'KRW-ADA', 'KRW-ENA', 'KRW-SUI', 'KRW-PEPE'], trows, now };
  const p0 = W.swapPlan({ ...base, ban: m => (m === 'KRW-PEPE' ? '⛔' : '') });
  assert.deepEqual(p0.map(p => [p.out, p.in]), [['KRW-XRP', 'KRW-ENA'], ['KRW-ADA', 'KRW-SUI']], '⛔ PEPE 는 성적이 좋아도 안 데려옴');
  assert.ok(p0[0].d >= p0[0].se && p0[0].d > 0.4);
  assert.equal(W.swapPlan({ ...base, maxPer: 1 }).length, 1);
  assert.deepEqual(W.swapPlan({ ...base, busy: m => m === 'KRW-XRP' }).map(p => p.out), ['KRW-ADA', 'KRW-ADA'].slice(0, 1), '보유·주문 중인 XRP 는 안 뺌');
  assert.equal(W.swapPlan({ ...base, pins: ['KRW-XRP', 'KRW-ADA'] }).length, 0, '📌 고정');
  assert.equal(W.swapPlan({ ...base, since: { 'KRW-XRP': now - 3600e3, 'KRW-ADA': now - 3600e3 } }).length, 0, '들어온 지 6시간 안');
  assert.ok(!W.swapPlan({ ...base, swOut: { 'KRW-PEPE': now - 3600e3 } }).some(p => p.in === 'KRW-PEPE'), '방금 뺀 코인');
  // 차이가 표준오차보다 작으면 안 바꿈 (왔다 갔다 막기)
  const close = [...tr('KRW-XRP', 12, 0.1, now, 0.3), ...tr('KRW-ENA', 12, 0.15, now, 0.3)];
  assert.equal(W.swapPlan({ coins: ['KRW-XRP'], pool: ['KRW-ENA'], trows: close, now }).length, 0);
  // 표본이 모자라면 안 바꿈
  assert.equal(W.swapPlan({ coins: ['KRW-XRP'], pool: ['KRW-ENA'], trows: [...tr('KRW-XRP', 12, -0.2, now), ...tr('KRW-ENA', 5, 0.5, now)], now }).length, 0);
});

test('🎯 교체할 뻔 채점 → 증명 (30건 · 5일 · t ≥ 📋 기준 · 운 거르기) · 시험 기간 끔', () => {
  F.setFamK(null);
  const log = [];
  for (let d = 0; d < 8; d++) for (let k = 0; k < 5; k++) log.push({ at: T0 + d * DAY + k * 3600e3, out: 'KRW-XRP', in: `KRW-C${k}`, d: 0.3 });
  const trows = [];
  for (const e of log) { trows.push({ t: e.at + 600e3, m: e.in, net: 0.3 + (e.at % 7) * 0.001 }, { t: e.at + 900e3, m: e.out, net: -0.1 }); }
  assert.ok(W.swapScore(log, trows, T0 + 20 * DAY));
  assert.ok(log.every(e => e.done && e.dl > 0.3));
  const g = W.swapProof(log); assert.equal(g.n, 40); assert.equal(g.B, 8); assert.ok(g.ok, JSON.stringify(g)); assert.ok(g.crit >= 2);
  // 한 날 대박만이면 운 거르기에 걸림
  const lucky = log.map((e, i) => ({ ...e, dl: e.at < T0 + DAY ? 5 : i % 2 ? 0.01 : -0.02 }));
  assert.equal(W.swapProof(lucky).ok, false);
  const s = { log, on: false, day: '' };
  assert.equal(W.swapDaily(s, T0 + 20 * DAY), 'on'); assert.equal(s.on, true);
  assert.equal(W.swapDaily(s, T0 + 20 * DAY), '', '하루 한 번');
});

function fakeDesk(cfg, swOn) {
  mem.clear(); S.save(W.SW.key, { log: [], on: swOn, day: '', at: 1 });
  const now = Date.parse('2026-12-21T10:00:00Z');
  const ds = { coins: ['KRW-XRP', 'KRW-BTC'], pins: [], since: { 'KRW-XRP': now - DAY, 'KRW-BTC': now - DAY }, pool: ['KRW-XRP', 'KRW-BTC', 'KRW-ENA'], hist: [], prof: {}, days: {} };
  const v = { rows: [], trows: [...tr('KRW-XRP', 12, -0.1, now), ...tr('KRW-BTC', 12, 0.2, now), ...tr('KRW-ENA', 12, 0.3, now)] };
  const said = [];
  const e = { cfg, st: { positions: [], waits: [] }, ui: { say: (w, t) => said.push(`${w}|${t}`) }, deskOn: () => true, deskRO: () => false, ph: () => ({ phase: 'trade' }), deskS: () => ds, deskL: () => v, deskSaveS: () => ds, deskPins: () => [], deskAll: () => ds.coins, deskSince: D.methods.deskSince };
  Object.assign(e, W.methods);
  return { e, ds, said, now };
}
test('🎯 1시간 교체: ⚙ 기본 그림자 = 교체할 뻔만 기록 (목록 그대로) · ⚙ 자동 + 증명됨 = 실제 교체 + 말풍선', () => {
  let x = fakeDesk({ deskSwap: 'shadow' }, true); // 🎯 v226.24 기본은 자동 → 그림자는 ⚙에서 고른 것으로
  const p = x.e.deskSwapTick(x.now);
  assert.deepEqual(p.map(q => [q.out, q.in]), [['KRW-XRP', 'KRW-ENA']]);
  assert.deepEqual(x.ds.coins, ['KRW-XRP', 'KRW-BTC'], '그림자: 안 바꿈');
  assert.ok(x.said.some(s => /🎯 유진: XRP → ENA 교체 후보 \(⚙ 그림자 · 기록만\) \(그림자 성적 \+0\.4%p\)/.test(s)), x.said.join('\n'));
  assert.equal(W.swLoad().log.length, 1); assert.equal(W.swLoad().log[0].live, 0);
  assert.equal(x.e.deskSwapTick(x.now + 600e3), null, '1시간에 한 번');
  x = fakeDesk({ deskSwap: 'auto' }, false);
  x.e.deskSwapTick(x.now); assert.deepEqual(x.ds.coins, ['KRW-XRP', 'KRW-BTC'], '자동이어도 증명 전엔 그림자');
  x = fakeDesk({ deskSwap: 'auto' }, true);
  x.e.deskSwapTick(x.now);
  assert.deepEqual(x.ds.coins, ['KRW-ENA', 'KRW-BTC']);
  assert.ok(x.said.some(s => s === 'DESK|🎯 유진: XRP → ENA 교체 (그림자 성적 +0.4%p)'), x.said.join('\n'));
  assert.ok(x.ds.swOut['KRW-XRP'] > 0 && x.ds.since['KRW-XRP'] > 0 && x.ds.gone['KRW-XRP'] === x.now && x.ds.since['KRW-ENA'] === x.now, '🔧 v226.16 뺀 코인은 since 남김 (gone = 뺀 때)');
  // 근무 아님 · 보유 중이면 안 함
  x = fakeDesk({ deskSwap: 'auto' }, true); x.e.ph = () => ({ phase: 'off' }); assert.equal(x.e.deskSwapTick(x.now), null);
  x = fakeDesk({ deskSwap: 'auto' }, true); x.e.st.positions = [{ market: 'KRW-XRP' }]; x.e.deskSwapTick(x.now); assert.ok(x.ds.coins.includes('KRW-XRP'), '보유 중인 XRP 는 안 뺌');
  x = fakeDesk({ deskSwap: 'auto' }, true); x.e.st.pending = { market: 'KRW-XRP' }; x.e.deskSwapTick(x.now); assert.ok(x.ds.coins.includes('KRW-XRP'), '주문 중');
  x = fakeDesk({ deskSwap: 'off' }, true); assert.equal(x.e.deskSwapTick(x.now), null);
});

// ── 🔍 다인 ──────────────────────────────────────────────────────────────
const team = (i, ip, xr, d = 0, m = `KRW-C${i % 7}`) => ({ src: 'TEAM', at: iso(T0 + d * DAY + i * 3 * 3600e3 / 10 + (i % 7) * 61e3 * 70), market: m, total: 2, needBase: 1, xr, ip });
test('🔍 🪝 대기: 증명된 대기는 실전에서 눌림 대기라 증명에도 거부로 안 셈 (wb 는 기록만) · 🌫 회색 ×0.5 로 산 안 사기(gh)도 거부 아님', () => {
  const L = [team(1, { v: 'W', pv: 1, a: 1, wb: 1, P: 0, C: 1 }, -1), team(2, { v: 'W', pv: 1, a: 1, P: 0, C: 1 }, -1, 1), team(3, { v: 'B', pv: 1, a: 1, P: 1, C: 0 }, 0.5, 2), team(4, { v: 'N', pv: 1, a: 1, P: 0, C: 1 }, -0.5, 3), team(5, { v: 'N', pv: 1, a: 1, gh: 1, P: 0, C: 0.3 }, -0.5, 4)];
  assert.ok(!I.isVeto(L[0]) && !I.isVeto(L[1]) && I.isVeto(L[3]) && !I.isVeto(L[4]));
  const rr = I.roomRows(L, 1);
  assert.equal(rr.length, 2); assert.equal(I.vetoRows(L, 1).length, 1);
  const g = I.proofStats(rr); assert.equal(g.n, 1); assert.equal(g.nP, 1);
});
test('🔍 기록: 도현 빼기에서 막은 🪝 대기 → wb · 승우 한도로 멈춘 표본은 au 아님(x) · 승우를 거친 표본만 au', () => {
  const snap = { at: T0, picks: [] }, mk = (v) => ({ ip: { v, P: 0, C: 1, pv: 1 }, r: {} });
  const self = { cfg: {}, needConf: () => 50 };
  const res = { market: 'KRW-A', reason: 'insp', insp: { act: 'W', live: false }, zo: { ia: 'W' }, others: [
    { market: 'KRW-B', reason: 'insp', cf: 1, zo: { ia: 'N' }, insp: { act: 'N', audit: 1 } }, // 🎲 표본인데 승우 한도로 멈춤 (ace 없음)
    { market: 'KRW-C', reason: 'insp', cf: 1, zo: { ia: 'N' }, ace: { decision: 'BUY', confidence: 80 }, insp: { act: 'N', audit: 1 } }, // 승우를 거친 표본
    { market: 'KRW-D', reason: 'insp', cf: 1, zen: { verdict: 'HOLD' }, insp: { act: 'N', audit: 1 } }, // 도현 회의: 도현에서 멈춘 표본 (판단 앎)
  ] };
  self.inspM = { snap, of: b => mk(b.market === 'KRW-A' ? 'W' : 'N'), seen: () => true };
  const f = I.methods.inspPrep.call(self, res, snap, T0);
  const A = f({ market: 'KRW-A' }).ip, B = f({ market: 'KRW-B' }).ip, C = f({ market: 'KRW-C' }).ip, Dd = f({ market: 'KRW-D' }).ip;
  assert.equal(A.wb, 1); assert.equal(A.x, 1);
  assert.equal(B.x, 1); assert.ok(!B.au, '한도로 멈춘 표본은 승우 판단 없음');
  assert.equal(C.au, 1); assert.equal(C.a, 1);
  assert.equal(Dd.au, 1);
});
test('🔍 도현 빼기 판정 코드: 증명된 🪝 대기는 막지 않고 눌림 대기로 · 표본 감사는 실제로 막는 후보만', () => {
  const ag = read('js/agents.js'), ins = read('js/inspect.js');
  assert.match(ag, /const zBlk = zoc && a0\.act !== 'B' && !\(a0\.live && a0\.act === 'W'\);/);
  assert.match(ag, /if \(zBlk && !cf\) return/);
  assert.match(ins, /zoM \? act === 'N' \|\| \(act === 'W' && !live\) : live && act === 'N'/);
  assert.match(read('js/zenoff.js'), /x\.audit && !x\.cap/);
});

const PRIOR_N = I.PRIOR_IDS.length;
test('📏 임시 규칙 기록: 맞은 미리 정한 규칙 id 전부 (ip.pr · 꺼진 규칙도) · 꺼진 규칙은 provCal 에서 빠짐', () => {
  assert.equal(PRIOR_N, 7);
  assert.deepEqual(I.priorHits({ rsi: 85, r15: 7, spread: 0.1 }), ['rsi_hi', 'r15_hi']);
  I.provReset();
  const c0 = I.provCal([], T0), c1 = I.provCal([], T0, null, new Set(['rsi_hi']));
  assert.ok(c0.rules.some(r => r.id === 'rsi_hi')); assert.ok(!c1.rules.some(r => r.id === 'rsi_hi')); assert.deepEqual(c1.off, ['rsi_hi']);
  const st = { pv: 0, calPv: 0, w: {}, mode: 'shadow' };
  const x = I.inspRow({ rsi: 85, valX: 1 }, c1, st);
  assert.deepEqual(x.ip.pr, ['rsi_hi'], '꺼져도 맞았는지는 남김'); assert.equal(x.ip.tmp, 1); assert.equal(x.ip.v, 'B', '꺼진 규칙은 안 막음');
  assert.deepEqual(x.ip.po, ['rsi_hi'], '꺼진 규칙이 있었으면 막았음'); assert.ok(!x.ip.pd);
  const y = I.inspRow({ rsi: 85 }, c0, st).ip; assert.equal(y.v, 'N'); assert.deepEqual(y.pd, ['rsi_hi'], '이 규칙이 막음을 정함'); assert.ok(!y.po);
  assert.match(read('js/inspect.js'), /if \(off\?\.size\) data = data\.filter\(r => !off\.has\(r\.id\)\)/, '끈 규칙은 같은 id 기록 규칙도 뺌');
});
test('📏 규칙 하나씩 채점: 이긴 후보를 확실히 막는 규칙만 · 그림자는 끌 후보만 · 자동이면 끔 · 나빠지면 다시 켬', () => {
  mem.clear(); F.setFamK(null);
  const L = [];
  for (let d = 0; d < 8; d++) for (let k = 0; k < 6; k++) {
    const i = d * 6 + k;
    L.push(team(i, { v: 'N', pv: 0, tmp: 1, a: 1, P: 0, C: 0.6, pr: ['rsi_hi'], pd: ['rsi_hi'] }, 0.8 + (i % 4) * 0.05, d, `KRW-R${k}`)); // RSI 규칙이 막은 후보는 이김
    L.push(team(i + 100, { v: 'N', pv: 0, tmp: 1, a: 1, P: 0, C: 0.6, pr: ['spread_hi'], pd: ['spread_hi'] }, -0.6 + (i % 3) * 0.05, d, `KRW-S${k}`)); // 호가 넓음은 맞게 막음
  }
  const sc = P.ruleScores(L, I.PRIOR_IDS);
  assert.ok(sc.rsi_hi.ok, JSON.stringify(sc.rsi_hi)); assert.equal(sc.spread_hi.ok, false); assert.equal(sc.kpm_hi.n, 0);
  let r = P.ruleDaily({}, L, I.PRIOR_IDS, T0 + 20 * DAY);
  assert.deepEqual(r.ch.map(c => [c.id, c.k]), [['rsi_hi', 'would']]); assert.equal(P.ruleOffIds({}).size, 0, '그림자: 안 끔');
  r = P.ruleDaily({ inspRule: 'auto' }, L, I.PRIOR_IDS, T0 + 20 * DAY, true);
  assert.deepEqual(r.ch.map(c => [c.id, c.k]), [['rsi_hi', 'off']]);
  assert.deepEqual([...P.ruleOffIds({ inspRule: 'auto' })], ['rsi_hi']); assert.equal(P.ruleOffIds({ inspRule: 'shadow' }).size, 0, '⚙ 그림자면 다 켜짐 (영구로 안 풂)');
  const bad = L.map(p => (p.ip.pr[0] === 'rsi_hi' ? { ...p, xr: -0.5 } : p));
  mem.clear(); P.ruleDaily({ inspRule: 'auto' }, L, I.PRIOR_IDS, T0 + 20 * DAY, true);
  r = P.ruleDaily({ inspRule: 'auto' }, bad, I.PRIOR_IDS, T0 + 21 * DAY);
  assert.deepEqual(r.ch.map(c => [c.id, c.k]), [['rsi_hi', 'on']]); assert.equal(P.ruleOffIds({ inspRule: 'auto' }).size, 0);
  const lines = I.ruleLines({ inspRule: 'auto' }); assert.equal(lines.length, 7); assert.ok(lines.every(x => x.ko));
  assert.match(I.inspPlusHtml({}), /📏 임시 규칙 하나씩 성적/);
});
test('🌫 회색 구간 ×0.5: 문턱 ±0.15 · 통과는 −½xr · 막힘은 +½xr · 쪽마다 따로 증명 → ⚙ 자동일 때만 실전 · inspVeto 비킴', () => {
  mem.clear(); F.setFamK(null);
  assert.equal(P.grayOf({ v: 'B', P: 0, C: 0.15 }, 0.25, 0.5), 'p');
  assert.equal(P.grayOf({ v: 'N', P: 0, C: 0.3 }, 0.25, 0.5), 'b');
  assert.equal(P.grayOf({ v: 'N', P: 0, C: 0.5 }, 0.25, 0.5), null);
  assert.equal(P.grayOf({ v: 'W', P: 0, C: 0.3 }, 0.25, 0.5), null);
  assert.equal(P.grayOf({ v: 'N', P: 0, C: 0.55, tmp: 1 }, 0.25, 0.5), 'b', '임시 규칙은 문턱 0.5');
  assert.equal(P.grayOf({ v: 'B', P: 0, C: 0 }, 0.25, 0.5), null);
  const L = [];
  for (let d = 0; d < 8; d++) for (let k = 0; k < 5; k++) {
    const i = d * 5 + k;
    L.push(team(i, { v: 'B', pv: 1, a: 1, P: 0, C: 0.2 }, -0.6 - (i % 3) * 0.05, d, `KRW-P${k}`)); // 문턱 바로 아래 통과가 짐 → ×0.5 가 나음
  }
  const xs = P.grayRows(L, 0.25, 0.5); assert.equal(xs.length, 40); assert.ok(xs.every(x => x.k === 'p' && x.v > 0));
  let r = P.grayDaily({}, L, 0.25, 0.5, T0 + 20 * DAY);
  assert.deepEqual(r.ch, [], '⚙ 그림자: 켜지 않음 (기록만)'); assert.equal(r.st.on, false); assert.equal(r.st.onP, false); assert.ok(r.st.chkP.ok);
  r = P.grayDaily({ inspGray: 'auto' }, L, 0.25, 0.5, T0 + 20 * DAY, true);
  assert.deepEqual(r.ch.map(c => [c.k, c.c]), [['p', 'on']]); assert.equal(P.grayLive({}), false, '⚙ 그림자: 실전 안 씀'); assert.equal(P.grayLive({ inspGray: 'auto' }), true);
  assert.deepEqual(P.grayLiveK({ inspGray: 'auto' }), { b: false, p: true });
  assert.equal(P.grayHalf({ inspGray: 'auto' }, { v: 'B', P: 0, C: 0.15 }, 0.25, 0.5), 'p');
  assert.equal(P.grayHalf({ inspGray: 'auto' }, { v: 'N', P: 0, C: 0.3 }, 0.25, 0.5), '', "'p' 증명으로 'b'(더 삼)는 안 켜짐");
  const self = { cfg: { inspGray: 'auto', inspectPanel: 'auto' } };
  assert.equal(I.methods.inspVeto.call(self, { ip: { v: 'N', pv: 1 }, insp: { half: 'b' } }, true), null);
  assert.match(read('js/engine.js'), /res\.insp\?\.half && !res\.gray \? 0\.5 : 1/);
});

test('⚙ 기본 그림자 · 📋 장치 줄 · sw FILES · 화면', () => {
  for (const k of ['inspRule', 'inspGray']) { assert.equal(S.DEFAULT_SETTINGS[k], 'shadow', k); /* 🎯 v226.24 deskSwap 은 기본 자동 (v22624) */ assert.match(read('index.html'), new RegExp(`name="${k}"><option value="shadow">`)); }
  const sw = read('sw.js'); assert.match(sw, /'js\/deskswap\.js'/); assert.match(sw, /'js\/inspplus\.js'/);
  assert.equal(F.FAM.all, 25); // 🔧 v226.19 묶음: v226.17 묶음 20 (🗳 다수결 크기) + 3
});

// ── v226.19 검사 고침 ─────────────────────────────────────────────────────
test('🌫 검사 고침 재현 r1: 통과 쪽이 이기고 막힘 쪽 4건이 다 져도 막힘 ×0.5(더 삼)는 안 켜짐 · 켠 뒤 시험 기간', () => {
  mem.clear(); F.setFamK(null);
  const L = [];
  for (let d = 0; d < 8; d++) for (let k = 0; k < 6; k++) L.push(team(d * 6 + k, { v: 'B', P: 1, C: 1.2, pv: 3, a: 1 }, -0.6 + ((k % 3) - 1) * 0.1, d, `KRW-P${k}`));
  for (let d = 0; d < 4; d++) L.push(team(200 + d, { v: 'N', P: 1, C: 1.3, pv: 3, a: 1, au: 1 }, -1.5, d, `KRW-Z${d}`));
  const g = P.grayStats(L, 0.25, 0.5); assert.equal(g.nB, 4); assert.equal(g.ok, false, "'b' 는 자기 증명 없음"); assert.ok(g.p.ok);
  const r = P.grayDaily({ inspGray: 'auto' }, L, 0.25, 0.5, T0 + 9 * DAY);
  assert.equal(r.st.on, false); assert.equal(r.st.onP, true);
  assert.equal(P.grayHalf({ inspGray: 'auto' }, { v: 'N', P: 1, C: 1.3 }, 0.25, 0.5), '', '진 막힘 후보는 계속 막힘');
  // 켠 뒤 6일 동안 ×0.5 가 손해 (통과 후보가 이김) → 전체 평균은 아직 + 여도 시험 기간에서 끔
  const L2 = [...L]; for (let d = 9; d < 15; d++) for (let k = 0; k < 3; k++) L2.push(team(300 + d * 3 + k, { v: 'B', P: 1, C: 1.2, pv: 3, a: 1 }, 0.3, d, `KRW-P${k}`));
  const r2 = P.grayDaily({ inspGray: 'auto' }, L2, 0.25, 0.5, T0 + 16 * DAY);
  assert.ok(r2.st.chkP.mean > 0, JSON.stringify(r2.st.chkP)); assert.deepEqual(r2.ch.map(c => [c.k, c.c]), [['p', 'off']]); assert.equal(r2.st.onP, false);
  // 자동으로 켠 뒤 ⚙ 그림자로 바꾸면 꺼 둠 (다시 자동이면 새로 켜고 새 시험 기간)
  mem.clear(); P.grayDaily({ inspGray: 'auto' }, L, 0.25, 0.5, T0 + 9 * DAY); assert.equal(P.grayState().onP, true);
  P.grayDaily({}, L, 0.25, 0.5, T0 + 10 * DAY); assert.equal(P.grayState().onP, false);
});
test('📏 검사 고침 재현 r3: 막지 않은(통과) 줄·회의실 판단 모르는 줄은 안 셈 · 실제로 막은 후보가 지면 안 끔 · 끈 뒤 시험 기간', () => {
  mem.clear(); F.setFamK(null);
  const L = [];
  for (let d = 0; d < 20; d++) {
    for (let k = 0; k < 5; k++) L.push(team(d * 10 + k, { v: 'B', pv: 0, tmp: 1, P: 0, C: 0.2, pr: ['r15_hi'] }, 0.8 + (k % 3) * 0.05, d, `KRW-W${k}`));
    L.push(team(d * 10 + 7, { v: 'N', pv: 0, tmp: 1, a: 1, P: 0, C: 0.7, pr: ['r15_hi'], pd: ['r15_hi'] }, -0.9, d, `KRW-L${d % 5}`));
  }
  const sc = P.ruleScores(L, I.PRIOR_IDS); assert.equal(sc.r15_hi.n, 20); assert.ok(sc.r15_hi.mean < 0); assert.equal(sc.r15_hi.ok, false);
  P.ruleDaily({ inspRule: 'auto' }, L, I.PRIOR_IDS, T0 + 21 * DAY); assert.equal(P.ruleOffIds({ inspRule: 'auto' }).size, 0);
  // 시험 기간: 끈 뒤 꺼 둔 규칙이 막았을 후보(po)가 6일 동안 짐 → 전체는 아직 + 여도 다시 켬
  mem.clear();
  const W2 = [];
  for (let d = 0; d < 8; d++) for (let k = 0; k < 6; k++) W2.push(team(d * 6 + k, { v: 'N', pv: 0, tmp: 1, a: 1, P: 0, C: 0.6, pr: ['rsi_hi'], pd: ['rsi_hi'] }, 0.8 + ((d * 6 + k) % 4) * 0.05, d, `KRW-R${k}`));
  P.ruleDaily({ inspRule: 'auto' }, W2, I.PRIOR_IDS, T0 + 9 * DAY); assert.deepEqual([...P.ruleOffIds({ inspRule: 'auto' })], ['rsi_hi']);
  for (let d = 10; d < 16; d++) for (let k = 0; k < 2; k++) W2.push(team(500 + d * 2 + k, { v: 'B', pv: 0, tmp: 1, a: 1, P: 0, C: 0.2, pr: ['rsi_hi'], po: ['rsi_hi'] }, -0.1, d, `KRW-R${k}`));
  const r = P.ruleDaily({ inspRule: 'auto' }, W2, I.PRIOR_IDS, T0 + 17 * DAY);
  assert.ok(r.st.sc.rsi_hi.mean > 0 && r.st.sc.rsi_hi.t >= 1, JSON.stringify(r.st.sc.rsi_hi)); assert.deepEqual(r.ch.map(c => [c.id, c.k]), [['rsi_hi', 'on']]);
  // ⚙ 그림자로 바꾸면 꺼 둔 기록도 지움
  mem.clear(); P.ruleDaily({ inspRule: 'auto' }, W2.slice(0, 48), I.PRIOR_IDS, T0 + 9 * DAY); assert.equal(Object.keys(P.ruleState().off).length, 1);
  P.ruleDaily({}, W2, I.PRIOR_IDS, T0 + 10 * DAY); assert.equal(Object.keys(P.ruleState().off).length, 0);
});
test('🎯 검사 고침 재현 r2: 그림자 교체는 같은 짝을 매시간 기록하지 않음 (가상 목록) · 그림자면 증명돼도 안 켬', () => {
  const x = fakeDesk({}, false);
  for (let h = 0; h < 24; h++) x.e.deskSwapTick(x.now + h * 3600e3 + h);
  const log = W.swLoad().log;
  assert.equal(log.length, 1, JSON.stringify(log)); assert.equal(x.said.filter(s => /교체 후보/.test(s)).length, 1);
  assert.deepEqual(x.ds.coins, ['KRW-XRP', 'KRW-BTC']);
  const v = W.swapVirt({ coins: ['A', 'B'], since: {} }, [{ at: 0, out: 'A', in: 'C' }], 3600e3);
  assert.deepEqual(v.coins, ['C', 'B']); assert.equal(v.since.C, 0); assert.equal(v.swOut.A, 0);
  assert.deepEqual(W.swapVirt({ coins: ['A', 'B'] }, [{ at: 0, out: 'A', in: 'C' }], 25 * 3600e3).coins, ['A', 'B'], '24시간 지나면 끝');
  // 증명 확인: 그림자면 증명돼도 안 켬 → 자동으로 바꾼 다음 날 켬 (시험 기간은 그때부터)
  const log2 = [];
  for (let d = 0; d < 8; d++) for (let k = 0; k < 5; k++) log2.push({ at: T0 + d * DAY + k * 3600e3, out: 'KRW-XRP', in: `KRW-C${k}`, dl: 0.3 + ((d + k) % 3) * 0.02 });
  const s = { log: log2, on: false, day: '' };
  assert.equal(W.swapDaily(s, T0 + 20 * DAY, 'shadow'), ''); assert.equal(s.on, false); assert.ok(s.chk.ok);
  assert.equal(W.swapDaily(s, T0 + 21 * DAY, 'auto'), 'on'); assert.equal(s.at, T0 + 21 * DAY);
  W.swapDaily(s, T0 + 21 * DAY, 'shadow'); assert.equal(s.on, false, '그림자로 바꾸면 끔');
});
test('🎯🔍 검사 고침: 6시간 고르기가 교체를 되돌리지 않음 · 🌫 회색이면 🚩 선발대 안 보냄 · 💾 백업 LEVER_KEYS', async () => {
  const dk = read('js/desk.js');
  assert.match(dk, /const pk = deskPick\(cands\.filter\(c => !swBack\(c\.m\)\), ds\.coins, \[\.\.\.pins, \.\.\.new Set\(swIn\)\]\);/);
  assert.match(read('js/agents.js'), /if \(\(a0\?\.live \|\| zoc\) && \(a0\.act !== 'B' \|\| a0\.half\)\)/);
  const B = await import('../../app/js/backup.js');
  for (const k of ['deskSwap', 'inspRuleOff', 'inspGray']) assert.ok(B.LEVER_KEYS.includes(k), k);
});

test('🔧 v226.19 묶음: ⛔ helper 하나 (desk.js) · ds.ban 도 since 와 같이 30일 뒤 지움 · 6시간 지킴은 마지막으로 들어온 때', () => {
  assert.equal(W.deskBanOf, D.deskBanOf); assert.equal(W.deskBanKeep, D.deskBanKeep);
  const ds = { coins: [], since: { 'KRW-A': 1 }, gone: { 'KRW-A': 1 }, ban: { 'KRW-A': { t: 1, why: '⛔' } }, tlock: {} };
  const eng = { deskSince: D.methods.deskSince };
  eng.deskSince(ds, [], [], 1 + D.DK.sinceKeepMs - 10); assert.ok(ds.ban['KRW-A'] && ds.since['KRW-A'], '30일 안이면 남김');
  eng.deskSince(ds, [], [], 1 + D.DK.sinceKeepMs + 1); assert.equal(ds.ban['KRW-A'], undefined); assert.equal(ds.since['KRW-A'], undefined);
  const now = 100 * 3600e3, at = W.deskInAt({ since: { X: 1 }, hist: [{ at: now - 3600e3, in: ['X'], out: [] }, { at: 5, in: ['Y'] }] });
  assert.equal(at.X, now - 3600e3, '다시 들어온 때'); assert.equal(at.Y, 5);
  const base = { coins: ['X'], pool: ['Z'], now, trows: [...Array(12)].flatMap((_, i) => [{ m: 'X', t: now - i * 40 * 60e3 - 1, net: -0.2 }, { m: 'Z', t: now - i * 40 * 60e3 - 1, net: 0.4 }]) };
  assert.equal(W.swapPlan({ ...base, since: at }).length, 0, '다시 들어온 지 1시간 → 안 뺌');
  assert.equal(W.swapPlan({ ...base, since: { X: 1 } }).length, 1, '첫 때만 보면 뺐을 것');
});
