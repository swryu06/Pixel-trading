// 🧾 업비트 체결 쏠림: 체결 읽기(BID/ASK · 3분 창 · 속도) · 코인마다 30초 캐시 · 1분 3번 · 폰에서 바로만(전달 서버 없음) · 못 받으면 10분 쉼 '못 받음'
//  · 🚧 문턱 기록에 ub (문턱 판단은 그대로) · 늦게 오면 채움 · 회의 후보 ubt (기다리지 않음) · 숫자표 ubBuy·ubPace (rk ubb·ubp) · 그림자 U · 카드
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] };
const S = await import('../../app/js/store.js');
const U = await import('../../app/js/upticks.js');
const { upGet, upDownUntil, _resetUpbit, SRC, UPBIT } = await import('../../app/js/upbit.js');
const { upGateLog } = await import('../../app/js/upgate.js');
const { CAT, CATALOG, numTable, numRk, rowNums } = await import('../../app/js/numbers.js');
const { INSPECTORS, tCrit } = await import('../../app/js/inspect.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const { UBT, ubOf } = U;
const TICKS_URL = m => `https://api.upbit.com/v1/trades/ticks?market=${m}&count=200`;
const reset = () => { U._resetUbt(); _resetUpbit(); for (const k of ['upGate', 'ubArm', 'ubLog']) mem.delete('pt.' + k); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// 업비트 /v1/trades/ticks 실제 모양 (새 것부터 · 필드 그대로)
let seq = 0;
const tick = (m, ms, px, vol, side) => {
  const d = new Date(ms).toISOString();
  return { market: m, trade_date_utc: d.slice(0, 10), trade_time_utc: d.slice(11, 19), timestamp: ms, trade_price: px, trade_volume: vol, prev_closing_price: 980, change_price: px - 980, ask_bid: side, sequential_id: ms * 1000 + (seq++ % 1000) };
};
// 최근 3분: 사는 체결 6건 · 파는 체결 4건 (건마다 10만 원) → 60% · 그 전(4~8.5분 전): 파는 체결 10건 (큰 금액 · 3분 창 밖)
const ticksAt = (now, m = 'KRW-XRP', recent = ['BID', 'BID', 'ASK', 'BID', 'ASK', 'BID', 'BID', 'ASK', 'BID', 'ASK']) => [
  ...recent.map((s, i) => tick(m, now - 10e3 * (i + 1), 1000, 100, s)),
  ...Array.from({ length: 10 }, (_, k) => tick(m, now - (240 + 30 * k) * 1e3, 1000, 5000, 'ASK')),
];
const NOW = Date.parse('2026-12-20T03:30:00Z');

test('🧾 체결 읽기: 최근 3분 사는 체결 금액 % (BID = 사는 사람이 시장가) · 3분 밖은 안 셈 · 속도 = 최근 ÷ 200건 평균 · 순서 무관', () => {
  const j = ticksAt(NOW);
  const v = ubOf(j, NOW);
  assert.deepEqual(v, { buy: 60, pace: 1.5, n: 10, N: 20, at: NOW });
  assert.deepEqual(ubOf([...j].reverse(), NOW), v, '오래된 것부터 와도 같음');
  // 모두 파는 체결 → 0 · 모두 사는 체결 → 100
  assert.equal(ubOf(ticksAt(NOW, 'KRW-XRP', Array(10).fill('ASK')), NOW).buy, 0);
  assert.equal(ubOf(ticksAt(NOW, 'KRW-XRP', Array(10).fill('BID')), NOW).buy, 100);
  // 금액으로 셈 (건수 아님): 사는 1건 90만 · 파는 9건 10만 → 50%
  const w = [tick('KRW-XRP', NOW - 5e3, 1000, 900, 'BID'), ...Array.from({ length: 9 }, (_, i) => tick('KRW-XRP', NOW - 10e3 * (i + 1), 1000, 100, 'ASK'))];
  assert.equal(ubOf(w, NOW).buy, 50);
  // 폰 시계가 늦어도(가장 새 체결이 지금보다 뒤) 그 체결 기준으로 3분
  assert.equal(ubOf(j, NOW - 60e3).buy, 60);
  assert.equal(ubOf(j, NOW - 60e3).at, NOW - 60e3);
});

test('🧾 체결 읽기: 3분 안 5건 미만이면 ubBuy 없음 · 10건 미만이면 속도 없음 · 이상한 줄 뺌 · 배열 아니면 null', () => {
  const few = ticksAt(NOW, 'KRW-XRP', ['BID', 'BID', 'ASK', 'BID']);
  const v = ubOf(few, NOW);
  assert.equal(v.buy, null); assert.equal(v.n, 4); assert.ok(v.pace > 0);
  const tiny = ticksAt(NOW).slice(0, 9);
  assert.equal(ubOf(tiny, NOW).pace, null); assert.equal(ubOf(tiny, NOW).buy, 67, '6/9 사는 체결');
  const junk = [...ticksAt(NOW), { ...tick('KRW-XRP', NOW - 1e3, 1000, 1e6, 'X') }, { ...tick('KRW-XRP', NOW - 1e3, 0, 1e6, 'BID') }, { ...tick('KRW-XRP', NOW - 1e3, 1000, 'abc', 'BID') }, { ...tick('KRW-XRP', NOW - 1e3, 1000, 1e6, 'BID'), timestamp: null }, null, 7];
  assert.deepEqual(ubOf(junk, NOW), ubOf(ticksAt(NOW), NOW), '이상한 줄은 없는 것처럼');
  for (const bad of [null, undefined, {}, { error: { name: 'too_many_requests', message: 'Too many API requests.' } }, 'x', []]) assert.equal(ubOf(bad, NOW), null, JSON.stringify(bad));
  assert.equal(U.ubRow(null), null); assert.equal(U.ubRow({ buy: null, pace: null }), null);
  assert.deepEqual(U.ubRow({ buy: 60, pace: 1.5 }), { b: 60, p: 1.5 }); assert.deepEqual(U.ubRow({ buy: null, pace: 2 }), { p: 2 });
});

test('🧾 받기: 업비트 주소 그대로 · 코인마다 30초 캐시 · 받는 중이면 같은 약속 · 1분에 3번까지 · 이상한 마켓은 안 부름', async () => {
  reset();
  const urls = [];
  const fetchImpl = async u => { urls.push(u); return { ok: true, json: async () => ticksAt(NOW, new URL(u).searchParams.get('market')) }; };
  const p1 = U.ubtFetch('KRW-XRP', {}, { fetchImpl, now: NOW }), p2 = U.ubtFetch('KRW-XRP', {}, { fetchImpl, now: NOW + 1e3 });
  assert.equal(p1, p2, '받는 중이면 같은 약속');
  assert.equal(U.ubtBusy('KRW-XRP'), true);
  assert.equal((await p1).buy, 60);
  assert.equal(U.ubtBusy('KRW-XRP'), false);
  assert.deepEqual(urls, [TICKS_URL('KRW-XRP')]);
  assert.equal((await U.ubtFetch('KRW-XRP', {}, { fetchImpl, now: NOW + 20e3 })).buy, 60, '30초 안: 캐시');
  assert.equal(urls.length, 1);
  assert.equal(U.ubtNow('KRW-XRP', NOW + 30e3).buy, 60);
  assert.equal(U.ubtNow('KRW-XRP', NOW + 31e3), null, '30초 지나면 없음');
  assert.equal(U.ubtNow('KRW-XRP', NOW + 80e3, UBT.meetMaxAgeSec).buy, 60, '회의 후보는 90초까지');
  await U.ubtFetch('KRW-XRP', {}, { fetchImpl, now: NOW + 31e3 });
  assert.equal(urls.length, 2, '30초 지나면 다시');
  await U.ubtFetch('KRW-SOL', {}, { fetchImpl, now: NOW + 32e3 });
  assert.equal(U.ubtBudget(NOW + 33e3), false);
  assert.equal(await U.ubtFetch('KRW-ADA', {}, { fetchImpl, now: NOW + 33e3 }), null, '1분 3번 넘음');
  assert.equal(urls.length, 3);
  assert.equal(U.ubtBudget(NOW + 61e3), true, '가장 오래된 1번이 1분 지남');
  for (const bad of ['XRP', 'KRW-xrp', 'KRW-XRP&count=1', '', null]) assert.equal(await U.ubtFetch(bad, {}, { fetchImpl, now: NOW + 70e3 }), null);
  assert.equal(urls.length, 3);
  // 받을 코인 순서: 선행 → 회의 후보 · 업비트에 있는 것 · BTC 뺌 · 30초 안에 받은 것 뺌
  assert.deepEqual(U.ubtTargets(['KRW-A', 'KRW-BTC', 'KRW-B'], ['KRW-B', 'KRW-C', 'KRW-D'], m => m !== 'KRW-D', NOW + 40e3), ['KRW-A', 'KRW-B', 'KRW-C']);
  assert.deepEqual(U.ubtTargets(['KRW-SOL', 'KRW-A'], [], () => true, NOW + 40e3), ['KRW-A'], 'SOL 은 방금 받음');
  assert.equal(U.ubtStatus(NOW + 40e3).s, 'ok');
});

test('🧾 폰에서 바로만: 실패하면 전달 서버로 안 가고 업비트 체결만 쉼 (v170: 30초부터 두 배) · 카드 "못 받음" · 다른 업비트 자료는 그대로', async () => {
  reset();
  assert.equal(SRC.ticks.relay, null);
  const cfg = { relayIP: '1.2.3.4', relayKey: 'k' }, urls = [];
  let fail = true;
  const fetchImpl = async u => { urls.push(u); if (fail) throw new TypeError('Failed to fetch'); return { ok: true, json: async () => ticksAt(NOW + 11 * 60e3) }; };
  assert.equal(await U.ubtFetch('KRW-XRP', cfg, { fetchImpl, now: NOW }), null);
  assert.deepEqual(urls, [TICKS_URL('KRW-XRP')], '전달 서버(sslip.io) 안 부름');
  assert.equal(upDownUntil('ticks'), NOW + 30e3, '🔌 v170: 첫 실패는 30초만 쉼 (예전 10분)');
  const s = U.ubtStatus(NOW + 1e3);
  assert.equal(s.s, 'down'); assert.match(s.err, /연결 막힘/);
  assert.equal(U.ubKit({}, NOW + 1e3, [])[0], '못 받음');
  assert.match(U.ubCard([], 0.2, {}, NOW + 1e3), /못 받음/);
  assert.equal(U.ubtNow('KRW-XRP', NOW + 1e3), null);
  assert.equal(await U.ubtFetch('KRW-SOL', cfg, { fetchImpl, now: NOW + 20e3 }), null, '쉬는 중');
  assert.equal(urls.length, 1);
  // HTTP 오류(무료 한도)도 같음 · 다른 자료(시세)는 원래대로 전달 서버도 씀
  await assert.rejects(upGet('ticker', ['KRW-XRP'], cfg, { fetchImpl, now: NOW }));
  assert.ok(urls.some(u => /sslip\.io\/upbit\/ticker\/KRW-XRP$/.test(u)), '시세는 전달 서버 길 그대로');
  urls.length = 0; fail = false;
  const v = await U.ubtFetch('KRW-XRP', cfg, { fetchImpl, now: NOW + 11 * 60e3 });
  assert.equal(v.buy, 60); assert.deepEqual(urls, [TICKS_URL('KRW-XRP')]);
  assert.equal(U.ubtStatus(NOW + 11 * 60e3).s, 'ok');
  // 429 → 쉼
  reset(); urls.length = 0;
  const r429 = async u => { urls.push(u); return { ok: false, status: 429, json: async () => ({}) }; };
  assert.equal(await U.ubtFetch('KRW-XRP', cfg, { fetchImpl: r429, now: NOW }), null);
  assert.match(U.ubtStatus(NOW).err, /HTTP 429/); assert.equal(upDownUntil('ticks'), NOW + UPBIT.failMin * 60e3, '429 는 10분 그대로'); assert.equal(urls.length, 1);
  // 전달 서버 설정에도 체결 경로 없음 · 새 코드에 전달 서버 이야기 없음
  const caddy = read('relay/Caddyfile');
  assert.doesNotMatch(caddy, /trades\/ticks|\/upbit\/ticks/);
  assert.doesNotMatch(read('app/js/upticks.js'), /relay|sslip/);
});

// 진짜 엔진 · 🚧 문턱 (가짜 빗썸 API · 가짜 업비트 체결)
async function gateEngine(ticks = now => ticksAt(now, 'KRW-A'), delay = 0) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [], urls = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push([a, t]) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', relayIP: '' });
  const bar = px => ({ candle_date_time_kst: '', opening_price: px, high_price: px, low_price: px, trade_price: px, candle_acc_trade_volume: 1, candle_acc_trade_price: px });
  e.api = { candles: async (m, unit, n) => Array.from({ length: n }, () => bar(1000)), orderbook: async () => [{ orderbook_units: [{ ask_price: 1001, bid_price: 1000, ask_size: 1, bid_size: 1 }] }], ticks: async () => [] };
  e.up = { markets: new Set(['KRW-A', 'KRW-B']), leads: () => [], fade: () => 0 };
  let at = 0;
  e.ubFetch = async u => { urls.push(u); if (delay) await sleep(delay); return { ok: true, json: async () => ticks(at) }; };
  return { e, said, urls, setAt: t => { at = t; } };
}
const evOf = (m = 'KRW-A', gap = -0.7, kind = 'upbit') => ({ kind, focus: [{ market: m, name: m.slice(4), lead: { up1m: 0.8, bt1m: 0, gapPct: gap, usualGapPct: 0 } }] });

test('🧾 🚧 문턱: 업비트 선행이면 체결 받기 시작(기다리지 않음) → 기록에 ub · 늦게 오면 그 줄에 채움 · 문턱 결과는 체결과 상관없음', async () => {
  reset(); S.save('upGate', []);
  let g = await gateEngine();
  let t = Date.now(); g.setAt(t);
  assert.equal(await g.e.upbitGate(evOf(), t), true);
  await sleep(5);
  assert.deepEqual(g.urls, [TICKS_URL('KRW-A')]);
  assert.deepEqual(upGateLog().at(-1).ub, { b: 60, p: 1.5 });
  // 늦게 도착 → 기록 뒤에 채움
  reset(); S.save('upGate', []);
  g = await gateEngine(undefined, 30);
  t = Date.now(); g.setAt(t);
  assert.equal(await g.e.upbitGate(evOf(), t), true);
  assert.equal(upGateLog().at(-1).ub, undefined, '기록할 때는 아직 없음');
  await sleep(80);
  assert.deepEqual(upGateLog().at(-1).ub, { b: 60, p: 1.5 }, '도착하면 채움');
  // 문턱 결과는 체결 쏠림과 무관 (사는 체결 0% · 100% · 못 받음 모두 같음)
  const res = [];
  for (const mk of [now => ticksAt(now, 'KRW-A', Array(10).fill('ASK')), now => ticksAt(now, 'KRW-A', Array(10).fill('BID')), () => { throw new Error('x'); }]) {
    for (const gap of [-0.7, -0.1]) {
      reset(); S.save('upGate', []);
      g = await gateEngine(mk); t = Date.now(); g.setAt(t);
      res.push([gap, await g.e.upbitGate(evOf('KRW-A', gap), t), upGateLog().at(-1).ok]);
    }
  }
  assert.deepEqual(res, Array(3).fill([[-0.7, true, true], [-0.1, false, false]]).flat());
  // 바이낸스 선행 · 업비트에 없는 코인 · ⚙ 업비트 끔 · 문턱 끔 → 안 받음
  reset(); S.save('upGate', []);
  g = await gateEngine(); t = Date.now(); g.setAt(t);
  g.e.bn = { fade: () => 0 };
  await g.e.upbitGate(evOf('KRW-A', -0.7, 'binance'), t);
  await g.e.upbitGate(evOf('KRW-Z'), t);
  g.e.cfg.upbit = false; await g.e.upbitGate(evOf('KRW-B'), t);
  g.e.cfg.upbit = true; g.e.cfg.upGate = false; await g.e.upbitGate(evOf('KRW-B'), t);
  await sleep(5);
  assert.deepEqual(g.urls, []);
  assert.ok(upGateLog().every(e => !e.ub));
});

test('🧾 회의 후보: 90초 안 값은 바로 pick.ubt · 없으면 받기 시작하고 도착하면 붙임 (기다리지 않음) · 업비트에 있는 코인 3개까지 · ubtTick 은 선행 코인 먼저', async () => {
  reset();
  const urls = [];
  const self = { cfg: { style: 'scalp', upbit: true }, up: { markets: new Set(['KRW-A', 'KRW-B', 'KRW-C', 'KRW-D']), leads: () => [{ market: 'KRW-L' }, { market: 'KRW-BTC' }] }, ubFetch: async u => { urls.push(u); await sleep(10); return { ok: true, json: async () => ticksAt(NOW, new URL(u).searchParams.get('market')) }; }, ...U.methods };
  self.up.markets.add('KRW-L');
  await U.ubtFetch('KRW-A', {}, { fetchImpl: self.ubFetch, now: NOW - 50e3 }); // 50초 전: 30초 캐시는 지났지만 회의 후보(90초)엔 씀 · 1분 한도엔 셈
  const picks = [{ market: 'KRW-A' }, { market: 'KRW-B' }, { market: 'KRW-Z' }, { market: 'KRW-C' }, { market: 'KRW-D' }];
  const n = self.ubtPick(picks, NOW);
  assert.equal(n, 1, '바로 붙인 것 (약속 아님)');
  assert.equal(picks[0].ubt.buy, 60); assert.equal(picks[1].ubt, undefined);
  assert.deepEqual(self.ubtWant, ['KRW-A', 'KRW-B', 'KRW-C']);
  await sleep(40);
  assert.equal(picks[1].ubt.buy, 60, '도착하면 붙임'); assert.equal(picks[2].ubt, undefined, '업비트에 없음'); assert.equal(picks[4].ubt, undefined, '3개까지');
  assert.equal(urls.length, 3, 'A(미리) · B · C');
  assert.equal(U.ubtBudget(NOW), false);
  // ubtTick: 선행 코인 먼저 · 1분 한도 · ⚙ 끔 · 스캘핑 아님 · 오류도 안 던짐
  reset(); urls.length = 0;
  self.ubtWant = ['KRW-C', 'KRW-D', 'KRW-A']; self.ubtWantAt = NOW;
  assert.equal(self.ubtTick(NOW), 3);
  await sleep(30);
  assert.deepEqual(urls, [TICKS_URL('KRW-L'), TICKS_URL('KRW-C'), TICKS_URL('KRW-D')]);
  reset(); urls.length = 0;
  self.cfg.upbit = false; assert.equal(self.ubtTick(NOW), 0); assert.equal(self.ubtPick([{ market: 'KRW-A' }], NOW), 0);
  self.cfg.upbit = true; self.cfg.style = 'swing'; assert.equal(self.ubtTick(NOW), 0);
  self.cfg.style = 'scalp'; self.up.leads = () => { throw new Error('x'); }; assert.equal(self.ubtTick(NOW), 0);
  assert.equal(self.ubtPick(null, NOW), 0);
  assert.deepEqual(urls, []);
});

// 🚧 기록 (업비트 선행 · 30분 뒤 채점됨) · 같은 시각 한국 낮 · days 일 × k 줄 (코인 다름)
const DAY0 = Date.parse('2026-12-01T03:00:00Z');
const gateRows = (days, k, f) => {
  const out = [];
  for (let d = 0; d < days; d++) for (let j = 0; j < k; j++) out.push({ at: DAY0 + d * 86400e3 + j * 3600e3, kind: 'upbit', m: `KRW-C${j}`, px: 100, ...f(d, j) });
  return out;
};

test('🧾 그림자 U (실전 문턱 안 바뀜): U 마다 남김·걸렀을 것·풀었을 것 n/평균/승률 · 증명은 p 0.01÷5 · 하루 한 번 2번 연속이면 U 고정', () => {
  reset();
  const rt = 0.2;
  const list = [
    { at: 1, kind: 'upbit', m: 'KRW-A', ok: true, ret: 1, info: { spread: 0.1 }, ub: { b: 72 } },
    { at: 2, kind: 'upbit', m: 'KRW-B', ok: true, ret: -0.5, ub: { b: 40, p: 0.8 } },
    { at: 3, kind: 'upbit', m: 'KRW-C', ok: false, ret: 0.8, tags: ['spread'], ub: { b: 66 } },
    { at: 4, kind: 'upbit', m: 'KRW-D', ok: false, ret: -1, ub: { b: 52 } },
    { at: 5, kind: 'binance', m: 'KRW-E', ok: true, ret: 5, ub: { b: 90 } },
    { at: 6, kind: 'upbit', m: 'KRW-F', ok: true, ret: null, ub: { b: 90 } },
    { at: 7, kind: 'upbit', m: 'KRW-G', ok: true, ret: 2 },
  ];
  const rows = U.ubRows(list, rt);
  assert.deepEqual(rows.map(r => r.m), ['KRW-A', 'KRW-B', 'KRW-C', 'KRW-D'], '업비트 선행 · 채점됨 · ub 있는 것만');
  const a = U.ubArms(list, rt);
  assert.equal(a.n, 4); assert.equal(a.pass.n, 2); assert.equal(a.block.n, 2);
  const u60 = a.arms.find(x => x.u === 60);
  assert.deepEqual([u60.keep.n, u60.cut.n, u60.save.n], [1, 1, 1]);
  assert.equal(u60.cut.mean, +(-0.5 - rt).toFixed(2)); assert.equal(u60.cut.win, 0);
  assert.deepEqual(a.arms.map(x => x.u), [50, 55, 60, 65, 70]);
  assert.deepEqual(a.arms.find(x => x.u === 50).save.n, 2);
  // 증명: 통과했지만 b < U 였던 신호가 꾸준히 손해 (12일 · 하루 2묶음) + 같은 날 남긴 신호(b ≥ U)는 이득 (ubBuy 가 정말 가름)
  const cutR = gateRows(12, 2, (d, j) => ({ ok: true, ret: -0.4 - ((d * 3 + j) % 4) * 0.05, ub: { b: 45 } }));
  const keepR = gateRows(12, 1, (d) => ({ at: DAY0 + d * 86400e3 + 5 * 3600e3, m: 'KRW-K', ok: true, ret: 0.6 + (d % 3) * 0.1, ub: { b: 80 } }));
  const bad = [...cutR, ...keepR];
  const g = U.ubProof(bad, rt, 50);
  assert.equal(g.n, 24); assert.equal(g.B, 12); assert.equal(g.crit, tCrit(0.01 / 5, 11)); assert.equal(g.ok, true, JSON.stringify(g));
  assert.deepEqual([g.vsB, g.vsCrit, g.vsOk], [12, tCrit(0.01 / 5, 11), true]); assert.ok(g.vs > 0 && g.vsT >= g.vsCrit);
  assert.equal(U.ubProof(bad, rt, 45).n, 0, 'b ≥ U 는 걸렀을 것이 아님');
  assert.equal(U.UBT.minDays, 8);
  assert.equal(U.ubProof(gateRows(7, 3, () => ({ ok: true, ret: -0.6, ub: { b: 45 } })), rt, 50).ok, false, '7일');
  // 남긴 신호가 없으면(같은 날 비교 못 함) 안 됨 · 통과 신호 전체가 손해면(남긴 것도 같이 손해) 어느 U 든 안 됨 — ubBuy 가 가르는 게 아님
  const g0 = U.ubProof(cutR, rt, 50);
  assert.ok(g0.t >= g0.crit && g0.h1 > 0 && g0.h2 > 0, JSON.stringify(g0)); assert.equal(g0.vsB, 0); assert.equal(g0.ok, false);
  const allLose = [...cutR, ...gateRows(12, 2, (d, j) => ({ at: DAY0 + d * 86400e3 + (5 + j) * 3600e3, m: `KRW-L${j}`, ok: true, ret: -0.4 - ((d * 5 + j) % 4) * 0.05, ub: { b: 75 } }))];
  for (const u of U.UBT.grid) { const x = U.ubProof(allLose, rt, u); assert.equal(x.ok, false, `U ${u}: ${JSON.stringify(x)}`); }
  assert.ok(U.ubProof(allLose, rt, 50).t >= U.ubProof(allLose, rt, 50).crit, '(예전 기준이면 거른 것 손해만으로 통과)');
  assert.equal(U.ubDaily(allLose, rt, DAY0 + 13 * 86400e3).cand, null, '고를 U 없음');
  reset();
  assert.match(U.ubCard(allLose, rt), /어느 U 로 남겨도 비용 뺀 뒤 손해/);
  assert.doesNotMatch(U.ubCard(bad, rt), /어느 U 로 남겨도/, '남긴 신호는 이득이면 안 띄움');
  // 증명 재료 'ubLog': 🚧 기록(300건)에서 밀려나도 남음 · 업비트 선행 · 통과 · 채점 · 체결 쏠림 있는 것만 · 같은 신호 한 번 · 짧은 줄 · 400건까지
  assert.equal(U.ubFold(bad).length, 36);
  const gl = U.ubProof([], rt, 50, U.UBT, U.ubLog());
  assert.equal(gl.n, g.n); assert.equal(gl.t, g.t); assert.equal(gl.ok, true, '🚧 기록이 비어도 모은 재료로 같은 증명');
  assert.equal(U.ubProof(bad, rt, 50, U.UBT, U.ubLog()).n, g.n, '겹치면 한 번만');
  const folded = U.ubFold([...bad, ...list]);
  assert.equal(folded.length, 36 + 2, '통과한 업비트 선행 (A · B) 더함 · 같은 신호 다시 안 넣음');
  assert.deepEqual(folded.find(r => r[1] === 'KRW-B'), [2, 'KRW-B', 40, -0.5]);
  assert.ok(JSON.stringify(U.ubLog()).length / 38 < 45, '한 줄 45자 안');
  U.ubFold(gateRows(500, 1, () => ({ ok: true, ret: -0.1, ub: { b: 45 } })));
  assert.equal(U.ubLog().length, U.UBT.logKeep); assert.equal(U.UBT.logKeep, 400);
  reset();
  assert.equal(U.ubProof(gateRows(12, 2, (d, j) => ({ ok: true, ret: 0.5 + j * 0.1, ub: { b: 45 } })), rt, 50).ok, false, '걸렀으면 손해였음');
  // 같은 코인 60분 안 = 한 묶음
  const twin = [{ at: 0, kind: 'upbit', m: 'KRW-A', ok: true, ret: -1, ub: { b: 40 } }, { at: 30 * 60e3, kind: 'upbit', m: 'KRW-A', ok: true, ret: -1, ub: { b: 40 } }, { at: 31 * 60e3, kind: 'upbit', m: 'KRW-B', ok: true, ret: -1, ub: { b: 40 } }];
  assert.equal(U.ubProof(twin, rt, 50).n, 2);
  // 하루 한 번 · 2번 연속 같은 U → 고정 (그 뒤로 안 바뀜)
  const D1 = DAY0 + 13 * 86400e3;
  let st = U.ubDaily(bad, rt, D1);
  assert.equal(st.cand, 50); assert.equal(st.looks, 1); assert.equal(st.u, undefined);
  assert.equal(U.ubDaily(bad, rt, D1 + 3600e3).looks, 1, '같은 날');
  st = U.ubDaily(bad, rt, D1 + 86400e3);
  assert.equal(st.u, 50); assert.equal(st.at, D1 + 86400e3);
  assert.equal(U.ubDaily([], rt, D1 + 2 * 86400e3).u, 50, '고정');
  reset();
  assert.equal(U.ubDaily([], rt, D1).looks, 0); assert.equal(U.ubDaily(bad, rt, D1 + 86400e3).looks, 1, '끊기면 처음부터');
  // 실전 문턱(upgate.js)은 체결 쏠림을 안 봄
  assert.doesNotMatch(read('app/js/upgate.js'), /ubt|\bub\b|upticks/);
});

test('🧾 숫자표 배선: ubBuy·ubPace (거래·체결 · rk ubb·ubp · 키·rk 겹침 없음) · 점수판 rk 로 다시 읽음 · 검사관 한 명씩 맡음', () => {
  assert.deepEqual([CAT.ubBuy.ko, CAT.ubBuy.unit, CAT.ubBuy.rk, CAT.ubBuy.grp, CAT.ubBuy.dec], ['업비트 사는 체결 %', '%', 'ubb', 'flow', 0]);
  assert.deepEqual([CAT.ubPace.ko, CAT.ubPace.unit, CAT.ubPace.rk, CAT.ubPace.grp, CAT.ubPace.dec], ['업비트 체결 속도', '배', 'ubp', 'flow', 1]);
  const rks = CATALOG.map(d => d.rk).filter(Boolean);
  assert.equal(new Set(rks).size, rks.length, 'rk 겹침 없음');
  assert.equal(new Set(CATALOG.map(d => d.key)).size, CATALOG.length);
  const pick = { ubt: ubOf(ticksAt(NOW), NOW) };
  const t = numTable(pick);
  assert.equal(t.ubBuy, 60); assert.equal(t.ubPace, 1.5);
  assert.equal(numTable({}).ubBuy, null, '못 받으면 없음');
  const rk = numRk(pick, {}, { ub: 1 });
  assert.equal(rk.ubb, 60); assert.equal(rk.ubp, 1.5); assert.equal(rk.ub, undefined, '이미 있는 칸은 안 건드림');
  const back = rowNums({ rk: { ubb: 60, ubp: 1.5 } });
  assert.equal(back.ubBuy, 60); assert.equal(back.ubPace, 1.5);
  for (const k of ['ubBuy', 'ubPace']) for (const side of ['pro', 'con']) assert.ok(INSPECTORS.filter(x => x.side === side && x.keys.includes(k)).length >= 1, `${k} ${side}`);
  assert.match(read('app/js/engine.js'), /if \(this\.cfg\.upbit !== false\) this\.ubtPick\?\.\(snap\.picks\);/);
  assert.match(read('app/js/engine.js'), /this\.ubtTick\?\.\(now\)/);
});

test('🧾 카드 · 한 줄 · 배선: NaN/undefined 없음 · 대기/받는 중/못 받음 · ⚙ 업비트 끔 · 고른 U · 한 장 요약·직무표·오프라인 캐시', async () => {
  reset();
  const bad = /NaN|undefined|null/;
  assert.deepEqual(U.ubKit({ upbit: false }, NOW, []), ['⚙ 끔 (📈 업비트)', '']);
  assert.match(U.ubCard([], 0.2, { upbit: false }, NOW), /꺼져/);
  const k0 = U.ubKit({}, NOW, []);
  assert.equal(k0[0], '대기'); assert.doesNotMatch(k0.join(' '), bad);
  const c0 = U.ubCard([], 0.2, {}, NOW);
  assert.doesNotMatch(c0, bad); assert.match(c0, /대기/); assert.match(c0, /아직/);
  await U.ubtFetch('KRW-XRP', {}, { fetchImpl: async () => ({ ok: true, json: async () => ticksAt(NOW) }), now: NOW });
  const list = [...gateRows(12, 2, (d, j) => ({ ok: j === 0, ret: j ? 0.3 : -0.5, ub: { b: j ? 70 : 45, p: 1.2 } })), { at: NOW, kind: 'upbit', m: 'KRW-X', ok: true, ub: { b: 61 } }, { at: NOW, kind: 'upbit', m: 'KRW-Y', ok: false, ret: 0.1 }];
  S.save('ubArm', { day: '2026-12-20', cand: 50, looks: 2, u: 50, at: NOW });
  const k = U.ubKit({}, NOW, list);
  assert.equal(k[0], '✓ 받는 중'); assert.match(k[1], /선행 기록 25건 · 채점 24건 · U 50 증명됨/); assert.doesNotMatch(k.join(' '), bad);
  const html = U.ubCard(list, 0.2, {}, NOW);
  assert.doesNotMatch(html, bad); assert.match(html, /✓ U 50% 증명됨/); assert.match(html, /<td>70%<\/td>/); assert.match(html, /실전 문턱 그대로/);
  S.save('ubArm', { day: '2026-12-20', cand: 55, looks: 1 });
  assert.match(U.ubCard(list, 0.2, {}, NOW), /U 55% 확인 중 \(1\/2번\)/);
  // 한 장 요약 · 직무표 · 오프라인 캐시 · 🚧 카드
  const { kitRows } = await import('../../app/js/kit.js'), { JOBS, devOf } = await import('../../app/js/jobs.js');
  assert.ok(kitRows({}, {}).some(r => r[3] === 'upticks' && r[0] === '🧾 업비트 체결 쏠림'));
  assert.ok(JOBS.TAPE.devices.includes('upticks')); assert.equal(devOf('upticks').kit, 'upticks');
  assert.match(read('app/sw.js'), /'js\/upticks\.js'/);
  assert.match(read('app/js/main.js'), /kk === 'upbit' \? \(\(\) => \{ try \{ return ubCard\(undefined, roundTripPct\(engine\.cfg\), engine\.cfg\);/);
});
