// 🔑 v228.174 토스 실전 (기본 꺼짐 · 서버 앱 페이지만 · 폰은 절대 주문 안 냄)
//  판단·계획은 모의와 같은 코드 (stockmock.js v1Step · exec 'live') → 이 파일은 계획을 토스 주문으로 바꾸고 체결을 장부에 넣음
//  주문 길: 서버 runner 가 크롬에 넣어 준 __ptToss (server/toss.mjs) 뿐 · 키·토큰은 runner 메모리에만 · 이 앱엔 없음
//  켜는 길 (승인 단계 없음 · 대표님 최종안): ① 서버 '토스 확인' ✅ ② 카드 '실전 켜기' 두 번 (두 번째에 한도·막기 보여 줌) ③ 장부 = 토스 잔고 (아니면 '토스 잔고로 장부 맞추기')
//  ▸ 주문 모양 (토스 명세 1.2.32): OPG(시가 주문)는 국내 전용 → 미국은 시장가 DAY 를 정규장 시작 5분 뒤 ~ 마감 65분 전에 냄
//    매수 = 금액(orderAmount, 달러 · 소수점 주) · 매도 = 수량 (팔 수 있는 수량 · 소수점 6자리 시장가 매도 허용)
//  ▸ 하루 체크 순서 그대로: 📡 지훈 이탈 매도·🔒 줄이기 먼저 → 🤖 태민 재진입·입금 매수 (살 수 있는 달러 안에서만 · 모자라면 미룸) → 🔒 VOO 매수는 줄이기 매도가 체결된 뒤
//  ▸ 놓친 날: 판단은 늘 가장 새 종가로 다시 (예전 계획은 새 종가가 있으면 안 냄) · 계획마다 신호 날
//  ▸ 매 실행 전 장부 ↔ 토스 잔고 맞추기 (🧠 아이) · 설명되는 차이(분할·배당·반올림)는 장부에 넣고 알림 · 설명 안 되는 차이만 멈춤
import { V1, v1Step, v1Value, v1Proj, v1Blank, v1Replan, v1Cfg, v1Ratios, firstLiveDay, LIVE_T, STK_BY, planText, lastDecided } from './stockmock.js';
import { etDate, kstDate, kstMdHm, usDaySessions } from './stockcore.js';
import { aiCfg, aiCheck, aiReconcile, SOFT_TXT, AI_BY, AI_BLOCK_KO, AI_DEF, diffText } from './stockinspect.js';

export const LIVE_KEY = 'stockLive';
export const SYM_W = Object.freeze({ VOO: 'vault', SPXL: 'core', TQQQ: 'core', NVDL: 'swing', TSLL: 'swing' });
const FINAL = new Set(['FILLED', 'CANCELED', 'REJECTED', 'REPLACED']);
export const LIVE_FEE_PAD = 0.003; // 🔒 검토: 금액 매수 때 수수료 자리 (살 수 있는 달러의 0.3%)
// 🔴 v228.177 토스 실전 점검 고침 (대표님 선택 1: 🔴 20개 전부)
//  주문 전에 장부에 먼저 적음(SENDING) → 답을 못 받거나 페이지가 꺼져도 다음 실행에 토스에서 그 번호로 맞춤 · '확인 중'(CHECKING)은 거절 아님
//  1억원 넘을 주문은 9천만원 이하 조각으로 · 잠깐 안 맞음은 두 번 연속일 때만 🚨 (맞으면 바로 풀림) · 자투리 0.0001주 이하는 토스 값으로
export const LIVE_X = Object.freeze({ chunkKRW: 9e7, deadH: 6, deadMaxH: 30, adoptFreshMs: 6 * 3600e3, divQDays: 20, taxFree: 2.5e6, taxRate: 0.22, fxEst: 1450 });
const WAL_STRAT = Object.freeze({ vault: 'vault', core: 'core200', swing: 'swingSPXL' }); // stockmock 과 같은 값 (🔒 줄이기 뒤 같은 칸 매수)
const TOLQ = AI_DEF.tolQty;
const r2 = x => Math.round(x * 100) / 100, r6 = x => Math.round(x * 1e6) / 1e6, r8 = x => Math.round(x * 1e8) / 1e8;
const f2 = x => Math.floor(x * 100 + 1e-9) / 100, f6 = x => Math.floor(x * 1e6 + 1e-9) / 1e6;
const usd = x => `$${(Math.round((+x || 0) * 100) / 100).toLocaleString('en-US')}`;
const kOf = (w, s) => `${w}.${s}`, kSp = k => String(k).split('.');
const ymd = d => String(d || '').replace(/-/g, '').slice(2);

// ⚙ 설정 → 실전 값 (입금·자동 적립은 실전 칸 따로 · 모의 입금과 안 섞임)
export function liveCfg(c = {}) {
  c = c && typeof c === 'object' ? c : {};
  const b = v1Cfg({ ...c, stockDeps: c.stockLiveDeps, stockDcaUSD: c.stockLiveDcaUSD });
  const id = v => (typeof v === 'string' && /^[A-Za-z0-9:_-]{1,40}$/.test(v) ? v : '');
  return { ...b, on: c.stockLive === true, adopt: id(c.stockLiveAdopt), resume: id(c.stockAiResume), ai: aiCfg(c) };
}
// 켜는 길 (순수): 무엇이 남았나
export function liveGate({ on = false, check = null, st = null } = {}) {
  if (!check?.ok) return { ok: false, step: 1, why: '① 서버 토스 확인이 아직 ✅ 아님 (카드 \'토스 확인\')' };
  if (!on) return { ok: false, step: 2, why: '② 카드 \'실전 켜기\' 두 번' };
  if (!st || st.v !== 2 || !st.live) return { ok: false, step: 3, why: '③ 장부 맞추기 필요 (\'토스 잔고로 장부 맞추기\')' };
  return { ok: true, step: 4, why: '' };
}
// 토스 잔고 → 실전 장부 (종목은 자기 지갑 칸으로 · 달러는 30/50/20 으로 나눔 · 그날 판단으로 다시 계획)
//  🔴 v228.177 그때까지 적어 둔 입금(stockLiveDeps)은 이미 토스 잔고에 들어 있음 → depSeen 으로 '반영됨' 표시 (다음 실행에 두 번 안 더함)
export function liveAdopt(snap, base, now, cfg = liveCfg({})) {
  const st = v1Blank(now, cfg);
  st.mode = 'live'; st.lastD = base?.lastD || ''; st.px = structuredClone(base?.px || {}); st.dec = structuredClone(base?.dec || {});
  let basis = 0;
  for (const h of snap?.hold || []) {
    const w = SYM_W[h.sym]; if (!w || !(h.qty > 0)) continue;
    st.w[w][h.sym] = { cash: 0, qty: r8(h.qty), avgCost: r6(h.avg > 0 ? h.avg : h.last || 0), t0: now };
    basis += h.qty * (h.avg > 0 ? h.avg : h.last || 0);
    if (!(st.px[h.sym]?.c > 0) && h.last > 0) st.px[h.sym] = { d: st.lastD, c: h.last };
  }
  const cash = Math.max(0, +snap?.usd || 0), R = v1Ratios(cfg), parts = { vault: 0, core: 0, swing: 0 };
  const cut = []; for (const w of ['vault', 'core', 'swing']) for (const [s, x] of Object.entries(R[w])) if (x > 0) cut.push([w, s, cash * V1.split[w] * x]);
  let left = cash; cut.forEach(([w, s, a], i) => { const v = i === cut.length - 1 ? r6(left) : r6(a); left -= v; st.w[w][s].cash = r6(st.w[w][s].cash + v); parts[w] = r2(parts[w] + v); });
  st.deps = [{ id: 'live-start', usd: r2(basis + cash), at: now, src: 'live', d: etDate(now), parts }];
  st.depSeen = (cfg.deps || []).map(x => String(x.id)).filter(Boolean).slice(-200);
  st.live = { on: true, since: now, orders: {}, day: { d: '', n: 0, sum: 0 }, block: null, extra: 0, fxNeed: 0, fxD: '', sumD: '', resumeDone: cfg.resume || '', adoptDone: cfg.adopt || '', rep: [], check: null, okAt: now, mis: 0, fx: +snap?.fx > 0 ? +snap.fx : 0, divQ: [] };
  if (st.lastD) v1Replan(st, cfg, firstLiveDay(now), st.lastD);
  return st;
}
// 🔴 v228.177 '장부 맞추기' 요청이 방금 눌린 것인가 (a + 36진 시각 · 6시간 안) → 오래된 요청으로는 혼자 맞추지 않음 (장부를 잃었을 때 🚨 만)
export function adoptFresh(id, now) {
  const m = /^a([0-9a-z]{6,12})$/.exec(String(id || '')); if (!m) return !!id; // 시각 모양이 아닌 번호(예전·시험)는 그대로 받음
  const t = parseInt(m[1], 36); return Number.isFinite(t) && t <= now + 10 * 60e3 && now - t < LIVE_X.adoptFreshMs;
}
const ledQty = st => Object.fromEntries(V1.keys.map(([w, s]) => [s, +st.w[w][s].qty || 0]));
const ledCash = st => V1.keys.reduce((a, [w, s]) => a + (+st.w[w][s].cash || 0), 0);
const gid = o => o.grp || o.cid;
// 🔴 v228.177 한 계획(같은 pend)의 주문 조각이 모두 끝났을 때만 계획을 닫음 · 🔒 줄이기는 일부만 체결돼도 끝 (다음 판단이 지금 모습으로 새로 계산 · 더 팔지 않음) · 줄이기 뒤 같은 칸 매수는 모의처럼 남김
function grpEnd(st, o, status, q, now) {
  const p = st.pend?.[o.k], g = gid(o); if (!p || p.cid !== g) return;
  const all = Object.values(st.live?.orders || {}).filter(y => gid(y) === g && y !== o && y.cid !== o.cid);
  if (all.some(y => !y.final)) return;
  const res = [...all.map(y => ({ st: y.status, q: +y.fq || 0 })), { st: status, q: +q || 0 }];
  const done = res.every(x => x.st === 'FILLED'), got = res.some(x => x.q > 0);
  const [w, s] = kSp(o.k), b = st.w[w][s];
  delete p.cid;
  if (p.act === 'trim') {
    if (done || got) { if (p.buy && b.cash >= V1.minUSD) st.pend[o.k] = { act: 'buy', atD: p.atD, sigD: p.sigD, why: WAL_STRAT[w] }; else delete st.pend[o.k]; }
    else p.rej = etDate(now);
  } else if (done && ((p.act === 'sell' && !(b.qty > TOLQ)) || (p.act === 'buy' && b.cash < V1.minUSD))) delete st.pend[o.k];
  else if (!done) p.rej = etDate(now); // 오늘은 다시 안 냄 (다음 판단이 새로 계획)
}
// 토스 체결 → 장부 (실제 체결가·수량·수수료 · 🔒 줄이기 돈은 금고로만) · real: 실현손익 줄 (📒 연간 · 양도세 대비)
export function liveFill(st, o, x, now, rep = [], real = null) {
  const [w, s] = kSp(o.k), b = st.w?.[w]?.[s]; if (!b) return false;
  const q = +x.filledQty || 0, px = +x.avgPx || 0, gross = +x.filledUSD > 0 ? +x.filledUSD : q * px, fee = (+x.comm || 0) + (+x.tax || 0);
  if (q > 0 && gross > 0) {
    if (o.side === 'BUY') {
      const all = gross + fee, basis = b.avgCost * b.qty + all;
      // 🔧 v228.266 수수료가 주문 금액 위에 붙어 이 칸 현금보다 더 나갔으면 모자란 만큼 다른 칸 대기 현금에서 뺌 (예전: 0 에서 멈춰 장부가 토스보다 $1~2 많아짐 → '장부 ≠ 토스' 로 매도까지 멈춤)
      const over = r6(all - b.cash);
      b.qty = r8(b.qty + q); b.avgCost = r6(basis / b.qty); b.cash = r6(Math.max(0, b.cash - all)); if (over > 0) takeCash(st, over); if (!b.t0) b.t0 = now;
      st.trades.push({ id: `${o.k}:${o.d}:buy:live${o.grp ? `:${o.cid}` : ''}`, d: o.d, t: now, wal: w, sym: s, side: 'buy', why: o.why, px: r6(px), fillPx: r6(px), qty: r8(q), usd: r2(all), cost: r2(fee), live: true });
    } else {
      const got = r6(gross - fee), basis = b.avgCost * Math.min(q, b.qty), t0 = b.t0 || now;
      b.qty = r8(Math.max(0, b.qty - q));
      if (b.qty <= 1e-8 || (o.kind === 'sell' && x.status === 'FILLED' && b.qty <= TOLQ)) { b.qty = 0; b.avgCost = 0; b.t0 = 0; } // 🔴 v228.177 다 판 뒤 0.0001주 이하 자투리는 0 (토스 값은 장부 맞추기가 다시 봄)
      if (o.kind === 'trim') { st.w.vault.VOO.cash = r6(st.w.vault.VOO.cash + got); st.lock.n = (st.lock.n || 0) + 1; st.lock.usd = r2((st.lock.usd || 0) + got); st.lock.lastFill = { d: o.d, usd: r2(got) }; }
      else b.cash = r6(b.cash + got);
      const id = `${o.k}:${o.d}:${o.kind === 'trim' ? 'lock' : 'sell'}:live${o.grp ? `:${o.cid}` : ''}`;
      st.trades.push({ id, d: o.d, t: now, wal: w, sym: s, side: 'sell', why: o.kind === 'trim' ? 'lock' : o.why, px: r6(px), fillPx: r6(px), qty: r8(q), usd: r2(got), cost: r2(fee), netPct: basis > 0 ? Math.round((got - basis) / basis * 1e6) / 1e4 : null, pnl: r2(got - basis), entryT: t0, exitT: now, live: true });
      if (Array.isArray(real)) real.push({ id: `${id}:${o.cid}`, t: now, usd: r2(got - basis) });
    }
    if (st.trades.length > 200) st.trades.splice(0, st.trades.length - 200);
    rep.push(`${o.side === 'BUY' ? STK_BY.buy : STK_BY.sell}: ✅ 체결 ${s} ${o.side === 'BUY' ? '매수' : '매도'} ${+q.toFixed(6)}주 @ $${px.toFixed(2)} (${usd(gross)}${fee ? ` · 수수료 ${usd(fee)}` : ''})`);
  }
  o.fq = q;
  grpEnd(st, o, x.status, q, now);
  if (!(q > 0) && x.status !== 'FILLED') rep.push(`${o.side === 'BUY' ? STK_BY.buy : STK_BY.sell}: ❌ ${s} ${o.side === 'BUY' ? '매수' : '매도'} ${x.status === 'REJECTED' ? '토스 거절' : '안 됨 (취소·만료)'}`);
  else if (q > 0 && x.status !== 'FILLED' && o.side === 'SELL' && +o.qty > q) rep.push(`${STK_BY.sell}: ⚠ ${s} 일부만 체결 (${+q.toFixed(6)}/${o.qty}주 · 남은 것은 다음 판단에서 다시)`);
  return true;
}
const block = (st, code, why, now, urgent) => {
  if (st.live.block) return;
  st.live.block = { code, why: `${AI_BLOCK_KO[code] || '막힘'}${why && why !== AI_BLOCK_KO[code] ? ` — ${why}` : ''}`.slice(0, 160), at: now, d: etDate(now) };
  urgent.push(`🚨 ${AI_BY}: 주문 멈춤 — ${st.live.block.why}\n(까닭이 풀리면 카드 '다시 시작' · 또는 다음 미국 장 날 저절로 다시 확인)`);
};
// 계획 → 주문 목록 (순수 · 지금 가진 돈·수량 안에서) · 하루 체크 순서 그대로 · 같은 종목은 한 장에 주문 하나
//  🔴 v228.177 0.0001주 이하 자투리는 팔 것으로 안 봄 (🔒 VOO 매수도 안 막음)
export function liveOrders(st, today, { trimsOpen = false } = {}) {
  const P = s => +st.px?.[s]?.c || 0, out = [];
  const due = Object.entries(st.pend || {}).filter(([, p]) => p.atD <= today && !p.cid && p.rej !== today);
  for (const [k, p] of due) {
    const [w, s] = kSp(k), b = st.w[w][s];
    if (p.act === 'sell' && b.qty > TOLQ) out.push({ k, sym: s, side: 'SELL', kind: 'sell', qty: f6(b.qty), why: p.why, sigD: p.sigD, px: P(s), phase: 1 });
    if (p.act === 'trim' && b.qty > TOLQ && f6(b.qty * Math.min(1, +p.frac || 0)) > 0) out.push({ k, sym: s, side: 'SELL', kind: 'trim', qty: f6(b.qty * Math.min(1, +p.frac || 0)), why: 'lock', sigD: p.sigD, px: P(s), phase: 1 });
  }
  const sellsLeft = out.length > 0 || trimsOpen || Object.entries(st.pend || {}).some(([k, p]) => p.act === 'trim' && st.w[kSp(k)[0]][kSp(k)[1]].qty > TOLQ);
  for (const [k, p] of due) {
    const [w, s] = kSp(k), b = st.w[w][s];
    if (p.act !== 'buy' || !(b.cash >= V1.minUSD)) continue;
    if (p.lock && sellsLeft) continue; // 🔒 VOO 매수는 줄이기 매도가 체결된 뒤 (같은 장 · 안 되면 다음 장)
    out.push({ k, sym: s, side: 'BUY', kind: p.lock ? 'lockbuy' : 'buy', usd: f2(b.cash), why: p.why, sigD: p.sigD, px: P(s), phase: p.lock ? 3 : 2 });
  }
  return out.filter(o => (o.side === 'BUY' ? o.usd >= V1.minUSD : o.qty > 0)).map(o => ({ ...o, cid: `pt-${ymd(today)}-${o.sym}-${o.kind === 'trim' ? 'T' : o.kind === 'lockbuy' ? 'L' : o.side[0]}` }));
}
// 🔴 v228.177 원화 1억원 막기에 걸릴 주문은 9천만원 이하 조각으로 (환율 모르면 1,600원으로 셈 · 서버도 같음) · 조각마다 번호 다름 · grp = 원래 번호
export function liveSplit(list, krwPerUsd) {
  const K = Math.max(+krwPerUsd > 0 ? +krwPerUsd : 0, AI_DEF.krwFallback), out = [];
  for (const o of list) {
    const notional = o.side === 'BUY' ? +o.usd : +o.qty * (+o.px || 0), n = Math.ceil(notional * K / LIVE_X.chunkKRW);
    if (!(n > 1) || !(notional > 0)) { out.push(o); continue; }
    let left = o.side === 'BUY' ? +o.usd : +o.qty;
    for (let i = 0; i < n; i++) {
      const last = i === n - 1, a = last ? (o.side === 'BUY' ? r2(left) : r6(left)) : (o.side === 'BUY' ? f2(+o.usd / n) : f6(+o.qty / n));
      left -= a;
      out.push({ ...o, ...(o.side === 'BUY' ? { usd: a } : { qty: a }), cid: `${o.cid}${i + 1}`, grp: o.cid, part: `${i + 1}/${n}` });
    }
  }
  return out;
}
// 🔴 v228.177 늘어난 작은 달러: 토스 거래내역(읽기만)으로 배당/입금 구분 → 'div' | 'dep' | '?'
export function divCls(list, usdAmt, now) {
  const near = (a, b) => Math.abs((+a || 0) - b) <= Math.max(0.05, b * 0.01);
  const rows = (Array.isArray(list) ? list : []).filter(x => x && x.cur === 'USD' && !x.cancel && (!x.at || now - x.at < 7 * 864e5));
  if (rows.some(x => (x.type === 'DEPOSIT' || x.type === 'EXCHANGE_IN') && (near(x.amt, usdAmt) || near(x.net, usdAmt)))) return 'dep';
  const dv = rows.filter(x => x.type === 'DIVIDEND');
  if (dv.some(x => near(x.net, usdAmt) || near(x.amt, usdAmt)) || (dv.length && near(dv.reduce((a, x) => a + (+x.net || +x.amt || 0), 0), usdAmt))) return 'div';
  return '?';
}
// 🔴 v228.177 📒 연간 실현손익 (장부 맞추기로 안 지워지는 따로 칸 · 원화는 체결 때 환율로 어림 · 양도세 250만원 공제 · 22%)
export function taxAdd(tax, items = [], fx = 0) {
  const T = tax && typeof tax === 'object' && tax.years && typeof tax.years === 'object' ? structuredClone(tax) : { v: 1, years: {}, ids: [] };
  T.ids = Array.isArray(T.ids) ? T.ids : [];
  const k = +fx > 0 ? +fx : LIVE_X.fxEst;
  for (const x of items) {
    if (!x || !x.id || T.ids.includes(x.id) || !Number.isFinite(+x.usd)) continue;
    const y = new Date(+x.t + 9 * 3600e3).getUTCFullYear(), Y = T.years[y] || (T.years[y] = { usd: 0, krw: 0, n: 0 });
    Y.usd = r2(Y.usd + +x.usd); Y.krw = Math.round(Y.krw + +x.usd * k); Y.n++; if (!(+fx > 0)) Y.est = true;
    T.ids.push(x.id);
  }
  if (T.ids.length > 600) T.ids.splice(0, T.ids.length - 600);
  return T;
}
export function taxLine(tax, now) {
  const y = new Date(now + 9 * 3600e3).getUTCFullYear(), Y = tax?.years?.[y];
  if (!Y) return `📒 ${y} 실현손익: 아직 없음 (양도세: 1년 이익 250만원 넘는 부분 22%)`;
  const over = Math.max(0, Y.krw - LIVE_X.taxFree), krw = v => `${v < 0 ? '−' : '+'}₩${Math.abs(Math.round(v)).toLocaleString('en-US')}`;
  return `📒 ${y} 실현손익 ≈ ${krw(Y.krw)} (${Y.usd >= 0 ? '+' : '−'}${usd(Math.abs(Y.usd))} · ${Y.n}건) · 공제 250만원${over > 0 ? ` 넘음 → 양도세 ≈ ₩${Math.round(over * LIVE_X.taxRate).toLocaleString('en-US')} (22% · 다음 해 5월 신고)` : ` 안 (남은 ₩${Math.round(LIVE_X.taxFree - Y.krw).toLocaleString('en-US')})`} · 원화는 어림`;
}
// 🔴 v228.177 같은 알림은 하루(한국 날짜) 한 번 · 줄인 수는 요약에 → { send, seen, skip }
export function msgGate(seen, lines, kd) {
  const S = seen && seen.d === kd && seen.m && typeof seen.m === 'object' ? { d: kd, m: { ...seen.m }, skip: +seen.skip || 0 } : { d: kd, m: {}, skip: 0 };
  const send = [];
  for (const l of lines) { const k = String(l).slice(0, 140); if (S.m[k]) { S.m[k]++; S.skip++; } else { S.m[k] = 1; send.push(l); } }
  const ks = Object.keys(S.m); if (ks.length > 300) for (const k of ks.slice(0, ks.length - 300)) delete S.m[k];
  return { send, seen: S, skip: S.skip };
}
// 🔴 v228.177 실전 건강: 마지막 토스 확인 성공이 오래됐나 (장 날 6시간 · 아무 날 30시간) → 글 | ''
export function liveSick(L, now) {
  if (!L) return '';
  const last = Math.max(+L.okAt || 0, +L.since || 0); if (!last) return '';
  const h = (now - last) / 3600e3, td = !!usDaySessions(etDate(now));
  return (td && h > LIVE_X.deadH) || h > LIVE_X.deadMaxH ? `토스 확인 ${Math.floor(h)}시간째 못 함 (마지막 성공 KST ${kstMdHm(last)}) · 주문·손절이 안 나가요` : '';
}
// 남의 칸에서 달러 빼기 (금고 먼저) · 배당으로 잘못 넣은 돈 되돌리기
function takeCash(st, amt) {
  let left = amt;
  for (const [w, s] of [['vault', 'VOO'], ...V1.keys.filter(([w]) => w !== 'vault')]) { if (!(left > 0)) break; const b = st.w[w][s], a = Math.min(b.cash, left); b.cash = r6(b.cash - a); left = r6(left - a); }
  return r2(amt - left);
}

// 🏃 한 번 실행 (서버 앱 페이지만 · toss(op, arg) = runner) → { st, rep(사후 보고 줄), urgent(긴급), notes, real(실현손익 줄), fx }
//  save(st): 🔴 v228.177 주문 보내기 직전에 장부를 먼저 저장 (주문 '보냄' 기록 · 페이지가 꺼져도 다음 실행이 토스에서 맞춤)
export async function liveRun({ st, barsBy = null, now, cfg = {}, toss, save = null }) {
  const C = liveCfg(cfg), rep = [], urgent = [], notes = [], real = [];
  if (!st?.live || typeof toss !== 'function') return { st, rep, urgent, notes, real, fx: 0 };
  const dep0 = new Set((st.deps || []).map(x => x.id));
  // 🔧 v228.266 예전에 장부로 다시 들어온 0.0001주 이하 자투리 정리 (그 칸에 안 끝난 주문이 없을 때만)
  for (const [w, s] of V1.keys) { const b = st.w[w][s]; if (b.qty > 0 && b.qty <= TOLQ && !Object.values(st.live.orders || {}).some(o => !o.final && o.k === `${w}.${s}`)) { b.qty = 0; b.avgCost = 0; b.t0 = 0; } }
  // ① 판단·계획 (모의와 같은 코드 · 체결은 안 함)
  if (barsBy?.SPXL?.length) {
    const r = v1Step(st, barsBy, now, { cfg: C, exec: 'live' }); st = r.st;
    for (const e of r.ev) if (e.kind === 'plan') notes.push(planText(e)); else if (e.kind === 'halt') notes.push(e.msg);
  }
  const L = st.live, d = etDate(now);
  if (L.day.d !== d) { L.day = { d, n: 0, sum: 0 }; if (L.block) L.block.retry = true; }
  // 🔴 v228.177 '배당'으로 넣었던 돈이 나중에 기록한 입금이었으면 되돌림 (두 번 안 셈)
  L.divQ = (Array.isArray(L.divQ) ? L.divQ : []).filter(q => now - q.at < LIVE_X.divQDays * 864e5);
  for (const x of (st.deps || []).filter(x => !dep0.has(x.id) && x.src !== 'live')) {
    const i = L.divQ.findIndex(q => Math.abs(q.usd - x.usd) <= Math.max(1, x.usd * 0.01) && Math.abs(q.at - x.at) <= 15 * 864e5);
    if (i < 0) continue;
    const q = L.divQ.splice(i, 1)[0], got = takeCash(st, q.usd);
    notes.push(`${AI_BY}: 💵 ${usd(got)} 는 배당이 아니라 입금이었어요 → '배당'으로 넣은 것을 되돌림 (두 번 안 셈)`);
  }
  // ② 낸 주문 확인 → 체결을 장부에 · 🔴 v228.177 '보냄'(SENDING)·'확인 중'(CHECKING)은 토스에서 그 번호로 찾음 · 토스에 없으면 닫고 다시 낼 수 있음
  let open = 0; const noneSym = new Set(); // 검토: 방금 '토스에 없음' 으로 닫은 종목 (아래에서 토스에 모르는 열린 주문이 있으면 다시 내지 않음)
  for (const o of Object.values(L.orders || {})) {
    if (o.final) continue;
    let x = null; try { x = await toss('get', { cid: o.cid }); } catch (e) { x = { ok: false, why: String(e?.message || e).slice(0, 60) }; }
    if (!x?.ok) {
      const none = x?.none === true || x?.code === 'none' || /이 앱 주문 아님/.test(String(x?.why || ''));
      if (none && (o.status === 'SENDING' || o.status === 'CHECKING')) { // 토스에 안 들어감 → 기록 지움 (같은 번호로 다시 낼 수 있음)
        noneSym.add(o.sym); delete L.orders[o.cid]; if (o.d === L.day.d) { L.day.n = Math.max(0, L.day.n - 1); L.day.sum = r2(Math.max(0, L.day.sum - (+o.notional || 0))); }
        o.final = true; o.status = 'NONE';
        const rest = Object.values(L.orders).filter(y => gid(y) === gid(o)), p = st.pend?.[o.k];
        if (!rest.length) { if (p?.cid === gid(o)) delete p.cid; } else if (rest.every(y => y.final)) grpEnd(st, rest[0], rest[0].status, rest[0].fq, now);
        notes.push(`${AI_BY}: ${o.sym} 주문은 토스에 안 들어갔어요 (확인함) → 다시 계획대로`); continue;
      }
      // 🔒 검토: runner 가 이 주문을 모름 (토스 주문 기록 파일 잃음) · 36시간 넘으면 '모름' 으로 닫음 → 수량은 아래 장부 맞추기가 토스 실제로 확인 (설명 안 되면 막기)
      if (none && now - o.at > 36 * 3600e3) { o.final = true; o.status = 'UNKNOWN'; grpEnd(st, o, 'UNKNOWN', 0, now); notes.push(`${AI_BY}: ${o.sym} 주문 결과를 runner 가 몰라 닫음 → 토스 잔고로 확인`); continue; }
      if (x?.checking || x?.code === 'checking') o.status = 'CHECKING';
      open++; continue;
    }
    o.status = x.status;
    if (FINAL.has(x.status)) { liveFill(st, o, x, now, rep, real); o.final = true; } else open++;
  }
  for (const [k, o] of Object.entries(L.orders)) if (o.final && now - o.at > 7 * 864e5) delete L.orders[k];
  // ③ 장부 ↔ 토스 잔고 (주문 전마다)
  const snap = await toss('snap');
  if (!snap?.ok) { const w = String(snap?.why || '').slice(0, 60); if (L.snapErr !== `${d}:${w}`) { L.snapErr = `${d}:${w}`; notes.push(`토스 조회 못 함: ${w}`); } L.snapErrAt = now; return { st, rep, urgent, notes, real, fx: +L.fx || 0 }; } // 🔒 검토: 같은 오류는 하루 한 번만 알림
  L.snapErr = ''; L.okAt = now; if (+snap.fx > 0) L.fx = +snap.fx;
  const live1 = Object.values(L.orders).filter(o => !o.final);
  const realQty = Object.fromEntries((snap.hold || []).map(h => [h.sym, h.qty])), busy = open > 0 || live1.length > 0 || (snap.open || []).some(o => o.own);
  const skip = new Set([...(snap.open || []).map(o => o.sym), ...live1.map(o => o.sym)]); // 체결 기다리는·확인 중인 종목은 수량 안 봄
  const depRecent = (st.deps || []).filter(x => x.src !== 'live' && now - x.at < 14 * 864e5).reduce((a, x) => a + (+x.usd || 0), 0);
  const total = v1Value(st).tot;
  const pxEv = Object.fromEntries((snap.hold || []).map(h => [h.sym, { prev: +st.px?.[h.sym]?.c || 0, last: +h.last || 0 }]));
  st.splitQ = Object.fromEntries(Object.entries(st.splitQ || {}).filter(([, q]) => now - (+q.at || 0) < 10 * 864e5));
  const hint = Object.fromEntries(Object.entries(st.splitQ).map(([s, q]) => [s, q.r]));
  const rec = aiReconcile({ qty: ledQty(st), cash: ledCash(st) }, { qty: realQty, cash: snap.usd, krwUsd: snap.krw > 0 && snap.fx > 0 ? snap.krw / snap.fx : 0 }, { skip, busy, total, depRecent, px: pxEv, splitHint: hint });
  let extra = r2(rec.extra || 0);
  for (const a of rec.adopt) {
    if (a.kind === 'split') {
      const w = SYM_W[a.sym], b = st.w[w][a.sym]; b.qty = r8(a.to); b.avgCost = r6(b.avgCost / a.r);
      if (a.hint) delete st.splitQ[a.sym]; // 일봉이 먼저 보인 분할 → 값·비교 칸은 이미 맞음
      else {
        if (st.px?.[a.sym]?.c > 0) st.px[a.sym].c = r6(st.px[a.sym].c / a.r); // 🔒 검토: 장부가 아는 지난 종가도 분할 뒤 값으로 → v1Step 의 일봉 분할 맞춤이 한 번 더 곱하지 않게
        if (st.bh?.[a.sym]?.qty > 0) st.bh[a.sym].qty = r8(st.bh[a.sym].qty * a.r);
      }
      notes.push(`${AI_BY}: ✂ ${a.sym} 분할 ${a.r >= 1 ? `${a.r}:1` : `1:${Math.round(1 / a.r)}`} → 장부 수량·평단 맞춤 (토스 기준)`); }
    else if (a.kind === 'round') { const w = SYM_W[a.sym], b = st.w[w][a.sym]; b.qty = r8(Math.max(0, a.to)); if (!(b.qty > TOLQ)) { /* 🔧 v228.266 다 판 뒤 토스에 남은 0.0001주 이하 자투리를 다시 장부에 안 넣음 ('내일 전량 매도' 가 날마다 반복되던 것) */ b.qty = 0; b.avgCost = 0; b.t0 = 0; } }
    else if (a.kind === 'cashround') st.w.vault.VOO.cash = r6(Math.max(0, st.w.vault.VOO.cash + a.usd));
    else if (a.kind === 'div') {
      // 🔴 v228.177 작은 달러 늘어남: 토스 거래내역으로 배당인지 입금인지 (1시간 기억) · 입금이면 장부에 안 넣고 '이번 달 적립' 기록을 기다림
      let cls = L.divCls && Math.abs(L.divCls.usd - a.usd) < 0.01 && now - L.divCls.at < 3600e3 ? L.divCls.cls : '';
      if (!cls) { let tx = null; try { tx = await toss('tx', { from: kstDate(now - 7 * 864e5), to: kstDate(now + 864e5) }); } catch { tx = null; } cls = tx?.ok ? divCls(tx.list, a.usd, now) : '?'; L.divCls = { usd: a.usd, cls, at: now }; }
      if (cls === 'dep') { extra = r2(extra + a.usd); continue; }
      st.w.vault.VOO.cash = r6(st.w.vault.VOO.cash + a.usd); delete L.divCls;
      if (cls === '?') L.divQ.push({ usd: a.usd, at: now });
      notes.push(`${AI_BY}: 💵 배당·이자 ${usd(a.usd)} → 금고 VOO 대기 현금 (장부에 넣음${cls === '?' ? ' · 토스 거래내역으로 확인 못 함 → 나중에 같은 금액을 입금으로 기록하면 되돌림' : ''})`);
    }
  }
  L.extra = extra; L.fxNeed = r2(rec.fxNeed || 0);
  if (L.fxNeed > 0 && L.fxNoteD !== d) { L.fxNoteD = d; notes.push(`💱 환전 필요: ${usd(L.fxNeed)} (장부엔 입금됨 · 토스 달러가 그만큼 적음 → 토스 앱에서 원화를 달러로) · 막지 않음 · 하루 한 번 알림`); }
  if (L.extra > 0 && L.extraD !== d) { L.extraD = d; notes.push(`💵 토스 달러가 장부보다 ${usd(L.extra)} 많아요 → 입금이면 카드 '이번 달 적립' 으로 기록해 주세요`); }
  // 🔴 v228.177 안 맞음은 두 번 연속일 때만 🚨 (체결 직후 토스 반영 늦음 · 분할 늦음) · 한 번이면 이번엔 주문만 쉼 · 맞으면 바로 풀림
  if (!rec.ok) {
    L.mis = (+L.mis || 0) + 1;
    if (L.mis >= 2) block(st, 'reconcile', diffText(rec.diffs), now, urgent);
    else notes.push(`${AI_BY}: 장부 ≠ 토스 (${diffText(rec.diffs)}) → 이번엔 주문 쉼 · 다음 확인 때 다시 봄 (두 번 연속이면 🚨)`);
  } else L.mis = 0;
  // 다시 시작 (대표님 단추 · 또는 다음 장 날 저절로 · 잔고 불일치는 다시 맞으면 바로) — 까닭이 풀렸을 때만
  const wantResume = C.resume && C.resume !== L.resumeDone;
  if (wantResume) L.resumeDone = C.resume;
  if (L.block && (wantResume || L.block.retry || (L.block.code === 'reconcile' && rec.ok))) {
    const n = Math.max(L.day.n, +snap.n || 0);
    if (rec.ok && n < C.ai.maxN) { notes.push(`${AI_BY}: ▶ 주문 다시 시작 (${wantResume ? '대표님' : L.block.code === 'reconcile' && !L.block.retry ? '장부 = 토스 다시 맞음' : '새 장 날 · 까닭 없음'})`); L.block = null; }
    else { L.block.retry = false; if (wantResume) notes.push(`${AI_BY}: 다시 시작 못 함 — 까닭이 아직 있음 (${L.block.why})`); }
  }
  // 🔴 v228.177 다 판 계획인데 자투리만 남음 → 계획 닫기 (🔒 줄이기 뒤 같은 칸 매수는 남김)
  for (const [k, p] of Object.entries(st.pend || {})) {
    const [w, s] = kSp(k), b = st.w[w][s];
    if (p.cid || !(p.act === 'sell' || p.act === 'trim') || b.qty > TOLQ || skip.has(s)) continue;
    if (p.act === 'trim' && p.buy && b.cash >= V1.minUSD) st.pend[k] = { act: 'buy', atD: p.atD, sigD: p.sigD, why: WAL_STRAT[w] }; else delete st.pend[k];
  }
  // ④ 주문 (막힘 없고 · 장부 = 토스 · 접수 시간 · 가장 새 종가로 계획했을 때만)
  const mk = snap.mkt || {};
  const sess = usDaySessions(d), fresh = lastDecided(now) === st.lastD;
  const inWin = mk.ok && sess && now >= sess.open + LIVE_T.afterOpenMin * 60e3 && now < sess.close - LIVE_T.cutoffMin * 60e3;
  if (!L.block && rec.ok && inWin && fresh) {
    const trimsOpen = live1.some(o => o.kind === 'trim');
    const list = liveOrders(st, d, { trimsOpen });
    let bp = +snap.usd || 0, short = 0;
    const go0 = [];
    for (const o of list) {
      if (L.orders[o.cid] || Object.values(L.orders).some(y => y.grp === o.cid)) continue; // 같은 장 같은 종목 두 번 없음
      if (noneSym.has(o.sym) && (snap.openOk === false || (snap.open || []).some(x => x.sym === o.sym && !x.own))) { notes.push(`${AI_BY}: ${o.sym} 토스에 이 앱이 모르는 열린 주문이 있어 다시 내지 않음 (서버 주문 기록 잃음? · 토스 앱에서 확인) · 다음 확인 때 다시 봄`); continue; } // 검토: 주문 기록 파일을 잃은 뒤 같은 주문이 두 번 나가지 않게
      // 🔒 검토: 수수료가 금액 위에 붙어도 '살 수 있는 달러 부족' 거절이 안 나게 0.3% 남김 (계획과 2% 안이면 줄여서 냄 · 그보다 모자라면 미룸)
      if (o.side === 'BUY' && o.usd * (1 + LIVE_FEE_PAD) > bp) { const cap = f2(bp / (1 + LIVE_FEE_PAD)); if (cap >= V1.minUSD && cap >= o.usd * 0.98) o.usd = cap; }
      if (o.side === 'BUY' && o.usd > bp + 0.01) { short += o.usd - bp; continue; } // 💱 달러 모자람 → 미룸 (막지 않음)
      if (o.side === 'BUY') bp -= o.usd * (1 + LIVE_FEE_PAD);
      go0.push(o);
    }
    if (short > 0 && L.fxD !== d) { L.fxD = d; notes.push(`💱 환전 필요: ${usd(short)} 부족 (토스 앱에서 환전) · 다음 확인 때 다시 해요`); }
    const go = liveSplit(go0, snap.fx);
    if (go.length) {
      await toss('plan', { sigD: st.lastD, items: go.map(o => ({ cid: o.cid, sym: o.sym, side: o.side, ...(o.side === 'BUY' ? { usd: o.usd } : { qty: o.qty }), px: o.px })) });
      let bp2 = +snap.usd || 0;
      const sold = {}, sellQ = {};
      for (const o of go) {
        let sellable = Infinity;
        if (o.side === 'SELL') {
          if (!(o.sym in sellQ)) { const r = await toss('sellable', { sym: o.sym }); sellQ[o.sym] = r?.ok ? +r.qty : NaN; }
          sellable = sellQ[o.sym] - (sold[o.sym] || 0);
          if (!(sellable >= 0)) { notes.push(`${STK_BY.sell}: ${o.sym} 팔 수 있는 수량을 못 읽음 → 다음 확인 때`); continue; }
          if (o.qty > sellable && o.qty - sellable <= 1e-4) o.qty = f6(sellable); // 소수점 끝자리 반올림만 맞춤
          if (!(o.qty > 0)) continue;
        }
        const chk = aiCheck({ ...o, rule: true, planUsd: o.usd, planQty: o.qty }, { total, bp: bp2, sellable, n: Math.max(L.day.n, +snap.n || 0), daySum: L.day.sum, krwPerUsd: snap.fx, L: C.ai });
        if (!chk.ok) { block(st, chk.code, chk.why, now, urgent); break; }
        // 🔴 v228.177 보내기 전에 장부에 먼저 적고 저장 (답을 못 받아도 다음 실행이 토스에서 이 번호로 찾음)
        L.orders[o.cid] = { cid: o.cid, ...(o.grp ? { grp: o.grp, part: o.part } : {}), k: o.k, sym: o.sym, side: o.side, kind: o.kind, why: o.why, d, sigD: o.sigD, usd: o.usd ?? null, qty: o.qty ?? null, at: now, status: 'SENDING', soft: chk.soft, notional: chk.notional };
        if (st.pend[o.k]) st.pend[o.k].cid = gid(o);
        L.day.n++; L.day.sum = r2(L.day.sum + chk.notional);
        if (typeof save === 'function') { try { await save(st); } catch { /* 저장 못 해도 서버가 먼저 적음 */ } }
        const r = await toss('order', { cid: o.cid, sym: o.sym, side: o.side, ...(o.side === 'BUY' ? { usd: o.usd } : { qty: o.qty }) });
        const who = o.side === 'BUY' ? STK_BY.buy : STK_BY.sell, what = `${o.sym} ${o.side === 'BUY' ? `매수 ${usd(o.usd)}` : `매도 ${o.qty}주`}${o.part ? ` (조각 ${o.part} · 1억원 넘지 않게)` : ''}`;
        const OR = L.orders[o.cid];
        const undo = () => { L.day.n = Math.max(0, L.day.n - 1); L.day.sum = r2(Math.max(0, L.day.sum - chk.notional)); };
        if (r?.ok) {
          OR.status = 'SUBMITTED'; if (o.side === 'BUY') bp2 -= o.usd; else sold[o.sym] = (sold[o.sym] || 0) + o.qty;
          rep.push(`${who}: 📤 주문 ${what} (시장가)${chk.soft.length ? ` · ${SOFT_TXT}` : ''}`);
        } else if (r?.checking || r?.code === 'checking' || (r && !r.code && !r.hard && !r.rejected)) { // 애매함 (시간 초과 뒤 401 · 답 모양 이상) → 거절 아님 · 다음 실행에 토스에서 찾음
          OR.status = 'CHECKING'; if (o.side === 'BUY') bp2 -= o.usd; else sold[o.sym] = (sold[o.sym] || 0) + o.qty;
          notes.push(`${who}: ${what} 결과 확인 중 (${String(r?.why || '').slice(0, 50)}) · 다음 확인 때 토스에서 찾아 맞춤`);
        } else if (r?.hard) { delete L.orders[o.cid]; if (st.pend[o.k] && !Object.values(L.orders).some(y => y.grp && y.grp === o.grp)) delete st.pend[o.k].cid; undo(); block(st, r.code in AI_BLOCK_KO ? r.code : 'runner', r.why, now, urgent); break; }
        else if (r?.rejected) { OR.final = true; OR.status = 'REJECTED'; undo(); grpEnd(st, OR, 'REJECTED', 0, now); if (st.pend[o.k]) st.pend[o.k].rej = d; rep.push(`${who}: ❌ ${what} 토스 거절 (${String(r.why || '').slice(0, 50)})`); }
        else { delete L.orders[o.cid]; if (st.pend[o.k] && !Object.values(L.orders).some(y => y.grp && y.grp === o.grp)) delete st.pend[o.k].cid; undo(); notes.push(`${who}: ${what} 지금 못 냄 (${String(r?.why || '').slice(0, 50)}) · 다음 확인 때 같은 번호로`); }
      }
    }
  }
  L.last = { at: now, mkt: mk.why || (mk.ok ? '장 중' : ''), open, inWin: !!inWin, fresh };
  for (const x of real) x.fx = +L.fx || 0;
  return { st, rep, urgent, notes, real, fx: +L.fx || 0 };
}
// 실전 '끄기': 이 앱이 낸 열린 주문만 취소 → 바로 모의로
//  🔒 검토: 취소가 실패하면 (토스·runner 오류) 'cancelPend' 로 남겨 다음 확인 때 다시 · 실패를 알림에 그대로 (예전: 실패해도 '0건 취소' 로 조용히 끝남)
//  🔴 v228.177 runner 가 실패 수·남은 열린 주문·확인 중 주문을 셈 → 하나라도 있으면 성공 아님
export async function liveOff(st, toss, now = Date.now()) {
  let n = 0, ok = false, why = '', fail = 0, left = 0, wait = 0, unk = 0;
  try {
    const r = await toss('cancelOwn', {});
    fail = +r?.fail || 0; left = +r?.left || 0; wait = +r?.wait || 0; unk = +r?.unk || 0; n = +r?.n || 0;
    ok = r?.ok === true && !fail && !left && !unk;
    why = ok ? '' : String(r?.why || (fail ? `취소 실패 ${fail}건` : left ? `열린 주문 ${left}건 남음` : unk ? `확인 중 주문 ${unk}건` : '취소 못 함')).slice(0, 60);
  } catch (e) { why = String(e?.message || e).slice(0, 60); }
  if (st?.live) { st.live.on = false; st.live.offAt = now; st.live.cancelPend = !ok; for (const p of Object.values(st.pend || {})) delete p.cid; }
  return { st, n, ok, why, fail, left, wait, unk };
}
// 카드 줄 (실전) · now: 🔴 v228.177 실전 건강 (마지막 토스 확인 성공)
export function liveLines(st, { check = null, cfg = {}, now = Date.now(), tax = null } = {}) {
  const C = liveCfg(cfg), L = st?.live || {}, out = [];
  out.push(`모드: ${C.on && L.on ? '🔴 실전' : '🟢 모의'} · 토스 확인 ${check?.ok ? '✅' : check ? `✗ ${String(check.why || '').slice(0, 40)}` : '—'}${check?.acct?.mask ? ` (${check.acct.mask})` : ''}`);
  const sick = L.on ? (liveSick(L, now) || (check && !check.ok ? `토스 확인 안 됨 · 주문·손절 못 냄` : '')) : ''; // 검토: 토스 확인 ✗ 이면 '정상 작동 ✅' 아님
  out.push(L.block ? `🚨 ${AI_BY}: 주문 멈춤 — ${L.block.why}` : sick ? `⚠ ${AI_BY}: ${sick}` : `${AI_BY}: 정상 작동 ✅`);
  if (L.extra > 0) out.push(`💵 토스 달러가 장부보다 ${usd(L.extra)} 많아요 (입금이면 '이번 달 적립' 으로 기록 · 배당·판 돈은 입금 아님)`);
  if (L.fxNeed > 0) out.push(`💱 환전 필요: ${usd(L.fxNeed)} (토스 앱에서 환전 · 막지 않음)`);
  if (L.mis > 0 && !L.block) out.push(`ⓘ 장부 ≠ 토스 한 번 (다음 확인 때 다시 · 두 번 연속이면 🚨)`);
  const os = Object.values(L.orders || {}).sort((a, b) => b.at - a.at).slice(0, 5);
  const ST = { SENDING: '보냄(확인 중)', CHECKING: '확인 중' };
  for (const o of os) out.push(`${o.side === 'BUY' ? STK_BY.buy : STK_BY.sell} ${kstMdHm(o.at)} ${o.sym} ${o.side === 'BUY' ? `매수 ${usd(o.usd)}` : `매도 ${o.qty}주`} · ${ST[o.status] || o.status || '—'}`);
  if (L.last) out.push(`마지막 확인 KST ${kstMdHm(L.last.at)} · ${L.last.mkt || '—'}${L.okAt ? ` · 토스 성공 KST ${kstMdHm(L.okAt)}` : ''}`);
  if (tax) out.push(taxLine(tax, now));
  return out;
}
export const liveProjPct = st => v1Proj(st).levPct;
