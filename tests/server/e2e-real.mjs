#!/usr/bin/env node
// ☁️ v228 진짜 끝까지 시험 (손으로 돌림 · node --test 에는 안 들어감)
//  진짜 runner.mjs (크롬 안의 진짜 앱) + 진짜 Caddy(relay/Caddyfile) + 진짜 폰 앱(크롬) · 빗썸·Claude 등은 가짜
//  흐름: 폰(실전·스캘핑 설정) → ☁️ 서버 모드 켜기(기록 옮기기) → 폰이 근무 버튼 → 서버가 삼 → 폰 스트림으로 1초 안에 봄
//        → 폰 매수 409 → 폰 인터넷 끊김·다시(이어 받기) → ☁️ 서버 모드 끄기 → 폰이 보유를 이어 감 · 서버 주문 409
//  실행: PT_CADDY=/path/to/caddy node tests/server/e2e-real.mjs   (PORTS=9121,9122,9123 로 바꿀 수 있음 · runner 는 8790)
//  Playwright: server/node_modules 또는 /opt/node-tools/node_modules · 키·토큰은 모두 가짜 값
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, rmSync, mkdtempSync, existsSync, readdirSync, statSync, symlinkSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const REPO = path.join(HERE, '../..');
const APP = path.join(REPO, 'app');
const CADDY = process.env.PT_CADDY || (() => { try { return execFileSync('sh', ['-c', 'command -v caddy'], { encoding: 'utf8' }).trim(); } catch { return ''; } })();
if (!CADDY || !existsSync(CADDY)) { console.log('SKIP: Caddy 없음 (PT_CADDY)'); process.exit(0); }
const NM = [path.join(REPO, 'server/node_modules'), '/opt/node-tools/node_modules'].find(d => existsSync(path.join(d, 'playwright')));
if (!NM) { console.log('SKIP: playwright 없음'); process.exit(0); }
const { chromium } = createRequire(path.join(NM, 'x.js'))('playwright');
const [AP, TP, CP] = (process.env.PORTS || '9121,9122,9123').split(',').map(Number);
const ORIGIN = `http://127.0.0.1:${AP}`;
const KEY = 'relay-key-e2e-real-0123456789';
const SRV_TOKEN = 'S'.repeat(40), FENCE_TOK = 'F'.repeat(20) + 'e2eRealFenceTok_0123';
const PHONE = { bithumbKey: 'PHONEKEY-aaaa-1111-bbbb', bithumbSecret: 'PHONESECRET-cccc-2222-dddd', claudeKey: 'sk-phone-eeee-3333-ffff' };
const SRVK = { bithumbKey: 'SRVKEY-gggg-4444-hhhh', bithumbSecret: 'SRVSECRET-iiii-5555-jjjj', claudeKey: 'sk-srv-kkkk-6666-llll' };
// 크롬·runner 는 회사 프록시 없이 (가짜 서버로 바로) · 이 시험이 띄운 것에만
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/proxy/i.test(k)));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise(ok => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
const T0 = Date.now(), ts = () => ((Date.now() - T0) / 1000).toFixed(1).padStart(6);
const say = (...a) => console.log(ts(), ...a);
const results = [];
function check(name, ok, info = '') { results.push({ name, ok: !!ok, info }); say(ok ? '✓' : '✗', name, info ? `· ${typeof info === 'string' ? info : JSON.stringify(info)}` : ''); }
async function waitFor(fn, ms = 20e3, step = 100) { const t = Date.now(); let v; while (Date.now() - t < ms) { try { v = await fn(); if (v) return v; } catch { /* 다시 */ } await sleep(step); } return v; }

const root = mkdtempSync(path.join(tmpdir(), 'pt-e2e-real-'));
for (const d of ['lib', 'fence', 'home', 'code', 'relay']) mkdirSync(path.join(root, d), { recursive: true });
const procs = [], servers = [];

// ── 가짜 빗썸 (공개 시세 + 실전 주문) · 주문마다 누가(x-api 키) · X-PT-* 새어 오면 적음
const MK = ['BTC', 'ETH', 'XRP', 'SOL', 'DOGE', 'USDT'];
const BASE = { BTC: 140000000, ETH: 5000000, XRP: 3000, SOL: 250000, DOGE: 500, USDT: 1450 };
function candles(sym, unit, count, to = '') {
  const out = []; const now = Date.now();
  const skip = to ? Math.max(0, Math.round((now - Date.parse(to)) / (unit * 60e3))) : 0;
  for (let i = 0; i < count; i++) {
    const k = i + skip; const p = BASE[sym] * (1 - k * 0.0006 + Math.sin(k / 3) * 0.002);
    const t = new Date(now - k * unit * 60e3 + 9 * 3600e3).toISOString().slice(0, 19);
    out.push({ market: 'KRW-' + sym, candle_date_time_kst: t, opening_price: p * 0.999, high_price: p * 1.004, low_price: p * 0.996, trade_price: p, candle_acc_trade_volume: 10 + (k % 5), candle_acc_trade_price: (10 + (k % 5)) * p * (k === 0 ? 4 : 1) });
  }
  return out;
}
const bit = { acc: { KRW: 1e6 }, orders: new Map(), log: [], n: 0 };
const who = q => { const a = String(q.headers.authorization || ''); try { const tok = a.replace(/^Bearer\s+/i, '').split('.')[1]; const o = JSON.parse(Buffer.from(tok, 'base64url').toString()); return o.access_key === PHONE.bithumbKey ? 'phone' : o.access_key === SRVK.bithumbKey ? 'server' : 'other'; } catch { return a ? 'bad' : 'none'; } };
const accList = () => Object.entries(bit.acc).map(([c, b]) => ({ currency: c, balance: String(b), locked: '0', avg_buy_price: '0', unit_currency: 'KRW' }));
function bitHandle(q, body) {
  const u = new URL(q.url, 'http://x'); const p = u.pathname;
  const leaked = Object.keys(q.headers).filter(h => h.startsWith('x-pt-') || h === 'x-relay-key');
  if (q.method === 'POST' && p === '/v1/orders') {
    const b = JSON.parse(body || '{}'); const sym = String(b.market).slice(4); const px = BASE[sym] || 1;
    const uuid = 'o' + (++bit.n); let vol = 0, funds = 0;
    if (b.side === 'bid') { funds = b.ord_type === 'price' ? +b.price : +b.price * +b.volume; vol = funds / px; if (bit.acc.KRW < funds) return [400, { error: { name: 'insufficient_funds_bid', message: '잔고 부족' } }]; bit.acc.KRW -= funds; bit.acc[sym] = (bit.acc[sym] || 0) + vol * 0.9996; }
    else { vol = +b.volume; if ((bit.acc[sym] || 0) + 1e-9 < vol) return [400, { error: { name: 'insufficient_funds_ask', message: '잔고 부족' } }]; funds = vol * px; bit.acc[sym] -= vol; bit.acc.KRW += funds * 0.9996; }
    const o = { uuid, side: b.side, ord_type: b.ord_type, market: b.market, price: b.price ?? null, volume: String(vol), state: 'done', created_at: new Date().toISOString(), executed_volume: String(vol), remaining_volume: '0', paid_fee: String(funds * 0.0004), trades: [{ price: String(px), volume: String(vol), funds: String(funds) }] };
    bit.orders.set(uuid, o);
    bit.log.push({ at: Date.now(), who: who(q), side: b.side, market: b.market, uuid, leaked });
    return [201, { uuid, side: b.side, ord_type: b.ord_type, market: b.market, state: 'wait', created_at: o.created_at }];
  }
  if (q.method === 'DELETE' && p === '/v1/order') { bit.log.push({ at: Date.now(), who: who(q), side: 'cancel', uuid: u.searchParams.get('uuid'), leaked }); return [200, { uuid: u.searchParams.get('uuid') }]; }
  if (p === '/v1/order') return [200, bit.orders.get(u.searchParams.get('uuid')) || { uuid: u.searchParams.get('uuid'), state: 'cancel', trades: [], executed_volume: '0' }];
  if (p === '/v1/orders') return [200, [...bit.orders.values()].filter(o => o.market === u.searchParams.get('market') && o.state === (u.searchParams.get('state') || 'wait'))];
  if (p === '/v1/orders/chance') return [200, { bid_fee: '0.0004', ask_fee: '0.0004', market: { id: u.searchParams.get('market'), bid: { currency: 'KRW', min_total: '5000' }, ask: { currency: u.searchParams.get('market').slice(4), min_total: '5000' }, max_total: '1000000000' }, bid_account: { currency: 'KRW', balance: String(bit.acc.KRW) }, ask_account: { currency: 'X', balance: '0' } }];
  if (p === '/v1/accounts') return [200, accList()];
  if (p === '/v1/market/all') return [200, MK.map(s => ({ market: 'KRW-' + s, korean_name: { BTC: '비트코인', ETH: '이더리움', XRP: '엑스알피', SOL: '솔라나', DOGE: '도지코인', USDT: '테더' }[s], english_name: s }))];
  if (p === '/v1/ticker') return [200, u.searchParams.get('markets').split(',').filter(m => BASE[m.slice(4)]).map(m => ({ market: m, trade_price: BASE[m.slice(4)], signed_change_rate: 0.012, acc_trade_price_24h: BASE[m.slice(4)] * 1000, timestamp: Date.now() }))];
  if (p.startsWith('/v1/candles/minutes/')) return [200, BASE[u.searchParams.get('market')?.slice(4)] ? candles(u.searchParams.get('market').slice(4), +p.split('/').pop(), +u.searchParams.get('count'), u.searchParams.get('to') || '') : []];
  if (p === '/v1/candles/days') return [200, BASE[u.searchParams.get('market')?.slice(4)] ? candles(u.searchParams.get('market').slice(4), 1440, +u.searchParams.get('count')) : []];
  if (p === '/v1/orderbook') return [200, u.searchParams.get('markets').split(',').filter(m => BASE[m.slice(4)]).map(m => ({ market: m, orderbook_units: [{ ask_price: BASE[m.slice(4)] * 1.0002, ask_size: 1, bid_price: BASE[m.slice(4)], bid_size: 2 }] }))];
  if (p === '/v1/trades/ticks') { const m = u.searchParams.get('market'); return [200, BASE[m?.slice(4)] ? Array.from({ length: 60 }, (_, i) => ({ market: m, timestamp: Date.now() - i * 5000, trade_price: BASE[m.slice(4)], trade_volume: 0.001 * (1 + (i % 4)), ask_bid: i % 10 < 7 ? 'BID' : 'ASK' })) : []]; }
  if (p === '/v1/market/virtual_asset_warning') return [200, []];
  return [200, {}];
}
const readBody = q => new Promise(ok => { const parts = []; q.on('data', c => parts.push(c)); q.on('end', () => ok(Buffer.concat(parts).toString())); });

// ── 가짜 Claude (tests/app/e2e.cjs 의 claudeReply 를 그대로 씀)
const e2eSrc = readFileSync(path.join(REPO, 'tests/app/e2e.cjs'), 'utf8');
const crSrc = e2eSrc.slice(e2eSrc.indexOf('function claudeReply'), e2eSrc.indexOf('\n// 🔍 감사관'));
const ai = { calls: [], prompts: {}, models: {}, thinks: {}, byKey: { phone: 0, server: 0, other: 0 } };
const claudeReply = new Function('BASE', 'calls', 'prompts', 'models', 'thinks', crSrc + '\nreturn claudeReply;')(BASE, ai.calls, ai.prompts, ai.models, ai.thinks);
const batches = {}; let batchSeq = 0;
const J = (s, code, obj, extra = {}) => { s.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', ...extra }); s.end(typeof obj === 'string' ? obj : JSON.stringify(obj)); };
async function anthropic(q, s) {
  if (q.method === 'OPTIONS') return J(s, 204, '');
  const k = String(q.headers['x-api-key'] || ''); ai.byKey[k === PHONE.claudeKey ? 'phone' : k === SRVK.claudeKey ? 'server' : 'other']++;
  const body = await readBody(q); const p = new URL(q.url, 'http://x').pathname;
  const bm = p.match(/^\/v1\/messages\/batches(?:\/([^/]+))?(\/results)?$/);
  if (bm) {
    if (q.method === 'POST') { const id = 'msgbatch_' + (++batchSeq); batches[id] = JSON.parse(body).requests; return J(s, 200, { id, type: 'message_batch', processing_status: 'in_progress' }); }
    if (!bm[2]) return J(s, 200, { id: bm[1], type: 'message_batch', processing_status: 'ended', results_url: `https://api.anthropic.com/v1/messages/batches/${bm[1]}/results` });
    return J(s, 200, (batches[bm[1]] || []).map(r => JSON.stringify({ custom_id: r.custom_id, result: { type: 'succeeded', message: claudeReply(r.params) } })).join('\n'));
  }
  await sleep(100);
  return J(s, 200, claudeReply(JSON.parse(body || '{}')));
}
const iso = m => new Date(Date.now() - m * 60e3).toISOString();
function misc(host, q, s) {
  const u = new URL(q.url, 'http://x');
  if (host === 'fapi.binance.com') { const k = u.pathname.split('/').pop(); const f = { premiumIndex: { lastFundingRate: '0.0001', markPrice: '95000' }, openInterestHist: Array.from({ length: 25 }, (_, i) => ({ sumOpenInterestValue: String(1e9 + i * 1e6) })), globalLongShortAccountRatio: [{ longShortRatio: '1.8' }], takerlongshortRatio: [{ buySellRatio: '1.1' }] }; return J(s, 200, f[k] ?? {}); }
  if (host === 'api.binance.com') return J(s, 200, { symbol: 'BTCUSDT', lastPrice: '95000', priceChangePercent: '2.1' });
  if (host === 'api.upbit.com') return J(s, 200, u.pathname.endsWith('/market/all') ? [{ market: 'KRW-BTC', korean_name: '비트코인' }] : (u.searchParams.get('markets') || 'KRW-BTC').split(',').map(m => ({ market: m, trade_price: 100, timestamp: Date.now() })));
  if (host === 'api-manager.upbit.com') return J(s, 200, { success: true, data: { notices: [] } });
  if (host === 'api.alternative.me') return J(s, 200, { data: [{ value: '71', value_classification: 'Greed' }, { value: '64' }] });
  if (host === 'api.coingecko.com') return J(s, 200, u.pathname.includes('/search/trending') ? { coins: [] } : u.pathname.includes('/search') ? { coins: [] } : {});
  if (host === 'api.stocktwits.com') return J(s, 200, { symbol: { watchlist_count: 9 }, messages: [{ created_at: iso(3), body: 'BTC breaking out', entities: { sentiment: { basic: 'Bullish' } } }] });
  if (host === 'api.bsky.app') return J(s, 200, { posts: [] });
  if (host === 'mastodon.social') return J(s, 200, []);
  return J(s, 404, { error: 'no fake for ' + host });
}

// ── TLS 앞문: 크롬은 모든 https 이름을 여기로 (host-resolver-rules) · 이름으로 나눔 · sslip.io = Caddy (Host 를 바꿔서)
const net0 = { streams: [], relayReqs: 0, relayBytes: 0, cut: false, live: new Set() };
async function front(q, s) {
  const host = String(q.headers.host || '').split(':')[0];
  if (host.endsWith('.sslip.io')) {
    if (net0.cut) { q.socket.destroy(); return; } // 📶 LTE 끊김 흉내
    // 📶 끄기 답만 잃음 (CORS 미리 묻기는 지나감 · POST /srv/mode/off 는 Caddy 까지 가고 답은 폰에 안 옴)
    if (net0.dropOff && q.method === 'POST' && q.url.startsWith('/srv/mode/off')) { net0.dropOff = false; net0.onDrop?.(); const r = http.request({ host: '127.0.0.1', port: CP, method: q.method, path: q.url, headers: { ...q.headers, host: `127.0.0.1:${CP}` } }, res => { let b = ''; res.on('data', c => { b += c; }); res.on('end', () => { net0.offReply = b; s.destroy(); q.socket.destroy(); }); }); r.on('error', () => s.destroy()); q.pipe(r); return; }
    net0.relayReqs++;
    net0.live.add(s); s.on('close', () => net0.live.delete(s));
    if (q.url.startsWith('/srv/stream')) net0.streams.push({ at: Date.now(), url: q.url });
    const r = http.request({ host: '127.0.0.1', port: CP, method: q.method, path: q.url, headers: { ...q.headers, host: `127.0.0.1:${CP}` } }, res => {
      if (process.env.VERBOSE) say('front', q.method, q.url.slice(0, 60), res.statusCode);
      s.writeHead(res.statusCode, res.headers); s.flushHeaders?.();
      res.on('data', c => { net0.relayBytes += c.length; s.write(c); });
      res.on('end', () => s.end()); res.on('error', () => s.destroy());
    });
    r.on('error', e => { if (process.env.VERBOSE) say('front err', q.url.slice(0, 60), e.message); try { s.writeHead(502); s.end('front: caddy down'); } catch { s.destroy(); } });
    s.on('close', () => { if (!s.writableFinished) r.destroy(); }); // 폰이 끊으면 (스트림) Caddy 쪽도 끊음
    q.pipe(r);
    return;
  }
  if (host === 'api.bithumb.com') { const body = await readBody(q); const [c, o] = bitHandle(q, body); return J(s, c, o); }
  if (host === 'api.anthropic.com') return anthropic(q, s);
  return misc(host, q, s);
}

// ── 앱 파일 (GitHub Pages 대신)
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.svg': 'image/svg+xml' };
function staticApp(q, s) {
  const u = decodeURIComponent(q.url.split('?')[0]); let p = path.join(APP, u); if (p.endsWith('/')) p += 'index.html';
  if (!p.startsWith(APP)) { s.writeHead(403); return s.end(); }
  try { const d = readFileSync(p); s.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); s.end(d); } catch { s.writeHead(404); s.end(); }
}

function runnerGet(p) {
  return new Promise((ok, no) => { const r = http.request({ host: '127.0.0.1', port: 8790, method: 'GET', path: p, headers: { 'x-pt-srv': SRV_TOKEN } }, res => { const parts = []; res.on('data', c => parts.push(c)); res.on('end', () => { try { ok(JSON.parse(Buffer.concat(parts).toString())); } catch (e) { no(e); } }); }); r.on('error', no); r.setTimeout(8000, () => r.destroy(new Error('timeout'))); r.end(); });
}
function relay(method, p, { headers = {}, body = null } = {}) {
  return new Promise((ok, no) => { const r = http.request({ host: '127.0.0.1', port: CP, method, path: p, headers: { 'x-relay-key': KEY, origin: ORIGIN, ...(body != null ? { 'content-type': 'application/json' } : {}), ...headers } }, res => { const parts = []; res.on('data', c => parts.push(c)); res.on('end', () => { const t = Buffer.concat(parts).toString(); let j = null; try { j = JSON.parse(t); } catch { /* 글 */ } ok({ status: res.statusCode, json: j, text: t }); }); }); r.on('error', no); if (body != null) r.write(body); r.end(); });
}
function grepTree(dir, needles) {
  const hits = [];
  const walk = d => { let list = []; try { list = readdirSync(d); } catch { return; } for (const x of list) { const p = path.join(d, x); let st; try { st = statSync(p); } catch { continue; } if (st.isDirectory()) walk(p); else if (st.size < 50 << 20) { let b; try { b = readFileSync(p); } catch { continue; } for (const n of needles) if (b.includes(n) || b.includes(Buffer.from(n, 'utf16le'))) hits.push(`${path.relative(root, p)}:${n.slice(0, 8)}…`); } } };
  walk(dir); return hits;
}

async function main() {
  // 인증서 (sslip.io 등 · 크롬은 --ignore-certificate-errors)
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', path.join(root, 'k.pem'), '-out', path.join(root, 'c.pem'), '-days', '2', '-subj', '/CN=pt-e2e'], { stdio: 'ignore' });
  const UP = await freePort(), FB = await freePort();
  servers.push(http.createServer(staticApp).listen(AP, '127.0.0.1'));
  servers.push(https.createServer({ key: readFileSync(path.join(root, 'k.pem')), cert: readFileSync(path.join(root, 'c.pem')) }, (q, s) => { front(q, s).catch(e => { try { J(s, 500, { error: String(e) }); } catch { /* 끝 */ } }); }).on('upgrade', (q, sock) => sock.destroy()).listen(TP, '127.0.0.1'));
  servers.push(http.createServer(async (q, s) => { const body = await readBody(q); const [c, o] = bitHandle(q, body); J(s, c, o); }).listen(UP, '127.0.0.1'));
  // Caddy (relay/Caddyfile 그대로)
  writeFileSync(path.join(root, 'srv-token'), SRV_TOKEN);
  writeFileSync(path.join(root, 'fence-token'), FENCE_TOK + '\n');
  const flagDir = path.join(root, 'fence'), phoneLog = path.join(root, 'relay', 'phone.log');
  const home = path.join(root, 'home');
  const fakeUp = `http://127.0.0.1:${UP}`;
  const caddy = spawn(CADDY, ['run', '--config', path.join(REPO, 'relay/Caddyfile'), '--adapter', 'caddyfile'], { env: { ...ENV, ...Object.fromEntries(['NEWS_BM', 'NEWS_TP', 'NEWS_DT', 'NEWS_YNA', 'SOC_BIZ', 'SOC_ST', 'SOC_BSKY', 'UP_API', 'UP_MGR'].map(k => [k, fakeUp])), HOME: home, XDG_DATA_HOME: home, XDG_CONFIG_HOME: home, SITE: `http://127.0.0.1:${CP}`, RELAY_KEY: KEY, APP_ORIGIN: ORIGIN, UPSTREAM: `http://127.0.0.1:${UP}`, PT_FLAG_DIR: flagDir, PT_FENCE_TOKEN_FILE: path.join(root, 'fence-token'), PT_RUNNER: '127.0.0.1:8790', PT_FB_PORT: String(FB), PT_TOKEN_FILE: path.join(root, 'srv-token'), PT_FB_LOG: phoneLog }, stdio: ['ignore', 'ignore', 'pipe'] });
  let caddyLog = ''; caddy.stderr.on('data', d => { caddyLog += d; }); procs.push(caddy);
  if (!(await waitFor(async () => (await relay('GET', '/health')).status === 200, 15e3))) throw new Error('Caddy 안 켜짐\n' + caddyLog.slice(-2000));
  // runner (서버 코드 사본 + playwright)
  const code = path.join(root, 'code');
  for (const f of ['runner.mjs', 'lib.mjs', 'mode.mjs', 'stream.mjs', 'mirror.mjs', 'synccore.mjs', 'toss.mjs', 'package.json']) copyFileSync(path.join(REPO, 'server', f), path.join(code, f));
  symlinkSync(NM, path.join(code, 'node_modules'));
  writeFileSync(path.join(root, 'secrets.json'), JSON.stringify({ ...SRVK, relayKey: KEY, relayIP: '127.0.0.1' }), { mode: 0o600 });
  writeFileSync(path.join(root, 'fence-token-srv'), FENCE_TOK);
  const chromeArgs = [`--host-resolver-rules=MAP * 127.0.0.1:${TP}, EXCLUDE 127.0.0.1, EXCLUDE localhost`, '--ignore-certificate-errors', '--no-proxy-server'];
  let runLog = ''; globalThis.__runLog = () => runLog;
  const runner = spawn(process.execPath, [path.join(code, 'runner.mjs')], { env: { ...ENV, APP_URL: ORIGIN + '/', PT_PROFILE: path.join(root, 'lib', 'profile'), PT_SECRETS: path.join(root, 'secrets.json'), PT_TOKEN: path.join(root, 'srv-token'), PT_FENCE_TOKEN: path.join(root, 'fence-token-srv'), PT_FLAG_DIR: flagDir, PT_FB_LOG: phoneLog, PT_REBOOT_FILE: path.join(root, 'reboot-required'), PT_CHROME_TEST_ARGS: JSON.stringify(chromeArgs) }, stdio: ['ignore', 'pipe', 'pipe'] });
  runner.stdout.on('data', d => { runLog += d; if (process.env.VERBOSE) process.stdout.write('[runner] ' + d); }); runner.stderr.on('data', d => { runLog += d; });
  procs.push(runner);
  const up = await waitFor(async () => (await runnerGet('/status')).proto === 2, 90e3, 500);
  check('runner 켜짐 · 진짜 앱 proto 2 · 서버 모드 꺼짐 · 서버 앱 쉼', up && !(await runnerGet('/status')).running, runLog.split('\n').slice(-5).join(' | '));

  // ── 폰 (실전 · 스캘핑 · 전달 서버)
  const browser = await chromium.launch({ args: chromeArgs, env: ENV });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_|WebSocket/.test(m.text())) errors.push(m.text()); });
  page.on('dialog', d => d.accept());
  await page.addInitScript(([PH, KEY]) => {
    if (sessionStorage.getItem('seeded') || localStorage.getItem('pt.e2eSeeded')) return; sessionStorage.setItem('seeded', '1');
    localStorage.clear();
    localStorage.setItem('pt.settings', JSON.stringify({ ...PH, relayIP: '127.0.0.1', relayKey: KEY, mode: 'live', limitBuy: false, style: 'scalp', codeCrew: true, zenOff: true, chartScalp: 'on', favorites: ['BTC'], nearFill: true, simGate: false, strongFast: false, tradeReflect: true, schedule: { always: true, weekday: ['00:00', '23:59'], weekend: ['00:00', '23:59'], noEntryMin: 0, flattenMin: 0, holidays: [] } }));
    const R = (id, metric, op, thr, side, contrast, t) => ({ id, metric, op, thr, side, contrast, t, n: 40, mean: 0 });
    localStorage.setItem('pt.numCal', JSON.stringify({ pv: 1, at: Date.now() - 10 * 864e5, nAbove: 200, rules: [R('r15_hi', 'r15', '>=', 99, 'con', -0.6, -3.5), R('rr_hi', 'rr', '>=', 1.5, 'pro', 0.5, 3)] }));
    localStorage.setItem('pt.setupStats', JSON.stringify({ coins: Object.fromEntries(['KRW-AAA', 'KRW-BBB', 'KRW-CCC', 'KRW-DDD', 'KRW-EEE'].map(m => [m, { at: Date.now(), rt: 0.18, u5: { pb: [40, 24, 8, 16, 8], _b: [100, 45, -10, 40, 50] } }])) }));
    localStorage.setItem('pt.e2eSeeded', '1'); localStorage.setItem('pt.e2eMark', JSON.stringify({ hello: 'migrated-learning-0042' }));
  }, [PHONE, KEY]);
  await page.goto(ORIGIN + '/');
  await page.waitForFunction(() => window.__ptUp && window.__engine, null, { timeout: 30e3 });
  const box = await waitFor(() => page.evaluate(() => !document.querySelector('#srv-mode-box')?.classList.contains('hide')), 20e3);
  check('폰: srv-5.1 알아봄 → ⚙ ☁️ 서버 모드 상자', box);
  const offPhone = await page.evaluate(() => ({ timer: !!window.__engine.timer, gate: null }));
  const aiPhone0 = ai.byKey.phone;

  // ── 켜기 (폰 → 서버 · 기록 옮기기)
  await page.evaluate(() => { document.querySelector('#srv-full').checked = true; });
  const tOn = Date.now();
  await page.evaluate(() => document.querySelector('#srv-on').click());
  const onOut = await waitFor(async () => { const t = await page.evaluate(() => document.querySelector('#srv-mode-out')?.textContent || ''); return /^[✓✗]/.test(t) ? t : ''; }, 90e3, 200);
  check('켜기 완료 (✓)', /^✓/.test(onOut), `${onOut} · ${((Date.now() - tOn) / 1000).toFixed(1)}초`);
  check('펜스 파일 mode-on 생김', existsSync(path.join(flagDir, 'mode-on')));
  check('Caddy /pt/fence = on', (await relay('GET', '/pt/fence')).text.trim() === 'on');
  const st1 = await runnerGet('/status');
  check('서버 /status mode.on · 서버 앱 modeOn', st1.mode?.on === true && st1.modeOn === true, { mode: st1.mode, modeOn: st1.modeOn });
  const sset = await runnerGet('/settings');
  check('옮긴 설정 (스캘핑·실전) · 키 칸 없음', sset.ok && sset.s?.style === 'scalp' && sset.s?.mode === 'live' && !('bithumbKey' in sset.s) && !('claudeKey' in sset.s), { style: sset.s?.style, mode: sset.s?.mode });
  // 학습 기록이 서버 앱에 들어감 (진짜 앱 페이지: ptSrv.read)
  const view = await page.evaluate(() => ({ timer: !!window.__engine.timer, on: JSON.parse(localStorage.getItem('pt.srvOn') || '{}') }));
  check('폰: 보기만 (엔진 꺼짐 · pt.srvOn.on)', !view.timer && view.on.on === true, view);

  // 시험 쪽 스트림 (Caddy 를 지남) · 사무실 그림(ui)·trade 가 오는지
  const tap = { lines: [] };
  const tapReq = http.request({ host: '127.0.0.1', port: CP, method: 'GET', path: '/srv/stream?v=1&dev=e2etap', headers: { 'x-relay-key': KEY, origin: ORIGIN } }, res => { let b = ''; res.on('data', c => { b += c; let i; while ((i = b.indexOf('\n')) >= 0) { const l = b.slice(0, i); b = b.slice(i + 1); try { tap.lines.push(JSON.parse(l)); } catch { /* 반쪽 */ } } }); });
  tapReq.on('error', () => {}); tapReq.end();
  // ── 서버 근무 시작 (폰 버튼 · 낙관적) → 서버가 삼
  const aiPhone1 = ai.byKey.phone;
  const tBtn = Date.now();
  await page.evaluate(() => document.querySelector('#b-start').click());
  const optim = await waitFor(() => page.evaluate(() => /서버 근무 중/.test(document.querySelector('#b-start')?.textContent || '')), 3e3, 20);
  check('근무 버튼: 바로 바뀜 (낙관적)', optim, `${Date.now() - tBtn}ms`);
  // 서버 앱에 보유가 생긴 때 vs 폰이 본 때
  let srvAt = 0, phAt = 0;
  const watchSrv = (async () => { await waitFor(async () => { const s = await runnerGet('/status'); if ((s.positions || []).length) { srvAt = Date.now(); return true; } return false; }, 90e3, 50); })();
  const watchPh = (async () => { await waitFor(async () => { const n = await page.evaluate(() => window.__engine.st.positions.length); if (n) { phAt = Date.now(); return true; } return false; }, 90e3, 25); })();
  await Promise.all([watchSrv, watchPh]);
  const buys = bit.log.filter(x => x.side === 'bid');
  check('서버가 삼 (서버 키 · 코인마다 한 번 · X-PT-* 안 샘)', buys.length >= 1 && buys.every(b => b.who === 'server' && !b.leaked.length) && new Set(buys.map(b => b.market)).size === buys.length, buys.map(b => `${b.who}:${b.market}`));
  check('폰이 스트림으로 1초 안에 봄', srvAt && phAt && phAt - srvAt <= 1000, `서버 ${srvAt ? new Date(srvAt).toISOString().slice(17, 23) : '-'} · 폰 ${phAt ? new Date(phAt).toISOString().slice(17, 23) : '-'} · ${phAt - srvAt}ms`);
  check('보기만 폰은 AI 안 부름', ai.byKey.phone === aiPhone1, { phone: ai.byKey.phone - aiPhone1, server: ai.byKey.server });
  const uiF = tap.lines.filter(l => l.t === 'ui'), trF = tap.lines.filter(l => l.t === 'trade');
  check('스트림에 사무실 그림(ui)·매매(trade) 옴', uiF.length > 0 && trF.some(l => l.d?.s === 'B'), { ui: uiF.length, fs: [...new Set(uiF.map(l => l.d?.f))].slice(0, 8), trade: trF.length });
  tapReq.destroy();

  // ── 폰 매수 → 409 (Caddy)
  const raw = await page.evaluate(async ([KEY]) => {
    try {
    const r = await fetch('https://127-0-0-1.sslip.io/v1/orders', { method: 'POST', headers: { 'x-relay-key': KEY, 'content-type': 'application/json', authorization: 'Bearer x' }, body: JSON.stringify({ market: 'KRW-ETH', side: 'bid', ord_type: 'price', price: '10000' }) });
    return { status: r.status, t: await r.text() };
    } catch (e) { return { status: 0, t: String(e) }; }
  }, [KEY]);
  check('폰 매수 → 409 pt_srvmode', raw.status === 409 && /pt_srvmode/.test(raw.t), raw);
  const apiBuy = await page.evaluate(async () => { try { await window.__engine.api.buyMarketKRW('KRW-ETH', 10000); return 'sent'; } catch (e) { return `${e.kind || ''}:${e.status || ''}`; } });
  check('폰 앱 매수 길도 막힘 (fenced)', /fenced/.test(apiBuy), apiBuy);
  check('폰 매수는 빗썸에 안 감', bit.log.filter(x => x.side === 'bid' && x.who !== 'server').length === 0);
  const srvBuys = () => bit.log.filter(x => x.side === 'bid' && x.who === 'server');

  // ── LTE 끊김 → 다시 (이어 받기)
  const seq0 = await page.evaluate(() => JSON.parse(localStorage.getItem('pt.srvSeq') || '{}'));
  const ns0 = net0.streams.length;
  net0.cut = true; await ctx.setOffline(true);
  for (const x of net0.live) { try { x.socket?.destroy(); } catch { /* 이미 */ } }
  await sleep(6000);
  net0.cut = false; await ctx.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  const resumed = await waitFor(() => net0.streams.length > ns0 && net0.streams.slice(ns0).find(s => /since=\d+/.test(s.url)), 30e3, 200);
  const seq1 = await waitFor(async () => { const o = await page.evaluate(() => JSON.parse(localStorage.getItem('pt.srvSeq') || '{}')); return o.q >= seq0.q && o.boot === seq0.boot ? o : null; }, 20e3, 200);
  check('끊긴 뒤 이어 받기 (같은 boot · since)', !!resumed && !!seq1, { url: resumed?.url?.replace(/dev=[^&]+/, 'dev=…'), seq0, seq1 });
  const chip = await page.evaluate(() => document.querySelector('#srv-chip')?.textContent || '');
  check('머리 칩 ☁️ 정상', /☁️ 정상/.test(chip), chip);
  const pos1 = await waitFor(async () => { const a = await page.evaluate(() => window.__engine.st.positions.map(p => p.market).sort().join()); return a === [...new Set(srvBuys().map(b => b.market))].sort().join() ? a : ''; }, 5e3, 100);
  check('다시 이은 뒤 보유 = 서버 보유', !!pos1, pos1);

  // ── 끄기 (대표님 결정: 서버가 전부 팔고 쉼 · 폰은 보유 0 으로 주인) · 📶 LTE 끊김: 끄기 답 잃음 → 폰 65초 오프라인 → 앱 꺼짐 → 다시 켬
  const tOffStart = Date.now();
  const srvMk = [...new Set(srvBuys().map(b => b.market))].sort();
  net0.onDrop = () => { net0.dropAt = Date.now(); ctx.setOffline(true).catch(() => {}); }; // 폰 컨텍스트만 (서버 크롬은 같은 앞문을 씀)
  net0.dropOff = true;
  await page.evaluate(() => { const o = document.querySelector('#srv-mode-out'); if (o) o.textContent = ''; });
  await page.evaluate(() => document.querySelector('#srv-off').click());
  await waitFor(() => net0.offReply, 30e3, 50);
  const offOut = await waitFor(async () => { const t = await page.evaluate(() => document.querySelector('#srv-mode-out')?.textContent || ''); return /^[…✗✓]/.test(t) ? t : ''; }, 40e3, 200);
  check('끄기 보냄 · 서버는 받음 · 폰은 답 못 받음 (…)', /^…/.test(offOut) && /"ok":true/.test(net0.offReply || ''), { offOut, reply: (net0.offReply || '').slice(0, 120) });
  const on1 = await page.evaluate(() => JSON.parse(localStorage.getItem('pt.srvOn') || '{}'));
  check('폰 pt.srvOn.offing 저장', !!on1.offing && on1.on === true, on1);
  const parked = await waitFor(async () => { const s = await runnerGet('/status'); return s.mode?.parked ? s : null; }, 180e3, 500);
  check('폰 없이 서버 혼자 끝냄 (쉼 · 보유 0)', !!parked && parked.mode.held === 0, parked?.mode);
  check('펜스 파일 지워짐 · /pt/fence off', !existsSync(path.join(flagDir, 'mode-on')) && (await relay('GET', '/pt/fence')).text.trim() === 'off');
  const st2 = await waitFor(async () => { const s = await runnerGet('/status'); return s.mode?.on === false && !s.running ? s : null; }, 10e3, 200);
  check('서버 앱 쉼 (mode off · 근무 꺼짐)', !!st2, st2 ? { mode: st2.mode, running: st2.running } : null);
  await sleep(65e3);
  const mid = await page.evaluate(() => ({ timer: !!window.__engine.timer, pos: window.__engine.st.positions.length, on: JSON.parse(localStorage.getItem('pt.srvOn') || '{}') }));
  check('끊긴 동안 폰은 주인이 안 됨 (엔진 꺼짐)', !mid.timer && mid.on.on === true, mid);
  await page.close(); // 앱 꺼짐
  net0.cut = false; await ctx.setOffline(false);
  const page2 = await ctx.newPage();
  page2.on('pageerror', e => errors.push('p2 ' + e.message)); page2.on('dialog', d => d.accept());
  await page2.goto(ORIGIN + '/');
  await page2.waitForFunction(() => window.__ptUp && window.__engine, null, { timeout: 30e3 });
  const back = await waitFor(() => page2.evaluate(() => { const st = JSON.parse(localStorage.getItem('pt.state') || '{}'); return { lsPos: (st.positions || []).map(p => p.market), auto: !!st.auto?.on, timer: !!window.__engine.timer, on: JSON.parse(localStorage.getItem('pt.srvOn') || '{}') }; }).then(o => (o.timer && o.on.on === false ? o : null)), 40e3, 300);
  check('다시 켠 폰: 주인 · 보유 0 · 오토 끔 · 엔진 켬', !!back && back.lsPos.length === 0 && !back.auto, back || await page2.evaluate(() => ({ on: localStorage.getItem('pt.srvOn'), timer: !!window.__engine.timer })));
  const mark = await page2.evaluate(() => localStorage.getItem('pt.e2eMark'));
  check('폰 학습 기록 그대로', /migrated-learning-0042/.test(mark || ''));
  const jr = await waitFor(() => page2.evaluate(() => { try { const j = JSON.parse(localStorage.getItem('pt.journal') || '[]'); return j.filter(x => /srvoff/.test(JSON.stringify(x))).length; } catch { return 0; } }), 15e3, 300);
  check('서버가 닫은 거래 일지를 받음 (srvoff)', jr >= srvMk.length, { jr, srvMk });
  const asks = bit.log.filter(x => x.side === 'ask' && x.who === 'server').map(x => x.market).sort();
  check('서버가 코인마다 한 번 팖', JSON.stringify(asks) === JSON.stringify(srvMk), { asks, srvMk });
  check('끄기 뒤 서버 매수 없음', !bit.log.some(x => x.side === 'bid' && x.who === 'server' && (x.at || 0) > tOffStart), bit.log.filter(x => x.side === 'bid').map(x => x.who + ':' + x.market));
  const srvBuy = await relay('POST', '/v1/orders', { headers: { 'x-pt-fence': FENCE_TOK }, body: JSON.stringify({ market: 'KRW-ETH', side: 'bid', ord_type: 'price', price: '10000' }) });
  check('꺼진 뒤 서버 표 주문 → 409 pt_srvoff', srvBuy.status === 409 && /pt_srvoff/.test(srvBuy.text), srvBuy.status);
  const n0 = bit.log.length;
  const phBuy = await page2.evaluate(async () => { try { const r = await window.__engine.api.buyMarketKRW('KRW-ETH', 6000); return 'ok:' + (r?.uuid || ''); } catch (e) { return `${e.kind || ''}:${e.status || ''}:${e.message}`; } });
  check('꺼진 뒤 폰 주문은 빗썸까지 감 (v226.8 처럼)', /^ok:/.test(phBuy) && bit.log.length === n0 + 1 && bit.log.at(-1).who === 'phone', phBuy);

  // ── 키가 섞이지 않음
  const leakPhone = grepTree(path.join(root, 'lib'), Object.values(PHONE));
  check('서버 디스크에 폰 키 없음', !leakPhone.length, leakPhone.slice(0, 5));
  const leakSrv = grepTree(path.join(root, 'lib', 'mirror'), Object.values(SRVK)).concat(runLog.includes(SRVK.bithumbSecret) || runLog.includes(SRVK.claudeKey) ? ['runner.log'] : []);
  check('서버 사본·로그에 서버 키 없음', !leakSrv.length, leakSrv.slice(0, 5));
  const phLs = await page2.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)]))));
  check('폰 기록에 서버 키 없음', !Object.values(SRVK).some(v => phLs.includes(v)));
  check('폰 페이지 오류 없음', !errors.length, errors.slice(0, 5));
  await browser.close();
}

let code = 0;
try { await main(); } catch (e) { code = 1; console.error('E2E 오류:', e?.stack || e); }
finally {
  for (const p of procs.reverse()) { try { p.kill('SIGTERM'); } catch { /* 이미 */ } }
  await sleep(1500);
  for (const p of procs) { try { p.kill('SIGKILL'); } catch { /* 이미 */ } }
  for (const s of servers) { try { s.closeAllConnections?.(); s.close(); } catch { /* 이미 */ } }
  const bad = results.filter(r => !r.ok);
  console.log(`\n결과: ${results.length - bad.length}/${results.length} 통과${bad.length ? ' · 실패: ' + bad.map(r => r.name).join(' / ') : ''}`);
  if (process.env.KEEP) { try { writeFileSync(path.join(root, 'runner.log'), globalThis.__runLog?.() || ''); } catch { /* 그대로 */ } console.log('KEEP ' + root); } else rmSync(root, { recursive: true, force: true });
  process.exit(code || bad.length ? 1 : 0);
}
