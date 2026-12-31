// 📉 v228.53 유진 시장 상황별 신호 고르기 (코드 · AI 0원 · ⚙ deskRg 'auto' 기본 · 'shadow' 기록만 · 'off' 끔)
//  · 시장 상황 = 🧭 regime.js 가 회의 때 읽은 지금 상황 (15분 안에 읽은 것만 · 아니면 모름 → 아무것도 안 바꿈)
//  · 신호마다 상황(rg) 을 그림자 줄·일지(dk.rg)에 적음 · 신호 종류 = 켜진 가족 글자 묶음 (예: 'ABD')
//  · 종류 × 상황 비용 뺀 평균 (그 종류 전체 평균 쪽으로 k=10 당김) · 15건↑ · 평균 < 0 · t < −1 → 반만 (h) · t < −2 → 쉼 (s) · 나머지 그대로 (k)
//    크기는 줄이기만 (×0.5 또는 안 삼) · 키우는 일 없음
//  · 그림자: 줄마다 rgD (s·h·k) 를 적고 실제 결과(net)로 채점
//  · 증명 (거른 신호 30개↑ · 평균 < 0 · 아낀 손실 합 > 0 · t > 1) → 실전 · 실전 뒤 거른 신호 20개 결과 합 > 0 (걸러서 손해) → 3일 쉼 → 다시 그림자
import { load, save } from './store.js';
import { rgState, RG_KO } from './regime.js';

export const DR = Object.freeze({ freshMs: 15 * 60e3, k: 10, minN: 15, tHalf: -1, tSkip: -2, half: 0.5, proofN: 30, proofT: 1, revN: 20, restDays: 3, last: 600, memoMs: 60e3, tickMs: 60e3, st: 'deskRgSt' });
export const DR_KO = Object.freeze({ s: '쉼', h: '반만', k: '그대로' });
const fin = Number.isFinite;
const r3 = x => +(+x).toFixed(3);
const W = d => (d === 's' ? 1 : d === 'h' ? DR.half : 0); // 거른 몫 (쉼 1 · 반만 0.5)

export const drMode = cfg => (['shadow', 'off'].includes(cfg?.deskRg) ? cfg.deskRg : 'auto');
export const drState = () => load(DR.st, null) || { ph: 'shadow', from: 0 };
// 지금 상황 (🧭 15분 안에 읽은 것만 · 아니면 null = 모름)
export function drNow(now = Date.now(), st = rgState()) {
  return st?.cur && RG_KO[st.cur] && fin(+st.rAt) && now - st.rAt <= DR.freshMs && now - st.rAt >= -60e3 ? st.cur : null;
}
// 배울 줄: 원래 신호 그림자 (기대 관문 그림자 ev:0 · 넓은 손절 wd 는 뺌) · 상황 적힌 것만
const okRow = r => r && fin(r.net) && RG_KO[r.rg] && r.ev !== 0 && !r.wd && typeof r.f === 'string';
const stat = xs => { const n = xs.length, m = n ? xs.reduce((a, x) => a + x, 0) / n : 0, v = n > 1 ? xs.reduce((a, x) => a + (x - m) ** 2, 0) / (n - 1) : 0; return { n, m, t: n > 1 && v > 1e-12 ? m / Math.sqrt(v / n) : null }; };
// 종류 × 상황 표 → { 'ABD|r': { n, m, t, est } }
export function drLearn(rows = []) {
  const R = rows.filter(okRow).slice(-DR.last), byF = new Map(), byFR = new Map();
  for (const r of R) { (byF.get(r.f) || byF.set(r.f, []).get(r.f)).push(r.net); const k = `${r.f}|${r.rg}`; (byFR.get(k) || byFR.set(k, []).get(k)).push(r.net); }
  const out = {};
  for (const [k, xs] of byFR) {
    const s = stat(xs), all = stat(byF.get(k.split('|')[0]));
    out[k] = { n: s.n, m: r3(s.m), t: s.t == null ? null : r3(s.t), est: r3((s.n * s.m + DR.k * all.m) / (s.n + DR.k)) };
  }
  return out;
}
// 이 신호를 어떻게 할까 → 's' | 'h' | 'k'
export function drDecide(tbl, f, reg) {
  const x = tbl?.[`${f}|${reg}`];
  if (!x || x.n < DR.minN || !(x.est < 0) || !(x.t < DR.tHalf)) return 'k';
  return x.t < DR.tSkip ? 's' : 'h';
}
// 증명: 거른(s·h) 그림자 줄 · 아낀 손실 = −net × 거른 몫
export function drProof(rows = [], from = 0) {
  const A = rows.filter(r => okRow(r) && (r.rgD === 's' || r.rgD === 'h') && (r.t || 0) >= from);
  const sv = stat(A.map(r => -r.net * W(r.rgD))), nm = stat(A.map(r => r.net));
  return { n: A.length, mean: r3(nm.m), save: r3(sv.m * sv.n), t: sv.t == null ? null : r3(sv.t), ok: A.length >= DR.proofN && nm.m < 0 && sv.m * sv.n > 0 && sv.t != null && sv.t > DR.proofT };
}
// 실전 뒤 거른 신호 20개: 거른 몫만큼 벌었을 돈 합 > 0 이면 되돌림
export function drRevert(rows = [], from = 0) {
  const A = rows.filter(r => okRow(r) && (r.rgD === 's' || r.rgD === 'h') && (r.t || 0) >= from).slice(-DR.revN);
  const sum = r3(A.reduce((a, r) => a + r.net * W(r.rgD), 0));
  return { n: A.length, sum, off: A.length >= DR.revN && sum > 0 };
}
export const drAct = (cfg, now = Date.now(), st = drState()) => drMode(cfg) === 'auto' && st.ph === 'act' && !(st.until > now);
// 단계 넘기기 (그림자 → 실전 → 쉼 → 그림자) · { say } 또는 null
export function drTick(cfg, rows = [], now = Date.now()) {
  if (drMode(cfg) !== 'auto') return null;
  const st = drState();
  if (st.ph === 'rest') { if (now < (st.until || 0)) return null; save(DR.st, { ...st, ph: 'shadow', from: st.until || now, until: 0 }); return { say: '📉 상황별 신호: 3일 쉼 끝 · 다시 그림자로 증명부터' }; }
  if (st.ph === 'act') {
    const rv = drRevert(rows, st.at || 0); if (!rv.off) return null;
    save(DR.st, { ...st, ph: 'rest', until: now + DR.restDays * 86400e3, rv });
    return { say: `📉 상황별 신호 되돌림: 거른 신호 ${rv.n}개가 걸렀으면 안 될 신호 (합 +${rv.sum}%) → ${DR.restDays}일 예전처럼` };
  }
  const P = drProof(rows, st.from || 0); if (!P.ok) return null;
  save(DR.st, { ...st, ph: 'act', at: now, P });
  return { say: `📉 상황별 신호 실전: 거른 신호 ${P.n}개 평균 ${P.mean}% · 아낀 손실 +${P.save}% (t ${P.t}) → 지는 상황에선 반만·쉼` };
}
// ── 데스크 연결 (ctx = 엔진 · desk.js 에서 한 줄씩 부름) ──
let memo = { at: 0, n: -1, tbl: null }, tk = 0;
export const _resetDr = () => { memo = { at: 0, n: -1, tbl: null }; tk = 0; };
const tblOf = (rows, now) => { if (!memo.tbl || memo.n !== rows.length || now - memo.at > DR.memoMs || now < memo.at) memo = { at: now, n: rows.length, tbl: drLearn(rows) }; return memo.tbl; };
const tickOnce = (ctx, rows, now) => { if (now - tk < DR.tickMs && now >= tk) return; tk = now; try { const r = drTick(ctx.cfg || {}, rows, now); if (r?.say) ctx.ui?.say?.('DESK', r.say); } catch { /* 기록만 */ } };
// 새 원래 신호 그림자 줄에 상황·판정 적기 (sh 를 바꿈) · 실전이면 rgA = 1
export function drTag(ctx, sh, now = Date.now()) {
  if (!sh || drMode(ctx?.cfg) === 'off') return sh;
  const reg = drNow(now); if (!reg) return sh;
  const rows = ctx.deskL?.()?.rows || [];
  tickOnce(ctx, rows, now);
  sh.rg = reg; if (sh.wd) return sh; // 📏 넓은 손절 그림자: 상황만 적음 (배움·증명·되돌림에 안 셈 → 판정도 안 함)
  sh.rgD = drDecide(tblOf(rows, now), sh.f || '', reg);
  if (sh.rgD !== 'k' && drAct(ctx.cfg, now)) sh.rgA = 1;
  return sh;
}
// 실전 매수 직전: { no } 쉼 · { k: 0.5 } 반만 · {} 그대로 (실전 단계 · 그 신호 그림자 판정 기준)
export function drLive(ctx, x, now = Date.now()) {
  const sh = x?.sh; if (!sh?.rgD || sh.rgD === 'k' || x.loose || x.wide /* 📏 넓은 손절 실전은 안 건드림 */ || !drAct(ctx?.cfg, now)) return {};
  return sh.rgD === 's' ? { no: `📉 ${RG_KO[sh.rg] || ''} 에서 지는 신호 (쉼)` } : { k: DR.half };
}
// 일지 꼬리표 (dk 안에 펼침)
export const drDk = (x, z = {}) => (x?.sh?.rg ? { rg: x.sh.rg, ...(x.sh.rgD ? { rgD: x.sh.rgD } : {}), ...(z.k ? { rgA: 1 } : {}) } : {});
// 끝난 그림자 줄에 옮기기
export const drRow = s => (s?.rg ? { rg: s.rg, ...(s.rgD ? { rgD: s.rgD } : {}), ...(s.rgA ? { rgA: 1 } : {}) } : {});
// 📋 장치 현황판 한 줄
export function drLine(cfg, rows = [], now = Date.now(), st = drState()) {
  const md = drMode(cfg), reg = drNow(now), head = `📉 유진 상황별 신호: 지금 ${reg ? RG_KO[reg] : '상황 모름'}`;
  if (md === 'off') return `${head} · ⚙ 끔`;
  const P = drProof(rows, st.from || 0), avg = P.n ? ` · 거른 신호 평균 ${P.mean > 0 ? '+' : ''}${P.mean}%` : '';
  if (md === 'shadow') return `${head} · 그림자만 ${P.n}/${DR.proofN}${avg}`;
  if (st.ph === 'act') { const A = drProof(rows, st.at || 0); return `${head} · ✅ 실전 · 거른 신호 ${A.n}개${A.n ? ` 평균 ${A.mean > 0 ? '+' : ''}${A.mean}%` : ''}`; }
  if (st.ph === 'rest' && now < (st.until || 0)) return `${head} · ↩ 쉼 ~${new Date(st.until + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/')}`;
  return `${head} · 그림자 ${P.n}/${DR.proofN}${avg}`;
}
let lm = { at: 0, v: '' };
export const _resetDrLine = () => { lm = { at: 0, v: '' }; };
// 1분 메모 (☁️ 서버 stSlice 에서도 부름)
export function drLineNow(cfg, rowsFn, now = Date.now()) {
  if (lm.v && now - lm.at < DR.memoMs && now >= lm.at && lm.md === drMode(cfg)) return lm.v;
  let v = ''; try { v = drLine(cfg, rowsFn() || [], now); } catch { v = ''; }
  lm = { at: now, v, md: drMode(cfg) }; return v;
}
export const drOk = s => (typeof s === 'string' && s.startsWith('📉 유진 상황별 신호') && s.length <= 160 ? s : '');
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
export const drHtml = text => (drOk(text) ? `<p class="note deskrg">${esc(text)}</p>` : '');
