// 🔧 v226.16 직원 고침: ⚡성안·⚖서진 손익 비율 한 식 · 📰기찬 큰 악재 정확한 코인 · 👑승우 코드 대신 판정 · 📉헌재 선물 기호표 · 🎯유진 ⛔ 유지 · 📊하준 급등 전 기준(그림자)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), get length() { return mem.size; }, key: i => [...mem.keys()][i] ?? null };
const S = await import('../../app/js/store.js');
const CC = await import('../../app/js/codecrew.js');
const { SCALP } = await import('../../app/js/sim.js');
const { hardVeto, coinIn } = await import('../../app/js/setups.js');
const A = await import('../../app/js/acecode.js');
const B = await import('../../app/js/bithumb.js');
const { kimchi } = await import('../../app/js/ta.js');
const D = await import('../../app/js/desk.js');
const H = await import('../../app/js/hunt.js');
const JB = await import('../../app/js/jobs.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

// ── 2. ⚡성안 ↔ ⚖서진 ──────────────────────────────────────────────────────
const rrPick = (simStop, simRt, o = {}) => ({ name: 'X', market: 'KRW-X', ticker: { price: 1000 }, sim: { stopPct: simStop, targetPct: Math.max(simStop * SCALP.targetMult, simRt * 3), atr5: 0.3, rtPct: simRt }, sf: { m5: { atrPct: 0.3, aboveEma20: true, rsi14: 55 }, ret15m: 0.2, ret5m: 0.1, posIn60mRangePct: 50, ret60m: 0.3, value5mVsAvg: 1.5 }, tape: { buyPct: 62 }, book: { spreadPct: 0.15, imbalance: 0.1 }, ...o });

test('⚡ 성안 목표 바닥 = 서진 반대 기준 (같은 함수 blitzFloor: max(손절×1.7, 비용×3))', () => {
  assert.equal(CC.blitzFloor(0.5, 0.33), 0.99);
  assert.equal(CC.blitzFloor(0.8, 0.2), 0.8 * SCALP.targetMult);
  assert.equal(CC.blitzFloor(0.5, null), 0.5 * SCALP.targetMult); // 비용 모름 → 예전 바닥
  // 예전 kn(비용 없음)은 예전 식 그대로 (🔧 배수 조정 knOf 가 예전 거래를 그대로 알아봄)
  assert.equal(CC.blitzPct({ sb: 0.5, tb: 0.85, stopX: 1, tgtX: 0.8 }).targetPct, 0.85);
  assert.equal(+CC.blitzPct({ sb: 0.5, tb: 0.85, stopX: 1, tgtX: 0.8, rt: 0.33 }).targetPct.toFixed(2), 0.99);
  // 스캔 비용 0.33 으로 세운 성안 계획 → 같은 비용의 서진이 반대 안 함 (재현: 목표 배수 0.8 · 9가지 중 8가지 반대였던 것)
  for (const tgtX of [1, 0.9, 0.8]) {
    const pk = rrPick(0.5, 0.33), plan = CC.blitzPlan(pk, true, { stopX: 1, tgtX });
    assert.equal(plan.rt, 0.33); assert.equal(plan.kn.rt, 0.33);
    const v = CC.riskTeamCode(pk, true, false, { plan, rt: 0.33, btc15: 0, dayRealized: 0 });
    assert.equal(v.NEUT.rrNo, undefined, `tgtX ${tgtX}: ${v.NEUT.view}`); assert.equal(v.NEUT.replan, undefined);
  }
});

test('⚖ 회의 때 호가 차이가 스캔 때보다 넓으면 반대 대신 성안이 새 비용으로 다시 계획 → 한 번 다시 봄', () => {
  for (const [simStop, simRt, rt] of [[0.5, 0.2, 0.33], [0.6, 0.25, 0.4]]) for (const tgtX of [1, 0.8]) {
    const pk = rrPick(simStop, simRt), plan = CC.blitzPlan(pk, true, { stopX: 1, tgtX });
    const v = CC.riskTeamCode(pk, true, false, { plan, rt, btc15: 0, dayRealized: 0 });
    assert.ok(v.NEUT.replan, v.NEUT.view); assert.notEqual(v.NEUT.rrNo, 'hard', v.NEUT.view);
    assert.equal(v.NEUT.replan.rt, rt);
    assert.ok(v.NEUT.replan.target_price > plan.target_price);
    assert.match(v.NEUT.view, /새 비용으로 다시 계획/);
    assert.ok(Object.keys(v).every(k => ['AGGR', 'NEUT', 'CONS'].includes(k)));
  }
  // 성안 코드 계획이 아니면(AI 계획) 다시 계획하지 않고, 반대 문장에 실제 비율과 바닥을 둘 다 적음
  const pk = rrPick(0.5, 0.33), ai = { stop_price: 995, target_price: 1008.5 };
  const v = CC.riskTeamCode(pk, true, false, { plan: ai, rt: 0.33, btc15: 0, dayRealized: 0 });
  assert.equal(v.NEUT.rrNo, 'hard'); assert.equal(v.NEUT.replan, undefined);
  assert.match(v.NEUT.view, /이 계획의 손익 비율은 0\.63 : 1인데, 이 손절·비용이면 성안 바닥은 0\.8 : 1/);
  assert.match(v.NEUT.risk_evidence, /실제 계획 0\.63:1/);
  // 회의·사전 검토·도착 결재가 다시 세운 계획을 씀
  const ag = read('app/js/agents.js'), en = read('app/js/engine.js');
  assert.match(ag, /if \(views\?\.NEUT\?\.replan\) plan = views\.NEUT\.replan;/);
  assert.match(ag, /views\.NEUT\?\.replan \? \{ plan: views\.NEUT\.replan \}/);
  assert.match(en, /if \(r\.views\?\.NEUT\?\.replan\) plan = r\.views\.NEUT\.replan;/);
});

// ── 3. 📰기찬 큰 악재 ────────────────────────────────────────────────────────
test('📰 큰 악재 거부권은 정확한 코인만 (비트코인캐시 ≠ 비트코인 · 이더리움클래식 ≠ 이더리움)', () => {
  const names = { 'KRW-BTC': '비트코인', 'KRW-BCH': '비트코인캐시', 'KRW-ETH': '이더리움', 'KRW-ETC': '이더리움클래식' };
  const hv = (m, n, x) => hardVeto(m, { news: [x] }, n, names);
  assert.equal(hv('KRW-BTC', '비트코인', { title: '빗썸, 비트코인캐시(BCH) 상장폐지 결정', market: 'KRW-BCH', sentiment: '악재' }), '');
  assert.equal(hv('KRW-BTC', '비트코인', { title: '비트코인캐시 투자유의 종목 지정', sentiment: '악재' }), ''); // 코인 표시 없어도 긴 이름 우선
  assert.equal(hv('KRW-ETH', '이더리움', { title: '업비트, 이더리움클래식(ETC) 투자유의 종목 지정', market: 'KRW-ETC', sentiment: '악재' }), '');
  assert.equal(hv('KRW-ETH', '이더리움', { title: '빗썸, 이더리움(ETH) 네트워크 토큰 XYZ 입출금 중단 안내', market: 'KRW-XYZ', sentiment: '악재' }), '');
  assert.match(hv('KRW-BCH', '비트코인캐시', { title: '비트코인캐시 투자유의 종목 지정', sentiment: '악재' }), /큰 악재/);
  assert.match(hv('KRW-BTC', '비트코인', { title: '비트코인이 투자유의 종목 지정', sentiment: '악재' }), /큰 악재/); // 조사는 그대로 맞음
  assert.match(hv('KRW-BTC', '비트코인', { title: 'BTC 거래지원 종료 안내', sentiment: '악재' }), /큰 악재/);
  assert.equal(coinIn('WBTC 상장폐지', 'KRW-BTC', '비트코인'), false);
  assert.equal(coinIn('비트코인골드 소식', 'KRW-BTC', '비트코인'), false);
});

test('📰 정기 점검 입출금 중단 = 알림만 (긴급·해킹·다른 악재가 같이 있으면 그대로 큰 악재)', () => {
  const al = [];
  assert.equal(hardVeto('KRW-SOL', { news: [{ title: '빗썸, 솔라나 네트워크 정기 점검으로 SOL 입출금 일시 중단', market: 'KRW-SOL', sentiment: '중립' }] }, '솔라나', {}, al), '');
  assert.equal(al.length, 1); assert.match(al[0], /알림만/);
  assert.match(hardVeto('KRW-SOL', { news: [{ title: '솔라나 해킹으로 입출금 중단', sentiment: '악재' }] }, '솔라나', {}), /큰 악재/);
  assert.match(hardVeto('KRW-SOL', { news: [{ title: '솔라나 긴급 점검, 입출금 중단', sentiment: '악재' }] }, '솔라나', {}), /큰 악재/);
  assert.match(hardVeto('KRW-SOL', { news: [{ title: '솔라나 정기 점검 입출금 중단 · 투자유의 지정', sentiment: '악재' }] }, '솔라나', {}), /큰 악재/);
  // 기찬 AI 점수 줄도 같음
  assert.equal(hardVeto('KRW-SOL', { items: [{ market: 'KRW-SOL', score: -2, view: '지갑 정기 점검으로 입출금 중단', evidence: [] }] }, '솔라나', {}), '');
  assert.match(read('app/js/agents.js'), /hardVeto\(b\.market, n, b\.name, undefined, al\)/);
  assert.match(read('app/js/engine.js'), /setVetoNames\(snap\.names\)/);
});

// ── 4. 👑승우 코드 대신 판정 ─────────────────────────────────────────────────
test('👑 코드 대신 판정: 정확히 5번에 1번 검산 · 다른 길 줄·코드 줄에 밀려 꺼지지 않음 (약 80% 대신)', () => {
  S.save('aceShadow', []);
  const HOLD = { decision: 'HOLD', confidence: 40, size_multiplier: 0.25 };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let tot = 0, skip = 0, run = 0, maxRun = 0, late = 0, lateSkip = 0;
  for (let i = 0; i < 2500; i++) {
    const u = rnd();
    if (u < 0.55) A.logAce(A.aceRow({ market: 'X', code: null, a: { decision: 'HOLD', confidence: 50, size_multiplier: 0.5 }, need: 65 }));
    else if (u < 0.85) {
      const s = A.aceSkip({ aceCode: true }, HOLD); tot++; if (s) { skip++; run++; maxRun = Math.max(maxRun, run); } else run = 0;
      if (i >= 1200) { late++; if (s) lateSkip++; }
      A.logAce(A.aceRow({ market: 'X', code: HOLD, a: s ? HOLD : { decision: 'HOLD', confidence: 30, size_multiplier: 0.25 }, skip: s, need: 65 }));
    } else if (u < 0.95) A.logAce(A.aceRow({ market: 'X', code: null, a: HOLD, need: 65, via: 'fast' }));
    else A.logAce(A.aceRow({ market: 'X', code: HOLD, a: HOLD, need: 65, via: 'wait' }));
  }
  assert.ok(maxRun <= A.ACE_CODE.audit - 1, `코드만 연속 ${maxRun}`);
  assert.ok(lateSkip / late >= 0.78 && lateSkip / late <= 0.81, `대신 ${lateSkip}/${late}`);
  assert.ok(A.aceStats(S.load('aceShadow', [])).hold.n >= A.ACE_CODE.minN);
  assert.ok(S.load('aceShadow', []).length <= A.ACE_CODE.keep + 2 * A.ACE_CODE.win);
  S.save('aceShadow', []);
});

test('👑 켜고 끄기 기준을 벌림: 켜기 50번 · 켜진 뒤엔 35번까지 유지 (일치 90%는 그대로)', () => {
  const row = o => ({ code: 'BUY', ace: 'BUY', conf: 70, need: 60, probe: false, size: 0.6, codeSize: 0.6, ...o });
  const n40 = Array.from({ length: 40 }, () => row());
  assert.equal(A.aceGate(n40, 'BUY').on, false); // 처음 켜기는 50번
  assert.equal(A.aceGate([...n40, row({ ace: null, skip: true })], 'BUY').on, true); // 켜져 있던 상태 → 35번까지 유지
  assert.equal(A.aceGate([...n40, row({ aud: true })], 'BUY').on, true);
  assert.equal(A.aceGate([...n40.slice(0, 30), row({ ace: null, skip: true })], 'BUY').on, false); // 35번 아래면 꺼짐
  const bad = [...Array.from({ length: 36 }, (_, i) => row(i < 4 ? { ace: 'HOLD' } : {})), row({ ace: null, skip: true })]; // 89%
  assert.equal(A.aceGate(bad, 'BUY').on, false);
  // 대기 작전 결재·빠른 길은 그대로 늘 진짜 승우
  assert.equal(A.aceSkip({ aceCode: true }, { decision: 'BUY' }, Array.from({ length: 80 }, () => row()), 'wait'), false);
});

// ── 5. 📉헌재 선물 기호 ─────────────────────────────────────────────────────
const futFetch = ({ table = true, iv = [] } = {}) => {
  const urls = [], FUT = ['BTCUSDT', 'ETHUSDT', '1000PEPEUSDT', '1000SHIBUSDT', '1000BONKUSDT', '1000FLOKIUSDT', 'XRPUSDT', ...Array.from({ length: 20 }, (_, i) => `Z${i}USDT`)];
  const f = async u => {
    urls.push(u); const url = new URL(u), sym = url.searchParams.get('symbol'), k = url.pathname.split('/').pop();
    const J = (b, ok = true, st = 200) => ({ ok, status: st, json: async () => b });
    if (k === 'premiumIndex' && !sym) return table ? J(FUT.map(s => ({ symbol: s, lastFundingRate: '0.0001', markPrice: '1' }))) : J({ code: -1 }, false, 500);
    if (k === 'fundingInfo') return J(iv);
    if (!FUT.includes(sym)) return J({ code: -1121, msg: 'Invalid symbol.' }, false, 400);
    if (k === 'premiumIndex') return J({ symbol: sym, lastFundingRate: '0.0006', markPrice: sym.startsWith('1000') ? '0.012' : '100' });
    return J([]);
  };
  return { f, urls };
};
test('📉 헌재: 1000배 밈코인 선물 기호 · 펀딩 주기를 8시간 기준으로 · 표 못 받으면 고정 표 → 예전 방식', async () => {
  B._resetFutTab();
  const { f, urls } = futFetch({ iv: [{ symbol: '1000PEPEUSDT', fundingIntervalHours: 4 }, { symbol: 'XRPUSDT', fundingIntervalHours: 1 }] });
  const d = await B.binanceDerivs(['PEPE', 'SHIB', 'BTC', 'XRP', 'NOPE'], f);
  assert.equal(d.PEPE.fsym, '1000PEPEUSDT'); assert.equal(d.PEPE.fundingPct, 0.12); assert.equal(d.PEPE.fundH, 4); assert.equal(d.PEPE.fundRawPct, 0.06);
  assert.ok(Math.abs(d.PEPE.markPrice - 0.000012) < 1e-12);
  assert.equal(d.SHIB.fundingPct, 0.06); assert.equal(d.BTC.fundingPct, 0.06); assert.equal(d.BTC.fsym, undefined);
  assert.equal(d.XRP.fundingPct, 0.48); // 1시간 주기 × 8
  assert.equal(d.NOPE, undefined);
  assert.equal(CC.leviItem({ market: 'KRW-PEPE', deriv: d.PEPE }, { fund: 0.05, oi: 10, ls: 2.5, taker: 1.1 }).score < 0, true); // 예전엔 '선물 없음 0점'
  // 하루 한 번만 표를 받음
  await B.binanceDerivs(['PEPE'], f);
  assert.equal(urls.filter(u => /premiumIndex$/.test(u)).length, 1);
  // 표 실패 → 고정 표(1000배) · 그 밖은 예전처럼 기호USDT · 주기 8시간
  B._resetFutTab();
  const g = futFetch({ table: false }), d2 = await B.binanceDerivs(['BONK', 'ETH'], g.f);
  assert.equal(d2.BONK.fsym, '1000BONKUSDT'); assert.equal(d2.BONK.fundingPct, 0.06); assert.equal(d2.ETH.fundingPct, 0.06);
  assert.equal(B.futSym('FLOKI', { syms: null, iv: {} }), '1000FLOKIUSDT'); assert.equal(B.futMult('1MBABYDOGEUSDT'), 1e6); assert.equal(B.futMult('1INCHUSDT'), 1);
  B._resetFutTab();
});

test('💧 재윤 김프: 바이낸스 같은 기호가 다른 코인이면(±30% 넘음) 버림', () => {
  assert.equal(kimchi(30, 1450, 0.0004), null); // 예전 '김프 5072%'
  assert.equal(kimchi(1450 * 100 * 1.02, 1450, 100), 2);
  assert.equal(kimchi(1450 * 100 * 0.75, 1450, 100), -25);
});

// ── 6. 🎯유진 ⛔ 유지 ───────────────────────────────────────────────────────
test('🎯 확실히 손해(⛔)로 뺀 코인이 목록에서 빠졌다 다시 들어와도 ⛔ 그대로 · 📋 직무표·수빈 숫자도 같은 셈', () => {
  mem.clear();
  const t0 = Date.parse('2026-12-01T09:00:00Z'), rows = [];
  for (let i = 0; i < 40; i++) rows.push({ m: 'KRW-XRP', t: t0 + i * 31 * 60e3, net: -0.35 + (i % 5) * 0.05, fill: 1, win: 0 });
  for (let i = 0; i < 160; i++) rows.push({ m: 'KRW-ETH', t: t0 + i * 31 * 60e3 + 7, net: 0.5 + (i % 3) * 0.05, fill: 1, win: 1 });
  const ds = { coins: ['KRW-XRP'], since: { 'KRW-XRP': t0 - 1 }, tlock: {}, pins: [], prof: {}, cand: [], days: {}, selAt: 0, hist: [] };
  assert.equal(D.coinProof(rows, 'KRW-XRP', null, ds.since['KRW-XRP']).live, false);
  const eng = { deskSince: D.methods.deskSince };
  const out = t0 + 40 * 31 * 60e3; eng.deskSince(ds, [], ['KRW-XRP'], out); ds.coins = [];
  const back = t0 + 41 * 31 * 60e3; eng.deskSince(ds, ['KRW-XRP'], [], back); ds.coins = ['KRW-XRP'];
  assert.equal(ds.since['KRW-XRP'], t0 - 1);
  assert.equal(D.coinProof(rows, 'KRW-XRP', null, ds.since['KRW-XRP']).live, false, '다시 들어와도 ⛔');
  // 30일 넘게 빠져 있던 코인만 지움
  const ds2 = { coins: [], since: { 'KRW-A': 1 }, gone: { 'KRW-A': 1 }, tlock: {} };
  eng.deskSince(ds2, [], [], 1 + D.DK.sinceKeepMs + 1); assert.equal(ds2.since['KRW-A'], undefined);
  // 📋 직무표(→ 수빈 보고)도 데스크 화면처럼 들어온 뒤 줄로 셈
  const ds3 = { ...ds, coins: ['KRW-XRP', 'KRW-ETH'], since: { 'KRW-XRP': t0 - 1, 'KRW-ETH': t0 + 159 * 31 * 60e3 } };
  S.save(D.DK.stKey, ds3); S.save(D.DK.key, { rows, open: [] });
  const [, txt] = JB.devOf('desk').f({ deskMode: 'auto' });
  const shown = D.deskBoardText({ deskMode: 'auto' }, ds3, { rows, open: [] }).match(/🟢 실전 (\d+)/)[1];
  assert.equal(txt.match(/🟢 실전 (\d+)/)[1], shown);
  mem.clear();
});

// ── 7. 📊하준 급등 전 기준 (그림자) ─────────────────────────────────────────
test('📊 하준: 급등 전 1분봉으로 평소를 잡으면 5.5배가 5.5배 · 찾자마자 판단 (예전은 1.1배 · 4분 못 봄)', () => {
  const found = 1_800_000_000_000, buf = [];
  for (let s = 0; s < 6 * 60; s += 2) buf.push({ t: found + s * 1000, v: (s >= 300 ? 5.5e6 : 5e6) / 30, b: s % 3 ? 1 : 0, p: 100 });
  const bars = Array.from({ length: 60 }, (_, i) => ({ at: found - (60 - i) * 60e3, o: 100, h: 100, l: 100, c: 100, v: 1e4, val: 1e6 }));
  for (let i = 50; i < 60; i++) bars[i].val = 5e6; // 찾기 직전 10분은 이미 급등 → 기준에서 뺌
  const pre = H.huntPreBase(bars, found); assert.equal(pre, 1e6);
  const now = found + 6 * 60e3, args = { buf, units: [{ bid_price: 99.9, bid_size: 1e4, ask_price: 100, ask_size: 1e4 }], W: { fresh: true, bid: [], ask: [] }, px: 100, vwap: 99, now };
  const old = H.huntTape(args), neu = H.huntTape({ ...args, base: pre });
  assert.match(old.why, /체결 몰림 1\.1배/); assert.equal(neu.x, 5.5);
  const early = H.huntTape({ ...args, buf: buf.filter(x => x.t <= found + 60e3), now: found + 60e3 });
  assert.match(early.why, /체결 기록 부족/);
  const early2 = H.huntTape({ ...args, buf: buf.filter(x => x.t <= found + 60e3), now: found + 60e3, base: pre });
  assert.doesNotMatch(early2.why || '', /체결 기록 부족|체결 몰림/);
  assert.equal(H.huntPreBase(bars.slice(50), found), null); // 급등 전 봉이 모자라면 새 기준 없음
});

test('📊 하준 급등 전 기준 증명: 30줄↑ · 5일↑ · 비용 뺀 평균 > 0 · 예전 판단보다 나음 · 운 거르기 · ⚙ 기본 그림자', () => {
  assert.equal(H.huntBaseModeOf({}), 'shadow'); assert.equal(H.huntBaseModeOf({ huntBase: 'auto' }), 'auto');
  assert.equal(S.DEFAULTS?.huntBase ?? 'shadow', 'shadow');
  const day = 86400e3, t0 = Date.parse('2026-12-01T03:00:00Z');
  const mk = (n, f) => Array.from({ length: n }, (_, i) => ({ t: t0 + Math.floor(i / 8) * day + (i % 8) * 3 * 3600e3, m: 'KRW-X', net: f(i), win: f(i) > 0 ? 1 : 0, cur: 0 }));
  assert.equal(H.huntBaseProof({ nrows: mk(20, () => 0.4), rows: [] }).st, 'few');
  assert.equal(H.huntBaseProof({ nrows: mk(40, () => 0.4).map(r => ({ ...r, t: t0 + (r.t - t0) % (3 * day) })), rows: [] }).st, 'few'); // 3일뿐
  const good = mk(48, i => 0.3 + (i % 4) * 0.1 - 0.05);
  const p = H.huntBaseProof({ nrows: good, rows: [{ t: t0 + day, ok: 1, net: 0.1 }, { t: t0 + 2 * day, ok: 1, net: -0.2 }] });
  assert.equal(p.ok, true, p.why);
  assert.equal(H.huntBaseProof({ nrows: good, rows: Array.from({ length: 10 }, (_, i) => ({ t: t0 + i * day / 2, ok: 1, net: 0.9 })) }).ok, false); // 예전 판단이 더 나음
  assert.equal(H.huntBaseProof({ nrows: mk(48, i => (i % 2 ? 0.5 : -0.6)), rows: [] }).ok, false);
  assert.match(H.huntBaseText({}, { nrows: good, rows: [] }), /✓ 증명 \(⚙ 켜면 실전\)/);
  // 실전 판단은 ⚙ 'auto' + 증명일 때만 새 기준 · 크기·관문은 그대로 (huntTry ×0.5 · huntNo)
  const src = read('app/js/hunt.js');
  assert.match(src, /let bUse = false; if \(tape2 && bMd === 'auto'\) \{ try \{ bUse = huntBaseProof\(hs\)\.ok; \}/);
  assert.match(src, /const tape = bUse \? tape2 : tape0;/);
  assert.match(src, /sizeK: HU\.half/);
  // ⚙ 칸 · 📋 장치 줄
  assert.match(read('app/index.html'), /<select name="huntBase"><option value="shadow">/);
  assert.ok(JB.JOBS.TAPE.devices.includes('huntBase'));
  const [w] = JB.devOf('huntBase').f({}); assert.equal(w, '그림자만');
});

test('📊 하준 그림자 걸음: 새 판단 줄(nopen)도 실제 비용으로 끝까지 걸어 nrows 에 적음', () => {
  const now = Date.parse('2026-12-02T03:00:00Z');
  const hs = { hot: [], rows: [], open: [], tgs: {}, nopen: [{ at: now - 60e3, m: 'KRW-X', bid: 99.9, ask: 100, mk: 1, s: 0.8, tg: 2, rt: 0.2, st: 'wait', cur: 0, xn: 5.5, x0: 1.1 }] };
  const o = Object.assign(Object.create(H.methods), { huS: hs, cfg: { mode: 'dry' }, prices: { 'KRW-X': 100 }, pxAt: { 'KRW-X': { at: now } }, huPx: { 'KRW-X': { lo: 100, hi: 103 } } });
  o.huntStep(now);
  o.prices['KRW-X'] = 102.5; o.pxAt['KRW-X'] = { at: now + 60e3 }; o.huPx['KRW-X'] = { lo: 102, hi: 103 };
  for (let k = 1; k < 80 && hs.nopen.length; k++) o.huntStep(now + k * 60e3);
  assert.equal(hs.nopen.length, 0); assert.equal(hs.nrows.length, 1);
  assert.ok(Number.isFinite(hs.nrows[0].net)); assert.equal(hs.nrows[0].xn, 5.5); assert.equal(hs.nrows[0].x0, 1.1);
  assert.equal(hs.rows.length, 0, '예전 그림자 줄은 그대로');
});

test('README: v226.16 직원 고침', () => { assert.match(read('app/README.md'), /v226\.16 직원 고침/); });
