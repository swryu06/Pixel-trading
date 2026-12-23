// ⏳ v206 아깝게 떨어진 코인 한 봉 더 보기 (코드 · AI 0원 · 그림자 먼저)
//  회의 매수가 🎚 확신도 관문 하나에만 막혔고 문턱과 5점 안(지금 쓰는 식·눈금 값으로)이면 지켜봄 (3개까지 · 15분)
//   · 🔧 v206 검토: 관문 뒤쪽 회의 점검도 미리 봄 → 🔍 다인 실전 거부권('안 사기'·🪝 대기) · 💸 수수료 관문 · 🔬 부검 규칙이면 안 지켜봄
//   · 크기 상한도 미리 정함: 리스크 팀·승우 크기 × 위험 크기(scalpMult) × 🪙🆕 × ⭐ 미만 ×0.5 × 🌫 × ⚠ (1을 안 넘음)
//  회의 뒤 완전히 새로 시작한 5분봉이 닫히면 코드로 다시 봄 (🔧 v206 검토: 회의 때 진행 중이던 봉은 새 정보가 거의 없어 안 씀):
//   · 종가 > 계획의 무효선(손절 가격) · 종가 ≥ 회의 가격 − 0.15% · 지금 매도호가 ≤ 회의 가격 + 0.6% (벌써 달아났으면 안 삼)
//   · 새 빨간 불 없음: 🚫 큰 악재(hardVeto·악재 기사·유의 종목) · 🧨 진짜 하락 · 호가 차이 · 📏 호가÷손절 · block()
//   · 확인 가점: 버팀 +3 · 양봉이고 종가 ≥ 회의 가격이면 +2 더 → (관문 값 + 가점) ≥ 문턱이면 통과
//  그림자: 통과하면 '샀다면'(👻 nmGhost · 실제 계획 손절·목표 · 📐 자리 매도 규칙)만 적고 채점
//  실제 매수(증명 뒤 · 모드 따로): 채점된 그림자 30줄↑ · 평균 > 0 · t ≥ 1.5 · 보통 회의 매수 평균 − 표준오차보다 못하지 않음 · 10줄 늘 때만 다시 판정
//   · 크기: 이 길 첫 20건은 ×0.5 · 그 뒤 합계 ≥ 0 이면 ×1 (아니면 ×0.5) · 그리고 회의 때 정한 크기 상한 이하
//   · 하루 NM.day 번 · 보유 NM.maxOpen 개 (🔁·🆕 코드 매수 횟수와 따로)
//  그림자 줄도 실제 매수와 같은 후보만: 손절 폭 상한(1.2%) · 코드 매수 막힘(codeNo · 자동 여부만 뺌) · 🧭 성적 쉼
//   · 코드 매수 공통 길(codebuy.js codeBuy): codeIn 잠금 · 매수 잠금 · 📖 호가 관문 · 체결 기록 · 안 사졌으면 횟수 돌려줌 · 손절 폭 상한 1.2% · 하루 손실(dayUnreal)
//   · 되돌림: 실제로 산 이 길 거래 20건↑ · 평균 + 표준오차 < 0 → 다시 그림자 (그 뒤 줄로 다시 셈)
import { load, save } from './store.js';

const fin = Number.isFinite;
const r3 = x => Math.round(x * 1000) / 1000;
export const NM = Object.freeze({ max: 3, ttlMs: 15 * 60e3, margin: 5, tol: 0.15, run: 0.6, bonusHold: 3, bonusUp: 2, waitMs: 2 * 60e3, day: 3, key: 'nmState', log: 'nmLog', logKeep: 200, ghost: 'nmGhost', minA: 30, tMin: 1.5, minB: 10, every: 10, warmN: 20, backN: 20, maxOpen: 1, via: 'nearMiss' });
const ms = xs => { const n = xs.length; if (!n) return { n: 0, m: null, se: null }; const m = xs.reduce((s, x) => s + x, 0) / n, se = n >= 2 ? Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1) / n) : null; return { n, m: r3(m), se: se == null ? null : r3(se) }; };
export const barStartOf = at => Math.floor(at / 300e3) * 300e3;
const barMs = b => (fin(b?.ms) ? b.ms : Date.parse(String(b?.t).slice(0, 19) + '+09:00'));

// 지켜볼까: 관문 값 gv · 문턱 thr (gv < thr · thr − gv ≤ 5)
export const nmNear = (gv, thr) => fin(gv) && fin(thr) && gv < thr && thr - gv <= NM.margin + 1e-9;
// 목록에 넣기 (지난 것 빼고 · 같은 코인은 새것으로 · 3개까지 · 오래된 것부터 뺌)
export function nmArm(list = [], w, now = Date.now()) {
  const L = (list || []).filter(x => now - x.at < NM.ttlMs && x.m !== w.m);
  L.push(w);
  return L.slice(-NM.max);
}
// 볼 봉: 회의 뒤 처음 시작하는 5분봉 (시작 시각)
export const nmB0 = at => barStartOf(at) + 300e3;
// 그 봉이 닫히는 시각
export const nmDue = at => nmB0(at) + 300e3;
// 회의 뒤 처음 시작한 5분봉이 닫혔으면 그 봉 · 아직 안 닫혔으면 null
export function nmBar(bars = [], at, now = Date.now()) {
  const b0 = nmB0(at);
  return (bars || []).filter(b => fin(barMs(b)) && barMs(b) >= b0 && barMs(b) + 300e3 <= now).sort((a, b) => barMs(a) - barMs(b))[0] || null;
}
// 코드로 다시 보기 → { ok, why, bonus, v2 }
//  w: { px(회의 가격), sup(무효선 가격), v(관문 값), thr } · x: { ask, sp, spMax, bad, rd, blockWhy, spr }
export function nmCheck(w, bar, x = {}) {
  if (!bar || !(bar.close > 0)) return { ok: false, why: '닫힌 5분봉 없음' };
  if (!(w?.px > 0) || !fin(w.v) || !fin(w.thr)) return { ok: false, why: '계획 없음' };
  if (fin(w.sup) && w.sup > 0 && !(bar.close > w.sup)) return { ok: false, why: '무효선 아래 마감' };
  if (bar.close < w.px * (1 - NM.tol / 100)) return { ok: false, why: `회의 가격 −${NM.tol}% 아래 마감` };
  if (!(x.ask > 0)) return { ok: false, why: '호가 모름' };
  if (x.ask > w.px * (1 + NM.run / 100)) return { ok: false, why: `회의 가격 +${NM.run}% 넘게 달아남` };
  if (x.bad) return { ok: false, why: `🚫 ${String(x.bad).slice(0, 30)}` };
  if (x.rd) return { ok: false, why: '🧨 진짜 하락' };
  if (!fin(x.sp)) return { ok: false, why: '호가 차이 모름' };
  if (fin(x.spMax) && x.sp > x.spMax) return { ok: false, why: `호가 차이 ${x.sp.toFixed(2)}% > ${x.spMax}%` };
  if (x.spr) return { ok: false, why: '📏 호가÷손절' };
  if (x.blockWhy) return { ok: false, why: `🛡 ${String(x.blockWhy).slice(0, 30)}` };
  const bonus = NM.bonusHold + (bar.close > bar.open && bar.close >= w.px ? NM.bonusUp : 0), v2 = w.v + bonus;
  if (v2 < w.thr) return { ok: false, why: `가점 +${bonus} 넣어도 ${v2} < ${w.thr}`, bonus, v2 };
  return { ok: true, why: `한 봉 버팀 · 가점 +${bonus} → ${v2} ≥ ${w.thr}`, bonus, v2 };
}
// 증명: A = 채점된 그림자(이 모드) · B = 보통 회의 매수(이 모드)
export function nmJudge(gs = [], trades = [], mode = 'dry', since = 0) {
  const okM = m => (m || 'dry') === (mode || 'dry');
  const a = ms((gs || []).filter(g => okM(g.md) && !(g.at <= since)).map(g => (fin(g.pct) ? g.pct : g.sim)).filter(fin));
  const b = ms((trades || []).filter(t => okM(t.mode) && t.mode !== 'hand' && !t.gone && fin(t.pct) && (t.via || 'meet') === 'meet').slice(-100).map(t => t.pct));
  const se = a.se ?? 0, t = se > 0 ? a.m / se : a.m > 0 ? Infinity : 0;
  let ok = false, why;
  if (a.n < NM.minA) why = `채점된 그림자 ${a.n}/${NM.minA}줄`;
  else if (!(a.m > 0)) why = `그림자 평균 ${a.m}% ≤ 0`;
  else if (t < NM.tMin) why = `그림자 평균 +${a.m}%가 아직 운일 수 있음 (t ${t.toFixed(1)} < ${NM.tMin})`;
  else if (b.n >= NM.minB && a.m < b.m - se) why = `그림자 평균 ${a.m}%가 보통 회의 매수 ${b.m}%보다 못함`;
  else { ok = true; why = `그림자 ${a.n}줄 평균 +${a.m}% (t ${fin(t) ? t.toFixed(1) : '∞'})${b.n ? ` · 보통 회의 매수 ${b.n}건 ${b.m}%` : ''}`; }
  return { ok, why, a, b };
}
const tAt = t => Date.parse(t.opened || t.at) || 0;
const mine = (trades, mode, since) => (trades || []).filter(t => t.via === NM.via && (t.mode || 'dry') === (mode || 'dry') && !t.gone && fin(t.pct) && tAt(t) > since);
export function nmBack(trades = [], mode = 'dry', since = 0) { const r = ms(mine(trades, mode, since).map(t => t.pct)); return { r, back: r.n >= NM.backN && r.m + (r.se ?? 0) < 0 }; }
export function nmSizeK(trades = [], mode = 'dry', since = 0) { const xs = mine(trades, mode, since); return xs.length >= NM.warmN && xs.reduce((s, t) => s + t.pct, 0) >= 0 ? 1 : 0.5; }
export const nmAll = () => { try { const s = load(NM.key, null); return s && typeof s === 'object' ? s : {}; } catch { return {}; } };
export const nmOn = (mode = 'dry') => !!nmAll()[mode || 'dry']?.on;
export function nmMaybe(gs, trades, mode = 'dry', now = Date.now()) {
  if (mode === 'hand') return null;
  const all = nmAll(), cur = all[mode] || {};
  if (cur.on) {
    const k = nmBack(trades, mode, cur.at || 0);
    if (!k.back) return { changed: false, on: true, why: cur.why || '' };
    const why = `이 길로 산 ${k.r.n}건 평균 ${k.r.m}% → 다시 그림자`;
    save(NM.key, { ...all, [mode]: { on: false, at: now, since: now, why, back: 1 } });
    return { changed: true, on: false, why };
  }
  const since = cur.since || 0, j = nmJudge(gs, trades, mode, since);
  if (cur.a?.n >= NM.minA && j.a.n < cur.a.n + NM.every) return { changed: false, on: false, why: cur.why || '' };
  save(NM.key, { ...all, [mode]: { on: j.ok, at: now, why: j.why, a: j.a, b: j.b, ...(since ? { since } : {}) } });
  return { changed: j.ok, on: j.ok, why: j.why };
}
// 기록 (오늘 줄 · 📋)
export const nmLog = () => { try { const l = load(NM.log, []); return Array.isArray(l) ? l : []; } catch { return []; } };
export function nmNote(e) { try { save(NM.log, nmLog().concat([e]).slice(-NM.logKeep)); } catch { /* 기록만 */ } }
export function nmLine(mode = 'dry', now = Date.now(), log = nmLog(), watch = []) {
  const day = x => new Date(x + 9 * 3600e3).toISOString().slice(0, 10), t = log.filter(e => day(e.at) === day(now) && (e.md || 'dry') === (mode || 'dry'));
  const s = nmAll()[mode || 'dry'];
  return `⏳ 아깝게 떨어진 코인 (오늘): 지켜봄 ${t.filter(e => e.k === 'arm').length} → 한 봉 버팀 ${t.filter(e => e.k === 'ok').length} → 매수 ${t.filter(e => e.k === 'buy').length}${watch.length ? ` · 지금 ${watch.length}개` : ''} · ${s?.on ? `실제 매수 (${s.why})` : `그림자${s?.why ? ` (${s.why})` : ''}`}`;
}
