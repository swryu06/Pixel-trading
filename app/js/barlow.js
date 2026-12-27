// 📉 v228.98 기준 점수 반만 내리기 (대표님 결정 · 코드 · AI 0원 · 바로 실전 + 자동 복귀)
//  기본 매수 기준(scoreNeed): 위험 선호 1 → 0.75 · 중립 1.5 → 1.25 · 위험 회피 2 → 1.75 (반 칸씩만)
//  🛑 통과 구간 브레이크(passBrake)·🎯 기대 수익 관문(evGate)·🌫 회색·🏜 가뭄은 그대로 (안전장치 · 새 기본 기준 위에서 그대로 돎)
//  ⚙ barLow: 'auto' (기본 · 실전 + 자동 복귀) · 'on' (복귀 없음) · 'off' (예전 1·1.5·2 그대로) · 칸이 없는 옛 설정 조각 = 'off'
//  ↩ 자동 복귀 (🧠 stf.js · ⚖️ wgtkeep.js 와 같은 규칙): 낮춘 기준으로 산 실전 회의 거래(brl:1) 20건↑ 평균이
//   바꾸기 전 40건 평균보다 낮고 Welch t < −1 → 3일 예전 기준 → 다시 낮춤 (그 뒤 거래만 셈)
//  지금 어느 기준표인지는 회의 시작 때 한 번 정함 (blTick) → 같은 회의 안 agents·engine(scoreNeed)이 같은 값을 씀
//  기록: 점수판 줄(TEAM)에 brl:1 (v175Team) · 거래에 brl:1 (journal fillMeas → 보유 meas → 거래) · needBase 는 그 회의의 실제 기본 기준
//  가벼운 모듈 (store.js 만 · 돌림 import 없음)
import { load, save } from './store.js';

export const BL = Object.freeze({ n: 20, t: -1, base: 40, offDays: 3, st: 'barLowSt' });
export const BL_OLD = Object.freeze({ risk_on: 1, neutral: 1.5, risk_off: 2 });
export const BL_LOW = Object.freeze({ risk_on: 0.75, neutral: 1.25, risk_off: 1.75 });
const fin = Number.isFinite;
const r2 = x => Math.round(x * 100) / 100;
const pc = v => (fin(v) ? `${v > 0 ? '+' : ''}${r2(v)}%` : '—');
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const blMode = cfg => (['auto', 'on'].includes(cfg?.barLow) ? cfg.barLow : 'off');
export const blState = () => { try { const s = load(BL.st, {}); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
export const blRest = (now = Date.now(), st = blState()) => st?.ph === 'rest' && fin(st.until) && now < st.until;
// 설정 + 상태로 본 '지금 낮춘 기준인가'
export const blOn = (cfg, now = Date.now(), st = blState()) => { const m = blMode(cfg); return m === 'on' || (m === 'auto' && !blRest(now, st)); };

// 지금 쓰는 기준표 (모듈 상태 · 회의 시작 blTick · 설정 읽기·저장 blSync 가 정함 · 처음엔 예전 표)
let cur = false;
export const barLive = () => cur;
export const barTable = () => (cur ? BL_LOW : BL_OLD);
export const barNeed = regime => { const T = barTable(); return regime === 'risk_off' ? T.risk_off : regime === 'neutral' ? T.neutral : T.risk_on; };
export function blSync(cfg, now = Date.now()) { try { cur = blOn(cfg, now); } catch { cur = false; } return cur; }
export const _setBl = v => { cur = !!v; };
// 기본 기준 → 분위기 (예전 표·낮춘 표 둘 다) · 모르는 값 null
export const regOfNb = nb => {
  for (const T of [BL_OLD, BL_LOW]) for (const g of ['risk_on', 'neutral', 'risk_off']) if (fin(nb) && Math.abs(nb - T[g]) < 1e-9) return g;
  return null;
};
// 점수판 줄 칸 (v175Team) · 거래 칸 (fillMeas)
export const blTeam = () => (cur ? { brl: 1 } : {});

// ↩ 비교: 실전 · 닫힘 · 회의 번호 · 유진 데스크·사냥 밖 (🧠 stf.js 와 같은 거래) · 바뀐 뒤 = 낮춘 기준으로 산 거래(brl:1)만
const tOpen = t => Date.parse(t?.opened || t?.at) || 0;
const meetT = t => t && t.mode === 'live' && fin(+t.pct) && !t.gone && Number.isInteger(t.mno) && !/^(desk|hunt)/.test(String(t.via || ''));
const stats = xs => { const n = xs.length, m = n ? xs.reduce((a, b) => a + b, 0) / n : null, v = n > 1 ? xs.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1) : null; return { n, mean: m == null ? null : r2(m), m, v }; };
export function blCompare(trades = [], at = 0, from = 0) {
  const T = (trades || []).filter(meetT);
  const B = T.filter(t => tOpen(t) < at).sort((a, b) => tOpen(a) - tOpen(b)).slice(-BL.base).map(t => +t.pct);
  const A = T.filter(t => t.brl === 1 && tOpen(t) >= at && tOpen(t) >= from).map(t => +t.pct);
  const a = stats(A), b = stats(B);
  let t = null;
  if (a.n >= 2) {
    const se = b.n >= 2 ? Math.sqrt(a.v / a.n + b.v / b.n) : Math.sqrt(a.v / a.n);
    const d = a.m - (b.n >= 2 ? b.m : 0);
    t = se > 0 ? r2(d / se) : d < 0 ? -Infinity : d > 0 ? Infinity : 0;
  }
  return { n: a.n, mean: a.mean, base: b.mean, bn: b.n, t };
}
export const blWorse = r => !!r && r.n >= BL.n && fin(r.mean) && r.mean < (r.bn >= 2 && fin(r.base) ? r.base : 0) && r.t != null && r.t < BL.t;

// 🔁 회의 시작마다: 바꾼 때 적기 · 쉼 끝나면 다시 낮춤 · 나빠지면 3일 예전 기준 · 그리고 이 회의의 기준표를 정함 → { say: [...] } | null
export function blTick(cfg, trades, now = Date.now()) {
  const m = blMode(cfg);
  if (m === 'off') { cur = false; return null; }
  let st = blState(), dirty = false; const say = [];
  if (!fin(st.at)) { st = { at: now, ph: 'on' }; dirty = true; }
  if (st.ph === 'rest' && !blRest(now, st)) {
    const end = fin(st.until) ? Math.min(st.until, now) : now;
    st = { at: st.at, ph: 'on', cut: end }; dirty = true;
    if (m === 'auto') say.push('📉 기준 점수 반만 내리기: 3일 쉼 끝 → 다시 0.75·1.25·1.75 (그 뒤 거래만 셈)');
  } else if (m === 'auto' && st.ph !== 'rest') {
    let T = []; try { T = typeof trades === 'function' ? trades() : trades || []; } catch { T = []; }
    const r = blCompare(T, st.at, Math.max(st.at, fin(st.cut) ? st.cut : 0));
    if (blWorse(r)) {
      const until = now + BL.offDays * 86400e3;
      st = { ...st, ph: 'rest', until, offAt: now, cut: now, n: r.n, mean: r.mean, base: r.base, bn: r.bn, t: r.t }; dirty = true;
      say.push(`↩ 📉 기준 점수 반만 내리기: 낮춘 기준으로 산 회의 거래 ${r.n}건 평균 ${pc(r.mean)} < 전 ${r.bn}건 평균 ${pc(r.bn >= 2 ? r.base : 0)} (t ${r.t}) → ${BL.offDays}일 예전 기준 1·1.5·2 (${md(until)} 뒤 다시)`);
    }
  }
  if (dirty) save(BL.st, st);
  cur = blOn(cfg, now, st);
  return say.length ? { say } : null;
}

// ☁️ 서버 → 폰 (숫자만): ph(1 쉼) · u(쉼 끝) · n · mean · base · t
export function blSlim(cfg, trades = [], now = Date.now(), st = blState()) {
  if (blMode(cfg) === 'off') return undefined;
  let r = { n: 0, mean: null, base: null, t: null }; try { if (fin(st.at)) r = blCompare(trades, st.at, Math.max(st.at, fin(st.cut) ? st.cut : 0)); } catch { /* 숫자만 */ }
  return { ...(blRest(now, st) ? { ph: 1, u: st.until } : {}), n: r.n, ...(fin(r.mean) ? { mean: r.mean } : {}), ...(fin(r.base) ? { base: r.base } : {}), ...(fin(r.t) ? { t: r.t } : {}) };
}
export const blIn = M => {
  if (!M || typeof M !== 'object') return null;
  const n2 = v => (fin(+v) && v !== null && v !== '' ? r2(+v) : null);
  return { ...(M.ph === 1 && fin(+M.u) ? { ph: 1, u: +M.u } : {}), n: Math.max(0, Math.round(+M.n || 0)), ...(n2(M.mean) != null ? { mean: n2(M.mean) } : {}), ...(n2(M.base) != null ? { base: n2(M.base) } : {}), ...(n2(M.t) != null ? { t: n2(M.t) } : {}) };
};
// 📋 한 줄
export function blLine(cfg, s, now = Date.now()) {
  const m = blMode(cfg);
  if (m === 'off') return '📉 기준 점수 반만 내리기: ⚙ 끔 (예전 기준 1·1.5·2)';
  const rest = m === 'auto' && s?.ph === 1 && fin(s.u) && s.u > now; // 'on' 은 쉬지 않음
  const head = rest ? `↩ 쉬는 중 ~${md(s.u)} (예전 기준 1·1.5·2)` : `✓ 기준 0.75·1.25·1.75 (반만 내림${m === 'on' ? ' · 되돌림 없음' : ''})`;
  return `📉 기준 점수 반만 내리기: ${head} · 🛑 브레이크·🎯 기대 수익 관문은 그대로 · 낮춘 기준으로 산 회의 거래 ${s?.n ?? 0}건${fin(s?.mean) ? ` 평균 ${pc(s.mean)}` : ''}${fin(s?.base) ? ` (전 40건 ${pc(s.base)})` : ''}`
    + (m === 'auto' ? ` · ${BL.n}건↑ 더 나쁘면(t < ${BL.t}) ${BL.offDays}일 예전 기준` : '');
}
export const blHtml = (cfg, s) => { try { return `<p class="note brl">${esc(blLine(cfg, s))}</p>`; } catch { return ''; } };
