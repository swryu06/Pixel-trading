// 🗣 v171 매매 후 복기 대화 → 공유 기억 (그림자 → 증명된 것만 도현·승우에게 한 줄)
//  ① 언제: 손실로 끝난 거래 · 놓친 급등(🎯 surgediag: '회의가 거름' + 그때 샀다면 비용 빼고 +)  — 둘 다 그 코인 회의 점수판 줄(TEAM)이 있을 때만
//  ② 누가: 그 경우에 '틀린' 직원(자기 기록 점수·판정으로) 최대 3명 + '맞은' 직원 중 가장 확실했던 1명
//     · 점수(점수판 parts −2~+2): 손실이면 +0.5↑ 준 직원이 틀림 · 0 아래가 맞음 / 놓친 급등이면 0 아래가 틀림 · +0.5↑가 맞음 (0점 = 모름 → 안 셈)
//     · 판정: 도현(ZEN)·승우(ACE) 기록 (손실이면 '사기'가 틀림 · 놓친 급등이면 '사기 아님'이 틀림)
//     · 코드 직원(재윤·헌재·하준·민재 코드)은 AI 없이 자기 숫자로 말함 (코드가 만든 줄) · 강혁·동헌(blind 토론)은 안 부름
//     · 리스크 팀·성안은 거래 기록에 점수가 안 남아 지금은 안 부름 (기록이 없는 직원을 '틀렸다'고 할 수 없어서)
//  ③ AI 1번 (가장 싼 모델 · llm.js ask 그대로 → 비용은 원래 직원별 비용표·하루 예산에 같이 셈): AI 직원 말 한 줄씩 + 교훈 1개
//     하루 한도: ⚙ reviewTalkCap 원(기본 300원) · 하루 6번 · 회사 하루 AI 예산 안에서만 (넘으면 건너뜀 · 0 = 끔)
//  ④ 교훈 = 숫자 조건 하나만: "key >= X & key2 <= Y => worse|better" (🧮 numbers.js 숫자 키 · 조건 2개까지)
//     글로만 된 교훈 · 없는 숫자 · 이번 경우에 안 맞는 조건 · 결과 방향이 틀린 것(손실인데 better)은 버림
//  ⑤ 공유 기억 'talkMem' (백업에 들어감 · 키 없음 · 최대 40개): 처음엔 그림자 (아무 데도 안 씀)
//     증명 = 회의 점수판 기록(규칙대로 팔았으면 xr · 비용 뺌 · 같은 코인 60분 묶음 하나)에서 조건 맞은 묶음 vs 안 맞은 묶음
//       맞은 묶음 20개↑ · 안 맞은 묶음 20개↑ · 두 쪽이 다 있는 날짜 8일↑ · 같은 날끼리 (맞은 평균 − 안 맞은 평균)의 날짜 평균이 교훈 방향
//       · 날짜 t 가 기준 이상 (한쪽 p 0.01 ÷ 살아 있는 교훈 수 · 자유도 날짜−1 · 최소 2) · 만든 뒤 맞은 묶음 20개↑ 이고 만든 뒤만 봐도 같은 방향
//       · 새 날짜로 2번 연속 (30분마다 같은 자료로 다시 세도 한 번으로 셈)
//     증명된 것이 깨지면 바로 '만료'(다시 안 씀 · 같은 교훈이 또 나와도 새로 안 만듦)
//     증명된 것만 도현·승우 지시문에 한 줄씩 (최대 3줄 · t 큰 순) · 강혁·동헌은 절대 안 봄
import { refOk } from './labrf.js'; // 🧮 v228.92 증명 심판 (보류면 그림자 그대로 · 다음 확인 때 다시)
import { load, save, isEvidenceTeam } from './store.js';
import { preds, trades } from './journal.js';
import { riskCrit, famK, probFail, FAM } from './famcrit.js'; // 📋 v176 · 🔧 v176 검사 (켤 때 K 고정 · 시험 기간)
import { CAT, DEBATE_KEYS, rowNums, verifyClaim, clusterRows, REPLAY, ruleKo, tCrit } from './numbers.js';
import { PRICES, isCreditErr } from './llm.js';
import { nameOf } from './names.js';
import { surgeLog } from './surgediag.js';
import { openedOf } from './backtest.js';
import { aiSideOut } from './risk.js'; // 🔧 v199 곁 일 몫

const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const sd = a => { const m = mean(a); return a.length > 1 ? Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)) : 0; };
// 날짜 평균들의 t (점수판 dayT 와 같은 식)
const dayT = ds => { const B = ds.length, m = B ? mean(ds) : null, se = B >= 2 ? sd(ds) / Math.sqrt(B) : null; return { B, m, t: m == null || B < 2 ? null : se > 0 ? clamp(m / se, -99, 99) : m > 0 ? 99 : m < 0 ? -99 : 0 }; };
const r2 = v => (v == null || !fin(v) ? null : +(+v).toFixed(2) || 0);
const kstDay = ms => (fin(ms) ? new Date(ms + 9 * 3600e3).toISOString().slice(0, 10) : '');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const TALK = { capKRW: 300, perDay: 6, keep: 40, minN: 20, minDays: 8, tMin: 2, p: 0.01, looks: 2, wrongMax: 3, hi: 0.5, lossMin: 90, surgeMax: 24, recheckMin: 30, done: 200, log: 10, gapMs: 1500, maxTokens: 700 };
export const TALK_KEY = 'talkMem';
export const TALK_WHO = 'TALK'; // 💸 직원별 비용표 이름 (화면엔 '🗣 복기 대화')
export const STATE_KO = { shadow: '그림자', proven: '증명', expired: '만료' };
export const EFFECT_KO = { worse: '덜 벌었음', better: '더 벌었음' };

// 가장 싼 모델 (llm.js 가격표에서 입력 값이 가장 낮은 것 · 지금은 Haiku 급)
export const cheapModel = (P = PRICES) => Object.entries(P).sort((a, b) => a[1][0] - b[1][0] || a[1][1] - b[1][1])[0][0];

// 교훈에 쓸 수 있는 숫자 키: 🗣 토론 숫자(기록만 숫자 뺌) 중 점수판 기록으로 다시 셀 수 있는 것
export const LESSON_KEYS = Object.freeze(DEBATE_KEYS.filter(k => CAT[k] && (CAT[k].rk || CAT[k].row)));
// 직원마다 '자기 숫자' (코드 직원 말 · AI에게 보여 줄 숫자)
export const OWN = { TC: ['r15', 'pos', 'rsi'], TARO: ['r15', 'pos', 'rsi'], DIANA: ['valX', 'depth', 'kgap'], LEVI: ['fund', 'oi', 'btc15'], TAPE: ['buy', 'buy1', 'pace'], VIBE: ['btc15'], NOVA: [] };
export const CODE_STAFF = new Set(['TC', 'DIANA', 'LEVI', 'TAPE']); // 코드 직원: AI 없이 숫자로 말함
const SPEAK = k => (k === 'TC' ? 'TARO' : k); // 민재 코드는 민재 자리에서 '🔢 코드 점수'로 말함
const who = k => (k === 'TC' ? `${nameOf('TARO')}(코드)` : nameOf(k));
const sg = v => `${v > 0 ? '+' : ''}${v}`;

// ── ① 경우 찾기 (순수) ───────────────────────────────────────────────────────
// 손실 거래 → 산 회의 점수판 줄: 같은 코인 · 산 시각 5분 뒤까지 · 90분 안 · 가장 늦은 것
export function teamForTrade(t, list) {
  const o = openedOf(t);
  if (!fin(o)) return null;
  let best = null;
  for (const p of list) {
    if (!isEvidenceTeam(p) || p.market !== t.market) continue;
    const a = Date.parse(p.at);
    if (!fin(a) || a > o + 5 * 60e3 || o - a > TALK.lossMin * 60e3) continue;
    if (!best || a > Date.parse(best.at)) best = p;
  }
  return best;
}
// 놓친 급등 → 그때 본 회의 점수판 줄 (surgediag 과 같은 창: t0 − 10분 ~ t1 + 5분 · 처음 것)
export function teamForSurge(e, list) {
  const W0 = e.t0 - 10 * 60e3, W1 = e.t1 + 5 * 60e3;
  return list.filter(p => isEvidenceTeam(p) && p.market === e.m && Date.parse(p.at) >= W0 && Date.parse(p.at) <= W1).sort((a, b) => Date.parse(a.at) - Date.parse(b.at))[0] || null;
}
// 새 경우 (오래된 것부터): since 뒤 · 아직 안 한 것 · 손실 거래(수동·계좌에 없음 제외) · 놓친 급등(회의가 거름 + 그때 샀다면 +)
export function talkCases(st, { tr = trades(), sl = surgeLog(), pl = preds(), now = Date.now() } = {}) {
  const done = new Set(st.done || []), since = st.since || 0, out = [];
  for (const t of tr) {
    if (t.mode === 'hand' || t.gone || !fin(t.pct) || t.pct >= 0) continue;
    const at = Date.parse(t.at), key = `L:${t.pid || t.at}`;
    if (!(at > since) || now - at > TALK.surgeMax * 3600e3 || done.has(key)) continue;
    out.push({ key, kind: 'loss', at, m: t.market, name: t.name || t.market, pct: t.pct, team: teamForTrade(t, pl) });
  }
  for (const e of sl) {
    if (e.c !== 'm' || !fin(e.n) || e.n <= 0) continue;
    const key = `S:${e.m}:${e.t1}`;
    if (!(e.t1 > since) || now - e.t1 > TALK.surgeMax * 3600e3 || done.has(key)) continue;
    out.push({ key, kind: 'surge', at: e.t1, m: e.m, name: e.m.replace(/^KRW-/, ''), pct: e.n, team: teamForSurge(e, pl) });
  }
  return out.sort((a, b) => a.at - b.at);
}

// ── ② 틀린 직원 · 맞은 직원 (자기 기록으로만) ─────────────────────────────────
// 돌려줌 { wrong: [{ k, s?, v? }], right: { k, s?, v? } | null } · s = 점수 · v = 판정
export function judgeStaff(c, list = preds()) {
  const parts = c.team?.parts || {}, loss = c.kind === 'loss', W = [], R = [];
  for (const [k, raw] of Object.entries(parts)) {
    if (k === 'Q' || !(k in OWN)) continue;
    const s = +raw;
    if (!fin(s) || s === 0) continue;
    const bad = loss ? s >= TALK.hi : s < 0, good = loss ? s < 0 : s >= TALK.hi;
    if (bad) W.push({ k, s: r2(s), str: Math.abs(s) }); else if (good) R.push({ k, s: r2(s), str: Math.abs(s) });
  }
  if (c.team) for (const src of ['ZEN', 'ACE']) {
    const p = list.find(q => q?.src === src && q.at === c.team.at && q.market === c.team.market && !q.code);
    if (!p?.verdict) continue;
    const buy = p.verdict === 'BUY', x = { k: src, v: p.verdict, conf: fin(p.conf) ? Math.round(p.conf) : null, str: 1 };
    if (loss ? buy : !buy) W.push(x); else R.push(x);
  }
  W.sort((a, b) => b.str - a.str); R.sort((a, b) => b.str - a.str);
  return { wrong: W.slice(0, TALK.wrongMax), right: R[0] || null };
}

// ── ③ 숫자 · 말 ──────────────────────────────────────────────────────────────
const valKo = (k, v) => `${CAT[k].ko} ${v}${CAT[k].unit || ''}`;
export const ownNums = (k, table) => (OWN[k] || []).filter(x => table?.[x] != null).slice(0, 2).map(x => valKo(x, table[x]));
const voteKo = x => (x.v ? `${x.k === 'ZEN' ? '판정' : '결정'}: ${x.v === 'BUY' ? '사기' : x.v === 'AVOID' ? '피하기' : '관망'}${x.conf != null ? `(${x.k === 'ACE' ? '매수 확신' : '확신'} ${x.conf}${x.k === 'ACE' ? '%' : ''})` : ''}` : `점수: ${sg(x.s)}`);
// 코드가 만드는 말 (코드 직원 · AI가 말을 안 준 AI 직원)
export function codeLine(x, ok, table) {
  const ns = x.v ? [] : ownNums(x.k, table);
  return `${x.k === 'TC' ? '🔢 코드 ' : ''}제 ${voteKo(x)}${ns.length ? ` (제 숫자: ${ns.join(' · ')})` : ''}. 이번엔 ${ok ? '맞았어요' : '틀렸어요'}.`; // 조사(였어요/이었어요) 안 붙임
}
const caseKo = c => (c.kind === 'loss' ? `손실 거래 ${c.name} ${c.pct}%` : `놓친 급등 ${c.name} (그때 샀다면 +${c.pct}%, 비용 뺌)`);

// AI 요청 1번 (가장 싼 모델): AI 직원 말 한 줄씩 + 숫자 교훈 1개
export function talkReq(c, crew, table, model = cheapModel()) {
  const keys = LESSON_KEYS.filter(k => table?.[k] != null);
  const ai = [...crew.wrong, ...(crew.right ? [crew.right] : [])].filter(x => !CODE_STAFF.has(x.k)).map(x => x.k);
  const ppl = [...crew.wrong.map(x => `${x.k}(${who(x.k)}) 틀림: ${voteKo(x)}`), ...(crew.right ? [`${crew.right.k}(${who(crew.right.k)}) 맞음: ${voteKo(crew.right)}`] : [])].join('\n');
  const eff = c.kind === 'loss' ? 'worse' : 'better';
  return {
    system: `매매가 끝난 뒤 짧은 복기 대화를 정리합니다. 감정·변명 없이 숫자만 봅니다.
1) lines: 아래 AI 직원(${ai.join(', ') || '없음'})마다 그 직원이 스스로 말하듯 한 문장 (한국어 존댓말 · 40자 안팎 · 자기 점수/판정이 왜 틀렸거나 맞았는지 숫자 하나로). 목록에 없는 직원은 쓰지 마세요.
2) rule: 교훈 하나를 숫자 조건으로만 씁니다. 모양: "키 >= 숫자 => ${eff}" 또는 "키 >= 숫자 & 키2 <= 숫자 => ${eff}". 키는 아래 숫자표의 영어 키만, 조건은 2개까지, 비교는 >= 나 <= 만. 이번 경우의 숫자에서 조건이 참이어야 합니다. 다른 글자는 쓰지 마세요.`,
    user: `[경우] ${caseKo(c)}\n[직원]\n${ppl}\n[숫자표: 키 (뜻, 단위): 값]\n${keys.map(k => `${k} (${CAT[k].ko}${CAT[k].unit ? `, ${CAT[k].unit}` : ''}): ${table[k]}`).join('\n')}`,
    schema: { type: 'object', additionalProperties: false, required: ['lines', 'rule'], properties: {
      lines: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['agent', 'text'], properties: { agent: { type: 'string', enum: ai.length ? ai : ['NONE'] }, text: { type: 'string' } } } },
      rule: { type: 'string' },
    } },
    effort: 'low', maxTokens: TALK.maxTokens, model, noThink: true, who: TALK_WHO,
  };
}

// ── ④ 교훈 읽기 (글 → 구조) ──────────────────────────────────────────────────
// "key >= X [& key2 <= Y] => worse|better" 만 받음 · 키는 LESSON_KEYS · 그 밖의 글자가 있으면 버림
const COND = '([A-Za-z_][A-Za-z0-9_]*)\\s*(>=|<=)\\s*(-?\\d+(?:\\.\\d+)?)';
const RULE_RE = new RegExp(`^${COND}(?:\\s*&\\s*${COND})?\\s*=>\\s*(worse|better)$`);
export function parseRule(text, keys = LESSON_KEYS) {
  const s = String(text ?? '').trim().replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/\s*(?:&&|그리고|\band\b)\s*/gi, ' & ').replace(/\s*(?:→|->)\s*/g, ' => ').replace(/\s+/g, ' ');
  const m = s.match(RULE_RE);
  if (!m) return { ok: false, why: '숫자 조건 모양이 아님' };
  const ks = new Set(keys), mk = (k, op, v) => ({ metric: k, op, thr: +(+v).toFixed(CAT[k]?.dec ?? 2) });
  for (const k of [m[1], m[4]].filter(Boolean)) if (!ks.has(k)) return { ok: false, why: `모르는 숫자 키 ${k}` };
  if (m[4] && m[4] === m[1]) return { ok: false, why: '같은 숫자를 두 번 씀' };
  const rule = { ...mk(m[1], m[2], m[3]), ...(m[4] ? { and: mk(m[4], m[5], m[6]) } : {}), effect: m[7] };
  return fin(rule.thr) && (!rule.and || fin(rule.and.thr)) ? { ok: true, rule } : { ok: false, why: '숫자가 이상함' };
}
// 이 경우에 쓸 수 있는 교훈인가: 결과 방향 (손실 → worse · 놓친 급등 → better) · 이번 숫자에서 조건이 참
export function checkRule(rule, c, table) {
  if ((c.kind === 'loss' ? 'worse' : 'better') !== rule.effect) return { ok: false, why: '결과 방향이 이번 경우와 반대' };
  const v = verifyClaim(rule, table).ok;
  return v === 'ok' ? { ok: true } : { ok: false, why: v === 'wrong' ? '이번 숫자에서 조건이 안 맞음' : '이번 숫자에 그 값이 없음' };
}
export const ruleSig = r => `${r.metric}${r.op}${r.thr}${r.and ? `&${r.and.metric}${r.and.op}${r.and.thr}` : ''}=>${r.effect}`;
export const lessonKo = r => `${ruleKo(r)} → ${EFFECT_KO[r.effect]}`;

// ── ⑤ 증명 (순수) ────────────────────────────────────────────────────────────
// 점수판 기록 → 묶음 (xr 있음 · 기한 지남 아님 · 같은 코인 60분 안 재회의는 첫 번만) · w = 잘라 낸 xr (🧮 재검사와 같은 자르기)
export function talkPoints(list = preds()) {
  const rows = [];
  for (const p of list || []) {
    if (!isEvidenceTeam(p) || !fin(p.xr) || p.expired) continue; // 🔧 v178: ai0 뺌
    const t = Date.parse(p.at); if (!fin(t)) continue;
    rows.push({ t, m: p.market, x: rowNums(p), w: clamp(p.xr, REPLAY.lo, REPLAY.hi) });
  }
  rows.sort((a, b) => a.t - b.t || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0));
  return clusterRows(rows, REPLAY.clusterMin);
}
// 조건 맞은 묶음 vs 안 맞은 묶음 (값 없는 묶음은 안 셈) · 날짜로 묶어 셈 (같은 날 묶음끼리는 서로 닮아서)
//  m = 지금 함께 시험 중인 교훈 수 (많을수록 기준을 올림) · since = 교훈 만든 때 (그 뒤 묶음만으로도 같은 방향이어야)
//  → { n, nOut, days(두 쪽 다 있는 날), diff(날짜 평균 차이 %p), t, crit, nA(만든 뒤 맞은 묶음), dA(만든 뒤 차이), ok, why }
//  K (🔧 v176 검사): 증명된 '더 벌었음' 교훈의 끄기 검사는 증명 때 K 로 고정 · 0 = v176 전에 증명됨 → 예전 자기 기준
export function proveRule(rule, pts, since = 0, m = 1, K = undefined) {
  const A = [], B = [];
  for (const p of pts) { const s = verifyClaim(rule, p.x).ok; if (s === 'ok') A.push(p); else if (s === 'wrong') B.push(p); }
  const by = new Map();
  for (const [arr, i] of [[A, 0], [B, 1]]) for (const p of arr) { const d = kstDay(p.t), o = by.get(d) || [[], []]; o[i].push(p.w); by.set(d, o); }
  const dd = [...by.values()].filter(([a, b]) => a.length && b.length).map(([a, b]) => mean(a) - mean(b)), T = dayT(dd);
  const dir = rule.effect === 'worse' ? -1 : 1, own = Math.max(TALK.tMin, (T.B >= 2 ? tCrit(TALK.p / Math.max(1, m), T.B - 1) : null) ?? 99), crit = r2(dir > 0 && K !== 0 ? riskCrit(T.B, own, Math.max(1, m), K ?? famK()) : own); // 📋 v176 '더 벌었음'(더 사게) 교훈만 전체 기준
  const Ap = A.filter(p => p.t > since).map(p => p.w), Bp = B.filter(p => p.t > since).map(p => p.w), dA = Ap.length && Bp.length ? r2(mean(Ap) - mean(Bp)) : null;
  const st = { n: A.length, nOut: B.length, days: T.B, diff: r2(T.m), t: r2(T.t), crit, nA: Ap.length, dA };
  const why = st.n < TALK.minN ? `맞은 묶음 ${st.n}/${TALK.minN}` : st.nOut < TALK.minN ? `안 맞은 묶음 ${st.nOut}/${TALK.minN}` : st.days < TALK.minDays ? `두 쪽 다 있는 날짜 ${st.days}/${TALK.minDays}일`
    : !(st.diff * dir > 0) ? `차이 방향이 반대 (${sg(st.diff)}%p)` : !(st.t * dir >= crit) ? `우연일 수 있음 (t ${st.t ?? '—'} · 기준 ${crit})`
      : st.nA < TALK.minN ? `만든 뒤 맞은 묶음 ${st.nA}/${TALK.minN}` : !(dA * dir > 0) ? `만든 뒤 차이 방향이 반대 (${sg(dA)}%p)` : '';
  // 🛡 v178 thin: 기록이 모자라서 못 셈 (묶음·날짜 수) ≠ 증명이 깨짐 (방향 반대 · t 모자람)
  const thin = !!why && (st.n < TALK.minN || st.nOut < TALK.minN || st.days < TALK.minDays || (st.nA < TALK.minN && st.t * dir >= crit && st.diff * dir > 0));
  return { ...st, ok: !why, why, thin };
}
// 증명 뒤 날짜마다 (맞은 묶음 평균 − 안 맞은 묶음 평균) · 처음 20일만 → { B, mean }
export function postDiff(rule, pts, since = 0) {
  const by = new Map();
  for (const p of pts || []) { if (!(p.t > since)) continue; const s = verifyClaim(rule, p.x).ok, i = s === 'ok' ? 0 : s === 'wrong' ? 1 : -1; if (i < 0) continue; const d = kstDay(p.t), o = by.get(d) || [[], []]; o[i].push(p.w); by.set(d, o); }
  const ds = [...by.keys()].sort().filter(d => by.get(d)[0].length && by.get(d)[1].length).slice(0, FAM.probMax), xs = ds.map(d => mean(by.get(d)[0]) - mean(by.get(d)[1]));
  return { B: xs.length, mean: xs.length ? r2(mean(xs)) : null };
}
// 다시 셈: 그림자 → 증명 (새 날짜로 2번 연속) · 증명 → 만료 (한 번이라도 깨지면 바로 · 만료는 다시 안 셈) · 돌려줌 [['up'|'exp'|'thin', 교훈]]
//  🛡 v178: 증명된 교훈은 기록이 모자라서(저장 공간이 꽉 차 예측 기록이 줄었을 때 등) 못 센 것만으로는 만료하지 않음
//   → 증명 그대로 두고 '근거 부족'(l.thin) 표시 · 그동안 도현·승우 지시문에선 쉼 · 기록이 다시 차서 증명되면 표시를 지우고 다시 씀 · 방향이 반대이거나 t 가 모자라면 예전처럼 만료
export function recheckLessons(ls, pts, now = Date.now()) {
  const ch = [], m = ls.filter(l => l.st !== 'expired').length, ld = pts.length ? kstDay(Math.max(...pts.map(p => p.t))) : '';
  for (const l of ls) {
    if (l.st === 'expired') continue;
    const up = l.rule?.effect !== 'worse', pf = proveRule(l.rule, pts, l.at, m, l.st === 'proven' && up ? (l.k ?? 0) : undefined);
    if (l.st === 'proven' && !pf.ok && pf.thin) { const was = !!l.thin; l.thin = { at: now, why: pf.why, n: pf.n, days: pf.days }; if (!was) ch.push(['thin', l]); continue; } // 증명 때 숫자(l.pf)는 그대로
    if (l.thin && pf.ok) delete l.thin;
    l.pf = { n: pf.n, nOut: pf.nOut, days: pf.days, diff: pf.diff, t: pf.t, crit: pf.crit, nA: pf.nA, dA: pf.dA, why: pf.why, at: now };
    if (l.st === 'shadow') {
      if (!pf.ok) l.up = 0;
      else if (ld && ld !== l.lk) { l.up = (l.up || 0) + 1; l.lk = ld; } // 새 날짜 자료일 때만 한 번으로 셈
      l.pf.up = l.up || 0;
      if ((l.up || 0) >= TALK.looks && (!up || refOk(`talk:${l.id}`, { t: pf.t, df: (pf.days || 0) - 1, n: pf.n, days: pf.days }, { ko: `💬 교훈 ${String(l.name || l.id).slice(0, 12)}`, now }))) { l.st = 'proven'; l.pAt = now; if (up) l.k = famK(); ch.push(['up', l]); }
    } else if (l.st === 'proven' && !pf.ok) { l.st = 'expired'; l.xAt = now; l.why = pf.why; ch.push(['exp', l]); }
    else if (l.st === 'proven' && up) { // 🔧 v176 검사: '더 벌었음' 교훈도 켠 뒤 시험 기간 (증명 뒤 처음 20일 날짜 차이 평균이 + 아니면 만료)
      const P = postDiff(l.rule, pts, l.pAt || 0); l.pf.pB = P.B; l.pf.pm = P.mean;
      if (probFail(P.B, P.mean)) { l.st = 'expired'; l.xAt = now; l.why = `켠 뒤 시험 기간: 증명 뒤 ${P.B}일 차이 평균 ${sg(P.mean)}%p`; ch.push(['exp', l]); }
    }
  }
  return ch;
}
// 40개까지: 만료 → 그림자 → 증명 순으로 오래된 것부터 뺌
export function capLessons(ls, keep = TALK.keep) {
  const rank = { expired: 0, shadow: 1, proven: 2 }, drop = new Set([...ls].sort((a, b) => rank[a.st] - rank[b.st] || a.at - b.at).slice(0, Math.max(0, ls.length - keep)));
  return ls.filter(l => !drop.has(l));
}
// 공유 기억에 넣기 (그림자) · 같은 조건이면 (만료된 것도) 새로 안 넣고 '또 나옴' 수만 셈 → 만료된 교훈은 다시 안 살아남
export function addLesson(ls, rule, c, crew, now = Date.now()) {
  const sig = ruleSig(rule), old = ls.find(l => ruleSig(l.rule) === sig && l.st !== 'expired') || ls.find(l => ruleSig(l.rule) === sig);
  if (old) { old.seen = (old.seen || 1) + 1; return { ls, l: old, dup: true }; }
  const l = { id: 'T' + now.toString(36) + Math.random().toString(36).slice(2, 5), at: now, src: c.kind, name: c.name, pct: c.pct, rule, st: 'shadow', seen: 1, wrong: crew.wrong.map(x => x.k), right: crew.right?.k || null };
  return { ls: capLessons([...ls, l]), l, dup: false };
}

// ── 저장 · 지시문 줄 ─────────────────────────────────────────────────────────
export const talkState = () => { try { const s = load(TALK_KEY, null); return s && typeof s === 'object' && Array.isArray(s.lessons) ? s : null; } catch { return null; } };
const fresh = now => ({ since: now, lessons: [], day: '', n: 0, krw: 0, done: [], log: [], chk: 0 });
// 깨진 공유 기억(글자 깨짐·모양 틀림)을 새로 시작하기 전에 한 번 'talkMem.bad' 로 남기고 로그 (학습 기억이라 매매는 안 멈춤)
const rawMem = () => { try { return globalThis.localStorage?.getItem('pt.' + TALK_KEY) ?? null; } catch { return null; } };
function keepBadMem(eng, now) {
  const raw = rawMem(); if (raw == null) return false;
  try { if (load(TALK_KEY + '.bad', null)) return false; save(TALK_KEY + '.bad', { at: now, raw: String(raw).slice(0, 200000) }); } catch { return false; }
  eng.log?.('🗣 공유 기억 기록이 깨져 읽을 수 없어 새로 시작해요 (원본은 talkMem.bad 에 남김)');
  return true;
}
export const proven = (st = talkState()) => (st?.lessons || []).filter(l => l.st === 'proven' && !l.thin); // 🛡 v178 근거 부족인 동안은 안 씀 (증명 상태는 그대로)
// 도현·승우 지시문 줄 (증명된 것만 · 최대 3줄 · |t| 큰 순) · ⚙ 0이면 안 씀
export function talkLines(cfg = {}, st = talkState()) {
  if (!(capOf(cfg) > 0)) return [];
  return proven(st).sort((a, b) => Math.abs(b.pf?.t || 0) - Math.abs(a.pf?.t || 0)).slice(0, 3)
    .map(l => `🗣 공유 기억(증명): ${lessonKo(l.rule)} (차이 ${sg(l.pf?.diff)}%p · ${l.pf?.n}묶음 · ${l.pf?.days}일 · t ${l.pf?.t} · 회의 후보 기록, 규칙대로 팔았으면). 지금 숫자로 맞는지 보고 참고만.`);
}
// 📸 · 📋 한 줄: 켬/끔 · 오늘 횟수·비용 · 교훈 상태별 수
export function talkKit(cfg = {}, st = talkState(), now = Date.now()) {
  const cap = capOf(cfg), today = kstDay(now), n = st?.day === today ? st.n || 0 : 0, krw = st?.day === today ? st.krw || 0 : 0;
  const k = s => (st?.lessons || []).filter(l => l.st === s).length;
  return [cap > 0 ? '✓ 켬' : '⚙ 끔', `오늘 ${n}/${TALK.perDay}번 · ${Math.round(krw)}/${cap}원 · 교훈 그림자 ${k('shadow')} · 증명 ${k('proven')}${(st?.lessons || []).some(l => l.st === 'proven' && l.thin) ? ` (근거 부족 ${(st?.lessons || []).filter(l => l.st === 'proven' && l.thin).length})` : ''} · 만료 ${k('expired')}`];
}
export const capOf = cfg => (fin(+cfg?.reviewTalkCap) ? +cfg.reviewTalkCap : TALK.capKRW);
// 오늘 더 할 수 있나 (⚙ 한도 · 하루 6번 · 회사 하루 AI 예산)
export function talkRoom(st, cfg, today, dayAiKRW = 0, day = null) {
  const cap = capOf(cfg), n = st.day === today ? st.n : 0, krw = st.day === today ? st.krw : 0;
  if (!(cap > 0)) return { ok: false, why: '⚙ 끔' };
  if (n >= TALK.perDay) return { ok: false, why: `오늘 ${TALK.perDay}번 다 함` };
  if (krw >= cap) return { ok: false, why: `오늘 복기 대화 한도 ${cap}원 다 씀` };
  if (dayAiKRW >= (cfg.aiDailyBudgetKRW ?? Infinity)) return { ok: false, why: '하루 AI 예산 다 씀' };
  if (day && cfg.aiDailyBudgetKRW != null) { const so = aiSideOut(day, cfg); if (so) return { ok: false, why: so }; } // 🔧 v199 곁 일 몫
  return { ok: true, n, krw };
}

// ── 대화 한 번 (AI 1번 · 실패해도 매매와 무관) ────────────────────────────────
// 돌려줌 { lines: [[speaker, text]], res: { kind: 'add'|'dup'|'reject'|'skip', why?, l? }, usd }
export async function runTalk(llm, c, { pl = preds(), ls = [], usdKrw = 1400, now = Date.now() } = {}) {
  const crew = judgeStaff(c, pl);
  if (!crew.wrong.length || !crew.right) return { lines: [], res: { kind: 'skip', why: !crew.wrong.length ? '틀린 직원 기록 없음' : '맞은 직원 기록 없음' }, usd: 0, ls };
  const table = rowNums(c.team);
  const out = await llm.ask({ ...talkReq(c, crew, table), side: true }); // 🔧 v199 곁 일 몫
  const j = out?.json || {}, said = new Map((Array.isArray(j.lines) ? j.lines : []).filter(x => x && typeof x.text === 'string').map(x => [x.agent, x.text.replace(/\s+/g, ' ').trim().slice(0, 90)]));
  const line = (x, ok) => [SPEAK(x.k), CODE_STAFF.has(x.k) || !said.get(x.k) ? codeLine(x, ok, table) : said.get(x.k)];
  const lines = [...crew.wrong.map(x => line(x, false)), line(crew.right, true)];
  const p = parseRule(j.rule), ck = p.ok ? checkRule(p.rule, c, table) : p;
  let res;
  if (!ck.ok) res = { kind: 'reject', why: ck.why };
  else { const a = addLesson(ls, p.rule, c, crew, now); ls = a.ls; res = { kind: a.dup ? 'dup' : 'add', l: a.l }; }
  return { lines, res, usd: +(out?.usd || 0), krw: +(out?.usd || 0) * usdKrw, ls };
}
const resKo = r => (r.kind === 'add' ? `📝 교훈 후보: ${lessonKo(r.l.rule)} · 그림자로 공유 기억에 넣었어요 (증명 전엔 아무 데도 안 씀)`
  : r.kind === 'dup' ? `📝 같은 교훈이 또 나왔어요 (${r.l.seen}번째): ${lessonKo(r.l.rule)} · ${STATE_KO[r.l.st]}${r.l.st === 'expired' ? ' (다시 안 써요)' : ''}`
    : `📝 교훈을 버렸어요: ${r.why} (숫자 조건만 받아요)`);

// ── 엔진 메서드 (Object.assign(Engine.prototype, …)) ─────────────────────────
export const methods = {
  talkLines() { try { return talkLines(this.cfg); } catch { return []; } },
  // 5분마다 · 손실 매도 뒤: 30분마다 다시 증명 + 새 경우 하나 (오래된 것부터)
  //  ⚙ 한도 0 = 끔: 다시 증명도 안 하고 경우도 안 씀 (다시 켜면 24시간 안 경우는 그대로 대화)
  async talkMaybe(now = Date.now()) {
    if (this.talking || !(capOf(this.cfg) > 0)) return null;
    this.talking = true;
    try {
      const st0 = talkState();
      if (!st0) keepBadMem(this, now); // 🛡 깨진 공유 기억은 조용히 덮지 않고 사본을 남김
      const st = st0 || fresh(now), today = this.ph().kst.date;
      if (now - (st.chk || 0) >= TALK.recheckMin * 60e3) {
        st.chk = now;
        for (const [k, l] of recheckLessons(st.lessons, talkPoints(), now)) this.ui.say('ZEN', k === 'up' ? `🗣 공유 기억 증명: ${lessonKo(l.rule)} (${l.pf.n}묶음 · ${l.pf.days}일 · t ${l.pf.t}) → 이제 다인·승우가 참고해요.` : k === 'thin' ? `🗣 공유 기억 근거 부족: ${lessonKo(l.rule)} (${l.thin.why}) → 증명은 그대로 두고, 기록이 다시 찰 때까지 잠시 안 써요.` : `🗣 공유 기억 만료: ${lessonKo(l.rule)} (${l.pf.why}) → 더는 안 써요.`);
        save(TALK_KEY, st);
      }
      const c = talkCases(st, { now })[0];
      if (!c) return null;
      st.done = [...(st.done || []), c.key].slice(-TALK.done);
      if (st.day !== today) Object.assign(st, { day: today, n: 0, krw: 0 });
      const room = talkRoom(st, this.cfg, today, this.st.day.aiKRW, this.st.day);
      const skip = why => { st.log = [{ at: now, src: c.kind, name: c.name, pct: c.pct, lines: [], res: { kind: 'skip', why } }, ...(st.log || [])].slice(0, TALK.log); save(TALK_KEY, st); this.log(`🗣 복기 대화 건너뜀 (${caseKo(c)}): ${why}`); return null; };
      if (!c.team) return skip('그 코인 회의 점수판 기록이 없음');
      if (!room.ok) return skip(room.why);
      if (!this.llm.ready || this.st.credit) return skip('AI 연결 없음');
      save(TALK_KEY, st); // 먼저 '한 것'으로 적음 (실패해도 같은 경우를 다시 안 부름)
      let r;
      try { r = await runTalk(this.llm, c, { ls: st.lessons, usdKrw: this.cfg.usdKrw, now }); }
      catch (e) {
        if (isCreditErr(e)) this.creditOut?.();
        if (Number.isFinite(e?.usd) && e.usd > 0) { st.n = (st.n || 0) + 1; st.krw = +((st.krw || 0) + e.usd * (this.cfg.usdKrw || 1400)).toFixed(2); } // 🔧 v178: AI 는 불렀는데 답을 못 읽음 → 하루 횟수·원 한도에 셈
        return skip(`AI 오류: ${String(e?.message || e).slice(0, 60)}`);
      }
      st.lessons = r.ls;
      if (r.res.kind !== 'skip') { st.n = (st.n || 0) + 1; st.krw = +((st.krw || 0) + (r.krw || 0)).toFixed(2); }
      st.log = [{ at: now, src: c.kind, name: c.name, pct: c.pct, lines: r.lines, res: { kind: r.res.kind, why: r.res.why, sig: r.res.l ? lessonKo(r.res.l.rule) : undefined } }, ...(st.log || [])].slice(0, TALK.log);
      save(TALK_KEY, st);
      if (r.res.kind === 'skip') { this.log(`🗣 복기 대화 건너뜀 (${caseKo(c)}): ${r.res.why}`); return r; }
      this.ui.say('CHIEF', `🗣 복기 대화: ${caseKo(c)}`);
      const gap = this.talkGap ?? TALK.gapMs;
      for (const [k, t] of [...r.lines, ['CHIEF', resKo(r.res)]]) { if (gap) await new Promise(f => setTimeout(f, gap)); this.ui.say(k, t); }
      return r;
    } catch (e) { this.log(`🗣 복기 대화 오류: ${e.message}`); return null; }
    finally { this.talking = false; }
  },
};

// ── 🗣 기록 탭 카드 ──────────────────────────────────────────────────────────
const when = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ');
export function talkCard(cfg = {}, st = talkState(), now = Date.now()) {
  const cap = capOf(cfg), today = kstDay(now), n = st?.day === today ? st.n : 0, krw = st?.day === today ? st.krw : 0;
  const head = `<p class="note">${cap > 0 ? `오늘 ${n}/${TALK.perDay}번 · ${Math.round(krw)}/${cap}원` : '⚙ 꺼짐 (대화도 안 하고 기억도 안 씀)'} · 증명 기준: 맞은 묶음 ${TALK.minN}개↑ · 안 맞은 묶음 ${TALK.minN}개↑ · 날짜 ${TALK.minDays}일↑ · 차이 크기 t가 교훈 방향으로 기준 이상 (덜 벌었음: t ≤ −기준 · 더 벌었음: t ≥ 기준 · 기준 ${TALK.tMin}↑, 교훈이 많으면 더 높게) · 만든 뒤 맞은 묶음 ${TALK.minN}개↑ · 새 날짜로 ${TALK.looks}번 연속</p>`;
  const ls = [...(st?.lessons || [])].sort((a, b) => ({ proven: 0, shadow: 1, expired: 2 })[a.st] - ({ proven: 0, shadow: 1, expired: 2 })[b.st] || b.at - a.at);
  const pf = l => (l.pf ? `${l.pf.n}묶음 (안 맞음 ${l.pf.nOut}) · ${l.pf.days}일 · 차이 ${l.pf.diff == null ? '—' : `${sg(l.pf.diff)}%p`} · t ${l.pf.t ?? '—'}${l.pf.crit != null ? ` (기준 ${l.pf.crit})` : ''} · 만든 뒤 ${l.pf.nA}묶음${l.st === 'shadow' && l.pf.up ? ` · 증명 ${l.pf.up}/${TALK.looks}번` : ''}${l.pf.why ? ` · ${l.pf.why}` : ''}` : '아직 안 셈');
  const rows = ls.map(l => `<tr><td><b class="${l.st === 'proven' ? 'up' : l.st === 'expired' ? 'dn' : ''}" style="white-space:nowrap">[${esc(STATE_KO[l.st] || l.st)}${l.st === 'proven' && l.thin ? ' · 근거 부족' : ''}]</b> ${esc(lessonKo(l.rule))}${l.seen > 1 ? ` (${+l.seen}번)` : ''}<br><span class="note">${esc(l.src === 'loss' ? '손실' : '놓친 급등')} ${esc(l.name)} · ${esc(when(+l.at || 0))} · 틀림 ${esc((l.wrong || []).map(who).join('·'))} · 맞음 ${esc(l.right ? who(l.right) : '—')}</span></td><td>${esc(pf(l))}</td></tr>`).join(''); // 상태는 교훈 앞에 (좁은 화면에서 칸이 글자마다 줄바꿈되지 않게)
  const log = (st?.log || []).slice(0, 5).map(x => `<li>${esc(when(+x.at || 0))} ${esc(x.src === 'loss' ? '손실' : '놓친 급등')} ${esc(x.name)}: ${x.res?.kind === 'skip' ? `건너뜀 (${esc(x.res.why)})` : x.res?.kind === 'reject' ? `교훈 버림 (${esc(x.res.why)})` : esc(x.res?.sig || '')}${(x.lines || []).length ? `<br>${x.lines.map(([k, t]) => `${esc(nameOf(k))}: ${esc(t)}`).join('<br>')}` : ''}</li>`).join('');
  return head + (rows ? `<table class="sb"><tr><th>교훈 (상태)</th><th>증명 숫자</th></tr>${rows}</table>` : '<p class="empty">아직 교훈이 없어요. 손실 거래나 놓친 급등이 생기면 대화를 열어요.</p>') + (log ? `<h3>최근 대화</h3><ul class="note">${log}</ul>` : '');
}
