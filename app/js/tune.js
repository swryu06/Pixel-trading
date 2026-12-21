// 🔧 코드 직원 자동 조정 (AI 0원): 거래 3번마다 재윤 · 헌재 · 민재(코드) · 성안의 기준 숫자를 지난 기록으로 다시 채점해서 조금씩 조정
//  · 분석가(재윤·헌재·민재 코드): 회의 때 본 실제 숫자(inp)를 기준만 바꿔 다시 점수 → 1시간 뒤 실제 방향과 같은 줄을 짝지어 비교
//  · 성안: 끝난 스캘핑 거래마다 손절 ×0.8/1/1.25 · 목표 ×0.8/1/1.25 로 1분봉에 다시 돌린 결과(exitSim). 계획 때 배수(kn)를 곱한 '절대 배수'로 묶음
//  안전장치 (우연히 좋아 보이는 걸로 안 바꾸게): 기록이 충분할 때만 · 한 번에 기준 하나만 · 한 칸(×0.85/×1.15)씩 · 정해진 범위 안 ·
//   오래된 2/3 기록으로 고르고 최근 1/3 기록에서도 같은 방향일 때만 ·
//   분석가는 같은 줄을 두 기준으로 채점해서 나아진 줄 − 나빠진 줄 ≥ max(3, 2×√(둘 합)) · 예측 수가 10% 넘게 줄면 안 바꿈(꼼수 방지) ·
//   리스크 팀은 걸린 후보 20건 · 안 걸린 후보 20건 이상 + 차이가 t 2 이상 · 성안은 거래마다 짝지은 차이가 t 2 이상 ·
//   바꾼 기준은 확인(분석가·리스크 새 기록 40건, 성안 새 거래 20건)이 끝나기 전엔 다시 안 건드림 · 확인 때 나빠졌으면 되돌림
//  💰 민재(코드)는 방향 적중률 대신 돈 기준: 같은 회의 후보 순위 실력(규칙대로 팔았으면 xr) · 아래 tuneTaro (🔧 민재 코드 강화)
import { load, save, isEvidenceTeam } from './store.js';
import { taroMeets, skillDiff, ruleScore, blocksOf } from './tarolearn.js'; // 🔧 민재 코드 강화: 점수판 후보마다 기록한 민재 코드 입력 · 같은 회의 순위 실력
import { KNOBS, knobs, knobDefaults, dianaScore, leviScore, taroScore, riskRows, blitzPct } from './codecrew.js';
import { tapeScore } from './tape.js';
import { simTrade } from './backtest.js';

export const TUNE = { risk: { minN: 60, recent: 200, minFlag: 20, minGain: 0.05, minSep: 0.1, minT: 2, revertN: 40, revertFlag: 5 }, every: 3, minDir: 30, minFlip: 3, minCover: 0.9, holdT: 1, step: 0.15, recent: 120, revertN: 40, revertDrop: 5, exit: { minN: 20, minNew: 20, recent: 60, minGain: 0.05, minT: 2, grid: [0.8, 1, 1.25] }, keepLog: 40 };
const SCORERS = { DIANA: dianaScore, LEVI: leviScore, TARO_CODE: taroScore, TAPE: (m, K) => tapeScore(m, K) };
export const WHO_KO = { DIANA: '재윤', LEVI: '헌재', TARO_CODE: '민재(코드)', TAPE: '하준', RISK: '리스크 팀(태오·서진·민호)', BLITZ: '성안' };

export const tuneState = () => load('tune', { knobs: {}, log: [], lastN: 0, base: {} });
const round = (x, k) => { const d = Math.abs(KNOBS[k.who][k.key].v) < 1 ? 3 : 2; return +x.toFixed(d); };
const mean = xs => xs.reduce((s, v) => s + v, 0) / xs.length;
const vari = xs => { const m = mean(xs); return xs.reduce((s, v) => s + (v - m) ** 2, 0) / (xs.length - 1); };
const tOf = (d, se) => se > 1e-9 ? +(d / se).toFixed(2) : d > 0 ? 99 : d < 0 ? -99 : 0; // 흩어짐이 0이면 방향만
// 오래된 2/3 (고르는 데) · 최근 1/3 (확인하는 데)
const split3 = xs => { const cut = Math.round(xs.length * 2 / 3); return [xs.slice(0, cut), xs.slice(cut)]; };

// 분석가 기준 하나로 다시 채점: 방향(+/−)이 1시간 뒤 실제(±0.2% 넘게 움직임)와 맞는 비율
export function rescore(rows, who, K) {
  const f = SCORERS[who]; let hit = 0, dec = 0, said = 0;
  for (const r of rows) {
    const s = f(r.inp, K).score; if (!s) continue; said++;
    const ret = r.ex ?? r.ret; // 📏 시장 흐름 뺀 값이 있으면 그걸로 (성적표와 같은 기준)
    if (Math.abs(ret) <= 0.2) continue;
    dec++; if ((s > 0) === (ret > 0)) hit++;
  }
  return { dec, said, hit: dec ? +(hit / dec * 100).toFixed(1) : null };
}
// 기록에서 다시 채점할 줄: 이 직원이 회의 때 본 숫자(inp)와 실제 결과(ret)가 있는 것
export const tuneRows = (preds, who, recent = TUNE.recent) => preds.filter(p => p.src === who && p.inp !== undefined && p.ret != null && !p.expired).slice(-recent);

// 짝 비교 (McNemar 식): 같은 줄을 두 기준으로 채점. 맞음 +1 · 말 안 함 0 · 틀림 −1 (1시간 뒤 ±0.2% 안인 줄은 뺌)
//  b = 나아진 줄 (틀림→맞음 · 틀림→말 안 함 · 말 안 함→맞음), c = 나빠진 줄. 우연이면 b·c가 반반이라 b − c 가 √(b+c) 쯤 흔들림
const callOf = (f, r, K) => { const ret = r.ex ?? r.ret; if (!(Math.abs(ret) > 0.2)) return null; const s = f(r.inp, K).score; return !s ? 0 : (s > 0) === (ret > 0) ? 1 : -1; };
export function flips(rows, who, K0, K1) {
  const f = SCORERS[who]; let b = 0, c = 0;
  for (const r of rows) { const a = callOf(f, r, K0); if (a == null) continue; const d = callOf(f, r, K1) - a; if (d > 0) b++; else if (d < 0) c++; }
  return { b, c, z: b + c ? +((b - c) / Math.sqrt(b + c)).toFixed(2) : 0 };
}
const flipOk = x => x.b - x.c >= Math.max(TUNE.minFlip, 2 * Math.sqrt(x.b + x.c));

export function tuneAnalyst(preds, who, cur = knobs(who)) {
  if (who === 'TARO_CODE') return tuneTaro(preds, cur); // 💰 민재(코드)는 돈 기준
  const rows = tuneRows(preds, who), base = rescore(rows, who, cur);
  if (base.dec < TUNE.minDir) return { who, change: null, base, why: `방향 예측 ${base.dec}/${TUNE.minDir}건 (모이면 조정)` };
  const [old, fresh] = split3(rows), b0 = rescore(old, who, cur);
  let best = null;
  for (const [key, spec] of Object.entries(KNOBS[who])) {
    for (const m of [1 - TUNE.step, 1 + TUNE.step]) {
      const v = round(Math.max(spec.min, Math.min(spec.max, cur[key] * m)), { who, key });
      if (v === cur[key]) continue;
      const K1 = { ...cur, [key]: v }, r = rescore(old, who, K1);
      if (r.said < b0.said * TUNE.minCover || rescore(rows, who, K1).dec < TUNE.minDir) continue;
      const x = flips(old, who, cur, K1);
      if (flipOk(x) && (!best || x.z > best.x.z)) best = { key, from: cur[key], to: v, x };
    }
  }
  if (!best) return { who, change: null, base, why: `지금 기준이 가장 나음 (적중 ${base.hit}%, ${base.dec}건)` };
  const K1 = { ...cur, [best.key]: best.to }, y = flips(fresh, who, cur, K1), label = `${KNOBS[who][best.key].label} ${best.from} → ${best.to}`;
  if (!(y.b > y.c && y.z >= TUNE.holdT)) return { who, change: null, base, why: `${label}: 앞 기록 ${old.length}건에선 나았지만 최근 ${fresh.length}건에선 확인 안 됨 (나아진 줄 ${y.b} · 나빠진 줄 ${y.c}) → 그대로` };
  const all = rescore(rows, who, K1), { b, c } = best.x;
  return { who, change: { key: best.key, from: best.from, to: best.to, gain: +(all.hit - base.hit).toFixed(1), hit: all.hit, dec: all.dec, b, c, b2: y.b, c2: y.c }, base,
    why: `${label}: 최근 ${base.dec}건 다시 채점하면 적중 ${base.hit}% → ${all.hit}% (나아진 줄 ${b} · 나빠진 줄 ${c}, 최근 ${fresh.length}건 확인 ${y.b} · ${y.c})` };
}

// ── 💰 민재(코드): 돈 기준 (🔧 민재 코드 강화) ─────────────────────────────
//  점수판 후보마다 기록한 민재 코드 입력(ti · 예전 줄은 민재(코드) 예측 줄 inp)으로 기준 하나만 바꿔 기본 규칙 점수를 다시 매김 →
//  회의마다 같은 회의 후보 순위 실력 차이(새 기준 − 지금 기준 · 📈 승격 짝 비교와 같은 표준 점수 × 회의 평균 뺀 xr)
//  t 는 2시간 칸(칸 안 회의 평균)으로 묶어서 (이웃 회의는 같은 코인·겹치는 1시간 결과라 같이 움직임 · 📈 승격과 같음)
//  오래된 2/3에서 평균 > margin · t ≥ 2.5 · 칸 10개↑ 인 기준 중 t 가 가장 큰 것 → 최근 1/3(40회의 · 칸 10개 이상)에서도 평균 > margin · t ≥ 2 일 때만 한 칸
//  (방향 적중률만 오르고 순위는 그대로인 기준 — 예: 회의 후보를 다 같이 올리는 기준 — 은 실력 차이 0이라 안 바꿈)
//  확인: 바꾼 뒤 새 회의 40번 · 칸 5개 · 같은 회의에서 예전 기준보다 평균 − 이고 t ≤ −1 이면 되돌림 · 한 칸·범위는 다른 직원과 같음
export const TARO_TUNE = { minM: 120, minFresh: 40, minB: 10, recent: 360, t: 2, tOld: 2.5, margin: 0.005, revertN: 40, revertB: 5, revertT: -1 };
// tOld: 기준 6가지(3개 × ±한 칸) 중 가장 좋은 걸 고르니 우연 걸러 내기를 2.5로 (모의 세계 · 겹치는 결과·같은 코인이 이어지는 잡음 기록 1,000회의: 2 면 20번 중 3번 바뀜 → 1번)
const taroSk = K => x => ruleScore(x, K);
export function tuneTaro(preds, cur = knobs('TARO_CODE')) {
  const who = 'TARO_CODE', T = TARO_TUNE, G = taroMeets(preds, T.recent);
  const base = { hit: null, n: G.length, skill: skillDiff(G, taroSk(cur), taroSk(cur)).k0 };
  if (G.length < T.minM) return { who, change: null, base, why: `💰 같은 회의 후보 비교 ${G.length}/${T.minM}회의 (모이면 돈 기준으로 조정)` };
  const [old, fresh] = split3(G);
  let best = null;
  for (const [key, spec] of Object.entries(KNOBS[who])) {
    for (const m of [1 - TUNE.step, 1 + TUNE.step]) {
      const v = round(Math.max(spec.min, Math.min(spec.max, cur[key] * m)), { who, key });
      if (v === cur[key]) continue;
      const x = skillDiff(old, taroSk(cur), taroSk({ ...cur, [key]: v }));
      if (x.blocks >= T.minB && x.mean > T.margin && x.t >= T.tOld && (!best || x.t > best.x.t)) best = { key, from: cur[key], to: v, x };
    }
  }
  if (!best) return { who, change: null, base, why: `💰 지금 기준이 가장 나음 (같은 회의 순위 실력 ${base.skill ?? '—'}, ${G.length}회의)` };
  const K1 = { ...cur, [best.key]: best.to }, y = skillDiff(fresh, taroSk(cur), taroSk(K1)), label = `${KNOBS[who][best.key].label} ${best.from} → ${best.to}`;
  if (!(y.n >= T.minFresh && y.blocks >= T.minB && y.mean > T.margin && y.t >= T.t)) return { who, change: null, base, why: `💰 ${label}: 앞 ${old.length}회의에선 순위 실력 +${best.x.mean} (t ${best.x.t})였지만 최근 ${fresh.length}회의(2시간 칸 ${y.blocks}개)에선 확인 안 됨 (${y.mean > 0 ? '+' : ''}${y.mean ?? '—'}, t ${y.t ?? '—'}) → 그대로` };
  const all = skillDiff(G, taroSk(cur), taroSk(K1));
  return { who, change: { key: best.key, from: best.from, to: best.to, gain: all.mean, skill: base.skill, n: G.length, t: best.x.t, t2: y.t, money: 1 }, base,
    why: `💰 ${label}: 같은 회의 후보 순위 실력(규칙대로 팔았으면) ${G.length}회의 다시 매기면 회의당 ${all.mean > 0 ? '+' : ''}${all.mean} (앞 ${old.length}회의 t ${best.x.t} · 최근 ${fresh.length}회의 +${y.mean} t ${y.t} · t 는 2시간 칸)` };
}
// 바꾼 뒤 새 회의(같은 회의 짝)만으로 예전 기준과 비교 (✓ 40회의 · 2시간 칸 5개 · 예전보다 평균 − 이고 t ≤ −1 이면 되돌림)
const taroAfter = (preds, b) => taroMeets(preds, 1e9).filter(g => Date.parse(g.at) >= b.at);
function taroRevert(preds, b, st) {
  const G = taroAfter(preds, b);
  if (G.length < TARO_TUNE.revertN || blocksOf(G) < TARO_TUNE.revertB) return null;
  const K1 = knobs('TARO_CODE', st), d = skillDiff(G, taroSk({ ...K1, [b.key]: b.from }), taroSk(K1));
  if (d.mean < 0 && d.t <= TARO_TUNE.revertT) return { who: 'TARO_CODE', key: b.key, to: b.from, from: b.to, why: `${KNOBS.TARO_CODE[b.key].label} ${b.to} → ${b.from} 되돌림: 바꾼 뒤 ${G.length}회의에서 같은 회의 순위 실력이 예전 기준보다 ${d.mean} (t ${d.t})` };
  delete st.base.TARO_CODE; // 충분히 확인됨
  return null;
}

// ── 리스크 팀(태오·서진·민호 공통 위험 점검표): 기준마다 '걸린 후보'가 '안 걸린 후보'보다 실제로 얼마나 나빴나(규칙대로 팔았으면 수익, xr)
//  가름 = 안 걸린 평균 − 걸린 평균 (클수록 위험을 잘 가려냄). 걸린 20건 · 안 걸린 20건 이상 + 가름이 t 2 이상 + 0.05%p 넘게 나아질 때 한 칸
//  확인: 최근 1/3에서 기준을 바꿔 걸림이 달라진 후보가 맞는 쪽(새로 걸린 건 더 나쁨 · 새로 풀린 건 더 나음)인지 t 1 이상
const RISK_CODE = { sell: 'sell_pressure', chase15: 'chasing_top', rsiHot: 'chasing_top', spread: 'thin_book', wall: 'resistance', down60: 'downtrend', btc: 'btc_drop' };
export const riskTuneRows = (preds, recent = TUNE.risk.recent) => preds.filter(p => isEvidenceTeam(p) && p.rk && Number.isFinite(p.xr) && !p.expired).slice(-recent);
// Welch t: a 평균이 b 평균보다 큰 정도 ÷ 표준오차 (양쪽 2건 이상일 때만)
export const welch = (a, b) => a.length < 2 || b.length < 2 ? null : tOf(mean(a) - mean(b), Math.sqrt(vari(a) / a.length + vari(b) / b.length));
const flagged = (rows, key, K) => rows.map(r => riskRows(r.rk, K).some(c => c.code === RISK_CODE[key] && c.on));
export function riskSep(rows, key, K) {
  const fl = flagged(rows, key, K), on = [], off = [];
  rows.forEach((r, i) => (fl[i] ? on : off).push(r.xr));
  return { on: on.length, off: off.length, sep: on.length && off.length ? +(mean(off) - mean(on)).toFixed(3) : null, t: welch(off, on) };
}
export function riskSwitch(rows, key, K0, K1) {
  const a = flagged(rows, key, K0), b = flagged(rows, key, K1), g = { newOn: [], newOff: [], on: [], off: [] };
  rows.forEach((r, i) => g[a[i] && b[i] ? 'on' : a[i] ? 'newOff' : b[i] ? 'newOn' : 'off'].push(r.xr));
  return g.newOn.length >= g.newOff.length ? { n: g.newOn.length, t: welch(g.off, g.newOn) } : { n: g.newOff.length, t: welch(g.newOff, g.on) };
}
export function tuneRisk(preds, cur = knobs('RISK')) {
  const rows = riskTuneRows(preds), R = TUNE.risk;
  if (rows.length < R.minN) return { who: 'RISK', change: null, why: `채점된 후보 ${rows.length}/${R.minN}건 (모이면 조정)` };
  const [old, fresh] = split3(rows);
  let best = null;
  for (const [key, spec] of Object.entries(KNOBS.RISK)) {
    const b = riskSep(old, key, cur), base = b.on >= R.minFlag && b.off >= R.minFlag ? b.sep : 0;
    for (const m of [1 - TUNE.step, 1 + TUNE.step]) {
      const v = round(Math.max(spec.min, Math.min(spec.max, cur[key] * m)), { who: 'RISK', key });
      if (v === cur[key]) continue;
      const r = riskSep(old, key, { ...cur, [key]: v });
      if (r.on < R.minFlag || r.off < R.minFlag || r.sep < R.minSep || !(r.t >= R.minT)) continue;
      const gain = r.sep - base;
      if (gain >= R.minGain && (!best || gain > best.gain)) best = { key, from: cur[key], to: v, gain: +gain.toFixed(3), sep: r.sep, sepBefore: base, on: r.on, t: r.t };
    }
  }
  if (!best) return { who: 'RISK', change: null, why: `지금 기준이 가장 나음 (후보 ${rows.length}건)` };
  const label = `${KNOBS.RISK[best.key].label} ${best.from} → ${best.to}`, sw = riskSwitch(fresh, best.key, cur, { ...cur, [best.key]: best.to });
  if (!(sw.t >= TUNE.holdT)) return { who: 'RISK', change: null, why: `${label}: 앞 기록 ${old.length}건에선 나았지만 최근 ${fresh.length}건에선 확인 안 됨 (걸림이 바뀐 후보 ${sw.n}건) → 그대로` };
  return { who: 'RISK', change: { ...best, t2: sw.t }, why: `${label}: 최근 ${old.length}건에서 걸린 후보가 안 걸린 후보보다 ${best.sepBefore}%p → ${best.sep}%p 더 나빴음 (걸림 ${best.on}건, t ${best.t}) · 최근 ${fresh.length}건에서도 같은 방향` };
}

// ── 성안: 끝난 거래마다 손절·목표 배수 9가지를 1분봉으로 다시 돌린 결과 ─────────
//  성안 코드 계획(kn)대로 산 거래만: 손절·목표가 계획과 같아야 함 (부검으로 넓힌 손절 · 선발대 합침 · 나눠 사기 · AI 계획 · 예전 기록은 빠짐)
export const exitSims = () => load('exitSim', {});
export const knOf = t => {
  const k = t?.planSrc === 'BLITZ' && t.kn;
  if (!k || !(k.stopX > 0) || !(k.tgtX > 0) || !(k.sb > 0 || k.bs > 0)) return null;
  const p = blitzPct(k);
  return Math.abs(p.stopPct - t.stopPct0) <= 0.015 && Math.abs(p.targetPct - t.targetPct0) <= 0.015 ? k : null;
};
export function exitSimFor(t, bars, rtPct, beR = 1) {
  const start = Date.parse(t.opened);
  if (!start || !(t.stopPct0 > 0) || !(t.targetPct0 > 0) || !(t.entry > 0)) return null;
  const kn = knOf(t), out = {};
  for (const sx of TUNE.exit.grid) for (const tx of TUNE.exit.grid) {
    // kn 이 있으면 성안 계획과 같은 식으로 (손절 범위 · 목표는 손절 × 1.7 이상), 없으면 예전처럼 실제 손절·목표에 그냥 곱함
    const p = kn ? blitzPct(kn, { stopX: kn.stopX * sx, tgtX: kn.tgtX * tx }) : { stopPct: t.stopPct0 * sx, targetPct: t.targetPct0 * tx };
    const r = simTrade(bars, t.entry, start, { ...p, rtPct, beR });
    if (!r || r.cut) return null; out[`${sx}|${tx}`] = r.pct; // 봉이 끝까지 없으면(잘림) 계산 안 함
  }
  if (kn) { out.kn = { stopX: kn.stopX, tgtX: kn.tgtX }; out.op = start; }
  return out;
}
export function saveExitSim(key, v) { const m = exitSims(); m[key] = v; const ks = Object.keys(m).sort(); for (const k of ks.slice(0, Math.max(0, ks.length - 300))) delete m[k]; save('exitSim', m); }
// 절대 배수 (계획 때 배수 × 칸, 0.05 단위로 묶음): 손절 배수 1로 산 거래의 ×1.25 칸 = 1.25 · 1.15로 산 거래의 ×1 칸 = 1.15 → 지금 배수 칸과 짝지어 비교
const r05 = x => Math.round(x * 20) / 20;
const cellsOf = v => Object.entries(v).filter(([k]) => k.includes('|')).map(([k, pct]) => { const [sx, tx] = k.split('|').map(Number); return { s: r05(v.kn.stopX * sx), t: r05(v.kn.tgtX * tx), pct }; });
const usable = v => v && v !== 'x' && v.kn?.stopX > 0 && v.kn?.tgtX > 0;
// 칸마다 (그 칸 − 지금 배수 칸) 거래별 차이 → 평균 · 짝지은 t. 평균이 같으면 덜 바꾸는 칸 먼저
function exitStats(pairs, base) {
  const by = {}, moved = r => (r.s !== base.s) + (r.t !== base.t);
  for (const p of pairs) for (const [k, d] of Object.entries(p.d)) (by[k] ||= []).push(d);
  return Object.entries(by).map(([k, ds]) => { const [s, t] = k.split('|').map(Number), avg = mean(ds); return { k, s, t, n: ds.length, avg: +avg.toFixed(3), tt: ds.length > 1 ? tOf(avg, Math.sqrt(vari(ds) / ds.length)) : 0 }; }).sort((a, b) => b.avg - a.avg || moved(a) - moved(b));
}
export function exitTable(m = exitSims(), cur = knobs('BLITZ')) {
  const vs = Object.entries(m).sort(([a], [b]) => a < b ? -1 : 1).map(([, v]) => v).filter(usable).slice(-TUNE.exit.recent);
  const bs = r05(cur.stopX), bt = r05(cur.tgtX), pairs = [];
  for (const v of vs) {
    const cs = cellsOf(v), b = cs.find(c => c.s === bs && c.t === bt);
    if (b) pairs.push({ base: b.pct, d: Object.fromEntries(cs.filter(c => c !== b).map(c => [`${c.s}|${c.t}`, c.pct - b.pct])) }); // 지금 배수 칸이 있는 거래만 비교
  }
  return { n: vs.length, used: pairs.length, pairs, rows: exitStats(pairs, { s: bs, t: bt }), base: pairs.length ? { s: bs, t: bt, avg: +mean(pairs.map(p => p.base)).toFixed(3) } : null };
}
export function tuneExit(cur = knobs('BLITZ'), m = exitSims(), since = 0) {
  const E = TUNE.exit, no = why => ({ who: 'BLITZ', change: null, why });
  if (since) { // 바꾼 뒤엔 새 배수로 산 거래가 20건 모일 때까지 기다림 (예전 배수 기록으로 또 한 칸 밀지 않게)
    const n = Object.values(m).filter(v => usable(v) && v.op >= since && v.kn.stopX === cur.stopX && v.kn.tgtX === cur.tgtX).length;
    if (n < E.minNew) return { ...no(`손절·목표 바꾼 뒤 새 거래 ${n}/${E.minNew}건 (모이면 다시 판단)`), wait: true };
  }
  const t = exitTable(m, cur);
  if (t.used < E.minN) return no(`지금 배수로 다시 돌린 거래 ${t.used}/${E.minN}건 (모이면 조정)`);
  const [a, b] = split3(t.pairs), old = exitStats(a, t.base), best = old.find(r => r.avg >= E.minGain && r.tt >= E.minT);
  if (!best) return no(`지금 손절·목표가 가장 나음 (거래당 ${t.base.avg}%, ${t.used}건)`);
  const h = exitStats(b, t.base).find(r => r.k === best.k);
  if (!(h?.avg > 0 && h.tt >= TUNE.holdT)) return no(`손절 ×${best.s} · 목표 ×${best.t}가 앞 거래 ${a.length}건에선 나았지만 최근 ${b.length}건에선 확인 안 됨 → 그대로`);
  // 한 번에 하나만: 더 차이가 나는 쪽 (손절 아니면 목표) 한 칸, 더 좋았던 절대 배수를 넘어가진 않음
  const { s: bs, t: bt } = t.base, sRow = old.find(r => r.s === best.s && r.t === bt), tRow = old.find(r => r.s === bs && r.t === best.t);
  const key = best.s !== bs && (best.t === bt || (sRow?.avg ?? -9) >= (tRow?.avg ?? -9)) ? 'stopX' : 'tgtX';
  const goal = key === 'stopX' ? best.s : best.t, spec = KNOBS.BLITZ[key], x = cur[key];
  const to = +Math.max(spec.min, Math.min(spec.max, goal > x ? Math.min(x * (1 + TUNE.step), goal) : Math.max(x * (1 - TUNE.step), goal))).toFixed(2);
  if (to === x) return no(`${spec.label} 이미 범위 끝 (${to})`);
  return { who: 'BLITZ', change: { key, from: x, to, gain: best.avg, avg: +(t.base.avg + best.avg).toFixed(3), n: best.n, t: best.tt },
    why: `${spec.label} ${x} → ${to}: 지금 배수로 산 거래 ${t.used}건을 다시 돌리면 손절 ×${best.s} · 목표 ×${best.t}가 거래당 ${best.avg}%p 나음 (t ${best.tt}, 최근 ${b.length}건에서도 같은 방향)` };
}

// 바꾼 뒤 새 기록이 이전보다 나쁘면 되돌림 (분석가 · 리스크 팀. 성안은 새 거래 20건 뒤 다음 조정이 다시 판단)
export function checkRevert(preds, st) {
  const out = [];
  for (const who of Object.keys(SCORERS)) {
    const b = st.base?.[who]; if (!b) continue;
    if (who === 'TARO_CODE') { const r = taroRevert(preds, b, st); if (r) out.push(r); continue; } // 💰 돈 기준으로 확인
    const fresh = preds.filter(p => p.src === who && p.hit != null && !p.expired && Date.parse(p.at) >= b.at);
    if (fresh.length < TUNE.revertN) continue;
    const hit = +(fresh.filter(p => p.hit).length / fresh.length * 100).toFixed(1);
    if (hit < b.hitBefore - TUNE.revertDrop) out.push({ who, key: b.key, to: b.from, from: b.to, why: `${KNOBS[who][b.key].label} ${b.to} → ${b.from} 되돌림: 바꾼 뒤 ${fresh.length}건 적중 ${hit}% (바꾸기 전 ${b.hitBefore}%)` });
    else delete st.base[who]; // 충분히 확인됨
  }
  // 리스크 팀: 바꾼 뒤 새 후보에서 걸린 쪽이 오히려 더 나았으면(가름 < 0) 되돌림
  const b = st.base?.RISK;
  if (b) {
    const fresh = riskTuneRows(preds, 1e9).filter(p => Date.parse(p.at) >= b.at);
    if (fresh.length >= TUNE.risk.revertN) {
      const r = riskSep(fresh, b.key, knobs('RISK', st));
      if (r.on >= TUNE.risk.revertFlag && r.sep < 0) out.push({ who: 'RISK', key: b.key, to: b.from, from: b.to, why: `${KNOBS.RISK[b.key].label} ${b.to} → ${b.from} 되돌림: 바꾼 뒤 ${fresh.length}건에서 걸린 후보가 오히려 ${-r.sep}%p 나았음` });
      else if (r.on >= TUNE.risk.revertFlag || fresh.length >= TUNE.risk.revertN * 3) delete st.base.RISK; // 걸린 후보가 드물어도 3배 쌓이면 확인 끝 (영영 잠기지 않게)
    }
  }
  return out;
}

// 거래 3번마다 한 번: 조정 실행 → 저장. 돌려줌: 이번에 바뀐 것들
export function runTune(preds, tradeN, now = Date.now()) {
  const st = tuneState();
  if (tradeN - (st.lastN || 0) < TUNE.every) return null;
  st.knobs ||= {}; st.base ||= {}; st.log ||= [];
  const changed = [], at = new Date(now).toISOString();
  for (const r of checkRevert(preds, st)) {
    st.knobs[r.who] = { ...knobs(r.who, st), [r.key]: r.to }; delete st.base[r.who];
    st.log.unshift({ at, who: r.who, key: r.key, from: r.from, to: r.to, why: r.why, revert: true }); changed.push(r);
  }
  const results = [];
  // 지난번 바꾼 기준을 아직 확인 중이면 그 직원은 이번에 안 건드림 (확인 전에 또 바꾸면 무엇 때문에 좋아졌는지 모름)
  const pending = who => { const b = st.base[who]; if (!b) return null; if (who === 'TARO_CODE') return taroPending(b); const n = who === 'RISK' ? riskTuneRows(preds, 1e9).filter(p => Date.parse(p.at) >= b.at).length : preds.filter(p => p.src === who && p.hit != null && !p.expired && Date.parse(p.at) >= b.at).length; return { who, change: null, why: `${KNOBS[who][b.key].label} ${b.from} → ${b.to} 확인 중 (바꾼 뒤 새 기록 ${n}/${who === 'RISK' ? TUNE.risk.revertN : TUNE.revertN}건)` }; };
  const taroPending = b => { const G = taroAfter(preds, b); return { who: 'TARO_CODE', change: null, why: `💰 ${KNOBS.TARO_CODE[b.key].label} ${b.from} → ${b.to} 확인 중 (바꾼 뒤 새 회의 ${G.length}/${TARO_TUNE.revertN}번 · 2시간 칸 ${blocksOf(G)}/${TARO_TUNE.revertB}개)` }; };
  for (const who of Object.keys(SCORERS)) {
    if (changed.some(c => c.who === who)) continue;
    const p = pending(who); if (p) { results.push(p); continue; }
    const r = tuneAnalyst(preds, who, knobs(who, st)); results.push(r);
    if (r.change) {
      st.knobs[who] = { ...knobs(who, st), [r.change.key]: r.change.to };
      st.base[who] = { at: now, key: r.change.key, from: r.change.from, to: r.change.to, hitBefore: r.base.hit };
      st.log.unshift({ at, who, key: r.change.key, from: r.change.from, to: r.change.to, why: r.why }); changed.push({ who, ...r.change, why: r.why });
    }
  }
  const pr = !changed.some(c => c.who === 'RISK') && pending('RISK');
  if (pr) results.push(pr);
  else if (!changed.some(c => c.who === 'RISK')) {
    const r = tuneRisk(preds, knobs('RISK', st)); results.push(r);
    if (r.change) {
      st.knobs.RISK = { ...knobs('RISK', st), [r.change.key]: r.change.to };
      st.base.RISK = { at: now, key: r.change.key, from: r.change.from, to: r.change.to };
      st.log.unshift({ at, who: 'RISK', key: r.change.key, from: r.change.from, to: r.change.to, why: r.why }); changed.push({ who: 'RISK', ...r.change, why: r.why });
    }
  }
  const e = tuneExit(knobs('BLITZ', st), exitSims(), st.base.BLITZ?.at || 0); results.push(e);
  if (!e.wait) delete st.base.BLITZ; // 새 거래 20건 모임 → 확인 끝
  if (e.change) {
    st.knobs.BLITZ = { ...knobs('BLITZ', st), [e.change.key]: e.change.to }; st.base.BLITZ = { at: now, key: e.change.key, from: e.change.from, to: e.change.to };
    st.log.unshift({ at, who: 'BLITZ', key: e.change.key, from: e.change.from, to: e.change.to, why: e.why }); changed.push({ who: 'BLITZ', ...e.change, why: e.why });
  }
  st.lastN = tradeN; st.lastAt = at; st.last = results.map(r => ({ who: r.who, why: r.why }));
  st.log = st.log.slice(0, TUNE.keepLog);
  save('tune', st);
  return changed;
}
export const resetTune = () => save('tune', { knobs: {}, log: [], lastN: tuneState().lastN || 0, base: {} });
export const knobTable = (st = tuneState()) => Object.keys(KNOBS).map(who => ({ who, name: WHO_KO[who], rows: Object.entries(KNOBS[who]).map(([key, s]) => ({ key, label: s.label, v: knobs(who, st)[key], def: knobDefaults(who)[key] })) }));
