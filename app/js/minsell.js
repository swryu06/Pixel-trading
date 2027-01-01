// 🧱 v228.240 못 파는 코인 막기 (대표님 지시 '5000원 밑으로 떨어져 못 파는 일 막으라고')
//  원인: 크기가 여러 번 줄어 딱 5,000원에 사면, 조금만 떨어져도 빗썸 최소 주문(5,000원) 밑 → 손절이 안 나가고 장부에서만 지워짐
//  ① 새 매수는 6,000원부터 (손절선에 닿아도 5,150원↑ 남게 · 손절이 아주 멀면 더 크게) · 한 코인 한도에 안 맞으면 안 삼
//  ② 나눠 사기 한 조각도 6,000원↑ (안 되면 조각 수를 줄임) · 주문이 조금만 체결돼 5,600원 밑이면 바로 5,000원어치 채움
//  ③ 보유가 5,100원 밑으로 내려가면 팔 수 있을 때 바로 전부 정리
//  ④ 그래도 남은 것은 적어 두고, 앱이 그 코인을 다음에 전부 팔 때 같이 팖 · 값이 올라 5,100원↑ 이면 혼자 팖 (적어 둔 양만 · 대표님 코인은 안 건드림)
//  실전만 · 엔진·브로커 본문은 그대로 (바깥에서 감쌈) · 비상 정지·하루 한도·한 코인 한도 확인은 그대로 지남 · AI 0원
import * as S from './store.js';
import * as J from './journal.js';
import { EXIT_LABEL } from './engine-rules.js';
import { lotClamp } from './lotbal.js';
import { mkTop } from './tkmaker.js';

export const MS = Object.freeze({ buy: 6000, keep: 5150, small: 5600, min: 5000, topTo: 7000, exit: 5100, seedMs: 3 * 86400e3, tickMs: 60e3, key: 'dustLeft' });
EXIT_LABEL.minsell ||= '최소 금액 전 정리';
const f0 = n => Math.round(n).toLocaleString('ko-KR'), nm = m => String(m).replace(/^KRW-/, '');
// 새 매수 바닥 (순수): 손절선에서도 5,150원↑
export const msFloor = stopPct => Math.max(MS.buy, Math.ceil(MS.keep / (1 - Math.min(50, Math.max(0, +stopPct || 0)) / 100)));
// 나눠 사기: 조각이 6,000원↑ 이 되게 · 두 조각도 안 되면 한 번에
export function msSplit(pk, krw) {
  if (pk?.sty !== 'split') return pk;
  const n = Math.min(Math.max(2, pk.n || 2), Math.floor(krw / MS.buy));
  return n >= 2 ? { ...pk, n } : { ...pk, ...(pk.first || {}), sty: pk.first?.sty === 'lim' ? 'lim' : 'mkt', n: undefined };
}
const load = () => { try { return S.load(MS.key, null) || { seed: 0, m: {} }; } catch { return { seed: 1, m: {} }; } };
const put = v => { try { S.save(MS.key, v); } catch { /* 다음에 */ } };
export const msLeft = () => load().m;
export function msAdd(market, qty, extra = {}) { if (!(qty > 0)) return; const v = load(), o = v.m[market]; v.m[market] = { ...o, ...extra, qty: (+o?.qty || 0) + qty, at: Date.now() }; put(v); }
function msSet(market, qty) { const v = load(); if (!v.m[market]) return; if (qty > 1e-8) v.m[market].qty = qty; else delete v.m[market]; put(v); }
// 이 기능 전에 남은 것: 일지의 찌꺼기 정리 줄 (최근 3일 · 양이 적힌 것) · 지갑과 맞을 때만 씀 (sure 0)
export function msSeed(trades, now = Date.now()) {
  const m = {};
  for (const t of trades || []) if (t?.gone && t.dust && t.mode === 'live' && +t.mr?.q > 0 && now - Date.parse(t.at) < MS.seedMs) m[t.market] = { qty: (m[t.market]?.qty || 0) + +t.mr.q, at: now, seed: 1 };
  return m;
}
const live = (e, m) => (e.st?.positions || []).filter(p => p.market === m && p.mode === 'live');
const intent = (e, m) => (e.st?.orderIntents || []).some(x => x.market === m);

export function msInstall(e, { on = () => true, trades = () => J.trades() } = {}) {
  const b = e?.broker; if (!b || e.__msOn) return false; e.__msOn = true;
  const ok = () => { try { return on() && !e.roOn && b.live; } catch { return false; } };
  const say = t => { try { e.ui?.say?.('WATCH', t); } catch { /* 말만 */ } };
  const mine = plan => plan?.posId && (e.st?.positions || []).some(p => p.id === plan.posId);
  // 한 코인 한도 안인가 (cost: 지금 산 돈 포함 새 보유 전체)
  const room = (m, krw, plan) => { const cap = (+e.cfg.capitalKRW || 0) * (+e.cfg.maxPositionPct || 0) / 100; if (cap > 0 && krw > cap) return false; const c = typeof e.lotCap === 'function' ? lotClamp(e, m, krw, plan) : { krw }; return !c.no && c.krw >= krw; };
  // ① 매수 바닥 (주문 바로 앞 관문)
  const p0 = b.preBuy;
  b.preBuy = async (m, krw, px, plan) => {
    const g = p0 ? await p0(m, krw, px, plan) : '';
    if (!ok() || (typeof g === 'string' && g) || mine(plan) || !(krw >= MS.min)) return g;
    const want = Math.max(krw, +g?.krw || 0), need = msFloor(plan?.stopPct); if (want >= need) return g;
    if (!room(m, need, plan)) return `🧱 ${f0(want)}원은 떨어지면 못 파는 금액이고 ${f0(need)}원은 한 코인 한도를 넘어 안 삼`;
    return { ...(g && typeof g === 'object' ? g : {}), krw: need };
  };
  // ② 조각 크기 · 조금만 체결된 것 채우기 (같은 주문 기록 안에서 → 결과를 몰라도 전체를 잔고로 맞춤)
  const k0 = b.pickBuy; if (typeof k0 === 'function') b.pickBuy = async function (m, krw, ...a) { const r = await k0.call(this, m, krw, ...a); return ok() ? msSplit(r, krw) : r; };
  const IN = new WeakSet();
  for (const [f, pi] of [['_exBuy', 5], ['_stepBuy', 5], ['_makerBuy', 6], ['_limitFirst', 4]]) {
    const o = b[f]; if (typeof o !== 'function') continue;
    b[f] = async function (m, krw, it, ...a) {
      if (!it || IN.has(it) || !ok()) return o.call(this, m, krw, it, ...a);
      IN.add(it);
      try {
        const r = await o.call(this, m, krw, it, ...a), plan = a[pi - 3] || {};
        if (!r || !(r.qty > 0) || mine({ posId: it.posId }) || r.qty * r.avg >= MS.small) return r;
        const top = Math.max(MS.min, Math.ceil(MS.topTo - r.cost));
        if (!room(m, r.cost + top, plan)) return r;
        // 💱 v228.265 유진 '지정가만' 주문도 이 채우기만은 지나가게 (안 채우면 5,000원 밑이라 손절을 못 함)
        let t; try { t = await mkTop(m, async () => {
          await this._lastNo(m, plan); // 멈춤·하루 한도에 막히면 더 안 삼
          it.krw += Math.max(0, Math.ceil(r.cost + top - it.krw)); this._save();
          return this._marketBuy(m, top);
        }); } catch (x) { if (x.unknown) throw x; return r; }
        say(`🧱 ${plan.name || nm(m)}: ${f0(r.cost)}원만 사져서 나중에 못 팔 수 있어 ${f0(t.cost)}원 더 채웠어요.`);
        const qty = r.qty + t.qty;
        return { ...r, qty, avg: (r.avg * r.qty + t.avg * t.qty) / qty, cost: r.cost + t.cost, fee: r.fee + t.fee };
      } finally { IN.delete(it); }
    };
  }
  // 지갑에서 앱 보유를 뺀 양 (다른 주문에 묶인 게 있으면 모름 → null)
  const extra = async m => { const a = ((await b.api.accounts()) || []).find(x => x.currency === nm(m)); if (+a?.locked > 0) return null; return (+a?.balance || 0) - live(e, m).reduce((s, p) => s + (+p.qty || 0), 0); };
  // 적어 둔 양이 지갑에 정말 있나 → 팔 수 있는 양 (대표님이 파셨으면 지움)
  const check = async m => {
    const L = load().m[m]; if (!L) return 0; const x = await extra(m); if (x == null) return 0;
    if (x < L.qty * 0.98 || (L.seed && x > L.qty * 1.03)) { msSet(m, 0); return 0; }
    return Math.min(L.qty, x);
  };
  // ④ 팔 때 남은 것도 같이
  const s0 = b.sell;
  b.sell = async function (st, pos, price, why = '', opt = {}) {
    if (pos?.mode !== 'live' || opt?.whole === false || !ok()) return s0.call(this, st, pos, price, why, opt);
    const m = pos.market; let ride = 0;
    if (load().m[m] && !intent(e, m)) try { ride = await check(m); } catch { ride = 0; }
    const q = +pos.qty, r = await s0.call(this, st, ride > 0 ? { ...pos, qty: q + ride } : pos, price, why, opt);
    if (r?.gone) { if (r.dust && !pos.left) { msAdd(m, q); say(`🧱 ${pos.name || nm(m)} 남은 ${f0(q * price)}원어치를 적어 뒀어요. 다음에 이 코인을 팔 때 같이 팝니다.`); } return r; }
    if (r?.dustQty > 0) msAdd(m, r.dustQty);
    if (!(ride > 0) || !(r?.qty > q)) return r;
    const more = r.qty - q, k = q / r.qty; msSet(m, (load().m[m]?.qty || 0) - more);
    say(`🧱 ${pos.name || nm(m)}: 전에 못 팔고 남았던 ${f0(more * r.avg)}원어치도 같이 팔았어요.`);
    return { ...r, qty: q, proceeds: r.proceeds * k, fee: r.fee * k };
  };
  // ③ 5,100원 밑이면 바로 정리 · ④ 값이 올라 혼자 팔 수 있으면 팖
  let at = 0, busy = false;
  const t0 = e.tick;
  e.msTick = async function (now = Date.now()) {
    if (!ok() || busy) return; busy = true;
    try {
      for (const p of [...(this.st.positions || [])]) {
        const px = this.pxFresh(p.market), v = p.qty * px;
        if (p.mode !== 'live' || p.srv || p.hodl || p.adding || this.closing?.has(p.id) || !(v >= MS.min && v < MS.exit) || live(this, p.market).length > 1) continue;
        say(`🧱 ${p.name}: 평가 ${f0(v)}원 → 5,000원 밑이면 못 파니 지금 정리합니다.`); await this.close(p, 'minsell', px);
      }
      if (now - at < MS.tickMs) return; at = now;
      const v = load(); if (!v.seed) { v.seed = 1; v.m = { ...msSeed(trades(), now), ...v.m }; put(v); }
      for (const m of Object.keys(v.m)) {
        if (live(this, m).length || intent(this, m) || this.buyN > 0) continue;
        const q = await check(m); if (!(q > 0)) continue;
        const px = +((await this.api.ticker([m]).catch(() => []))?.[0]?.trade_price) || 0;
        if (!(q * px >= MS.exit) || live(this, m).length || intent(this, m)) continue;
        const r = await s0.call(b, this.st, { id: `left:${m}`, left: 1, market: m, name: nm(m), qty: q, mode: 'live' }, px, 'minsell', { whole: true });
        if (!r?.gone && r?.qty > 0) { msSet(m, q - r.qty); say(`🧱 ${nm(m)}: 못 팔고 남았던 ${f0(r.proceeds)}원어치를 팔았어요.`); }
      }
    } catch (x) { this.log?.(`🧱 남은 코인 확인 실패: ${x?.message || x}`); } finally { busy = false; }
  };
  if (typeof t0 === 'function') e.tick = async function (...a) { try { return await t0.apply(this, a); } finally { this.msTick().catch(() => {}); } };
  return true;
}
