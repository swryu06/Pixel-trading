// 🎯 v228.178 유진 반박 점수: 유진 코드 매수 직전 반박 이유 수 → ×1 · ×0.75 · ×0.5 · 안 삼 (먼저 연습 · 증명 뒤 실전 · 나쁘면 3일 연습)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const Y = await import('../../app/js/yjcontra.js');
const B = await import('../../app/js/backup.js');
const U = await import('../../app/js/settingsui.js');
const PB = await import('../../app/js/proofboard.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const { YC } = Y;
const MIN = 60e3, DAY = 86400e3;
const iso = ms => new Date(ms).toISOString();
const fresh = (st = {}) => { mem.clear(); S.save(YC.st, st); S.save('journal', []); Y._ycReset(); };
const tr = (o = {}) => ({ market: 'KRW-A', via: 'grid', pct: 0.5, mode: 'dry', at: iso(Date.now() - 30 * MIN), opened: iso(Date.now() - 60 * MIN), ...o });

function engine(cfg = {}) {
  const said = [], buys = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, maxLossPct: 2.5, ...cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px, plan) => { buys.push({ m, krw, px, plan }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  return { e, said, buys };
}
const O = (o = {}) => ({ m: 'KRW-A', name: '에이', px: 1000, stopPct: 0.6, targetPct: 2, via: 'grid', sizeK: 0.5, ...o });

test('이유 찾기: rw 2시간 안 같은 코인 유진 + 마감 · st 손절 0.8%↑ (slAct 포함) · sl·px 는 기록만', () => {
  const now = Date.now();
  const T = [tr({ at: iso(now - 30 * MIN) })];
  assert.deepEqual(Y.ycReasons({ m: 'KRW-A', px: 1000, stopPct: 0.6, now }, T), { r: ['rw'], w: [] });
  assert.deepEqual(Y.ycReasons({ m: 'KRW-A', px: 1000, stopPct: 0.6, now }, [tr({ at: iso(now - 121 * MIN) })]).r, [], '2시간 넘음');
  assert.deepEqual(Y.ycReasons({ m: 'KRW-A', px: 1000, stopPct: 0.6, now }, [tr({ pct: -0.3 })]).r, [], '손해 마감은 아님');
  assert.deepEqual(Y.ycReasons({ m: 'KRW-A', px: 1000, stopPct: 0.6, now }, [tr({ via: 'hunt' })]).r, [], '하준 길은 아님');
  assert.deepEqual(Y.ycReasons({ m: 'KRW-A', px: 1000, stopPct: 0.6, now }, [tr({ via: 'tk:vwap' })]).r, ['rw'], '기술 길도 유진');
  assert.deepEqual(Y.ycReasons({ m: 'KRW-B', px: 1000, stopPct: 0.6, now }, T).r, [], '다른 코인');
  assert.deepEqual(Y.ycReasons({ m: 'KRW-A', px: 1000, stopPct: 0.6, now, mode: 'live' }, T).r, [], '다른 모드');
  assert.deepEqual(Y.ycReasons({ m: 'KRW-A', px: 1000, stopPct: 0.8, now }, []).r, ['st']);
  assert.deepEqual(Y.ycReasons({ m: 'KRW-A', px: 1000, stopPct: 0.5, slAct: 0.9, now }, []).r, ['st'], '넓힌 실제 손절');
  assert.deepEqual(Y.ycReasons({ m: 'KRW-A', px: 1000, stopPct: 0.79, now }, []).r, []);
  assert.deepEqual(Y.ycReasons({ m: 'KRW-A', px: 50, stopPct: 0.5, thesis: '🎯 유진 기술 · 돌파 · 예상 밀림 0.2%: x', now }, []), { r: [], w: ['sl', 'px'] }, '기록만');
  assert.deepEqual(Y.ycReasons({ m: 'KRW-A', px: 1000, stopPct: 0.5, xs: 0.1, now }, []).w, []);
  assert.equal(Y.ycLane('desk') && Y.ycLane('tk:x') && Y.ycLane('grid') && Y.ycLane('sqzh') && Y.ycLane('btclead') && Y.ycLane('lead'), true);
  for (const v of ['hunt', 'reentry', 'newlist', 'meet', undefined, 'upListing']) assert.equal(Y.ycLane(v), false, String(v));
});

test('배수: 0 ×1 · 1 ×0.75 · 2 ×0.5 · 3↑ 안 삼 · 5,000원 아래로 안 줄임', () => {
  assert.deepEqual([0, 1, 2, 3, 5].map(Y.ycK), [1, 0.75, 0.5, 0, 0]);
  assert.equal(Y.ycSize(20000, 0.5), 10000); assert.equal(Y.ycSize(8000, 0.5), 5000, '5,000원 바닥'); assert.equal(Y.ycSize(4000, 0.5), 4000, '원래보다 크게 안 함'); assert.equal(Y.ycSize(20000, 1), 20000);
});

test('codeBuy 연습(기본 auto): 크기 그대로 · 꼬리표 ai.yc (이유·배수) · 신호 기록', async () => {
  fresh(); S.save('journal', [tr()]);
  const { e, buys } = engine(); const r = await e.codeBuy(O({ stopPct: 1 }));
  assert.ok(r.pos, JSON.stringify(r));
  const lg = Y.ycState().log.at(-1); assert.deepEqual([lg.m, lg.v, lg.k, lg.r], ['KRW-A', 'grid', 0.5, ['rw', 'st']]);
  fresh(); const b = engine(); const r0 = await b.e.codeBuy(O({ stopPct: 1 }), Date.now()); assert.ok(r0.pos);
  assert.equal(buys[0].krw, b.buys[0].krw, '크기 그대로');
  assert.deepEqual(r.pos.ai.yc, { r: ['rw', 'st'], k: 0.5 });
  // 다른 길은 안 봄
  fresh(); const h = engine(); const rh = await h.e.codeBuy(O({ via: 'reentry', stopPct: 1 })); assert.equal(rh.pos?.ai?.yc, undefined);
});

test('codeBuy 실전: ×0.5 (다른 배수에 곱함) · 3개↑ 안 삼 (주문·횟수·잠금 안 건드림) · ⚙ 끔 = 예전 그대로', async () => {
  fresh(); let x = engine(); const base = await x.e.codeBuy(O({ stopPct: 1 })); const k0 = x.buys[0].krw;
  fresh({ live: 1, liveAt: 0 }); S.save('journal', [tr()]); x = engine();
  const r = await x.e.codeBuy(O({ stopPct: 1 })); assert.ok(r.pos, JSON.stringify(r));
  assert.ok(Math.abs(x.buys[0].krw - Math.floor(k0 * 0.5)) <= 1, `${x.buys[0].krw} vs ${k0}`); assert.deepEqual(r.pos.ai.yc, { r: ['rw', 'st'], k: 0.5, L: 1 });
  void base;
  fresh({ live: 1, liveAt: 0 }); S.save('journal', [tr()]); x = engine(); const tr0 = x.e.st.day.trades;
  const s = await x.e.codeBuy(O({ stopPct: 1, ycx: ['zz'] })); assert.match(s.no, /🎯 유진 반박 3개/); assert.equal(x.buys.length, 0);
  assert.ok(!x.e.codeIn, '잠금 풀림'); assert.equal(x.e.st.day.trades, tr0, '횟수 안 씀');
  // 연습이면 3개여도 삼 (꼬리표 k 0 → 했다면 0)
  fresh(); S.save('journal', [tr()]); x = engine(); const s2 = await x.e.codeBuy(O({ stopPct: 1, ycx: ['zz'] })); assert.ok(s2.pos); assert.equal(s2.pos.ai.yc.k, 0);
  // ⚙ 끔
  fresh({ live: 1, liveAt: 0 }); S.save('journal', [tr()]); x = engine({ yjContra: 'off' }); const o = await x.e.codeBuy(O({ stopPct: 1 }));
  assert.equal(x.buys[0].krw, k0); assert.equal(o.pos.ai?.yc, undefined); assert.equal(Y.ycState().log.length, 0, '기록도 없음');
  // ⚙ 연습만: 실전 상태여도 크기 그대로
  fresh({ live: 1, liveAt: 0 }); S.save('journal', [tr()]); x = engine({ yjContra: 'shadow' }); const sh = await x.e.codeBuy(O({ stopPct: 1 }));
  assert.equal(x.buys[0].krw, k0); assert.deepEqual(sh.pos.ai.yc, { r: ['rw', 'st'], k: 0.5 });
});

// 채점용 거래: i 번째 날짜에 퍼뜨림
const graded = (n, f, t0 = Date.now() - 10 * DAY) => Array.from({ length: n }, (_, i) => { const at = t0 + Math.floor(i / Math.ceil(n / 6)) * DAY + i * MIN; const [k, p] = f(i); return { market: 'KRW-A', via: 'grid', mode: 'dry', pct: p, opened: iso(at), at: iso(at + 10 * MIN), ai: { yc: { k } } }; });

test('채점: 했다면 = 실제 × 배수 · 개선·짝 t·고르는 힘 (줄이기만 하는 것은 고르는 힘 0)', () => {
  const S1 = Y.ycStat(graded(4, i => [[1, 0.5, 1, 0][i], [1, -2, 0.5, -1][i]]));
  assert.equal(S1.n, 4); assert.equal(S1.raw, -1.5); assert.equal(S1.adj, 0.5); assert.equal(S1.imp, 2);
  // 손해 장부를 다 같이 ×0.5: 개선 + 이지만 고르는 힘 0 → 증명 아님
  const U0 = Y.ycStat(graded(40, i => [0.5, i % 2 ? -1 : 0.6]));
  assert.ok(U0.imp > 0); assert.ok(Math.abs(U0.skill) < 1e-9); assert.equal(Y.ycProven(U0), false);
});

test('증명 → 실전 (30건·5일·개선 +·t>1.5·고르는 힘 +) · 🎯 유진 말 · 모자라면 연습 그대로', () => {
  fresh(); const st = Y.ycState(), cfg = { mode: 'dry', yjContra: 'auto' };
  const good = graded(36, i => (i % 3 === 0 ? [0.5, -1 - (i % 2) * 0.1] : [1, 0.3]));
  assert.equal(Y.ycCheck(st, good.slice(0, 20), cfg).length, 0); assert.equal(Y.ycPhase(cfg, Date.now(), st), 'shadow', '20건은 모자람');
  const P = Y.ycStat(good); assert.ok(P.n >= 30 && P.days >= 5 && P.imp > 0 && P.t > 1.5 && P.skill > 0, JSON.stringify(P));
  const says = Y.ycCheck(st, good, cfg); assert.match(says[0], /^🎯 유진: 반박 점수 증명됨/); assert.equal(Y.ycPhase(cfg, Date.now(), st), 'live');
  // 4일뿐이면 아님
  const st2 = {}; Y.ycCheck(st2, graded(36, i => (i % 3 === 0 ? [0.5, -1] : [1, 0.3]), Date.now() - 4 * DAY).map((t, i) => ({ ...t, opened: iso(Math.floor(Date.now() / DAY) * DAY + 3 * 3600e3 - (1 + i % 4) * DAY + i * MIN) })), cfg); // 🔧 v228.277 늘 딱 4일 (한국 정오쯤 · 예전엔 돌리는 시각에 따라 5일이 됨)
  assert.notEqual(st2.live, 1);
  // 연습만·끔은 안 바뀜
  const st3 = {}; Y.ycCheck(st3, good, { ...cfg, yjContra: 'shadow' }); assert.equal(st3.live, undefined);
});

test('스스로 되돌림: 실전 최근 20건 조절 합 < 그대로 → 3일 연습 → 끝나면 다시 증명 봄', () => {
  const now = Date.now(), cfg = { mode: 'dry' };
  const st = { live: 1, liveAt: now - 5 * DAY };
  const bad = Array.from({ length: 20 }, (_, i) => ({ market: 'KRW-A', via: 'desk', mode: 'dry', pct: i % 2 ? 1 : -0.2, opened: iso(now - 4 * DAY + i * 60 * MIN), at: iso(now - 4 * DAY + i * 60 * MIN + 5 * MIN), ai: { yc: { k: i % 2 ? 0.5 : 1, L: 1 } } }));
  const says = Y.ycCheck(st, bad.slice(0, 19), cfg, now); assert.equal(says.length, 0, '19건은 아직');
  const s2 = Y.ycCheck(st, bad, cfg, now); assert.match(s2[0], /^↩ 🎯 유진: 반박 점수 실전 최근 20건/); assert.equal(st.live, 0);
  assert.equal(Y.ycPhase(cfg, now + DAY, st), 'rest'); assert.equal(Y.ycPhase({ ...cfg, yjContra: 'off' }, now + DAY, st), 'off');
  const s3 = Y.ycCheck(st, bad, cfg, now + 3 * DAY + 1); assert.match(s3[0], /3일 연습 끝/); assert.equal(st.off, undefined); assert.equal(Y.ycPhase(cfg, now + 3 * DAY + 1, st), 'shadow');
  // 좋은 실전은 그대로
  const st4 = { live: 1, liveAt: now - 5 * DAY };
  const ok = bad.map((t, i) => ({ ...t, pct: i % 2 ? -1 : 0.4 }));
  assert.equal(Y.ycCheck(st4, ok, cfg, now).length, 0); assert.equal(st4.live, 1);
});

test('⚙ yjContra · 💾 백업 키 · 📋 현황판 · SW · README · 고정 파일 안 건드림', () => {
  assert.equal(S.DEFAULT_SETTINGS.yjContra, 'auto');
  assert.equal(Y.ycMode({}), 'auto'); assert.equal(Y.ycMode({ yjContra: 'shadow' }), 'shadow'); assert.equal(Y.ycMode({ yjContra: 'off' }), 'off'); assert.equal(Y.ycMode({ yjContra: 'x' }), 'auto');
  const f = U.FIELDS.yjContra; assert.ok(f && f[1].length <= 24 && f[2].length <= 40, JSON.stringify(f));
  assert.match(read('app/index.html'), /<select name="yjContra"><option value="auto">[^<]+<\/option><option value="shadow">[^<]+<\/option><option value="off">[^<]+<\/option><\/select>/);
  const m = read('app/js/main.js'); assert.match(m, /f\.elements\.yjContra\.value = /); assert.match(m, /c\.yjContra = /);
  assert.ok(B.LEVER_KEYS.includes('yjContraSt'));
  fresh(); const ln = PB.pbLanes().find(l => l.id === 'yjContra'); assert.equal(ln.set, 'yjContra');
  assert.equal(ln.state({ cfg: { yjContra: 'off' }, now: Date.now() }), 'off'); assert.equal(ln.state({ cfg: {}, now: Date.now() }), 'shadow');
  assert.equal(ln.progress({ cfg: {}, now: Date.now(), trades: () => [] }).need, 30);
  assert.match(read('app/sw.js'), /'js\/yjcontra\.js'/);
  const R = read('app/README.md'); assert.match(R, /^## v228\.178 🎯 유진 반박 점수/m); assert.ok(R.indexOf('## v228.178') < R.indexOf('## v228.176'));
  for (const g of ['engine.js', 'broker.js', 'notify.js', 'exitx.js', 'labhr.js', 'sellmeet.js']) assert.doesNotMatch(read('app/js/' + g), /yjcontra|yjContra/, g);
});

test('검토: 배수는 한 번 한도(maxKRW) 뒤 마지막 크기에 곱함 · 3일 연습 끝나면 되돌린 실전 기록은 다시 증명에 안 씀 · 채원 장치는 실전만', async () => {
  fresh(); let x = engine(); await x.e.codeBuy(O({ stopPct: 1, maxKRW: 20000 })); const k0 = x.buys[0].krw; assert.equal(k0, 20000);
  fresh({ live: 1, liveAt: 0 }); S.save('journal', [tr()]); x = engine();
  const r = await x.e.codeBuy(O({ stopPct: 1, maxKRW: 20000 })); assert.ok(r.pos, JSON.stringify(r)); assert.equal(x.buys[0].krw, 10000, '한도 20,000 × 0.5');
  const now = Date.now(), st = { off: { until: now - 1, at: now - 3 * DAY } };
  Y.ycCheck(st, [], { mode: 'dry' }, now); assert.equal(st.from, now - 3 * DAY); assert.equal(st.off, undefined);
  const CWm = await import('../../app/js/labcw.js');
  assert.ok(!CWm.cwDevices({ via: 'grid', ai: { yc: { k: 0.5 } } }).includes('ai:yc'), '연습 꼬리표는 장치 아님');
  assert.ok(CWm.cwDevices({ via: 'grid', ai: { yc: { k: 0.5, L: 1 } } }).includes('ai:yc'));
});
