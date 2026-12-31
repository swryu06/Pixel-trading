// 🛡 v170 munder-difflin 교훈: 악재 알림 안 꺼짐 · 연결 불빛 · 화면 정리 · 빠른 복구 · 비용 바로잡기 · 저장 보호
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as L from '../../app/js/links.js';
import { upGet, upDownUntil, _resetUpbit, UPBIT } from '../../app/js/upbit.js';
import { bnPrices, _resetBinance } from '../../app/js/binance.js';
import { social, _resetSocial, SOCIAL } from '../../app/js/social.js';
import { costUSD, priceOf, promptTokens, LONG_PROMPT, LLM } from '../../app/js/llm.js';
import { registerSecrets } from '../../app/js/redact.js';
import * as S from '../../app/js/store.js';
import * as J from '../../app/js/journal.js';
import * as E from '../../app/js/errlog.js';
import * as O from '../../app/js/owner.js';
import { devWord } from '../../app/js/jobs.js';
import { chiefData } from '../../app/js/chief.js';

const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const T0 = Math.floor(Date.now() / 60e3) * 60e3;
const near = (a, b, m = '') => assert.ok(Math.abs(a - b) < 1e-9, `${m} ${a} ≈ ${b}`);

// ── 1) 🚨 보유 코인 악재 알림은 절대 안 꺼짐 · 사는 쪽만 쉼
const MK = [['BTC', '비트코인', 'Bitcoin'], ['DOGE', '도지코인', 'Dogecoin'], ['SOL', '솔라나', 'Solana']].map(([s, k, e]) => ({ market: `KRW-${s}`, korean_name: k, english_name: e }));
const RSS = items => `<rss><channel>${items.map(([t, ms]) => `<item><title>${t}</title><link>https://x/${encodeURIComponent(t)}</link><pubDate>${new Date(ms).toUTCString()}</pubDate></item>`).join('')}</channel></rss>`;
async function newsEngine(mode) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [], logs = [], calls = { warn: 0, alert: 0 };
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push([a, t]) : k === 'log' ? (a, t) => logs.push([a, t]) : k === 'alert' ? () => calls.alert++ : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, relayIP: '1.2.3.4', relayKey: 'k', newsWatch: true });
  Object.assign(e.st, { kill: false, pending: null, cash: 1e6, waits: [], upBlock: {}, lastCycle: 0, lastEarly: 0, newsCool: {}, newsMeets: [] });
  e.st.positions = [{ id: 'p0', market: 'KRW-DOGE', name: '도지코인', qty: 1, entry: 100, cost: 100, stop: 99, target: 102, openedAt: T0, mode: 'dry', scalp: true }];
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.api = {
    markets: async () => MK, ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: 100 })),
    orderbook: async m => [].concat(m).map(x => ({ market: x, orderbook_units: [{ ask_price: 100.1, bid_price: 100, ask_size: 1, bid_size: 1 }] })),
    warnings: async () => { calls.warn++; return []; }, candles: async () => [],
  };
  let feed = [];
  e.newsFetch = async url => ({ ok: true, status: 200, text: async () => (new URL(url).pathname === '/news/blockmedia' ? RSS(feed) : RSS([])) });
  for (const k of ['newsLog', 'newsSeen']) S.save(k, null);
  S.save('newsGate', { on: true, at: T0 - 3600e3 }); // 뉴스 신호가 켜진 상태여도 사는 쪽은 쉼
  calls.score = 0; e.newsScore = async () => { calls.score++; return 0; }; // 채점은 계속 도는지만 셈 (관문 계산은 newswatch 테스트)
  if (mode === 'down') { e.down = { since: T0 - 5 * 60e3, why: '응답 없음' }; e.api.markets = async () => { throw new Error('빗썸 응답 없음'); }; }
  if (mode === 'kill') e.st.kill = true;
  if (mode === 'constrained' || mode === 'stopped') Object.defineProperty(e, 'brakeLevel', { get: () => mode });
  return { e, said, logs, calls, setFeed: f => { feed = f; } };
}
test('🚨 보유 코인 악재 알림: 빗썸 이상 · 새 매수 멈춤 · 브레이커 제한/정지에도 울림 · 그동안 사는 쪽(유의 조회·회의 줄·앞당긴 회의)만 쉼', async () => {
  for (const mode of ['down', 'kill', 'constrained', 'stopped']) {
    const { e, said, logs, calls, setFeed } = await newsEngine(mode);
    await e.newsPoll(T0); // 처음엔 본 것으로만
    setFeed([['도지코인 상장 폐지 우려', T0 + 60e3], ['솔라나, 글로벌 결제사와 파트너십 체결', T0 + 60e3]]);
    await e.newsTick(T0 + 3 * 60e3);
    assert.ok(said.some(([a, t]) => a === 'NOVA' && /🚨 보유 중인 도지코인 악재 기사/.test(t)), mode + ': 보유 악재 알림');
    assert.ok(calls.alert >= 1, mode + ': 소리·진동');
    assert.equal(calls.score, 1, mode + ': 채점도 계속');
    assert.ok(!e.newsQ?.length, mode + ': 회의 줄 없음');
    assert.equal(calls.warn, 0, mode + ': 유의 종목 조회 안 함');
    e.newsQ = [{ m: 'KRW-SOL', t: 'x', k: 'partner', pub: T0 + 60e3 }];
    assert.equal(e.newsEarly(T0 + 4 * 60e3), null, mode + ': 앞당긴 회의 없음');
    if (mode !== 'down') assert.ok(logs.some(([a, t]) => a === 'NOVA' && /지금은 새 매수 쉼/.test(t)), mode + ': 호재는 기록만');
  }
  // 평소(멈춤 없음)에는 예전처럼 호재 → 회의 줄
  const { e, calls, setFeed } = await newsEngine('');
  await e.newsPoll(T0);
  setFeed([['솔라나, 글로벌 결제사와 파트너십 체결', T0 + 60e3]]);
  await e.newsTick(T0 + 3 * 60e3);
  assert.deepEqual(e.newsQ.map(x => x.m), ['KRW-SOL']); assert.equal(calls.warn, 1);
  // ⚙ 끄면 아예 안 훑음 (대표님이 끈 것만)
  assert.match(read('app/js/newswatch.js'), /if \(this\.cfg\.newsWatch === false\) return;/);
});
test('💬 서킷 브레이커: 할 일이 바뀔 때(action)와 정지만 대화에 · 10분 안 오르내림·풀림은 위 칩에만', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push([a, t]) : () => {} }));
  let d;
  e.breaker = { tick: () => [d], levelFor: () => d.state.level };
  e.st.kill = false;
  d = { changed: true, action: 'none', state: { level: 'steering', cause: null } }; e.brakeTick();
  assert.equal(said.length, 0, '쿨다운 안 오르내림은 조용히');
  assert.equal(e.st.brake, 'steering', '칩 값은 바뀜');
  d = { changed: true, action: 'steer', state: { level: 'steering', cause: null } }; e.brakeTick();
  assert.equal(said.length, 1);
  d = { changed: true, action: 'none', state: { level: 'healthy', cause: null } }; e.brakeTick();
  assert.equal(said.length, 1, '풀림 단계도 조용히');
  d = { changed: true, action: 'none', state: { level: 'stopped', cause: null } }; e.brakeTick();
  assert.equal(said.length, 3, '정지는 늘 말함 + ⏸ v228.32 자동 멈춤 이유 한 줄'); assert.equal(e.st.kill, true); assert.equal(e.st.killWhy.by, 'breaker');
});

// ── 4) 🔌 빠른 복구
test('🔌 쉬는 시간: 30초 → 1분 → 2분 → 4분 → 최대 10분 · 성공하면 처음부터 · 깨우면 짧은 쉼 끝 · 4xx·429 는 긴 쉼 (Retry-After · 최대 1시간)', () => {
  L._resetLinks();
  assert.deepEqual(Array.from({ length: 7 }, (_, i) => L.linkFail('x', { now: 1000 + i })), [30e3, 60e3, 120e3, 240e3, 600e3, 600e3, 600e3]);
  L.linkOk('x', 2000); assert.equal(L.linkFail('x', { now: 3000 }), 30e3, '성공하면 처음부터');
  assert.equal(L.linkFail('x', { now: 3001 }), 60e3);
  assert.equal(L.linkWake(3002), 1, '화면 다시 봄 · 인터넷 돌아옴'); assert.equal(L.linkUntil('x'), 0);
  assert.equal(L.linkFail('x', { now: 4000 }), 30e3, '깨우면 단계도 처음부터');
  assert.equal(L.linkOf('x').n, 3, '연속 실패 수는 그대로 (불빛 "오류 n번")');
  assert.equal(L.linkFail('h', { now: 0, status: 429 }), 10 * 60e3);
  assert.equal(L.linkFail('h2', { now: 0, status: 429, retryAfter: '1800' }), 30 * 60e3, 'Retry-After 가 더 길면 그만큼');
  assert.equal(L.linkFail('h3', { now: 0, status: 403, longMs: 20 * 60e3 }), 20 * 60e3);
  assert.equal(L.linkFail('h4', { now: 0, status: 418, retryAfter: '999999' }), 60 * 60e3, '최대 1시간');
  assert.equal(L.linkFail('h5', { now: 0, status: 429, retryAfter: new Date(15 * 60e3).toUTCString() }), 15 * 60e3, 'HTTP 날짜');
  assert.equal(L.linkFail('s5', { now: 0, status: 503 }), 30e3, '5xx 는 짧은 쉼');
  L.linkWake(1);
  assert.ok(L.linkResting('h', 1) && L.linkResting('h2', 1), '거절(4xx·429) 쉼은 깨워도 그대로');
  assert.equal(L.waitWord(30e3), '30초'); assert.equal(L.waitWord(120e3), '2분');
});
test('🔌 앱을 다시 보거나(visible) 인터넷이 돌아오면(online) 바로 깨움', () => {
  const m = read('app/js/main.js');
  assert.match(m, /visibilityState === 'visible'\) linkWake\(\)/);
  assert.match(m, /addEventListener\('online', \(\) => \{ linkWake\(\);/);
});
test('📈 업비트: 첫 실패 30초 · 또 실패하면 1분 · 깨우면 바로 · 성공하면 처음부터 · 429 는 10분 (Retry-After 더 길면 그만큼) · 자료마다 따로', async () => {
  _resetUpbit();
  const fail = async () => { throw new TypeError('Failed to fetch'); };
  const ok = async () => ({ ok: true, json: async () => [{ market: 'KRW-BTC', trade_price: 1 }] });
  await assert.rejects(upGet('ticker', ['KRW-BTC'], {}, { fetchImpl: fail, now: T0 }), /연결 막힘/);
  assert.equal(upDownUntil('ticker'), T0 + 30e3, '예전: 10분');
  await assert.rejects(upGet('ticker', ['KRW-BTC'], {}, { fetchImpl: ok, now: T0 + 10e3 }), /잠시 쉼/);
  await assert.rejects(upGet('ticker', ['KRW-BTC'], {}, { fetchImpl: fail, now: T0 + 31e3 }));
  assert.equal(upDownUntil('ticker'), T0 + 91e3, '두 번째는 1분');
  L.linkWake(T0 + 40e3);
  assert.equal((await upGet('ticker', ['KRW-BTC'], {}, { fetchImpl: ok, now: T0 + 41e3 })).how, 'direct');
  assert.equal(upDownUntil('ticker'), 0);
  const r429 = async () => ({ ok: false, status: 429, headers: { get: k => (k === 'retry-after' ? '1200' : null) }, json: async () => ({}) });
  await assert.rejects(upGet('notices', null, {}, { fetchImpl: r429, now: T0 }), /HTTP 429/);
  assert.equal(upDownUntil('notices'), T0 + 20 * 60e3, 'Retry-After 20분');
  const r403 = async () => ({ ok: false, status: 403, json: async () => ({}) });
  await assert.rejects(upGet('markets', null, {}, { fetchImpl: r403, now: T0 }));
  assert.equal(upDownUntil('markets'), T0 + UPBIT.failMin * 60e3, '거절은 10분 그대로');
  L.linkWake(T0 + 1);
  assert.equal(upDownUntil('notices'), T0 + 20 * 60e3, '깨워도 거절 쉼은 그대로');
  _resetUpbit(); assert.equal(upDownUntil('notices'), 0);
});
test('🌏 바이낸스: 끊김 3번이면 30초부터 · 쉰 뒤 또 실패하면 1분 · 400·429 는 10분 · 쉬는 시간을 엔진 줄에 알려 줌', async () => {
  _resetBinance();
  const ab = async () => { const e = new Error('Fetch is aborted'); e.name = 'AbortError'; throw e; };
  const e500 = async () => ({ ok: false, status: 500 });
  for (const n of [1, 2]) await assert.rejects(bnPrices(['KRW-A'], { fetchImpl: ab, now: n }), e => e.quiet);
  await assert.rejects(bnPrices(['KRW-A'], { fetchImpl: ab, now: 3 }), e => !e.quiet && e.waitMs === 30e3);
  await assert.rejects(bnPrices(['KRW-A'], { fetchImpl: e500, now: 30e3 + 3 }), e => e.waitMs === 60e3 && /HTTP 500/.test(e.message));
  _resetBinance();
  const r429 = async () => ({ ok: false, status: 429, headers: { get: () => null } });
  await assert.rejects(bnPrices(['KRW-A'], { fetchImpl: r429, now: 0 }), e => e.waitMs === 10 * 60e3);
  assert.match(read('app/js/engine.js'), /waitWord\(e\.waitMs\) \+ ' 쉬고'/);
  _resetBinance();
});
test('🗣 커뮤니티: 실패하면 30초부터 (예전 20분) · 사이트가 거절(4xx)하면 20분 그대로', async () => {
  _resetSocial();
  const picks = [{ market: 'KRW-BTC', name: '비트코인', en: 'Bitcoin' }];
  await social(picks, {}, { fetchImpl: async () => { throw new TypeError('Failed to fetch'); }, now: T0 });
  assert.equal(L.linkUntil('social:stocktwits'), T0 + 30e3);
  _resetSocial();
  await social(picks, {}, { fetchImpl: async () => ({ ok: false, status: 403, text: async () => '' }), now: T0 });
  assert.equal(L.linkUntil('social:stocktwits'), T0 + SOCIAL.failMin * 60e3);
  _resetSocial(); assert.equal(L.linkUntil('social:stocktwits'), 0);
});

// ── 2) 🔌 불빛 · 📋 쉬운 말 · 🧯 오류 기록
test('🔌 불빛: 요청 없이 기록만 읽음 · 쉬운 말 (정상 · 쉬는 중 · 꺼짐 (설정) · 빗썸 이상 · 충전금)', () => {
  L._resetLinks();
  const now = T0;
  L.linkOk('bithumb', now - 12e3); L.linkOk('claude', now - 3 * 60e3);
  L.linkFail('upbit:ticker', { now: now - 1e3, err: 'x' });
  L.linkFail('binance', { now, status: 429 });
  let rows = L.lightRows({ cfg: { relayIP: '', claudeKey: 'sk', binance: true } }, now);
  const t = k => rows.find(r => r.k === k);
  assert.deepEqual(rows.map(r => r.label), ['빗썸 시세', '전달 서버', 'Claude', '업비트', '바이낸스', 'CoinGecko']);
  assert.deepEqual([t('bithumb').c, t('bithumb').t], ['ok', '정상 · 12초 전']);
  assert.deepEqual([t('relay').c, t('relay').t], ['off', '꺼짐 (설정)']);
  assert.equal(t('claude').t, '정상 · 3분 전');
  assert.deepEqual([t('upbit').c, t('upbit').t], ['bad', '쉬는 중 (오류 1번) · 29초 뒤 다시']);
  assert.equal(t('binance').t, '쉬는 중 (요청 한도) · 10분 뒤 다시');
  assert.deepEqual([t('cg').c, t('cg').t], ['idle', '아직 안 받음']);
  rows = L.lightRows({ cfg: { claudeKey: '', upbit: false }, down: { since: now - 4 * 60e3, why: '응답 없음' }, credit: { at: now }, cg: { until: now + 5 * 60e3 } }, now);
  assert.match(t('bithumb').t, /^이상 4분째 \(응답 없음\) · 새로 안 삼 · 보유 감시 계속$/);
  assert.equal(t('claude').t, '꺼짐 (설정)'); assert.equal(t('upbit').t, '꺼짐 (설정)');
  assert.equal(t('cg').t, '쉬는 중 (요청 한도) · 5분 뒤 다시');
  rows = L.lightRows({ cfg: { claudeKey: 'sk' }, credit: { at: now } }, now);
  assert.equal(t('claude').t, '충전금 부족 (충전하면 자동으로 다시)');
  assert.equal(O.downMsg({ since: now - 3 * 60e3 }, now), '🚧 빗썸 응답 이상 3분째 · 새로 안 삼 · 보유 감시 계속');
});
test('📋 직무표 쉬운 말: ⚙ 끔 (설정) · 자동으로 쉼 (이유) · 데이터 못 받음 (언제부터) · 📸 한 장 요약 상태는 그대로', () => {
  L._resetLinks();
  assert.equal(devWord('fast', '⚙ 끔'), '⚙ 끔 (설정)');
  assert.equal(devWord('tune:DIANA', '⚙ 끔 (코드 직원 꺼짐)'), '⚙ 끔 (코드 직원 꺼짐)');
  assert.equal(devWord('fast', '⛔ 쉼'), '자동으로 쉼 (최근 성적이 나빠 잠시)');
  assert.equal(devWord('spr', '꺼짐'), '자동으로 쉼 (기록이 아직 켤 만큼 아님)');
  assert.equal(devWord('fast', '✓ 켜짐'), '✓ 켜짐');
  const at = Date.parse('2026-12-21T01:05:00Z'); // 한국 10:05
  L.linkFail('feeds', { now: at, rest: false }); L.linkFail('feeds', { now: at + 60e3, rest: false });
  assert.equal(devWord('news', '✓ 켜짐', at + 120e3), '데이터 못 받음 (10:05부터)');
  L.linkOk('feeds', at + 180e3); assert.equal(devWord('news', '✓ 켜짐', at + 200e3), '✓ 켜짐');
  L.linkFail('upbit:ticks', { now: at }); assert.equal(devWord('upticks', '기록만', at + 1e3), '데이터 못 받음 (10:05부터)');
});
test('🧯 숨은 오류 기록: 키·비밀번호 지움 · 50개만 · 같은 오류는 횟수만 · 수빈에게는 날짜별 개수만', () => {
  E.errClear();
  registerSecrets(['relayPw-SECRET-1234']);
  const now = Date.parse('2026-12-21T03:00:00Z');
  const x = E.errAdd('error', 'fetch failed relayPw-SECRET-1234 x-relay-key: abc123def456ghi789 sk-ant-api03-ABCDEFGH12345678 key=Zz9yY8xX7wW6vV5uU4', 'https://3-38-120-15.sslip.io/js/engine.js?v=2:120', now);
  assert.doesNotMatch(JSON.stringify(E.errLog()), /SECRET|abc123def456|sk-ant|Zz9yY8|sslip/);
  assert.equal(x.w, '/js/engine.js:120');
  E.errAdd('error', x.m.replace(/^/, ''), '/js/engine.js:120', now + 1e3); // 같은 줄 → 횟수만
  assert.equal(E.errLog().length, 1); assert.equal(E.errLog()[0].n, 2);
  for (let i = 0; i < 60; i++) E.errAdd('promise', 'boom ' + i, '', now + 2e3 + i * 61e3);
  assert.equal(E.errLog().length, 50); assert.equal(E.errLog().at(-1).m, 'boom 59');
  const c = E.errCounts('2026-12-21');
  assert.equal(Object.values(c).reduce((a, b) => a + b, 0), 62);
  // 수빈 자료: 개수만 (오류 글은 안 들어감)
  const e = { cfg: { ...S.DEFAULT_SETTINGS, mode: 'dry', aiDailyBudgetKRW: 1e4 }, st: { day: { aiKRW: 0 } }, ph: () => ({ phase: 'trade', kst: { date: '2026-12-21' } }), wideNow: null, llm: null };
  const d = chiefData(e, now);
  assert.equal(Object.values(d.appErrors).reduce((a, b) => a + b, 0), 62);
  assert.doesNotMatch(JSON.stringify(d), /boom|fetch failed|engine\.js/);
  assert.match(E.errCardHtml('2026-12-21'), /최근 7일 62번/);
  // 백업에도 안 들어감
  assert.match(read('app/js/backup.js'), /'errlog', 'errdays'/);
});

test('📸 한 장 요약: 🔌 연결 6개 · 🧯 오류 수 · 💾 저장 줄 (요청 0) · main.js 에 붙음', () => {
  L._resetLinks(); E.errClear();
  const now = Date.parse('2026-12-21T03:00:00Z');
  L.linkOk('bithumb', now - 12e3); L.linkFail('binance', { now, status: 429 });
  E.errAdd('error', 'boom', '', now); E.errAdd('error', 'boom2', '', now + 61e3);
  const h = O.onePageOwnerHtml({ cfg: { ...S.DEFAULT_SETTINGS }, today: '2026-12-21', now: now + 70e3 });
  for (const w of ['빗썸 시세', '전달 서버', 'Claude', '업비트', '바이낸스', 'CoinGecko', '요청 한도', '🧯 숨은 오류', '오늘 2번 · 7일 2번', '💾 저장 기록', '정상']) assert.ok(h.includes(w), w);
  assert.doesNotMatch(h, /boom/, '오류 글은 안 보이고 개수만');
  assert.match(read('app/js/main.js'), /\$\{onePageOwnerHtml\(\{ cfg: engine\.cfg/);
  E.errClear();
});

// ── 3) 👔 대표 화면 정리
test('👔 관망 이유 줄 · ⏸ 새 매수 멈춤 이름 · 🔔 대표님 할 일 (한 곳에서 정함)', () => {
  assert.equal(O.verdictWhy({ at: T0 - 3 * 60e3, reason: 'insp' }, T0), '관망 · 🔍 감사로 안 삼 (3분 전)'); // v168 이름 (journal OUTCOME insp)
  assert.equal(O.verdictWhy({ at: T0, reason: 'buy' }, T0), '매수 제안·매수 (방금)');
  assert.equal(O.verdictWhy({ at: T0, reason: 'chasewait' }, T0), '🪝 추격 매수 대기 (방금)', '이름에 이미 대기가 있으면 한 번만');
  assert.equal(O.verdictWhy({ at: T0, reason: 'driftwait' }, T0), '⏱ 오른 코인 기다림 (방금)'.replace('⏱ 오른 코인 기다림', '대기 · ⏱ 오른 코인 기다림'));
  assert.equal(O.verdictWhy(null), '');
  J.addOutcome('zen'); assert.equal(J.lastOutcome().reason, 'zen', '마지막 회의 결과는 기억 (매초 기록 전체를 안 읽음)');
  assert.match(O.killHtml(false), /^⏸ 새 매수 멈춤<small>보유 손절·정리는 계속<\/small>$/);
  assert.match(O.killHtml(true), /^▶ 새 매수 다시/);
  // 대표님 눈에 '긴급정지'는 더 없음 (안쪽 이름 kill 은 그대로 · 예전 상태도 그대로 읽힘)
  for (const f of ['app/index.html', 'app/js/main.js', 'app/js/engine.js', 'app/js/risk.js', 'app/js/surgediag.js']) assert.doesNotMatch(read(f), /긴급정지/, f);
  assert.match(read('app/js/engine.js'), /toggleKill\(why = null\) \{\n\s*this\.st\.kill = !this\.st\.kill;/); // ⏸ v228.32 누가 멈췄나
  const pos = (o = {}) => ({ id: 'p', market: 'KRW-A', name: '에이', ...o });
  const base = { st: { positions: [] }, phase: 'trade', today: '2026-12-21' };
  assert.equal(O.ownerNeeds(base).length, 0); assert.equal(O.isOwnerNeeded(base), false);
  const all = O.ownerNeeds({ st: { positions: [pos({ exitFail: { alarmAt: 1 } }), pos({ mode: 'hand', sellAsk: { why: 'stop' } })], pending: { name: '비트' }, credit: { at: 1 } }, storeBad: ['state'], phase: 'off', today: '2026-12-21', bkDay: '2026-12-20', trades: [{ at: '2026-12-21T01:00:00Z' }] });
  assert.deepEqual(all.map(x => x.k), ['store', 'stopsell', 'hand', 'approve', 'credit', 'backup']);
  assert.equal(all[0].go, 'store', '누르면 첫 번째로');
  assert.equal(O.ownerNeeds({ st: { positions: [], pending: { name: '비트' } }, autoOn: true }).length, 0, '자동 매수 중 결재는 대표님 일 아님');
  assert.equal(O.ownerNeeds({ st: { positions: [], pending: { name: '비트', dip: {} } } }).length, 0, '눌림 대기는 결재 아님');
  assert.equal(O.ownerNeeds({ st: { positions: [] }, phase: 'off', today: '2026-12-21', bkDay: '2026-12-21', trades: [{ at: '2026-12-21T01:00:00Z' }] }).length, 0, '오늘 백업했으면 없음');
  assert.equal(O.ownerNeeds({ st: { positions: [] }, phase: 'trade', today: '2026-12-21', bkDay: '', trades: [{ at: '2026-12-21T01:00:00Z' }] }).length, 0, '근무 중엔 백업 알림 없음');
});
test('📂 기록 카드 접기: 첫 문장 한 줄 · 카드마다 기억 · 모두 펼치기 · 📸 한 장 요약은 그대로 위', () => {
  assert.equal(O.firstLine('회의가 매수까지 못 가면 어느 관문에서 멈췄는지 셉니다. 한 곳에 몰려 있으면'), '회의가 매수까지 못 가면 어느 관문에서 멈췄는지 셉니다');
  assert.equal(O.firstLine('a'.repeat(100)).length, 64);
  assert.equal(O.foldOpen({}, 'stats'), false); assert.equal(O.foldOpen({ stats: 1 }, 'stats'), true); assert.equal(O.foldOpen({ _all: 1, stats: 0 }, 'stats'), true);
  const html = read('app/index.html');
  assert.match(html, /<section id="tab-record" class="tab">\s*<div class="btnrow"><button type="button" id="onepage-btn"/, '📸 한 장 요약 버튼이 맨 위 (접는 카드 아님)');
  assert.match(read('app/js/owner.js'), /:scope > \.card/);
  assert.match(read('tests/app/e2e.cjs'), /const openRecord = async \(\) => \{ await goTab\(page, 'record'\)/); // 📁 v181: 들어올 때마다 접히니 들어온 뒤 모두 펼침
});

// ── 5) 🐇 Haiku 긴 입력 값 · 📏 직원별 가장 긴 입력
test('🐇 Haiku 5.5: 한 요청 입력(입력 + 캐시 읽기 + 캐시 저장)이 10만 토큰 넘으면 $0.50/$2.50 · 캐시 값도 같은 배율 · 10만 이하·다른 모델은 그대로', () => {
  const H = 'claude-haiku-5-5';
  assert.equal(LONG_PROMPT, 100_000);
  near(costUSD(H, { input_tokens: 99_000, output_tokens: 1000 }), 99_000 / 1e6 * 0.1 + 1000 / 1e6 * 0.5, '99K');
  near(costUSD(H, { input_tokens: 100_000, output_tokens: 0 }), 100_000 / 1e6 * 0.1, '딱 10만은 그대로');
  near(costUSD(H, { input_tokens: 101_000, output_tokens: 1000 }), 101_000 / 1e6 * 0.5 + 1000 / 1e6 * 2.5, '101K');
  const uc = { input_tokens: 1000, cache_read_input_tokens: 90_000, cache_creation_input_tokens: 10_000, cache_creation: { ephemeral_5m_input_tokens: 6000, ephemeral_1h_input_tokens: 4000 }, output_tokens: 100 };
  assert.equal(promptTokens(uc), 101_000);
  near(costUSD(H, uc), (1000 + 6000 * 1.25 + 4000 * 2 + 90_000 * 0.1) / 1e6 * 0.5 + 100 / 1e6 * 2.5, '캐시도 5배');
  near(costUSD(H, { ...uc, cache_read_input_tokens: 89_000 }), (1000 + 6000 * 1.25 + 4000 * 2 + 89_000 * 0.1) / 1e6 * 0.1 + 100 / 1e6 * 0.5, '100K 이하');
  near(costUSD(H, { input_tokens: 101_000 }, true), 101_000 / 1e6 * 0.5 * 0.5, 'Batch 반값은 그대로');
  near(costUSD('claude-sonnet-5-5', { input_tokens: 150_000 }), 150_000 / 1e6 * 2, 'Sonnet 은 그대로');
  assert.deepEqual(priceOf('claude-opus-5-5', { input_tokens: 500_000 }), [4, 20]);
  assert.match(read('app/js/llm.js'), /서버 도구가 한 요청 안에서 여러 번 도는 경우 usage 가 합쳐서/);
});
test('📏 직원마다 한 번에 보낸 가장 긴 입력: 요청마다 재서 💸 카드에 (10만 넘으면 ⚠)', async () => {
  let got = null;
  const l = new LLM({ apiKey: 'k', model: 'claude-haiku-5-5', onCost: (usd, tok, who) => { got = { usd, tok, who }; } });
  const res = [{ input_tokens: 101_000, output_tokens: 10 }, { input_tokens: 2000, cache_read_input_tokens: 3000, output_tokens: 10 }];
  let i = 0;
  l.client = { beta: { messages: { create: async () => ({ model: 'claude-haiku-5-5', stop_reason: i === 0 ? 'pause_turn' : 'end_turn', content: [{ type: 'text', text: 'ok' }], usage: res[i++] }) } } };
  await l.ask({ system: 's', user: 'u', who: 'NOVA', tools: [{ type: 'web_search' }] });
  assert.equal(got.tok.maxPrompt, 101_000, '이어 받은 두 번 중 큰 쪽');
  near(got.usd, 101_000 / 1e6 * 0.5 + 10 / 1e6 * 2.5 + (2000 + 3000 * 0.1) / 1e6 * 0.1 + 10 / 1e6 * 0.5, '요청마다 따로 값');
  S.save('aicache', {});
  J.addCache('2026-12-21', 'NOVA', got.tok, 100, got.usd);
  J.addCache('2026-12-21', 'NOVA', { input_tokens: 500, maxPrompt: 500 }, 1, 0.001);
  J.addCache('2026-12-20', 'TARO', { input_tokens: 42_000 }, 1, 0.001); // 예전 기록(maxPrompt 없음)은 합계로
  const c = J.cacheByAgent('2026-12-15');
  assert.equal(c.NOVA.max, 101_000); assert.equal(c.TARO.max, 42_000);
  assert.equal(O.maxPromptCell(c.NOVA), '⚠ 101K'); assert.equal(O.maxPromptCell(c.TARO), '42K'); assert.equal(O.maxPromptCell(undefined), '—');
});

// ── 6) 💾 저장 보호
function fakeLS(data) {
  return { get length() { return data.size; }, key: i => [...data.keys()][i] ?? null, getItem: k => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, String(v)), removeItem: k => data.delete(k) };
}
test('💾 깨진 보유·거래 일지·설정·예측: 기본값으로 읽되 덮어쓰지 않음 · 원본 .bad 사본 · 고칠 때까지 폰에 안 씀 · 🔁 복구 시도 · 🆕 새로 시작', async () => {
  const data = new Map(), raw = { state: '{"positions":{"a":1},"cash":5}', journal: '[{"id":1},', settings: '[1,2]', preds: '{"a":1}' };
  for (const [k, v] of Object.entries(raw)) data.set('pt.' + k, v);
  const prev = globalThis.localStorage; globalThis.localStorage = fakeLS(data);
  try {
    const S2 = await import('../../app/js/store.js?v170bad');
    assert.deepEqual(S2.state().positions, [], '보유는 빈 것으로 (깨진 모양을 쓰지 않음)');
    assert.deepEqual(S2.load('journal', []), []); assert.deepEqual(S2.load('preds', []), []);
    assert.equal(S2.settings().claudeKey, ''); assert.equal(S2.settings().mode, 'dry');
    assert.deepEqual(S2.badKeys().sort(), ['journal', 'preds', 'settings', 'state']);
    assert.match(S2.storeIssue.bad.journal.why, /글자가 깨져/); assert.match(S2.storeIssue.bad.state.why, /모양이 틀림/);
    for (const [k, v] of Object.entries(raw)) assert.equal(data.get(`pt.${k}.bad`), v, k + ' 원본 사본');
    // 덮어쓰지 않음 (앱을 켜 둔 동안은 메모리 값)
    S2.saveState({ ...S2.state(), cash: 1 }); S2.append('journal', { id: 2 }); S2.saveSettings({ ...S2.settings(), mode: 'live' });
    for (const [k, v] of Object.entries(raw)) assert.equal(data.get('pt.' + k), v, k + ' 그대로');
    assert.equal(S2.state().cash, 1); assert.deepEqual(S2.load('journal', []), [{ id: 2 }]);
    // 사본은 한 번만 (다시 읽어도 안 바뀜)
    data.set('pt.state.bad', 'first'); S2.load('state', {}); assert.equal(data.get('pt.state.bad'), 'first');
    // 🔁 복구 시도: 아직 깨져 있으면 그대로 · 백업을 불러와 제대로 되면 풀림
    assert.equal(S2.retryBad('journal'), false); assert.ok(S2.badKeys().includes('journal'));
    data.set('pt.journal', '[{"id":9}]');
    assert.equal(S2.retryBad('journal'), true); assert.deepEqual(S2.load('journal', []), [{ id: 9 }, { id: 2 }], '깨진 동안 메모리에만 있던 거래도 붙여 저장');
    assert.deepEqual(JSON.parse(data.get('pt.journal')), [{ id: 9 }, { id: 2 }]);
    S2.append('journal', { id: 10 }); assert.equal(JSON.parse(data.get('pt.journal')).length, 3, '고친 뒤엔 다시 폰에 씀');
    // 🆕 새로 시작: 지금 앱이 쓰는 값(기본값에서 시작)을 씀 · 깨진 원본은 .bad 에 남음
    assert.equal(S2.resetBad('state', S2.DEFAULT_STATE), true);
    assert.equal(JSON.parse(data.get('pt.state')).cash, 1); assert.deepEqual(JSON.parse(data.get('pt.state')).positions, []);
    assert.equal(S2.resetBad('preds', []), true); assert.equal(data.get('pt.preds'), '[]');
    assert.deepEqual(S2.badKeys(), ['settings']);
    assert.deepEqual(S2.storeUsage(globalThis.localStorage).bad, ['settings'], '📏 카드에도');
    // 💾 백업: .bad 사본은 안 넣음 (설정 사본엔 키가 있을 수 있음) · 불러올 때 모양 검사
    data.set('pt.settings.bad', '{"claudeKey":"sk-ant-secret-xyz"}');
    const { makeBackup, restoreBackup } = await import('../../app/js/backup.js');
    const b = makeBackup(globalThis.localStorage);
    assert.ok(!Object.keys(b.data).some(k => /\.bad$/.test(k))); assert.doesNotMatch(JSON.stringify(b), /sk-ant/);
    const data2 = new Map([['pt.settings', '{"claudeKey":"mine"}']]), ls2 = fakeLS(data2);
    const r = restoreBackup({ app: 'pixel-trading-backup', data: { journal: '{"x":1}', preds: '[1]', settings: '[]', 'state.bad': '{}' } }, ls2);
    assert.equal(r.n, 1); assert.equal(data2.get('pt.preds'), '[1]'); assert.equal(data2.get('pt.journal'), undefined); assert.equal(data2.get('pt.settings'), '{"claudeKey":"mine"}');
  } finally { globalThis.localStorage = prev; }
});
test('💾 깨진 기록이 있으면 새로 안 삼 (팔기·손절은 계속) · 알림 한 번', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push([a, t]) : () => {} }));
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  Object.defineProperty(e, 'brakeLevel', { get: () => 'healthy' }); e.down = null; e.st.kill = false;
  S.storeIssue.bad.journal = { at: 1, why: '글자가 깨져 읽을 수 없음' };
  try {
    assert.match(e.block(e.ph(), 'KRW-A'), /저장된 기록이 깨져 읽히지 않음: 거래 일지 \(새로 안 삼 · 보유 손절·정리는 계속\)/);
    assert.match(read('app/js/engine.js'), /S\.badKeys\(\)\.length && Date\.now\(\) - \(this\.badSaid/);
  } finally { delete S.storeIssue.bad.journal; }
  assert.doesNotMatch(String(e.block(e.ph(), 'KRW-A') || ''), /깨져/);
});

// ── 🔧 v170 검사 결과 반영
test('🔧 F1 빗썸 시세가 실패해 틱이 멈춰도 보유 코인 악재 알림은 나감 (진짜 tick)', async () => {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push([a, t]) : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, newsWatch: true, relayIP: '1.2.3.4', relayKey: 'k', upbit: false, binance: false, mcap: false, themeLane: 'off', breadth: false, fastLane: false, autopsy: false, livePrice: false });
  e.st.positions = [{ id: 'p0', market: 'KRW-DOGE', name: '도지코인', qty: 1, entry: 100, cost: 100, stop: 50, target: 200, openedAt: Date.now(), mode: 'dry', scalp: true }];
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.api = new Proxy({ markets: async () => MK, ticker: async () => { throw new Error('빗썸 응답 없음'); }, warnings: async () => [], candles: async () => [], orderbook: async () => [] },
    { get: (t, k) => t[k] || (async () => { throw new Error('stub ' + String(k)); }) });
  let feed = [];
  e.newsFetch = async url => ({ ok: true, status: 200, text: async () => (new URL(url).pathname === '/news/blockmedia' ? RSS(feed) : RSS([])) });
  for (const k of ['newsLog', 'newsSeen']) S.save(k, null);
  S.save('newsGate', { on: true, at: Date.now() - 3600e3 });
  await e.newsPoll(Date.now() - 300e3);
  feed = [['도지코인 상장 폐지 우려', Date.now() - 30e3]];
  let threw = 0;
  for (let i = 0; i < 4; i++) { e.lastHealth = Date.now(); e.newsAt = 0; try { await e.tick(); } catch { threw++; } await new Promise(r => setTimeout(r, 30)); }
  assert.ok(threw >= 1, '시세 오류로 틱은 멈춤');
  assert.ok(said.some(([, t]) => /🚨 보유 중인 도지코인 악재/.test(t)), '그래도 보유 악재 알림');
  const src = read('app/js/engine.js');
  assert.ok(src.indexOf('this.newsTick().catch') < src.indexOf('// 1) 보유 감시'), '뉴스는 보유 감시 앞에서 시작');
});
function quotaLS(data, cap) {
  const size = () => [...data].reduce((n, [k, v]) => n + k.length + v.length, 0);
  return { get length() { return data.size; }, key: i => [...data.keys()][i] ?? null, getItem: k => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => { const old = data.get(k); data.set(k, String(v)); if (size() > cap) { if (old == null) data.delete(k); else data.set(k, old); throw new Error('QuotaExceededError'); } }, removeItem: k => data.delete(k) };
}
test('🔧 F2 깨진 원본: 예전 사고 사본이 있으면 이번 것은 .bad2 · 자리가 없으면 화면용 기록을 줄여 남김 · 그래도 못 남기면 "보관함"이라 안 함', async () => {
  const prev = globalThis.localStorage;
  try {
    // (a) 두 번째 사고: .bad 는 첫 사고 그대로, 이번 원본은 .bad2
    let data = new Map([['pt.journal', '[{"a":1},'], ['pt.journal.bad', 'first incident raw']]);
    globalThis.localStorage = fakeLS(data);
    let S2 = await import('../../app/js/store.js?v170f2a');
    S2.load('journal', []);
    assert.equal(data.get('pt.journal.bad'), 'first incident raw'); assert.equal(data.get('pt.journal.bad2'), '[{"a":1},');
    assert.equal(S2.storeIssue.bad.journal.kept, true);
    S2.resetBad('journal', []); assert.equal(data.get('pt.journal.bad2'), '[{"a":1},', '새로 시작해도 이번 원본은 남음');
    const { makeBackup } = await import('../../app/js/backup.js');
    assert.ok(!Object.keys(makeBackup(globalThis.localStorage).data).some(k => /\.bad2?$/.test(k)), '.bad2 도 백업에 안 넣음');
    // (b) 자리 없음: 화면용 기록(대화)을 줄여 자리를 만들고 남김
    const big = JSON.stringify(Array.from({ length: 200 }, (_, i) => ({ t: 'x'.repeat(30) + i })));
    data = new Map([['pt.console', big], ['pt.state', '{"positions":{"a":1},"cash":5,"pad":"' + 'y'.repeat(800) + '"}']]);
    const cap = [...data].reduce((n, [k, v]) => n + k.length + v.length, 0) + 100;
    globalThis.localStorage = quotaLS(data, cap);
    S2 = await import('../../app/js/store.js?v170f2b');
    S2.state();
    assert.equal(S2.storeIssue.bad.state.kept, true); assert.ok(data.get('pt.state.bad')?.includes('pad'), '원본 사본 남김');
    assert.ok(JSON.parse(data.get('pt.console')).length < 200, '대화 기록을 줄여 자리 만듦');
    // (c) 줄일 것도 없으면 kept=false → 상자·확인창이 "못 남김 · 지워집니다"
    data = new Map([['pt.journal', '{"not":"array","pad":"' + 'z'.repeat(500) + '"}']]);
    globalThis.localStorage = quotaLS(data, [...data].reduce((n, [k, v]) => n + k.length + v.length, 0) + 50);
    S2 = await import('../../app/js/store.js?v170f2c');
    S2.load('journal', []);
    assert.equal(S2.storeIssue.bad.journal.kept, false); assert.equal(data.get('pt.journal.bad'), undefined);
    assert.equal(S2.keepBadNow('journal'), false, '새로 시작 전에 한 번 더 해 봐도 자리 없음');
    const own = read('app/js/owner.js');
    assert.match(own, /const kept = S\.keepBadNow\(key\)/); assert.match(own, /깨진 원본을 따로 남기지 못했어요\. 새로 시작하면 깨진 원본은 지워집니다/);
    assert.match(own, /원본 사본 못 남김/);
  } finally { globalThis.localStorage = prev; }
});
test('🔧 F3 깨진 보유·설정이면 "손절은 계속"이라고 거꾸로 말하지 않음 (기록마다 실제 영향)', async () => {
  assert.equal(S.badEffect(['journal']), '보유 손절·정리는 계속');
  assert.match(S.badEffect(['settings']), /빗썸 키를 못 읽어 실전 손절 매도가 안 됩니다 · ⚙에서 키를 다시 넣어 주세요/);
  assert.match(S.badEffect(['state']), /앱이 손절을 못 봅니다 · 빗썸 앱에서 직접 확인/);
  assert.doesNotMatch(S.badEffect(['settings', 'state']), /손절·정리는 계속/);
  const { Engine } = await import('../../app/js/engine.js');
  const said = [];
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push([a, t]) : () => {} }));
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  Object.defineProperty(e, 'brakeLevel', { get: () => 'healthy' }); e.down = null; e.st.kill = false;
  S.storeIssue.bad.settings = { at: 1, why: '글자가 깨져 읽을 수 없음' };
  try {
    const b = e.block(e.ph(), 'KRW-A');
    assert.match(b, /설정 \(새로 안 삼 · 빗썸 키를 못 읽어 실전 손절 매도가 안 됩니다/); assert.doesNotMatch(b, /손절·정리는 계속/);
  } finally { delete S.storeIssue.bad.settings; }
  assert.match(read('app/js/engine.js'), /고칠 때까지 새로 사지 않습니다 \(\$\{S\.badEffect\(\)\}\)/);
  assert.match(read('app/js/main.js'), /\$\{S\.badEffect\(\)\}/);
  assert.match(read('app/js/owner.js'), /\$\{esc\(S\.badEffect\(bad\)\)\}/);
  assert.match(read('app/js/owner.js'), /key === 'settings' \? `✗ \$\{label\}은\(는\) 아직 깨져 있어요\. ⚙에서/, 'F4: 설정은 백업이 아니라 키를 다시 넣고 새로 시작');
});
test('🔧 F5 오류 위치: 스택 줄 속 주소(호스트·?뒤)도 지움 · F6 전달 서버가 Retry-After 를 앱에 보여 줌', () => {
  E.errClear();
  const now = Date.parse('2026-12-21T03:00:00Z');
  const a = E.errAdd('promise', 'x', '    at Engine.tick (https://me.github.io/Pixel-trading/js/engine.js?v=3:450:12)', now);
  const b = E.errAdd('promise', 'y', 'tick@https://me.github.io/Pixel-trading/js/engine.js:450:12', now + 1);
  for (const x of [a, b]) { assert.doesNotMatch(x.w, /github\.io|https?:|\?v=/); assert.match(x.w, /Pixel-trading\/js\/engine\.js/); }
  E.errClear();
  const caddy = read('relay/Caddyfile');
  assert.equal((caddy.match(/header >Access-Control-Expose-Headers "Retry-After"/g) || []).length, 3, '빗썸 경로 + 뉴스·업비트·커뮤니티 공용 묶음 + ⚡ 코인니스');
});
test('🔧 F8 표에 없는 모델 이름(날짜 붙음 등)이 오면 요청한 모델 값으로 (짧은 Haiku 가 Opus 값이 되지 않게)', async () => {
  let got = null;
  const l = new LLM({ apiKey: 'k', model: 'claude-haiku-5-5', onCost: usd => { got = usd; } });
  l.client = { beta: { messages: { create: async () => ({ model: 'claude-haiku-5-5-20261201', stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }], usage: { input_tokens: 50_000, output_tokens: 100 } }) } } };
  await l.ask({ system: 's', user: 'u', who: 'NOVA' });
  near(got, 50_000 / 1e6 * 0.1 + 100 / 1e6 * 0.5, 'Haiku 값');
});
test('🔧 화면: 이모지 반쪽 안 자름 · 늦게 붙은 카드도 접힘 · 카드 이름은 …card id 먼저 · 방금 · 회의 전 멈춤은 "마지막 분석" · 백업 알림 1분 캐시', () => {
  const s = O.firstLine('가'.repeat(62) + '🔍 검사팀', 64);
  assert.doesNotMatch(s, /[\ud800-\udbff](?![\udc00-\udfff])/, '외톨이 반쪽 없음'); assert.ok(s.endsWith('…'));
  const own = read('app/js/owner.js');
  assert.match(own, /cards\(\)\.some\(c => !c\.classList\.contains\('foldable'\) && c\.querySelector\(':scope > h2'\)\)\) \{ applyFold\(\)/);
  assert.match(own, /card\.querySelector\('\[id\$="card"\]'\)\?\.id \|\| card\.querySelector\('\[id\]'\)\?\.id/);
  assert.match(own, /tradesC \|\| c\.now - tradesAt > 60e3/);
  for (const r of ['same', 'nocoin', 'gate', 'precheck', 'cash', 'protect', 'sim']) assert.ok(O.PRE_MEET.has(r), r);
  assert.ok(!O.PRE_MEET.has('insp'));
  assert.match(own, /MEET_R\.has\(J\.lastOutcome\(\)\?\.reason\) \? '마지막 회의' : '마지막 분석'/);
  L._resetLinks(); L.linkOk('bithumb', T0 - 2e3);
  assert.equal(L.lightRows({ cfg: {} }, T0).find(r => r.k === 'bithumb').t, '정상 · 방금');
  L._resetLinks();
  const css = read('app/style.css');
  assert.match(css, /\.bar\{grid-template-columns:1\.15fr \.85fr \.95fr 1\.05fr\}\.bar button\{word-break:keep-all\}/);
  assert.match(css, /\.chip\.lights\{cursor:pointer;background:var\(--panel2\);color:inherit/);
});

// ── SW · 새 모듈
test('📦 서비스 워커: pt-v198 · 새 모듈(links · errlog · owner) 포함', () => {
  const sw = read('app/sw.js');
  assert.match(sw, /const V = 'pt-v228.222'/);
  for (const f of ['links', 'errlog', 'owner']) assert.match(sw, new RegExp(`'js/${f}\\.js'`));
});

test('📂 접힌 카드 상태 칩: FOLD_KIT 키마다 실제 카드의 접기 키(첫 [id$=card] · 없으면 첫 id)와 맞음 (🎯 놓친 급등 = surgecard)', () => {
  const html = read('app/index.html');
  const keys = new Set(html.split(/<div class="px card(?: hide)?">/).slice(1).map(c => (c.match(/id="([^"]*card)"/) || c.match(/id="([^"]+)"/))?.[1]).filter(Boolean));
  for (const k of Object.keys(O.FOLD_KIT)) assert.ok(keys.has(k), `FOLD_KIT ${k} → 카드 접기 키에 없음`);
  assert.equal(O.FOLD_KIT.surgecard, 'surge'); assert.equal(O.FOLD_KIT.surgen, undefined);
});
