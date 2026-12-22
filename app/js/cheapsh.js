// 🧪 v204 분석 직원 싼 모델 그림자 비교 (기찬 NOVA · 영민 VIBE 의 정리 요청만 · 웹 검색 요청은 그대로)
//  · 4번에 1번: 지금 모델로 답을 받은 뒤, 가격표(llm.js)의 가장 싼 모델로 같은 요청을 한 번 더 (기다리지 않음 · 결과는 안 씀)
//  · 하루 직원마다 30번 · 둘 합쳐 $0.15 까지 · 지금 모델이 이미 가장 싸면 안 함
//  · 비교: 코인마다 점수 방향(+ · 0 · −, |점수| < 0.5 는 0) 이 80%↑ 같고 (영민은 시장 분위기도 같아야) → 그 번은 '일치'
//  · 결과: 60분 뒤 그 코인 가격 움직임(±0.2%↑)으로 둘이 다르게 본 코인에서 누가 맞았나
//  · 바꿈: 최근 40번 일치 ≥ 90% · 결과가 안 나쁨(싼 모델이 맞은 수 ≥ 지금 모델) → 그 직원 정리 요청을 싼 모델로 (자동)
//    바꾼 뒤에도 4번에 1번 원래 모델로 그림자 → 최근 20번↑ 일치가 85% 아래로 떨어지면 원래 모델로 되돌림
//  · 💸 AI 비용표에 한 줄 (그림자 비용은 '🧪 싼 모델 그림자' 줄)
import { PRICES } from './llm.js';
import { nameOf } from './names.js';
import * as S from './store.js';

export const CS = Object.freeze({ who: ['NOVA', 'VIBE'], every: 4, perDay: 30, usdDay: 0.15, minN: 40, agree: 0.9, rowAgree: 0.8, revN: 20, revert: 0.85, zero: 0.5, gradeMin: 60, movePct: 0.2, keep: 120, key: 'cheapSh', outMin: 5, costWho: '🧪 싼 모델 그림자' });
const fin = Number.isFinite;
// 가격표에서 가장 싼 모델 (입력+출력)
export const cheapest = (P = PRICES) => Object.entries(P).sort((a, b) => (a[1][0] + a[1][1]) - (b[1][0] + b[1][1]))[0]?.[0] || null;
const dir = (s, z = CS.zero) => (!fin(+s) ? null : +s >= z ? 1 : +s <= -z ? -1 : 0);
const scoresOf = j => Object.fromEntries((Array.isArray(j?.items) ? j.items : []).filter(x => typeof x?.market === 'string' && fin(+x.score)).map(x => [x.market, +x.score]));
// 두 답 비교 → { ok, r(일치 비율), n(같이 본 코인), mk: { m: [지금 모델 점수, 싼 모델 점수] } }
export function csCompare(cur, alt, who, P = CS) {
  const a = scoresOf(cur), b = scoresOf(alt), ms = Object.keys(a).filter(m => m in b), mk = {};
  let same = 0, k = 0; for (const m of ms) { mk[m] = [a[m], b[m]]; if (dir(a[m]) === 0 && dir(b[m]) === 0) continue; k++; if (dir(a[m]) === dir(b[m])) same++; } // 🔧 v204 검사: 둘 다 0 인 코인은 안 셈 (자료 없음끼리 일치 아님)
  const r = k ? same / k : null;
  const reg = who !== 'VIBE' || !cur?.regime || !alt?.regime || cur.regime === alt.regime;
  return { ok: r != null && r >= P.rowAgree - 1e-9 && reg, r: r == null ? null : Math.round(r * 100) / 100, n: k, reg, mk };
}
// 결과 채점: 다르게 본 코인에서 누가 맞았나 → { e: 지금 모델 맞음, c: 싼 모델 맞음 }
export function csOutcome(row, pxNow, P = CS) {
  let e = 0, c = 0;
  for (const [m, [se, sc]] of Object.entries(row.mk || {})) {
    const p0 = row.px?.[m], p1 = pxNow?.(m); if (!(p0 > 0) || !(p1 > 0)) continue;
    const mv = (p1 / p0 - 1) * 100; if (Math.abs(mv) < P.movePct) continue;
    const d = Math.sign(mv), de = dir(se), dc = dir(sc); if (de === dc) continue;
    if (de === d) e++; if (dc === d) c++;
  }
  return { e, c };
}
// 바꿀까 · 되돌릴까 (st: 직원 하나 상태)
export function csDecide(st, now = Date.now(), P = CS) {
  const rows = st.rows || [];
  if (!st.sw?.on) {
    const since = st.sw?.at || 0; // 🔧 v204 검사: 되돌린 뒤에는 그 뒤 줄만 (예전 줄로 바로 다시 바꾸지 않게)
    const last = rows.filter(r => !r.sw && r.at > since && r.n !== 0).slice(-P.minN); // 둘 다 0 뿐인 번은 안 셈
    if (last.length < P.minN) return null;
    const ag = last.filter(r => r.ok).length / last.length, oc = last.reduce((s, r) => ({ e: s.e + (r.out?.e || 0), c: s.c + (r.out?.c || 0) }), { e: 0, c: 0 });
    if (ag >= P.agree - 1e-9 && oc.c >= oc.e && oc.c + oc.e >= P.outMin && last.every(r => r.out)) { st.sw = { on: true, at: now, ag: Math.round(ag * 100) }; return 'on'; } // 🔧 v204 검사: 결과 비교 표본 최소 5
    return null;
  }
  const after = rows.filter(r => r.sw && r.at >= st.sw.at && r.n !== 0).slice(-P.minN);
  if (after.length < P.revN) return null;
  const ag = after.filter(r => r.ok).length / after.length;
  if (ag < P.revert) { st.sw = { on: false, at: now, back: Math.round(ag * 100) }; return 'off'; }
  return null;
}
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
export function csLoad() {
  let g; try { g = S.load(CS.key, null); } catch { g = null; }
  if (!g || typeof g !== 'object' || Array.isArray(g)) g = {};
  for (const w of CS.who) { g[w] ||= {}; g[w].rows = Array.isArray(g[w].rows) ? g[w].rows : []; g[w].k ||= 0; }
  g.day ||= ''; g.usd ||= 0; g.n ||= {};
  return g;
}
const save = g => { try { S.save(CS.key, g); } catch { /* 기록만 */ } };
// 💸 AI 비용표 한 줄
export function csNote(g = csLoad(), cur = {}) {
  const cm = cheapest(), parts = [];
  for (const w of CS.who) {
    const st = g[w] || {}, rows = st.rows || [], last = rows.filter(r => r.n !== 0).slice(-CS.minN), ag = last.length ? Math.round(last.filter(r => r.ok).length / last.length * 100) : null;
    const now = st.sw?.on ? `싼 모델로 바꿈 (${cm})` : cur[w] === cm ? '이미 가장 싼 모델' : `지금 모델 그대로`;
    parts.push(`${nameOf(w)}: ${now} · 일치 ${ag == null ? '—' : ag + '%'} (${rows.length}번)${st.sw && !st.sw.on && st.sw.back != null ? ` · 일치 ${st.sw.back}%로 떨어져 되돌림` : ''}`);
  }
  return `🧪 싼 모델 그림자 비교 (4번에 1번 · 하루 $${CS.usdDay}까지 · 40번↑ 일치 90%↑면 자동으로 바꿈): ${parts.join(' · ')}`;
}

// 💡 엔진이 가격을 알려 줌 (결과 채점용)
let pxFn = () => null;
export const csSetPx = f => { pxFn = typeof f === 'function' ? f : () => null; };
// AI 창구(ai.js)가 부름: 기찬·영민 정리 요청이면 그림자·바꿈 · 나머지는 그대로
export async function csAsk(llm, opts, now = Date.now()) {
  const who = opts?.who;
  if (!opts?.schema || opts.tools || !CS.who.includes(who) || opts.model || typeof llm?.modelFor !== 'function') return llm.ask(opts);
  const cm = cheapest();
  const cur = llm.modelFor?.(who, opts.tier) || '';
  const sw = !!csLoad()[who].sw?.on && !!cm && cur !== cm;
  if (!cm || (cur === cm && !sw)) return llm.ask(opts);
  const res = await llm.ask(sw ? { ...opts, model: cm } : opts);
  try {
    const g = csLoad(), st = g[who]; // 🔧 v204 검사: 답을 기다린 뒤 새로 읽음 (그사이 다른 직원이 쓴 줄·비용을 덮지 않게)
    if (g.day !== kstDay(now)) { g.day = kstDay(now); g.usd = 0; g.n = {}; }
    st.k = (st.k || 0) + 1;
    if (st.k % CS.every === 0 && (g.n[who] || 0) < CS.perDay && g.usd < CS.usdDay && res?.json) {
      g.n[who] = (g.n[who] || 0) + 1;
      const other = sw ? cur : cm, px = {};
      for (const m of Object.keys(scoresOf(res.json))) { const p = pxFn(m); if (p > 0) px[m] = p; }
      save(g);
      llm.ask({ ...opts, model: other, who: CS.costWho }).then(r2 => {
        const h = csLoad(); if (h.day === kstDay(now)) h.usd += r2?.usd || 0;
        const e = sw ? r2.json : res.json, c = sw ? res.json : r2.json, cmp = csCompare(e, c, who);
        h[who].rows.push({ at: now, ok: cmp.ok, r: cmp.r, n: cmp.n, mk: cmp.mk, px, ...(sw ? { sw: 1 } : {}) });
        if (h[who].rows.length > CS.keep) h[who].rows.splice(0, h[who].rows.length - CS.keep);
        save(h);
      }).catch(e2 => { const h = csLoad(); if (h.day === kstDay(now)) h.usd += e2?.usd || 0; save(h); });
    } else save(g);
  } catch { /* 그림자만 (본 답은 그대로) */ }
  return res;
}
// 엔진 tick (5분마다): 60분 지난 줄 결과 채점 · 바꿈/되돌림 → 바뀌면 한 줄
export function csTick(now = Date.now(), say = () => {}) {
  const g = csLoad(); let dirty = false;
  for (const w of CS.who) {
    const st = g[w];
    for (const r of st.rows) if (!r.out && now - r.at >= CS.gradeMin * 60e3) { r.out = csOutcome(r, pxFn); dirty = true; }
    const d = csDecide(st, now);
    if (d) { dirty = true; say(d === 'on' ? `🧪 ${nameOf(w)} 정리 요청을 가장 싼 모델(${cheapest()})로 바꿉니다: 최근 ${CS.minN}번 일치 ${st.sw.ag}% · 결과도 안 나빠요 (4번에 1번 원래 모델로 계속 비교).` : `🧪 ${nameOf(w)} 싼 모델 일치가 ${st.sw.back}%로 떨어져 원래 모델로 되돌립니다.`); }
  }
  if (dirty) save(g);
  return g;
}
