// 🎚 v196 확신도 (0~100) · 확신도 관문 (코드 · AI 0원)
//  확신도 = 있는 칸만으로 가중 평균 × 100 (없는 칸은 빼고 무게를 나눔 · 반올림)
//   📐 기대 수익 25 : (EV + 0.3) / 0.6        (−0.3% → 0 · 0 → 0.5 · +0.3% → 1 · 줄인 평균 · 믿을 만할 때만)
//   📐 승률 10      : (승률 − 35) / 30        (5분 90일 · 15분 1년 평균 · 35% → 0 · 65% → 1)
//   📐 자리 세기 10 : 세기 (0~1)
//   🤝 합의 15      : 분석 직원 k / 6
//   🔍 다인 10      : 0.5 + (찬성 P − 반대 C) / 4
//   🧑‍💼 승우 20    : (확신 − 50) / 40       (50 → 0 · 90 → 1)
//   📊 차트 방향 10 : (mtf + 3) / 6          (15분·1시간·4시간 합 −3~+3)
//  각 칸은 0~1 로 자름. 칸이 3개 미만이면 관문은 안 막음 (보여만 줌).
//  관문: 자동 매수(오토·스캘핑 자동)에서 새로 사는 것(회의 매수·대기 작전·➕ 추가·🐘 첫 매수·맛보기)만 · 확신도 < 문턱이면 안 삼 (결과 'lowconf')
//   매도·🐘 나눠 사기 2·3차·⚡ 빠른 돌파·🚩 선발대(회의 전 숫자가 없음)·🔍 구조 매수(증명된 길)는 안 봄 · 직접 결재(승인 버튼)는 확신도를 보여만 줌
//   ⏳ 대기 작전은 작전을 세운 회의의 칸(cf0)에 도착 때 칸(승우 재확인)을 바꿔 끼워 봄 (칸이 모자라 그냥 통과하지 않게)
//  문턱: 처음 = 💪 매수 강도 문턱 (신중 60 · 보통 50 · 공격 45) · 채점된 줄(산 거래 + 관문에 막힌 '샀다면' 👻 · 지금 모드 dry/live 것만) 40개↑ · 20개 늘 때마다 매수 강도 문턱 ±5 (5 단위) 중
//   하루 평균(그날 남는 줄 평균 %를 날짜마다 같은 무게로) 이 가장 큰 값 · 남는 줄 30%↑ · 날짜 5일↑ 일 때만 ·
//   지금 문턱보다 표준오차 1배 넘게 나을 때만 옮김 · 같으면 지금 문턱 → 낮은 쪽 · 45 밑으로 안 감 · 매수 강도를 바꾸면 처음부터 다시 셈
import { load, save, aceEraAt } from './store.js';
import { verdict, tuneCheck, rbBlocked } from './robust.js'; // 🧪 v207 운 거르기

const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const CG = Object.freeze({ thr0: 60, min: 50, max: 80, step: 5, every: 20, keepMin: 0.3, minRows: 40, minDays: 5, seK: 1, minParts: 3, key: 'confGate', ghost: 'cfGhost',
  w: Object.freeze({ ev: 25, win: 10, str: 10, cons: 15, dain: 10, ace: 20, mtf: 10, ac2: 20 }) });
export const CG_KO = Object.freeze({ ev: '📐 기대 수익', win: '📐 승률', str: '📐 자리 세기', cons: '🤝 합의', dain: '🔍 다인', ace: '🧑‍💼 승우 확신', mtf: '📊 차트 방향', ac2: '🧑‍💼 승우 확신' });
export const CG_MODES = ['on', 'off'];
export const cgOn = cfg => cfg?.confGate !== 'off';
// 관문은 칸이 3개↑일 때만 (승우 확신 하나만으로 막지 않음 · 칸이 적으면 보여만 줌)
export const cgReady = c => !!c && fin(c.v) && (c.parts?.length || 0) >= CG.minParts;

// 입력: { su: { ev, st:{w}, y:{w}, strength }, cnK, ip: { P, C }, ace, mtf } → { v, parts: [{ k, s, w }] } (칸이 하나도 없으면 v null)
export function confOf(x = {}) {
  const parts = [], put = (k, s) => { if (fin(s)) parts.push({ k, s: +clamp(s, 0, 1).toFixed(3), w: CG.w[k] }); };
  const su = x.su || null;
  if (su && fin(su.ev) && su.ev >= 0) put('ev', (su.ev + 0.3) / 0.6); // 🔓 v228.44 ④ 기대 < 0 은 앞 관문(📐 기대 문턱)에서 이미 봄 → 칸을 빼서 자리 없는 후보와 같게 (두 번 깎지 않음)
  const ws = [su?.st?.w, su?.y?.w].filter(fin); if (su?.id && ws.length) put('win', (ws.reduce((a, b) => a + b, 0) / ws.length - 35) / 30);
  if (su?.id && fin(su.strength)) put('str', su.strength);
  if (fin(x.cnK)) put('cons', x.cnK / 6);
  if (fin(x.ip?.P) && fin(x.ip?.C)) put('dain', 0.5 + (x.ip.P - x.ip.C) / 4);
  if (fin(x.ace)) put('ace', (x.ace - 50) / 40);
  if (fin(x.mtf)) put('mtf', (x.mtf + 3) / 6);
  const W = parts.reduce((t, p) => t + p.w, 0);
  return { v: W > 0 ? Math.round(parts.reduce((t, p) => t + p.w * p.s, 0) / W * 100) : null, parts };
}
// 🔧 v199 새 식 (그림자로 먼저): 앞 관문(📐 기대 문턱·승률·세기)에서 이미 본 칸은 빼고 겹쳐 세지 않음 · 승우 확신 (확신 − 40) / 40 (40 → 0 · 60 → 0.5 · 80 → 1)
//  칸: 🤝 합의 15 · 🔍 다인 10 · 🧑‍💼 승우 20 · 📊 차트 방향 10 · 칸 3개↑일 때만 관문
export const CG2_KEYS = Object.freeze(['cons', 'dain', 'ac2', 'mtf']);
export function confOf2(x = {}) {
  const parts = [], put = (k, s) => { if (fin(s)) parts.push({ k, s: +clamp(s, 0, 1).toFixed(3), w: CG.w[k] }); };
  if (fin(x.cnK)) put('cons', x.cnK / 6);
  if (fin(x.ip?.P) && fin(x.ip?.C)) put('dain', 0.5 + (x.ip.P - x.ip.C) / 4);
  if (fin(x.ace)) put('ac2', (x.ace - 40) / 40);
  if (fin(x.mtf)) put('mtf', (x.mtf + 3) / 6);
  const W = parts.reduce((t, p) => t + p.w, 0);
  return { v: W > 0 ? Math.round(parts.reduce((t, p) => t + p.w * p.s, 0) / W * 100) : null, parts };
}
// 대기 작전: 작전을 세운 회의 칸(cf0) 중 새 식에도 있는 칸(합의·다인·방향 · 같은 식)만 끼움
export const confMerge2 = (stored, live) => confMerge({ parts: (stored?.parts || []).filter(p => CG2_KEYS.includes(p?.k)) }, live);
// ── 🔧 v199 새 식 그림자 → 증명되면 자동으로 바꿈 (모드 dry/live 따로 · 한 번 바꾸면 그대로) ──
//  A = 예전 식은 막고 새 식은 통과시켰을 👻 (그림자 '샀다면' · 비용 뺀 %) · B = 예전 식으로 산 실제 거래 · C = B 중 새 식이면 막혔을 것
//  바꿈: A 30줄↑ · A 평균 > 0 이고 t(평균 ÷ 표준오차) ≥ 1.5 · B 10건↑이면 A 평균 ≥ B 평균 − A 표준오차 · C 10건↑이고 C 평균이 A 평균 + 표준오차보다 크면 안 바꿈 (좋은 거래를 막게 되므로)
//  🔧 v199 검토: 10분마다 다시 봐도 A 가 10줄 늘었을 때만 다시 판정 (한 번 운 좋게 0 넘은 걸로 안 바꿈)
//   바꾼 뒤: 새 식만 통과시켜 실제로 산 거래 20건↑ · 평균 + 표준오차 < 0 이면 예전 식으로 되돌림 (그 뒤 줄로만 다시 셈)
export const CG2 = Object.freeze({ key: 'confGate2', minA: 30, minB: 10, tMin: 1.5, every: 10, backN: 20, alpha: 0.05 });
// 🔧 v209 검사: 여러 번 다시 보는 판정(10줄마다)은 볼 때마다 문턱을 올림 (알파 나눠 쓰기: k번째에 α/(k(k+1)) · 다 합쳐도 잘못 바꿀 확률 ≤ 5%)
//  1번째 t ≥ 1.96 · 2번째 2.39 · 3번째 2.64 · 5번째 2.94 · 10번째 3.32 (되돌린 뒤엔 새 줄로 1번째부터)
const nCdf = z => { const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x), e = 1 - t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-x * x); return z >= 0 ? (1 + e) / 2 : (1 - e) / 2; };
export function cg2TNeed(look = 1, P = CG2) {
  const k = Math.max(1, Math.floor(look) || 1), a = P.alpha / (k * (k + 1));
  let lo = 0, hi = 10; for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (1 - nCdf(mid) > a) lo = mid; else hi = mid; }
  return Math.max(P.tMin, +hi.toFixed(2));
}
const ms = xs => { const n = xs.length; if (!n) return { n: 0, m: null, se: null }; const m = xs.reduce((s, x) => s + x, 0) / n, se = n >= 2 ? Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1) / n) : null; return { n, m: +m.toFixed(3), se: se == null ? null : +se.toFixed(3) }; };
const cfwOk = w => Array.isArray(w) && fin(w[0]) && fin(w[1]) && fin(w[2]);
const onlyNew = w => w[0] < w[2] && w[1] >= w[2];
const tAt = t => Date.parse(t.opened || t.at) || 0;
export function cg2Judge(trades = [], ghosts = [], mode = null, since = 0, look = 1) {
  const okM = m => !mode || (m || 'dry') === mode;
  const A = (ghosts || []).filter(g => okM(g.md) && cfwOk(g.cfw) && onlyNew(g.cfw) && !(g.at <= since)).map(g => (fin(g.pct) ? g.pct : g.sim)).filter(fin);
  const tB = (trades || []).filter(t => okM(t.mode) && t.mode !== 'hand' && !t.gone && fin(t.pct) && cfwOk(t.cfw) && t.cfw[0] >= t.cfw[2] && !(since && tAt(t) <= since));
  const a = ms(A), b = ms(tB.map(t => t.pct)), c = ms(tB.filter(t => t.cfw[1] < t.cfw[2]).map(t => t.pct)), seA = a.se ?? 0, tA = seA > 0 ? a.m / seA : a.m > 0 ? Infinity : 0;
  let ok = false, why = '', rb = null;
  const tNeed = cg2TNeed(look);
  if (a.n < CG2.minA) why = `새 식만 통과시킨 그림자 ${a.n}/${CG2.minA}줄`;
  else if (!(a.m > 0)) why = `새 식만 통과시킨 그림자 평균 ${a.m}% ≤ 0`;
  else if (tA < tNeed) why = `새 식만 통과 평균 +${a.m}%가 아직 운일 수 있음 (t ${tA.toFixed(1)} < ${tNeed} · ${look}번째 판정)`;
  else if (b.n >= CG2.minB && a.m < b.m - seA) why = `새 식만 통과 평균 ${a.m}%가 산 거래 ${b.m}%보다 못함`;
  else if (c.n >= CG2.minB && c.m > a.m + seA) why = `새 식이 막을 거래 평균 ${c.m}%가 더 좋음`;
  else if ((rb = verdict((ghosts || []).filter(g => okM(g.md) && cfwOk(g.cfw) && onlyNew(g.cfw) && !(g.at <= since)).map(g => ({ t: g.at, net: fin(g.pct) ? g.pct : g.sim })))).st === 'fail') why = `🧪 운일 수 있음 (${rb.why})`; // 🧪 v207 앞학습·뒤시험
  else { ok = true; why = `${rb?.st === 'ok' ? '🧪 ✓ · ' : ''}새 식만 통과 ${a.n}줄 평균 +${a.m}% (t ${Number.isFinite(tA) ? tA.toFixed(1) : '∞'})${b.n ? ` · 산 거래 ${b.n}건 ${b.m}%` : ''}`; }
  return { ok, why, a, b, c };
}
// 바꾼 뒤 실제 성적: 새 식만 통과시켜 산 거래 (바꾼 때 이후)
export function cg2Back(trades = [], mode = null, since = 0) {
  const okM = m => !mode || (m || 'dry') === mode;
  const r = ms((trades || []).filter(t => okM(t.mode) && t.mode !== 'hand' && !t.gone && fin(t.pct) && cfwOk(t.cfw) && onlyNew(t.cfw) && tAt(t) > since).map(t => t.pct));
  return { r, back: r.n >= CG2.backN && r.m + (r.se ?? 0) < 0 };
}
export const cg2All = () => { try { const s = load(CG2.key, null); return s && typeof s === 'object' ? s : {}; } catch { return {}; } };
export const cg2On = (mode = 'dry') => !!cg2All()[mode || 'dry']?.on && !rbBlocked(`cg2:${mode || 'dry'}`); // 🧪 v207 매일 다시 검사에 걸리면 예전 식
// 10분마다 (cgTick): 아직 예전 식이면 비교해 보고 증명되면 바꿈 · 바꾼 뒤엔 실제 성적이 나쁘면 되돌림 → { changed, on, why }
export function cg2Maybe(trades, ghosts, mode = 'dry', now = Date.now()) {
  if (mode === 'hand') return null;
  const all = cg2All(), cur = all[mode] || {};
  if (cur.on) {
    const k = cg2Back(trades, mode, cur.at || 0);
    if (!k.back) return { changed: false, on: true, why: cur.why || '' };
    const why = `새 식만 통과시켜 산 ${k.r.n}건 평균 ${k.r.m}% → 예전 식으로 되돌림`;
    save(CG2.key, { ...all, [mode]: { on: false, at: now, since: now, why, back: 1 } });
    return { changed: true, on: false, why };
  }
  const since = cur.since || 0, n = cg2Judge(trades, ghosts, mode, since).a.n;
  if (cur.a?.n >= CG2.minA && n < cur.a.n + CG2.every) return { changed: false, on: false, why: cur.why || '' }; // 10줄 늘 때만 다시 판정
  const looks = (cur.looks || 0) + (n >= CG2.minA ? 1 : 0); // 🔧 v209 검사: 진짜 판정한 횟수 (볼 때마다 문턱 올림)
  const j = cg2Judge(trades, ghosts, mode, since, Math.max(1, looks));
  save(CG2.key, { ...all, [mode]: { on: j.ok, at: now, why: j.why, a: j.a, b: j.b, c: j.c, ...(since ? { since } : {}), ...(looks ? { looks } : {}) } });
  return { changed: j.ok, on: j.ok, why: j.why };
}
export function cg2Line(mode = 'dry') {
  const s = cg2All()[mode || 'dry'];
  return s?.on ? `🎚 확신도 새 식 사용 중 (겹친 📐 칸 뺌 · 승우 40 기준 · ${s.why})` : `🎚 확신도 새 식 그림자 비교 중 (지금은 예전 식으로 판단${s?.why ? ` · ${s.why}` : ''})`;
}
// 이 후보 확신도 재료 (회의 점수판 줄 · 승우 · 다인 · 📐 자리)
export function confInput(res) {
  const b = res?.board?.find(x => x.market === res.market) || null, su = res?.pick?.su || null;
  return { su: su?.id ? su : null, cnK: fin(b?.cnK) ? b.cnK : fin(res?.cnK) ? res.cnK : null, ip: res?.ip || null, ace: res?.ace?.ks || (/^w(ait|break)$/.test(res?.via || '') && res?.pick?.ksg) ? null /* 👔 v228.251 코드 결재는 확신 숫자가 없음 → 이 칸을 빼고 나머지로 */ : fin(res?.ace?.confidence) ? res.ace.confidence : null, mtf: fin(b?.mtf) ? b.mtf : fin(res?.mtf) ? res.mtf : null };
}
// 🔧 v196 검사: 대기 작전은 작전을 세운 회의의 칸(cf0)을 남겨 둠 → 도착 때 새로 잰 칸(승우 재확인 등)으로 바꿔 끼워 다시 셈
export function confMerge(stored, live) {
  const m = new Map((stored?.parts || []).filter(p => p && CG.w[p.k] && fin(p.s)).map(p => [p.k, { k: p.k, s: p.s, w: CG.w[p.k] }]));
  for (const p of live?.parts || []) m.set(p.k, p);
  const parts = [...m.values()], W = parts.reduce((t, p) => t + p.w, 0);
  return { v: W > 0 ? Math.round(parts.reduce((t, p) => t + p.w * p.s, 0) / W * 100) : null, parts };
}
export const confSlim = c => (c && fin(c.v) ? { v: c.v, parts: c.parts.map(p => ({ k: p.k, s: p.s })) } : null);
export const confLine = c => (c?.parts?.length ? c.parts.map(p => `${CG_KO[p.k]} ${Math.round(p.s * 100)}×${p.w}`).join(' · ') : '');

// ── 문턱 ────────────────────────────────────────────────────────────────
export const cgState = () => { try { const s = load(CG.key, null); return s && typeof s === 'object' && fin(s.thr) ? s : { thr: CG.thr0, n: 0 }; } catch { return { thr: CG.thr0, n: 0 }; } };
// 🔧 v196 💪 매수 강도: 배운 문턱(n > 0)이 없으면 매수 강도 기본값(base) · 배운 값도 [lo, hi] 안에서만
export const cgThr = (st = cgState(), base = CG.thr0, lo = CG.min, hi = CG.max) => clamp(fin(st?.thr) && st.n > 0 ? st.thr : base, Math.min(lo, base), Math.max(hi, base));
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
// 채점된 줄: 산 거래(cfv · pct 실제) + 👻 막힌 것(cfv · pct 샀다면) → [{ at, cf, pct }]
//  🔧 v196 검사: mode 를 주면 그 모드(dry/live) 줄만 (기록 없는 것은 dry 로 봄)
//  🔧 v199 nf: 새 식으로 바꾼 뒤엔 새 식 값(cfw[1])이 있는 줄만
export function cgRows(trades = [], ghosts = [], mode = null, nf = false) {
  const okM = m => !mode || (m || 'dry') === mode, cfOf = x => (nf ? (Array.isArray(x.cfw) ? x.cfw[1] : null) : x.cfv);
  const a = (trades || []).filter(t => fin(cfOf(t)) && fin(t.pct) && !t.gone && t.mode !== 'hand' && okM(t.mode)).map(t => ({ at: Date.parse(t.opened || t.at), cf: cfOf(t), pct: t.pct }));
  const b = (ghosts || []).filter(g => okM(g.md)).map(g => ({ at: g.at, cf: cfOf(g), pct: fin(g.pct) ? g.pct : g.sim })).filter(r => fin(r.cf) && fin(r.pct)); // 👻 채점 값 sim (비용 뺀 %)
  return [...a, ...b].filter(r => fin(r.at)).sort((x, y) => x.at - y.at);
}
// 문턱마다 날짜 평균 → 가장 좋은 것 (남는 줄 30%↑ · 날짜 5일↑) · 표 { T: { keep, n, days, avg, se } }
//  🔧 v196 검사: 지금 문턱보다 날짜 평균이 표준오차(se) 1배 넘게 나을 때만 옮김 (운으로 50↔80 뛰지 않게)
//   (막힌 줄은 '샀다면' 채점이고 산 줄은 실제라 재는 방식이 달라 · 그래서 넉넉한 차이만 믿음)
//  💪 v196 매수 강도: 같은 방법을 📐 기대 문턱에도 씀 (tuneBy · 후보 값 목록 · 값 꺼내는 함수만 다름)
export function tuneBy(rows = [], cands = [], cur = cands[0], val = r => r.cf, o = CG) {
  const table = {}; let best = null;
  if (!cands.includes(cur)) cur = cands.reduce((a, b) => (Math.abs(b - cur) < Math.abs(a - cur) ? b : a), cands[0]);
  for (const T of cands) {
    const kept = rows.filter(r => val(r) >= T - 1e-9), days = {};
    for (const r of kept) (days[kstDay(r.at)] ||= []).push(r.pct);
    const ds = Object.values(days).map(xs => xs.reduce((s, x) => s + x, 0) / xs.length);
    const avg = ds.length ? ds.reduce((s, x) => s + x, 0) / ds.length : null, keep = rows.length ? kept.length / rows.length : 0;
    const se = ds.length >= 2 ? Math.sqrt(ds.reduce((s, x) => s + (x - avg) ** 2, 0) / (ds.length - 1) / ds.length) : null;
    table[T] = { n: kept.length, days: ds.length, keep: +keep.toFixed(3), avg: avg == null ? null : +avg.toFixed(3), se: se == null ? null : +se.toFixed(3) };
    if (avg == null || keep < o.keepMin || ds.length < o.minDays) continue;
    const better = !best || avg > best.avg + 1e-9 || (Math.abs(avg - best.avg) <= 1e-9 && (T === cur || (best.T !== cur && T < best.T)));
    if (better) best = { T, avg, se };
  }
  let thr = cur;
  if (best && best.T !== cur) {
    const c = table[cur], cAvg = c && c.keep >= o.keepMin && c.days >= o.minDays ? c.avg : null;
    if (fin(best.se) && (cAvg == null ? best.avg > o.seK * best.se : best.avg - cAvg > o.seK * best.se)) thr = best.T;
  }
  // 🧪 v207 문턱을 내리는(느슨하게 하는) 이동만 앞학습·뒤시험 · 이웃 칸(±1·2칸)에 걸리면 안 옮김 (표본 부족이면 예전 그대로)
  //  🔧 v207 검토: 올리는(조이는) 이동은 그대로 (지는 장 보호) · 시험은 앞 70% 로만 고른 문턱으로 뒤 30% 를 봄 (고른 자료로 시험 안 함)
  let rb = null; if (thr < cur && !o.noRb) { try { rb = tuneCheck(rows, cands, thr, table, val, { pick: xs => tuneBy(xs, cands, cur, val, { ...o, noRb: 1 }).best }); if (rb.st === 'fail') thr = cur; } catch { rb = null; } }
  return { thr, best: best ? best.T : null, table, n: rows.length, ...(rb ? { rb: { st: rb.st, why: rb.why, T: best?.T } } : {}) };
}
export function cgTune(rows = [], cur = CG.thr0, lo = CG.min, hi = CG.max) {
  const cands = []; for (let T = lo; T <= hi; T += CG.step) cands.push(T);
  return tuneBy(rows, cands, clamp(cur, lo, hi), r => r.cf, CG);
}
// 20줄 늘 때마다 다시 고름 (모두 40줄↑) → 바뀌면 { from, to, n } (아니면 null) · mode: 지금 모드 줄만
//  💪 v196 매수 강도: base = 매수 강도 확신도 문턱 · lo~hi = 그 ±5 (45 밑 안 감)
export function cgMaybe(trades, ghosts, now = Date.now(), mode = null, base = CG.thr0, lo = CG.min, hi = CG.max, nf = false) {
  if (mode === 'hand') return null;
  const era = aceEraAt(), st = cgState(), rows = cgRows(trades, ghosts, mode, nf).filter(r => !(era > 0) || r.at > era); // 🧠 v226.17 승우 모델 바뀐 뒤 줄로만 다시 고름 (그 전까지 지금 문턱 그대로)
  const n0 = rows.length < (st.n || 0) || (mode && st.mode && st.mode !== mode) || (fin(st.base) ? st.base : CG.thr0) !== base || (st.f || 1) !== (nf ? 2 : 1) ? 0 : (st.n || 0); // 🔧 v199 식이 바뀌면 다시 셈 // 🔧 v196 검사: 기록이 줄었거나 모드가 바뀌면 다시 셈 · 💪 매수 강도(base)가 바뀌어도
  if (rows.length < CG.minRows || rows.length - n0 < CG.every) return null;
  const from = cgThr(n0 ? st : {}, base, lo, hi), t = cgTune(rows, from, lo, hi);
  save(CG.key, { ...st, thr: t.thr, n: rows.length, at: now, table: t.table, base, rb: t.rb || null, f: nf ? 2 : 1, ...(mode ? { mode } : {}) });
  return { from, to: t.thr, n: rows.length, changed: t.thr !== from };
}
