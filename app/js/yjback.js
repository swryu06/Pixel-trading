// 📚 v228.124 🎯 유진 완전체 학습 ① 과거 공부 (엔진 주인에서만 · 설치 뒤 한 번 14일 + 그 뒤 하루 한 번 지난 하루)
//  · 1분봉을 거꾸로 받아 옴 (빗썸 /v1/candles/minutes/1 · 200개씩 · to 로 이어 받기) → 📐 기술 길과 같은 코인 (거래대금 위 40 + BTC)
//  · 기술 길의 봉 기술 18개를 같은 신호 함수·계획(자동 맞춤)·채점(tkSim · 돌파는 되돌림 확인 자리)·호가 단위 거르기로 다시 돌림
//    지표는 live 와 같게 '그 봉까지 200봉 창' (20봉씩 밀며) · 비용 왕복 0.18% + 손절은 그 코인 실제 밀림
//  · 산 순간 숫자는 yjlSnap 과 같은 함수(ylFeat)로 (봉으로 못 아는 시장 폭·호가 차는 비움) → 과거 노트 (bf · 무게 0.5)
//  · 📊 호가·체결·🔗 업비트 3개 기술과 🎯 데스크 신호는 봉으로 다시 못 만들어 뺌 (기록만)
//  · 요청: 0.6초에 1번 이하 (≤ 2번/초) · 엔진이 바쁘면 쉼 · 하루 5,000번까지 · 커서 저장 (다시 켜면 이어서 · 받던 코인은 처음부터)
//  · 원본 봉은 안 남김 · 노트만 작게 (큰 저장소 있으면 8,000 · 없으면 2,000 · 코인마다 몫만큼 날짜 고르게 솎음 · 넘치면 오래된 것부터 버림)
import { load, save, srvView, roWatch, room } from './store.js';
import { TK, TECH_BY, BAR_IDS, FAM, tkCost, tkPrep, tkBarAll, tkSim, tkTickNo } from './techlanes.js';
import { isBrk, tkRtScan, tkRtPlan, slipLoad, slipOf } from './tkbrk.js';
import { tickReal } from './tickfix.js';
import { deskCols, prepTf } from './desktech.js';
import { normCandles } from './ta.js';
import { isStable } from './market.js';
import { tkLoad, tuneOf, livePlan } from './techrun.js';
import { ylFeat, ylMode, kstDay } from './yjlearn.js';
import { FK, ygRecalc } from './yjgrow.js';
import { cboMode, cboDue, cboBegin, cboTake, cboCoin, cboRound } from './yjcombo.js'; // 🧪 v228.193 1,500가지 시험 (일주일에 한 번 14일치 · 서버만)
import { capOf as lossCapOf } from './setups.js';
import * as J from './journal.js';

export const YB = Object.freeze({
  key: 'yjbSt', logKey: 'yjbLog', days: 14, incPages: 8, page: 200, univ: 40, win: 200, step: 20,
  gapMs: 600, busyMs: 2000, errMs: 30e3, dayReq: 5000, maxErr: 3, keepLs: 2000, keepIdb: 8000, incGapMs: 6 * 3600e3, tryMs: 60e3, holdMs: 15 * 60e3, skipRow: 3,
});
export const ybPages = (mode, days = YB.days) => (mode === 'inc' ? YB.incPages : Math.ceil(days * 1440 / YB.page) + 1);
const fin = Number.isFinite, num = v => typeof v === 'number' && fin(v);
const quiet = () => { try { return srvView() || roWatch(); } catch { return false; } };
const W_CODE = { stop: 's', target: 't', time: 'm', split: 'p', B: 'b' }, W_OF = { s: 'stop', t: 'target', m: 'time', p: 'split', b: 'time' };
export const YB_SKIP = Object.freeze(['🎯 데스크 신호 (호가·체결·실시간 값 필요)', ...['wall', 'flow', 'upb'].map(id => `${TECH_BY[id]?.ko || id} (봉으로 못 만듦)`)]);

// ── 노트 저장 (작게: [분, 코인, 기술, d×1000, 끝, MFE×100, 숫자 FK…])
export const ybPack = n => [Math.round(n.a / 60e3), n.m, n.i, Math.round(n.d * 1e3), W_CODE[n.w] || 'm', num(n.x) ? Math.round(n.x * 100) : null, ...FK.map(k => (num(n.f?.[k]) ? n.f[k] : null))];
export function ybUnpack(a) {
  if (!Array.isArray(a) || !TECH_BY[a[2]] || !fin(+a[0]) || !fin(+a[3])) return null;
  const f = {}; FK.forEach((k, j) => { const v = a[6 + j]; if (num(v)) f[k] = v; });
  return { id: `b:${a[1]}:${a[0]}:${a[2]}`, m: a[1], a: a[0] * 60e3, c: a[0] * 60e3, L: 'tk', G: `tk:${TECH_BY[a[2]].fam}`, i: a[2], d: a[3] / 1e3, w: W_OF[a[4]] || 'time', ...(a[5] != null ? { x: a[5] / 100 } : {}), f, sl: f.sl ?? null, tg: f.tg ?? null, ok: 1, bf: 1 };
}
let BF = null;
export function ybNotes() { if (BF) return BF; let v = null; try { v = load(YB.logKey, null); } catch { v = null; } BF = (Array.isArray(v) ? v : []).map(ybUnpack).filter(Boolean); return BF; }
export const ybReset = () => { BF = null; };
export function ybAdd(notes, keep = room(YB.keepLs, YB.keepIdb)) {
  let raw = null; try { raw = load(YB.logKey, null); } catch { raw = null; }
  const a = Array.isArray(raw) ? raw.filter(x => Array.isArray(x)) : [], seen = new Set(a.map(x => `${x[1]}|${x[0]}|${x[2]}`));
  let k = 0;
  for (const n of notes) { const p = ybPack(n), id = `${p[1]}|${p[0]}|${p[2]}`; if (seen.has(id)) continue; seen.add(id); a.push(p); k++; }
  if (k) {
    a.sort((x, y) => x[0] - y[0]); if (a.length > keep) a.splice(0, a.length - keep);
    if (!quiet()) { try { save(YB.logKey, a); } catch { /* 기록만 */ } }
    BF = null;
  }
  return k;
}
export function ybLoad() {
  let v = null; try { v = load(YB.key, null); } catch { v = null; }
  v = v && typeof v === 'object' ? v : {};
  return { ph: v.ph || '', mode: v.mode || '', list: Array.isArray(v.list) ? v.list : [], i: +v.i || 0, to: v.to || '', pg: +v.pg || 0, fullAt: +v.fullAt || 0, incDay: v.incDay || '', req: v.req && typeof v.req === 'object' ? v.req : { d: '', n: 0 }, done: +v.done || 0, skip: Array.isArray(v.skip) ? v.skip.slice(-YB.univ - 1) : [], err: v.err || '', at0: +v.at0 || 0, said: +v.said || 0 };
}
export const ybSave = s => { if (quiet()) return s; try { save(YB.key, s); } catch { /* 기록만 */ } return s; };

// ── 봉 → 다시 돌리기 (순수 · 창 200봉 · 20봉씩 밀며 · 봉 기술 18개)
const sub = (S, a, b) => ({ n: b - a, u: S.u, t: S.t.subarray(a, b), o: S.o.subarray(a, b), h: S.h.subarray(a, b), l: S.l.subarray(a, b), c: S.c.subarray(a, b), v: S.v.subarray(a, b) });
// 산 순간 숫자 (yjlSnap 과 같은 함수 · 그 봉까지 봉으로 · 시장 폭·호가 차는 모름)
export const ybFeat = (S, j, e, plan, btc, at) => ylFeat(sub(S, Math.max(0, j - 60), j + 1), e, { btc, sl: plan.sl, tg: plan.tg, now: at });
// BTC 5분 (그 분 마감 / 5분 앞 마감)
export const ybBtcOf = btc => (btc && btc.size ? tMin => { const a = btc.get(tMin), b = btc.get(tMin - 5); return a > 0 && b > 0 ? Math.round((a / b - 1) * 1e5) / 1e3 : null; } : () => null);
// o: { m, planOf(id), vOf(id), cost, xs(손절 밀림 %), btcAt(분), now, ids, lab(S, j, e, x, q) 🧪 신호마다 (1,500가지 시험 줄) }
export function* ybReplayGen(bars, o) {
  const S = Array.isArray(bars) ? deskCols(bars, 1, o.now ?? null) : bars, out = [];
  if (!S || S.n < TK.warm + 2) return out;
  const cd = {}, cool = TK.sigCoolMs / 60e3, btcAt = o.btcAt || (() => null), ids = o.ids || BAR_IDS;
  const take = (x, g) => {
    if (cd[x.id] != null && g - cd[x.id] < cool) return; cd[x.id] = g;
    const plan0 = o.planOf(x.id), v = o.vOf?.(x.id) || 'B';
    let j = g, plan = plan0, rt = null;
    if (isBrk(x.id) && x.line > 0) { const q = tkRtScan(S, g, x.line, tickReal(S.c[g], 0)); if (q.k !== 'buy') return; j = q.j; rt = { line: x.line, lo: q.lo }; plan = tkRtPlan(plan0, rt, S.c[j], 0); }
    const e = S.c[j]; if (o.lab && e > 0) { try { o.lab(S, j, e, x.id, rt); } catch { /* 시험 줄만 */ } } if (!(e > 0) || tkTickNo(e, plan, 0)) return; // 호가 단위로 실전이 안 살 자리
    const r = tkSim(S, j + 1, e, plan, v, o.cost); if (!r || !r.fill || !num(r.d)) return;
    const at = (S.t[j] + 1) * 60e3, d = r.why === 'stop' && o.xs > 0 ? Math.round((r.d - o.xs) * 1e3) / 1e3 : r.d;
    out.push({ m: String(o.m).replace(/^KRW-/, ''), a: at, i: x.id, d, w: r.why, x: r.x, f: ybFeat(S, j, e, plan, btcAt(S.t[j]), at) });
  };
  let done = TK.warm - 1;
  for (let end = Math.min(S.n - 1, YB.win - 1); ; end = Math.min(S.n - 1, end + YB.step)) {
    const a = Math.max(0, end - YB.win + 1), Wn = sub(S, a, end + 1), P = tkPrep(Wn, prepTf(Wn, { vw: true }));
    for (let g = Math.max(done + 1, a + TK.warm); g <= end; g++) for (const x of tkBarAll(P, g - a, ids)) take(x, g);
    done = end;
    if (end >= S.n - 1) break;
    yield out.length;
  }
  return out;
}
// 코인마다 몫만큼 날짜 고르게 솎음 (14일 × 40코인이 상한 8,000을 넘으면 '최근 하루'만 남는 일 방지)
export function ybThin(xs, q) { const a = [...xs].sort((x, y) => x.a - y.a); if (!(q > 0) || a.length <= q) return a; const out = []; for (let k = 0; k < q; k++) out.push(a[Math.floor((k + 0.5) * a.length / q)]); return out; }
export const ybQuota = (mode, coins, keep = room(YB.keepLs, YB.keepIdb)) => Math.max(1, Math.ceil(keep / Math.max(1, coins) / (mode === 'inc' ? YB.days : 1)));
export function ybReplay(bars, o) { const it = ybReplayGen(bars, o); let r = it.next(); while (!r.done) r = it.next(); return r.value; }
async function ybReplayAsync(bars, o, sleep) { const it = ybReplayGen(bars, o); let r = it.next(), k = 0; while (!r.done) { if (++k % 10 === 0) await sleep(0); r = it.next(); } return r.value; }

// ── 코인 고르기 (📐 기술 길과 같음: 거래대금 위 40 · 스테이블 뺌) + BTC 먼저 (BTC 5분 숫자용)
export function ybUniverse(eng) {
  const P = (eng?.polls || []).at(-1);
  let U = P?.acc ? Object.entries(P.acc).filter(([m, v]) => /^KRW-/.test(m) && !isStable(m) && v > 0 && P.px?.[m] > 0).sort((a, b) => b[1] - a[1]).slice(0, YB.univ).map(([m]) => m) : [];
  if (!U.length) U = (eng?.__tk?.U || []).slice(0, YB.univ);
  return U.length ? ['KRW-BTC', ...U.filter(m => m !== 'KRW-BTC')] : [];
}
export const ybBusy = eng => !!(eng?.busy || eng?.buyN > 0 || eng?.st?.pending || eng?.__tkBusy || eng?.waitIn);
// 지금 할 일: 'full' (처음 14일) · 'lab' (🧪 1,500가지 시험용 14일 · 일주일에 한 번 · 그날 하루치도 같이) · 'inc' (하루 한 번 지난 하루) · '' (없음)
export function ybDue(st, now = Date.now(), lab = false) {
  if (st.ph === 'run' && st.list.length && st.i < st.list.length) return st.mode || 'full';
  if (!st.fullAt) return 'full';
  if (lab) return 'lab';
  if (st.incDay !== kstDay(now) && now - st.fullAt >= YB.incGapMs) return 'inc';
  return '';
}
const sleep0 = ms => new Promise(r => { const t = setTimeout(r, ms); t?.unref?.(); });
const rtOf = eng => (eng.__yb ||= { run: null, tryAt: 0, bars: [], m: '', btc: new Map(), cs: 0, holdTo: 0 });
// 🧪 1,500가지 시험: 서버 페이지만 (폰 데이터 아낌) · 신호 하나 → 시험 줄 (지금 규칙 = livePlan 과 같은 계획)
const labOn = cfg => { try { return !!globalThis.ptSrv && cboMode(cfg) !== 'off'; } catch { return false; } };
const labDue = (cfg, now) => { try { return cboDue(cfg, now); } catch { return false; } };
function labTake(eng, g, m, o) {
  let rq = 0, cap = 0; try { rq = +J.roundTrip(eng.cfg || {}, m, 0) || 0; } catch { rq = 0; } try { cap = +lossCapOf(eng.cfg) || 0; } catch { cap = 0; }
  return (S, j, e, id, rt) => {
    const at = (S.t[j] + 1) * 60e3, W = sub(S, Math.max(0, j - YB.win + 1), j + 1);
    let cur = null; try { const L = livePlan(eng, g, { B: { [m]: { S: W } } }, { id, m, e, ...(rt ? { rt } : {}) }, { bid: e, tk: 0 }, o.now, o.cost, null); if (!L.no) cur = { plan: L.plan, v: o.vOf(id) }; } catch { cur = null; }
    cboTake(S, j, e, { id, m: String(m).replace(/^KRW-/, ''), a: at, rt, cur, cost: o.cost, xs: o.xs, rq, cap, f: ylFeat(sub(S, Math.max(0, j - 60), j + 1), e, { btc: o.btcAt(S.t[j]), now: at }) });
  };
}
// 한 번 돌기 (끝나거나 · 멈추라 하거나 · 오늘 요청을 다 쓸 때까지) → { req, notes, done }
export async function ybRun(eng, { act = () => true, sleep = sleep0, now = () => Date.now(), log = null } = {}) {
  const R = rtOf(eng), st = ybLoad(), t0 = now(), mode = ybDue(st, t0, labDue(eng.cfg, t0)), say = t => { try { (log || eng.log?.bind(eng))?.(t); } catch { /* 말만 */ } };
  if (!mode || !eng?.api?.candles) return { req: 0, notes: 0, done: false };
  if (st.ph !== 'run' || st.mode !== mode || !st.list.length) {
    const list = ybUniverse(eng); if (!list.length) return { req: 0, notes: 0, done: false };
    Object.assign(st, { ph: 'run', mode, list, i: 0, to: '', pg: 0, at0: t0, skip: [], err: '' }); R.bars = []; R.m = '';
    const need = list.length * ybPages(mode), min = Math.ceil(need * YB.gapMs / 60e3);
    say(`📚 유진 과거 공부 ${mode === 'full' ? `시작: ${YB.days}일` : mode === 'lab' ? `+ 🧪 1,500가지 시험: ${YB.days}일` : '하루치'} · 코인 ${list.length} · 요청 약 ${need.toLocaleString('ko-KR')}번 (약 ${min}분↑ · 엔진이 바쁘면 쉼)`);
    if (mode === 'full' && !st.said) { st.said = 1; say(`📚 과거 공부에서 뺀 것: ${YB_SKIP.join(' · ')}`); }
    ybSave(st);
  }
  const cost = tkCost(eng.cfg), g = (() => { try { return tkLoad(); } catch { return null; } })(), slip = (() => { try { return slipLoad(); } catch { return null; } })();
  const planOf = id => { try { return tuneOf(g, id, cost, now()); } catch { const F = FAM[TECH_BY[id]?.fam] || FAM.dip; return { tg: F.tg, sl: F.sl, mm: F.mm }; } };
  const vOf = id => (g?.st?.[id]?.v === 'A' ? 'A' : 'B');
  let req = 0, notes = 0, err = 0;
  const isLab = labOn(eng.cfg) && st.mode !== 'inc'; if (isLab) cboBegin(st.at0); // 🧪 시험 줄은 기억만 (다시 켜지면 앞 코인은 빠짐 → 70% 못 채우면 내일 다시)
  while (st.i < st.list.length) {
    if (!act() || quiet()) break;
    const day = kstDay(now()); if (st.req.d !== day) st.req = { d: day, n: 0 };
    if (st.req.n >= YB.dayReq) { st.err = `오늘 요청 ${YB.dayReq}번 다 씀 (내일 이어서)`; break; }
    if (ybBusy(eng)) { await sleep(YB.busyMs); continue; }
    const m = st.list[st.i], need = ybPages(st.mode);
    if (R.m !== m) { R.m = m; R.bars = []; st.to = ''; st.pg = 0; } // 다시 켜졌으면 받던 코인은 처음부터
    let nb = null;
    try { nb = normCandles((await eng.api.candles(m, 1, YB.page, st.to)) || []); err = 0; }
    catch (e) { err++; st.err = String(e?.message || e).slice(0, 60); }
    req++; st.req.n++;
    if (nb == null) {
      if (err >= YB.maxErr) {
        // 🔧 검사: 빗썸이 통째로 안 될 때(끊김·429 폭주) 코인을 줄줄이 건너뛰고 '끝'으로 적지 않게 · 3코인 연속이면 15분 쉼 (그 코인부터 다시)
        if (++R.cs >= YB.skipRow) { R.cs = 0; R.m = ''; R.holdTo = now() + YB.holdMs; st.err = `빗썸 응답 없음 · ${YB.holdMs / 60e3}분 뒤 다시 (${st.err})`.slice(0, 80); ybSave(st); break; }
        st.skip = [...st.skip, m].slice(-YB.univ - 1); st.i++; R.m = ''; err = 0;
      }
      ybSave(st); await sleep(YB.errMs); continue;
    }
    const fresh = nb.filter(b => b?.t && (!st.to || b.t < st.to));
    R.cs = 0; R.bars.push(...fresh); st.pg++;
    if (fresh.length) st.to = fresh.reduce((x, b) => (b.t < x ? b.t : x), fresh[0].t);
    if (st.pg >= need || fresh.length < YB.page * 0.5) { // 이 코인 다 받음 → 다시 돌리기 (봉은 안 남김)
      const bars = R.bars; R.bars = []; R.m = '';
      if (m === 'KRW-BTC') { R.btc = new Map(); const S1 = deskCols(bars, 1); for (let k = 0; k < S1.n; k++) R.btc.set(S1.t[k], S1.c[k]); }
      let xs = []; try { xs = await ybReplayAsync(bars, { m, planOf, vOf, cost, xs: slip ? slipOf(slip, m) : 0, btcAt: ybBtcOf(R.btc), now: now(), ...(isLab ? { lab: labTake(eng, g, m, { cost, xs: slip ? slipOf(slip, m) : 0, btcAt: ybBtcOf(R.btc), vOf, now: now() }) } : {}) }, sleep); } catch { xs = []; }
      if (isLab) { try { cboCoin(m); } catch { /* 시험 줄만 */ } }
      if (st.mode === 'lab') { const c0 = now() - YB.incPages * YB.page * 60e3; xs = xs.filter(n => n.a >= c0); } // 노트는 하루치만 (앞 날은 이미 있음)
      notes += ybAdd(ybThin(xs, ybQuota(st.mode === 'lab' ? 'inc' : st.mode, st.list.length))); st.i++; st.to = ''; st.pg = 0;
    }
    ybSave(st);
    await sleep(YB.gapMs);
  }
  const done = st.i >= st.list.length;
  if (!done) ybSave(st); // 멈춘 이유·오늘 요청 수
  if (done) {
    const n = ybNotes().length, tot = st.list.length;
    if (st.mode === 'full' && st.skip.length <= st.list.length / 2) st.fullAt = now(); // 🔧 검사: 반 넘게 못 받았으면 처음 공부를 다시 (다음 날 예산으로)
    Object.assign(st, { ph: 'done', incDay: kstDay(now()), done: (st.done || 0) + 1, list: [], i: 0, to: '', pg: 0 });
    ybSave(st);
    say(`📚 유진 과거 공부 끝: 새 노트 ${notes} · 모두 ${n} (요청 ${req}번)`);
    try { ygRecalc(now()); } catch { /* 다음 거래 때 */ }
    if (isLab) { try { await cboRound(tot, { now: now(), sleep, say: t => { say(t); try { eng.ui?.say?.('DESK', t); } catch { /* 말만 */ } } }); } catch { /* 다음 주 */ } }
  }
  return { req, notes, done };
}
// 엔진 틱마다 (yjlInstall 이 부름 · 기다리지 않음)
export function ybTick(eng, now = Date.now(), { act = () => true, ...o } = {}) {
  if (!eng || quiet() || !act() || ylMode(eng.cfg) === 'off' || !eng.api?.candles) return null;
  const R = rtOf(eng); if (R.run || now - R.tryAt < YB.tryMs || now < R.holdTo) return null;
  R.tryAt = now;
  if (!ybDue(ybLoad(), now, labDue(eng.cfg, now))) return null;
  R.run = ybRun(eng, { act, ...o }).catch(() => null).finally(() => { R.run = null; });
  return R.run;
}
// 카드 숫자: [날 수, 코인 수, 노트 수, 진행 %, 상태 'run'|'done'|'', 오늘 요청]
export function ybSum(now = Date.now()) {
  const st = ybLoad(), N = ybNotes();
  let lo = Infinity, hi = -Infinity; const cs = new Set(); for (const n of N) { if (n.a < lo) lo = n.a; if (n.a > hi) hi = n.a; cs.add(n.m); }
  const days = N.length ? Math.max(1, Math.round((hi - lo) / 864e5)) : 0;
  const pct = st.ph === 'run' && st.list.length ? Math.min(99, Math.floor((st.i + Math.min(1, st.pg / ybPages(st.mode))) / st.list.length * 100)) : st.fullAt ? 100 : 0;
  return [days, cs.size, N.length, pct, st.ph === 'run' ? 'run' : st.fullAt ? 'done' : '', st.req.d === kstDay(now) ? st.req.n : 0];
}
