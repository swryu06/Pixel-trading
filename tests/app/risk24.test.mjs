// 🛡 v228.46 리스크팀: 🔧 깃발 기준 자동 조정 (그림자 → 증명 → 적용 · 손해면 3일 기본) · 🌊 호가 깊이 충격 (실전 매수 크기 줄이기)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
const CC = await import('../../app/js/codecrew.js');
const FTm = await import('../../app/js/flagtune.js');
const DCm = await import('../../app/js/depthcap.js');
const S = await import('../../app/js/store.js');
const B = await import('../../app/js/backup.js');
const FN = await import('../../app/js/funnel.js');
const U = await import('../../app/js/settingsui.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const rk = o => ({ sc: true, r15: 0, r5: 0, pos: 50, rsi: 50, r60: 0, ema: true, buy: 60, spread: 0.05, btc: 0, ...o });
const row = (i, at, o, xr) => ({ src: 'TEAM', at: new Date(at).toISOString(), market: `KRW-C${i}`, rk: rk(o), xr });

test('🔧 riskRows: 새 기준(posTop·r1hTop) 없으면 예전과 같음 · 있으면 그 값', () => {
  const K = CC.knobDefaults('RISK');
  const on = (x, k = K) => CC.riskRows(x, k).find(r => r.code === 'chasing_top');
  assert.equal(on(rk({ pos: 95, r5: 1 })).on, true);
  assert.match(on(rk({ pos: 95, r5: 1 })).text, /\(95%·1% 걸림\)/);
  assert.equal(on(rk({ pos: 95, r5: 1 }), { ...K, posTop: 97 }).on, false);
  const sw = { sc: false, rsi14: 50, r1h: 4, tr: 'up' };
  assert.equal(on(sw).on, false); assert.equal(on(sw).near, true); assert.match(on(sw).text, /\(5% 걸림 · 3\.5% 아슬\)/);
  assert.equal(on(sw, { ...K, r1hTop: 3.9 }).on, true);
  assert.deepEqual(CC.SERIOUS, ['sell_pressure', 'thin_book', 'chasing_top', 'downtrend', 'btc_drop']);
});

test('🔧 띠 비교 · 한 칸 · 범위 · BTC 급락은 조이기만', () => {
  const rows = [];
  for (let i = 0; i < 20; i++) rows.push(row(i, 1, { r15: 2 + i * 0.02 }, 0.5 + (i % 3) * 0.1));
  for (let i = 0; i < 20; i++) rows.push(row(i + 20, 1, { r15: 1.6 + i * 0.015 }, -0.3 - (i % 2) * 0.1));
  const b = FTm.ftBand(rows, 'chase15', 2);
  assert.equal(b.n, 40); assert.equal(b.nB, 20); assert.equal(b.dir, 1, '막힌 쪽이 낫고 + → 풀기');
  assert.equal(FTm.ftBand(rows.slice(0, 30), 'chase15', 2).dir, 0, '40줄 미만');
  const neg = rows.map(r => ({ ...r, xr: r.rk.r15 >= 2 ? -0.6 : -0.4 }));
  assert.equal(FTm.ftBand(neg, 'chase15', 2).dir, -1, '안 걸린 쪽 − → 조이기');
  assert.equal(FTm.ftStep('chase15', 2, 1, 2), 2.1); assert.equal(FTm.ftStep('chase15', 2, -1, 2), 1.9);
  assert.equal(FTm.ftStep('chase15', 2.6, 1, 2), 2.6, '1.3배 위로 안 감');
  assert.equal(FTm.ftStep('chase15', 1.6, -1, 2), 1.6, '0.8배 밑으로 안 감');
  assert.equal(FTm.ftStep('sell', 40, 1, 40), 38, '매도 쏠림: 풀기 = 기준 낮춤');
  assert.equal(FTm.ftStep('btc', 1, 1, 1), 1, 'BTC 급락은 안 풂');
  assert.equal(FTm.ftStep('btc', 1, -1, 1), 0.95);
  assert.equal(FTm.ftStep('btc', 0.8, -1, 1), 0.8);
  assert.equal(FTm.ftK({ btc: 1, chase15: 2 }, { btc: 1.2 }).btc, 1, '조정값이 기본보다 풀려도 기본');
  const D = FTm.ftDefaults(); assert.equal(D.posTop, 95); assert.equal(D.r1hTop, 5); assert.equal(D.chase15, 2);
});

test('🔧 그림자 → 증명 → 적용 → 손해면 기본값 3일 · ⚙ 그림자만·끔', () => {
  mem.clear(); FTm.ftSave({ tuned: {}, seen: {}, hist: [], act: null, lock: 0, since: 0, log: [] });
  const t0 = Date.parse('2026-12-20T00:00:00Z'), preds = [];
  for (let i = 0; i < 20; i++) preds.push(row(i, t0 - 3600e3 + i, { r15: 2.1 + i * 0.015 }, 0.5 + (i % 3) * 0.1));
  for (let i = 0; i < 20; i++) preds.push(row(i + 20, t0 - 3600e3 + 20 + i, { r15: 1.6 + i * 0.015 }, -0.3 - (i % 2) * 0.1));
  assert.deepEqual(FTm.ftRun(preds, 'off', t0), [], '끔은 안 돎');
  let ch = FTm.ftRun(preds, 'auto', t0);
  assert.equal(ch.length, 1); assert.equal(ch[0].kind, 'step'); assert.match(ch[0].why, /꼭대기 추격 15분 2% → 2\.1%/);
  let st = FTm.ftState(); assert.equal(st.tuned.chase15, 2.1); assert.equal(st.since, t0); assert.equal(st.act, null);
  FTm.ftSync({ flagTune: 'auto' });
  assert.equal(CC.riskK().chase15, 2, '그림자: 회의는 기본 기준');
  assert.match(FTm.ftLine({ flagTune: 'auto' }, preds, t0), /🔧 깃발 기준: 꼭대기 추격 15분 2%→2\.1% \(그림자 · 증명 0\/30줄/);
  assert.equal(FTm.ftRun(preds, 'auto', t0 + 60e3).length, 0, '새 줄 10개 전엔 안 움직임');
  // 그 뒤 후보: 기본은 막고(≥2) 조정은 통과(<2.1) → 돈이 됨
  const t1 = t0 + 3600e3;
  for (let i = 0; i < 32; i++) preds.push(row(100 + i, t1 + i, { r15: 2 + (i % 9) * 0.01 }, 0.2 + (i % 4) * 0.1));
  st = FTm.ftState(); st.seenAt.chase15 = 1e15; st.seenAt.rsiHot = 1e15; FTm.ftSave(st); // 이번엔 증명만 보려고 한 칸 더 안 움직이게
  ch = FTm.ftRun(preds, 'shadow', t1 + 60e3);
  assert.equal(ch.length, 0, '⚙ 그림자만이면 증명돼도 안 씀');
  assert.equal(FTm.ftState().proof.n, 32);
  ch = FTm.ftRun(preds, 'auto', t1 + 120e3);
  assert.equal(ch.at(-1).kind, 'act', JSON.stringify(ch));
  st = FTm.ftState(); assert.equal(st.act.t.chase15, 2.1);
  assert.equal(CC.riskK().chase15, 2.1, '증명 뒤: 회의가 조정 기준');
  assert.match(FTm.ftLine({ flagTune: 'auto' }, preds, t1), /2%→2\.1% \(적용 중/);
  FTm.ftSync({ flagTune: 'shadow' }); assert.equal(CC.riskK().chase15, 2, '⚙ 그림자만 → 기본');
  FTm.ftSync({ flagTune: 'off' }); assert.equal(CC.riskK().chase15, 2);
  FTm.ftSync({ flagTune: 'auto' }); assert.equal(CC.riskK().chase15, 2.1);
  // 적용 뒤 판정이 다른 20줄이 손해 → 되돌림 · 3일 쉼
  const t2 = t1 + 7200e3;
  for (let i = 0; i < 20; i++) preds.push(row(200 + i, t2 + i, { r15: 2.02 }, -0.4));
  ch = FTm.ftRun(preds, 'auto', t2 + 60e3);
  assert.equal(ch[0].kind, 'revert');
  st = FTm.ftState(); assert.equal(st.act, null); assert.deepEqual(st.tuned, {}); assert.equal(st.lock, t2 + 60e3 + 3 * 86400e3);
  assert.equal(CC.riskK().chase15, 2);
  assert.match(FTm.ftLine({ flagTune: 'auto' }, preds, t2 + 120e3), /기본값 \(적용 뒤 손해라 되돌림/);
  assert.deepEqual(FTm.ftRun(preds, 'auto', t2 + 86400e3), [], '쉬는 동안 안 돎');
  assert.equal(FTm.ftLine({ flagTune: 'off' }, preds, t2), '🔧 깃발 기준: 끔 (기본 기준 그대로)');
});

test('🔧 BTC 급락 기준은 그림자에서도 풀리지 않음', () => {
  mem.clear(); FTm.ftSave({ tuned: {}, seen: {}, hist: [], act: null, lock: 0, since: 0, log: [] });
  const preds = [];
  for (let i = 0; i < 20; i++) preds.push(row(i, 1000 + i, { btc: -1.1 }, 0.6));
  for (let i = 0; i < 20; i++) preds.push(row(i + 20, 2000 + i, { btc: -0.9 }, -0.2));
  FTm.ftRun(preds, 'auto', 5000);
  assert.equal(FTm.ftState().tuned.btc, undefined, '걸린 쪽이 나아도 BTC 급락은 안 풂');
  const p2 = preds.map(r => ({ ...r, xr: r.rk.btc <= -1 ? -0.6 : -0.2 }));
  mem.clear(); FTm.ftRun(p2, 'auto', 5000);
  assert.equal(FTm.ftState().tuned.btc, 0.95, '조이기는 됨');
});

test('🌊 호가 걷기 · 충격 · 한도 안 최대 · 줄임 / 안 삼', () => {
  const units = [{ ask_price: 100, ask_size: 100 }, { ask_price: 100.05, ask_size: 100 }, { ask_price: 100.3, ask_size: 1000 }];
  const A = DCm.asksOf(units);
  const w = DCm.walkAsks(A, 10000); assert.equal(w.imp, 0); assert.equal(w.full, true);
  const w2 = DCm.walkAsks(A, 20005); assert.ok(w2.imp > 0.02 && w2.imp < 0.03, String(w2.imp));
  const mx = DCm.maxKrwAt(A, 0.1); assert.ok(DCm.walkAsks(A, mx).imp <= 0.1 + 1e-9 && DCm.walkAsks(A, mx + 50).imp > 0.1, String(mx));
  assert.deepEqual(DCm.dcPlan(units, 15000, 0.1), { imp: 0.017, krw: 15000, max: mx, cut: false, skip: null });
  const p = DCm.dcPlan(units, mx * 1.5, 0.1); assert.equal(p.cut, true); assert.equal(p.krw, mx); assert.ok(p.imp > 0.1 && p.imp2 <= 0.1);
  const q = DCm.dcPlan(units, mx * 3, 0.1); assert.equal(q.krw, 0); assert.match(q.skip, /^호가 얇음 \(충격 0\.\d\d%\)$/);
  const tiny = [{ ask_price: 100, ask_size: 30 }, { ask_price: 101, ask_size: 1000 }];
  assert.match(DCm.dcPlan(tiny, 6000, 0.1).skip, /호가 얇음/, '한도 안이 5,000원 미만');
  assert.equal(DCm.dcPlan([], 6000), null);
  assert.equal(DCm.dcCap({}), 0.1); assert.equal(DCm.dcCap({ depthCapPct: 0.2 }), 0.2); assert.equal(DCm.dcCap({ depthCapPct: 5 }), 0.1);
  // 보이는 호가보다 큰 주문은 보이는 깊이까지만
  const shallow = [{ ask_price: 100, ask_size: 100 }];
  assert.deepEqual([DCm.dcPlan(shallow, 12000, 0.1).cut, DCm.dcPlan(shallow, 12000, 0.1).krw], [true, 10000]);
});

test('🌊 브로커 감싸기: 실전·호가 건넘만 · 줄임 · 안 삼(bookSkip) · 매수호가 대기·모의·끔은 그대로 · 벽 관문도 한도 안', async () => {
  class FB { async buy(st, m, krw, price, plan = {}) { const g = this.preBuy ? await this.preBuy(m, krw, price, plan) : null; return { krw: g?.krw > krw ? g.krw : krw, plan }; } }
  DCm.installDepthCap(FB.prototype); DCm.installDepthCap(FB.prototype);
  const units = [{ ask_price: 100, ask_size: 100 }, { ask_price: 100.3, ask_size: 1000 }]; // 1만 원까지 충격 0
  const evs = [];
  const mk = (o = {}) => Object.assign(new FB(), { live: true, cfg: { limitBuy: true }, api: { orderbook: async () => [{ orderbook_units: units }], buyLimit: () => {} }, dcHook: e => evs.push(e) }, o);
  let r = await mk().buy({}, 'KRW-AAA', 8000, 100, { name: '에이' }); assert.equal(r.krw, 8000); assert.equal(r.dc.imp, 0);
  r = await mk().buy({}, 'KRW-AAA', 30000, 100, { name: '에이' });
  assert.ok(r.krw < 30000 && r.krw >= 15000, String(r.krw)); assert.ok(r.dc.from === 30000 && r.dc.to === r.krw && r.dc.imp > 0.1 && r.dc.imp2 <= 0.1);
  assert.ok(evs.some(e => e.cut && e.name === '에이'));
  await assert.rejects(mk().buy({}, 'KRW-AAA', 40000, 100, {}), e => e.bookSkip && e.nofill && /호가 얇음 \(충격/.test(e.message));
  r = await mk().buy({}, 'KRW-AAA', 40000, 100, { maker: { T: 20, skip: true } }); assert.equal(r.krw, 40000, '매수호가 대기(skip)는 안 건넘');
  r = await mk({ live: false }).buy({}, 'KRW-AAA', 40000, 100, {}); assert.equal(r.krw, 40000, '모의');
  r = await mk({ cfg: { depthCap: 'off' } }).buy({}, 'KRW-AAA', 40000, 100, {}); assert.equal(r.krw, 40000, '끔');
  r = await mk({ api: { orderbook: async () => { throw new Error('x'); } } }).buy({}, 'KRW-AAA', 40000, 100, {}); assert.equal(r.krw, 40000, '호가 못 읽음 → 예전');
  const b = mk({ preBuy: async (m, k) => ({ krw: k * 3 }) });
  r = await b.buy({}, 'KRW-AAA', 8000, 100, {}); assert.ok(r.krw <= DCm.maxKrwAt(DCm.asksOf(units), 0.1) && r.krw > 8000, `벽 관문이 키워도 한도 안 (${r.krw})`);
  // 엔진 고리: 깔때기 · 말 · 매수 카드
  const said = [], hits = [], pops = [];
  const eng = { fnLaneHit: (...a) => hits.push(a), ui: { say: (w, t) => said.push(t), popup: o => pops.push(o) } };
  const h = DCm.dcHookOf(eng);
  h({ name: '에이', from: 40000, to: 0, imp: 0.4, skip: '호가 얇음 (충격 0.40%)' });
  assert.deepEqual(hits, [['depth', 'sig'], ['depth', null, '호가 얇음 (충격 0.40%)']]); assert.match(said[0], /🌊 에이/);
  DCm.dcPopWrap(eng); DCm.dcPopWrap(eng);
  h({ name: '에이', imp: 0.04, done: true }); eng.ui.popup({ kind: 'buy', name: '에이', krw: 8000 }); eng.ui.popup({ kind: 'buy', name: '에이', krw: 8000 });
  assert.equal(pops[0].dc, 0.04); assert.equal(pops[1].dc, undefined);
  assert.match(DCm.dcLine({}, Date.now()), /🌊 호가 깊이 충격: 켬 \(한도 0\.10%\) · 오늘 실전 매수 확인 \d+ · 줄임 \d+ · 호가 얇아 안 삼 \d+/);
  assert.equal(DCm.dcLine({ depthCap: 'off' }), '🌊 호가 깊이 충격: 끔 (예전 크기 그대로)');
});

test('⚙ 설정 네 곳 · 백업 · 서비스 워커 · 엔진 끝 · 깔때기 · 매수 카드 · README', () => {
  assert.equal(S.DEFAULT_SETTINGS.flagTune, 'auto'); assert.equal(S.DEFAULT_SETTINGS.depthCap, 'on');
  assert.equal(U.FIELDS.flagTune[0], 'proof'); assert.equal(U.FIELDS.depthCap[0], 'safe');
  const html = read('app/index.html');
  assert.match(html, /<select name="flagTune"><option value="auto">[^<]*<\/option><option value="shadow">[^<]*<\/option><option value="off">/);
  assert.match(html, /<select name="depthCap"><option value="on">[^<]*<\/option><option value="off">/);
  const main = read('app/js/main.js');
  for (const k of ['flagTune', 'depthCap']) assert.equal((main.match(new RegExp(`f\\.elements\\.${k}\\)`, 'g')) || []).length, 2, k);
  assert.match(main, /ftHtml\(engine\.cfg, J\.preds\(\), Date\.now\(\)\) \+ depthHtml\(engine\.cfg, Date\.now\(\)\)/); // 🔄 v228.52 debcon dcHtml 과 이름 겹쳐 depthHtml 로
  assert.match(main, /🌊 충격 \$\{o\.dc\}%/);
  for (const k of ['flagTune', 'depthLog']) assert.ok(B.LEVER_KEYS.includes(k), k);
  const sw = read('app/sw.js'); for (const f of ['flagtune.js', 'depthcap.js']) assert.ok(sw.includes(`'js/${f}'`), f);
  const eng = read('app/js/engine.js'), at = eng.indexOf('// 🛡 v228.46 리스크팀 (맨 끝에 붙임');
  assert.ok(at > eng.indexOf("import './slipfill.js';"), '엔진은 맨 끝에만');
  assert.match(eng.slice(at), /dcHookOf\(this\)/); assert.match(eng.slice(at), /flagTuneMaybe/);
  assert.equal(read('app/js/broker.js').includes('depthcap'), false, 'broker.js 그대로');
  assert.equal(FN.FN_LANE.depth, '🌊 호가 깊이');
  assert.match(read('app/README.md'), /^## v228\.50 🛡 리스크팀 업그레이드 \(🔧 깃발 기준 자동 조정 그림자 → 증명 · 🌊 호가 깊이 충격 0\.1% 넘으면 크기 줄임\)$/m);
  assert.match(sw, /^const V = 'pt-v228.129';$/m);
});

test('🌊 이미 받은 호가(5초 안)가 주문을 덮으면 조회 안 함 · 못 덮으면 조회 한 번', async () => {
  const BK = await import('../../app/js/book.js');
  class FB2 { async buy(st, m, krw) { return { krw }; } }
  DCm.installDepthCap(FB2.prototype);
  let n = 0; const units = [{ ask_price: 100, bid_price: 99.9, ask_size: 100, bid_size: 5 }, { ask_price: 100.3, bid_price: 99.8, ask_size: 1000, bid_size: 5 }];
  const b = Object.assign(new FB2(), { live: true, cfg: {}, api: { orderbook: async () => { n++; return [{ orderbook_units: units }]; } } });
  BK.bookPut('KRW-BBB', [{ ap: 100, bp: 99.9, as: 100, bs: 5 }, { ap: 100.3, bp: 99.8, as: 1000, bs: 5 }]);
  let r = await b.buy({}, 'KRW-BBB', 8000, 100, {}); assert.equal(n, 0); assert.equal(r.krw, 8000);
  BK.bookPut('KRW-BBB', [{ ap: 100, bp: 99.9, as: 10, bs: 5 }, { ap: 100.01, bp: 99.8, as: 10, bs: 5 }]); // 얇은 실시간 2칸 → 조회
  r = await b.buy({}, 'KRW-BBB', 8000, 100, {}); assert.equal(n, 1); assert.equal(r.krw, 8000);
});

// ── v228.46 검사 고침 ─────────────────────────────────────────────────
test('🐞 🌊 유진 단계별·P1 매수호가는 남은 돈을 시장가로 → 깊이 확인함 · skip 대기만 안 봄', async () => {
  class FB3 { async buy(st, m, krw) { return { krw }; } }
  DCm.installDepthCap(FB3.prototype);
  const units = [{ ask_price: 100, ask_size: 100 }, { ask_price: 100.3, ask_size: 1000 }];
  const mk = () => Object.assign(new FB3(), { live: true, cfg: { limitBuy: true }, api: { orderbook: async () => [{ orderbook_units: units }], buyLimit: () => {} } });
  for (const maker of [{ T: 20, step: { ref: 100 } }, { T: 20, skip: true, step: { ref: 100 } }, { T: 20, skip: false }, { T: 20 }]) {
    const r = await mk().buy({}, 'KRW-AAA', 30000, 100, { maker }); assert.ok(r.krw < 30000 && r.dc?.from === 30000, JSON.stringify(maker));
    await assert.rejects(mk().buy({}, 'KRW-AAA', 40000, 100, { maker }), e => e.bookSkip && /호가 얇음/.test(e.message), JSON.stringify(maker));
  }
  assert.equal(DCm.crosses(mk(), { maker: { T: 20, skip: true } }), false);
  assert.equal(DCm.crosses(mk(), { maker: { T: 20, step: {} } }), true);
});

test('🐞 🌊 preBuy(넓은 호가 대기)를 먼저 돌리고 그 뒤 호가로 잼 · 브로커 안 preBuy 는 두 번 안 돎', async () => {
  class FB4 { async buy(st, m, krw, price, plan = {}) { const g = this.preBuy ? await this.preBuy(m, krw, price, plan) : null; if (typeof g === 'string' && g) throw Object.assign(new Error(g), { bookSkip: true }); return { krw: g?.krw > krw ? g.krw : krw, px: g?.px, plan }; } }
  DCm.installDepthCap(FB4.prototype);
  const thick = [{ ask_price: 100, ask_size: 1000 }], thin = [{ ask_price: 100, ask_size: 100 }, { ask_price: 100.3, ask_size: 1000 }];
  let book = thick, calls = 0;
  const mk = pre => Object.assign(new FB4(), { live: true, cfg: {}, api: { orderbook: async () => [{ orderbook_units: book }] }, preBuy: pre });
  // 기다리는 사이 호가가 얇아짐 → 기다린 뒤 호가로 줄임
  let r = await mk(async () => { calls++; book = thin; return { px: 101 }; }).buy({}, 'KRW-CCC', 20000, 100, {});
  assert.equal(calls, 1, 'preBuy 한 번만'); assert.ok(r.krw < 20000 && r.krw >= 10000, String(r.krw)); assert.equal(r.px, 101, '기다린 뒤 값은 그대로 넘김');
  book = thick; calls = 0;
  await assert.rejects(mk(async () => { calls++; book = thin; return null; }).buy({}, 'KRW-CCC', 40000, 100, {}), e => e.bookSkip && /호가 얇음/.test(e.message));
  assert.equal(calls, 1);
  // preBuy 가 안 산다고 하면 그대로 안 삼 (호가 안 읽음)
  book = thick; let ob = 0; const b = mk(async () => '호가 넓음'); b.api.orderbook = async () => { ob++; return [{ orderbook_units: thick }]; };
  await assert.rejects(b.buy({}, 'KRW-CCC', 8000, 100, {}), e => e.bookSkip && e.message === '호가 넓음'); assert.equal(ob, 0);
  // 벽 관문이 키운 크기: 원래 크기 기준 50% · 한도 안 최대로
  book = thin; r = await mk(async (m, k) => ({ krw: k * 3 })).buy({}, 'KRW-CCC', 8000, 100, {});
  assert.ok(r.krw > 8000 && r.krw <= DCm.maxKrwAt(DCm.asksOf(thin), 0.1), String(r.krw));
});

test('🐞 🔧 풀어도 실제 한계(RSI·1시간 범위 ≤ 99 · KNOBS.RISK min·max) 밖으로 안 감', () => {
  const D = FTm.ftDefaults();
  for (const k of Object.keys(FTm.FT_KEYS)) {
    let T = D[k]; for (let i = 0; i < 20; i++) T = FTm.ftStep(k, T, 1, D[k]);
    let L = D[k]; for (let i = 0; i < 20; i++) L = FTm.ftStep(k, L, -1, D[k]);
    const R = CC.KNOBS.RISK[k];
    for (const v of [T, L]) { if (R) assert.ok(v >= R.min && v <= R.max, `${k} ${v}`); assert.ok(v >= D[k] * 0.8 - 1e-9 && v <= D[k] * 1.3 + 1e-9, `${k} ${v}`); }
    if (k === 'posTop' || k === 'rsiHot') assert.ok(T <= 99, `${k} ${T}`);
  }
  assert.equal(FTm.ftRange('rsiHot')[0], 65); assert.equal(FTm.ftRange('rsiHot')[1], 85);
  assert.equal(FTm.ftRange('posTop')[1], 99);
  assert.equal(FTm.ftK({ ...CC.knobDefaults('RISK') }, { posTop: 123.5, rsiHot: 97.5 }).posTop, 99, '저장된 값도 범위 안');
  assert.equal(FTm.ftK({ ...CC.knobDefaults('RISK') }, { rsiHot: 97.5 }).rsiHot, 85);
});

test('🐞 🔧 채점 줄 저장소가 꽉 차도(줄 수 그대로) · 줄어도 새 줄이면 계속 배움', () => {
  mem.clear(); FTm.ftSave({ tuned: {}, seen: {}, hist: [], act: null, lock: 0, since: 0, log: [] });
  const mkRows = (t, n) => { const out = []; for (let i = 0; i < n / 2; i++) out.push(row(t + i, t + i, { r15: 2.1 + (i % 20) * 0.015 }, 0.6)); for (let i = 0; i < n / 2; i++) out.push(row(t + 1000 + i, t + 1000 + i, { r15: 1.6 + (i % 20) * 0.015 }, -0.3)); return out.sort((a, b) => a.at - b.at); };
  let preds = mkRows(1e6, 40);
  let ch = FTm.ftRun(preds, 'shadow', 2e6); assert.equal(ch.filter(c => /15분/.test(c.why)).length, 1);
  // 같은 줄 수(40)로 굴러감: 옛 줄 빠지고 새 줄 들어옴 → 새 줄 10개 넘으면 한 칸 더
  preds = mkRows(3e6, 40);
  ch = FTm.ftRun(preds, 'shadow', 4e6); assert.equal(ch.filter(c => /15분/.test(c.why)).length, 1, '꽉 찬 저장소에서도 움직임');
  // 줄어듦(20줄)이어도 새 줄이면 셈
  preds = mkRows(5e6, 40).slice(-20).concat(mkRows(5e6, 40).slice(0, 20)).sort((a, b) => a.at - b.at);
  assert.equal(FTm.ftRun(preds, 'shadow', 5.5e6).length >= 0, true);
  assert.ok(FTm.ftState().seenAt.chase15 >= 5e6, String(FTm.ftState().seenAt.chase15));
  assert.equal(FTm.ftRun(preds, 'shadow', 6e6).filter(c => /15분/.test(c.why)).length, 0, '같은 줄로는 다시 안 움직임');
});
