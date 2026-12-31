// 🎯 v226.19 유진 ⏱ 1시간 교체 (코드 · AI 0원 · ⚙ deskSwap · 🎯 v226.24 기본 자동 = 증명되면 실제 교체 · 예전 기본 그림자 폰은 한 번 자동으로 옮김 store.js swap226)
//  근무 중 1시간마다: 데스크 코인 vs 후보 코인(거래대금 상위 30 · ds.pool)의 🌒 체결·호가 기술 그림자 성적(v.trows · 비용 뺀 % · 최근 3일 · 30분 묶음)
//   → 후보가 '확실히' 나을 때만 바꿈: 두 쪽 다 묶음 8개↑ · 후보 평균 > 0 · 차이 ≥ 표준오차 1배 (그리고 ≥ 0.05%p) · 1시간에 최대 2번
//   · 절대 안 바꿈: 보유·주문 중인 코인 · 📌 고정 코인 · 들어온 지 6시간 안 된 코인 (왔다 갔다 막기)
//   · 절대 안 데려옴: ⛔ 뺀 코인 (deskBanOf: 저장된 ⛔ 또는 전체 기록 ⛔ · 목록에서 빠져도 남음) · 교체로 뺀 지 24시간 안 된 코인
//  증명 (그림자 먼저): 교체할 뻔한 때마다 기록 → 6시간 동안 들어올 코인 그림자 평균 − 뺄 코인 그림자 평균 (dl)
//   → 30건↑ · 5일↑ · 날짜 평균 t ≥ 📋 묶음 기준(riskCrit) · 앞뒤 절반 + · 운 거르기(가장 좋은 코인·날 빼도 +) → 증명됨
//   · ⚙ 자동 + 증명됨일 때만 실제로 바꿈 · 켠 뒤 시험 기간(새 날짜 5~20일) 평균이 + 가 아니면 다시 그림자
import { refOk, refDay } from './labrf.js'; // 🧮 v228.92 증명 심판 (보류면 꺼진 그대로 · 다음 날 다시)
import { load, save } from './store.js';
import { statA, aggSum } from './robust.js';
import { deskClusters, deskBanOf, deskBanKeep } from './desk.js';
import { ydProof, YD_MODES, kday } from './inspplus.js';
import { probWin, probFail } from './famcrit.js';

export const SW = { everyMs: 3600e3, win: 3 * 86400e3, minN: 8, minGap: 0.05, maxPer: 2, holdMs: 6 * 3600e3, backMs: 24 * 3600e3, evalMs: 6 * 3600e3, key: 'deskSwap', keep: 300, minProof: 30, minDays: 5 };
const fin = Number.isFinite;
const nm = m => String(m || '').replace(/^KRW-/, '');
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const r3 = v => (v == null || !fin(+v) ? null : +(+v).toFixed(3));
export const swapModeOf = cfg => (YD_MODES.includes(cfg?.deskSwap) ? cfg.deskSwap : 'auto'); // 🎯 v226.24 기본 자동 (예전 그림자)

// ⛔ 뺀 코인 helper 는 desk.js 하나로 (🔧 v226.19 묶음: wt-staff 🔧 v226.16 since·gone 30일 기억과 같은 곳 · 같은 수명)
export { deskBanOf, deskBanKeep } from './desk.js';
// 🔧 v226.19 묶음: 실제로 (다시) 들어온 때 — 🔧 v226.16 since 는 다시 들어와도 첫 때를 남기므로(⛔ 기억) 6시간 지킴은 ds.hist 의 마지막 들어온 때로
export function deskInAt(ds = {}) {
  const at = { ...(ds.since || {}) };
  for (const h of ds.hist || []) for (const m of h?.in || []) if (fin(h?.at) && !(at[m] >= h.at)) at[m] = h.at;
  return at;
}
// 코인 그림자 성적 (최근 SW.win · 30분 묶음) → { n, m, se }
export function swapStat(trows = [], m, now = Date.now(), win = SW.win) {
  const R = trows.filter(r => r?.m === m && fin(r.net) && fin(r.t) && r.t > now - win && r.t <= now);
  return statA(aggSum(deskClusters(R).map(c => [1, c.net, c.net * c.net])));
}
// 교체 계획 (순수): coins 데스크 · pool 후보 · busy(m) 보유·주문 중 · pins 고정 · since · swOut(교체로 뺀 때) · ban(m) → 이유
export function swapPlan({ coins = [], pool = [], trows = [], now = Date.now(), busy = () => false, pins = [], since = {}, swOut = {}, ban = () => '', maxPer = SW.maxPer } = {}) {
  const st = new Map(), S = m => (st.has(m) ? st.get(m) : st.set(m, swapStat(trows, m, now)).get(m));
  let outs = coins.filter(m => !pins.includes(m) && !busy(m) && !(now - (since?.[m] || 0) < SW.holdMs) && S(m).n >= SW.minN && fin(S(m).m));
  let ins = pool.filter(m => !coins.includes(m) && !(now - (swOut?.[m] || -Infinity) < SW.backMs) && S(m).n >= SW.minN && S(m).m > 0 && !ban(m));
  const out = [];
  for (let k = 0; k < maxPer; k++) {
    if (!outs.length || !ins.length) break;
    const o = [...outs].sort((a, b) => S(a).m - S(b).m || (a < b ? -1 : 1))[0], i = [...ins].sort((a, b) => S(b).m - S(a).m || (a < b ? -1 : 1))[0];
    const d = S(i).m - S(o).m, se = Math.sqrt((S(i).se || 0) ** 2 + (S(o).se || 0) ** 2);
    if (!(d >= Math.max(se, SW.minGap) - 1e-9)) break;
    out.push({ out: o, in: i, d: r3(d), se: r3(se), nOut: S(o).n, nIn: S(i).n });
    outs = outs.filter(x => x !== o); ins = ins.filter(x => x !== i);
  }
  return out;
}
// 교체할 뻔한 기록 채점: 6시간 뒤 들어올 코인 그림자 평균 − 뺄 코인 그림자 평균 (둘 다 줄이 있어야 · 없으면 dl null)
export function swapScore(log = [], trows = [], now = Date.now()) {
  let ch = false;
  for (const e of log) {
    if (e.done || now < e.at + SW.evalMs) continue;
    const w = m => trows.filter(r => r?.m === m && fin(r.net) && r.t > e.at && r.t <= e.at + SW.evalMs).map(r => r.net);
    const a = w(e.in), b = w(e.out);
    e.dl = a.length && b.length ? r3(mean(a) - mean(b)) : null; e.done = 1; ch = true;
  }
  return ch;
}
export const swapProof = (log = []) => ydProof(log.filter(e => fin(e.dl)).map(e => ({ t: e.at, v: e.dl, g: e.in })), { minN: SW.minProof, minDays: SW.minDays });
export const swLoad = () => { try { const s = load(SW.key, null); return s && typeof s === 'object' && Array.isArray(s.log) ? s : { log: [], on: false, day: '' }; } catch { return { log: [], on: false, day: '' }; } };
const swSave = s => { try { s.log = s.log.slice(-SW.keep); save(SW.key, s); } catch { /* 기록만 */ } return s; };
// 하루 한 번 증명 확인 (켬 · 시험 기간 끔)
//  🔧 v226.19 검사: ⚙ 자동일 때만 켬 (그림자면 기록만 · 켜 둔 것도 끔 → 자동으로 바꾸면 그날 새로 켜고 시험 기간도 그때부터)
export function swapDaily(s, now = Date.now(), md = 'auto') {
  const today = kday(now);
  if (md !== 'auto' && s.on) { s.on = false; s.at = null; }
  if (s.day === today) return '';
  s.day = today;
  const g = swapProof(s.log);
  s.chk = { n: g.n, B: g.B, mean: g.mean, t: g.t, crit: g.crit, luck: g.luck, ok: g.ok };
  if (!s.on && g.ok && md === 'auto' && refOk('deskSwap', () => ({ ...refDay(g), rows: s.log.filter(e => fin(e.dl)).map(e => ({ m: e.in, at: e.at, v: e.dl })) }), { ko: '🎯 유진 1시간 교체', now })) { s.on = true; s.at = now; return 'on'; }
  if (s.on) {
    const post = probWin(s.log.filter(e => fin(e.dl) && e.at >= (s.at || 0)), e => kday(e.at)), B = new Set(post.map(e => kday(e.at))).size, m = mean(post.map(e => e.dl));
    if (probFail(B, m) || (B > 20 && !(g.mean > 0))) { s.on = false; s.was = now; return 'off'; }
  }
  return '';
}
export function swapText(cfg = {}, s = swLoad()) {
  const md = swapModeOf(cfg), c = s.chk || {}, n = s.log.length;
  if (md === 'off') return '🎯 유진 1시간 교체: ⚙ 끔';
  return `🎯 유진 1시간 교체: ${s.on && md === 'auto' ? '✓ 켜짐' : c.ok ? '증명됨 (⚙ 자동이면 켬)' : '그림자 기록 중'} · 교체할 뻔 ${n}번 · 채점 ${c.n ?? 0}/${SW.minProof} · ${c.B ?? 0}/${SW.minDays}일 · 평균 ${c.mean == null ? '—' : `${c.mean > 0 ? '+' : ''}${c.mean}%p`} · t ${c.t ?? '—'}/${c.crit ?? '—'}`;
}

// 🔧 v226.19 검사: 그림자 교체도 실전처럼 한 번만 (가상 목록 · 들어온 코인 6시간 · 뺀 코인 24시간) → 같은 짝을 매시간 기록하지 않게
//  vs [{ at, out, in }] (24시간 안) → { coins, since, swOut } (실제 목록에 아직 out 이 있고 in 이 없을 때만 바꿔 끼움)
export function swapVirt(ds = {}, vs = [], now = Date.now()) {
  let coins = [...(ds.coins || [])]; const since = { ...(ds.since || {}) }, swOut = { ...(ds.swOut || {}) };
  for (const e of [...vs].sort((a, b) => a.at - b.at)) {
    if (!(now - e.at < SW.backMs)) continue;
    swOut[e.out] = Math.max(swOut[e.out] || 0, e.at);
    if (coins.includes(e.out) && !coins.includes(e.in)) { coins = coins.map(m => (m === e.out ? e.in : m)); since[e.in] = e.at; }
  }
  return { coins, since, swOut };
}

export const methods = {
  // deskTick 이 부름 (5초마다 · 기다리지 않음) · 근무 중 1시간에 한 번만 실제 계산
  deskSwapTick(now = Date.now()) {
    try {
      const md = swapModeOf(this.cfg);
      if (md === 'off' || !this.deskOn?.() || this.deskRO?.()) return null;
      let ph = null; try { ph = this.ph?.()?.phase ?? null; } catch { ph = null; }
      if (ph !== 'trade' || this.dkBuying) return null;
      const s = swLoad();
      if (now - (s.at1 || 0) < SW.everyMs) return null;
      s.at1 = now;
      const ds = this.deskS(), v = this.deskL(), trows = v.trows || [], rows = v.rows || [];
      for (const k of Object.keys(ds.swOut || {})) if (!(now - ds.swOut[k] < SW.backMs)) delete ds.swOut[k];
      if (deskBanKeep(ds, rows, now)) this.deskSaveS(ds);
      swapScore(s.log, trows, now);
      const dch = swapDaily(s, now, md);
      if (dch) { try { this.ui?.say?.('DESK', dch === 'on' ? `🎯 유진 1시간 교체 증명됨 (${s.chk.n}건 · 날짜 평균 +${s.chk.mean}%p · t ${s.chk.t})${md === 'auto' ? ' → 이제 실제로 바꿔요' : ' · ⚙ 그림자라 기록만'}` : '🎯 유진 1시간 교체 다시 그림자 (켠 뒤 성적이 + 가 아님)'); } catch { /* 말만 */ } }
      const pos = this.openAll?.() || this.st?.positions || [];
      const busy = m => pos.some(p => p?.market === m) || this.st?.pending?.market === m || (this.st?.waits || []).some(w => w?.market === m);
      const pool = ds.pool?.length ? ds.pool : (ds.cand || []).map(c => c?.m).filter(Boolean);
      const live = md === 'auto' && s.on === true && this.deskS().coins.length > 0;
      s.vs = (s.vs || []).filter(e => now - e.at < SW.backMs);
      const vd = live ? { coins: ds.coins, since: deskInAt(ds), swOut: ds.swOut || {} } : swapVirt({ ...ds, since: deskInAt(ds) }, s.vs, now);
      const plan = swapPlan({ coins: vd.coins, pool, trows, now, busy, pins: this.deskPins?.() || ds.pins || [], since: vd.since, swOut: vd.swOut, ban: m => deskBanOf(ds, rows, m) });
      for (const p of plan) {
        s.log.push({ at: now, out: p.out, in: p.in, d: p.d, se: p.se, live: live ? 1 : 0 });
        if (!live) s.vs.push({ at: now, out: p.out, in: p.in });
        if (live) {
          ds.coins = ds.coins.map(m => (m === p.out ? p.in : m));
          (ds.swOut ||= {})[p.out] = now;
          (ds.hist ||= []).push({ at: now, in: [p.in], out: [p.out], sw: 1 });
          this.deskSince(ds, [p.in], [p.out], now);
        }
        try { this.ui?.say?.('DESK', `🎯 유진: ${nm(p.out)} → ${nm(p.in)} 교체${live ? '' : ' 후보 (⚙ 그림자 · 기록만)'} (그림자 성적 ${p.d > 0 ? '+' : ''}${p.d}%p)`); } catch { /* 말만 */ }
      }
      if (live && plan.length) { this.deskSaveS(ds); this.dkSet = new Set(this.deskAll ? this.deskAll() : ds.coins); try { this.liveSync?.(); } catch { /* 다음 */ } }
      swSave(s);
      return plan;
    } catch { return null; }
  },
};
