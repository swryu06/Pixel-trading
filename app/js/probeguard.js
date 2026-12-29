// 🧪 v228.181 맛보기 따로 성적표 · 나쁘면 그림자 (코드 · AI 0원 · ⚙ probeGuard 'auto' 기본 | 'off')
//  왜: 🧾 채원 성적 분석에 🧪 맛보기(확신이 기준보다 조금 낮아 ×0.5 로 사는 것) 30일 29건 −3,189원 t −0.54
//  성적표: 이 모드의 맛보기 거래(일지 probe 표시) 최근 30번 · 손익 합(원) · t(% 기준, 채원과 같은 셈)
//  실전 → 그림자: 최근 30번(15번↑) 합 < 0 이고 t < −0.5 → 맛보기 매수는 실전 주문 안 함
//   · journal.entryOff('probe') 고리 하나로: 엔진 propose 의 맛보기 쉬기 · 회의 buyBar(맛보기 폭을 관망으로) 가 같은 판정을 씀
//   · 막힌 순간마다 👻 유령(kind entry · type probe)을 남겨 기존 유령 채점(1시간 뒤 1분봉 · 비용 뺌)으로 계속 공부 (맛보기 크기·폭 튜닝은 그대로)
//  그림자 → 실전: 그림자 동안 채점된 유령 최근 30번(10번↑) % 합 > 0 → 다시 실전 (그 뒤 거래로만 새로 셈)
//  바뀔 때만 🎯 유진 채팅 한 줄 · 📋 장치 현황판 한 줄 · 저장 probeGuardSt (백업에 들어감)
//  🔧 v228.179 길마다 사다리(sellfix.js ldEval)와 같은 모양 (최근 30 · 합 · t · 연습 합 > 0 이면 다시) — 그 길은 via 별 · 이건 맛보기 표시(probe) 별이라 서로 안 겹침
import { load, save } from './store.js';
import { ghosts } from './autopsy.js';
import * as J from './journal.js';

export const PG = Object.freeze({ key: 'probeGuardSt', w: 30, minN: 15, badT: -0.5, shMin: 10, tickMs: 60e3 });
const fin = Number.isFinite;
export const pgMode = cfg => (cfg?.probeGuard === 'off' ? 'off' : 'auto');
const mdOf = cfg => (cfg?.mode === 'live' ? 'live' : cfg?.mode === 'hand' ? 'hand' : 'dry');
// t: 평균 ÷ (표준편차/√n) · 다 같으면 부호대로 ±9 (sellfix tStat 와 같음)
export function pgT(xs) {
  const a = xs.filter(fin), n = a.length; if (!n) return 0;
  const m = a.reduce((x, y) => x + y, 0) / n, sd = n > 1 ? Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / (n - 1)) : 0;
  return sd > 0 ? +(m / (sd / Math.sqrt(n))).toFixed(2) : m > 0 ? 9 : m < 0 ? -9 : 0;
}
export function pgLoad() {
  try { const v = load(PG.key, null); if (v && typeof v === 'object') return { sh: +v.sh || 0, pr: +v.pr || 0, md: typeof v.md === 'string' ? v.md : '', at: +v.at || 0 }; } catch { /* 새로 */ }
  return { sh: 0, pr: 0, md: '', at: 0 };
}
const pgSave = v => { try { save(PG.key, v); } catch { /* 기록만 */ } return v; };
// 성적표 (순수): 맛보기 거래 최근 30번 (다시 실전 된 뒤 것만)
export function pgRec(trades, md, from = 0) {
  const a = (Array.isArray(trades) ? trades : []).filter(t => t && t.probe && !t.gone && (t.mode || 'dry') === md && fin(+t.pct) && !(Date.parse(t.at) <= from)).slice(-PG.w);
  const pct = a.map(t => +t.pct), net = Math.round(a.reduce((s, t) => s + (+t.pnl || 0), 0)), cost = a.length ? a.reduce((s, t) => s + (+t.cost || +t.krw || 0), 0) / a.length : 0;
  return { n: a.length, net, t: pgT(pct), cost };
}
// 그림자 동안 막힌 맛보기 유령 (채점된 것 · 최근 30번)
export function pgShadow(gs, md, from) {
  const xs = (Array.isArray(gs) ? gs : []).filter(g => g && g.kind === 'entry' && g.type === 'probe' && g.mode === md && +g.at >= from && fin(g.pct)).slice(-PG.w).map(g => +g.pct);
  return { n: xs.length, sum: +xs.reduce((s, x) => s + x, 0).toFixed(2) };
}
const won = n => `${n >= 0 ? '+' : '−'}${Math.abs(Math.round(+n || 0)).toLocaleString('ko-KR')}원`;
// 판정 (상태를 바꾸면 저장 · 말할 것 돌려줌) → { sh, say, rec, shd }
export function pgEval(cfg, now = Date.now(), { trades = J.trades(), gs = null } = {}) {
  const md = mdOf(cfg);
  if (pgMode(cfg) === 'off' || md === 'hand') return { sh: false, say: '', off: 1 };
  let v = pgLoad(), say = '';
  if (v.md && v.md !== md) v = { sh: 0, pr: 0, md, at: now }; // 모드를 바꾸면 그 모드 기록으로 새로
  v.md = md;
  if (v.sh) {
    const shd = pgShadow(gs || ghosts(), md, v.sh);
    if (shd.n >= PG.shMin && shd.sum > 0) {
      v = { sh: 0, pr: now, md, at: now }; pgSave(v);
      say = `🎯 유진: 🧪 맛보기 그림자 연습 최근 ${shd.n}번 합 +${shd.sum}% → 다시 실전 (×0.5 맛보기 매수 다시 함 · 이제부터 거래로 새로 셈)`;
      return { sh: false, say, shd };
    }
    return { sh: true, say: '', shd, v };
  }
  const rec = pgRec(trades, md, v.pr);
  if (rec.n >= PG.minN && rec.net < 0 && rec.t < PG.badT) {
    v = { sh: now, pr: v.pr, md, at: now, net: rec.net, t: rec.t, n: rec.n }; pgSave(v);
    say = `🎯 유진: 🧪 맛보기 최근 ${rec.n}번 ${won(rec.net)} (t ${rec.t}) → 그림자로 (실전 주문 안 함 · 막힌 매수는 👻 기록으로 계속 공부 · 연습 최근 합 > 0 이면 다시 실전)`;
    return { sh: true, say, rec };
  }
  if (!v.at) { v.at = now; pgSave(v); }
  return { sh: false, say: '', rec };
}
// 바뀔 때 말할 곳 (main.js 가 엔진 ui.say 를 붙임)
let sayFn = null;
export const pgSay = f => { sayFn = typeof f === 'function' ? f : null; };
// journal.entryOff('probe') 고리: 그림자면 { why } (엔진이 '🧪 맛보기 매수는 {why}라 쉬는 중' 으로 말하고 안 삼)
export function pgHook(cfg, now = Date.now()) {
  const r = pgEval(cfg, now);
  if (r.say && sayFn) { try { sayFn(r.say); } catch { /* 말만 */ } }
  return r.sh ? { why: '🎯 그림자 연습 중(최근 성적 손해)', pg: 1 } : null;
}
J.setProbeHook(pgHook);
// 1분마다 (매수가 없어도 다시 실전으로 돌아가는지 봄 · 말은 바뀔 때만)
export function pgInstall(eng, { on = () => true, every = PG.tickMs, setI = setInterval } = {}) {
  if (!eng || eng.__pgOn) return false;
  eng.__pgOn = true;
  pgSay(t => eng.ui?.say?.('DESK', t));
  setI(() => { try { if (on() && !eng.roOn) pgHook(eng.cfg || {}); } catch { /* 다음 분 */ } }, every);
  return true;
}
// 📋 한 줄
export function pgLine(cfg, now = Date.now(), { trades = J.trades(), gs = null } = {}) {
  if (pgMode(cfg) === 'off') return '🧪 맛보기 성적표: ⚙ 끔 (예전처럼 맛보기 매수)';
  const md = mdOf(cfg), v = pgLoad();
  if (md === 'hand') return '🧪 맛보기 성적표: ✋ 직접 주문 모드라 쉼';
  if (v.sh && v.md === md) { const s = pgShadow(gs || ghosts(), md, v.sh); return `🧪 맛보기: 👻 그림자 (실전 주문 안 함) · 연습 ${s.n}번 합 ${s.sum >= 0 ? '+' : ''}${s.sum}% · ${PG.shMin}번↑ 합 > 0 이면 다시 실전`; }
  const r = pgRec(trades, md, v.md === md ? v.pr : 0);
  return `🧪 맛보기: ✅ 실전 · 최근 ${r.n}번 ${r.n ? won(r.net) : '—'}${r.n ? ` · t ${r.t}` : ''} · ${PG.minN}번↑ 합 < 0 · t < ${PG.badT} 이면 그림자`;
}
