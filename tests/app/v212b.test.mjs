// 🎯 v212b 유진 기술 → 데스크 가족 · 🌒 체결·호가 기술 그림자 증명 · 🔍 다인 감사 그림자 · 🤝 7명 · 6명 비교 되돌리기
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/desk.js');
const X = await import('../../app/js/desktechx.js');
const DU = await import('../../app/js/deskui.js');
const BK = await import('../../app/js/book.js');
const CS = await import('../../app/js/consensus.js');
const K = await import('../../app/js/cncard.js');
const { DT_BY, DT_VOTE, DT_SHADOW } = await import('../../app/js/desktech.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const DAY = 86400e3;

test('🎯 기술 기대: 코인 기록을 전체 코인 평균 쪽으로 줄임 (k=20) · 기대 > 0 인 기술만 화면', () => {
  const per = { 'KRW-A': { ids: { pv: { n: 80, mean: 0.3 }, tt: { n: 5, mean: 0.1 } } }, 'KRW-B': { ids: { pv: { n: 20, mean: -0.2 }, tt: { n: 100, mean: -0.1 } } } };
  const pool = X.techPool(per);
  assert.equal(pool.pv.n, 100); assert.equal(pool.pv.mean, 0.2);
  const ev = X.techEv(per, 'KRW-A', pool);
  assert.equal(ev.pv.s, +((80 * 0.3 + 20 * 0.2) / 100).toFixed(3));
  assert.ok(ev.tt.s < 0, '줄 5개뿐 · 전체 평균이 − → 기대 −');
  const b = X.bestTech(ev); assert.deepEqual(b.map(x => x.id), ['pv']); assert.equal(b[0].emoji, DT_BY.pv.emoji);
  assert.deepEqual(X.techEv({}, 'KRW-Z'), {}, '기록 없으면 빈 값');
});

test('🎯 봉 기술 → 가족: 이 코인 기대 > 0 · 막 닫힌 봉 · 값 0.3% 안 · 같은 표(🪃🔋⏬)는 하나', () => {
  const now = Date.UTC(2026, 11, 2, 3, 0), m5 = Math.floor(now / 60e3) - 5, m1 = Math.floor(now / 60e3) - 1;
  const h = (id, at, strength = 0.5, entry = 100) => ({ id, family: DT_BY[id].family, emoji: DT_BY[id].emoji, ko: DT_BY[id].ko, at, strength, entry });
  const ev = { c2: { s: 0.1, v: 'ok' }, ib: { s: 0.2, v: 'ok' }, tt: { s: -0.1, v: 'ok' }, pv: { s: 0.05, v: 'ok' }, zv: { s: 0.3, v: 'ok' } };
  const F = X.barFams([h('c2', m5, 0.6), h('ib', m5, 0.4), h('tt', m5), h('pv', m5 - 30), h('zv', m1)], ev, now, 100.1);
  assert.deepEqual(F.E.map(x => x.id).sort(), ['c2', 'zv'], 'e5dip 는 센 것 하나 · zv 는 따로');
  assert.equal(F.D.length, 0, '기대 − 인 기술은 안 셈'); assert.equal(F.A.length, 0, '오래된 봉 신호는 안 셈');
  assert.equal(X.barFams([h('c2', m5)], ev, now, 101).E.length, 0, '이미 0.3% 넘게 벗어남');
  assert.equal(F.E.find(x => x.id === 'zv').vote, 'vb');
});

test('🎯 합의 2개↑: 같은 표는 한 표 (💧 = 📏 vb · 〽 = 🎀 rb) · 표 없으면 예전처럼 가족 수', () => {
  assert.equal(X.voteMatch({ A: ['vb'], E: ['vb'] }), 1);
  assert.equal(X.voteMatch({ A: ['vb', 'pv'], E: ['vb'] }), 2);
  assert.equal(X.voteMatch({ A: ['e5dip'], D: ['e5dip'], E: ['e5dip', 'E'] }), 2);
  // A(📐 vb) + E(💧 zv = vb) 둘뿐 + B: 3가족이지만 표 2개
  const f = { A: 1, B: 1, E: 1, F: 1 };
  assert.equal(D.deskConf(f).n, 3);
  assert.equal(D.deskConf(f, { A: ['vb'], B: ['B'], E: [DT_VOTE.zv] }).n, 2);
  assert.equal(D.deskConf({ A: 1, E: 1, F: 1, B: 0, C: 1 }, { A: ['vb'], E: ['vb'], C: [] }).ok, true, 'C 근거 없음 → C 자체 표');
  assert.equal(D.deskConf({ A: 1, E: 1, F: 1, C: 1 }, { A: ['vb'], E: ['vb'], C: ['vb'] }).ok, false, '모두 같은 표 → 1개');
});

test('🌒 체결·호가 기술: 40줄 · 평균 > 0 · t ≥ 2 · 🧪 ✗ 아님 → 그때부터 B·C 로 셈', () => {
  const rows = n => Array.from({ length: n }, (_, i) => ({ t: Date.now() - (n - i) * 3600e3, id: 'cv', m: 'KRW-A', net: i % 3 ? 0.4 : -0.1 }));
  assert.equal(X.flowProof(rows(39), 'cv').live, false);
  assert.match(X.flowProof(rows(39), 'cv').why, /39\/40/);
  assert.equal(X.flowProof(rows(60), 'cv').live, true);
  assert.equal(X.flowProof(rows(60).map(r => ({ ...r, net: -r.net })), 'cv').live, false);
  assert.deepEqual([...X.flowLive(rows(60))], ['cv']);
  assert.deepEqual(X.flowRows([{ t: 1, v: 5e6, b: 1, p: 100 }, { t: 2, v: 1, b: 0 }]), [[1, 5e6, true, 100]], '값 없는 옛 기록은 뺌');
});

// 🕛 v226.10 어제 한국 낮 12시 기준 (자정 근처에 돌리면 i분씩 더한 줄이 다음 날로 넘어가 '2일'이 3일이 되던 것)
const NOON = Math.floor((Date.now() + 9 * 3600e3) / DAY) * DAY - 9 * 3600e3 + 12 * 3600e3 - DAY;
const rowsDn = (n, days, net, dn = 'N', t0 = NOON - days * DAY) => Array.from({ length: n }, (_, i) => ({ t: t0 + Math.floor(i * days / n) * DAY + i * 60e3, m: 'KRW-A', net: net(i), fill: 1, dn }));
test('🔍 다인 감사 그림자 → 실전: 막았을 줄 30줄 · 3일 · 평균 < 0 · t ≤ −2 · 🧪 · 실전 뒤 최근 20줄 평균 ≥ 0 이면 되돌림', () => {
  const bad = i => (i % 4 ? -0.4 : 0.1);
  assert.equal(X.dnStep({}, rowsDn(29, 4, bad)).s.live, false);
  assert.equal(X.dnStep({}, rowsDn(40, 2, bad)).s.live, false, '날짜 2일뿐');
  assert.equal(X.dnStep({}, rowsDn(40, 4, bad, 'B')).s.live, false, '통과시킨 줄은 안 셈');
  const r = X.dnStep({}, rowsDn(40, 4, bad)); assert.equal(r.s.live, true); assert.equal(r.change.kind, 'live');
  assert.match(X.dnChip(r.s), /실전/); assert.match(X.dnChip({}), /🔍 다인 감사 그림자 0\/30/);
  // 실전 뒤 막은 줄 20줄 평균 ≥ 0 → 되돌림 (cut 뒤로만 다시)
  const after = rowsDn(20, 1, () => 0.3, 'W', r.s.at + 1000);
  const b = X.dnStep(r.s, [...rowsDn(40, 4, bad), ...after], r.s.at + 2 * DAY); assert.equal(b.s.live, false); assert.equal(b.change.kind, 'back');
  assert.equal(X.dnStep(b.s, [...rowsDn(40, 4, bad), ...after], r.s.at + 3 * DAY).s.live, false, '되돌린 뒤엔 그 뒤 줄로만');
});

function engine(o = {}) {
  const said = [], buys = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, deskMode: 'auto', deskMaxOpen: 3, inspectPanel: 'auto', ...o.cfg }); // 🔍 v228.103 기본 끔 → 감사 시험은 자동으로 고정
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px, plan) => { buys.push({ m, krw, px, plan }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  return { e, said, buys };
}
const XB = { name: '에이', why: 'VWAP 눌림', entry: 1000, ask: 1001, last: 1000, sp: 0.1, stopPct: 0.6, tg: 1.2, mkt: true, su: null, f: { A: 1, B: 1, C: 1, D: 1, F: 1 }, en: 0.4 };
const prove = m => S.save(D.DK.key, { rows: Array.from({ length: 30 }, (_, i) => ({ t: Date.now() - (40 - i) * 3600e3, m, net: i % 2 ? 0.6 : 0.1, fill: 1 })), open: [] });

test('🔍 데스크 매수 감사: 그림자면 다인이 막아도 삼 (기록만) · 실전이면 안 사기·🪝 대기 → 안 삼 · 못 보면 예전 그대로', async () => {
  mem.clear(); prove('KRW-A');
  // 그림자: 판정이 'N' 이어도 삼
  let { e, buys } = engine(); e.inspDesk = () => ({ v: 'N', P: 0, C: 1, pv: 3 });
  let r = await e.deskTry('KRW-A', { ...XB, sh: { at: Date.now(), dn: 'N' } }); assert.ok(r.pos); assert.equal(buys.length, 1);
  // 실전
  const ds = D.dsLoad(); ds.dn = { live: true, at: Date.now() - DAY }; S.save(D.DK.stKey, ds);
  ({ e, buys } = engine()); e.inspDesk = () => ({ v: 'N', P: 0, C: 1, pv: 3 }); e.dkPick = { 'KRW-A': { at: Date.now(), pick: { market: 'KRW-A' } } };
  r = await e.deskTry('KRW-A', XB); assert.match(String(r.no), /다인 감사: 안 사기/); assert.equal(buys.length, 0);
  ({ e, buys } = engine()); r = await e.deskTry('KRW-A', { ...XB, sh: { at: Date.now(), dn: 'W' } }); assert.match(String(r.no), /🪝 대기/); assert.equal(buys.length, 0);
  ({ e, buys } = engine()); e.inspDesk = () => ({ v: 'B', P: 1, C: 0, pv: 3 }); e.dkPick = { 'KRW-A': { at: Date.now(), pick: { market: 'KRW-A' } } };
  r = await e.deskTry('KRW-A', XB); assert.ok(r.pos); assert.equal(buys.length, 1, '통과면 삼');
  ({ e, buys } = engine()); e.inspDesk = () => null; r = await e.deskTry('KRW-A', XB); assert.ok(r.pos, '다인이 못 보면 예전 그대로');
  // 관문은 그대로: block 이면 다인과 상관없이 안 삼
  ({ e, buys } = engine()); e.block = () => '하루 손실 한도'; e.inspDesk = () => ({ v: 'B' }); r = await e.deskTry('KRW-A', XB); assert.match(String(r.no), /하루 손실/); assert.equal(buys.length, 0);
});

test('🔍 감사 판정은 그림자 줄에 (회의 묶음 inspM 은 안 건드림) · ⚙ 다인 끔이면 안 봄', async () => {
  mem.clear();
  const { e } = engine(); const memo = { snap: 1 }; e.inspM = memo;
  e.inspDesk = () => ({ v: 'W', P: 0, C: 1, pv: 2 }); e.dkPick = { 'KRW-A': { at: Date.now(), pick: { market: 'KRW-A' } } };
  const sh = { at: Date.now(), m: 'KRW-A' };
  const r = await e.deskAudit('KRW-A', sh); assert.equal(r.v, 'W'); assert.equal(sh.dn, 'W'); assert.equal(e.inspM, memo);
  const { e: e2 } = engine({ cfg: { inspectPanel: 'off' } }); assert.equal(e2.inspDesk({ market: 'KRW-A' }), null);
  assert.equal(await e2.deskAudit('KRW-A', {}), null);
});

test('🎯 1초 판단: 증명 안 된 체결 기술은 가족에 안 셈 · 기대 + 봉 기술은 셈 (그림자 줄에 기술 id)', () => {
  mem.clear(); BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], Date.now());
  const { e } = engine(), now = Date.now(), calls = [];
  const m5 = Math.floor(now / 60e3) - 5;
  e.dkS = { coins: ['KRW-A'], pins: [], prof: { 'KRW-A': { atrPct: 0.5, sK: 1, tK: 2, p: 0.9, pn: 400, bad: [] } }, tech: { 'KRW-A': { at: now, ids: { tt: { n: 200, mean: 0.3, se: 0.05, v: 'ok' } } } }, days: {}, cand: [], hist: [], selAt: now };
  e.prices = { 'KRW-A': 1000.5 };
  // A(📐) 없음 · D 없음 → 봉 기술 🗜 TTM(D) + E 없음 → (A 또는 E) 가 없어 안 삼
  e.dkC = { 'KRW-A': { T: { at: now, hits: [{ id: 'tt', family: 'D', emoji: '🗜', ko: 'TTM', at: m5, strength: 0.7, entry: 1001 }] }, swing: 996 } };
  e.dkFl = { 'KRW-A': [{ t: now - 5e3, v: 5e6, b: 1, p: 1001 }] };
  e.dkBk = { 'KRW-A': { units: [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], at: now } };
  e.dkBtc = [{ t: now - 5 * 60e3, p: 1e8 }]; e.prices['KRW-BTC'] = 1.001e8;
  e.deskTry = async (m, x) => { calls.push([m, x]); return {}; };
  e.deskAudit = async () => null;
  { const r0 = e.deskEval('KRW-A', now); assert.ok(r0 === null || r0.loose === 1, '자리·눌림 없음 → 원래 규칙으론 안 삼 (🎯 v226.31 셋 중 둘 완화 신호만)'); assert.equal(e.deskL().open.length, 0); }
  // 📐 자리 + 체결 + 🗜 추세 기술 → 신호 · 그림자 줄에 tk
  e.dkC['KRW-A'].A = { id: 'bo', ev: 0.3, at: now, px: 1001 }; e.dkC['KRW-A'].evAt = 0;
  const r = e.deskEval('KRW-A', now + 1e3); assert.ok(r, '신호'); assert.equal(r.f.D, true, '추세는 기술로');
  assert.equal(D.dkLoad().open[0].tk, 'tt');
});

test('🤝 7명 · 6명 비교: 하준이 엉뚱하면 짝 차이 < 0 · t ≤ −2 · 40줄 · 3일 → 6명 (저장) · 되돌린 뒤 7명이 같거나 나으면 다시 7명', () => {
  mem.clear();
  // 32일 줄: 하준(7번째) 표는 결과와 반대 · 나머지는 결과와 같은 쪽
  let sd = 7; const rnd = () => (sd = (sd * 1103515245 + 12345) % 2147483648) / 2147483648 - 0.5;
  const t0 = Date.parse('2026-11-20T00:00:00+09:00'), rows = [];
  for (let d = 0; d < 32; d++) for (let k = 0; k < 12; k++) {
    const t = t0 + d * DAY + k * 3600e3, y = rnd() * 2, s = Math.sign(y) || 1;
    const v = [s * 0.05, s, s, 0, rnd() > 0 ? 1 : -1, s, -s * 2];
    rows.push({ t, d: new Date(t + 9 * 3600e3).toISOString().slice(0, 10), y, v });
  }
  const days = ['2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21'];
  const P = CS.c67Pairs(rows, days); assert.ok(P.length >= 40, P.length);
  const st = CS.c67Stat(P); assert.ok(st.m < 0 && st.t <= -2, JSON.stringify(st));
  const { s, change } = CS.c67Step({}, P, Date.parse('2026-12-22T10:00:00+09:00'));
  assert.equal(change.kind, 'six'); assert.equal(s.use, 6); assert.match(CS.c67Text(change), /6명으로 되돌림/);
  CS.c67Save(s); assert.equal(CS.c67Use(), 6); assert.match(CS.c67Chip(), /6명으로 되돌림/);
  // 6명이면 합의 표는 6칸 (n 6)
  const m6 = CS.csTrain(rows.map(r => ({ ...r, v: r.v })), null, 6); S.save(CS.CN_KEY, { ...CS.csTrain(rows), at: Date.now(), m6 });
  const b = CS.csBoard([{ market: 'KRW-A', parts: { NOVA: 1, TARO: 1, DIANA: 0, VIBE: 1, LEVI: 1, TAPE: -2 }, knn: 0.05 }], { cfg: {} });
  assert.equal(b.get('KRW-A').n, 6);
  // 되돌린 뒤 줄: 7명이 같거나 나음 → 다시 7명
  const later = Array.from({ length: 45 }, (_, i) => ({ t: 0, d: ['2026-12-23', '2026-12-24', '2026-12-25'][i % 3], s: 0.01 }));
  const r2 = CS.c67Step(s, [...P, ...later]); assert.equal(r2.change.kind, 'seven'); assert.equal(r2.s.use, 7);
  // 모자라면 그대로
  assert.equal(CS.c67Step({}, P.slice(0, 30)).change, null);
});

test('🤝 합의 카드 칩 · 연결 · 서비스 워커', () => {
  mem.clear();
  assert.match(K.cnCardHtml(null), /7명 · 6명 비교 0\/40/);
  assert.match(read('app/js/tourney.js'), /c67Step\(cs, c67Pairs\(RW\(\), days/);
  assert.match(read('app/js/tourney.js'), /m6 = csTrain\(R, H, NS6\)/);
  const sw = read('app/sw.js'); for (const f of ['desk', 'deskui', 'desktech', 'desktech2', 'desktechx', 'grad', 'exitx', 's2code']) assert.ok(sw.includes(`'js/${f}.js'`), f);
  assert.match(sw, /const V = 'pt-v228.166'/);
  assert.match(read('app/js/inspect.js'), /inspDesk\(pick, now = Date\.now\(\)\)/);
  // 유진 카드: 다인 감사 그림자 · 체결 기술 · 잘 맞는 기술
  S.save(D.DK.stKey, { coins: ['KRW-A'], pins: [], prof: {}, tech: { 'KRW-A': { at: 1, ids: { pv: { n: 100, mean: 0.2 } } } }, days: {}, hist: [], cand: [], selAt: Date.now() });
  const html = DU.deskCardHtml({ cfg: { deskMode: 'auto', mode: 'live' } });
  assert.match(html, /🔍 다인 감사 그림자 0\/30/); assert.match(html, /🌒 체결·호가 기술/); assert.match(html, /잘 맞는 기술/); assert.match(html, new RegExp(DT_BY.pv.ko));
  for (const id of DT_SHADOW) assert.ok(html.includes(DT_BY[id].emoji), id);
});
