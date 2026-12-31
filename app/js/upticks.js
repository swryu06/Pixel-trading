// 🧾 업비트 체결 쏠림 (하준 TAPE · 코드 · AI 0원 · 기록·그림자만 · 🚧 실전 문턱은 그대로)
//  왜: 업비트가 먼저 오른 선행 신호가 진짜 사는 힘인지 — 업비트 체결이 사는 쪽으로 쏠렸나 · 체결이 빨라졌나
//  받는 것: 업비트 공개 체결 /v1/trades/ticks?market=KRW-X&count=200 — 폰에서 바로만 (upbit.js upGet 'ticks' · 전달 서버 경로 없음)
//   못 받으면 업비트 체결만 쉼 (v170: 30초부터 두 배씩 · 최대 10분, 거절 4xx·429 는 10분) → 카드·한 줄 '못 받음' · 다른 일은 그대로
//  어떤 코인: 📈 업비트 선행 코인(UpbitLead.leads) 먼저 → 회의 후보 중 업비트 원화 마켓에 있는 코인 · 1분에 최대 3번 · 같은 코인은 30초 안에 다시 안 받음
//  숫자: ubBuy = 최근 3분 체결 금액 중 사는 쪽 % (ask_bid 'BID' = 사는 사람이 시장가로 산 체결 · 'ASK' = 파는 사람이 시장가로 판 체결)
//        ubPace = 최근 체결 속도(1분당 건수) ÷ 200건 전체 평균 속도 (최근 = 3분 · 200건이 9분보다 짧으면 그 3분의 1)
//  쓰는 곳: 🚧 문턱 기록(업비트·바이낸스 선행) ub { b, p } · 회의 후보 pick.ubt → 🧮 숫자표 ubBuy · ubPace (점수판 rk ubb · ubp)
//  그림자: 업비트 선행마다 'ubBuy ≥ U 였다면'(U = 50·55·60·65·70 고정) — 통과 신호 중 U 아래를 걸렀다면 · 막은 신호 중 U 이상 — 30분 뒤 결과(호가·왕복 비용 뺌)
//   U 는 증명된 뒤에만 고름 (같은 코인 60분 = 한 묶음 · 20묶음↑ · 8일↑(🔍 다인 감사와 같음) · t ≥ 기준(p 0.01÷5) · 앞뒤 절반 + · 안 자른 평균 +
//    · 같은 날 남긴 신호(b ≥ U)보다 나빴음도 t ≥ 같은 기준 · 하루 한 번 2번 연속) — 카드에만 · 실전 문턱은 안 바뀜
//   증명 재료는 따로 짧게 모음 'ubLog' [시각, 코인, 체결 쏠림 b, 30분 뒤 − 호가 차이 %] (업비트 선행 · 통과 · 채점된 것만 · 최근 400건 ≈ 1.6만 자):
//    🚧 기록은 모든 신호 300건뿐이라 (하루 30건이 넘으면 10일이 안 됨) 증명 날짜가 모자라던 것
import { upGet, upDownUntil, UPBIT } from './upbit.js';
import { load, save } from './store.js';
import { upGateLog, netOf } from './upgate.js';
import { laneProof } from './themelane.js';
import { kstDay, tCrit } from './inspect.js';
import { isScalp } from './sim.js';

export const UBT = Object.freeze({ winMin: 3, ttlSec: 30, perMin: 3, minTrades: 5, minPaceN: 10, meetMaxAgeSec: 90, histMax: 300, grid: Object.freeze([50, 55, 60, 65, 70]),
  clusterMin: 60, lo: -2, hi: 2.5, minN: 20, minDays: 8, p: 0.01, looks: 2, logKeep: 400 });
const fin = Number.isFinite;
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const r1 = x => Math.round(x * 10) / 10;

// ── 계산 (순수): 업비트 체결 목록 → { buy, pace, n(3분 건수), N(받은 건수), at } | null
//  기준 시각 = max(지금, 가장 새 체결) (폰 시계가 조금 늦어도 새 체결을 안 버림)
export function ubOf(j, now = Date.now(), P = UBT) {
  const ts = (Array.isArray(j) ? j : []).map(k => ({ t: +k?.timestamp, v: +k?.trade_price * +k?.trade_volume, s: k?.ask_bid })).filter(k => k.t > 0 && k.v > 0 && fin(k.v) && (k.s === 'BID' || k.s === 'ASK'));
  if (!ts.length) return null;
  let newest = -Infinity, oldest = Infinity;
  for (const k of ts) { if (k.t > newest) newest = k.t; if (k.t < oldest) oldest = k.t; }
  const end = Math.max(now, newest), win = ts.filter(k => k.t >= end - P.winMin * 60e3);
  const sum = xs => xs.reduce((s, k) => s + k.v, 0), tot = sum(win);
  const buy = win.length >= P.minTrades && tot > 0 ? Math.round(sum(win.filter(k => k.s === 'BID')) / tot * 100) : null;
  const span = (end - oldest) / 60e3;
  let pace = null;
  if (ts.length >= P.minPaceN && span >= 0.5) {
    const w = Math.min(P.winMin, span / 3), n = ts.filter(k => k.t >= end - w * 60e3).length;
    pace = r1((n / w) / (ts.length / span));
  }
  return { buy, pace, n: win.length, N: ts.length, at: now };
}
export const ubRow = v => (v && (fin(v.buy) || fin(v.pace)) ? { ...(fin(v.buy) ? { b: v.buy } : {}), ...(fin(v.pace) ? { p: v.pace } : {}) } : null);

// ── 받기 · 캐시 (코인마다 30초) · 1분에 최대 3번 (선행 코인 · 회의 후보 함께 셈) ──
const cache = new Map(), inflight = new Map();
let hist = [];
const stat = { ok: 0, fail: 0, err: '' };
export function _resetUbt() { cache.clear(); inflight.clear(); hist = []; stat.ok = 0; stat.fail = 0; stat.err = ''; }
export const ubtBudget = (now = Date.now(), P = UBT) => hist.filter(t => now - t < 60e3 && t <= now + 5e3).length < P.perMin;
// 받아 둔 값 (maxAgeSec 안 · 못 받은 기록이면 null)
export function ubtNow(m, now = Date.now(), maxAgeSec = UBT.ttlSec) {
  const c = cache.get(m);
  return c?.v && now - c.at <= maxAgeSec * 1e3 && c.at <= now + 5e3 ? c.v : null;
}
const fresh = (m, now, P = UBT) => { const c = cache.get(m); return !!c && now - c.at <= P.ttlSec * 1e3 && c.at <= now + 5e3; };
export const ubtBusy = m => inflight.has(m);
export const ubtWait = m => inflight.get(m) || null;
// 한 코인 받기: 30초 안에 받았으면 그 값 · 받는 중이면 그 약속 · 쉼(최근 실패) · 1분 한도면 null (기다리지 않음)
export function ubtFetch(m, cfg = {}, { fetchImpl, now = Date.now(), P = UBT } = {}) {
  if (!/^KRW-[A-Z0-9]{1,12}$/.test(String(m))) return Promise.resolve(null);
  if (fresh(m, now, P)) return Promise.resolve(cache.get(m).v);
  if (inflight.has(m)) return inflight.get(m);
  if (upDownUntil('ticks') > now || !ubtBudget(now, P)) return Promise.resolve(null);
  hist = [...hist.filter(t => now - t < 3600e3), now].slice(-P.histMax);
  const p = upGet('ticks', m, cfg, { ...(fetchImpl ? { fetchImpl } : {}), now }).then(({ j }) => {
    const v = ubOf(j, now, P);
    cache.set(m, { at: now, v }); stat.ok = Math.max(stat.ok, now);
    return v;
  }).catch(e => {
    cache.set(m, { at: now, v: null }); stat.fail = Math.max(stat.fail, now); stat.err = String(e?.message || e).slice(0, 80);
    return null;
  }).finally(() => { inflight.delete(m); });
  inflight.set(m, p);
  for (const [k, c] of cache) if (now - c.at > 3600e3) cache.delete(k); // 한 시간 지난 건 버림
  return p;
}
// 받을 코인 (순서 = 우선): 선행 코인 → 회의 후보 · 업비트 원화 마켓만 · BTC 뺌 · 30초 안에 받았거나 받는 중이면 뺌
export function ubtTargets(leads = [], cands = [], has = () => true, now = Date.now(), P = UBT) {
  const out = [];
  for (const m of [...leads, ...cands]) if (m && m !== 'KRW-BTC' && has(m) && !out.includes(m) && !fresh(m, now, P) && !inflight.has(m)) out.push(m);
  return out;
}
// 상태: 'ok' 받는 중 · 'down' 못 받음(쉼) · 'idle' 아직 안 받음
export function ubtStatus(now = Date.now()) {
  const down = upDownUntil('ticks') > now, last = stat.ok || stat.fail;
  return { s: down || (stat.fail && stat.fail >= stat.ok) ? 'down' : stat.ok ? 'ok' : 'idle', ok: stat.ok || null, fail: stat.fail || null, err: stat.err, n1h: hist.filter(t => now - t < 3600e3).length, last: last || null, down };
}

// ── 그림자 (🚧 기록 · 업비트 선행만 · 순수) ───────────────────────────────────
// 줄: 업비트 선행 · 30분 뒤 채점됨 · 체결 쏠림 있음 → x = 30분 뒤 − 호가 차이 − 왕복 비용 (📡 넓힌 감시 성적과 같은 값)
export function ubRows(list = upGateLog(), rtPct = 0.2) {
  return (list || []).filter(e => (e?.kind || 'upbit') === 'upbit' && typeof e.ret === 'number' && fin(e.ub?.b) && fin(e.at)).map(e => ({ at: e.at, m: e.m, ok: !!e.ok, b: e.ub.b, x: netOf(e) - rtPct }));
}
const grp = xs => ({ n: xs.length, mean: xs.length ? +mean(xs.map(r => r.x)).toFixed(2) : null, win: xs.length ? Math.round(xs.filter(r => r.x > 0).length / xs.length * 100) : null });
// U 마다: keep(통과 중 b ≥ U = 걸렀어도 남음) · cut(통과 중 b < U = 걸렀을 것) · save(막음 중 b ≥ U = 풀었을 것)
export function ubArms(list = upGateLog(), rtPct = 0.2, P = UBT) {
  const rows = ubRows(list, rtPct), pass = rows.filter(r => r.ok), block = rows.filter(r => !r.ok);
  return { n: rows.length, pass: grp(pass), block: grp(block), arms: P.grid.map(u => ({ u, keep: grp(pass.filter(r => r.b >= u)), cut: grp(pass.filter(r => r.b < u)), save: grp(block.filter(r => r.b >= u)) })) };
}
// 증명 재료 모으기 'ubLog' (짧은 줄 [at, m, b, n] · n = 30분 뒤 − 호가 차이 · 왕복 비용은 볼 때 뺌): 🚧 기록에서 업비트 선행 · 통과 · 채점 · 체결 쏠림 있는 것
export const UB_LOG = 'ubLog';
export const ubLog = () => { try { const l = load(UB_LOG, []); return Array.isArray(l) ? l.filter(r => Array.isArray(r) && fin(r[0]) && fin(r[2]) && fin(r[3])) : []; } catch { return []; } };
export function ubFold(list = upGateLog(), P = UBT) {
  const l = ubLog(), seen = new Set(l.map(r => `${r[0]}|${r[1]}`));
  let add = 0;
  for (const e of list || []) {
    if ((e?.kind || 'upbit') !== 'upbit' || !e.ok || typeof e.ret !== 'number' || !fin(e.ub?.b) || !fin(e.at)) continue;
    const k = `${e.at}|${e.m}`; if (seen.has(k)) continue;
    const n = netOf(e); if (!fin(n)) continue;
    seen.add(k); l.push([e.at, e.m, e.ub.b, n]); add++;
  }
  if (!add) return l;
  const out = l.sort((a, b) => a[0] - b[0]).slice(-P.logKeep);
  save(UB_LOG, out);
  return out;
}
// 거르기 증명: 통과 중 b < U 를 걸렀다면 아낀 몫 (= −x) · 같은 코인 60분 = 한 묶음 · 기준 p = 0.01 ÷ U 수 (여러 U 중 고르니 더 엄격히)
//  + 대조: 같은 한국 날짜에 남긴 것(b ≥ U) − 거른 것(b < U) 의 날짜 평균 > 0 · t ≥ 같은 기준 · 날짜 8일↑
//   (통과 신호 전체가 비용 뺀 뒤 손해면 어느 U 든 '거른 것 손해'는 늘 맞음 → ubBuy 가 정말 가르는지는 남긴 것과 비교해야 앎)
//  log: ubLog 줄 (🚧 기록에서 밀려난 옛 신호까지) — 같은 시각·코인은 한 번만
const ubClus = (rows, P = UBT) => {
  const open = {}, cl = [];
  for (const r of rows.slice().sort((a, b) => a.at - b.at)) {
    const c = open[r.m];
    if (c && r.at - c.last < P.clusterMin * 60e3) { c.xs.push(r.x); c.last = r.at; } else cl.push(open[r.m] = { t: r.at, last: r.at, xs: [r.x] });
  }
  return cl.map(c => ({ t: c.t, x: mean(c.xs.map(x => clamp(x, P.lo, P.hi))), y: mean(c.xs) })); // x: 자른 평균 (비용 뺀 30분 뒤)
};
const byKst = cl => { const m = new Map(); for (const c of cl) { const d = kstDay(c.t), a = m.get(d); if (a) a.push(c.x); else m.set(d, [c.x]); } return m; };
const sdv = a => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
export function ubProof(list = upGateLog(), rtPct = 0.2, u = 60, P = UBT, log = []) {
  const all = ubRows(list, rtPct).filter(r => r.ok), seen = new Set(all.map(r => `${r.at}|${r.m}`));
  for (const x of log || []) if (Array.isArray(x) && !seen.has(`${x[0]}|${x[1]}`)) { seen.add(`${x[0]}|${x[1]}`); all.push({ at: x[0], m: x[1], ok: true, b: x[2], x: x[3] - rtPct }); }
  const cut = ubClus(all.filter(r => r.b < u), P), keep = ubClus(all.filter(r => r.b >= u), P), p = P.p / P.grid.length;
  const g = laneProof(cut.map(c => ({ t: c.t, w: -c.x, y: -c.y })), P, p);
  const dk = byKst(keep), dc = byKst(cut), ds = [...dc.keys()].filter(d => dk.has(d)).sort().map(d => mean(dk.get(d)) - mean(dc.get(d)));
  const B = ds.length, m = B ? mean(ds) : null, se = B >= 2 ? sdv(ds) / Math.sqrt(B) : null;
  const t = m == null || B < 2 ? null : se > 0 ? clamp(m / se, -99, 99) : m > 0 ? 99 : m < 0 ? -99 : 0, crit = B >= 2 ? tCrit(p, B - 1) : null;
  const vsOk = B >= P.minDays && t != null && crit != null && t >= crit && m > 0;
  return { ...g, vsB: B, vs: m == null ? null : +m.toFixed(3), vsT: t == null ? null : +t.toFixed(2), vsCrit: crit, vsOk, ok: g.ok && vsOk };
}
// 하루 한 번 (한국 날짜가 바뀐 뒤 첫 확인): 증명된 U 중 대조 t(남긴 것 − 거른 것)가 가장 큰 것 · 같은 U 가 2번 연속이면 고름(고정) — 저장 'ubArm' { u, at, cand, looks, day }
//  이미 고른 U 는 그대로 (실전 문턱엔 안 씀 · 카드에만)
export const ubArmState = () => { const s = load('ubArm', null); return s && typeof s === 'object' ? s : {}; };
export function ubDaily(list = upGateLog(), rtPct = 0.2, now = Date.now(), P = UBT) {
  const st = ubArmState(), today = kstDay(now);
  if (fin(st.u)) return st;
  let log = [];
  try { log = ubFold(list, P); } catch { log = []; } // 5분마다 모음 (🚧 기록에서 밀려나기 전에)
  if (st.day === today) return st;
  const best = P.grid.map(u => ({ u, g: ubProof(list, rtPct, u, P, log) })).filter(x => x.g.ok).sort((a, b) => b.g.vsT - a.g.vsT || b.g.t - a.g.t)[0];
  const looks = best && best.u === st.cand ? (st.looks || 0) + 1 : best ? 1 : 0;
  const nx = { day: today, cand: best?.u ?? null, looks, ...(best && looks >= P.looks ? { u: best.u, at: now } : {}) };
  save('ubArm', nx);
  return nx;
}

// ── 카드 · 한 줄 ─────────────────────────────────────────────────────────────
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pc = v => (v == null || !fin(v) ? '—' : (v > 0 ? '+' : '') + v + '%');
const scl = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
const kt = ms => (fin(ms) ? new Date(ms + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ') : '—');
const stKo = s => (s.s === 'down' ? '못 받음' : s.s === 'ok' ? '✓ 받는 중' : '대기');
export function ubKit(cfg = {}, now = Date.now(), list = upGateLog()) {
  if (cfg.upbit === false) return ['⚙ 끔 (📈 업비트)', ''];
  const s = ubtStatus(now), a = ubArms(list, 0.2), st = ubArmState(), lead = list.filter(e => (e.kind || 'upbit') === 'upbit' && e.ub).length;
  return [stKo(s), `선행 기록 ${lead}건${a.n ? ` · 채점 ${a.n}건` : ''}${fin(st.u) ? ` · U ${st.u} 증명됨(그림자)` : ''}${s.s === 'down' && s.err ? ` · ${s.err.slice(0, 30)}` : ''}`];
}
// 🚧 카드 아래 한 칸 (업비트 선행): 상태 · U 마다 n / 평균 / 승률
export function ubCard(list = upGateLog(), rtPct = 0.2, cfg = {}, now = Date.now()) {
  if (cfg.upbit === false) return '<p class="note">🧾 업비트 체결 쏠림: 📈 업비트가 ⚙에서 꺼져 있어 안 받아요.</p>';
  const s = ubtStatus(now), a = ubArms(list, rtPct), st = ubArmState();
  const head = `<p class="note">🧾 업비트 체결 쏠림 (하준): ${esc(stKo(s))}${s.last ? ` · 마지막 ${kt(s.last)}` : ''} · 최근 1시간 ${s.n1h}번${s.s === 'down' && s.err ? ` · ${esc(s.err.slice(0, 60))}` : ''}<br>업비트 선행마다 업비트 체결 중 사는 쪽 %(ubBuy)를 같이 적고, "ubBuy ≥ U 였다면" 결과를 봐요 (30분 뒤 · 호가·왕복 비용 뺌). 실전 문턱은 안 바뀌어요.</p>`;
  if (!a.n) return head + '<p class="empty">아직 체결 쏠림이 적힌 채점된 선행 신호가 없어요.</p>';
  const c = g => `${g.n}건 <b class="${scl(g.mean)}">${pc(g.mean)}</b> · 승률 ${g.win ?? '—'}%`;
  const rows = a.arms.map(x => `<tr${x.u === st.u ? ' class="up"' : ''}><td>${x.u}%</td><td>${c(x.keep)}</td><td>${c(x.cut)}</td><td>${c(x.save)}</td></tr>`).join('');
  const pick = fin(st.u) ? `✓ U ${st.u}% 증명됨 (${kt(st.at)} · 그림자만: 실전 문턱 그대로)` : st.cand != null ? `🔎 U ${st.cand}% 확인 중 (${st.looks || 0}/${UBT.looks}번)` : `U 아직 안 고름 (걸렀을 신호가 ${UBT.minN}묶음·${UBT.minDays}일↑ 쌓이고, 기준 t 를 넘게 손해였고, 같은 날 남긴 신호보다도 기준 t 를 넘게 나빴을 때만)`;
  const lose = a.pass.n >= UBT.minN && a.pass.mean < 0 && a.arms.every(x => !x.keep.n || x.keep.mean < 0) ? `<p class="note">⚠ 업비트 선행 통과 신호가 어느 U 로 남겨도 비용 뺀 뒤 손해 (전체 ${pc(a.pass.mean)}) — 거르기 문제가 아니라 업비트 선행 길 자체가 손해예요. '거른 것 손해'만으로는 U 를 안 골라요 (남긴 신호보다 나빴을 때만).</p>` : '';
  return head + lose + `<p class="note">통과 ${c(a.pass)} · 막음 ${c(a.block)}</p><table class="sb"><tr><th>U</th><th>통과 중 U 이상 (남김)</th><th>통과 중 U 미만 (걸렀을 것)</th><th>막음 중 U 이상 (풀었을 것)</th></tr>${rows}</table><p class="note">${esc(pick)}</p>`;
}

// ── 엔진 메서드 (Object.assign(Engine.prototype, …)) · 어떤 오류도 매매로 안 던짐 · 기다리지 않음 ──
export const methods = {
  // tick 이 업비트 15초 시세 뒤에 부름: 선행 코인 → 회의 후보 순으로 1분 한도 안에서 받기 시작 (기다리지 않음)
  ubtTick(now = Date.now()) {
    try {
      if (this.cfg.upbit === false || !isScalp(this.cfg) || !this.up?.markets?.size) return 0;
      const has = m => this.up.markets.has(m), leads = this.up.leads(now).map(l => l.market);
      const want = now - (this.ubtWantAt || 0) <= 5 * 60e3 ? this.ubtWant || [] : [];
      let n = 0;
      for (const m of ubtTargets(leads, want, has, now)) { if (!ubtBudget(now)) break; ubtFetch(m, this.cfg, { now, fetchImpl: this.ubFetch }).catch(() => null); n++; }
      return n;
    } catch { return 0; }
  },
  // 🚧 문턱에서 그 코인 하나 (기다리지 않음): 30초 안 값이 없으면 받기 시작만
  ubtKick(m, now = Date.now()) {
    try { if (this.cfg.upbit === false || !this.up?.markets?.has(m)) return null; ubtFetch(m, this.cfg, { now, fetchImpl: this.ubFetch }).catch(() => null); return ubtWait(m); } catch { return null; }
  },
  // 🚧 기록에 남길 값 (30초 안 · 없으면 null)
  ubtRowOf(m, now = Date.now()) { try { return ubRow(ubtNow(m, now)); } catch { return null; } },
  // 🚧 기록 뒤 도착하면 그 줄에 채움 (그 신호 30초 안에 받기 시작한 값만)
  ubtLate(at, m) {
    try {
      const p = ubtWait(m);
      if (!p) return false;
      p.then(v => { const r = ubRow(v); if (r && v.at - at <= UBT.ttlSec * 1e3) markUb(at, m, r); }).catch(() => {});
      return true;
    } catch { return false; }
  },
  // 회의 후보에 붙임: 90초 안 값은 바로 · 없으면 받기 시작(1분 한도 안) → 도착하면 그 후보에 붙임 (회의를 기다리게 하지 않음)
  ubtPick(picks, now = Date.now()) {
    try {
      if (this.cfg.upbit === false || !this.up?.markets?.size || !Array.isArray(picks)) return 0;
      const on = picks.filter(p => p?.market && this.up.markets.has(p.market)).slice(0, UBT.perMin);
      this.ubtWant = on.map(p => p.market); this.ubtWantAt = now;
      let n = 0;
      for (const p of on) {
        const v = ubtNow(p.market, now, UBT.meetMaxAgeSec);
        if (v) { p.ubt = v; n++; continue; }
        ubtFetch(p.market, this.cfg, { now, fetchImpl: this.ubFetch }).then(x => { if (x && !p.ubt) p.ubt = x; }).catch(() => {});
      }
      return n;
    } catch { return 0; }
  },
};
// 🚧 기록 한 줄에 체결 쏠림 채움 (같은 시각·코인 · 이미 있으면 그대로)
export function markUb(at, m, r) {
  try {
    const l = upGateLog(), e = l.find(x => x.at === at && x.m === m);
    if (!e || e.ub) return false;
    e.ub = r; save('upGate', l); return true;
  } catch { return false; }
}
