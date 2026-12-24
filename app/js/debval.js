// 🗣📏 v225.7 토론 가치 재기 + 근거별 성적 반영 (코드 · AI 0원 · 그림자 → 증명 · 매매는 안 바꿈)
//  ※ 지금 🤝 합의(consensus.js · 분석 직원 7명 몫)는 토론 전에 정해져 토론 몫이 없음 (토론 글은 승우 AI 만 봄).
//    그래서 '토론 넣은 합의'를 코드로 만들어 잼: 토론 몫 = 강혁 ✅ 주장 하나 +0.1% · 동헌 ✅ 주장 하나 −0.1% (합 ±0.3%까지)
//    (🤝 합의가 점수만으로 낼 때 쓰는 0.1%/점과 같은 크기) · ❌·⚪ 주장은 몫 없음
//  ① 📏 토론 가치: 회의마다 합의 기대(cn · 비용 뺌) 그대로(토론 없이) vs cn + 토론 몫(토론 넣음) → 결정 = 기대 > 0 이고 그 회의 1등(다른 후보 cn 이상)
//     바뀐 회의만: 토론 넣은 결정의 결과 vs 안 바꿨다면 (결과 = '규칙대로 팔았으면' xr · 비용 뺌 · −2~+2.5% 자름 · 안 사면 0)
//     같은 코인 60분 안 재회의는 첫 번만 · t 는 한국 날짜 하루 묶음 · '확실' = 5일↑ + 날짜 수 기준 (🗣 카드와 같음: 5일 2.8 · 10일 2.3)
//     회의 때 기록(DEB·ZEN 줄 dv: { o 토론 없이, w 토론 넣음 ×1, m 근거 무게 씀, b 다른 후보 1등 }) · 예전 줄은 점수판 cn + dc 로 똑같이 계산 (몫이 dc 만으로 정해져 정확함)
//  ② ③ 근거별 무게 (⚙ debateReasonW 자동/그림자/끔): (강혁·동헌 · 근거 키)마다 ✅ 주장한 회의 vs 나머지
//     30번↑ · 앞뒤 반쪽 같은 방향 · 하루 묶음 t 확실 → 반대로 맞음 ×0 · 잘 맞음 ×1.25 · 아니면 ×1
//     채점 회의 +10번마다만 다시 판정 (왔다 갔다 없음) · 켠 뒤 그 근거가 든 회의 20번에서 ×1 이 더 나았으면 ×1 로 되돌림 (그 뒤 회의로만 다시)
//     무게는 '토론 넣은 합의'(📏)에만 씀 → 실제 매수·관문·한도는 그대로
import { load, save, storeIssue } from './store.js';
import { preds } from './journal.js';
import { CAT, clusterRows, tCrit } from './numbers.js';
import { DSTAT, SIDES, sureOf, compare, okDc, keysOf, kstDay } from './debatestats.js';
import { nameOf } from './names.js';

const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const r3 = v => (v == null || !fin(v) ? null : +v.toFixed(3) || 0), r2 = v => (v == null || !fin(v) ? null : +v.toFixed(2) || 0);
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);

// step: ✅ 주장 하나 몫 % · cap: 토론 몫 한도 · minN: 근거 증명 최소 회의 · every: 다시 판정 간격(채점 회의) · revertN: 켠 뒤 확인 회의
export const DV = { step: 0.1, cap: 0.3, minN: 30, every: 10, revertN: 20, up: 1.25, anti: 0, everyMin: 10, hist: 20 };
export const DVW_MODES = ['auto', 'shadow', 'off'];
export const dvwMode = cfg => (DVW_MODES.includes(cfg?.debateReasonW) ? cfg.debateReasonW : 'auto');
export const DV_KEY = 'dvState';
export const rkey = (w, k) => `${w}|${k}`;

// ── 계산 (순수) ──────────────────────────────────────────────────────────
// ✅ 주장 하나의 무게: 든 근거 키(두 숫자면 둘)의 무게 평균 (없으면 ×1)
export const claimMult = (d, mult) => { const ks = keysOf(d); return ks.reduce((s, k) => s + (fin(mult?.[rkey(d.w, k)]) ? mult[rkey(d.w, k)] : 1), 0) / ks.length; };
// 토론 몫 % (강혁 + · 동헌 −) · mult 없으면 ×1
export function debShare(dc, mult = null) {
  let s = 0;
  for (const d of dc || []) if (okDc(d) && d.ok === 1) s += SIDES[d.w].sign * DV.step * claimMult(d, mult);
  return clamp(s, -DV.cap, DV.cap);
}
// 결정: 기대 > 0 이고 그 회의 1등 (b = 다른 후보 합의 기대 중 가장 큰 값)
export const decide = (ev, b) => fin(ev) && ev > 0 && (b == null || !fin(b) || ev >= b);
export const outOf = (ev, b, y) => (decide(ev, b) ? y : 0);
// 회의 한 번 (순수): 토론 없이 o · 토론 넣음 w(×1) · 근거 무게 m
export function dvCalc(cn, b, dc, mult = null) {
  if (!fin(cn)) return null;
  return { o: r3(cn), w: r3(cn + debShare(dc, null)), m: r3(cn + debShare(dc, mult)), b: fin(b) ? r3(b) : null };
}
// 회의 점수판(cn 붙은 board) → 그 코인 dv (engine 기록용)
export function dvRec(board, market, dc, mult = null) {
  try {
    if (!Array.isArray(dc)) return null;
    const me = (board || []).find(x => x?.market === market); if (!me || !fin(me.cn)) return null;
    let b = null; for (const x of board || []) if (x && x.market !== market && !x.pre && !x.ai0 && fin(x.cn) && (b == null || x.cn > b)) b = x.cn;
    return dvCalc(me.cn, b, dc, mult);
  } catch { return null; }
}
// 지금 쓰는 무게 표 { 'B|depth': 0, ... } (⚙ 끔 → 빈 표 = 모두 ×1)
export const multsOf = (s, mode = 'auto') => (mode === 'off' ? {} : Object.fromEntries(Object.entries(s?.mult || {}).filter(([, v]) => fin(v?.x)).map(([k, v]) => [k, v.x])));

// 예측 기록 → 채점된 토론 회의 줄 (시각 순 · 같은 코인 60분 안은 첫 번만)
//  { t, m, y(자름 · w 같은 값: 🗣 compare 가 읽음), day, dc, cn(합의 기대 · 없으면 null), b }
export function dvRows(list = []) {
  const team = new Map(), byAt = new Map(), zen = [];
  for (const p of list || []) {
    if (p?.src === 'TEAM') { team.set(`${p.at}|${p.market}`, p); if (fin(p.cn) && !p.ai0) { const a = byAt.get(p.at) || []; a.push(p); byAt.set(p.at, a); } }
    else if ((p?.src === 'ZEN' || p?.src === 'DEB') && Array.isArray(p.dc)) zen.push(p);
  }
  const rows = [];
  for (const p of zen) {
    const tm = team.get(`${p.at}|${p.market}`), y = tm && !tm.expired ? tm.xr : null, t = Date.parse(p.at);
    if (!fin(y) || !fin(t)) continue;
    let cn = fin(p.dv?.o) ? p.dv.o : fin(tm.cn) ? tm.cn : null, b = null;
    if (p.dv && fin(p.dv.o)) b = fin(p.dv.b) ? p.dv.b : null;
    else for (const x of byAt.get(p.at) || []) if (x.market !== p.market && (b == null || x.cn > b)) b = x.cn;
    const yc = clamp(y, DSTAT.lo, DSTAT.hi);
    rows.push({ t, m: p.market, y: yc, w: yc, day: kstDay(t), dc: p.dc.filter(okDc), cn: fin(cn) ? cn : null, b });
  }
  rows.sort((a, b) => a.t - b.t || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0));
  return clusterRows(rows, DSTAT.clusterMin);
}
// 하루 묶음 t (한 쪽 · 날짜마다 평균 → 날짜들의 t)
export function dayBlockT(items) {
  const by = new Map(); for (const x of items) { const a = by.get(x.day) || []; a.push(x.d); by.set(x.day, a); }
  const ds = [...by.values()].map(mean), B = ds.length, m = mean(ds);
  let t = null;
  if (B >= 2) { const sd = Math.sqrt(ds.reduce((s, x) => s + (x - m) ** 2, 0) / (B - 1)); t = sd > 1e-9 ? r2(clamp(m / (sd / Math.sqrt(B)), -99, 99)) : null; }
  return { days: B, m, t };
}
export const critOf = days => (days >= 2 ? tCrit(DSTAT.sureP, days - 1) : null);
const sureT = T => T.t != null && T.days >= DSTAT.sureDays && Math.abs(T.t) >= (critOf(T.days) ?? Infinity);

// ① 📏 토론 가치 (순수): 'with' = 실제로 쓰는 토론 넣은 합의 (⚙ 자동이면 근거 무게 · 그림자·끔이면 ×1)
export function dvValue(rows, mult = null) {
  const R = (rows || []).filter(r => fin(r.cn)), ch = [];
  for (const r of R) {
    const ew = r.cn + debShare(r.dc, mult), dw = decide(ew, r.b), d0 = decide(r.cn, r.b);
    if (dw !== d0) ch.push({ day: r.day, w: dw ? r.y : 0, o: d0 ? r.y : 0, d: (dw ? r.y : 0) - (d0 ? r.y : 0), toBuy: dw });
  }
  const T = dayBlockT(ch), sure = sureT(T);
  const verdict = sure ? (T.t > 0 ? 'help' : 'harm') : 'none';
  return { n: R.length, ch: ch.length, toBuy: ch.filter(c => c.toBuy).length, mW: r3(mean(ch.map(c => c.w))), mO: r3(mean(ch.map(c => c.o))), m: r3(T.m), t: T.t, days: T.days, crit: r2(critOf(T.days)), sure, verdict };
}
// 근거 무게를 썼다면 (순수): 무게 씀 vs ×1 이 결정을 바꾼 회의
export function dvShadow(rows, mult) {
  const ch = [];
  for (const r of (rows || []).filter(x => fin(x.cn))) {
    const a = r.cn + debShare(r.dc, mult), b = r.cn + debShare(r.dc, null);
    if (decide(a, r.b) !== decide(b, r.b)) ch.push({ day: r.day, d: outOf(a, r.b, r.y) - outOf(b, r.b, r.y) });
  }
  const T = dayBlockT(ch);
  return { ch: ch.length, m: r3(mean(ch.map(c => c.d))), t: T.t, days: T.days };
}

// ② 근거 증명 (순수): 그 사람이 그 근거로 ✅ 주장한 회의 vs 나머지 · 30번↑ · 앞뒤 반쪽 같은 방향 · 하루 묶음 t 확실
export const cites = (r, w, k) => r.dc.some(d => d.w === w && d.ok === 1 && keysOf(d).includes(k));
export function reasonProof(rows, w, k) {
  const R = rows || [], sign = SIDES[w].sign, isIn = r => cites(r, w, k);
  const c = compare(R, isIn, sign, DSTAT), h = Math.floor(R.length / 2);
  const c1 = compare(R.slice(0, h), isIn, sign, DSTAT), c2 = compare(R.slice(h), isIn, sign, DSTAT);
  const sg = Math.sign(c.contrast || 0), halves = !!sg && Math.sign(c1.contrast || 0) === sg && Math.sign(c2.contrast || 0) === sg;
  const ok = c.n >= DV.minN && c.nOut > 0 && c.right != null && halves && sureOf(c);
  return { w, k, n: c.n, nOut: c.nOut, mean: c.mean, meanOut: c.meanOut, contrast: c.contrast, t: c.t, days: c.days, right: c.right, h1: c1.contrast, h2: c2.contrast, halves, ok, x: ok ? (c.right ? DV.up : DV.anti) : 1 };
}
// 증명 볼 근거 후보: ✅ 주장에 든 키 (숫자표에 있는 것만)
export function reasonKeys(rows) {
  const out = new Set();
  for (const r of rows || []) for (const d of r.dc) if (d.ok === 1) for (const k of keysOf(d)) if (CAT[k]) out.add(rkey(d.w, k));
  return [...out].sort();
}

// ③ 하루 몇 번 (순수): 되돌리기 확인 → 채점 회의 +10 이면 다시 판정
//  s: { v, n(지난 판정 때 채점 회의 수), mult: { key: { x, from, at, n, t, days, ok? } }, rv: { key: { at, cut, m } }, hist }
export function dvStep(s0, rows, mode = 'auto', now = Date.now()) {
  const b = s0 && typeof s0 === 'object' && !Array.isArray(s0) ? s0 : {};
  const s = { v: 1, n: 0, ...b, mult: { ...(b.mult || {}) }, rv: { ...(b.rv || {}) }, hist: [...(b.hist || [])] }, changes = [];
  if (mode === 'off') return { s, changes };
  const R = rows || [], V = R.filter(r => fin(r.cn));
  // 되돌리기: 켠 뒤 그 근거가 든 회의 20번 (토론 넣은 합의가 있는 것) → 이 근거만 ×1 로 둔 쪽이 더 나았으면
  for (const [key, m] of Object.entries(s.mult)) {
    if (m.ok) continue;
    const [w, k] = key.split('|'), A = V.filter(r => r.t > m.from && cites(r, w, k)).slice(0, DV.revertN);
    if (A.length < DV.revertN) continue;
    const full = multsOf(s), one = { ...full, [key]: 1 };
    const d = A.reduce((a, r) => a + outOf(r.cn + debShare(r.dc, full), r.b, r.y) - outOf(r.cn + debShare(r.dc, one), r.b, r.y), 0) / A.length;
    if (d < 0) { delete s.mult[key]; s.rv[key] = { at: now, cut: A.at(-1).t, m: r3(d), x: m.x }; changes.push({ kind: 'revert', key, x: m.x, m: r3(d), n: A.length }); }
    else s.mult[key] = { ...m, ok: 1, chk: r3(d) };
  }
  if (R.length >= (s.n || 0) + DV.every) {
    s.n = R.length; s.at = now;
    const keys = new Set([...reasonKeys(R), ...Object.keys(s.mult)]);
    for (const key of keys) {
      const [w, k] = key.split('|'); if (!SIDES[w]) continue;
      const cut = s.rv[key]?.cut ?? -Infinity, P = reasonProof(R.filter(r => r.t > cut), w, k), cur = s.mult[key];
      if (P.ok) {
        if (!cur || cur.x !== P.x) { s.mult[key] = { x: P.x, from: now, at: now, n: P.n, t: P.t, days: P.days }; changes.push({ kind: P.x > 1 ? 'up' : 'zero', key, x: P.x, n: P.n, t: P.t, days: P.days }); }
        else s.mult[key] = { ...cur, n: P.n, t: P.t, days: P.days };
      } else if (cur) { delete s.mult[key]; changes.push({ kind: 'drop', key, x: cur.x, n: P.n, t: P.t, days: P.days }); }
    }
  }
  if (changes.length) s.hist = [...changes.map(c => ({ at: now, mode, ...c })), ...s.hist].slice(0, DV.hist);
  return { s, changes };
}

// ── 저장 · 틱 ────────────────────────────────────────────────────────────
export const dvState = () => { try { const s = load(DV_KEY, null); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
export function dvTick(cfg, now = Date.now(), { list = null } = {}) {
  const mode = dvwMode(cfg); if (mode === 'off') return null; // ⚙ 끔 → 판정 안 함 (상태는 남김 · 무게는 모두 ×1)
  if (!list && (storeIssue.bad?.preds || storeIssue.bigHold)) return null;
  const st = dvState(), { s, changes } = dvStep(st, dvRows(list || preds()), mode, now);
  if (changes.length || s.n !== st.n) save(DV_KEY, s);
  return { s, changes };
}
const kname = key => { const [w, k] = key.split('|'); return `${nameOf(SIDES[w]?.who || '')} ${CAT[k]?.ko || k}`; };
export function dvText(c, mode = 'auto') {
  const sh = mode !== 'auto' ? ' (그림자: 기록만)' : '';
  if (c.kind === 'zero') return `🗣⚖ ${kname(c.key)} 근거가 반대로 맞음 (${c.n}번 · ${c.days}일 · t ${c.t}) → 토론 넣은 합의에서 ×0${sh}`;
  if (c.kind === 'up') return `🗣⚖ ${kname(c.key)} 근거가 잘 맞음 (${c.n}번 · ${c.days}일 · t ${c.t}) → 토론 넣은 합의에서 ×1.25${sh}`;
  if (c.kind === 'revert') return `🗣⚖ ${kname(c.key)} 무게 되돌림: 켠 뒤 ${c.n}번에서 ×1 이 더 나았음 (회의당 ${c.m}%) → ×1`;
  return `🗣⚖ ${kname(c.key)} 무게 끔: 증명 풀림 → ×1`;
}
export const methods = {
  dvTick(now = Date.now()) {
    if (now - (this.dvPolled || 0) < DV.everyMin * 60e3) return null;
    this.dvPolled = now;
    let r = null; try { r = dvTick(this.cfg, now); } catch { return null; }
    for (const c of r?.changes || []) { try { this.log(dvText(c, dvwMode(this.cfg)), 'BULL'); } catch { /* 기록만 */ } }
    return r;
  },
  // 회의 기록 때: 그 코인 dv (⚙ 끔이면 무게 없이)
  dvFor(board, market, dc) { try { return dvRec(board, market, dc, multsOf(dvState(), dvwMode(this.cfg))); } catch { return null; } },
};

// ── 카드 (🗣 숫자 토론 성적 아래) ────────────────────────────────────────
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pc = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : ''}${(+v).toFixed(2)}%`);
const VERD = { help: '도움 됨', none: '차이 없음', harm: '해로움' };
export function badgeOf(key, s, mode) {
  if (mode === 'off') return '— 꺼짐';
  const m = s?.mult?.[key], tag = mode === 'auto' ? '켜짐' : '그림자';
  if (m && m.x === 0) return `⚠️ 반대로 맞음 (×0 · ${tag})`;
  if (m && m.x > 1) return `✅ 잘 맞음 (×${DV.up} · ${tag})`;
  if (s?.rv?.[key]) return '↩ 되돌림 (×1 · 다시 증명 중)';
  return '— 증명 전';
}
export function dvCard(list = preds(), cfg = {}, st = dvState()) {
  const mode = dvwMode(cfg), R = dvRows(list), mult = multsOf(st, mode), used = mode === 'auto' ? mult : null;
  const V = dvValue(R, used), S = dvShadow(R, mult);
  const rec = V.verdict === 'harm' ? ' → ⚙ 토론 줄이기 고려' : V.verdict === 'help' ? ' → 토론 유지' : '';
  const head = `<h3>📏 토론 가치</h3><div class="row"><span>📏 토론이 바꾼 것</span><small>${V.n}번 중 ${V.ch}번${V.ch ? ` · 바꾼 결정의 결과 <b>${pc(V.mW)}</b> vs 안 바꿨다면 ${pc(V.mO)} · t ${V.t ?? '—'} (${V.days}일)` : ''} → <b>${VERD[V.verdict]}${V.sure ? ' 확실' : ''}</b>${esc(rec)}</small></div>`;
  const ways = [];
  for (const w of ['B', 'R']) {
    const keys = reasonKeys(R).filter(x => x.startsWith(`${w}|`));
    const ps = keys.map(key => ({ key, ...reasonProof(R.filter(r => r.t > (st?.rv?.[key]?.cut ?? -Infinity)), w, key.split('|')[1]) })).filter(p => p.n >= DSTAT.minN && p.nOut > 0).sort((a, b) => b.n - a.n).slice(0, 8);
    if (!ps.length) continue;
    ways.push(`<p><small>${esc(nameOf(SIDES[w].who))} (${SIDES[w].ko})</small></p>` + ps.map(p => `<div class="row"><span>${esc(CAT[p.k]?.ko || p.k)} <small class="muted">${esc(p.k)}</small></span><small>${p.n}번 · 차이 ${pc(p.contrast)} · t ${p.t ?? '—'} (${p.days}일) · ${esc(badgeOf(p.key, st, mode))}</small></div>`).join(''));
  }
  const body = `<h3>⚖ 근거별 무게 (${mode === 'auto' ? '자동' : mode === 'shadow' ? '그림자' : '꺼짐'})</h3>` + (ways.length ? ways.join('') : `<p class="empty">근거마다 ✅ 주장이 ${DSTAT.minN}번 넘게 쌓이면 보여요 (무게는 ${DV.minN}번부터).</p>`)
    + `<div class="row"><span>근거 무게를 썼다면</span><small>바뀐 회의 ${S.ch}번 · 결과 차이 ${pc(S.m)}${S.ch ? ` (회의당 · t ${S.t ?? '—'} · ${S.days}일)` : ''}</small></div>`;
  return head + body + `<p class="note">🤝 합의(분석 직원 7명)는 토론 전에 정해져 토론 몫이 없어요. 여기선 ✅ 주장 하나를 ±${DV.step}% (합 ±${DV.cap}%까지)로 쳐서 '토론 넣은 합의'를 코드로 만들어 비교해요. 결정 = 기대 > 0 이고 그 회의 1등 · 결과는 '규칙대로 팔았으면'(비용 뺌 · 안 사면 0). 근거 무게(⚠️ ×0 · ✅ ×${DV.up})는 ${DV.minN}번↑ · 앞뒤 반쪽 같은 방향 · 하루 묶음 t 확실일 때만 · 채점 회의 +${DV.every}번마다 다시 판정 · 켠 뒤 ${DV.revertN}번에서 ×1 이 나았으면 되돌림. 실제 매수·관문은 안 바뀌어요 (추천만 보여 줌).</p>`;
}
