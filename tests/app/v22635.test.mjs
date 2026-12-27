// ⚡ v226.35 코인니스 한글 속보 → 기찬 (그림자 먼저 · 증명되면 실전)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as N from '../../app/js/news.js';
import * as W from '../../app/js/newswatch.js';
import * as S from '../../app/js/store.js';
import * as F from '../../app/js/famcrit.js';
import * as L from '../../app/js/levers.js';
import * as B from '../../app/js/backup.js';

const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const T0 = Math.floor(Date.now() / 60e3) * 60e3;
const iso = ms => new Date(ms + 9 * 3600e3).toISOString().replace('Z', '+09:00');
// 공개 코드에서 본 실제 항목 모양 (research.md: id · title · content · publishAt(+09:00) · link · isImportant · bull/bear …)
const item = (id, title, ms, x = {}) => ({ originCodes: [], id, categoryId: 3, title, content: `${title} 본문 <b>요약</b>`, thumbnailImage: null, contentImage: null, link: null, linkTitle: null, bull: 1, bear: 0, isBull: true, isImportant: false, publishAt: iso(ms), quoteCount: 0, isObserve: false, ...x });
const RSS = items => `<rss><channel>${items.map(([t, ms]) => `<item><title>${t}</title><link>https://x/${encodeURIComponent(t)}</link><pubDate>${new Date(ms).toUTCString()}</pubDate></item>`).join('')}</channel></rss>`;

// ── 1) 읽기: JSON · 감싼 JSON · RSS · 이상한 응답
test('🧾 코인니스 읽기: JSON 배열 (publishAt +09:00 · link 없으면 coinness.com/news/id · 본문 요약 · 중요 표시)', () => {
  const a = N.parseCoinness(JSON.stringify([item(1077222, '이지 크립토, 뉴질랜드 달러 연동 스테이블코인 발행 예정', T0), item(9, '솔라나 &amp; 파트너십', T0 - 60e3, { link: 'https://coinness.com/community/lounge/1', isImportant: true })]));
  assert.equal(a.length, 2);
  assert.deepEqual({ ...a[0], summary: undefined }, { title: '이지 크립토, 뉴질랜드 달러 연동 스테이블코인 발행 예정', url: 'https://coinness.com/news/1077222', at: T0, source: '코인니스', summary: undefined, cid: '1077222' });
  assert.match(a[0].summary, /본문 요약/); assert.doesNotMatch(a[0].summary, /<b>/);
  assert.equal(a[1].title, '솔라나 & 파트너십'); assert.equal(a[1].url, 'https://coinness.com/community/lounge/1'); assert.equal(a[1].imp, 1);
  // http · javascript 링크는 안 씀
  assert.equal(N.parseCoinness(JSON.stringify([item(3, 't', T0, { link: 'javascript:alert(1)' })]))[0].url, 'https://coinness.com/news/3');
  // 숫자 시각(초·밀리초)
  assert.equal(N.parseCoinness(JSON.stringify([{ id: 1, title: 'a', publishAt: T0 / 1e3 }]))[0].at, T0);
});
test('🧾 코인니스 읽기: { data | items | list | result | news } 로 감싼 응답 · RSS 도 · 같은 id/제목은 한 번 · 최대 개수', () => {
  for (const k of ['data', 'items', 'list', 'result', 'news']) assert.equal(N.parseCoinness(JSON.stringify({ [k]: [item(1, 'a', T0)] })).length, 1, k);
  assert.equal(N.parseCoinness(JSON.stringify({ data: { list: [item(1, 'a', T0)] } })).length, 1);
  const r = N.parseCoinness(RSS([['비트코인 급등', T0]]));
  assert.equal(r[0].title, '비트코인 급등'); assert.equal(r[0].source, '코인니스');
  const d = N.parseCoinness(JSON.stringify([item(1, 'a', T0), item(1, 'a', T0), item(2, 'b', T0), { title: 'b', publishAt: iso(T0) }]));
  assert.deepEqual(d.map(x => x.title), ['a', 'b']);
  assert.equal(N.parseCoinness(JSON.stringify(Array.from({ length: 50 }, (_, i) => item(i + 1, 't' + i, T0)))).length, 30);
  assert.equal(N.parseCoinness(JSON.stringify([]))?.length, 0, '빈 목록은 오류 아님 (새 소식 없음)');
});
test('🧾 코인니스 읽기: 이상한 응답 → "형식 확인 필요" 오류 (fetchFeeds 가 그 피드만 건너뜀 · 다른 뉴스 그대로)', async () => {
  for (const bad of ['<html>점검 중</html>', '{"error":"x"}', '"str"', 'null', '[1,2,3]', JSON.stringify([{ foo: 1 }]), JSON.stringify([{ title: 't', publishAt: 'not a date' }]), 'x'.repeat(500e3)]) {
    assert.throws(() => N.parseCoinness(bad), /형식 확인 필요/, bad.slice(0, 30));
  }
  const fetchImpl = async url => ({ ok: true, status: 200, text: async () => (url.includes('/news/coinness') ? '<html>바뀐 페이지</html>' : RSS([['비트코인 상승', T0]])) });
  const got = await N.fetchFeeds({ relayIP: '1.2.3.4' }, { fetchImpl, now: T0, feeds: { ...N.FEEDS, coinness: N.CN_FEED } });
  assert.equal(got.find(g => g.kind === 'coinness').err, '형식 확인 필요');
  for (const g of got.filter(g => g.kind !== 'coinness')) assert.equal(g.a.length, 1, g.kind + ' 그대로');
});

// ── 2) 다른 뉴스는 그대로 · 기찬 회의 기사엔 증명된 뒤에만
test('📰 다른 뉴스 그대로: 기본 피드 4곳 (코인니스는 FEEDS 밖) · 증명 전엔 기찬 회의 기사에 코인니스 없음 · 증명 + ⚙ 자동이면 넣음', async () => {
  assert.deepEqual(Object.keys(N.FEEDS), ['blockmedia', 'tokenpost', 'digitaltoday', 'yna']);
  const hit = [];
  const fetchImpl = async url => { hit.push(new URL(url).pathname); return { ok: true, status: 200, text: async () => (url.includes('/news/coinness') ? JSON.stringify([item(5, '코인니스: 솔라나 상장', T0 - 60e3)]) : RSS([['블록 비트코인 상승', T0 - 120e3]])) }; };
  S.save('newsGateCn', null);
  let g = await N.gatherNews({ relayIP: '1.2.3.4', relayKey: 'k' }, [{ market: 'KRW-SOL', name: '솔라나' }], { fetchImpl, now: T0 });
  assert.ok(!hit.includes('/news/coinness')); assert.equal(g.status.length, 4); assert.ok(!g.articles.some(a => a.feed === 'coinness'));
  S.save('newsGateCn', { on: true, at: T0 - 86400e3 });
  hit.length = 0;
  g = await N.gatherNews({ relayIP: '1.2.3.4', relayKey: 'k' }, [{ market: 'KRW-SOL', name: '솔라나' }], { fetchImpl, now: T0 });
  assert.ok(hit.includes('/news/coinness')); assert.equal(g.status.length, 5);
  const c = g.articles.find(a => a.feed === 'coinness'); assert.ok(c); assert.equal(c.market, 'KRW-SOL'); assert.equal(c.source, '코인니스');
  g = await N.gatherNews({ relayIP: '1.2.3.4', relayKey: 'k', newsCoinness: 'on' }, [], { fetchImpl, now: T0 });
  assert.equal(g.status.length, 4, '⚙ 기록만이면 증명돼도 안 넣음');
  g = await N.gatherNews({ relayIP: '1.2.3.4', relayKey: 'k', newsCoinness: 'off' }, [], { fetchImpl, now: T0 });
  assert.equal(g.status.length, 4);
  S.save('newsGateCn', null);
});
test('⚙ newsCoinness: 기본 auto · on/shadow = 기록만 · off · 📰 뉴스 신호를 끄면 같이 꺼짐', () => {
  assert.equal(S.DEFAULT_SETTINGS.newsCoinness, 'auto');
  assert.match(read('app/js/store.js'), /newsCoinness: 'auto',/);
  assert.equal(N.cnMode({}), 'auto'); assert.equal(N.cnMode({ newsCoinness: 'on' }), 'on'); assert.equal(N.cnMode({ newsCoinness: 'shadow' }), 'on');
  assert.equal(N.cnMode({ newsCoinness: 'off' }), 'off'); assert.equal(N.cnMode({ newsCoinness: 'zzz' }), 'auto'); assert.equal(N.cnMode({ newsWatch: false }), 'off');
  const html = read('app/index.html');
  assert.match(html, /<select name="newsCoinness"><option value="auto">[^<]*<\/option><option value="on">[^<]*<\/option><option value="off">/);
  assert.match(read('app/js/main.js'), /c\.newsCoinness = CN_MODES\.includes\(v\) \? v : 'auto'/);
  assert.match(read('app/js/settingsui.js'), /newsCoinness: \['proof'/);
});

// ── 3) 엔진: 그림자 먼저 · 증명되면 실전 · 끄면 안 받음 · LTE 간격
const MK = [['BTC', '비트코인', 'Bitcoin'], ['DOGE', '도지코인', 'Dogecoin'], ['SOL', '솔라나', 'Solana'], ['XRP', '엑스알피', 'XRP']].map(([s, k, e]) => ({ market: `KRW-${s}`, korean_name: k, english_name: e }));
async function eng(cfg = {}) {
  const { Engine } = await import('../../app/js/engine.js');
  const said = [], logs = [], calls = { cn: 0, main: 0, warn: 0, alert: 0 };
  const e = new Engine(new Proxy({}, { get: (_, k) => k === 'say' ? (a, t) => said.push([a, t]) : k === 'log' ? (a, t) => logs.push([a, t]) : k === 'alert' ? () => calls.alert++ : () => {} }));
  Object.assign(e.cfg, { claudeKey: '', mode: 'dry', style: 'scalp', protect: false, relayIP: '1.2.3.4', relayKey: 'k', newsWatch: true, ...cfg });
  Object.assign(e.st, { kill: false, pending: null, cash: 1e6, waits: [], upBlock: {}, lastCycle: 0, lastEarly: 0, newsCool: {}, newsMeets: [] });
  e.st.positions = [{ id: 'p0', market: 'KRW-DOGE', name: '도지코인', qty: 1, entry: 100, cost: 100, stop: 99, target: 102, openedAt: T0, mode: 'dry', scalp: true }];
  e.ph = () => ({ phase: 'trade', minutesLeft: 100, end: 1260, kst: { date: e.st.day.date, min: 1100 } });
  e.block = () => '';
  e.api = {
    markets: async () => MK, ticker: async m => [].concat(m).map(x => ({ market: x, trade_price: 100 })),
    orderbook: async m => [].concat(m).map(x => ({ market: x, orderbook_units: [{ ask_price: 100.1, bid_price: 100, ask_size: 1, bid_size: 1 }] })),
    warnings: async () => { calls.warn++; return []; }, candles: async () => [],
  };
  let cn = [], main = [];
  e.newsFetch = async url => { const p = new URL(url).pathname; if (p === '/news/coinness') { calls.cn++; return { ok: true, status: 200, text: async () => JSON.stringify(cn) }; } calls.main++; return { ok: true, status: 200, text: async () => (p === '/news/tokenpost' ? RSS(main) : RSS([])) }; };
  for (const k of ['newsLog', 'newsSeen', 'newsLogCn', 'newsSeenCn', 'newsCnStat', 'newsCnLead', 'newsGate', 'newsGateCn']) S.save(k, null);
  return { e, said, logs, calls, setCn: x => { cn = x; }, setMain: x => { main = x; } };
}
test('👻 증명 전: 코인니스 호재 속보는 기록만 (회의 줄 없음 · 유의 조회 없음) · 보유 코인 악재는 바로 알림', async () => {
  const { e, said, logs, calls, setCn } = await eng();
  await e.newsCnPoll(T0); // 처음은 본 것으로만
  setCn([item(11, '솔라나, 글로벌 결제사와 파트너십 체결', T0 + 30e3), item(12, '도지코인 해킹 피해 발생', T0 + 30e3), item(13, '비트코인 횡보', T0 + 30e3)]);
  const n = await e.newsCnPoll(T0 + 75e3);
  assert.equal(n, 2, 'BTC 뺌');
  assert.ok(!e.newsQ?.length); assert.equal(calls.warn, 0);
  const log = S.load('newsLogCn', []);
  assert.deepEqual(log.map(x => [x.m, x.s]), [['KRW-SOL', '호재'], ['KRW-DOGE', '악재']]);
  assert.equal(S.load('newsLog', null), null, '📰 기사 기록과 따로');
  assert.ok(said.some(([a, t]) => a === 'NOVA' && /코인니스 속보: 보유 중인 도지코인 악재/.test(t))); assert.ok(calls.alert >= 1);
  assert.ok(logs.some(([a, t]) => a === 'NOVA' && /코인니스 기록만 \(그림자\): 솔라나/.test(t)));
  // 같은 기사 다시 와도 한 번만
  assert.equal(await e.newsCnPoll(T0 + 150e3), 0);
  assert.equal(S.load('newsCnStat').ok, true);
  // 📰 증명(newsGate)만 켜져도 코인니스 줄은 안 생김 (따로 증명)
  S.save('newsGate', { on: true, at: T0 - 86400e3 });
  setCn([item(14, '엑스알피 미국 대형 은행과 제휴', T0 + 200e3)]);
  await e.newsCnPoll(T0 + 225e3);
  assert.ok(!e.newsQ?.length, '코인니스 자기 증명 전');
  // 줄에 억지로 넣어도 앞당긴 회의는 코인니스 증명 전엔 버림
  e.newsQ = [{ m: 'KRW-XRP', t: 'x', k: 'partner', pub: T0 + 200e3, cn: 1 }];
  assert.equal(e.newsEarly(T0 + 230e3), null); assert.equal(e.newsQ.length, 0);
});
test('✅ 코인니스 증명 뒤 (⚙ 자동): 새 호재 속보 → 회의 줄 → 앞당긴 회의 (⚡ 코인니스 속보) · ⚙ 기록만이면 증명돼도 안 함', async () => {
  for (const mode of ['auto', 'on']) {
    const { e, calls, setCn } = await eng({ newsCoinness: mode });
    S.save('newsGateCn', { on: true, at: T0 - 86400e3 });
    await e.newsCnPoll(T0);
    setCn([item(21, '솔라나, 글로벌 결제사와 파트너십 체결', T0 + 30e3)]);
    await e.newsCnPoll(T0 + 75e3);
    if (mode === 'on') { assert.ok(!e.newsQ?.length, '기록만'); continue; }
    assert.deepEqual(e.newsQ.map(x => [x.m, x.cn, x.src]), [['KRW-SOL', 1, '코인니스']]); assert.equal(calls.warn, 1);
    const r = e.newsEarly(T0 + 90e3);
    assert.equal(r.kind, 'news'); assert.match(r.text, /⚡ 코인니스 속보 솔라나 새 소식/); assert.equal(r.focus[0].news.src, '코인니스');
    // 📰 증명이 꺼져 있어도 코인니스 줄은 남고 · 📰 줄은 버림
    e.newsQ = [{ m: 'KRW-XRP', t: 'x', k: 'partner', pub: T0 + 80e3 }, { m: 'KRW-DOGE', t: 'y', k: 'partner', pub: T0 + 80e3, cn: 1 }];
    e.st.lastEarly = 0; e.st.newsMeets = [];
    e.newsEarly(T0 + 200e3);
    assert.ok(!e.newsQ.some(x => !x.cn), '📰 줄은 📰 증명으로');
  }
});
test('⛔ ⚙ 끔 · 📰 뉴스 신호 끔 · 화면 꺼짐: 코인니스 안 받음 · LTE 간격 (⚡스캘핑 75초 · 그 외 90초)', async () => {
  assert.deepEqual(W.CNW.everySec, { scalp: 75, swing: 90 });
  for (const [cfg, want] of [[{ newsCoinness: 'off' }, 0], [{ newsWatch: false }, 0], [{}, 2]]) {
    const { e, calls } = await eng(cfg);
    e.newsScore = async () => 0;
    await e.newsTick(T0); await e.newsTick(T0 + 30e3); await e.newsTick(T0 + 60e3); await e.newsTick(T0 + 76e3);
    assert.equal(calls.cn, want, JSON.stringify(cfg));
  }
  { // 그 외(스윙)는 90초
    const { e, calls } = await eng({ style: 'swing' });
    e.newsScore = async () => 0;
    await e.newsTick(T0); await e.newsTick(T0 + 80e3); assert.equal(calls.cn, 1); await e.newsTick(T0 + 91e3); assert.equal(calls.cn, 2);
  }
  { // 화면 꺼짐 (document hidden) → 안 받음
    const { e, calls } = await eng();
    e.newsScore = async () => 0;
    globalThis.document = { visibilityState: 'hidden' };
    try { await e.newsTick(T0); assert.equal(calls.cn, 0); } finally { delete globalThis.document; }
    await e.newsTick(T0 + 1e3); assert.equal(calls.cn, 1);
  }
  assert.match(read('relay/Caddyfile'), /languageCode=ko&limit=10/, '한 번에 10건');
});
test('🧾 형식이 바뀌면: 코인니스만 조용히 건너뜀 · 📋 "코인니스: 형식 확인 필요" · 📰 기사 받기는 그대로', async () => {
  const { e, setCn, setMain, calls } = await eng();
  e.newsFetch = (f => async url => (url.includes('/news/coinness') ? { ok: true, status: 200, text: async () => '<html>점검</html>' } : f(url)))(e.newsFetch);
  setCn([]); setMain([]);
  assert.equal(await e.newsCnPoll(T0), 0);
  assert.deepEqual({ ok: S.load('newsCnStat').ok, err: S.load('newsCnStat').err }, { ok: false, err: '형식 확인 필요' });
  const html = W.cnCard({ cfg: {}, now: T0 });
  assert.match(html, /코인니스: 형식 확인 필요/);
  const { kitRows } = await import('../../app/js/kit.js');
  const row = kitRows({}, {}).find(x => x.at(-1) === 'newsCn'); assert.ok(row); assert.match(row[1], /코인니스: 형식 확인 필요/);
  await e.newsPoll(T0); assert.ok(calls.main >= 4, '📰 피드는 그대로 받음');
});

// ── 4) 채점 (5·15·30·60분 · 평소 흐름 대비 · 비용 뺌) · 따로 증명
const bars = (from, to, f) => { const out = []; for (let t = from; t <= to; t += 60e3) { const p = f(t); out.push({ t: new Date(t + 9 * 3600e3).toISOString().slice(0, 19), open: p, high: p, low: p, close: p }); } return out; };
test('📏 코인니스 채점: 5·15·30·60분 뒤 (비용 뺌) + 뉴스 전 60분 흐름 대비 (원래 오르던 코인이면 덜 셈)', () => {
  const at = T0, e = { at, px: 100 };
  const b = bars(at - 75 * 60e3, at + 125 * 60e3, t => t <= at ? 100 + (t - at) / 60e3 * 0.01 : 100 + (t - at) / 60e3 * 0.05); // 전: 1분 +0.01 · 뒤: 1분 +0.05
  const r = W.scoreCn(e, b, 0.1, 0.1);
  assert.equal(r.n5, +((100.25 / 100 - 1) * 100 - 0.1).toFixed(3));
  assert.equal(r.n15, +((100.75 / 100 - 1) * 100 - 0.1).toFixed(3));
  assert.equal(r.n30, +((101.5 / 100 - 1) * 100 - 0.1).toFixed(3));
  assert.ok(r.dr > 0.0099 && r.dr < 0.0102, '평소 1분 흐름 ≈ +0.01%');
  assert.ok(Math.abs(r.x15 - (r.n15 - r.dr * 15)) < 1e-3); assert.ok(r.x60 < r.n60);
  assert.deepEqual(W.scoreCn({ at, px: null }, b, 0.1, 0.1).n5, null);
});
test('🚦 코인니스 관문 = 📰 관문(newsGate) 그대로 · 기록이 따로라 📰 증명과 섞이지 않음 · 📋 묶음(K)에 ⚡ 코인니스 하나 더 (25개)', async () => {
  assert.equal(F.FAM.all, 25); assert.ok(L.FAM_KEYS.includes('newsCn')); assert.equal(L.FAM_KEYS.length, F.FAM.all);
  assert.ok(B.LEVER_KEYS.includes('newsGateCn')); assert.ok(S.IDB_KEYS.includes('newsLogCn'));
  const { e, said } = await eng();
  // 좋은 코인니스 호재 기록 (10일 · 하루 3묶음) → 하루 한 번 2번 연속 → 켜짐 · 📰 관문은 그대로
  const log = [];
  for (let d = 0; d < 10; d++) for (let j = 0; j < 3; j++) log.push({ id: `c${d}${j}`, at: T0 - (12 - d) * 86400e3 + j * 3 * 3600e3, pub: 0, m: 'KRW-SOL', k: 'partner', s: '호재', t: 't', px: 100, sc: 1, n30: 0.6 + (j - 1) * 0.1 + (d % 2) * 0.05 });
  S.save('newsLogCn', log);
  e.api.candles = async () => [];
  await e.newsScore(T0); await e.newsScore(T0 + 86400e3);
  assert.equal(S.load('newsGateCn').on, true, '코인니스 증명');
  assert.ok(!S.load('newsGate', {})?.on, '📰 관문은 안 바뀜');
  assert.ok(said.some(([a, t]) => a === 'NOVA' && /코인니스 속보가 증명됐어요/.test(t)));
  assert.equal(N.cnLive({}), true); assert.equal(N.cnLive({ newsCoinness: 'on' }), false);
  const row = L.leverRows({}).find(r => r.key === 'newsCn'); assert.equal(row.on, true);
  S.save('newsGateCn', null); S.save('newsLogCn', null);
});

// ── 5) ⏱ 몇 초 먼저
test('⏱ 코인니스가 토큰포스트·블록미디어보다 몇 초 먼저: 같은 코인 · 20분 안 · 양쪽 다 들어온 뒤 서로 가장 가까운 것끼리 한 번만 짝 · 평균', () => {
  let st = W.leadNote(null, 'cn', [{ m: 'KRW-SOL', pub: T0 }], T0);
  st = W.leadNote(st, 'ot', [{ m: 'KRW-SOL', pub: T0 + 300e3, src: '토큰포스트' }, { m: 'KRW-SOL', pub: T0 + 400e3, src: '블록미디어' }], T0 + 400e3);
  assert.equal(st.leads.length, 0, '🔧 고침: 바로 짝 안 지음 (다른 곳 기사가 더 올 수 있음)');
  st = W.leadNote(st, 'cn', [], T0 + 3600e3);
  assert.deepEqual(st.leads.map(x => [x.m, x.s, x.src]), [['KRW-SOL', 300, '토큰포스트']], '한 번만 짝');
  st = W.leadNote(st, 'ot', [{ m: 'KRW-XRP', pub: T0 + 100e3, src: '연합뉴스 경제' }], T0 + 400e3); // 다른 언론은 안 셈
  st = W.leadNote(st, 'ot', [{ m: 'KRW-DOGE', pub: T0 + 100e3, src: '블록미디어' }], T0 + 400e3);
  st = W.leadNote(st, 'cn', [{ m: 'KRW-DOGE', pub: T0 + 160e3 }], T0 + 400e3); // 코인니스가 늦음 → −60초
  st = W.leadNote(st, 'cn', [{ m: 'KRW-BTC', pub: T0 }], T0 + 400e3);
  st = W.leadNote(st, 'cn', [{ m: 'KRW-ETH', pub: T0 }], T0 + 400e3);
  st = W.leadNote(st, 'ot', [{ m: 'KRW-ETH', pub: T0 + 25 * 60e3, src: '토큰포스트' }], T0 + 25 * 60e3); // 20분 넘음 → 다른 소식
  st = W.leadNote(st, 'cn', [], T0 + 3 * 3600e3);
  const s = W.leadStats(st);
  assert.deepEqual(s, { n: 2, avg: 120, early: 1 });
  const html = W.cnCard({ cfg: {}, now: T0, log: [], gate: {}, stat: { at: T0, ok: true, n: 10 }, lead: st });
  assert.match(html, /평균 120초 먼저/); assert.match(html, /같은 소식 2건 · 먼저 1건/);
  assert.match(W.cnCard({ cfg: { newsCoinness: 'off' }, now: T0, log: [], gate: {}, stat: null, lead: null }), /⚙ 끔/);
});
test('⏱ 엔진: 📰 토큰포스트 기사 · ⚡ 코인니스 속보가 같은 코인이면 앞섬 기록 · 📋 카드에 코인니스 수 · 그림자 결과 · 증명 상태', async () => {
  const { e, setCn, setMain } = await eng();
  await e.newsCnPoll(T0); await e.newsPoll(T0);
  setCn([item(31, '솔라나, 결제사와 파트너십', T0 + 10e3)]);
  await e.newsCnPoll(T0 + 75e3);
  setMain([['솔라나, 글로벌 결제사와 손잡아', T0 + 190e3]]);
  await e.newsPoll(T0 + 200e3);
  assert.equal(W.leadStats(S.load('newsCnLead')).n, 0, '양쪽 기사가 다 들어올 때까지 기다림');
  setCn([item(31, '솔라나, 결제사와 파트너십', T0 + 10e3)]);
  await e.newsCnPoll(T0 + 3600e3); // 다음 코인니스 받기 때 짝 지음 (새 기사 없어도)
  assert.deepEqual(W.leadStats(S.load('newsCnLead')), { n: 1, avg: 180, early: 1 });
  const html = W.newsCard({ cfg: {}, now: T0 + 300e3 });
  assert.match(html, /⚡ 코인니스 \(한글 속보\)/); assert.match(html, /코인니스 기록<\/span><b>1건/); assert.match(html, /기록만 \(그림자\)/); assert.match(html, /평균 3분 먼저|평균 180초 먼저/);
});

// ── 6) 전달 서버 경로 (고정 · 잠김)
test('🔒 전달 서버 /news/coinness: 비밀번호 검사 뒤 · 고정 주소·쿼리 (앱 쿼리 안 넘김) · GET 만 · 앱 주소만 · 쿠키·Referer·UA 안 보냄 · 시간 제한', () => {
  const c = read('relay/Caddyfile');
  const i = c.indexOf('handle /news/coinness {'), nk = c.indexOf('@nokey not header X-Relay-Key');
  assert.ok(i > 0 && nk > 0 && nk < i, '비밀번호 검사 뒤');
  const blk = c.slice(i, c.indexOf('\n\t}\n', i));
  assert.match(blk, /not method GET[\s\S]*respond "method not allowed" 405/);
  assert.match(blk, /header Origin \*\s*\n\s*not header Origin "\{\$APP_ORIGIN\}"[\s\S]*respond "bad origin" 403/);
  assert.match(blk, /rewrite \* \/feed\/v1\/breaking-news\?languageCode=ko&limit=10\n/);
  assert.doesNotMatch(blk, /\{query\}|\{uri\}|\{path|\{re\./, '앱이 보낸 경로·쿼리를 안 씀');
  assert.match(blk, /reverse_proxy \{\$NEWS_CN:https:\/\/api\.coinness\.com\} \{/);
  for (const h of ['-X-Relay-Key', '-Origin', '-Referer', '-Cookie', '-Authorization', '-X-Forwarded-For', 'User-Agent "Mozilla/5.0"']) assert.ok(blk.includes('header_up ' + h), h);
  assert.ok(blk.includes('header_down -Set-Cookie'));
  assert.match(blk, /dial_timeout 5s/); assert.match(blk, /response_header_timeout 8s/);
  assert.match(c, /handle \/news\/tokenpost \{\n\t\timport news \/rss \{\$NEWS_TP:https:\/\/www\.tokenpost\.kr\}/, '다른 뉴스 경로 그대로');
  assert.match(read('tests/app/e2e-relay.cjs'), /NEWS_CN: 'http:\/\/127\.0\.0\.1:9922'/);
  assert.ok(N.CN_FEED.path === '/news/coinness' && !N.CN_FEED.params, '앱은 쿼리를 안 붙임');
});
test('🗂 버전 · SW · README', () => {
  assert.match(read('app/sw.js'), /^const V = 'pt-v228\.143';$/m);
  assert.match(read('app/js/update.js'), /APP_V = 'v228\.143'/);
  const r = read('app/README.md'); assert.match(r, /## ⚡ v228\.11: 코인니스/); assert.match(r, /코인니스/);
});

// ── 🔧 v226.35 고침 1
test('🔧 고침 1: 코인니스 응답 512KB 넘으면 그만 받고 "형식 확인 필요" · 전달 서버 3xx 안 따라감 (redirect: error)', async () => {
  const opts = [];
  const big = (n, chunk = 64 * 1024) => { let sent = 0, cancelled = false; const body = new ReadableStream({ pull(c) { if (sent >= n) return c.close(); sent += chunk; c.enqueue(new Uint8Array(chunk).fill(97)); }, cancel() { cancelled = true; } }); return { body, get sent() { return sent; }, get cancelled() { return cancelled; } }; };
  const b = big(300 * 1024 * 1024);
  const fetchImpl = async (url, o) => { opts.push(o); return url.includes('/news/coinness') ? { ok: true, status: 200, body: b.body, text: async () => { throw new Error('전부 읽으면 안 됨'); } } : { ok: true, status: 200, text: async () => RSS([['비트코인 상승', T0]]) }; };
  const got = await N.fetchFeeds({ relayIP: '1.2.3.4', relayKey: 'k' }, { fetchImpl, now: T0, feeds: { ...N.FEEDS, coinness: N.CN_FEED } });
  assert.equal(got.find(g => g.kind === 'coinness').err, '형식 확인 필요');
  assert.ok(b.sent <= N.CN_MAX_BYTES + 128 * 1024, '상한 넘자마자 멈춤: ' + b.sent); assert.ok(b.cancelled);
  for (const g of got.filter(g => g.kind !== 'coinness')) assert.equal(g.a.length, 1, g.kind + ' 그대로');
  assert.ok(opts.every(o => o.redirect === 'error'), '전달 서버 요청은 3xx 를 안 따라감 (비밀번호 새지 않게)');
  // 작은 응답은 스트림으로 읽어도 그대로 (한글 조각이 잘려도 됨)
  const enc = new TextEncoder().encode(JSON.stringify([item(7, '솔라나, 결제사와 파트너십', T0)]));
  const body = new ReadableStream({ start(c) { for (let i = 0; i < enc.length; i += 5) c.enqueue(enc.slice(i, i + 5)); c.close(); } });
  const a = await N.fetchFeed('https://r', 'k', N.CN_FEED, async () => ({ ok: true, status: 200, body }));
  assert.equal(a[0].title, '솔라나, 결제사와 파트너십');
  // body 없는 응답(옛 브라우저·시험)도 크기 검사
  await assert.rejects(N.readCapped({ text: async () => 'x'.repeat(600 * 1024) }), /형식 확인 필요/);
});
test('🔧 고침 1: ⏱ 앞섬은 다른 소식끼리 짝 안 지음 (예전: 100분 떨어진 다른 솔라나 기사와 짝 → "100분 먼저")', () => {
  let st = W.leadNote(null, 'cn', [{ m: 'KRW-SOL', pub: T0, k: 'other' }], T0 + 30e3); // 코인니스: 다른 솔라나 소식
  st = W.leadNote(st, 'ot', [{ m: 'KRW-SOL', pub: T0 + 100 * 60e3, k: 'partner', src: '토큰포스트' }], T0 + 101 * 60e3); // 토큰포스트: 새 사건
  st = W.leadNote(st, 'cn', [{ m: 'KRW-SOL', pub: T0 + 101 * 60e3, k: 'partner' }], T0 + 102 * 60e3); // 코인니스가 60초 늦게 같은 사건
  st = W.leadNote(st, 'cn', [], T0 + 4 * 3600e3);
  assert.deepEqual(st.leads.map(x => x.s), [-60]); assert.equal(W.leadStats(st).avg, -60);
  // 종류가 다르면 (상장 vs 해킹) 가까워도 짝 안 지음
  let s2 = W.leadNote(null, 'cn', [{ m: 'KRW-XRP', pub: T0, k: 'listing' }], T0);
  s2 = W.leadNote(s2, 'ot', [{ m: 'KRW-XRP', pub: T0 + 60e3, k: 'bad', src: '블록미디어' }], T0 + 60e3);
  assert.equal(W.leadNote(s2, 'cn', [], T0 + 4 * 3600e3).leads.length, 0);
  // 서로 가장 가까운 것끼리: 코인니스 2건 · 토큰포스트 1건 → 더 가까운 것만
  let s3 = W.leadNote(null, 'cn', [{ m: 'KRW-ADA', pub: T0 }, { m: 'KRW-ADA', pub: T0 + 9 * 60e3 }], T0 + 9 * 60e3);
  s3 = W.leadNote(s3, 'ot', [{ m: 'KRW-ADA', pub: T0 + 10 * 60e3, src: '토큰포스트' }], T0 + 10 * 60e3);
  assert.deepEqual(W.leadNote(s3, 'cn', [], T0 + 4 * 3600e3).leads.map(x => x.s), [60]);
});
test('🔧 고침 1: 같은 코인니스 글 번호(cid)는 제목을 고쳐도 새 소식 아님', () => {
  const f = N.coinMatcher([{ market: 'KRW-SOL', korean_name: '솔라나', english_name: 'Solana' }]);
  let seen = W.pickNew([], null, f, T0).seen;
  let r = W.pickNew(N.parseCoinness(JSON.stringify([item(1, '솔라나, 결제사와 파트너십', T0 + 10e3)])), seen, f, T0 + 75e3);
  assert.equal(r.evs.length, 1); seen = r.seen;
  r = W.pickNew(N.parseCoinness(JSON.stringify([item(1, '[속보] 솔라나, 글로벌 결제사와 파트너십 체결', T0 + 10e3)])), seen, f, T0 + 150e3);
  assert.equal(r.evs.length, 0);
  r = W.pickNew(N.parseCoinness(JSON.stringify([item(2, '솔라나, 새 메인넷 출시', T0 + 100e3)])), r.seen, f, T0 + 225e3);
  assert.equal(r.evs.length, 1, '다른 번호는 새 소식');
});
test('🔧 고침 1: 정리 목록 OFF 에 ⚡ 코인니스 (끄기 버튼) · 증명 뒤 무관한 코인니스 속보가 기찬 정리 재사용을 안 막음 · 회의 기사엔 최근 4건만', async () => {
  const P = await import('../../app/js/prune.js');
  assert.deepEqual(P.OFF.newsCn, ['newsCoinness', 'off']);
  const it = P.pruneItem({ key: 'newsCn', kind: 'buy-more', mode: 'auto', state: 'wait', ev: { n: 1, minN: 20 } }, { t0: T0 - 30 * 86400e3, nAt: T0 - 30 * 86400e3 }, T0);
  assert.deepEqual(it.sw, { k: 'newsCoinness', v: 'off' });
  const picks = [{ market: 'KRW-SOL', name: '솔라나' }], today = '2026-12-25';
  const cache = { src: 'rss', date: today, fullAt: T0 - 60e3, ids: ['a1'], coins: ['KRW-SOL'] };
  assert.equal(N.rssReuse(cache, [{ id: 'a1' }, { id: 'c9', feed: 'coinness', title: '이더리움 ETF 승인 기대' }], picks, today, T0), true, '후보와 무관한 새 코인니스 → 재사용');
  assert.equal(N.rssReuse(cache, [{ id: 'a1' }, { id: 'c9', feed: 'coinness', title: '솔라나 상장' }], picks, today, T0), false, '후보 코인 속보 → 다시 정리');
  assert.equal(N.rssReuse(cache, [{ id: 'a1' }, { id: 'b2', feed: 'tokenpost', title: '이더리움 ETF 승인 기대' }], picks, today, T0), false, '다른 뉴스 새 기사는 예전처럼 다시 정리');
  S.save('newsGateCn', { on: true, at: T0 - 86400e3 });
  const fetchImpl = async url => ({ ok: true, status: 200, text: async () => (url.includes('/news/coinness') ? JSON.stringify(Array.from({ length: 10 }, (_, i) => item(i + 1, `코인니스 속보 ${i} 시장 소식`, T0 - i * 60e3))) : RSS([['블록 비트코인 상승', T0 - 120e3]])) });
  const g = await N.gatherNews({ relayIP: '1.2.3.4', relayKey: 'k' }, picks, { fetchImpl, now: T0 });
  assert.equal(g.articles.filter(a => a.feed === 'coinness').length, 4);
  S.save('newsGateCn', null);
});
test('🔧 고침 1: 전달 서버 /news/coinness 받는 중 10초 멈추면 끊음 · 3xx 안 넘김 · 언어·Sec-*·전달 IP 머리말 안 보냄', () => {
  const c = read('relay/Caddyfile'), i = c.indexOf('handle /news/coinness {'), blk = c.slice(i, c.indexOf('\n\t}\n', i));
  assert.match(blk, /read_timeout 10s/);
  assert.ok(blk.includes('header_down -Location'));
  assert.match(blk, /@cnredir status 3xx\s*\n\s*handle_response @cnredir \{[\s\S]*respond "upstream redirect blocked" 502/);
  for (const h of ['-Forwarded', '-X-Real-Ip', '-Accept-Language', '-Sec-*']) assert.ok(blk.includes('header_up ' + h), h);
});

test('☁️ v228.11 서버 모드: 서버 안의 앱(pt.srvHost=1)은 화면이 없다고 나와도 코인니스를 받음 · 폰 보기 전용은 엔진이 꺼져 안 받음', async () => {
  assert.equal(W.srvPage({ getItem: k => (k === 'pt.srvHost' ? '1' : null) }), true);
  assert.equal(W.srvPage({ getItem: () => null }), false);
  assert.equal(W.srvPage({ getItem: () => { throw new Error('막힘'); } }), false);
  const { e, calls } = await eng();
  e.newsScore = async () => 0;
  const ls0 = globalThis.localStorage;
  globalThis.document = { visibilityState: 'hidden' };
  globalThis.localStorage = { getItem: k => (k === 'pt.srvHost' ? '1' : null), setItem() {}, removeItem() {} };
  try { await e.newsTick(T0); assert.equal(calls.cn, 1); } finally { delete globalThis.document; if (ls0 === undefined) delete globalThis.localStorage; else globalThis.localStorage = ls0; }
  // 폰 보기 전용: main.js 가 엔진을 멈춤 (viewer.onEnter → engine.stop) → newsTick 자체가 안 돎
  assert.match(read('app/js/main.js'), /viewer\.onEnter = \(\) => \{ try \{ engine\.stop\(\);/);
  assert.match(read('app/js/srvhost.js'), /SRV_HOST_KEY = 'pt\.srvHost'/, 'srvPage 가 읽는 키와 같음');
});
