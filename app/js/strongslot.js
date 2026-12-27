// 💪 v228.91 혼자 강한 코인 · 설정·상태·AI 자리 순서 (작은 조각 · agents.js 가 읽음 · 무거운 import 없음)
//  ⚙ strongPick (회의 AI 자리) · deskStrong (유진 시장 관문 완화): 'auto'(그림자 → 증명되면 실전 · 나쁘면 3일 쉼) · 'off'(늘 예전 · 그림자 기록만) · 'on'(바로 실전 · 되돌림 없음)
//  상태 { ph: 'shadow'|'live'|'rest', since, liveAt, until, proof, rev } · 증명·되돌림 기준은 🧱 저항 완화와 같은 모양 (rsoft)
import { load, save, settings } from './store.js';

export const SGP = Object.freeze({ st: { pick: 'sgPickSt', desk: 'sgDeskSt' }, cfgKey: { pick: 'strongPick', desk: 'deskStrong' }, minN: 30, minDays: 3, t: 1.5, revN: 20, revT: -1, offDays: 3, memoMs: 10e3, rsW: 0.3, inject: 2 });
const fin = Number.isFinite;
const DAY = 86400e3;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export const sgMode = (cfg, w = 'pick') => { const v = cfg?.[SGP.cfgKey[w]]; return v === 'off' ? 'off' : v === 'on' ? 'on' : 'auto'; };
export const sgState = (w = 'pick') => { try { const s = load(SGP.st[w], {}); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
export const sgPut = (w, s) => { save(SGP.st[w], s); sgMemoReset(); };
export function sgPhase(now = Date.now(), st = {}) {
  if (st.ph === 'rest' && fin(st.until) && now < st.until) return 'rest';
  return st.ph === 'live' ? 'live' : 'shadow';
}
export function sgLive(cfg, w = 'pick', now = Date.now(), st = sgState(w)) {
  const m = sgMode(cfg, w);
  return m === 'on' ? true : m === 'off' ? false : sgPhase(now, st) === 'live';
}
// 뜨거운 길 (회의 · 유진 1초 판단): 설정·상태 10초 기억
let memo = {};
export const sgMemoReset = () => { memo = {}; };
export function sgLiveNow(w = 'pick', now = Date.now(), cfg0 = null) {
  const x = memo[w];
  if (!cfg0 && x && now - x.at <= SGP.memoMs && now >= x.at) return x.v;
  let cfg = cfg0; if (!cfg) { try { cfg = settings() || {}; } catch { cfg = {}; } }
  let v = false; try { v = sgLive(cfg, w, now); } catch { v = false; }
  if (!cfg0) memo[w] = { at: now, v };
  return v;
}

// ── 시장 분위기 몫 빼기 (회의 전 코드 점수 c0) ─────────────────────────
//  c0 의 시장 몫: ① 시완 품질 q 의 '1시간 추세' ±1 (빠지는 장에선 거의 모든 코인 −1) ② 이미 오른 정도(chaseAdj)는 이번 회의 후보 평균을 빼서 이미 0 (BTC 15분 몫 포함)
//  → 1시간 추세 칸을 '시장보다 1시간 더 올랐나'(혼자 강함 e60 > 0 → +1 · 아니면 −1)로 바꾼 값 = 코인 자기 몫 · 혼자 강함 값을 모르면 그대로
export function qMood(p, qw = 0.5) {
  const tr = p?.f?.trend1h === 'up' ? 1 : -1, e = p?.sgr?.e60;
  const rel = fin(e) ? (e > 0 ? 1 : -1) : tr;
  return qw * (tr - rel);
}
const sKey = p => { const s = +p?.sgr?.s; return fin(s) ? clamp(s, -2, 3) : 0; };
// 💪 새 AI 자리 순서: 기준에 닿을 수 있는 후보 (예전 점수 best0 또는 시장 몫 뺀 bestN 중 하나라도) → 🎯 부른 코인 먼저 → bestN + 0.3 × 혼자 강함 점수 순 · cap 개 (예전과 같은 최대 수)
//  rows 없으면 (회의 전 코드 점수 없음): 🎯 부른 코인 → 혼자 강함 점수 순
export function sgAlt(picks = [], rows = null, minNeed = 1, cap = 5) {
  const fo = p => (p?.focus ? 1 : 0);
  let keep;
  if (rows) {
    keep = rows.filter(r => Math.max(r.best0 ?? r.best, fin(r.bestN) ? r.bestN : -Infinity) >= minNeed)
      .map(r => [r, (fin(r.bestN) ? r.bestN : r.best0 ?? r.best) + SGP.rsW * sKey(r.p)])
      .sort((a, b) => fo(b[0].p) - fo(a[0].p) || b[1] - a[1]).slice(0, cap).map(x => x[0].p);
  } else keep = picks.map((p, i) => [p, i]).sort((a, b) => fo(b[0]) - fo(a[0]) || sKey(b[0]) - sKey(a[0]) || a[1] - b[1]).slice(0, cap).map(x => x[0]);
  const s = new Set(keep);
  return picks.filter(p => s.has(p));
}
export { DAY };
