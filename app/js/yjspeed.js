// ⏱🧱 v228.232 실험칸 기록 2개 (기록만 · 진짜 주문·매도는 하나도 안 바꿈 · AI 0원 · 새 요청 0)
//  ① 유진 매수 지연: 신호 → 빗썸 주문 접수 → 체결까지 ms (실전 주문만) · 판 뒤 손익과 견줌
//  ② 매도벽 1틱 앞 익절: 들고 있는 코인 위에 20초 넘게 버틴 매도벽이 보이면 '벽 − 1틱' 에 팔기를 걸어 둔 것으로 침
//     매수호가가 그 값까지 와야 팔린 것 · 닿기 전에 벽이 사라지면 취소 · 비용 빼고 +0.1% 가 안 되는 벽은 안 씀 · 지난 호가 기록은 없어 지금부터 쌓임
import { load, save, roWatch } from './store.js';
import { tkCost } from './techlanes.js';
import { wallsNow } from './wall.js';
import { tickAt } from './tickat.js';
export const SP = Object.freeze({ key: 'yjSpeedSt', keep: 320, minNet: 0.1, everyMs: 1000, sigMax: 60e3, cut: [2e3, 5e3, 10e3] });
const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), arr = v => (Array.isArray(v) ? v : []), r3 = x => Math.round(x * 1e3) / 1e3;
export const spVia = via => via === 'desk' || via === 'sqzh' || String(via || '').startsWith('tk:');
export const spLoad = () => { let v; try { v = load(SP.key, null); } catch { v = null; } v = obj(v); return { t0: +v.t0 || 0, lat: obj(v.lat), wall: obj(v.wall) }; };
const cutKeep = o => Object.fromEntries(Object.entries(o).slice(-SP.keep));
const put = (k, id, row, now) => { const s = spLoad(); s.t0 ||= now; s[k] = cutKeep({ ...s[k], [id]: row }); save(SP.key, s); };
const off = e => roWatch() || !!e?.roOn;

// ── ① 지연 ──
export const latRow = x => (x && x.a >= x.s && x.f >= x.a ? [Math.round(x.a - x.s), Math.round(x.f - x.a)] : null);
export const latPairs = (notes, L) => arr(notes).filter(n => Array.isArray(L[n?.id]) && n.d != null && Number.isFinite(+n.d)).map(n => ({ d: +n.d, a: L[n.id][0], f: L[n.id][1], t: L[n.id][0] + L[n.id][1] }));
export function latBands(P) { const E = [0, ...SP.cut, Infinity]; return E.slice(1).map((hi, i) => ({ ko: hi === Infinity ? `${E[i] / 1e3}초 넘게` : i ? `${E[i] / 1e3}~${hi / 1e3}초` : `${hi / 1e3}초 안`, xs: P.filter(p => p.t >= E[i] && p.t < hi).map(p => p.d) })); }
const CUR = new Map(); // 사는 중인 코인 → { s, a }
function apiMark(api) { // 주문 함수는 그대로 부르고 그대로 돌려줌 (접수된 시각만 옆에서 적음)
  if (!api || api.__sp) return; api.__sp = 1;
  for (const k of ['buyLimit', 'buyMarketKRW']) { const o = api[k]; if (typeof o !== 'function') continue; api[k] = function (...a) { const p = o.apply(this, a), c = CUR.get(a[0]); if (c && !c.a && typeof p?.then === 'function') p.then(() => { c.a ||= Date.now(); }, () => {}); return p; }; }
}

// ── ② 매도벽 1틱 앞 ── st: { q, w, k } | null · 호가 한 번 → { st, hit? }
export function wtStep(st, { e, tg, bid, W, tick, c2 }) {
  if (!(e > 0) || !(bid > 0)) return { st };
  if (st && bid >= st.q - 1e-12) return { st: null, hit: r3((st.q / e - 1) * 100 - c2) };
  if (!W?.fresh) return { st };
  const w = arr(W.ask).find(x => x.p > bid && (!(tg > 0) || x.p <= tg)); if (!w) return { st: null };
  if (st && st.w === w.p) return { st };
  const q = +(w.p - tick(w.p)).toPrecision(12);
  return { st: q > bid && (q / e - 1) * 100 - c2 >= SP.minNet - 1e-9 ? { q, w: w.p, k: w.krw } : null };
}
export const wtPairs = (notes, s) => arr(notes).filter(n => s.t0 > 0 && n?.a >= s.t0 && n.d != null && Number.isFinite(+n.d)).map(n => { const v = s.wall[n.id]?.[0]; return { d: +n.d, x: v ?? +n.d, cut: v == null ? 0 : 1 }; });
const WS = new Map(), AT = new Map();
export const spReset = () => { WS.clear(); AT.clear(); CUR.clear(); };
export function spBook(eng, b, now = Date.now()) {
  const m = b?.market; if (!m || off(eng)) return 0;
  const P = arr(eng?.st?.positions).filter(p => p?.market === m && p.mode === 'live' && spVia(p.via) && !p.partialDone); if (!P.length || now - (AT.get(m) || 0) < SP.everyMs) return 0;
  AT.set(m, now); if (WS.size > 60) WS.clear();
  const u = b.units?.[0], bid = +(u?.bid_price ?? u?.bp), W = wallsNow(m, now), c = tkCost(eng.cfg), done = spLoad().wall; let n = 0;
  for (const p of P) {
    if (done[p.id]) continue;
    const r = wtStep(WS.get(p.id) || null, { e: +p.entry, tg: +p.target, bid, W, tick: x => tickAt(m, x, now), c2: 2 * c.fee + c.slip }), k = WS.get(p.id)?.k || 0;
    if (r.st) WS.set(p.id, r.st); else WS.delete(p.id);
    if (r.hit != null) { put('wall', p.id, [r.hit, Math.round(k / 1e4), Math.round((now - p.openedAt) / 1e3)], now); n++; }
  }
  return n;
}

// ── 엔진 옆에 붙임 (실패해도 매매 그대로) ──
export function spInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.__sp) return; P.__sp = 1;
  const b0 = P.codeBuy, w0 = P.wallSee, t0 = P.tick;
  if (typeof b0 === 'function') P.codeBuy = function (...a) {
    let c = null; const o = a[0];
    try { if (o?.m && !o.add && spVia(o.via) && !off(this) && this.cfg?.mode === 'live') { const t = Date.now(), s = +a[1]; apiMark(this.api); c = { s: s > 0 && s <= t && t - s < SP.sigMax ? s : t, a: 0 }; CUR.set(o.m, c); } } catch { c = null; }
    const out = b0.apply(this, a);
    if (c) Promise.resolve(out).then(r => { if (CUR.get(o.m) === c) CUR.delete(o.m); const row = r?.pos ? latRow({ ...c, f: Date.now() }) : null; if (row && c.a) put('lat', r.pos.id, row, c.s); }).catch(() => { if (CUR.get(o.m) === c) CUR.delete(o.m); });
    return out;
  };
  if (typeof w0 === 'function') P.wallSee = function (...a) { const r = w0.apply(this, a); try { spBook(this, a[0]); } catch { /* 기록만 */ } return r; };
  if (typeof t0 === 'function') P.tick = function (...a) { try { if (!off(this) && !this.__spT) { this.__spT = 1; const s = spLoad(); if (!s.t0) { s.t0 = Date.now(); save(SP.key, s); } } } catch { /* 기록만 */ } return t0.apply(this, a); }; // 언제부터 셌는지
}
