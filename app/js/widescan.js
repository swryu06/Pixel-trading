// 🔭 v175 전체 코인 1단계 훑기 (코드 · AI 0원 · ⚙ wideScan 기본 켬 · ⚡스캘핑 · 자동 코인 고르기일 때)
//  1단계: 빗썸 원화 코인 전부를 이미 받은 시세(한 번에 100개씩)로만 봄 → 요청 늘지 않음
//    · 거래 규모 문턱: 24시간 거래대금 ≥ ⚙ wideMinKRW (기본 3억 원) · 호가를 받은 코인은 1호가 차이 ≤ 0.5%
//    · 점수 = 최근 1시간 돈 몰림 순위 + 24시간 거래대금 순위 × 0.5 + 15분·5분 움직임(엔진 1분 시세 기록) + (🌏 증명된 '바이낸스 먼저' 가점)
//  2단계: 점수 상위 deep 개(기본 30)만 봉(15분·1시간·5분)을 받아 시완이 깊게 봄 (고른 코인 · 박스 돌파로 부른 코인은 늘 포함)
//  3단계: 회의 (예전 그대로)
//  스캔마다 빗썸 요청 수를 세어 기록에 남김 (snapshot reqN)
const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const WS = { deep: 30, minKRW: 3e8, top: 20, maxSpread: 0.5, liq: 15 }; // 🔧 v199 liq: 깊게 볼 자리 중 거래대금만으로 고르는 수 (이미 오른 코인만 뽑히지 않게)
export const wideOn = cfg => cfg?.wideScan !== false && cfg?.coinMode !== 'only';
export const wideMin = cfg => { const v = +cfg?.wideMinKRW; return fin(v) && v >= 1e8 ? v : WS.minKRW; }; // 1억 아래로는 안 내림 (예전 안전선)
const pct = (a, b) => (a > 0 && b > 0 ? (a / b - 1) * 100 : null);
// 순위 → 0~1 (1 = 가장 큼)
function rankP(list, val) {
  const xs = list.map(t => [t.market, val(t)]).filter(([, v]) => fin(v)).sort((a, b) => b[1] - a[1]);
  const n = xs.length, out = {};
  xs.forEach(([m], i) => { out[m] = n > 1 ? 1 - i / (n - 1) : 1; });
  return out;
}
// tradable: 경고·스테이블 뺀 티커 · o: { spreads, hourValue, px5, px15(5·15분 전 가격), kpf(market → 김프 숫자), bonus(증명된 가점), minKRW, deep, fav, focus }
export function stage1(tradable, o = {}) {
  const minKRW = fin(o.minKRW) ? o.minKRW : WS.minKRW, sp = o.spreads || {}, hv = o.hourValue || null;
  const thin = t => !(+t.acc_trade_price_24h >= minKRW), wide = t => sp[t.market] > WS.maxSpread;
  const liquid = tradable.filter(t => !thin(t) && !wide(t));
  const pv = rankP(liquid, t => +t.acc_trade_price_24h), ph = hv ? rankP(liquid, t => hv[t.market] ?? 0) : pv;
  const list = liquid.map(t => {
    const m = t.market, px = +t.trade_price, r5 = pct(px, o.px5?.[m]), r15 = pct(px, o.px15?.[m]);
    let kp = null; try { kp = o.kpf ? o.kpf(m) : null; } catch { kp = null; }
    const score = (ph[m] ?? 0) + 0.5 * (pv[m] ?? 0) + (fin(r15) ? 0.3 * clamp(r15, -3, 3) / 3 : 0) + (fin(r5) ? 0.2 * clamp(r5, -2, 2) / 2 : 0) + (o.bonus && kp?.f === -1 ? 0.5 : 0);
    return { market: m, score: +score.toFixed(3), v24: Math.round(+t.acc_trade_price_24h), hv: hv ? Math.round(hv[m] ?? 0) : null, r5: fin(r5) ? +r5.toFixed(2) : null, r15: fin(r15) ? +r15.toFixed(2) : null, ...(kp ? { kp } : {}) };
  }).sort((a, b) => b.score - a.score);
  const top = liquid.slice().sort((a, b) => b.acc_trade_price_24h - a.acc_trade_price_24h).slice(0, WS.top).map(t => t.market);
  const hot = hv ? liquid.filter(t => hv[t.market] > 0).sort((a, b) => hv[b.market] - hv[a.market]).slice(0, WS.top).map(t => t.market).filter(m => !top.includes(m)) : [];
  const ok = new Set(tradable.map(t => t.market)), deepN = fin(o.deep) && o.deep > 0 ? o.deep : WS.deep;
  const liqS = new Set(liquid.map(t => t.market)); // 💪 v228.91 혼자 강한 코인 (실전일 때만 엔진이 넘김 · 거래대금·호가 차이 기준 통과만 · 최대 2개)
  const must = [...new Set([...(o.fav || []), ...(o.focus || []).filter(m => ok.has(m)), ...(Array.isArray(o.strong) ? o.strong.filter(m => liqS.has(m)).slice(0, 2) : [])])];
  //  🔧 v199 쫓기 치우침 줄임: 점수(돈 몰림·움직임) 순은 deep − liq 개까지 · 남은 liq 자리는 24시간 거래대금 순 (움직임 안 봄) → 그래도 남으면 점수 순
  const liqN = Math.min(WS.liq, Math.floor(deepN / 2)), byV = liquid.slice().sort((a, b) => b.acc_trade_price_24h - a.acc_trade_price_24h).map(t => t.market), cap = Math.max(deepN, must.length);
  const pool = [...must];
  for (const x of list) { if (pool.length >= Math.max(deepN - liqN, must.length)) break; if (!pool.includes(x.market)) pool.push(x.market); }
  for (const m of [...byV, ...list.map(x => x.market)]) { if (pool.length >= cap) break; if (!pool.includes(m)) pool.push(m); }
  return { pool, list, top, hot, all: tradable.length, liquidN: liquid.length, thinN: tradable.filter(thin).length, wideN: tradable.filter(t => !thin(t) && wide(t)).length };
}
// 요청 세기: api 의 함수 부름마다 1 (재시도·형식 바꿔 다시 받기는 빼고 '부른 수')
export function countApi(api) {
  const c = { n: 0, by: {} };
  const p = new Proxy(api, { get(t, k) { const v = t[k]; if (typeof v !== 'function') return v; return (...a) => { c.n++; c.by[k] = (c.by[k] || 0) + 1; return v.apply(t, a); }; } });
  return { api: p, c };
}
// 하루 기록 (화면용 · 메모리): 최근 스캔 요청 수
export const wideLog = [];
export function wideNote(x) { wideLog.push({ at: Date.now(), ...x }); while (wideLog.length > 30) wideLog.shift(); }
