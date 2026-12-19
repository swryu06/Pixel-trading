// 🚧 업비트 선행 문턱 (시완, 코드 판단 · AI 0원)
//  업비트가 먼저 올라 회의를 열기 전에, 이미 늦었거나 질 확률이 높은 신호는 걸러서 회의(AI 비용)도 안 엶.
//  막은 신호·통과한 신호 모두 30분 뒤 빗썸 가격으로 채점해서, 문턱이 진짜 나쁜 걸 걸렀는지 기록 탭에서 확인.
import { load, save } from './store.js';
import { scalpPlan } from './sim.js';

export const UPGATE = {
  gapCostX: 1.5,     // 남은 가격 차이가 왕복 비용의 이 배수보다 작으면 "이미 따라잡음"
  fadeShare: 0.4,    // 업비트가 1분 오른 폭의 이 비율 넘게 고점에서 꺾였으면 "되돌리는 중"
  fadeMin: 0.2,      //   (단, 최소 이만큼 %)
  rsiMax: 68,
  boRsiMax: 75,      // 박스 돌파는 원래 RSI가 높으니 75부터 과열        // 빗썸 5분봉 RSI 이상이면 과열
  preRunPct: 1,      // 신호 전 30분 새 이미 이만큼 올랐으면 과열 (이번 1분 움직임은 뺌)
  noiseWin: 20,      // 20분 안에
  noiseMax: 50,      //   손절선을 건드린 비율(%)이 이 이상이면 노이즈 손절 위험
  spreadMax: 0.25,   // 호가 차이 %
  askHeavy: -0.4,    // 호가 쏠림(−1 매도벽 ~ +1 매수벽)이 이 이하면 매도벽 두꺼움
  scoreMin: 30,      // 30분 뒤 채점
  keep: 300,
};

// 최근 1분봉에서 "아무 때나 사서 20분 안에 손절선(stopPct)을 건드린 비율" (%)
export function noisePct(c1, stopPct, win = UPGATE.noiseWin) {
  const bars = (c1 || []).filter(k => k && Number.isFinite(k.close) && Number.isFinite(k.low));
  if (bars.length < win + 10) return null;
  let n = 0, hit = 0;
  for (let i = 0; i + win < bars.length; i++) {
    const stop = bars[i].close * (1 - stopPct / 100);
    n++;
    for (let j = i + 1; j <= i + win; j++) if (bars[j].low <= stop) { hit++; break; }
  }
  return n ? Math.round(hit / n * 100) : null;
}

// 문턱 판단. lead: 업비트 선행 정보 {up1m, bt1m, gapPct, usualGapPct}, fade: 업비트 고점 대비 꺾인 %,
// sf: 스캘핑 수치(scalpFeatures), c1: 빗썸 1분봉(오래된 것부터), book: {spreadPct, imbalance}, fake: 하준 가짜 돌파 결과, rtPct: 왕복 비용 %
// 돌려줌: { ok, why: [막은 이유들], info }
//  kind 'breakout'(박스 돌파 회의): 가격 차이·업비트 꺾임·이미 오름은 안 봄(돌파는 원래 오른 뒤), 과열 기준 RSI 75
export function upGateCheck({ lead, fade = null, sf = null, c1 = [], book = null, fake = null, rtPct = 0.2, kind = 'upbit', spreadMax = UPGATE.spreadMax }) {
  const why = [], info = {};
  if (book?.spreadPct != null) info.spread = book.spreadPct;
  if (kind === 'breakout') return boGate({ sf, c1, book, fake, rtPct, spreadMax, info });
  const gapLeft = +((lead?.usualGapPct ?? 0) - (lead?.gapPct ?? 0)).toFixed(2);
  info.gapLeft = gapLeft;
  if (gapLeft < rtPct * UPGATE.gapCostX) why.push(`빗썸이 거의 따라잡음 (남은 차이 ${gapLeft}% < 왕복 비용×${UPGATE.gapCostX})`);
  if (fade != null && lead?.up1m != null) {
    info.fade = fade;
    if (fade >= Math.max(UPGATE.fadeMin, lead.up1m * UPGATE.fadeShare)) why.push(`${kind === 'binance' ? '바이낸스' : '업비트'}가 고점에서 벌써 ${fade}% 꺾임`);
  }
  const rsi = sf?.m5?.rsi14;
  if (rsi != null) { info.rsi = rsi; if (rsi >= UPGATE.rsiMax) why.push(`과열 (5분봉 RSI ${rsi})`); }
  if (sf?.ret30m != null) {
    const pre = +(sf.ret30m - Math.max(0, lead?.bt1m || 0)).toFixed(2);
    info.preRun = pre;
    if (pre >= UPGATE.preRunPct) why.push(`신호 전 30분 새 이미 +${pre}%`);
  }
  const stopPct = scalpPlan(sf?.m5?.atrPct, rtPct).stopPct;
  const noise = noisePct(c1, stopPct);
  info.stopPct = +stopPct.toFixed(2); info.noise = noise;
  if (noise != null && noise >= UPGATE.noiseMax) why.push(`최근 2시간이면 ${noise}%가 20분 안에 손절선(−${info.stopPct}%)을 건드림`);
  if (book?.spreadPct != null && book.spreadPct > spreadMax) why.push(`호가 차이 넓음 (${book.spreadPct}%)`);
  if (book?.imbalance != null && book.imbalance <= UPGATE.askHeavy) why.push(`매도벽 두꺼움 (쏠림 ${book.imbalance})`);
  if (fake) why.push(`체결이 매도 쪽 (시장가 매수 ${fake.buyPct}%)`);
  return { ok: !why.length, why, info };
}

function boGate({ sf, c1, book, fake, rtPct, spreadMax = UPGATE.spreadMax, info = {} }) {
  const why = [];
  const rsi = sf?.m5?.rsi14;
  if (rsi != null) { info.rsi = rsi; if (rsi >= UPGATE.boRsiMax) why.push(`과열 (5분봉 RSI ${rsi})`); }
  const stopPct = scalpPlan(sf?.m5?.atrPct, rtPct).stopPct, noise = noisePct(c1, stopPct);
  info.stopPct = +stopPct.toFixed(2); info.noise = noise;
  if (noise != null && noise >= UPGATE.noiseMax) why.push(`최근 2시간이면 ${noise}%가 20분 안에 손절선(−${info.stopPct}%)을 건드림`);
  if (book?.spreadPct != null && book.spreadPct > spreadMax) why.push(`호가 차이 넓음 (${book.spreadPct}%)`);
  if (book?.imbalance != null && book.imbalance <= UPGATE.askHeavy) why.push(`매도벽 두꺼움 (쏠림 ${book.imbalance})`);
  if (fake) why.push(`체결이 매도 쪽 (시장가 매수 ${fake.buyPct}%)`);
  return { ok: !why.length, why, info };
}
// 💱 그 신호 때 호가 차이(%): 새 기록은 info.spread, 예전 기록은 막은 이유 문장에서 읽음
export const spOf = e => Number.isFinite(e?.info?.spread) ? e.info.spread : (s => s ? +s[1] : null)(String((e?.why || []).find(w => /호가 차이/.test(w)) || '').match(/\(([\d.]+)%\)/));
// 실제로 사고팔았다면: 30분 뒤 변화 − 호가 차이 (사는 쪽 · 파는 쪽 반씩. 체결가 기준 변화엔 이 비용이 안 들어 있음)
export const netOf = e => +(e.ret - (spOf(e) ?? 0)).toFixed(3);
// 💱 호가 차이 기준 자동: '호가 차이만으로' 막힌 신호(다른 이유 없음)가, 기준을 올렸으면 통과됐을 범위에서
//  호가 차이·왕복 비용까지 빼고도 평균 +0.05% 넘게 남았으면(15건 이상) 그만큼 기준을 올림. 아니면 기본 0.25%
export const SPREAD_STEPS = [0.3, 0.35, 0.4, 0.5];
export function spreadMaxOf(list = upGateLog(), rtPct = 0.2, kind = 'upbit') {
  const xs = list.filter(e => (e.kind || 'upbit') === kind && typeof e.ret === 'number' && !e.ok && (e.tags || []).length === 1 && e.tags[0] === 'spread' && spOf(e) != null);
  let best = { max: UPGATE.spreadMax, n: 0, avg: null }, prev = UPGATE.spreadMax;
  for (const t of SPREAD_STEPS) {
    // 한 칸씩만: 새로 열리는 구간(이전 기준 ~ t)에 실제 기록이 3건 이상 있어야 (기록 없는 구간까지 열지 않음)
    if (xs.filter(e => spOf(e) > prev && spOf(e) <= t).length < 3) break;
    prev = t;
    const ys = xs.filter(e => spOf(e) <= t), n = ys.length;
    if (n < 15) continue;
    const avg = +(ys.reduce((s, e) => s + netOf(e) - rtPct, 0) / n).toFixed(2);
    if (avg > 0.05) best = { max: t, n, avg };
  }
  return { ...best, why: best.max > UPGATE.spreadMax ? `호가 차이만으로 막힌 신호 중 ${best.max}% 이하 ${best.n}건이 호가·비용 빼고도 평균 +${best.avg}% → 기준 ${best.max}%` : `기본 ${UPGATE.spreadMax}% (호가 차이만으로 막힌 신호가 15건 넘게 호가·비용 빼고도 남아야 올림 · 지금 ${xs.length}건)` };
}
// 채점 기록: 통과·막힘 모두 30분 뒤 빗썸 가격 변화
export const upGateLog = () => load('upGate', []);
export function logUpGate(e) { save('upGate', [...upGateLog(), e].slice(-UPGATE.keep)); }
export function dueUpGate(now = Date.now()) { return upGateLog().filter(e => e.ret == null && now - e.at >= UPGATE.scoreMin * 60e3); }
// 정확히 30분 뒤 가격 (1분봉에서 그 시각이 들어 있는 봉의 종가). 폰이 몇 시간 꺼져 있다 켜져도 같은 시각으로 채점
export const barStart = b => Date.parse(String(b.t).slice(0, 19) + '+09:00');
export function priceAt(bars, ms) {
  const xs = (bars || []).filter(b => barStart(b) <= ms).sort((x, y) => barStart(x) - barStart(y));
  const b = xs.at(-1);
  return b && ms - barStart(b) < 5 * 60e3 ? b.close : null;
}
// 한 건 채점: 돌려줌 true(채점됨) | false(아직/못 함). 16시간 지나도 못 하면 버림
export function scoreUpGateOne(at, m, bars, now = Date.now()) {
  const list = upGateLog(), e = list.find(x => x.at === at && x.m === m);
  if (!e || e.ret != null) return false;
  const px = e.px ? priceAt(bars, e.at + UPGATE.scoreMin * 60e3) : null;
  if (px) e.ret = +((px / e.px - 1) * 100).toFixed(2);
  else if (now - e.at > 16 * 3600e3) e.ret = 'x';
  save('upGate', list.filter(x => x.ret !== 'x'));
  return !!px;
}
// 기록 탭 카드: 통과 vs 막힘 30분 뒤 평균, 막은 이유별
export function upGateStats(list = upGateLog(), rtPct = 0.2, kind = 'upbit') {
  list = list.filter(e => (e.kind || 'upbit') === kind);
  const done = list.filter(e => typeof e.ret === 'number');
  // avg: 호가 차이를 뺀 30분 뒤 (실제로 사고팔았을 때에 가까움) · raw: 체결가 그대로 · up: 호가·왕복 비용 빼고도 남은 비율
  const grp = x => ({ n: x.length, avg: x.length ? +(x.reduce((s, e) => s + netOf(e), 0) / x.length).toFixed(2) : null, raw: x.length ? +(x.reduce((s, e) => s + e.ret, 0) / x.length).toFixed(2) : null, up: x.length ? Math.round(x.filter(e => netOf(e) > rtPct).length / x.length * 100) : null });
  const reasons = {};
  for (const e of done.filter(e => !e.ok)) for (const w of e.tags || []) (reasons[w] ||= []).push(e);
  return { pass: grp(done.filter(e => e.ok)), block: grp(done.filter(e => !e.ok)), wait: list.filter(e => e.ret == null).length, reasons: Object.entries(reasons).map(([k, x]) => ({ k, ...grp(x) })).sort((a, b) => b.n - a.n) };
}
// 이유 문장 → 짧은 태그 (통계용)
export const reasonTag = w => /따라잡/.test(w) ? 'caught' : /꺾임/.test(w) ? 'fade' : /RSI/.test(w) ? 'rsi' : /신호 전/.test(w) ? 'prerun' : /손절선/.test(w) ? 'noise' : /호가 차이/.test(w) ? 'spread' : /매도벽/.test(w) ? 'wall' : /체결/.test(w) ? 'tape' : 'etc';
export const TAG_KO = { caught: '이미 따라잡음', fade: '업비트 꺾임', rsi: '과열(RSI)', prerun: '이미 오른 뒤', noise: '노이즈 손절 위험', spread: '호가 차이', wall: '매도벽', tape: '매도 체결', etc: '기타' };
