// 🔥 v219 급등 사냥 = 하준(TAPE · 체결·호가 · 코드 직원 · AI 0원 · 새 주소 0 · 이미 받는 빗썸 시세·체결·호가·1분봉만)
//  유진(데스크)의 🔥 급등 자리(v213)를 하준에게 옮김: 성적·쉼·한도를 데스크와 따로 (via 'hunt')
//  ① 하준(TAPE)이 찾음 (v225.1: 지훈 → 하준 · v213 찾기 그대로 · 1분마다 · 요청 0): 최근 10분 거래대금 제 평소 3배↑ · 1시간 거래대금 상위 50
//     · 늦은 추격 아님(10분 0~+3% · 30분 +5% 안) · 스테이블·BTC 아님 · 빗썸 유의 아님(목록 못 읽으면 안 넣음) · 호가 차이 ≤ 0.15%
//     · 빼기: 30분 동안 1.5배 아래 · 3시간 · 유의 → 같은 코인 2시간 쉼 · 최대 2개 · 데스크 정규 코인은 안 넣음
//  ② 하준이 정함 (5초마다 · 코인마다): 체결 확인 (60초 매수 체결 ≥ 60% · 60초 거래대금이 제 1분 중간값의 1.3배↑
//     · 매수 체결이 한 건에 몰리지 않음(가장 큰 한 건 ≤ 50%) · 호가 5칸 안 큰 매도벽 없음 · 버티는 위 매도벽 없음 · 매수 받침(매수 우위 ≥ −0.1 또는 매수벽)
//     · 값이 급등 VWAP(찾은 뒤 1분봉) 위) + 차트 확인 (손절은 구조(최근 1분봉 6개 저점·매수벽) 아래 ≤ 1.2% · 기대 ≥ 왕복 비용 × 1.5)
//     → 성안(BLITZ)이 공통 코드 매수 길(codeBuy via 'hunt')로 삼: 늘 ×0.5 (졸업 없음) · 🧱 벽으로 크기 안 키움
//  ③ 한도·쉼 (데스크와 따로): 동시 보유 2개 · 하루 20번 (st.day.hunt) · 전체 보유 수·하루 손실은 같이 씀 (block)
//     · 진 코인 15분 쉼 · 오늘 연속 3번 지면 오늘 쉼 · 최근 15번(5번↑) 합계 < 0 → 3일 쉼
//     · 급등 성적 관문 (최근 3일 실전 최근 6번 3번↑ 합계 < 0 · 최근 그림자 20줄 중 10줄↑ 평균 ≤ 0) → 안 삼 (찾기·그림자는 계속 → 풀릴 수 있음)
//  ④ 그림자: 하준이 안 산 신호도 '샀다면' 결과를 적음 (나중에 기준 고르기용) · 산 신호도 같이 (관문용)
//  ⚙ huntMode 'auto'(기본) | 'shadow'(그림자만) | 'off'
//  📈 v225.2 코드 민재 차트 점수: 판단마다 그림자에 적음 → 증명되면 기준 아래는 안 삼 (huntaro.js · ⚙ huntTaro)
//  📈 v225.6 점수 두 개 (기본 규칙 tcB · 배운 무게 tcL) 따로 적고 따로 증명 · 관문은 증명된 것 하나 (hs.tgs.use)
//  🔥🔒 v228.211 매수 조건 강화 (huntight.js · ⚙ huntTight): 상위 40 · 매수 체결 60% 하나로 · 고점 −0.5%·윗꼬리 40% · BTC 5분 −0.3% · 30건 · 2번 연속 · 탈락 태그 기록
//  손절·하루 손실·브레이커·거부권·잠금·block·호가/벽 관문·늦은 추격·codeBuy·lastNoOf·전체 보유 수는 하나도 안 풂
import { load, save, roWatch } from './store.js';
import { DP, hotStats, hotPick, hotPrune, hotChase, hotLeft } from './deskplus.js';
import { DK, flowStat, imbOf, deskStop, expNet, shStep, dsLoad, dsSave, dkLoad } from './desk.js';
import { wallsNow, wallEntry, wallFeed } from './wall.js';
import { bookNow, bookPut, topOf } from './book.js';
import { costOf } from './slippage.js';
import { capOf, suCapOf } from './setups.js';
import { normCandles } from './ta.js';
import * as J from './journal.js';
import { verdict as rbVerdict } from './robust.js'; // 🔧 v226.16 급등 전 기준 증명 (운 거르기)
import { dipMethods, dipTrim, dipCoins, dipRest, huntDipModeOf, huntDipText, isDipTr } from './huntdip.js'; // 🔥↘ v228.128 급등 뒤 첫 눌림 반등
import { YB, ybOn, ybBreak, ybSize, ybMark } from './yjbuy.js'; // 🚀 v228.220 돌파 즉시·봉 진행 중 작게
import { estKrw } from './yjfinal.js';
import { HT, HT_OLD, HT_TAG, htOn, htBtc, htCheck, htTake, htRows, htCard } from './huntight.js'; // 🔥🔒 v228.211 매수 조건 강화
import { taroMethods, huntTaroModeOf, huntTaroBlock, huntTaroGateOn, huntTaroPick, huntTaroText, tcText, tcText2, tcRowOf, TK_KO } from './huntaro.js'; // 📈 v225.2 급등 매수에 코드 민재

const fin = Number.isFinite;
const r2 = x => +(+x).toFixed(2), r3 = x => +(+x).toFixed(3);
const nm = m => String(m || '').replace(/^KRW-/, '');
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const med = xs => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), i = (s.length - 1) / 2; return (s[Math.floor(i)] + s[Math.ceil(i)]) / 2; };

export const HU = Object.freeze({
  hotN: DP.hotN, maxOpen: 2, maxDay: 20, half: 0.5, maxMin: DK.maxMin, beR: DK.beR,
  coolMs: 15 * 60e3, stopsDay: 3, /* v228: 2→3 대표님 요청 */ liveN: 15, liveMin: 5, restMs: 3 * 86400e3,
  gN: 6, gMin: 3, shMin: 10, gDays: 3, gRows: 20,
  // 하준 체결 확인
  winMs: 60e3, brMin: 0.6, burstK: 1.3, baseWin: 20, baseMin: 4, buyMin: 3, oneMax: 0.5, wallK: 3, supMin: -0.1, bookMs: 4e3, pxMs: 60e3, pxNow: 10e3, flHold: 2 * 60e3,
  // 차트 확인
  swingN: 6, vwapMin: 3, barsMs: 60e3, tR: 2.5, p0: 0.5, pk: 20, netK: 1.5, s0: 0.8,
  evalMs: 5e3, sigMs: 5 * 60e3, sayMs: 60e3, flKeep: 3000, keep: 400, openMax: 40, dayKeep: 14, saveMs: 30e3,
  key: 'huntSt',
});
export const HUNT_MODES = ['auto', 'shadow', 'off'];
export const huntModeOf = cfg => (HUNT_MODES.includes(cfg?.huntMode) ? cfg.huntMode : 'auto');
// 급등 사냥 거래·보유 (v213 데스크 🔥 자리 거래·보유도 하준 몫으로 셈)
export const isHunt = t => t?.via === 'hunt' || (t?.via === 'desk' && !!t.hot);
export const isHuntPos = p => p?.via === 'hunt' || (p?.via === 'desk' && !!p.dk?.hot);
const huntTr = (trades = [], mode = null) => (trades || []).filter(t => isHunt(t) && !t.gone && fin(t.pct) && (!mode || t.mode === mode)).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));

// ── 저장 ──────────────────────────────────────────────────────────────────
const empty = () => ({ hot: [], cool: {}, hist: [], days: {}, rows: [], open: [], mig: 0 });
export function huLoad() { try { const v = load(HU.key, null); return v && typeof v === 'object' && Array.isArray(v.hot) ? { ...empty(), ...v } : empty(); } catch { return empty(); } }
export function huSave(v) {
  try {
    const ks = Object.keys(v.days || {}).sort(); for (const k of ks.slice(0, Math.max(0, ks.length - HU.dayKeep))) delete v.days[k];
    v.rows = (v.rows || []).slice(-HU.keep); v.open = (v.open || []).slice(-HU.openMax); v.hist = (v.hist || []).slice(-20);
    dipTrim(v); // 🔥↘ v228.128
    if (v.trows) v.trows = v.trows.slice(-HT.keep); if (v.topen) v.topen = v.topen.slice(-HT.openMax); // 🔥🔒 v228.211
    if (v.nrows) v.nrows = v.nrows.slice(-HB.keep); if (v.nopen) v.nopen = v.nopen.slice(-HB.openMax); // 🔧 v226.16 급등 전 기준 그림자
    save(HU.key, v);
  } catch { /* 기록만 */ }
  return v;
}
// v213 데스크 🔥 자리 → 하준 상태로 옮김 (한 번 · 순수): 자리·쉼·기록 · 데스크 그림자 🔥 줄은 관문용 그림자로 복사 · 데스크 상태에서 지움
export function huMigrate(hs, ds = null, rows = []) {
  if (hs.mig) return false;
  const coins = ds?.coins || [];
  if (ds) {
    const seen = new Set((hs.hot || []).map(h => h.m));
    for (const h of ds.hot || []) if (h?.m && !coins.includes(h.m) && !seen.has(h.m)) { hs.hot.push({ ...h }); seen.add(h.m); }
    hs.hot = hs.hot.slice(0, HU.hotN);
    hs.cool = { ...(ds.hotCool || {}), ...(hs.cool || {}) };
    hs.hist = [...(ds.hotHist || []), ...(hs.hist || [])].slice(-20);
    delete ds.hot; delete ds.hotCool; delete ds.hotHist;
  }
  const old = (rows || []).filter(r => r?.hot && fin(r.net)).map(r => ({ t: r.t, m: r.m, net: r.net, win: r.win || 0, ok: 1, old: 1 }));
  if (old.length) hs.rows = [...old, ...(hs.rows || [])].slice(-HU.keep);
  hs.mig = 1;
  return true;
}

// 체결 기록 자르기 (시간 기준 · 🔧 v219 검사): 기준선 창(20분+2분) 밖은 버림 · 2분 넘은 것은 1초 묶음으로 줄임 · 그래도 많으면 오래된 것부터
export function huFlCut(f, now = Date.now(), P = HU) {
  const old = now - (P.baseWin + 2) * P.winMs, hold = now - P.flHold, keep = [], sec = new Map();
  for (const x of f) {
    if (x.t < old) continue;
    if (x.t >= hold) { keep.push(x); continue; }
    const k = Math.floor(x.t / 1e3) * 1e3, g = sec.get(k); if (g) { g.v += x.v; g.p = x.p; } else sec.set(k, { t: k, v: x.v, b: -1, p: x.p });
  }
  const out = [...sec.values(), ...keep].sort((a, b) => a.t - b.t);
  if (out.length > 4 * P.flKeep) out.splice(0, out.length - 4 * P.flKeep);
  f.length = 0; f.push(...out); return f;
}

// ── ② 하준 체결 확인 (순수) ───────────────────────────────────────────────
// buf [{t, v(원), b(1 매수 · 0 매도 · −1 모름), p}] · units 호가 (위 5칸) · W 버티는 벽 · px 지금 값 · vwap 급등 VWAP
//  🔧 v226.16 base: 급등 전 1분 거래대금 중간값(원)을 주면 그걸 평소로 씀 (찾은 뒤 체결로 재던 평소 · 4분 못 보는 때 없음) · 없으면 예전대로
export function huntTape({ buf = [], units = null, W = null, px = 0, vwap = null, now = Date.now(), base = null } = {}, P = HU) {
  const out = { ok: false, why: '', br: null, x: null, one: null, imb: null, wallP: 0, up: null };
  const no = why => ({ ...out, why });
  const fs = flowStat(buf || [], now, P.winMs); out.br = fs.br; out.val = fs.val;
  if (!(fs.val > 0)) return no('최근 60초 체결 없음');
  if (!(fin(fs.br) && fs.br >= P.brMin)) return no(`매수 체결 ${fs.br == null ? '—' : Math.round(fs.br * 100) + '%'} < ${Math.round(P.brMin * 100)}%`);
  let md;
  if (fin(base) && base > 0) md = base;
  else {
    const t0 = buf.length ? buf[0].t : now, ws = [];
    for (let j = 1; j <= P.baseWin; j++) { const a = now - (j + 1) * P.winMs, b = now - j * P.winMs; if (a < t0 - 1e3) break; let v = 0; for (const x of buf) if (x.t > a && x.t <= b) v += x.v; ws.push(v); }
    if (ws.length < P.baseMin) return no(`체결 기록 부족 (${ws.length}/${P.baseMin}분)`);
    md = med(ws);
  }
  out.x = md > 0 ? r2(fs.val / md) : 99;
  if (!(out.x >= P.burstK)) return no(`체결 몰림 ${out.x}배 < ${P.burstK}배`);
  const buys = buf.filter(x => x.b === 1 && x.t > now - P.winMs && x.t <= now && x.v > 0), bv = buys.reduce((a, x) => a + x.v, 0);
  if (buys.length < P.buyMin || !(bv > 0)) return no(`매수 체결 ${buys.length}건뿐`);
  out.one = r2(Math.max(...buys.map(x => x.v)) / bv);
  if (out.one > P.oneMax) return no(`큰 매수 한 건이 ${Math.round(out.one * 100)}% (한 번 몰림)`);
  const U = (units || []).slice(0, 5), bidV = [], askV = [];
  for (const u of U) { const bp = +(u?.bid_price ?? u?.bp), bs = +(u?.bid_size ?? u?.bs), ap = +(u?.ask_price ?? u?.ap), as = +(u?.ask_size ?? u?.as); if (bp > 0 && bs > 0) bidV.push(bp * bs); if (ap > 0 && as > 0) askV.push(ap * as); }
  if (!bidV.length || !askV.length) return no('호가 모름');
  const bAvg = bidV.reduce((a, b) => a + b, 0) / bidV.length, big = askV.find(a => a >= P.wallK * bAvg);
  if (big) return no(`위 매도벽 (호가 5칸 안 ${Math.round(big / 1e4).toLocaleString()}만 원 · 매수 평균 ${P.wallK}배↑)`);
  if (!W?.fresh) return no('버티는 벽 모름 (호가 기록 없음)'); // 🔧 v219 검사: 벽을 모르면 안 삼
  const wE = px > 0 ? wallEntry(W, px, {}) : null;
  if (wE?.block) return no(wE.block);
  out.wallP = wE?.w || 0; out.imb = imbOf(U);
  if (!(fin(out.imb) && out.imb >= P.supMin) && !out.wallP) return no(`매수 받침 없음 (매수 우위 ${out.imb ?? '—'})`);
  if (!(vwap > 0) || !(px > 0)) return no('급등 VWAP 모름');
  out.up = r2((px / vwap - 1) * 100);
  if (px < vwap) return no(`값이 급등 VWAP 아래 (${out.up}%)`);
  return { ...out, ok: true };
}
export const tapeText = t => `체결 매수 ${Math.round((t.br || 0) * 100)}% · 몰림 ${t.x}배 · 큰 한 건 ${Math.round((t.one || 0) * 100)}% · 매수 우위 ${t.imb ?? '—'}${t.wallP ? ' · 매수벽' : ''} · VWAP ${t.up >= 0 ? '+' : ''}${t.up}%`;
// 1분봉 [{at, o, h, l, c, v, val}] → 급등(찾은 때 since) 뒤 VWAP · 짧으면 최근 10개
export function huntVwap(bars = [], since = 0, P = HU) {
  let sel = (bars || []).filter(b => b.at >= since - 60e3);
  if (sel.length < P.vwapMin) sel = (bars || []).slice(-10);
  if (sel.length < 3) return null;
  let val = 0, vol = 0; for (const b of sel) { const v = +b.v, x = +b.val > 0 ? +b.val : v * (b.h + b.l + b.c) / 3; if (v > 0 && x > 0) { vol += v; val += x; } }
  return vol > 0 && val > 0 ? val / vol : null;
}
// 맞을 확률 (실전 + 산 그림자 · 0.5 쪽으로 20줄 줄임)
export function huntP(trades = [], rows = [], mode = null, P = HU) {
  const T = huntTr(trades, mode), R = (rows || []).filter(r => r?.ok && fin(r.net));
  const w = T.filter(t => t.pct > 0).length + R.filter(r => r.win).length, n = T.length + R.length;
  return r3((w + P.pk * P.p0) / (n + P.pk));
}
// 차트 확인: 손절 구조(최근 1분봉 6개 저점 · 매수벽) 아래 ≤ 1.2% · 목표 2.5R · 기대 ≥ 비용 × 1.5
export function huntPlan({ bars = [], ask = 0, sp = 0, rt = 0.2, cap = 1.2, wallP = 0, p = HU.p0 } = {}, P = HU) {
  if (!(ask > 0)) return { no: '값 모름' };
  if (!bars || bars.length < P.swingN) return { no: '1분봉 없음' };
  const L = bars.slice(-P.swingN), swing = Math.min(...L.map(b => b.l)), A = bars.slice(-14), atr = A.reduce((a, b) => a + (b.c > 0 ? (b.h - b.l) / b.c * 100 : 0), 0) / A.length;
  const sto = deskStop({ px: ask, atrPct: atr, sK: 1, swingLow: swing, wallP, sp, rt, cap });
  if (sto.no) return { no: sto.no, far: sto.far };
  const tg = r3(P.tR * sto.stopPct), en = expNet(p, sto.stopPct, tg, rt), need = r3(rt * P.netK);
  return { stopPct: sto.stopPct, tg, en, need, p, src: sto.src, ok: en >= need };
}

// ── 🔧 v226.16 급등 전 기준 (그림자 → 증명 + ⚙ 켬일 때만 실전) ─────────────────────
//  예전: 평소 체결량을 찾은 뒤(이미 급등 중) 체결로 잼 → 평소 5.5배 코인도 '1.1배'로 거절 · 찾은 뒤 4분은 판단 못 함
//  새: 찾기(h.at) 10분 전보다 앞 1분봉 20개 거래대금 중간값 = 진짜 평소 → 찾자마자 판단
//  그림자: 새 판단이 '삼'이면 그때 매수호가로 샀다면을 실제 비용(costOf)으로 적음 (nopen → nrows · cur = 그때 예전 판단도 삼)
//  증명: 30줄↑ · 5일↑ · 평균(비용 뺌) > 0 · 같은 기간 예전 판단 '삼' 그림자 평균보다 나음 · 🧪 앞학습·뒤시험(운 거르기)
//  ⚙ huntBase 'shadow'(기본 · 기록만) | 'auto'(증명되면 실전에 씀 · 늘 ×0.5 · 다른 관문 그대로) | 'off'
export const HB = Object.freeze({ pre: 10 * 60e3, n: 20, min: 4, minRows: 30, minDays: 5, minIs: 15, minOos: 9, keep: 400, openMax: 40 });
export const HUNT_BASE_MODES = ['shadow', 'auto', 'off'];
export const huntBaseModeOf = cfg => (HUNT_BASE_MODES.includes(cfg?.huntBase) ? cfg.huntBase : 'shadow');
export function huntPreBase(bars = [], since = 0, P = HB) {
  const xs = (bars || []).filter(b => fin(b?.at) && b.at < since - P.pre).slice(-P.n).map(b => (+b.val > 0 ? +b.val : +b.v > 0 && +b.c > 0 ? +b.v * +b.c : null)).filter(x => x > 0);
  return xs.length >= P.min ? med(xs) : null;
}
const avgNet = a => (a.length ? r3(a.reduce((x, r) => x + r.net, 0) / a.length) : null);
export function huntBaseProof(hs = huLoad(), P = HB) {
  const R = (hs?.nrows || []).filter(r => fin(r?.net) && fin(r?.t)), days = new Set(R.map(r => kstDay(r.t))).size;
  const t0 = R.length ? Math.min(...R.map(r => r.t)) : Infinity, C = (hs?.rows || []).filter(r => r?.ok && !r.bu && fin(r.net) && fin(r.t) && r.t >= t0); // 🔧 검사: 새 기준으로 판단한 줄(bu)은 '예전 판단'에서 뺌 (증명 뒤 켜졌다 꺼졌다 하던 것)
  const mN = avgNet(R), mC = avgNet(C), base = { n: R.length, days, mN, mC, cN: C.length };
  if (R.length < P.minRows || days < P.minDays) return { ...base, st: 'few', ok: false, why: `표본 ${R.length}/${P.minRows}줄 · ${days}/${P.minDays}일` };
  if (!(mN > 0)) return { ...base, st: 'fail', ok: false, why: `평균 ${mN}% ≤ 0` };
  if (mC != null && !(mN > mC)) return { ...base, st: 'fail', ok: false, why: `평균 ${mN}% ≤ 예전 판단 ${mC}%` };
  const v = rbVerdict(R.map(r => ({ t: r.t, net: r.net })), { minN: P.minRows, minIs: P.minIs, minOos: P.minOos });
  return v.ok ? { ...base, st: 'ok', ok: true, why: `평균 ${mN}% > 예전 ${mC ?? '—'}% · ${v.why}` } : { ...base, st: v.st === 'few' ? 'few' : 'fail', ok: false, why: v.why };
}
export function huntBaseText(cfg = {}, hs = huLoad()) {
  const md = huntBaseModeOf(cfg); if (md === 'off') return '⚙ 끔';
  const p = huntBaseProof(hs), pc = v => (fin(v) ? `${v > 0 ? '+' : ''}${v}%` : '—');
  return `그림자 ${p.n}줄 ${p.days}일 · 평균 ${pc(p.mN)} vs 예전 ${pc(p.mC)} · ${p.ok ? (md === 'auto' ? '✓ 증명 · 실전에 씀' : '✓ 증명 (⚙ 켜면 실전)') : `${p.st === 'few' ? '🧪 ' : '✗ '}${p.why}`}`;
}

// ── ③ 쉼·관문 (순수) ──────────────────────────────────────────────────────
// 진 코인 15분 · 오늘 연속 3번 짐 → 오늘 · 최근 15번(5번↑) 합계 < 0 → 3일 · 없으면 null
//  🔧 점검: 3일 쉼은 🔥↘ 첫 눌림 거래를 뺌 (첫 눌림은 자기 3일 쉼 dipRest) · 오늘 연속 손절·코인 15분은 같이 봄 · pids: 첫 눌림 보유 id
export function huntRest(trades = [], m = null, now = Date.now(), mode = null, P = HU, pids = null) {
  const T = huntTr(trades, mode); if (!T.length) return null;
  const T0 = T.filter(t => !isDipTr(t, pids)), last = T0.at(-1), la = last ? Date.parse(last.at) : -Infinity, L = T0.slice(-P.liveN), sum = L.reduce((a, t) => a + t.pct, 0);
  if (last && L.length >= P.liveMin && sum < 0 && now < la + P.restMs) return { until: la + P.restMs, why: `🔥 급등 사냥 최근 ${L.length}번 합계 ${r2(sum)}% → 3일 쉼`, kind: '3d' };
  const D = T.filter(t => kstDay(Date.parse(t.at)) === kstDay(now));
  if (D.length >= P.stopsDay && D.slice(-P.stopsDay).every(t => t.pct < 0)) return { until: Date.parse(kstDay(now) + 'T00:00:00+09:00') + 86400e3, why: `🔥 급등 사냥 오늘 연속 ${P.stopsDay}번 손절 → 오늘 쉼`, kind: 'day' };
  if (m) { const lm = T.filter(t => t.market === m).at(-1); if (lm && lm.pct < 0 && now - Date.parse(lm.at) < P.coolMs) return { until: Date.parse(lm.at) + P.coolMs, why: '손절 뒤 15분 쉼', kind: 'cool' }; }
  return null;
}
// 급등 성적 관문 → '' | 이유 (실전 최근 6번 3번↑ 합계 < 0 · 산 그림자 10줄↑ 평균 ≤ 0)
//  🔧 v219 검사: 실전은 최근 3일만 · 그림자는 최근 20줄만 (관문이 닫혀도 찾기·그림자는 계속 → 영원히 안 닫힘)
export function huntGate(trades = [], rows = [], mode = null, P = HU, now = Date.now(), pids = null) { // 🔧 점검: 🔥↘ 첫 눌림 거래는 뺌 (자기 관문 따로)
  const T = huntTr(trades, mode).filter(t => !isDipTr(t, pids) && now - Date.parse(t.at) < P.gDays * 86400e3).slice(-P.gN), ts = T.reduce((a, t) => a + t.pct, 0);
  if (T.length >= P.gMin && ts < 0) return `🔥 급등 실전 최근 ${T.length}번 합계 ${r2(ts)}%`;
  const R = (rows || []).filter(r => r?.ok && fin(r.net)).slice(-P.gRows);
  if (R.length >= P.shMin) { const mm = R.reduce((a, r) => a + r.net, 0) / R.length; if (!(mm > 0)) return `🔥 급등 그림자 ${R.length}줄 평균 ${r3(mm)}%`; }
  return '';
}

// ── 화면 ──────────────────────────────────────────────────────────────────
export function huntBoardText(cfg = {}, hs = huLoad(), trades = [], now = Date.now()) {
  const md = huntModeOf(cfg);
  if (md === 'off') return '🔥 급등 사냥(하준): ⚙ 끔';
  const n = (hs.hot || []).filter(h => now - (h.at || 0) < DP.maxMs).length, T = huntTr(trades, cfg.mode).filter(t => kstDay(Date.parse(t.at)) === kstDay(now));
  return `🔥 급등 사냥: 지금 ${n}개 · 오늘 ${T.length}번 · 승 ${T.filter(t => t.pct > 0).length} · 합계 ${r2(T.reduce((a, t) => a + t.pct, 0))}%${md === 'shadow' ? ' · ⚙ 그림자만' : ''}`;
}
// 하준 카드 (🔥 급등 사냥)
export function huntCardHtml({ cfg = {}, hs = huLoad(), trades = [], names = {}, esc = s => String(s ?? ''), now = Date.now() } = {}) {
  const pc = v => (fin(v) ? `${v > 0 ? '+' : ''}${(+v).toFixed(2)}%` : '—'), md = huntModeOf(cfg);
  const hot = (hs.hot || []).filter(h => h?.m && now - (h.at || 0) < DP.maxMs), d = hs.days?.[kstDay(now)] || {};
  const rest = huntRest(trades, null, now, cfg.mode, HU, hs.dpids), gate = huntGate(trades, hs.rows, cfg.mode, HU, now, hs.dpids);
  const R = (hs.rows || []).filter(r => fin(r.net)), ok = R.filter(r => r.ok), no = R.filter(r => !r.ok), avg = a => (a.length ? a.reduce((s, r) => s + r.net, 0) / a.length : null);
  const rows = hot.map(h => `<tr><td>🔥 ${esc(names[h.m] || nm(h.m))}</td><td>${esc(`평소 ${h.x}배${fin(h.xNow) ? ` → 지금 ${h.xNow}배` : ''}`)}</td><td>${esc(`남은 ${hotLeft(h, now)}분${h.lowAt ? ` · 식는 중 ${Math.round((now - h.lowAt) / 60e3)}/${DP.fadeMs / 60e3}분` : ''}`)}</td><td>${esc(fin(h.tcB) || fin(h.tcL) ? tcText2(h.tcB, h.tcL) : fin(h.tc) ? tcText(h.tc) : '—')}</td></tr>`).join('');
  return `<p class="note">${esc(huntBoardText(cfg, hs, trades, now))} · 코드 · AI 0원</p>`
    + `<p class="note">${md === 'off' ? '⚙ 꺼짐' : md === 'shadow' ? '⚙ 그림자만 (실제로 안 삼)' : `✓ 켬 · 늘 ×${HU.half} · 동시 ${HU.maxOpen}개 · 하루 ${HU.maxDay}번`}${rest ? ` · 😴 ${esc(rest.why)}` : ''}${gate ? ` · ⛔ ${esc(gate)}` : ''}</p>`
    + `<p class="note">${esc(`🔧 급등 전 기준 (v226.16): ${huntBaseText(cfg, hs)}`)}</p>`
    + `<p class="note">${esc(huntDipText(cfg, hs, now))}</p>` // 🔥↘ v228.128 첫 눌림 반등
    + `<p class="note">${esc(huntTaroText(cfg, hs))}${huntTaroModeOf(cfg) === 'off' ? '' : ' (1시간 추세 없음 · 회의 민재 점수와 다름)'}</p>`
    + htCard(cfg, hs, huntTr(trades, cfg.mode).filter(t => !isDipTr(t, hs.dpids))) // 🔥🔒 v228.211
    + `<p class="note">오늘: 찾음 ${d.found || 0} · 하준 확인 ${d.ok || 0} · 안 삼 ${d.rej || 0} · 산 것 ${d.buy || 0} · 그림자: 확인 ${ok.length}줄 ${pc(avg(ok))} · 안 산 것 ${no.length}줄 ${pc(avg(no))}</p>`
    + (rows ? `<table class="sb"><tr><th>코인</th><th>거래대금</th><th>남은 시간</th><th>민재 차트</th></tr>${rows}</table>` : '<p class="none">지금 급등 코인 없음 (하준이 1분마다 찾음)</p>')
    + `<p class="note">하준 찾기: 10분 거래대금 평소 ${DP.burstX}배↑ · 상위 ${htOn(cfg) ? HT.topN : DP.topN} · 늦은 추격 아님 · 유의·스테이블 아님 · 호가 차이 ≤ ${DP.spMax}% → 하준 확인: 60초 매수 체결 ≥ ${Math.round(HU.brMin * 100)}% · 몰림 ${HU.burstK}배↑ · 한 건 ≤ ${Math.round(HU.oneMax * 100)}% · 매도벽 없음·매수 받침 · VWAP 위 · 손절 ≤ 1.2% · 기대 ≥ 비용×${HU.netK}</p>`;
}

// ── 엔진 메서드 ────────────────────────────────────────────────────────────
export const methods = {
  ...taroMethods, // 📈 v225.2
  ...dipMethods, // 🔥↘ v228.128 첫 눌림 반등
  huntRO() { try { return !!this.roOn || roWatch(); } catch { return !!this.roOn; } },
  huntS() {
    if (this.huS) return this.huS;
    const hs = huLoad();
    if (!hs.mig) {
      let ds = null, rows = []; try { ds = this.deskS ? this.deskS() : dsLoad(); } catch { ds = null; }
      try { rows = (this.deskL ? this.deskL() : dkLoad()).rows || []; } catch { rows = []; }
      if (huMigrate(hs, ds, rows) && !this.huntRO()) { huSave(hs); try { J.entryRecheck?.('desk'); } catch { /* 다음 */ } try { if (ds) { if (this.deskSaveS) this.deskSaveS(ds); else dsSave(ds); } } catch { /* 다음에 */ } }
    }
    return (this.huS = hs);
  },
  huntSave(force = false, now = Date.now()) { if (this.huntRO()) return false; if (!force && now - (this.huSavedAt || 0) < HU.saveMs) { this.huDirty = true; return false; } this.huSavedAt = now; this.huDirty = false; huSave(this.huntS()); return true; },
  huntOn() { return huntModeOf(this.cfg) !== 'off' && this.cfg?.mode !== 'hand'; },
  huntHot(now = Date.now()) { try { return (this.huntS().hot || []).filter(h => h?.m && now - (h.at || 0) < DP.maxMs); } catch { return []; } },
  huntCodes() { try { return this.huntOn() ? [...new Set([...this.huntHot().map(h => h.m), ...this.huntDipCodes()])] : []; } catch { return []; } }, // 🔥↘ v228.128 눌림 지켜보는 코인도 실시간
  huntBoard(now = Date.now()) { let tr = []; try { tr = J.trades(); } catch { tr = []; } return huntBoardText(this.cfg, this.huntS(), tr, now); },
  huntDay(k, now = Date.now(), by = 1) { const hs = this.huntS(), d = ((hs.days ||= {})[kstDay(now)] ||= {}); d[k] = (d[k] || 0) + by; this.huDirty = true; },
  huntStats(now = Date.now()) { const C = this.huSt; if (C && now - C.at < 30e3 && now >= C.at) return C.s; this.huSt = { at: now, s: hotStats(this.polls || [], now) }; return this.huSt.s; },
  // 실시간 체결·호가 한 건 (넣기만)
  huntSee(t, now = Date.now()) {
    try {
      const m = t?.market; if (!m || !(this.huSet ||= new Set()).has(m)) return;
      const px = +t.price, vol = +t.vol || 0, f = ((this.huFl ||= {})[m] ||= []);
      if (!(px > 0)) return; // 🔧 v219 검사: 값 없는 체결로 그림자 저가·고가를 NaN 으로 만들지 않음
      if (vol > 0) { const at = t.at || now; f.push({ t: at, v: px * vol, b: t.ab === 'BID' ? 1 : t.ab === 'ASK' ? 0 : -1, p: px }); if (f.length > 2 * HU.flKeep) huFlCut(f, at); }
      const x = ((this.huPx ||= {})[m] ||= { lo: px, hi: px }); if (!(x.lo > 0) || px < x.lo) x.lo = px; if (!(x.hi > 0) || px > x.hi) x.hi = px;
    } catch { /* 기록만 */ }
  },
  huntBook(b) { try { if ((this.huSet ||= new Set()).has(b?.market)) { const at = b.at || Date.now(); (this.huBk ||= {})[b.market] = { units: b.units, at }; wallFeed(b.market, b.units, at); } } catch { /* 기록만 */ } }, // 🔧 v219 검사: 급등 코인은 버티는 벽 기록을 늘 채움 (모르면 안 삼)
  // 판단용 지금 값: 10초 안 시세 → 10초 안 호가 중간값 → 0 (모름)
  huntPx(m, now = Date.now()) {
    const pa = this.pxAt?.[m]; if (pa && now - pa.at <= HU.pxNow && this.prices?.[m] > 0) return this.prices[m];
    const b = this.huBk?.[m], top = b && now - b.at <= HU.pxNow ? topOf(b.units) : null; return top ? (top.ask + top.bid) / 2 : 0;
  },
  // codeNo 의 급등 사냥 몫 ('' 이면 됨)
  huntNo(m, now = Date.now()) {
    if (this.huDipM === m) return this.huntDipNo(m, now); // 🔥↘ v228.128 첫 눌림 반등 매수 (한도 같이 · 관문 따로)
    const md = huntModeOf(this.cfg);
    if (md !== 'auto') return md === 'off' ? '🔥 급등 사냥 꺼짐' : '🔥 급등 사냥 그림자만';
    const h = this.huntHot(now).find(x => x.m === m); if (!h) return '🔥 급등 사냥 코인 아님';
    if ((this.openAll?.() || this.st.positions || []).filter(isHuntPos).length >= HU.maxOpen) return `🔥 급등 사냥 보유는 ${HU.maxOpen}개까지`;
    if ((this.st.day?.hunt || 0) >= HU.maxDay) return `오늘 🔥 급등 사냥 매수 ${HU.maxDay}번을 다 씀`;
    let tr; try { tr = J.trades(); } catch { return '성적 확인 실패'; }
    const r = huntRest(tr, m, now, this.cfg.mode, HU, this.huntS().dpids); if (r) return `😴 ${r.why}`;
    const g = huntGate(tr, this.huntS().rows, this.cfg.mode, HU, now, this.huntS().dpids); if (g) return g;
    const s = this.huntStats(now)?.[m] || null, px = this.huntPx(m, now); if (!(px > 0)) return '🔥 지금 값 모름 (10초 안 시세·호가 없음)'; // 🔧 v219 검사: 낡은 값으로 늦은 추격을 보지 않음
    const ch = hotChase(h, s, px); if (ch) return ch; // 살 때마다 늦은 추격 다시
    const wn = typeof this.deskWarnNo === 'function' ? this.deskWarnNo(m, now) : '빗썸 유의 목록을 못 읽음'; if (wn) return wn; // 못 읽으면 안 삼
    return '';
  },
  // 🔥↘ v228.128 첫 눌림 반등의 codeNo 몫: 급등 사냥 한도·쉼은 같이 (보유 2 · 하루 20 · 코인 15분·오늘 연속 3번 쉼) · 급등 성적 관문·3일 쉼 대신 첫 눌림 자기 관문 (실전 15번 → 3일) · 늦은 추격은 '고점 × 0.995 아래'로 이미 봄
  huntDipNo(m, now = Date.now()) {
    if (huntModeOf(this.cfg) !== 'auto') return '🔥 급등 사냥 실전 아님 (⚙ huntMode)';
    if (huntDipModeOf(this.cfg) !== 'auto') return '🔥↘ 첫 눌림 그림자만';
    if (!this.huntS().dlv?.on) return '🔥↘ 첫 눌림 아직 증명 전';
    if ((this.openAll?.() || this.st.positions || []).filter(isHuntPos).length >= HU.maxOpen) return `🔥 급등 사냥 보유는 ${HU.maxOpen}개까지`;
    if ((this.st.day?.hunt || 0) >= HU.maxDay) return `오늘 🔥 급등 사냥 매수 ${HU.maxDay}번을 다 씀`;
    let tr; try { tr = J.trades(); } catch { return '성적 확인 실패'; }
    const r = huntRest(tr, m, now, this.cfg.mode, { ...HU, liveMin: Infinity }); if (r) return `😴 ${r.why}`; // 코인 15분 · 오늘 연속 3번은 같이 · 3일 쉼은 첫 눌림 자기 것 (아래)
    const d = dipRest(tr, now, this.cfg.mode, this.huntS().dpids); if (d) return `😴 ${d.why}`;
    const wn = typeof this.deskWarnNo === 'function' ? this.deskWarnNo(m, now) : '빗썸 유의 목록을 못 읽음'; if (wn) return wn;
    return '';
  },
  // 5초마다 (기다리지 않음): 찾기(1분) · 그림자 걸음 · 하준 판단
  async huntTick(now = Date.now()) {
    try { if (this.ph?.().phase === 'off') return null; } catch { /* 시간 모름: 그대로 */ }
    if (!this.huntOn() || this.huntRO() || this.huBusy) return null;
    this.huBusy = true;
    try {
      if (typeof this.deskWarnLoad === 'function') await this.deskWarnLoad(now).catch(() => null);
      await this.huntScan(now).catch(() => null);
      this.huntStep(now);
      this.huntTaroTick(() => J.trades(), now); // 📈 v225.2 30초마다 · 점수 줄 +10 마다만 다시 판정
      const hot = this.huntHot(now); this.huSet = new Set([...hot.map(h => h.m), ...(this.huntS().open || []).map(s => s.m), ...(this.huntS().nopen || []).map(s => s.m), ...(this.huntS().topen || []).map(s => s.m), ...dipCoins(this.huntS())]);
      for (const h of hot) { try { await this.huntEval(h.m, now); } catch { /* 그 코인만 */ } }
      try { await this.huntDipTick(now); } catch { /* 🔥↘ v228.128 첫 눌림 반등 (그 판단만) */ }
      if (this.huDirty) this.huntSave(false, now);
      return hot.length;
    } finally { this.huBusy = false; }
  },
  // ① 하준: 1분마다 다듬기 → 찾기 (호가 차이는 넣을 때 한 번 조회)
  async huntScan(now = Date.now()) {
    if (now - (this.huScanAt || 0) < DP.scanMs || this.huScanBusy) return null;
    this.huScanAt = now; this.huScanBusy = true;
    try {
      const hs = this.huntS(), stats = hotStats(this.polls || [], now); this.huSt = { at: now, s: stats };
      let coins = []; try { coins = this.deskOn?.() ? [...(this.deskS?.().coins || [])] : []; } catch { coins = []; }
      const warned = m => !!this.dkWarn?.set?.has(m);
      const pr = hotPrune(hs.hot || [], stats, now, { coins, warned });
      hs.cool ||= {}; for (const k of Object.keys(hs.cool)) if (!(hs.cool[k] > now)) delete hs.cool[k];
      for (const d of pr.drop) if (d.cool) hs.cool[d.m] = now + DP.coolMs;
      let hot = pr.keep; const ins = [];
      let gate = ''; try { gate = huntGate(J.trades(), hs.rows, this.cfg?.mode, HU, now, hs.dpids); } catch { gate = '성적 확인 실패'; }
      if (stats && hot.length < HU.hotN) { // 🔧 v219 검사: 관문이 닫혀도 찾음 (그림자가 쌓여야 풀림 · 사는 건 huntNo 가 막음)
        const warnNo = m => (typeof this.deskWarnNo === 'function' ? this.deskWarnNo(m, now) : '빗썸 유의 목록을 못 읽음');
        const cs = hotPick(stats, { hot, cool: hs.cool, coins, now, warnNo }, htOn(this.cfg) ? { ...DP, topN: HT.topN } : DP).slice(0, 4);
        if (cs.length) {
          const sp = {};
          try { for (const o of (await this.api.orderbook(cs.map(c => c.m))) || []) { const u = o?.orderbook_units?.[0], a = +u?.ask_price, b = +u?.bid_price; if (a > 0 && b > 0 && a >= b) sp[o.market] = (a - b) / ((a + b) / 2) * 100; } } catch { /* 모르면 안 넣음 */ }
          for (const c of cs) { if (hot.length >= HU.hotN) break; if (!(fin(sp[c.m]) && sp[c.m] <= DP.spMax + 1e-9)) continue; const h = { m: c.m, at: now, base: c.base, x: c.x, r10: c.r10, sp: r3(sp[c.m]), lowAt: 0, ...(c.px > 0 ? { px0: c.px } : {}) }; hot = [...hot, h]; ins.push(h); }
        }
      }
      const changed = pr.drop.length || ins.length || JSON.stringify(hot.map(h => [h.m, h.lowAt])) !== JSON.stringify((hs.hot || []).map(h => [h.m, h.lowAt]));
      hs.hot = hot;
      if (pr.drop.length || ins.length) {
        (hs.hist ||= []).push(...ins.map(h => ({ at: now, m: h.m, in: 1, x: h.x })), ...pr.drop.map(d => ({ at: now, m: d.m, in: 0, why: d.why })));
        for (const d of pr.drop) for (const k of ['huFl', 'huBk', 'huC', 'huBars', 'huTc']) if (this[k] && (k === 'huC' || !dipCoins(hs).includes(d.m))) delete this[k][d.m]; // 🔥↘ 첫 눌림이 지켜보는 코인은 체결·호가·1분봉 유지 (끝나면 huntDipFree 가 지움)
        for (const d of pr.drop) if (this.huPx && ![...(hs.open || []), ...(hs.nopen || []), ...(hs.topen || [])].some(s => s.m === d.m) && !dipCoins(hs).includes(d.m)) delete this.huPx[d.m]; // 🔧 v226.15 그림자가 안 열린 코인은 저가·고가 메모도 지움 (안 지우면 쌓여 5초마다 계속 돎)
        if (ins.length) this.huntDay('found', now, ins.length);
        this.huSet = new Set([...hot.map(h => h.m), ...(hs.open || []).map(s => s.m), ...(hs.nopen || []).map(s => s.m), ...(hs.topen || []).map(s => s.m), ...dipCoins(hs)]);
        try { this.liveSync?.(); } catch { /* 다음 */ }
        for (const h of ins) this.ui?.say?.('TAPE', `🔥 ${this.names?.[h.m] || nm(h.m)} 급등 찾음: 최근 10분 거래대금 평소 ${h.x}배 · 10분 ${h.r10 > 0 ? '+' : ''}${h.r10}% → 체결·호가 확인 시작 (최대 3시간)`);
        for (const d of pr.drop) this.ui?.say?.('TAPE', `🔥 ${this.names?.[d.m] || nm(d.m)} 급등 목록에서 뺌 (${d.why})`);
      }
      if (changed) this.huntSave(true, now);
      return { ins: ins.map(h => h.m), out: pr.drop.map(d => d.m), gate };
    } finally { this.huScanBusy = false; }
  },
  // ④ 그림자 걸음 (산 것·안 산 것 모두 '샀다면')
  huntStep(now = Date.now()) {
    const hs = this.huntTg(); if (!hs.open?.length && !hs.nopen?.length && !hs.topen?.length) return 0;
    const P = this.huPx || {}, last = (this.polls || []).at?.(-1);
    let ch = false;
    for (const sh of [...(hs.open || []), ...(hs.nopen || []), ...(hs.topen || [])]) {
      const pa = this.pxAt?.[sh.m], px = pa && now - pa.at <= 2 * HU.pxMs && this.prices?.[sh.m] > 0 ? this.prices[sh.m] : last && now - last.at <= 3 * 60e3 ? +last.px?.[sh.m] || 0 : 0;
      if (!(px > 0)) { if (now - sh.at > (HU.maxMin + 10) * 60e3) { sh.st = 'done'; sh.net = null; ch = true; } continue; }
      const q = P[sh.m], was = sh.st; shStep(sh, { px, lo: q?.lo ?? px, hi: q?.hi ?? px, now, rt: sh.rt }); if (sh.st !== was) ch = true;
    }
    const live = new Set([...(this.huSet || []), ...[...(hs.open || []), ...(hs.nopen || []), ...(hs.topen || [])].filter(s => s.st !== 'done').map(s => s.m), ...dipCoins(hs)]); // v226.17 묶음: 🔧 v226.16 급등 전 기준 그림자(nopen) 코인도 저가·고가 메모 유지
    for (const m of Object.keys(P)) { if (!live.has(m)) { delete P[m]; continue; } const px = this.prices?.[m]; if (px > 0) P[m] = { lo: px, hi: px }; } // 🔧 v226.15 목록·그림자 둘 다 빠진 코인은 지움
    { const nd = (hs.nopen || []).filter(s => s.st === 'done'); if (nd.length) { hs.nopen = hs.nopen.filter(s => s.st !== 'done'); for (const s of nd) if (fin(s.net)) (hs.nrows ||= []).push({ t: s.at, m: s.m, net: s.net, win: s.win || 0, cur: s.cur ? 1 : 0, ...(fin(s.xn) ? { xn: s.xn } : {}), ...(fin(s.x0) ? { x0: s.x0 } : {}) }); ch = true; } } // 🔧 v226.16
    { const td = (hs.topen || []).filter(s => s.st === 'done'); if (td.length) { // 🔥🔒 v228.211 탈락 태그 결과
      hs.topen = hs.topen.filter(s => s.st !== 'done'); ch = true;
      for (const r of td.filter(s => fin(s.net)).flatMap(htRows)) { (hs.trows ||= []).push(r); const n = ((hs.htn ||= {})[r.tag] = (hs.htn[r.tag] || 0) + 1); if (n === HT.need) this.ui?.say?.('TAPE', `🔒 급등 사냥 '${HT_TAG[r.tag]}' 거름이 ${HT.need}건 모였어요 → 하준 카드에서 막길 잘했는지 볼 수 있어요`); }
    } }
    const done = (hs.open || []).filter(s => s.st === 'done');
    if (done.length) { hs.open = hs.open.filter(s => s.st !== 'done'); for (const s of done) if (fin(s.net)) { hs.rows.push({ t: s.at, m: s.m, net: s.net, win: s.win || 0, ok: s.ok ? 1 : 0, ...(s.bu ? { bu: 1 } : {}), ...(s.no ? { no: s.no } : {}), ...(fin(s.x) ? { x: s.x } : {}), ...(fin(s.br) ? { br: s.br } : {}), ...tcRowOf(s, hs) }); const R = hs.rows.at(-1), n = (hs.tgn ||= { B: 0, L: 0 }); if (s.ok && fin(R.tcB)) n.B = (n.B || 0) + 1; if (s.ok && fin(R.tcL)) n.L = (n.L || 0) + 1; } } // 📈 v225.6 민재 점수 두 개 (tgn: 점수마다 증명용 줄 누적)
    if (ch) this.huDirty = true;
    return done.length;
  },
  async huntUnits(m, now = Date.now()) {
    const b = this.huBk?.[m]; if (b && now - b.at <= HU.bookMs && b.units?.length) { try { wallFeed(m, b.units, b.at); } catch { /* 보조 */ } return b.units; }
    if (!this.api?.orderbook) return null;
    try {
      const o = ((await this.api.orderbook([m])) || []).find(x => x?.market === m); if (!o?.orderbook_units?.length) return null;
      (this.huBk ||= {})[m] = { units: o.orderbook_units, at: now };
      if (!bookNow(m, now)) bookPut(m, o.orderbook_units, now, 'rest');
      try { wallFeed(m, o.orderbook_units, now); } catch { /* 보조 · 🔧 v219 검사: 급등 확인은 벽을 늘 봄 (⚙ wallTrade 와 상관없음) */ }
      return o.orderbook_units;
    } catch { return null; }
  },
  // 📈 v225.2 1분봉 200개 (같은 요청 · 개수만 늘림 → 코드 민재 5분봉 40개) · 🔧 검사: 하준 VWAP·계획은 원래대로 마지막 60개만
  async huntBars(m, now = Date.now()) {
    const c = (this.huBars ||= {})[m]; if (c && now - c.at < HU.barsMs && !(htOn(this.cfg) && now - c.at > 5e3 && Math.floor((now - 2e3) / 60e3) !== Math.floor((c.at - 2e3) / 60e3))) return c.bars; // 🔥🔒 v228.211 새 1분봉이 끝나면(2초 뒤) 바로 다시 받음 (직전 봉 윗꼬리 · 1분에 한 번은 그대로)
    let bars = [];
    try { bars = normCandles((await this.api.candles(m, 1, 200)) || []).map(b => ({ at: Date.parse(String(b.t).slice(0, 19) + '+09:00'), o: b.open, h: b.high, l: b.low, c: b.close, v: b.volume, val: b.value })).filter(b => fin(b.at) && b.c > 0 && b.at <= now).sort((a, b) => a.at - b.at); } catch { bars = c?.bars || []; }
    this.huBars[m] = { at: now, bars }; return bars;
  },
  // 🔥🔒 v228.211 탈락 태그: 예전 조건은 다 통과했는데 새 거름이 막은 신호 → '샀다면' (코인·태그마다 5분에 한 번 · 기록만)
  huntRej(m, tags, x) {
    const hs = this.huntS(), A = ((this.huRj ||= {})[m] ||= {}), ks = tags.filter(k => x.at - (A[k] || 0) >= HU.sigMs); if (!ks.length) return 0;
    for (const k of ks) A[k] = x.at;
    (hs.topen ||= []).push({ at: x.at, m, bid: x.bid, ask: x.ask, mk: 1, s: x.s, tg: x.tg, rt: x.rt, st: 'wait', tags: ks, md: this.cfg?.mode === 'live' ? 'live' : 'dry' });
    if (hs.topen.length > HT.openMax) hs.topen.splice(0, hs.topen.length - HT.openMax);
    this.huSet?.add?.(m); this.huDirty = true; return ks.length;
  },
  // ② 하준 판단 (코인마다 5초에 한 번) → 그림자 (5분에 한 번 · 산 것·안 산 것 따로) · auto 면 성안이 삼
  async huntEval(m, now = Date.now()) {
    const h = this.huntHot(now).find(x => x.m === m); if (!h) return null;
    const C = ((this.huC ||= {})[m] ||= {});
    if (now - (C.evAt || 0) < HU.evalMs - 50) return null; C.evAt = now;
    const HTon = htOn(this.cfg), s1 = HTon ? htTake(C, now) : null, brk = () => { if (s1 && !s1.done) this.huntRej(m, ['twice'], s1); }; // 🔥🔒 v228.211 바로 앞 판단이 통과였나 · brk: 두 번째에 깨짐
    if (HTon && !this.huntS().htBak) { this.huntS().htBak = { at: now, old: { ...HT_OLD } }; this.huDirty = true; } // 예전 조건 백업 (한 번)
    const units = await this.huntUnits(m, now), top = topOf(units); if (!top) { brk(); return { no: '호가 모름' }; }
    const pa = this.pxAt?.[m], px = pa && now - pa.at <= HU.pxNow && this.prices?.[m] > 0 ? this.prices[m] : (top.ask + top.bid) / 2; // 🔧 v219 검사: 10초 넘은 시세면 새 호가 중간값
    const ch = hotChase(h, this.huntStats(now)?.[m] || null, px); if (ch) { brk(); return { no: ch, chase: 1 }; } // 늦은 추격은 신호 아님
    const all = await this.huntBars(m, now), bars = all.slice(-60), vwap = huntVwap(bars, h.at); // 🔧 검사: 하준 판단은 60개 그대로 (매매 안 바뀜)
    const tcOn = huntTaroModeOf(this.cfg) !== 'off', tcR = tcOn ? this.huntTaroOf(m, all, top.sp, now) : null, tB = tcR?.B ? tcR.B.s : null, tL = tcR?.L ? tcR.L.s : null, tlv = fin(tL) && tcR?.v ? tcR.v : null; // 📈 v225.6 코드 민재 점수 두 개 (이미 받은 1분봉 · 못 내면 null · 안 막음)
    if (tcOn) { h.tcB = tB; h.tcL = tL; delete h.tc; }
    const tcs = { B: tB, L: tL }, tw = tcR?.B?.why || '';
    const tape0 = huntTape({ buf: this.huFl?.[m] || [], units, W: wallsNow(m, now), px, vwap, now });
    const rt = costOf(m, this.cfg, { spreadPct: top.sp }), cap = Math.min(capOf(this.cfg), suCapOf(this.cfg));
    let tr = []; try { tr = J.trades(); } catch { tr = []; }
    const hs = this.huntTg();
    // 🔧 v226.16 급등 전 기준 (그림자): 같은 체결·호가로 평소만 급등 전 1분봉으로 · ⚙ 'auto' + 증명일 때만 실전 판단에 씀
    const bMd = huntBaseModeOf(this.cfg), pre = bMd === 'off' ? null : huntPreBase(all, h.at), tape2 = pre ? huntTape({ buf: this.huFl?.[m] || [], units, W: wallsNow(m, now), px, vwap, now, base: pre }) : null;
    let bUse = false; if (tape2 && bMd === 'auto') { try { bUse = huntBaseProof(hs).ok; } catch { bUse = false; } }
    const tape = bUse ? tape2 : tape0;
    const plan = huntPlan({ bars, ask: top.ask, sp: top.sp, rt, cap, wallP: tape.wallP, p: huntP(tr, hs.rows, this.cfg.mode) });
    let ok = !!(tape.ok && !plan.no && plan.ok), why = !tape.ok ? tape.why : plan.no ? plan.no : !plan.ok ? `기대 ${plan.en}% < ${plan.need}%` : '', hold = false;
    const ok0 = !!(tape0.ok && !plan.no && plan.ok), ok2 = !!(tape2?.ok && !plan.no && plan.ok);
    if (HTon) { // 🔥🔒 v228.211 새 거름 (예전 조건을 다 통과한 신호에만)
      if (!ok) brk();
      else {
        const pb = this.pxAt?.['KRW-BTC'], lv = pb && now - pb.at <= HU.pxNow ? +this.prices?.['KRW-BTC'] || 0 : 0;
        const f = htCheck({ bars, barsAt: this.huBars?.[m]?.at || 0, buf: this.huFl?.[m] || [], px, btc: htBtc(this.polls || [], lv, now), now });
        const snap = { at: now, bid: top.bid, ask: top.ask, s: plan.stopPct, tg: plan.tg, rt };
        if (f.tags.length) { ok = false; why = f.why; this.huntRej(m, f.tags, snap); }
        else { C.ht = { ...snap, done: s1 ? 1 : 0 }; if (!s1) { ok = false; hold = true; why = '1번째 확인 ✓ · 5초 뒤 한 번 더'; } }
      }
    }
    let bk = '', tapeE = tape, planE = plan; // 🚀 v228.220 돌파면 작게(×0.25) 바로: 'bo' 두 번째 확인 안 기다림 · 'mid' 체결 기록 4분 안 기다림 (급등 전 평소의 3배↑)
    if (!ok && HTon && ybOn(this.cfg) && huntModeOf(this.cfg) === 'auto' && ybBreak(all, px, now, this.huFl?.[m])) {
      if (hold) bk = 'bo';
      else if (/^체결 기록 부족/.test(tape.why)) {
        const base = huntPreBase(all, h.at), t3 = base ? huntTape({ buf: this.huFl?.[m] || [], units, W: wallsNow(m, now), px, vwap, now, base }) : null;
        if (t3?.ok && t3.x >= YB.x) {
          const p3 = huntPlan({ bars, ask: top.ask, sp: top.sp, rt, cap, wallP: t3.wallP, p: huntP(tr, hs.rows, this.cfg.mode) }), pb = this.pxAt?.['KRW-BTC'], lv = pb && now - pb.at <= HU.pxNow ? +this.prices?.['KRW-BTC'] || 0 : 0;
          if (!p3.no && p3.ok && !htCheck({ bars, barsAt: this.huBars?.[m]?.at || 0, buf: this.huFl?.[m] || [], px, btc: htBtc(this.polls || [], lv, now), now }).tags.length) { bk = 'mid'; tapeE = t3; planE = p3; }
        }
      }
    }
    if (ok2 && now - (C.nbAt || 0) >= HU.sigMs) { // 새 판단 '삼' → 그때 매수호가로 샀다면 (실제 비용 · 코인마다 5분에 한 번)
      C.nbAt = now; const s2 = plan.stopPct || HU.s0;
      (hs.nopen ||= []).push({ at: now, m, bid: top.bid, ask: top.ask, mk: 1, s: s2, tg: plan.tg || r3(HU.tR * s2), rt, st: 'wait', cur: ok0 ? 1 : 0, ...(fin(tape2.x) ? { xn: tape2.x } : {}), ...(fin(tape0.x) ? { x0: tape0.x } : {}) }); // xn·x0 = 새·예전 몰림 배수 (x 는 shStep 이 판 값으로 씀)
      if (hs.nopen.length > HB.openMax) hs.nopen.splice(0, hs.nopen.length - HB.openMax);
      this.huSet?.add?.(m); this.huDirty = true;
    }
    const name = this.names?.[m] || nm(m), k = ok ? 'okAt' : 'noAt';
    if (!hold && now - (C[k] || 0) >= HU.sigMs) { // 그림자 '샀다면' (코인마다 5분에 한 번)
      C[k] = now; const s = plan.stopPct || HU.s0;
      (hs.open ||= []).push({ at: now, m, bid: top.bid, ask: top.ask, mk: 1, s, tg: plan.tg || r3(HU.tR * s), rt, st: 'wait', ok: ok ? 1 : 0, ...(bUse ? { bu: 1 } : {}), ...(ok ? {} : { no: String(why).slice(0, 40) }), ...(fin(tape.x) ? { x: tape.x } : {}), ...(fin(tape.br) ? { br: tape.br } : {}), ...(tcOn ? { tcB: tB, tcL: tL, ...(tlv ? { tlv } : {}), ...(tw ? { tw } : {}) } : {}) });
      if (hs.open.length > HU.openMax) hs.open.splice(0, hs.open.length - HU.openMax);
      this.huSet?.add?.(m); this.huntDay(ok ? 'ok' : 'rej', now);
      try { this.fnLaneHit?.('hunt', 'sig'); if (ok) this.fnLaneHit?.('hunt', 'pass'); else this.fnLaneHit?.('hunt', null, why); } catch { /* 기록만 */ }
      if (now - (this.huSayAt || 0) >= HU.sayMs && !(ok && huntModeOf(this.cfg) === 'auto')) { this.huSayAt = now; const tt = tcOn ? ` · ${tcText2(tB, tL)}` : ''; this.ui?.say?.('TAPE', ok ? `🔥 ${name}: ${tapeText(tape)}${tt} → 확인 ✓ (그림자만 · 기록)` : `🔥 ${name}: 아직 안 삼 (${why})${tt}`); }
    }
    if ((ok || bk) && huntModeOf(this.cfg) === 'auto' && !(now - (C.tryAt || 0) < 15e3)) {
      C.tryAt = now;
      const gb = huntTaroBlock(this.cfg, hs, tcs); // 📈 v225.6 증명된 점수(기본 | 배운 무게)만: 그 점수가 기준 아래면 안 삼 (그림자는 위에서 이미 적음)
      if (gb) { const gp = huntTaroPick(this.cfg, hs, tcs), k = gp.k; try { this.fnLaneHit?.('hunt', null, gb); } catch { /* 기록만 */ } if (now - (C.tgSay || 0) >= HU.sayMs) { C.tgSay = now; this.ui?.say?.('TAPE', `🔥 ${name}: 체결 ✓ · ${tcText(gp.v)} (${TK_KO[gp.by]}${gp.by !== k ? ` · ${TK_KO[k]} 관문 예전 기준` : ''}) < 기준 ${gp.thr}점 → 안 삼`); } return { ok, why: gb, tape, plan, tcs, gated: 1 }; }
      const bt = this.huntTry(m, { ...(bk ? { bk } : {}), name, why: tapeText(tapeE), ask: top.ask, last: px, sp: top.sp, stopPct: planE.stopPct, tg: planE.tg, en: planE.en, tape: tapeE, h, units, ...(tcOn ? { tcB: tB, tcL: tL, tw } : {}) }, now);
      if (!bk) return bt;
      const br = await bt; if (br?.pos) { if (C.ht) C.ht.done = 1; } else C.tryAt = 0; // 못 사면 5초 뒤 두 번째 확인은 예전대로
      return br?.pos ? br : { ok, why: br?.no || why, tape, plan, tcs, ...(hold ? { hold: 1 } : {}) };
    }
    return { ok, why, tape, plan, tcs, ...(hold ? { hold: 1 } : {}) };
  },
  // 성안이 삼 (공통 코드 매수 길 · 늘 ×0.5 · 한 번에 하나)
  async huntTry(m, x, now = Date.now()) {
    if (this.huBuying) return { no: '다른 급등 매수 중' };
    const hs = this.huntTg(), tcs = { B: x.tcB, L: x.tcL }, gk = huntTaroGateOn(this.cfg, hs), gp = huntTaroPick(this.cfg, hs, tcs); // 🔧 검사: 실제 쓴 점수로 tg
    const no = huntTaroBlock(this.cfg, hs, tcs) || (this.codeNo?.(m, now, 'hunt') ?? '코드 매수 길 없음'); // 📈 v225.2 관문은 더 막기만
    if (no) { try { this.fnLaneHit?.('hunt', null, no); } catch { /* 기록만 */ } return { no }; }
    this.huBuying = true;
    const bkK = x.bk ? ybSize(estKrw(this, x.stopPct, 1, costOf(m, this.cfg, { spreadPct: x.sp }))) / HU.half : 1; // 🚀 v228.220 돌파·봉 중간은 더 작게 (×0.5 는 안 넘음)
    try {
      const depth = (() => { try { return (x.units || []).slice(0, 3).reduce((a, q) => a + (+q.ask_price || 0) * (+q.ask_size || 0), 0) || undefined; } catch { return undefined; } })();
      const r = await this.codeBuy({ noUp: 1, m, name: x.name, px: x.ask, last: x.last, stopPct: x.stopPct, targetPct: x.tg, via: 'hunt', tag: '🔥', who: 'TAPE', sizeK: HU.half * bkK, spread: x.sp, depth, ...(fin(x.tape?.br) ? { fb: Math.round(x.tape.br * 100) } : {}) /* 🔥🔒 v228.211 방금 본 60초 매수 체결 % */,
        text: `🔥 ${x.name}: ${x.why} → 하준이 삽니다 (급등 사냥 · ${x.bk ? `${x.bk === 'bo' ? '돌파 즉시' : '봉 진행 중'} 작게` : '늘'} ×${Math.round(HU.half * bkK * 100) / 100})`, thesis: `🔥 급등 사냥 (하준): ${x.why} · 기대 ${x.en}%`,
        extra: { maxMin: HU.maxMin, beR: HU.beR, hu: { ...(htOn(this.cfg) ? { ht: 1 } : {}), ...(x.bk ? { bk: x.bk } : {}), x: x.h?.x ?? null, br: x.tape?.br ?? null, at: x.h?.at || now, ...('tcB' in x ? { tcB: fin(x.tcB) ? x.tcB : null, tcL: fin(x.tcL) ? x.tcL : null, ...(x.tw ? { tw: x.tw } : {}) } : {}), ...(gp ? { tg: gp.k, ...(gp.by !== gp.k ? { tgv: gp.by } : {}) } : gk ? { tn: 1 } : {}) } } }, now);
      if (r?.pos) { ybMark(this, r.pos.id, x.bk || 'h2', m); this.huntDay('buy', now); this.huntSave(true, now); try { this.fnLaneHit?.('hunt', 'buy'); } catch { /* 기록만 */ } if ('tcB' in x) this.ui?.say?.('TAPE', `🔥 하준 체결 ✓ · ${tcText2(x.tcB, x.tcL)} → 매수`); }
      return r;
    } finally { this.huBuying = false; }
  },
};
