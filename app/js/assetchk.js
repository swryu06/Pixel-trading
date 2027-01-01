// 🧮 v228.246 총자산 대사 (경고만 · 매매는 그대로 · 주문 없음 · AI 0원 · 실전만)
//  5분마다 '실제 빗썸 돈 − 앱 장부'를 잼: [원화 + 앱이 든 코인 값] − [누적 실현 손익 + 보유 평가 손익] → 장부가 맞으면 늘 같은 값
//  · 자정이 지나면 하루 동안 이 값이 움직인 만큼이 그날의 차이 → 총자산의 0.3% 이상이면 텔레그램
//  · 한 번에 크게 움직이면(1만원·총자산 1% 중 큰 값) 다음 점검에서도 같을 때 '입출금하셨나요?' + 기준 다시 잡음
//  · 앱이 안 산 코인은 값에 안 넣음 → 가격이 움직여도 상관없음 · 직접 사고판 만큼(5,000원↑)은 원화에서 되돌려 셈
//  고정: 조회가 안 되거나 주문 중이면 그 점검은 건너뜀 (장부·보유·설정은 아무것도 안 바꿈)
import { load, save } from './store.js';
import { tgSend } from './notify.js';
import { wsWallet } from './walletchk.js';

export const ASSET_CONFIG = Object.freeze({
  everyMs: 5 * 60e3,   // 점검 주기
  warnPct: 0.3,        // 하루 차이 경고 기준 (총자산 %)
  jumpKRW: 10000,      // 한 번에 이만큼 이상이면 입출금으로 봄
  jumpPct: 1,          // … 또는 총자산의 이 % (둘 중 큰 값)
  handKRW: 5000,       // 직접 사고판 것으로 볼 최소 금액
  pxMs: 60e3,          // 보유 코인 가격이 이보다 오래되면 건너뜀
  keep: 30,            // 남기는 날 수
});
export const ASSET_KEY = 'assetChk';
const C0 = ASSET_CONFIG, num = v => (Number.isFinite(+v) ? +v : 0), won = n => Math.round(n).toLocaleString('ko-KR'), sg = n => `${Math.round(n) > 0 ? '+' : Math.round(n) < 0 ? '−' : ''}${won(Math.abs(n))}원`, kst = t => new Date(t + 9 * 3600e3).toISOString().slice(0, 10);
export const acLoad = () => { let v; try { v = load(ASSET_KEY, null); } catch { v = null; } return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };

// 한 번 잰 값 (순수): wallet wsWallet 결과 · krw 원화(묶인 것 포함) · ps 보유 · px 가격 · book 장부 손익
export function acMeasure({ wallet, krw, ps, px, book }) {
  const own = {}; for (const p of ps || []) if (p?.mode === 'live') own[p.market] = (own[p.market] || 0) + num(p.qty);
  let coin = 0; const oth = {}; for (const [m, q] of Object.entries(own)) coin += Math.min(q, num(wallet[m]?.q)) * num(px[m]);
  for (const [m, w] of Object.entries(wallet)) { const q = w.q - num(own[m]); if (q > w.q * 1e-6) oth[m] = +q.toPrecision(8); }
  return { d: krw + coin - book, coin, oth };
}
// 한 걸음 (순수) · S 기억 · x { at, d, book, eq 총자산, hand 직접 사고판 만큼 } → { S, out: [{ k: 'jump'|'day', … }] }
export function acStep(S0, x, C = C0) {
  const S = { ...S0, adj: num(S0.adj) + num(x.hand), rows: [...(S0.rows || [])] }, d = x.d + S.adj, day = kst(x.at), out = []; S.at = x.at; S.eq = Math.round(x.eq);
  if (!Number.isFinite(S.base)) return { S: { ...S, day, from: x.at, base: d, last: d, book0: x.book, hold: null }, out };
  const mv = d - S.last, lim = Math.max(C.jumpKRW, x.eq * C.jumpPct / 100);
  if (Math.abs(mv) >= lim) {
    if (S.hold == null || Math.abs(d - S.hold) >= lim / 2) { S.hold = d; return { S, out }; } // 한 번 더 확인 (체결이 늦게 잡힌 것일 수 있음)
    S.base += mv; out.push({ k: 'jump', v: mv });
  }
  S.hold = null; S.last = d;
  if (S.day !== day) {
    const gap = d - S.base, bk = x.book - S.book0, pct = x.eq > 0 ? Math.abs(gap) / x.eq * 100 : 0, r = { k: 'day', day: S.day, book: Math.round(bk), real: Math.round(bk + gap), gap: Math.round(gap), pct: Math.round(pct * 100) / 100, bad: pct >= C.warnPct ? 1 : 0 };
    out.push(r); S.rows = [...S.rows, [r.day, r.book, r.real, r.gap, r.pct, r.bad]].slice(-C.keep); Object.assign(S, { day, from: x.at, base: d, book0: x.book });
  }
  return { S, out };
}
export const acText = (o, C = C0) => (o.k === 'jump' ? `💳 빗썸 총자산이 한 번에 ${sg(o.v)} 바뀌었어요. 입출금하셨나요? 지금부터 기준을 새로 잡아요. 입출금이 아니면 빗썸 거래 내역을 확인해 주세요. 매매는 그대로 해요.`
  : `⚠ 하루 대사 ${o.day.slice(5)}: 장부 ${sg(o.book)} · 실제 ${sg(o.real)} → 차이 ${sg(o.gap)} (총자산의 ${o.pct}% · 기준 ${C.warnPct}%). 작은 입출금이 없었다면 빗썸 거래 내역을 확인해 주세요. 매매는 그대로 해요.`);

export function acInstall(e, { on = () => true, tg = tgSend, C = C0, timer = true } = {}) {
  if (!e || e.__acOn) return false; e.__acOn = true; let busy = false, at = 0;
  const ok = () => { try { return on() && !e.roOn && !e.reloading && e.cfg?.mode === 'live' && typeof e.api?.accounts === 'function'; } catch { return false; } };
  const quiet = () => !e.closing?.size && !e.broker?.busy?.() && !(e.buyN > 0) && !(e.st?.orderIntents || []).length && !(e.st?.positions || []).some(p => p.adding || p.sellAgain);
  e.assetCheck = async function (now = Date.now()) {
    if (!ok() || busy) return null; if (!quiet()) return 'busy'; busy = true;
    try {
      const seq = e.broker?.seq?.(); let acc; try { acc = await e.api.accounts(); } catch { return 'fail'; }
      let w; try { w = wsWallet(acc); } catch { return 'fail'; }
      const k = acc.find(a => a.currency === 'KRW'), krw = num(k.balance) + num(k.locked), ps = [...(e.st?.positions || [])], px = {};
      for (const p of ps) if (p.mode === 'live') { const v = e.pxFresh?.(p.market, C.pxMs); if (!(v > 0)) return 'px'; px[p.market] = v; }
      const book = () => num(e.cumOf?.('live')?.pnl) + ps.filter(p => p.mode === 'live').reduce((s, p) => s + p.qty * px[p.market] * (1 - num(e.cfg.feePct) / 100) - p.cost + num(p.partPnl), 0);
      const S0 = acLoad(), M = acMeasure({ wallet: w, krw, ps, px, book: book() }); let hand = 0;
      if (S0.oth) for (const m of new Set([...Object.keys(S0.oth), ...Object.keys(M.oth)])) { // 직접 사고판 코인: 바뀐 수량만 지금 값으로
        const dq = num(M.oth[m]) - num(S0.oth[m]); if (Math.abs(dq) <= Math.max(num(M.oth[m]), num(S0.oth[m])) * 1e-6) continue;
        let p = 0; try { p = num((await e.api.ticker([m]))?.[0]?.trade_price); } catch { p = 0; } if (!(p > 0)) p = num(w[m]?.avg); if (Math.abs(dq * p) >= C.handKRW) hand += dq * p;
      }
      if (!ok() || !quiet() || e.broker?.seq?.() !== seq || ps.length !== (e.st?.positions || []).length) return 'busy'; // 읽는 사이 사고팔았으면 버림
      const { S, out } = acStep(S0, { at: now, d: M.d, book: book(), eq: num(e.acctFresh?.()?.total) || krw + M.coin, hand }, C); S.oth = M.oth; save(ASSET_KEY, S);
      for (const o of out) if (o.k === 'jump' || o.bad) { const t = acText(o, C); try { e.ui?.say?.('GUARD', t); } catch { /* 말만 */ } try { tg(t, `asset|${o.k}|${o.day || now}`, e.cfg); } catch { /* 알림만 */ } }
      return out.length ? out.map(o => o.k).join() : 'ok';
    } finally { busy = false; }
  };
  e.acTick = (now = Date.now()) => { if (!ok() || now - at < C.everyMs) return null; at = now; return e.assetCheck(now).then(r => { if (r && !['ok', 'jump', 'day', 'jump,day'].includes(r)) at = now - C.everyMs + 30e3; return r; }).catch(() => null); };
  if (timer) { at = Date.now() - C.everyMs + 90e3; const t = setInterval(() => e.acTick(), 15e3); t?.unref?.(); }
  return true;
}
export function acTx(S = acLoad(), C = C0) {
  if (!Number.isFinite(S.base)) return '아직 점검 전';
  const g = S.last - S.base, r = S.rows?.at(-1), p = S.eq > 0 ? Math.abs(g) / S.eq * 100 : 0;
  return `오늘 차이 ${sg(g) || '0원'} (${p.toFixed(2)}% · 기준 ${C.warnPct}%)${r ? ` · ${r[0].slice(5)} ${r[5] ? '⚠' : '정상'} ${sg(r[3])}` : ''}`;
}
