// 🏆 v180 알고리즘 토너먼트 (코드 · AI 0원): 회의 후보를 고르는 방식 여러 개를 같은 점수판 기록으로 날짜마다 앞으로 걸으며 겨룸
//  선수: (0) 지금 기준 (점수 합계 ≥ 기준 · 비교 기준) · (1) 🎯 기대 수익 예측 (evgate.js 모델 · 그대로 다시 씀) ·
//        (2) ⚖ 직원 가중 투표 (Hedge: 그날 전에 결과가 나온 줄로만 직원 무게를 곱셈으로 고침) · (3) 🤝 합의 투표 (consensus.js · k/6 · 합의 기대) ·
//        (4) 🥇 회의마다 상위 2개 (기대 수익 순 · 기대 > 0 만)
//  엿보기 없음: 날짜 d 는 d 시작 1.5시간 전까지 채점된 줄로만 배움 (evgate 와 같음) · 회의 때 남긴 값(ev · cn)이 있으면 그 값 (실전)
//  묶음: 같은 코인 60분 안은 한 번 · 하루 요약 'tnDaily' (날짜 다시 안 읽음 · 한 번에 3일까지 · 폰이 안 멈추게)
//  우승 (📋 v176 전체 기준 · 더 사게 하는 장치 · 칸 4 = 선수 4명): 닫힌 날짜 8일↑ · 묶음 30개↑ · 하루 거래 ≥ 지금 × 1.5 · 승률 ≥ 지금 ·
//        평균 > 0 · 날짜 t ≥ riskCrit(날짜, 자기 기준, 4) (열린 동안은 연 때 K) · 새로 들인 후보만도 평균 > 0 · 승률 ≥ 지금 · 같은 선수로 2번 연속
//  시험 기간: 연 뒤 5일은 들인 후보 크기 ×0.5 (찔끔 바닥도 ×0.5) → 연 뒤 평균 > 0 이면 보통 · 아니면 닫음 · 20일 안 probFail 이면 닫음 · 닫으면 그 뒤 날짜로만 다시
//  실전 길: 🎯 기대 수익 선수가 이기면 v179 관문(evGate)에 맡김 (두 번 안 들임) · 다른 선수가 이기면 회의 ctx.pickGate (evGate 와 같은 모양)
//        관문은 한 번에 하나만: evGate 가 열려 있으면 그것 · 아니면 토너먼트 우승자 · 들인 후보도 토론·다인·승우·리스크 팀 그대로 · ✖ ×1.5 · 대기 작전 없음
//  ⚙ tourney 자동(기본) / 그림자 / 끔
import { refOk, refDay } from './labrf.js'; // 🧮 v228.92 증명 심판 (보류면 닫힌 그대로 · 다음 날 다시)
import { load, save, storeIssue } from './store.js';
import { preds } from './journal.js';
import { tCrit, clusterRows } from './numbers.js';
import { dayT, kstDay, dayAdd, barCrit } from './scorebar.js';
import { teamRow, featOf, trainBefore, evPredict, gateIn, EV, evMode, evState } from './evgate.js'; // 🎯 v179 모델·예측 (따로 만들지 않음)
import { cbTrain } from './cnbase.js'; // 🤝 v228.x 바탕 크기별
import { sbTot } from './scorebonus.js'; // 🚀 v228.219 바탕 점수 구간별
import { CS_STAFF, NS6, c67Pairs, c67Step, c67State, c67Save, c67Text, votesOf, csTrain, csVote, csBoard, hitsOf, costOf, CS, CN_KEY, SPLIT, splitMode, splitStep, splitText } from './consensus.js';
import { riskCrit, heldCrit, famK, probFail, FAM } from './famcrit.js';

const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const rnd = (v, d) => (+(+v).toFixed(d)) || 0;
const r2 = v => (v == null || !fin(v) ? null : rnd(v, 2)), r3 = v => (v == null || !fin(v) ? null : rnd(v, 3));
const dayStart = d => Date.parse(d + 'T00:00:00Z') - 9 * 3600e3;

export const PLAYERS = ['bar', 'ev', 'hedge', 'cons', 'topk'];
export const RIVALS = PLAYERS.slice(1); // 칸 4 (📋 m)
export const P_KO = { bar: '지금 기준 (점수 ≥ 기준)', ev: '🎯 기대 수익 예측', hedge: '⚖ 직원 가중 투표', cons: '🤝 합의 투표', topk: '🥇 회의마다 상위 2개' };
// evTh: 기대 수익 선수 문턱 (고정 · 고르기 없음) · hsTh: 가중 투표 문턱 · eta·share: Hedge 곱셈 세기·고르게 되돌림 · topK · cnK: 합의 투표 최소 산다 수
export const TN = { evTh: EV.thrs[1], hsTh: 0.2, eta: 0.1, share: 0.01, topK: 2, cnK: 3, trainDays: 30, gapH: EV.gapH, minDays: 8, minN: 30, looks: 2, volX: 1.5, p: EV.p, stageDays: 5, stageX: 0.5, keep: 180, waitH: EV.waitH, everyMin: 10, hist: 30, dayCap: 3, rowDays: 62, retrainH: 6, clusterMin: EV.clusterMin, lo: EV.lo, hi: EV.hi };
export const TN_MODES = ['auto', 'shadow', 'off'];
export const tnMode = cfg => (TN_MODES.includes(cfg?.tourney) ? cfg.tourney : 'auto');
export const DAILY_KEY = 'tnDaily', STATE_KEY = 'tnState';
// 자기 기준: 📏 브레이크(barCrit)보다 느슨하지 않게 + 선수 4명 중 고르니 p ÷ 4 · 📋 전체 기준은 riskCrit(날짜, 자기 기준, 4)
const CS_N = () => CS_STAFF.length; // 🔧 v226.15 직원 수 그대로 (v210.2 하준 TAPE 7번째 · 예전엔 6 으로 박혀 Hedge 가 하준 표를 못 봄)
export const tnOwn = B => Math.max(barCrit(B), (B >= 2 ? tCrit(TN.p / RIVALS.length, B - 1) : null) ?? 99);
export const tnCrit = (B, held = undefined) => (held === undefined ? riskCrit(B, tnOwn, RIVALS.length) : heldCrit(B, tnOwn, RIVALS.length, held));

// ── 줄 ───────────────────────────────────────────────────────────────────
// 점수판 TEAM 줄 (AI 직원이 본 줄 · isEvidenceTeam) → { t, d, m, at(회의), x(🎯 숫자), y, pend, pass, lev, v(직원 6명), cn, cnK, cnD } 시각 순
export function tnRows(list = [], lo = -Infinity) {
  const out = [];
  for (const p of list || []) {
    if (!p || p.src !== 'TEAM') continue;
    const t = Date.parse(p.at); if (!fin(t) || t < lo || typeof p.market !== 'string' || !teamRow(p)) continue; // lo: 이보다 오래된 줄은 안 풂 (틱 가볍게)
    out.push({ t, d: kstDay(t), m: p.market, at: String(p.at), x: featOf(p), y: fin(p.xr) ? clamp(p.xr, TN.lo, TN.hi) : null, pend: p.xr === null, pass: fin(p.need) && p.total >= p.need, lev: fin(p.ev) ? p.ev : null, v: votesOf(p), cn: fin(p.cn) ? p.cn : null, cnK: fin(p.cnK) ? p.cnK : null, cnD: fin(p.cnD) ? p.cnD : null, ...(typeof p.so === 'string' ? { so: p.so } : {}), ...(fin(sbTot(p)) ? { sc: sbTot(p) } : {}) }); // 🔓 v228.x so: 자리 출처 (🤝 바탕 출처별)
  }
  return out.sort((a, b) => a.t - b.t || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0));
}
// ⚖ Hedge (순수): 시각 순 줄 [{ y, v }] → 직원 6명 무게 (합 1) · 표(+/−) × (결과 − 그때까지 평균) 만큼 곱셈 · 조금씩 고르게 되돌림 (바뀌는 실력 따라감)
export function hedgeW(rows) {
  const n = CS_N(), w = new Array(n).fill(1 / n); let mu = 0, k = 0;
  for (const r of rows || []) {
    if (!fin(r?.y) || !Array.isArray(r.v)) continue;
    const y = clamp(r.y, TN.lo, TN.hi), g = y - mu;
    let s = 0;
    for (let a = 0; a < n; a++) { const d = r.v[a] > 0 ? 1 : r.v[a] < 0 ? -1 : 0; w[a] *= Math.exp(TN.eta * d * g); s += w[a]; }
    for (let a = 0; a < n; a++) w[a] = (1 - TN.share) * w[a] / s + TN.share / n;
    k++; mu += (y - mu) / k;
  }
  return w.map(x => rnd(x, 4));
}
export const hedgeScore = (w, v) => (Array.isArray(w) && Array.isArray(v) ? rnd(v.reduce((s, x, a) => s + (w[a] || 0) * (x > 0 ? 1 : x < 0 ? -1 : 0), 0), 3) : null);
// 선수마다 고름 (순수): 줄 r (ev · cn · cnK · hs · rk(회의 안 기대 순위) · pass) → true/false · 값이 없으면 지금 기준과 같게
export function picks(r) {
  const ev = fin(r.ev) ? gateIn(r.ev, r.pass, TN.evTh) : r.pass;
  const hedge = fin(r.hs) ? r.hs >= TN.hsTh : r.pass;
  const cons = fin(r.cn) && fin(r.cnK) ? r.cnK >= TN.cnK && r.cn > 0 : r.pass;
  const topk = fin(r.ev) ? r.ev > 0 && fin(r.rk) && r.rk < TN.topK : r.pass;
  return { bar: !!r.pass, ev, hedge, cons, topk };
}
// 회의마다 기대 순위 (같은 at · 기대 > 0 · 높은 순)
function rankIn(rows) {
  const g = new Map();
  for (const r of rows) { if (!fin(r.ev) || r.ev <= 0) continue; const a = g.get(r.at) || []; a.push(r); g.set(r.at, a); }
  for (const a of g.values()) a.sort((x, y) => y.ev - x.ev || (x.m < y.m ? -1 : 1)).forEach((r, i) => { r.rk = i; });
}

// ── 하루 요약 (순수) ──────────────────────────────────────────────────────
const add4 = (c, y) => { c[0]++; c[1] = rnd(c[1] + y, 4); c[2] = rnd(c[2] + y * y, 4); if (y > 0) c[3]++; };
// 그날 줄 (ev · cn · hs 채운 것) → { p: { 선수: [n, Σ, Σ², 이김] }, a: { 선수: 새로 들인 것만 (기준 아래) }, sp: 🤝 갈림 높음/나머지 (기준 넘은 것), lv, wf }
export function summarizeDay(rows) {
  rankIn(rows || []); // 🔧 순위는 그 회의 줄 전부로 (실전 pickBoard 와 같게 · 결과가 아직 없는 줄도 자리를 차지)
  const R = (rows || []).filter(r => fin(r.y)); if (!R.length) return null;
  const pk = R.map(r => [r, picks(r)]);
  const cl = sel => { const c = [0, 0, 0, 0]; for (const r of clusterRows(pk.filter(sel).map(x => x[0]), TN.clusterMin)) add4(c, r.y); return c; };
  const p = {}, a = {};
  for (const P of PLAYERS) { p[P] = cl(([, s]) => s[P]); if (P !== 'bar') a[P] = cl(([r, s]) => s[P] && !r.pass); }
  const sp = { hi: cl(([r]) => r.pass && fin(r.cnD) && r.cnD >= SPLIT.th), lo: cl(([r]) => r.pass && !(fin(r.cnD) && r.cnD >= SPLIT.th)) };
  return { p, a, sp, lv: R.filter(r => r.live).length, wf: R.filter(r => !r.live).length };
}
// 날짜 하나 앞으로 걷기 (순수): list(직원 줄 적중률용) 없으면 적중률 안 씀
export function tnDay(rows, d, { list = null, cost = 0.18 } = {}) {
  const day = rows.filter(r => r.d === d); if (!day.some(r => fin(r.y))) return null;
  const cut = dayStart(d) - TN.gapH * 3600e3, from = dayStart(d) - TN.trainDays * 86400e3;
  const prior = rows.filter(r => r.t < cut && r.t >= from && fin(r.y));
  let em, cm; // 그날 쓰는 모델은 필요할 때 한 번만 배움
  const hw = hedgeW(prior);
  const out = day.map(r => {
    let ev = r.lev, live = fin(r.lev) || fin(r.cn);
    if (!fin(ev)) { if (em === undefined) em = trainBefore(rows, d); ev = em ? evPredict(em, r.x) : null; }
    let cn = r.cn, cnK = r.cnK, cnD = r.cnD;
    if (!fin(cn) || !fin(cnK) || !fin(cnD)) { if (cm === undefined) cm = csTrain(prior, list ? hitsOf(list, cut) : null); const c = csVote(cm, r.v, cost); cn = c?.ev ?? null; cnK = c?.k ?? null; cnD = c?.d ?? null; }
    return { ...r, ev, cn, cnK, cnD, hs: hedgeScore(hw, r.v), live };
  });
  return summarizeDay(out);
}
const goodRec = x => x && typeof x.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.d) && x.r && typeof x.r === 'object' && x.r.p;
// 닫힌 날 채우기 (순수 · evgate rollEv 와 같은 방식): 처음엔 기록의 가장 오래된 날 건너뜀 (보관 정리로 잘렸을 수 있음)
export function rollTn(list, days = [], last = null, now = Date.now(), { skipFirst = true, maxDays = Infinity, cost = 0.18, rows = null } = {}) {
  const R = rows || tnRows(list), today = kstDay(now), ks = [...new Set(R.map(r => r.d))].sort();
  const out = (days || []).filter(goodRec).sort((a, b) => (a.d < b.d ? -1 : 1)).filter((x, i, a) => !i || a[i - 1].d !== x.d);
  let L = typeof last === 'string' ? last : null, stop = null;
  if (!L) {
    if (!ks.length) return { days: out, last: null, added: [], stop: null };
    L = skipFirst ? (ks[0] < today ? ks[0] : dayAdd(today, -1)) : dayAdd(ks[0], -1);
    if (out.length && out.at(-1).d > L) L = out.at(-1).d;
  }
  const added = []; let capped = false;
  for (const d of ks) {
    if (d <= L || d >= today) continue;
    if (added.length >= maxDays) { capped = true; break; }
    const end = dayStart(d) + 86400e3;
    if (now < end || (R.some(r => r.d === d && r.pend) && now < end + TN.waitH * 3600e3)) { stop = d; break; }
    const r = tnDay(R, d, { list, cost });
    if (r) { out.push({ d, r }); added.push(d); }
    L = d;
  }
  if (!stop && !capped) { const y = dayAdd(today, -1); if (y > L) L = y; }
  return { days: out.slice(-TN.keep), last: L, added, stop, capped };
}
export const tnWalk = (list, now = Date.now(), o = {}) => rollTn(list, [], null, now, { skipFirst: false, ...o }).days;

// ── 표 · 증명 (순수) ──────────────────────────────────────────────────────
const pool = (recs, pick) => {
  let n = 0, s = 0, w = 0; const ds = [];
  for (const x of recs) { const c = pick(x.r); if (!Array.isArray(c) || !(c[0] > 0)) continue; n += c[0]; s += c[1]; w += c[3] || 0; ds.push(c[1] / c[0]); }
  const T = dayT(ds);
  return { n, B: T.B, mean: r3(T.m), t: r2(T.t), win: n ? rnd(w / n * 100, 1) : null, sum: rnd(s, 3) };
};
export function tnTable(recs, from = null) {
  const R = (recs || []).filter(x => goodRec(x) && (!from || x.d > from)), D = R.length;
  const per = P => ({ ...P, perDay: D ? rnd(P.n / D, 2) : null });
  return { D, rows: Object.fromEntries(PLAYERS.map(P => [P, { ...per(pool(R, r => r.p?.[P])), ...(P !== 'bar' ? { add: per(pool(R, r => r.a?.[P])) } : {}) }])) };
}
// 선수 하나 증명 (순수)
export function tnProof(recs, P, from = null, held = undefined) {
  const T = tnTable(recs, from), G = T.rows[P] || { n: 0, B: 0 }, Bb = T.rows.bar, crit = r2(tnCrit(G.B, held));
  const vol = Bb.n > 0 ? G.n >= TN.volX * Bb.n : G.n >= TN.minN, win = G.win != null && (Bb.win == null || G.win >= Bb.win);
  const enough = T.D >= TN.minDays && G.n >= TN.minN, Ad = G.add || { n: 0 };
  const addOk = Ad.n > 0 && Ad.mean != null && Ad.mean > 0 && Ad.win != null && (Bb.win == null || Ad.win >= Bb.win);
  return { P, D: T.D, n: G.n, B: G.B, mean: G.mean, t: G.t, win: G.win, winB: Bb.win, perDay: G.perDay, perDayB: Bb.perDay, nB: Bb.n, sum: G.sum, crit, vol, winOk: win, enough, addN: Ad.n, addM: Ad.mean ?? null, addOk, ok: enough && G.mean > 0 && G.t != null && G.t >= crit && win && vol && addOk };
}
// 우승자 고르기 (순수): 증명된 선수 중 합(평균 × 묶음)이 가장 큰 것 · 없으면 null
export function tnBest(recs, from = null, held = undefined) {
  const ps = RIVALS.map(P => tnProof(recs, P, from, held)), ok = ps.filter(x => x.ok);
  return { best: ok.length ? ok.reduce((a, x) => (x.sum > a.sum ? x : a)) : null, all: ps };
}
// 하루 한 번 (순수 · evgate evStep 과 같은 모양): 같은 선수로 새 날짜 2번 연속 → 열림 · cut 뒤 날짜로만 다시 증명
export function tnStep(s0, recs, now = Date.now(), mode = 'auto') {
  const s = { open: false, full: false, up: 0, seen: null, ...(s0 && typeof s0 === 'object' ? s0 : {}) }, ld = recs?.length ? recs.at(-1).d : null;
  if (!ld || (s.seen && ld <= s.seen)) return { s, change: null };
  s.seen = ld;
  tnSync(s, mode, ld);
  let change = null;
  if (!s.open) {
    const { best } = tnBest(recs, s.cut || null);
    const prev = s.look?.w ?? null, w = best?.P ?? null;
    s.look = { day: kstDay(now), w, D: best?.D ?? tnTable(recs, s.cut || null).D, n: best?.n, B: best?.B, m: best?.mean, t: best?.t, crit: best?.crit, win: best?.win, winB: best?.winB, perDay: best?.perDay, perDayB: best?.perDayB, ok: !!best };
    if (!best || prev !== w) s.up = 0;
    s.up = best ? Math.min(TN.looks, (s.up || 0) + 1) : 0;
    if (s.up >= TN.looks && refOk('tourney', refDay(best), { ko: '🏆 토너먼트', now })) change = { kind: 'open', w, D: best.D, n: best.n, m: best.mean, t: best.t, crit: best.crit, win: best.win, winB: best.winB, perDay: best.perDay, perDayB: best.perDayB };
  } else {
    const T = tnProof(recs, s.w, s.cut || null, s.k ?? null), A = tnProof(recs, s.w, s.from, s.k ?? null);
    const W = tnProof((recs || []).filter(x => goodRec(x) && (!s.from || x.d > s.from)).sort((a, b) => (a.d < b.d ? -1 : 1)).slice(0, FAM.probMax), s.w, null, s.k ?? null);
    s.look = { day: kstDay(now), w: s.w, D: T.D, n: T.n, B: T.B, m: T.mean, t: T.t, crit: T.crit, win: T.win, winB: T.winB, perDay: T.perDay, perDayB: T.perDayB, ok: T.ok, aB: A.D, aM: A.mean, pB: W.D, pM: W.mean };
    if (!T.ok) change = { kind: 'close', why: 'proof', w: s.w, D: T.D, m: T.mean, t: T.t, crit: T.crit, win: T.win, winB: T.winB };
    else if (s.blk) { /* 🎯 관문이 열려 막힌 동안: 시험 기간을 세지 않음 (실제로 들인 적 없음) */ }
    else if (!s.full && A.D >= TN.stageDays) change = A.mean != null && A.mean > 0 ? { kind: 'full', w: s.w, D: A.D, m: A.mean } : { kind: 'close', why: 'probation', w: s.w, D: A.D, m: A.mean };
    else if (s.full && probFail(W.D, W.mean)) change = { kind: 'close', why: 'probation', w: s.w, D: W.D, m: W.mean };
  }
  if (change?.kind === 'open') Object.assign(s, { open: true, full: false, up: 0, from: ld, w: change.w, at: now, mode, k: famK() });
  else if (change?.kind === 'close') Object.assign(s, { open: false, full: false, up: 0, from: ld, cut: ld, at: now, k: null, w: null });
  else if (change?.kind === 'full') s.full = true;
  return { s, change };
}
// ⚙ 그림자에서 열린 것을 자동으로 바꾸면 그날부터 시험 기간 (×0.5 · 5일 다시)
export function tnSync(s, mode, ld) {
  if (!s?.open) return false;
  if (mode === 'auto' && s.mode !== 'auto') { Object.assign(s, { mode: 'auto', full: false, ...(ld ? { from: ld } : {}) }); return true; }
  if (mode !== 'auto' && s.mode !== mode) { s.mode = mode; return true; }
  return false;
}
export const tnSizeOf = s => (s?.open && (!s.full || s.blk) ? TN.stageX : 1);
// 🔧 v180 검사: 🎯 관문이 열려 있으면 토너먼트 우승자는 아무것도 못 들임 → 그림자처럼 (막힘 표시) · 풀리면 그날부터 시험 기간(×0.5 · 5일)과 20일 시험을 다시
export function tnBlock(g, evOn, last) {
  if (!g?.open) { if (g?.blk) { delete g.blk; return true; } return false; }
  if (evOn) { if (!g.blk) { g.blk = 1; return true; } return false; }
  if (g.blk) { delete g.blk; Object.assign(g, { full: false, ...(last ? { from: last } : {}) }); return true; }
  return false;
}
const evLive = cfg => { try { const g = evState().g; return evMode(cfg) === 'auto' && g?.open === true && g.mode === 'auto'; } catch { return false; } };
const liveOpen = (mode, g) => mode === 'auto' && g?.open === true && g.mode === 'auto';

// ── 저장 · 틱 ────────────────────────────────────────────────────────────
export const tnDaily = () => { try { const a = load(DAILY_KEY, []); return Array.isArray(a) ? a.filter(goodRec) : []; } catch { return []; } };
export const tnState = () => { try { const s = load(STATE_KEY, null); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
// 엔진 틱 (10분마다): 🤝 합의 모델·⚖ 무게 6시간마다 · 하루 한 번 날짜 닫기(3일씩) + 증명 → { trained, added, changes } | null
export function tnTick(cfg, now = Date.now(), { list = null } = {}) {
  const mode = tnMode(cfg), sm = splitMode(cfg), st = tnState(), today = kstDay(now);
  if (!list && (storeIssue.bad?.preds || storeIssue.bigHold)) return null; // 🛡 점수판 기록이 깨진 동안은 안 배우고 날짜도 안 닫음
  let changed = false, trained = false, rows = null;
  // 💽 v180 큰 저장소로 예측 기록이 약 두 달까지 늘어남 → 필요한 날짜만 풂 (마지막 닫은 날 − 배움 30일 · 길어도 62일 · 합의 배움 30일은 이 안)
  const lo0 = dayStart(kstDay(now - TN.rowDays * 86400e3)); // 🔧 날짜 시작으로 (반쪽 날을 온전한 날처럼 닫지 않게)
  if (typeof st.last === 'string' && st.last < kstDay(lo0)) st.last = kstDay(lo0); // 🔧 오래 꺼졌다 켜짐: 처음 켤 때처럼 읽은 첫날은 건너뜀
  const lo = Math.max(lo0, typeof st.last === 'string' ? dayStart(st.last) - (TN.trainDays + 2) * 86400e3 : -Infinity);
  const L = () => list || (list = preds()), RW = () => rows || (rows = tnRows(L(), lo));
  const cost = costOf(cfg);
  // 🤝 합의 모델 (회의 한 줄 · 사무실 표지판 · 점수판 cn) · ⚖ 실전 무게: 6시간에 한 번 (⚙ 와 상관없이 · AI 0원)
  const m0 = load(CN_KEY, null);
  const old6 = Array.isArray(st.hw) && st.hw.length !== CS_STAFF.length; // 🔧 v226.15b 6시간 다시 배움이 먼저 7명으로 바꿔도 아래 관문 초기화는 꼭 함
  if (!m0 || !fin(m0.at) || now - m0.at >= TN.retrainH * 3600e3 || now < m0.at || (Array.isArray(m0.e) && m0.e.length !== CS_STAFF.length) || (Array.isArray(m0.e) && !m0.mb) || (Array.isArray(m0.e) && m0.mb && !m0.mb.src) || (Array.isArray(m0.e) && !m0.bd0)) { // 🔓 v228.x 출처별 바탕 없는 모델 → 바로 다시 배움 // 🤝 v228.x 크기별 바탕 없는 예전 모델 → 바로 다시 배움 // 🔧 v210.2 직원 수 바뀌면 바로 다시 배움
    const R = RW().filter(r => fin(r.y) && r.t <= now && r.t >= now - CS.trainDays * 86400e3);
    const H = hitsOf(L(), now), m = csTrain(R, H), m6 = csTrain(R, H, NS6); // 🤝 v212 6명(하준 뺌) 모델도 같이 (7명이 확실히 나쁘면 이걸 씀)
    save(CN_KEY, m ? { ...m, at: now, ...(m6 ? { m6 } : {}), mb: cbTrain(R, { lo: CS.lo, hi: CS.hi }), bd0: 1 } : { at: now, none: true, n: R.length }); // 🤝 v228.x mb: 바탕 크기별 (대형 · 그 외 · 같은 30일 채점 끝난 줄)
    st.hw = hedgeW(R); changed = true; trained = true;
  }
  if (old6 || (Array.isArray(st.hw) && st.hw.length !== CS_STAFF.length)) { // 🔧 v226.15 예전 6명 무게 → 바로 다시 배움 · ⚖ Hedge 가 열림·증명 중이었으면 6명 기록이라 처음부터 (그 뒤 날짜로만)
    if (!Array.isArray(st.hw) || st.hw.length !== CS_STAFF.length) st.hw = hedgeW(RW().filter(r => fin(r.y) && r.t <= now && r.t >= now - CS.trainDays * 86400e3));
    changed = true;
    if (st.g?.w === 'hedge') st.g = { cut: dayAdd(today, -1) };
  }
  // 🤝 v212 7명 · 6명 비교: 하루 한 번 (⚙ 와 상관없이 · AI 0원) · 최근 닫힌 14일 줄로 짝 차이 → 7명이 확실히 나쁘면 6명 (저장)
  let c67 = null;
  try {
    const cs = c67State();
    if (cs.chk !== today) {
      const days = []; for (let i = C67D; i >= 1; i--) days.push(dayAdd(today, -i));
      const { s, change } = c67Step(cs, c67Pairs(RW(), days, { list: L(), cost }), now);
      s.chk = today; c67Save(s); if (change) c67 = { ...change, text: c67Text(change) };
      if (change) { try { const cb = load('cnbState', null); if (cb && typeof cb === 'object' && !Array.isArray(cb)) { cb.g = { cut: dayAdd(today, -1) }; save('cnbState', cb); } } catch { /* 다음 날 다시 */ } } // 🔧 v212 검사: 합의 모양이 바뀌면 🤝 합의 가점 증명을 처음부터 (그 뒤 날짜로만)
    }
  } catch { /* 비교 실패: 그대로 */ }
  const keepCut = x => (x?.cut ? { cut: x.cut } : {}); // 🔧 v183: 끔에도 cut 유지 (닫은 뒤 옛 날짜 증명으로 바로 다시 열리는 고리 방지 · 🤝 합의 가점과 같게)
  if (mode === 'off' && sm === 'off') { if (st.g?.open || st.g?.up || st.sp?.on) { st.g = keepCut(st.g); st.sp = keepCut(st.sp); changed = true; } if (changed) save(STATE_KEY, st); return { trained, added: [], changes: [], ...(c67 ? { c67 } : {}) }; }
  if (mode === 'off' && (st.g?.open || st.g?.up)) { st.g = keepCut(st.g); changed = true; } // ⚙ 끔 → 열림·증명 지움 (다시 켜면 새로 2번 · cut 은 남김)
  if (sm === 'off' && (st.sp?.on || st.sp?.up)) { st.sp = keepCut(st.sp); changed = true; }
  if (st.g?.open && tnSync(st.g, mode, st.last || null)) changed = true;
  if (tnBlock(st.g, mode !== 'off' && evLive(cfg), st.last || null)) changed = true;
  let R = null;
  if (st.chk !== today || st.v !== 1) {
    R = rollTn(L(), tnDaily(), st.last, now, { maxDays: TN.dayCap, cost, rows: RW() });
    if (R.added.length) save(DAILY_KEY, R.days);
    st.v = 1; st.last = R.last; changed = true;
  }
  const changes = [];
  if (R && !(R.last == null || R.last < dayAdd(today, -1))) {
    if (mode !== 'off') { const { s, change } = tnStep(st.g, R.days, now, mode); st.g = s; if (change) { changes.push({ ...change, mode }); st.hist = [{ at: now, day: today, ...change, mode }, ...(st.hist || [])].slice(0, TN.hist); } }
    if (sm !== 'off') { const { s, change } = splitStep(st.sp, R.days, now, sm); st.sp = s; if (change) { changes.push({ ...change, mode: sm, split: 1 }); st.hist = [{ at: now, day: today, ...change, mode: sm, split: 1 }, ...(st.hist || [])].slice(0, TN.hist); } }
    st.chk = today;
  }
  if (changed) save(STATE_KEY, st);
  return { trained, added: R?.added || [], changes, ...(c67 ? { c67 } : {}) };
}
const C67D = 14;

// ── 회의 연결 (엔진 → agents ctx.pickGate · evGate 와 같은 모양) ──────────
// board 줄에 ev(🎯 · 그림자여도 있음) · cn·cnK(🤝) 가 붙은 뒤 → { map: 코인 → { act: 'in'|'hold'|null, pick }, w, ko, open, mode, size } | null
//  null: ⚙ 그림자·끔 · 우승자 없음 · 🎯 선수가 우승 (v179 관문에 맡김) · 🎯 관문이 열려 있음 (한 번에 하나) · 필요한 값이 없는 선수
export function pickBoard(cfg, board, { need, evOpen = false, st = tnState() } = {}) {
  const mode = tnMode(cfg), g = st.g || {};
  if (evOpen || g.blk || !liveOpen(mode, g) || !RIVALS.includes(g.w) || g.w === 'ev') return null; // 🔧 v183: 🎯 관문에 막힌 동안(blk)은 아무것도 안 들임 (시험 기간에도 안 셈)
  const B = (board || []).filter(b => b && !b.ai0 && !b.pre && fin(b.total));
  const rows = B.map(b => ({ m: b.market, at: 'live', ev: fin(b.ev) ? b.ev : null, cn: fin(b.cn) ? b.cn : null, cnK: fin(b.cnK) ? b.cnK : null, hs: hedgeScore(st.hw, votesOf(b)), pass: b.total >= need }));
  if (g.w === 'topk' && !rows.some(r => fin(r.ev))) return null; // 🎯 그림자 예측이 없으면 (⚙ 관문 끔 · 모델 없음) 예전 그대로
  if (g.w === 'cons' && !rows.some(r => fin(r.cn))) return null;
  if (g.w === 'hedge' && !Array.isArray(st.hw)) return null;
  rankIn(rows);
  const map = new Map();
  for (const r of rows) { const s = picks(r)[g.w]; map.set(r.m, { pick: s ? 1 : 0, act: s ? (r.pass ? null : 'in') : (r.pass ? 'hold' : null) }); }
  return { map, w: g.w, ko: P_KO[g.w], open: true, mode, size: tnSizeOf(g) };
}

// ── 글 · 카드 ─────────────────────────────────────────────────────────────
const sgn = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(rnd(v, 2))}`);
const pc = v => (v == null || !fin(+v) ? '—' : `${sgn(v)}%`);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function tnText(c) {
  if (c.split) return splitText(c);
  const sh = c.mode && c.mode !== 'auto' ? ' (그림자: 실제론 안 바뀜)' : '', who = P_KO[c.w] || c.w;
  if (c.kind === 'open') return `🏆 토너먼트 우승${sh}: ${who} · ${c.D}일간 하루 ${c.perDay}개 (지금 ${c.perDayB}개) · 승률 ${c.win}% (지금 ${c.winB}%) · 평균 ${pc(c.m)} (t ${sgn(c.t)} ≥ ${c.crit} · ${TN.looks}번 연속).${c.w === 'ev' ? ' 🎯 기대 수익 관문에 맡겨요.' : ` 처음 ${TN.stageDays}일은 들인 후보 크기 ×${TN.stageX}`}`;
  if (c.kind === 'full') return `🏆 토너먼트 시험 기간 끝: 연 뒤 ${c.D}일 평균 ${pc(c.m)} → 들인 후보도 보통 크기`;
  return `🏆 토너먼트 우승 취소${sh}: ${who} ${c.why === 'probation' ? `연 뒤 ${c.D}일 평균 ${pc(c.m)} (+ 가 아님)` : `증명 풀림 (${c.D}일 · 평균 ${pc(c.m)} · t ${sgn(c.t)} / ${c.crit})`} → 예전 기준 점수로 (그 뒤 날짜로만 다시)`;
}
const MODE_KO = { auto: '자동', shadow: '그림자', off: '끔' };
// 한 줄 판정 (쉬운 말)
export function tnVerdict(mode, s, best, T) {
  if (mode === 'off') return '⚙ 끔: 예전 기준 점수만 써요.';
  if (s?.open) return `🏆 우승: ${P_KO[s.w] || s.w}${mode === 'auto' ? (s.w === 'ev' ? ' → 🎯 기대 수익 관문에 맡겨요' : s.full ? ' → 회의 후보를 이 방식으로 골라요' : ` → 시험 기간 (들인 후보 크기 ×${TN.stageX})`) : ' (그림자: 실제론 안 바뀜)'}.`;
  if (!T.D) return '아직 닫힌 날짜가 없어요. 폰에 기록이 쌓이면 날마다 채점해요 (빨라도 약 10일).';
  if (best) return `앞선 방식: ${P_KO[best.P]} (하루 ${best.perDay}개 vs ${best.perDayB}개 · 승률 ${best.win}% vs ${best.winB}%). 같은 선수로 ${TN.looks}번 연속이면 우승 (지금 ${s?.up || 0}/${TN.looks}).`;
  return `아직 우승자 없음 (${T.D}일 · 날짜 ${TN.minDays}일↑ · 거래 ×${TN.volX} · 승률 유지 · 엄격한 t 가 필요). 지금 방식 그대로 사요.`;
}
export function tnCard(cfg = {}, now = Date.now()) {
  const mode = tnMode(cfg);
  if (mode === 'off') return '<p class="empty">⚙ 끔: 예전 기준 점수(더하기 점수 ≥ 1·1.5·2점)만 써요. 기록·계산도 안 해요.</p>';
  const st = tnState(), s = st.g || {}, recs = tnDaily(), from = s.cut || null, T = tnTable(recs, from), held = s.open ? (s.k ?? null) : undefined;
  const { best, all } = tnBest(recs, from, held), P = Object.fromEntries(all.map(x => [x.P, x]));
  const prog = x => (x.ok ? '✓ 증명' : `날짜 ${x.D}/${TN.minDays} · 묶음 ${x.n}/${TN.minN} · t ${x.t == null ? '—' : sgn(x.t)}/${x.crit}${x.vol ? '' : ' · 거래 부족'}${x.winOk ? '' : ' · 승률 낮음'}`);
  const tr = (k, R) => `<tr${s.open && s.w === k ? ' class="on"' : ''}><td>${esc(P_KO[k])}</td><td>${R.perDay ?? '—'}</td><td>${R.win != null ? `${R.win}%` : '—'}</td><td class="${R.mean > 0 ? 'up' : R.mean < 0 ? 'down' : ''}">${pc(R.mean)}</td><td>${k === 'bar' ? '기준' : s.open && s.w === k ? '🏆 우승' : esc(prog(P[k]))}</td></tr>`;
  const h = (st.hist || []).find(x => !x.split);
  return `<p><b>${esc(tnVerdict(mode, s, best, T))}</b></p>`
    + `<table class="tbl"><tr><th>선수 (${T.D}일${from ? ` · ${esc(from)} 뒤` : ''})</th><th>하루 거래</th><th>승률</th><th>평균</th><th>증명 상태</th></tr>${PLAYERS.map(k => tr(k, T.rows[k])).join('')}</table>`
    + (h ? `<p class="note">마지막 변경 ${esc(h.day)}: ${esc(tnText(h))}</p>` : '')
    + `<p class="note">${MODE_KO[mode]} · 각 날짜는 그날 전 기록으로만 배운 방식으로 채점해요 (엿보기 없음 · 같은 코인 60분 안은 한 번 · 비용 뺀 "규칙대로 팔았으면"). 우승하려면 ${TN.minDays}일↑ · 묶음 ${TN.minN}개↑ · 하루 거래 ×${TN.volX}↑ · 승률 ≥ 지금 · 평균 + · 엄격한 t (📋 전체 기준 · 선수 4명) · 같은 선수 ${TN.looks}번 연속. 우승해도 토론·다인·승우·리스크 팀은 그대로예요. 처음 ${TN.stageDays}일은 크기 ×${TN.stageX}. AI 0원.</p>`;
}
// 📸 한 장 요약 · 📋 줄
export function tnKit(cfg = {}) {
  try {
    const mode = tnMode(cfg); if (mode === 'off') return ['⚙ 끔', '예전 기준 점수'];
    const s = tnState().g || {}, T = tnTable(tnDaily(), s.cut || null);
    return [s.open ? `🏆 ${P_KO[s.w]}${s.blk ? ' · 막힘' : ''}` : `우승자 없음${s.up ? ` · ${s.up}/${TN.looks}` : ''}`, `${T.D}일 채점`];
  } catch { return ['—', '']; }
}

// ── 엔진 메서드 ──────────────────────────────────────────────────────────
export const methods = {
  tnTick(now = Date.now()) {
    if (now - (this.tnPolled || 0) < TN.everyMin * 60e3) return null;
    this.tnPolled = now;
    let r = null;
    try { r = tnTick(this.cfg, now); } catch { return null; }
    for (const c of r?.changes || []) { const t = tnText(c); if (c.mode === 'auto') this.ui.say(c.split ? 'CONS' : 'ZEN', t); else this.log(t, c.split ? 'CONS' : 'ZEN'); }
    if (r?.c67?.text) { try { this.ui.say('CONS', r.c67.text); } catch { /* 말만 */ } } // 🤝 v212 7명 · 6명 되돌림
    return r;
  },
  // 회의 ctx.consensus: board → Map(코인 → 합의) (실패 → null: 예전 그대로)
  cnFor() { return board => { try { return csBoard(board, { cfg: this.cfg }); } catch { return null; } }; },
  // 회의 ctx.pickGate: (board, 분위기, 기준, 기본 기준, evg) → pickBoard | null
  pickGateFor() { return (board, regime, need, needBase, evg) => { try { return pickBoard(this.cfg, board, { need, evOpen: !!evg?.open || evLive(this.cfg) }); } catch { return null; } }; }, // 🔧 v183: 🎯 관문이 실전으로 열려 있으면 (모델이 없어 evg 가 null 이어도) 안 씀
  pickLive() { try { const g = tnState().g; return liveOpen(tnMode(this.cfg), g) && g.w !== 'ev' && !g.blk; } catch { return false; } }, // 🔧 v183 회의 뒤 매수 직전: 🏆 로 들인 후보는 관문이 아직 실전으로 열려 있을 때만
  pickSizeX() { try { const g = tnState().g; return liveOpen(tnMode(this.cfg), g) && g.w !== 'ev' ? tnSizeOf(g) : 1; } catch { return 1; } },
  cnPromptOn() { try { const g = tnState().g; return liveOpen(tnMode(this.cfg), g) && g.w === 'cons' && !g.blk; } catch { return false; } }, // 🤝 합의 한 줄을 도현·승우에게 (증명 뒤 실전만)
  splitOn() { try { return splitMode(this.cfg) === 'auto' && tnState().sp?.on === true; } catch { return false; } },
};
