// 🤝 v182 합의 가점 (도현 ZEN · 코드 · AI 0원): 분석 직원 6명 중 5명↑ 이 산다고 하고 합의 기대(비용 뺌)가 + 이면 점수판 합계 +0.3
//  왜: 기준 바로 아래 (예: 1.97 vs 2) 인데 분석 직원 거의 모두가 산다고 한 후보 → 가점으로 기준을 넘겨 보통 회의 (토론·도현·다인·승우·리스크 팀 그대로)
//  조건 (cnbWould): 합의 k ≥ 5 · 합의 기대 > 0 · 배운 모델로 낸 합의만 (임시 값 raw 는 안 씀) · 합계 < 기준 ≤ 합계 + 0.3 · 🛑 브레이크가 걸린 날은 없음 (🌫 회색 구간과 같은 엄격한 쪽)
//   ⭐ 은 못 만듦 (기준 아래 후보만 · +0.3 이라 ⭐ 기준 +1.5 에 못 닿음)
//  그림자 (증명 전 · ⚙ 그림자): 합계는 그대로 · 점수판 줄에 cbn:1 (가점이면 새로 넘었을 줄) · 📏 계산 보기 '🤝 합의 가점 +0.3 (그림자)'
//  증명 (📋 v176 더 사게 하는 장치 · riskCrit(날짜, barCrit, 1) · 열린 동안은 연 때 K):
//   근거 = cbn 줄 (AI 직원이 본 TEAM 줄 · 닫힌 날짜 · 같은 코인 60분 안은 한 번) 의 날짜별 평균 xr (규칙대로 팔았으면 · 비용 뺌)
//   8일↑ · 묶음 20개↑ · 평균 > 0 · 날짜 t ≥ 기준 · 가점 줄 승률 ≥ 같은 날들 지금 기준 통과 줄 승률 · 새 날짜로 2번 연속
//  열리면 (⚙ 자동): 합계 +0.3 (점수판 기록 total·판정·gz 는 원래 합계 · cbA:1 · tB 가점 합계) · 처음 5일은 가점으로 산 것 크기 ×0.5 (찔끔 바닥도 ×0.5) → 평균 + 면 보통 · 아니면 닫음
//   20일 안 시험 기간(probFail)에 걸리면 닫음 · 증명이 풀려도 닫음 · 닫으면 그 뒤 날짜로만 다시 (cut)
//  한 길만: 🎯 관문 · 🏆 토너먼트 · 🌫 열린 회색 구간이 들인 후보엔 가점 안 씀 · ✖ ×1.5 · 대기 작전 없음
import { refOk, refDay } from './labrf.js'; // 🧮 v228.92 증명 심판 (보류면 닫힌 그대로 · 다음 날 다시)
import { load, save, storeIssue, isEvidenceTeam } from './store.js';
import { preds } from './journal.js';
import { clusterRows } from './numbers.js';
import { dayT, kstDay, dayAdd, barCrit, BAR } from './scorebar.js';
import { riskCrit, heldCrit, famK, probFail, FAM } from './famcrit.js';

const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const rnd = (v, d) => (+(+v).toFixed(d)) || 0;
const r2 = v => (v == null || !fin(v) ? null : rnd(v, 2)), r3 = v => (v == null || !fin(v) ? null : rnd(v, 3));
const dayStart = d => Date.parse(d + 'T00:00:00Z') - 9 * 3600e3;

// bonus: 가점 (한 곳에서만) · k: 산다 최소 수 (6명 중)
export const CNB = { bonus: 0.3, k: 5, minDays: BAR.minDays, minN: BAR.minN, looks: 2, stageDays: 5, stageX: 0.5, keep: 180, waitH: BAR.waitH, clusterMin: BAR.clusterMin, lo: BAR.lo, hi: BAR.hi, everyMin: 10, hist: 30 };
export const CNB_MODES = ['auto', 'shadow', 'off'];
export const cnbMode = cfg => (CNB_MODES.includes(cfg?.cnBonus) ? cfg.cnBonus : 'auto');
export const DAILY_KEY = 'cnbDaily', STATE_KEY = 'cnbState';
// 📋 더 사게 하는 장치: 자기 기준 = 📏 브레이크와 같은 barCrit · 칸 1 · 열린 동안은 연 때 K (held)
export const cnbCrit = (B, held = undefined) => (held === undefined ? riskCrit(B, barCrit, 1) : heldCrit(B, barCrit, 1, held));

// ── 판정 (순수) ──────────────────────────────────────────────────────────
// 합의가 강한가: 배운 모델로 낸 합의(raw 아님) · k ≥ 5 · 합의 기대 > 0
export const cnbStrong = c => !!c && !c.raw && fin(c.ev) && c.ev > 0 && fin(c.k) && c.k >= CNB.k;
// 가점이면 새로 기준을 넘는가: 합계 < 기준 ≤ 합계 + 가점 · 강한 합의 · 🛑 브레이크 없음
export const cnbWould = (total, need, c, brake = false) => !brake && cnbStrong(c) && fin(total) && fin(need) && total < need && total + CNB.bonus >= need - 1e-9;

// ── 하루 요약 (순수) ──────────────────────────────────────────────────────
const add4 = (c, y) => { c[0]++; c[1] = rnd(c[1] + y, 4); c[2] = rnd(c[2] + y * y, 4); if (y > 0) c[3]++; };
// 점수판 TEAM 줄 (AI 직원이 본 줄) → { t, d, m, y, pend, a(가점 줄), p(지금 기준 통과) } 시각 순 · lo 보다 오래된 줄은 안 풂
export function cnbRows(list = [], lo = -Infinity) {
  const out = [];
  for (const p of list || []) {
    if (!isEvidenceTeam(p) || p.expired || !fin(p.total)) continue;
    const t = Date.parse(p.at); if (!fin(t) || t < lo || typeof p.market !== 'string') continue;
    out.push({ t, d: kstDay(t), m: p.market, y: fin(p.xr) ? clamp(p.xr, CNB.lo, CNB.hi) : null, pend: p.xr === null, a: p.cbn === 1, p: p.cbn !== 1 && fin(p.need) && p.total >= p.need });
  }
  return out.sort((a, b) => a.t - b.t || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0));
}
// 그날 줄 → { a: 가점 줄 [n, Σ, Σ², 이김], b: 지금 기준 통과 줄 [...] } (같은 코인 60분 안은 한 번)
export function summarizeCnbDay(rows) {
  const R = (rows || []).filter(r => fin(r.y)); if (!R.length) return null;
  const cl = sel => { const c = [0, 0, 0, 0]; for (const r of clusterRows(R.filter(sel), CNB.clusterMin)) add4(c, r.y); return c; };
  return { a: cl(r => r.a), b: cl(r => r.p) };
}
const goodRec = x => x && typeof x.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.d) && x.r && typeof x.r === 'object';
// 닫힌 날 채우기 (순수 · 날짜 다시 안 읽음 · 채점 중이면 그날에서 멈춤): 처음엔 기록의 가장 오래된 날 건너뜀 (보관 정리로 잘렸을 수 있음)
export function rollCnb(list, days = [], last = null, now = Date.now(), { skipFirst = true } = {}) {
  const lo = typeof last === 'string' ? dayStart(dayAdd(last, 1)) : -Infinity;
  const rows = cnbRows(list, lo), today = kstDay(now), ks = [...new Set(rows.map(r => r.d))].sort();
  const out = (days || []).filter(goodRec).sort((a, b) => (a.d < b.d ? -1 : 1)).filter((x, i, a) => !i || a[i - 1].d !== x.d);
  let L = typeof last === 'string' ? last : null, stop = null;
  if (!L) {
    if (!ks.length) return { days: out, last: null, added: [], stop: null };
    L = skipFirst ? (ks[0] < today ? ks[0] : dayAdd(today, -1)) : dayAdd(ks[0], -1);
    if (out.length && out.at(-1).d > L) L = out.at(-1).d;
  }
  const added = [];
  for (const d of ks) {
    if (d <= L || d >= today) continue;
    const end = dayStart(d) + 86400e3, day = rows.filter(r => r.d === d);
    if (now < end || (day.some(r => r.pend) && now < end + CNB.waitH * 3600e3)) { stop = d; break; }
    const r = summarizeCnbDay(day);
    if (r) { out.push({ d, r }); added.push(d); }
    L = d;
  }
  if (!stop) { const y = dayAdd(today, -1); if (y > L) L = y; }
  return { days: out.slice(-CNB.keep), last: L, added, stop };
}

// ── 증명 (순수) ──────────────────────────────────────────────────────────
// 가점 줄의 날짜 평균 · t · 승률 vs 같은 날들의 지금 기준 통과 줄 승률
export function cnbProof(recs, from = null, held = undefined) {
  const R = (recs || []).filter(x => goodRec(x) && (!from || x.d > from)), ds = [];
  let n = 0, s = 0, w = 0, nb = 0, wb = 0;
  for (const x of R) {
    const a = x.r.a; if (!(Array.isArray(a) && a[0] > 0)) continue;
    ds.push(a[1] / a[0]); n += a[0]; s += a[1]; w += a[3] || 0;
    const b = x.r.b; if (Array.isArray(b) && b[0] > 0) { nb += b[0]; wb += b[3] || 0; }
  }
  const T = dayT(ds), crit = r2(cnbCrit(T.B, held)), win = n ? rnd(w / n * 100, 1) : null, winB = nb ? rnd(wb / nb * 100, 1) : null;
  const winOk = win != null && (winB == null || win >= winB), enough = T.B >= CNB.minDays && n >= CNB.minN;
  return { D: R.length, B: T.B, n, mean: r3(T.m), pm: n ? r3(s / n) : null, t: r2(T.t), crit, win, winB, nB: nb, winOk, enough, ok: enough && T.m > 0 && T.t != null && T.t >= crit && winOk };
}
// ⚙ 그림자에서 열린 것을 자동으로 바꾸면 그날부터 시험 기간 (×0.5 · 5일 다시)
export function cnbSync(s, mode, ld) {
  if (!s?.open) return false;
  if (mode === 'auto' && s.mode !== 'auto') { Object.assign(s, { mode: 'auto', full: false, ...(ld ? { from: ld } : {}) }); return true; }
  if (mode !== 'auto' && s.mode !== mode) { s.mode = mode; return true; }
  return false;
}
// 하루 한 번 (순수 · evgate evStep 과 같은 모양): 새 날짜 2번 연속 → 열림 · 닫으면 cut 뒤 날짜로만 다시 증명
export function cnbStep(s0, recs, now = Date.now(), mode = 'auto') {
  const s = { open: false, full: false, up: 0, seen: null, ...(s0 && typeof s0 === 'object' ? s0 : {}) }, ld = recs?.length ? recs.at(-1).d : null;
  if (!ld || (s.seen && ld <= s.seen)) return { s, change: null };
  s.seen = ld;
  cnbSync(s, mode, ld);
  const T = cnbProof(recs, s.cut || null, s.open ? (s.k ?? null) : undefined); // 📋 열린 동안은 연 때 K
  s.look = { day: kstDay(now), D: T.D, B: T.B, n: T.n, m: T.mean, t: T.t, crit: T.crit, win: T.win, winB: T.winB, ok: !!T.ok };
  let change = null;
  if (!s.open) {
    s.up = T.ok ? Math.min(CNB.looks, (s.up || 0) + 1) : 0;
    if (s.up >= CNB.looks && refOk('cnBonus', refDay(T), { ko: '🤝 합의 가점', now })) change = { kind: 'open', D: T.D, B: T.B, n: T.n, m: T.mean, t: T.t, crit: T.crit, win: T.win, winB: T.winB };
  } else {
    const after = (recs || []).filter(x => goodRec(x) && (!s.from || x.d > s.from) && Array.isArray(x.r.a) && x.r.a[0] > 0).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
    const A = cnbProof(after, null, s.k ?? null), W = cnbProof(after.slice(0, FAM.probMax), null, s.k ?? null); // 📋 v176 시험 기간 창: 연 뒤 처음 20일 · 가점 줄이 있던 날만 셈 (조용한 날·🛑 브레이크 날로 닫지 않게)
    s.look.aB = A.D; s.look.aM = A.mean; s.look.pB = W.D; s.look.pM = W.mean;
    if (!T.ok) change = { kind: 'close', why: 'proof', D: T.D, B: T.B, n: T.n, m: T.mean, t: T.t, crit: T.crit, win: T.win, winB: T.winB };
    else if (!s.full && A.D >= CNB.stageDays) change = A.mean != null && A.mean > 0 ? { kind: 'full', D: A.D, n: A.n, m: A.mean } : { kind: 'close', why: 'probation', D: A.D, n: A.n, m: A.mean };
    else if (s.full && probFail(W.D, W.mean)) change = { kind: 'close', why: 'probation', D: W.D, n: W.n, m: W.mean };
  }
  if (change?.kind === 'open') Object.assign(s, { open: true, full: false, up: 0, from: ld, at: now, mode, k: famK() }); // 📋 열 때 K 고정
  else if (change?.kind === 'close') Object.assign(s, { open: false, full: false, up: 0, from: ld, cut: ld, at: now, k: null });
  else if (change?.kind === 'full') s.full = true;
  return { s, change };
}
export const cnbSizeOf = s => (s?.open && !s.full ? CNB.stageX : 1);
const liveOpen = (mode, g) => mode === 'auto' && g?.open === true && g.mode === 'auto';

// ── 저장 · 틱 ────────────────────────────────────────────────────────────
export const cnbDaily = () => { try { const a = load(DAILY_KEY, []); return Array.isArray(a) ? a.filter(goodRec) : []; } catch { return []; } };
export const cnbState = () => { try { const s = load(STATE_KEY, null); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
// 엔진 틱 (10분마다): 하루 한 번 날짜 닫기 + 증명 → { added, changes } | null
export function cnbTick(cfg, now = Date.now(), { list = null } = {}) {
  const mode = cnbMode(cfg), st = cnbState(), today = kstDay(now);
  if (mode === 'off') { if (st.g?.open || st.g?.up) { st.g = st.g?.cut ? { cut: st.g.cut } : {}; save(STATE_KEY, st); } return null; } // ⚙ 끔 → 열림·증명 지움 (다시 켜면 새로 2번 · cut 은 남김)
  if (!list && (storeIssue.bad?.preds || storeIssue.bigHold)) return null; // 🛡 점수판 기록이 깨진 동안은 날짜를 안 닫음
  let changed = false, R = null;
  if (st.g?.open && cnbSync(st.g, mode, st.last || null)) changed = true;
  if (st.chk !== today || st.v !== 1) {
    R = rollCnb(list || preds(), cnbDaily(), st.last, now);
    if (R.added.length) save(DAILY_KEY, R.days);
    st.v = 1; st.last = R.last; changed = true;
  }
  const changes = [];
  if (R && !(R.last == null || R.last < dayAdd(today, -1))) {
    const { s, change } = cnbStep(st.g, R.days, now, mode);
    st.g = s;
    if (change) { changes.push({ ...change, mode }); st.hist = [{ at: now, day: today, ...change, mode }, ...(st.hist || [])].slice(0, CNB.hist); }
    st.chk = today;
  }
  if (changed) save(STATE_KEY, st);
  return { added: R?.added || [], changes };
}

// ── 회의 연결 ─────────────────────────────────────────────────────────────
// 회의 점수판에 가점 붙이기 (순수 · agents.js · 합의 cn·cnK·cnRaw 가 붙은 뒤 · 🎯·🏆 판정 뒤)
//  g: { mode, live } (엔진 ctx.cnBonus) · brake: 🛑 브레이크 걸림 · skip(b): 다른 길로 이미 들어온·보류될 후보 (🎯 'in' · 🏆 'in' · 🌫 열린 회색 · 🎯 기대 < 0 · 🏆 안 고름) → cbn 도 안 붙임
//  그림자: cbn 만 · 실전(live): cbT(원래 합계) · 합계 += 가점 · cbA → 실제로 가점 받은 후보 목록
export function cnbApply(board, need, g, { brake = false, skip = () => false } = {}) {
  const got = [];
  if (!g || g.mode === 'off' || brake) return got;
  for (const b of board || []) {
    if (!b || b.ai0 || b.pre) continue;
    const c = fin(b.cn) ? { ev: b.cn, k: b.cnK, raw: !!b.cnRaw } : null;
    if (!cnbWould(b.total, need, c)) continue;
    let sk = false; try { sk = !!skip(b); } catch { sk = true; }
    if (sk) continue; // 다른 길로 들어온·보류될 후보: 가점이 새로 들이는 후보가 아님 → 그림자 근거(cbn)에도 안 셈
    b.cbn = 1;
    if (!g.live) continue;
    b.cbT = b.total; b.total = +(b.total + CNB.bonus).toFixed(2); b.cbA = 1; got.push(b);
  }
  return got;
}

// ── 글 ───────────────────────────────────────────────────────────────────
const sgn = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(rnd(v, 2))}`);
const pc = v => (v == null || !fin(+v) ? '—' : `${sgn(v)}%`);
export function cnbText(c) {
  const sh = c.mode && c.mode !== 'auto' ? ' (그림자: 실제론 안 바뀜)' : '';
  if (c.kind === 'open') return `🤝 합의 가점 켬${sh}: 분석 직원 ${CNB.k}명↑이 산다고 한 기준 바로 아래 후보가 ${c.B}일간 묶음 ${c.n}개 평균 ${pc(c.m)} (t ${sgn(c.t)} ≥ ${c.crit} · 승률 ${c.win ?? '—'}% vs 지금 ${c.winB ?? '—'}%) → 합계 +${CNB.bonus}. 처음 ${CNB.stageDays}일은 크기 ×${CNB.stageX}`;
  if (c.kind === 'full') return `🤝 합의 가점 시험 기간 끝: 켠 뒤 ${c.D}일 평균 ${pc(c.m)} → 보통 크기`;
  return `🤝 합의 가점 끔${sh}: ${c.why === 'probation' ? `켠 뒤 ${c.D}일 평균 ${pc(c.m)} (+ 가 아님)` : `증명 풀림 (${c.B ?? '—'}일 · 평균 ${pc(c.m)} · t ${sgn(c.t)} / ${c.crit})`} → 가점 없이 (그 뒤 날짜로만 다시)`;
}
// 📏 계산 보기 한 줄
export function cnbCalc(r, market) {
  try {
    const b = (r?.board || []).find(x => x.market === market);
    if (!b?.cbn) return [];
    return [b.cbA ? `🤝 합의 가점 +${CNB.bonus} (원래 ${b.cbT}점 → 기준 넘음)` : `🤝 합의 가점 +${CNB.bonus} (그림자)`];
  } catch { return []; }
}

// ── 엔진 메서드 ──────────────────────────────────────────────────────────
export const methods = {
  cnbTick(now = Date.now()) {
    if (now - (this.cnbPolled || 0) < CNB.everyMin * 60e3) return null;
    this.cnbPolled = now;
    let r = null;
    try { r = cnbTick(this.cfg, now); } catch { return null; }
    for (const c of r?.changes || []) { const t = cnbText(c); if (c.mode === 'auto') this.ui.say('ZEN', t); else this.log(t, 'ZEN'); }
    return r;
  },
  // 회의 ctx.cnBonus: () → { mode, live, size } | null (⚙ 끔 → null = 예전 그대로 · 기록도 안 함)
  cnbFor() { return () => { try { const mode = cnbMode(this.cfg); if (mode === 'off') return null; const g = cnbState().g, live = liveOpen(mode, g); return { mode, live, size: live ? cnbSizeOf(g) : 1 }; } catch { return null; } }; },
  cnbLive() { try { return liveOpen(cnbMode(this.cfg), cnbState().g); } catch { return false; } }, // 🔧 v183 매수 직전: 🤝 가점으로 넘은 후보는 가점이 아직 실전일 때만
  cnbSizeX() { try { const g = cnbState().g; return liveOpen(cnbMode(this.cfg), g) ? cnbSizeOf(g) : 1; } catch { return 1; } },
};
