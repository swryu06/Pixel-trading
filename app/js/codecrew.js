// 🔢 코드 직원: 재윤(수급) · 헌재(파생) · 성안(매매 계획) · 태오·서진·민호(리스크 팀)를 AI 대신 코드로 (AI 0원)
//  + 민재(차트) 코드 점수 그림자 (AI 점수 옆에 같이 기록 → 성적표에서 "민재(코드)" 적중률로 비교, 점수판엔 안 들어감)
//  결과 모양은 AI 때와 똑같음 (점수판 · 토론 근거 · 승우 최종 · 엔진이 그대로 읽음). ⚙ "🔢 코드 직원"을 끄면 예전 AI로
//  📏 calc: 직원을 눌렀을 때 보여 줄 계산표 (값 · 기준 · 몇 점). 걸리지 않은 기준도 "0점"으로 다 보여 줌
//  🔧 기준 숫자(K)는 tune.js 가 거래 3번마다 기록으로 다시 채점해서 조금씩 조정
import { SCALP } from './sim.js';
import { quickScore } from './ta.js';
import { load } from './store.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const half = x => Math.round(clamp(x, -2, 2) * 2) / 2; // 점수는 -2~+2, 0.5 단위
const sgn = n => (n > 0 ? '+' : '') + n;
const fin = Number.isFinite;
const pts = n => n ? `${sgn(n)}점` : '0점';

// 🔧 조정되는 기준 숫자 (기본값 · 범위). 그 외 숫자는 고정
export const KNOBS = {
  DIANA: { imb: { v: 0.3, min: 0.15, max: 0.6, label: '호가 쏠림 기준' }, valX: { v: 2, min: 1.3, max: 4, label: '거래대금 몰림 기준(배)' }, spread: { v: 0.3, min: 0.15, max: 0.6, label: '호가 차이 기준(%)' }, kgap: { v: 2, min: 1, max: 4, label: '김프 과열 기준(%p)' } },
  LEVI: { fund: { v: 0.05, min: 0.02, max: 0.12, label: '펀딩비 과열 기준(%)' }, oi: { v: 10, min: 5, max: 25, label: '미결제약정 급증 기준(%)' }, ls: { v: 2.5, min: 1.5, max: 4, label: '롱 쏠림 기준(롱숏 비율)' }, taker: { v: 1.1, min: 1.03, max: 1.3, label: '테이커 매수 우위 기준' } },
  TARO_CODE: { ret15: { v: 0.3, min: 0.1, max: 1, label: '15분 상승 기준(%)' }, valX: { v: 1.5, min: 1.1, max: 3, label: '거래대금 동반 기준(배)' }, rsiHot: { v: 75, min: 65, max: 85, label: '5분봉 과열 RSI' } },
  BLITZ: { stopX: { v: 1, min: 0.7, max: 1.5, label: '손절 폭 배수 (시완 추천 × )' }, tgtX: { v: 1, min: 0.7, max: 1.5, label: '목표 배수' } },
};
export const knobDefaults = who => Object.fromEntries(Object.entries(KNOBS[who]).map(([k, x]) => [k, x.v]));
export const knobs = (who, saved = load('tune', null)) => ({ ...knobDefaults(who), ...(saved?.knobs?.[who] || {}) });

// ── 재윤 (수급: 호가 쏠림 · 스프레드 · 거래대금 몰림 · 김프) ───────────────
export const dianaInp = (p, btcKimchi = null) => ({ imb: p.book?.imbalance ?? null, spread: p.book?.spreadPct ?? null, valX: p.sf?.value5mVsAvg ?? null, ret5m: p.sf?.ret5m ?? null, volZ: p.f?.volZ ?? null, chg: p.ticker?.chg24h ?? null, kimchi: p.kimchi ?? null, btcK: btcKimchi });
export function dianaScore(x, K) {
  let s = 0; const ev = [], calc = [];
  if (fin(x.imb)) { const d = x.imb >= K.imb ? 0.5 : x.imb <= -K.imb ? -0.5 : 0; s += d; calc.push(`호가 쏠림 ${sgn(x.imb)} (기준 ±${K.imb}) → ${pts(d)}`); if (d) ev.push(`호가 ${d > 0 ? '매수' : '매도'}벽 우세 (쏠림 ${sgn(x.imb)})`); }
  if (fin(x.spread)) { const d = x.spread > K.spread ? -0.5 : 0; s += d; calc.push(`호가 차이 ${x.spread}% (기준 ${K.spread}% 넘으면 −) → ${pts(d)}`); if (d) ev.push(`호가 차이 ${x.spread}% (체결 밀림)`); }
  if (fin(x.valX)) {
    const d = x.valX >= K.valX && x.ret5m > 0 ? 1 : x.valX >= K.valX && x.ret5m < 0 ? -1 : x.valX < 0.5 ? -0.5 : 0; s += d;
    calc.push(`5분 거래대금 평소 ${x.valX}배 · 5분 ${sgn(x.ret5m ?? 0)}% (기준 ${K.valX}배 이상이면 방향대로 ±1, 0.5배 미만 −0.5) → ${pts(d)}`);
    if (d) ev.push(d > 0 ? `최근 5분 거래대금 평소 ${x.valX}배 + 가격 ${sgn(x.ret5m)}% (돈이 들어옴)` : d === -1 ? `최근 5분 거래대금 평소 ${x.valX}배인데 가격 ${x.ret5m}% (돈이 빠짐)` : `최근 5분 거래대금 평소의 ${x.valX}배 (한산)`);
  } else if (fin(x.volZ)) { const d = x.volZ >= 2 ? ((x.chg ?? 0) >= 0 ? 0.5 : -0.5) : 0; s += d; calc.push(`거래량 volZ ${x.volZ} · 24시간 ${sgn(x.chg ?? 0)}% (2 이상이면 방향대로 ±0.5) → ${pts(d)}`); if (d) ev.push(`거래량 급증 (volZ ${x.volZ})`); }
  if (fin(x.kimchi) && fin(x.btcK)) {
    const gap = +(x.kimchi - x.btcK).toFixed(2), d = gap >= K.kgap ? -0.5 : gap <= -1.5 ? -0.5 : 0; s += d;
    calc.push(`김프 ${x.kimchi}% − BTC 김프 ${x.btcK}% = ${sgn(gap)}%p (기준 +${K.kgap}%p 이상 과열, −1.5%p 이하 매도 우위) → ${pts(d)}`);
    if (d) ev.push(gap > 0 ? `김프 ${x.kimchi}% (BTC보다 ${gap}%p 높음 · 국내 과열)` : `김프 ${x.kimchi}% (BTC보다 ${gap}%p 낮음 · 국내 매도 우위)`);
  }
  const score = half(s);
  calc.push(`합계 ${sgn(+s.toFixed(2))} → ${sgn(score)}점 (−2~+2, 0.5 단위)`);
  return { score, ev, calc };
}
export function dianaItem(p, btcKimchi = null, K = knobs('DIANA')) {
  const inp = dianaInp(p, btcKimchi), { score, ev, calc } = dianaScore(inp, K);
  return { market: p.market, score, view: score > 0 ? '돈이 들어오는 쪽' : score < 0 ? '돈이 빠지거나 체결이 불리한 쪽' : '수급 특이점 없음', evidence: ev.length ? ev : ['수급 수치 평범'], calc, inp };
}
export function dianaCode(ctx) {
  const K = knobs('DIANA'), items = ctx.snap.picks.map(p => dianaItem(p, ctx.snap.market?.btcKimchi, K));
  return { summary: codeSummary(items, ctx, '수급'), items, code: true };
}

// ── 헌재 (바이낸스 선물: 펀딩비 · 미결제약정 · 롱숏 · 테이커) ───────────────
export const leviInp = p => p.deriv ? { fund: p.deriv.fundingPct ?? null, oi: p.deriv.oiChg4hPct ?? null, ls: p.deriv.longShortRatio ?? null, taker: p.deriv.takerBuySell4h ?? null, ret: p.sf?.ret60m ?? p.f?.ret1h ?? 0 } : null;
export function leviScore(x, K) {
  if (!x) return { score: 0, ev: [], calc: ['바이낸스 선물에 없는 코인 → 0점'] };
  let s = 0; const ev = [], calc = [];
  if (fin(x.fund)) {
    const d = x.fund >= K.fund * 2 ? -1.5 : x.fund >= K.fund ? -1 : x.fund <= -0.03 ? 0.5 : 0; s += d;
    calc.push(`펀딩비 ${x.fund}% (기준 ${K.fund}% 이상 −1, ${+(K.fund * 2).toFixed(3)}% 이상 −1.5, −0.03% 이하 +0.5) → ${pts(d)}`);
    if (d) ev.push(d > 0 ? `펀딩비 ${x.fund}% (숏 과열 · 숏 스퀴즈 가능)` : `펀딩비 ${x.fund}% (롱 ${d < -1 ? '크게 ' : ''}과열)`);
  }
  if (fin(x.oi)) { const d = x.oi >= K.oi && x.ret > 0 ? -0.5 : 0; s += d; calc.push(`미결제약정 4시간 ${sgn(x.oi)}% · 가격 ${sgn(x.ret)}% (기준 ${K.oi}% 이상 + 상승 중이면 레버리지 추격 −0.5) → ${pts(d)}`); if (d) ev.push(`미결제약정 4시간 ${sgn(x.oi)}% (레버리지 추격)`); }
  if (fin(x.ls)) { const d = x.ls >= K.ls ? -0.5 : x.ls <= 0.7 ? 0.5 : 0; s += d; calc.push(`롱숏 계정 비율 ${x.ls} (기준 ${K.ls} 이상 −0.5, 0.7 이하 +0.5) → ${pts(d)}`); if (d) ev.push(`롱숏 계정 비율 ${x.ls} (${d < 0 ? '롱' : '숏'} 쏠림)`); }
  if (fin(x.taker)) { const lo = +(2 - K.taker).toFixed(2), d = x.taker >= K.taker ? 0.5 : x.taker <= lo ? -0.5 : 0; s += d; calc.push(`테이커 매수/매도 ${x.taker} (기준 ${K.taker} 이상 +0.5, ${lo} 이하 −0.5) → ${pts(d)}`); if (d) ev.push(`테이커 매수/매도 ${x.taker} (시장가 ${d > 0 ? '매수' : '매도'} 우위)`); }
  const score = half(s);
  calc.push(`합계 ${sgn(+s.toFixed(2))} → ${sgn(score)}점`);
  return { score, ev, calc };
}
export function leviItem(p, K = knobs('LEVI')) {
  const inp = leviInp(p), { score, ev, calc } = leviScore(inp, K);
  if (!inp) return { market: p.market, score: 0, view: '바이낸스 선물 없음 (0점)', evidence: ['선물 데이터 없음'], calc, inp: null };
  return { market: p.market, score, view: score > 0 ? '레버리지 구조가 상승에 유리' : score < 0 ? '레버리지 과열 · 청산 위험' : '선물 특이점 없음', evidence: ev.length ? ev : [`펀딩비 ${inp.fund}% (평범)`], calc, inp };
}
export function leviCode(ctx) {
  const K = knobs('LEVI'), items = ctx.snap.picks.map(p => leviItem(p, K));
  return { summary: codeSummary(items, ctx, '선물'), items, code: true };
}

// ── 민재 코드 그림자 (차트: 1분·5분봉 힘 · 거래대금 · 과열 · 추세) ───────────
export const taroInp = (p, sc = true) => sc && p.sf ? { sc: true, ret5m: p.sf.ret5m, ret15m: p.sf.ret15m, up10: p.sf.upBars10m, valX: p.sf.value5mVsAvg, pos: p.sf.posIn60mRangePct, ema: p.sf.m5?.aboveEma20 ?? null, macd: p.sf.m5?.macdHist ?? null, rsi: p.sf.m5?.rsi14 ?? null, down1h: p.f?.trend1h === 'down' } : { sc: false, q: quickScore(p.f || {}) };
export function taroScore(x, K) {
  if (!x.sc) return { score: half(x.q / 2), ev: [`차트 점수 ${x.q}`], calc: [`15분봉 차트 점수 ${x.q} ÷ 2 → ${sgn(half(x.q / 2))}점`] };
  let s = 0; const ev = [], calc = [];
  const step = (d, text, e) => { s += d; calc.push(`${text} → ${pts(d)}`); if (d && e) ev.push(e); };
  step(x.ret15m >= K.ret15 ? 0.5 : x.ret15m <= -0.5 ? -0.5 : 0, `15분 ${sgn(x.ret15m)}% (기준 +${K.ret15}% 이상 +0.5, −0.5% 이하 −0.5)`, `15분 ${sgn(x.ret15m)}%`);
  step(x.ret5m > 0 && x.up10 >= 6 ? 0.5 : x.up10 <= 3 ? -0.5 : 0, `최근 10분 양봉 ${x.up10}개 · 5분 ${sgn(x.ret5m)}% (6개 이상+상승 +0.5, 3개 이하 −0.5)`, `최근 10분 양봉 ${x.up10}개`);
  step(x.valX >= K.valX && x.ret5m > 0 ? 0.5 : 0, `거래대금 평소 ${x.valX}배 (기준 ${K.valX}배 이상 + 상승 +0.5)`, `거래대금 ${x.valX}배와 함께 오름`);
  if (x.ema != null) step(x.ema ? 0.25 : -0.25, `5분봉 EMA20 ${x.ema ? '위' : '아래'}`);
  if (x.macd != null) step(x.macd > 0 ? 0.25 : -0.25, `5분봉 MACD 히스토그램 ${x.macd > 0 ? '+' : '−'}`);
  if (x.rsi != null) step(x.rsi >= K.rsiHot ? -1 : 0, `5분봉 RSI ${x.rsi} (기준 ${K.rsiHot} 이상 과열 −1)`, `5분봉 RSI ${x.rsi} (과열)`);
  step(x.pos >= 90 && x.ret15m >= 1.5 ? -0.5 : 0, `1시간 범위 위치 ${x.pos}% · 15분 ${sgn(x.ret15m)}% (90% 이상 + 1.5% 이상 꼭대기 추격 −0.5)`, `1시간 범위 꼭대기(${x.pos}%) 추격`);
  step(x.down1h ? -0.5 : 0, `1시간 추세 ${x.down1h ? '하락' : '하락 아님'}`, '1시간 하락 추세');
  const score = half(s);
  calc.push(`합계 ${sgn(+s.toFixed(2))} → ${sgn(score)}점`);
  return { score, ev, calc };
}
export function taroItem(p, sc = true, K = knobs('TARO_CODE')) {
  const inp = taroInp(p, sc), { score, ev, calc } = taroScore(inp, K);
  return { market: p.market, score, view: '차트 코드 점수 (그림자)', evidence: ev.length ? ev : ['차트 특이점 없음'], calc, inp };
}
export const taroCode = (ctx, sc) => { const K = knobs('TARO_CODE'); return { items: ctx.snap.picks.map(p => taroItem(p, sc, K)), code: true }; };

function codeSummary(items, ctx, what) {
  const name = m => ctx.snap.picks.find(p => p.market === m)?.name || m;
  const top = items.filter(i => i.score).sort((a, b) => Math.abs(b.score) - Math.abs(a.score)).slice(0, 2);
  return (top.length ? top.map(i => `${name(i.market)} ${sgn(i.score)} (${i.evidence[0]})`).join(' · ') : `후보 ${what} 특이점 없음`) + ' (코드 계산, AI 0원)';
}

// ── 성안 (매매 계획: 손절 · 목표) ──────────────────────────────────────
//  ⚡스캘핑: 시완 추천 손절 × 🔧손절 배수 · 박스 돌파면 박스 상단 조금 아래 · 목표는 손절 × 1.7 이상 (60분 안 거리)
//  그 외: 손절 15분봉 ATR × 1.5 (0.6~5%) · 목표 손절 × 2
export function blitzPlan(pick, sc, K = knobs('BLITZ')) {
  const p = pick.ticker.price, calc = [];
  let stopPct, targetPct, why;
  if (sc) {
    const base = pick.sim?.stopPct || 1.5 * (pick.sf?.m5?.atrPct || pick.sim?.atr5 || 0.4);
    stopPct = clamp(base * K.stopX, SCALP.stopMin, SCALP.stopMax);
    calc.push(`시완 추천 손절 ${+base.toFixed(2)}% × 손절 배수 ${K.stopX} = ${+(base * K.stopX).toFixed(2)}% → ${SCALP.stopMin}~${SCALP.stopMax}% 안으로 ${+stopPct.toFixed(2)}%`);
    why = `시완 추천 손절 ${+base.toFixed(2)}%${K.stopX !== 1 ? ` × ${K.stopX}` : ''} (20분 흔들림 손절 확률 기준)`;
    const box = pick.sim?.breakout?.boxHi;
    if (box > 0 && box < p) {
      const bs = (1 - box * 0.998 / p) * 100, ok = bs >= SCALP.stopMin && bs <= SCALP.stopMax;
      calc.push(`박스 돌파: 박스 상단 ${box}원 × 0.998 → 손절 ${bs.toFixed(2)}% (${ok ? `${SCALP.stopMin}~${SCALP.stopMax}% 안이라 이걸 씀` : '범위 밖이라 안 씀'})`);
      if (ok) { stopPct = bs; why = `박스 돌파라 박스 상단(${box}) 조금 아래에 손절`; }
    }
    const simT = pick.sim?.targetPct || 0;
    targetPct = Math.max(simT * K.tgtX, stopPct * SCALP.targetMult);
    targetPct = Math.min(targetPct, Math.max(SCALP.targetMax, stopPct * SCALP.targetMult));
    calc.push(`목표: 시완 목표 ${simT}% × 목표 배수 ${K.tgtX}와 손절 × ${SCALP.targetMult}(${(stopPct * SCALP.targetMult).toFixed(2)}%) 중 큰 값, 최대 ${Math.max(SCALP.targetMax, +(stopPct * SCALP.targetMult).toFixed(2))}% → ${targetPct.toFixed(2)}%`);
  } else {
    stopPct = clamp(1.5 * (pick.f?.atrPct || 1), 0.6, 5); targetPct = stopPct * 2;
    why = `15분봉 ATR ${pick.f?.atrPct ?? '?'}% × 1.5`;
    calc.push(`손절: 15분봉 ATR ${pick.f?.atrPct ?? '?'}% × 1.5 → ${stopPct.toFixed(2)}% (0.6~5%)`, `목표: 손절 × 2 → ${targetPct.toFixed(2)}%`);
  }
  const r = x => +x.toPrecision(6);
  const stop_price = r(p * (1 - stopPct / 100)), target_price = r(p * (1 + targetPct / 100));
  calc.push(`현재가 ${p}원 → 손절 ${stop_price}원 · 목표 ${target_price}원`);
  return { stop_price, target_price, size_pct: 100, code: true, calc, rationale: `${why} · 목표는 손절 폭의 ${+(targetPct / stopPct).toFixed(2)}배. 크기는 코드가 변동성·손실 한도로 정함.`,
    summary: `${pick.name} 계획: 손절 ${stop_price.toLocaleString()}원(-${stopPct.toFixed(2)}%) · 목표 ${target_price.toLocaleString()}원(+${targetPct.toFixed(2)}%) (코드 계산, AI 0원)` };
}
// 관망 이유가 타이밍일 때 대기 작전 가격: 바로 위 저항이면 1시간 고점 위 돌파, 꼭대기 추격이면 평균 가격(VWAP) 또는 ATR만큼 아래 눌림
export function blitzWait(pick, codes, sc) {
  const p = pick.ticker.price, sf = pick.sf;
  const atr = sc ? (sf?.m5?.atrPct || pick.sim?.atr5 || 0.4) : (pick.f?.atrPct || 1);
  const out = { wait_price: 0, ...(sc ? { breakout_price: 0 } : {}), stop_price: 0, target_price: 0 };
  if (sc && codes.includes('resistance') && sf?.hi60m > p) {
    const bo = sf.hi60m * 1.001, up = (bo / p - 1) * 100;
    if (up >= 0.1 && up <= 1.5) return { ...out, breakout_price: +bo.toPrecision(6), calc: [`관망 이유: 바로 위 저항`, `1시간 고점 ${sf.hi60m}원 × 1.001 = ${+bo.toPrecision(6)}원 (현재가보다 +${up.toFixed(2)}%, 0.1~1.5% 안이라 돌파 작전)`], rationale: `1시간 고점 ${sf.hi60m}원을 거래량과 함께 넘으면 삼`, summary: `${pick.name} 돌파 ↑ ${(+bo.toPrecision(6)).toLocaleString()}원 대기 (1시간 고점 위, 코드 계산)` };
  }
  const vw = sc && fin(sf?.vsVwap60mPct) ? p / (1 + sf.vsVwap60mPct / 100) : null;
  const drop = vw && vw < p ? (1 - vw / p) * 100 : null;
  const maxDrop = sc ? clamp(3 * atr, 0.3, 2) : clamp(3 * atr, 0.5, 5);
  const useVw = drop != null && drop >= (sc ? 0.1 : 0.2) && drop <= maxDrop;
  const w = useVw ? vw : p * (1 - clamp(1.5 * atr, sc ? 0.3 : 0.5, maxDrop) / 100);
  const calc = [`관망 이유: ${codes.join(', ') || '타이밍'}`, vw ? `1시간 평균 거래가(VWAP) ${+vw.toPrecision(6)}원 = 현재가보다 −${drop?.toFixed(2) ?? '?'}% (닿을 만한 거리 ${sc ? 0.1 : 0.2}~${maxDrop.toFixed(2)}% ${useVw ? '안 → VWAP 씀' : '밖 → 안 씀'})` : 'VWAP 자료 없음',
    ...(useVw ? [] : [`ATR ${atr}% × 1.5 아래 → ${+w.toPrecision(6)}원`])];
  return { ...out, wait_price: +w.toPrecision(6), calc, rationale: useVw ? `1시간 평균 거래가(VWAP) ${(+vw.toPrecision(6))}원까지 눌리면 삼` : `ATR ${atr}%의 1.5배만큼 눌리면 삼`, summary: `${pick.name} 눌림 ↓ ${(+w.toPrecision(6)).toLocaleString()}원 대기 (${useVw ? 'VWAP' : 'ATR 1.5배 아래'}, 코드 계산)` };
}

// ── 태오·서진·민호 (리스크 팀) ───────────────────────────────────────────
//  위험 코드를 데이터로 찾고(AI 때와 같은 목록), 성향마다 찬반·크기를 다르게. 결정은 그대로 승우가 세 의견을 듣고 함
const SERIOUS = ['sell_pressure', 'thin_book', 'chasing_top', 'downtrend'];
// 위험 점검표: 모든 점검을 값과 기준과 함께 (걸린 것만 found)
export function riskChecks(pick, sc) {
  const sf = pick.sf, f = pick.f || {}, t = pick.tape, b = pick.book, rows = [];
  const chk = (code, on, text, ev) => rows.push({ code, on: !!on, text, ev });
  if (t && fin(t.buyPct)) chk('sell_pressure', t.buyPct <= 40, `최근 체결 중 시장가 매수 ${t.buyPct}% (40% 이하면 매도 쏠림)`, `최근 체결 중 시장가 매수 ${t.buyPct}%`);
  if (sc && sf) {
    chk('chasing_top', sf.ret15m >= 2 || (sf.posIn60mRangePct >= 95 && sf.ret5m >= 1) || sf.m5?.rsi14 >= 75, `15분 ${sgn(sf.ret15m)}% (2% 이상) · 1시간 범위 ${sf.posIn60mRangePct}% + 5분 ${sgn(sf.ret5m)}% (95%·1% 이상) · 5분봉 RSI ${sf.m5?.rsi14 ?? '?'} (75 이상) 중 하나면 꼭대기 추격`, `15분 ${sgn(sf.ret15m)}% · 1시간 범위 ${sf.posIn60mRangePct}% 위치 · 5분봉 RSI ${sf.m5?.rsi14 ?? '?'}`);
    if (fin(sf.value5mVsAvg)) chk('no_volume', sf.value5mVsAvg < 0.6 && sf.ret15m > 0.5, `거래대금 평소 ${sf.value5mVsAvg}배 (0.6배 미만) + 15분 ${sgn(sf.ret15m)}% (0.5% 넘게 오름)이면 거래대금 없이 오름`, `거래대금 평소 ${sf.value5mVsAvg}배인데 15분 ${sgn(sf.ret15m)}%`);
    if (sf.m5) chk('downtrend', !sf.m5.aboveEma20 && sf.ret60m <= -1, `5분봉 EMA20 ${sf.m5.aboveEma20 ? '위' : '아래'} · 1시간 ${sgn(sf.ret60m)}% (EMA20 아래 + −1% 이하면 하락 추세)`, `5분봉 EMA20 아래 · 1시간 ${sf.ret60m}%`);
  } else {
    chk('chasing_top', f.rsi14 > 75 || f.ret1h > 5, `RSI ${f.rsi14} (75 초과) · 1시간 ${sgn(f.ret1h ?? 0)}% (5% 초과)`, `RSI ${f.rsi14} · 1시간 ${sgn(f.ret1h ?? 0)}%`);
    chk('downtrend', f.trend1h === 'down', `1시간 추세 ${f.trend1h || '?'}`, '1시간 하락 추세');
  }
  if (b && fin(b.spreadPct)) chk('thin_book', b.spreadPct > 0.3, `호가 차이 ${b.spreadPct}% (0.3% 넘으면 얇음)`, `호가 차이 ${b.spreadPct}%`);
  if (b && fin(b.imbalance)) chk('resistance', b.imbalance <= -0.4, `호가 쏠림 ${sgn(b.imbalance)} (−0.4 이하면 매도벽)`, `호가 매도벽 (쏠림 ${b.imbalance})`);
  return rows;
}
export const riskFind = (pick, sc) => riskChecks(pick, sc).filter(r => r.on).map(r => ({ code: r.code, ev: r.ev }));
export function riskTeamCode(pick, sc, strong = false) {
  const rows = riskChecks(pick, sc), found = rows.filter(r => r.on), n = found.length, codes = found.map(x => x.code), evid = found.map(x => x.ev).join(' · ');
  const serious = found.filter(x => SERIOUS.includes(x.code));
  const table = rows.map(r => `${r.on ? '⚠ 걸림' : '✓ 통과'} · ${r.text}`);
  const mk = (approve, size, view, rule, extra = {}) => ({ view, key_risk: found[0]?.ev || '데이터로 확인된 큰 위험 없음', approve, risk_codes: approve ? [] : codes, risk_evidence: approve ? '' : evid, size_multiplier: +clamp(size, 0.25, 1).toFixed(2), code: true,
    calc: [...table, `걸린 위험 ${n}개 → ${rule}`], ...extra });
  const aggr = mk(n < 3, 1 - 0.15 * n, n ? `위험 ${n}개가 있지만 근거가 살아 있으면 들어갈 만해요.` : '데이터상 큰 위험이 없어 크게 들어갈 만해요.', `공격형: 3개 이상이면 반대 · 크기 1 − 0.15×${n} = ×${+clamp(1 - 0.15 * n, 0.25, 1).toFixed(2)}`);
  const neut = mk(n < 2, 1 - 0.25 * n, n ? `위험 ${n}개만큼 크기를 줄이는 게 균형이 맞아요.` : '기회와 위험이 균형이라 평소 크기가 맞아요.', `중립형: 2개 이상이면 반대 · 크기 1 − 0.25×${n} = ×${+clamp(1 - 0.25 * n, 0.25, 1).toFixed(2)}`);
  const consNo = !strong && serious.length >= 1;
  const cons = mk(!consNo, 1 - 0.35 * n, consNo ? `${serious.map(x => x.ev).join(' · ')}. 실패할 경로가 데이터로 보여요.` : n ? '위험이 있으니 작게 들어가요.' : '지금 데이터로는 막을 이유가 없어요.',
    `보수형: 큰 위험(매도 쏠림·호가 얇음·꼭대기 추격·하락 추세) 1개 이상이면 반대${strong ? ' (⭐ 압도적 점수라 반대 대신 크기만)' : ''} · 크기 1 − 0.35×${n} = ×${+clamp(1 - 0.35 * n, 0.25, 1).toFixed(2)}`,
    { premortem: found[0] ? `실패한다면: ${found[0].ev}` : '실패한다면: 손절선 이탈, 또는 거래대금이 꺼지며 체결이 매도 쪽으로 쏠림' });
  return { AGGR: aggr, NEUT: neut, CONS: cons };
}
