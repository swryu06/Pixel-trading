// 📈 민재 코드 승격 (AI 0원 계산): 민재(차트) AI 점수 대신 민재 코드 점수를 회의 점수판에 쓸지 "같은 회의 짝 비교"로 정함
//  짝: 같은 회의(at) 후보 2개 이상 · 후보마다 규칙대로 팔았으면(xr, 비용 뺌 · 📐 점수 학습과 같은 결과) + AI 점수 + 코드 점수
//   · AI 점수 = 점수판 기록 parts.TARO (승격 중 AI 를 안 부른 회의엔 없음 → 뺌) · 코드 점수 = parts.TC (예전 줄은 민재(코드) 예측 줄을 회의 시각+코인으로 붙임)
//   · 재회의(후보 1개 · 아까 자료 재사용)는 같은 회의 비교가 안 돼 저절로 빠짐
//  회의마다 결과·점수에서 회의 평균을 뺌(시장 전체 흐름 빼기) → 점수는 출처마다 전체 회의 안 흔들림으로 나눠 표준 점수로
//   (늘 ±2 를 주는 쪽이 크기로 이기지 못하게) → 실력 = 평균(표준 점수 × 결과) · d = 코드 실력 − AI 실력
//  2시간 칸(칸 안 회의 평균)으로 묶어 t (이웃 회의는 같은 코인·장 흐름이라 결과가 같이 움직임 · 📐 매도 방식 고르기와 같은 meetStat)
//  승격: 짝 회의 60번↑ · 칸 20개↑ · 평균 d > 0 · t ≥ 2 · 시간 순 앞·뒤 절반 모두 + → 코드 점수 사용
//  되돌리기(자주 안 바뀌게): 전체 평균 d ≤ 0 (전체 t ≤ −1 도 여기 들어감) 이거나, 승격 뒤 자료만 칸 10개↑에서 t ≤ −1 이면 AI 로
//   · 되돌린 뒤 다시 승격은 되돌린 뒤 짝 회의만으로 처음처럼 다시 증명 (되돌린 이유가 된 나쁜 구간이 옛 좋은 자료에 묻혀 바로 다시 승격되지 않게)
//  점수판엔 코드 점수를 AI 민재 점수 크기로 맞춰 넣음 (짝 비교는 회의 안 순서만 봐서 크기를 못 봄 · taroMap) + 기준 넘는 비율이 5%p 넘게 바뀌면 승격 안 함
//  승격 중 무게: 차트 칸 = 관문 안 걸린 보통 직원(민재(코드) 성적표 무게) · 📐 학습 공식은 쉼 (taroWeights)
//  승격 중에도 AI 민재를 3번에 1번 부름(비교용 · 기록은 늘 AI 것 · 점수판엔 안 넣음) → 짝 자료가 계속 쌓여 되돌릴 수 있음
//  ⚡스캘핑에서만 씀 (짝 자료 = 스캘핑 점수판 · 스윙 코드 점수는 다른 계산)
import { refOk, refWhy, RF_SAY } from './labrf.js'; // 🧮 v228.92 증명 심판
import { preds, agentStats } from './journal.js';
import { load, save, isEvidenceTeam } from './store.js';
import { corr, meetStat, teamWeights, rankSkill, learnY, AG, CALIB } from './scorelearn.js';
import { isScalp } from './sim.js';
import { taroLearnCard } from './tarolearn.js'; // 🔧 코드 민재 학습 칸

export const PROMO = { minN: 60, minM: 20, t: 2, offT: -1, postM: 10, every: 3, blockH: 2, share: CALIB.shareMax, shareOff: 2 * CALIB.shareMax, z: 2.5 };
// share: 🚦 기준 넘는 비율 변화 %p 한도(📏 환산표와 같음) · 승격 중엔 2배 넘어야 되돌림 · z: 기준 6개를 같이 보니 우연 걸러 내기를 2.5로 (모의 세계: 우연으로 막는 일 60회의 2%쯤, 코드 점수 수준 +1 은 늘 막음)
export const PROMO_KEY = 'taroPromo'; // 폰 저장: { on, since, n, blocks, t, mean, why } (바뀔 때만)

const mean = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
const rms = a => Math.sqrt(mean(a.map(x => x * x)));
const num = v => (v == null || v === '' || typeof v === 'boolean' || !Number.isFinite(+v) ? null : +v);
const r4 = x => +x.toFixed(4), r2 = x => +x.toFixed(2);
const sg = v => (v == null ? '—' : (v > 0 ? '+' : '') + v);

// 같은 회의 짝: [{ at, rows: [{ m, y(xr), a(AI), c(코드) }] }] (원래 값 · 시간 순)
export function taroPairs(list = preds()) {
  const code = new Map(); // 예전 줄(parts.TC 전): 민재(코드) 예측 줄 (회의 시각+코인)
  for (const p of list) if (p?.src === 'TARO_CODE' && num(p.score) != null) code.set(`${p.at}|${p.market}`, +p.score);
  const g = new Map();
  for (const p of list) {
    if (!isEvidenceTeam(p) || !p.parts || !Number.isFinite(p.xr) || !Number.isFinite(p.total)) continue;
    const a = num(p.parts.TARO), c = num(p.parts.TC) ?? code.get(`${p.at}|${p.market}`) ?? null;
    if (a == null || c == null) continue; // AI 를 안 부른 회의(승격 중) · 코드 점수 없는 줄
    if (!g.has(p.at)) g.set(p.at, []);
    g.get(p.at).push({ m: p.market, y: +p.xr, a, c, p: p.parts });
  }
  return [...g].filter(([, rows]) => rows.length >= 2).map(([at, rows]) => ({ at, rows }));
}
// 📏 코드 점수 → AI 민재 점수 크기 표 [[코드 점수, 점수판 값]…] (짝 줄 전부 · 같은 순위 자리의 AI 점수 평균)
//  코드가 늘 +2 처럼 크게(또는 늘 0 근처로) 줘도 점수판 차트 칸의 평균·퍼짐은 AI 때와 같게 → 합계가 기준(1·1.5·2점, ⭐ +1.5)에 그대로 맞음
//  · 코드 점수 순서는 그대로(작아지지 않음) · 평균은 AI 와 똑같음 · 코드가 +2 에 몰려 있으면 그 +2 들은 AI 위쪽 몇 칸의 평균 (구분 못 하는 걸 크게 쳐주지 않음)
export function taroMap(rows) {
  if (!rows?.length) return null;
  const A = rows.map(r => r.a).sort((x, y) => x - y), C = rows.map(r => r.c).sort((x, y) => x - y);
  return [...new Set(C)].map(v => [v, r2(mean(A.slice(C.indexOf(v), C.lastIndexOf(v) + 1)))]);
}
// 표로 바꾸기 (표에 없는 점수는 이웃 칸 사이 직선 · 끝 밖은 끝 값 · 표가 없으면 원래 점수)
export function taroScale(tab, c) {
  const x = num(c);
  if (x == null) return 0;
  if (!Array.isArray(tab) || !tab.length) return x;
  if (x <= tab[0][0]) return tab[0][1];
  if (x >= tab.at(-1)[0]) return tab.at(-1)[1];
  const j = tab.findIndex(([v]) => v >= x), [v1, y1] = tab[j], [v0, y0] = tab[j - 1];
  return v1 === x ? y1 : r2(y0 + (y1 - y0) * (x - v0) / (v1 - v0));
}
// 🚦 기준 지키기: 짝 줄의 원래 점수(parts)를 승격 때 쓸 무게 W 로 다시 매겨, 차트 칸이 AI 점수일 때와 코드(맞춘 크기)일 때
//  점수판 기준(1·1.5·2점 · ⭐ +1.5 = CALIB.th)을 넘는 후보 비율이 몇 %p 다른가 (같은 무게라 출처만 바꾼 차이)
//  · 우연은 뺌: 한쪽만 넘는 줄 수로 맥니마 z < PROMO.z 인 기준은 0 · 📏 환산표·시완 장면은 안 넣음 (어림)
export function taroShift(rows, tab, W = null) {
  if (!rows?.length) return 0;
  const w = k => (W?.[k]?.n >= 8 && num(W[k].w) != null ? +W[k].w : 1), wc = w('TARO_CODE'), qw = num(W?.Q?.w) ?? 0.5, v = (p, k) => num(p?.[k]) ?? 0;
  const rest = p => AG.filter(k => k !== 'TARO').reduce((t, k) => t + w(k) * v(p, k), 0) + qw * v(p, 'Q') + v(p, 'SQ') + v(p, 'CH') + w('SETUP') * v(p, 'SETUP'); // 📐 v195 차트 자리 칸 (예전 줄엔 없음 → 0)
  const tA = rows.map(r => rest(r.p) + wc * r.a), tC = rows.map(r => rest(r.p) + wc * taroScale(tab, r.c));
  let worst = 0;
  for (const th of CALIB.th) {
    let up = 0, dn = 0;
    tA.forEach((a, i) => { const x = a >= th - 1e-9, y = tC[i] >= th - 1e-9; if (y && !x) up++; else if (x && !y) dn++; });
    const d = Math.abs(up - dn) / rows.length * 100;
    if (up + dn && Math.abs(up - dn) / Math.sqrt(up + dn) >= PROMO.z) worst = Math.max(worst, d);
  }
  return +worst.toFixed(1);
}
// 짝 증거: 회의마다 실력 차이 d · 2시간 칸 t · 앞뒤 절반 · 출처별 같은 회의 상관 (since: 그 뒤 회의만 따로 post 로 · 승격 중 = 승격 뒤, 되돌린 뒤 = 되돌린 뒤)
//  + 점수판 크기 표(map) · 기준 넘는 비율 변화(shift, W = 승격 때 쓸 무게)
export function taroEvidence(list = preds(), since = null, W = null) {
  const P = taroPairs(list), raw = P.flatMap(g => g.rows), map = taroMap(raw);
  const G = P.map(g => {
    const my = mean(g.rows.map(r => r.y)), ma = mean(g.rows.map(r => r.a)), mc = mean(g.rows.map(r => r.c));
    return { at: g.at, rows: g.rows.map(r => ({ y: r.y - my, a: r.a - ma, c: r.c - mc })) };
  });
  const all = G.flatMap(g => g.rows), sA = rms(all.map(r => r.a)), sC = rms(all.map(r => r.c)), ys = all.map(r => r.y);
  const skill = (rows, k, s) => (s > 1e-9 ? mean(rows.map(r => (r[k] / s) * r.y)) : 0); // 점수가 늘 같으면(흔들림 0) 실력 0
  const meets = G.map(g => { const ai = skill(g.rows, 'a', sA), code = skill(g.rows, 'c', sC); return { at: g.at, ai: r4(ai), code: r4(code), d: r4(code - ai) }; });
  const stat = ms => { const s = meetStat(ms.map(x => ({ at: x.at, d: x.d })), PROMO.blockH); return { n: ms.length, blocks: s.m, mean: s.mean, t: s.t, h1: s.h1, h2: s.h2 }; };
  const out = { ...stat(meets), rows: all.length, ic: { ai: corr(all.map(r => r.a), ys), code: corr(all.map(r => r.c), ys) }, sd: { ai: +sA.toFixed(3), code: +sC.toFixed(3) }, meets, map, shift: taroShift(raw, map, W) };
  if (since != null) out.post = stat(meets.filter(x => Date.parse(x.at) >= since));
  return out;
}
// 아직 승격 안 된 이유 (쉬운 말) · re: 되돌린 뒤 다시 증명 중 (ev = 되돌린 뒤 자료)
function waitWhy(ev, shift = 0, re = false) {
  const P = PROMO, w = [];
  if (ev.n < P.minN) w.push(`짝 회의 ${ev.n}/${P.minN}번`);
  if (ev.blocks < P.minM) w.push(`2시간 칸 ${ev.blocks}/${P.minM}개`);
  if (ev.n && !(ev.mean > 0)) w.push(`코드가 AI보다 낫지 않음 (평균 ${sg(ev.mean)})`);
  else if (ev.n && !(ev.t >= P.t)) w.push(`t ${ev.t ?? '—'} < ${P.t}`);
  if (ev.n && ev.mean > 0 && !(ev.h1 > 0 && ev.h2 > 0)) w.push('앞·뒤 절반 중 하나 −');
  if (shift > P.share) w.push(`코드로 바꾸면 기준 넘는 후보 비율이 ${shift}%p 바뀜 (${P.share}%p까지)`);
  return `AI 점수 사용 · ${re ? '되돌린 뒤 자료로 다시 증명 중: ' : ''}${w.join(' · ') || '조건 확인 중'}`;
}
// 상태 정하기 (순수): ev = taroEvidence(…, 지난 저장 since) · prev = 지난 저장 상태 (on 아닌데 since 있음 = 되돌린 시각)
export function taroDecide(ev, prev = null, now = Date.now()) {
  const P = PROMO, nums = { n: ev.n, blocks: ev.blocks, t: ev.t, mean: ev.mean };
  if (prev?.on) {
    const post = ev.post, bad = !(ev.mean > 0) ? `코드가 AI보다 낫지 않음 (짝 회의 ${ev.n}번 평균 ${sg(ev.mean)})`
      : post?.blocks >= P.postM && post.t <= P.offT ? `승격 뒤 코드가 더 못함 (승격 뒤 ${post.n}번 · t ${post.t})`
      : ev.shift > P.shareOff ? `코드 점수로 기준 넘는 후보 비율이 ${ev.shift}%p 바뀜 (${P.shareOff}%p 넘으면 AI로)` : '';
    if (bad) return { on: false, since: now, ...nums, why: `↩ AI 점수로 되돌림: ${bad}` };
    return { on: true, since: prev.since, ...nums, why: `✓ 코드 점수 사용 중 · 짝 회의 ${ev.n}번 평균 ${sg(ev.mean)} · t ${ev.t ?? '—'}${post?.n ? ` · 승격 뒤 ${post.n}번 t ${post.t ?? '—'}` : ''} (평균이 0 이하로 가면 AI로)` };
  }
  // 되돌린 적 있으면 되돌린 뒤 짝 회의만으로 같은 시험 (승격 뒤 나빴던 구간은 옛 자료에 그대로 남아 전체 시험만으론 바로 다시 통과함)
  const re = prev?.since != null, b = re ? ev.post || { n: 0, blocks: 0, mean: null, t: null, h1: null, h2: null } : ev;
  const pass = b.n >= P.minN && b.blocks >= P.minM && b.mean > 0 && b.t >= P.t && b.h1 > 0 && b.h2 > 0 && !(ev.shift > P.share);
  if (pass && !refOk('taroPromo', { t: b.t, df: b.blocks - 1, n: b.n, h: [b.h1, b.h2] }, { ko: '📈 민재 코드 승격', now })) return { on: false, since: prev?.since ?? null, ...nums, why: refWhy('taroPromo') || RF_SAY }; // 🧮 v228.92 심판 보류 → AI 그대로 (짝 회의 단위 · 코인 규칙 n/a)
  if (pass) return { on: true, since: now, ...nums, why: `✓ 코드가 더 잘 고름 (${re ? '되돌린 뒤 ' : ''}짝 회의 ${b.n}번 · 2시간 칸 ${b.blocks}개 · 평균 ${sg(b.mean)} · t ${b.t} · 앞뒤 절반 모두 +) → 코드 점수 사용` };
  return { on: false, since: prev?.since ?? null, ...nums, why: waitWhy(b, ev.shift, re) };
}
// 📈 승격 중 점수판 무게 (teamWeights 와 같은 모양): 차트 칸 = 🎓 관문 안 걸린 보통 직원 → 직원 무게 합계가 원래 설계대로 (기준 1·1.5·2점 그대로)
//  · 차트 칸 무게 = 민재(코드) 성적표 무게 (TARO_CODE) · 🎓 관문은 차트 칸에 안 검 (관문은 AI 민재 실력 · 코드는 짝 비교로 증명됨)
//    → AI 민재가 정지·축소돼 다른 직원에게 나눠 준 몫이 남은 채 차트 무게가 또 붙는 일 없음 (다른 직원 정지·축소 몫은 평소처럼 차트 칸 포함 나눔)
//  · 📐 학습 공식은 쉼: AI 민재 점수와 함께 배운 계수라 코드 차트 칸으론 시험 안 된 공식 → 기본 공식(성적표 + 🎓 관문)
//  · TARO 줄 = AI 민재 성적표·순위 실력 그대로 (비교 회의 AI 민재 지시문용 · 점수판엔 안 씀)
export function taroWeights(cfg = {}, ag = agentStats(), R = rankSkill()) {
  const w = teamWeights({ ...cfg, scoreLearn: false }, { ...ag, TARO: ag.TARO_CODE || { n: 0, w: 1 } }, { apply: false }, { ...R, TARO: { ...(R.TARO || {}), status: 'ok' } });
  return { ...w, TARO: { ...(ag.TARO || {}), ...(R.TARO ? { rank: R.TARO } : {}) }, TARO_CODE: { n: w.TARO?.n ?? 0, w: w.TARO?.w ?? 1 } };
}
// 엔진·카드용: 저장 상태로 정하고 바뀌면 저장 · use = 승격 + ⚙ 켬 + ⚡스캘핑 · W = 승격 때 쓸 무게 (기준 지키기·점수판)
export function taroPromoNow(cfg = {}, list = preds(), now = Date.now()) {
  const y = learnY(cfg, list, now), prev = load(PROMO_KEY, null), W = taroWeights(cfg, agentStats(list, undefined, y === 'x30' ? 'x30' : 'hit'), rankSkill(list, y)); // ⏱ v228.92 승격 무게도 회의와 같은 채점 시간 (⚖️ 켬 · ⚡스캘핑 · x30 120줄↑ → 30분)
  const ev = taroEvidence(list, prev?.since ?? null, W), st = taroDecide(ev, prev, now);
  const changed = !!st.on !== !!prev?.on;
  if (changed) save(PROMO_KEY, { on: st.on, since: st.since, n: st.n, blocks: st.blocks, t: st.t, mean: st.mean, why: st.why });
  return { ...st, changed, ev, W, use: !!st.on && cfg?.taroPromote !== false && isScalp(cfg) };
}
// 🔁 승격 중 AI 민재 비교 회의: 회의마다 1씩 세서 every 번째마다 AI (정해진 순서 · 엔진 상태에 저장)
export const shadowTurn = (n, every = PROMO.every) => { const k = (Number.isFinite(+n) ? +n : 0) + 1; return { n: k, ai: k % every === 0 }; };
// 엔진 회의 자료 ctx.taroUse: 승격 중이면 { code: true, every, since, map(점수판 크기 표), weights(승격 무게), turn() } 아니면 null (예전처럼 AI) · st = 엔진 상태(taroN 저장)
export function taroCtx(cfg, st, say = null, list = preds(), now = Date.now()) {
  let p;
  try { p = taroPromoNow(cfg, list, now); } catch { return null; } // 계산이 실패하면 예전처럼 AI
  if (p.changed) say?.(p.on ? `📈 민재 코드 승격: ${p.why}${p.use ? '' : cfg?.taroPromote === false ? ' (⚙ 꺼져 있어 AI 그대로)' : ' (⚡스캘핑에서만 씀)'}` : `📈 민재: ${p.why}`);
  if (!p.use) { if (st?.taroN) st.taroN = 0; return null; }
  return { code: true, every: PROMO.every, since: p.since, map: p.ev.map, weights: p.W, turn: () => { const t = shadowTurn(st?.taroN || 0); if (st) st.taroN = t.n; return t.ai; } };
}

// 기록 탭 카드 (📈 민재 AI vs 코드)
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const cls = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ');
export const TARO_RULE = `같은 회의 후보 중 실제로 더 오른 코인을 누가 더 잘 골랐나. 코드가 ${PROMO.minN}회의·t ${PROMO.t} 이상·앞뒤 절반 모두 나을 때만 코드로 바꿔요`;
// tl: 🔧 코드 민재 학습 정보 (tarolearn taroLearnInfo) · 있으면 카드 아래에 붙임
export function taroCard(p, cfg = {}, tl = null) {
  const ev = p?.ev || { n: 0, blocks: 0, ic: {} }, ic = v => (v == null ? '—' : sg(v));
  const re = !p?.on && Number.isFinite(p?.since); // 되돌린 뒤
  const state = p?.on ? `코드 사용 (${Number.isFinite(p.since) ? `${kst(p.since)}부터` : '증명됨'})${cfg.taroPromote === false ? ' · ⚙ 꺼져 있어 AI 씀' : !isScalp(cfg) ? ' · ⚡스캘핑에서만 씀' : ''}` : `AI 사용${re ? ` (${kst(p.since)} 되돌림)` : ''}${cfg.taroPromote === false ? ' (⚙ 꺼짐: 늘 AI)' : ''}`;
  const post = ev.post?.n && (p?.on || re) ? ` · ${p?.on ? '승격' : '되돌린'} 뒤 ${ev.post.n}번 평균 ${sg(ev.post.mean)} · t ${ev.post.t ?? '—'}${re ? ` · 칸 ${ev.post.blocks}/${PROMO.minM}개` : ''}` : '';
  const big = (ev.map || []).at(-1), sz = big ? ` · 점수판엔 AI 점수 크기로 맞춰 넣음 (예: 코드 ${sg(big[0])} → ${sg(big[1])}) · 기준 넘는 비율 변화 ${ev.shift ?? 0}%p (${PROMO.share}%p까지)` : '';
  return `<p><b>${esc(state)}</b><br><small class="muted">${esc(p?.why || '')}</small></p>`
    + `<div class="grid3"><div><span>짝 회의</span><b>${ev.n}번</b><span>2시간 칸 ${ev.blocks}개</span></div>`
    + `<div><span>코드 − AI (평균)</span><b class="${cls(ev.mean)}">${sg(ev.mean)}</b><span>t ${ev.t ?? '—'}</span></div>`
    + `<div><span>앞 절반 · 뒤 절반</span><b>${sg(ev.h1)} · ${sg(ev.h2)}</b><span>둘 다 + 여야</span></div></div>`
    + `<p class="note">같은 회의 상관 (높게 준 코인이 실제로 더 올랐나): AI ${ic(ev.ic?.ai)} · 코드 ${ic(ev.ic?.code)}${esc(post)}${esc(sz)}<br>${esc(TARO_RULE)}. 코드를 쓰는 중에도 AI는 ${PROMO.every}번에 1번 비교용으로 불러요 (그 점수는 점수판에 안 넣음). 코드를 쓰는 동안 📐 학습 공식은 쉬어요 (AI 점수로 배운 공식이라). AI로 되돌리면 그 뒤 자료로 처음부터 다시 증명해야 코드로 바꿔요.</p>`
    + (tl ? taroLearnCard(tl) : '');
}
