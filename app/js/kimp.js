// 🌏 v175 김프 신호 (코드 · AI 0원 · 새 서버 없음)
//  코인마다 김프(%) = 빗썸 원화 가격 ÷ (바이낸스 달러(USDT) 가격 × 빗썸 USDT 원화 가격) − 1
//  · 빗썸: 엔진이 1분마다 받는 전체 시세(pollAll · 원화 코인 전부 한 번에, 100개씩)에서 읽음 → 요청 0
//  · 바이낸스: 1분에 한 번 전체 가격 한 번 (binance.js bnAll · /api/v3/ticker/price · 무게 4) · 실패하면 5분 쉼
//  지금 김프 · 15분·1시간 변화를 그 코인 자신과 시장 가운데 값(중앙값)으로 봄 (환율이 움직여도 가운데 값과의 차이는 안 흔들림)
//  그림자 신호 (점수판 줄 rk 칸 kpm·kp15·kp60·kf 로 남김 → 🧮 숫자표 · 하루 칸 · 증명):
//   · 🔺 김프 급등 (kf 1): 15분 새 김프가 가운데 값보다 spike%p↑ 더 뜀 → 증명되면 회의 후보에서 뺌 (4개 중 1개는 증거로 남김)
//   · 🌏 바이낸스 먼저 · 빗썸 늦음 (kf −1): 바이낸스 15분 +lagBn%↑ 인데 김프가 가운데 값보다 lagGap%p↓ 줄어듦 → 증명되면 회의 후보 앞으로
//  증명: 급등 코인이 같은 날 나머지보다 나쁨(날짜 짝 t ≤ −기준) / 늦은 코인이 같은 날 나머지보다 나음(t ≥ 기준 · 자체도 +) · 8일↑ · 20묶음↑ · 2번 연속
import { load, save } from './store.js';
import { riskCrit, probText } from './famcrit.js'; // 📋 v176 더 사게 하는 장치끼리 나눈 기준 · 켜진 뒤 시험 기간
import { rollRows, liveRows, poolC, pairOf, barCrit, leverStep, kstDay, pk } from './proof175.js';

const fin = Number.isFinite;
const rnd = (v, d) => (+(+v).toFixed(d)) || 0;
export const KP = { everyMs: 60e3, keepMin: 75, tolMin: 3, sane: 15, spike: 1.0, lagBn: 0.5, lagGap: 0.4, coolMs: 5 * 60e3, pxAgeMs: 15e3, frozenMin: 15, frozenN: 8, minCoins: 8, sample: 4, minDays: 8, minN: 20, pairMin: 4, maxOnDays: 30 };
export const KP_KEY = 'kimp175';
export const KP_MODES = ['auto', 'shadow', 'off'];
export const kpMode = cfg => (KP_MODES.includes(cfg?.kimpLever) ? cfg.kimpLever : 'auto');
const STABLE = new Set(['USDT', 'USDC', 'USDS', 'USDE', 'USD1', 'DAI', 'TUSD', 'FDUSD', 'PYUSD', 'BUSD', 'RLUSD']);

export function premiumPct(krw, usd, usdtKRW) {
  if (!(krw > 0 && usd > 0 && usdtKRW > 0)) return null;
  return (krw / (usd * usdtKRW) - 1) * 100;
}
export const median = a => { const b = (a || []).filter(fin).slice().sort((x, y) => x - y), n = b.length; return n ? (n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2) : null; };
// 한 순간: px {KRW-XXX: 원} · bn {XXX: 달러} → { at, usdt, p: {코인: 김프%}, med, bn: {코인: 달러} } (코인 minCoins 개 안 되면 null)
//  김프 ±sane% 밖은 뺌 (이름만 같은 다른 코인일 수 있음)
//  quiet: 이번 1분에 빗썸 체결이 없던 코인 {KRW-XXX: 1} (마지막 체결 가격이 몇 분 묵었을 수 있음 → 급등·늦음 표시 안 함)
export function premSnap(px, bn, at = Date.now(), quiet = null) {
  const usdt = +px?.['KRW-USDT'];
  if (!(usdt > 0)) return null;
  const p = {}, b = {};
  for (const [m, k] of Object.entries(px || {})) {
    if (!m.startsWith('KRW-')) continue;
    const s = m.slice(4); if (STABLE.has(s)) continue;
    const v = premiumPct(+k, +bn?.[s], usdt);
    if (v == null || Math.abs(v) > KP.sane) continue;
    p[m] = rnd(v, 3); b[m] = +bn[s];
  }
  const vs = Object.values(p);
  if (vs.length < KP.minCoins) return null;
  const q = quiet ? Object.fromEntries(Object.keys(p).filter(m => quiet[m]).map(m => [m, 1])) : {};
  return { at, usdt, p, med: rnd(median(vs), 3), bn: b, ...(Object.keys(q).length ? { q } : {}) };
}
let H = [];
export const _resetKimp = () => { H = []; kpInfo.at = 0; kpInfo.ok = 0; kpInfo.fail = 0; kpInfo.until = 0; kpInfo.err = ''; kpInfo.n = 0; };
export const kpInfo = { at: 0, ok: 0, fail: 0, until: 0, err: '', n: 0 };
export function kimpPush(s, keepMin = KP.keepMin) {
  if (!s) return;
  H.push(s);
  while (H.length && s.at - H[0].at > keepMin * 60e3) H.shift();
}
export const kimpHist = () => H;
const near = (hs, t) => { let best = null; for (const x of hs) { const d = Math.abs(x.at - t); if (d <= KP.tolMin * 60e3 && (!best || d < Math.abs(best.at - t))) best = x; } return best; };
// 코인 하나 숫자 → { p, pm, d15, d60, dm15, dm60, bn15, f } (지금 기록 없으면 null) · f: 1 김프 급등 · −1 바이낸스 먼저·빗썸 늦음 · 0 둘 다 아님
// 바이낸스 가격이 15분 넘게 한 번도 안 바뀜 → 거래 멈춤(BREAK)·상장 폐지된 짝의 얼어붙은 가격일 수 있음 → 김프 숫자 안 씀
export function bnFrozen(market, hs = H) {
  const cur = hs.at(-1); if (!cur || !(cur.bn?.[market] > 0)) return false;
  const win = hs.filter(x => cur.at - x.at <= KP.frozenMin * 60e3 + 30e3 && x.bn?.[market] > 0);
  return win.length >= KP.frozenN && cur.at - win[0].at >= (KP.frozenMin - 1) * 60e3 && win.every(x => x.bn[market] === cur.bn[market]);
}
export function premFeat(market, now = Date.now(), hs = H) {
  const cur = hs.at(-1);
  if (!cur || now - cur.at > 5 * 60e3 || !fin(cur.p[market])) return null;
  if (bnFrozen(market, hs)) return null;
  const a15 = near(hs, cur.at - 15 * 60e3), a60 = near(hs, cur.at - 60 * 60e3);
  const p = cur.p[market], pm = rnd(p - cur.med, 3);
  const ch = a => (a && fin(a.p[market]) ? { d: rnd(p - a.p[market], 3), dm: rnd(pm - (a.p[market] - a.med), 3) } : null);
  const c15 = ch(a15), c60 = ch(a60);
  const bn15 = a15 && a15.bn[market] > 0 && cur.bn[market] > 0 ? rnd((cur.bn[market] / a15.bn[market] - 1) * 100, 3) : null;
  let f = 0;
  const qt = !!(cur.q?.[market] || a15?.q?.[market]); // 빗썸 체결이 없던 1분 (묵은 가격) → 급등·늦음 표시 안 함
  if (qt) f = 0;
  else if (c15 && c15.dm >= KP.spike) f = 1;
  else if (c15 && fin(bn15) && bn15 >= KP.lagBn && c15.dm <= -KP.lagGap) f = -1;
  return { p, pm, d15: c15?.d ?? null, d60: c60?.d ?? null, dm15: c15?.dm ?? null, dm60: c60?.dm ?? null, bn15, f, ...(c15 ? {} : { warm: 1 }), ...(qt ? { qt: 1 } : {}) };
}
// 시장 전체 (카드용): 가운데 값 · 15분 변화 · 급등/늦음 코인 수
export function premMarket(now = Date.now(), hs = H) {
  const cur = hs.at(-1); if (!cur || now - cur.at > 5 * 60e3) return null;
  const a15 = near(hs, cur.at - 15 * 60e3), fs = Object.keys(cur.p).map(m => [m, premFeat(m, now, hs)]).filter(([, x]) => x);
  return { at: cur.at, n: fs.length, med: cur.med, med15: a15 ? rnd(cur.med - a15.med, 3) : null, usdt: cur.usdt, spike: fs.filter(([, x]) => x.f === 1).map(([m]) => m), lag: fs.filter(([, x]) => x.f === -1).map(([m]) => m),
    top: fs.sort((a, b) => (b[1].pm ?? 0) - (a[1].pm ?? 0)) };
}
// 1분마다 (엔진): 지금 빗썸 가격(px) + 바이낸스 전체 가격 → 기록 · 실패하면 KP.coolMs 쉼 → 받은 코인 수
//  at: 빗썸 시세를 받은 때 (기록 시각 = 빗썸 시각 · 바이낸스는 그 직후 받음) · quiet: 체결 없던 코인
export async function kimpPoll(px, fetchAll, now = Date.now(), at = now, quiet = null) {
  if (now < kpInfo.until || now - kpInfo.at < KP.everyMs - 2e3) return 0;
  kpInfo.at = now;
  try {
    const bn = await fetchAll({ now });
    const s = premSnap(px, bn, at, quiet);
    if (!s) throw new Error('김프를 계산할 코인이 모자람');
    kimpPush(s); kpInfo.ok = now; kpInfo.n = Object.keys(s.p).length;
    return kpInfo.n;
  } catch (e) { kpInfo.fail = now; kpInfo.until = now + KP.coolMs; kpInfo.err = String(e?.message || e).slice(0, 60); return 0; }
}
// 점수판 줄 rk 에 남길 숫자 (numbers.js 가 rk 칸 이름으로 읽음)
export const kpRk = x => (x ? { kp: x.p, kpm: x.pm, ...(fin(x.dm15) ? { kp15: x.dm15 } : {}), ...(fin(x.dm60) ? { kp60: x.dm60 } : {}), kf: x.f } : {});

// ── 증명 ────────────────────────────────────────────────────────────────
export const kpCell = p => { const f = p?.rk?.kf; return f === 1 ? ['s'] : f === -1 ? ['l'] : f === 0 ? ['o'] : []; };
kpCell.ai0 = true; // 🔧 v178: 김프는 AI 직원이 안 본 줄(ai0)도 씀 (벌점·가점이 회의 전 10개 후보 전부에 걸림 · 결과(xr)만 보고 점수와 무관)
// 급등 코인이 같은 날 나머지보다 나쁜가 (벌점)
//  🔧 v178 on: 벌점이 켜져 있는 동안 끄기 검사 (급등 코인은 sample 개 중 1개만 남아 증거가 1/4 → 날짜·묶음 기준도 1/4 · 날짜 짝은 pairMin)
//   (남긴 1개는 아무거나 고른 표본이라 평균은 그대로 맞음 · 수만 적음) → 증거가 모자라 벌점이 영영 안 꺼지는 일을 막음
export function penTest(days, from = null, on = false) {
  const S = poolC(days, ['s'], from), O = poolC(days, ['o'], from), vs = pairOf(S, O);
  const minD = on ? KP.pairMin : KP.minDays, minN = on ? Math.ceil(KP.minN / KP.sample) : KP.minN;
  const enough = S.B >= minD && S.n >= minN, crit = rnd(barCrit(vs.B), 2);
  const ok = enough && vs.B >= KP.minDays && vs.mean < 0 && vs.t != null && vs.t <= -crit;
  const bad = enough && vs.B >= KP.pairMin && !(vs.mean < 0);
  return { ok, bad, chk: { S: pk(S), O: pk(O), vs: vs.mean, vsB: vs.B, vsT: vs.t, crit, B: S.B, n: S.n, enough } };
}
// 바이낸스 먼저 · 빗썸 늦은 코인이 같은 날 나머지보다 나은가 (가점) · 자체도 + 여야 함
export function bonTest(days, from = null) {
  const L = poolC(days, ['l'], from), O = poolC(days, ['o'], from), vs = pairOf(L, O);
  const enough = L.B >= KP.minDays && L.n >= KP.minN, crit = rnd(riskCrit(vs.B, barCrit), 2), critL = rnd(riskCrit(L.B, barCrit), 2); // 📋 v176 가점(더 삼)만 전체 기준 · 벌점은 그대로
  const ok = enough && vs.B >= KP.minDays && vs.mean > 0 && vs.t != null && vs.t >= crit && L.mean > 0 && L.t != null && L.t >= critL;
  const bad = enough && (!(L.mean > 0) || (vs.B >= KP.pairMin && !(vs.mean > 0)));
  return { ok, bad, chk: { L: pk(L), O: pk(O), vs: vs.mean, vsB: vs.B, vsT: vs.t, crit, B: L.B, n: L.n } };
}
export const kpState = () => { try { const s = load(KP_KEY, null); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
// 10분마다: 닫힌 날 더하기 → 두 검사 → 바뀐 것 [{ lv: 'pen'|'bon', kind, mode, ... }]
export function kimpTick(cfg, list, now = Date.now()) {
  const mode = kpMode(cfg); if (mode === 'off') return { changes: [], st: kpState() };
  const st = kpState(), R = rollRows(list, st.days, st.last, now, kpCell), changes = [];
  st.days = R.days; st.last = R.last;
  for (const [lv, test] of [['pen', (d, f) => penTest(d, f, st.pen?.on === true)], ['bon', bonTest]]) {
    let { st: s, change } = leverStep(st[lv], R.days, test, now, lv === 'bon' ? ds => poolC(ds, ['l']) : null, lv === 'bon' ? `🌏 김프 ${lv}` : null); // 📋 v176 가점만 켠 뒤 시험 기간 · 🧮 심판은 더 사는 가점(bon)만 (벌점은 덜 사는 쪽 → 안 막음)
    // 🔧 v178: 벌점을 켠 지 maxOnDays 일이 넘었는데도 끄기 검사 증거가 모자라면 → 끄고 처음부터 다시 증명 (그동안 급등 코인도 다 기록돼 증거가 다시 쌓임)
    if (!change && lv === 'pen' && s.on && fin(s.at) && now - s.at > KP.maxOnDays * 86400e3 && s.chk && s.chk.enough === false) {
      const ld = R.days.at(-1)?.d || s.seen || null;
      change = { kind: 'close', why: 'age', ...s.chk }; Object.assign(s, { on: false, from: ld, up: 0, dn: 0, at: now });
    }
    if (change) s.why = change.why || null; // 📋 현황판: 왜 꺼졌는지 (age · prob · 끄기 검사)
    st[lv] = s; if (change) changes.push({ lv, mode, ...change });
  }
  if (changes.length) st.hist = [...changes.map(c => ({ at: now, day: kstDay(now), ...c })), ...(st.hist || [])].slice(0, 30);
  save(KP_KEY, st);
  return { changes, st };
}
export const kpOn = (cfg, lv, st = kpState()) => kpMode(cfg) === 'auto' && st?.[lv]?.on === true;
// 회의 후보에 적용 (엔진 · 증명 + ⚙ 자동일 때만): 벌점 → 급등 코인 뺌 (sample 개 중 1개는 증거로 남김) · 가점 → 늦은 코인을 앞으로
let sampleN = 0;
//  🟠 v228.43 soft: 빼지 않고 맨 뒤로 (kpSoft · 엔진이 주문 때 ×0.5) · 증거는 그대로 남음
export function kimpApply(picks, cfg, st = kpState(), soft = false) {
  let out = picks || [], cut = [], up = [], sf = [];
  if (kpOn(cfg, 'pen', st)) {
    if (soft) { sf = out.filter(p => p?.kp?.f === 1); for (const p of sf) p.kpSoft = 1; if (sf.length) out = [...out.filter(p => !sf.includes(p)), ...sf]; }
    else out = out.filter(p => { if (p?.kp?.f !== 1) return true; if (++sampleN % KP.sample === 0) { p.kpSample = 1; return true; } cut.push(p); return false; });
  }
  if (kpOn(cfg, 'bon', st)) { up = out.filter(p => p?.kp?.f === -1); if (up.length) out = [...up, ...out.filter(p => !up.includes(p))]; }
  return { picks: out, cut, up, soft: sf };
}
const sgn = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(rnd(v, 2))}`);
export function kpText(c) {
  if (c.why === 'prob') return probText('🌏 바이낸스 먼저 가점', c.pB, c.pm); // 📋 v176
  if (c.lv === 'pen') return c.kind === 'open' ? `🌏 김프 급등 코인 벌점 켬: 김프가 갑자기 뛴 코인이 같은 날 나머지보다 ${sgn(c.vs)}%p (${c.vsB}일 · t ${sgn(c.vsT)}) → 회의 후보에서 빼요 (4개 중 1개는 증거로 남김)` : (c.why === 'age' ? `🌏 김프 급등 벌점 끔: 켠 지 ${KP.maxOnDays}일이 넘었는데 끄기 검사 증거가 모자라 (급등 ${c.B}일 · ${c.n}묶음) → 예전대로 기록하며 처음부터 다시 증명` : `🌏 김프 급등 벌점 끔: 켠 뒤 나머지보다 ${sgn(c.vs)}%p → 예전대로`);
  return c.kind === 'open' ? `🌏 바이낸스 먼저 · 빗썸 늦은 코인 가점 켬: 같은 날 나머지보다 ${sgn(c.vs)}%p (${c.vsB}일 · t ${sgn(c.vsT)}) → 회의 후보 앞으로` : `🌏 바이낸스 먼저 가점 끔: 켠 뒤 나머지보다 ${sgn(c.vs)}%p → 예전대로`;
}
export const kpLine = x => (x ? `🌏 김프 ${sgn(x.p)}% (가운데 값보다 ${sgn(x.pm)}%p${fin(x.dm15) ? ` · 15분 ${sgn(x.dm15)}%p` : ''}${fin(x.dm60) ? ` · 1시간 ${sgn(x.dm60)}%p` : ''})${x.f === 1 ? ' 🔺 급등' : x.f === -1 ? ' 🌏 바이낸스 먼저·빗썸 늦음' : ''}` : '');
export { liveRows };
