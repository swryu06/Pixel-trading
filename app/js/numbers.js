// 🧮 숫자표 공용 모듈 (AI 0원 · 읽기만 · 매매는 안 바꿈)
//  ① CATALOG: 회의 후보의 숫자 하나하나 (뜻 · 단위 · 소수 자리 · 어디서 읽나 · 점수판 기록 rk 칸 이름)
//     + 직원 점수(점수판 parts: 민재·재윤·기찬·헌재·영민·하준 · 민재 코드 · 후보 품질). 점수판 합계·문턱은 안 넣음
//  ② numTable(후보) → { 키: 값|null } · numText(표) → 프롬프트용 짧은 줄 · verifyClaim(주장, 표) → 코드가 표 값으로 검산
//     (주장한 쪽이 댄 숫자는 안 믿음: 값은 늘 표에서 · 'and' 조건은 1개까지)
//  ③ numRk: 점수판 기록(TEAM rk)에 아직 없는 숫자만 더 남김 (키만 더함 · 있는 키는 그대로)
//  ④ replayStats: 점수판 기록을 "규칙대로 팔았으면"(xr, 비용 뺌)으로 다시 봄 → 숫자 구간별 · 점수대별 · 두 숫자 함께
//  ⑤ calibrate: 문턱 위 후보에서 확실히 갈린 끝 구간·조합만 규칙으로 (고정 · 다시 맞추기 전엔 안 바뀜) · 폰 저장 'numCal'
//     숫자가 많아(약 100번 시험) 우연을 거르려고 t 3 이상 · 2구간 숫자는 규칙 하나만 (두 쪽이 늘 같이 맞는 짝이 안 생기게)
//     🔧 v226.36 정식 규칙은 반으로 나눠 확인 (앞 절반에서 찾고 뒤 절반에서도 맞아야) · 기록 고비(150·300·600건)마다 한 번 자동 다시 맞추기 ('numAuto')
//  ⑥ 🧮 숫자 재검사 카드 (기록 탭)
import { load, save, isEvidenceTeam, srvView } from './store.js';
import { preds, STRONG } from './journal.js';
import { nameOf } from './names.js';
import { sgHide, sgHideW } from './candscene.js'; // 🛡 v228.x

const fin = Number.isFinite;
const num = v => (v == null || v === '' || typeof v === 'boolean' ? null : fin(+v) ? +v : null);
const rnd = (v, d) => (+(+v).toFixed(d)) || 0; // −0 → 0
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const r2 = v => (v == null || !fin(v) ? null : rnd(v, 2)), r3 = v => (v == null || !fin(v) ? null : rnd(v, 3));

// ── ① 숫자 목록 ─────────────────────────────────────────────────────────────
// 후보(pick) 모양: sf(ta.js scalpFeatures) · sim(sim.js simScalpRef + knn) · tape(tape.js) · book(ta.js bookImbalance) · deriv(바이낸스 선물)
//  · upbit/binance(engine-watch upbitInfo/binanceInfo) · kimchi · f(ta.js features) · ticker · vf(ta.js volFeatures) · d5(헌재 5분 선물) · mc(mcap.js 시총)
//  · ubt(upticks.js 업비트 체결 쏠림 { buy, pace })
// ctx: { parts(점수판 직원 점수), btc15(BTC 15분 %), btcK(BTC 김프 %), reMin(이 코인 판 지 몇 분 · 180분 넘으면 null) }
const sfOf = p => p?.sf || {};
const pxOf = p => num(p?.sf?.price) ?? num(p?.ticker?.price);
const atrOf = p => { const a = num(p?.sf?.m5?.atrPct) ?? num(p?.sim?.atr5); return a > 0 ? a : null; };
const knnOf = p => (p?.sim?.knn?.n && !sgHide(p.sim.knn) && !sgHideW(p.sim.knn) ? p.sim.knn : null); // 🛡 v228.x 거꾸로 구간의 + 예측은 숫자 안 줌 (− 예측은 그대로)
// 앞선 거래소보다 빗썸이 덜 오른 폭 %p = 평소 가격 차이 − 지금 가격 차이 (upgate.js gapLeft 와 같은 식)
const nv = v => (typeof v === 'number' && fin(v) ? v : null); // 📊 새 숫자: 숫자만 (배열·글자 등은 null)
const lag = (x, k) => { const u = num(x?.usualPct), g = num(x?.[k]); return u != null && g != null ? u - g : null; };
// 직원 점수 (점수판 parts 칸): 원래 점수 (−2~+2)
export const STAFF = ['TARO', 'TC', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE', 'Q'];
const staffKo = k => (k === 'TC' ? `${nameOf('TARO')} 코드 점수` : k === 'Q' ? '후보 품질 점수' : `${nameOf(k)} 점수`);

// d: { key, ko, unit, dec, rk(점수판 rk 칸 · 없으면 null), grp, get(pick, ctx), row?(점수판 기록 → 값: rk 밖에 있는 숫자) }
const D = (key, ko, unit, dec, rk, grp, get, row) => ({ key, ko, unit, dec, rk, grp, get, ...(row ? { row } : {}) });
const DEFS = [
  D('r5', '5분 등락', '%', 2, 'r5', 'chart', p => sfOf(p).ret5m),
  D('r15', '15분 등락', '%', 2, 'r15', 'chart', p => sfOf(p).ret15m),
  D('r30', '30분 등락', '%', 2, 'r30', 'chart', p => sfOf(p).ret30m),
  D('r60', '1시간 등락', '%', 2, 'r60', 'chart', p => sfOf(p).ret60m),
  D('atrMove', '15분 움직임 ÷ 5분봉 ATR', '배', 2, 'am', 'chart', p => { const r = num(sfOf(p).ret15m), a = atrOf(p); return r != null && a ? clamp(r / Math.max(a, 0.05), -4, 4) : null; }),
  D('pos', '1시간 범위 위치', '%', 0, 'pos', 'chart', p => sfOf(p).posIn60mRangePct),
  D('rsi', '5분봉 RSI', '', 1, 'rsi', 'chart', p => sfOf(p).m5?.rsi14),
  D('vwap', '1시간 평균가(VWAP)보다 위', '%', 2, 'vw', 'chart', p => sfOf(p).vsVwap60mPct),
  D('box', '1시간 박스 위쪽보다 위', '%', 2, 'bo', 'chart', p => { const px = pxOf(p), hi = num(p?.sim?.boxHi) ?? num(p?.sim?.breakout?.boxHi); return px > 0 && hi > 0 ? (px / hi - 1) * 100 : null; }),
  D('upBars', '최근 10분 양봉 수', '개', 0, 'ub', 'chart', p => sfOf(p).upBars10m),
  D('ema', '5분봉 EMA20 위 (1=위 · 0=아래)', '', 0, 'ema', 'chart', p => (p?.sf?.m5 ? (p.sf.m5.aboveEma20 ? 1 : 0) : null)),
  D('trend', '1시간 추세 (1=오름 · −1=내림)', '', 0, 'td', 'chart', p => (p?.f?.trend1h === 'up' ? 1 : p?.f?.trend1h === 'down' ? -1 : null)),
  D('valX', '5분 거래대금 (평소 대비)', '배', 2, 'valX', 'flow', p => sfOf(p).value5mVsAvg),
  D('volX', '박스 돌파 봉 거래대금 (평소 대비)', '배', 1, 'vx', 'flow', p => p?.sim?.breakout?.volX),
  D('buy', '3분 체결 중 시장가 매수', '%', 0, 'buy', 'flow', p => p?.tape?.buyPct),
  D('buy1', '1분 체결 중 시장가 매수', '%', 0, 'b1', 'flow', p => p?.tape?.buyPct1),
  D('pace', '체결 속도 (평소 대비)', '배', 1, 'pc', 'flow', p => p?.tape?.paceX),
  D('ubBuy', '업비트 사는 체결 %', '%', 0, 'ubb', 'flow', p => p?.ubt?.buy), // 🧾 업비트 체결 쏠림 (최근 3분 · 사는 사람이 시장가로 산 금액 %)
  D('ubPace', '업비트 체결 속도', '배', 1, 'ubp', 'flow', p => p?.ubt?.pace), // 🧾 최근 체결 속도 ÷ 200건 평균
  D('depth', '±1% 호가 두께 (매수÷매도)', '배', 2, 'dp', 'book', p => p?.tape?.depthRatio),
  D('spread', '호가 차이', '%', 3, 'spread', 'book', p => p?.book?.spreadPct),
  D('wall', '위 매도벽까지 거리', '%', 2, 'wl', 'book', p => p?.tape?.askWall?.distPct),
  D('btc15', 'BTC 15분 등락', '%', 2, 'btc', 'market', (p, c) => c?.btc15),
  D('upLeft', '업비트보다 덜 오른 폭', '%p', 2, 'ul', 'market', p => lag(p?.upbit, 'bithumbVsUpbitPct')),
  D('bnLeft', '바이낸스보다 덜 오른 폭', '%p', 2, 'nl', 'market', p => lag(p?.binance, 'bithumbVsBinancePct')),
  D('kgap', '김프 − BTC 김프', '%p', 2, 'kg', 'market', (p, c) => { const k = num(p?.kimchi), b = num(c?.btcK); return k != null && b != null ? k - b : null; }),
  D('fund', '선물 펀딩비', '%', 3, 'fd', 'market', p => p?.deriv?.fundingPct),
  D('oi', '선물 미결제약정 4시간 변화', '%', 1, 'oi', 'market', p => p?.deriv?.oiChg4hPct),
  D('rr', '손익비 (목표÷손절 · 비용 뺌)', '', 2, null, 'plan', p => { const s = p?.sim; return rrOf(s?.stopPct, s?.targetPct, s?.rtPct); }, p => rrOf(p?.sp, p?.tp, p?.rt)),
  D('tpRoom', '1시간 고점까지 남은 폭', '%', 2, 'hr', 'plan', p => { const px = pxOf(p), hi = num(sfOf(p).hi60m); return px > 0 && hi > 0 ? (hi / px - 1) * 100 : null; }),
  D('noise20', '20분 안 흔들림 손절 확률', '%', 0, 'nz', 'plan', p => { const sp = num(p?.sim?.stopPct), rows = (p?.sim?.stopMap?.rows || []).filter(r => fin(r?.stop) && fin(r?.pNoise20)); return sp > 0 && rows.length ? rows.reduce((a, r) => (Math.abs(r.stop - sp) < Math.abs(a.stop - sp) ? r : a)).pNoise20 : null; }),
  D('stopAtr', '손절 폭 ÷ 5분봉 ATR', '배', 2, 'sa', 'plan', p => { const sp = num(p?.sim?.stopPct), a = atrOf(p); return sp > 0 && a ? sp / a : null; }),
  D('reMin', '이 코인 판 지', '분', 0, 'rm', 'plan', (p, c) => c?.reMin),
  D('edge', '비슷한 장면 (기준선보다)', '%p', 2, null, 'scene', p => { const k = knnOf(p); return k ? (k.calN ? k.evCal : k.ev) - k.baseEv : null; }, p => p?.knn),
  D('knnEv', '비슷한 장면 평균 (비용 뺌)', '%', 2, 'ke', 'scene', p => { const k = knnOf(p); return k ? (k.calN ? k.evCal : k.ev) : null; }),
  D('knnWin', '비슷한 장면 승률', '%', 0, 'kw', 'scene', p => { const k = knnOf(p); return k ? (k.calN ? k.pWinCal : k.pWin) : null; }),
  D('mcEv', '시뮬 기대 수익', '%', 2, 'mc', 'scene', p => p?.sim?.mc?.ev),
  // 📊 새 숫자 (기록만): 매물대·MFI·OBV (ta.js volFeatures · 회의 때 받은 5분봉 · 후보 vf) · 헌재 5분 선물 (bithumb.js binanceDerivs5 · 후보 d5)
  //  · 시가총액·유통량 (mcap.js · CoinGecko 6시간 캐시 · 후보 mc)
  D('vpUp', '위쪽 매물대 (지금가~+2% 거래량 비중)', '%', 1, 'vpu', 'chart', p => nv(p?.vf?.vpUp)),
  D('vpGap', '위 매물 덩어리까지 거리', '%', 2, 'vpg', 'chart', p => nv(p?.vf?.vpGap)),
  D('mfi', '자금흐름 MFI (5분봉)', '', 1, 'mfi', 'flow', p => nv(p?.vf?.mfi)),
  D('obvS', 'OBV 기울기 (1시간 · 평소 거래량 대비)', '', 2, 'obv', 'flow', p => nv(p?.vf?.obvS)),
  D('oi5', '선물 미결제약정 5분 변화', '%', 2, 'o5', 'market', p => nv(p?.d5?.oi5)),
  D('oi30', '선물 미결제약정 30분 변화', '%', 2, 'o30', 'market', p => nv(p?.d5?.oi30)),
  D('tk5', '선물 시장가 매수÷매도 (5분)', '배', 2, 'tk5', 'market', p => nv(p?.d5?.tk5)),
  D('ls5', '선물 롱숏 계정 비율 (5분)', '', 2, 'ls5', 'market', p => nv(p?.d5?.ls5)),
  D('mcapB', '시가총액', '억원', 0, 'mcb', 'market', p => nv(p?.mc?.mcB)),
  D('floatPct', '유통 비율 (유통량÷최대 공급)', '%', 0, 'flt', 'market', p => nv(p?.mc?.flt)),
  D('fdvX', '완전 희석 가치 ÷ 시가총액', '배', 2, 'fdx', 'market', p => nv(p?.mc?.fdvX)),
  // 🌏 v175 김프 (기록만 · kimp.js · 후보 kp): 가운데 값(중앙값) 대비 · 15분·1시간 변화(가운데 값 대비) · 신호(1 급등 · −1 바이낸스 먼저·빗썸 늦음 · 0)
  D('kpm', '김프 − 시장 가운데 김프', '%p', 2, 'kpm', 'market', p => nv(p?.kp?.pm)),
  D('kp15', '김프 15분 변화 (가운데 값 대비)', '%p', 2, 'kp15', 'market', p => nv(p?.kp?.dm15)),
  D('kp60', '김프 1시간 변화 (가운데 값 대비)', '%p', 2, 'kp60', 'market', p => nv(p?.kp?.dm60)),
  D('kpf', '김프 신호 (1 급등 · −1 바이낸스 먼저)', '', 0, 'kf', 'market', p => nv(p?.kp?.f)),
  ...STAFF.map(k => D(`sc_${k}`, staffKo(k), '점', 2, null, 'staff', (p, c) => c?.parts?.[k], p => p?.parts?.[k])),
];
function rrOf(sp, tp, rt) { const s = num(sp), t = num(tp), c = num(rt); return s > 0 && t != null && c != null ? (t - c) / (s + c) : null; }
// 기록만(rec) 숫자: v167 새 숫자 (📊 매물대·MFI·OBV·헌재 5분 선물·시총·유통 · 🧾 업비트 체결 쏠림)
//  🧮 재검사 · 🔍 다인 감사(고정 규칙 · 자기 증명 관문) · 🔍 구조 매수(그림자 → 증명)는 보지만, 🗣 숫자 토론(강혁·동헌 → 도현 판정 = 실전 매수)엔 안 넣음
//  (증명 전 숫자가 회의 매수를 바로 바꾸지 않게 · 토론 숫자표·주장 키에서 뺌)
export const REC_ONLY = Object.freeze(['vpUp', 'vpGap', 'mfi', 'obvS', 'oi5', 'oi30', 'tk5', 'ls5', 'mcapB', 'floatPct', 'fdvX', 'ubBuy', 'ubPace', 'kpm', 'kp15', 'kp60', 'kpf']); // 🌏 v175 김프도 기록만 (증명 전 숫자가 토론 매수를 바꾸지 않게)
export const CATALOG = Object.freeze(DEFS.map(d => Object.freeze(REC_ONLY.includes(d.key) ? { ...d, rec: true } : d)));
export const CAT = Object.freeze(Object.fromEntries(CATALOG.map(d => [d.key, d])));
// 🗣 숫자 토론에 쓰는 키 (기록만 숫자 뺌) · 토론용 숫자표 (그 키만)
export const DEBATE_KEYS = Object.freeze(CATALOG.filter(d => !d.rec).map(d => d.key));
export const debateTable = t => Object.fromEntries(DEBATE_KEYS.filter(k => t && k in t).map(k => [k, t[k]]));
export const GRP_KO = { chart: '차트', flow: '거래·체결', book: '호가', market: '시장·선물', plan: '계획·위험', scene: '비슷한 장면', staff: '직원 점수' };

// ── ② 숫자표 · 프롬프트 줄 · 검산 ─────────────────────────────────────────────
// 모든 키가 들어 있음 (없으면 null) · 소수 자리는 catalog dec 로 반올림
export function numTable(pick, ctx = {}) {
  const out = {};
  for (const d of CATALOG) { let v = null; try { v = num(d.get(pick, ctx)); } catch { v = null; } out[d.key] = v == null ? null : rnd(v, d.dec); }
  return out;
}
// 점수판 기록(TEAM 예측 한 줄) → 같은 모양의 표 (rk 칸 · parts · knn · sp/tp/rt). ema 같은 참/거짓은 1/0
export function rowNums(p) {
  const out = {};
  for (const d of CATALOG) {
    let v = null;
    try { const raw = d.row ? d.row(p) : d.rk ? p?.rk?.[d.rk] : null; v = typeof raw === 'boolean' ? (raw ? 1 : 0) : num(raw); } catch { v = null; }
    out[d.key] = v == null ? null : rnd(v, d.dec);
  }
  return out;
}
// "키 (한글, 단위): 값" 한 줄씩 · 없는 숫자는 마지막에 "자료 없음: …" 한 줄 (opts.keys: 이 키만 · opts.nulls: true 면 없는 것도 한 줄씩)
export function numText(table, opts = {}) {
  const keys = (opts.keys || Object.keys(table || {})).filter(k => CAT[k] && k in (table || {}));
  const lines = [], none = [];
  for (const k of keys) {
    const d = CAT[k], v = table[k], lab = `${k} (${d.ko}${d.unit ? `, ${d.unit}` : ''})`;
    if (v == null) { if (opts.nulls) lines.push(`${lab}: 없음`); else none.push(k); continue; }
    lines.push(`${lab}: ${v}`);
  }
  if (none.length) lines.push(`자료 없음: ${none.join(', ')}`);
  return lines.join('\n');
}
// 주장 검산: claim { metric, op: '>='|'<=', thr, and?: { metric, op, thr } } → { ok: 'ok'|'wrong'|'nodata'|'offlist', v, v2 }
//  v·v2 = 표에 있는 코드 값 (주장한 숫자는 안 씀) · offlist = 표에 없는 키, 또는 모양이 틀린 주장(op·thr 이상 · and 가 2단 이상)
//  우선순위: offlist > nodata > wrong > ok (둘 중 하나라도)
const OPS = new Set(['>=', '<=']);
const cmp = (v, op, thr) => (op === '>=' ? v >= thr : v <= thr);
export function verifyClaim(claim, table) {
  const t = table || {}, one = c => {
    if (!c || typeof c !== 'object' || !CAT[c.metric] || !(c.metric in t) || !OPS.has(c.op) || num(c.thr) == null) return { s: 'offlist', v: null };
    const v = num(t[c.metric]);
    return v == null ? { s: 'nodata', v: null } : { s: cmp(v, c.op, num(c.thr)) ? 'ok' : 'wrong', v };
  };
  const a = one(claim), b = claim?.and != null ? (claim.and?.and != null ? { s: 'offlist', v: null } : one(claim.and)) : null;
  const ss = [a.s, b?.s].filter(Boolean), ok = ['offlist', 'nodata', 'wrong'].find(s => ss.includes(s)) || 'ok';
  return { ok, v: a.v, v2: b ? b.v : null };
}
// 고정 규칙 전부를 표 하나에 대 봄 → { pro: [맞은 이득 쪽 규칙], con: [맞은 손해 쪽 규칙], rows: [규칙 + 검산 결과] }
export function applyRules(cal, table) {
  const rows = (cal?.rules || []).map(r => ({ ...r, ...verifyClaim(r, table) }));
  return { pro: rows.filter(r => r.ok === 'ok' && r.side === 'pro'), con: rows.filter(r => r.ok === 'ok' && r.side === 'con'), rows };
}
// ③ 점수판 기록 rk 에 더 남길 숫자: base(이미 있는 rk)에 없는 칸만 · 값 있는 것만 · 반올림된 숫자만
export function numRk(pick, ctx = {}, base = {}) {
  const t = numTable(pick, ctx), out = {};
  for (const d of CATALOG) if (d.rk && !(d.rk in (base || {})) && t[d.key] != null) out[d.rk] = t[d.key];
  return out;
}

// ── ④ 다시 보기 (순수) ──────────────────────────────────────────────────────
// clusterMin: 같은 코인을 이 분 안에 다시 회의했으면 첫 번만 · minBin: 구간마다 최소 건수 · maxBins: 5등분까지 · lo/hi: 평균 낼 때 xr 자르기
// tMin: 숫자 전체 흐름(순위 상관) 방향 기준 · tSure: ✅ '확실히 다름' · 규칙 기준 (숫자 약 45개 × 끝 2구간 + 조합 = 약 100번 시험이라 2는 우연이 너무 많음)
export const REPLAY = { clusterMin: 60, minBin: 25, maxBins: 5, lo: -2, hi: 2.5, tMin: 2, tSure: 3 };
export const BANDS = [
  { id: 'below', ko: '문턱 아래', lo: -Infinity, hi: 0 },
  { id: 'b0', ko: '문턱 +0~0.5', lo: 0, hi: 0.5 },
  { id: 'b05', ko: '+0.5~1', lo: 0.5, hi: 1 },
  { id: 'b1', ko: `+1~${STRONG.margin}`, lo: 1, hi: STRONG.margin },
  { id: 'star', ko: `⭐ +${STRONG.margin} 이상`, lo: STRONG.margin, hi: Infinity },
];
// 두 숫자 함께 (고정): 꼭대기·가짜 신호·조용한 매수 모양
export const COMBOS = Object.freeze([
  { id: 'r15_buyLo', ko: '15분 1%↑ 올랐는데 매수 체결 55%↓', metric: 'r15', op: '>=', thr: 1, and: { metric: 'buy', op: '<=', thr: 55 } },
  { id: 'box_valLo', ko: '박스 위 1%↑인데 거래대금 1.5배↓', metric: 'box', op: '>=', thr: 1, and: { metric: 'valX', op: '<=', thr: 1.5 } },
  { id: 'vwap_valLo', ko: 'VWAP보다 0.8%↑ 위인데 거래대금 평소 이하', metric: 'vwap', op: '>=', thr: 0.8, and: { metric: 'valX', op: '<=', thr: 1 } },
  { id: 'pos_rsiHot', ko: '1시간 꼭대기(85%↑) + RSI 68↑', metric: 'pos', op: '>=', thr: 85, and: { metric: 'rsi', op: '>=', thr: 68 } },
  { id: 'val_buyLo', ko: '거래대금 2배↑인데 매수 체결 50%↓', metric: 'valX', op: '>=', thr: 2, and: { metric: 'buy', op: '<=', thr: 50 } },
  { id: 'calm_buyHi', ko: 'VWAP 근처·아래(0.2%↓)인데 매수 체결 60%↑', metric: 'vwap', op: '<=', thr: 0.2, and: { metric: 'buy', op: '>=', thr: 60 } },
].map(c => Object.freeze({ ...c, and: Object.freeze(c.and) })));

const sd = a => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
// Welch t (a 평균 − b 평균)
export function welch(a, b) {
  if (a.length < 2 || b.length < 2) return null;
  const se = Math.sqrt(sd(a) ** 2 / a.length + sd(b) ** 2 / b.length);
  return se > 0 ? (mean(a) - mean(b)) / se : null;
}
// Student t: 한쪽 꼬리 확률 · 기준값 (불완전 베타 · 숫자 계산만 · 🔍 증명 · 🗣 성적이 같이 씀)
function lgamma(x) {
  const g = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x);
  x -= 1; let a = 0.99999999999980993; const t = x + 7.5;
  for (let i = 0; i < 8; i++) a += g[i] / (x + i + 1);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}
function betacf(a, b, x) {
  const TINY = 1e-300; let c = 1, d = 1 - (a + b) * x / (a + 1); if (Math.abs(d) < TINY) d = TINY; d = 1 / d; let h = d;
  for (let m = 1; m <= 300; m++) {
    const m2 = 2 * m; let aa = m * (b - m) * x / ((a + m2 - 1) * (a + m2));
    d = 1 + aa * d; if (Math.abs(d) < TINY) d = TINY; c = 1 + aa / c; if (Math.abs(c) < TINY) c = TINY; d = 1 / d; h *= d * c;
    aa = -(a + m) * (a + b + m) * x / ((a + m2) * (a + m2 + 1));
    d = 1 + aa * d; if (Math.abs(d) < TINY) d = TINY; c = 1 + aa / c; if (Math.abs(c) < TINY) c = TINY; d = 1 / d;
    const del = d * c; h *= del; if (Math.abs(del - 1) < 1e-12) break;
  }
  return h;
}
function ibeta(a, b, x) {
  if (x <= 0) return 0; if (x >= 1) return 1;
  const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? bt * betacf(a, b, x) / a : 1 - bt * betacf(b, a, 1 - x) / b;
}
export const tTail = (t, df) => (!(t > 0) ? (t < 0 ? 1 - tTail(-t, df) : 0.5) : 0.5 * ibeta(df / 2, 0.5, df / (df + t * t)));
const tMemo = new Map();
export function tCrit(p, df) {
  if (!(df >= 1) || !(p > 0 && p < 0.5)) return null;
  const k = `${p}|${df}`; if (tMemo.has(k)) return tMemo.get(k);
  let lo = 0, hi = 1000;
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (tTail(mid, df) > p) lo = mid; else hi = mid; }
  const v = +((lo + hi) / 2).toFixed(3); tMemo.set(k, v); return v;
}
function ranks(a) {
  const ix = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]), r = new Array(a.length);
  for (let i = 0; i < ix.length;) { let j = i; while (j + 1 < ix.length && ix[j + 1][0] === ix[i][0]) j++; for (let k = i; k <= j; k++) r[ix[k][1]] = (i + j) / 2 + 1; i = j + 1; }
  return r;
}
// 순위 상관 (Spearman) + t
function rankCorr(x, y) {
  const n = x.length; if (n < 3) return { rho: null, t: null };
  const a = ranks(x), b = ranks(y), ma = mean(a), mb = mean(b);
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (a[i] - ma) * (b[i] - mb); sxx += (a[i] - ma) ** 2; syy += (b[i] - mb) ** 2; }
  if (!sxx || !syy) return { rho: null, t: null };
  const rho = sxy / Math.sqrt(sxx * syy), t = Math.abs(rho) >= 1 ? Math.sign(rho) * 99 : rho * Math.sqrt((n - 2) / (1 - rho * rho));
  return { rho: r3(rho), t: r2(t) };
}
// 같은 코인 clusterMin 분 안 재회의는 첫 번만 (첫 회의 시각 기준) · rows 는 시간 순
export function clusterRows(rows, min = REPLAY.clusterMin) {
  const first = new Map(), out = [];
  for (const r of rows) { const t0 = first.get(r.m); if (t0 != null && r.t - t0 < min * 60e3) continue; first.set(r.m, r.t); out.push(r); }
  return out;
}
// 구간 경계: 정렬된 값 vs → 경계값 배열 (구간 i = 경계 i−1 이상 · 경계 i 미만) · 건수가 minN 안 되는 구간은 작은 이웃과 합침
export function binEdges(vs, k, minN) {
  const n = vs.length, edges = [];
  for (let j = 1; j < k; j++) { const c = vs[Math.floor(j * n / k)]; if (c > vs[0] && (!edges.length || c > edges.at(-1))) edges.push(c); }
  const counts = () => { const c = new Array(edges.length + 1).fill(0); for (const v of vs) c[binOf(v, edges)]++; return c; };
  while (edges.length) {
    const c = counts(), i = c.findIndex(x => x < minN);
    if (i < 0) break;
    if (i === 0) edges.splice(0, 1); else if (i === c.length - 1) edges.splice(i - 1, 1); else edges.splice(c[i - 1] <= c[i + 1] ? i - 1 : i, 1);
  }
  return edges;
}
const binOf = (v, edges) => { let i = 0; while (i < edges.length && v >= edges[i]) i++; return i; };
// 한 묶음(안 · 밖) 성적: n · 평균(자른 xr) · 원래 평균 · 이긴 비율 · 차이(안 − 밖) · Welch t · 원래 차이 · 앞/뒤 절반 차이
function split(pts, isIn) {
  const A = [], B = [];
  for (const p of pts) (isIn(p) ? A : B).push(p);
  const w = a => a.map(p => p.w), y = a => a.map(p => p.y), h = Math.floor(pts.length / 2);
  const half = part => { const a = [], b = []; for (const p of part) (isIn(p) ? a : b).push(p.w); return a.length && b.length ? r3(mean(a) - mean(b)) : null; };
  const mA = mean(w(A)), mB = mean(w(B));
  return {
    n: A.length, mean: r3(mA), raw: r3(mean(y(A))), win: A.length ? Math.round(A.filter(p => p.y > 0).length / A.length * 100) : null,
    nOut: B.length, meanOut: r3(mB),
    contrast: A.length && B.length ? r3(mA - mB) : null, t: r2(welch(w(A), w(B))), rawC: A.length && B.length ? r3(mean(y(A)) - mean(y(B))) : null,
    h1: half(pts.slice(0, h)), h2: half(pts.slice(h)),
  };
}
function metricStats(d, rows, K) {
  const pts = rows.filter(r => r.x[d.key] != null).map(r => ({ v: r.x[d.key], w: r.w, y: r.y, t: r.t }));
  const n = pts.length, base = { n, bins: [], dir: 'flat', rho: null, rt: null, best: null, worst: null, sep: 0 };
  if (n < 2 * K.minBin) return base;
  const vs = pts.map(p => p.v).sort((a, b) => a - b), edges = binEdges(vs, Math.min(K.maxBins, Math.floor(n / K.minBin)), K.minBin);
  if (!edges.length) return base;
  const bins = [];
  for (let i = 0; i <= edges.length; i++) {
    const inB = pts.filter(p => binOf(p.v, edges) === i).map(p => p.v);
    bins.push({ i, lo: Math.min(...inB), hi: Math.max(...inB), ...split(pts, p => binOf(p.v, edges) === i) });
  }
  const rc = rankCorr(pts.map(p => p.v), pts.map(p => p.w));
  const by = f => bins.reduce((a, b) => (f(b) > f(a) ? b : a)).i;
  return { n, edges, bins, rho: rc.rho, rt: rc.t, dir: rc.t >= K.tMin ? 'up' : rc.t <= -K.tMin ? 'down' : 'flat', best: by(b => b.mean), worst: by(b => -b.mean), sep: Math.max(...bins.map(b => Math.abs(b.t ?? 0))) };
}
function poolStats(rows, K, all = true) {
  const metrics = {};
  for (const d of CATALOG) metrics[d.key] = metricStats(d, rows, K);
  const combos = [];
  for (const c of COMBOS) {
    const pts = rows.map(r => ({ r, s: verifyClaim(c, r.x).ok })).filter(x => x.s === 'ok' || x.s === 'wrong').map(x => ({ w: x.r.w, y: x.r.y, t: x.r.t, s: x.s }));
    if (!pts.length) continue;
    combos.push({ id: c.id, ko: c.ko, metric: c.metric, op: c.op, thr: c.thr, and: c.and, nAll: pts.length, ...split(pts, p => p.s === 'ok') });
  }
  const w = rows.map(r => r.w), y = rows.map(r => r.y);
  return { n: rows.length, mean: r3(mean(w)), raw: r3(mean(y)), win: rows.length ? Math.round(rows.filter(r => r.y > 0).length / rows.length * 100) : null, metrics: all ? metrics : {}, combos };
}
// 📏 v169 문턱 = 기본 문턱(needBase: 시장 분위기 기준 1·1.5·2) — 점수판 줄의 need 는 🛑 통과 구간 브레이크가 올린 실제 기준일 수 있음
//  묶음·점수대(🧮 BANDS · 문턱 위/아래 pool · 🔍 감사관 다인 문턱 위 · 🔍 구조 매수 문턱 아래 · 🩳 낮은 점수)는 모두 기본 문턱으로 나눔:
//  브레이크가 기준을 올리고 내려도 묶음 구성이 조용히 바뀌지 않게 · 브레이크로 막힌 후보(기본 문턱 이상 · 실제 기준 미만)가
//  🔍 구조 매수 '문턱 아래' 후보로 되살아나 브레이크를 되돌리지 않게. v169 전 줄은 needBase 가 없어 need(그때는 같은 값) 그대로
export const nbOf = p => (fin(p?.needBase) ? p.needBase : fin(p?.need) ? p.need : null);
// preds: 예측 기록 (점수판 TEAM 줄만 씀: xr 이 숫자 · 기한 지남 아님 · 점수·문턱 있음)
//  → { at, nAbove, n: { rows, all, above }, bands: [점수대], scoreRho, pools: { above: 문턱 위, all: 전부 } }
export function replayStats(list = [], opts = {}) {
  const K = { ...REPLAY, ...opts }, rows = [];
  for (const p of list || []) {
    if (!isEvidenceTeam(p) || !fin(p.xr) || p.expired || !fin(p.total) || nbOf(p) == null) continue; // 🔧 v178: ai0 뺌
    const t = Date.parse(p.at); if (!fin(t)) continue;
    rows.push({ t, m: p.market, d: p.total - nbOf(p), y: p.xr, w: clamp(p.xr, K.lo, K.hi), x: rowNums(p) });
  }
  rows.sort((a, b) => a.t - b.t || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0));
  const all = clusterRows(rows, K.clusterMin), above = clusterRows(rows.filter(r => r.d >= 0), K.clusterMin);
  const below = K.below === false ? [] : clusterRows(rows.filter(r => r.d < 0), K.clusterMin); // 🔍 구조 매수: 문턱 아래 후보끼리 (따로 맞춤)
  const bands = BANDS.map(b => { const rs = clusterRows(rows.filter(r => r.d >= b.lo && r.d < b.hi), K.clusterMin), w = rs.map(r => r.w); return { id: b.id, ko: b.ko, n: rs.length, mean: r3(mean(w)), raw: r3(mean(rs.map(r => r.y))), win: rs.length ? Math.round(rs.filter(r => r.y > 0).length / rs.length * 100) : null }; });
  const sr = rankCorr(all.map(r => r.d), all.map(r => r.w));
  const out = { at: K.now ?? null, nAbove: above.length, n: { rows: rows.length, all: all.length, above: above.length, below: below.length }, bands, scoreRho: sr, pools: { above: poolStats(above, K), all: poolStats(all, K, K.allMetrics !== false), ...(K.below === false ? {} : { below: poolStats(below, K) }) } };
  Object.defineProperty(out, 'aboveRows', { value: above, enumerable: false }); // 🔧 v226.36 반으로 나눠 확인·누적 기록 세기용 (문턱 위 묶음 줄 · 시간 순 · 화면·저장엔 안 나옴)
  return out;
}

// ── ⑤ 규칙 맞추기 (순수 · 같은 입력이면 같은 결과) ───────────────────────────
// 문턱 위 후보의 끝 구간(제일 낮은·제일 높은)과 두 숫자 조합 중 n ≥ minN · |t| ≥ minT 만 · 안쪽 구간은 안 씀
//  + 원래 xr(안 자른 것)로도 같은 방향 (rawSign) · 시간 순 앞·뒤 절반 모두 같은 방향 (halves) — 우연 거르기
//  minT 3: 숫자 약 45개 × 끝 2구간 + 조합 6개 ≈ 100번 시험 (t 2 면 아무 관계 없는 기록에서도 규칙이 평균 4개 생김 · 3이면 약 0.2개)
//   v167: 숫자 56개(약 118번 시험) · 아무 관계 없는 기록 200번으로 재 보니 t 3 에서 평균 약 0.4개 · 하나라도 생길 확률 약 1/3
//   (그래서 규칙은 고정 뒤 🔍 다인 감사·🔍 구조 매수가 저마다 그림자 증명을 다시 거쳐야 실전에 씀 · 숫자가 더 늘면 minT 를 시험 수에 맞춰 올릴 것)
//  2구간뿐인 숫자(참/거짓 · 몰린 값)는 두 끝이 서로 반대편이라 규칙 하나만 (차이가 큰 쪽 · 같으면 건수 적은 쪽): 짝이면 둘 중 하나가 늘 맞음
//  pro(이득 쪽): 차이 > 0 · con(손해 쪽): 차이 < 0 · 제일 높은 구간 → '>= 그 구간 최솟값' · 제일 낮은 구간 → '<= 그 구간 최댓값'
//  needN 90 (v226.23 · 예전 150): 예측 기록의 점수판(TEAM) 자리는 출처별 몫 뒤 남는 약 1,140건(회의 하루 약 39번이면 약 9~10일) · 그중 문턱 위 묶음은 실제 기록에서 하루 약 20건
//   → 200 이면 문턱 위 비율이 조금만 내려가도 영영 못 맞춤 · 150 이면 약 7~8일 · 90 이면 약 4~5일 (저장 공간이 빠듯해 점수판 자리를 늘리지 않음)
//   90건이면 끝 구간(30건)·앞뒤 절반(약 15건씩)이 작아져 우연 규칙은 늘지 않음 (한 번만 맞출 때 · 아무 관계 없는 기록 400번 · 숫자를 얼마나 채웠는지에 따라: 규칙 평균 90건 약 0.25~0.43개 · 150건 약 0.33~0.50개 · 하나라도 생길 확률 90건 약 22~35% · 150건 약 27~38%)
//   대신 진짜 차이도 덜 잡힘 (15분 1.5%↑ 이면 −1%p: 90건 약 42% · 150건 약 91%) · 규칙은 그대로 🔍 다인 그림자 증명(거부 20건 · 8일 · t · 2번 연속)을 거쳐야 실전
//   🔍 구조 매수(rescue.js)의 문턱 아래 묶음 수는 따로 150 그대로 (매수 쪽이라 안 줄임)
//   oldN 150 (v226.23 고침 3 · 예전 needN): 이보다 적은 기록으로 맞춘 0개 규칙만 도현 빼기 회의에서 🧮 임시 규칙을 계속 씀 (예전 150건 전엔 임시 규칙이었으니까 · 150건에 맞춘 0개는 예전 그대로)
//    🔧 v228.10: 반으로 나눠 확인한(ho) 0개 · 150건↑에 맞춘 0개면 임시 규칙은 미리 정한 것만 (inspect.js provCal noData)
//   저절로 다시 맞추기는 안 함 (고침 3에서 뺌): 90건에 0개면 150건에서 한 번 더 맞추면 데이터를 두 번 보는 셈이라 아무 관계 없는 기록에서 우연 규칙이 하나라도 생길 확률이 약 38% → 약 61% (평균 0.48 → 0.76개 · 300번)
//    · 다시 맞추기는 '🧮 다시 맞추기' 버튼으로만 (사람이 고름)
//   🔧 v226.36: 저절로 다시 맞추기를 기록 고비(누적 150·300·600·그 뒤 600건마다)에 한 번씩 되살림 — 대신 맞출 때마다 반으로 나눠 확인(holdFit)으로
//    우연 규칙을 거름 (처음 90건 · 고비 · 버튼 모두 같은 방법) · 90건에 0개면 다인이 영영 🧮 임시 규칙에 머무는 일을 막음
export const CAL = { minN: 30, minT: REPLAY.tSure, needN: 90, oldN: 150, maxRules: 24, rawSign: true, halves: true };
export const CAL_KEY = 'numCal'; // 폰 저장: { pv, at, nAbove, rules } (맞출 때만 씀)
const deepFreeze = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const v of Object.values(o)) deepFreeze(v); } return o; };
//  opts.pool: 'above'(기본 · 🔍 다인 감사) | 'below'(🔍 구조 매수: 문턱 아래 후보끼리 · 같은 기준) — above 가 아니면 { pool, nPool } 을 더 남김
export function calibrate(stats, opts = {}) {
  const K = { ...CAL, ...opts }, pool = K.pool || 'above', A = stats?.pools?.[pool] || {}, rules = [];
  const good = x => x && x.n >= K.minN && fin(x.t) && Math.abs(x.t) >= K.minT && fin(x.contrast) && x.contrast !== 0
    && (!K.rawSign || Math.sign(x.rawC) === Math.sign(x.contrast)) && (!K.halves || (x.h1 * x.contrast > 0 && x.h2 * x.contrast > 0));
  const side = x => (x.contrast > 0 ? 'pro' : 'con'), nums = x => ({ contrast: x.contrast, t: x.t, n: x.n, mean: x.mean });
  for (const d of CATALOG) {
    const m = A.metrics?.[d.key];
    if (!(m?.bins?.length >= 2)) continue;
    const lo = m.bins[0], hi = m.bins.at(-1);
    let okLo = good(lo), okHi = good(hi);
    if (okLo && okHi && m.bins.length === 2) { const a = Math.abs(lo.contrast), b = Math.abs(hi.contrast); if (a > b || (a === b && lo.n < hi.n)) okHi = false; else okLo = false; }
    if (okLo) rules.push({ id: `${d.key}_lo`, metric: d.key, op: '<=', thr: lo.hi, side: side(lo), ...nums(lo) });
    if (okHi) rules.push({ id: `${d.key}_hi`, metric: d.key, op: '>=', thr: hi.lo, side: side(hi), ...nums(hi) });
  }
  for (const c of A.combos || []) if (good(c)) rules.push({ id: c.id, metric: c.metric, op: c.op, thr: c.thr, and: { ...c.and }, side: side(c), ...nums(c) });
  rules.sort((a, b) => Math.abs(b.t) - Math.abs(a.t) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return deepFreeze({ pv: K.pv ?? 1, at: K.now ?? stats?.at ?? null, nAbove: stats?.nAbove ?? 0, rules: rules.slice(0, K.maxRules), ...(pool !== 'above' ? { pool, nPool: stats?.n?.[pool] ?? A.n ?? 0 } : {}) });
}

// ── 저장 · 캐시 ──────────────────────────────────────────────────────────────
export const loadCal = () => { try { const c = load(CAL_KEY, null); return c && typeof c === 'object' && Array.isArray(c.rules) ? deepFreeze(c) : null; } catch { return null; } };
export const saveCal = cal => save(CAL_KEY, cal);
// 🔧 v226.23 고침 3 → 🔧 v226.36: 정식 규칙 0개면 (몇 건에 맞췄든 · 자동이든 사람이 눌렀든) 도현 빼기 회의는 🧮 임시 규칙으로 계속 일함
//  (예전엔 150건 이상에 맞춘 0개면 임시 규칙도 멈춰 '정식 규칙 0개 · 임시 규칙 없음'으로 다인이 아무것도 안 했음)
export const provZero = cal => !!cal && !cal.rules?.length;
// 화면용 캐시: 기록이 그대로면 다시 안 셈 (길이 · 마지막 시각 · 채점된 수 · xr 합)
let memo = { key: '', stats: null };
const keyOf = list => { let n = 0, s = 0; for (const p of list || []) if (p?.src === 'TEAM' && fin(p.xr)) { n++; s += p.xr; } return `${list?.length || 0}|${list?.at?.(-1)?.at || ''}|${n}|${s.toFixed(3)}`; };
export function numStats(list = preds(), now = Date.now()) {
  const key = keyOf(list);
  if (memo.key === key && memo.stats) return memo.stats;
  const stats = replayStats(list, { now });
  memo = { key, stats };
  return stats;
}
export const numStatsReset = () => { memo = { key: '', stats: null }; };
// ── 🔧 v226.36 반으로 나눠 확인 (우연 규칙 거르기 · 정식 규칙을 맞출 때마다 · 처음 90건 · 자동 고비 · '다시 맞추기' 버튼 모두 같음) ──
//  문턱 위 묶음(시간 순)을 앞 절반(오래된 것) · 뒤 절반(새것)으로 나눔
//  ① 앞 절반에서 후보 규칙: 같은 맞추기(끝 구간 · 두 숫자 조합 · 안 자른 값 같은 방향) · 구간 fitMinBin 20건 · 규칙 fitMinN 20건 · |t| fitT 2.5
//     (절반이라 기록이 적어 t 3 · 30건이면 진짜 차이도 거의 못 잡음 · 대신 ②에서 처음 보는 기록으로 다시 확인)
//     앞 절반 안의 '앞뒤 절반 같은 방향'은 안 봄 (②가 그 일을 더 엄하게 함: 규칙을 정할 때 안 본 기록)
//  ② 뒤 절반(규칙을 정할 때 안 본 기록)에 같은 규칙(같은 숫자·같은 기준값)을 그대로 대 봄:
//     맞은 것·안 맞은 것 각 holdMinN 10건↑ · 차이 같은 방향 · |차이| minEff 0.1%p↑ (비용은 xr 에 이미 빠짐) · 같은 방향 t holdT 2↑
//     t 2: 한쪽 확률 약 2.5% (뒤 절반 10~30건이라 꼬리가 두꺼워 실제론 조금 더) → 앞 절반에서 우연히 나온 후보(아무 관계 없는 기록에서 평균 약 1.5개)가 둘 다 통과할 확률이 작음
//     (t 1.5 로 재 보니 우연 규칙 13~18% · 진짜 차이 잡는 비율은 거의 같아서 2 로 정함 · 🔍 다인 증명 기준 REPLAY tSure 3 보다 낮은 건 처음 보는 기록에서 같은 방향을 한 번 더 보는 것이라서)
//     재 봄 (아무 관계 없는 기록 · 숫자 약 50개): 규칙이 하나라도 생길 확률 150건 약 5~7% · 300건 약 5% · 600건 약 8% (예전 한 번에 맞추기 약 27~35%)
//      진짜 차이 (15분 1.5%↑ 이면 −1%p): 150건 약 40% · 300건 약 95% · 600건 100% 잡음 (예전 150건 약 91% · 대신 우연 규칙이 몇 배 많았음)
//      → 기록이 적을 땐 덜 잡고 우연을 많이 거름 · 300건 고비부터 진짜 차이는 거의 다 잡음 (테스트 v22636)
//  ③ 통과한 규칙만 정식 규칙 · 숫자(차이·t·건수·평균)는 전체 기록으로 다시 잼 (기준값은 앞 절반 것 그대로) · 전체에서도 같은 방향이어야
//  0개 통과면 0개 규칙 저장 (provZero → 도현 빼기 회의는 🧮 임시 규칙으로 계속)
export const HOLD = { fitT: 2.5, fitMinN: 20, fitMinBin: 20, holdT: 2, holdMinN: 10, minEff: 0.1 };
// 규칙 하나를 줄들에 대 봄 (안 = 맞음 · 밖 = 안 맞음 · 자료 없는 줄은 뺌) → { n, nOut, mean, contrast, t }
export function ruleSplit(rule, rows) {
  const A = [], B = [];
  for (const r of rows || []) { const s = verifyClaim(rule, r.x).ok; if (s === 'ok') A.push(r.w); else if (s === 'wrong') B.push(r.w); }
  return { n: A.length, nOut: B.length, mean: r3(mean(A)), contrast: A.length && B.length ? r3(mean(A) - mean(B)) : null, t: r2(welch(A, B)) };
}
// above: 문턱 위 묶음 줄 (replayStats(...).aboveRows · 시간 순) → { rules, cand(앞 절반 후보 수), pass(뒤 절반 통과 수), nOld, nNew }
export function holdFit(above = [], opts = {}) {
  const K = { ...REPLAY, ...CAL, ...HOLD, ...opts }, rows = Array.isArray(above) ? above : [];
  const h = Math.floor(rows.length / 2), older = rows.slice(0, h), newer = rows.slice(h);
  const stOld = { nAbove: older.length, n: { above: older.length }, pools: { above: poolStats(older, { ...K, minBin: K.fitMinBin }) } };
  const cand = calibrate(stOld, { minN: K.fitMinN, minT: K.fitT, halves: false, rawSign: true, maxRules: 999 }).rules;
  const pass = [];
  for (const r of cand) {
    const sg = Math.sign(r.contrast), ho = ruleSplit(r, newer);
    if (!(ho.n >= K.holdMinN && ho.nOut >= K.holdMinN && fin(ho.contrast) && Math.sign(ho.contrast) === sg && Math.abs(ho.contrast) >= K.minEff && fin(ho.t) && ho.t * sg >= K.holdT)) continue;
    const al = ruleSplit(r, rows);
    if (!(fin(al.contrast) && Math.sign(al.contrast) === sg)) continue;
    pass.push({ id: r.id, metric: r.metric, op: r.op, thr: r.thr, ...(r.and ? { and: { ...r.and } } : {}), side: r.side, contrast: al.contrast, t: al.t, n: al.n, mean: al.mean, ho: { n: ho.n, contrast: ho.contrast, t: ho.t } });
  }
  pass.sort((a, b) => Math.abs(b.t ?? 0) - Math.abs(a.t ?? 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { rules: pass.slice(0, K.maxRules), cand: cand.length, pass: pass.length, nOld: older.length, nNew: newer.length };
}
// 정식 규칙 하나 만들기 (저장은 부르는 쪽): how 'first'(처음 90건) | 'auto'(자동 고비) | 'hand'(사람이 누름)
function fitCal(st, now, pv, how, extra = {}) {
  const f = holdFit(st.aboveRows || [], {});
  return deepFreeze({ pv, at: now ?? st.at ?? null, nAbove: st.nAbove ?? 0, rules: f.rules, ho: { cand: f.cand, pass: f.pass, nOld: f.nOld, nNew: f.nNew }, how, ...extra });
}

// ── 🔧 v226.36 자동 다시 맞추기 (기록 고비마다 한 번씩) ─────────────────────────
//  고비 = 지금까지 쌓인 문턱 위 기록 (누적 · 같은 코인 60분 안 재회의는 1건): 150 · 300 · 600 · 그 뒤 600건마다 (1200 · 1800 …)
//   누적으로 셈: 점수판 자리가 차면 오래된 기록이 빠져 '지금 남은 문턱 위 건수'는 어느 선에서 멈춰서 300·600 에 영영 안 닿을 수 있음
//   센 방법: 처음 볼 때 지금 남은 문턱 위 건수에서 시작 → 그 뒤 마지막으로 센 시각보다 새 문턱 위 줄만 더함 (채점 순서가 조금 엇갈리면 몇 건 덜 셀 수 있음)
//  고비 하나에 자동 다시 맞추기는 많아야 한 번: 저장 'numAuto' { n, hw, done: [지난 고비], last } 에 먼저 '했음'을 적고 맞춤
//   (다시 켜도 · 창 두 개여도 같은 고비를 두 번 안 함 · 한꺼번에 여러 고비를 넘으면 제일 큰 고비로 한 번)
//  다시 맞추는 조건: 지금 저장된 정식 규칙이 그 고비보다 적은 누적 기록으로 맞춘 것 (0개 규칙이면 늘 이 경우 · 예: 90건에 0개 → 150건에 다시)
//   이미 그 고비를 넘어 맞춘 것(사람이 '다시 맞추기'를 누름)이면 그 고비는 '했음'으로만 적고 건너뜀
//  우연 규칙: 맞출 때마다 반으로 나눠 확인 (위 holdFit) · 새 규칙은 버전이 바뀌어 🔍 다인이 그림자부터 다시 증명 (inspSync · 바로 실전 안 됨)
export const AUTO = Object.freeze({ key: 'numAuto', ms: Object.freeze([150, 300, 600]), every: 600 });
export const autoState = () => { try { const a = load(AUTO.key, null); return a && typeof a === 'object' && fin(a.n) ? a : null; } catch { return null; } };
// n 까지 지난 고비들 · n 다음 고비
export const autoMs = n => { const out = AUTO.ms.filter(m => m <= n); for (let m = AUTO.ms.at(-1) + AUTO.every; m <= n; m += AUTO.every) out.push(m); return out; };
export const autoNext = n => AUTO.ms.find(m => m > n) ?? (Math.floor((n - AUTO.ms.at(-1)) / AUTO.every) + 1) * AUTO.every + AUTO.ms.at(-1);
// 누적 기록 세기 (저장) → 상태
// ☁️ v228.10 서버 모드(보기만 폰): 맞추기·세기·저장은 서버 안의 앱만 (이 폰은 서버 기록을 보여 주기만 · 규칙을 새로 안 만듦)
export const calRO = () => { try { return srvView(); } catch { return false; } };
export function autoCount(st) {
  const rows = st?.aboveRows || [], hi = rows.length ? rows.at(-1).t : 0, a0 = autoState();
  let a;
  if (!a0) a = { n: rows.length, hw: hi, done: [] };
  else {
    let add = 0; if (fin(a0.hw)) for (const r of rows) if (r.t > a0.hw) add++;
    a = { ...a0, n: Math.max(a0.n + add, rows.length), hw: Math.max(fin(a0.hw) ? a0.hw : 0, hi), done: Array.isArray(a0.done) ? a0.done : [] };
  }
  if ((!a0 || a.n !== a0.n || a.hw !== a0.hw) && !calRO()) save(AUTO.key, a);
  return a;
}
const calN = c => (fin(c?.nCum) ? c.nCum : fin(c?.nAbove) ? c.nAbove : 0); // 그 규칙을 맞출 때 누적 기록 (예전 저장엔 없어서 그때 남은 문턱 위 건수)
// 자동 고비 확인 (회의·카드가 부름 · 할 일 없으면 저장된 것만 읽고 끝) → { cal(새로 맞췄으면), a }
export function numAutoTick(list = preds(), now = Date.now()) {
  if (calRO()) return { cal: null, a: autoState(), st: null }; // ☁️ v228.10 보기만 폰: 자동 다시 맞추기는 서버 앱만
  const st = numStats(list, now), a = autoCount(st), cal = loadCal();
  if (!cal || st.nAbove < CAL.needN) return { cal: null, a, st };
  const due = autoMs(a.n).filter(m => !a.done.includes(m));
  if (!due.length) return { cal: null, a, st };
  const m = Math.max(...due), redo = calN(cal) < m && cal.am !== m;
  const fresh = autoState() || a; // 바로 전에 다른 창이 했나 다시 봄
  if (due.every(x => (fresh.done || []).includes(x))) return { cal: null, a: fresh, st };
  const b = { ...fresh, done: [...new Set([...(fresh.done || []), ...due])].sort((x, y) => x - y).slice(-20) };
  if (!redo) { b.skip = { at: now, m }; save(AUTO.key, b); return { cal: null, a: b, st }; }
  save(AUTO.key, b); // '했음' 먼저 (맞추다 멈춰도 같은 고비를 다시 안 함)
  const nc = fitCal(st, now, (cal.pv || 0) + 1, 'auto', { am: m, nCum: a.n });
  saveCal(nc);
  b.last = { at: now, m, pv: nc.pv, rules: nc.rules.length, cand: nc.ho.cand, pass: nc.ho.pass, nAbove: nc.nAbove, prev: cal.rules.length };
  save(AUTO.key, b);
  return { cal: nc, a: b, st };
}
// 고정 규칙 상태: 저장된 게 있으면 그대로 (고정 · 🔧 v226.36 자동 고비에서만 다시 맞춤) · 없고 문턱 위 묶음이 needN 이상이면 한 번만 자동으로 맞춰 저장
export function numCalNow(list = preds(), now = Date.now()) {
  let cur = loadCal();
  const st = numStats(list, now);
  if (!cur && calRO()) return { cal: null, made: false, nAbove: st.nAbove, need: CAL.needN, stats: st, ro: true }; // ☁️ v228.10 보기만 폰: 처음 맞추기도 서버 앱만
  if (!cur) {
    if (st.nAbove < CAL.needN) { try { autoCount(st); } catch { /* 세기만 */ } return { cal: null, made: false, nAbove: st.nAbove, need: CAL.needN, stats: st }; }
    let nCum = st.nAbove; try { nCum = autoCount(st).n; } catch { /* 세기만 */ }
    const cal = fitCal(st, now, 1, 'first', { nCum });
    saveCal(cal);
    return { cal, made: true, nAbove: st.nAbove, need: CAL.needN, stats: st };
  }
  let auto = null; try { auto = numAutoTick(list, now).cal; } catch { auto = null; }
  if (auto) cur = auto;
  return { cal: cur, made: !!auto, auto: !!auto, nAbove: st.nAbove, need: CAL.needN, stats: st };
}
// '다시 맞추기' (사람이 누름): 지금 기록으로 새로 (버전 +1 · 반으로 나눠 확인 같음) · 문턱 위 묶음이 needN 안 되면 안 바꾸고 null (force 면 그래도)
export function recalibrate(list = preds(), now = Date.now(), { force = false } = {}) {
  if (calRO()) return null; // ☁️ v228.10 보기만 폰: 다시 맞추기는 서버 앱만 (이 폰 저장소·화면용 기록을 안 바꿈)
  const st = numStats(list, now), prev = loadCal();
  if (st.nAbove < CAL.needN && !force) return null;
  let nCum = st.nAbove; try { nCum = autoCount(st).n; } catch { /* 세기만 */ }
  const cal = fitCal(st, now, (prev?.pv || 0) + 1, 'hand', { nCum });
  saveCal(cal);
  return cal;
}
// 맞춘 결과 한 줄 (버튼 뒤 · 카드)
export const calMsg = c => `규칙 ${c.rules.length}개 (v${c.pv}) · 반으로 나눠 확인 통과 ${c.ho?.pass ?? c.rules.length}개${c.ho ? ` (앞 절반 ${c.ho.nOld}건 후보 ${c.ho.cand}개 → 뒤 절반 ${c.ho.nNew}건으로 확인)` : ''}${c.rules.length ? '' : ' · 정식 규칙 0개라 🔍 다인은 판정 단계 빼기 회의에서 🧮 임시 규칙으로 일해요'}`;
// 자동 다시 맞추기 안내 (저장된 것만 읽음 · 🧮 카드 · 🔍 다인 카드 · 🧑‍⚖️ 다인 성적표)
export function autoInfo(cal = loadCal(), a = autoState()) {
  const n = a?.n ?? null, next = n == null ? AUTO.ms[0] : autoNext(n), L = a?.last || null;
  return { n, next, last: L, zero: provZero(cal), cal };
}
export function autoText(cal = loadCal(), a = autoState()) {
  const x = autoInfo(cal, a), L = x.last;
  return [
    `다음 자동 다시 맞추기: 기록 ${x.n ?? '?'}/${x.next}`,
    L ? `마지막 자동 다시 맞추기: ${kst(L.at)} (${L.m}건 고비) → 규칙 ${L.rules}개 · 반으로 나눠 확인 통과 ${L.pass}개 (후보 ${L.cand}개)` : '자동 다시 맞추기는 아직 없음',
    ...(cal ? [cal.rules.length ? `정식 규칙 ${cal.rules.length}개 (v${cal.pv})` : '정식 규칙 0개라 임시 규칙으로 일함 (판정 단계 빼기 회의)'] : []),
  ];
}
// 가르는 숫자: 숫자 전체 흐름(순위 상관)이 한쪽이고, 어느 구간이 나머지와 확실히 다름(|t| ≥ tSure)
const sepOk = m => !!m && m.dir !== 'flat' && m.sep >= REPLAY.tSure;
// 📸 한 장 요약 · 📋 직무표 한 줄: 규칙 수 · 가르는 숫자 수
export function numSummary(list = preds(), now = Date.now()) {
  const c = numCalNow(list, now), M = c.stats.pools.above.metrics;
  return { cal: c.cal, nAbove: c.nAbove, need: c.need, sep: Object.values(M).filter(sepOk).length };
}

// ── ⑥ 🧮 숫자 재검사 카드 (기록 탭) ───────────────────────────────────────────
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const cls = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
const pc = v => (v == null ? '—' : `${v > 0 ? '+' : ''}${rnd(v, 2)}%`);
const pa = v => `${rnd(Math.abs(v), 2)}%`; // 부호 없이 (못해요·나아요 앞)
const kst = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ');
export const DIR_KO = { up: '높을수록 이득', down: '높을수록 손해', flat: '차이 없음' };
const valU = (k, v) => `${v}${CAT[k]?.unit || ''}`;
const rangeOf = (k, b) => (b.lo === b.hi ? valU(k, b.lo) : `${b.lo}~${valU(k, b.hi)}`);
// ✅ 확실히 다름: |t| ≥ tSure · 숫자 구간은 숫자 전체 흐름(순위 상관)도 한쪽일 때만 (제일 좋은·나쁜 구간은 골라 뽑은 것이라 우연이 많음)
//  · 건수도 구간 최소(minBin) 이상 (두 숫자 함께는 몇 건뿐일 때가 많아 t 가 크게 튐)
const okMark = (b, m = null) => (Math.abs(b?.t ?? 0) >= REPLAY.tSure && (b?.n ?? 0) >= REPLAY.minBin && (!m || m.dir !== 'flat') ? ' ✅' : '');
const condKo = c => `${CAT[c.metric]?.ko || c.metric} ${valU(c.metric, c.thr)} ${c.op === '>=' ? '이상' : '이하'}`;
export const ruleKo = r => `${condKo(r)}${r.and ? ` + ${condKo(r.and)}` : ''}`;
function metricLine(d, m) {
  const b = m.bins[m.best], w = m.bins[m.worst];
  const bKo = b.mean < 0 ? '덜 나쁜 구간' : '좋은 구간', wKo = w.mean > 0 ? '덜 좋은 구간' : '나쁜 구간'; // 다 손해(이득)인 숫자도 헷갈리지 않게
  return `<div class="row"><span>${esc(d.ko)} <small class="muted">${esc(DIR_KO[m.dir])}</small></span><small>${bKo} ${esc(rangeOf(d.key, b))} (${b.n}건) <b class="${cls(b.mean)}">${pc(b.mean)}</b>${okMark(b, m)} · ${wKo} ${esc(rangeOf(d.key, w))} (${w.n}건) <b class="${cls(w.mean)}">${pc(w.mean)}</b>${okMark(w, m)}</small></div>`;
}
// list: 예측 기록 · msg: '다시 맞추기' 뒤 한 줄
export function numCard(list = preds(), now = Date.now(), msg = '') {
  const c = numCalNow(list, now), st = c.stats, A = st.pools.above;
  if (!st.n.rows) return `<p class="empty">아직 채점된 점수판 기록이 없어요. 회의 1시간 뒤 "규칙대로 팔았으면"(비용 뺌)으로 채점되면 여기서 다시 봐요.</p>${msg ? `<p class="note">${esc(msg)}</p>` : ''}`;
  const below = st.bands[0], up = A.mean != null && below.mean != null ? r3(A.mean - below.mean) : null;
  const verdict = A.n < 20 || below.n < 20 ? '문턱 위·아래 각 20건부터 판단해요.' : up < -0.1 ? `⚠ 점수가 거꾸로예요: 문턱 위 후보가 문턱 아래보다 ${pa(up)}p 못해요.` : up > 0.1 ? `✓ 문턱 위 후보가 문턱 아래보다 ${pa(up)}p 나아요.` : '≈ 문턱 위·아래 차이가 거의 없어요.';
  const bandT = `<table class="sb"><tr><th>점수 − 문턱</th><th>건수</th><th>평균</th><th>이긴 비율</th></tr>${st.bands.map(b => `<tr><td>${esc(b.ko)}</td><td>${b.n}</td><td class="${cls(b.mean)}">${pc(b.mean)}</td><td>${b.win ?? '—'}%</td></tr>`).join('')}</table>`;
  const has = (g, inv) => CATALOG.filter(d => (inv ? d.grp !== g : d.grp === g) && A.metrics[d.key]?.bins?.length >= 2).sort((x, y) => A.metrics[y.key].sep - A.metrics[x.key].sep || (x.key < y.key ? -1 : 1));
  const nums = has('staff', true), staff = has('staff'), SHOW = 10;
  const numsH = nums.length ? nums.slice(0, SHOW).map(d => metricLine(d, A.metrics[d.key])).join('') + (nums.length > SHOW ? `<details><summary class="muted">나머지 숫자 ${nums.length - SHOW}개</summary>${nums.slice(SHOW).map(d => metricLine(d, A.metrics[d.key])).join('')}</details>` : '')
    : `<p class="empty">숫자마다 구간을 나누려면 문턱 위 후보가 ${REPLAY.minBin * 2}건 넘게 있어야 해요 (지금 ${A.n}건).</p>`;
  const staffH = staff.length ? staff.map(d => metricLine(d, A.metrics[d.key])).join('') : '<p class="empty">직원 점수 구간을 나눌 기록이 아직 모자라요.</p>';
  const combos = A.combos.filter(x => x.n > 0);
  const comboH = combos.length ? combos.map(x => `<div class="row"><span>${esc(x.ko)}</span><small>${x.n}건 <b class="${cls(x.mean)}">${pc(x.mean)}</b> · 나머지 ${x.nOut}건 ${pc(x.meanOut)}${okMark(x)}</small></div>`).join('') : '<p class="empty">아직 해당하는 후보가 없어요.</p>';
  const ruleNote = r => (r.side === 'pro' && r.mean < 0 ? ' (손해지만 나머지보다 덜함)' : r.side === 'con' && r.mean > 0 ? ' (이득이지만 나머지보다 덜함)' : '');
  const cal = c.cal;
  const HOW = { first: '처음 자동', auto: '고비 자동', hand: '다시 맞추기' }, ax = autoText(cal);
  const calH = cal ? `<p><b>규칙 ${cal.rules.length}개</b> · ${cal.at ? esc(kst(cal.at)) : '—'} 맞춤${cal.how ? ` (${HOW[cal.how] || cal.how})` : ''} · v${cal.pv} · 그때 문턱 위 ${cal.nAbove}건${cal.ho ? ` · 반으로 나눠 확인 통과 ${cal.ho.pass}개 (앞 절반 후보 ${cal.ho.cand}개)` : ''}<br><small class="muted">맞춘 뒤로는 고정이에요. 기록 고비(누적 문턱 위 ${AUTO.ms.join('·')}건 · 그 뒤 ${AUTO.every}건마다)에 한 번씩만 저절로 다시 맞추고, 그 사이엔 '다시 맞추기'를 눌러야 바뀌어요. 맞출 때마다 앞 절반에서 찾은 규칙이 뒤 절반에서도 맞아야 남아요 (우연 거르기).</small></p>`
    + `<p class="note">${ax.map(esc).join('<br>')}</p>`
    + (cal.rules.length ? cal.rules.slice(0, 8).map(r => `<div class="row"><span>${r.side === 'pro' ? '👍' : '👎'} ${esc(ruleKo(r))}</span><small>${r.n}건 <b class="${cls(r.mean)}">${pc(r.mean)}</b>${ruleNote(r)} · 나머지보다 ${pc(r.contrast)}p · t ${r.t}</small></div>`).join('') + (cal.rules.length > 8 ? `<p class="note">… 외 ${cal.rules.length - 8}개</p>` : '') : `<p class="note">확실히 갈린 구간이 없어 규칙 0개예요 (정식 규칙 0개라 🔍 다인은 판정 단계 빼기 회의에서 🧮 임시 규칙으로 일해요). 다음 기록 고비에 저절로 한 번 더 맞춰 봐요 · 그 전에 '🧮 다시 맞추기'를 눌러도 돼요.</p>`)
    : `<p><b>기록 ${c.nAbove}/${c.need}건 모으는 중</b><br><small class="muted">문턱 위 후보가 ${c.need}건(같은 코인 60분 안 재회의는 1건) 모이면 한 번 자동으로 맞추고 고정해요.</small></p>`;
  const btn = calRO() ? `<p class="note">☁️ 서버 모드: 🧮 규칙 맞추기는 서버 안의 앱이 해요 (기록 고비마다 자동 · 이 폰은 보기만)</p>` : c.nAbove >= c.need ? `<div class="btnrow"><button type="button" id="num-recal">🧮 다시 맞추기</button></div>` : '';
  return `<p><b>문턱 위 후보 ${A.n}건 · 비용 뺀 결과</b> 평균 <b class="${cls(A.mean)}">${pc(A.mean)}</b> · 이긴 비율 ${A.win ?? '—'}%<br><small class="muted">점수판 후보를 "규칙대로 팔았으면"(손절·목표·20분 점검·60분, 비용 뺌)으로 다시 봐요. 같은 코인 60분 안 재회의는 첫 번만 · 평균은 −2~+2.5%로 잘라서 · 전체 ${st.n.all}건 (매매는 안 바뀜 · AI 0원)</small></p>`
    + `<h3>점수 거꾸로 확인</h3>${bandT}<p class="note">${esc(verdict)}${st.scoreRho?.rho != null ? ` 점수 ↔ 결과 순위 상관 ${st.scoreRho.rho} (t ${st.scoreRho.t})` : ''}</p>`
    + `<h3>숫자별 (문턱 위 후보)</h3>${numsH}`
    + `<h3>👥 직원 점수 (높게 준 후보가 실제로 더 벌었나)</h3>${staffH}`
    + `<h3>두 숫자 함께</h3>${comboH}`
    + `<p class="note">✅ = 그 구간이 나머지와 확실히 다름 (t ${REPLAY.tSure} 이상 · ${REPLAY.minBin}건 이상 · 숫자 칸은 '높을수록 이득/손해'일 때만). 숫자가 많아 우연히 다른 구간도 생기니 기준을 높게 잡았어요. 구간은 기록을 5등분(구간마다 ${REPLAY.minBin}건 이상)한 것이에요.</p>`
    + `<h3>규칙</h3>${calH}${btn}${msg ? `<p class="note">${esc(msg)}</p>` : ''}`;
}
