// 📈 v228.187 유진 주식 두뇌 4단계: 전략 (셈만 · 조회·저장·타이머 없음 · 주문 없음 · 리스크 판단도 안 함)
//  네 가지 진입 모양 (대표님 명세 6장): A 추세 지속 · B VWAP 되찾기 · C 돌파 · D 눌림
//  넣는 것: 끝난 1분봉 + 장 시간 + ct + 시장 방향 (지수 ETF) + 호가차 → 나오는 것: 제안 { setup, entry, stop, target, score, parts, why } 또는 null
//  약속: ① 끝난 봉만 (앞날 안 봄) ② 지표 하나만으로 안 삼 (모양 + 큰 추세 + 거래량 + 손익비가 다 맞아야) ③ 손절 없는 제안 없음 ④ 점수는 줄 세우기·최소 문턱 (수익 확률 아님)
//  숫자는 전부 검증용 가설 (YJT · 코드에 고정 · 유진이 스스로 못 바꿈) · 수량은 여기서 안 정함 (yjsrisk.js 만)
import { yjiPrep, yjiTf, emaArr, yjiAtr, yjiRsi, yjiMacd, yjiVwap } from './yjsind.js';

const MIN = 60e3;
const fin = x => typeof x === 'number' && Number.isFinite(x);
export const YJT = Object.freeze({
  ver: 'yjt-1', minScore: 60, minBars: 45, rsiMax: 80, chaseAtr: 3, volMin: 1.2, volBreak: 1.5,
  stopMin: 0.004, stopMax: 0.025, rr: 2, netRr: 1.2, slip: 0.0005,
  touchN: 2, resBars: 45, holdMaxMin: 30, holdHardMin: 60, beR: 1,
  KR: Object.freeze({ fee: 0.00015, tax: 0.002, noFirstMin: 45, lastEntryMin: 50, flatMin: 15 }), // 15:15 에 정리 (15:20 단일가 전)
  US: Object.freeze({ fee: 0.001, tax: 0.0000278, noFirstMin: 45, lastEntryMin: 110, flatMin: 65 }), // 소수점 주문이 마감 1시간 전까지라 그 전에 정리
});
export const YJT_KO = Object.freeze({ A: '추세 지속', B: 'VWAP 되찾기', C: '돌파', D: '눌림' });
export const YJT_EXIT_KO = Object.freeze({ stop: '손절', be: '본전 지킴', target: '목표 도달', vwap: 'VWAP 이탈', trend: '추세 꺾임', time: '시간 다 됨', market: '시장 약세', session: '장 마감 전 정리', carry: '지난 장 보유 정리' });

// 호가 단위 (🇰🇷 2023년부터 표 · 🇺🇸 $1 이상 1센트) · dir: -1 내림 · 1 올림
export function yjtTick(mc, px) {
  if (mc === 'US') return px >= 1 ? 0.01 : 0.0001;
  return px < 2000 ? 1 : px < 5000 ? 5 : px < 20000 ? 10 : px < 50000 ? 50 : px < 200000 ? 100 : px < 500000 ? 500 : 1000;
}
export function yjtRound(mc, px, dir) {
  const k = yjtTick(mc, px), n = px / k;
  return +((dir > 0 ? Math.ceil(n - 1e-9) : Math.floor(n + 1e-9)) * k).toFixed(mc === 'US' ? 4 : 0);
}
// 사고파는 데 드는 돈 (값에 대한 비율 · 왕복): 수수료 두 번 + 매도 세금 + 호가차 + 미끄러짐 두 번
export const yjtCost = (mc, sprBp = 0) => { const M = YJT[mc]; return M.fee * 2 + M.tax + Math.max(0, sprBp) / 1e4 + YJT.slip * 2; };

// 분마다 VWAP (장 처음부터) · 이어진 봉만 (빈 분이 있으면 null)
function vwapArr(P) {
  if (P.cut) return null;
  let pv = 0, v = 0; const out = [];
  for (const b of P.all) { pv += (b.h + b.l + b.c) / 3 * b.v; v += b.v; out.push(v > 0 ? pv / v : null); }
  return out;
}
const avg = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
// 큰 추세 (15분): 끝난 15분봉 3개 이상 · EMA9 이 있으면 그것 · 없으면 종가와 저점의 흐름 → 'up' | 'flat' | 'down' | null
export function yjtTrend15(P15, px) {
  const b = P15.tail; if (P15.st !== 'ok' || b.length < 3) return null;
  const e = emaArr(b.map(x => x.c), 9), e9 = e[e.length - 1], L = b[b.length - 1], F = b[b.length - 3];
  if (fin(e9)) return px > e9 && L.c >= F.c ? 'up' : px < e9 && L.c < F.c ? 'down' : 'flat';
  return L.c > F.c && L.l >= F.l ? 'up' : L.c < F.c && L.h <= F.h ? 'down' : 'flat';
}
// 그림 한 벌 (전략·청산이 같이 씀)
export function yjtView({ bars, sess, ct }) {
  const P = yjiPrep(bars, sess, ct);
  if (P.st !== 'ok') return { ok: false, why: P.st };
  if (P.cut || P.tail.length < 1) return { ok: false, why: 'gap' };
  const P5 = yjiTf(P, 5, sess), P15 = yjiTf(P, 15, sess), b = P.all, n = b.length, c = b.map(x => x.c), px = c[n - 1];
  const vw = vwapArr(P), vwap = vw?.[n - 1];
  if (!fin(vwap)) return { ok: false, why: 'no_volume' };
  const e9 = emaArr(c, 9), e20 = emaArr(c, 20), c5 = P5.tail.map(x => x.c), f9 = emaArr(c5, 9), f20 = emaArr(c5, 20);
  const a1 = yjiAtr(P), a5 = yjiAtr(P5), atr5 = a5.st === 'ok' ? a5.v : a1.st === 'ok' ? a1.v * Math.sqrt(5) : null;
  const l5 = c5.length - 1, f9n = f9[l5], f20n = f20[l5];
  // 5분 추세: EMA9 > EMA20 이고 EMA9 이 오름 · EMA20 이 아직이면 값 > EMA9 이고 EMA9 이 오름
  const up9 = l5 >= 1 && fin(f9[l5 - 1]) && f9n > f9[l5 - 1];
  const t5 = !fin(f9n) || !fin(f9[l5 - 1]) ? null : fin(f20n) ? (f9n > f20n && up9 ? 'up' : f9n < f20n ? 'down' : 'flat') : (px > f9n && up9 ? 'up' : px < f9n ? 'down' : 'flat');
  const volAvg = i => avg(b.slice(Math.max(0, i - 20), i).map(x => x.v)); // 그 봉 앞 20개 평균
  return { ok: true, P, P5, P15, b, n, c, px, vw, vwap, e9, e20, f9: f9n, f20: f20n, atr1: a1.st === 'ok' ? a1.v : null, atr5, t5, t15: yjtTrend15(P15, px), rsi: yjiRsi(P), macd: yjiMacd(P), volAvg, asOf: P.last };
}
const vr = (V, i) => { const a = V.volAvg(i); return a > 0 ? V.b[i].v / a : 0; };
const bull = (V, i) => V.b[i].c > V.b[i].o && V.b[i].c > V.b[i - 1].c;

// ── 네 가지 모양 (맞으면 { stop, why, vol } · 아니면 null) · i = 마지막 끝난 봉
const SETUPS = {
  A(V) { // 큰 추세 ↑ + 5분 ↑ + VWAP 위 + 1분 눌림(EMA9 닿음) 뒤 앞 봉 고점을 거래량과 함께 넘음
    const i = V.n - 1; if (V.t15 !== 'up' || V.t5 !== 'up' || !(V.px > V.vwap)) return null;
    let dip = false; for (let k = i - 6; k < i; k++) if (V.b[k].l <= V.e9[k]) dip = true;
    if (!dip || !bull(V, i) || !(V.px > V.b[i - 1].h) || !(V.px > V.e9[i]) || !(V.e9[i] > V.e20[i])) return null;
    const vol = vr(V, i); if (vol < YJT.volMin) return null;
    return { stop: Math.min(...V.b.slice(i - 6, i + 1).map(x => x.l)) - 0.1 * V.atr5, vol, why: `15분·5분 추세 ↑ · 1분 눌림 뒤 다시 오름 (거래량 ${vol.toFixed(1)}배)` };
  },
  B(V) { // VWAP 아래에 5분 넘게 있다가 거래량과 함께 되찾고 2봉 위에서 버팀
    const i = V.n - 1, up = k => V.c[k] > V.vw[k];
    let x = -1; for (let k = i - 1; k >= i - 5 && k > 5; k--) if (up(k) && !up(k - 1)) { x = k; break; }
    if (x < 0) return null;
    for (let k = x; k <= i; k++) if (!up(k)) return null;
    let below = 0; for (let k = x - 1; k >= 0 && !up(k); k--) below++;
    if (below < 5 || V.t15 === 'down' || !(V.c[i] >= V.c[x])) return null;
    const vol = Math.max(vr(V, x), vr(V, i)); if (vol < YJT.volBreak) return null;
    return { stop: Math.min(V.vwap, ...V.b.slice(x, i + 1).map(y => y.l)) - 0.2 * V.atr5, vol, why: `VWAP 아래 ${below}분 뒤 되찾음 · ${i - x + 1}봉 버팀 (거래량 ${vol.toFixed(1)}배)` };
  },
  C(V) { // 두 번 넘게 막힌 저항을 거래량과 함께 넘고 2봉 종가가 위
    const i = V.n - 1, from = Math.max(0, i - YJT.resBars), hist = V.b.slice(from, i - 1); if (hist.length < 20 || V.t15 === 'down' || V.t5 === 'down') return null;
    const R = Math.max(...hist.map(x => x.h)), near = 0.15 * V.atr5;
    let touch = 0, last = -9; hist.forEach((x, k) => { if (x.h >= R - near) { if (k - last >= 3) touch++; last = k; } });
    const a = V.b[i - 1], z = V.b[i];
    if (touch < YJT.touchN || !(a.c > R) || !(z.c > R) || !(V.c[i - 2] <= R) || !(V.px > V.vwap)) return null;
    const vol = vr(V, i - 1); if (vol < YJT.volBreak) return null;
    if ((a.h - Math.max(a.o, a.c)) > 0.5 * (a.h - a.l) || V.px - R > 0.6 * V.atr5) return null; // 윗꼬리 긴 돌파 · 너무 달아남 → 가짜 돌파로 봄
    return { stop: R - 0.4 * V.atr5, vol, why: `${touch}번 막힌 저항을 넘고 버팀 (거래량 ${vol.toFixed(1)}배)`, level: R };
  },
  D(V) { // 5분 상승 추세 · 고점에서 1 ATR 넘게 쉬었다가 5분 EMA20(또는 VWAP) 근처에서 지지 확인
    const i = V.n - 1; if (V.t15 === 'down' || !fin(V.f20) || !(V.f9 > V.f20)) return null;
    const w = V.b.slice(Math.max(0, i - 30), i + 1), hi = Math.max(...w.map(x => x.h)), lo = Math.min(...V.b.slice(i - 5, i + 1).map(x => x.l));
    const lv = [V.f20, V.vwap].filter(x => Math.abs(lo - x) <= 0.3 * V.atr5); if (!lv.length || hi - lo < V.atr5) return null;
    if (!bull(V, i) || !(V.px > V.b[i - 1].h) || !(V.px > Math.max(...lv))) return null;
    const vol = vr(V, i); if (vol < YJT.volMin) return null;
    return { stop: lo - 0.2 * V.atr5, vol, why: `상승 추세 눌림 · ${lv[0] === V.f20 ? '5분 EMA20' : 'VWAP'} 지지 뒤 반등 (거래량 ${vol.toFixed(1)}배)` };
  },
};
// 점수 (100점 · 명세 7장 배점 · 부분마다 저장)
export function yjtScore(V, S, dir, sprBp, maxSprBp) {
  const i = V.n - 1, d = (V.px - V.vwap) / V.atr5, rsi = V.rsi.st === 'ok' ? V.rsi.v : null, m = V.macd.st === 'ok' ? V.macd.v : null;
  const b = V.b[i], rng = b.h - b.l, hi20 = Math.max(...V.c.slice(-21, -1)), P = {};
  P.trend = (V.t15 === 'up' ? 8 : V.t15 === 'flat' ? 4 : 0) + (V.t5 === 'up' ? 8 : V.t5 === 'flat' ? 3 : 0) + (V.e9[i] > V.e20[i] ? 4 : 0);
  P.vwap = d <= 0 ? 0 : d <= 1.5 ? 20 : d <= 2.5 ? 12 : 5; // 위에 있으면 점수 · 너무 멀면 깎음
  P.volume = Math.round(15 * Math.min(1, Math.max(0, (S.vol - 0.8) / 1.7)));
  P.momentum = (rsi == null ? 0 : rsi >= 50 && rsi <= 70 ? 8 : rsi > 70 ? 3 : rsi >= 40 ? 4 : 0) + (m == null ? 0 : (m.hist > 0 ? 4 : 0) + (m.macd > 0 ? 3 : 0));
  P.action = (rng > 0 ? Math.round(9 * (b.c - b.l) / rng) : 0) + (b.c > hi20 ? 6 : 3);
  P.market = (dir?.vw === 'above' ? 6 : dir?.vw === 'at' || dir?.vw == null ? 2 : 0) + (dir?.ema === 'up' ? 4 : dir?.ema === 'down' ? 0 : 2);
  P.liq = fin(sprBp) && maxSprBp > 0 ? Math.round(5 * Math.max(0, 1 - sprBp / maxSprBp)) : 0;
  // 다이버전스: 값은 20봉 새 고점인데 모멘텀(MACD 막대)은 꺾임 → 모멘텀 깎음
  if (b.c > hi20 && m && m.hist < 0) P.momentum = Math.max(0, P.momentum - 4);
  return { score: Object.values(P).reduce((a, x) => a + x, 0), parts: P };
}
// 진입 시각이 되는지 (장 시작 뒤·마감 전)
export function yjtTimeOk(mc, sess, t) { const M = YJT[mc]; return !!M && !!sess && t >= sess.s + M.noFirstMin * MIN && t < sess.e - M.lastEntryMin * MIN; }

// 한 종목 → 제안 하나 또는 까닭 · { ok, why, p }
export function yjtPropose({ mc, sym, bars, sess, ct, t, dir = null, sprBp = null, maxSprBp = 30 }) {
  const no = why => ({ ok: false, why });
  if (!yjtTimeOk(mc, sess, t)) return no('time');
  const V = yjtView({ bars, sess, ct }); if (!V.ok) return no(V.why);
  if (V.n < YJT.minBars) return no('few_bars');
  if (!(V.atr5 > 0) || V.t5 == null || V.t15 == null) return no('warmup');
  if (dir?.vw === 'below' && dir?.ema === 'down') return no('market_down'); // 시장 전체 약세 → 새 매수 없음
  if (V.rsi.st === 'ok' && V.rsi.v > YJT.rsiMax) return no('overheat');
  if (V.px - V.vwap > YJT.chaseAtr * V.atr5) return no('chase'); // 급등 추격 안 함
  let best = null, why = 'no_setup';
  for (const k of Object.keys(SETUPS)) {
    const S = SETUPS[k](V); if (!S) continue;
    const entry = V.px, stop = yjtRound(mc, S.stop, -1), dist = (entry - stop) / entry;
    if (!(stop > 0) || !(dist > 0)) { why = 'stop'; continue; }
    if (dist < YJT.stopMin || dist > YJT.stopMax) { why = dist < YJT.stopMin ? 'stop_tight' : 'stop_wide'; continue; }
    const target = yjtRound(mc, entry + YJT.rr * (entry - stop), -1), cost = yjtCost(mc, sprBp || 0);
    const net = ((target - entry) / entry - cost) / (dist + cost); // 비용을 뺀 손익비
    if (net < YJT.netRr) { why = 'cost'; continue; }
    const sc = yjtScore(V, S, dir, sprBp, maxSprBp);
    if (sc.score < YJT.minScore) { why = 'score'; continue; }
    const p = { ver: YJT.ver, mc, sym, setup: k, at: t, asOf: V.asOf, entry, stop, target, dist, cost, netRr: net, atr5: V.atr5, vwap: V.vwap, score: sc.score, parts: sc.parts, why: S.why, t15: V.t15, t5: V.t5, rsi: V.rsi.v, vol: S.vol, dir: dir ? { sym: dir.sym || '', ema: dir.ema ?? null, vw: dir.vw ?? null } : null, sprBp };
    if (!best || p.score > best.score) best = p;
  }
  return best ? { ok: true, why: '', p: best } : no(why);
}

// ── 청산 판단 (진입보다 먼저) · pos = { mc, entry, stop0, stop, target, at, sessE } · px = 지금 값 → { exit, why, stop }
//  손절선은 올리기만 함 (절대 안 내림) · 봉이 이상하면 값으로만 판단
export function yjtExit({ pos, px, t, bars = null, sess = null, ct = 0, dir = null }) {
  const M = YJT[pos.mc]; let stop = pos.stop;
  const hold = why => ({ exit: false, why: why || '', stop });
  if (fin(pos.sessE) && t >= pos.sessE) return { exit: true, why: 'carry', stop };
  if (!(px > 0)) return fin(pos.sessE) && t >= pos.sessE - M.flatMin * MIN ? { exit: true, why: 'session', stop } : hold('no_px');
  if (px <= stop) return { exit: true, why: stop > pos.stop0 ? 'be' : 'stop', stop };
  if (px >= pos.target) return { exit: true, why: 'target', stop };
  if (fin(pos.sessE) && t >= pos.sessE - M.flatMin * MIN) return { exit: true, why: 'session', stop };
  const R = pos.entry - pos.stop0, r = (px - pos.entry) / R, min = (t - pos.at) / MIN;
  if (r >= YJT.beR) stop = Math.max(stop, yjtRound(pos.mc, pos.entry * (1 + yjtCost(pos.mc)), 1)); // +1R → 본전(비용 포함)으로
  if (px <= stop) return { exit: true, why: 'be', stop };
  if (min >= YJT.holdHardMin || (min >= YJT.holdMaxMin && r < 0.5)) return { exit: true, why: 'time', stop };
  if (bars && sess) {
    const V = yjtView({ bars, sess, ct });
    if (V.ok && V.n >= 3 && V.asOf >= pos.at + 2 * MIN) { // 산 뒤에 끝난 봉 두 개부터
      const i = V.n - 1;
      if (pos.entry > pos.vwap0 && V.c[i] < V.vw[i] && V.c[i - 1] < V.vw[i - 1]) return { exit: true, why: 'vwap', stop };
      if (V.t5 === 'down' && V.c[i] < V.e20[i] && r < 1) return { exit: true, why: 'trend', stop };
      if (dir?.vw === 'below' && dir?.ema === 'down' && r < 0) return { exit: true, why: 'market', stop };
      if (min >= YJT.holdMaxMin && V.c[i] < V.e20[i]) return { exit: true, why: 'time', stop }; // 30분 넘으면 1분 EMA20 이탈 때 정리
    }
  }
  return hold();
}
