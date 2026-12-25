// 🎯 v212 전담 데스크(유진) ← 차트·체결 기술 잇기 + 🔍 다인 감사 그림자 (코드 · AI 0원 · 순수 함수)
//  ① 봉 기술 14가지 (desktech.js): 코인마다 시험 기대값(btDeskTech · 받아 둔 5분봉 90일 + 1분봉 600 · 비용 뺌)을
//     전체 코인 평균 쪽으로 줄여(k=20) → 그 코인에서 기대 > 0 · 기술별 🧪 운 거르기 통과(표본 부족이면 전체 코인 t ≥ 2)인 기술만
//     자기 가족(A 자리 · D 추세 · E 눌림)으로 셈 · 코인 증명이 시작될 때 기술 목록을 고정 (그 뒤엔 새 기술이 안 들어옴 · 🧪 를 못 넘게 된 기술은 빠짐 · 코인이 다시 뽑히면 새로)
//  ② 같은 표(DT_VOTE: 🪃🔋⏬ = 'e5dip' · 💧 = 📏 vb · 〽 = 🎀 rb)는 가족 2개↑ 합의에서 한 표 (가족 ↔ 표 짝짓기로 셈)
//  ③ 체결·호가 기술 5가지 (DT_SHADOW): 기술마다 그림자 먼저 (산 값·손절·목표 그대로 · 바로 사기 · 비용 뺌)
//     → 40줄↑ · 평균 > 0 · t ≥ 2 · 🧪 운 거르기 통과 이면 그때부터 B(체결)·C(호가) 가족으로 셈 · 그 전엔 그림자 기록만
//  ④ 🔍 다인 감사 그림자: 데스크 신호마다 다인 판정(inspDesk · 회의와 같은 판정 객체)을 그림자 줄에 적음 (그래도 삼)
//     막았을 줄(안 사기·🪝 대기) 30줄↑ · 한국 날짜 3일↑ · 비용 뺀 평균 < 0 · t ≤ −2 · 🧪 ✗ 아님 → 🟢 실전 (다인이 막으면 안 삼)
//     실전 뒤 막은 줄 최근 20줄 평균 ≥ 0 → 다시 그림자 (그 뒤 줄로만 다시 증명)
//  손절·하루 손실·브레이커·거부권·잠금·block 은 그대로 (이 파일은 '더 안 사는' 쪽으로만 바꿈 · 기술은 가족을 채울 뿐 관문을 안 풂)
import { statA, aggSum, verdict } from './robust.js';
import { DT_BY, DT_BAR, DT_SHADOW, DT_VOTE } from './desktech.js';

export const DX = Object.freeze({
  k: 20, barMs5: 6 * 60e3, barMs1: 2 * 60e3, drift: 0.3,
  flowMs: 5e3, ftEvery: 5 * 60e3, ftMin: 40, ftT: 2, ftKeep: 3000, ftOpen: 120, /* 🎯 v226.24 고침 3: 열린 기술 그림자(데스크) 상한 80 × 15/10 (감시 코인 15개) */
  auMin: 30, auDays: 3, auT: -2, auBack: 20, auPickMs: 3 * 60e3, auFresh: 90e3,
  n5: 600, n1: 600, bkKeep: 150, bkGap: 900,
  vt: Object.freeze({ minN: 20, minIs: 12, minOos: 6 }), // 🔧 v212 검사: 기술별 🧪 (코인 하나 봉이라 줄이 적음)
});
const fin = Number.isFinite;
const r3 = x => +(+x).toFixed(3), r2 = x => +(+x).toFixed(2);
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);

// ── ① 기술 기대값 ─────────────────────────────────────────────────────────
// per: { m: { at, ids: { id: { n, mean } } } } → 전체 코인 평균 { id: { n, mean } } (줄 수 무게)
export function techPool(per = {}) {
  const acc = {};
  for (const x of Object.values(per || {})) for (const [id, s] of Object.entries(x?.ids || {})) {
    if (!(s?.n > 0) || !fin(s.mean)) continue; const a = (acc[id] ||= { n: 0, sum: 0, ss: 0, sd: true });
    a.n += s.n; a.sum += s.n * s.mean;
    if (fin(s.se) && s.n > 1) a.ss += (s.n - 1) * s.se * s.se * s.n + s.n * s.mean * s.mean; else a.sd = false; // 🔧 v212 검사: 전체 t (표준오차 없는 옛 기록이 섞이면 모름)
  }
  return Object.fromEntries(Object.entries(acc).map(([id, a]) => { const st = a.sd ? statA([a.n, a.sum, a.ss]) : null; return [id, { n: a.n, mean: r3(a.sum / a.n), t: st && fin(st.t) ? r2(st.t) : null }]; }));
}
// 이 코인 기술 기대 (줄인 값): (n·평균 + k·전체 평균) ÷ (n + k) · 전체 기록이 없으면 0 쪽으로
//  v: 이 코인 🧪 운 거르기 ('ok'|'few'|'fail') · pt: 전체 코인 t
export function techEv(per = {}, m, pool = techPool(per), k = DX.k) {
  const own = per?.[m]?.ids || {}, out = {};
  for (const id of DT_BAR) {
    const s = own[id], p = pool[id], n = s?.n > 0 && fin(s.mean) ? s.n : 0, pm = p?.n > 0 && fin(p.mean) ? p.mean : 0;
    if (!n && !(p?.n > 0)) continue;
    out[id] = { n, mean: n ? s.mean : null, pm: r3(pm), s: r3(((n ? n * s.mean : 0) + k * pm) / (n + k)), v: s?.v || null, pt: fin(p?.t) ? p.t : null };
  }
  return out;
}
// 🔧 v212 검사: 가족으로 셀 기술 = 줄인 기대 > 0 · 이 코인 🧪 '안 됨' 아님 · ('통과' 이거나 · 표본 부족이면 전체 코인 평균 > 0 · t ≥ 2)
export const techOk = e => !!e && fin(e.s) && e.s > 0 && e.v !== 'fail' && (e.v === 'ok' || (e.pm > 0 && fin(e.pt) && e.pt >= DX.ftT));
// btDeskTech 결과 → 저장용 { id: { n, mean } } (작게)
//  🔧 v212 검사: 표준오차 · 이 코인 🧪 운 거르기 (rows 가 있으면 · 줄이 적어 20줄 · 앞 12 · 뒤 6)
export const techSlim = bt => Object.fromEntries(Object.entries(bt?.ids || {}).filter(([, s]) => s?.n > 0 && fin(s.mean)).map(([id, s]) => {
  let v = null; try { v = Array.isArray(s.rows) ? verdict(s.rows.filter(r => fin(r?.t) && fin(r?.net)), DX.vt).st : null; } catch { v = null; }
  return [id, { n: s.n, mean: r3(s.mean), ...(fin(s.se) ? { se: +(+s.se).toFixed(4) } : {}), ...(v ? { v } : {}) }];
}));
// 화면: 이 코인에서 기대 > 0 인 기술 위 n개
export function bestTech(ev = {}, n = 2) {
  return Object.entries(ev || {}).filter(([, e]) => fin(e?.s) && e.s > 0).sort((a, b) => b[1].s - a[1].s).slice(0, n).map(([id, e]) => ({ id, emoji: DT_BY[id]?.emoji || '', ko: DT_BY[id]?.ko || id, s: e.s, n: e.n }));
}

// ── ② 봉 기술 → 가족 (기대 > 0 · 막 닫힌 봉 · 값이 안 벗어남) ──────────────
// hits: deskScan 결과 · ev: techEv · now · px(지금 매도호가) → { A:[hit], D:[hit], E:[hit] } (같은 표는 센 것 하나)
//  lock (🔧 v212 검사): 증명 시작 때 고정한 기술 목록 Set · 그 밖 기술은 안 셈 (증명된 뒤 신호 구성이 안 바뀌게)
export function barFams(hits = [], ev = {}, now = Date.now(), px = 0, lock = null) {
  const out = { A: [], D: [], E: [] }, seen = new Set();
  for (const h of [...(hits || [])].sort((a, b) => (b?.strength || 0) - (a?.strength || 0))) {
    const d = DT_BY[h?.id]; if (!d?.bt || !out[d.family]) continue;
    if (lock && !lock.has(h.id)) continue;
    const e = ev?.[h.id]; if (!techOk(e)) continue; // 이 코인에서 기대 > 0 · 🧪 통과 기술만
    const u = d.tf === '1m' ? 1 : 5, endMs = (h.at + u) * 60e3;
    if (!(fin(endMs) && now - endMs <= (u === 1 ? DX.barMs1 : DX.barMs5) && now >= endMs - 1e3)) continue; // 막 닫힌 봉의 신호만
    if (px > 0 && h.entry > 0 && Math.abs(px / h.entry - 1) * 100 > DX.drift) continue; // 이미 벗어남
    const vt = DT_VOTE[h.id] || h.id; if (seen.has(vt)) continue; seen.add(vt);
    out[d.family].push({ ...h, ev: e.s, vote: vt });
  }
  return out;
}
// 가족 2개↑ 합의: 가족마다 근거 표(vote) 목록 → 서로 다른 표로 셀 수 있는 가족 수 (가족 ↔ 표 짝짓기 최대)
//  fv: { A: ['bo', 'e5dip'], B: ['B'], ... } (켜진 가족만) → 수
export function voteMatch(fv = {}) {
  const fams = Object.keys(fv).filter(k => (fv[k] || []).length), used = new Map();
  const tryF = (f, seen) => { for (const v of fv[f]) { if (seen.has(v)) continue; seen.add(v); if (!used.has(v) || tryF(used.get(v), seen)) { used.set(v, f); return true; } } return false; };
  let n = 0; for (const f of fams) if (tryF(f, new Set())) n++;
  return n;
}

// ── ③ 체결·호가 기술 그림자 증명 ──────────────────────────────────────────
// rows [{ t, id, m, net }] → { live, n, m, t, why }
export function flowProof(rows = [], id) {
  const R = (rows || []).filter(r => r?.id === id && fin(r.net)), st = statA(aggSum(R.map(r => [1, r.net, r.net * r.net])));
  const base = { live: false, n: st.n, m: st.n ? r3(st.m) : null, t: st.n > 1 && fin(st.t) ? r2(st.t) : null };
  if (st.n < DX.ftMin) return { ...base, why: `그림자 ${st.n}/${DX.ftMin}` };
  if (!(st.m > 0)) return { ...base, why: `평균 ${r3(st.m)}% ≤ 0` };
  if (!(st.t >= DX.ftT)) return { ...base, why: `t ${r2(st.t)} < ${DX.ftT}` };
  const v = verdict(R.map(r => ({ t: r.t, net: r.net })));
  if (v.st !== 'ok') return { ...base, why: `🧪 ${v.why}` }; // 🔧 v212 검사: 표본 부족도 아직
  return { ...base, live: true, why: `평균 +${r3(st.m)}% · t ${r2(st.t)}` };
}
export const flowLive = (rows = []) => new Set(DT_SHADOW.filter(id => flowProof(rows, id).live));
// 체결 기록(데스크 dkFl {t, v, b, p}) → desktech2 모양 [at, 원, 매수, 가격]
export const flowRows = (buf = []) => (buf || []).filter(x => x && x.p > 0 && x.v > 0).map(x => [x.t, x.v, x.b === 1, x.p]);

// ── ④ 🔍 다인 감사 그림자 ─────────────────────────────────────────────────
const blocks = r => r && (r.dn === 'N' || r.dn === 'W') && fin(r.net);
// 막았을 줄 통계 (from 뒤만)
export function dnStat(rows = [], from = 0) {
  const R = (rows || []).filter(r => blocks(r) && !(r.t <= from)), st = statA(aggSum(R.map(r => [1, r.net, r.net * r.net])));
  return { R, n: st.n, m: st.n ? r3(st.m) : null, t: st.n > 1 && fin(st.t) ? r2(st.t) : null, days: new Set(R.map(r => kstDay(r.t))).size };
}
// 상태 한 걸음 (순수): s { live, at, cut } → { s, change }
export function dnStep(s0, rows = [], now = Date.now()) {
  const s = { live: false, ...(s0 && typeof s0 === 'object' ? s0 : {}) };
  let change = null;
  if (!s.live) {
    const P = dnStat(rows, s.cut || 0);
    s.look = { n: P.n, m: P.m, t: P.t, days: P.days };
    if (P.n >= DX.auMin && P.days >= DX.auDays && P.m < 0 && P.t != null && P.t <= DX.auT) {
      const v = verdict(P.R.map(r => ({ t: r.t, net: -r.net }))); // 막아서 아낀 몫이 앞·뒤 모두 + 인가
      if (v.st !== 'fail') { Object.assign(s, { live: true, at: now }); change = { kind: 'live', ...s.look }; }
      else s.look.rb = v.why;
    }
  } else {
    const P = dnStat(rows, s.at || 0), L = P.R.slice(-DX.auBack), st = statA(aggSum(L.map(r => [1, r.net, r.net * r.net])));
    s.look = { n: P.n, m: P.m, t: P.t, days: P.days, back: L.length, bm: L.length ? r3(st.m) : null };
    if (L.length >= DX.auBack && st.m >= 0) { Object.assign(s, { live: false, cut: now, at: now }); change = { kind: 'back', n: L.length, m: r3(st.m) }; }
  }
  return { s, change };
}
// 카드 글: '🔍 다인 감사 그림자 n/30' · '🔍 다인 감사 🟢 실전 (막음)'
export function dnChip(s = {}) {
  if (s?.live) return `🔍 다인 감사 🟢 실전 (막음${s.look?.back ? ` · 최근 ${s.look.back}/${DX.auBack} ${s.look.bm >= 0 ? '+' : ''}${s.look.bm ?? '—'}%` : ''})`;
  const n = Math.min(DX.auMin, s?.look?.n || 0);
  return `🔍 다인 감사 그림자 ${n}/${DX.auMin}${s?.look?.n >= DX.auMin ? ` · ${s.look.days}일 · 평균 ${s.look.m}% · t ${s.look.t ?? '—'}` : ''}`;
}
export const dnText = c => (c.kind === 'live'
  ? `🔍 다인 감사 → 🟢 실전: 다인이 막았을 데스크 신호 ${c.n}줄(${c.days}일) 비용 뺀 평균 ${c.m}% · t ${c.t} → 이제 다인이 '안 사기'면 데스크도 안 삼`
  : `🔍 다인 감사 → 다시 그림자: 실전 뒤 막은 신호 최근 ${c.n}줄 평균 ${c.m}% ≥ 0 (막은 게 손해 아님)`);
