// 🛒 v228.106 매수 횟수 늘리기 (대표님 결정 'A: 사는 횟수 늘리기' · 크기는 그대로 · 코드 · AI 0원 기록)
//  왜: 7일 매수 17번뿐. 회의·유진이 좋은 매수를 어디서 놓치는지 관문마다 숫자로 보고, 막은 후보가 비용 빼고도 남았던 만큼만
//      관문을 '조금씩' 풂 (한 관문 최대 3단계 · 단계마다 따로 증명 · 따로 되돌림). 🔲 그리드 길은 안 건드림 (매수 안 늘림)
//  관문 4개 (안전 규칙은 절대 안 풂: 손절·예산·동시 보유 30·하루 300번·공지·호가 얇음·BTC 15분 급락·꼭대기 추격 · 크기 안 바꿈)
//   💸 pre  회의 전 점검 (agents.js): 가장 나은 후보가 기준에 아깝게 못 닿음 → 1단계 0.1점 · 2단계 0.2점 · 3단계 0.3점 모자라도 회의 엶 (하루 4번까지 · AI 비용)
//           예전엔 채점이 없었음 (holdbook 은 pre 줄을 버림) → 여기서 0원 채점 (1·2등 후보 · 그때 샀다면 60분 순수익)
//   📝 zen  다인 관망 · 위험 근거 없음 (agents.js): 동헌 매도벽이 목표 바닥보다 조금 아래 (1단계 0.2% · 2단계 0.4% · 3단계 0.6%) ·
//           또는 코드+하이쿠 섞은 관망인데 위험 코드가 없음(1단계) → 관망 대신 리스크 위원회·승우에게 넘김 (그쪽이 그대로 정함 · 하루 8번)
//           🔭 관망 성적표의 '다인 관망 · 이유 없음' 줄(이미 채점됨)이 1단계 근거가 됨 (빠른 길)
//   🎯 btc5 유진 'BTC 5분 약함'만 빠진 신호 (desk.js): BTC 5분 −0.5% 문턱을 1단계 −0.6% · 2단계 −0.7% · 3단계 −0.8% (BTC 모름은 그대로 막음 · 하루 6번)
//   🎯 ev   유진 기대 수익 관문 (desk.js): 기대(비용 뺌)가 문턱보다 왕복 비용의 15%·30%·45% 안으로 모자람 + 기대 > 0 (하루 6번)
//           유진 기대 그림자 줄(ev:0 · 이미 채점됨 · 그때 기대 차이 sf)이 근거 (빠른 길)
//  증명 (단계마다 · 그 단계가 새로 여는 칸의 막힌 줄만): 25건↑ · 한국 날짜 3일↑ · 코인 6개↑ · 비용 뺀 평균 > 0 · t > 1.3 · 앞·뒤 절반 모두 + → 🧮 심판 refOk('mb:관문:단계') → 실전
//   단계 k+1 은 k 가 실전이고 k 로 산 거래 15건↑ 평균 ≥ 0 일 때부터 연습 (그 뒤 줄만 셈) · 처음 켤 때(빠른 길)는 이미 채점된 줄로 1→2→3 바로 이어서 증명 가능
//  ↩ 되돌림 (단계마다): 그 단계로 산 거래 15건↑ 평균 < 0 · t < −1 → 한 단계 내림 · 3일 쉼 → 그 뒤 새 줄만 셈
//  ⚙ moreBuys: 'auto'(기본) 위 전부 · 'shadow' 기록·채점만 (안 풂) · 'off' 예전 그대로 (기록도 안 함)
//  가벼운 모듈 (store · labrf · analog 만 · 엔진에는 simpass installSp 자리에서 붙음 · engine.js 안 바꿈)
import { load, save, settings } from './store.js';
import { refOk } from './labrf.js';
import { exitWhy } from './analog.js';

export const MB = Object.freeze({ st: 'mbSt', bk: 'mbBook', minN: 25, minDays: 3, minCoins: 6, t: 1.3, revN: 15, revT: -1, dryN: 12, upN: 15, offDays: 3, days: 21, cap: 900, evCap: 400, evDays: 30, dedupMin: { pre: 60, zen: 60, btc5: 30 }, cntMin: 10, gradeMin: 65, maxAgeH: 16, perRun: 24, tickMs: 10 * 60e3, minBars: 6, memoMs: 10e3, saveMs: 30e3, keepDays: 8, slimMax: 1500, winMeet: 30, winDesk: 10 });
export const MB_G = Object.freeze(['pre', 'zen', 'btc5', 'ev']);
// 단계 문턱 (막힌 정도 x 가 이 값 이하면 그 단계가 엶 · 1·2·3단계)
export const MB_TH = Object.freeze({ pre: [0.1, 0.2, 0.3], zen: [0.2, 0.4, 0.6], btc5: [0.1, 0.2, 0.3], ev: [0.15, 0.3, 0.45] });
export const MB_DAY = Object.freeze({ pre: 4, zen: 8, btc5: 6, ev: 6 }); // 하루 실전 한도 (회의 수·AI 비용 · 유진 매수 수)
export const MB_KO = Object.freeze({ pre: '💸 회의 전 점검', zen: '📝 다인 관망 (근거 없음)', btc5: '🎯 유진 BTC 5분 약함', ev: '🎯 유진 기대 수익 모자람' });
export const MB_STEP_KO = Object.freeze({
  pre: k => `기준보다 ${MB_TH.pre[k - 1]}점 모자라도 회의`,
  zen: k => `매도벽 ${MB_TH.zen[k - 1]}% 아래까지 승우에게`,
  btc5: k => `BTC 5분 −${(0.5 + MB_TH.btc5[k - 1]).toFixed(1)}%까지`,
  ev: k => `기대 문턱 −${Math.round(MB_TH.ev[k - 1] * 100)}% 비용`,
});
export const MB_PH = Object.freeze({ s: '연습', l: '실전', r: '쉬는 중', o: '꺼짐', x: '3단계 끝', w: '기록만' });
const fin = Number.isFinite;
const DAY = 86400e3;
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const sg = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : ''}${(+v).toFixed(2)}%`);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');
export const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
export function tOf(a) {
  const n = a.length; if (n < 2) return null;
  const m = mean(a), v = a.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1), se = Math.sqrt(v / n);
  return se > 1e-9 ? r2(Math.max(-99, Math.min(99, m / se))) : m > 1e-9 ? 99 : m < -1e-9 ? -99 : 0;
}
const rtOf = cfg => { const v = ((+cfg?.feePct || 0) + (+cfg?.slippagePct || 0)) * 2; return fin(v) && v > 0 ? v : 0.18; };
export const mbMode = cfg => (cfg?.moreBuys === 'off' ? 'off' : cfg?.moreBuys === 'shadow' ? 'shadow' : 'auto');
// 막힌 정도 → 단계 칸 (1·2·3 · 0 = 3단계 밖 또는 막히지 않음)
export function mbBand(g, x) {
  const T = MB_TH[g]; if (!T || !fin(x) || x < 0) return 0;
  for (let k = 1; k <= 3; k++) if (x <= T[k - 1] + 1e-9) return k;
  return 0;
}

// ── 상태 (기억 + 30초마다 저장 · 단계가 바뀌면 바로 저장) ─────────────────
let ST = null, dirtyAt = 0;
const blank = () => ({ v: 1, g: {}, ev: [], d: {} });
export function mbState() {
  if (ST) return ST;
  try { const s = load(MB.st, null); ST = s && typeof s === 'object' && !Array.isArray(s) ? { ...blank(), ...s } : blank(); } catch { ST = blank(); }
  if (!ST.g || typeof ST.g !== 'object') ST.g = {};
  if (!Array.isArray(ST.ev)) ST.ev = [];
  if (!ST.d || typeof ST.d !== 'object') ST.d = {};
  return ST;
}
export const _mbReset = () => { ST = null; BK = null; dirtyAt = 0; memo.clear(); cntSeen.clear(); };
function mbSave(now = Date.now(), force = false) {
  if (!ST) return;
  if (!force && dirtyAt && now - dirtyAt < MB.saveMs && now >= dirtyAt) return;
  try { const ks = Object.keys(ST.d).sort(); for (const k of ks.slice(0, -MB.keepDays)) delete ST.d[k]; ST.ev = ST.ev.filter(e => now - e.at <= MB.evDays * DAY).slice(-MB.evCap); save(MB.st, ST); } catch { /* 저장 못 해도 매매 그대로 */ }
  dirtyAt = now;
}
const gs = (st, g) => { const x = (st.g[g] ||= {}); x.lv = Math.max(0, Math.min(3, Math.round(+x.lv || 0))); x.since ||= {}; x.liveAt ||= {}; x.p ||= {}; return x; };
const dayOf = (st, now) => (st.d[kstDay(now)] ||= { b: {}, f: [0, 0, 0], u: {} });
export function mbRest(g, now = Date.now(), st = mbState()) { const x = st.g?.[g]; return !!x?.rest && fin(x.rest.until) && now < x.rest.until; }
// 지금 실전 단계 (⚙ auto 만 · 0 = 예전 그대로)
export function mbLive(cfg, g, now = Date.now(), st = mbState()) {
  if (mbMode(cfg) !== 'auto') return 0;
  const x = st.g?.[g]; return x ? Math.max(0, Math.min(3, Math.round(+x.lv || 0))) : 0;
}
const memo = new Map();
const liveNow = (cfg, g, now) => { const k = `${g}|${mbMode(cfg)}`, m = memo.get(k); if (m && now - m.at < MB.memoMs && now >= m.at) return m.v; const v = mbLive(cfg, g, now); memo.set(k, { at: now, v }); return v; };
// 막은 수 (관문·코인마다 10분에 한 번만 셈)
const cntSeen = new Map();
function mbCount(g, m, now, st = mbState()) {
  const k = `${g}|${m}`, a = cntSeen.get(k);
  if (a && now - a < MB.cntMin * 60e3 && now >= a) return false;
  cntSeen.set(k, now); if (cntSeen.size > 600) cntSeen.delete(cntSeen.keys().next().value);
  const d = dayOf(st, now); d.b[g] = (d.b[g] || 0) + 1; mbSave(now);
  return true;
}
const usedToday = (g, now, st = mbState()) => +dayOf(st, now).u[g] || 0;
const useOne = (g, now, st = mbState()) => { const d = dayOf(st, now); d.u[g] = (d.u[g] || 0) + 1; };
// 실전으로 푼 일 (거래와 짝지을 때 씀)
function liveEv(g, k, m, now, st = mbState()) { st.ev.push({ g, k, m, at: now }); mbSave(now, true); }

// ── 그림자 줄 (💸·📝·🎯 btc5 · 🔧 hbOutcome 과 같은 채점) ────────────────
let BK = null;
export function mbRows() {
  if (BK) return BK;
  try { const s = load(MB.bk, null); BK = Array.isArray(s?.rows) ? s.rows.filter(r => r && typeof r === 'object' && MB_G.includes(r.g) && typeof r.m === 'string' && fin(r.at)) : []; } catch { BK = []; }
  return BK;
}
function bkSave(now = Date.now()) {
  const rows = mbRows().filter(r => now - r.at <= MB.days * DAY && r.at <= now + 60e3).sort((a, b) => a.at - b.at).slice(-MB.cap);
  BK = rows; try { save(MB.bk, { v: 1, rows }); } catch { /* 기록만 */ }
}
// 같은 관문·코인 dedupMin 안 한 줄만
export function mbAddRow(row, now = Date.now()) {
  if (!row || !MB_G.includes(row.g) || !(row.px > 0) || !(row.k >= 1 && row.k <= 3)) return false;
  const rows = mbRows(), w = (MB.dedupMin[row.g] || 60) * 60e3;
  if (rows.some(r => r.g === row.g && r.m === row.m && Math.abs(r.at - row.at) < w)) return false;
  rows.push(row); bkSave(now); return true;
}
const halfSp = pick => { const sp = +pick?.book?.spreadPct; return fin(sp) && sp > 0 ? sp / 2 : 0; };
const pxOf = pick => { const p = +pick?.ticker?.price; return p > 0 ? +(p * (1 + halfSp(pick) / 100)).toPrecision(8) : null; };
const rowOf = (g, k, pick, x, cfg, now, o = {}) => {
  const px = pxOf(pick); if (!px) return null;
  const sp = +(o.sp ?? pick?.sim?.stopPct), tp = +(o.tp ?? pick?.sim?.targetPct), hs = halfSp(pick);
  return { g, k, m: pick.market, at: now, px, rt: r3(fin(+o.rt) && o.rt > 0 ? +o.rt : rtOf(cfg)), x: r3(x), ...(hs > 0 ? { hs: r3(hs) } : {}), ...(fin(sp) && sp > 0 ? { sp: r3(sp) } : {}), ...(fin(tp) && tp > 0 ? { tp: r3(tp) } : {}) };
};
const kstMs = s => Date.parse(String(s).replace(' ', 'T') + '+09:00');
// 5분봉 (막힌 뒤 60분) → [30분 순수익, 60분 순수익, 60분 최고 상승] (holdbook hbOutcome 과 같은 셈)
export function mbOutcome(row, w) {
  if (!Array.isArray(w) || w.length < MB.minBars) return null;
  const o = +w[0].open, px = o > 0 ? o * (1 + (fin(row.hs) ? row.hs : 0) / 100) : row.px;
  if (!(px > 0)) return null;
  const rt = fin(row.rt) ? row.rt : 0, plan = fin(row.sp) && fin(row.tp);
  const t30 = row.at + 30 * 60e3, w30 = w.filter(k => k.t < t30);
  if (!w30.length) return null;
  const ex = bars => (plan ? exitWhy(px, bars, row.sp, row.tp, { rt, maxBars: bars.length }).r : (bars.at(-1).close / px - 1) * 100);
  const up = (Math.max(...w.map(k => k.high)) / px - 1) * 100;
  return [r3(ex(w30) - rt), r3(ex(w) - rt), r2(up)];
}

// ── 관문 고리 (실패하면 예전 그대로) ──────────────────────────────────────
// 💸 회의 전 점검: rows [{ p, best0 }] (가장 나은 순) · minNeed → { pass, k, gap, say } | null
export function mbPre(cfg, rows, minNeed, now = Date.now()) {
  if (mbMode(cfg) === 'off' || !Array.isArray(rows) || !fin(minNeed)) return null;
  const st = mbState(), C = rows.filter(r => r?.p?.market && fin(r.best0) && r.best0 < minNeed).slice(0, 2);
  if (!C.length) return null;
  const gap = r3(minNeed - C[0].best0), k = mbBand('pre', gap), lv = liveNow(cfg, 'pre', now);
  mbCount('pre', '*', now, st);
  if (k >= 1 && k <= lv && usedToday('pre', now, st) < MB_DAY.pre) {
    useOne('pre', now, st); liveEv('pre', k, '*', now, st);
    return { pass: true, k, gap, say: `🛒 매수 횟수 늘리기 ${k}단계: ${C[0].p.name || C[0].p.market} 코드 점수 ${C[0].best0}점이 기준 ${minNeed}점에 ${gap}점 모자라지만 회의를 엶 (증명된 만큼만 · 오늘 ${usedToday('pre', now, st)}/${MB_DAY.pre}번 · 매수는 회의가 그대로 정함)` };
  }
  for (const r of C) { const x = r3(minNeed - r.best0), b = mbBand('pre', x); if (b >= 1 && b > lv) { const row = rowOf('pre', b, r.p, x, cfg, now); if (row) mbAddRow(row, now); } }
  return { pass: false, k, gap };
}
// 📝 다인 관망 (위험 근거 없음): o.gap = 동헌 매도벽이 목표 바닥보다 아래인 % (섞은 관망은 o.mix · 0) → { pass, k, say } | null
export function mbZen(cfg, pick, o = {}, now = Date.now()) {
  if (mbMode(cfg) === 'off' || !pick?.market) return null;
  const st = mbState(), x = o.mix ? 0 : +o.gap, k = o.mix ? 1 : mbBand('zen', x), lv = liveNow(cfg, 'zen', now);
  mbCount('zen', pick.market, now, st);
  if (k >= 1 && k <= lv && usedToday('zen', now, st) < MB_DAY.zen) {
    useOne('zen', now, st); liveEv('zen', k, pick.market, now, st);
    return { pass: true, k, say: `🛒 매수 횟수 늘리기 ${k}단계: ${pick.name || pick.market} 다인 관망${o.mix ? ' (섞은 관망 · 위험 코드 없음)' : ` (동헌 매도벽이 목표 바닥보다 ${r2(x)}% 아래)`}을 관망으로 끝내지 않고 리스크 위원회·승우에게 넘김 (⚠ 목표 전에 막힐 수 있음 · 매수는 그쪽이 그대로 정함 · 크기 그대로)` };
  }
  if (k >= 1 && k > lv) { const row = rowOf('zen', k, pick, x, cfg, now, o); if (row) mbAddRow(row, now); }
  return { pass: false, k };
}
// 동헌 매도벽 모자람 % (dainplan hold { v, fl })
export const mbCapGap = (hold, px) => (hold && +hold.fl > 0 && +hold.v > 0 && +px > 0 ? r3((+hold.fl - +hold.v) / +px * 100) : null);

// ── 엔진에 붙이기 (simpass installSp 자리 · engine.js 안 바꿈) ─────────────
const jTrades = () => { try { const t = load('journal', []); return Array.isArray(t) ? t : []; } catch { return []; } };
export function mbInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.mbInst) return;
  P.mbInst = 1;
  const wrap = (k, fn) => { const o = P[k]; P[k] = function (...a) { return fn.call(this, o, a); }; };
  // 🎯 btc5: 'BTC 5분 약함'만 빠진 신호 → 'live' (관문 풂) · 'sh' (그림자 줄 · 아래 손절·기대 관문까지 계산) · null (예전 그대로)
  P.mbDeskF = function (m, now = Date.now(), btc5 = null) {
    const cfg = this.cfg || {}; if (mbMode(cfg) === 'off' || !fin(btc5) || btc5 > -0.5) return null;
    const st = mbState(), x = r3(-0.5 - btc5), k = mbBand('btc5', x), lv = liveNow(cfg, 'btc5', now);
    mbCount('btc5', m, now, st);
    if (!k) return null;
    if (k <= lv && usedToday('btc5', now, st) < MB_DAY.btc5) { this.mbLast = { m, at: now, g: 'btc5', k }; return 'live'; }
    if (mbRows().some(r => r.g === 'btc5' && r.m === m && Math.abs(now - r.at) < MB.dedupMin.btc5 * 60e3)) return null; // 30분 안 이미 적음
    this.mbLast = { m, at: now, g: 'btc5', k, x };
    return 'sh';
  };
  P.mbDeskRow = function (m, now, o = {}) {
    const L = this.mbLast; if (!L || L.m !== m || L.g !== 'btc5' || !(o.ask > 0)) return false;
    return mbAddRow({ g: 'btc5', k: L.k, m, at: now, px: +o.ask, rt: r3(o.rt ?? rtOf(this.cfg)), x: r3(L.x), ...(o.sp > 0 ? { sp: r3(o.sp) } : {}), ...(o.tp > 0 ? { tp: r3(o.tp) } : {}), ...(o.hs > 0 ? { hs: r3(o.hs) } : {}) }, now);
  };
  // 🎯 ev: 기대가 문턱보다 조금 모자람 (기대 > 0) → 'live' · 아니면 null (그림자는 유진 기대 그림자 줄 ev:0 그대로)
  P.mbDeskEv = function (m, now = Date.now(), o = {}) {
    const cfg = this.cfg || {}; if (mbMode(cfg) === 'off') return null;
    const en = +o.en, need = +o.need, rt = +o.rt; if (!fin(en) || !fin(need) || !(rt > 0) || en >= need) return null;
    const st = mbState(), x = r3((need - en) / rt), k = mbBand('ev', x), lv = liveNow(cfg, 'ev', now);
    mbCount('ev', m, now, st);
    if (k >= 1 && k <= lv && en > 0 && usedToday('ev', now, st) < MB_DAY.ev) { this.mbLast = { m, at: now, g: 'ev', k }; return 'live'; }
    return null;
  };
  // 유진 매수 길 결과: 푼 신호로 산 것 → 실전 일 (거래와 짝)
  wrap('deskTry', async function (o, a) {
    const r = typeof o === 'function' ? await o.apply(this, a) : undefined;
    try { const [m, x, now0] = a, tag = String(x?.mb || ''), [g, k] = tag.split(':'); if (r?.pos && (g === 'btc5' || g === 'ev') && +k >= 1) { const now = now0 ?? Date.now(); useOne(g, now); liveEv(g, +k, m, now); } } catch { /* 기록만 */ }
    return r;
  });
  // 회의 깔때기 (오늘): 후보 → 회의 → 통과(매수 판정)
  wrap('v175Res', function (o, a) {
    const r = typeof o === 'function' ? o.apply(this, a) : undefined;
    try { if (mbMode(this.cfg) !== 'off') { const res = a[0], now = Date.now(), d = dayOf(mbState(), now); d.f[0]++; if (res && res.reason !== 'precheck' && !res.pre) d.f[1]++; if ([res, ...(res?.others || []), ...(res?.extras || [])].some(x => x?.decision === 'BUY')) d.f[2]++; mbSave(now); } } catch { /* 셈만 */ }
    return r;
  });
  // 10분마다: 그림자 줄 채점 → 단계 한 걸음 (기다리지 않음)
  wrap('v175Tick', function (o, a) {
    const r = typeof o === 'function' ? o.apply(this, a) : null;
    try { mbTick(this, a[0] ?? Date.now()); } catch { /* 기록만 */ }
    return r;
  });
}
let busy = null;
export function mbTick(eng, now = Date.now()) {
  const cfg = eng?.cfg || {}; if (mbMode(cfg) === 'off' || busy) return null;
  if (now - (eng.mbAt || 0) < MB.tickMs && now >= (eng.mbAt || 0)) return null;
  eng.mbAt = now;
  busy = (async () => {
    try { if (eng.api?.candles) await mbGrade(eng.api, now); } catch { /* 채점 못 해도 그대로 */ }
    let evRows = []; try { evRows = typeof eng.deskL === 'function' ? eng.deskL()?.rows || [] : []; } catch { evRows = []; }
    let says = []; try { says = mbStepAll(cfg, { evRows, hbRows: await hbLoad(), trades: jTrades(), now }); } catch { says = []; } // 🔧 검사: 한 걸음이 터져도 처리 안 된 거부(서버 멈춤)가 안 나게
    for (const t of says) { try { eng.ui?.say?.('GUARD', t); } catch { /* 말만 */ } }
  })().catch(() => null).finally(() => { busy = null; });
  return busy;
}
const hbLoad = async () => { try { const s = load('holdBook', null); return Array.isArray(s?.rows) ? s.rows : []; } catch { return []; } };
export async function mbGrade(api, now = Date.now()) {
  const rows = mbRows(); let n = 0; const byM = {};
  for (const r of rows) { if (r.gr || r.gx || now - r.at < MB.gradeMin * 60e3) continue; if (now - r.at > MB.maxAgeH * 3600e3) { r.gx = 1; n++; continue; } (byM[r.m] ||= []).push(r); }
  for (const [m, list] of Object.entries(byM).slice(0, MB.perRun)) {
    let cs; try { cs = (await api.candles(m, 5, 200)).map(k => ({ t: kstMs(k.candle_date_time_kst), open: +k.opening_price, high: +k.high_price, low: +k.low_price, close: +k.trade_price })).filter(k => fin(k.t) && k.close > 0).sort((a, b) => a.t - b.t); } catch { continue; }
    for (const r of list) { const g = mbOutcome(r, cs.filter(k => k.t >= r.at && k.t < r.at + 60 * 60e3)); if (g) { r.gr = g; n++; } }
  }
  if (n) bkSave(now);
  return n;
}

// ── 증명 · 되돌림 (순수) ─────────────────────────────────────────────────
// 관문 g · 단계 k 의 막힌 줄 (그 단계가 새로 여는 칸만) → [{ m, at, v(60분 순수익) }]
export function mbProofRows(g, k, since = 0, o = {}) {
  const out = [];
  for (const r of o.rows || mbRows()) if (r.g === g && r.k === k && r.at >= since && fin(r.gr?.[1])) out.push({ m: r.m, at: r.at, v: r.gr[1] });
  if (g === 'zen' && k === 1) { const t0 = +o.t0 || 0; for (const r of o.hbRows || []) if (r && r.k === 'zen' && Array.isArray(r.c) && r.c.length === 1 && r.c[0] === 'nocode' && !r.b && fin(r.g?.[1]) && fin(r.at) && r.at >= since && r.at < t0) out.push({ m: r.m, at: r.at, v: r.g[1] }); } // 🔭 이미 채점된 관망 성적표 줄 (이 장치 전)
  if (g === 'ev') for (const r of o.evRows || []) { if (!r || r.ev !== 0 || !(r.fill > 0) || !fin(r.net) || !Array.isArray(r.sf) || !fin(r.sf[5]) || !(r.sf[4] > 0) || !fin(r.t) || r.t < since) continue; const x = -r.sf[5] / r.sf[4]; if (mbBand('ev', x) === k) out.push({ m: r.m, at: r.t, v: r.net }); } // 🎯 유진 기대 그림자 (그때 기대 차이 sf)
  return out.sort((a, b) => a.at - b.at);
}
export function mbProof(xs) {
  const v = xs.map(r => r.v), n = v.length, h = Math.floor(n / 2);
  const days = new Set(xs.map(r => kstDay(r.at))).size, coins = new Set(xs.map(r => r.m)).size;
  const m = mean(v), t = tOf(v), h1 = h ? mean(v.slice(0, h)) : null, h2 = n - h ? mean(v.slice(h)) : null;
  const pass = n >= MB.minN && days >= MB.minDays && coins >= MB.minCoins && m > 0 && t > MB.t && h1 > 0 && h2 > 0;
  return { n, days, coins, m: r3(m), t, h1: r3(h1), h2: r3(h2), pass };
}
// 그 단계로 산 거래 (푼 일과 시각·코인으로 짝) → 수익률 %
const meetT = t => !/^(desk|hunt|grid)/.test(String(t?.via || '')) && Number.isInteger(t?.mno);
const deskT = t => /^desk/.test(String(t?.via || ''));
export function mbLiveTrades(g, k, since = 0, trades = [], evs = mbState().ev, mode = null) {
  const T = (trades || []).filter(t => t && !t.gone && !t.ai?.am && !t.ai?.ad && !t.ai?.adX && t.mode !== 'hand' && (!mode || (t.mode || 'dry') === mode) && fin(+t.pct) && fin(Date.parse(t.opened)));
  const E = (evs || []).filter(e => e && e.g === g && e.k === k && e.at >= since), used = new Set(), out = [];
  for (const e of E) {
    const desk = g === 'btc5' || g === 'ev', lo = e.at - 2 * 60e3, hi = e.at + (desk ? MB.winDesk : MB.winMeet) * 60e3;
    for (const t of T) {
      const o = Date.parse(t.opened), id = `${t.market}|${t.opened}`;
      if (used.has(id) || o < lo || o > hi || (desk ? !deskT(t) : !meetT(t)) || (e.m !== '*' && t.market !== e.m)) continue;
      used.add(id); out.push({ at: o, v: +t.pct }); if (e.m !== '*' || desk) break;
    }
  }
  return out.sort((a, b) => a.at - b.at);
}
export function mbRevert(xs) { const v = xs.map(x => x.v), n = v.length, m = mean(v), t = tOf(v); return { n, m: r3(m), t, bad: n >= MB.revN && m < 0 && t != null && t < MB.revT, ok: n >= MB.upN && m >= 0 }; }

// 한 걸음 (10분마다): 관문마다 쉼 끝 · 실전 나쁨 → 한 단계 내림 · 다음 단계 증명 → 실전 (처음 켤 때는 1→2→3 이어서). 바뀐 말 []
export function mbStepAll(cfg, o = {}) {
  const mode = mbMode(cfg); if (mode === 'off') return [];
  const now = o.now ?? Date.now(), st = mbState(), says = [], trades = o.trades || [], tm = cfg?.mode === 'live' ? 'live' : cfg?.mode === 'dry' ? 'dry' : null;
  if (!fin(st.t0)) st.t0 = now;
  let ch = false;
  for (const g of MB_G) {
    const x = gs(st, g), ko = MB_KO[g];
    if (x.rest && fin(x.rest.until) && now >= x.rest.until) { const k = x.rest.k; x.since[k] = x.rest.until; delete x.rest; ch = true; says.push(`🛒 ${ko}: ${MB.offDays}일 쉼 끝 → ${k}단계 다시 연습 (새 줄만 셈)`); }
    // ↩ 되돌림 (실전인 단계 1~lv 모두 · ⚙ 와 심판과 상관없이 늘 봄) · 🔧 검사: 빠른 길로 1→2→3 이 한 번에 켜지면 맨 위 단계만 보던 탓에 1·2단계 거래가 나빠도 안 내려갔음 → 가장 낮은 나쁜 단계 아래로 내림
    //  💸 pre 는 회의만 엶 (AI 비용) → 그 단계로 연 회의 MB.dryN 번↑ 인데 산 거래 0건이면 비용만 쓰는 것 → 같은 되돌림
    if (x.lv >= 1) {
      let bad = null;
      for (let k = 1; k <= x.lv; k++) {
        const since = +x.liveAt[k] || 0, R = mbRevert(mbLiveTrades(g, k, since, trades, st.ev, tm));
        if (k === x.lv) x.p.lv = { n: R.n, m: R.m, t: R.t };
        const dry = g === 'pre' && R.n === 0 ? st.ev.filter(e => e && e.g === g && e.k === k && e.at >= since).length : 0;
        if (R.bad || dry >= MB.dryN) { bad = { k, R, dry }; break; }
      }
      if (bad) {
        const { k, R, dry } = bad, from = x.lv, until = now + MB.offDays * DAY; x.lv = k - 1; x.rest = { k, until, at: now, n: R.n, m: R.m, t: R.t, ...(dry ? { dry } : {}) }; ch = true;
        says.push(`↩ 🛒 ${ko} ${k}단계${dry ? `로 연 회의 ${dry}번 · 산 거래 0건 (AI 비용만 씀)` : `로 산 거래 ${R.n}건 평균 ${sg(R.m)} (t ${R.t})`} → ${from}단계에서 ${k - 1}단계로 내림 · ${MB.offDays}일 쉼 (${md(until)} 뒤 새 줄로 다시 연습)`);
        continue;
      }
    }
    if (mbRest(g, now, st)) continue;
    const boot = mode === 'auto' && !x.boot; if (boot) { x.boot = now; ch = true; }
    for (let guard = 0; guard < 3; guard++) {
      const k = x.lv + 1; if (k > 3) break;
      const P = mbProof(mbProofRows(g, k, +x.since[k] || 0, { rows: o.rows, hbRows: o.hbRows, evRows: o.evRows, t0: st.t0 }));
      x.p[k] = { n: P.n, d: P.days, c: P.coins, m: P.m, t: P.t, h1: P.h1, h2: P.h2 }; ch = true;
      if (mode !== 'auto' || !P.pass) break;
      if (k >= 2 && !boot) { const R = mbRevert(mbLiveTrades(g, k - 1, +x.liveAt[k - 1] || 0, trades, st.ev, tm)); if (!R.ok) break; } // 앞 단계로 산 거래가 15건↑ · 평균 ≥ 0 이어야 다음 단계
      const id = `mb:${g}:${k}`;
      if (!refOk(id, () => ({ rows: mbProofRows(g, k, +x.since[k] || 0, { rows: o.rows, hbRows: o.hbRows, evRows: o.evRows, t0: st.t0 }) }), { ko: `🛒 ${ko} ${k}단계`, now })) break; // 🧮 심판 보류 → 연습 그대로
      x.lv = k; x.liveAt[k] = now; if (k < 3 && !boot) x.since[k + 1] = Math.max(+x.since[k + 1] || 0, now); // 다음 단계는 이 단계가 실전이 된 뒤 줄만 (처음 켤 때는 이미 채점된 줄 그대로)
      says.push(`🛒 ${ko} ${k}단계 증명 (${P.n}건 · ${P.days}일 · 코인 ${P.coins}개 · 평균 ${sg(P.m)} · t ${P.t}${boot ? ' · 이미 채점된 줄' : ''}) → 실전: ${MB_STEP_KO[g](k)} (안전 규칙·크기 그대로)`);
      if (!boot) break; // 처음 켤 때만 이어서 증명
    }
    if (boot && x.lv >= 1 && x.lv < 3 && !(+x.since[x.lv + 1] > 0)) x.since[x.lv + 1] = now; // 빠른 길에서 못 이은 다음 단계는 지금부터 새 줄
  }
  memo.clear();
  if (ch || says.length) mbSave(now, true);
  return says;
}

// ── 요약 (순수 · 서버가 계산 → 폰) ─────────────────────────────────────────
// r: [관문, 단계, 막은 수 오늘, 7일, 다음 단계 n, 날짜, 코인, 평균, t, 상태(s·l·r·o·x·w), 실전 n, 실전 평균, 쉼 끝] · f: [후보, 회의, 통과, 매수]
export function mbSum(cfg = {}, now = Date.now(), o = {}) {
  const st = mbState(), mode = mbMode(cfg), d0 = st.d[kstDay(now)] || { b: {}, f: [0, 0, 0] };
  const d7 = Object.entries(st.d).filter(([k]) => k > kstDay(now - 7 * DAY)).map(([, v]) => v);
  const r = MB_G.map(g => {
    const x = st.g[g] || {}, lv = Math.max(0, Math.min(3, Math.round(+x.lv || 0))), k = lv + 1, P = (x.p || {})[k] || {}, L = (x.p || {}).lv || {};
    const rest = mbRest(g, now, st);
    const ph = mode === 'off' ? 'o' : rest ? 'r' : mode === 'shadow' ? 'w' : lv >= 3 ? 'x' : lv >= 1 ? 'l' : 's';
    return [g, mode === 'auto' ? lv : 0, +d0.b?.[g] || 0, d7.reduce((s, v) => s + (+v.b?.[g] || 0), 0), +P.n || 0, +P.d || 0, +P.c || 0, fin(+P.m) && P.m !== null ? +P.m : null, fin(+P.t) && P.t !== null ? +P.t : null, ph, lv >= 1 ? +L.n || 0 : 0, lv >= 1 && fin(+L.m) && L.m !== null ? +L.m : null, rest ? +x.rest.until : 0];
  });
  const trades = Array.isArray(o.trades) ? o.trades : jTrades(), day = kstDay(now);
  const buy = trades.filter(t => t && !t.gone && meetT(t) && fin(Date.parse(t.opened)) && kstDay(Date.parse(t.opened)) === day).length + (Array.isArray(o.positions) ? o.positions.filter(p => p && fin(+p.openedAt) && kstDay(+p.openedAt) === day && Number.isInteger(p.mno) && !/^(desk|hunt|grid)/.test(String(p.via || ''))).length : 0);
  return { md: mode, r, f: [...(Array.isArray(d0.f) ? d0.f.slice(0, 3).map(v => +v || 0) : [0, 0, 0]), buy] };
}
const nOr = v => (v != null && v !== '' && fin(+v) ? +v : null);
const nn = v => Math.max(0, Math.round(+v || 0));
export function mbIn(M) {
  if (!M || typeof M !== 'object' || !Array.isArray(M.r)) return null;
  const r = M.r.slice(0, MB_G.length).filter(x => Array.isArray(x) && MB_G.includes(x[0])).map(x => [x[0], Math.min(3, nn(x[1])), nn(x[2]), nn(x[3]), nn(x[4]), nn(x[5]), nn(x[6]), nOr(x[7]), nOr(x[8]), Object.keys(MB_PH).includes(x[9]) ? x[9] : 's', nn(x[10]), nOr(x[11]), nn(x[12])]);
  const f = Array.isArray(M.f) ? M.f.slice(0, 4).map(nn) : [0, 0, 0, 0]; while (f.length < 4) f.push(0);
  return { md: ['auto', 'shadow', 'off'].includes(M.md) ? M.md : 'auto', r, f };
}
let slimV = null;
export function mbSlim(cfg = {}, now = Date.now(), o = {}) {
  const key = `${mbMode(cfg)}|${cfg?.mode || ''}`;
  if (!o.force && slimV && slimV.key === key && now - slimV.at < 15e3 && now >= slimV.at) return slimV.v;
  let v = null; try { const s = mbSum(cfg, now, o); v = JSON.stringify(s).length <= MB.slimMax ? s : null; } catch { v = null; }
  slimV = { at: now, key, v }; return v;
}

// ── 글 (📋 줄 · 카드 · kit) ──────────────────────────────────────────────
export function mbTo(x) {
  const [g, lv, , , n, d, c, m, t, ph, ln, lm, u] = x;
  if (ph === 'o') return '⚙ 끔';
  if (ph === 'r') return `~${u ? md(u) : '—'} 쉼 (${lv}단계로 내림)`;
  if (ph === 'x') return `3단계 실전 · 되돌림 점검 ${ln}/${MB.revN}건 ${sg(lm)}`;
  const need = [n < MB.minN && `${n}/${MB.minN}건`, d < MB.minDays && `${d}/${MB.minDays}일`, c < MB.minCoins && `코인 ${c}/${MB.minCoins}`].filter(Boolean);
  const nx = `${lv + 1}단계(${MB_STEP_KO[g](lv + 1)}) `;
  const live = ph === 'l' ? ` · 실전 ${ln}/${MB.upN}건 ${sg(lm)}` : '';
  return nx + (need.length ? `증명까지 ${need.join(' · ')}` : `평균 ${sg(m)} · t ${t ?? '—'} / ${MB.t} · 앞뒤 절반 +·심판`) + live;
}
export const mbFunnel = S => (S ? `오늘 회의 깔때기: 후보 ${S.f[0]} → 회의 ${S.f[1]} → 통과 ${S.f[2]} → 매수 ${S.f[3]}` : '');
export function mbLine(S) {
  if (!S) return '';
  if (S.md === 'off') return '🛒 매수 횟수 늘리기: ⚙ 끔 (예전 관문 그대로)';
  const L = S.r.filter(x => x[1] >= 1).map(x => `${MB_KO[x[0]].split(' ')[0]}${x[1]}`);
  return `🛒 매수 횟수 늘리기${S.md === 'shadow' ? ' (⚙ 기록만)' : ''}: 실전 ${L.length ? L.join('·') + '단계' : '없음'} · 오늘 막은 수 ${S.r.reduce((s, x) => s + x[2], 0)} · ${mbFunnel(S)}`;
}
export const mbHtml = S => { try { const t = mbLine(S); return t ? `<p class="note morebuy">${esc(t)}</p>` : ''; } catch { return ''; } };
export const MB_RULE = `관문(💸 회의 전 점검 · 📝 다인 관망 · 🎯 유진 BTC 5분 · 🎯 유진 기대 수익)이 막은 후보를 그때 샀다면 60분 뒤 얼마였는지 비용(수수료+미끄러짐 왕복) 빼고 채점해요. 단계마다 그 단계가 새로 여는 칸의 막힌 줄이 ${MB.minN}건↑ · ${MB.minDays}일↑ · 코인 ${MB.minCoins}개↑ · 평균 + · t > ${MB.t} · 앞뒤 절반 + · 🧮 심판이면 실전 (한 관문 최대 3단계 · 다음 단계는 앞 단계로 산 거래 ${MB.upN}건↑ 평균 ≥ 0 뒤부터). 단계로 산 거래 ${MB.revN}건↑ 평균 − · t < ${MB.revT} 면 한 단계 내리고 ${MB.offDays}일 쉼. 손절·예산·동시 보유·하루 횟수·공지·호가 얇음·BTC 급락·꼭대기 추격·크기는 그대로.`;
export function mbCard(S, srv = false) {
  if (srv && !S) return '<p class="empty">서버 값 기다리는 중</p>';
  if (!S) return '<p class="empty">아직 기록이 없어요</p>';
  const cls = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
  const L = [`<p class="note"><b>${esc(mbLine(S))}</b></p>`];
  L.push(`<table class="sb"><tr><th>관문</th><th>막은 수<br><small>오늘/7일</small></th><th>단계</th><th>풀었으면 성적</th><th>상태</th></tr>${S.r.map(x => `<tr><td>${esc(MB_KO[x[0]])}</td><td>${x[2]}/${x[3]}</td><td>${x[1]}/3</td><td class="${cls(x[7])}">${x[4] ? `${sg(x[7])} <small>${x[4]}건${x[8] != null ? ` · t ${x[8]}` : ''}</small>` : '—'}</td><td><small>${esc(MB_PH[x[9]] || x[9])} · ${esc(mbTo(x))}</small></td></tr>`).join('')}</table>`);
  L.push(`<p class="note">${esc(mbFunnel(S))}</p>`);
  L.push(`<p class="note muted">${esc(MB_RULE)}</p>`);
  return L.join('');
}
export function mbKit(S) {
  if (!S) return ['—', '아직 없음'];
  if (S.md === 'off') return ['⚙ 끔', '예전 관문'];
  const live = S.r.filter(x => x[1] >= 1).map(x => `${MB_KO[x[0]].split(' ')[0]}${x[1]}`);
  return [live.length ? `🟢 실전 ${live.join('·')}` : S.md === 'shadow' ? '기록만' : '연습', mbFunnel(S)];
}
// ⚙ 지금 설정 (store settings · 화면 없는 곳용)
export const mbCfgNow = () => { try { return settings() || {}; } catch { return {}; } };
