// v228.269 🎚 레버리지 실험 (실험실만 · 기록만)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const S = await import('../../app/js/store.js'), V = await import('../../app/js/levlab.js'), Bh = await import('../../app/js/bithumb.js'), Z = await import('../../app/js/zlab.js');
const { Engine } = await import('../../app/js/engine.js'); await new Promise(r => setTimeout(r, 400));
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8'), M = 60e3, T0 = Math.floor(Date.now() / 3600e3) * 3600e3 - 6 * 3600e3 + 5 * M, near = (a, b) => assert.ok(Math.abs(a - b) < 0.011, `${a} ≠ ${b}`);
const B = (...c) => c.map(([o, h, l, k], i) => [T0 + i * M, o, h, l, k]);
test('리스크팀 배율: 위험 개수 · 태오 · 서진 상한 · 뉴스·과열 · 5배를 안 넘음', () => {
  const p = o => V.lvPick({ sp: 0.5, ...o }).L; assert.equal(p({}), 3); assert.equal(p({ mh: { n: 0, u: 1 } }), 5); assert.equal(p({ mh: { n: 1 } }), 2); assert.equal(p({ mh: { n: 2 } }), 1); assert.equal(p({ mh: { n: 5, u: 1 } }), 1); assert.equal(p({ warn: true }), 1);
  assert.equal(p({ sp: 2 }), 2); assert.equal(p({ sp: 1.1, mh: { n: 0, u: 1 } }), 4); assert.equal(p({ sp: 9 }), 1); assert.equal(p({ mh: { n: 0, u: 1 }, nw: true }), 2); assert.equal(p({ fund: 0.06 }), 2); assert.equal(p({ fund: 0.01 }), 3);
  for (let sp = 0.1; sp < 15; sp += 0.3) for (const n of [0, 1, 2]) for (const u of [0, 1]) { const L = p({ sp, mh: { n, u } }); assert.ok(L >= 1 && L <= 5); if (L > 1) assert.ok(L * (sp + 0.14) <= 5.001, `${sp} ${L}`); }
});
test('계산: 배율 × (움직임 − 수수료 − 미끄러짐 − 펀딩) · 강제청산은 −100', () => {
  near(V.lvPct({ g: 1, lo: 0, fd: 0 }, 1, 0.05), 0.86); near(V.lvPct({ g: 1, lo: 0, fd: 0.01 }, 10, 0.05), 8.5); near(V.lvPct({ g: -1, lo: -1 }, 3, 0.05), -3.42);
  assert.equal(V.lvPct({ g: 2, lo: -9.5, fd: 0 }, 10, 0.05), -100, '올라서 끝나도 중간에 청산'); near(V.lvPct({ g: 2, lo: -9.5, fd: 0 }, 5, 0.05), 9.3); assert.equal(V.lvPct({ g: -60, lo: -5, fd: 0 }, 3, 0.05), -100, '증거금보다 더 잃지 않음');
});
test('진짜 산 때·판 때 · 회의 규칙(손절 먼저 · 갭 손절 · 목표 · 시간)', () => {
  const b = B([100, 101, 99, 100], [100, 101, 95, 99], [99, 103, 98, 102], [102, 102, 90, 91]); const r = V.lvReal(b, T0 + 5e3, T0 + 2 * M + 30e3); near(r.g, 2); near(r.lo, -5); assert.equal(V.lvReal(b, T0 - M, T0 + M), null);
  const o = { sp: 1, tg: 2, mx: 30 }; near(V.lvRule(B([100, 100, 100, 100], [100, 103, 98, 100]), T0, o).g, -1); near(V.lvRule(B([100, 100, 100, 100], [97, 98, 96, 97]), T0, o).g, -3); near(V.lvRule(B([100, 100, 90, 100], [100, 102.5, 99.5, 102]), T0, o).g, 2);
  const t = V.lvRule(B([100, 100, 100, 100], ...Array.from({ length: 40 }, () => [100, 100.4, 99.6, 100.3])), T0, o); near(t.g, 0.3); assert.equal((t.b - t.a) / M, 30); assert.equal(V.lvRule(B([100, 100, 100, 100]), T0, o), null);
});
const res = o => ({ market: 'KRW-AAA', name: '에이', decision: 'BUY', pick: { ticker: { price: 1450 } }, plan: { stop_price: 1435.5, target_price: 1479 }, ai: { mh: { n: 0, u: 1, t: 'x' } }, ...o });
test('적기: 회의 매수만 · 거절·유진·하준·끔·겹침·더 사기는 안 적음', () => {
  const E = (cfg = {}, pos = []) => ({ cfg: { swingC: 'off', mode: 'live', ...cfg }, st: { positions: pos } }), n = (e, r, out) => { mem.clear(); V.lvNote(e, r, out, T0); return V.lvBook().rows; };
  const a = n(E(), res(), 'buy'); assert.equal(a.length, 1); assert.deepEqual([a[0].L, a[0].sp, a[0].tg, a[0].md], [4, 1, 2, 'live']); assert.match(a[0].w, /태오 동의 5배 · 서진/); assert.equal(n(E(), res(), undefined).length, 1);
  for (const x of ['block', 'conf', 'size', 'wait']) assert.equal(n(E(), res(), x).length, 0, x); for (const via of ['tk:st', 'desk', 'hunt']) assert.equal(n(E(), res({ via }), 'buy').length, 0, via); assert.equal(n(E({ levLab: 'off' }), res(), 'buy').length, 0);
  assert.equal(n(E({}, [{ market: 'KRW-AAA', via: 'meet', entry: 1450, stop: 1440, target: 1470, openedAt: T0 - 60e3 }]), res(), 'buy').length, 0); const q = n(E({}, [{ market: 'KRW-AAA', via: 'meet', entry: 1450, stop: 1442.75, target: 1464.5, openedAt: T0 + 3e3 }]), res(), 'buy')[0]; assert.equal(q.sp, 0.5); assert.equal(q.L, 5);
  mem.clear(); V.lvNote(E(), res(), 'buy', T0); V.lvNote(E(), res(), 'buy', T0 + M); assert.equal(V.lvBook().rows.length, 1);
});
const net = (o = {}) => { const calls = []; globalThis.fetch = async u => { u = String(u); calls.push(u); const q = new URL(u).searchParams, J = (b, s = 200) => ({ ok: s === 200, status: s, json: async () => b }); if (!/^https:\/\/fapi\.binance\.com\/fapi\/v1\//.test(u)) throw new Error('모르는 주소 ' + u);
  if (/klines/.test(u)) { if (o.st) return J({}, o.st); const a = +q.get('startTime'), b = +q.get('endTime'), L = []; for (let t = a; t <= b; t += M) { const k = (t - T0) / M, c = (o.px || 1) * (1 + Math.max(0, k) * 0.001); L.push([t, c, c, c, c].map((v, i) => (i ? String(v) : v))); } return J(L); } if (/fundingRate/.test(u)) return J([{ fundingRate: '0.0001' }]); if (/premiumIndex/.test(u)) return J(Array.from({ length: 25 }, (_, i) => ({ symbol: i ? `X${i}USDT` : 'AAAUSDT' }))); return J([]); }; return calls; };
const eng = (pos = []) => ({ cfg: { swingC: 'off', mode: 'live' }, st: { positions: pos } });
test('끝내기: 진짜 거래는 산 때·판 때로 · 펀딩은 정각을 지날 때만 · 빗썸 성적도 같이', async () => {
  mem.clear(); Bh._resetFutTab(); const calls = net(); V.lvNote(eng(), res(), 'buy', T0); const iso = t => new Date(t).toISOString(); S.save('journal', [{ market: 'KRW-AAA', via: 'meet', mode: 'live', pct: 1.1, why: 'target', opened: iso(T0 + 10e3), at: iso(T0 + 20 * M) }, { market: 'KRW-AAA', via: 'tk:st', mode: 'live', pct: 9, opened: iso(T0 + 5e3), at: iso(T0 + 9 * M) }]);
  await V.lvTick(eng(), Date.now()); const r = V.lvBook().rows[0]; assert.equal(r.kd, 'real', JSON.stringify(r)); near(r.g, 2); assert.equal(r.bt, 1.1); assert.equal(r.fd, 0); assert.equal(r.h, 20); assert.equal(calls.filter(u => /fundingRate/.test(u)).length, 0); const n = calls.length; await V.lvTick(eng(), Date.now()); assert.equal(calls.length, n, '끝난 줄은 다시 안 물음');
  const h = V.lvHtml(V.lvBook(), { mode: 'live' }); assert.match(h, /리스크팀/); assert.match(h, /진짜로 산 1건만: 빗썸/); assert.match(h, /1\/30건/); assert.doesNotMatch(h, /undefined|NaN|null/); assert.match(V.lvHtml(V.lvBook(), { mode: 'dry' }), /다음 회의 매수부터/);
});
test('안 사진 것은 규칙으로 · 들고 있으면 기다림 · 없는 코인·다른 코인·끊김 처리', async () => {
  const go = async (o, e = eng(), k = 1) => { mem.clear(); Bh._resetFutTab(); const c = net(o); V.lvNote(eng(), res(), 'buy', T0); for (let i = 0; i < k; i++) await V.lvTick(e, Date.now()); return [V.lvBook().rows[0], c]; };
  const [a] = await go({}); assert.equal(a.kd, 'rule'); near(a.g, 2); assert.equal(a.bt, undefined);
  const now0 = T0 + 40 * M; mem.clear(); net(); V.lvNote(eng(), res(), 'buy', T0); await V.lvTick(eng([{ market: 'KRW-AAA', via: 'meet', openedAt: T0 }]), now0); assert.equal(V.lvBook().rows[0].g, undefined); await V.lvTick(eng([{ market: 'KRW-AAA', via: 'tk:st', openedAt: T0 }]), now0); assert.ok(V.lvBook().rows[0].g > 0, '유진이 든 것은 상관없음');
  assert.match((await go({ st: 400 }))[0].x, /없는 코인/); assert.match((await go({ px: 50 }))[0].x, /다른 코인/); const f = await go({ st: 500 }, eng(), 4); assert.equal(f[0].x, undefined); assert.equal(f[0].f, 4); assert.match((await go({ st: 500 }, eng(), 7))[0].x, /못 받음/);
  mem.clear(); const c = net(); S.save(V.LV.key, { since: 1, rows: [{ at: T0, m: 'KRW-AAA', n: 'A', md: 'live', px: 1450, sp: 1, tg: 2, mx: 30, L: 3, w: '' }] }); await V.lvTick({ ...eng(), roOn: 1 }, Date.now()); await V.lvTick({ ...eng(), cfg: { levLab: 'off' } }, Date.now()); assert.equal(c.length, 0, '보기 전용·끔이면 안 물음');
});
test('실전과 안 이어짐: 결과·주문·보유를 안 바꿈 · 오류가 나도 회의는 그대로', async () => {
  class X { constructor() { this.cfg = { swingC: 'off', mode: 'live' }; this.st = { positions: [] }; } async propose(r) { this.got = r; return 'buy'; } tick() { return 7; } } V.lvInstall(X); V.lvInstall(X); mem.clear(); const x = new X(), r = res(), k = JSON.stringify(r); assert.equal(await x.propose(r), 'buy'); assert.equal(x.got, r); assert.equal(JSON.stringify(r), k); assert.equal(V.lvBook().rows.length, 1); assert.equal(await x.propose(null), 'buy'); assert.equal(x.tick(), 7);
  const src = read('app/js/levlab.js').replace(/\/\/.*$/gm, ''); assert.doesNotMatch(src, /broker|\.buy\(|\.sell\(|approve|signature|apiKey|secret|\/order|llm/i); assert.equal(Engine.prototype.__lvIn, 1);
});
test('수수료 바꿔 보기 · 연결', () => {
  const b = { rows: [{ at: 1, m: 'KRW-A', n: '<b>', md: 'live', L: 5, w: 'w', g: 0.3, lo: -0.2, fd: 0, kd: 'rule' }] }, h1 = V.lvHtml(b, { mode: 'live' }); assert.equal(V.lvFee('tb'), 'tb'); const h2 = V.lvHtml(b, { mode: 'live' }); assert.notEqual(h1, h2); assert.match(h2, /투빗 수수료/); assert.equal(V.lvFee('zz'), 'tb'); V.lvFee('bn'); assert.doesNotMatch(h1, /<b><\/b>/); assert.match(V.lvHtml(b, { on: false }), /꺼 두었어요/);
  mem.clear(); assert.match(Z.zlabHtml(Z.zlabModel({ cfg: { ...S.DEFAULT_SETTINGS, swingC: 'off' }, trades: [] })), /회의 매수 레버리지/); assert.equal(S.DEFAULT_SETTINGS.levLab, 'on');
  for (const [f, r] of [['app/index.html', /<select name="levLab"><option value="on">/], ['app/js/main.js', /c\.levLab = f\.elements\.levLab/], ['app/js/settingsui.js', /levLab: \['proof'/], ['app/js/proofboard.js', /'levLab'/], ['app/js/backup.js', /'levLabLog'/], ['app/sw.js', /js\/levlab\.js/], ['app/js/simpass.js', /lvInstall\(Engine\)/]]) assert.match(read(f), r, f);
});
