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
import { etDate, kstMdHm, usDaySessions } from './stockcore.js';
import { aiCfg, aiCheck, aiReconcile, SOFT_TXT, AI_BY, AI_BLOCK_KO, diffText } from './stockinspect.js';

export const LIVE_KEY = 'stockLive';
export const SYM_W = Object.freeze({ VOO: 'vault', SPXL: 'core', TQQQ: 'core', NVDL: 'swing', TSLL: 'swing' });
const FINAL = new Set(['FILLED', 'CANCELED', 'REJECTED', 'REPLACED']);
export const LIVE_FEE_PAD = 0.003; // 🔒 검토: 금액 매수 때 수수료 자리 (살 수 있는 달러의 0.3%)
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
  st.live = { on: true, since: now, orders: {}, day: { d: '', n: 0, sum: 0 }, block: null, extra: 0, fxNeed: 0, fxD: '', sumD: '', resumeDone: cfg.resume || '', adoptDone: cfg.adopt || '', rep: [], check: null };
  if (st.lastD) v1Replan(st, cfg, firstLiveDay(now), st.lastD);
  return st;
}
const ledQty = st => Object.fromEntries(V1.keys.map(([w, s]) => [s, +st.w[w][s].qty || 0]));
const ledCash = st => V1.keys.reduce((a, [w, s]) => a + (+st.w[w][s].cash || 0), 0);
// 토스 체결 → 장부 (실제 체결가·수량·수수료 · 🔒 줄이기 돈은 금고로만)
export function liveFill(st, o, x, now, rep = []) {
  const [w, s] = kSp(o.k), b = st.w?.[w]?.[s]; if (!b) return false;
  const q = +x.filledQty || 0, px = +x.avgPx || 0, gross = +x.filledUSD > 0 ? +x.filledUSD : q * px, fee = (+x.comm || 0) + (+x.tax || 0);
  if (q > 0 && gross > 0) {
    if (o.side === 'BUY') {
      const all = gross + fee, basis = b.avgCost * b.qty + all;
      b.qty = r8(b.qty + q); b.avgCost = r6(basis / b.qty); b.cash = r6(Math.max(0, b.cash - all)); if (!b.t0) b.t0 = now;
      st.trades.push({ id: `${o.k}:${o.d}:buy:live`, d: o.d, t: now, wal: w, sym: s, side: 'buy', why: o.why, px: r6(px), fillPx: r6(px), qty: r8(q), usd: r2(all), cost: r2(fee), live: true });
    } else {
      const got = r6(gross - fee), basis = b.avgCost * Math.min(q, b.qty), t0 = b.t0 || now;
      b.qty = r8(Math.max(0, b.qty - q)); if (b.qty <= 1e-8) { b.qty = 0; b.avgCost = 0; b.t0 = 0; }
      if (o.kind === 'trim') { st.w.vault.VOO.cash = r6(st.w.vault.VOO.cash + got); st.lock.n = (st.lock.n || 0) + 1; st.lock.usd = r2((st.lock.usd || 0) + got); st.lock.lastFill = { d: o.d, usd: r2(got) }; }
      else b.cash = r6(b.cash + got);
      st.trades.push({ id: `${o.k}:${o.d}:${o.kind === 'trim' ? 'lock' : 'sell'}:live`, d: o.d, t: now, wal: w, sym: s, side: 'sell', why: o.kind === 'trim' ? 'lock' : o.why, px: r6(px), fillPx: r6(px), qty: r8(q), usd: r2(got), cost: r2(fee), netPct: basis > 0 ? Math.round((got - basis) / basis * 1e6) / 1e4 : null, pnl: r2(got - basis), entryT: t0, exitT: now, live: true });
    }
    if (st.trades.length > 200) st.trades.splice(0, st.trades.length - 200);
    rep.push(`${o.side === 'BUY' ? STK_BY.buy : STK_BY.sell}: ✅ 체결 ${s} ${o.side === 'BUY' ? '매수' : '매도'} ${+q.toFixed(6)}주 @ $${px.toFixed(2)} (${usd(gross)}${fee ? ` · 수수료 ${usd(fee)}` : ''})`);
  }
  const p = st.pend?.[o.k];
  if (p && p.cid === o.cid) {
    delete p.cid;
    const done = x.status === 'FILLED';
    if (done && (p.act === 'trim' || (p.act === 'sell' && !(b.qty > 1e-6)) || (p.act === 'buy' && b.cash < V1.minUSD))) delete st.pend[o.k];
    else if (!done) p.rej = etDate(now); // 오늘은 다시 안 냄 (다음 판단이 새로 계획)
  }
  if (!(q > 0) && x.status !== 'FILLED') rep.push(`${o.side === 'BUY' ? STK_BY.buy : STK_BY.sell}: ❌ ${s} ${o.side === 'BUY' ? '매수' : '매도'} ${x.status === 'REJECTED' ? '토스 거절' : '안 됨 (취소·만료)'}`);
  return true;
}
const block = (st, code, why, now, urgent) => {
  if (st.live.block) return;
  st.live.block = { code, why: `${AI_BLOCK_KO[code] || '막힘'}${why && why !== AI_BLOCK_KO[code] ? ` — ${why}` : ''}`.slice(0, 160), at: now, d: etDate(now) };
  urgent.push(`🚨 ${AI_BY}: 주문 멈춤 — ${st.live.block.why}\n(까닭이 풀리면 카드 '다시 시작' · 또는 다음 미국 장 날 저절로 다시 확인)`);
};
// 계획 → 주문 목록 (순수 · 지금 가진 돈·수량 안에서) · 하루 체크 순서 그대로 · 같은 종목은 한 장에 주문 하나
export function liveOrders(st, today, { trimsOpen = false } = {}) {
  const P = s => +st.px?.[s]?.c || 0, out = [];
  const due = Object.entries(st.pend || {}).filter(([, p]) => p.atD <= today && !p.cid && p.rej !== today);
  for (const [k, p] of due) {
    const [w, s] = kSp(k), b = st.w[w][s];
    if (p.act === 'sell' && b.qty > 0) out.push({ k, sym: s, side: 'SELL', kind: 'sell', qty: f6(b.qty), why: p.why, sigD: p.sigD, px: P(s), phase: 1 });
    if (p.act === 'trim' && b.qty > 0) out.push({ k, sym: s, side: 'SELL', kind: 'trim', qty: f6(b.qty * Math.min(1, +p.frac || 0)), why: 'lock', sigD: p.sigD, px: P(s), phase: 1 });
  }
  const sellsLeft = out.length > 0 || trimsOpen || Object.values(st.pend || {}).some(p => p.act === 'trim');
  for (const [k, p] of due) {
    const [w, s] = kSp(k), b = st.w[w][s];
    if (p.act !== 'buy' || !(b.cash >= V1.minUSD)) continue;
    if (p.lock && sellsLeft) continue; // 🔒 VOO 매수는 줄이기 매도가 체결된 뒤 (같은 장 · 안 되면 다음 장)
    out.push({ k, sym: s, side: 'BUY', kind: p.lock ? 'lockbuy' : 'buy', usd: f2(b.cash), why: p.why, sigD: p.sigD, px: P(s), phase: p.lock ? 3 : 2 });
  }
  return out.filter(o => (o.side === 'BUY' ? o.usd >= V1.minUSD : o.qty > 0)).map(o => ({ ...o, cid: `pt-${ymd(today)}-${o.sym}-${o.kind === 'trim' ? 'T' : o.kind === 'lockbuy' ? 'L' : o.side[0]}` }));
}

// 🏃 한 번 실행 (서버 앱 페이지만 · toss(op, arg) = runner) → { st, rep(사후 보고 줄), urgent(긴급), notes }
export async function liveRun({ st, barsBy = null, now, cfg = {}, toss }) {
  const C = liveCfg(cfg), rep = [], urgent = [], notes = [];
  if (!st?.live || typeof toss !== 'function') return { st, rep, urgent, notes };
  // ① 판단·계획 (모의와 같은 코드 · 체결은 안 함)
  if (barsBy?.SPXL?.length) {
    const r = v1Step(st, barsBy, now, { cfg: C, exec: 'live' }); st = r.st;
    for (const e of r.ev) if (e.kind === 'plan') notes.push(planText(e)); else if (e.kind === 'halt') notes.push(e.msg);
  }
  const L = st.live, d = etDate(now);
  if (L.day.d !== d) { L.day = { d, n: 0, sum: 0 }; if (L.block) L.block.retry = true; }
  // ② 낸 주문 확인 → 체결을 장부에
  let open = 0;
  for (const o of Object.values(L.orders || {})) {
    if (o.final) continue;
    const x = await toss('get', { cid: o.cid });
    if (!x?.ok) {
      // 🔒 검토: runner 가 이 주문을 모름 (토스 주문 기록 파일 잃음) · 36시간 넘으면 '모름' 으로 닫음 → 수량은 아래 장부 맞추기가 토스 실제로 확인 (설명 안 되면 막기)
      if (/이 앱 주문 아님/.test(String(x?.why || '')) && now - o.at > 36 * 3600e3) { o.final = true; o.status = 'UNKNOWN'; notes.push(`${AI_BY}: ${o.sym} 주문 결과를 runner 가 몰라 닫음 → 토스 잔고로 확인`); continue; }
      open++; continue;
    }
    o.status = x.status;
    if (FINAL.has(x.status)) { liveFill(st, o, x, now, rep); o.final = true; } else open++;
  }
  for (const [k, o] of Object.entries(L.orders)) if (o.final && now - o.at > 7 * 864e5) delete L.orders[k];
  // ③ 장부 ↔ 토스 잔고 (주문 전마다)
  const snap = await toss('snap');
  if (!snap?.ok) { const w = String(snap?.why || '').slice(0, 60); if (L.snapErr !== `${d}:${w}`) { L.snapErr = `${d}:${w}`; notes.push(`토스 조회 못 함: ${w}`); } return { st, rep, urgent, notes }; } // 🔒 검토: 같은 오류는 하루 한 번만 알림
  L.snapErr = '';
  const realQty = Object.fromEntries((snap.hold || []).map(h => [h.sym, h.qty])), busy = open > 0 || (snap.open || []).some(o => o.own);
  const skip = new Set((snap.open || []).map(o => o.sym));
  const depRecent = (st.deps || []).filter(x => x.src !== 'live' && now - x.at < 14 * 864e5).reduce((a, x) => a + (+x.usd || 0), 0);
  const total = v1Value(st).tot;
  const pxEv = Object.fromEntries((snap.hold || []).map(h => [h.sym, { prev: +st.px?.[h.sym]?.c || 0, last: +h.last || 0 }]));
  const rec = aiReconcile({ qty: ledQty(st), cash: ledCash(st) }, { qty: realQty, cash: snap.usd, krwUsd: snap.krw > 0 && snap.fx > 0 ? snap.krw / snap.fx : 0 }, { skip, busy, total, depRecent, px: pxEv });
  for (const a of rec.adopt) {
    if (a.kind === 'split') {
      const w = SYM_W[a.sym], b = st.w[w][a.sym]; b.qty = r8(a.to); b.avgCost = r6(b.avgCost / a.r);
      if (st.px?.[a.sym]?.c > 0) st.px[a.sym].c = r6(st.px[a.sym].c / a.r); // 🔒 검토: 장부가 아는 지난 종가도 분할 뒤 값으로 → v1Step 의 일봉 분할 맞춤이 한 번 더 곱하지 않게
      if (st.bh?.[a.sym]?.qty > 0) st.bh[a.sym].qty = r8(st.bh[a.sym].qty * a.r);
      notes.push(`${AI_BY}: ✂ ${a.sym} 분할 ${a.r >= 1 ? `${a.r}:1` : `1:${Math.round(1 / a.r)}`} → 장부 수량·평단 맞춤`); }
    else if (a.kind === 'round') { const w = SYM_W[a.sym]; st.w[w][a.sym].qty = r8(a.to); }
    else if (a.kind === 'cashround') st.w.vault.VOO.cash = r6(Math.max(0, st.w.vault.VOO.cash + a.usd));
    else if (a.kind === 'div') { st.w.vault.VOO.cash = r6(st.w.vault.VOO.cash + a.usd); notes.push(`${AI_BY}: 💵 배당·이자 ${usd(a.usd)} → 금고 VOO 대기 현금 (장부에 넣음)`); }
  }
  L.extra = r2(rec.extra || 0); L.fxNeed = r2(rec.fxNeed || 0);
  if (!rec.ok) block(st, 'reconcile', diffText(rec.diffs), now, urgent);
  // 다시 시작 (대표님 단추 · 또는 다음 장 날 저절로) — 까닭이 풀렸을 때만
  const wantResume = C.resume && C.resume !== L.resumeDone;
  if (wantResume) L.resumeDone = C.resume;
  if (L.block && (wantResume || L.block.retry)) {
    const n = Math.max(L.day.n, +snap.n || 0);
    if (rec.ok && n < C.ai.maxN) { notes.push(`${AI_BY}: ▶ 주문 다시 시작 (${wantResume ? '대표님' : '새 장 날 · 까닭 없음'})`); L.block = null; }
    else { L.block.retry = false; if (wantResume) notes.push(`${AI_BY}: 다시 시작 못 함 — 까닭이 아직 있음 (${L.block.why})`); }
  }
  // ④ 주문 (막힘 없고 · 접수 시간 · 가장 새 종가로 계획했을 때만)
  const mk = snap.mkt || {};
  const sess = usDaySessions(d), fresh = lastDecided(now) === st.lastD;
  const inWin = mk.ok && sess && now >= sess.open + LIVE_T.afterOpenMin * 60e3 && now < sess.close - LIVE_T.cutoffMin * 60e3;
  if (!L.block && inWin && fresh) {
    const trimsOpen = Object.values(L.orders).some(o => !o.final && o.kind === 'trim');
    const list = liveOrders(st, d, { trimsOpen });
    let bp = +snap.usd || 0, short = 0;
    const go = [];
    for (const o of list) {
      if (L.orders[o.cid]) continue; // 같은 장 같은 종목 두 번 없음
      // 🔒 검토: 수수료가 금액 위에 붙어도 '살 수 있는 달러 부족' 거절이 안 나게 0.3% 남김 (계획과 2% 안이면 줄여서 냄 · 그보다 모자라면 미룸)
      if (o.side === 'BUY' && o.usd * (1 + LIVE_FEE_PAD) > bp) { const cap = f2(bp / (1 + LIVE_FEE_PAD)); if (cap >= V1.minUSD && cap >= o.usd * 0.98) o.usd = cap; }
      if (o.side === 'BUY' && o.usd > bp + 0.01) { short += o.usd - bp; continue; } // 💱 달러 모자람 → 미룸 (막지 않음)
      if (o.side === 'BUY') bp -= o.usd * (1 + LIVE_FEE_PAD);
      go.push(o);
    }
    if (short > 0 && L.fxD !== d) { L.fxD = d; notes.push(`💱 환전 필요: ${usd(short)} 부족 (토스 앱에서 환전) · 다음 확인 때 다시 해요`); }
    if (go.length) {
      await toss('plan', { sigD: st.lastD, items: go.map(o => ({ cid: o.cid, sym: o.sym, side: o.side, ...(o.side === 'BUY' ? { usd: o.usd } : { qty: o.qty }), px: o.px })) });
      let bp2 = +snap.usd || 0;
      for (const o of go) {
        let sellable = Infinity;
        if (o.side === 'SELL') {
          const r = await toss('sellable', { sym: o.sym }); sellable = r?.ok ? +r.qty : NaN;
          if (!(sellable >= 0)) { notes.push(`${STK_BY.sell}: ${o.sym} 팔 수 있는 수량을 못 읽음 → 다음 확인 때`); continue; }
          if (o.qty > sellable && o.qty - sellable <= 1e-4) o.qty = f6(sellable); // 소수점 끝자리 반올림만 맞춤
        }
        const chk = aiCheck({ ...o, rule: true, planUsd: o.usd, planQty: o.qty }, { total, bp: bp2, sellable, n: Math.max(L.day.n, +snap.n || 0), daySum: L.day.sum, krwPerUsd: snap.fx, L: C.ai });
        if (!chk.ok) { block(st, chk.code, chk.why, now, urgent); break; }
        const r = await toss('order', { cid: o.cid, sym: o.sym, side: o.side, ...(o.side === 'BUY' ? { usd: o.usd } : { qty: o.qty }) });
        const who = o.side === 'BUY' ? STK_BY.buy : STK_BY.sell, what = `${o.sym} ${o.side === 'BUY' ? `매수 ${usd(o.usd)}` : `매도 ${o.qty}주`}`;
        if (r?.ok) {
          L.orders[o.cid] = { cid: o.cid, k: o.k, sym: o.sym, side: o.side, kind: o.kind, why: o.why, d, sigD: o.sigD, usd: o.usd ?? null, qty: o.qty ?? null, at: now, status: 'SUBMITTED', soft: chk.soft };
          if (st.pend[o.k]) st.pend[o.k].cid = o.cid;
          L.day.n++; L.day.sum = r2(L.day.sum + chk.notional); if (o.side === 'BUY') bp2 -= o.usd;
          rep.push(`${who}: 📤 주문 ${what} (시장가)${chk.soft.length ? ` · ${SOFT_TXT}` : ''}`);
        } else if (r?.hard) { block(st, r.code in AI_BLOCK_KO ? r.code : 'runner', r.why, now, urgent); break; }
        else if (r?.rejected) { if (st.pend[o.k]) st.pend[o.k].rej = d; rep.push(`${who}: ❌ ${what} 토스 거절 (${String(r.why || '').slice(0, 50)})`); }
        else notes.push(`${who}: ${what} 지금 못 냄 (${String(r?.why || '').slice(0, 50)}) · 다음 확인 때 같은 번호로`);
      }
    }
  }
  L.last = { at: now, mkt: mk.why || (mk.ok ? '장 중' : ''), open, inWin: !!inWin, fresh };
  return { st, rep, urgent, notes };
}
// 실전 '끄기': 이 앱이 낸 열린 주문만 취소 → 바로 모의로
//  🔒 검토: 취소가 실패하면 (토스·runner 오류) 'cancelPend' 로 남겨 다음 확인 때 다시 · 실패를 알림에 그대로 (예전: 실패해도 '0건 취소' 로 조용히 끝남)
export async function liveOff(st, toss, now = Date.now()) {
  let n = 0, ok = false, why = '';
  try { const r = await toss('cancelOwn', {}); ok = r?.ok === true; n = +r?.n || 0; why = ok ? '' : String(r?.why || '취소 못 함').slice(0, 60); } catch (e) { why = String(e?.message || e).slice(0, 60); }
  if (st?.live) { st.live.on = false; st.live.offAt = now; st.live.cancelPend = !ok; for (const p of Object.values(st.pend || {})) delete p.cid; }
  return { st, n, ok, why };
}
// 카드 줄 (실전)
export function liveLines(st, { check = null, cfg = {} } = {}) {
  const C = liveCfg(cfg), L = st?.live || {}, out = [];
  out.push(`모드: ${C.on && L.on ? '🔴 실전' : '🟢 모의'} · 토스 확인 ${check?.ok ? '✅' : check ? `✗ ${String(check.why || '').slice(0, 40)}` : '—'}${check?.acct?.mask ? ` (${check.acct.mask})` : ''}`);
  out.push(L.block ? `🚨 ${AI_BY}: 주문 멈춤 — ${L.block.why}` : `${AI_BY}: 정상 작동 ✅`);
  if (L.extra > 0) out.push(`💵 토스 달러가 장부보다 ${usd(L.extra)} 많아요 (입금이면 '이번 달 적립' 으로 기록 · 배당·판 돈은 입금 아님)`);
  if (L.fxNeed > 0) out.push(`💱 환전 기다림: ${usd(L.fxNeed)} (토스 앱에서 환전)`);
  const os = Object.values(L.orders || {}).sort((a, b) => b.at - a.at).slice(0, 5);
  for (const o of os) out.push(`${o.side === 'BUY' ? STK_BY.buy : STK_BY.sell} ${kstMdHm(o.at)} ${o.sym} ${o.side === 'BUY' ? `매수 ${usd(o.usd)}` : `매도 ${o.qty}주`} · ${o.status || '—'}`);
  if (L.last) out.push(`마지막 확인 KST ${kstMdHm(L.last.at)} · ${L.last.mkt || '—'}`);
  return out;
}
export const liveProjPct = st => v1Proj(st).levPct;
