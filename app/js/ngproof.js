// 📏 v211 수치 규칙 깎기 증명 (코드 · AI 0원 · 작은 저장 'ngProof')
//  v210.1 부터 📏 깎기는 그림자 (숫자 없는 이유 글 → 승우 확신도를 50 쪽으로 절반 '했다면' 값만 ngShadow 로 적음 · 점수·확신도는 그대로)
//  증명: 깎았다면 결정이 바뀌었을 회의 (승우 BUY · 확신도 ≥ 문턱 · 깎은 값 < 문턱 → HOLD 였을 것)를 적어 둠
//   → 그 회의 뒤 30분 안에 실제로 산 그 코인 거래가 끝나면 '산 거래의 비용 뺀 결과' 한 줄 (안 샀다면 0 이니 차이 = 그 결과)
//   → 30줄↑ · 평균 < 0 · t ≤ −2 (그 거래들이 확실히 나빴음) 일 때만 깎기 실전 (ngSetLive(true) · 저장해서 앱을 다시 켜도 유지)
//   → 실전 중엔 그 회의가 안 사니(HOLD) 같은 계획을 1분봉으로 다시 셈(⚡ 빠른 돌파 채점과 같은 식) → 평균이 0 이상이 되면 다시 그림자
import { load, save } from './store.js';
import { ngSetLive } from './numground.js';
import { statA, aggSum } from './robust.js';

const fin = Number.isFinite;
const r3 = x => Math.round(x * 1e3) / 1e3;
export const NGP = Object.freeze({ key: 'ngProof', keep: 200, pendKeep: 60, minN: 30, tMax: -2, linkMin: 30, pendH: 24, scoreMin: 65, scoreMaxH: 16, perScore: 2, offN: 20 });
const openedOf = t => (t?.opened ? Date.parse(t.opened) : Date.parse(t?.at) - (t?.holdMin || 0) * 60e3);
export function ngpLoad() {
  let s; try { s = load(NGP.key, null); } catch { s = null; }
  if (!s || typeof s !== 'object' || Array.isArray(s)) s = {};
  return { live: !!s.live, at: s.at || 0, why: s.why || '', pend: Array.isArray(s.pend) ? s.pend : [], rows: Array.isArray(s.rows) ? s.rows : [] };
}
export const ngpSave = s => { try { save(NGP.key, { ...s, pend: s.pend.slice(-NGP.pendKeep), rows: s.rows.slice(-NGP.keep) }); } catch { /* 기록만 */ } return s; };
// 앱 켤 때 저장된 실전/그림자 상태를 📏 깎기에 반영
export function ngpInit() { const s = ngpLoad(); ngSetLive(s.live); return s.live; }
// 승우 답 a · 문턱 need → 결정이 바뀌는 깎기인가 (BUY → HOLD)
export function ngFlips(a, need) {
  if (!a || a.decision !== 'BUY' || !fin(+need)) return null;
  const c = fin(a.conf0) ? +a.conf0 : +a.confidence, to = fin(a.ngShadow) ? +a.ngShadow : fin(a.conf0) ? +a.confidence : null;
  if (!fin(c) || !fin(to) || !(c >= need) || !(to < need)) return null;
  return { c, to, need: +need };
}
// 회의에서: 적어 둠 (kind: 'pend' 그림자 — 실제로 산 거래를 기다림 · 'cut' 실전 — 계획으로 다시 셈)
export function ngFlipNote(o, now = Date.now()) {
  try {
    if (!o?.m) return null;
    const s = ngpLoad(), e = { at: now, m: o.m, c: o.c, to: o.to, need: o.need, k: s.live ? 'cut' : 'pend', ...(o.px > 0 && o.sp > 0 && o.tp > 0 ? { px: o.px, stopPct: r3(o.sp), targetPct: r3(o.tp) } : {}) };
    if (e.k === 'cut' && !e.px) return null; // 계획 없으면 다시 셀 수 없음
    s.pend.push(e); ngpSave(s); return e;
  } catch { return null; }
}
// 그림자 줄 ↔ 실제 거래 짝 (순수 · s 를 바꿈) → 새 줄 수
export function ngLink(s, trades = [], now = Date.now()) {
  let n = 0;
  s.pend = s.pend.filter(e => {
    if (e.k !== 'pend') return now - e.at <= NGP.scoreMaxH * 3600e3 + 3600e3;
    const t = (trades || []).find(x => x && x.market === e.m && !x.gone && fin(x.pct) && openedOf(x) >= e.at - 1 && openedOf(x) <= e.at + NGP.linkMin * 60e3 && !['fast', 'codeLane', 's2code', 'lead', 'grid', 'upListing', 'reentry', 'newlist'].includes(x.via));
    if (t) { s.rows.push({ at: e.at, m: e.m, net: r3(t.pct), src: 't' }); n++; return false; }
    return now - e.at <= NGP.pendH * 3600e3; // 하루 안에 안 산(또는 안 끝난) 것은 버림 (안 샀으면 차이 0)
  });
  return n;
}
export function ngStat(rows) { return statA(aggSum((rows || []).filter(r => fin(r?.net)).map(r => [1, r.net, r.net * r.net]))); }
export const liveRows = s => (s?.rows || []).filter(r => r?.src === 's' && (r.at || 0) >= (s.at || 0));
// 켜기·끄기 (순수 · s 를 바꿈) → 'on' | 'off' | ''
export function ngEval(s, now = Date.now()) {
  const st = ngStat(s.rows);
  if (!s.live && st.n >= NGP.minN && st.m < 0 && st.t <= NGP.tMax) { s.live = true; s.at = now; s.why = `${st.n}줄 평균 ${st.m}% · t ${st.t}`; return 'on'; }
  // 🔧 v211 검사: 되돌림은 실전으로 켠 뒤(s.at 뒤) 다시 센 줄('s')만으로 (켜기 전 음수 그림자 줄이 섞이면 잘 안 걸림)
  const so = ngStat(liveRows(s));
  if (s.live && so.n >= NGP.offN && so.m >= 0) { s.live = false; s.at = now; s.why = `실전 뒤 ${so.n}줄 평균 ${so.m}% ≥ 0 → 그림자`; return 'off'; }
  return '';
}
// 📋 현황판 한 줄
export function ngProofLine(s = ngpLoad()) {
  const st = ngStat(s.rows), w = s.pend.filter(e => e.k === 'pend').length;
  return `📏 수치 규칙 깎기 증명 (결정이 BUY→HOLD 로 바뀌었을 회의의 실제 결과): ${s.live ? `실전 (깎기 켜짐 · 되돌림 확인 ${Math.min(ngStat(liveRows(s)).n, NGP.offN)}/${NGP.offN})` : `그림자 ${Math.min(st.n, NGP.minN)}/${NGP.minN}`}${st.n ? ` · 평균 ${st.m > 0 ? '+' : ''}${st.m}% · t ${st.t}` : ''}${w ? ` · 거래 기다림 ${w}` : ''} · 켜기: 30줄↑ 평균 < 0 · t ≤ −2`;
}
