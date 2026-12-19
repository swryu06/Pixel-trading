// 🔢 코드 직원: 재윤(수급) · 헌재(파생) · 성안(매매 계획) · 태오·서진·민호(리스크 팀)를 AI 대신 코드로 (AI 0원)
//  + 민재(차트) 코드 점수 그림자 (AI 점수 옆에 같이 기록 → 성적표에서 "민재(코드)" 적중률로 비교, 점수판엔 안 들어감)
//  결과 모양은 AI 때와 똑같음 (점수판 · 토론 근거 · 승우 최종 · 엔진이 그대로 읽음). ⚙ "🔢 코드 직원"을 끄면 예전 AI로
import { SCALP } from './sim.js';
import { quickScore } from './ta.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const half = x => Math.round(clamp(x, -2, 2) * 2) / 2; // 점수는 -2~+2, 0.5 단위
const sgn = n => (n > 0 ? '+' : '') + n;
const fin = Number.isFinite;

// ── 재윤 (수급: 호가 쏠림 · 스프레드 · 거래대금 몰림 · 김프) ───────────────
export function dianaItem(p, btcKimchi = null) {
  let s = 0; const ev = [];
  const b = p.book, sf = p.sf;
  if (b && fin(b.imbalance)) {
    if (b.imbalance >= 0.3) { s += 0.5; ev.push(`호가 매수벽 우세 (쏠림 ${sgn(b.imbalance)})`); } else if (b.imbalance <= -0.3) { s -= 0.5; ev.push(`호가 매도벽 우세 (쏠림 ${b.imbalance})`); }
  }
  if (b && b.spreadPct > 0.3) { s -= 0.5; ev.push(`호가 차이 ${b.spreadPct}% (체결 밀림)`); }
  if (sf && fin(sf.value5mVsAvg)) {
    if (sf.value5mVsAvg >= 2 && sf.ret5m > 0) { s += 1; ev.push(`최근 5분 거래대금 평소 ${sf.value5mVsAvg}배 + 가격 ${sgn(sf.ret5m)}% (돈이 들어옴)`); }
    else if (sf.value5mVsAvg >= 2 && sf.ret5m < 0) { s -= 1; ev.push(`최근 5분 거래대금 평소 ${sf.value5mVsAvg}배인데 가격 ${sf.ret5m}% (돈이 빠짐)`); }
    else if (sf.value5mVsAvg < 0.5) { s -= 0.5; ev.push(`최근 5분 거래대금 평소의 ${sf.value5mVsAvg}배 (한산)`); }
  } else if (fin(p.f?.volZ) && p.f.volZ >= 2) { const up = (p.ticker?.chg24h ?? 0) >= 0; s += up ? 0.5 : -0.5; ev.push(`거래량 급증 (volZ ${p.f.volZ}, 24시간 ${sgn(p.ticker?.chg24h ?? 0)}%)`); }
  if (fin(p.kimchi) && fin(btcKimchi)) {
    const gap = +(p.kimchi - btcKimchi).toFixed(2);
    if (gap >= 2) { s -= 0.5; ev.push(`김프 ${p.kimchi}% (BTC보다 ${gap}%p 높음 · 국내 과열)`); } else if (gap <= -1.5) { s -= 0.5; ev.push(`김프 ${p.kimchi}% (BTC보다 ${gap}%p 낮음 · 국내 매도 우위)`); }
  }
  const score = half(s);
  return { market: p.market, score, view: score > 0 ? '돈이 들어오는 쪽' : score < 0 ? '돈이 빠지거나 체결이 불리한 쪽' : '수급 특이점 없음', evidence: ev.length ? ev : ['수급 수치 평범'] };
}
export function dianaCode(ctx) {
  const items = ctx.snap.picks.map(p => dianaItem(p, ctx.snap.market?.btcKimchi));
  return { summary: codeSummary(items, ctx, '수급'), items, code: true };
}

// ── 헌재 (바이낸스 선물: 펀딩비 · 미결제약정 · 롱숏 · 테이커) ───────────────
export function leviItem(p) {
  const d = p.deriv;
  if (!d) return { market: p.market, score: 0, view: '바이낸스 선물 없음 (0점)', evidence: ['선물 데이터 없음'] };
  let s = 0; const ev = [];
  if (d.fundingPct >= 0.1) { s -= 1.5; ev.push(`펀딩비 ${d.fundingPct}% (롱 크게 과열 · 청산 위험)`); }
  else if (d.fundingPct >= 0.05) { s -= 1; ev.push(`펀딩비 ${d.fundingPct}% (롱 과열)`); }
  else if (d.fundingPct <= -0.03) { s += 0.5; ev.push(`펀딩비 ${d.fundingPct}% (숏 과열 · 숏 스퀴즈 가능)`); }
  if (fin(d.oiChg4hPct) && d.oiChg4hPct >= 10 && (p.sf?.ret60m ?? p.f?.ret1h ?? 0) > 0) { s -= 0.5; ev.push(`미결제약정 4시간 ${sgn(d.oiChg4hPct)}% (레버리지 추격)`); }
  if (fin(d.longShortRatio)) { if (d.longShortRatio >= 2.5) { s -= 0.5; ev.push(`롱숏 계정 비율 ${d.longShortRatio} (롱 쏠림)`); } else if (d.longShortRatio <= 0.7) { s += 0.5; ev.push(`롱숏 계정 비율 ${d.longShortRatio} (숏 쏠림)`); } }
  if (fin(d.takerBuySell4h)) { if (d.takerBuySell4h >= 1.1) { s += 0.5; ev.push(`테이커 매수/매도 ${d.takerBuySell4h} (시장가 매수 우위)`); } else if (d.takerBuySell4h <= 0.9) { s -= 0.5; ev.push(`테이커 매수/매도 ${d.takerBuySell4h} (시장가 매도 우위)`); } }
  const score = half(s);
  return { market: p.market, score, view: score > 0 ? '레버리지 구조가 상승에 유리' : score < 0 ? '레버리지 과열 · 청산 위험' : '선물 특이점 없음', evidence: ev.length ? ev : [`펀딩비 ${d.fundingPct}% (평범)`] };
}
export function leviCode(ctx) {
  const items = ctx.snap.picks.map(leviItem);
  return { summary: codeSummary(items, ctx, '선물'), items, code: true };
}

// ── 민재 코드 그림자 (차트: 1분·5분봉 힘 · 거래대금 · 과열 · 추세) ───────────
export function taroItem(p, sc = true) {
  const sf = p.sf, f = p.f || {};
  if (!sc || !sf) {
    const q = quickScore(f);
    return { market: p.market, score: half(q / 2), view: '15분봉 차트 점수', evidence: [`차트 점수 ${q}`] };
  }
  let s = 0; const ev = [];
  if (sf.ret15m >= 0.3) { s += 0.5; ev.push(`15분 ${sgn(sf.ret15m)}%`); } else if (sf.ret15m <= -0.5) { s -= 0.5; ev.push(`15분 ${sf.ret15m}%`); }
  if (sf.ret5m > 0 && sf.upBars10m >= 6) { s += 0.5; ev.push(`최근 10분 양봉 ${sf.upBars10m}개`); } else if (sf.upBars10m <= 3) { s -= 0.5; ev.push(`최근 10분 양봉 ${sf.upBars10m}개뿐`); }
  if (sf.value5mVsAvg >= 1.5 && sf.ret5m > 0) { s += 0.5; ev.push(`거래대금 ${sf.value5mVsAvg}배와 함께 오름`); }
  const m5 = sf.m5;
  if (m5) {
    s += m5.aboveEma20 ? 0.25 : -0.25; s += m5.macdHist > 0 ? 0.25 : -0.25;
    if (m5.rsi14 >= 75) { s -= 1; ev.push(`5분봉 RSI ${m5.rsi14} (과열)`); }
  }
  if (sf.posIn60mRangePct >= 90 && sf.ret15m >= 1.5) { s -= 0.5; ev.push(`1시간 범위 꼭대기(${sf.posIn60mRangePct}%) 추격`); }
  if (f.trend1h === 'down') { s -= 0.5; ev.push('1시간 하락 추세'); }
  const score = half(s);
  return { market: p.market, score, view: '차트 코드 점수 (그림자)', evidence: ev.length ? ev : ['차트 특이점 없음'] };
}
export const taroCode = (ctx, sc) => ({ items: ctx.snap.picks.map(p => taroItem(p, sc)), code: true });

function codeSummary(items, ctx, what) {
  const name = m => ctx.snap.picks.find(p => p.market === m)?.name || m;
  const top = items.filter(i => i.score).sort((a, b) => Math.abs(b.score) - Math.abs(a.score)).slice(0, 2);
  return (top.length ? top.map(i => `${name(i.market)} ${sgn(i.score)} (${i.evidence[0]})`).join(' · ') : `후보 ${what} 특이점 없음`) + ' (코드 계산, AI 0원)';
}

// ── 성안 (매매 계획: 손절 · 목표) ──────────────────────────────────────
//  ⚡스캘핑: 시완 추천 손절(흔들림 손절 확률 표) · 박스 돌파면 박스 상단 조금 아래 · 목표는 손절 × 1.7 이상 (60분 안 거리)
//  그 외: 손절 15분봉 ATR × 1.5 (0.6~5%) · 목표 손절 × 2
export function blitzPlan(pick, sc) {
  const p = pick.ticker.price;
  let stopPct, targetPct, why;
  if (sc) {
    stopPct = clamp(pick.sim?.stopPct || 1.5 * (pick.sf?.m5?.atrPct || pick.sim?.atr5 || 0.4), SCALP.stopMin, SCALP.stopMax);
    why = `시완 추천 손절 ${+stopPct.toFixed(2)}% (20분 흔들림 손절 확률 기준)`;
    const box = pick.sim?.breakout?.boxHi;
    if (box > 0 && box < p) {
      const bs = (1 - box * 0.998 / p) * 100;
      if (bs >= SCALP.stopMin && bs <= SCALP.stopMax) { stopPct = bs; why = `박스 돌파라 박스 상단(${box}) 조금 아래에 손절`; }
    }
    targetPct = Math.max(pick.sim?.targetPct || 0, stopPct * SCALP.targetMult);
    targetPct = Math.min(targetPct, Math.max(SCALP.targetMax, stopPct * SCALP.targetMult));
  } else {
    stopPct = clamp(1.5 * (pick.f?.atrPct || 1), 0.6, 5); targetPct = stopPct * 2;
    why = `15분봉 ATR ${pick.f?.atrPct ?? '?'}% × 1.5`;
  }
  const r = x => +x.toPrecision(6);
  const stop_price = r(p * (1 - stopPct / 100)), target_price = r(p * (1 + targetPct / 100));
  return { stop_price, target_price, size_pct: 100, code: true, rationale: `${why} · 목표는 손절 폭의 ${+(targetPct / stopPct).toFixed(2)}배. 크기는 코드가 변동성·손실 한도로 정함.`,
    summary: `${pick.name} 계획: 손절 ${stop_price.toLocaleString()}원(-${stopPct.toFixed(2)}%) · 목표 ${target_price.toLocaleString()}원(+${targetPct.toFixed(2)}%) (코드 계산, AI 0원)` };
}
// 관망 이유가 타이밍일 때 대기 작전 가격: 바로 위 저항이면 1시간 고점 위 돌파, 꼭대기 추격이면 평균 가격(VWAP) 또는 ATR만큼 아래 눌림
export function blitzWait(pick, codes, sc) {
  const p = pick.ticker.price, sf = pick.sf;
  const atr = sc ? (sf?.m5?.atrPct || pick.sim?.atr5 || 0.4) : (pick.f?.atrPct || 1);
  const out = { wait_price: 0, ...(sc ? { breakout_price: 0 } : {}), stop_price: 0, target_price: 0 };
  if (sc && codes.includes('resistance') && sf?.hi60m > p) {
    const bo = sf.hi60m * 1.001, up = (bo / p - 1) * 100;
    if (up >= 0.1 && up <= 1.5) return { ...out, breakout_price: +bo.toPrecision(6), rationale: `1시간 고점 ${sf.hi60m}원을 거래량과 함께 넘으면 삼`, summary: `${pick.name} 돌파 ↑ ${(+bo.toPrecision(6)).toLocaleString()}원 대기 (1시간 고점 위, 코드 계산)` };
  }
  const vw = sc && fin(sf?.vsVwap60mPct) ? p / (1 + sf.vsVwap60mPct / 100) : null;
  const drop = vw && vw < p ? (1 - vw / p) * 100 : null;
  const maxDrop = sc ? clamp(3 * atr, 0.3, 2) : clamp(3 * atr, 0.5, 5);
  const useVw = drop != null && drop >= (sc ? 0.1 : 0.2) && drop <= maxDrop;
  const w = useVw ? vw : p * (1 - clamp(1.5 * atr, sc ? 0.3 : 0.5, maxDrop) / 100);
  return { ...out, wait_price: +w.toPrecision(6), rationale: useVw ? `1시간 평균 거래가(VWAP) ${(+vw.toPrecision(6))}원까지 눌리면 삼` : `ATR ${atr}%의 1.5배만큼 눌리면 삼`, summary: `${pick.name} 눌림 ↓ ${(+w.toPrecision(6)).toLocaleString()}원 대기 (${useVw ? 'VWAP' : 'ATR 1.5배 아래'}, 코드 계산)` };
}

// ── 태오·서진·민호 (리스크 팀) ───────────────────────────────────────────
//  위험 코드를 데이터로 찾고(AI 때와 같은 목록), 성향마다 찬반·크기를 다르게. 결정은 그대로 승우가 세 의견을 듣고 함
const SERIOUS = ['sell_pressure', 'thin_book', 'chasing_top', 'downtrend'];
export function riskFind(pick, sc) {
  const sf = pick.sf, f = pick.f || {}, t = pick.tape, b = pick.book, found = [];
  const add = (code, ev) => found.push({ code, ev });
  if (t && fin(t.buyPct) && t.buyPct <= 40) add('sell_pressure', `최근 체결 중 시장가 매수 ${t.buyPct}%`);
  if (sc && sf) {
    if (sf.ret15m >= 2 || (sf.posIn60mRangePct >= 95 && sf.ret5m >= 1) || sf.m5?.rsi14 >= 75) add('chasing_top', `15분 ${sgn(sf.ret15m)}% · 1시간 범위 ${sf.posIn60mRangePct}% 위치 · 5분봉 RSI ${sf.m5?.rsi14 ?? '?'}`);
    if (fin(sf.value5mVsAvg) && sf.value5mVsAvg < 0.6 && sf.ret15m > 0.5) add('no_volume', `거래대금 평소 ${sf.value5mVsAvg}배인데 15분 ${sgn(sf.ret15m)}%`);
    if (sf.m5 && !sf.m5.aboveEma20 && sf.ret60m <= -1) add('downtrend', `5분봉 EMA20 아래 · 1시간 ${sf.ret60m}%`);
  } else {
    if (f.rsi14 > 75 || f.ret1h > 5) add('chasing_top', `RSI ${f.rsi14} · 1시간 ${sgn(f.ret1h ?? 0)}%`);
    if (f.trend1h === 'down') add('downtrend', '1시간 하락 추세');
  }
  if (b && b.spreadPct > 0.3) add('thin_book', `호가 차이 ${b.spreadPct}%`);
  if (b && b.imbalance <= -0.4) add('resistance', `호가 매도벽 (쏠림 ${b.imbalance})`);
  return found;
}
export function riskTeamCode(pick, sc, strong = false) {
  const found = riskFind(pick, sc), n = found.length, codes = found.map(x => x.code), evid = found.map(x => x.ev).join(' · ');
  const serious = found.filter(x => SERIOUS.includes(x.code));
  const mk = (approve, size, view, extra = {}) => ({ view, key_risk: found[0]?.ev || '데이터로 확인된 큰 위험 없음', approve, risk_codes: approve ? [] : codes, risk_evidence: approve ? '' : evid, size_multiplier: +clamp(size, 0.25, 1).toFixed(2), code: true, ...extra });
  const aggr = mk(n < 3, 1 - 0.15 * n, n ? `위험 ${n}개가 있지만 근거가 살아 있으면 들어갈 만해요.` : '데이터상 큰 위험이 없어 크게 들어갈 만해요.');
  const neut = mk(n < 2, 1 - 0.25 * n, n ? `위험 ${n}개만큼 크기를 줄이는 게 균형이 맞아요.` : '기회와 위험이 균형이라 평소 크기가 맞아요.');
  const consNo = !strong && serious.length >= 1;
  const cons = mk(!consNo, 1 - 0.35 * n, consNo ? `${serious.map(x => x.ev).join(' · ')}. 실패할 경로가 데이터로 보여요.` : n ? '위험이 있으니 작게 들어가요.' : '지금 데이터로는 막을 이유가 없어요.',
    { premortem: found[0] ? `실패한다면: ${found[0].ev}` : '실패한다면: 손절선 이탈, 또는 거래대금이 꺼지며 체결이 매도 쪽으로 쏠림' });
  return { AGGR: aggr, NEUT: neut, CONS: cons };
}
