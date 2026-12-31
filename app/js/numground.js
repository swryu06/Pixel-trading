// 📏 v206 수치 근거만 (대표님: "모든 직원들이 감이 아닌 수치와 분석으로만 판단했으면 해")
//  1) 지시문: 모든 AI 직원 고정 지시문(preamble · 캐시되는 쪽)의 '숫자 지어내지 마세요' 줄을 NG_PRE 로 합침 (순증 약 30토큰) · 매도 회의(지훈)는 NG_SELL
//     (자료가 없으면 '점수 중립'이 아니라 '계획된 매도 규칙대로' → 팔아야 할 때 관망 쪽으로 안 기욺) · 따로 쓰는 지시문(수빈·복기·조사)은 NG_RULE
//  2) 코드: AI 애널리스트 코인 점수마다 의견·근거 글에 숫자가 없으면 '근거 없음' 표시 + 플러스 점수는 0 쪽으로 절반 (합계에만 · ngS)
//     (원래 점수는 그대로 → 점수판 parts·예측 기록·환산 학습·민재 짝 비교는 원래 점수로)
//     (마이너스 점수는 그대로 두고 표시만 · 큰 악재 거부권(hardVeto)은 글에 숫자가 없어도 그대로 → 기록만)
//   · 🧑‍💼 승우: 이유 글(말풍선·사전 부검·위험 근거)에 숫자가 하나도 없으면 매수 확신도를 50 쪽으로 절반 (낮추기만)
//   · 🧑‍⚖️ 도현(토론 판정): 강혁 토론 문장·도현 근거 중 숫자 없는 비율만큼 매수 확신을 50 쪽으로 (최대 절반 · 낮추기만)
//  3) 기록: 직원마다 '수치 근거 비율' (AI 답의 이유 글 중 숫자가 있는 비율 · 오늘) → 직원 카드 · 📋 현황판
//  근거 ID([T1] · N2)·지표 기간 숫자(RSI14 · EMA20)·시간 단위(5분봉)·날짜(12월 · 2026-12-23)·코인 기호 숫자(1INCH)는 숫자로 안 침
//  지표 값을 붙여 쓴 것(RSI71)·한글 숫자(세 배 · 삼 연속)는 숫자로 침
import { load, save } from './store.js';

// 🔧 v210.1 깎기는 그림자 (live false): 숫자 없는 의견을 표시·기록만 · 점수·확신도는 안 깎음 (증명 전)
let ngLive = false; // 증명되면 켬 (시험은 ngSetLive)
export const ngSetLive = b => { ngLive = !!b; return ngLive; };
export const NG = Object.freeze({ key: 'numGround', k: 0.5, days: 7, minLen: 6, minN: 5 });
export const NG_RULE = "📏 근거마다 자료 칸 이름+숫자(예: RSI14 71). '느낌·좋아 보임·분위기상'처럼 숫자 없는 말 금지. 자료가 없으면 '자료 없음'·점수 중립.";
const NG_BASE = "주어진 데이터에 없는 숫자는 지어내지 마세요. 근거마다 [T1] 같은 근거 ID와 자료 칸 이름+숫자(예: RSI14 71)를 붙이고, '느낌·좋아 보임·분위기상'처럼 숫자 없는 말은 쓰지 마세요.";
export const NG_PRE = `${NG_BASE} 자료가 없으면 '자료 없음'이라 쓰고 점수는 중립으로.`;
export const NG_SELL = `${NG_BASE} 자료가 없으면 '자료 없음'이라 쓰고 계획된 매도 규칙대로.`;
const VAGUE = /느낌|좋아\s*보|나빠\s*보|분위기상|왠지|감으로|아마도/;
const NONE = /자료\s*(없음|없어|부족)|데이터\s*(없음|부족)/;
const kday = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);

// 지표 이름 + 기간 (RSI14 · EMA20 · MA5 ...) → 기간 숫자는 판단 숫자가 아님 · 기간이 아닌 붙은 숫자(RSI71)는 값
const IND = { RSI: [2, 6, 7, 9, 14, 21, 24], EMA: [5, 7, 9, 10, 12, 20, 21, 26, 50, 55, 60, 100, 120, 200], MA: [3, 5, 7, 10, 20, 25, 50, 60, 99, 100, 120, 200], SMA: [5, 10, 20, 50, 60, 100, 120, 200], WMA: [5, 10, 20, 50], ATR: [5, 7, 10, 14, 20], BB: [20], MFI: [14], CCI: [14, 20], ADX: [14], DMI: [14], OBV: [], VWAP: [], MACD: [9, 12, 26], STOCH: [5, 9, 14], ROC: [5, 9, 10, 12, 14], CMF: [20], WR: [14], KDJ: [9], VOL: [5, 10, 20] };
const KO_NUM = /(?:한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s?(?:배|번|연속|차례)|(?:두|세|네|이|삼|사|오|육|칠|팔|구|십)\s?(?:배|연속|퍼센트|%)/;
// 글에 '판단 숫자'가 있나
export function hasNum(text) {
  let t = String(text ?? '');
  t = t.replace(/KRW-\w+/g, ' ')
    .replace(/\[[A-Z]{1,4}\d+\]/g, ' ') // [T1] · [N2]
    .replace(/\b[A-Z]\d{1,3}\b/g, ' ') // T1 · N2 · K3 (괄호 없는 근거 ID)
    .replace(/\d{4}[-./]\d{1,2}[-./]\d{1,2}/g, ' ') // 날짜
    .replace(/\d{1,2}:\d{2}(:\d{2})?/g, ' ') // 시각
    .replace(/\d{1,2}\s?월(\s?\d{1,2}\s?일)?/g, ' ')
    .replace(/\d+\s?일(?![\s]*(?:평균|선|이동|연속|간\s?\d))/g, ' ')
    .replace(/\d{1,2}\s?시(?!간)/g, ' ')
    .replace(/\d+\s*(분봉|시간봉|일봉|주봉|분|시간|초)/g, ' ')
    .replace(/\b([A-Za-z]{2,})(\d+)\b/g, (m, nm, d) => { const p = IND[nm.toUpperCase()]; return p && !p.includes(+d) ? ` ${d} ` : ' '; }) // RSI14 기간 · RSI71 값 · ETH2 같은 기호는 뺌
    .replace(/\b\d+[A-Za-z]{2,}\d*\b/g, ' '); // 1INCH · 2Z 같은 코인 기호
  return /\d/.test(t) || KO_NUM.test(t);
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
    const to = Math.round(Math.min(2, s) * (1 - NG.k) * 100) / 100; // 🩹 v226.15 점수는 −2~+2 (근거 있는 점수도 +2 로 잘림) → 깎은 값도 +2 기준으로 (근거 없는 6점이 근거 있는 점수보다 크지 않게)
    if (!ngLive) return { ...i, ng: g, ngShadow: to }; // 🔧 v210.1 그림자: 깎았다면 값만 기록
    cut.push({ market: i.market, from: s, to, why: NG_KO[g] });
    return { ...i, ng: g, ngS: to, view: `${i.view || ''} (📏 ${NG_KO[g]} → 합계엔 ${s}→${to})`.trim() }; // 🔧 v206 검토: score 는 원래 값 (학습·비교 기록) · 합계만 ngS
  });
  return { rep: { ...rep, items }, cut, kept };
}
// 합계에 쓰는 점수 (📏 깎은 값이 있으면 그것 · 없으면 원래 점수)
export const ngScore = i => (i && Number.isFinite(i.ngS) ? i.ngS : i?.score);

// 🧑‍💼 승우 최종 답 a { decision, confidence, summary, premortem, risk_evidence }: 이유 글에 숫자가 하나도 없으면 매수 확신도를 50 쪽으로 절반 (낮추기만)
//  → { a, cut: { from, to, why } | null } (원래 a 는 안 바꿈 · a.conf0 원래 값 · a.ng 판정)
//  🔧 v228.7 '확신 72%'·'confidence 72' 같은 자기 확신 숫자는 근거 숫자가 아님 → 빼고 판정 (summary 에 확신을 적어도 깎기가 그대로 걸리게)
export const CONF_SELF = /(?:매수\s*)?(?:확신도?|자신감|confidence|conviction)\s*[:=]?\s*\d+(?:\.\d+)?\s*%?/gi;
export const noSelfConf = t => String(t ?? '').replace(CONF_SELF, ' ');
export function aceGround(a) {
  if (!a || typeof a !== 'object' || a.ng !== undefined) return { a, cut: null };
  const c = +a.confidence, xs = [a.summary, a.premortem, a.risk_evidence, ...(Array.isArray(a.evidence) ? a.evidence : [])].map(noSelfConf).filter(x => String(x ?? '').trim());
  const gs = xs.map(gradeText), g = gs.includes('ok') ? 'ok' : gs.includes('none') ? 'none' : gs.includes('vague') ? 'vague' : 'bare';
  if (g === 'ok' || a.decision !== 'BUY' || !Number.isFinite(c) || c <= 50) return { a: { ...a, ng: g === 'ok' ? 0 : g }, cut: null };
  const to = Math.round(50 + (c - 50) * (1 - NG.k));
  if (!ngLive) return { a: { ...a, ng: g, ngShadow: to }, cut: null }; // 🔧 v210.1 그림자
  return { a: { ...a, ng: g, conf0: c, confidence: to }, cut: { from: c, to, why: NG_KO[g] } };
}
// 🧑‍⚖️ 도현 판정 z { verdict, conviction, thesis, key_evidence, bull_best }: 강혁 토론 문장 + 도현 근거 중 숫자 없는 비율 r → 매수 확신을 50 쪽으로 r × 절반 (낮추기만)
export function zenGround(z, bullTexts = []) {
  if (!z || typeof z !== 'object' || z.ng !== undefined) return { z, cut: null };
  const ss = [...(bullTexts || []).flatMap(t => reasonsOfText(t)), ...[z.thesis, z.bull_best, ...(Array.isArray(z.key_evidence) ? z.key_evidence : [])].filter(x => String(x ?? '').trim().length >= NG.minLen)];
  const c = +z.conviction;
  if (!ss.length || z.verdict !== 'BUY' || !Number.isFinite(c) || c <= 50) return { z, cut: null };
  const bare = ss.filter(x => gradeText(x) !== 'ok').length / ss.length;
  if (!(bare > 0)) return { z: { ...z, ng: 0 }, cut: null };
  const to = Math.round(50 + (c - 50) * (1 - NG.k * bare));
  if (to >= c || !ngLive) return { z: { ...z, ng: +bare.toFixed(2), ...(to < c ? { ngShadow: to } : {}) }, cut: null }; // 🔧 v210.1 그림자
  return { z: { ...z, ng: +bare.toFixed(2), conv0: c, conviction: to }, cut: { from: c, to, bare: Math.round(bare * 100) } };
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
