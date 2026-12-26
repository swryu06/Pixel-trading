// 🔄 v228.46 토론 기여도 채점 (코드 · AI 0원 · ⚙ debW 자동/표시만/끔)
//  토론(강혁 BULL · 동헌 BEAR)을 거친 후보마다: 토론 전 코드 판단 vs 토론 뒤 최종 결정 → 토론이 바꾼 결정만 채점
//  ① 토론 전 판단 (그림자 아닌 '토론 없이' 결정): 🤝 합의 기대(cn · 비용 뺌 · 토론 전에 정해짐) > 0 이고 그 회의 1등 (📏 v225.7 dv.o 와 같은 규칙)
//     회의 때 기록 dv.o·dv.b 가 있으면 그 값 · 없으면 점수판(TEAM) cn · 합의가 없으면 점수 ≥ 기준(TEAM BUY)
//     ※ 실제 토론에는 점수에 더하는 숫자 몫이 없음 (토론 글은 다인·승우 AI 가 읽음) → '토론을 0으로 둔 결정'은 AI 를 다시 불러야 해서 안 씀
//  ② 토론 뒤: 숫자 몫 adj = ✅ 주장 강혁 +0.1% · 동헌 −0.1% (합 ±0.3% · debval 가상 몫) · 이긴 쪽 = 도현 판정(있으면) 아니면 adj 부호 · 최종 = 매수 결정(DEB b · 승우 BUY)
//  ③ 분류: 'buy' 안 살 것 → 삼 · 'skip' 살 것 → 안 삼 · 'same' · 바꾼 쪽이 토론 이긴 쪽과 같을 때만 토론 몫 (다르면 '다른 단계가 바꿈')
//  ④ 채점: 점수판 xr (규칙대로 팔았으면 · 비용 뺌 · 산 것·안 산 것 같은 잣대) → 토론 덕 d = buy: +xr · skip: −xr (안 샀으면 0)
//  ⑤ 자동 (⚙ 자동만): 강혁이 사게 바꾼 결정(buy)만 판정 — 줄일 수 있는 것이 그 매수 크기뿐이라서 (동헌 'skip' 은 크기가 없음 → 표시만)
//     채점된 강혁 바뀐 결정 20건↑ · 5일↑ · 평균 < 0 · 하루 묶음 t < −1 → 토론 영향 ×0.5 (다음 20건도 손해면 ×0.25 · 바닥 0.25 · 0 없음)
//     토론 영향 = 토론이 사게 바꾼 매수(강혁 이김 · 토론 전엔 안 삼)의 크기 × k (줄이기만 · 안 사게 한 쪽은 억지로 사게 안 함)
//     다음 20건이 이득(평균 > 0 · t > 0.5)이면 한 칸씩 되돌림 · 하드 안전·리스크 위원회·승우 기준·다인 거부권은 안 건드림
//  ⑥ 토론 뒤 다른 단계가 안 사게 한 줄 (다인 거부 ia 'N' · 승우 한도 cap · 🎲 표본 감사 cf) → 토론 몫 아님 ('다른 단계가 바꿈')
import { load, save, storeIssue } from './store.js';
import { preds } from './journal.js';
import { clusterRows } from './numbers.js';
import { DSTAT, okDc, kstDay } from './debatestats.js';
import { debShare, decide, dayBlockT } from './debval.js';

const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const r2 = v => (v == null || !fin(v) ? null : +v.toFixed(2) || 0);
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);

export const DC = { key: 'dcState', minN: 20, minDays: 5, cutT: -1, upT: 0.5, floor: 0.25, roll: 30, everyMin: 10, hist: 20, sizeMin: 0.25 };
export const DCW_MODES = ['auto', 'show', 'off'];
export const dcwMode = cfg => (DCW_MODES.includes(cfg?.debW) ? cfg.debW : 'auto');
export const DC_CLS = { buy: '안 살 것 → 삼', skip: '살 것 → 안 삼', same: '그대로' };

// ── 계산 (순수) ──────────────────────────────────────────────────────────
// 이긴 쪽: 도현 판정(ZEN 줄) 우선 · 아니면 숫자 몫 부호 ('=' 비김)
export const winOf = (zv, adj) => (zv === 'BUY' ? 'B' : zv === 'HOLD' || zv === 'AVOID' ? 'R' : fin(adj) && adj > 0 ? 'B' : fin(adj) && adj < 0 ? 'R' : '=');
export const clsOf = (lean, bought) => (lean && !bought ? 'skip' : !lean && bought ? 'buy' : 'same');
export const byDeb = (cls, win) => (cls === 'buy' && win === 'B') || (cls === 'skip' && win === 'R');
// 토론 덕 (돈): 사게 바꿈 +xr · 안 사게 바꿈 −xr
export const gainOf = (cls, y) => (!fin(y) ? null : cls === 'buy' ? y : cls === 'skip' ? -y : 0);

// 예측 기록 → 토론 거친 후보 줄 (시각 순 · 같은 코인 60분 안 재회의는 첫 번만)
//  { t, m, day, lean, lk('cn'|'tot'), o, b, adj, win, bought, cls, deb, y, d }
let memo = null;
export function dcRows(list = []) {
  const L = list || [], sig = `${L.length}|${L[0]?.at}|${L.at(-1)?.at}|${L.at(-1)?.xr}`;
  if (memo && memo.list === L && memo.sig === sig) return memo.rows;
  const rows = dcRows0(L); memo = { list: L, sig, rows }; return rows;
}
function dcRows0(list) {
  const team = new Map(), byAt = new Map(), ace = new Map(), deb = [];
  for (const p of list || []) {
    if (!p || typeof p !== 'object') continue;
    const k = `${p.at}|${p.market}`;
    if (p.src === 'TEAM') { team.set(k, p); if (fin(p.cn) && !p.ai0) { const a = byAt.get(p.at) || []; a.push(p); byAt.set(p.at, a); } }
    else if (p.src === 'ACE') ace.set(k, p);
    else if ((p.src === 'DEB' && Array.isArray(p.dc)) || p.src === 'ZEN') deb.push(p); // DEB: 토론까지 간 줄만 (다인이 토론 전에 막으면 dc 없음)
  }
  const rows = [];
  for (const p of deb) {
    const k = `${p.at}|${p.market}`, tm = team.get(k), t = Date.parse(p.at);
    if (!fin(t)) continue;
    const st = p.dv && fin(p.dv.o);
    let o = st ? p.dv.o : fin(tm?.cn) ? tm.cn : null, b = st ? (fin(p.dv.b) ? p.dv.b : null) : null;
    if (!st && o != null) for (const x of byAt.get(p.at) || []) if (x.market !== p.market && (b == null || x.cn > b)) b = x.cn;
    const lean = o != null ? decide(o, b) : tm ? tm.verdict === 'BUY' : null;
    if (lean == null) continue;
    const dc = Array.isArray(p.dc) ? p.dc.filter(okDc) : null, adj = dc ? r2(debShare(dc)) : null;
    const win = winOf(p.src === 'ZEN' ? p.verdict : null, adj);
    const bought = p.src === 'DEB' ? p.b === 1 : ace.get(k)?.verdict === 'BUY';
    const oth = p.ia === 'N' || !!p.cap || !!p.cf; // 🔧 v228.46 검사: 다인 거부·승우 한도·표본 감사(기록만)가 안 사게 함 → 토론 탓 아님
    const cls = clsOf(lean, bought), dbt = !oth && byDeb(cls, win);
    const y = tm && !tm.expired && fin(tm.xr) ? clamp(tm.xr, DSTAT.lo, DSTAT.hi) : null;
    rows.push({ t, m: p.market, day: kstDay(t), lean, lk: o != null ? 'cn' : 'tot', o: r2(o), b: r2(b), adj, win, bought, cls, deb: dbt, y, d: dbt ? gainOf(cls, y) : null });
  }
  rows.sort((a, b) => a.t - b.t || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0));
  return clusterRows(rows, DSTAT.clusterMin);
}
// 채점된 토론 몫 바뀐 결정
export const graded = rows => (rows || []).filter(r => r.deb && fin(r.d));
// 자동 판정에 쓰는 것: 강혁이 사게 바꾼 결정만 (줄이는 것이 그 매수 크기뿐 · 동헌 쪽은 표시만)
export const gradedBuy = rows => graded(rows).filter(r => r.cls === 'buy');
// 묶음 성적: 덕분(+) · 탓(−) · 합계 · 쪽마다 (강혁 = 사게 바꿈 · 동헌 = 안 사게 바꿈)
export function dcSum(rows) {
  const R = rows || [], F = R.filter(r => r.cls !== 'same'), D = F.filter(r => r.deb), G = graded(R);
  const side = c => { const g = G.filter(r => r.cls === c); return { n: D.filter(r => r.cls === c).length, g: g.length, sum: r2(g.reduce((s, r) => s + r.d, 0)) ?? 0 }; };
  const T = dayBlockT(G.map(r => ({ day: r.day, d: r.d })));
  return { n: R.length, flips: F.length, deb: D.length, other: F.length - D.length, g: G.length,
    plus: r2(G.filter(r => r.d > 0).reduce((s, r) => s + r.d, 0)) ?? 0, minus: r2(G.filter(r => r.d < 0).reduce((s, r) => s + r.d, 0)) ?? 0,
    sum: r2(G.reduce((s, r) => s + r.d, 0)) ?? 0, mean: r2(mean(G.map(r => r.d))), t: T.t, days: T.days, B: side('buy'), R: side('skip') };
}
// 오늘 · 최근 30일
export function dcView(rows, now = Date.now()) {
  const d = kstDay(now), from = now - DC.roll * 864e5;
  return { day: dcSum((rows || []).filter(r => r.day === d)), d30: dcSum((rows || []).filter(r => r.t >= from)), all: dcSum(rows) };
}

// 판정 (순수): 지난 판정 뒤 채점된 강혁 바뀐 결정(사게 바꿈) 20건↑ 묶음마다 (동헌 쪽 손익으로 강혁 매수를 줄이지 않게)
//  s: { k, since(지난 판정의 마지막 줄 시각), at, last: {n, days, m, t}, hist }
export function dcStep(s0, rows, mode = 'auto', now = Date.now()) {
  const b = s0 && typeof s0 === 'object' && !Array.isArray(s0) ? s0 : {};
  const s = { k: 1, ...b, hist: [...(b.hist || [])] }, changes = [];
  s.k = clamp(fin(+s.k) ? +s.k : 1, DC.floor, 1);
  if (mode === 'off') return { s, changes };
  const since = fin(s.since) ? s.since : -Infinity, G = gradedBuy(rows).filter(r => r.t > since);
  if (G.length < DC.minN) return { s, changes };
  const T = dayBlockT(G.map(r => ({ day: r.day, d: r.d }))), m = mean(G.map(r => r.d));
  if (T.t == null) return { s, changes }; // 하루뿐: 더 쌓음
  const bad = m < 0 && T.t < DC.cutT, good = m > 0 && T.t > DC.upT;
  if (bad && T.days < DC.minDays) return { s, changes }; // 손해 같아도 5일 전엔 판정 안 함 (더 쌓음)
  let k = s.k;
  if (bad && s.k > DC.floor) k = Math.max(DC.floor, s.k / 2);
  else if (good && s.k < 1) k = Math.min(1, s.k * 2);
  s.since = G.reduce((a, r) => Math.max(a, r.t), since); s.at = now; s.last = { n: G.length, days: T.days, m: r2(m), t: T.t };
  if (k !== s.k) { changes.push({ kind: k < s.k ? 'down' : 'up', from: s.k, to: k, n: G.length, days: T.days, m: r2(m), t: T.t }); s.k = k; }
  if (changes.length) s.hist = [...changes.map(c => ({ at: now, mode, ...c })), ...s.hist].slice(0, DC.hist);
  return { s, changes };
}

// ── 저장 · 틱 ────────────────────────────────────────────────────────────
export const dcState = () => { try { const s = load(DC.key, null); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
// 지금 쓰는 토론 영향 k (⚙ 자동만 · 표시만·끔 → 1)
export const dcK = (cfg, st = dcState()) => (dcwMode(cfg) === 'auto' && fin(+st?.k) ? clamp(+st.k, DC.floor, 1) : 1);
// 서버 → 폰 요약 (작게)
const sumOut = v => ({ n: v.deb, g: v.g, p: v.plus, mi: v.minus, s: v.sum, o: v.other, bn: v.B.g, bs: v.B.sum, rn: v.R.g, rs: v.R.sum });
export function dcTick(cfg, now = Date.now(), { list = null } = {}) {
  const mode = dcwMode(cfg);
  if (!list && (storeIssue.bad?.preds || storeIssue.bigHold)) return null;
  const rows = dcRows(list || preds()), st = dcState(), { s, changes } = dcStep(st, rows, mode, now), v = dcView(rows, now);
  s.sum = { at: now, mode, k: s.k, day: sumOut(v.day), d30: sumOut(v.d30) }; // 📋·☁️ 서버 보기 폰 카드용
  save(DC.key, s);
  return { s, changes };
}
export const dcText = (c, mode = 'auto') => {
  const sh = mode === 'auto' ? '' : ' (표시만 · 실제 크기 그대로)';
  return c.kind === 'down'
    ? `🔄 토론(강혁)이 사게 바꾼 결정 ${c.n}건 (${c.days}일)이 손해 (평균 ${c.m}% · t ${c.t}) → 토론이 사게 한 매수 크기 ×${c.to}${sh}`
    : `🔄 토론(강혁)이 사게 바꾼 결정 ${c.n}건 (${c.days}일)이 다시 이득 (평균 +${c.m}% · t ${c.t}) → 토론 영향 ×${c.to}로 되돌림${sh}`;
};

// 회의 때 (agents.js): 토론 전 판단 '안 삼' + 토론 강혁 이김 + 최종 매수 → 크기 × k (k < 1 일 때만)
//  board: 점수판(cn 붙음) · zv: 도현 판정 (도현 빼기면 null) · 못 정하면 null (그대로)
export function dcSize(cfg, board, market, dc, zv = null, st = dcState()) {
  const k = dcK(cfg, st); if (!(k < 1)) return null;
  const me = (board || []).find(x => x?.market === market); if (!me || !fin(me.cn)) return null;
  let b = null; for (const x of board || []) if (x && x.market !== market && !x.pre && !x.ai0 && fin(x.cn) && (b == null || x.cn > b)) b = x.cn;
  if (decide(me.cn, b)) return null; // 토론 없이도 샀을 후보
  const adj = Array.isArray(dc) ? debShare(dc.filter(okDc)) : null;
  if (winOf(zv, adj) !== 'B') return null;
  return { k, say: `🔄 토론이 사게 바꾼 매수 (토론 전 합의 기대 ${me.cn > 0 ? '+' : ''}${me.cn}% · 1등 아님/마이너스) · 토론이 바꾼 결정이 손해로 확인돼 크기 ×${k}` };
}
export const dcApply = (size, k) => Math.max(DC.sizeMin, +(size * k).toFixed(3));

export const methods = {
  dcTick(now = Date.now()) {
    if (now - (this.dcPolled || 0) < DC.everyMin * 60e3) return null;
    this.dcPolled = now;
    let r = null; try { r = dcTick(this.cfg, now); } catch { return null; }
    for (const c of r?.changes || []) { try { this.log(dcText(c, dcwMode(this.cfg)), 'ZEN'); } catch { /* 기록만 */ } }
    return r;
  },
};

// ── 화면 ────────────────────────────────────────────────────────────────
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pc = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(+v).toFixed(2)}%`);
const MODE_KO = { auto: '자동', show: '표시만', off: '꺼짐' };
// 한 줄: 🔄 토론 기여: 바꾼 결정 n건 · 토론 덕분 +x% / 토론 탓 −y% · 합계 z%
export const dcHead = o => `🔄 토론 기여: 바꾼 결정 ${o.n}건 · 토론 덕분 ${pc(o.p)} / 토론 탓 ${pc(o.mi)} · 합계 ${pc(o.s)}`;
const kTag = (mode, k) => (mode === 'off' ? ' (⚙ 끔)' : k < 1 ? ` · 토론 영향 ×${k}${mode === 'auto' ? '' : ' (표시만)'}` : '');
// 📋 장치 현황판 한 줄 (sv: 서버가 보낸 요약 st.dcb 가 있으면 그걸로)
export function dcLine(cfg, list = [], now = Date.now(), sv = null) {
  if (sv && sv.d30) return `${dcHead(sv.d30)} (30일 · 서버)${kTag(sv.mode || dcwMode(cfg), +sv.k || 1)}`;
  const st = dcState(), v = dcView(dcRows(list), now).d30, mode = dcwMode(cfg);
  return `${dcHead(sumOut(v))} (30일)${kTag(mode, fin(+st.k) ? +st.k : 1)}${v.other ? ` · 다른 단계가 바꿈 ${v.other}건 (안 셈)` : ''}`;
}
export const dcHtml = (cfg, list, now = Date.now(), sv = null) => { try { return `<p class="note debcon">${esc(dcLine(cfg, list, now, sv))}</p>`; } catch { return ''; } };
// 기록 탭 카드
export function dcCard(list = [], cfg = {}, now = Date.now(), sv = null, st = dcState()) {
  const mode = dcwMode(cfg);
  if (sv && sv.d30) {
    const o = sv.d30, d = sv.day || {};
    return `<h3>🔄 토론 기여도 <small class="muted">${MODE_KO[sv.mode] || MODE_KO[mode]} · 서버</small></h3><p>${esc(dcHead(o))} <small class="muted">(30일)</small></p><div class="row"><span>오늘</span><small>${esc(dcHead(d))}</small></div><div class="row"><span>강혁 (사게 바꿈 · 자동 판정)</span><small>${o.bn ?? 0}건 · ${pc(o.bs)}</small></div><div class="row"><span>동헌 (안 사게 바꿈 · 표시만)</span><small>${o.rn ?? 0}건 · ${pc(o.rs)}</small></div>${(+sv.k || 1) < 1 ? `<p class="note">토론 영향 ×${+sv.k}</p>` : ''}`;
  }
  const rows = dcRows(list), V = dcView(rows, now), k = fin(+st.k) ? clamp(+st.k, DC.floor, 1) : 1, A = V.d30;
  const sideRow = (nm, x) => `<div class="row"><span>${nm}</span><small>바꾼 결정 ${x.n}건 · 채점 ${x.g}건 · ${pc(x.sum)}</small></div>`;
  const last = st.last ? ` · 지난 판정 ${st.last.n}건 ${st.last.days}일 평균 ${pc(st.last.m)} · t ${st.last.t ?? '—'}` : '';
  const status = mode === 'off' ? '⚙ 꺼짐: 채점만 보여 주고 크기는 그대로'
    : `토론 영향 ×${k}${k < 1 ? (mode === 'auto' ? ' (토론이 사게 한 매수 크기)' : ' (표시만 · 실제 크기 그대로)') : ''} · 다음 판정까지 채점된 강혁 사게 바꾼 결정 ${Math.max(0, DC.minN - gradedBuy(rows).filter(r => r.t > (fin(st.since) ? st.since : -Infinity)).length)}건${last}`;
  const hist = (st.hist || []).slice(0, 3).map(h => `<p><small>${esc(new Date(h.at).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' }))} ${esc(dcText(h, h.mode))}</small></p>`).join('');
  return `<h3>🔄 토론 기여도 <small class="muted">${MODE_KO[mode]}</small></h3>`
    + `<p>${esc(dcHead(sumOut(A)))} <small class="muted">(30일 · 하루 묶음 t ${A.t ?? '—'} · ${A.days}일)</small></p>`
    + `<div class="row"><span>오늘</span><small>${esc(dcHead(sumOut(V.day)))}</small></div>`
    + sideRow('강혁 (안 살 것 → 삼 · 자동 판정)', A.B) + sideRow('동헌 (살 것 → 안 삼 · 표시만)', A.R)
    + `<div class="row"><span>토론 거친 후보</span><small>${A.n}건 · 결정 바뀜 ${A.flips}건 (토론 몫 ${A.deb} · 다른 단계 ${A.other})</small></div>`
    + `<p class="note">${esc(status)}</p>${hist}`
    + `<p class="note">토론 전 판단 = 🤝 합의 기대(비용 뺌) > 0 이고 그 회의 1등 (토론 전에 정해짐 · 없으면 점수 ≥ 기준). 토론 뒤 = 최종 매수 결정. 바꾼 쪽이 토론에서 이긴 쪽(도현 판정 · 아니면 ✅ 주장 강혁 +0.1% 동헌 −0.1%)과 같을 때만 토론 몫. 결과는 '규칙대로 팔았으면'(비용 뺌 · 산 것·안 산 것 같은 잣대) · 같은 코인 60분 안 재회의는 첫 번만. 다인 거부·승우 한도·🎲 표본 감사가 안 사게 한 줄은 '다른 단계'. 자동 판정은 강혁이 사게 바꾼 결정만 (줄일 수 있는 게 그 매수 크기뿐 · 동헌 쪽은 표시만): 채점 ${DC.minN}건↑ · ${DC.minDays}일↑ 평균 손해 · t < ${DC.cutT} 이면 토론이 사게 한 매수 크기 ×0.5 (또 손해면 ×0.25 · 0 은 없음) · 이득(t > ${DC.upT})이면 한 칸씩 되돌림. 안전 장치·리스크 위원회·승우 기준·다인 거부권은 그대로 · AI 비용 그대로.</p>`;
}
