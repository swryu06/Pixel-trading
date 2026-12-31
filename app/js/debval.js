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
//  v225.7 검사 고침: ① 근거가 약 30개라 하나씩 5% 로 보면 차이 없는 세계에서도 거의 늘 몇 개가 '증명'됨
//     → 기준 t = max(🗣 카드 '확실' · t(한쪽 p DV.a ÷ 그쪽 근거 수 m)) · 반쪽마다 ✅ 10번↑ · 반쪽 t 도 같은 방향 (모의: tests/app/v2257.test.mjs)
//   ② 다시 판정은 '지난 판정 뒤 새로 채점된 회의 10번'(시각 lastT 기준) → 오래된 기록이 잘려도·백업을 불러와도 멈추지 않음
//   ③ 카드는 회의 때 기록한 dv(w · m)를 씀 · 예전 줄은 그 시각에 켜져 있던 무게만 (켠 뒤 회의만 · 증명에 쓴 회의로 자기 채점 안 함)
//   ④ 토론이 1등을 바꾸면(다른 후보 ↔ 이 코인) 다른 후보의 결과(같은 회의 TEAM xr)로 셈 · 모르면 판정에서 뺌 (카드에 '1등 바뀜' 따로)
//   ⑤ 되돌리기 확인은 결정이 바뀐 회의 5번↑ 쌓일 때까지 계속 봄 · 결과는 저장
//   ⑥ 여기 '토론 넣은 합의'는 가상 몫(✅ ±0.1%) → 카드에 그 기준이라고 씀 · 실제 🤝 합의(cn)에는 안 들어감
//     (실제 합의에 넣게 되면 강혁 ×1.25 · 동헌 ×0 은 '더 사게 하는' 장치라 📋 FAM/K · riskCrit · 시험 기간을 거쳐야 함)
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
export const DV = { step: 0.1, cap: 0.3, minN: 30, every: 10, revertN: 20, revertFlips: 5, halfN: 10, a: 0.002, up: 1.25, anti: 0, everyMin: 10, hist: 20 };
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
// 무엇을 사나: 'me' 이 코인 · 'b' 다른 후보 1등 (기대 > 0 이고 이 코인보다 위) · null 안 삼
export const choiceOf = (ev, b) => (decide(ev, b) ? 'me' : fin(b) && b > 0 ? 'b' : null);
// 결과 (회의 줄 r: y 이 코인 · yb 다른 후보 · 모르면 null)
export const resOf = (c, r) => (c === 'me' ? r.y : c === 'b' ? (fin(r.yb) ? r.yb : null) : 0);
export const outOf = (ev, b, y, yb = null) => resOf(choiceOf(ev, b), { y, yb });
// 회의 한 번 (순수): 토론 없이 o · 토론 넣음 w(×1) · 근거 무게 m
export function dvCalc(cn, b, dc, mult = null) {
  if (!fin(cn)) return null;
  return { o: r3(cn), w: r3(cn + debShare(dc, null)), m: r3(cn + debShare(dc, mult)), b: fin(b) ? r3(b) : null };
}
// 다른 후보 1등 (기대 · 코인)
function bestOther(board, market) {
  let b = null, bm = null;
  for (const x of board || []) if (x && x.market !== market && !x.pre && !x.ai0 && fin(x.cn) && (b == null || x.cn > b)) { b = x.cn; bm = x.market; }
  return { b, bm };
}
// 회의 점수판(cn 붙은 board) → 그 코인 dv (engine 기록용)
export function dvRec(board, market, dc, mult = null) {
  try {
    if (!Array.isArray(dc)) return null;
    const me = (board || []).find(x => x?.market === market); if (!me || !fin(me.cn)) return null;
    const { b, bm } = bestOther(board, market), d = dvCalc(me.cn, b, dc, mult);
    return d && bm ? { ...d, bm } : d;
  } catch { return null; }
}
// 지금 쓰는 무게 표 { 'B|depth': 0, ... } (⚙ 끔 → 빈 표 = 모두 ×1)
export const multsOf = (s, mode = 'auto') => (mode === 'off' ? {} : Object.fromEntries(Object.entries(s?.mult || {}).filter(([, v]) => fin(v?.x)).map(([k, v]) => [k, v.x])));
// 회의 시각마다 그때 켜져 있던 무게 (from 뒤 회의만 · from 없으면 안 씀) → 증명에 쓴 회의로 자기 채점 안 함
export const multAtOf = (s, mode = 'auto') => {
  if (mode === 'off') return () => null;
  const E = Object.entries(s?.mult || {}).filter(([, v]) => fin(v?.x) && fin(v?.from));
  return r => { const o = {}; for (const [k, v] of E) if (r.t > v.from) o[k] = v.x; return o; };
};
// 그 회의의 토론 넣은 합의: 회의 때 기록(dw ×1 · dm 무게)이 있으면 그 값 · 없으면 계산
export const evW = r => (fin(r.dw) ? r.dw : r.cn + debShare(r.dc, null));
export const evM = (r, multAt) => { if (fin(r.dm)) return r.dm; const m = multAt?.(r); return m && Object.keys(m).length ? r.cn + debShare(r.dc, m) : evW(r); };

// 예측 기록 → 채점된 토론 회의 줄 (시각 순 · 같은 코인 60분 안은 첫 번만)
//  { t, m, y(자름 · w 같은 값: 🗣 compare 가 읽음), day, dc, cn(합의 기대 · 없으면 null), b, yb(다른 후보 결과 · 자름), dw, dm(회의 때 기록) }
let rowsMemo = null; // ⚡ 같은 기록이면 다시 안 셈 (길이 · 처음·마지막 시각)
export function dvRows(list = []) {
  const L = list || [], sig = `${L.length}|${L[0]?.at}|${L.at(-1)?.at}|${L.at(-1)?.xr}`;
  if (rowsMemo && rowsMemo.list === L && rowsMemo.sig === sig) return rowsMemo.rows;
  const rows = dvRows0(L); rowsMemo = { list: L, sig, rows }; return rows;
}
function dvRows0(list) {
  const team = new Map(), byAt = new Map(), zen = [];
  for (const p of list || []) {
    if (p?.src === 'TEAM') { team.set(`${p.at}|${p.market}`, p); if (fin(p.cn) && !p.ai0) { const a = byAt.get(p.at) || []; a.push(p); byAt.set(p.at, a); } }
    else if ((p?.src === 'ZEN' || p?.src === 'DEB') && Array.isArray(p.dc)) zen.push(p);
  }
  const rows = [];
  for (const p of zen) {
    const tm = team.get(`${p.at}|${p.market}`), y = tm && !tm.expired ? tm.xr : null, t = Date.parse(p.at);
    if (!fin(y) || !fin(t)) continue;
    const st = p.dv && fin(p.dv.o);
    let cn = st ? p.dv.o : fin(tm.cn) ? tm.cn : null, b = null, bm = null;
    if (st) { b = fin(p.dv.b) ? p.dv.b : null; bm = typeof p.dv.bm === 'string' ? p.dv.bm : null; }
    if (!st || (b != null && !bm)) { let bb = null; for (const x of byAt.get(p.at) || []) if (x.market !== p.market && (bb == null || x.cn > bb)) { bb = x.cn; bm = x.market; } if (!st) b = bb; else if (bb !== b) bm = null; } // 예전 기록: 같은 회의 TEAM 줄에서
    const tb = bm ? team.get(`${p.at}|${bm}`) : null, yb = tb && !tb.expired && fin(tb.xr) ? clamp(tb.xr, DSTAT.lo, DSTAT.hi) : null;
    const yc = clamp(y, DSTAT.lo, DSTAT.hi);
    rows.push({ t, m: p.market, y: yc, w: yc, day: kstDay(t), dc: p.dc.filter(okDc), cn: fin(cn) ? cn : null, b, yb, ...(st && fin(p.dv.w) ? { dw: p.dv.w } : {}), ...(st && fin(p.dv.m) ? { dm: p.dv.m } : {}) });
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

// ① 📏 토론 가치 (순수): 'with' = 실제로 쓰는 토론 넣은 합의 (⚙ 자동이면 그 회의 때 켜져 있던 근거 무게 · 그림자·끔이면 ×1)
//  multAt: 회의 → 무게 표 (multAtOf) · 없으면 ×1 · 1등이 바뀐 회의(다른 후보 ↔ 이 코인)는 다른 후보 결과로 · 모르면 뺌
export function dvValue(rows, multAt = null) {
  const R = (rows || []).filter(r => fin(r.cn)), ch = [];
  let top = 0, unk = 0;
  for (const r of R) {
    const ew = multAt ? evM(r, multAt) : evW(r), cw = choiceOf(ew, r.b), c0 = choiceOf(r.cn, r.b);
    if (cw === c0) continue;
    const isTop = (cw === 'b' && c0 === 'me') || (cw === 'me' && c0 === 'b'); if (isTop) top++;
    const yw = resOf(cw, r), y0 = resOf(c0, r);
    if (yw == null || y0 == null) { unk++; continue; }
    ch.push({ day: r.day, w: yw, o: y0, d: yw - y0, toBuy: cw === 'me' });
  }
  const T = dayBlockT(ch), sure = sureT(T);
  const verdict = sure ? (T.t > 0 ? 'help' : 'harm') : T.days < DSTAT.sureDays ? 'wait' : 'none';
  return { n: R.length, ch: ch.length, top, unk, toBuy: ch.filter(c => c.toBuy).length, mW: r3(mean(ch.map(c => c.w))), mO: r3(mean(ch.map(c => c.o))), m: r3(T.m), t: T.t, days: T.days, crit: r2(critOf(T.days)), sure, verdict };
}
// 근거 무게를 썼다면 (순수): 그 회의 때 켜져 있던 무게 vs ×1 이 결정을 바꾼 회의 (켠 뒤 회의만)
export function dvShadow(rows, multAt) {
  const ch = [];
  for (const r of (rows || []).filter(x => fin(x.cn))) {
    const a = evM(r, multAt), b = evW(r), ya = outOf(a, r.b, r.y, r.yb), yb = outOf(b, r.b, r.y, r.yb);
    if (choiceOf(a, r.b) !== choiceOf(b, r.b) && ya != null && yb != null) ch.push({ day: r.day, d: ya - yb });
  }
  const T = dayBlockT(ch);
  return { ch: ch.length, m: r3(mean(ch.map(c => c.d))), t: T.t, days: T.days };
}

// ② 근거 증명 (순수): 그 사람이 그 근거로 ✅ 주장한 회의 vs 나머지 · 30번↑ · 앞뒤 반쪽 같은 방향(반쪽마다 ✅ 10번↑ · t 같은 부호) · 하루 묶음 t
//  m = 그쪽(강혁·동헌)에서 같이 보는 근거 수 → 기준 t = max(🗣 '확실' · t(한쪽 p DV.a ÷ m)) (여러 근거를 한꺼번에 봐서 우연히 맞는 것 막음)
export const cites = (r, w, k) => r.dc.some(d => d.w === w && d.ok === 1 && keysOf(d).includes(k));
export const proofCrit = (days, m = 1) => (days >= 2 ? Math.max(critOf(days) ?? Infinity, tCrit(DV.a / Math.max(1, m), days - 1) ?? Infinity) : null);
export function reasonProof(rows, w, k, m = 1) {
  const R = rows || [], sign = SIDES[w].sign, isIn = r => cites(r, w, k);
  const c = compare(R, isIn, sign, DSTAT), h = Math.floor(R.length / 2);
  const c1 = compare(R.slice(0, h), isIn, sign, DSTAT), c2 = compare(R.slice(h), isIn, sign, DSTAT);
  const sg = Math.sign(c.contrast || 0), half = x => x.n >= DV.halfN && x.nOut > 0 && Math.sign(x.contrast || 0) === sg && x.t != null && Math.sign(x.t) === sg;
  const halves = !!sg && half(c1) && half(c2), crit = proofCrit(c.days, m);
  const sure = sureOf(c) && c.t != null && crit != null && Math.abs(c.t) >= crit && Math.sign(c.t) === sg;
  const ok = c.n >= DV.minN && c.nOut > 0 && c.right != null && halves && sure;
  return { w, k, n: c.n, nOut: c.nOut, mean: c.mean, meanOut: c.meanOut, contrast: c.contrast, t: c.t, days: c.days, crit: r2(crit), m, right: c.right, h1: c1.contrast, h2: c2.contrast, halves, ok, x: ok ? (c.right ? DV.up : DV.anti) : 1 };
}
// 증명 볼 근거 후보: ✅ 주장에 든 키 (숫자표에 있는 것만)
export function reasonKeys(rows) {
  const out = new Set();
  for (const r of rows || []) for (const d of r.dc) if (d.ok === 1) for (const k of keysOf(d)) if (CAT[k]) out.add(rkey(d.w, k));
  return [...out].sort();
}
// 쪽마다 같이 보는 근거 수 m: ✅ 주장 30번↑ 인 근거 (최소 1)
export function sideM(rows) {
  const n = new Map();
  for (const r of rows || []) { const seen = new Set(); for (const d of r.dc) if (d.ok === 1) for (const k of keysOf(d)) if (CAT[k]) seen.add(rkey(d.w, k)); for (const key of seen) n.set(key, (n.get(key) || 0) + 1); }
  const m = { B: 0, R: 0 }; for (const [key, c] of n) if (c >= DV.minN) m[key[0]]++;
  return { B: Math.max(1, m.B), R: Math.max(1, m.R) };
}

// ③ 하루 몇 번 (순수): 되돌리기 확인 → 지난 판정 뒤 새로 채점된 회의 10번이면 다시 판정
//  s: { v, n(지난 판정 때 채점 회의 수 · 표시), lastT(지난 판정 때 마지막 회의 시각), mult: { key: { x, from, at, n, t, days, ok?, chk? } }, rv: { key: { at, cut, m } }, hist }
export function dvStep(s0, rows, mode = 'auto', now = Date.now()) {
  const b = s0 && typeof s0 === 'object' && !Array.isArray(s0) ? s0 : {};
  const s = { v: 1, n: 0, ...b, mult: { ...(b.mult || {}) }, rv: { ...(b.rv || {}) }, hist: [...(b.hist || [])] }, changes = [];
  if (mode === 'off') return { s, changes };
  const R = rows || [], V = R.filter(r => fin(r.cn));
  // 되돌리기: 켠 뒤 그 근거가 든 회의 20번↑ 이고 무게가 결정을 바꾼 회의 5번↑ → 이 근거만 ×1 로 둔 쪽이 더 나았으면 ×1
  //  (바뀐 회의가 모자라면 계속 봄 · 통과하면 ok 저장)
  for (const [key, m] of Object.entries(s.mult)) {
    if (m.ok || !fin(m.from)) continue;
    const [w, k] = key.split('|'), full = multsOf(s), one = { ...full, [key]: 1 };
    let n = 0, flips = 0, sum = 0, last = null;
    for (const r of V) {
      if (!(r.t > m.from) || !cites(r, w, k)) continue;
      const ea = r.cn + debShare(r.dc, full), e1 = r.cn + debShare(r.dc, one), ya = outOf(ea, r.b, r.y, r.yb), y1 = outOf(e1, r.b, r.y, r.yb);
      if (ya == null || y1 == null) continue;
      n++; last = r; if (choiceOf(ea, r.b) !== choiceOf(e1, r.b)) flips++; sum += ya - y1;
      if (n >= DV.revertN && flips >= DV.revertFlips) break;
    }
    if (n < DV.revertN || flips < DV.revertFlips) continue;
    const d = sum / n;
    if (d < 0) { delete s.mult[key]; s.rv[key] = { at: now, cut: last.t, m: r3(d), x: m.x }; changes.push({ kind: 'revert', key, x: m.x, m: r3(d), n, flips }); }
    else s.mult[key] = { ...m, ok: 1, chk: r3(d), flips };
  }
  const lastT = fin(s.lastT) ? s.lastT : -Infinity, fresh = R.reduce((a, r) => a + (r.t > lastT ? 1 : 0), 0);
  if (fresh >= DV.every) {
    s.n = R.length; s.at = now; s.lastT = R.reduce((a, r) => Math.max(a, r.t), -Infinity);
    const keys = new Set([...reasonKeys(R), ...Object.keys(s.mult)]), M = sideM(R);
    for (const key of keys) {
      const [w, k] = key.split('|'); if (!SIDES[w]) continue;
      const cut = s.rv[key]?.cut ?? -Infinity, P = reasonProof(R.filter(r => r.t > cut), w, k, M[w]), cur = s.mult[key];
      if (P.ok) {
        if (!cur || cur.x !== P.x) { s.mult[key] = { x: P.x, from: s.lastT, at: now, n: P.n, t: P.t, days: P.days }; changes.push({ kind: P.x > 1 ? 'up' : 'zero', key, x: P.x, n: P.n, t: P.t, days: P.days }); }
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
  if (changes.length || JSON.stringify(s) !== JSON.stringify(st)) save(DV_KEY, s); // 무엇이든 바뀌면 저장 (되돌리기 확인 ok 포함)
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
const VERD = { help: '도움 됨', none: '차이 없음', harm: '해로움', wait: '증명 전' };
export function badgeOf(key, s, mode) {
  if (mode === 'off') return '— 꺼짐';
  const m = s?.mult?.[key], tag = mode === 'auto' ? '켜짐' : '그림자';
  if (m && m.x === 0) return `⚠️ 반대로 맞음 (×0 · ${tag})`;
  if (m && m.x > 1) return `✅ 잘 맞음 (×${DV.up} · ${tag})`;
  if (s?.rv?.[key]) return '↩ 되돌림 (×1 · 다시 증명 중)';
  return '— 증명 전';
}
export function dvCard(list = preds(), cfg = {}, st = dvState()) {
  const mode = dvwMode(cfg), R = dvRows(list), multAt = multAtOf(st, mode), used = mode === 'auto' ? multAt : null;
  const V = dvValue(R, used), S = dvShadow(R, multAt), M = sideM(R);
  const rec = V.verdict === 'harm' ? ' → ⚙ 토론 줄이기 고려 (가상 몫 기준)' : V.verdict === 'help' ? ' → 토론 유지 (가상 몫 기준)' : '';
  const wait = V.verdict === 'wait' ? ` (날짜 ${V.days}/${DSTAT.sureDays}일)` : '';
  const head = `<h3>📏 토론 가치 <small class="muted">가상 토론 몫(✅ 주장 ±${DV.step}%) 기준</small></h3><div class="row"><span>📏 토론이 바꾼 것</span><small>${V.n}번 중 ${V.ch}번${V.ch ? ` · 바꾼 결정의 결과 <b>${pc(V.mW)}</b> vs 안 바꿨다면 ${pc(V.mO)} · t ${V.t ?? '—'} (${V.days}일)` : ''}${V.top ? ` · 1등 바뀜 ${V.top}번` : ''}${V.unk ? ` (다른 후보 결과 몰라 뺌 ${V.unk}번)` : ''} → <b>${VERD[V.verdict]}${V.sure ? ' 확실' : ''}</b>${esc(wait)}${esc(rec)}</small></div>`;
  const ways = [];
  for (const w of ['B', 'R']) {
    const keys = reasonKeys(R).filter(x => x.startsWith(`${w}|`));
    const ps = keys.map(key => ({ key, ...reasonProof(R.filter(r => r.t > (st?.rv?.[key]?.cut ?? -Infinity)), w, key.split('|')[1], M[w]) })).filter(p => p.n >= DSTAT.minN && p.nOut > 0).sort((a, b) => b.n - a.n).slice(0, 8);
    if (!ps.length) continue;
    ways.push(`<p><small>${esc(nameOf(SIDES[w].who))} (${SIDES[w].ko})</small></p>` + ps.map(p => `<div class="row"><span>${esc(CAT[p.k]?.ko || p.k)} <small class="muted">${esc(p.k)}</small></span><small>${p.n}번 · 차이 ${pc(p.contrast)} · t ${p.t ?? '—'}/${p.crit ?? '—'} (${p.days}일) · ${esc(badgeOf(p.key, st, mode))}</small></div>`).join(''));
  }
  const body = `<h3>⚖ 근거별 무게 (${mode === 'auto' ? '자동' : mode === 'shadow' ? '그림자' : '꺼짐'})</h3>` + (ways.length ? ways.join('') : `<p class="empty">근거마다 ✅ 주장이 ${DSTAT.minN}번 넘게 쌓이면 보여요 (무게는 ${DV.minN}번부터).</p>`)
    + `<div class="row"><span>근거 무게를 썼다면 <small class="muted">켠 뒤 회의만</small></span><small>바뀐 회의 ${S.ch}번 · 결과 차이 ${pc(S.m)}${S.ch ? ` (회의당 · t ${S.t ?? '—'} · ${S.days}일)` : ''}</small></div>`;
  return head + body + `<p class="note">🤝 합의(분석 직원 7명)는 토론 전에 정해져 토론 몫이 없어요 (실제 토론은 승우 AI·다인이 읽음 · 그 길은 여기서 안 잼). 여기선 ✅ 주장 하나를 ±${DV.step}% (합 ±${DV.cap}%까지)로 쳐서 '토론 넣은 합의'를 코드로 만들어 비교해요. 결정 = 기대 > 0 이고 그 회의 1등 · 결과는 '규칙대로 팔았으면'(비용 뺌 · 안 사면 0 · 1등이 다른 후보로 바뀌면 그 후보 결과). 그래서 '해로움'은 '이 가상 몫이 해로움'이란 뜻이에요. 근거 무게(⚠️ ×0 · ✅ ×${DV.up})는 ${DV.minN}번↑ · 앞뒤 반쪽(✅ ${DV.halfN}번↑씩) 같은 방향 · 하루 묶음 t 가 근거 수(강혁 ${M.B} · 동헌 ${M.R})로 나눈 엄격한 기준을 넘을 때만 · 새로 채점된 회의 ${DV.every}번마다 다시 판정 · 켠 뒤 ${DV.revertN}번(결정 바뀐 회의 ${DV.revertFlips}번↑)에서 ×1 이 나았으면 되돌림. 실제 매수·관문은 안 바뀌어요 (추천만 보여 줌).</p>`;
}
