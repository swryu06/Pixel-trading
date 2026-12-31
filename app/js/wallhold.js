// 🧱 v228.224 목표 앞 매도벽: 회의 중 20초 유지 확인 + 벽 바로 아래로 목표 낮추기 (대표님 확정 규칙 · 코드 · AI 0원)
//  ① 회의가 시작되면 큰 매도벽(neutcap.js askWalls)이 보인 후보의 호가를 뒤에서 4초마다 봄 (회의는 안 기다림 · 공개 시세 · 여러 코인을 한 번에)
//     20초 넘게 계속 있던 벽만 진짜 · 그새 사라진 벽은 뺌 · 20초를 못 채웠거나 호가를 못 받았으면 예전처럼 벽으로 봄
//  ② 진짜(또는 아직 모름) 벽이 목표 앞이면 목표 = 벽 −0.1% (호가 한 칸이 0.1%보다 크면 한 칸 아래) · 손절선은 그대로
//     목표 +0.6%↑ 그리고 손익비(목표÷손절) 1.5배↑ 일 때만 매수 · 못 맞추면: 진짜 벽 = 안 삼 · 아직 모름 = 예전 길 (서진 기각·코드 점검이 정함)
//     주문 직전 크기 계산(risk.js sizePlan)도 plan.wt 를 보고 목표를 벽 위로 다시 올리지 않고, 두 조건이 깨졌으면 안 삼
//  ⚙ neutCap 'off' 면 전부 예전 그대로
import { askWalls, wallOn, ncMode } from './neutcap.js';
import { tickFilt, tickWiden } from './tickfix.js';
export const WH = Object.freeze({ everyMs: 4e3, holdMs: 20e3, freshMs: 12e3, maxMs: 10 * 60e3, still: 0.5, padPct: 0.1, tpMin: 0.6, rrMin: 1.5 });
const S = new Map(); // 코인 → { at(마지막 호가), t0, r: Map(값 → { first, last, k }) }
let API = null, TM = null, GEN = 0;
export const whReset = () => { S.clear(); GEN++; clearTimeout(TM); TM = null; };

// 호가 한 번 (순수 · 1초에 여러 번 와도 됨)
export function whFeed(m, ob, now = Date.now()) {
  const U = Array.isArray(ob?.orderbook_units) ? ob.orderbook_units : []; if (!m || U.length < 5) return null;
  const lv = new Map(U.map(u => [+u?.ask_price, Math.round((+u?.ask_price || 0) * (+u?.ask_size || 0))])), top = Math.max(...lv.keys());
  let s = S.get(m); if (!s) S.set(m, s = { at: 0, t0: now, r: new Map() });
  if (s.at && now - s.at > WH.freshMs) { s.r.clear(); s.t0 = now; } // 오래 못 봤으면 처음부터
  s.at = now;
  const seen = new Set(askWalls(ob).map(w => w.p));
  for (const [p, x] of s.r) if (!seen.has(p) && p <= top && !((lv.get(p) || 0) >= x.k * WH.still)) s.r.delete(p); // 사라짐·반 밑으로 줆 (보이는 호가 밖이면 모름 → 그대로 두되 시간은 안 늘림)
  for (const [p, k] of lv) { const x = s.r.get(p); if (x) { x.last = now; x.k = Math.max(x.k, k); } else if (seen.has(p)) s.r.set(p, { first: now, last: now, k }); }
  return s;
}
// 지금 믿을 벽 → [{ p, k, h }] (h 1: 20초 유지 확인 · 0: 아직 모름) · 못 봤으면 null (회의 자료의 벽 그대로)
export function whWalls(m, now = Date.now()) {
  const s = S.get(m); if (!s || now - s.at > WH.freshMs) return null;
  return [...s.r].map(([p, x]) => ({ p, k: x.k, h: x.last - x.first >= WH.holdMs && now - x.last <= WH.freshMs ? 1 : 0 })).sort((a, b) => a.p - b.p).slice(0, 3);
}
// 후보의 벽 목록을 확인한 것으로 바꿈 (확인 못 했으면 그대로)
export function whUse(pick, now = Date.now()) { const w = pick ? whWalls(pick.market, now) : null; if (w) pick.aw = w; return w; }

export function whStart(cfg, picks, now = Date.now()) {
  whReset(); if (ncMode(cfg) === 'off' || !API?.orderbook) return 0;
  const ms = [...new Set((picks || []).filter(p => p?.market && p.aw?.length).map(p => p.market))]; if (!ms.length) return 0;
  const gen = GEN, end = now + WH.maxMs, api = API;
  const go = async () => {
    if (gen !== GEN || Date.now() > end) return;
    try { const r = await api.orderbook(ms); if (gen === GEN) for (const ob of r || []) if (ms.includes(ob?.market)) whFeed(ob.market, ob); } catch { /* 못 받으면 예전처럼 벽으로 봄 */ }
    if (gen === GEN) { TM = setTimeout(go, WH.everyMs); TM?.unref?.(); }
  };
  go(); return ms.length;
}

// 벽 바로 아래 값 (호가 칸에 맞춤)
export function whUnder(p) {
  const tk = tickFilt(p), v = tk / p * 100 > WH.padPct + 1e-9 ? p - tk : Math.floor(p * (1 - WH.padPct / 100) / tk + 1e-6) * tk;
  return +v.toPrecision(12);
}
const won = v => (+v).toLocaleString('ko-KR', { maximumFractionDigits: 8 });
// 계획 → { plan, w, h, no } | null(목표 앞에 벽 없음) · 손절선은 절대 안 바꿈 · no: 조건을 못 맞춘 이유
export function whFix({ cfg, pick, plan, minStop = 0 } = {}) {
  if (ncMode(cfg) === 'off') return null;
  const px = +pick?.ticker?.price, stop = +plan?.stop_price, w = plan ? wallOn(pick, plan.target_price) : null;
  if (!w || !(px > 0) || !(stop > 0 && stop < px)) return null;
  const tg = whUnder(w.p), tp = (tg / px - 1) * 100, sp = tickWiden(px, Math.max((1 - stop / px) * 100, minStop)).stopPct, r = v => Math.round(v * 100) / 100;
  const no = tp < WH.tpMin - 1e-9 ? `벽 아래 목표가 +${r(tp)}%뿐 (최소 +${WH.tpMin}%)` : tp / sp < WH.rrMin - 1e-9 ? `벽 아래 목표면 손익비 ${r(tp / sp)}배 (최소 ${WH.rrMin}배)` : '';
  if (no) return { plan, w, h: w.h === 1, no };
  const line = `🧱 매도벽 ${won(w.p)}원(${Math.round(w.k / 1e4).toLocaleString('ko-KR')}만 원${w.h === 1 ? ' · 20초 유지 확인' : ' · 유지 확인 못 함'}) → 목표 ${won(tg)}원(+${r(tp)}%)으로 낮춤 · 손절 그대로 · 손익비 ${r(tp / sp)}배`;
  return { plan: { ...plan, target_price: tg, wt: { p: w.p, tg }, calc: [...(plan.calc || []).filter(x => !String(x).startsWith('🧱 매도벽')), line] }, w, h: w.h === 1, no: '', line };
}
export const whNoSay = (nm, x) => `${nm}: 🧱 목표 앞 매도벽 ${won(x.w.p)}원이 20초 넘게 버팀 · ${x.no} → 안 삽니다`;

export function whInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.whInst) return; P.whInst = 1;
  const c0 = P.cycle, p0 = P.propose;
  if (typeof c0 === 'function') P.cycle = function (...a) { API = this.api || null; return c0.apply(this, a); };
  // 🐘 4시간 계획은 손절·목표가 따로라 단타 벽 목표를 안 씀 (예전 그대로)
  if (typeof p0 === 'function') P.propose = Object.assign(function (res, ...a) { try { if (res?.bigIn && res.big4 && res.plan?.wt) { const { wt: _w, ...pl } = res.plan; res.plan = pl; } } catch { /* 그대로 */ } return p0.call(this, res, ...a); }, p0);
}
export const whApi = api => { API = api; }; // 시험용
