#!/usr/bin/env node
// 🔍 유진 주식 1단계 · 토스 데이터 점검 (조회 전용 · 주문/정정/취소/출금/환전 없음)
//
// 서버에서:  curl -fsSL https://swryu06.github.io/Pixel-trading/scripts/yj-probe.mjs -o /tmp/yj-probe.mjs && sudo node /tmp/yj-probe.mjs
// - 키는 /etc/pt-srv/secrets.json 의 toss.k1/k2 를 메모리로만 읽음 (출력·파일에 안 씀)
// - 토스는 앱 키당 토큰 1개 → 이 점검이 토큰을 받으면 러너 토큰이 끊김 (러너는 401 받으면 스스로 다시 받음).
//   그래서 서버 모드 OFF 이고 미국 장이 아닐 때 돌리세요.
// - 결과: 화면 + /tmp/yj-probe-report.txt (키·토큰·계좌번호 없음) → 대표님이 그대로 복사해서 주면 됨
import { readFileSync, writeFileSync } from 'node:fs';

const BASE = 'https://openapi.tossinvest.com';
const WS = 'wss://openapi-ws.tossinvest.com/ws/v1';
const SECRETS = process.env.YJ_SECRETS || '/etc/pt-srv/secrets.json';
// 🔒 부를 수 있는 길은 이것뿐 (GET 조회 + 토큰). 그 밖은 코드에서 거부.
export const ALLOW_GET = [
  /^\/api\/v1\/accounts$/, /^\/api\/v1\/buying-power$/, /^\/api\/v1\/prices$/, /^\/api\/v1\/orderbook$/, /^\/api\/v1\/trades$/,
  /^\/api\/v1\/price-limits$/, /^\/api\/v1\/candles$/, /^\/api\/v1\/stocks$/, /^\/api\/v1\/stocks\/all$/, /^\/api\/v1\/stocks\/[A-Z0-9.\-]+\/warnings$/,
  /^\/api\/v1\/market-calendar\/(KR|US)$/, /^\/api\/v1\/rankings$/, /^\/api\/v1\/exchange-rate$/, /^\/api\/v1\/commissions$/,
];
export function allowed(method, path) {
  if (method === 'POST') return path === '/oauth2/token';
  return method === 'GET' && ALLOW_GET.some(r => r.test(path));
}

const out = [];
const say = s => { out.push(s); console.log(s); };
const now = () => Date.now();
const age = ts => { const t = Date.parse(ts || ''); return Number.isFinite(t) ? Math.round((now() - t) / 1000) : null; };
let tok = null, acct = null;
const rl = {}; // 호출 한도 헤더 모음

async function call(method, path, { query, form, acctHdr } = {}) {
  if (!allowed(method, path)) throw new Error('허용 안 된 호출 (점검은 조회만)');
  const url = BASE + path + (query ? '?' + new URLSearchParams(query) : '');
  const h = { Accept: 'application/json' };
  let body;
  if (form) { body = new URLSearchParams(form).toString(); h['Content-Type'] = 'application/x-www-form-urlencoded'; }
  if (tok) h.Authorization = 'Bearer ' + tok;
  if (acctHdr) h['X-Tossinvest-Account'] = String(acct);
  const t0 = now();
  const r = await fetch(url, { method, headers: h, body, signal: AbortSignal.timeout(15000) });
  const ms = now() - t0;
  for (const [k, v] of r.headers) if (/limit|retry|remaining|reset/i.test(k)) { (rl[path] ||= {})[k] = v; }
  let j = null;
  try { j = await r.json(); } catch { j = null; }
  if (!r.ok) { const e = new Error(`HTTP ${r.status} ${j?.error?.code || j?.error || ''}`.trim()); e.status = r.status; throw e; }
  return { j, ms };
}

async function step(name, fn) {
  try { await fn(); } catch (e) { say(`  ❌ ${name}: ${String(e.message || e).slice(0, 120)}`); }
}

async function candlesDay(sym, label) {
  // 1분봉을 nextBefore 로 이어 받아 오늘 하루치 확인
  let before = null, all = [], pages = 0;
  while (pages < 5) {
    const q = { symbol: sym, interval: '1m', count: '200' };
    if (before) q.before = before;
    const { j } = await call('GET', '/api/v1/candles', { query: q });
    const c = j?.result?.candles || [];
    all = all.concat(c); pages++;
    before = j?.result?.nextBefore;
    if (!before || !c.length) break;
    const day0 = (all[0]?.timestamp || '').slice(0, 10);
    if ((c[c.length - 1]?.timestamp || '').slice(0, 10) !== day0) break;
  }
  const day = (all[0]?.timestamp || '').slice(0, 10);
  const today = all.filter(c => (c.timestamp || '').slice(0, 10) === day).sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
  let gaps = 0, bad = 0, dup = 0;
  for (let i = 0; i < today.length; i++) {
    const c = today[i], o = +c.openPrice, h = +c.highPrice, l = +c.lowPrice, cl = +c.closePrice, v = +c.volume;
    if (!(h >= Math.max(o, cl) && l <= Math.min(o, cl) && l > 0 && v >= 0)) bad++;
    if (i) { const d = (Date.parse(c.timestamp) - Date.parse(today[i - 1].timestamp)) / 60000; if (d === 0) dup++; else if (d > 1) gaps++; }
  }
  say(`  ${label} ${sym}: ${pages}쪽 · 마지막 봉 ${all[0]?.timestamp || '-'} (지금보다 ${age(all[0]?.timestamp) ?? '-'}초 전) · 그날 ${today.length}개 · 빈 분 ${gaps} · 중복 ${dup} · 이상한 OHLC ${bad} · 통화 ${all[0]?.currency || '-'}`);
}

async function wsTest(krSym, usSym) {
  if (typeof WebSocket !== 'function') { say('  ⚠ 이 node 에 WebSocket 없음 (node 22 이상 필요) → 건너뜀'); return; }
  await new Promise(res => {
    let ws, n = { kr: 0, us: 0, ack: null, err: null }, t;
    try { ws = new WebSocket(WS, { headers: { Authorization: 'Bearer ' + tok } }); } catch (e) { say('  ❌ 웹소켓 열기 실패: ' + e.message); return res(); }
    const done = () => { clearTimeout(t); try { ws.close(); } catch {} say(`  웹소켓 30초: 구독 ack ${n.ack ?? '-'} · 국내 체결 ${n.kr}건 · 미국 체결 ${n.us}건${n.err ? ' · 에러 ' + n.err : ''}`); res(); };
    t = setTimeout(done, 30000);
    ws.onopen = () => ws.send(JSON.stringify([{ type: 'trade:kr', codes: [krSym] }, { type: 'trade:us', codes: [usSym] }]));
    ws.onmessage = ev => {
      if (ev.data === 'PONG') return;
      let m; try { m = JSON.parse(ev.data); } catch { return; }
      if (m.type === 'subscriptions') n.ack = `구독 ${(m.subscribed || []).length} · 거부 ${(m.rejected || []).length}`;
      else if (m.type === 'error') n.err = m.error?.code || 'error';
      else if (m.type === 'message') { if (String(m.topic).startsWith('trade:kr')) n.kr++; else if (String(m.topic).startsWith('trade:us')) n.us++; }
    };
    ws.onerror = () => { n.err = n.err || '연결 오류'; };
    ws.onclose = () => { if (t) done(); t = null; };
  });
}

async function main() {
  say(`🔍 유진 1단계 토스 점검 · ${new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' })} KST · node ${process.version}`);
  let k;
  try { k = JSON.parse(readFileSync(SECRETS, 'utf8')).toss; } catch { say('❌ 키 파일을 못 읽음 (sudo 로 실행했나요?)'); return; }
  if (!k?.k1 || !k?.k2) { say('❌ 토스 키 없음'); return; }

  say('\n[1] 인증');
  await step('토큰', async () => {
    const { j, ms } = await call('POST', '/oauth2/token', { form: { grant_type: 'client_credentials', client_id: k.k1, client_secret: k.k2 } });
    tok = j.access_token; say(`  ✅ 토큰 받음 · 유효 ${j.expires_in}초 · ${ms}ms`);
  });
  k = null;
  if (!tok) return;
  await step('계좌', async () => {
    const { j } = await call('GET', '/api/v1/accounts');
    const a = (j.result || []).filter(x => x.accountType === 'BROKERAGE');
    acct = a[0]?.accountSeq; say(`  ✅ 증권 계좌 ${a.length}개`);
  });

  say('\n[2] 장 달력');
  for (const m of ['KR', 'US']) await step('달력 ' + m, async () => {
    const t = (await call('GET', '/api/v1/market-calendar/' + m)).j.result?.today || {};
    const s = m === 'KR' ? t.integrated : t;
    say(`  ${m} 오늘 ${t.date}: ${JSON.stringify(s || '휴장').slice(0, 300)}`);
  });

  say('\n[3] 현재가 · 시각 (실시간/지연 확인)');
  await step('현재가', async () => {
    const { j, ms } = await call('GET', '/api/v1/prices', { query: { symbols: '005930,000660,035420' } });
    for (const p of j.result || []) say(`  ${p.symbol} ${p.lastPrice} ${p.currency} · 시각 ${p.timestamp} (지금보다 ${age(p.timestamp) ?? '-'}초 전) · ${ms}ms`);
  });
  await step('미국 현재가', async () => {
    const { j } = await call('GET', '/api/v1/prices', { query: { symbols: 'AAPL,NVDA,TSLA' } });
    for (const p of j.result || []) say(`  ${p.symbol} ${p.lastPrice} ${p.currency} · 시각 ${p.timestamp} (지금보다 ${age(p.timestamp) ?? '-'}초 전)`);
  });

  say('\n[4] 1분봉 하루치 (200개씩 이어 받기)');
  await step('국내 1분봉', () => candlesDay('005930', '국내'));
  await step('미국 1분봉', () => candlesDay('AAPL', '미국'));

  say('\n[5] 호가 · 스프레드 · 체결 · 상하한가');
  for (const s of ['005930', '035420', 'AAPL']) await step('호가 ' + s, async () => {
    const r = (await call('GET', '/api/v1/orderbook', { query: { symbol: s } })).j.result || {};
    const ask = Math.min(...(r.asks || []).map(x => +x.price)), bid = Math.max(...(r.bids || []).map(x => +x.price));
    say(`  ${s} 호가 매도 ${r.asks?.length || 0}단 · 매수 ${r.bids?.length || 0}단 · 최우선 ${bid}/${ask} · 스프레드 ${((ask - bid) / bid * 100).toFixed(3)}% · 시각 ${age(r.timestamp) ?? '-'}초 전`);
  });
  await step('체결', async () => {
    const r = (await call('GET', '/api/v1/trades', { query: { symbol: '005930', count: '50' } })).j.result || [];
    say(`  005930 최근 체결 ${r.length}건 · 마지막 ${age(r[0]?.timestamp) ?? '-'}초 전`);
  });
  await step('상하한가', async () => {
    const r = (await call('GET', '/api/v1/price-limits', { query: { symbol: '005930' } })).j.result || {};
    say(`  005930 상한 ${r.upperLimitPrice} · 하한 ${r.lowerLimitPrice}`);
  });

  say('\n[6] 종목 정보 · 유의사항(VI·과열·경고)');
  await step('종목 정보', async () => {
    const r = (await call('GET', '/api/v1/stocks', { query: { symbols: '005930,091160,042700,AAPL,SOXL' } })).j.result || [];
    for (const x of r) say(`  ${x.symbol} ${x.market} ${x.securityType} 보통주=${x.isCommonShare} 레버리지=${x.leverageFactor ?? '-'} 상태=${x.status}${x.koreanMarketDetail ? ' KRX정지=' + x.koreanMarketDetail.krxTradingSuspended : ''}`);
  });
  for (const s of ['005930', 'AAPL']) await step('유의사항 ' + s, async () => {
    const r = (await call('GET', `/api/v1/stocks/${s}/warnings`)).j.result || [];
    say(`  ${s} 유의사항 ${r.length}건 ${r.map(x => x.warningType).join(',')}`);
  });

  say('\n[7] 종목 마스터 (보통주만)');
  for (const m of ['KOSPI', 'KOSDAQ', 'NYSE', 'NASDAQ', 'AMEX']) await step('마스터 ' + m, async () => {
    const all = (await call('GET', '/api/v1/stocks/all', { query: { market: m, securityType: 'STOCK', commonShare: 'true' } })).j.result || [];
    say(`  ${m}: 보통주 ${all.length}개`);
  });

  say('\n[8] 후보 찾기 (거래대금 랭킹)');
  for (const c of ['KR', 'US']) await step('랭킹 ' + c, async () => {
    const r = (await call('GET', '/api/v1/rankings', { query: { type: 'MARKET_TRADING_AMOUNT', marketCountry: c, duration: 'realtime', excludeInvestmentCaution: 'true', count: '20' } })).j.result || {};
    const top = (r.rankings || []).slice(0, 8).map(x => x.symbol).join(' ');
    say(`  ${c} 실시간 거래대금 상위 ${r.rankings?.length || 0}개 (기준 ${r.rankedAt}): ${top}`);
  });

  say('\n[9] 돈 · 환율 · 수수료 (원화/달러 따로)');
  for (const cur of ['KRW', 'USD']) await step('매수 가능 ' + cur, async () => {
    const r = (await call('GET', '/api/v1/buying-power', { query: { currency: cur }, acctHdr: true })).j.result || {};
    say(`  ${cur} 매수 가능 금액: ${r.cashBuyingPower != null ? '받음 (금액은 생략)' : '없음'}`);
  });
  await step('환율', async () => {
    const r = (await call('GET', '/api/v1/exchange-rate', { query: { baseCurrency: 'USD', quoteCurrency: 'KRW' } })).j.result || {};
    say(`  USD→KRW ${r.rate} (중간 ${r.midRate} · 스프레드 ${r.basisPoint}bp · ${r.validFrom}~${r.validUntil})`);
  });
  await step('수수료', async () => {
    const r = (await call('GET', '/api/v1/commissions', { acctHdr: true })).j.result;
    say(`  수수료 정보: ${JSON.stringify(r).slice(0, 400)}`);
  });

  say('\n[10] 웹소켓 실시간 체결 (30초)');
  await step('웹소켓', () => wsTest('005930', 'AAPL'));

  say('\n[11] 호출 한도 헤더');
  const seen = Object.entries(rl);
  if (!seen.length) say('  (한도 헤더 없음)');
  for (const [p, h] of seen.slice(0, 8)) say(`  ${p}: ${JSON.stringify(h)}`);

  tok = null;
  writeFileSync('/tmp/yj-probe-report.txt', out.join('\n') + '\n', { mode: 0o644 });
  say('\n✅ 끝 · 결과 파일 /tmp/yj-probe-report.txt (키·토큰·계좌번호 없음) · 주문은 한 건도 안 냄');
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch(e => { console.log('❌ ' + (e.message || e)); process.exitCode = 1; });
