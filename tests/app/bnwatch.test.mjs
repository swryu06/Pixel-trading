// 🌍 v228.89 바이낸스 선행 카드: 서버가 시세를 받아도 폰(서버 보기)엔 '아직 시세를 안 받았어요' 만 보이던 것
//  원인: stSlice 가 engine.wideNow(감시 상태)를 폰으로 안 보냄 → 폰 카드는 멈춰 있는 폰 엔진의 wideNow(없음)를 읽음
//  고침: stSlice wn (감시 개수 · 마지막 시세 시각 · 받은 코인 수 · 실패 이유) → viewer st.wnView → 카드
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage ||= { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const J = await import('../../app/js/journal.js');
const B = await import('../../app/js/binance.js');
const H = await import('../../app/js/srvhost.js');
const W = await import('../../app/js/upgate.js');
const { roundTripPct } = await import('../../app/js/risk.js');
const { _resetLinks } = await import('../../app/js/links.js');
const M = s => `KRW-${s}`;

async function engine() {
  const { Engine } = await import('../../app/js/engine.js');
  const logs = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'log' ? (a, t) => logs.push(t) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, relayIP: '' });
  e.st.positions = []; e.st.watch = { at: Date.now(), coins: [{ m: M('ETH') }, { m: M('XRP') }] }; e.st.day = { ...(e.st.day || {}) };
  e.api = { ticker: async ms => [].concat(ms).map(m => ({ market: m, trade_price: m === 'KRW-BTC' ? 1e8 : 1000 })) };
  e.equity = () => 0;
  return { e, logs };
}
const bnOk = () => async u => {
  assert.ok(String(u).startsWith('https://api.binance.com/'), u);
  const q = new URL(u).searchParams.get('symbols');
  if (!q) return { ok: true, json: async () => ['BTCUSDT', 'ETHUSDT', 'XRPUSDT'].map(symbol => ({ symbol, price: '1' })) };
  return { ok: true, json: async () => JSON.parse(q).map(s => ({ symbol: s, price: s === 'BTCUSDT' ? '70000' : '2' })) };
};
// 폰 카드 (main.js wideLine 그대로 · 서버 보기)
const main = readFileSync(new URL('../../app/js/main.js', import.meta.url), 'utf8');
const fn = name => { const i = main.indexOf(`function ${name}(`), j = main.indexOf('\nfunction ', i + 10); return main.slice(i, j); };
const card = (eng, srv, now) => new Function('engine', 'roundTripPct', 'upGateStats', 'wideOff', 'wideOffWhy', 'WIDE', 'esc', 'J', 'S', 'bnStat', 'bnLine', 'Date', `${fn('wideLine')}\nreturn wideLine;`)(eng, roundTripPct, W.upGateStats, W.wideOff, W.wideOffWhy, W.WIDE, s => String(s ?? ''), J, { ...S, srvView: () => srv }, B.bnStat, B.bnLine, now == null ? Date : { now: () => now } /* 카드의 '지금' = 시험 시각 */)('binance');
const phone = st => ({ cfg: { feePct: 0.04, slippagePct: 0.05 }, st, wideNow: undefined }); // 폰 엔진은 멈춰 있음 (wideNow 없음)

test('🌍 서버가 바이낸스 시세를 받으면 폰 카드에 마지막 시각 · 코인 수 (예전: 아직 안 받았어요)', async () => {
  B._resetBinance(); _resetLinks(); S.save('upGate', []); S.save('wideOff', {});
  const { e } = await engine(), now = Date.parse('2026-12-27T03:00:05Z');
  globalThis.fetch = bnOk();
  assert.equal(await e.binancePoll(now, false), 3, '서버 엔진(headless)은 바이낸스 시세를 받음');
  assert.equal(e.wideNow.binance.n, 3);
  const sl = H.stSlice(e, { now, trades: [] });
  assert.ok(sl.wn, 'stSlice 에 wn 이 있어야 함 (예전엔 없음 → 폰은 기본 글만)');
  assert.deepEqual(sl.wn.bs, { ok: now, n: 3, fail: 0, err: '', until: 0 });
  assert.equal(sl.wn.binance.n, 3);
  assert.ok(JSON.stringify(sl.wn).length < 400, `wn ${JSON.stringify(sl.wn).length}바이트`);
  // 예전(고치기 전) 폰: wnView 없음 → 기본 글
  assert.match(card(phone({}), true), /아직 시세를 안 받았어요/);
  // 서버 → 폰 (JSON 으로 오감) → viewer
  const VW = await import('../../app/js/viewer.js');
  const ph = { cfg: { relayIP: '1.2.3.4', relayKey: 'k'.repeat(20), mode: 'dry', feePct: 0.04, slippagePct: 0.05 }, st: { positions: [], day: {}, watch: { coins: [] } }, prices: {}, timer: null, stop() {}, start() {}, reload() {} };
  const v = VW.makeViewer({ engine: ph, ui: {}, doc: null, ls: globalThis.localStorage, dev: 'bn-1', fetchImpl: async () => ({ ok: false, status: 404, text: async () => '{}' }), setI: () => 0, setT: () => 0, LP: null, toast: () => {}, tgMute: () => {}, pushLog: () => {}, confirm: () => true, lastRes: () => null });
  v.V.on = true;
  v.frame({ t: 'st', q: 1, d: JSON.parse(JSON.stringify({ wn: sl.wn })) });
  assert.equal(ph.st.wnView.wide.binance.n, 3);
  const h = card({ ...ph, wideNow: undefined }, true);
  assert.doesNotMatch(h, /아직 시세를 안 받았어요/);
  assert.match(h, /📡 감시 3개/);
  assert.match(h, /🌍 서버가 마지막 시세 12:00:05 · 코인 3개/);
  // 폰 혼자(서버 보기 아님)면 폰 엔진 값 · 폰이 받은 기록
  assert.match(card({ cfg: ph.cfg, st: {}, wideNow: e.wideNow }, false), /🌍 마지막 시세 12:00:05 · 코인 3개/);
});

test('🌍 서버가 바이낸스에 못 닿으면 실패 이유를 카드에 (서버 쪽 node fetch 오류 · 451)', async () => {
  B._resetBinance(); _resetLinks();
  const { e } = await engine(); let now = Date.parse('2026-12-27T03:10:00Z');
  // 기호 목록부터 못 받음 (서버 망에서 막힘: node 는 'fetch failed' + cause)
  globalThis.fetch = async () => { throw Object.assign(new TypeError('fetch failed'), { cause: Object.assign(new Error('getaddrinfo ENOTFOUND api.binance.com'), { code: 'ENOTFOUND' }) }); };
  await assert.rejects(e.binancePoll(now, false), /연결 못 함/);
  let sl = H.stSlice(e, { now, trades: [] });
  assert.equal(sl.wn.binance, undefined, '목록 전에 실패 → 감시 개수 없음');
  assert.match(sl.wn.bs.err, /연결 못 함 · fetch failed \(ENOTFOUND\)/);
  const ph = { cfg: { feePct: 0.04, slippagePct: 0.05 }, st: { wnView: B.wnIn(JSON.parse(JSON.stringify(sl.wn))) }, wideNow: undefined };
  let h = card(ph, true, now);
  assert.match(h, /🌍 서버가 바이낸스에 못 닿음: 연결 못 함 · fetch failed \(ENOTFOUND\) \(12:10:00\) · \d+분 쉬고 다시 · 시세 받은 적 없음/);
  assert.match(h, /감시 목록을 아직 못 만들었어요/); assert.doesNotMatch(h, /아직 시세를 안 받았어요/);
  // 거절 (예: 지역 막힘 451) → 긴 쉼 · 이유 그대로
  B._resetBinance(); _resetLinks(); now += 60e3;
  globalThis.fetch = async () => ({ ok: false, status: 451, headers: { get: () => null }, json: async () => ({}) });
  await assert.rejects(e.binancePoll(now, false));
  sl = H.stSlice(e, { now, trades: [] });
  h = card({ ...ph, st: { wnView: B.wnIn(sl.wn) } }, true, now);
  assert.match(h, /서버가 바이낸스에 못 닿음: 거래소 응답 오류 \(HTTP 451\)/);
  assert.equal(sl.wn.bs.until - now, 600e3, '거절은 10분 쉼'); assert.match(h, /분 쉬고 다시/);
  // 다시 받으면 실패 줄 사라짐
  B._resetBinance(); _resetLinks(); now += 60e3; globalThis.fetch = bnOk(); e.bn = null;
  assert.equal(await e.binancePoll(now, false), 3);
  h = card({ ...ph, st: { wnView: B.wnIn(H.stSlice(e, { now, trades: [] }).wn) } }, true, now);
  assert.doesNotMatch(h, /못 닿음/); assert.match(h, /코인 3개/);
});

test('🌍 넓힌 감시·김프(soft) 실패는 원래 감시 기록을 안 건드림 · wnIn 은 이상한 값을 걸러냄', async () => {
  B._resetBinance(); _resetLinks();
  const now = 1_800_000_000_000;
  globalThis.fetch = async () => ({ ok: false, status: 500, headers: { get: () => null }, json: async () => ({}) });
  await assert.rejects(B.bnAll({ now }));
  assert.deepEqual(B.bnStat(), { ok: 0, n: 0, fail: 0, err: '', until: 0 });
  assert.equal(B.wnIn(null), undefined); assert.equal(B.wnIn([1]), undefined);
  const x = B.wnIn({ binance: { n: '7', k: -1, lim: 'x', on: 1, at: 5 }, bs: { ok: 1, n: 1e9, err: '<b>' + 'a'.repeat(200) + ' https://api.binance.com/x', fail: 2 } });
  assert.deepEqual(x.wide.binance, { n: 7, k: 0, lim: null, on: true, at: 5 });
  assert.equal(x.bs.n, 9999); assert.ok(x.bs.err.length <= 80); assert.doesNotMatch(x.bs.err, /https/);
  assert.equal(B.bnLine(null), ''); assert.equal(B.bnLine({ ok: 0, fail: 0 }), '');
  // 카드는 esc 로 감쌈 · 서버 slice · viewer 에 한 줄씩
  assert.match(main, /bnLine\(sv \? vw\?\.bs : bnStat\(\), Date\.now\(\), sv\)/); assert.match(main, /\$\{esc\(bl\)\}/);
  assert.match(readFileSync(new URL('../../app/js/viewer.js', import.meta.url), 'utf8'), /st\.wnView = wnIn\(M\.wn\);/);
  assert.match(readFileSync(new URL('../../app/js/srvhost.js', import.meta.url), 'utf8'), /wn: \(\(\) => \{ try \{ return wnOut\(engine\); \}/);
});

test('🌍 main.js · viewer.js · srvhost.js 가져온 이름이 겹치지 않음 (겹치면 앱이 안 열림)', () => {
  for (const f of ['main.js', 'viewer.js', 'srvhost.js']) {
    const src = readFileSync(new URL(`../../app/js/${f}`, import.meta.url), 'utf8'), seen = new Map();
    for (const m of src.matchAll(/^import \{([^}]*)\} from '([^']+)'/gm)) for (const raw of m[1].split(',')) {
      const name = raw.trim().split(/\s+as\s+/).pop().trim(); if (!name) continue;
      assert.ok(!seen.has(name), `${f}: ${name} (${seen.get(name)} · ${m[2]})`); seen.set(name, m[2]);
    }
  }
});
