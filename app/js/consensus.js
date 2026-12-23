// 🤝 v180 합의실 (코드 · AI 0원): 분석 직원 6명(시완 SIM · 기찬 NOVA · 민재 TARO · 재윤 DIANA · 영민 VIBE · 헌재 LEVI)이
//  토론 전에 서로 안 보고 낸 숫자 → 후보마다 '몇 명이 산다 (k/6)' · 가중 합의 기대 수익(비용 뺌) · 의견 갈림
//  ① 표 (vote): 직원 숫자의 방향 (+ 산다 · 0 의견 없음 · − 안 산다). 시완 = 비슷한 장면 차이(knn · %p) · 나머지 = 점수판에 쓴 원래 점수(parts)
//     민재는 승격 중이면 점수판에 실제로 쓴 코드 값(TB) · 아니면 AI 점수(TARO)
//     ※ 독립: 민재·재윤·헌재·기찬은 동시에 따로 · 시완은 회의 전 코드. 영민만 기찬의 '오늘 뉴스 분위기 한 줄'을 받아 시장 판정(분위기)을 정함
//        → 영민의 코인별 커뮤니티 점수(커뮤니티 자료로만 매김 · 자료 없으면 0점 강제)만 씀 (분위기 판정은 안 씀)
//  ② 표 → 기대 수익 (📏 직원별 환산): 그날 전 TEAM 줄(AI 직원이 본 줄 · isEvidenceTeam)로 직원마다 '+ · 0 · −' 칸의 평균 xr(규칙대로 팔았으면 · 비용 뺌)
//     칸이 작으면 전체 평균 쪽으로 당김 · 배울 줄이 모자라면 점수 → 방향만 (0.1%/점 · 비용 = 수수료 + 미끄러짐 × 2 를 뺌)
//  ③ 무게: 그 직원 기록 (+ 칸 평균 − 나머지 평균 · 줄이 적으면 1 쪽으로 당김) × 그 직원 성적표 적중률(직원 줄 · 채점 끝난 것만) · 평균 1
//  ④ 결과: k/6 · 합의 기대 % (전체 평균 + 직원마다 몫 × 무게) · 갈림 = 방향의 무게 표준편차 (0 모두 같음 ~ 1 반반)
//  회의: 한 줄을 도현(ZEN)·승우(ACE)에게만 (강혁·동헌 눈 가린 토론과 분석 직원 6명에겐 안 보여 줌 · 닻 내리기 방지)
//  🤝 '의견 갈림 조심' (덜 삼 · ⚙ consensusSplit 자동/그림자/끔): 갈림 높음(≥ 0.8) 후보를 사면 크기 ×0.5
//     증명(📏 브레이크처럼 자기 기준): 기준 넘은 후보 중 갈림 높은 묶음 − 나머지 묶음 날짜 차이 평균 < 0 · t ≤ −barCrit · 8일↑ · 높은 묶음 20개↑ · 2번 연속
//     + 갈림 높은 묶음 평균 < 0 · 실제로 줄이는 것도 증명한 무리(기준 넘은 보통 회의 매수)만
//     켜진 뒤 증명이 풀리면 끄고 그 뒤 날짜로만 다시 (tourney.js 하루 요약 sp 칸을 씀)
import { load } from './store.js';
import { dayT, barCrit, BAR } from './scorebar.js';

const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const rnd = (v, d) => (+(+v).toFixed(d)) || 0;
const num = v => (v != null && v !== '' && fin(+v) ? +v : null);

// 🔧 v210.2 하준(TAPE · 실시간 체결·호가) 7번째 (대표님) · 체결이 적어 0 이면 '의견 없음' 칸
export const CS_STAFF = ['SIM', 'NOVA', 'TARO', 'DIANA', 'VIBE', 'LEVI', 'TAPE'];
const NS = CS_STAFF.length;
// k: 칸 평균을 전체 평균 쪽으로 당기는 세기 · wN·wScale: 무게 당김·크기 · hitK: 적중률 당김 · simEps: 시완 장면 차이 '의견 없음' 폭
export const CS = { trainDays: 30, minTrain: 60, k: 20, wN: 30, wScale: 0.2, wLo: 0.25, wHi: 3, hitK: 20, hitLast: 200, simEps: 0.02, lo: BAR.lo, hi: BAR.hi, gapH: 1.5, rawStep: 0.1, retrainH: 6, lowD: 0.45, highD: 0.8 };
// 🤝 의견 갈림 조심 (덜 삼): 자기 기준 (📏 브레이크와 같은 barCrit · 날짜 · 2번 연속)
export const SPLIT = { th: CS.highD, x: 0.5, minDays: BAR.minDays, minN: BAR.minN, looks: 2, stage: 5 };
export const SPLIT_MODES = ['auto', 'shadow', 'off'];
export const splitMode = cfg => (SPLIT_MODES.includes(cfg?.consensusSplit) ? cfg.consensusSplit : 'auto');
export const CN_KEY = 'cnModel';
export const costOf = cfg => 2 * ((num(cfg?.feePct) ?? 0.04) + (num(cfg?.slippagePct) ?? 0.05)); // 왕복 비용 % (사고팔 때 각각 수수료 + 미끄러짐)

// 점수판 줄(또는 회의 중 board 줄) → 직원 6명 숫자 (없으면 0 = 의견 없음)
export function votesOf(p) {
  const pa = p?.parts || {}, v = new Array(NS).fill(0);
  const k = num(p?.knn); v[0] = k != null && Math.abs(k) >= CS.simEps ? clamp(k, -2, 2) : 0;
  v[1] = clamp(num(pa.NOVA) ?? 0, -3, 3);
  v[2] = clamp(num(pa.TB) ?? num(pa.TARO) ?? num(pa.TC) ?? 0, -3, 3); // 📈 승격 중이면 점수판에 실제로 쓴 코드 값
  v[3] = clamp(num(pa.DIANA) ?? 0, -3, 3);
  v[4] = clamp(num(pa.VIBE) ?? 0, -3, 3);
  v[5] = clamp(num(pa.LEVI) ?? 0, -3, 3);
  v[6] = clamp(num(pa.TAPE) ?? 0, -3, 3); // 🔧 v210.2 하준
  return v;
}
const dir = x => (x > 0 ? 1 : x < 0 ? -1 : 0);
const bk = x => (x > 0 ? 2 : x < 0 ? 0 : 1); // 칸: 0 −, 1 의견 없음, 2 +

// 배우기 (순수): rows [{ t, y, v }] (y = xr · 그날 전 줄만 넘길 것) · hits { 직원: [맞음, 채점] } → 모델 | null
export function csTrain(rows, hits = null) {
  const R = (rows || []).filter(r => r && fin(r.y) && Array.isArray(r.v)), n = R.length;
  if (n < CS.minTrain) return null;
  let s0 = 0; for (const r of R) s0 += clamp(r.y, CS.lo, CS.hi);
  const m0 = s0 / n, e = [], w = [], nb = [];
  for (let a = 0; a < NS; a++) {
    const c = [0, 0, 0], s = [0, 0, 0];
    for (const r of R) { const b = bk(r.v[a]); c[b]++; s[b] += clamp(r.y, CS.lo, CS.hi); }
    const ea = c.map((cn, b) => (s[b] + CS.k * m0) / (cn + CS.k));
    const rest = (s[0] + s[1] + CS.k * m0) / (c[0] + c[1] + CS.k), edge = ea[2] - rest; // + 칸이 나머지보다 얼마나 나았나
    let wa = clamp(1 + (c[2] / (c[2] + CS.wN)) * edge / CS.wScale, CS.wLo, CS.wHi);
    const h = hits?.[CS_STAFF[a]];
    if (Array.isArray(h) && h[1] > 0) wa *= clamp(0.5 + (h[0] + CS.hitK * 0.5) / (h[1] + CS.hitK), 0.75, 1.25); // 성적표 적중률 (적으면 0.5 쪽으로)
    e.push(ea.map(x => rnd(x, 4))); w.push(wa); nb.push(c);
  }
  const wm = w.reduce((x, y) => x + y, 0) / NS;
  return { v: 1, n, m0: rnd(m0, 4), e, w: w.map(x => rnd(x / wm, 3)), nb };
}
// 직원 줄 적중률 (순수): 그 시각 전에 채점이 끝났을 줄만 (horizonH 뒤에 채점 → 엿보기 없음)
export function hitsOf(list, cutoff = Infinity) {
  const out = {}, want = new Set(CS_STAFF);
  for (let i = (list || []).length - 1; i >= 0; i--) {
    const p = list[i]; if (!p || !want.has(p.src) || p.expired || typeof p.hit !== 'boolean') continue;
    const t = Date.parse(p.at); if (!fin(t) || t + (num(p.horizonH) ?? 1) * 3600e3 >= cutoff) continue;
    const h = out[p.src] || (out[p.src] = [0, 0]); if (h[1] >= CS.hitLast) continue;
    h[1]++; if (p.hit) h[0]++;
  }
  return out;
}
// 표 → 합의 (순수): 모델 · 6명 숫자 · 왕복 비용 → { k, n, ev(비용 뺀 %), d(갈림 0~1), g(직원별 몫 %), dirs, raw }
//  합의 기대 = 전체 평균 + Σ 무게 × (그 직원 칸 평균 − 전체 평균)  (직원마다 따로 본 몫을 더함 · 칸 평균은 줄이 적으면 0 쪽으로 당겨 둠)
//  배울 줄이 모자라면: Σ 0.1%/점 (시완은 장면 차이 그대로) − 왕복 비용
export function csVote(m, v, cost = 0.18) {
  if (!Array.isArray(v) || v.length !== NS) return null;
  const dirs = v.map(dir), k = dirs.filter(x => x > 0).length;
  let w, g, ev;
  if (m && Array.isArray(m.e) && m.e.length === NS && Array.isArray(m.w) && fin(m.m0)) {
    w = m.w.map(x => (fin(x) && x > 0 ? x : 1)); g = v.map((x, a) => w[a] * (m.e[a][bk(x)] - m.m0)); ev = m.m0 + g.reduce((s, x) => s + x, 0);
  } else { w = new Array(NS).fill(1); g = v.map((x, a) => (a === 0 ? clamp(x, -1, 1) : CS.rawStep * clamp(x, -2, 2))); ev = g.reduce((s, x) => s + x, 0) - cost; }
  const W = w.reduce((s, x) => s + x, 0), dm = dirs.reduce((s, x, a) => s + w[a] * x, 0) / W, d = Math.sqrt(dirs.reduce((s, x, a) => s + w[a] * (x - dm) ** 2, 0) / W);
  return { k, n: NS, ev: rnd(clamp(ev, CS.lo, CS.hi), 3), d: rnd(d, 2), g: g.map(x => rnd(x, 2)), dirs, raw: !m };
}
export const splitKo = d => (!fin(d) ? '—' : d < CS.lowD ? '낮음' : d < CS.highD ? '보통' : '높음');
const pc = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(rnd(v, 2))}%`);
// 회의 한 줄 (도현 · 승우만 · 짧게: AI 비용)
export const csLine = c => (c && fin(c.ev) ? `🤝 합의실 (분석 직원 ${c.n}명이 서로 안 보고 낸 점수): ${c.k}/${c.n} 산다 · 기대 ${pc(c.ev)} (비용 뺌) · 의견 갈림 ${splitKo(c.d)}` : '');
// 사무실 카드 글: '🤝 합의: 5/6 산다 · 기대 +0.15% · 갈림 낮음'
export const csCard = c => (c && fin(c.ev) ? `🤝 합의: ${c.k}/${c.n} 산다 · 기대 ${pc(c.ev)} · 갈림 ${splitKo(c.d)}` : '');

// ── 저장 · 회의 연결 ──────────────────────────────────────────────────────
export const cnModel = () => { try { const m = load(CN_KEY, null); return m && Array.isArray(m.e) && m.e.length === NS ? m : null; } catch { return null; } };
// 회의 점수판 → Map(코인 → 합의) · AI 직원이 안 본 후보(ai0) · 미리 본 줄(pre)은 뺌
export function csBoard(board, { m = cnModel(), cfg = {} } = {}) {
  const out = new Map(), cost = costOf(cfg);
  for (const b of board || []) { if (!b || b.ai0 || b.pre) continue; const c = csVote(m, votesOf(b), cost); if (c) out.set(b.market, c); }
  return out;
}

// ── 🤝 의견 갈림 조심: 증명 (순수 · tourney.js 하루 요약 r.sp = { hi: [n, Σ, Σ², 이김], lo: [...] }) ──
export function splitProof(recs, from = null) {
  const ds = [], R = (recs || []).filter(x => x?.r?.sp && (!from || x.d > from));
  let nh = 0, nl = 0, sh = 0, sl = 0;
  for (const x of R) { const h = x.r.sp.hi, l = x.r.sp.lo; if (!(h?.[0] > 0 && l?.[0] > 0)) continue; ds.push(h[1] / h[0] - l[1] / l[0]); nh += h[0]; nl += l[0]; sh += h[1]; sl += l[1]; }
  const T = dayT(ds), crit = rnd(barCrit(T.B), 2);
  const ok = T.B >= SPLIT.minDays && nh >= SPLIT.minN && T.m != null && T.m < 0 && T.t != null && T.t <= -crit && nh > 0 && sh / nh < 0; // 🔧 갈림 높은 묶음 자체도 손해일 때만 (버는 거래를 줄이지 않게)
  return { D: R.length, B: T.B, nH: nh, nL: nl, mH: nh ? rnd(sh / nh, 3) : null, mL: nl ? rnd(sl / nl, 3) : null, m: T.m == null ? null : rnd(T.m, 3), t: T.t == null ? null : rnd(T.t, 2), crit, ok };
}
// 하루 한 번 (순수): 2번 연속 → 켬 · 켜진 동안 증명이 풀리면 끔 (그 뒤 날짜로만 다시)
export function splitStep(s0, recs, now = Date.now(), mode = 'auto') {
  const s = { on: false, up: 0, seen: null, ...(s0 && typeof s0 === 'object' ? s0 : {}) }, ld = recs?.length ? recs.at(-1).d : null;
  if (!ld || (s.seen && ld <= s.seen)) return { s, change: null };
  s.seen = ld;
  if (s.on && mode === 'auto' && s.mode !== 'auto') Object.assign(s, { mode: 'auto' });
  const P = splitProof(recs, s.cut || null);
  s.look = { day: new Date(now + 9 * 3600e3).toISOString().slice(0, 10), B: P.B, n: P.nH, m: P.m, t: P.t, crit: P.crit, mH: P.mH, mL: P.mL, ok: P.ok };
  let change = null;
  if (!s.on) { s.up = P.ok ? Math.min(SPLIT.looks, (s.up || 0) + 1) : 0; if (s.up >= SPLIT.looks) change = { kind: 'on', ...P }; }
  else if (!P.ok) change = { kind: 'off', ...P };
  if (change?.kind === 'on') Object.assign(s, { on: true, up: 0, at: now, from: ld, mode });
  else if (change?.kind === 'off') Object.assign(s, { on: false, up: 0, at: now, cut: ld });
  return { s, change };
}
export const splitText = c => (c.kind === 'on'
  ? `🤝 의견 갈림 조심 켬${c.mode && c.mode !== 'auto' ? ' (그림자: 실제론 안 바뀜)' : ''}: 분석 직원 의견이 크게 갈린 후보는 ${c.B}일간 묶음 ${c.nH}개 평균 ${pc(c.mH)} (나머지 ${pc(c.mL)} · 날짜 차이 t ${c.t} ≤ −${c.crit}) → 사면 크기 ×${SPLIT.x}`
  : `🤝 의견 갈림 조심 끔: 증명 풀림 (${c.B}일 · 차이 ${pc(c.m)} · t ${c.t ?? '—'} / −${c.crit}) → 예전 크기`);
