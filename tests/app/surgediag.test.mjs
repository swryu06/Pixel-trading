// 🎯 놓친 급등 진단 (v163, 측정만): 급등 찾기(5분 저점 +0.8% · 거래대금 바닥 · 60분에 한 번 · 처음 본 1분 시세) · 바빠서 못 엶 기록(요청 0)
//  · 나누기(처음 건드린 것: 못 봄·늦게 봄·바빠서·문턱·회의·기다리다·추격 대기·그림자·샀음) · 그때 샀다면(⚡ 계획·⚡ 그림자와 같은 채점) · 바닥에서(참고)
//  · 엔진(5분마다 3건 · 1분봉 1번씩 · 16시간 · 실패 2번) · 저장 상한·ASCII · 카드 · 매매·요청은 그대로
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../../app/js/store.js';
import * as J from '../../app/js/journal.js';
import { roundTripPct } from '../../app/js/risk.js';
import { simTrade } from '../../app/js/backtest.js';
import { nowBars, kstTo } from '../../app/js/entry.js';
import { normCandles } from '../../app/js/ta.js';
import { fastPlan, scoreFast } from '../../app/js/fastlane.js';
import * as SDm from '../../app/js/surgediag.js';
const { SD, surgeFind, boxHi, surgeLog, logSurges, busyLog, logBusy, blkCode, surgeClass, surgeData, realOf, surgePlan, scoreSurge, surgeStats, tagKo, CAT } = SDm;
const sdDrops = SDm.sdDrops ?? (() => 0);

const A = 'KRW-AAA', B = 'KRW-BBB', C = 'KRW-CCC';
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const KEYS = ['surgeLog', 'sdBusy', 'upGate', 'preds', 'waitLog', 'chaseLog', 'driftLog', 'fastLog', 'journal', 'autGhost', 'sprGhost', 'protGhost', 'outcomes', 'autRules', 'entryOff', 'wideOff'];
const reset = () => { for (const k of KEYS) S.save(k, k === 'autRules' ? { active: [] } : ['entryOff', 'wideOff'].includes(k) ? {} : []); S.save('sdDrop', null); };
// 1분 전체 시세 (n분, 마지막이 last): coins { m: k분 전 가격 (null 이면 없음) } · 거래대금은 1분에 rate원
function polls(last, coins, n = 70, rate = 1e6) {
  const h = [], acc = {};
  for (let k = n - 1; k >= 0; k--) {
    const px = {}, ac = {};
    for (const [m, f] of Object.entries(coins)) { acc[m] = (acc[m] || 0) + (k === n - 1 ? 0 : rate); ac[m] = acc[m]; const p = f(k); if (p != null) px[m] = p; }
    h.push({ at: last - k * 60e3, acc: ac, px });
  }
  return h;
}
const hvAll = (h, v = 6e7) => Object.fromEntries(Object.keys(h.at(-1).px).map(m => [m, v]));
// k분 전: 1000 → 3분 전 바닥 998 → 지금 now
const rise = (now = 1006.1, low = 998, lowK = 3) => k => (k === 0 ? now : k === lowK ? low : 1000);

test('🎯 급등 찾기: 5분 저점 +0.8%↑ · 시간당 거래대금 3천만 원↑ · 바로 앞 시세가 이미 넘었으면 처음 아님 · 끊긴 기록·낡은 시세는 안 봄 · 많이 오른 순 6개', () => {
  const now = 1.8e12, f = (coins, o = {}) => { const h = polls(now, coins); return surgeFind(h, o.hv || hvAll(h), o.now ?? now, o.skip); };
  const r = f({ [A]: rise() });
  assert.equal(r.length, 1);
  assert.deepEqual(r[0], { m: A, t0: now - 3 * 60e3, t1: now, p0: 998, p1: 1006.1, up: 0.81 });
  assert.deepEqual(f({ [A]: rise(1005.9) }), [], '+0.79%: 아직');
  assert.deepEqual(f({ [A]: rise(1006.1, 998, 6) }), [], '바닥이 5분 30초보다 전이면 5분 저점이 아님 (지금 1000 기준 +0.61%)');
  assert.equal(f({ [A]: rise(1006.1, 998, 5) }).length, 1, '딱 5분 전 바닥은 됨');
  // 같은 저점이 두 번이면 나중 것 (오르기 직전 바닥)
  assert.equal(f({ [A]: k => (k === 0 ? 1006.1 : k === 4 || k === 2 ? 998 : 1000) })[0].t0, now - 2 * 60e3);
  // 바로 앞 시세가 이미 +0.8% 넘었으면 처음 본 시세가 아님 (60분 쉼이 끝난 뒤 이어 오르는 중 등)
  assert.deepEqual(f({ [A]: k => (k === 0 ? 1008 : k === 1 ? 1006.5 : k === 3 ? 998 : 1000) }), []);
  // 거래대금 바닥
  const h = polls(now, { [A]: rise(), [B]: rise() });
  assert.deepEqual(surgeFind(h, { [A]: 2.9e7, [B]: 3e7 }, now).map(x => x.m), [B], '시간당 3천만 원 (📡 조사 바닥과 같음)');
  assert.equal(SD.floorKRW, 3e7);
  assert.deepEqual(surgeFind(h, null, now), [], '거래대금 모름');
  assert.deepEqual(f({ [A]: rise() }, { skip: m => m === A }), [], '건너뛸 코인');
  assert.deepEqual(f({ [A]: rise() }, { now: now + 91e3 }), [], '마지막 시세가 90초 넘게 낡음');
  const gap = polls(now, { [A]: rise() }).filter(p => p.at !== now - 2 * 60e3 && p.at !== now - 3 * 60e3);
  assert.deepEqual(surgeFind(gap, hvAll(gap), now), [], '5분 안 시세가 150초 넘게 끊김 (화면 꺼졌다 켜짐)');
  const few = polls(now, { [A]: rise() }, 3);
  assert.deepEqual(surgeFind(few, hvAll(few), now), [], '5분 안 시세 4번 미만');
  // 가격 없는 코인 · 많이 오른 순 · 최대 6개
  const coins = Object.fromEntries(many(8, i => [`KRW-C${i}`, rise(1006.1 + i)]));
  const r8 = f({ ...coins, [B]: () => null });
  assert.deepEqual(r8.map(x => x.m), ['KRW-C7', 'KRW-C6', 'KRW-C5', 'KRW-C4', 'KRW-C3', 'KRW-C2']);
  // ⚡ 빠른 돌파와 같은 박스 최고 (3~63분 전)
  const hb = polls(now, { [A]: k => (k === 2 ? 1100 : k === 10 ? 1010 : k === 64 ? 1200 : 1000) });
  assert.equal(boxHi(hb, A, now), 1010, '지난 3분 · 63분 넘은 것은 뺌');
  assert.equal(boxHi(hb, B, now), null);
});

// ── 엔진
async function engine(now) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [], logs = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push([a, t]) : k === 'log' ? (a, t) => logs.push(t) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, breadth: false, feePct: 0.04, slippagePct: 0.05, relayIP: '', capitalKRW: 1e6, maxOpen: 30, maxTradesPerDay: 100, dailyLossPct: 3, upbit: true, binance: true });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.waits = []; e.st.upBlock = {}; e.st.lastCycle = now - 30 * 60e3; e.st.lastEarly = now - 30 * 60e3; e.st.watch = null;
  e.busy = false; e.down = null;
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  const calls = [];
  e.api = new Proxy({}, { get: (_, k) => async (...a) => { calls.push([k, ...a]); if (k === 'candles') return e.raw?.[a[0]] ?? []; throw new Error('요청 없어야 함'); } });
  return { e, said, logs, calls };
}

test('🎯 엔진 급등 기록 (1분 시세마다 한 번 · 요청 0): 박스 최고·📡 호가 · 같은 코인 60분 · 보유·스테이블·공지 막힘 뺌 · 매매 시간만 · ASCII · 150건', async () => {
  reset();
  const now = Date.now(), { e, calls } = await engine(now);
  e.polls = polls(now, { [A]: rise(), [B]: rise(1007), 'KRW-USDT': rise(), [C]: rise(), 'KRW-DDD': rise() }, 70, 1e6);
  e.st.positions = [{ market: C, openedAt: now - 3600e3 }]; e.st.upBlock = { 'KRW-DDD': now + 3600e3 };
  e.wideSv = { at: now - 60e3, list: [{ m: A, sp: 0.1234, v: 1e8 }] };
  assert.equal(e.surgeWatch(now), 2);
  const l = surgeLog();
  assert.deepEqual(l.map(x => x.m), [B, A], '보유(C) · 스테이블 · 업비트 공지 막힘(DDD) 뺌 · 많이 오른 순');
  assert.deepEqual(l[1], { m: A, t0: now - 3 * 60e3, t1: now, p0: 998, p1: 1006.1, hi: 1000, sp: 0.123 });
  assert.equal(l[0].sp, undefined, '조사에 없으면 호가 모름');
  assert.ok(/^[\x20-\x7e]*$/.test(JSON.stringify(l)), 'ASCII');
  assert.equal(e.surgeWatch(now + 5e3), 0, '같은 1분 시세는 한 번만');
  // 60분 안 같은 코인은 다시 안 남김 (앱을 다시 켜도 기록으로)
  const f2 = await engine(now + 61e3);
  f2.e.polls = polls(now + 61e3, { [A]: k => (k === 0 ? 1016 : k === 2 ? 1006 : 1010), [C]: rise() });
  assert.equal(f2.e.surgeWatch(now + 61e3), 1); assert.equal(surgeLog().at(-1).m, C);
  // 매매 시간 아님 · 빗썸 이상 · 시세 기록 짧음(거래대금 모름) → 안 남김
  reset();
  const f3 = await engine(now); f3.e.polls = polls(now, { [A]: rise() });
  f3.e.ph = () => ({ phase: 'off', minutesLeft: 0, kst: {} }); assert.equal(f3.e.surgeWatch(now), 0);
  const f4 = await engine(now); f4.e.polls = polls(now, { [A]: rise() }); f4.e.down = { why: 'x' }; assert.equal(f4.e.surgeWatch(now), 0);
  const f5 = await engine(now); f5.e.polls = polls(now, { [A]: rise() }, 10); assert.equal(f5.e.surgeWatch(now), 0, '1시간 거래대금 계산 전 (20분 미만)');
  const f6 = await engine(now); f6.e.polls = polls(now, { [A]: rise() }, 70, 4e5); assert.equal(f6.e.surgeWatch(now), 0, '시간당 2,400만 원 < 3천만 원');
  assert.equal(surgeLog().length, 0);
  assert.equal(calls.length + f2.calls.length + f3.calls.length + f6.calls.length, 0, '요청 0');
  // 상한 (v163 고침): 나눈 것은 최근 150건 · 나누기 전(65분 기다리는 중)은 밀어내지 않음 (최대 300건)
  logSurges(many(160, i => ({ m: `KRW-X${i}`, t0: i, t1: i + 1, p0: 1, p1: 1.01 })));
  assert.equal(surgeLog().length, 160); assert.equal(surgeLog()[0].m, 'KRW-X0');
  // tick 이 pollAll 바로 뒤에 부름
  const src = readFileSync(new URL('../../app/js/engine.js', import.meta.url), 'utf8');
  assert.match(src, /const pn = await this\.pollAll\(\)\.catch\(\(\) => 0\); this\.surgeWatch\(\); if \(pn > 0\) this\.kimpPollTick\?\.\(\); \}/); // 🌏 v175 김프는 빗썸 시세를 방금 받았을 때만
  reset();
});

test('🎯 바빠서 못 엶 (하나뿐인 새 기록 · 요청 0): 회의 중·결재 대기·회의 간격·매수 막힘 동안 선행·돌파 후보 → { m, at, k } · 15초에 한 번 · 같은 코인 5분 · 한가하면 안 남김', async () => {
  reset();
  const now = Date.now(), { e, calls } = await engine(now);
  const lead = ms => ({ leads: () => ms.map(([market, n = 30]) => ({ market, n, up1m: 0.5 })) });
  e.up = lead([[A], ['KRW-BTC'], [C]]); e.bn = lead([[B, 5]]); e.wideSet = { binance: new Set([B]) };
  e.st.positions = [{ market: C }];
  // 한가함(회의 간격도 지남 · 막힘 없음): 기존 길이 다 봄 → 안 남김
  assert.equal(e.surgeBusy(now), 0); assert.deepEqual(busyLog(), []);
  e.busy = true; e.sdBusyAt = 0;
  assert.equal(e.surgeBusy(now), 1);
  assert.deepEqual(busyLog(), [{ m: A, at: now, k: 'b' }], 'BTC · 보유(C) · 📡 넓힌 코인 기록 20번 전(B) 뺌');
  assert.equal(e.surgeBusy(now + 10e3), 0, '15초 안');
  assert.equal(e.surgeBusy(now + 16e3), 0, '같은 코인·같은 이유 5분 안');
  e.busy = false; e.st.pending = { market: 'KRW-ZZZ' };
  assert.equal(e.surgeBusy(now + 32e3), 1); assert.equal(busyLog().at(-1).k, 'p');
  e.st.pending = null; e.st.lastCycle = now - 60e3; e.bn = lead([[B, 30]]);
  assert.equal(e.surgeBusy(now + 48e3), 2); assert.deepEqual(busyLog().slice(-2).map(x => [x.m, x.k]), [[A, 's'], [B, 's']], '지난 회의 3분 안 (앞당긴 회의 간격)');
  e.st.lastCycle = now - 30 * 60e3; e.st.lastEarly = now + 2 * 60e3;
  e.sdBusyAt = 0; assert.equal(e.surgeBusy(now + 6 * 60e3), 2, '앞당긴 회의 5분 안도 간격');
  e.st.lastEarly = now - 30 * 60e3; e.block = () => '동시 보유 30개 한도';
  e.sdBusyAt = 0; assert.equal(e.surgeBusy(now + 7 * 60e3), 2);
  assert.deepEqual(busyLog().at(-1), { m: B, at: now + 7 * 60e3, k: 'x', c: 'max' });
  // 박스 돌파 후보(요청 없이 고르는 부분)도
  e.up = null; e.bn = null; e.block = () => ''; e.busy = true; e.sdBusyAt = 0;
  e.st.watch = { at: now, coins: [{ m: 'KRW-EEE', name: 'E', px: 100, atr: 1, hi: 100 }], btc: null };
  e.polls = polls(now + 8 * 60e3, { 'KRW-EEE': k => (k === 0 ? 101 : 99) });
  assert.equal(e.surgeBusy(now + 8 * 60e3), 1); assert.deepEqual(busyLog().at(-1), { m: 'KRW-EEE', at: now + 8 * 60e3, k: 'b' });
  // 매매 시간 아님 · ⚙ 업비트 끔
  e.ph = () => ({ phase: 'off', kst: {} }); e.sdBusyAt = 0; assert.equal(e.surgeBusy(now + 20 * 60e3), 0);
  assert.equal(calls.length, 0, '요청 0');
  assert.ok(/^[\x20-\x7e]*$/.test(JSON.stringify(busyLog())));
  // 17시간 · 300줄
  reset(); logBusy(many(320, i => ({ m: `KRW-X${i}`, k: 'b' })), now);
  assert.equal(busyLog().length, 300);
  logBusy([{ m: 'KRW-NEW', k: 'b' }], now + 18 * 3600e3); assert.deepEqual(busyLog().map(x => x.m), ['KRW-NEW'], '17시간 지난 줄은 버림');
  assert.equal(blkCode('서킷 브레이커 제한 단계'), 'brk'); assert.equal(blkCode('BTC가 15분 사이 -0.8% 급락 중'), 'btc'); assert.equal(blkCode('🌊 시장 전체가 빠지는 중'), 'br');
  assert.equal(blkCode('오늘 매수 100회를 다 씀'), 'day'); assert.equal(blkCode('오늘 손실 한도 -3% 도달'), 'loss'); assert.equal(blkCode('🛡 보호: 30분 안에 손실 3번'), 'prot');
  // tick: 바쁘든 아니든 (⚡스캘핑) 부름 · 매매 길(upbitEarly·breakouts)은 그대로
  const src = readFileSync(new URL('../../app/js/engine.js', import.meta.url), 'utf8');
  assert.match(src, /if \(scalp\) this\.surgeBusy\(\);/);
  reset();
});

test('🎯 박스 돌파 후보(boPre)는 breakouts 앞부분 그대로: 스캔 코인 박스 위 + 거래대금 상위 20 중 10분 +1% · 30분 안 확인한 코인 뺌 · 많이 오른 순', async () => {
  reset();
  const now = Date.now(), { e } = await engine(now);
  e.st.watch = { at: now, coins: [{ m: A, name: 'A', px: 100, atr: 1, hi: 100 }, { m: B, name: 'B', px: 100, atr: 1, hi: 100 }, { m: C, name: 'C', px: 100, atr: 1 }], btc: null };
  e.polls = polls(now, { [A]: k => (k === 0 ? 100.5 : 99), [B]: k => (k === 0 ? 102 : 99), 'KRW-HOT': k => (k === 0 ? 103 : 101), 'KRW-SLOW': k => (k === 0 ? 100.5 : 100), [C]: k => (k === 0 ? 105 : 99) });
  assert.deepEqual(e.boPre(now).map(x => [x.m, +x.r.toFixed(4)]), [[B, 1.02], ['KRW-HOT', 1.0198], [A, 1.005]]);
  e.boSeen = { [B]: now - 10 * 60e3 };
  assert.deepEqual(e.boPre(now).map(x => x.m), ['KRW-HOT', A]);
  e.polls = []; assert.deepEqual(e.boPre(now), []);
  const src = readFileSync(new URL('../../app/js/engine-watch.js', import.meta.url), 'utf8');
  assert.match(src, /const px = h\.at\(-1\)\.px, seen = \(this\.boSeen \|\|= \{\}\), cand = this\.boPre\(now\);/);
});

// ── 나누기
const T1 = Date.parse('2026-12-10T03:00:00Z'), ev = { m: A, t0: T1 - 3 * 60e3, t1: T1, p0: 998, p1: 1006.1, hi: 1000 };
const iso = ms => new Date(ms).toISOString();
const D0 = () => ({ up: [], busy: [], preds: [], waits: [], chase: [], drift: [], fast: [], trades: [], positions: [], ghosts: [], outs: [] });
const cls = o => { const d = { ...D0(), ...o }; const r = surgeClass(ev, d); return [r.c, r.g]; };
const team = (dt, verdict = 'BUY', m = A) => ({ src: 'TEAM', at: iso(T1 + dt * 1e3), market: m, verdict, total: verdict === 'BUY' ? 5 : 1, need: 3 });
const zen = (dt, verdict, codes) => ({ src: 'ZEN', at: iso(T1 + dt * 1e3), market: A, verdict, ...(codes ? { codes } : {}) });
const ace = (dt, verdict) => ({ src: 'ACE', at: iso(T1 + dt * 1e3), market: A, verdict });

test('🎯 나누기: 못 봄 · 늦게 봄 · 바빠서 · 문턱(🚧·👻·매수 막힘) · 회의(점수·도현·승우·다른 코인·결과) · 기다리다 · 추격 대기 · 그림자 · 샀음', () => {
  assert.deepEqual(cls({}), ['u', undefined], '아무도 안 건드림');
  // 다른 코인 · 창 밖(t0 − 10분 전 · t1 + 5분 뒤) 은 안 셈
  assert.deepEqual(cls({ up: [{ at: T1 - 60e3, m: B, ok: false, tags: ['spread'] }, { at: ev.t0 - 11 * 60e3, m: A, ok: false, tags: ['rsi'] }, { at: T1 + 6 * 60e3, m: A, ok: false, tags: ['rsi'] }] }), ['u', undefined]);
  // 늦게 봄: 처음 건드린 게 t1 뒤 (몇 초 늦었나 · 무엇이 봤나)
  const late = surgeClass(ev, { ...D0(), up: [{ at: T1 + 90e3, m: A, ok: false, tags: ['spread'] }] });
  assert.deepEqual([late.c, late.g, late.fd, late.fk], ['l', 'gate', 90, 'gate']);
  assert.deepEqual(cls({ preds: [team(200, 'HOLD')] }), ['l', 'meet']);
  // 문턱에서 막음 (🚧 이유 첫 꼬리표)
  assert.deepEqual(cls({ up: [{ at: T1 - 30e3, m: A, ok: false, tags: ['spread', 'rsi'], kind: 'upbit' }] }), ['g', 'spread']);
  // 바빠서 못 엶 · 바쁜 뒤 제때(t1 전) 다른 길이 건드리면 그 길 · t1 뒤면 바쁨 그대로
  assert.deepEqual(cls({ busy: [{ m: A, at: T1 - 120e3, k: 'b' }] }), ['b', 'b']);
  assert.deepEqual(cls({ busy: [{ m: A, at: T1 - 120e3, k: 's' }], up: [{ at: T1 - 30e3, m: A, ok: false, tags: ['noise'] }] }), ['g', 'noise']);
  assert.deepEqual(cls({ busy: [{ m: A, at: T1 - 120e3, k: 'p' }], up: [{ at: T1 + 30e3, m: A, ok: false, tags: ['noise'] }] }), ['b', 'p']);
  assert.deepEqual(cls({ busy: [{ m: A, at: T1 - 120e3, k: 'x', c: 'max' }] }), ['g', 'x:max'], '매수 막힘은 문턱 쪽');
  // 문턱 통과 → 회의: 점수 미달 · 도현 관망(이유) · 승우 관망 · 토론은 다른 코인
  const go = [{ at: T1 - 100e3, m: A, ok: true, kind: 'upbit', tags: [] }];
  assert.deepEqual(cls({ up: go, preds: [team(10, 'HOLD')] }), ['m', 'score']);
  assert.deepEqual(cls({ up: go, preds: [team(10), zen(10, 'HOLD', ['chasing_top', 'thin'])] }), ['m', 'zen:chasing_top']);
  assert.deepEqual(cls({ up: go, preds: [team(10), zen(10, 'AVOID')] }), ['m', 'zen']);
  assert.deepEqual(cls({ up: go, preds: [team(10), zen(10, 'BUY'), ace(10, 'HOLD')] }), ['m', 'ace']);
  assert.deepEqual(cls({ up: go, preds: [team(10)] }), ['m', 'rank']);
  assert.deepEqual(cls({ up: go, preds: [team(10), team(10, 'BUY', B), { ...zen(10, 'HOLD'), market: B }] }), ['m', 'rank'], '도현이 본 건 다른 코인');
  // 회의는 사자 → 그 뒤 3분: 🪝 · 대기 작전 · ⏱ · 👻 · 회의 결과
  const buyMeet = [team(10), zen(10, 'BUY'), ace(10, 'BUY')];
  assert.deepEqual(cls({ preds: buyMeet.map(p => ({ ...p, at: iso(T1 - 60e3) })), chase: [{ at: T1 - 50e3, m: A, outcome: 'miss' }] }), ['c', undefined]);
  assert.deepEqual(cls({ preds: buyMeet.map(p => ({ ...p, at: iso(T1 - 60e3) })), waits: [{ at: T1 - 50e3, m: A, exp: T1 + 600e3, out: 'exp', end: T1 + 600e3 }] }), ['w', 'exp']);
  assert.deepEqual(cls({ preds: buyMeet.map(p => ({ ...p, at: iso(T1 - 60e3) })), drift: [{ at: T1 - 50e3, m: A, id: 'd1' }] }), ['w', 'dw']);
  assert.deepEqual(cls({ preds: buyMeet.map(p => ({ ...p, at: iso(T1 - 60e3) })), ghosts: [{ at: T1 - 50e3, market: A, kind: 'entry', type: 'spr' }] }), ['g', 'spr']);
  assert.deepEqual(cls({ preds: buyMeet.map(p => ({ ...p, at: iso(T1 - 60e3) })), ghosts: [{ at: T1 - 50e3, market: A, kind: 'dipmiss' }] }), ['w', 'dip']);
  assert.deepEqual(cls({ preds: buyMeet.map(p => ({ ...p, at: iso(T1 - 60e3) })), outs: [{ at: T1 - 55e3, reason: 'buy' }, { at: T1 - 50e3, reason: 'fee' }] }), ['m', 'fee']);
  assert.deepEqual(cls({ preds: buyMeet.map(p => ({ ...p, at: iso(T1 - 60e3) })) }), ['m', 'none']);
  // 문턱 통과했는데 회의가 안 열림 (🧭 쉼 · 현금 등)
  assert.deepEqual(cls({ up: go, outs: [{ at: T1 - 90e3, reason: 'cash' }] }), ['m', 'cash']);
  assert.deepEqual(cls({ up: go }), ['m', 'nomeet']);
  // 👻 규칙이 먼저 · 걸려 있던 대기 작전 · ⚡ 그림자
  assert.deepEqual(cls({ ghosts: [{ at: T1 - 50e3, market: A, kind: 'skip', pre: 1 }] }), ['g', 'aut']);
  assert.deepEqual(cls({ ghosts: [{ at: T1 - 50e3, market: A, kind: 'protect', type: 'cool' }] }), ['g', 'prot']);
  assert.deepEqual(cls({ ghosts: [{ at: T1 - 50e3, market: A, kind: 'entry', type: 'breakout' }] }), ['g', 'off']);
  assert.deepEqual(cls({ waits: [{ at: T1 - 40 * 60e3, m: A, exp: T1 + 60e3 }] }), ['w', 'open'], 'NEAR: 회의가 걸어 둔 눌림 대기가 안 내려온 채로 오름');
  assert.deepEqual(cls({ waits: [{ at: T1 - 40 * 60e3, m: A, exp: T1 - 20 * 60e3, out: 'exp', end: T1 - 20 * 60e3 }] }), ['u', undefined], '창 전에 끝난 작전');
  assert.deepEqual(cls({ fast: [{ at: T1 - 20e3, m: A }] }), ['f', undefined]);
  assert.deepEqual(cls({ fast: [{ at: T1 - 20e3, m: A, live: 1 }] }), ['y', undefined]);
});

test('🎯 샀음: t0−10분 ~ t1+30분에 산 것 (실제 %) · 들고 있으면 나중에 채움 · 처음 건드린 게 늦었으면 늦게 봄 + 실제', () => {
  const tr = (dt, pct, o = {}) => ({ at: iso(T1 + (dt + 20) * 60e3), opened: iso(T1 + dt * 60e3), market: A, pct, via: 'upbit', mode: 'live', ...o });
  const go = [{ at: T1 - 100e3, m: A, ok: false, tags: ['spread'] }];
  const r = surgeClass(ev, { ...D0(), up: go, trades: [tr(10, 0.42)] });
  assert.deepEqual({ c: r.c, b: r.b, bo: r.bo, bv: r.bv, rp: r.rp, fd: r.fd }, { c: 'y', b: 1, bo: T1 + 10 * 60e3, bv: 'upbit', rp: 0.42, fd: -100 }, '문턱에 막혔어도 그 뒤 30분 안에 샀으면 샀음');
  assert.equal(surgeClass(ev, { ...D0(), up: go, trades: [tr(31, 0.42)] }).c, 'g', '30분 넘어 산 건 다른 매수');
  assert.equal(surgeClass(ev, { ...D0(), up: go, trades: [{ ...tr(-9, 0.42), at: iso(T1 - 4 * 60e3) }] }).c, 'g', '오르기(t0) 전에 이미 판 거래는 아님');
  assert.equal(surgeClass(ev, { ...D0(), up: go, trades: [{ ...tr(-9, 0.42), at: iso(T1 + 60e3) }] }).c, 'y', 't0 전에 사서 오를 때 들고 있었으면 샀음');
  const l = surgeClass(ev, { ...D0(), trades: [tr(4, -0.3)] });
  assert.deepEqual([l.c, l.g, l.fd, l.rp, l.b], ['l', 'buy', 240, -0.3, 1], '처음 건드린 게 t1 뒤 매수 → 늦게 봄 (실제 결과 같이)');
  const p = surgeClass(ev, { ...D0(), up: go, positions: [{ market: A, openedAt: T1 + 120e3, via: 'meet' }] });
  assert.deepEqual([p.c, p.b, p.rp, p.bo], ['y', 1, undefined, T1 + 120e3], '아직 들고 있음');
  assert.equal(realOf({ m: A, bo: T1 + 120e3 }, [tr(2, 0.11)]), 0.11);
  assert.equal(realOf({ m: A, bo: T1 + 120e3 }, [tr(3, 0.11)]), null);
  // surgeData: 지금 모드 거래만 · 유령도 지금 모드
  reset();
  S.save('journal', [tr(1, 0.5), tr(2, 0.6, { mode: 'dry' }), tr(3, 0.7, { gone: 1 })]);
  S.save('autGhost', [{ at: 1, market: A, kind: 'skip', mode: 'live' }, { at: 2, market: A, kind: 'skip', mode: 'dry' }]);
  S.save('sprGhost', [{ at: 3, market: A, kind: 'entry', type: 'spr', mode: 'live' }]);
  const d = surgeData('live', [{ market: B }]);
  assert.deepEqual(d.trades.map(t => t.pct), [0.5]); assert.deepEqual(d.ghosts.map(g => g.at), [1, 3]); assert.deepEqual(d.positions, [{ market: B }]);
  reset();
});

test('🎯 그때 샀다면: t1 매도호가(1분 시세 × (1+호가/2)) · ⚡ 빠른 돌파 계획 · ⚡ 그림자와 같은 채점(재시뮬·실제 왕복·보정) · 바닥(t0)에서는 참고만', () => {
  const cfg = { feePct: 0.04, slippagePct: 0.05 }, rt = roundTripPct(cfg), rtOf = (m, sp) => J.roundTrip(cfg, m, sp);
  const t1b = Math.floor(Date.now() / 60e3) * 60e3 - 90 * 60e3, t1 = t1b + 30e3, t0 = t1b - 3 * 60e3; // 1분 시세는 봉 중간에 옴
  const bar = (ms, o, h, l, c) => ({ candle_date_time_kst: kst(ms), opening_price: o, high_price: h, low_price: l, trade_price: c, candle_acc_trade_volume: 1, candle_acc_trade_price: 1e6 });
  const e1 = { m: A, t0, t1, p0: 998, p1: 1006, hi: 1000, sp: 0.2 };
  const pl = surgePlan(e1, cfg);
  assert.equal(pl.px, 1006 * 1.001); assert.equal(pl.sp, 0.2);
  assert.deepEqual({ stopPct: pl.stopPct, targetPct: pl.targetPct }, fastPlan(1006 * 1.001, 1000, cfg));
  assert.deepEqual(pl.stopPct, 1.05);
  const pn = surgePlan({ ...e1, sp: undefined, hi: undefined }, cfg);
  assert.equal(pn.sp, 0.15, '호가 모르면 0.15% (보수적)'); assert.equal(pn.px, 1006 * 1.00075);
  assert.deepEqual({ stopPct: pn.stopPct }, { stopPct: fastPlan(pn.px, 998, cfg).stopPct }, '박스 최고 모르면 5분 저점');
  // 오르다 꺾임: 바닥에서 샀다면 목표 (t1 봉 안 고점 1020 은 바닥에서 산 쪽만 · 그때 산 쪽은 산 값~종가로 자름) · 그때 샀다면 손절
  const bars = normCandles([...many(30, i => bar(t0 - (30 - i) * 60e3, 1000, 1001, 999, 1000)), bar(t0, 1000, 1000, 998, 998), bar(t0 + 60e3, 998, 1001, 998, 1001), bar(t0 + 120e3, 1001, 1004, 1001, 1004), bar(t1b, 1004, 1020, 1004, 1006),
    ...many(80, i => bar(t1b + (1 + i) * 60e3, 1006 - i * 0.6, 1006 - i * 0.6, 1004 - i * 0.6, 1005 - i * 0.6))]);
  const s = scoreSurge(e1, bars, cfg, rtOf, 0.05);
  const a = scoreFast({ m: A, at: t1, px: pl.px, sp: 0.2, stopPct: pl.stopPct, targetPct: pl.targetPct }, bars, rt, rtOf, 0.05);
  const z = scoreFast({ m: A, at: t0, px: 998 * 1.001, sp: 0.2, stopPct: pl.stopPct, targetPct: pl.targetPct }, bars, rt, rtOf, 0.05);
  assert.deepEqual(s, { n: a.net, xw: a.xw, n0: z.net, sl: 1.05 });
  assert.equal(s.xw, 's'); assert.ok(s.n < -1);
  const r = simTrade(nowBars(bars, pl.px, t1), pl.px, t1, { stopPct: 1.05, targetPct: pl.targetPct, rtPct: rt });
  assert.equal(s.n, +(r.pct - (rtOf(A, 0.2) - 0.1 - rt) - 0.05).toFixed(3), '비용 = 실제 왕복 − 이미 낸 호가 절반 − 재시뮬이 뺀 것 · 보정');
  assert.ok(s.n0 > 0, '바닥에서 샀다면 목표 (지나고 나서야 아는 값)');
  assert.equal(scoreSurge(e1, bars.slice(0, 40), cfg, rtOf), null, '봉 모자람');
});

test('🎯 엔진 나누기·채점 (5분마다 · 그림자 채점에서): 65분 지난 것 30건까지 나눔(요청 0) · 채점은 1분봉 1번씩 3건 · 16시간 넘으면 나누기만 · 실패 2번 · 들고 있던 것 실제 결과 채움', async () => {
  reset();
  const now = Date.now(), t1 = Math.floor(now / 60e3) * 60e3 - 80 * 60e3, { e, calls } = await engine(now);
  const bar = (ms, c) => ({ candle_date_time_kst: kst(ms), opening_price: c, high_price: c, low_price: c, trade_price: c, candle_acc_trade_volume: 1, candle_acc_trade_price: 1e6 });
  e.raw = { [A]: [...many(10, i => bar(t1 - (10 - i) * 60e3, 1000)), ...many(75, i => bar(t1 + i * 60e3, 1006 + i))] };
  const ev0 = (m, dt) => ({ m, t0: t1 + dt - 3 * 60e3, t1: t1 + dt, p0: 998, p1: 1006, hi: 1000 });
  logSurges([ev0(A, 0), ev0(B, 1e3), ev0(C, 2e3), ev0('KRW-DDD', 3e3), ev0('KRW-EEE', 30 * 60e3), { ...ev0('KRW-OLD', 0), t1: now - 17 * 3600e3, t0: now - 17 * 3600e3 - 60e3 }]);
  S.save('upGate', [{ at: t1 - 30e3, m: A, ok: false, tags: ['spread'], kind: 'upbit' }, { at: t1 - 20e3, m: B, ok: false, tags: ['rsi'], kind: 'binance' }]);
  e.st.positions = [{ market: B, openedAt: t1 + 60e3, via: 'meet' }];
  assert.equal(await e.surgeScore(now), 8, '나누기 5 + 채점 3');
  let l = surgeLog(), by = m => surgeLog().find(x => x.m === m);
  assert.deepEqual(l.filter(x => x.c).map(x => x.m), [A, B, C, 'KRW-DDD', 'KRW-OLD'], '65분 지난 것은 한 번에 나눔 (EEE 는 아직 65분 전)');
  assert.deepEqual([by(A).c, by(A).g, by(B).c, by(B).b, by(C).c], ['g', 'spread', 'y', 1, 'u']);
  assert.deepEqual(calls.map(c => [c[0], c[1], c[4]]), [['candles', A, kstTo(Math.min(now, t1 + 130 * 60e3))], ['candles', B, kstTo(Math.min(now, t1 + 1e3 + 130 * 60e3))], ['candles', C, kstTo(Math.min(now, t1 + 2e3 + 130 * 60e3))]]);
  assert.equal(by(A).xw, 't'); assert.ok(by(A).n > 0.3); assert.ok(Number.isFinite(by(A).n0)); assert.equal(by(A).sl, fastPlan(1006 * (1 + SD.spDef / 200), 1000, e.cfg).stopPct);
  assert.equal(by(B).tr, 1); assert.equal(by(B).n, undefined, '봉 없음 → 한 번 더');
  // 다음 5분: B·C 두 번째 실패 → 버림(나누기는 남김) · DDD 채점 · OLD(17시간 지남)는 요청 없이 나누기만
  S.save('journal', [{ at: iso(t1 + 40 * 60e3), opened: iso(t1 + 60e3), market: B, pct: 0.33, via: 'meet', mode: 'live' }]);
  e.st.positions = [];
  await e.surgeScore(now + 5 * 60e3);
  assert.deepEqual(calls.slice(3).map(c => c[1]), [B, C, 'KRW-DDD']);
  assert.equal(by(B).x, 1); assert.equal(by(B).rp, 0.33, '들고 있던 산 것: 거래 일지에 생기면 실제 %');
  assert.equal(by('KRW-OLD').c, 'u'); assert.equal(by('KRW-OLD').x, undefined);
  await e.surgeScore(now + 10 * 60e3);
  assert.equal(by('KRW-OLD').x, 1, '16시간 넘음: 1분봉 안 받음'); assert.equal(calls.length, 7);
  assert.equal(by('KRW-OLD').n, undefined);
  assert.ok(/^[\x20-\x7e]*$/.test(JSON.stringify(surgeLog())), 'ASCII');
  assert.equal(await e.surgeScore(now + 12 * 60e3), 0, '할 일 없으면 0 (요청 0 · EEE 는 아직 62분)'); assert.equal(calls.length, 7);
  // 그림자 채점이 부름
  const src = readFileSync(new URL('../../app/js/engine-shadow.js', import.meta.url), 'utf8');
  assert.match(src, /await this\.surgeScore\(now\)\.catch\(\(\) => \{\}\);/);
  reset();
});

test('🎯 카드 통계: 곳마다 건수·비율·그때 샀다면·실제(산 것) · 가장 많이 놓친 곳(샀음 빼고) · 전체 3시간 칸 t · 바닥에서 · 꼬리표 한국말', () => {
  const T = Date.parse('2026-12-01T00:00:00Z'), row = (i, c, n, o = {}) => ({ m: `KRW-C${i}`, t0: T + i * 4 * 3600e3 - 180e3, t1: T + i * 4 * 3600e3, p0: 1, p1: 1.01, c, n, n0: n + 0.5, ...o });
  const list = [row(0, 'l', -0.2, { g: 'meet', fd: 120 }), row(1, 'l', -0.4, { g: 'gate', fd: 60, b: 1, rp: -0.5 }), row(2, 'l', 0.1, { g: 'meet', fd: 180 }), row(3, 'g', 0.3, { g: 'spread' }), row(4, 'y', 0.2, { b: 1, rp: 0.1 }), row(5, 'y', -0.1, { b: 1 }),
    row(6, 'u', undefined, { x: 1 }), { m: 'KRW-W', t0: 1, t1: 2, p0: 1, p1: 1.01 }];
  const s = surgeStats(list);
  assert.equal(s.n, 7); assert.equal(s.wait, 1);
  assert.deepEqual(s.rows.map(r => [r.c, r.n, r.share]), [['l', 3, 43], ['y', 2, 29], ['u', 1, 14], ['g', 1, 14]]);
  const L = s.rows[0];
  assert.deepEqual([L.net, L.nN, L.real, L.rN, L.bN, L.fd], [-0.17, 3, -0.5, 1, 1, 2]);
  assert.deepEqual(L.tags, [['meet', 2], ['gate', 1]]);
  assert.deepEqual([s.rows[1].real, s.rows[1].rN, s.rows[1].bN], [0.1, 1, 2]);
  assert.equal(s.rows[2].net, null);
  assert.equal(s.top.c, 'l', '샀음은 놓친 곳이 아님');
  assert.equal(s.all.n, 6); assert.equal(s.all.net, -0.02); assert.equal(s.all.m, 6, '4시간 간격 → 3시간 칸 6개');
  assert.equal(s.floor.net, 0.48);
  assert.equal(surgeStats([row(0, 'y', 0.1)]).top, null);
  assert.deepEqual(surgeStats([]).rows, []);
  // 꼬리표
  assert.equal(tagKo('g', 'spread'), '호가 차이'); assert.equal(tagKo('g', 'x:max'), '매수 막힘(보유 한도)'); assert.equal(tagKo('g', 'spr'), '📏 호가÷손절');
  assert.equal(tagKo('b', 's'), '회의 간격'); assert.equal(tagKo('m', 'score'), '점수 미달'); assert.equal(tagKo('m', 'fee'), '💸 수수료 못 넘음');
  assert.equal(tagKo('m', 'zen:chasing_top', ks => `[${ks[0]}]`), '도현 관망([chasing_top])'); assert.equal(tagKo('w', 'exp'), '안 내려옴'); assert.equal(tagKo('l', 'meet'), '회의');
  assert.deepEqual(Object.keys(CAT), ['u', 'l', 'b', 'g', 'm', 'w', 'c', 'f', 'y']);
});

test('🎯 카드 화면 (자료 없어도 그려짐) · index.html · 측정만이라 ⚙ 없음 · 매매 길은 그대로', () => {
  const html = readFileSync(new URL('../../app/index.html', import.meta.url), 'utf8');
  assert.match(html, /<h2>🎯 놓친 급등 <small id="surgen"><\/small><\/h2><p class="note">[^<]*측정만 · 매매 안 바뀜[^<]*<\/p><div id="surgecard"><\/div>/);
  const main = readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /const sh = surgeHtml\(\); \$\('#surgecard'\)\.innerHTML = sh\.body; \$\('#surgen'\)\.textContent = sh\.head;/);
  const i = main.indexOf('function surgeHtml('), j = main.indexOf('\nfunction ', i + 10);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]), cls = n => (n > 0 ? 'up' : n < 0 ? 'dn' : '');
  const mk0 = new Function('surgeStats', 'tagKo', 'CAT', 'SD', 'esc', 'signCls', 'riskKo', 'sdDrops', `${main.slice(i, j)}\n; return surgeHtml;`);
  const mk = (...a) => mk0(...a, () => 0);
  reset();
  const h0 = mk(() => surgeStats(), tagKo, CAT, SD, esc, cls, ks => ks.join())();
  assert.equal(h0.head, ''); assert.match(h0.body, /아직 나눈 급등이 없습니다/);
  const T = Date.parse('2026-12-01T00:00:00Z'), row = (i, c, n, o = {}) => ({ m: `KRW-C${i}`, t0: T + i * 4 * 3600e3 - 180e3, t1: T + i * 4 * 3600e3, p0: 1, p1: 1.01, c, n, n0: n + 0.5, ...o });
  S.save('surgeLog', [row(0, 'l', -0.2, { g: 'meet', fd: 120 }), row(1, 'l', -0.4, { g: 'gate', fd: 60, b: 1, rp: -0.5 }), row(2, 'b', 0.1, { g: 's' }), row(3, 'y', 0.2, { b: 1 }), { m: 'KRW-W', t0: 1, t1: 2, p0: 1, p1: 1.01 }]);
  const h1 = mk(() => surgeStats(), tagKo, CAT, SD, esc, cls, ks => ks.join())();
  assert.equal(h1.head, '(최근 4건)');
  assert.match(h1.body, /<th>어디서<\/th><th>건<\/th><th>비율<\/th><th>그때 샀다면<\/th><th>실제<\/th>/);
  assert.match(h1.body, /<td>늦게 봄<br><small>회의 1 · 🚧 문턱 1 · 평균 1.5분 늦게<\/small><\/td><td>2<\/td><td>50%<\/td><td class="dn">-0.3%<\/td><td class="dn">-0.5%<br><small>1건<\/small><\/td>/);
  assert.match(h1.body, /<td>샀음<\/td><td>1<\/td><td>25%<\/td><td class="up">\+0.2%<\/td><td class=""><small>보유 중 1<\/small><\/td>/);
  assert.match(h1.body, /급등 4건 중 가장 많이 놓친 곳은 '늦게 봄'\(50%\)예요 · 주로 회의\./);
  assert.match(h1.body, /매도호가로 ⚡ 계획대로 샀다면 4건 평균 -0.08% \(비용 뺌\)/);
  assert.match(h1.body, /감지한 순간 사도 비용을 못 넘어요/);
  assert.match(h1.body, /바닥\(5분 저점\)에서 샀다면 \+0.42% — 지나고 나서야 아는 값이라 실제로는 불가능/);
  assert.match(h1.body, /측정만: 매매는 안 바뀜 · 나누기 대기 1건<\/p>/);
  // (v163 고침) 급등이 몰려 못 적은 수 (24시간)
  assert.match(mk0(() => surgeStats(), tagKo, CAT, SD, esc, cls, ks => ks.join(), () => 21)().body, /측정만: 매매는 안 바뀜 · 나누기 대기 1건 · 급등이 몰려 못 적음 21건 \(24시간\)<\/p>/);
  // 측정만: ⚙ 스위치·기본값 없음 · 매수 길(earlyMeet·fastBuy·approve)은 이 모듈을 안 부름
  assert.equal('surgeDiag' in S.DEFAULT_SETTINGS, false);
  const src = readFileSync(new URL('../../app/js/surgediag.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /broker|propose\(|approve\(|earlyMeet|addWaits|this\.cycle\(/);
  reset();
});

// ── v163 고침 (검증 지적)
test('🎯 (v163 고침) 오르기 바로 전에 산 코인도 기록 (샀음으로 나눔) · 오르기 10분 전보다 먼저부터 들고 있던 코인만 뺌', async () => {
  reset();
  const now = Date.now(), { e } = await engine(now);
  e.polls = polls(now, { [A]: rise(), [B]: rise(1007), [C]: rise() }, 70, 1e6);
  e.st.positions = [{ market: A, openedAt: now - 2 * 60e3, via: 'meet' }, { market: B, openedAt: now - 9 * 60e3 }, { market: C, openedAt: now - 3600e3 }];
  assert.equal(e.surgeWatch(now), 2);
  assert.deepEqual(surgeLog().map(x => x.m).sort(), [A, B], 'A: 오름 중(t1 2분 전)에 삼 · B: t0 6분 전에 삼 · C: 1시간 전부터 들고 있음 → 뺌');
  // 나누면 '샀음'
  const ev = surgeLog().find(x => x.m === A), r = surgeClass(ev, { ...D0(), positions: e.st.positions });
  assert.equal(r.c, 'y'); assert.equal(r.b, 1);
  reset();
});
test('🎯 (v163 고침) 급등이 몰려도(1분에 6건 × 30분) 나누기 전 기록은 안 밀려남 · 한 번에 30건씩 나눔 · 300건 넘으면 새 것을 안 적고 수만 셈', async () => {
  reset();
  const T = Date.parse('2026-12-10T01:00:00Z');
  // 이미 나눈 150건이 차 있음
  S.save('surgeLog', many(150, i => ({ m: 'KRW-O' + i, t0: T - 86400e3 + i * 60e3, t1: T - 86400e3 + i * 60e3 + 60e3, p0: 1, p1: 1.01, c: 'u', x: 1 })));
  for (let k = 0; k < 30; k++) logSurges(many(6, j => ({ m: `KRW-F${k}x${j}`, t0: T + k * 60e3 - 180e3, t1: T + k * 60e3, p0: 998, p1: 1006, hi: 1000 })), T + k * 60e3);
  const fl = () => surgeLog().filter(x => x.m.startsWith('KRW-F'));
  assert.equal(fl().length, 180, '30분 동안 생긴 180건이 모두 남음 (예전엔 150건 상한에 밀려 30건이 나누기 전에 사라짐)');
  assert.equal(surgeLog().length, 330); assert.equal(sdDrops(T + 30 * 60e3), 0);
  // 65분 뒤: 5분마다 30건씩 나눔 → 30분 안에 모두
  const now = T + 29 * 60e3 + 66 * 60e3, { e } = await engine(now);
  let runs = 0;
  while (fl().some(x => !x.c) && runs < 10) { await e.surgeScore(now + runs * 5 * 60e3); runs++; }
  assert.equal(runs, 6); assert.ok(fl().every(x => x.c), '모두 나눔');
  assert.equal(surgeLog().filter(x => x.c).length, 150, '나눈 것은 최근 150건으로 (오래된 것부터 뺌)'); assert.ok(!surgeLog().some(x => x.m === 'KRW-O0'));
  // 나누기 기다리는 게 300건이면 새 급등은 안 적고 수만 셈 → 카드에 표시
  reset();
  assert.equal(logSurges(many(320, i => ({ m: 'KRW-P' + i, t0: T + i, t1: T + i + 60e3, p0: 1, p1: 1.01 })), T), 300);
  assert.equal(surgeLog().length, 300); assert.equal(logSurges([{ m: 'KRW-Q', t0: T, t1: T + 1, p0: 1, p1: 1.01 }], T + 60e3), 0);
  assert.equal(sdDrops(T + 60e3), 21); assert.equal(sdDrops(T + 25 * 3600e3), 0, '24시간 지나면 0');
  const main = readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /급등이 몰려 못 적음 \$\{sdDrops\(\)\}건 \(24시간\)/);
  assert.ok(/^[\x20-\x7e]*$/.test(JSON.stringify(S.load('sdDrop', null))), 'ASCII');
  reset();
});
