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
// 🎯 쫓는 후보(ch, 기록할 때 문턱 전에 남김)가 나머지보다 '규칙대로 팔았으면'(anNet)이 정말 못한가
//  ok: true 못함(계속 뺌) · false 못하지 않음(빼지 않음) · null 기록이 모자람(예전처럼 뺌)
export function chasePremise(rows, P = GATE) {
  const x = (rows || []).filter(r => r.picked && (r.ch === 1 || r.ch === 0) && Number.isFinite(r.anNet) && !r.expired).slice(-(P.premLast ?? 600));
  const c = x.filter(r => r.ch === 1).map(r => r.anNet), o = x.filter(r => r.ch === 0).map(r => r.anNet), N = P.premN ?? 30;
  const avg = a => a.length ? +(a.reduce((s, v) => s + v, 0) / a.length).toFixed(3) : null, t = welchT(o, c);
  const ok = c.length < N || o.length < N ? null : avg(c) < avg(o) && t >= (P.premT ?? 1);
  return { n1: c.length, n0: o.length, a1: avg(c), a0: avg(o), t, ok };
}
// 최근 회의 후보 성적 → 문턱을 켤지
//  o.net (⚙ gateNet 켬): 판단을 '규칙대로 팔았으면'(anNet, 비용 뺌)으로. anNet 채점이 minN건 안 되면 30분 뒤 가격 − 왕복 비용(r.rt, 없으면 o.rt)으로
//   + cut: 쫓는 후보를 뺄지 (chasePremise 가 '못하지 않음'이면 false). o.net 이 없으면 예전 그대로 (30분 뒤 가격 평균)
export function gateState(rows, P = GATE, o = {}) {
  if (o.net) {
    const pk = (rows || []).filter(r => r.picked && !r.expired), an = pk.filter(r => Number.isFinite(r.anNet)).slice(-P.recent), prem = chasePremise(rows, P);
    const base = { cut: prem.ok !== false, prem };
    if (an.length >= P.minN) {
      const avg = +(an.reduce((s, r) => s + r.anNet, 0) / an.length).toFixed(3);
      return { ...base, on: avg < 0, n: an.length, avg, lab: 'an', why: `최근 회의 후보 ${an.length}건을 규칙대로 팔았으면 평균 ${sg(avg)}% (비용 뺌)` };
    }
    const done = pk.filter(r => r.ret30 != null).slice(-P.recent);
    if (done.length < P.minN) return { ...base, on: false, n: done.length, avg: null, lab: 'ret', why: `회의 후보 채점 ${done.length}/${P.minN}건이라 아직 문턱 없음` };
    const avg = +(done.reduce((s, r) => s + r.ret30 - (Number.isFinite(r.rt) ? r.rt : o.rt || 0), 0) / done.length).toFixed(2);
    return { ...base, on: avg < 0, n: done.length, avg, lab: 'ret', why: `최근 회의 후보 ${done.length}건이 30분 뒤 비용 빼고 평균 ${sg(avg)}%` };
  }
  const done = (rows || []).filter(r => r.picked && r.ret30 != null && !r.expired).slice(-P.recent);
  if (done.length < P.minN) return { on: false, n: done.length, avg: null, why: `회의 후보 채점 ${done.length}/${P.minN}건이라 아직 문턱 없음` };
  const avg = +(done.reduce((s, r) => s + r.ret30, 0) / done.length).toFixed(2);
  return { on: avg < 0, n: done.length, avg, why: `최근 회의 후보 ${done.length}건이 30분 뒤 평균 ${avg > 0 ? '+' : ''}${avg}%` };
}

// 후보 하나가 "쫓아 사는" 자리인지 (이유 문장, 아니면 '')
export function chaseWhy(p, P = GATE) {
  const sf = p?.sf || {}, f = p?.f || {};
  if (f.trend1h === 'down') return '1시간 하락 추세';
  if (sf.ret30m != null && sf.ret30m > P.ret30Max) return `30분 사이 +${sf.ret30m}% 이미 오름`;
  if (sf.vsVwap60mPct != null && sf.vsVwap60mPct > P.vwapMax) return `1시간 평균가보다 +${sf.vsVwap60mPct}% 위`;
  if (sf.m5?.rsi14 != null && sf.m5.rsi14 >= P.rsiMax) return `5분봉 RSI ${sf.m5.rsi14} 과열`;
  return '';
}

// 문턱 적용: { keep: 회의에 올릴 후보, cut: [[후보, 이유]] }
export function applyGate(picks, P = GATE) {
  const keep = [], cut = [];
  for (const p of picks || []) { const w = chaseWhy(p, P); if (w) cut.push([p, w]); else keep.push(p); }
  return { keep, cut };
}
