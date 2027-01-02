// 🪑 v228.277 통일된 코인 회의 (매수 · 매도 같은 틀 · 전부 코드 · AI 0번) ⚙ meetOne 'on'(기본) | 'off' 예전 회의 4단계 + AI 매도 회의
//  v228.281 매수: 신호(시완 SW_) → 4인 판정(crew4.js 민재·재윤·영민 찬반 · 기찬은 막기만 · 찬성 2명↑ + 합계 0.8↑) → 강혁·동헌 2턴(말만) → 승우 → 안전검사(meetskills.safety_check) → 새로 받은 호가 15초 검사 → 주문
//  예전 4명 방식(calls4 · debate2 · blitz_guard)은 견줄 기록으로만 계산 (shadow4.js) · 연패 감속은 streak4.js (완전 정지 없음 · 승인 대기 없음)
//  직원 점수·가중치·팀 합계·시완 상위 20% 는 결정에 안 씀 (유진도 쓰는 계산이라 지우지 않고 회의에서만 뺌)
//  그대로: 손절선 즉시 집행(engine) · 하루 손실 한도 · 비상 정지 · 보유 수 · 코인별 한도 · 손절 뒤 30분 쉼 · 추격 매수 차단 · 유진·데스크·주식
//  매도 회의는 회의로 산 코인만: KEEP · EXIT_ALL · RAISE_STOP · TRAIL_STOP · HOLD_BEYOND_TP(손절선을 올리거나 추적할 때만) · PARTIAL_SELL(반씩 팔 수 있는 크기일 때만) · EXTEND_TARGET(기록만)
//  금액은 ⚙ meetKrw (원 또는 'risk' 비중) · 5,000원 밑으로 떨어져 못 팔 크기는 안 삼 · 분할 매도는 양쪽 다 팔 수 있을 때만
//  운영 장치: 같은 신호·같은 봉 한 번만 · 낡은 시세 안 씀 · 잔고가 어긋나면 안 삼 · API 연속 실패면 5분 쉼 · 3연패면 천천히 · 거래마다 손익 나눠 적기
//  따로 끄기: meetOne(회의 길) · gichanAi(기찬 AI) · meetKrw(금액) 은 서로 영향 없음
//  손절선은 올리기만 · 스윙 실전은 20일 최고가 돌파(C안)만: 4명 투표 → 승우가 살지 말지 → 스윙·스캘핑 고름 · 회의는 비트코인 50일 평균 위에서만 삼 · 독립 수급(rsflow.js)만 예외 (v228.288)
import { load, save, append, roWatch } from './store.js';
import { roundTripPct, openSlots } from './risk.js';
import { SCALP } from './sim.js';
import { mcJudge, decide_risk_verdict, calc_bear_risk, mcCfg, mcSave, chartIn, flowIn, futIn } from './meetcode.js';
import { sameHeld } from './acesign.js';
import { shakeOf } from './simup.js';
import { isMeetVia } from './meetfloor.js';
import { ML, MLH, moOn, mlAdd, bnTag, noBtc } from './meetline.js';
import { C4, crewA, crewB, crewC, crowdHot, crewD, taroCard, taroSay, dianaCard, dianaSay, vibeCard, vibeSay, cardOn, cardVotes, bullCard, bullSay, bearCard, team4, strOf, histOf, btcUp50, coinRest } from './crew4.js';
import { SK4, throttle, skNew } from './streak4.js';
import { RS, rsScan, rsSig, rsAdd, rsTick, rsHtml } from './rsflow.js'; // 💪 v228.288 독립 수급
import { mnExtreme } from './minho.js';
import { blitzPlan, guardCard, planSay, guardSay, oppStat, oppCard, oppSay, brakeCard, brakeSay, gateCard, gateSay, dayLeft, aceFirst, aceFinal, aceTag } from './blitzplan.js'; // 📝 v228.291
import { scSee, scPut, scCards, cardCalls, scTick, scHtml } from './sellcards.js'; // 🎴 v228.292 매도 분석팀 카드 (실전 표)
import { roomOf, roomSay, pmExit, btc60Of, aceChoice, trimWant } from './sellroom.js'; // 🏛 v228.292 매도 토론·데스크·리스크·승우
import { mcapOf } from './mcap.js'; // 🏥 재윤 카드 (받아 둔 값만)
import { swSig, SW_RISK, SW_ABC } from './swing.js'; // 🌊 v228.288 C안 신호
import { s4Add, s4Book, s4Put, s4Tick, s4Fail, s4Html, rndPick, cntKey } from './shadow4.js';
import { laneWarn } from './market.js';
import { tgSend, tgReady } from './notify.js';
import { gcJudge, gcOn, gcRule, novaCard, novaSay, feedsLoad } from './gichan.js';
import { ngArts } from './novagate.js';
import { nlSevere } from './newssev.js';
import { bookImbalance } from './ta.js';
import { SELL, holdAlt } from './sellmeet.js';
import { hotNow } from './simgate.js';
import { GOFF } from './meetgate.js';
import { stale_snapshot_seal, correlation_cluster_check, debate_arbiter, order_feasibility_guard, audit_attribution, CAUSE_KO, safety_check, fresh_quote_guard, rrOf, slip_bps } from './meetskills.js';
import { blitz_guard, risk_team, hard4, BG } from './blitzguard.js';
import { HS, halfStopWhy, halfStopPx, hsPut, hsTick, hsStat } from './halfstop.js';
import * as J from './journal.js';
export { blitz_guard as blitzGuard, risk_team, throttle };

const frz = o => { for (const v of Object.values(o)) if (v && typeof v === 'object') frz(v); return Object.freeze(o); };
export const MO = frz({
  key: 'meetOneLog', keep: 600, swKeep: 200, sameMs: 10 * 60e3, gradeMs: 3600e3, dropMs: 90 * 60e3, everyMs: 30e3,
  yes: 3, lossMs: 2 * 3600e3, slipPct: BG.slipPct, psMs: 30 * 60e3, psDrop: 20 * 60e3, psKeep: 200, minSell: 5000,
  sig: { spread: 0.25, buy: 50, imb: -0.3 }, ageMs: 90e3, barMs: 300e3, idKeep: 300, syncKrw: 5000, syncMs: 30 * 60e3 /* 앱이 거래한 지 30분 안에만 '주문 결과를 놓침'으로 봄 · 그 뒤는 대표님이 직접 산 것 */, cb: { n: 3, ms: 300e3 }, evKeep: 300, evMs: 3600e3,
  th: { ms: [...SK4.gapMs] }, half: 6000 /* 엔진 바닥 · 5,000원 바로 위면 값이 내릴 때 못 팖 */,
  sw: { sp: 3, tp: 6, ms: 72 * 3600e3, max: 8, n: 30 },
  sell: { everyMs: 20e3, againMs: 10e3, confMs: 65e3, coolMs: 180e3, trailMin: 0.5, trailMax: 1.2, actCoolMs: 60e3, gapPct: 0.25, tpPx: 45e3, dump1: -0.5, dumpVol: 3, btc5: -0.7, wall: -0.5, peak: 0.6, sub10: 10 * 60e3 },
});
// 거절 이유 코드
export const REJECT = frz({
  QUORUM: '찬성 2명 미달', TEAM_SUM: '합계 0.8 미달', MISSING: '자료가 빠짐', STOP_RR: '손익비가 안 나옴', INVALID: '강혁 무효화 가격이 이미 깨짐', FEE_DRAG: '오를 폭이 수수료를 못 넘음', RISK_GATE: '리스크팀 둘 다 거절 · 승우 확신 낮음', KILL: '새 매수 멈춤 중', WARNING: '유의 종목', STOP_COOL: '손절 뒤 30분 쉼', REENTRY: '산 지 30분이 안 됨', STALE_MARKET: '시세가 15초 넘게 늦음',
  CHASE: '이미 많이 오름 (추격 매수 차단)', NO_SIGNAL: '시완 신호 없음', TRIGGER_UNCONFIRMED: '신호는 있지만 확인이 안 됨', CALLS_LOW: '4명 중 살만하다가 모자람', DEBATE_FAIL: '반박을 못 넘음', MTF_LOW: '차트 방향이 안 맞음', SHAKE_HIGH: '흔들림 손절 확률이 높음', SELL_PRESSURE: '매도 쏠림',
  SPREAD_WIDE: '호가 차이가 큼', DEPTH_LOW: '매수 잔량이 모자람', WALL_NEAR: '가까운 매도벽', BAD_NEWS: '큰 악재', CRASH: '급락 중', COOLDOWN: '같은 신호 쉬는 시간', SLIPPAGE: '그새 값이 오름', REGIME_BLOCK: '시장 분위기', HELD: '이미 가진 코인', CLUSTER: '가진 코인들과 같이 움직임', MOMENTUM_WEAK: '단기 힘이 약함', SCHEMA_FAIL: '자료를 못 읽음', FUTURE_DATA: '나중 시각 자료가 섞임', SWING_SHADOW: '이 스윙 신호는 실전에 안 씀', SWING_FULL: '스윙 보유가 꽉 참', BTC_WEAK: '비트코인이 50일 평균 아래', BTC_MISSING: '비트코인 50일 평균을 못 읽음', CANNOT_BUY: '어차피 못 사요', MIN_ORDER: '나누면 5,000원 아래', SUB10M_ALT_GUARD: '알트 10분 안 (기록만)',
  DUPLICATE: '같은 신호로 이미 처리함', STALE_SNAPSHOT: '시세가 낡음', SYNC_MISMATCH: '앱 기록과 빗썸 잔고가 다름', API_BREAKER: 'API 오류가 이어져 쉼', STREAK_THROTTLE: '연속 손실이라 천천히', STOP_NOT_HIGHER: '손절선이 더 안 높음', NEEDS_STOP: '손절선을 못 올림', SHADOW: '기록만', LOG_ONLY: '기록만',
});
const num = v => typeof v === 'number' && Number.isFinite(v), arr = v => (Array.isArray(v) ? v : []), r2 = v => Math.round(v * 100) / 100, nn = v => (num(v) ? v : null), won = n => Math.round(+n || 0).toLocaleString('ko-KR');
const px4 = v => { const a = Math.abs(v), d = a >= 1000 ? 0 : a >= 10 ? 2 : a >= 1 ? 4 : 8; return (+v).toLocaleString('ko-KR', { maximumFractionDigits: d }); }, sg = v => `${v > 0 ? '+' : ''}${r2(v)}%`;

// ── 🔒 AI 0번 잠금 ── 회의에 넘기는 AI 통로를 막음 · 조건부 기찬 AI(gichan.js)만 ⚙ 켰을 때 따로
export const AIZ = { blocked: 0 };
export function moLock(llm, cfg) { const no = async () => { AIZ.blocked++; throw new Error('회의는 AI 0번 (잠금)'); }; return { ready: false, mo: 1, ask: no, batchSubmit: no, batchFetch: no, gic: gcOn(cfg) && llm?.ready && typeof llm.ask === 'function' ? q => llm.ask(q) : null }; }
// 영민: 시장 분위기를 코드로 (AI 없음)
export function vibeCode(ctx) {
  const M = ctx.snap?.market || {}, d = nn(M.btcChg24h), b = nn(ctx.btc15), off = (num(b) && b <= -1) || (num(d) && d <= -4), on = !off && num(d) && d > 0;
  const regime = off ? 'risk_off' : on ? 'risk_on' : 'neutral', t = `비트코인 24시간 ${num(d) ? sg(d) : '모름'} · 15분 ${num(b) ? sg(b) : '모름'}`;
  return { regime, summary: `시장 분위기 ${off ? '위험' : on ? '좋음' : '보통'}: ${t}`, evidence: [t], items: [] };
}

// ── ⏱ 나중 시각 자료 검사 ── at 뒤의 시각이 하나라도 있으면 그 칸 이름들 (순수)
const TKEY = /(^|_)(at|ts)$|At$|Ts$|^time$|^t$/;
export function futureLeak(o, at, path = '', out = [], deep = 0) {
  if (!o || typeof o !== 'object' || deep > 6) return out;
  for (const [k, v] of Object.entries(o)) {
    const p = path ? `${path}.${k}` : k;
    if (v && typeof v === 'object') futureLeak(v, at, p, out, deep + 1);
    else if (TKEY.test(k)) { const t = typeof v === 'number' ? v : typeof v === 'string' ? Date.parse(v) : NaN; if (t > at) out.push(p); }
  } return out;
}

// ── features_4pack: 기술 · 수급/호가 · 변동성 · 위험 (점수 없음 · 숫자만) ──
// 🗣 v228.278 영민 심리: 공포·탐욕 지수 + 커뮤니티(인기 검색·투표·글 수)를 숫자로만 읽음 (AI 0 · 글 내용은 안 읽음)
//  받는 일은 회의를 CMW.waitMs 넘게 안 붙잡음 · 늦게 온 것은 다음 회의에 씀 (ttl 안) · 못 받으면 모름 = 막지 않음
export const CMW = frz({ waitMs: 4e3, ttlMs: 30 * 60e3, coins: 5, greed: 80, up: 3 /* 1시간 % */, surge: 5, n1h: 10, rank: 3, votes: 10, bear: 70 });
const CMM = { fg: null, c: new Map() }; export const cmReset = () => { CMM.fg = null; CMM.c.clear(); };
export function cmPut(d, now = Date.now()) {
  if (d?.fearGreed && num(d.fearGreed.value)) CMM.fg = { at: now, v: d.fearGreed.value };
  for (const [m, x] of Object.entries(d?.coins || {})) {
    if (!x || !(x.trendingRank || x.votes || Object.keys(x.social || {}).length)) continue;
    const S = x.social || {}, hot = [S.stocktwits, S.bluesky, S.mastodon].filter(s => num(s?.surge) && s.n1h >= CMW.n1h).map(s => s.surge), b = nn(S.stocktwits?.bull) || 0, r = nn(S.stocktwits?.bear) || 0;
    CMM.c.delete(m); CMM.c.set(m, { at: now, rank: nn(x.trendingRank), up: nn(x.votes?.upPct), surge: hot.length ? Math.max(...hot) : null, bear: b + r >= CMW.votes ? Math.round(r / (b + r) * 100) : null });
  } while (CMM.c.size > 200) CMM.c.delete(CMM.c.keys().next().value);
}
export function cmOf(m, now = Date.now()) { const ok = x => (x && now >= x.at && now - x.at <= CMW.ttlMs ? x : null), g = ok(CMM.fg), c = ok(CMM.c.get(m)); return { fg: g ? g.v : null, rank: c?.rank ?? null, up: c?.up ?? null, surge: c?.surge ?? null, bear: c?.bear ?? null }; }
// 먼저 물어볼 코인: 신호가 켜진 코인부터 몇 개만 (무료 요청 한도)
export const cmPicks = picks => arr(picks).map((p, i) => { let n = 0; try { n = siwanSignals(features4(p)).length; } catch { n = 0; } return [p, n, i]; }).sort((a, b) => b[1] - a[1] || a[2] - b[2]).slice(0, CMW.coins).map(x => x[0]);
// 영민 심리 판정: { no: 이유 | '', t: 한 줄 } (순수)
export function moodOf(c = {}, r60 = null) {
  const up = num(r60) && r60 >= CMW.up, L = [num(c.fg) && `공포·탐욕 ${c.fg}${c.fg >= 75 ? '(탐욕)' : c.fg <= 25 ? '(공포)' : ''}`, num(c.rank) && `인기 검색 ${c.rank}위`, num(c.surge) && `글 ${c.surge}배`, num(c.bear) && `약세 글 ${c.bear}%`, num(c.up) && `투표 오름 ${c.up}%`].filter(Boolean);
  const no = num(c.bear) && c.bear >= CMW.bear ? `커뮤니티 글 ${c.bear}%가 약세예요` : up && num(c.surge) && c.surge >= CMW.surge ? `이미 오른 뒤 글이 ${c.surge}배로 몰려요` : up && num(c.rank) && c.rank <= CMW.rank ? `이미 오른 뒤 인기 검색 ${c.rank}위예요` : up && num(c.fg) && c.fg >= CMW.greed ? `극단적 탐욕(${c.fg})인데 이미 올랐어요` : '';
  return { no, t: L.length ? L.join(' · ') : '심리 자료 모름' };
}
export function features4(pick, { btc15 = null, regime = 'neutral', news = null, mood = null, btcK = null, now = Date.now() } = {}) {
  const s = pick.sf || {}, f = pick.f || {}, x = pick.mx || {}, b = pick.book || {}, t = pick.tape || {}, px = nn(+pick.ticker?.price), R = mcCfg().risk;
  let wall = null; try { wall = calc_bear_risk({ px, mx: x, ob: pick.obk || null }).wall; } catch { wall = null; }
  return { snapshot_ts: now, px,
    tech: { mtf: nn(pick.cf?.mtf), e60: nn(x.e60), up1h: f.trend1h ? f.trend1h === 'up' : null, ema: s.m5?.aboveEma20 ?? null, emaGap: num(s.m5?.ema20) && px ? r2((px / s.m5.ema20 - 1) * 100) : null, rsi: nn(s.m5?.rsi14), r5: nn(s.ret5m), r60: nn(s.ret60m), pos60: nn(s.posIn60mRangePct), vwap: nn(s.vsVwap60mPct), turn: f.macdTurn || null, bb: nn(x.bb) },
    flow: { imb: nn(b.imbalance), sp: nn(b.spreadPct), vx: nn(s.value5mVsAvg), buy: nn(t.buyPct1) ?? nn(t.buyPct), ...roleFlow(pick, btcK) }, fut: futIn(pick) || {}, vol: { pn: nn(shakeOf(pick.sim)), atr: nn(s.m5?.atrPct), w5: nn(x.w5) },
    risk: { btc15: nn(btc15), regime, wall: !!(wall && wall.distPct <= R.wallNearPct && wall.x >= R.wallX), news: news?.verdict || null }, mood: mood || {} };
}
// 🧩 v228.279 7명 → 4명으로 합칠 때 빠졌던 몫: 민재(볼린저) · 재윤(하준의 큰손 체결·체결 속도 + 김프·거래대금 순위) · 영민(헌재의 펀딩비·미결제약정)
//  자료가 없으면 모름 = 안 막음 · 숫자 기준은 예전 계산(meetcode)과 같은 칸을 씀
export const ROLE = frz({ whaleN: 2, whaleX: 2, whaleKRW: 1e7, pace: 1.5 });
const roleFlow = (pick, btcK) => { const t = pick.tape || {}; let f = {}; try { f = flowIn(pick, btcK); } catch { f = {}; } return { wn: nn(t.whaleN), wb: nn(t.whaleBuy), ws: nn(t.whaleSell), pace: nn(t.paceX), rank: nn(f.rank), kg: num(f.kimchi) && num(f.btcK) ? r2(f.kimchi - f.btcK) : null }; };
export function bollOf(T = {}) { const C = mcCfg().chart; if (!num(T.bb)) return { no: '', t: '' }; const p = Math.round(T.bb * 100); return { no: T.bb >= C.bbTop && num(T.rsi) && T.rsi >= 70 ? `볼린저 위로 벗어남 ${p}% · RSI ${T.rsi}` : '', t: `볼린저 ${p}%` }; }
export function whaleOf(L = {}) {
  const C = mcCfg().flow, man = v => `${Math.round(v / 1e4).toLocaleString('ko-KR')}만`, w = num(L.wn) && L.wn > 0;
  const no = w && L.wn >= ROLE.whaleN && L.ws >= ROLE.whaleKRW && L.ws >= ROLE.whaleX * (L.wb || 0) ? `큰손이 팔아요 (판 것 ${man(L.ws)}원 · 산 것 ${man(L.wb || 0)}원)` : num(L.kg) && L.kg >= C.kimchi ? `김프가 비트코인보다 ${L.kg}%p 비싸요` : '';
  return { no, t: [w && `큰손 산 것 ${man(L.wb || 0)}·판 것 ${man(L.ws || 0)}원`, num(L.pace) && `체결 속도 ${L.pace}배`, num(L.kg) && `김프 차이 ${L.kg}%p`, num(L.rank) && `거래대금 ${L.rank}위`].filter(Boolean).join(' · ') };
}
export function futHot(x = {}) { const C = mcCfg().fut, t = [num(x.fund) && `펀딩비 ${x.fund}%`, num(x.oi) && `미결제약정 ${sg(x.oi)}`].filter(Boolean).join(' · '); return { no: num(x.fund) && (x.fund >= C.fundMax || (x.fund >= C.fundHot && num(x.oi) && x.oi >= C.oiPct)) ? `선물이 과열이에요 (${t})` : '', t }; }
// ── 시완 신호 6종 ── 켜짐(trigger) + 확인 3개(체결·호가 차이 · 큰 시간대 방향 · 호가·벽)가 다 맞아야 pass
export const SW_SIG = frz([
  { code: 'SW_BRK_VOL', ko: '거래량 돌파', p: 1, style: 'SCALP', cd: 900, on: (T, F) => T.pos60 >= 90 && F.vx >= 2 && T.r5 > 0, tag: (T, F) => `1시간 고점 ${T.pos60}% · 거래량 ${F.vx}배` },
  { code: 'SW_NEWS_CATALYST', ko: '호재 뉴스', p: 2, style: 'SCALP', cd: 3600, on: (T, F, K) => K.news === 'BULLISH' && T.r5 >= 0, tag: () => '호재 기사' },
  { code: 'SW_PB_MA', ko: '눌림목 지지', p: 3, style: 'SCALP', cd: 900, on: T => T.up1h === true && T.ema === true && Math.abs(T.emaGap ?? 9) <= 0.5 && T.r5 >= 0, tag: T => `5분 이평선에서 ${sg(T.emaGap)}` },
  { code: 'SW_FLOW_IMB', ko: '매수 쏠림', p: 4, style: 'SCALP', cd: 600, on: (T, F) => F.imb >= 0.3 && F.buy >= 55, tag: (T, F) => `쏠림 ${F.imb} · 매수 체결 ${F.buy}%` },
  { code: 'SW_REGIME_FLIP', ko: '추세 전환', p: 5, style: 'SWING', cd: 14400, on: T => T.turn === 'golden' && T.up1h === true, tag: () => '15분 MACD 위로 전환' },
  { code: 'SW_OVERSOLD_REV', ko: '과매도 반등', p: 6, style: 'SCALP', cd: 1800, on: T => num(T.rsi) && T.rsi <= 35 && T.r5 > 0, tag: T => `RSI ${T.rsi}` },
]);
const KO = { ...Object.fromEntries(SW_SIG.map(s => [s.code, s.ko])), SW_HI20: '🌊 20일 최고가 돌파', [RS.code]: RS.ko };
export const virtOn = (cfg = ENG?.cfg) => cfg?.swingC === 'off'; // 🌊 v228.288 실전 구조를 켜면 가상 스윙·가상 손절·무작위 비교 기록을 모두 끔
export function siwanSignals(F) {
  const T = F.tech, L = F.flow, K = F.risk, C = MO.sig, out = [];
  const exec = num(L.sp) && L.sp < C.spread && (num(L.buy) ? L.buy >= C.buy : num(L.vx) && L.vx >= 1), htf = num(T.mtf) && T.mtf >= ML.mtf && T.e60 !== -1, book = !(num(L.imb) && L.imb <= C.imb) && !K.wall;
  for (const s of SW_SIG) {
    let on = false; try { on = !!s.on(T, L, K); } catch { on = false; } if (!on) continue;
    const pass = exec && htf && book;
    out.push({ signal_code: s.code, priority: s.p, suggested_style: s.style, cooldown_sec: s.cd, pass_bool: pass, reason_tags: [s.tag(T, L, K)], confidence_flags: { exec, htf, book }, snapshot_ts: F.snapshot_ts, blocked_reason: pass ? null : !exec ? (num(L.sp) && L.sp >= C.spread ? 'SPREAD_WIDE' : 'TRIGGER_UNCONFIRMED') : !htf ? 'MTF_LOW' : K.wall ? 'WALL_NEAR' : 'SELL_PRESSURE' });
  } return out.sort((a, b) => a.priority - b.priority);
}
// 같은 코인의 여러 신호 → 하나 (1순위 + 보조 꼬리표)
export function mergeSignals(S) { const ok = arr(S).filter(s => s.pass_bool), p = ok[0] || null; return { primary: p, extra: ok.slice(1).map(s => s.signal_code), all: arr(S).map(s => s.signal_code), tags: ok.flatMap(s => s.reason_tags) }; }

// ── 4명 한마디 (예/아니오) ── 모르는 자료는 살 때 '아니다'
export function calls4(F) {
  const T = F.tech, L = F.flow, K = F.risk, mo = moodOf(F.mood, T.r60), bb = bollOf(T), wh = whaleOf(L), fu = futHot(F.fut), j = (...a) => a.filter(Boolean).join(' · ');
  return { TARO: { ok: T.ema === true && num(T.r5) && T.r5 > -0.3 && !(T.rsi >= 78) && !bb.no, why: bb.no || j(`5분 이평선 ${T.ema === true ? '위' : T.ema === false ? '아래' : '모름'}`, `RSI ${T.rsi ?? '–'}`, bb.t) },
    DIANA: { ok: num(L.imb) && L.imb > MO.sig.imb && ((num(L.buy) && L.buy >= 50) || (num(L.vx) && L.vx >= 1) || (num(L.pace) && L.pace >= ROLE.pace)) && !wh.no, why: wh.no || j(`매수 체결 ${L.buy ?? '–'}%`, `거래량 ${L.vx ?? '–'}배`, wh.t) },
    NOVA: { ok: K.news !== 'BEARISH' && K.news !== 'BLOCK_BAD_NEWS', why: K.news === 'BULLISH' ? '호재가 있어요' : K.news === 'BEARISH' || K.news === 'BLOCK_BAD_NEWS' ? '악재가 있어요' : '걸리는 소식 없음' },
    VIBE: { ok: K.regime !== 'risk_off' && !(T.r60 >= 6) && !(T.rsi >= 80) && !mo.no && !fu.no, why: K.regime === 'risk_off' ? '시장이 위험해요' : T.r60 >= 6 ? `1시간 ${sg(T.r60)} 과열` : T.rsi >= 80 ? `RSI ${T.rsi} 과열` : mo.no || fu.no || j('과열 아님', mo.t, fu.t) } };
}
export const yesOf = C => Object.values(C).filter(c => c.ok).length;
// ── 강혁·동헌 2턴 ── 숫자 사실만: 손절 자리 · 무효화 자리 · 직전 같은 신호 결과
export function debate2(F, C, { sp = null, tp = null, support = null, stop = null, lastLoss = false, cost = 0.18 } = {}) {
  const T = F.tech, L = F.flow, rr = num(sp) && num(tp) ? r2((tp - cost) / (sp + cost)) : null, yes = Object.values(C).find(c => c.ok), no = Object.values(C).find(c => !c.ok);
  const facts = { stop: num(sp) && sp > 0 && num(rr) && rr >= 1, invalid: !(support > 0) || !(stop > 0) || F.px > support, recall: !lastLoss };
  const arb = debate_arbiter({ side: 'B', yes: yesOf(C), facts }); // 1턴 근거 · 2턴 무효화·반박·지난번 결과 → 판정은 강혁·동헌이 아니라 debate_arbiter
  return { rr, facts, arb, ok: !arb.void, count: arb.count,
    bull: [yes?.why || '근거가 약해요', facts.stop ? `손절 −${r2(sp)}% · 목표 +${r2(tp)}% · 비용 빼고 손익비 ${rr}배` : '손익비가 안 나와요'],
    bear: [no?.why || (L.vx < 1 ? `거래량 ${L.vx}배로 적어요` : `1시간 ${num(T.r60) ? sg(T.r60) : '모름'} 움직였어요`), !facts.invalid ? '지지선이 이미 깨졌어요' : !facts.recall ? '조금 전 같은 신호로 졌어요' : '무효화 자리는 지켜지고 있어요'] };
}
// ── 승우 판결 ── ① 살지 말지 (T: 4인 합의 · G: 안전검사에 걸린 것) ② 스타일 ③ 가격 (안 사면 뒤 칸은 비움)
export function aceBuy(T, G, M, plan) {
  const no = (code, why) => ({ direction: 'HOLD', code, why, style: null, entry: null, stop: null, target: null });
  if (!T?.ok) return no(T?.code || 'MISSING', T?.why || ''); if (G) return no(G.code, G.why);
  return { direction: 'BUY', code: null, why: '', style: M.primary.suggested_style, entry: plan.px, stop: plan.stop, target: plan.target };
}
// ── 기록 (민호·태오 감사) ── 줄: side · m · triggered_signals · primary_signal · final_action · blocked_by_gate · signals(신호마다 확인 칸) · calls · cnt · style · px · y(1시간 뒤 비용 뺀 %)
export const moBook = () => { let v; try { v = load(MO.key, null); } catch { v = null; } return { rows: arr(v?.rows), sw: arr(v?.sw), ids: arr(v?.ids), ev: arr(v?.ev), ps: arr(v?.ps), hs: arr(v?.hs), au: v?.au || null }; };
const put = b => save(MO.key, { rows: b.rows.slice(-MO.keep), sw: b.sw.slice(-MO.swKeep), ids: b.ids.slice(-MO.idKeep), ev: b.ev.slice(-MO.evKeep), ps: b.ps.slice(-MO.psKeep), hs: b.hs.slice(-HS.keep), au: b.au });
export function moAdd(rows, now = Date.now()) {
  if (roWatch()) return 0; const b = moBook(); let n = 0;
  for (const r of rows) { const d = b.rows.findLast(x => x.m === r.m && x.side === r.side); if (r.side === 'B' && d && now - d.t < MO.sameMs && d.final_action === r.final_action && d.blocked_by_gate === r.blocked_by_gate) continue; b.rows.push({ t: now, ...r }); n++; }
  if (n) put(b); return n;
}
const sigRow = s => ({ signal_code: s.signal_code, confidence_flags: s.confidence_flags, snapshot_ts: s.snapshot_ts, blocked_reason: s.blocked_reason });
export function swingAdd(r, now = Date.now()) { if (roWatch() || !(r.px > 0)) return false; const b = moBook(), O = b.sw.filter(x => x.r == null); if (O.length >= MO.sw.max || O.some(x => x.m === r.m)) return false; b.sw.push({ t: now, m: r.m, px: r.px, sg: r.sg }); put(b); return true; }
export function moTick(eng, now = Date.now()) {
  if (roWatch() || eng?.roOn) return; const q = arr(eng?.polls).at(-1), ok = q && now - q.at <= 90e3, cost = roundTripPct(eng?.cfg || {}), b = moBook(); let ch = false;
  for (const r of b.rows) { if (r.side !== 'B' || r.y !== undefined || r.x || !(r.px > 0) || now < r.t + MO.gradeMs) continue; const p = ok && now <= r.t + MO.dropMs ? +q.px?.[r.m] : 0; if (p > 0) { r.y = r2((p / r.px - 1) * 100 - cost); ch = true; } else if (now > r.t + MO.dropMs) { r.x = 1; ch = true; } }
  if (virtOn(eng?.cfg)) for (const s of b.sw) { if (s.r != null) continue; const p = ok ? +q.px?.[s.m] : 0, d = p > 0 ? (p / s.px - 1) * 100 : null, late = now - s.t >= MO.sw.ms; if (d == null) { if (now - s.t > MO.sw.ms * 2) { s.r = -cost; s.w = 'lost'; ch = true; } continue; } if (d <= -MO.sw.sp || d >= MO.sw.tp || late) { s.r = r2(d - cost); s.w = d <= -MO.sw.sp ? 'stop' : d >= MO.sw.tp ? 'target' : 'time'; s.e = now; ch = true; } }
  try { const K = s4Book(); if (ok && scTick(K.sl, q.px, now)) s4Put(K, now); } catch { /* 기록만 */ }
  try { if (ok) rsTick(q.px, cost, now); } catch { /* 기록만 */ }
  try { if (evTick(eng, b, q && ok ? q.px : null, now)) ch = true; } catch { /* 기록만 */ }
  try { if (psTick(eng, b, ok ? q.px : null, now)) ch = true; } catch { /* 기록만 */ }
  if (virtOn(eng?.cfg)) try { if (hsRun(eng, b, ok ? q.px : null, now)) ch = true; } catch { /* 기록만 */ }
  try { const K = s4Book(), g = ok && s4Tick(K.rows, q.px, cost, now), t = skNew(thNow(now, eng), K.sk, now); if (t) { K.sk = now; eng.ui?.say?.('AGGR', t.split('\n')[0]); if (tgReady(eng.cfg)) tgSend(t, `sk4:${now}`, eng.cfg); } if (g || t) s4Put(K, now); } catch { /* 기록·알림만 */ }
  try { const t = auditSay(b, now, eng?.cfg?.mode); if (t) { ch = true; for (const [w, x] of t) eng.ui?.say?.(w, x); } } catch { /* 기록만 */ }
  if (ch) put(b);
}

// ── 🔑 같은 신호 · 같은 5분봉 · 같은 방향은 한 번만 ── 키: 코인|신호|봉 시각|B·S (앱을 껐다 켜도 남음)
export const idKey = (m, sig, side, t) => `${m}|${sig}|${Math.floor(t / MO.barMs) * MO.barMs}|${side}`;
export function idTake(key) { if (roWatch()) return false; const b = moBook(); if (b.ids.includes(key)) return false; b.ids.push(key); put(b); return true; }
// ── 🔌 회의 전용 차단기 ── 호가·잔고를 3번 연달아 못 읽으면 회의 매수만 5분 쉼 (손절·매도는 상관없음)
const CB = { n: 0, until: 0 };
export const cbNote = (ok, now = Date.now()) => { if (ok) { CB.n = 0; return; } if (++CB.n >= MO.cb.n) { CB.until = now + MO.cb.ms; CB.n = 0; } };
export const cbOpen = (now = Date.now()) => CB.until > now && CB.until - now <= MO.cb.ms; export const cbReset = () => { CB.n = 0; CB.until = 0; };
// ── 🐢 연패 속도 조절은 streak4.js ──
// 직전 연패를 감사 기록으로 집계 (민호·태오): 진 신호 · 판 이유 · 그동안의 거절 코드 (많은 순)
export function streakTags(th, rows) {
  const top = L => Object.entries(L.filter(Boolean).reduce((o, k) => ((o[k] = (o[k] || 0) + 1), o), {})).sort((a, b) => b[1] - a[1]).slice(0, 3); const S = arr(th?.streak); if (!S.length) return null;
  const t0 = Math.min(...S.map(t => Date.parse(t.opened || t.at))), t1 = Date.parse(S.at(-1).at); return { sig: top(S.map(t => t.ai?.sg)), why: top(S.map(t => t.why)), gate: top(arr(rows).filter(r => r.side === 'B' && r.t >= t0 - 3600e3 && r.t <= t1).map(r => r.blocked_by_gate)) };
}
let ENG = null; const thNow = (now, e = ENG) => { try { return throttle(J.trades(), e?.cfg?.mode || 'live', now, arr(e?.st?.positions).filter(p => p.ai?.mo).map(p => +p.openedAt)); } catch { return { on: false }; } };
// ── 📊 v228.279 채점 (기록만 · 결재에는 안 씀) ──
// 4명 적중률: 살 때 한마디를 1시간 뒤 값으로 (비용 뺌) · hit = 살만하다→올랐음 · 아니다→안 올랐음
export function callStat(b = moBook()) {
  return ['TARO', 'DIANA', 'NOVA', 'VIBE'].map(k => { const q4 = b.rows.some(r => r.q4), R = b.rows.filter(r => r.side === 'B' && num(r.y) && r.calls && r.calls[k] != null && (!q4 || r.q4)) /* 새 4인 기록이 있으면 그것만 */, Y = R.filter(r => r.calls[k]), N = R.filter(r => !r.calls[k]), av = L => (L.length ? r2(L.reduce((a, r) => a + r.y, 0) / L.length) : null);
    return { k, n: R.length, yn: Y.length, nn: N.length, y: av(Y), no: av(N), hit: R.length ? Math.round(R.filter(r => (r.calls[k] ? r.y > 0 : r.y <= 0)).length / R.length * 100) : null }; });
}
// 판 뒤 30분: 새 회의로 산 거래를 판 값 → 30분 뒤 값 (%) · 플러스면 더 올랐음 = 일찍 판 것
function psTick(eng, b, P, now) {
  let ch = false; const mode = eng?.cfg?.mode || 'dry';
  for (const t of J.trades().slice(-60)) { const at = Date.parse(t?.at); if (!t?.ai?.mo || t.gone || !(t.exit > 0) || (t.mode || 'dry') !== mode || !(at > 0) || now < at || now - at > MO.psMs || b.ps.some(x => x.id === t.pid)) continue; b.ps.push({ id: t.pid, m: t.market, t: at, px: t.exit, w: t.why }); ch = true; }
  for (const x of b.ps) { if (x.y !== undefined || x.x || now < x.t + MO.psMs) continue; const p = now <= x.t + MO.psMs + MO.psDrop ? +P?.[x.m] : 0; if (p > 0) { x.y = r2((p / x.px - 1) * 100); ch = true; } else if (now > x.t + MO.psMs + MO.psDrop) { x.x = 1; ch = true; } } return ch;
}
export function afterStat(b = moBook()) { const G = {}; for (const x of b.ps) if (num(x.y)) (G[x.w || '–'] ||= []).push(x.y); return Object.entries(G).map(([w, v]) => ({ w, n: v.length, up: v.filter(y => y > 0).length, y: r2(v.reduce((a, c) => a + c, 0) / v.length) })).sort((a, c) => c.n - a.n); }
// ── 🧪 v228.280 가상 손절 (SHADOW_HALF_STOP) ── 기록만 · pos 는 읽기만 함
const hsWon = v => (v >= 100 ? won(v) : String(+(+v).toPrecision(5)));
function hsRun(eng, b, P, now) {
  if (!b.hs.some(h => !h.done)) return false; const S = arr(eng?.st?.positions), T = J.trades(), { ch, fin } = hsTick(b.hs, { now, open: id => S.some(p => p.id === id), px: m => (S.some(p => p.market === m) ? +eng.prices?.[m] : 0) || +P?.[m] || 0, trade: id => { const t = T.findLast(t => t.pid === id); return t ? { exit: +t.exit, at: Date.parse(t.at), why: t.why, gone: t.gone } : null; } });
  for (const h of fin) eng.ui?.say?.('AGGR', `🧪 가상 손절 비교 ${String(h.m).slice(4)}: ${h.ht == null ? '가상 손절선에 안 닿음 (결과 같음)' : `당겼다면 ${hsWon(h.hp)}원 · 실제 ${hsWon(h.rx)}원 → ${h.d > 0 ? '당긴 쪽이 덜 잃음' : h.d < 0 ? '안 당긴 쪽이 나음' : '같음'} (${sg(h.d)})`}`);
  return ch;
}
function hsSee(pos, f, S, a, now) { // 회의 결과를 본 뒤 → 로그 한 칸 | null
  const tie = a.action === 'KEEP' && a.cnt === '2:2'; if (!tie || !(f.net <= 0)) return null; const last = moBook().rows.findLast(r => r.side === 'S' && r.pid === pos.id && r.cnt);
  const why = halfStopWhy({ tie, net: f.net, strong: S.some(s => JH_SIG[s.signal_code]?.strong), prevTie: last?.cnt === '2:2' && last.final_action === 'KEEP' && last.net <= 0 }), stop = Math.max(+pos.stop || 0, +a.stop || 0), v = why && halfStopPx({ px: f.px, stop, gapPct: MO.sell.gapPct });
  return v ? { action: HS.code, blocked_by_gate: 'LOG_ONLY', why, stop, v, px: f.px } : null;
}
// ── 🔎 민호·태오 감사·복기 입력 ── 스윙 30건 · 연패 풀림 조건 · 거절 이유 · 손익 원인 (점검만 · 스스로 켜거나 끄지 않음)
export function auditInput(b = moBook(), th = { on: false }) {
  const g = swingStat(b), by = {}; for (const e of b.ev) { const a = audit_attribution(e); if (a && !a.win) by[a.cause] = (by[a.cause] || 0) + 1; }
  return { swing: { ...g, need: MO.sw.n, ready: g.n >= MO.sw.n && g.per > 0 }, throttle: { on: !!th.on, level: th.level || 0, streak: streakTags(th, b.rows) }, half: hsStat(b.hs), reject: rejectStat(b), loss: Object.entries(by).sort((a, c) => c[1] - a[1]) };
}
const kDay = t => new Date(t + 9 * 3600e3).toISOString().slice(0, 10);
function auditSay(b, now, mode) { // 하루 한 번 (한국 밤 9시 뒤)
  const d = kDay(now), h = new Date(now + 9 * 3600e3).getUTCHours(); if (h < 21 || b.au === d || !b.rows.some(r => kDay(r.t) === d)) return null; b.au = d; const A = auditInput(b, throttle(J.trades(), mode || 'live', now)), R = A.reject.slice(0, 2).map(r => `${REJECT[r.k] || r.k} ${r.n}건(1시간 뒤 ${sg(r.y)})`).join(', ');
  return [['CONS', `🔎 오늘 회의 감사: 손해의 원인 ${A.loss.map(([k, n]) => `${CAUSE_KO[k]} ${n}`).join(' · ') || '아직 없음'}${R ? ` · 많이 거절한 이유 ${R}` : ''}${A.half.n ? ` · 🧪 가상 손절 ${A.half.n}건 (닿음 ${A.half.hit})` : ''}`], ['AGGR', `${virtOn() ? `🌊 스윙 가상 ${A.swing.n}/${A.swing.need}건${A.swing.per == null ? '' : ` · 1만원당 ${A.swing.per > 0 ? '+' : ''}${A.swing.per}원`} · ` : ''}${A.throttle.on ? '🐢 연속 손실로 천천히 사는 중' : '연속 손실 쉼 없음'}${A.half.end ? ` · 🧪 가상 손절 비교 ${A.half.end}건: 평균 ${sg(A.half.d)} (나음 ${A.half.better} · 나쁨 ${A.half.worse})` : ''}`]];
}
// ── 🧾 거래별 손익 나누기 ── 신호(원래 손절·목표·60분까지 그냥 뒀다면) + 관리(실제로 판 것과의 차이) + 실행 드래그(미끄러짐·수수료) = 실제 손익%
//  as1·as5: 산 뒤 1분·5분의 움직임 (마이너스면 사자마자 밀림 = 역선택)
export function evTick(eng, b, P, now) {
  let ch = false; const px = m => (arr(eng.st?.positions).some(p => p.market === m) ? +eng.prices?.[m] : 0) || +P?.[m] || 0;
  for (const p of arr(eng.st?.positions)) if (p.ai?.mo && !b.ev.some(e => e.id === p.id)) { b.ev.push({ id: p.id, m: p.market, t: +p.openedAt, sg: p.ai.sg || null, s: +p.ai.px || p.entry, f: p.entry, st: p.initStop, tp: p.target, krw: Math.round(p.cost || 0) }); ch = true; }
  const open = b.ev.filter(e => e.net == null && !e.z || e.y0 == null && !e.z); if (!open.length) return ch; const T = J.trades();
  for (const e of open) {
    const v = px(e.m), a = now - e.t; if (v > 0) { const d = r2((v / e.f - 1) * 100); if (e.as1 == null && a >= 60e3 && a < 180e3) { e.as1 = d; ch = true; } if (e.as5 == null && a >= 300e3 && a < 480e3) { e.as5 = d; ch = true; }
      if (e.y0 == null && a >= 0) { const q = v <= e.st ? e.st : v >= e.tp ? e.tp : a >= MO.evMs ? v : 0; if (q > 0) { e.y0 = r2((q / e.f - 1) * 100); ch = true; } } }
    if (e.net == null) { const t = T.findLast(t => t.pid === e.id); if (t && t.gone) { e.z = 1; ch = true; } else if (t && num(+t.pct)) { e.net = +t.pct; e.why = t.why; ch = true; } }
    if (e.net != null && e.y0 != null && e.sig == null) { Object.assign(e, evSplit(e, 2 * (+eng.cfg?.feePct || 0))); ch = true; }
    if (!e.z && a > 24 * 3600e3) { e.z = 1; ch = true; }
  } return ch;
}
export function evSplit({ s, f, y0, net }, fee) { const sig = r2((f * (1 + y0 / 100) / s - 1) * 100), mgmt = r2(net + fee - y0); return { sig, mgmt, drag: r2(net - sig - mgmt) }; }
export function evStat(b = moBook()) { const E = b.ev.filter(e => num(e.sig)), av = k => { const v = b.ev.map(e => e[k]).filter(num); return v.length ? r2(v.reduce((a, x) => a + x, 0) / v.length) : null; }, m = k => (E.length ? r2(E.reduce((a, e) => a + e[k], 0) / E.length) : null); return { n: E.length, net: m('net'), sig: m('sig'), mgmt: m('mgmt'), drag: m('drag'), as1: av('as1'), as5: av('as5') }; }
export function rejectStat(b = moBook()) { const G = {}; for (const r of b.rows) if (r.side === 'B' && r.blocked_by_gate && num(r.y)) (G[r.blocked_by_gate] ||= []).push(r.y); return Object.entries(G).map(([k, v]) => ({ k, n: v.length, y: r2(v.reduce((a, x) => a + x, 0) / v.length) })).sort((a, b) => b.n - a.n); }
// ── 주문 바로 앞 검사 (meetline.mlGo 가 부름) → { code, why } | null
export async function preOrder(eng, res, now = Date.now()) {
  const no = code => ({ code, why: REJECT[code] }), m = res.market; if (cbOpen(now)) return no('API_BREAKER'); if (!stale_snapshot_seal({ ts: res.ts, now, ageMs: MO.ageMs }).ok) return no('STALE_SNAPSHOT');
  ENG = eng; const th = thNow(now); if (th.on && th.wait) return no('STREAK_THROTTLE');
  if (eng.cfg.mode === 'live') {
    if (arr(eng.st.orderIntents).some(x => x.market === m)) return no('SYNC_MISMATCH'); let acc; try { acc = await eng.api.accounts(); if (!Array.isArray(acc)) throw new Error('x'); cbNote(true, now); } catch { cbNote(false, now); return no('API_BREAKER'); }
    const a = acc.find(x => x.currency === m.slice(4)), have = (+a?.balance || 0) + (+a?.locked || 0), own = have - arr(eng.st.positions).filter(p => p.market === m && p.mode === 'live').reduce((s, p) => s + (+p.qty || 0), 0), b = eng.st.coinBase?.[m], px = +res.pick?.ticker?.price;
    if (own * px < -MO.syncKrw || (b && now - b.at <= MO.syncMs && (own - b.base) * px > MO.syncKrw)) return no('SYNC_MISMATCH');
  }
  const rest = coinRest(J.trades(), m, now, eng.st?.positions); if (rest.stopCool) return no('STOP_COOL'); if (rest.again) return no('REENTRY');
  const t0 = Date.now(); let q; try { q = await eng.api.orderbook([m]); if (!Array.isArray(q)) throw new Error('x'); cbNote(true, now); } catch { cbNote(false, now); return no('API_BREAKER'); } // ⏱ 사기 바로 앞에 새로 받은 호가로만 15초 검사
  const g = fresh_quote_guard({ ob: q.find(x => x?.market === m) || q[0], t0, px: +res.pick?.ticker?.price }); if (g.code) return { code: g.code, why: g.why };
  return idTake(idKey(m, res.sg, 'B', res.ts)) ? null : no('DUPLICATE');
}
export const swingStat = (b = moBook()) => { const v = b.sw.filter(s => num(s.r)).map(s => s.r); return { n: v.length, open: b.sw.length - v.length, per: v.length ? Math.round(v.reduce((a, x) => a + x, 0) / v.length * 100) : null }; };

// ── 매수 회의 (agents.js 가 부름 · 돌려주는 모양은 예전 4단계와 같음) ──
export async function moMeet(ctx, io, d, now = Date.now()) {
  const notes = {}, log = [], ml = [], pskip = [], results = [], wins = [], t0 = Date.now(), cyc = { n: 0 }; let ts0 = 0; const regime = d.base?.regime || 'neutral';
  const say = (w, t) => { try { io.say(w, t); } catch { /* 말만 */ } }, go = [], none = [];
  const P = arr(ctx.snap?.picks), at0 = Date.parse(ctx.snap?.at), stop = cbOpen(now) ? 'API_BREAKER' : stale_snapshot_seal({ ts: at0, now, ageMs: MO.ageMs }).code || ''; ts0 = at0;
  const th = thNow(now), slow = th.on ? streakTags(th, moBook().rows) : null, up50 = ctx.btc50 !== undefined ? ctx.btc50 : await Promise.race([btcUp50(ctx.api || ENG?.api, now).catch(() => null), new Promise(r => setTimeout(r, 5e3, null))]), all0 = stop || (up50 == null ? 'BTC_MISSING' : '') || (th.on && th.wait ? 'STREAK_THROTTLE' : '');
  // 💪 독립 수급은 비트코인이 50일 평균 아래여도 회의에 올림 (약세장에서는 이 신호만)
  const rs = all0 ? { b4: null, hit: {} } : ctx.rs || await rsScan(ctx.api || ENG?.api, P, now).catch(() => ({ b4: null, hit: {} })), wk = up50 === false, all = all0 || (wk && !P.some(p => rs.hit[p.market]) ? 'BTC_WEAK' : ''), RSL = [];
  if (Object.keys(rs.hit).length) say('SIM', `💪 비트코인 4시간 ${sg(rs.b4)}인데 혼자 강한 코인: ${P.filter(p => rs.hit[p.market]).map(p => `${p.name || p.market} +${rs.hit[p.market].d4}%p`).join(', ')}`);
  if (th.on) say('AGGR', `🐢 연속 손실이라 ${MO.th.ms[th.level] / 60e3}분에 한 번만 사요${th.wait ? ` (${Math.ceil((th.until - now) / 60e3)}분 남음)` : ''}. 진 신호 ${slow?.sig.map(([k, n]) => `${KO[k] || k} ${n}`).join(', ') || '–'} · 판 이유 ${slow?.why.map(([k, n]) => `${k} ${n}`).join(', ') || '–'}. ${th.level === 2 ? `${Math.max(1, Math.ceil((th.slowUntil - now) / 3600e3))}시간쯤 뒤 저절로 풀려요 (승인 필요 없음).` : '2번 연속 이기거나 최근 3번 합이 플러스면 풀려요.'}`);
  const S4R = [], cnt = []; if (virtOn(ctx.cfg)) try { const x = rndPick(P, now); if (x) S4R.push({ k: 'r', m: x.market, p: +x.ticker.price }); } catch { /* 기록만 */ }
  if (all) { try { s4Add({ rows: S4R, cnt: [cntKey(all)] }, now); } catch { /* 기록만 */ } const notes2 = Object.fromEntries(P.map(p => [p.market, `🪑 회의 안 함: ${REJECT[all]}`])); say('GUARD', `🪑 이번 회의는 쉬어요: ${REJECT[all]}`); return { ...d.base, decision: 'HOLD', reason: 'pskip', ml: 1, mo: 1, notes: notes2, pskip: P.map(p => ({ market: p.market, why: REJECT[all] })) }; }
  for (const pick of P) {
    const m = pick.market, hv = d.hvOf?.(m) || ''; let arts = []; try { arts = (ngArts(pick, now) || []).filter(a => !(+a.at > now)); /* 나중 시각 기사는 안 씀 */ } catch { arts = []; }
    const news = hv ? { verdict: 'BLOCK_BAD_NEWS', kind: 'CLEAR', tags: ['SEVERE'], why: hv } : gcRule(arts, now), F = features4(pick, { btc15: ctx.btc15 ?? null, regime, news, mood: cmOf(m, now), btcK: nn(ctx.snap?.market?.btcKimchi), now }), hi = swSig(m, F.snapshot_ts, ctx.cfg, now), r1 = rsSig(rs.hit[m], rs.b4, F), S = wk ? (r1 ? [r1] : []) : [...(hi ? [hi] : []), ...(r1 ? [r1] : []), ...siwanSignals(F)], M = mergeSignals(S);
    const c = { pick, m, name: pick.name || m, F, S, M, news, arts, hv, b50: wk ? 0 : 1 }; if (r1) RSL.push({ m, px: F.px || 0, b4: rs.b4, ...rs.hit[m], wk: wk ? 1 : 0, ...(r1.blocked_reason ? { w: r1.blocked_reason } : {}) });
    if (wk && !S.length) { notes[m] = `🪑 회의 안 함: ${REJECT.BTC_WEAK}`; none.push(c); continue; }
    if (!M.primary) { const w = S[0]?.blocked_reason || 'NO_SIGNAL'; notes[m] = `🪑 회의 안 함: ${S.length ? `${KO[S[0].signal_code]} 신호 · ${REJECT[w]}` : REJECT.NO_SIGNAL}`; if (S.length) { log.push(rowB(c, 'HOLD', w)); cnt.push(cntKey(w)); } none.push(c); continue; }
    go.push(c);
  }
  go.sort((a, b) => a.M.primary.priority - b.M.primary.priority || b.M.extra.length - a.M.extra.length);
  say('SIM', go.length ? `📡 신호 ${go.length}개: ${go.slice(0, 5).map(c => `${c.name} ${KO[c.M.primary.signal_code]}${c.M.extra.length ? ` 외 ${c.M.extra.length}` : ''}`).join(', ')}` : `📡 확인까지 끝난 신호가 없어요 (후보 ${P.length}개).`);
  let n = 0;
  for (const [i, c] of go.entries()) {
    const left = w => go.slice(i).forEach(y => { notes[y.m] = `심사 안 함: ${w}`; });
    if (wins.length >= d.mx) { left('앞 순위를 삼'); break; } if (n >= d.max) { left(`한 회의에 최대 ${d.max}개까지`); break; } if (i && Date.now() - at0 > MO.ageMs - 10e3) { left('시세 자료가 오래돼 다음 회의에서 봐요'); break; }
    const st = (n && d.stop?.(n, Date.now() - t0)) || (wins.length && d.more?.(Date.now() - t0, wins.map(r => r.market))) || ''; if (st) { left(st); break; }
    let nb = null; try { nb = ctx.canBuy?.(c.pick, { top: i === 0 }); } catch { nb = null; }
    if (nb?.why) { notes[c.m] = `🚦 심사 안 함: 어차피 못 사요 (${nb.why})`; pskip.push({ market: c.m, why: nb.why }); log.push(rowB(c, 'HOLD', 'CANNOT_BUY')); { const h = nb.kind === 'hour'; cnt.push(cntKey(h ? 'QUIET_HOUR' : 'CANNOT_BUY', nb.why)); if (h) S4R.push({ k: 'q', m: c.m, p: c.F.px, c: 'QUIET_HOUR', n: nn(bnTag(c.m)) }); } say('BGRD', `🚦 ${c.name}: 어차피 못 사요 (${nb.why})`); continue; }
    const r = await judge(ctx, d, c, say, cyc, now); r.ts = ts0; if (!r.quick) n++; delete r.quick; results.push(r); notes[c.m] = r.line; if (r.decision === 'BUY') wins.push(r); log.push(r.row); ml.push(r.mlr); if (r.code) cnt.push(cntKey(r.code, r.why)); if (r.s4) S4R.push(r.s4); delete r.row; delete r.mlr; delete r.s4;
  }
  try { moAdd(log, now); mlAdd(ml, now); } catch { /* 기록만 */ } try { s4Add({ rows: S4R, cnt }, now); } catch { /* 기록만 */ }
  if (log.length) { const by = {}; for (const r of log) if (r.blocked_by_gate) by[r.blocked_by_gate] = (by[r.blocked_by_gate] || 0) + 1; say('CONS', `📋 감사 기록 ${log.length}건 · 매수 ${wins.length}${Object.keys(by).length ? ` · 거절 ${Object.entries(by).map(([k, v]) => `${REJECT[k] || k} ${v}`).join(', ')}` : ''}`); }
  for (const r of RSL) { const z = results.find(x => x.market === r.m); if (z?.decision === 'BUY' && z.sg === RS.code) r.a = 1; else if (!r.w) r.w = z?.code || 'CANNOT_BUY'; } try { rsAdd(RSL, now); } catch { /* 기록만 */ }
  const main = wins[0] || results[0] || null; try { d.card?.(results, notes, main?.market || null); } catch { /* 그림만 */ }
  const ps = pskip.length ? { pskip } : {};
  if (!main) return { ...d.base, decision: 'HOLD', reason: pskip.length ? 'pskip' : 'line', ml: 1, mo: 1, notes, ...ps };
  return { ...main, others: results.filter(r => r !== main && !wins.includes(r)), extras: wins.slice(1).map(r => ({ ...r, extra: true, mj: 1 })), waits: [], notes, ...ps };
}
const rowB = (c, act, gate, o = {}) => ({ side: 'B', m: c.m, triggered_signals: c.M.all, primary_signal: c.M.primary?.signal_code || c.S[0]?.signal_code || null, final_action: act, blocked_by_gate: gate || null, signals: c.S.map(sigRow), news: c.news.verdict, px: c.F.px || 0, ...o });
// 직전 같은 코인 · 같은 신호 거래: 2시간 안에 졌나 / 쉬는 시간 안인가
export function recall(trades, m, code, cdSec, now = Date.now()) { const t = arr(trades).filter(t => t?.market === m && t.ai?.sg === code && !t.gone).sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).at(-1), at = t ? Date.parse(t.at) : NaN; return { loss: !!t && +t.pct < 0 && now - at < MO.lossMs, cool: !!t && now - at < cdSec * 1e3 }; }
async function judge(ctx, d, c, say, cyc, now) {
  const { pick, m, name, M } = c; let { F } = c;
  const base = { ...d.base, market: m, name, pick, debate: [], ml: 1, mo: 1, wait: null }, mlr = (ok, w) => ({ m, ok: ok ? 1 : 0, w, mtf: F.tech.mtf, pn: F.vol.pn, imb: F.flow.imb, sp: F.flow.sp, s: null, n: null, v: [], c: null, b: null, mh: null, px: F.px || 0, o: 2 /* v228.281 새 4인 규칙 · 증액 관문은 이것만 셈 */ });
  let s4 = null; const BY = { NO: ['QUORUM', 'TEAM_SUM', 'MISSING', 'SWING_SHADOW'] };
  const no = (code, w = REJECT[code], o = {}, who = '') => { say(who || (BY.NO.includes(code) ? 'ACE' : 'BGRD'), `${name}: ${w} → 안 사요 [${code}]`); return { ...base, decision: 'HOLD', reason: 'line', why: w, code, line: `🪑 안 삼: ${w} [${code}]`, row: rowB(c, 'HOLD', code, o), mlr: mlr(0, w), ...(s4 ? { s4: { ...s4, c: code } } : {}) }; };
  const H = await Promise.resolve(sameHeld(m)).catch(() => null); if (H?.dup) return { ...no('HELD'), quick: 1 }; const cc = correlation_cluster_check(H); if (!cc.ok) return { ...no(cc.code, cc.why), quick: 1 };
  if (futureLeak({ F, arts: c.arts.map(a => ({ at: a.at })), signals: c.S }, now).length) return { ...no('FUTURE_DATA'), quick: 1 };
  if (c.news.kind !== 'CLEAR' && d.gic) { c.news = await gcJudge({ market: m, name, arts: c.arts, cfg: ctx.cfg, ask: d.gic, cyc, now }); F = { ...F, risk: { ...F.risk, news: c.news.verdict } }; c.F = F; }
  // 자료 모으기: 4시간·하루 봉 · 유의 목록 · 지금 호가와 체결 (못 받은 것은 null 그대로 = 결측)
  const api = ENG?.api, nil = () => null, lim = (p, v) => { let t; return Promise.race([p, new Promise(q => { t = setTimeout(() => q(v), 4e3); })]).finally(() => clearTimeout(t)); } /* 느린 통신이 회의를 붙잡지 않게 · 못 받으면 결측 */, [hist, warn, mc] = await Promise.all([pick.h4 || lim(histOf(api, m, now).catch(nil), null), api?.warnings ? lim(laneWarn(api, m, now).catch(() => '유의 목록을 못 읽음'), '유의 목록을 못 읽음') : '',
    mcJudge({ ctx, pick, base: d.blitz(pick), top: { market: m, hv: c.hv, need: null }, news: null, norm: d.norm, costOf: d.costOf(pick) }).catch(nil)]);
  cbNote(!!mc?.F?.ob); const ob = mc?.F?.ob || null, Pn = mc?.plan || {}, T0 = J.trades(), rest = coinRest(T0, m, now, ENG?.st?.positions), rc = recall(T0, m, M.primary.signal_code, M.primary.cooldown_sec, now), cost = roundTripPct(ctx.cfg), bp = nn(pick.tape?.buyPct), mood = moodOf(F.mood, F.tech.r60);
  const bad = F.risk.news === 'BLOCK_BAD_NEWS' ? `큰 악재${c.hv ? ` (${String(c.hv).slice(0, 40)})` : ''}` : '', dIn = { warn, bad, r5: F.tech.r5, ...rest };
  const A0 = crewA({ px: F.px, ...hist }), B0 = crewB({ ob, str: mc?.F?.tk ? strOf(mc.F.tk, Date.now()) : bp != null && bp < 100 ? Math.round(bp / (100 - bp) * 100) : bp }), CC = crewC({ pn: F.vol.pn, up60: F.tech.r60, atr15: num(mc?.F?.mx?.atr) && F.px ? r2(mc.F.mx.atr / F.px * 100) : null, crowd: crowdHot(F.mood, F.tech.r60) }), D0v = crewD({ ...dIn, cool: rc.cool }), T0v = team4([A0, B0, CC, D0v]);
  let tv = null; try { tv = taroCard({ px: F.px, a: A0.x, d1: hist?.d1, mx: mc?.F?.mx || pick.mx, mo: F.tech.r60, up50: c.b50 ?? null }); } catch { /* 기록만 */ } // 📐 v228.289 민재 차트 카드 
  let dv = null; try { dv = dianaCard({ val: nn(pick.ticker?.value24hKRW), cap: nn(mcapOf(m, '', now)?.mcB), b: B0.x, warn }); } catch { /* 기록만 */ } // 🏥 v228.289 재윤 체력 카드 
  let nv = null; try { nv = novaCard({ news: c.news, hv: c.hv, arts: c.arts, warn, veto: D0v.veto, now }); } catch { /* 기록만 */ } // 🗞 v228.290 기찬 뉴스 카드 
  let vv = null; try { vv = vibeCard({ c: F.mood, up60: F.tech.r60, hot: crowdHot(F.mood, F.tech.r60), cooled: CC.cooled }); } catch { /* 기록만 */ } // 🌡 v228.290 영민 심리 카드 
  const live = cardOn(ctx.cfg), [A, B, C, D] = live ? cardVotes([A0, B0, CC, D0v], { tv, dv, nv, vv }) : [A0, B0, CC, D0v], T = team4([A, B, C, D]); let bv = null; try { bv = bullCard({ tv, dv, nv, vv }); } catch { /* 기록만 */ } let ev = null; const evOf = (tp, swing) => { try { return bearCard({ tv, dv, nv, vv, bull: bv, px: F.px, imb: B0.x?.imb, exp: CC.x?.exp, tp, cost, swing }); } catch { return null; } }; ev = evOf(nn(Pn.tp), M.primary.suggested_style === 'SWING'); // 🎴 v228.290 카드가 표를 정함 (예전 표 T0v 는 견줄 기록)
  for (const x of [A, B, C, D]) say(x.who, `${name}: ${x.who === 'NOVA' ? (x.veto ? '⛔ 막음' : x.vote == null ? '❔ 자료 없음' : '⭕ 안 막음') : x.veto ? '⛔ 막음' : x.vote === 1 ? '⭕ 찬성' : x.vote === -1 ? '❌ 반대' : x.vote === 0 ? '➖ 보류' : '❔ 자료 없음'} · ${x.why}${x.who === 'VIBE' ? ` · ${mood.t}${vibeSay(vv)}` : x === A ? taroSay(tv) : x === B ? dianaSay(dv) : x === D ? novaSay(nv) : ''}`);
  const o = { calls: Object.fromEntries([A, B, C].map(x => [x.who, x.vote == null ? null : x.vote === 1 ? 1 : 0])), cnt: T.cnt, sum: T.sum, q4: 1 }, ask = ob?.a?.[0]?.[0], drift = ask > 0 && F.px > 0 && num(mc.F.spread) ? r2((ask / F.px - 1) * 100 - mc.F.spread) : null, hot = hotNow(pick, ctx.cfg);
  let wall = null; try { wall = ob ? calc_bear_risk({ px: F.px, mx: mc.F.mx, ob }).wall : null; } catch { wall = null; }
  const R4 = mc ? { ...mc.R0, hv: mc.R0?.hv || bad } : null, n4 = R4 && decide_risk_verdict(R4).verdict === 'REJECT' ? hard4(F, R4) : null; // 절대 차단 4개 (스캘핑은 도윤 · 스윙은 서진이 봄)
  const safe = { bad, hot, cost, wall, bids: nn(mc?.R0?.bids), orderKRW: nn(mc?.R0?.orderKRW), drift }, G = n4 || safety_check({ ...safe, sp: nn(Pn.sp), tp: nn(Pn.tp) });
  // 견줄 기록: 예전 4명 방식이면 샀나 · 비용 0.13 → 0.18 로 손익비 판단이 바뀌나 · 쉬는 시간만 아니면 통과인가
  const C0 = calls4(F), D0 = debate2(F, C0, { sp: nn(Pn.sp), tp: nn(Pn.tp), support: mc?.bear?.support, stop: Pn.stop, lastLoss: rc.loss, cost });
  try { const g0 = mc ? blitz_guard({ style: 'SCALP', F, R0: mc.R0, r5: F.tech.r5, btc15: ctx.btc15, cool: rc.cool, drift }) : 1, rr = v => rrOf(nn(Pn.sp), nn(Pn.tp), v) >= mcCfg().plan.minRR;
    s4 = { k: 'j', m, p: F.px || 0, ...(tv?.bias ? { tv } : {}), ...(dv?.health ? { dv } : {}), ...(nv ? { nv } : {}), ...(vv?.regime ? { vv } : {}), v: [A, B, C, D].map(x => (x.veto ? -1 : x.vote)), ...(bv ? { bv } : {}), ...(ev ? { ev } : {}), ...(live ? { b0: T0v.ok && !G ? 1 : 0, b1: T.ok && !G ? 1 : 0 } : {}) /* 예전 표 · 새 표면 샀나 */, o: ['TARO', 'DIANA', 'NOVA', 'VIBE'].map(k => (C0[k].ok ? 1 : 0)), s: T.sum, p7: T.p7 ? 1 : 0, p8: T.p8 ? 1 : 0, ...(T.miss.length ? { x: T.miss } : {}), ob: yesOf(C0) >= MO.yes && D0.ok && !g0 && !hot ? 1 : 0, n: nn(bnTag(m)), g: nn(F.flow.kg), z: slip_bps(ob, ML.krw), ...(Pn.sp > 0 && rr(0.13) !== rr(0.18) ? { rr: 1 } : {}), ...(C.cooled ? { cm: 1 } : {}), c5: [F.mood?.fg, F.mood?.rank, F.mood?.surge, F.mood?.bear, F.mood?.up].map(nn), ...(rest.stopCool || rest.again || rc.cool ? { q: team4([A, B, C, { ...crewD({ ...dIn, stopCool: false, again: false }), ...(D.pen ? { pen: 1 } : {}) }]).ok && !G ? 1 : 0 } : {}) }; } catch { s4 = null; }
  if (T.ok || T.buys >= C4.q.buys) { const E = debate2(F, { A: { ok: true, why: [A, B, C].find(x => x.vote === 1)?.why }, ...([A, B, C].some(x => x.vote !== 1) ? { B: { ok: false, why: [A, B, C].find(x => x.vote !== 1).why } } : {}) }, { sp: nn(Pn.sp), tp: nn(Pn.tp), support: mc?.bear?.support, stop: Pn.stop, lastLoss: rc.loss, cost }); say('BULL', `${name} 1) ${live && bv ? bullSay(bv) : E.bull[0]} 2) ${E.bull[1]}`); say('BEAR', `${name} 1) ${live && ev ? ev.counter : E.bear[0]}${live && ev?.fee_drag_ok === false ? ' · 수수료도 못 넘음' : ''} 2) ${E.bear[1]}`); } // 강혁은 무효화 가격이 이미 깨졌을 때, 동헌은 비용을 못 넘을 때만 막음
  if (mc) try { mcSave(mc, decide_risk_verdict(mc.R0), null); } catch { /* 기록만 */ }
  const bid = ob?.b?.[0]?.[0]; if (live && T.ok && bv?.invalidation && bid > 0 && bid <= bv.invalidation) return no('INVALID', REJECT.INVALID, o, 'ACE'); // 💪 강혁 무효화 가격이 이미 깨짐 (손절선은 안 건드림)
  // ① 승우 1차: 살지 말지 → 스윙·스캘핑 → 가격 (20일 최고가 돌파(C안)면 스윙 · 스윙 자리가 다 찼거나 다른 스윙 신호면 같이 통과한 스캘핑 신호로)
  const wSw = M.primary.suggested_style === 'SWING', full = arr(ENG?.st?.positions).filter(p => p.big4?.c24).length >= SW_RISK.maxOpen, sw = M.primary.signal_code === 'SW_HI20' && !full, alt = wSw && !sw ? c.S.find(s => s.pass_bool && s.suggested_style === 'SCALP') : null, noSw = wSw && !sw && !alt ? (full && M.primary.signal_code === 'SW_HI20' ? 'SWING_FULL' : 'SWING_SHADOW') : '';
  if (T.ok && wSw && virtOn(ctx.cfg)) try { swingAdd({ m, px: F.px, sg: M.primary.signal_code }, now); } catch { /* 기록만 */ }
  const Z = aceBuy(T, noSw ? { code: noSw, why: REJECT[noSw] } : null, alt ? { ...M, primary: alt } : M, sw ? { px: F.px, stop: F.px * (1 - ML.sw.sp / 100), target: F.px * (1 + ML.sw.tp / 100) } : { px: F.px, stop: Pn.stop, target: Pn.target }), tg = D0.arb.tags.length ? { tags: D0.arb.tags } : {}; const a1 = aceFirst({ buy: Z.direction === 'BUY', swing: sw, buys: T.buys, conv: nn(bv?.conv), risk: nn(ev?.downside_risk), code: (alt || M.primary).signal_code, why: Z.direction === 'BUY' ? `${KO[(alt || M.primary).signal_code]} · 찬성 ${T.buys}명` : Z.why }); if (s4) s4.a1 = a1; if (Z.direction !== 'BUY') return { ...no(Z.code, Z.why, { ...o, ...tg }, 'ACE'), ...(T.ok ? {} : { quick: 1 }) };
  const sig = alt || M.primary, sp = sw ? ML.sw.sp : Pn.sp, tp = sw ? ML.sw.tp : Pn.tp, stopPx = Z.stop, tgPx = Z.target, why = `${KO[sig.signal_code]} · 찬성 ${T.buys}명 · 합계 ${T.sum}`, bot = { ...o, ...tg, style: Z.style };
  if (live && evOf(nn(tp), sw)?.fee_drag_ok === false) return no('FEE_DRAG', REJECT.FEE_DRAG, bot, 'BEAR'); // 🧊 동헌: 비용 0.18% 미달
  if (num(sp) && num(tp)) say('ACE', `1차) ${name}: 사자 (찬성 ${T.buys}명 · 합계 ${T.sum}) → ${sw ? '🌊 스윙' : '⚡ 스캘핑'}. ${r2(F.px)}원 · 손절 −${r2(sp)}%${sw ? ` · 24시간 뒤 +${SW_ABC.flat}% 안 되면 정리 · 최대 72시간` : ` · 목표 +${r2(tp)}%`}. ${sw ? '리스크팀' : '블리츠가드'} 검열 부탁해요 (${aceTag(a1.tag)}${a1.confidence == null ? '' : ` · 확신 ${a1.confidence}`})`);
  // ② 검열: 스캘핑 → 블리츠가드(도윤) · 스윙 → 리스크팀(서진 절대 차단 4개 → 민호 급락·추격·손익비 → 태오 연패·자리) · 걸리면 안 삼
  // ⚖ 리스크 위원회: 태오(기회) · 민호(제동) → 서진(정리) · 점수·찬성표·금액에 안 들어감 · 서진이 통과 못 함일 때만 승우 2차가 확신을 보고 정함 (v228.292) · 나머지 막는 것은 아래 기존 거부선
  let rk0 = null; const opp = g => { try { const conv = nn(bv?.conv), risk = nn(ev?.downside_risk), op = oppCard({ st: oppStat(T0, sig.signal_code, ctx.cfg?.mode === 'live' ? 'live' : 'dry'), g, conv, risk }), bk = brakeCard({ g, conv, risk, feeOk: ev?.fee_drag_ok ?? null, left: dayLeft(ENG), slow: !!thNow(now).on }), rk = gateCard({ op, bk, conv }); rk0 = rk; if (s4) Object.assign(s4, { op, bk, rk }); say('AGGR', `${name}: ${oppSay(op)}`); say('CONS', `${name}: ${brakeSay(bk)}`); say('NEUT', `${name}: ${gateSay(rk)}`); } catch { /* 기록만 */ } };
  // 📝 도윤 계획표 → 도윤 검사표 (v228.294 다인 몫을 도윤이 맡음) (말·기록만)
  const zp = sw ? null : blitzPlan({ code: sig.signal_code, px: F.px, stop: stopPx, ready: sig.pass_bool !== false }), gp = sw ? null : guardCard({ g: G, sp: nn(sp) }); if (zp) { say('BGRD', `${name}: ${planSay(zp)}`); if (s4) Object.assign(s4, { zp, gp }); }
  if (!sw) { if (alt && recall(T0, m, sig.signal_code, sig.cooldown_sec, now).cool) return no('COOLDOWN', REJECT.COOLDOWN, bot); if (G) { opp(G); return no(G.code, G.why, bot); } say('BGRD', `${name}: ${guardSay(gp)}`); opp(null); }
  else {
    const n1 = mc ? n4 || hard4(F, R4) : { code: 'SCHEMA_FAIL', why: '지금 호가를 못 읽음' }; if (n1) { opp(n1); return no(n1.code, n1.why, bot, 'NEUT'); } const V4 = decide_risk_verdict(R4); say('NEUT', `${name}: ✅ 통과. 악재·호가 차이·매수 잔량·매도벽 괜찮아요${V4.verdict === 'REDUCE' && V4.why.length ? ` (주의: ${V4.why.join(' · ')})` : ''}`);
    const n2 = safety_check({ ...safe, sp, tp }), x5 = mnExtreme({ r5: F.tech.r5 }); if (n2 || x5) { opp(n2 || { code: 'CRASH', why: x5 }); return no(n2?.code || 'CRASH', n2?.why || x5, bot, 'CONS'); } say('CONS', `${name}: ✅ 통과. 급락·추격 아니에요`);
    say('AGGR', `${name}: ✅ 통과. 스윙 자리 ${arr(ENG?.st?.positions).filter(p => p.big4?.c24).length}/${SW_RISK.maxOpen}`); opp(null);
  }
  // ③ 승우 최종 결재
  const a2 = aceFinal({ a1, rk: rk0, kill: !!ENG?.st?.kill, slots: openSlots(arr(ENG?.st?.positions)) + 1, maxOpen: nn(ctx.cfg?.maxOpen), krw: ML.krw }); if (s4) s4.a2 = a2; if (!a2.final_approve) return no(a2.code, a2.reason, bot, 'ACE');
  say('ACE', `✅ 최종) ${name} 매수 결재 (${a2.reason}). ${why} (${sw ? '스윙' : '스캘핑'} · ${won(ML.krw)}원)`);
  return { ...base, ...(s4 ? { s4: { ...s4, b: 1 } } : {}), decision: 'BUY', reason: 'line', why, style: Z.style, ...(sw ? { c24: 1 } : {}), sg: sig.signal_code, b50: c.b50, ...(sig.signal_code === RS.code ? { tag: RS.tag } : {}), line: `🪑 매수: ${why}`, row: rowB(c, 'BUY', null, { ...o, style: Z.style, sp: r2(sp), tp: r2(tp) }), mlr: mlr(1, why), plan: { stop_price: stopPx, target_price: tgPx, sp, tp, size_pct: 100, entry_style: 'market' },
    zen: { verdict: 'BUY', zo: 1, dain: 1, thesis: why, invalidation: `손절 −${r2(sp)}%`, key_evidence: [], risk_codes: [] }, guard: { approve: true, size_multiplier: 1, premortem: '', summary: why, team: {} }, ace: { decision: 'BUY', confidence: 0, noCal: true, code: true, summary: why, risk_codes: [] } };
}

// ══ 매도 회의 ══ 회의로 산 코인만 (유진·데스크·직접 주문·코드 매수는 예전 그대로)
export const moPos = (pos, cfg) => !!pos && moOn(cfg) && !!pos.scalp && !pos.big4 && !pos.own && !pos.dk && !pos.tk && pos.mode !== 'hand' && (!!pos.ai?.ml || isMeetVia(pos.via));
export const ACTIONS = frz(['KEEP', 'EXIT_ALL', 'RAISE_STOP', 'TRAIL_STOP', 'HOLD_BEYOND_TP', 'EXTEND_TARGET', 'PARTIAL_SELL']);
export const JH_SIG = frz({
  JH_NEWS_RISK: { ko: '보유 코인 악재', p: 1, strong: 1, once: 1, cd: 600 }, JH_BTC_RISKOFF: { ko: '비트코인 급락', p: 2, strong: 1, cd: 180 }, JH_TREND_BREAK: { ko: '추세 깨짐', p: 3, strong: 1, cd: 180 }, JH_MOM_FADE: { ko: '힘 빠짐', p: 4, cd: 180 }, JH_WALL_FLIP: { ko: '매도 쏠림으로 바뀜', p: 5, cd: 180 }, JH_TTL_STALL: { ko: `${SCALP.checkMin}분째 제자리`, p: 6, once: 1, cd: 300 },
});
// 1분봉 최신 먼저 (🔧 v228.286 api.candles 는 오래된 봉 먼저 → 뒤집어서 feat1 에 줌 · 예전엔 20분 전 봉을 지금 봉으로 읽음)
const c1Of = (eng, m) => eng.api.candles(m, 1, 21).then(v => arr(v).slice().reverse(), () => []);
// 보유 숫자 (순수) · c1: 1분봉 최신 먼저
export function feat1(pos, px, { c1 = [], book = null, btcHist = [], news = null, upDrop = null, now = Date.now(), cost = 0.18 } = {}) {
  const k = arr(c1), cl = k.map(x => +x.trade_price).filter(v => v > 0), v = k.slice(1, 21).map(x => +x.candle_acc_trade_price).filter(x => x > 0), av = v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0, o = +k[0]?.opening_price;
  const B = arr(btcHist).filter(([t]) => t <= now), p = B.find(([t]) => now - t <= 315e3 && now - t >= 240e3), L = B.at(-1), sma = n => (cl.length >= n ? cl.slice(0, n).reduce((a, b) => a + b, 0) / n : null), m10 = sma(10), low = k.slice(1, 11).map(x => +x.low_price).filter(x => x > 0), h = k.slice(0, 10).map(x => (+x.high_price - +x.low_price) / +x.trade_price * 100).filter(num);
  return { snapshot_ts: now, px, net: r2((px / pos.entry - 1) * 100 - cost), gain: r2((px / pos.entry - 1) * 100), peak: pos.maxPx > 0 ? r2((pos.maxPx / pos.entry - 1) * 100) : 0, c1m: o > 0 && cl[0] ? r2((cl[0] / o - 1) * 100) : null, vx: av > 0 ? r2(+k[0].candle_acc_trade_price / av) : null, r5: cl[5] ? r2((px / cl[5] - 1) * 100) : null,
    ma: m10 ? px >= m10 : null, lowBreak: low.length >= 5 ? px < Math.min(...low) : null, rng: h.length ? r2(h.reduce((a, b) => a + b, 0) / h.length) : null, imb: nn(book?.imbalance), sp: nn(book?.spreadPct), btc5: p && L ? r2((L[1] / p[1] - 1) * 100) : null, news, up: upDrop ? 1 : 0, heldMs: now - (+pos.openedAt || now) };
}
export function jihunSignals(f, { stall = false } = {}) {
  const C = MO.sell, out = [], add = (code, tag) => { const s = JH_SIG[code]; out.push({ signal_code: code, priority: s.p, cooldown_sec: s.cd, reason_tags: [tag], confidence_flags: { strong: !!s.strong, twice: !!s.once, cost: f.net > 0 }, snapshot_ts: f.snapshot_ts, blocked_reason: null, pass_bool: !!s.once }); };
  if (f.news === 'BLOCK_BAD_NEWS') add('JH_NEWS_RISK', '큰 악재 기사');
  if (num(f.btc5) && f.btc5 <= C.btc5) add('JH_BTC_RISKOFF', `비트코인 5분 ${sg(f.btc5)}`);
  if (f.up || (num(f.c1m) && f.c1m <= C.dump1 && f.vx >= C.dumpVol) || (f.lowBreak === true && f.ma === false && num(f.r5) && f.r5 <= -0.4)) add('JH_TREND_BREAK', f.up ? '다른 거래소가 먼저 빠짐' : f.c1m <= C.dump1 ? `1분 ${sg(f.c1m)} · 거래량 ${f.vx}배` : `10분 저점 이탈 · 5분 ${sg(f.r5)}`);
  if (f.peak >= C.peak && f.gain <= f.peak / 2) add('JH_MOM_FADE', `최고 ${sg(f.peak)} → ${sg(f.gain)}`);
  if (num(f.imb) && f.imb <= C.wall) add('JH_WALL_FLIP', `쏠림 ${f.imb}`);
  if (stall) add('JH_TTL_STALL', `${Math.round(f.heldMs / 60e3)}분 보유 · ${sg(f.gain)}`);
  return out.sort((a, b) => a.priority - b.priority);
}
// 한 번 튄 값은 안 믿음: 65초 안에 두 번 이어서 나와야 통과 (악재 기사 · 20분 점검은 바로) · mem: 지난 확인 { 코드: 시각 }
export function confirmTwice(S, mem, now = Date.now()) { const nx = {}; for (const s of S) { const one = JH_SIG[s.signal_code].once, at = mem?.[s.signal_code]; s.confidence_flags.twice = !!one || (num(at) && now > at && now - at <= MO.sell.confMs); s.pass_bool = s.confidence_flags.twice; s.blocked_reason = s.pass_bool ? null : 'TRIGGER_UNCONFIRMED'; nx[s.signal_code] = now; } return nx; }
// 4명 한마디 (ok = 유지 · false = 정리) · 모르면 유지 (손절선이 지킴)
export function calls4S(f) {
  return { TARO: { ok: !(f.ma === false && f.r5 < 0), why: f.ma === false ? `10분 평균 아래 · 5분 ${num(f.r5) ? sg(f.r5) : '–'}` : '10분 평균 위' }, DIANA: { ok: !((num(f.imb) && f.imb <= -0.3) || (f.vx >= 2 && f.c1m < 0)), why: `호가 쏠림 ${f.imb ?? '–'} · 1분 거래량 ${f.vx ?? '–'}배` },
    NOVA: { ok: f.news !== 'BLOCK_BAD_NEWS' && f.news !== 'BEARISH', why: f.news === 'BLOCK_BAD_NEWS' || f.news === 'BEARISH' ? '악재가 있어요' : '걸리는 소식 없음' }, VIBE: { ok: !((num(f.btc5) && f.btc5 <= -0.4) || (f.peak >= MO.sell.peak && f.gain <= f.peak / 2)), why: `비트코인 5분 ${num(f.btc5) ? sg(f.btc5) : '–'} · 최고 ${sg(f.peak)} → ${sg(f.gain)}` } };
}
export const trailOf = f => r2(Math.min(MO.sell.trailMax, Math.max(MO.sell.trailMin, 2 * (f.rng || 0), 3 * (f.sp || 0)))); // 추적 폭: 1분봉 평균 폭의 2배 · 호가 차이의 3배 · 아무리 좁아도 0.5%
const upStop = (pos, px, want) => { const s = Math.min(want, px * (1 - MO.sell.gapPct / 100)); return s > (+pos.stop || 0) ? s : null; }; // 올리기만 · 지금 값에 바짝 안 붙임
// 승우 판결 (순수) → { action, stop?, trail?, shadow[], why, fallback? }
export function aceSell(pos, f, S, { target = false, krw = 0, cost = 0.18, now = Date.now(), cards = null, tm = '' } = {}) {
  const C = cardCalls(calls4S(f), cards), out = Object.values(C).filter(c => !c.ok).length, p = S[0], strong = !!p && !!JH_SIG[p.signal_code]?.strong, be = pos.entry * (1 + cost / 100), cool = now - Math.max(+pos.openedAt || 0, +pos.moAt || 0) < MO.sell.actCoolMs;
  const shadow = [], R = (action, why, o = {}) => ({ action, why, calls: C, cnt: `${4 - out}:${out}`, shadow, ...o }), tr = trailOf(f);
  if (out <= 1 && f.net > 0) shadow.push({ action: 'EXTEND_TARGET', blocked_by_gate: 'SHADOW' });
  const arb = debate_arbiter({ side: 'S', yes: 4 - out }); // 2:2 면 안 팖 (KEEP)
  const half = out === 3 && f.net > 0 && !strong && !pos.halfDone, hOk = half && halfOk(pos, f.px, krw); if (half && !hOk) shadow.push({ action: 'PARTIAL_SELL', blocked_by_gate: 'MIN_ORDER' });
  if (f.news === 'BLOCK_BAD_NEWS') return R('EXIT_ALL', '큰 악재');
  if (target) { // 목표가: 기본은 바로 팔기 · 네 명이 모두 유지이고 힘이 남았을 때만 손절선을 올리고 추적하며 더 들고 감
    const st = upStop(pos, px1(f), Math.max(pos.target * (1 - SELL.runLockPct / 100), be)), go = out === 0 && f.r5 > 0 && f.imb > 0 && f.ma === true;
    return guardSell(R(go ? 'HOLD_BEYOND_TP' : 'EXIT_ALL', go ? '목표가를 넘었는데 힘이 남음' : '목표가 도달', go ? { stop: st, trail: tr } : {}), pos, f);
  }
  if (p?.signal_code === 'JH_TTL_STALL') { const u = tm ? pos.tmU : pos.extendUntil, again = u > 0 && now >= u; if (out >= 3 || again) return R('EXIT_ALL', again ? (tm ? '5분 더 봤는데도 목표에 못 감' : '한 번 더 봤는데도 제자리') : `정리 ${out}명`); return R('KEEP', `유지 ${4 - out}명 · ${SELL.moreMin}분만 더`, { more: 1, stop: upStop(pos, px1(f), px1(f) * (1 - SELL.moreStopPct / 100)) }); }
  if (arb.verdict === 'KEEP') return R('KEEP', f.net > 0 ? '2:2 동률이라 유지 · 손절선만 올림' : '2:2 동률이라 유지 · 손절선에 맡김', f.net > 0 && !cool ? { stop: upStop(pos, px1(f), Math.max(be, px1(f) * (1 - Math.max(MO.sell.trailMin, 2 * (f.sp || 0)) / 100))) } : {});
  if (hOk) return guardSell(R('PARTIAL_SELL', '정리 3명이지만 번 상태고 약한 신호라 반만 팔기'), pos, f, krw);
  if (out >= 3) return R('EXIT_ALL', `정리 ${out}명`);
  if (f.net > 0 && !cool) {
    if (out >= 1 || strong) { const s = upStop(pos, px1(f), Math.max(be, px1(f) * (1 - Math.max(MO.sell.trailMin, 2 * (f.sp || 0)) / 100))); if (s) return guardSell(R('RAISE_STOP', '번 돈 지키기', { stop: s }), pos, f); }
    else if (!pos.checked && !pos.ran && f.net >= tr) return guardSell(R('TRAIL_STOP', '오르는 대로 손절선도 따라가기', { trail: tr, stop: upStop(pos, px1(f), be) }), pos, f);
  }
  return R('KEEP', f.net > 0 ? '아직 유지' : '손절선에 맡김');
}
const px1 = f => f.px;
// 마지막 안전 검사 (순수): 허용 행동만 · 손절선 하향 금지 · HOLD_BEYOND_TP 는 올린 손절선이나 추적이 있어야 · 추적 폭 바닥
export const halfOk = (pos, px, krw) => order_feasibility_guard({ side: 'S', krw, stop: +pos.stop || 0, px, part: 0.5 }).ok; // 팔 반·남을 반 둘 다 5,000원↑ (남은 반은 손절선까지 내려가도)
export function guardSell(a, pos, f, krw = 0) {
  const px = f.px, s0 = +pos.stop || 0, okS = num(a.stop) && a.stop > s0 && a.stop < px, trail = num(a.trail) ? Math.max(MO.sell.trailMin, a.trail) : null, x = { ...a }; delete x.stop; delete x.trail; if (okS) x.stop = a.stop; if (trail) x.trail = trail;
  const keep = code => ({ ...x, action: 'KEEP', fallback: a.action, blocked_by_gate: code, stop: undefined, trail: undefined });
  if (!ACTIONS.includes(a.action)) return keep('SCHEMA_FAIL'); if (a.action === 'EXTEND_TARGET') return keep('SHADOW'); if (a.action === 'PARTIAL_SELL' && !halfOk(pos, f.px, krw)) return keep('MIN_ORDER');
  if (a.action === 'RAISE_STOP' && !okS) return keep('STOP_NOT_HIGHER'); if (a.action === 'TRAIL_STOP' && !trail) return keep('SCHEMA_FAIL');
  if (a.action === 'HOLD_BEYOND_TP' && !okS && !trail) return { ...x, action: px >= pos.target ? 'EXIT_ALL' : 'KEEP', fallback: a.action, blocked_by_gate: 'NEEDS_STOP' };
  return x;
}
const TMF = new Map(); const MEM = new Map(); // 보유마다: 지난 확인 시각 · 마지막 숫자 (목표가에서 기다리지 않게)
const WAIT = new Set(); export const moReset = () => { MEM.clear(); WAIT.clear(); TMF.clear(); };
const newsOf = pos => { try { const a = +pos.openedAt || 0; return arr(load('newsLog', [])).some(x => x?.m === pos.market && +x.at > a - 600e3 && +x.at <= Date.now() && nlSevere(x)) ? 'BLOCK_BAD_NEWS' : null; } catch { return null; } };
const costOf = eng => roundTripPct(eng.cfg);
// 🎴 분석팀 카드 받기 (2.5초까지) → 그 사이 바뀐 지금 값으로 손익을 다시 셈 · 꺼져 있거나 못 받으면 예전 표 · 그동안에도 손절·목표가는 따로 바로 나감
async function sellCards(eng, pos, f) {
  if (!cardOn(eng.cfg)) return { f, cards: null };
  let cards = null; try { cards = await scCards(eng, { m: pos.market, entry: pos.entry, px: f.px, opened: +pos.openedAt || Date.now(), hv: f.news === 'BLOCK_BAD_NEWS' ? '큰 악재' : '', f: { r5: f.r5 }, mood: cmOf(pos.market), arts: ngArts({ market: pos.market, name: pos.name }) || [] }); } catch { cards = null; }
  const px = +eng.prices?.[pos.market] || f.px; return { cards, f: px === f.px ? f : { ...f, px, gain: r2((px / pos.entry - 1) * 100), net: r2((px / pos.entry - 1) * 100 - costOf(eng)) } };
}
// 20초마다 (신호가 막 보이면 10초 뒤 다시 확인)
export async function moWatch(eng, pos, px, now = Date.now()) {
  const M = MEM.get(pos.id) || {}; if (now - (M.at || 0) < (M.hot ? MO.sell.againMs : MO.sell.everyMs) ) return null; M.at = now; MEM.set(pos.id, M); while (MEM.size > 60) MEM.delete(MEM.keys().next().value);
  const since = now - (pos.lastMeet || 0); if (since < MO.sell.actCoolMs) return null; // 회의 뒤 1분은 쉼 · 3분까지는 큰 악재·비트코인 급락만
  if (since < MO.sell.coolMs) { const q = feat1(pos, px, { btcHist: eng.btcHist || [], now }); if (!newsOf(pos) && !(num(q.btc5) && q.btc5 <= MO.sell.btc5)) return null; }
  const [c1, ob] = await Promise.all([c1Of(eng, pos.market), eng.api.orderbook([pos.market]).catch(() => [])]), up = (eng.cfg.upbit !== false && eng.up?.drop?.(pos.market, now)) || (eng.cfg.binance !== false && eng.bn?.drop?.(pos.market, now)) || null;
  const f = feat1(pos, +eng.prices?.[pos.market] || px, { c1, book: bookImbalance(arr(ob)[0]), btcHist: eng.btcHist || [], news: newsOf(pos), upDrop: up, now, cost: costOf(eng) }), S = jihunSignals(f); M.f = f; M.seen = confirmTwice(S, M.seen, now); M.hot = S.length > 0 && !S.some(s => s.pass_bool);
  const P = S.filter(s => s.pass_bool); if (!P.length) return null;
  const cd = await sellCards(eng, pos, f); return moSell(eng, pos, cd.f.px, { f: cd.f, S: P, all: S, now, cards: cd.cards });
}
// 회의 한 번 (AI 0 · 기다림 없음)
export async function moSell(eng, pos, px, { f, S, all = S, target = false, now = Date.now(), cards = null, tm = '' }) { // tm: ⏱ v228.295 시간 손절 이유 ('time' · 'scalpmax' · 'sqzhmax')
  eng.sellBusy ||= new Set(); if (eng.sellBusy.has(pos.id) || eng.closing?.has(pos.id) || !eng.st.positions.includes(pos)) return null;
  eng.sellBusy.add(pos.id); let sc = null; // 🎴 분석팀 카드용 사진 (주문이 끝난 뒤에만 씀)
  try {
    const say = (w, t) => { try { eng.ui?.say?.(w, t); } catch { /* 말만 */ } }, cost = costOf(eng), krw = (+pos.qty || 0) * px, head = target ? '목표가 도달' : tm ? `시간 손절 차례 (${S[0].reason_tags[0]})` : `${JH_SIG[S[0].signal_code].ko}${S.length > 1 ? ` 외 ${S.length - 1}` : ''} (${S[0].reason_tags[0]})`;
    if (futureLeak({ f, S }, now).length) { moAdd([{ side: 'S', m: pos.market, pid: pos.id, triggered_signals: [], primary_signal: null, final_action: target ? 'EXIT_ALL' : 'KEEP', blocked_by_gate: 'FUTURE_DATA', px }], now); if (target) await eng.sellOrAsk(pos, 'target', px); return null; }
    let a = aceSell(pos, f, S, { target, krw, cost, now, cards, tm }), room = null; const C = a.calls, yes = Object.entries(C).find(([, c]) => c.ok), no = Object.entries(C).find(([, c]) => !c.ok);
    // 🏛 승우 1차 → 2차: 카드를 받은 회의만 (목표가 길·꺼 둔 때는 예전 그대로) · 파는 쪽으로만 바꾸고 손절선은 안 내림 · ✂ v228.294 절반 익절도 실전 (한 보유에 한 번 · 반씩 팔 수 있는 금액만)
    const half0 = a.shadow.some(x => x.action === 'PARTIAL_SELL'); if (cards) try {
      room = roomOf({ cards, out: Object.values(C).filter(c => !c.ok).length, base: a.action, why: a.why, s: { entry: pos.entry, px, gain: f.gain, net: f.net, peak: f.peak, heldMs: now - (+pos.openedAt || now), btc5: f.btc5, btc60: btc60Of(eng.btcHist, now), left: dayLeft(eng), target, sig: S[0]?.signal_code || '' } });
      room.a2 = pmExit({ a1: room.a1, desk: room.ds, open: eng.st.positions.includes(pos), closing: !!eng.closing?.has(pos.id) });
      const hk = halfOk(pos, px, krw) && !pos.halfDone && room.a2.reason !== '다른 코드가 파는 중' && room.a2.reason !== '이미 판 코인';
      if (trimWant({ act: a.action === 'PARTIAL_SELL' || !room.a2.final_exit ? a.action : 'EXIT_ALL', more: a.more, net: f.net, desk: room.ds, rn: room.rn }) && hk) {
        a = { ...a, action: 'PARTIAL_SELL', why: a.action === 'PARTIAL_SELL' ? a.why : '번 상태인데 리스크팀이 곧 정리 → 반 먼저 익절' }; room.a2 = { final_exit: true, exit_all: false, reason: '번 상태 · 절반 익절' };
      } else if (room.a2.final_exit && a.action !== 'EXIT_ALL') { a = { ...a, action: 'EXIT_ALL', why: room.a2.reason }; delete a.stop; delete a.trail; delete a.more; }
    } catch { room = null; }
    if (room) Object.assign(room, { ch: aceChoice({ act: a.action, stop: a.stop, be: pos.entry * (1 + cost / 100), half: half0, net: f.net, desk: room.ds, rn: room.rn }) });
    pos.lastMeet = now; const alt = a.action === 'EXIT_ALL' ? (() => { try { return holdAlt(target ? 'target' : S[0].signal_code === 'JH_TTL_STALL' ? 'scalptime' : head, pos, px, cost, now); } catch { return null; } })() : null;
    if (!(target && a.action === 'EXIT_ALL')) { // 목표가 익절은 말도 줄이고 바로
      say('WATCH', `📡 ${pos.name} ${head} · 지금 ${sg(f.gain)}`); for (const [w, c] of Object.entries(C)) say(w, `${pos.name}: ${c.ok ? '⭕ 유지' : '❌ 정리'} · ${c.why}`);
      if (room) for (const [w, t] of roomSay(pos.name, room)) say(w, t); else { say('BULL', `${pos.name} 버티기: 1) ${yes?.[1].why || '버틸 근거가 없어요'} 2) 손절선 ${px4(pos.stop)}원까지 ${sg((pos.stop / px - 1) * 100)}`); say('BEAR', `${pos.name} 정리: 1) ${no?.[1].why || '팔 근거가 약해요'} 2) 비용 빼면 ${sg(f.net)}`); }
    }
    sc = { m: pos.market, pid: pos.id, entry: pos.entry, px, opened: +pos.openedAt || now, act: a.action, ...(cards ? { use: 1, a0: aceSell(pos, f, S, { target, krw, cost, now, tm }).action, room } : {}), sig: target ? 'TARGET' : S[0].signal_code, hv: f.news === 'BLOCK_BAD_NEWS' ? '큰 악재' : '', f: { r5: f.r5 } };
    const KA = { KEEP: '유지', EXIT_ALL: '전부 팔기', RAISE_STOP: '손절선 올리기', TRAIL_STOP: '추적 손절', HOLD_BEYOND_TP: '목표가 넘어 더 들고 가기', PARTIAL_SELL: '반만 팔기' }; say('ACE', `${pos.name}: ${KA[a.action] || a.action} (유지:정리 ${a.cnt}) · ${a.why}${room ? ` · 확신 ${room.a1.confidence}${room.ch.shadow_action ? pos.halfDone ? '' : ' · 절반 익절은 금액이 작아 못 해요' : ''}` : ''}`);
    const act = { EXIT_ALL: 'sell', RAISE_STOP: 'stop', TRAIL_STOP: 'stop', HOLD_BEYOND_TP: 'run', PARTIAL_SELL: 'half', KEEP: a.more ? 'more' : 'hold' }[a.action], held = now - (+pos.openedAt || now), sub10 = a.action === 'EXIT_ALL' && held < MO.sell.sub10 && !/^KRW-(BTC|ETH|XRP|SOL)$/.test(pos.market);
    let hs = null; try { hs = target || !virtOn(eng?.cfg) ? null : hsSee(pos, f, S, a, now); if (hs) a.shadow.push(hs); } catch { /* 기록만 */ }
    try { moAdd([{ side: 'S', m: pos.market, pid: pos.id, triggered_signals: all.map(s => s.signal_code), primary_signal: S[0]?.signal_code || (target ? 'TARGET' : null), final_action: a.action, blocked_by_gate: a.blocked_by_gate || null, signals: all.map(sigRow), calls: Object.fromEntries(Object.entries(C).map(([k, c]) => [k, c.ok ? 1 : 0])), cnt: a.cnt, shadow: a.shadow, ...(sub10 ? { note: 'SUB10M_ALT_GUARD' } : {}), px, net: f.net }], now);
      append('sellmeets', { at: new Date(now).toISOString(), market: pos.market, name: pos.name, pid: pos.id, sig: target ? 'target' : S[0].signal_code === 'JH_TTL_STALL' ? 'scalptime' : 'soft', text: head, decision: a.action, act, code: 1, mo: 1, px, pnlPct: f.gain, ...(alt ? { alt } : {}), ret20: null, good: null }); } catch { /* 기록만 */ }
    try { if (hs && !roWatch()) { const b = moBook(), nw = hsPut(b.hs, { id: pos.id, m: pos.market, ent: pos.entry, px: f.px, stop: hs.stop, v: hs.v, why: hs.why, sig: S[0]?.signal_code || null }, now); put(b); if (nw) say('CONS', `🧪 ${pos.name} 기록만: ${hs.why === 'TIE_STRONG' ? '센 신호 + 2:2' : '2:2 연속 두 번'} → 가상 손절 ${hsWon(hs.v)}원 (실제 ${hsWon(hs.stop)}원 그대로)`); } } catch { /* 기록만 */ }
    try { eng.watchNote?.(pos, px, KA[a.action] || a.action, [`신호: ${head}`, `승우: ${KA[a.action]} · ${a.why}`, a.stop && `새 손절선 ${px4(a.stop)}원`, a.trail && `최고가에서 ${a.trail}% 빠지면 팖`], [{ h: '🗣 4명 한마디', items: Object.entries(C).map(([w, c]) => ({ t: `${({ TARO: '민재', DIANA: '재윤', NOVA: '기찬', VIBE: '영민' })[w]}: ${c.ok ? '유지' : '정리'}`, body: c.why })) }]); pos.noteDone = now; } catch { /* 노트만 */ }
    if (a.action === 'EXIT_ALL') { await eng.sellOrAsk(pos, target ? 'target' : tm || (S[0].signal_code === 'JH_TTL_STALL' ? 'scalptime' : 'meetsell'), px); return { act: 'sell', code: true }; }
    if (a.action === 'PARTIAL_SELL') { pos.moAt = now; if (!idTake(idKey(pos.market, S[0].signal_code, 'S', now))) return null; await eng.sellOrAsk(pos, 'meethalf', px, 0.5); if (pos.halfDone && eng.st.positions.includes(pos) && num(a.stop) && a.stop > (+pos.stop || 0)) { pos.stop = a.stop; pos.locked = true; eng.save?.(); } /* 남은 반도 승우가 올리려던 손절선으로 (올리기만) */ return { act: 'half', code: true }; }
    if (num(a.stop) && a.stop > (+pos.stop || 0)) { pos.stop = a.stop; pos.locked = f.net > 0 || pos.locked; }
    if (a.trail) { pos.checked = true; pos.trailPct = a.trail; pos.peak = Math.max(+pos.peak || 0, px); if (a.action === 'HOLD_BEYOND_TP') pos.ran = true; }
    if (a.more) { if (tm) pos.tmU = now + SELL.moreMin * 60e3; else pos.extendUntil = now + SELL.moreMin * 60e3; } if (a.action !== 'KEEP') pos.moAt = now;
    eng.save?.(); return { act, code: true };
  } finally { eng.sellBusy.delete(pos.id); if (sc) try { if (cards) scPut(sc, cards, now); else scSee(eng, { ...sc, mood: cmOf(sc.m), arts: ngArts({ market: sc.m, name: pos.name }) || [] }).catch(() => {}); } catch { /* 기록만 */ } }
}
// 엔진의 매도 회의 자리 → 새 회의 (목표가 · 20분 점검 · 그 밖의 알림)
async function onSell(eng, pos, sig, px, now = Date.now()) {
  if (sig === 'target') {
    if (pos.ran) return null; const f0 = MEM.get(pos.id)?.f, fresh = f0 && now - f0.snapshot_ts <= MO.sell.tpPx; // 최근 45초 숫자가 없으면 묻지 않고 바로 팖
    if (!fresh) { eng.ui?.say?.('WATCH', `🎯 ${pos.name} 목표가 도달! 바로 팝니다.`); await eng.sellOrAsk(pos, 'target', px); return { act: 'sell', code: true }; }
    return moSell(eng, pos, px, { f: { ...f0, px, gain: r2((px / pos.entry - 1) * 100), net: r2((px / pos.entry - 1) * 100 - costOf(eng)) }, S: [], target: true, now });
  }
  if (sig === 'scalptime') {
    if (WAIT.has(pos.id) || pos.extendUntil > now) return null; WAIT.add(pos.id); try { // 5초 점검이 겹쳐도 한 번만
    const [c1, ob] = await Promise.all([c1Of(eng, pos.market), eng.api.orderbook([pos.market]).catch(() => [])]), f = feat1(pos, px, { c1, book: bookImbalance(arr(ob)[0]), btcHist: eng.btcHist || [], news: newsOf(pos), now, cost: costOf(eng) }); const S = jihunSignals(f, { stall: true }), M = S.filter(s => s.signal_code === 'JH_TTL_STALL');
    const cd = await sellCards(eng, pos, f); return await moSell(eng, pos, cd.f.px, { f: cd.f, S: M, all: S, now, cards: cd.cards }); } finally { WAIT.delete(pos.id); }
  }
  const M = MEM.get(pos.id) || {}; M.at = 0; MEM.set(pos.id, M); return moWatch(eng, pos, px, now); // 다른 장치가 부른 회의도 같은 확인을 거침
}
// ⏱ v228.295 시간 손절도 매도 회의로 (대표님 지시 · 유진·하준·회의·코드 매수 모두 · 스윙 72시간과 직접 주문은 예전 그대로)
//  정리면 바로 팔고, 유지면 5분만 더 보고 그때는 무조건 팖 · 그동안 손절선·목표가는 그대로 바로 나감 · 회의가 60초 안에 판결을 못 내면 예전 규칙대로 팖
//  돌려주는 값: false = 예전 길로 · true = 회의가 맡음 · 'target' = 더 보는 동안 목표가에 닿음
export const TMX = frz({ why: ['time', 'scalpmax', 'sqzhmax'], failMs: 60e3, tries: 3 });
export function timeMeet(eng, pos, why, px, now = Date.now()) {
  if (!TMX.why.includes(why) || !pos || !moOn(eng?.cfg) || pos.big4 || pos.mode === 'hand' || !(px > 0) || !(pos.entry > 0)) return false;
  if (eng.closing?.has(pos.id) || eng.sellBusy?.has(pos.id) || WAIT.has(pos.id)) return true;
  if (pos.tmU > now) return pos.target > 0 && px >= pos.target && !pos.ran ? 'target' : true;
  const t = TMF.get(pos.id) || { at: now, n: 0 }; if (now - t.at > TMX.failMs || t.n >= TMX.tries) return false; t.n++; TMF.set(pos.id, t); while (TMF.size > 60) TMF.delete(TMF.keys().next().value);
  WAIT.add(pos.id); const rule = e => { eng.log?.(`시간 손절 회의 오류: ${e?.message || e} → 규칙대로 팔아요`); if (eng.st.positions.includes(pos) && !eng.closing?.has(pos.id)) return eng.sellOrAsk(pos, why, px); };
  (async () => {
    const [c1, ob] = await Promise.all([c1Of(eng, pos.market), eng.api.orderbook([pos.market]).catch(() => [])]), f = feat1(pos, +eng.prices?.[pos.market] || px, { c1, book: bookImbalance(arr(ob)[0]), btcHist: eng.btcHist || [], news: newsOf(pos), now, cost: costOf(eng) });
    const S = jihunSignals(f, { stall: true }), cd = await sellCards(eng, pos, f), r = await moSell(eng, pos, cd.f.px, { f: cd.f, S: S.filter(s => s.signal_code === 'JH_TTL_STALL'), all: S, now, cards: cd.cards, tm: why }); if (r && r.act !== 'sell') TMF.delete(pos.id);
  })().catch(rule).catch(e => eng.log?.(`시간 손절 매도 오류: ${e?.message || e}`)).finally(() => WAIT.delete(pos.id));
  return true;
}
// 🌊 스윙 보유는 '4시간 계획' 길을 빌려 씀 → 말만 스윙으로
export const swSay = (eng, t) => (/4시간|20분 점검$/.test(t) && arr(eng?.st?.positions).some(p => p.big4?.sw && p.name && String(t).includes(p.name)) ? String(t).replace(/🐘/g, '🌊').replace(/4시간 계획/g, '스윙 계획').replace(/4시간 정리/g, '시간 정리').replace(/20분 점검$/, '최대 72시간') : t);
// 다른 장치가 덧씌운 매도 회의보다 바깥에 (엔진마다 · 점검 때마다 확인)
export function moWrap(eng) {
  eng.tmGo ||= (pos, why, px) => timeMeet(eng, pos, why, px) === true;
  for (const [k, f] of [['exitAct', (o, pos, why, px, ...a) => { let r = false; try { r = timeMeet(eng, pos, why, px); } catch { r = false; } return r === true ? Promise.resolve() : o.call(eng, pos, r === 'target' ? 'target' : why, px, ...a); }], ['sellMeeting', (o, pos, sig, px, ...a) => (moPos(pos, eng.cfg) ? onSell(eng, pos, sig, px) : o.call(eng, pos, sig, px, ...a))], ['softWatch', (o, pos, px, ...a) => (moPos(pos, eng.cfg) ? moWatch(eng, pos, px) : o.call(eng, pos, px, ...a))], ['recheck', (o, w, ...a) => { if (!moOn(eng.cfg)) return o.call(eng, w, ...a); eng.ui?.say?.('GUARD', `⏳ ${w?.name || ''}: 대기 작전은 새 회의에서 안 써요 (신호가 오면 다시 회의해요).`); return Promise.resolve('block'); }]]) {
    const o = eng[k]; if (typeof o !== 'function' || o.__mo) continue; eng[k] = Object.assign((...a) => f(o, ...a), o, { __mo: 1 });
  }
  const u = eng.ui, s0 = u?.say; if (typeof s0 === 'function' && !u.__sw) try { u.__sw = 1; u.say = (w, t, ...a) => s0.call(u, w, swSay(eng, t), ...a); } catch { /* 말만 */ }
}
export function moInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.__moIn || typeof P.tick !== 'function') return; P.__moIn = 1; 
  // 새 회의는 AI 값이 없어 '지난 회의와 같으면 건너뜀'·'30분 안 다시 안 봄'(AI 아끼기용)을 안 씀 → 회의 열기 전에 그 기억만 비움 (engine.js 는 그대로)
  const cy = P.cycle; if (typeof cy === 'function') P.cycle = Object.assign(function (...a) { ENG = this; try { if (!this.busy && moOn(this.cfg) && this.st) { this.st.lastMeet = null; this.st.recentNo = {}; } } catch { /* 예전대로 */ } return moOn(this.cfg) ? noBtc(this, () => cy.apply(this, a)) : cy.apply(this, a); }, cy); // 🪙 v228.287 회의를 열지 정하는 첫 점검(기다림 앞)만 비트코인 급락을 안 봄
  // 🪙 결재 바로 뒤 마지막 점검(approve → blockOrd 인자 4개)도 회의가 산 코인이면 비트코인 급락을 안 봄 · 코드 매수는 인자 2개라 예전 그대로
  const ca = P.closeAsk, bo = P.blockOrd; if (typeof ca === 'function') P.closeAsk = Object.assign(function (...a) { const pd = this.st?.pending; this.moAp = pd?.ai?.mo ? pd.market : null; return ca.apply(this, a); }, ca);
  if (typeof bo === 'function') P.blockOrd = Object.assign(function (...a) { if (a.length < 4 || !this.moAp || this.moAp !== a[1]) return bo.apply(this, a); this.moAp = null; return noBtc(this, () => bo.apply(this, a)); }, bo);
  // 비트코인 급락 때: 스윙 보유 손절선은 안 당김 (스캘핑 보유는 예전대로) · 말도 사실대로
  const bw = P.btcWatch; if (typeof bw === 'function') P.btcWatch = Object.assign(function (...a) { if (!moOn(this.cfg)) return bw.apply(this, a); const S = arr(this.st?.positions).filter(p => p.big4?.sw && p.scalp); for (const p of S) p.scalp = false; const ui = this.ui; try { this.ui = Object.create(ui || {}, { say: { value: (w, t) => ui?.say?.(w, String(t).replace('회복할 때까지 새로 사지 않습니다.', '회복할 때까지 코드 매수는 쉬고, 회의 매수는 그대로 해요.')) } }); return bw.apply(this, a); } finally { this.ui = ui; for (const p of S) p.scalp = true; } }, bw);
  MLH.pre = preOrder; MLH.no = (res, w) => { const k = /\[([A-Z0-9_]+)\]$/.exec(w)?.[1] || ''; s4Fail(res.market, k, w); }; GOFF.fn = () => !!ENG && moOn(ENG.cfg); const tk = P.tick; let at = 0;
  P.tick = Object.assign(function (...a) { try { ENG = this; moWrap(this); const n = Date.now(); if (n - at >= MO.everyMs || n < at) { at = n; moTick(this, n); } } catch { /* 기록만 */ } return tk.apply(this, a); }, tk);
  if (typeof document !== 'undefined') feedsLoad().catch(() => {});
}

// ── 화면 (🧪 실험실 회의 칸 아래) ──
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export function moCard(cfg) {
  const b = moBook(), g = swingStat(b), B = b.rows.filter(r => r.side === 'B'), day = Date.now() - 864e5, T = B.filter(r => r.t > day), by = {}; for (const r of T) if (r.blocked_by_gate) by[r.blocked_by_gate] = (by[r.blocked_by_gate] || 0) + 1;
  const hm = t => new Date(t + 9 * 3600e3).toISOString().slice(11, 16), AK = { BUY: '✅ 매수', HOLD: '안 삼', KEEP: '유지', EXIT_ALL: '전부 팔기', RAISE_STOP: '손절선 올림', TRAIL_STOP: '추적 손절', HOLD_BEYOND_TP: '목표가 넘어 보유', PARTIAL_SELL: '반만 팖' }, sgk = c => KO[c] || JH_SIG[c]?.ko || (c === 'TARGET' ? '목표가' : c || '–');
  return `<div class="zc"><h3>🪑 새 회의 기록</h3>${moOn(cfg) ? '' : '<p class="empty">⚙ 설정에서 꺼져 있어요.</p>'}<p class="note">최근 24시간: 신호 ${T.length}건 · 매수 ${T.filter(r => r.final_action === 'BUY').length}건${virtOn(cfg) ? ` · 스윙 가상 ${g.n}/${MO.sw.n}건${g.per == null ? '' : ` (1만원당 ${g.per > 0 ? '+' : ''}${g.per}원)`}` : ' · 비트코인이 50일 평균 아래면 독립 수급 신호만 사요'}</p>`
    + (Object.keys(by).length ? `<table class="zt"><tr><th>안 산 이유</th><th>건수</th></tr>${Object.entries(by).sort((a, c) => c[1] - a[1]).map(([k, n]) => `<tr><td>${esc(REJECT[k] || k)} <small>${esc(k)}</small></td><td>${n}</td></tr>`).join('')}</table>` : '')
    + (() => { try { return s4Html(); } catch { return ''; } })() + (() => { try { return scHtml(); } catch { return ''; } })() + rsHtml(J.trades(), cfg?.mode || 'dry') + evHtml(b) + gradeHtml(b) + (b.rows.length ? `<details data-k="mo1"><summary>최근 회의 기록</summary>${b.rows.slice(-10).reverse().map(r => `<div class="zw"><div><b>${hm(r.t)} ${esc(String(r.m).slice(4))} ${esc(AK[r.final_action] || r.final_action)}</b></div><small>${r.side === 'B' ? '매수' : '매도'} 회의 · ${esc(sgk(r.primary_signal))}${r.cnt ? ` · ${esc(r.cnt)}` : ''}${r.blocked_by_gate ? ` · ${esc(REJECT[r.blocked_by_gate] || r.blocked_by_gate)}` : ''}</small></div>`).join('')}</details>` : '') + '</div>';
}
const gradeHtml = b => { const C = callStat(b), A = afterStat(b), p = v => (v == null ? '–' : sg(v)), KN = { TARO: '민재', DIANA: '재윤', NOVA: '기찬 (막기만)', VIBE: '영민' }, WK = w => ({ stop: '손절', target: '목표가', meetsell: '매도 회의', meethalf: '반만 팔기', scalptime: '20분 점검', trailstop: '추적 손절' })[w] || w;
  return `<details data-k="mo3"><summary>4명 적중률 · ${Math.max(0, ...C.map(c => c.n))}건</summary><table class="zt"><tr><th>직원</th><th>맞음</th><th>찬성 뒤</th><th>찬성 아님 뒤</th></tr>${C.map(c => `<tr><td>${KN[c.k]}</td><td>${c.hit == null ? '–' : `${c.hit}%`}</td><td>${p(c.y)} <small>${c.yn}</small></td><td>${p(c.no)} <small>${c.nn}</small></td></tr>`).join('')}</table><p class="note">1시간 뒤 값에서 비용을 뺀 평균이에요. 기록만 하고 매매에는 안 써요.</p></details>`
    + `<details data-k="mo4"><summary>판 뒤 30분 · ${A.reduce((a, x) => a + x.n, 0)}건</summary>${A.length ? `<table class="zt"><tr><th>판 이유</th><th>더 오름</th><th>평균</th></tr>${A.map(x => `<tr><td>${esc(WK(x.w))}</td><td>${x.up}/${x.n}</td><td>${p(x.y)}</td></tr>`).join('')}</table>` : '<p class="empty">아직 없어요.</p>'}<p class="note">플러스면 너무 일찍 판 거예요.</p></details>` + halfHtml(b); };
const halfHtml = b => { const s = hsStat(b.hs), p = v => (v == null ? '–' : sg(v)); return `<details data-k="mo5"><summary>🧪 가상 손절 (2:2 절반 당기기) · ${s.n}건</summary><table class="zt"><tr><td>끝난 비교</td><td>${s.end}건</td></tr><tr><td>가상 손절선에 닿음</td><td>${s.hit}건</td></tr><tr><td>당긴 쪽이 나음 · 나쁨</td><td>${s.better} · ${s.worse}</td></tr><tr><td>당겼다면 평균 차이</td><td>${p(s.d)}</td></tr><tr><td>가상 손절 30분 뒤</td><td>${p(s.y30)} <small>오름 ${s.up30}/${s.n30}</small></td></tr></table><p class="note">기록만 해요. 실제 손절선은 안 바뀌어요.</p></details>`; };
const evHtml = b => { const e = evStat(b), R = rejectStat(b).slice(0, 8), th = thNow(Date.now()), p = v => (v == null ? '–' : sg(v));
  return (th.on ? `<p class="note">🐢 연속 손실이라 ${MO.th.ms[th.level] / 60e3}분에 한 번만 사요.</p>` : '') + `<details data-k="mo2"><summary>손익 나눠 보기 · 거래 ${e.n}건</summary><table class="zt"><tr><th>한 거래 평균</th><th></th></tr><tr><td>신호 (그냥 뒀다면)</td><td>${p(e.sig)}</td></tr><tr><td>관리 (파는 판단)</td><td>${p(e.mgmt)}</td></tr><tr><td>실행 (미끄러짐·수수료)</td><td>${p(e.drag)}</td></tr><tr><td>실제 손익</td><td>${p(e.net)}</td></tr><tr><td>사고 1분 뒤 · 5분 뒤</td><td>${p(e.as1)} · ${p(e.as5)}</td></tr></table>${R.length ? `<table class="zt"><tr><th>거절한 코인 1시간 뒤</th><th>건수</th><th>평균</th></tr>${R.map(r => `<tr><td>${esc(REJECT[r.k] || r.k)}</td><td>${r.n}</td><td>${p(r.y)}</td></tr>`).join('')}</table>` : ''}</details>`; };
