// 🧪 v228.x 승우 지난 실수 · 📈 승우 결재 성적표 · 확신도 자동 (대표님 결정 '17, 20')
//  17 🧪 지난 실수 (⚙ aceMiss 'live' 기본 · 'off'): 승우 결재 지시문 user 끝에 짧은 줄 (최대 3줄 · 줄마다 60자 안)
//     최근 3일 · 같은 모드 · 🔭 관망 성적표(holdBook)의 채점 끝난 줄만 (회의 65분 뒤 채점 → 미래 값 없음)
//     승우 관망(k 'ace' · 🎚 기준 아래로 관망된 승우 매수 의견은 뺌 · 그 뒤 실제로 산 줄은 뺌)
//     비용 뺀 30분 ≥ +1% 최대 2줄 (놓침) + ≤ −1% 1줄 (피함 · 균형) · 10분 기억 (회의마다 안 읽음)
//  20 📈 승우 결재 성적표 (🔎 관문 현황 카드 옆 · 기록 탭): 날마다 · 7일
//     승우 산다(k 'buy') 비용 뺀 30분 평균·n vs 승우 관망(k 'ace' · 코드 관문 다 넘은 후보) 30분 평균·n · '관망이 놓친 +1%↑' 수
//     확신도 자동 (⚙ aceTune 'live' 기본 · 'off'): KST 하루 한 번 · 09:00 뒤 첫 회의 때
//       최근 산 것 20줄(20↑) 평균 < −0.10% → 확신 기준 +5 (최대 60) · 먼저 봄 (돈 지키기 먼저)
//       아니면 최근 관망 40줄(40↑) 평균 > +0.10% 이고 산 것 평균보다 크면 → −5 (최소 45) · 아니면 그대로
//       기준이 45~60 밖(직접 고른 값)이면 안 건드림 · 🔥 aceAggr 끔 또는 aceTune 끔 → 자동 안 함 + 자동으로 바꾼 값 되돌림
//  가벼운 모듈 · 엔진에는 simpass installSp 자리에서 붙음 (회의 자료 만들기 meetCtx 앞 · 오토 기준 needConf)
//  engine.js·broker.js·notify.js·exitx.js·labhr.js 안 바꿈 · 새 요청·새 시계 없음 · 서버 → 폰 작은 묶음 (al · 30초 기억)
import { load, save, settings as sGet, saveSettings as sSet, srvView } from './store.js';
import { hbRows, HB_KO } from './holdbook.js';
import { AG, agLive, agMode } from './aceaggr.js';

export const AL = Object.freeze({ st: 'aceLearnSt', mDays: 3, up: 1, dn: -1, nUp: 2, nDn: 1, lnMax: 60, memoMs: 10 * 60e3, days: 7, hN: 40, bN: 20, hMin: 0.10, bMax: -0.10, step: 5, lo: 45, hi: 60, hour: 9, slimMs: 30e3, hist: 10 });
const DAY = 86400e3;
const fin = Number.isFinite;
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const sg = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : ''}${(+v).toFixed(2)}%`);
const esc0 = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const kd = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');
const kHour = ms => new Date(ms + 9 * 3600e3).getUTCHours();
const obj0 = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

export const alMissMode = cfg => (cfg?.aceMiss === 'off' ? 'off' : 'live');
export const alTuneMode = cfg => (cfg?.aceTune === 'off' ? 'off' : 'live');
// 자동이 움직여도 되나: 🔥 공격 성향 켬 · ⚙ aceTune 켬 · 직접 주문 아님
export const alTuneOn = (cfg, now = Date.now()) => alTuneMode(cfg) === 'live' && agLive(cfg, now) && cfg?.mode !== 'hand';
export const alState = () => { try { return obj0(load(AL.st, null)); } catch { return {}; } };
const putAl = s => { try { save(AL.st, s); } catch { /* 기록만 */ } return s; };

// ── 줄 고르기 (순수) ────────────────────────────────────────────────────
const modeOf = cfg => (cfg?.mode === 'live' || cfg?.mode === 'hand' ? cfg.mode : 'dry');
const rowMode = r => (r?.md === 'live' || r?.md === 'hand' ? r.md : 'dry');
export const g30 = r => (Array.isArray(r?.g) && r.g[0] != null && fin(+r.g[0]) ? +r.g[0] : null);
// 승우 관망 (코드 관문을 다 넘고 승우가 관망 · 그 뒤 실제로 산 줄은 뺌) · 채점 끝난 줄만
export const isHold = r => !!r && r.k === 'ace' && !r.b && g30(r) != null;
// 승우 산다 (결재 통과 · 매수 직전 관문에서 막혔어도 승우 판단은 산다) · 채점 끝난 줄만
export const isBuy = r => !!r && r.k === 'buy' && g30(r) != null;
const sameMode = (rows, cfg, now) => (Array.isArray(rows) ? rows : []).filter(r => r && typeof r === 'object' && fin(+r.at) && +r.at <= now && rowMode(r) === modeOf(cfg));

// ── 17 🧪 지난 실수 ─────────────────────────────────────────────────────
const coin = m => String(m || '').replace(/^KRW-/, '').slice(0, 10);
const whyOf = r => { const c = (Array.isArray(r.c) ? r.c : []).find(x => x !== 'nocode' && x !== 'below_bar'); return String(c ? HB_KO[c] || c : '이유 없음').slice(0, 10); };
const clip = s => (s.length <= AL.lnMax ? s : s.slice(0, AL.lnMax));
export function alMissCases(rows, cfg = {}, now = Date.now()) {
  const xs = sameMode(rows, cfg, now).filter(r => isHold(r) && now - r.at <= AL.mDays * DAY && now - r.at >= 30 * 60e3 && !(Array.isArray(r.c) && r.c.includes('below_bar')));
  const up = xs.filter(r => g30(r) >= AL.up).sort((a, b) => g30(b) - g30(a) || b.at - a.at).slice(0, AL.nUp);
  const dn = xs.filter(r => g30(r) <= AL.dn).sort((a, b) => g30(a) - g30(b) || b.at - a.at).slice(0, AL.nDn);
  return { up, dn };
}
export const alMissLine = (r, miss) => clip(`🧪 지난 관망 ${md(r.at)} ${coin(r.m)}(${whyOf(r)}): 30분 ${sg(r2(g30(r)))} ${miss ? '놓침' : '피함'}`);
export function alMissText(rows, cfg = {}, now = Date.now()) {
  const { up, dn } = alMissCases(rows, cfg, now);
  return [...up.map(r => alMissLine(r, true)), ...dn.map(r => alMissLine(r, false))].slice(0, 3).join('\n');
}
// 승우 지시문 user 끝 (10분 기억 · 끄면 '')
let missMemo = null;
export const alMissReset = () => { missMemo = null; };
export function alMissBlock(cfg = {}, now = Date.now(), o = {}) {
  if (alMissMode(cfg) === 'off') return '';
  const key = modeOf(cfg);
  if (!o.rows && missMemo && missMemo.key === key && now >= missMemo.at && now - missMemo.at < AL.memoMs) return missMemo.v;
  let v = '';
  try { v = alMissText(o.rows || hbRows(), cfg, now); } catch { v = ''; }
  if (!o.rows) missMemo = { at: now, key, v };
  return v;
}

// ── 20 📈 성적표 (순수) ─────────────────────────────────────────────────
const stat = a => { const v = a.map(g30); return [v.length, r2(mean(v))]; };
// → { d: [[mm/dd, 산 n, 산 평균, 관망 n, 관망 평균, 놓친 +1%↑]...] (최근 날 먼저 · 줄 있는 날만) , t: 7일 같은 5개, c: 기준, on, x: 마지막 자동 바꿈 }
export function alSum(cfg = {}, now = Date.now(), o = {}) {
  const R = sameMode(o.rows || hbRows(), cfg, now).filter(r => now - r.at <= AL.days * DAY);
  const H = R.filter(isHold), B = R.filter(isBuy);
  const row = (h, b) => [...stat(b), ...stat(h), h.filter(r => g30(r) >= AL.up).length];
  const d = [];
  for (let i = 0; i < AL.days; i++) {
    const k = kd(now - i * DAY), h = H.filter(r => kd(r.at) === k), b = B.filter(r => kd(r.at) === k);
    if (h.length || b.length) d.push([k.slice(5).replace('-', '/'), ...row(h, b)]);
  }
  const st = o.st || alState(), x = st.last && typeof st.last === 'object' ? st.last : null;
  return { d, t: row(H, B), c: fin(+cfg.minConfidence) ? +cfg.minConfidence : null, on: alTuneOn(cfg, now) ? 1 : 0, ...(x && fin(+x.f) && fin(+x.t) ? { x: [String(x.d || '').slice(5), +x.f, +x.t] } : {}) };
}
// 서버 stSlice 는 자주 부름 → 30초 기억
let slim = null;
export const alSlimReset = () => { slim = null; };
export function alSlim(cfg = {}, now = Date.now(), o = {}) {
  const key = `${modeOf(cfg)}|${cfg?.minConfidence}|${alTuneOn(cfg, now) ? 1 : 0}`;
  if (!o.force && slim && slim.key === key && now >= slim.at && now - slim.at < AL.slimMs) return slim.v;
  let v = null; try { v = alSum(cfg, now, o); } catch { v = null; }
  slim = { at: now, key, v };
  return v;
}
// 폰에서 받기 (검사 · 크기 제한)
const nOr = v => (v != null && fin(+v) ? +v : null);
const cnt = v => Math.max(0, Math.round(fin(+v) ? +v : 0));
const five = a => (Array.isArray(a) ? [cnt(a[0]), nOr(a[1]), cnt(a[2]), nOr(a[3]), cnt(a[4])] : [0, null, 0, null, 0]);
export function alIn(M) {
  if (!M || typeof M !== 'object' || !Array.isArray(M.t)) return null;
  const d = (Array.isArray(M.d) ? M.d : []).slice(0, AL.days).filter(Array.isArray).map(r => [String(r[0] ?? '').slice(0, 5), ...five(r.slice(1))]);
  const x = Array.isArray(M.x) && fin(+M.x[1]) && fin(+M.x[2]) ? { x: [String(M.x[0] ?? '').slice(0, 5), +M.x[1], +M.x[2]] } : {};
  return { d, t: five(M.t), c: nOr(M.c), on: M.on ? 1 : 0, ...x };
}
const pair = (n, m) => (n ? `${sg(m)} (${n})` : '— (0)');
export function alLines(x) {
  if (!x) return [];
  const [bn, bm, hn, hm, ms] = x.t;
  const L = [`📈 7일 승우 산다 ${pair(bn, bm)} · 관망 ${pair(hn, hm)} · 관망이 놓친 +1%↑ ${ms}`];
  for (const r of x.d) L.push(`${r[0]} 산다 ${pair(r[1], r[2])} · 관망 ${pair(r[3], r[4])} · 놓친 ${r[5]}`);
  L.push(`🎚 확신 기준 ${x.c ?? '—'} · 자동 ${x.on ? '켬' : '꺼짐'}${x.x ? ` · 마지막 ${x.x[0]} ${x.x[1]}→${x.x[2]}` : ''}`);
  return L;
}
export const AL_RULE = `비용 뺀 30분 (🔭 관망 성적표 채점 · 회의 65분 뒤). 하루 한 번 09시 뒤 첫 회의: 산 것 최근 ${AL.bN}줄 평균 < ${AL.bMax}% → 확신 기준 +${AL.step} (최대 ${AL.hi}) · 관망 최근 ${AL.hN}줄 평균 > +${AL.hMin.toFixed(2)}% 이고 산 것보다 높으면 −${AL.step} (최소 ${AL.lo}). 🔥 끄면 자동 안 함 · 되돌림.`;
export function alCard(x, esc = esc0) {
  if (!x) return '<p class="empty">채점 끝난 회의 줄이 아직 없어요</p>';
  return alLines(x).map((l, i) => `<p class="note${i ? ' muted' : ''}">${esc(l)}</p>`).join('') + `<p class="note muted">${esc(AL_RULE)}</p>`;
}

// ── 20 확신도 자동 (순수 판단) ──────────────────────────────────────────
export function alTuneCalc(rows, cfg = {}, now = Date.now()) {
  const R = sameMode(rows, cfg, now).sort((a, b) => a.at - b.at);
  const H = R.filter(isHold).slice(-AL.hN), B = R.filter(isBuy).slice(-AL.bN);
  const hm = r2(mean(H.map(g30))), bm = r2(mean(B.map(g30))), cur = +cfg.minConfidence;
  const base = { from: cur, to: cur, hn: H.length, hm, bn: B.length, bm };
  if (!(fin(cur) && cur >= AL.lo && cur <= AL.hi)) return { ...base, why: '직접 고른 기준' };
  if (B.length >= AL.bN && bm < AL.bMax) return cur < AL.hi ? { ...base, to: Math.min(AL.hi, cur + AL.step), why: `산 것 평균 ${sg(bm)}` } : { ...base, why: '이미 최대' };
  if (H.length >= AL.hN && hm > AL.hMin && (bm == null || hm > bm)) return cur > AL.lo ? { ...base, to: Math.max(AL.lo, cur - AL.step), why: `관망이 놓친 평균 ${sg(hm)}` } : { ...base, why: '이미 최소' };
  return { ...base, why: '그대로' };
}
export const alSay = r => `📈 승우 확신도 ${r.from}→${r.to}: ${r.why}`;

// 설정 바꾸기 (⚙ 저장 + 엔진)
const setConf = (eng, v, o = {}) => {
  const get = o.settings || sGet, put = o.saveSettings || sSet;
  try { const c0 = get() || {}; put({ ...c0, minConfidence: v }); } catch { /* 엔진 값은 바꿈 */ }
  if (eng?.cfg) eng.cfg.minConfidence = v;
};
// 되돌릴 값: 자동 전 값 (🔥 끔이면 50 → 60 · agSync 와 같은 규칙)
// ↩ 🔥 쉬는 중이면 50 으로만 (쉼은 aceaggr 가 60 으로 바꿔 씀 · 쉼 끝나면 다시 50) · ⚙ 끔이면 60
const backOf = (st, cfg) => { const b = fin(+st.base) ? +st.base : AG.conf; return agMode(cfg) !== 'live' && b === AG.conf ? AG.conf0 : b; };
// ⚙ 저장 때: 🔥 또는 자동을 끄면 자동으로 바꾼 값 되돌림 (같은 저장에서 확신 기준을 직접 바꿨으면 그대로)
export function alSync(c, conf0 = undefined, st = alState()) {
  if (!c || typeof c !== 'object' || alTuneOn(c) || !fin(+st.cur)) return c;
  if (+c.minConfidence !== +st.cur || (conf0 !== undefined && +conf0 !== +c.minConfidence)) return c;
  c.minConfidence = backOf(st, c);
  return c;
}

// 엔진 고리 (회의 자료 만들기 앞) · 하루 한 번 · → 바꾼 결과 또는 null
export function alStep(eng, now = Date.now(), o = {}) {
  try { if (!o.force && srvView()) return null; } catch { /* 계속 */ }
  const cfg = eng?.cfg; if (!cfg) return null;
  const st = alState(), say = t => { try { eng.ui?.say?.('ACE', t); } catch { /* 말만 */ } };
  // 직접 바꿨으면 (자동 값이 아님) 따라가던 칸을 지움
  if (fin(+st.cur) && +cfg.minConfidence !== +st.cur) { delete st.cur; delete st.base; putAl(st); }
  if (!alTuneOn(cfg, now)) {
    if (fin(+st.cur)) { const f = +cfg.minConfidence, t = backOf(st, cfg); delete st.cur; delete st.base; putAl(st); if (t !== f) { setConf(eng, t, o); say(`📈 승우 확신도 자동 끔: ${f}→${t} 되돌림`); return { from: f, to: t, back: 1 }; } }
    return null;
  }
  const today = kd(now);
  if (kHour(now) < AL.hour || st.day === today) return null;
  st.day = today;
  let r = null; try { r = alTuneCalc(o.rows || hbRows(), cfg, now); } catch { r = null; }
  if (!r) { putAl(st); return null; }
  st.chk = [today, r.hn, r.hm, r.bn, r.bm];
  if (r.to !== r.from) {
    if (!fin(+st.base)) st.base = r.from;
    st.cur = r.to; st.last = { d: today, f: r.from, t: r.to, hm: r.hm, bm: r.bm };
    st.h = [...(Array.isArray(st.h) ? st.h : []), [today, r.from, r.to]].slice(-AL.hist);
    if (st.cur === st.base) { delete st.cur; delete st.base; } // 원래 값으로 돌아오면 따라가기 끝
    putAl(st); setConf(eng, r.to, o); say(alSay(r));
    return r;
  }
  putAl(st);
  return null;
}

// ── 엔진에 붙이기 (simpass installSp 자리) ──────────────────────────────
export function alInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.alInst) return;
  P.alInst = 1;
  const wrap = (k, fn) => { const o = P[k]; if (typeof o !== 'function') return; P[k] = function (...a) { return fn.call(this, o, a); }; };
  // 회의 자료 만들기 앞: 하루 한 번 확신도 자동 (자료가 바뀐 기준을 바로 씀)
  wrap('meetCtx', function (o, a) { try { alStep(this, Date.now()); } catch { /* 기준 그대로 */ } return o.apply(this, a); });
  // 오토는 시작할 때 기준을 적어 둠 → 자동으로 바꾼 기준(45~60)이면 ⚙ 기준을 따름 (직접 고른 70·80 은 그대로)
  wrap('needConf', function (o, a) {
    const v = o.apply(this, a);
    // 🔧 검토: 오토 기준이 기본값(50·60)이거나 자동 전·자동이 거친 값일 때만 (오토를 55 로 직접 켰으면 그대로)
    try { const s = alState(), m = +this.st?.auto?.minConf, ok = new Set([AG.conf, AG.conf0, +s.base, ...(Array.isArray(s.h) ? s.h.flatMap(x => (Array.isArray(x) ? [+x[1], +x[2]] : [])) : [])]); if (this.autoOn && fin(+s.cur) && +this.cfg?.minConfidence === +s.cur && m >= AL.lo && m <= AL.hi && ok.has(m) && alTuneOn(this.cfg) && typeof this.baseConf === 'function') return this.baseConf(); } catch { /* 예전 그대로 */ }
    return v;
  });
}
