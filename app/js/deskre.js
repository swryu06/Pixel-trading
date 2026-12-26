// ↩ v228.38 유진 놓친 신호 눌림 재진입 · 📚 90일 봉으로 증명 미리 채우기 (코드 · AI 0원 · 새 요청 0)
//  ↩ 재진입 (⚙ deskRe 'auto' 기본 · 'off' 끔):
//    신호가 났는데 값이 신호 값보다 올라서만 못 산 경우(값이 움직임 + · 단계별 '값이 신호보다 …% 올라')만 10분 기억
//    → 10분 안에 매도호가가 신호 값 근처(≤ 신호 값 × (1 + 0.05%) · 신호 값 −0.3% 아래로는 안 감)로 눌리고 · 손절 자리 위 ·
//      호가 차이·위 5호가·60초 체결이 나빠지지 않았고 · 같은 기대 공식 통과면 같은 손절·목표로 한 번만 다시 (pos.dk.re · 일지 trade.dk.re)
//    · 다른 이유(쉼·한도·멈춤·기대·주문 직전 확인 등)로 안 산 신호는 기억 안 함 · 다시 사는 길도 deskTry → deskNo·codeNo → codeBuy 그대로
//  📚 봉 증명 (⚙ deskBt 'auto' 기본 · 'off' 끔):
//    받아 둔 5분봉 90일로 유진 봉 규칙(눌림 RSI<30 양봉 · 추세 구조 · 그 코인 손절/목표 배수 · 0.6R 본전 · 30분 · 비용 왕복)을 다시 돌려
//    줄마다 0.5줄로 셈 (최대 증명 기준의 절반 = 15줄) · 풀 평균 쪽으로 줄임 · 진짜 기록이 손해면 봉 증명 안 씀
//    · 데스크 전체 ⛔ 로 🟢 이 꺼진 코인만 살림 (코인 자기 ⛔ 는 그대로) · 코인마다 6시간에 한 번 (성격 계산 때 · 받은 봉 그대로)
//    · 봉 증명으로 산 거래(dk.bt) 최근 15번 손익 합 < 0 → 3일 봉 증명 끔 (유진이 한 번 말함)
import { statA, aggSum } from './robust.js';

const fin = Number.isFinite;
const r3 = x => +(+x).toFixed(3);

// ── ↩ 재진입 ───────────────────────────────────────────────────────────────
export const RE = Object.freeze({ ms: 10 * 60e3, tol: 0.05, down: 0.3, imbMin: -0.2, brMin: 0.45, spK: 1.5, spMin: 0.1 });
export const deskReOf = cfg => (cfg?.deskRe === 'off' ? 'off' : 'auto');
// 값이 올라서만 못 산 이유인가 (ask: 지금 매도호가 · ref: 신호 때 매도호가 · 방향 모르는 '움직여' 이유에만 씀)
export function reUpMiss(no = '', { ask = NaN, ref = NaN } = {}) {
  const w = String(no || '');
  if (!w || /주문 직전|기대|감사/.test(w)) return false; // 관문·기대·감사로 막힌 건 아님
  if (/값이 신호보다 \+?\d+(\.\d+)?% 올라/.test(w)) return true;
  const m = w.match(/값이 움직임 \(([+−-]?\d+(\.\d+)?)%\)/); if (m) return +m[1].replace('−', '-') > 0;
  const mv = w.match(/기다리는 사이 값이 ([+−-]?)\d+(\.\d+)?% 움직여/); if (mv) return mv[1] === '+'; // 🔧 v228.38 검사: 부호 있는 + 만 (부호 없거나 −면 안 기억)
  return false;
}
// 기억할 놓친 신호 (x: deskTry 신호 · 한 번만 → x.re 면 안 만듦)
export function reMake(x = {}, now = Date.now()) {
  if (x.re || !(x.entry > 0) || !(x.stopPct > 0) || !(x.tg > 0)) return null;
  const { sh, ...y } = x; // 그림자 줄은 안 들고 감
  return { at: now, exp: now + RE.ms, entry: +x.entry, stopPx: +x.entry * (1 - x.stopPct / 100), sp: fin(+x.sp) ? +x.sp : null, x: y };
}
// 지금 다시 살까: { go } · { drop, why } (버림) · { why } (기다림)
export function reCheck(p, { now = Date.now(), ask, bid, imb = null, br = null, evNo = '' } = {}) {
  if (!p) return { drop: true, why: '없음' };
  if (now > p.exp) return { drop: true, why: '10분 지남' };
  if (!(ask > 0 && bid > 0 && ask >= bid)) return { why: '호가 모름' };
  if (ask <= p.stopPx) return { drop: true, why: '손절 자리 아래로 내려감' };
  if (ask > p.entry * (1 + RE.tol / 100) + 1e-12) return { why: `아직 신호 값보다 ${r3((ask / p.entry - 1) * 100)}% 위` };
  if (ask < p.entry * (1 - RE.down / 100) - 1e-12) return { why: '신호 값보다 너무 내려감' };
  const sp = (ask - bid) / ((ask + bid) / 2) * 100, spMax = Math.max(RE.spMin, fin(p.sp) ? p.sp * RE.spK : 0);
  if (sp > spMax + 1e-9) return { why: `호가 차이 ${r3(sp)}% > ${r3(spMax)}%` };
  if (!fin(imb)) return { why: '위 5호가 모름' };
  if (imb < RE.imbMin) return { why: `위 5호가 매도 우위 ${imb}` };
  if (fin(br) && br < RE.brMin) return { why: `60초 체결 매도 쏠림 ${br}` };
  if (evNo) return { why: evNo };
  return { go: true, why: '' };
}
export const reSay = name => `↩ 눌림 재진입 ${name}: 값이 올라 놓친 신호가 신호 값 근처로 눌림 → 같은 손절·목표로 한 번 다시`;

// ── 📚 봉 증명 ─────────────────────────────────────────────────────────────
export const BT = Object.freeze({ w: 0.5, capK: 0.5, k: 20, realMin: 5, liveMin: 3, liveN: 15, n: 15, restMs: 3 * 86400e3, everyMs: 6 * 3600e3, keepMs: 7 * 86400e3, staleMs: 7 * 86400e3, tickMs: 30e3, warm: 60, hold: 6, beR: 0.6, minDist: 0.3, cap: 1.2 });
export const deskBtOf = cfg => (cfg?.deskBt === 'off' ? 'off' : 'auto');
// 왕복 비용 (수수료 + 미끄러짐 · 한쪽씩 × 2 · 데스크 비용이 더 크면 그것)
export const btCost = (cfg = {}, rt = 0) => r3(Math.max(+rt || 0, 2 * ((fin(+cfg.feePct) ? +cfg.feePct : 0.04) + (fin(+cfg.slippagePct) ? +cfg.slippagePct : 0.05))));

function ema(c, n, N) { const out = new Float64Array(n), k = 2 / (N + 1); let e = c[0]; for (let i = 0; i < n; i++) { e = i ? c[i] * k + e * (1 - k) : c[0]; out[i] = e; } return out; }
function rsi(c, n, N = 14) {
  const out = new Float64Array(n).fill(50); let ag = 0, al = 0;
  for (let i = 1; i < n; i++) { const d = c[i] - c[i - 1], g = d > 0 ? d : 0, l = d < 0 ? -d : 0; if (i <= N) { ag += g / N; al += l / N; } else { ag = (ag * (N - 1) + g) / N; al = (al * (N - 1) + l) / N; } out[i] = i < N ? 50 : al === 0 ? 100 : 100 - 100 / (1 + ag / al); }
  return out;
}
function atrPct(S, N = 14) {
  const { n, h, l, c } = S, out = new Float64Array(n); let a = 0;
  for (let i = 0; i < n; i++) { const tr = i ? Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1])) : h[i] - l[i]; a = i < N ? (a * i + tr) / (i + 1) : (a * (N - 1) + tr) / N; out[i] = c[i] > 0 ? a / c[i] * 100 : 0; }
  return out;
}
// 봉 규칙 다시 돌리기 (봉 i 판단은 0..i 봉만 · 산 값은 i+1 봉 시가 · 손절 먼저 · 0.6R 본전 · 6봉 뒤 종가 · 끝까지 못 본 거래는 안 셈)
//  S: colsOf 5분봉 { n, t(분), o, h, l, c } · end: 이 때(ms) 전에 닫힌 봉만 → [{ t, net, win }]
export function btRows(S, { sK = 1, tK = 2, rt = 0.18, cap = BT.cap, end = Infinity } = {}) {
  if (!(S?.n > 0) || !S.t || !S.o) return [];
  let n = S.n; const u = S.u > 0 ? S.u : 5; while (n > 0 && !((S.t[n - 1] + u) * 60e3 <= end)) n--; // 닫힌 봉만 (앞을 안 봄)
  if (n < BT.warm + 10) return [];
  const c = S.c.subarray ? S.c.subarray(0, n) : S.c.slice(0, n), e20 = ema(c, n, 20), e50 = ema(c, n, 50), rs = rsi(c, n), atr = atrPct({ ...S, n }), out = [];
  for (let i = BT.warm; i + 1 < n; i++) {
    const flag = (rs[i] < 30 && S.c[i] > S.o[i]) || (e20[i] > e50[i] && S.c[i] > e20[i] && S.l[i] > S.l[i - 1] && S.l[i - 1] > S.l[i - 2]);
    if (!flag || !(atr[i] > 0)) continue;
    const s = Math.min(Math.max(sK * atr[i], BT.minDist, rt), cap), tg = tK * atr[i], k = i + 1, e = S.o[k];
    if (!(e > 0)) continue;
    let stop = e * (1 - s / 100), be = false, px = null, win = 0, j = k;
    const tp = e * (1 + tg / 100), arm = e * (1 + BT.beR * s / 100);
    for (; j < Math.min(n, k + BT.hold); j++) {
      if (S.l[j] <= stop) { px = stop; break; }
      if (S.h[j] >= tp) { px = tp; win = 1; break; }
      if (!be && S.h[j] >= arm) { be = true; stop = Math.max(stop, e * (1 + rt / 100)); }
    }
    if (px == null) { j = Math.min(n, k + BT.hold) - 1; if (j - k + 1 < BT.hold) break; px = S.c[j]; }
    out.push({ t: S.t[k] * 60e3, net: r3((px / e - 1) * 100 - rt), win });
    i = j;
  }
  return out;
}
// 30분 묶음 통계 (deskClusters 와 같은 규칙 · 줄 수 · 평균 · 표준편차)
export function btStat(rows = [], gap = 30 * 60e3) {
  const C = []; let cur = null;
  for (const r of [...rows].filter(r => fin(r?.net) && fin(r?.t)).sort((a, b) => a.t - b.t)) { if (!cur || r.t - cur.t >= gap) { cur = { t: r.t, s: 0, k: 0 }; C.push(cur); } cur.s += r.net; cur.k++; }
  const st = statA(aggSum(C.map(x => { const v = x.s / x.k; return [1, v, v * v]; })));
  return { n: st.n, m: fin(st.m) ? r3(st.m) : null, sd: fin(st.se) && st.n > 1 ? r3(st.se * Math.sqrt(st.n)) : null };
}
// 봉 증명 몫 · own: 그 코인 진짜 30분 묶음 { n, m, t } · bt: { n, m } · pm: 풀 평균 · minRows: 증명 기준(30)
//  → { ok, n(합친 줄), nb(봉 몫 ≤ 기준 절반), s(줄인 평균), why }
export function btCredit({ own = null, bt = null, pm = 0, minRows = 30, liveSum = null } = {}) {
  const on = +own?.n || 0, om = fin(own?.m) ? own.m : 0;
  if (!(bt?.n > 0) || !fin(bt?.m)) return { ok: false, nb: 0, why: '봉 증명 없음' };
  if (on >= BT.realMin && om < 0) return { ok: false, nb: 0, why: `진짜 기록 ${on}묶음 평균 ${r3(om)}% (손해 → 봉 증명 안 씀)` };
  if (fin(own?.t) && own.t <= -1 && on >= BT.realMin) return { ok: false, nb: 0, why: '진짜 기록 손해 쪽' };
  if (fin(liveSum) && liveSum < 0) return { ok: false, nb: 0, why: `이 코인 실전 합계 ${r3(liveSum)}% (손해 → 봉 증명 안 씀)` };
  const nb = r3(Math.min(bt.n * BT.w, minRows * BT.capK)), n = on + nb, mean = n > 0 ? (on * om + nb * bt.m) / n : 0, s = r3((n * mean + BT.k * (fin(pm) ? pm : 0)) / (n + BT.k));
  if (!(bt.m > 0)) return { ok: false, nb, n: r3(n), s, why: `봉 평균 ${bt.m}% ≤ 0` };
  if (n + 1e-9 < minRows) return { ok: false, nb, n: r3(n), s, why: `기록 ${on} + 봉 ${nb} = ${r3(n)} < ${minRows}` };
  if (!(s > 0)) return { ok: false, nb, n: r3(n), s, why: `줄인 평균 ${s}% ≤ 0` };
  return { ok: true, nb, n: r3(n), s, why: `📚 bt 기록 ${on} + 봉 ${nb}줄 · 줄인 평균 +${s}%` };
}
// 이 코인 봉 증명 자료 (⚙ 끔 · 3일 끔 · 오래됨이면 null) · trades: 이 코인 실전 거래 (손해면 null)
export function btCtx({ cfg = {}, ds = {}, m, now = Date.now(), trades = null } = {}) {
  if (deskBtOf(cfg) === 'off' || (ds?.btOff && now < (+ds.btOff.until || 0))) return null;
  const b = ds?.bt?.[m]; if (!(b?.n > 0) || !(now - (+b.at || 0) <= BT.staleMs)) return null;
  let liveSum = null;
  if (Array.isArray(trades)) { const T = trades.filter(t => t?.via === 'desk' && t.market === m && !t.hot && !t.gone && fin(t.pct) && (!cfg?.mode || t.mode === cfg.mode)).slice(-BT.liveN); if (T.length >= BT.liveMin) liveSum = r3(T.reduce((a, t) => a + t.pct, 0)); }
  return { n: b.n, m: b.m, pm: fin(ds.pm) ? ds.pm : 0, liveSum };
}
// 봉 증명으로 산 거래(dk.bt) 최근 15번 손익 합(원)
export function btRecent(trades = [], { mode = null, from = 0, n = BT.n } = {}) {
  const T = trades.filter(t => t?.via === 'desk' && t.dk?.bt && !t.hot && !t.gone && fin(t.pnl) && (!mode || t.mode === mode) && Date.parse(t.at) >= (from || 0)).sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-n);
  const sum = Math.round(T.reduce((a, t) => a + t.pnl, 0));
  return { n: T.length, sum, off: T.length >= n && sum < 0 };
}
export const btOffSay = sum => `🎯 유진 📚 봉 증명으로 산 최근 ${BT.n}번 합계 −${Math.abs(Math.round(sum)).toLocaleString()}원이라 봉 증명을 3일 안 씁니다 (진짜 기록 증명은 그대로)`;
// 자동 되돌리기 (ds.btOff · ds.btFrom) → { live, ch, say }
export function btTick(ds = {}, cfg = {}, trades = [], now = Date.now()) {
  let ch = false, say = '';
  if (ds.btOff && now >= (+ds.btOff.until || 0)) { ds.btWas = ds.btOff; delete ds.btOff; ds.btFrom = now; ch = true; }
  if (deskBtOf(cfg) === 'auto' && !ds.btOff) {
    const r = btRecent(trades, { mode: cfg?.mode || null, from: ds.btFrom || 0 });
    if (r.off) { ds.btOff = { at: now, until: now + BT.restMs, sum: r.sum, n: r.n }; ch = true; say = btOffSay(r.sum); }
  }
  return { live: deskBtOf(cfg) === 'auto' && !ds.btOff, ch, say };
}
// 봉 증명 다시 셀 때인가 (코인마다 6시간)
export const btDue = (ds = {}, m, now = Date.now()) => !(now - (+ds?.bt?.[m]?.at || 0) < BT.everyMs);
