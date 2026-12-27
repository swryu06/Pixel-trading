// ⚖️ v228.92 직원 무게 합계 유지 + 최소 ×0.8 (대표님 결정 · 코드 · AI 0원)
//  왜: 📐 학습 공식·성적표·🎓 관문이 못 맞히는 직원 무게를 깎으면(예: 민재·헌재 ×1.45→×0.55 · 하준 ×0.50→×0.33) 점수판 합계 전체가 줄어
//   매수 기준(1·1.5·2점 + 🛑)은 그대로인데 기준에 닿는 코인이 줄었음 → 깎은 몫을 잘 맞히는 직원에게 옮김 (합계 크기는 그대로)
//  어디서: 회의(agents.js)가 점수판 합계를 낼 때 실제로 더하는 직원 칸만 (민재 또는 민재 코드 · 재윤 · 기찬 · 헌재 · 영민 · 하준(⚡ 체결을 읽은 회의만))
//   · 엔진이 넘긴 무게(ctx.weights: 성적표 → 🎓 관문 또는 📐 학습 · 📈 승격 · 🧠 민재 코드)는 그대로 두고 마지막에 한 번만 맞춤
//     (그래서 📐 학습·📏 환산·📈 승격 시험은 예전 무게(원래 공식)로 그대로 잼 · 맞춘 무게로 시험하면 자기 자신과 비교하게 됨)
//   · 차트 칸(Q)·시완 장면(KNN)·📐 자리(SETUP)·이미 오른 정도(FX)·🧭 시장 상황 배수는 직원 칸이 아니라 그대로
//   · AI 지시문에 넣는 성적표(ctx.weights)도 그대로 (지시문·캐시 안 바뀜)
//  맞추는 순서 (한 식으로 풂 · 늘 끝남):
//   ① 원래 무게 r (성적표 8건 미만이면 1 · 회의 W() 와 같음) ② 기준 합계 S0 = 직원 수 × 1 (모두 기본 무게일 때 합)
//   ③ 같은 배수 s 를 곱한 뒤 [×0.8, ×2] 로 자른 합 f(s) = Σ clip(s·r, 0.8, 2) 가 S0 가 되는 s 를 찾음
//      f 는 s 가 커지면 줄지 않으니(단조) 반 나누기 60번으로 정확히 찾음 = "바닥 올림 → 다시 나눔 → 또 자름" 을 끝까지 되풀이한 것과 같음
//   · 🎓 발언권 정지(⛔ 회의 묶음 t ≤ −2.5 · 무게 0)는 바닥 없이 0 그대로 (그 몫은 나머지에게) · 모두 0 이면 모두 1
//   · 바닥·천장 때문에 S0 를 못 맞추는 드문 경우(살아 있는 직원이 너무 적음)는 가장 가까운 값
//  ↩ 자동 되돌림 (⚙ wgtKeep 'auto' · 🧠 stf.js 와 같은 규칙): 바꾼 때(wgtSt.at) 뒤 실전 닫힌 회의 거래 20건↑ 평균이
//   바꾸기 전 40건 평균보다 낮고 t < −1 → 3일 예전 무게 방식 → 다시 켬 (그 뒤 거래만 셈) · 'on' 되돌림 없음 · 'off' 예전 그대로
//  ⏱ 같은 스위치로 직원 무게 학습 채점을 회의 뒤 30분(x30)으로 (scorelearn learnY)
//  🎯 관문: 관문 모델은 예전 합계로 배웠으니 회의가 그 회의의 예전 합계(합계 − wkD)를 넘김 (agents.js) · 점수판 줄에 wk·wkD 기록 → 다시 배울 때도 예전 합계로
//   🛑 브레이크·🌫 회색·🏜 가뭄·🤖 낮은 점수 컷·🤝 합의 가점·⭐ 점수대는 기록된 합계(새 크기)로 천천히 다시 배움 (8일·20묶음 · 바로 되조이지 않음 · 기준 자체는 안 바꿈)
//   🔮 다인 거절 예측(dprFeat)은 wkD 를 빼 예전 크기로 비교 (예전 기록과 같은 자)
//   wkD 는 직원 칸 합(score)만의 차이: 🔁 같은 몰림 빼기(bc.dup)·🧭 시장 배수 몫(rgBoard)의 무게 차이는 안 넣음 (보통 0 · 많아야 몰림 몫 + RG.dMax)
//  📐 학습 공식·🎓 관문이 이미 합계를 맞춘 무게라도 그 위에 다시 맞춤 (대표님 결정): 학습 0 → ×0.8 · 직원 칸 대 차트·장면·자리 칸 비율도 바뀜
//   = 시험한 공식과 실제 회의 공식이 조금 다름 (📋 줄에 원래→맞춘 표시 · ↩ 자동 되돌림이 실제 거래로 지킴)
import { load, save } from './store.js';
import { stfCompare } from './stf.js';

export const WK = Object.freeze({ floor: 0.8, cap: 2, n: 20, t: -1, offDays: 3, st: 'wgtSt', teamMs: 30 * 60e3 });
export const WK_AG = Object.freeze(['DIANA', 'NOVA', 'LEVI', 'VIBE']); // + 민재 칸(TARO 또는 TARO_CODE) + 하준(TAPE, 체결 읽은 회의만)
export const WK_KO = Object.freeze({ TARO: '민재', TARO_CODE: '민재', DIANA: '재윤', NOVA: '기찬', LEVI: '헌재', VIBE: '영민', TAPE: '하준' });
const fin = Number.isFinite;
const r2 = x => Math.round(x * 100) / 100;
const clip = (x, a, b) => Math.max(a, Math.min(b, x));
const pc = v => (fin(v) ? `${v > 0 ? '+' : ''}${r2(v)}%` : '—');
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ⚙ 'auto' (기본 · 실전 + 자동 되돌림) · 'on' (되돌림 없음) · 'off' (예전 그대로)
//  켬은 값이 적혀 있을 때만 (저장된 설정은 옮기기 wkMigrate · 기본값이 늘 'auto' 를 적음 → 대표님: 바로 실전 · 칸이 없는 옛 설정 조각은 예전 길)
export const wkMode = cfg => (['auto', 'on'].includes(cfg?.wgtKeep) ? cfg.wgtKeep : 'off');
export const wkState = () => { try { const s = load(WK.st, {}); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
export const wkRest = (now = Date.now(), st = wkState()) => st?.ph === 'rest' && fin(st.until) && now < st.until;
// 지금 새 방식(합계 유지 · 30분 채점)이 도나
export const wkLive = (cfg, now = Date.now(), st = wkState()) => { const m = wkMode(cfg); return m === 'on' || (m === 'auto' && !wkRest(now, st)); };

// 순수: raw {직원: 무게} → { w: {직원: 맞춘 무게}, s(배수), sum, S0 } · mute: 정지(0 그대로) · S0 기본 = 직원 수
export function keepSum(raw, { S0 = null, lo = WK.floor, hi = WK.cap, mute = [] } = {}) {
  const ks = Object.keys(raw || {}), M = new Set(mute), S = fin(S0) ? S0 : ks.length, live = ks.filter(k => !M.has(k));
  const r = Object.fromEntries(live.map(k => { const v = +raw[k]; return [k, fin(v) && v > 0 ? v : 0]; }));
  const w = Object.fromEntries(ks.map(k => [k, 0]));
  if (!live.length) return { w, s: 0, sum: 0, S0: S };
  const tot = live.reduce((t, k) => t + r[k], 0);
  if (!(tot > 0)) { for (const k of live) w[k] = r2(clip(S / live.length, lo, hi)); return { w, s: null, sum: r2(live.reduce((t, k) => t + w[k], 0)), S0: S }; } // 모두 0 → 고르게 (보통 1)
  const f = s => live.reduce((t, k) => t + clip(s * r[k], lo, hi), 0);
  const pos = live.filter(k => r[k] > 0).map(k => r[k]);
  let a = 0, b = hi / Math.min(...pos), s;
  if (f(b) <= S) s = b; else if (f(a) >= S) s = a;
  else { for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (f(m) < S) a = m; else b = m; } s = (a + b) / 2; }
  for (const k of live) w[k] = r2(clip(s * r[k], lo, hi));
  return { w, s: +s.toFixed(4), sum: r2(live.reduce((t, k) => t + w[k], 0)), S0: S };
}

// 회의용: 엔진이 넘긴 무게 W (ctx.weights) → 꺼짐·쉬는 중이면 null (회의는 예전 그대로) · 아니면 { 직원: { w(맞춘), wk0(원래) } }
//  taro: 점수판 차트 칸 이름 (TARO 또는 TARO_CODE) · tape: 하준 칸이 점수판에 있나
let last = null; // 마지막 회의의 직원별 원래→맞춘 (📋 줄 · 저장은 wkTick)
const team = new Map(); // 점수판 줄 기록용 (engine v175Team → wkTeam)
export function wkFix(W, cfg, { taro = 'TARO', tape = false } = {}, now = Date.now()) {
  team.clear();
  if (!wkLive(cfg, now)) return null;
  const ks = [taro, ...WK_AG, ...(tape ? ['TAPE'] : [])], raw = {}, mute = [];
  for (const k of ks) {
    const x = W?.[k], v = x?.n >= 8 && x.w !== null && x.w !== '' && fin(+x.w) ? +x.w : 1; // 회의 W() 와 같은 식
    raw[k] = Math.max(0, v);
    if (raw[k] === 0 && x?.rank?.status === 'mute') mute.push(k);
  }
  const r = keepSum(raw, { mute }), out = {};
  for (const k of ks) out[k] = { w: r.w[k], wk0: r2(raw[k]) };
  last = { at: now, w: ks.map(k => [k, r2(raw[k]), r.w[k]]) };
  return out;
}
export const wkLast = () => last;
// 점수판 줄마다 바뀐 몫 wkD = 새 합계 − 예전 합계 (sc(market, old) = 그 줄 직원 합 · 같은 회의 계산) → 🎯 관문 입력 · 기록
export function wkMark(board, sc, now = Date.now()) {
  team.clear();
  for (const b of board || []) {
    let d = 0; try { d = r2(sc(b.market, false) - sc(b.market, true)); } catch { d = 0; }
    if (!fin(d)) d = 0;
    if (Math.abs(d) >= 0.01) b.wkD = d; else delete b.wkD;
    team.set(b.market, { at: now, v: { wk: 1, ...(b.wkD ? { wkD: b.wkD } : {}) } });
  }
}
export function wkTeam(market, now = Date.now()) { const x = team.get(market); return x && now - x.at <= WK.teamMs ? x.v : {}; }
export const _resetWk = () => { team.clear(); last = null; };

// ↩ 점검 (회의마다 · 🧠 stfTick 옆): 바꾼 때 적기 · 마지막 무게 저장(작게) · 나빠지면 3일 예전 방식 · 끝나면 다시 켬 (그 뒤 거래만)
export const wkWorse = r => !!r && r.n >= WK.n && fin(r.mean) && r.mean < (r.bn >= 2 && fin(r.base) ? r.base : 0) && r.t != null && r.t < WK.t;
export function wkTick(cfg, trades, now = Date.now()) {
  const m = wkMode(cfg);
  if (m === 'off') return null;
  let st = wkState(), dirty = false; const say = [];
  if (!fin(st.at)) { st = { at: now, ph: 'on' }; dirty = true; say.push('⚖️ 직원 무게 합계 유지를 켰어요: 못 맞히는 직원 몫을 잘 맞히는 직원에게 옮겨 합계 크기는 그대로 (최소 ×0.8) · 스캘핑 채점은 30분'); }
  if (last && st.lw?.at !== last.at) { st = { ...st, lw: last }; dirty = true; }
  if (st.ph === 'rest' && !wkRest(now, st)) {
    const end = fin(st.until) ? Math.min(st.until, now) : now;
    st = { at: st.at, ph: 'on', cut: end, ...(st.lw ? { lw: st.lw } : {}) }; dirty = true;
    say.push('⚖️ 직원 무게 합계 유지: 3일 쉼 끝 → 다시 켬 (그 뒤 거래만 셈)');
  } else if (m === 'auto' && st.ph !== 'rest') {
    let T = []; try { T = typeof trades === 'function' ? trades() : trades || []; } catch { T = []; }
    const r = stfCompare(T, st.at, Math.max(st.at, fin(st.cut) ? st.cut : 0));
    if (wkWorse(r)) {
      const until = now + WK.offDays * 86400e3;
      st = { ...st, ph: 'rest', until, offAt: now, cut: now, n: r.n, mean: r.mean, base: r.base, bn: r.bn, t: r.t }; dirty = true;
      say.push(`↩ ⚖️ 직원 무게 합계 유지: 바꾼 뒤 회의 거래 ${r.n}건 평균 ${pc(r.mean)} < 전 ${r.bn}건 평균 ${pc(r.bn >= 2 ? r.base : 0)} (t ${r.t}) → ${WK.offDays}일 예전 무게 방식 (${md(until)} 뒤 다시)`);
    }
  }
  if (dirty) save(WK.st, st);
  return say.length ? { say } : null;
}

// 보유 시간 가운데 값 (실전·모의 닫힌 거래 최근 100건 holdMin) · 없으면 null
export function holdMed(trades = []) {
  const v = (trades || []).filter(t => t && !t.gone && fin(+t.holdMin)).slice(-100).map(t => +t.holdMin).sort((a, b) => a - b);
  return v.length ? Math.round(v[Math.floor(v.length / 2)]) : null;
}
// ☁️ 서버 → 폰 (숫자만 · 작게): ph(1 쉼) · u(쉼 끝) · n · mean · base · t · w [[칸, 원래, 맞춘]] · y(1 = 30분 채점) · nx(x30 짝 줄) · hm(보유 가운데 분)
export function wkSlim(cfg, trades = [], now = Date.now(), st = wkState(), extra = {}) {
  if (wkMode(cfg) === 'off') return undefined;
  let r = { n: 0, mean: null, base: null, t: null }; try { if (fin(st.at)) r = stfCompare(trades, st.at, Math.max(st.at, fin(st.cut) ? st.cut : 0)); } catch { /* 숫자만 */ }
  const lw = wkRest(now, st) ? [] : (last || st.lw)?.w || []; // 쉬는 중엔 안 씀 → 보여 주지 않음
  return { ...(wkRest(now, st) ? { ph: 1, u: st.until } : {}), n: r.n, ...(fin(r.mean) ? { mean: r.mean } : {}), ...(fin(r.base) ? { base: r.base } : {}), ...(fin(r.t) ? { t: r.t } : {}),
    w: lw.filter(x => WK_KO[x[0]]).slice(0, 7).map(x => [x[0], r2(+x[1]), r2(+x[2])]), ...(extra.y === 'x30' ? { y: 1 } : {}), ...(fin(extra.nx) ? { nx: extra.nx } : {}), ...(fin(extra.hm) ? { hm: extra.hm } : {}) };
}
export const wkIn = M => {
  if (!M || typeof M !== 'object') return null;
  const n2 = v => (fin(+v) ? r2(+v) : null);
  const w = (Array.isArray(M.w) ? M.w : []).filter(x => Array.isArray(x) && WK_KO[x[0]] && fin(+x[1]) && fin(+x[2])).slice(0, 7).map(x => [x[0], clip(+x[1], 0, 5), clip(+x[2], 0, 5)]);
  return { ...(M.ph === 1 && fin(+M.u) ? { ph: 1, u: +M.u } : {}), n: Math.max(0, Math.round(+M.n || 0)), ...(n2(M.mean) != null ? { mean: n2(M.mean) } : {}), ...(n2(M.base) != null ? { base: n2(M.base) } : {}), ...(n2(M.t) != null ? { t: n2(M.t) } : {}),
    w, ...(M.y === 1 ? { y: 1 } : {}), ...(fin(+M.nx) ? { nx: Math.max(0, Math.round(+M.nx)) } : {}), ...(fin(+M.hm) ? { hm: Math.max(0, Math.round(+M.hm)) } : {}) };
};
// 📋 한 줄: 상태 · 직원별 원래→맞춘 · 합계 · 채점 시간 · 바꾼 뒤 회의 거래
export function wkLine(cfg, s) {
  const m = wkMode(cfg);
  if (m === 'off') return '⚖️ 직원 무게 합계 유지: ⚙ 끔 (예전 무게 방식 · 1시간 채점)';
  const rest = s?.ph === 1 && fin(s.u) && s.u > Date.now();
  const ws = (s?.w || []).map(x => `${WK_KO[x[0]]} ×${x[1]}→×${x[2]}`), b = (s?.w || []).reduce((t, x) => t + x[1], 0), a = (s?.w || []).reduce((t, x) => t + x[2], 0);
  const head = rest ? `↩ 쉬는 중 ~${md(s.u)} (예전 무게 방식)` : m === 'on' ? '✓ 켬 (되돌림 없음)' : '✓ 켬 (나빠지면 3일 되돌림)';
  const sc = s?.y === 1 ? `채점 30분 (짝 ${s.nx ?? '—'}줄)` : `채점 1시간 규칙 (30분 짝 ${s?.nx ?? 0}/120줄 모으는 중)`;
  return `⚖️ 직원 무게 합계 유지: ${head}${ws.length ? ` · ${ws.join(' · ')} · 합계 ${r2(b)}→${r2(a)}` : rest ? '' : ' · 회의 전'} · 최소 ×${WK.floor} · ${sc}${fin(s?.hm) ? ` · 보유 가운데 ${s.hm}분` : ''}`
    + ` · 바꾼 뒤 회의 거래 ${s?.n ?? 0}건${fin(s?.mean) ? ` 평균 ${pc(s.mean)}` : ''}${fin(s?.base) ? ` (전 40건 ${pc(s.base)})` : ''} · ${WK.n}건↑ 더 나쁘면(t < ${WK.t}) ${WK.offDays}일 예전 방식`;
}
export const wkHtml = (cfg, s) => { try { return `<p class="note wk">${esc(wkLine(cfg, s))}</p>`; } catch { return ''; } };
