// 🛡 v201 안전망 (코드 · 수빈 원인 보고만 AI 1번 · 하루 한 번)
//  오늘(한국 날짜) 성적이 평소(최근 30일 · 오늘 빼고)보다 훨씬 나쁘면 → 오늘 남은 시간 💪 매수 강도를 🛡 신중으로 잠깐 낮춤
//   ① 하루 손실 > max(바닥, 하루 손실 p95, 2 × |하루 손익| 가운데 값)   (평소 기록 5일 미만이면 바닥 × 2)
//   ② 오늘 연속 손실 > max(4, 연속 손실 길이 p95)
//   ③ 오늘 자산 낙폭(오늘 고점 → 지금) > max(바닥 × 1.5, 하루 낙폭 p95, 2 × 가운데 값)
//   바닥 = max(2만 원, 자산의 1%) → 작은 숫자로는 안 켜짐
//  켜지면: 매수 강도만 🛡 신중으로 (대표님이 고른 값은 그대로 · 오늘만 · 한 번 눌러 끌 수 있음 · 끄면 오늘은 다시 안 켬)
//   🌵 가뭄 완화는 켜진 동안 멈춤 · 손절·매도·하루 손실 브레이크 등 다른 안전장치는 그대로 (풀어 주는 건 하나도 없음)
//  수빈이 원인 보고: 코드로 모은 사실 + 짧은 AI 요약 한 번 (하루 한 번 · 예산 안 · 실패하면 사실만)
import { load, save } from './store.js';
import { isCreditErr } from './llm.js';
import { aiSideOut } from './risk.js'; // 🔧 v199 곁 일 몫

const fin = Number.isFinite;
const r0 = x => Math.round(x);
export const SN = Object.freeze({ key: 'safeNet', days: 30, minDays: 5, q: 0.95, medK: 2, floorKRW: 20000, floorPct: 1, runFloor: 4, minRuns: 10, ddK: 1.5, tickSec: 60, who: 'CHIEF_SN', maxTokens: 400, capKRW: 100 });
export const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);

// ── 숫자 (순수) ─────────────────────────────────────────────────────────────
export function quant(xs, q) { const a = (xs || []).filter(fin).sort((x, y) => x - y); if (!a.length) return null; const p = (a.length - 1) * q, lo = Math.floor(p), hi = Math.ceil(p); return a[lo] + (a[hi] - a[lo]) * (p - lo); }
export const median = xs => quant(xs, 0.5);
const ddOf = pnls => { let c = 0, pk = 0, dd = 0; for (const p of pnls) { c += p; pk = Math.max(pk, c); dd = Math.max(dd, pk - c); } return dd; };
const runsOf = pnls => { const out = []; let k = 0; for (const p of pnls) { if (p < 0) k++; else { if (k) out.push(k); k = 0; } } if (k) out.push(k); return out; };
const tail = pnls => { let k = 0; for (let i = pnls.length - 1; i >= 0 && pnls[i] < 0; i--) k++; return k; };

// trades: 거래 일지 · mode: 지금 모드만 (손으로 산 것·정리 기록 빼고) · equity: 자산 (바닥 1%)
export function snCheck(trades = [], { now = Date.now(), mode = 'dry', equity = 0 } = {}) {
  const today = kstDay(now), from = kstDay(now - SN.days * 864e5);
  const ts = (trades || []).filter(t => t && fin(t.pnl) && !t.gone && t.mode === mode && fin(Date.parse(t.at))).map(t => ({ d: kstDay(Date.parse(t.at)), at: Date.parse(t.at), pnl: t.pnl, m: t.market, pct: t.pct, why: t.why })).sort((a, b) => a.at - b.at);
  const past = ts.filter(t => t.d >= from && t.d < today), cur = ts.filter(t => t.d === today), days = new Map();
  for (const t of past) { if (!days.has(t.d)) days.set(t.d, []); days.get(t.d).push(t.pnl); }
  const dp = [...days.values()], sums = dp.map(a => a.reduce((s, x) => s + x, 0)), enough = dp.length >= SN.minDays;
  const floor = Math.max(SN.floorKRW, equity > 0 ? equity * SN.floorPct / 100 : 0);
  const losses = sums.filter(x => x < 0).map(x => -x), dds = dp.map(ddOf), runs = runsOf(past.map(t => t.pnl));
  const big = (xs, k) => Math.max(xs.length >= 3 ? quant(xs, SN.q) : 0, SN.medK * (median(xs) ?? 0) * k);
  const thr = {
    loss: r0(enough ? Math.max(floor, big(losses, 0), SN.medK * (median(sums.map(Math.abs)) ?? 0)) : floor * 2),
    run: Math.max(SN.runFloor, runs.length >= SN.minRuns ? Math.ceil(quant(runs, SN.q)) : 0),
    dd: r0(enough ? Math.max(floor * SN.ddK, big(dds, 1)) : floor * SN.ddK * 2),
  };
  const pn = cur.map(t => t.pnl), now_ = { loss: r0(Math.max(0, -pn.reduce((s, x) => s + x, 0))), run: tail(pn), dd: r0(ddOf(pn)), n: pn.length };
  const why = [];
  if (now_.loss > thr.loss) why.push({ k: 'loss', ko: `오늘 손실 ${now_.loss.toLocaleString()}원 > 평소 기준 ${thr.loss.toLocaleString()}원` });
  if (now_.run > thr.run) why.push({ k: 'run', ko: `연속 손실 ${now_.run}번 > 평소 기준 ${thr.run}번` });
  if (now_.dd > thr.dd) why.push({ k: 'dd', ko: `오늘 고점 대비 ${now_.dd.toLocaleString()}원 빠짐 > 평소 기준 ${thr.dd.toLocaleString()}원` });
  const worst = cur.filter(t => t.pnl < 0).sort((a, b) => a.pnl - b.pnl).slice(0, 4).map(t => ({ m: t.m, pct: t.pct, why: String(t.why || '').slice(0, 12) }));
  return { trip: why.length > 0, why, now: now_, thr, days: dp.length, floor: r0(floor), worst, today };
}

// ── 상태 ('safeNet' · 오늘만) ─────────────────────────────────────────────────
let memo = null;
export function snState(now = Date.now()) {
  if (memo && now - memo.at < 2000 && now >= memo.at) return memo.s;
  let s = null; try { s = load(SN.key, null); } catch { s = null; }
  s = s && typeof s === 'object' && s.day === kstDay(now) ? s : null;
  memo = { at: now, s }; return s;
}
const put = s => { try { save(SN.key, s); } catch { /* 다음에 */ } memo = null; };
export const snReset = () => { memo = null; };
// 지금 안전망이 매수 강도를 🛡 신중으로 누르는 중인가 (buystr 가 씀)
export const snOn = (now = Date.now()) => { const s = snState(now); return !!(s?.on && !s.cancel); };
// 대표님 한 번 누름: 오늘은 끄고 다시 안 켬
export function snCancel(now = Date.now()) { const s = snState(now); if (!s) return false; put({ ...s, cancel: true, cancelAt: now }); return true; }
// 한 번 검사 → 새로 켜짐이면 상태 돌려줌 (이미 오늘 켰거나·껐으면 null)
export function snStep({ trades = [], now = Date.now(), mode = 'dry', equity = 0, pre = 'normal' } = {}) {
  if (mode === 'hand') return null;
  const s0 = snState(now); if (s0) return null;
  const c = snCheck(trades, { now, mode, equity }); if (!c.trip) return null;
  const s = { day: c.today, on: true, at: now, pre, why: c.why, now: c.now, thr: c.thr, days: c.days, worst: c.worst, rep: null };
  put(s); return s;
}
export const snFacts = s => [...(s?.why || []).map(w => w.ko), `평소 기록 ${s?.days ?? 0}일 기준 · 오늘 거래 ${s?.now?.n ?? 0}번`, ...(s?.worst?.length ? [`큰 손실: ${s.worst.map(w => `${String(w.m || '').replace('KRW-', '')} ${w.pct}%${w.why ? `(${w.why})` : ''}`).join(', ')}`] : [])];
export function snReq(s, model) {
  return {
    system: '당신은 픽셀 트레이딩 펌의 실장 수빈입니다. 안전망이 켜진 원인을 대표님께 2줄로 짧게 씁니다. 자료의 숫자만 쓰고 지어내지 마세요. 설정 변경을 권하지 마세요. 마크다운 없이.',
    user: JSON.stringify({ facts: snFacts(s) }), schema: { type: 'object', additionalProperties: false, required: ['text'], properties: { text: { type: 'string' } } },
    effort: 'low', maxTokens: SN.maxTokens, model, noThink: true,
  };
}

// ── 화면 ──────────────────────────────────────────────────────────────────────
export function snCard(cfg = {}, esc = x => String(x ?? ''), now = Date.now()) {
  const s = snState(now), on = snOn(now);
  if (!s) return '<p class="note">오늘은 평소 범위 안이에요. 하루 손실·연속 손실·오늘 낙폭이 최근 30일 평소보다 훨씬 크면(작은 숫자는 빼고) 오늘 남은 시간만 💪 매수 강도를 🛡 신중으로 낮추고 수빈이 원인을 적어요. 손절·매도 규칙은 그대로예요.</p>';
  return `<div class="sn-box${on ? ' sn-on' : ''}"><b>${on ? '🛡 안전망 켜짐: 오늘 남은 시간 매수 강도 🛡 신중' : '🛡 안전망 꺼짐 (대표님이 끔 · 오늘은 다시 안 켬)'}</b>`
    + `<ul>${snFacts(s).map(x => `<li>${esc(x)}</li>`).join('')}</ul>${s.rep ? `<p>🧑‍💼 수빈: ${esc(s.rep)}</p>` : ''}`
    + (on ? `<div class="btnrow"><button type="button" id="sn-cancel">안전망 끄기 (고른 매수 강도로)</button></div>` : '')
    + `<p class="note">${esc(new Date(s.at + 9 * 3600e3).toISOString().slice(11, 16))}에 켜짐 · 고른 매수 강도: ${esc(cfg.buyStrength || s.pre || 'normal')} (그대로 둠) · 🌵 가뭄 완화는 켜진 동안 멈춤 · 손절·매도 규칙은 그대로</p></div>`;
}

// ── 엔진 메서드 ──────────────────────────────────────────────────────────────
export const methods = {
  snTick(now = Date.now()) {
    if (now - (this.snAt || 0) < SN.tickSec * 1e3) return null;
    this.snAt = now;
    let s = null;
    try { s = snStep({ trades: load('journal', []), now, mode: this.cfg.mode, equity: (() => { try { return +this.equity?.() || 0; } catch { return 0; } })(), pre: this.cfg.buyStrength }); } catch { return null; }
    if (!s) return null;
    const msg = `🛡 안전망: ${s.why.map(w => w.ko).join(' · ')} → 오늘 남은 시간 매수 강도 🛡 신중 (기록 탭에서 한 번 눌러 끌 수 있어요 · 손절·매도는 그대로)`;
    try { this.ui?.say?.('CHIEF', msg); } catch { /* 화면 */ }
    try { this.log?.(msg, 'CHIEF'); } catch { /* 화면 */ }
    this.snReport?.(s, now)?.catch?.(() => {});
    return s;
  },
  // 수빈 원인 요약 (AI 1번 · 하루 한 번 · 예산·키 없으면 사실만)
  async snReport(s, now = Date.now()) {
    const c = this.cfg || {};
    if (!this.llm?.ready || !c.claudeKey || this.st?.credit || aiSideOut(this.st?.day || {}, { aiDailyBudgetKRW: c.aiDailyBudgetKRW ?? 0 }) || s?.asked) return null;
    const cur = snState(now); if (!cur || cur.asked) return null;
    try { const { costByAgent } = await import('./journal.js'); if (((costByAgent(kstDay(now)).find(x => x[0] === SN.who) || [, 0])[1]) >= SN.capKRW) return null; } catch { /* 못 읽으면 asked 로만 */ } // 🔧 검사: 하루 비용 한도 100원
    put({ ...cur, asked: 1 }); // 하루 한 번만 (실패해도 다시 안 부름)
    try {
      const { REVIEW_MODEL } = await import('./review.js');
      const res = await this.llm.ask({ ...snReq(cur, REVIEW_MODEL), who: SN.who, side: true }); // 🔧 v199 곁 일 몫
      const t = String(res?.json?.text || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 200);
      if (t) { const x = snState(Date.now()) || cur; put({ ...x, asked: 1, rep: t, krw: Math.round((res?.usd || 0) * (c.usdKrw || 1450)) }); try { this.ui?.say?.('CHIEF', `🛡 ${t}`); } catch { /* 화면 */ } }
      return t;
    } catch (e) { if (isCreditErr(e)) { try { this.creditOut?.(); } catch { /* 무시 */ } } return null; }
  },
};
