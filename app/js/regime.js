// 🧭 v228.46 시장 상황별 직원 가중치 (코드 · AI 0원)
//  · 시장 상황: BTC 15분 움직임 + 시장 폭(오른 코인 %) + 회의 후보 15분 ADX·ATR%·1시간 추세
//    급변장(v): BTC 15분 |움직임| ≥ 1% 또는 후보 ATR% 가 지금까지의 위 20% · 추세장(t): ADX ≥ 25 이고 시장 폭과 후보 추세가 같은 방향 · 나머지 횡보장(r)
//    두 번 연속 같은 새 상황이어야 바뀜 (흔들림 막기)
//  · 상황마다 직원 점수 ↔ 실제 결과(xr, 같은 회의 평균 뺌) 상관 → 배수 = clamp(1 + η·(상황 상관 − 전체 상관), 0.5, 1.5) · 건수/(건수+20) 만큼만 · 상황 30건 미만이면 1
//    (지금 무게 = 📐 학습·🎓 관문·📏 환산이 이미 전체 상관을 담음 → 그 위에 곱함 · 후보 하나 바뀜은 ±1점까지)
//  · 그림자: 점수판 줄에 mg(상황)·mgD(바뀌었을 몫) → 증명(40줄↑ · 회의 1등 xr 차이 t>1) → 실전 (⚙ regimeW auto)
//  · 실전 뒤 회의 매수 20번 합 < 0 이고 그림자(지금 무게)보다 못하면 3일 되돌림
import { refOk } from './labrf.js'; // 🧮 v228.92 증명 심판
import { load, save, isEvidenceTeam } from './store.js';
import { pairT, pairRows, proofOk, revertOf } from './newscat.js';

export const RG = Object.freeze({ adxT: 25, btcV: 1, atrP: 0.8, atrMinHist: 20, atrFix: 1.5, brUp: 55, brDn: 45, upFr: 0.6, dnFr: 0.4, hist: 200, eta: 2, k: 20, minN: 30, wMin: 0.5, wMax: 1.5, dMax: 1, last: 800, proofN: 40, revN: 20, restDays: 3, memoMs: 10 * 60e3, teamMs: 20 * 60e3, stepMs: 4 * 60e3, st: 'regimeSt' });
export const RG_KO = { t: '추세장', r: '횡보장', v: '급변장' };
export const RG_AG = ['TARO', 'DIANA', 'NOVA', 'LEVI', 'VIBE', 'TAPE'];
const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const r3 = v => Math.round(v * 1e3) / 1e3;
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
const med = a => { const v = a.filter(fin).sort((x, y) => x - y); return v.length ? v[Math.floor(v.length / 2)] : null; };

export const rgMode = cfg => (['shadow', 'off'].includes(cfg?.regimeW) ? cfg.regimeW : 'auto');
export const rgState = () => load(RG.st, { ph: 'shadow', from: 0 }) || { ph: 'shadow', from: 0 };
// 회의 자료 → 숫자 (후보 15분 ADX·ATR% 가운데 값 · 1시간 추세 오름 비율 · 시장 폭 · BTC 15분)
export function rgInputs(snap, btc15 = null) {
  const fs = (snap?.picks || []).map(p => p?.f).filter(Boolean);
  const tr = fs.filter(f => f.trend1h === 'up' || f.trend1h === 'down');
  return { adx: med(fs.map(f => +f.adx14)), atr: med(fs.map(f => +f.atrPct)), up: tr.length ? r3(tr.filter(f => f.trend1h === 'up').length / tr.length) : null, br: fin(+snap?.market?.breadthUpPct) ? +snap.market.breadthUpPct : null, btc: fin(+btc15) && btc15 !== null ? +btc15 : null };
}
const pctl = (a, p) => { const v = [...a].sort((x, y) => x - y); return v[Math.min(v.length - 1, Math.floor(p * v.length))]; };
// 한 번 읽기 (흔들림 막기 전) · hist: 지난 ATR% 목록
export function rgClassify(x, hist = []) {
  if (!x) return null;
  const atrHi = x.atr != null && (hist.length >= RG.atrMinHist ? x.atr >= pctl(hist, RG.atrP) : x.atr >= RG.atrFix);
  if ((x.btc != null && Math.abs(x.btc) >= RG.btcV) || atrHi) return 'v';
  if (x.adx != null && x.adx >= RG.adxT && x.up != null && x.br != null && ((x.br >= RG.brUp && x.up >= RG.upFr) || (x.br <= RG.brDn && x.up <= RG.dnFr))) return 't';
  if (x.adx == null && x.atr == null && x.btc == null) return null;
  return 'r';
}
// 흔들림 막기: 새 상황이 두 번 연속이어야 바뀜 (처음은 바로)
export function rgStep(st, read) {
  const s = { cur: st?.cur ?? null, cand: st?.cand ?? null, k: st?.k || 0 };
  if (!read) return s;
  if (!s.cur) return { cur: read, cand: null, k: 0 };
  if (read === s.cur) return { cur: s.cur, cand: null, k: 0 };
  const k = s.cand === read ? s.k + 1 : 1;
  return k >= 2 ? { cur: read, cand: null, k: 0 } : { cur: s.cur, cand: read, k };
}
// 회의마다 한 번 읽고 저장 → 지금 상황 · step=false(재회의·후보 적은 즉시 회의·4분 안 다시)면 읽지 않고 저장된 상황만 (🔧 검사: 한 코인 급등 회의가 흔들림 막기·ATR 기록을 흔들지 않게)
export function rgRead(snap, btc15, now = Date.now(), step = true) {
  const st = rgState();
  if (!step) return st.cur && RG_KO[st.cur] && now - (st.rAt || 0) <= 3 * 3600e3 ? st.cur : null;
  const x = rgInputs(snap, btc15), read = rgClassify(x, st.atrH || []);
  const s = rgStep(st, read);
  const atrH = x.atr != null ? [...(st.atrH || []), x.atr].slice(-RG.hist) : (st.atrH || []);
  save(RG.st, { ...st, ...s, atrH, rAt: now, x });
  return s.cur;
}
// 지금 상황 칩 글 (읽은 지 3시간 넘으면 없음)
export function rgChip(now = Date.now(), st = rgState()) {
  if (!st?.cur || !RG_KO[st.cur] || !(now - (st.rAt || 0) <= 3 * 3600e3)) return '';
  return `🧭 ${RG_KO[st.cur]}`;
}
// 점수판 줄 → 직원 점수 (TARO 는 승격 중 TB · 아니면 AI 민재)
const partOf = (p, a) => { const P = p.parts || {}; const v = a === 'TARO' ? (fin(+P.TB) ? P.TB : P.TARO) : P[a]; return fin(+v) && v !== null ? +v : null; };
function corr(xs, ys) {
  if (xs.length < 5) return null;
  const mx = mean(xs), my = mean(ys); let a = 0, b = 0, c = 0;
  for (let i = 0; i < xs.length; i++) { a += (xs[i] - mx) * (ys[i] - my); b += (xs[i] - mx) ** 2; c += (ys[i] - my) ** 2; }
  return b && c ? a / Math.sqrt(b * c) : null;
}
// 상황별 배수 배우기 (upTo 앞 줄만 · 같은 회의 평균 뺌)
export function rgLearn(list = null, upTo = Infinity) {
  const rs = (Array.isArray(list) ? list : load('preds', [])).filter(p => isEvidenceTeam(p) && p.mg && fin(p.xr) && p.parts && Date.parse(p.at) < upTo).slice(-RG.last);
  const g = new Map();
  for (const p of rs) { if (!g.has(p.at)) g.set(p.at, []); g.get(p.at).push(p); }
  const pts = []; // { mg, a, x, y }
  for (const arr of g.values()) {
    if (arr.length < 2) continue;
    const my = mean(arr.map(p => p.xr));
    for (const a of RG_AG) {
      const has = arr.filter(p => partOf(p, a) != null); if (has.length < 2) continue;
      const mx = mean(has.map(p => partOf(p, a)));
      for (const p of has) pts.push({ mg: p.mg, a, x: partOf(p, a) - mx, y: p.xr - my });
    }
  }
  const out = { n: 0, w: {}, nBy: {} };
  for (const reg of Object.keys(RG_KO)) {
    out.nBy[reg] = rs.filter(p => p.mg === reg).length;
    out.w[reg] = {};
    for (const a of RG_AG) {
      const all = pts.filter(q => q.a === a), inR = all.filter(q => q.mg === reg), nr = inR.length;
      const ra = corr(all.map(q => q.x), all.map(q => q.y)), rr = corr(inR.map(q => q.x), inR.map(q => q.y));
      if (nr < RG.minN || ra == null || rr == null) { out.w[reg][a] = 1; continue; }
      const w0 = clamp(1 + RG.eta * (rr - ra), RG.wMin, RG.wMax);
      out.w[reg][a] = r3(1 + (w0 - 1) * nr / (nr + RG.k));
    }
  }
  out.n = rs.length;
  return out;
}
let memo = { at: 0, v: null };
export const _resetRg = () => { memo = { at: 0, v: null }; };
const learned = (now = Date.now()) => { if (!memo.v || now - memo.at > RG.memoMs) memo = { at: now, v: rgLearn() }; return memo.v; };
export const rgAct = (cfg, now = Date.now()) => { const st = rgState(); return rgMode(cfg) === 'auto' && st.ph === 'act' && !(st.until > now); };
// 증명: 회의 1등 (지금 무게 vs 상황 무게) xr 차이
export function rgProof(list = null, from = 0) {
  const rs = (Array.isArray(list) ? list : load('preds', [])).filter(p => isEvidenceTeam(p) && p.mg && fin(p.xr) && fin(p.total) && fin(p.mgD) && Date.parse(p.at) >= from).slice(-RG.last);
  return pairT(rs, p => p.total - (p.mgA ? p.mgD : 0), p => p.total + (p.mgA ? 0 : p.mgD), () => true);
}
export function rgTick(cfg, now = Date.now(), list = null) {
  if (rgMode(cfg) !== 'auto') return null;
  const st = rgState();
  if (st.ph === 'rest') { if (now < (st.until || 0)) return null; save(RG.st, { ...st, ph: 'shadow', from: st.until || now, until: 0 }); return { say: '🧭 상황별 가중치: 3일 쉼 끝 · 다시 그림자로 증명부터' }; }
  if (st.ph === 'act') {
    const rs = (Array.isArray(list) ? list : load('preds', [])).filter(p => isEvidenceTeam(p) && Date.parse(p.at) >= (st.at || 0));
    const rv = revertOf(rs, { flag: 'mgA', delta: p => p.mgD || 0, n: RG.revN });
    if (!rv.off) return null;
    const until = now + RG.restDays * 86400e3;
    save(RG.st, { ...st, ph: 'rest', until, rv });
    return { say: `🧭 상황별 가중치 되돌림: 회의 매수 ${rv.n}번 합 ${rv.sum}% < 0 · 지금 무게였으면 ${rv.raw}% → ${RG.restDays}일 지금 무게` };
  }
  const P = rgProof(list, st.from || 0);
  if (!proofOk(P, RG.proofN)) return null;
  if (!refOk('regime', () => ({ rows: pairRows((Array.isArray(list) ? list : load('preds', [])).filter(p => isEvidenceTeam(p) && p.mg && fin(p.xr) && fin(p.total) && fin(p.mgD) && Date.parse(p.at) >= (st.from || 0)).slice(-RG.last), p => p.total - (p.mgA ? p.mgD : 0), p => p.total + (p.mgA ? 0 : p.mgD), () => true), t: P.t, df: P.meets - 1 }), { ko: '🧭 상황별 가중치', now })) return null; // 🧮 v228.92 심판 보류 → 그림자 그대로
  save(RG.st, { ...st, ph: 'act', at: now, P });
  return { say: `🧭 상황별 가중치 실전: ${P.n}줄 · 회의 ${P.meets}번 1등 차이 +${P.d}% (t ${P.t}) → 시장 상황마다 직원 무게 ×0.5~1.5` };
}
// 🧾 회의 점수판: 상황 읽기 → 줄마다 바뀔 몫 · 실전이면 합계에 더함 · contrib(m, a) = 그 직원이 합계에 실제로 더한 몫
const team = new Map();
// o.step: 상황을 새로 읽어도 되는 회의 (정기 회의 · 후보 3개↑ · 재회의 아님) · 4분 안에 다시 읽지 않음
export function rgBoard(board, snap, btc15, cfg, contrib, now = Date.now(), o = {}) {
  if (!Array.isArray(board)) return null;
  for (const b of board) if (b?.market) team.delete(b.market); // 🔧 검사: 지난 회의 칸이 남지 않게 먼저 지움
  if (rgMode(cfg) === 'off') return null;
  const step = o.step !== false && !(now - (rgState().rAt || 0) < RG.stepMs && now >= (rgState().rAt || 0));
  const reg = rgRead(snap, btc15, now, step);
  if (!reg) return null;
  const W = learned(now).w?.[reg] || {}, act = rgAct(cfg, now);
  for (const b of board) {
    if (!b || b.pre) continue;
    let d = 0;
    if (!b.ai0) for (const a of RG_AG) { const m = W[a] ?? 1; if (m !== 1) d += (m - 1) * (+contrib(b.market, a) || 0); }
    d = r3(clamp(d, -RG.dMax, RG.dMax));
    if (act && d) { b.total = +(b.total + d).toFixed(2); if (fin(b.t0)) b.t0 = +(b.t0 + d).toFixed(2); }
    b.mg = reg; b.mgD = d; if (act) b.mgA = 1;
    team.set(b.market, { at: now, v: { mg: reg, mgD: d, ...(act ? { mgA: 1 } : {}) } });
  }
  return reg;
}
export function rgTeam(market, now = Date.now()) { const x = team.get(market); return x && now - x.at <= RG.teamMs ? x.v : {}; }
export const _resetRgTeam = () => team.clear();
// 📋 장치 현황판 한 줄
export function rgLine(cfg, now = Date.now(), list = null) {
  const md = rgMode(cfg), st = rgState(), chip = rgChip(now, st) || '🧭 상황 아직 모름';
  if (md === 'off') return `${chip} · 상황별 가중치: ⚙ 끔`;
  const L = list ? rgLearn(list) : learned(now), P = rgProof(list, st.from || 0);
  const ws = st.cur && L.w?.[st.cur] ? Object.entries(L.w[st.cur]).filter(([, v]) => v !== 1).map(([a, v]) => `${a} ×${v}`).join(' · ') : '';
  const ph = md === 'shadow' ? '그림자만' : st.ph === 'act' ? '✅ 실전' : st.ph === 'rest' && now < (st.until || 0) ? `↩ 쉼 ~${new Date(st.until + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/')}` : `그림자 (증명 ${P.n}/${RG.proofN} · t ${P.t ?? '—'})`;
  return `${chip} · 상황별 가중치: ${ph} · 추세 ${L.nBy?.t || 0} · 횡보 ${L.nBy?.r || 0} · 급변 ${L.nBy?.v || 0}줄${ws ? ` · 지금 ${ws}` : ''}`;
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
export const rgHtml = (cfg, now = Date.now()) => { try { return `<p class="note regime">${esc(rgLine(cfg, now))}</p>`; } catch { return ''; } };
