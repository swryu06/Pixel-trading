// ➕ v228.62 유진 보유 코인 추가 매수 (대표님: "이미보유도 서게해둬 이유가있겠지" · 코드 · AI 0원)
//  예전: 유진 신호가 이미 가진 코인이면 '✗ 못 삼 · 이미 보유' (codeNo)
//  지금 (⚙ deskAdd 'on' 기본): 유진(desk) 신호 + 그 코인을 들고 있음 → 조건이 맞으면 한 번만 조금 더 삼 (불타기 · 물타기 아님)
//   · 수익 중일 때만: 지금 값 ≥ 평균 단가 × (1 + 왕복 비용) · 손실 중이면 절대 안 삼 (물타기 없음)
//   · 보유 하나에 1번 · 유진 추가 매수끼리 30분 간격 · 크기 ≤ 처음 산 금액 × 0.5 · 그리고 평소 데스크 크기 × 0.5 · 한 코인 한도(maxPositionPct) 안
//   · 그 밖의 관문은 새 매수와 똑같이 (데스크·코드 매수 점검 · 브레이커 · 하루 손실 · 하루 횟수 · 킬 · 유의 · 감사 · 기대 관문 · 호가 깊이 …)
//     (보유 수는 안 늘어남 → 동시 보유 한도는 이 코인을 빼고 봄 · 하루 매수 횟수는 +1)
//   · 산 뒤: 평균·수량·금액 합침 (회의 ➕ 추가 매수·🪜 나눠 사기와 같은 식) · 손절 = max(예전 손절, 새 평균 기준 손절) → 절대 안 내림
//     본전 보호가 이미 걸린 보유면 새 평균의 본전선 아래로도 안 둠 (그 선이 지금 값 위면 안 삼) · 목표는 새 평균에 같은 % · 60분 시계는 그대로 (안 늘림)
//   · 특별한 매도 상태(더 들고 가기·📦·✂·🪜·🐘·📈·일부 판 것·직접 주문·두 몫)나 다른 길 보유는 안 건드림 (정직한 이유 한 줄)
//  자동 안전: 최근 유진 추가 매수 10번 합(비용 뺀 %) < 0 → 3일 쉼 (유진 한 줄) · 3일 뒤 그 뒤 것부터 다시 셈
//  저장: pt.deskAdd { adds: [{ id, m, at, px, k, a0, a1, md, pct? }], off?, from } · 💾 LEVER_KEYS
import { load, save } from './store.js';
import { roundTripPct, beLine } from './risk.js';
import * as J from './journal.js';
import { teamOf } from './codebuy.js'; // 🔒 v228.238

const fin = Number.isFinite;
const r2 = x => Math.round(x * 100) / 100;
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
export const DA = Object.freeze({ key: 'deskAdd', origK: 0.5, sizeK: 0.5, gapMs: 30 * 60e3, maxN: 1, lastN: 10, restMs: 3 * 86400e3, keep: 80, minKrw: 5000 });
export const deskAddOf = cfg => (cfg?.deskAdd === 'off' || cfg?.deskAdd === false ? 'off' : 'on');
// 회의 ➕ 추가 매수가 되는 길 (engine.js MEET_VIA 와 같게 · 고리 없이 여기 적음) + 유진
const MEET = new Set(['meet', 'manual', 'breakout', 'upbit', 'binance', 'listing', 'news', 'theme', 'big', 'remeet', 'instant', 'surge', 'wait', 'wbreak', 'probe', 'timing', 'rescue', 'fast']);
export const daHead = '보유 중 · 추가 매수 조건 아님';

// ── 기록
export function daLoad() {
  try { const v = load(DA.key, null); if (v && typeof v === 'object' && Array.isArray(v.adds)) return { adds: v.adds.filter(a => a && typeof a === 'object'), from: +v.from || 0, ...(v.off && +v.off.until > 0 ? { off: v.off } : {}) }; } catch { /* 새로 */ }
  return { adds: [], from: 0 };
}
export function daSave(v) { try { if (v.adds.length > DA.keep) v.adds.splice(0, v.adds.length - DA.keep); save(DA.key, v); } catch { /* 기록만 */ } return v; }

// ── 보유 모양 ('' = 더 살 수 있는 모양) · all: 지금 보유 전부
export function daShapeNo(p, all = []) {
  if (!p) return '보유 없음';
  if (p.mode === 'hand') return '직접 주문 보유';
  if ((all || []).filter(x => x?.market === p.market).length > 1) return '같은 코인 두 몫';
  if ((+p.dka?.n || 0) >= DA.maxN) return '한 번 이미 더 삼';
  if (p.adding || p.scout) return '다른 길로 더 사는 중';
  if (p.partialDone || p.halfDone || p.sellAgain) return '일부 판 보유';
  if (['wait', 'buy'].includes(p.lad?.st)) return '🪜 나머지 반 기다리는 중';
  if (['wait', 'buy'].includes(p.ssp?.st)) return '✂ 나머지 반 기다리는 중';
  if (p.ride) return '더 들고 가는 중 (따로 관리)';
  if (p.met?.target) return '목표 뒤 따로 관리';
  if (p.grid) return '📦 그리드 보유';
  if (p.split) return '나눠 사기 계획 보유';
  if (p.big4 || p.dca) return '🐘 4시간 계획 보유';
  if (p.tp3) return '📈 분할 익절 보유';
  if (p.locked) return '잠근 보유';
  if (p.hu || p.dk?.hot) return '🔥 급등 사냥 보유';
  const via = p.via || 'meet';
  if (via !== 'desk' && (!MEET.has(via) || p.own || p.cs || p.tp3?.own)) return `${via} 보유 (그 길 규칙)`;
  return '';
}
// ── 수익 중인가 ('' = 됨) · 평균 단가 × (1 + 왕복 비용) 이상만 (불타기) · 아래면 물타기라 안 삼
export function daProfitNo(p, px, rt) {
  if (!(px > 0) || !(p?.entry > 0)) return '값 모름';
  if (px < p.entry) return `손실 중 ${r2((px / p.entry - 1) * 100)}% (물타기 안 함)`;
  if (px < p.entry * (1 + rt / 100)) return `수익 ${r2((px / p.entry - 1) * 100)}% < 왕복 비용 ${r2(rt)}%`;
  return '';
}
// 🔧 v228.62 검사: 값 움직임 한도 안에서 평균 아래로 사지 않게 → 남은 수익 여유 % (사는 길 maxMove·단계 down 을 이 안으로 줄임)
export const daRoom = (p, px, rt) => (px > 0 && p?.entry > 0 ? (px / (p.entry * (1 + rt / 100)) - 1) * 100 : 0);
export const DA_ROOM_MIN = 0.05;
// 🔧 v228.62 검사: 주문 전에 '한 번 더 삼' 표시 (결과를 모르면 그대로 남아 1번·30분 한도를 지킴 · 안 사짐(nofill)만 되돌림)
export function daMark(p, { px = 0, krw = 0, md = null, now = Date.now() } = {}) {
  const prev = p.dka ? { ...p.dka } : null;
  p.dka = { ...(p.dka || {}), n: (+p.dka?.n || 0) + 1, pend: 1, at: now };
  let rec = null;
  try { const v = daLoad(); rec = { id: p.id, m: p.market, at: now, px: +px || 0, k: Math.round(+krw || 0), a0: p.entry, pend: 1, md }; v.adds.push(rec); daSave(v); } catch { /* 기록만 */ }
  return () => { // 되돌리기 (안 사졌을 때만)
    if (prev) p.dka = prev; else delete p.dka;
    try { const v = daLoad(), i = v.adds.findIndex(a => a.pend && a.id === p.id && +a.at === +now); if (i >= 0) { v.adds.splice(i, 1); daSave(v); } } catch { /* 기록만 */ }
  };
}
// ── 쉼 · 30분 간격 ('' = 됨)
export function daRestNo(v = daLoad(), now = Date.now()) {
  if (v.off && now < +v.off.until) return `최근 ${DA.lastN}번 합 ${v.off.sum}% → ${kstDay(+v.off.until).slice(5)} 까지 쉼`;
  const last = v.adds.reduce((a, x) => Math.max(a, +x.at || 0), 0);
  if (now - last < DA.gapMs) return `${Math.ceil((DA.gapMs - (now - last)) / 60e3)}분 전 다른 코인을 이미 더 삼 (30분 간격)`;
  return '';
}
// ── 크기 (원): min(평소 데스크 × 0.5, 처음 금액 × 0.5, 한 코인 한도 − 지금 금액, 현금) · 최소 주문 아래면 0
export function daSize({ normal, p, capKrw, cash = Infinity }) {
  const orig = +(p?.origCost || p?.cost) || 0;
  const k = Math.floor(Math.min(+normal * DA.sizeK, orig * DA.origK, +capKrw - (+p?.cost || 0), +cash * 0.995));
  return fin(k) && k >= DA.minKrw ? k : 0;
}
// ── 산 뒤 합침 (순수 · 새 값만 돌려줌) · f: 체결 { qty, avg, cost } · stopPct: 신호 손절 % · rt: 왕복 비용 % · cap: 손실 한도 % (🪤 비상선)
export function daMerge(p, f, { stopPct, rt = 0, cfg = null, cap = 0, now = Date.now() } = {}) {
  const qty = p.qty + f.qty, entry = (p.entry * p.qty + f.avg * f.qty) / qty;
  const old = Math.max(+p.stop || 0, +p.stopHi || 0); // 올려 둔 선 (🛑 v196 stopHi) 그대로
  let stop = Math.max(old, entry * (1 - stopPct / 100)); // 새 평균 기준 손절보다 낮으면 올림 · 절대 안 내림
  if (p.beDone) { const { be } = beLine({ ...p, entry }, cfg || { feePct: rt / 4, slippagePct: rt / 4 }); stop = Math.max(stop, be); } // 본전 보호 걸린 보유: 새 평균 본전선 아래로 안 둠
  const tgPct = p.target > 0 && p.entry > 0 ? (p.target / p.entry - 1) * 100 : 0;
  const target = tgPct > 0 ? Math.max(p.target, entry * (1 + tgPct / 100)) : p.target; // 같은 % 를 새 평균에 (안 내림)
  const out = { qty, entry, cost: p.cost + f.cost, origCost: (p.origCost || p.cost) + f.cost, origQty: (p.origQty || p.qty) + f.qty, stop, stopHi: stop, target, initStop: Math.min(+p.initStop || stop, stop), meas: undefined,
    dka: { n: p.dka?.pend ? Math.max(1, +p.dka.n || 0) : (+p.dka?.n || 0) + 1, a0: p.entry, a1: entry, k: Math.round(f.cost), px: f.avg, at: now } }; // 🔧 검사: 미리 표시(pend)한 건 다시 안 셈
  if (p.fd && cap > 0) out.fd = { ...p.fd, hard: Math.max(+p.fd.hard || 0, entry * (1 - cap / 100)) }; // 🪤 비상선은 새 평균 손실 한도 위로만
  return out;
}
// 본전 보호가 걸린 보유: 사고 나서 손절이 지금 값 위면 바로 팔림 → 미리 봄 (krw 로 산다고 치고 새 평균)
export function daBeNo(p, px, krw, cfg) {
  if (!p?.beDone || !(px > 0) || !(krw > 0)) return '';
  const q = krw / px, a = (p.entry * p.qty + px * q) / (p.qty + q), { be } = beLine({ ...p, entry: a }, cfg);
  return be >= px * 0.999 ? '본전 보호선이 새 평균으로는 지금 값 위' : '';
}

// ── 결과 (일지 거래 pid 로 · 비용 뺀 %) · 쉼 판단
export function daResolve(v, trades = [], rt = 0.18) {
  let ch = false;
  for (const a of v.adds) {
    if (fin(a.pct)) continue;
    const t = (trades || []).find(x => x?.pid === a.id && Date.parse(x.at) >= (+a.at || 0) && +x.exit > 0);
    if (t && a.px > 0) { a.pct = r2((t.exit / a.px - 1) * 100 - rt); ch = true; }
  }
  return ch;
}
export function daRecent(v, mode = null) {
  const T = v.adds.filter(a => fin(a.pct) && (+a.at || 0) >= (v.from || 0) && (!mode || a.md === mode)).slice(-DA.lastN);
  return { n: T.length, sum: r2(T.reduce((s, a) => s + a.pct, 0)) };
}
// 쉼 갱신 { ch, say }
export function daTick(v, cfg = {}, trades = [], now = Date.now()) {
  let ch = daResolve(v, trades, roundTripPct({ feePct: 0.04, slippagePct: 0.05, ...cfg })), say = '';
  if (v.off && now >= +v.off.until) { delete v.off; v.from = now; ch = true; say = '➕ 유진 추가 매수 3일 쉼 끝 · 다시 수익 중인 보유에만 한 번씩 더 삽니다'; }
  if (!v.off) {
    const r = daRecent(v, cfg?.mode || null);
    if (r.n >= DA.lastN && r.sum < 0) { v.off = { at: now, until: now + DA.restMs, sum: r.sum }; ch = true; say = `➕ 유진 추가 매수 최근 ${DA.lastN}번 합 ${r.sum}% (비용 뺌)라 3일 동안 쉽니다 (자동 안전)`; }
  }
  return { ch, say };
}
// 📋 현황판 한 줄 { d, n, sum, rn, off }
export function daSum(now = Date.now(), v = daLoad(), mode = null, trades = null, rt = 0.18) {
  if (Array.isArray(trades)) { try { daResolve(v, trades, rt); } catch { /* 보기만 */ } } // 화면용 (저장 안 함)
  const d = kstDay(now), r = daRecent(v, mode);
  return { n: v.adds.filter(a => kstDay(+a.at || 0) === d && (!mode || a.md === mode)).length, sum: r.sum, rn: r.n, ...(v.off && now < +v.off.until ? { off: kstDay(+v.off.until).slice(5) } : {}) };
}
export function daIn(x) { if (!x || typeof x !== 'object') return null; const f = n => (fin(+n) ? +n : 0); return { n: Math.max(0, Math.round(f(x.n))), sum: r2(f(x.sum)), rn: Math.max(0, Math.round(f(x.rn))), ...(typeof x.off === 'string' ? { off: x.off.slice(0, 5) } : {}) }; }
export const daLine = (x, cfg = {}) => `➕ 유진 추가 매수: ${deskAddOf(cfg) === 'off' ? '⚙ 끔 · ' : ''}오늘 ${x.n} · 최근 ${DA.lastN}번 합 ${x.rn ? `${x.sum >= 0 ? '+' : ''}${x.sum}%` : '—'}${x.rn && x.rn < DA.lastN ? ` (${x.rn}번)` : ''}${x.off ? ` · 쉼 (${x.off} 까지)` : ''}`;
export function daHtml(x, cfg = {}, esc = s => String(s)) { try { const v = daIn(x); return v ? `<p class="note deskadd">${esc(daLine(v, cfg))}</p>` : ''; } catch { return ''; } }
// 보유 카드 한 줄
export const daNote = p => (p?.dka?.n > 0 && p.dka.a0 > 0 && p.dka.a1 > 0 ? `➕ 추가 ${p.dka.n}번 (평균 ${(+(+p.dka.a0).toPrecision(6)).toLocaleString('ko-KR')}→${(+(+p.dka.a1).toPrecision(6)).toLocaleString('ko-KR')})` : '');

// ── 엔진 메서드
export const methods = {
  // 유진 신호 코인을 들고 있으면: null (안 들고 있음) | { pos } (더 사도 됨 · 다른 관문은 그대로 봄) | { no } (정직한 이유)
  deskAddHeld(m, x = {}, now = Date.now()) {
    const all = this.st?.positions || [], held = all.filter(p => p?.market === m);
    if (!held.length) return null;
    if (held.every(p => teamOf(p) !== 'yujin')) return { no: '이미 보유 (다른 팀)' }; // 🔒 v228.238 회의·하준만 가진 코인 → 유진은 안 겹쳐 삼 · 그 보유에 더 사지도 않음
    if (deskAddOf(this.cfg) === 'off') return { no: '이미 보유' };
    const p = held[0];
    const sh = daShapeNo(p, all); if (sh) return { no: `${daHead}: ${sh}` };
    if (p.mode !== this.cfg?.mode) return { no: `${daHead}: 다른 모드 보유` };
    if (this.addBlocked?.(p) || this.sspBusy?.has?.(p.id) || this.dcaBusy?.has?.(p.id)) return { no: `${daHead}: 파는 중·더 사는 중` };
    const v = daLoad();
    try { const t = daTick(v, this.cfg || {}, this.daTrades?.() || [], now); if (t.ch) daSave(v); if (t.say) this.ui?.say?.('DESK', t.say); } catch { /* 셈만 */ }
    const rn = daRestNo(v, now); if (rn) return { no: `${daHead}: ${rn}` };
    const px = +(x.entry > 0 ? x.entry : x.ask) || +this.prices?.[m] || 0; // 신호 값 (매수호가 · 보수적으로 낮은 쪽)
    const pn = daProfitNo(p, px, roundTripPct(this.cfg)); if (pn) return { no: `${daHead}: ${pn}` };
    return { pos: p };
  },
  daTrades() { try { return J.trades(); } catch { return []; } },
  // codeBuy 안: 크기 정하기 (평소 크기 krw → 추가 크기 · 0 이면 { no })
  daSizeFor(p, normal, cash) {
    const eq = Math.min(this.equity(), (+this.cfg.capitalKRW || Infinity) * 2), capKrw = eq * this.cfg.maxPositionPct / 100;
    const k = daSize({ normal, p, capKrw, cash });
    if (!k) return { no: (+p.cost || 0) + DA.minKrw > capKrw ? `${daHead}: 한 코인 한도 ${this.cfg.maxPositionPct}% 다 참` : `${daHead}: 더 살 금액이 최소 주문보다 작음` };
    return { krw: k };
  },
  // 산 뒤 합침 + 기록 → 합친 보유
  daAfter(p0, f, { stopPct, cap = 0 } = {}) {
    const cur = this.st.positions.includes(p0) ? p0 : this.st.positions.find(x => x.id === p0.id);
    if (!cur) return null;
    const a0 = cur.entry, nw = daMerge(cur, f, { stopPct, rt: roundTripPct(this.cfg), cfg: this.cfg, cap });
    Object.assign(cur, nw); if (nw.meas === undefined) delete cur.meas;
    cur.ai = { ...(cur.ai || {}), da: 1 };
    try { const v = daLoad(), rec = { id: cur.id, m: cur.market, at: Date.now(), px: +f.avg, k: Math.round(f.cost), a0, a1: cur.entry, md: this.cfg.mode }, i = v.adds.findIndex(a => a.pend && a.id === cur.id); if (i >= 0) v.adds[i] = rec; else v.adds.push(rec); daSave(v); } catch { /* 기록만 */ } // 🔧 검사: 미리 남긴 기록(pend)을 체결로 바꿈
    return cur;
  },
};
