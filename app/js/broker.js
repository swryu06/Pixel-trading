// 주문 실행: dry(가상) / live(빗썸 실제 주문)
import { fmtVol } from './bithumb.js';
import { bookNow } from './book.js'; // 📖🔬 v200 보낼 때 1호가
import { XL } from './risk.js'; // 💸 v211B 실전 스위치
import { limitSellFlow, LS_WHY } from './exitx.js'; // 💸 v211B 지정가 먼저 매도
import { EP, bookOf, buyLine, sellLine, exNote, pickBuy as pickBuy0 } from './execpick.js'; // 🧑‍💼🛡 v228.13 주문 방식 고르기
import { tickOf } from './wall.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));
// 💱 지정가 먼저: 최우선 매도호가에 지정가로 걸고, 약 5초 안에 다 안 사지면 취소 → 남은 돈은 시장가 (실전만)
export const LIMIT_BUY = { tries: 5, minKRW: 5000 };
// 🔧 v199 찌꺼기 매수 막기: 조금만 사진 양이 이보다 작으면(빗썸 최소 매도 5천 원 + 여유) 못 팔고 남으니, 값이 움직였어도 이만큼까지 마저 삼
export const BUY_DUST = { minKRW: 6000, topKRW: 7000 };
// 💱 v173 매수호가 대기 T초 → _waitFill 조회 횟수 (0.7초 ×3 뒤 1.5초씩 → T초 남짓)
export const MAKER_CANCEL = { tries: 3, ms: 1000 };
export const makerTries = T => 3 + Math.ceil(Math.max(0, T - 2.1) / 1.5);
// 💾 결과를 모르는 주문: 연결 끊김·5xx·전달 서버 오류는 빗썸이 받았는지 알 수 없음 → 다시 주문하지 않고 잔고로 맞춤.
//  4xx 거절(잔고 부족 등)·키 없음·전달 서버 비밀번호 거절은 확실히 안 된 것 (예전처럼)
//  oldMs: 이보다 오래됐거나 앱이 다시 켜진 뒤 찾은 기록은 잔고 차이를 믿지 않음 (그사이 대표님이 거래했을 수 있음) → 빗썸 주문 목록으로 앱 주문 확인
export const RECON = { dustKRW: 1000, krwTol: 0.03, alertKRW: 5000, alertMin: 60, tradedH: 24, checkMs: 60e3, oldMs: 5 * 60e3 };
export const unknownErr = e => !(e?.kind === 'nokey' || e?.kind === 'relay' || (e?.status >= 400 && e?.status < 500));
// 🐞 v226.14 _waitFill 결과가 끝(done·cancel)으로 확인됐는지 (confirmed 가 없으면 상태로)
const fin = f => f?.confirmed === true || (f?.confirmed !== false && (f?.state === 'done' || f?.state === 'cancel'));
const unk = e => Object.assign(e instanceof Error ? e : new Error(String(e)), { unknown: true });
// 🔧 v199 확실히 하나도 안 사짐 (보내기 전 거절 · 0개 체결 · 확인해 보니 안 사짐) → 엔진이 오늘 매수 횟수를 돌려줌 · 결과를 모르는 오류엔 안 붙음
export const noFill = e => { try { return Object.assign(e instanceof Error ? e : new Error(String(e)), { nofill: true }); } catch { return e; } };
// 🔧 v222 주문 직전에 막힘 (nofill · bookSkip) · 🔧 v225 검사: 단계별 매수에서 하나도 안 샀으면 '안 사진 신호'로도 셈 (makerMiss · why)
const lastErr = (market, why) => noFill(Object.assign(new Error(`${market.slice(4)} 주문 직전 다시 보니 안 삼: ${why}`), { bookSkip: true, lastNo: true }));
const lastMiss = e => { const w = `주문 직전 안 삼: ${String(e?.message || e).replace(/^.*?안 삼: /, '')}`; return noFill(Object.assign(new Error(`🎯 단계별 매수에 안 사져서 사지 않았어요 (${w})`), { makerMiss: true, why: w, bookSkip: true, lastNo: true })); };
const bal = (acc, cur) => +((acc || []).find(a => a.currency === cur)?.balance || 0);
const FLIGHT = new Set(); // 지금 보내는 중인 주문 기록 (앱이 다시 켜지면 비어 있음 → 남은 기록은 결과를 모르는 주문)
let SEQ = 0; // 주문 기록 번호 (잔고 비교 중 주문이 오갔는지 확인)
const SESSION = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`; // 이번에 앱을 켠 표시 (다른 표시의 기록 = 앱이 다시 켜진 뒤 찾은 것)
export const isOldIntent = (it, now = Date.now()) => it.sess !== SESSION || now - it.at > RECON.oldMs;
// 앱이 건 지정가들 (💱 v173 매수호가 대기 + 매도호가 지정가 · 예전 기록은 limit 하나)
export const limsOf = it => (Array.isArray(it?.lims) && it.lims.length ? it.lims : it?.limit ? [it.limit] : []);
const limHit = (o, l) => Math.abs(+o.price - l.price) < 1e-9 && Math.abs(+o.volume - l.vol) < 1e-8;
const addLim = (it, l) => { it.limit = l; it.lims = [...limsOf(it).filter(x => !(x.price === l.price && x.vol === l.vol)), l]; };
// 체결 조회 결과 → { vol, funds, fee } (체결 목록이 없으면 체결량 × 가격)
const fillOf = (o, ref = 0) => {
  const trades = o?.trades || [], vol = trades.reduce((s, t) => s + +t.volume, 0) || +o?.executed_volume || 0;
  return { vol, funds: trades.reduce((s, t) => s + +t.funds, 0) || +o?.executed_funds || vol * (o?.ord_type === 'limit' && +o.price > 0 ? +o.price : ref), fee: +(o?.paid_fee || 0) };
};

// 🔧 v222 결과를 모르는 매수를 잔고로 맞출 때 보유를 다시 만들 정보 (길 · 표시 · 길이 붙인 매도 규칙) · JSON 으로 남길 수 있는 것만
export function intentX(plan = {}) {
  const o = {};
  if (typeof plan.via === 'string' && plan.via) o.via = plan.via;
  if (typeof plan.tag === 'string' && plan.tag) o.tag = plan.tag;
  if (plan.x && typeof plan.x === 'object' && !Array.isArray(plan.x)) { try { const x = JSON.parse(JSON.stringify(plan.x)); if (x && typeof x === 'object') o.x = x; } catch { /* 못 남기면 기본 규칙 */ } }
  return o;
}

export class Broker {
  // book: { state: () => st, save: () => {} } 엔진의 현재 상태에 주문 기록을 남김 (설정 저장으로 상태가 바뀌어도)
  constructor(api, cfg, book = null) { this.api = api; this.cfg = cfg; this.book = book; }
  get live() { return this.cfg.mode === 'live'; }
  _st(st) { return this.book?.state?.() || st; }
  _save() { this.book?.save?.(); }
  // 주문 보내기 전에 기록 (코인·원화 잔고 포함). 확인되면 지움
  _intent(st, it) {
    const s = this._st(st);
    it = { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, at: Date.now(), sess: SESSION, ...it };
    (s.orderIntents ||= []).push(it); FLIGHT.add(it.id); SEQ++;
    // 대표님이 원래 가진 양(앱이 추적하는 양 제외)을 기억: 처음 주문 때 잔고, 이후엔 더 적게 보이면 낮춤
    const tracked = (s.positions || []).filter(p => p.market === it.market && p.mode === 'live').reduce((a, p) => a + p.qty, 0);
    const own = it.coinBefore - tracked, b = (s.coinBase ||= {})[it.market];
    s.coinBase[it.market] = { base: b ? (own >= 0 ? Math.min(b.base, own) : b.base) : Math.max(0, own), at: it.at, alertAt: b?.alertAt || 0 };
    this._save();
    return it;
  }
  _done(st, it) {
    FLIGHT.delete(it.id);
    for (const s of new Set([this._st(st), st])) if (s?.orderIntents) s.orderIntents = s.orderIntents.filter(x => x.id !== it.id);
    this._save();
  }
  // 결과 확인 못 하고 남은 주문 기록 (보내는 중인 것은 빼고)
  leftover(st) { return (this._st(st).orderIntents || []).filter(x => !FLIGHT.has(x.id)); }
  busy() { return FLIGHT.size > 0; }
  seq() { return SEQ; }
  drop(st, it) { this._done(st, it); }

  async cashKRW(st) {
    if (this.cfg.mode === 'hand') return this.cfg.capitalKRW + (st.day?.realized || 0) - st.positions.reduce((a, p) => a + p.cost, 0);
    if (!this.live) return st.cash ?? this.cfg.capitalKRW;
    const acc = await this.api.accounts();
    const krw = acc.find(a => a.currency === 'KRW');
    return krw ? +krw.balance : 0;
  }

  //  🔧 v199 ref: 지정가 값 (체결 목록이 없을 때) · 체결량은 있는데 체결 금액을 모르면(시장가 주문은 o.price 가 금액이거나 없음) 결과 모름 → 잔고로 맞춤
  //   예전엔 체결량 × o.price 로 셈 → 시장가 매도는 0원으로 기록되어 −100% 손실 장부가 될 수 있었음
  async _waitFill(uuid, tries = 12, ref = 0) {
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
      try { o = await this.api.order(uuid); } catch (e) { throw unk(e); } // 체결 여부를 모름 → 잔고로 맞춤
    }
    const f = fillOf(o, ref);
    if (f.vol > 0 && !(f.funds > 0)) throw unk(new Error('체결 금액을 못 읽음'));
    // 🐞 v226.14 confirmed: 끝(done·cancel)이 확인됐는지 · false 면 주문이 아직 걸려 있을 수 있음 → 이어서 다른 주문을 내면 안 됨 (_waitDone)
    return { ...f, state: o.state, confirmed: o.state === 'done' || o.state === 'cancel' };
  }
  // 🐞 v226.14 걸린 지정가를 기다린 뒤 취소 확인까지: 확인 안 되면 취소·다시 읽기 몇 번 더 · 그래도 모르면 결과 모름 (기록 남김 → 잔고로 맞춤 · 남은 돈·양은 안 삼/안 팖)
  //  지정가를 기다린 뒤 다른 주문을 내는 길은 모두 이걸 거침 (지정가 먼저 · 매수호가 대기 · 단계별 매수)
  async _waitDone(uuid, tries, px) {
    let f = await this._waitFill(uuid, tries, px);
    for (let i = 0; i < MAKER_CANCEL.tries && !fin(f); i++) {
      try { await this.api.cancel(uuid); } catch { /* 이미 끝났을 수 있음 */ }
      await sleep(MAKER_CANCEL.ms);
      try { const x = await this.api.order(uuid), y = fillOf(x, px); f = { vol: y.vol, funds: y.funds, fee: y.fee, state: x.state, confirmed: x.state === 'done' || x.state === 'cancel' }; } catch { /* 다시 */ }
    }
    if (!fin(f)) throw unk(new Error(`지정가 주문 취소를 확인 못 했어요 (상태 ${f.state})`));
    return f;
  }
  // 💾 오래된 기록: 빗썸 주문 목록(체결·취소)에서 앱이 낸 주문만 찾아 체결 합계 (기록 직후 2분 안에 낸 같은 방향·같은 양/금액). 못 읽으면 throw
  async _ownFill(it, ref = 0) {
    const os = [];
    for (const state of ['done', 'cancel']) os.push(...((await this.api.orders({ market: it.market, state, limit: 100 })) || []));
    const s = { vol: 0, funds: 0, fee: 0 }, seen = new Set();
    for (const o of os) {
      const t = Date.parse(o.created_at);
      if (seen.has(o.uuid) || o.side !== it.side || !(t >= it.at - 5e3 && t <= it.at + 120e3 + (it.maker ? (+it.mkT || 60) * 1e3 + 60e3 : 0)) || !(+o.executed_volume > 0 || o.trades?.length)) continue;
      const mine = it.side === 'ask' ? Math.abs(+o.volume - it.qty) <= 1e-8 + it.qty * 1e-6
        : limsOf(it).length && o.ord_type === 'limit' ? limsOf(it).some(l => limHit(o, l))
        : o.ord_type === 'price' && +o.price <= it.krw + 1;
      if (!mine) continue;
      seen.add(o.uuid);
      const f = fillOf(await this.api.order(o.uuid).catch(() => o), ref || it.price);
      s.vol += f.vol; s.funds += f.funds; s.fee += f.fee;
    }
    return s;
  }

  // 시장가 매수 (원화 금액). plan: { posId, stopPct, targetPct, scalp, name } 결과를 모를 때 포지션을 만들 계획
  async buy(st, market, krw, price, plan = {}) {
    let ref = 0; // 📖 v200 호가가 넓으면 30초까지 기다림 · 안 좁혀지면 안 삼 (실패 아님: bookSkip) · 기다렸으면 그때 값이 결정 가격 (매도는 안 기다림)
    const px0 = price; // 🔧 v222 길이 정한 가격 (호가 관문을 기다린 뒤 움직임 비교)
    if (this.preBuy) { const g = await this.preBuy(market, krw, price, plan); if (typeof g === 'string' && g) throw noFill(Object.assign(new Error(g), { bookSkip: true })); /* 🔧 v200·v199 합침: 안 산 것 = nofill 도 (모든 매수 길이 하루 횟수를 돌려줌) */ if (g?.px > 0) price = ref = g.px; if (g?.krw > krw) krw = Math.floor(g.krw); /* 🧱 v210 증명된 벽 손절: 같은 손실 한도로 크기 ↑ (한 코인 한도·현금 안 · 손절은 사자마자 벽 아래로) */ }
    // 🔧 v222 기다린 뒤 값이 길의 한도보다 움직였으면 안 삼 (기본 ⚙ approvalMaxMovePct)
    { const mv = this._moved(px0, ref, plan); if (mv) throw noFill(Object.assign(new Error(mv), { bookSkip: true })); }
    await this._lastNo(market, plan); // 🔧 v222 주문 직전: 새 매수 멈춤 · 브레이커 · 하루 손실 · 오토 한도 다시
    if (!this.live) {
      if (plan.maker?.step && typeof plan.maker.paperFill === 'function') { const g = await this._paperStep(market, plan.maker, plan); price = g.px; const fill = price * (1 + this.cfg.slippagePct / 100), qty = krw * (1 - this.cfg.feePct / 100) / fill; st.cash = (st.cash ?? this.cfg.capitalKRW) - krw; return { qty, avg: fill, cost: krw, fee: krw * this.cfg.feePct / 100, mk: { T: plan.maker.T, skip: true, ent: g.ent, rp: g.rp }, ...(ref ? { ref } : {}) }; } // 🎯 v225 모의 단계별 매수
      else if (plan.maker?.skip && typeof plan.maker.paperFill === 'function') { let ok = false; try { ok = !!(await plan.maker.paperFill()); } catch { ok = false; } if (!ok) throw noFill(Object.assign(new Error(`매수호가 ${plan.maker.T}초 대기에 안 사져서 사지 않았어요`), { makerMiss: true })); } // 🔧 v212 검사: 모의 지정가도 매수호가 아래 체결이 찍혀야 사짐
      else if (this._exOn() && typeof this.paperBuy === 'function') { // 🧑‍💼 v228.13 모의도 같은 방식 (실시간 호가·시세가 신선할 때만 · 아니면 예전 바로 체결)
        const b0 = bookNow(market), pk = b0 ? await this._exPick(market, krw, price, plan, bookOf(b0)) : null;
        let g = null; if (pk && (pk.sty === 'lim' || pk.sty === 'split') && this.cfg.limitBuy !== false) { this.exWaitN = (this.exWaitN || 0) + 1; try { g = await this.paperBuy(market, krw, pk); } catch { g = null; } finally { this.exWaitN--; } } // 🐞 v228.16 exWaitN: 모의 지정가·나눠 사기 기다리는 중 (새로고침·새 앱 받기가 기다림)
        if (g) {
          this._exSay('ACE', buyLine(plan.name || market.slice(4), pk));
          if (g.miss) { this._exSay('ACE', `🧑‍💼 승우: ${plan.name || market.slice(4)} ${g.miss}`); exNote('buy', pk.sty, pk.ask, pk.ask, { skip: 1, m: market }); throw noFill(Object.assign(new Error(`🧑‍💼 ${g.miss} (모의)`), { bookSkip: true, exMiss: true, why: g.miss })); } // 🐞 v228.16 bookSkip: P2 매수호가 대기 말이 아님 (승우 방식에서 안 삼)
          const k = g.part > 0 && g.part < 1 ? g.part : 1, spend = Math.floor(krw * k), qty = spend * (1 - this.cfg.feePct / 100) / g.px;
          st.cash = (st.cash ?? this.cfg.capitalKRW) - spend;
          exNote('buy', pk.sty, pk.ask, g.px, { share: g.lq, skip: k < 1 ? 1 : 0, m: market });
          return { qty, avg: g.px, cost: spend, fee: spend * this.cfg.feePct / 100, ex: { sty: pk.sty, ask: pk.ask, bid: pk.bid, ...(pk.T ? { T: pk.T } : {}), share: g.lq || 0 }, ...(ref ? { ref } : {}) };
        }
      }
      const fill = price * (1 + this.cfg.slippagePct / 100);
      const qty = krw * (1 - this.cfg.feePct / 100) / fill;
      st.cash = (st.cash ?? this.cfg.capitalKRW) - krw;
      return { qty, avg: fill, cost: krw, fee: krw * this.cfg.feePct / 100, ...(ref ? { ref } : {}) };
    }
    // 같은 코인에 결과를 모르는(또는 보내는 중인) 주문이 있으면 사지 않음 (잔고로 맞출 때 섞이지 않게)
    if ((this._st(st).orderIntents || []).some(x => x.market === market)) throw noFill(new Error(`${market.slice(4)} 지난 주문 결과를 아직 확인 중이라 사지 않습니다`));
    let acc; try { acc = await this.api.accounts(); } catch (e) { throw noFill(e); } // 주문 전 잔고 (못 읽으면 사지 않음)
    await this._lastNo(market, plan); // 🔧 v222 잔고를 읽는 사이도 (보내기 바로 앞)
    const ob0 = bookNow(market); // 🔬 v200 보낼 때 1호가
    // 🧑‍💼 v228.13 코드 승우: 주문 방식 (빗썸 호가 1~3호가 · 못 고르면 예전 길) · 주문 기록 전에 고름
    let pk = null;
    if (this._exOn() && this.api.buyLimit && !(plan.maker && this.cfg.limitBuy !== false)) { const ob = await this._obRead(market); pk = ob ? await this._exPick(market, krw, price, plan, ob) : null; if (pk && !['mkt', 'lim', 'split'].includes(pk.sty)) pk = null; if (pk && pk.sty !== 'mkt' && this.cfg.limitBuy === false) pk = null; } // 🐞 v228.16 ⚙ 지정가 먼저 매수 끔 = 지정가·나눠 사기 안 씀 (바로 시장가)
    const it = this._intent(st, { side: 'bid', market, krw, price, posId: plan.posId || null, stopPct: plan.stopPct, targetPct: plan.targetPct, scalp: !!plan.scalp, name: plan.name || '', ...intentX(plan), coinBefore: bal(acc, market.slice(4)), krwBefore: bal(acc, 'KRW') });
    try {
      let r = null;
      const seen = {}; // 📏 측정용: 지정가 걸 때 읽은 1호가 (조회 추가 없음)
      if (pk) r = await this._exBuy(market, krw, it, seen, pk, plan); // 🧑‍💼 v228.13
      else if (plan.maker?.step && this.cfg.limitBuy !== false && this.api.buyLimit) r = await this._stepBuy(market, krw, it, seen, plan.maker, plan); // 🎯 v225 유진 단계별 매수
      else if (plan.maker && this.cfg.limitBuy !== false && this.api.buyLimit) r = await this._makerBuy(market, krw, it, seen, plan.maker, px0, plan); // 💱 v173 매수호가 대기 (증명된 보통 회의 매수만)
      else if (this.cfg.limitBuy !== false && this.api.buyLimit) r = await this._limitFirst(market, krw, it, seen, plan);
      r ||= await this._marketBuy(market, krw);
      if (seen.ask > 0 && seen.bid > 0) r.ob = { bid: seen.bid, ask: seen.ask };
      else if (ob0) r.ob = { bid: ob0.bid, ask: ob0.ask }; // 🔬 v200 보낼 때 1호가 (실시간·조회 호가)
      if (ref) r.ref = ref; // 🔬 v200 기다린 뒤 결정 가격 (기다린 30초 움직임은 슬리피지로 안 셈)
      this._done(st, it);
      return r;
    } catch (e) {
      if (!e.unknown) { this._done(st, it); throw noFill(e); } // 🔧 v199 결과를 아는 실패 = 안 사짐
      let f;
      try { f = await this.reconcileBuy(it, price); }
      catch { FLIGHT.delete(it.id); throw new Error(`주문 결과를 아직 몰라요 (${e.message}). 잔고를 다시 확인해 맞추겠습니다`); } // 기록은 남김 → 나중에 다시 확인
      // ⏱ 시간 초과인데 아직 안 보임: 빗썸이 늦게 처리할 수 있음 → 기록을 남겨 1분 뒤 한 번 더 확인 (늦게 사졌으면 손절·목표로 지킴, 그사이 같은 코인 안 삼)
      if (!f && e.timeout) { FLIGHT.delete(it.id); throw new Error(`주문 결과를 아직 몰라요 (${e.message}). 1분 뒤 잔고를 다시 확인해 맞추겠습니다`); }
      this._done(st, it);
      if (f) return f;
      throw noFill(new Error(`주문 결과를 확인해 보니 사지지 않았습니다 (${e.message})`));
    }
  }
  // ── 🧑‍💼🛡 v228.13 주문 방식 고르기 (⚙ execPick · 엔진이 pickBuy·pickSell 고리를 달았을 때만 · 없거나 끄면 예전 길 그대로) ──
  _exOn() { return this.cfg.execPick !== false && typeof this.pickBuy === 'function'; }
  _exSay(who, text) { try { if (text) this.exSay?.(who, text); } catch { /* 말만 */ } }
  async _exPick(market, krw, price, plan, ob) { try { return (await this.pickBuy(market, krw, price, plan, ob)) || null; } catch { return null; } }
  // 빗썸 호가 1~3호가 (조회 1번) → bookOf · 못 읽으면 null
  async _obRead(market) { try { const [ob] = await this.api.orderbook(market); return bookOf(ob); } catch { return null; } }
  // 고른 방식대로 매수 (주문 기록 it 은 이미 있음 · 결과 모름은 그대로 throw → 잔고로 전체를 맞춤)
  async _exBuy(market, krw, it, seen, pk, plan = {}) {
    const nm = plan.name || market.slice(4);
    this._exSay('ACE', buyLine(nm, pk));
    let r;
    try {
      if (pk.sty === 'split') r = await this._splitBuy(market, krw, it, seen, pk, plan);
      else if (pk.sty === 'lim') r = (await this._makerBuy(market, krw, it, seen, { T: pk.T, skip: false, inside: !!pk.inside }, pk.ask, { ...plan, maxMove: EP.runCap, up: 1 })) || await this._marketBuy(market, krw); // 지정가를 못 걸면(최소 주문 밑 등) 시장가
      else r = (pk.thin && this.cfg.limitBuy !== false ? await this._limitFirst(market, krw, it, seen, plan) : null) || await this._marketBuy(market, krw); // 1호가가 얇으면 매도호가 지정가로 미끄러짐을 막고 남은 돈 시장가
    } catch (e) {
      if (/움직여 사지 않았어요/.test(String(e?.message))) { this._exSay('ACE', `🧑‍💼 승우: ${nm} 기다리는 사이 값이 올라 안 삼 (+${EP.runCap}% 넘음)`); exNote('buy', pk.sty, pk.ask, pk.ask, { skip: 1, m: market }); }
      if (!e?.unknown && /(움직여|호가를 못 읽어) 사지 않았어요/.test(String(e?.message))) e.bookSkip = true; // 🐞 v228.16 일부러 안 산 것 (실패 아님 · '매수 실패' 말 안 함)
      throw e;
    }
    const lq = r.mk ? +r.mk.qty || 0 : r.ex ? +r.ex.lq || 0 : 0, moved = r.mk?.moved || r.ex?.moved || 0;
    if (moved) this._exSay('ACE', `🧑‍💼 승우: ${nm} 기다리는 사이 +${moved}% 올라 남은 돈은 안 삼 (산 만큼만)`);
    const share = r.qty > 0 ? +(lq / r.qty).toFixed(2) : 0;
    r.ex = { ...(r.ex || {}), sty: pk.sty, ask: pk.ask, bid: pk.bid, ...(pk.T ? { T: pk.T } : {}), ...(pk.n ? { n: pk.n } : {}), ...(pk.inside ? { px: 'in' } : {}), lq, share, ...(moved ? { moved } : {}) };
    delete r.mk; // 매수호가 대기 증명(v173) 기록과 섞이지 않게 (maker·desk 길만 mk)
    exNote('buy', pk.sty, pk.ask, r.avg, { share, skip: moved ? 1 : 0, m: market });
    return r;
  }
  // 나눠 사기: n 조각 · 조각마다 호가를 다시 읽어 같은 규칙 · 첫 매도호가보다 +0.3% 넘게 오르면 멈춤 · 주문 직전 재확인
  async _splitBuy(market, krw, it, seen, pk, plan = {}) {
    const n = Math.max(2, pk.n || 2), slice = Math.floor(krw / n), T = Math.min(pk.T || EP.splitT, EP.splitT), cap = pk.ask * (1 + EP.runCap / 100), zz = this._sleep || sleep;
    if (it) { it.maker = 1; it.mkT = Math.ceil(n * (T + 12) + (n - 1) * EP.splitGapMs / 1e3); this._save(); } // 💾 앱이 다시 켜져도 모든 조각을 내 주문으로 찾게
    const a = { qty: 0, funds: 0, fee: 0, cost: 0, lq: 0 };
    let uuid = null, stop = '', moved = 0;
    for (let i = 0; i < n; i++) {
      const left = Math.floor(krw - a.cost), want = i === n - 1 ? left : Math.min(slice, left);
      if (want < LIMIT_BUY.minKRW) break;
      let q = pk.first || null;
      if (i) {
        await zz(EP.splitGapMs);
        const ob = await this._obRead(market);
        if (!ob) { stop = '호가 모름'; break; }
        if (ob.ask > cap * (1 + 1e-12)) { moved = +((ob.ask / pk.ask - 1) * 100).toFixed(2); stop = 'run'; break; }
        try { await this._lastNo(market, plan); } catch (e) { if (!a.qty) throw e; stop = 'last'; break; }
        q = pickBuy0({ krw: want, ob, plan: {}, noSplit: true });
      }
      let r;
      try {
        if (q?.sty === 'lim') r = (await this._makerBuy(market, want, it, i ? null : seen, { T: Math.min(q.T || T, EP.splitT), skip: false, inside: !!q.inside }, pk.ask, { ...plan, maxMove: EP.runCap, up: 1 })) || await this._marketBuy(market, want);
        else r = (await this._limitFirst(market, want, it, i ? null : seen, plan)) || await this._marketBuy(market, want);
      } catch (e) { if (e.unknown || !a.qty) throw e; stop = String(e?.message || e); break; }
      a.qty += r.qty; a.funds += r.avg * r.qty; a.fee += r.fee; a.cost += r.cost; a.lq += r.mk ? +r.mk.qty || 0 : 0; uuid ||= r.uuid;
      if (r.mk?.moved) { moved = r.mk.moved; stop = 'run'; break; }
    }
    if (!a.qty) throw new Error(`나눠 사기에 안 사짐 (${stop || '안 사짐'})`);
    return { qty: a.qty, avg: a.funds / a.qty, cost: a.cost, fee: a.fee, uuid, ex: { lq: a.lq, ...(moved ? { moved } : {}), ...(stop && stop !== 'run' ? { cut: stop } : {}) } };
  }
  // 🔧 v222 주문 직전 마지막 확인 (엔진 preOrder: 새 매수 멈춤 · 브레이커 · 하루 손실 · 오토 한도) · 막히면 안 산 것(nofill · bookSkip → 횟수 돌려줌)
  async _lastNo(market, plan = {}) {
    if (typeof this.preOrder !== 'function') return;
    let why = '';
    try { why = (await this.preOrder(market, plan)) || ''; } catch (e) { why = `확인 실패: ${e?.message || e}`; }
    if (why) throw lastErr(market, why);
  }
  // 🔧 v222 기다린 뒤 값(ref)이 길이 정한 값(px0)에서 한도(plan.maxMove % · 없으면 ⚙ approvalMaxMovePct)보다 움직였으면 이유
  _moved(px0, ref, plan = {}) {
    if (!(ref > 0) || !(px0 > 0)) return '';
    const lim = plan.maxMove > 0 ? +plan.maxMove : +this.cfg.approvalMaxMovePct > 0 ? +this.cfg.approvalMaxMovePct : 0;
    if (!(lim > 0)) return '';
    const d = (ref / px0 - 1) * 100, mv = Math.abs(d); // 🔧 v228.38 검사: 방향(+/−)을 이유에 넣음 (↩ 재진입은 + 만)
    return mv > lim + 1e-9 ? `기다리는 사이 값이 ${d > 0 ? '+' : '-'}${mv.toFixed(2)}% 움직여 사지 않았어요 (한도 ${lim}%)` : '';
  }
  // 결과를 모르는 매수: 아직 걸린 주문은 취소하고, 코인 잔고가 늘어난 만큼을 체결로 봄. 안 늘었으면 null
  async reconcileBuy(it, price) {
    const cur = it.market.slice(4);
    if (!this.api.orders && limsOf(it).length) throw unk(new Error('걸린 지정가를 확인할 수 없어요')); // 🐞 v226.14 지정가를 건 기록은 대기 목록 없이 '안 사짐'으로 안 봄
    if (this.api.orders) {
      // 🐞 v226.14 걸린 앱 주문은 취소 → 다시 읽어 done·cancel 확인 · 하나라도 확인 못 하면 throw (기록 남김 → 나중에 다시 · 나중에 사져도 놓치지 않게)
      //  지정가를 건 기록인데 대기 목록을 못 읽어도 모름으로 (걸린 지정가가 남았을 수 있음)
      let w;
      try { w = (await this.api.orders({ market: it.market, state: 'wait', limit: 20 })) || []; }
      catch (e) { if (limsOf(it).length) throw unk(new Error(`걸린 지정가 확인 실패: ${e?.message || e}`)); w = []; }
      for (const o of w) {
        if (o.side !== 'bid' || !(Date.parse(o.created_at) >= it.at - 60e3)) continue;
        if (limsOf(it).length ? !limsOf(it).some(l => limHit(o, l)) : o.ord_type !== 'price') continue; // 앱이 낸 주문만 (💱 매수호가 대기 주문 포함)
        let ok = false;
        for (let i = 0; i < MAKER_CANCEL.tries && !ok; i++) {
          try { await this.api.cancel(o.uuid); } catch { /* 이미 끝났을 수 있음 */ }
          await sleep(MAKER_CANCEL.ms);
          try { const x = await this.api.order(o.uuid); ok = x?.state === 'done' || x?.state === 'cancel'; } catch { ok = false; }
        }
        if (!ok) throw unk(new Error('걸린 매수 주문 취소를 확인 못 했어요'));
      }
    }
    const acc = await this.api.accounts();
    const ref = it.limit?.price || price || it.price, fee = (this.cfg.feePct || 0) / 100;
    // 그 주문으로 살 수 있던 양까지만 (대표님 코인을 앱 것으로 잡지 않게). 상한은 주문할 때 가격으로 (그사이 값이 오르면 앱 코인 일부를 놓치지 않게)
    const lo = Math.min(...limsOf(it).map(l => +l.price).filter(x => x > 0)), refO = (it.maker && lo > 0 && lo < Infinity ? lo : 0) || it.limit?.price || it.price || price, cap = refO > 0 ? it.krw / (refO * (1 - RECON.krwTol)) : Infinity;
    if (isOldIntent(it)) { // 💾 오래된 기록: 잔고 차이 대신 빗썸에 남은 앱 주문의 체결로 (없으면 사지 않은 것)
      const o = await this._ownFill(it, ref);
      const lim = o.funds > 0 && o.funds <= it.krw * (1 + RECON.krwTol) ? Infinity : cap; // 앱 주문 체결이 확인되고 쓴 돈도 주문 금액 안이면 그 양 그대로
      const qty = Math.min(o.vol, lim, bal(acc, cur));
      if (!(qty > 0) || !(o.funds > 0) || qty * (o.funds / o.vol) < RECON.dustKRW) return null;
      const avg = o.funds / o.vol;
      return { qty, avg, cost: (o.funds + o.fee) * qty / o.vol, fee: o.fee * qty / o.vol, recon: true };
    }
    const qty = Math.min(bal(acc, cur) - it.coinBefore, cap);
    if (!(qty > 0) || (ref > 0 && qty * ref < RECON.dustKRW)) return null;
    const spent = it.krwBefore - bal(acc, 'KRW');
    const avgK = spent > 0 ? spent / (1 + fee) / qty : 0;
    const ok = avgK > 0 && (!(ref > 0) || Math.abs(avgK / ref - 1) <= RECON.krwTol); // 원화가 준 만큼이 가격과 맞으면 그걸로
    const avg = ok ? avgK : ref, cost = ok ? spent : qty * ref * (1 + fee);
    if (!(avg > 0)) return null;
    return { qty, avg, cost, fee: cost - qty * avg, recon: true };
  }
  async _marketBuy(market, krw) {
    let o;
    try { o = await this.api.buyMarketKRW(market, krw); } catch (e) { throw unknownErr(e) ? unk(e) : e; }
    const f = await this._waitFill(o.uuid);
    if (!fin(f)) throw unk(new Error(`시장가 매수가 끝난 걸 확인 못 했어요 (상태 ${f.state})`)); // 🐞 v226.14 아직 걸려 있을 수 있음 → 잔고로 맞춤 (그 뒤 주문 안 냄)
    if (!f.vol) throw new Error(`매수가 체결되지 않았습니다 (상태 ${f.state})`);
    return { qty: f.vol, avg: f.funds / f.vol, cost: f.funds + f.fee, fee: f.fee, uuid: o.uuid };
  }
  // 💱 v173 매수호가 대기 (maker.js): 1호가 bid 에 지정가 → 기존 체결 조회로 mk.T 초 → 남은 주문 취소 → 체결된 만큼 기록.
  //  남은 돈: P1(skip 아님)은 기존 ask 지정가 → 시장가 · P2(skip)는 하나도 안 사졌으면 안 삼 (makerMiss) · 조금 사졌으면 P1 처럼 마저 삼 (찌꺼기 안 남게)
  //  주문을 못 걸면(호가 못 읽음 · 최소 금액 미만 · 거절) 지금 방식 그대로. 결과를 모르면 잔고로 전체를 맞춤 (기록 it.lims 에 두 주문 다 있음 · 두 번 안 삼)
  async _makerBuy(market, krw, it, seen, mk, price0 = 0, plan = {}) {
    let bid, ask, vol, o;
    try {
      const [ob] = await this.api.orderbook(market), u = ob?.orderbook_units?.[0];
      bid = +u?.bid_price; ask = +u?.ask_price;
      if (!(bid > 0) || !(ask >= bid)) return this._limitFirst(market, krw, it, seen);
      if (seen) Object.assign(seen, { ask, bid });
      if (mk.inside) { const t = tickOf(bid), p = +(bid + t).toFixed(Math.max(0, -Math.floor(Math.log10(t) + 1e-9))); if (p < ask) bid = p; } // 🧑‍💼 v228.13 호가가 넓으면 한 칸 위 (여전히 매도호가 아래)
      vol = Math.floor(krw / (1 + this.cfg.feePct / 100) / bid * 1e8) / 1e8;
      if (!(vol * bid >= LIMIT_BUY.minKRW)) return this._limitFirst(market, krw, it, seen);
    } catch { return this._limitFirst(market, krw, it, seen); }
    if (it) { addLim(it, { price: bid, vol }); it.maker = 1; it.mkT = Math.max(+it.mkT || 0, +mk.T || 0); this._save(); } // 🧑‍💼 v228.13 나눠 사기: 이미 넓힌 창은 줄이지 않음
    try { o = await this.api.buyLimit(market, bid, vol); }
    catch (e) { if (unknownErr(e)) throw unk(e); return this._limitFirst(market, krw, it, seen); } // 거절이면 지금 방식 · 결과를 모르면 잔고로
    if (!o?.uuid) return this._limitFirst(market, krw, it, seen);
    // 여기부터는 주문이 걸린 상태: T초 뒤 남은 주문은 _waitFill 이 취소하고 체결된 만큼만 (조회 못 하면 결과 모름 → 잔고로)
    // 취소가 확인 안 됨(아직 'wait' 등): 걸린 주문이 나중에 사질 수 있음 → 취소·조회를 몇 번 더. 그래도 모르면 결과 모름으로 (기록 남김 → 잔고·주문 목록으로 맞춤 · 남은 돈은 안 삼)
    const f = await this._waitDone(o.uuid, makerTries(mk.T), bid);
    const a = { qty: f.vol, funds: f.funds, fee: f.fee, cost: f.vol ? f.funds + f.fee : 0 };
    if (!a.qty && mk.skip) throw Object.assign(new Error(`매수호가 ${mk.T}초 대기에 안 사져서 사지 않았어요`), { makerMiss: true });
    const rest = Math.floor(krw - a.cost);
    let b = null, moved = false;
    // 🔧 v222 매수호가를 기다린 뒤 남은 돈을 사기 전 다시 봄 (새 매수 멈춤 · 브레이커 · 하루 손실 · 오토 한도) · 막히면 산 만큼만 (하나도 안 샀으면 안 삼)
    if (rest >= LIMIT_BUY.minKRW) {
      let no = null; try { await this._lastNo(market, plan); } catch (e) { no = e; }
      // 산 양이 작아도(6천 원 밑) 마저 사지 않음 (멈춤을 넘지 않게) · small 표시 → 빗썸 최소 5천 원 밑이 되면 매도가 '찌꺼기'로 정리
      if (no) { if (!a.qty) throw no; return { qty: a.qty, avg: a.funds / a.qty, cost: a.cost, fee: a.fee, uuid: o.uuid, mk: { T: mk.T, skip: !!mk.skip, bid, qty: a.qty, share: 1, cut: 'last', ...(a.cost < BUY_DUST.minKRW ? { small: 1 } : {}) } }; }
    }
    const mvLim = plan?.maxMove > 0 ? +plan.maxMove : +this.cfg.approvalMaxMovePct; // 🔧 v222 길의 움직임 한도 (없으면 예전 0.7%)
    // 기다리는 사이 값이 많이 움직였으면 남은 돈은 안 삼 (승인 때 0.7% 기준과 같음 · 산 만큼만 포지션) · 하나도 안 사졌으면 매수 안 함
    if (rest >= LIMIT_BUY.minKRW && price0 > 0 && mvLim > 0) {
      let a2 = 0;
      try { const [ob2] = await this.api.orderbook(market); a2 = +ob2?.orderbook_units?.[0]?.ask_price; } catch { /* 못 읽으면 아래 지정가가 다시 읽음 */ }
      const mv = a2 > 0 ? (plan?.up ? a2 / price0 - 1 : Math.abs(a2 / price0 - 1)) * 100 : 0; // 🧑‍💼 v228.13 up: 오른 쪽만 (내려가면 마저 삼)
      if (plan?.up && !(a2 > 0)) { // 🧑‍💼 v228.13 검사: 호가를 못 읽으면 값이 달아났는지 모름 → 남은 돈은 안 삼 (산 만큼만 · 하나도 안 샀으면 안 삼)
        if (!a.qty) throw new Error(`매수호가 ${mk.T}초 기다린 뒤 호가를 못 읽어 사지 않았어요`);
        if (a.cost >= BUY_DUST.minKRW) return { qty: a.qty, avg: a.funds / a.qty, cost: a.cost, fee: a.fee, uuid: o.uuid, mk: { T: mk.T, skip: !!mk.skip, bid, qty: a.qty, share: 1, cut: 'nob' } };
      }
      if (mv > mvLim) {
        if (!a.qty) throw new Error(`매수호가 ${mk.T}초 기다리는 사이 ${mv.toFixed(2)}% 움직여 사지 않았어요`);
        if (a.cost >= BUY_DUST.minKRW) return { qty: a.qty, avg: a.funds / a.qty, cost: a.cost, fee: a.fee, uuid: o.uuid, mk: { T: mk.T, skip: !!mk.skip, bid, qty: a.qty, share: 1, moved: +mv.toFixed(2) } };
        // 🔧 v199 산 양이 5천 원대 찌꺼기면 못 팔고 남음 → 팔 수 있는 만큼(7천 원)까지만 마저 삼
        //  마저 사기가 실패해도 남은 돈 전부를 움직인 값에 사지 않음 (moved → 아래 블록 건너뜀)
        moved = true;
        const top = Math.min(rest, Math.max(LIMIT_BUY.minKRW, Math.ceil(BUY_DUST.topKRW - a.cost)));
        try { const r = await this._marketBuy(market, top); b = { qty: r.qty, funds: r.avg * r.qty, fee: r.fee, cost: r.cost, uuid: r.uuid }; }
        catch (e) { if (e.unknown) throw e; }
      }
    }
    if (rest >= LIMIT_BUY.minKRW && !b && !moved) {
      try {
        const r = (await this._limitFirst(market, rest, it, null, plan)) || await this._marketBuy(market, rest);
        b = { qty: r.qty, funds: r.avg * r.qty, fee: r.fee, cost: r.cost, uuid: r.uuid };
      } catch (e) { if (e.unknown || !a.qty) throw e; } // 결과를 모르면 잔고로 전체를 맞춤 · 매수호가로 산 게 있으면 그만큼만
    }
    const qty = a.qty + (b?.qty || 0);
    if (!qty) throw new Error(`매수가 체결되지 않았습니다 (상태 ${f.state})`);
    const funds = a.funds + (b?.funds || 0), fee = a.fee + (b?.fee || 0);
    return { qty, avg: funds / qty, cost: a.cost + (b?.cost || 0), fee, uuid: a.qty ? o.uuid : b.uuid, mk: { T: mk.T, skip: !!mk.skip, bid, qty: a.qty, share: +(a.qty / qty).toFixed(2) } };
  }
  // 🎯 v225 걸린 매수 지정가를 T초 기다린 뒤 취소 확인 (남은 주문은 _waitFill 이 취소 · 확인 안 되면 몇 번 더 · 그래도 모르면 결과 모름 → 잔고로 전체를 맞춤)
  async _mkWait(uuid, T, px) { return this._waitDone(uuid, makerTries(T), px); }
  // 🎯 v225 유진 단계별 매수 (mk.step: { ref 신호 값 · rp 다시 걸기 횟수 · rpT 초 · drift % · ev(ask) → 안 살 이유 '' })
  //  ① 매수호가 지정가 mk.T초 (조금 사진 것도 셈 · 남은 돈만 계속) ② 안(다) 사지면 취소 확인 → 새 매수호가에 다시 (rp번 · rpT초 · 매도호가 ≤ ref×(1+drift%) · 주문 직전 재확인)
  //  ③ 그래도 남으면 남은 돈만 시장가: 매도호가 ≤ ref×(1+drift%) · 그 값으로 다시 센 기대(ev) 통과 · 주문 직전 재확인 통과일 때만 · 아니면 산 만큼만 (하나도 안 샀으면 안 삼)
  //  걸린 주문은 늘 취소 확인 · 모르면 결과 모름 (it.lims 에 건 지정가 다 · 잔고·주문 목록으로 전체를 맞춤 · 남은 돈은 안 삼) · 쓴 돈은 처음 정한 금액 안
  async _stepBuy(market, krw, it, seen, mk, plan = {}) {
    const S = mk.step || {}, ref = +S.ref, lim = ref * (1 + (S.drift ?? 0.15) / 100), dn = +(S.down ?? plan.maxMove) || 0, low = dn > 0 ? ref * (1 - dn / 100) : 0, rp = Math.max(0, Math.round(S.rp ?? 2)), rpT = +S.rpT || 10, fee = this.cfg.feePct / 100;
    const a = { qty: 0, funds: 0, fee: 0, cost: 0 };
    let ent = null, bid0 = 0, uuid = null, why = '', used = 0;
    const left = () => Math.floor(krw - a.cost), up = q => `${((q.ask / ref - 1) * 100).toFixed(2)}%`;
    const book = async () => { try { const [ob] = await this.api.orderbook(market), u = ob?.orderbook_units?.[0], bid = +u?.bid_price, ask = +u?.ask_price; return bid > 0 && ask >= bid ? { bid, ask } : null; } catch { return null; } };
    const miss = w => noFill(Object.assign(new Error(`🎯 단계별 매수에 안 사져서 사지 않았어요 (${w})`), { makerMiss: true, why: w }));
    if (!(ref > 0)) throw miss('신호 값 모름');
    const gate = async () => { await this._lastNo(market, plan); const w = typeof S.pre === 'function' ? await S.pre() : ''; if (w) throw lastErr(market, w); }; // 🔧 v222 주문 직전 + 🔧 v225 검사 길 관문 (데스크 꺼짐·코인 쉼 등)
    if (it) { it.maker = 1; it.mkT = (+mk.T || 20) + rp * rpT; this._save(); }
    for (let r = 0; r <= rp && left() >= LIMIT_BUY.minKRW; r++) {
      const q = await book();
      if (!q) { why = '호가 모름'; break; }
      if (r === 0 && seen) Object.assign(seen, q);
      if (r > 0) {
        if (q.ask > lim * (1 + 1e-12)) { why = `값이 신호보다 ${up(q)} 올라 다시 안 걸음`; break; }
        if (q.ask < low * (1 - 1e-12)) { why = `값이 신호보다 ${up(q)} 내려 다시 안 걸음`; break; } // 🔧 v225 검사: 내려간 쪽도 ±0.3% (v222 와 같게)
        try { await gate(); } catch (e) { if (!a.qty) throw lastMiss(e); why = 'last'; break; } // 🔧 v222 다시 걸기 전에도
      }
      const vol = Math.floor(left() / (1 + fee) / q.bid * 1e8) / 1e8;
      if (!(vol * q.bid >= LIMIT_BUY.minKRW)) { why = '최소 주문 미만'; break; }
      if (it) { addLim(it, { price: q.bid, vol }); this._save(); }
      let o;
      for (let k = 0; ; k++) { // 🔧 v225 검사: 취소 직후 원화가 아직 묶여 거절될 수 있음 → 잠깐 뒤 한 번 더 (다시 걸 때만)
        try { o = await this.api.buyLimit(market, q.bid, vol); } catch (e) { if (unknownErr(e)) throw unk(e); o = null; }
        if (o?.uuid || !r || k >= 1) break;
        await sleep(MAKER_CANCEL.ms);
      }
      if (!o?.uuid) { why = '지정가 거절'; break; }
      bid0 ||= q.bid; used = r;
      const f = await this._mkWait(o.uuid, r ? rpT : +mk.T || 20, q.bid); // 취소 확인 (모르면 throw → 전체를 잔고로)
      if (f.vol > 0) { a.qty += f.vol; a.funds += f.funds; a.fee += f.fee; a.cost += f.funds + f.fee; uuid ||= o.uuid; ent = r ? 'rp' : 'mk'; }
    }
    if (why === 'last') return this._stepOut(a, null, { mk, bid0, uuid, ent, used, cut: 'last' });
    const rest = left();
    let b = null;
    if (rest >= LIMIT_BUY.minKRW) {
      const q = await book();
      let no = !q ? '호가 모름' : q.ask > lim * (1 + 1e-12) ? `값이 신호보다 ${up(q)} 올라 시장가 안 함` : q.ask < low * (1 - 1e-12) ? `값이 신호보다 ${up(q)} 내려 시장가 안 함` : '';
      if (!no && typeof S.ev === 'function') { try { no = S.ev(q.ask) || ''; } catch (e) { no = `기대 다시 세기 실패: ${e?.message || e}`; } }
      let last = null; try { await gate(); } catch (e) { last = e; } // 🔧 v222 시장가 직전 (찌꺼기 마저 사기도)
      if (last) { if (!a.qty) throw lastMiss(last); return this._stepOut(a, null, { mk, bid0, uuid, ent, used, cut: 'last' }); }
      if (!no) {
        try { const m = await this._marketBuy(market, rest); b = { qty: m.qty, funds: m.avg * m.qty, fee: m.fee, cost: m.cost, uuid: m.uuid }; ent = 'mt'; }
        catch (e) { if (e.unknown) throw e; if (!a.qty) throw miss(`시장가 거절: ${e?.message || e}`); } // 결과를 아는 거절 = 안 산 것
      } else if (!a.qty) throw miss(no);
      else if (a.cost < BUY_DUST.minKRW) { // 🔧 v199 조금만 사진 찌꺼기는 팔 수 있는 만큼(7천 원)까지만 마저 삼 · 🔧 v225 검사: 값·기대로 막혀도 마저 삼 (최소 주문 미만은 못 팔아 손절도 못 함 · ≤ 남은 돈 · ≤ 7천 원) · 주문 직전 재확인은 위에서 지남
        const top = Math.min(rest, Math.max(LIMIT_BUY.minKRW, Math.ceil(BUY_DUST.topKRW - a.cost)));
        try { const m = await this._marketBuy(market, top); b = { qty: m.qty, funds: m.avg * m.qty, fee: m.fee, cost: m.cost, uuid: m.uuid, dust: 1 }; }
        catch (e) { if (e.unknown) throw e; }
      }
      why ||= no;
    }
    if (!a.qty && !b) throw miss(why || '안 사짐');
    return this._stepOut(a, b, { mk, bid0, uuid, ent, used, ...(why ? { why } : {}) });
  }
  _stepOut(a, b, { mk, bid0, uuid, ent, used, ...more }) {
    const qty = a.qty + (b?.qty || 0), funds = a.funds + (b?.funds || 0);
    return { qty, avg: funds / qty, cost: a.cost + (b?.cost || 0), fee: a.fee + (b?.fee || 0), uuid: uuid || b?.uuid, mk: { T: mk.T, skip: true, bid: bid0, qty: a.qty, share: +(a.qty / qty).toFixed(2), ent: ent || 'mk', rp: used, ...(b?.dust ? { dust: 1 } : {}), ...more } };
  }
  // 🎯 v225 모의 단계별 매수 (mk.paperFill(bid, ms) · mk.book() → {bid, ask}) · 다 사지거나 안 사지거나 · 돌려줌 { px, ent, rp }
  async _paperStep(market, mk, plan = {}) {
    const S = mk.step || {}, ref = +S.ref, lim = ref * (1 + (S.drift ?? 0.15) / 100), dn = +(S.down ?? plan.maxMove) || 0, low = dn > 0 ? ref * (1 - dn / 100) : 0, rp = Math.max(0, Math.round(S.rp ?? 2)), rpT = +S.rpT || 10;
    const miss = w => noFill(Object.assign(new Error(`🎯 단계별 매수에 안 사져서 사지 않았어요 (${w})`), { makerMiss: true, why: w }));
    const book = () => { try { const q = mk.book?.(); return q && +q.bid > 0 && +q.ask >= +q.bid ? { bid: +q.bid, ask: +q.ask } : null; } catch { return null; } };
    const fill = async (bid, ms) => { try { return !!(await mk.paperFill(bid, ms)); } catch { return false; } };
    if (!(ref > 0)) throw miss('신호 값 모름');
    const gate = async () => { try { await this._lastNo(market, plan); const w = typeof S.pre === 'function' ? await S.pre() : ''; if (w) throw lastErr(market, w); } catch (e) { throw lastMiss(e); } };
    const pct = q => ((q.ask / ref - 1) * 100).toFixed(2);
    if (await fill(ref, (+mk.T || 20) * 1e3)) return { px: ref, ent: 'mk', rp: 0 };
    for (let r = 1; r <= rp; r++) {
      const q = book();
      if (!q) throw miss('호가 모름');
      if (q.ask > lim * (1 + 1e-12)) throw miss(`값이 신호보다 ${pct(q)}% 올라 다시 안 걸음`);
      if (q.ask < low * (1 - 1e-12)) throw miss(`값이 신호보다 ${pct(q)}% 내려 다시 안 걸음`);
      await gate();
      if (await fill(q.bid, rpT * 1e3)) return { px: q.bid, ent: 'rp', rp: r };
    }
    const q = book();
    if (!q) throw miss('호가 모름');
    if (q.ask > lim * (1 + 1e-12)) throw miss(`값이 신호보다 ${pct(q)}% 올라 시장가 안 함`);
    if (q.ask < low * (1 - 1e-12)) throw miss(`값이 신호보다 ${pct(q)}% 내려 시장가 안 함`);
    let no = ''; if (typeof S.ev === 'function') { try { no = S.ev(q.ask) || ''; } catch (e) { no = `기대 다시 세기 실패: ${e?.message || e}`; } }
    if (no) throw miss(no);
    await gate();
    return { px: q.ask, ent: 'mt', rp };
  }
  // 지정가 먼저 시도. 주문을 못 걸면 null (→ 평소처럼 시장가). 걸린 뒤엔 체결된 만큼 + 나머지 시장가를 합쳐 돌려줌
  //  seen: 읽은 1호가 {ask, bid}를 적어 줌 (📏 체결 순간 호가 차이 측정용)
  async _limitFirst(market, krw, it = null, seen = null, plan = null) {
    let o, ask, vol;
    try {
      const [ob] = await this.api.orderbook(market);
      ask = +ob?.orderbook_units?.[0]?.ask_price;
      if (!(ask > 0)) return null;
      if (seen && !(seen.ask > 0)) Object.assign(seen, { ask, bid: +ob.orderbook_units[0].bid_price || 0 }); // 💱 매수호가 대기를 먼저 했으면 그때(결정 순간) 값 그대로
      vol = Math.floor(krw / (1 + this.cfg.feePct / 100) / ask * 1e8) / 1e8;
      if (!(vol * ask >= LIMIT_BUY.minKRW)) return null;
    } catch { return null; }
    if (it) { addLim(it, { price: ask, vol }); this._save(); }
    try { o = await this.api.buyLimit(market, ask, vol); }
    catch (e) { if (unknownErr(e)) throw unk(e); return null; } // 보냈는데 결과를 모르면 시장가로 또 사지 않음
    if (!o?.uuid) return null;
    // 여기부터는 주문이 걸린 상태: 실패해도 시장가로 또 사지 않음 (두 번 사는 것 방지)
    // 🐞 v226.14 취소가 확인(done·cancel)돼야만 남은 돈을 시장가로 · 못 하면 결과 모름 (기록 남김 → 잔고로 맞춤 · 시장가 안 함)
    const f = await this._waitDone(o.uuid, LIMIT_BUY.tries, ask);
    const a = { qty: f.vol, funds: f.funds, fee: f.fee, cost: f.vol ? f.funds + f.fee : 0 };
    const rest = Math.floor(krw - a.cost);
    let b = null;
    if (rest >= LIMIT_BUY.minKRW && plan) { // 🔧 v222 검사: 지정가를 기다린 사이(약 5초)도 다시 봄 · 막히면 산 만큼만 (하나도 안 샀으면 안 삼)
      let no = null; try { await this._lastNo(market, plan); } catch (e) { no = e; }
      if (no) { if (!a.qty) throw no; return { qty: a.qty, avg: a.funds / a.qty, cost: a.cost, fee: a.fee, uuid: o.uuid, limit: { price: ask, qty: a.qty, share: 1, cut: 'last' } }; }
    }
    if (rest >= LIMIT_BUY.minKRW) {
      try { const m = await this._marketBuy(market, rest); b = { qty: m.qty, funds: m.avg * m.qty, fee: m.fee, cost: m.cost, uuid: m.uuid }; }
      catch (e) { if (e.unknown || !a.qty) throw e; } // 결과를 모르면 잔고로 전체를 맞춤
    }
    const qty = a.qty + (b?.qty || 0);
    if (!qty) throw new Error(`매수가 체결되지 않았습니다 (상태 ${f.state})`);
    const funds = a.funds + (b?.funds || 0), fee = a.fee + (b?.fee || 0);
    return { qty, avg: funds / qty, cost: a.cost + (b?.cost || 0), fee, uuid: a.qty ? o.uuid : b.uuid, limit: { price: ask, qty: a.qty, share: +(a.qty / qty).toFixed(2) } };
  }

  // 시장가 매도 (가진 만큼만). 포지션을 산 모드(가상/실전) 기준으로 팝니다. why: 파는 이유 (결과를 모를 때 기록용)
  //  opt.whole: false 면 보유 일부(절반 익절)만 파는 중 (💸 찌꺼기를 판 것으로 안 셈 · 남은 보유와 같이 감)
  //  opt.pxNow(m): 💸 호가가 신선하지 않을 때 쓸 지금 값 (엔진의 실시간 체결가·시세) · 둘 다 없으면 지정가를 안 걸고 바로 시장가
  async sell(st, pos, price, why = '', opt = {}) {
    if ((pos.mode || this.cfg.mode) !== 'live') {
      if (this._exOn() && typeof this.pickSell === 'function' && typeof this.paperSell === 'function') { // 🛡 v228.13 모의도 같은 방식 (실시간 호가·시세가 신선할 때만)
        let sk = null; try { sk = this.pickSell(pos, why, price) || null; } catch { sk = null; }
        let g = null; if (sk?.sty === 'lim' && this.cfg.limitSell !== 'off') { this.exWaitN = (this.exWaitN || 0) + 1; try { g = await this.paperSell(pos, sk); } catch { g = null; } finally { this.exWaitN--; } }
        if (sk) this._exSay('WATCH', sellLine(pos.name || pos.market.slice(4), g || sk.sty !== 'lim' ? sk : { ...sk, sty: 'mkt' }));
        if (g?.px > 0) {
          const gross = pos.qty * g.px, fee = gross * this.cfg.feePct / 100;
          st.cash = (st.cash ?? this.cfg.capitalKRW) + gross - fee;
          const b0 = bookNow(pos.market); if (b0?.bid > 0) exNote('sell', 'lim', b0.bid, g.px, { share: g.lq || 0, m: pos.market });
          return { proceeds: gross - fee, avg: g.px, fee, qty: pos.qty, ex: { sty: 'lim', T: sk.T, share: g.lq || 0, ...(g.cut ? { cut: g.cut } : {}) } };
        }
      }
      const fill = price * (1 - this.cfg.slippagePct / 100);
      const gross = pos.qty * fill; const fee = gross * this.cfg.feePct / 100;
      st.cash = (st.cash ?? this.cfg.capitalKRW) + gross - fee;
      return { proceeds: gross - fee, avg: fill, fee, qty: pos.qty };
    }
    let acc = await this.api.accounts();
    let have = bal(acc, pos.market.slice(4));
    const sk = this._exOn() && typeof this.pickSell === 'function' ? (() => { try { return this.pickSell(pos, why, price) || null; } catch { return null; } })() : null; // 🛡 v228.13 지훈: 매도 방식
    // 지난 매도의 결과를 몰랐으면: 그때보다 코인이 줄었으면 팔린 것으로 기록 (다시 팔지 않음)
    const old = pos.id && this.leftover(st).find(x => x.side === 'ask' && x.posId === pos.id);
    let lockQ = 0; // 🔧 v222 아직 걸려 있을 수 있는 지난 지정가 양 (이번엔 안 팖 · 기록은 남겨 다음에 맞춤)
    if (old) {
      // 🔧 v211 검사: 💸 지정가가 아직 걸려 있을 수 있는 기록 → 먼저 취소를 확인 (걸린 코인은 잔고에서 빠져 '판 것'으로 보이므로) · 못 하면 기록을 남기고 다음에 다시
      let held = false;
      if (old.ls) {
        if (!(await this._lsClear(pos.market, old))) {
          // 🔧 v222 손절처럼 급한 매도: 걸린 쪽은 기록을 남기고, 지금 풀려 있는 앱 코인만 바로 시장가로 (남은 양은 엔진이 다시 팖)
          if (LS_WHY.has(why) || !(pos.qty - (+old.qty || 0) > 0)) throw new Error('💸 지난 지정가 매도 주문이 빗썸에 아직 걸려 있을 수 있어 취소를 확인하는 중 (곧 다시)');
          held = true; lockQ = +old.qty || 0;
        } else { acc = await this.api.accounts(); have = bal(acc, pos.market.slice(4)); }
      }
      if (!held) {
        this._done(st, old);
        // 오래된 기록(앱이 다시 켜짐·5분 넘음)은 잔고 차이를 믿지 않고 빗썸 주문 목록으로 확인. 못 찾거나 못 읽으면 예전처럼 가진 만큼 팖
        const f = isOldIntent(old) ? await this._ownSold(old, Math.min(pos.qty, old.qty), price) : this._soldFrom(old, have, bal(acc, 'KRW'), Math.min(pos.qty, old.qty), price);
        if (f) return this._shift(st, pos.market, f);
      }
    }
    const qty = Math.min(pos.qty - lockQ, have);
    if (lockQ > 0 && !(qty * price >= 5000)) throw new Error('💸 지난 지정가 매도 주문이 빗썸에 아직 걸려 있을 수 있어 취소를 확인하는 중 (곧 다시)'); // 🔧 v222 풀린 양이 최소 주문 밑
    if (!(qty > 0)) return { proceeds: 0, avg: price, fee: 0, qty: 0, gone: true }; // 앱 밖에서 이미 판 경우
    if (qty * price < 5000) return { proceeds: 0, avg: price, fee: 0, qty: 0, gone: true, dust: true }; // 빗썸 최소 주문 미만 찌꺼기
    const it = this._intent(st, { side: 'ask', market: pos.market, qty, price, posId: pos.id || null, ...(Array.isArray(pos.lots) && pos.lots.length > 1 ? { lots: pos.lots.map(String) } : {}), reason: why, coinBefore: have, krwBefore: bal(acc, 'KRW') }); // 🤝 v228.32 두 몫을 한 주문으로: 그 몫들 id (결과를 모르면 다시 볼 때도 두 몫을 같이 맞춤)
    const ob0 = bookNow(pos.market); // 🔬 v200 보낼 때 1호가 (기다리지 않음 · 있으면 기록만)
    try {
      let o;
      // 💸 v211B 지정가 먼저 매도: 증명된 뒤(XL.limit)만 · 급하지 않은 매도만 (목표가·20분 점검·절반 익절 · 손절·60분·반납·유의 아님) · 못 걸면 예전 시장가
      // 🔧 v211 검사: 지금 값은 신선한 1호가 → 없으면 엔진의 실시간 체결가·시세 (손절선 근처 취소가 꺼지지 않게) · 그것도 없으면 지정가 안 검
      const pxNow = () => bookNow(pos.market)?.bid || +opt?.pxNow?.(pos.market) || 0;
      // 🛡 v228.13 지훈이 고름 (⚙ 주문 방식 고르기 켬): 익절류(수익)만 지정가 · 손절·급한 매도는 늘 바로 시장가 · 끄면 예전 💸 증명 스위치
      const useLim = sk ? (sk.sty === 'lim' && this.cfg.limitSell !== 'off') : (XL.limit && this.cfg.limitSell !== 'off' && LS_WHY.has(why));
      const obL = useLim && !lockQ && !(ob0?.ask > 0 && ob0?.bid > 0) && sk ? await this._obRead(pos.market) : null; // 실시간 호가가 낡았으면 한 번 조회
      const obS = ob0?.ask > 0 && ob0?.bid > 0 ? ob0 : obL;
      const limGo = !lockQ && useLim && this.api.sellLimit && obS?.ask > 0 && obS?.bid > 0 && pxNow() > 0;
      if (sk) this._exSay('WATCH', sellLine(pos.name || pos.market.slice(4), limGo ? sk : { ...sk, sty: 'mkt' }));
      if (limGo) {
        if (sk) { it.ls = '?'; this._save(); } // 🛡 v228.13 검사: 지정가가 걸려 있는 사이 앱이 꺼져도 다음에 빗썸 대기 주문부터 찾아 취소 (잠긴 코인을 '판 것'으로 안 봄)
        const r = await limitSellFlow(this.api, { market: pos.market, qty, ask: obS.ask, bid: obS.bid, stop: +pos.stop || 0, fmtVol }, { unknownErr, waitFill: async u => { const w = await this._waitFill(u); if (!fin(w)) throw unk(new Error(`시장가 매도가 끝난 걸 확인 못 했어요 (상태 ${w.state})`)); return { vol: w.vol, funds: w.funds, fee: w.fee }; }, pxNow, ...(sk ? { waitMs: sk.T * 1e3, cutPx: +sk.cut || 0 } : {}), ...(this._sleep ? { sleep: this._sleep } : {}), ...(this._now ? { now: this._now } : {}) });
        if (r && r.vol > 0) {
          this._done(st, it);
          const avg = r.funds / r.vol, ls = { fill: r.lim.vol > 0 ? 1 : 0, imp: +((avg / obS.bid - 1) * 100).toFixed(3), L: r.lim.L, cut: r.lim.cut };
          if (sk) exNote('sell', 'lim', obS.bid, avg, { share: +(r.lim.vol / r.vol).toFixed(2), m: pos.market });
          const f = this._shift(st, pos.market, { proceeds: r.funds - r.fee, avg, fee: r.fee, qty: r.vol, uuid: r.uuid, ob: { bid: obS.bid, ask: obS.ask }, ls, ...(sk ? { ex: { sty: 'lim', T: sk.T, share: +(r.lim.vol / r.vol).toFixed(2), ...(r.lim.cut ? { cut: r.lim.cut } : {}) } } : {}) });
          // 🔧 v211 검사: 일부만 팔리고 남은 양이 최소 주문 밑(찌꺼기)이면 전량 판 것으로 (찌꺼기는 지금 값으로 셈 · 예전 '수동 정리' 와 같은 값) → 원래 이유(목표가·익절)로 기록
          if (r.dust > 0 && opt?.whole !== false && qty >= pos.qty * 0.999) { const fe = this.cfg.feePct / 100, dv = r.dust * (r.dustPx || ob0.bid); return { ...f, proceeds: f.proceeds + dv * (1 - fe), fee: f.fee + dv * fe, qty: pos.qty, dust: 0, dustQty: r.dust }; }
          return f;
        }
      }
      try { o = await this.api.sellMarket(pos.market, fmtVol(qty)); } catch (e) { throw unknownErr(e) ? unk(e) : e; }
      const f = await this._waitFill(o.uuid);
      if (!fin(f)) throw unk(new Error(`시장가 매도가 끝난 걸 확인 못 했어요 (상태 ${f.state})`)); // 🐞 v226.14 아직 걸려 있을 수 있음 → 잔고로 맞춤
      this._done(st, it);
      if (sk && f.vol > 0 && ob0?.bid > 0) exNote('sell', 'mkt', ob0.bid, f.funds / f.vol, { m: pos.market });
      return this._shift(st, pos.market, { proceeds: f.funds - f.fee, avg: f.vol ? f.funds / f.vol : price, fee: f.fee, qty: f.vol, uuid: o.uuid, ...(ob0 ? { ob: { bid: ob0.bid, ask: ob0.ask } } : {}), ...(sk ? { ex: { sty: 'mkt' } } : {}) });
    } catch (e) {
      if (!e.unknown) { this._done(st, it); throw e; }
      // 🔧 v211 검사: 💸 지정가가 아직 걸려 있을 수 있음 → 잔고(걸린 코인은 빠짐)로 '판 것'으로 보지 않음 · 기록을 남겨 다음 매도 때 취소부터 확인
      if (e.lsOpen) { it.ls = e.lsOpen; FLIGHT.delete(it.id); this._save(); throw e; }
      let a;
      try { a = await this.api.accounts(); } catch { FLIGHT.delete(it.id); throw e; } // 기록은 남김 → 다음 매도 때 먼저 확인
      const f = this._soldFrom(it, bal(a, pos.market.slice(4)), bal(a, 'KRW'), qty, price);
      if (f || !e.timeout) this._done(st, it);
      else FLIGHT.delete(it.id); // ⏱ 시간 초과: 빗썸이 늦게 처리할 수 있음 → 기록을 남겨 다음 매도 때 먼저 잔고로 다시 확인 (두 번 팔지 않게)
      if (f) return this._shift(st, pos.market, f);
      throw e; // 안 팔렸음 → 예전처럼 다시 시도
    }
  }
  // 💸 결과를 모르는 지정가 매도: 그 주문(모르면 빗썸 대기 주문 중 같은 양 · 기록 뒤 낸 것)을 취소하고 done·cancel 확인 → true · 못 하면 false
  async _lsClear(market, it) {
    let us = typeof it.ls === 'string' && it.ls !== '?' ? [it.ls] : null;
    if (!us) {
      let w; try { w = await this.api.orders({ market, state: 'wait', limit: 100 }); } catch { return false; }
      us = (w || []).filter(o => o?.side === 'ask' && Date.parse(o.created_at) >= it.at - 5e3 && Math.abs(+o.volume - it.qty) <= 1e-8 + it.qty * 1e-6).map(o => o.uuid);
    }
    for (const u of us) {
      let ok = false;
      for (let i = 0; i < 3 && !ok; i++) {
        if (i) await sleep(300);
        try { await this.api.cancel(u); } catch { /* 이미 끝났을 수 있음 */ }
        let x = null; try { x = await this.api.order(u); } catch { x = null; }
        ok = x?.state === 'done' || x?.state === 'cancel';
      }
      if (!ok) return false;
    }
    return true;
  }
  // 앱이 판 만큼 같은 코인의 결과 모르는 매수 기록 기준을 옮김 (나중에 잔고로 맞출 때 판 코인을 '안 산 것'으로 보지 않게)
  _shift(st, market, f) {
    // 🔧 v222 검사: 남은 매도 기록(걸려 있을 수 있는 지정가)도 옮김 → 지금 판 코인을 그 주문이 '판 것'으로 잘못 보지 않게
    if (f.qty > 0) for (const x of this._st(st).orderIntents || []) if ((x.side === 'bid' || x.side === 'ask') && x.market === market && Number.isFinite(x.coinBefore)) { x.coinBefore -= f.qty; x.krwBefore += f.proceeds; }
    this._save();
    return f;
  }
  // 오래된 매도 기록: 빗썸에서 앱 주문이 체결됐으면 그 결과, 못 찾거나 목록을 못 읽으면 null (잔고가 준 것은 대표님 매도일 수 있음)
  async _ownSold(it, maxQty, price) {
    let o;
    try { o = await this._ownFill(it, price); } catch { return null; }
    const qty = Math.min(o.vol, maxQty), k = qty / o.vol;
    if (!(qty > 0) || !(o.funds > 0)) return null;
    return { proceeds: (o.funds - o.fee) * k, avg: o.funds / o.vol, fee: o.fee * k, qty, recon: true, ...(it.reason ? { why: it.reason } : {}) };
  }
  // 매도 전 기록과 지금 잔고 비교: 코인이 준 만큼 팔린 것. 원화가 는 만큼이 가격과 맞으면 그걸로, 아니면 시세로
  _soldFrom(it, have, krw, maxQty, price) {
    const drop = it.coinBefore - have, qty = Math.min(drop, maxQty);
    if (!(qty > 0) || qty * price < RECON.dustKRW) return null;
    const fee = this.cfg.feePct / 100, got = (krw - it.krwBefore) * qty / drop;
    const ok = got > 0 && price > 0 && Math.abs(got / (qty * price * (1 - fee)) - 1) <= RECON.krwTol;
    const proceeds = ok ? got : qty * price * (1 - fee), avg = proceeds / (1 - fee) / qty;
    return { proceeds, avg, fee: avg * qty - proceeds, qty, recon: true, ...(it.reason ? { why: it.reason } : {}) };
  }
}

// 🔧 실제 주문 테스트: 빗썸에서 krw 원어치를 시장가로 사고 몇 초 뒤 전량 팝니다 (앱 기록·한도와 무관).
// 키·전달 서버·주문 권한·체결 조회가 실제로 되는지 확인하는 용도. 비용은 수수료와 호가 차이 (보통 수십 원).
export async function orderTest(api, { market = 'KRW-XRP', krw = 6000, wait = sleep, log = () => {} } = {}) {
  const acc = await api.accounts();
  const cash = +(acc.find(a => a.currency === 'KRW')?.balance || 0);
  if (cash < krw) throw new Error(`원화 잔고 ${Math.floor(cash).toLocaleString()}원이 ${krw.toLocaleString()}원보다 적습니다`);
  const before = +(acc.find(a => a.currency === market.slice(4))?.balance || 0);
  // 실제 수수료·시세로 (응답이 끊겨 잔고로 맞출 때 '안 사짐'으로 잘못 끝나지 않게)
  const px = +(await Promise.resolve(api.ticker?.(market)).catch(() => null))?.[0]?.trade_price || 0;
  const b = new Broker(api, { mode: 'live', feePct: 0.04, slippagePct: 0, limitBuy: false });
  log(`① ${market.slice(4)} ${krw.toLocaleString()}원 시장가 매수 주문…`);
  const buy = await b.buy({}, market, krw, px);
  log(`② 체결: ${buy.qty} 개, 평균 ${Math.round(buy.avg).toLocaleString()}원`);
  await wait(2000);
  log('③ 같은 양 시장가 매도 주문…');
  let sell;
  try { sell = await b.sell({}, { market, qty: buy.qty, mode: 'live' }, buy.avg); }
  catch (e) { throw new Error(`매수는 됐지만 매도에 실패했습니다 (${e.message}). 빗썸 앱에서 ${market.slice(4)}를 직접 팔아 주세요.`); }
  if (!(sell.qty > 0)) throw new Error(`매수는 됐지만 매도가 체결되지 않았습니다. 빗썸 앱에서 ${market.slice(4)} 잔고를 확인해 주세요.`);
  return { market, buy, sell, pnl: Math.round(sell.proceeds - buy.cost), before };
}
