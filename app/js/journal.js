// 거래 일지 · 예측 채점 · 교훈 메모리
import { load, save, append, appendMany, isEvidenceTeam, room, flush, settings } from './store.js';
import { exitWalk, exitWhy, exitStyles, xoOpt } from './analog.js'; // 🔧 v199 xoOpt: 채점 계획 매도 옵션
import { ghosts, addGhost, PROT_GHOST } from './autopsy.js';
import { simTrade } from './backtest.js';
import { chaseWhy } from './meetgate.js';
import { shortWant, shortScore, SHORT } from './shortshadow.js'; // 🩳 그림자 숏 (기록만 · 같은 봉으로)
import { slipModel } from './slippage.js'; // 🔬 v200 실제 슬리피지
import { slipFor } from './slipreal.js'; // 📏 v228.41 실제 미끄러짐 (설정값보다 낮게는 안 함)
import { iaSlip } from './labia.js'; // 📏 v228.82 B1 이안 코인별 실제 미끄러짐 (10건↑ · 올리기만)
import { ncRet } from './newscat.js'; // 📰 v228.46 뉴스 종류 후보 5·30·60분 수익
import { dxScore } from './dainmix.js'; // 🤝 v228.102 섞은 계획 채점 (같은 창·같은 봉 · dhScore 바로 뒤)
import { dhScore } from './dainhk.js'; // 📝 v228.39 다인 Haiku 그림자 쌍 채점 (같은 봉 · 비용 뺌)
import { barLive } from './barlow.js'; // 📉 v228.98
import { isCgr } from './gate5.js'; // 🔓 v228.44 ④ 🎚 확신도 구제 매수 유형

export const trades = () => load('journal', []);
export const preds = () => load('preds', []);
export const lessons = () => load('lessons', []);

// 💾 거래 일지 긴 글: 최근 full 건만 다 남기고, 그 전 거래는 직원 의견(views)·논리(thesis)·무효화(invalidation)를 앞 cut 자만
//  (📚 복기는 의견 앞 'N점'과 새 거래의 앞 50자만, 부검·학습·측정은 숫자만 읽음. 한글은 폰 저장소에서 글자당 2바이트)
export const JOURNAL_TEXT = { full: 100, cut: 40 };
const clip = (s, n) => typeof s === 'string' && s.length > n ? [...s].slice(0, n).join('') : s;
export function compactTrade(t, n = JOURNAL_TEXT.cut) {
  if (!t || typeof t !== 'object') return t;
  const v = t.views && typeof t.views === 'object' ? Object.fromEntries(Object.entries(t.views).map(([a, x]) => [a, clip(x, n)])) : t.views;
  const ch = clip(t.thesis, n) !== t.thesis || clip(t.invalidation, n) !== t.invalidation || (v !== t.views && Object.keys(v).some(a => v[a] !== t.views[a]));
  return ch ? { ...t, ...(t.thesis !== undefined ? { thesis: clip(t.thesis, n) } : {}), ...(t.invalidation !== undefined ? { invalidation: clip(t.invalidation, n) } : {}), ...(v !== undefined ? { views: v } : {}) } : t;
}
export const compactOld = (arr, full = JOURNAL_TEXT.full) => { for (let i = 0; i < arr.length - full; i++) arr[i] = compactTrade(arr[i]); return arr; };
export function logTrade(t) { append('journal', t && t.conf === null && t.via ? (({ conf, ...r }) => r)(t) : t, compactOld); } // 📐 v228.111 코드·기술 길(via)은 확신 칸 없음 (🧯 하람 사고 보고에 '확신 null' 안 뜨게 · 회의 매수 확신은 그대로)
export function addLesson(l) { append('lessons', { id: 'L' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), ...l }); }

// 💾 코인 한글 이름(name)은 안 남김: 예측 기록이 한글 없이 영어·숫자만이면 폰 저장소에서 절반 크기 (보여 줄 땐 market 으로 찾음)
//  예전 기록의 name 도 저장할 때 지움: 한 줄이라도 한글이 남으면 통째로 2바이트 (출처별 몫이라 오래된 도현·승우·시완 줄은 오래 남음)
const noName = arr => { for (const p of arr) if (p && typeof p === 'object' && 'name' in p) delete p.name; return arr; };
export function recordPrediction(p) { const { name, ...r } = p, row = { ...r, ret: null, hit: null }; if (predBuf) predBuf.push(row); else append('preds', row, noName); }
// ⚡ v178 회의 한 번의 예측 줄(약 75줄)을 모아 한 번에 씀 (줄마다 2MB 를 다시 읽고 쓰던 것 → 읽기·쓰기 1번) · 실패해도 모은 줄은 꼭 씀
let predBuf = null;
export function predBatch(fn) {
  if (predBuf) return fn(); // 이미 모으는 중이면 그 묶음에 같이
  predBuf = [];
  try { return fn(); } finally { const rows = predBuf; predBuf = null; if (rows.length) { appendMany('preds', rows, noName); flush().catch(() => {}); } } // 🔧 v180 회의 줄은 바로 큰 저장소에 (곧바로 새로고침해도 안 잃게)
}

// 🧠 교훈 무게: 비슷한 교훈(같은 결과 + 태그 하나 이상 겹침)이 LESSON_FIRM번 이상 쌓여야 '반복 확인', 그전엔 '참고'
//    (거래 몇 번으로 만든 메모가 판단을 뒤집는 과적합 방지)
export const LESSON_FIRM = 3;
const GENERIC_TAGS = new Set(['uptrend', 'downtrend', 'risk_on', 'neutral', 'risk_off']); // 거의 모든 교훈에 붙는 시장 분위기 태그는 '비슷함'으로 안 침
// 같은 사람(공통 교훈끼리, 같은 직원 메모끼리) · 같은 결과 · 상황 태그(분위기 태그 말고)가 하나 이상 겹치는 교훈 수
export function lessonSupport(l, all) {
  const tg = new Set((l.tags || []).filter(t => t && !GENERIC_TAGS.has(t)));
  return 1 + all.filter(o => o !== l && (o.agent || null) === (l.agent || null) && o.outcome === l.outcome && (o.tags || []).some(t => tg.has(t))).length;
}
// 🏷 상황 태그 (코드가 숫자로 붙임): 매수할 때 이 코인이 어떤 상황이었는지. 교훈을 남길 때와 꺼낼 때 같은 기준
export function sitTags(pick) {
  const sf = pick?.sf || {}, f = pick?.f || {}, b = pick?.sim?.breakout, t = [];
  if (sf.ret30m != null && sf.ret30m > 1) t.push('surge');
  if (sf.vsVwap60mPct != null && sf.vsVwap60mPct > 0.8) t.push('far_vwap');
  if (sf.m5?.rsi14 != null && sf.m5.rsi14 >= 68) t.push('overheat');
  if (b) t.push(b.late ? 'late_breakout' : 'breakout');
  if (f.trend1h === 'down') t.push('trend_down_1h');
  return t;
}
export const lessonKey = l => l.id || `${l.date}|${l.market}|${l.agent || ''}|${String(l.text || '').slice(0, 30)}`;
// 🧪 교훈 성적표: 회의에서 보여 준 교훈마다, 그 뒤 거래 결과(수수료 뺀 %)를 쌓음
export const LESSON_SCORE = { min: 5 };
// 🧪 v226.15 모의·실전을 따로 셈 (모의 결과로 실전 교훈이 은퇴·유지되지 않게) · ✋ 직접 매매(hand)는 체결이 사람 몫이라 안 셈 (읽을 땐 실전 성적)
//  저장: { _v: 2, live: { 교훈: { n, sum } }, dry: {…} } · 예전(한 통)은 처음 읽을 때 지금 모드 것으로 봄
const lsMode = m => (m === 'live' || m === 'hand' ? 'live' : 'dry');
const curMode = () => { try { return settings()?.mode || 'dry'; } catch { return 'dry'; } };
const lsAll = () => { const s = load('lessonScore', {}) || {}; return s._v === 2 ? s : { _v: 2, [lsMode(curMode())]: s }; };
export const lessonScores = (mode = curMode()) => lsAll()[lsMode(mode)] || {};
export function scoreLessons(keys, pct, mode = curMode()) {
  if (!keys?.length || !Number.isFinite(pct) || mode === 'hand') return;
  const all = lsAll(), m = lsMode(mode), cur = all[m] || {};
  for (const k of new Set(keys)) { const x = cur[k] || { n: 0, sum: 0 }; x.n++; x.sum = +(x.sum + pct).toFixed(3); cur[k] = x; }
  all[m] = cur;
  // 지금 있는 교훈 것만 남김 (지워진 교훈의 점수가 쌓이지 않게)
  const live = new Set(lessons().map(lessonKey));
  for (const q of ['live', 'dry']) if (all[q]) all[q] = Object.fromEntries(Object.entries(all[q]).filter(([k]) => live.has(k)));
  save('lessonScore', all);
}
// 은퇴: 5번 넘게 쓰였는데 평균이 마이너스이고 전체 거래 평균보다도 나쁜 교훈 (시장이 나빠서 다 지는 날 탓은 안 함)
export function lessonGrade(l, scores = lessonScores(), base = tradeAvg()) {
  const x = scores[lessonKey(l)];
  if (!x || !x.n) return { n: 0, avg: null, retired: false };
  const avg = +(x.sum / x.n).toFixed(2);
  return { n: x.n, avg, retired: x.n >= LESSON_SCORE.min && avg < 0 && avg < (base ?? 0) };
}
export function tradeAvg(n = 50, mode = curMode()) { const m = mode === 'hand' ? 'live' : lsMode(mode), ts = trades().filter(t => Number.isFinite(t.pct) && !t.gone && (t.mode || 'dry') === m).slice(-n); return ts.length ? ts.reduce((s, t) => s + t.pct, 0) / ts.length : null; } // 🧪 v226.15 교훈 성적과 같은 모드 거래만 (직접 매매 빼고)
const alive = (ls, sc, base) => ls.filter(l => !lessonGrade(l, sc, base).retired);
// 비슷한 상황의 교훈 3개: 같은 코인 +2, 상황 태그 겹침 +1씩, 분위기 태그는 +0.25 (분위기만 같으면 안 꺼냄). 반복 확인된 교훈을 앞에
export function recall(market, tags = []) {
  const sc0 = lessonScores(), base = tradeAvg();
  const all = lessons().filter(l => !l.agent);
  const live = alive(all, sc0, base);
  const sc = l => (l.market === market ? 2 : 0) + (l.tags || []).filter(t => tags.includes(t)).reduce((s, t) => s + (GENERIC_TAGS.has(t) ? 0.25 : 1), 0);
  return live.map((l, i) => ({ l, s: sc(l), i, n: lessonSupport(l, all) })).filter(x => x.s >= 1)
    .sort((a, b) => (b.n >= LESSON_FIRM) - (a.n >= LESSON_FIRM) || b.s - a.s || b.i - a.i).slice(0, 3).map(x => ({ ...x.l, support: x.n }));
}

const kstDate = s => new Date(s.replace(' ', 'T') + '+09:00');

// 📐 회의 점수판 후보를 "우리 매도 규칙대로 팔았으면"으로 채점: 그때 시완 추천 손절·목표, 20분 점검, 60분 정리, 비용(rt) 뺌 → xr
//  (1시간 뒤 가격만 보면 손절·점검에 걸렸을 움직임까지 수익으로 세서 점수 검증이 흐려짐)
export const XR = { min: 65, styleMin: 95, maxAgeH: 16 };
// 🏃 목표가에 닿은 후보를 '더 들고 가기'(엔진 LET_RUN 과 같은 규칙)로 들고 갔으면: 같은 60분 봉 · 비용 뺌
//  xrd: 아래쪽 한계 (목표가 봉부터 봉 안에서 불리한 순서 · 📐 고르기에 씀) · xru: 저가 먼저(유리한 순서, 🔍 카드에 범위로만)
const rideNet = (p, w, lo = true) => +(exitWhy(p.price, w, p.sp, p.tp, { rt: p.rt || 0, ride: true, lo }).r - (p.rt || 0)).toFixed(3);
const rideSet = (p, w) => { p.xrd = rideNet(p, w); p.xru = rideNet(p, w, false); };
// ⏱ v228.92 스캘핑 채점 시간: 회의 뒤 15분(x15) · 30분(x30) 수익 (비용 뺌 · 같은 1시간 5분봉 w 의 3번째·6번째 봉 종가 · 📰 ncRet 과 같은 봉)
//  봉을 더 안 받음 (xr 채점 봉 그대로) · 회의 뒤 봉만 씀 (앞을 미리 안 봄) · 봉이 모자라면 null (다시 안 받음)
export const x3Set = (p, w) => { const rt = +p.rt || 0, c = i => (w[i] && w[i].close > 0 && p.price > 0 ? +((w[i].close / p.price - 1) * 100 - rt).toFixed(3) : null); p.x15 = c(2); p.x30 = c(5); return p; };
async function scoreTeamExit(api, ps, now) {
  const age = p => now - Date.parse(p.at), young = p => age(p) < XR.maxAgeH * 3600e3;
  // 🔍 예전에 채점했지만 어디서 팔렸는지(xw) 없는 것도 봉이 남아 있으면(16시간 안) 다시 계산
  const redo = p => Number.isFinite(p.xr) && !p.xw && young(p);
  // 🏃 v162 전 기록 한 번 채우기 (봉이 남은 16시간 안): 목표가 후보의 xrd · ride·tl 칸 없는 xv · xv 없던 기준 넘은 후보(⭐ 아님)
  const buy = p => Number.isFinite(p.total) && Number.isFinite(p.need) && p.total >= p.need;
  const rideFill = p => p.xw === 'target' && Number.isFinite(p.xr) && p.xrd === undefined && young(p);
  const xvFill = p => age(p) >= XR.styleMin * 60e3 && young(p) && (p.xv && typeof p.xv === 'object' ? !('tl' in p.xv) : !('xv' in p) && buy(p));
  // ⏱ v228.92 예전 줄 (봉이 남은 16시간 안) 15·30분 한 번 채우기: 다른 채점으로 이미 그 코인 봉을 받을 때만 (이것 때문에 봉을 더 받지 않음)
  const x3On = (() => { try { return ['auto', 'on'].includes(settings()?.wgtKeep); } catch { return false; } })(); // ⚙ wgtKeep 'off' → 예전 그대로 (15·30분 칸 안 적음)
  const x3Fill = p => x3On && p.src === 'TEAM' && Number.isFinite(p.xr) && p.x30 === undefined && Number.isFinite(p.price) && young(p);
  const xrDue = p => (p.xr === null && age(p) >= XR.min * 60e3) || redo(p) || (p.xv === null && age(p) >= XR.styleMin * 60e3) || rideFill(p) || xvFill(p);
  // 🩳 그림자 숏 (기록만): 다인 안 사기·대기 · 점수 ≤ −문턱 줄을 같은 봉으로 · 숏만 남은 코인은 한 번에 SHORT.extraPerRun 개까지만 봉을 더 받음
  const sxDue = p => p.sx === undefined && age(p) >= XR.min * 60e3 && young(p) && shortWant(p);
  const due = ps.filter(p => p.src === 'TEAM' && Number.isFinite(p.sp) && (xrDue(p) || sxDue(p)));
  if (!due.length) return 0;
  const byM = {};
  for (const p of due) (byM[p.market] ||= []).push(p);
  let n = 0, sxOnly = 0;
  for (const [m, list] of Object.entries(byM)) {
    if (!list.some(xrDue) && sxOnly++ >= SHORT.extraPerRun) continue; // 🩳 다음 채점 때
    let cs;
    try { cs = (await api.candles(m, 5, 200)).map(k => ({ t: kstDate(k.candle_date_time_kst).getTime(), open: +k.opening_price, high: +k.high_price, low: +k.low_price, close: +k.trade_price })).sort((a, b) => a.t - b.t); } catch { continue; }
    for (const q of ps) if (q.market === m && x3Fill(q)) { const t0 = Date.parse(q.at); x3Set(q, cs.filter(k => k.t >= t0 && k.t < t0 + 60 * 60e3)); n++; } // ⏱ v228.92 받은 봉 그대로
    for (const p of list) {
      const t0 = Date.parse(p.at), w = cs.filter(k => k.t >= t0 && k.t < t0 + 60 * 60e3);
      if (p.xr === null || redo(p)) {
        if (w.length >= 11) {
          const x = exitWhy(p.price, w, p.sp, p.tp, { rt: p.rt || 0, ...xoOpt(p.xo, p.price) }); // 🔧 v199 pg: 📐 자리 후보는 실제 계획(종가 확인 손절 · 본전 앞당김)으로
          p.xr = +(x.r - (p.rt || 0)).toFixed(3); p.xw = x.why; p.xm = x.min; // 🔍 어디서 팔렸나 · 몇 분에
          if (p.pg && Number.isFinite(p.sps) && Number.isFinite(p.tps)) p.xr0 = +(exitWalk(p.price, w, p.sps, p.tps, { rt: p.rt || 0 }) - (p.rt || 0)).toFixed(3); // 예전 방식(시완 계획) 채점 · 비교용
          p.xh = +((w[Math.min(11, w.length - 1)].close / p.price - 1) * 100 - (p.rt || 0)).toFixed(3); // 그냥 1시간 들고 있었으면 (비용 뺌)
          p.x0 = +((w[0].open / p.price - 1) * 100).toFixed(3); // 회의 끝난 첫 5분봉 시가가 회의 가격과 얼마나 다른가 (점검용)
          if (x.why === 'target') rideSet(p, w); else { delete p.xrd; delete p.xru; } // 🏃 목표가 후보만
          if (p.nc) { try { ncRet(p, w); } catch { /* 📰 v228.46 기록만 */ } } // 📰 v228.46 뉴스 종류 후보: 같은 봉으로 5·30·60분 수익 (비용 뺌)
          if (x3On) x3Set(p, w); // ⏱ v228.92 15·30분 (비용 뺌 · ⚙ 끔이면 안 적음)
          n++;
        }
        else if (now - t0 > XR.maxAgeH * 3600e3) { delete p.xr; n++; }
      } else if (rideFill(p)) { if (w.length >= 11) rideSet(p, w); else p.xrd = null; n++; } // 봉이 모자라면 null (다시 안 받음)
      if (xvFill(p)) { // 🏃 예전 줄: 같은 90분 봉으로 5방식 다시 (예전 4칸은 같은 값) · 봉이 모자라면 ride 칸만 null / xv 없던 줄은 아래 순서로
        const w90 = cs.filter(k => k.t >= t0 && k.t < t0 + 90 * 60e3);
        if (w90.length >= 17) p.xv = exitStyles(p.price, w90, p.sp, p.tp, p.rt || 0); else if (p.xv) { p.xv.tl = null; if (!('ride' in p.xv)) p.xv.ride = null; } else p.xv = null;
        n++;
      }
      // ⭐ 고득점 후보 → 📐 v162부터 기준 넘은 후보 전부: 매도 방식 5가지(기본·90분·목표 없이 추적·점검 완화·🏃 더 들고 가기)를 같은 봉으로 계산 → 기록상 나은 방식을 매수에 씀
      if (p.xv === null && now - t0 >= XR.styleMin * 60e3) {
        const w90 = cs.filter(k => k.t >= t0 && k.t < t0 + 90 * 60e3);
        if (w90.length >= 17) { p.xv = exitStyles(p.price, w90, p.sp, p.tp, p.rt || 0); n++; }
        else if (now - t0 > XR.maxAgeH * 3600e3) { delete p.xv; n++; }
      }
      if (sxDue(p)) { try { const sx = shortScore(p, w, cs); if (sx !== undefined) { p.sx = sx; n++; } } catch { /* 🩳 기록만: 실패해도 점수판 채점은 그대로 */ } }
    }
  }
  return n;
}
// horizonH 시간이 지난 예측을 실제 가격으로 채점
export async function scorePredictions(api, cfg, now = Date.now()) {
  const ps = preds();
  const due = ps.filter(p => p.ret == null && now - Date.parse(p.at) >= p.horizonH * 3600e3);
  const xn = await scoreTeamExit(api, ps, now);
  try { await dhScore(api, trades(), now, load('state', {})?.positions || []); } catch { /* 📝 v228.39 그림자 채점만 · 실패해도 예측 채점은 그대로 */ }
  try { await dxScore(api, trades(), now, load('state', {})?.positions || []); } catch { /* 🤝 v228.102 섞은 계획 채점만 */ }
  if (!due.length) { if (xn) saveScored(ps); return xn; }
  const rt = (cfg.feePct + cfg.slippagePct) * 2;
  const byM = {};
  for (const p of due) (byM[p.market] ||= []).push(p);
  let n = 0;
  const fresh = [];
  for (const [m, list] of Object.entries(byM)) {
    // ⏱ 짧은 예측(스캘핑 1시간)은 5분봉으로 정확히 그 시각 가격 (1시간봉이면 최대 1시간 늦게 채점됨). 오래돼 5분봉에 없으면 1시간봉
    let c5 = null, c60 = null;
    if (list.some(p => p.horizonH <= SCORE5.maxH)) { try { c5 = await api.candles(m, 5, 200); } catch { /* 1시간봉으로 */ } }
    const at = (cs, ms, t) => cs?.find(k => { const s = kstDate(k.candle_date_time_kst).getTime(); return s >= t - ms + 1 && s <= t; });
    for (const p of list) {
      const t = Date.parse(p.at) + p.horizonH * 3600e3;
      let c = p.horizonH <= SCORE5.maxH ? at(c5, 300e3, t) : null;
      if (!c) {
        if (!c60) { try { c60 = await api.candles(m, 60, 200); } catch { c60 = []; } }
        c = c60.find(k => kstDate(k.candle_date_time_kst).getTime() >= t - 3600e3 + 1);
      }
      if (!c) { if (now - t > 8 * 86400e3) { p.ret = 0; p.hit = null; p.expired = true; } continue; }
      p.ret = +((+c.trade_price / p.price - 1) * 100).toFixed(2);
      p.hit = p.verdict === 'BUY' ? p.ret > rt : p.verdict === 'AVOID' ? p.ret < 0 : null;
      if (p.verdict === 'UP' || p.verdict === 'DOWN') fresh.push(p);
      n++;
    }
  }
  // 📏 직원 방향(UP/DOWN)은 시장 흐름을 빼고 채점: 같은 회의 후보 평균보다 더 올랐나(ex). 후보가 3개 미만이면 그냥 수익률
  const mean = {};
  const gk = p => `${p.at}|${p.horizonH}`; // 같은 회의 · 같은 채점 시점끼리만 (20분 채점과 1시간 채점을 섞지 않음)
  for (const g of new Set(fresh.map(gk))) {
    const byMk = {};
    for (const q of ps) if (gk(q) === g && q.ret != null && !q.expired && !(q.market in byMk)) byMk[q.market] = q.ret;
    const r = Object.values(byMk);
    mean[g] = r.length >= SCORE5.minMk ? r.reduce((s, v) => s + v, 0) / r.length : null;
  }
  for (const p of fresh) {
    const m = mean[gk(p)], ex = m == null ? p.ret : +(p.ret - m).toFixed(2);
    if (m != null) p.ex = ex;
    p.hit = p.verdict === 'UP' ? (ex > 0.2 ? true : ex < -0.2 ? false : null) : (ex < -0.2 ? true : ex > 0.2 ? false : null);
  }
  saveScored(ps);
  return n;
}
// 💾 채점한 예측 저장: 봉을 받는 동안(await) 회의가 새 예측(점수판 TEAM 등)을 남겼을 수 있음 → 지금 목록을 다시 읽어
//  채점한 줄만 (같은 출처·코인·시각·채점 시점) 바꿔 끼움. 그사이 새로 생긴 줄은 그대로, 그사이 개수 한도로 빠진 줄은 다시 안 넣음
const predKey = p => `${p.src}|${p.market}|${p.at}|${p.horizonH}`;
function saveScored(ps) {
  const mine = new Map();
  for (const p of ps) { const k = predKey(p); if (!mine.has(k)) mine.set(k, []); mine.get(k).push(p); }
  save('preds', preds().map(p => mine.get(predKey(p))?.shift() ?? p));
}
export const SCORE5 = { maxH: 2, minMk: 3 };

// 직원 성적표: 애널리스트가 준 방향(오른다/내린다)이 4시간 뒤 맞았는지. 최근 40건 기준.
export const ANALYSTS = ['NOVA', 'TARO', 'DIANA', 'LEVI', 'VIBE', 'TAPE', 'TARO_CODE']; // TARO_CODE: 민재 코드 점수 그림자 (점수판엔 안 들어감, 적중률 비교용)
// 📡 매도 회의 채점. 예전(포지션 id 없는 회의): 결정 20분 뒤 가격으로 판 결정은 그 뒤 떨어졌으면, 들고 간 결정은 올랐으면 잘함
//  pid 있는 회의는 실제 경로로 (20분 뒤 가격은 손절·추적으로 이미 끝난 뒤 값이라 결정을 못 잼). rp = 들고 간 쪽 − 회의 가격에 판 쪽 (%)
//  · 들고 간 결정(그대로·손절선 올림·더 들고 가기·5분 더 보기): 그 포지션이 실제로 판 값(뒤의 손절·추적까지, 나눠 팔았으면 양으로 평균) vs 회의 가격에 팔았다면 (체결 밀림 뺌)
//  · 판 결정(전부·절반): 회의 가격 vs 안 팔고 규칙대로 들고 갔다면 (같은 1분봉으로 backtest.simTrade 재시뮬, 회의 때 손절선·추적·보유 분부터)
//  판 결정은 rp < 0, 들고 간 결정은 rp ≥ 0 이면 잘함. 코드가 막거나 바꾼 회의는 원래 뜻(want)으로 셈. 실제 경로를 못 구하면(기록 없음·봉 지남) 20분 뒤 가격으로
//  🔬 코드가 AI 없이 정한 행(code)은 채점·성적에서 뺌
export const SELL_SCORE_MIN = 20;
export const SELL_RP = { waitH: 24, simH: 3 }; // 실제 경로를 기다리는 최대 시간: 들고 간 결정(거래 기록) · 판 결정(1분봉 200개 안)
const SELL_ACTS = new Set(['sell', 'half']);
const RAN_ACTS = new Set(['run', 'more']);
const soldWant = m => SELL_ACTS.has(m.want || m.act); // 원래 뜻 (코드가 막았거나 바꿨어도)
const meetVal = m => Number.isFinite(m.rp) ? m.rp : m.ret20;
export const sellMeets = () => load('sellmeets', []);
// 들고 간 결정 뒤 그 포지션이 실제로 판 값 (거래 기록 outs: 나눠 판 [ms, 값, 양], 없으면 마지막 매도 값)
export function keptExit(t, T) {
  const fs = (t?.outs || [[Date.parse(t?.at), t?.exit, 1]]).filter(f => f[0] > T && f[1] > 0 && f[2] > 0);
  const q = fs.reduce((s, f) => s + f[2], 0);
  return q > 0 ? fs.reduce((s, f) => s + f[1] * f[2], 0) / q : null;
}
// 판 결정의 '안 팔았다면': 회의 뒤 첫 1분봉부터 규칙대로. 돌려줌: 결과 | undefined(아직 봉이 모자람) | null(회의 때 봉이 이미 없음)
export function soldAlt(bars, alt, T) {
  const start = Math.ceil(T / 60e3) * 60e3;
  if (!bars?.length || Date.parse(String(bars[0].t).slice(0, 19) + '+09:00') > start) return null;
  const r = simTrade(bars, alt.e, start, { stopPct: alt.sp, targetPct: alt.tp, rtPct: alt.rt || 0, beR: alt.beR ?? 1, ...(alt.bl > 0 ? { beLvl: alt.bl } : {}), maxMin: alt.mx, from: { ...alt.from, age: (alt.from?.age || 0) + (start - T) / 60e3 } });
  return r && !r.cut ? r : undefined;
}
export async function scoreSellMeets(api, now = Date.now(), cfg = {}) {
  const ms = sellMeets();
  const need20 = m => m.ret20 == null && !m.expired, needRp = m => !!m.pid && m.rp === undefined;
  const due = ms.filter(m => !m.code && (need20(m) || needRp(m)) && now - Date.parse(m.at) >= SELL_SCORE_MIN * 60e3);
  if (!due.length) return 0;
  const slip = (cfg.slippagePct || 0) / 100, raw = {}, byPid = {};
  for (const t of trades()) if (t.pid && !t.gone) byPid[t.pid] = t; // 🧹 '수동 정리'(계좌에 이미 없음)는 실제 판 값을 몰라 채점에 안 씀
  const candles = mk => (raw[mk] ??= Promise.resolve().then(() => api.candles(mk, 1, 200)).then(cs => cs || [], () => null)); // 코인마다 한 번만 받음 (못 받으면 다음에)
  const bars = async mk => (await candles(mk))?.map(k => ({ t: String(k.candle_date_time_kst).replace(' ', 'T'), open: +k.opening_price, high: +k.high_price, low: +k.low_price, close: +k.trade_price })).sort((a, b) => a.t < b.t ? -1 : 1);
  let n = 0;
  for (const m of due) {
    const T = Date.parse(m.at), t = T + SELL_SCORE_MIN * 60e3;
    if (need20(m)) {
      if (now - t > 3 * 3600e3) m.expired = true; // 1분봉 200개 밖
      else {
        const cs = await candles(m.market);
        const k = cs?.find(c => kstDate(c.candle_date_time_kst).getTime() <= t && kstDate(c.candle_date_time_kst).getTime() > t - 60e3);
        if (k && m.px > 0) m.ret20 = +((+k.trade_price / m.px - 1) * 100).toFixed(2);
      }
    }
    if (needRp(m)) {
      let rp; // undefined = 아직 모름
      if (m.act === 'gone' || !(m.px > 0)) rp = null; // 회의 중 이미 정리됨: 결정이 한 일이 없음
      else if (!SELL_ACTS.has(m.act)) {
        const x = byPid[m.pid] ? keptExit(byPid[m.pid], T) : undefined;
        if (x > 0) rp = +((x / (m.px * (1 - slip)) - 1) * 100).toFixed(2);
        else if (x === null || now - T > SELL_RP.waitH * 3600e3) rp = null;
      } else if (!m.alt || now - T > SELL_RP.simH * 3600e3) rp = null;
      else {
        const r = soldAlt(await bars(m.market), m.alt, T);
        if (r) { rp = +((r.px / m.px - 1) * 100).toFixed(2); m.altWhy = r.why; } else if (r === null && (await candles(m.market))) rp = null;
      }
      if (rp !== undefined) m.rp = rp;
    }
    if (m.good != null || (m.pid && (m.rp === undefined || m.act === 'gone'))) continue; // 실제 경로를 기다리는 중 · 회의 중 정리된 건 안 셈
    const v = meetVal(m);
    if (v == null) continue;
    m.good = m.pid ? (soldWant(m) ? v < 0 : v >= 0) : SELL_ACTS.has(m.act) ? v < 0 : v >= 0; // 판 뒤 떨어졌으면 / 들고 간 뒤 올랐으면 (pid 없는 예전 회의는 예전 규칙)
    n++;
  }
  save('sellmeets', ms);
  return n;
}
// 성적: 판 결정 · 들고 간 결정은 원래 뜻으로 나눔 (🧷 약한 신호 팔기 막기 · 🏃 더 들고 가기 막기가 켜져도 막힌 결정이 계속 채점돼 풀릴 수 있게)
export function sellMeetStats(list = sellMeets()) {
  const rows = list.filter(m => !m.code), done = rows.filter(m => m.good != null && meetVal(m) != null);
  const ok = m => soldWant(m) ? meetVal(m) < 0 : meetVal(m) >= 0;
  const side = (f, g = ok) => { const x = done.filter(f); return { n: x.length, good: x.length ? Math.round(x.filter(g).length / x.length * 100) : null, avg: x.length ? +(x.reduce((s, m) => s + meetVal(m), 0) / x.length).toFixed(2) : null }; };
  // 🏃 더 들고 가기(목표가 넘어 계속·20분 점검 뒤 5분 더)를 고른 회의: 코드가 팔기로 바꿨어도 '원래 뜻'으로 셈 (들고 간 쪽이 회의 가격 이상이면 잘한 것)
  return { n: rows.length, scored: done.length, real: done.filter(m => Number.isFinite(m.rp)).length, all: side(() => true), sold: side(soldWant), kept: side(m => !soldWant(m)), ran: side(m => RAN_ACTS.has(m.want || m.act), m => meetVal(m) >= 0) };
}
// 🔁 매도 회의를 안 열고 넘긴 횟수 (AI 0원): rep 같은 약한 신호 반복 · code 손실 중 부검 규칙이라 코드가 그대로 둠
export const sellSkips = () => load('sellSkip', { rep: 0, code: 0 });
export function bumpSellSkip(k) { const s = sellSkips(); s[k] = (s[k] || 0) + 1; s.since ||= new Date().toISOString(); save('sellSkip', s); }

export const MUTE = { win: 60 }; // 성적표 적중률 범위 (levels() 와 같음). 적중 낮다고 빼는 기능은 없앰
// ⏱ v228.92 y 'x30' (⚖️ 무게 합계 유지와 같은 스위치 · ⚡스캘핑): 직원 방향(UP/DOWN) 적중을 같은 회의·코인 점수판 줄의 30분 수익(x30, 비용 뺌)으로
//  같은 회의 후보 평균 빼고(ex) ±0.2 (예전 ret 채점과 같은 모양) · x30 이 없는 줄은 예전 적중(hit) 그대로 · 기록(ret·hit)은 안 바꿈
export function x30Hits(list = preds()) {
  const g = new Map();
  for (const p of list) if (p?.src === 'TEAM' && !p.ai0 && Number.isFinite(p.x30)) { if (!g.has(p.at)) g.set(p.at, new Map()); g.get(p.at).set(p.market, p.x30); }
  const ex = new Map();
  for (const [at, mk] of g) { const v = [...mk.values()], m = v.length >= SCORE5.minMk ? v.reduce((s, x) => s + x, 0) / v.length : 0; for (const [k, x] of mk) ex.set(`${at}|${k}`, +(x - m).toFixed(3)); }
  return ex;
}
const hitX = (p, ex) => { if (!ex || (p.verdict !== 'UP' && p.verdict !== 'DOWN')) return p.hit; const e = ex.get(`${p.at}|${p.market}`); if (e == null) return p.hit; return p.verdict === 'UP' ? (e > 0.2 ? true : e < -0.2 ? false : null) : (e < -0.2 ? true : e > 0.2 ? false : null); };
export function agentStats(list = preds(), carry = load('weightCarry', null), y = 'hit') {
  const out = {}, ex = y === 'x30' ? x30Hits(list) : null;
  if (ex) list = list.map(p => (p.verdict === 'UP' || p.verdict === 'DOWN') && ANALYSTS.includes(p.src) && !p.expired ? { ...p, hit: hitX(p, ex) } : p);
  for (const a of ANALYSTS) {
    const ps = list.filter(p => p.src === a && p.hit != null && !p.expired).slice(-40);
    const hits = ps.filter(p => p.hit).length;
    const hit = ps.length ? Math.round(hits / ps.length * 100) : null;
    // 적중이 낮아도 의견은 빼지 않음 (가중치 최소 ×0.5). muteHit 은 성적표 표시용 (최근 MUTE.win 건)
    const pm = list.filter(p => p.src === a && p.hit != null && !p.expired).slice(-MUTE.win);
    const muteHit = pm.length ? Math.round(pm.filter(p => p.hit).length / pm.length * 100) : null;
    // 🧹 기록 초기화 뒤 새 기록이 8건 쌓이기 전에는 초기화 직전 가중치를 그대로 씀 (회의 점수가 갑자기 바뀌지 않게)
    const w = ps.length >= 8 ? +Math.min(1.5, Math.max(0.5, hit / 55)).toFixed(2) : (carry && a in carry ? Math.max(0.5, carry[a]) : 1);
    const edge = ps.length ? +(ps.reduce((s, p) => s + (p.verdict === 'UP' ? (p.ex ?? p.ret) : -(p.ex ?? p.ret)), 0) / ps.length).toFixed(2) : null;
    const side = v => { const x = ps.filter(p => p.verdict === v); return { n: x.length, hit: x.length ? Math.round(x.filter(p => p.hit).length / x.length * 100) : null }; };
    out[a] = { n: ps.length, hit, w, edge, up: side('UP'), down: side('DOWN'), muteHit, muteN: pm.length };
  }
  return out;
}
// 🧹 AI 비용 · 직원 비용 · 직원 적중률 기록만 초기화 (매매 기록 · 교훈 · 수칙 · 점수 기준 보정 · 설정 · 오늘 AI 예산 계산은 그대로)
//  지우는 것: 직원별 AI 비용(aicost) · 캐시 통계(aicache) · 분석가·도현·승우 예측 채점(preds 중 그 직원 것)
//  남기는 것: 팀 점수판 예측(TEAM: 매수 기준 자동 보정에 씀) · 시완 기록 · 오늘 AI 사용액(하루 예산 30,000원 지키는 값)
export const RESET_SRCS = [...ANALYSTS, 'ZEN', 'ACE'];
// 🧹 v228.33 대표님 '직원 AI 비용만 초기화': 직원별 AI 비용·캐시 통계만 (적중률·가중치·존버 비교·오늘 AI 예산은 그대로)
export function resetCostLog(now = Date.now()) { save('aicost', {}); save('aicache', {}); save('costReset', new Date(now).toISOString()); return { ok: true }; }
export function resetStatsLog(now = Date.now()) {
  const carry = Object.fromEntries(Object.entries(agentStats()).map(([a, x]) => [a, x.w]));
  const before = preds(), kept = before.filter(p => !RESET_SRCS.includes(p.src));
  save('weightCarry', carry);
  save('preds', kept);
  save('aicost', {}); save('aicache', {});
  save('statsReset', new Date(now).toISOString());
  save('hodl', null); // 📊 존버 비교도 지금부터 다시
  return { preds: before.length - kept.length, carry };
}
// 직원 개인 교훈 (은퇴 안 한 것 중 가장 최근 3개). '반복 확인'은 그 직원 메모끼리 같은 결과·상황 태그가 겹친 게 3개 이상일 때만
export function agentLessons(agent) {
  const all = lessons().filter(l => l.agent === agent);
  return alive(all, lessonScores(), tradeAvg()).slice(-3).map(l => ({ ...l, support: lessonSupport(l, all) }));
}

export function stats(mode) {
  const ts = trades().filter(t => t.mode === mode);
  const wins = ts.filter(t => t.pnl > 0), loss = ts.filter(t => t.pnl <= 0);
  const gw = wins.reduce((s, t) => s + t.pnl, 0), gl = -loss.reduce((s, t) => s + t.pnl, 0);
  let eq = 0, peak = 0, mdd = 0;
  for (const t of ts) { eq += t.pnl; peak = Math.max(peak, eq); mdd = Math.min(mdd, eq - peak); }
  const ps = preds().filter(p => p.ret != null && !p.expired && p.src !== 'SIM' && !['UP', 'DOWN', 'FLAT'].includes(p.verdict));
  const avg = a => a.length ? +(a.reduce((s, p) => s + p.ret, 0) / a.length).toFixed(2) : null;
  const buys = ps.filter(p => p.verdict === 'BUY'), avoid = ps.filter(p => p.verdict === 'AVOID');
  const bucket = (lo, hi) => { const b = buys.filter(p => !p.noCal && p.conf >= lo && p.conf < hi); return { n: b.length, hit: b.length ? Math.round(b.filter(p => p.hit).length / b.length * 100) : null }; };
  return {
    n: ts.length, winRate: ts.length ? Math.round(wins.length / ts.length * 100) : null,
    pnl: Math.round(gw - gl), pf: gl ? +(gw / gl).toFixed(2) : (gw ? Infinity : null), mdd: Math.round(mdd),
    preds: ps.length, avgAll: avg(ps), avgBuy: avg(buys), avgAvoid: avg(avoid),
    calib: { low: bucket(0, 65), mid: bucket(65, 80), high: bucket(80, 101) },
  };
}

// 📏 실제 미끄러짐: 실전 주문의 체결 평균가 vs 주문 직전 시세 (불리한 쪽이 +). 최근 60건 보관
export const SLIP = { min: 5, recent: 20, keep: 60, cap: 1 };
export const slips = () => load('slips', []);
// 손절류 매도는 급락 중 '손절선 가격' 대비라 감시 간격 동안 떨어진 만큼까지 섞여 커짐 → 기록·카드엔 남기되 평소 비용 학습엔 안 씀.
//  예전 매도 기록(why 없음)도 손절인지 몰라 학습에서 뺌 (이게 섞여 왕복 비용이 0.6%대로 부풀었던 문제)
const STOP_WHY = new Set(['stop', 'trailstop', 'scalpmax', 'cutoff', 'scoutavoid']);
const learnable = x => x.side === 'buy' || (x.why && !STOP_WHY.has(x.why));
export function recordSlip(market, side, ref, avg, now = Date.now(), why) {
  if (!(ref > 0 && avg > 0)) return null;
  const pct = +((side === 'buy' ? avg / ref - 1 : 1 - avg / ref) * 100).toFixed(3);
  save('slips', [...slips(), { market, side, pct, at: now, ...(side === 'sell' && why ? { why } : {}) }].slice(-SLIP.keep));
  return pct;
}
const avgSlip = xs => xs.reduce((s, x) => s + Math.max(0, x.pct), 0) / xs.length; // 유리하게 체결된 건 0으로 (보수적)
// 배운 미끄러짐(%, 한쪽): 실전만. 이 코인 5건 이상이면 그 평균, 아니면 전체 5건 이상 평균. 기록이 모자라면 null (설정값을 씀)
// 📏 v228.41 실제 미끄러짐(slipreal · 전체 5건부터 · ⚙ slipAuto)은 여기선 안 섞음 → roundTrip·slipPct 에서만 '더 큰 쪽' (호가 차이 더하기가 빠지지 않게)
export function slipLearned(cfg, market) { return slipLearned0(cfg, market); }
const slipReal = (cfg, market) => { let a = null; try { a = slipFor(cfg, market); } catch { a = null; } const b = slipIa(cfg, market); if (b != null) a = Math.max(Number.isFinite(a) ? a : 0, b, Number.isFinite(+cfg?.slippagePct) ? +cfg.slippagePct : 0); return Number.isFinite(a) ? a : null; };
// 📏 v228.82 B1 이안: 이 코인 최근 14일 실전 체결 10건↑ 평균 (⚙ labIa 끄면 안 씀 · 설정값보다 낮게는 안 함 · 0.6% 위로 안 감) → 위 '더 큰 쪽'에만 들어감 (비용은 올라가기만)
const slipIa = (cfg, market) => { if (cfg?.labIa === 'off') return null; try { const v = iaSlip(market); return Number.isFinite(v) ? v : null; } catch { return null; } };
function slipLearned0(cfg, market) {
  if (cfg.slipLearn === false) return null;
  { const m = slipModel(cfg, market); if (m.n > 0) return m.v; } // 🔬 v200 체결 기록(fills)이 있으면 튼튼한 평균 → 설정값 쪽으로 당김 (코인별 10건부터 · 모든 모드)
  if (cfg.mode !== 'live') return null;
  const xs = slips().filter(learnable), mine = xs.filter(x => x.market === market).slice(-SLIP.recent);
  const v = mine.length >= SLIP.min ? avgSlip(mine) : xs.length >= SLIP.min ? avgSlip(xs.slice(-SLIP.recent)) : null;
  return v == null ? null : +Math.min(SLIP.cap, Math.max(cfg.slippagePct, v)).toFixed(3);
}
export const slipPct = (cfg, market) => { const v = slipLearned(cfg, market) ?? cfg.slippagePct, a = slipReal(cfg, market); return a == null ? v : +Math.max(v, a).toFixed(3); };
// 왕복 비용(%): 수수료 + 체결 밀림. 배운 미끄러짐은 "직전 체결가 대비 실제 체결가"라 호가 차이가 이미 들어 있으므로
// 호가 차이와 더하지 않고 둘 중 큰 쪽만 (예전엔 둘 다 더해 비용을 두 번 셌음). 기록이 없으면 설정 미끄러짐 + 호가 차이
export function roundTrip(cfg, market, spreadPct = 0) {
  const sp = Math.max(0, spreadPct || 0), l = slipLearned(cfg, market), a = slipReal(cfg, market) ?? 0; // 📏 v228.41 실제 미끄러짐은 큰 쪽만 (예전 식 그대로 · 비용은 올라가기만)
  return +(cfg.feePct * 2 + (l == null ? Math.max(cfg.slippagePct, a) * 2 + sp : Math.max(Math.max(l, a) * 2, sp))).toFixed(3);
}
export function slipStats() {
  const xs = slips(), by = {};
  for (const x of xs) (by[x.market] ||= []).push(x);
  const row = a => ({ n: a.length, avg: +(a.reduce((s, x) => s + x.pct, 0) / a.length).toFixed(3), worst: +Math.max(...a.map(x => x.pct)).toFixed(3) });
  return { all: xs.length ? row(xs) : null, buy: xs.some(x => x.side === 'buy') ? row(xs.filter(x => x.side === 'buy')) : null, sell: xs.some(x => x.side === 'sell') ? row(xs.filter(x => x.side === 'sell')) : null,
    coins: Object.entries(by).map(([m, a]) => ({ m, ...row(a) })).sort((a, b) => b.n - a.n).slice(0, 6) };
}

// 🚪 매도 이유별 성적: 몇 번, 승률, 평균 수익률(수수료 포함), 합계
//  🛟 본전으로 올린 손절선에서 판 거래(be:1)는 '손절'과 따로 'bestop'(본전 손절) 줄
export function exitStats(mode, list = trades()) {
  const ts = list.filter(t => t.mode === mode), by = {};
  for (const t of ts) (by[t.why === 'stop' && t.be ? 'bestop' : t.why] ||= []).push(t);
  return Object.entries(by).map(([why, a]) => ({ why, n: a.length, win: Math.round(a.filter(t => t.pnl > 0).length / a.length * 100),
    avg: +(a.reduce((s, t) => s + (t.pct || 0), 0) / a.length).toFixed(2), pnl: Math.round(a.reduce((s, t) => s + t.pnl, 0)), hold: Math.round(a.reduce((s, t) => s + (t.holdMin || 0), 0) / a.length) }))
    .sort((a, b) => b.n - a.n);
}

// 📏 측정 (판단엔 안 씀): 살 때 호가 차이 · 회의 가격 → 체결가 차이. ob: 지정가 걸 때 읽은 1호가 {bid, ask}
//  (없으면 회의 때 본 호가 차이 spM). planPx: 회의가 본 가격. stopPct: 처음 손절 폭(%)
export function fillMeas({ planPx, spM, ob, avg, stopPct }) {
  const m = {}, ok = ob?.bid > 0 && ob.ask >= ob.bid;
  const sp = ok ? (ob.ask - ob.bid) / ob.bid * 100 : Number.isFinite(spM) && spM >= 0 ? spM : null;
  if (ok) { m.mid = (ob.ask + ob.bid) / 2; if (avg > 0) m.slipMid = +((avg / m.mid - 1) * 100).toFixed(3); }
  if (sp != null) { m.sp = +sp.toFixed(3); if (stopPct > 0) m.spR = +(sp / stopPct).toFixed(2); }
  if (planPx > 0 && avg > 0) { m.planPx = planPx; m.drift = +((avg / planPx - 1) * 100).toFixed(2); }
  if (Object.keys(m).length && barLive()) m.brl = 1; // 📉 v228.98 낮춘 기준(0.75·1.25·1.75)일 때 산 거래 (meas → 보유 → 거래 brl:1 · bl 은 BE+ 선이라 다른 이름 · 자동 복귀 판정)
  return Object.keys(m).length ? m : null;
}
// 📏 측정 카드: 새 기록(호가 차이 · 회의→체결 차이 · 빠른 감시 최고가)이 있는 거래가 minN건 넘으면 보여 줌
//  호가 차이 ÷ 손절 폭 · 회의→체결 차이 ÷ 손절 폭(🔬 눌림 매수는 일부러 아래서 사서 뺌) 구간별 평균 수익률(수수료 포함),
//  추적 손절 · 더 들고 가기 매도의 반납(최고가 − 판 값, 산 값 대비 %): 빠른 감시 최고가 기준 vs 5초 점검 최고가 기준
//  🚨 손절류 매도(실전): 신호 → 체결 초(lagS) · 손절선보다 아래서 팔린 %(overStop) — slowS초 넘게 걸린 건수
export const MEAS = { minN: 10, last: 300, spCut: [0.1, 0.25], driftCut: 0.3, slowS: 30 };
export function measureStats(mode, list = trades()) {
  const fin = Number.isFinite, ts = list.filter(t => t.mode === mode && fin(t.pct) && (fin(t.spR) || fin(t.drift) || fin(t.wsPk))).slice(-MEAS.last);
  const g = (xs, f = t => t.pct) => ({ n: xs.length, avg: xs.length ? +(xs.reduce((s, t) => s + f(t), 0) / xs.length).toFixed(2) : null });
  const [a, b] = MEAS.spCut, c = MEAS.driftCut, sp = ts.filter(t => fin(t.spR));
  const dr = ts.filter(t => fin(t.drift) && t.stopPct0 > 0 && !t.px0), dR = t => t.drift / t.stopPct0;
  const tr = ts.filter(t => (t.why === 'trailstop' || t.restWhy === 'trailstop' || t.ran) && fin(t.wsPk) && fin(t.maxPct) && t.entry > 0 && t.exit > 0), ex = t => (t.exit / t.entry - 1) * 100;
  const so = list.filter(t => t.mode === mode && (fin(t.lagS) || fin(t.overStop))).slice(-MEAS.last), lg = so.filter(t => fin(t.lagS)), ov = so.filter(t => fin(t.overStop));
  const stops = { n: so.length, lag: g(lg, t => t.lagS).avg, lagMax: lg.length ? Math.max(...lg.map(t => t.lagS)) : null, slow: lg.filter(t => t.lagS >= MEAS.slowS).length, over: g(ov, t => t.overStop).avg, overMax: ov.length ? Math.max(...ov.map(t => t.overStop)) : null };
  return { n: ts.length, show: ts.length >= MEAS.minN, stops,
    sp: [g(sp.filter(t => t.spR < a)), g(sp.filter(t => t.spR >= a && t.spR <= b)), g(sp.filter(t => t.spR > b))],
    drift: [g(dr.filter(t => dR(t) <= -c)), g(dr.filter(t => Math.abs(dR(t)) < c)), g(dr.filter(t => dR(t) >= c))],
    give: { n: tr.length, ws: g(tr, t => Math.max(t.wsPk, t.maxPct) - ex(t)).avg, tick: g(tr, t => t.maxPct - ex(t)).avg } };
}

// 🛟 BE+ 정직한 본전선: 지금 모드의 최근 30번 손절류 매도(손절·추적 손절)가 손절선보다 아래서 팔린 %(overStop) 중앙값
//  10건 미만이면 예전 선(왕복 비용 roundTripPct). 아니면 수수료 2번 + 밀린 만큼(음수면 0) + 0.03 → 왕복 비용 ~ 0.6% 안
export const BEPLUS = { last: 30, minN: 10, pad: 0.03, max: 0.6 };
const STOP_W = new Set(['stop', 'trailstop']);
export function stopOver(cfg, list = trades()) {
  const xs = list.filter(t => t.mode === cfg.mode && Number.isFinite(t.overStop) && (STOP_W.has(t.why) || STOP_W.has(t.restWhy))).slice(-BEPLUS.last).map(t => t.overStop).sort((a, b) => a - b), n = xs.length;
  return { n, med: n ? +((xs[(n - 1) >> 1] + xs[n >> 1]) / 2).toFixed(3) : null };
}
export function beLevel(cfg, list = trades(), o = stopOver(cfg, list)) {
  const rt = (cfg.feePct + cfg.slippagePct) * 2;
  if (o.n < BEPLUS.minN) return rt;
  return Math.min(BEPLUS.max, Math.max(rt, +(2 * cfg.feePct + Math.max(0, o.med) + BEPLUS.pad).toFixed(3)));
}
// 재시뮬(backtest.simTrade p.ov)에 넣을 값: 설정 미끄러짐(이미 비용에 있음)보다 더 밀린 만큼. 10건 미만이면 0 (예전 그대로)
export const stopOvX = (cfg, list = trades(), o = stopOver(cfg, list)) => o.n >= BEPLUS.minN ? +Math.max(0, o.med - cfg.slippagePct).toFixed(3) : 0;

// 🎯 확신 기준 보정: 이 모드 거래가 30건 넘으면 실제 결과로 기준을 ±5씩 (55~85 안에서)
//  - 기준 바로 위 구간(기준~+10)이 10건 이상인데 평균 손해 → +5 (그 위 구간도 손해면 +10)
//  - 맛보기 구간(기준 아래)이 10건 이상 평균 +0.1% 넘고 기준 위 구간도 이익 → -5
//  - 코드가 기준값으로 채운 확신(noCal: ⏱ 타이밍 맛보기 · 확신이 모자라 기준으로 채운 결재 끝난 작전)은 승우 확신이 아니라 뺌
export const CALIB = { minTrades: 30, minBucket: 10, step: 5, lo: 55, hi: 85, probeGood: 0.1 };
export function confCalib(cfg) {
  const base = cfg.minConfidence;
  const ts = trades().filter(t => t.mode === cfg.mode && Number.isFinite(t.conf) && !t.noCal);
  const pick = (lo, hi) => { const a = ts.filter(t => t.conf >= lo && t.conf < hi); return { n: a.length, avg: a.length ? +(a.reduce((s, t) => s + (t.pct || 0), 0) / a.length).toFixed(2) : null }; };
  const b = { probe: pick(0, base), mid: pick(base, base + 10), high: pick(base + 10, 101) };
  let adj = 0, why = '';
  if (cfg.confCalib === false) why = '꺼짐';
  else if (ts.length < CALIB.minTrades) why = `거래 ${ts.length}/${CALIB.minTrades}건 (쌓이면 보정)`;
  else if (b.mid.n >= CALIB.minBucket && b.mid.avg < 0) {
    adj = CALIB.step * (b.high.n >= CALIB.minBucket && b.high.avg < 0 ? 2 : 1);
    why = `확신 ${base}~${base + 9} 거래 평균 ${b.mid.avg}% (${b.mid.n}건) → 기준 올림`;
  } else if (b.probe.n >= CALIB.minBucket && b.probe.avg > CALIB.probeGood && (b.mid.avg ?? 0) > 0) {
    adj = -CALIB.step; why = `기준 아래 맛보기 거래 평균 +${b.probe.avg}% (${b.probe.n}건) → 기준 내림`;
  } else why = '지금 기준 유지';
  const need = Math.min(CALIB.hi, Math.max(Math.min(base, CALIB.lo), base + adj));
  return { need, base, adj: need - base, why, n: ts.length, buckets: b };
}

// ⚖ 도현(ZEN) 판정 채점: 매수·관망·회피라고 한 코인이 채점 시점(스캘핑 1시간, 그 외 4시간)에 실제로 얼마나 움직였나.
//  같은 시각 회의에 오른 후보 전체(TEAM)와 비교. 회피한 코인이 후보 평균보다 덜 올라야 회피가 맞은 것.
//  missed = 회피·관망했는데 왕복 비용보다 크게 오른 비율 (놓친 기회)
// ✋ 도현 거절이 맞았나: 관망·회피한 코인이 채점 시점에 비용(왕복)만큼도 못 올랐으면 맞음
//  관망·회피는 성격이 달라(회피는 잘 맞아도 관망은 틀릴 수 있음) 따로 판단. 각각 warnN건부터 경고
export const ZEN_NO = { last: 60, minN: 10, warnN: 20, warnRight: 60 };
export function zenNoStats(cfg, list = preds()) {
  const rt = (cfg.feePct + cfg.slippagePct) * 2;
  const done = list.filter(p => p.src === 'ZEN' && p.ret != null && !p.expired);
  const one = z => { const miss = z.filter(p => p.ret > rt); return { n: z.length, right: z.length ? Math.round((z.length - miss.length) / z.length * 100) : null, missN: miss.length,
    missAvg: miss.length ? +(miss.reduce((s, p) => s + p.ret, 0) / miss.length).toFixed(2) : null }; };
  const out = { ...one(done.filter(p => p.verdict !== 'BUY').slice(-ZEN_NO.last)), rt: +rt.toFixed(2),
    HOLD: one(done.filter(p => p.verdict === 'HOLD').slice(-ZEN_NO.last)), AVOID: one(done.filter(p => p.verdict === 'AVOID').slice(-ZEN_NO.last)) };
  out.warn = ['HOLD', 'AVOID'].filter(v => out[v].n >= ZEN_NO.warnN && out[v].right < ZEN_NO.warnRight);
  return out;
}
// ✋ 관망 이유별 성적: 도현이 관망하며 댄 이유(risk_codes)마다 그 뒤 결과. 한 이유가 minN건 넘게 쌓였는데
//  절반 넘게(upMax%) 비용보다 올랐고 평균도 비용 위면 → 그 이유로는 관망 못 함 (block).
//  막은 뒤 그 이유 때문에 매수로 바뀐 판정(zb)이 revertN건 넘게 쌓였는데 평균이 마이너스면 → 다시 풀어 줌
//  🎯 ⚙ zenXr 켬(기본): 1시간 뒤 가격(ret)이 아니라 같은 회의 점수판(TEAM)의 '규칙대로 팔았으면'(xr: 손절·목표·20분 점검·60분, 비용 뺌)으로 판단.
//   xr 이 없는 관망은 뺌 (ret 으로 대신 안 함). 막기 = xr 채점 15건 넘게 · 절반 넘게 xr > 0 · 평균 xr > 0 · t ≥ 1.5
//   풀기 = 막은 판정(zb)들의 평균 xr < 0 (10건) 또는 막아서 산 실제 거래(trade.zb) 평균 < 0 (10건). ret 은 표에 보여 주기만
//   같은 코인을 60분 안 간격으로 거듭 관망한 줄(재회의·다시 훑기)은 xr 창이 겹쳐 결과가 같이 움직임 → 한 묶음(평균 xr)으로 셈 (건수·비율·평균·t 모두)
export const ZEN_WHY = { minN: 15, upMax: 50, revertN: 10, last: 200, tMin: 1.5, epMin: 60 };
// 같은 코인 · 바로 앞 줄과 min 분 안 → 한 묶음 평균 (이어지면 계속 같은 묶음). rows: [{ at, market, x }]
export function episodes(rows, min = ZEN_WHY.epMin) {
  const open = {}, out = [];
  for (const r of [...rows].sort((a, b) => Date.parse(a.at) - Date.parse(b.at))) {
    const t = Date.parse(r.at), c = open[r.market];
    if (c && t - c.t < min * 60e3) { c.xs.push(r.x); c.t = t; } else out.push(open[r.market] = { t, xs: [r.x] });
  }
  return out.map(c => c.xs.reduce((s, x) => s + x, 0) / c.xs.length);
}
const tOne = a => { const n = a.length; if (n < 2) return null; const m = a.reduce((s, v) => s + v, 0) / n, v = a.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1); const se = Math.sqrt(v / n); return se > 1e-9 ? +Math.max(-99, Math.min(99, m / se)).toFixed(2) : m > 1e-9 ? 99 : m < -1e-9 ? -99 : 0; };
export function zenWhy(cfg, list = preds(), ts = null) {
  const rt = (cfg.feePct + cfg.slippagePct) * 2;
  const z = list.filter(p => p.src === 'ZEN' && p.ret != null && !p.expired).slice(-ZEN_WHY.last);
  const avg = a => a.length ? +(a.reduce((s, p) => s + p.ret, 0) / a.length).toFixed(2) : null;
  const rows = {};
  for (const p of z.filter(p => p.verdict === 'HOLD')) for (const k of p.codes || []) (rows[k] ||= []).push(p);
  const noCode = z.filter(p => p.verdict === 'HOLD' && !p.codes).length;
  if (cfg.zenXr === false) {
    const out = Object.entries(rows).map(([k, a]) => {
      const after = z.filter(p => p.zb?.includes(k)), up = Math.round(a.filter(p => p.ret > rt).length / a.length * 100);
      const bad = a.length >= ZEN_WHY.minN && up > ZEN_WHY.upMax && avg(a) > rt;
      const back = after.length >= ZEN_WHY.revertN && avg(after) < 0;
      return { k, n: a.length, avg: avg(a), up, after: after.length, afterAvg: avg(after), block: bad && !back };
    }).sort((a, b) => b.n - a.n);
    return { rows: out, block: out.filter(r => r.block).map(r => r.k), noCode, rt: +rt.toFixed(2) };
  }
  // 🎯 xr: 같은 회의(at)·같은 코인 점수판 줄의 '규칙대로 팔았으면'
  const key = p => `${p.at}|${p.market}`, xm = new Map();
  for (const p of list) if (p.src === 'TEAM' && Number.isFinite(p.xr)) xm.set(key(p), p.xr);
  const zx = list.filter(p => p.src === 'ZEN' && !p.expired && xm.has(key(p))).slice(-ZEN_WHY.last).map(p => ({ p, x: xm.get(key(p)) }));
  const xs = a => episodes(a.map(r => ({ at: r.p.at, market: r.p.market, x: r.x }))), mean = v => v.length ? v.reduce((s, x) => s + x, 0) / v.length : null, r3 = v => v == null ? null : +v.toFixed(3);
  const rx = {};
  for (const r of zx.filter(r => r.p.verdict === 'HOLD')) for (const k of r.p.codes || []) (rx[k] ||= []).push(r);
  const tl = (ts || trades()).filter(t => !t.gone && Number.isFinite(t.pct) && t.zb?.length && (!cfg.mode || (t.mode || 'dry') === cfg.mode));
  const out = [...new Set([...Object.keys(rows), ...Object.keys(rx)])].map(k => {
    const a = rows[k] || [], v = xs(rx[k] || []), n = v.length, m = mean(v), pos = v.filter(x => x > 0).length, t = tOne(v);
    const af = xs(zx.filter(r => r.p.zb?.includes(k))), tz = episodes(tl.filter(t => t.zb.includes(k)).map(t => ({ at: t.at, market: t.market, x: t.pct })));
    const bad = n >= ZEN_WHY.minN && pos * 100 > ZEN_WHY.upMax * n && m > 0 && t >= ZEN_WHY.tMin;
    const back = (af.length >= ZEN_WHY.revertN && mean(af) < 0) || (tz.length >= ZEN_WHY.revertN && mean(tz) < 0);
    return { k, n: a.length, avg: avg(a), up: a.length ? Math.round(a.filter(p => p.ret > rt).length / a.length * 100) : null,
      xn: n, xAvg: r3(m), xUp: n ? Math.round(pos / n * 100) : null, xt: t, after: af.length, afterAvg: r3(mean(af)), tn: tz.length, tAvg: r3(mean(tz)), block: bad && !back };
  }).sort((a, b) => Math.max(b.n, b.xn) - Math.max(a.n, a.xn));
  const noXr = list.filter(p => p.src === 'ZEN' && p.verdict === 'HOLD' && p.codes?.length && !p.expired && p.ret != null && !xm.has(key(p))).length;
  return { rows: out, block: out.filter(r => r.block).map(r => r.k), noCode, rt: +rt.toFixed(2), xr: true, noXr };
}
export function zenCard(cfg, last = 60) {
  const done = p => p.ret != null && !p.expired;
  const z = preds().filter(p => p.src === 'ZEN' && done(p)).slice(-last);
  const team = preds().filter(p => isEvidenceTeam(p) && done(p)).slice(-last * 5);
  const rt = (cfg.feePct + cfg.slippagePct) * 2;
  const row = a => ({ n: a.length, avg: a.length ? +(a.reduce((s, p) => s + p.ret, 0) / a.length).toFixed(2) : null,
    up: a.length ? Math.round(a.filter(p => p.ret > rt).length / a.length * 100) : null });
  const by = v => row(z.filter(p => p.verdict === v));
  const out = { n: z.length, BUY: by('BUY'), HOLD: by('HOLD'), AVOID: by('AVOID'), all: row(team), rt: +rt.toFixed(2) };
  out.noBuy = z.length ? Math.round(z.filter(p => p.verdict !== 'BUY').length / z.length * 100) : null;
  // ⚖ 위험을 못 대서 코드가 매수로 바꾼 판정: 이것들이 실제로 비용보다 올랐나 (규칙이 맞았는지 채점)
  out.forced = row(z.filter(p => p.forced));
  const a = out.AVOID, al = out.all;
  out.verdict = a.n < 10 ? `회피 ${a.n}건 · 10건부터 판단해요`
    : a.avg >= (al.avg ?? 0) ? `✗ 회피한 코인이 후보 평균(${al.avg}%)보다 더 올랐어요(${a.avg}%). 반대가 과합니다.`
    : a.up >= 40 ? `△ 회피한 코인의 ${a.up}%가 비용(${out.rt}%)보다 크게 올랐어요. 놓친 기회가 많아요.`
    : `✓ 회피한 코인이 후보 평균보다 덜 올랐어요 (${a.avg}% vs ${al.avg}%). 회피가 제 역할을 해요.`;
  return out;
}

// ⭐ 압도적 점수 가산점: 회의 점수가 기준보다 STRONG.margin 이상 높으면 판정의 증명 책임을 뒤집고(반대하려면 구체적 위험 필요)
//  승우 확신 기준을 confRelief 만큼 낮춤 (확신 숫자 자체는 안 건드려서 채점은 정직하게).
//  점수대별 실제 수익을 채점해, 높은 점수가 실제로 더 낫지 않으면 자동으로 꺼짐
//  꺼짐 판단은 "우리 규칙대로 팔았으면"(xr: 손절·목표·20분 점검·60분, 비용 뺌)으로: 실제로 사고파는 방식의 순수익.
//  1시간 뒤 가격(ret)은 비용 전이라 +0.1%여도 실제론 손해일 수 있어 표에 보여 주기만. xr 이 xrN건 안 되면 예전처럼 ret 으로
export const STRONG = { margin: 1.5, confRelief: 5, minN: 15, xrN: 30 };
// 📏 v169: 점수대는 기본 기준(needBase · 🧮 nbOf 와 같음)으로 나눔 — 🛑 브레이크가 기준을 올려도 ⭐·통과 묶음이 예전과 같은 정의 (⭐ 끄기 규칙 그대로)
const nbJ = p => (Number.isFinite(p?.needBase) ? p.needBase : p?.need);
export function scoreBands(cfg, last = 600, list = preds()) {
  list = list.map(p => (p?.src === 'TEAM' && Number.isFinite(p.needBase) && p.needBase !== p.need ? { ...p, need: nbJ(p) } : p));
  const ps = list.filter(p => isEvidenceTeam(p) && Number.isFinite(p.total) && Number.isFinite(p.need) && p.ret != null && !p.expired).slice(-last); // 🔧 v178: ai0 뺌 (⭐ 끄기 · 점수대)
  const rt = (cfg.feePct + cfg.slippagePct) * 2;
  const row = a => ({ n: a.length, avg: a.length ? +(a.reduce((s, p) => s + p.ret, 0) / a.length).toFixed(2) : null, up: a.length ? Math.round(a.filter(p => p.ret > rt).length / a.length * 100) : null });
  const isPass = p => p.total >= p.need && p.total < p.need + STRONG.margin, isStrong = p => p.total >= p.need + STRONG.margin;
  const b = { weak: row(ps.filter(p => p.total < p.need)), pass: row(ps.filter(isPass)), strong: row(ps.filter(isStrong)) };
  const xp = list.filter(p => isEvidenceTeam(p) && Number.isFinite(p.total) && Number.isFinite(p.need) && Number.isFinite(p.xr)).slice(-last);
  const xrow = a => ({ n: a.length, avg: a.length ? +(a.reduce((s, p) => s + p.xr, 0) / a.length).toFixed(2) : null });
  const xb = { pass: xrow(xp.filter(isPass)), strong: xrow(xp.filter(isStrong)) }, useX = xb.strong.n >= STRONG.xrN;
  const s = useX ? xb.strong : b.strong, ps0 = useX ? xb.pass : b.pass, base = ps0.n >= STRONG.minN ? ps0.avg : 0;
  const off = s.n >= STRONG.minN && (s.avg <= 0 || s.avg <= base);
  const why = useX ? (off ? `✗ 높은 점수 후보를 규칙대로 팔았으면 평균 ${s.avg}% (비용 뺌, ${s.n}건)로 ${s.avg <= 0 ? '마이너스' : `기준 근처 점수(${base}%)보다 못함`} → 가산점 자동 꺼짐`
    : `✓ 높은 점수 후보를 규칙대로 팔았으면 평균 +${s.avg}% (비용 뺌, ${s.n}건 · 기준 근처 ${ps0.avg ?? '—'}%) → 가산점 유지`)
    : s.n < STRONG.minN ? `기준+${STRONG.margin} 이상 점수 ${s.n}/${STRONG.minN}건 (쌓이면 검증)`
    : (off ? `✗ 높은 점수 뒤 평균 ${s.avg}%로 ${s.avg <= 0 ? '마이너스' : `기준 근처 점수(${base}%)보다 못함`} → 가산점 자동 꺼짐`
      : `✓ 높은 점수 뒤 평균 ${s.avg}% (기준 근처 ${b.pass.avg ?? '—'}%) → 가산점 유지`) + ` · 규칙대로 팔았으면(비용 뺌) ${xb.strong.n}/${STRONG.xrN}건 모이면 그걸로 판단`;
  // 🎯 점수를 믿을 만한가: 기준을 넘은 후보(통과+⭐)가 기준 미달보다 실제로 더 올랐나 + 점수↔수익 상관 (0 근처면 점수가 결과와 무관)
  const above = row(ps.filter(p => p.total >= p.need));
  let r = null;
  if (ps.length >= 10) {
    const xs = ps.map(p => p.total - p.need), ys = ps.map(p => p.ret), mx = xs.reduce((t, v) => t + v, 0) / xs.length, my = ys.reduce((t, v) => t + v, 0) / ys.length;
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < xs.length; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
    r = sxx && syy ? +(sxy / Math.sqrt(sxx * syy)).toFixed(2) : null;
  }
  const w = b.weak, gap = above.n && w.n ? +(above.avg - w.avg).toFixed(2) : null;
  const trust = above.n < 20 || w.n < 20 ? 'few' : gap > 0.1 && (r == null || r > 0.05) ? 'good' : gap < -0.1 ? 'bad' : 'flat';
  return { ...b, above, r, gap, trust, off, why, n: ps.length, xr: { ...xb, use: useX } };
}
export const strongOn = cfg => cfg.strongBonus !== false && !scoreBands(cfg).off;
// ⭐ 기록 탭 '⭐ 점수대별 실제 수익' 카드의 가산점 상태 줄 (글자만, 화면에서 이스케이프)
//  ⚙ 끔이면 한 줄 · 자동 꺼짐이면 이유 + 같이 쉬는 ⭐ 전용 기능 · 켜짐이면 이유만
export const STAR_ONLY = '⭐ 전용 기능(빠른 길·전액 크기·2등 추가 매수·재회의·선발대)';
export function starLines(cfg, bd = scoreBands(cfg)) {
  if (cfg.strongBonus === false) return [`⭐ 가산점 꺼짐 (⚙) → ${STAR_ONLY}도 쉼 · ⚙에서 켜면 ⭐ 성적대로 다시 판단`];
  return bd.off ? [bd.why, `⭐ 가산점 꺼짐 → ${STAR_ONLY}도 쉼 · ⭐ 성적이 플러스이고 기준 근처보다 나아지면 자동으로 다시 켜짐`] : [bd.why];
}

// 직원별 AI 비용 (날짜별, 최근 30일)
export function addCost(date, who, krw) {
  if (!(krw > 0)) return;
  const all = load('aicost', {});
  (all[date] ||= {})[who] = (all[date][who] || 0) + krw;
  const days = Object.keys(all).sort();
  for (const d of days.slice(0, Math.max(0, days.length - 30))) delete all[d];
  save('aicost', all);
}
// 💰 AI 비용까지 뺀 진짜 손익: 오늘 · 7일 · 30일 (AI 비용 기록은 30일까지). today = 한국 날짜 'YYYY-MM-DD'
const kstDay = iso => new Date(Date.parse(iso) + 9 * 3600e3).toISOString().slice(0, 10);
const dayBack = (today, n) => new Date(Date.parse(today + 'T00:00:00Z') - n * 86400e3).toISOString().slice(0, 10);
export function netPnl(mode, today) {
  const cost = load('aicost', {}), ts = trades().filter(t => t.mode === mode);
  return [[1, '오늘'], [7, '7일'], [30, '30일']].map(([n, label]) => {
    const from = dayBack(today, n - 1);
    const pnl = Math.round(ts.filter(t => kstDay(t.at) >= from).reduce((s, t) => s + (t.pnl || 0), 0));
    const ai = Math.round(Object.entries(cost).filter(([d]) => d >= from && d <= today).reduce((s, [, m]) => s + Object.values(m).reduce((a, k) => a + k, 0), 0));
    return { label, pnl, ai, net: pnl - ai };
  });
}
// 💾 직원별 캐시 적중률: 입력 토큰 중 캐시에서 싸게 읽은 비율 (0%가 계속이면 캐시가 깨지는 중)
// 📤 출력 비중: 그 직원 비용 중 출력(답·생각) 값이 차지하는 비율 (usdKrw 로 바꾼 krw 기준)
// 💾 v228.20 캐시 저장 토큰을 5분·1시간으로 나눠 읽기 (llm.js 는 cache_creation_5m/1h · Batch 는 usage.cache_creation 그대로)
//  저장 합계는 둘 중 큰 것 (cache_creation_input_tokens 가 빠진 답도 저장을 0 으로 안 셈)
export function cacheWrites(u) {
  const cm = u?.cache_creation && typeof u.cache_creation === 'object' ? u.cache_creation : null;
  const h1 = +u?.cache_creation_1h || +cm?.ephemeral_1h_input_tokens || 0, m5 = +u?.cache_creation_5m || +cm?.ephemeral_5m_input_tokens || 0;
  return { all: Math.max(+u?.cache_creation_input_tokens || 0, h1 + m5), h1, m5 };
}
// 🧾 v228.20 직원 장부 나눔: 다인 교훈(거래 뒤) · 승우 복기는 따로 적음 (회의 비용과 안 섞이게 · 모델은 원래 직원 설정 그대로)
//  하루 합계·예산은 모든 키를 더하므로 그대로 · baseWho 로 원래 직원을 알 수 있음
export const SUB_WHO = Object.freeze({ INSP_REFL: 'INSP', ACE_REV: 'ACE', ACE_DV: 'ACE' /* 🗣 v228.x 사는 쪽 의견 (승우 몫) */, INSPH: 'INSP', TAROH: 'TARO', DIANAH: 'DIANA', LEVIH: 'LEVI', TAROR: 'TARO', DIANAR: 'DIANA', LEVIR: 'LEVI' }); // 🤝 v228.100 합의·재정리 장부 // 🤝 v228.84 민재·재윤·헌재 Haiku 해석 장부 // 📝 v228.39 INSPH: 다인 Haiku 계획 장부
export const baseWho = k => SUB_WHO[k] || k;
export function addCache(date, who, u, krw = 0, usd = 0) {
  const cw = cacheWrites(u);
  const inTok = (u?.input_tokens || 0) + (u?.cache_read_input_tokens || 0) + cw.all;
  if (!(inTok > 0)) return;
  const all = load('aicache', {}), c = ((all[date] ||= {})[who] ||= { in: 0, read: 0, n: 0 });
  c.in += inTok; c.read += u?.cache_read_input_tokens || 0; c.n++;
  c.wr = (c.wr || 0) + cw.all; // 💾 v225.4 캐시 저장 토큰 (📅 판정용) · v225.5 캐시 저장 비율 (보기만)
  if (cw.h1 > 0 || cw.m5 > 0 || 'w1h' in c) { c.w1h = (c.w1h || 0) + cw.h1; c.w5 = (c.w5 || 0) + cw.m5; } // 💾 v228.20 1시간 저장(값 2배) · 5분 저장(1.25배)
  c.max = Math.max(c.max || 0, u?.maxPrompt || inTok); // 📏 v170: 그 직원이 한 번에 보낸 가장 긴 입력 (Haiku 는 10만 토큰 넘으면 값 5배)
  if (krw > 0 && usd > 0 && Number.isFinite(u?.svUSD)) c.sv = (c.sv || 0) + u.svUSD * krw / usd; // 💾 v228.15 캐시로 아낀 값 (원 · 캐시 안 썼을 때 대비 추정)
  if (u?.marked > 0) { c.mk = (c.mk || 0) + 1; if (!(u.cache_read_input_tokens > 0) && !(u.cache_creation_input_tokens > 0)) c.mk0 = (c.mk0 || 0) + 1; } // 표시했는데 저장·읽기 0 = 앞부분이 너무 짧음
  if (krw > 0 && usd > 0 && u?.outUSD != null) { c.krw = (c.krw || 0) + krw; c.outKrw = (c.outKrw || 0) + krw * Math.min(1, u.outUSD / usd); }
  const days = Object.keys(all).sort();
  for (const d of days.slice(0, Math.max(0, days.length - 30))) delete all[d];
  save('aicache', all);
}
export function cacheByAgent(fromDate) {
  const all = load('aicache', {}), out = {};
  for (const [d, m] of Object.entries(all)) if (d >= fromDate) for (const [w, c] of Object.entries(m)) { const o = (out[w] ||= { in: 0, read: 0, wr: 0, inW: 0, n: 0, krw: 0, outKrw: 0, max: 0, days: 0 }); o.days++; o.in += c.in; o.read += c.read; o.wr += c.wr || 0; if ('wr' in c) o.inW += c.in; o.n += c.n; o.krw += c.krw || 0; o.outKrw += c.outKrw || 0; o.max = Math.max(o.max, c.max || 0); if ('w1h' in c) { o.w1h = (o.w1h || 0) + (c.w1h || 0); o.w5 = (o.w5 || 0) + (c.w5 || 0); } o.sv = (o.sv || 0) + (c.sv || 0); o.mk = (o.mk || 0) + (c.mk || 0); o.mk0 = (o.mk0 || 0) + (c.mk0 || 0); }
  // 🔧 v226.27 저장 %: 저장 토큰(wr)은 v225.4 부터만 기록 → 기록이 있는 날의 입력으로만 나눔 (예전엔 7일 전체로 나눠 몇 분의 1로 작게 보였음)
  for (const o of Object.values(out)) { o.pct = o.in ? Math.round(o.read / o.in * 100) : null; o.wrPct = o.inW ? Math.round(o.wr / o.inW * 100) : null; o.outPct = o.krw ? Math.round(o.outKrw / o.krw * 100) : null; o.h1Pct = o.w1h + o.w5 > 0 ? Math.round(o.w1h / (o.w1h + o.w5) * 100) : null; }
  return out;
}
// 🕛 v226.10 그날(한국 날짜) AI 비용 합계 (지난 날 결산용)
export function dayCost(date) { const m = load('aicost', {})?.[date] || {}; return Object.values(m).reduce((s, k) => s + (+k || 0), 0); }
export function costByAgent(fromDate) {
  const all = load('aicost', {}), out = {};
  for (const [d, m] of Object.entries(all)) if (d >= fromDate) for (const [w, k] of Object.entries(m)) out[w] = (out[w] || 0) + k;
  return Object.entries(out).sort((a, b) => b[1] - a[1]);
}

// 분석이 어디서 끝났나 (관망 이유 통계)
export const OUTCOME_LABEL = {
  buy: ['매수 제안·매수', '끝까지 통과'], probe: ['🧪 맛보기 매수', '확신이 기준보다 조금 낮아 1/4 금액으로'], sim: ['SIM 관문', '시뮬에서 승산 있는 코인이 없음 (시장이 약함)'], gate: ['🚪 회의 문턱', '최근 회의 후보 성적이 마이너스라 쫓아 사는 후보만 있어 회의를 열지 않음 (AI 0원)'], timing: ['⏱ 타이밍 맛보기', '점수가 압도적인데 타이밍 이유로만 보류해 맛보기 크기로 일부 삼'], same: ['변화 없음', '지난 회의 뒤로 가격이 거의 그대로라 건너뜀'],
  nocoin: ['코인 없음', '분석할 코인을 못 찾음'], lowcut: ['🤖 코드 점수 1점 이하', '회의 후보의 코드 점수가 기준(1점 · 잘 오르면 0.5점) 이하라 토론·승우를 안 부르고 코드가 관망 (AI 0원)'], precheck: ['💸 코드 점수 부족', 'AI 직원이 높은 점수를 줘도 기준에 못 닿아 AI 회의를 안 엶 (AI 0원)'], weak: ['점수 부족', '분석가 점수 합이 토론 기준에 못 미침'], zen: ['다인 관망', '토론 판정에서 근거가 약함'], fee: ['💸 수수료 못 넘음', '목표 수익이 수수료·밀림·호가 차이를 빼면 거의 안 남아 안 삼'],
  guard: ['리스크 팀 반대', '리스크 팀이 구체적 위험을 찾음'], risk: ['🛡 리스크 팀·코드 바닥', '다인 계획을 리스크 팀(Haiku) 둘 이상이 반대했거나 코드 안전장치가 막아 승우 결재 전에 멈춤'], ace: ['승우 관망', '최종 판정에서 사지 않기로 함'], conf: ['확신 부족', 'ACE는 사자고 했지만 확신도가 기준보다 낮음'], // 📝 v229 risk
  wait: ['⏳ 눌림 대기 매수', '비싸서 기다렸다가 내려온 가격에 매수'], waitbuy: ['⏳ 눌림 대기 → 매수', '비싸서 기다렸다가 내려온 가격에 매수'], waitprobe: ['⏳ 눌림 대기 → 🧪 맛보기', '내려온 가격에서 재확인 확신이 조금 낮아 1/4 금액'],
  waitno: ['⏳ 눌림 재확인 관망', '가격은 왔지만 재확인에서 근거가 깨짐'], waitsim: ['⏳ 눌림 시뮬 탈락', '가격은 왔지만 새 수치로 시뮬·팀 기준 미달'], waitknife: ['⏳ 급락 접음', '기다린 가격을 한 번에 뚫고 밀림'], waitchase: ['⚡ 추격 접음', '작전 가격을 넘었지만 이미 너무 올라감'], waitpre: ['🛡 작전 사전 반대', '작전을 세울 때 리스크 팀(코드)이 그 가격의 계획으로 반대해 작전을 안 세움 (AI 0원)'], waiterr: ['⚡ 결재 실패 접음', '대기 작전 결재 중 오류(충전금·통신)라 사지 않음'], zocap: ['🧑‍⚖️ 승우 한도', '오늘 승우 결재 한도(⚙ 기본 80)를 다 써서 다인 확실 후보만 봄'],
  late: ['⏱ 늦은 신호', '회의가 본 가격에서 10분 넘게 지났거나 1% 넘게 움직임'], latewait: ['⏱ 늦어서 눌림 대기', '회의 사이 1% 넘게 올라 회의 가격까지 기다림'], driftwait: ['⏱ 오른 코인 기다림', '회의 사이 손절 폭의 30% 넘게 올라 회의 가격까지 기다림'],
  spr: ['📏 호가 차이 큼', '호가 차이가 손절 폭에 비해 커서 안 삼 (사자마자 손절 가까움)'],
  confirm: ['⏳ 확인 매수 취소', '꼭대기 위험이 있어 확인하는 동안 밀림'],
  chasewait: ['🪝 추격 매수 대기', '이미 많이 오른 코인이라 조금 아래에서 기다렸는데 5분 안에 안 내려옴'],
  insp: ['🔍 감사로 안 삼', '증명된 감사관 다인(코드 검사원 4명)이 막음: 안 사기 (승우 결재 전 또는 매수 직전) · 다인 🪝 대기 가격에 안 와서 안 삼'],
  block: ['한도·시간', '하루 한도·보유 한도·시간 때문에 막힘'], size: ['금액 너무 작음', '계산한 주문 금액이 최소 주문(또는 찔끔 매수 방지 최소 크기)보다 작음'],
  wallno: ['🧱 매도벽', '목표 앞에 큰 매도벽이 있어 벽 아래로 낮춘 목표가 최소 조건(+0.6% · 손익비 1.5배)에 모자라 안 삼'], // 🧱 v228.232 예전엔 '금액 너무 작음'에 섞임
  cash: ['💸 현금 부족', '현금으로 최소 매수 크기도 못 채워 회의를 열지 않음 (AI 0원)'], autopsy: ['🔬 부검 규칙', '손실 부검 규칙(백테스트 통과)에 걸려 안 삼'],
  protect: ['🛡 보호 장치', '연속 손실·며칠 낙폭이라 정기 분석을 쉼 (AI 0원)'],
  lowconf: ['🎚 확신도 낮음', '승우가 사자고 했지만 확신도(📐 기대·승률·세기 · 🤝 합의 · 🔍 다인 · 승우 · 📊 차트 방향)가 문턱보다 낮아 안 삼'], // 🎚 v196
  sufar: ['🛑 손절이 너무 멂', '구조 손절(무효선)이 손실 한도(⚙ maxLossPct)보다 멀어 안 삼 (넓히지 않음)'], rdrop: ['🧨 진짜 하락', '지지 아래로 거래대금 실린 마감이 나와 그 코인 30분 안 삼'],
  s2rest: ['😴 새 매매법 쉼', '그 📐 매매법(새 17개)의 최근 15번 합계가 마이너스라 3일 쉼'], // 🟢 v208
  error: ['🩹 AI 오류', 'AI 오류(잘린 답·과부하·통신 끊김)로 그 후보를 심사 못 해 관망 (다음 회의에 다시 봄)'], // 🩹 v226.15
  line: ['📏 회의 관문 미달', '차트 방향 · 흔들림 · 매도 쏠림 · 팀 점수 합계 또는 절대 차단 4개에 걸려 안 삼'], // 📏 v228.275
  orc: ['🔮 다인 거절 예측', '비슷한 지난 후보 12번↑ 중 90%↑가 거절돼 다인이 토론 전에 거름 (토론·리스크 위원회·승우 안 부름 · AI 0원)'], // 🔮 v228.34
  pskip: ['🚦 어차피 못 삼', '토론 전에 확인: 시간대 쉼·공지·재회의 대기로 못 사는 후보라 토론·승우를 안 부름 (AI 아낌)'], // 🚦 v183
};
let lastOut; // 🧾 v170: 사무실 판정 상자 '관망 · 🔍 감사로 안 삼' 줄 (매초 전체 기록을 읽지 않게 마지막 것만 기억)
export function addOutcome(reason, meet = null) { const o = { at: Date.now(), reason, ...(meet ? { meet } : {}) }; append('outcomes', o); lastOut = { at: o.at, reason }; }
// ☁️ v228.5 서버 모드 폰: 서버의 마지막 회의 결과를 판정 상자 줄에만 (기록에는 안 씀 · 더 새 것만)
export function seeOutcome(at, reason) { if (!(+at > 0) || typeof reason !== 'string' || !reason) return false; const l = lastOutcome(); if (l && +l.at >= +at) return false; lastOut = { at: +at, reason: reason.slice(0, 20) }; return true; }
export function lastOutcome() { if (lastOut === undefined) { const l = load('outcomes', []), o = Array.isArray(l) ? l.at(-1) : null; lastOut = o ? { at: o.at, reason: o.reason } : null; } return lastOut; }
// 회의(AI 팀 분석까지 간 것) → 매수 전환율. meet: { picks:[{m, pWin, ev, team, trend1h, rsi}], regime }
export function conversion(sinceMs) {
  const ms = load('outcomes', []).filter(o => o.at >= sinceMs && o.meet);
  const won = ms.filter(o => o.reason === 'buy' || o.reason === 'probe');
  const avgTeam = xs => { const v = xs.flatMap(o => o.meet.picks.map(p => p.team)).filter(Number.isFinite); return v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : null; };
  const down = xs => { const v = xs.flatMap(o => o.meet.picks); return v.length ? Math.round(v.filter(p => p.trend1h === 'down').length / v.length * 100) : null; };
  const rest = ms.filter(o => !won.includes(o));
  return { n: ms.length, buys: won.length, rate: ms.length ? Math.round(won.length / ms.length * 100) : null, teamBuy: avgTeam(won), teamHold: avgTeam(rest), downBuy: down(won), downHold: down(rest) };
}
export function outcomeStats(sinceMs) {
  const out = {};
  for (const o of load('outcomes', [])) if (o.at >= sinceMs) out[o.reason] = (out[o.reason] || 0) + 1;
  return Object.entries(out).sort((a, b) => b[1] - a[1]);
}

// SIM 성적: 통과시킨 코인과 떨어뜨린 코인이 4시간 뒤 실제로 얼마나 움직였나 (SIM이 쓸모 있으면 통과 쪽이 더 높아야 함)
export function simCard(list = preds()) {
  const side = v => {
    const x = list.filter(p => p.src === 'SIM' && p.verdict === v && p.ret != null && !p.expired).slice(-300);
    return { n: x.length, avg: x.length ? +(x.reduce((s, p) => s + p.ret, 0) / x.length).toFixed(2) : null, upRate: x.length ? Math.round(x.filter(p => p.ret > 0).length / x.length * 100) : null };
  };
  return { pass: side('UP'), fail: side('SKIP') };
}

// 직원 직급: 예측 적중률과 건수로 승진 (애널리스트 + ZEN·ACE)
export const TITLES = ['', '인턴', '사원', '대리', '과장', '부장'];
export function levels(list = preds()) {
  const out = {};
  for (const a of ['SIM', ...ANALYSTS, 'ZEN', 'ACE']) {
    const ps = list.filter(p => p.src === a && p.hit != null && !p.expired && !p.noCal).slice(-MUTE.win); // noCal: 코드가 기준값으로 채운 확신이라 채점에서 뺌
    const n = ps.length, hit = n ? Math.round(ps.filter(p => p.hit).length / n * 100) : 0;
    const lv = n < 8 ? 1 : 1 + (hit >= 50) + (hit >= 56 && n >= 15) + (hit >= 62 && n >= 25) + (hit >= 68 && n >= 35);
    out[a] = { lv, title: TITLES[lv], hit: n ? hit : null, n };
  }
  return out;
}
// 오늘 결산 (한국 날짜 기준)
export function dayRecap(date, mode) {
  const kd = iso => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Seoul' });
  const ts = trades().filter(t => kd(t.at) === date && t.mode === mode);
  const ps = preds().filter(p => p.hit != null && kd(p.at) === date && ANALYSTS.includes(p.src));
  const per = ANALYSTS.map(a => { const x = ps.filter(p => p.src === a); return { a, n: x.length, hit: x.length ? Math.round(x.filter(p => p.hit).length / x.length * 100) : null }; }).filter(x => x.n >= 2).sort((a, b) => b.hit - a.hit || b.n - a.n);
  const pnl = ts.reduce((s, t) => s + t.pnl, 0);
  const best = ts.slice().sort((a, b) => b.pnl - a.pnl)[0] || null;
  return { date, n: ts.length, wins: ts.filter(t => t.pnl > 0).length, pnl: Math.round(pnl), best, mvp: per[0] || null, trades: ts };
}

// ⚡ 스캘핑 시완 채점: 회의마다 본 코인의 추천 손절과 "20분 안 흔들림 손절 확률"을 기록 → 30분 뒤 5분봉으로 실제와 비교
export const SIMCAL = { horizonMin: 30, noiseMin: 20, anMin: 60, get keep() { return room(3000, 12000); } }; // 💽 v180 큰 저장소면 12000
export const simcal = () => load('simcal', []);
// 🔎 예전 장면 예측 (🎲 v172: 새 장면이 증명돼 점수판에 쓰여도 예전 것은 knnOld 로 남아 그대로 채점·보정)
const kOld = s => (s.knnOld !== undefined ? s.knnOld : s.knn?.v2 ? null : s.knn);
// 🎲 v172: 방금 '규칙대로 팔았으면'(xn)이 채워진 줄 (한 줄은 딱 한 번 · simup.js 가 날짜별 칸에 더하며 비움)
let xnNew = [];
export function drainXn() { const a = xnNew; xnNew = []; return a; }
//  🔧 v199 gp(su, 가격, 비용): 📐 자리 코인이면 실제 계획 { sp, tp, xo } → ps·pt·xo 로 남겨 ln(실제 계획으로 팔았으면) 채점 · 모든 새 줄 pg:1 (회의 문턱은 ln)
// 🔎 v228.x 회의 후보를 고른 이유 (candscene.js 이유별 성적): 넓게 바꿈 · 강한 코인 · 부름 · 시완 추천 · 박스 돌파 · 스퀴즈 · 고른 코인 · 급등 · 차트 점수
export const pickWhy = p => (p?.spx ? 'wd' : p?.sgInj ? 'sg' : p?.sgc ? 'sn' /* 🎯 v228.x 신호 후보 */ : p?.focus ? 'fo' : p?.sim?.ri ? 'ri' : p?.sim?.breakout && !p.sim.breakout.late ? 'bo' : p?.sim?.squeeze?.fired ? 'sq' : p?.fav ? 'fav' : p?.sim?.hot ? 'hot' : 'q');
export function recordSimScalp(snap, at = new Date().toISOString(), gp = null) {
  const picked = new Set((snap.picks || []).map(p => p.market)), pk = new Map((snap.picks || []).map(p => [p.market, p]));
  const gpOf = s => { try { const su = s.su || pk.get(s.market)?.su, g = gp && su?.id ? gp(su, s.price, s.rtPct) : null; return g && Number.isFinite(g.sp) && Number.isFinite(g.tp) ? { ps: g.sp, pt: g.tp, ...(g.xo ? { xo: g.xo } : {}) } : {}; } catch { return {}; } };
  const add = (snap.sim || []).filter(s => s.price && s.stopPct).map(s => {
    const r = s.stopMap?.rows?.find(x => x.stop === s.stopMap.recommend) || s.stopMap?.rows?.find(x => x.stop >= s.stopPct) || null;
    return { at, market: s.market, price: s.price, stop: s.stopPct, pNoise: r ? (r.pNoiseRaw ?? r.pNoise20) : null, // 💾 한글 이름은 안 남김 (저장소 절반)
      bo: !!(s.breakout && !s.breakout.late), weather: s.weather?.tier || null, hot: !!(s.hot && !s.top), picked: picked.has(s.market), ret30: null, hit20: null, hit30: null,
      ...(kOld(s) ? { anP: kOld(s).pWin, anEv: kOld(s).ev, anBase: kOld(s).baseEv, tgt: s.targetPct, rt: s.rtPct, anNet: null, ...(Number.isFinite(kOld(s).ep) ? { ep: kOld(s).ep } : {}) } : {}), // 📈 v228.x ep: 장면 기대 수익 예측 (siwanup 그림자 채점)
      ...(s.targetPct > 0 ? { tgt: s.targetPct, rt: s.rtPct, xn: null, ln: null, pg: 1, ...gpOf(s) } : {}), // 🎲 v172: 모든 코인 '규칙대로 팔았으면'(xn · anNet 과 같은 계산) · 🔧 v199 ln: 실제 계획으로 (회의 문턱)
      ...(Number.isFinite(s.rr) ? { rr: s.rr } : {}), ...(s.rc ? { rc: 1 } : {}), ...(s.ri ? { ri: 1 } : {}), ...(Array.isArray(s.kb) ? { kb: s.kb } : {}), ...(s.k2?.n ? { k2: s.k2.ev } : {}),
      ...(s.ca ? { ca: 1 } : {}), ...(s.cb ? { cb: 1 } : {}), ...(pk.has(s.market) ? { w: pickWhy(pk.get(s.market)) } : {}), // 🔎 v228.x 후보 고치기 꼬리표 (고친·예전 순위 상위) · 고른 이유
      ...(pk.has(s.market) ? { ch: chaseWhy(pk.get(s.market)) ? 1 : 0 } : {}) }; // 🚪 ch: 회의 후보가 '쫓아 사는' 자리였나 (문턱 전에 기록 → 쫓는 후보 vs 나머지 비교)
  });
  if (add.length) save('simcal', noName([...simcal(), ...add].slice(-SIMCAL.keep)));
  try { snap.swGate?.(); } catch { /* 🔎 v228.270 정기회의 시완 검문 (meetsw.js) */ }
  return add.length;
}
export async function scoreSimScalp(api, now = Date.now()) {
  const all = simcal();
  const age = r => now - Date.parse(r.at);
  const due = all.filter(r => !r.expired && ((r.ret30 == null && age(r) >= (SIMCAL.horizonMin + 5) * 60e3) || ((r.anNet === null || r.xn === null || r.ln === null) && age(r) >= (SIMCAL.anMin + 5) * 60e3)));
  if (!due.length) return 0;
  const byM = {};
  for (const r of due) (byM[r.market] ||= []).push(r);
  let n = 0;
  for (const [m, list] of Object.entries(byM)) {
    let cs;
    try { cs = (await api.candles(m, 5, 200)).map(k => ({ t: kstDate(k.candle_date_time_kst).getTime(), open: +k.opening_price, high: +k.high_price, low: +k.low_price, close: +k.trade_price })).sort((a, b) => a.t - b.t); } catch { continue; }
    for (const r of list) {
      const t0 = Date.parse(r.at), lo = r.price * (1 - r.stop / 100);
      // 기록 시각 다음 봉부터 (그 봉이 이미 지난 움직임을 품지 않게)
      const win = mins => cs.filter(k => k.t >= t0 && k.t < t0 + mins * 60e3);
      if (r.ret30 == null) {
        const w30 = win(SIMCAL.horizonMin), w20 = win(SIMCAL.noiseMin);
        if (w30.length < SIMCAL.horizonMin / 5 - 1) { if (now - t0 > 16 * 3600e3) r.expired = true; continue; }
        r.ret30 = +((w30.at(-1).close / r.price - 1) * 100).toFixed(2);
        r.hit20 = w20.some(k => k.low <= lo);
        r.hit30 = w30.some(k => k.low <= lo);
        if (r.picked && w20.length) r.r20 = +((w20.at(-1).close / r.price - 1) * 100).toFixed(2); // 🚧 v228.x 회의 후보만 20분 뒤 (흔들림 거른 후보 '샀다면')
        n++;
      }
      // 🔎 비슷한 장면 예측 채점: 그때 추천 손절·목표·비용으로 우리 매도 규칙(20분 점검·60분 정리)을 실제 봉에 따라감
      if (r.anNet === null && now - t0 >= (SIMCAL.anMin + 5) * 60e3) {
        const w60 = win(SIMCAL.anMin);
        if (w60.length >= SIMCAL.anMin / 5 - 1) { r.anNet = +(exitWalk(r.price, w60, r.stop, r.tgt, { rt: r.rt || 0 }) - (r.rt || 0)).toFixed(3); n++; }
        else if (now - t0 > 16 * 3600e3) r.anNet = undefined;
      }
      if (r.xn === null && now - t0 >= (SIMCAL.anMin + 5) * 60e3) { // 🎲 v172: 같은 계산 (모든 코인)
        const w60 = win(SIMCAL.anMin);
        if (w60.length >= SIMCAL.anMin / 5 - 1) { r.xn = +(exitWalk(r.price, w60, r.stop, r.tgt, { rt: r.rt || 0 }) - (r.rt || 0)).toFixed(3); n++; xnNew.push({ at: r.at, market: r.market, xn: r.xn, rt: r.rt || 0, picked: r.picked, ...(r.rc ? { rc: 1 } : {}), ...(r.kb ? { kb: r.kb } : {}) }); }
        else if (now - t0 > 16 * 3600e3) r.xn = undefined;
      }
      if (r.ln === null && now - t0 >= (SIMCAL.anMin + 5) * 60e3) { // 🔧 v199 실제 계획으로 팔았으면 (📐 자리 코인은 자리 손절·목표 · 종가 확인 손절 · 본전 앞당김 · 아니면 xn 과 같음)
        const w60 = win(SIMCAL.anMin);
        if (w60.length >= SIMCAL.anMin / 5 - 1) { r.ln = Number.isFinite(r.ps) ? +(exitWalk(r.price, w60, r.ps, r.pt, { rt: r.rt || 0, ...xoOpt(r.xo, r.price) }) - (r.rt || 0)).toFixed(3) : +(exitWalk(r.price, w60, r.stop, r.tgt, { rt: r.rt || 0 }) - (r.rt || 0)).toFixed(3); n++; }
        else if (now - t0 > 16 * 3600e3) r.ln = undefined;
      }
    }
  }
  save('simcal', all);
  return n;
}
// 🔎 비슷한 장면 예측 보정: 채점된 기록에서 예측 승률 구간별 실제 승률 · 기대 수익 치우침을 보고 지금 예측을 실제 쪽으로 당김
//  당기는 정도 = 건수 / (건수 + 30) (기록이 적으면 거의 안 당김)
export const AN_CAL = { bands: [[0, 40], [40, 50], [50, 60], [60, 101]], k: 30, last: 600 };
let anMemo = { at: 0, v: null };
export function anCalib(list = null, now = Date.now()) {
  if (!list && anMemo.v && now - anMemo.at < 10 * 60e3) return anMemo.v;
  const x = (list || simcal()).filter(r => Number.isFinite(r.anNet) && r.anP != null).slice(-AN_CAL.last);
  const bands = AN_CAL.bands.map(([a, b]) => {
    const g = x.filter(r => r.anP >= a && r.anP < b);
    return { band: `${a}~${Math.min(b, 100)}%`, a, b, n: g.length, pred: g.length ? Math.round(g.reduce((s, r) => s + r.anP, 0) / g.length) : null, real: g.length ? Math.round(g.filter(r => r.anNet > 0).length / g.length * 100) : null,
      avg: g.length ? +(g.reduce((s, r) => s + r.anNet, 0) / g.length).toFixed(3) : null };
  });
  const evBias = x.length ? x.reduce((s, r) => s + (r.anNet - r.anEv), 0) / x.length : 0;
  const v = { n: x.length, bands, evBias: +evBias.toFixed(3), w: +(x.length / (x.length + AN_CAL.k)).toFixed(2) };
  if (!list) anMemo = { at: now, v };
  return v;
}
// 🧭 v171 장면 순위 증명 (서진 장면 근거 · 점수판 시완 장면 무게 KW 가 같이 씀): 예측 승률이 높은 칸일수록 실제 평균(비용 뺌)도 높아야 '순위를 맞힘'
//  조건: 건수 30↑인 칸이 2개↑ · 그 칸들의 실제 평균이 예측 칸 순서대로 줄지 않음(같거나 큼) · 맨 위 칸 − 맨 아래 칸 > 0.2%p
//  하나라도 안 맞으면 ok:false → 장면 평균은 찬성 근거로 안 씀 (서진 '근거 없음 → ×0.5 찬성') · 점수판 장면 무게 0
export const SCENE_RANK = { minN: 30, minBands: 2, gap: 0.2 };
export function sceneRank(cal = null) {
  try {
    const c = cal || anCalib(), bs = (c?.bands || []).filter(b => b && b.n >= SCENE_RANK.minN && Number.isFinite(b.avg)).sort((a, b) => a.a - b.a);
    if (bs.length < SCENE_RANK.minBands) return { ok: false, why: `건수 ${SCENE_RANK.minN}개↑ 칸이 ${bs.length}/${SCENE_RANK.minBands}개`, bands: bs.length };
    const mono = bs.every((b, i) => !i || b.avg >= bs[i - 1].avg), gap = +(bs.at(-1).avg - bs[0].avg).toFixed(3);
    if (!mono) return { ok: false, why: '예측이 높은 칸의 실제 평균이 더 낮음 (순위 못 맞힘)', bands: bs.length, gap };
    if (!(gap > SCENE_RANK.gap)) return { ok: false, why: `위 칸 − 아래 칸 ${gap}%p ≤ ${SCENE_RANK.gap}%p`, bands: bs.length, gap };
    return { ok: true, why: `순위 맞힘 (칸 ${bs.length}개 · 위 − 아래 +${gap}%p)`, bands: bs.length, gap };
  } catch { return { ok: false, why: '장면 채점 기록을 못 읽음', bands: 0 }; }
}
export function anCalibrate(an, cal = anCalib()) {
  if (!an) return an;
  const b = cal.bands.find(x => an.pWin >= x.a && an.pWin < x.b);
  const wb = b?.n ? b.n / (b.n + AN_CAL.k) : 0;
  return { ...an, pWinCal: Math.round(an.pWin + (b?.n ? (b.real - b.pred) * wb : 0)), evCal: +(an.ev + cal.evBias * cal.w).toFixed(3), calN: cal.n };
}
// 🎯 흔들림 예측 보정 배수: 채점된 최근 1000건(200건 이상일 때) 실제 손절 비율 ÷ 예측 평균 (0.5~1.2). 예측은 보정 전 값으로 기록
export const NOISE_CAL = { minN: 200, lo: 0.5, hi: 1.2 };
let noiseMemo = { at: 0, v: null };
export function noiseFactor(list = null, now = Date.now()) {
  if (!list && noiseMemo.v && now - noiseMemo.at < 10 * 60e3) return noiseMemo.v;
  const x = (list || simcal()).filter(r => r.ret30 != null && r.pNoise != null && r.hit20 != null).slice(-1000);
  const pred = x.reduce((s, r) => s + r.pNoise, 0) / 100, real = x.filter(r => r.hit20).length;
  const v = x.length >= NOISE_CAL.minN && pred > 0 ? { x: +Math.min(NOISE_CAL.hi, Math.max(NOISE_CAL.lo, real / pred)).toFixed(2), n: x.length } : { x: 1, n: x.length };
  if (!list) noiseMemo = { at: now, v };
  return v;
}
// 성적표: 회의 후보 vs 안 고른 코인 · 돌파 vs 아님 · 흔들림 확률 예측 vs 실제
export function simScalpCard(list = simcal()) {
  const x = list.filter(r => r.ret30 != null).slice(-1000);
  const grp = f => { const g = x.filter(f); return { n: g.length, avg: g.length ? +(g.reduce((s, r) => s + r.ret30, 0) / g.length).toFixed(2) : null, upRate: g.length ? Math.round(g.filter(r => r.ret30 > 0).length / g.length * 100) : null }; };
  const cal = x.filter(r => r.pNoise != null);
  const bands = [[0, 20], [20, 35], [35, 101]].map(([a, b]) => {
    const g = cal.filter(r => r.pNoise >= a && r.pNoise < b);
    return { band: `${a}~${Math.min(b, 100)}%`, n: g.length, pred: g.length ? Math.round(g.reduce((s, r) => s + r.pNoise, 0) / g.length) : null, real: g.length ? Math.round(g.filter(r => r.hit20).length / g.length * 100) : null };
  });
  return { n: x.length, picked: grp(r => r.picked), other: grp(r => !r.picked), bo: grp(r => r.bo), noBo: grp(r => !r.bo), stopHit30: x.length ? Math.round(x.filter(r => r.hit30).length / x.length * 100) : null, bands, an: anCalib(list) };
}

// 💸 AI 직원이 평소 주는 높은 점수: 최근 200건 중 상위 5% 점수 (30건 전엔 최고점 2). 회의 전 "AI가 다 좋게 줘도 기준 못 넘나" 계산용
export function aiCeil(src, list = preds()) {
  const xs = list.filter(p => p.src === src && Number.isFinite(p.score)).slice(-200).map(p => p.score).sort((a, b) => b - a);
  if (xs.length < 30) return 2;
  return Math.max(0, xs[Math.floor(xs.length * 0.05)]);
}
// 📊 존버 비교: 기준점 이후 내 자산 변화 vs 같은 돈으로 비트코인만 들고 있었으면
export function hodlCompare(eqNow, btcNow, h = load('hodl', null)) {
  if (!h || !(h.eq > 0) || !(h.btc > 0) || !(eqNow > 0) || !(btcNow > 0)) return null;
  const hodl = h.eq * btcNow / h.btc;
  return { since: h.at, eq0: h.eq, eqNow: Math.round(eqNow), hodl: Math.round(hodl), myPct: +((eqNow / h.eq - 1) * 100).toFixed(2), btcPct: +((btcNow / h.btc - 1) * 100).toFixed(2), diff: Math.round(eqNow - hodl), mode: h.mode };
}
// ⚠ 산 직후 바로 손절된 거래(10분 안 손절)의 공통 상황 태그: 태그별 비율이 전체보다 gapPct%p 넘게 높으면 위험 태그
export const SIT_KO = { surge: '30분 새 +1% 넘게 오름', far_vwap: '1시간 평균가보다 0.8% 넘게 위', overheat: '5분봉 RSI 68 이상', breakout: '박스 돌파', late_breakout: '늦은 돌파', trend_down_1h: '1시간 하락 추세', wide_spread: '호가 차이가 손절 폭에 비해 큼', none: '특이 상황 없음' };
export function quickStops(mode, P = { quickMin: 10, minN: 8, gapPct: 15 }) {
  const ts = trades().filter(t => t.mode === mode && !t.gone && t.scalp !== false && Number.isFinite(t.holdMin)).slice(-300);
  const quick = t => (t.why === 'stop' || t.why === 'trailstop') && t.holdMin <= P.quickMin && t.pnl < 0;
  const all = { n: ts.length, q: ts.filter(quick).length };
  all.rate = all.n ? Math.round(all.q / all.n * 100) : null;
  // 📏 wide_spread: 매수 때 상황 태그가 아니라(AI 교훈·회상에 안 들어가게) 체결 때 잰 호가 차이 ÷ 손절 폭(spR)이 0.25 넘은 거래 — 이 카드에서만
  const sitOf = t => [...(t.sit?.length ? t.sit : ['none']), ...(t.spR > MEAS.spCut[1] ? ['wide_spread'] : [])];
  const tags = [...new Set(ts.flatMap(sitOf))];
  const rows = tags.map(k => { const g = ts.filter(t => sitOf(t).includes(k)); const q = g.filter(quick).length; return { k, label: SIT_KO[k] || k, n: g.length, q, rate: g.length ? Math.round(q / g.length * 100) : null, avg: g.length ? +(g.reduce((s, t) => s + (t.pct || 0), 0) / g.length).toFixed(2) : null }; })
    .map(r => ({ ...r, danger: r.k !== 'none' && r.k !== 'wide_spread' && r.n >= P.minN && all.rate != null && r.rate >= all.rate + P.gapPct })).sort((a, b) => b.rate - a.rate);
  return { all, rows, danger: rows.filter(r => r.danger).map(r => r.k) };
}
// 🧭 매수 유형별 성적 → 지는 유형 자동 끄기
//  via: 무엇 때문에 샀나 (회의 시작 이유 · 대기 작전). probe·scout 은 크기 전략이라 따로 한 줄씩.
//  정기 회의·지금 분석은 끄지 않음 (이게 꺼지면 아무것도 안 함). 나머지는 최근 기록이 ENTRY.minN건 이상인데
//  수수료 뺀 평균이 확실히 마이너스(t < −1.5)면 끔. 쉬는 동안 막힌 매수(👻 유령)를 1분봉으로 채점해서
//  샀어도 괜찮았으면(t > −0.5) 다시 켬, 확실히 나쁘면 계속 쉼. 유령이 모자라면 예전처럼 ENTRY.offDays일 뒤 켬 → 그 뒤 거래로만 새로 채점
export const ENTRY = { minN: 15, recent: 30, offDays: 1 /* 🚀④ 3일 → 1일 (쉬는 동안엔 🧪 맛보기 ×0.5) */, offT: -1.5, onT: -0.5, ghostMin: 8 };
// 평균 ÷ (표준편차/√n): 우연이 아니라 확실히 마이너스인지 (전부 같은 값이면 부호대로 ±무한)
export function tOf(xs) {
  const n = xs.length; if (!n) return 0;
  const m = xs.reduce((s, x) => s + x, 0) / n, sd = n > 1 ? Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1)) : 0;
  return sd > 0 ? m / (sd / Math.sqrt(n)) : m < 0 ? -Infinity : m > 0 ? Infinity : 0;
}
export const ENTRY_LABEL = { meet: '정기 회의', manual: '지금 분석', breakout: '박스 돌파 회의', upbit: '업비트 선행', binance: '바이낸스 선행', listing: '업비트 상장', news: '📰 뉴스 신호', theme: '🧩 테마 동반 상승', big: '🐘 큰 코인 4시간', remeet: '🔁 고득점 재회의', instant: '🎯 즉시 회의', surge: '급등 회의', wait: '눌림 대기 작전', wbreak: '돌파 대기 작전', probe: '🧪 맛보기', timing: '⏱ 타이밍 맛보기', scout: '🚩 선발대', fast: '⚡ 빠른 돌파', chartSig: '⚡ 차트 신호', codeLane: '📐 코드 매수', desk: '🎯 전담 데스크', hunt: '🔥 급등 사냥', sqzh: '🗜 유진 히스토그램', rescue: '🔍 구조 매수', 'cg-rescue': '🎚 확신도 구제', old: '예전 기록' }; // 🔓 v228.44 ④
const KEEP_ON = new Set(['meet', 'manual', 'old']);
const isType = (t, k) => k === 'cg-rescue' ? isCgr(t) /* 🔓 v228.44 ④ 확신도 구제 (회의 유형과 따로 셈) */ : k === 'probe' ? !!t.probe : k === 'scout' ? !!t.scout : k === 'desk' ? t.via === 'desk' && !t.hot : k === 'hunt' ? t.via === 'hunt' || (t.via === 'desk' && !!t.hot) : (t.via || 'old') === k; // 🔥 v219 예전 데스크 급등(hot) 거래는 하준 몫 (데스크 쉼과 따로)
const sinceOf = (k, st) => st[k]?.reset || 0;
export function entryStats(mode, now = Date.now()) {
  const st = load('entryOff', {}), ts = trades().filter(t => t.mode === mode && !t.gone);
  const keys = [...new Set([...ts.map(t => t.via || 'old'), ...(ts.some(t => t.probe) ? ['probe'] : []), ...(ts.some(isCgr) ? ['cg-rescue'] : []), ...(ts.some(t => t.scout) ? ['scout'] : []), ...(ts.some(t => t.via === 'desk' && t.hot) ? ['hunt'] : [])])];
  return keys.map(k => {
    const all = ts.filter(t => isType(t, k)), a = all.filter(t => Date.parse(t.at) > sinceOf(k, st)).slice(-ENTRY.recent), gh = st[k]?.until ? offGhosts(k, mode, st[k]) : [];
    const row = { k, label: ENTRY_LABEL[k] || k, n: all.length, win: all.length ? Math.round(all.filter(t => t.pnl > 0).length / all.length * 100) : 0,
      avg: all.length ? +(all.reduce((s, t) => s + (t.pct || 0), 0) / all.length).toFixed(2) : 0, pnl: Math.round(all.reduce((s, t) => s + t.pnl, 0)),
      judgedN: a.length, judgedAvg: a.length ? +(a.reduce((s, t) => s + (t.pct || 0), 0) / a.length).toFixed(2) : null, judgedT: a.length >= 2 ? +tOf(a.map(t => t.pct || 0)).toFixed(2) : null, auto: !KEEP_ON.has(k),
      ...(gh.length ? { ghostN: gh.length, ghostAvg: +(gh.reduce((s, x) => s + x, 0) / gh.length).toFixed(2) } : {}) };
    row.offUntil = st[k]?.until > now ? st[k].until : null;
    return row;
  }).sort((a, b) => b.n - a.n);
}
// 대표님이 직접 다시 켬: 지금부터 새로 채점 (새 거래가 쌓여 다시 평균이 마이너스면 또 쉼)
export function entryOn(k, now = Date.now()) { const st = load('entryOff', {}); st[k] = { reset: now, manual: true }; save('entryOff', st); }
// 쉬는 동안 이 유형으로 막힌 매수의 '샀다면' 결과 (%, 채점된 것만, 최근 ENTRY.recent건)
const offGhosts = (k, mode, s) => ghosts().filter(g => g.kind === 'entry' && g.type === k && g.mode === mode && g.at >= (s?.at || 0) && Number.isFinite(g.pct)).slice(-ENTRY.recent).map(g => g.pct);
// 🔧 v219 검사: 매수 유형을 나눈 뒤 한 번 다시 채점 (예전 데스크 🔥 손실로 켜진 데스크 쉼을 풀고 남은 데스크 거래로 다시 봄 · 여전히 나쁘면 entryOff 가 또 쉼)
export function entryRecheck(k, now = Date.now()) {
  const st = load('entryOff', {}); if (!st[k]?.until || st[k].manual) return false;
  st[k] = { reset: 0, re: now }; save('entryOff', st); return true;
}
// 지금 이 유형으로 사도 되나? 꺼져 있으면 { until, why } (없으면 null). 판단할 때 상태를 저장함
//  ghost: 꺼져 있을 때 '샀다면'을 채점할 매수 정보 { market, price, stopPct, targetPct, mode } (또는 그걸 돌려주는 함수)
// 🧪 v228.181 맛보기 그림자 고리 (probeguard.js 가 붙임 · 없으면 예전 그대로): (cfg, now) → { why } | null
let probeHook = null;
export const setProbeHook = f => { probeHook = typeof f === 'function' ? f : null; };
export function entryOff(cfg, k, now = Date.now(), ghost = null) {
  if (k === 'probe' && probeHook) {
    let r = null; try { r = probeHook(cfg, now); } catch { r = null; }
    if (r) { try { const g = typeof ghost === 'function' ? ghost() : ghost; if (g && cfg.mode !== 'hand') addGhost({ ...g, kind: 'entry', type: 'probe' }, now); } catch { /* 기록용 */ } return r; } // 그림자: 실전 주문 대신 👻 유령 기록 (같은 채점으로 계속 공부)
  }
  if (!k || cfg.entryAuto === false || KEEP_ON.has(k)) return null;
  const st = load('entryOff', {});
  const off = () => { try { const g = typeof ghost === 'function' ? ghost() : ghost; if (g && cfg.mode !== 'hand') addGhost({ ...g, kind: 'entry', type: k }, now); } catch { /* 기록용 */ } return st[k]; };
  if (st[k]?.until) {
    const gs = offGhosts(k, cfg.mode, st[k]), gt = gs.length >= ENTRY.ghostMin ? tOf(gs) : null;
    const gAvg = gs.length ? +(gs.reduce((s, x) => s + x, 0) / gs.length).toFixed(2) : null;
    if (gt != null && gt > ENTRY.onT) { st[k] = { reset: now, ghostOn: { n: gs.length, avg: gAvg } }; save('entryOff', st); return null; } // 👻 쉬는 동안 막힌 매수가 괜찮았음 → 다시 켬
    if (st[k].until > now) return off();
    if (gt != null) { st[k] = { ...st[k], until: now + 86400e3, why: `${String(st[k].why || '').replace(/ · 쉬는 동안.*$/, '')} · 쉬는 동안 막힌 ${gs.length}건도 평균 ${gAvg}%` }; save('entryOff', st); return off(); } // 👻 여전히 확실히 나쁨 → 하루 더
    st[k] = { reset: st[k].until }; save('entryOff', st); // 유령이 모자람 → 예전처럼 쉬는 기간 끝에 다시 켜고 새로 채점
  }
  const a = trades().filter(t => t.mode === cfg.mode && !t.gone && !t.dk?.loose /* 🚀④ 완화 매수는 유형 쉼에 안 셈 */ && isType(t, k) && Date.parse(t.at) > sinceOf(k, st)).slice(-ENTRY.recent);
  if (a.length < ENTRY.minN) return null;
  const xs = a.map(t => t.pct || 0), avg = +(xs.reduce((s, x) => s + x, 0) / a.length).toFixed(2);
  if (!(tOf(xs) < ENTRY.offT)) return null; // 평균이 마이너스여도 흔들림 안이면 유지
  st[k] = { until: now + ENTRY.offDays * 86400e3, at: now, why: `최근 ${a.length}번 평균 ${avg}%` };
  save('entryOff', st);
  return off();
}
// 🛡 보호 장치 성적: 규칙이 막은 순간(자동으로 풀린 뒤엔 '막았을' 순간)마다 👻 유령을 남겨 1시간 뒤 1분봉으로 채점 (비용 뺌)
//  연속 손실·며칠 낙폭은 그때 시세 1등 후보, 쿨다운·자주 잃는 코인은 그 코인을 샀다면. 규칙마다 최근 PROT.recent건 중
//  채점된 게 PROT.minN건 이상이고 날짜로 묶은 평균이 플러스 · t ≥ 📋 전체 기준 · 새 날짜로 2번 연속이면 그 규칙을 자동으로 풂 (v176 검사 · protgate.js). 풀린 동안에도 유령은 계속 쌓여 평균이 마이너스(t < 0)가 되면 다시 켬
export const PROT = { minN: 30, recent: 60, everyMin: 15 };
export const PROT_LABEL = { streak: '연속 손실 쉬기', cool: '손실 코인 쿨다운', week: '자주 잃는 코인', dd: '며칠 낙폭' };
const protMode = m => (m === 'live' || m === 'hand' ? m : 'dry');
const protPct = (rule, m, gs) => gs.filter(g => g.kind === 'protect' && g.type === rule && protMode(g.mode) === m && Number.isFinite(g.pct)).slice(-PROT.recent).map(g => g.pct);
const meanOf = xs => xs.reduce((s, x) => s + x, 0) / xs.length;
// 👻 기록 (g: engine.ghostOf 결과, 없으면 안 남김 · 같은 코인·같은 규칙은 30분에 한 번). off: 풀린 규칙이 '막았을' 순간
export function protGhost(g, rule, off = false, now = Date.now()) { return g && g.mode !== 'hand' ? addGhost({ ...g, kind: 'protect', type: rule, ...(off ? { off: 1 } : {}) }, now, PROT_GHOST) : null; }
// 막은 횟수 (연속 손실·며칠 낙폭: 건너뛴 정기 분석 · 쿨다운·자주 잃는 코인: 회의 후보에서 뺀 횟수)
export function protCount(rule, mode) { const c = load('protN', {}), m = protMode(mode); (c[m] ||= {})[rule] = (c[m][rule] || 0) + 1; save('protN', c); }
// 지금 풀린 규칙 { off: { streak: true, ... }, changed: [{ rule, off, at, n, avg }] } — 판단할 때 상태를 저장
// 🔧 v176 검사: 풀기 증명은 protgate.js 가 끼워 넣음 (journal → numbers 순환 import 를 피함) · 없으면 새로 풀지 않음 (다시 켜기만)
let protStepFn = null;
export const setProtStep = f => { protStepFn = typeof f === 'function' ? f : null; };
const protKeep = (s0, gs, xs, now, tf, minN) => { const s = { ...(s0 || {}) }; if (s.off && xs.length >= minN && tf(xs) < 0) { Object.assign(s, { off: false, at: now, from: now }); return { s, change: { off: false, why: 't' } }; } return { s, change: null }; };
export function protState(cfg, now = Date.now(), gs = ghosts(PROT_GHOST)) {
  const m = protMode(cfg.mode), all = load('protOff', {}), st = all[m] || {}, changed = [];
  if (cfg.protectAuto === false) return { off: {}, changed };
  let dirty = false;
  for (const rule of Object.keys(PROT_LABEL)) {
    // 🔧 v176 검사: 풀기는 📋 전체 기준 날짜 증명 + 2번 연속 · 풀린 뒤 시험 기간 (protgate.js) · 다시 켜기(t < 0)는 그대로
    const mine = gs.filter(g => g.kind === 'protect' && g.type === rule && protMode(g.mode) === m && Number.isFinite(g.pct)).sort((a, b) => a.at - b.at), xs = mine.slice(-PROT.recent).map(g => g.pct);
    const before = JSON.stringify(st[rule] || null), { s, change } = (protStepFn || protKeep)(st[rule], mine, xs, now, tOf, PROT.minN);
    if (change) {
      const P = change.why === 'prob' ? { n: s.pB, avg: s.pm } : change.off ? { n: s.chk?.n, avg: s.chk?.m } : { n: xs.length, avg: xs.length ? +meanOf(xs).toFixed(2) : null };
      Object.assign(s, { n: P.n, avg: P.avg, why: change.why }); changed.push({ rule, ...s });
    }
    if (JSON.stringify(s) !== before) { st[rule] = s; dirty = true; }
  }
  if (dirty) { all[m] = st; save('protOff', all); }
  return { off: Object.fromEntries(Object.keys(PROT_LABEL).filter(r => st[r]?.off).map(r => [r, true])), changed };
}
export const protOff = (cfg, now = Date.now()) => protState(cfg, now).off;
// 🛡 카드: 규칙마다 막은 횟수 · 유령(샀다면) 평균 % · 지금 상태
export function protStats(mode, gs = ghosts(PROT_GHOST)) {
  const m = protMode(mode), st = load('protOff', {})[m] || {}, cnt = load('protN', {})[m] || {};
  return Object.entries(PROT_LABEL).map(([rule, label]) => {
    const mine = gs.filter(g => g.kind === 'protect' && g.type === rule && protMode(g.mode) === m), xs = protPct(rule, m, gs);
    return { rule, label, blocked: cnt[rule] || 0, ghosts: mine.length, wait: mine.filter(g => !Number.isFinite(g.pct) && !g.failed).length,
      n: xs.length, avg: xs.length ? +meanOf(xs).toFixed(2) : null, t: xs.length >= 2 ? +tOf(xs).toFixed(2) : null, off: !!st[rule]?.off, at: st[rule]?.at || null };
  });
}
