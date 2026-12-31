// 시장 스냅샷: 후보 코인 고르기 + 차트·수급·김프 수치 (AI 호출 없음)
import { askWalls } from './neutcap.js';
import { mv30Of } from './meet3.js'; // 👔 v228.x 작전 현실화: 보통 30분 움직임 % (받은 5분봉 · 요청 0)
import { binancePrices, binanceDerivs, binanceDerivs5, d5Cached, row0 } from './bithumb.js';
import { normCandles, features, bookImbalance, kimchi, quickScore, scalpFeatures, volFeatures } from './ta.js';
import { mcapOf } from './mcap.js'; // 📊 시총·유통량 (캐시만 읽음 · 요청 0)
import { riskOf, relativeOf } from '../vendor/upstream.mjs';
import { roundTrip, noiseFactor, anCalibrate } from './journal.js';
import { buildScenes, analogOf } from './analog.js';
import { simCoin, isScalp, simScalpRef, mergeBars, breakoutStats, squeezeStats, squeezeGood, SQZ, HOT_MULT } from './sim.js';
import { sceneStep } from './scene2.js'; // 🎲 v172 새 장면 찾기 (그림자 → 증명되면 점수판 장면 점수)
import { spWideList, spWide, spBars } from './simpass.js'; // 🎯🔭 v228.51 넓게 훑기 (그림자 → 증명 → 실전 · 받은 봉만)
import { sgMark, sgTie, cfRank, cfStep } from './candscene.js'; import { scPick, scSay } from './sigcand.js'; /* 🎯 v228.x 신호 후보 */ import { evMark, evStep } from './siwanup.js'; // 📈 v228.x 장면 기대 수익 예측 // 🔎🛡 v228.x 후보 고치기 · 장면 예측 거꾸로 구간 막기
import { simPick } from './simup.js'; // 🎲 v172 시완 추천 후보 (그림자 → 증명되면 회의 후보에 더함)
import { bigSeen, bigWarnSeen } from './biglane.js'; // 🐘 v186 큰 코인 봉 (받은 봉만 · 요청 0)
import { cfOf } from './chartfeat.js'; // 📊 v190 차트 특징 (받은 봉만 · 요청 0 · 닫힌 봉만)
import { rsLive } from './research.js'; // 🔬 v201
import { liveSetup, suOn, suPick, suLine, suState, suReady, capOf, stopCapOf } from './setups.js'; // 📐 v195 차트 단타 자리 (받은 봉만 · 요청 0)
import { bsKnobs } from './buystr.js';
import { tfPick, tfOn } from './setupstf.js'; import { thinOn, thinPick, thinOrder, depthOf, thinLow, thinFloor } from './thincoin.js'; import { lstOn, lstSeenStore, lstNote, lstWatching } from './listing.js'; import { suWorth } from './setups.js'; // 📐🪙🆕 v203 // 💪 v196 매수 강도
import { stage1, wideOn, wideMin, countApi, wideNote as wideNote0 } from './widescan.js'; // 🔭 v175 전체 코인 1단계 훑기 (받은 시세만 · 2단계 봉은 상위 30개만)
import { mxOf, obOf, mcOn } from './meetcode.js'; // 🧮 v228.237 회의 코드 전환: 받은 봉·호가에서 바로 셈 (요청 0)
const mxTry = (cfg, o) => { try { return mcOn(cfg) ? mxOf(o) : null; } catch { return null; } };

// 일봉 → TradingAgents riskOf/relativeOf 입력 (코인은 1년 365일)
const daily = cs => ({ dates: cs.map(k => k.candle_date_time_kst.slice(0, 10)), values: cs.map(k => +k.trade_price), perYear: 365 });
const slimRisk = x => 'error' in x ? { error: x.error } : {
  volatility_pct: x.volatility_pct, volatility_20d_pct: x.volatility_20d_pct, var_95_1d_pct: x.var_95_1d_pct,
  shortfall_95_1d_pct: x.shortfall_95_1d_pct, max_drawdown: x.max_drawdown, worst_day: x.worst_day, best_day: x.best_day,
  windows: x.windows, sharpe: x.sharpe, notes: x.notes,
};
const slimRel = x => 'error' in x ? { error: x.error } : { beta: x.beta, correlation: x.correlation, excess: x.excess, notes: x.notes };

// 스테이블코인: 달러에 묶여 환율만큼만 움직여서 단타 대상이 아님 (수수료만 나감)
export const STABLE = new Set(['USDT', 'USDC', 'USDS', 'USDE', 'USD1', 'USDP', 'DAI', 'TUSD', 'FDUSD', 'PYUSD', 'BUSD', 'RLUSD', 'USDD', 'GUSD', 'EURC']);
// 후보 풀: 최소 안전선만 넘으면 전부 시완(SIM)이 시뮬 → 좋은 것만 회의로.
// 안전선: 하루 거래대금 MIN_VALUE_KRW 이상 + 1호가 차이 MAX_SPREAD_PCT 이하 (이보다 작으면 손절할 때 팔리지 않을 수 있음)
// 그 안에서는 코인마다 실제 1호가 차이를 시뮬 거래 비용에 더해서, 호가가 넓은 코인은 그만큼 더 좋아야 통과합니다.
// 경고·주의 종목과 스테이블코인은 그 전에 뺌. SCAN_MAX 는 폭주를 막는 안전 상한.
export const SCAN_MAX = 500, MIN_VALUE_KRW = 1e8, MAX_SPREAD_PCT = 0.5, MOVER_N = 15;
export function spreadPct(ob) {
  const u = ob?.orderbook_units?.[0];
  return u && u.bid_price > 0 ? (u.ask_price - u.bid_price) / u.bid_price * 100 : null;
}
// tradable: 경고·스테이블 뺀 티커(거래대금 내림차순), spreads: {market: %} (못 받은 코인은 검사 생략, 시뮬 비용은 상한으로)
// 순서: 고른 코인 → 오늘 많이 오른 코인 → 거래대금 순 (상한에 닿을 때 앞쪽이 남도록)
export function buildPool(tradable, fav, spreads, cfg) {
  const thin = t => +t.acc_trade_price_24h < MIN_VALUE_KRW;
  const wide = t => spreads[t.market] > MAX_SPREAD_PCT;
  const liquid = tradable.filter(t => !thin(t) && !wide(t));
  const movers = liquid.filter(t => +t.signed_change_rate > 0).sort((a, b) => b.signed_change_rate - a.signed_change_rate).slice(0, MOVER_N);
  const thinN = tradable.filter(thin).length, wideN = tradable.filter(t => !thin(t) && wide(t)).length;
  const pool = cfg.coinMode === 'only' ? fav : [...new Set([...fav, ...movers.map(t => t.market), ...liquid.map(t => t.market)])];
  return { pool: pool.slice(0, SCAN_MAX), dropped: thinN + wideN, thinN, wideN };
}
// ⚡ 스캘핑 후보: 24시간 거래대금 상위 SCALP_TOP개 + 최근 1시간 거래대금 상위 SCALP_TOP개(급등 — 절반 크기) + 고른 코인 + 박스 돌파로 부른 코인
// hourValue: {market: 최근 약 1시간 거래대금(원)} — 엔진이 1분마다 받은 시세의 누적 거래대금 차이로 계산. 없으면 급등 후보 없음
export const SCALP_TOP = 20;
export function scalpPool(tradable, fav, spreads, hourValue = null, focus = []) {
  const thin = t => +t.acc_trade_price_24h < MIN_VALUE_KRW;
  const wide = t => spreads[t.market] > MAX_SPREAD_PCT;
  const liquid = tradable.filter(t => !thin(t) && !wide(t));
  const top = liquid.slice(0, SCALP_TOP).map(t => t.market);
  const hv = hourValue || {};
  const hot = hourValue ? liquid.filter(t => hv[t.market] > 0).sort((a, b) => hv[b.market] - hv[a.market]).slice(0, SCALP_TOP).map(t => t.market).filter(m => !top.includes(m)) : [];
  const ok = new Set(tradable.map(t => t.market));
  const pool = [...new Set([...fav, ...focus.filter(m => ok.has(m)), ...top, ...hot])];
  return { pool, top, hot, thinN: tradable.filter(thin).length, wideN: tradable.filter(t => !thin(t) && wide(t)).length };
}
// 5분봉 기록 (최근 약 3일): 옛 봉은 1시간마다만 다시 받고, 최신 200개는 매번 받아 합침. 'to'를 못 쓰면 최신 200개만
// ⚡ v178 메모리: 저장하는 봉도 maxBars 까지만 · 2시간 넘게 안 쓴 코인(회의 후보 밖)은 지움 (넓은 훑기로 후보가 바뀌어도 쌓이지 않게)
export const HIST = { pages: 4, ttlMin: 60, maxBars: 1100, idleMin: 120 };
const hist5 = new Map();
export const hist5Size = () => hist5.size;
export const hist5Bars = m => hist5.get(m)?.bars.length ?? 0;
function evictHist(now) { for (const [m, h] of hist5) if (now - (h.used ?? h.at) > HIST.idleMin * 60e3) hist5.delete(m); }
export async function history5(api, market, fresh, now = Date.now()) {
  evictHist(now);
  const h = hist5.get(market);
  if (h && now - h.at < HIST.ttlMin * 60e3) { h.used = now; h.bars = mergeBars(h.bars, fresh).slice(-HIST.maxBars); return h.bars; } // 🔧 v228.51 검사: 합친 봉을 기억에도 (🔭 그림자 채점이 최신 봉을 봄)
  let bars = fresh.slice();
  try {
    for (let i = 0; i < HIST.pages && bars.length; i++) {
      const page = normCandles(await api.candles(market, 5, 200, `${bars[0].t}+09:00`));
      const older = page.filter(b => b.t < bars[0].t);
      if (!older.length) break;
      bars = mergeBars(older, bars);
    }
  } catch { /* 옛 봉을 못 받으면 최신 봉만 */ }
  bars = bars.slice(-HIST.maxBars);
  hist5.set(market, { at: now, used: now, bars });
  return bars;
}
export function _resetHist() { hist5.clear(); }
spBars(m => hist5.get(m)?.bars || null); // 🔭 v228.51 넓게 훑기 그림자 채점 (5분봉 기억 · 요청 0)
// 시뮬에 넣을 코인별 호가 비용: 못 받았으면 보수적으로 상한값
//  🔧 v199: 못 받았으면 최근(6시간 안) 받은 값 · 그것도 없으면 0 (설정 미끄러짐이 비용에 이미 들어감 · 예전엔 상한 0.5%를 넣어 📐 기대가 늘 0.5%p 깎였음)
const SP_LAST = new Map(), SP_TTL = 6 * 3600e3;
export const spreadSeen = (m, sp, now = Date.now()) => { if (Number.isFinite(sp)) SP_LAST.set(m, { sp, at: now }); };
// 🔧 v199 검토: 끝내 모르는 호가 차이는 0 (설정 미끄러짐이 이미 비용에 있음) · 단 거래대금 1억 미만 얇은 코인(thin)은 0.25% (얇은 코인 기대가 부풀지 않게)
export const spreadCost = (spreads, m, now = Date.now(), thin = false) => { if (Number.isFinite(spreads[m])) return +spreads[m].toFixed(3); const x = SP_LAST.get(m); return x && now - x.at <= SP_TTL ? +x.sp.toFixed(3) : thin ? MAX_SPREAD_PCT / 2 : 0; };
export const _resetSpreads = () => SP_LAST.clear();
// 여러 코인 차트를 동시에 몇 개씩 받기 (빗썸 공개 API 요청 한도 안에서)
export async function mapLimit(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } }));
  return out;
}
export const MIN_PICKS = 3;
// 🔎 비슷한 장면 점수는 순서를 살짝만 바꿈 (기준선보다 0.3%p 나으면 +0.5, 나쁘면 -0.5까지). 막지는 않음
//  🔧 v226.15 차이는 보정 전 ev − 기준선 (보정 evCal 은 모든 코인에 같은 값을 더해 기준선에는 안 더해져서, 거의 다 −0.5 바닥에 붙었음)
export const knnTie = k => { const e = k?.n ? (k.eL && Number.isFinite(k.ep) ? k.ep : k.ev - k.baseEv) : NaN; /* 📈 v228.x 기대 수익 예측 실전이면 그 값 */ return Number.isFinite(e) ? Math.max(-0.5, Math.min(0.5, e / 0.3 * 0.5)) : 0; };
// 팀 눈높이 사전 검사 (AI 0원): SIM은 통과해도 팀이 늘 거절하는 모양(1시간 하락 추세, 과열, 롱 과열, 비트코인 급락장)은
// 회의 전에 걸러서 "열린 회의는 대부분 매수로" 이어지게 합니다.
export function teamCheck(f, deriv, btcChg24h, cfg = {}) {
  const why = [];
  if (f.rsi14 > 75) why.push(`과열 (RSI ${f.rsi14})`);
  if (f.ret1h > 8) why.push(`1시간 +${f.ret1h}% 급등 직후`);
  if (f.vsVwapPct > 4) why.push(`평균 거래가(VWAP)보다 ${f.vsVwapPct}% 높음`);
  let score = quickScore(f);
  const notes = [];
  if (deriv?.fundingPct > 0.05) { score -= 1; notes.push(`선물 롱 과열(펀딩 ${deriv.fundingPct}%)`); }
  const weakBtc = Number.isFinite(btcChg24h) && btcChg24h <= -3;
  const need = (cfg.teamMin ?? 0.5) + (weakBtc ? 1 : 0);
  score = +score.toFixed(2);
  if (!why.length && score < need) why.push(`차트 점수 ${score} < ${need}` + [f.trend1h === 'down' && '1시간 하락 추세', weakBtc && `비트코인 하루 등락 ${btcChg24h}%`, ...notes].filter(Boolean).map(x => ` · ${x}`).join(''));
  return { ok: !why.length, score, need, why: why.join(', ') };
}
// 아깝게 탈락: 기대 수익이 거의 0 이상(-0.05% 이상)이고 승률이 기준보다 5%p 이내로 모자란 코인
export const nearMiss = (sim, minWin = 50) => !sim.pass && !!sim.mc && sim.mc.ev >= -0.05 && sim.mc.pWin >= minWin - 5;
export const isStable = m => STABLE.has(String(m).replace(/^KRW-/, ''));

// 🚨 v226.15 빗썸 유의 목록 (한 곳에서 읽음 · 실패하면 닫힘): 받은 목록은 기억 → 못 받으면 30분 안 기억으로 · 그보다 오래면 '못 읽음' (새로 안 삼)
//  투자유의(CAUTION)는 markets(isDetails) 의 market_warning · market_event.warning 으로 (주의 목록과 따로 기억)
export const WARN_TTL_MIN = 30;
let warnMem = { set: [], at: 0, failAt: 0 }, cautMem = { set: [], at: 0 };
export const warnReset = () => { warnMem = { set: [], at: 0, failAt: 0 }; cautMem = { set: [], at: 0 }; };
export const cautionOf = markets => (Array.isArray(markets) ? markets : []).filter(x => x && (x.market_warning === 'CAUTION' || x.market_event?.warning === true)).map(x => x.market);
export async function warnRead(api, { markets = null, now = Date.now() } = {}) {
  if (Array.isArray(markets)) cautMem = { set: cautionOf(markets), at: now };
  const caut = now - cautMem.at <= WARN_TTL_MIN * 60e3 ? cautMem.set : [];
  if (typeof api?.warnings !== 'function') return { ok: true, none: true, set: new Set(caut) }; // 유의 목록을 주지 않는 시세 원본(시험·다른 거래소)은 예전처럼
  let list = null; try { list = await api.warnings(); } catch { list = null; }
  if (Array.isArray(list)) { warnMem = { set: [...new Set(list.map(w => w?.market).filter(Boolean))], at: now, failAt: 0 }; return { ok: true, set: new Set([...warnMem.set, ...caut]), list }; }
  warnMem.failAt = now;
  if (warnMem.at && now - warnMem.at <= WARN_TTL_MIN * 60e3) return { ok: true, stale: true, set: new Set([...warnMem.set, ...caut]) };
  return { ok: false, set: new Set(caut), why: '빗썸 유의 목록을 못 읽음' };
}
// 🩹 v226.15 다른 길(코드·리드·새 매매법·아깝게·차트·데스크·상장)이 직접 받은 유의 목록도 기억에 넣음 (한 번 못 읽은 뒤 회의 훑기 전까지 모든 매수가 막히지 않게)
export function warnNote(list, now = Date.now()) { if (Array.isArray(list)) warnMem = { set: [...new Set(list.map(w => w?.market).filter(Boolean))], at: now, failAt: 0 }; return list; }
// 🩹 v226.15 길별 매수 전 유의 확인 (예전처럼 못 읽으면 안 삼) + 투자유의(CAUTION) 기억이 30분 넘게 낡았으면 시장 목록도 다시 받음 · 그것도 못 받으면 안 삼 (닫힘)
export async function laneWarn(api, m, now = Date.now()) {
  if (!api?.warnings) return '';
  let ws = null; try { ws = await api.warnings(); } catch { ws = null; }
  if (!Array.isArray(ws)) return '빗썸 유의 목록을 못 읽음';
  warnNote(ws, now);
  if (ws.some(w => w?.market === m)) return '빗썸 유의 종목';
  if (typeof api.markets === 'function' && !(now - cautMem.at <= WARN_TTL_MIN * 60e3)) {
    let ms = null; try { ms = await api.markets(); } catch { ms = null; }
    if (!Array.isArray(ms)) return '빗썸 투자유의 목록을 못 읽음';
    cautMem = { set: cautionOf(ms), at: now };
  }
  return now - cautMem.at <= WARN_TTL_MIN * 60e3 && cautMem.set.includes(m) ? '빗썸 투자유의 종목' : '';
}
// 매수 직전 막기 (engine.block): 기억한 유의·투자유의 코인 · 마지막으로 못 읽었고 30분 안 기억도 없으면 다 막음 (한 번도 안 읽었으면 각 길이 따로 봄)
export function warnBlock(market, now = Date.now()) {
  if (!market) return '';
  const fresh = warnMem.at && now - warnMem.at <= WARN_TTL_MIN * 60e3;
  if (fresh && warnMem.set.includes(market)) return '빗썸 유의 종목';
  if (now - cautMem.at <= WARN_TTL_MIN * 60e3 && cautMem.set.includes(market)) return '빗썸 투자유의 종목';
  if (warnMem.failAt && !fresh) return '빗썸 유의 목록을 못 읽음 (새로 안 삼)';
  return '';
}

// ghost: 📅 쉬는 동안 '샀다면' 유령용 스캔 → 🎲 시완 추천(simPick 기억)·새 장면 기록(sceneStep)·🔭 요청 수 기록(wideNote)은 건드리지 않음
export async function snapshot(api0, cfg, log = () => {}, { minutesLeft = 240, hourValue = null, focus = [], wide = null, ghost = false } = {}) {
  const wideNote = ghost ? () => {} : wideNote0;
  const { api, c: reqC } = countApi(api0); // 🔭 v175 스캔마다 빗썸 요청 수
  const all = await api.markets();
  const krw = all.filter(m => m.market.startsWith('KRW-'));
  const names = Object.fromEntries(krw.map(m => [m.market, m.korean_name]));
  const en = Object.fromEntries(krw.map(m => [m.market, m.english_name || '']));
  const wr = await warnRead(api, { markets: all }), warnList = wr.list || null;
  const warned = wr.set, warnShut = !wr.ok && !ghost; // 🚨 v226.15 유의 목록을 못 읽으면 이번 스캔은 새 후보 없음 (예전: 빈 목록으로 보고 유의 종목도 후보로)
  if (warnShut) log(`🚨 ${wr.why} → 이번엔 새 후보를 안 봐요 (유의 종목을 모르고 사지 않게).`);
  if (!ghost && Array.isArray(warnList)) try { bigWarnSeen(new Set(warnList.map(w => w.market))); } catch { /* 기록용 */ }
  if (!ghost && lstOn(cfg)) try { const fr = lstSeenStore(krw, warned); if (fr.length) log(lstNote(fr)); } catch { /* 🆕 v203 신규 상장 감시 (받은 목록만) */ }

  const tickers = [];
  for (let i = 0; i < krw.length; i += 100) tickers.push(...await api.ticker(krw.slice(i, i + 100).map(m => m.market)));
  const byM = Object.fromEntries(tickers.map(t => [t.market, t]));

  // 후보 풀: 고른 코인 + 오늘 오르는 코인 + 거래대금 상위 코인 (거래대금·호가 차이 최소 기준 통과만). 최대 SCAN_MAX개를 SIM으로 봄
  const tradable = warnShut ? [] : tickers.filter(t => !warned.has(t.market) && !isStable(t.market)).sort((a, b) => b.acc_trade_price_24h - a.acc_trade_price_24h);
  const fav = warnShut ? [] : cfg.favorites.map(s => `KRW-${s}`).filter(m => byM[m] && !warned.has(m) && !isStable(m));
  if (cfg.favorites.some(s => STABLE.has(s))) log('고른 코인 중 스테이블코인(USDT 등)은 단타 의미가 없어 뺐습니다.');
  const spreads = {}, depth = {}; // 🪙 v203 1~3호가 깊이 (받은 호가만)
  { // 🔧 v199: '고른 코인만'(자동 코인 지정 포함)이어도 고른 코인 호가를 받음 (예전엔 안 받아 호가 차이를 0.5%로 가정) · 실패한 묶음은 한 번 더
    const obMin = isScalp(cfg) && thinOn(cfg) ? Math.min(MIN_VALUE_KRW, thinLow(thinFloor(cfg))) : MIN_VALUE_KRW; // 🪙 v203 검사: 하위 코인 바닥까지 호가 받음 (30개씩 한 번)
    const top = [...new Set([...fav, ...(cfg.coinMode !== 'only' ? tradable.filter(t => +t.acc_trade_price_24h >= obMin).map(t => t.market) : [])])];
    for (let i = 0; i < top.length; i += 30) {
      const part = top.slice(i, i + 30);
      let obs = await api.orderbook(part).catch(() => null);
      if (!Array.isArray(obs) || !obs.length) obs = await api.orderbook(part).catch(() => []);
      for (const ob of obs || []) { const sp = spreadPct(ob); if (sp != null) { spreads[ob.market] = sp; if (!ghost) spreadSeen(ob.market, sp); } try { depth[ob.market] = depthOf(ob); } catch { /* 🪙 */ } }
    }
  }
  const scalp = isScalp(cfg), focusM = focus.map(f => f.market);
  const w1 = scalp && wideOn(cfg) ? stage1(tradable, { spreads, hourValue, px5: wide?.px5, px15: wide?.px15, kpf: wide?.kpf, bonus: !!wide?.bonus, minKRW: wideMin(cfg), fav, focus: focusM, ...(!ghost && Array.isArray(wide?.strong) ? { strong: wide.strong } : {}) }) : null; // 🔭 v175 1단계 · 💪 v228.91 strong
  const sp = w1 || (scalp && cfg.coinMode !== 'only' ? scalpPool(tradable, fav, spreads, hourValue, focusM) : null);
  const { pool, thinN, wideN } = sp || buildPool(tradable, fav, spreads, cfg);
  let thinX = []; if (scalp && thinOn(cfg) && sp) { try { thinX = thinPick(tradable, { floor: w1 ? wideMin(cfg) : MIN_VALUE_KRW, spreads, depth, order: thinOrder(cfg), pool }); pool.push(...thinX); } catch { thinX = []; } } // 🪙 v203 거래대금 하위 코인 (호가 좁고 깊은 것만 · 최대 5개)
  { // 🔧 v199 검토: 위 목록에 없던 코인(👀 지켜보는 코인 · 거래대금 1억 미만)도 볼 코인이면 호가를 받음
    const miss = pool.filter(m => !Number.isFinite(spreads[m]));
    for (let i = 0; i < miss.length; i += 30) for (const ob of (await api.orderbook(miss.slice(i, i + 30)).catch(() => [])) || []) { const v = spreadPct(ob); if (v != null) { spreads[ob.market] = v; if (!ghost) spreadSeen(ob.market, v); } }
  }
  const why = [thinN && `거래대금 ${(w1 ? wideMin(cfg) : MIN_VALUE_KRW) / 1e8}억 원 미만 ${thinN}개`, wideN && `1호가 차이 ${MAX_SPREAD_PCT}% 초과 ${wideN}개`, warned.size && `경고·주의 ${warned.size}개`].filter(Boolean).join(', ');
  if (w1) log(`🔭 1단계: 빗썸 원화 코인 ${w1.all}개를 시세로 훑음 · 하루 거래대금 ${wideMin(cfg) / 1e8}억↑ ${w1.liquidN}개 → 2단계로 상위 ${w1.pool.length}개만 봉을 받아 시완이 봅니다` + (why ? `. 뺀 코인: ${why}` : '') + '.');
  else if (sp) log(`⚡ 빗썸 원화 코인 ${tickers.length}개 중 24시간 거래대금 상위 ${sp.top.length}개` + (hourValue ? ` + 최근 1시간 돈이 몰린 코인 ${sp.hot.length}개` : ' (최근 1시간 급등 코인은 1분 시세가 몇 번 쌓인 뒤부터 봅니다)') + `를 시완이 봅니다` + (why ? `. 뺀 코인: ${why}` : '') + '.');
  else log(`빗썸 원화 코인 ${tickers.length}개 중 ${pool.length}개를 시완이 시뮬레이션합니다 (코인마다 실제 호가 차이를 비용에 넣음)` + (why ? `. 뺀 코인: ${why}` : '') + '.');
  if (!pool.length) log('고른 코인이 없거나 빗썸에서 거래할 수 없습니다. 설정에서 코인을 골라 주세요.');

  let spXs = []; if (scalp && w1 && !ghost) { try { spXs = spWideList(w1, pool, cfg, wide?.sp, { skip: lstWatching() }); } catch { spXs = []; } } // 🔭 v228.51 깊게 볼 자리 밖 다음 30개 중 10개씩 (들고 있는·막힌·🆕 신규 감시 코인 뺌 · 🔧 검사: 신규 코인이 📐 자리 검사 없이 들어오지 않게)
  const spSet = new Set(spXs), scoredX = [];
  const usdt = byM['KRW-USDT'] ? +byM['KRW-USDT'].trade_price : null;
  const btc = byM['KRW-BTC'];
  const scored = [], allBars = [], series = [];
  let suS = null; const suSt = () => (suS ||= suState()); // 📐 1년 성적은 스캔마다 한 번만 읽음
  const rtOf = (spc, m) => roundTrip(cfg, m, spc); // 미끄러짐은 실전 체결 기록으로 (코인별, 호가 차이와 중복 없이)
  await mapLimit([...pool, ...spXs], 6, async m => {
    try {
      const c15 = normCandles(await api.candles(m, 15, 200));
      const c60 = normCandles(await api.candles(m, 60, 120));
      if (!ghost && !spSet.has(m)) try { bigSeen(m, c15, c60); } catch { /* 🐘 v186 큰 코인이면 봉만 기억 */ }
      if (c15.length < 60 || c60.length < 50) return;
      const f = features(c15, c60);
      const cf = cfg.chartFeat !== 'off' ? cfOf(c15, c60, Date.now()) : null; // 📊 v190 여러 봉 방향 · 지지·저항 (그림자 기록)
      const spc = spreadCost(spreads, m, Date.now(), !(+byM[m]?.acc_trade_price_24h >= MIN_VALUE_KRW));
      if (scalp) { // ⚡ 스캘핑: 시완은 관문이 아니라 참고 자료 (5분봉 최근 약 3일의 실제 움직임)
        const c5 = normCandles(await api.candles(m, 5, 200));
        const bars = await history5(api, m, c5);
        if (spSet.has(m)) { // 🔭 v228.51 더 본 코인: 따로 둠 (장면·스퀴즈·연구·1분봉 요청엔 안 넣음 → 그림자일 땐 지금 후보가 한 글자도 안 바뀜)
          const sim = { ...simScalpRef(bars, rtOf(spc, m), f.price, noiseFactor().x), price: f.price, atr: f.atrPct, spread: spc, hot: false, top: false };
          let su = null; if (suOn(cfg)) { try { su = liveSetup(bars, { cf, rt: rtOf(spc, m), st: suSt(), market: m, cap: stopCapOf(cfg), buyCap: capOf(cfg) }); } catch { su = null; } }
          if (su && f.price > 0) su.price = f.price;
          const mx = mxTry(cfg, { c5, c15, c60 });
          scoredX.push({ market: m, name: names[m] || m, f, c5, q: quickScore(f), fav: false, focus: false, sim, ...(cf ? { cf } : {}), ...(su ? { su } : {}), ...(mx ? { mx } : {}) });
          return;
        }
        allBars.push(bars); series.push({ market: m, bars });
        const sim = { ...simScalpRef(bars, rtOf(spc, m), f.price, noiseFactor().x), price: f.price, atr: f.atrPct, spread: spc, hot: !!sp?.hot.includes(m), top: !!sp?.top.includes(m) };
        const fo = focus.find(x => x.market === m);
        if (fo?.breakout && !sim.breakout) sim.breakout = fo.breakout; // 박스 돌파로 불렀으면 그때 본 돌파
        let su = null; if (suOn(cfg)) { try { su = liveSetup(bars, { cf, rt: rtOf(spc, m), st: suSt(), market: m, cap: stopCapOf(cfg), buyCap: capOf(cfg) /* 🔧 v196 💪 손절 고르기는 고정 한도 · 사도 되나만 매수 강도 */ }); } catch { su = null; } } // 📐 v195 지금 자리 (닫힌 5분봉 · 1년 성적)
        if (suOn(cfg) && tfOn(cfg)) { try { su = await tfPick(su, { api: ghost ? null : api, market: m, c15, rt: rtOf(spc, m), st5: suSt(), cap: stopCapOf(cfg), buyCap: capOf(cfg), hot: !!sp?.hot?.includes(m) }); } catch { /* 📐 v203 1분봉·15분봉 자리 (실패하면 5분봉 그대로) */ } }
        if (su) su = rsLive(m, bars, su, { cf, rt: rtOf(spc, m), cap: stopCapOf(cfg), buyCap: capOf(cfg), on: cfg.research !== 'off' }); // 🔬 v201 수빈 연구 규칙: 그림자 채점 · 채택된 것만 📐 자리로 (오류는 안 던짐)
        if (su && f.price > 0) su.price = f.price; /* 🔧 v199 스캔 때 지금 가격 (1분·15분·연구 자리도 · 고른 뒤) */
        const mx = mxTry(cfg, { c5, c15, c60 });
        scored.push({ market: m, name: names[m] || m, f, c5, q: quickScore(f), fav: fav.includes(m), focus: !!fo, sim, ...(cf ? { cf } : {}), ...(su ? { su } : {}), ...(mx ? { mx } : {}) });
        return;
      }
      scored.push({ market: m, name: names[m] || m, f, q: quickScore(f), fav: fav.includes(m), sim: { ...simCoin(c15, f, cfg, minutesLeft, c60, spc, null), price: f.price, atr: f.atrPct, spread: spc }, ...(cf ? { cf } : {}) });
    } catch (e) { log(`${m} 차트 실패: ${e.message}`); }
  });
  if (thinX.length || lstOn(cfg)) { try { const th = new Set(thinX), ls = new Set(lstOn(cfg) ? lstWatching() : []); for (const s of scored) { if (th.has(s.market)) s.thin = 1; if (ls.has(s.market)) s.listing = 1; } } catch { /* 🪙🆕 v203 꼬리표 */ } }
  // 🔎 시완 비슷한 장면 찾기: 모든 후보 코인의 최근 약 3일에서 지금과 비슷했던 순간 → 우리 매도 규칙으로 승률·기대 수익 (채점 기록으로 보정)
  if (scalp && cfg.analog !== false && series.length) {
    try {
      let btcBars = series.find(x => x.market === 'KRW-BTC')?.bars;
      if (!btcBars) btcBars = await history5(api, 'KRW-BTC', normCandles(await api.candles('KRW-BTC', 5, 200))).catch(() => null);
      const scenes = buildScenes(series, btcBars);
      for (const s of scored) if (s.sim?.scalp) { s.sim.knn = anCalibrate(analogOf(scenes, s.market, s.sim)); await new Promise(r => setTimeout(r, 0)); } // 🔧 v226.15 코인 사이에 쉼 (화면·1초 시계가 안 멈추게)
      try { for (const s of scored) if (s.sim?.knn) s.sim.knn = sgMark(s.sim.knn, cfg); } catch { /* 🛡 v228.x 거꾸로 구간이면 gd 꼬리표 (못 붙이면 예전대로) */ }
      try { if (!ghost) evStep(cfg); for (const s of scored) if (s.sim?.knn) s.sim.knn = evMark(s.sim.knn, cfg); } catch { /* 📈 v228.x 장면 기대 수익 예측 ep (그림자면 기록만 · 실전이면 장면 신호 · 못 붙이면 예전대로) */ }
      if (!ghost) try { sceneStep(series, btcBars, scored, cfg); } catch (e) { log(`시완 새 장면 찾기 실패 (예전 것 그대로): ${e.message}`); } // 🎲 v172 (받은 봉만 · 요청 0)
    } catch (e) { log(`시완 비슷한 장면 계산 실패: ${e.message}`); }
  }
  // ⚡ 스캘핑 순서: 박스 돌파로 부른 코인 → 막 돌파 중(늦지 않음, 거래대금 큰 순) → 차트 점수. 고른 코인은 조금 앞으로
  // 🗜 스퀴즈 해제: 최근 약 3일 성적이 비용 빼고 플러스일 때만 순서를 조금 앞으로 (설정에서 끌 수 있음)
  const sqStats = scalp && cfg.squeeze !== false ? squeezeStats(allBars, roundTrip(cfg, undefined, 0.1)) : null;
  const sqUp = s => (squeezeGood(sqStats) && s.sim.squeeze?.fired ? SQZ.rank : 0);
  const rank0 = s => (s.focus ? 100 : 0) + (s.sim.breakout && !s.sim.breakout.late ? 10 + s.sim.breakout.volX : 0) + sqUp(s) + s.q + (s.fav ? 0.3 : 0) + sgTie(s.sim.knn, knnTie(s.sim.knn)); // 🛡 v228.x 막힌 구간 장면 점수는 0 (뚜렷이 거꾸로면 −0.2)
  const boStats = scalp ? breakoutStats(allBars, roundTrip(cfg, undefined, 0.1)) : null; // 🔎 v228.x 정렬 전에 (후보 고치기가 돌파 성적을 봄)
  let rank = rank0;
  if (scalp) { try { if (!ghost) cfStep(cfg, Date.now(), { say: log }); rank = cfRank(scored, rank0, boStats, cfg, cfg.candidates).rank; } catch { rank = rank0; } } // 🔎 v228.x 후보 고치기: 그림자면 꼬리표만 (ca·cb) · 증명되면 고친 순위
  scored.sort((a, b) => scalp ? rank(b) - rank(a) : (b.q + (b.fav ? 0.3 : 0)) - (a.q + (a.fav ? 0.3 : 0)));
  // SIM 관문: 시뮬에서 승산 있는 코인만 회의에 올림 (순서는 차트 점수 순 그대로. 기대 수익 0.0x% 차이는 시뮬 오차라 순위에 안 씀)
  const gate = !scalp && cfg.simGate !== false; // ⚡ 스캘핑은 시완이 회의를 막지 않음
  // 팀 눈높이 검사: SIM 통과 코인 중 팀이 늘 거절하는 모양은 미리 탈락
  if (gate && cfg.teamCheck !== false) {
    const ok = scored.filter(s => s.sim.pass);
    const dv = ok.length ? await binanceDerivs(ok.map(s => s.market.slice(4))).catch(() => ({})) : {};
    // 🩹 v226.15 빗썸 등락은 '하루 기준 시각부터'(24시간 아님) → 비트코인 15분봉 24시간 등락이 있으면 둘 중 더 나쁜 값으로 (약세 브레이크가 자정 직후에도 걸리게 · 더 엄격한 쪽만)
    const btcR24 = scored.find(x => x.market === 'KRW-BTC')?.f?.ret24h, btcChg0 = btc ? +btc.signed_change_rate * 100 : NaN;
    const btcChg = Number.isFinite(btcR24) && Number.isFinite(btcChg0) ? Math.min(btcChg0, btcR24) : Number.isFinite(btcChg0) ? btcChg0 : Number.isFinite(btcR24) ? btcR24 : NaN;
    for (const s of ok) {
      const t = teamCheck(s.f, dv[s.market.slice(4)], btcChg, cfg);
      s.sim.team = { score: t.score, need: t.need };
      if (!t.ok) { s.sim.pass = false; s.sim.teamFail = true; s.sim.why = `팀 기준 미달: ${t.why}`; }
    }
  }
  const passed = scored.filter(s => s.sim.pass);
  // (설정에서 켰을 때만) 통과가 3개보다 적으면 아깝게 탈락한 코인(기대 수익 높은 순)으로 3개까지 채움. 최종 매수는 AI 팀·확신도 기준이 그대로 거름
  const want = Math.max(cfg.candidates, MIN_PICKS);
  const near = cfg.nearFill && passed.length < want ? scored.filter(s => nearMiss(s.sim, cfg.simMinWin ?? 50)).sort((a, b) => b.sim.mc.ev - a.sim.mc.ev).slice(0, want - Math.min(passed.length, cfg.candidates)) : [];
  near.forEach(s => { s.sim.near = true; });
  let picks = gate ? [...passed.slice(0, cfg.candidates), ...near] : scored.slice(0, cfg.candidates);
  if (scalp && !ghost) { try { picks = simPick(scored, picks, cfg); } catch (e) { log(`시완 추천 후보 계산 실패 (예전 후보 그대로): ${e.message}`); } } // 🎲 v172
  // 📐 v195 차트 단타 (⚙ chartScalp): 🔧 v226.8 후보는 점수 순 그대로 (자리 기대 순 정렬·자리 없음 거르기 없앰 · 1년 시험에서 모든 자리가 비용 뺀 뒤 −) · 자리(su)는 붙여 두고 점수(suPart)·토론 바닥에만 씀
  // 🔧 v195 검사: 자리 성적이 있는 코인이 5개 미만(콜드 스타트 · 1년 시험 꺼짐)이거나 🔭 엿보기 걸림이면 예전 방식 그대로 (자리는 차트 받을 목록에만 씀)
  const suList = scalp && suOn(cfg) ? scored.filter(s => s.su?.id).map(s => ({ market: s.market, ev: s.su.ev })) : []; // 📐 자리 있는 코인 → 1년 차트 받을 목록
  const suGo = scalp && suOn(cfg) && (() => { try { return suReady(suSt()); } catch { return false; } })();
  if (scalp && suOn(cfg) && !suGo) for (const s of scored) delete s.su;
  if (suGo) {
    try {
      const old = picks; picks = suPick(scored, old, cfg.candidates, bsKnobs(cfg).ev); // 💪 v196 매수 강도 기대 문턱
      if (!ghost) {
        picks.forEach((p, i) => log(`📐 후보 ${i + 1}. ${p.name}: ${p.suWhy === 'keep' ? (p.fav ? '고른 코인' : '박스 돌파로 부른 코인') : '점수 순'}${p.su?.id ? ` · ${suLine(p.su)}` : ' · 자리 없음'}`)); // 🔧 v226.8 자리 기대로 안 거름 (점수 순 그대로)
        const far = scored.filter(s => s.su && !s.su.id && s.su.far?.length); // 🛑 v196 검사: 자리는 있는데 손절이 너무 멀어 안 쓴 코인
        if (far.length) log(`🛑 손절이 너무 멀어 안 삼: ${far.slice(0, 6).map(s => `${s.name}(${s.su.far.map(f => `${f.ko} −${f.rawPct}%`).slice(0, 2).join('·')})`).join(', ')}${far.length > 6 ? ` 외 ${far.length - 6}개` : ''} (손실 한도 ${capOf(cfg)}%)`);
      }
    } catch (e) { log(`📐 차트 자리 후보 계산 실패 (예전 후보 그대로): ${e.message}`); }
  }
  if (scalp) { try { const ev = bsKnobs(cfg).ev; picks = picks.filter(p => !(p.thin || p.listing) || (suGo && suWorth(p.su, ev))); } catch { picks = picks.filter(p => !(p.thin || p.listing)); } } // 🪙🆕 v203 하위·신규 코인은 📐 살 자리(기대 ≥ 문턱)가 있을 때만
  if (spXs.length && scoredX.length) { try { if (!suGo) for (const s of scoredX) delete s.su; picks = spWide(picks, scoredX, cfg, { log }); } catch (e) { log(`🔭 넓게 훑기 계산 실패 (예전 후보 그대로): ${e.message}`); } } // 🔭 v228.51 그림자면 기록만 · 증명 뒤 낮은 후보를 더 나은 코인으로
  if (scalp && w1 && !ghost && Array.isArray(wide?.strong) && wide.strong.length) { // 💪 v228.91 혼자 강한 코인을 회의 후보에 더함 (실전일 때만 · 최대 2개 · 깊게 본 코인 · 시완·팀 기준 통과만 · 회의 전 점검은 이 코인만으로 회의를 안 엶)
    try { const have = new Set(picks.map(p => p.market)), add = wide.strong.filter(m => !have.has(m)).map(m => scored.find(s => s.market === m)).filter(s => s && !s.thin && !s.listing && s.sim?.pass).slice(0, 2); for (const s of add) s.sgInj = 1; if (add.length) { picks = [...picks, ...add]; log(`💪 혼자 강한 코인을 회의 후보에 더해요: ${add.map(s => s.name).join(', ')} (증명됨)`); } } catch { /* 예전 후보 그대로 */ }
  }
  if (scalp && !ghost && wide?.sgc) { try { const r = scPick(picks, scored, cfg, { kind: wide.sgc.kind, ok: wide.sgc.ok, spOk: m => !(spreads[m] > MAX_SPREAD_PCT) }); if (r.add.length) { picks = r.picks; log(scSay(r)); } } catch { /* 🎯 v228.x 신호 후보: 실패하면 예전 후보 그대로 */ } } // 🎯 v228.x 10분 안 신호 코인 최대 4자리 (꼬리표 sgc → 채점 줄 w 'sn')
  const suSlim = su => ({ id: su.id, stopPx: su.stopPx, ...(Number.isFinite(su.targetPx) ? { targetPx: su.targetPx } : {}), ...(Number.isFinite(su.stopLo) ? { stopLo: su.stopLo } : {}), at: su.at, price: su.price }); // 🔧 v199 시완 채점이 실제 계획으로도 채점 (ln)
  const simList = scored.map(s => ({ market: s.market, name: s.name, ...s.sim, ...(s.su?.id && Number.isFinite(s.su.stopPx) ? { su: suSlim(s.su) } : {}) })).sort((a, b) => (b.mc?.ev ?? -99) - (a.mc?.ev ?? -99));
  const at = new Date().toISOString();
  const reqScan = reqC.n; // 🔭 회의 후보 자료 받기 전까지 (1·2단계)
  if (!picks.length) { wideNote({ n: reqC.n, scan: reqScan, deep: pool.length, all: tickers.length }); return { at, picks, names, sim: simList, gate, market: {}, suList, ...(suGo ? { su: true } : {}), boStats, sqStats, reqN: reqC.n, ...(w1 ? { wide: { all: w1.all, liquid: w1.liquidN, deep: pool.length } } : {}) }; }

  const syms = ['BTC', 'ETH', ...picks.map(p => p.market.slice(4))];
  // 📊 헌재 5분 선물 (기록만): 후보 코인만 받기 시작만 하고 기다리지 않음 → 아래에서 캐시 값만 붙임 (못 받으면 null · 다음 회의에)
  if (cfg.fut5 !== false) { try { binanceDerivs5(picks.map(p => p.market.slice(4))).catch(() => {}); } catch { /* 예전대로 */ } }
  const [books, global, derivs] = await Promise.all([
    api.orderbook(picks.map(p => p.market)).catch(() => []),
    binancePrices(syms),
    binanceDerivs(syms).catch(() => ({})),
  ]);
  // TradingAgents 리스크 계산: 각 후보의 일봉 위험 지표와 비트코인 대비 베타
  const btcDays = await api.candles('KRW-BTC', 'day', 200).catch(() => []);
  for (const p of picks) {
    try {
      const d = p.market === 'KRW-BTC' ? btcDays : await api.candles(p.market, 'day', 200);
      p.risk = slimRisk(riskOf({ label: p.market, ...daily(d) }));
      p.vsBTC = p.market === 'KRW-BTC' || !btcDays.length ? null : slimRel(relativeOf({ label: p.market, ...daily(d) }, { label: 'KRW-BTC', ...daily(btcDays) }));
    } catch (e) { p.risk = { error: e.message }; }
  }
  for (const p of picks) {
    const t = byM[p.market]; const sym = p.market.slice(4);
    p.en = en[p.market] || '';
    p.seenAt = Date.parse(at); // 늦은 신호 검사용: 이 가격을 본 시각
    if (scalp) { p.hot = !!p.sim.hot && !p.sim.top; p.sizeMult = +((p.sim.weather?.mult ?? 1) * (p.hot ? HOT_MULT : 1) * (p.thin || p.listing ? 0.5 : 1)).toFixed(2); /* 🪙🆕 v203 ×0.5 */ p.boStats = boStats; p.sqStats = sqStats; }
    p.ticker = { price: +t.trade_price, chg24h: +(t.signed_change_rate * 100).toFixed(2), value24hKRW: Math.round(t.acc_trade_price_24h) };
    { const ob = (books || []).find(b => b.market === p.market); p.book = bookImbalance(ob); p.aw = askWalls(ob); if (mcOn(cfg)) p.obk = obOf(ob); } // 🧱 aw: v228.216 큰 매도벽 (AI 자료엔 안 넣음)
    p.global = global[sym] || null;
    p.deriv = derivs[sym] || null;
    p.kimchi = p.global ? kimchi(p.ticker.price, usdt, p.global.price) : null;
    if (scalp) { const c1 = normCandles(await api.candles(p.market, 1, 120).catch(() => [])); p.sf = scalpFeatures(c1, p.c5, Date.now()); const m1 = c1.length ? mxTry(cfg, { c1 }) : null; if (m1) p.mx = { ...(p.mx || {}), ...m1 }; }
    if (scalp && p.c5) { try { p.vf = volFeatures(p.c5); } catch { p.vf = null; } } // 📊 매물대·MFI·OBV (받은 5분봉 · 요청 0 · 기록만)
    if (scalp && p.c5) { try { const mv = mv30Of(p.c5); if (mv != null) p.mv30 = mv; } catch { /* 👔 v228.x 작전 현실화 · 없으면 0.5% */ } } // 👔 v228.x 보통 30분 움직임 % (받은 5분봉 · 요청 0)
    delete p.c5;
  }
  for (const p of picks) { // 📊 기록만: 헌재 5분 선물 · 시총 (캐시만 · 망가져도 예전대로)
    try { p.d5 = cfg.fut5 !== false ? d5Cached(p.market.slice(4)) : null; } catch { p.d5 = null; }
    try { p.mc = cfg.mcap !== false ? mcapOf(p.market, p.en) : null; } catch { p.mc = null; }
  }
  const breadthUp = tickers.filter(t => t.signed_change_rate > 0).length / (tickers.length || 1);
  wideNote({ n: reqC.n, scan: reqScan, deep: pool.length, all: tickers.length });
  log(`🔭 이번 스캔 빗썸 요청 ${reqC.n}번 (훑기·깊게 보기 ${reqScan}번 · 후보 자료 ${reqC.n - reqScan}번)`);
  return {
    at, boStats, sqStats, scalpRef: scalp, reqN: reqC.n, suList, ...(suGo ? { su: true } : {}), ...(w1 ? { wide: { all: w1.all, liquid: w1.liquidN, deep: pool.length } } : {}),
    picks, names, sim: simList, gate,
    market: {
      btcKRW: btc ? +btc.trade_price : null, btcChg24h: btc ? +(btc.signed_change_rate * 100).toFixed(2) : null,
      btcGlobal: global.BTC || null, btcDeriv: derivs.BTC || null, ethGlobal: global.ETH || null,
      btcKimchi: btc && global.BTC ? kimchi(+btc.trade_price, usdt, global.BTC.price) : null,
      usdtKRW: usdt, breadthUpPct: +(breadthUp * 100).toFixed(1), warnedCount: warned.size,
    },
  };
}

// 📊 새 숫자 (기록만 · 요청 0): 매물대·MFI·OBV(받은 5분봉) · 헌재 5분 선물·시총(캐시) — 망가지면 그 칸만 null
function newNums(cfg, market, c5) {
  const o = {};
  try { o.vf = c5 ? volFeatures(c5) : null; } catch { o.vf = null; }
  try { o.d5 = cfg.fut5 !== false ? d5Cached(market.slice(4)) : null; } catch { o.d5 = null; }
  try { o.mc = cfg.mcap !== false ? mcapOf(market) : null; } catch { o.mc = null; }
  return o;
}
// 눌림 대기 재확인용: 코인 하나만 새 수치로 (AI 호출 없음). SIM·팀 기준도 지금 가격으로 다시 검사
export async function coinPick(api, cfg, market, name, minutesLeft = 240) {
  const ts = await api.ticker([...new Set([market, 'KRW-BTC'])]);
  const tk = ts.find(x => x.market === market), btc = ts.find(x => x.market === 'KRW-BTC');
  if (!tk) throw new Error('시세 없음');
  const c15 = normCandles(await api.candles(market, 15, 200));
  const c60 = normCandles(await api.candles(market, 60, 120));
  if (c15.length < 60 || c60.length < 50) throw new Error('차트가 짧음');
  const f = features(c15, c60);
  const ob = row0(await api.orderbook([market]).catch(() => null)); // 🧯 v228.133
  const sp = Number.isFinite(spreadPct(ob)) ? +spreadPct(ob).toFixed(3) : MAX_SPREAD_PCT;
  const scalp = isScalp(cfg);
  const c5 = scalp ? normCandles(await api.candles(market, 5, 200)) : null;
  const c1 = c5 ? normCandles(await api.candles(market, 1, 120).catch(() => [])) : null, mx = c5 ? mxTry(cfg, { c1, c5, c15, c60 }) : null;
  const rt = roundTrip(cfg, market, sp);
  const sim = scalp ? { ...simScalpRef(await history5(api, market, c5), rt, +tk.trade_price, noiseFactor().x), price: f.price, atr: f.atrPct, spread: sp }
    : { ...simCoin(c15, f, cfg, minutesLeft, c60, sp, c5), price: f.price, atr: f.atrPct, spread: sp };
  const team = teamCheck(f, null, btc ? +btc.signed_change_rate * 100 : NaN, cfg);
  return {
    market, name, f, q: quickScore(f), sim, team,
    ticker: { price: +tk.trade_price, chg24h: +(tk.signed_change_rate * 100).toFixed(2), value24hKRW: Math.round(tk.acc_trade_price_24h) },
    book: bookImbalance(ob), aw: askWalls(ob), seenAt: Date.now(),
    ...(c5 ? { sf: scalpFeatures(c1, c5, Date.now()) } : {}), ...(mx ? { mx, obk: obOf(ob) } : {}),
    ...newNums(cfg, market, c5), // 📊 기록만 (캐시 · 받은 봉)
    ...(c5 ? (mv => (mv != null ? { mv30: mv } : {}))((() => { try { return mv30Of(c5); } catch { return null; } })()) : {}), // 👔 v228.x 보통 30분 움직임 % (작전 현실화)
  };
}

