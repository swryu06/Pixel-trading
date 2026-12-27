// 🛠 v228.106 그리드 손해 줄이기 (대표님 화면: 🔲 그리드 13건 승률 54% 평균 −0.14% · 3분 안 −0.3% 빠짐 31%)
//  왜: 📦 그리드는 '상자 아래 25%'면 바로 삼 → 떨어지는 중(1분·3분 내림)에도 사고 · 호가 차이 0.3%까지 허용 (−0.3% 빠짐 기준과 같음)
//  규칙 (코드 · AI 0원 · 새 요청 없음 · 이미 받는 1분 시세 polls + 그리드가 이미 읽는 호가): 아래 중 하나면 '안 삼(미룸)'
//   · 호가 차이 > 0.15% · 1분 −0.1% 아래 (떨어지는 중) · 3분 −0.3% 아래
//  ⚙ gridGuard: 'auto'(기본 · 그림자 → 증명 → 실전 → 나쁘면 3일 되돌림) · 'shadow'(기록만) · 'off'(예전 그대로 · 아무것도 안 적음)
//   · 그림자: 매매는 그대로 사고, 산 거래에 '미뤘을 것' 표시(gg 1 · 이유 ggr) → 진짜 그리드 결과로 증명
//   · 증명: 그림자 뒤 그리드 거래 20건↑ · 3일↑ · 미뤘을 것 6건↑·나머지 6건↑ · 미뤘을 것 평균 < 0 · 나머지 − 미뤘을 것 Welch t > 1.5 → 🧮 심판(refOk 'gg') → 실전
//   · 실전: 걸리면 이번 1분은 안 삼 (다음 1분에 다시 봄 = 미룸) · 산 거래에 ggl 1
//   · 되돌림: 실전 거래 20건↑ 평균이 그림자 때 그리드 전체 평균보다 낮고 Welch t < −1 → 3일 예전 방식 → 다시 그림자 (그 뒤 거래만 셈)
import { load, save } from './store.js';
import { refOk } from './labrf.js';

export const GG = Object.freeze({ key: 'gridGuardSt', sp: 0.15, m1: -0.1, m3: -0.3, minN: 20, minEach: 6, minDays: 3, t: 1.5, revN: 20, revT: -1, offDays: 3, stepMs: 10 * 60e3, noteMs: 10 * 60e3 });
export const GG_KO = Object.freeze({ sp: '호가 차이 넓음', f1: '1분 내림', f3: '3분 내림' });
const fin = Number.isFinite, DAY = 864e5;
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null), r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const pc = v => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%` : '—');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const stat = xs => { const n = xs.length, m = n ? xs.reduce((a, b) => a + b, 0) / n : null, v = n > 1 ? xs.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1) : null; return { n, m, v }; };
const welch = (A, B) => { if (A.n < 2 || B.n < 2) return null; const se = Math.sqrt((A.v || 0) / A.n + (B.v || 0) / B.n); return se > 0 ? r2((A.m - B.m) / se) : A.m > B.m ? Infinity : A.m < B.m ? -Infinity : 0; };

// 칸이 없는 옛 설정 조각 = 'off' (기본값·옮기기 ggMigrate 가 'auto' 를 적음)
export const ggMode = cfg => (['auto', 'shadow', 'off'].includes(cfg?.gridGuard) ? cfg.gridGuard : 'off');
export const ggState = () => { try { const s = load(GG.key, {}); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
const ggPut = st => { try { save(GG.key, st); } catch { /* 다음 번 */ } return st; };
export function ggPhase(now = Date.now(), st = ggState()) {
  if (st.ph === 'rest' && fin(st.until) && now < st.until) return 'rest';
  return st.ph === 'live' ? 'live' : 'shadow';
}

// ── 특징 (순수): polls [{ at, px{m} }] (1분 시세) · 지금 값 px · 호가 차이 sp → { sp, m1, m3 } (모르면 null)
export function ggFeat({ polls = [], m, px, sp, now = Date.now() } = {}) {
  const P = Array.isArray(polls) ? polls : [];
  const back = s => { for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; if (p && fin(p.at) && p.at <= now - s * 1e3 + 10e3) { const v = +p.px?.[m]; return v > 0 ? v : null; } } return null; };
  const ch = b => (b > 0 && px > 0 ? r3((px / b - 1) * 100) : null);
  return { sp: fin(+sp) ? r3(+sp) : null, m1: ch(back(60)), m3: ch(back(180)) };
}
// 걸린 이유들 (순수) · 모르는 값은 안 걸림 (예전처럼 삼)
export function ggSkip(f = {}) {
  const w = [];
  if (fin(f.sp) && f.sp > GG.sp) w.push('sp');
  if (fin(f.m1) && f.m1 < GG.m1) w.push('f1');
  if (fin(f.m3) && f.m3 < GG.m3) w.push('f3');
  return w;
}
// 그리드가 살 때 한 번: → null (꺼짐) | { live, skip[], f, meas }
export function ggCheck(cfg, o = {}, now = Date.now(), st = ggState()) {
  const md0 = ggMode(cfg); if (md0 === 'off') return null;
  const f = ggFeat({ ...o, now }), skip = ggSkip(f), live = md0 === 'auto' && ggPhase(now, st) === 'live';
  return { live, skip, f, meas: { gg: skip.length ? 1 : 0, ...(skip.length ? { ggr: skip.join(',') } : {}), ggf: [f.sp, f.m1, f.m3], ...(live ? { ggl: 1 } : {}) } };
}

// ── 증명 · 되돌림 (순수) · 그리드 거래 (지금 모드 · 닫힘 · 수동 정리 뺌)
const tOpen = t => Date.parse(t?.opened || t?.at) || 0;
const gT = (ts, since) => (ts || []).filter(t => t && t.via === 'grid' && !t.gone && fin(+t.pct) && tOpen(t) >= since);
export function ggProof(trades = [], since = 0) {
  const T = gT(trades, since).filter(t => t.gg === 0 || t.gg === 1).sort((a, b) => tOpen(a) - tOpen(b));
  const S = T.filter(t => t.gg === 1), K = T.filter(t => t.gg === 0), A = stat(K.map(t => +t.pct)), B = stat(S.map(t => +t.pct)), all = stat(T.map(t => +t.pct));
  const days = new Set(T.map(t => kstDay(tOpen(t)))).size, t = welch(A, B);
  const pass = T.length >= GG.minN && days >= GG.minDays && A.n >= GG.minEach && B.n >= GG.minEach && fin(B.m) && B.m < 0 && t != null && t > GG.t;
  return { n: T.length, days, kn: A.n, km: r3(A.m), sn: B.n, sm: r3(B.m), t, all: r3(all.m), av: all.v, pass, S };
}
export function ggRevert(trades = [], liveAt = 0, base = {}) {
  const L = gT(trades, liveAt).filter(t => t.ggl === 1), A = stat(L.map(t => +t.pct)), B = { n: +base.n || 0, m: +base.m, v: +base.v };
  const t = fin(B.m) && B.n >= 2 ? welch(A, B) : null;
  return { n: A.n, m: r3(A.m), base: fin(B.m) ? r3(B.m) : null, t, bad: A.n >= GG.revN && fin(A.m) && fin(B.m) && A.m < B.m && t != null && t < GG.revT };
}
// 한 걸음 (10분에 한 번 · 그리드 1분 확인 때): → { say } | null
export function ggStep(cfg, trades = [], now = Date.now(), o = {}) {
  const md0 = ggMode(cfg); if (md0 === 'off') return null;
  const st = ggState();
  if (!fin(st.since)) { ggPut({ ...st, ph: 'shadow', since: now }); return { say: '🛠 📦 그리드 지키기 연습 시작: 1분·3분 내림이나 호가 넓으면 미뤘을지 그리드 거래에 표시만 (매매 그대로)' }; }
  if (st.ph === 'rest') {
    if (fin(st.until) && now < st.until) return null;
    ggPut({ ph: 'shadow', since: fin(st.until) ? Math.min(st.until, now) : now, last: st.rev || null });
    return { say: '🛠 📦 그리드 지키기: 3일 쉼 끝 → 다시 연습 (그 뒤 거래만 셈)' };
  }
  if (md0 !== 'auto') return null;
  if (st.ph === 'live') {
    const R = ggRevert(trades, +st.liveAt || 0, st.base || {});
    if (!R.bad) return null;
    const until = now + GG.offDays * DAY;
    ggPut({ ph: 'rest', since: st.since, until, rev: { n: R.n, m: R.m, base: R.base, t: R.t, at: now } });
    return { say: `↩ 🛠 📦 그리드 지키기: 실전 그리드 ${R.n}건 평균 ${pc(R.m)} < 예전 ${pc(R.base)} (t ${R.t}) → ${GG.offDays}일 예전 방식 (${md(until)} 뒤 다시 연습)` };
  }
  const P = ggProof(trades, +st.since || 0);
  if (!P.pass) return null;
  const ok = (o.ref || refOk)('gg', () => ({ n: P.sn, t: P.t, df: P.n - 2, rows: P.S.map(t => ({ m: t.market, at: tOpen(t), v: -(+t.pct) })) }), { ko: '📦 그리드 지키기', now });
  if (!ok) return null;
  ggPut({ ph: 'live', since: st.since, liveAt: now, base: { n: P.n, m: P.all, v: P.av }, proof: { n: P.n, d: P.days, kn: P.kn, km: P.km, sn: P.sn, sm: P.sm, t: P.t } });
  return { say: `🛠 📦 그리드 지키기 증명 (${P.n}건 · ${P.days}일 · 미뤘을 것 ${P.sn}건 ${pc(P.sm)} vs 나머지 ${P.kn}건 ${pc(P.km)} · t ${P.t}) → 실전: 걸리면 그 1분은 안 삼` };
}

// ── ☁️ 서버 → 폰 · 📋 줄
export function ggSlim(cfg, trades = [], now = Date.now(), st = ggState()) {
  const md0 = ggMode(cfg); if (md0 === 'off') return undefined;
  const ph = ggPhase(now, st), P = ggProof(trades, +st.since || 0), R = ph === 'live' ? ggRevert(trades, +st.liveAt || 0, st.base || {}) : null;
  return { md: md0, ph, n: P.n, d: P.days, kn: P.kn, km: P.km, sn: P.sn, sm: P.sm, t: fin(P.t) ? P.t : null, ...(R ? { ln: R.n, lm: R.m, lb: R.base, lt: fin(R.t) ? R.t : null } : {}), ...(ph === 'rest' ? { u: +st.until } : {}), sk: Math.round(+st.sk?.[kstDay(now)] || 0) };
}
export function ggIn(x) {
  if (!x || typeof x !== 'object') return null;
  const nOr = v => (v != null && v !== '' && fin(+v) ? +v : null), i = v => Math.max(0, Math.round(+v || 0));
  return { md: ['auto', 'shadow'].includes(x.md) ? x.md : 'auto', ph: ['shadow', 'live', 'rest'].includes(x.ph) ? x.ph : 'shadow', n: i(x.n), d: i(x.d), kn: i(x.kn), km: nOr(x.km), sn: i(x.sn), sm: nOr(x.sm), t: nOr(x.t), ...(x.ln != null ? { ln: i(x.ln), lm: nOr(x.lm), lb: nOr(x.lb), lt: nOr(x.lt) } : {}), ...(fin(+x.u) ? { u: +x.u } : {}), sk: i(x.sk) };
}
export function ggLine(cfg, s) {
  const md0 = ggMode(cfg);
  if (md0 === 'off') return '🛠 📦 그리드 지키기: ⚙ 끔 (예전 그대로)';
  if (!s) return '🛠 📦 그리드 지키기: 값 기다리는 중';
  const rule = `호가 > ${GG.sp}% · 1분 < ${GG.m1}% · 3분 < ${GG.m3}% 면 미룸`;
  const head = s.ph === 'rest' ? `↩ 쉼 ~${fin(s.u) ? md(s.u) : '—'} (예전 방식)` : s.ph === 'live' ? `🟢 실전 (오늘 미룸 ${s.sk}번) · 실전 거래 ${s.ln ?? 0}/${GG.revN}건 ${pc(s.lm)} (예전 ${pc(s.lb)})` : md0 === 'shadow' ? '기록만 (⚙)' : `연습 ${s.n}/${GG.minN}건 · ${s.d}/${GG.minDays}일`;
  return `🛠 📦 그리드 지키기: ${head} · 미뤘을 것 ${s.sn}건 ${pc(s.sm)} vs 나머지 ${s.kn}건 ${pc(s.km)} · t ${s.t ?? '—'} (> ${GG.t}) · ${rule}`;
}
export const ggHtml = (cfg, s) => { try { return `<p class="note gg">${esc(ggLine(cfg, s))}</p>`; } catch { return ''; } };
// 오늘 미룬 수 (실전 · 카드용)
export function ggCount(now = Date.now()) { try { const st = ggState(), d = kstDay(now), sk = st.sk && typeof st.sk === 'object' ? st.sk : {}; ggPut({ ...st, sk: { [d]: (+sk[d] || 0) + 1 } }); } catch { /* 셈만 */ } }
