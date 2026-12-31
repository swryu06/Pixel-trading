// 🛡 v228.187 유진 주식 두뇌 5단계: 독립 리스크 엔진 (셈만 · 전략 파일을 모름 · 전략·유진·설정이 이 숫자를 못 바꿈)
//  한도 = 코드에 얼려 둠 (대표님 명세 9장) · 바꾸려면 코드 새 판 + 대표님 승인 · ⚙ 로는 '새 매수 정지' 만 됨 (더 조이기만 가능)
//  모르면 막음: 환율·자산·저장·앞 주문 상태를 모르거나 이상하면 새 매수 없음 · 수량은 늘 내림
export const YJR = Object.freeze({
  ver: 'yjr-1', capKRW: 1_000_000, splitKR: 0.5, riskPct: 0.0025, dayPct: 0.01, maxPos: 1, maxOrd: 1, lossStreak: 3, streakRestMs: 30 * 60e3, // 📒 v228.188 대표님 결정: 3연패 → 30분 쉬고 저절로 다시 (예전 2연패 → ⚙ 로만 풀림)
 
  maxSprBp: Object.freeze({ KR: 30, US: 15 }), slipBp: 10, quoteMaxMs: 15e3, lagMaxMs: 60e3, fxMaxMs: 2 * 3600e3, minKRW: 5000, minUSD: 5, sigMaxMs: 90e3, bookPart: 0.2,
});
const fin = x => typeof x === 'number' && Number.isFinite(x);
export const YJR_KO = Object.freeze({ kill: '⚙ 새 매수 정지', store: '저장이 안 됨', state: '장부 이상', unknown_order: '앞 주문 상태 모름', pos: '이미 보유 중', order: '주문 진행 중', day_loss: '하루 손실 한도 (1%)', streak: '3번 연속 손실 → 30분 쉼', session: '정규장 아님', elig: '거래 안 되는 종목', stale: '값 오래됨', lag: '시세 지연', crossed: '호가 이상', spread: '호가차 넓음', slip: '값이 달아남', fx: '환율 모름', stop: '손절선 이상', size: '한도 안에서 1주도 못 삼', cash: '현금 부족', book: '호가 물량 부족', excluded: '주식팀 종목', old_signal: '신호가 오래됨', reward: '비용 빼면 손익비 부족', lev: '레버리지·물타기 금지' });
// 하루 = KST 07:00 부터 (국장 → 그날 밤 미장이 같은 하루)
export const yjrDay = t => new Date(t + 9 * 3600e3 - 7 * 3600e3).toISOString().slice(0, 10);
// 장부 (원화 칸·달러 칸 따로 · 시작 100만 원 상당을 반씩) · 달러 칸은 환율을 처음 알 때 만듦
export const yjrBook = t => ({ v: 1, at: t, krw: YJR.capKRW * YJR.splitKR, usd: null, fx0: null, day: '', sod: null, streak: 0, halt: '', haltAt: 0 });
// 평가액 (원) · 보유 값이나 환율을 모르면 null → 새 매수 막힘
export function yjrEquity(bk, pos, px, fx) {
  if (!bk || !fin(bk.krw)) return null;
  const usd = bk.usd == null ? null : bk.usd, fxUse = fin(fx) && fx > 0 ? fx : null;
  if (usd != null && fxUse == null) return null;
  let e = bk.krw + (usd == null ? YJR.capKRW * (1 - YJR.splitKR) : usd * fxUse);
  if (pos) { if (!(px > 0) || (pos.mc === 'US' && fxUse == null)) return null; e += pos.qty * px * (pos.mc === 'US' ? fxUse : 1); }
  return e;
}
// 새 매수를 받을 상태인가 (제안과 상관없는 것) → '' 또는 까닭
export function yjrGate({ bk, pos, ord, eq, day, kill = false, storeOk = true }) {
  if (kill) return 'kill';
  if (!storeOk) return 'store';
  if (!bk || !fin(bk.krw) || bk.krw < 0 || (bk.usd != null && !(bk.usd >= 0))) return 'state';
  if (ord) return ord.st === 'UNKNOWN' ? 'unknown_order' : 'order';
  if (pos) return 'pos';
  if (bk.halt) return bk.halt;
  if (bk.streak >= YJR.lossStreak) return 'streak';
  if (!fin(eq) || bk.day !== day || !fin(bk.sod)) return 'fx';
  if (eq <= bk.sod * (1 - YJR.dayPct)) return 'day_loss';
  return '';
}
// 제안 하나 검사 + 수량 → { ok, why, qty, token } · 호가 q = { bid, ask, askQty, rx } · 전략이 준 값도 다시 셈
//  위험 = (살 최고값 − 손절값) + 왕복 비용 + 미끄러짐 → 평가액 0.25% 를 못 넘음 · 하루 남은 손실 한도도 못 넘음
export function yjrCheck({ p, bk, pos = null, ord = null, eq, day, t, q, phase, elig, lag, fx = null, excl = [], kill = false, storeOk = true, costs }) {
  const no = why => ({ ok: false, why, qty: 0 });
  const g = yjrGate({ bk, pos, ord, eq, day, kill, storeOk }); if (g) return no(g);
  if (!p || (p.mc !== 'KR' && p.mc !== 'US')) return no('state');
  if (excl.includes(p.sym)) return no('excluded');
  if (elig !== true) return no('elig');
  if (phase !== 'regular') return no('session');
  if (!(t - p.at >= 0 && t - p.at <= YJR.sigMaxMs)) return no('old_signal');
  if (!q || !fin(q.rx) || !(t - q.rx >= 0 && t - q.rx <= YJR.quoteMaxMs)) return no('stale');
  if (!fin(lag) || lag > YJR.lagMaxMs) return no('lag');
  if (!(q.bid > 0) || !(q.ask > 0) || q.ask < q.bid) return no('crossed');
  if ((q.ask - q.bid) / ((q.ask + q.bid) / 2) * 1e4 > YJR.maxSprBp[p.mc]) return no('spread');
  if (!(p.entry > 0) || !(p.stop > 0) || !(p.stop < p.entry) || !(p.stop < q.bid)) return no('stop');
  const lim = p.entry * (1 + YJR.slipBp / 1e4); // 이 값보다 비싸면 안 쫓아감
  if (q.ask > lim) return no('slip');
  const fee = costs?.fee, tax = costs?.tax, slip = costs?.slip; if (![fee, tax, slip].every(x => fin(x) && x >= 0)) return no('state');
  const usd = p.mc === 'US'; if (usd && !(fx > 0)) return no('fx');
  const k = usd ? fx : 1, cash = usd ? bk.usd : bk.krw; if (!fin(cash)) return no('fx');
  const loss1 = (q.ask - p.stop) + q.ask * fee + p.stop * (fee + tax + slip); // 1주가 손절될 때 잃는 돈
  const room = Math.min(eq * YJR.riskPct, eq - bk.sod * (1 - YJR.dayPct)); if (!(room > 0)) return no('day_loss');
  const gain1 = (p.target - q.ask) - q.ask * fee - p.target * (fee + tax); if (!(gain1 >= loss1)) return no('reward');
  const step = usd ? 1e4 : 1, dn = x => Math.floor(x * step + 1e-9) / step;
  const byRisk = dn(room / (loss1 * k)), byCash = dn(cash / (q.ask * (1 + fee))), byCap = dn(YJR.capKRW * (usd ? 1 - YJR.splitKR : YJR.splitKR) / (q.ask * k));
  const qty = Math.min(byRisk, byCash, byCap);
  const val = qty * q.ask;
  if (!(qty > 0) || val < (usd ? YJR.minUSD : YJR.minKRW)) return no(byCash < byRisk ? 'cash' : 'size');
  if (!(q.askQty > 0) || qty > q.askQty * YJR.bookPart) return no('book'); // 맨 위 호가 물량의 20% 까지만
  return { ok: true, why: '', qty, lim, risk: qty * loss1 * k, token: `${YJR.ver}|${p.mc}|${p.sym}|${p.setup}|${p.at}|${p.entry}|${p.stop}|${qty}` };
}
// 📒 v228.190 며칠 보유 규칙용 검사 (목표가 없음 · 국장만 · 모의라 소수 주로 셈) · 한도 숫자는 위 YJR 그대로 (거래당 0.25% · 하루 1% · 1종목 · 호가차 · 지연)
export function yjrCheckHold({ sym, stopPct, bk, pos = null, ord = null, eq, day, t, q, phase, elig, lag, excl = [], kill = false, storeOk = true, costs }) {
  const no = why => ({ ok: false, why, qty: 0 });
  const g = yjrGate({ bk, pos, ord, eq, day, kill, storeOk }); if (g) return no(g);
  if (!sym) return no('state');
  if (excl.includes(sym)) return no('excluded');
  if (elig !== true) return no('elig');
  if (phase !== 'regular') return no('session');
  if (!q || !fin(q.rx) || !(t - q.rx >= 0 && t - q.rx <= YJR.quoteMaxMs)) return no('stale');
  if (!fin(lag) || lag > YJR.lagMaxMs) return no('lag');
  if (!(q.bid > 0) || !(q.ask > 0) || q.ask < q.bid) return no('crossed');
  if ((q.ask - q.bid) / ((q.ask + q.bid) / 2) * 1e4 > YJR.maxSprBp.KR) return no('spread');
  if (!(stopPct > 0 && stopPct <= 0.15)) return no('stop');
  const fee = costs?.fee, tax = costs?.tax, slip = costs?.slip; if (![fee, tax, slip].every(x => fin(x) && x >= 0)) return no('state');
  const px = q.ask * (1 + slip), stop = px * (1 - stopPct), loss1 = (px - stop) + px * fee + stop * (fee + tax + slip);
  const room = Math.min(eq * YJR.riskPct, eq - bk.sod * (1 - YJR.dayPct)); if (!(room > 0)) return no('day_loss');
  const dn = x => Math.floor(x * 1e4 + 1e-9) / 1e4, byCash = dn(bk.krw / (px * (1 + fee))), qty = Math.min(dn(room / loss1), byCash, dn(YJR.capKRW * YJR.splitKR / px));
  if (!(qty > 0) || qty * px < YJR.minKRW) return no(byCash * px < YJR.minKRW ? 'cash' : 'size');
  if (!(q.askQty > 0) || qty > q.askQty * YJR.bookPart) return no('book');
  return { ok: true, why: '', qty, risk: qty * loss1, token: `${YJR.ver}|KR|${sym}|hold|${t}|${q.ask}|${stopPct}|${qty}` };
}
// 거래 하나 끝남 → 연속 손실·하루 손실 (새 장부를 돌려줌)
export function yjrClose(bk, net, eq) {
  const b = { ...bk, streak: net < 0 ? bk.streak + 1 : 0 };
  if (b.streak >= YJR.lossStreak) b.halt = 'streak';
  if (fin(eq) && fin(b.sod) && eq <= b.sod * (1 - YJR.dayPct) && !b.halt) b.halt = 'day_loss';
  return b;
}
// 하루 넘어감: 시작 평가액 새로 · 하루 손실 정지만 풀림 (3연패 쉼은 yjrRest 가 30분 뒤에 풂)
export function yjrRoll(bk, day, eq) {
  if (bk.day === day || !fin(eq)) return bk;
  return { ...bk, day, sod: eq, ...(bk.halt === 'day_loss' ? { halt: '', haltAt: 0 } : {}) };
}
export const yjrReview = bk => ({ ...bk, streak: 0, ...(bk.halt === 'streak' ? { halt: '', haltAt: 0 } : {}) }); // 대표님이 ⚙ 정지 → 켬 (30분을 안 기다리고 바로)
// 3연패 쉼이 끝나는 시각 (쉬는 중 아니면 0) · 끝났으면 다시 0번부터 셈 · 하루 손실 1% 한도는 그대로 (쉼이 끝나도 넘었으면 못 삼)
export const yjrRestEnd = bk => (bk?.halt === 'streak' ? (+bk.haltAt || 0) + YJR.streakRestMs : 0);
export const yjrRest = (bk, t) => { const e = yjrRestEnd(bk); return e && t >= e ? yjrReview(bk) : bk; };
