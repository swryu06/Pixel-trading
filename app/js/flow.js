// 🌊 v204 실시간 체결 강도: 빗썸 실시간 체결(⚡ v197 웹소켓)의 시장가 매수 쏠림 → 🎯 즉시 회의 새 출처 'flow'
//  최근 60초 시장가 매수 비중 ≥ 70% · 60초 체결 금액 ≥ 평소(그 앞 5~10분 1분 평균)의 3배 · 60초 1천만 원↑ · 체결 5번↑ · 60초 전보다 안 내림
//  지킴은 즉시 회의 그대로 (같은 코인 20분 · 3분 간격 · 1시간 8번 · 막힘) · 판단은 5초 점검 (체결 받을 땐 기록만 · AI 0원 · 요청 0)
export const FLOW = Object.freeze({ winMs: 60e3, keepMs: 11 * 60e3, baseMinMs: 5 * 60e3, buyShare: 0.7, volX: 3, minKRW: 1e7, minN: 5, maxN: 3000, gapMs: 90e3 });
const r2 = x => Math.round(x * 100) / 100;

// 체결 한 건 기록 (t: { price, vol, ab: 'BID'|'ASK', at })
export function flowPush(ring, t, now = Date.now(), P = FLOW) {
  const px = +t?.price, v = +t?.vol;
  if (!(px > 0) || !(v > 0) || (t.ab !== 'BID' && t.ab !== 'ASK')) return ring;
  ring.push([t.at || now, px * v, t.ab === 'BID' ? 1 : 0, px]);
  while (ring.length && (now - ring[0][0] > P.keepMs || ring.length > P.maxN)) ring.shift();
  return ring;
}
// 지금 체결 강도 → { share(%), volX, v60, n } | null (기록 모자람)
export function flowNow(ring, now = Date.now(), P = FLOW) {
  let xs = (ring || []).filter(([t]) => t <= now && now - t <= P.keepMs);
  // 🔧 v209 검사: 끊긴 데(구독에서 빠짐 · 연결 끊김 등 체결이 90초↑ 없음) 뒤 이어진 기록만 평소로 씀 (빈 시간을 평소 분 수로 세면 평소가 작아져 배수가 부풂)
  for (let i = xs.length - 1; i > 0; i--) if (xs[i][0] - xs[i - 1][0] > P.gapMs) { xs = xs.slice(i); break; }
  if (!xs.length || now - xs[0][0] < P.winMs + P.baseMinMs) return null; // 평소를 알려면 앞쪽 5분↑
  const w = xs.filter(([t]) => now - t <= P.winMs), b = xs.filter(([t]) => now - t > P.winMs);
  if (!w.length) return null;
  const v60 = w.reduce((s, x) => s + x[1], 0), buy = w.reduce((s, x) => s + x[1] * x[2], 0);
  const baseMin = (now - P.winMs - xs[0][0]) / 60e3, base = b.reduce((s, x) => s + x[1], 0) / baseMin;
  return { share: r2(buy / v60 * 100), volX: base > 0 ? r2(v60 / base) : null, v60: Math.round(v60), n: w.length, up: w.at(-1)[3] >= w[0][3], px: w.at(-1)[3] };
}
// 신호 (보유·후보 코인) → [{ src:'flow', m, share, volX, px, score }]
export function flowSigs(rings, ms, now = Date.now(), P = FLOW) {
  const out = [];
  for (const m of ms || []) {
    const x = flowNow(rings?.[m], now, P);
    if (!x || x.n < P.minN || x.v60 < P.minKRW || !x.up || !(x.share >= P.buyShare * 100) || !(x.volX >= P.volX)) continue;
    out.push({ src: 'flow', m, share: x.share, volX: x.volX, v60: x.v60, px: x.px, p1: x.share, score: x.share / 100 * Math.min(x.volX, 10) });
  }
  return out.sort((a, b) => b.score - a.score);
}
export const flowText = (sig, name) => `🎯 체결 강도: ${name} 60초 시장가 매수 ${sig.share}% · 체결 금액 평소의 ${sig.volX}배 → 즉시 회의`;
