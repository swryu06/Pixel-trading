// 🧠 v228.174 아이 = 주문 검사관 + 하루 요약 (코드만 · AI 없음 · 대표님 최종안)
//  대표님은 낮에 폰을 못 봄 → 규칙 주문(적립 나눔 · 200일선 이탈 전량 매도 · 재진입 전액 매수 · 80% 수익 확정 · 🚨)은 승인 없이 늘 자동
//  ▸ 부드러운 한도 (넘어도 실행 · 사후 텔레그램에 '⚠ 한도 초과(규칙 주문이라 자동 실행)' 만): 한 건 max($300, 전체 25%) · 하루 max($1,000, 전체 60%) · ⚙ 에서 % · $ 바꿈
//  ▸ 단단한 막기 (버그 막기 전용 · 새 주식 주문 전부 멈춤 + 🚨 긴급 텔레그램 + 카드): 허용 종목 밖 · 장부 ≠ 토스 실제 잔고 · 하루 12건 넘음 · 이상한 금액
//   (수가 아님/0 이하 · 규칙 엔진이 안 만든 주문 · 계획과 2% 넘게 다름 · 살 수 있는 달러보다 큰 매수 · 팔 수 있는 수량보다 큰 매도 · 한 건 > 전체 100% · 1억원 이상)
//   같은 막기는 서버 runner(server/toss.mjs tossGuard)에도 있음 → 폰·앱이 못 우회
//  ▸ 다시 시작: 까닭이 풀린 뒤 대표님 '다시 시작' 한 번 · 또는 다음 미국 장 날 까닭이 없으면 저절로 (하루 12건은 날이 바뀌면 풀림 · 잔고 불일치는 다시 맞으면 풀림)
//  ▸ 하루 요약: ⚙ '아침 요약 시각' (한국 시각 · 기본 18:00 · 끔 가능) · 보유 종목마다 수량·평단·값·손익·비중·200일선 거리 · 대기 현금 · 넣은 돈 대비 · 레버리지 % · 주문 · 정상 작동 ✅
export const AI_ALLOW = Object.freeze(['VOO', 'SPXL', 'TQQQ', 'NVDL', 'TSLL']);
export const AI_DEF = Object.freeze({ ordPct: 25, dayPct: 60, ordUSD: 300, dayUSD: 1000, maxN: 12, tolQty: 0.0001, tolCash: 1, planTolPct: 2, krwMax: 1e8, krwFallback: 1600, divPct: 0.5, divUSD: 5, sumAt: '18:00' });
export const AI_BLOCK_KO = Object.freeze({ symbol: '허용 종목 밖', reconcile: '장부 ≠ 토스 실제 잔고', count: '하루 12건 넘음', amount: '이상한 금액', notrule: '규칙 엔진이 안 만든 주문', plan: '계획과 2% 넘게 다름', bp: '살 수 있는 달러보다 큰 매수', sellable: '팔 수 있는 수량보다 큰 매도', big: '한 건이 전체 100% 넘음', krw: '1억원 이상 주문', unknown: '주문 결과 모름', runner: '서버 검사에서 막힘' });
export const AI_BY = '🧠 아이';
const fin = x => typeof x === 'number' && Number.isFinite(x);
const n0 = x => { const v = Number(x); return Number.isFinite(v) ? v : NaN; };
const r2 = x => Math.round(x * 100) / 100;
const clampN = (v, lo, hi, d) => { const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : d; };
const usd = x => `$${(Math.round((+x || 0) * 100) / 100).toLocaleString('en-US')}`;
const pctS = (x, d = 1) => (fin(x) ? `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(d)}%` : '—');
export const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

// ⚙ 설정 → 아이 값 (잘못된 값은 기본)
export function aiCfg(c = {}) {
  c = c && typeof c === 'object' ? c : {};
  const at = String(c.stockSumAt ?? AI_DEF.sumAt).trim();
  return {
    ordPct: clampN(c.stockLimOrdPct, 1, 100, AI_DEF.ordPct), dayPct: clampN(c.stockLimDayPct, 1, 100, AI_DEF.dayPct),
    ordUSD: clampN(c.stockLimOrdUSD, 0, 1e7, AI_DEF.ordUSD), dayUSD: clampN(c.stockLimDayUSD, 0, 1e7, AI_DEF.dayUSD),
    maxN: AI_DEF.maxN, sumAt: at === 'off' ? 'off' : HHMM.test(at) ? at : AI_DEF.sumAt,
  };
}
export const aiSoft = (total, L = aiCfg()) => ({ ord: r2(Math.max(L.ordUSD, (+total || 0) * L.ordPct / 100)), day: r2(Math.max(L.dayUSD, (+total || 0) * L.dayPct / 100)) });
export const aiLimitLine = (total, L = aiCfg()) => { const s = aiSoft(total, L); return `부드러운 한도: 한 건 ${usd(s.ord)} (max $${L.ordUSD}·${L.ordPct}%) · 하루 ${usd(s.day)} (max $${L.dayUSD}·${L.dayPct}%) → 넘어도 규칙 주문은 자동 실행 · 보고만`; };
export const AI_HARD_LINE = '단단한 막기 (버그 때만 멈춤): 종목 5개 밖 · 장부≠토스 잔고 · 하루 12건 넘음 · 이상한 금액(0·수 아님·계획과 2% 넘게 다름·잔고보다 큼·전체 100% 넘음·1억원 이상)';

// 주문 하나 검사 · o: { cid, sym, side:'BUY'|'SELL', usd?, qty?, px, rule, planUsd?, planQty? } · ctx: { total, bp, sellable, n, daySum, krwPerUsd, L }
export function aiCheck(o, ctx = {}) {
  const L = ctx.L || aiCfg(), soft = [];
  const bad = (code, why) => ({ ok: false, code, why: why || AI_BLOCK_KO[code] || code, soft });
  if (!o || !AI_ALLOW.includes(o.sym)) return bad('symbol', `허용 종목 밖 (${String(o?.sym || '?').slice(0, 8)})`);
  if (o.rule !== true || !/^pt-/.test(String(o.cid || ''))) return bad('notrule');
  const buy = o.side === 'BUY'; if (!buy && o.side !== 'SELL') return bad('amount', '주문 방향 이상');
  const amt = buy ? n0(o.usd) : n0(o.qty);
  if (!(amt > 0)) return bad('amount', '금액·수량이 수가 아니거나 0 이하');
  const pa = buy ? n0(o.planUsd) : n0(o.planQty);
  if (!(pa > 0) || Math.abs(amt - pa) / pa * 100 > AI_DEF.planTolPct + 1e-9) return bad('plan');
  const px = n0(o.px), notional = buy ? amt : amt * px;
  if (!(notional > 0)) return bad('amount', '값을 몰라 금액 확인 불가');
  if (!((+ctx.n || 0) < L.maxN)) return bad('count');
  if (buy && !(amt <= n0(ctx.bp) + 0.01)) return bad('bp');
  if (!buy && !(amt <= n0(ctx.sellable) + 1e-6)) return bad('sellable');
  if (!(n0(ctx.total) > 0) || notional > n0(ctx.total) + 0.01) return bad('big');
  if (notional * (n0(ctx.krwPerUsd) > 0 ? n0(ctx.krwPerUsd) : AI_DEF.krwFallback) >= AI_DEF.krwMax) return bad('krw');
  const s = aiSoft(ctx.total, L);
  if (notional > s.ord) soft.push('1회');
  if ((+ctx.daySum || 0) + notional > s.day) soft.push('하루');
  return { ok: true, notional: r2(notional), soft };
}
export const SOFT_TXT = '⚠ 한도 초과(규칙 주문이라 자동 실행)';

// 장부 ↔ 토스 실제 잔고 맞추기 (주문 전마다)
//  led: { qty: {SYM: q}, cash } · real: { qty: {SYM: q}, cash (USD 살 수 있는 돈), krwUsd (원화를 달러로 친 값) } · skip: 체결 기다리는 종목 (Set) · busy: 체결 기다리는 주문이 있으면 현금은 안 봄
//  설명되는 차이는 장부에 넣고 알림 (✂ 분할 · 💵 작은 배당/이자 · 소수점·수수료 반올림) · 큰 현금 남음은 '입금으로 기록' 기다림 · 설명 안 되는 차이만 막기
//  🔒 검토: 수량이 분할 비율만큼 달라도 값도 그만큼 바뀌었을 때만 분할로 봄 (px: { SYM: { prev: 장부가 아는 지난 종가, last: 토스 지금 값 } }) · 값 증거가 없으면 막기 (토스 앱에서 같은 수만큼 더 산 것을 분할로 착각 안 함)
//  🔴 v228.177 ① 아주 작은 수량 차이(0.0001주 이하 · 다 판 뒤 자투리 포함)는 토스 값으로 맞춤 (예전: 그대로 두어 다음 날 0주 매도 → 🚨 이상한 금액)
//   ② 일봉이 먼저 분할을 보였으면(splitHint {SYM: r}) 토스 수량이 그 비율로 바뀔 때 분할로 받음 (토스 반영 늦음 → 그전엔 장부 그대로 · 안 막음)
//   ③ 달러가 장부보다 적어도 토스 원화로 설명되면 '💱 환전 필요' (14일 넘어도 안 막음)
export function aiReconcile(led, real, { skip = new Set(), busy = false, total = 0, depRecent = 0, px = {}, splitHint = {}, splitR = [2, 3, 4, 5, 10, 20, 1 / 2, 1 / 3, 1 / 4, 1 / 5, 1 / 10, 1 / 20] } = {}) {
  const adopt = [], diffs = []; let extra = 0, fxNeed = 0;
  for (const s of AI_ALLOW) {
    if (skip.has(s)) continue;
    const a = +led?.qty?.[s] || 0, b = +real?.qty?.[s] || 0, d = b - a;
    if (Math.abs(d) <= AI_DEF.tolQty) { if (Math.abs(d) > 1e-9) adopt.push({ kind: 'round', sym: s, d, to: b }); continue; }
    const r = a > 0 && b > 0 ? b / a : 0, sp = r ? splitR.find(x => Math.abs(r / x - 1) <= 0.002) : null;
    if (sp && +splitHint?.[s] > 0 && Math.abs(+splitHint[s] / sp - 1) <= 0.002) { adopt.push({ kind: 'split', sym: s, r: sp, from: a, to: b, hint: true }); continue; }
    const pp = px?.[s], pxR = +pp?.prev > 0 && +pp?.last > 0 ? +pp.prev / +pp.last : 0;
    if (sp && pxR > 0 && Math.abs(pxR / sp - 1) <= 0.25) { adopt.push({ kind: 'split', sym: s, r: sp, from: a, to: b }); continue; }
    if (Math.abs(d) <= 0.001 && a > 0) { adopt.push({ kind: 'round', sym: s, d, to: b }); continue; }
    diffs.push({ sym: s, led: a, real: b });
  }
  if (!busy && fin(+real?.cash)) {
    const dc = r2(+real.cash - (+led?.cash || 0));
    if (Math.abs(dc) <= AI_DEF.tolCash) { if (Math.abs(dc) >= 0.01) adopt.push({ kind: 'cashround', usd: dc }); }
    else if (dc > 0) { if (dc <= Math.max(AI_DEF.divUSD, (+total || 0) * AI_DEF.divPct / 100)) adopt.push({ kind: 'div', usd: dc }); else extra = dc; }
    else if (-dc <= (+depRecent || 0) + AI_DEF.tolCash || (+real?.krwUsd > 0 && -dc <= +real.krwUsd * 1.03 + AI_DEF.tolCash)) fxNeed = -dc; // 적어 둔 입금(14일 안)이 아직 달러로 안 들어옴 · 또는 토스 원화로 설명됨 (환전 안 함) → 기다림 (막지 않음 · 매수는 살 수 있는 달러 안에서만)
    else diffs.push({ sym: 'USD', led: r2(+led?.cash || 0), real: r2(+real.cash) });
  }
  return { ok: !diffs.length, adopt, diffs, extra, fxNeed };
}
export const diffText = ds => ds.map(x => (x.sym === 'USD' ? `달러 장부 ${usd(x.led)} · 토스 ${usd(x.real)}` : `${x.sym} 장부 ${+x.led.toFixed(6)}주 · 토스 ${+x.real.toFixed(6)}주`)).join(' · ');

// 하루 요약 시각이 지났나 (한국 날짜·시각 문자열로 · 같은 날 한 번)
export function aiSumDue({ kstDate, kstHm, sentD = '', at = AI_DEF.sumAt }) {
  if (at === 'off' || !HHMM.test(at)) return false;
  return sentD !== kstDate && kstHm >= at;
}
// 요약 글 · v: { mode:'모의'|'실전', when:'12/29 18:00', late, rows:[{sym, qty, avg, px, sma, dist}], cash, tot, dep, levPct, orders:[문장], plans:[문장], block, ok }
export function aiSummaryText(v) {
  const L = [`${AI_BY} 요약 (${v.when})${v.late ? ' (늦음)' : ''} · ${v.mode}`];
  const tot = +v.tot || 0;
  if (!v.rows?.length) L.push('보유 없음 (전부 대기 현금)');
  for (const r of v.rows || []) {
    const val = r.qty * r.px, pl = r.avg > 0 ? val - r.qty * r.avg : 0, plp = r.avg > 0 ? (r.px / r.avg - 1) * 100 : null;
    L.push(`${r.sym} ${+(+r.qty).toFixed(4)}주 · 평단 ${usd(r.avg)} · ${usd(val)} · 손익 ${pctS(plp)} (${pl >= 0 ? '+' : '−'}${usd(Math.abs(pl))}) · 비중 ${tot > 0 ? Math.round(val / tot * 100) : 0}% · 200일선 ${fin(r.dist) ? `${Math.abs(r.dist).toFixed(1)}% ${r.dist >= 0 ? '위' : '아래'}` : '—'}`);
  }
  const dep = +v.dep || 0, pl = tot - dep;
  L.push(`대기 현금 ${usd(v.cash)} · 전체 ${usd(tot)} · 넣은 돈 ${usd(dep)} (${pl >= 0 ? '+' : '−'}${usd(Math.abs(pl))} · ${dep > 0 ? pctS((tot / dep - 1) * 100) : '—'})`);
  L.push(`레버리지 ${fin(v.levPct) ? v.levPct.toFixed(1) : '—'}% (🔒 80% 까지 ${fin(v.levPct) ? Math.max(0, 80 - v.levPct).toFixed(1) : '—'}%p)`);
  if (v.orders?.length) L.push(`어제·오늘 주문: ${v.orders.slice(-6).join(' · ')}`);
  if (v.plans?.length) L.push(`계획: ${v.plans.slice(0, 6).join(' · ')}`);
  for (const x of v.live || []) if (x) L.push(String(x)); // 🔴 v228.177 실전: 💱 환전 필요 · 기록 안 된 달러 · 토스 조회 실패 · 실전 건강 · 📒 실현손익
  L.push(v.block ? `🚨 주문 멈춤 — ${v.block}` : v.sick ? `⚠ ${v.sick}` : '정상 작동 ✅');
  return L.join('\n');
}
