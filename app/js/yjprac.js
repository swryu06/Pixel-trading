// 📓 v228.206 유진 연습 기록 3가지 (대표님 승인 · 기록만 — 매수·매도·크기·손절을 하나도 안 바꿈 · AI 0원 · 새 요청 0)
//  ① 시간대: 거래 일지에서 5칸으로 나눠 봄  ② 3연패: 같은 코인에서 3번 이어 진 뒤 24시간 안에 산 거래가 어땠나
//  ③ 매도벽 선매도: 보유 중 목표 아래 버티는 매도벽(20초↑)·딱 떨어지는 값 바로 1호가 아래에 팔았다면 → 진짜 판 결과와 비교
//     벽이 사라지면 그 자리도 버림 · 매수호가가 그 값에 닿아야 팔린 걸로 (줄에 서서 못 판 경우가 있어 실제보다 좋게 나올 수 있음)
import { load, save } from './store.js';
import { isYjCoin } from './yjguard.js';
import { wallsNow } from './wall.js';
import { tickOf } from './tickfix.js';
import { roundTripPct } from './risk.js';

const fin = Number.isFinite, H = 3600e3;
export const YP = Object.freeze({ key: 'yjWallF', keep: 300, need: 30, everyMs: 1000, restMs: 24 * H, lossN: 3, bands: Object.freeze([[9, 12], [12, 17], [17, 22], [22, 3], [3, 9]]) });
export const bandOf = ms => { const h = new Date(ms + 9 * H).getUTCHours(); return YP.bands.findIndex(([a, b]) => (a < b ? h >= a && h < b : h >= a || h < b)); };
const sum = xs => { const n = xs.length; return { n, w: xs.filter(x => x > 0).length, m: n ? xs.reduce((s, x) => s + x, 0) / n : 0 }; };
const opened = t => { const o = typeof t.opened === 'number' ? t.opened : Date.parse(t.opened); return fin(o) && o > 0 ? o : Date.parse(t.at) - (+t.holdMin || 0) * 60e3; };
const mine = (trades, mode) => (Array.isArray(trades) ? trades : []).filter(t => t && isYjCoin(t.via) && !t.gone && fin(t.pct) && (!mode || !t.mode || t.mode === mode) && fin(Date.parse(t.at)));
// ① 산 시각 기준 5칸
export function bandStat(trades, mode = null) { const B = YP.bands.map(() => []); for (const t of mine(trades, mode)) B[bandOf(opened(t))].push(t.pct); return B.map(sum); }
// ② 3번 이어 진 뒤 24시간 안에 산 거래 (in) · 나머지 (out) · 살 때 이미 끝난 거래만 봄
export function lossRestStat(trades, mode = null) {
  const T = mine(trades, mode).map(t => ({ m: t.market, o: opened(t), c: Date.parse(t.at), p: t.pct })).sort((a, b) => a.c - b.c), a = [], b = [];
  for (const t of T) { const L = T.filter(x => x !== t && x.m === t.m && x.c <= t.o).slice(-YP.lossN); (L.length === YP.lossN && L.every(x => x.p < 0) && t.o - L.at(-1).c < YP.restMs ? a : b).push(t.p); }
  return { in: sum(a), out: sum(b) };
}
// ③ 딱 떨어지는 값 (2,924 → 3,000 · 151 → 160): 앞 두 자리 다음 값
export function roundUp(px) { if (!(px > 0)) return 0; const s = 10 ** (Math.floor(Math.log10(px) + 1e-9) - 1); return +((Math.floor(px / s + 1e-9) + 1) * s).toPrecision(12); }
// 미리 팔 값 { w 벽, r 딱 떨어지는 값 } · 본전(왕복 비용)보다 위 · 목표보다 아래만
export function preSell(pos, W, costPct) {
  const lo = pos.entry * (1 + costPct / 100), ok = p => { const x = p - tickOf(p * (1 - 1e-9)); return p > 0 && x > lo && x < pos.target ? +x.toPrecision(12) : 0; };
  const wall = W?.fresh ? (W.ask || []).find(w => ok(w.p)) : null;
  return { w: wall ? ok(wall.p) : 0, r: ok(roundUp(pos.entry)) };
}
export const wallRows = () => { try { const a = load(YP.key, []); return Array.isArray(a) ? a.filter(x => Array.isArray(x) && x[0] && fin(x[2])) : []; } catch { return []; } };
// 호가 한 건 · 보유 객체엔 아무것도 안 적음 (따로 메모) · 줄: [보유 id, 'w'|'r', 그때 팔았다면 % (비용 뺌), 시각]
export function prSee(eng, b, now = Date.now()) {
  const P = (eng?.st?.positions || []).filter(p => p && p.market === b?.market && isYjCoin(p.via) && p.mode !== 'hand' && !p.srv && p.entry > 0 && p.target > p.entry); if (!P.length) return 0;
  const M = eng._ypM || (eng._ypM = new Map()), bid = +(b.units?.[0]?.bid_price ?? b.units?.[0]?.bp); if (!(bid > 0)) return 0;
  let n = 0;
  for (const p of P) {
    const a = M.get(p.id) || { at: 0, w: 0, r: 0 }; if (now - a.at < YP.everyMs) continue;
    const cost = roundTripPct(eng.cfg), hit = {};
    for (const k of ['w', 'r']) if (a[k] > 0 && bid >= a[k]) hit[k] = a[k];
    if (hit.w || hit.r) {
      const R = wallRows(), add = Object.entries(hit).filter(([k]) => !R.some(x => x[0] === p.id && x[1] === k)).map(([k, v]) => [p.id, k, Math.round(((v / p.entry - 1) * 100 - cost) * 1000) / 1000, now]);
      if (add.length) { save(YP.key, [...R, ...add].slice(-YP.keep)); n += add.length; }
    }
    M.set(p.id, { at: now, ...preSell(p, wallsNow(p.market, now), cost) });
  }
  if (M.size > 60) { const live = new Set(eng.st.positions.map(p => p.id)); for (const id of M.keys()) if (!live.has(id)) M.delete(id); }
  return n;
}
export function prInstall(eng, { on = () => true } = {}) {
  if (!eng || eng._ypI || typeof eng.onRtBook !== 'function') return false; eng._ypI = 1; const f = eng.onRtBook;
  eng.onRtBook = function (b, ...a) { const r = f.call(this, b, ...a); try { if (on()) prSee(this, b); } catch { /* 기록만 */ } return r; };
  return true;
}
// 미리 팔았다면 − 진짜 결과 (판 거래만)
export function wallStat(rows, trades) {
  const by = new Map((trades || []).filter(t => t?.pid && !t.gone && fin(t.pct)).map(t => [t.pid, t.pct])), o = k => { const X = (rows || []).filter(r => r[1] === k && by.has(r[0])); return { pre: sum(X.map(r => r[2])), real: sum(X.map(r => by.get(r[0]))) }; };
  return { w: o('w'), r: o('r') };
}
const pc = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%`, cl = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
export function prCard(trades = [], mode = null, rows = wallRows()) {
  const row = (ko, o) => `<tr><td>${ko}</td><td>${o.n}번</td><td>${o.n ? `${Math.round(o.w / o.n * 100)}%` : '—'}</td><td class="${cl(o.m)}">${o.n ? pc(o.m) : '—'}</td></tr>`, head = t => `<tr><th>${t}</th><th>거래</th><th>승률</th><th>평균</th></tr>`;
  const B = bandStat(trades, mode), L = lossRestStat(trades, mode), W = wallStat(rows, trades), two = n => String(n).padStart(2, '0');
  const wr = (ko, x) => `<tr><td>${ko}</td><td>${x.pre.n}/${YP.need}번</td><td class="${cl(x.pre.m)}">${x.pre.n ? pc(x.pre.m) : '—'}</td><td class="${cl(x.real.m)}">${x.real.n ? pc(x.real.m) : '—'}</td></tr>`;
  return `<p class="note">📓 아래 3가지는 적기만 해요. 매매는 그대로예요. ${YP.need}번씩 모이기 전에는 결론을 내지 않아요.</p>`
    + `<table class="sb">${head('산 시간')}${YP.bands.map(([a, b], i) => row(`${two(a)}~${two((b + 23) % 24)}시`, B[i])).join('')}</table>`
    + `<table class="sb">${head('같은 코인 3연패')}${row('뒤 24시간 안에 삼', L.in)}${row('그 밖', L.out)}</table>`
    + `<table class="sb"><tr><th>미리 팔았다면</th><th>거래</th><th>미리</th><th>진짜</th></tr>${wr('매도벽 1호가 아래', W.w)}${wr('딱 떨어지는 값 아래', W.r)}</table>`;
}
