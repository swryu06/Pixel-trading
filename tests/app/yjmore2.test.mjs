// 🟢📦 v228.68 유진 매수률 늘리기 (대표님: "유진 매수률 폭등")
//  🟢 신호 종류 증명: 데스크 전체 14일 · 60묶음↑ · 코인 8개↑ · 평균 > 0 · t > 2 → 🟢 아닌 코인도 그 종류 신호 ×0.5 · 자기 기록 손해·⛔ 는 막음 · 종류 20번 합 < 0 → 3일 쉼
//  📦 유진 자리: 동시 보유 5 → 10 (1~20) · 6번째↑ 자리 20번 합 < 0 → 3일 5개
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/desk.js');
const F = await import('../../app/js/deskfam.js');
const BK = await import('../../app/js/book.js');
const B = await import('../../app/js/backup.js');
const U = await import('../../app/js/settingsui.js');
const R = await import('../../app/js/deskres.js');
const SH = await import('../../app/js/srvhost.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

function engine(o = {}) {
  const said = [], buys = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 30, maxTradesPerDay: 50, deskMode: 'auto', maxLossPct: 2.5, ...o.cfg });
  if (o.cfg && 'deskMaxOpen' in o.cfg && o.cfg.deskMaxOpen === undefined) delete e.cfg.deskMaxOpen;
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = o.block || (() => '');
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px, plan) => { buys.push({ m, krw, px, plan }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  return { e, said, buys };
}
const now0 = Date.now(), H = 3600e3;
// 종류 A: 코인 8개 × 8묶음 (1시간 간격 · 이득) · 종류 E: 다른 코인들에서 크게 손해 → 데스크 전체 ⛔ (🟢 아닌 코인이 됨)
const coins8 = Array.from({ length: 8 }, (_, i) => `KRW-C${i}`);
const rowsA = (per = 8, net = i => 0.3 + (i % 3) * 0.1, cs = coins8) => cs.flatMap((m, j) => Array.from({ length: per }, (_, i) => ({ m, t: now0 - 3 * 86400e3 + j * 13 * 60e3 + i * H, net: net(i), fill: 1, f: 'ABD' })));
const rowsE = (n = 200) => Array.from({ length: n }, (_, i) => ({ m: `KRW-E${i % 10}`, t: now0 - 5 * 86400e3 + Math.floor(i / 10) * H, net: -0.6 - (i % 4) * 0.1, fill: 1, f: 'EBC' }));
const book = (m = 'KRW-A') => BK.bookPut(m, [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], Date.now());
const X0 = { name: '에이', why: 'VWAP 눌림', entry: 1000, ask: 1001, last: 1000, sp: 0.1, tg: 2.4, mkt: true, su: null, f: { A: 1, B: 1, C: 1, F: 1 }, en: 0.4, stopPct: 1.2 };
function fresh(rows = [...rowsA(), ...rowsE()], journal = []) { mem.clear(); book(); S.save(D.DK.key, { rows, open: [] }); S.save('journal', journal); }

test('🟢 순수: 종류 키 · 60묶음 · 코인 8개 · 평균 > 0 · t > 2 · 같은 코인 30분은 한 묶음', () => {
  assert.equal(F.famKeyOf('ABD'), 'A'); assert.equal(F.famKeyOf({ E: 1, B: 1 }), 'E'); assert.equal(F.famKeyOf('AE'), 'AE'); assert.equal(F.famKeyOf('BC'), ''); assert.equal(F.famKeyOf({ uplead: 1 }, 'uplead'), 'uplead');
  const p = F.famProof(F.famRows({ rows: rowsA(), now: now0 }));
  assert.equal(p.A.n, 64); assert.equal(p.A.coins, 8); assert.ok(p.A.m > 0 && p.A.t > 2); assert.equal(p.A.ok, true);
  assert.equal(F.famProof(F.famRows({ rows: rowsA(7), now: now0 })).A.ok, false, '56묶음 < 60');
  assert.equal(F.famProof(F.famRows({ rows: rowsA(10, undefined, coins8.slice(0, 7)), now: now0 })).A.ok, false, '코인 7개 < 8');
  assert.equal(F.famProof(F.famRows({ rows: rowsA(8, i => (i % 2 ? 1 : -0.9)), now: now0 })).A.ok, false, 't ≤ 2');
  // 같은 코인 10분 간격 두 줄 → 한 묶음 (겹침 안 셈)
  const dup = rowsA().flatMap(r => [r, { ...r, t: r.t + 10 * 60e3 }]); assert.equal(F.famProof(F.famRows({ rows: dup, now: now0 })).A.n, 64);
  // 14일 밖 · 관문 전(ev 0) · 넓은 손절 · 안 사진 줄은 안 셈
  assert.equal(F.famRows({ rows: [{ m: 'KRW-X', t: now0 - 15 * 86400e3, net: 1, fill: 1, f: 'A' }, { m: 'KRW-X', t: now0 - H, net: 1, fill: 1, f: 'A', ev: 0 }, { m: 'KRW-X', t: now0 - H, net: 1, fill: 1, f: 'A', wd: 1 }, { m: 'KRW-X', t: now0 - H, net: 0, fill: 0, f: 'A' }], now: now0 }).length, 0);
  // 👀·⚡ 그림자 + 일지 (종류 증명 · 👀 꼬리표만 종류가 남음)
  const R0 = F.famRows({ yj: [{ m: 'KRW-Y', t: now0 - H, net: 0.4, fill: 1, k: 'flow', ev: 1 }], trades: [{ via: 'desk', market: 'KRW-Y', pct: 0.5, at: new Date(now0 - H).toISOString(), ai: { fm: 'A' }, mode: 'live' }, { via: 'desk', market: 'KRW-Y', pct: 0.5, at: new Date(now0 - H).toISOString(), mode: 'live' }], mode: 'live', now: now0 });
  assert.deepEqual(R0.map(r => r.k), ['flow', 'A']);
  // 자기 기록 손해 (15묶음↑ · 평균 < 0 · t < −1)
  const own = Array.from({ length: 16 }, (_, i) => ({ m: 'KRW-A', t: now0 - 2 * 86400e3 + i * H, net: -0.4 - (i % 3) * 0.1 }));
  assert.match(F.famOwnNo(own, 'KRW-A'), /16묶음/); assert.equal(F.famOwnNo(own.slice(0, 14), 'KRW-A'), ''); assert.equal(F.famOwnNo(own, 'KRW-A', now0), '', 'since 뒤만');
  // 판정
  assert.equal(F.famElig({ cfg: {}, proof: p, k: 'A' }).ok, true);
  assert.match(F.famElig({ cfg: { deskFam: 'off' }, proof: p, k: 'A' }).why, /끔/);
  assert.match(F.famElig({ cfg: {}, proof: p, k: 'E' }).why, /기록 없음/);
  assert.match(F.famElig({ cfg: {}, proof: p, k: 'A', banned: '⛔ 손해' }).why, /⛔/);
  assert.match(F.famElig({ cfg: {}, proof: p, k: 'A', ownNo: '손해 쪽' }).why, /손해 쪽/);
  assert.equal(F.famSizeK(0.5), 0.25); assert.equal(F.famSizeK(1), 0.5); assert.equal(F.famSizeK(2), 0.5, '절대 안 키움');
  assert.equal(S.DEFAULT_SETTINGS.deskFam, 'on'); assert.equal(F.deskFamOf({}), 'on'); assert.equal(F.deskFamOf({ deskFam: 'off' }), 'off');
});

test('🟢 엔진: 🟢 아닌 코인 · 증명된 종류 → ×0.5 실전 (dk.fam · ai.fm · 결과 줄 종류 증명) · 증명 안 된 종류·자기 손해·끔은 막음', async () => {
  fresh();
  const { e, buys, said } = engine();
  assert.equal(D.coinProof(D.dkLoad().rows, 'KRW-A').live, false, '데스크 전체 ⛔ → 🟢 아님');
  R.drInstall(e);
  const r = await e.deskTry('KRW-A', { ...X0 });
  assert.ok(r?.pos, JSON.stringify(r)); assert.equal(buys.length, 1);
  assert.equal(r.pos.dk.fam, 1); assert.equal(r.pos.dk.fk, 'A'); assert.equal(r.pos.ai.fm, 'A');
  assert.match(r.pos.thesis, /🟢 종류 증명 ×0\.5/);
  assert.ok(said.some(s => /✅ 에이 체결 .*\(종류 증명\)/.test(s)), said.join('\n'));
  const ds = D.dsLoad(), today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); assert.equal(ds.days?.[today]?.fbuy, 1, '오늘 종류 매수');
  // 크기: 같은 신호를 🟢 코인으로 산 것의 절반
  mem.clear(); book(); S.save(D.DK.key, { rows: [{ m: 'KRW-A', t: now0 - H, net: 0.5 }], open: [] }); S.save('journal', []);
  const g = engine(); const r2 = await g.e.deskTry('KRW-A', { ...X0 }); assert.ok(r2?.pos); assert.equal(r2.pos.dk.fam, undefined);
  assert.ok(Math.abs(buys[0].krw / g.buys[0].krw - 0.5) < 0.02, `${buys[0].krw} / ${g.buys[0].krw}`);
  // 종류 E 신호는 증명 안 됨 → 안 삼
  fresh(); let x = engine(); let r3 = await x.e.deskTry('KRW-A', { ...X0, f: { E: 1, B: 1, C: 1, F: 1 } }); assert.match(r3.no, /이 코인 뺌/); assert.equal(x.buys.length, 0);
  // ⚙ 끔
  fresh(); x = engine({ cfg: { deskFam: 'off' } }); r3 = await x.e.deskTry('KRW-A', { ...X0 }); assert.match(r3.no, /이 코인 뺌/); assert.equal(x.buys.length, 0);
  // 자기 기록 손해 코인
  const own = Array.from({ length: 16 }, (_, i) => ({ m: 'KRW-A', t: now0 - 2 * 86400e3 + i * H, net: -0.4 - (i % 3) * 0.1, fill: 1, f: 'EB' }));
  fresh([...rowsA(), ...rowsE(), ...own]); x = engine(); r3 = await x.e.deskTry('KRW-A', { ...X0 }); assert.ok(!r3?.pos, JSON.stringify(r3)); assert.equal(x.buys.length, 0);
  assert.match(x.e.deskFamOk('KRW-A', 'A', Date.now(), true).why, /손해 쪽|⛔/);
  // 🟡 시험 매수는 그대로 시험 (종류 증명 표시 안 붙음)
  fresh(); x = engine(); const xt = { ...X0, trial: '시험' }; x.e.deskFamMark('KRW-A', xt); assert.equal(xt.fam, undefined);
  // 👀 업비트 먼저 (sk) 도 종류로 봄: 증명 안 됐으면 표시 안 함
  const xu = { ...X0, f: { uplead: 1 }, sk: 'uplead' }; x.e.deskFamMark('KRW-A', xu); assert.equal(xu.fam, undefined);
});

test('🟢 자동 되돌리기: 그 종류 실전 최근 20번 (10번↑) 합 < 0 → 그 종류 3일 쉼 · 유진 한 줄 한 번', async () => {
  const lose = Array.from({ length: 10 }, (_, i) => ({ via: 'desk', market: `KRW-Q${i}`, pct: -0.4, pnl: -400, at: new Date(now0 - (20 - i) * 60e3).toISOString(), mode: 'live', ai: { fm: 'A' } }));
  fresh(undefined, lose);
  const { e, said, buys } = engine();
  const z = e.deskFamOk('KRW-A', 'A', Date.now(), true); assert.equal(z.ok, false); assert.match(z.why, /쉼/);
  assert.equal(said.filter(s => /종류 증명 매수 최근 20번 합 -4%/.test(s)).length, 1, said.join('\n'));
  e.deskFamOk('KRW-A', 'A', Date.now(), true); assert.equal(said.filter(s => /종류 증명 매수 최근/.test(s)).length, 1, '한 번만');
  const r = await e.deskTry('KRW-A', { ...X0 }); assert.ok(!r?.pos); assert.equal(buys.length, 0);
  assert.ok(D.dsLoad().fam.off.A.until > Date.now() + 2.9 * 86400e3);
  // 9번이면 아직
  const ds = {}; assert.equal(F.famTick(ds, { mode: 'live' }, lose.slice(1), ['A'], now0).say.length, 0);
  // 3일 뒤 다시 (그 뒤 거래부터 셈)
  const d2 = { fam: { off: { A: { until: now0 - 1, sum: -4 } } } }; const t2 = F.famTick(d2, { mode: 'live' }, lose, ['A'], now0); assert.equal(d2.fam.off.A, undefined); assert.equal(d2.fam.from.A, now0); assert.equal(t2.say.length, 0);
});

test('📦 자리 5 → 10 (1~20) · 6번째↑ 자리 표시 · 20번 손해면 3일 5개', async () => {
  assert.equal(D.DK.maxOpen, 10); assert.equal(D.deskMaxOf({}), 10); assert.equal(D.deskMaxOf({ deskMaxOpen: 20 }), 20); assert.equal(D.deskMaxOf({ deskMaxOpen: 21 }), 10); assert.equal(D.deskMaxOf({ deskMaxOpen: 4 }), 4);
  assert.equal(S.DEFAULT_SETTINGS.deskMaxOpen, 10); assert.equal(S.DEFAULT_SETTINGS.maxOpen, S.DEFAULT_SETTINGS.maxOpen, '전체 보유 수는 그대로');
  const good = [{ m: 'KRW-A', t: now0 - H, net: 0.5 }];
  const P = n => Array.from({ length: n }, (_, i) => ({ market: `KRW-Z${i}`, via: 'desk', qty: 1, entry: 1, cost: 1, stop: 0.9 })); // 🔧 점검: cost 가 없으면 평가 손익이 NaN → 마지막 한도가 안 삼
  fresh(good); let { e } = engine({ cfg: { deskMaxOpen: undefined } });
  e.st.positions = P(9); assert.doesNotMatch(e.deskNo('KRW-A', Date.now()) || '', /보유는/);
  e.st.positions = P(10); assert.match(e.deskNo('KRW-A', Date.now()), /보유는 10개까지/);
  // 6번째↑ 자리로 산 거래 표시 (pos.dk.xs · 일지 ai.xs)
  fresh(good); let x = engine(); x.e.st.positions = P(5); let r = await x.e.deskTry('KRW-A', { ...X0 }); assert.ok(r?.pos, JSON.stringify(r)); assert.equal(r.pos.dk.xs, 1); assert.equal(r.pos.ai.xs, 1); assert.match(r.pos.thesis, /📦 6번째↑ 자리/);
  fresh(good); x = engine(); x.e.st.positions = P(4); r = await x.e.deskTry('KRW-A', { ...X0 }); assert.ok(r?.pos); assert.equal(r.pos.dk.xs, undefined); assert.equal(r.pos.ai?.xs, undefined);
  // 6번째↑ 자리 최근 10번 합 < 0 → 3일 5개 · 유진 한 줄
  const lose = Array.from({ length: 10 }, (_, i) => ({ via: 'desk', market: `KRW-Q${i}`, pct: -0.3, pnl: -300, at: new Date(now0 - (20 - i) * 60e3).toISOString(), mode: 'live', ai: { xs: 1 } }));
  fresh(good, lose); x = engine();
  x.e.st.positions = P(5); assert.match(x.e.deskNo('KRW-A', Date.now()), /보유는 5개까지 \(📦/);
  assert.equal(x.said.filter(s => /6번째 이상 자리 최근 20번 합 -3% → 3일 동안 동시 보유 5개/.test(s)).length, 1, x.said.join('\n'));
  x.e.st.positions = P(4); assert.doesNotMatch(x.e.deskNo('KRW-A', Date.now()) || '', /보유는/);
  // 직접 고른 4 는 자리 쉼과 상관없이 4
  x = engine({ cfg: { deskMaxOpen: 4 } }); assert.equal(x.e.deskMaxNow(Date.now()), 4);
  // 순수
  assert.equal(F.slotCap(10, null), 10); assert.equal(F.slotCap(10, { until: 1 }), 5); assert.equal(F.slotCap(3, { until: 1 }), 3);
  assert.equal(F.slotTick({}, { mode: 'live' }, lose.slice(1), now0).off, null, '9번이면 아직');
});

test('📋 장치 현황판 두 줄 · ☁️ 서버 stSlice → 폰 · ⚙ 네 곳 · 5 → 10 옮기기 · 백업 · 결과 줄', async () => {
  fresh(undefined, [{ via: 'desk', market: 'KRW-Q', pct: 0.4, pnl: 400, at: new Date(now0 - 60e3).toISOString(), mode: 'live', ai: { fm: 'A', xs: 1 } }]);
  const { e } = engine();
  const s = e.deskYjmLine(Date.now());
  assert.match(s, /^🟢 유진 신호 종류 증명: 열린 종류 1개 \(📐 자리\) · 오늘 종류 매수 0 · 최근 20번 합 \+0\.4% \(1번\)\n📦 유진 자리: 지금 0\/10 · 6번째 이상 자리 최근 20번 합 \+0\.4% \(1번\)$/);
  assert.equal(F.yjmOk(s), s); assert.equal(F.yjmOk('x'), ''); assert.match(F.yjmHtml(s), /<p class="note deskfam">🟢 유진 신호 종류 증명.*<br>📦 유진 자리/);
  const sl = SH.stSlice(e, { now: Date.now() }); assert.equal(sl.yjm, s);
  assert.match(read('app/js/viewer.js'), /st\.yjmView = yjmOk\(M\.yjm\)/);
  assert.match(read('app/js/main.js'), /function yjmBoard\(\) \{ try \{ return yjmHtml\(S\.srvView\?\.\(\) \? engine\.st\?\.yjmView : engine\.deskYjmLine/);
  assert.match(read('app/js/main.js'), /\/\* 🚀 거래량 늘리기 \*\/ \+ yjmBoard\(\) \/\* 🟢📦 v228\.68 \*\/ \+ (replayBoard\(\) \+ shpBoard\(\) \/\* ⏩🧹 v228\.69 \*\/ \+ )?sgBoard\(\)/); // ⏩🧹 v228.71 합침: 과거 기록 검사·그림자 정리 줄이 사이에 올 수 있음
  // ⚙ 네 곳 (기본 · 설정 줄 · 고르기 · 불러오기/저장)
  const row = U.SET_META?.deskFam || read('app/js/settingsui.js').match(/deskFam: \['proof', '([^']+)', '([^']+)'\]/).slice(1);
  const [lb, hint] = Array.isArray(row) && row.length === 2 ? row : [row[1], row[2]];
  assert.ok(lb.length <= 24 && hint.length <= 40, `${lb} · ${hint}`);
  const html = read('app/index.html');
  assert.match(html, /<select name="deskFam"><option value="on">/);
  assert.match(html, /<select name="deskMaxOpen">.*<option value="10">10개 \(추천\)<\/option>.*<option value="20">20개<\/option><\/select>/);
  const main = read('app/js/main.js');
  assert.match(main, /f\.elements\.deskFam\.value = c\.deskFam === 'off' \? 'off' : 'on'/); assert.match(main, /c\.deskFam = f\.elements\.deskFam\.value === 'off' \? 'off' : 'on'/);
  assert.match(main, /DMX_OPTS = Array\.from\(\{ length: 20 \}, \(_, i\) => i \+ 1\)/);
  assert.match(main, /engine\.cfg\?\.desk10Say\) \{ ui\.say\('DESK', S\.DESK10_SAY\)/);
  // 5 → 10 옮기기 (예전 기본 5 · 없음 → 10 · 직접 고른 값 그대로)
  assert.deepEqual(S.desk10Fix({ deskMaxOpen: 5 }), { deskMaxOpen: 10, desk10Say: 1, desk10V: 1 });
  assert.deepEqual(S.desk10Fix({}), { deskMaxOpen: 10, desk10V: 1 });
  assert.deepEqual(S.desk10Fix({ deskMaxOpen: 3 }), { deskMaxOpen: 3, desk10V: 1 });
  mem.clear(); mem.set('pt.settings', JSON.stringify({ deskMaxOpen: 5, desk5V: 1 })); assert.equal(S.desk10(), 10); assert.equal(JSON.parse(mem.get('pt.settings')).desk10Say, 1);
  mem.set('pt.settings', JSON.stringify({ deskMaxOpen: 5, desk10V: 1 })); assert.equal(S.desk10(), 0, '옮긴 뒤 다시 5 를 고르면 그대로');
  assert.equal(S.DEFAULT_SETTINGS.desk10V, 1);
  assert.match(read('app/js/backup.js'), /if \(!\(o\.desk10V >= 1\)\) desk10Fix\(o\)/);
  assert.ok(read('app/sw.js').includes("'js/deskfam.js'"));
  assert.match(read('app/js/deskres.js'), /\(x\?\.fam \? ' \(종류 증명\)' : ''\)/);
  assert.ok(B.LEVER_KEYS.includes('deskRes'), '새 저장 칸 없음 (deskSt 안)');
  assert.match(read('app/README.md'), /^## v228\.\d+ 🟢 유진 신호 종류 증명 \(안 증명된 코인도 절반 크기\) · 📦 유진 자리 5 → 10$/m);
});

// v228.68 검사 고침
test('🔧 검사: 카드 상한 = 지금 상한 · ⚙ 1~20 모두 · 3 → 5 → 10 알림 한 번', async () => {
  const { deskCardHtml } = await import('../../app/js/deskui.js');
  const cfg = { deskMode: 'auto', deskMaxOpen: 10, mode: 'live' };
  mem.clear();
  assert.match(deskCardHtml({ cfg }), /동시 보유 10개까지 ·/);
  const h5 = deskCardHtml({ cfg, cap: 5 });
  assert.match(h5, /동시 보유 5개까지 \(📦 6번째↑ 자리 손해 → 3일 5개\)/);
  assert.match(deskCardHtml({ cfg: { ...cfg, deskMaxOpen: 3 }, cap: 3 }), /동시 보유 3개까지 ·/);
  assert.match(read('app/js/main.js'), /light: deskLt\(\), cap: \(\(\) => \{ try \{ return engine\.deskMaxNow\?\.\(\) \?\? null;/);
  const html = read('app/index.html'), sel = html.match(/<select name="deskMaxOpen">(.*?)<\/select>/)[1];
  assert.deepEqual([...sel.matchAll(/value="(\d+)"/g)].map(x => +x[1]), Array.from({ length: 20 }, (_, i) => i + 1));
  assert.deepEqual(S.desk10Fix(S.desk5Fix({ deskMaxOpen: 3 })), { deskMaxOpen: 10, desk10Say: 1, desk5V: 1, desk10V: 1 });
  assert.equal(S.desk10Fix({ deskMaxOpen: 4, desk5Say: 1 }).desk5Say, undefined);
});
