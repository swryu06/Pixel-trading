// 🧑‍💼 AI 실장 수빈 (CHIEF): 하루 한 번 숫자만 보고 대표님께 일일 보고
//  근무 시간 안 그날 첫 엔진 틱에 (Claude 키 있음 · 오늘 AI 예산 남음 · ⚙ 켬) Sonnet 1번, 생각 짧게.
//  자료: 📸 한 장 요약과 같은 숫자(kit.js onePageData) + 📋 직무표(jobs.js) + 직원별 AI 비용 + 적용 중 수칙.
//  답은 엄격한 JSON → 코드가 한 번 더 정리(모르는 직원 빼기 · 길이 자르기 · 태그 지우기 · 키 가리기).
//  개선 제안서는 글로만: 설정·매매는 절대 안 바꿈. 회의·투표·채점·점수 학습·수칙·기준 조정엔 안 들어감.
import * as S from './store.js';
import * as J from './journal.js';
import { nameOf, NAMES } from './names.js';
import { onePageData, modeOf } from './kit.js';
import { jobRows, JOB_KEYS, kstDay } from './jobs.js';
import { errCounts } from './errlog.js'; // 🧯 v170 숨은 오류 개수만
import { NG_RULE } from './numground.js'; // 📏 v206 수치 근거만 (고정 지시문 한 줄)
import { REVIEW_MODEL } from './review.js';
import { isCreditErr } from './llm.js';
import { redact } from './redact.js';
import { aiSideOut } from './risk.js'; // 🔧 v199 곁 일 몫
import { rsBrief } from './research.js'; // 🔬 v201 수빈 밤 연구 요약

export const CHIEF_MODEL = REVIEW_MODEL; // 복기 회의와 같은 Sonnet
export const CHIEF = { get keep() { return S.room(14, 60); }, /* 💽 v180 큰 저장소면 60일 */ askGapMin: 10, retryMin: 30, triesPerDay: 2, maxTokens: 2500, lines: 3, list: 4, proposals: 3, len: 140 };
export const chiefLog = () => { const l = S.load('chiefLog', []); return Array.isArray(l) ? l : []; };

// 자를 글: 태그·꺾쇠 지우고 한 줄로, 길이 제한, 키 가리기
export const clip = (s, n = CHIEF.len) => redact(String(s ?? '').replace(/<[^>]*>/g, '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim()).slice(0, n);
// 직원 이름/키 → 키 (모르는 직원이면 null)
const KO2K = Object.fromEntries(Object.entries(NAMES).map(([k, [n]]) => [n, k]));
export function whoKey(w) {
  const s = String(w ?? '').trim(); if (!s) return null;
  if (JOB_KEYS.includes(s.toUpperCase())) return s.toUpperCase();
  const m = s.match(/[A-Z_]{3,}/); if (m && JOB_KEYS.includes(m[0])) return m[0];
  const k = KO2K[s] || Object.entries(KO2K).find(([n]) => s.startsWith(n))?.[1];
  return k && JOB_KEYS.includes(k) ? k : null;
}

// AI 답 정리 (모든 칸이 없거나 이상해도 빈 보고로)
export function cleanChief(j) {
  const o = j && typeof j === 'object' ? j : {};
  const list = (v, n) => (Array.isArray(v) ? v : []).slice(0, n);
  const strs = (v, n) => list(v, n * 2).map(s => clip(s)).filter(Boolean).slice(0, n);
  const people = v => list(v, CHIEF.list * 2).map(x => ({ who: whoKey(x?.who), why: clip(x?.why) })).filter(x => x.who && x.why).slice(0, CHIEF.list);
  return {
    lines: strs(o.lines, CHIEF.lines),
    good: people(o.good), weak: people(o.weak),
    changed: strs(o.changed, CHIEF.list), alerts: strs(o.alerts, CHIEF.list),
    proposals: list(o.proposals, CHIEF.proposals * 2).map(p => ({ who: whoKey(p?.who), what: clip(p?.what), why: clip(p?.why), evidence: clip(p?.evidence) })).filter(p => p.who && p.what).slice(0, CHIEF.proposals),
  };
}

// 보고 자료 (숫자만, 짧게). e: 엔진 (cfg · wideNow · llm · ph · st)
export function chiefData(e, now = Date.now()) {
  const c = e.cfg, today = e.ph?.().kst?.date || kstDay(now), ctx = { wideNow: e.wideNow, fableBad: e.llm?.claude?.fableBad, down56: [...(e.llm?.claude?.bad56 || [])], today };
  const d = onePageData(c, ctx), s = d.s || {};
  const r2 = v => Number.isFinite(v) ? +(+v).toFixed(2) : null;
  const week = new Date(Date.parse(today + 'T00:00:00Z') - 6 * 86400e3).toISOString().slice(0, 10);
  // 🧾 다인 교훈·승우 복기 장부(INSP_REFL·ACE_REV)는 수빈 자료에선 원래 직원에 다시 합침 (AI 가 보는 자료 모양 그대로)
  const fold = rows => { const m = {}; for (const [w, k] of rows) { const b = J.baseWho(w); m[b] = (m[b] || 0) + (+k || 0); } return Object.entries(m).sort((a, b) => b[1] - a[1]); };
  const costT = Object.fromEntries(fold(J.costByAgent(today))), costW = fold(J.costByAgent(week));
  const out = {
    date: today, mode: modeOf(c),
    perf: { n: s.n ?? 0, winRate: s.winRate ?? null, pf: s.pf === Infinity ? 'inf' : s.pf ?? null, avgWin: d.avgWin, avgLoss: d.avgLoss, pnlKRW: Math.round(s.pnl || 0) },
    netKRW: (d.nets || []).map(x => ({ span: x.label, trade: x.pnl, ai: x.ai, net: x.net })),
    entry: (d.es || []).slice(0, 7).map(x => ({ type: x.label, n: x.n, win: x.win, avg: x.avg, off: !!x.offUntil })),
    exit: (d.ex || []).slice(0, 7).map(x => ({ why: x.why, n: x.n, win: x.win, avg: x.avg, holdMin: x.hold })),
    simGate30m: (d.ugs || []).map(([k, u]) => ({ src: k, pass: [r2(u.pass.avg), u.pass.n], block: [r2(u.block.avg), u.block.n], wait: u.wait })),
    confirm: { mine: d.cs?.mine ?? null, now: d.cs?.now ?? null, n: d.cs?.n ?? 0 }, beR: d.bt?.r ?? null,
    scoreBands: { weak: d.bd?.weak?.avg ?? null, pass: d.bd?.pass?.avg ?? null, strong: d.bd?.strong?.avg ?? null, n: d.bd?.n ?? 0, trust: d.bd?.trust || '' },
    kit: (d.kit || []).filter(r => r[3] !== 'entrydip').map(([name, st, num]) => [name, st, num]), // 🩺 v228.89 매수 직후 진단은 수빈 AI 자료에서 뺌 (AI 0원 · 화면 기록만)
    staff: jobRows(c, ctx, now).map(r => ({ key: r.key, name: r.name, job: r.job, dev: r.devices.map(v => `${v.label}: ${v.word || v.state}${v.num ? ` (${v.num})` : ''}`), today: r.today, grade: r.grade })),
    aiCostKRW: { today: Object.fromEntries(Object.entries(costT).map(([w, k]) => [w, Math.round(k)])), week: Object.fromEntries(costW.map(([w, k]) => [w, Math.round(k)])), budget: c.aiDailyBudgetKRW },
    rules: (d.rl || []).slice(0, 10).map(r => `${r.agent}: ${String(r.text || '').slice(0, 80)}`),
    research: (() => { try { return rsBrief(); } catch { return null; } })(), // 🔬 v201 수빈 밤 연구 (후보 · 합격 · 그림자 · 채택)
    appErrors: errCounts(today, 7), // 🧯 v170: 숨은 오류는 날짜별 개수만 (글 내용은 AI 에 안 보냄)
  };
  return out;
}

// 수빈 요청 (AI 1번). 고정 지시문 + 자료(JSON)
export function chiefReq(data) {
  const keys = JOB_KEYS.map(k => `${k} ${nameOf(k)}`).join(' · ');
  return {
    system: `당신은 '픽셀 트레이딩 펌'의 CHIEF(수빈, 실장)입니다. 대표님께 하루 한 번 일일 보고를 씁니다.
규칙:
- 아래 자료에 있는 숫자만 쓰세요. 없는 숫자·사실은 절대 지어내지 마세요.
- 표본(n·건수)이 작으면(대략 20건 미만) "표본 부족"이라고 쓰고 결론을 내지 마세요.
- lines: 오늘 핵심 3줄 (한 줄 50자 안팎, 쉬운 한국어).
- good / weak: 잘한 직원 · 부진한 직원 (who 는 직원 키, why 는 숫자 근거 한 줄). 근거가 없으면 비워 두세요.
- changed: 자동으로 바뀐 것 (켜짐/꺼짐, 기준 조정, 수칙) · alerts: 대표님이 봐야 할 경보.
- proposals: 개선 제안서 최대 3개. 대표님이 읽고 판단할 글일 뿐, 어떤 설정도 바꾸지 않습니다. evidence 에 자료의 숫자를 그대로 적으세요.
- appErrors 는 앱이 못 잡고 지나간 오류의 날짜별 개수입니다. 갑자기 늘었으면 alerts 에 개수만 쓰세요.
- 짧게. 마크다운·HTML 쓰지 마세요.
직원 키: ${keys}
${NG_RULE}`,
    user: `[오늘 자료 · 코드 계산]\n${JSON.stringify(data)}`,
    schema: { type: 'object', additionalProperties: false, required: ['lines', 'good', 'weak', 'changed', 'alerts', 'proposals'], properties: {
      lines: { type: 'array', items: { type: 'string' } },
      good: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['who', 'why'], properties: { who: { type: 'string' }, why: { type: 'string' } } } },
      weak: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['who', 'why'], properties: { who: { type: 'string' }, why: { type: 'string' } } } },
      changed: { type: 'array', items: { type: 'string' } },
      alerts: { type: 'array', items: { type: 'string' } },
      proposals: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['who', 'what', 'why', 'evidence'], properties: { who: { type: 'string' }, what: { type: 'string' }, why: { type: 'string' }, evidence: { type: 'string' } } } },
    } },
    effort: 'low', maxTokens: CHIEF.maxTokens, model: CHIEF_MODEL,
  };
}

// 지금 보고할까? 이유가 있으면 안 함 (글), 없으면 ''
//  자동: 하루 한 번 (실패하면 30분 뒤 · 하루 2번까지) · 지금 보고 받기(force): 10분에 한 번
export function chiefSkip({ cfg = {}, st = {}, ready = false, busy = false, phase = 'off', today = '', force = false, now = Date.now(), log, tries, askAt } = {}) { // 기록은 앞 검사를 다 넘은 뒤에만 읽음 (5초마다 불림)
  if (busy) return '보고 쓰는 중';
  if (!force && cfg.chiefReport === false) return '⚙에서 꺼짐';
  if (!force && phase === 'off') return '근무 시간 아님';
  if (!ready || !cfg.claudeKey) return 'Claude 키 없음';
  if (st.credit) return 'API 충전금 부족';
  { const so = aiSideOut(st.day || {}, { aiDailyBudgetKRW: cfg.aiDailyBudgetKRW ?? 0 }); if (so) return so; } // 🔧 v199 곁 일 몫
  if (force) return now - (+(askAt ?? S.load('chiefAsk', 0)) || 0) < CHIEF.askGapMin * 60e3 ? `${CHIEF.askGapMin}분에 한 번만` : '';
  if ((Array.isArray(log) ? log : chiefLog()).some(r => r?.date === today)) return '오늘 보고 끝'; // 맨 앞만 보지 않음 (기록이 줄어도 다시 안 부름)
  tries ??= S.load('chiefTry', {});
  if (tries?.date === today && (tries.n >= CHIEF.triesPerDay || now - (tries.at || 0) < CHIEF.retryMin * 60e3)) return '조금 뒤 다시';
  return '';
}

export function saveChief(rep) { const l = [rep, ...chiefLog().filter(x => x && typeof x === 'object')].slice(0, CHIEF.keep); S.save('chiefLog', l); return l; }

// 보고 한 번. llm.ask 1번 → 정리 → 저장 (돌려줌: 보고)
export async function runChief(llm, data, { today, now = Date.now(), usdKrw = 1450, force = false } = {}) {
  const res = await llm.ask({ ...chiefReq(data), who: 'CHIEF', side: true }); // 🔧 v199 곁 일 몫
  const rep = { date: today, at: now, ...cleanChief(res?.json), krw: Math.round((res?.usd || 0) * usdKrw), ...(force ? { ask: 1 } : {}) };
  saveChief(rep);
  return rep;
}

// 엔진 메서드 (Object.assign(Engine.prototype, …)). 매매 코드와 따로: 어떤 오류도 밖으로 안 던짐(자동) · 지금 보고 받기는 오류 글을 돌려줌
export const methods = {
  async chiefMaybe(ph = this.ph(), { force = false, now = Date.now() } = {}) {
    const today = ph?.kst?.date || kstDay(now);
    const why = chiefSkip({ cfg: this.cfg, st: this.st, ready: !!this.llm?.ready, busy: !!this.chiefBusy, phase: ph?.phase, today, force, now });
    if (why) return { skip: why };
    this.chiefBusy = true;
    if (force) S.save('chiefAsk', now);
    else { const t = S.load('chiefTry', {}); S.save('chiefTry', { date: today, n: (t?.date === today ? t.n || 0 : 0) + 1, at: now }); }
    try { this.ui?.busy?.('CHIEF', true); } catch { /* 화면 */ }
    try {
      const rep = await runChief(this.llm, chiefData(this, now), { today, now, usdKrw: this.cfg.usdKrw, force });
      try { this.ui?.say?.('CHIEF', `🧑‍💼 ${rep.lines[0] || '오늘 보고를 올렸어요. 기록 탭에서 보세요.'}`); } catch { /* 화면 */ }
      return { rep };
    } catch (e) {
      if (isCreditErr(e)) { try { this.creditOut?.(); } catch { /* 무시 */ } }
      return { error: String(e?.message || e).slice(0, 120) };
    } finally {
      this.chiefBusy = false;
      try { this.ui?.busy?.('CHIEF', false); } catch { /* 화면 */ }
    }
  },
};
