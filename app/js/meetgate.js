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
};

// 최근 회의 후보 성적 → 문턱을 켤지
export function gateState(rows, P = GATE) {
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
