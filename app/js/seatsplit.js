// 🔬 v228.120 AI 자리 쪼개 보기 (대표님: 보미가 '🧑‍💼 보통 AI 자리 코인 60분 뒤 (그림자) −0.317% t −5.73' 이라는데 어디서 새는지 보고 싶음)
//  보기만 (매매·자리·기준·관문 그대로 · AI 0원) · 엔진(서버)이 이미 있는 기록으로 셈 → 폰엔 작게 (stSlice ss · ≤1.5KB)
//  대상: 💪 sgBook 'c' 줄 (회의 AI 자리에 앉은 코인 · 7일 · 60분 뒤 g[1] = 규칙대로 팔았으면 · 왕복 비용 뺌)
//   · 같은 코인 60분 안 두 줄이면 앞 줄만 (60분 창이 겹쳐 t 가 부풀지 않게)
//  이미 있던 칸: 출신(o) · 시간대(at) · 산 것(b) · 호가 차이 절반(hs) · 손절 거리(sp) · 회의 결과(🔭 holdBook 줄 k · 같은 회의 1분 안)
//  새로 적는 칸 (이번부터 · 회의 끝 v175Res 고리 · seatSplit 400줄 8일): 회의 종류(via) · 자리 길(🎯 부른 코인·💪 더함·🐘·기대·아깝게·보통)
//   · 점수 − 기준 · 24시간 거래대금 · 후보 안 거래대금 순위 · 24시간 변화 · 15분 변화 · 5분 거래 ÷ 1시간 평균 · 몰린 오름(15분 +1%↑ · 거래 2배↑) · 혼자 강함 점수 · 회의 결과
//  칸마다: n · 60분 평균 · t · 이긴 % → t ≤ −2 (n 5↑) 빨간 '새는 곳' · 가장 새는 곳 3개 요약 먼저 · 산 자리 vs 안 산 자리 (회의가 나쁜 코인을 이미 피하나?)
//  5분 기억 (서버가 몇 초마다 보내도 셈은 5분에 한 번)
import { load, save } from './store.js';

export const SS = Object.freeze({ key: 'seatSplit', days: 7, keepDays: 8, cap: 400, dedupMin: 60, joinMs: 60e3, memoMs: 5 * 60e3, minN: 5, leakT: -2, top: 3, max: 1500 });
const fin = Number.isFinite, DAY = 864e5;
const r1 = v => (fin(v) ? Math.round(v * 10) / 10 : null), r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null), r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);
const kstH = ms => new Date(ms + 9 * 3600e3).getUTCHours();

// ── 칸 (id → 이름 · 새로 적는 칸 n: 1) · 버킷 (id → 이름) ───────────────────
export const SS_DIM = Object.freeze({
  r: { ko: '회의 결과' }, o: { ko: '자리 출신' }, h: { ko: '시간대 (한국)' }, sp: { ko: '손절 거리' }, hs: { ko: '호가 차이 절반' },
  k: { ko: '회의 종류', n: 1 }, w: { ko: '자리 길', n: 1 }, g: { ko: '점수 − 기준', n: 1 }, v: { ko: '24시간 거래대금', n: 1 }, vk: { ko: '거래대금 순위 (후보 안)', n: 1 },
  c: { ko: '24시간 변화', n: 1 }, q: { ko: '15분 변화', n: 1 }, x: { ko: '5분 거래 ÷ 1시간 평균', n: 1 }, mo: { ko: '거래대금 몰린 오름', n: 1 }, s: { ko: '혼자 강함 점수', n: 1 },
});
export const SS_ORDER = Object.freeze(Object.keys(SS_DIM));
export const SS_KO = Object.freeze({
  r: { buy: '✅ 샀음', bh: '매수 판정인데 안 삼', ace: '🧑‍💼 승우 관망', dain: '🔍 다인 거름', zen: '🗣 토론 관망', risk: '🛡 리스크 막음', bar: '점수 기준 아래', more: '심사 못 감', etc: '기타', '?': '기록 없음' },
  o: { n: '보통', j: '💪 더하기', u: '🚪 막힘 풀기', b: '📉 낮춘 기준', y: '🎯 유진 신호', s: '⏳ 시완 장면', '-': '꼬리표 전' }, // 👔 v228.x y: 유진 신호 코인 회의 자리 (meet3.js) · 🪑 v228.x s: 보통 자리를 바꾼 시완 장면 코인 (seatq.js)
  h: { 0: '0–3시', 3: '3–6시', 6: '6–9시', 9: '9–12시', 12: '12–15시', 15: '15–18시', 18: '18–21시', 21: '21–24시' },
  sp: { a: '1% 미만', b: '1–2%', c: '2% 이상', z: '없음' },
  hs: { a: '0.05% 미만', b: '0.05–0.15%', c: '0.15% 이상' },
  k: { meet: '정기 회의', instant: '🎯 즉시 회의', remeet: '🔁 재회의', surge: '⚡ 급등', news: '📰 뉴스', theme: '🧩 테마', breakout: '📦 돌파', upbit: '⚡ 업비트 선행', binance: '🌏 바이낸스', listing: '🆕 상장', big: '🐘 큰 코인', manual: '✋ 직접', etc: '기타' },
  w: { fo: '🎯 부른 코인', ij: '💪 더한 강한 코인', big: '🐘 4시간 계획', ev: '🎯 기대 관문', nr: '⏳ 아깝게 (시완)', ps: '보통 후보' },
  g: { a: '−1 아래', b: '−1 ~ −0.5', c: '−0.5 ~ 0', d: '0 ~ +0.5', e: '+0.5 이상' },
  v: { a: '10억 미만', b: '10–50억', c: '50–200억', d: '200–1000억', e: '1000억 이상' },
  vk: { a: '1–2위', b: '3–5위', c: '6위 아래' },
  c: { a: '−5% 아래', b: '−5 ~ 0%', c: '0 ~ +5%', d: '+5 ~ +15%', e: '+15% 이상' },
  q: { a: '0% 아래', b: '0 ~ +1%', c: '+1% 이상' },
  x: { a: '1배 미만', b: '1–2배', c: '2배 이상' },
  mo: { y: '몰린 오름', n: '아님' },
  s: { a: '0 아래', b: '0 ~ 1.5', c: '1.5 이상' },
});
const cut = (v, edges, ids) => { if (!fin(v)) return null; for (let i = 0; i < edges.length; i++) if (v < edges[i]) return ids[i]; return ids[edges.length]; };
const K_SET = new Set(Object.keys(SS_KO.k));

// ── 회의 결과 (순수): 회의 res 의 그 코인 줄 → 결과 id ─────────────────────
export function ssResult(res, m) {
  const rs = [res, ...(res?.others || []), ...(res?.extras || [])].find(r => r?.market === m && r.decision);
  if (!rs) { const b = (res?.board || []).find(x => x?.market === m), need = fin(res?.need) ? res.need : fin(res?.needBase) ? res.needBase : null; return b && fin(b.total) && fin(need) && b.total < need ? 'bar' : 'more'; }
  if (rs.decision === 'BUY') return 'bh';
  const why = String(rs.reason || '');
  if (why === 'insp' || why === 'orc' || (why === 'zen' && rs.zen?.dain)) return 'dain';
  if (why === 'zen') return 'zen';
  if (why === 'risk') return 'risk';
  if (why === 'pskip') return 'bar';
  if (why === 'ace' || why === 'weak' || rs.ace) return 'ace';
  return 'etc';
}
// 🔭 holdBook 줄 k (예전 회의 · 이 칸이 생기기 전) → 결과 id (🗣 토론 관망은 다인·도현을 못 나눔)
export const ssHbR = k => ({ buy: 'bh', ace: 'ace', weak: 'ace', insp: 'dain', orc: 'dain', zen: 'zen', risk: 'risk', bar: 'bar', pskip: 'bar', more: 'more' })[k] || (k ? 'etc' : '?');
// 점수판 합계 (chartfeat cfBase 와 같은 셈 · 무거운 파일을 안 읽으려고 복사 · 테스트가 같은지 봄)
export const ssBase = b => { let t = b?.cbA && fin(b.cbT) ? b.cbT : b?.total; if (fin(b?.suD) && b.suD && fin(t)) t = Math.round((t - b.suD) * 100) / 100; return fin(b?.cfA) && b.cfA && fin(t) ? Math.round((t - b.cfA) * 100) / 100 : t; };

// ── 기록 (순수): 회의 한 번 → 자리 코인마다 한 줄 ────────────────────────
//  seats = 지금 AI 자리 코인 (💪 sgM: 실전이면 alt · 아니면 old) · rs = 1분 혼자 강함 (by[m]: r15 · vx · s) · via = 회의 종류
export function ssMeetRows(res, snap, { rs = null, via = 'meet', now = Date.now() } = {}) {
  const M = snap?.sgM; if (!M || !Array.isArray(M.old) || !Array.isArray(M.alt) || !res) return [];
  const seats = (M.live ? M.alt : M.old).filter(m => typeof m === 'string').slice(0, 8), picks = Array.isArray(snap?.picks) ? snap.picks : [];
  const need = fin(res.need) ? res.need : fin(res.needBase) ? res.needBase : null;
  const val = p => +p?.ticker?.value24hKRW, byVal = picks.filter(p => fin(val(p)) && val(p) > 0).sort((a, b) => val(b) - val(a)).map(p => p.market);
  const rows = [], all = [res, ...(res.others || []), ...(res.extras || [])];
  const kk = String(via || 'meet');
  for (const m of seats) {
    const p = picks.find(x => x?.market === m) || null, b = (res.board || []).find(x => x?.market === m) || null, rr = all.find(x => x?.market === m) || null, x = rs?.by?.[m] || null;
    const gap = b && fin(need) ? ssBase(b) : null;
    const w = p?.focus ? 'fo' : p?.sgInj ? 'ij' : rr?.bigIn ? 'big' : rr?.evIn ? 'ev' : p?.sim?.near ? 'nr' : 'ps';
    const row = { m, at: now, k: K_SET.has(kk) ? kk : 'etc', w, r: ssResult(res, m) };
    if (fin(gap)) row.g = r2(gap - need);
    if (fin(val(p)) && val(p) > 0) { row.v = r1(val(p) / 1e8); const i = byVal.indexOf(m); if (i >= 0) row.vk = i + 1; }
    const c24 = +p?.ticker?.chg24h; if (p?.ticker && fin(c24)) row.c = r2(c24);
    if (fin(+x?.r15)) row.q = r2(+x.r15);
    if (fin(+x?.vx)) row.x = r1(+x.vx);
    const s = fin(+x?.s) ? +x.s : fin(+p?.sgr?.s) ? +p.sgr.s : null; if (fin(s)) row.s = r2(s);
    rows.push(row);
  }
  return rows;
}
export const ssRows = () => { try { const s = load(SS.key, null); return Array.isArray(s?.rows) ? s.rows.filter(r => r && typeof r === 'object' && typeof r.m === 'string' && fin(r.at)) : []; } catch { return []; } };
export function ssPrune(rows, now = Date.now()) { return rows.filter(r => r.at <= now + 60e3 && now - r.at <= SS.keepDays * DAY).sort((a, b) => a.at - b.at).slice(-SS.cap); }
export function ssRecord(res, snap, o = {}) {
  const add = ssMeetRows(res, snap, o); if (!add.length) return 0;
  try { save(SS.key, { v: 1, rows: ssPrune([...ssRows(), ...add], o.now ?? Date.now()) }); } catch { return 0; }
  memo = null; return add.length;
}

// ── 묶기 (순수) ─────────────────────────────────────────────────────
const stat = xs => { const n = xs.length, m = n ? xs.reduce((a, b) => a + b, 0) / n : 0, v = n > 1 ? xs.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1) : 0, t = n > 1 && v > 0 ? m / Math.sqrt(v / n) : 0; return { n, m, v, t, w: n ? Math.round(xs.filter(x => x > 0).length / n * 100) : 0 }; };
export const ssStat = stat;
const nearest = (list, at) => { let best = null; for (const y of list || []) { const d = Math.abs(y.at - at); if (d <= SS.joinMs && (!best || d < best.d)) best = { d, y }; } return best?.y || null; };
// 줄 하나 → { 칸: 버킷 } (모르는 칸은 없음)
export function ssKeys(r, rec, hb) {
  const o = {};
  o.r = r.b ? 'buy' : rec?.r ? (rec.r === 'bh' ? 'bh' : rec.r) : hb ? ssHbR(hb.k) : '?';
  o.o = r.o && SS_KO.o[r.o] ? r.o : '-';
  o.h = String(Math.floor(kstH(r.at) / 3) * 3);
  o.sp = fin(+r.sp) ? cut(+r.sp, [1, 2], ['a', 'b', 'c']) : 'z';
  o.hs = cut(fin(+r.hs) ? +r.hs : 0, [0.05, 0.15], ['a', 'b', 'c']);
  if (rec) {
    if (rec.k) o.k = K_SET.has(rec.k) ? rec.k : 'etc';
    if (rec.w && SS_KO.w[rec.w]) o.w = rec.w;
    if (fin(rec.g)) o.g = cut(rec.g, [-1, -0.5, 0, 0.5], ['a', 'b', 'c', 'd', 'e']);
    if (fin(rec.v)) o.v = cut(rec.v, [10, 50, 200, 1000], ['a', 'b', 'c', 'd', 'e']);
    if (fin(rec.vk)) o.vk = cut(rec.vk, [3, 6], ['a', 'b', 'c']);
    if (fin(rec.c)) o.c = cut(rec.c, [-5, 0, 5, 15], ['a', 'b', 'c', 'd', 'e']);
    if (fin(rec.q)) o.q = cut(rec.q, [0, 1], ['a', 'b', 'c']);
    if (fin(rec.x)) o.x = cut(rec.x, [1, 2], ['a', 'b', 'c']);
    if (fin(rec.q) && fin(rec.x)) o.mo = rec.q > 1 && rec.x > 2 ? 'y' : 'n';
    if (fin(rec.s)) o.s = cut(rec.s, [0, 1.5], ['a', 'b', 'c']);
  }
  return o;
}
// 보기: { n, m, m30, t, w, rec: 새 칸을 아는 줄 수, d: [[칸, [[버킷, n, 평균%, t, 이긴%] …]] …], bh: [산 n, 평균, 안 산 n, 평균, 차이 t, 실제 거래 n, 평균] }
export function ssView({ sg = [], hb = [], ss = [], now = Date.now() } = {}) {
  const c = sg.filter(r => r && r.k === 'c' && typeof r.m === 'string' && fin(r.at) && fin(r.g?.[1]) && r.at <= now && now - r.at <= SS.days * DAY).sort((a, b) => a.at - b.at);
  const last = {}, rows = [];
  for (const r of c) { if (fin(last[r.m]) && r.at - last[r.m] < SS.dedupMin * 60e3) continue; last[r.m] = r.at; rows.push(r); } // 같은 코인 60분 안 → 앞 줄만
  const hbBy = {}, ssBy = {};
  for (const y of hb) if (y && typeof y.m === 'string' && fin(y.at)) (hbBy[y.m] ||= []).push(y);
  for (const y of ss) if (y && typeof y.m === 'string' && fin(y.at)) (ssBy[y.m] ||= []).push(y);
  const acc = {}; let rec = 0;
  const g1 = [], g0 = [], bB = [], bH = [], bx = [];
  for (const r of rows) {
    const R = nearest(ssBy[r.m], r.at), H = nearest(hbBy[r.m], r.at), K = ssKeys(r, R, H), v = +r.g[1];
    if (R) rec++;
    g1.push(v); if (fin(r.g?.[0])) g0.push(+r.g[0]);
    if (r.b) { bB.push(v); if (fin(+r.x)) bx.push(+r.x); } else bH.push(v);
    for (const [d, b] of Object.entries(K)) ((acc[d] ||= {})[b] ||= []).push(v);
  }
  const S = stat(g1), d = [];
  for (const dim of SS_ORDER) {
    const A = acc[dim]; if (!A) continue;
    const bs = Object.entries(A).map(([b, xs]) => { const s = stat(xs); return [b, s.n, r3(s.m), r1(s.t), s.w]; }).sort((p, q) => q[1] - p[1]);
    d.push([dim, bs]);
  }
  const sb = stat(bB), sh = stat(bH), dt = sb.n > 1 && sh.n > 1 ? (sb.m - sh.m) / Math.sqrt(sb.v / sb.n + sh.v / sh.n || Infinity) : 0, sx = stat(bx);
  return { at: now, n: S.n, m: r3(S.m), m30: g0.length ? r3(stat(g0).m) : null, t: r1(S.t), w: S.w, rec, d, bh: [sb.n, r3(sb.m), sh.n, r3(sh.m), r1(fin(dt) ? dt : 0), sx.n, r3(sx.m)] };
}
// 가장 새는 곳 (순수 · 서버·폰 같은 셈): t ≤ −2 · n 5↑ · 새는 양(−평균 × n) 큰 순
export function ssLeaks(v, k = SS.top) {
  const out = [];
  for (const [dim, bs] of v?.d || []) for (const [b, n, m, t] of bs) if (n >= SS.minN && fin(t) && t <= SS.leakT && m < 0) out.push({ dim, b, n, m, t, loss: -m * n });
  return out.sort((p, q) => q.loss - p.loss || p.t - q.t).slice(0, k);
}

// ── 5분 기억 (서버 stSlice · 폰 혼자 모드 렌더) ───────────────────────────
let memo = null;
export const ssReset = () => { memo = null; };
const sgLoad = () => { try { const s = load('sgBook', null); return Array.isArray(s?.rows) ? s.rows : []; } catch { return []; } };
const hbLoad = () => { try { const s = load('holdBook', null); return Array.isArray(s?.rows) ? s.rows : []; } catch { return []; } };
// 🪑 v228.x 보통 자리 바꾸기 카드 줄 (seatq.js 가 붙임 · 같은 기록으로 같이 셈 · 순환 import 없게 고리로)
let sqHook = null;
export const ssSqHook = f => { sqHook = typeof f === 'function' ? f : null; memo = null; };
export function ssViewC(now = Date.now(), o = {}) {
  if (memo && now - memo.at < SS.memoMs && now >= memo.at) return memo.v;
  const sg = o.sg || sgLoad(), ss = o.ss || ssRows();
  const v = ssView({ sg, hb: o.hb || hbLoad(), ss, now });
  if (sqHook) { try { const q = sqHook(now, sg, ss); if (Array.isArray(q)) v.sq = q; } catch { /* 카드 줄만 */ } }
  memo = { at: now, v }; return v;
}

// ── 서버 → 폰 (≤1.5KB): 버킷 [id, n, 평균 × 100 (0.01% 단위 정수), t × 10 정수, 이긴%] · 넘치면 n 작은 버킷부터 (새는 곳은 안 버림)
const B = o => new TextEncoder().encode(JSON.stringify(o)).length;
export function ssSlim(v, max = SS.max) {
  if (!v || !Array.isArray(v.d)) return null;
  const pm = x => (fin(x) ? Math.round(x * 100) : null), pt = x => (fin(x) ? Math.round(x * 10) : null);
  const o = { n: v.n, m: pm(v.m), m3: pm(v.m30), t: pt(v.t), w: v.w, rc: v.rec, d: v.d.map(([dim, bs]) => [dim, ...bs.flatMap(([b, n, m, t, w]) => [b, n, pm(m), pt(t), w])]), bh: [v.bh[0], pm(v.bh[1]), v.bh[2], pm(v.bh[3]), pt(v.bh[4]), v.bh[5], pm(v.bh[6])], ...(Array.isArray(v.sq) ? { sq: [v.sq[0], v.sq[1], v.sq[2], pm(v.sq[3]), v.sq[4], pm(v.sq[5])] } : {}) };
  while (B(o) > max) {
    let wi = -1, wj = -1, wn = Infinity;
    o.d.forEach((a, i) => { for (let j = 1; j < a.length; j += 5) { const leak = a[j + 3] != null && a[j + 3] <= SS.leakT * 10 && a[j + 1] >= SS.minN; if (!leak && a[j + 1] < wn) { wn = a[j + 1]; wi = i; wj = j; } } });
    if (wi < 0) break;
    o.d[wi].splice(wj, 5); if (o.d[wi].length === 1) o.d.splice(wi, 1);
  }
  return o;
}
export function ssIn(x) {
  if (!x || typeof x !== 'object' || !Array.isArray(x.d)) return null;
  const nm = v => (v == null || v === '' || !fin(+v) ? null : +v), n0 = v => Math.max(0, Math.round(nm(v) || 0)), pc = v => (nm(v) == null ? null : nm(v) / 100), tt = v => (nm(v) == null ? null : nm(v) / 10);
  const d = [];
  for (const a of x.d.slice(0, SS_ORDER.length)) {
    if (!Array.isArray(a) || !SS_DIM[a[0]] || d.some(z => z[0] === a[0])) continue;
    const bs = [];
    for (let j = 1; j + 4 < a.length + 0 && bs.length < 10; j += 5) { const id = String(a[j]); if (!SS_KO[a[0]][id]) continue; bs.push([id, n0(a[j + 1]), pc(a[j + 2]), tt(a[j + 3]), Math.min(100, n0(a[j + 4]))]); }
    if (bs.length) d.push([a[0], bs]);
  }
  const h = Array.isArray(x.bh) ? x.bh : [], q = Array.isArray(x.sq) ? x.sq : null;
  return { ...(q ? { sq: [Math.min(2, n0(q[0])), n0(q[1]), n0(q[2]), pc(q[3]), n0(q[4]), pc(q[5])] } : {}), n: n0(x.n), m: pc(x.m), m30: pc(x.m3), t: tt(x.t), w: Math.min(100, n0(x.w)), rec: n0(x.rc), d, bh: [n0(h[0]), pc(h[1]), n0(h[2]), pc(h[3]), tt(h[4]) ?? 0, n0(h[5]), pc(h[6])] };
}
let slimM = null;
export const ssSumC = (eng, now = Date.now()) => { const v = ssViewC(now); if (slimM?.v !== v) slimM = { v, s: ssSlim(v) }; return slimM.s; };

// ── 화면 ────────────────────────────────────────────────────────────
const pcs = x => (x == null || !fin(x) ? '—' : `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x).toFixed(2)}%`);
const ts = x => (x == null || !fin(x) ? '—' : `${x < 0 ? '−' : ''}${Math.abs(x).toFixed(1)}`);
const col = v => (v > 0 ? '#1f7a3a' : v < 0 ? '#b3261e' : 'inherit');
// 🪑 v228.x [단계 0 실전·1 자동 끔·2 ⚙ 끔, 오늘, 바꾼 n, 바꾼 평균%, 보통 n, 보통 평균%] → 한 줄
export const ssSqLine = a => { const [ph, t, n, m, bn, bm] = a; return `🪑 자리 바꿈 오늘 ${t} · 바꾼 자리 성적 ${n ? `${n}건 ${pcs(m)}` : '—'} vs 보통 ${bn ? `${bn}건 ${pcs(bm)}` : '—'}${ph === 1 ? ' · ↩ 3일 끔' : ph === 2 ? ' · ⚙ 끔' : ''}`; };
export const ssName = (dim, b) => `${SS_DIM[dim]?.ko || dim} ${SS_KO[dim]?.[b] || b}`;
export function ssCardHtml(v0, esc = s => String(s)) {
  const v = v0 && Array.isArray(v0.d) && Array.isArray(v0.bh) ? v0 : null;
  if (!v) return '<p class="empty">아직 셈이 없어요 (서버 값을 기다리는 중일 수 있어요)</p>';
  const sqP = Array.isArray(v.sq) ? `<p class="note">${esc(ssSqLine(v.sq))}</p>` : ''; // 🪑 v228.x
  if (!v.n) return `${sqP}<p class="empty">7일 안 채점된 AI 자리 코인이 아직 없어요 (회의 뒤 65분이 지나면 채점돼요).</p>`;
  const L = ssLeaks(v), out = [];
  if (sqP) out.push(sqP);
  out.push(`<p class="note"><b>${L.length ? `가장 새는 곳: ${L.map(x => `${esc(ssName(x.dim, x.b))} (${x.n}건 ${pcs(x.m)} · t ${ts(x.t)})`).join(' · ')}` : '가장 새는 곳: 아직 t −2 아래 칸 없음'}</b></p>`);
  out.push(`<p class="note">AI 자리 코인 ${v.n}건 · 60분 뒤 <span style="color:${col(v.m)}">${pcs(v.m)}</span> (t ${ts(v.t)} · 이긴 ${v.w}%)${v.m30 != null ? ` · 30분 뒤 ${pcs(v.m30)}` : ''}</p>`);
  const [nb, mb, nh, mh, dt, nx, mx] = v.bh;
  const ver = nb < SS.minN || nh < SS.minN ? '아직 모름 (표본 적음)' : dt >= 2 ? '산 자리가 확실히 나음 → 회의가 나쁜 코인을 이미 꽤 피함' : dt <= -2 ? '산 자리가 더 나쁨 → 회의가 못 피함' : '차이 뚜렷하지 않음 → 회의가 나쁜 코인을 잘 못 가림';
  out.push(`<p class="note">🛒 산 자리 ${nb}건 <span style="color:${col(mb)}">${pcs(mb)}</span>${nx ? ` (실제 거래 ${nx}건 ${pcs(mx)})` : ''} vs 안 산 자리 ${nh}건 <span style="color:${col(mh)}">${pcs(mh)}</span> · 차이 t ${ts(dt)} → ${esc(ver)}</p>`);
  const tab = v.d.map(([dim, bs]) => {
    const cov = bs.reduce((a, x) => a + x[1], 0), isNew = SS_DIM[dim]?.n && cov < v.n;
    const body = bs.map(([b, n, m, t, w]) => { const leak = n >= SS.minN && t != null && t <= SS.leakT && m < 0; return `<tr${leak ? ' style="color:#b3261e;font-weight:600"' : ''}><td>${esc(SS_KO[dim]?.[b] || b)}${leak ? ' ⚠ 새는 곳' : ''}${n < SS.minN ? ' <small class="muted">표본 적음</small>' : ''}</td><td>${n}</td><td${leak ? '' : ` style="color:${col(m)}"`}>${pcs(m)}</td><td>${ts(t)}</td><td>${w}%</td></tr>`; }).join('');
    return `<details${bs.some(x => x[1] >= SS.minN && x[3] != null && x[3] <= SS.leakT && x[2] < 0) ? ' open' : ''}><summary>${esc(SS_DIM[dim]?.ko || dim)}${isNew ? ` <small class="muted">기록 시작 (${cov}건)</small>` : ''}</summary><table class="mini" style="font-size:12px"><tr><th>칸</th><th>n</th><th>60분 평균</th><th>t</th><th>이긴</th></tr>${body}</table></details>`;
  }).join('');
  return out.join('') + tab + '<p class="note"><small>7일 · 회의 AI 자리 코인 (💪 기록 c 줄) · 60분 뒤 = 규칙대로 팔았으면 · 왕복 비용 뺌 · 같은 코인 60분 안은 한 번만 · t ≤ −2 (5건↑) 빨강 = 새는 곳 · 5분마다 다시 셈 · 보기만 (매매 안 바뀜)</small></p>';
}

// ── 엔진에 붙이기 (회의 끝 v175Res 고리 · engine.js 안 바꿈) ─────────────────
export function ssInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.ssInst) return;
  P.ssInst = 1;
  const o = P.v175Res;
  P.v175Res = function (...a) {
    const now = Date.now();
    const r = typeof o === 'function' ? o.apply(this, a) : undefined;
    try { ssRecord(a[0], a[1], { rs: this.skFresh?.(now) || null, via: this.via || 'meet', now }); } catch { /* 🔬 기록만 */ }
    return r;
  };
}
