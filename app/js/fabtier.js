// 🧠 v226.34 승우 Fable · 코드 점수별 생각 깊이 (대표님 결정)
//  회의 매수 결재(승우)만: 점수판 '코드 점수'(줄 cs = 합계 − AI 직원 몫 · 화면 '코드 ○점'의 그 숫자 · v226.32 lowcut 과 같은 숫자)로 깊이를 고름
//   · 화면에 보이는 값 그대로 비교 (기준 하나): 보이는 값 = +cs.toFixed(2) (점수판이 cs 를 만들 때와 같은 반올림 · 화면엔 String(그 수))
//     → '코드 1.5점'은 늘 보통 · '코드 1점'은 늘 코드 · 1.4999999 → 1.5 보통 · 2.4999999 → 2.5 깊게 · 1.0000001 → 1 코드 (소수 흔들림 없음)
//   · 보이는 값 ≤ 1     → 'code' (v226.32 lowcut 이 코드 관망으로 처리 · AI 안 부름). 이 브랜치에선 그래도 부르게 되면(⚙ lowCut 끔 · 0.5점으로 낮춤) 얕게
//   · 1 < 보이는 값 < 1.5 → 'low' 얕게
//   · 1.5 ≤ 보이는 값 < 2.5 → 'medium' 보통
//   · 2.5 ≤ 보이는 값     → 'high' 약간 깊게
//   · 점수 없음(숫자가 아님 · NaN · ±Infinity · 문자열 · null) → 'none' = 보통 (lowcut 의 lcScore 처럼 '없음'으로 봄 · 절대 코드로 안 감 · 멈추지 않음)
//     음수는 진짜 점수라 lowcut 처럼 ≤ 1 → 'code'
//  Fable 은 생각이 늘 켜짐: 생각 끄기·budget_tokens 를 절대 안 보냄 (400) · 깊이는 output_config.effort 로만
//  💾 캐시: 깊이는 요청 맨 끝의 '깊이만 바꾸는 system 메시지'(beta mid-conversation-output-config)로 → 앞부분(system · 회의 자료)과 맨 위 effort 는 깊이와 상관없이 글자 하나 안 다름
//   (맨 위 effort 를 깊이마다 바꾸면 캐시가 깨짐 · 그 칸을 거절하면 이번 실행 동안 맨 위 effort 로 대신 = 깊이는 그대로 · 캐시만 덜 먹음)
//  ✂ 짧은 답 · 깊이별 max_tokens (Fable 은 생각도 max_tokens 에 셈): 얕게 6000 · 보통 10000 · 깊게 16000 (예전 16000)
//   답(JSON)은 짧게 쓰게 해서 보통 500 토큰 안팎 · 나머지는 생각 몫 · 그래도 잘리면(응답이 잘림) 16000 으로 한 번 더 (agents.js)
//  📊 점수대 성적: 결재마다 깊이·매수 여부·비용(원)을 날짜별로 (30일) · 거래에는 aT(깊이 글자)를 남겨 승률·평균 손익
import { load, save } from './store.js';

export const FT = Object.freeze({ cut: 1, lo: 1.5, hi: 2.5, dec: 2, key: 'aceTierSt', keepDays: 30 });
export const FT_TIERS = Object.freeze(['code', 'low', 'medium', 'high', 'none']);
// 실제로 보내는 effort (code = lowcut 이 없거나 꺼져 AI 를 부르게 된 1점 이하 → 얕게 · none = 점수 없음 → 보통)
export const FT_EFF = Object.freeze({ code: 'low', low: 'low', medium: 'medium', high: 'high', none: 'medium' });
export const FT_MAX = Object.freeze({ low: 6000, medium: 10000, high: 16000 });
export const FT_KO = Object.freeze({ code: '1점 이하 (코드 관망 몫 · 부르면 얕게)', low: '얕게', medium: '보통', high: '약간 깊게', none: '점수 없음 → 보통' });
// 💸 v226.34 고침 1: 승우 Fable 5.2 한 번 대략 값 (어림 · 최소 쪽). 예전 30/40/55원은 너무 낮았음
//  Fable 5.2 = 입력 $8 · 출력 $40 (100만 토큰당) · 캐시 읽기 $0.20 · 생각은 늘 켜져 출력으로 셈 · 1달러 ≈ 1450원
//  매번 바뀌는 회의 자료 ≈ 2천 토큰(캐시 안 됨) ≈ 23원 + 고정 지시문 캐시 읽기 ≈ 2원 + 답(JSON) ≈ 300 토큰 ≈ 17원 + 생각: 얕게 ≈ 800 · 보통 ≈ 1700 · 깊게 ≈ 3300 토큰 (토큰 1천 개 ≈ 58원)
//  → 얕게 ≈ 90원 · 보통 ≈ 140원 · 깊게 ≈ 230원 (어림 · 기록이 쌓이면 📊 점수대 성적의 실제 1번 값을 보여 줌)
export const FT_KRW = Object.freeze({ low: 90, medium: 140, high: 230 });
// 💸 v228.5 고침: 같은 점수별 깊이를 Opus 5.6(입력 $4 · 출력 $20 = Fable 의 절반)으로 하면 대략 반값 · 예전(v228.4) Opus 결재는 늘 깊게(high) ≈ Fable 보통만큼 생각 → ≈ 70원
//  → Fable 보통(≈140원)은 예전 결재의 약 2배 · 대표님이 '가격 낮춰줘' 하신 것과 반대일 수 있어 화면(⚙ · 옮김 알림)에 전후 값을 같이 보여 줌 (모델은 대표님이 고름)
export const FT_KRW_OPUS = Object.freeze({ low: 45, medium: 70, high: 115, old: 70 });
export const ftCostCompare = () => `예전 Opus 결재 1번 ≈ ${FT_KRW_OPUS.old}원 → Fable 얕게 ${FT_KRW.low} · 보통 ${FT_KRW.medium} · 깊게 ${FT_KRW.high}원 (Opus 5.6 으로 두면 같은 점수별 깊이로 ${FT_KRW_OPUS.low} · ${FT_KRW_OPUS.medium} · ${FT_KRW_OPUS.high}원 · 어림)`;
// 💰 한 달 어림: 승우 하루 한도(v226.33 기본 80 · ⚙ aceCap)를 다 쓰고 보통 값이면 80 × 140원 × 30일 ≈ 34만원 (≈ $232) → $100 크레딧을 넘을 수 있음 (v228.5: 지금 ⚙ 한도로 계산)
export const FT_BUDGET = Object.freeze({ usd: 100, krwPerUsd: 1450, capDay: 80, days: 30 });
export const ftMonthKrw = (krw = FT_KRW.medium, perDay = FT_BUDGET.capDay) => Math.round(krw * perDay * FT_BUDGET.days);
export const ftBudgetNote = (cap = FT_BUDGET.capDay) => { const c = Number.isFinite(+cap) && +cap > 0 ? Math.round(+cap) : FT_BUDGET.capDay, m = ftMonthKrw(FT_KRW.medium, c), cr = FT_BUDGET.usd * FT_BUDGET.krwPerUsd; return `한 달 어림: 하루 ${c}번 다 부르면 약 ${Math.round(m / 1e4)}만원 (크레딧 $${FT_BUDGET.usd} ≈ ${Math.round(cr / 1e4)}만원${m > cr ? ' 넘음' : ' 안'})`; };
export const FT_KEY = Object.freeze({ code: 'c', low: 'l', medium: 'm', high: 'h', none: 'x' }); // 저장용 한 글자
const KEY_T = Object.freeze({ c: 'code', l: 'low', m: 'medium', h: 'high', x: 'none' });
const fin = Number.isFinite;

// 화면에 보이는 코드 점수 (점수판과 같은 반올림) · 숫자가 아니면 null
export function ftShown(cs) {
  if (typeof cs !== 'number' || !fin(cs)) return null;
  const r = +cs.toFixed(FT.dec);
  return Object.is(r, -0) ? 0 : r;
}
// 화면 글자 ('코드 1.5점' 의 1.5)
export const ftText = cs => { const s = ftShown(cs); return s == null ? '—' : String(s); };
// 점수 → 깊이 (보이는 값으로만 비교)
export function ftTier(cs) {
  const s = ftShown(cs);
  if (s == null) return 'none';
  if (s <= FT.cut) return 'code';
  if (s < FT.lo) return 'low';
  if (s < FT.hi) return 'medium';
  return 'high';
}
// 회의 후보 줄(점수판 b) → { tier, effort, maxTokens, key, shown, say }
export function ftPick(b) {
  const cs = b && typeof b === 'object' ? b.cs : undefined, tier = ftTier(cs), effort = FT_EFF[tier];
  const shown = ftShown(cs);
  return { tier, effort, maxTokens: FT_MAX[effort], key: FT_KEY[tier], shown, say: ftSay(cs) };
}
export function ftSay(cs) {
  const t = ftTier(cs), e = FT_EFF[t];
  if (t === 'none') return '🧠 승우 생각: 보통 (코드 점수 없음)';
  return `🧠 승우 생각: ${FT_KO[e]} (코드 ${ftText(cs)}점${t === 'code' ? ' · 1점 이하인데 AI 를 부름' : ''} · 어림 ${FT_KRW[e]}원)`;
}

// 📊 기록 { v:1, days: { 'YYYY-MM-DD': { l: [부른 수, 매수, 원], ... } } } (30일 · 하루 한 칸 · 예전 기록 없으면 빈 것)
export const ftDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
export function ftState() {
  try { const s = load(FT.key, null); return s && typeof s === 'object' && s.days && typeof s.days === 'object' ? s : { v: 1, days: {} }; } catch { return { v: 1, days: {} }; }
}
export function ftRecord(key, buy, krw, now = Date.now()) {
  if (!KEY_T[key]) return;
  try {
    const st = ftState(), d = ftDay(now), days = { ...st.days }, day = { ...(days[d] || {}) };
    const x = Array.isArray(day[key]) ? day[key] : [0, 0, 0];
    day[key] = [(+x[0] || 0) + 1, (+x[1] || 0) + (buy ? 1 : 0), Math.round(((+x[2] || 0) + (fin(+krw) && +krw > 0 ? +krw : 0)) * 10) / 10];
    days[d] = day;
    const ks = Object.keys(days).sort();
    for (const k of ks.slice(0, Math.max(0, ks.length - FT.keepDays))) delete days[k];
    save(FT.key, { v: 1, days });
  } catch { /* 기록 실패해도 회의는 그대로 */ }
}
// 깊이별 성적: 부른 수 · 매수율 · 한 번 평균 비용(원) · (거래) 수 · 승률 · 평균 손익(%·원)
//  🔧 v226.34 고침 1: 부른 수·매수·비용과 거래 승률·손익을 같은 30일(KST 날짜) 창으로 (예전엔 거래는 전부 셈) · 날짜(at) 없는 거래는 안 셈
export const ftFrom = (now = Date.now()) => ftDay(now - (FT.keepDays - 1) * 86400e3);
export function ftStats(trades = [], st = ftState(), now = Date.now()) {
  const out = {}, from = ftFrom(now), inWin = d => typeof d === 'string' && d >= from;
  for (const k of Object.keys(KEY_T)) out[k] = { n: 0, buy: 0, krw: 0, tn: 0, win: 0, pct: 0, pnl: 0 };
  for (const [d, day] of Object.entries(st?.days || {})) if (inWin(d)) for (const [k, x] of Object.entries(day || {})) if (out[k] && Array.isArray(x)) { out[k].n += +x[0] || 0; out[k].buy += +x[1] || 0; out[k].krw += +x[2] || 0; }
  for (const t of trades || []) { const o = out[t?.aT]; if (!o || !fin(+t.pct)) continue; const ms = Date.parse(t.at); if (!fin(ms) || !inWin(ftDay(ms))) continue; o.tn++; if (+t.pct > 0) o.win++; o.pct += +t.pct; o.pnl += fin(+t.pnl) ? +t.pnl : 0; }
  const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100;
  return Object.fromEntries(Object.entries(out).map(([k, o]) => [k, { tier: KEY_T[k], n: o.n, buyPct: o.n ? Math.round(o.buy / o.n * 100) : null, krw: o.n ? r1(o.krw / o.n) : null, tn: o.tn, winPct: o.tn ? Math.round(o.win / o.tn * 100) : null, avgPct: o.tn ? r2(o.pct / o.tn) : null, avgPnl: o.tn ? Math.round(o.pnl / o.tn) : null }]));
}
// 📋 한 줄 (일 보드 · 승우 카드)
export function ftLine(trades = [], st = ftState(), now = Date.now()) {
  const s = ftStats(trades, st, now), seg = k => { const x = s[k], e = FT_EFF[KEY_T[k]]; if (!x.n && !x.tn) return ''; return `${k === 'c' ? '1점 이하' : k === 'x' ? '점수 없음' : FT_KO[e]} ${x.n}번 · 매수 ${x.buyPct ?? '—'}% · 거래 ${x.tn}건 승률 ${x.winPct ?? '—'}% · 평균 ${x.avgPct == null ? '—' : `${x.avgPct > 0 ? '+' : ''}${x.avgPct}%`} · 1번 ${x.krw == null ? `어림 ${FT_KRW[e]}` : x.krw}원`; };
  const parts = ['l', 'm', 'h', 'c', 'x'].map(seg).filter(Boolean);
  return parts.length ? `🧠 점수대 성적 (30일): ${parts.join(' / ')}` : `🧠 점수대 성적: 아직 기록 없음 (어림: 1~1.5점 얕게 ${FT_KRW.low}원 · 1.5~2.5점 보통 ${FT_KRW.medium}원 · 2.5점↑ 깊게 ${FT_KRW.high}원 · 기록이 쌓이면 실제 값)`;
}
// 💸 카드 한 줄: 깊이별 한 번 값 = 30일 기록이 5번↑이면 실제 평균 · 아니면 어림 (FT_KRW) + 한 달 어림
export const ftRule = (st = ftState(), now = Date.now(), cap = FT_BUDGET.capDay) => { let s = null; try { s = ftStats([], st, now); } catch { /* 어림만 */ } const v = (k, e) => (s?.[k]?.n >= 5 && s[k].krw != null ? `실제 ${Math.round(s[k].krw)}원` : `어림 ${FT_KRW[e]}원`); return `🧠 승우 Fable 생각 깊이 = 화면 코드 점수(소수 둘째 자리): ≤1 코드 관망 · 1~1.5 미만 얕게(${v('l', 'low')}) · 1.5~2.5 미만 보통(${v('m', 'medium')}) · 2.5↑ 약간 깊게(${v('h', 'high')}) · ${ftBudgetNote(cap)} · ${ftCostCompare()}`; };
// 🧠 승우 회의 결재 한 번: 점수별 깊이·max_tokens 로 부르고, 잘리면(응답이 잘림) 16000 으로 한 번 더 (같은 깊이 · 앞 요청 값도 셈)
export async function ftAsk(llm, req, ft) {
  let usd = 0;
  try { const r = await llm.ask({ ...req, tierEffort: ft.effort, maxTokens: ft.maxTokens }); return { ...r, usd: +r?.usd || 0 }; }
  catch (e) {
    usd += +e?.usd || 0;
    if (!/응답이 잘림/.test(String(e?.message || '')) || !(ft.maxTokens < FT_MAX.high)) throw e;
    const r = await llm.ask({ ...req, tierEffort: ft.effort, maxTokens: FT_MAX.high });
    return { ...r, usd: usd + (+r?.usd || 0), cut: 1 };
  }
}
