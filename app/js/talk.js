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
//       맞은 묶음 20개↑ · 안 맞은 묶음 20개↑ · 맞은 날짜 5일↑ · 평균 차이 방향이 교훈과 같음 · Welch t ≥ 2 (그 방향)
//     지난 기록 + 앞으로 쌓이는 기록으로 30분마다 다시 셈 → 증명되면 '증명' · 증명된 것이 깨지면 '만료'(다시 안 씀)
//     증명된 것만 도현·승우 지시문에 한 줄씩 (최대 3줄 · t 큰 순) · 강혁·동헌은 절대 안 봄
import { load, save } from './store.js';
import { preds, trades } from './journal.js';
import { CAT, DEBATE_KEYS, rowNums, verifyClaim, clusterRows, welch, REPLAY, ruleKo } from './numbers.js';
import { PRICES, isCreditErr } from './llm.js';
import { nameOf } from './names.js';
import { surgeLog } from './surgediag.js';
import { openedOf } from './backtest.js';

const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const r2 = v => (v == null || !fin(v) ? null : +(+v).toFixed(2) || 0);
const kstDay = ms => (fin(ms) ? new Date(ms + 9 * 3600e3).toISOString().slice(0, 10) : '');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const TALK = { capKRW: 300, perDay: 6, keep: 40, minN: 20, minDays: 5, tMin: 2, wrongMax: 3, hi: 0.5, lossMin: 90, surgeMax: 24, recheckMin: 30, done: 200, log: 10, gapMs: 1500, maxTokens: 700 };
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
    if (p?.src !== 'TEAM' || p.market !== t.market) continue;
    const a = Date.parse(p.at);
    if (!fin(a) || a > o + 5 * 60e3 || o - a > TALK.lossMin * 60e3) continue;
    if (!best || a > Date.parse(best.at)) best = p;
  }
  return best;
}
// 놓친 급등 → 그때 본 회의 점수판 줄 (surgediag 과 같은 창: t0 − 10분 ~ t1 + 5분 · 처음 것)
export function teamForSurge(e, list) {
  const W0 = e.t0 - 10 * 60e3, W1 = e.t1 + 5 * 60e3;
  return list.filter(p => p?.src === 'TEAM' && p.market === e.m && Date.parse(p.at) >= W0 && Date.parse(p.at) <= W1).sort((a, b) => Date.parse(a.at) - Date.parse(b.at))[0] || null;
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
const voteKo = x => (x.v ? `${x.k === 'ZEN' ? '판정' : '결정'} ${x.v === 'BUY' ? '사기' : x.v === 'AVOID' ? '피하기' : '관망'}${x.conf != null ? `(확신 ${x.conf})` : ''}` : `점수 ${sg(x.s)}`);
// 코드가 만드는 말 (코드 직원 · AI가 말을 안 준 AI 직원)
export function codeLine(x, ok, table) {
  const ns = x.v ? [] : ownNums(x.k, table);
  return `${x.k === 'TC' ? '🔢 코드 ' : ''}제 ${voteKo(x)}였어요${ns.length ? ` (제 숫자: ${ns.join(' · ')})` : ''}. 이번엔 ${ok ? '맞았어요' : '틀렸어요'}.`;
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
    if (p?.src !== 'TEAM' || !fin(p.xr) || p.expired) continue;
    const t = Date.parse(p.at); if (!fin(t)) continue;
    rows.push({ t, m: p.market, x: rowNums(p), w: clamp(p.xr, REPLAY.lo, REPLAY.hi) });
  }
  rows.sort((a, b) => a.t - b.t || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0));
  return clusterRows(rows, REPLAY.clusterMin);
}
// 조건 맞은 묶음 vs 안 맞은 묶음 (값 없는 묶음은 안 셈) → { n, nOut, days, diff, t, nA(만든 뒤 맞은 묶음), ok, why }
export function proveRule(rule, pts, since = 0) {
  const A = [], B = [];
  for (const p of pts) { const s = verifyClaim(rule, p.x).ok; if (s === 'ok') A.push(p); else if (s === 'wrong') B.push(p); }
  const days = new Set(A.map(p => kstDay(p.t))).size, a = A.map(p => p.w), b = B.map(p => p.w);
  const diff = A.length && B.length ? r2(mean(a) - mean(b)) : null, t = r2(welch(a, b)), dir = rule.effect === 'worse' ? -1 : 1;
  const st = { n: A.length, nOut: B.length, days, diff, t, nA: A.filter(p => p.t > since).length };
  const why = st.n < TALK.minN ? `맞은 묶음 ${st.n}/${TALK.minN}` : st.nOut < TALK.minN ? `안 맞은 묶음 ${st.nOut}/${TALK.minN}` : days < TALK.minDays ? `날짜 ${days}/${TALK.minDays}일`
    : !(diff * dir > 0) ? `차이 방향이 반대 (${sg(diff)}%p)` : !(t * dir >= TALK.tMin) ? `우연일 수 있음 (t ${t ?? '—'})` : '';
  return { ...st, ok: !why, why };
}
// 다시 셈: 그림자 → 증명 · 증명 → 만료 (만료는 다시 안 셈) · 돌려줌 [['up'|'exp', 교훈]]
export function recheckLessons(ls, pts, now = Date.now()) {
  const ch = [];
  for (const l of ls) {
    if (l.st === 'expired') continue;
    const pf = proveRule(l.rule, pts, l.at);
    l.pf = { n: pf.n, nOut: pf.nOut, days: pf.days, diff: pf.diff, t: pf.t, nA: pf.nA, why: pf.why, at: now };
    if (l.st === 'shadow' && pf.ok) { l.st = 'proven'; l.pAt = now; ch.push(['up', l]); }
    else if (l.st === 'proven' && !pf.ok) { l.st = 'expired'; l.xAt = now; l.why = pf.why; ch.push(['exp', l]); }
  }
  return ch;
}
// 40개까지: 만료 → 그림자 → 증명 순으로 오래된 것부터 뺌
export function capLessons(ls, keep = TALK.keep) {
  const rank = { expired: 0, shadow: 1, proven: 2 }, drop = new Set([...ls].sort((a, b) => rank[a.st] - rank[b.st] || a.at - b.at).slice(0, Math.max(0, ls.length - keep)));
  return ls.filter(l => !drop.has(l));
}
// 공유 기억에 넣기 (그림자) · 같은 조건이면 새로 안 넣고 '또 나옴' 수만 셈
export function addLesson(ls, rule, c, crew, now = Date.now()) {
  const sig = ruleSig(rule), old = ls.find(l => ruleSig(l.rule) === sig && l.st !== 'expired');
  if (old) { old.seen = (old.seen || 1) + 1; return { ls, l: old, dup: true }; }
  const l = { id: 'T' + now.toString(36) + Math.random().toString(36).slice(2, 5), at: now, src: c.kind, name: c.name, pct: c.pct, rule, st: 'shadow', seen: 1, wrong: crew.wrong.map(x => x.k), right: crew.right?.k || null };
  return { ls: capLessons([...ls, l]), l, dup: false };
}

// ── 저장 · 지시문 줄 ─────────────────────────────────────────────────────────
export const talkState = () => { try { const s = load(TALK_KEY, null); return s && typeof s === 'object' && Array.isArray(s.lessons) ? s : null; } catch { return null; } };
const fresh = now => ({ since: now, lessons: [], day: '', n: 0, krw: 0, done: [], log: [], chk: 0 });
export const proven = (st = talkState()) => (st?.lessons || []).filter(l => l.st === 'proven');
// 도현·승우 지시문 줄 (증명된 것만 · 최대 3줄 · |t| 큰 순) · ⚙ 0이면 안 씀
export function talkLines(cfg = {}, st = talkState()) {
  if (!(capOf(cfg) > 0)) return [];
  return proven(st).sort((a, b) => Math.abs(b.pf?.t || 0) - Math.abs(a.pf?.t || 0)).slice(0, 3)
    .map(l => `🗣 공유 기억(증명): ${lessonKo(l.rule)} (차이 ${sg(l.pf?.diff)}%p · ${l.pf?.n}묶음 · ${l.pf?.days}일 · t ${l.pf?.t} · 회의 후보 기록, 규칙대로 팔았으면). 지금 숫자로 맞는지 보고 참고만.`);
}
export const capOf = cfg => (fin(+cfg?.reviewTalkCap) ? +cfg.reviewTalkCap : TALK.capKRW);
// 오늘 더 할 수 있나 (⚙ 한도 · 하루 6번 · 회사 하루 AI 예산)
export function talkRoom(st, cfg, today, dayAiKRW = 0) {
  const cap = capOf(cfg), n = st.day === today ? st.n : 0, krw = st.day === today ? st.krw : 0;
  if (!(cap > 0)) return { ok: false, why: '⚙ 끔' };
  if (n >= TALK.perDay) return { ok: false, why: `오늘 ${TALK.perDay}번 다 함` };
  if (krw >= cap) return { ok: false, why: `오늘 복기 대화 한도 ${cap}원 다 씀` };
  if (dayAiKRW >= (cfg.aiDailyBudgetKRW ?? Infinity)) return { ok: false, why: '하루 AI 예산 다 씀' };
  return { ok: true, n, krw };
}

// ── 대화 한 번 (AI 1번 · 실패해도 매매와 무관) ────────────────────────────────
// 돌려줌 { lines: [[speaker, text]], res: { kind: 'add'|'dup'|'reject'|'skip', why?, l? }, usd }
export async function runTalk(llm, c, { pl = preds(), ls = [], usdKrw = 1400, now = Date.now() } = {}) {
  const crew = judgeStaff(c, pl);
  if (!crew.wrong.length || !crew.right) return { lines: [], res: { kind: 'skip', why: !crew.wrong.length ? '틀린 직원 기록 없음' : '맞은 직원 기록 없음' }, usd: 0, ls };
  const table = rowNums(c.team);
  const out = await llm.ask(talkReq(c, crew, table));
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
  : r.kind === 'dup' ? `📝 같은 교훈이 또 나왔어요 (${r.l.seen}번째): ${lessonKo(r.l.rule)} · ${STATE_KO[r.l.st]}`
    : `📝 교훈을 버렸어요: ${r.why} (숫자 조건만 받아요)`);

// ── 엔진 메서드 (Object.assign(Engine.prototype, …)) ─────────────────────────
export const methods = {
  talkLines() { try { return talkLines(this.cfg); } catch { return []; } },
  // 5분마다 · 손실 매도 뒤: 30분마다 다시 증명 + 새 경우 하나 (오래된 것부터)
  async talkMaybe(now = Date.now()) {
    if (this.talking) return null;
    this.talking = true;
    try {
      const st = talkState() || fresh(now), today = this.ph().kst.date;
      if (now - (st.chk || 0) >= TALK.recheckMin * 60e3) {
        st.chk = now;
        for (const [k, l] of recheckLessons(st.lessons, talkPoints(), now)) this.ui.say('ZEN', k === 'up' ? `🗣 공유 기억 증명: ${lessonKo(l.rule)} (${l.pf.n}묶음 · ${l.pf.days}일 · t ${l.pf.t}) → 이제 도현·승우가 참고해요.` : `🗣 공유 기억 만료: ${lessonKo(l.rule)} (${l.pf.why}) → 더는 안 써요.`);
        save(TALK_KEY, st);
      }
      const c = talkCases(st, { now })[0];
      if (!c) return null;
      st.done = [...(st.done || []), c.key].slice(-TALK.done);
      if (st.day !== today) Object.assign(st, { day: today, n: 0, krw: 0 });
      const room = talkRoom(st, this.cfg, today, this.st.day.aiKRW);
      const skip = why => { st.log = [{ at: now, src: c.kind, name: c.name, pct: c.pct, lines: [], res: { kind: 'skip', why } }, ...(st.log || [])].slice(0, TALK.log); save(TALK_KEY, st); this.log(`🗣 복기 대화 건너뜀 (${caseKo(c)}): ${why}`); return null; };
      if (!c.team) return skip('그 코인 회의 점수판 기록이 없음');
      if (!room.ok) return skip(room.why);
      if (!this.llm.ready || this.st.credit) return skip('AI 연결 없음');
      save(TALK_KEY, st); // 먼저 '한 것'으로 적음 (실패해도 같은 경우를 다시 안 부름)
      let r;
      try { r = await runTalk(this.llm, c, { ls: st.lessons, usdKrw: this.cfg.usdKrw, now }); }
      catch (e) { if (isCreditErr(e)) this.creditOut?.(); return skip(`AI 오류: ${String(e?.message || e).slice(0, 60)}`); }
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
  const head = `<p class="note">${cap > 0 ? `오늘 ${n}/${TALK.perDay}번 · ${Math.round(krw)}/${cap}원` : '⚙ 꺼짐 (대화도 안 하고 기억도 안 씀)'} · 증명 기준: 맞은 묶음 ${TALK.minN}개↑ · 안 맞은 묶음 ${TALK.minN}개↑ · ${TALK.minDays}일↑ · 차이 방향 같음 · t ≥ ${TALK.tMin}</p>`;
  const ls = [...(st?.lessons || [])].sort((a, b) => ({ proven: 0, shadow: 1, expired: 2 })[a.st] - ({ proven: 0, shadow: 1, expired: 2 })[b.st] || b.at - a.at);
  const pf = l => (l.pf ? `${l.pf.n}묶음 (안 맞음 ${l.pf.nOut}) · ${l.pf.days}일 · 차이 ${l.pf.diff == null ? '—' : `${sg(l.pf.diff)}%p`} · t ${l.pf.t ?? '—'} · 만든 뒤 ${l.pf.nA}묶음${l.pf.why ? ` · ${l.pf.why}` : ''}` : '아직 안 셈');
  const rows = ls.map(l => `<tr><td class="${l.st === 'proven' ? 'up' : l.st === 'expired' ? 'dn' : ''}">${esc(STATE_KO[l.st] || l.st)}</td><td>${esc(lessonKo(l.rule))}${l.seen > 1 ? ` (${+l.seen}번)` : ''}<br><span class="note">${esc(l.src === 'loss' ? '손실' : '놓친 급등')} ${esc(l.name)} · ${esc(when(+l.at || 0))} · 틀림 ${esc((l.wrong || []).map(who).join('·'))} · 맞음 ${esc(l.right ? who(l.right) : '—')}</span></td><td>${esc(pf(l))}</td></tr>`).join('');
  const log = (st?.log || []).slice(0, 5).map(x => `<li>${esc(when(+x.at || 0))} ${esc(x.src === 'loss' ? '손실' : '놓친 급등')} ${esc(x.name)}: ${x.res?.kind === 'skip' ? `건너뜀 (${esc(x.res.why)})` : x.res?.kind === 'reject' ? `교훈 버림 (${esc(x.res.why)})` : esc(x.res?.sig || '')}${(x.lines || []).length ? `<br>${x.lines.map(([k, t]) => `${esc(nameOf(k))}: ${esc(t)}`).join('<br>')}` : ''}</li>`).join('');
  return head + (rows ? `<table class="sb"><tr><th>상태</th><th>교훈</th><th>증명 숫자</th></tr>${rows}</table>` : '<p class="empty">아직 교훈이 없어요. 손실 거래나 놓친 급등이 생기면 대화를 열어요.</p>') + (log ? `<h3>최근 대화</h3><ul class="note">${log}</ul>` : '');
}
