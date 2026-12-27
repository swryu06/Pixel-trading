// 🧱 v228.89 '바로 위 저항' 기준 연습 (코드 · AI 0원 · 그림자 → 증명 → 실전 · 되돌림)
//  왜: 대표님 — 승우 관망 92% · '바로 위 저항'이 회의의 48% → 68%. 저항이 정말 가깝고 단단할 때만 막아 보자 (단, 증명 먼저)
//  지금 규칙: '바로 위 저항'(resistance) 이 나오면 막힘 — 코드 리스크 팀 (호가 쏠림 ≤ −0.4 → 걸림) · 도현·승우·리스크 위원회 AI 가 고른 위험 코드
//  새 규칙 (rsJudge): 아래 둘 중 하나일 때만 '막는 저항'
//   ① 차트 저항이 가깝고 단단함: 위 저항까지 rp% < 한계 lim · 그 줄 꼭지(닿은 횟수) rn ≥ 2 (📊 chartfeat 1시간 확인된 꼭지 · 0.5 ATR 안 묶음)
//   ② 큰 매도벽이 가까움: 위 매도벽(평소 호가 3배↑ · tape askWall) 까지 거리 < lim · 먹히는 중(소진 50%↑)이 아님
//   한계 lim = max(시완 목표 %, 왕복 비용(수수료+미끄러짐) × 2)
//   차트 지지·저항을 못 잰 후보는 '모름' → 예전 규칙 그대로 (약하다고 안 봄) · 🔧 v228.92 호가를 한계까지 못 본 후보도 '모름'
//  그림자: 관망으로 끝났고 이유가 '바로 위 저항' 하나뿐인데 새 규칙이면 안 막혔을 후보 = '저항 완화 그림자 매수' → 🔭 관망 성적표와 같은 채점 (30·60분 · 규칙대로 팔았으면 · 비용 뺌)
//  증명 (가장 엄격한 그림자 → 실전 규칙과 같은 모양): 그림자 30건↑ · 3일↑ · 평균 > 0 · t > 1.5 · 앞·뒤 절반 모두 + · 같은 기간 실제 거래 평균보다 나쁘지 않음
//  ⚙ resistSoft 'auto'(기본): 증명되면 실전 · 'off': 늘 예전 규칙 (그림자 기록만) · 'on': 바로 실전 (되돌림 없음)
//  실전: 약한 저항은 막지 않음 → 코드 리스크 팀은 '아슬'로만 · 도현·승우 관망 이유에서 '바로 위 저항'만 뺌 (다른 위험은 그대로)
//   · 🔧 위원회 길(기본 · 도현 빼기 + 리스크 위원회): 승우 기각에 약한 저항만 남았으면 → 👔 거절권만 규칙대로 ×0.5 매수 (확신 = 매수 기준 · 거절권 꺼짐·쉼·한도면 기각 그대로)
//   · 위원회 없는 길: 남은 위험이 없으면 승우 자기 확신으로 🎚 매수 기준을 봄 (55 상한 없음) · 도현은 예전 ⚖ 규칙
//   · AI 에겐 '저항 있음(약함)' 한 줄 · 꼭대기 추격·유동성·공지·예산·동시 보유·손절은 하나도 안 건드림 (은호: 추격 규칙은 그대로)
//  ↩ 되돌림: 실전 뒤 이 완화로 산 거래 20건↑ 평균 < 0 · t < −1 → 3일 예전 규칙 → 다시 그림자 (그 뒤 것만 셈)
import { refOk } from './labrf.js'; // 🧮 v228.92 증명 심판
import { load, save, settings } from './store.js';
import { setRsWeak, riskK } from './codecrew.js';
import { TAPE } from './tape.js';

export const RS = Object.freeze({ st: 'rsSoftSt', minN: 30, minDays: 3, t: 1.5, revN: 20, revT: -1, offDays: 3, touch: 2, rtX: 2, eatPct: 50, memoMs: 10e3 });
const fin = Number.isFinite;
const DAY = 86400e3;
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
export const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
export function tOf(a) {
  const n = a.length; if (n < 2) return null;
  const m = mean(a), v = a.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1), se = Math.sqrt(v / n);
  return se > 1e-9 ? r2(Math.max(-99, Math.min(99, m / se))) : m > 1e-9 ? 99 : m < -1e-9 ? -99 : 0;
}
export const rsMode = cfg => (cfg?.resistSoft === 'off' ? 'off' : cfg?.resistSoft === 'on' ? 'on' : 'auto');
export const rtOf = cfg => { const v = ((+cfg?.feePct || 0) + (+cfg?.slippagePct || 0)) * 2; return fin(v) && v > 0 ? v : 0.18; };

// ── 새 규칙 (순수) ─────────────────────────────────────────────────────
// pick: 회의 후보 (cf: 📊 차트 특징 · tape: 체결·호가 벽 · sim: 시완 목표) → { known, block, weak, rp, rn, wall, lim }
export function rsJudge(pick, cfg = {}) {
  const cf = pick?.cf, sim = pick?.sim || {}, rt = rtOf(cfg);
  const tp = fin(+sim.targetPct) && +sim.targetPct > 0 ? +sim.targetPct : 0;
  const lim = r2(Math.max(tp, RS.rtX * rt));
  const known = !!cf && cf.rk === 1;
  // 🔧 줄 값(ru)이 있으면 지금 가격으로 다시 잼: 지금 가격보다 위인 가장 가까운 줄 (이미 넘은 줄은 저항 아님) · 없으면 예전 rp (닫힌 1시간 봉 종가 기준)
  const px = +pick?.ticker?.price, ru = known && Array.isArray(cf.ru) && px > 0 ? cf.ru.filter(x => Array.isArray(x) && fin(+x[0]) && +x[0] > 0) : null;
  const nx = ru ? ru.filter(x => +x[0] > px).sort((a, b) => a[0] - b[0])[0] : null;
  const rp = ru ? (nx ? r2((nx[0] / px - 1) * 100) : null) : known && fin(cf.rp) ? cf.rp : null;
  const rn = ru ? (nx && fin(+nx[1]) ? +nx[1] : null) : known && fin(cf.rn) ? cf.rn : null;
  const lvB = rp != null && rp < lim && rn >= RS.touch;
  const tp0 = pick?.tape, w = tp0?.askWall, wd0 = w && fin(+w.distPct) ? +w.distPct : null;
  const wallN = wd0 != null && wd0 < lim && !(+w.eatPct >= RS.eatPct);
  // 🔧 v228.92 0.5% 밖 매도벽 (askFar) 도 봄 · 체결·호가를 못 읽었거나 본 호가가 한계(lim)까지 안 닿으면 '모름' → 예전 규칙 (차트를 못 잰 것과 같게)
  const f = tp0?.askFar, fd = f && fin(+f.distPct) ? +f.distPct : null, wallF = fd != null && fd < lim;
  const cov = !tp0 ? 0 : fin(+tp0.askCov) ? Math.max(+tp0.askCov, TAPE.nearPct) : TAPE.nearPct, wk = !!tp0 && lim <= cov;
  const wallB = wallN || wallF, wd = wallN ? wd0 : wallF ? fd : wd0 ?? fd;
  const block = lvB || wallB;
  return { known, block, weak: known && wk && !block, wk, rp, rn, wall: wd, lim, why: lvB ? 'level' : wallB ? 'wall' : '' };
}
// 한 줄 (사무실 말 · AI 메모)
const rsSay0 = J => `저항 있음(약함): ${J.rp != null ? `위 저항 +${J.rp}% · 닿음 ${J.rn ?? 0}번` : '1시간 위 저항 없음'}${J.wall != null ? ` · 매도벽 +${J.wall}%` : ''} (한계 ${J.lim}%보다 멀거나 약함)`;
// 🛡 v228.99 리스크팀 규칙 공부가 뺀 규칙도 같이 (J.rl: 그 규칙만 · J.xs: 저항 + 그 규칙)
export const rsSay = J => (J?.rl ? J.say : J?.xs ? `${rsSay0(J)} · ${J.xs.say}` : rsSay0(J));
// 사무실 말 '…은 뺍니다' 앞 이름 (저항만이면 예전 글 그대로)
export const rsKo = J => (J?.rl ? `${J.ko} 이유는` : J?.xs ? `'바로 위 저항'·${J.xs.ko} 이유는` : "'바로 위 저항'은");
// 🛡 v228.99 risklearn.js 가 걸어 둠 { drop(j, pick, cfg, now) → null | { rl, codes, ko, say }, note(pick, cfg, now) → '' } · 안 걸면 예전 그대로
var RS_X; // eslint-disable-line no-var -- 모듈 불러오는 순서와 상관없이
export function setRsX(o) { RS_X = o && typeof o === 'object' ? o : null; }

// ── 상태 · 실전 여부 ──────────────────────────────────────────────────
export const rsState = () => { try { const s = load(RS.st, {}); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
// 'shadow'(🧪 연습) · 'live'(🟢 실전) · 'rest'(↩ 3일 예전 규칙)
export function rsPhase(now = Date.now(), st = rsState()) {
  if (st.ph === 'rest' && fin(st.until) && now < st.until) return 'rest';
  return st.ph === 'live' ? 'live' : 'shadow';
}
export function rsLive(cfg, now = Date.now(), st = rsState()) {
  const m = rsMode(cfg);
  return m === 'on' ? true : m === 'off' ? false : rsPhase(now, st) === 'live';
}
// 리스크 팀 코드 고리 (설정·상태는 10초 기억 · 실패하면 예전 규칙)
let memo = { at: 0, live: false, cfg: null };
export const rsMemoReset = () => { memo = { at: 0, live: false, cfg: null }; };
export function rsNow(now = Date.now()) {
  if (now - memo.at > RS.memoMs || now < memo.at) { let cfg = {}; try { cfg = settings() || {}; } catch { cfg = {}; } memo = { at: now, cfg, live: rsLive(cfg, now) }; }
  return memo;
}
export const rsWeakLive = (pick, now = Date.now()) => { const m = rsNow(now); return !!m.live && rsJudge(pick, m.cfg).weak; };
setRsWeak(p => rsWeakLive(p));

// 도현·승우 관망 이유에서 약한 저항만 뺌 (실전일 때만) → 뺐으면 판정 결과 J · 아니면 null
export function rsDrop(j, pick, cfg, now = Date.now()) {
  let X = null; try { X = RS_X?.drop?.(j, pick, cfg, now) || null; } catch { X = null; } // 🛡 v228.99 실전으로 약해진 규칙 코드
  try {
    if (!j || !Array.isArray(j.risk_codes) || !j.risk_codes.includes('resistance')) return X;
    if (!rsLive(cfg, now)) return X;
    const J = rsJudge(pick, cfg); if (!J.weak) return X;
    j.risk_codes = j.risk_codes.filter(c => c !== 'resistance'); j.rsc = 1;
    return X ? { ...J, xs: X } : J;
  } catch { return X; }
}
// AI 에게 보여 줄 한 줄 (실전 · 약한 저항일 때만 · 아니면 '')
export function rsNote(pick, cfg, now = Date.now()) {
  let x = ''; try { x = RS_X?.note?.(pick, cfg, now) || ''; } catch { x = ''; } // 🛡 v228.99
  try { if (!rsLive(cfg, now)) return x; const J = rsJudge(pick, cfg); return J.weak ? `\n🧱 ${rsSay0(J)} → '바로 위 저항'만으로는 관망 이유가 안 돼요 (다른 위험은 그대로 보세요)${x}` : x; } catch { return x; }
}
// 코드 리스크 팀이 이 후보에 호가 매도벽 저항을 봤나 (실전 영향 표시용)
export const codeWall = pick => { try { const im = +pick?.book?.imbalance; return fin(im) && im <= -riskK().wall; } catch { return false; } };

// ── 증명 · 되돌림 (순수: 🔭 관망 성적표 줄을 받음) ──────────────────────
// rows: holdbook 줄 { at, s(그림자), g:[30분, 60분, 최고], b(삼), x(실제 거래 %), lv(완화로 영향) } · since: 이 시각 뒤 것만
//  🛡 v228.99 pick: 어떤 줄을 셀지 (없으면 저항 그림자 s · 리스크팀 규칙 공부가 같은 셈을 씀)
export function rsProof(rows, since = 0, base = null, pick = null) {
  const xs = (rows || []).filter(r => r && (pick ? pick(r) : r.s) && !r.b && fin(r.g?.[1]) && r.at >= since).sort((a, b) => a.at - b.at);
  const v = xs.map(r => r.g[1]), n = v.length, h = Math.floor(n / 2);
  const days = new Set(xs.map(r => kstDay(r.at))).size;
  const m = mean(v), t = tOf(v), h1 = h ? mean(v.slice(0, h)) : null, h2 = n - h ? mean(v.slice(h)) : null;
  const vsLive = base == null || !fin(base) || (fin(m) && m >= base);
  const pass = n >= RS.minN && days >= RS.minDays && m > 0 && t > RS.t && h1 > 0 && h2 > 0 && vsLive;
  return { n, days, m: r3(m), t, h1: r3(h1), h2: r3(h2), base: r3(base), vsLive, pass };
}
export function rsRevert(rows, since = 0, pick = null) {
  const xs = (rows || []).filter(r => r && (pick ? pick(r) : r.lv) && r.b && fin(r.x) && r.at >= since).sort((a, b) => a.at - b.at), v = xs.map(r => r.x);
  const n = v.length, m = mean(v), t = tOf(v);
  return { n, m: r3(m), t, bad: n >= RS.revN && m < 0 && t < RS.revT };
}
// 한 걸음 (채점 뒤 · 회의 기록 뒤): 쉼 끝 → 그림자(새로 셈) · 그림자 증명 → 실전 · 실전 나쁨 → 3일 쉼. 바뀌면 { say }
export function rsStep(cfg, rows, base = null, now = Date.now()) {
  const st = rsState(), mode = rsMode(cfg);
  if (!st.since) { st.since = now; save(RS.st, st); }
  if (st.ph === 'rest' && fin(st.until) && now >= st.until) { const s = { ph: 'shadow', since: st.until }; save(RS.st, s); rsMemoReset(); return { ph: 'shadow', say: '🧱 저항 완화: 3일 쉼 끝 → 다시 연습 (새로 셈)' }; }
  if (mode !== 'auto') return null;
  const ph = rsPhase(now, st);
  if (ph === 'shadow') {
    const P = rsProof(rows, st.since || 0, base);
    if (!P.pass) return null;
    if (!refOk('rsoft', () => ({ rows: (rows || []).filter(r => r && r.s && !r.b && fin(r.g?.[1]) && r.at >= (st.since || 0)).map(r => ({ m: r.m, at: r.at, v: r.g[1] })) }), { ko: '🧱 저항 완화', now })) return null; // 🧮 v228.92 심판 보류 → 그림자 그대로 (다음 걸음에 다시)
    save(RS.st, { ph: 'live', since: st.since, liveAt: now, proof: { n: P.n, d: P.days, m: P.m, t: P.t } }); rsMemoReset();
    return { ph: 'live', say: `🧱 저항 완화 증명 (${P.n}건 · ${P.days}일 · 평균 +${P.m}% · t ${P.t}) → 실전: 약한 저항은 안 막아요` };
  }
  if (ph === 'live') {
    const R = rsRevert(rows, st.liveAt || 0);
    if (!R.bad) return null;
    save(RS.st, { ph: 'rest', since: st.since, until: now + RS.offDays * DAY, rev: { n: R.n, m: R.m, t: R.t, at: now } }); rsMemoReset();
    return { ph: 'rest', say: `🧱 저항 완화로 산 거래 ${R.n}건 평균 ${R.m}% (t ${R.t}) → ${RS.offDays}일 예전 규칙` };
  }
  return null;
}
