// 🎯 v213 유진 강화 (코드 · AI 0원 · 새 주소 0 · 이미 받는 빗썸 시세·체결·호가 + 선행 신호 감시만)
//  ① 🌒 체결·호가 기술 그림자를 데스크 후보(거래대금 상위 30 · ds.pool) 전체로: 실시간 구독은 보유 → BTC → 결재·대기 → 데스크 → 회의 후보 다음
//     남은 자리(30개 상한 안)에만 넣음 · 자리보다 많으면 15분마다 돌려 가며 · 그림자가 열린 후보는 먼저
//     · 메시지마다는 넣기만 · 판단은 1초 시계에서 한 번에 4코인씩(코인마다 5초에 한 번) · 호가는 웹소켓 앞 10개 밖이라 3초마다 5코인씩 한 번에 조회(2분마다 돌림)
//     · 빠진 후보는 기록(체결·호가·봉)을 지움 · 그림자 줄에 데스크 코인인가(dk 1/0) · 후보 코인은 절대 안 삼 (기록만)
//     · 증명은 예전처럼 모두 합쳐서 (flowProof: 40줄↑ · 평균 > 0 · t ≥ 2 · 🧪) · 증명 전엔 가족 표 없음 (그대로)
//  ② 🔥 급등 자리 2개: 정규 10개는 그대로 · 1분마다 전체 원화 시세(pollAll 이 받는 것 · 요청 0)에서
//     최근 10분 거래대금이 제 평소(앞 1시간 1분 중간값)의 3배↑ · 1시간 거래대금 상위 50 · 값 오름(10분 0~+3% · 30분 +5% 안 = 늦은 추격 거르기)
//     · 스테이블·BTC 아님 · 빗썸 유의 아님(목록을 못 읽으면 안 넣음) · 호가 차이 ≤ 0.15% → 🔥 자리 (최대 2개)
//     · 빼기: 30분 동안 1.5배 아래 · 또는 3시간 · 유의 지정 → 같은 코인은 2시간 쉼
//     · 같은 가족·관문·쉼·'확실히 손해' 빼기 그대로 · 크기는 늘 ×0.5 (×1 졸업 없음) · 데스크 동시 보유 3개·하루 횟수에 같이 셈
//  ③ ⚡ 선행 신호 = 데스크 가족 G: v211 선행 신호 길이 증명(leadProof ok · 같은 증명)되어 있을 때만
//     데스크 코인(정규·🔥)에 지금 선행 신호(업비트·바이낸스가 먼저 오르고 빗썸이 못 따라옴)가 있으면 가족 2개↑ 합의의 한 가족으로 셈
//     · 증명 전·다시 그림자면 기록만 (카드 '⚡ 선행 신호 증명 전 n/40')
//  손절·하루 손실·브레이커·거부권·잠금·block·호가/벽 관문·늦은 추격·codeBuy·lastNoOf 는 하나도 안 풂
import { isStable } from './market.js';
import { DX, flowProof } from './desktechx.js';
import { DT_SHADOW, DT_BY } from './desktech.js';
import { bookNow, bookPut } from './book.js';
import { wallFeed } from './wall.js';
import { leadProof, leadLog, leadOn, LD } from './leadlane.js';
import * as J from './journal.js';

const fin = Number.isFinite;
const r2 = x => +(+x).toFixed(2), r3 = x => +(+x).toFixed(3);
const nm = m => String(m || '').replace(/^KRW-/, '');
const med = xs => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), i = (s.length - 1) / 2; return (s[Math.floor(i)] + s[Math.ceil(i)]) / 2; };

export const DP = Object.freeze({
  // ① 후보 그림자
  rotMs: 15 * 60e3, evalPer: 4, bookMs: 3e3, bookN: 5, bookRot: 2 * 60e3, staleMs: 60e3,
  rotStep: 3, gcMs: 10 * 60e3, candOpen: 40, askMs: 6e3, // 🔧 v213 검사: 묶음은 자리 수와 무관하게 3개씩 밀림 · 빠진 후보 기록 10분 유예 · 후보 열린 줄 40개 따로 · 후보 줄은 신선한 매도호가로만
  // ② 🔥 급등 자리
  hotN: 2, scanMs: 60e3, recMin: 10, burstX: 3, fadeX: 1.5, fadeMs: 30 * 60e3, maxMs: 3 * 3600e3, coolMs: 2 * 3600e3,
  topN: 50, baseMin: 20, r10Max: 3, r30Max: 5, spMax: 0.15, minRec: 3e7, half: 0.5,
  upMax: 5, liveN: 6, liveMin: 3, shMin: 10, // 🔧 v213 검사: 넣은 뒤 +5% 넘게 오르면 늦은 추격 · 급등 전체 성적(실전 최근 6번 3번↑ 합계 < 0 · 그림자 10줄↑ 평균 ≤ 0) 나쁘면 새로 안 넣음·안 삼
  // ③ ⚡ 선행 가족
  leadMs: 5e3, proofMs: 60e3,
});

// ── ① 후보 그림자 (순수) ───────────────────────────────────────────────────
// 넣을 후보: pool(거래대금 순) 중 데스크 코인 아님 · keep(그림자가 열린 후보) 먼저 (자리의 절반까지) · 남은 자리는 15분마다 돌려 가며
//  🔧 v213 검사: 시작점은 자리 수(k)와 무관 (15분마다 rotStep 개씩 밀림 · 한 바퀴 돌면 1칸 더) → 자리가 줄면 끝에서만 빠짐
export function flowBatch(pool = [], desk = [], room = 0, now = Date.now(), keep = [], rotMs = DP.rotMs, step = DP.rotStep) {
  const ok = m => typeof m === 'string' && /^KRW-[A-Z0-9]{1,15}$/.test(m) && m !== 'KRW-BTC' && !desk.includes(m);
  const list = [...new Set((pool || []).filter(ok))], n = Math.max(0, Math.floor(room) || 0);
  if (!n || !list.length) return [];
  const out = [...new Set((keep || []).filter(m => list.includes(m)))].slice(0, Math.floor(n / 2));
  const L = list.length, slot = Math.floor(now / rotMs), start = L > n ? (slot * step + Math.floor(slot * step / L)) % L : 0;
  for (let i = 0; i < L && out.length < n; i++) { const m = list[(start + i) % L]; if (!out.includes(m)) out.push(m); }
  return out;
}
// 🔧 v213 검사: 열린 기술 그림자 줄 상한 (데스크 DX.ftOpen · 후보 DP.candOpen 따로 · 넘치면 각자 오래된 것부터)
export function topenTrim(rows = [], dMax = DX.ftOpen, cMax = DP.candOpen) {
  const R = rows || []; let nc = R.filter(r => r?.dk === 0).length, nd = R.length - nc;
  if (nc <= cMax && nd <= dMax) return R;
  return R.filter(r => { if (r?.dk === 0) { if (nc > cMax) { nc--; return false; } return true; } if (nd > dMax) { nd--; return false; } return true; });
}
// 🔧 v213 검사: 실전 B·C 표 = 합친 증명 + 데스크 코인 줄만 평균 > 0 (후보 줄만으로는 안 열림)
export const flowLiveDk = (rows = []) => new Set(DT_SHADOW.filter(id => flowProof(rows, id).live && flowSplit(rows, id).md > 0));
// 기술 하나 그림자 줄 나눔: 모두(증명) · 데스크 코인 줄만 (dk 없는 옛 줄은 데스크)
export function flowSplit(rows = [], id) {
  const R = (rows || []).filter(r => r?.id === id && fin(r.net)), D = R.filter(r => r.dk !== 0);
  return { n: R.length, nd: D.length, nc: R.length - D.length, md: D.length ? r3(D.reduce((a, r) => a + r.net, 0) / D.length) : null };
}
// 카드 한 줄: '🧮 12/40 (데스크 3 · 데스크만 +0.05%)'
export function flowChip(rows = []) {
  return DT_SHADOW.map(id => {
    const p = flowProof(rows, id), s = flowSplit(rows, id);
    return `${DT_BY[id]?.emoji || ''} ${p.live && s.md > 0 ? '🟢' : p.live ? '🟡 데스크만 평균 ≤ 0' : `${Math.min(p.n, DX.ftMin)}/${DX.ftMin}`} (데스크 ${s.nd}${s.md != null ? ` · 데스크만 ${s.md > 0 ? '+' : ''}${s.md}%` : ''})`;
  }).join(' · ');
}

// ── ② 🔥 급등 자리 (순수) ─────────────────────────────────────────────────
// polls [{ at, acc:{m: 오늘 누적 거래대금}, px:{m} }] (1분마다) → { m: { rate(최근 10분 1분 평균), base(앞 1분 중간값), x, hour, rank, r10, r30 } } | null
export function hotStats(polls = [], now = Date.now(), P = DP) {
  const h = (polls || []).filter(p => p && fin(p.at) && p.at <= now + 1e3 && now - p.at <= 80 * 60e3 && p.acc).sort((a, b) => a.at - b.at);
  if (h.length < 3) return null;
  const last = h.at(-1); if (now - last.at > 3 * 60e3) return null;
  const pxAt = (m, mins) => { for (let i = h.length - 1; i >= 0; i--) if (h[i].at <= last.at - mins * 60e3 + 30e3) return h[i].px?.[m]; return undefined; };
  const out = {};
  for (const m of Object.keys(last.acc)) {
    let rec = 0, rMin = 0, hour = 0; const base = [];
    for (let i = 1; i < h.length; i++) {
      const a = +h[i].acc[m], b = +h[i - 1].acc[m]; if (!fin(a) || !fin(b)) continue;
      const dt = (h[i].at - h[i - 1].at) / 60e3; if (!(dt > 0) || dt > 5) continue;
      const v = a >= b ? a - b : a; // 하루 기준 시각에 0 으로 돌아감
      if (h[i].at > last.at - P.recMin * 60e3) { rec += v; rMin += dt; } else base.push(v / dt);
      if (h[i].at > last.at - 60 * 60e3) hour += v;
    }
    const bm = base.length >= P.baseMin ? med(base) : null, rate = rMin > 0 ? rec / rMin : null;
    const px = +last.px?.[m], p10 = +pxAt(m, 10), p30 = +pxAt(m, 30);
    out[m] = { m, px: px > 0 ? px : null, rate, base: bm, x: bm > 0 && rate != null ? r2(rate / bm) : null, rec: Math.round(rec), hour: Math.round(hour),
      r10: px > 0 && p10 > 0 ? r2((px / p10 - 1) * 100) : null, r30: px > 0 && p30 > 0 ? r2((px / p30 - 1) * 100) : null };
  }
  Object.values(out).sort((a, b) => b.hour - a.hour).forEach((s, i) => { s.rank = i + 1; });
  return out;
}
// 넣을 후보 (값 큰 순): 3배↑ · 상위 50 · 값 오름(늦은 추격 거르기) · 스테이블·BTC·정규·🔥·쉬는 코인·유의 아님
export function hotPick(stats, { hot = [], cool = {}, coins = [], now = Date.now(), warnNo = () => '' } = {}, P = DP) {
  if (!stats) return [];
  const inHot = new Set(hot.map(h => h.m));
  return Object.values(stats).filter(s => s.m !== 'KRW-BTC' && /^KRW-/.test(s.m) && !isStable(s.m) && !coins.includes(s.m) && !inHot.has(s.m) && !(cool?.[s.m] > now)
    && s.x >= P.burstX && s.rank <= P.topN && s.rec >= P.minRec && fin(s.r10) && s.r10 > 0 && s.r10 <= P.r10Max && (s.r30 == null || s.r30 <= P.r30Max) && !warnNo(s.m))
    .sort((a, b) => b.x - a.x || (a.m < b.m ? -1 : 1));
}
// 지금 🔥 자리 다듬기 (순수): 정규로 뽑힘 · 유의 · 3시간 · 30분 동안 1.5배 아래 → 뺌
export function hotPrune(hot = [], stats, now = Date.now(), { coins = [], warned = () => false } = {}, P = DP) {
  const keep = [], drop = [];
  for (const h0 of hot || []) {
    const h = { ...h0 };
    if (coins.includes(h.m)) { drop.push({ m: h.m, why: '정규 코인으로 뽑힘', cool: false }); continue; }
    if (warned(h.m)) { drop.push({ m: h.m, why: '빗썸 유의 종목', cool: true }); continue; }
    if (now - h.at >= P.maxMs) { drop.push({ m: h.m, why: '3시간 다 됨', cool: true }); continue; }
    if (stats) { const s = stats[h.m], x = s?.rate != null && h.base > 0 ? s.rate / h.base : null; h.xNow = x == null ? null : r2(x); if (x == null || x < P.fadeX) h.lowAt ||= now; else h.lowAt = 0; }
    if (h.lowAt && now - h.lowAt >= P.fadeMs) { drop.push({ m: h.m, why: `급등 식음 (30분 ${P.fadeX}배 아래)`, cool: true }); continue; }
    keep.push(h);
  }
  return { keep, drop };
}
// 🔧 v213 검사: 🔥 늦은 추격 (살 때마다 다시): 지금 10분 · 30분 오른 폭 · 넣은 뒤 오른 폭 → '' | 이유 (값을 모르면 안 삼)
export function hotChase(h, s, px, P = DP) {
  if (!h) return '';
  if (s) { if (fin(s.r10) && s.r10 > P.r10Max) return `🔥 늦은 추격 (10분 +${s.r10}%)`; if (fin(s.r30) && s.r30 > P.r30Max) return `🔥 늦은 추격 (30분 +${s.r30}%)`; }
  if (!(h.px0 > 0)) return s ? '' : '🔥 급등 값 모름';
  if (!(px > 0)) return '🔥 지금 값 모름';
  const up = (px / h.px0 - 1) * 100; return up > P.upMax ? `🔥 늦은 추격 (넣은 뒤 +${r2(up)}%)` : '';
}
// 🔧 v213 검사: 🔥 급등 자리 전체 성적 → '' | 이유 (실전 최근 6번 중 3번↑ 합계 < 0 · 그림자 10줄↑ 평균 ≤ 0)
export function hotGate(trades = [], rows = [], mode = null, P = DP) {
  const T = (trades || []).filter(t => t?.via === 'desk' && t.hot && !t.gone && fin(t.pct) && (!mode || t.mode === mode)).sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-P.liveN);
  const ts = T.reduce((a, t) => a + t.pct, 0); if (T.length >= P.liveMin && ts < 0) return `🔥 급등 실전 최근 ${T.length}번 합계 ${r2(ts)}%`;
  const R = (rows || []).filter(r => r?.hot && fin(r.net)); if (R.length >= P.shMin) { const mm = R.reduce((a, r) => a + r.net, 0) / R.length; if (!(mm > 0)) return `🔥 급등 그림자 ${R.length}줄 평균 ${r3(mm)}%`; }
  return '';
}
export const hotLeft = (h, now = Date.now()) => Math.max(0, Math.round((h.at + DP.maxMs - now) / 60e3));

// ── ③ ⚡ 선행 가족 칩 ──────────────────────────────────────────────────────
export function leadChip(p = null, on = true) {
  if (!on) return '⚡ 선행 신호 근거: 꺼짐';
  const q = p || leadProof(leadLog());
  return q.ok ? `⚡ 선행 신호 근거 🟢 (가족 G · ${q.why})` : `⚡ 선행 신호 증명 전 ${Math.min(q.n || 0, LD.minN)}/${LD.minN} (기록만)`;
}

// ── 엔진 메서드 ────────────────────────────────────────────────────────────
export const methods = {
  // 데스크 코인 = 정규 10 + 🔥 (정규에 없는 것)
  deskHot(now = Date.now()) { try { const ds = this.deskS(); return (ds.hot || []).filter(h => h?.m && !ds.coins.includes(h.m) && now - (h.at || 0) < DP.maxMs); } catch { return []; } }, // 🔧 v213 검사: 3시간 지난 자리는 바로 거름
  deskAll() { try { const ds = this.deskS(); return [...ds.coins, ...this.deskHot().map(h => h.m)]; } catch { return []; } },
  deskIsHot(m) { return this.deskHot().some(h => h.m === m); },
  deskKeep(m, now = Date.now()) { return this.deskAll().includes(m) || !!this.dkFx?.has(m) || now - (this.dkFxGone?.[m] || -Infinity) < DP.gcMs; }, // 🔧 v213 검사: 빠진 후보 기록 10분 유예
  // 🔧 v213 검사: 🔥 살 때 다시 보기 (늦은 추격 · 급등 전체 성적) → '' | 이유
  deskHotNo(m, now = Date.now(), trades = null) {
    const h = this.deskHot(now).find(x => x.m === m); if (!h) return '';
    let tr = trades; if (!tr) { try { tr = J.trades(); } catch { tr = []; } }
    const g = hotGate(tr, this.deskL().rows || [], this.cfg?.mode); if (g) return g;
    const C = (this.dkHotSt && now - this.dkHotSt.at < 30e3 && now >= this.dkHotSt.at) ? this.dkHotSt : (this.dkHotSt = { at: now, s: hotStats(this.polls || [], now) });
    const pa = this.pxAt?.[m], px = pa && now - pa.at <= DP.staleMs && this.prices?.[m] > 0 ? this.prices[m] : C.s?.[m]?.px || 0;
    return hotChase(h, C.s?.[m] || null, px);
  },
  // ① 구독에 넣을 후보 (남은 자리 room 안) · 빠진 후보 기록 지움
  deskFlowCodes(room = 0, now = Date.now()) {
    try {
      if (!this.deskOn?.() || this.deskRO?.()) { this.dkFx = new Set(); return []; }
      const ds = this.deskS(), all = this.deskAll(), keep = [...new Set((this.deskL().topen || []).filter(s => s.dk === 0 && s.st !== 'done').map(s => s.m))];
      const pool = ds.pool?.length ? ds.pool : (ds.cand || []).map(c => c?.m).filter(Boolean); // 🔧 v213 검사: v212 상태(pool 없음)면 고른 후보로
      const b = flowBatch(pool, all, room, now, keep);
      const was = this.dkFx || new Set(); this.dkFx = new Set(b);
      const G = (this.dkFxGone ||= {}); for (const m of b) delete G[m];
      let gc = false; for (const m of was) if (!this.dkFx.has(m)) { G[m] = now; gc = true; }
      for (const m of Object.keys(G)) if (!(now - G[m] < DP.gcMs)) { delete G[m]; gc = true; }
      if (gc) this.deskGc(now);
      return b;
    } catch { this.dkFx = new Set(); return []; }
  },
  // 데스크 코인·후보가 아닌 코인의 기록(체결·호가·봉·판단) 지움
  deskGc(now = Date.now()) {
    for (const k of ['dkFl', 'dkC', 'dkBk', 'dkBkH', 'dkPx']) { const o = this[k]; if (o && typeof o === 'object') for (const x of Object.keys(o)) if (!this.deskKeep(x, now)) delete o[x]; }
  },
  // ① 1초 시계에서: 후보 4코인씩 (코인마다 5초에 한 번 · deskFlow 가 기록만) · 호가 조회는 기다리지 않음
  deskFxTick(now = Date.now()) {
    const L = [...(this.dkFx || [])]; if (!L.length) return 0;
    if (now - (this.dkFxBkAt || 0) >= DP.bookMs && !this.dkFxBkBusy) { this.dkFxBkAt = now; this.dkFxBkBusy = true; Promise.resolve(this.deskFxBook(now)).catch(() => 0).finally(() => { this.dkFxBkBusy = false; }); }
    let n = 0; const i0 = this.dkFxI || 0;
    for (let k = 0; k < Math.min(DP.evalPer, L.length); k++) {
      const m = L[(i0 + k) % L.length];
      try { const b = bookNow(m, now), bk = this.dkBk?.[m], ask = +(b?.ask ?? (bk && now - bk.at <= 6e3 ? bk.units?.[0]?.ask_price : 0)) || 0; this.deskFlow(m, now, ask, true); n++; } catch { /* 그 코인만 */ }
    }
    this.dkFxI = (i0 + Math.min(DP.evalPer, L.length)) % Math.max(1, L.length);
    return n;
  },
  // ① 후보 호가 (웹소켓 앞 10개 밖) · 3초마다 5코인 한 번에 · 2분마다 다음 5코인
  async deskFxBook(now = Date.now()) {
    const L = [...(this.dkFx || [])].filter(m => !(bookNow(m, now) && now - (this.dkBk?.[m]?.at || 0) <= 5e3)); if (!L.length || !this.api?.orderbook) return 0;
    const g = Math.ceil(L.length / DP.bookN), s = (Math.floor(now / DP.bookRot) % g) * DP.bookN, pick = L.slice(s, s + DP.bookN);
    let got = 0;
    for (const o of (await this.api.orderbook(pick)) || []) {
      if (!o?.market || !this.dkFx?.has(o.market)) continue;
      (this.dkBk ||= {})[o.market] = { units: o.orderbook_units, at: now }; this.deskBkH(o.market, o.orderbook_units, now); got++;
      if (!bookNow(o.market, now)) bookPut(o.market, o.orderbook_units, now, 'rest');
      try { if (this.cfg?.wallTrade !== 'off') wallFeed(o.market, o.orderbook_units, now); } catch { /* 보조 */ }
    }
    return got;
  },
  // ② 🔥 1분마다: 다듬기 → 넣기 (호가 차이는 넣을 때 한 번 조회)
  async deskHotTick(now = Date.now()) {
    if (now - (this.dkHotAt || 0) < DP.scanMs || this.dkHotBusy) return null;
    this.dkHotAt = now; this.dkHotBusy = true;
    try {
      const ds = this.deskS(), stats = hotStats(this.polls || [], now);
      const warned = m => !!this.dkWarn?.set?.has(m);
      const pr = hotPrune(ds.hot || [], stats, now, { coins: ds.coins, warned });
      ds.hotCool ||= {}; for (const k of Object.keys(ds.hotCool)) if (!(ds.hotCool[k] > now)) delete ds.hotCool[k];
      for (const d of pr.drop) if (d.cool) ds.hotCool[d.m] = now + DP.coolMs;
      let hot = pr.keep; const ins = [];
      let gate = ''; try { gate = hotGate(J.trades(), this.deskL().rows || [], this.cfg?.mode); } catch { gate = ''; }
      if (stats && hot.length < DP.hotN && !gate) { // 🔧 v213 검사: 급등 전체 성적이 나쁘면 새로 안 넣음
        const cs = hotPick(stats, { hot, cool: ds.hotCool, coins: ds.coins, now, warnNo: m => this.deskWarnNo(m, now) }).slice(0, 4);
        if (cs.length) {
          const sp = {};
          try { for (const o of (await this.api.orderbook(cs.map(c => c.m))) || []) { const u = o?.orderbook_units?.[0], a = +u?.ask_price, b = +u?.bid_price; if (a > 0 && b > 0 && a >= b) sp[o.market] = (a - b) / ((a + b) / 2) * 100; } } catch { /* 모르면 안 넣음 */ }
          for (const c of cs) { if (hot.length >= DP.hotN) break; if (!(fin(sp[c.m]) && sp[c.m] <= DP.spMax + 1e-9)) continue; const h = { m: c.m, at: now, base: c.base, x: c.x, r10: c.r10, sp: r3(sp[c.m]), lowAt: 0, ...(c.px > 0 ? { px0: c.px } : {}) }; hot = [...hot, h]; ins.push(h); }
        }
      }
      const changed = pr.drop.length || ins.length || JSON.stringify(hot.map(h => [h.m, h.lowAt])) !== JSON.stringify((ds.hot || []).map(h => [h.m, h.lowAt]));
      ds.hot = hot;
      if (pr.drop.length || ins.length) {
        this.deskSince(ds, ins.map(h => h.m), pr.drop.filter(d => !ds.coins.includes(d.m)).map(d => d.m), now);
        (ds.hotHist ||= []).push(...ins.map(h => ({ at: now, m: h.m, in: 1, x: h.x })), ...pr.drop.map(d => ({ at: now, m: d.m, in: 0, why: d.why }))); ds.hotHist = ds.hotHist.slice(-20);
        this.dkSet = new Set(this.deskAll()); this.dkTE = null;
        try { this.liveSync?.(); } catch { /* 다음 */ }
        for (const h of ins) this.ui?.say?.('DESK', `🔥 ${this.names?.[h.m] || nm(h.m)} 급등 자리에 넣음: 최근 10분 거래대금 평소 ${h.x}배 · 10분 ${h.r10 > 0 ? '+' : ''}${h.r10}% · 크기 늘 ×${DP.half} · 최대 3시간`);
        for (const d of pr.drop) this.ui?.say?.('DESK', `🔥 ${this.names?.[d.m] || nm(d.m)} 급등 자리에서 뺌 (${d.why})`);
      }
      if (changed) this.deskSaveS(ds);
      return { ins: ins.map(h => h.m), out: pr.drop.map(d => d.m) };
    } finally { this.dkHotBusy = false; }
  },
  // ③ ⚡ 이 코인 선행 가족: { fresh, ok(증명 · 선행 길 켜짐), n }
  //  🔧 v213 검사: 증명된 줄과 같은 신호만 = leadScan 거르기(매도호가 남은 차이 ≥ 비용×2 · 깊이 ≥ 금액×5 · BTC 15분 · 30분 쉼)를
  //     통과해 leadLog 에 적힌 이 코인 줄이 30초 안일 때만 (데스크가 따로 leadSigs 를 보지 않음)
  deskLeadG(m, now = Date.now()) {
    const L = (this.dkLd ||= { at: 0, pAt: 0, sig: new Map(), ok: false, n: 0 });
    if (now - L.pAt >= DP.proofMs || now < L.pAt) { L.pAt = now; try { const p = leadProof(leadLog()); L.ok = !!p.ok && leadOn(this.cfg); L.n = p.n || 0; } catch { L.ok = false; } }
    if (now - L.at >= DP.leadMs || now < L.at) {
      L.at = now; L.sig = new Map();
      try {
        const set = new Set(this.deskAll());
        if (set.size) for (const e of leadLog()) if (e?.m && set.has(e.m) && fin(e.at) && e.at <= now + 1e3 && now - e.at <= LD.freshMs && !e.x) L.sig.set(e.m, e);
      } catch { /* 이번엔 없음 */ }
    }
    const s = L.sig.get(m) || null;
    return { fresh: !!s, ok: !!L.ok, n: L.n, s };
  },
};
