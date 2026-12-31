// 🧪 v228.228 실험실 탭 (보기·연습만)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const R = await import('../../app/js/zlabrec.js'), Z = await import('../../app/js/zlab.js'), S = await import('../../app/js/store.js'), T = await import('../../app/js/techlanes.js'), M = await import('../../app/js/mtf.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const D0 = Date.UTC(2026, 0, 5, 3), DAY = 864e5, st0 = () => ({ s: {}, seen: [], hl: {}, bt: {}, p20: {} });
const row = (o = {}) => ({ i: 'stoch', v: 'B', s: 1, p: 0, f: 1, a: D0, m: 'BTC', d: 0.5, ...o });
const note = (o = {}) => ({ id: 'a' + Math.random(), m: 'BTC', a: D0, c: D0 + 6e5, d: -0.4, ex: -0.32, kr: -40, sl: 0.4, tg: 0.5, w: 'stop', x: 0.1, h: 10, ph: null, ...o });

test('누적: 연습 줄만 · 같은 줄은 한 번 · 기록에서 밀려나도 누적은 남음', () => {
  const a = R.zlAcc(st0(), [row(), row({ m: 'ETH', d: -0.25 }), row({ s: 0, m: 'X1' }), row({ p: 1, m: 'X2' }), row({ k: 1, m: 'X3' }), row({ f: 0, m: 'X4' }), row({ d: undefined, m: 'X5' })]);
  assert.equal(a.ch, 2); const s = R.zlStat(a.st.s['stoch|B']); assert.equal(s.n, 2); assert.equal(s.win, 0.5); assert.equal(s.rr, 2); assert.equal(+s.per.toFixed(1), 12.5);
  assert.equal(R.zlAcc(a.st, [row(), row({ m: 'ETH', d: -0.25 })]).ch, 0); const b = R.zlAcc(a.st, [row({ m: 'SOL', a: D0 + DAY })]); assert.equal(R.zlStat(b.st.s['stoch|B']).n, 3); assert.equal(b.st.seen.length, 1);
});
test('체크리스트: 5개 다 통과해야 제안 가능 · 기록 없으면 통과 아님 · 오류 없는 날 이어 세기', () => {
  const d = {}; for (let i = 0; i < 8; i++) d[R.zDay(D0 + i * DAY)] = [15, 10, 5, 2]; const s = R.zlStat({ d, t0: D0 });
  assert.equal(R.zlCheck(s, { clean: 7, fee: 0.01, small: 0.05 }).ok, true); assert.equal(R.zlCheck(s, { clean: 7, fee: null, small: 0.05 }).ok, false); assert.equal(R.zlCheck(s, { clean: 6, fee: 0.01, small: 0.05 }).ok, false); assert.equal(R.zlCheck(s, { clean: 7, fee: 0.04, small: 0.05 }).ok, false); assert.equal(R.zlCheck(s, { clean: 7, fee: 0.01, small: 0.2 }).ok, false);
  const hl = {}; for (let i = 0; i < 5; i++) hl[R.zDay(D0 - i * DAY)] = [1, i === 3 ? 1 : 0]; assert.equal(R.zlClean(hl, D0), 3);
  assert.ok(Math.abs(R.zlFee(Array.from({ length: 12 }, () => note()), { feePct: 0.04 })) < 1e-9); assert.equal(R.zlFee([note()]), null);
});
test('4모드: 위에서부터 하나만 · 배수 순서 · 5,000원 미만은 못 산 것 · 한도 넘지 않음', () => {
  const t = (i, d, o = {}) => ({ a: D0 + i * 6e5, c: D0 + i * 6e5 + 3e5, d, krw: 10000, up: 1, vr: 1, ...o });
  const W = [t(0, 1), t(1, 1), t(2, 1), t(3, 1), t(4, -1), t(5, 1)];
  assert.equal(R.zlMode(W, 'am').pnl, 80 + 100 + 125 + 150 - 150 + 80); assert.equal(R.zlMode(W, 'ot').pnl, 70 + 120 + 100 + 150 - 70 + 70); assert.equal(R.zlMode(W, 'am', { cap: 10000 }).pnl, 80 + 100 + 100 + 100 - 100 + 80);
  assert.equal(R.zlMode(W.map(x => ({ ...x, krw: 6500 })), 'osc').small, 6); assert.deepEqual(R.zlMode(W, 'auto').use, { fix: 6 }); assert.deepEqual(R.zlMode(W.map(x => ({ ...x, vr: 0.5 })), 'auto').use, { osc: 6 });
  const up = Array.from({ length: 17 }, (_, i) => t(i, 0.5)); assert.deepEqual(R.zlMode(up, 'auto').use, { fix: 15, am: 2 }); assert.deepEqual(R.zlMode(up.map(x => ({ ...x, vr: 1.5 })), 'auto').use, { fix: 15, ot: 2 }); assert.deepEqual(R.zlMode(up.map(x => ({ ...x, d: -0.5 })), 'auto').use, { fix: 15, osc: 2 });
});
test('BTC 흐름: 살 때 이미 끝난 1시간봉만 · 봉 모자라거나 오래되면 없음', () => {
  const b = Array.from({ length: 160 }, (_, i) => ({ at: D0 + i * 3600e3, o: 1, h: (100 + i) * 1.01, l: 100 + i, c: 100 + i, v: 1 })), t = D0 + 160 * 3600e3;
  assert.equal(R.btcAt(b, t)[0], 1); assert.deepEqual(R.btcAt([...b, { at: t, h: 1, l: 0.1, c: 0.1 }], t + 1000), R.btcAt(b, t + 1000), '진행 중 봉 안 씀'); assert.equal(R.btcAt(b.slice(0, 50), D0 + 50 * 3600e3), null); assert.equal(R.btcAt(b, t + 5 * 3600e3), null);
});
test('되살린 연습 6개: 목표 100% 는 낮게 셈 · 제외 규칙은 안 산 것으로 · 20분 값 없으면 성적 없음', () => {
  const n = [note({ id: '1' }), note({ id: '2', w: 'target', d: 0.3, x: 0.38, ph: 0.6, tg: 0.5 }), note({ id: '3', w: 'target', d: 0.3, x: 0.38, ph: 0.4 }), note({ id: '4', w: 'time', d: 0.1, tg: 0.9, x: 0.2, ph: 1.5, h: 40 })].map((x, i) => ({ ...x, c: D0 + i * 6e5 }));
  const p = R.pxCalc('tg100', n, {}); assert.equal(p.alt.n, 4); assert.ok(Math.abs(p.alt.per - (-0.4 + 0.42 + 0 + 0.1) / 4 * 100) < 1e-6);
  assert.equal(R.pxCalc('min06', n, {}).skip, 3); assert.equal(R.pxCalc('rr12', n, {}).skip, 0); assert.equal(R.pxCalc('ts20', n, {}).base.n, 0); assert.ok(Math.abs(R.pxCalc('ts20', n, { p20: { 4: -0.1 } }).alt.per - (-0.4 + 0.3 + 0.3 - 0.18) / 4 * 100) < 1e-6); assert.equal(R.pxCalc('min06', n, { from: D0 + 9e8 }).base.n, 0);
});
test('무덤: 되살리기는 연습 값만 (자동·실전 절대 안 나옴) · 금지·보류는 못 되살림', () => {
  for (const id of Z.GRAVE.map(g => g.id)) for (const on of [true, false]) for (const c of [{ inspectPanel: 'off', inspRule: 'auto', inspGray: 'auto' }, { inspectPanel: 'shadow', inspRule: 'auto', inspGray: 'off' }, { inspectPanel: 'auto' }, {}]) { const p = Z.gravePatch(id, on, c); if (p) assert.ok(Object.values(p).every(v => v === 'shadow' || v === 'off'), id); }
  assert.deepEqual(Z.gravePatch('inspRule', true, { inspectPanel: 'off', inspRule: 'auto', inspGray: 'auto' }), { inspectPanel: 'shadow', inspRule: 'shadow', inspGray: 'off' }); assert.equal(Z.gravePatch('protRel', true, {}), null); assert.equal(Z.gravePatch('aceCode', true, {}), null);
  assert.match(read('app/js/desk.js'), /inspectPanel !== 'shadow' && this\.deskS\(\)\.dn\?\.live/); assert.match(read('app/js/main.js'), /v !== 'shadow' && v !== 'off'\)\) return \{ ok: false/);
});
test('순위: 1만원당 평균 순 · 10번 미만은 밖 · 끈 신호는 연습 기록만', () => {
  const tr = (via, pct, n) => Array.from({ length: n }, () => ({ mode: 'live', via, pct })), acc = R.zlAcc(st0(), Array.from({ length: 12 }, (_, i) => row({ m: 'C' + i, d: 0.2 }))).st;
  const r = Z.zlRank({ trades: [...tr('tk:st', 0.1, 10), ...tr('hunt', 5, 3), ...tr('tk:stoch', -9, 20), { mode: 'dry', via: 'desk', pct: 9 }], acc, cfg: { tkOffSig: 'on' }, deskLog: { trows: Array.from({ length: 11 }, () => ({ id: 'of', net: -0.3 })) } });
  assert.deepEqual(r.rank.map(x => [x.id, x.live]), [['stoch', false], ['st', true], ['v:of', false]]); assert.deepEqual(r.few.map(x => x.id), ['hunt']); assert.match(Z.rankHtml(r), /🏆 순위표/);
});
test('기록기: 엔진 옆에서 읽기만 · 보기만 창이면 안 씀 · 터져도 매매 틱 그대로 · 화면은 빈 기록에도 그려짐', async () => {
  mem.clear(); R.zlReset(); M.mtReset(); const now = Date.now();
  S.save(T.TK.logKey, [T.rowPack(row({ a: now - 36e5 }))]); S.save('yjlLog', [note({ id: 'n1', a: now - 36e5, c: now - 30e5 })]);
  const eng = { st: { positions: [{ id: 'p', market: 'KRW-BTC', entry: 100, openedAt: now - 20 * 60e3 - 5e3 }] }, prices: { 'KRW-BTC': 101 }, api: { candles: async () => { throw new Error('x'); } } }, frz = JSON.stringify(eng.st);
  assert.equal(await R.zlTick({ ...eng, roOn: true }, now), false); assert.equal(mem.has('pt.zlabSt'), false);
  assert.equal(await R.zlTick(eng, now), true); const z = R.zlLoad(); assert.equal(R.zlStat(z.s['stoch|B']).n, 1); assert.equal(z.p20.p, 1); assert.deepEqual(z.hl[R.zDay(now)], [1, 0]); assert.equal(JSON.stringify(eng.st), frz);
  class E { tick() { return 7; } } R.zlInstall(E); R.zlInstall(E); assert.equal(new E().tick(), 7);
  assert.match(Z.zlabHtml(Z.zlabModel({ cfg: S.settings() })), /실험칸/); mem.clear(); const m = Z.zlabModel({ cfg: { ...S.settings(), inspectPanel: 'off' } }); assert.match(Z.zlabHtml(m, 'grave'), /되살리기/); assert.doesNotMatch(Z.zlabHtml(m, 'grave').split('물타기')[1].split('zx')[0], /data-zl="revive"/);
});
test('붙임: 탭·파일 목록·설치 · 실험실 파일은 주문 기능을 안 부름', () => {
  assert.match(read('app/index.html'), /data-tab="lab"[^>]*>🧪/); assert.match(read('app/js/simpass.js'), /zlabrec\.js/); for (const f of ['zlab', 'zlabrec', 'zlabart']) { assert.match(read('app/sw.js'), new RegExp(`js/${f}\\.js`)); assert.doesNotMatch(read(`app/js/${f}.js`), /\.buy\(|\.sell\(|\.close\(|codeBuy|broker|\.order|LLM\b/); }
});
