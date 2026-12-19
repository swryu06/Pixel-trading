// 주문 실행: dry(가상) / live(빗썸 실제 주문)
import { fmtVol } from './bithumb.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));
// 💱 지정가 먼저: 최우선 매도호가에 지정가로 걸고, 약 5초 안에 다 안 사지면 취소 → 남은 돈은 시장가 (실전만)
export const LIMIT_BUY = { tries: 5, minKRW: 5000 };

export class Broker {
  constructor(api, cfg) { this.api = api; this.cfg = cfg; }
  get live() { return this.cfg.mode === 'live'; }

  async cashKRW(st) {
    if (this.cfg.mode === 'hand') return this.cfg.capitalKRW + (st.day?.realized || 0) - st.positions.reduce((a, p) => a + p.cost, 0);
    if (!this.live) return st.cash ?? this.cfg.capitalKRW;
    const acc = await this.api.accounts();
    const krw = acc.find(a => a.currency === 'KRW');
    return krw ? +krw.balance : 0;
  }

  async _waitFill(uuid, tries = 12) {
    let o;
    for (let i = 0; i < tries; i++) {
      await sleep(i < 3 ? 700 : 1500);
      try { o = await this.api.order(uuid); } catch { continue; } // 조회 실패는 다시 시도
      if (o.state === 'done' || o.state === 'cancel') break;
    }
    // 오래 걸리면 남은 주문은 취소하고, 체결된 만큼만 기록 (빗썸에 몰래 남는 주문 방지)
    if (!o || (o.state !== 'done' && o.state !== 'cancel')) {
      try { await this.api.cancel(uuid); } catch { /* 이미 끝났을 수 있음 */ }
      await sleep(1000);
      o = await this.api.order(uuid);
    }
    const trades = o.trades || [];
    const vol = trades.reduce((s, t) => s + +t.volume, 0) || +o.executed_volume || 0;
    const funds = trades.reduce((s, t) => s + +t.funds, 0) || (vol * +(o.price || 0));
    return { vol, funds, fee: +(o.paid_fee || 0), state: o.state };
  }

  // 시장가 매수 (원화 금액)
  async buy(st, market, krw, price) {
    if (!this.live) {
      const fill = price * (1 + this.cfg.slippagePct / 100);
      const qty = krw * (1 - this.cfg.feePct / 100) / fill;
      st.cash = (st.cash ?? this.cfg.capitalKRW) - krw;
      return { qty, avg: fill, cost: krw, fee: krw * this.cfg.feePct / 100 };
    }
    if (this.cfg.limitBuy !== false && this.api.buyLimit) {
      const r = await this._limitFirst(market, krw);
      if (r) return r;
    }
    return this._marketBuy(market, krw);
  }
  async _marketBuy(market, krw) {
    const o = await this.api.buyMarketKRW(market, krw);
    const f = await this._waitFill(o.uuid);
    if (!f.vol) throw new Error(`매수가 체결되지 않았습니다 (상태 ${f.state})`);
    return { qty: f.vol, avg: f.funds / f.vol, cost: f.funds + f.fee, fee: f.fee, uuid: o.uuid };
  }
  // 지정가 먼저 시도. 주문을 못 걸면 null (→ 평소처럼 시장가). 걸린 뒤엔 체결된 만큼 + 나머지 시장가를 합쳐 돌려줌
  async _limitFirst(market, krw) {
    let o, ask;
    try {
      const [ob] = await this.api.orderbook(market);
      ask = +ob?.orderbook_units?.[0]?.ask_price;
      if (!(ask > 0)) return null;
      const vol = Math.floor(krw / (1 + this.cfg.feePct / 100) / ask * 1e8) / 1e8;
      if (!(vol * ask >= LIMIT_BUY.minKRW)) return null;
      o = await this.api.buyLimit(market, ask, vol);
      if (!o?.uuid) return null;
    } catch { return null; }
    // 여기부터는 주문이 걸린 상태: 실패해도 시장가로 또 사지 않음 (두 번 사는 것 방지)
    const f = await this._waitFill(o.uuid, LIMIT_BUY.tries);
    const a = { qty: f.vol, funds: f.funds, fee: f.fee, cost: f.vol ? f.funds + f.fee : 0 };
    const rest = Math.floor(krw - a.cost);
    let b = null;
    if (rest >= LIMIT_BUY.minKRW) {
      try { const m = await this._marketBuy(market, rest); b = { qty: m.qty, funds: m.avg * m.qty, fee: m.fee, cost: m.cost, uuid: m.uuid }; }
      catch (e) { if (!a.qty) throw e; }
    }
    const qty = a.qty + (b?.qty || 0);
    if (!qty) throw new Error(`매수가 체결되지 않았습니다 (상태 ${f.state})`);
    const funds = a.funds + (b?.funds || 0), fee = a.fee + (b?.fee || 0);
    return { qty, avg: funds / qty, cost: a.cost + (b?.cost || 0), fee, uuid: a.qty ? o.uuid : b.uuid, limit: { price: ask, qty: a.qty, share: +(a.qty / qty).toFixed(2) } };
  }

  // 시장가 매도 (가진 만큼만). 포지션을 산 모드(가상/실전) 기준으로 팝니다.
  async sell(st, pos, price) {
    if ((pos.mode || this.cfg.mode) !== 'live') {
      const fill = price * (1 - this.cfg.slippagePct / 100);
      const gross = pos.qty * fill; const fee = gross * this.cfg.feePct / 100;
      st.cash = (st.cash ?? this.cfg.capitalKRW) + gross - fee;
      return { proceeds: gross - fee, avg: fill, fee, qty: pos.qty };
    }
    const acc = await this.api.accounts();
    const have = +(acc.find(a => a.currency === pos.market.slice(4))?.balance || 0);
    const qty = Math.min(pos.qty, have);
    if (!(qty > 0)) return { proceeds: 0, avg: price, fee: 0, qty: 0, gone: true }; // 앱 밖에서 이미 판 경우
    if (qty * price < 5000) return { proceeds: 0, avg: price, fee: 0, qty: 0, gone: true, dust: true }; // 빗썸 최소 주문 미만 찌꺼기
    const o = await this.api.sellMarket(pos.market, fmtVol(qty));
    const f = await this._waitFill(o.uuid);
    return { proceeds: f.funds - f.fee, avg: f.vol ? f.funds / f.vol : price, fee: f.fee, qty: f.vol, uuid: o.uuid };
  }
}

// 🔧 실제 주문 테스트: 빗썸에서 krw 원어치를 시장가로 사고 몇 초 뒤 전량 팝니다 (앱 기록·한도와 무관).
// 키·전달 서버·주문 권한·체결 조회가 실제로 되는지 확인하는 용도. 비용은 수수료와 호가 차이 (보통 수십 원).
export async function orderTest(api, { market = 'KRW-XRP', krw = 6000, wait = sleep, log = () => {} } = {}) {
  const acc = await api.accounts();
  const cash = +(acc.find(a => a.currency === 'KRW')?.balance || 0);
  if (cash < krw) throw new Error(`원화 잔고 ${Math.floor(cash).toLocaleString()}원이 ${krw.toLocaleString()}원보다 적습니다`);
  const before = +(acc.find(a => a.currency === market.slice(4))?.balance || 0);
  const b = new Broker(api, { mode: 'live' });
  log(`① ${market.slice(4)} ${krw.toLocaleString()}원 시장가 매수 주문…`);
  const buy = await b.buy({}, market, krw, 0);
  log(`② 체결: ${buy.qty} 개, 평균 ${Math.round(buy.avg).toLocaleString()}원`);
  await wait(2000);
  log('③ 같은 양 시장가 매도 주문…');
  let sell;
  try { sell = await b.sell({}, { market, qty: buy.qty, mode: 'live' }, buy.avg); }
  catch (e) { throw new Error(`매수는 됐지만 매도에 실패했습니다 (${e.message}). 빗썸 앱에서 ${market.slice(4)}를 직접 팔아 주세요.`); }
  if (!(sell.qty > 0)) throw new Error(`매수는 됐지만 매도가 체결되지 않았습니다. 빗썸 앱에서 ${market.slice(4)} 잔고를 확인해 주세요.`);
  return { market, buy, sell, pnl: Math.round(sell.proceeds - buy.cost), before };
}
