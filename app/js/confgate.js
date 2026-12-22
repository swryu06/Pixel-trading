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
//  문턱: 처음 60 · 채점된 줄(산 거래 + 관문에 막힌 '샀다면' 👻) 20개 늘 때마다 50~80 (5 단위) 중
//   하루 평균(그날 남는 줄 평균 %를 날짜마다 같은 무게로) 이 가장 큰 값 · 남는 줄이 전체의 30%↑ 일 때만 · 같으면 지금 문턱 → 낮은 쪽 · 50 밑으로 안 감
import { load, save } from './store.js';

const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const CG = Object.freeze({ thr0: 60, min: 50, max: 80, step: 5, every: 20, keepMin: 0.3, minRows: 20, minParts: 3, key: 'confGate', ghost: 'cfGhost',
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
export const confLine = c => (c?.parts?.length ? c.parts.map(p => `${CG_KO[p.k]} ${Math.round(p.s * 100)}×${p.w}`).join(' · ') : '');

// ── 문턱 ────────────────────────────────────────────────────────────────
export const cgState = () => { try { const s = load(CG.key, null); return s && typeof s === 'object' && fin(s.thr) ? s : { thr: CG.thr0, n: 0 }; } catch { return { thr: CG.thr0, n: 0 }; } };
export const cgThr = (st = cgState()) => clamp(fin(st?.thr) ? st.thr : CG.thr0, CG.min, CG.max);
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
// 채점된 줄: 산 거래(cfv · pct 실제) + 👻 막힌 것(cfv · pct 샀다면) → [{ at, cf, pct }]
export function cgRows(trades = [], ghosts = []) {
  const a = (trades || []).filter(t => fin(t.cfv) && fin(t.pct) && !t.gone && t.mode !== 'hand').map(t => ({ at: Date.parse(t.opened || t.at), cf: t.cfv, pct: t.pct }));
  const b = (ghosts || []).map(g => ({ at: g.at, cf: g.cfv, pct: fin(g.pct) ? g.pct : g.sim })).filter(r => fin(r.cf) && fin(r.pct)) // 👻 채점 값 sim (비용 뺀 %);
  return [...a, ...b].filter(r => fin(r.at)).sort((x, y) => x.at - y.at);
}
// 문턱마다 날짜 평균 → 가장 좋은 것 (남는 줄 30%↑) · 표 { T: { keep, n, avg } }
export function cgTune(rows = [], cur = CG.thr0) {
  const table = {}; let best = null;
  for (let T = CG.min; T <= CG.max; T += CG.step) {
    const kept = rows.filter(r => r.cf >= T), days = {};
    for (const r of kept) (days[kstDay(r.at)] ||= []).push(r.pct);
    const ds = Object.values(days).map(xs => xs.reduce((s, x) => s + x, 0) / xs.length);
    const avg = ds.length ? ds.reduce((s, x) => s + x, 0) / ds.length : null, keep = rows.length ? kept.length / rows.length : 0;
    table[T] = { n: kept.length, days: ds.length, keep: +keep.toFixed(3), avg: avg == null ? null : +avg.toFixed(3) };
    if (avg == null || keep < CG.keepMin) continue;
    const better = !best || avg > best.avg + 1e-9 || (Math.abs(avg - best.avg) <= 1e-9 && (T === cur || (best.T !== cur && T < best.T)));
    if (better) best = { T, avg };
  }
  return { thr: best ? best.T : clamp(cur, CG.min, CG.max), table, n: rows.length };
}
// 20줄 늘 때마다 다시 고름 → 바뀌면 { from, to, n } (아니면 null)
export function cgMaybe(trades, ghosts, now = Date.now()) {
  const st = cgState(), rows = cgRows(trades, ghosts);
  if (rows.length < CG.minRows || rows.length - (st.n || 0) < CG.every) return null;
  const t = cgTune(rows, cgThr(st)), from = cgThr(st);
  save(CG.key, { ...st, thr: t.thr, n: rows.length, at: now, table: t.table });
  return { from, to: t.thr, n: rows.length, changed: t.thr !== from };
}
