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
import { load, save } from './store.js';

const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const CG = Object.freeze({ thr0: 60, min: 50, max: 80, step: 5, every: 20, keepMin: 0.3, minRows: 40, minDays: 5, seK: 1, minParts: 3, key: 'confGate', ghost: 'cfGhost',
  w: Object.freeze({ ev: 25, win: 10, str: 10, cons: 15, dain: 10, ace: 20, mtf: 10 }) });
export const CG_KO = Object.freeze({ ev: '📐 기대 수익', win: '📐 승률', str: '📐 자리 세기', cons: '🤝 합의', dain: '🔍 다인', ace: '🧑‍💼 승우 확신', mtf: '📊 차트 방향' });
export const CG_MODES = ['on', 'off'];
export const cgOn = cfg => cfg?.confGate !== 'off';
// 관문은 칸이 3개↑일 때만 (승우 확신 하나만으로 막지 않음 · 칸이 적으면 보여만 줌)
export const cgReady = c => !!c && fin(c.v) && (c.parts?.length || 0) >= CG.minParts;

// 입력: { su: { ev, st:{w}, y:{w}, strength }, cnK, ip: { P, C }, ace, mtf } → { v, parts: [{ k, s, w }] } (칸이 하나도 없으면 v null)
export function confOf(x = {}) {
  const parts = [], put = (k, s) => { if (fin(s)) parts.push({ k, s: +clamp(s, 0, 1).toFixed(3), w: CG.w[k] }); };
  const su = x.su || null;
  if (su && fin(su.ev)) put('ev', (su.ev + 0.3) / 0.6);
  const ws = [su?.st?.w, su?.y?.w].filter(fin); if (su?.id && ws.length) put('win', (ws.reduce((a, b) => a + b, 0) / ws.length - 35) / 30);
  if (su?.id && fin(su.strength)) put('str', su.strength);
  if (fin(x.cnK)) put('cons', x.cnK / 6);
  if (fin(x.ip?.P) && fin(x.ip?.C)) put('dain', 0.5 + (x.ip.P - x.ip.C) / 4);
  if (fin(x.ace)) put('ace', (x.ace - 50) / 40);
  if (fin(x.mtf)) put('mtf', (x.mtf + 3) / 6);
  const W = parts.reduce((t, p) => t + p.w, 0);
  return { v: W > 0 ? Math.round(parts.reduce((t, p) => t + p.w * p.s, 0) / W * 100) : null, parts };
}
// 이 후보 확신도 재료 (회의 점수판 줄 · 승우 · 다인 · 📐 자리)
export function confInput(res) {
  const b = res?.board?.find(x => x.market === res.market) || null, su = res?.pick?.su || null;
  return { su: su?.id ? su : null, cnK: fin(b?.cnK) ? b.cnK : fin(res?.cnK) ? res.cnK : null, ip: res?.ip || null, ace: fin(res?.ace?.confidence) ? res.ace.confidence : null, mtf: fin(b?.mtf) ? b.mtf : fin(res?.mtf) ? res.mtf : null };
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
export function cgRows(trades = [], ghosts = [], mode = null) {
  const okM = m => !mode || (m || 'dry') === mode;
  const a = (trades || []).filter(t => fin(t.cfv) && fin(t.pct) && !t.gone && t.mode !== 'hand' && okM(t.mode)).map(t => ({ at: Date.parse(t.opened || t.at), cf: t.cfv, pct: t.pct }));
  const b = (ghosts || []).filter(g => okM(g.md)).map(g => ({ at: g.at, cf: g.cfv, pct: fin(g.pct) ? g.pct : g.sim })).filter(r => fin(r.cf) && fin(r.pct)); // 👻 채점 값 sim (비용 뺀 %)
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
  return { thr, best: best ? best.T : null, table, n: rows.length };
}
export function cgTune(rows = [], cur = CG.thr0, lo = CG.min, hi = CG.max) {
  const cands = []; for (let T = lo; T <= hi; T += CG.step) cands.push(T);
  return tuneBy(rows, cands, clamp(cur, lo, hi), r => r.cf, CG);
}
// 20줄 늘 때마다 다시 고름 (모두 40줄↑) → 바뀌면 { from, to, n } (아니면 null) · mode: 지금 모드 줄만
//  💪 v196 매수 강도: base = 매수 강도 확신도 문턱 · lo~hi = 그 ±5 (45 밑 안 감)
export function cgMaybe(trades, ghosts, now = Date.now(), mode = null, base = CG.thr0, lo = CG.min, hi = CG.max) {
  if (mode === 'hand') return null;
  const st = cgState(), rows = cgRows(trades, ghosts, mode);
  const n0 = rows.length < (st.n || 0) || (mode && st.mode && st.mode !== mode) || (fin(st.base) ? st.base : CG.thr0) !== base ? 0 : (st.n || 0); // 🔧 v196 검사: 기록이 줄었거나 모드가 바뀌면 다시 셈 · 💪 매수 강도(base)가 바뀌어도
  if (rows.length < CG.minRows || rows.length - n0 < CG.every) return null;
  const from = cgThr(n0 ? st : {}, base, lo, hi), t = cgTune(rows, from, lo, hi);
  save(CG.key, { ...st, thr: t.thr, n: rows.length, at: now, table: t.table, base, ...(mode ? { mode } : {}) });
  return { from, to: t.thr, n: rows.length, changed: t.thr !== from };
}
