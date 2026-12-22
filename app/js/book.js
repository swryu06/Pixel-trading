// 📖 v200 실시간 호가 (빗썸 웹소켓 2.0 'orderbook' · 업비트와 같은 모양: orderbook_units[ask_price, bid_price, ask_size, bid_size])
//  · 코인마다 지금 호가 차이(%) · 1호가 깊이(원) · 받은 시각 (5초 안이면 신선) · 웹소켓이 낡으면 조회(REST /v1/orderbook)로
//  · 평소 호가 차이: 10초에 한 번 표본 · 최근 60개 중앙값 (튄 값에 안 흔들림) · 폰에 저장
//  · 매수 관문: 지금 호가 차이 > max(평소 × 2, 0.25%) → 30초까지 3초마다 다시 봄 · 좁혀지면 삼 · 아니면 이유와 함께 안 삼
//  · 매도는 절대 안 기다림 (이 관문은 매수(broker.buy) 앞에만) · 호가를 모르면 막지 않음 (예전대로)
import { load, save } from './store.js';

export const BK = Object.freeze({ freshMs: 5000, wideMin: 0.25, wideK: 2, waitMs: 30000, stepMs: 3000, normEveryMs: 10000, normKeep: 60, normMin: 3, key: 'bookNorm', saveMs: 60e3 });
const fin = Number.isFinite;
const B = new Map(); // market → { bid, ask, bidSz, askSz, sp, depth, at, src }
let NORM = null, normSaved = 0;
const norms = () => { if (!NORM) { try { const v = load(BK.key, {}); NORM = v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { NORM = {}; } } return NORM; };

// 호가 한 줄 목록 → 1호가 { bid, ask, bidSz, askSz, sp(%), depth(원: 매도 1호가 × 수량) } (깨졌으면 null)
export function topOf(units) {
  const u = Array.isArray(units) ? units[0] : null;
  if (!u || typeof u !== 'object') return null;
  const ask = +(u.ask_price ?? u.ap), bid = +(u.bid_price ?? u.bp), askSz = +(u.ask_size ?? u.as), bidSz = +(u.bid_size ?? u.bs);
  if (!(ask > 0 && bid > 0) || bid > ask) return null;
  const mid = (ask + bid) / 2;
  return { bid, ask, bidSz: fin(bidSz) ? Math.max(0, bidSz) : 0, askSz: fin(askSz) ? Math.max(0, askSz) : 0, sp: +((ask - bid) / mid * 100).toFixed(4), depth: Math.round(ask * (fin(askSz) ? askSz : 0)) };
}
// 받은 호가 넣기 (웹소켓 · 조회)
export function bookPut(market, units, at = Date.now(), src = 'ws') {
  const t = topOf(units);
  if (!t || typeof market !== 'string') return null;
  const x = { ...t, at, src };
  B.set(market, x);
  normAdd(market, t.sp, at);
  return x;
}
// 신선한 호가 (5초 안) · 없으면 null
export function bookNow(market, now = Date.now()) { const b = B.get(market); return b && now - b.at <= BK.freshMs && now >= b.at - 60e3 ? b : null; }
export function bookClear() { B.clear(); NORM = {}; }
// 평소 호가 차이: 10초에 한 번 표본 · 최근 60개 중앙값
function normAdd(m, sp, at) {
  if (!fin(sp) || sp < 0) return;
  const n = norms(), r = (n[m] ||= { s: [], at: 0 });
  if (at - (r.at || 0) < BK.normEveryMs) return;
  r.at = at; r.s = [...(r.s || []), +sp.toFixed(4)].slice(-BK.normKeep);
  if (at - normSaved >= BK.saveMs) { normSaved = at; try { save(BK.key, n); } catch { /* 저장 못 해도 메모리로 */ } }
}
export function normSpread(market) {
  const s = norms()[market]?.s || [];
  if (s.length < BK.normMin) return null;
  const a = [...s].sort((x, y) => x - y), h = a.length >> 1;
  return +(a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2).toFixed(4);
}
// 넓다고 보는 선 (%) = max(평소 × 2, 0.25%)
export const wideLim = market => { const n = normSpread(market); return +Math.max(BK.wideMin, fin(n) ? BK.wideK * n : 0).toFixed(4); };
export const isWide = (b, market) => !!b && b.sp > wideLim(market) + 1e-9;

const pc = v => `${(+v).toFixed(2)}%`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
export const methods = {
  // ⚡ 실시간 호가 한 건 (realtime.js onBook)
  onRtBook(b) { try { bookPut(b.market, b.units, b.at || Date.now(), 'ws'); } catch { /* 호가는 보조 · 실패해도 매매 그대로 */ } },
  // 웹소켓 호가가 낡았으면 조회 한 번 (실패하면 null)
  async bookRest(market) {
    try {
      const r = await this.api.orderbook([market]);
      const o = (Array.isArray(r) ? r : [r]).find(x => x?.market === market) || (Array.isArray(r) ? r[0] : r);
      return o ? bookPut(market, o.orderbook_units, Date.now(), 'rest') : null;
    } catch { return null; }
  },
  async bookRead(market) { return bookNow(market) || (this.cfg.mode === 'live' ? await this.bookRest(market) : null); }, // 가상은 웹소켓 호가만 (조회 안 늘림)
  // 📖 매수 관문: '' = 사도 됨 · 글 = 안 사는 이유. 기다리는 동안 3초마다 다시 봄 (최대 30초)
  async bookGate(market, krw = 0) {
    if (this.cfg.bookGate === 'off' || this.cfg.mode === 'hand') return '';
    let b = await this.bookRead(market);
    if (!b || !isWide(b, market)) return '';
    const name = market.slice(4), lim = wideLim(market), n0 = normSpread(market), cnt = load('bookStats', {}) || {};
    this.ui?.say?.('GUARD', `📖 ${name} 호가 차이가 ${pc(b.sp)}로 넓어요 (평소 ${n0 == null ? '—' : pc(n0)} · 선 ${pc(lim)}). 좁혀지길 최대 ${BK.waitMs / 1e3}초 기다립니다 (매도는 안 기다림).`);
    const wait = this.bookSleep || sleep;
    for (let i = 0; i < Math.ceil(BK.waitMs / BK.stepMs); i++) {
      await wait(BK.stepMs);
      b = await this.bookRead(market);
      if (b && !isWide(b, market)) { cnt.ok = (cnt.ok || 0) + 1; save('bookStats', cnt); this.ui?.say?.('GUARD', `📖 ${name} 호가 차이가 ${pc(b.sp)}로 좁혀졌어요. 삽니다.`); return ''; }
    }
    cnt.skip = (cnt.skip || 0) + 1; save('bookStats', cnt);
    return `📖 ${name} 호가 차이 ${b ? pc(b.sp) : '모름'}가 ${BK.waitMs / 1e3}초 기다려도 선(${pc(lim)}) 아래로 안 좁혀져 사지 않습니다 (체결이 크게 밀릴 수 있음${krw > 0 && b?.depth > 0 && krw > b.depth ? ` · 1호가 ${b.depth.toLocaleString()}원 < 주문 ${Math.round(krw).toLocaleString()}원` : ''})`;
  },
};
