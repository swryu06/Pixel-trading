// 🔓 v228.60 유진 '다른 매수 중' 못 삼 고침: 잠금이 풀리면 바로 (관문 전부 다시) · 진짜 이유 (이미 보유 중) · 완화 신호도 60초 재시도
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/desk.js');
const BK = await import('../../app/js/book.js');
const R = await import('../../app/js/deskres.js');
const N = await import('../../app/js/notify.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));

// 진짜 엔진 (deskTry → codeBuy → broker.buy) · broker.buy 만 바꿔 끼움 · 기다림은 짧게 (0.02초마다 · 최대 0.6초)
function engine(o = {}) {
  const said = [], buys = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, deskMode: 'auto', deskMaxOpen: 3, maxLossPct: 2.5, tgOn: false, ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px, plan) => { buys.push({ m, krw, px, plan, at: Date.now(), lock: { codeIn: e.codeIn, csIn: e.csIn, buyN: e.buyN } }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  e.dkWaitMs = o.waitMs ?? 600; e.dkWaitStep = 20;
  e.timer = { fake: 1 }; // 근무 중 (가짜 · clearInterval 해도 무해)
  assert.equal(R.drInstall(e), true);
  return { e, said, buys };
}
const now0 = Date.now();
const goodA = Array.from({ length: 5 }, (_, i) => ({ m: 'KRW-A', t: now0 - 2 * 86400e3 + i * 40 * 60e3, net: 0.5 }));
const book = (ask = 1001) => BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: ask, bid_size: 300, ask_size: 100 }], Date.now());
const fresh = (ask = 1001) => { mem.clear(); R.drTgReset(); N.tgReset(); book(ask); S.save(D.DK.key, { rows: goodA, open: [] }); };
const X0 = { name: '에이', why: 'VWAP 눌림', entry: 1000, ask: 1001, last: 1000, sp: 0.1, tg: 2.4, mkt: true, su: null, f: { A: 1, B: 1, C: 1, F: 1 }, en: 0.4, stopPct: 1.2 };
const outs = said => said.filter(l => /^DESK: (✅|✗) /.test(l));
const waits = said => said.filter(l => /^DESK: ⏳ /.test(l));

test('⏳ 다른 코드 매수 중 → 기다렸다가 풀리면 바로 삼 (기다리는 동안 잠금 안 잡음 · 겹친 주문 없음 · 결과 한 줄)', async () => {
  fresh(); const { e, said, buys } = engine();
  e.codeIn = 'KRW-Z'; let off = 0;
  setTimeout(() => { e.codeIn = null; off = Date.now(); }, 150);
  const p = e.deskTry('KRW-A', { ...X0, at: Date.now() });
  await sleep(60);
  assert.ok(!e.dkBuying, '기다리는 동안 데스크 잠금 안 잡음');
  assert.equal(buys.length, 0, '잠금 중엔 주문 없음');
  const r = await p;
  assert.ok(r.pos, JSON.stringify(r));
  assert.equal(buys.length, 1); assert.ok(off > 0 && buys[0].at >= off, '잠금이 풀린 뒤에 주문');
  assert.equal(buys[0].lock.codeIn, 'KRW-A', '주문 때는 자기 잠금만');
  assert.equal(waits(said).length, 1, said.join('\n')); assert.match(waits(said)[0], /^DESK: ⏳ 에이: 다른 매수 끝나면 바로 \(최대 1초\)$/);
  const o = outs(said); assert.equal(o.length, 1, said.join('\n')); assert.match(o[0], /^DESK: ✅ 에이 체결 /);
  assert.equal(e.dkWait.size, 0, '기다림 표시 지움');
});

test('⏳ 45초 기본 · 신호 5분 창 안에서만 · ⚙ deskRty 끔이면 예전처럼 바로 못 삼', async () => {
  assert.equal(D.BW.maxMs, 45e3); assert.equal(D.BW.stepMs, 500);
  for (const w of ['다른 데스크 매수 중', '다른 코드 매수 중', '다른 빠른 매수 중', '회의·선발대 매수 주문이 도는 중']) assert.ok(D.BW.busy.test(w), w);
  for (const w of ['이미 보유', '새 매수 멈춤', '그새 다른 길이 삼']) assert.ok(!D.BW.busy.test(w), w);
  fresh(); let { e } = engine(); e.dkWaitMs = undefined;
  let t = Date.now(), b = e.deskWaitPlan('KRW-A', { at: t }, t); assert.equal(b.end, t + 45e3);
  e.dkWait.clear(); b = e.deskWaitPlan('KRW-A', { at: t - D.DK.sigMs + 10e3 }, t); assert.equal(b.end, t + 10e3, '신호 창 끝까지만');
  e.dkWait.clear(); assert.equal(e.deskWaitPlan('KRW-A', { at: t - D.DK.sigMs }, t), null, '창이 끝났으면 안 기다림');
  e.dkWait.add('KRW-A'); assert.equal(e.deskWaitPlan('KRW-A', { at: t }, t), null, '코인마다 한 명');
  // ⚙ 끔
  fresh(); let g = engine({ cfg: { deskRty: 'off' } }); g.e.codeIn = 'KRW-Z';
  t = Date.now(); const r = await g.e.deskTry('KRW-A', { ...X0, at: t });
  assert.equal(r.no, '다른 코드 매수 중'); assert.ok(Date.now() - t < 200, '바로'); assert.equal(waits(g.said).length, 0); assert.equal(g.buys.length, 0);
});

test('⏳ 시간이 다 되면 그대로 못 삼 · 이유는 다른 매수 중 · 60초 뒤 다시 (재시도 한 번) · 결과 한 줄', async () => {
  fresh(); const { e, said, buys } = engine({ waitMs: 700 });
  const at = Date.now(); e.dkC = { 'KRW-A': { sigAt: at } }; e.csIn = 'KRW-Z'; e.codeIn = 'KRW-Z';
  const r = await e.deskTry('KRW-A', { ...X0, at });
  assert.equal(r.no, '다른 코드 매수 중'); assert.equal(buys.length, 0);
  assert.ok(Date.now() - at >= 680, '기다렸음');
  assert.equal(e.dkC['KRW-A'].rty?.st, 'wait', '60초 재시도');
  const o = outs(said); assert.equal(o.length, 1, said.join('\n')); assert.match(o[0], /^DESK: ✗ 에이 못 삼: 다른 코드 매수 중 · 60초 뒤 다시$/);
  assert.equal(waits(said).length, 1);
});

test('🔓 진짜 이유: 이미 들고 있는 코인은 "이미 보유 중" (다른 매수 중보다 먼저) · 안 기다림 · 다시 안 함 · 사는 건 그대로 막힘', async () => {
  fresh(); const { e, said, buys } = engine(); e.cfg.deskAdd = 'off'; // ➕ v228.65 합친 뒤: 추가 매수 끔이면 예전 그대로 '이미 보유'
  e.st.positions = [{ market: 'KRW-A', via: 'desk', qty: 10, entry: 990, stop: 980, cost: 9900, dk: {} }];
  e.codeIn = 'KRW-Z';
  const at = Date.now(); e.dkC = { 'KRW-A': { sigAt: at } };
  const r = await e.deskTry('KRW-A', { ...X0, at });
  assert.equal(r.no, '이미 보유'); assert.equal(buys.length, 0); assert.ok(Date.now() - at < 300, '안 기다림');
  assert.equal(waits(said).length, 0);
  assert.equal(e.dkC['KRW-A'].rty, undefined, '재시도 안 함');
  const o = outs(said); assert.equal(o.length, 1); assert.match(o[0], /^DESK: ✗ 에이 못 삼: 이미 보유 중 · 다시 안 함$/);
  assert.equal(e.codeIn, 'KRW-Z', '잠금 값 그대로 (잠깐만 빼고 봄)');
  assert.equal(R.drReason('이미 보유'), '이미 보유 중');
  // ➕ v228.65 추가 매수 켬(기본): 보유 코인은 추가 매수 이유가 먼저 (다른 매수 중보다 · 안 기다림 · 잠금 그대로)
  { fresh(); const h = engine(); h.e.st.positions = [{ market: 'KRW-A', via: 'desk', qty: 10, entry: 990, stop: 980, cost: 9900, dk: {} }]; h.e.codeIn = 'KRW-Z'; const t0 = Date.now();
    const rh = await h.e.deskTry('KRW-A', { ...X0, at: t0 }); assert.match(rh.no, /^보유 중 · 추가 매수 조건 아님: /); assert.equal(h.buys.length, 0); assert.ok(Date.now() - t0 < 300, '안 기다림'); assert.equal(waits(h.said).length, 0); assert.equal(h.e.codeIn, 'KRW-Z'); }
  // 데스크 보유 수 한도도 먼저 (다른 데스크 매수 중보다)
  fresh(); const g = engine(); g.e.cfg.deskMaxOpen = 1; g.e.st.positions = [{ market: 'KRW-Q', via: 'desk', qty: 1, entry: 1, stop: 0.9 }]; g.e.dkBuying = true;
  const r2 = await g.e.deskTry('KRW-A', { ...X0, at: Date.now() }); assert.match(r2.no, /보유는 1개까지/); assert.equal(g.e.dkBuying, true, '남의 잠금 그대로');
  assert.equal(waits(g.said).length, 0);
});

test('⏳ 기다리는 사이 멈춤·데스크 꺼짐 → 그 이유로 그만 (주문 없음)', async () => {
  for (const [nm, f, re] of [['멈춤', e => { e.st.kill = true; }, /새 매수 멈춤/], ['꺼짐', e => { e.cfg.deskMode = 'off'; }, /꺼짐/], ['보유됨', e => { e.st.positions = [{ market: 'KRW-A', via: 'meet', qty: 1, entry: 1000, stop: 990 }]; }, /이미 보유/]]) {
    fresh(); const { e, said, buys } = engine({ waitMs: 2000 });
    e.codeIn = 'KRW-Z'; setTimeout(() => f(e), 60);
    const t = Date.now(), r = await e.deskTry('KRW-A', { ...X0, at: t });
    assert.match(String(r.no), re, nm); assert.equal(buys.length, 0, nm); assert.ok(Date.now() - t < 1000, `${nm}: 바로 그만`);
    const o = outs(said); assert.equal(o.length, 1, nm); assert.match(o[0], /^DESK: ✗ 에이 못 삼: .* · 다시 안 함$/, nm);
  }
});

test('⏳ 기다리는 사이 근무 멈춤·새로고침 멈춤 → 풀려도 주문 안 함 (결과 한 줄 · 근무 멈춤) · 멈춘 엔진은 아예 안 기다림', async () => {
  for (const [nm, f] of [['stop', e => e.stop()], ['halt', e => e.haltForReload()]]) {
    fresh(); const { e, said, buys } = engine({ waitMs: 2000 });
    e.codeIn = 'KRW-Z'; setTimeout(() => f(e), 60); setTimeout(() => { e.codeIn = null; }, 120);
    const t = Date.now(), r = await e.deskTry('KRW-A', { ...X0, at: t });
    await sleep(80);
    assert.match(String(r.no), /근무 멈춤/, nm); assert.equal(buys.length, 0, nm); assert.ok(Date.now() - t < 1000, `${nm}: 바로 그만`);
    assert.equal(waits(said).length, 1, nm);
    const o = outs(said); assert.equal(o.length, 1, `${nm}\n${said.join('\n')}`); assert.match(o[0], /^DESK: ✗ 에이 못 삼: 근무 멈춤 · 다시 안 함$/, nm);
    assert.equal(e.dkWait.size, 0, nm);
  }
  fresh(); const { e, said, buys } = engine({ waitMs: 2000 });
  e.stop(); e.codeIn = 'KRW-Z'; setTimeout(() => { e.codeIn = null; }, 60);
  const t = Date.now(), r = await e.deskTry('KRW-A', { ...X0, at: t });
  assert.equal(waits(said).length, 0, '멈춘 엔진은 안 기다림'); assert.equal(buys.length, 0); assert.ok(!r.pos); assert.ok(Date.now() - t < 300);
});

test('⏳ 풀린 뒤 관문 전부 다시: 값이 0.3% 넘게 움직였으면 · 기대가 모자라면 · 호가를 모르면 안 삼', async () => {
  // 값 움직임
  fresh(); let g = engine(); g.e.codeIn = 'KRW-Z';
  setTimeout(() => { book(1006); g.e.codeIn = null; }, 80);
  let r = await g.e.deskTry('KRW-A', { ...X0, at: Date.now() });
  assert.match(String(r.no), /^값이 움직임/); assert.equal(g.buys.length, 0);
  assert.match(outs(g.said)[0], /못 삼: 값이 움직임 \(0\.5%\) · ↩ 재진입 감시$/);
  // 기대 다시 셈 (기다린 뒤만)
  fresh(); g = engine(); g.e.codeIn = 'KRW-Z'; g.e.deskL = () => ({ rows: [] });
  setTimeout(() => { g.e.codeIn = null; }, 80);
  r = await g.e.deskTry('KRW-A', { ...X0, at: Date.now(), rt: 0.2, need: 5, cap: 1.2 });
  assert.match(String(r.no), /다시 센 기대 .* < 5%/); assert.equal(g.buys.length, 0);
  // 호가 모름 (기다린 뒤엔 지금 값을 꼭 봄)
  fresh(); g = engine(); g.e.codeIn = 'KRW-Z'; g.e.dkBk = {};
  setTimeout(() => { BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], Date.now() - 600e3); g.e.codeIn = null; }, 80);
  r = await g.e.deskTry('KRW-A', { ...X0, at: Date.now() });
  assert.equal(r.no, '기다린 뒤 호가 모름'); assert.equal(g.buys.length, 0);
});

test('⏳ 코인마다 한 명만 기다림 · 두 코인이 같이 깨도 주문은 하나씩 (겹친 주문 없음)', async () => {
  fresh(); BK.bookPut('KRW-B', [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], Date.now());
  S.save(D.DK.key, { rows: [...goodA, ...goodA.map(r => ({ ...r, m: 'KRW-B' }))], open: [] });
  const { e, said, buys } = engine();
  let inBuy = 0, maxIn = 0;
  const b0 = e.broker.buy; e.broker.buy = async (...a) => { inBuy++; maxIn = Math.max(maxIn, inBuy); await sleep(40); try { return await b0(...a); } finally { inBuy--; } };
  e.codeIn = 'KRW-Z';
  setTimeout(() => { e.codeIn = null; }, 100);
  const t = Date.now();
  const [r1, r2, r3] = await Promise.all([e.deskTry('KRW-A', { ...X0, at: t }), e.deskTry('KRW-A', { ...X0, at: t }), e.deskTry('KRW-B', { ...X0, name: '비', at: t })]);
  assert.equal(r2.no, '다른 코드 매수 중', '같은 코인 두 번째는 안 기다림');
  assert.equal(waits(said).length, 2, said.join('\n'));
  assert.equal(maxIn, 1, '주문은 하나씩');
  assert.ok(r1.pos || r3.pos, JSON.stringify([r1, r3]));
  assert.equal(outs(said).length, 3, '시도마다 결과 한 줄');
  assert.ok(buys.length >= 1);
});

test('🔁 완화 신호도 잠깐 막힘·주문 놓침이면 60초 뒤 한 번 (따로 셈 · 재시도의 재시도 안 함 · 값 이유는 안 함)', async () => {
  fresh(); const { e } = engine();
  const at = Date.now(); e.dkC = { 'KRW-A': { sigAt: 0, lsigAt: at } };
  const x = { ...X0, at, loose: ['B'], sh: { at, m: 'KRW-A' } };
  const p = e.deskRtyNote('KRW-A', x, { no: '다른 코드 매수 중' }, at);
  const c = e.dkC['KRW-A'];
  assert.ok(p); assert.equal(c.lrty.st, 'wait'); assert.equal(c.lrty.sig, at); assert.equal(c.lrty.sh, x.sh);
  assert.equal(c.lsigAt, at + 60e3 - D.DK.sigMs, '60초 뒤 완화 신호가 다시 남'); assert.equal(c.sigAt, 0, '원래 신호 시계는 그대로'); assert.equal(c.rty, undefined);
  assert.equal(e.deskRtyNote('KRW-A', x, { no: '다른 코드 매수 중' }, at), null, '같은 신호 한 번만');
  assert.equal(e.deskRtyNote('KRW-A', { ...x, rty: 1 }, { no: '다른 코드 매수 중' }, at), null, '재시도의 재시도 안 함');
  e.dkC['KRW-A'] = { lsigAt: at }; assert.equal(e.deskRtyNote('KRW-A', x, { no: '값이 움직임 (0.5%)' }, at), null, '값 이유는 아님');
  assert.equal(e.deskRtyNote('KRW-A', x, { no: '완화 꺼짐 (자동 되돌림)' }, at), null);
  const g = engine({ cfg: { deskRty: 'off' } }); g.e.dkC = { 'KRW-A': { lsigAt: at } }; assert.equal(g.e.deskRtyNote('KRW-A', x, { no: '다른 코드 매수 중' }, at), null, '⚙ 끔');
  // 결과 줄: 완화 표시 + 60초 뒤 다시
  fresh(); const k = engine({ waitMs: 0 }); k.e.dkC = { 'KRW-A': { lsigAt: at } }; k.e.deskLooseLive = () => ({ live: true }); k.e.codeIn = 'KRW-Z';
  await k.e.deskTry('KRW-A', { ...x });
  assert.match(outs(k.said)[0], /^DESK: ✗ 에이 못 삼: 다른 코드 매수 중 · 60초 뒤 다시 \(완화\)$/);
  // deskLooseSig: 다시 난 완화 신호는 첫 그림자 그대로 · rty 표시 · 관문은 그대로
  const src = read('app/js/desk.js');
  assert.match(src, /const lr = c\.lrty\?\.st === 'wait' && now - c\.lrty\.sig <= DK\.sigMs && deskRtyOf\(this\.cfg\) !== 'off' \? c\.lrty : null;/);
  assert.match(src, /if \(!lr\) v\.lopen\.push\(sh\);/);
  assert.match(src, /sh: lr\?\.sh \|\| sh, loose: lx\.tags,[^\n]*\.\.\.\(lr \? \{ rty: 1 \} : \{\}\) \};/); assert.match(src, /this\.deskTry\(m, xl, now\)\.catch/); // 🧠 v228.70 값은 xl 로 (점수도 같은 값)
});

test('🔓 소스: 잠금은 잠깐만 빼고 봄 (동기 · finally 로 되돌림) · 기다린 뒤 deskTry0 관문 처음부터 · engine.js·broker.js 안 건드림 · README · 버전', () => {
  const src = read('app/js/desk.js');
  assert.match(src, /finally \{ K\.forEach\(\(k, i\) => \{ this\[k\] = v\[i\]; \}\); \}/);
  assert.match(src, /if \(w === 'go'\) \{ now = Date\.now\(\); bw\.went = 1; continue; \}/);
  assert.match(src, /this\.dkBuying = true;\n    try \{\n      \/\/ 🔍 v212 다인 감사/, '잠금은 관문을 다 지난 뒤 바로 (await 없이)');
  assert.ok(!read('app/js/engine.js').includes('deskWaitPlan') && !read('app/js/broker.js').includes('deskWaitPlan'));
  assert.ok(read('app/README.md').split('\n## ').some(x => x.startsWith("v228.64 🔓 유진 '다른 매수 중' 못 삼 고침 (끝나면 바로 다시 · 진짜 이유 · 완화 신호도 60초 재시도)")));
  assert.ok(read('app/sw.js').includes('pt-v228.202'));
});
