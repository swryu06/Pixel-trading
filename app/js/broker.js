// 주문 실행: dry(가상) / live(빗썸 실제 주문)
import { fmtVol } from './bithumb.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));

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

  async _waitFill(uuid) {
    let o;
    for (let i = 0; i < 12; i++) {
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
    const o = await this.api.buyMarketKRW(market, krw);
    const f = await this._waitFill(o.uuid);
    if (!f.vol) throw new Error(`매수가 체결되지 않았습니다 (상태 ${f.state})`);
    return { qty: f.vol, avg: f.funds / f.vol, cost: f.funds + f.fee, fee: f.fee, uuid: o.uuid };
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
