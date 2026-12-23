// 🌊 v204 실시간 체결 강도: 빗썸 실시간 체결(⚡ v197 웹소켓)의 시장가 매수 쏠림 → 🎯 즉시 회의 새 출처 'flow'
//  최근 60초 시장가 매수 비중 ≥ 70% · 60초 체결 금액 ≥ 평소(그 앞 5~10분 1분 평균)의 3배 · 60초 1천만 원↑ · 체결 5번↑ · 60초 전보다 안 내림
//  지킴은 즉시 회의 그대로 (같은 코인 20분 · 3분 간격 · 1시간 8번 · 막힘) · 판단은 5초 점검 (체결 받을 땐 기록만 · AI 0원 · 요청 0)
export const FLOW = Object.freeze({ winMs: 60e3, keepMs: 11 * 60e3, baseMinMs: 5 * 60e3, buyShare: 0.7, volX: 3, minKRW: 1e7, minN: 5, maxN: 3000 });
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
export function flowNow(ring, now = Date.now(), P = FLOW, since = 0) {
  // 🔧 v209 다시 고침: 끊김은 체결 간격으로 짐작하지 않음 (조용하다 갑자기 몰리는 진짜 신호를 놓침) → 실시간 구독이 이 코인을 받기 시작한 시각(since)부터만 기록으로 씀
  //  구독에서 빠졌다 돌아오거나 다시 연결되면 since 가 새로 잡혀, 빈 시간을 평소 분 수로 세지 않음
  const s0 = +since > 0 ? +since : 0;
  const xs = (ring || []).filter(([t]) => t <= now && now - t <= P.keepMs && t >= s0);
  const start = xs.length ? Math.max(xs[0][0], s0) : 0;
  if (!xs.length || now - start < P.winMs + P.baseMinMs) return null; // 평소를 알려면 앞쪽 5분↑
  const w = xs.filter(([t]) => now - t <= P.winMs), b = xs.filter(([t]) => now - t > P.winMs);
  if (!w.length) return null;
  const v60 = w.reduce((s, x) => s + x[1], 0), buy = w.reduce((s, x) => s + x[1] * x[2], 0);
  const baseMin = (now - P.winMs - start) / 60e3, base = b.reduce((s, x) => s + x[1], 0) / baseMin;
  return { share: r2(buy / v60 * 100), volX: base > 0 ? r2(v60 / base) : null, v60: Math.round(v60), n: w.length, up: w.at(-1)[3] >= w[0][3], px: w.at(-1)[3] };
}
// 신호 (보유·후보 코인) → [{ src:'flow', m, share, volX, px, score }]
export function flowSigs(rings, ms, now = Date.now(), P = FLOW, since = {}) {
  const out = [];
  for (const m of ms || []) {
    const x = flowNow(rings?.[m], now, P, since?.[m]);
    if (!x || x.n < P.minN || x.v60 < P.minKRW || !x.up || !(x.share >= P.buyShare * 100) || !(x.volX >= P.volX)) continue;
    out.push({ src: 'flow', m, share: x.share, volX: x.volX, v60: x.v60, px: x.px, p1: x.share, score: x.share / 100 * Math.min(x.volX, 10) });
  }
  return out.sort((a, b) => b.score - a.score);
}
export const flowText = (sig, name) => `🎯 체결 강도: ${name} 60초 시장가 매수 ${sig.share}% · 체결 금액 평소의 ${sig.volX}배 → 즉시 회의`;
