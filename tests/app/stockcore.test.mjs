// 📈 v228.168 주식팀 모의 기본: 장 시간·서머타임 · 휴장일·조기 마감 · 비용 · 모의 장부 · 실전 주문 불가 · 요청 없음
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const K = await import('../../app/js/stockcore.js');
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const src = read('app/js/stockcore.js');
const U = (y, m, d, hh = 0, mi = 0) => Date.UTC(y, m - 1, d, hh, mi);

test('요청·AI·저장 직접 접근 없음 (모의 · 순수)', () => {
  for (const re of [/\bfetch\s*\(/, /XMLHttpRequest/, /WebSocket/, /EventSource/, /sendBeacon/, /localStorage/, /indexedDB/, /\bimport\s*\(/, /^import /m]) assert.doesNotMatch(src, re, String(re));
  // 시차 숫자를 박지 않음 (Intl 시간대로만)
  for (const re of [/-0[45]:00/, /UTC[+-]\d/, /\b(?:4|5|9)\s*\*\s*36e5/, /\b(?:14400000|18000000|32400000)\b/]) assert.doesNotMatch(src, re, String(re));
  assert.ok(src.includes("'America/New_York'") && src.includes("'Asia/Seoul'"));
});

test('서머타임 바뀌는 날: 2026-03-08 · 2026-11-01', () => {
  assert.equal(K.usDstNow(U(2026, 3, 8, 6, 59)), false);
  assert.equal(K.usDstNow(U(2026, 3, 8, 7, 0)), true);
  assert.equal(K.usDstNow(U(2026, 11, 1, 5, 59)), true);
  assert.equal(K.usDstNow(U(2026, 11, 1, 6, 0)), false);
  assert.equal(K.usDstNow(NaN), false);
  // 바뀌기 전 금요일 · 뒤 월요일 정규장 (한국 시각)
  const fri = K.usSession(U(2026, 3, 6, 15)), mon = K.usSession(U(2026, 3, 9, 15));
  assert.equal(fri.phase, 'reg'); assert.equal(fri.dst, false);
  assert.equal(K.kstHm(fri.opensAt), '23:30'); assert.equal(K.kstHm(fri.closesAt), '06:00');
  assert.equal(mon.phase, 'reg'); assert.equal(mon.dst, true);
  assert.equal(K.kstHm(mon.opensAt), '22:30'); assert.equal(K.kstHm(mon.closesAt), '05:00');
  // 일요일 3/8: 휴장 · 다음 개장 = 3/9 22:30 KST (서머타임)
  const sun = K.usSession(U(2026, 3, 8, 12));
  assert.equal(sun.phase, 'closed'); assert.equal(sun.weekend, true); assert.equal(sun.opensKst, '3/9 22:30');
  const fall0 = K.usSession(U(2026, 10, 30, 15)), fall1 = K.usSession(U(2026, 11, 2, 15));
  assert.equal(K.kstHm(fall0.opensAt), '22:30'); assert.equal(fall0.dst, true);
  assert.equal(K.kstHm(fall1.opensAt), '23:30'); assert.equal(fall1.dst, false);
  assert.equal(K.usSession(U(2026, 11, 1, 12)).opensKst, '11/2 23:30');
});

test('하루 단계: 프리 · 정규 · 애프터 · 닫힘 + 개장·마감 5분 피함 (2026-12-28 월 · 평시)', () => {
  const at = (hh, mi) => K.usSession(K.wallMs(2026, 12, 28, hh, mi));
  assert.equal(at(3, 59).phase, 'closed');
  assert.equal(at(4, 0).phase, 'pre'); assert.equal(at(4, 0).label, '프리장');
  assert.equal(at(9, 29).phase, 'pre');
  assert.equal(at(9, 30).phase, 'reg'); assert.equal(at(9, 30).avoidOpen, true);
  assert.equal(at(9, 34).avoid, true); assert.equal(at(9, 35).avoid, false);
  assert.equal(at(15, 54).avoid, false); assert.equal(at(15, 55).avoidClose, true);
  assert.equal(at(16, 0).phase, 'post'); assert.equal(at(16, 0).label, '애프터');
  assert.equal(at(19, 59).phase, 'post'); assert.equal(at(20, 0).phase, 'closed');
  // 정규장 안: 이번 장 · 마감 뒤: 다음 장 (12/29 화)
  assert.equal(at(10, 0).opensKst, '12/28 23:30'); assert.equal(at(10, 0).closesKst, '12/29 06:00');
  assert.equal(at(17, 0).opensKst, '12/29 23:30');
  assert.equal(K.kstHm(K.wallMs(2026, 12, 28, 9, 30)), '23:30');
  assert.equal(K.kstHm(K.wallMs(2026, 7, 15, 4, 0)), '17:00'); // 서머타임 프리 = 17:00 KST
  assert.equal(K.kstHm(K.wallMs(2026, 7, 15, 20, 0)), '09:00');
});

test('NYSE 휴장일 2025~2027 (알려진 날짜)', () => {
  const H = {
    2025: ['2025-01-01', '2025-01-20', '2025-02-17', '2025-04-18', '2025-05-26', '2025-06-19', '2025-07-04', '2025-09-01', '2025-11-27', '2025-12-25'],
    2026: ['2026-01-01', '2026-01-19', '2026-02-16', '2026-04-03', '2026-05-25', '2026-06-19', '2026-07-03', '2026-09-07', '2026-11-26', '2026-12-25'],
    2027: ['2027-01-01', '2027-01-18', '2027-02-15', '2027-03-26', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06', '2027-11-25', '2027-12-24'],
  };
  for (const [y, list] of Object.entries(H)) assert.deepEqual([...K.usHolidays(+y).keys()], list, y);
  assert.equal(K.usHolidays(2026).get('2026-04-03'), '성금요일');
  assert.equal(K.usHolidays(2026).get('2026-07-03'), '독립기념일 (대체)');
  assert.deepEqual(K.easter(2026), [4, 5]); assert.deepEqual(K.easter(2027), [3, 28]); assert.deepEqual(K.easter(2025), [4, 20]);
  // 2028-01-01 토요일: 2027-12-31 은 엶 (NYSE) · 2022-01-01 토요일도 같음
  assert.equal(K.usHolidays(2028).has('2027-12-31'), false); assert.equal(K.usDay('2027-12-31').open, true);
  assert.equal(K.usDay('2021-12-31').open, true);
  // 준틴스는 2022부터 (2022 일요일 → 6/20 월)
  assert.equal(K.usDay('2021-06-18').open, true);
  assert.equal(K.usHolidays(2022).get('2022-06-20'), '준틴스 (대체)');
  // 새해 일요일 → 1/2 월 (2023)
  assert.equal(K.usHolidays(2023).get('2023-01-02'), '새해 (대체)');
  // 휴장일엔 단계 = 닫힘
  const gf = K.usSession(K.wallMs(2026, 4, 3, 11, 0));
  assert.equal(gf.phase, 'closed'); assert.equal(gf.holiday, '성금요일'); assert.equal(gf.opensKst, '4/6 22:30');
  assert.equal(K.usSession(K.wallMs(2026, 7, 3, 6, 0)).phase, 'closed');
});

test('조기 마감 13:00 ET (7/3 · 추수감사절 다음 날 · 12/24)', () => {
  assert.deepEqual([...K.usEarlyCloses(2025).keys()], ['2025-07-03', '2025-11-28', '2025-12-24']);
  assert.deepEqual([...K.usEarlyCloses(2026).keys()], ['2026-11-27', '2026-12-24']); // 7/3 은 휴장
  assert.deepEqual([...K.usEarlyCloses(2027).keys()], ['2027-11-26']); // 12/24 금 = 휴장 · 7/3 토
  const s = K.usDaySessions('2026-11-27');
  assert.equal(s.early, true); assert.equal(K.kstHm(s.close), '03:00'); assert.equal(K.kstHm(s.postEnd), '07:00');
  const at = (hh, mi) => K.usSession(K.wallMs(2026, 12, 24, hh, mi));
  assert.equal(at(12, 59).phase, 'reg'); assert.equal(at(12, 56).avoidClose, true); assert.equal(at(12, 56).early, true);
  assert.equal(at(13, 0).phase, 'post'); assert.equal(at(16, 59).phase, 'post'); assert.equal(at(17, 0).phase, 'closed');
  assert.equal(K.usDay('2026-12-24').earlyWhy, '크리스마스 이브');
});

test('카드 줄: 🕒 지금 · 휴장일 다음', () => {
  const [a, b] = K.usClockLines(U(2026, 12, 28, 3)); // 한국 12/28 낮 = 뉴욕 일요일 밤
  assert.equal(a, '🕒 지금: 휴장 · 다음 개장 KST 12/28 23:30');
  assert.match(b, /^휴장일 다음: 2027-01-01 새해/);
  assert.match(K.usClockLines(K.wallMs(2026, 12, 28, 10, 0))[0], /^🕒 지금: 정규장 · 마감 KST 12\/29 06:00$/);
  assert.match(K.usClockLines(K.wallMs(2026, 12, 28, 5, 0))[0], /^🕒 지금: 프리장 · 다음 개장 KST 12\/28 23:30$/);
  assert.match(K.usClockLines(K.wallMs(2026, 12, 28, 17, 0))[0], /^🕒 지금: 애프터 · /);
  assert.match(K.usClockLines(K.wallMs(2026, 3, 30, 10, 0))[1], /^휴장일 다음: 2026-04-03 성금요일/);
  // 주식팀 카드에 들어감
  return import('../../app/js/stockseats.js').then(S => {
    const h = S.stkSheetHtml('STK_CODE', U(2026, 12, 28, 3));
    assert.ok(h.includes('🕒 지금: 휴장 · 다음 개장 KST 12/28 23:30'));
    assert.ok(h.includes('휴장일 다음: 2027-01-01 새해'));
  });
});

test('비용: 수수료 0.10% · 미끄러짐 0.03% (3배 ETF 0.05%) · 달러 보유면 환전 0', () => {
  const b = K.stockCost({ side: 'buy', priceUSD: 50, qty: 10 });
  assert.equal(b.gross, 500); assert.equal(b.fillPrice, 50.015); assert.equal(b.slip, 0.15);
  assert.equal(b.fee, 0.50015); assert.equal(b.fx, 0); assert.equal(b.net, 500.65015);
  const s = K.stockCost({ side: 'sell', priceUSD: 50, qty: 10 });
  assert.equal(s.fillPrice, 49.985); assert.equal(s.net, Math.round((499.85 - 0.49985) * 1e6) / 1e6);
  assert.equal(K.stockCost({ side: 'buy', priceUSD: 50, qty: 1, sym: 'tqqq' }).slipPct, 0.05);
  assert.equal(K.stockCost({ side: 'buy', priceUSD: 50, qty: 1, sym: 'AAPL' }).slipPct, 0.03);
  assert.equal(K.stockCost({ side: 'buy', priceUSD: 50, qty: 1, lev3x: true }).slipPct, 0.05);
  const fx = K.stockCost({ side: 'buy', priceUSD: 100, qty: 1, fxSpreadPct: 0.5, slipPct: 0 });
  assert.equal(fx.fx, 0.5); assert.equal(fx.net, 100.6);
  assert.ok(Math.abs(K.roundTripPct() - 0.26) < 0.001, String(K.roundTripPct()));
  assert.ok(Math.abs(K.roundTripPct({ sym: 'SQQQ' }) - 0.30) < 0.001);
  assert.ok(K.roundTripPct({ fxSpreadPct: 0.25 }) > 0.75);
  assert.ok(Math.abs(K.netPnlPct({ entryUSD: 100, exitUSD: 101 }) - (1 - 0.26)) < 0.01);
  assert.equal(K.stockCost({ side: 'buy', priceUSD: 0, qty: 1 }), null);
  assert.equal(K.stockCost({ side: 'short', priceUSD: 1, qty: 1 }), null);
  // 양도세: 참고만
  assert.deepEqual(K.taxEstimate(2_000_000).taxKRW, 0);
  assert.equal(K.taxEstimate(3_500_000).taxKRW, 220_000);
  assert.match(K.taxEstimate(1).note, /참고용/);
});

test('모의 장부: 덧붙이기만 · 2000줄 · 14일 · 비밀 이름 값 안 남김 · 저장 연결', () => {
  const now = U(2026, 12, 28);
  let rows = [];
  for (let i = 0; i < 2100; i++) rows = K.stockLogPush(rows, { t: now - 1000 + i, kind: 'quote', sym: 'TQQQ', msg: 'q' + i }, now);
  assert.equal(rows.length, 2000); assert.equal(rows[0].msg, 'q100'); assert.equal(rows.at(-1).msg, 'q2099');
  const old = [{ t: now - 15 * 864e5, kind: 'fill', sym: 'A', msg: 'old', data: null }];
  const r2 = K.stockLogPush(old, { kind: 'signal', sym: 'B', msg: 'new', data: { px: 1, apiKey: 'x', nested: { token: 'y', ok: 2 } } }, now);
  assert.equal(r2.length, 1); assert.equal(r2[0].t, now);
  assert.deepEqual(r2[0].data, { px: 1, nested: { ok: 2 } });
  assert.equal(old.length, 1); // 원본 안 바뀜
  assert.deepEqual(K.stockLogPush([], { kind: 'signal', data: { signal: 1, signalScore: 2, passed: true, author: 'a', password: 'p', authorization: 'b', signature: 's', accountNo: '1' } }, now)[0].data, { signal: 1, signalScore: 2, passed: true, author: 'a' }); // 매매 이름은 남기고 비밀만 뺌
  assert.equal(K.stockLogPush([], { kind: 'bogus' }, now)[0].kind, 'error');
  assert.ok(K.stockLogPush([], { kind: 'order', msg: 'x'.repeat(999), data: { big: 'z'.repeat(5000) } }, now)[0].msg.length <= K.LOG_CAP.msg);
  assert.deepEqual(K.LOG_KINDS, ['quote', 'signal', 'decide', 'order', 'fill', 'error']);
  // 저장: 한 키 'stockLog'
  assert.equal(K.stockLogAdd({ kind: 'quote' }, now), null); // 연결 전엔 안 씀
  const mem = new Map(), io = { load: (k, f) => (mem.has(k) ? mem.get(k) : f), save: (k, v) => mem.set(k, v) };
  K.stkLogBind(io);
  K.stockLogAdd({ kind: 'decide', sym: 'SQQQ', msg: '관망' }, now);
  K.stockLogAdd({ kind: 'error', msg: 'e' }, now + 1);
  assert.deepEqual([...mem.keys()], ['stockLog']);
  assert.equal(K.stockLogRows().length, 2);
  K.stkLogBind(null);
  assert.deepEqual(K.stockLogRows(), []);
});

test('🛑 실전 주문 불가 (모의만)', () => {
  assert.equal(K.STOCK_MODE, 'mock'); assert.equal(K.LIVE_ALLOWED, false);
  assert.equal(K.stockMode('live'), 'mock'); assert.equal(K.stockMode(undefined), 'mock');
  for (const fn of [K.stockOrder, K.stockSubmit]) {
    assert.throws(() => fn(), /모의만/);
    assert.throws(() => fn({ mode: 'live' }), /모의만/);
    assert.throws(() => fn({ mode: 'live', liveFlag: true }), /모의만/);
  }
  assert.throws(() => K.stkLiveGuard('live', true), /모의만/);
  // 주문·제출 이름의 함수는 전부 막힘
  for (const [name, fn] of Object.entries(K)) if (typeof fn === 'function' && /order|submit/i.test(name)) assert.throws(() => fn({ mode: 'live', liveFlag: true }), name);
});

test('백업 · sw · main · README', async () => {
  const B = await import('../../app/js/backup.js');
  const mk = obj => { const m = new Map(Object.entries(obj)); return { get length() { return m.size; }, key: i => [...m.keys()][i] ?? null, getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m }; };
  const rows = [{ t: 1, kind: 'quote', sym: 'TQQQ', msg: 'm', data: null }];
  const src0 = mk({ 'pt.stockLog': JSON.stringify(rows), 'pt.settings': JSON.stringify({ claudeKey: 'sk', mode: 'dry' }) });
  const bk = B.makeBackup(src0);
  assert.equal(bk.data.stockLog, JSON.stringify(rows));
  assert.ok(!JSON.stringify(bk).includes('"sk"'));
  const dst = mk({});
  const r = B.restoreBackup(bk, dst); assert.ok(r.ok, r.why);
  assert.equal(dst.getItem('pt.stockLog'), JSON.stringify(rows));
  const dst2 = mk({ 'pt.stockLog': '[]' });
  B.restoreBackup({ ...bk, data: { ...bk.data, stockLog: '{"x":1}' } }, dst2);
  assert.equal(dst2.getItem('pt.stockLog'), '[]'); // 모양이 틀리면 안 덮음
  assert.ok(read('app/sw.js').includes("'js/stockcore.js'"));
  assert.match(read('app/js/main.js'), /stkLogBind\(\{ load: S\.load, save: S\.save \}\)/);
  assert.match(read('app/README.md'), /^## v228\.\S+ 📈 주식팀 모의 기본 \(장 시간·휴장일·비용·기록\)$/m); // 📈 v228.169 합침: 맨 앞 절은 태민·아이 → 픽셀 랩스일 수 있음
});
