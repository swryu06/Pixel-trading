// 🔮 v228.34 다인 거절 예측 거르기 (대표님: "확실하게 사든지 아니면 그 전에 거르던지") · 코드 · AI 0원
//  다인이 토론 전에 하던 감사(inspPre) 바로 뒤에서: 지난 회의 중 이 후보와 비슷한 후보(점수 여유 · 30분 등락 · 1시간 위치 · VWAP · 호가 차이 · 체결 · 시간대 · 분위기 · 코인)를
//   가까운 순으로 최대 k개 (거리 maxD 안) 찾아, minNb(12)개 이상이고 그중 rej(90%) 이상이 거절(승우 기각·관망 · 리스크 위원회 기각 · 다인 계획 관망)이면
//   강혁·동헌 토론 · 다인 계획 · 리스크 위원회 · 승우를 안 부르고 관망 (결과 'orc' · 🚩 선발대도 안 감)
//  절대 안 함: ⚙ dainPred 끔 · 정기 회의가 아님(수동·급등·즉시·재회의·큰 코인·뉴스 = 긴급) · 들고 있는 코인 · ⭐ 압도적 점수 · 🎲 표본 감사 · 🏦 대형 코인 · 다인 '확실' 사기
//   · 기록이 모자람 (minRows 줄 · minDays 일) · 그 코인 자기 기록이 거절률 coinMaxRate 아래 (coinMinN 번↑일 때) · 쉬는 중
//  배우는 기록 dprLog: 토론까지 간 후보만 { at, m, y(1 거절 · 0 통과), f } · 처음엔 점수판 기록(DEB·TEAM 줄)에서 한 번 만듦 (거른 후보는 DEB 줄을 안 남겨 스스로 배우는 고리 없음)
//  🕯 그림자: 거른 후보 { s:1 } → 같은 코인 점수판 줄(TEAM)의 xr (우리 매도 규칙대로 팔았으면 · 비용 뺌)로 채점 · 산(통과) 후보와 비교
//  ↩ 자동 되돌리기: 최근 거른 후보 30건(최소 shadowMin) 평균 > 0 이고 통과 후보 평균보다 나으면 3일 쉼 (한 번 말함 · 📋 한 줄) → 3일 뒤 다시 켜고 새로 거른 것만 셈
//  🔧 검토 고침: (1) 👔 승우 거절권만이 켜져 있으면 '구체적 위험 없는 승우 기각'(v:1)은 이제 ×0.5 매수라 거절로 안 셈 (줄에 y·v 를 따로 두어 ⚙ 바꿔도 다시 셈)
//   (2) 기준이 기록 전체 거절률보다 뚜렷이 높을 때만: 이웃 거절률의 윌슨 아래 끝(z) ≥ 전체 거절률 + lift (전체가 거의 다 거절이면 숫자 신호가 없어 안 거름)
//   (3) 처음 기록(boot)도 회의 때와 같은 거르기 (🎲 표본 감사·다인 N·🏦 대형 코인 빼고 · 다인 W 포함 · 차트 특징 조정 합계 cfT) · 라벨 판(lv)이 바뀌면 다시 만듦
import { load, save } from './store.js';

export const DPR = Object.freeze({
  minNb: 12, rej: 0.9, z: 1.645, lift: 0.05, lv: 2, k: 30, maxD: 4, minRows: 80, minDays: 3, minShared: 3,
  coinMinN: 4, coinMaxRate: 0.75, keep: 800, shadowN: 30, shadowMin: 15, offDays: 3, chkMin: 10, joinMin: 15, keepDays: 30,
  w: Object.freeze({ g: 1, r30: 2, pos: 40, vw: 1.5, sp: 0.2, by: 25, hr: 4 }), rgPen: 1, mkPen: 0.5,
  log: 'dprLog', st: 'dprSt',
});
const fin = Number.isFinite, num = x => (x == null || x === '' ? null : fin(+x) ? +x : null);
const r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1000) / 1000;
export const dprDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const kstHour = ms => new Date(ms + 9 * 3600e3).getUTCHours();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const dprMode = cfg => (cfg?.dainPred === 'off' ? 'off' : 'auto');
export const dprState = () => { try { const s = load(DPR.st, {}); return s && typeof s === 'object' ? s : {}; } catch { return {}; } };
export const dprLog = () => { try { const a = load(DPR.log, []); return Array.isArray(a) ? a : []; } catch { return []; } };
const putLog = a => { try { save(DPR.log, a.slice(-DPR.keep)); } catch { /* 기록만 */ } };
export function dprAdd(row) { if (!row || !row.m) return; const a = dprLog(); a.push(row); putLog(a); }

// 후보 숫자 (점수판 줄 b · 회의 후보 pick) → 비교할 특징
export function dprFeat({ total, need, pick = null, rk = null, at = Date.now(), regime = null, wkD = null } = {}) {
  const sf = pick?.sf || {}; // ⚖️ v228.92 wkD: 무게 합계 유지로 바뀐 몫 → 예전 합계 크기로 비교 (예전 기록과 같은 자)
  if (fin(+total) && fin(+wkD)) total = +total - +wkD;
  const f = {
    g: fin(+total) && fin(+need) ? r2(+total - +need) : null,
    r30: num(rk ? rk.r30 : sf.ret30m), pos: num(rk ? rk.pos : sf.posIn60mRangePct), vw: num(rk ? rk.vw : sf.vsVwap60mPct),
    sp: num(rk ? rk.spread : pick?.book?.spreadPct), by: num(rk ? rk.buy : pick?.tape?.buyPct), hr: kstHour(at),
  };
  if (regime) f.rg = String(regime);
  for (const k of Object.keys(f)) if (f[k] == null) delete f[k];
  return f;
}
// 거리: 같이 있는 숫자 특징만 · 특징 수로 맞춤 (빠진 칸이 많다고 가까워지지 않게) · 시간은 원형 · 분위기·코인 다르면 벌점
export function dprDist(a, b, ma = null, mb = null) {
  const W = DPR.w, ks = Object.keys(W); let s = 0, n = 0;
  for (const k of ks) {
    if (!fin(a?.[k]) || !fin(b?.[k])) continue;
    let d = Math.abs(a[k] - b[k]); if (k === 'hr') d = Math.min(d, 24 - d);
    s += d / W[k]; n++;
  }
  if (n < DPR.minShared) return Infinity;
  let d = s * ks.length / n;
  if (a.rg && b.rg && a.rg !== b.rg) d += DPR.rgPen;
  if (ma && mb && ma !== mb) d += DPR.mkPen;
  return d;
}
const isRow = r => r && (r.y === 0 || r.y === 1) && !r.s && r.f && r.m;
// 거절로 셀까: y 1 이어도 v(구체적 위험 없는 승우 기각)면 👔 거절권만이 켜진 동안엔 매수가 됐을 후보라 0
export const dprLab = (r, av = true) => (r.y === 1 && !(av && r.v) ? 1 : 0);
// 윌슨 아래 끝 (m/n 의 보수적인 값)
export function wilsonLo(m, n, z = DPR.z) {
  if (!(n > 0)) return 0;
  const p = m / n, z2 = z * z, c = p + z2 / (2 * n), h = z * Math.sqrt(p * (1 - p) / n + z2 / (4 * n * n));
  return Math.max(0, (c - h) / (1 + z2 / n));
}
// 판단: { skip, n, m(거절 수), why, rows, days, coin, base(전체 거절률), lo(윌슨 아래 끝) }
//  av: 👔 승우 거절권만이 켜져 있나 (v 줄을 거절로 셀지)
export function dprJudge(f, market, hist = dprLog(), { now = Date.now(), st = dprState(), av = true } = {}) {
  const H = (hist || []).filter(isRow), days = new Set(H.map(r => dprDay(r.at))).size, L = r => dprLab(r, av);
  const out = { skip: false, n: 0, m: 0, rows: H.length, days, why: '' };
  if (fin(st?.offUntil) && now < st.offUntil) return { ...out, why: 'off' };
  if (H.length < DPR.minRows || days < DPR.minDays) return { ...out, why: 'thin' };
  const nb = H.map(r => ({ r, d: dprDist(f, r.f, market, r.m) })).filter(x => x.d <= DPR.maxD).sort((x, y) => x.d - y.d).slice(0, DPR.k);
  const n = nb.length, m = nb.filter(x => L(x.r) === 1).length;
  const own = H.filter(r => r.m === market), ownRate = own.length ? own.filter(r => L(r) === 1).length / own.length : null;
  const coin = { n: own.length, rate: ownRate == null ? null : r3(ownRate) };
  const base = r3(H.filter(r => L(r) === 1).length / H.length), lo = n ? r3(wilsonLo(m, n)) : 0;
  if (n < DPR.minNb) return { ...out, n, m, coin, base, lo, why: 'few' };
  if (m / n < DPR.rej - 1e-9) return { ...out, n, m, coin, base, lo, why: 'rate' };
  if (lo < base + DPR.lift - 1e-9) return { ...out, n, m, coin, base, lo, why: 'base' }; // 전체 거절률보다 뚜렷이 높지 않음 (숫자 신호 없음)
  if (own.length >= DPR.coinMinN && ownRate < DPR.coinMaxRate) return { ...out, n, m, coin, base, lo, why: 'coin' };
  return { ...out, skip: true, n, m, coin, base, lo, why: '' };
}
// 이 회의·이 후보에 쓸 수 있나 (안 되면 이유 · 되면 '')
export function dprBlock({ cfg, dpr, market, strong = false, cf = false, big = false, sure = false } = {}) {
  if (dprMode(cfg) === 'off') return 'off';
  if (!dpr || typeof dpr !== 'object') return 'noctx';
  if ((dpr.via || 'meet') !== 'meet') return 'emergency';
  if ((dpr.held || []).includes(market)) return 'held';
  if (strong) return 'strong';
  if (cf) return 'audit';
  if (big) return 'big';
  if (sure) return 'sure';
  return '';
}
export const dprSay = (n, m) => `🔮 다인: 비슷한 후보 ${n}번 중 ${m}번 거절 → 토론 생략 (0원)`;

// 처음 한 번: 점수판 기록에서 배우는 기록 만들기 (같은 회의 TEAM · ACE 줄과 이어 붙임)
//  회의 때 기록(dprNote)과 같은 거르기: 한도(cap) · 🎲 표본 감사(TEAM ip.cf · 다인 N 인데 ⚠ 경고로 넘긴 것(dw)만 남김) · 🏦 대형 코인 줄(big) 빼고 · 다인 W 는 남김
//  y 1 = 안 삼 · v 1 = 승우가 위험 코드 없이 안 삼 (코드 판정 아님 · 이유 글은 기록에 없어 코드 유무로만) · 승우 줄이 없으면 리스크 위원회·다인 계획에서 멈춤 → v 없음
//  점수 여유는 회의 때처럼 차트 특징 조정 합계(cfT · 없으면 total)
export function dprBoot(list = []) {
  const team = new Map(), ace = new Map();
  for (const p of list || []) if (p?.at && p.market) { if (p.src === 'TEAM') team.set(`${p.at}|${p.market}`, p); else if (p.src === 'ACE') ace.set(`${p.at}|${p.market}`, p); }
  const out = [];
  for (const p of list || []) {
    if (p?.src !== 'DEB' || !p.zo || p.cap) continue;
    const k = `${p.at}|${p.market}`, t = team.get(k); if (!t || t.big) continue;
    if (t.ip?.cf || ((p.ia === 'N' || t.ip?.v === 'N') && !t.ip?.dw)) continue;
    const at = Date.parse(p.at); if (!fin(at)) continue;
    const f = dprFeat({ total: fin(+t.cfT) ? t.cfT : t.total, need: t.need, rk: t.rk || {}, at, wkD: t.wkD });
    const a = ace.get(k), v = !p.b && a && !a.code && !(Array.isArray(a.codes) && a.codes.length);
    out.push({ at, m: p.market, y: p.b ? 0 : 1, ...(v ? { v: 1 } : {}), f, bt: 1 });
  }
  return out.sort((a, b) => a.at - b.at).slice(-DPR.keep);
}
//  라벨 판(lv)이 예전이면 거른 그림자 줄(s)만 남기고 다시 만듦
export function dprHist(list) {
  const a = dprLog(), st = dprState();
  if (st.lv === DPR.lv && (a.length || st.boot)) return a;
  let b = []; try { b = dprBoot(typeof list === 'function' ? list() : list); } catch { b = []; }
  const keep = st.lv === DPR.lv ? [] : a.filter(r => r?.s);
  try { save(DPR.st, { ...st, boot: Date.now(), lv: DPR.lv }); } catch { /* 기록만 */ }
  const out = [...b, ...keep].sort((x, y) => x.at - y.at);
  if (out.length || a.length) putLog(out);
  return out.slice(-DPR.keep);
}

// 오늘 몇 번 · 얼마 아꼈나
export function dprRecord(n, krw, now = Date.now()) {
  if (!(n > 0)) return;
  const st = dprState(), d = dprDay(now), days = { ...(st.days || {}) }, x = days[d] || { n: 0, krw: 0 };
  days[d] = { n: x.n + n, krw: Math.round((x.krw || 0) + (+krw || 0)) };
  for (const k of Object.keys(days).sort().slice(0, Math.max(0, Object.keys(days).length - DPR.keepDays))) delete days[k];
  save(DPR.st, { ...st, days });
}

// 🕯 채점: 기록 줄 → 같은 코인 점수판 줄(TEAM) 중 회의 시각에서 joinMin 분 안 가장 가까운 줄의 xr
function teamIdx(list) {
  const by = new Map();
  for (const p of list || []) if (p?.src === 'TEAM' && !p.expired && fin(p.xr) && p.market) { const t = Date.parse(p.at); if (fin(t)) (by.get(p.market) || by.set(p.market, []).get(p.market)).push([t, p.xr]); }
  return by;
}
const xrOf = (idx, r) => { let best = null, bd = Infinity; for (const [t, xr] of idx.get(r.m) || []) { const d = Math.abs(t - r.at); if (d <= DPR.joinMin * 60e3 && d < bd) { bd = d; best = xr; } } return best; };
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
export function dprStats(log = dprLog(), list = [], { from = 0 } = {}) {
  const idx = teamIdx(list);
  const sk = log.filter(r => r?.s && r.at >= (from || 0)).map(r => xrOf(idx, r)).filter(fin).slice(-DPR.shadowN);
  const bo = log.filter(r => isRow(r) && r.y === 0 && !r.bt).map(r => xrOf(idx, r)).filter(fin).slice(-DPR.shadowN);
  const m = mean(sk), mb = mean(bo);
  return { n: sk.length, avg: m == null ? null : r3(m), win: sk.length ? Math.round(sk.filter(x => x > 0).length / sk.length * 100) : null, bn: bo.length, bavg: mb == null ? null : r3(mb),
    loosen: sk.length >= DPR.shadowMin && m > 0 && m > (mb ?? 0) };
}
// ↩ 자동 되돌리기 점검 (chkMin 분에 한 번) · 쉬게 했으면 { say } 한 번
export function dprTick(cfg, list, now = Date.now()) {
  if (dprMode(cfg) === 'off') return null;
  const st = dprState();
  if (fin(st.offUntil) && now < st.offUntil) return null;
  if (fin(st.chk) && now - st.chk < DPR.chkMin * 60e3 && now >= st.chk) return null;
  let g; try { g = dprStats(dprLog(), typeof list === 'function' ? list() : list, { from: st.onAt || 0 }); } catch { g = null; }
  if (!g?.loosen) { save(DPR.st, { ...st, chk: now }); return null; }
  const until = now + DPR.offDays * 86400e3;
  save(DPR.st, { ...st, chk: now, offUntil: until, onAt: until, offAt: now, g: { n: g.n, avg: g.avg, bavg: g.bavg } });
  return { g, until, say: `🔮 거른 후보가 오히려 올라 ${DPR.offDays}일 쉬어요 (거른 후보 ${g.n}건 평균 ${g.avg > 0 ? '+' : ''}${g.avg}% · 산 후보 ${g.bavg == null ? '없음' : `${g.bavg > 0 ? '+' : ''}${g.bavg}%`} · 규칙대로 팔았으면 · 비용 뺌)` };
}

// 📋 장치 현황판 한 줄
const pc = v => (fin(v) ? `${v > 0 ? '+' : ''}${v}%` : '—');
export function dprLine(cfg, list = [], now = Date.now()) {
  const st = dprState(), d = st.days?.[dprDay(now)] || { n: 0, krw: 0 }, log = dprLog(), H = log.filter(isRow), days = new Set(H.map(r => dprDay(r.at))).size;
  if (dprMode(cfg) === 'off') return '🔮 다인 거절 예측: ⚙ 끔 (토론은 예전처럼)';
  let g = null; try { g = dprStats(log, list, { from: st.onAt || 0 }); } catch { g = null; }
  const off = fin(st.offUntil) && now < st.offUntil ? ` · ↩ 거른 후보가 올라 쉬는 중 ~${new Date(st.offUntil + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/')}` : '';
  const thin = H.length < DPR.minRows || days < DPR.minDays ? ` · 기록 부족 (${H.length}/${DPR.minRows}줄 · ${days}/${DPR.minDays}일)` : '';
  const perf = g?.n ? ` · 거른 후보 ${g.n}건 평균 ${pc(g.avg)} (산 후보 ${pc(g.bavg)})` : ' · 거른 후보 채점 전';
  return `🔮 다인 거절 예측: 오늘 ${d.n}회 · 약 ₩${Math.round(d.krw || 0).toLocaleString()} 아낌${perf}${off}${thin} · 비슷한 ${DPR.minNb}번↑ 중 ${Math.round(DPR.rej * 100)}%↑ 거절 · 평소 거절률보다 뚜렷이 높을 때만`;
}
export const dprHtml = (cfg, list, now = Date.now()) => { try { return `<p class="note dainpred">${esc(dprLine(cfg, list, now))}</p>`; } catch { return ''; } };
