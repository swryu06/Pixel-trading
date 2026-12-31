// ⚖ v228.x 직원 점수 영점 맞추기 (⚙ scoreCenter 'live' 기본 · 'off' · 대표님 결정 4)
//  왜 (📉 점수 진단): 모든 분석 직원의 원래 점수 평균이 − (영민 −0.92 · 민재 −0.70 · 민재(코드) −0.30 · 재윤 −0.46 · 헌재 −0.21 · 기찬 −0.11 · 하준 −0.09)
//   → 팀 합계 평균 +0.61 vs 기준 1.79 · 오늘 회의 34 → 승우 사자 0 (직원마다 늘 깎는 버릇이 합계를 끌어내림)
//  직원(AI·코드)마다 최근 3일 점수판에 넣은 점수의 평균(채점 끝남과 상관없이 · 그냥 점수 분포)을 빼고 ±2 로 자름 → 점수판 합계·계산 보기에만
//   · 직원 몫 = 무게 × 환산(원래 점수 − 그 직원 평균) (환산·무게·뉴스 깎기·몰림 한 번만은 예전 계산 그대로 · 넣는 점수만 바뀜)
//   · 기록(parts)·지시문·AI 글·해시는 그대로 (원래 점수) → 📐 학습·🎓 성적표·📏 환산표·🎯 기대 수익(EV)·🤝 바탕·합의 관문은 원래 점수로 그대로
//   · 직원마다 회의 줄 (시각 · 수 · 합) 최대 400개 · 3일 안 점수 30개↑ 일 때만 영점 (모자라면 그 직원은 그대로)
//   · 기준(⚙ 표 0.75·1.25·1.75 / 2·1.5·1 + 🛑 통과 구간 브레이크)은 합계 분포로 배우지 않음 (브레이크는 '기준을 넘은 후보의 실제 결과'로만 올림)
//     → 영점 맞춘 합계를 기준과 바로 비교해도 두 번 세지 않음 (기준을 다시 맞추지 않음) · 넘은 후보가 손해면 브레이크가 예전처럼 올림
//   · 그림자 셈: 회의마다 영점 없는 합계도 내서 '영점 덕분에 기준을 넘은 후보'(zcP) · 끔/쉼이면 '영점이면 넘었을 후보'(zcS) 기록만
//   · 산 거래 꼬리표 pos.ai.zc = 1 (영점 덕분에만 넘은 후보를 산 것) · 최근 10건(5건↑) 합 < 0 → 3일 쉼 (예전 합계) → 다시 실전 (그 뒤 거래만 셈)
//  카드: 📉 점수 진단 '⚖ 영점: 영민 −0.92→0 …' · 서버 → 폰 zc (숫자만 · 작게)
//  가벼운 모듈 · 엔진에는 simpass installSp 자리에서 붙음 · engine.js·broker.js·notify.js·exitx.js·labhr.js 안 바꿈
import { load, save } from './store.js';
import { restGuard } from './wfloor.js';

export const ZC = Object.freeze({ st: 'zcSt', winMs: 3 * 86400e3, ring: 400, minN: 30, max: 2, n: 10, minN2: 5, offMs: 3 * 86400e3, tickMs: 10 * 60e3, memoMs: 60e3, keys: 8 });
export const ZC_KEYS = Object.freeze(['TARO', 'TARO_CODE', 'DIANA', 'LEVI', 'NOVA', 'VIBE', 'TAPE']);
const fin = Number.isFinite;
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const sg = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(+v).toFixed(2)}`);
const obj0 = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const jTrades = () => { try { const t = load('journal', []); return Array.isArray(t) ? t : []; } catch { return []; } };

// ── ⚙ 모드 · 상태 ─────────────────────────────────────────────────────
export const zcMode = cfg => (cfg?.scoreCenter === 'off' ? 'off' : 'live');
export const zcState = () => { try { return obj0(load(ZC.st, null)); } catch { return {}; } };
const putZc = s => { try { save(ZC.st, s); } catch { /* 기록만 */ } return s; };
const resting = (st, now) => !!st?.rest && now < +st.rest.until;
export const zcPhase = (cfg, now = Date.now(), st = zcState()) => (zcMode(cfg) === 'off' ? 'off' : resting(st, now) ? 'rest' : 'live');
export const zcLive = (cfg, now = Date.now()) => zcPhase(cfg, now) === 'live';

// ── 직원마다 점수 분포 (회의 줄 [초, 수, 합] · 최대 400) ─────────────────────
// sums: { 직원: [수, 합] } → 회의 한 줄씩
export function zcRecord(sums, now = Date.now(), st0 = null) {
  const st = st0 || { ...zcState() }, R = st.r = obj0(st.r);
  let any = false;
  for (const [a, v] of Object.entries(obj0(sums))) {
    if (!ZC_KEYS.includes(a) || !Array.isArray(v)) continue;
    const n = Math.round(+v[0]), s = +v[1]; if (!(n > 0) || !fin(s)) continue;
    const L = Array.isArray(R[a]) ? R[a] : [];
    L.push([Math.floor(now / 1000), n, Math.round(s * 1000) / 1000]);
    const lo = Math.floor((now - ZC.winMs) / 1000) - 3600; R[a] = L.filter(x => +x[0] >= lo).slice(-ZC.ring); any = true; // 3일(+1시간) 지난 줄은 버림 · 최대 400
  }
  if (any && !st0) putZc(st); memo = null;
  return st;
}
let memo = null;
// 3일 안 평균: { 직원: { m, n } } (n < 30 이면 m 없음)
export function zcMeans(now = Date.now(), st = null) {
  if (!st && memo && now - memo.at < ZC.memoMs && memo.at <= now) return memo.v;
  const S = st || zcState(), lo = (now - ZC.winMs) / 1000, out = {};
  for (const a of ZC_KEYS) {
    const L = (Array.isArray(S.r?.[a]) ? S.r[a] : []).filter(x => Array.isArray(x) && +x[0] >= lo);
    const n = L.reduce((s, x) => s + (+x[1] || 0), 0), sum = L.reduce((s, x) => s + (+x[2] || 0), 0);
    if (n > 0) out[a] = { n, ...(n >= ZC.minN ? { m: Math.round(sum / n * 1000) / 1000 } : {}) };
  }
  if (!st) memo = { at: now, v: out };
  return out;
}
export const _zcReset = () => { memo = null; };
// 넣는 점수 (순수): 원래 − 평균 → ±2 로 자름 · 평균 없으면 그대로
export const zcCenter = (raw, m) => (fin(+raw) && fin(+m) ? Math.max(-ZC.max, Math.min(ZC.max, +raw - +m)) : raw);
// 회의 하나: live → 영점 · 아니면 원래 (alt: 그림자 셈 한 번 더 · 반대쪽)
export function zcFor(cfg, now = Date.now(), means = null) {
  const on = (() => { try { return zcLive(cfg, now); } catch { return false; } })(), M = (() => { try { return means || zcMeans(now); } catch { return {}; } })();
  return { on, M, f: (a, raw, alt = false) => ((on !== alt) ? zcCenter(raw, M[a]?.m) : raw) };
}
// 점수판 줄 표시 (wfMark 와 같은 방식) · 줄 칸 zcD = 영점 있는 직원 칸 합 − 없는 합
export function zcMark(board, needB, live) {
  const out = { up: [], sh: [] };
  for (const b of Array.isArray(board) ? board : []) {
    delete b.zcP; delete b.zcS;
    if (!b || b.ai0 || !fin(+b.zcD) || !fin(+b.total)) continue;
    const nd = +needB(b); if (!fin(nd)) continue;
    const on = +b.total, other = live ? on - b.zcD : on + b.zcD;
    const withZ = live ? on : other, noZ = live ? other : on;
    if (withZ >= nd && noZ < nd - 1e-9) { if (live) { b.zcP = 1; out.up.push(b.market); } else { b.zcS = 1; out.sh.push(b.market); } }
  }
  return out;
}
// 오늘 셈 (영점 덕분에 넘은 후보 · 그림자)
const kd = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
export function zcNote(mk, now = Date.now()) {
  if (!mk || !(mk.up.length || mk.sh.length)) return false;
  const st = { ...zcState() }, d = kd(now), D = obj0(st.d), x = obj0(D[d]);
  x.up = (+x.up || 0) + mk.up.length; x.sh = (+x.sh || 0) + mk.sh.length; D[d] = x;
  st.d = Object.fromEntries(Object.keys(D).sort().slice(-4).map(k => [k, D[k]]));
  putZc(st); return true;
}
// 회의 결과 꼬리표 (산다는 결론 · 영점 덕분에만 넘은 1등을 살 때)
export function zcRes(R, o = {}) {
  if (!R || R.decision !== 'BUY' || o.bh || !o.top?.zcP) return R;
  return { ...R, ai: { ...(R.ai || {}), zc: 1 } };
}

// 실전 영점 몫 zcT (= zcD · 실전일 때만): 🎯 기대 수익 관문(featOf)·🏅 점수 가산(sbTot)은 영점 없는 예전 합계로 배운 자 → 입력에서 zcT 를 뺌 (wkD 와 같은 방식 · 두 번 세지 않음)
//  점수판 기록 줄에도 zcT (v175Team · 회의마다 비움 · 후보 수만큼만) · 기준(need)·🛑 브레이크는 실제(영점) 합계 그대로
const team = new Map();
export function zcTeamMark(board, on, now = Date.now()) {
  team.clear();
  for (const b of Array.isArray(board) ? board : []) {
    if (!b?.market) continue;
    if (on && fin(+b.zcD) && Math.abs(+b.zcD) >= 0.01) { b.zcT = +b.zcD; team.set(b.market, { at: now, v: { zcT: b.zcT } }); } else delete b.zcT;
  }
}
export function zcTeam(market, now = Date.now()) { const x = team.get(market); return x && now - x.at <= 30 * 60e3 && now >= x.at - 60e3 ? x.v : {}; }
export const zcOld = b => (fin(+b?.zcT) ? +b.zcT : 0); // 합계에서 뺄 영점 몫

// ── ↩ 자동 쉼 ──────────────────────────────────────────────────────────
export const ZC_KO = '⚖ 점수 영점';
export function zcStep(cfg, { now = Date.now(), trades = jTrades() } = {}) {
  if (zcMode(cfg) === 'off') return [];
  const st = { ...zcState() }, s = restGuard(st, trades, { tag: 'zc', n: ZC.n, minN: ZC.minN2, offMs: ZC.offMs, ko: ZC_KO, now, mode: cfg?.mode || 'dry' });
  if (s.length) putZc(st);
  return s.map(t => (t.startsWith('↩') ? `${t} (예전 합계)` : t));
}
export function zcInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.zcInst) return;
  P.zcInst = 1;
  const o0 = P.v175Tick; if (typeof o0 !== 'function') return;
  P.v175Tick = function (...a) {
    const r = o0.apply(this, a);
    try { const now = Date.now(); if (now - (this.zcAt || 0) >= ZC.tickMs) { this.zcAt = now; for (const t of zcStep(this.cfg || {}, { now })) { try { this.ui?.say?.('ZEN', t); } catch { /* 말만 */ } } } } catch { /* 기록만 */ }
    return r;
  };
}

// ── 요약 (서버 → 폰 · 숫자만) · 📉 점수 진단 한 줄 ──────────────────────────
const PH = { off: 0, rest: 1, live: 2 };
export function zcSum(cfg = {}, now = Date.now(), o = {}) {
  try {
    const st = o.st || zcState(), M = zcMeans(now, o.st || null), T = Array.isArray(o.trades) ? o.trades : jTrades(), mode = cfg.mode || 'dry';
    const L = T.filter(t => t && !t.gone && t.ai?.zc && (t.mode || 'dry') === mode && fin(+t.pct) && (Date.parse(t.opened || t.at) || 0) >= (+st.from || 0)).slice(-ZC.n).map(t => +t.pct);
    const x = st.d?.[kd(now)] || {};
    return { p: PH[zcPhase(cfg, now, st)], m: ZC_KEYS.filter(a => fin(M[a]?.m)).map(a => [a, M[a].m]), u: +x.up || 0, s: +x.sh || 0, t: [L.length, L.length ? r2(L.reduce((a, b) => a + b, 0)) : null] };
  } catch { return null; }
}
export function zcIn(x) {
  if (!x || typeof x !== 'object') return null;
  const c = v => Math.max(0, Math.round(fin(+v) ? +v : 0)), nn = v => (v == null || !fin(+v) ? null : +v);
  const m = (Array.isArray(x.m) ? x.m : []).filter(r => Array.isArray(r) && ZC_KEYS.includes(r[0]) && fin(+r[1])).slice(0, ZC.keys).map(r => [r[0], Math.max(-9, Math.min(9, +r[1]))]);
  const t = Array.isArray(x.t) ? x.t : [];
  return { p: c(x.p) % 3, m, u: c(x.u), s: c(x.s), t: [c(t[0]), nn(t[1])] };
}
const PH_KO = ['⚙ 끔', '3일 쉼', '실전'];
// '⚖ 영점: 영민 −0.92→0 · 민재 −0.70→0 …' (원래 평균 → 영점 뒤 평균 0)
export function zcDiagLine(x, nameOf = k => k) {
  if (!x) return '';
  const xs = (x.m || []).slice().sort((a, b) => a[1] - b[1]);
  const head = `⚖ 영점 (${PH_KO[x.p ?? 2]})`;
  if (!xs.length) return `${head}: 3일 점수 ${ZC.minN}개↑ 쌓이면 직원마다 평균을 0 으로`;
  const body = xs.map(([a, m]) => `${nameOf(a)} ${sg(m)}→${x.p === 2 ? '0' : `${sg(m)} (안 씀)`}`).join(' · ');
  const tail = `${x.u ? ` · 오늘 영점 덕분에 기준 넘은 후보 ${x.u}` : ''}${x.p !== 2 && x.s ? ` · 영점이면 넘었을 후보 ${x.s}` : ''}${x.t?.[0] ? ` · 영점으로 산 거래 ${x.t[0]}건 합 ${sg(x.t[1])}%` : ''}`;
  return `${head}: ${body}${tail}`;
}
export const zcDiagHtml = (x, nameOf) => { const t = zcDiagLine(x, nameOf); return t ? `<p class="note">${esc(t)}</p>` : ''; };
