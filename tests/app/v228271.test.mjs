// v228.271 🎯 새 확신 점수 (기록만)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), V = await import('../../app/js/confscore.js'), Z = await import('../../app/js/zlab.js');
const { Engine } = await import('../../app/js/engine.js'); await new Promise(r => setTimeout(r, 500));
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8'), M = 60e3, iso = t => new Date(t).toISOString(), wipe = () => { mem.clear(); V._csReset(); };
test('점수: 0~100 · 재료가 좋을수록 높음 · 차트 방향이 없거나 재료 하나면 없음', () => {
  assert.equal(V.csScore({ mtf: 3, total: 4, pn: 5, spr: 0 }), 100); assert.equal(V.csScore({ mtf: -3, total: -1, pn: 40, spr: 0.4 }), 0); assert.equal(V.csScore({ mtf: 0, total: 1.5, pn: 22.5, spr: 0.2 }), 50); assert.equal(V.csScore({ total: 4, pn: 5 }), null); assert.equal(V.csScore({ mtf: 3 }), null); assert.equal(V.csScore(), null); assert.equal(V.csScore({ mtf: 3, pn: NaN, total: '4' }), null);
  for (let m = -3; m < 3; m++) assert.ok(V.csScore({ mtf: m, total: 1, pn: 10 }) < V.csScore({ mtf: m + 1, total: 1, pn: 10 })); assert.ok(V.csScore({ mtf: 1, total: 1, pn: 10 }) > V.csScore({ mtf: 1, total: 1, pn: 30 }));
  assert.deepEqual([0, 29, 30, 49, 50, 60, 69, 70, 100].map(V.csBand), [0, 0, 1, 1, 2, 3, 3, 4, 4]);
});
test('채점: 후보는 비용을 뺌 · 산 거래는 모드별 · 나눠 판 것은 하나', () => {
  const c = V.csCand([{ src: 'TEAM', at: iso(1e12), mtf: 3, total: 4, ret: 1 }, { src: 'TEAM', at: iso(1e12), mtf: 3, total: 4, ret: null }, { src: 'ACE', mtf: 3, total: 4, ret: 1 }], 0.18); assert.equal(c.length, 1); assert.ok(Math.abs(c[0].y - 0.82) < 1e-9);
  const r = V.csReal([{ id: 'a', s: 80, at: 1, v: 'tk:st' }, { id: 'b', s: 10, at: 2, v: 'meet' }], [{ pid: 'a', pct: 1, mode: 'live' }, { pid: 'a', pct: 0, mode: 'live' }, { pid: 'b', pct: 1, mode: 'dry' }, { pct: 9, mode: 'live' }], 'live'); assert.deepEqual(r, [{ t: 1, s: 80, yj: true, y: 0.5 }]);
  const b = V.csBands(r)[4]; assert.deepEqual([b.n, b.win, b.won], [1, 100, 50]);
});
test('판단: 모자라면 기다림 · 앞뒤 절반 모두 나아야 갈림 · 남는지 따로', () => {
  const mk = (n, f) => Array.from({ length: n }, (_, i) => f(i)), L = (hi1, hi2, lo) => [...mk(60, i => ({ t: i, s: 80, y: i < 30 ? hi1 : hi2 })), ...mk(60, i => ({ t: i, s: 20, y: lo }))];
  assert.equal(V.csJudge(L(1, 1, 0).slice(0, 70)).st, 'wait'); assert.deepEqual(V.csJudge(L(1, 1, 0)), { st: 'yes', n: 60, plus: true }); assert.equal(V.csJudge(L(-1, 5, 0)).st, 'no', '한쪽 절반만 좋으면 아님'); assert.deepEqual(V.csJudge(L(-0.1, -0.1, -1)), { st: 'yes', n: 60, plus: false });
});
const kst = t => new Date(t + 9 * 3600e3).toISOString().slice(0, 19), api = (o = {}) => { const A = { n: 0, candles: async (m, u, c, to) => { A.n++; if (o.err) throw new Error('끊김'); const end = to ? Date.parse(to) : Date.now(), b = Math.floor((end - 1) / (u * M)) * u * M; return Array.from({ length: c }, (_, i) => { const t = b - i * u * M, p = 100 + t / 36e5 % 1000 * 0.05 + Math.sin(t / 7e5) * 0.1; return { candle_date_time_kst: kst(t), opening_price: p, high_price: p * 1.001, low_price: p * 0.999, trade_price: p, candle_acc_trade_volume: 1, candle_acc_trade_price: 1e6 }; }); } }; return A; };
const eng = (pos, a = api(), cfg = {}) => ({ cfg: { ...S.DEFAULT_SETTINGS, swingC: 'off', mode: 'live', ...cfg }, st: { positions: pos }, api: a });
test('적기: 점수판 재료가 있으면 요청 0 · 없으면 봉으로 · 한 번만 · 오래된 보유·끔·보기 전용은 안 적음', async () => {
  const now = Date.now(), p = { id: 'p1', market: 'KRW-A', via: 'tk:st', openedAt: now - 20e3 }; wipe(); S.save('preds', [{ src: 'TEAM', at: iso(now - 5 * M), market: 'KRW-A', mtf: 3, total: 4, pn: 5, rk: { spread: 0 } }]);
  let e = eng([p]); await V.csTick(e, now); await V.csTick(e, now); assert.deepEqual(V.csBook().rows, [{ id: 'p1', at: p.openedAt, m: 'KRW-A', v: 'tk:st', s: 100, k: 'b' }]); assert.equal(e.api.n, 0);
  wipe(); e = eng([{ ...p, market: 'KRW-B', id: 'p2' }]); await V.csTick(e, now); const r = V.csBook().rows[0]; assert.equal(r?.k, 'c'); assert.ok(r.s >= 0 && r.s <= 100); assert.ok(e.api.n > 0);
  for (const x of [eng([{ ...p, openedAt: now - 10 * M }]), eng([p], api(), { confScore: 'off' }), { ...eng([p]), roOn: 1 }]) { wipe(); await V.csTick(x, now); assert.equal(V.csBook().rows.length, 0); assert.equal(x.api.n, 0); }
  wipe(); e = eng([{ ...p, id: 'p3', market: 'KRW-C' }], api({ err: 1 })); for (let i = 0; i < 6; i++) await V.csTick(e, now); assert.equal(V.csBook().rows.length, 0); assert.ok(e.api.n <= 3, '끊기면 3번까지만');
});
test('기록만: 매수·금액을 정하는 파일은 이 점수를 안 읽음 · 보유를 안 바꿈', async () => {
  const use = readdirSync(new URL('../../app/js/', import.meta.url)).filter(f => f.endsWith('.js') && f !== 'confscore.js' && /confscore\.js'/.test(read('app/js/' + f).replace(/\/\/.*$/gm, ''))); assert.deepEqual(use.sort(), ['meetline.js', 'simpass.js', 'zlab.js'] /* 📏 v228.275 기록·집계만 */);
  const src = read('app/js/confscore.js').replace(/\/\/.*$/gm, ''); assert.doesNotMatch(src, /broker|approve|\.buy\(|\.sell\(|size_multiplier|\.krw|llm/);
  const now = Date.now(), p = { id: 'z', market: 'KRW-Z', via: 'meet', openedAt: now - 1e3, qty: 1, stop: 9 }, k = JSON.stringify(p); wipe(); await V.csTick(eng([p]), now); assert.equal(JSON.stringify(p), k);
  class X { tick() { return 5; } } V.csInstall(X); V.csInstall(X); const x = new X(); x.cfg = {}; x.st = {}; assert.equal(x.tick(), 5); assert.equal(Engine.prototype.__csIn, 1);
});
test('카드 · 연결', () => {
  wipe(); const cfg = { ...S.DEFAULT_SETTINGS, swingC: 'off', mode: 'live' }, h0 = V.csCard(cfg); assert.match(h0, /다음 매수부터 모아요/); wipe(); S.save('preds', [{ src: 'TEAM', at: iso(Date.now() - 2 * 3600e3), market: 'KRW-A', mtf: 3, total: 4, pn: 5, ret: 1 }]); const h = V.csCard(cfg); assert.match(h, /70~100<\/td><td>1<\/td><td>100%/); for (const t of [h0, h]) assert.doesNotMatch(t, /undefined|NaN|null/); assert.match(V.csCard({ ...cfg, confScore: 'off' }), /꺼 두었어요/);
  assert.match(Z.zlabHtml(Z.zlabModel({ cfg, trades: [] })), /새 확신 점수/); assert.equal(S.DEFAULT_SETTINGS.confScore, 'shadow');
  for (const [f, r] of [['app/index.html', /<select name="confScore"><option value="shadow">/], ['app/js/main.js', /c\.confScore = f\.elements\.confScore/], ['app/js/settingsui.js', /confScore: \['proof'/], ['app/js/proofboard.js', /'confScore'/], ['app/js/backup.js', /'confScoreLog'/], ['app/sw.js', /js\/confscore\.js/], ['app/js/simpass.js', /csInstall\(Engine\)/]]) assert.match(read(f), r, f);
});
