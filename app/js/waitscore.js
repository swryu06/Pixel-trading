// ⏳ 대기 작전 채점 + 깊이 자동 조정 (⚙ waitTune, AI 0원)
//
// 대기 작전(st.waits: 눌림 'wait' · 돌파 'wbreak')을 세울 때마다 한 줄 (waitLog, 최근 200줄 · 작은 ASCII):
//   { id, at(세운 시각), m, kind('wait'|'wbreak'), px0(회의·결정 가격), entry(기다린 값), e0?(⏳ 절반 깊이로 옮기기 전 값),
//     stopPct, targetPct(그 값에 산다면: 성안 작전 계획 % · 없으면 도착 때 쓰는 코드 계획 blitzPlan %), exp(끝 시각),
//     src('zen' 회의가 세운 작전 · 'late' 회의 중 1% 넘게 올라 회의 가격 대기 · 'dw' ⏱ 회의 중 오른 코인 · 'ch' ⏱+🪝 추격 대기),
//     ln?(⏱ 작전 id: driftLog·chaseLog 가 이미 짝을 잼 → 여기선 결과만 남기고 채점 안 함), ns?(채점 안 함: ln · 스윙 · 계획 없음),
//     rt(그 코인 실제 왕복 %), atr, bn?(🪃 반등 확인 규칙), mt?(같은 회의에서 함께 세운 작전 묶음) }
//   결과: out — 'fill' 가격 옴(r: 그 뒤 결과 꼬리표) · 'buy' 실제로 삼(bAt·bPx) · 'exp' 안 옴 · 'knife' 칼날 · 'tmo' 닿고 반등 없음
//              · 'late' 추격 한도 넘음 · 'blk' 막힘 · 'off' 🧭 유형 쉼 · 'repl' 같은 코인 새 작전 · 'trim' 3개 넘음 · 'dsw' ⚙ 눌림 대기 꺼짐 · 'rm' 재회의로 취소
//         end(그 시각) · fp(그때 가격)
// 짝 채점 (작전이 끝나고 65분 뒤 · 1분봉 · 🪝 추격 짝과 같은 재시뮬 backtest.simTrade · 같은 실제 왕복 비용 · 같은 재시뮬 보정):
//   눌림: now(세울 때 px0 에 바로 샀다면) · half(px0 와 기다린 값의 가운데) · full(기다린 값) — 작전 시간 안에서
//         엔진과 같은 🪃 반등 확인 규칙(닿은 뒤 바닥에서 +max(0.15%, ATR×0.3), 10분, 칼날 ATR×1.5, 0.3% 넘게 올라가면 추격 금지)을 1분봉으로
//         (⚙ dipBounce 끔이면 닿으면 삼) · 닿음은 그 값을 0.03% 넘게 뚫어야 (🔬 부검 눌림과 같은 기준) · 못 사면 정확히 0
//         봉 안 순서를 모르면 안 사는 쪽(새 저점 먼저 · 칼날 먼저)으로 · 체결 봉의 고점은 체결 전일 수 있어 종가까지만
//   돌파: now · full(그 값을 넘으면 삼, 0.5% 넘게 뛰어넘은 봉이면 추격 금지라 0)
//   real: 실제로 산 값·시각으로 같은 재시뮬 (안 샀으면 0). dh = half − now · df = full − now. 16시간 넘게 못 한 줄은 버림
//   (치우침: 도착 때 리스크 팀·승우 결재는 재현 못 함 → 모든 칸이 '결재 났다면'. 1분봉이라 8초 시세보다 반등 체결이 조금 늦거나 이를 수 있음 — 칸끼리는 같음)
// ⏳ 깊이 자동 조정: 회의가 세운 눌림 작전(src zen)만. half − full 을 코인 판(같은 코인 60분 안, 이어지면 계속)·같은 회의로 묶은 평균으로
//   묶음 15개↑ · 평균 ≥ +0.03%p · t ≥ 2 · 시간 순 앞·뒤 절반 모두 + 이면 후보 → 후보가 된 뒤 36시간 지나서 세운 작전 묶음 10개도 평균 ≥ +0.03%p · t ≥ 2 일 때만 절반 깊이
//   (채점마다 다시 보니 한 번만 보는 시험보다 우연히 켜지기 쉬움. 확인을 36시간 뒤 작전으로만 하는 건 몇 시간~하루 이어지는 장 흐름이 두 시험을 같이 통과시키지 않게:
//    무작위 세계(코인·회의·장 흐름 잡음 공유) 잘못 켜짐 — 흐름 30분 400~1600줄 0~1% · 흐름 6시간 400·800줄 0~1% · 24시간 400줄 2%, 800줄은 8%
//    (하루 넘게 이어지는 흐름은 진짜 차이와 구별이 어려움 · ⚙ 눌림 대기 기본 꺼짐) · 진짜 +0.3%p 면 600줄에 약 80% 켬)
//   켠 뒤엔 평균 > 0 · t ≥ 1 인 동안 유지 (저장 'waitTune': { on, at } 또는 후보 { c: 후보가 된 때 마지막 줄 시각 })
//   now 는 카드에 보여 주기만 (회의가 기다리라 한 작전을 바로 사기로 바꾸지 않음). 기록이 얇으면 오늘 그대로(끝까지)
import { refOk, refWhy, RF_SAY } from './labrf.js'; // 🧮 v228.92 증명 심판
import { load, save } from './store.js';
import { simTrade } from './backtest.js';
import { barMs, nowBars, driftLog } from './entry.js';
import { AUT } from './autopsy.js';
import { SCALP } from './sim.js';
import { roundTrip } from './journal.js';
import { BOUNCE, bounceNeed, waitPlan } from './engine-rules.js';

export const WS = { keep: 200, scoreMin: 65, maxMin: 16 * 60, perRun: 3, epMin: 60, half: 0.5, minC: 15, gain: 0.03, t: 2, holdT: 1, last: 200, buyMin: 30, freshC: 10, gapH: 36 };
const fin = Number.isFinite, r3 = x => +(+x).toFixed(3), mean = xs => xs.reduce((s, x) => s + x, 0) / xs.length;
const uid6 = () => Math.random().toString(36).slice(2, 8);

export const waitLog = () => load('waitLog', []);
// 채점 못 한 채 16시간 지난 줄은 버림 (채점 안 하는 줄 ns · 채점된 줄은 200줄 안에서 둠)
const keepRow = (e, now) => e.ns || fin(e.now) || now - e.at <= WS.maxMin * 60e3;
function put(l, now = Date.now()) { save('waitLog', l.filter(e => keepRow(e, now)).slice(-WS.keep)); }
export function logWait(e, now = Date.now()) { put([...waitLog(), e], now); }

// 작전의 손절·목표 %: 성안 작전 계획(waitPlan 과 같은 검사) → 없으면 세울 때 코드 계획(w.pp) → 없으면 null
export function planPct(w) {
  const pl = waitPlan(w, 100);
  if (pl) return [r3(100 - pl.stop_price), r3(pl.target_price - 100)];
  return Array.isArray(w?.pp) && w.pp[0] > 0 && w.pp[1] > 0 ? [w.pp[0], w.pp[1]] : null;
}
export const waitSrc = w => (w.dw ? (driftLog().find(x => x.id === w.dw)?.ch ? 'ch' : 'dw') : w.approved ? 'late' : 'zen');

// ── ⏳ 깊이 자동 조정 관문
// 묶음: 같은 코인 바로 앞 줄과 60분 안(이어지면 계속) · 같은 회의(mt) → 하나. 돌려줌: 묶음 평균(시간 순)
export function waitClusters(rows, val) {
  const par = rows.map((_, i) => i), f = i => (par[i] === i ? i : (par[i] = f(par[i]))), u = (a, b) => { par[f(a)] = f(b); };
  const idx = rows.map((_, i) => i).sort((a, b) => rows[a].at - rows[b].at), last = {}, mt = {};
  for (const i of idx) {
    const r = rows[i], p = last[r.m];
    if (p != null && r.at - rows[p].at < WS.epMin * 60e3) u(i, p);
    last[r.m] = i;
    if (r.mt) { if (mt[r.mt] != null) u(i, mt[r.mt]); else mt[r.mt] = i; }
  }
  const g = new Map();
  for (const i of idx) { const k = f(i); if (!g.has(k)) g.set(k, { t: rows[i].at, xs: [] }); g.get(k).xs.push(val(rows[i])); }
  return [...g.values()].sort((a, b) => a.t - b.t).map(c => mean(c.xs));
}
// 묶음 평균들 → { m, mean, t(한쪽 표본 t), h1, h2(시간 순 앞·뒤 절반 평균) }
export function clStat(ms) {
  const m = ms.length;
  if (!m) return { m: 0, mean: null, t: null, h1: null, h2: null };
  const mu = mean(ms), sd = m > 1 ? Math.sqrt(ms.reduce((s, x) => s + (x - mu) ** 2, 0) / (m - 1)) : 0, h = Math.floor(m / 2);
  const t = m < 2 ? 0 : sd > 1e-9 ? Math.max(-99, Math.min(99, mu / (sd / Math.sqrt(m)))) : mu > 1e-9 ? 99 : mu < -1e-9 ? -99 : 0;
  return { m, mean: r3(mu), t: +t.toFixed(2), h1: h ? r3(mean(ms.slice(0, h))) : null, h2: r3(mean(ms.slice(h))) };
}
export const tuneRows = (list = waitLog()) => list.filter(e => e.kind === 'wait' && e.src === 'zen' && fin(e.half) && fin(e.full)).slice(-WS.last);
// 지금 깊이: { on(절반 깊이), dep('half'|'full'), s(묶음 통계), why }. 켜짐/꺼짐이 바뀌면 저장 (작은 ASCII)
export function waitTune(cfg, list = waitLog(), now = Date.now()) {
  const shut = () => { const x = load('waitTune', {}); if (x.on || x.c) save('waitTune', {}); }, base = { on: false, dep: 'full' };
  if (cfg?.waitTune === false) { shut(); return { ...base, why: '⚙에서 꺼짐 (끝까지 기다림)' }; }
  if (cfg?.mode === 'hand') { shut(); return { ...base, why: '직접 주문 모드는 안 씀' }; }
  const rows = tuneRows(list), d = e => e.half - e.full, s = clStat(waitClusters(rows, d)), st = load('waitTune', {}), was = !!st.on, sg = v => `${v > 0 ? '+' : ''}${v}`;
  const stat = `묶음 ${s.m}개 절반−끝까지 ${s.m ? `${sg(s.mean)}%p · t ${s.t}` : '—'}`, good = x => x.mean >= WS.gain - 1e-9 && x.t >= WS.t;
  if (was) {
    if (s.m >= 2 && s.mean > 0 && s.t >= WS.holdT) return { on: true, dep: 'half', s, why: `${stat} (켜짐 유지: 평균 > 0 · t ≥ ${WS.holdT})` };
    save('waitTune', {}); return { ...base, s, why: `${stat} → 끝까지로 돌아감` };
  }
  const pass = s.m >= WS.minC && good(s) && s.h1 > 0 && s.h2 > 0, lastAt = rows.length ? Math.max(...rows.map(e => e.at)) : 0;
  if (!pass) {
    if (st.c) save('waitTune', {});
    return { ...base, s, why: s.m < WS.minC ? `${stat} (${WS.minC}개부터 판단)` : `${stat} · 앞 ${s.h1 == null ? '—' : sg(s.h1)} · 뒤 ${sg(s.h2)} (평균 ≥ +${WS.gain} · t ≥ ${WS.t} · 앞뒤 모두 + 일 때만)` };
  }
  if (!st.c) { save('waitTune', { c: lastAt }); return { ...base, s, cand: 1, why: `${stat} · 앞뒤 모두 + → ${WS.gapH}시간 뒤 새 작전 ${WS.freshC}묶음으로 한 번 더 확인` }; }
  const f = clStat(waitClusters(rows.filter(e => e.at > st.c + WS.gapH * 3600e3), d)); // 후보가 된 뒤 36시간 지나 세운 작전만 (같은 장 흐름이 두 시험을 같이 통과시키지 않게)
  if (f.m < WS.freshC) return { ...base, s, f, cand: 1, why: `${stat} → 확인 중: ${WS.gapH}시간 뒤 새 작전 ${f.m}/${WS.freshC}묶음` };
  if (!good(f)) { save('waitTune', { c: lastAt }); return { ...base, s, f, cand: 1, why: `${stat} · 새 ${f.m}묶음 ${sg(f.mean)}%p · t ${f.t} (확인 못 함 → 다시 ${WS.freshC}묶음)` }; }
  if (!refOk('waitTune', { t: f.t, df: (f.m || 0) - 1, n: f.m, h: [s.h1, s.h2] }, { ko: '⏳ 절반 깊이 대기', now })) return { ...base, s, f, cand: 1, ref: 1, why: `${stat} · ${refWhy('waitTune') || RF_SAY}` }; // 🧮 v228.92 심판 보류 → 후보 그대로
  save('waitTune', { on: 1, at: now });
  return { on: true, dep: 'half', s, f, why: `${stat} · 앞 ${sg(s.h1)} · 뒤 ${sg(s.h2)} · 새 ${f.m}묶음 ${sg(f.mean)}%p · t ${f.t}` };
}

// ── 작전을 세울 때 (엔진 addWaits): 회의 눌림 작전이면 ⏳ 절반 깊이(켜졌을 때) → 한 줄. w 에 wl(줄 id)·e0 를 붙임. 돌려줌: 옮겼으면 true
//  절반 깊이: entry = px0 − (px0 − entry) × 0.5 · 성안 계획(손절·목표 가격)은 같은 % 로 옮김 (도착 때 waitPlan 이 체결가 기준으로 다시 잼)
export function waitNew(w, cfg, { mt = 0, now = Date.now(), gate = null } = {}) {
  try {
    const kind = w.kind === 'breakout' ? 'wbreak' : 'wait', src = waitSrc(w), px0 = +w.ref;
    let moved = false;
    if (kind === 'wait' && src === 'zen' && w.scalp && px0 > w.entry && (gate || waitTune(cfg, undefined, now)).on) {
      const e0 = w.entry, e1 = +(px0 - (px0 - e0) * WS.half).toPrecision(8), k = e1 / e0;
      w.e0 = e0; w.entry = e1; w.dropPct = +((1 - e1 / px0) * 100).toFixed(2);
      if (w.plan) w.plan = { ...w.plan, stop_price: +(w.plan.stop_price * k).toPrecision(8), target_price: +(w.plan.target_price * k).toPrecision(8) };
      moved = true;
    }
    const pp = planPct(w), sp = Array.isArray(w.pp) && fin(w.pp[2]) ? w.pp[2] : 0, id = uid6();
    const ns = !!w.dw || !w.scalp || !pp || !(px0 > 0 && w.entry > 0 && w.expiresAt > 0);
    const row = { id, at: w.setAt || now, m: w.market, kind, px0: fin(px0) ? px0 : null, entry: w.entry, ...(moved ? { e0: w.e0 } : {}), stopPct: pp?.[0] ?? null, targetPct: pp?.[1] ?? null, exp: w.expiresAt,
      src, ...(w.dw ? { ln: w.dw } : {}), ...(ns ? { ns: 1 } : {}), rt: roundTrip(cfg, w.market, sp), atr: +(+w.atrPct || 0.4).toFixed(3), ...(kind === 'wait' && cfg?.dipBounce !== false ? { bn: 1 } : {}), ...(mt ? { mt } : {}), ...(w.sh ? { sh: 1 } : w.dwl ? { dwl: 1 } : {}) }; // 🚀⑥ sh 그림자 눌림 · dwl 증명 뒤 실전
    w.wl = id; logWait(row, now);
    return moved;
  } catch { return false; }
}
// 결과 (처음 한 번만 · 'fill' 의 꼬리표 r 은 같은 줄에). r: 엔진 recheck 꼬리표 (entryoff → 'off', block → 'blk')
export function waitEnd(id, out, at = Date.now(), px = null, r = null) {
  if (!id) return false;
  const l = waitLog(), e = l.find(x => x.id === id);
  if (!e || e.out) return false;
  e.out = out; e.end = at; if (px > 0) e.fp = px; if (r) e.r = String(r).slice(0, 12);
  put(l, at); return true;
}
export const outOf = tag => (tag === 'entryoff' ? 'off' : tag === 'block' ? 'blk' : 'fill');
// 재확인이 끝난 뒤 꼬리표 (엔진 waitHit: 가격이 오면 먼저 'fill' → 재확인 안에서 바로 사면 그 사이 'buy' 로 바뀜). 🧭 쉼·막힘이면 결과도 그것으로
export function waitTag(id, tag) {
  const l = waitLog(), e = id && l.find(x => x.id === id);
  if (!e || !['fill', 'buy'].includes(e.out) || e.r) return false;
  e.r = String(tag ?? 'none').slice(0, 12);
  if (e.out === 'fill') e.out = outOf(tag);
  put(l, e.end || Date.now()); return true;
}
// 대기 작전으로 실제로 삼 (엔진 approve: via 'wait'·'wbreak'): 같은 코인 · 가격이 온 줄 중 30분 안 가장 최근 (재확인 중이거나 결재 뒤 매수)
export function waitBuy(m, at, px) {
  const l = waitLog(), e = [...l].reverse().find(x => x.m === m && x.out === 'fill' && !x.bAt && at - x.end <= WS.buyMin * 60e3);
  if (!e || !(px > 0)) return false;
  e.out = 'buy'; e.bAt = at; e.bPx = px; put(l, at); return true;
}

// ── 짝 채점
// 언제 채점할 수 있나: 작전 끝(반등 확인 10분까지) · 실제로 산 시각 중 늦은 것 + 65분
export const dueAt = e => Math.max(e.end || 0, e.exp + BOUNCE.maxMin * 60e3, e.bAt || 0) + WS.scoreMin * 60e3;
export const waitDue = (now = Date.now()) => waitLog().filter(e => !e.ns && e.out && e.out !== 'blk' /* 🚀② 막혀서 못 산 시도는 채점 안 함 */ && !fin(e.now) && now >= dueAt(e) && now - e.at <= WS.maxMin * 60e3);
// 1분봉 요청 끝 시각: 반등 확인 끝 + 62분 (실제로 산 시각 + 62분이 더 늦으면 그것)
export const waitTo = (e, now = Date.now()) => Math.min(now, Math.max(e.exp + (BOUNCE.maxMin + 62) * 60e3, (e.bAt || 0) + 62 * 60e3));
const sorted = bars => (bars || []).filter(b => b && fin(barMs(b))).sort((a, b) => barMs(a) - barMs(b));
// 눌림 체결 (L = 기다린 값): { px, b(체결 봉) } | null(못 삼). bn 이면 🪃 반등 확인, 아니면 닿으면 삼
export function dipFill(e, bars, L) {
  const xs = sorted(bars).filter(b => barMs(b) >= e.at), thru = L * (1 - AUT.dipThru / 100), knife = L * (1 - 1.5 * (e.atr || 0.4) / 100);
  if (!e.bn) {
    const b = xs.find(x => barMs(x) < e.exp && x.low <= thru);
    if (!b) return null;
    const px = Math.min(b.open, L);
    return px < knife ? null : { px, b };
  }
  const need = bounceNeed({ atrPct: e.atr }), lateLv = L * (1 + BOUNCE.maxAbovePct / 100), go = (px, b) => (px > lateLv ? null : { px, b });
  let t0 = null, low = Infinity;
  for (const b of xs) {
    const t = barMs(b);
    if (t0 == null) {
      if (t >= e.exp) return null;
      if (b.low > thru) continue;
      t0 = t; low = b.low;
      if (low < knife) return null;
      const th = low * (1 + need / 100);
      if (b.close >= th) return go(th, b); // 닿은 봉 안 반등: 종가가 바닥보다 need 넘게 위면 (종가는 바닥 뒤)
      continue;
    }
    if (t - t0 > BOUNCE.maxMin * 60e3) return null; // 닿은 뒤 10분 반등 없음
    const th = low * (1 + need / 100);
    if (b.open >= th) return go(b.open, b);
    if (b.low < low) { // 새 저점이 먼저라고 봄 (안 사는 쪽)
      low = b.low;
      if (low < knife) return null;
      const th2 = low * (1 + need / 100);
      if (b.close >= th2) return go(th2, b);
      continue;
    }
    if (b.high >= th) return go(th, b);
  }
  return null;
}
// 돌파 체결: 작전 시간 안에 그 값을 넘은 첫 봉 (시가가 이미 위면 시가). 0.5% 넘게 뛰어넘었으면 추격 금지라 못 삼
export function boFill(e, bars, L) {
  const b = sorted(bars).find(x => barMs(x) >= e.at && barMs(x) < e.exp && x.high >= L);
  if (!b) return null;
  const px = Math.max(b.open, L);
  return px > L * (1 + SCALP.chasePct / 100) ? null : { px, b, bo: 1 };
}
export function scoreWait(e, bars, rtPct, bias = 0) {
  if (!(e?.px0 > 0 && e.stopPct > 0 && e.targetPct > 0)) return null;
  const p = { stopPct: e.stopPct, targetPct: e.targetPct, rtPct }, net = r => r3(r.pct - ((e.rt ?? rtPct) - rtPct) - bias);
  const r0 = simTrade(nowBars(bars, e.px0, e.at), e.px0, e.at, p); // 세운 시각이 든 봉은 그 값~종가로 자름 (🪝 짝과 같음)
  if (!r0) return null;
  const now = net(r0);
  // 체결 봉: 시가 = 체결가 · 눌림은 고점이 체결 전일 수 있어 종가까지만, 저점은 그대로 (닿은 뒤 반등 전 바닥) · 돌파는 고점이 넘은 뒤라 그대로,
  //  저점은 넘기 전일 수 있어 체결가~종가로 자름 (바로 칸의 nowBars 와 같게: 넘기 전 눌림으로 바로 손절되지 않게)
  const arm = f => { if (!f) return 0; const fb = { ...f.b, open: f.px, ...(f.bo ? { low: Math.min(f.px, f.b.close) } : { high: Math.max(f.px, f.b.close) }) }, r = simTrade(bars.map(b => (b === f.b ? fb : b)), f.px, barMs(f.b), p); return r ? net(r) : null; };
  const real = e.bAt && e.bPx > 0 ? (r => (r ? net(r) : null))(simTrade(nowBars(bars, e.bPx, e.bAt), e.bPx, e.bAt, p)) : 0;
  if (e.kind === 'wbreak') {
    const full = arm(boFill(e, bars, e.entry));
    if (full == null || real == null) return null;
    return { now, full, df: r3(full - now), real };
  }
  const Lf = e.e0 || e.entry, Lh = e.px0 - (e.px0 - Lf) * WS.half, full = arm(dipFill(e, bars, Lf)), half = arm(dipFill(e, bars, Lh));
  if (full == null || half == null || real == null) return null;
  return { now, half, full, dh: r3(half - now), df: r3(full - now), real };
}
// 채점 저장 (봉이 모자라 못 하면 그 줄 버림 · 🪝 짝과 같음)
export function saveWaitScore(id, r, now = Date.now()) {
  const l = waitLog(), e = l.find(x => x.id === id);
  if (!e) return;
  if (!r) { put(l.filter(x => x !== e), now); return; }
  Object.assign(e, r); put(l, now);
}

// ── 카드
export function waitStats(list = waitLog()) {
  const own = list.filter(e => !e.ln), av = xs => (xs.length ? +mean(xs).toFixed(2) : null), cnt = (...ks) => own.filter(e => ks.includes(e.out)).length;
  const dip = own.filter(e => e.kind === 'wait' && fin(e.now) && fin(e.half)), bo = own.filter(e => e.kind === 'wbreak' && fin(e.now) && fin(e.full));
  return { n: own.length, link: list.length - own.length, came: own.filter(e => e.fp > 0 && ['fill', 'buy', 'off', 'blk'].includes(e.out)).length, buy: cnt('buy'), exp: cnt('exp'), cut: cnt('knife', 'tmo', 'late'),
    open: own.filter(e => !e.out).length, wait: own.filter(e => !e.ns && e.out && !fin(e.now)).length,
    dip: { n: dip.length, now: av(dip.map(e => e.now)), half: av(dip.map(e => e.half)), full: av(dip.map(e => e.full)), real: av(dip.map(e => e.real)) },
    bo: { n: bo.length, now: av(bo.map(e => e.now)), full: av(bo.map(e => e.full)), real: av(bo.map(e => e.real)) } };
}
