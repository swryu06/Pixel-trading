// v226.24 🎯 유진 감시 코인 10 → 15 (기준 그대로) · 🎯 1시간 교체 기본 자동 (예전 기본 그림자 폰 한 번 옮김)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/desk.js');
const W = await import('../../app/js/deskswap.js');
const O = await import('../../app/js/office.js');
const DD = await import('../../app/js/deskdeep.js');
const read = f => readFileSync(new URL('../../app/' + f, import.meta.url), 'utf8');
const DAY = 86400e3;
const fakeLS = init => { const m = new Map(Object.entries(init)); return { m, getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };

test('🎯 감시 코인 15개 · 매수 기준·상한은 그대로', () => {
  assert.equal(D.DK.n, 15); assert.equal(D.DK.pool, 30); assert.equal(D.DK.spMax, 0.1);
  assert.equal(D.DK.maxOpen, 10); assert.equal(D.DK.maxDay, 40); assert.equal(D.deskMaxOf({}), 10); // 🎯 3 → 5 · 📦 v228.68 5 → 10
  assert.equal(S.DEFAULT_SETTINGS.deskMaxOpen, 10); // 🎯 데스크 동시 보유 기본 3 → 5 · 📦 v228.68 → 10
  // 고르기: 기본 n = 15 · 버티기·📌 고정 그대로
  const c = Array.from({ length: 30 }, (_, i) => ({ m: `KRW-C${i}`, s: 0.3 - i * 0.01, se: 0.05 }));
  let r = D.deskPick(c, [], []); assert.equal(r.coins.length, 15); assert.deepEqual(r.coins, c.slice(0, 15).map(x => x.m));
  // 예전 10개를 지키던 폰: 지키던 10개 그대로 + 빈자리 5개만 채움
  const inc = c.slice(10, 20).map(x => x.m), cw = c.map(x => ({ ...x, se: 0.5 })); // 표준오차가 커서 도전 교체 없음
  r = D.deskPick(cw, inc, ['KRW-PIN']);
  assert.equal(r.coins.length, 15); assert.ok(r.coins.includes('KRW-PIN')); assert.deepEqual(r.out, []);
  assert.ok(inc.every(m => r.coins.includes(m)), '지키던 코인은 안 뺌 (도전 코인 표준오차 1배 넘게 나을 때만)');
});

test('🎯 📌 고정 (설정 deskCoins + 데스크 고정) 15개 안에 · 넘치면 가장 오래 안 쓴 코인이 빠짐', () => {
  const e = { cfg: { deskCoins: ['xrp', 'KRW-ETH'] }, deskS: () => ({ pins: ['KRW-SOL'] }) };
  assert.deepEqual(D.methods.deskPins.call(e).sort(), ['KRW-ETH', 'KRW-SOL', 'KRW-XRP']);
  const pins = Array.from({ length: 3 }, (_, i) => `KRW-P${i}`), c = Array.from({ length: 20 }, (_, i) => ({ m: `KRW-C${i}`, s: 0.2, se: 0.05 }));
  const r = D.deskPick(c, [], pins); assert.equal(r.coins.length, 15); assert.deepEqual(r.coins.slice(0, 3), pins);
});

test('🎯 코인 수가 바뀐 폰은 6시간 안 기다리고 한 번 다시 고름 (selN)', () => {
  const src = read('js/desk.js');
  assert.match(src, /ds\.coins\?\.length && ds\.selN !== DK\.n/);
  assert.match(src, /ds\.selN = DK\.n;/);
});

test('🎯 봉 이어 받기: 처음만 200개 · 그 뒤엔 마지막 봉 뒤 + 3개 → 합친 봉이 통째로 받은 것과 같음', async () => {
  const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19);
  const T = Date.parse('2026-12-21T01:00:00Z'); let NOW = T; const asks = [];
  const bar = (m, u, st) => ({ market: m, candle_date_time_kst: kst(st), opening_price: 100 + (st / 6e4) % 7, high_price: 110, low_price: 90, trade_price: 100 + (st / 6e4) % 5 + (NOW - st < u * 60e3 ? (NOW % 60e3) / 6e4 : 0), candle_acc_trade_volume: 1, candle_acc_trade_price: 1e6 });
  const candles = async (m, u, count = 200, to = '') => {
    asks.push({ m, u, count, to: !!to }); const um = u * 60e3; let end = Math.floor(NOW / um) * um;
    if (to) end = Math.floor((Date.parse(String(to).replace(' ', 'T').slice(0, 19) + '+09:00') - 1) / um) * um;
    return Array.from({ length: count }, (_, k) => bar(m, u, end - k * um)).reverse();
  };
  const e = { api: { candles }, deskS: () => ({ coins: ['KRW-A'] }), deskAll: () => ['KRW-A'], deskBarsChanged: () => {} };
  for (let s = 0; s <= 3600; s += 5) { NOW = T + s * 1000; await D.methods.deskBars.call(e, NOW); }
  const big = asks.filter(a => a.count === 200 && !a.to), small = asks.filter(a => a.count < 200);
  assert.equal(big.length, 4, '1분·5분·15분·BTC 5분 처음 한 번씩만 200개'); assert.ok(small.length > 70);
  assert.ok(small.every(a => a.count <= 6), JSON.stringify(small.slice(0, 5)));
  // 합친 봉 = 지금 통째로 받은 봉 (같은 시각은 새 값)
  for (const u of [1, 15]) {
    const full = (await candles('KRW-A', u, 200)).map(b => [b.candle_date_time_kst, b.trade_price]);
    assert.deepEqual(e.dkBars['KRW-A'][u].bars.map(b => [b.t, b.close]), full, `${u}분봉`);
  }
  const f5 = (await candles('KRW-A', 5, 200)).map(b => b.candle_date_time_kst), got5 = e.dkBars['KRW-A'][5].bars.map(b => b.t);
  assert.ok(got5.length >= 600, '5분봉 600개↑ 그대로'); assert.deepEqual(got5.slice(-200), f5);
  // 이어 받기가 실패하면 예전처럼 낡은 봉 가족 버림
  e.dkC = { 'KRW-A': { m1: { x: 1 }, D: { ok: 1 } } }; e.api.candles = async () => { throw new Error('down'); };
  NOW += 61e3; await D.methods.deskBars.call(e, NOW);
  assert.equal(e.dkC['KRW-A'].m1, null);
});

test('🎯 3초 호가 조회: 가장 낡은 호가부터 12개 (15개 중 뒤 코인이 늘 빠지지 않게)', async () => {
  const coins = Array.from({ length: 15 }, (_, i) => `KRW-C${i}`), now = 1e12, got = [];
  const e = { deskS: () => ({ coins }), deskAll: () => coins, deskBkH: () => {}, cfg: { wallTrade: 'off' }, dkBk: Object.fromEntries(coins.map((m, i) => [m, { at: now - 6e3 - (i >= 12 ? 1e5 : 0) }])), api: { orderbook: async ms => { got.push(...ms); return []; } } };
  await D.methods.deskBookPoll.call(e, now);
  assert.equal(got.length, 12); for (const m of coins.slice(12)) assert.ok(got.includes(m), m);
});

test('🔬 깊은 호가: 15개는 3묶음 (5개씩) · 10초 8번 예산 그대로', () => {
  const coins = Array.from({ length: 15 }, (_, i) => `KRW-C${i}`), seen = new Set(); let i = 0;
  for (let k = 0; k < 3; k++) { const R = DD.deepRot(coins, i); assert.equal(R.pick.length, 5); assert.equal(R.g, 3); R.pick.forEach(m => seen.add(m)); i = R.next; }
  assert.equal(seen.size, 15); assert.equal(DD.DD.maxPer10, 8);
});

test('🎯 사무실 모니터 벽 = 감시 코인 수 (픽셀 5×3 · 3D 는 트레이딩룸: 둥근 모니터 + 비디오 월)', () => {
  assert.equal(O.WALL_N, D.DK.n);
  const o3 = read('js/office3d.js');
  assert.match(o3, /function tradeDesk\(/); assert.match(o3, /📺 비디오 월/); assert.doesNotMatch(o3, /wall10/);
  assert.match(read('js/main.js'), /전담 코인 15개 보는 중/);
  assert.match(read('index.html'), /전담 코인 15개만/);
});

test('🎯 1시간 교체: 기본 자동 · 안전 장치 그대로 (8묶음 · 후보 + · 1 SE · 1시간 2번 · 6시간 · 24시간)', () => {
  assert.equal(S.DEFAULT_SETTINGS.deskSwap, 'auto'); assert.equal(S.DEFAULT_SETTINGS.swap226V, 1);
  assert.equal(W.swapModeOf({}), 'auto'); assert.equal(W.swapModeOf({ deskSwap: 'shadow' }), 'shadow'); assert.equal(W.swapModeOf({ deskSwap: 'off' }), 'off'); assert.equal(W.swapModeOf({ deskSwap: 'x' }), 'auto');
  assert.equal(W.SW.minN, 8); assert.equal(W.SW.maxPer, 2); assert.equal(W.SW.holdMs, 6 * 3600e3); assert.equal(W.SW.backMs, 24 * 3600e3); assert.equal(W.SW.minGap, 0.05);
  assert.match(read('index.html'), /name="deskSwap"><option value="auto">/);
  // ⚙ 화면 기본값도 자동 (다인 두 장치는 그대로 그림자)
  assert.match(read('js/main.js'), /k === 'deskSwap' \? 'auto' : 'shadow'/);
  assert.equal(S.DEFAULT_SETTINGS.inspRule, 'shadow'); assert.equal(S.DEFAULT_SETTINGS.inspGray, 'shadow');
});

test('🎯 옮기기 swap226: 예전 기본 그림자·없음 → 자동 (한 번 · 표시) · 끔·자동은 그대로 · 옮긴 뒤 다시 고른 그림자도 그대로', () => {
  let L = fakeLS({ 'pt.settings': JSON.stringify({ deskSwap: 'shadow', mode: 'live' }) });
  assert.equal(S.swap226(L), 'auto'); let v = JSON.parse(L.m.get('pt.settings'));
  assert.equal(v.deskSwap, 'auto'); assert.equal(v.swap226V, 1); assert.equal(v.swap226.from, 'shadow'); assert.equal(v.mode, 'live');
  // 대표님이 다시 그림자로 → 안 옮김
  v.deskSwap = 'shadow'; L.setItem('pt.settings', JSON.stringify(v)); assert.equal(S.swap226(L), ''); assert.equal(JSON.parse(L.m.get('pt.settings')).deskSwap, 'shadow');
  L = fakeLS({ 'pt.settings': JSON.stringify({ mode: 'dry' }) }); S.swap226(L); assert.equal(JSON.parse(L.m.get('pt.settings')).deskSwap, 'auto', '저장 안 된 칸 = 예전 기본');
  L = fakeLS({ 'pt.settings': JSON.stringify({ deskSwap: 'off' }) }); S.swap226(L); v = JSON.parse(L.m.get('pt.settings')); assert.equal(v.deskSwap, 'off'); assert.equal(v.swap226V, 1);
  L = fakeLS({}); assert.equal(S.swap226(L), ''); assert.equal(L.m.size, 0, '새 폰: 할 것 없음 (기본값에 swap226V)');
  L = fakeLS({ 'pt.settings': '{깨짐' }); assert.equal(S.swap226(L), ''); assert.equal(L.m.get('pt.settings'), '{깨짐', '깨진 설정은 손대지 않음');
});

const tr = (m, n, net, t1, jit = 0.02) => Array.from({ length: n }, (_, i) => ({ t: t1 - i * 31 * 60e3, m, id: 'x', net: net + ((i % 3) - 1) * jit, dk: 1 }));
test('🎯 15개 중 교체: 가장 약한 코인 2개 ↔ 가장 나은 후보 2개 · 보유·주문·고정·6시간 코인 안 뺌 · ⛔·24시간 안 데려옴', () => {
  const now = Date.parse('2026-12-21T05:00:00Z'), coins = Array.from({ length: 15 }, (_, i) => `KRW-D${i}`), cands = Array.from({ length: 15 }, (_, i) => `KRW-P${i}`);
  const trows = [...coins.flatMap((m, i) => tr(m, 12, 0.02 * i - 0.1, now)), ...cands.flatMap((m, i) => tr(m, 12, 0.05 + 0.03 * i, now))];
  const pool = [...coins.slice(0, 5), ...cands];
  const p = W.swapPlan({ coins, pool, trows, now });
  assert.deepEqual(p.map(q => [q.out, q.in]), [['KRW-D0', 'KRW-P14'], ['KRW-D1', 'KRW-P13']]);
  assert.ok(p.every(q => q.d >= Math.max(q.se, W.SW.minGap)));
  // 약한 두 코인이 보유·주문 중 · 고정 · 들어온 지 6시간 안이면 그다음 약한 코인
  const q = W.swapPlan({ coins, pool, trows, now, busy: m => m === 'KRW-D0', pins: ['KRW-D1'], since: { 'KRW-D2': now - 3600e3 } });
  assert.deepEqual(q.map(x => x.out), ['KRW-D3', 'KRW-D4']);
  // ⛔ · 24시간 안 뺀 후보는 건너뜀
  const r = W.swapPlan({ coins, pool, trows, now, ban: m => (m === 'KRW-P14' ? '⛔' : ''), swOut: { 'KRW-P13': now - 3600e3 } });
  assert.deepEqual(r.map(x => x.in), ['KRW-P12', 'KRW-P11']);
  // 목록에 이미 있는 코인 · 표본 모자란 후보는 후보 아님
  assert.ok(!W.swapPlan({ coins, pool: coins, trows, now }).length);
  // 실전 교체 뒤에도 15개 그대로 (deskSwapTick)
  mem.clear(); S.save(W.SW.key, { log: [], on: true, day: '', at: 1 });
  const ds = { coins: coins.slice(), pins: [], since: Object.fromEntries(coins.map(m => [m, now - DAY])), pool, hist: [], prof: {}, days: {} }, said = [];
  const e = { cfg: {}, st: { positions: [], waits: [] }, ui: { say: (w, t) => said.push(t) }, deskOn: () => true, deskRO: () => false, ph: () => ({ phase: 'trade' }), deskS: () => ds, deskL: () => ({ rows: [], trows }), deskSaveS: () => ds, deskPins: () => [], deskAll: () => ds.coins, deskSince: D.methods.deskSince };
  Object.assign(e, W.methods);
  const pl = e.deskSwapTick(now);
  assert.equal(pl.length, 2); assert.equal(ds.coins.length, 15); assert.ok(ds.coins.includes('KRW-P14') && !ds.coins.includes('KRW-D0'), '⚙ 기본(자동) + 증명됨 = 실제 교체');
  assert.equal(new Set(ds.coins).size, 15);
});

// ── 고침 1 ────────────────────────────────────────────────────────────────
test('🌒 고침: 데스크 코인 15개여도 후보 그림자 자리는 예전 10개 때와 같음 (상한 30 + 늘어난 5)', async () => {
  const { RT, rtCodes, rtMax } = await import('../../app/js/realtime.js');
  const { flowBatch } = await import('../../app/js/deskplus.js');
  assert.equal(RT.maxCodes, 30); assert.equal(rtMax(10), 30); assert.equal(rtMax(15), 35); assert.equal(rtMax(0), 30); assert.equal(rtMax(40), 35, '늘어나도 5개까지만');
  const Dk = n => Array.from({ length: n }, (_, i) => `KRW-D${i}`), meet = Array.from({ length: 10 }, (_, i) => `KRW-W${i}`);
  const pool = [...Dk(15), ...Array.from({ length: 15 }, (_, i) => `KRW-P${i}`)];
  const room = (n, held, hunt) => {
    const desk = Dk(n), cap = rtMax(n), base = { held: Array.from({ length: held }, (_, i) => `KRW-H${i}`), pending: [...Array.from({ length: hunt }, (_, i) => `KRW-X${i}`), ...desk], cands: meet };
    const c0 = rtCodes(base, cap), ex = flowBatch(pool, desk, cap - c0.length, Date.now(), []);
    return { cand: ex.length, meet: c0.filter(m => m.startsWith('KRW-W')).length };
  };
  for (const [h, x] of [[0, 0], [2, 2], [3, 3]]) {
    const a = room(10, h, x), b = room(15, h, x);
    assert.equal(b.meet, a.meet, `회의 후보 자리 그대로 (보유 ${h} · 급등 ${x})`);
    assert.ok(b.cand >= a.cand, `후보 그림자 자리 그대로 (보유 ${h} · 급등 ${x}): ${a.cand} → ${b.cand}`);
  }
  assert.ok(room(15, 0, 0).cand >= 9, '아무것도 없을 때 후보 9개↑');
  assert.ok(room(15, 2, 2).cand >= 5, '보유 2 · 급등 2 때 후보 5개↑');
  const eng = read('js/engine.js'); assert.match(eng, /cap = rtMax\(dk\.length\)/); assert.match(eng, /rtCodes\(base, cap\)/);
});

test('🎓 고침: 시험대는 감시 코인 15개 다 (예전 14) · 🔬·🗺 그림자 상한 코인 수대로 (60 → 90)', async () => {
  const SBm = await import('../../app/js/deskstudy.js'), PLm = await import('../../app/js/deskplan.js');
  assert.ok(SBm.SB.coinMax >= D.DK.n); assert.match(read('js/deskstudy2.js'), /all\.slice\(0, SB\.coinMax\)/);
  assert.equal(DD.DD.openMax, 6 * D.DK.n); assert.equal(PLm.PL.restCap, 6 * D.DK.n);
  assert.match(read('js/deskplan.js'), /length >= PL\.restCap\) break/); assert.match(read('js/deskplan.js'), /slice\(-PL\.restCap\)/);
});

test('🎯 고침: swap226 이 그림자를 자동으로 바꾸면 대화에 한 번 알림 (직접 고른 그림자였을 수도 있어서)', () => {
  let L = fakeLS({ 'pt.settings': JSON.stringify({ deskSwap: 'shadow' }) }); S.swap226(L);
  assert.equal(JSON.parse(L.m.get('pt.settings')).swap226Say, 1);
  L = fakeLS({ 'pt.settings': JSON.stringify({ mode: 'dry' }) }); S.swap226(L); assert.equal(JSON.parse(L.m.get('pt.settings')).swap226Say, undefined, '저장 안 된 칸은 알림 없음');
  L = fakeLS({ 'pt.settings': JSON.stringify({ deskSwap: 'off' }) }); S.swap226(L); assert.equal(JSON.parse(L.m.get('pt.settings')).swap226Say, undefined);
  assert.match(S.SWAP226_SAY, /그림자로 두려면 ⚙/);
  const main = read('js/main.js'); assert.match(main, /engine\.cfg\?\.swap226Say\) \{ ui\.say\('DESK', S\.SWAP226_SAY\)/); assert.match(main, /delete c\.swap226Say; S\.saveSettings\(c\)/);
});

test('🎯 고침 2: 코인 15개 봉 받기 · 1분봉 먼저 · 한 번에 6요청 · 15분 경계 46요청 8번(약 40초) 안에 끝 · 뒤 코인도 늦지 않음', async () => {
  const coins = Array.from({ length: 15 }, (_, i) => `KRW-C${i}`), T = Date.parse('2026-12-21T01:00:00Z');
  const B = {}; for (const m of coins) B[m] = { 1: { at: T - 60e3, bars: [] }, 5: { at: T - 300e3, bars: [] }, 15: { at: T - 900e3, bars: [] } };
  B['KRW-BTC'] = { 5: { at: T - 300e3, bars: [] } };
  const asks = [], e = { dkBars: B, api: { candles: async (m, u) => { asks.push({ m, u }); throw new Error('x'); } }, deskS: () => ({ coins }), deskAll: () => coins, deskBarsChanged: () => {} };
  assert.equal(D.DK.barReq, 6);
  let ticks = 0; for (let s = 5; ; s += 5) { const n = await D.methods.deskBars.call(e, T + s * 1000); if (!n) break; ticks++; assert.ok(n <= 6); }
  assert.equal(asks.length, 46); assert.ok(ticks <= 8, String(ticks));
  assert.deepEqual(asks.slice(0, 15).map(a => a.u), Array(15).fill(1), '1분봉 15개가 먼저 (3번 · 15초 안)');
  assert.ok(asks.slice(0, 15).some(a => a.m === 'KRW-C14'));
});

test('🎯 고침 3: v226.24 전 백업은 폰 옮기기와 같은 규칙 (그림자·없음 → 자동 + 알림 · 끔은 그대로) · v226.24 뒤 백업은 그대로', async () => {
  const B = await import('../../app/js/backup.js');
  const go = (cur, bk) => { mem.clear(); localStorage.setItem('pt.settings', JSON.stringify(cur)); assert.ok(B.restoreBackup({ app: B.BACKUP_APP, v: 1, data: { settings: JSON.stringify(bk), journal: '[]' } }, localStorage).ok); return JSON.parse(localStorage.getItem('pt.settings')); };
  let s = go({ deskSwap: 'auto', swap226V: 1 }, { deskSwap: 'shadow', swap226Say: 1 });
  assert.equal(s.deskSwap, 'auto'); assert.equal(s.swap226V, 1); assert.equal(s.swap226Say, 1, '조용히 그림자로 안 돌아감 · 대화 알림'); assert.equal(s.swap226.from, 'shadow');
  assert.equal(S.swap226(localStorage), '', '다시 켤 때 또 안 옮김');
  s = go({ deskSwap: 'shadow' }, { deskSwap: 'shadow' }); assert.equal(s.deskSwap, 'auto'); assert.equal(s.swap226V, 1);
  s = go({ deskSwap: 'auto', swap226V: 1 }, { mode: 'dry' }); assert.equal(s.deskSwap, 'auto'); assert.equal(s.swap226Say, undefined);
  s = go({ deskSwap: 'auto', swap226V: 1 }, { deskSwap: 'off' }); assert.equal(s.deskSwap, 'off'); assert.equal(s.swap226Say, undefined);
  s = go({ deskSwap: 'auto', swap226V: 1 }, { deskSwap: 'shadow', swap226V: 1, swap226Say: 1 }); assert.equal(s.deskSwap, 'shadow', 'v226.24 뒤에 고른 그림자는 그대로'); assert.equal(s.swap226Say, undefined);
  assert.match(read('js/backup.js'), /if \(!\(o\.swap226V >= 1\)\) swap226Fix\(o\)/);
});

test('🎯 고침 3: 열린 신호 그림자 상한 코인 수대로 (60 → 90) · 열린 기술 그림자 80 → 120', async () => {
  const X = await import('../../app/js/desktechx.js');
  assert.equal(D.DK.openMax, 6 * D.DK.n); assert.equal(X.DX.ftOpen, 8 * D.DK.n);
  assert.match(read('js/desk.js'), /v\.open = evSplitCap\(v\.open \|\| \[\], DK\.openMax, AL\.AI\.ev\.openMax\)/); // 🔧 v228.31 ev:0 그림자는 따로 셈 (진짜 그림자 90 그대로)
  mem.clear(); const v = D.dkSave({ rows: [], open: Array.from({ length: 100 }, (_, i) => ({ at: i, m: 'KRW-A' + (i % 15), st: 'in' })) });
  assert.equal(v.open.length, 90); assert.equal(v.open[0].at, 10);
});
