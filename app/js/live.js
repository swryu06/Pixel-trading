// ⚡ 실시간 시세 (빗썸 공개 웹소켓, 키 없음): 보유 코인 가격을 빗썸이 바로 밀어 줌 → 지훈이 몇 초 기다리지 않고 바로 반응
//  아이폰은 화면이 꺼지면 연결이 끊김 → 자동으로 다시 연결하고, 그동안은 1.5초 조회(빠른 감시)가 그대로 일함
export const LIVE = { url: 'wss://ws-api.bithumb.com/websocket/v1', retryMs: 3000, maxRetryMs: 60000, freshMs: 4000 };

// 메시지 하나 → { market, price } (빗썸 기본·짧은 형식 둘 다)
export function parseLive(text) {
  let j; try { j = JSON.parse(text); } catch { return null; }
  const market = j?.code ?? j?.cd, price = +(j?.trade_price ?? j?.tp);
  return typeof market === 'string' && market.startsWith('KRW-') && price > 0 ? { market, price } : null;
}

export class LivePrices {
  constructor({ onPrice, WS = globalThis.WebSocket, now = () => Date.now(), onBytes = null } = {}) {
    this.onPrice = onPrice || (() => {}); this.WS = WS; this.now = now; this.onBytes = onBytes; // 📶 v228 받은 크기 (보기만 폰 데이터 사용량)
    this.markets = []; this.ws = null; this.wait = LIVE.retryMs; this.timer = null; this.last = {}; this.stopped = false;
  }
  get ok() { return typeof this.WS === 'function'; }
  // 지켜볼 코인 목록이 바뀌면 다시 구독
  set(markets) {
    const ms = [...new Set(markets)].sort();
    if (ms.join() === this.markets.join() && (this.ws || this.timer || !ms.length)) return;
    this.markets = ms;
    this.drop();
    if (ms.length && this.ok && !this.stopped) this.open();
  }
  fresh(market) { return this.now() - (this.last[market] || 0) <= LIVE.freshMs; }
  open() {
    let ws;
    try { ws = new this.WS(LIVE.url); } catch { this.retry(); return; }
    this.ws = ws;
    try { ws.binaryType = 'arraybuffer'; } catch { /* 일부 환경 */ }
    ws.onopen = () => {
      this.wait = LIVE.retryMs;
      ws.send(JSON.stringify([{ ticket: `pt-${Math.random().toString(36).slice(2, 10)}` }, { type: 'ticker', codes: this.markets, isOnlyRealtime: true }, { format: 'DEFAULT' }]));
    };
    ws.onmessage = ev => {
      const d = ev.data;
      if (this.onBytes) { try { this.onBytes(typeof d === 'string' ? d.length : +d?.byteLength || +d?.size || 0); } catch { /* 세기만 */ } }
      const use = t => { const x = parseLive(t); if (x) { this.last[x.market] = this.now(); this.onPrice(x.market, x.price); } };
      if (typeof d === 'string') use(d);
      else if (d instanceof ArrayBuffer) use(new TextDecoder().decode(d));
      else if (d?.text) d.text().then(use, () => {});
    };
    ws.onclose = () => { if (this.ws === ws) { this.ws = null; this.retry(); } };
    ws.onerror = () => { try { ws.close(); } catch { /* 이미 닫힘 */ } };
  }
  retry() {
    if (this.stopped || !this.markets.length || this.timer) return;
    this.timer = setTimeout(() => { this.timer = null; if (!this.ws && this.markets.length) this.open(); }, this.wait);
    this.wait = Math.min(LIVE.maxRetryMs, this.wait * 2);
  }
  drop() {
    clearTimeout(this.timer); this.timer = null;
    const ws = this.ws; this.ws = null;
    if (ws) { ws.onclose = null; try { ws.close(); } catch { /* 이미 닫힘 */ } }
  }
  close() { this.stopped = true; this.markets = []; this.drop(); }
  resume() { this.stopped = false; }
}
