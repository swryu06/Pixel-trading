// 🧩 테마 동반 상승 (영민 VIBE · 코드 · AI 0원 · 그림자 먼저 → 증명되면 회의만 · 직접 안 삼)
//  왜: 같은 테마(레이어1 · AI · 밈 …) 코인 몇 개가 먼저 오르면 덜 오른 같은 테마 코인이 뒤따라 오르는지 — 앱 제 기록으로 확인
//  테마 목록: CoinGecko 분류(THEMES 16개) → /coins/markets?vs_currency=krw&category=…&per_page=250 → 기호. 빗썸 원화 상장 코인만 · 스테이블 뺌
//   하루 한 번 새로 · CoinGecko 공용 문 하나(community.js cgJSON: 📊 시총과 함께 20초에 하나 · 켠 직후 60초 쉼 · 429면 모두 쉼) · 폰 저장 'themeMap'
//   못 받으면 그 테마만 1시간 뒤 다시 · 카드에 '못 받음' (받아 둔 목록은 그대로 씀)
//  신호 (요청 0 · 이미 받는 1분 전체 시세 this.polls): 상장 코인 4개↑ 테마에서 15분 +1.5%↑ · 시간당 거래대금 3천만 원↑ '앞선 코인' 2개↑
//   + 테마 15분 중앙값 +0.5%↑ → 같은 테마에서 15분 +0.5% 미만(−2%보다 더 빠진 코인은 다른 일이 있는 것이라 뺌) · 거래대금 됨
//   · 보유·빗썸 유의·업비트 공지·스테이블 아님 → '덜 오른 코인' (신호마다 최대 2개 · 거래대금 큰 순)
//   호가 1번(고른 코인을 한 번에): 호가 차이 ≤ 🚧 박스 돌파 문턱 기준(⚡ 빠른 돌파와 같음) · 매도호가로 기록 (호가를 못 받으면 📡 조사 호가 · 그것도 없으면 안 적음)
//   테마마다 30분 · 코인마다 60분에 한 번 · 1시간 6건까지 · 매매 시간만
//  기록 themeLog { at, m, th, ld(앞선 기호), lu(앞선 15분 %), lr(이 코인 15분 %), md(테마 중앙값 %), px(매도호가), sp, pv } (최근 1,000건)
//   · 최근 60건만 다 남기고, 그 전 채점이 끝난 줄은 증명에 쓰는 것만 { at, th, pv, net | x } (약 190자 → 약 65자)
//     → 예전 400건 × 다 남긴 줄과 같은 자리(약 8만 자)로 1,000건 · 1시간 6건(최대)으로 하루 내내 와도 약 7일 · 하루 40건이면 25일
//  채점 (65분 뒤 1분봉 · 5분마다 3건): ⚡ 빠른 돌파와 같은 재시뮬(실제 매도 규칙 · scoreFast) · 손절·목표는 📰 뉴스 신호처럼 들어가기 전 5분봉 ATR 계획
//   · 그 코인 실제 왕복 비용(매도호가에 샀으니 호가 절반은 이미 냄) · 👻 유령과 같은 보정 → net %
//  증명 (🔍 다인 감사와 같은 관문 · 하루 한 번): 같은 테마 60분 안 = 한 묶음 · 묶음 20개↑ · 한국 날짜 8일↑(🔍 다인 감사와 같음 · 날짜가 적으면 t 기준이 저절로 높아짐) · 날짜 평균 t ≥ 기준(한쪽 p 0.01)
//   · 날짜 순 앞·뒤 절반 모두 + · 안 자른 평균 + · 2번 연속 → ✓ 증명. 모였는데 못 넘은 확인마다 기준 p ÷ (1 + 그 수) (날마다 거의 같은 기록을 다시 보니)
//   버전(pv)은 고정: 그 버전으로 적은 신호만 셈 (규칙이 바뀌면 새 버전으로 처음부터 · 새 버전 = 기록에 남은 가장 큰 pv + 1)
//   증명된 뒤 최근 14일(증명 뒤 기록만) 날짜 3개↑ · 평균 < 0 · t ≤ −1 이면 그림자로 (새 버전으로 처음부터)
//  ⚙ themeLane: auto(기본: 증명되면 ⚡스캘핑에서 덜 오른 코인을 바로 회의 — 📰 뉴스 신호처럼 · 사는 건 회의가 정함 · 회의·매수 길의 모든 막기 그대로)
//   · shadow(기록·채점·증명만 · 회의 안 엶) · off(아무것도 안 함: 받기·기록·채점 모두 쉼)
import { refOk, refDay } from './labrf.js'; // 🧮 v228.92 증명 심판 (보류면 그림자 그대로 · 다음 확인 때 다시)
import { load, save, room } from './store.js';
import { isStable, warnRead } from './market.js';
import { cgJSON, cgFree } from './community.js';
import { scoreFast } from './fastlane.js';
import { scalpPlan, atrPctOf, isScalp } from './sim.js';
import { bars5 } from './newswatch.js';
import { barStart, spreadMaxOf, WIDE } from './upgate.js';
import { tCrit, kstDay } from './inspect.js';
import { bookImbalance, normCandles } from './ta.js';
import { roundTripPct } from './risk.js';
import { costBias } from './autopsy.js';
import { kstTo } from './entry.js';
import * as J from './journal.js';
import { riskCrit, probFail, probWin } from './famcrit.js'; // 📋 v176 더 사게 하는 장치끼리 나눈 기준 · 켜진 뒤 시험 기간

// CoinGecko 분류 id (실제 있는 것만) → 한글 이름
export const THEMES = Object.freeze([
  ['layer-1', '레이어1'], ['layer-2', '레이어2'], ['artificial-intelligence', 'AI'], ['ai-agents', 'AI 에이전트'],
  ['meme-token', '밈'], ['decentralized-finance-defi', '디파이'], ['decentralized-exchange', '탈중앙 거래소'], ['gaming', '게임'],
  ['metaverse', '메타버스'], ['non-fungible-tokens-nft', 'NFT'], ['real-world-assets-rwa', 'RWA(실물 자산)'], ['depin', 'DePIN'],
  ['storage', '저장소'], ['oracle', '오라클'], ['privacy-coins', '프라이버시'], ['zero-knowledge-zk', '영지식(ZK)'],
].map(([id, ko]) => Object.freeze({ id, ko })));
export const THEME_KO = Object.freeze(Object.fromEntries(THEMES.map(t => [t.id, t.ko])));
// V: 신호 규칙 버전 (아래 숫자를 바꾸면 올림 → 새 버전으로 처음부터 증명)
export const THEME_V = 1;
export const THEME = Object.freeze({
  refreshH: 24, failMin: 60, perPage: 250, maxSyms: 80,                                   // 테마 목록
  winMin: 15, spanMin: 13, minMembers: 4, leadUp: 1.5, minLeaders: 2, medUp: 0.5, lagUp: 0.5, lagLo: -2, minVal: WIDE.minValKRW, // 신호
  coolThemeMin: 30, coolCoinMin: 60, perHour: 6, perSignal: 2,                               // 쿨다운 · 횟수
  get keep() { return room(1000, 4000); }, full: 60, /* 💽 v180 큰 저장소면 4000 */ scoreMin: 65, scoreMaxMin: 16 * 60, perScore: 3, scoreEveryMin: 5, // 기록(1,000건 · 최근 60건만 다) · 채점
  clusterMin: 60, lo: -2, hi: 2.5, minN: 20, minDays: 8, p: 0.01, looks: 2, revDays: 14, revT: -1, revB: 3, // 증명 · 되돌리기
  freshMin: 5, gapSec: 60, meetCoolMin: 60, meetPerHour: 2, meetPerDay: 8,                 // 회의 (증명된 뒤 · auto · 한국 날짜 하루 8번까지: AI 예산을 다 써 모든 매수가 막히지 않게)
});
const MAP_KEY = 'themeMap', LOG_KEY = 'themeLog', ST_KEY = 'themeSt';
const fin = Number.isFinite;
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const sd = a => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const r2 = v => (v == null || !fin(v) ? null : +(+v).toFixed(2) || 0), r3 = v => (v == null || !fin(v) ? null : +(+v).toFixed(3) || 0);
const median = xs => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
export const laneOf = cfg => (['auto', 'shadow', 'off'].includes(cfg?.themeLane) ? cfg.themeLane : 'auto');

// ── ① 테마 목록 ─────────────────────────────────────────────────────────────
// 저장: { t: { id: { at, s: [기호] } }, f: { id: 실패 시각 }, e: 마지막 실패 이유, fa: 마지막 실패 시각 }
export const themeMap = () => { const m = load(MAP_KEY, null); return m && typeof m === 'object' ? { t: m.t && typeof m.t === 'object' ? m.t : {}, f: m.f && typeof m.f === 'object' ? m.f : {}, ...(m.e ? { e: m.e, fa: m.fa } : {}) } : { t: {}, f: {} }; };
// CoinGecko /coins/markets 응답 → [{ sym, name, rank }] (배열이 아니면 null = 못 받음)
export function parseCat(j) {
  if (!Array.isArray(j)) return null;
  return j.map(c => ({ sym: String(c?.symbol ?? '').toUpperCase().trim(), name: String(c?.name ?? ''), rank: c?.market_cap_rank != null && fin(+c.market_cap_rank) ? +c.market_cap_rank : 1e9 }))
    .filter(x => /^[A-Z0-9]{1,12}$/.test(x.sym));
}
// 기호가 같아도 다른 코인일 수 있어 이름을 느슨하게 맞춤 (빗썸 영어 이름을 모르면 그대로 통과)
const normN = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const words = s => String(s || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 3);
export function nameOk(cg, en, sym) {
  const a = normN(cg), b = normN(en), s = String(sym || '').toLowerCase();
  if (!a || !b) return true;
  if (a === b || a.includes(b) || b.includes(a) || b === s || a === s) return true;
  const wb = new Set(words(en));
  return words(cg).some(w => wb.has(w));
}
// 테마 기호 → 빗썸 원화 상장(listed: Map 기호 → 영어 이름)만 · 스테이블 뺌 · 시총 순 · 최대 maxSyms
export function themeSyms(rows, listed, P = THEME) {
  const out = [], seen = new Set();
  for (const r of [...(rows || [])].sort((x, y) => x.rank - y.rank)) {
    if (seen.has(r.sym) || !listed?.has?.(r.sym) || isStable(r.sym) || !nameOk(r.name, listed.get(r.sym), r.sym)) continue;
    seen.add(r.sym); out.push(r.sym);
    if (out.length >= P.maxSyms) break;
  }
  return out;
}
// 다음에 받을 테마: 없는 것 먼저 → 가장 오래된 것 (하루 지난 것만 · 최근 1시간 안 실패는 건너뜀) · 없으면 null
export function themeDueId(map, now = Date.now(), P = THEME) {
  let best = null;
  for (const T of THEMES) {
    const x = map?.t?.[T.id], f = map?.f?.[T.id] || 0;
    if (now - f < P.failMin * 60e3 && f <= now) continue;
    const at = fin(x?.at) && x.at <= now ? x.at : -1;
    if (at >= 0 && now - at < P.refreshH * 3600e3) continue;
    if (!best || at < best.at) best = { id: T.id, at };
  }
  return best?.id || null;
}
// 테마 하나 받기 (CoinGecko 20초 간격 · 기다리지 않음): 돌려줌 { id, ok, n } | null(간격 안 됨 · 받을 것 없음) · map 은 저장까지
export async function themeFetch(listed, { fetchImpl, now = Date.now(), P = THEME } = {}) {
  const map = themeMap(), id = themeDueId(map, now, P);
  if (!id || !cgFree(now)) return null;
  try {
    const j = await cgJSON(`/coins/markets?vs_currency=krw&category=${encodeURIComponent(id)}&order=market_cap_desc&per_page=${P.perPage}&page=1&sparkline=false`, fetchImpl, now, 'theme');
    if (j == null) return null; // 간격 (다른 CoinGecko 요청이 방금)
    const rows = parseCat(j);
    if (!rows) throw new Error('모양이 다름');
    map.t[id] = { at: now, s: themeSyms(rows, listed, P) }; delete map.f[id];
    if (map.e && !Object.keys(map.f).length) { delete map.e; delete map.fa; }
    save(MAP_KEY, map);
    return { id, ok: true, n: map.t[id].s.length };
  } catch (e) {
    map.f[id] = now; map.e = String(e?.message || e).slice(0, 60); map.fa = now;
    save(MAP_KEY, map);
    return { id, ok: false, err: map.e };
  }
}
// 카드용: 받은 테마 수 · 마지막으로 받은 시각 · 못 받은 테마 수
export function mapInfo(map = themeMap(), now = Date.now(), P = THEME) {
  const got = THEMES.filter(T => Array.isArray(map.t?.[T.id]?.s)), last = Math.max(0, ...got.map(T => map.t[T.id].at || 0));
  const fail = THEMES.filter(T => (map.f?.[T.id] || 0) > (map.t?.[T.id]?.at || 0));
  return { n: got.length, all: THEMES.length, coins: new Set(got.flatMap(T => map.t[T.id].s)).size, last: last || null, stale: got.filter(T => now - map.t[T.id].at > P.refreshH * 3600e3).length, fail: fail.length, err: map.e || '' };
}

// ── ② 신호 (요청 0) ──────────────────────────────────────────────────────────
// 1분 전체 시세 h [{ at, px: { m } }] → 15분 등락 % (15분 반 안 가장 오래된 기록부터 · 13분 이상 떨어져야)
export function r15Of(h, now = Date.now(), P = THEME) {
  const last = h?.at?.(-1);
  if (!last || now - last.at > 90e3) return null;
  const p0 = h.find(p => last.at - p.at <= (P.winMin + 0.5) * 60e3);
  if (!p0 || last.at - p0.at < P.spanMin * 60e3) return null;
  const r = {};
  for (const m of Object.keys(last.px || {})) { const a = +p0.px?.[m], b = +last.px[m]; if (a > 0 && b > 0) r[m] = (b / a - 1) * 100; }
  return { at: last.at, r, px: last.px };
}
// 테마마다: 상장 코인 4개↑ · 앞선 코인 2개↑ · 중앙값 +0.5%↑ → 덜 오른 코인 (skip(m): 보유·유의·공지 등) · 중앙값 큰 순
//  hv: { m: 시간당 거래대금 } (없으면 신호 없음)
export function themeScan(h, map, hv, now = Date.now(), skip = () => false, P = THEME) {
  const R = r15Of(h, now, P);
  if (!R || !hv) return [];
  const out = [];
  for (const T of THEMES) {
    const syms = map?.t?.[T.id]?.s;
    if (!Array.isArray(syms)) continue;
    const mem = [...new Set(syms)].map(s => `KRW-${s}`).filter(m => fin(R.r[m]) && !isStable(m));
    if (mem.length < P.minMembers) continue;
    const md = median(mem.map(m => R.r[m]));
    if (!(md >= P.medUp)) continue;
    const liq = m => hv[m] >= P.minVal;
    const ld = mem.filter(m => R.r[m] >= P.leadUp && liq(m)).sort((a, b) => R.r[b] - R.r[a]);
    if (ld.length < P.minLeaders) continue;
    const lags = mem.filter(m => R.r[m] < P.lagUp && R.r[m] >= P.lagLo && liq(m) && !skip(m)).sort((a, b) => hv[b] - hv[a]);
    if (!lags.length) continue;
    out.push({ th: T.id, md: r2(md), n: mem.length, ld: ld.slice(0, 3).map(m => ({ m, r: r2(R.r[m]) })), lags: lags.map(m => ({ m, r: r2(R.r[m]), v: Math.round(hv[m]), px: +R.px[m] })) });
  }
  return out.sort((a, b) => b.md - a.md);
}
// 쿨다운 · 횟수: 테마 30분 · 코인 60분 · 1시간 6건 · 신호마다 2개 → [{ sig, lag }]
export function themePick(sigs, log = [], now = Date.now(), P = THEME) {
  const out = [], seenTh = new Set(), seenM = new Set();
  let hour = (log || []).filter(e => now - e.at < 3600e3 && e.at <= now).length;
  for (const s of sigs || []) {
    if (hour >= P.perHour) break;
    if (seenTh.has(s.th) || (log || []).some(e => e.th === s.th && now - e.at < P.coolThemeMin * 60e3)) continue;
    let k = 0;
    for (const g of s.lags) {
      if (k >= P.perSignal || hour >= P.perHour) break;
      if (seenM.has(g.m) || (log || []).some(e => e.m === g.m && now - e.at < P.coolCoinMin * 60e3)) continue;
      out.push({ sig: s, lag: g }); seenM.add(g.m); k++; hour++;
    }
    if (k) seenTh.add(s.th);
  }
  return out;
}

// ── ③ 기록 · 채점 ────────────────────────────────────────────────────────────
export const themeLog = () => { const l = load(LOG_KEY, []); return Array.isArray(l) ? l : []; };
// 오래된 줄 줄이기 (순수): 최근 full 건 밖 · 채점이 끝난(net · x) 줄만 증명에 쓰는 칸으로 · 채점 전 줄은 그대로 (themeMark 가 찾음)
//  (코인 m 도 뺌: 채점은 65분 뒤라 끝난 줄은 코인 60분 쉼(themePick)·채점(themeMark)·카드 최근 8건 어디에도 안 걸림)
export const themeSlim = e => (!e || typeof e !== 'object' ? e : { at: e.at, th: e.th, pv: e.pv, ...(fin(e.net) ? { net: e.net } : { x: 1 }) });
export function themeCompact(l, P = THEME) {
  const cut = l.length - P.full;
  return l.map((e, i) => (i < cut && e && (fin(e.net) || e.x) && ('ld' in e || 'px' in e) ? themeSlim(e) : e)).slice(-P.keep);
}
export function logTheme(es) { const l = themeCompact([...themeLog(), ...es]); save(LOG_KEY, l); return l; }
export function themeMark(at, m, o) { const l = themeLog(), e = l.find(x => x.at === at && x.m === m); if (!e) return false; Object.assign(e, o); save(LOG_KEY, l); return true; }
export const themeDue = (now = Date.now(), l = themeLog(), P = THEME) => l.filter(e => e.net == null && !e.x && now - e.at >= P.scoreMin * 60e3 && now - e.at <= P.scoreMaxMin * 60e3);
// 채점: 들어가기 전 1분봉 → 5분봉 ATR 계획(📰 뉴스 신호와 같은 scalpPlan) → ⚡ 빠른 돌파와 같은 재시뮬·비용·보정 (scoreFast)
export function scoreTheme(e, bars, rtPct, rtOf, bias = 0) {
  if (!(e?.px > 0)) return null;
  const pre = (bars || []).filter(b => barStart(b) + 60e3 <= e.at), atr = atrPctOf(bars5(pre), 12), pl = scalpPlan(atr, rtPct); // 신호 전에 끝난 1분봉만 (신호가 든 봉의 고가·저가는 신호 뒤 값일 수 있음)
  const s = scoreFast({ at: e.at, m: e.m, px: e.px, sp: e.sp, stopPct: +pl.stopPct.toFixed(2), targetPct: +pl.targetPct.toFixed(2) }, bars, rtPct, rtOf, bias);
  return s ? { net: s.net, xw: s.xw, sl: +pl.stopPct.toFixed(2) } : null;
}

// ── ④ 증명 (🔍 다인 감사와 같은 관문) ───────────────────────────────────────────
// 묶음: 이 버전(pv) · 채점된 것 · 같은 테마 60분 안이면 한 묶음 (이어지면 계속) → { t(첫 시각), n, w(자른 평균), y(안 자른 평균) } 시각 순
export function themeRows(log = themeLog(), pv = null, filt = null, P = THEME) {
  const open = {}, out = [];
  for (const e of [...(log || [])].filter(x => fin(x?.net) && fin(x.at) && (pv == null || x.pv === pv) && (!filt || filt(x))).sort((a, b) => a.at - b.at)) {
    const c = open[e.th];
    if (c && e.at - c.last < P.clusterMin * 60e3) { c.xs.push(e.net); c.last = e.at; } else out.push(open[e.th] = { t: e.at, last: e.at, xs: [e.net] });
  }
  return out.map(c => ({ t: c.t, n: c.xs.length, w: mean(c.xs.map(x => clamp(x, P.lo, P.hi))), y: mean(c.xs) }));
}
// 관문 숫자 (순수): 날짜별 평균으로 t · 기준 = 한쪽 p (자유도 날짜−1) · 날짜 순 앞·뒤 절반 (🔍 다인 감사와 같음: 바쁜 하루가 한쪽 절반을 채우지 않게) · 안 자른 평균
//  fam (📋 v176): 테마 동반 상승 증명(더 삼)만 true → 전체 기준 (riskCrit) · 🧾 업비트 체결 그림자 U 같은 기록용은 예전 기준
export function laneProof(rows = [], P = THEME, p = P.p, fam = false) {
  const n = rows.length, days = new Map();
  for (const r of rows) { const d = kstDay(r.t); if (!days.has(d)) days.set(d, []); days.get(d).push(r.w); }
  const dm = [...days.keys()].sort().map(d => mean(days.get(d))), B = dm.length, m = B ? mean(dm) : null, se = B >= 2 ? sd(dm) / Math.sqrt(B) : null;
  const t = m == null || B < 2 ? null : se > 0 ? clamp(m / se, -99, 99) : m > 0 ? 99 : m < 0 ? -99 : 0;
  const crit = B >= 2 ? (fam ? riskCrit(B, tCrit(p, B - 1)) : tCrit(p, B - 1)) : null, h = Math.floor(B / 2), av = a => (a.length ? mean(a.map(r => r.w)) : null); // 📋 v176 fam 이면 전체 기준
  const h1 = B >= 2 ? mean(dm.slice(0, h)) : null, h2 = B >= 2 ? mean(dm.slice(h)) : null, raw = n ? mean(rows.map(r => r.y)) : null;
  const ok = n >= P.minN && B >= P.minDays && t != null && crit != null && t >= crit && h1 > 0 && h2 > 0 && raw > 0;
  return { n, B, day: r3(m), mean: r3(av(rows)), t: r2(t), crit, p, h1: r3(h1), h2: r3(h2), raw: r3(raw), ok };
}
// 못 넘은 확인 f 번 뒤 기준 p (f 0 → 0.01 · 1 → 0.005 · 9 → 0.001 …): 날마다 거의 같은 기록을 다시 보니 같은 기준이면 몇 주 안에 우연 통과가 쌓임
export const themeP = (f = 0, P = THEME) => P.p / (1 + (fin(+f) && f > 0 ? Math.floor(f) : 0));
const enough = (g, P = THEME) => g.n >= P.minN && g.B >= P.minDays;
// 상태 'themeSt' { v(규칙 버전), pv, mode: 'shadow'|'live', since, looks, day(마지막 확인 한국 날짜), last, hist[최근 8] }
const HIST = 8;
export const themeState = () => { const s = load(ST_KEY, null); return s && typeof s === 'object' && fin(s.pv) ? s : null; };
// 기록에 남은 가장 큰 버전 pv — 상태(themeSt)를 잃어도(폰 저장소가 꽉 차 지워짐 등) 옛 버전 신호가 새 버전 증명에 섞이지 않게
export const maxPv = (log = []) => { let m = 0; for (const e of log || []) { const v = e?.pv; if (fin(v) && v > m) m = v; } return m; };
const newSt = (prev, now, k, why, log = []) => ({ v: THEME_V, pv: Math.max(prev?.pv || 0, maxPv(log)) + 1, mode: 'shadow', since: null, looks: 0, day: prev?.day || '', last: null, f: 0, hist: [{ at: now, k, why }, ...(Array.isArray(prev?.hist) ? prev.hist : [])].slice(0, HIST) });
// 지금 상태 (없거나 규칙 버전이 바뀌었으면 새 버전 · 저장) · log: 새 버전을 만들 때만 읽음
export function themeSync(now = Date.now(), log = null) {
  const st = themeState();
  if (st && st.v === THEME_V) return st;
  let l = log; if (!Array.isArray(l)) { try { l = themeLog(); } catch { l = []; } }
  const nx = newSt(st, now, st ? 'ver' : 'new', st ? '신호 규칙이 바뀜 → 그림자부터 다시 증명' : '그림자로 시작', l);
  save(ST_KEY, nx);
  return nx;
}
// 실전 중 되돌리기 숫자: 증명 뒤(since) · 최근 14 한국 날짜 기록만
export function themeRevert(log, st, now = Date.now(), P = THEME) {
  const from = kstDay(now - (P.revDays - 1) * 86400e3);
  const g = laneProof(themeRows(log, st?.pv, e => e.at >= (st?.since ?? 0) && kstDay(e.at) >= from, P), P);
  return { ...g, bad: g.B >= P.revB && g.day < 0 && g.t != null && g.t <= P.revT };
}
// 하루 한 번 (한국 날짜가 바뀐 뒤 첫 채점): 그림자면 증명 확인 (2번 연속 → 실전) · 실전이면 되돌리기 확인 · ⚙ 끔이면 안 함
//  돌려줌 { st, changed: 'live'|'revert'|null, g }
export function themeDaily(cfg = {}, log = themeLog(), now = Date.now(), P = THEME) {
  if (laneOf(cfg) === 'off') return { st: themeState(), changed: null, g: null };
  let st = themeSync(now, log);
  const today = kstDay(now);
  if (st.day === today) return { st, changed: null, g: null };
  st = { ...st, day: today };
  let changed = null, g;
  if (st.mode === 'live') {
    g = themeRevert(log, st, now, P);
    st.last = { n: g.n, B: g.B, day: g.day, t: g.t, at: now, rev: 1 };
    const pa = g.bad ? null : laneProof(probWin(themeRows(log, st?.pv, e => e.at >= (st?.since ?? 0), P), r => kstDay(r.t)), P); if (pa) { st.last.pB = pa.B; st.last.pd = pa.day; } // 🔧 v176 검사: 켠 뒤 처음 20일만 // 📋 v176 켠 뒤 시험 기간 (새 날짜 5~20일 평균 + 아니면 되돌림)
    if (g.bad) { st = { ...newSt(st, now, 'revert', `증명 뒤 최근 ${P.revDays}일 ${g.n}묶음 날짜 평균 ${g.day}% · t ${g.t} → 그림자로 되돌림`, log), day: today }; changed = 'revert'; }
    else if (probFail(pa.B, pa.day)) { st = { ...newSt(st, now, 'revert', `📋 켠 뒤 시험 기간: ${pa.B}일 ${pa.n}묶음 날짜 평균 ${pa.day}% → 그림자로 되돌림`, log), day: today }; changed = 'revert'; }
  } else {
    g = laneProof(themeRows(log, st.pv, null, P), P, themeP(st.f, P), true);
    st.looks = g.ok ? (st.looks || 0) + 1 : 0;
    if (!g.ok && enough(g, P)) st.f = (st.f || 0) + 1; // 모였는데 못 넘음 → 다음 확인부터 기준을 올림
    st.last = { n: g.n, B: g.B, day: g.day, mean: g.mean, t: g.t, crit: g.crit, ok: g.ok, at: now };
    if (st.looks >= P.looks && refOk('theme', refDay(g), { ko: '🧩 테마 동반', now })) { st.mode = 'live'; st.since = now; st.hist = [{ at: now, k: 'live', why: `증명됨: ${g.n}묶음 · ${g.B}일 · t ${g.t} ≥ ${g.crit} · 앞뒤 절반 + · ${P.looks}번 연속` }, ...(st.hist || [])].slice(0, HIST); changed = 'live'; }
  }
  save(ST_KEY, st);
  return { st, changed, g };
}
// 회의 열 줄에서 하나 고르기 (증명됨 · auto 일 때만): 너무 지난 신호 버림 · 앞당긴 회의 gapSec · 1시간 meetPerHour 번 · 한국 날짜 하루 meetPerDay 번 · 같은 코인 meetCoolMin · 보유·유의·막힌 코인 빼고
//  → { pick, q(남은 줄) } · 막힌 코인은 줄에 남겨 둠 (풀리면 신선할 때까지 다시 봄) — 📰 newsPick 과 같은 모양 · meets: 최근 하루 테마 회의 시각
export function themeQPick(q, { now = Date.now(), lastEarly = 0, meets = [], cool = {}, held = new Set(), warn = new Set(), blockOf = () => '' } = {}, P = THEME) {
  const live = (q || []).filter(e => now - e.at <= P.freshMin * 60e3 && e.at <= now + 60e3);
  const ms = (meets || []).filter(t => fin(t) && t <= now + 60e3), today = kstDay(now);
  if (now - lastEarly < P.gapSec * 1e3 || ms.filter(t => now - t < 3600e3).length >= P.meetPerHour || ms.filter(t => kstDay(t) === today).length >= P.meetPerDay) return { pick: null, q: live };
  const i = live.findIndex(e => !held.has(e.m) && !warn.has(e.m) && !(now - (cool[e.m] || 0) < P.meetCoolMin * 60e3) && !blockOf(e.m));
  return i < 0 ? { pick: null, q: live } : { pick: live[i], q: live.filter((_, j) => j !== i) };
}

// ── ⑤ 카드 · 한 줄 ───────────────────────────────────────────────────────────
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pc = v => (v == null || !fin(v) ? '—' : (v > 0 ? '+' : '') + v + '%');
const scl = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
const kt = ms => (fin(ms) ? new Date(ms + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ') : '—');
export function themeStats(log = themeLog(), st = themeState(), now = Date.now(), P = THEME) {
  const pv = st?.pv ?? null, sc = log.filter(e => fin(e.net) && (pv == null || e.pv === pv)), today = kstDay(now);
  const g = laneProof(themeRows(log, pv, null, P), P, themeP(st?.mode === 'live' ? 0 : st?.f, P), true);
  return { n: log.length, today: log.filter(e => kstDay(e.at) === today).length, sc: sc.length, net: sc.length ? r2(mean(sc.map(e => e.net))) : null,
    win: sc.length ? Math.round(sc.filter(e => e.net > 0).length / sc.length * 100) : null, wait: log.filter(e => e.net == null && !e.x && now - e.at <= P.scoreMaxMin * 60e3).length, g };
}
export function themeStateKo(cfg, st) {
  const lane = laneOf(cfg);
  if (lane === 'off') return '⚙ 끔';
  if (st?.mode === 'live') return lane === 'auto' ? '✓ 증명됨 · 회의' : '✓ 증명됨 · 그림자만(⚙)';
  return '👻 그림자';
}
export function themeKit(cfg = {}, now = Date.now()) {
  const lane = laneOf(cfg);
  if (lane === 'off') return ['⚙ 끔', ''];
  const st = themeState(), s = themeStats(themeLog(), st, now), mi = mapInfo(themeMap(), now);
  const map = mi.n ? `테마 ${mi.n}/${mi.all}` : mi.fail ? '테마 목록 못 받음' : '테마 목록 받는 중';
  return [themeStateKo(cfg, st), `${map} · 오늘 신호 ${s.today}건${s.sc ? ` · 채점 ${s.sc}건 ${pc(s.net)} (t ${s.g.t ?? '—'}/${s.g.crit ?? '—'})` : ''}`];
}
export function themeCard({ log = themeLog(), st = themeState(), map = themeMap(), cfg = {}, names = {}, now = Date.now() } = {}) {
  const lane = laneOf(cfg), s = themeStats(log, st, now), g = s.g, mi = mapInfo(map, now);
  const state = lane === 'off' ? '⚙ 꺼짐: 테마 목록 받기·기록·채점 모두 쉼'
    : st?.mode === 'live' ? (lane === 'auto' ? `✓ 증명됨${st.since ? ` (${kt(st.since)}부터)` : ''}: 테마가 같이 오를 때 덜 오른 코인을 바로 회의 (⚡스캘핑 · 1시간 ${THEME.meetPerHour}번 · 하루 ${THEME.meetPerDay}번까지 · 사는 건 회의가 정해요)` : '✓ 증명됐지만 ⚙ 그림자만: 회의는 안 열어요')
      : '기록만 (그림자): 회의·매수 없이 신호와 65분 뒤 결과만 적어요';
  const mapLine = mi.n ? `테마 ${mi.n}/${mi.all}개 · 코인 ${mi.coins}개 · 마지막으로 받은 때 ${kt(mi.last)}${mi.fail ? ` · ${mi.fail}개 못 받음${mi.err ? ` (${esc(mi.err)})` : ''}` : ''}` : mi.fail ? `테마 목록 못 받음${mi.err ? ` (${esc(mi.err)})` : ''} · 1시간 뒤 다시` : '테마 목록 받는 중 (20초에 하나씩)';
  const tOk = g.t != null && g.crit != null && g.t >= g.crit;
  const grid = `<div class="grid3"><div><span>채점된 신호</span><b class="${scl(s.net)}">${pc(s.net)}</b><span>${s.sc}건 · 승률 ${s.win ?? '—'}%</span></div><div><span>묶음 · 날짜</span><b>${g.n}개 · ${g.B}일</b><span>${THEME.minN}개 · ${THEME.minDays}일부터 판단</span></div><div><span>t (기준)</span><b class="${tOk ? 'up' : ''}">${g.t ?? '—'}</b><span>기준 ${g.crit ?? '—'} · 앞 ${pc(g.h1)} · 뒤 ${pc(g.h2)}</span></div></div>`;
  const rows = (log || []).slice(-8).reverse().map(e => `<tr><td>${kt(e.at)}</td><td>${esc(THEME_KO[e.th] || e.th)}</td><td>${esc(names[e.m] || String(e.m || '').slice(4))} ${pc(e.lr)}</td><td>${esc((e.ld || []).slice(0, 2).map((x, i) => `${x} ${pc(e.lu?.[i])}`).join(' · '))}</td><td class="${scl(e.net)}">${fin(e.net) ? pc(e.net) : e.x ? '못 함' : '채점 전'}</td></tr>`).join('');
  const tb = rows ? `<table class="sb"><tr><th>시각</th><th>테마</th><th>덜 오른 코인</th><th>앞선 코인</th><th>65분 결과</th></tr>${rows}</table>` : '<p class="empty">아직 기록된 신호가 없습니다.</p>';
  const looks = st?.mode === 'live' ? '' : ` · 연속 통과 ${st?.looks || 0}/${THEME.looks}${st?.f ? ` · 못 넘은 확인 ${st.f}번 (기준 p ${+themeP(st.f).toFixed(4)})` : ''}`;
  return grid + tb + `<p class="note">${esc(state)}<br>${mapLine}<br>오늘 신호 ${s.today}건 · 전체 ${s.n}건 (채점 대기 ${s.wait}건) · 버전 v${st?.pv ?? 1}${looks}</p>`;
}

// ── ⑥ 엔진 메서드 (Object.assign(Engine.prototype, …)) · 어떤 오류도 매매로 안 던짐 ──
export const methods = {
  // tick 에서 기다리지 않고 부름 (한 번에 하나): 테마 목록(20초에 하나) → 새 1분 시세면 신호 → 5분마다 채점·하루 확인
  async themeTick(now = Date.now()) {
    if (this.themeBusy) return;
    this.themeBusy = true;
    try {
      if (laneOf(this.cfg) === 'off' || !isScalp(this.cfg) || this.st.kill || this.down) return;
      if (now - (this.themeMapAt || 0) >= 20e3) { this.themeMapAt = now; await this.themeMapStep(now).catch(() => {}); }
      const last = this.polls?.at?.(-1);
      if (last && last.at !== this.themeSeen) { this.themeSeen = last.at; await this.themeWatch(now).catch(() => {}); }
      if (now - (this.themeScAt || 0) >= THEME.scoreEveryMin * 60e3) { this.themeScAt = now; await this.themeScore(now).catch(() => {}); }
    } finally { this.themeBusy = false; }
  },
  // 테마 목록 하나 받기 (빗썸 원화 목록은 1시간 캐시 krwMarkets)
  async themeMapStep(now = Date.now()) {
    if (!themeDueId(themeMap(), now) || !cgFree(now)) return null;
    const list = await this.krwMarkets(now), en = this.enNames || {};
    const listed = new Map(list.map(m => [m.slice(4), en[m] || '']));
    const r = await themeFetch(listed, { fetchImpl: this.cgFetch, now });
    if (r && !r.ok && now - (this.themeErrSaid || 0) > 3600e3) { this.themeErrSaid = now; this.log(`🧩 테마 목록(${THEME_KO[r.id] || r.id}) 못 받음: ${r.err} · 1시간 뒤 다시`, 'VIBE'); }
    return r;
  },
  // 새 1분 시세에서 테마 신호 → 고른 덜 오른 코인 호가 1번 → 기록 (증명됨 · auto · ⚡스캘핑이면 회의 줄에도)
  async themeWatch(now = Date.now()) {
    if (this.ph().phase !== 'trade') return 0;
    const hv = this.hourValues(now), map = themeMap();
    if (!hv || !Object.keys(map.t).length) return 0;
    const held = new Set(this.st.positions.map(p => p.market)), ub = this.st.upBlock || {};
    let sigs = themeScan(this.polls, map, hv, now, m => isStable(m) || held.has(m) || ub[m] > now);
    if (!sigs.length) return 0;
    const wr = await warnRead(this.api); if (!wr.ok) { this.log?.(`🧩 테마 신호: ${wr.why} → 이번엔 안 봐요`, 'SIM'); return 0; } // 🚨 v226.15 못 읽으면 닫힘
    const warn = wr.set; // 빗썸 유의 종목은 뺌
    this.themeWarn = warn;
    sigs = sigs.map(s => ({ ...s, lags: s.lags.filter(g => !warn.has(g.m)) })).filter(s => s.lags.length);
    const log = themeLog(), picks = themePick(sigs, log, now);
    if (!picks.length) return 0;
    const ms = picks.map(x => x.lag.m), obs = await this.api.orderbook(ms).catch(() => null), ob = Object.fromEntries((obs || []).map(o => [o?.market, o]));
    const rt = roundTripPct(this.cfg), spMax = spreadMaxOf(undefined, rt, 'breakout').max, sv = this.wideSv && now - this.wideSv.at <= 10 * 60e3 ? this.wideSv : null;
    const st = themeSync(now), go = st.mode === 'live' && laneOf(this.cfg) === 'auto', out = [];
    for (const { sig, lag } of picks) {
      const b = ob[lag.m], ask = +b?.orderbook_units?.[0]?.ask_price;
      let sp = bookImbalance(b)?.spreadPct, a = ask > 0;
      if (!fin(sp)) { sp = sv?.list?.find(x => x.m === lag.m)?.sp; a = false; } // 호가를 못 받으면 📡 조사 값
      if (!fin(sp) || sp > spMax) continue; // 호가 차이 모름 · 넓음 → 안 적음
      const px = a ? ask : +(lag.px * (1 + sp / 200)).toPrecision(8);
      if (!(px > 0)) continue;
      const e = { at: now, m: lag.m, th: sig.th, ld: sig.ld.map(x => x.m.slice(4)), lu: sig.ld.map(x => x.r), lr: lag.r, md: sig.md, px: +(+px).toPrecision(8), sp: +sp.toFixed(3), ...(a ? { a: 1 } : {}), pv: st.pv };
      out.push(e);
      const name = this.names?.[lag.m] || lag.m.slice(4), lead = sig.ld.slice(0, 2).map(x => `${this.names?.[x.m] || x.m.slice(4)} ${pc(x.r)}`).join(' · ');
      if (go && isScalp(this.cfg)) { (this.themeQ ||= []).push({ at: now, m: lag.m, th: sig.th, lr: lag.r, md: sig.md, lead }); this.log(`🧩 ${THEME_KO[sig.th]} 테마 동반 상승 (${lead}) → 덜 오른 ${name} ${pc(lag.r)} 회의 줄에 올림`, 'VIBE'); }
      else this.log(`🧩 기록만: ${THEME_KO[sig.th]} 테마 (${lead} · 중앙값 ${pc(sig.md)}) · 덜 오른 ${name} ${pc(lag.r)} · 65분 뒤 채점`, 'VIBE');
    }
    if (out.length) logTheme(out);
    return out.length;
  },
  // 📏 채점 (5분마다 최대 3건 · 1분봉 한 번씩) → 하루 한 번 증명·되돌리기 확인 · 바뀌면 영민이 알림
  async themeScore(now = Date.now()) {
    for (const e of themeLog().filter(x => x.net == null && !x.x && now - x.at > THEME.scoreMaxMin * 60e3)) themeMark(e.at, e.m, { x: 1 }); // 16시간 넘게 못 함 → 닫음
    const due = themeDue(now).slice(0, THEME.perScore);
    if (due.length) {
      const rt = roundTripPct(this.cfg), md = this.cfg.mode === 'live' ? 'live' : this.cfg.mode === 'hand' ? 'hand' : 'dry', rtOf = (m, sp) => J.roundTrip(this.cfg, m, sp);
      const dB = costBias(J.trades().filter(t => (t.mode || 'dry') === md), rt, { fee2: 2 * this.cfg.feePct, rtOf }); // 👻 유령과 같은 보정
      for (const e of due) {
        try {
          const s = scoreTheme(e, normCandles(await this.api.candles(e.m, 1, 200, kstTo(Math.min(now, e.at + 125 * 60e3)))), rt, rtOf, dB);
          if (!s) throw new Error('봉 모자람');
          themeMark(e.at, e.m, s);
        } catch { themeMark(e.at, e.m, (e.tries || 0) >= 1 ? { x: 1 } : { tries: (e.tries || 0) + 1 }); }
      }
    }
    const d = themeDaily(this.cfg, themeLog(), now);
    if (d.changed === 'live') this.ui.say('VIBE', `🧩 테마 동반 상승이 증명됐어요 (${d.g.n}묶음 · ${d.g.B}일 · 날짜 평균 ${pc(d.g.day)} 비용 뺌 · t ${d.g.t} ≥ ${d.g.crit}). ${laneOf(this.cfg) === 'auto' ? '이제 테마가 같이 오를 때 덜 오른 코인을 바로 회의합니다 (사는 건 회의가 정해요).' : '⚙ 그림자만이라 회의는 안 열어요.'}`);
    if (d.changed === 'revert') { this.themeQ = []; this.ui.say('VIBE', `🧩 테마 동반 상승 성적이 떨어져서 (최근 ${THEME.revDays}일 날짜 평균 ${pc(d.g.day)} · t ${d.g.t}) 다시 기록만 합니다. 새 버전으로 처음부터 증명해요.`); }
    return due.length;
  },
  // 🎯 앞당긴 회의 (upbitEarly 안: 📰 뉴스 신호 다음 · 업비트 선행 앞). 증명됨 · ⚙ auto · ⚡스캘핑만 · 직접 사지 않음 (회의가 정함)
  themeEarly(now = Date.now()) {
    try {
      if (laneOf(this.cfg) !== 'auto' || !isScalp(this.cfg) || !this.themeQ?.length || this.down) return null;
      if (themeState()?.mode !== 'live') { this.themeQ = []; return null; }
      const ph = this.ph(), held = new Set(this.st.positions.map(p => p.market)), st = this.st;
      const cool = Object.fromEntries(Object.entries(st.themeCool || {}).filter(([, t]) => now - t < THEME.meetCoolMin * 60e3)), meets = (st.themeMeets || []).filter(t => fin(t) && t <= now + 60e3 && (now - t < 3600e3 || kstDay(t) === kstDay(now))); // 최근 1시간 + 오늘(한국 날짜)만 남김 (많아야 약 10개)
      const r = themeQPick(this.themeQ, { now, lastEarly: st.lastEarly || 0, meets, cool, held, warn: this.themeWarn || new Set(), blockOf: m => this.block(ph, m, null, true, true) });
      this.themeQ = r.q;
      if (!r.pick) return null;
      const e = r.pick, name = this.names?.[e.m] || e.m.slice(4), ko = THEME_KO[e.th] || e.th;
      st.themeCool = { ...cool, [e.m]: now }; st.themeMeets = [...meets, now].slice(-(THEME.meetPerDay + THEME.meetPerHour)); this.save(); // 💾 같은 코인 60분 · 1시간 2번 · 하루 8번 (앱을 다시 켜도 그대로)
      return { kind: 'theme', focus: [{ market: e.m, name, theme: { id: e.th, ko, lead: e.lead, lagPct: e.lr, medianPct: e.md } }], who: 'VIBE', text: `🧩 ${ko} 테마가 같이 오르는 중 (${e.lead} · 중앙값 ${pc(e.md)})인데 ${name}은 15분 ${pc(e.lr)}예요. 바로 회의합니다 (사는 건 회의가 정해요).` };
    } catch { return null; }
  },
};
