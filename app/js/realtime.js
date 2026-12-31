// ⚡ v197 실시간 시세 (빗썸 공개 웹소켓 2.0 · 키 없음 · 전달 서버 없음 · 폰이 직접 연결)
//  · 구독: 보유 코인(늘) + KRW-BTC + 결재·대기 작전 코인 + 지금 회의 후보 → 합쳐 30개까지 · 목록이 바뀌면 2초 모아서 다시 구독
//  · 메시지: 글자(text) · 바이너리(Blob · ArrayBuffer) 둘 다 → UTF-8 JSON · 기본(DEFAULT: code · trade_price …)·짧은(SIMPLE: cd · tp …) 이름 둘 다 · 모르는 메시지는 무시
//  · 살아 있는지: 10초마다 "PING" (빗썸·업비트 방식: {"status":"UP"} 답) · 구독 중 20초 동안 아무 메시지도 없으면 끊고 다시
//  · 다시 연결: 1초 → 30초 두 배씩 (흔들림 ±20%) · 화면을 다시 보면(visible) 바로 다시 + 조회 한 번 (엔진)
//  · 안전: 웹소켓 코드는 모두 try 로 감쌈 · 오류는 🧯 오류 기록에 · 5분 안에 5번 실패하면 10분 동안 끔 (그동안은 예전 조회가 그대로 지킴)
//  · 조회(REST)는 늘 살아 있음: 실시간이 신선(≤ 5초)할 때만 그 코인 조회 간격을 ×3 으로 늦춤 · 끊기거나 낡으면 바로 예전 간격
//  · 실시간 5분봉: 체결가로 한국 시각 5분 단위 봉을 만들어 경계에서 바로 '마감'을 알림 (🪤 v196 종가 확인 손절) · 끊겼던 봉은 안 씀 (조회 방식으로)
export const RT = Object.freeze({
  url: 'wss://ws-api.bithumb.com/websocket/v1', // 빗썸 공개 웹소켓 2.0 (업비트와 같은 요청 모양)
  format: 'DEFAULT',          // 'DEFAULT' | 'SIMPLE' (읽기는 둘 다)
  trade: false,               // 체결(trade)도 따로 구독 (시세(ticker)에 체결가·시각이 같이 와서 기본 끔)
  maxCodes: 30,               // 구독 코인 수 상한 (보유는 늘 포함)
  deskBase: 10, deskX: 5,     // 🎯 v226.24 고침: 유진 감시 코인이 10개 넘게(최대 15) 늘어난 만큼만 상한도 늘림 (30 → 35) · 회의 후보·🌒 후보 그림자 자리는 예전 그대로
  debounceMs: 2000,           // 목록 바뀜 모으기
  backoff0: 1000, backoffMax: 30000, jitter: 0.2,
  connectMs: 10000,           // 연결이 10초 안에 안 열리면 실패
  staleMs: 20000,             // 구독 중 20초 동안 메시지 없음 → 다시
  pingMs: 10000,              // "PING" 보내는 간격
  freshMs: 5000,              // 코인 가격이 이만큼 안에 왔으면 신선 (조회 ×3 늦춤 · 불빛 초록)
  throttleMs: 300,            // 같은 코인 매도 점검 간격
  failWinMs: 5 * 60e3, failMax: 5, offMs: 10 * 60e3, // 5분 안 5번 실패 → 10분 끔
  slowX: 3,                   // 실시간이 신선하면 조회 간격 ×3
  barMs: 300e3, kstMs: 9 * 3600e3, barGraceMs: 1500, // 한국 시각 5분봉 · 경계 1.5초 뒤까지 늦은 체결 기다림
  checkMs: 1000,              // 감시 시계
  bookMax: 10,                // 🧱 v210 호가는 앞 10개만 (보유 → BTC → 결재·대기 → 회의 후보 순 · 메시지 줄임)
  jumpPct: 15,                // 마지막 가격보다 15% 넘게 튄 체결은 다음 체결·조회가 확인할 때까지 안 씀 (엔진 rtSane)
  skewK: 0.2,                 // 폰 시계 − 거래소 시각 평균 (봉 마감 시각을 거래소 시각으로 맞춤)
});
const TD = typeof TextDecoder === 'function' ? new TextDecoder('utf-8') : null;

// 설정: ⚙ realtimeWs 'on'(기본) | 'off' · 예전 ⚙ livePrice 끔도 존중
export const rtWanted = cfg => !!cfg && cfg.realtimeWs !== 'off' && cfg.livePrice !== false;

// 다시 연결 기다림: n번째(0부터) → 1초·2초·4초… 최대 30초, ±20% 흔들림 (같은 시각에 몰리지 않게)
export function backoffMs(n, r = Math.random()) {
  const d = Math.min(RT.backoffMax, RT.backoff0 * 2 ** Math.max(0, Math.min(20, n | 0)));
  return Math.round(Math.max(RT.backoff0, Math.min(RT.backoffMax, d * (1 - RT.jitter + 2 * RT.jitter * r))));
}

// 받은 데이터 → 글자 (text · ArrayBuffer · Uint8Array · Blob)
export async function decodeData(d) {
  if (typeof d === 'string') return d;
  if (!d || !TD) return null;
  if (d instanceof ArrayBuffer) return TD.decode(new Uint8Array(d));
  if (ArrayBuffer.isView(d)) return TD.decode(d);
  if (typeof d.arrayBuffer === 'function') return TD.decode(new Uint8Array(await d.arrayBuffer()));
  if (typeof d.text === 'function') return d.text();
  return null;
}
const num = v => (v == null || v === '' ? NaN : +v);
const msOf = v => { const n = num(v); return Number.isFinite(n) && n > 0 ? (n < 1e12 ? n * 1e3 : n) : 0; };
// 메시지 한 줄 → { kind:'tick', type, market, price, ts, vol, acc } | { kind:'status' } | { kind:'error', msg } | null (모름 · 무시)
export function parseMsg(text) {
  let j; try { j = typeof text === 'string' ? JSON.parse(text) : text; } catch { return null; }
  if (!j || typeof j !== 'object' || Array.isArray(j)) return null;
  if (j.status != null && j.code == null && j.cd == null) return { kind: 'status', status: String(j.status) };
  if (j.error) return { kind: 'error', msg: String(j.error?.message || j.error?.name || j.error).slice(0, 80) };
  const type = String(j.type ?? j.ty ?? 'ticker');
  if (type === 'orderbook') { // 📖 v200 호가 (orderbook_units · 짧은 이름 obu[ap,bp,as,bs])
    const market = j.code ?? j.cd, units = j.orderbook_units ?? j.obu;
    if (typeof market !== 'string' || !/^KRW-[A-Z0-9]{1,15}$/.test(market) || !Array.isArray(units) || !units.length) return null;
    return { kind: 'book', market, units, ts: msOf(j.timestamp ?? j.tms) };
  }
  if (type !== 'ticker' && type !== 'trade') return null;
  const market = j.code ?? j.cd, price = num(j.trade_price ?? j.tp);
  if (typeof market !== 'string' || !/^KRW-[A-Z0-9]{1,15}$/.test(market) || !(price > 0)) return null;
  const ts = msOf(j.trade_timestamp ?? j.ttms) || msOf(j.timestamp ?? j.tms);
  const vol = num(j.trade_volume ?? j.tv), acc = num(j.acc_trade_volume ?? j.atv);
  const ab = String(j.ask_bid ?? j.ab ?? '').toUpperCase(); // 🌊 v204 체결 쪽 (BID = 시장가 매수)
  return { kind: 'tick', type, market, price, ts, vol: Number.isFinite(vol) ? vol : 0, acc: Number.isFinite(acc) ? acc : null, ...(ab === 'BID' || ab === 'ASK' ? { ab } : {}) };
}

// 구독 목록: 보유(늘) → BTC → 결재·대기 → 회의 후보, 합쳐 max 개 (보유가 더 많으면 보유는 다 넣음)
// 🎯 v226.24 고침: 구독 상한 = 30 + (유진 감시 코인 − 10 · 0~5) → 데스크 코인이 늘어도 다른 자리(회의 후보·🌒 후보 그림자)는 예전 10개 때와 같음
export const rtMax = (deskN = 0) => RT.maxCodes + Math.max(0, Math.min(RT.deskX, Math.floor(+deskN || 0) - RT.deskBase));
export function rtCodes({ held = [], pending = [], cands = [], btc = true } = {}, max = RT.maxCodes) {
  const ok = m => typeof m === 'string' && /^KRW-[A-Z0-9]{1,15}$/.test(m);
  const out = [...new Set(held.filter(ok))];
  for (const m of [...(btc ? ['KRW-BTC'] : []), ...pending, ...cands]) { if (out.length >= max) break; if (ok(m) && !out.includes(m)) out.push(m); }
  return out;
}
export function subMsg(codes, { format = RT.format, trade = RT.trade, ticket, book = false } = {}) {
  const t = ticket || (globalThis.crypto?.randomUUID?.() ?? `pt-${Math.random().toString(36).slice(2, 12)}`);
  return JSON.stringify([{ ticket: t }, { type: 'ticker', codes }, ...(trade ? [{ type: 'trade', codes }] : []), ...(book ? [{ type: 'orderbook', codes: codes.slice(0, RT.bookMax) }] : []), { format }]); // 📖 v200 호가도 (엔진이 onBook 을 줄 때)
}

// 실시간 5분봉 (한국 시각 5분 단위): push 가 경계를 넘으면 닫힌 봉 · flush(now) 는 경계 + 1.5초 지나면 닫힌 봉
export const barKey = ts => Math.floor((ts + RT.kstMs) / RT.barMs);
export const barStart = k => k * RT.barMs - RT.kstMs;
export const LB_PART_MS = 5e3; // 처음 본 코인의 첫 체결이 봉 시작 뒤 이만큼 넘게 지나 왔으면 그 봉은 일부만 본 것
export class LiveBars {
  constructor() { this.cur = {}; this.done = {}; }
  push(m, px, ts, ep = 0, since = 0) { // since: 이 코인을 받기 시작한 시각 (연결된 시각·구독한 시각 중 늦은 것)
    const k = barKey(ts);
    if (this.done[m] != null && k <= this.done[m]) return null; // 이미 닫은 봉의 늦은 체결: 봉에는 안 씀
    const c = this.cur[m];
    if (c && k < c.k) return null; // 순서가 바뀐 옛 체결
    let closed = null;
    if (c && k > c.k) { closed = this.close(m); }
    const b = this.cur[m];
    if (!b) this.cur[m] = { m, k, t0: barStart(k), o: px, h: px, l: px, c: px, n: 1, ep, at: ts, ...((since > 0 ? since - barStart(k) > LB_PART_MS : !c && this.done[m] == null && ts - barStart(k) > LB_PART_MS) ? { part: 1 } : {}) }; // 🩹 받기 시작한 시각을 알면 그것만 봄 (봉 전부터 받았는데 첫 체결이 늦은 한산한 코인은 온전한 봉) // 🩹 v226.15 처음 본 코인의 첫 봉이 봉 중간부터면 '일부만 본 봉' (닫혀도 안 내보냄)
    else { b.h = Math.max(b.h, px); b.l = Math.min(b.l, px); b.c = px; b.n++; b.at = ts; if (b.ep !== ep) b.ep = -1; } // 연결이 바뀐 봉은 끊김 있음 표시
    return closed;
  }
  close(m) { const b = this.cur[m]; if (!b) return null; delete this.cur[m]; this.done[m] = b.k; return b; }
  flush(now) { const out = []; for (const m of Object.keys(this.cur)) if (now >= barStart(this.cur[m].k + 1) + RT.barGraceMs) out.push(this.close(m)); return out; }
  drop(m) { delete this.cur[m]; delete this.done[m]; }
}

export class Realtime {
  constructor({ onTick = () => {}, onBar = () => {}, onError = () => {}, onBook = null, WS = globalThis.WebSocket, now = () => Date.now(), rand = Math.random, timers = true } = {}) {
    Object.assign(this, { onTick, onBar, onError, onBook, WS, now, rand });
    this.on = false; this.codes = []; this.subd = []; this.subSince = {}; this.pend = null; this.ws = null; this.open = false;
    this.tries = 0; this.retryAt = 0; this.offUntil = 0; this.fails = []; this.epoch = 0;
    this.lastMsg = 0; this.lastTick = 0; this.lastPing = 0; this.openAt = 0; this.upAt = 0; this.last = {}; this.bars = new LiveBars();
    this.stats = { upMs: 0, drops: 0, lat: 0, latN: 0, ticks: 0, errs: 0, offs: 0, since: 0 };
    this.useTimers = timers; this.iv = null; this.why = ''; this.skew = null;
  }
  get ok() { return typeof this.WS === 'function'; }
  // 켜기 · 끄기
  start() { if (this.on) return; this.on = true; this.stats.since ||= this.now(); if (this.useTimers && !this.iv) this.iv = setInterval(() => this.check(), RT.checkMs); }
  stop(why = '') { if (this.open) this.stats.upMs += Math.max(0, this.now() - this.upAt); this.on = false; this.why = why; this.drop(); this.codes = []; this.subd = []; this.subSince = {}; this.pend = null; this.retryAt = 0; if (this.iv) { clearInterval(this.iv); this.iv = null; } }
  disabled(now = this.now()) { return this.offUntil > now; }
  // 구독 목록: 처음엔 바로 연결 · 그 뒤 바뀌면 2초 모아서
  want(codes, now = this.now()) {
    try {
      const ms = [...new Set(codes || [])].sort();
      const same = a => a.length === ms.length && a.every((x, i) => x === ms[i]);
      if (same(this.codes)) { this.pend = null; if (!this.ws && !this.retryAt && ms.length) this.connect(now); return false; }
      if (this.pend && same(this.pend.codes)) return false;
      if (!this.codes.length && !this.ws) { this.codes = ms; this.pend = null; this.connect(now); return true; }
      this.pend = { codes: ms, at: now + RT.debounceMs };
      return true;
    } catch (e) { this.fail(`구독 목록 오류: ${e?.message || e}`, now); return false; }
  }
  exNow(now = this.now()) { return now - (Number.isFinite(this.skew) ? this.skew : 0); }
  fresh(m, now = this.now()) { return !!this.open && now - (this.last[m] || 0) <= RT.freshMs; }
  healthy(now = this.now()) { return !!this.open && !!this.got && now - this.lastTick <= RT.freshMs; } // 🩹 v226.15 PING 답(status UP)만 와선 '살아 있음' 아님 → 시세(tick) 기준
  // 연결
  connect(now = this.now()) {
    if (!this.on || !this.ok || this.disabled(now) || this.ws || !this.codes.length) return false;
    let ws;
    try { ws = new this.WS(RT.url); } catch (e) { this.fail(`연결 못 만듦: ${e?.message || e}`, now); this.retry(now); return false; }
    this.ws = ws; this.open = false; this.openAt = now; this.epoch++; this.retryAt = 0;
    const ep = this.epoch;
    try { ws.binaryType = 'arraybuffer'; } catch { /* 일부 환경 */ }
    ws.onopen = () => this.wrap(() => {
      if (this.ws !== ws) return;
      const t = this.now(); this.open = true; this.got = false; this.upAt = t; this.lastMsg = t; this.lastTick = t; this.lastPing = t;
      this.send(subMsg(this.codes, { book: !!this.onBook })); this.subd = this.codes.slice();
      this.subSince = Object.fromEntries(this.codes.map(m => [m, t])); // 🔧 v209 다시 연결 → 코인마다 받기 시작한 시각 새로 (🌊 체결 강도는 이 뒤 기록만)
    });
    ws.onmessage = ev => {
      if (this.ws !== ws) return;
      let p;
      try { p = decodeData(ev?.data); } catch (e) { this.fail(`메시지 읽기 오류: ${e?.message || e}`); return; }
      Promise.resolve(p).then(t => { if (this.ws === ws && t != null) this.handle(t, this.now(), ep); }, e => this.fail(`메시지 읽기 오류: ${e?.message || e}`));
    };
    ws.onclose = () => this.wrap(() => { if (this.ws !== ws) return; this.lost('끊김'); });
    ws.onerror = () => { try { ws.close(); } catch { /* 이미 닫힘 */ } };
    return true;
  }
  send(t) { try { this.ws?.send(t); return true; } catch (e) { this.fail(`보내기 오류: ${e?.message || e}`); return false; } }
  // 연결 잃음 → 실패로 셈 · 다시 연결 예약
  lost(why, now = this.now()) {
    const was = this.open;
    if (was) { this.stats.drops++; this.stats.upMs += Math.max(0, now - this.upAt); }
    this.drop();
    this.fail(why, now);
    this.retry(now);
  }
  drop() {
    const ws = this.ws; this.ws = null;
    this.open = false; // 연결 시간은 부른 쪽이 셈

    if (ws) { ws.onclose = null; ws.onmessage = null; ws.onopen = null; try { ws.close(); } catch { /* 이미 닫힘 */ } }
  }
  retry(now = this.now()) {
    if (!this.on || this.disabled(now) || this.ws || !this.codes.length) return;
    this.retryAt = now + backoffMs(this.tries++, this.rand());
  }
  // 실패 기록: 5분 안에 5번 → 10분 끔
  fail(why, now = this.now()) {
    try {
      this.stats.errs++; this.why = String(why || '').slice(0, 60);
      this.fails = this.fails.filter(t => now - t < RT.failWinMs); this.fails.push(now);
      try { this.onError(`⚡ 실시간 시세: ${this.why}`); } catch { /* 기록 실패는 무시 */ }
      if (this.fails.length >= RT.failMax && !this.disabled(now)) {
        this.offUntil = now + RT.offMs; this.fails = []; this.stats.offs++;
        if (this.open) { this.stats.drops++; this.stats.upMs += Math.max(0, now - this.upAt); }
        this.drop(); this.retryAt = 0; this.tries = 0;
        try { this.onError(`⚡ 실시간 시세: 5분 안에 ${RT.failMax}번 실패 → 10분 끔 (조회로 지킴)`); } catch { /* 무시 */ }
      }
    } catch { /* 실패 기록이 또 실패해도 앱은 그대로 */ }
  }
  wrap(f) { try { return f(); } catch (e) { this.fail(`처리 오류: ${e?.message || e}`); return undefined; } }
  // 메시지 한 줄
  handle(text, now = this.now(), ep = this.epoch) {
    return this.wrap(() => {
      const x = parseMsg(text);
      if (x?.kind !== 'book') { this.lastMsg = now; this.got = true; } // 🔧 v200 검사: 호가만 와선 '살아 있음'이 아님 (시세가 끊기면 20초 낡음이 다시 붙임)
      if (!x) return null;
      if (x.kind === 'error') { this.why = `빗썸 오류 답: ${x.msg}`.slice(0, 60); try { this.onError(`⚡ 실시간 시세: ${this.why}`); } catch { /* 기록만 */ } return null; } // 실패로는 안 셈 (PING 답 모양이 달라도 꺼지지 않게 · 시세가 안 오면 20초 낡음이 다시 붙임)
      if (x.kind === 'book') { try { this.onBook?.({ market: x.market, units: x.units, ts: x.ts, at: now }); } catch (e) { this.fail(`호가 처리 오류: ${e?.message || e}`, now); } return null; } // 📖 v200 (가격·신선함·5분봉엔 안 씀)
      if (x.kind !== 'tick') return null;
      this.lastTick = now;
      this.tries = 0;
      this.stats.ticks++;
      const ts = x.ts && Math.abs(now - x.ts) <= 60e3 ? x.ts : now; // 시계가 크게 다르면 받은 시각
      if (x.ts && Math.abs(now - x.ts) <= 60e3) { this.skew = this.skew == null ? now - x.ts : this.skew + RT.skewK * (now - x.ts - this.skew); } // 🔧 v197 검사: 폰 시계 차이 (지연 포함)
      if (x.ts && now >= x.ts && now - x.ts <= 60e3) { this.stats.lat += now - x.ts; this.stats.latN++; }
      const tick = { market: x.market, price: x.price, ts, at: now, src: 'ws', ...(x.vol > 0 ? { vol: x.vol } : {}), ...(x.ab ? { ab: x.ab } : {}) }; // 🌊 v204 체결량·쪽
      // 🔧 v197 검사: 엔진이 먼저 봄 → 튄 체결(false)은 가격·신선함·5분봉 어디에도 안 씀
      let ok;
      try { ok = this.onTick(tick); } catch (e) { this.fail(`시세 처리 오류: ${e?.message || e}`, now); }
      if (ok === false) return null;
      this.last[x.market] = now;
      const closed = this.bars.push(x.market, x.price, ts, ep, Math.max(this.upAt || 0, this.subSince?.[x.market] || 0) - (Number.isFinite(this.skew) ? this.skew : 0)); // 받기 시작한 시각 (거래소 시각으로)
      if (closed) this.emitBar(closed, now);
      return tick;
    });
  }
  // 닫힌 봉: 같은 연결이 봉 끝까지 살아 있었을 때만 (끊겼던 봉은 조회 방식에 맡김)
  emitBar(b, now = this.now()) {
    if (!b || b.part || b.ep !== this.epoch || !this.healthy(now)) return false; // 🩹 v226.15 중간부터 본 첫 봉은 안 냄 (꼬리·저가 통계가 틀리지 않게)
    try { this.onBar({ ...b, src: 'ws' }); return true; } catch (e) { this.fail(`봉 처리 오류: ${e?.message || e}`, now); return false; }
  }
  // 감시 시계 (1초마다): 다시 켜기 · 연결 시간 초과 · 낡음 · PING · 모은 구독 · 봉 마감
  check(now = this.now()) {
    return this.wrap(() => {
      if (!this.on) return 'off';
      if (this.offUntil && !this.disabled(now)) { this.offUntil = 0; this.tries = 0; this.connect(now); }
      if (this.disabled(now)) return 'disabled';
      if (this.pend && now >= this.pend.at) {
        this.codes = this.pend.codes; this.pend = null;
        for (const m of Object.keys(this.last)) if (!this.codes.includes(m)) { delete this.last[m]; this.bars.drop(m); }
        if (!this.codes.length) { if (this.open) { this.stats.upMs += Math.max(0, now - this.upAt); } this.drop(); this.retryAt = 0; }
        else if (this.open) { const was = new Set(this.subd); this.send(subMsg(this.codes, { book: !!this.onBook })); this.subd = this.codes.slice(); const ss = (this.subSince ||= {}); for (const m of Object.keys(ss)) if (!this.codes.includes(m)) delete ss[m]; for (const m of this.codes) if (!was.has(m) || !(ss[m] > 0)) ss[m] = now; } // 🔧 v209 새로 받는 코인은 지금부터
        else if (!this.ws && !this.retryAt) this.connect(now); // 🔧 v197 검사: 다시 연결 기다림 중이면 그 시각을 지킴
      }
      if (!this.ws && this.retryAt && now >= this.retryAt) this.connect(now);
      if (this.ws && !this.open && now - this.openAt > RT.connectMs) { this.lost('연결 시간 초과', now); return 'timeout'; }
      if (this.open && now - this.lastMsg > RT.staleMs) { this.lost(`${Math.round(RT.staleMs / 1e3)}초 동안 메시지 없음`, now); return 'stale'; }
      if (this.open && this.subd?.includes?.('KRW-BTC') && now - Math.max(this.lastTick, this.upAt) > RT.staleMs) { this.lost(`${Math.round(RT.staleMs / 1e3)}초 동안 시세 없음 (PING 답만)`, now); return 'stale'; } // 🩹 v226.15 비트코인을 받는데 시세가 20초 없음 = 구독이 끊김 (PING 답만 와도 다시 연결)
      if (this.open && now - this.lastPing >= RT.pingMs) { this.lastPing = now; this.send('PING'); }
      for (const b of this.bars.flush(this.exNow(now))) this.emitBar(b, now); // 🔧 v197 검사: 봉 마감은 거래소 시각으로 (폰 시계가 빨라도 일찍 닫지 않음)
      return this.open ? 'open' : this.ws ? 'connecting' : 'wait';
    });
  }
  // 화면을 다시 봄 (아이폰은 뒤로 가면 멈춤): 건강하지 않으면 바로 다시 연결 (기다림 없이)
  onVisible(now = this.now()) {
    return this.wrap(() => {
      if (!this.on || this.disabled(now) || this.healthy(now)) return false;
      if (this.open) { this.stats.drops++; this.stats.upMs += Math.max(0, now - this.upAt); }
      this.drop(); this.tries = 0; this.retryAt = 0;
      return this.connect(now);
    });
  }
  state(now = this.now()) { return !this.on || !this.ok || this.disabled(now) || !this.codes.length ? 'off' : this.healthy(now) ? 'live' : 'retry'; }
  // 🔌 불빛 · 📋 현황판에 쓸 모양
  view(now = this.now()) {
    const st = this.state(now), lt = Math.max(0, ...Object.values(this.last));
    const up = this.stats.upMs + (this.open ? Math.max(0, now - this.upAt) : 0);
    return { st, age: lt ? Math.max(0, now - lt) : null, codes: this.codes.length, off: this.disabled(now) ? this.offUntil : 0, why: this.why, on: this.on, ok: this.ok,
      upMs: up, drops: this.stats.drops, latMs: this.stats.latN ? Math.round(this.stats.lat / this.stats.latN) : null, ticks: this.stats.ticks, errs: this.stats.errs, offs: this.stats.offs };
  }
}

// ── 화면 (요청 0) ───────────────────────────────────────────────
const secWord = ms => (ms == null ? '—' : ms < 1e3 ? '방금' : ms < 60e3 ? `${Math.round(ms / 1e3)}초` : `${Math.round(ms / 60e3)}분`);
const durWord = ms => (ms < 60e3 ? `${Math.round(ms / 1e3)}초` : ms < 3600e3 ? `${Math.round(ms / 60e3)}분` : `${(ms / 3600e3).toFixed(1)}시간`);
// 🔌 불빛 한 줄 { c, t } · v 없으면(근무 전) 꺼짐
export function rtLight(v, cfg = {}, now = Date.now()) {
  if (!rtWanted(cfg)) return { c: 'off', t: '꺼짐 (설정)' };
  if (!v || !v.on) return { c: 'off', t: '꺼짐 (근무 시작 전)' };
  if (!v.ok) return { c: 'off', t: '꺼짐 (이 브라우저는 웹소켓 없음 · 조회로 지킴)' };
  if (v.off) return { c: 'off', t: `쉬는 중 (실패 많음 · ${Math.max(1, Math.ceil((v.off - now) / 60e3))}분 뒤 다시 · 조회로 지킴)` };
  if (v.st === 'off') return { c: 'off', t: '꺼짐 (지켜볼 코인 없음)' };
  if (v.st === 'live') return { c: 'ok', t: `실시간 · 마지막 체결 ${secWord(v.age)}${v.age != null && v.age >= 1e3 ? ' 전' : ''} · ${v.codes}개 코인` };
  return { c: 'warn', t: `다시 연결 중${v.why ? ` (${v.why})` : ''} · 그동안 조회로 지킴` };
}
export const RT_DOT = { ok: '🟢', warn: '🟡', off: '⚪' };
// 🔌 칩 꼬리: ⚡🟢3초
export function rtChip(v, cfg = {}, now = Date.now()) {
  const l = rtLight(v, cfg, now);
  return `⚡${RT_DOT[l.c] || '⚪'}${l.c === 'ok' && v?.age != null ? secWord(v.age).replace('방금', '0초') : ''}`;
}
// 📋 장치 현황판 한 줄
export function rtBoardText(v, cfg = {}, cnt = {}, now = Date.now()) {
  const l = rtLight(v, cfg, now);
  return `⚡ 실시간 시세: ${l.t} · 연결 ${durWord(v?.upMs || 0)} · 끊김 ${v?.drops || 0}번 · 평균 지연 ${v?.latMs == null ? '—' : `${(v.latMs / 1e3).toFixed(2)}초`} · 실시간으로 처리한 손절 ${cnt.stop || 0}번 · 익절 ${cnt.take || 0}번${v?.offs ? ` · 자동으로 끈 횟수 ${v.offs}` : ''}`;
}
