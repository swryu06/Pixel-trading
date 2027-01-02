// 🧮 v228.237 회의 직원 코드 전환 (대표님 확정 규칙 · AI 0원): 강혁·동헌·다인·태오·서진 + 민재·재윤·헌재
//  AI 로 남는 직원: 기찬(최종 후보만) · 영민(6시간에 한 번) · 민호는 v228.267 부터 코드 (minho.js)
//  기준 숫자는 전부 아래 MEET_CONFIG 한 곳 (계산 함수는 C 로 받음 → 나중에 청문회실이 바꿔 넣을 수 있음)
//  판정마다 { 입력, 결과, 이유 } 를 'meetCodeLog' 에 남김 (최근 LOG.keep 줄)
//  안 바꾸는 것: 보유 수 · 코인별 한도 · 하루 손실 한도 · 비상 정지 · 손절 뒤 쉬기 · 1회 주문 한도 · 큰 악재 차단 (엔진이 그대로 지킴)
//  ⚙ meetCode 'on'(기본) | 'off' 예전 방식 (Haiku)
import { load, save, roWatch } from './store.js';
import { ema } from './mtf.js';
import { tickFilt } from './tickfix.js';
import { tapeOf } from './tape.js';
import { bmState, upBad } from './buymore.js';
import { isMeetVia } from './meetfloor.js';

const frz = o => { for (const v of Object.values(o)) if (v && typeof v === 'object') frz(v); return Object.freeze(o); };
export const MEET_CONFIG = frz({
  bull: { minUpPct: 0.8, atrK: 1.8, bars15: 20, bars60: 12, hours: 24, volX: 1.5, buyPct: 58, costK: 3 /* 🗣 v228.254 */ },                         // 강혁
  bear: { wallX: 2.5, levels: 10, supNearPct: 0.4, wickPct: 55, wick1Pct: 70 /* 🗣 v228.254 1분봉 */, wickMinRangePct: 0.1 },                                  // 동헌
  plan: { maxStopPct: 1.2, minStopPct: 0.5 /* sim.js SCALP.stopMin 과 같게 */, costPct: 0.18 /* v228.281 회의 왕복 비용 통일 (예전 0.13) */, minRR: 1.2, minKRW: 6000, splitKRW: 10500, minTargetPct: 0.5 }, // 다인
  boost: { k: 1.5, score: 5, buy: 5, btc1h: -0.2, lossRun: 2, dayLeft: 0.5, coolMin: 30, need: 2, rsPct: 1.5, volX: 2, buyPct: 62, rr: 1.5 }, // 태오
  risk: { newsScore: -1.5, spreadPct: 0.25, bidLevels: 3, bidX: 2, wallNearPct: 0.5, wallX: 3, lowK: 0.5, wickK: 0.75 /* 🗣 v228.254 윗꼬리 하나뿐 */, minKRW: 6000 }, // 서진
  chart: { base: -0.5 /* 지난 회의 4,763줄에 대입해 예전 평균과 맞춤 (안 빼면 기준 넘는 코인이 36% 늘고 결과는 나빠짐) */, align: 0.25, rsiOk: [45, 68], rsiOkPt: 0.25, rsiHot: 75, rsiHotPt: -1, rsiCold: 30, rsiColdPt: -0.25, bbTop: 1, bbTopPt: -0.5, bbOk: [0.5, 0.95], bbOkPt: 0.25, bbLowPt: -0.25, volX: 1.5, volPt: 0.5 }, // 민재
  flow: { rankTop: 10, rankTopPt: 0.5, rankMid: 30, rankMidPt: 0.25, rankLow: 100, rankLowPt: -0.25, bidX: 1.5, bidPt: 0.5, buy1: 55, buy1Pt: 0.5, buy2: 60, buy2Pt: 1, spread1: 0.15, spread1Pt: -0.5, spread2: 0.25, spread2Pt: -1, kimchi: 1.5, kimchiPt: -0.5 }, // 재윤
  fut: { fundHot: 0.05, fundHotPt: -1, fundMax: 0.1, fundMaxPt: -1.5, fundNeg: -0.01, fundNegPt: 0.5, oiPct: 3, upUpPt: 0.5, upDownPt: -0.5, downUpPt: -0.5 }, // 헌재
  ace: { cheer: 3, waitMin: 60, dropMin: 90, keep: 300, pend: 40 },                                                       // 승우 코드 결재 (연습)
  ai: { vibeMin: 360, vibeStaleMin: 720, vibeRetryMin: 30, newsMax: 2, newsMkt: 10 },                                     // 영민 하루 4번까지 · 기찬 최종 후보 수
  live: { timeoutMs: 4000 },
});
// ⚖ v228.241 청문회가 고칠 수 있는 숫자 (이 목록 밖은 읽지도 쓰지도 않음 · 손절선·큰 악재·주문 크기·보유 수·손실 한도는 없음)
//  t: 엄격해지는 방향 (+1 올리면 · −1 내리면) · 서진·태오는 엄격한 쪽으로만 (min·max 끝이 지금 값)
const K1 = (who, ko, t, min, max, u = '') => ({ who, ko, t, min, max, u });
export const MC_KNOBS = frz({
  'chart.rsiHot': K1('TARO', 'RSI 과열 기준', -1, 60, 80), 'chart.volX': K1('TARO', '거래량 가점 기준', 1, 1.2, 3, '배'),
  'flow.buy1': K1('DIANA', '60초 매수 체결 기준', 1, 52, 66, '%'), 'flow.buy2': K1('DIANA', '강한 매수 체결 기준', 1, 56, 78, '%'), 'flow.spread1': K1('DIANA', '호가 차이 감점 기준', -1, 0.08, 0.2, '%'), 'flow.bidX': K1('DIANA', '매수÷매도 잔량 기준', 1, 1.2, 3, '배'),
  'fut.fundHot': K1('LEVI', '펀딩비 과열 기준', -1, 0.02, 0.08, '%'), 'fut.oiPct': K1('LEVI', '미결제약정 변화 기준', 1, 2, 6, '%'),
  'bear.wallX': K1('BEAR', '매도벽 비율', -1, 1.5, 3.5, '배'), 'bear.supNearPct': K1('BEAR', '지지선 가까움 기준', 1, 0.2, 0.8, '%'), 'bear.wickPct': K1('BEAR', '윗꼬리 기준', -1, 35, 75, '%'),
  'plan.minRR': K1('INSP', '비용 뺀 최소 손익비', 1, 1, 2, '배'),
  'boost.rr': K1('AGGR', '증액 손익비', 1, 1.5, 2.5, '배'), 'boost.volX': K1('AGGR', '증액 거래량', 1, 2, 4, '배'), 'boost.buyPct': K1('AGGR', '증액 매수 체결', 1, 62, 80, '%'), 'boost.rsPct': K1('AGGR', '증액 상대강도', 1, 1.5, 3, '%p'),
  'risk.spreadPct': K1('NEUT', '기각 호가 차이', -1, 0.12, 0.25, '%'), 'risk.wallX': K1('NEUT', '기각 매도벽 비율', -1, 2, 3, '배'), 'risk.bidX': K1('NEUT', '기각 매수 잔량', 1, 2, 4, '배'), 'risk.wallNearPct': K1('NEUT', '기각 매도벽 거리', 1, 0.5, 1, '%'),
});
export const mcDef = k => { const [g, f] = String(k).split('.'); return MEET_CONFIG[g]?.[f]; };
export const mcOvOk = (k, v) => { const K = Object.hasOwn(MC_KNOBS, k) ? MC_KNOBS[k] : null; return !!K && typeof v === 'number' && Number.isFinite(v) && v >= K.min - 1e-9 && v <= K.max + 1e-9; };
// 기준 숫자 + 승인된 수정값 (목록 밖·범위 밖·깨진 값은 버림 → 기본값)
export function mcWith(ov) {
  const E = Object.entries(ov && typeof ov === 'object' ? ov : {}).filter(([k, v]) => mcOvOk(k, v)); if (!E.length) return MEET_CONFIG;
  const o = { ...MEET_CONFIG }; for (const [k, v] of E) { const [g, f] = k.split('.'); o[g] = { ...o[g], [f]: v }; } return frz(o);
}
let CF = { s: '', c: MEET_CONFIG };
export const mcOvNow = () => { try { const v = load('courtTune', null)?.vals; return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
export function mcCfg() { const s = JSON.stringify(mcOvNow()); if (s !== CF.s) CF = { s, c: mcWith(JSON.parse(s)) }; return CF.c; }
let HOOK = null; export const mcHook = f => { HOOK = f; }; // 청문회 근거 기록 (courttune.js)
export const LOG = Object.freeze({ key: 'meetCodeLog', keep: 80, ace: 'aceShadowBook' });
export const mcOn = cfg => cfg?.meetCode === 'on';
export const talkOn = cfg => mcOn(cfg) && cfg.talkFix !== 'off'; // 🗣 v228.253 토론팀 새 규칙 (talkfix.js 가 지켜봄)

const fin = v => typeof v === 'number' && Number.isFinite(v), arr = v => (Array.isArray(v) ? v : []), r2 = v => Math.round(v * 100) / 100, sg = v => `${v > 0 ? '+' : ''}${r2(v)}`;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), half = x => Math.round(clamp(x, -2, 2) * 2) / 2, px8 = v => +(+v).toPrecision(12), won = v => (+v).toLocaleString('ko-KR', { maximumFractionDigits: 8 });
const up = (a, b) => (a / b - 1) * 100;

// ── 봉 → 숫자 (순수 · 봉은 ta.js normCandles 모양 { open, high, low, close, volume }) ─────
const alignOf = cs => { if (cs.length < 60) return null; const c = cs.map(b => b.close), [a, b, d] = [5, 20, 60].map(n => ema(c, n).at(-1)); return { a: a > b && b > d ? 1 : a < b && b < d ? -1 : 0, s: a > b ? 1 : 0 }; };
const bbPos = (cs, n = 20) => { const c = cs.slice(-n).map(b => b.close); if (c.length < n) return null; const m = c.reduce((s, x) => s + x, 0) / n, sd = Math.sqrt(c.reduce((s, x) => s + (x - m) ** 2, 0) / n); return sd > 0 ? r2((c.at(-1) - (m - 2 * sd)) / (4 * sd)) : null; };
const atrOf = (cs, n = 14) => { if (cs.length < n + 1) return null; let s = 0; for (let i = cs.length - n; i < cs.length; i++) s += Math.max(cs[i].high - cs[i].low, Math.abs(cs[i].high - cs[i - 1].close), Math.abs(cs[i].low - cs[i - 1].close)); return s / n; };
// 스윙 고점·저점: 양옆 봉보다 높은(낮은) 봉 (마지막 봉은 아직 진행 중이라 뺌)
const swings = (cs, k, s) => cs.slice(1, -1).filter((b, i) => s * b[k] >= s * cs[i][k] && s * b[k] >= s * cs[i + 2][k]).map(b => b[k]);
// 최근 24시간 매물대 (가격 24칸 · 거래량 70% 가 몰린 칸) 상단
function volTop(cs, n = 24) {
  const lo = Math.min(...cs.map(b => b.low)), hi = Math.max(...cs.map(b => b.high)); if (!(hi > lo)) return null;
  const v = Array(n).fill(0), w = (hi - lo) / n; for (const b of cs) v[Math.min(n - 1, Math.floor(((b.high + b.low + b.close) / 3 - lo) / w))] += b.volume;
  const all = v.reduce((a, b) => a + b, 0); if (!(all > 0)) return null;
  let i = v.indexOf(Math.max(...v)), j = i, got = v[i]; while (got < all * 0.7 && (i > 0 || j < n - 1)) { const a = i > 0 ? v[i - 1] : -1, b = j < n - 1 ? v[j + 1] : -1; if (b >= a) got += v[++j]; else got += v[--i]; }
  return lo + (j + 1) * w;
}
const wickOf = (cs, C) => { const b = cs.at(-2); if (!b) return null; const r = b.high - b.low; return r > 0 && r / b.close * 100 >= C.wickMinRangePct ? Math.round((b.high - Math.max(b.open, b.close)) / r * 100) : 0; };
// 회의 자료를 만들 때 받은 봉에서 바로 셈 (요청 0) → 작은 숫자 묶음 (봉은 안 들고 다님)
export function mxOf({ c1 = [], c5 = [], c15 = [], c60 = [] } = {}, C = mcCfg()) {
  const o = {}, A = { 1: c1, 5: c5, 15: c15, 60: c60 };
  for (const [u, cs] of Object.entries(A)) { const a = arr(cs).length ? alignOf(cs) : null; if (a) { o['e' + u] = a.a; o['s' + u] = a.s; } }
  if (c5.length) o.bb = bbPos(c5);
  if (c1.length) o.w1 = wickOf(c1, C.bear);
  if (c5.length) o.w5 = wickOf(c5, C.bear);
  if (c5.length > 20) { const v = c5.slice(-2).map(b => b.volume), m = c5.slice(-26, -2).reduce((s, b) => s + b.volume, 0) / Math.min(24, c5.length - 2); if (m > 0) o.v5 = r2(Math.max(...v) / m); }
  if (c15.length > 20) {
    const X = c15.slice(-C.bull.bars15), px = c15.at(-1).close, L = swings(X, 'low', -1).filter(x => x < px);
    o.h15 = [...new Set([...swings(X, 'high', 1), Math.max(...X.map(b => b.high))])]; o.sup = L.length ? L.at(-1) : Math.min(...X.slice(-8).map(b => b.low));
    o.atr = atrOf(c15); o.vt = volTop(c15.slice(-C.bull.hours * 4));
    if (c15.length > 17) { o.r1h = r2(up(px, c15.at(-5).close)); o.r4h = r2(up(px, c15.at(-17).close)); }
  }
  if (c60.length > 3) { const X = c60.slice(-C.bull.bars60); o.h60 = [...new Set([...swings(X, 'high', 1), Math.max(...X.map(b => b.high))])]; }
  return o;
}
// 호가 → { a: [[값, 원]…10], b: [[값, 원]…10], sp }
export function obOf(ob) {
  const U = arr(ob?.orderbook_units).slice(0, 10), f = k => U.map(u => [+u[k + '_price'], Math.round(+u[k + '_price'] * +u[k + '_size'])]).filter(x => x[0] > 0 && x[1] >= 0), a = f('ask'), b = f('bid');
  return a.length && b.length ? { a, b, sp: +((a[0][0] / b[0][0] - 1) * 100).toFixed(3) } : null;
}

// ── 1단계: 민재 · 재윤 · 헌재 (−2 ~ +2 · 0.5 단위) ─────
const scorer = () => { const why = []; let s = 0; return { add: (d, t) => { s += d; why.push(`${t} → ${d ? `${sg(d)}점` : '0점'}`); }, end: o => ({ score: half(s), raw: r2(s), why, ...o }) }; };
export function calc_chart_score(x = {}, C = mcCfg().chart) {
  const S = scorer();
  for (const u of [1, 5, 15, 60]) { const e = x['e' + u]; if (e != null) S.add(e * C.align, `${u}분봉 이평선 ${e > 0 ? '정배열' : e < 0 ? '역배열' : '섞임'}`); }
  if ([1, 5, 15, 60].some(u => x['e' + u] != null)) S.add(C.base, '기준 맞춤');
  if (fin(x.rsi)) S.add(x.rsi >= C.rsiHot ? C.rsiHotPt : x.rsi <= C.rsiCold ? C.rsiColdPt : x.rsi >= C.rsiOk[0] && x.rsi <= C.rsiOk[1] ? C.rsiOkPt : 0, `RSI ${x.rsi}`);
  if (fin(x.bb)) S.add(x.bb >= C.bbTop ? C.bbTopPt : x.bb >= C.bbOk[0] && x.bb <= C.bbOk[1] ? C.bbOkPt : x.bb < 0 ? C.bbLowPt : 0, `볼린저 위치 ${Math.round(x.bb * 100)}%`);
  if (fin(x.volX)) S.add(x.volX >= C.volX && fin(x.r5) && x.r5 ? Math.sign(x.r5) * C.volPt : 0, `거래량 ${x.volX}배 · 5분 ${sg(x.r5 || 0)}%`);
  return S.end({ in: x });
}
export function calc_money_flow_score(x = {}, C = mcCfg().flow) {
  const S = scorer();
  if (fin(x.rank)) S.add(x.rank <= C.rankTop ? C.rankTopPt : x.rank <= C.rankMid ? C.rankMidPt : x.rank > C.rankLow ? C.rankLowPt : 0, `1시간 거래대금 ${x.rank}위`);
  if (fin(x.bidX)) S.add(x.bidX >= C.bidX ? C.bidPt : x.bidX <= 1 / C.bidX ? -C.bidPt : 0, `매수÷매도 잔량 ${x.bidX}배`);
  if (fin(x.buy1)) S.add(x.buy1 >= C.buy2 ? C.buy2Pt : x.buy1 >= C.buy1 ? C.buy1Pt : x.buy1 <= 100 - C.buy2 ? -C.buy2Pt : x.buy1 <= 100 - C.buy1 ? -C.buy1Pt : 0, `60초 매수 체결 ${x.buy1}%`);
  if (fin(x.spread)) S.add(x.spread >= C.spread2 ? C.spread2Pt : x.spread >= C.spread1 ? C.spread1Pt : 0, `호가 차이 ${x.spread}%`);
  if (fin(x.kimchi) && fin(x.btcK)) S.add(x.kimchi - x.btcK >= C.kimchi ? C.kimchiPt : 0, `김프 ${sg(x.kimchi - x.btcK)}%p (BTC 대비)`);
  return S.end({ in: x });
}
export function calc_futures_ref_score(x, C = mcCfg().fut) {
  if (!x) return { score: 0, raw: 0, why: ['바이낸스 선물에 없는 코인 → 0점'], in: null };
  const S = scorer();
  if (fin(x.fund)) S.add(x.fund >= C.fundMax ? C.fundMaxPt : x.fund >= C.fundHot ? C.fundHotPt : x.fund <= C.fundNeg ? C.fundNegPt : 0, `펀딩비 ${x.fund}%`);
  if (fin(x.oi) && fin(x.ret)) { const u = x.oi >= C.oiPct, d = x.oi <= -C.oiPct; S.add(x.ret > 0 ? (u ? C.upUpPt : d ? C.upDownPt : 0) : x.ret < 0 && u ? C.downUpPt : 0, `가격 ${sg(x.ret)}% · 미결제약정 ${sg(x.oi)}%`); }
  return S.end({ in: x });
}

// ── 2단계: 강혁 · 동헌 ─────
export function calc_bull_target({ px, mx = {}, vol = null, buy1 = null, mid = false, cost = null } = {}, C = mcCfg().bull) {
  const minPct = fin(cost) && cost > 0 ? Math.max(C.minUpPct, r2(cost * C.costK)) : C.minUpPct; // 🗣 v228.254 cost(왕복 비용 %)를 주면 0.8% 와 비용 3배 중 큰 쪽
  const near = xs => arr(xs).filter(h => h > px).sort((a, b) => a - b), min = px * (1 + minPct / 100), cand = [];
  // 스윙 고점: 최소폭 위에서 가장 가까운 것 (너무 가까운 고점은 목표로 못 씀)
  const sw = near([...arr(mx.h15), ...arr(mx.h60)]).find(h => h >= min); if (sw) cand.push({ k: '스윙 고점', p: sw });
  if (mx.atr > 0) cand.push({ k: `ATR×${C.atrK}`, p: px + mx.atr * C.atrK });
  if (mx.vt > 0) cand.push({ k: '매물대 상단', p: mx.vt });
  // 🗣 v228.253 mid: 1·5·15분 정배열 + 거래량 + 매수 체결이 모두 맞고 후보 3개가 다 쓸 만하면 2번째(중간) · 아니면 가장 가까운 것
  const oks = cand.filter(c => c.p >= min - 1e-9).sort((a, b) => a.p - b.p), hot = mid && oks.length === 3 && [1, 5, 15].every(u => mx['s' + u] === 1) && fin(vol) && vol >= C.volX && fin(buy1) && buy1 >= C.buyPct, ok = oks[hot ? 1 : 0] || null, why = [], pts = [1, 5, 15].filter(u => mx['s' + u] === 1);
  let score = 0; if (pts.length) { score += pts.length; why.push(`${pts.join('·')}분봉 상승 정배열`); }
  if (fin(vol) && vol >= C.volX) { score++; why.push(`5분 거래량 ${vol}배`); }
  if (fin(buy1) && buy1 >= C.buyPct) { score++; why.push(`60초 매수 체결 ${buy1}%`); }
  if (hot) why.push('매수 힘 3개가 다 맞아 중간 목표');
  return { target: ok ? px8(ok.p) : null, pct: ok ? r2(up(ok.p, px)) : null, by: ok?.k || '', cand: cand.map(c => ({ k: c.k, p: px8(c.p), pct: r2(up(c.p, px)) })), score, why, min: minPct };
}
export function calc_bear_risk({ px, mx = {}, ob = null, noWall = false, soft = false } = {}, C = mcCfg().bear) {
  const flags = [], why = [], a = arr(ob?.a).slice(0, C.levels), avg = a.length >= 3 ? a.reduce((s, x) => s + x[1], 0) / a.length : 0;
  const w = avg > 0 ? a.filter(x => x[0] > px && x[1] >= C.wallX * avg)[0] : null, wall = w ? { price: w[0], x: r2(w[1] / avg), distPct: r2(up(w[0], px)), krw: w[1] } : null;
  if (wall && !noWall) { flags.push('wall'); // 🗣 v228.253 noWall: 위험 개수에서만 뺌 (벽 값은 다인 목표·서진 기각·승우 관문이 그대로 씀)
    why.push(`${won(wall.price)}원(+${wall.distPct}%)에 평균 ${wall.x}배 매도벽`); }
  const supPct = mx.sup > 0 ? r2(up(px, mx.sup)) : null;
  if (supPct != null && supPct <= C.supNearPct) { flags.push('support'); why.push(`지지선 ${won(mx.sup)}원까지 ${supPct}%뿐`); }
  // 🗣 v228.254 soft: 1분봉 윗꼬리는 70% 이상만 셈 (5분봉은 그대로) · 위험이 윗꼬리 하나뿐이면 서진이 75% 크기
  const w1 = fin(mx.w1) ? mx.w1 : 0, w5 = fin(mx.w5) ? mx.w5 : 0, on1 = w1 >= (soft ? Math.max(C.wick1Pct, C.wickPct) : C.wickPct), on5 = w5 >= C.wickPct, wk = Math.max(w1, w5); if (on1 || on5) { flags.push('wick'); why.push(`직전 봉 윗꼬리 ${soft ? Math.max(on1 ? w1 : 0, on5 ? w5 : 0) : wk}%`); }
  return { wall, support: mx.sup > 0 ? mx.sup : null, supPct, wick: wk, flags, level: flags.length >= 2 ? 'mid' : flags.length ? 'low' : 'none', why, ...(soft && flags.join() === 'wick' ? { solo: 1 } : {}) };
}

// ── 3단계: 다인 ─────
//  base: 성안 코드 계획 (손절은 이보다 넓히지 않음 · 목표를 못 구하면 이 목표)
export function build_trade_plan({ px, base = {}, bull = {}, bear = {}, orderKRW = null } = {}, C = mcCfg().plan) {
  const tk = p => tickFilt(p), why = [], flags = [], dn = p => { const t = tk(p); return px8(Math.floor(p / t + 1e-6) * t); };
  let target = bull.target || (+base.target_price > px ? +base.target_price : px * 1.01); why.push(`목표 ${won(target)}원 (${bull.target ? bull.by : '기본 계획'})`);
  if (bear.wall && bear.wall.price <= target) { const t = px8(bear.wall.price - tk(bear.wall.price)); if (up(t, px) >= C.minTargetPct) { target = t; why.push(`매도벽 1칸 아래 ${won(t)}원으로 내림`); } else { flags.push('wall_close'); why.push('매도벽이 너무 가까워 최소 금액'); } }
  target = dn(target);
  const c = [px * (1 - C.maxStopPct / 100), bear.support ? bear.support - tk(bear.support) : 0, +base.stop_price || 0], most = px * (1 - C.minStopPct / 100), stop = px8(Math.min(Math.max(...c.filter(x => x > 0 && x < px)), most));
  const sp = (1 - stop / px) * 100, tp = up(target, px), rr = r2((tp - C.costPct) / (sp + C.costPct)); why.push(`손절 −${r2(sp)}% · 비용 뺀 손익비 ${rr}배`);
  if (rr < C.minRR) { flags.push('rr'); why.push(`손익비 ${C.minRR}배 아래 → 최소 금액`); }
  const split = fin(orderKRW) && orderKRW >= C.splitKRW;
  return { stop, target, sp: r2(sp), tp: r2(tp), rr, minOnly: flags.length > 0, minKRW: C.minKRW, split, flags, why };
}

// ── 4단계: 태오 · 서진 ─────
export function calc_aggressive_boost(x = {}, C = mcCfg().boost) {
  const must = [
    ['합의 점수', fin(x.score) && r2(x.score) >= C.score, `${x.score}점`], ['찬성', +x.buy >= C.buy, `${x.buy ?? '?'}명`], ['코드 결함 없음', !x.defect, x.defect || '없음'],
    ['BTC', x.btcUp === true && fin(x.btc1h) && x.btc1h >= C.btc1h, x.btcUp == null ? '모름' : `${x.btcUp ? '평균 위' : '평균 아래'} · 1시간 ${sg(x.btc1h || 0)}%`],
    ['손절 뒤 쉬기', x.cool !== true, x.cool ? '쉬는 중' : '통과'], ['연패', !(+x.lossRun >= C.lossRun), `${x.lossRun || 0}연패`], ['남은 손실 한도', fin(x.dayLeft) && x.dayLeft >= C.dayLeft, fin(x.dayLeft) ? `${Math.round(x.dayLeft * 100)}%` : '모름'],
  ], rs = Math.max(fin(x.rs1h) ? x.rs1h : -99, fin(x.rs4h) ? x.rs4h : -99), plus = [
    ['상대강도', rs >= C.rsPct, rs > -99 ? `BTC보다 ${sg(rs)}%p` : '모름'], ['수급', fin(x.vol) && x.vol >= C.volX && fin(x.buy1) && x.buy1 >= C.buyPct, `${x.vol ?? '?'}배 · ${x.buy1 ?? '?'}%`],
    ['손익비', fin(x.rr) && x.rr >= C.rr, `${x.rr ?? '?'}배`], ['1시간봉 추세', x.s60 === 1, x.s60 === 1 ? '정배열' : '아님'],
  ];
  const miss = must.filter(m => !m[1]), n = plus.filter(p => p[1]).length, on = !miss.length && n >= C.need;
  return { on, k: on ? C.k : 1, hit: n, why: miss.length ? miss.map(m => `✗ ${m[0]} (${m[2]})`) : plus.map(p => `${p[1] ? '✓' : '✗'} ${p[0]} (${p[2]})`) };
}
//  cons: 민호 의견 { no: 반대?, why }
export function decide_risk_verdict({ news = null, hv = '', spread = null, bids = null, orderKRW = null, bear = {}, plan = {}, cons = null } = {}, C = mcCfg().risk) {
  const no = [];
  if (hv || (fin(news) && news <= C.newsScore)) no.push(`큰 악재${hv ? ` (${String(hv).slice(0, 40)})` : ` (뉴스 ${news}점)`}`);
  if (fin(spread) && spread >= C.spreadPct) no.push(`호가 차이 ${spread}%`);
  if (fin(bids) && fin(orderKRW) && bids < orderKRW * C.bidX) no.push(`위 3칸 매수 잔량 ${Math.round(bids / 1e4)}만 원뿐`);
  const w = bear.wall; if (w && w.distPct <= C.wallNearPct && w.x >= C.wallX) no.push(`+${w.distPct}%에 평균 ${w.x}배 매도벽`);
  if (no.length) return { verdict: 'REJECT', k: 0, minOnly: false, why: no };
  const why = [...arr(bear.why)], mid = bear.level === 'mid' || plan.minOnly || cons?.no;
  if (plan.minOnly) why.push(...arr(plan.why).slice(-1)); if (cons?.no) why.push(`민호 반대${cons.why ? `: ${String(cons.why).slice(0, 60)}` : ''}`);
  if (mid) return { verdict: 'REDUCE', k: C.lowK, minOnly: true, krw: C.minKRW, why };
  if (bear.level === 'low') return { verdict: 'REDUCE', k: bear.solo ? C.wickK : C.lowK, minOnly: false, why };
  return { verdict: 'PASS', k: 1, minOnly: false, why: ['걸린 위험 없음'] };
}

// ── 근거 기록 ─────
export const mcLog = () => { try { return arr(load(LOG.key, [])); } catch { return []; } };
export function mcAdd(r, now = Date.now()) { try { save(LOG.key, [...mcLog(), { at: now, ...r }].slice(-LOG.keep)); } catch { /* 기록만 */ } }

// ── 회의에 끼우기 ─────
let ENG = null; export const mcEng = e => { ENG = e; };
const soon = (p, ms) => { let t; return Promise.race([Promise.resolve(p).catch(() => null), new Promise(r => { t = setTimeout(() => r(null), ms); })]).finally(() => clearTimeout(t)); };
const rankOf = (m, now = Date.now()) => { try { const T = Object.values(ENG?.huntStats?.(now) || {}), x = T.find(t => t.m === m); return x?.hour > 0 ? T.filter(t => t.hour > x.hour).length + 1 : null; } catch { return null; } };
const mxIn = p => ({ ...(p.sf?.m5?.aboveEma20 != null ? { e5: p.sf.m5.aboveEma20 ? 1 : -1 } : {}), ...(p.f?.trend1h ? { e60: p.f.trend1h === 'up' ? 1 : p.f.trend1h === 'down' ? -1 : 0 } : {}), ...(p.mx || {}) });
export const chartIn = p => { const x = mxIn(p); return { e1: x.e1 ?? null, e5: x.e5 ?? null, e15: x.e15 ?? null, e60: x.e60 ?? null, rsi: p.sf?.m5?.rsi14 ?? null, bb: x.bb ?? null, volX: p.sf?.value5mVsAvg ?? null, r5: p.sf?.ret5m ?? null }; };
export const flowIn = (p, btcK = null) => { const o = p.obk, s = xs => xs.reduce((a, x) => a + x[1], 0), i = p.book?.imbalance; return { rank: rankOf(p.market), bidX: o && s(o.a) > 0 ? r2(s(o.b) / s(o.a)) : fin(i) && i < 1 ? r2((1 + i) / (1 - i)) : null, buy1: p.tape?.buyPct1 ?? null, spread: p.book?.spreadPct ?? null, kimchi: p.kimchi ?? null, btcK }; };
export const futIn = p => (p.deriv ? { fund: p.deriv.fundingPct ?? null, oi: p.deriv.oiChg4hPct ?? null, ret: p.sf?.ret60m ?? p.f?.ret1h ?? null } : null);
const VIEW = { TARO: ['차트가 오르는 모양', '차트가 약한 모양', '차트 특이점 없음'], DIANA: ['돈이 들어오는 쪽', '돈이 빠지거나 체결이 불리한 쪽', '돈 흐름 특이점 없음'], LEVI: ['선물도 상승 쪽', '선물 쪽은 조심', '선물 특이점 없음'] };
// 직원 답 모양 그대로 점수만 새 계산으로 (예전 점수는 s0 로 남겨 비교 · inp 는 비움: 예전 규칙 숫자를 새 점수로 배우지 않게)
export function mcItems(who, ctx, items) {
  if (!mcOn(ctx?.cfg)) return items;
  return arr(items).map(it => {
    const p = ctx.snap.picks.find(q => q.market === it.market); if (!p) return it;
    const r = who === 'TARO' ? calc_chart_score(chartIn(p)) : who === 'DIANA' ? calc_money_flow_score(flowIn(p, ctx.snap.market?.btcKimchi ?? null)) : calc_futures_ref_score(futIn(p));
    const { inp: _i, lm: _l, ...rest } = it;
    return { ...rest, s0: it.score, score: r.score, view: VIEW[who][r.score > 0 ? 0 : r.score < 0 ? 1 : 2], evidence: r.why.filter(t => !/→ 0점$/.test(t)).slice(0, 4).concat(r.why.every(t => /→ 0점$/.test(t)) ? ['특이점 없음'] : []), calc: [...r.why, `합계 ${sg(r.raw)} → ${sg(r.score)}점`], mc: r.in };
  });
}
// 분석 직원 점수 근거 한 줄 (회의마다)
export function mcScoreLog(reps, now = Date.now()) {
  const o = {}; for (const [fn, R] of Object.entries(reps)) for (const i of arr(R?.items)) if (i.mc !== undefined) (o[i.market] ||= {})[fn] = { score: i.score, old: i.s0, in: i.mc };
  if (Object.keys(o).length) mcAdd({ fn: 'scores', out: o }, now);
}

// 후보 한 개: 지금 값으로 다시 받음 (봉 3번 + 호가 + 체결 · 4초 · 못 받으면 회의 자료 그대로)
export async function mcFresh(pick, { api = ENG?.api, norm = null, now = null } = {}) {
  const m = pick.market, T = MEET_CONFIG.live.timeoutMs, get = f => (api ? soon((async () => f())(), T) : null);
  const [c1, c5, c15, ob, tk] = await Promise.all([get(() => api.candles(m, 1, 120)), get(() => api.candles(m, 5, 200)), get(() => api.candles(m, 15, 200)), get(() => api.orderbook([m])), get(() => api.ticks?.(m, 200))]);
  const N = xs => (norm && arr(xs).length ? norm(xs) : []), nx = mxOf({ c1: N(c1), c5: N(c5), c15: N(c15) }), o = obOf(arr(ob).find?.(b => b.market === m) || arr(ob)[0]), tp = arr(tk).length ? tapeOf(tk, null, now ?? Date.now()) : null;
  return { mx: { ...mxIn(pick), ...nx }, ob: o || pick.obk || null, spread: o?.sp ?? pick.book?.spreadPct ?? null, buy1: tp?.buyPct1 ?? pick.tape?.buyPct1 ?? null, tk: arr(tk).length ? tk : null };
}
const JR = () => { try { return arr(load('journal', [])); } catch { return []; } };
export function envOf({ cfg = {}, day = {}, market }, now = Date.now()) {
  const T = JR().filter(t => t && !t.gone && fin(+t.pct) && t.pct != null && (t.mode || 'dry') === (cfg.mode || 'dry')), at = t => Date.parse(t.at) || 0;
  const M = T.filter(t => isMeetVia(t.via)).sort((a, b) => at(a) - at(b)).slice(-3); let run = 0; for (const t of M.reverse()) { if (+t.pct < 0) run++; else break; }
  const eq = +day.startEquity > 0 ? +day.startEquity : +cfg.capitalKRW || 0, lim = eq * (+cfg.dailyLossPct || 0) / 100;
  const B = ENG?.__hb?.btc, q = arr(ENG?.polls).at(-1), bp = q && now - q.at <= 90e3 ? +q.px?.['KRW-BTC'] : 0, L = arr(B).slice(-120), pr = arr(B).filter(b => b.at <= now - 3600e3).at(-1), p4 = arr(B).filter(b => b.at <= now - 4 * 3600e3).at(-1), px = bp || L.at(-1)?.c, ok = L.length >= 120 && now - L.at(-1).at < 30 * 60e3;
  return { lossRun: run, cool: T.some(t => t.market === market && +t.pct < 0 && /stop/i.test(`${t.why || ''} ${t.restWhy || ''}`) && now - at(t) < mcCfg().boost.coolMin * 60e3), dayLeft: lim > 0 ? r2(clamp(1 + Math.min(0, +day.realized || 0) / lim, 0, 1)) : null,
    btcUp: ok ? px > L.reduce((s, b) => s + b.c, 0) / L.length : null, btc1h: ok && pr ? r2(up(px, pr.c)) : null, btc4h: ok && p4 ? r2(up(px, p4.c)) : null };
}
// 한 번에 살 금액 어림 (손실 한도·한 코인 한도 중 작은 쪽)
export const orderOf = (cfg, sp) => { const eq = +cfg?.capitalKRW || 0; return eq > 0 ? Math.round(Math.min(eq * (+cfg.riskPerTradePct || 2) / 100 / ((sp + mcCfg().plan.costPct) / 100), eq * (+cfg.maxPositionPct || 100) / 100)) : null; };

// 대기 작전 계획 (손절·목표는 그대로 · 손익비만 봄)
export const fixedPlan = (f, px, C = mcCfg().plan) => { const sp = r2((1 - f.stop_price / px) * 100), tp = r2(up(f.target_price, px)), rr = r2((tp - C.costPct) / (sp + C.costPct)); return { stop: f.stop_price, target: f.target_price, sp, tp, rr, minOnly: rr < C.minRR, flags: [], why: [`대기 작전 계획 · 손익비 ${rr}배`] }; };
// 후보 한 명 토론~계획~증액 (서진 결론은 민호 답을 들은 뒤 mcVerdict)
export async function mcJudge({ ctx, pick, base, top = {}, news = null, defect = '', fixed = null, norm = null, api, costOf = null } = {}) {
  const px = +pick.ticker.price, F = await mcFresh(pick, { ...(api !== undefined ? { api } : {}), norm }), vol = F.mx.v5 ?? pick.sf?.value5mVsAvg ?? null;
  const tk = talkOn(ctx.cfg), rt = (() => { let v = null; try { v = costOf?.(F.spread); } catch { v = null; } return fin(v) && v > 0 ? v : 2 * ((+ctx.cfg.feePct || 0) + (+ctx.cfg.slippagePct || 0)) + Math.max(0, F.spread || 0); })(); // 왕복 비용 % (수수료 + 미끄러짐 + 지금 호가 차이)
  const bi = { px, mx: F.mx, vol, buy1: F.buy1 }, ri = { px, mx: F.mx, ob: F.ob }, bull = calc_bull_target({ ...bi, mid: tk, cost: tk ? rt : null }), bear = calc_bear_risk({ ...ri, noWall: tk, soft: tk });
  const ord0 = orderOf(ctx.cfg, mcCfg().plan.maxStopPct);
  const P = fixed ? fixedPlan(fixed, px) : build_trade_plan({ px, base, bull, bear, orderKRW: ord0 });
  const old = tk ? (() => { const b0 = calc_bear_risk(ri); return { bear: b0, plan: fixed ? P : build_trade_plan({ px, base, bull: calc_bull_target(bi), bear: b0, orderKRW: ord0 }) }; })() : null; // 예전 규칙이면 (비교 기록용)
  const E = envOf({ cfg: ctx.cfg, day: ctx.day, market: pick.market }), bids = F.ob ? F.ob.b.slice(0, mcCfg().risk.bidLevels).reduce((s, x) => s + x[1], 0) : null, orderKRW = orderOf(ctx.cfg, P.sp);
  const R0 = { news, hv: top.hv || '', spread: F.spread, bids, orderKRW, bear, plan: P }, pre = decide_risk_verdict(R0);
  const bin = { score: top.total, buy: top.cnK, defect: defect || (pre.verdict === 'REJECT' ? pre.why.join(' · ') : ''), ...E, rs1h: fin(F.mx.r1h) && fin(E.btc1h) ? r2(F.mx.r1h - E.btc1h) : null, rs4h: fin(F.mx.r4h) && fin(E.btc4h) ? r2(F.mx.r4h - E.btc4h) : null, vol, buy1: F.buy1, rr: P.rr, s60: F.mx.s60 ?? null };
  const boost = calc_aggressive_boost(bin); let brake = ''; try { brake = ctx.cfg.aggr15 === 'off' ? '설정에서 끔' : bmState().br ? '자동 브레이크' : upBad(JR(), ctx.cfg.mode || 'dry', +bmState().upFrom || 0); } catch { brake = '확인 못 함'; }
  if (brake && boost.on) Object.assign(boost, { on: false, k: 1, why: [`✗ ${brake}`] });
  return { ...(tk ? { tk: 2, rt, old } : {}), px, F, bull, bear, plan: P, boost, bin, R0, pre, m: pick.market, name: pick.name, vol, ord0, base: fixed || base || null, fix: fixed ? 1 : 0, sc: { TARO: chartIn(pick), DIANA: flowIn(pick, ctx.snap?.market?.btcKimchi ?? null), LEVI: futIn(pick) }, need: fin(top.need) ? top.need : null };
}
export const mcVerdict = (J, cons) => { const V = decide_risk_verdict({ ...J.R0, cons }); return J.old ? { ...V, v0: decide_risk_verdict({ ...J.R0, bear: J.old.bear, plan: J.old.plan, cons }) } : V; };
export function mcSave(J, V, cons, now = Date.now()) {
  try { HOOK?.(J, V, cons, now); } catch { /* 기록만 */ }
  mcAdd({ fn: 'meet', m: J.m, px: J.px, in: { spread: J.F.spread, buy1: J.F.buy1, bids: J.R0.bids, orderKRW: J.R0.orderKRW, news: J.R0.news, btc1h: J.bin.btc1h, lossRun: J.bin.lossRun, dayLeft: J.bin.dayLeft },
    out: { calc_bull_target: J.bull, calc_bear_risk: J.bear, build_trade_plan: J.plan, calc_aggressive_boost: J.boost, decide_risk_verdict: V, cons: cons?.no ? 'no' : 'ok' } }, now);
}
// 말풍선 (고정 글)
export const bullSay = J => `${J.name}: ${J.bull.target ? `목표 ${won(J.bull.target)}원(+${J.bull.pct}%, ${J.bull.by})까지 볼 만해요` : `+${J.bull.min ?? mcCfg().bull.minUpPct}% 위에 뚜렷한 목표가 없어 기본 목표로 봐요`}. ${J.bull.why.length ? `근거: ${J.bull.why.join(' · ')}` : '뚜렷한 상승 근거는 약해요'}`;
export const bearSay = J => `${J.name}: ${J.bear.why.length ? `조심할 점이 있어요. ${J.bear.why.join(' · ')}` : `눈에 띄는 ${J.tk ? '' : '매도벽·'}지지선 이탈·윗꼬리는 없어요`}`;
export const boostSay = J => (J.boost.on ? `${J.name}: 🚀 ×${J.boost.k} 증액 (강화 조건 ${J.boost.hit}개 · 1회 주문 한도 안). ${J.boost.why.join(' · ')}` : `${J.name}: 평소 크기로 가요. ${J.boost.why.filter(t => t[0] === '✗').slice(0, 3).join(' · ') || '강화 조건이 모자라요'}`);
export const riskSay = (V, nm) => (V.verdict === 'REJECT' ? `${nm}: ❌ 기각. ${V.why.join(' · ')}` : V.verdict === 'REDUCE' ? `${nm}: ⚠ 막지 않고 ${V.minOnly ? `${mcCfg().risk.minKRW.toLocaleString('ko-KR')}원만` : `×${V.k}로`} 사요. ${V.why.join(' · ')}` : `${nm}: ✅ 평소 크기로 통과`);

// ── 영민: 6시간에 한 번만 AI (분위기 + 커뮤니티) ─────
let vFail = 0; export const _mcReset = () => { vFail = 0; ENG = null; };
const vibeUse = (c, ms, now, tag) => { const mn = Math.max(1, Math.round((now - c.at) / 60e3)); return { ...c.r, items: ms.map(m => arr(c.r.items).find(i => i.market === m) || { market: m, score: 0, view: '지난 분석에 없던 코인 (중립)', evidence: [] }), summary: `${c.r.summary || ''} (♻ ${mn}분 전 분석${tag}, AI 0원)`.trim(), reused: true, ago: mn, scn: undefined }; };
export function vibeCached(ctx, now = Date.now()) { const c = ctx.reuse?.get?.('VIBE'), A = MEET_CONFIG.ai, ms = arr(ctx.snap?.picks).map(p => p.market), age = c?.r ? (now - c.at) / 60e3 : Infinity; return age >= 0 && age <= A.vibeMin ? vibeUse(c, ms, now, '') : age <= A.vibeStaleMin && now - vFail < A.vibeRetryMin * 60e3 ? vibeUse(c, ms, now, ' · AI 오류라 지난 것') : null; }
export async function vibeOnce(ctx, fresh, now = Date.now()) {
  const h = vibeCached(ctx, now); if (h) return h;
  const c = ctx.reuse?.get?.('VIBE'), ms = arr(ctx.snap?.picks).map(p => p.market);
  try { const r = await fresh(); ctx.reuse?.set?.('VIBE', { at: now, markets: ms, r }); vFail = 0; return r; }
  catch (e) { vFail = now; if (c?.r && now - c.at <= MEET_CONFIG.ai.vibeStaleMin * 60e3) return vibeUse(c, ms, now, ' · AI 오류라 지난 것'); throw e; }
}
// ── 기찬: 최종 후보만 AI ─────  rows: [{ p, code, best }] (회의 전 코드 점수)
export function newsFinals(rows, n, focus = []) {
  const F = new Set(arr(focus).map(f => f.market)), k = Math.max(MEET_CONFIG.ai.newsMax, n || 0);
  return arr(rows).length ? [...rows].sort((a, b) => (b.code ?? -99) - (a.code ?? -99)).filter((r, i) => i < k || F.has(r.p.market)).map(r => r.p.market) : null;
}

// ── 👔 승우 코드 결재 (연습 비교 · 매매 안 바꿈) ─────
export const aceBook = () => { let v; try { v = load(LOG.ace, null); } catch { v = null; } return { rows: arr(v?.rows), pend: arr(v?.pend) }; };
export const aceCodeOf = ({ score, need, buy, V, boost }, C = MEET_CONFIG.ace) => { const ok = fin(score) && fin(need) && score >= need && +buy >= C.cheer && V?.verdict !== 'REJECT'; return { buy: ok, size: ok ? (V.minOnly ? 0.1 : V.verdict === 'REDUCE' ? V.k : boost?.on ? boost.k : 1) : 0 }; };
export function aceShadow({ m, px, live, code, size }, now = Date.now()) { if (roWatch() || !(px > 0)) return; const b = aceBook(); save(LOG.ace, { rows: b.rows, pend: [...b.pend, { t: now, m, px, l: live ? 1 : 0, c: code ? 1 : 0, z: size }].slice(-MEET_CONFIG.ace.pend) }); }
export function aceTick(eng, now = Date.now()) {
  if (roWatch() || eng?.roOn) return; const b = aceBook(), A = MEET_CONFIG.ace, due = b.pend.filter(p => now >= p.t + A.waitMin * 60e3); if (!due.length) return;
  const q = arr(eng.polls).at(-1), ok = q && now - q.at <= 90e3, cost = 2 * ((+eng.cfg?.feePct || 0) + (+eng.cfg?.slippagePct || 0)), rows = [], keep = b.pend.filter(p => !due.includes(p));
  for (const p of due) { const x = ok ? +q.px?.[p.m] : 0; if (x > 0 && now <= p.t + A.dropMin * 60e3) rows.push([p.t, p.m, p.l, p.c, r2(up(x, p.px) - cost)]); else if (now <= p.t + A.dropMin * 60e3) keep.push(p); }
  if (rows.length || keep.length !== b.pend.length) save(LOG.ace, { rows: [...b.rows, ...rows].slice(-A.keep), pend: keep });
}
export function mcInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.__mcIn) return; P.__mcIn = 1; const c0 = P.cycle, t0 = P.tick; let at = 0;
  if (typeof c0 === 'function') P.cycle = Object.assign(function (...a) { ENG = this; return c0.apply(this, a); }, c0);
  if (typeof t0 === 'function') P.tick = Object.assign(function (...a) { ENG = this; try { const n = Date.now(); if (n - at >= 30e3) { at = n; aceTick(this, n); } } catch { /* 기록만 */ } return t0.apply(this, a); }, t0);
}
