// 🌊 v228.46 호가 깊이 충격 (안전장치 · 크기 줄이기만 · 그림자 없이 바로)
//  실전 매수 주문 직전 (회의·유진 데스크·코드 길 모두 · broker.buy 를 바깥에서 감쌈 · broker.js 는 비교 시험 때문에 그대로)
//  빗썸 호가(기존 조회 · 새 주소 없음)의 매도호가를 차례로 먹으며 주문 금액의 평균 체결가 → 충격 = (평균 − 최우선 매도호가) ÷ 최우선 매도호가
//  충격 > 0.10% → 충격 ≤ 0.10% 인 가장 큰 금액으로 줄임 · 그게 5,000원(빗썸 최소) 미만이거나 원래의 50% 미만이면 안 삼 ('호가 얇음 (충격 x%)' · 깔때기)
//  매수호가 대기(skip)만 호가를 건너지 않으니 안 봄 (유진 단계별·P1 은 남은 돈을 시장가로 → 봄) · 호가를 못 읽으면 예전 그대로
//  ⚙ depthCap 'on'(기본)|'off' · 한도 depthCapPct (기본 0.10 · 0.02~1)
import { Broker, noFill } from './broker.js';
import { load, save } from './store.js';
import { bookNow } from './book.js';

export const DC = Object.freeze({ cap: 0.10, minKRW: 6000 /* 🧱 v228.240 5,000원은 떨어지면 못 팖 */, minShare: 0.5, key: 'depthLog', keepDays: 14, keepLast: 30, popMs: 120e3 });
const fin = Number.isFinite;
export const dcOn = cfg => cfg?.depthCap !== 'off';
export const dcCap = cfg => { const v = +cfg?.depthCapPct; return fin(v) && v >= 0.02 && v <= 1 ? v : DC.cap; };
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);

// 매도호가 [[값, 수량] ...] (싼 것부터)
export function asksOf(units) {
  return (Array.isArray(units) ? units : []).map(u => [+(u?.ask_price ?? u?.ap), +(u?.ask_size ?? u?.as)]).filter(([p, s]) => p > 0 && s > 0).sort((a, b) => a[0] - b[0]);
}
// krw 만큼 매도호가를 먹음 → { best, avg, imp(%), full(보이는 호가로 다 채움), depth(보이는 호가 전체 원) }
export function walkAsks(asks, krw) {
  if (!asks.length || !(krw > 0)) return null;
  const best = asks[0][0], depth = asks.reduce((a, [p, s]) => a + p * s, 0);
  let rem = krw, qty = 0;
  for (const [p, s] of asks) { const take = Math.min(rem, p * s); qty += take / p; rem -= take; if (rem <= 1e-9) break; }
  if (rem > 1e-9) qty += rem / asks.at(-1)[0]; // 보이는 호가보다 큼: 남은 돈은 마지막 값으로 (실제는 더 나쁨 → full: false)
  const avg = krw / qty;
  return { best, avg, imp: +((avg / best - 1) * 100).toFixed(4), full: rem <= 1e-9, depth };
}
// 충격 ≤ cap 인 가장 큰 금액 (보이는 호가 안)
export function maxKrwAt(asks, cap) {
  if (!asks.length) return 0;
  const depth = asks.reduce((a, [p, s]) => a + p * s, 0);
  if (walkAsks(asks, depth).imp <= cap + 1e-9) return Math.floor(depth);
  let lo = 0, hi = depth;
  for (let i = 0; i < 50; i++) { const mid = (lo + hi) / 2; if (walkAsks(asks, mid).imp <= cap + 1e-9) lo = mid; else hi = mid; }
  return Math.floor(lo);
}
// 주문 하나 → { imp, krw(보낼 금액), max(한도 안 최대), cut, skip(안 살 이유) } · 호가 없으면 null
//  base: 50% 를 잴 원래 크기 (🧱 벽 관문이 키운 크기 말고 길이 정한 크기)
export function dcPlan(units, krw, cap = DC.cap, base = krw) {
  const asks = asksOf(units), w = walkAsks(asks, krw);
  if (!w) return null;
  const imp = +w.imp.toFixed(3), max = maxKrwAt(asks, cap);
  if (w.full && w.imp <= cap + 1e-9) return { imp, krw, max: Math.max(max, Math.floor(krw)), cut: false, skip: null };
  if (max < DC.minKRW || max < Math.min(krw, base) * DC.minShare) return { imp, krw: 0, max, cut: false, skip: `호가 얇음 (충격 ${imp.toFixed(2)}%)` };
  return { imp, krw: max, max, cut: true, skip: null, imp2: +walkAsks(asks, max).imp.toFixed(3) };
}
// 호가를 건널 수 있는 주문인지 · 🐞 v228.46 검사: 매수호가 대기(skip · 단계별 아님)만 안 건넘
//  유진 단계별(maker.step)·P1 매수호가(skip 아님)는 남은 돈을 매도호가 지정가·시장가로 삼 → 건넘
export const crosses = (b, plan = {}) => !(plan?.maker?.skip && !plan.maker.step && b.cfg?.limitBuy !== false && b.api?.buyLimit);

// ── 기록 (📋 현황판 · 하루 칸 14일 · 최근 30건) ─────────────────────────
export function dcLoad() { try { const s = load(DC.key, null); return s && typeof s === 'object' && s.days ? s : { days: {}, last: [] }; } catch { return { days: {}, last: [] }; } }
export function dcNote(ev, now = Date.now()) {
  try {
    const s = dcLoad(), d = (s.days[kstDay(now)] ||= { n: 0, over: 0, cut: 0, skip: 0 });
    d.n++; if (ev.cut || ev.skip) d.over++; if (ev.cut) d.cut++; if (ev.skip) d.skip++;
    if (ev.cut || ev.skip) { s.last = [{ at: now, m: ev.market, imp: ev.imp, from: ev.from, to: ev.to, ...(ev.skip ? { skip: 1 } : {}) }, ...(s.last || [])].slice(0, DC.keepLast); }
    const keep = new Set(Array.from({ length: DC.keepDays }, (_, i) => kstDay(now - i * 86400e3)));
    for (const k of Object.keys(s.days)) if (!keep.has(k)) delete s.days[k];
    save(DC.key, s);
  } catch { /* 기록만 */ }
}
export function dcLine(cfg, now = Date.now(), s = dcLoad()) {
  if (!dcOn(cfg)) return '🌊 호가 깊이 충격: 끔 (예전 크기 그대로)';
  const d = s.days?.[kstDay(now)] || { n: 0, over: 0, cut: 0, skip: 0 };
  return `🌊 호가 깊이 충격: 켬 (한도 ${dcCap(cfg).toFixed(2)}%) · 오늘 실전 매수 확인 ${d.n} · 줄임 ${d.cut} · 호가 얇아 안 삼 ${d.skip}`;
}
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const dcHtml = (cfg, now = Date.now()) => { try { return `<p class="note depthcap">${esc(dcLine(cfg, now))}</p>`; } catch { return ''; } };

// ── 브로커 감싸기 ─────────────────────────────────────────────────────
//  🐞 v228.46 검사: preBuy(📖 넓은 호가 30초 대기 · 🧱 벽 손절)를 먼저 한 번 돌린 뒤 그때 호가로 잼 (기다리기 전 호가는 낡음)
//  broker.buy 안의 preBuy 는 그 결과(plan.dcG)를 그대로 돌려줌 (두 번 안 기다림 · krw 는 여기서 정함)
function wrapPre(b) {
  if (b.preBuy?.dcW || typeof b.preBuy !== 'function') return;
  const p0 = b.preBuy;
  b.preBuy = Object.assign(async (m, krw, px, plan) => (plan?.dcPre ? plan.dcG : p0(m, krw, px, plan)), { dcW: 1 });
}
const hookSay = (b, ev) => { try { b.dcHook?.(ev); } catch { /* 알림만 */ } };
export function installDepthCap(P = Broker.prototype) {
  if (P.__depthCap) return;
  const b0 = P.buy;
  P.buy = async function (st, market, krw, price, plan = {}) {
    if (!this.live || !dcOn(this.cfg) || !crosses(this, plan) || !(krw > 0)) return b0.call(this, st, market, krw, price, plan);
    let g, pl = plan;
    if (typeof this.preBuy === 'function') {
      wrapPre(this);
      g = await this.preBuy(market, krw, price, plan);
      pl = { ...plan, dcPre: 1, dcG: g };
      if (typeof g === 'string' && g) return b0.call(this, st, market, krw, price, pl); // 안 삼 (broker 가 bookSkip 으로)
    }
    const want = g && typeof g === 'object' && g.krw > krw ? Math.floor(g.krw) : krw; // 🧱 벽 관문이 키운 크기까지 잼
    // 이미 받은 호가(5초 안 · 실시간·조회)가 주문을 다 덮으면 그걸로 · 아니면 빗썸 호가 조회 한 번 (기존 주소)
    const cached = bookNow(market)?.units || null, cw = cached ? walkAsks(asksOf(cached), want) : null;
    let units = cw?.full ? cached : null;
    if (!units) { try { const r = await this.api.orderbook(market), ob = Array.isArray(r) ? r[0] : null; units = ob?.orderbook_units || null; } catch { units = null; } }
    if (!units && cached) units = cached;
    const d = units ? dcPlan(units, want, dcCap(this.cfg), krw) : null;
    if (!d) return b0.call(this, st, market, krw, price, pl); // 호가를 못 읽으면 예전 그대로
    const ev = { market, name: plan?.name || market.slice(4), via: plan?.via || '', imp: d.imp, from: Math.floor(want), to: d.krw, cut: d.cut, skip: d.skip, imp2: d.imp2 };
    dcNote(ev);
    if (d.skip) { hookSay(this, ev); throw noFill(Object.assign(new Error(d.skip), { bookSkip: true, depthSkip: true })); }
    if (d.cut) hookSay(this, ev);
    // 보낼 금액은 krw 인자로 (broker 는 preBuy 의 더 큰 krw 만 받음 → dcG 에선 krw 뺌)
    if (pl.dcPre && g && typeof g === 'object') { const { krw: _k, ...g2 } = g; pl = { ...pl, dcG: g2 }; }
    const r = await b0.call(this, st, market, d.cut ? d.krw : want, price, pl);
    if (r && typeof r === 'object') { r.dc = { imp: d.imp, ...(d.cut ? { from: ev.from, to: d.krw, imp2: d.imp2 } : {}) }; hookSay(this, { ...ev, done: true }); }
    return r;
  };
  Object.defineProperty(P, '__depthCap', { value: true });
}
installDepthCap();

// ── 엔진 고리: 깔때기 · 채팅 · 매수 카드 '🌊 충격 x%' ─────────────────────
export function dcHookOf(eng) {
  return ev => {
    if (ev.done) { eng.dcLast = { name: ev.name, imp: ev.cut ? ev.imp2 : ev.imp, at: Date.now() }; return; }
    try { eng.fnLaneHit?.('depth', 'sig'); if (ev.skip) eng.fnLaneHit?.('depth', null, ev.skip); else eng.fnLaneHit?.('depth', 'buy'); } catch { /* 기록만 */ }
    const w = n => Math.round(n).toLocaleString();
    eng.ui?.say?.('GUARD', ev.skip ? `🌊 ${ev.name}: ${w(ev.from)}원이면 호가 충격 ${ev.imp}% → 줄여도 한도 안이 너무 작아 안 삽니다 (${ev.skip})`
      : `🌊 ${ev.name}: ${w(ev.from)}원이면 호가 충격 ${ev.imp}% → ${w(ev.to)}원으로 줄여 삽니다 (충격 ${ev.imp2}%)`);
  };
}
// 매수 팝업(카드)에 충격 붙이기 (같은 이름 · 2분 안)
export function dcPopWrap(eng) {
  const ui = eng?.ui; if (!ui || typeof ui.popup !== 'function' || ui.popup.dcW) return;
  const p0 = ui.popup;
  ui.popup = Object.assign(function (o, ...a) {
    try { const L = eng.dcLast; if (o?.kind === 'buy' && L && L.name === o.name && Date.now() - L.at <= DC.popMs && fin(L.imp)) { o = { ...o, dc: +L.imp.toFixed(2) }; eng.dcLast = null; } } catch { /* 카드만 */ }
    return p0.call(this, o, ...a);
  }, { dcW: 1 });
}
