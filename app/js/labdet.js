// 🧪 v228.83 B1 연구소 직원 자세히 보기 (말풍선·이름표 누르면): 지금 하는 일 + 발견한 것
//  ldOut: 각 직원 저장 값 → 작은 자세히 묶음 (☁️ 서버 → 폰은 max 바이트 안 · 따로 st 프레임) · ldSplit: 시각(ldt)만 따로 · ldIn: 폰이 받은 값 다듬기 · ldHtml: 화면 글
//  보기만 (매매·설정 안 바꿈) · 키·토큰은 안 넣음 (글마다 지움) · 폰 보기는 네트워크 안 씀
import { labKst, LAB_DOT, labStaff, labStatusText } from './lab.js';
import { cwLoad, cwSum, cwTable, cwBad, cwMode, CW } from './labcw.js';
import { mjLoad, mjMode, MJ, MJ_DIAG } from './labmj.js';
import { ehLoad, ehMode, ehTally, ehCost, ehRuleText, EH, EH_WAIT } from './labeh.js';
import { iaLoad, iaMode, iaTable, IA, IA_CAUSE } from './labia.js';
import { hrLoad, hrMode, hrCost, HR } from './labhr.js';
import { tyLoad, tyStage, tyModeOf, TY } from './labty.js';
import { syLoad, syMode, SY } from './labsy.js';
import { rfDet, rfMode, RF } from './labrf.js'; // 🧮 v228.92 규리 증명 심판
import { qaDet, qaKick, qaMode, QA } from './labqa.js'; // 🩺 v228.92 보미 매매 품질
import { scrubKeys, redact } from './redact.js';

export const LD_MAX = 11000; // ☁️ 서버 → 폰 자세히 묶음 최대 바이트 (한글은 글자당 3바이트 · 따로 보내도 스트림 한 줄 16KB 한도 안)
const fin = Number.isFinite;
const r2 = x => (fin(+x) ? +(+x).toFixed(2) : 0), r3 = x => (fin(+x) ? +(+x).toFixed(3) : 0);
const tm = x => (fin(+x) && +x > 0 ? Math.round(+x) : 0);
const S = (x, n) => String(x ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, n);

// 다음 한국 시각 hh:mm (hm 분) · dow 를 주면 그 요일
export function labNext(now, hm, dow = null) {
  const day = 864e5, base = now - ((now + 9 * 3600e3) % day + day) % day;
  let t = base + hm * 60e3;
  for (let i = 0; i < 8; i++, t += day) if (t > now && (dow == null || labKst(t).dow === dow)) return t;
  return t;
}

// ── 묶음 만들기 (서버 · 서버 없는 폰)
const cwRow = r => [S(r.name, 24), Math.round(+r.n || 0), Math.round(+r.net || 0), r2(r.mean), r2(r.t), r.bad ? 1 : 0];
const hiLo = rows => ({ hi: rows.filter(r => r.n > 0 && r.net > 0).sort((a, b) => b.net - a.net).slice(0, 3).map(cwRow), lo: rows.filter(r => r.net < 0).sort((a, b) => a.net - b.net).slice(0, 3).map(cwRow) });
function acctOf(cfg, trades, now) {
  if (cwMode(cfg) === 'off') return { on: 0 };
  const v = cwLoad(), nx = [['🐒 원숭이 대결', labNext(now, CW.monkeyHm)], ['🧾 주간 성적표', labNext(now, CW.weekHm, CW.weekDow)]];
  let d7, d30, bad, dev7, at;
  if (Array.isArray(trades)) {
    const a = cwTable(trades, { now, days: 7, mode: cfg.mode }), b = cwTable(trades, { now, days: 30, mode: cfg.mode });
    d7 = hiLo(a); d30 = hiLo(b); bad = cwBad(b).slice(0, 5).map(r => S(r.name, 24)); dev7 = a.length; at = 0; // 표는 지금 거래로 바로 셈 (시각이 매번 바뀌어 폰으로 괜히 안 보내게)
  } else {
    const s = cwSum(cfg, null, now, v);
    d7 = hiLo(s.d7 || []); d30 = hiLo(s.d30 || []); bad = (s.bad || []).map(x => S(x, 24)); dev7 = +s.dev7 || 0; at = +s.at || 0;
  }
  const mk = v.mk && +v.mk.n > 0 ? { at: tm(v.mk.at), n: Math.round(+v.mk.n), us: r2(v.mk.us), mk: r2(v.mk.mk), top: Math.round(+v.mk.top || 0) } : null;
  return { on: 1, last: Math.max(tm(at), tm(v.mkLast?.at)), nx, d7, d30, bad, dev7, mk, mk0: v.mkLast && !(+v.mkLast.n > 0) ? tm(v.mkLast.at) : 0 };
}
function guardOf(cfg, now) {
  if (mjMode(cfg) === 'off') return { on: 0 };
  const v = mjLoad(), last = tm(v.last?.at), d = v.diag;
  return {
    on: 1, last, nx: [['1분 점검', last ? last + MJ.loopMs : 0], ['🩻 자가 진단', labNext(now, MJ.diagHm)], ['🐞 버그 사냥', labNext(now, MJ.bugHm)]],
    iss: (v.last?.iss || []).slice(0, 5).map(x => S(x.t, 80)),
    al: (Array.isArray(v.al) ? v.al : []).slice(-6).reverse().map(x => [tm(x.at), S(x.t, 80)]),
    fixN: Math.round(+v.fixN || 0), fx: (Array.isArray(v.fixes) ? v.fixes : v.fixLast ? [v.fixLast] : []).slice(-5).reverse().map(x => [tm(x.at), S(x.t, 80)]),
    dg: d ? { at: tm(d.at), v: S(d.v, 16), ok: d.ok ? 1 : 0, crit: d.crit ? 1 : 0, n: Math.round(+d.n || 0), bad: (d.bad || []).slice(0, 6).map(b => [S(b.id, 12), S(b.got, 40)]) } : null,
    bug: v.bug ? { at: tm(v.bug.at), n: Math.round(+v.bug.n || 0), L: (Array.isArray(v.bug.L) ? v.bug.L : []).slice(0, 10).map(s => S(s, 90)) } : null,
  };
}
const oos = o => (o && typeof o === 'object' ? [Math.round(+o.n || 0), r2(o.mean), r2(o.t)] : [0, 0, 0]);
function leadOf(cfg, now, srv) {
  if (ehMode(cfg) === 'off') return { on: 0 };
  const v = ehLoad(), t = ehTally(v.miss, now), scan = tm(v.scanAt), d = labKst(now).day;
  return {
    on: 1, last: Math.max(scan, tm(v.exp?.at)), nx: [['🧭 놓친 급등 훑기', scan ? scan + EH.scanMs : 0], ['🔬 밤 실험', labNext(now, EH.expHm)], ...(srv ? [['💡 아이디어 수첩', 0]] : [])],
    mn: t.n, mw: t.why.slice(0, 5).map(([w, n]) => [S(w, 20), n]),
    miss: (Array.isArray(v.miss) ? v.miss : []).filter(x => x && now - +x.at <= EH.missDays * 864e5).slice(-8).reverse().map(x => [S(x.m, 16), r2(x.up), tm(x.at), S(x.why ?? EH_WAIT, 20)]),
    exp: v.exp ? { at: tm(v.exp.at), skip: S(v.exp.skip, 40), coins: Math.round(+v.exp.coins || 0), ideas: (v.exp.ideas || []).slice(0, EH.maxIdeas).map(x => [S(x.name, 30), x.pass ? 1 : 0, ...oos(x.oos), S(x.bad, 40)]) } : null,
    ideas: (Array.isArray(v.ideas) ? v.ideas : []).slice(-5).reverse().map(x => [tm(x.at), S(x.txt, 60), S(x.name, 30), x.pass ? 1 : 0, ...oos(x.oos), S(x.bad, 60), x.rule ? S(ehRuleText(x.rule), 90) : '']),
    np: (v.pass || []).length, pass: (v.pass || []).slice(-3).reverse().map(p => [S(p.name, 30), ...oos(p.oos)]),
    idn: v.ideaDay === d ? Math.round(+v.ideaN || 0) : 0, cost: Math.round(ehCost(now)),
  };
}
function fillOf(cfg, now) {
  if (iaMode(cfg) === 'off') return { on: 0 };
  const v = iaLoad(), t = iaTable(v, now), lf = v.f.at(-1), le = v.e.at(-1);
  return {
    on: 1, last: Math.max(tm(lf?.at), tm(le?.at), tm(v.d.at(-1)?.at)), nx: [['📏 주간 요약', labNext(now, IA.weekHm, IA.weekDow)]],
    n: t.n, all: t.all, b: t.side.b?.mean ?? null, s: t.side.s?.mean ?? null,
    coin: t.coin.slice(0, 5).map(c => [S(c.k, 16), r3(c.mean), c.n]), hour: t.hour.slice(0, 4).map(h => [+h.k, r3(h.mean), h.n]),
    lat: t.lat?.med ?? null, sig: t.sig?.med ?? null, dly: t.dly ? [t.dly.mv, t.dly.ms, t.dly.n, t.dly.bad] : null,
    err: t.err.slice(0, 5).map(e => [e.c, e.n, S(e.last, 60)]), feed: t.feed.length,
  };
}
function reportOf(cfg, now) {
  if (hrMode(cfg) === 'off') return { on: 0 };
  const v = hrLoad(), R = (v.rep || []).slice(-HR.keep).reverse();
  return {
    on: 1, last: tm(R[0]?.at), cost: Math.round(hrCost(now)),
    reps: R.map(r => ({ at: tm(r.at), k: S(r.kind, 30), nm: S(r.nm, 16), pct: fin(+r.pct) && r.pct !== null ? +r.pct : null, pnl: Math.round(+r.pnl || 0), r: r.r != null && fin(+r.r) ? +r.r : null, c: S(r.cause, 200), f: (r.fixes || []).slice(0, 3).map(s => S(s, 80)), l: (r.lines || []).slice(0, 14).map(s => S(s, 160)), ai: r.ai ? 1 : 0, ...(r.skip ? { sk: S(r.skip, 40) } : {}) })),
  };
}
function stopOf(cfg, now) {
  const v = tyLoad(), z = tyStage(cfg, v, now);
  if (z.stage === 'off') return { on: 0 };
  const h = v.rows.filter(r => r?.st), L = v.rows.filter(r => r?.lv && fin(+r.dl)).slice(-TY.revN);
  return {
    on: 1, md: tyModeOf(cfg), sg: z.stage, last: tm(v.rows.at(-1)?.c), k: z.pr.best.k, n: z.pr.best.n, mean: z.pr.best.mean, t: z.pr.best.t, pass: z.pr.pass ? 1 : 0,
    by: z.pr.by.map(b => [b.k, b.n, r3(b.mean), r2(b.t)]), hs: h.length, hh: h.filter(r => r.hunt).length,
    hunts: h.filter(r => r.hunt).slice(-5).reverse().map(r => [S(r.m, 16), tm(r.c)]),
    ln: L.length, ls: r3(L.reduce((s, r) => s + +r.dl, 0)), off: v.off > now ? v.off : 0, pend: Object.keys(v.pend || {}).length,
  };
}
function cfgOf(cfg, now) {
  if (syMode(cfg) === 'off') return { on: 0 };
  const v = syLoad(), st = tm(v.stAt);
  return {
    on: 1, last: Math.max(tm(v.rev?.at), tm(v.use?.at)), nx: [['💽 저장 공간 확인', st ? st + SY.storeMs : 0], ['🗂 주간 설정 점검', labNext(now, SY.weekHm, SY.weekDow)]],
    use: v.use ? [Math.round(+v.use.ls || 0), Math.round(+v.use.idb || 0), tm(v.use.at)] : null,
    top: Array.isArray(v.use?.top) ? v.use.top.slice(0, SY.top).filter(Array.isArray).map(([k, kb]) => [S(k, 24), Math.round(+kb || 0)]) : [], // 💽 v228.140 큰 기록 8개 (KB)
    mv: v.mv ? [tm(v.mv.at), Math.round(+v.mv.n || 0), (v.mv.ks || []).slice(0, 6).map(k => S(k, 20))] : null,
    act: v.act ? { at: tm(v.act.at), cut: Math.round(+v.act.cut || 0), by: (v.act.by || []).slice(0, 6).map(([k, n]) => [S(k, 20), Math.round(+n || 0)]), hi: Math.round(+v.act.hi || 0), after: v.act.after == null ? null : Math.round(+v.act.after), bk: v.act.bk === 'idb' ? 'idb' : '', em: v.act.em ? 1 : 0 } : null,
    skip: v.skip ? [tm(v.skip.at), S(v.skip.why, 40)] : null,
    rat: tm(v.rev?.at), c: (v.rev?.c || []).slice(0, 6).map(x => S(x.t, 80)), dead: (v.rev?.dead || []).slice(0, 6).map(x => [S(x.ko, 30), Math.round(+x.age || 0), Math.round(+x.n || 0)]), dup: Math.round(+v.rev?.dup || 0),
  };
}
// 🧮 규리: 장치별 마지막 판정 (최근 12개) · 오늘 통과·보류
function refOf(cfg, now) { const x = rfDet(cfg, now); return x.on ? { ...x, last: tm(x.last), L: x.L.map(([k, ok, at, why, n, t, c]) => [S(k, 24), ok ? 1 : 0, tm(at), (why || []).map(w => S(w, 50)), Math.round(+n || 0), t == null ? null : r2(t), c == null ? null : Math.round(+c)]) } : { on: 0 }; }
// 🩺 보미: 오늘 가장 새는 곳 (폰 혼자면 열 때 5분 넘었으면 뒤에서 새로 셈)
function qualOf(cfg, now, srv = false) {
  if (qaMode(cfg) === 'off') return { on: 0 };
  if (!srv) { try { qaKick(cfg, now); } catch { /* 저장된 값 */ } } // ☁️ 서버는 qaTick 이 30분마다 새로 셈 (ld 는 15초마다 불려서 · 폰이 열어도 서버엔 신호가 없음 → '🔄 서버 새로' 시각을 보여 줌)
  const x = qaDet(cfg, now);
  return { on: 1, last: tm(x.last), nx: [['🩺 하루 순위', labNext(now, QA.dayHm)], ['☀️ 아침 한 줄', labNext(now, QA.amHm)], ...(srv ? [['🔄 서버 새로 (30분마다)', x.last ? x.last + QA.refreshMs : 0]] : [])], n: Math.round(+x.n || 0), top: x.top.map(([k, n, m, t, f, r]) => [S(k, 40), Math.round(+n || 0), r3(m), t == null ? null : r2(t), S(f, 60), r ? 1 : 0]), push: x.push.map(([k, ok]) => [S(k, 30), ok ? 1 : 0]) };
}
// 글마다 키 지우기
const clean = x => (typeof x === 'string' ? redact(scrubKeys(x)) : Array.isArray(x) ? x.map(clean) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, clean(v)])) : x);
const enc = new TextEncoder();
export const ldBytes = o => enc.encode(JSON.stringify(o)).length; // 스트림 한도는 바이트로 셈
const len = ldBytes;
// max 넘으면 이 순서로 줄임 (하람 보고 줄 → 오래된 보고 → 목록 길이)
const SHRINK = [
  o => { for (const r of o.report?.reps || []) r.l = r.l.slice(0, 5); },
  o => { const R = o.report?.reps; if (R) while (R.length > 2 && len(o) > o.__max) R.pop(); },
  o => { if (o.lead?.miss) o.lead.miss = o.lead.miss.slice(0, 5); if (o.lead?.ideas) o.lead.ideas = o.lead.ideas.slice(0, 3); if (o.guard?.bug) o.guard.bug.L = o.guard.bug.L.slice(0, 5); },
  o => { for (const r of o.report?.reps || []) { r.l = r.l.slice(0, 3).map(s => s.slice(0, 100)); r.c = r.c.slice(0, 120); } },
  o => { if (o.cfg?.c) { o.cfg.c = o.cfg.c.slice(0, 3); o.cfg.dead = o.cfg.dead.slice(0, 3); } if (o.fill?.err) o.fill.err = o.fill.err.slice(0, 3); if (o.guard?.al) o.guard.al = o.guard.al.slice(0, 3); },
  o => { const R = o.report?.reps; if (R) while (R.length > 0 && len(o) > o.__max) R.pop(); },
  o => { if (o.ref?.L) o.ref.L = o.ref.L.slice(0, 5).map(r => [...r.slice(0, 3), r[3].slice(0, 1), ...r.slice(4)]); },
  o => { for (const k of Object.keys(o)) if (o[k] && typeof o[k] === 'object' && len(o) > o.__max) o[k] = { on: o[k].on, last: o[k].last || 0, cut: 1 }; },
];
let memo = null;
//  trades: 판 거래 (채원 표) · max > 0 이면 그 글자 안으로 · cacheMs: 서버 고리는 250ms 마다 부르므로 기억
export function ldOut(cfg = {}, { trades = null, now = Date.now(), max = 0, srv = false, cacheMs = 0 } = {}) {
  if (cacheMs > 0 && memo && now - memo.at < cacheMs && now >= memo.at && memo.max === max) return memo.o;
  const o = {}; // 마지막·다음 시각은 ldSplit 이 따로 뺌 (본문은 값이 바뀔 때만 폰으로)
  for (const [id, f] of [['lead', () => leadOf(cfg, now, srv)], ['acct', () => acctOf(cfg, trades, now)], ['fill', () => fillOf(cfg, now)], ['guard', () => guardOf(cfg, now)], ['report', () => reportOf(cfg, now)], ['stop', () => stopOf(cfg, now)], ['cfg', () => cfgOf(cfg, now)], ['ref', () => refOf(cfg, now)], ['qual', () => qualOf(cfg, now, srv)]]) {
    try { o[id] = clean(f()); } catch { o[id] = null; }
  }
  if (max > 0 && len(o) > max) {
    Object.defineProperty(o, '__max', { value: max, enumerable: false });
    for (const f of SHRINK) { if (len(o) <= max) break; try { f(o); } catch { /* 다음 */ } }
  }
  if (cacheMs > 0) memo = { at: now, max, o };
  return o;
}
export const ldReset = () => { memo = null; };
// ☁️ 서버 → 폰: 1분마다 바뀌는 시각(마지막 일 · 다음 일)은 작은 ldt 로 · 본문 ld 는 발견이 바뀔 때만 바뀜
//  b: 본문 (last 없음 · nx 시각 0) · t: { id: [last, nx 시각…] }
export function ldSplit(o) {
  const b = {}, t = {};
  for (const [id, x] of Object.entries(o || {})) {
    if (!x || typeof x !== 'object' || !x.on) { b[id] = x; continue; }
    const { last, ...y } = x, nx = Array.isArray(x.nx) ? x.nx : [];
    if (nx.length) y.nx = nx.map(n => [Array.isArray(n) ? n[0] : '', 0]);
    t[id] = [tm(last), ...nx.map(n => tm(Array.isArray(n) ? n[1] : 0))];
    b[id] = y;
  }
  return { b, t };
}

// ── 폰: 받은 값 다듬기 (모르는 칸 버림 · 글 길이 · 숫자)
const A = (a, n) => (Array.isArray(a) ? a.slice(0, n) : []);
const N = x => (x == null || !fin(+x) ? null : +x);
const T = (x, n) => S(x, n); // < > 는 그대로 (btc60>1 · 화면은 ldHtml 의 esc 가 바꿈)
const nxIn = a => A(a, 4).filter(Array.isArray).map(([l, t]) => [T(l, 24), tm(t)]);
const rowsIn = a => A(a, 3).filter(Array.isArray).map(([nm, n, net, mean, t, bad]) => [T(nm, 24), Math.round(+n || 0), Math.round(+net || 0), r2(mean), r2(t), bad ? 1 : 0]);
const hlIn = x => ({ hi: rowsIn(x?.hi), lo: rowsIn(x?.lo) });
const base = x => ({ on: 1, last: tm(x.last), ...(x.cut ? { cut: 1 } : {}) });
const IN = {
  lead: x => ({ ...base(x), nx: nxIn(x.nx), mn: Math.round(+x.mn || 0), mw: A(x.mw, 5).filter(Array.isArray).map(([w, n]) => [T(w, 20), Math.round(+n || 0)]), miss: A(x.miss, 8).filter(Array.isArray).map(([m, up, at, w]) => [T(m, 16), r2(up), tm(at), T(w, 20)]), exp: x.exp && typeof x.exp === 'object' ? { at: tm(x.exp.at), skip: T(x.exp.skip, 40), coins: Math.round(+x.exp.coins || 0), ideas: A(x.exp.ideas, 3).filter(Array.isArray).map(([nm, p, n, m, t, bad]) => [T(nm, 30), p ? 1 : 0, Math.round(+n || 0), r2(m), r2(t), T(bad, 40)]) } : null, ideas: A(x.ideas, 5).filter(Array.isArray).map(([at, txt, nm, p, n, m, t, bad, rule]) => [tm(at), T(txt, 60), T(nm, 30), p ? 1 : 0, Math.round(+n || 0), r2(m), r2(t), T(bad, 60), T(rule, 90)]), np: Math.round(+x.np || 0), pass: A(x.pass, 3).filter(Array.isArray).map(([nm, n, m, t]) => [T(nm, 30), Math.round(+n || 0), r2(m), r2(t)]), idn: Math.round(+x.idn || 0), cost: Math.round(+x.cost || 0) }),
  acct: x => ({ ...base(x), nx: nxIn(x.nx), d7: hlIn(x.d7), d30: hlIn(x.d30), bad: A(x.bad, 5).map(s => T(s, 24)), dev7: Math.round(+x.dev7 || 0), mk: x.mk && typeof x.mk === 'object' ? { at: tm(x.mk.at), n: Math.round(+x.mk.n || 0), us: r2(x.mk.us), mk: r2(x.mk.mk), top: Math.round(+x.mk.top || 0) } : null, mk0: tm(x.mk0) }),
  fill: x => ({ ...base(x), nx: nxIn(x.nx), n: Math.round(+x.n || 0), all: N(x.all), b: N(x.b), s: N(x.s), coin: A(x.coin, 5).filter(Array.isArray).map(([m, p, n]) => [T(m, 16), r3(p), Math.round(+n || 0)]), hour: A(x.hour, 4).filter(Array.isArray).map(([h, p, n]) => [Math.round(+h || 0) % 24, r3(p), Math.round(+n || 0)]), lat: N(x.lat), sig: N(x.sig), dly: Array.isArray(x.dly) ? [r3(x.dly[0]), Math.round(+x.dly[1] || 0), Math.round(+x.dly[2] || 0), Math.round(+x.dly[3] || 0)] : null, err: A(x.err, 5).filter(Array.isArray).map(([c, n, l]) => [IA_CAUSE[c] ? c : 'other', Math.round(+n || 0), T(l, 60)]), feed: Math.round(+x.feed || 0) }),
  guard: x => ({ ...base(x), nx: nxIn(x.nx), iss: A(x.iss, 5).map(s => T(s, 80)), al: A(x.al, 6).filter(Array.isArray).map(([at, t]) => [tm(at), T(t, 80)]), fixN: Math.round(+x.fixN || 0), fx: A(x.fx, 5).filter(Array.isArray).map(([at, t]) => [tm(at), T(t, 80)]), dg: x.dg && typeof x.dg === 'object' ? { at: tm(x.dg.at), v: T(x.dg.v, 16), ok: x.dg.ok ? 1 : 0, crit: x.dg.crit ? 1 : 0, n: Math.round(+x.dg.n || 0), bad: A(x.dg.bad, 6).filter(Array.isArray).map(([id, g]) => [T(id, 12), T(g, 40)]) } : null, bug: x.bug && typeof x.bug === 'object' ? { at: tm(x.bug.at), n: Math.round(+x.bug.n || 0), L: A(x.bug.L, 10).map(s => T(s, 90)) } : null }),
  report: x => ({ ...base(x), cost: Math.round(+x.cost || 0), reps: A(x.reps, HR.keep).filter(r => r && typeof r === 'object').map(r => ({ at: tm(r.at), k: T(r.k, 30), nm: T(r.nm, 16), pct: N(r.pct), pnl: Math.round(+r.pnl || 0), r: N(r.r), c: T(r.c, 200), f: A(r.f, 3).map(s => T(s, 80)), l: A(r.l, 14).map(s => T(s, 160)), ai: r.ai ? 1 : 0, sk: T(r.sk, 40) })) }),
  stop: x => ({ ...base(x), md: ['auto', 'shadow'].includes(x.md) ? x.md : 'auto', sg: T(x.sg, 8), k: r2(x.k), n: Math.round(+x.n || 0), mean: r3(x.mean), t: r2(x.t), pass: x.pass ? 1 : 0, by: A(x.by, 3).filter(Array.isArray).map(([k, n, m, t]) => [r2(k), Math.round(+n || 0), r3(m), r2(t)]), hs: Math.round(+x.hs || 0), hh: Math.round(+x.hh || 0), hunts: A(x.hunts, 5).filter(Array.isArray).map(([m, c]) => [T(m, 16), tm(c)]), ln: Math.round(+x.ln || 0), ls: r3(x.ls), off: tm(x.off), pend: Math.round(+x.pend || 0) }),
  ref: x => ({ ...base(x), p: Math.round(+x.p || 0), h: Math.round(+x.h || 0), K: Math.max(1, Math.round(+x.K || 1)), c: N(x.c), L: A(x.L, 12).filter(Array.isArray).map(([k, ok, at, why, n, t, c]) => [T(k, 24), ok ? 1 : 0, tm(at), A(why, 3).map(w => T(w, 50)), Math.round(+n || 0), N(t), N(c)]) }),
  qual: x => ({ ...base(x), nx: nxIn(x.nx), n: Math.round(+x.n || 0), top: A(x.top, 3).filter(Array.isArray).map(([k, n, m, t, f, r]) => [T(k, 40), Math.round(+n || 0), r3(m), N(t), T(f, 60), r ? 1 : 0]), push: A(x.push, 3).filter(Array.isArray).map(([k, ok]) => [T(k, 30), ok ? 1 : 0]) }),
  cfg: x => ({ ...base(x), nx: nxIn(x.nx), use: Array.isArray(x.use) ? [Math.round(+x.use[0] || 0), Math.round(+x.use[1] || 0), tm(x.use[2])] : null, top: A(x.top, 8).filter(Array.isArray).map(([k, kb]) => [T(k, 24), Math.round(+kb || 0)]), mv: Array.isArray(x.mv) ? [tm(x.mv[0]), Math.round(+x.mv[1] || 0), A(x.mv[2], 6).map(k => T(k, 20))] : null, act: x.act && typeof x.act === 'object' ? { at: tm(x.act.at), cut: Math.round(+x.act.cut || 0), by: A(x.act.by, 6).filter(Array.isArray).map(([k, n]) => [T(k, 20), Math.round(+n || 0)]), hi: Math.round(+x.act.hi || 0), after: N(x.act.after), bk: x.act.bk === 'idb' ? 'idb' : '', em: x.act.em ? 1 : 0 } : null, skip: Array.isArray(x.skip) ? [tm(x.skip[0]), T(x.skip[1], 40)] : null, rat: tm(x.rat), c: A(x.c, 6).map(s => T(s, 80)), dead: A(x.dead, 6).filter(Array.isArray).map(([k, a, n]) => [T(k, 30), Math.round(+a || 0), Math.round(+n || 0)]), dup: Math.round(+x.dup || 0) }),
};
//  t: 서버의 ldt (시각 · 없으면 본문의 last·nx 그대로 = 예전 서버)
export function ldIn(x, t = null) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const o = {}, tt = t && typeof t === 'object' && !Array.isArray(t) ? t : {};
  for (const id of Object.keys(IN)) {
    let v = x[id];
    if (!v || typeof v !== 'object') { o[id] = null; continue; }
    const ts = Array.isArray(tt[id]) ? tt[id] : null;
    if (v.on && ts) v = { ...v, last: ts[0], ...(Array.isArray(v.nx) ? { nx: v.nx.map((n, i) => [Array.isArray(n) ? n[0] : '', ts[i + 1]]) } : {}) };
    try { o[id] = v.on ? IN[id](v) : { on: 0 }; } catch { o[id] = null; }
  }
  return o;
}

// ── 화면 글 (esc 는 부르는 쪽 것 · 모든 글은 esc 를 거침)
const kst = (ms, now) => { if (!(ms > 0)) return ''; const d = new Date(ms + 9 * 3600e3).toISOString(); return labKst(ms).day === labKst(now).day ? d.slice(11, 16) : `${d.slice(5, 10).replace('-', '/')} ${d.slice(11, 16)}`; };
const sg = (x, k = 2) => `${+x >= 0 ? '+' : '−'}${Math.abs(+x || 0).toFixed(k)}%`;
const won = n => `${n >= 0 ? '+' : '−'}${Math.abs(Math.round(+n || 0)).toLocaleString('ko-KR')}원`;
const sec = ms => (ms >= 10e3 ? `${Math.round(ms / 1e3)}초` : `${(ms / 1e3).toFixed(1)}초`);
const TY_KO = { rev: '3일 쉼 (되돌림)', live: '실전', proven: '증명됨 (기록만)', proof: '증명 중', shadow: '그림자' };
const EMPTY = '아직 발견한 게 없어요';
// 직원마다: { wait: 무엇을 기다리는지, items: [[제목, [줄…]]] } (줄은 글자 · 그대로 esc)
const F = {
  lead(x, now) {
    const it = [];
    if (x.miss.length) it.push([`🧭 놓친 급등 (7일 ${x.mn}건 · 새 것부터)`, x.miss.map(([m, up, at, w]) => `${kst(at, now)} ${m.replace(/^KRW-/, '')} +${up}% · 이유: ${w}`)]);
    if (x.mw.length) it.push(['🧭 놓친 이유 합계', [x.mw.map(([w, n]) => `${w} ${n}`).join(' · ')]]);
    if (x.exp) it.push([`🔬 밤 실험 ${kst(x.exp.at, now)}${x.exp.coins ? ` · ${x.exp.coins}코인 30일` : ''}`, x.exp.skip ? [`쉼: ${x.exp.skip}`] : x.exp.ideas.length ? x.exp.ideas.map(([nm, p, n, m, t, bad]) => (bad ? `❌ ${nm}: 규칙 틀림 (${bad})` : `${p ? '✅ 합격' : '❌ 불합격'} ${nm} · n ${n} · 평균 ${sg(m)} · t ${t}`)) : ['낸 규칙 없음']]);
    if (x.ideas.length) it.push(['💡 텔레그램 아이디어 (새 것부터)', x.ideas.flatMap(([at, txt, nm, p, n, m, t, bad, rule]) => [`${kst(at, now)} "${txt}"`, bad ? `  → 규칙으로 못 옮김 (${bad})` : `  → ${p ? '✅ 합격' : '❌ 불합격'} ${nm} · n ${n} · 평균 ${sg(m)} · t ${t}`, ...(rule ? [`  ${rule}`] : [])])]);
    if (x.np) it.push([`🏅 연구 합격 ${x.np}개 (자동 매매 안 함)`, x.pass.map(([nm, n, m, t]) => `${nm} · n ${n} · 평균 ${sg(m)} · t ${t}`)]);
    it.push(['💰 오늘 비용', [`Haiku ${x.cost}원 / ${EH.capKRW}원 · 아이디어 ${x.idn}/${EH.ideaCap}`]]);
    return { it, has: x.miss.length || x.exp || x.ideas.length || x.np, wait: `30분마다 놓친 급등을 훑고, 매일 02:30 실험해요` };
  },
  acct(x) {
    const it = [], row = ([nm, n, net, m, t, bad]) => `${bad ? '💸 ' : ''}${nm} · ${n}건 · ${won(net)} · 평균 ${sg(m)} · t ${t}`;
    const same = JSON.stringify(x.d7) === JSON.stringify(x.d30);
    for (const [k, d] of same ? [['7일·30일', x.d7]] : [['7일', x.d7], ['30일', x.d30]]) {
      if (d.hi.length) it.push([`👍 ${k} 잘 번 장치`, d.hi.map(row)]);
      if (d.lo.length) it.push([`👎 ${k} 잃은 장치`, d.lo.map(row)]);
    }
    if (x.bad.length) it.push(['💸 돈 먹는 장치 (30일 · 보고만, 안 끔)', x.bad]);
    if (x.mk) it.push([`🐒 원숭이 대결`, [`우리 ${sg(x.mk.us)} vs 원숭이 ${sg(x.mk.mk)} · 상위 ${x.mk.top}% · ${x.mk.n}건`]]);
    else if (x.mk0) it.push(['🐒 원숭이 대결', ['지난번엔 견줄 거래가 없었어요']]);
    return { it, has: it.length, wait: `판 거래가 쌓이면 장치별 손익을 셈 (장치 ${x.dev7}개 · 💸 기준 15건↑)` };
  },
  fill(x, now) {
    const it = [];
    if (x.n) it.push([`📏 미끄러짐 (실전 ${x.n}건)`, [`평균 ${x.all == null ? '—' : sg(x.all, 3)}${x.b != null ? ` · 매수 ${sg(x.b, 3)}` : ''}${x.s != null ? ` · 매도 ${sg(x.s, 3)}` : ''}`]]);
    if (x.coin.length) it.push(['🪙 코인별 (나쁜 순)', x.coin.map(([m, p, n]) => `${m.replace(/^KRW-/, '')} ${sg(p, 3)} (${n}건)`)]);
    if (x.hour.length) it.push(['🕐 시간별 (한국 · 나쁜 순)', x.hour.map(([h, p, n]) => `${h}시 ${sg(p, 3)} (${n}건)`)]);
    const sp = [x.sig != null ? `신호→주문 ${sec(x.sig)}` : '', x.lat != null ? `주문→체결 ${sec(x.lat)}` : ''].filter(Boolean);
    if (sp.length) it.push(['⏱ 속도 (가운데값)', [sp.join(' · ')]]);
    if (x.dly) it.push(['🐢 회의 지연 손해', [`평균 ${sg(x.dly[0], 3)} · ${sec(x.dly[1])} · ${x.dly[2]}번 중 오른 뒤 삼 ${x.dly[3]}`]]);
    if (x.err.length) it.push(['🧯 주문 실패 원인', x.err.flatMap(([c, n, l]) => [`${IA_CAUSE[c][0]} ${n}번 → ${IA_CAUSE[c][1]}`, ...(l ? [`  마지막: ${l}`] : [])])]);
    if (x.feed) it.push(['💸 비용 어림', [`10건↑ 코인 ${x.feed}개는 실제 미끄러짐으로 올려 봄`]]);
    return { it, has: it.length, wait: `실전 체결을 기다려요 (최근 ${IA.days}일 · 모의는 안 셈)` };
  },
  guard(x, now) {
    const it = [];
    it.push([`👀 지금 점검 ${kst(x.last, now)}`, x.iss.length ? x.iss.map(s => `⚠ ${s}`) : ['✔ 이상 없음']]);
    if (x.al.length) it.push(['📣 최근 알림', x.al.map(([at, t]) => `${kst(at, now)} ${t}`)]);
    if (x.fixN || x.fx.length) it.push([`🔧 안전 고침 ${x.fixN}번`, x.fx.map(([at, t]) => `${kst(at, now)} ${t}`)]);
    if (x.dg) {
      const bad = new Map(x.dg.bad.map(([id, g]) => [id, g]));
      it.push([`🩻 자가 진단 ${kst(x.dg.at, now)}${x.dg.v ? ` (${x.dg.v})` : ''} · ${x.dg.ok ? '통과' : '실패'}`, [...MJ_DIAG.map(d => (bad.has(d.id) ? `❌ ${d.ko}${bad.get(d.id) ? ` (받은 값 ${bad.get(d.id)})` : ''}` : `✅ ${d.ko}`)), ...(x.dg.crit ? ['→ 돈 계산이 틀려 새 매수 멈춤 (매도·손절은 계속)'] : [])]]);
    }
    if (x.bug) it.push([`🐞 버그 사냥 ${kst(x.bug.at, now)} · ${x.bug.n}줄`, x.bug.L.length ? x.bug.L : [x.bug.n ? '목록은 텔레그램으로 보냄' : '의심 없음']]);
    return { it, has: x.last || x.dg || x.bug, wait: '☁️ 서버 페이지에서 1분마다 점검해요' };
  },
  report(x, now) {
    const it = x.reps.map(r => [`🧯 ${kst(r.at, now)} ${r.nm || r.k}${r.pct != null ? ` ${sg(r.pct)}` : ''}${r.pnl ? ` (${won(r.pnl)}${r.r != null ? ` · ${r.r}R` : ''})` : ''}`, [`원인${r.ai ? ' (Haiku)' : ' (코드)'}: ${r.c}`, ...(r.f.length ? ['고칠 점:', ...r.f.map(f => `· ${f}`)] : []), ...(r.l.length ? ['— 시간표 —', ...r.l] : []), ...(r.sk ? [`(AI 안 씀: ${r.sk})`] : [])]]);
    if (x.reps.length) it.push(['💰 오늘 비용', [`Haiku ${x.cost}원 / ${HR.capKRW}원`]]);
    return { it, has: x.reps.length, wait: `큰 손실(−${HR.rBad}R)이나 하루 ${HR.dayPct}% 아래면 2분 안에 써요` };
  },
  stop(x, now) {
    const it = [];
    it.push([`📍 지금 단계: ${TY_KO[x.sg] || x.sg}${x.md === 'shadow' ? ' (⚙ 기록만)' : ''}`, [`증명 ${x.n}/${TY.minN} · k ${x.k}×ATR · 평균 ${sg(x.mean, 3)} · t ${x.t}`, x.sg === 'live' ? '🟢 실전 사용 중 (손절 넓히고 금액 줄임)' : '⚪ 아직 실전 아님 (그림자로만 셈)', ...(x.off ? [`${kst(x.off, now)}까지 쉼 (되돌림)`] : [])]]);
    if (x.by.some(b => b[1] > 0)) it.push(['📊 k 후보 그림자 성적', x.by.map(([k, n, m, t]) => `k ${k}: ${n}줄 · 평균 ${sg(m, 3)} · t ${t}`)]);
    if (x.hs) it.push([`🪤 꼬리 털림 ${x.hh}/${x.hs}`, x.hunts.length ? x.hunts.map(([m, c]) => `${kst(c, now)} ${m.replace(/^KRW-/, '')} 손절 뒤 바로 회복`) : ['손절 뒤 바로 회복한 경우 없음']]);
    if (x.ln) it.push([`🟢 실전 ${x.ln}번`, [`원래 손절 대비 합 ${sg(x.ls, 3)}`]]);
    return { it, has: x.n || x.hs || x.ln, wait: `처음 손절선에서 팔린 거래를 판 뒤 31분에 채점해요 (${x.n}/${TY.minN})` };
  },
  ref(x, now) {
    const it = [[`🧮 오늘 통과 ${x.p} · 보류 ${x.h}`, [`시험 중 장치 ${x.K}개 → 30건 근거면 t ${x.c ?? '—'}↑ · 앞뒤 절반 모두 + · 하루치만은 안 됨 · 다른 장치와 겹친 거래는 뺌 · 코인 ${RF.minCoins}개↑`]]];
    if (x.L.length) it.push(['⚖ 장치별 마지막 판정 (새 것부터)', x.L.flatMap(([k, ok, at, why, n, t, c]) => [`${ok ? '✅ 통과' : '⏸ 보류'} ${k} · ${kst(at, now)}${n ? ` · n ${n}` : ''}${t != null ? ` · t ${t}` : ''}${c != null ? ` · 코인 ${c}` : ''}`, ...(!ok && why.length ? why.map(w => `  → ${w}`) : [])])]);
    return { it, has: x.L.length, wait: '그림자 장치가 실전으로 가려 할 때 봐요 (되돌리기는 안 막음)' };
  },
  qual(x, now) {
    const it = [];
    if (x.top.length) it.push([`🩺 오늘 가장 새는 곳 (${x.n}곳 중)`, x.top.flatMap(([k, n, m, t, f, r], i) => [`${i + 1}) ${k} · n ${n} · 평균 ${sg(m, 3)}${t != null ? ` · t ${t}` : ''}`, `  고칠 거리: ${f}${r ? ' (🔬 은호가 규칙으로 시험)' : ''}`])]);
    if (x.push.length) it.push(['🔬 은호 실험 줄에 넣음', x.push.map(([k, ok]) => `${ok ? '✅ 넣음' : '— 이미 있음·오늘 다 참'} ${k}`)]);
    return { it, has: x.top.length, wait: '기록이 8건↑ 쌓인 칸부터 봐요 (설정은 안 바꿈)' };
  },
  cfg(x, now) {
    const it = [];
    if (x.use) it.push([`💽 저장 공간 ${kst(x.use[2], now)}`, [`폰 ${x.use[0]}% · 큰 저장소 ${x.use[1]}% (${SY.hi}% 넘으면 정리)`, ...(x.top?.length ? ['📊 폰에서 큰 기록:', ...x.top.map(([k, kb]) => `  ${k} ${kb}KB`)] : [])]]);
    if (x.mv) it.push([`🧺 큰 저장소로 옮김 ${kst(x.mv[0], now)} · ${x.mv[1]}개`, x.mv[2].length ? [x.mv[2].join(' · ')] : []]);
    if (x.act) it.push([`✂ 줄임 ${kst(x.act.at, now)} · ${x.act.cut}줄`, [`${x.act.hi}%${x.act.after != null ? ` → ${x.act.after}%` : ''} · ${x.act.em ? '💥 비상: 화면용 기록 오래된 줄만' : '백업 뒤 달별 요약으로'}`, ...(x.act.bk === 'idb' ? ['💽 백업 사본: 큰 저장소'] : x.act.em ? ['💽 백업 사본: 없음 (큰 저장소를 못 씀)'] : []), ...x.act.by.map(([k, n]) => `${k} ${n}줄`)]]);
    if (x.skip) it.push([`⏸ 안 줄임 ${kst(x.skip[0], now)}`, [x.skip[1]]]);
    if (x.rat) it.push([`🗂 설정 점검 ${kst(x.rat, now)}`, [...(x.c.length ? x.c.map(s => `⚠ ${s}`) : ['부딪히는 조합 없음']), ...x.dead.map(([k, a, n]) => `💤 ${k} · ${a}일째 그림자 · 묶음 ${n}`), ...(x.dup ? [`🧹 정리 후보에 이미 ${x.dup}개`] : [])]]);
    return { it, has: it.length, wait: '30분마다 저장 공간, 일요일 04:10 설정을 봐요' };
  },
};
// 자세히 (지금 하는 일 + 발견한 것) · d: ldOut/ldIn 값 (없으면 기다림)
//  old: ☁️ 서버가 예전 버전 (lb 는 오는데 ld 없음)
export function ldHtml(id, d, esc = s => String(s), now = Date.now(), { srv = false, old = false } = {}) {
  const s = labStaff(id); if (!s) return '';
  const x = d && typeof d === 'object' ? d[id] : null;
  const p = (t, c = '') => `<p class="ld-l${c}">${esc(t)}</p>`;
  let h = `<section class="ldsec"><h4>🛠 지금 하는 일</h4><div class="lps"><i style="background:${LAB_DOT[s.status] || '#999'}"></i>${esc(labStatusText(s))}</div>`;
  if (!x) return `${h}${p(srv ? (old ? '☁️ 서버 앱을 새 버전으로 올려 주세요' : '☁️ 서버 값을 기다려요') : '아직 값이 없어요')}</section><section class="ldsec"><h4>🔎 발견한 것</h4>${p(EMPTY)}</section>`;
  if (!x.on) return `${h}${p('⚙ 설정에서 꺼져 있어요 · 켜면 다시 일해요')}</section><section class="ldsec"><h4>🔎 발견한 것</h4>${p(EMPTY)}</section>`;
  h += p(`⚙ 설정: 켬${id === 'stop' ? (x.md === 'shadow' ? ' (기록만)' : ' (자동)') : ''}`);
  h += p(`🕐 마지막 일: ${x.last ? kst(x.last, now) : '아직 없음'}`);
  for (const [l, t] of x.nx || []) h += p(`⏭ ${l}: ${t > 0 ? kst(t, now) : '1분마다'}`);
  if (id === 'report') h += p('⏭ 30초마다 판 거래를 봐요');
  if (id === 'stop') h += p('⏭ 1분마다 채점');
  if (id === 'ref') h += p('⏭ 장치가 실전으로 가려 할 때마다 (10분 기억)');
  if (x.cut) h += p('(폰 전송 크기 때문에 줄였어요)', ' muted');
  h += '</section><section class="ldsec"><h4>🔎 발견한 것</h4>';
  let r; try { r = F[id](x, now); } catch { r = null; }
  if (!r || !r.has) h += p(EMPTY) + p(`⏳ ${r?.wait || ''}`, ' muted');
  else h += r.it.map(([t, L]) => `<div class="ldi"><b>${esc(t)}</b>${L.map(l => p(l)).join('')}</div>`).join('');
  return h + '</section>';
}
