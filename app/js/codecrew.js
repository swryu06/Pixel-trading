// 🔢 코드 직원: 재윤(수급) · 헌재(파생) · 성안(매매 계획) · 태오·서진·민호(리스크 팀)를 AI 대신 코드로 (AI 0원)
//  + 민재(차트) 코드 점수 그림자 (AI 점수 옆에 같이 기록 → 성적표에서 "민재(코드)" 적중률로 비교, 점수판엔 안 들어감)
//  결과 모양은 AI 때와 똑같음 (점수판 · 토론 근거 · 승우 최종 · 엔진이 그대로 읽음). ⚙ "🔢 코드 직원"을 끄면 예전 AI로
//  📏 calc: 직원을 눌렀을 때 보여 줄 계산표 (값 · 기준 · 몇 점). 걸리지 않은 기준도 "0점"으로 다 보여 줌
//  🔧 기준 숫자(K)는 tune.js 가 거래 3번마다 기록으로 다시 채점해서 조금씩 조정
import { SCALP } from './sim.js';
import { SU_KO, suLine, suFresh, suPlan } from './setups.js'; // 📐 v195
import { quickScore } from './ta.js';
import { load } from './store.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const half = x => Math.round(clamp(x, -2, 2) * 2) / 2; // 점수는 -2~+2, 0.5 단위
const sgn = n => (n > 0 ? '+' : '') + n;
const fin = Number.isFinite;
const pts = n => n ? `${sgn(n)}점` : '0점';

// 🔧 조정되는 기준 숫자 (기본값 · 범위). 그 외 숫자는 고정
export const KNOBS = {
  DIANA: { valX: { v: 2, min: 1.3, max: 4, label: '거래대금 몰림 기준(배)' }, spread: { v: 0.3, min: 0.15, max: 0.6, label: '호가 차이 기준(%)' }, kgap: { v: 2, min: 1, max: 4, label: '김프 과열 기준(%p)' } },
  LEVI: { fund: { v: 0.05, min: 0.02, max: 0.12, label: '펀딩비 과열 기준(%)' }, oi: { v: 10, min: 5, max: 25, label: '미결제약정 급증 기준(%)' }, ls: { v: 2.5, min: 1.5, max: 4, label: '롱 쏠림 기준(롱숏 비율)' }, taker: { v: 1.1, min: 1.03, max: 1.3, label: '테이커 매수 우위 기준' } },
  TARO_CODE: { ret15: { v: 0.3, min: 0.1, max: 1, label: '15분 상승 기준(%)' }, valX: { v: 1.5, min: 1.1, max: 3, label: '거래대금 동반 기준(배)' }, rsiHot: { v: 75, min: 65, max: 85, label: '5분봉 과열 RSI' } },
  TAPE: { buy: { v: 60, min: 52, max: 70, label: '체결 매수 쏠림 기준(%)' }, pace: { v: 2, min: 1.3, max: 4, label: '체결 속도 급증 기준(배)' }, depth: { v: 1.5, min: 1.2, max: 3, label: '호가 두께 기준(배)' } },
  RISK: { sell: { v: 40, min: 30, max: 47, label: '매도 쏠림 걸림(시장가 매수 % 이하)' }, chase15: { v: 2, min: 1, max: 4, label: '꼭대기 추격 걸림(15분 상승 %)' }, rsiHot: { v: 75, min: 65, max: 85, label: '꼭대기 추격 걸림(5분봉 RSI)' }, spread: { v: 0.3, min: 0.15, max: 0.6, label: '호가 얇음 걸림(호가 차이 %)' }, wall: { v: 0.4, min: 0.2, max: 0.7, label: '매도벽 걸림(호가 쏠림 −)' }, down60: { v: 1, min: 0.5, max: 2, label: '하락 추세 걸림(1시간 −%)' }, btc: { v: 1, min: 0.5, max: 2, label: 'BTC 급락 걸림(15분 −%)' } },
  BLITZ: { stopX: { v: 1, min: 0.7, max: 1.5, label: '손절 폭 배수 (시완 추천 × )' }, tgtX: { v: 1, min: 0.7, max: 1.5, label: '목표 배수' } },
};
export const knobDefaults = who => Object.fromEntries(Object.entries(KNOBS[who]).map(([k, x]) => [k, x.v]));
export const knobs = (who, saved = load('tune', null)) => ({ ...knobDefaults(who), ...(saved?.knobs?.[who] || {}) });
// 📐 v228.92 학습 공식 다른 직원에게도 (learnmore.js 가 apply 를 채움 · 없으면 기본 규칙 그대로): 재윤·헌재 점수에 확인된 학습 공식 · 그림자 기록
export const LM = { apply: null };
const lmOn = (who, items, ctx, K, viewOf) => { if (!LM.apply) return items; try { return LM.apply(who, items, ctx?.cfg || {}, K, viewOf) || items; } catch { return items; } };
const dView = s => (s > 0 ? '돈이 들어오는 쪽' : s < 0 ? '돈이 빠지거나 체결이 불리한 쪽' : '수급 특이점 없음');
const lView = s => (s > 0 ? '레버리지 구조가 상승에 유리' : s < 0 ? '레버리지 과열 · 청산 위험' : '선물 특이점 없음');

// ── 재윤 (수급: 스프레드 · 거래대금 몰림 · 김프. 호가 쏠림은 하준과 겹쳐 점수에서 뺌) ───────────────
export const dianaInp = (p, btcKimchi = null) => ({ imb: p.book?.imbalance ?? null, spread: p.book?.spreadPct ?? null, valX: p.sf?.value5mVsAvg ?? null, ret5m: p.sf?.ret5m ?? null, volZ: p.f?.volZ ?? null, chg: p.ticker?.chg24h ?? null, kimchi: p.kimchi ?? null, btcK: btcKimchi });
export function dianaScore(x, K) {
  let s = 0; const ev = [], calc = [];
  if (fin(x.imb)) calc.push(`호가 쏠림 ${sgn(x.imb)} → 점수 안 줌 (호가 두께는 하준이 봄 · 두 번 세지 않게)`);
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
  const K = knobs('DIANA'), items = lmOn('DIANA', ctx.snap.picks.map(p => dianaItem(p, ctx.snap.market?.btcKimchi, K)), ctx, K, dView);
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
  const K = knobs('LEVI'), items = lmOn('LEVI', ctx.snap.picks.map(p => leviItem(p, K)), ctx, K, lView);
  for (const it of items) { try { const l = d5Line(ctx.snap.picks.find(p => p.market === it.market)?.d5); if (l) it.calc = [...(it.calc || []), l]; } catch { /* 계산표 그대로 */ } }
  return { summary: codeSummary(items, ctx, '선물'), items, code: true };
}
// 📊 헌재 5분 선물 (계산표에 한 줄 · 점수엔 안 씀 · 기록만): 없으면 null
export function d5Line(d) {
  if (!d) return null;
  const pc = v => (fin(v) ? `${sgn(+v.toFixed(2))}%` : '—'), x = v => (fin(v) ? String(+v.toFixed(2)) : '—');
  return `📊 5분 선물 (기록만 · 점수 안 줌): 미결제약정 5분 ${pc(d.oi5)} · 30분 ${pc(d.oi30)} · 시장가 매수÷매도 ${x(d.tk5)} · 롱숏 계정 ${x(d.ls5)}`;
}

// ── 민재 코드 그림자 (차트: 1분·5분봉 힘 · 거래대금 · 과열 · 추세) ───────────
//  🔧 민재 코드 강화: 새 입력(vw 1시간 VWAP 거리 % · r30 30분 % · atr 5분봉 ATR % · bo 1시간 박스 상단 대비 % · sp 호가 차이 %)도 같이 기록
//   → 기본 규칙 점수엔 안 씀(무게 0) · 📐 학습 공식(tarolearn.js)이 시험·새 회의 확인을 통과했을 때만 씀
const r2c = x => +x.toFixed(2);
export const taroInp = (p, sc = true) => sc && p.sf ? { sc: true, ret5m: p.sf.ret5m, ret15m: p.sf.ret15m, up10: p.sf.upBars10m, valX: p.sf.value5mVsAvg, pos: p.sf.posIn60mRangePct, ema: p.sf.m5?.aboveEma20 ?? null, macd: p.sf.m5?.macdHist ?? null, rsi: p.sf.m5?.rsi14 ?? null, down1h: p.f?.trend1h === 'down', ...taroNewInp(p) } : { sc: false, q: quickScore(p.f || {}) };
// 새 입력 (없으면 null): 박스 = 시완 1시간 박스(지금 봉 전 5분봉 12개) 상단 대비 현재가 % (+ 면 돌파)
function taroNewInp(p) {
  const sf = p.sf, px = sf.price ?? p.ticker?.price, box = p.sim?.boxHi ?? p.sim?.breakout?.boxHi, n = v => (fin(v) ? v : null);
  return { vw: n(sf.vsVwap60mPct), r30: n(sf.ret30m), atr: n(sf.m5?.atrPct ?? p.sim?.atr5), bo: box > 0 && px > 0 ? r2c((px / box - 1) * 100) : null, sp: n(p.book?.spreadPct) };
}
// 규칙 8개 (기본 공식 = 그냥 합계 · 📐 학습 공식은 규칙마다 무게). t: 계산표 글 (입력이 없어 안 따진 규칙은 null) · e: 근거
export const TARO_RULES = ['R15', 'UP10', 'VAL', 'EMA', 'MACD', 'RSI', 'TOP', 'DOWN'];
export const TARO_NEW = ['VW', 'R30', 'NM', 'BO', 'SP']; // 🔧 새 입력 (기본 규칙 무게 0)
export const TARO_KO = { R15: '15분 상승', UP10: '최근 10분 양봉', VAL: '거래대금 동반 상승', EMA: '5분봉 EMA20', MACD: '5분봉 MACD', RSI: '5분봉 RSI 과열', TOP: '1시간 꼭대기 추격', DOWN: '1시간 하락 추세',
  VW: '1시간 평균가(VWAP)와 거리', R30: '30분 등락', NM: '15분 움직임 ÷ 5분봉 ATR', BO: '1시간 박스 돌파', SP: '호가 차이' };
export const TARO_U = { VW: '%', R30: '%', NM: '배', BO: '', SP: '%' }; // 새 입력 단위
export function taroRules(x, K) {
  const r = (k, d, t, e = null) => ({ k, d, t, e });
  return [
    r('R15', x.ret15m >= K.ret15 ? 0.5 : x.ret15m <= -0.5 ? -0.5 : 0, () => `15분 ${sgn(x.ret15m)}% (기준 +${K.ret15}% 이상 +0.5, −0.5% 이하 −0.5)`, () => `15분 ${sgn(x.ret15m)}%`),
    r('UP10', x.ret5m > 0 && x.up10 >= 6 ? 0.5 : x.up10 <= 3 ? -0.5 : 0, () => `최근 10분 양봉 ${x.up10}개 · 5분 ${sgn(x.ret5m)}% (6개 이상+상승 +0.5, 3개 이하 −0.5)`, () => `최근 10분 양봉 ${x.up10}개`),
    r('VAL', x.valX >= K.valX && x.ret5m > 0 ? 0.5 : 0, () => `거래대금 평소 ${x.valX}배 (기준 ${K.valX}배 이상 + 상승 +0.5)`, () => `거래대금 ${x.valX}배와 함께 오름`),
    r('EMA', x.ema == null ? 0 : x.ema ? 0.25 : -0.25, () => (x.ema == null ? null : `5분봉 EMA20 ${x.ema ? '위' : '아래'}`)),
    r('MACD', x.macd == null ? 0 : x.macd > 0 ? 0.25 : -0.25, () => (x.macd == null ? null : `5분봉 MACD 히스토그램 ${x.macd > 0 ? '+' : '−'}`)),
    r('RSI', x.rsi == null ? 0 : x.rsi >= K.rsiHot ? -1 : 0, () => (x.rsi == null ? null : `5분봉 RSI ${x.rsi} (기준 ${K.rsiHot} 이상 과열 −1)`), () => `5분봉 RSI ${x.rsi} (과열)`),
    r('TOP', x.pos >= 90 && x.ret15m >= 1.5 ? -0.5 : 0, () => `1시간 범위 위치 ${x.pos}% · 15분 ${sgn(x.ret15m)}% (90% 이상 + 1.5% 이상 꼭대기 추격 −0.5)`, () => `1시간 범위 꼭대기(${x.pos}%) 추격`),
    r('DOWN', x.down1h ? -0.5 : 0, () => `1시간 추세 ${x.down1h ? '하락' : '하락 아님'}`, () => '1시간 하락 추세'),
  ];
}
// 새 입력을 학습용 숫자로 (잘라서 · 없으면 null): VWAP 거리 ±3% · 30분 ±5% · 15분 ÷ 5분봉 ATR ±4배 · 박스 돌파 1/0 (박스 없으면 1시간 범위 100% = 돌파) · 호가 차이 0~1%
export function taroNew(x) {
  const f = v => (v == null || v === '' || typeof v === 'boolean' || !fin(+v) ? null : +v);
  const vw = f(x.vw), r30 = f(x.r30), r15 = f(x.ret15m), atr = f(x.atr), bo = f(x.bo), pos = f(x.pos), sp = f(x.sp);
  return { VW: vw == null ? null : clamp(vw, -3, 3), R30: r30 == null ? null : clamp(r30, -5, 5), NM: r15 != null && atr > 0 ? r2c(clamp(r15 / Math.max(atr, 0.05), -4, 4)) : null,
    BO: bo != null ? (bo > 0 ? 1 : 0) : pos != null ? (pos >= 100 ? 1 : 0) : null, SP: sp == null ? null : clamp(sp, 0, 1) };
}
// 학습 줄: [규칙 8개 점수 · 새 입력 5개] (TARO_RULES · TARO_NEW 순서)
export const taroFeat = (x, K) => [...taroRules(x, K).map(r => r.d), ...Object.values(taroNew(x))];
const quarter = x => Math.round(clamp(x, -2, 2) * 4) / 4; // 📐 학습 공식 점수는 0.25 단위 (📈 점수판 크기 표 taroMap 은 칸 수와 상관없이 순서대로 맞춤)
// L: 📐 학습 공식 { w: 규칙·새 입력 무게, mu: 새 입력 평균, mix: 섞는 비율 } (시험·확인 통과했을 때만 · 없으면 기본 규칙)
export function taroScore(x, K, L = null) {
  if (!x.sc) return { score: half(x.q / 2), ev: [`차트 점수 ${x.q}`], calc: [`15분봉 차트 점수 ${x.q} ÷ 2 → ${sgn(half(x.q / 2))}점`] };
  const R = taroRules(x, K), s = R.reduce((t, r) => t + r.d, 0), ev = [], calc = [], on = !!L?.w && L.mix > 0, w = k => (fin(L?.w?.[k]) ? L.w[k] : 1);
  for (const r of R) {
    const t = r.t(); if (t == null) continue;
    calc.push(on ? `${t} → ${pts(r.d)} × 학습 무게 ${w(r.k)} = ${pts(r2c(w(r.k) * r.d))}` : `${t} → ${pts(r.d)}`);
    if (r.d && r.e) ev.push(r.e());
  }
  if (!on) { const score = half(s); calc.push(`합계 ${sgn(+s.toFixed(2))} → ${sgn(score)}점`); return { score, ev, calc }; }
  let lv = R.reduce((t, r) => t + w(r.k) * r.d, 0);
  const F = taroNew(x);
  for (const k of TARO_NEW) {
    const v = F[k], wk = fin(L.w[k]) ? L.w[k] : 0, mu = L.mu?.[k] ?? 0, c = v == null ? 0 : wk * (v - mu);
    lv += c;
    const vt = v == null ? '없음 (평균으로 봐서 0점)' : k === 'BO' ? (v ? '돌파' : '안 함') : `${sgn(v)}${TARO_U[k]}`;
    calc.push(`${TARO_KO[k]} ${vt} (평균 ${mu}${TARO_U[k]}) × 학습 무게 ${wk} → ${pts(r2c(c))}`);
    if (Math.abs(c) >= 0.25) ev.push(`${TARO_KO[k]} ${vt} (학습 ${sgn(r2c(c))}점)`);
  }
  const raw = (1 - L.mix) * s + L.mix * lv, score = quarter(raw);
  calc.push(`기본 규칙 합계 ${sgn(r2c(s))} · 학습 공식 ${sgn(r2c(lv))} → 학습 ${Math.round(L.mix * 100)}% 섞음 ${sgn(r2c(raw))} → ${sgn(score)}점 (−2~+2, 0.25 단위)`);
  return { score, ev, calc };
}
export function taroItem(p, sc = true, K = knobs('TARO_CODE'), L = null) {
  const inp = taroInp(p, sc), { score, ev, calc } = taroScore(inp, K, L);
  return { market: p.market, score, view: '차트 코드 점수 (그림자)', evidence: ev.length ? ev : ['차트 특이점 없음'], calc, inp };
}
// ctx.taroLearn: 엔진이 넘기는 📐 학습 공식 (시험·확인 통과했을 때만 · tarolearn taroLearnUse) · 없으면 기본 규칙
export const taroCode = (ctx, sc) => { const K = knobs('TARO_CODE'), L = ctx.taroLearn || null; return { items: ctx.snap.picks.map(p => taroItem(p, sc, K, L)), code: true }; };

// 🔁 v171 같은 매수 몰림 한 번만 세기 (점수판 합계만 · 직원 점수·성적표·환산은 그대로)
//  같은 몰림 = 같은 코인 · 같은 최근 5분 창(후보 자료 sf 의 5분 거래대금 배수 valX · 5분 등락 ret5m)에서 돈이 들어오며 오름:
//   valX ≥ (재윤·민재 코드 기준 중 낮은 값) 이고 ret5m > 0 일 때만 '몰림 있음'
//  그 몰림에서 나온 직원 점수 조각 (원래 점수 단위 · 양수만):
//   재윤 DIANA: 거래대금 몰림 + 상승 (valX ≥ 재윤 기준 · +1) · 민재 코드 TARO_CODE: VAL 규칙 (valX ≥ 민재 기준 · +0.5)
//   하준 TAPE: 최근 3분(5분 창 안) 시장가 매수 쏠림 (+1 / +1.5) + 체결 속도 급증과 함께 매수 (+0.5)
//   헌재 LEVI: 테이커 매수 우위 (+0.5) — 4시간 값이라 같은 5분 창의 선물 시장가 매수÷매도(d5.tk5)도 기준 이상일 때만 같은 몰림으로 봄
//  코드로 계산한 직원만 (본 숫자 inp 가 있을 때) · AI 직원 점수는 어디서 나왔는지 몰라 안 셈
export const BURST = { tapePace: 55 };
export function burstParts(p, reps = {}) {
  const sf = p?.sf || {}, KD = knobs('DIANA'), KT = knobs('TARO_CODE'), KK = knobs('TAPE'), KL = knobs('LEVI');
  const valX = sf.value5mVsAvg, r5 = sf.ret5m;
  if (!fin(valX) || !fin(r5) || !(r5 > 0) || !(valX >= Math.min(KD.valX, KT.valX))) return {};
  const it = r => (r?.items || []).find(i => i.market === p.market) || null, out = {};
  const d = it(reps.DIANA)?.inp; if (d && fin(d.valX) && d.valX >= KD.valX && d.ret5m > 0) out.DIANA = 1;
  const t = it(reps.TARO_CODE)?.inp; if (t?.sc && fin(t.valX) && t.valX >= KT.valX && t.ret5m > 0) out.TARO_CODE = 0.5;
  const k = it(reps.TAPE)?.inp;
  if (k && fin(k.buyPct) && k.n >= 5) {
    const b = k.buyPct >= KK.buy + 10 ? 1.5 : k.buyPct >= KK.buy ? 1 : 0, pc = fin(k.paceX) && k.paceX >= KK.pace && k.buyPct >= BURST.tapePace ? 0.5 : 0;
    if (b + pc > 0) out.TAPE = b + pc;
  }
  const l = it(reps.LEVI)?.inp; if (l && fin(l.taker) && l.taker >= KL.taker && fin(p?.d5?.tk5) && p.d5.tk5 >= KL.taker) out.LEVI = 0.5;
  return out;
}
// 몰림 조각 → 합계에서 뺄 몫: 직원마다 '그 조각이 합계에 더한 몫'(무게·환산 거친 값 · 그 직원 양수 몫을 넘지 않음)을 구해
//  2명 이상이면 가장 큰 몫만 남기고 나머지는 0 (뺌). 음수 점수는 안 건드림. f(a, score) = 그 직원 점수가 합계에 더하는 값
export function burstCut(parts, scoreOf, f) {
  const cs = [];
  for (const [a, part] of Object.entries(parts || {})) {
    const s = scoreOf(a); if (!fin(s) || !(s > 0) || !(part > 0)) continue;
    const full = f(a, s), wo = f(a, half(s - part)), c = Math.min(full - wo, full);
    if (fin(c) && c > 0) cs.push([a, +c.toFixed(3)]);
  }
  if (cs.length < 2) return null;
  cs.sort((x, y) => y[1] - x[1]);
  const cut = cs.slice(1), dup = +cut.reduce((t, x) => t + x[1], 0).toFixed(2);
  return dup > 0 ? { dup, keep: cs[0][0], cut } : null;
}
function codeSummary(items, ctx, what) {
  const name = m => ctx.snap.picks.find(p => p.market === m)?.name || m;
  const top = items.filter(i => i.score).sort((a, b) => Math.abs(b.score) - Math.abs(a.score)).slice(0, 2);
  return (top.length ? top.map(i => `${name(i.market)} ${sgn(i.score)} (${i.evidence[0]})`).join(' · ') : `후보 ${what} 특이점 없음`) + ' (코드 계산, AI 0원)';
}

// ── 성안 (매매 계획: 손절 · 목표) ──────────────────────────────────────
//  ⚡스캘핑: 시완 추천 손절 × 🔧손절 배수 · 박스 돌파면 박스 상단 조금 아래 · 목표는 손절 × 1.7 이상 (60분 안 거리)
//  그 외: 손절 15분봉 ATR × 1.5 (0.6~5%) · 목표 손절 × 2
//  🔧 kn: 이 계획을 세운 배수와 재료(시완 손절 sb · 시완 목표 tb · 박스 손절 bs) → 끝난 뒤 다른 배수였다면 어땠을지 같은 식으로 다시 돌림
const r4 = x => +x.toFixed(4);
// 🔧 v226.16 성안 목표 바닥 (성안 계획 · 서진 반대 기준이 같은 함수): max(손절 × 1.7, 왕복 비용 × 3) · 비용을 모르면 손절 × 1.7만
export const blitzFloor = (stopPct, rt) => Math.max(stopPct * SCALP.targetMult, fin(rt) && rt > 0 ? 3 * rt : 0);
export function blitzPct(kn, K = kn) {
  const stopPct = kn.bs || clamp(kn.sb * K.stopX, SCALP.stopMin, SCALP.stopMax), floor = blitzFloor(stopPct, kn.rt);
  return { stopPct, targetPct: Math.min(Math.max((kn.tb || 0) * K.tgtX, floor), Math.max(SCALP.targetMax, floor)) };
}
//  rt: 왕복 비용 % (목표 바닥 비용×3) · 없으면 스캔 때 비용(시완 sim.rtPct) · 🔧 v226.16 서진이 회의 비용이 더 크면 이 값으로 다시 세움
export function blitzPlan(pick, sc, K = knobs('BLITZ'), rt = null) {
  const p = pick.ticker.price, calc = [], rp = x => +(+x).toPrecision(6);
  let stopPct, targetPct, why, kn = null, suUse = false, suRaw = null;
  const rtU = fin(rt) ? rt : fin(pick.sim?.rtPct) ? pick.sim.rtPct : null;
  if (sc) {
    const base = pick.sim?.stopPct || 1.5 * (pick.sf?.m5?.atrPct || pick.sim?.atr5 || 0.4), simT = pick.sim?.targetPct || 0;
    kn = { stopX: K.stopX, tgtX: K.tgtX, sb: base, tb: simT, ...(rtU != null ? { rt: rtU } : {}) };
    calc.push(`시완 추천 손절 ${+base.toFixed(2)}% × 손절 배수 ${K.stopX} = ${+(base * K.stopX).toFixed(2)}% → ${SCALP.stopMin}~${SCALP.stopMax}% 안으로 ${+clamp(base * K.stopX, SCALP.stopMin, SCALP.stopMax).toFixed(2)}%`);
    why = `시완 추천 손절 ${+base.toFixed(2)}%${K.stopX !== 1 ? ` × ${K.stopX}` : ''} (20분 흔들림 손절 확률 기준)`;
    const box = pick.sim?.breakout?.boxHi;
    if (box > 0 && box < p) {
      const bs = (1 - box * 0.998 / p) * 100, ok = bs >= SCALP.stopMin && bs <= SCALP.stopMax;
      calc.push(`박스 돌파: 박스 상단 ${box}원 × 0.998 → 손절 ${bs.toFixed(2)}% (${ok ? `${SCALP.stopMin}~${SCALP.stopMax}% 안이라 이걸 씀` : '범위 밖이라 안 씀'})`);
      if (ok) { kn.bs = bs; why = `박스 돌파라 박스 상단(${box}) 조금 아래에 손절`; }
    }
    // 📐 v195 차트 단타 자리 (⚙ chartScalp · 스캔이 찾은 자리): 자리 무효선 손절 · 다음 저항 목표 (같은 범위 안 · 크기·한도는 그대로)
    //  🔧 v195 검사: 자리를 본 지 10분 안 · 그때 가격에서 ±0.3% 안일 때만 (늦게 채워지는 대기 작전·다른 가격이면 예전 계획 · 📐 표시도 안 함)
    //   손절·목표는 가격(무효선·저항)으로 들고 와서 지금 가격 기준 %로 다시 셈 · 목표 배수·🔧 배수 조정(kn)엔 안 섞음 (그 자리 1년 시험과 같은 식)
    const su = suFresh(pick.su, p) ? pick.su : null;
    if (su) {
      const { raw, sp, floor, tg, tp } = suPlan(su, p); // 🔧 v199 채점(suGrade)과 같은 식
      stopPct = sp; targetPct = tp;
      calc.push(`📐 ${SU_KO[su.id] || su.id}: 무효선 ${rp(su.stopPx)}원 → 손절 ${+raw.toFixed(2)}% → ${SCALP.stopMin}~${SCALP.stopMax}% 안으로 ${+sp.toFixed(2)}%`);
      calc.push(`목표: 📐 자리 목표 ${fin(su.targetPx) ? `${rp(su.targetPx)}원 ` : ''}${+tg.toFixed(2)}% → 손절 × ${SCALP.targetMult}(${floor.toFixed(2)}%) 이상 · 최대 ${Math.max(SCALP.targetMax, +floor.toFixed(2))}% → ${targetPct.toFixed(2)}%`);
      why = `${suLine(su)} · 자리 무효선 아래 손절`; kn = null; suUse = true; suRaw = +raw.toFixed(3); // 🛑 v196 구조 손절 거리 (손실 한도보다 멀면 매수 직전에 안 삼)
    } else {
      ({ stopPct, targetPct } = blitzPct(kn));
      const fl = blitzFloor(stopPct, rtU);
      calc.push(`목표: 시완 목표 ${simT}% × 목표 배수 ${K.tgtX}와 바닥 max(손절 × ${SCALP.targetMult}, 비용 ${rtU ?? '?'}% × 3)(${fl.toFixed(2)}%) 중 큰 값, 최대 ${Math.max(SCALP.targetMax, +fl.toFixed(2))}% → ${targetPct.toFixed(2)}%`);
      kn = { stopX: K.stopX, tgtX: K.tgtX, sb: r4(base), tb: r4(simT), ...(kn.bs ? { bs: r4(kn.bs) } : {}), ...(rtU != null ? { rt: r4(rtU) } : {}) };
    }
  } else {
    stopPct = clamp(1.5 * (pick.f?.atrPct || 1), 0.6, 5); targetPct = stopPct * 2;
    why = `15분봉 ATR ${pick.f?.atrPct ?? '?'}% × 1.5`;
    calc.push(`손절: 15분봉 ATR ${pick.f?.atrPct ?? '?'}% × 1.5 → ${stopPct.toFixed(2)}% (0.6~5%)`, `목표: 손절 × 2 → ${targetPct.toFixed(2)}%`);
  }
  const r = x => +x.toPrecision(6);
  const stop_price = r(p * (1 - stopPct / 100)), target_price = r(p * (1 + targetPct / 100));
  calc.push(`현재가 ${p}원 → 손절 ${stop_price}원 · 목표 ${target_price}원`);
  return { stop_price, target_price, size_pct: 100, code: true, calc, rationale: `${why} · 목표는 손절 폭의 ${+(targetPct / stopPct).toFixed(2)}배. 크기는 코드가 변동성·손실 한도로 정함.`,
    summary: `${pick.name} 계획: 손절 ${stop_price.toLocaleString()}원(-${stopPct.toFixed(2)}%) · 목표 ${target_price.toLocaleString()}원(+${targetPct.toFixed(2)}%)${suUse ? ` · ${suLine(pick.su)}` : ''} (코드 계산, AI 0원)`, ...(kn ? { kn, planSrc: 'BLITZ', rt: kn.rt ?? null } : {}), ...(suUse ? { su: pick.su.id, suRaw } : {}) };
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
//  셋이 같은 위험 점검표(공통)를 보되, 각자 다른 곳을 봄 → 같은 장면에서도 의견이 갈림. 결정은 그대로 승우가 세 의견을 듣고 함
//   태오(기회): 상승 힘(거래대금·체결 매수세·박스 돌파·추세·매수벽). 위험은 '걸림'만 셈. 힘이 강하고 위험이 없어도 ×1 까지 (v228.218)
//   서진(손익 비율): 목표까지 ÷ 손절까지 (수수료 뺀 값). 비율대로 크기. 걸림 1개 −0.2, 아슬아슬 1개 −0.1
//    반대는 ① 성안이 같은 손절·같은 비용으로 세우는 계획(목표 = max(손절×1.7, 비용×3))보다 비율이 나쁘고 rrHard 미만이거나
//    ② 수수료 빼면 rrMinNet% 도 안 남거나 ③ 비율 1 미만인데 비슷한 장면 평균(비용 뺀 값)이 플러스가 아닐 때만. 비슷한 장면이 없으면 ×0.5로 찬성
//    (성안 계획은 손절 1.7배 목표라 실제 비용(0.25~0.3%)이면 손절 0.9%까지 비율이 늘 1 밑 → 후보와 상관없이 반대하던 것.
//     3일 거리표 줄은 '아무 때나 샀다면'이라 늘 비용만큼 마이너스 → 근거로 안 씀)
//   민호(손실): 변동성(ATR)·손절이 흔들림 안쪽인지·BTC 15분·오늘 손익. 아슬아슬도 반쯤 위험으로 셈
export const SERIOUS = ['sell_pressure', 'thin_book', 'chasing_top', 'downtrend', 'btc_drop'];
export const RISK_K = { aggrMax: 1 /* v228.218 태오도 ×1 까지 (예전 1.2 는 한도를 같은 비율로 넘을 수 있었음) */, near: 0.5, rrHard: 0.8, rrMinNet: 0.1 }; // rrMinNet: 매수 직전 수수료 관문(engine FEE_GATE.minNet)과 같은 값
// 위험 점검표: 모든 점검을 값과 기준과 함께. lv 1 = 걸림, 0.5 = 아슬아슬(기준 근처), 0 = 통과
// 🔧 리스크 점검이 본 숫자만 따로 (기록해 두면 자동 조정이 기준만 바꿔 다시 셈)
// 🔍 관망 이유 코드 검산: 도현이 댄 위험이 지금 숫자와 정반대면 그 이유는 뺌 (자료가 없으면 못 따지니 그대로 둠)
//  x: riskInp 결과, tr: 1시간 추세. 저항·공지·숫자 충돌은 코드로 확인 못 해 그대로
export const RISK_CHECK = { buyOk: 55, chaseOk: 0.5, posHot: 80, btcOk: -0.2, spreadOk: 0.1, valOk: 1.2 };
export function riskContra(code, x = {}, tr = null, K = RISK_CHECK) {
  const f = v => Number.isFinite(v);
  if (code === 'sell_pressure' && f(x.buy) && x.buy >= K.buyOk) return `최근 체결 시장가 매수 ${x.buy}%`;
  if (code === 'chasing_top' && f(x.r15) && x.r15 < K.chaseOk && !(f(x.pos) && x.pos >= K.posHot)) return `15분 ${x.r15 > 0 ? '+' : ''}${x.r15}%${f(x.pos) ? ` · 1시간 범위 ${x.pos}% 위치` : ''}`;
  if (code === 'chasing_top' && !f(x.r15) && f(x.r1h) && x.r1h < 1) return `1시간 ${x.r1h}%`;
  if (code === 'btc_drop' && f(x.btc) && x.btc >= K.btcOk) return `BTC 15분 ${x.btc > 0 ? '+' : ''}${x.btc}%`;
  if (code === 'thin_book' && f(x.spread) && x.spread <= K.spreadOk) return `호가 차이 ${x.spread}%`;
  if (code === 'no_volume' && f(x.valX) && x.valX >= K.valOk) return `5분 거래대금 평소 ${x.valX}배`;
  if (code === 'downtrend' && (tr ?? x.tr) === 'up') return '1시간 추세 상승';
  return '';
}
export function riskInp(pick, sc, env = {}) {
  const sf = pick.sf, f = pick.f || {}, t = pick.tape, b = pick.book, x = { sc: !!(sc && sf) };
  if (t && fin(t.buyPct)) x.buy = t.buyPct;
  if (x.sc) {
    Object.assign(x, { r15: sf.ret15m, r5: sf.ret5m, pos: sf.posIn60mRangePct, rsi: sf.m5?.rsi14 ?? null, r60: sf.ret60m });
    if (fin(sf.value5mVsAvg)) x.valX = sf.value5mVsAvg;
    if (sf.m5) x.ema = !!sf.m5.aboveEma20;
  } else Object.assign(x, { rsi14: f.rsi14, r1h: f.ret1h, tr: f.trend1h });
  if (b && fin(b.spreadPct)) x.spread = b.spreadPct;
  if (b && fin(b.imbalance)) x.imb = b.imbalance;
  if (fin(env.btc15)) x.btc = env.btc15;
  return x;
}
const r2n = v => +v.toFixed(2);
export function riskRows(x, K = knobDefaults('RISK')) {
  const rows = [];
  const chk = (code, on, near, text, ev) => rows.push({ code, on: !!on, near: !on && !!near, lv: on ? 1 : near ? 0.5 : 0, text, ev });
  const sN = K.sell + 8, cN = r2n(K.chase15 * 0.75), rN = K.rsiHot - 5, spN = r2n(K.spread * 2 / 3), wN = r2n(K.wall * 0.625), dN = r2n(K.down60 / 2), bN = r2n(K.btc / 2);
  if (fin(x.buy)) chk('sell_pressure', x.buy <= K.sell, x.buy <= sN, `최근 체결 중 시장가 매수 ${x.buy}% (${K.sell}% 이하 걸림 · ${sN}% 이하 아슬아슬)`, `최근 체결 중 시장가 매수 ${x.buy}%`);
  if (x.sc) {
    const rsi = x.rsi;
    const pT = K.posTop ?? 95; // 🔧 v228.46 깃발 기준 자동 조정 (없으면 예전 95)
    chk('chasing_top', x.r15 >= K.chase15 || (x.pos >= pT && x.r5 >= 1) || rsi >= K.rsiHot, x.r15 >= cN || rsi >= rN || (x.pos >= pT - 5 && x.r5 >= 0.7),
      `15분 ${sgn(x.r15)}% (${K.chase15}% 걸림 · ${cN}% 아슬) · 1시간 범위 ${x.pos}% + 5분 ${sgn(x.r5)}% (${pT}%·1% 걸림) · 5분봉 RSI ${rsi ?? '?'} (${K.rsiHot} 걸림 · ${rN} 아슬)`, `15분 ${sgn(x.r15)}% · 1시간 범위 ${x.pos}% 위치 · 5분봉 RSI ${rsi ?? '?'}`);
    if (fin(x.valX)) chk('no_volume', x.valX < 0.6 && x.r15 > 0.5, x.valX < 0.8 && x.r15 > 0.3, `거래대금 평소 ${x.valX}배 + 15분 ${sgn(x.r15)}% (0.6배 미만+0.5% 걸림 · 0.8배 미만+0.3% 아슬)`, `거래대금 평소 ${x.valX}배인데 15분 ${sgn(x.r15)}%`);
    if (x.ema != null) chk('downtrend', !x.ema && x.r60 <= -K.down60, !x.ema && x.r60 <= -dN, `5분봉 EMA20 ${x.ema ? '위' : '아래'} · 1시간 ${sgn(x.r60)}% (EMA20 아래 + −${K.down60}% 걸림 · −${dN}% 아슬)`, `5분봉 EMA20 아래 · 1시간 ${x.r60}%`);
  } else {
    const hT = K.r1hTop ?? 5, hN = r2n(hT * 0.7); // 🔧 v228.46 (없으면 예전 5 · 3.5)
    chk('chasing_top', x.rsi14 > 75 || x.r1h > hT, x.rsi14 > 70 || x.r1h > hN, `RSI ${x.rsi14} (75 초과 걸림 · 70 아슬) · 1시간 ${sgn(x.r1h ?? 0)}% (${hT}% 걸림 · ${hN}% 아슬)`, `RSI ${x.rsi14} · 1시간 ${sgn(x.r1h ?? 0)}%`);
    chk('downtrend', x.tr === 'down', false, `1시간 추세 ${x.tr || '?'}`, '1시간 하락 추세');
  }
  if (fin(x.spread)) chk('thin_book', x.spread > K.spread, x.spread > spN, `호가 차이 ${x.spread}% (${K.spread}% 걸림 · ${spN}% 아슬)`, `호가 차이 ${x.spread}%`);
  if (fin(x.imb) && x.rsW && x.imb <= -K.wall) rows.push({ code: 'resistance', on: false, near: true, lv: 0.5, rsW: 1, text: `호가 쏠림 ${sgn(x.imb)} (−${K.wall} 걸림) → 🧱 저항 있음(약함): 차트 저항이 멀거나 약해서 아슬로만 셈`, ev: `저항 있음(약함) (쏠림 ${x.imb})` }); // 🧱 v228.89 저항 완화 실전일 때만
  else if (fin(x.imb)) chk('resistance', x.imb <= -K.wall, x.imb <= -wN, `호가 쏠림 ${sgn(x.imb)} (−${K.wall} 걸림 · −${wN} 아슬)`, `호가 매도벽 (쏠림 ${x.imb})`);
  if (fin(x.btc)) chk('btc_drop', x.btc <= -K.btc, x.btc <= -bN, `BTC 15분 ${sgn(x.btc)}% (−${K.btc}% 걸림 · −${bN}% 아슬)`, `BTC 15분 ${x.btc}%`);
  // 🛡 v228.99 리스크팀 규칙 공부 (risklearn.js): 증명된 판단 규칙만 '걸림' → '아슬' (x.wk · 안전 규칙은 여기서도 절대 안 풂)
  //  증명은 '그 규칙 하나로만' 막은 줄 → 그 규칙이 이 후보의 유일한 걸림일 때만 풂 (🧱 저항 완화로 아슬이 된 것도 걸림으로 셈 · 둘 이상이면 예전 그대로)
  if (x.wk?.has && rows.filter(r => r.on || r.rsW).length === 1) {
    const i = rows.findIndex(r => r.on && x.wk.has(r.code) && !RULE_NEVER.includes(r.code));
    if (i >= 0) { const r = rows[i]; rows[i] = { ...r, on: false, near: true, lv: 0.5, wk: 1, text: `${r.text} → 🛡 약함: 막은 코인 성적으로 증명돼 아슬로만 셈`, ev: `${r.ev} (약함)` }; }
  }
  return rows;
}
// 🔧 v228.46 깃발 기준 자동 조정(flagtune.js)이 증명 뒤 걸어 두는 기준 (안 걸면 예전 그대로 knobs('RISK'))
let RISK_LIVE = null;
export const setRiskLive = f => { RISK_LIVE = typeof f === 'function' ? f : null; };
export const riskK = () => { const K = knobs('RISK'); try { const o = RISK_LIVE?.(K); return o && typeof o === 'object' ? { ...K, ...o } : K; } catch { return K; } };
// 🧱 v228.89 '바로 위 저항' 기준 연습 (rsoft.js 가 걸어 둠): 실전이고 이 후보 저항이 약하면 true → 호가 매도벽 저항은 '걸림' 대신 '아슬' (다른 위험은 그대로)
var RS_WEAK; // eslint-disable-line no-var -- 함수 선언 + var: 모듈이 서로 부르는 순서와 상관없이 걸 수 있게
export function setRsWeak(f) { RS_WEAK = typeof f === 'function' ? f : null; }
// 🛡 v228.99 리스크팀 규칙 공부 (risklearn.js 가 걸어 둠): 실전으로 약해진 규칙 코드 묶음(Set) → 그 규칙 '걸림'은 '아슬' (안 걸면 예전 그대로)
//  안전 규칙(꼭대기 추격·호가 얇음·거래대금 없음·BTC 급락)은 묶음에 있어도 안 풂 (risklearn RL_HARD 와 같은 목록 · 두 번 막음)
export const RULE_NEVER = Object.freeze(['chasing_top', 'thin_book', 'no_volume', 'btc_drop']);
var RULE_WEAK; // eslint-disable-line no-var -- RS_WEAK 와 같은 이유
export function setRuleWeak(f) { RULE_WEAK = typeof f === 'function' ? f : null; }
export const riskChecks = (pick, sc, env = {}, K = riskK()) => { const x = riskInp(pick, sc, env); try { if (RS_WEAK?.(pick)) x.rsW = 1; } catch { /* 예전 기준 */ } try { const w = RULE_WEAK?.(pick); if (w instanceof Set && w.size) x.wk = w; } catch { /* 예전 기준 */ } return riskRows(x, K); };
export const riskFind = (pick, sc, env) => riskChecks(pick, sc, env).filter(r => r.on).map(r => ({ code: r.code, ev: r.ev }));

// 태오가 보는 상승 힘 (0~3점)
export function upsideOf(pick) {
  const sf = pick.sf || {}, t = pick.tape, b = pick.book, bo = pick.sim?.breakout, rows = [];
  const add = (d, text) => rows.push({ d, text });
  if (fin(sf.value5mVsAvg)) add(sf.value5mVsAvg >= 2 ? 1 : sf.value5mVsAvg >= 1.3 ? 0.5 : sf.value5mVsAvg < 0.8 ? -0.5 : 0, `거래대금 평소 ${sf.value5mVsAvg}배 (2배 +1 · 1.3배 +0.5 · 0.8배 미만 −0.5)`);
  if (t && fin(t.buyPct)) add(t.buyPct >= 70 ? 1 : t.buyPct >= 58 ? 0.5 : 0, `시장가 매수 ${t.buyPct}% (70% +1 · 58% +0.5)`);
  add(bo && !bo.late ? 1 : 0, bo ? `박스 돌파 +${bo.upPct}% · 거래대금 ${bo.volX}배${bo.late ? ' (이미 많이 지나침 → 0)' : ' → +1'}` : '박스 돌파 없음 → 0');
  if (sf.m5) add(sf.m5.aboveEma20 && sf.ret5m > 0 ? 0.5 : 0, `5분봉 EMA20 ${sf.m5.aboveEma20 ? '위' : '아래'} · 5분 ${sgn(sf.ret5m ?? 0)}% (EMA 위 + 상승 +0.5)`);
  if (b && fin(b.imbalance)) add(b.imbalance >= 0.3 ? 0.5 : 0, `호가 쏠림 ${sgn(b.imbalance)} (+0.3 이상 매수벽 +0.5)`);
  const raw = rows.reduce((s, r) => s + r.d, 0);
  return { U: clamp(raw, 0, 3), rows };
}

// 서진이 보는 손익 비율: (목표 − 왕복 비용) ÷ (손절 + 왕복 비용)
export function rrOf(pick, plan, rt = 0.2) {
  const px = pick.ticker?.price, s = Number(plan?.stop_price), g = Number(plan?.target_price);
  if (!(px > 0 && s > 0 && s < px && g > px)) return null;
  const stopPct = (px - s) / px * 100, tgtPct = (g - px) / px * 100;
  return { stopPct: +stopPct.toFixed(2), tgtPct: +tgtPct.toFixed(2), rr: +((tgtPct - rt) / (stopPct + rt)).toFixed(2) };
}
// 서진이 보는 기대 수익 근거 (둘 다 비용 뺀 평균 %): scene = 시완이 찾은 비슷한 장면(보정값), base = 3일 5분봉 거리표에서 손절이 가장 가까운 줄
//  판단(ev)은 비슷한 장면 값만. 거리표 줄은 '아무 때나 샀다면' 평균이라 늘 비용만큼 마이너스 → 보여 주기만 (없으면 null = 근거 없음)
export function rrEv(pick, stopPct) {
  const k = pick?.sim?.knn, s = k?.n ? (k.calN ? k.evCal : k.ev) : null, scene = fin(s) && !((k.gd || k.gw) && s > 0) ? s : null; /* 📈 v228.x 실전이면 승률 칸 막기는 gw */ // 🛡 v228.x 거꾸로 구간의 + 평균은 근거 아님
  const rows = (pick?.sim?.stopMap?.rows || []).filter(r => fin(r.stop) && fin(r.ev));
  const row = fin(stopPct) && rows.length ? rows.reduce((a, r) => (Math.abs(r.stop - stopPct) < Math.abs(a.stop - stopPct) ? r : a)) : null;
  const base = row ? row.ev : null;
  return { scene, n: scene != null ? k.n : 0, base, row: row?.stop ?? null, ev: scene, src: scene != null ? 'scene' : null };
}

// env: { plan(성안 계획), rt(왕복 비용 %), btc15, dayRealized, riskKRW(한 번 손실 한도), skip(안 셀 위험 코드: 🛡 작전 사전 검토가 타이밍 위험을 뺀 판단을 볼 때) }
export function riskTeamCode(pick, sc, strong = false, env = {}) {
  const rows = riskChecks(pick, sc, env).map(r => env.skip?.includes(r.code) ? { ...r, on: false, near: false, lv: 0, text: `${r.text} → 작전 가격에선 안 셈 (타이밍)` } : r), found = rows.filter(r => r.on), near = rows.filter(r => r.near), n = found.length, codes = found.map(x => x.code), evid = found.map(x => x.ev).join(' · ');
  const nearN = near.length, serious = found.filter(x => SERIOUS.includes(x.code));
  const table = rows.map(r => `${r.on ? '⚠ 걸림' : r.near ? '△ 아슬' : '✓ 통과'} · ${r.text}`);
  const r2 = x => +x.toFixed(2);
  const mk = (approve, size, view, mine, rule, extra = {}, max = 1) => ({ view, key_risk: found[0]?.ev || near[0]?.ev && `아슬아슬: ${near[0].ev}` || '데이터로 확인된 큰 위험 없음', approve, risk_codes: approve ? [] : codes, risk_evidence: approve ? '' : evid, size_multiplier: r2(clamp(size, 0.25, max)), code: true,
    calc: [...mine, '— 공통 위험 점검표 —', ...table, `→ ${rule}`], ...extra });

  // 태오: 기회
  const { U, rows: up } = upsideOf(pick);
  const big = n === 0 && U >= 2.5;
  const aSize = 0.75 + 0.15 * U - 0.15 * n, up15 = !!env.up15 && n === 0 && U >= 2, aMax = up15 ? 1.5 : big ? RISK_K.aggrMax : 1; // 🚀 v228.219 up15: 합의 5점↑ · 찬성 5명↑ · 결함 없음일 때만 회의가 켬
  const aggr = mk(n < 3, up15 ? 1.5 : aSize,
    up15 ? `상승 힘 ${U}점 · 압도적 합의에 걸린 위험이 없어요. ×1.5 까지 써요 (1회 주문 한도 안).` : big ? `상승 힘 ${U}점에 걸린 위험이 없어요. 줄이지 말고 평소 크기를 다(×${r2(clamp(aSize, 0.25, aMax))}) 써도 돼요.` : U < 1 ? `상승 힘이 ${U}점뿐이라 굳이 크게 갈 이유는 없어요.` : n ? `위험 ${n}개가 있지만 상승 힘 ${U}점이 살아 있어요.` : `상승 힘 ${U}점, 평소대로 들어갈 만해요.`,
    ['🚀 태오가 보는 상승 힘', ...up.map(r => `${r.text} → ${pts(r.d)}`), `상승 힘 합계 ${U}점 (0~3)`],
    `공격형: 걸림 3개 이상이면 반대 (아슬아슬은 안 셈) · 크기 0.75 + 0.15×${U} − 0.15×${n} = ×${r2(clamp(aSize, 0.25, aMax))}${big ? ` (위험 0 + 힘 2.5점 이상이라 ×${RISK_K.aggrMax}까지 허용)` : ' (상한 ×1)'}${up15 ? ' → 🚀 압도적 합의 ×1.5' : ''}`, up15 ? { up15: 1 } : {}, aMax);

  // 서진: 손익 비율
  //  왕복 비용은 매수 직전 수수료 관문과 같은 값(호가 차이·배운 미끄러짐 포함)을 회의가 넘겨 줌
  //  반대는 성안이 같은 비용으로 세울 계획(바닥 비율 rrFloor)보다 나쁠 때만 (반올림 여유 0.02) · 1 미만은 비슷한 장면이 마이너스·0이면 반대, 없으면 ×0.5로 찬성
  const rt = env.rt ?? 0.2, R = rrOf(pick, env.plan, rt), rr = R?.rr, hard = RISK_K.rrHard;
  const rrFloor = R ? +((blitzFloor(R.stopPct, rt) - rt) / (R.stopPct + rt)).toFixed(2) : null, rrCut = R ? +Math.min(hard, rrFloor - 0.02).toFixed(2) : hard;
  const thinNet = !!R && R.tgtPct - rt < RISK_K.rrMinNet, hardNo = rr != null && (thinNet || rr < rrCut);
  // 🔧 v226.16 성안 코드 계획이 회의 때보다 싼 비용(스캔 때 호가 차이)으로 세워졌으면 반대 대신 새 비용으로 성안이 다시 계획 → 한 번만 다시 봄
  const pl = env.plan;
  if (hardNo && !env.re && sc && pl?.planSrc === 'BLITZ' && rt > (fin(pl.rt) ? pl.rt : 0) + 1e-9) {
    const p2 = blitzPlan(pick, sc, pl.kn?.stopX > 0 && pl.kn?.tgtX > 0 ? { stopX: pl.kn.stopX, tgtX: pl.kn.tgtX } : undefined, rt), v2 = riskTeamCode(pick, sc, strong, { ...env, plan: p2, re: 1 });
    v2.NEUT.replan = p2; v2.NEUT.view = `호가 차이가 스캔 때보다 넓어져(비용 ${fin(pl.rt) ? `${pl.rt}%` : '모름'} → ${rt}%) 다인이 새 비용으로 다시 계획했어요. ${v2.NEUT.view}`;
    v2.NEUT.calc = [`🔁 다인 다시 계획: 비용 ${fin(pl.rt) ? `${pl.rt}%` : '모름'} → ${rt}% · 목표 ${pl.target_price} → ${p2.target_price}원`, ...v2.NEUT.calc];
    return v2;
  }
  //  🧭 v171: 비슷한 장면 평균이 플러스일 때 찬성 근거로 쓰는 건 장면 순위 증명(journal sceneRank · env.scene)이 있을 때만 → 없으면 '근거 없음 → ×0.5 찬성'
  //   (장면 예측이 높은 칸이 실제로 더 높지 않으면 평균도 낙관적) · 플러스가 아닌 평균은 증명 전에도 v170처럼 반대 (증명 안 된 변경이 반대를 풀지 않게)
  const sceneOk = env.scene?.ok === true, sceneWhy = env.scene?.why || '장면 순위 증명 전';
  const soft = rr != null && !hardNo && rr < 1, E0 = soft ? rrEv(pick, R.stopPct) : null;
  const E = E0 && E0.src === 'scene' && !sceneOk && E0.ev > 0 ? { ...E0, ev: null, src: null, gated: true } : E0, evOk = !!E && E.ev != null && E.ev > 0;
  const badRR = hardNo || (soft && E.src === 'scene' && !evOk);
  const evWho = `비슷한 장면 ${E?.n}번`;
  const base = rr == null ? 0.8 : rr >= 2 ? 1 : rr >= 1.5 ? 0.85 : rr >= 1.2 ? 0.7 : 0.5;
  const nSize = base - 0.2 * n - 0.1 * nearN;
  const neut = mk(n < 2 && !badRR, nSize,
    badRR ? (soft ? `손익 비율 ${rr} : 1로 1이 안 되고, ${evWho} 평균도 ${sgn(E.ev)}%예요. 손익 비율이 안 맞아요.` : thinNet ? `수수료 빼면 목표(${R.tgtPct}%)에서 ${r2(R.tgtPct - rt)}%밖에 안 남아요. 손익 비율이 안 맞아요.` : `이 계획의 손익 비율은 ${rr} : 1인데, 이 손절·비용이면 다인 바닥은 ${rrFloor} : 1이에요. 손익 비율이 안 맞아요.`)
      : rr == null ? (n || nearN ? `손익 비율을 못 재서, 위험만큼 줄여요.` : '손익 비율을 못 재서 조금 작게 가요.')
      : soft ? (E.src ? `손익 비율 ${rr} : 1로 1이 조금 안 되지만, ${evWho} 평균이 비용 빼고 ${sgn(E.ev)}%예요 (🧭 장면 ${sceneWhy}). ×${r2(clamp(nSize, 0.25, 1))}로 작게 가요.` : `손익 비율 ${rr} : 1로 1이 조금 안 되지만 다인 바닥 아래는 아니고, 비슷한 장면 근거가 없어 막을 이유도 없어요${E.gated ? ` (🧭 장면 근거 안 씀: ${sceneWhy})` : ''}. ×${r2(clamp(nSize, 0.25, 1))}로 작게 가요.`)
      : `손익 비율 ${rr} : 1${n || nearN ? `, 위험 ${n + nearN}개만큼 줄여요` : ''}. ×${r2(clamp(nSize, 0.25, 1))}이 균형이에요.`,
    ['⚖ 서진이 보는 손익 비율', R ? `목표 +${R.tgtPct}% · 손절 −${R.stopPct}% · 왕복 비용 ${rt}%` : '성안 계획 가격이 없어 비율 모름 → 기본 ×0.8', ...(R ? [`(${R.tgtPct} − ${rt}) ÷ (${R.stopPct} + ${rt}) = ${rr} : 1 (2 이상 ×1 · 1.5 ×0.85 · 1.2 ×0.7 · 그 밑 ×0.5)`,
      `다인 바닥: 목표 max(손절×${SCALP.targetMult}, 비용×3)면 ${rrFloor} : 1 → ${r2(rrCut)} 미만이거나 수수료 빼고 ${RISK_K.rrMinNet}% 안 남으면 반대`] : []),
      ...(soft ? [`비율 1 미만이라 비슷한 장면(비용 뺀 평균)을 봄: ${E.scene == null ? '없음 → ×0.5로 찬성' : E.gated ? `${E.n}번 ${sgn(E.scene)}%지만 🧭 근거 없음 (${sceneWhy}) → ×0.5로 찬성` : `${E.n}번 ${sgn(E.scene)}% (🧭 ${sceneOk ? sceneWhy : `증명 전이지만 마이너스 근거는 씀: ${sceneWhy}`}) → ${evOk ? '플러스라 찬성' : '플러스가 아니라 반대'}`}${E.base == null ? '' : ` · 3일 거리표 손절 ${E.row}% 줄 ${sgn(E.base)}% (아무 때나 산 평균이라 판단엔 안 씀)`}`] : [])],
    `중립형: 걸림 2개 이상, 다인 바닥보다 나쁜 비율, 또는 비율 1 미만인데 비슷한 장면 평균이 플러스가 아니면 반대 · 크기 ${base} − 0.2×${n} − 0.1×${nearN}(아슬) = ×${r2(clamp(nSize, 0.25, 1))}`,
  );
  if (badRR) neut.rrNo = hardNo ? 'hard' : 'scene'; // 🛡 작전 사전 검토가 '계획 자체' 반대인지 봄
  if (badRR) { neut.risk_codes = codes; neut.risk_evidence = [evid, `손익 비율 ${rr}:1 (${soft ? `비슷한 장면 기대 수익 ${sgn(E.ev)}%` : thinNet ? `수수료 빼면 ${r2(R.tgtPct - rt)}%` : `다인 바닥 ${rrFloor}:1보다 나쁨 (실제 계획 ${rr}:1)`})`].filter(Boolean).join(' · '); }

  // 민호: 손실
  const atr = pick.sf?.m5?.atrPct ?? pick.sim?.atr5 ?? null, mine = [], lossCut = [];
  const cut = (d, text) => { mine.push(`${text} → ${d ? `−${d}` : '0'}`); if (d) lossCut.push(d); };
  if (fin(atr)) cut(atr >= 1 ? 0.2 : atr >= 0.7 ? 0.1 : 0, `5분봉 ATR ${atr}% (0.7% −0.1 · 1% −0.2)`);
  if (fin(atr) && R) cut(R.stopPct < atr ? 0.1 : 0, `손절 ${R.stopPct}% vs ATR ${atr}% (손절이 ATR보다 좁으면 흔들림에 털림 −0.1)`);
  if (fin(env.btc15)) cut(env.btc15 <= -0.5 ? 0.15 : 0, `BTC 15분 ${sgn(env.btc15)}% (−0.5% 이하 −0.15)`);
  if (fin(env.dayRealized)) cut(env.dayRealized < 0 ? (env.riskKRW > 0 && -env.dayRealized >= env.riskKRW * 2 ? 0.2 : 0.1) : 0, `오늘 손익 ${Math.round(env.dayRealized).toLocaleString()}원 (손실이면 −0.1 · 한 번 한도의 2배 넘게 잃었으면 −0.2)`);
  const lc = lossCut.reduce((s, x) => s + x, 0), cSize = 1 - 0.35 * n - 0.15 * nearN - lc;
  const consNo = !strong && serious.length >= 1;
  const cons = mk(!consNo, cSize,
    consNo ? `${serious.map(x => x.ev).join(' · ')}. 실패할 경로가 데이터로 보여요.` : n || nearN || lc ? `${[n && `위험 ${n}개`, nearN && `아슬아슬 ${nearN}개`, lc && `손실 요인 −${r2(lc)}`].filter(Boolean).join(' · ')}. 작게(×${r2(clamp(cSize, 0.25, 1))}) 들어가요.` : '지금 데이터로는 막을 이유가 없어요.',
    ['🛡 민호가 보는 손실 요인', ...(mine.length ? mine : ['(볼 수 있는 손실 요인 데이터 없음)']), `손실 요인 합계 −${r2(lc)}`],
    `보수형: 큰 위험(매도 쏠림·호가 얇음·꼭대기 추격·하락 추세·BTC 급락) 1개라도 걸리면 반대${strong ? ' (⭐ 압도적 점수라 반대 대신 크기만)' : ''} · 크기 1 − 0.35×${n} − 0.15×${nearN}(아슬) − ${r2(lc)} = ×${r2(clamp(cSize, 0.25, 1))}`,
    { premortem: found[0] ? `실패한다면: ${found[0].ev}` : near[0] ? `실패한다면: ${near[0].ev} 쪽이 더 나빠지면서` : '실패한다면: 손절선 이탈, 또는 거래대금이 꺼지며 체결이 매도 쪽으로 쏠림' });
  cons.onCodes = found.map(x => x.code); // 🛡 걸린 위험 코드 (찬성이어도) · 민호 AI 가 답을 못 할 때 안전 반대(유동성·공지)를 고를 때만 씀
  return { AGGR: aggr, NEUT: neut, CONS: cons };
}
