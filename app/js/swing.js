// 🌊 v228.273 스윙 엔진 1단계 (가상 매매 기록만 · 진짜 주문·키·AI 없음) ⚙ swingLab 'shadow'(기본) | 'off'
//  규칙: 큰 코인 중 30일 거래대금 상위 8개 · 1시간봉 종가가 20일 최고가를 넘고 BTC 종가가 50일 평균 위 → 사고, 손절 −3% 또는 72시간 뒤 팖
//  🪜 v228.287 팔기는 3단(B) · A·C 는 같은 진입으로 비교만
//  회의·유진·보유 목록·한도와 완전히 따로 (장부 swingLog) · 회의 손절 상한 1.2% 는 그대로 · 이 파일에는 주문을 내는 길이 없음
//  관문이 모두 차면 '초소액 실전 검토' 알림만 한 번 · 스스로 실전으로 안 바뀜
import { load, save, roWatch } from './store.js';
import { roundTripPct } from './risk.js';
import { laneWarn } from './market.js';
import { tgSend, tgReady } from './notify.js';
const H = 3600e3, D = 24 * H;
// 스윙만의 리스크 값 (회의·유진 값과 섞지 않음)
export const SW_RISK = Object.freeze({ stopPct: 3, holdMs: 72 * H, coolMs: 72 * H, maxOpen: 4, krw: 10000, cmpPct: 1.2, lateMs: 10 * 60e3, maxSpr: 0.25 });
export const SW = Object.freeze({ key: 'swingLog', keep: 600, top: 8, hi: 480, btc: 1200, everyMs: 5e3, exitMs: 20e3, gapMs: 180e3, rankMs: 6 * H, retryMs: 10e3, liveMs: 180e3, pages: 9, paceMs: 400, bootMs: 180e3, backMs: Object.freeze([60e3, 120e3, 300e3]),
  coins: Object.freeze('BTC ETH SOL XRP BNB DOGE ADA TRX LINK AVAX DOT LTC BCH ETC POL ATOM NEAR SUI SHIB UNI FIL SAND AXS'.split(' ').map(c => `KRW-${c}`)) });
// 🪜 v228.287 매도 규칙 세 가지를 같은 진입에 (가상만): A 단순 72시간·−3% · B 3단 (이 트랙의 규칙 · 관문도 B 로) · C 24시간 정체면 정리
export const SW_ABC = Object.freeze({ weak: 1.5, btc15: -2, at1: 2, lock: 0.3, at2: 4, trail: 2, flatMs: 24 * H, flat: 1 });
export const SW_GATE = Object.freeze({ n: 30, n2: 100, fill: 90, topPct: 2 });
const fin = v => typeof v === 'number' && Number.isFinite(v), arr = v => (Array.isArray(v) ? v : []), r3 = v => Math.round(v * 1000) / 1000, avg = v => (v.length ? v.reduce((a, x) => a + x, 0) / v.length : null);
export const swOn = cfg => cfg?.swingLab !== 'off' || swingC(cfg);
export const swingC = cfg => cfg?.swingC !== 'off'; // 🌊 v228.288 실전 C안 (기본 켬) · 켜면 가상 매매(A/B/C)는 모두 꺼짐 · 사는 일은 회의가 함
export const SWH = { live: null, held: () => 0, got: () => null };
export const swBook = () => { let v; try { v = load(SW.key, null); } catch { v = null; } return { since: +v?.since || 0, ask: +v?.ask || 0, seen: v?.seen && typeof v.seen === 'object' ? v.seen : {}, rows: arr(v?.rows) }; };
// 줄: { m, T 신호 시각(봉 닫힘), sp 신호 값, s: 'wait'|'pre'|'miss'|'open'|'done', y 못 산 까닭, d 걸린 초, e 산 값, ea, st 손절 값, x 판 값, xa, w 'stop'|'time', r 비용 뺀 %, r12 손절이 1.2%였다면 비용 뺀 %, t12 그때 시각 }

// ── 순수 ── 봉 [시작 ms, 고가, 종가]
export function swBars(raw) { const M = new Map(); for (const k of arr(raw)) { const t = Date.parse(`${String(k?.candle_date_time_kst).replace(' ', 'T')}+09:00`), h = +k?.high_price, c = +k?.trade_price; if (fin(t) && h > 0 && c > 0) M.set(t, [t, h, c]); } return [...M.values()].sort((a, b) => a[0] - b[0]); }
const at = (B, t) => { let lo = 0, hi = B.length; while (lo < hi) { const m = (lo + hi) >> 1; if (B[m][0] < t) lo = m + 1; else hi = m; } return lo; }; // t 이상인 첫 칸
// T 에 닫힌 봉의 판정: null = 자료 모자람 · { px, hi, up, btc }
export function swSignal(B, C, T) {
  const i = at(B, T - H), j = at(C, T - H); if (B[i]?.[0] !== T - H || C[j]?.[0] !== T - H || !(B[0][0] <= T - H - SW.hi * H) || !(C[0][0] <= T - SW.btc * H)) return null;
  const W = B.slice(at(B, T - H - SW.hi * H), i), V = C.slice(at(C, T - SW.btc * H), j + 1); if (W.length < SW.hi * 0.9 || V.length < SW.btc * 0.9) return null;
  const hi = Math.max(...W.map(b => b[1])), px = B[i][2]; return { px, hi, up: px > hi, btc: C[j][2] > avg(V.map(b => b[2])) };
}
// 사도 되나 (순수 · 2단계에서도 이 문만 씀) → '' 또는 까닭
export function swGuard(rows, m, T, now, R = SW_RISK) {
  if (now - T > R.lateMs) return 'late';
  if (arr(rows).some(r => r.m === m && r.T < T && T - r.T < R.coolMs)) return 'cool';
  return arr(rows).filter(r => r.s === 'open').length >= R.maxOpen ? 'full' : '';
}
// 호가로 진짜 살(팔) 값: 금액(수량)만큼 위에서부터 · 모자라면 null
export function swFill(ob, side, amt) {
  const U = arr(ob?.orderbook_units); let left = amt, q = 0, k = 0;
  for (const u of U) { const p = +u[`${side}_price`], s = +u[`${side}_size`]; if (!(p > 0 && s > 0)) continue; const n = Math.min(s, side === 'ask' ? left / p : left); q += n; k += n * p; left -= side === 'ask' ? n * p : n; if (left <= amt * 1e-9) return k / q; }
  return null;
}
const sprOf = ob => { const u = arr(ob?.orderbook_units)[0], a = +u?.ask_price, b = +u?.bid_price; return a > 0 && b > 0 ? (a - b) / a * 100 : null; };
export const swVal = r => (fin(r?.rb) ? r.rb : r?.r); // 이 거래의 성적: 3단(B) · 예전 거래는 A
// B·C 한 걸음씩 (순수) ── E: 옛것부터 [{ t 끝 시각, lo, hi, c }] · weak: BTC 15분 −2% 또는 50일 평균 아래 (지금만) → { bs 손절, bp 최고, b?: {w,at}, c?: {at} }
//  한 봉 안에서는 손절을 먼저 봄 (불리하게) · 손절선은 올리기만
export function swStep(r, E, weak = false, R = SW_ABC) {
  const e = r.e, pc = v => e * (1 + v / 100); let bs = fin(r.bs) ? r.bs : pc(-SW_RISK.stopPct), bp = Math.max(fin(r.bp) ? r.bp : e, e), b = null, c = null, cs = !!r.cs; const nameOf = () => (bp >= pc(R.at2) ? 'trail' : bs >= e ? 'lock' : bs > pc(-SW_RISK.stopPct) * 1.000001 ? 'weak' : 'stop');
  arr(E).forEach((k, i) => {
    if (!b && !fin(r.rb)) { if (weak && i === E.length - 1) bs = Math.max(bs, pc(-R.weak)); if (k.lo <= bs) b = { w: nameOf(), at: bs, i }; else { bp = Math.max(bp, k.hi); if (bp >= pc(R.at1)) bs = Math.max(bs, pc(R.lock)); if (bp >= pc(R.at2)) bs = Math.max(bs, bp * (1 - R.trail / 100)); if (k.c <= bs) b = { w: nameOf(), at: bs, i }; } }
    if (!c && !fin(r.rc)) { if (k.lo <= pc(-SW_RISK.stopPct)) c = { w: 'stop', at: pc(-SW_RISK.stopPct), i }; else if (!cs && k.t - r.ea >= R.flatMs) { cs = true; if (k.c < pc(R.flat)) c = { w: 'flat', at: k.c, i }; } }
  });
  return { bs, bp, cs, b, c };
}
// 같은 거래로 A·B·C 성적 (순수): 순평균 · 상위 2% 뺀 순평균 · 최대 연패
export function swAbc(rows) {
  const L = arr(rows).filter(r => r.s === 'done' && fin(r.r) && fin(r.rb) && fin(r.rc)).sort((a, b) => a.T - b.T), f = k => { const v = L.map(r => r[k]), n = v.length; if (!n) return { n: 0, net: null, cut: null, win: null, lose: 0 }; let s = 0, m = 0; for (const x of v) { s = x > 0 ? 0 : s + 1; m = Math.max(m, s); } const q = [...v].sort((a, b) => b - a).slice(Math.ceil(n * SW_GATE.topPct / 100)); return { n, net: r3(avg(v)), cut: q.length ? r3(avg(q)) : null, win: Math.round(v.filter(x => x > 0).length / n * 100), lose: m }; };
  return { n: L.length, A: f('r'), B: f('rb'), C: f('rc') };
}
export const swNet = (e, x, cost) => r3((x / e - 1) * 100 - cost);
// 승격 관문 (순수)
export function swGate(rows) {
  const L = arr(rows), R = L.filter(r => r.s === 'done' && fin(r.r)).sort((a, b) => a.T - b.T), v = R.map(swVal), n = v.length, h = n >> 1, S = [...v].sort((a, b) => b - a), cut = Math.ceil(n * SW_GATE.topPct / 100);
  const got = L.filter(r => r.s === 'open' || r.s === 'done'), miss = L.filter(r => r.s === 'miss' && r.y !== 'full'), all = got.length + miss.length, ds = got.map(r => r.d).filter(fin).sort((a, b) => a - b), won = x => (x == null ? null : Math.round(x * 1000) / 10), w = v.filter(x => x > 0), l = v.filter(x => x <= 0);
  const o = { n, win: n ? Math.round(w.length / n * 100) : null, aw: avg(w), al: avg(l), net: won(avg(v)), a: won(avg(v.slice(0, h))), b: won(avg(v.slice(h))), cut: won(avg(S.slice(cut))), all, got: got.length, fill: all ? Math.round(got.length / all * 1000) / 10 : null, med: ds.length ? ds[ds.length >> 1] : null, max: ds.at(-1) ?? null, full: L.filter(r => r.s === 'miss' && r.y === 'full').length, miss: miss.reduce((m, r) => ({ ...m, [r.y]: (m[r.y] || 0) + 1 }), {}) };
  const C = [['n', `끝난 거래 ${SW_GATE.n}건`, n >= SW_GATE.n], ['net', '비용 빼고 플러스', o.net > 0], ['a', '앞 절반 플러스', o.a > 0], ['b', '뒤 절반 플러스', o.b > 0], ['cut', `상위 ${SW_GATE.topPct}% 빼도 플러스`, o.cut > 0], ['fill', `10분 안 체결 ${SW_GATE.fill}%↑`, o.fill >= SW_GATE.fill]];
  return { ...o, C, ok: C.every(c => c[2]) };
}
// 손절 3% vs 1.2% (같은 거래 짝 비교 · 순수): cut 1.2%에 걸린 수 · back 그중 3%로는 플러스로 끝난 수
export function swCmp(rows) { const R = arr(rows).filter(r => r.s === 'done' && fin(r.r) && fin(r.r12)), f = k => { const v = R.map(r => r[k]); return { win: v.length ? Math.round(v.filter(x => x > 0).length / v.length * 100) : null, per: v.length ? Math.round(avg(v) * 1000) / 10 : null }; }; return { n: R.length, s3: f('r'), s12: f('r12'), cut: R.filter(r => r.t12).length, back: R.filter(r => r.t12 && r.r > 0).length }; }
const sg = (v, u = '원') => (v == null ? '–' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toLocaleString()}${u}`);
export const swAskText = g => `🌊 스윙 엔진 · 초소액 실전 검토할 때예요\n가상 거래 ${g.n}건 · 승률 ${g.win}%\n1만원당 ${sg(g.net)} (앞 ${sg(g.a)} · 뒤 ${sg(g.b)})\n상위 ${SW_GATE.topPct}% 빼면 ${sg(g.cut)}\n10분 안 체결 ${g.fill}%\n자동으로 안 바뀌어요. 실전은 대표님이 정해요.`;

// ── 돌리기 ──
// 🔧 v228.274 봉 받기는 급하지 않음: 한 번에 하나씩 쉬어 가며 · 빗썸이 불안하면 바로 멈춤 (매매·보유 감시가 먼저)
const shaky = eng => !!eng?.down || +eng?.apiFails > 0;
async function calm(eng, f) { if (M.pace) await new Promise(r => setTimeout(r, M.pace)); if (shaky(eng)) throw new Error('빗썸 쉬는 중'); return f(); }
let M = null; const fresh = (pace = SW.paceMs) => ({ pace, until: 0, nf: 0, dv: new Map(), busy: false, bars: new Map(), rank: null, rankAt: 0, rankTry: 0, exitAt: 0, tryAt: new Map(), end: new Set(), loadAt: 0 }); M = fresh();
const kst = ms => new Date(ms + 9 * H).toISOString().slice(0, 19);
// 장부 고치기는 늘 최신 장부를 다시 읽어서 (받는 동안 바뀐 것을 안 지움)
function put(f) { const b = swBook(); f(b); const live = b.rows.filter(r => ['open', 'wait'].includes(r.s)), rest = b.rows.filter(r => !['open', 'wait'].includes(r.s)); b.rows = b.rows.length > SW.keep ? [...rest.slice(-(SW.keep - live.length)), ...live].sort((x, y) => x.T - y.T) : b.rows; save(SW.key, b); return b; }
const edit = (r, p) => put(b => { b.rows = b.rows.map(x => (x.m === r.m && x.T === r.T ? { ...x, ...p } : x)); });
// 거래대금 상위 8 (하루 봉 · 오늘 것 뺌) · 6시간마다
async function rank(eng, now) {
  if (M.rank && now - M.rankAt < SW.rankMs) return; if (now - M.rankTry < 60e3) return; M.rankTry = now; const ms = new Set(arr(await calm(eng, () => eng.api.markets())).map(x => x?.market)), V = [];
  for (const m of SW.coins) if (ms.has(m)) { const o = M.dv.get(m); if (o && now - o[0] < H) { V.push([o[1], m]); continue; } const k = arr(await calm(eng, () => eng.api.candles(m, 'day', 31))).sort((a, b) => (a.candle_date_time_kst < b.candle_date_time_kst ? 1 : -1)).slice(1); if (k.length >= 25) { const v = k.reduce((a, x) => a + (+x.candle_acc_trade_price || 0), 0) / k.length; M.dv.set(m, [now, v]); V.push([v, m]); } }
  if (V.length < SW.top) return; M.rank = V.sort((a, b) => b[0] - a[0]).slice(0, SW.top).map(x => x[1]); M.rankAt = now;
  put(b => { for (const m of Object.keys(b.seen)) if (!M.rank.includes(m)) delete b.seen[m]; });
}
// 1시간봉: 처음엔 여러 쪽 · 그다음엔 새 봉만
async function bars(eng, m, need, now) {
  let B = M.bars.get(m) || []; const T = Math.floor(now / H) * H;
  if (B.length && B.at(-1)[0] >= T - H && (B[0][0] <= need || M.end.has(m))) return B;
  const add = X => { const Q = new Map(B.map(b => [b[0], b])); for (const b of X) if (b[0] + H <= now) Q.set(b[0], b); B = [...Q.values()].sort((a, b) => a[0] - b[0]); M.bars.set(m, B); }; // 받은 만큼 바로 둠 (중간에 끊겨도 이어 받음)
  if (B.length) { const n = Math.ceil((now - B.at(-1)[0]) / H) + 2, X = swBars(await calm(eng, () => eng.api.candles(m, 60, Math.min(200, n)))); if (n > 200) B = []; add(X); } else add(swBars(await calm(eng, () => eng.api.candles(m, 60, 200))));
  for (let p = 0; p < SW.pages && B.length && B[0][0] > need && !M.end.has(m); p++) { const o = B[0][0]; add(swBars(await calm(eng, () => eng.api.candles(m, 60, 200, kst(o))))); if (B[0][0] >= o) M.end.add(m); } // 더 옛 봉이 없음 (새로 상장)
  const keep = now - (SW.btc + 80) * H; B = B.filter(b => b[0] >= keep); M.bars.set(m, B); return B;
}
// 닫힌 봉마다 신호 찾기 · 앱이 꺼져 있던 동안의 신호도 적음 (늦음으로 셈)
async function scan(eng, now) {
  const T = Math.floor(now / H) * H, b0 = swBook(), todo = M.rank.filter(m => !(b0.seen[m] >= T)); if (!todo.length || now - T < 5e3 || now - M.loadAt < SW.retryMs) return; M.loadAt = now;
  const back = T - 72 * H, C = await bars(eng, 'KRW-BTC', back - SW.btc * H, now), fin1 = now - T > SW_RISK.lateMs; // 10분이 지나도 봉이 없으면 (거래 없음) 넘어감
  for (const m of todo) {
    const B = await bars(eng, m, back - (SW.hi + 1) * H, now); if (!(B.at(-1)?.[0] >= T - H && C.at(-1)?.[0] >= T - H) && !fin1) continue;
    const first = !b0.seen[m] && (!b0.since || now - b0.since < 30 * 60e3), from = first ? back : b0.seen[m] ? Math.max(b0.seen[m], back) + H : T, hit = []; let bad = false;
    for (let t = from; t <= T; t += H) { const s = swSignal(B, C, t); if (!s) { if (t === T && !fin1) bad = true; continue; } if (s.up && s.btc) hit.push({ m, T: t, sp: s.px }); }
    if (bad) continue;
    put(b => { b.since ||= now; b.seen[m] = T; for (const r of hit) { if (b.rows.some(x => x.m === m && r.T - x.T < SW_RISK.coolMs)) continue; b.rows.push({ ...r, s: first && r.T < T ? 'pre' : 'wait' }); } }); // pre: 켜기 전 신호 (안 셈 · 3일 쉼만 지킴)
  }
}
// 🪑 회의가 보는 스윙 신호 (10분 안) → siwanSignals 와 같은 모양 | null
export function swSig(m, ts, cfg, now = Date.now()) {
  if (!swingC(cfg)) return null; const r = swBook().rows.find(x => x.m === m && x.s === 'wait' && now >= x.T && now - x.T <= SW_RISK.lateMs); if (!r) return null;
  return { signal_code: 'SW_HI20', priority: 0, suggested_style: 'SWING', cooldown_sec: 72 * 3600, pass_bool: true, reason_tags: ['20일 최고가 돌파'], confidence_flags: { exec: true, htf: true, book: true }, snapshot_ts: ts, blocked_reason: null };
}
// 기다리는 신호: 10분 안에 호가로 사 봄 · 넘으면 취소
async function enter(eng, clk) {
  const C = swingC(eng?.cfg);
  for (const r of swBook().rows.filter(x => x.s === 'wait')) {
    const h0 = C && SWH.got(eng, r); if (h0) { edit(r, { s: 'live', y: undefined, e: h0.entry, ea: clk() }); continue; } // 정기 회의에서 이미 삼
    const now = clk(), g = swGuard(C ? swBook().rows.filter(x => x.s !== 'open') : swBook().rows, r.m, r.T, now) || (C && SWH.held(eng) >= SW_RISK.maxOpen ? 'full' : ''); if (g) { edit(r, { s: 'miss', y: g === 'late' ? r.y || 'late' : g, d: Math.round((now - r.T) / 1000) }); continue; }
    const k = `${r.m}|${r.T}`; if (now - (M.tryAt.get(k) || 0) < (C ? SW.liveMs : SW.retryMs)) continue; M.tryAt.set(k, now); let y = '', px = null;
    try {
      const w = await laneWarn(eng.api, r.m, now); if (w) y = 'warn';
      else { const ob = arr(await eng.api.orderbook(r.m))[0], sp = sprOf(ob); px = swFill(ob, 'ask', SW_RISK.krw); if (sp == null || px == null) y = 'depth'; else if (sp > SW_RISK.maxSpr) y = 'spr'; }
    } catch { y = 'net'; }
    const t = clk(), d = Math.round((t - r.T) / 1000); if (y) { edit(r, { y }); continue; }
    if (t - r.T > SW_RISK.lateMs) { edit(r, { s: 'miss', y: 'late', d }); continue; } // 호가를 받는 사이 10분이 넘음
    if (C) { let w = 'gate'; if (SWH.live) try { w = await SWH.live(eng, r); } catch { w = 'gate'; } const h = SWH.got(eng, r), z = clk(); edit(r, h ? { s: 'live', y: undefined, d: Math.round((z - r.T) / 1000), e: h.entry, ea: z } : { y: w }); continue; } // 사는 일은 회의가 함 (여기서는 회의만 엶)
    edit(r, { s: 'open', y: undefined, d, e: px, ea: t, st: px * (1 - SW_RISK.stopPct / 100), ck: t, ab: 1, bs: px * (1 - SW_RISK.stopPct / 100), bp: px });
  }
}
// BTC 가 약한가 (B 손절선만 −1.5% 로 올림) · 모르면 아님
function btcWeak(eng, px) { let d = null; try { d = eng?.btc15?.(); } catch { d = null; } if (fin(d) && d <= SW_ABC.btc15) return true; const B = arr(M.bars.get('KRW-BTC')).slice(-SW.btc); return px > 0 && B.length >= SW.btc * 0.9 && px < avg(B.map(b => b[2])); }
// 보유: 손절 −3% · 72시간 · 꺼져 있던 동안은 봉의 저가로 손절을 확인
async function exits(eng, now) {
  const O = swBook().rows.filter(r => r.s === 'open'); if (!O.length || now - M.exitAt < SW.exitMs) return; M.exitAt = now;
  const P = new Map(arr(await eng.api.ticker([...new Set([...O.map(r => r.m), 'KRW-BTC'])])).map(t => [t?.market, +t?.trade_price]));
  const weak = btcWeak(eng, P.get('KRW-BTC'));
  for (const r0 of O) try {
    let r = r0; const p = P.get(r.m); if (!(p > 0)) continue; const s12 = r.e * (1 - SW_RISK.cmpPct / 100), w12 = !fin(r.r12); let hit = p <= r.st, gap = false, h12 = w12 && p <= s12, g12 = false, E = [];
    if (!hit && now - (r.ck || r.ea) > SW.gapMs) { const a = r.ck || r.ea, u = now - a < 190 * 60e3 ? 1 : 60, L = arr(await eng.api.candles(r.m, u, Math.min(200, Math.ceil((now - a) / (u * 60e3)) + 2))); E = L.map(k => { const t = Date.parse(`${String(k.candle_date_time_kst).replace(' ', 'T')}+09:00`); return { t: t + u * 60e3, s: t, lo: +k.low_price, hi: +k.high_price, c: +k.trade_price }; }).filter(k => k.t > a && k.s < r.ea + SW_RISK.holdMs && k.lo > 0 && k.hi > 0 && k.c > 0).sort((x, y) => x.t - y.t); const low = st => L.some(k => Date.parse(`${String(k.candle_date_time_kst).replace(' ', 'T')}+09:00`) + u * 60e3 > a && Date.parse(`${String(k.candle_date_time_kst).replace(' ', 'T')}+09:00`) < r.ea + SW_RISK.holdMs && +k.low_price <= st); hit = gap = low(r.st); if (w12 && !h12) h12 = g12 = low(s12); }
    const end = now - r.ea >= SW_RISK.holdMs, cost = roundTripPct(eng.cfg);
    if (r.ab && !(fin(r.rb) && fin(r.rc))) { // 🪜 B·C: 먼저 걸린 쪽부터 적음 · 못 팔 호가면 다음에 다시 (A 는 늘 마지막이라 그대로)
      const Z = swStep(r, [...E, { t: now, lo: p, hi: p, c: p }], weak), up = { bs: Z.bs, bp: Z.bp, cs: Z.cs ? 1 : undefined };
      if (Z.b || Z.c) { const q = swFill(arr(await eng.api.orderbook(r.m))[0], 'bid', SW_RISK.krw / r.e); if (!(q > 0)) continue; const pr = z => swNet(r.e, z.i < E.length ? Math.min(q, z.at) : q, cost); if (Z.b) Object.assign(up, { rb: pr(Z.b), wb: Z.b.w, tb: now }); if (Z.c) Object.assign(up, { rc: pr(Z.c), wc: Z.c.w, tc: now }); }
      if (Z.b || Z.c || up.bs !== r.bs || up.bp !== r.bp || !!up.cs !== !!r.cs) { edit(r, up); r = { ...r, ...up }; }
    }
    if (!hit && !end) { if (h12) { const q2 = swFill(arr(await eng.api.orderbook(r.m))[0], 'bid', SW_RISK.krw / r.e); if (!(q2 > 0)) continue; edit(r, { ck: now, t12: now, r12: swNet(r.e, g12 ? Math.min(q2, s12) : q2, roundTripPct(eng.cfg)) }); continue; } if (now - (r.ck || 0) >= 60e3) edit(r, { ck: now }); continue; }
    const ob = arr(await eng.api.orderbook(r.m))[0], q = swFill(ob, 'bid', SW_RISK.krw / r.e); if (!(q > 0)) continue; const x = gap ? Math.min(q, r.st) : q; // 꺼진 동안 닿았으면 더 나쁜 쪽 값
    edit(r, { s: 'done', ...(r.ab ? { rb: fin(r.rb) ? r.rb : swNet(r.e, x, cost), wb: r.wb || (hit ? 'stop' : 'time'), rc: fin(r.rc) ? r.rc : swNet(r.e, x, cost), wc: r.wc || (hit ? 'stop' : 'time') } : {}), x, xa: now, w: hit ? 'stop' : 'time', r: swNet(r.e, x, roundTripPct(eng.cfg)), ...(w12 ? (h12 ? { t12: now, r12: swNet(r.e, g12 ? Math.min(q, s12) : q, roundTripPct(eng.cfg)) } : { r12: swNet(r.e, x, roundTripPct(eng.cfg)) }) : {}), ck: undefined });
  } catch { /* 이 코인만 다음에 다시 */ }
}
// 관문이 차면 검토 요청 한 번 (텔레그램 + 앱 알림글) · 실전 전환은 안 함
export function swAsk(eng, now = Date.now(), send = tgSend) {
  const b = swBook(); if (b.ask) return false; const g = swGate(b.rows); if (!g.ok) return false; const t = swAskText(g), ok = send(t, `swing:ask:${b.since}`, eng?.cfg);
  if (!ok && tgReady(eng?.cfg || {})) return false; // 텔레그램이 켜져 있는데 못 넣었으면 다음에 다시
  put(x => { x.ask = now; }); try { eng?.log?.(t.replace(/\n/g, ' / ')); } catch { /* 알림만 */ } return true;
}
export async function swTick(eng, now = Date.now()) {
  if (M.busy || roWatch() || eng?.roOn || !swOn(eng?.cfg) || shaky(eng) || typeof eng?.api?.candles !== 'function') return; const me = M, t0 = Date.now(), clk = () => now + Date.now() - t0; me.busy = true;
  const go = async f => { try { await f(); } catch { /* 이번만 건너뜀 · 다음에 다시 */ } };
  try { if (swingC(eng?.cfg)) { if (swBook().rows.some(r => r.s === 'open')) put(b => { b.rows = b.rows.map(r => (r.s === 'open' ? { ...r, s: 'end' } : r)); }); } else await go(() => exits(eng, now)); await go(() => enter(eng, clk)); if (now >= me.until) {
    try { await rank(eng, now); if (M.rank) await scan(eng, now); me.nf = 0; } catch { me.until = clk() + SW.backMs[Math.min(me.nf++, SW.backMs.length - 1)]; } // 실패하면 1분 → 2분 → 5분 쉼
    if (M.rank) await go(() => enter(eng, clk)); } if (!swingC(eng?.cfg)) await go(() => swAsk(eng, now)); } finally { me.busy = false; }
}
export function swInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.__swgIn || typeof P.tick !== 'function') return; P.__swgIn = 1; const tk = P.tick; let t0 = 0, b0 = 0;
  P.tick = Object.assign(function (...a) { try { const n = Date.now(); b0 ||= n; if (n - b0 >= SW.bootMs && (n - t0 >= SW.everyMs || n < t0)) { t0 = n; swTick(this, n).catch(() => {}); } } catch { /* 기록만 */ } return tk.apply(this, a); }, tk);
}

// ── 화면 ──
const WHY = { late: '10분 넘음', full: '자리 4개 다 참', cool: '3일 쉼', warn: '빗썸 유의 종목', spr: '호가 차이 큼', depth: '호가 모자람', net: '빗썸 연결 안 됨', held: '이미 가진 코인', busy: '다른 주문 중', gate: '안전장치가 막음', meet: '회의에서 안 사기로 함', off: '근무 전' };
const nm = m => String(m).replace(/^KRW-/, '').replace(/[^A-Z0-9]/g, ''), cl = v => (v > 0 ? 'zup' : v < 0 ? 'zdn' : ''), day = t => { const d = new Date(t + 9 * H).toISOString(); return `${+d.slice(5, 7)}/${+d.slice(8, 10)} ${d.slice(11, 16)}`; }, sec = s => (s == null ? '–' : s < 60 ? `${s}초` : `${Math.floor(s / 60)}분 ${s % 60}초`);
export function swCard(cfg, { art = '', badge = '' } = {}) {
  const hd = `<div class="zc"><div class="zh">${art}<h3>🌊 스윙 엔진</h3>${badge}</div>`; if (!swOn(cfg)) return `${hd}<p class="empty">⚙ 설정에서 꺼 두었어요.</p></div>`;
  if (swingC(cfg)) { // 🌊 v228.288 실전 C안
    const b = swBook(), L = b.rows.filter(r => ['live', 'miss', 'wait'].includes(r.s)).slice(-8).reverse();
    return `${hd}<p><b>실전이에요. 한 번에 15,000원씩 사요.</b></p><p class="note">거래대금 상위 ${SW.top}개 코인이 20일 최고가를 넘고, 비트코인이 50일 평균 위면 회의를 열어요. 4명이 투표하고, 사기로 하면 승우가 스윙으로 사요. 손절 −1.2%, 24시간 뒤 +${SW_ABC.flat}%가 안 되면 정리, 아니면 72시간까지 들고 가요. 동시에 ${SW_RISK.maxOpen}개, 같은 코인은 3일 쉬어요.</p><p class="note">가상 매매와 A·B·C 비교는 꺼졌어요.</p>`
      + (L.length ? `<b>최근 신호</b>${L.map(r => `<div class="zw"><div><b>${nm(r.m)} · ${{ live: '샀음', miss: '안 삼', wait: '회의 중' }[r.s]}</b><span>${r.s === 'live' ? '' : WHY[r.y] || ''}</span></div><small>${day(r.T)}</small></div>`).join('')}` : `<p class="empty">${b.since ? '아직 신호가 없어요.' : '빗썸 시세를 받는 중이에요.'}</p>`) + '</div>';
  }
  const b = swBook(), g = swGate(b.rows), goal = g.n >= SW_GATE.n ? SW_GATE.n2 : SW_GATE.n, O = b.rows.filter(r => r.s === 'open'), K = b.rows.filter(r => r.s === 'done' || r.s === 'miss').slice(-8).reverse(), left = g.C.filter(c => !c[2]).length, row = (k, v, c = '') => `<tr><td>${k}</td><td class="${c}">${v}</td></tr>`;
  const say = g.ok ? '✅ 관문을 다 넘었어요. 초소액 실전을 검토할 때예요.' : !b.since ? '빗썸 시세를 받는 중이에요.' : !g.n && !O.length ? '신호를 기다려요. 한 달에 9건쯤이라 며칠 없을 수도 있어요.' : `관문 ${g.C.length}개 중 ${left}개 남았어요.`;
  return `${hd}<p class="note">1단계 · 가상 매매만 해요. 진짜 주문은 안 나가요.</p><p><b>${say}</b></p><p class="note">끝난 거래 ${g.n}/${goal}건</p><div class="zp"><i style="width:${Math.min(100, Math.round(g.n / goal * 100))}%"></i></div>`
    + `<table class="zt"><tr><th>관문</th><th>지금</th></tr>${g.C.map(([k, ko, ok]) => row(`${ok ? '✅' : '⬜'} ${ko}`, k === 'n' ? `${g.n}건` : k === 'fill' ? (g.fill == null ? '–' : `${g.fill}%`) : sg(g[k]), k === 'n' || k === 'fill' ? '' : cl(g[k]))).join('')}</table><p class="note">손익은 1만원당이에요. 빗썸 호가로 사고팔고, 수수료와 미끄러짐 ${r3(roundTripPct(cfg))}%를 더 뺐어요.</p>`
    + (O.length ? `<b>들고 있는 가상 코인 ${O.length}/${SW_RISK.maxOpen}</b>${O.map(r => `<div class="zw"><div><b>${nm(r.m)}</b><span>${day(r.ea)} 삼</span></div><small>${fin(r.rb) ? `3단 매도 끝 ${sg(r.rb, '%')} · 비교용으로 더 봄` : `손절선 ${sg(r3(((fin(r.bs) ? r.bs : r.st) / r.e - 1) * 100), '%')}`} · ${day(r.ea + SW_RISK.holdMs)} 에 끝</small></div>`).join('')}` : '')
    + `<details data-k="sw1"><summary>체결 지연과 승률</summary><table class="zt"><tr><th></th><th>값</th></tr>${row('신호 (자리 없던 것 뺌)', `${g.all}건`)}${row('10분 안에 삼', `${g.got}건`)}${row('걸린 시간 (가운데)', sec(g.med))}${row('걸린 시간 (최대)', sec(g.max))}${row('자리가 없어 거름', `${g.full}건`)}${Object.entries(g.miss).map(([k, n]) => row(`취소: ${WHY[k] || '기타'}`, `${n}건`)).join('')}${row('승률', g.win == null ? '–' : `${g.win}%`)}${row('평균 익절 / 손절', `${g.aw == null ? '–' : sg(r3(g.aw), '%')} / ${g.al == null ? '–' : sg(r3(g.al), '%')}`)}</table></details>`
    + (D => `<details data-k="sw4"><summary>손절 3%와 1.2% 비교</summary>${D.n ? `<table class="zt"><tr><th>손절</th><th>승률</th><th>1만원당</th></tr>${[['3%', D.s3], ['1.2%', D.s12]].map(([k, s]) => `<tr><td>${k}</td><td>${s.win}%</td><td class="${cl(s.per)}">${sg(s.per)}</td></tr>`).join('')}</table><p class="note">같은 거래 ${D.n}건이에요. 1.2%에 걸린 ${D.cut}건 중 ${D.back}건은 3%였다면 플러스로 끝났어요.</p>` : '<p class="note">거래가 끝나면 나와요.</p>'}</details>`)(swCmp(b.rows))
    + (D => `<details data-k="sw5"><summary>매도 규칙 A·B·C 비교</summary>${D.n ? `<table class="zt"><tr><th>규칙</th><th>순평균</th><th>상위 2% 빼면</th><th>최대 연패</th></tr>${[['A 단순', D.A], ['B 3단', D.B], ['C 24시간', D.C]].map(([k, s]) => `<tr><td>${k}</td><td class="${cl(s.net)}">${sg(s.net, '%')}</td><td class="${cl(s.cut)}">${sg(s.cut, '%')}</td><td>${s.lose}번</td></tr>`).join('')}</table><p class="note">같은 거래 ${D.n}건이에요. 비용을 뺐어요.</p>` : '<p class="note">거래가 끝나면 나와요.</p>'}<p class="note">A: 손절 −3%, 72시간. B: 거기에 +${SW_ABC.at1}%면 손절선 +${SW_ABC.lock}%, +${SW_ABC.at2}%부터 최고가 −${SW_ABC.trail}%. 비트코인이 약하면 손절 −${SW_ABC.weak}%. C: 24시간 뒤 +${SW_ABC.flat}%가 안 되면 정리.</p></details>`)(swAbc(b.rows))
    + (K.length ? `<details data-k="sw2"><summary>최근 기록</summary>${K.map(r => `<div class="zw"><div><b>${nm(r.m)} · ${r.s === 'miss' ? '취소' : ({ stop: '손절', weak: '손절 (비트코인 약함)', lock: '본전 잠금', trail: '최고가에서 내려와 매도', time: '72시간 매도' })[r.wb || r.w] || '매도'}</b><span class="${r.s === 'done' ? cl(swVal(r)) : ''}">${r.s === 'done' ? sg(swVal(r), '%') : WHY[r.y] || '기타'}</span></div><small>신호 ${day(r.T)} · ${sec(r.d)} 걸림</small></div>`).join('')}</details>` : '')
    + `<details data-k="sw3"><summary>규칙</summary><p class="note">큰 코인 중 거래대금 상위 ${SW.top}개만 봐요. 1시간봉이 20일 최고가를 넘고 BTC가 50일 평균 위면 사요. 손절 −${SW_RISK.stopPct}%, 오르면 손절선을 따라 올리고(B), 늦어도 72시간 뒤 팔고, 같은 코인은 3일 쉬어요. 신호 뒤 10분이 넘으면 안 사요.</p><p class="note">30건은 운으로도 넘을 수 있어서 초소액 검토에만 써요. 큰돈은 ${SW_GATE.n2}건까지 더 봐야 해요.</p></details></div>`;
}
export const _swReset = (pace = 0) => { M = fresh(pace); };
