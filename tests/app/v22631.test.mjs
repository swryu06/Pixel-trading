// v226.31: 🎯 유진 사는 조건 완화 (바로 실전 · 완화 매수는 반만 · 최근 실전 완화 15번 합계 마이너스면 자동 원래대로)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const D = await import('../../app/js/desk.js');
const L = await import('../../app/js/deskloose.js');
const BK = await import('../../app/js/book.js');
const B = await import('../../app/js/backup.js');
const DU = await import('../../app/js/deskui.js');
const { codeSize } = await import('../../app/js/codebuy.js');
const { Engine } = await import('../../app/js/engine.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

function engine(o = {}) {
  const said = [], buys = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => (k === 'say' ? (a, t) => said.push(`${a}: ${t}`) : () => {}) }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'live', style: 'scalp', protect: false, feePct: 0.04, slippagePct: 0.05, maxOpen: 5, maxTradesPerDay: 50, deskMode: 'auto', deskMaxOpen: 3, ...o.cfg });
  e.st.kill = false; e.st.pending = null; e.st.cash = 1e6; e.st.waits = []; e.st.day.aiKRW = 0; e.st.day.realized = 0; e.st.day.trades = 0;
  e.st.positions = []; e.st.orderIntents = []; e.st.coinBase = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  e.broker = { cashKRW: async () => 1e6, buy: async (st, m, krw, px, plan) => { buys.push({ m, krw, px, plan }); return { qty: krw / px, avg: px, cost: krw, fee: 0 }; } };
  e.api = { ticker: async () => [], warnings: async () => [], candles: async () => [], orderbook: async () => [] };
  return { e, said, buys };
}
// 데스크 판단 한 번: A(📐 자리) · B(체결 쏠림) · C(호가 우위) · F 켜짐 · D 는 주는 값 · E 없음
function evalOnce({ D: dk = { ok: false, e5: false }, cfg = {}, rows = null, hook = null } = {}) {
  mem.clear(); BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], Date.now());
  if (rows) S.save(D.DK.key, { rows, open: [] });
  const { e, said } = engine({ cfg }), now = Date.now(), tries = [];
  e.dkS = { coins: ['KRW-A'], pins: [], prof: { 'KRW-A': { atrPct: 0.5, sK: 1, tK: 2, p: 0.9, pn: 400, bad: [] } }, days: {}, cand: [], hist: [], selAt: now };
  e.prices = { 'KRW-A': 1000.5, 'KRW-BTC': 1.001e8 }; e.dkBtc = [{ t: now - 5 * 60e3, p: 1e8 }];
  e.dkFl = { 'KRW-A': [{ t: now - 5e3, v: 5e6, b: 1, p: 1001 }] };
  e.dkBk = { 'KRW-A': { units: [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], at: now } };
  e.deskTry = async (m, x) => { tries.push(x); return {}; }; e.deskAudit = async () => null;
  e.dkC = { 'KRW-A': { A: { id: 'bo', ev: 0.3, at: now, px: 1001 }, D: dk, DAt: now - 60e3, swing: 996 } };
  if (hook) hook(e, now);
  const r = e.deskEval('KRW-A', now);
  return { e, r, tries, said, v: e.deskL(), ds: e.deskS() };
}

test('① 완화 4가지: 각각 완화로만 넘는 경우 · 원래 기준(기본 인자)은 그대로', () => {
  // 2. B p80 → p70
  const br = Array.from({ length: 100 }, (_, i) => i / 100), samp = { br, val: Array(100).fill(1e6) }, fs1 = { br: 0.75, val: 5e6 };
  assert.equal(D.famB(fs1, samp).ok, false, '원래 p80(0.79) 못 넘음'); assert.equal(D.famB(fs1, samp, L.DL.pB).ok, true, '완화 p70(0.69) 넘음');
  assert.equal(D.famB(fs1, samp).p80, D.famB(fs1, samp, D.DK.p80).p80, '기본 인자 = 예전 p80');
  // 2. C p75 → p65 (위 5호가 매수 우위)
  const im = Array.from({ length: 100 }, (_, i) => i / 100);
  assert.equal(D.famC(0.7, im, null, 101).ok, false); assert.equal(D.famC(0.7, im, null, 101, L.DL.pC).ok, true);
  // 3. E −1.5σ → −1.2σ · RSI < 25 → < 30
  const ms = { vw: 100, sd: 1, rsiMin: 20, rev: true, lo60: 90, last: 98.7 };
  assert.equal(D.famE(ms, 98.7, 98.7).ok, false, '−1.3σ: 원래 아님'); assert.equal(D.famE(ms, 98.7, 98.7, 0, L.DL.eK, L.DL.eRsi).ok, true, '−1.2σ 완화 넘음');
  const ms2 = { ...ms, rsiMin: 27 };
  assert.equal(D.famE(ms2, 98.4, 98.4).ok, false, 'RSI 27: 원래 아님'); assert.match(D.famE(ms2, 98.4, 98.4).why, /≥ 25/);
  assert.equal(D.famE(ms2, 98.4, 98.4, 0, L.DL.eK, L.DL.eRsi).ok, true, 'RSI < 30 완화 넘음');
  assert.equal(D.famE({ ...ms, rsiMin: 31 }, 98.4, 98.4, 0, L.DL.eK, L.DL.eRsi).ok, false);
  // 4. D: 마지막 닫힌 5분봉 종가 > 5분 EMA20 (원래 ok 는 그대로)
  const n = 30, c = new Float64Array(n).fill(100), l = new Float64Array(n).fill(99); c[n - 1] = 101; l[n - 1] = 98; l[n - 4] = 98.5; // 저점 안 높아짐
  const S5 = { n, c, l, o: c, h: c, v: c };
  const d = D.famD(null, S5); assert.equal(d.ok, false); assert.equal(d.e5, true);
  c[n - 1] = 99; assert.equal(D.famD(null, S5).e5, false);
  // 1. 셋 중 둘 (+F 꼭 · 가족 2개↑)
  const base = { A: true, B: true, C: false, D: false, E: false, F: true };
  assert.equal(D.deskConf(base).ok, false, '원래: 추세·눌림 없음');
  let x = L.looseConf(base, null, {}); assert.equal(x.ok, true); assert.deepEqual(x.tags, ['셋 중 둘']); assert.equal(x.g, 2);
  x = L.looseConf({ ...base, F: false }, null, {}); assert.equal(x.ok, false, 'F 는 꼭');
  x = L.looseConf({ A: true, F: true }, null, {}); assert.equal(x.ok, false, '셋 중 하나뿐');
  x = L.looseConf({ E: true, F: true }, null, {}); assert.equal(x.g, 2); assert.equal(x.ok, false, 'E 하나로 두 묶음이어도 가족 2개 미만');
  // 완화 가족이 원래 세 묶음을 다 채우면 '셋 중 둘' 표시 없음
  x = L.looseConf({ A: true, C: true, F: true }, null, { D: true }); assert.equal(x.ok, true); assert.deepEqual(x.tags, ['5분 EMA20 위']);
  x = L.looseConf({ A: true, D: true, F: true }, null, { B: true }); assert.deepEqual(x.tags, ['체결 p70']);
  x = L.looseConf({ C: true, D: true, F: true }, null, { E: true }); assert.deepEqual(x.tags, ['눌림 −1.2σ·RSI<30']);
  x = L.looseConf({ A: true, D: true, F: true }, { A: ['bo'], D: ['D'] }, { C: true }); assert.equal(x.ok, true); assert.deepEqual(x.fv.C, ['C']);
  // 원래 넘는 신호는 원래 규칙 그대로 (완화는 원래 규칙을 못 넘을 때만 부름)
  assert.equal(D.deskConf({ A: true, B: true, D: true, F: true }).ok, true);
});

test('② 엔진: 원래 규칙 넘는 신호는 그대로 (원래 그림자 · 크기 표시 없음) · 완화로만 넘는 신호는 완화 그림자 + ×0.5 실전', () => {
  let { r, tries, v, ds } = evalOnce({ D: { ok: true, e5: false } });
  assert.ok(r && !r.loose); assert.equal(v.open.length, 1); assert.equal((v.lopen || []).length, 0); assert.equal(tries.length, 1); assert.equal(tries[0].loose, undefined);
  assert.equal(ds.days[Object.keys(ds.days)[0]].sig, 1);
  ({ r, tries, v, ds } = evalOnce({ D: { ok: false, e5: false } }));
  assert.equal(r.loose, 1, '셋 중 둘(A·B/C) + F → 완화'); assert.equal(r.live, true);
  assert.equal(v.open.length, 0, '원래 그림자에 안 넣음'); assert.equal(v.lopen.length, 1); assert.equal(v.lopen[0].lw, '셋 중 둘'); assert.equal(v.lopen[0].lv, 1);
  assert.equal(tries.length, 1); assert.deepEqual(tries[0].loose, ['셋 중 둘']);
  const d = ds.days[Object.keys(ds.days)[0]]; assert.equal(d.sig || 0, 0, '원래 신호 수 안 셈'); assert.equal(d.lsig, 1); assert.equal(d.lsh, 1);
  // D 완화(5분 EMA20 위): 원래 세 묶음 다 참 → '5분 EMA20 위'
  ({ r, tries, v } = evalOnce({ D: { ok: false, e5: true } }));
  assert.equal(r.loose, 1); assert.deepEqual(tries[0].loose, ['5분 EMA20 위']);
});

test('③ ⚙ deskLoose: off → 완화 신호는 그림자만 · on · 그림자 코인(⛔ 뺀 코인)은 완화도 그림자만 (loose 표시)', () => {
  let { r, tries, v } = evalOnce({ cfg: { deskLoose: 'off' } });
  assert.equal(r.loose, 1); assert.equal(r.live, false); assert.equal(tries.length, 0); assert.equal(v.lopen.length, 1); assert.equal(v.lopen[0].lv, undefined);
  ({ r, tries } = evalOnce({ cfg: { deskLoose: 'on' } })); assert.equal(r.live, true); assert.equal(tries.length, 1);
  ({ r, tries } = evalOnce({ cfg: { deskMode: 'shadow' } })); assert.equal(r.live, false); assert.equal(tries.length, 0, '⚙ 그림자만이면 완화도 안 삼');
  // ⛔ 확실히 손해인 코인 (원래 증명 그대로) → 완화도 그림자
  const bad = Array.from({ length: 40 }, (_, i) => ({ m: 'KRW-A', t: 1e12 + i * 3600e3, net: i % 2 ? 0.2 : -0.5, fill: 1, win: i % 2 }));
  assert.equal(D.coinProof(bad, 'KRW-A').live, false);
  let o = evalOnce({ rows: bad }); assert.equal(o.r.loose, 1); assert.equal(o.r.live, false); assert.equal(o.tries.length, 0); assert.equal(o.v.lopen.length, 1, '완화 그림자로 기록');
  assert.equal(o.v.rows.length, 40, '원래 그림자 줄은 그대로');
  assert.equal(L.deskLooseOf({}), 'auto'); assert.equal(L.deskLooseOf({ deskLoose: 'on' }), 'on'); assert.equal(L.deskLooseOf({ deskLoose: 'x' }), 'auto');
});

test('④ 크기: 완화 매수 ×0.5 (첫 20번 ×0.5 와 곱함) · 말 · 보유·일지 표시 · 최소 주문 5,000원 아래면 안 삼', async () => {
  mem.clear(); BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], Date.now());
  const X0 = { name: '에이', why: 'VWAP 눌림', entry: 1000, ask: 1001, last: 1000, sp: 0.1, stopPct: 0.6, tg: 1.2, mkt: true, su: null, f: { A: 1, B: 1, C: 1, F: 1 }, en: 0.4 };
  let { e, buys, said } = engine(); let r = await e.deskTry('KRW-A', X0); assert.ok(r.pos); const k1 = buys[0].krw;
  assert.equal(r.pos.dk.loose, undefined);
  ({ e, buys, said } = engine()); r = await e.deskTry('KRW-A', { ...X0, loose: ['셋 중 둘', '체결 p70'] }); assert.ok(r.pos, JSON.stringify(r));
  assert.ok(Math.abs(buys[0].krw - k1 * 0.5) <= 2, `${buys[0].krw} vs ${k1}`); assert.equal(r.pos.dk.loose, 1); assert.equal(r.pos.dk.lw, '셋 중 둘·체결 p70');
  assert.ok(said.some(s => s.includes('🎯 에이 완화 조건으로 반만 삽니다 (셋 중 둘 · 체결 p70)')), said.join('\n'));
  assert.equal(L.looseSizeK(0.5), 0.25); assert.equal(L.looseSizeK(1), 0.5);
  // 최소 주문: 크기 × 0.25 가 5,000원 아래면 안 삼 (codeSize → codeBuy '최소 주문')
  assert.match(codeSize({ krw: 18000, maxLossKRW: 100 }, L.looseSizeK(0.5)).reject, /최소 주문/);
  assert.equal(codeSize({ krw: 40000, maxLossKRW: 100 }, L.looseSizeK(0.5)).reject, undefined);
  assert.match(read('app/js/codebuy.js'), /if \(sz\.krw < 5000\) return \{ no: '최소 주문' \}/);
  // 일지: trade.dk.loose
  assert.match(read('app/js/engine.js'), /if \(pos\.dk\?\.loose\) trade\.dk = \{ \.\.\.\(trade\.dk \|\| \{\}\), loose: 1/);
});

const lt = (pnl, i, o = {}) => ({ via: 'desk', market: 'KRW-A', mode: 'live', at: new Date(1.7e12 + i * 60e3).toISOString(), pnl, pct: pnl / 1000, dk: { loose: 1 }, ...o });
test('⑤ 자동 되돌리기: 최근 실전 완화 15번 합 < 0 → 끔 (저장 · 한 번 말함) · 15번 전엔 안 끔 · on 은 안 끔 · 다시 auto 고르면 다시 켬', () => {
  const cfg = { mode: 'live', deskLoose: 'auto' };
  let ds = {}, tr = Array.from({ length: 14 }, (_, i) => lt(-100, i));
  let r = L.looseTick(ds, cfg, tr, 2e12); assert.equal(r.live, true, '14번은 아직'); assert.equal(r.say, '');
  tr.push(lt(-100, 14), lt(500, 15, { dk: {} }) /* 원래 매수는 안 셈 */, lt(-9e3, 16, { mode: 'dry' }) /* 다른 모드 안 셈 */);
  r = L.looseTick(ds, cfg, tr, 2e12); assert.equal(r.live, false); assert.equal(r.say, '🎯 완화 매수 최근 15번 합계 −1,500원이라 원래 조건으로 돌아갑니다');
  assert.deepEqual(ds.loose.off, { at: 2e12, sum: -1500, n: 15 });
  r = L.looseTick(ds, cfg, tr, 2e12 + 1); assert.equal(r.live, false); assert.equal(r.say, '', '한 번만 말함');
  // 합 ≥ 0 이면 그대로 켬
  const ok = Array.from({ length: 15 }, (_, i) => lt(i === 0 ? 1400 : -100, i));
  assert.equal(L.looseTick({}, cfg, ok, 2e12).live, true);
  // 최근 15번만 (예전 큰 손실은 밀려남)
  assert.equal(L.looseTick({}, cfg, [lt(-9e4, -1), ...ok], 2e12).live, true);
  // on: 자동 되돌리기 없음
  assert.equal(L.looseTick({}, { ...cfg, deskLoose: 'on' }, tr, 2e12).live, true);
  assert.equal(L.looseTick({}, { ...cfg, deskLoose: 'off' }, [], 2e12).live, false);
  // 다시 켜기: auto → on → auto 고르면 off 지우고 그 뒤 거래부터 셈
  L.looseTick(ds, { ...cfg, deskLoose: 'on' }, tr, 2e12 + 5);
  r = L.looseTick(ds, cfg, tr, 2e12 + 10); assert.equal(r.live, true); assert.equal(ds.loose.off, undefined); assert.equal(ds.loose.from, 2e12 + 10);
  // 엔진: 저장 · 말 한 번
  mem.clear(); const { e, said } = engine(); S.save('journal', tr); e.cfg.deskLoose = 'auto';
  assert.equal(e.deskLooseLive(3e12).live, false); assert.equal(said.filter(s => /원래 조건으로 돌아갑니다/.test(s)).length, 1);
  assert.ok(D.dsLoad().loose?.off, '저장됨'); e.dkLz = null; e.deskLooseLive(3e12 + 1); assert.equal(said.filter(s => /원래 조건으로/.test(s)).length, 1);
});

test('⑤b 고침 2: 자동으로 꺼진 뒤 ⚙ 에서 다른 값 → 자동 저장 (사이 틱 없음 · 엔진 멈춤) → 다음 틱에 다시 켬 · 그냥 다시 저장은 안 켬', () => {
  const cfg = { mode: 'live', deskLoose: 'auto' }, tr = Array.from({ length: 15 }, (_, i) => lt(-10, i));
  const ds = {};
  assert.equal(L.looseTick(ds, cfg, tr, 2e12).live, false, '자동으로 꺼짐');
  // 바꾼 때가 끈 때보다 앞이면 그대로 꺼짐 (예전 저장 · 백업에서 돌아온 값)
  assert.equal(L.looseTick(ds, { ...cfg, deskLooseAt: 2e12 - 1 }, tr, 2e12 + 1e6).live, false);
  assert.equal(L.looseTick(ds, { ...cfg, deskLooseAt: 'x' }, tr, 2e12 + 1e6).live, false);
  // auto → on → auto 를 틱 없이 (설정 저장이 deskLooseAt 를 적음) → 한 번의 틱으로 다시 켬 · 그 뒤 거래부터 셈
  const r = L.looseTick(ds, { ...cfg, deskLooseAt: 2e12 + 5e5 }, tr, 2e12 + 1e6);
  assert.equal(r.live, true); assert.equal(r.ch, true); assert.equal(ds.loose.off, undefined); assert.equal(ds.loose.from, 2e12 + 5e5);
  // 그 뒤 새 완화 15번 합 < 0 이면 다시 끔 (같은 deskLooseAt 로는 다시 안 켬)
  const tr2 = [...tr, ...Array.from({ length: 15 }, (_, i) => ({ ...lt(-10, 0), at: new Date(2e12 + 6e5 + i * 1e3).toISOString() }))];
  assert.equal(L.looseTick(ds, { ...cfg, deskLooseAt: 2e12 + 5e5 }, tr2, 2e12 + 2e6).live, false);
  assert.equal(L.looseTick(ds, { ...cfg, deskLooseAt: 2e12 + 5e5 }, tr2, 2e12 + 3e6).live, false);
  // 엔진: 30초 메모도 deskLooseAt 바뀌면 다시 봄
  mem.clear(); const { e } = engine(); S.save('journal', tr); e.cfg.deskLoose = 'auto';
  assert.equal(e.deskLooseLive(3e12).live, false);
  e.cfg = { ...e.cfg, deskLooseAt: 3e12 + 1 }; assert.equal(e.deskLooseLive(3e12 + 2).live, true, '메모 무시하고 다시 켬');
  assert.equal(D.dsLoad().loose?.off, undefined, '저장됨');
  // main.js: 값이 바뀔 때만 deskLooseAt 적음 (다른 칸만 저장할 땐 안 켬)
  const mj = read('app/js/main.js');
  assert.match(mj, /const pv = \['auto', 'on', 'off'\]\.includes\(c\.deskLoose\) \? c\.deskLoose : 'auto'; c\.deskLoose = /);
  assert.match(mj, /if \(c\.deskLoose !== pv\) c\.deskLooseAt = Date\.now\(\);/);
});

test('⑥ 증명 분리: 완화 그림자·완화 실전은 원래 증명·고르기 증거·깊은 그림자에 안 섞임 (원래 숫자 그대로)', () => {
  const rows = Array.from({ length: 35 }, (_, i) => ({ m: 'KRW-A', t: 1e12 + i * 3600e3, net: (i % 3) * 0.2 - 0.1, fill: 1, win: i % 3 === 2 ? 1 : 0 }));
  const lrows = Array.from({ length: 50 }, (_, i) => ({ m: 'KRW-A', t: 1e12 + i * 600e3, net: -0.9, fill: 1, win: 0, lw: '셋 중 둘' }));
  const tr = [{ via: 'desk', market: 'KRW-A', mode: 'live', at: new Date(1e12).toISOString(), pct: 0.3, pnl: 30 }];
  const trL = [...tr, ...Array.from({ length: 10 }, (_, i) => ({ via: 'desk', market: 'KRW-A', mode: 'live', at: new Date(1e12 + i).toISOString(), pct: -1, pnl: -100, dk: { loose: 1 } }))];
  const p0 = D.coinProof(rows, 'KRW-A'), e0 = D.coinEvidence('KRW-A', rows, tr, null);
  assert.deepEqual(D.coinEvidence('KRW-A', rows, trL, null), e0, '완화 실전은 고르기 증거에 안 섞임');
  assert.deepEqual(D.coinProof(rows, 'KRW-A'), p0);
  assert.deepEqual(D.hitEst(null, rows, 0.6, 1.2), D.hitEst(null, rows, 0.6, 1.2));
  // 완화 그림자 걸음: 끝나면 v.lrows (원래 v.rows 는 그대로)
  mem.clear(); const { e } = engine(), now = Date.now();
  e.dkS = { coins: [], pins: [], prof: {}, days: {}, cand: [], hist: [], selAt: now };
  e.dkL = { rows: rows.map(r => ({ ...r })), open: [], lopen: [{ at: now - 2000, m: 'KRW-A', bid: 1000, ask: 1000, mk: 1, s: 0.5, tg: 1, rt: 0.2, st: 'wait', f: 'AB', lw: '셋 중 둘', lv: 1 }] };
  e.prices = { 'KRW-A': 1000 }; e.deskFast(now); e.prices['KRW-A'] = 1020; e.dkPx = { 'KRW-A': { lo: 1000, hi: 1020 } }; e.deskFast(now + 1000);
  assert.equal(e.dkL.lopen.length, 0); assert.equal(e.dkL.lrows.length, 1); assert.equal(e.dkL.lrows[0].why, 'target'); assert.equal(e.dkL.lrows[0].lw, '셋 중 둘'); assert.equal(e.dkL.lrows[0].lv, 1);
  assert.deepEqual(e.dkL.rows, rows, '원래 그림자 줄 하나도 안 바뀜');
  assert.deepEqual(D.coinProof(e.dkL.rows, 'KRW-A'), p0);
  // 깊은 그림자·공부 기록·다인 감사 그림자 안 만듦 (소스)
  assert.match(read('app/js/deskdeep.js'), /if \(cp && !x\.loose /);
  assert.match(read('app/js/desk.js'), /if \(!x\.loose\) try \{ sn = this\.deskStudySnap/);
  assert.match(read('app/js/desknote.js'), /!t\.dk\?\.loose/);
  // 저장: 완화 그림자도 잘라 둠
  const sv = D.dkSave({ rows: [], open: [], lrows: Array(D.DK.keep + 10).fill({ m: 'A', t: 1, net: 0 }), lopen: Array(D.DK.openMax + 5).fill({}) });
  assert.equal(sv.lrows.length, D.DK.keep); assert.equal(sv.lopen.length, D.DK.openMax);
});

test('⑦ 패널: 원래 vs 완화 (최근 7일 · 그림자·실전 횟수·승률·한 번 평균·합계) · 자동으로 끈 상태', () => {
  const now = Date.now();
  const v = { rows: [{ m: 'A', t: now - 1e3, net: 0.4, win: 1 }, { m: 'A', t: now - 2e3, net: -0.2, win: 0 }, { m: 'A', t: now - 9 * 86400e3, net: 5, win: 1 }], lrows: [{ m: 'A', t: now - 1e3, net: -0.3, win: 0 }] };
  const trades = [{ via: 'desk', mode: 'live', at: new Date(now - 1e3).toISOString(), pct: 1, pnl: 200 }, { via: 'desk', mode: 'live', at: new Date(now - 1e3).toISOString(), pct: -0.5, pnl: -50, dk: { loose: 1 } }];
  const st = L.looseStats({ ...v, trades, mode: 'live', now });
  assert.deepEqual(st.sh.o, { n: 2, win: 0.5, avg: 0.1, sum: 0.2 }); assert.equal(st.sh.l.n, 1);
  assert.equal(st.live.o.n, 1); assert.equal(st.live.l.n, 1); assert.equal(st.live.l.sum, -50); assert.equal(st.live.l.win, 0);
  let h = L.looseCardHtml({ cfg: { mode: 'live' }, ds: {}, v, trades, now });
  assert.match(h, /그림자 · 완화/); assert.match(h, /실전 · 원래/); assert.match(h, /최근 실전 완화 1\/15번 합계 −?-?50원/);
  h = L.looseCardHtml({ cfg: { mode: 'live' }, ds: { loose: { off: { sum: -1500 } } }, v, trades, now }); assert.match(h, /자동으로 원래 조건/);
  assert.match(DU.deskCardHtml({ cfg: { mode: 'live' }, ds: { coins: [], days: {} }, v, trades }), /완화 매수/);
});

test('⑧ ⚙ · 백업 · 버전', () => {
  assert.equal(S.DEFAULT_SETTINGS.deskLoose, 'auto');
  assert.match(read('app/index.html'), /<select name="deskLoose"><option value="auto">/);
  assert.match(read('app/js/main.js'), /c\.deskLoose = \['auto', 'on', 'off'\]/);
  assert.match(read('app/js/main.js'), /f\.elements\.deskLoose\.value = \['auto', 'on', 'off'\]/);
  assert.match(read('app/js/settingsui.js'), /deskLoose: \['proof', '🎯 유진 사는 조건 완화'/);
  // 백업: 설정(deskLoose) · 데스크 상태(자동으로 끈 기록) 같이 감
  const ls = { m: new Map([['pt.settings', JSON.stringify({ deskLoose: 'on', bithumbKey: 'x' })], ['pt.deskSt', JSON.stringify({ coins: [], loose: { off: { sum: -1 } } })]]) };
  ls.getItem = k => ls.m.get(k) ?? null; ls.key = i => [...ls.m.keys()][i] ?? null; Object.defineProperty(ls, 'length', { get: () => ls.m.size });
  const bk = B.makeBackup(ls);
  assert.equal(JSON.parse(bk.data.settings).deskLoose, 'on'); assert.equal(JSON.parse(bk.data.settings).bithumbKey, undefined);
  assert.deepEqual(JSON.parse(bk.data.deskSt).loose, { off: { sum: -1 } });
  assert.ok(S.IDB_KEYS.includes('deskLog'), '완화 그림자(v.lrows)는 deskLog 안 · 큰 저장소 백업 그대로');
  const sw = read('app/sw.js'); assert.match(sw, /^const V = 'pt-v228\.117';$/m); assert.ok(sw.includes("'js/deskloose.js'"));
  assert.match(read('app/js/update.js'), /APP_V = 'v228\.117'/);
  assert.match(read('app/README.md'), /## 🎯 v228\.13: 유진 사는 조건 완화/);
});

// ── 고침 1 (검사) ─────────────────────────────────────────────────────────
const ot = (pct, i, o = {}) => ({ via: 'desk', market: 'KRW-A', mode: 'live', at: new Date(1.7e12 + i * 60e3).toISOString(), pnl: pct * 100, pct, ...o });
test('⑨ 고침 1: 완화 거래는 원래 크기 단계(첫 20번 ×0.5 · 최근 20번)·실전 n/20·산 방식 성적에 안 섞임 · 원래만 있을 땐 숫자 그대로', () => {
  const L20w = Array.from({ length: 20 }, (_, i) => ot(0.5, i, { dk: { loose: 1, ent: 'mk' } }));
  assert.equal(D.deskSizeK(L20w, 'KRW-A', 'live'), D.DK.half, '완화 20번 이겨도 원래 매수는 ×0.5');
  assert.equal(D.liveCount(L20w, 'KRW-A', 'live'), 0);
  const O20w = Array.from({ length: 20 }, (_, i) => ot(0.5, i, { dk: { ent: 'mk' } })), L20l = Array.from({ length: 20 }, (_, i) => ot(-1, 20 + i, { dk: { loose: 1 } }));
  assert.equal(D.deskSizeK(O20w, 'KRW-A', 'live'), 1); assert.equal(D.deskSizeK([...O20w, ...L20l], 'KRW-A', 'live'), 1, '완화 손실도 원래 졸업을 안 바꿈');
  assert.equal(D.liveCount([...O20w, ...L20l], 'KRW-A', 'live'), 20);
  // 원래만 있을 때 예전 식 그대로
  const mix = Array.from({ length: 25 }, (_, i) => ot(i % 3 ? 0.3 : -0.8, i));
  const old = T => { const x = T.filter(t => t.market === 'KRW-A'); return x.length < 20 ? 0.5 : x.slice(-20).reduce((a, t) => a + t.pct, 0) >= 0 ? 1 : 0.5; };
  for (const n of [5, 19, 20, 25]) assert.equal(D.deskSizeK(mix.slice(0, n), 'KRW-A', 'live'), old(mix.slice(0, n)));
  assert.deepEqual(D.entStats([...O20w, ...L20w], 'live'), D.entStats(O20w, 'live'), '산 방식 성적에 완화 안 섞임');
  // 3일 쉼: 원래만 있을 땐 그대로 · 완화 이긴 거래가 원래 손실을 못 가림 · 완화 손실도 셈 (안전 쪽)
  const now = 1.7e12 + 100 * 60e3, O5l = Array.from({ length: 5 }, (_, i) => ot(-0.3, i));
  assert.equal(D.coinRest(O5l, 'KRW-A', now, 'live').kind, '3d');
  const hide = [...O5l, ...Array.from({ length: 10 }, (_, i) => ot(0.4, 5 + i, { dk: { loose: 1 } }))];
  assert.equal(D.coinRest(hide, 'KRW-A', now, 'live')?.kind, '3d', '완화 이김이 원래 손실 3일 쉼을 못 가림');
  const lloss = [...Array.from({ length: 5 }, (_, i) => ot(0.1, i)), ...Array.from({ length: 5 }, (_, i) => ot(-0.3, 5 + i, { dk: { loose: 1 } }))];
  assert.notEqual(D.coinRest(lloss, 'KRW-A', now, 'live')?.kind, '3d', '🚀④ 완화 손실은 3일 쉼에 안 셈 (완화는 자기 되돌리기)');
  assert.equal(D.coinRest(Array.from({ length: 6 }, (_, i) => ot(0.2, i)), 'KRW-A', now, 'live'), null);
});

test('⑩ 고침 1: 엔진 — 완화 20번 이긴 뒤에도 원래 매수는 ×0.5 크기 · 완화 매수는 원래 단계 × 0.5', async () => {
  mem.clear(); BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], Date.now());
  const X0 = { name: '에이', why: 'VWAP 눌림', entry: 1000, ask: 1001, last: 1000, sp: 0.1, stopPct: 0.6, tg: 1.2, mkt: true, su: null, f: { A: 1, B: 1, C: 1, F: 1 }, en: 0.4 };
  let { e, buys } = engine(); await e.deskTry('KRW-A', X0); const k0 = buys[0].krw;
  mem.clear(); BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], Date.now());
  S.save('journal', Array.from({ length: 20 }, (_, i) => ot(0.5, i, { dk: { loose: 1 } })));
  ({ e, buys } = engine()); const r = await e.deskTry('KRW-A', X0); assert.ok(r.pos, JSON.stringify(r));
  assert.ok(Math.abs(buys[0].krw - k0) <= 2, `원래 매수 크기 그대로 ${buys[0].krw} vs ${k0}`);
});

test('⑪ 고침 1: 🎓 공부 관문이 뺀 가족(🌦 급락장 E 등)은 완화로 다시 못 켬', () => {
  // 순수: 급락장 · f_rg 온무게 · 원래 E 를 관문이 뺌 → 완화 E 도 안 됨
  const f0 = { B: true, E: true, F: true }, sg = { f: { B: true, E: false, F: true }, ctx: { rg: '급락장' }, used: ['f_rg'] }, items = { f_rg: { st: 'full' } };
  let g = L.looseGate({ E: true }, f0, sg, items); assert.equal(g.E, false);
  assert.equal(L.looseConf(sg.f, null, g).ok, false, '셋 중 하나뿐 → 안 삼');
  assert.equal(L.looseConf(sg.f, null, { E: true }).ok, true, '(고치기 전) 그대로 넣으면 통과했었음');
  // 원래 E 가 없어도 급락장 + 🌦 필터 반무게↑ 면 완화 E 안 됨 · 필터 없으면 됨
  g = L.looseGate({ E: true, B: true }, { F: true }, { f: { F: true }, ctx: { rg: '급락장' } }, { f_rg: { st: 'half' } }); assert.equal(g.E, false); assert.equal(g.B, true);
  assert.equal(L.looseGate({ E: true }, { F: true }, { f: { F: true }, ctx: { rg: '급락장' } }, {}).E, true);
  assert.equal(L.looseGate({ E: true }, { F: true }, { f: { F: true }, ctx: { rg: '상승장' } }, { f_rg: { st: 'full' } }).E, true);
  // 관문 없으면 그대로
  assert.deepEqual(L.looseGate({ B: true, C: false, D: true, E: true }, {}, null, {}), { B: true, C: false, D: true, E: true });
  // 엔진: 관문이 D 를 뺐는데 5분 EMA20 위(완화 D)로 다시 켜지 않음 → '셋 중 둘' 로만
  const hook = e => { e.deskStudyGate = (m, now, { f, fv }) => ({ f: { ...f, D: false }, fv: { ...fv, D: [] }, strict: 0, no: '', used: ['f_vol'], hits: [], ctx: { rg: '상승장' } }); };
  const { r, tries } = evalOnce({ D: { ok: true, e5: true }, hook });
  assert.equal(r.loose, 1); assert.deepEqual(tries[0].loose, ['셋 중 둘'], '완화 D 로 관문을 되돌리지 않음');
  // 관문이 아무것도 안 빼면 예전 그대로 (원래 규칙 통과)
  const o = evalOnce({ D: { ok: true, e5: true }, hook: e => { e.deskStudyGate = (m, now, { f, fv }) => ({ f: { ...f }, fv: { ...fv }, strict: 0, no: '', used: [], hits: [], ctx: {} }); } });
  assert.ok(o.r && !o.r.loose); assert.equal(o.tries[0].loose, undefined);
});

test('⑫ 고침 1: 완화 매수는 주문 전에 자동 되돌리기 다시 봄 · 깔때기·레인·오늘 매수 수에 안 섞임 · 말 짧게 · 시장가는 원래 가족으로', async () => {
  const X0 = { name: '에이', why: '📐 자리 · 체결 쏠림 · 긴 이유', entry: 1000, ask: 1001, last: 1000, sp: 0.1, stopPct: 0.6, tg: 1.2, mkt: true, su: null, f: { A: 1, B: 1, C: 1, F: 1 }, en: 0.4, loose: ['셋 중 둘', '체결 p70'] };
  // 30초 메모는 켜짐이지만 방금 15번 합계 < 0 → 안 삼
  mem.clear(); BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], Date.now());
  S.save('journal', Array.from({ length: 15 }, (_, i) => lt(-100, i, { market: 'KRW-B' })));
  let { e, buys, said } = engine(); e.dkLz = { at: Date.now(), md: 'auto', v: { live: true } };
  let r = await e.deskTry('KRW-A', X0); assert.equal(buys.length, 0); assert.match(String(r.no), /원래 조건/);
  assert.ok(said.some(s => /완화 매수 최근 15번 합계 −1,500원이라 원래 조건으로 돌아갑니다/.test(s)));
  // 켜짐: 삼 · 깔때기(gate/buy)·레인 안 셈 · 오늘 lbuy 따로 · 말은 짧게
  mem.clear(); BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], Date.now());
  ({ e, buys, said } = engine()); const lanes = []; e.fnLaneHit = (...a) => lanes.push(a);
  r = await e.deskTry('KRW-A', X0); assert.ok(r.pos, JSON.stringify(r));
  const d = Object.values(e.deskS().days || {})[0] || {};
  assert.equal(d.fu?.n?.gate || 0, 0); assert.equal(d.fu?.n?.buy || 0, 0); assert.equal(d.buy || 0, 0); assert.equal(d.lbuy, 1); assert.equal(lanes.length, 0);
  const line = said.find(s => s.includes('완화 조건으로 반만 삽니다')); assert.ok(line, said.join('\n'));
  assert.ok(!line.includes('긴 이유') && !line.includes('(×'), line); assert.match(r.pos.thesis || '', /긴 이유/);
  // 원래 매수는 예전처럼 셈
  mem.clear(); BK.bookPut('KRW-A', [{ bid_price: 1000, ask_price: 1001, bid_size: 300, ask_size: 100 }], Date.now());
  ({ e } = engine()); const l2 = []; e.fnLaneHit = (...a) => l2.push(a);
  r = await e.deskTry('KRW-A', { ...X0, loose: undefined }); assert.ok(r.pos);
  const d2 = Object.values(e.deskS().days || {})[0] || {}; assert.equal(d2.fu.n.gate, 1); assert.equal(d2.fu.n.buy, 1); assert.equal(d2.buy, 1); assert.ok(l2.some(a => a[1] === 'buy'));
  // 시장가: 원래 가족으로만 (소스)
  assert.match(read('app/js/desk.js'), /const mkt = fO\.A && fO\.B && fO\.C && ask - bid/);
});
