// 💪 v228.288 독립 수급 (rs_breakout): 비트코인이 쉬거나 빠질 때 혼자 강한 코인 (시완 신호 · AI 0번)
//  ① 비트코인 4시간 ≤ 0%  ② 코인 4시간이 비트코인보다 +2%p 이상  ③ 최근 1시간 거래대금이 그 앞 24시간 평균의 2배 이상  ④ 24시간 고점에서 1% 안 (또는 돌파)
//  거름: 호가 차이 0.25% 넘음 · 1시간 +6% · 5분 −3% · 그 뒤 4명 투표와 안전검사는 다른 신호와 같음
//  기록은 rsLog 에 따로 (1시간 뒤 비용 뺀 값) · 진짜 거래는 일지의 ai.tag 로 나눔
import { load, save, roWatch } from './store.js';
const num = v => typeof v === 'number' && Number.isFinite(v), arr = v => (Array.isArray(v) ? v : []), r2 = v => Math.round(v * 100) / 100, MIN = 60e3, H = 3600e3;
export const RS = Object.freeze({ tag: 'rs_breakout', code: 'RS_BREAKOUT', ko: '💪 독립 수급', key: 'rsLog', btc: 0, lead: 2, volX: 2, nearPct: 1, spread: 0.25, up60: 6, r5: -3, unit: 10, bars: 152, cool: 1800, keep: 500, sameMs: 30 * MIN, waitMs: 6e3 });
const barsOf = raw => arr(raw).map(k => ({ t: Date.parse(`${String(k?.candle_date_time_kst).replace(' ', 'T').slice(0, 19)}+09:00`), c: +k?.trade_price, h: +k?.high_price, v: +k?.candle_acc_trade_price })).filter(b => b.t > 0 && b.c > 0 && b.h > 0 && b.v >= 0).sort((a, b) => a.t - b.t);
// 10분봉 → { r4: 4시간 %, vx: 1시간 거래대금 배수, hi: 24시간 고점까지 % } | null (자료가 모자라면 모름)
export function rsStat(raw, now = Date.now(), px = null) {
  const U = RS.unit * MIN, B = barsOf(raw).filter(b => b.t <= now); if (!B.length || now - B.at(-1).t > 3 * U || now - B[0].t < 24.5 * H) return null;
  const p = num(px) && px > 0 ? px : B.at(-1).c, o = B.filter(b => b.t + U <= now - 4 * H).at(-1), last = B.filter(b => b.t > now - H), prev = B.filter(b => b.t <= now - H && b.t > now - 25 * H), avg = prev.reduce((a, b) => a + b.v, 0) / 24, hi = Math.max(...B.filter(b => b.t > now - 24 * H).map(b => b.h));
  return o && avg > 0 && hi > 0 ? { r4: r2((p / o.c - 1) * 100), vx: r2(last.reduce((a, b) => a + b.v, 0) / avg), hi: r2((p / hi - 1) * 100) } : null;
}
export const rsHit = (x, b4) => num(b4) && b4 <= RS.btc && !!x && num(x.r4) && x.r4 - b4 >= RS.lead && x.vx >= RS.volX && x.hi >= -RS.nearPct;
// 회의 후보만 봄 · 비트코인이 오르는 중이면 코인은 안 받음 → { b4, hit: { 코인: {r4, vx, hi, d4} } }
export async function rsScan(api, picks, now = Date.now()) {
  const out = { b4: null, hit: {} }; if (typeof api?.candles !== 'function' || !arr(picks).length) return out; const get = m => api.candles(m, RS.unit, RS.bars).catch(() => null);
  const go = async () => {
    const b = rsStat(await get('KRW-BTC'), now); if (!b) return; out.b4 = b.r4; if (b.r4 > RS.btc) return;
    await Promise.all(picks.filter(p => p.market !== 'KRW-BTC').map(async p => { const x = rsStat(await get(p.market), now, +p.ticker?.price); if (rsHit(x, b.r4)) out.hit[p.market] = { ...x, d4: r2(x.r4 - b.r4) }; }));
  };
  let t; await Promise.race([go().catch(() => {}), new Promise(r => { t = setTimeout(r, RS.waitMs); })]); clearTimeout(t); return { b4: out.b4, hit: { ...out.hit } };
}
// 시완 신호 모양 (siwanSignals 와 같음) · F: 회의 숫자
export function rsSig(x, b4, F) {
  if (!x) return null; const sp = F.flow.sp, u = F.tech.r60, d = F.tech.r5, w = !num(sp) || sp > RS.spread ? 'SPREAD_WIDE' : num(u) && u >= RS.up60 ? 'CHASE' : num(d) && d <= RS.r5 ? 'CRASH' : null;
  return { signal_code: RS.code, priority: 0.5, suggested_style: 'SCALP', cooldown_sec: RS.cool, pass_bool: !w, reason_tags: [RS.tag, `비트코인보다 4시간 +${x.d4}%p · 거래대금 ${x.vx}배 · 고점 ${x.hi}%`], confidence_flags: { exec: !w, htf: true, book: true }, snapshot_ts: F.snapshot_ts, blocked_reason: w };
}
// ── 따로 적는 기록 ── { t, m, px, tag, b4, r4, d4, vx, hi, wk: 비트코인 50일 아래 1, a: 샀나, w: 안 산 까닭, y: 1시간 뒤 비용 뺀 % }
export const rsBook = () => { let v; try { v = load(RS.key, null); } catch { v = null; } return arr(v?.rows); };
const put = rows => { if (!roWatch()) save(RS.key, { rows: rows.slice(-RS.keep) }); };
export function rsAdd(L, now = Date.now()) {
  if (roWatch() || !arr(L).length) return 0; const R = rsBook(); let n = 0; for (const r of L) { const o = R.findLast(x => x.m === r.m && now - x.t < RS.sameMs); if (o) { if (r.a && !o.a) { o.a = 1; delete o.w; n++; } continue; } R.push({ t: now, tag: RS.tag, ...r }); n++; } if (n) put(R); return n;
}
export function rsTick(px, cost, now = Date.now()) {
  const R = rsBook(); let ch = 0; for (const r of R) { if (r.y !== undefined || r.x || !(r.px > 0) || now < r.t + H) continue; const p = now <= r.t + 1.5 * H ? +px?.[r.m] : 0; if (p > 0) { r.y = r2((p / r.px - 1) * 100 - cost); ch++; } else if (now > r.t + 1.5 * H) { r.x = 1; ch++; } } if (ch) put(R); return ch;
}
// 진짜 거래 비교: 회의로 산 것 중 독립 수급 · 기존 신호, 그리고 비트코인 50일 위·아래 (비용을 뺀 실제 %)
export function rsCompare(trades, mode = 'live') {
  const G = new Map(); for (const t of arr(trades)) if (t?.ai?.mo && !t.gone && t.pct != null && num(+t.pct) && (t.mode || 'dry') === mode) { const k = t.pid || t.at, g = G.get(k) || { rs: t.ai.tag === RS.tag, wk: t.ai.b50 === 0, v: [] }; g.v.push(+t.pct); G.set(k, g); }
  const L = [...G.values()].map(g => ({ ...g, y: g.v.reduce((a, x) => a + x, 0) / g.v.length })), st = f => { const v = L.filter(f).map(g => g.y); return { n: v.length, win: v.length ? Math.round(v.filter(x => x > 0).length / v.length * 100) : null, net: v.length ? r2(v.reduce((a, x) => a + x, 0) / v.length) : null }; };
  return { rs: st(g => g.rs), rsWeak: st(g => g.rs && g.wk), old: st(g => !g.rs) };
}
export function rsHtml(trades, mode) {
  const C = rsCompare(trades, mode), R = rsBook(), D = R.filter(r => num(r.y)), W = D.filter(r => r.wk), sg = v => (v == null ? '–' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}%`), av = v => (v.length ? r2(v.reduce((a, r) => a + r.y, 0) / v.length) : null), row = (k, s) => `<tr><td>${k}</td><td>${s.n}</td><td>${s.win == null ? '–' : `${s.win}%`}</td><td>${sg(s.net)}</td></tr>`;
  return `<details data-k="rs1"><summary>💪 독립 수급과 기존 신호 비교 · 신호 ${R.length}건</summary><table class="zt"><tr><th>실제 거래</th><th>횟수</th><th>승률</th><th>1건 평균</th></tr>${row('독립 수급', C.rs)}${row('그중 비트코인 약세장', C.rsWeak)}${row('기존 신호', C.old)}</table><p class="note">비용을 뺀 값이에요. 플러스면 비용을 넘긴 거예요.</p><p class="note">신호 1시간 뒤 평균 (안 산 것도 넣음): ${sg(av(D))} · ${D.length}건, 약세장만 ${sg(av(W))} · ${W.length}건</p></details>`;
}
