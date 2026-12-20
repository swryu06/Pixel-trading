// 빗썸 Open API v1 (JWT 인증). 공개 시세는 키 없이, 잔고·주문은 키로.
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
  new Bithumb({ ...keys, base: relayBase(cfg.relayIP), relayKey: relayBase(cfg.relayIP) ? cfg.relayKey : '' });

export class Bithumb {
  constructor({ key = '', secret = '', base = '', relayKey = '' } = {}, fetchImpl = globalThis.fetch.bind(globalThis)) {
    this.key = key; this.secret = secret; this.relayKey = relayKey;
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
      // ⏱ 시간 초과: 주문이면 빗썸이 받았는지 모름 → 'network'(결과 모름)로 넘겨 잔고로 맞춤
      if (e?.name === 'TimeoutError') throw Object.assign(new BithumbError(0, `${this.relayKey ? 'AWS 전달 서버·빗썸' : '빗썸'}이 ${ms / 1000}초 넘게 응답하지 않아 끊었습니다`, 'network'), { timeout: true });
      // 브라우저가 막으면(CORS) 응답 없이 TypeError 가 납니다
      if (this.relayKey) throw new BithumbError(0, `AWS 전달 서버에 연결하지 못했습니다 (${e.message}). 서버가 켜져 있는지, 방화벽에 HTTPS(443)를 열었는지 확인하세요.`, 'network');
      throw new BithumbError(0, `빗썸에 연결하지 못했습니다 (${e.message}). 인터넷 연결을 확인하세요. 계속되면 이 화면을 캡처해 Claude에게 보여 주세요.`, 'network');
    }
    const text = res.body;
    let data; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (!res.ok) {
      const err = data && data.error ? `${data.error.name || ''} ${data.error.message || ''}`.trim() : String(text).slice(0, 200);
      if (res.status === 403 && /relay key/.test(text)) throw new BithumbError(403, '전달 서버 비밀번호가 다릅니다. ⚙의 서버 비밀번호와 설치 스크립트의 비밀번호가 같아야 합니다.', 'relay');
      throw new BithumbError(res.status, `빗썸 오류 ${res.status}: ${err}`, 'api');
    }
    return data;
  }
  // ── 공개 시세
  markets() { return this._do('GET', '/v1/market/all', { params: { isDetails: false } }); }
  ticker(markets) { return this._do('GET', '/v1/ticker', { params: { markets: [].concat(markets).join(',') } }); }
  orderbook(markets) { return this._do('GET', '/v1/orderbook', { params: { markets: [].concat(markets).join(',') } }); }
  // to: 이 시각 전 봉까지 (예: '2026-12-18T10:05:00+09:00'). 없으면 최신
  async candles(market, unit = 15, count = 200, to = '') {
    const path = unit === 'day' ? '/v1/candles/days' : `/v1/candles/minutes/${unit}`;
    if (!to) return this._do('GET', path, { params: { market, count } }).then(a => asBars(a));
    // 'to' 시각 형식: 빗썸 문서는 'yyyy-MM-dd HH:mm:ss'(한국 시간). 예전엔 '…T…+09:00'을 보내 배열이 아닌 응답이 왔음.
    //  되는 형식을 순서대로 시험하고, 된 형식을 기억해 다음부터 그것부터 씀
    const kst = String(to).replace(/([+-]\d\d:\d\d|Z)$/, '').replace('T', ' ').slice(0, 19);
    const ways = [kst, kst.replace(' ', 'T'), kst.replace(' ', 'T') + '+09:00'];
    const order = Bithumb.toWay ? [Bithumb.toWay, ...ways.map((_, i) => i).filter(i => i !== Bithumb.toWay)] : ways.map((_, i) => i);
    let last;
    for (const i of order) {
      try { const bars = asBars(await this._do('GET', path, { params: { market, count, to: ways[i] } })); Bithumb.toWay = i; return bars; }
      catch (e) { last = e; if (e.kind === 'network' || e.kind === 'relay') throw e; }
    }
    throw last;
  }
  ticks(market, count = 200) { return this._do('GET', '/v1/trades/ticks', { params: { market, count } }); } // 최근 체결 (최신 먼저)
  warnings() { return this._do('GET', '/v1/market/virtual_asset_warning'); }
  // ── 계좌·주문 (키 필요)
  accounts() { return this._do('GET', '/v1/accounts', { auth: true }); }
  chance(market) { return this._do('GET', '/v1/orders/chance', { params: { market }, auth: true }); }
  order(uuid) { return this._do('GET', '/v1/order', { params: { uuid }, auth: true }); }
  // 주문 목록 (state: wait·done·cancel). 결과를 모르는 주문을 찾아 정리할 때만 씀
  orders({ market, state = 'wait', limit = 20 } = {}) { return this._do('GET', '/v1/orders', { params: { market, state, limit }, auth: true }); }
  cancel(uuid) { return this._do('DELETE', '/v1/order', { params: { uuid }, auth: true }); }
  buyMarketKRW(market, krw) { return this._do('POST', '/v1/orders', { body: { market, side: 'bid', ord_type: 'price', price: String(Math.floor(krw)) }, auth: true }); }
  buyLimit(market, price, volume) { return this._do('POST', '/v1/orders', { body: { market, side: 'bid', ord_type: 'limit', price: String(price), volume: fmtVol(volume) }, auth: true }); }
  sellMarket(market, volume) { return this._do('POST', '/v1/orders', { body: { market, side: 'ask', ord_type: 'market', volume: fmtVol(volume) }, auth: true }); }
}

// 소수 8자리까지 내림 (가진 것보다 많이 팔지 않게)
export function fmtVol(v) { return (Math.floor(v * 1e8) / 1e8).toFixed(8).replace(/\.?0+$/, ''); }

// 해외 선행 가격 (바이낸스 공개 시세, 키 없음). 바이낸스에 없는 코인은 빠집니다.
export async function binancePrices(symbols, fetchImpl = globalThis.fetch.bind(globalThis)) {
  const out = {};
  await Promise.allSettled([...new Set(symbols)].map(async s => {
    const res = await fetchImpl(`https://api.binance.com/api/v3/ticker/24hr?symbol=${s}USDT`);
    if (!res.ok) return;
    const t = await res.json();
    out[s] = { price: +t.lastPrice, chg: +t.priceChangePercent };
  }));
  return out;
}

// 파생상품 공개 데이터 (바이낸스 선물, 키 없음): 펀딩비·미결제약정 변화·롱숏 비율. 없는 코인은 null.
export async function binanceDerivs(symbols, fetchImpl = globalThis.fetch.bind(globalThis)) {
  const get = async u => { const r = await fetchImpl(u); if (!r.ok) throw new Error(r.status); return r.json(); };
  const F = 'https://fapi.binance.com';
  const out = {};
  await Promise.allSettled([...new Set(symbols)].map(async s => {
    const sym = `${s}USDT`;
    const [pi, oi, ls, tk] = await Promise.allSettled([
      get(`${F}/fapi/v1/premiumIndex?symbol=${sym}`),
      get(`${F}/futures/data/openInterestHist?symbol=${sym}&period=1h&limit=25`),
      get(`${F}/futures/data/globalLongShortAccountRatio?symbol=${sym}&period=1h&limit=1`),
      get(`${F}/futures/data/takerlongshortRatio?symbol=${sym}&period=1h&limit=4`),
    ]);
    if (pi.status !== 'fulfilled') return;
    const d = { fundingPct: +(+pi.value.lastFundingRate * 100).toFixed(4), markPrice: +pi.value.markPrice };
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
