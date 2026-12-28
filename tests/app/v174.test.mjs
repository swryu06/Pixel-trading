// 📱 v174 화면 업그레이드: 🔮 이때 샀다면 · 📍 차트 매매 표시 · 📈 자산 곡선 · 📅 손익 달력 · 💼 보유 코인 카드
//  보여 주기만 (매매 판단 안 바뀜 · AI 0원 · 새 요청 0) → 계산 함수 · 저장 한도 · 백업 · 서비스 워커 · README
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/dash.js');
const { makeBackup } = await import('../../app/js/backup.js');
const read = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');
const bad = /undefined|NaN|\[object Object\]/;
const T = (d, h, m = 0) => Date.parse(d + 'T00:00:00Z') - 9 * 3600e3 + h * 3600e3 + m * 60e3; // 한국 시각 → ms
const iso = (d, h, m = 0) => new Date(T(d, h, m)).toISOString();

// ── 📈 자산 곡선
test('📈 자산 곡선: 저장 전 거래 점은 지금 누적에서 거꾸로 · 저장 순간은 실현+평가 · AI 비용은 날마다 쌓아 뺌', () => {
  const trades = [
    { at: iso('2026-12-18', 10), mode: 'live', pnl: 1000, pct: 1 },
    { at: iso('2026-12-19', 11), mode: 'live', pnl: -400, pct: -0.4 },
    { at: iso('2026-12-19', 12), mode: 'dry', pnl: 99999 }, // 다른 모드는 안 셈
    { at: iso('2026-12-20', 9), mode: 'live', pnl: 300, pct: 0.3 }, // 저장이 시작된 뒤 → 저장 순간이 잡음 (점 안 찍음)
  ];
  const now = T('2026-12-20', 15);
  const snaps = [{ t: T('2026-12-20', 8), m: 'live', c: 5600, o: 40, a: 50 }, { t: T('2026-12-20', 9, 1), m: 'live', c: 5900, o: 250, a: 120 }, { t: T('2026-12-20', 12), m: 'dry', c: 1, o: 1, a: 1 }];
  const aicost = { '2026-12-18': { ACE: 100, NOVA: 50 }, '2026-12-19': { ACE: 200 } };
  const pts = D.equitySeries({ trades, snaps, mode: 'live', cNow: 5900, oNow: -100, aicost, now, base: 1_000_000 });
  // 누적 5900 = 앞 기록 5000 + 1000 − 400 + 300
  assert.deepEqual(pts.map(p => p.k), ['start', 'trade', 'trade', 'snap', 'snap', 'now']);
  assert.equal(pts[0].pnl, 5000); assert.equal(pts[1].pnl, 6000); assert.equal(pts[2].pnl, 5600);
  assert.equal(pts[3].pnl, 5640); assert.equal(pts[4].pnl, 6150); // 저장 순간: 실현 + 평가
  assert.equal(pts.at(-1).pnl, 5800); assert.equal(pts.at(-1).eq, 1_005_800);
  // AI: 18일 150 → 19일 200 → 20일은 그날 본 값까지
  assert.equal(pts[1].ai, 0); assert.equal(pts[2].ai, 150); assert.equal(pts[3].ai, 350 + 50); assert.equal(pts[4].ai, 350 + 120); assert.equal(pts.at(-1).ai, 470);
  assert.equal(pts.at(-1).net, 1_005_800 - 470);
  // 저장이 없으면 일지만으로 (전부 거래 점)
  assert.deepEqual(D.equitySeries({ trades, mode: 'live', cNow: 5900, now }).map(p => p.k), ['start', 'trade', 'trade', 'trade', 'now']);
  for (const p of pts) assert.ok(!bad.test(JSON.stringify(p)));
});
test('📈 최대 낙폭 · 범위 (1일·7일·30일·전체) · 기간 요약', () => {
  const p = (t, eq, ai = 0, k = 'snap') => ({ t, eq, pnl: eq - 100, ai, net: eq - ai, k });
  const pts = [p(1, 100), p(2, 120), p(3, 90), p(4, 110), p(5, 80), p(6, 130)];
  const dd = D.maxDrawdown(pts);
  assert.equal(dd.krw, 40); assert.equal(dd.pct, 33.33); assert.equal(dd.from, 2); assert.equal(dd.at, 5);
  assert.deepEqual(D.maxDrawdown([p(1, 100), p(2, 110)]), { krw: 0, pct: 0, from: null, at: null });
  const now = 10 * 86400e3, day = 86400e3;
  const xs = [p(now - 20 * day, 100), p(now - 5 * day, 120, 10, 'trade'), p(now - 0.5 * day, 125, 30), p(now, 118, 40, 'now')];
  const w = D.sliceRange(xs, '7d', now);
  assert.equal(w[0].t, now - 7 * day); assert.equal(w[0].eq, 100); // 7일 전 값을 첫 점으로 이어 붙임
  assert.equal(D.sliceRange(xs, '1d', now).length, 3);
  assert.equal(D.sliceRange(xs, 'all', now).length, 4);
  const s = D.rangeSummary(w);
  assert.equal(s.pnl, 18); assert.equal(s.ai, 40); assert.equal(s.net, -22); assert.equal(s.pct, 18); assert.equal(s.dd.krw, 7);
});
test('💾 자산 기록: 15분마다 · 실현이 바뀌면 바로 · 그대로면 6시간마다 · 촘촘함(15분→1시간→하루) · 1500개 · 바닥 400 · 백업에 들어감', () => {
  const now = T('2026-12-20', 12);
  const a = D.addSnap([], { m: 'live', c: 0, o: 0, a: 0 }, now);
  assert.equal(a.length, 1);
  assert.equal(D.addSnap(a, { m: 'live', c: 0, o: 10, a: 0 }, now + 5 * 60e3), null); // 15분 안 · 실현 그대로
  assert.equal(D.addSnap(a, { m: 'live', c: 500, o: 0, a: 0 }, now + 60e3).length, 2); // 거래로 실현이 바뀜 → 바로 (2시간 안은 다 남김)
  assert.equal(D.addSnap(a, { m: 'live', c: 0, o: 0, a: 0 }, now + 60 * 60e3), null); // 값 그대로 · 6시간 안
  assert.equal(D.addSnap(a, { m: 'live', c: 0, o: 0, a: 0 }, now + 6 * 3600e3).length, 2);
  assert.equal(D.addSnap(a, { m: 'dry', c: 0, o: 0, a: 0 }, now + 60e3).length, 2); // 모드마다 따로
  // 60일 동안 5분마다 → 압축
  const list = []; for (let t = now - 60 * 86400e3; t <= now; t += 5 * 60e3) list.push({ t, m: 'live', c: 0, o: 0, a: 0 });
  const c = D.compactSnaps(list, now);
  const fine = c.filter(x => now - x.t <= 48 * 3600e3).length, hour = c.filter(x => now - x.t > 48 * 3600e3 && now - x.t <= 35 * 86400e3).length, daily = c.filter(x => now - x.t > 35 * 86400e3).length;
  assert.ok(fine >= 205 && fine <= 212, String(fine)); assert.ok(hour >= 790 && hour <= 795, String(hour)); assert.ok(daily >= 24 && daily <= 27, String(daily));
  assert.ok(c.length <= D.EQ.max);
  assert.equal(S.SHRINK_FLOOR.eqsnap, 400);
  // 백업: 자산 기록은 들어가고 키·🔮 가격 흔적·화면 탭 기억은 안 들어감
  mem.clear();
  S.save('settings', { ...S.DEFAULT_SETTINGS, bithumbKey: 'KEY1', claudeKey: 'sk-ant-SECRET' });
  S.save('eqsnap', c.slice(-3)); S.save('iftrail', { 'KRW-BTC': [[now, 1]] }); S.save('dashUi', { range: '1d' });
  const bk = JSON.stringify(makeBackup());
  assert.match(bk, /eqsnap/); assert.doesNotMatch(bk, /iftrail|dashUi|KEY1|SECRET/);
});

// ── 📅 손익 달력
test('📅 손익 달력: 일요일 시작 칸 · 날마다 손익·거래 수·이긴 수 · 진하기 1~4 · AI 비용 · 그날 목록 · 달 넘기기', () => {
  const trades = [
    { at: iso('2026-12-01', 10), mode: 'live', market: 'KRW-BTC', name: '비트코인', pnl: 2000, pct: 1.2, why: 'target', via: 'meet', holdMin: 18 },
    { at: iso('2026-12-01', 23, 30), mode: 'live', market: 'KRW-XRP', name: '엑스알피', pnl: -500, pct: -0.5, why: 'stop', holdMin: 5 },
    { at: iso('2026-12-02', 0, 10), mode: 'live', market: 'KRW-ETH', pnl: -4000, pct: -1, why: 'scalptime' }, // 한국 날짜로 2일
    { at: iso('2026-11-30', 12), mode: 'live', pnl: 777 },
    { at: iso('2026-12-03', 12), mode: 'dry', pnl: 777 },
  ];
  const c = D.monthCells(trades, 'live', '2026-12', { '2026-12-01': { ACE: 120.4 } });
  assert.equal(c.lead, 2); // 2026-12-01 은 화요일
  assert.equal(c.days.length, 31);
  const d1 = c.days[0], d2 = c.days[1];
  assert.deepEqual([d1.pnl, d1.n, d1.win, d1.ai], [1500, 2, 1, 120]); assert.deepEqual([d2.pnl, d2.n, d2.win], [-4000, 1, 0]);
  assert.equal(d2.lv, 4); assert.equal(d1.lv, 2); assert.equal(c.days[2].lv, 0);
  assert.equal(c.total, -2500); assert.equal(c.n, 3); assert.equal(c.up, 1); assert.equal(c.dn, 1);
  assert.equal(d1.wr, 50); assert.equal(d2.wr, 0); assert.equal(c.days[2].wr, undefined); assert.equal(c.win, 1); assert.equal(c.wr, 33); // 📅 v228.18 그날·이달 승률
  const list = D.dayTrades(trades, 'live', '2026-12-01');
  assert.deepEqual(list.map(x => [x.hm, x.name, x.pct, x.why]), [['10:00', '비트코인', 1.2, '익절'], ['23:30', '엑스알피', -0.5, '손절']]);
  assert.equal(list[0].via, '정기 회의');
  assert.equal(D.dayTrades(trades, 'live', '2026-12-02')[0].name, 'ETH');
  assert.equal(D.shiftMonth('2026-12', 1), '2027-01'); assert.equal(D.shiftMonth('2026-01', -1), '2025-12');
  assert.equal(D.monthCells([], 'dry', '2027-02').days.length, 28);
  assert.equal(D.monthCells([{ at: 'x', mode: 'live', pnl: 1 }], 'live', '2026-12').n, 0); // 깨진 시각은 건너뜀
  assert.equal(D.dayTrades([{ at: null, mode: 'live' }], 'live', '2026-12-01').length, 0);
});

// ── 🔮 이때 샀다면
test('🔮 이때 샀다면: 같은 코인 60분 안은 한 번 · 산 것/안 산 것 · 지금(비용 뺌) · 규칙대로(xr) · 채점 중 · 미니 선', () => {
  const now = T('2026-12-20', 15);
  const P = (h, m, market, price, o = {}) => ({ at: iso('2026-12-20', h, m), src: 'TEAM', market, name: market.slice(4), price, total: 2, need: 1.5, verdict: 'BUY', sp: 0.7, tp: 1.4, rt: 0.2, xr: null, ...o });
  const preds = [
    P(10, 0, 'KRW-BTC', 100, { xr: 0.8 }), P(10, 30, 'KRW-BTC', 101, { xr: -0.3 }), // 같은 묶음 (첫 줄 기준)
    P(12, 0, 'KRW-BTC', 105, { xr: 1.1 }), // 새 묶음
    P(14, 40, 'KRW-XRP', 50), // 65분 안 → 채점 중
    P(11, 0, 'KRW-ETH', 200, { verdict: 'HOLD', total: 1 }),
    { ...P(11, 0, 'KRW-SOL', 10), src: 'ZEN' }, // 점수판 줄만
    P(9, 0, 'KRW-DOGE', 1, { at: iso('2026-12-18', 9) }), // 24시간 넘음
  ];
  const trades = [{ market: 'KRW-ETH', opened: iso('2026-12-20', 11, 20), at: iso('2026-12-20', 11, 45), pct: 0.9, holdMin: 25 }];
  const positions = [{ market: 'KRW-BTC', openedAt: T('2026-12-20', 12, 3), entry: 106, qty: 1, cost: 106, stop: 100 }];
  const px = { 'KRW-BTC': 110, 'KRW-XRP': 49, 'KRW-ETH': 198 };
  const trail = { 'KRW-BTC': [[T('2026-12-20', 9, 55), 99], [T('2026-12-20', 10, 15), 102], [T('2026-12-20', 13), 108]] };
  const rows = D.ifBoughtRows({ preds, trades, positions, priceOf: m => px[m] || 0, trail, now, cfgRt: 0.3 });
  assert.deepEqual(rows.map(r => r.market + '@' + D.kstHM(r.at)), ['KRW-XRP@14:40', 'KRW-BTC@12:00', 'KRW-ETH@11:00', 'KRW-BTC@10:00']);
  const [xrp, btc2, eth, btc1] = rows;
  assert.equal(btc1.n, 2); assert.equal(btc1.rule, 0.8); assert.equal(btc1.nowPct, 9.8); // 110/100 −1 = 10% − 0.2
  assert.equal(btc1.bought, false); // 12:03 매수는 바로 앞 12:00 묶음 것 (앞 묶음이 가져가지 않음)
  assert.equal(btc2.bought, true); assert.equal(btc2.held, true); assert.equal(btc2.real, D.holdView(positions[0], 110, {}, now).net); // 💼 보유 카드와 같은 값 (실제 수수료만)
  assert.equal(btc2.real, +((110 * (1 - 0.0004) - 106) / 106 * 100).toFixed(2));
  assert.equal(eth.bought, true); assert.equal(eth.real, 0.9); assert.equal(eth.held, false);
  assert.equal(xrp.rule, null); assert.equal(xrp.ruleWait, true); assert.equal(xrp.nowPct, -2.2);
  // 미니 선: 회의 0% → 회의 뒤 흔적 → 지금
  assert.deepEqual(btc1.spark.map(p => +p[1].toFixed(2)), [0, 2, 8, 10]);
  const s = D.ifSummary(rows.filter(r => !r.bought));
  assert.equal(s.n, 2); assert.equal(s.nRule, 1);
  // 가격 없는 코인: 지금 —
  const r2 = D.ifBoughtRows({ preds, trades: [], positions: [], priceOf: () => 0, now });
  assert.equal(r2[0].nowPct, null); assert.ok(r2.every(r => r.spark.length === 0)); // 회의 뒤 시세가 없으면 선 안 그림
  for (const r of rows) assert.ok(!bad.test(JSON.stringify(r)), JSON.stringify(r));
});
test('🔮 가격 흔적: 5분마다 · 12시간 · 40코인 · 가격 없는 코인은 안 넣음', () => {
  const now = 10 * 86400e3;
  let tr = D.trailAdd({}, ['KRW-A', 'KRW-B'], m => (m === 'KRW-A' ? 10 : 0), now);
  assert.deepEqual(Object.keys(tr), ['KRW-A']);
  tr = D.trailAdd(tr, ['KRW-A'], () => 11, now + 60e3); assert.equal(tr['KRW-A'].length, 1); // 5분 안
  tr = D.trailAdd(tr, ['KRW-A'], () => 12, now + 5 * 60e3); assert.equal(tr['KRW-A'].length, 2);
  tr = D.trailAdd(tr, [], () => 0, now + 13 * 3600e3); assert.equal(tr['KRW-A'], undefined); // 12시간 지남
  const many = Array.from({ length: 50 }, (_, i) => 'KRW-' + i);
  assert.equal(Object.keys(D.trailAdd({}, many, () => 1, now)).length, D.IFB.trailMk);
  const svg = D.sparkSvg([[0, 0], [1, 1.5], [2, -0.5]]);
  assert.match(svg, /<path d="M/); assert.match(svg, /class="d"/); assert.ok(!bad.test(svg));
  assert.match(D.sparkSvg([[0, 0]]), /<line/);
});

// ── 📍 차트 매매 표시
test('📍 차트 표시: 회의 ●(60분 안 한 번 · 도현·승우 판정) · 매수 ▲가격 · 매도 ▼수익률 · 보유 중 · 봉 범위 · 누르면 ±1봉 이유', () => {
  const unit = 5, bar = ms => { const s = Math.floor((ms + 9 * 3600e3) / 1000); return s - s % (unit * 60); };
  const t = (h, m) => T('2026-12-20', h, m);
  const preds = [
    { src: 'TEAM', market: 'KRW-BTC', at: iso('2026-12-20', 10, 0), total: 2.1, need: 1.5, verdict: 'BUY', xr: 0.62 },
    { src: 'ZEN', market: 'KRW-BTC', at: iso('2026-12-20', 10, 0), verdict: 'BUY', conf: 72 },
    { src: 'ACE', market: 'KRW-BTC', at: iso('2026-12-20', 10, 0), verdict: 'BUY', conf: 74 },
    { src: 'TEAM', market: 'KRW-BTC', at: iso('2026-12-20', 10, 20), total: 2.4, need: 1.5, verdict: 'BUY' }, // 60분 안 → 같은 ●
    { src: 'TEAM', market: 'KRW-BTC', at: iso('2026-12-20', 11, 30), total: 0.4, need: 1.5, verdict: 'HOLD' },
    { src: 'TEAM', market: 'KRW-ETH', at: iso('2026-12-20', 10, 0), total: 3, need: 1.5, verdict: 'BUY' },
  ];
  const trades = [{ market: 'KRW-BTC', opened: iso('2026-12-20', 10, 2), at: iso('2026-12-20', 10, 24), entry: 140_000_000, exit: 141_000_000, pct: 0.52, pnl: 520, why: 'target', via: 'meet', holdMin: 22, thesis: '추세 위 · 수급 같은 방향' }];
  const held = [{ market: 'KRW-BTC', openedAt: t(12, 1), entry: 139_500_000, via: 'breakout' }];
  const evs = D.chartEvents({ trades, preds, held, market: 'KRW-BTC', unit, from: bar(t(9, 0)), to: bar(t(13, 0)) });
  assert.deepEqual(evs.map(e => e.kind), ['meet', 'buy', 'sell', 'meet', 'buy']);
  const times = evs.map(e => e.m.time); assert.deepEqual(times, [...times].sort((a, b) => a - b));
  const [m1, b1, s1, m2, b2] = evs;
  assert.equal(m1.m.shape, 'circle'); assert.match(m1.why, /10:00 회의 · 점수 \+2\.1 \(기준 1\.5\) → 매수 · 다인 매수 72 · 승우 매수 · 매수 확신 74% · 규칙대로 팔았다면 \+0\.62%/);
  assert.notEqual(m1.m.color, m2.m.color); assert.match(m2.why, /관망/);
  assert.equal(b1.m.shape, 'arrowUp'); assert.equal(b1.m.text, '140,000,000'); assert.match(b1.why, /매수 140,000,000원 · 정기 회의 · 추세 위/);
  assert.equal(s1.m.shape, 'arrowDown'); assert.equal(s1.m.text, '+0.52%'); assert.match(s1.why, /익절 \+0\.52% \(\+520원 · 비용 뺌\) · 141,000,000원 · 22분 보유/);
  assert.match(b2.why, /\(보유 중\) · 박스 돌파 회의/);
  // 범위 밖은 안 그림
  assert.equal(D.chartEvents({ trades, preds, held, market: 'KRW-BTC', unit, from: bar(t(12, 30)), to: bar(t(13, 0)) }).length, 0);
  // 누르기: 정확히 그 봉 · 없으면 ±1봉 · 멀면 없음
  assert.deepEqual(D.eventsAt(evs, b1.m.time, unit).map(e => e.kind), ['meet', 'buy']); // 10:00 회의 · 10:02 매수 = 같은 5분봉
  assert.deepEqual(D.eventsAt(evs, s1.m.time, unit).map(e => e.kind), ['sell']);
  assert.deepEqual(D.eventsAt(evs, m2.m.time + 300, unit).map(e => e.kind), ['meet']);
  assert.equal(D.eventsAt(evs, m2.m.time + 1200, unit).length, 0);
  assert.equal(D.eventsAt(evs, undefined, unit).length, 0);
  for (const e of evs) assert.ok(!bad.test(e.why + JSON.stringify(e.m)), e.why);
});

// ── 💼 보유 코인 카드
test('💼 보유 코인 카드: 수수료 뺀 수익률 · 손절~목표 막대 위치 · 시간/한도 · 지금 걸린 규칙 · 위치 값을 안 바꿈', () => {
  const cfg = { feePct: 0.04, slippagePct: 0.05 };
  const now = 1e12;
  const p = { market: 'KRW-BTC', name: '비트코인', scalp: true, entry: 100, initStop: 99, stop: 99, target: 102, qty: 10, cost: 1000.4, openedAt: now - 8 * 60e3 };
  const snap = JSON.stringify(p);
  const v = D.holdView(p, 101, cfg, now);
  assert.equal(JSON.stringify(p), snap); // 표시만: 위치를 바꾸지 않음
  assert.equal(v.pct, 1); assert.equal(v.net, +(((10 * 101 * 0.9996) - 1000.4) / 1000.4 * 100).toFixed(2));
  assert.equal(v.at, 2 / 3); assert.equal(v.entryAt, 1 / 3); assert.equal(v.stopAt, 0); assert.equal(v.targetAt, 1);
  assert.equal(v.heldMin, 8); assert.equal(v.limit, 60); assert.match(v.rule, /12분 뒤 20분 점검/);
  assert.equal(D.holdView({ ...p, checked: true, trailPct: 0.4 }, 101, cfg, now).rule, '📈 점검 통과 · 최고가 −0.4% 추적');
  assert.match(D.holdView({ ...p, ran: true }, 103, cfg, now).rule, /더 들고 감/);
  assert.equal(D.holdView({ ...p, maxMin: 90 }, 101, cfg, now).limit, 90);
  const v2 = D.holdView(p, 98.5, cfg, now); assert.equal(v2.at, 0); assert.ok(v2.net < 0); // 손절 아래: 막대 왼쪽 끝
  const sw = D.holdView({ ...p, scalp: false }, 100.2, { ...cfg, timeStopMin: 120 }, now);
  assert.equal(sw.limit, 120); assert.match(sw.rule, /120분 넘어 0\.5R\(100\.50원\) 못 가면 시간 손절/);
  assert.match(D.holdView({ ...p, sellAsk: { why: 'stop' } }, 99, cfg, now).rule, /🚨 지금 팔기 \(손절\)/);
  assert.match(D.holdView(p, 101, cfg, now, 15).rule, /반납까지 15분/);
  for (const x of [v, v2, sw]) assert.ok(!bad.test(JSON.stringify(x)));
});
test('📈 자산 그림 · 화면 붙이기 (index.html 안 건드림) · 매매 코드에 안 들어감', () => {
  const svg = D.equitySvg([{ t: 0, eq: 100, net: 100, pnl: 0, ai: 0 }, { t: 3600e3, eq: 120, net: 115, pnl: 20, ai: 5 }, { t: 7200e3, eq: 90, net: 80, pnl: -10, ai: 10 }]);
  assert.match(svg, /class="eq d"/); assert.match(svg, /class="net"/); assert.match(svg, /class="ddz"/); assert.ok(!bad.test(svg));
  assert.match(D.equitySvg([]), /아직 점이 모자라요/);
  const main = read('js/main.js');
  assert.match(main, /setupDash\(\{ engine \}\)/); assert.match(main, /dash\?\.tick\(\)/); assert.match(main, /preds: J\.preds\(\)\.filter/);
  const chart = read('js/chart.js'); assert.match(chart, /chartEvents/); assert.match(chart, /subscribeClick/);
  // 매매 쪽 코드는 dash.js 를 안 씀 (보여 주기만)
  for (const f of ['engine.js', 'engine-rules.js', 'engine-sell.js', 'engine-watch.js', 'engine-fast.js', 'risk.js', 'broker.js', 'agents.js']) assert.doesNotMatch(read('js/' + f), /dash\.js/, f);
  // 새 외부 주소 없음
  assert.doesNotMatch(read('js/dash.js'), /https?:\/\//);
});
test('📦 서비스 워커 pt-v198 · dash.js 포함 · README', () => {
  const sw = read('sw.js');
  assert.match(sw, /^const V = 'pt-v228.154';$/m); assert.match(sw, /'js\/dash\.js'/);
  const md = read('README.md');
  assert.match(md, /## 📱 화면 업그레이드 \(v174\)/); for (const w of ['이때 샀다면', '자산 곡선', '손익 달력', '보유 코인 카드', '차트']) assert.ok(md.includes(w), w);
});

test('🐞 v228.18 서버 모드 폰: 메뉴 칩 AI 비용·날짜·매수 수는 서버의 오늘 장부 (폰에 남은 예전 값 아님)', async () => {
  const fs = await import('node:fs');
  const v = fs.readFileSync(new URL('../../app/js/viewer.js', import.meta.url), 'utf8');
  assert.match(v, /date: M\.day\.d/); assert.match(v, /trades: \+\(M\.day\?\.t \?\? M\.day\?\.n\) \|\| 0/); assert.match(v, /aiKRW: \+M\.day\.ai/);
});
