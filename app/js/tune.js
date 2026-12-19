// 🔧 코드 직원 자동 조정 (AI 0원): 거래 3번마다 재윤 · 헌재 · 민재(코드) · 성안의 기준 숫자를 지난 기록으로 다시 채점해서 조금씩 조정
//  · 분석가(재윤·헌재·민재 코드): 회의 때 본 실제 숫자(inp)를 기준만 바꿔 다시 점수 → 1시간 뒤 실제 방향과 맞는 비율(적중률)
//  · 성안: 끝난 스캘핑 거래마다 손절 ×0.8/1/1.25 · 목표 ×0.8/1/1.25 로 1분봉에 다시 돌린 결과(exitSim) 평균
//  안전장치: 기록이 충분할 때만 (분석가 방향 예측 30건 · 거래 20건) · 한 번에 기준 하나만 · 한 칸(×0.85/×1.15)씩 · 정해진 범위 안 ·
//   적중률 3%p(성안은 거래당 0.05%p) 넘게 나을 때만 · 예측 수가 30% 넘게 줄면 안 바꿈(가끔만 말해서 적중률 올리는 꼼수 방지) ·
//   바꾼 뒤 새 기록 15건이 이전보다 5%p 넘게 나쁘면 되돌림
import { load, save } from './store.js';
import { KNOBS, knobs, knobDefaults, dianaScore, leviScore, taroScore, riskRows } from './codecrew.js';
import { tapeScore } from './tape.js';
import { simTrade } from './backtest.js';

export const TUNE = { risk: { minN: 40, recent: 200, minFlag: 8, minGain: 0.05, minSep: 0.1, revertN: 30, revertFlag: 5 }, every: 3, minDir: 30, minGain: 3, minCover: 0.7, step: 0.15, recent: 120, revertN: 15, revertDrop: 5, exit: { minN: 20, recent: 60, minGain: 0.05, grid: [0.8, 1, 1.25] }, keepLog: 40 };
const SCORERS = { DIANA: dianaScore, LEVI: leviScore, TARO_CODE: taroScore, TAPE: (m, K) => tapeScore(m, K) };
export const WHO_KO = { DIANA: '재윤', LEVI: '헌재', TARO_CODE: '민재(코드)', TAPE: '하준', RISK: '리스크 팀(태오·서진·민호)', BLITZ: '성안' };

export const tuneState = () => load('tune', { knobs: {}, log: [], lastN: 0, base: {} });
const round = (x, k) => { const d = Math.abs(KNOBS[k.who][k.key].v) < 1 ? 3 : 2; return +x.toFixed(d); };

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

export function tuneAnalyst(preds, who, cur = knobs(who)) {
  const rows = tuneRows(preds, who), base = rescore(rows, who, cur);
  if (base.dec < TUNE.minDir) return { who, change: null, base, why: `방향 예측 ${base.dec}/${TUNE.minDir}건 (모이면 조정)` };
  let best = null;
  for (const [key, spec] of Object.entries(KNOBS[who])) {
    for (const m of [1 - TUNE.step, 1 + TUNE.step]) {
      const v = round(Math.max(spec.min, Math.min(spec.max, cur[key] * m)), { who, key });
      if (v === cur[key]) continue;
      const r = rescore(rows, who, { ...cur, [key]: v });
      if (r.hit == null || r.dec < TUNE.minDir || r.said < base.said * TUNE.minCover) continue;
      const gain = r.hit - base.hit;
      if (gain >= TUNE.minGain && (!best || gain > best.gain)) best = { key, from: cur[key], to: v, gain: +gain.toFixed(1), hit: r.hit, dec: r.dec };
    }
  }
  if (!best) return { who, change: null, base, why: `지금 기준이 가장 나음 (적중 ${base.hit}%, ${base.dec}건)` };
  return { who, change: best, base, why: `${KNOBS[who][best.key].label} ${best.from} → ${best.to}: 최근 ${base.dec}건 다시 채점하면 적중 ${base.hit}% → ${best.hit}%` };
}

// ── 리스크 팀(태오·서진·민호 공통 위험 점검표): 기준마다 '걸린 후보'가 '안 걸린 후보'보다 실제로 얼마나 나빴나(규칙대로 팔았으면 수익, xr)
//  가름 = 안 걸린 평균 − 걸린 평균 (클수록 위험을 잘 가려냄). 걸린 후보 8건 · 안 걸린 8건 이상일 때만, 0.05%p 넘게 나아질 때 한 칸
const RISK_CODE = { sell: 'sell_pressure', chase15: 'chasing_top', rsiHot: 'chasing_top', spread: 'thin_book', wall: 'resistance', down60: 'downtrend', btc: 'btc_drop' };
export const riskTuneRows = (preds, recent = TUNE.risk.recent) => preds.filter(p => p.src === 'TEAM' && p.rk && Number.isFinite(p.xr) && !p.expired).slice(-recent);
const mean = xs => xs.reduce((s, v) => s + v, 0) / xs.length;
export function riskSep(rows, key, K) {
  const code = RISK_CODE[key], on = [], off = [];
  for (const r of rows) (riskRows(r.rk, K).some(c => c.code === code && c.on) ? on : off).push(r.xr);
  return { on: on.length, off: off.length, sep: on.length && off.length ? +(mean(off) - mean(on)).toFixed(3) : null };
}
export function tuneRisk(preds, cur = knobs('RISK')) {
  const rows = riskTuneRows(preds), R = TUNE.risk;
  if (rows.length < R.minN) return { who: 'RISK', change: null, why: `채점된 후보 ${rows.length}/${R.minN}건 (모이면 조정)` };
  let best = null;
  for (const [key, spec] of Object.entries(KNOBS.RISK)) {
    const b = riskSep(rows, key, cur), base = b.on >= R.minFlag && b.off >= R.minFlag ? b.sep : 0;
    for (const m of [1 - TUNE.step, 1 + TUNE.step]) {
      const v = round(Math.max(spec.min, Math.min(spec.max, cur[key] * m)), { who: 'RISK', key });
      if (v === cur[key]) continue;
      const r = riskSep(rows, key, { ...cur, [key]: v });
      if (r.on < R.minFlag || r.off < R.minFlag || r.sep < R.minSep) continue;
      const gain = r.sep - base;
      if (gain >= R.minGain && (!best || gain > best.gain)) best = { key, from: cur[key], to: v, gain: +gain.toFixed(3), sep: r.sep, sepBefore: base, on: r.on };
    }
  }
  if (!best) return { who: 'RISK', change: null, why: `지금 기준이 가장 나음 (후보 ${rows.length}건)` };
  return { who: 'RISK', change: best, why: `${KNOBS.RISK[best.key].label} ${best.from} → ${best.to}: 최근 ${rows.length}건에서 걸린 후보가 안 걸린 후보보다 ${best.sepBefore}%p → ${best.sep}%p 더 나빴음 (걸림 ${best.on}건)` };
}

// ── 성안: 끝난 거래마다 손절·목표 배수 9가지를 1분봉으로 다시 돌린 결과 ─────────
export const exitSims = () => load('exitSim', {});
export function exitSimFor(t, bars, rtPct, beR = 1) {
  const start = Date.parse(t.opened);
  if (!start || !(t.stopPct0 > 0) || !(t.targetPct0 > 0) || !(t.entry > 0)) return null;
  const out = {};
  for (const sx of TUNE.exit.grid) for (const tx of TUNE.exit.grid) {
    const r = simTrade(bars, t.entry, start, { stopPct: t.stopPct0 * sx, targetPct: t.targetPct0 * tx, rtPct, beR });
    if (!r) return null; out[`${sx}|${tx}`] = r.pct;
  }
  return out;
}
export function saveExitSim(key, v) { const m = exitSims(); m[key] = v; const ks = Object.keys(m).sort(); for (const k of ks.slice(0, Math.max(0, ks.length - 300))) delete m[k]; save('exitSim', m); }
export function exitTable(m = exitSims()) {
  const vs = Object.entries(m).sort(([a], [b]) => a < b ? -1 : 1).map(([, v]) => v).filter(v => v && v !== 'x').slice(-TUNE.exit.recent);
  const rows = Object.keys(vs[0] || {}).map(k => { const [sx, tx] = k.split('|').map(Number); return { sx, tx, avg: +(vs.reduce((s, v) => s + v[k], 0) / vs.length).toFixed(3) }; }).sort((a, b) => b.avg - a.avg);
  return { n: vs.length, rows, base: rows.find(r => r.sx === 1 && r.tx === 1) || null };
}
export function tuneExit(cur = knobs('BLITZ'), m = exitSims()) {
  const t = exitTable(m);
  if (t.n < TUNE.exit.minN || !t.base) return { who: 'BLITZ', change: null, why: `다시 돌린 거래 ${t.n}/${TUNE.exit.minN}건 (모이면 조정)` };
  const best = t.rows[0];
  if (best.sx === 1 && best.tx === 1 || best.avg - t.base.avg < TUNE.exit.minGain) return { who: 'BLITZ', change: null, why: `지금 손절·목표가 가장 나음 (거래당 ${t.base.avg}%, ${t.n}건)` };
  // 한 번에 하나만: 더 차이가 나는 쪽 (손절 아니면 목표) 한 칸
  const sxRow = t.rows.find(r => r.sx === best.sx && r.tx === 1), txRow = t.rows.find(r => r.sx === 1 && r.tx === best.tx);
  const key = best.sx !== 1 && (best.tx === 1 || (sxRow?.avg ?? -9) >= (txRow?.avg ?? -9)) ? 'stopX' : 'tgtX';
  const dir = (key === 'stopX' ? best.sx : best.tx) > 1 ? 1 + TUNE.step : 1 - TUNE.step, spec = KNOBS.BLITZ[key];
  const to = +Math.max(spec.min, Math.min(spec.max, cur[key] * dir)).toFixed(2);
  if (to === cur[key]) return { who: 'BLITZ', change: null, why: `${spec.label} 이미 범위 끝 (${to})` };
  const gain = +(best.avg - t.base.avg).toFixed(3);
  return { who: 'BLITZ', change: { key, from: cur[key], to, gain, avg: best.avg }, why: `${spec.label} ${cur[key]} → ${to}: 최근 ${t.n}건을 다시 돌리면 손절 ×${best.sx} · 목표 ×${best.tx}가 거래당 ${t.base.avg}% → ${best.avg}%` };
}

// 바꾼 뒤 새 기록이 이전보다 나쁘면 되돌림 (분석가만: 성안은 다음 조정이 다시 판단)
export function checkRevert(preds, st) {
  const out = [];
  for (const who of Object.keys(SCORERS)) {
    const b = st.base?.[who]; if (!b) continue;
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
      else if (r.on >= TUNE.risk.revertFlag) delete st.base.RISK;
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
  for (const who of Object.keys(SCORERS)) {
    if (changed.some(c => c.who === who)) continue;
    const r = tuneAnalyst(preds, who, knobs(who, st)); results.push(r);
    if (r.change) {
      st.knobs[who] = { ...knobs(who, st), [r.change.key]: r.change.to };
      st.base[who] = { at: now, key: r.change.key, from: r.change.from, to: r.change.to, hitBefore: r.base.hit };
      st.log.unshift({ at, who, key: r.change.key, from: r.change.from, to: r.change.to, why: r.why }); changed.push({ who, ...r.change, why: r.why });
    }
  }
  if (!changed.some(c => c.who === 'RISK')) {
    const r = tuneRisk(preds, knobs('RISK', st)); results.push(r);
    if (r.change) {
      st.knobs.RISK = { ...knobs('RISK', st), [r.change.key]: r.change.to };
      st.base.RISK = { at: now, key: r.change.key, from: r.change.from, to: r.change.to };
      st.log.unshift({ at, who: 'RISK', key: r.change.key, from: r.change.from, to: r.change.to, why: r.why }); changed.push({ who: 'RISK', ...r.change, why: r.why });
    }
  }
  const e = tuneExit(knobs('BLITZ', st)); results.push(e);
  if (e.change) { st.knobs.BLITZ = { ...knobs('BLITZ', st), [e.change.key]: e.change.to }; st.log.unshift({ at, who: 'BLITZ', key: e.change.key, from: e.change.from, to: e.change.to, why: e.why }); changed.push({ who: 'BLITZ', ...e.change, why: e.why }); }
  st.lastN = tradeN; st.lastAt = at; st.last = results.map(r => ({ who: r.who, why: r.why }));
  st.log = st.log.slice(0, TUNE.keepLog);
  save('tune', st);
  return changed;
}
export const resetTune = () => save('tune', { knobs: {}, log: [], lastN: tuneState().lastN || 0, base: {} });
export const knobTable = (st = tuneState()) => Object.keys(KNOBS).map(who => ({ who, name: WHO_KO[who], rows: Object.entries(KNOBS[who]).map(([key, s]) => ({ key, label: s.label, v: knobs(who, st)[key], def: knobDefaults(who)[key] })) }));
