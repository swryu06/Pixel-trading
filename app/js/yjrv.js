// 🧭 v228.128 복기 업그레이드 (대표님: "복기의 의의" — 결과만 다시 말함 → 1·2·3)
//  ① 산 순간 뭐가 달랐나: 이 길(묶음 G · 적으면 길 L)의 이긴 매매와 비교해 가장 드문 산 순간 숫자 1~2개 (백분위)
//     + 비슷한 매수 성적 (가장 다른 숫자 2~3개로 가까운 이웃 · 실전 + 📚 과거 노트(무게 0.5 · '과거 포함'))
//     🔧 미래 안 봄: 이 매매를 사기 전에 닫힌 노트만 (실전 c < 산 시각 · 과거 노트는 산 시각 + 3시간 < 이 매매 산 시각)
//  ② 다음엔 이렇게: 증명된 규칙 → 조금씩 배수(×0.85 · ⬆ ×1.15) → 문턱 가까운 후보 → 하이쿠 판정 → '패턴 없음 (운 쪽)'
//  ③ 이긴 복기: 장면 없음 (복기실은 손절만) · 유진 한 줄 + 🧭 목록 '✅ 이긴 복기'
//  순수 함수 (yjlearn·yjgrow 가 부름 · 모듈 맨 위에서 다른 모듈 값을 안 씀 → 서로 부르는 고리 안전)
import { YL, YL_RULE_BY, ylLoad, ylSave } from './yjlearn.js';
import { YG, ygK, ygRuleOf, ygHit } from './yjgrow.js';

export const YR = Object.freeze({ minG: 5, pLo: 0.1, pHi: 0.9, poolMin: 12, nbR: 0.6, nbK: 40, few: 5, bfW: 0.5, keepRw: 5, needMax: 20, nKs: 3 });
const fin = Number.isFinite, num = v => typeof v === 'number' && fin(v);
const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1e3) / 1e3;
const sg = (v, d = 2) => (v == null || !fin(+v) ? '—' : `${+v > 0 ? '+' : +v < 0 ? '−' : ''}${Math.abs(+v).toFixed(d)}`);
const sg2 = v => { const x = r2(v); return `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x)}`; }; // +0.1 (끝 0 없음)
const pc = v => `${r2(v)}`.replace(/^-/, '−');
// 산 순간 숫자 (비교에 쓰는 것만 · 시각·손절·목표·호가 한 칸 % 는 뺌)
export const YR_KEYS = Object.freeze(['hi15', 'p20', 'rsi', 'vr', 'vw', 'r5', 'atr', 'btc', 'br', 'sp', 'stT', 'spT']);
// [이 매매, 보통 값]
const FMT = {
  hi15: [v => `15분 고점 ${pc(v)}% ${v < 0.3 ? '안에서' : '아래에서'} 삼`, v => `${pc(v)}% 아래`],
  p20: [v => `20봉 위치 ${Math.round(v * 100)}%에서 삼`, v => `${Math.round(v * 100)}%`],
  rsi: [v => `RSI ${Math.round(v)}에서 삼`, v => `${Math.round(v)}`],
  vr: [v => `거래량 ×${r1(v)}에서 삼`, v => `×${r1(v)}`],
  vw: [v => `VWAP ${sg2(v)}%에서 삼`, v => `${sg2(v)}%`],
  r5: [v => `5분 ${sg2(v)}% 움직인 뒤 삼`, v => `${sg2(v)}%`],
  atr: [v => `1분 폭 ${pc(v)}%일 때 삼`, v => `${pc(v)}%`],
  btc: [v => `BTC 5분 ${sg2(v)}%일 때 삼`, v => `${sg2(v)}%`],
  br: [v => `시장 폭 ${Math.round(v)}%일 때 삼`, v => `${Math.round(v)}%`],
  sp: [v => `호가 차 ${pc(v)}%일 때 삼`, v => `${pc(v)}%`],
  stT: [v => `손절이 호가 ${r1(v)}칸`, v => `${r1(v)}칸`],
  spT: [v => `호가 차 ${r1(v)}칸`, v => `${r1(v)}칸`],
};
const wOf = r => (r.bf ? YR.bfW : 1);
const ifKo = ko => { const k = String(ko || '이 조건'); return /면$/.test(k) ? k : `${k} 이면`; }; // '15분 고점 0.2% 안이면' · '1분 폭 ≥ 0.6 이면'

// ── 비교 줄: 이 매매를 사기 전에 닫힌 같은 길 노트 (실전 + 과거)
export function yrPool(n, notes = [], bf = []) {
  const a0 = +n?.a; if (!fin(a0)) return { rows: [], key: '' };
  const hold = YL.holdMaxMs;
  const ok = x => x && x !== n && !(n.id != null && x.id === n.id) && !x.blk && num(x.d) && x.f && typeof x.f === 'object'
    && (x.bf ? num(+x.a) && +x.a + hold < a0 : num(+x.c) && +x.c < a0); // 🔧 미래 안 봄
  const by = k => { const o = []; for (const x of notes || []) if ((x?.G === k || x?.L === k) && ok(x)) o.push(x); for (const x of bf || []) if ((x?.G === k || x?.L === k) && ok(x)) o.push(x); return o; };
  let key = n.G || n.L || '', rows = key ? by(key) : [];
  if (rows.length < YR.poolMin && n.L && n.L !== key) { const r2_ = by(n.L); if (r2_.length > rows.length) { rows = r2_; key = n.L; } }
  return { rows, key };
}
// 가장 드문 숫자 (반대 쪽 매매와 비교): win=false → 이긴 매매와 · win=true → 진 매매와 · all=true 면 문턱 없이 전부 (드문 순)
export function yrOdd(n, rows, { win = false, all = false } = {}) {
  const f = n?.f || {}, grp = (rows || []).filter(r => (win ? !(r.d > 0) : r.d > 0)), out = [];
  for (const k of YR_KEYS) {
    const v = f[k]; if (!num(v)) continue;
    const xs = grp.map(r => r.f?.[k]).filter(num).sort((p, q) => p - q); if (xs.length < YR.minG) continue;
    let lt = 0, eq = 0; for (const x of xs) { if (x < v) lt++; else if (x === v) eq++; }
    const p = (lt + eq / 2) / xs.length, med = xs.length % 2 ? xs[(xs.length - 1) / 2] : (xs[xs.length / 2 - 1] + xs[xs.length / 2]) / 2;
    const mean = xs.reduce((s, x) => s + x, 0) / xs.length, sd = Math.sqrt(xs.reduce((s, x) => s + (x - mean) ** 2, 0) / Math.max(1, xs.length - 1));
    if (!all && p > YR.pLo && p < YR.pHi) continue;
    out.push({ k, v, p: r3(p), med: r3(med), z: sd > 0 ? r2(Math.abs(v - med) / sd) : 0, n: xs.length });
  }
  return out.sort((a, b) => Math.abs(b.p - 0.5) - Math.abs(a.p - 0.5) || b.z - a.z).slice(0, all ? YR_KEYS.length : 2);
}
export function yrOddKo(odd, win = false) {
  const xs = (odd || []).filter(o => FMT[o.k]);
  if (!xs.length) return '';
  const one = (o, i) => `${FMT[o.k][0](o.v)} (${i ? '' : `${win ? '진' : '이긴'} 매매는 `}보통 ${FMT[o.k][1](o.med)})`;
  const a = one(xs[0], 0), b = xs[1] ? one(xs[1], 1) : '';
  return b && a.length + b.length < 80 ? `${a} · ${b}` : a;
}
// 비슷한 매수 (가까운 이웃 · 숫자마다 이 길 표준편차로 나눔 · 반경 0.6 · 40건까지)
export function yrSimilar(n, rows, keys) {
  const f = n?.f || {}, sc = {};
  for (const k of keys || []) {
    if (!num(f[k])) continue;
    const xs = (rows || []).map(r => r.f?.[k]).filter(num); if (xs.length < 3) continue;
    const m = xs.reduce((s, x) => s + x, 0) / xs.length, sd = Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
    if (sd > 0) sc[k] = sd;
    if (Object.keys(sc).length >= YR.nKs) break;
  }
  const ks = Object.keys(sc); if (!ks.length) return null;
  const c = [];
  for (const r of rows || []) {
    let s = 0, ok = true; for (const k of ks) { const x = r.f?.[k]; if (!num(x)) { ok = false; break; } s += ((x - f[k]) / sc[k]) ** 2; }
    if (!ok) continue; const d = Math.sqrt(s / ks.length); if (d <= YR.nbR) c.push([d, r]);
  }
  c.sort((p, q) => p[0] - q[0]);
  const nb = c.slice(0, YR.nbK).map(x => x[1]), W = nb.reduce((s, r) => s + wOf(r), 0);
  return { n: nb.length, w: nb.filter(r => r.d > 0).length, l: nb.filter(r => !(r.d > 0)).length, m: W > 0 ? r3(nb.reduce((s, r) => s + wOf(r) * r.d, 0) / W) : null, bf: nb.filter(r => r.bf).length, ks };
}
export function yrSimKo(s, win = false) {
  if (!s) return '';
  if (s.n < YR.few) return `비슷한 매수 ${s.n}건 (아직 적음)`;
  return win ? `비슷한 매수 ${s.n}건 승률 ${Math.round(s.w / s.n * 100)}%${s.bf ? ' (과거 포함)' : ''}`
    : `비슷한 매수 ${s.n}건 · ${s.w}승 ${s.l}패 · 평균 ${sg(s.m)}%${s.bf ? ' (과거 포함)' : ''}`;
}
// ① 한 번에: { odd(글), sim(글), so(숫자) }
export function yrFacts(n, notes, bf, win = false) {
  const { rows } = yrPool(n, notes, bf);
  const odd = yrOdd(n, rows, { win }), all = yrOdd(n, rows, { win, all: true });
  const keys = [...new Set([...odd.map(o => o.k), ...all.map(o => o.k), ...YR_KEYS])];
  const so = Object.keys(n?.f || {}).length ? yrSimilar(n, rows, keys) : null;
  return { odd: yrOddKo(odd, win), sim: yrSimKo(so, win), so, n: rows.length };
}

// ── ② 다음엔 이렇게 → { t, src: 'live'|'gk'|'near'|'hk'|'none' }
const hitR = (f, x) => { try { return !!f?.(x || {}); } catch { return false; } };
const needOf = (nW, t, nMin, tMin) => {
  let need = Math.max(0, nMin - (nW || 0));
  if (t == null) need = Math.max(need, 1);
  else if (t < 0 && t > tMin) need = Math.max(need, Math.ceil((nW || 0) * ((tMin / t) ** 2 - 1))); // t 는 √건수 로 큼
  else if (!(t < 0)) return null;
  return Math.max(1, need);
};
export function yrNext(n, st = ylLoad(), gs = null) {
  const f = n?.f || {}, L = n?.L, G = n?.G, keys = [L, G].filter(Boolean);
  if (!keys.length) return { t: '→ 이번 건은 패턴 없음 (운 쪽) · 그대로 살게요', src: 'none' };
  // a) 증명된 규칙 (예전 길 · 반만 / 안 사기)
  const lv = Object.values(st?.rules || {}).filter(r => r.ph === 'live' && keys.includes(r.key) && hitR(YL_RULE_BY[r.rid]?.f, f));
  if (lv.length) { const r = lv.find(x => x.act === 'skip') || lv[0]; return { t: `→ 다음엔 ${ifKo(YL_RULE_BY[r.rid].ko)} ${r.act === 'skip' ? '안 살게요' : '반만 살게요'} (증명된 규칙 · 근거 ${r.n || 0}건 · t ${sg(r.t, 1)})`, src: 'live' }; }
  gs ||= { g: {}, c: [], hk: { log: [] } };
  // b) 조금씩 배수 (지금 단계 그대로 · 실제로 다음에 살 배수)
  let gk = null; try { gk = ygK(gs, L, G, f, st); } catch { gk = null; }
  if (gk && gk.k !== 1 && gk.ids.length) {
    const g = gs.g[gk.ids.find(id => (gs.g[id]?.k ?? 1) < 1) || gk.ids[0]] || {};
    const e = gs.last?.id === n.id ? (gs.ev || []).filter(x => x.id === g.id && x.at === gs.last.at).at(-1) : null; // 이 거래로 방금 바뀐 단계
    return { t: `→ 다음엔 ${ifKo(g.ko)} ${gk.up && gk.k > 1 ? '⬆ ' : ''}×${gk.k}로 살게요 (${e ? `방금 ×${e.from}→×${e.to} · ` : ''}근거 ${g.n || 0}건 · t ${sg(g.t, 1)})`, src: 'gk' };
  }
  // c) 문턱 가까운 후보 (조금씩 칸 · 예전 길 그림자 규칙) → 몇 건 더면 판단
  const near = [];
  for (const g of Object.values(gs.g || {})) {
    if (g.k !== 1 || g.ph === 'rest' || !keys.includes(g.key) || !(g.eff < 0)) continue;
    let fn = null; try { fn = ygRuleOf(gs, g.rid); } catch { fn = null; }
    if (!fn || !ygHit(fn, f)) continue;
    const need = needOf(g.n, g.t, YG.n1, YG.t1); if (need != null) near.push({ ko: g.ko, need, n: g.n || 0, t: g.t });
  }
  for (const r of Object.values(st?.rules || {})) {
    if (r.ph !== 'shadow' || !keys.includes(r.key) || !hitR(YL_RULE_BY[r.rid]?.f, f)) continue;
    const need = needOf(r.n, r.t, YL.minW, YL.tRule); if (need != null) near.push({ ko: YL_RULE_BY[r.rid].ko, need, n: r.n || 0, t: r.t });
  }
  const nb = near.filter(x => x.need <= YR.needMax).sort((a, b) => a.need - b.need || (a.t ?? 0) - (b.t ?? 0))[0];
  if (nb) return { t: `→ '${nb.ko}' 같은 조건 ${nb.need}건 더 모이면 판단 (지금 ${nb.n}건 · t ${sg(nb.t, 1)})`, src: 'near' };
  // d) 하이쿠가 이 손절에 낸 규칙 판정
  const h = (gs.hk?.log || []).filter(x => x && n.id != null && x.id === n.id).at(-1);
  if (h) return { t: `→ 🤖 ${h.t}`, src: 'hk' };
  return { t: '→ 이번 건은 패턴 없음 (운 쪽) · 그대로 살게요', src: 'none' };
}
// 하이쿠 판정이 늦게 오면: 마지막 복기의 '패턴 없음' 줄만 바꿈 (더 센 근거 줄은 그대로)
export function yrHkPatch(id, txt) {
  const st = ylLoad(); if (!st.rv || st.rv.id == null || st.rv.id !== id || !Array.isArray(st.rv.lines)) return false;
  const i = st.rv.lines.findIndex(l => /^→ 이번 건은 패턴 없음/.test(String(l?.t || '')));
  if (i < 0) return false;
  st.rv.lines[i] = { ...st.rv.lines[i], t: `→ 🤖 ${String(txt || '')}`.slice(0, 110) };
  ylSave(st); return true;
}

// 🎯 v228.200 산 이유 (대표님: "산 이유가 있을 텐데"): 살 때 켜져 있던 신호 이름 · 예전 노트는 길 이름으로
const WHY_F = Object.freeze({ A: '차트 자리', E: '눌림 반등', D: '오름 추세', B: '사는 체결이 많음', C: '사려는 호가가 많음', G: '선행 신호' }), WHY_SK = Object.freeze({ uplead: '업비트가 먼저 오름', flow: '체결 몰림', tl: '추세선 돌파' });
const WHY_G = Object.freeze({ 'desk:A': '차트 자리', 'desk:E': '눌림 반등', 'desk:AE': '차트 자리 + 눌림 반등' });
export function yrWhyOf(pos, tech = '') {
  const d = pos?.dk; if (!d) return tech ? `기술 신호 ${tech}`.slice(0, 40) : '';
  const x = [d.re ? '눌림 재진입' : '', WHY_SK[d.sk] || '', ...Object.keys(WHY_F).filter(k => String(d.f || '').includes(k)).map(k => WHY_F[k])].filter(Boolean);
  return [...new Set(x)].slice(0, 4).join(' + ');
}
export const yrWhyKo = n => (typeof n?.wy === 'string' && n.wy ? n.wy : WHY_G[n?.G] || '');
// ── ③ 이긴 복기 한 줄
export function yrWinLine(n, notes, bf, gs = null) {
  const x = yrFacts(n, notes, bf, true);
  let up = ''; try { const k = gs ? ygK(gs, n.L, n.G, n.f || {}) : null; if (k?.up > 1) up = ` · ⬆ 다음엔 ×${k.k}`; } catch { up = ''; }
  const wy = yrWhyKo(n);
  return `${wy ? `산 이유: ${wy} · ` : ''}${x.odd ? `이긴 이유: ${x.odd}` : wy ? '이긴 이유는 아직 못 가림 (숫자는 평소와 비슷)' : '이긴 이유는 아직 못 가림'}${x.sim ? ` · ${x.sim}` : ''}${up}`;
}
export function yrWinSave(st, n, line, now = Date.now()) {
  st.rw = [...(Array.isArray(st.rw) ? st.rw : []), { at: now, id: n.id, nm: String(n.nm || n.m || '').slice(0, 14), d: n.d, t: String(line).slice(0, 140) }].slice(-YR.keepRw);
  return st;
}
