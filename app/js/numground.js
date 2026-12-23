// 📏 v206 수치 근거만 (대표님: "모든 직원들이 감이 아닌 수치와 분석으로만 판단했으면 해")
//  1) 지시문: 모든 AI 직원 고정 지시문(preamble · 캐시되는 쪽)에 한 줄 NG_RULE
//  2) 코드: AI 애널리스트 코인 점수마다 의견·근거 글에 숫자가 없으면 '근거 없음' 표시 + 플러스 점수는 0 쪽으로 절반
//     (마이너스 점수는 그대로 두고 표시만 · 큰 악재 거부권(hardVeto)은 글에 숫자가 없어도 그대로 → 기록만)
//  3) 기록: 직원마다 '수치 근거 비율' (AI 답의 이유 글 중 숫자가 있는 비율 · 오늘) → 직원 카드 · 📋 현황판
//  근거 ID([T1] · N2)·지표 이름 숫자(RSI14 · EMA20)·시간 단위(5분봉)는 숫자로 안 침
import { load, save } from './store.js';

export const NG = Object.freeze({ key: 'numGround', k: 0.5, days: 7, minLen: 6, minN: 5 });
export const NG_RULE = "📏 근거마다 자료 칸 이름+숫자(예: RSI14 71). '느낌·좋아 보임·분위기상'처럼 숫자 없는 말 금지. 자료가 없으면 '자료 없음'·점수 중립.";
const VAGUE = /느낌|좋아\s*보|나빠\s*보|분위기상|왠지|감으로|아마도/;
const NONE = /자료\s*(없음|없어|부족)|데이터\s*(없음|부족)/;
const kday = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);

// 글에 '판단 숫자'가 있나 (근거 ID · 지표 이름에 붙은 숫자 · 봉 단위는 빼고 봄)
export function hasNum(text) {
  const t = String(text ?? '')
    .replace(/\[?\b[A-Z]{1,4}\d+\]?/g, ' ') // [T1] · N2 · K3
    .replace(/\b[A-Za-z]{2,}\d+\b/g, ' ') // RSI14 · EMA20 · MA5
    .replace(/\d+\s*(분봉|시간봉|일봉|분|시간)/g, ' ')
    .replace(/KRW-\w+/g, ' ');
  return /\d/.test(t);
}
// 이유 글 한 줄 판정: 'ok' 숫자 있음 · 'none' 자료 없음(정직) · 'vague' 숫자 없는 느낌 말 · 'bare' 숫자 없음
export function gradeText(text) {
  const t = String(text ?? '').trim();
  if (!t) return 'bare';
  if (hasNum(t)) return 'ok';
  if (NONE.test(t)) return 'none';
  return VAGUE.test(t) ? 'vague' : 'bare';
}
// 코인 점수 한 줄: 의견(view)+근거(evidence) 중 하나라도 숫자가 있으면 ok
export function itemGrade(i) {
  const xs = [i?.view, ...(Array.isArray(i?.evidence) ? i.evidence : [])].filter(x => String(x ?? '').trim());
  if (!xs.length) return 'bare';
  const gs = xs.map(gradeText);
  return gs.includes('ok') ? 'ok' : gs.includes('none') ? 'none' : gs.includes('vague') ? 'vague' : 'bare';
}
export const NG_KO = { none: '자료 없음', vague: '근거 없음(느낌 말)', bare: '근거 없음' };

// AI 애널리스트 답(rep.items)에 적용 · 같은 줄 두 번 안 깎음(i.ng 있으면 그대로) · keep(i) 참이면 점수 그대로 (큰 악재 거부권)
//  → { rep, cut: [{ market, from, to, why }], kept: [{ market, why }] }
export function groundRep(rep, keep = null) {
  if (!rep || !Array.isArray(rep.items)) return { rep, cut: [], kept: [] };
  const cut = [], kept = [];
  const items = rep.items.map(i => {
    if (!i || typeof i !== 'object' || i.ng !== undefined) return i;
    const s = +i.score;
    if (!Number.isFinite(s) || s === 0) return i; // 0점(중립)은 주장 아님
    const g = itemGrade(i);
    if (g === 'ok') return { ...i, ng: 0 };
    let hk = false; try { hk = !!keep?.(i); } catch { hk = false; }
    if (hk) { kept.push({ market: i.market, why: NG_KO[g] }); return { ...i, ng: g, ngKeep: 1 }; }
    if (s < 0) return { ...i, ng: g }; // 마이너스(조심)는 덜 사는 쪽이라 그대로 · 표시만
    const to = Math.round(s * (1 - NG.k) * 100) / 100;
    cut.push({ market: i.market, from: s, to, why: NG_KO[g] });
    return { ...i, ng: g, score0: s, score: to, view: `${i.view || ''} (📏 ${NG_KO[g]} → 점수 ${s}→${to})`.trim() };
  });
  return { rep: { ...rep, items }, cut, kept };
}

// AI 답 전체에서 이유 글 뽑기 (말풍선 summary·분류 칸은 뺌)
const SKIP = new Set(['summary', 'mood', 'regime', 'market', 'id', 'sentiment', 'impact', 'verdict', 'decision', 'action', 'choice', 'name', 'title', 'url', 'source', 'time', 'risk_codes', 'tag', 'kind', 'side', 'pick', 'mode', 'type']);
export function reasonsOf(json, key = '') {
  if (json == null) return [];
  if (typeof json === 'string') return SKIP.has(key) || json.trim().length < NG.minLen ? [] : [json];
  if (Array.isArray(json)) return json.flatMap(x => reasonsOf(x, key));
  if (typeof json === 'object') return Object.entries(json).flatMap(([k, v]) => (SKIP.has(k) ? [] : reasonsOf(v, k)));
  return [];
}
// 글 답(토론 등): 첫 문장(결론)은 빼고 문장마다
export function reasonsOfText(text) {
  const ss = String(text || '').split(/(?<=[.!?。])\s+|\n+/).map(s => s.trim()).filter(s => s.length >= NG.minLen);
  return ss.slice(1);
}
// 직원 하나 답 기록 (llm.ask 끝에서 · 오류는 삼킴)
export function ngTrack(who, json = null, text = '', now = Date.now()) {
  try {
    if (!who) return null;
    const rs = json != null ? reasonsOf(json) : reasonsOfText(text);
    if (!rs.length) return null;
    const ok = rs.filter(r => gradeText(r) === 'ok').length, vg = rs.filter(r => gradeText(r) === 'vague').length;
    const all = load(NG.key, null), s = all && typeof all === 'object' ? all : {}, d = kday(now);
    const day = s[d] || {}, c = day[who] || [0, 0, 0];
    day[who] = [c[0] + rs.length, c[1] + ok, (c[2] || 0) + vg];
    const keepD = Object.keys(s).filter(x => x !== d).sort().slice(-(NG.days - 1));
    save(NG.key, { ...Object.fromEntries(keepD.map(x => [x, s[x]])), [d]: day });
    return { n: rs.length, ok, vague: vg };
  } catch { return null; }
}
// 점수 깎음·거부권 유지 기록 (오늘 · 직원별)
export function ngCutNote(who, cut = 0, kept = 0, now = Date.now()) {
  try {
    if (!cut && !kept) return;
    const all = load(NG.key, null), s = all && typeof all === 'object' ? all : {}, d = kday(now);
    const day = s[d] || {}, k = `${who}#cut`, c = day[k] || [0, 0];
    day[k] = [c[0] + cut, c[1] + kept];
    save(NG.key, { ...s, [d]: day });
  } catch { /* 기록만 */ }
}
// 오늘 직원별 비율 { WHO: { n, ok, pct, vague, cut, kept } }
export function ngToday(now = Date.now()) {
  try {
    const day = (load(NG.key, null) || {})[kday(now)] || {}, out = {};
    for (const [k, v] of Object.entries(day)) {
      if (k.includes('#')) continue;
      out[k] = { n: v[0], ok: v[1], vague: v[2] || 0, pct: v[0] ? Math.round(v[1] / v[0] * 100) : null };
    }
    for (const [k, v] of Object.entries(day)) if (k.endsWith('#cut')) { const w = k.slice(0, -4); out[w] = { ...(out[w] || { n: 0, ok: 0, vague: 0, pct: null }), cut: v[0], kept: v[1] }; }
    return out;
  } catch { return {}; }
}
export const ngPct = (who, now = Date.now()) => { const r = ngToday(now)[who]; return r && r.n >= NG.minN ? r.pct : null; };
// 📋 현황판 한 줄
export function ngBoard(nameOf = x => x, now = Date.now()) {
  const t = ngToday(now), ks = Object.keys(t).filter(k => t[k].n >= NG.minN);
  if (!ks.length) return '';
  const cut = Object.values(t).reduce((a, v) => a + (v.cut || 0), 0), kept = Object.values(t).reduce((a, v) => a + (v.kept || 0), 0);
  const xs = ks.sort((a, b) => t[a].pct - t[b].pct).slice(0, 6).map(k => `${nameOf(k)} ${t[k].pct}%`);
  return `📏 오늘 수치 근거 비율 (낮은 순): ${xs.join(' · ')}${cut ? ` · 근거 없는 + 점수 절반 ${cut}번` : ''}${kept ? ` · 숫자 없지만 큰 악재 거부권 유지 ${kept}번` : ''}`;
}
