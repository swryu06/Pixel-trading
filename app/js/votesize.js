// 🗳 v226.12 다수결 크기 조절 + ⚖ 갈리면 AI로 (코드 · 그림자 먼저 · 그림자에선 AI 0원)
//  표 = 🤝 합의실(consensus.js) 정의 그대로: 분석 직원이 토론 전에 서로 안 보고 낸 숫자 > 0 = 찬성(산다) · < 0 = 반대 · 0 = 표 안 냄
//   찬성 k · 표 낸 직원 nv (0 은 안 셈) · 6명 기준으로 비례: 찬성 비율 = k / nv
//  A. 🗳 다수결 크기 (승우가 이미 BUY 한 매수만): 찬성 비율 ≥ 5/6 → ×1.15 · 6명 이상 표를 내고 전원 찬성 → ×1.2
//     3/6~4/6 → ×1 · ≤ 2/6 → ×0.7 · 표 낸 직원 3명 미만 · 숫자 없음 → 안 바꿈 (×1)
//     크기 한도 그대로: 키울 때 최종 배수는 max(지금 배수, 1) 위로 안 감 (✖ 조합과 같음) · 손실 한도·한 종목 한도·현금(sizePlan) 안 · 보유 수 그대로
//     그림자: 실제 금액 그대로 · 거래마다 '조절했다면' 손익(비용 뺀 실제 손익 × 배수)을 기록
//  B. ⚖ 갈리면 AI로: 🤖 승우 코드 판정(skip)인데 표가 크게 갈림 →
//     · buyLo: 코드 매수(도현 BUY + 리스크 팀 셋 다 찬성)인데 찬성 비율 ≤ 2/6
//     · holdHi: 코드 보류(리스크 팀 둘↑ 반대)인데 도현 BUY 이고 찬성 비율 ≥ 5/6
//     그림자: '켜졌다면 진짜 승우(AI)에게 넘겼음'과 코드 결정만 기록 (AI 안 부름) · 하루 몇 번 · 늘 AI 비용 어림
//  C. 증명 (하루 한 번 · 2번 연속 · 풀리면 끄고 그 뒤 날짜로만 다시)
//     A: 날짜 8일↑ · 크기가 실제로 달랐을 거래 30개↑ · 날짜 합 평균 > 0 · t ≥ 📋 전체 기준(riskCrit · 크기 키우는 장치라 묶음 기준)
//        · 앞뒤 절반 모두 + · 가장 좋은 코인 하나 / 가장 좋은 날 하나를 빼도 합 + (한 코인·하루에 몰린 우연 거름)
//     B: 코드 매수 거래 중 갈린 것 15개↑ · 5일↑ · 안 갈린 것 15개↑ · 갈린 쪽 평균 < 안 갈린 쪽 · Welch t ≤ −2
//        · 가장 나쁜 코인 하나 / 가장 나쁜 날 하나를 빼도 갈린 쪽이 더 나쁨
//  🟢 v228.222 (대표님 결정) 다수결 크기 ⚙ 'live' = 증명을 안 기다리고 바로 실전 (기본) · 실전에서 크기가 달라진 최근 20건이 조절 안 한 것보다 나쁘면 3일 그림자 → 그 뒤 거래로 다시
//     ⚙ voteSize · voteEsc: 그림자(기본) · 자동(증명되면 실전) · 끔
import { refOk, refDay } from './labrf.js'; // 🧮 v228.92 증명 심판 (보류면 닫힌 그대로 · 다음 날 다시)
import { load, save } from './store.js';
import { dayT, barCrit, kstDay } from './scorebar.js';
import { riskCrit } from './famcrit.js';

const fin = Number.isFinite;
const rnd = (v, d) => (+(+v).toFixed(d)) || 0;
export const VS = Object.freeze({ hi: 1.15, all: 1.2, lo: 0.7, base: 6, hiK: 5, loK: 2, minVoters: 3, minDays: 8, minN: 30, looks: 2, escMinN: 15, escMinDays: 5, escT: 2, aceKrw: 60, keep: 500, stKey: 'voteState', escKey: 'voteEsc' });
export const VS_MODES = ['auto', 'shadow', 'off'];
export const VZ_MODES = ['live', ...VS_MODES];
export const vsMode = cfg => (VZ_MODES.includes(cfg?.voteSize) ? cfg.voteSize : 'shadow');
export const escMode = cfg => (VS_MODES.includes(cfg?.voteEsc) ? cfg.voteEsc : 'shadow');
export const VS_MODE_KO = { live: '실전', auto: '자동', shadow: '그림자', off: '끔' };

// ── 표 (순수) ───────────────────────────────────────────────────────────
// 합의(csVote 결과 · dirs) 또는 점수판 줄(cnK · cnV) → { k, nv } | null
export function voteOf(x) {
  if (!x || typeof x !== 'object') return null;
  if (Array.isArray(x.dirs)) { const ds = x.dirs.filter(d => fin(d)); if (ds.length !== x.dirs.length) return null; return { k: ds.filter(d => d > 0).length, nv: ds.filter(d => d !== 0).length }; }
  const k = x.cnK ?? x.k, nv = x.cnV ?? x.nv;
  if (!fin(k) || !fin(nv) || k < 0 || nv < 0 || k > nv) return null;
  return { k: Math.round(k), nv: Math.round(nv) };
}
// 표 → 배수 (순수) · null = 표가 모자라 안 바꿈
export function vsMult(v) {
  const k = v?.k, nv = v?.nv;
  if (!fin(k) || !fin(nv) || nv < VS.minVoters || k < 0 || k > nv) return null;
  const k6 = k / nv * VS.base;
  const x = k === nv && nv >= VS.base ? VS.all : k6 >= VS.hiK - 1e-9 ? VS.hi : k6 <= VS.loK + 1e-9 ? VS.lo : 1;
  return { x, k, nv, k6: rnd(k6, 2) };
}
// 🔧 v228.259 꼬리표는 설정대로: 실전인데 크기가 ×1 로 끝났다고 '그림자'라고 쓰던 것 고침
export const vsTag = (cfg, s = vsState(), now = Date.now()) => (sizeLive(cfg, s, now) ? '실전' : vsMode(cfg) === 'live' ? '최근 20건 손해로 3일 쉼' : '그림자');
// 승우 note 한 줄: '🗳 5/6 찬성 → 크기 ×1.15 (그림자)'
export const vsText = (m, live = false, buy = true) => (!m ? '' : `🗳 ${m.k}/${m.nv} 찬성${buy ? ` → 크기 ×${m.x} (${live ? '적용' : '그림자'})` : ''}`);

// 크기 맞추기 (순수): krw 지금 금액 · x 배수 · planAt(k) → sizePlan 결과(거절이면 null)
//  → { krwN(조절했다면 금액), r(실제 비율), sz(실전에서 쓸 sizePlan 결과 | null) }
export function vsFit(x, krw, planAt) {
  if (!(krw > 0) || !fin(x) || x === 1) return { krwN: krw, r: 1, sz: null };
  let a = null; try { a = planAt(x); } catch { a = null; }
  if (!a || !(a.krw > 0) || a.reject) return { krwN: krw, r: 1, sz: null }; // 최소 주문 등으로 못 맞추면 그대로
  const cap = x > 1 ? Math.floor(krw * x + 1e-6) : krw, kn = Math.min(a.krw, cap);
  if (x > 1 ? kn <= krw : kn >= krw) return { krwN: krw, r: 1, sz: null }; // 한도·바닥 때문에 금액이 같음
  return { krwN: kn, r: Math.floor(kn / krw * 1000) / 1000, sz: kn === a.krw ? a : { ...a, krw: kn, ...(fin(a.maxLossKRW) ? { maxLossKRW: Math.round(a.maxLossKRW * kn / a.krw) } : {}) } };
}

// ⚖ 갈림 (순수): code 코드 판정 · z 도현 판정 · v 표 → 'buyLo' | 'holdHi' | null
export function escOf(code, z, v) {
  const d = code?.decision, k = v?.k, nv = v?.nv;
  if (!d || !fin(k) || !fin(nv) || nv < VS.minVoters || k < 0 || k > nv) return null;
  const k6 = k / nv * VS.base;
  if (d === 'BUY' && k6 <= VS.loK + 1e-9) return 'buyLo';
  if (d === 'HOLD' && z?.verdict === 'BUY' && k6 >= VS.hiK - 1e-9) return 'holdHi';
  return null;
}
export const ESC_KO = { buyLo: '코드 매수인데 찬성 적음', holdHi: '코드 보류인데 찬성 많음' };
// 🔧 v226.12 검사: 증명(escProof)은 코드 매수(buyLo) 성적만 봄 → 실전으로 AI 에게 넘기는 건 buyLo 만 · holdHi 는 늘 기록만 (AI 0원 · 보류가 매수로 안 바뀜)
export const ESC_LIVE = new Set(['buyLo']);
export const escUp = (e, cfg, s) => !!e && ESC_LIVE.has(e) && escLive(cfg, s);

// ── 저장 ────────────────────────────────────────────────────────────────
export const vsState = () => { try { const s = load(VS.stKey, null); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
export const escLog = () => { try { const a = load(VS.escKey, []); return Array.isArray(a) ? a : []; } catch { return []; } };
export function logEsc(rec, now = Date.now()) { try { const a = escLog(); a.push({ at: now, ...rec }); save(VS.escKey, a.slice(-VS.keep)); } catch { /* 기록만 */ } }
export const VL = Object.freeze({ n: 20, offMs: 3 * 86400e3 });
export const vsRest = (s = vsState(), now = Date.now()) => (fin(s?.l?.until) && now < s.l.until ? s.l.until : 0);
export const sizeLive = (cfg, s = vsState(), now = Date.now()) => (vsMode(cfg) === 'live' ? !vsRest(s, now) : vsMode(cfg) === 'auto' && s?.a?.on === true);
// 🛑 'live' 브레이크 (순수): 실전에서 크기가 달라진 거래(쉰 뒤 것만) 최근 20건 · 조절해서 더 번 몫의 합 < 0 → { sum, until }
export function vsBrake(cfg, trades, s = {}, now = Date.now()) {
  if (vsMode(cfg) !== 'live' || vsRest(s, now)) return null;
  const xs = (trades || []).filter(t => t?.vs?.live && inMode(t, cfg?.mode || null) && Date.parse(t.at) >= (s?.l?.until || 0)).map(vsDelta).filter(Boolean).slice(-VL.n);
  const sum = rnd(xs.reduce((a, x) => a + x.d, 0), 3);
  return xs.length >= VL.n && sum < 0 ? { sum, until: now + VL.offMs } : null;
}
export const escLive = (cfg, s = vsState()) => escMode(cfg) === 'auto' && s?.b?.on === true;

// ── 증명 (순수) ─────────────────────────────────────────────────────────
const good = t => t && fin(t.pnl) && fin(t.pct) && !t.orphan && !t.gone;
// 🔧 v226.12 검사: 다른 증명처럼 지금 방식(cfg.mode: 모의·실전·수동) 거래만 (mode 없으면 전부)
const inMode = (t, mode) => !mode || t?.mode === mode;
const dayOf = t => kstDay(Date.parse(t.at));
// 거래 하나: 조절했다면 더 번 몫 (기준 금액 대비 %) · 손익은 수수료·미끄러짐까지 뺀 실제 손익
//  그림자: 실제 = 기준 금액 → 조절 = 손익 × r · 실전: 실제 = 조절 금액 → 기준 = 손익 ÷ r
export function vsDelta(t) {
  const r = +t?.vs?.r; if (!good(t) || !fin(r) || r <= 0 || r === 1) return null;
  return { d: rnd(t.pct * (r - 1), 4), krw: rnd(t.vs.live ? t.pnl * (1 - 1 / r) : t.pnl * (r - 1), 2), base: rnd(t.vs.live ? t.pnl / r : t.pnl, 2), nudge: rnd(t.vs.live ? t.pnl : t.pnl * r, 2) };
}
const sumBy = (xs, key) => { const m = new Map(); for (const x of xs) m.set(key(x), (m.get(key(x)) || 0) + x.d); return m; };
export function vsProof(trades, from = null, mode = null) {
  const xs = [];
  for (const t of trades || []) { if (!t?.vs || !inMode(t, mode)) continue; const dd = vsDelta(t); if (!dd) continue; const day = dayOf(t); if (!day || (from && day <= from)) continue; xs.push({ day, m: t.market, ...dd }); }
  const byDay = sumBy(xs, x => x.day), days = [...byDay.keys()].sort(), ds = days.map(d => byDay.get(d)), T = dayT(ds);
  const tot = ds.reduce((a, b) => a + b, 0), byCoin = sumBy(xs, x => x.m);
  const topCoin = Math.max(0, ...byCoin.values()), topDay = Math.max(0, ...ds);
  const h = Math.floor(ds.length / 2), avg = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null), hv = ds.length >= 2 ? [avg(ds.slice(0, h)), avg(ds.slice(h))] : [null, null];
  const crit = rnd(riskCrit(T.B, barCrit), 2), robust = tot - topCoin > 0 && tot - topDay > 0 && byCoin.size >= 3;
  const enough = T.B >= VS.minDays && xs.length >= VS.minN;
  return { B: T.B, n: xs.length, m: T.m == null ? null : rnd(T.m, 3), t: T.t == null ? null : rnd(T.t, 2), crit, half: hv.map(v => (v == null ? null : rnd(v, 3))), robust, coins: byCoin.size,
    krw: Math.round(xs.reduce((a, x) => a + x.krw, 0)), base: Math.round(xs.reduce((a, x) => a + x.base, 0)), nudge: Math.round(xs.reduce((a, x) => a + x.nudge, 0)),
    enough, ok: enough && T.m > 0 && T.t != null && T.t >= crit && hv[0] > 0 && hv[1] > 0 && robust };
}
const mv = a => { const n = a.length; if (!n) return { n, m: null, v: null }; const m = a.reduce((s, x) => s + x, 0) / n; return { n, m, v: n > 1 ? a.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1) : 0 }; };
const welch = (a, b) => { const A = mv(a), B = mv(b); if (A.n < 2 || B.n < 2) return null; const se = Math.sqrt(A.v / A.n + B.v / B.n); return se > 0 ? (A.m - B.m) / se : A.m < B.m ? -99 : A.m > B.m ? 99 : 0; };
// B: 코드가 판정한 매수 거래 (vsE 0 안 갈림 · 1 갈림)
export function escProof(trades, from = null, mode = null) {
  const T = (trades || []).filter(t => good(t) && inMode(t, mode) && (t.vsE === 0 || t.vsE === 1) && (!from || dayOf(t) > from));
  const S = T.filter(t => t.vsE === 1), N = T.filter(t => t.vsE === 0), sp = S.map(t => t.pct), np = N.map(t => t.pct);
  const days = new Set(S.map(dayOf)).size, ms = mv(sp).m, mn = mv(np).m, t = welch(sp, np);
  const worst = key => { const m = new Map(); for (const x of S) m.set(key(x), (m.get(key(x)) || 0) + x.pct); let w = null; for (const [k, v] of m) if (w == null || v < m.get(w)) w = k; return w; };
  const loo = key => { const w = worst(key); const rest = S.filter(x => key(x) !== w).map(x => x.pct); return rest.length ? mv(rest).m < mn : false; };
  const robust = S.length > 0 && mn != null && loo(x => x.market) && loo(dayOf);
  const enough = S.length >= VS.escMinN && days >= VS.escMinDays && N.length >= VS.escMinN;
  return { nS: S.length, nN: N.length, days, mS: ms == null ? null : rnd(ms, 3), mN: mn == null ? null : rnd(mn, 3), t: t == null ? null : rnd(t, 2), robust, enough, ok: enough && ms < mn && t != null && t <= -VS.escT && robust };
}
// ⚖ 하루 몇 번 · AI 비용 어림 (escs: 갈림 기록 · aceKrw: 승우 한 번 값)
export function escRate(escs, aceKrw = VS.aceKrw, now = Date.now(), days = 7) {
  const from = now - days * 86400e3, xs = (escs || []).filter(r => fin(r?.at) && r.at >= from);
  const e = xs.filter(r => r.e), d = Math.max(1, new Set(xs.map(r => kstDay(r.at))).size);
  const up = e.filter(r => ESC_LIVE.has(r.e)).length; // 켜면 AI 부를 것 = buyLo 만 (holdHi 는 기록만)
  return { n: xs.length, e: e.length, buyLo: e.filter(r => r.e === 'buyLo').length, holdHi: e.filter(r => r.e === 'holdHi').length, perDay: rnd(up / d, 2), krwDay: Math.round(up / d * aceKrw), days: d };
}
// 승우 한 번 값 (어림): 최근 30일 승우 AI 비용(aicost · 부를 때마다 셈) ÷ 부른 수(aicache n) · 같은 날만 (없으면 어림 60원)
//  🔧 v226.12 검사: aicache.krw 는 출력 값을 아는 호출만 더해 n 과 안 맞음 → aicost 로 (복기·조정도 승우 이름이면 같이 섬 · 어림)
export function aceKrw() {
  try { const c = load('aicache', {}) || {}, k = load('aicost', {}) || {}; let krw = 0, n = 0; for (const [d, m] of Object.entries(c)) { const a = m?.ACE, w = +k?.[d]?.ACE; if (a?.n > 0 && w > 0) { krw += w; n += a.n; } } return n > 0 ? Math.round(krw / n) : VS.aceKrw; } catch { return VS.aceKrw; }
}
// 하루 한 번 (순수): 2번 연속 → 켬 · 켜진 동안 풀리면 끔 (그 뒤 날짜로만)
function stepOne(s0, P, ld, now, rid = 'voteSize') {
  const s = { on: false, up: 0, ...(s0 && typeof s0 === 'object' ? s0 : {}) };
  let change = null;
  if (!s.on) { s.up = P.ok ? Math.min(VS.looks, (s.up || 0) + 1) : 0; if (s.up >= VS.looks && refOk(rid, refDay(P), { ko: '🗳 다수결 크기', now })) { change = 'on'; Object.assign(s, { on: true, up: 0, at: now }); } }
  else if (!P.ok) { change = 'off'; Object.assign(s, { on: false, up: 0, at: now, cut: ld }); }
  return { s, change };
}
export function vsStep(s0, trades, now = Date.now(), mode = null) {
  const s = { ...(s0 && typeof s0 === 'object' ? s0 : {}) }, today = kstDay(now), ld = kstDay(now - 86400e3);
  if (s.seen === today) return { s, changes: [] };
  s.seen = today;
  const done = (trades || []).filter(t => t?.at && dayOf(t) <= ld); // 닫힌 날만
  const PA = vsProof(done, s.a?.cut || null, mode), PB = escProof(done, s.b?.cut || null, mode), changes = [];
  const a = stepOne(s.a, PA, ld, now, 'voteSize:a'), b = stepOne(s.b, PB, ld, now, 'voteSize:b');
  s.a = { ...a.s, look: { day: today, ...PA } }; s.b = { ...b.s, look: { day: today, ...PB } };
  if (a.change) changes.push({ kind: a.change, dev: 'size', ...PA });
  if (b.change) changes.push({ kind: b.change, dev: 'esc', ...PB });
  return { s, changes };
}
export const vsChangeText = c => (c.dev === 'size'
  ? (c.kind === 'on' ? `🗳 다수결 크기 증명됨: ${c.B}일 · ${c.n}번 · 날짜 평균 +${c.m}% (t ${c.t} ≥ ${c.crit}) → ⚙ 자동이면 실전` : `🗳 다수결 크기 끔: 증명 풀림 → 예전 크기`)
  : (c.kind === 'on' ? `⚖ 갈리면 AI로 증명됨: 갈린 코드 매수 ${c.nS}번 평균 ${c.mS}% < 안 갈림 ${c.mN}% (t ${c.t}) → ⚙ 자동이면 실전` : `⚖ 갈리면 AI로 끔: 증명 풀림 → 코드 판정 그대로`));

// ── 화면 (📋 장치 현황판 아래 성적표) ──────────────────────────────────
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const won = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v || 0)).toLocaleString()}원`;
export function vsCardHtml(cfg = {}, now = Date.now(), { trades = null, escs = null, st = null } = {}) {
  try {
    const T = trades || load('journal', []) || [], s = st || vsState(), md = cfg?.mode || null, A = vsProof(T, s.a?.cut || null, md), B = escProof(T, s.b?.cut || null, md), R = escRate(escs || escLog(), aceKrw(), now);
    const U = T.filter(t => good(t) && inMode(t, md) && t.vsE === 2), mU = U.length ? rnd(U.reduce((a, t) => a + t.pct, 0) / U.length, 3) : null; // AI 가 다시 보고 산 갈림 매수
    const ma = vsMode(cfg), mb = escMode(cfg), la = sizeLive(cfg, s), lb = escLive(cfg, s);
    const sa = ma === 'off' ? '끔' : la ? '켜짐 (실전)' : ma === 'live' ? '3일 쉬는 중 (최근 20건이 손해)' : s.a?.on ? '증명됨 (⚙ 그림자)' : '그림자';
    const sb = cfg?.aceCode !== true ? '안 씀 (승우 AI로만이라 · 🤖 코드 판정을 켰을 때만)' /* 🧠 v226.17 묶음: aceCode 기본 끔이면 갈릴 코드 판정이 없음 */ : mb === 'off' ? '끔' : lb ? '켜짐 (실전)' : s.b?.on ? '증명됨 (⚙ 그림자)' : '그림자';
    return `<div class="lvsub vscard"><p><b>🗳 다수결 크기</b> · ${sa}</p>`
      + `<p class="note">거래 ${A.n}/${VS.minN} · 날짜 ${A.B}/${VS.minDays} · t ${A.t ?? '—'} / ${A.crit} · 실제 ${won(A.base)} → 조절했다면 ${won(A.nudge)} (차이 ${won(A.krw)} · 비용 뺌)${A.n && !A.robust ? ' · 한 코인·하루 몰림' : ''}</p>`
      + `<p><b>⚖ 갈리면 AI로</b> · ${sb}</p>`
      + `<p class="note">코드 판정 7일 ${R.n}번 중 갈림 ${R.e}번 (매수인데 찬성 적음 ${R.buyLo} · 보류인데 찬성 많음 ${R.holdHi}) · 켜면 AI ${R.perDay}번/일 · 약 ${R.krwDay.toLocaleString()}원/일 (보류인데 찬성 많음은 기록만)</p>`
      + `<p class="note">코드 매수 성적: 갈림 ${B.nS}/${VS.escMinN}번 평균 ${B.mS ?? '—'}% · 안 갈림 ${B.nN}번 ${B.mN ?? '—'}% · t ${B.t ?? '—'} / −${VS.escT}${U.length ? ` · AI가 다시 보고 산 것 ${U.length}번 ${mU}%` : ''}</p></div>`;
  } catch { return ''; }
}

// ── 엔진 메서드 (Object.assign(Engine.prototype, …)) · 어떤 오류도 매매로 안 던짐 ──
export const methods = {
  // 매수 크기 정한 뒤: sb 점수판 줄(cnK · cnV) · krw 정한 금액 · planAt(k) → { rec, live, sz, why } | null
  vsFor(sb, krw, planAt) {
    try {
      if (vsMode(this.cfg) === 'off') return null;
      const m = vsMult(voteOf(sb)); if (!m) return null;
      const f = vsFit(m.x, krw, planAt), live = sizeLive(this.cfg) && !!f.sz;
      // say: 실제로 맞춘 배수 (note 의 ×1.15 는 목표 · 한도·위험 줄이기 때문에 ×1 일 수 있음)
      return { rec: { x: m.x, k: m.k, nv: m.nv, r: f.r, ...(live ? { live: 1 } : {}) }, live, sz: live ? f.sz : null, why: `🗳 분석 직원 ${m.k}/${m.nv} 찬성 ×${f.r}`,
        say: `🗳 ${m.k}/${m.nv} 찬성 → 크기 ×${f.r}${f.r === 1 && m.x !== 1 ? ` (×${m.x} 못 씀: 한도·위험 줄이기)` : ''} (${vsTag(this.cfg)})` };
    } catch { return null; }
  },
  vsInfo() { try { const s = vsState(); return { size: vsMode(this.cfg), esc: escMode(this.cfg), sizeLive: sizeLive(this.cfg, s), escLive: escLive(this.cfg, s) }; } catch { return null; } },
  vsTick(now = Date.now()) {
    try {
      if (vsMode(this.cfg) === 'off' && escMode(this.cfg) === 'off') return null;
      if (vsMode(this.cfg) === 'live' && now - (this.vsLAt || 0) >= 600e3) { this.vsLAt = now; const s = vsState(), b = vsBrake(this.cfg, load('journal', []) || [], s, now); if (b) { save(VS.stKey, { ...s, l: { until: b.until, sum: b.sum } }); this.log?.(`🗳 다수결 크기: 실전 최근 ${VL.n}건이 조절 안 한 것보다 ${b.sum}% 나빠서 3일 그림자`, 'ACE'); } }
      const s0 = vsState(); if (s0.seen === kstDay(now)) return null;
      const { s, changes } = vsStep(s0, load('journal', []) || [], now, this.cfg?.mode || null); save(VS.stKey, s);
      for (const c of changes) this.log?.(vsChangeText(c), 'ACE');
      return changes;
    } catch { return null; }
  },
};
