// 🏯 v228.x 업비트 그림자 (키 없이): 빗썸 실제 체결마다 업비트 호가 1번 → 같은 돈·같은 양을 업비트에서 했다면 (비용 뺀)
//  호가 걷기 · 붙이기(엔진 브로커 인스턴스) · 한 번만 요청·같이 씀 · 업비트에 없는 코인 건너뜀 · 어림(서버 경로 없음) · 손절 밀림
//  · 600줄·30일 · 카드·판정 · 서버 조각 · 설정 네 곳 · 옮기기 · 백업 · LEVER_KEYS · 전달 서버 경로 · 고정 파일 안 바꿈
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const UPS = await import('../../app/js/upshadow.js');
const { _resetUpbit, SRC } = await import('../../app/js/upbit.js');
const UI = await import('../../app/js/settingsui.js');
const B = await import('../../app/js/backup.js');
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const { UP } = UPS;
const near = (a, b, msg, eps = 1e-3) => assert.ok(Math.abs(a - b) <= eps, `${msg}: ${a} vs ${b}`);

const reset = () => { UPS.upsReset(); _resetUpbit(); mem.delete('pt.' + UP.log); mem.delete('pt.' + UP.st); };
const OB = (m, units) => [{ market: m, timestamp: Date.now(), orderbook_units: units.map(([a, as, b, bs]) => ({ ask_price: a, ask_size: as, bid_price: b, bid_size: bs })) }];
// 가짜 업비트: 목록 · 호가 · 시세 (부른 주소 기록)
function fakeUp({ list = ['KRW-AAA', 'KRW-BTC'], ob = {}, tk = {}, obDown = false } = {}) {
  const urls = [];
  globalThis.fetch = async (u, o = {}) => {
    urls.push(String(u));
    const J = v => ({ ok: true, status: 200, json: async () => v, text: async () => JSON.stringify(v), headers: { get: () => null } });
    if (u.includes('/market/all') || u.endsWith('/upbit/markets')) return J(list.map(market => ({ market })));
    if (u.includes('/orderbook')) {
      if (obDown) { if (u.startsWith('https://api.upbit.com')) throw new TypeError('blocked'); return { ok: false, status: 404, text: async () => 'not found', headers: { get: () => null } }; }
      const m = u.includes('markets=') ? new URL(u).searchParams.get('markets') : u.split('/upbit/orderbook/')[1];
      return J(OB(m, ob[m] || []));
    }
    if (u.includes('/ticker')) { const m = u.includes('markets=') ? new URL(u).searchParams.get('markets') : u.split('/upbit/ticker/')[1]; return J([{ market: m, trade_price: tk[m] }]); }
    throw new Error('모르는 주소 ' + u);
  };
  return urls;
}
// 가짜 엔진 · 브로커 (실전 · 빗썸 체결 결과를 그대로 돌려줌)
function fakeEng({ mode = 'live', cfg = {}, buyR, sellR } = {}) {
  const c = { ...S.DEFAULT_SETTINGS, mode, relayIP: '1.2.3.4', relayKey: 'k', ...cfg };
  const broker = { cfg: c, get live() { return c.mode === 'live'; }, buy: async () => buyR, sell: async () => sellR };
  return { cfg: c, broker };
}

test('🏯 호가 걷기: 같은 돈으로 매도 호가 차례로 · 같은 양을 매수 호가 차례로 · 모자라면 마지막 값 ±0.5%', () => {
  const u = UPS.unitsOf(OB('KRW-AAA', [[101, 10, 100, 5], [102, 100, 99, 100]]), 'KRW-AAA');
  const a = UPS.walkAsks(u, 101 * 10 + 102 * 5);
  near(a.qty, 15, '15개'); near(a.avg, (1010 + 510) / 15, '평균'); assert.equal(a.thin, 0);
  const b = UPS.walkBids(u, 10); near(b.avg, (5 * 100 + 5 * 99) / 10, '매수 호가 평균'); assert.equal(b.thin, 0);
  assert.equal(UPS.walkBids(u, 200).thin, 1); assert.equal(UPS.walkAsks(u, 1e9).thin, 1);
  assert.equal(UPS.unitsOf(OB('KRW-AAA', []), 'KRW-AAA'), null); assert.equal(UPS.unitsOf(OB('KRW-AAA', [[1, 1, 1, 1]]), 'KRW-BBB'), null);
});

test('🏯 실전 산·판 체결 → 업비트 호가 1번씩 · 같은 돈·같은 양 · 수수료 0.05% · 빗썸 실제 % 그대로 · 결과는 그대로 돌려줌', async () => {
  reset();
  const urls = fakeUp({ ob: { 'KRW-AAA': [[1001, 1000, 1000, 1000]] } });
  const buyR = { qty: 9.99, avg: 1000, cost: 10010, fee: 10, uuid: 'b1' }, sellR = { proceeds: 10089.9, avg: 1011, fee: 10.1, qty: 9.99, uuid: 's1' };
  const e = fakeEng({ buyR, sellR });
  assert.equal(UPS.upsAttach(e), true); assert.equal(UPS.upsAttach(e), false, '두 번 안 감쌈');
  assert.equal(await e.broker.buy({}, 'KRW-AAA', 10010, 1000, {}), buyR, '빗썸 결과 그대로');
  await UPS.upsIdle();
  assert.ok(UPS.upsState().open['KRW-AAA'], '열린 거래');
  assert.equal(await e.broker.sell({}, { market: 'KRW-AAA', qty: 9.99, mode: 'live', stop: 990 }, 1011, 'target', { whole: true }), sellR);
  await UPS.upsIdle();
  const ob = urls.filter(u => u.includes('orderbook'));
  assert.equal(ob.length, 2, '체결 한 번에 호가 1번 (폰에서 바로 되면 서버 경로 안 씀)');
  assert.equal(urls.filter(u => u.includes('market/all')).length, 1, '목록은 한 번 (6시간 기억)');
  const [r] = UPS.upsRows();
  const fee = 0.05 / 100, uq = 10010 / (1 + fee) / 1001, uNet = (1000 * (1 - fee)) / (10010 / uq) * 100 - 100;
  near(r.b, (10089.9 / 9.99) / (10010 / 9.99) * 100 - 100, '빗썸 실제 (수수료 포함)');
  near(r.u, uNet, '업비트 (같은 돈 → 매도 호가 · 같은 양 → 매수 호가 · 수수료 한쪽 0.05%)');
  assert.equal(r.e, 1); assert.equal(r.m, 'KRW-AAA'); assert.equal(r.sb, undefined, '손절 아님');
  near(r.us, (1001 - 1000) / 1000.5 * 100, '업비트 호가 차이');
  assert.deepEqual(UPS.upsState().open, {}, '다 팔면 닫힘');
});

test('🏯 안 적음: 모의 · 끔 · 주문 번호 없음 · 업비트에 없는 코인 (호가 안 부름) · 이 기능 전에 산 것', async () => {
  reset();
  let urls = fakeUp({ ob: { 'KRW-AAA': [[1001, 1000, 1000, 1000]] } });
  const buyR = { qty: 1, avg: 1000, cost: 1001, uuid: 'b' }, sellR = { proceeds: 1000, avg: 1001, qty: 1, uuid: 's' };
  const d = fakeEng({ mode: 'dry', buyR, sellR }); UPS.upsAttach(d);
  await d.broker.buy({}, 'KRW-AAA', 1001, 1000); await d.broker.sell({}, { market: 'KRW-AAA', qty: 1 }, 1000, 'x'); await UPS.upsIdle();
  const off = fakeEng({ cfg: { upShadow: 'off' }, buyR }); UPS.upsAttach(off); await off.broker.buy({}, 'KRW-AAA', 1001, 1000); await UPS.upsIdle();
  const nu = fakeEng({ buyR: { ...buyR, uuid: undefined } }); UPS.upsAttach(nu); await nu.broker.buy({}, 'KRW-AAA', 1001, 1000); await UPS.upsIdle();
  assert.equal(urls.length, 0, '요청 0');
  const e = fakeEng({ buyR, sellR }); UPS.upsAttach(e);
  await e.broker.buy({}, 'KRW-ZZZ', 1001, 1000); await UPS.upsIdle();
  assert.equal(urls.filter(u => u.includes('orderbook')).length, 0, '업비트에 없는 코인은 호가 안 부름');
  await e.broker.sell({}, { market: 'KRW-BTC', qty: 1, mode: 'live' }, 1000, 'x', { whole: true }); await UPS.upsIdle();
  assert.equal(urls.filter(u => u.includes('orderbook')).length, 0, '산 기록 없으면 판 것도 안 부름');
  assert.equal(UPS.upsRows().length, 0);
  // 엔진이 받은 업비트 목록이 있으면 그것 (목록 요청 없음)
  reset(); urls = fakeUp({ ob: { 'KRW-AAA': [[1001, 1000, 1000, 1000]] } });
  const e2 = fakeEng({ buyR, sellR }); e2.up = { markets: new Set(['KRW-AAA']), marketsAt: Date.now() }; UPS.upsAttach(e2);
  await e2.broker.buy({}, 'KRW-AAA', 1001, 1000); await UPS.upsIdle();
  assert.equal(urls.filter(u => u.includes('market/all')).length, 0); assert.equal(urls.filter(u => u.includes('orderbook')).length, 1);
});

test('🏯 같은 코인 3초 안 체결 둘 → 호가 1번 같이 씀 · 산 양 합침', async () => {
  reset();
  const urls = fakeUp({ ob: { 'KRW-AAA': [[1001, 1000, 1000, 1000]] } });
  const e = fakeEng({ buyR: { qty: 1, avg: 1000, cost: 1001, uuid: 'b' } }); UPS.upsAttach(e);
  await Promise.all([e.broker.buy({}, 'KRW-AAA', 1001, 1000), e.broker.buy({}, 'KRW-AAA', 1001, 1000)]); await UPS.upsIdle();
  assert.equal(urls.filter(u => u.includes('orderbook')).length, 1, '같이 씀');
  const x = UPS.upsState().open['KRW-AAA']; near(x.bQ, 2, '두 번 산 양 합침');
});

test('🏯 나눠 팔기: 반 팔면 아직 · 나머지 팔면 한 줄 (양 가중)', async () => {
  reset();
  fakeUp({ ob: { 'KRW-AAA': [[1001, 1000, 1000, 1000]] } });
  const e = fakeEng({ buyR: { qty: 2, avg: 1000, cost: 2002, uuid: 'b' } });
  e.broker.sell = async (st, pos, px) => ({ proceeds: pos.qty * px * 0.999, avg: px, qty: pos.qty, uuid: 's' });
  UPS.upsAttach(e);
  await e.broker.buy({}, 'KRW-AAA', 2002, 1000); await UPS.upsIdle();
  await e.broker.sell({}, { market: 'KRW-AAA', qty: 1, mode: 'live' }, 1020, 'tp1', { whole: false }); await UPS.upsIdle();
  assert.equal(UPS.upsRows().length, 0, '반만 팔면 아직');
  await e.broker.sell({}, { market: 'KRW-AAA', qty: 1, mode: 'live' }, 1000, 'target', { whole: true }); await UPS.upsIdle();
  const [r] = UPS.upsRows(); near(r.b, ((1020 + 1000) * 0.999 / 2) / 1001 * 100 - 100, '빗썸 양 가중');
});

test('🏯 서버 경로 없음(404) · 폰 바로 막힘 → 엔진 업비트 값 ± 0.05% 어림 · 카드에 "정확한 호가는 서버 업데이트 뒤"', async () => {
  reset();
  const urls = fakeUp({ obDown: true, tk: { 'KRW-AAA': 1000 } });
  const e = fakeEng({ buyR: { qty: 1, avg: 1000, cost: 1001, uuid: 'b' }, sellR: { proceeds: 1009, avg: 1010, qty: 1, uuid: 's' } });
  e.up = { markets: new Set(['KRW-AAA']), marketsAt: Date.now(), h: [{ at: Date.now(), up: { 'KRW-AAA': 1000 } }] };
  UPS.upsAttach(e);
  await e.broker.buy({}, 'KRW-AAA', 1001, 1000); await UPS.upsIdle();
  assert.ok(urls.some(u => u.endsWith('/upbit/orderbook/KRW-AAA')), '서버 경로 /upbit/orderbook/<코인>');
  assert.equal(urls.filter(u => u.includes('/ticker')).length, 0, '엔진 값이 있으면 시세 요청 없음');
  e.up.h = []; // 엔진 값 없으면 시세 한 번
  await e.broker.sell({}, { market: 'KRW-AAA', qty: 1, mode: 'live' }, 1010, 'target', { whole: true }); await UPS.upsIdle();
  assert.equal(urls.filter(u => u.includes('orderbook')).length, 2, '두 번째는 쉬는 중이라 호가 요청 안 함 (폰·서버 첫 시도만)');
  assert.equal(urls.filter(u => u.includes('/ticker')).length, 1);
  const [r] = UPS.upsRows(); assert.equal(r.e, 0, '어림');
  const fee = 0.0005, uE = 1000 * 1.0005 * (1 + fee), uX = 1000 * 0.9995 * (1 - fee);
  near(r.u, uX / uE * 100 - 100, '어림 값');
  const x = UPS.upsSum(e.cfg, Date.now());
  assert.equal(x.a, 1); assert.equal(x.e, 0); assert.equal(x.x, 1);
  assert.match(UPS.upsCard(x), /정확한 호가는 서버 업데이트 뒤/); assert.match(UPS.upsCard(x), /어림 1/);
});

test('🏯 손절 밀림: 빗썸 체결가 vs 손절선 · 업비트 같은 % 손절선 vs 매수 호가', async () => {
  reset();
  fakeUp({ ob: { 'KRW-AAA': [[1001, 1000, 1000, 1000]] } });
  const e = fakeEng({ buyR: { qty: 1, avg: 1000, cost: 1001, uuid: 'b' } }); UPS.upsAttach(e);
  await e.broker.buy({}, 'KRW-AAA', 1001, 1000); await UPS.upsIdle();
  UPS.upsReset(); // 상태는 저장소에서 다시 읽음 (켜고 끄기)
  _resetUpbit();
  globalThis.fetch = (f => async (u, o) => (u.includes('orderbook') ? { ok: true, status: 200, json: async () => OB('KRW-AAA', [[993, 1, 992, 0.5], [992, 1, 985, 10]]), headers: { get: () => null } } : f(u, o)))(globalThis.fetch);
  const e2 = { cfg: e.cfg, broker: { cfg: e.cfg, live: true, buy: async () => null, sell: async () => ({ proceeds: 985.5, avg: 986.1, qty: 1, uuid: 's' }) } }; UPS.upsAttach(e2);
  await e2.broker.sell({}, { market: 'KRW-AAA', qty: 1, mode: 'live', stop: 990 }, 990, 'stop', { whole: true }); await UPS.upsIdle();
  const [r] = UPS.upsRows();
  near(r.sb, (1 - 986.1 / 990) * 100, '빗썸 손절선보다 0.39% 아래');
  const uE = 1001, line = uE * (990 / 1000), uAvg = (0.5 * 992 + 0.5 * 985);
  near(r.su, (1 - uAvg / line) * 100, '업비트 같은 % 손절선 대비');
  const x = UPS.upsSum(e.cfg, Date.now()); assert.equal(x.sn, 1);
  assert.match(UPS.upsLines(x).join('\n'), /손절 밀림 \(1건/);
});

test('🏯 판정 · 600줄 · 30일 · 서버 조각 1.5KB 안 · 폰 다듬기', () => {
  reset();
  const now = Date.now();
  assert.match(UPS.upsVerdict(UPS.upsSum({}, now)), /아직 기록 없음/);
  const rows = Array.from({ length: 30 }, (_, i) => ({ at: now - i * 60e3, m: 'KRW-AAA', b: 0.1, u: 0.25, bs: 0.2, us: 0.05, e: 1 }));
  let x = UPS.upsSum({}, now, { rows: rows.slice(0, 29) }); assert.match(UPS.upsVerdict(x), /30건 모이면 판정 \(지금 29건\)/);
  x = UPS.upsSum({}, now, { rows }); assert.equal(UPS.upsVerdict(x), '업비트가 평균 +0.15%p 나아요 → 투 배럭 검토'); assert.equal(x.w, 100);
  x = UPS.upsSum({}, now, { rows: rows.map(r => ({ ...r, u: 0 })) }); assert.match(UPS.upsVerdict(x), /^빗썸이 나아요/);
  x = UPS.upsSum({}, now, { rows: [...rows, { at: now - 31 * 864e5, b: 9, u: 9 }] }); assert.equal(x.n, 30, '30일 넘은 줄 뺌');
  const html = UPS.upsCard(x); assert.match(html, /빗썸 평균 \+0\.10% vs 업비트 \+0\.25%/); assert.match(html, /평균 호가 차이 빗썸 \+0\.20% · 업비트 \+0\.05%/);
  assert.doesNotMatch(html, /서버 업데이트/, '정확한 호가만이면 안내 없음');
  assert.ok(JSON.stringify(x).length < 1536, '서버 조각 작게');
  const y = UPS.upsIn(JSON.parse(JSON.stringify(x))); assert.deepEqual(y, { ...x });
  assert.equal(UPS.upsIn(null), null); assert.equal(UPS.upsIn({ n: -3, p: 'x' }).n, 0);
  assert.match(UPS.upsCard(UPS.upsSum({ upShadow: 'off' }, now, { rows })), /꺼짐/);
  assert.ok(UP.keep === 600 && UP.days === 30 && UP.minN === 30);
});

test('🏯 600줄 자르기 (실제 기록 경로)', async () => {
  reset();
  const now = Date.now();
  S.save(UP.log, [{ at: now - 40 * 864e5, m: 'KRW-OLD', b: 0, u: 0, e: 1 }, ...Array.from({ length: 650 }, (_, i) => ({ at: now - (700 - i) * 1000, m: 'KRW-A', b: 0, u: 0, e: 1 }))]);
  fakeUp({ ob: { 'KRW-AAA': [[1001, 1000, 1000, 1000]] } });
  const e = fakeEng({ buyR: { qty: 1, avg: 1000, cost: 1001, uuid: 'b' }, sellR: { proceeds: 1000, avg: 1001, qty: 1, uuid: 's' } }); UPS.upsAttach(e);
  await e.broker.buy({}, 'KRW-AAA', 1001, 1000); await UPS.upsIdle();
  await e.broker.sell({}, { market: 'KRW-AAA', qty: 1, mode: 'live' }, 1000, 'target', { whole: true }); await UPS.upsIdle();
  const L = UPS.upsRows(); assert.equal(L.length, 600); assert.equal(L.at(-1).m, 'KRW-AAA'); assert.ok(!L.some(r => r.m === 'KRW-OLD'));
  assert.ok(S.IDB_KEYS.includes(UP.log) && S.MORE_KEYS.includes(UP.log), '큰 저장소');
});

test('🏯 설정 네 곳 · 옮기기 · 백업 · LEVER_KEYS · 서버 조각 · 붙이는 자리 · 고정 파일 안 바꿈', () => {
  assert.equal(S.DEFAULT_SETTINGS.upShadow, 'on'); assert.equal(S.DEFAULT_SETTINGS.upFeePct, 0.05); assert.equal(S.DEFAULT_SETTINGS.upV1, 1);
  for (const k of ['upShadow', 'upFeePct']) { const f = UI.FIELDS[k]; assert.ok(f && f[1].length <= 24 && f[2].length <= 40, k); }
  const html = read('app/index.html'), main = read('app/js/main.js');
  assert.match(html, /<select name="upShadow"><option value="on">/); assert.match(html, /name="upFeePct" type="number"/); assert.match(html, /<h2>🏯 업비트 그림자<\/h2>[\s\S]*?id="upscard"/);
  assert.match(main, /f\.elements\.upShadow\.value = c\.upShadow/); assert.match(main, /c\.upShadow = f\.elements\.upShadow\.value/); assert.match(main, /c\.upFeePct = /);
  assert.deepEqual(S.upFixS({}), { upShadow: 'on', upFeePct: 0.05, upV1: 1 });
  assert.deepEqual(S.upFixS({ upShadow: 'off', upFeePct: 0.04 }), { upShadow: 'off', upFeePct: 0.04, upV1: 1 });
  assert.equal(S.upFixS({ upFeePct: 5 }).upFeePct, 0.05);
  mem.set('pt.settings', JSON.stringify({ mode: 'dry' })); assert.equal(S.upMigrate(), true); assert.equal(JSON.parse(mem.get('pt.settings')).upShadow, 'on'); assert.equal(S.upMigrate(), false);
  assert.ok(B.LEVER_KEYS.includes('upShadowLog') && B.LEVER_KEYS.includes('upShadowSt'));
  assert.match(read('app/js/backup.js'), /if \(!\(o\.upV1 >= 1\)\) upFixS\(o\)/);
  assert.match(read('app/js/srvhost.js'), /ups: \(\(\) => \{ try \{ return upsSum\(cfg, now\)/); assert.match(read('app/js/viewer.js'), /st\.ups = upsIn\(M\.ups\)/);
  assert.match(read('app/js/simpass.js'), /import\('\.\/upshadow\.js'\)\.then\(m => m\.upsInstall\(Engine\)\)/);
  assert.match(read('app/sw.js'), /'js\/upshadow\.js'/);
  assert.equal(SRC.orderbook.relay(['KRW-AAA']), '/upbit/orderbook/KRW-AAA');
  assert.equal(UPS.upFee({ upFeePct: 0.04 }), 0.04); assert.equal(UPS.upFee({}), 0.05); assert.equal(UPS.upFee({ upFeePct: 'x' }), 0.05);
  assert.match(read('app/js/engine.js').trimEnd(), /installSp\(Engine\);$/);
  for (const f of ['engine.js', 'broker.js', 'notify.js', 'exitx.js', 'labhr.js']) assert.doesNotMatch(read('app/js/' + f), /upshadow/, f);
  const src = read('app/js/upshadow.js'); assert.doesNotMatch(src, /setInterval|setTimeout/, '새 타이머 없음'); assert.doesNotMatch(src, /claude-|opus|sonnet|haiku/i);
});

test('🏯 설치: 엔진 tick·save 때 브로커 인스턴스에 붙음 (생성자에서 묶인 매수 길도)', async () => {
  reset();
  class E { constructor() { this.cfg = { mode: 'dry' }; const b0 = async () => 'r'; this.broker = { cfg: this.cfg, live: false, buy: (...a) => b0(...a), sell: async () => 'f' }; } async tick() { return 't'; } save() { return 's'; } }
  UPS.upsInstall(E); UPS.upsInstall(E);
  const e = new E(); assert.equal(e.save(), 's'); assert.equal(e.broker.__ups, true);
  assert.equal(await e.broker.buy({}, 'KRW-A', 1, 1), 'r'); assert.equal(await e.tick(), 't');
});

test('🏯 전달 서버 /upbit/orderbook: 같은 묶음 · KRW 코인 10개까지 · GET 만 · 업비트 호가 고정 주소', () => {
  const c = read('relay/Caddyfile'), i = c.indexOf('handle /upbit/orderbook/* {'), nk = c.indexOf('@nokey not header X-Relay-Key');
  assert.ok(i > 0 && nk > 0 && nk < i, '비밀번호 검사 뒤');
  const blk = c.slice(i, c.indexOf('\n\t}\n', i));
  const re = new RegExp(blk.match(/path_regexp ob (\^\/upbit\/orderbook\/\S+\$)/)[1]);
  assert.ok(re.test('/upbit/orderbook/KRW-BTC')); assert.ok(re.test('/upbit/orderbook/' + Array.from({ length: 10 }, (_, k) => 'KRW-A' + k).join(',')));
  assert.ok(!re.test('/upbit/orderbook/' + Array.from({ length: 11 }, (_, k) => 'KRW-A' + k).join(',')), '11개는 안 됨');
  for (const bad of ['/upbit/orderbook/BTC-ETH', '/upbit/orderbook/KRW-btc', '/upbit/orderbook/KRW-A?x=1', '/upbit/orderbook/KRW-A/../x', '/upbit/orderbook/']) assert.ok(!re.test(bad), bad);
  assert.match(blk, /import news \/v1\/orderbook\?markets=\{re\.ob\.1\} \{\$UP_API:https:\/\/api\.upbit\.com\}/);
  assert.match(blk, /not method GET[\s\S]*respond "method not allowed" 405/); assert.match(blk, /respond "bad markets" 400/);
  assert.match(c, /handle \/upbit\/ticker\/\* \{\n\t\t@ms path_regexp ms/, '시세 경로 그대로');
});

test('🏯 검토 고침: 새 매수는 못 닫힌 예전 그림자와 안 섞임 · 앱 밖 매도(gone)·결과 확인(recon)이면 닫음 · 시간 정리는 손절 밀림 아님', async () => {
  reset();
  fakeUp({ ob: { 'KRW-AAA': [[1001, 1000, 1000, 1000]] } });
  const e = fakeEng({ buyR: { qty: 1, avg: 1000, cost: 1001, uuid: 'b' } }); e.st = { positions: [] }; UPS.upsAttach(e);
  await e.broker.buy({}, 'KRW-AAA', 1001, 1000); await UPS.upsIdle();
  assert.equal(UPS.upsState().open['KRW-AAA'].bQ, 1);
  await e.broker.buy({}, 'KRW-AAA', 1001, 1000); await UPS.upsIdle();
  assert.equal(UPS.upsState().open['KRW-AAA'].bQ, 1, '보유 없던 새 매수 → 새로 시작');
  e.st.positions = [{ market: 'KRW-AAA' }];
  await e.broker.buy({}, 'KRW-AAA', 1001, 1000); await UPS.upsIdle();
  assert.equal(UPS.upsState().open['KRW-AAA'].bQ, 2, '보유 중 더 사기는 합침');
  const e3 = { cfg: e.cfg, st: e.st, broker: { cfg: e.cfg, live: true, buy: async () => null, sell: async () => ({ proceeds: 0, avg: 1000, fee: 0, qty: 0, gone: true }) } }; UPS.upsAttach(e3);
  await e3.broker.sell({}, { market: 'KRW-AAA', qty: 2, mode: 'live', stop: 990 }, 1000, 'stop', { whole: true }); await UPS.upsIdle();
  assert.equal(UPS.upsState().open['KRW-AAA'], undefined, 'gone → 닫음');
  assert.equal(UPS.upsRows().length, 0);
  const e4 = fakeEng({ buyR: { qty: 1, avg: 1000, cost: 1001, uuid: 'b' }, sellR: { proceeds: 1000, avg: 1001, qty: 1, uuid: 's' } }); e4.st = { positions: [] }; UPS.upsAttach(e4);
  await e4.broker.buy({}, 'KRW-AAA', 1001, 1000); await UPS.upsIdle();
  await e4.broker.sell({}, { market: 'KRW-AAA', qty: 1, mode: 'live', stop: 990 }, 1001, 'cutoff', { whole: true }); await UPS.upsIdle();
  const [r] = UPS.upsRows(); assert.ok(r, '한 줄'); assert.equal(r.sb, undefined, '반납 정리는 손절 밀림에 안 셈');
});
