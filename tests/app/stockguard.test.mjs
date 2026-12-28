// 📈 v228.170 주식팀 모의 보호: 증명 기준 고정 · 기준선 · 분리(오류 쉼·메모리) · 아이 예산 따로 · 현실 체결 · 액면분할·배당
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const G = await import('../../app/js/stockguard.js');
const C = await import('../../app/js/stockcore.js');
const S = await import('../../app/js/store.js');
const B = await import('../../app/js/backup.js');
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const src = read('app/js/stockguard.js');
const DAY = 864e5, WEEK = 7 * DAY;
const memIO = () => { const m = new Map(); return { m, load: (k, d) => (m.has(k) ? JSON.parse(m.get(k)) : d), save: (k, v) => { m.set(k, JSON.stringify(v)); return true; } }; };

test('요청·AI·저장 직접 접근·엔진/브로커 없음', () => {
  for (const re of [/\bfetch\s*\(/, /XMLHttpRequest/, /WebSocket/, /EventSource/, /sendBeacon/, /localStorage/, /indexedDB/, /\bimport\s*\(/, /from '\.\/(?:llm|ai|agents|broker|engine|store|news|notify)\.js'/]) assert.doesNotMatch(src, re, String(re));
  assert.equal(C.LIVE_ALLOWED, false);
  assert.throws(() => C.stockOrder({ mode: 'live', liveFlag: true }));
});

test('📏 증명 기준 고정: 처음 저장 · 모으는 중 · 통과 · 실패 · 기준 바뀜', () => {
  assert.ok(Object.isFrozen(G.STK_PROOF));
  assert.deepEqual({ ...G.STK_PROOF }, { minWeeks: 4, minTrades: 50, meanNetPct: 0, tMin: 1.5, mustBeatBaselines: true, oosLastPct: 30 });
  const io = memIO(); G.stkGuardBind(io);
  const t0 = Date.UTC(2027, 0, 4);
  const v0 = G.stkProofVerdict([], null, t0);
  assert.equal(v0.state, '모으는 중');
  const st = io.load('stockProofSt');
  assert.equal(st.hash, G.stkProofHash()); assert.equal(st.startAt, t0);
  // 2주 · 10건 → 모으는 중
  const mk = (n, f, from = t0) => Array.from({ length: n }, (_, i) => ({ t: from + (i + 1) * 3600e3 * 10, netPct: f(i) }));
  const v1 = G.stkProofVerdict(mk(10, () => 0.5), null, t0 + 2 * WEEK);
  assert.equal(v1.state, '모으는 중'); assert.ok(v1.reasons.some(r => r.includes('10/50건')) && v1.reasons.some(r => r.includes('/4주')));
  // 시작일 전 거래는 안 셈
  const early = mk(60, () => 1, t0 - 30 * DAY).map(x => ({ ...x, t: t0 - 1000 }));
  assert.equal(G.stkProofVerdict(early, null, t0 + 5 * WEEK).state, '모으는 중');
  // 통과
  const good = mk(60, i => 0.4 + (i % 3) * 0.1);
  const base = { qqqMeanPct: 0.1, randMeanPct: -0.05 };
  const pass = G.stkProofVerdict(good, base, t0 + 5 * WEEK);
  assert.equal(pass.state, '통과', pass.reasons.join(' | '));
  assert.equal(G.stkProofVerdict(good, null, t0 + 5 * WEEK).state, '모으는 중', '기준선 없으면 판정 안 함');
  // 실패: 기준선 못 이김 · 평균 −
  assert.equal(G.stkProofVerdict(good, { qqqMeanPct: 0.9, randMeanPct: 0 }, t0 + 5 * WEEK).state, '실패');
  const bad = G.stkProofVerdict(mk(60, i => (i % 2 ? 0.2 : -0.5)), base, t0 + 5 * WEEK);
  assert.equal(bad.state, '실패'); assert.ok(bad.reasons.some(r => r.startsWith('비용 뺀 평균')));
  // 뒤 30% 가 나쁘면 실패 (앞 좋고 뒤 나쁨)
  const late = G.stkProofVerdict(mk(60, i => (i < 40 ? 1 : -0.3 + (i % 2) * 0.05)), base, t0 + 5 * WEEK);
  assert.equal(late.state, '실패'); assert.ok(late.reasons.some(r => r.startsWith('뒤 30%')));
  // 기준 바뀜 → 처음부터 다시 (시작일 다시)
  io.save('stockProofSt', { ...st, hash: 'deadbeef' });
  const ch = G.stkProofVerdict(good, base, t0 + 6 * WEEK);
  assert.equal(ch.state, '모으는 중'); assert.deepEqual(ch.reasons, ['기준 바뀜 — 처음부터 다시']);
  assert.equal(io.load('stockProofSt').startAt, t0 + 6 * WEEK); assert.equal(io.load('stockProofSt').hash, G.stkProofHash());
  assert.equal(G.stkProofVerdict(good, base, t0 + 6 * WEEK + 1).state, '모으는 중', '옛 거래로 바로 통과 못 함');
  // 지문: 기준이 하나라도 다르면 다름
  assert.notEqual(G.stkProofHash({ ...G.STK_PROOF, tMin: 1.4 }), G.stkProofHash());
  assert.equal(G.stkProofHash({ ...G.STK_PROOF }), G.stkProofHash());
  G.stkGuardBind(null);
});

test('📊 기준선: QQQ 보유 · 무작위 (같은 종목·같은 길이·같은 날·씨앗 고정·30개↑·비용)', () => {
  const d0 = Date.UTC(2027, 0, 5, 14, 30); // 뉴욕 09:30 (평시)
  const bars = (p0, step) => Array.from({ length: 78 }, (_, i) => { const p = p0 + i * step; return { t: d0 + i * 300e3, o: p, h: p + 0.05, l: p - 0.05, c: p + step, v: 1e5 }; });
  const ps = { QQQ: bars(400, 0.1), AAPL: bars(100, 0.02) };
  const trades = [{ sym: 'AAPL', entryT: d0 + 10 * 300e3, exitT: d0 + 20 * 300e3, netPct: 0.5 }, { sym: 'AAPL', entryT: d0 + 30 * 300e3, exitT: d0 + 32 * 300e3, netPct: -0.1 }];
  const r = G.stkBaselines(trades, ps, { seed: 7 });
  assert.equal(r.perTrade.length, 2);
  assert.equal(r.perTrade[0].holdBars, 10);
  const q0 = C.netPnlPct({ entryUSD: ps.QQQ[10].o, exitUSD: ps.QQQ[20].c, sym: 'QQQ' });
  assert.ok(Math.abs(r.perTrade[0].qqqPct - q0) < 1e-3);
  assert.ok(r.summary.randN >= 30 && r.summary.enough);
  assert.deepEqual(G.stkBaselines(trades, ps, { seed: 7 }), r, '씨앗 같으면 같은 결과');
  assert.equal(r.summary.mockMeanPct, 0.2);
  // 비용 적용: 값이 안 변하는 봉이면 무작위 = −왕복 비용
  const flat = { AAPL: Array.from({ length: 40 }, (_, i) => ({ t: d0 + i * 300e3, o: 50, h: 50, l: 50, c: 50, v: 1e4 })) };
  const f = G.stkBaselines([{ sym: 'AAPL', entryT: d0, exitT: d0 + 3 * 300e3, netPct: 0 }], flat);
  assert.ok(f.summary.randMeanPct < 0 && Math.abs(f.summary.randMeanPct + C.roundTripPct()) < 0.01);
  assert.equal(f.summary.qqqMeanPct, null);
  // 다른 날 봉은 안 고름
  const other = { AAPL: [...flat.AAPL, ...Array.from({ length: 40 }, (_, i) => ({ t: d0 + 3 * DAY + i * 300e3, o: 999, h: 999, l: 999, c: 1, v: 1 }))] };
  assert.ok(Math.abs(G.stkBaselines([{ sym: 'AAPL', entryT: d0, exitT: d0 + 3 * 300e3, netPct: 0 }], other).summary.randMeanPct + C.roundTripPct()) < 0.01);
  const line = G.stkBaseLine(r.summary);
  assert.match(line, /^📊 모의 평균 \+0\.20% vs QQQ 보유 [+−][\d.]+% vs 무작위 [+−][\d.]+%$/);
  assert.match(G.stkBaseLine(G.stkBaselines([], {}).summary), /무작위 0\/30/);
});

test('🧱 감싸기: 오류 안 던짐 · 최근 50개 · 10분 5번 → 30분 쉼 · stockLog', async () => {
  G.stkGuardReset(); const io = memIO(); G.stkGuardBind(io);
  let t = Date.UTC(2027, 0, 5, 15);
  const boom = G.stkSandbox(() => { throw new Error('x'); }, { name: 'quote', now: () => t });
  const ok = G.stkSandbox(a => a * 2, { name: 'ok', now: () => t });
  assert.equal(ok(21), 42);
  for (let i = 0; i < 4; i++) { assert.equal(boom(), undefined); t += 60e3; }
  assert.equal(G.stkPaused(t), false);
  boom();
  assert.equal(G.stkPaused(t), true);
  assert.equal(G.stkGuardState().why, G.PAUSE_ERR); assert.equal(G.PAUSE_ERR, '📈 주식팀 쉼: 오류 많음');
  assert.equal(ok(1), undefined, '쉬는 동안 안 부름');
  const log = io.load('stockLog');
  assert.ok(log.length >= 6 && log.every(r => r.kind === 'error'));
  assert.ok(log.some(r => r.msg === G.PAUSE_ERR));
  t += 30 * 60e3 + 1; assert.equal(ok(1), 2, '30분 뒤 다시');
  // 띄엄띄엄 (10분 넘게) 오류는 안 쉼
  G.stkGuardReset();
  for (let i = 0; i < 8; i++) { t += 3 * 60e3; boom(); }
  assert.equal(G.stkGuardState().pauses, 0);
  // 고리 50개
  for (let i = 0; i < 80; i++) G.stkErr('n', new Error('e' + i), t + i * 11 * 60e3);
  assert.equal(G.stkGuardState().ring.length, 50); assert.equal(G.stkGuardState().ring.at(-1).msg, 'e79');
  // 약속 거절도 잡음
  G.stkGuardReset();
  const rej = G.stkSandbox(async () => { throw new Error('net'); }, { name: 'a' });
  assert.equal(await rej(), undefined);
  assert.equal(G.stkGuardState().ring[0].msg, 'net');
  // 저장이 깨져도 안 던짐
  G.stkGuardBind({ load() { throw new Error('ls'); }, save() { throw new Error('ls'); } });
  assert.doesNotThrow(() => G.stkSandbox(() => { throw new Error('y'); })());
  G.stkGuardBind(null); G.stkGuardReset();
});

test('🧱 메모리: 주식 자료 150MB 어림 · 전체 85% → 쉼 + 캐시 비움 · 타이머 하나', () => {
  G.stkGuardReset();
  let rows = 1000, dropped = 0;
  assert.equal(G.stkCacheRegister('bars', { rows: () => rows, drop: () => { dropped++; rows = 0; } }), true);
  assert.equal(G.stkCacheRegister('bad', {}), false);
  const t = Date.UTC(2027, 0, 5, 15);
  let r = G.stkMemCheck(t, { heap: { used: 50, limit: 100 } });
  assert.equal(r.over, false); assert.equal(r.capMB, 150);
  rows = Math.ceil(151 * 1048576 / G.SANDBOX.rowBytes);
  r = G.stkMemCheck(t, { heap: null });
  assert.equal(r.over, true); assert.equal(dropped, 1); assert.equal(rows, 0);
  assert.equal(G.stkPaused(t + 1), true); assert.equal(G.stkGuardState().why, G.PAUSE_MEM);
  G.stkGuardReset(); G.stkCacheRegister('bars', { rows: () => 10, drop: () => { dropped++; } });
  assert.equal(G.stkMemCheck(t, { heap: { used: 86, limit: 100 } }).over, true); assert.equal(dropped, 2);
  assert.equal(G.stkMemCheck(t, { heap: { used: 999, limit: null } }).heapPct, null, '한도 모르면 비율 검사 안 함');
  assert.equal(G.stkMemCheck(t, { heap: null, capMB: 0.001 }).capMB, 0.001);
  // 하나뿐인 타이머
  const a = G.stkGuardStart({ everyMs: 1e6 }), b = G.stkGuardStart({ everyMs: 1e6 });
  assert.equal(G.stkGuardState().running, true);
  a.stop(); assert.equal(G.stkGuardState().running, false); b.stop();
  assert.equal((src.match(/setInterval\(/g) || []).length, 1);
  G.stkGuardReset();
});

test('💰 아이 예산 따로: 3,000원 · KST 하루 · 넘으면 태민만 기록 · 코인 AI 예산 안 건드림', () => {
  assert.equal(S.DEFAULT_SETTINGS.stockAiBudgetKRW, 3000);
  assert.equal(S.DEFAULT_SETTINGS.aiDailyBudgetKRW, 10000, '코인 AI 예산 그대로');
  const io = memIO(); const cfg = { ...S.DEFAULT_SETTINGS }; const before = JSON.stringify(cfg);
  G.stkGuardBind(io, () => cfg);
  const t = Date.UTC(2027, 0, 5, 14, 59); // KST 23:59
  assert.equal(G.aiAllowed(500, t), true);
  assert.equal(G.stkAiMode(t), '태민+아이');
  G.stkAiSpend(2800, t);
  assert.deepEqual(io.load('stockAiSt'), { day: '2027-01-05', spentKRW: 2800, calls: 1 });
  assert.equal(G.aiAllowed(200, t), true); assert.equal(G.aiAllowed(201, t), false);
  G.stkAiSpend(300, t);
  assert.equal(G.stkAiMode(t), '태민만 기록'); assert.equal(G.aiAllowed(0, t), false);
  assert.ok(G.stkGuardLines(t)[1].includes('3,100/3,000원 · 태민만 기록'));
  // KST 다음 날 → 0부터
  assert.equal(G.aiAllowed(500, t + 60e3), true);
  assert.equal(G.stkAiToday(io.load('stockAiSt'), t + 60e3).spentKRW, 0);
  // 코인 쪽: 설정·키 안 건드림 · 코인 예산 값은 아이 판단에 안 씀
  assert.equal(JSON.stringify(cfg), before);
  assert.deepEqual([...io.m.keys()].sort(), ['stockAiSt']);
  cfg.aiDailyBudgetKRW = 0; assert.equal(G.aiAllowed(100, t + 60e3), true, '코인 예산 0 이어도 아이는 자기 예산');
  cfg.aiDailyBudgetKRW = 1e9; cfg.stockAiBudgetKRW = 0; assert.equal(G.aiAllowed(1, t + 60e3), false, '아이 예산 0 이면 코인 예산 커도 안 됨');
  assert.equal(G.stkAiBudget({}), 3000); assert.equal(G.stkAiBudget({ stockAiBudgetKRW: -5 }), 3000);
  assert.doesNotMatch(src, /aiDailyBudgetKRW|aiKRW/, '코인 AI 계량 안 씀');
  G.stkGuardBind(null);
});

test('💰 설정 자리: index · settingsui · main fillForm/formToCfg · 기본값 · 옮기기 · 백업', () => {
  const html = read('app/index.html'), ui = read('app/js/settingsui.js'), main = read('app/js/main.js'), bk = read('app/js/backup.js');
  assert.match(html, /<input name="stockAiBudgetKRW" type="number"/);
  assert.match(ui, /stockAiBudgetKRW: \['base', /); assert.match(ui, /stockAiBudgetKRW: 0/);
  assert.match(main, /const NUMS = \[[^\]]*'stockAiBudgetKRW'/);
  assert.match(main, /stkGuardBind\(\{ load: S\.load, save: S\.save \}, \(\) => S\.settings\(\)\)/);
  assert.equal(S.DEFAULT_SETTINGS.skV1, 1);
  assert.deepEqual(S.skFixS({ a: 1 }), { a: 1, stockAiBudgetKRW: 3000, skV1: 1 });
  assert.deepEqual(S.skFixS({ stockAiBudgetKRW: 5000 }), { stockAiBudgetKRW: 5000, skV1: 1 });
  assert.deepEqual(S.skFixS({ stockAiBudgetKRW: 0 }), { stockAiBudgetKRW: 0, skV1: 1 });
  const mem = new Map([['pt.settings', JSON.stringify({ mode: 'dry' })]]);
  const ls = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, v) };
  assert.equal(S.skMigrate(ls), true); assert.equal(JSON.parse(mem.get('pt.settings')).stockAiBudgetKRW, 3000);
  assert.equal(S.skMigrate(ls), false, '한 번만');
  assert.match(bk, /if \(!\(o\.skV1 >= 1\)\) skFixS\(o\);/);
  // 백업: 아이 계량은 안 넣음 (이 폰 오늘 값) · 증명 상태는 장치 상태(없으면 처음부터)
  assert.ok(B.DEV_ONLY.has('stockAiSt') && !B.SKIP.has('stockAiSt'));
  const ls2 = new Map([['pt.stockAiSt', '{"day":"2027-01-05","spentKRW":2000,"calls":2}'], ['pt.stockProofSt', '{"hash":"x","startAt":1}']]);
  const store = { get length() { return ls2.size; }, key: i => [...ls2.keys()][i], getItem: k => (ls2.has(k) ? ls2.get(k) : null), setItem: (k, v) => ls2.set(k, v), removeItem: k => ls2.delete(k) };
  const bk2 = B.makeBackup(store);
  assert.equal(bk2.data.stockAiSt, undefined, '아이 계량은 백업에 없음'); assert.ok(bk2.data.stockProofSt);
  assert.ok(B.LEVER_KEYS.includes('stockProofSt'));
  assert.ok(!B.LEVER_KEYS.includes('stockAiSt'));
});

test('🎯 현실 체결: 지정가 1틱 뚫림 · 시장가 반 스프레드 · 개장/마감 ×3 · 거래량 1%', () => {
  const bar = { o: 100, h: 101, l: 99, c: 100.5, v: 100000 };
  // 지정가 매수: 저가 99 ≤ 99.01−0.01 → 체결 · 99.00 이면 저가 99 > 98.99 → 안 됨
  assert.equal(G.stkFill({ side: 'buy', type: 'limit', limitPx: 99.01, bar }).filled, true);
  assert.equal(G.stkFill({ side: 'buy', type: 'limit', limitPx: 99.01, bar }).price, 99.01);
  assert.equal(G.stkFill({ side: 'buy', type: 'limit', limitPx: 99, bar }).filled, false);
  assert.equal(G.stkFill({ side: 'sell', type: 'limit', limitPx: 100.99, bar }).filled, true);
  assert.equal(G.stkFill({ side: 'sell', type: 'limit', limitPx: 101, bar }).filled, false);
  assert.equal(G.stkFill({ side: 'buy', type: 'limit', limitPx: 105, bar }).price, 100, '시가가 더 싸면 시가');
  // 시장가
  const m = G.stkFill({ side: 'buy', type: 'market', bar, minsFromOpen: 60, minsToClose: 60 });
  assert.equal(m.halfSpreadPct, 0.02); assert.equal(m.price, 100.02);
  assert.equal(G.stkFill({ side: 'sell', type: 'market', bar }).price, 99.98);
  assert.equal(G.stkFill({ side: 'buy', type: 'market', bar, isLev3x: true }).halfSpreadPct, 0.04);
  assert.equal(G.stkFill({ side: 'buy', type: 'market', bar, minsFromOpen: 5 }).halfSpreadPct, 0.06);
  assert.equal(G.stkFill({ side: 'buy', type: 'market', bar, minsToClose: 3, isLev3x: true }).halfSpreadPct, 0.12);
  assert.equal(G.stkFill({ side: 'buy', type: 'market', bar, minsFromOpen: 15 }).halfSpreadPct, 0.02);
  assert.equal(G.stkFill({ side: 'buy', type: 'market', bar, slipPct: 0.03 }).price, 100.05);
  assert.equal(G.stkFill({ side: 'buy', type: 'market', bar, spreadPct: 0.1 }).halfSpreadPct, 0.05);
  // 거래량 1%
  const big = G.stkFill({ side: 'buy', type: 'market', bar, qty: 5000 });
  assert.equal(big.qty, 1000); assert.equal(big.partial, true);
  assert.equal(G.stkFill({ side: 'buy', type: 'market', bar, qty: 10 }).partial, false);
  assert.equal(G.stkFill({ side: 'buy', type: 'market', bar: { ...bar, v: 50 } }).filled, false);
  assert.equal(G.stkFill({ side: 'x', bar }).filled, false);
  assert.equal(G.stkFill({ side: 'buy', bar: null }).filled, false);
});

test('✂ 액면분할·배당: 4:1 · 1:10 거꾸로 · −8% 는 아님 · 배당 현금', () => {
  // 의심 (알려진 것 없음)
  const s4 = G.stkCorpAdjust(400, 101);
  assert.equal(s4.kind, 'suspect'); assert.equal(s4.ratio, 4); assert.equal(s4.flag, '분할 의심'); assert.equal(s4.check, '확인 필요'); assert.equal(s4.blockStop, true); assert.equal(s4.label, '4:1');
  const r10 = G.stkCorpAdjust(2, 20.4);
  assert.equal(r10.kind, 'suspect'); assert.equal(r10.ratio, 1 / 10); assert.equal(r10.label, '1:10'); assert.equal(r10.blockStop, true);
  const drop = G.stkCorpAdjust(100, 92);
  assert.equal(drop.kind, 'none'); assert.equal(drop.blockStop, false); assert.equal(drop.flag, '');
  assert.equal(G.stkCorpAdjust(100, 45).kind, 'none', '−55% 는 2:1 (±3%) 밖');
  assert.equal(G.stkCorpAdjust(100, 50.5).ratio, 2);
  // 알려진 4:1 분할: 수량 ×4 · 평단 ÷4 · 과거 값 되돌림
  const at = Date.UTC(2027, 0, 6, 14, 30);
  const bars = [{ t: at - DAY, o: 400, h: 410, l: 390, c: 404, v: 1000 }, { t: at, o: 101, h: 103, l: 100, c: 102, v: 4000 }];
  const k4 = G.stkCorpAdjust(404, 101, [{ type: 'split', ratio: 4, date: '2027-01-06' }], { pos: { sym: 'NVDA', qty: 10, avg: 380, stop: 360 }, bars, date: '2027-01-06', atT: at });
  assert.equal(k4.kind, 'split'); assert.equal(k4.blockStop, false);
  assert.deepEqual(k4.pos, { sym: 'NVDA', qty: 40, avg: 95, stop: 90 });
  assert.deepEqual(k4.bars[0], { t: at - DAY, o: 100, h: 102.5, l: 97.5, c: 101, v: 4000 });
  assert.deepEqual(k4.bars[1], bars[1], '분할 날 봉은 그대로');
  assert.equal(k4.prevCloseAdj, 101);
  assert.equal(G.stkCorpAdjust(404, 101, [{ type: 'split', ratio: 4, date: '2027-02-01' }], { date: '2027-01-06' }).kind, 'suspect', '다른 날 분할은 안 씀');
  // 알려진 1:10 거꾸로
  const k10 = G.stkCorpAdjust(2, 20, { type: 'split', ratio: 0.1 }, { pos: { qty: 1000, avg: 2.5 } });
  assert.deepEqual(k10.pos, { qty: 100, avg: 25 });
  // 배당: 배당락 하락분은 손실 아님 (현금)
  const dv = G.stkCorpAdjust(50, 49.5, [{ type: 'dividend', amount: 0.5, date: '2027-01-06' }], { pos: { qty: 100, avg: 48 }, date: '2027-01-06' });
  assert.equal(dv.kind, 'dividend'); assert.equal(dv.creditUSD, 50); assert.equal(dv.prevCloseAdj, 49.5); assert.equal(dv.blockStop, false);
  const noDiv = C.netPnlPct({ entryUSD: 50, exitUSD: 49.5, qty: 100 }), withDiv = G.stkPnlWithDiv({ entryUSD: 50, exitUSD: 49.5, qty: 100, divUSD: 50 });
  assert.ok(noDiv < -0.9 && Math.abs(withDiv - (noDiv + 1)) < 1e-6, `${noDiv} ${withDiv}`);
  assert.ok(Math.abs(withDiv + C.roundTripPct()) < 0.01, '배당만큼 내린 건 비용만 남음');
});

test('카드 · sw · 백업 모양 · README', () => {
  G.stkGuardReset(); G.stkGuardBind(null);
  const K = { lines: G.stkGuardLines(Date.UTC(2027, 0, 5, 15)) };
  assert.deepEqual(K.lines, ['📏 증명 기준: 4주 · 50건 · 비용 뺀 평균 +, 기준선 이기기 (고정)', '💰 아이 예산 오늘 0/3,000원', '🧱 코인과 분리 · 오류 쉼 0']);
  return import('../../app/js/stockseats.js').then(St => {
    const h = St.stkSheetHtml('STK_CODE', Date.UTC(2027, 0, 5, 15));
    assert.ok(h.includes('🛡 모의 보호'));
    for (const l of K.lines) assert.ok(h.includes(l), l);
    assert.ok(read('app/sw.js').includes("'js/stockguard.js'"));
    assert.match(read('app/js/backup.js'), /stockProofSt: v => /);
    const rd = read('app/README.md');
    assert.match(rd, /^## v228\.\S+ 📈 주식팀 모의 보호 \(증명 기준·기준선·분리·아이 예산·현실 체결·액면분할\)$/m); // 🔑 v228.171 토스 키 칸 절이 위에 올라옴
  });
});

test('🔍 검토 고침: 예산 딱 다 쓴 날·예산 0 · 무작위 표본 부족 · 분할 날짜로 되돌림 · 나온 날도 장 날', () => {
  G.stkGuardReset();
  const io = memIO(), cfg = { stockAiBudgetKRW: 3000 }; G.stkGuardBind(io, () => cfg);
  const t = Date.UTC(2027, 0, 5, 3);
  G.stkAiSpend(3000, t);
  assert.equal(G.stkAiMode(t), '태민만 기록'); assert.equal(G.aiAllowed(0, t), false, '딱 다 쓴 날은 어림 0 도 안 됨');
  cfg.stockAiBudgetKRW = 0; assert.equal(G.aiAllowed(0, t + 2 * DAY), false, '예산 0 = 끔');
  // 무작위 표본 30개 안 되면 통과 판정 안 함
  const P = { ...G.STK_PROOF }, t0 = Date.UTC(2027, 0, 4), st = { hash: G.stkProofHash(P), startAt: t0 };
  const tr = Array.from({ length: 60 }, (_, i) => ({ t: t0 + (i + 1) * 36e6, netPct: 0.5 + (i % 3) * 0.1 }));
  const j = G.stkProofJudge(tr, { qqqMeanPct: 0, randMeanPct: 0, enough: false, randN: 12 }, t0 + 5 * WEEK, st);
  assert.equal(j.state, '모으는 중'); assert.match(j.reasons[0], /기준선 자료 부족 \(무작위 12\/30\)/);
  assert.equal(G.stkProofJudge(tr, { qqqMeanPct: 0, randMeanPct: 0, enough: true }, t0 + 5 * WEEK, st).state, '통과');
  // 알려진 분할 · 시각 없이 날짜만: 분할 날 봉은 두 번 안 나눔
  const at = Date.UTC(2027, 0, 6, 14, 30);
  const bars = [{ t: at - DAY, o: 400, h: 410, l: 390, c: 404, v: 1000 }, { t: at, o: 101, h: 103, l: 100, c: 102, v: 4000 }];
  const k = G.stkCorpAdjust(404, 101, [{ type: 'split', ratio: 4, date: '2027-01-06' }], { bars, date: '2027-01-06' });
  assert.equal(k.bars[0].o, 100); assert.deepEqual(k.bars[1], bars[1]);
  // 밤 넘겨 판 거래: 나온 날도 장 날 → 무작위 후보 생김
  const d0 = Date.UTC(2027, 0, 5, 15), d1 = Date.UTC(2027, 0, 6, 15);
  const sb = [];
  for (const d of [d0, d1]) for (let i = 0; i < 20; i++) sb.push({ t: d + i * 300e3, o: 100, h: 100, l: 100, c: 100, v: 1e6 });
  const r = G.stkBaselines([{ sym: 'AAPL', entryT: d0 + 19 * 300e3, exitT: d1, netPct: 0 }], { AAPL: sb, QQQ: sb });
  assert.ok(r.summary.randN >= 30, String(r.summary.randN));
  G.stkGuardBind(null);
});
