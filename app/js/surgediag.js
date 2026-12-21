// 🎯 놓친 급등 진단 (측정만 · 매매 안 바꿈 · AI 0원 · ⚙ 스위치 없음)
//  왜: "저런 오르는 걸 잘 잡아 줬으면" — 오름을 어디서 놓치는지(늦게 봄 · 문턱 · 바빠서 · 회의 · 기다리다) 와
//   그때(감지한 순간) 샀다면 비용 빼고 남았을지를 앱 제 기록으로 셈. 매수·회의·대기 작전은 하나도 안 바뀜
//  급등(요청 0): 이미 받는 1분 전체 시세(this.polls)에서 가격이 5분 저점보다 0.8%↑ · 최근 1시간 거래대금 3천만 원↑(📡 넓힌 감시 조사 바닥과 같음)
//   · 같은 코인은 60분에 한 번 · 오르기 전부터 들고 있던 코인(t0 − 10분 전에 산 것)·스테이블·업비트 공지 막힘 코인 뺌 (그 안에 산 코인은 남겨 '샀음'으로) · 매매 시간만 · 한 번에 최대 6개(많이 오른 순)
//   기록 { m, t0(5분 저점 시각), t1(처음 +0.8% 본 1분 시세 시각), p0, p1, hi(⚡ 빠른 돌파와 같은 박스 최고), sp?(📡 조사 호가 %) }
//   나눈 것 최근 150건 + 나누기를 기다리는 것(65분) 최대 300건 — 기다리는 건 밀어내지 않음 (꽉 차면 새 급등을 안 적고 그 수만 셈 'sdDrop')
//  나누기(65분 뒤 · 한 번에 30건 · 요청 0 · 이미 있는 기록만): [t0 − 10분, t1 + 5분] 안에서 이 코인을 처음 건드린 것이 정함
//   못 봄 · 늦게 봄(처음 건드린 게 t1 뒤) · 바빠서 못 엶(회의 중·결재 대기·회의 간격에 본 선행·돌파 후보 — 아래 한 군데 기록) · 문턱에서 막음(🚧 이유·👻 막은 규칙·매수 막힘)
//   · 회의가 거름(점수·도현·승우·회의 결과) · 기다리다 놓침(대기 작전·⏱) · 추격 대기 놓침(🪝) · 빠른 매수 그림자(⚡) · 샀음(t0−10분 ~ t1+30분에 삼)
//   바빠서 본 뒤 제때(t1 전) 다른 길이 건드렸으면 그 길이 정함. 산 것은 실제 결과(거래 일지 %)도
//  그때 샀다면: t1 에 매도호가(1분 시세 × (1 + 호가/2), 호가 모르면 0.15%)로 ⚡ 빠른 돌파 계획(fastPlan)대로 → ⚡ 그림자와 같은 채점(scoreFast:
//   실제 매도 규칙 재시뮬 · 그 코인 실제 왕복 비용 · 👻 보정). 바닥(t0)에서 샀다면은 지나고 나서야 아는 값 (실제로는 불가능 · 참고만)
//  추가 요청: 나눈 급등마다 1분봉 1번 (5분마다 최대 3번)
import { load, save } from './store.js';
import { isStable } from './market.js';
import { FAST, fastPlan, scoreFast, fastLog } from './fastlane.js';
import { waitLog } from './waitscore.js';
import { upGateLog, WIDE, TAG_KO } from './upgate.js';
import { chaseLog, driftLog, kstTo } from './entry.js';
import { ghosts, SPR_GHOST, PROT_GHOST, costBias } from './autopsy.js';
import { openedOf } from './backtest.js';
import { meetStat } from './scorelearn.js';
import { normCandles } from './ta.js';
import { roundTripPct } from './risk.js';
import * as J from './journal.js';

export const SD = {
  upPct: 0.8, lowMin: 5, floorKRW: WIDE.minValKRW, coolMin: 60, perPoll: 6, keep: 150, pendMax: 300, perClass: 30,
  scoreMin: 65, maxMin: 16 * 60, perRun: 3, preMin: 10, postMin: 5, buyMin: 30, meetMin: 6, afterMin: 3, spDef: 0.15,
  busySec: 15, busyKeep: 300, busyDedupMin: 5, busyH: 17,
};
const fin = Number.isFinite, px8 = x => +(+x).toPrecision(8), mean = xs => xs.reduce((s, x) => s + x, 0) / xs.length;

// ── 급등 찾기 (요청 0). h: 1분 전체 시세 [{ at, px: { m } }] (오래된 것부터) · hv: { m: 시간당 거래대금 } · skip(m)
//  지난 5분(+30초) 시세가 4번↑ 끊김 없이(150초 안 간격) 있어야 · 바로 앞 시세가 이미 +0.8%면 처음이 아님 (건너뜀)
export function surgeFind(h, hv, now = Date.now(), skip = () => false, P = SD) {
  const last = h?.at?.(-1), prev = h?.at?.(-2);
  if (!last || !prev || !hv || now - last.at > 90e3 || last.at - prev.at > 150e3) return [];
  const win = h.filter(p => last.at - p.at <= P.lowMin * 60e3 + 30e3);
  if (win.length < 4 || win.some((p, i) => i && p.at - win[i - 1].at > 150e3)) return [];
  const out = [], k = 1 + P.upPct / 100;
  for (const m of Object.keys(last.px || {})) {
    const p1 = last.px[m];
    if (!(p1 > 0) || !(hv[m] >= P.floorKRW)) continue;
    let p0 = Infinity, t0 = 0;
    for (const p of win.slice(0, -1)) { const x = p.px?.[m]; if (x > 0 && x <= p0) { p0 = x; t0 = p.at; } } // 같은 저점이면 나중 것 (오르기 직전 바닥)
    if (!(p0 < Infinity) || p1 < p0 * k) continue;
    if (prev.px?.[m] >= p0 * k || skip(m, t0)) continue;
    out.push({ m, t0, t1: last.at, p0, p1, up: +((p1 / p0 - 1) * 100).toFixed(2) });
  }
  return out.sort((a, b) => b.up - a.up).slice(0, P.perPoll);
}
// ⚡ 빠른 돌파와 같은 박스 최고: at 기준 3분 전 ~ 63분 전 1분 가격 최고 (없으면 null)
export function boxHi(h, m, at, P = FAST) {
  let hi = 0;
  for (const p of h || []) if (at - p.at > P.skipMin * 60e3 && at - p.at <= (P.boxMin + P.skipMin) * 60e3) { const x = p.px?.[m]; if (x > hi) hi = x; }
  return hi > 0 ? hi : null;
}

// ── 기록 (최근 150건 · 숫자·짧은 ASCII). 나눈 뒤: c(곳) · g(꼬리표) · fd(처음 건드린 시각 − t1, 초) · fk(처음 건드린 것)
//  · b·bo·bv·rp(샀으면: 1 · 산 시각 · 유형 · 실제 %) · n(그때 샀다면 %) · n0(바닥에서) · xw · sl(계획 손절 %) · tr·x(채점 실패)
export const surgeLog = () => load('surgeLog', []);
// 자르기: 나눈 것(c)만 오래된 것부터 150건까지 · 아직 나누기 전(65분 기다리는 중)은 밀어내지 않음 (꽉 찰 땐 logSurges 가 새 것을 안 받음)
const putS = l => { const nc = l.filter(e => e.c).length; let drop = Math.max(0, nc - SD.keep); save('surgeLog', drop ? l.filter(e => !(e.c && drop-- > 0)) : l); };
export const sdDrops = (now = Date.now()) => { const d = load('sdDrop', null); return d && now - d.at <= 24 * 3600e3 ? d.n : 0; }; // 최근 24시간 못 적은 급등 수
export function logSurges(evs, now = Date.now()) {
  if (!evs.length) return 0;
  const l = surgeLog(), room = Math.max(0, SD.pendMax - l.filter(e => !e.c).length), add = evs.slice(0, room);
  if (add.length < evs.length) save('sdDrop', { n: sdDrops(now) + evs.length - add.length, at: now }); // 급등이 몰려 나누기 줄이 꽉 참: 수만 셈
  if (add.length) putS([...l, ...add]);
  return add.length;
}
export function sdMark(t1, m, o) { const l = surgeLog(), e = l.find(x => x.t1 === t1 && x.m === m); if (!e) return false; Object.assign(e, o); putS(l); return true; }
export const sdDue = (now = Date.now(), l = surgeLog()) => l.filter(e => !e.c && now - e.t1 >= SD.scoreMin * 60e3);
export const sdScoreDue = (now = Date.now(), l = surgeLog()) => l.filter(e => e.c && e.n === undefined && !e.x);

// ── 바빠서 못 엶 기록 ('sdBusy', 17시간 · 최근 300줄): { m, at, k: 'b' 회의 중 · 'p' 결재·매수 대기 · 's' 회의 간격 · 'x' 매수 막힘, c?(막힌 이유 코드) }
//  같은 코인·같은 k 는 5분에 한 번 (긴 회의 동안 같은 후보로 차지 않게)
export const busyLog = () => load('sdBusy', []);
export function logBusy(rows, now = Date.now()) {
  if (!rows.length) return 0;
  const l = busyLog().filter(e => now - e.at <= SD.busyH * 3600e3);
  let n = 0;
  for (const r of rows) {
    if (l.some(e => e.m === r.m && e.k === r.k && now - e.at < SD.busyDedupMin * 60e3)) continue;
    l.push({ m: r.m, at: now, k: r.k, ...(r.c ? { c: r.c } : {}) }); n++;
  }
  if (n) save('sdBusy', l.slice(-SD.busyKeep));
  return n;
}
// 매수 막힘 이유 → 짧은 코드
export const blkCode = s => { s = String(s || ''); return /서킷/.test(s) ? 'brk' : /빗썸 응답/.test(s) ? 'down' : /저장 공간/.test(s) ? 'disk' : /긴급/.test(s) ? 'kill' : /BTC/.test(s) ? 'btc' : /시장 전체/.test(s) ? 'br' : /🛡/.test(s) ? 'prot'
  : /동시 보유/.test(s) ? 'max' : /오늘 매수/.test(s) ? 'day' : /손실 한도/.test(s) ? 'loss' : /AI 비용/.test(s) ? 'ai' : /시간/.test(s) ? 'time' : 'etc'; };

// ── 나누기 (요청 0). D: surgeData() · 돌려줌 { c, g, fd, fk, b?, bo?, bv?, rp? }
export const CAT = { u: '못 봄', l: '늦게 봄', b: '바빠서 못 엶', g: '문턱에서 막음', m: '회의가 거름', w: '기다리다 놓침', c: '추격 대기 놓침', f: '빠른 매수 그림자', y: '샀음' };
const ghostTag = g => (g.kind === 'skip' ? 'aut' : g.kind === 'protect' ? 'prot' : g.kind === 'entry' ? (g.type === 'spr' ? 'spr' : 'off') : g.kind === 'dipmiss' ? 'dip' : 'etc');
export function surgeData(md, positions = []) {
  const om = g => g.mode == null || (g.mode === 'live' ? 'live' : g.mode === 'hand' ? 'hand' : 'dry') === md;
  return { up: upGateLog(), busy: busyLog(), preds: J.preds(), waits: waitLog(), chase: chaseLog(), drift: driftLog(), fast: fastLog(),
    trades: J.trades().filter(t => !t.gone && (t.mode || 'dry') === md), positions, ghosts: [...ghosts(), ...ghosts(SPR_GHOST), ...ghosts(PROT_GHOST)].filter(om), outs: load('outcomes', []) };
}
export function surgeClass(ev, D, P = SD) {
  const m = ev.m, W0 = ev.t0 - P.preMin * 60e3, W1 = ev.t1 + P.postMin * 60e3, B1 = ev.t1 + P.buyMin * 60e3, inW = t => t >= W0 && t <= W1, T = [];
  for (const e of D.up || []) if (e.m === m && inW(e.at)) T.push(e.ok ? { at: e.at, k: 'go' } : { at: e.at, k: 'gate', g: e.tags?.[0] || 'etc' });
  for (const e of D.busy || []) if (e.m === m && inW(e.at)) T.push({ at: e.at, k: 'busy', g: e.k === 'x' ? `x:${e.c || 'etc'}` : e.k });
  for (const p of D.preds || []) if (p.src === 'TEAM' && p.market === m) { const t = Date.parse(p.at); if (inW(t)) T.push({ at: t, k: 'meet', p }); }
  for (const e of D.fast || []) if (e.m === m && inW(e.at)) T.push({ at: e.at, k: e.live ? 'buy' : 'fast' });
  for (const w of D.waits || []) if (w.m === m && w.at <= W1 && (w.end || w.exp || w.at) >= W0) T.push({ at: Math.max(w.at, W0), k: 'wait', w }); // 이 동안 걸려 있던 대기 작전
  for (const e of D.chase || []) if (e.m === m && inW(e.at)) T.push({ at: e.at, k: 'chase', e });
  for (const e of D.drift || []) if (e.m === m && inW(e.at)) T.push({ at: e.at, k: 'drift', e });
  for (const g of D.ghosts || []) if (g.market === m && inW(g.at)) T.push({ at: g.at, k: 'ghost', g });
  const buys = [...(D.trades || []).filter(t => t.market === m && !(Date.parse(t.at) < ev.t0)).map(t => ({ at: openedOf(t), via: t.via, pct: t.pct })), ...(D.positions || []).filter(p => p.market === m).map(p => ({ at: p.openedAt, via: p.via, open: 1 }))] // 오르기 전에 이미 판 거래는 뺌
    .filter(b => b.at >= W0 && b.at <= B1).sort((a, b) => a.at - b.at);
  if (buys.length) T.push({ at: buys[0].at, k: 'buy' });
  T.sort((a, b) => a.at - b.at);
  const bo = buys[0], bx = bo ? { b: 1, bo: bo.at, ...(bo.via ? { bv: String(bo.via).slice(0, 8) } : {}), ...(!bo.open && fin(bo.pct) ? { rp: +bo.pct.toFixed(2) } : {}) } : {};
  const first = T[0];
  if (!first) return { c: 'u', ...bx };
  const base = { fd: Math.round((first.at - ev.t1) / 1e3), fk: first.k, ...bx };
  if (first.at > ev.t1) return { ...base, c: 'l', g: first.k === 'go' ? 'gate' : first.k };
  if (bo) return { ...base, c: 'y' };
  const fb = T.find(x => x.k !== 'busy'); // 바빠서 본 뒤 제때 다른 길이 건드렸으면 그 길로
  const x = first.k === 'busy' && !(fb && fb.at <= ev.t1) ? first : fb || first;
  return { ...base, ...pathOf(x, ev, D, P) };
}
const afterOf = (D, m, T0, P) => { const a = T0 - 60e3, b = T0 + P.afterMin * 60e3, w = t => t >= a && t <= b; return {
  chase: (D.chase || []).find(e => e.m === m && w(e.at)), wait: (D.waits || []).find(e => e.m === m && w(e.at)), drift: (D.drift || []).find(e => e.m === m && w(e.at)),
  ghost: (D.ghosts || []).find(g => g.market === m && w(g.at)), out: (D.outs || []).find(o => w(o.at) && !['buy', 'probe'].includes(o.reason)) }; };
function pathOf(x, ev, D, P) {
  switch (x.k) {
    case 'busy': return x.g.startsWith('x:') ? { c: 'g', g: x.g } : { c: 'b', g: x.g };
    case 'gate': return { c: 'g', g: x.g };
    case 'fast': return { c: 'f' };
    case 'buy': return { c: 'y' };
    case 'wait': return { c: 'w', g: x.w.out || 'open' };
    case 'chase': return { c: 'c' };
    case 'drift': return { c: 'w', g: 'dw' };
    case 'ghost': { const t = ghostTag(x.g); return t === 'dip' ? { c: 'w', g: 'dip' } : { c: 'g', g: t }; }
    case 'meet': return meetPath(x.p, ev, D, P);
    case 'go': {
      const p = (D.preds || []).find(q => q.src === 'TEAM' && q.market === ev.m && Date.parse(q.at) >= x.at && Date.parse(q.at) <= x.at + P.meetMin * 60e3);
      if (p) return meetPath(p, ev, D, P);
      const o = (D.outs || []).find(q => q.at >= x.at && q.at <= x.at + P.meetMin * 60e3);
      return { c: 'm', g: o ? String(o.reason).slice(0, 10) : 'nomeet' };
    }
    default: return { c: 'u' };
  }
}
// 회의 한 번: 점수(TEAM) → 도현(ZEN) → 승우(ACE) → 그 뒤 3분 안 🪝·대기 작전·⏱·👻·회의 결과
function meetPath(p, ev, D, P) {
  if (p.verdict !== 'BUY') return { c: 'm', g: 'score' };
  const same = s => (D.preds || []).find(q => q.src === s && q.at === p.at && q.market === ev.m), z = same('ZEN'), a = same('ACE');
  if (z && z.verdict !== 'BUY') return { c: 'm', g: z.codes?.[0] ? `zen:${String(z.codes[0]).slice(0, 16)}` : 'zen' };
  if (a && a.verdict !== 'BUY') return { c: 'm', g: 'ace' };
  if (!z && !a && p.ip?.pre) return { c: 'm', g: 'insp' }; // 🧭 v171 도현 2: 증명된 다인이 토론 전에 거름 (토론·승우 없음 → '다른 코인'이 아님)
  const f = afterOf(D, ev.m, Date.parse(p.at), P);
  if (f.chase) return { c: 'c' };
  if (f.wait) return { c: 'w', g: f.wait.out || 'open' };
  if (f.drift) return { c: 'w', g: 'dw' };
  if (f.ghost) { const t = ghostTag(f.ghost); return t === 'dip' ? { c: 'w', g: 'dip' } : { c: 'g', g: t }; }
  if (!z && !a) return { c: 'm', g: 'rank' }; // 점수는 넘었지만 토론은 다른 코인
  return { c: 'm', g: f.out ? String(f.out.reason).slice(0, 10) : 'none' };
}
// 샀는데 그때 아직 들고 있던 것: 거래 일지에 생기면 실제 %
export function realOf(e, trades) { const t = trades.find(x => x.market === e.m && Math.abs(openedOf(x) - e.bo) < 5e3 && fin(x.pct)); return t ? +t.pct.toFixed(2) : null; }

// ── 그때 샀다면 · 바닥에서 샀다면 (⚡ 그림자와 같은 채점)
export function surgePlan(ev, cfg, P = SD) {
  const sp = fin(ev.sp) ? ev.sp : P.spDef, px = ev.p1 * (1 + sp / 200);
  return { px, sp, ...fastPlan(px, ev.hi > 0 ? ev.hi : ev.p0, cfg) };
}
export function scoreSurge(ev, bars, cfg, rtOf, bias = 0) {
  const rt = roundTripPct(cfg), pl = surgePlan(ev, cfg), o = { m: ev.m, sp: pl.sp, stopPct: pl.stopPct, targetPct: pl.targetPct };
  const a = scoreFast({ ...o, at: ev.t1, px: pl.px }, bars, rt, rtOf, bias);
  if (!a) return null;
  const z = scoreFast({ ...o, at: ev.t0, px: ev.p0 * (1 + pl.sp / 200) }, bars, rt, rtOf, bias);
  return { n: a.net, xw: a.xw, n0: z ? z.net : null, sl: pl.stopPct };
}

// ── 카드: 곳마다 건수 · 비율 · 그때 샀다면 평균 · 실제(산 것) · 꼬리표 상위 2개 · 전체 평균(3시간 칸 t) · 바닥에서 (불가능)
export function surgeStats(list = surgeLog()) {
  const done = list.filter(e => e.c), av = xs => (xs.length ? +mean(xs).toFixed(2) : null), N = done.length;
  const rows = Object.keys(CAT).map(c => {
    const xs = done.filter(e => e.c === c), tg = {};
    if (!xs.length) return null;
    for (const e of xs) if (e.g) tg[e.g] = (tg[e.g] || 0) + 1;
    const rp = xs.filter(e => e.b && fin(e.rp)).map(e => e.rp), nn = xs.filter(e => fin(e.n)).map(e => e.n);
    return { c, n: xs.length, share: Math.round(xs.length / N * 100), net: av(nn), nN: nn.length, real: av(rp), rN: rp.length, bN: xs.filter(e => e.b).length,
      tags: Object.entries(tg).sort((a, b) => b[1] - a[1]).slice(0, 2), fd: c === 'l' ? av(xs.filter(e => fin(e.fd)).map(e => e.fd / 60)) : null };
  }).filter(Boolean).sort((a, b) => b.n - a.n);
  const sc = done.filter(e => fin(e.n)), b = meetStat(sc.map(e => ({ at: new Date(e.t1).toISOString(), d: e.n })), 3);
  const z = sc.filter(e => fin(e.n0)), lost = rows.filter(r => r.c !== 'y');
  return { n: N, wait: list.length - N, rows, top: lost[0] || null, all: { n: sc.length, net: av(sc.map(e => e.n)), m: b.m, t: b.t, h1: b.h1, h2: b.h2 }, floor: { n: z.length, net: av(z.map(e => e.n0)) } };
}
// 꼬리표 → 한국말 (짧게)
const BUSY_KO = { b: '회의 중', p: '결재·매수 대기', s: '회의 간격' }, BLK_KO = { brk: '브레이커', down: '빗썸 이상', disk: '저장 공간', kill: '새 매수 멈춤', btc: 'BTC 급락', br: '시장 폭', prot: '🛡 보호', max: '보유 한도', day: '하루 매수 한도', loss: '손실 한도', ai: 'AI 비용 한도', time: '시간', etc: '기타' };
const GH_KO = { aut: '🔬 부검 규칙', prot: '🛡 보호 장치', spr: '📏 호가÷손절', off: '🧭 유형 쉼', dip: '🔬 부검 눌림 안 옴', etc: '기타' };
const MT_KO = { score: '점수 미달', zen: '도현 관망', ace: '승우 관망', rank: '토론은 다른 코인', nomeet: '회의 안 열림', none: '이유 모름' };
const WT_KO = { exp: '안 내려옴', knife: '칼날', tmo: '반등 없음', late: '추격 한도', blk: '막힘', off: '🧭 쉼', repl: '새 작전', trim: '자리 없음', dsw: '⚙ 꺼짐', rm: '재회의 취소', fill: '가격 옴', open: '진행 중', dw: '⏱ 회의 가격 대기', dip: '🔬 부검 눌림' };
const LT_KO = { gate: '🚧 문턱', meet: '회의', busy: '바쁨', fast: '⚡ 그림자', wait: '대기 작전', chase: '🪝', drift: '⏱', ghost: '👻 규칙', buy: '매수' };
export function tagKo(c, g, riskKo = null) {
  if (!g) return '';
  if (c === 'b') return BUSY_KO[g] || g;
  if (c === 'g') return g.startsWith('x:') ? `매수 막힘(${BLK_KO[g.slice(2)] || g.slice(2)})` : TAG_KO[g] || GH_KO[g] || g;
  if (c === 'm') return g.startsWith('zen:') ? `도현 관망(${(riskKo && riskKo([g.slice(4)])) || g.slice(4)})` : MT_KO[g] || J.OUTCOME_LABEL[g]?.[0] || g;
  if (c === 'w') return WT_KO[g] || g;
  if (c === 'l') return LT_KO[g] || g;
  return g;
}

// ── 엔진 메서드 (Object.assign(Engine.prototype, …))
const modeOf = cfg => (cfg.mode === 'live' ? 'live' : cfg.mode === 'hand' ? 'hand' : 'dry');
export const methods = {
  // tick 이 1분 전체 시세(pollAll) 뒤에 부름: 새 시세마다 한 번 급등 찾기 → 기록 (요청 0 · 매매 시간만)
  surgeWatch(now = Date.now()) {
    try {
      const h = this.polls, last = h?.at?.(-1);
      if (!last || last.at === this.sdAt) return 0;
      this.sdAt = last.at;
      if (this.down || this.ph().phase !== 'trade') return 0;
      const hv = this.hourValues(now);
      if (!hv) return 0;
      const l = surgeLog(), lastT = {}, held = {}, ub = this.st.upBlock || {};
      for (const p of this.st.positions) held[p.market] = Math.min(held[p.market] ?? Infinity, +p.openedAt || 0); // 산 시각 (모르면 0 = 오래 전부터)
      for (const e of l) lastT[e.m] = Math.max(lastT[e.m] || 0, e.t1);
      // 오르기 전(t0 − 10분)부터 들고 있던 코인만 뺌: 그 안에 산 코인(일찍 잡은 오름)은 남겨 '샀음'으로 나눔
      const evs = surgeFind(h, hv, now, (m, t0) => isStable(m) || held[m] < t0 - SD.preMin * 60e3 || ub[m] > now || last.at - (lastT[m] || 0) < SD.coolMin * 60e3);
      if (!evs.length) return 0;
      const sv = this.wideSv && now - this.wideSv.at <= 10 * 60e3 ? this.wideSv : null;
      return logSurges(evs.map(e => { const hi = boxHi(h, e.m, e.t1), sp = sv?.list?.find(x => x.m === e.m)?.sp; return { m: e.m, t0: e.t0, t1: e.t1, p0: px8(e.p0), p1: px8(e.p1), ...(hi ? { hi: px8(hi) } : {}), ...(fin(sp) ? { sp: +sp.toFixed(3) } : {}) }; }));
    } catch { return 0; }
  },
  // 🎯 하나뿐인 새 기록 자리: 회의 중·결재 대기·회의 간격(지난 회의 3분 · 앞당긴 회의 5분)·매수 막힘 동안에도 선행 후보(업비트·바이낸스 leads)와
  //  박스 돌파 후보(boPre: 요청 없이 고르는 부분)를 계산해 { m, at, k } 만 남김. 15초에 한 번 · 요청 0 · 매매·회의는 그대로
  surgeBusy(now = Date.now()) {
    try {
      if (now - (this.sdBusyAt || 0) < SD.busySec * 1e3) return 0;
      this.sdBusyAt = now;
      const ph = this.ph();
      if (ph.phase !== 'trade' || this.down) return 0;
      let k = this.busy ? 'b' : this.st.pending ? 'p' : this.st.kill ? 'x' : '', c = this.st.kill ? 'kill' : '';
      if (!k && (now - this.st.lastCycle < 3 * 60e3 || now - (this.st.lastEarly || 0) < 5 * 60e3)) k = 's';
      if (!k) { const why = this.block(ph); if (why) { k = 'x'; c = blkCode(why); } }
      if (!k) return 0;
      const held = new Set(this.st.positions.map(p => p.market)), ub = this.st.upBlock || {}, ms = new Set();
      for (const [L, src] of [[this.up, 'upbit'], [this.bn, 'binance']]) {
        if (!L || this.cfg[src] === false) continue;
        const ws = this.wideSet?.[src];
        for (const l of L.leads(now)) if (l.market !== 'KRW-BTC' && !held.has(l.market) && !(ub[l.market] > now) && !(ws?.has(l.market) && l.n < WIDE.warmN)) ms.add(l.market);
      }
      if (this.polls?.length && now - this.polls.at(-1).at <= 90e3) for (const x of this.boPre(now)) if (!held.has(x.m)) ms.add(x.m);
      return logBusy([...ms].map(m => ({ m, k, ...(c ? { c } : {}) })), now);
    } catch { return 0; }
  },
  // 5분마다 (그림자 채점에서): 65분 지난 급등 나누기(요청 0, 3건) · 그때 샀다면 채점(1분봉 1번씩, 3건) · 들고 있던 산 것의 실제 결과 채움
  async surgeScore(now = Date.now()) {
    const l0 = surgeLog(), cl = sdDue(now, l0).slice(0, SD.perClass), op = l0.filter(e => e.b && e.rp == null && e.bo && now - e.bo <= SD.maxMin * 60e3);
    if (!cl.length && !op.length && !sdScoreDue(now, l0).length) return 0;
    const md = modeOf(this.cfg), D = surgeData(md, this.st.positions);
    for (const e of cl) Object.assign(e, surgeClass(e, D)); // 나누기는 요청 0 · 계산만이라 한 번에 30건 (급등이 몰려도 줄이 밀리지 않게) · 저장은 한 번
    for (const e of op) { const r = realOf(e, D.trades); if (r != null) e.rp = r; }
    if (cl.length || op.length) putS(l0);
    const due = sdScoreDue(now).slice(0, SD.perRun);
    if (!due.length) return cl.length;
    const rt = roundTripPct(this.cfg), rtOf = (m, sp) => J.roundTrip(this.cfg, m, sp), dB = costBias(J.trades().filter(t => (t.mode || 'dry') === md), rt, { fee2: 2 * this.cfg.feePct, rtOf }); // ⚡ 그림자와 같은 보정
    for (const e of due) {
      if (now - e.t1 > SD.maxMin * 60e3) { sdMark(e.t1, e.m, { x: 1 }); continue; } // 16시간 넘음: 나누기만
      try {
        const s = scoreSurge(e, normCandles(await this.api.candles(e.m, 1, 200, kstTo(Math.min(now, e.t1 + 130 * 60e3)))), this.cfg, rtOf, dB);
        if (!s) throw new Error('봉 모자람');
        sdMark(e.t1, e.m, s);
      } catch { sdMark(e.t1, e.m, (e.tr || 0) >= 1 ? { x: 1 } : { tr: (e.tr || 0) + 1 }); }
    }
    return cl.length + due.length;
  },
};
