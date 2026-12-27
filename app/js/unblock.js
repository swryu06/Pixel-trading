// 🚪 v228.97 회의 막힘 풀기 (대표님: "몇 시간째 AI 회의를 못 열어" · 바로 실전 · 나빠지면 자동 되돌림 · 코드 · AI 0원)
//  왜: 약한 장에서는 거의 모든 코인의 코드 점수가 시장 따라 깎임 (1시간 추세·영민 분위기·이미 오른 정도의 BTC 몫·🧭 시장 배수)
//   → 💸 회의 전 점검(가장 나은 후보 best0 < 가장 낮은 기준 1점)에서 막혀 혼자 오르는 코인도 AI 회의까지 못 감
//  A 💸 회의 전 점검 완화: 💪 혼자 강한 코인(strong.js · 지금 강한 코인 목록과 같은 기준 · 급등·과열·1시간 평균보다 너무 위 빼고)만
//     닿는지 볼 때 이번 회의 후보 전체에 걸린 공통 하락분을 뺌: best0' = best0 − min(0, 후보 best0 가운데값) (최대 +0.6)
//     · 점수판 합계·매수 기준·리스크 팀·승우는 그대로 (닿는지 보는 데만) · AI 자리 수(5개)·AI 비용 상한 그대로
//     · 강한 코인이 이번 회의 후보에 있으면 AI 자리 최소 1~2개는 강한 순서(혼자 강한 점수)로 (자리 수는 그대로 · 맨 뒤 자리와 바꿈)
//     · 💪 강한 코인 후보 더하기(strong.js v175Wide → market.js · 최대 2개)도 이 스위치가 실전이면 켬 (💪 AI 자리 증명 없이)
//  B 약한 장 기준: 분위기가 위험 회피(기준 2점)일 때 💪 강한 코인만 보통 기준 1.5점 (🛑 브레이크 더하기·🏜 가뭄 낮춤·🎯 관문은 그대로)
//  C 회의 줄: 완화로 열리면 "💪 혼자 강한 코인 n개는 시장 하락분을 빼고 봐요 (+x점)" · 그래도 막히면 가장 나은 강한 코인과 뺀 뒤 점수
//  D ↩ 자동 되돌림 (🧠 stf.js · ⚖️ wgtkeep.js 와 같은 모양): 완화가 결과를 바꾼 회의(열린 회의 전부 · 또는 자리를 받은 강한 코인)의 회의 번호를 적어 둠
//     → 그 회의로 산 실전 닫힌 거래(ub) 20건↑ 평균이 같은 기간 다른 회의 거래 평균보다 낮거나 0 아래 · t < −1 → 3일 예전 방식 → 다시 켬 (그 뒤 거래만 셈)
//  ⚙ meetUnblock: 'auto'(기본 · 바로 실전 + 되돌림) · 'on'(되돌림 없음) · 'off'(예전 그대로)
import { load, save } from './store.js';
import { soSlim, soIn, soHtml } from './seatorg.js'; // 🛠 v228.106 AI 자리 출신 표 · 💪 더하기·🚪 자리 3일 기록만 (카드 글)

export const UB = Object.freeze({ st: 'ubSt', cap: 0.6, rsMin: 1.5, bad: Object.freeze(['sp', 'hot', 'far']), slots: 2, needStrong: 1.5, n: 20, t: -1, offDays: 3, mCap: 2000, teamMs: 30 * 60e3 });
const fin = Number.isFinite;
const r2 = x => Math.round(x * 100) / 100;
const pc = v => (fin(v) ? `${v > 0 ? '+' : ''}${r2(v)}%` : '—');
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const med = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };

// 켬은 값이 적혀 있을 때만 (기본값·옮기기 ubMigrate 가 'auto' 를 적음 · 칸이 없는 옛 설정 조각은 예전 길)
export const ubMode = cfg => (['auto', 'on'].includes(cfg?.meetUnblock) ? cfg.meetUnblock : 'off');
export const ubState = () => { try { const s = load(UB.st, {}); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
export const ubRest = (now = Date.now(), st = ubState()) => st?.ph === 'rest' && fin(st.until) && now < st.until;
export const ubLive = (cfg, now = Date.now(), st = ubState()) => { const m = ubMode(cfg); return m === 'on' || (m === 'auto' && !ubRest(now, st)); };

// 💪 혼자 강한 코인 (strong.js rsScan 의 ok = 지금 강한 코인 목록 · 점수 1.5↑ · 급등·과열·너무 위 빼고)
export const ubStrong = p => { const x = p?.sgr; return !!x && x.ok === 1 && !x.far && fin(+x.s) && +x.s >= UB.rsMin && !(Array.isArray(x.tg) ? x.tg : []).some(t => UB.bad.includes(t)); };

// A 순수: 회의 전 점검 rows ({ p, best0, code0, ... }) → 강한 줄만 best0 를 올림 (원래 값은 b0o · 올린 몫 ubA) · 결과 요약
//  old: 예전 규칙으로 회의가 열리나 (혼자 강해서 더한 후보 sgInj 는 빼고) · pass: 지금 열리나 (강한 코인은 더한 후보여도 셈)
export function ubRelief(rows = [], minNeed = 1, on = true) {
  const R = rows || [], v = R.map(r => +r.best0).filter(fin), m = med(v);
  const adj = fin(m) ? r2(Math.min(UB.cap, Math.max(0, -m))) : 0;
  const strong = on ? R.filter(r => ubStrong(r.p)) : [];
  const old = R.some(r => !r.p?.sgInj && (r.b0o ?? r.best0) >= minNeed);
  if (on && adj > 0) for (const r of strong) { if (r.b0o == null) r.b0o = r.best0; r.ubA = adj; r.best0 = r2(r.b0o + adj); }
  const pass = R.some(r => (!r.p?.sgInj || (on && ubStrong(r.p))) && r.best0 >= minNeed);
  const best = strong.length ? [...strong].sort((a, b) => b.best0 - a.best0)[0] : null;
  return { on: !!on, adj, med: fin(m) ? r2(m) : null, n: strong.length, old, pass, mattered: !!on && !old && pass, best };
}
// 예전 값으로 되돌린 줄 (예전 자리 비교용 · 원래 rows 는 그대로)
export const ubOldRows = rows => (rows || []).map(r => (r.b0o != null ? { ...r, best0: r.b0o } : r));

// A AI 자리: 강한 코인이 이번 회의 후보에 있으면 최소 slots 개는 강한 순서 (기준에 닿을 수 있는 강한 줄만 · 자리 수 그대로 · 맨 뒤 자리와 바꿈 · 🎯 부른 코인은 안 뺌)
//  sub: 지금 AI 자리 (원래 순서) · all: 후보 전부 (원래 순서) · rows: 회의 전 점검 줄 (없으면 그대로)
export function ubSeats(all = [], sub = [], rows = null, minNeed = 1, cap = 5) {
  if (!rows) return sub;
  const sr = rows.filter(r => ubStrong(r.p) && r.best0 >= minNeed).sort((a, b) => (+b.p.sgr.s) - (+a.p.sgr.s) || b.best0 - a.best0);
  const want = sr.slice(0, UB.slots).map(r => r.p);
  if (!want.length) return sub;
  let S = [...sub];
  const rk = new Map(rows.map(r => [r.p, r.best])), isS = p => want.includes(p);
  for (const p of want) {
    if (S.includes(p)) continue;
    if (S.length < cap) { S.push(p); continue; }
    const out = S.filter(q => !isS(q) && !q?.focus).sort((a, b) => (rk.get(a) ?? -Infinity) - (rk.get(b) ?? -Infinity))[0];
    if (!out) break;
    S = S.filter(q => q !== out); S.push(p);
  }
  const s = new Set(S);
  return all.filter(p => s.has(p));
}

// B 순수: 이 줄에 쓰는 기준 (위험 회피 2점 → 강한 코인은 보통 1.5점 · 🛑 더하기는 그대로 · 🏜 가뭄으로 이미 더 낮으면 그대로)
export const ubNeed = (need, regime, strong, bAdd = 0) => (strong && regime === 'risk_off' ? Math.min(need, +(UB.needStrong + (fin(bAdd) ? bAdd : 0)).toFixed(2)) : need);

// C 회의 줄
export function ubSayOpen(r) { return `💪 혼자 강한 코인 ${r.n}개는 시장 하락분을 빼고 봐요 (+${r.adj}점 · 후보 가운데값 ${r.med}점) → ${r.best?.p?.name || ''} ${r.best?.b0o ?? ''}→${r.best?.best0 ?? ''}점으로 기준에 닿아 AI 회의를 엽니다 (매수 기준·리스크 팀은 그대로)`; }
export function ubSayBlocked(r, minNeed) {
  if (!r?.on) return '';
  if (!r.n) return ' 💪 지금 혼자 강한 코인이 후보에 없어요.';
  return ` 💪 가장 나은 혼자 강한 코인 ${r.best.p?.name || ''}도 시장 하락분(+${r.adj}점)을 빼고 ${r.best.best0}점이라 기준(${minNeed}점)에 못 닿아요.`;
}

// D 회의 번호 기록 (engine v175Res 뒤 · strong.js 가 부름): snap.ubM = { all: 1 } (완화로 열린 회의) · { ms: [강한 코인] } (자리만 받음)
const team = new Map();
export function ubRecord(res, snap, now = Date.now()) {
  for (const p of snap?.picks || []) if (p?.market) team.delete(p.market); // 🔧 검사: 이번 회의 후보의 지난 표시는 지움 (30분 안 다음 회의 줄에 ub 가 잘못 붙지 않게)
  const M = snap?.ubM; if (!M) return false;
  const ms = Array.isArray(M.ms) ? M.ms.filter(m => typeof m === 'string').slice(0, 5) : [];
  if (!M.all && !ms.length) return false;
  for (const m of M.all ? (snap?.picks || []).map(p => p.market) : ms) team.set(m, { at: now, v: { ub: 1 } });
  const no = res?.mno;
  if (!Number.isInteger(no) || no <= 0) return false;
  const st = ubState(), L = Array.isArray(st.m) ? st.m.filter(x => Array.isArray(x) && Number.isInteger(x[0])) : [];
  if (L.some(x => x[0] === no)) return false;
  save(UB.st, { ...st, m: [...L, [no, M.all ? 0 : ms]].slice(-UB.mCap) });
  return true;
}
export function ubTeam(market, now = Date.now()) { const x = team.get(market); return x && now - x.at <= UB.teamMs ? x.v : {}; }
export const _resetUb = () => { team.clear(); };
// 거래에 ub 표시가 붙나 (회의 번호 + 코인)
export function ubTag(t, st = ubState()) {
  if (t?.ub === 1) return true;
  const L = Array.isArray(st?.m) ? st.m : [], x = L.find(y => y[0] === t?.mno);
  return !!x && (x[1] === 0 || (Array.isArray(x[1]) && x[1].includes(t?.market)));
}

// ↩ 되돌림 판정: 실전 · 닫힘 · 회의 거래 (stf.js 와 같은 거름) · from 뒤에 연 거래 · ub 대 같은 기간 다른 회의 거래
const tOpen = t => Date.parse(t?.opened || t?.at) || 0;
const meetT = t => t && t.mode === 'live' && fin(+t.pct) && !t.gone && Number.isInteger(t.mno) && !/^(desk|hunt)/.test(String(t.via || ''));
const stats = xs => { const n = xs.length, m = n ? xs.reduce((a, b) => a + b, 0) / n : null, v = n > 1 ? xs.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1) : null; return { n, m, v }; };
export function ubCompare(trades = [], from = 0, st = ubState()) {
  const T = (trades || []).filter(t => meetT(t) && tOpen(t) >= from);
  const A = stats(T.filter(t => ubTag(t, st)).map(t => +t.pct)), B = stats(T.filter(t => !ubTag(t, st)).map(t => +t.pct));
  const tt = (d, se) => (se > 0 ? r2(d / se) : d < 0 ? -Infinity : d > 0 ? Infinity : 0);
  let tw = null, t0 = null;
  if (A.n >= 2) {
    t0 = tt(A.m, Math.sqrt(A.v / A.n));
    tw = B.n >= 2 ? tt(A.m - B.m, Math.sqrt(A.v / A.n + B.v / B.n)) : t0;
  }
  return { n: A.n, mean: A.m == null ? null : r2(A.m), base: B.m == null ? null : r2(B.m), bn: B.n, t: tw, t0 };
}
// 더 나쁨: ub 20건↑ · (다른 회의 거래 평균보다 낮고 t < −1) 또는 (0 아래이고 0 대비 t < −1)
export const ubWorse = r => !!r && r.n >= UB.n && fin(r.mean) && (
  (r.bn >= 2 && fin(r.base) && r.mean < r.base && r.t != null && r.t < UB.t) || (r.mean < 0 && r.t0 != null && r.t0 < UB.t));
export function ubTick(cfg, trades, now = Date.now()) {
  const m = ubMode(cfg);
  if (m === 'off') return null;
  let st = ubState(), dirty = false; const say = [];
  if (!fin(st.at)) { st = { ...st, at: now, ph: 'on' }; dirty = true; say.push('🚪 회의 막힘 풀기를 켰어요: 약한 장에서 💪 혼자 강한 코인은 시장 하락분을 빼고 회의 전 점검을 봐요 (최대 +0.6점 · 매수 기준·리스크 팀 그대로) · 위험 회피 장에선 강한 코인만 기준 1.5점'); }
  if (st.ph === 'rest' && !ubRest(now, st)) {
    const end = fin(st.until) ? Math.min(st.until, now) : now;
    st = { at: st.at, ph: 'on', cut: end, ...(Array.isArray(st.m) ? { m: st.m } : {}) }; dirty = true;
    say.push('🚪 회의 막힘 풀기: 3일 쉼 끝 → 다시 켬 (그 뒤 거래만 셈)');
  } else if (m === 'auto' && st.ph !== 'rest') {
    let T = []; try { T = typeof trades === 'function' ? trades() : trades || []; } catch { T = []; }
    const r = ubCompare(T, Math.max(st.at, fin(st.cut) ? st.cut : 0), st);
    if (ubWorse(r)) {
      const until = now + UB.offDays * 86400e3;
      st = { ...st, ph: 'rest', until, offAt: now, cut: now, n: r.n, mean: r.mean, base: r.base, bn: r.bn, t: r.t }; dirty = true;
      say.push(`↩ 🚪 회의 막힘 풀기: 풀어서 산 회의 거래 ${r.n}건 평균 ${pc(r.mean)} < 다른 회의 거래 ${r.bn}건 평균 ${pc(r.base)} 또는 0 (t ${r.t}) → ${UB.offDays}일 예전 방식 (${md(until)} 뒤 다시)`);
    }
  }
  if (dirty) save(UB.st, st);
  return say.length ? { say } : null;
}

// ☁️ 서버 → 폰 (숫자만): ph(1 쉼) · u · n · mean · base · bn · t · k(기록된 회의 수)
export function ubSlim(cfg, trades = [], now = Date.now(), st = ubState()) {
  if (ubMode(cfg) === 'off') return undefined;
  let r = { n: 0, mean: null, base: null, bn: 0, t: null }; try { if (fin(st.at)) r = ubCompare(trades, Math.max(st.at, fin(st.cut) ? st.cut : 0), st); } catch { /* 숫자만 */ }
  let so; try { so = soSlim(cfg, now); } catch { so = undefined; }
  return { ...(ubRest(now, st) ? { ph: 1, u: st.until } : {}), n: r.n, ...(fin(r.mean) ? { mean: r.mean } : {}), ...(fin(r.base) ? { base: r.base } : {}), bn: r.bn || 0, ...(fin(r.t) ? { t: r.t } : {}), k: Array.isArray(st.m) ? st.m.length : 0, ...(so ? { so } : {}) };
}
export const ubIn = M => {
  if (!M || typeof M !== 'object') return null;
  const n2 = v => (fin(+v) && v !== null ? r2(+v) : null), i = v => Math.max(0, Math.round(+v || 0));
  const so = soIn(M.so);
  return { ...(M.ph === 1 && fin(+M.u) ? { ph: 1, u: +M.u } : {}), n: i(M.n), ...(n2(M.mean) != null ? { mean: n2(M.mean) } : {}), ...(n2(M.base) != null ? { base: n2(M.base) } : {}), bn: i(M.bn), ...(n2(M.t) != null ? { t: n2(M.t) } : {}), k: i(M.k), ...(so ? { so } : {}) };
};
export function ubLine(cfg, s) {
  const m = ubMode(cfg);
  if (m === 'off') return '🚪 회의 막힘 풀기: ⚙ 끔 (예전 회의 전 점검 그대로)';
  const rest = s?.ph === 1 && fin(s.u) && s.u > Date.now();
  const head = rest ? `↩ 쉬는 중 ~${md(s.u)} (예전 회의 전 점검)` : m === 'on' ? '✓ 켬 (되돌림 없음)' : '✓ 켬 (나빠지면 3일 되돌림)';
  return `🚪 회의 막힘 풀기: ${head} · 💪 혼자 강한 코인은 시장 하락분 빼고 회의 전 점검 (최대 +${UB.cap}) · 위험 회피 장 기준 2→1.5 (강한 코인만) · 풀어서 연 회의 ${s?.k ?? 0}번`
    + ` · 그 회의로 산 거래 ${s?.n ?? 0}건${fin(s?.mean) ? ` 평균 ${pc(s.mean)}` : ''}${fin(s?.base) ? ` (다른 회의 ${s.bn}건 ${pc(s.base)})` : ''} · ${UB.n}건↑ 더 나쁘면(t < ${UB.t}) ${UB.offDays}일 예전 방식`;
}
export const ubHtml = (cfg, s) => { try { return `<p class="note ub">${esc(ubLine(cfg, s))}</p>${ubMode(cfg) !== 'off' && s?.so ? soHtml(s.so) : ''}`; } catch { return ''; } }; // 🛠 v228.106 AI 자리 출신 표 · 기록만 글
