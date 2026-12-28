// 🔑 토스증권 Open API (runner 쪽만 · 키·토큰은 이 프로그램 메모리에만)
// pt-srv-ver: srv-5.1
//  v228.174 실전 준비 (기본 꺼짐 · 앱 카드 '실전 켜기' 두 번 + 토스 확인 ✅ + 장부 맞춤일 때만 서버 앱이 부름)
//  공식 명세 1.2.32 (openapi.tossinvest.com/openapi-docs/latest/openapi.json) 에서 확인한 것만 씀:
//   POST /oauth2/token (form: grant_type=client_credentials, client_id, client_secret) → Bearer · 클라이언트당 토큰 1개 (다시 받으면 예전 것 무효 → 꼭 기억해 씀)
//   계좌·주문 API 는 X-Tossinvest-Account = GET /api/v1/accounts 의 accountSeq (BROKERAGE 만 나옴)
//   POST /api/v1/orders: OPG 는 국내 전용 → 미국은 MARKET + DAY 만 씀 · 금액(orderAmount, 달러)·소수점 수량(미국 시장가 매도만 · 6자리)은
//    정규장 시작 ~ 마감 1시간 전만 접수 (밖이면 422 amount-order-outside-regular-hours) · clientOrderId = 멱등 키 (36자 · 10분 동안 같은 결과)
//   1억원 이상은 confirmHighValueOrder 가 필요 → 이 앱은 절대 안 넣음 (1억원 이상이면 여기서 거절)
//   429 는 Retry-After · 500 maintenance 는 retryAfterSeconds
//  부르는 길은 아래 PATHS 뿐 (출금·이체·환전 API 는 토스에 없고 여기서도 안 부름) · 쓰기는 주문 만들기 하나 + 이 앱이 만든 주문 취소 하나
//  🧠 아이 단단한 막기 (폰·앱이 못 우회): 종목 5개만 · 하루 12건 · 수가 아니거나 0 이하 · 계획에 없는 주문 · 계획과 2% 넘게 다름 ·
//   매수 > 살 수 있는 달러 · 매도 > 팔 수 있는 수량 · 한 건 > 전체 100% · 1억원 이상 · 계좌 모름 · 장 상태 모름/접수 시간 밖
export const TOSS = Object.freeze({
  base: 'https://openapi.tossinvest.com',
  syms: Object.freeze(['VOO', 'SPXL', 'TQQQ', 'NVDL', 'TSLL']),
  maxN: 12, krwMax: 1e8, krwFallback: 1600, planTolPct: 2, timeoutMs: 12e3, idemMs: 9 * 60e3, calMs: 10 * 60e3, fxMs: 10 * 60e3,
  cutoffMin: 60, tries: 4, cidRe: /^pt-[A-Za-z0-9_-]{4,33}$/,
});
export const PATHS = Object.freeze({
  token: '/oauth2/token', accounts: '/api/v1/accounts', holdings: '/api/v1/holdings', bp: '/api/v1/buying-power', sellable: '/api/v1/sellable-quantity',
  orders: '/api/v1/orders', order: id => `/api/v1/orders/${encodeURIComponent(id)}`, cancel: id => `/api/v1/orders/${encodeURIComponent(id)}/cancel`,
  prices: '/api/v1/prices', candles: '/api/v1/candles', fx: '/api/v1/exchange-rate', cal: '/api/v1/market-calendar/US', commissions: '/api/v1/commissions',
});
const fin = x => typeof x === 'number' && Number.isFinite(x);
const num = x => { const n = Number(x); return Number.isFinite(n) ? n : NaN; };
const f6 = x => Math.floor(x * 1e6 + 1e-6) / 1e6;
const etDay = ms => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
export const maskAcct = s => { const t = String(s || '').replace(/\D/g, ''); return t ? `****${t.slice(-4)}` : '****'; };
const errOf = (code, why, extra = {}) => Object.assign(new Error(why), { code, why, ...extra });

// 🔒 검토: __ptToss 를 부른 화면이 서버 앱 맨 위 화면인가 (APP_URL 과 같은 출처·경로 · 메인 프레임만 · iframe·다른 사이트는 거절)
export function tossCallerOk(src, appUrl) {
  try {
    const f = src?.frame, pg = src?.page; if (!f || !pg || f !== pg.mainFrame?.()) return false;
    const u = new URL(f.url()), a = new URL(appUrl);
    return u.origin === a.origin && u.pathname.startsWith(a.pathname);
  } catch { return false; }
}
// 주문 하나 검사 (순수 · 앱의 stockinspect.js aiCheck 와 같은 규칙 · 여기 것이 마지막 관문)
//  o: { cid, sym, side: 'BUY'|'SELL', usd?, qty? } · ctx: { plan, n, bpUSD, sellable, total, px, krwPerUsd, acct, mkt }
export function tossGuard(o, ctx) {
  const side = o?.side, sym = String(o?.sym || '');
  if (!ctx.acct) return { ok: false, code: 'acct', why: '계좌를 모름 (토스 확인 먼저)' };
  if (!ctx.mkt?.ok) return { ok: false, code: 'market', why: ctx.mkt?.why || '장 상태 모름' };
  if (!TOSS.syms.includes(sym)) return { ok: false, code: 'symbol', why: `허용 종목 아님 (${sym.slice(0, 8)})` };
  if (side !== 'BUY' && side !== 'SELL') return { ok: false, code: 'amount', why: '주문 방향 이상' };
  if (!TOSS.cidRe.test(String(o.cid || ''))) return { ok: false, code: 'notrule', why: '규칙 주문 번호 아님' };
  const amt = side === 'BUY' ? num(o.usd) : num(o.qty);
  if (!(amt > 0)) return { ok: false, code: 'amount', why: '금액·수량이 수가 아니거나 0 이하' };
  if (side === 'BUY' && o.qty != null) return { ok: false, code: 'amount', why: '매수는 금액 주문만' };
  if (side === 'SELL' && o.usd != null) return { ok: false, code: 'amount', why: '매도는 수량 주문만' };
  const p = ctx.plan;
  if (!p || p.sym !== sym || p.side !== side) return { ok: false, code: 'notrule', why: '규칙 계획에 없는 주문' };
  const pa = side === 'BUY' ? num(p.usd) : num(p.qty);
  if (!(pa > 0) || Math.abs(amt - pa) / pa * 100 > TOSS.planTolPct) return { ok: false, code: 'plan', why: '계획과 2% 넘게 다름' };
  if (!(ctx.n < TOSS.maxN)) return { ok: false, code: 'count', why: `하루 ${TOSS.maxN}건 넘음` };
  const px = num(ctx.px), notional = side === 'BUY' ? amt : amt * (px > 0 ? px : NaN);
  if (!(notional > 0)) return { ok: false, code: 'amount', why: '값을 몰라 금액 확인 불가' };
  if (side === 'BUY' && !(amt <= num(ctx.bpUSD) + 0.01)) return { ok: false, code: 'bp', why: '살 수 있는 달러보다 큼' };
  if (side === 'SELL' && !(amt <= num(ctx.sellable) + 1e-6)) return { ok: false, code: 'sellable', why: '팔 수 있는 수량보다 큼' };
  if (!(num(ctx.total) > 0) || notional > num(ctx.total) * 1.0 + 0.01) return { ok: false, code: 'big', why: '한 건이 전체의 100% 넘음' };
  const krw = notional * (num(ctx.krwPerUsd) > 0 ? num(ctx.krwPerUsd) : TOSS.krwFallback);
  if (krw >= TOSS.krwMax) return { ok: false, code: 'krw', why: '1억원 이상 주문 (자동 확인 안 함)' };
  return { ok: true, notional };
}

// keys(): { k1: client_id, k2: client_secret } | null · fetch · now · store { load(), save(o) } (키 없는 장부: 하루 건수 · 이 앱 주문 번호)
export function makeToss({ keys = () => null, fetchImpl = (...a) => globalThis.fetch(...a), now = () => Date.now(), sleep = ms => new Promise(r => setTimeout(r, ms)), log = () => {}, store = null, base = process.env.PT_TOSS_API || TOSS.base } = {}) {
  const T = { kid: '', tok: null, exp: 0, acct: null, acctN: 0, acctMask: '', cal: null, calAt: 0, fx: null, fxAt: 0, plans: new Map(), lastErr: '' };
  let J = { day: { d: '', n: 0 }, own: {} };
  try { const o = store?.load?.(); if (o && typeof o === 'object') J = { day: o.day && typeof o.day === 'object' ? { d: String(o.day.d || ''), n: +o.day.n || 0 } : J.day, own: o.own && typeof o.own === 'object' ? o.own : {} }; } catch { /* 새로 */ }
  const save = () => { try { const cut = now() - 14 * 864e5; for (const [k, v] of Object.entries(J.own)) if (!(+v.at > cut)) delete J.own[k]; store?.save?.(J); } catch { /* 디스크 */ } };
  const today = () => etDay(now());
  const dayN = () => (J.day.d === today() ? J.day.n : 0);
  const has = () => { const k = keys(); return !!(k && k.k1 && k.k2); };

  async function raw(method, path, { query = null, body = null, form = null, acct = false, auth = true } = {}) {
    const u = new URL(base + path);
    if (query) for (const [k, v] of Object.entries(query)) if (v != null && v !== '') u.searchParams.set(k, String(v));
    const h = { accept: 'application/json' };
    if (auth) h.authorization = `Bearer ${await token()}`;
    if (acct) { if (!T.acct) await account(); h['x-tossinvest-account'] = String(T.acct); }
    let b;
    if (form) { h['content-type'] = 'application/x-www-form-urlencoded'; b = new URLSearchParams(form).toString(); }
    else if (body) { h['content-type'] = 'application/json'; b = JSON.stringify(body); }
    let r;
    try { r = await fetchImpl(u.href, { method, headers: h, body: b, redirect: 'error', signal: AbortSignal.timeout(TOSS.timeoutMs) }); }
    catch (e) { throw errOf('timeout', /abort|timeout/i.test(String(e?.name || e?.message)) ? '토스 응답 없음 (시간 초과)' : '토스 연결 안 됨'); }
    let j = null; try { j = await r.json(); } catch { j = null; }
    if (r.ok) return j;
    const code = String(j?.error?.code || j?.error || r.status).slice(0, 60);
    const ra = num(r.headers?.get?.('retry-after')), rs = num(j?.error?.data?.retryAfterSeconds);
    throw errOf(code, `토스 ${r.status} ${code}`, { status: r.status, retryMs: (ra > 0 ? ra : rs > 0 ? rs : 0) * 1e3 });
  }
  // 읽기는 429·5xx·시간 초과에 점점 늦게 다시 · 401(토큰 만료·무효)은 토큰을 한 번 새로 받아 다시
  async function get(path, o = {}) {
    let last;
    for (let i = 0; i < TOSS.tries; i++) {
      try { return await raw('GET', path, o); } catch (e) {
        last = e;
        if (e.status === 401 && i === 0 && o.auth !== false) { T.tok = null; continue; }
        if (!(e.status === 429 || e.status >= 500 || e.code === 'timeout')) throw e;
        await sleep(Math.min(30e3, Math.max(e.retryMs || 0, 500 * 2 ** i)));
      }
    }
    throw last;
  }
  async function token() {
    const k = keys(); if (!k?.k1 || !k?.k2) { T.tok = null; throw errOf('nokey', '토스 키 없음 (sudo pt-keys)'); }
    if (T.kid !== k.k1) { T.kid = k.k1; T.tok = null; T.exp = 0; T.acct = null; T.acctMask = ''; } // 🔒 검토: pt-keys 로 키를 바꾸면 예전 토큰·계좌 기억을 버림 (다른 계좌로 주문 안 감)
    if (T.tok && now() < T.exp) return T.tok;
    let j = null, last = null;
    for (let i = 0; i < 3 && !j; i++) {
      try { j = await raw('POST', PATHS.token, { form: { grant_type: 'client_credentials', client_id: k.k1, client_secret: k.k2 }, auth: false }); }
      catch (e) { last = e; if (!(e.status === 429 || e.status >= 500 || e.code === 'timeout')) break; await sleep(Math.min(30e3, Math.max(e.retryMs || 0, 1e3 * 2 ** i))); }
    }
    if (!j?.access_token) { const c = last?.code === 'invalid_client' ? '토스 키가 틀림 (sudo pt-keys)' : last?.code === 'access_denied' ? '토스 허용 IP 에 서버 IP 가 없음' : last?.why || '토큰 못 받음'; throw errOf(last?.code || 'token', c); }
    T.tok = String(j.access_token); T.exp = now() + Math.max(60, Math.min(86400, num(j.expires_in) || 3600) - 120) * 1e3;
    return T.tok;
  }
  async function account(pick = null) {
    const j = await get(PATHS.accounts);
    const a = (Array.isArray(j?.result) ? j.result : []).filter(x => x && x.accountType === 'BROKERAGE' && fin(num(x.accountSeq)));
    T.acctN = a.length;
    if (!a.length) { T.acct = null; throw errOf('acct', '종합매매 계좌가 없음'); }
    const want = pick || (store?.load?.()?.acctMask || '');
    const x = (want && a.find(y => maskAcct(y.accountNo) === want)) || a[0];
    T.acct = num(x.accountSeq); T.acctMask = maskAcct(x.accountNo);
    return { n: a.length, mask: T.acctMask, list: a.map(y => maskAcct(y.accountNo)) };
  }
  // 장 상태 (토스 장 운영 정보 · KST 시각): 오늘 정규장 시작 ~ 마감 1시간 전이면 주문 가능
  async function market() {
    if (!T.cal || now() - T.calAt > TOSS.calMs) { T.cal = (await get(PATHS.cal))?.result || null; T.calAt = now(); }
    const rm = T.cal?.today?.regularMarket, s = Date.parse(rm?.startTime || ''), e = Date.parse(rm?.endTime || ''), t = now();
    if (!T.cal?.today) return { ok: false, why: '장 상태 모름' };
    if (!fin(s) || !fin(e)) return { ok: false, why: '오늘 휴장', closed: true };
    if (t < s) return { ok: false, why: '정규장 전', start: s, end: e };
    if (t > e - TOSS.cutoffMin * 60e3) return { ok: false, why: '접수 시간 지남 (마감 1시간 전까지)', start: s, end: e };
    return { ok: true, start: s, end: e };
  }
  async function fx() {
    if (!T.fx || now() - T.fxAt > TOSS.fxMs) { try { const r = (await get(PATHS.fx, { query: { baseCurrency: 'USD', quoteCurrency: 'KRW' } }))?.result; T.fx = num(r?.rate) > 0 ? num(r.rate) : null; } catch { T.fx = null; } T.fxAt = now(); }
    return T.fx;
  }
  const holdingsOf = j => (Array.isArray(j?.result?.items) ? j.result.items : []).filter(x => TOSS.syms.includes(x?.symbol) && x?.marketCountry !== 'KR').map(x => ({ sym: x.symbol, qty: num(x.quantity), avg: num(x.averagePurchasePrice), last: num(x.lastPrice) })).filter(x => x.qty > 0);
  async function snap() {
    const [h, bu, bk, open] = [await get(PATHS.holdings, { acct: true }), await get(PATHS.bp, { acct: true, query: { currency: 'USD' } }), await get(PATHS.bp, { acct: true, query: { currency: 'KRW' } }).catch(() => null), await get(PATHS.orders, { acct: true, query: { status: 'OPEN' } }).catch(() => null)];
    const hold = holdingsOf(h), usd = num(bu?.result?.cashBuyingPower), krw = num(bk?.result?.cashBuyingPower);
    const ownIds = new Set(Object.values(J.own).map(x => x.orderId).filter(Boolean));
    const opn = (Array.isArray(open?.result?.orders) ? open.result.orders : []).map(o => ({ own: ownIds.has(o.orderId), sym: o.symbol, side: o.side, status: o.status })).filter(o => TOSS.syms.includes(o.sym));
    let mkt; try { mkt = await market(); } catch { mkt = { ok: false, why: '장 상태 모름' }; }
    return { ok: true, at: now(), hold, usd: fin(usd) ? usd : null, krw: fin(krw) ? krw : null, fx: await fx(), open: opn, mkt: { ok: mkt.ok, why: mkt.why || '', start: mkt.start || 0, end: mkt.end || 0, closed: !!mkt.closed }, n: dayN(), acct: T.acctMask };
  }
  async function check() {
    if (!has()) return { ok: false, token: false, why: '토스 키 없음 (sudo pt-keys)' };
    try {
      await token();
      const a = await account();
      const s = await snap();
      return { ok: true, token: true, acct: { mask: a.mask, n: a.n, list: a.list }, usd: s.usd, krw: s.krw, fx: s.fx, hold: s.hold, mkt: s.mkt, n: s.n, at: now() };
    } catch (e) { T.lastErr = e.why || '오류'; return { ok: false, token: !!T.tok, why: e.why || '토스 확인 실패', code: e.code || '' }; }
  }
  // 앱이 그 장에 낼 주문 계획을 먼저 알림 (계획에 없는 주문은 거절)
  function plan(p) {
    const items = Array.isArray(p?.items) ? p.items.slice(0, 24) : [];
    let n = 0;
    for (const it of items) {
      if (!TOSS.cidRe.test(String(it?.cid || '')) || !TOSS.syms.includes(it.sym) || (it.side !== 'BUY' && it.side !== 'SELL')) continue;
      T.plans.set(it.cid, { sym: it.sym, side: it.side, usd: it.usd != null ? num(it.usd) : null, qty: it.qty != null ? num(it.qty) : null, px: num(it.px), at: now() });
      n++;
    }
    for (const [k, v] of T.plans) if (now() - v.at > 20 * 3600e3) T.plans.delete(k);
    return { ok: true, n };
  }
  // 주문 하나 (단단한 막기 → 멱등 키로 보냄 · 시간 초과면 같은 키로 다시 물어봄 (10분 안) · 절대 두 번 안 냄)
  async function order(o) {
    const cid = String(o?.cid || '');
    const mine = J.own[cid];
    if (mine?.orderId) return { ok: true, orderId: mine.orderId, again: true };
    if (mine) return mine.body ? send(cid, mine.body) : { ok: false, code: 'unknown', why: '주문이 들어갔는지 모름 (토스 앱에서 확인)', hard: true }; // 지난번에 답을 못 받은 같은 번호 → 검사는 이미 통과 · 같은 멱등 키로 다시 물어봄 (두 번 안 생김)
    let mkt; try { mkt = await market(); } catch { mkt = { ok: false, why: '장 상태 모름' }; }
    if (!T.acct) { try { await account(); } catch { /* 아래 막기 */ } }
    let bpUSD = NaN, sellable = NaN, total = NaN, px = NaN;
    const p = T.plans.get(cid);
    try {
      const s = await snap();
      bpUSD = s.usd; total = (s.usd || 0) + s.hold.reduce((a, x) => a + x.qty * (x.last || 0), 0);
      px = num(s.hold.find(x => x.sym === o.sym)?.last);
      if (!(px > 0)) { const pr = await get(PATHS.prices, { query: { symbols: o.sym } }); const r0 = (Array.isArray(pr?.result) ? pr.result : [])[0]; px = num(r0?.lastPrice); }
      if (!(px > 0)) px = num(p?.px);
      if (o.side === 'SELL') sellable = num((await get(PATHS.sellable, { acct: true, query: { symbol: o.sym } }))?.result?.sellableQuantity);
    } catch (e) { return { ok: false, code: 'snap', why: e.why || '토스 조회 실패', hard: false }; }
    const g = tossGuard(o, { plan: p, n: dayN(), bpUSD, sellable, total, px, krwPerUsd: await fx(), acct: T.acct, mkt });
    if (!g.ok) return { ok: false, code: g.code, why: g.why, hard: !['market', 'acct'].includes(g.code) };
    const body = { clientOrderId: cid, symbol: o.sym, side: o.side, orderType: 'MARKET', timeInForce: 'DAY', ...(o.side === 'BUY' ? { orderAmount: (Math.floor(num(o.usd) * 100) / 100).toFixed(2) } : { quantity: String(f6(num(o.qty))) }) };
    J.own[cid] = { sym: o.sym, side: o.side, at: now(), first: now(), orderId: '', body }; if (J.day.d !== today()) J.day = { d: today(), n: 0 }; J.day.n++; save();
    return send(cid, body);
  }
  async function send(cid, body) {
    for (let i = 0; i < TOSS.tries; i++) {
      if (now() - J.own[cid].first > TOSS.idemMs) return { ok: false, code: 'unknown', why: '주문이 들어갔는지 모름 (10분 넘음 · 토스 앱에서 확인)', hard: true };
      try {
        const j = await raw('POST', PATHS.orders, { body, acct: true });
        const id = String(j?.result?.orderId || '');
        if (!id) return { ok: false, code: 'unknown', why: '주문 번호를 못 받음', hard: true };
        J.own[cid].orderId = id; delete J.own[cid].body; save();
        return { ok: true, orderId: id };
      } catch (e) {
        if (e.status === 401 && i === 0) { T.tok = null; continue; }
        // 시간 초과·5xx·429·처리 중(409 request-in-progress): 같은 clientOrderId 로 다시 물어봄 (토스가 10분 동안 같은 주문을 돌려줌 → 두 번 안 생김)
        if (e.code === 'timeout' || e.status >= 500 || e.status === 429 || e.code === 'request-in-progress') { await sleep(Math.min(30e3, Math.max(e.retryMs || 0, 1e3 * 2 ** i))); continue; }
        if (!J.own[cid].orderId) { delete J.own[cid]; J.day.n = Math.max(0, J.day.n - 1); save(); } // 토스가 거절 (안 들어감)
        return { ok: false, code: e.code || 'rejected', why: e.why || '토스가 거절', rejected: true, hard: false };
      }
    }
    return { ok: false, code: 'unknown', why: '토스 답이 없어 주문 결과 모름 (다음 확인 때 같은 번호로 다시 물어봄)', hard: false, retry: true };
  }
  async function detail(cid) {
    const m = J.own[String(cid || '')]; if (!m?.orderId) return { ok: false, why: '이 앱 주문 아님' };
    const o = (await get(PATHS.order(m.orderId), { acct: true }))?.result;
    if (!o) return { ok: false, why: '주문 못 찾음' };
    const x = o.execution || {};
    return { ok: true, cid, sym: o.symbol, side: o.side, status: String(o.status || ''), qty: num(o.quantity), usd: num(o.orderAmount), filledQty: num(x.filledQuantity) || 0, avgPx: num(x.averageFilledPrice), filledUSD: num(x.filledAmount), comm: num(x.commission) || 0, tax: num(x.tax) || 0, filledAt: x.filledAt || '' };
  }
  // 취소는 이 앱이 만든 주문만 (clientOrderId 'pt-' 로 만든 것 · 번호는 이 장부에서)
  async function cancelOwn(cid = null) {
    const ids = Object.entries(J.own).filter(([k, v]) => v.orderId && (!cid || k === cid));
    const open = await get(PATHS.orders, { acct: true, query: { status: 'OPEN' } });
    const openIds = new Set((open?.result?.orders || []).map(o => o.orderId));
    let n = 0;
    for (const [, v] of ids) { if (!openIds.has(v.orderId)) continue; try { await raw('POST', PATHS.cancel(v.orderId), { acct: true, body: {} }); n++; } catch (e) { log('토스 취소 실패 ' + (e.code || '')); } }
    return { ok: true, n };
  }
  const candles = q => get(PATHS.candles, { query: { symbol: TOSS.syms.includes(q?.sym) || ['SPY', 'QQQ'].includes(q?.sym) ? q.sym : 'SPXL', interval: '1d', count: 200, adjusted: 'true', ...(q?.before ? { before: String(q.before).slice(0, 40) } : {}) } });
  async function op(name, arg) {
    try {
      switch (name) {
        case 'status': return { ok: true, key: has(), token: !!T.tok, acct: T.acctMask, n: dayN(), err: T.lastErr };
        case 'check': return await check();
        case 'snap': return await snap();
        case 'candles': return { ok: true, j: await candles(arg) };
        case 'plan': return plan(arg);
        case 'order': return await order(arg);
        case 'get': return await detail(arg?.cid);
        case 'sellable': return { ok: true, qty: num((await get(PATHS.sellable, { acct: true, query: { symbol: TOSS.syms.includes(arg?.sym) ? arg.sym : 'VOO' } }))?.result?.sellableQuantity) };
        case 'cancelOwn': return await cancelOwn(arg?.cid || null);
        default: return { ok: false, why: '없는 일' };
      }
    } catch (e) { T.lastErr = e.why || '오류'; return { ok: false, code: e.code || 'err', why: e.why || '토스 오류' }; }
  }
  return { op, check, snap, plan, order, detail, cancelOwn, market, token, account, info: () => ({ acct: T.acctMask, n: dayN(), own: Object.keys(J.own).length }) };
}
