import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, createHash } from 'node:crypto';
import { jwtHS256, queryString, Bithumb, fmtVol } from '../../app/js/bithumb.js';
import { features, kimchi, bookImbalance, upstreamIndicators } from '../../app/js/ta.js';
import { phase, kstParts } from '../../app/js/schedule.js';

test('JWT HS256 은 표준 HMAC 서명과 같다', async () => {
  const t = await jwtHS256({ access_key: 'ak', nonce: 'n', timestamp: 1 }, 'secret');
  const [h, b, s] = t.split('.');
  const want = createHmac('sha256', 'secret').update(`${h}.${b}`).digest('base64url');
  assert.equal(s, want);
  assert.deepEqual(JSON.parse(Buffer.from(b, 'base64url')), { access_key: 'ak', nonce: 'n', timestamp: 1 });
});

test('주문 요청은 본문의 query_hash 를 실어 JSON 으로 보낸다', async () => {
  let seen;
  const api = new Bithumb({ key: 'ak', secret: 'sk' }, async (url, opt) => { seen = { url, opt }; return new Response('{"uuid":"u1"}', { status: 201 }); });
  const r = await api.buyMarketKRW('KRW-BTC', 10000.7);
  assert.equal(r.uuid, 'u1');
  assert.equal(seen.url, 'https://api.bithumb.com/v1/orders');
  assert.deepEqual(JSON.parse(seen.opt.body), { market: 'KRW-BTC', side: 'bid', ord_type: 'price', price: '10000' });
  const tok = seen.opt.headers.authorization.replace('Bearer ', '').split('.')[1];
  const p = JSON.parse(Buffer.from(tok, 'base64url'));
  const qh = createHash('sha512').update('market=KRW-BTC&side=bid&ord_type=price&price=10000').digest('hex');
  assert.equal(p.query_hash, qh); assert.equal(p.query_hash_alg, 'SHA512'); assert.equal(p.access_key, 'ak');
});

test('빗썸 오류 메시지를 읽어 준다, 네트워크 오류는 network', async () => {
  const api = new Bithumb({ key: 'a', secret: 'b' }, async () => new Response('{"error":{"name":"invalid_access_key","message":"잘못된 키"}}', { status: 401 }));
  await assert.rejects(api.accounts(), /401.*invalid_access_key/);
  const api2 = new Bithumb({}, async () => { throw new TypeError('Load failed'); });
  await assert.rejects(api2.markets(), e => e.kind === 'network' && /인터넷/.test(e.message));
  await assert.rejects(new Bithumb({}).accounts(), e => e.kind === 'nokey');
});

test('수량 포맷은 내림', () => {
  assert.equal(fmtVol(0.123456789), '0.12345678');
  assert.equal(fmtVol(2), '2');
  assert.equal(queryString({ a: 1, b: ['x', 'y'], c: null }), 'a=1&b%5B%5D=x&b%5B%5D=y');
});

test('지표는 TradingAgents 원본 indicatorsOf 로 계산', () => {
  const up = Array.from({ length: 60 }, (_, i) => ({ t: 'd' + i, high: 101 + i, low: 99 + i, close: 100 + i }));
  const r = upstreamIndicators(up);
  assert.equal(r.columns.rsi_14.at(-1), 100);
  const flat = Array.from({ length: 60 }, (_, i) => ({ t: 'd' + i, high: 102, low: 98, close: 100 }));
  assert.equal(upstreamIndicators(flat).columns.atr_14.at(-1), 4);
  assert.equal(kimchi(1450 * 100 * 1.02, 1450, 100), 2);
  assert.deepEqual(bookImbalance({ orderbook_units: [{ ask_price: 101, ask_size: 1, bid_price: 100, bid_size: 3 }] }).imbalance, 0.5);
});

test('features 는 숫자를 채운다', () => {
  const mk = n => Array.from({ length: n }, (_, i) => { const p = 1000 + i + Math.sin(i) * 5; return { open: p - 1, high: p + 3, low: p - 3, close: p, volume: 10 + (i % 7), value: (10 + (i % 7)) * p }; });
  const f = features(mk(200), mk(120));
  for (const k of ['price', 'rsi14', 'atrPct', 'vwap', 'ret4h', 'bbPctB']) assert.ok(Number.isFinite(f[k]), k);
  assert.equal(f.trend1h, 'up');
});

test('시간표: 평일 18-21, 주말 08:30-21, 반납 60분 전 진입 금지, 30분 전 정리', () => {
  const S = { weekday: ['18:00', '21:00'], weekend: ['08:30', '21:00'], noEntryMin: 60, flattenMin: 30 };
  const at = s => new Date(s + '+09:00');
  assert.equal(phase(S, at('2026-12-15T17:59:00')).phase, 'off');      // 화요일
  assert.equal(phase(S, at('2026-12-15T18:00:00')).phase, 'trade');
  assert.equal(phase(S, at('2026-12-15T20:00:00')).phase, 'noentry');
  assert.equal(phase(S, at('2026-12-15T20:30:00')).phase, 'flatten');
  assert.equal(phase(S, at('2026-12-15T21:00:00')).phase, 'off');
  assert.equal(phase(S, at('2026-12-19T09:00:00')).phase, 'trade');    // 토요일
  assert.equal(phase(S, at('2026-12-19T08:00:00')).phase, 'off');
  assert.equal(kstParts(at('2026-12-19T09:00:00')).weekend, true);
});

test('Munder Difflin 원본: 비밀값 가리기, 서킷 브레이커, 보관 정리, 결재 판정', async () => {
  const { redact, registerSecrets } = await import('../../app/js/redact.js');
  registerSecrets(['bithumb-secret-value-123']);
  assert.equal(redact('키 bithumb-secret-value-123 와 sk-ant-abcdefghijklmnopqrstuv'), '키 [redacted] 와 [redacted]');
  const up = await import('../../app/vendor/upstream.mjs');
  const b = new up.CircuitBreaker(() => ({ errorStormLimit: 3 }));
  for (let i = 0; i < 3; i++) b.recordError('FIRM');
  assert.equal(b.tick([{ agentId: 'FIRM', sample: null, progressing: true }], Date.now())[0].state.level, 'steering');
  for (let i = 0; i < 1; i++) b.recordError('FIRM');
  assert.equal(b.tick([{ agentId: 'FIRM', sample: null, progressing: true }], Date.now())[0].state.level, 'constrained');
  assert.equal(b.tick([{ agentId: 'FIRM', sample: null, progressing: true }], Date.now())[0].state.level, 'constrained'); // hardStop 꺼짐 → 정지까지 안 감
  const card = { status: 'blocked', humanQA: [{ q: '매수?', askedAt: 'x' }] };
  assert.ok(up.waitsOnHuman(card)); card.humanQA[0].a = '승인'; assert.ok(!up.waitsOnHuman(card));
  const { append } = await import('../../app/js/store.js');
  for (let i = 0; i < 405; i++) append('lessons', { i });
  assert.equal((await import('../../app/js/journal.js')).lessons().length, 400);
});

test('임시 근무: 정해진 시간 밖에서도 반납 시각까지 매매', async () => {
  const { phase, addExtra, endExtra } = await import('../../app/js/schedule.js');
  const base = { weekday: ['18:00', '21:00'], weekend: ['08:30', '21:00'], noEntryMin: 60, flattenMin: 30, holidays: [], extra: [] };
  const at = hm => new Date(`2026-12-15T${hm}:00+09:00`); // 화요일
  assert.equal(phase(base, at('15:46')).phase, 'off');
  const s1 = addExtra(base, '18:30', at('15:46'));
  const p = phase(s1, at('15:50'));
  assert.equal(p.phase, 'trade'); assert.ok(p.extra);
  assert.equal(p.end, 21 * 60); // 18:00 정규 시간과 이어져서 21:00까지
  const s2 = addExtra(base, '17:00', at('15:46'));
  assert.equal(phase(s2, at('16:05')).phase, 'noentry');
  assert.equal(phase(s2, at('16:35')).phase, 'flatten');
  assert.equal(phase(s2, at('17:10')).phase, 'off');
  assert.equal(phase(s2, at('18:10')).phase, 'trade'); // 정규 시간은 그대로
  assert.equal(phase(endExtra(s2, at('16:10')), at('16:11')).phase, 'off');
  assert.equal(phase(s2, new Date('2026-12-16T16:05:00+09:00')).phase, 'off'); // 다음 날엔 없음
  assert.throws(() => addExtra(base, '15:00', at('15:46')));
});

test('직원 성적표: 잘 맞히면 가중치가 오르고, 자주 틀리면 내려감 (8건 전엔 1)', async () => {
  const { agentStats } = await import('../../app/js/journal.js');
  const mk = (src, hits, n) => Array.from({ length: n }, (_, i) => ({ src, verdict: 'UP', ret: i < hits ? 1 : -1, hit: i < hits }));
  const s = agentStats([...mk('TARO', 8, 10), ...mk('DIANA', 3, 10), ...mk('NOVA', 5, 5)]);
  assert.equal(s.TARO.hit, 80); assert.ok(s.TARO.w > 1.4);
  assert.equal(s.DIANA.hit, 30); assert.ok(s.DIANA.w < 0.6);
  assert.equal(s.NOVA.w, 1); assert.equal(s.LEVI.n, 0);
});

test('전달 서버 주소: 고정 IP → https://IP.sslip.io, 잘못된 값은 빈 문자열', async () => {
  const { relayBase, bithumbFor } = await import('../../app/js/bithumb.js');
  assert.equal(relayBase('3.38.120.15'), 'https://3-38-120-15.sslip.io');
  assert.equal(relayBase(' 3.38.120.15 '), 'https://3-38-120-15.sslip.io');
  assert.equal(relayBase('abc'), ''); assert.equal(relayBase(''), '');
  const a = bithumbFor({ relayIP: '1.2.3.4', relayKey: 'k', bithumbKey: 'x', bithumbSecret: 'y' });
  assert.equal(a.base, 'https://1-2-3-4.sslip.io'); assert.equal(a.relayKey, 'k');
  const b = bithumbFor({ relayIP: '', relayKey: 'k' });
  assert.equal(b.base, 'https://api.bithumb.com'); assert.equal(b.relayKey, '');
});

test('앱 안의 설치 스크립트가 relay/install.sh 와 똑같음', async () => {
  const { INSTALL_SH } = await import('../../app/js/relay-script.js');
  const fs = await import('node:fs');
  assert.equal(INSTALL_SH, fs.readFileSync(new URL('../../relay/install.sh', import.meta.url), 'utf8'));
});

test('검색 로봇을 막은 사이트는 빼고 다시 검색', async () => {
  const { LLM, blockedFrom, BLOCKED_DOMAINS } = await import('../../app/js/llm.js');
  assert.deepEqual(blockedFrom("400 The following domains are not accessible to our user agent: ['mk.co.kr', 'yna.co.kr']. Read more"), ['mk.co.kr', 'yna.co.kr']);
  const llm = new LLM({ apiKey: 'x', model: 'claude-opus-5-5' });
  const seen = [];
  llm.client = { beta: { messages: { create: async body => {
    const doms = body.tools[0].allowed_domains; seen.push(doms);
    if (doms.includes('bad.kr')) { const e = new Error("400 The following domains are not accessible to our user agent: ['bad.kr']."); e.status = 400; throw e; }
    return { content: [{ type: 'text', text: 'ok' }], stop_reason: 'end_turn', usage: {} };
  } } } };
  const r = await llm.ask({ system: 's', user: 'u', tools: [{ type: 'web_search_20260318', name: 'web_search', allowed_domains: ['bad.kr', 'good.kr'] }] });
  assert.equal(r.text, 'ok'); assert.deepEqual(seen.at(-1), ['good.kr']); assert.ok(BLOCKED_DOMAINS.has('bad.kr'));
});

test('서류 던지기: 포물선으로 날아가 받는 사람 위치에 도착 (움직여도 따라감)', async () => {
  const { Papers } = await import('../../app/js/office.js');
  const P = new Papers(); let to = [100, 100];
  P.throw([0, 100], () => to, 0, 1000);
  P.step(500); const [x, y] = P.pos(P.list[0]);
  assert.ok(x > 40 && x < 60 && y < 80, `mid ${x},${y}`); // 가운데쯤에서 위로 솟음
  to = [120, 90]; assert.equal(P.pos(P.list[0])[0], 60); // 받는 사람이 움직이면 목표도 따라감
  P.step(499); assert.equal(P.active, 1); P.step(2); assert.equal(P.active, 0); assert.ok(P.sparks.length > 0); // 도착하면 반짝
});

test('차트: 코인 목록 순서·중복 제거, 가격 범위에 보유 선 포함, EMA', async () => {
  const { chartCoins, priceRange, ema, fmtPx } = await import('../../app/js/chart.js');
  const st = { positions: [{ market: 'KRW-XRP', name: '엑스알피' }], pending: null, watch: { coins: [{ m: 'KRW-XRP', name: '엑스알피' }, { m: 'KRW-SOL', name: '솔라나' }] } };
  const cs = chartCoins(st, { board: [{ market: 'KRW-ETH', name: '이더리움' }] });
  assert.deepEqual(cs.map(c => c.market + c.tag), ['KRW-XRP보유', 'KRW-ETH후보', 'KRW-SOLSIM', 'KRW-BTC']);
  const r = priceRange([{ low: 100, high: 110 }], [{ v: 120 }, { v: 95 }]);
  assert.ok(r.lo < 95 && r.hi > 120);
  assert.deepEqual(ema([1, 1, 1], 20), [1, 1, 1]);
  assert.equal(fmtPx(140000000), (140000000).toLocaleString('ko-KR')); assert.equal(fmtPx(0.012345), '0.01235');
});

test('후보 풀: 거래대금 최소 기준·호가 차이 기준으로 작은 코인 뺌, 고른 코인은 유지', async () => {
  const { buildPool, spreadPct, MIN_VALUE_KRW } = await import('../../app/js/market.js');
  assert.equal(+spreadPct({ orderbook_units: [{ ask_price: 1001, bid_price: 1000 }] }).toFixed(3), 0.1);
  const t = (m, v, chg = 0.01) => ({ market: m, acc_trade_price_24h: v, signed_change_rate: chg });
  const tradable = [t('KRW-BTC', 1e11), t('KRW-WIDE', 5e9, 0.2), t('KRW-THIN', MIN_VALUE_KRW / 2, 0.3)];
  const { pool, dropped, thinN, wideN } = buildPool(tradable, ['KRW-FAV'], { 'KRW-WIDE': 0.8, 'KRW-BTC': 0.02 }, { coinMode: 'auto' });
  assert.deepEqual(pool, ['KRW-FAV', 'KRW-BTC']);
  assert.equal(dropped, 2); assert.equal(thinN, 1); assert.equal(wideN, 1);
  assert.deepEqual(buildPool(tradable, [], { 'KRW-WIDE': 0.4 }, { coinMode: 'auto' }).pool, ['KRW-WIDE', 'KRW-BTC'], '0.4%는 안전선 안: 시뮬이 판단');
  assert.deepEqual(buildPool(tradable, ['KRW-FAV'], {}, { coinMode: 'only' }).pool, ['KRW-FAV']);
});

test('pool: every liquid coin is scanned, charts fetched a few at a time', async () => {
  const { buildPool, mapLimit, MIN_VALUE_KRW } = await import('../../app/js/market.js');
  const tradable = Array.from({ length: 120 }, (_, i) => ({ market: `KRW-C${i}`, acc_trade_price_24h: i < 90 ? 1e10 - i : MIN_VALUE_KRW / 2, signed_change_rate: 0 }));
  const { pool, dropped } = buildPool(tradable, [], {}, { coinMode: 'auto' });
  assert.equal(pool.length, 90);
  assert.equal(dropped, 30);
  let live = 0, peak = 0;
  const out = await mapLimit([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 3, async x => { live++; peak = Math.max(peak, live); await new Promise(r => setTimeout(r, 5)); live--; return x * 2; });
  assert.deepEqual(out, [2, 4, 6, 8, 10, 12, 14, 16, 18, 20]);
  assert.equal(peak, 3);
});

test('bithumb: GET retried on 429, orders are not', async () => {
  const { Bithumb } = await import('../../app/js/bithumb.js');
  let n = 0;
  const f = async () => { n++; return { ok: n > 1, status: n > 1 ? 200 : 429, text: async () => n > 1 ? '[]' : '{"error":{"name":"too_many"}}' }; };
  await new Bithumb({}, f).candles('KRW-BTC');
  assert.equal(n, 2);
  n = 0;
  const g = async () => { n++; return { ok: false, status: 429, text: async () => '{}' }; };
  await assert.rejects(new Bithumb({ key: 'k', secret: 's' }, g).buyMarketKRW('KRW-BTC', 6000));
  assert.equal(n, 1);
});

test('♾ 시간 제한 없음: 언제나 매매 시간, 반납 정리 없음', async () => {
  const { phase } = await import('../../app/js/schedule.js');
  const { checkExit } = await import('../../app/js/risk.js');
  const sched = { weekday: ['18:00', '21:00'], weekend: ['08:30', '21:00'], noEntryMin: 60, flattenMin: 30, holidays: [], extra: [], always: true };
  for (const iso of ['2026-12-17T03:00:00+09:00', '2026-12-17T20:50:00+09:00', '2026-12-19T23:59:00+09:00']) {
    const ph = phase(sched, new Date(iso));
    assert.equal(ph.phase, 'trade', iso); assert.equal(ph.always, true); assert.ok(ph.end >= 0 && ph.end < 1440);
  }
  const pos = { entry: 100, stop: 98, initStop: 98, target: 104, openedAt: Date.now() };
  assert.equal(checkExit(pos, 100, phase(sched, new Date('2026-12-17T20:59:00+09:00')), { timeStopMin: 0, partialTakePct: 50 }), '');
  assert.equal(phase({ ...sched, always: false }, new Date('2026-12-17T20:59:00+09:00')).phase, 'flatten');
});

test('봉 to 시각: 빗썸 문서 형식(yyyy-MM-dd HH:mm:ss)부터 시험, 배열이 아닌 응답이면 다음 형식, 된 형식은 기억', async () => {
  const { Bithumb } = await import('../../app/js/bithumb.js');
  Bithumb.toWay = undefined;
  const tos = [];
  const api = new Bithumb({}, async url => {
    const to = new URL(url).searchParams.get('to'); tos.push(to);
    if (!to) return new Response('[]', { status: 200 });
    return new Response(to.includes('T') && !to.includes('+') ? '[{"candle_date_time_kst":"2026-12-18T10:00:00"},{"candle_date_time_kst":"2026-12-18T09:55:00"}]' : '{"status":"0000","data":"bad"}', { status: 200 });
  });
  const bars = await api.candles('KRW-BTC', 5, 200, '2026-12-18T10:05:00+09:00');
  assert.deepEqual(tos, ['2026-12-18 10:05:00', '2026-12-18T10:05:00']);
  assert.equal(bars[0].candle_date_time_kst, '2026-12-18T09:55:00'); // 오래된 → 최신
  tos.length = 0;
  await api.candles('KRW-BTC', 5, 200, '2026-12-18T09:55:00+09:00');
  assert.deepEqual(tos, ['2026-12-18T09:55:00']);                       // 기억한 형식부터
  const bad = new Bithumb({}, async () => new Response('{"status":"0000"}', { status: 200 }));
  Bithumb.toWay = undefined;
  await assert.rejects(bad.candles('KRW-BTC', 5, 200, '2026-12-18T10:05:00+09:00'), /봉 대신 다른 응답이 옴: \{"status":"0000"\}/);
  Bithumb.toWay = undefined;
});
