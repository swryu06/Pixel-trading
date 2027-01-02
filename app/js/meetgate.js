// 🚪 회의 문턱 (⚡스캘핑 정기 회의만, AI 0원 코드 판단)
//  시완 채점 기록(simcal: 회의 후보가 30분 뒤 실제로 얼마나 움직였나)을 보고,
//  최근 회의 후보 성적이 마이너스면 "이미 많이 오른(쫓아 사야 하는) 후보"는 회의에 올리지 않음.
//  남는 후보가 없으면 그 정기 회의는 열지 않음 → AI 비용 0원.
//  후보 성적이 플러스로 돌아서면 문턱은 저절로 풀림. 지금 분석 버튼·앞당긴 회의(돌파·업비트·상장·급등)는 문턱 없음.
export const GATE = {
  minN: 30,          // 채점된 회의 후보가 이만큼 쌓여야 판단 (그 전엔 문턱 없음)
  recent: 60,        // 최근 이만큼으로 평균
  ret30Max: 1.0,     // 30분 사이 이미 +1% 넘게 오른 후보는 추격
  vwapMax: 0.8,      // 1시간 평균 거래가(VWAP)보다 0.8% 넘게 위면 추격
  rsiMax: 68,        // 5분봉 RSI 68 이상이면 과열
  premN: 30,         // 🎯 쫓는 후보 vs 나머지 비교: 양쪽 다 이만큼(규칙대로 팔았으면 채점) 있어야 판단 (그 전엔 예전처럼 뺌)
  premT: 1,          //  쫓는 후보가 나머지보다 못하다는 t 가 이만큼 넘어야 계속 뺌
  premLast: 600,     //  최근 회의 후보 이만큼에서 비교
};
const sg = v => `${v > 0 ? '+' : ''}${v}`;
// 두 묶음 평균 차이(a − b)의 Welch t (흩어짐이 0이면 ±99)
export function welchT(a, b) {
  if (a.length < 2 || b.length < 2) return null;
  const m = x => x.reduce((s, v) => s + v, 0) / x.length, ma = m(a), mb = m(b), v = (x, mx) => x.reduce((s, y) => s + (y - mx) ** 2, 0) / (x.length - 1);
  const se = Math.sqrt(v(a, ma) / a.length + v(b, mb) / b.length), d = ma - mb;
  return se > 1e-9 ? +Math.max(-99, Math.min(99, d / se)).toFixed(2) : d > 1e-9 ? 99 : d < -1e-9 ? -99 : 0;
}
// 🔧 v199 줄 하나의 '팔았으면' 값: 새 줄(pg)은 실제 계획으로 판 ln (📐 자리 코인은 자리 계획) · 예전 줄은 anNet(없으면 xn) · 채점 전이면 null
export const netOf = r => (Number.isFinite(r?.ln) ? r.ln : r?.pg ? null : Number.isFinite(r?.anNet) ? r.anNet : Number.isFinite(r?.xn) ? r.xn : null);
// 🎯 쫓는 후보(ch, 기록할 때 문턱 전에 남김)가 나머지보다 '규칙대로 팔았으면'(netOf)이 정말 못한가
//  ok: true 못함(계속 뺌) · false 못하지 않음(빼지 않음) · null 기록이 모자람 (🔧 v199: 이때는 안 뺌 · 예전엔 뺐는데 그러면 쫓는 후보 기록이 안 쌓여 영영 판단을 못 했음)
export function chasePremise(rows, P = GATE) {
  const x = (rows || []).filter(r => r.picked && (r.ch === 1 || r.ch === 0) && netOf(r) != null && !r.expired).slice(-(P.premLast ?? 600));
  const c = x.filter(r => r.ch === 1).map(netOf), o = x.filter(r => r.ch === 0).map(netOf), N = P.premN ?? 30;
  const avg = a => a.length ? +(a.reduce((s, v) => s + v, 0) / a.length).toFixed(3) : null, t = welchT(o, c);
  const ok = c.length < N || o.length < N ? null : avg(c) < avg(o) && t >= (P.premT ?? 1);
  return { n1: c.length, n0: o.length, a1: avg(c), a0: avg(o), t, ok };
}
// 🔧 v199 회의 후보가 안 고른 코인보다 정말 못한가: 스캔마다 (고른 평균 · 안 고른 평균) → 두 묶음 Welch t (스캔 하나가 여러 줄로 무게를 더 갖지 않게)
//  ok: true 못함 · false 못하지 않음 · null 스캔이 모자람 (양쪽 premN 스캔↑)
export function pickVsRest(rows, P = GATE, val = netOf) {
  const by = new Map();
  for (const r of (rows || []).filter(r => !r.expired && val(r) != null).slice(-(P.premLast ?? 600) * 4)) { const k = String(r.at); if (!by.has(k)) by.set(k, [[], []]); by.get(k)[r.picked ? 0 : 1].push(val(r)); }
  const mean = a => a.reduce((s, v) => s + v, 0) / a.length, A = [], B = [];
  for (const [a, b] of by.values()) { if (a.length) A.push(mean(a)); if (b.length) B.push(mean(b)); }
  const N = P.premN ?? 30, avg = a => a.length ? +mean(a).toFixed(3) : null, t = welchT(B, A);
  return { nA: A.length, nB: B.length, a: avg(A), b: avg(B), t, ok: A.length < N || B.length < N ? null : avg(A) < avg(B) && t >= (P.premT ?? 1) };
}
// 최근 회의 후보 성적 → 문턱을 켤지
//  o.net (⚙ gateNet 켬): 판단을 '규칙대로 팔았으면'(netOf · 🔧 v199 새 줄은 실제 계획 ln, 비용 뺌)으로. 채점이 minN건 안 되면 30분 뒤 가격 − 왕복 비용(r.rt, 없으면 o.rt)으로
//   🔧 v199: 켬 = 평균 마이너스 + 회의 후보가 안 고른 코인보다 정말 못함(pickVsRest · 스캔 평균 · t ≥ 1) · 뺌(cut) = 쫓는 후보가 나머지보다 정말 못함(chasePremise true)일 때만
//   o.net 이 없으면 예전 그대로 (30분 뒤 가격 평균)
export function gateState(rows, P = GATE, o = {}) {
  if (o.net) {
    const pk = (rows || []).filter(r => r.picked && !r.expired), an = pk.filter(r => netOf(r) != null).slice(-P.recent), prem = chasePremise(rows, P), vs = pickVsRest(rows, P);
    const base = { cut: prem.ok === true, prem, vs };
    if (an.length >= P.minN) {
      const avg = +(an.reduce((s, r) => s + netOf(r), 0) / an.length).toFixed(3);
      return { ...base, on: avg < 0 && vs.ok === true, n: an.length, avg, lab: 'an', why: `최근 회의 후보 ${an.length}건을 규칙대로 팔았으면 평균 ${sg(avg)}% (비용 뺌)${vs.ok === true ? ` · 안 고른 코인(${sg(vs.b)}%)보다 못함` : vs.ok === false ? ` · 안 고른 코인(${sg(vs.b)}%)보다 못하지 않음 → 문턱 안 켬` : ' · 안 고른 코인과 비교할 기록이 모자라 문턱 안 켬'}` };
    }
    const done = pk.filter(r => r.ret30 != null).slice(-P.recent);
    if (done.length < P.minN) return { ...base, on: false, n: done.length, avg: null, lab: 'ret', why: `회의 후보 채점 ${done.length}/${P.minN}건이라 아직 문턱 없음` };
    const avg = +(done.reduce((s, r) => s + r.ret30 - (Number.isFinite(r.rt) ? r.rt : o.rt || 0), 0) / done.length).toFixed(2);
    const vr = pickVsRest(rows, P, r => (r.ret30 != null ? r.ret30 - (Number.isFinite(r.rt) ? r.rt : o.rt || 0) : null)); // 같은 잣대(30분 뒤 − 비용)로 안 고른 코인과
    return { ...base, vs: vr, on: avg < 0 && vr.ok === true, n: done.length, avg, lab: 'ret', why: `최근 회의 후보 ${done.length}건이 30분 뒤 비용 빼고 평균 ${sg(avg)}%` };
  }
  const done = (rows || []).filter(r => r.picked && r.ret30 != null && !r.expired).slice(-P.recent);
  if (done.length < P.minN) return { on: false, n: done.length, avg: null, why: `회의 후보 채점 ${done.length}/${P.minN}건이라 아직 문턱 없음` };
  const avg = +(done.reduce((s, r) => s + r.ret30, 0) / done.length).toFixed(2);
  return { on: avg < 0, n: done.length, avg, why: `최근 회의 후보 ${done.length}건이 30분 뒤 평균 ${avg > 0 ? '+' : ''}${avg}%` };
}

// 후보 하나가 "쫓아 사는" 자리인지 (이유 문장, 아니면 '')
//  🔧 v199: 📐 반등형 자리(과매도·지지·볼린저 하단·스토캐스틱·스프링)는 1시간 하락 추세가 자리 모양 그 자체라 안 셈
export const REBOUND_SU = Object.freeze(['os', 'sr', 'mr', 'sx', 'sp']);
export function chaseWhy(p, P = GATE) {
  const sf = p?.sf || {}, f = p?.f || {};
  if (f.trend1h === 'down' && !REBOUND_SU.includes(p?.su?.id)) return '1시간 하락 추세';
  if (sf.ret30m != null && sf.ret30m > P.ret30Max) return `30분 사이 +${sf.ret30m}% 이미 오름`;
  if (sf.vsVwap60mPct != null && sf.vsVwap60mPct > P.vwapMax) return `1시간 평균가보다 +${sf.vsVwap60mPct}% 위`;
  if (sf.m5?.rsi14 != null && sf.m5.rsi14 >= P.rsiMax) return `5분봉 RSI ${sf.m5.rsi14} 과열`;
  return '';
}

// 문턱 적용: { keep: 회의에 올릴 후보, cut: [[후보, 이유]] }
//  🔧 v199 keepFn(p): true 면 안 뺌 (📐 기대 문턱을 넘은 자리 · 그 자리 1년 성적이 이미 추격·과열을 셈)
// 🪑 v228.278 새 회의에서는 이 문턱을 안 씀 (대표님 결정) · 이미 많이 오른 코인은 새 회의가 코인마다 늘 막음 (simgate hotNow)
export const GOFF = { fn: null };
export function applyGate(picks, P = GATE, keepFn = null) {
  try { if (GOFF.fn?.()) return { keep: [...(picks || [])], cut: [] }; } catch { /* 예전 문턱 그대로 */ }
  const keep = [], cut = [];
  for (const p of picks || []) { let k = false; try { k = !!keepFn?.(p); } catch { k = false; } const w = k ? '' : chaseWhy(p, P); if (w) cut.push([p, w]); else keep.push(p); }
  return { keep, cut };
}
