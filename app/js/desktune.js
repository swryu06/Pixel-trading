// 🔧 v228.45 유진 신호 기준 자동 조정 (코드 · AI 0원 · ⚙ yjTune 'auto' 기본 | 'shadow' | 'off')
//  신호 종류마다 핵심 기준 하나씩 (desk.js 가 쓰는 값):
//   B 체결 쏠림 매수 비율 분위(p80) · C 호가 매수 우위 분위(p75) · E 눌림 1분 RSI 상한(25)
//   👀 uplead 업비트 30초 오름 %(0.4) · ⚡ flow 매수 비율(0.7) · 거래대금 배수(×3)
//  배움: 채점된 그림자+실전 줄(비용 뺀 net · 줄마다 그때 값 tv)로 · 종류마다 새 줄 10개마다 한 번
//   · 기준 바로 위(통과한 줄) 평균 vs 바로 아래(막힌 줄) 평균 → 막힌 쪽이 + 이고 더 나으면 한 칸 풀고 · 통과한 쪽이 − 면 한 칸 조임
//   · 한쪽 5줄 미만이면 그대로 · 전체 40줄 미만이면 그대로 · 기본의 70% 보다 안 풀고 150% 보다 안 조임 (분위는 0.95 까지)
//  쓰기: 'auto' 만 바뀐 값을 실제 판단에 · 'shadow' 는 배운 값을 보여 주기만 (판단은 기본값) · 'off' 는 배우지도 않음
//  되돌리기: 바뀐 값으로 산 실전(일지 ai.tn 에 그 종류) 최근 20번(10번↑) 손익 % 합 < 0 → 그 종류 기본값 + 3일 안 배움
//  저장: 데스크 상태(deskSt) 안 ds.yjt (서버 모드와 같이 옮겨짐 · 새 저장 칸 없음)
export const TU = Object.freeze({ N: 10, minN: 40, lo: 0.7, hi: 1.5, band: 2, side: 5, revN: 20, revMin: 10, restMs: 3 * 86400e3 });
// 종류 → [{ k 기준 이름, tv 줄에 남긴 값 이름, def 기본, step 한 칸, dir(+1 클수록 엄격 · −1 작을수록 엄격), max }]
export const TUNE_SPEC = Object.freeze({
  // B·C·E: 기준 아래 줄은 다른 신호가 산 줄뿐 (B 만의 그림자 줄 없음) → 조이기만 (noLoose · 기본보다 안 풂)
  B: [{ k: 'q', tv: 'Bq', def: 0.8, step: 0.02, dir: 1, max: 0.95, noLoose: 1 }],
  C: [{ k: 'q', tv: 'Cq', def: 0.75, step: 0.02, dir: 1, max: 0.95, noLoose: 1 }],
  E: [{ k: 'rsi', tv: 'Ersi', def: 25, step: 1, dir: -1, noLoose: 1 }],
  uplead: [{ k: 'x', tv: 'x', def: 0.4, step: 0.05, dir: 1 }],
  flow: [{ k: 'br', tv: 'br', def: 0.7, step: 0.02, dir: 1, max: 0.95 }, { k: 'vm', tv: 'vm', def: 3, step: 0.25, dir: 1 }],
});
export const TUNE_KO = Object.freeze({ B: '체결 쏠림 분위', C: '호가 우위 분위', E: '눌림 RSI', uplead: '👀 업비트 오름%', flow: '⚡ 몰림' });
export const YJ_MODES = Object.freeze(['auto', 'shadow', 'off']);
export const yjModeOf = (cfg, k) => (YJ_MODES.includes(cfg?.[k]) ? cfg[k] : 'auto');
const fin = Number.isFinite;
const r3 = x => +(+x).toFixed(3);
const mean = xs => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const kday = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10);

// 허용 범위: 기본의 70%~150% (분위는 max 까지)
export function tuneBounds(sp) {
  const a = sp.def * TU.lo, b = sp.def * TU.hi;
  const lo = sp.dir > 0 ? a : sp.def / TU.hi, hi = sp.dir > 0 ? b : sp.def / TU.lo; // RSI 처럼 작을수록 엄격: 기본÷1.5 ~ 기본÷0.7
  if (sp.noLoose) return sp.dir > 0 ? [r3(sp.def), r3(Math.min(hi, sp.max ?? Infinity))] : [r3(lo), r3(sp.def)]; // 조이기만
  return [r3(lo), r3(Math.min(hi, sp.max ?? Infinity))];
}
// 한 걸음 (순수): rows [{ net, tv: { [sp.tv]: 값 } }] · cur 지금 기준 → { v, why, a, b, na, nb }
export function tuneStep(rows = [], sp, cur = sp.def) {
  const R = rows.filter(r => fin(r?.net) && fin(r?.tv?.[sp.tv]));
  if (R.length < TU.minN) return { v: cur, why: `줄 ${R.length}/${TU.minN}` };
  const w = TU.band * sp.step, z = r => sp.dir * r.tv[sp.tv], zt = sp.dir * cur;
  const A = R.filter(r => z(r) >= zt - 1e-9 && z(r) < zt + w).map(r => r.net), B = R.filter(r => z(r) < zt - 1e-9 && z(r) >= zt - w).map(r => r.net);
  const a = mean(A), b = mean(B), [lo, hi] = tuneBounds(sp), base = { a: a == null ? null : r3(a), b: b == null ? null : r3(b), na: A.length, nb: B.length };
  if (A.length < TU.side || B.length < TU.side) return { v: cur, why: `바로 위 ${A.length} · 아래 ${B.length}줄 (각 ${TU.side} 필요)`, ...base };
  let v = cur, why = '그대로';
  if (b > 0 && b > a && !sp.noLoose) { v = cur - sp.dir * sp.step; why = `막힌 쪽 ${r3(b)}% > 통과 ${r3(a)}% → 한 칸 풂`; }
  else if (a < 0) { v = cur + sp.dir * sp.step; why = `통과한 쪽 ${r3(a)}% < 0 → 한 칸 조임`; }
  v = r3(Math.max(lo, Math.min(hi, v)));
  return { v, why, ...base };
}
// 실전 되돌리기 셈: 일지 ai.tn 에 이 종류 · from 뒤 · 최근 20번
export function tuneRecent(trades = [], kind, { mode = null, from = 0 } = {}) {
  const T = (trades || []).filter(t => t?.via === 'desk' && fin(t.pct) && !t.gone && String(t.ai?.tn || '').split(',').includes(kind) && (!mode || t.mode === mode) && !(Date.parse(t.at) < (from || 0)))
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-TU.revN);
  const sum = r3(T.reduce((a, t) => a + t.pct, 0));
  return { n: T.length, sum, off: T.length >= TU.revMin && sum < 0 };
}
// 상태 한 종류: { v: { k: 값 }, at: 마지막 걸음 줄 시각, off: { until, sum }, from, log: [[시각, k, 값, 이유]] }
const kindSt = (T, kind) => ((T.k ||= {})[kind] ||= { v: {}, at: 0, from: 0 });
// 지금 판단에 쓸 기준 (auto 이고 쉼 아님 · 아니면 기본)
export function thrOf(T, kind, k, cfg = {}, now = Date.now()) {
  const sp = (TUNE_SPEC[kind] || []).find(s => s.k === k); if (!sp) return null;
  if (yjModeOf(cfg, 'yjTune') !== 'auto') return sp.def;
  const S = T?.k?.[kind]; if (!S || (S.off && now < +S.off.until)) return sp.def;
  const v = S.v?.[k]; if (!fin(v)) return sp.def;
  const [lo, hi] = tuneBounds(sp); return Math.max(lo, Math.min(hi, v)); // 예전에 푼 값도 범위 안으로
}
// 바뀐 값을 쓰는 종류 목록 (일지 ai.tn · 'B,E')
export function tunedKinds(T, cfg = {}, now = Date.now()) {
  if (yjModeOf(cfg, 'yjTune') !== 'auto') return '';
  return Object.keys(TUNE_SPEC).filter(kind => TUNE_SPEC[kind].some(sp => thrOf(T, kind, sp.k, cfg, now) !== sp.def)).join(',');
}
// 걸음 (순수에 가까움 · T 를 고침): rowsOf(kind) → 그 종류 줄 · trades 일지 → { ch, say: [] }
export function tuneTick(T, rowsOf, trades = [], cfg = {}, now = Date.now()) {
  const md = yjModeOf(cfg, 'yjTune'), out = { ch: false, say: [] };
  if (md === 'off') return out;
  for (const kind of Object.keys(TUNE_SPEC)) {
    const S = kindSt(T, kind);
    if (S.off && now >= +S.off.until) { delete S.off; S.from = now; S.at = now; out.ch = true; out.say.push(`🔧 유진 ${TUNE_KO[kind]} 기준 3일 쉼 끝 · 다시 배움`); }
    if (S.off) continue;
    // 되돌리기 (auto 만 · 바뀐 값으로 산 실전)
    if (md === 'auto') {
      const r = tuneRecent(trades, kind, { mode: cfg?.mode || null, from: S.from || 0 });
      if (r.off) { S.v = {}; S.off = { at: now, until: now + TU.restMs, sum: r.sum, n: r.n }; S.at = now; out.ch = true; out.say.push(`🔧 유진 ${TUNE_KO[kind]} 기준으로 산 실전 최근 ${r.n}번 합계 ${r.sum}% → 기본값으로 되돌리고 3일 안 배움`); continue; }
    }
    let R = []; try { R = rowsOf(kind) || []; } catch { R = []; }
    const fresh = R.filter(r => fin(r?.t) && r.t > (S.at || 0) && fin(r.net)).length;
    if (fresh < TU.N) continue;
    S.at = Math.max(...R.map(r => (fin(r?.t) ? r.t : 0))); out.ch = true;
    for (const sp of TUNE_SPEC[kind]) {
      const cur = fin(S.v?.[sp.k]) ? S.v[sp.k] : sp.def, st = tuneStep(R, sp, cur);
      if (st.v !== cur) { (S.v ||= {})[sp.k] = st.v; S.log = [...(S.log || []), [now, sp.k, st.v, st.why]].slice(-10); out.say.push(`🔧 유진 ${TUNE_KO[kind]} 기준 ${sp.k} ${cur} → ${st.v} (${st.why}${md === 'shadow' ? ' · 그림자: 판단은 기본값' : ''})`); }
    }
  }
  return out;
}
// 📋 한 줄: '🔧 유진 기준: B q 0.82 (기본 0.8) · …' (바뀐 것만 · 없으면 모두 기본)
export function tuneLine(T, cfg = {}, now = Date.now()) {
  const md = yjModeOf(cfg, 'yjTune'); if (md === 'off') return '🔧 유진 기준: ⚙ 끔 (모두 기본값)';
  const xs = [];
  for (const kind of Object.keys(TUNE_SPEC)) {
    const S = T?.k?.[kind];
    if (S?.off && now < +S.off.until) { xs.push(`${kind} 기본 (${kday(+S.off.until)}까지 쉼)`); continue; }
    for (const sp of TUNE_SPEC[kind]) { const v = S?.v?.[sp.k]; if (fin(v) && v !== sp.def) xs.push(`${kind} ${sp.k} ${v} (기본 ${sp.def})`); }
  }
  return `🔧 유진 기준${md === 'shadow' ? ' (그림자 · 판단은 기본값)' : ''}: ${xs.length ? xs.join(' · ') : '모두 기본값 (배우는 중)'}`;
}
