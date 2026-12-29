// 📈 v228.186 유진 주식 두뇌 3단계 · 스캐너 (yjsscan.js): 거름 이유 · 순위 · 지수/주식팀 종목은 절대 후보 아님 · 사진 저장 상한 ·
//  'data'/'off' 면 안 돎 · 스캐너가 터져도 데이터 엔진은 그대로 · 이틀째 RVOL · 폰 거르개 · 주문 길 없음
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const C = await import('../../app/js/yjsscan.js');
const Y = await import('../../app/js/yjsdata.js');
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const MIN = 60e3, D1 = '2026-12-28', D2 = '2026-12-29';
const kst = (hm, d = D2) => { const [y, mo, dd] = d.split('-').map(Number), [h, mi, s = 0] = hm.split(':').map(Number); return Date.UTC(y, mo - 1, dd, h - 9, mi, s); };
const SESS = { s: kst('09:00'), e: kst('15:30') }, T = kst('10:00:40'), CT = kst('10:00');
const bars = (n = 60, v = 10000, px = 10000) => Array.from({ length: n }, (_, i) => [SESS.s + (i + 1) * MIN, px, px + 10, px - 10, px, v]);
const mkt = (o = {}) => ({ mc: 'KR', date: D2, phase: 'regular', cal: { reg: SESS, prevDate: D1 }, watch: ['005930'], series: { '005930': { bars: o.bars || bars() } }, proxy: {}, info: { '005930': { name: '삼성전자' } },
  elig: { '005930': { ok: true, why: '' } }, px: { '005930': { px: 10000, ts: T - 2000, lag: 2000 } }, ob: { '005930': { spr: 10, rx: T - 5000 } }, ...o });
const scan = (m, x = {}) => C.yjcScan({ mc: 'KR', m, t: T, ct: CT, never: Y.YJS_EXCL, proxy: Y.YJS_PROXY.KR, ...x });

test('🔎 거름: 다 맞으면 통과 · 하나씩 틀리면 그 이유 · 경계값은 통과', () => {
  const r = scan(mkt()); assert.equal(r.okN, 1, JSON.stringify(r.rows[0].fail)); assert.equal(r.top[0].sym, '005930'); assert.equal(r.top[0].rvSt, 'need_history'); assert.equal(r.top[0].rv, null, '기록 없으면 지어내지 않음');
  const one = o => scan(mkt(o)).rows[0].fail;
  const px = o => ({ '005930': { px: 10000, ts: T - 2000, lag: 2000, ...o } }), ob = o => ({ '005930': { spr: 10, rx: T - 5000, ...o } });
  for (const [o, why] of [
    [{ elig: { '005930': { ok: false, why: 'type_etf' } } }, 'ineligible'], [{ elig: {} }, 'ineligible'], [{ elig: { '005930': { ok: false, why: 'warn_vi_static' } } }, 'warning'], [{ phase: 'post' }, 'session'],
    [{ px: {} }, 'px_stale'], [{ px: px({ ts: T - 180001 }) }, 'px_stale'], [{ px: px({ lag: 60001 }) }, 'lag'], [{ px: px({ px: 999 }) }, 'price_range'], [{ px: px({ px: 1000001 }) }, 'price_range'],
    [{ ob: {} }, 'spread_unknown'], [{ ob: ob({ rx: T - 7 * MIN }) }, 'spread_unknown'], [{ ob: ob({ spr: 30.1 }) }, 'spread_wide'], [{ ob: ob({ spr: -1 }) }, 'spread_unknown'],
    [{ bars: bars(50) }, 'bars_stale'], [{ bars: bars().filter((_, i) => i !== 30) }, 'gap'], [{ bars: bars(60, 100) }, 'value_low'], [{ bars: bars(60, 0) }, 'value_unknown'], [{ bars: [] }, 'bars_stale'],
  ]) assert.ok(one(o).includes(why), `${why}: ${one(o)}`);
  assert.deepEqual(one({ ob: ob({ spr: 30 }), px: px({ px: 1000, lag: 60000 }) }), [], '딱 경계는 통과');
  assert.ok(scan(mkt(), { ct: SESS.s + 10 * MIN, t: SESS.s + 10 * MIN + 40e3 }).rows[0].fail.includes('few_bars'));
  assert.deepEqual(new Set(Object.values(scan(mkt({ phase: 'post' })).fail)), new Set([1]), '이유는 종목마다 하나씩만 셈');
});

test('🔎 주식팀·지수 종목: 자료가 완벽하고 거름이 고장 나도 절대 후보가 아님', () => {
  for (const s of ['069500', '229200', '091160', '042700']) {
    const m = mkt(), mv = k => { m[k] = { [s]: m[k]['005930'] }; }; ['series', 'info', 'elig', 'px', 'ob'].forEach(mv); m.watch = [s];
    const r = scan(m); assert.equal(r.okN, 0); assert.equal(r.top.length, 0); assert.equal(r.rows[0].why, 'excluded');
    assert.equal(scan(m, { ind: () => { throw new Error('x'); } }).rows[0].why, 'excluded');
  }
  for (const mc of ['KR', 'US']) for (const s of Y.YJS_PROXY[mc]) assert.ok(Y.YJS_EXCL.includes(s), s);
});

test('🔎 순위: 통과 먼저 → RVOL 큰 순 → 거래대금 큰 순 → 이름 · 한 종목 계산 오류는 그 종목만', () => {
  const r = (sym, ok, rv, val) => ({ sym, ok, f: { rvol: rv == null ? { st: 'need_history', v: null } : { st: 'ok', v: rv }, vwap: { val } } });
  assert.deepEqual(C.yjcRank([r('E', false, 9, 9), r('B', true, null, 5), r('A', true, null, 5), r('C', true, 1, 1), r('D', true, 2, 1), r('F', true, null, 7)]).map(x => x.sym), ['D', 'C', 'F', 'A', 'B', 'E']);
  const m = mkt(); for (const k of ['series', 'info', 'elig', 'px', 'ob']) m[k]['000660'] = m[k]['005930']; m.watch = ['000660', '005930'];
  let n = 0; const I = (a) => { if (n++ === 0) throw new Error('한 종목'); return realInd(a); };
  const x = scan(m, { ind: I }); assert.equal(x.okN, 1); assert.equal(x.fail.error, 1);
});
const { yjiAll: realInd } = await import('../../app/js/yjsind.js');

test('🔎 설정: 이상한 값은 기본값', () => {
  const d = C.yjcParams({}, 'KR'); assert.equal(d.maxSpreadBp, 30);
  for (const v of [0, -1, NaN, 'x', null, '', true, Infinity]) assert.deepEqual(C.yjcParams({ yjScan: { KR: { maxSpreadBp: v }, minBars: v } }, 'KR'), d, String(v));
  assert.equal(C.yjcParams({ yjScan: { KR: { maxSpreadBp: 50 } } }, 'KR').maxSpreadBp, 50); assert.equal(C.yjcParams({ yjScan: { KR: { maxSpreadBp: 50 } } }, 'US').maxSpreadBp, 15);
});

// 이틀짜리 가짜 시장 (엔진 + 스캐너 붙임)
function world({ cfg = { yjStock: 'scan' }, ind, proxyFail = false, syms = ['005930', '000660', '069500'] } = {}) {
  const S = { T: kst('08:58', D1), calls: [] }, m = new Map();
  const kv = { m, get: async k => m.get(k) ?? null, getMany: async ks => Object.fromEntries(ks.filter(k => m.has(k)).map(k => [k, m.get(k)])), putMany: async (o, del = []) => { for (const [k, v] of Object.entries(o)) m.set(k, v); for (const k of del) m.delete(k); return true; } };
  const tossRun = async (op, a) => {
    S.calls.push([op, a]); const rx = S.T, d = Y.yjsDate('KR', rx), se = { s: kst('09:00', d), e: kst('15:30', d) };
    switch (op) {
      case 'yjCalendar': return a.mc === 'KR' ? { ok: true, mc: 'KR', today: { date: d, reg: se }, prev: { date: d === D2 ? D1 : '2026-12-24' }, rx } : { ok: true, mc: 'US', today: { date: Y.yjsDate('US', rx), reg: null }, rx };
      case 'yjMaster': return { ok: true, market: a.market, list: a.market === 'KOSPI' ? syms.map(s => ({ s, n: s })) : [], rx };
      case 'yjRankings': return { ok: true, mc: a.mc, rankedAt: rx, list: a.mc === 'KR' ? syms.map((s, i) => ({ rank: i + 1, sym: s, cur: 'KRW' })) : [], rx };
      case 'yjStocks': return { ok: true, list: a.syms.map(s => ({ sym: s, name: 'N' + s, mkt: 'KOSPI', type: 'STOCK', common: true, status: 'ACTIVE', cur: 'KRW', lev: null, kr: { liq: false, nxt: true, krxSusp: false, nxtSusp: false } })), rx };
      case 'yjWarnings': return { ok: true, sym: a.sym, list: [], rx };
      case 'yjPrices': return { ok: true, list: a.syms.map(s => ({ sym: s, ts: rx - 1000, px: 10000, cur: 'KRW' })), rx };
      case 'yjCandles1m': {
        if (proxyFail && Y.YJS_PROXY.KR.includes(a.sym)) return { ok: false, why: '안 받아 줌' };
        const v = d === D2 ? 20000 : 10000, up = Math.min(Math.floor(rx / MIN) * MIN + MIN, se.e), lim = a.before ? Date.parse(a.before) : Infinity, out = [];
        for (let t = up; t > se.s && out.length < (a.count || 100); t -= MIN) if (t <= lim) out.push([t, 10000, 10010, 9990, 10000, v]);
        return { ok: true, sym: a.sym, cur: 'KRW', bars: out, next: null, rx };
      }
      case 'yjOrderbook': return { ok: true, sym: a.sym, ts: rx, cur: 'KRW', asks: [[10010, 1]], bids: [[10000, 1]], rx };
      case 'yjTrades': return { ok: true, sym: a.sym, list: [{ ts: rx, px: 10000, v: 1 }], rx };
    }
    return { ok: false, why: '없는 일' };
  };
  const E = Y.makeYjsData({ tossRun, cfg: () => cfg, now: () => S.T, kvOpen: async () => kv, setI: () => 0, clrI: () => {}, scan: C.makeYjsScan({ cfg: () => cfg, ...(ind ? { ind } : {}) }) });
  const runTo = async (end, dt = 5000) => { while (S.T < end) { S.T += dt; await E.step(); } };
  return { S, E, kv, cfg, runTo };
}

test('🔎 엔진에 붙여 이틀: 정규장만 1분에 한 번 · 이틀째 RVOL = 2장 있어야 (하루만 있으면 기록 모자람) · 지수는 방향만 · 사진 상한', async () => {
  const W = world(); await W.runTo(kst('15:40', D1));
  let v = W.E.view().scan.mk.KR; assert.equal(v.live, false); assert.ok(v.runs >= 385 && v.runs <= 390, `1분에 한 번: ${v.runs}`);
  const n0 = v.runs; await W.runTo(kst('16:00', D1), 20000); assert.equal(W.E.view().scan.mk.KR.runs, n0, '장 끝나면 안 돎');
  W.S.T = kst('08:58'); await W.runTo(kst('10:30'));
  v = W.E.view().scan.mk.KR; assert.equal(v.okN, 2); assert.deepEqual(v.top.map(r => r.sym), ['000660', '005930']); assert.equal(v.top[0].rvSt, 'need_history', '지난 장 1개 < 2');
  assert.deepEqual(v.dir.map(x => x.sym), ['069500', '229200']); assert.equal(v.dir[0].vw, 'at'); assert.equal(v.err, '');
  for (const op of new Set(W.S.calls.map(c => c[0]))) assert.match(op, /^yj/);
  const snaps = [...W.kv.m.keys()].filter(k => k.startsWith('snap:'));
  assert.ok(snaps.includes(`snap:KR:${D1}:005930:6`)); assert.ok(!snaps.some(k => k.includes('069500') || k.includes('229200')), '지수 사진 없음');
  for (const k of snaps) assert.ok(JSON.parse(W.kv.m.get(k)).length <= C.YJC.snapChunk);
  assert.equal(JSON.parse(W.kv.m.get(`snap:KR:${D1}:005930:0`)).length, 60);
  assert.ok(![...W.kv.m.keys()].some(k => /^bars:.*(069500|229200)/.test(k)), '지수 봉은 저장 안 함');
});

test('🔎 고침: 관찰 20종목 (짝수) 도 전부 호가를 받아 통과 · 한 바퀴 돈 뒤엔 호가 모름 0 · 박자당 부르기 한도 안', async () => {
  for (const n of [20, 19, 1]) {
    const W = world({ syms: Array.from({ length: n }, (_, i) => String(100000 + i * 10)) }); await W.runTo(kst('09:35', D1));
    for (let i = 0; i < 25; i++) { await W.runTo(W.S.T + MIN); const v = W.E.view().scan.mk.KR; assert.equal(v.okN, n, `${n}종목 ${i}분: ${JSON.stringify(v.fail)}`); }
    const ob = new Set(W.S.calls.filter(c => c[0] === 'yjOrderbook').map(c => c[1].sym)), tr = new Set(W.S.calls.filter(c => c[0] === 'yjTrades').map(c => c[1].sym)); assert.equal(ob.size, n); assert.equal(tr.size, n);
  }
});

test("🔎 ⚙ 'data' = 스캔 0번·지수 조회 0번 · 'off' = 조회 0번 · 설정 없으면 스캔", async () => {
  const W = world({ cfg: { yjStock: 'data' } }); await W.runTo(kst('09:30', D1));
  assert.equal(W.E.view().scan, undefined); assert.ok(W.S.calls.length > 0); assert.ok(!W.S.calls.some(c => c[0] === 'yjCandles1m' && Y.YJS_PROXY.KR.includes(c[1].sym)));
  const O = world({ cfg: { yjStock: 'off' } }); await O.runTo(kst('09:30', D1)); assert.equal(O.S.calls.length, 0);
  assert.equal(Y.yjsMode({}), 'scan'); assert.equal(Y.yjsMode({ yjStock: '???' }), 'scan');
});

test('🔎 따로 돎: 지표가 터져도 · 스캐너가 통째로 터져도 · 지수 조회가 막혀도 데이터 받기는 그대로', async () => {
  const A = world({ ind: () => { throw new Error('지표 고장'); } }); await A.runTo(kst('09:40', D1));
  assert.equal(A.E.view().scan.mk.KR.okN, 0); assert.ok(A.E.series('KR', '005930').bars.length >= 38);
  const B = world({ proxyFail: true }); await B.runTo(kst('09:40', D1));
  assert.equal(B.E.view().scan.mk.KR.okN, 2); assert.equal(B.E.view().mk.KR.err, ''); assert.equal(B.E.view().scan.mk.KR.dir[0].st, 'stale');
  const px = B.S.calls.filter(c => c[1]?.sym === '069500' && c[0] === 'yjCandles1m').length; assert.ok(px <= 8, `막힌 지수를 계속 두드리지 않음: ${px}`);
  const k = world(); const bad = Y.makeYjsData({ tossRun: async () => ({ ok: false }), cfg: () => ({}), now: () => k.S.T, scan: { tick: async () => { throw new Error('통째'); }, view: () => { throw new Error('보기'); } }, setI: () => 0, clrI: () => {} });
  await bad.step(); assert.match(bad.view().scanErr, /보기/); assert.doesNotThrow(() => Y.yjsCardHtml(bad.view(), {}));
});

test('🔎 폰으로: 숫자·짧은 글만 · 이상한 값에도 카드가 안 깨짐', () => {
  assert.equal(C.yjcViewIn(null), null); assert.equal(C.yjcViewIn({ mk: 7 }), null);
  const v = C.yjcViewIn({ mk: { KR: { live: true, at: 1e30, n: 'x', okN: -3, token: 'SECRET', top: [{ sym: '<img>', px: 1 }, { sym: '005930', nm: '<b>삼성', px: 'x', rv: NaN, rvSt: 'hack', spr: Infinity }], fail: { gap: 2, __proto__x: 1, hack: 3 }, dir: [{ sym: 'SPY', ema: 'moon' }], err: 'a<b' }, ZZ: {} } });
  const j = JSON.stringify(v); assert.ok(!/SECRET|<|hack|moon|ZZ/.test(j), j); assert.equal(v.mk.KR.top.length, 1); assert.equal(v.mk.KR.at, 0); assert.deepEqual(v.mk.KR.fail, { gap: 2 });
  for (const x of [v.mk.KR, { ...v.mk.KR, at: T }, null]) assert.ok(!/NaN|undefined|null/.test(C.yjcCardHtml(x, 'KR', { esc: s => String(s), hm: () => '10:00' })));
});

test('🔎 지킴: 스캐너는 지표 파일만 가져옴 · 주문·토스 부르기 없음 · sw.js 목록에 있음', () => {
  const src = read('app/js/yjsscan.js'); assert.deepEqual([...src.matchAll(/from '([^']+)'/g)].map(x => x[1]), ['./yjsind.js']);
  for (const re of [/\bfetch\b/, /tossRun|__ptToss/, /setTimeout|setInterval/, /['"`](order|plan|cancelOwn|krOrder|yjOrder)['"`]/, /placeOrder|submitOrder/]) assert.equal(re.test(src), false, String(re));
  const sw = read('app/sw.js'); assert.ok(sw.includes("'js/yjsscan.js'") && sw.includes("'js/yjsind.js'"));
});
