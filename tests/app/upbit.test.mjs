// 📈 업비트 선행 · 📢 업비트 공지
import test from 'node:test';
import assert from 'node:assert/strict';
import { UpbitLead, parseNotices, noticeKind, noticeSyms, upGet, _resetUpbit, UPBIT } from '../../app/js/upbit.js';
import { softSignal } from '../../app/js/sellmeet.js';

test('공지 제목 읽기: 상장 · 유의 · 종료, 해제는 무시, 마켓 괄호는 코인 아님', () => {
  assert.equal(noticeKind('[거래] 아이오엑스(IOTX) KRW, USDT 마켓 디지털 자산 추가'), 'listing');
  assert.equal(noticeKind('[거래] 유의 종목 지정 안내 (ABC, DEF)'), 'warn');
  assert.equal(noticeKind('[거래] 거래지원 종료 안내 (XYZ)'), 'delist');
  assert.equal(noticeKind('[거래] 유의 종목 지정 해제 안내 (ABC)'), null);
  assert.equal(noticeKind('[점검] 비트코인(BTC) 입출금 일시 중단'), null);
  assert.deepEqual(noticeSyms('[거래] 신규 거래지원 안내 (ABC) (KRW, BTC 마켓)'), ['ABC']);
  const ns = parseNotices({ success: true, data: { notices: [
    { id: 1, title: '[거래] 아이오엑스(IOTX) KRW 마켓 디지털 자산 추가', listed_at: '2026-12-18T17:00:00+09:00' },
    { id: 2, title: '[안내] 이벤트 당첨자 발표', listed_at: '2026-12-18T16:00:00+09:00' },
  ] } });
  assert.equal(ns.length, 1); assert.equal(ns[0].kind, 'listing'); assert.equal(ns[0].krw, true);
  assert.equal(ns[0].at, Date.parse('2026-12-18T08:00:00Z'));
  assert.deepEqual(parseNotices(null), []);
});

test('선행: 업비트가 1분 새 먼저 오르고 빗썸이 못 따라오면 신호, 같이 오르면 아님 / 보유 코인 먼저 빠짐', () => {
  const L = new UpbitLead(), t0 = 1e12;
  for (let i = 0; i < 8; i++) L.push(t0 + i * 15e3, { 'KRW-A': 1000, 'KRW-B': 1000, 'KRW-C': 1000 }, { 'KRW-A': 1001, 'KRW-B': 1001, 'KRW-C': 1001 });
  const now = t0 + 8 * 15e3;
  L.push(now, { 'KRW-A': 1008, 'KRW-B': 1008, 'KRW-C': 993 }, { 'KRW-A': 1002, 'KRW-B': 1009, 'KRW-C': 1001 });
  const ls = L.leads(now);
  assert.deepEqual(ls.map(x => x.market), ['KRW-A']);
  assert.equal(ls[0].up1m, 0.8); assert.ok(ls[0].usualGapPct - ls[0].gapPct >= UPBIT.gapPct);
  assert.ok(L.drop('KRW-C', now)); assert.equal(L.drop('KRW-A', now), null);
  const fresh = new UpbitLead(); fresh.push(now, { 'KRW-A': 1008 }, { 'KRW-A': 1000 });
  assert.deepEqual(fresh.leads(now), []); // 기록이 쌓이기 전엔 신호 없음
  const sig = softSignal({ pos: { entry: 1000 }, px: 1001, upDrop: L.drop('KRW-C', now) });
  assert.match(sig, /업비트가 1분 사이 먼저 -0\.7% 빠짐/);
});

test('받는 길: 폰에서 막히면 서버 거쳐서, 다음엔 서버부터', async () => {
  _resetUpbit();
  const seen = [];
  const fetchImpl = async (url, o) => { seen.push([url, o.headers['x-relay-key'] || null]); if (url.startsWith('https://api.upbit.com')) throw new TypeError('cors'); return { ok: true, json: async () => [{ market: 'KRW-BTC', trade_price: 1 }] }; };
  const cfg = { relayIP: '3.38.120.15', relayKey: 'k' };
  const r = await upGet('ticker', ['KRW-BTC', 'KRW-ETH'], cfg, { fetchImpl });
  assert.equal(r.how, 'relay');
  assert.match(seen[1][0], /\/upbit\/ticker\/KRW-BTC,KRW-ETH$/); assert.equal(seen[1][1], 'k'); assert.equal(seen[0][1], null);
  await upGet('ticker', ['KRW-BTC'], cfg, { fetchImpl });
  assert.match(seen[2][0], /\/upbit\/ticker\//);
  _resetUpbit();
  await assert.rejects(upGet('notices', null, {}, { fetchImpl: async () => { throw new TypeError('x'); } }), /폰: 연결 막힘/);
  await assert.rejects(upGet('notices', null, {}, { fetchImpl }), /잠시 쉼/); // 실패하면 10분 쉼
});

// ── 엔진
async function engine() {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push([a, t]) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, relayIP: '' });
  e.st.kill = false; e.st.pending = null; e.st.positions = []; e.st.cash = 1e6; e.st.waits = []; e.st.upSeen = []; e.st.upBlock = {};
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.st.lastCycle = 0; e.st.lastEarly = 0;
  e.api = { markets: async () => ['IOTX', 'ABC', 'BTC'].map(s => ({ market: `KRW-${s}`, korean_name: s + '코인' })), ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: 1000 })), warnings: async () => [] };
  return { e, said };
}

test('공지: 새 상장은 회의 대기열에, 유의·종료는 24시간 안 사고 보유분 바로 정리, 오래된 공지는 지나감', async () => {
  const { e, said } = await engine();
  const now = Date.now(), iso = ms => new Date(ms).toISOString();
  e.st.positions = [{ id: 'p', market: 'KRW-ABC', name: 'ABC코인', qty: 10, entry: 1000, cost: 10000, stop: 990, target: 1020, openedAt: now - 60e3, mode: 'dry', scalp: true }];
  const closed = [];
  e.close = async (pos, why) => { closed.push([pos.market, why]); e.st.positions = []; };
  const j = { data: { notices: [
    { id: 1, title: '[거래] 아이오엑스(IOTX) KRW 마켓 디지털 자산 추가', listed_at: iso(now - 60e3) },
    { id: 2, title: '[거래] 유의 종목 지정 안내 (ABC)', listed_at: iso(now - 120e3) },
    { id: 3, title: '[거래] 거래지원 종료 안내 (OLD)', listed_at: iso(now - 5 * 3600e3) },
    { id: 4, title: '[거래] 디지털 자산 추가 (NOTONBITHUMB)', listed_at: iso(now - 60e3) },
  ] } };
  globalThis.fetch = async () => ({ ok: true, json: async () => j });
  _resetUpbit();
  await e.upbitNotices(now);
  assert.deepEqual(e.upListings.map(l => l.market), ['KRW-IOTX']);
  assert.ok(e.st.upBlock['KRW-ABC'] > now + 23 * 3600e3);
  assert.deepEqual(closed, [['KRW-ABC', 'upwarning']]);
  assert.match(e.block(e.ph(), 'KRW-ABC'), /업비트/);
  assert.ok(said.some(([a, t]) => a === 'NOVA' && /유의 종목 지정/.test(t)));
  // 같은 공지는 다시 처리하지 않음
  await e.upbitNotices(now + 60e3);
  assert.equal(e.upListings.length, 1);
  // 상장 공지 → 앞당긴 회의 (지난 회의와 상관없이 1분 간격)
  e.st.lastCycle = now - 30e3;
  const ev = e.upbitEarly(now);
  assert.equal(ev.focus[0].market, 'KRW-IOTX'); assert.equal(ev.who, 'NOVA'); assert.ok(ev.focus[0].listing);
  assert.equal(e.upbitEarly(now), null); // 대기열이 비었고 선행 기록도 없음
});

test('선행 신호 → 앞당긴 회의 (지난 회의 3분 뒤, 같은 코인 30분에 한 번, 보유·유의 코인 제외)', async () => {
  const { e } = await engine();
  const t0 = Date.now() - 200e3;
  e.up = new UpbitLead();
  for (let i = 0; i < 8; i++) e.up.push(t0 + i * 15e3, { 'KRW-IOTX': 1000, 'KRW-ABC': 1000 }, { 'KRW-IOTX': 1001, 'KRW-ABC': 1001 });
  const now = t0 + 8 * 15e3;
  e.up.push(now, { 'KRW-IOTX': 1008, 'KRW-ABC': 1008 }, { 'KRW-IOTX': 1002, 'KRW-ABC': 1002 });
  e.st.upBlock = { 'KRW-ABC': now + 3600e3 };
  e.st.lastCycle = now - 60e3;
  assert.equal(e.upbitEarly(now), null); // 지난 회의 1분 전
  e.st.lastCycle = now - 4 * 60e3;
  const ev = e.upbitEarly(now);
  assert.equal(ev.focus[0].market, 'KRW-IOTX'); assert.equal(ev.who, 'DIANA'); assert.match(ev.text, /업비트가 1분 새 \+0\.8%/);
  assert.equal(e.upbitEarly(now), null); // 같은 코인 30분에 한 번
  e.focus = ev.focus;
  const info = e.upbitInfo('KRW-IOTX', now);
  assert.equal(info.leadSignal, true); assert.equal(info.upbit1mPct, 0.8);
});

test('📋 공지가 막히면 공식 마켓 목록: 새 유의 종목은 공지처럼 처리, 새 원화 마켓은 상장 회의 대기열', async () => {
  const { marketEvents } = await import('../../app/js/upbit.js');
  assert.equal(marketEvents([{ market: 'KRW-BTC' }]).warn, null); // 표시 없는 응답(서버 경로)
  const { e, said } = await engine();
  const now = Date.now();
  e.st.positions = [{ id: 'p', market: 'KRW-ABC', name: 'ABC코인', qty: 10, entry: 1000, cost: 10000, stop: 990, target: 1020, openedAt: now - 60e3, mode: 'dry', scalp: true }];
  const closed = [];
  e.close = async (pos, why) => { closed.push([pos.market, why]); e.st.positions = []; };
  const row = (m, w = false) => ({ market: m, korean_name: m, market_event: { warning: w, caution: {} } });
  let list = [row('KRW-BTC'), row('KRW-ABC'), row('KRW-OLD', true)];
  globalThis.fetch = async () => ({ ok: true, json: async () => list });
  _resetUpbit();
  e.api.markets = async () => ['IOTX', 'ABC', 'BTC', 'OLD'].map(s => ({ market: `KRW-${s}`, korean_name: s + '코인' }));
  await e.upbitEvents(now); // 첫 확인: 기준만 (원래 유의인 OLD 는 잠깐씩 계속 막음)
  assert.deepEqual(closed, []); assert.ok(e.st.upBlock['KRW-OLD'] > now); assert.ok(!(e.upListings || []).length);
  list = [row('KRW-BTC'), row('KRW-ABC', true), row('KRW-OLD', true), row('KRW-IOTX')];
  await e.upbitEvents(now + 60e3);
  assert.deepEqual(closed, [['KRW-ABC', 'upwarning']]);
  assert.ok(e.st.upBlock['KRW-ABC'] > now + 23 * 3600e3);
  assert.deepEqual(e.upListings.map(l => l.market), ['KRW-IOTX']);
  assert.ok(said.some(([a, t]) => a === 'NOVA' && /유의 종목으로 지정/.test(t)));
  await e.upbitEvents(now + 120e3); // 같은 변화는 다시 처리 안 함
  assert.equal(e.upListings.length, 1); assert.equal(closed.length, 1);
});
