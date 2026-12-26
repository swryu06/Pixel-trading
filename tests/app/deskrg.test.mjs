// 📉 v228.53 유진 시장 상황별 신호 고르기 (🧭 추세장·횡보장·급변장 · 그림자 → 증명 후 반만·쉼 · 3일 되돌림)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/desk.js');
const R = await import('../../app/js/deskrg.js');
const BK = await import('../../app/js/book.js');
const B = await import('../../app/js/backup.js');
const U = await import('../../app/js/settingsui.js');
const H = await import('../../app/js/srvhost.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

const T0 = 1.8e12;
const rgOn = (cur = 'r', at = Date.now()) => S.save('regimeSt', { ph: 'shadow', from: 0, cur, rAt: at });
// 줄 n 개 (종류 f · 상황 rg · 결과 net(i))
const rows = (n, f, rg, net, o = {}) => Array.from({ length: n }, (_, i) => ({ t: T0 + i * 60e3, m: 'KRW-Z', f, rg, net: typeof net === 'function' ? net(i) : net, ...o }));

test('① 지금 상황: 🧭 15분 안에 읽은 것만 · 아니면 모름', () => {
  mem.clear(); const now = Date.now();
  assert.equal(R.drNow(now), null);
  rgOn('v', now - 10 * 60e3); assert.equal(R.drNow(now), 'v');
  rgOn('v', now - 16 * 60e3); assert.equal(R.drNow(now), null, '15분 넘음');
  rgOn('x', now); assert.equal(R.drNow(now), null);
  assert.equal(R.drMode({}), 'auto'); assert.equal(R.drMode({ deskRg: 'shadow' }), 'shadow'); assert.equal(R.drMode({ deskRg: 'off' }), 'off'); assert.equal(R.drMode({ deskRg: 'zz' }), 'auto');
});

test('② 종류 × 상황 배우기: 15건↑ · 당긴 평균 < 0 · t < −1 → 반만 · t < −2 → 쉼 · 나머지 그대로 · 넓은 손절·기대 그림자는 안 셈', () => {
  // 횡보장 AB: 꾸준히 손해 · 추세장 AB: 이득
  const L = [...rows(20, 'AB', 'r', i => -0.3 + (i % 2) * 0.1), ...rows(20, 'AB', 't', 0.4)];
  const tb = R.drLearn(L);
  assert.equal(tb['AB|r'].n, 20); assert.ok(tb['AB|r'].est < 0 && tb['AB|r'].est > tb['AB|r'].m, '전체 평균 쪽으로 당김');
  assert.equal(R.drDecide(tb, 'AB', 'r'), 's', 't 크게 음수 → 쉼');
  assert.equal(R.drDecide(tb, 'AB', 't'), 'k'); assert.equal(R.drDecide(tb, 'AB', 'v'), 'k', '자료 없음'); assert.equal(R.drDecide(tb, 'ABD', 'r'), 'k', '다른 종류');
  // 14건이면 그대로
  assert.equal(R.drDecide(R.drLearn(rows(14, 'AB', 'r', -0.5).map((r, i) => ({ ...r, net: -0.5 + (i % 2) * 0.1 }))), 'AB', 'r'), 'k');
  // 흔들리는 손해 (t 가 −1 ~ −2) → 반만
  const mid = rows(30, 'C', 'v', i => [-1, 0.6, -0.5, 0.4, -0.3, 0.1][i % 6]);
  const tm = R.drLearn(mid); assert.ok(tm['C|v'].t < -1 && tm['C|v'].t > -2, String(tm['C|v'].t)); assert.equal(R.drDecide(tm, 'C', 'v'), 'h');
  // 평균은 음수지만 t > −1 → 그대로
  const noisy = rows(30, 'C', 'v', i => [-2, 1.9][i % 2]); assert.equal(R.drDecide(R.drLearn(noisy), 'C', 'v'), 'k');
  // 다른 상황이 좋으면 당김으로 음수가 아니게 될 수 있음 (전체 평균 쪽)
  const pull = [...rows(15, 'E', 'r', i => -0.05 + (i % 2) * 0.02), ...rows(200, 'E', 't', 1)];
  assert.equal(R.drDecide(R.drLearn(pull), 'E', 'r'), 'k', '당긴 평균 ≥ 0');
  // 넓은 손절(wd)·기대 그림자(ev:0)·상황 없는 줄은 안 셈
  assert.deepEqual(R.drLearn([...rows(20, 'AB', 'r', -1, { wd: 1 }), ...rows(20, 'AB', 'r', -1, { ev: 0 }), ...rows(20, 'AB', null, -1)]), {});
});

test('③ 증명 · 실전 · 되돌림 · 쉼 끝 (그림자 → 실전 → 3일 쉼 → 그림자)', () => {
  mem.clear(); const cfg = {};
  // 거른 신호 29개 → 아직
  const bad = n => rows(n, 'AB', 'r', i => -0.4 + (i % 3) * 0.15, { rgD: 's' });
  assert.equal(R.drProof(bad(29)).ok, false); assert.equal(R.drTick(cfg, bad(29), T0), null);
  const P = R.drProof(bad(30)); assert.equal(P.n, 30); assert.ok(P.mean < 0 && P.save > 0 && P.t > 1); assert.equal(P.ok, true);
  // 반만은 아낀 손실 반
  const hh = R.drProof(bad(30).map(r => ({ ...r, rgD: 'h' }))); assert.ok(Math.abs(hh.save - P.save / 2) < 0.01);
  // 그대로(k) 줄은 안 셈
  assert.equal(R.drProof(bad(30).map(r => ({ ...r, rgD: 'k' }))).n, 0);
  // ⚙ 그림자만이면 실전 안 감
  assert.equal(R.drTick({ deskRg: 'shadow' }, bad(30), T0), null); assert.equal(R.drState().ph, 'shadow');
  const t1 = T0 + 3600e3, s1 = R.drTick(cfg, bad(30), t1); assert.match(s1.say, /실전/); assert.equal(R.drState().ph, 'act'); assert.equal(R.drAct(cfg, t1), true);
  assert.equal(R.drAct({ deskRg: 'shadow' }, t1), false); assert.equal(R.drAct({ deskRg: 'off' }, t1), false);
  // 실전 뒤 거른 신호 20개가 이득 (합 > 0) → 3일 쉼
  const after = rows(19, 'AB', 'r', 0.3, { rgD: 's' }).map(r => ({ ...r, t: t1 + r.t - T0 + 1 }));
  assert.equal(R.drTick(cfg, [...bad(30), ...after], t1 + 5e3), null, '19개는 아직');
  const after20 = rows(20, 'AB', 'r', 0.3, { rgD: 'h' }).map(r => ({ ...r, t: t1 + r.t - T0 + 1 }));
  const s2 = R.drTick(cfg, [...bad(30), ...after20], t1 + 6e3); assert.match(s2.say, /되돌림/); assert.equal(R.drState().ph, 'rest'); assert.equal(R.drAct(cfg, t1 + 7e3), false);
  // 실전 뒤 거른 신호가 손해면 그대로 실전
  S.save(R.DR.st, { ph: 'act', at: t1 }); assert.equal(R.drTick(cfg, rows(20, 'AB', 'r', -0.3, { rgD: 's' }).map(r => ({ ...r, t: t1 + 1 })), t1 + 8e3), null); assert.equal(R.drState().ph, 'act');
  // 쉼 끝 → 그림자 (쉼 뒤 줄부터 다시 증명)
  S.save(R.DR.st, { ph: 'rest', until: t1 + 3 * 86400e3 });
  assert.equal(R.drTick(cfg, [], t1 + 86400e3), null);
  assert.match(R.drTick(cfg, bad(30), t1 + 3 * 86400e3 + 1).say, /쉼 끝/); const st = R.drState(); assert.equal(st.ph, 'shadow'); assert.equal(st.from, t1 + 3 * 86400e3);
  assert.equal(R.drTick(cfg, bad(30), t1 + 3 * 86400e3 + 2), null, '예전 줄로 바로 다시 실전 안 감');
});

test('④ 그림자 표시 drTag: 상황·판정 · 실전이면 rgA · ⚙ 끔·상황 모름이면 안 적음 · 끝난 줄로 옮김', () => {
  mem.clear(); R._resetDr(); const now = Date.now(); rgOn('r', now - 60e3);
  const said = [], L = { rows: rows(20, 'AB', 'r', i => -0.3 + (i % 2) * 0.1) };
  const ctx = { cfg: {}, deskL: () => L, ui: { say: (a, t) => said.push(t) } };
  let sh = R.drTag(ctx, { f: 'AB' }, now); assert.equal(sh.rg, 'r'); assert.equal(sh.rgD, 's'); assert.equal(sh.rgA, undefined, '그림자 단계');
  sh = R.drTag(ctx, { f: 'CD' }, now); assert.equal(sh.rgD, 'k');
  sh = R.drTag({ ...ctx, cfg: { deskRg: 'off' } }, { f: 'AB' }, now); assert.equal(sh.rg, undefined);
  rgOn('r', now - 20 * 60e3); sh = R.drTag(ctx, { f: 'AB' }, now); assert.equal(sh.rg, undefined, '오래된 상황 = 모름');
  rgOn('r', now - 60e3); S.save(R.DR.st, { ph: 'act', at: now - 1e3 });
  sh = R.drTag(ctx, { f: 'AB' }, now); assert.equal(sh.rgA, 1);
  assert.deepEqual(R.drRow(sh), { rg: 'r', rgD: 's', rgA: 1 }); assert.deepEqual(R.drRow({ at: 1 }), {});
  // 실전 판정 (그 신호 그림자 판정 그대로) · 완화 매수는 안 건드림
  assert.match(R.drLive(ctx, { sh: { rg: 'r', rgD: 's' } }, now).no, /횡보장/);
  assert.deepEqual(R.drLive(ctx, { sh: { rg: 'r', rgD: 'h' } }, now), { k: 0.5 });
  assert.deepEqual(R.drLive(ctx, { sh: { rg: 'r', rgD: 'k' } }, now), {});
  assert.deepEqual(R.drLive(ctx, { sh: { rg: 'r', rgD: 's' }, loose: ['셋 중 둘'] }, now), {});
  assert.deepEqual(R.drLive({ cfg: { deskRg: 'shadow' } }, { sh: { rg: 'r', rgD: 's' } }, now), {});
  // 🔧 v228.53 검사: 📏 넓은 손절 (wd) 은 배움·증명·되돌림에 안 셈 → 판정 안 적고 실전도 안 건드림
  sh = R.drTag(ctx, { f: 'AB', wd: 1 }, now); assert.equal(sh.rg, 'r'); assert.equal(sh.rgD, undefined); assert.equal(sh.rgA, undefined);
  assert.deepEqual(R.drRow(sh), { rg: 'r' });
  assert.deepEqual(R.drLive(ctx, { sh: { rg: 'r', rgD: 's' }, wide: 1.8 }, now), {});
  assert.deepEqual(R.drLive(ctx, { sh: { rg: 'r', rgD: 'h' }, wide: 1.8 }, now), {});
  assert.deepEqual(R.drDk({ sh: { rg: 't', rgD: 'h' } }, { k: 0.5 }), { rg: 't', rgD: 'h', rgA: 1 }); assert.deepEqual(R.drDk({}), {});
});

// ── 실제 엔진 (deskTry: 크기·안 삼·일지) ──
function engine(o = {}) {
  const said = [], buys = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, deskMode: 'auto', deskMaxOpen: 3, maxLossPct: 2.5, ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px, plan) => { buys.push({ m, krw, px, plan }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  return { e, said, buys };
}
const now0 = Date.now();
const goodA = Array.from({ length: 5 }, (_, i) => ({ m: 'KRW-A', t: now0 - 2 * 86400e3 + i * 40 * 60e3, net: 0.5 }));
const fresh = (st = null) => { mem.clear(); R._resetDr(); BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], Date.now()); S.save(D.DK.key, { rows: goodA, open: [] }); if (st) S.save(R.DR.st, st); };
const X0 = { name: '에이', why: 'VWAP 눌림', entry: 1000, ask: 1001, last: 1000, sp: 0.1, tg: 2.4, mkt: true, su: null, f: { A: 1, B: 1, C: 1, F: 1 }, en: 0.4, stopPct: 1.2 };

test('⑤ 실전 매수: 실전 단계면 쉼 신호 안 삼 · 반만 신호 ×0.5 · 그림자 단계·⚙ 그림자만이면 크기 그대로 · 일지 dk.rg', async () => {
  fresh(); let { e, buys } = engine(); let r = await e.deskTry('KRW-A', { ...X0 }); assert.ok(r.pos, JSON.stringify(r)); const k0 = buys[0].krw; assert.equal(r.pos.dk.rg, undefined);
  // 그림자 단계: 판정이 반만이어도 그대로 (기록만)
  fresh(); ({ e, buys } = engine()); r = await e.deskTry('KRW-A', { ...X0, sh: { rg: 'r', rgD: 'h' } }); assert.ok(r.pos); assert.equal(buys[0].krw, k0); assert.equal(r.pos.dk.rg, 'r'); assert.equal(r.pos.dk.rgD, 'h'); assert.equal(r.pos.dk.rgA, undefined);
  // 실전: 반만
  const act = { ph: 'act', at: Date.now() - 1e3 };
  fresh(act); ({ e, buys } = engine()); r = await e.deskTry('KRW-A', { ...X0, sh: { rg: 'v', rgD: 'h' } }); assert.ok(r.pos, JSON.stringify(r)); assert.ok(Math.abs(buys[0].krw - k0 * 0.5) <= 2, `${buys[0].krw} vs ${k0}`); assert.equal(r.pos.dk.rgA, 1);
  // 실전: 쉼 → 안 삼
  fresh(act); ({ e, buys } = engine()); r = await e.deskTry('KRW-A', { ...X0, sh: { rg: 'v', rgD: 's' } }); assert.match(r.no, /급변장/); assert.equal(buys.length, 0);
  // 실전: 그대로 신호는 그대로 (키우지 않음)
  fresh(act); ({ e, buys } = engine()); r = await e.deskTry('KRW-A', { ...X0, sh: { rg: 'v', rgD: 'k' } }); assert.equal(buys[0].krw, k0);
  // ⚙ 그림자만이면 실전 단계여도 그대로
  fresh(act); ({ e, buys } = engine({ cfg: { deskRg: 'shadow' } })); r = await e.deskTry('KRW-A', { ...X0, sh: { rg: 'v', rgD: 's' } }); assert.ok(r.pos); assert.equal(buys[0].krw, k0);
  // 🔧 v228.53 검사: 📏 넓은 손절 실전 (x.wide) 은 쉼 판정이어도 그대로 삼 (크기는 넓은 손절 길 그대로)
  fresh(act); ({ e, buys } = engine()); const w0 = await e.deskTry('KRW-A', { ...X0, wide: 1.8, stopPct: 1.8 });
  fresh(act); ({ e, buys } = engine()); r = await e.deskTry('KRW-A', { ...X0, wide: 1.8, stopPct: 1.8, sh: { rg: 'v', rgD: 's' } });
  assert.ok(w0.pos, JSON.stringify(w0)); const kw = buys[0]?.krw; assert.ok(r.pos, JSON.stringify(r)); assert.equal(r.pos.dk.rgA, undefined); assert.equal(r.pos.cost, w0.pos.cost, '크기 그대로');
  // 3일 쉼 중이면 그대로
  fresh({ ph: 'rest', until: Date.now() + 86400e3 }); ({ e, buys } = engine()); r = await e.deskTry('KRW-A', { ...X0, sh: { rg: 'v', rgD: 's' } }); assert.ok(r.pos); assert.equal(buys[0].krw, k0);
});

// 데스크 평가 (그림자 줄에 상황 적힘)
function evalOnce({ cfg = {}, hook = null } = {}) {
  fresh();
  const { e } = engine({ cfg }), now = Date.now(), tries = [];
  e.dkS = { coins: ['KRW-A'], pins: [], prof: { 'KRW-A': { atrPct: 1, sK: 1, tK: 3, p: 0.9, pn: 400, bad: [] } }, days: {}, cand: [], hist: [], selAt: now, pm: 0 };
  e.prices = { 'KRW-A': 1000.5, 'KRW-BTC': 1.001e8 }; e.dkBtc = [{ t: now - 5 * 60e3, p: 1e8 }];
  e.dkFl = { 'KRW-A': [{ t: now - 5e3, v: 5e6, b: 1, p: 1001 }] };
  e.dkBk = { 'KRW-A': { units: [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], at: now } };
  e.deskTry = async (m, x) => { tries.push(x); return {}; }; e.deskAudit = async () => null;
  e.dkC = { 'KRW-A': { A: { id: 'bo', ev: 0.3, at: now, px: 1001 }, D: { ok: true, e5: false }, DAt: now - 60e3, swing: 990 } };
  if (hook) hook(e, now);
  const r = e.deskEval('KRW-A', now);
  return { e, r, tries, v: e.deskL() };
}
test('⑥ 데스크 평가: 새 그림자 줄에 상황·판정 (실전 신호 x.sh 로 같이 감) · 상황 모름·⚙ 끔이면 안 적음 · 끝난 줄에도 옮김', () => {
  let o = evalOnce({ hook: (e, now) => rgOn('t', now - 60e3) });
  assert.equal(o.v.open.length, 1, JSON.stringify(o.r)); assert.equal(o.v.open[0].rg, 't'); assert.equal(o.v.open[0].rgD, 'k');
  assert.equal(o.tries.length, 1); assert.equal(o.tries[0].sh.rg, 't');
  o = evalOnce(); assert.equal(o.v.open.length, 1); assert.equal(o.v.open[0].rg, undefined, '상황 모름');
  o = evalOnce({ cfg: { deskRg: 'off' }, hook: (e, now) => rgOn('t', now - 60e3) }); assert.equal(o.v.open[0].rg, undefined);
  const src = read('app/js/desk.js');
  assert.ok(src.includes('...drRow(s) /* 📉 v228.53 상황·판정 */ });'), '끝난 그림자 줄 v.rows 로 옮김');
  assert.equal((src.match(/drTag\(this, sh, now\)/g) || []).length, 1);
});

test('⑦ 📋 장치 현황판 한 줄 · ☁️ 서버 stSlice drg → 폰 drgView', () => {
  mem.clear(); R._resetDrLine(); const now = Date.now(); rgOn('r', now - 60e3);
  const bad = rows(12, 'AB', 'r', -0.2, { rgD: 's' });
  assert.equal(R.drLine({}, bad, now), '📉 유진 상황별 신호: 지금 횡보장 · 그림자 12/30 · 거른 신호 평균 -0.2%');
  assert.equal(R.drLine({}, [], now), '📉 유진 상황별 신호: 지금 횡보장 · 그림자 0/30');
  assert.match(R.drLine({ deskRg: 'off' }, bad, now), /⚙ 끔$/); assert.match(R.drLine({ deskRg: 'shadow' }, bad, now), /그림자만 12\/30/);
  S.save(R.DR.st, { ph: 'act', at: 0 }); assert.match(R.drLine({}, bad, now), /✅ 실전 · 거른 신호 12개 평균 -0.2%/);
  S.save(R.DR.st, { ph: 'rest', until: now + 86400e3 }); assert.match(R.drLine({}, bad, now), /↩ 쉼 ~\d\d\/\d\d/);
  S.save(R.DR.st, { ph: 'shadow', from: 0 }); rgOn('r', now - 3600e3); assert.match(R.drLine({}, [], now), /지금 상황 모름/);
  assert.equal(R.drOk('x'), ''); assert.equal(R.drOk('📉 유진 상황별 신호: <b>'), '📉 유진 상황별 신호: <b>'); assert.ok(!R.drHtml('📉 유진 상황별 신호: <b>').includes('<b>'));
  assert.equal(R.drHtml(''), '');
  // 서버 → 폰
  R._resetDrLine(); const e = { st: { positions: [], day: {} }, cfg: {}, deskL: () => ({ rows: bad }), equity: () => 0 };
  const sl = H.stSlice(e, { now }); assert.match(sl.drg, /^📉 유진 상황별 신호/);
  assert.match(read('app/js/viewer.js'), /st\.drgView = drOk\(M\.drg\);/);
  assert.match(read('app/js/main.js'), /drgHtml\(S\.srvView\?\.\(\) \? engine\.st\?\.drgView : drLineNow\(/);
  assert.match(read('app/js/main.js'), /\+ drgBoard\(\) \/\* 📉 v228\.53 \*\//);
});

test('⑧ ⚙ 설정 네 곳 · 💾 LEVER_KEYS · SW · README · engine.js·broker.js 안 건드림', () => {
  assert.equal(S.DEFAULT_SETTINGS.deskRg, 'auto');
  const [g, label, hint] = U.FIELDS.deskRg; assert.equal(g, 'proof'); assert.ok(label.length <= 24 && hint.length <= 40);
  assert.match(read('app/index.html'), /<select name="deskRg"><option value="auto">[^<]*<\/option><option value="shadow">[^<]*<\/option><option value="off">/);
  const main = read('app/js/main.js');
  assert.ok(main.includes("f.elements.deskRg.value = ['auto', 'shadow', 'off'].includes(c.deskRg) ? c.deskRg : 'auto'"));
  assert.ok(main.includes("c.deskRg = ['auto', 'shadow', 'off'].includes(f.elements.deskRg.value) ? f.elements.deskRg.value : 'auto'"));
  assert.ok(B.LEVER_KEYS.includes('deskRgSt'));
  assert.ok(read('app/sw.js').includes("'js/deskrg.js'"));
  assert.ok(read('app/README.md').split('\n## ').some(x => x.startsWith('v228.61 📉 유진 시장 상황별 신호 고르기 (🧭 추세장·횡보장·급변장 성적으로 지는 신호 반만/쉼 · 그림자 → 증명 후 실전)')));
  const rd = read('app/README.md'); assert.ok(rd.includes('\n## v228.61 📉 유진 시장 상황별 신호 고르기'), '📉 절 있음');
  assert.ok(!read('app/js/engine.js').includes('deskrg') && !read('app/js/broker.js').includes('deskrg'));
});
