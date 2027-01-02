// 빗썸 Open API v1 (JWT 인증). 공개 시세는 키 없이, 잔고·주문은 키로.
import { linkSeen } from './links.js'; // 🔌 v170 불빛 기록만 (요청 0)
import { tickLearnErr, tickSeenBook } from './tickat.js'; // 🎯 v228.118 호가 단위 배우기
const enc = new TextEncoder();
const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64urlStr = s => b64url(enc.encode(s));
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');

// 봉 응답 → 오래된 → 최신 배열. 배열이 아니면 무엇이 왔는지 보여 주는 오류
function asBars(a) {
  if (Array.isArray(a)) return a.slice().reverse();
  if (a == null) return [];
  throw new BithumbError(200, `봉 대신 다른 응답이 옴: ${String(typeof a === 'string' ? a : JSON.stringify(a)).slice(0, 120)}`, 'api');
}
export function queryString(params) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params || {})) {
    if (v == null) continue;
    if (Array.isArray(v)) v.forEach(x => q.append(k + '[]', x)); else q.append(k, String(v));
  }
  return q.toString();
}

export async function jwtHS256(payload, secret) {
  const head = b64urlStr(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64urlStr(JSON.stringify(payload));
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(`${head}.${body}`));
  return `${head}.${body}.${b64url(sig)}`;
}

export async function authHeader(accessKey, secret, query) {
  const payload = { access_key: accessKey, nonce: crypto.randomUUID(), timestamp: Date.now() };
  if (query) {
    payload.query_hash = hex(await crypto.subtle.digest('SHA-512', enc.encode(query)));
    payload.query_hash_alg = 'SHA512';
  }
  return 'Bearer ' + await jwtHS256(payload, secret);
}

export class BithumbError extends Error {
  constructor(status, msg, kind) { super(msg); this.status = status; this.kind = kind; }
}
// ⏱ 응답 시간 한도: 전달 서버·빗썸이 멈추면 요청이 끝나지 않아 손절 매도까지 멈췄음 → 조회 8초 · 주문(보내기·취소) 10초
export const TIMEOUT = { getMs: 8e3, orderMs: 10e3 };

// AWS 전달 서버 주소: 고정 IP 1.2.3.4 → https://1-2-3-4.sslip.io (설치 스크립트가 HTTPS 인증서를 자동으로 받음)
export const relayBase = ip => {
  const v = String(ip || '').trim();
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(v)) return '';
  return `https://${v.replace(/\./g, '-')}.sslip.io`;
};
// 설정값으로 빗썸 클라이언트 만들기 (전달 서버가 있으면 그쪽으로)
export const bithumbFor = (cfg, keys = { key: cfg.bithumbKey, secret: cfg.bithumbSecret }) =>
  new Bithumb({ ...keys, base: relayBase(cfg.relayIP), relayKey: relayBase(cfg.relayIP) ? cfg.relayKey : '', fenceTok: srvHostNow() && relayBase(cfg.relayIP) && FENCE_TOK_RE.test(String(cfg.fenceTok || '')) ? cfg.fenceTok : '' });

// ☁️ v228 서버 모드 고리 (꺼져 있으면 아무것도 안 함 = v226.8 그대로)
//  · 주문 문지기 GATE (폰이 보기만일 때만 · sos.js makeViewGate): 주문·취소마다 서명 전에 headers() → x-pt-side · x-pt-ord · x-pt-dev (막히면 그 자리에서 throw · 보내지 않음)
//  · 서버 안의 앱(pt.srvHost)만: 주문에 x-pt-fence (Caddy 가 서버 모드일 때 서버 주문만 통과)
//  · Caddy 가 409 pt_srvmode → 'fenced' (확실히 주문 안 됨) + 고리(폰이 보기만으로 바뀜)
export const FENCE_TOK_RE = /^[A-Za-z0-9_-]{32,128}$/;
const srvHostNow = () => { try { return globalThis.localStorage?.getItem('pt.srvHost') === '1'; } catch { return false; } };
let GATE = null, FENCE_HOOK = null, PRE_SEND = null;
// 🔧 v228 z5회차: 서버 안의 앱만 · 주문(POST /v1/orders)을 보내기 전에 기다림 (주문 기록이 서버 디스크에 쓰일 때까지) · throw = 안 보냄
export const setPreSend = f => { PRE_SEND = typeof f === 'function' ? f : null; };
export const setOrderGate = g => { GATE = g && typeof g.headers === 'function' ? g : null; };
export const orderGate = () => GATE;
export const setFenceHook = f => { FENCE_HOOK = typeof f === 'function' ? f : null; };
export const FENCE_MSG = Object.freeze({ pt_srvmode: '☁️ 서버 모드가 켜져 있어 이 폰은 보기만 해요', pt_srvoff: '☁️ 서버 모드가 꺼져 있어요' });
export const fenced = (msg = FENCE_MSG.pt_srvmode, fence = 'local') => Object.assign(new BithumbError(409, msg, 'fenced'), { fence });
// 주문 모양 (머리말 X-PT-Ord · 키·서명 없음) · s 를 맨 앞에 → Caddy 가 '{"s":"ask"' 로 시작하는 매도만 알아봄
export function ordOf(body, method, params, { now = Date.now() } = {}) {
  const num = v => (v == null || v === '' || !Number.isFinite(+v) ? null : +v);
  const o = method === 'POST' ? { s: body?.side === 'ask' ? 'ask' : 'bid', m: String(body?.market || '').slice(0, 20), t: String(body?.ord_type || '').slice(0, 8), p: num(body?.price), v: num(body?.volume), ct: now }
    : { u: String(params?.uuid || '').slice(0, 64), ct: now };
  return b64urlStr(JSON.stringify(o));
}

export class Bithumb {
  constructor({ key = '', secret = '', base = '', relayKey = '', fenceTok = '' } = {}, fetchImpl = globalThis.fetch.bind(globalThis)) {
    this.key = key; this.secret = secret; this.relayKey = relayKey; this.fenceTok = fenceTok; // ☁️ v228 서버 안의 앱만
    this.base = (base || 'https://api.bithumb.com').replace(/\/$/, '');
    this.fetch = fetchImpl;
  }
  // ⏱ ms 안에 응답(본문까지)이 안 오면 끊고 TimeoutError (fetch가 끊기 신호를 무시해도 더 기다리지 않음)
  async _timed(url, init, ms) {
    const ac = typeof AbortController === 'function' ? new AbortController() : null;
    let timer;
    const late = new Promise((_, rej) => { timer = setTimeout(() => { rej(Object.assign(new Error(`${ms / 1000}초 동안 응답 없음`), { name: 'TimeoutError' })); try { ac?.abort(); } catch { /* 이미 끝남 */ } }, ms); });
    const go = (async () => { const r = await this.fetch(url, ac ? { ...init, signal: ac.signal } : init); return { ok: r.ok, status: r.status, body: await r.text() }; })();
    try { return await Promise.race([go, late]); } finally { clearTimeout(timer); }
  }
  async _do(method, path, { params, body, auth } = {}) {
    const qs = queryString(params);
    const url = `${this.base}${path}${qs ? '?' + qs : ''}`;
    const headers = { accept: 'application/json' };
    if (this.relayKey) headers['x-relay-key'] = this.relayKey;
    if (method !== 'GET' && method !== 'HEAD') {
      if (GATE) Object.assign(headers, GATE.headers(body || null, method, path, { params: params || null }) || {}); // ☁️ v228 보기만 폰: 막히면 여기서 throw (보내지 않음)
      if (this.fenceTok && this.relayKey) headers['x-pt-fence'] = this.fenceTok; // ☁️ v228 서버 안의 앱 주문
      if (PRE_SEND && method === 'POST' && path === '/v1/orders') await PRE_SEND(body || null);
    }
    if (auth) {
      if (!this.key || !this.secret) throw new BithumbError(0, '빗썸 API 키가 없습니다', 'nokey');
      headers.authorization = await authHeader(this.key, this.secret, body ? queryString(body) : qs);
    }
    if (body) headers['content-type'] = 'application/json; charset=utf-8';
    const ms = method === 'GET' ? TIMEOUT.getMs : TIMEOUT.orderMs;
    let res;
    try {
      res = await this._timed(url, { method, headers, body: body ? JSON.stringify(body) : undefined }, ms);
      // 조회(GET)가 요청 한도(429)에 걸리면 잠깐 쉬고 두 번까지 다시 (주문은 다시 보내지 않음)
      for (let k = 1; res.status === 429 && method === 'GET' && k <= 2; k++) {
        await new Promise(r => setTimeout(r, 400 * k));
        if (auth) headers.authorization = await authHeader(this.key, this.secret, qs); // 서명은 매번 새로 (nonce)
        res = await this._timed(url, { method, headers }, ms);
      }
    } catch (e) {
      // 🔌 불빛 기록만 (요청 0 · 키·비밀번호는 안 남김)
      linkSeen('bithumb', false, { err: e?.name === 'TimeoutError' ? '응답 없음' : '연결 못 함' });
      if (this.relayKey) linkSeen('relay', false, { err: e?.name === 'TimeoutError' ? '응답 없음' : '연결 못 함' });
      // ⏱ 시간 초과: 주문이면 빗썸이 받았는지 모름 → 'network'(결과 모름)로 넘겨 잔고로 맞춤
      if (e?.name === 'TimeoutError') throw Object.assign(new BithumbError(0, `${this.relayKey ? 'AWS 전달 서버·빗썸' : '빗썸'}이 ${ms / 1000}초 넘게 응답하지 않아 끊었습니다`, 'network'), { timeout: true });
      // 브라우저가 막으면(CORS) 응답 없이 TypeError 가 납니다
      if (this.relayKey) throw new BithumbError(0, `AWS 전달 서버에 연결하지 못했습니다 (${e.message}). 서버가 켜져 있는지, 방화벽에 HTTPS(443)를 열었는지 확인하세요.`, 'network');
      throw new BithumbError(0, `빗썸에 연결하지 못했습니다 (${e.message}). 인터넷 연결을 확인하세요. 계속되면 이 화면을 캡처해 Claude에게 보여 주세요.`, 'network');
    }
    const text = res.body;
    let data; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    // 🔌 불빛: 전달 서버는 답했으면 정상 (403 비밀번호 틀림만 실패) · 빗썸은 5xx·429 면 실패
    const relayBad = res.status === 403 && /relay key/.test(text);
    if (this.relayKey) linkSeen('relay', !relayBad, { status: res.status, err: relayBad ? '비밀번호 다름' : '' });
    if (!relayBad) linkSeen('bithumb', res.status < 500 && res.status !== 429, { status: res.status, err: `HTTP ${res.status}` });
    if (!res.ok) {
      const err = data && data.error ? `${data.error.name || ''} ${data.error.message || ''}`.trim() : String(text).slice(0, 200);
      if (res.status === 403 && /relay key/.test(text)) throw new BithumbError(403, '전달 서버 비밀번호가 다릅니다. ⚙의 서버 비밀번호와 설치 스크립트의 비밀번호가 같아야 합니다.', 'relay');
      // ☁️ v228 Caddy 서버 모드 문 (확실히 주문 안 됨 · 다시 보내지 않음)
      if (res.status === 409 && (data?.error?.name === 'pt_srvmode' || data?.error?.name === 'pt_srvoff')) {
        const nm = data.error.name;
        try { FENCE_HOOK?.(nm, { method, path }); } catch { /* 알림만 */ }
        throw fenced(FENCE_MSG[nm], nm);
      }
      throw new BithumbError(res.status, `빗썸 오류 ${res.status}: ${err}`, 'api');
    }
    return data;
  }
  // ── 공개 시세
  markets() { return this._do('GET', '/v1/market/all', { params: { isDetails: true } }); } // 🚨 v226.15 isDetails: 투자유의(market_warning CAUTION)까지 받음
  ticker(markets) { return this._do('GET', '/v1/ticker', { params: { markets: [].concat(markets).join(',') } }).then(r => listOr(r, '시세')); } // 🧯 v228.133 목록이 아니면 오류로 (부르는 쪽 'const [t] =' 가 안 터지고 실패로 셈)
  orderbook(markets) { return this._do('GET', '/v1/orderbook', { params: { markets: [].concat(markets).join(',') } }).then(r => { r = listOr(r, '호가'); tickSeenBook(r); return r; }); } // 🎯 v228.118 호가 목록 칸 사이 기록
  // to: 이 시각 전 봉까지 (예: '2026-12-18T10:05:00+09:00'). 없으면 최신
  async candles(market, unit = 15, count = 200, to = '') {
    const path = unit === 'day' ? '/v1/candles/days' : `/v1/candles/minutes/${unit}`;
    if (!to) return this._do('GET', path, { params: { market, count } }).then(a => asBars(a));
    // 'to' 시각 형식: 빗썸 문서는 'yyyy-MM-dd HH:mm:ss'(한국 시간). 예전엔 '…T…+09:00'을 보내 배열이 아닌 응답이 왔음.
    //  되는 형식을 순서대로 시험하고, 된 형식을 기억해 다음부터 그것부터 씀
    const kst = String(to).replace(/([+-]\d\d:\d\d|Z)$/, '').replace('T', ' ').slice(0, 19);
    const ways = [kst, kst.replace(' ', 'T'), kst.replace(' ', 'T') + '+09:00'];
    const order = Number.isInteger(Bithumb.toWay) ? [Bithumb.toWay, ...ways.map((_, i) => i).filter(i => i !== Bithumb.toWay)] : ways.map((_, i) => i);
    let last;
    for (const i of order) {
      try { const bars = asBars(await this._do('GET', path, { params: { market, count, to: ways[i] } })); if (bars.length) Bithumb.toWay = i; return bars; } // 🩹 v226.15 빈 배열로는 형식을 굳히지 않음
      catch (e) { last = e; if (e.kind === 'network' || e.kind === 'relay' || !(e.status === 400 || e.status === 200)) throw e; } // 🩹 v226.15 다음 형식은 형식 오류(400·배열 아닌 답)일 때만 · 429·5xx 는 바로 던짐 (요청 9배 · 엉뚱한 형식 굳음 방지)
    }
    throw last;
  }
  ticks(market, count = 200) { return this._do('GET', '/v1/trades/ticks', { params: { market, count } }); } // 최근 체결 (최신 먼저)
  warnings() { return this._do('GET', '/v1/market/virtual_asset_warning'); }
  // ── 계좌·주문 (키 필요)
  accounts() { return this._do('GET', '/v1/accounts', { auth: true }); }
  chance(market) { return this._do('GET', '/v1/orders/chance', { params: { market }, auth: true }); }
  apiKeys() { return this._do('GET', '/v1/api_keys', { auth: true }); } // 🔐 v228.69 키 목록·만료일 (읽기만 · 키 점검 keychk.js)
  order(uuid) { return this._do('GET', '/v1/order', { params: { uuid }, auth: true }); }
  // 주문 목록 (state: wait·done·cancel). 결과를 모르는 주문을 찾아 정리할 때만 씀
  orders({ market, state = 'wait', limit = 20 } = {}) { return this._do('GET', '/v1/orders', { params: { market, state, limit }, auth: true }); }
  cancel(uuid) { return this._do('DELETE', '/v1/order', { params: { uuid }, auth: true }); }
  buyMarketKRW(market, krw) { return this._do('POST', '/v1/orders', { body: { market, side: 'bid', ord_type: 'price', price: String(Math.floor(krw)) }, auth: true }); }
  // 🎯 v228.118 '호가단위를 잘못 입력 : 50' 거절이면 그 칸을 배움 (다음 지정가 값은 tickAt 이 그 칸으로) · 오류는 그대로 던짐
  buyLimit(market, price, volume) { return this._do('POST', '/v1/orders', { body: { market, side: 'bid', ord_type: 'limit', price: fmtPx(price), volume: fmtVol(volume) }, auth: true }).catch(e => { tickLearnErr(market, e, +price); throw e; }); }
  sellLimit(market, price, volume) { return this._do('POST', '/v1/orders', { body: { market, side: 'ask', ord_type: 'limit', price: fmtPx(price), volume: fmtVol(volume) }, auth: true }).catch(e => { tickLearnErr(market, e, +price); throw e; }); } // 💸 v211B 지정가 먼저 매도 (증명 전엔 안 씀)
  sellMarket(market, volume) { return this._do('POST', '/v1/orders', { body: { market, side: 'ask', ord_type: 'market', volume: fmtVol(volume) }, auth: true }); }
}

// 소수 8자리까지 내림 (가진 것보다 많이 팔지 않게)
// 🎯 v228.118 주문 값 글: 지수(1e-7)·소수 찌꺼기(0.30000000000000004) 없이
// 🧯 v228.133 시세·호가 답이 목록이 아니면 (점검 안내 글 · 오류 객체 · 빈 답) 오류로 던짐
export function listOr(r, what = '답') { if (Array.isArray(r)) return r; throw new BithumbError(0, `빗썸 ${what} 답이 이상해요 (목록 아님 · 점검 중일 수 있음)`, 'shape'); }
// 🧯 v228.133 빗썸 답의 첫 줄 (배열이 아니면 null · 'const [t] = await …' 가 '(intermediate value) is not iterable' 로 터지던 것)
export const row0 = v => (Array.isArray(v) ? v[0] ?? null : null);
export const rows = v => (Array.isArray(v) ? v : []);
export function fmtPx(p) { const n = +p; return Number.isFinite(n) ? n.toFixed(10).replace(/\.?0+$/, '') : String(p); }
export function fmtVol(v) { return (Math.floor(v * 1e8) / 1e8).toFixed(8).replace(/\.?0+$/, ''); }

// ⏱ v228.285 바이낸스 공개 시세: ms 안에 답(본문까지)이 안 오면 끊음 → 답 없는 연결 하나가 회의를 영영 붙잡지 않게 (못 받으면 예전처럼 그 값만 빠짐)
export const PUB_MS = 5e3;
export async function pubJson(url, fetchImpl, ms = PUB_MS) {
  const ac = typeof AbortController === 'function' ? new AbortController() : null; let tm;
  const late = new Promise((_, no) => { tm = setTimeout(() => { no(new Error('시간 초과')); try { ac?.abort(); } catch { /* 이미 끝남 */ } }, ms); });
  const go = (async () => { const r = await (ac ? fetchImpl(url, { signal: ac.signal }) : fetchImpl(url)); if (!r.ok) throw new Error(r.status); return r.json(); })();
  try { return await Promise.race([go, late]); } finally { clearTimeout(tm); }
}

// 해외 선행 가격 (바이낸스 공개 시세, 키 없음). 바이낸스에 없는 코인은 빠집니다.
export async function binancePrices(symbols, fetchImpl = globalThis.fetch.bind(globalThis)) {
  const out = {};
  await Promise.allSettled([...new Set(symbols)].map(async s => {
    const t = await pubJson(`https://api.binance.com/api/v3/ticker/24hr?symbol=${s}USDT`, fetchImpl);
    out[s] = { price: +t.lastPrice, chg: +t.priceChangePercent };
  }));
  return out;
}

// 🔧 v226.16 바이낸스 선물 기호 표: 빗썸 PEPE → 선물 1000PEPEUSDT (가격 ×1000) · 펀딩 주기(1·4·8시간)
//  같은 선물 주소(fapi)의 전체 시세 목록(premiumIndex 기호 없이)과 펀딩 주기 목록(fundingInfo)을 하루 한 번 받음
//  못 받으면 아래 고정 표(1000배 밈코인) → 그래도 없으면 예전처럼 `${s}USDT` · 주기를 모르면 8시간
export const FUT_STATIC = Object.freeze({ PEPE: '1000PEPE', SHIB: '1000SHIB', BONK: '1000BONK', FLOKI: '1000FLOKI', LUNC: '1000LUNC', XEC: '1000XEC', SATS: '1000SATS', RATS: '1000RATS', CAT: '1000CAT', CHEEMS: '1000CHEEMS', MOG: '1000000MOG', BABYDOGE: '1MBABYDOGE' });
export const FUT_TAB = Object.freeze({ ttlMs: 24 * 3600e3, failMs: 30 * 60e3 });
const futTab = { at: 0, fail: 0, syms: null, iv: {}, busy: null };
export const futMult = f => { const m = /^(1000000|1000|1M)(?=[A-Z])/.exec(String(f || '')); return m ? (m[1] === '1M' ? 1e6 : +m[1]) : 1; };
// 빗썸 기호 → 선물 기호 (USDT 붙은 것)
export function futSym(s, tab = futTab) {
  if (tab.syms) for (const c of [s, `1000${s}`, `1000000${s}`, `1M${s}`]) if (tab.syms.has(`${c}USDT`)) return `${c}USDT`;
  return `${FUT_STATIC[s] || s}USDT`;
}
export const futHours = (fsym, tab = futTab) => { const h = +tab.iv[fsym]; return h > 0 && h <= 24 ? h : 8; };
export async function loadFutTab(fetchImpl = globalThis.fetch.bind(globalThis), now = Date.now()) {
  if (futTab.syms && now - futTab.at < FUT_TAB.ttlMs) return futTab;
  if (futTab.fail && now - futTab.fail < FUT_TAB.failMs) return futTab;
  if (futTab.busy) return futTab.busy;
  const F = 'https://fapi.binance.com/fapi/v1';
  const get = u => pubJson(u, fetchImpl);
  futTab.busy = (async () => {
    const [pi, fi] = await Promise.allSettled([get(`${F}/premiumIndex`), get(`${F}/fundingInfo`)]);
    const list = pi.status === 'fulfilled' && Array.isArray(pi.value) ? pi.value.map(x => x?.symbol).filter(x => typeof x === 'string') : [];
    if (list.length >= 20) { futTab.syms = new Set(list); futTab.at = now; futTab.fail = 0; } else futTab.fail = now; // 표가 이상하면 안 씀 (예전 방식)
    if (fi.status === 'fulfilled' && Array.isArray(fi.value)) { const iv = {}; for (const x of fi.value) if (typeof x?.symbol === 'string' && +x.fundingIntervalHours > 0) iv[x.symbol] = +x.fundingIntervalHours; futTab.iv = iv; }
    return futTab;
  })().catch(() => { futTab.fail = now; return futTab; }).finally(() => { futTab.busy = null; });
  return futTab.busy;
}
export function _resetFutTab() { Object.assign(futTab, { at: 0, fail: 0, syms: null, iv: {}, busy: null }); }

// 파생상품 공개 데이터 (바이낸스 선물, 키 없음): 펀딩비·미결제약정 변화·롱숏 비율. 없는 코인은 null.
//  🔧 v226.16 fundingPct = 8시간 기준으로 맞춘 값 (4시간 주기면 ×2) · fundRawPct = 받은 값 · fundH = 주기 · markPrice 는 1000배 기호면 나눔
export async function binanceDerivs(symbols, fetchImpl = globalThis.fetch.bind(globalThis)) {
  const get = u => pubJson(u, fetchImpl);
  const F = 'https://fapi.binance.com';
  const out = {};
  try { await loadFutTab(fetchImpl); } catch { /* 예전 방식 */ }
  await Promise.allSettled([...new Set(symbols)].map(async s => {
    const sym = futSym(s), mult = futMult(sym), fh = futHours(sym);
    const [pi, oi, ls, tk] = await Promise.allSettled([
      get(`${F}/fapi/v1/premiumIndex?symbol=${sym}`),
      get(`${F}/futures/data/openInterestHist?symbol=${sym}&period=1h&limit=25`),
      get(`${F}/futures/data/globalLongShortAccountRatio?symbol=${sym}&period=1h&limit=1`),
      get(`${F}/futures/data/takerlongshortRatio?symbol=${sym}&period=1h&limit=4`),
    ]);
    if (pi.status !== 'fulfilled') return;
    const raw = +pi.value.lastFundingRate * 100;
    const d = { fundingPct: +(raw * 8 / fh).toFixed(4), markPrice: +pi.value.markPrice / mult, ...(fh !== 8 ? { fundH: fh, fundRawPct: +raw.toFixed(4) } : {}), ...(sym !== `${s}USDT` ? { fsym: sym } : {}) };
    if (oi.status === 'fulfilled' && oi.value.length > 1) {
      const a = oi.value, first = +a[0].sumOpenInterestValue, lastV = +a.at(-1).sumOpenInterestValue, h4 = +a.at(-5)?.sumOpenInterestValue || first;
      d.oiChg24hPct = +((lastV / first - 1) * 100).toFixed(2); d.oiChg4hPct = +((lastV / h4 - 1) * 100).toFixed(2); d.oiUSD = Math.round(lastV);
    }
    if (ls.status === 'fulfilled' && ls.value[0]) d.longShortRatio = +(+ls.value[0].longShortRatio).toFixed(2);
    if (tk.status === 'fulfilled' && tk.value.length) d.takerBuySell4h = +(tk.value.reduce((x, r) => x + +r.buySellRatio, 0) / tk.value.length).toFixed(2);
    out[s] = d;
  }));
  return out;
}

// 📊 헌재 5분 선물 (기록만 · 헌재 점수 leviItem 은 안 바뀜): 같은 바이낸스 선물 주소의 5분 자료
//  oi5 = 미결제약정(계약 수량) 최근 5분 변화 % · oi30 = 30분 변화 % · tk5 = 최근 5분 시장가 매수÷매도 · ls5 = 최근 5분 롱숏 계정 비율
//  코인마다 1분 캐시 · 받는 중이면 또 안 보냄 · 바이낸스 선물에 없는 코인(4xx)은 10분 쉼 · 요청 한도(429·418)면 5분 전부 쉼
//  회의 길에서는 기다리지 않음: 받기는 시작만 하고(d5Fetch), 후보에는 캐시 값(d5Cached)만 붙임 → 못 받으면 null ('못 받음')
export const D5 = Object.freeze({ ttlMs: 60e3, maxAgeMs: 4 * 60e3, badMs: 10 * 60e3, coolMs: 5 * 60e3, staleMs: 20 * 60e3, timeoutMs: 6e3, tolMs: 90e3 });
const d5c = new Map();
export const d5Info = { at: 0, ok: 0, fail: 0, until: 0, last: '' };
const n5 = v => { const x = typeof v === 'string' || typeof v === 'number' ? +v : NaN; return Number.isFinite(x) ? x : null; };
const tsOf = x => n5(x?.timestamp);
// 응답 3개 → { oi5, oi30, tk5, ls5, ts } (하나도 못 읽으면 null) · 시각이 있으면 시각으로 5분·30분 전을 찾고, 없으면 순서로
export function parseD5(oi, tk, ls, now = Date.now()) {
  const arrOf = a => (Array.isArray(a) ? a.filter(x => x && typeof x === 'object') : []);
  const sorted = a => { const b = arrOf(a); return b.every(x => tsOf(x) != null) ? b.slice().sort((x, y) => tsOf(x) - tsOf(y)) : b; };
  const fresh = x => { const t = tsOf(x); return t == null || now - t <= D5.staleMs; };
  const out = { oi5: null, oi30: null, tk5: null, ls5: null, ts: null };
  const o = sorted(oi), q = x => { const a = n5(x?.sumOpenInterest); return a > 0 ? a : (n5(x?.sumOpenInterestValue) > 0 ? n5(x.sumOpenInterestValue) : null); };
  const last = o.at(-1);
  if (last && fresh(last) && q(last)) {
    const t = tsOf(last), timed = t != null && o.every(x => tsOf(x) != null);
    const back = min => { const x = timed ? o.find(y => Math.abs(tsOf(y) - (t - min * 60e3)) <= D5.tolMs && y !== last) : o.at(-1 - min / 5); return x && q(x) ? (q(last) / q(x) - 1) * 100 : null; };
    const r3 = v => (v == null ? null : +v.toFixed(3));
    out.oi5 = r3(back(5)); out.oi30 = r3(back(30)); out.ts = t;
  }
  const tl = sorted(tk).at(-1), bs = n5(tl?.buySellRatio);
  if (tl && fresh(tl) && bs > 0) out.tk5 = +bs.toFixed(3);
  const ll = sorted(ls).at(-1), lr = n5(ll?.longShortRatio);
  if (ll && fresh(ll) && lr > 0) out.ls5 = +lr.toFixed(3);
  if (out.ts == null) out.ts = tsOf(tl) ?? tsOf(ll);
  return ['oi5', 'oi30', 'tk5', 'ls5'].some(k => out[k] != null) ? out : null;
}
// 캐시 값 (maxAgeMs 안에 받은 것만 · 없으면 null)
export function d5Cached(sym, now = Date.now()) { const c = d5c.get(sym); return c && c.v && now - c.at <= D5.maxAgeMs ? c.v : null; }
// 받기 (기다리지 않아도 됨: 끝나면 캐시에 들어감) → { 기호: 값|null }
export async function binanceDerivs5(symbols, fetchImpl = globalThis.fetch.bind(globalThis), now = Date.now()) {
  const F = 'https://fapi.binance.com/futures/data';
  const sig = () => (typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? { signal: AbortSignal.timeout(D5.timeoutMs) } : undefined);
  const get = async u => { const r = await fetchImpl(u, sig()); if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status }); return r.json(); };
  const syms = [...new Set((symbols || []).filter(s => /^[A-Z0-9]{1,15}$/.test(String(s))))];
  if (now < d5Info.until) return Object.fromEntries(syms.map(s => [s, d5Cached(s, now)]));
  await Promise.allSettled(syms.map(async s => {
    const c = d5c.get(s);
    if (c && (c.busy || now - c.at < (c.bad ? D5.badMs : D5.ttlMs))) return;
    d5c.set(s, { ...(c || { at: 0, v: null }), busy: true });
    try {
      const sym = futSym(s); // 🔧 v226.16 1000배 기호
      const rs = await Promise.allSettled([get(`${F}/openInterestHist?symbol=${sym}&period=5m&limit=7`), get(`${F}/takerlongshortRatio?symbol=${sym}&period=5m&limit=1`), get(`${F}/globalLongShortAccountRatio?symbol=${sym}&period=5m&limit=1`)]);
      const st = rs.map(x => (x.status === 'rejected' ? x.reason?.status : 200));
      if (st.some(x => x === 429 || x === 418)) d5Info.until = now + D5.coolMs; // 요청 한도: 5분 전부 쉼
      const val = x => (x.status === 'fulfilled' ? x.value : null), v = parseD5(val(rs[0]), val(rs[1]), val(rs[2]), now);
      const bad = !v && st.every(x => x >= 400 && x < 500 && x !== 429 && x !== 418); // 선물에 없는 코인
      d5c.set(s, { at: now, v, bad });
      d5Info.at = now; if (v) d5Info.ok = now; else { d5Info.fail = now; d5Info.last = rs.find(x => x.status === 'rejected')?.reason?.message || '빈 응답'; }
      if (v || bad) linkSeen('bnf', true, { now }); else linkSeen('bnf', false, { now, err: d5Info.last }); // 🔌 v170 기록만 (선물에 없는 코인은 정상)
    } catch (e) { d5c.set(s, { at: now, v: null }); d5Info.fail = now; d5Info.last = String(e?.message || e).slice(0, 60); linkSeen('bnf', false, { now, err: d5Info.last }); }
  }));
  return Object.fromEntries(syms.map(s => [s, d5Cached(s, now)]));
}
export function _resetD5() { d5c.clear(); Object.assign(d5Info, { at: 0, ok: 0, fail: 0, until: 0, last: '' }); }
