// ⚡ v228.240 승우 빠른 결재 (대표님: "승우의 Thinking 끄고 · 입력은 핵심 5줄 · 출력은 한 줄 JSON")
//  ⚙ aceFast 'on'(기본) = Haiku 로만 결재할 때(aceOnly 'hk') 생각 끔 · 깊이 낮음 · 핵심 5줄만 · 'off' = 예전 (회의 자료 전부 · Haiku 중간)
//  회의 결재 · 대기 작전 도착 결재 · 다시 묻기에 씀. 매수 기준·코드 바닥·위원회 크기 한도·주문 한도는 부른 쪽 코드가 예전 그대로 봄
//  답이 늦거나(12초) 잘리면 딱 한 번 더(20초) → 그래도 실패면 던짐 (부른 쪽: 그 후보만 관망)
import { load, save } from './store.js';
import { ahTimeout } from './acehk.js';
import { hkOnly } from './acefab.js';
import { AC_SCHEMA } from './acecond.js';
import { RISK_KO } from './scorediag.js';

const fin = Number.isFinite, r2 = x => Math.round(x * 100) / 100;
export const AF = Object.freeze({ maxTok: 500, maxTok2: 1000, tmo: 12e3, tmo2: 20e3, line: 260, say: 110, log: 'aceFastLog', keep: 60 });
export const afsOn = (cfg, ah) => cfg?.aceFast === 'on' && hkOnly(cfg) && ah?.arm === 'hk';
const cut = (t, n) => { const s = String(t ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };
const pc = v => (fin(+v) && v !== null && v !== '' ? `${+v > 0 ? '+' : ''}${r2(+v)}%` : '?');
const codes = v => (Array.isArray(v?.risk_codes) ? v.risk_codes : []).map(k => RISK_KO[k] || k).slice(0, 3).join('·');

// 늘 같은 짧은 지시문
export function fastSys({ keys = Object.keys(RISK_KO), small = false, cond = false } = {}) {
  return '당신은 코인 단타 회사의 최종 결재자 승우입니다. 아래 5줄만 보고 살지 정합니다. 설명 없이 JSON 한 줄로만 답합니다.\n'
    + `verdict: approve(계획대로 삼) · modify(크기만 줄여 삼)${small ? ' · small_buy(근거는 있으나 약해 작게 삼)' : ''} · reject(안 삼)\n`
    + 'confidence: 0~100 매수 확신 (실제 결과로 채점됨) · size: 0.25~1 (5줄의 크기 한도까지)\n'
    + 'risk_codes: reject 일 때만, 5줄의 숫자로 확인된 위험 · 확인된 위험이 없으면 reject 하지 않습니다 · 살 때는 빈 배열\n'
    + `위험 이름: ${keys.map(k => `${k}=${RISK_KO[k] || k}`).join(' · ')} (market_weak 는 5줄에 '시장 약세 해당'일 때만)\n`
    + 'reason: 5줄의 숫자를 하나 이상 넣은 한국어 한 문장 (50자 안)'
    + (cond ? '\ncond: reject 이지만 5분 안에 이 조건이 차면 살 만할 때만 (flowSpeed 배 >= · buyRatio % >= · bigShare % <= · wallEaten % >= · priceAbove 원 >= · pullbackTo 원 <=), 아니면 kind none · value 0' : '');
}
export const fastSchema = ({ keys = Object.keys(RISK_KO), small = false, cond = false } = {}) => {
  const p = { verdict: { type: 'string', enum: small ? ['approve', 'modify', 'small_buy', 'reject'] : ['approve', 'modify', 'reject'] }, confidence: { type: 'number' }, size: { type: 'number' }, risk_codes: { type: 'array', items: { type: 'string', enum: [...keys] } }, reason: { type: 'string' }, ...(cond ? { cond: AC_SCHEMA() } : {}) };
  return { type: 'object', properties: p, required: Object.keys(p), additionalProperties: false };
};
// 핵심 5줄: 후보·점수 / 지금 힘 / 찬반 / 계획 / 리스크·기준 (모르는 숫자는 '?')
export function fastLines({ pick = {}, total = null, need = null, votes = '', bull = '', bear = '', plan = {}, views = null, hk = null, bar = null, upMax = 1, btc15 = null, weak = false, wait = '', extra = '' } = {}) {
  const px = +pick.ticker?.price, sp = px > 0 && plan?.stop_price > 0 ? (1 - plan.stop_price / px) * 100 : null, tp = px > 0 && plan?.target_price > 0 ? (plan.target_price / px - 1) * 100 : null;
  const s = pick.sf || {}, t = pick.tape || {}, m = s.m5 || {}, q = v => (fin(+v) && v !== null ? r2(+v) : '?'), cap = Math.min(upMax || 1, hk?.size ?? upMax ?? 1);
  const team = views ? ['AGGR', 'NEUT', 'CONS'].map(k => { const v = views[k], n = { AGGR: '태오', NEUT: '서진', CONS: '민호' }[k]; return v ? `${n} ${v.approve === false ? '반대' : '찬성'}${codes(v) ? `(${codes(v)})` : ''}` : ''; }).filter(Boolean).join(' · ') : '';
  return [
    `1 후보: ${pick.name || pick.market || '?'} ${px > 0 ? px : '?'}원 · 회의 점수 ${q(total)}점${fin(need) ? ` (기준 ${r2(need)})` : ''}${votes ? ` · ${votes}` : ''}${wait ? ` · ${wait}` : ''}`,
    `2 지금: 5분 ${pc(s.ret5m)} · 15분 ${pc(s.ret15m)} · 1시간 ${pc(s.ret60m)} · 1분 매수 체결 ${q(t.buyPct1 ?? t.buyPct)}% · 체결 속도 ${q(t.paceX)}배 · 5분 거래대금 ${q(s.value5mVsAvg)}배 · 1시간 폭 안 위치 ${q(s.posIn60mRangePct)}% · RSI ${q(m.rsi14)} · 호가 차이 ${q(pick.book?.spreadPct)}% · BTC 15분 ${pc(btc15)}${weak ? ' · 시장 약세 해당' : ''}`,
    `3 찬반: 사자 "${cut(bull, AF.say) || '없음'}" / 말자 "${cut(bear, AF.say) || '없음'}"`,
    `4 계획: 손절 -${sp == null ? '?' : r2(sp)}% · 목표 +${tp == null ? '?' : r2(tp)}% · 손익비 ${sp > 0 && tp != null ? r2(tp / sp) : '?'} · 크기 ×${r2(cap)} 까지`,
    `5 리스크: ${team || '의견 없음'}${hk?.verdict ? ` · 위원회 ${{ approve: '승인', modify: '조건부 승인', reject: '반대' }[hk.verdict] || hk.verdict}` : ''}${bar ? ` · 매수 기준 확신 ${bar.need}%${bar.min < bar.need ? ` (${bar.min}%부터 작게)` : ''}` : ''}${extra ? ` · ${cut(extra, AF.say)}` : ''}`,
  ].map(x => cut(x, AF.line + 60)).join('\n');
}
export const fastReq = (o, k = {}) => ({ system: fastSys(k), user: fastLines(o), schema: fastSchema(k), who: 'ACE', fast: 1 });

// 짧은 답 → 예전 답 칸 (손절·목표는 안 고침 · 근거 = 이유 한 줄)
export function fastFill(j) {
  if (!j || typeof j !== 'object') return j;
  const why = cut(j.reason, 200); return { stop: 0, target: 0, premortem: '', summary: why, ...j, reason: why, risk_evidence: Array.isArray(j.risk_codes) && j.risk_codes.length ? why : '' };
}
// 📒 걸린 시간 · 값 (화면에 진짜 숫자로)
export const fastLog = () => { try { const a = load(AF.log, []); return Array.isArray(a) ? a.filter(x => Array.isArray(x) && fin(x[1])) : []; } catch { return []; } };
const mark = (ms, usd) => { try { save(AF.log, [...fastLog(), [Date.now(), Math.round(ms), +(+usd || 0).toFixed(6)]].slice(-AF.keep)); } catch { /* 기록만 */ } };
export function fastStat(log = fastLog(), krw = 1450) { const a = log.map(x => x[1]).sort((x, y) => x - y); return a.length ? { n: a.length, mid: r2(a[a.length >> 1] / 1000), won: r2(log.reduce((s, x) => s + (+x[2] || 0), 0) / log.length * krw) } : null; }
export const fastTx = (cfg, last = null) => { const s = fastStat(fastLog(), cfg?.usdKrw || 1450); return s ? `⚡ ${last == null ? '' : `이번 ${r2(last / 1000)}초 · `}최근 ${s.n}번 보통 ${s.mid}초 · 1번 ${s.won}원` : ''; };
export const fastLast = () => fastLog().at(-1)?.[1] ?? null;

export async function fastAsk(llm, req, pk) {
  const { fast, ...base } = req || {}, t0 = Date.now(); let usd = 0;
  const go = (maxTokens, timeoutMs) => llm.ask({ ...base, model: pk.model, noThink: true, effort: 'low', maxTokens, timeoutMs });
  const done = (r, down) => { usd += +r?.usd || 0; mark(Date.now() - t0, usd); return { ...r, json: fastFill(r?.json), usd, ah: pk.key, arm: pk.arm, ...(down ? { down: 1 } : {}) }; };
  try { return done(await go(AF.maxTok, AF.tmo)); }
  catch (e) {
    usd += +e?.usd || 0; if (!(ahTimeout(e) || /응답이 잘림/.test(String(e?.message || '')))) throw e;
    try { return done(await go(AF.maxTok2, AF.tmo2), 1); } catch (e2) { try { e2.usd = usd + (+e2?.usd || 0); } catch { /* 읽기 전용 */ } throw e2; }
  }
}
