// 🎓 v215 유진 공부 순환 — 엔진에 붙는 부분 (시험대 돌리기 · 실전 관문 · 오답노트 · 카드) · 코드 · AI 0원 · 새 요청 0
//  공부: 하루 한 번 (20시간마다) · 화면이 켜져 있고 회의·주문 중이 아닐 때만 · 30ms 조각으로 나눠 (받아 둔 5분봉 90일 중 최근 28일 + 15분봉)
//  실전 관문: deskEval 이 가족을 센 뒤 한 번 부름 (승급 변형 표 더하기 · 필터·오답노트로 표 빼기) · 매수 관문은 하나도 안 풂
//  자세한 규칙: deskstudy.js 맨 위
import { lsHold } from './loadshed.js'; // 🪶 v228.276 서버가 느리면 공부를 미룸
import { load, save } from './store.js';
import * as J from './journal.js';
import { costOf } from './slippage.js';
import { barFams, techOk } from './desktechx.js';
import { DT_BY, DT_BAR, DTP } from './desktech.js';
import { CC, unpack } from './chartcache.js';
import {
  SB, SB_ITEMS, SB_BY, SB_FILTERS, SB_VARS, SB_TECH5, VAR_HIT, ST_KO, CAUSE,
  sbNorm, sbDay, benchGen, runSliced, learnSet, filterExam, varExam, applyExam, liveStep, examDue, staleStep, capPasses,
  studyGate, snapCauses, autopsyOf, dwStep, topCause, ctxBuilder, mergeCols, lowVolAt, decoupledOf, kstDay, weightOf,
} from './deskstudy.js';

const fin = Number.isFinite;
const r3 = x => +(+x).toFixed(3);
const nm = m => String(m || '').replace(/^KRW-/, '');
const pc = v => (fin(v) ? `${v > 0 ? '+' : ''}${(+v).toFixed(2)}%` : '—');
const id0 = s => String(s ?? '');

// 받아 둔 봉 중 fromMin(분) 뒤가 든 조각만 읽음 (1년치 통째로 안 읽음) · 조각 정보가 없으면 예전처럼 통째로
export async function loadSince(cc, m, u, fromMin, now = Date.now()) {
  const x = cc?.meta?.(m, u);
  if (x?.n && Array.isArray(x.ch) && cc.kv?.getMany) {
    const chs = x.ch.filter(c => (c + 1) * u * CC.chunk > fromMin); if (!chs.length) return null;
    const ks = chs.map(c => `${m}|${u}|${c}`), got = await cc.kv.getMany(ks), S = unpack(ks.map(k => got[k]).filter(Boolean));
    return S.n ? Object.assign(S, { m, u }) : null;
  }
  return cc?.load ? cc.load(m, u, now, false) : null;
}

export const sbLoad = () => { try { return sbNorm(load(SB.key, null)); } catch { return sbNorm(null); } };

export const methods = {
  deskSB() { return (this.dsb ||= sbLoad()); },
  deskSBSave(now = Date.now(), force = false) {
    if (this.deskRO?.()) return false;
    if (!force && now - (this.dsbSavedAt || 0) < 30e3) { this.dsbDirty = true; return false; }
    this.dsbSavedAt = now; this.dsbDirty = false;
    const s = this.deskSB(); s.aut = s.aut.slice(-SB.autKeep); s.hist = (s.hist || []).slice(-40);
    const ks = Object.keys(s.snaps); if (ks.length > 200) for (const k of ks.slice(0, ks.length - 200)) delete s.snaps[k];
    try { save(SB.key, s); } catch { /* 기록만 */ }
    return true;
  },
  // 쉴 때만 공부: 화면 켜짐 · 회의(busy) · 주문(codeIn · 데스크 매수 · 빠른 돌파) 중 아님 · 쉬는 시간 아님
  deskStudyIdle() {
    try {
      if (typeof document !== 'undefined' && document.visibilityState && document.visibilityState !== 'visible') return false;
      if (this.busy || this.codeIn || this.dkBuying || this.fastIn || this.dsbHold) return false;
      if (this.ph?.().phase === 'off') return false;
      return true;
    } catch { return false; }
  },
  // 데스크 틱(5초)마다 · 가벼운 일만 · 무거운 공부는 따로 (기다리지 않음)
  deskStudyTick(now = Date.now()) {
    if (this.deskRO?.()) return null;
    const s = this.deskSB();
    for (const w of s.watch || []) { const px = this.prices?.[w.m]; if (px > 0 && now <= w.until) w.hi = Math.max(w.hi || 0, px); }
    if (now - (this.dsbAutAt || 0) >= 60e3) { this.dsbAutAt = now; try { this.deskAutopsyTick(now); } catch { /* 다음 분 */ } }
    if (now - (this.dsbCtxAt || 0) >= 30e3 && !this.dsbCtxBusy && this.deskStudyIdle() && !lsHold('ctx', now)) { this.dsbCtxAt = now; this.dsbCtxBusy = true; Promise.resolve(this.deskCtxStep(now)).catch(() => null).finally(() => { this.dsbCtxBusy = false; }); }
    if (!this.dsbRun && now - (s.runAt || 0) >= SB.runMs && now - (this.dsbTry || 0) >= 30 * 60e3 && this.deskStudyIdle()) {
      this.dsbTry = now; this.dsbRun = true;
      Promise.resolve(this.deskStudyRun(now)).catch(e => { this.log?.(`🎓 유진 공부 실패: ${e?.message || e}`); return null; }).finally(() => { this.dsbRun = false; });
    }
    if (this.dsbDirty) this.deskSBSave(now);
    return true;
  },
  // 코인 하나 문맥 (1시간·4시간 추세 · 장세): 받아 둔 15분봉 + 지금 받은 15분봉 · 코인마다 10분에 한 번
  async deskCtxStep(now = Date.now()) {
    const all = this.deskAll ? this.deskAll() : (this.deskS?.().coins || []), X = (this.dsbCtx ||= {});
    for (const k of Object.keys(X)) if (!all.includes(k)) delete X[k];
    const m = all.find(c => !(now - (X[c]?.at || 0) < 10 * 60e3)); if (!m) return null;
    let A = null; try { A = await loadSince(this.yrCache, m, 15, Math.floor(now / 60e3) - 2000 * 15, now); } catch { A = null; } // 끝 2000봉이 든 조각만
    const B = this.dkBars?.[m]?.[15]?.S || null, S = mergeCols(A?.n ? { ...A, u: 15 } : null, B?.n ? B : null, 2000);
    if (!(S.n >= 200)) { X[m] = { at: now, tr1: null, tr4: null, tr: null, rg: null }; return m; }
    const E = Math.floor(now / 60e3);
    X[m] = { at: now, ...ctxBuilder(S)(E) };
    return m;
  },
  // 📚📝 시험대 돌리기 (하루 한 번)
  async deskStudyRun(now = Date.now(), o = {}) {
    const s = this.deskSB(), cc = this.yrCache, all = o.coins || (this.deskAll ? this.deskAll() : (this.deskS?.().coins || []));
    // 🔧 v215 검사: 코인 하나씩 (필요한 조각만 읽음 → 계산 → 놓음) · 메모리를 한꺼번에 많이 안 씀
    const idle = o.idle || (() => this.deskStudyIdle()), stop = () => !this.deskOn?.() || !!this.deskRO?.();
    const lnFrom = now - (SB.examDays + SB.learnDays) * 86400e3, f5 = Math.floor(lnFrom / 60e3) - (DTP.warm200 + 20) * 5, f15 = Math.floor(lnFrom / 60e3) - 16 * 1440;
    const trades = []; let res = null;
    for (const m of all.slice(0, SB.coinMax)) { // 🎯 v226.24 고침: 감시 코인 15개 다 (예전 14 · 15번째 코인이 빠졌음)
      if (stop()) return null;
      let S5 = null, S15 = null;
      try { S5 = o.bars?.[m]?.S5 || await loadSince(cc, m, 5, f5, now); } catch { S5 = null; }
      if (!S5?.n) continue;
      try { S15 = o.bars?.[m]?.S15 || await loadSince(cc, m, 15, f15, now); } catch { S15 = null; }
      let cost = null; try { cost = costOf(m, this.cfg, { book: false }); } catch { cost = null; }
      const one = { [m]: { S5: { ...S5, u: 5 }, ...(S15?.n ? { S15: { ...S15, u: 15 } } : {}), cost } };
      S5 = S15 = null;
      const r = await runSliced(benchGen(one, { now }), { idle, stop, ...(o.sched ? { sched: o.sched } : {}), ...(o.clock ? { clock: o.clock } : {}) });
      if (!r) return null;
      res = r; for (const x of r.trades) trades.push(x);
    }
    if (!res) { const r = benchGen({}, { now }).next(); res = r.value; }
    return this.deskStudyApply({ ...res, trades }, now);
  },
  // 시험 결과 → 승급 · 벤치 (순수 계산은 deskstudy.js)
  deskStudyApply(res, now = Date.now()) {
    const s = this.deskSB(), T = res.trades || [], set = learnSet(T), done = { n: 0, pass: [], bench: [] };
    // 기술 시험 기대 (순위 카드용 · 전체 코인)
    for (const id of SB_TECH5) { const e = varExam(T, id); s.tech[id] = { n: e.exam.n, m: e.exam.m, t: e.exam.t, ln: e.learn.n, lm: e.learn.m }; }
    // 🎈 펌핑 필터: 데스크 그림자 줄 (신호 때 적은 sx.dc) · 시험 = 최근 7일
    let shadow = []; try { shadow = (this.deskL?.().rows || []).filter(r => fin(r.net) && r.sx && (r.sx.dc === 0 || r.sx.dc === 1)).map(r => ({ m: r.m, id: 'desk', t: r.t, r: r.net, ex: r.t >= res.exFrom ? 1 : 0, dc: r.sx.dc })); } catch { shadow = []; }
    // 시험 먼저 다 보고 → 🔧 v215 검사: 한 번 공부에 새 합격은 최대 SB.passMax 개 (t 큰 순) · 반무게 이상 변형은 최대 SB.varLiveMax 개
    const exs = [];
    for (const x of SB_ITEMS) {
      const it0 = s.items[x.id]; if (!examDue(it0, now)) continue;
      exs.push({ x, it0, ex: x.kind === 'filter' ? (x.id === 'f_dc' ? filterExam(shadow, 'f_dc', null) : filterExam(T, x.id, set)) : varExam(T, x.id) });
    }
    capPasses(exs, s.items);
    for (const { x, it0, ex } of exs) {
      let { it, change } = applyExam(it0, ex, now);
      if (x.id === 'f_dc') { const r = staleStep(it, ex, now); it = r.it; change ||= r.change; } // 🎈 온무게면 걸린 신호가 그림자에 안 남음 → 1주 판정 못 하면 반무게로
      s.items[x.id] = it; done.n++;
      if (change === 'pass') done.pass.push(x.id); else if (change === 'bench') done.bench.push(x.id);
      if (change) s.hist.push({ at: now, id: x.id, k: change, why: ex.why });
    }
    s.runAt = now; s.runN = (s.runN || 0) + 1; s.lastRun = { at: now, trades: T.length, exam: T.filter(x => x.ex === 1).length, coins: new Set(T.map(x => x.m)).size };
    sbDay(s, now, 'study', done.n); if (done.pass.length) sbDay(s, now, 'pass', done.pass.length); if (done.bench.length) sbDay(s, now, 'bench', done.bench.length);
    this.dsbVar = null; this.deskSBSave(now, true);
    const ko = id => `${SB_BY[id]?.emoji || ''} ${SB_BY[id]?.ko || id}`;
    this.ui?.say?.('DESK', `🎓 유진 공부: 시험 ${done.n}개${done.pass.length ? ` · 합격 ${done.pass.map(ko).join(', ')} (반무게부터)` : ''}${done.bench.length ? ` · 벤치 ${done.bench.length}개` : ''} · 최근 7일은 배우기에 안 씀`);
    return done;
  },
  // 실전 문맥 (지금 · 닫힌 봉만)
  deskStudyCtx(m, now = Date.now()) {
    const X = this.dsbCtx?.[m], fresh = X && now - X.at <= 30 * 60e3 ? X : {};
    const B = this.dkBars?.[m] || {}, S5 = B[5]?.S, S1 = B[1]?.S;
    let dc = null; try { dc = decoupledOf([this.up?.h, this.bn?.h].filter(Boolean), m, now); } catch { dc = null; }
    let late = null; if (S5?.n) { const px = this.prices?.[m]; if (px > 0) late = r3((px / S5.c[S5.n - 1] - 1) * 100); }
    return { tr1: fresh.tr1 ?? null, tr4: fresh.tr4 ?? null, tr: fresh.tr ?? null, rg: fresh.rg ?? null, lv5: S5?.n ? lowVolAt(S5, S5.n - 1) : null, lv1: S1?.n ? lowVolAt(S1, S1.n - 1) : null, dc, late };
  },
  // 승급 변형 표: 이 코인 기술 신호 중 변형 조건에 맞고 (줄인 시험 기대 > 0) 막 닫힌 봉 → { A, D, E } (표마다 sx = 시험대 id)
  deskStudyVars(m, now, hits = [], ask = 0, ctx = {}) {
    const s = this.deskSB(), out = { A: [], D: [], E: [] };
    const live = SB_VARS.filter(v => weightOf(s.items[v.id]) > 0); if (!live.length || !hits.length) return out;
    // 🔧 v215 검사: 원래 기술이 이 코인에서 검증 통과 · 잠금 안일 때만 (검증에 떨어진 기술을 뒷문으로 넣지 않음) · 이 코인 시험 줄이 있어야 함
    let ev = {}, lock = null; try { ev = this.deskTechEv?.(m, now) || {}; lock = this.deskTechLock ? this.deskTechLock(m, now) : null; } catch { return out; }
    for (const v of live) {
      const cs = s.items[v.id].ex?.coins || {}; if (!(fin(cs[m]) && cs[m] > 0)) continue;
      if (!techOk(ev[v.tech]) || (lock && !lock.has(v.tech))) continue;
      const hs = hits.filter(h => h?.id === v.tech && VAR_HIT[v.vk]({ st: h.strength || 0, tr1: ctx.tr1 })); if (!hs.length) continue;
      let F = { A: [], D: [], E: [] }; try { F = barFams(hs, { [v.tech]: ev[v.tech] }, now, ask, lock); } catch { continue; }
      for (const k of ['A', 'D', 'E']) for (const h of F[k]) out[k].push({ ...h, sx: v.id });
    }
    return out;
  },
  // 실전 관문 (deskEval 에서 가족 센 뒤): → { f, fv, strict, no, used, hits, tag, ctx }
  deskStudyGate(m, now = Date.now(), { f = {}, fv = {}, TF = {}, FL = [], c = {}, ask = 0, sp = null } = {}) {
    const s = this.deskSB(), ctx = this.deskStudyCtx(m, now);
    const tech = {}, tf = {};
    for (const k of ['A', 'D', 'E']) for (const h of TF[k] || []) { tech[h.vote] = h.id; tf[h.vote] = DT_BY[h.id]?.tf; }
    for (const h of FL || []) tech[h.vote] = h.id;
    const extra = this.deskStudyVars(m, now, c?.T?.hits || [], ask, ctx);
    const letters = ['A', 'B', 'C', 'D', 'E', 'G'].filter(k => f[k]).join('');
    const causes = snapCauses({ ...ctx, f: letters, lv: ctx.lv5, sp });
    const g = studyGate({ f, fv, tech, tf, extra, ctx: { ...ctx, causes }, items: s.items, dw: s.dw });
    const hits = [];
    for (const k of ['A', 'D', 'E']) for (const h of extra[k]) if (g.used.includes(h.sx) && (g.fv[k] || []).includes(h.vote)) hits.push(h);
    return { ...g, hits, ctx, tag: { dc: ctx.dc, tr: ctx.tr, rg: ctx.rg, lv: ctx.lv5 } };
  },
  // 산 때 작은 표시 (오답노트용)
  deskStudySnap(m, x = {}, now = Date.now()) {
    const g = x.sg || null, cx = g?.ctx || this.deskStudyCtx(m, now);
    const tk = [...new Set([...(x.tk || []), ...(g?.hits || []).map(h => h.id)])];
    return { at: now, m, tr1: cx.tr1, tr4: cx.tr4, tr: cx.tr, rg: cx.rg, lv: cx.lv5, dc: cx.dc, late: cx.late, sp: fin(x.sp) ? r3(x.sp) : null, ask: x.ask > 0 ? x.ask : null, f: ['A', 'B', 'C', 'D', 'E', 'G'].filter(k => x.f?.[k]).join(''), tk, sx: g?.used || [] };
  },
  deskStudyBuy(pos, snap) { if (!pos?.id || !snap) return; this.deskSB().snaps[pos.id] = snap; this.deskSBSave(Date.now(), true); },
  // 🔁 오답노트: 판 데스크 거래 → 원인 · (기술, 원인) 줄이기/되돌리기 · 시험대 장치 실전 성적
  deskAutopsyTick(now = Date.now()) {
    const s = this.deskSB(); if (!Object.keys(s.snaps).length && !(s.watch || []).length) return 0;
    let tr = []; try { tr = J.trades(); } catch { tr = []; }
    const done = new Set(s.aut.map(a => a.pid)); let n = 0;
    for (const t of tr) {
      if (t?.via !== 'desk' || !t.pid || done.has(t.pid) || !s.snaps[t.pid]) continue;
      const sn = s.snaps[t.pid], at = Date.parse(t.at), stop = /손절|stop/i.test(String(t.why || ''));
      let w = (s.watch ||= []).find(x => x.pid === t.pid);
      if (stop && now - at < SB.wickMs) { if (!w) s.watch.push({ pid: t.pid, m: t.market, until: at + SB.wickMs, hi: 0 }); continue; } // 꼬리 손절인지 20분 봄
      let hi = w?.hi || 0;
      const S1 = this.dkBars?.[t.market]?.[1]?.S; if (S1?.n) for (let i = 0; i < S1.n; i++) { const tm = S1.t[i] * 60e3; if (tm >= at && tm < at + SB.wickMs) hi = Math.max(hi, S1.h[i]); }
      const a = autopsyOf(t, sn, { hi });
      s.aut.push({ pid: t.pid, t: at, m: t.market, pct: +t.pct, win: a.win, causes: a.causes, main: a.main, tk: sn.tk || [], sx: sn.sx || [] });
      delete s.snaps[t.pid]; s.watch = s.watch.filter(x => x.pid !== t.pid); n++;
      if (!a.win) sbDay(s, now, 'loss'); sbDay(s, now, 'aut');
    }
    s.watch = (s.watch || []).filter(x => now - x.until < 3600e3);
    if (!n) return 0;
    const { dw, changes } = dwStep(s.dw, s.aut, now); s.dw = dw;
    for (const c of changes) { const [id, k] = c.key.split('|'); s.hist.push({ at: now, id, k: c.kind === 'down' ? 'dw' : 'up', why: `${CAUSE[k] || k} ${c.n}번 합계 ${c.sum}%` }); this.ui?.say?.('DESK', `🔁 유진 오답노트: ${DT_BY[id]?.emoji || ''} ${DT_BY[id]?.ko || id} — ${CAUSE[k] || k} 자리에서 ${c.n}번 합계 ${pc(c.sum)} → ${c.kind === 'down' ? '그 자리에선 표 ×0.5' : '다시 괜찮아서 되돌림'}`); }
    for (const x of SB_VARS) { const { it, change } = liveStep(s.items[x.id], s.aut, now); s.items[x.id] = it; if (change) { s.hist.push({ at: now, id: x.id, k: change, why: it.why }); if (change === 'bench') sbDay(s, now, 'bench'); this.ui?.say?.('DESK', `🎓 ${x.emoji} ${x.ko}: ${it.why}`); } }
    this.deskSBSave(now, true);
    return n;
  },
};

// ── 📊 유진 카드 성적표 ───────────────────────────────────────────────────
//  순위 점수 = (실전 5번↑ 이면 실전 평균 · 아니면 시험 평균) × 무게 (실전 기술·🟢 1 · 🌗 0.5 · 🪑·🧪 0 → 맨 뒤)
export function studyRank(s = sbLoad()) {
  const live = id => { const R = (s.aut || []).filter(r => (r.tk || []).includes(id) || (r.sx || []).includes(id)); return R.length ? { n: R.length, m: r3(R.reduce((a, r) => a + r.pct, 0) / R.length) } : { n: 0, m: null }; };
  const rows = [];
  for (const id of DT_BAR) { const d = DT_BY[id], e = s.tech?.[id] || {}, L = live(id); rows.push({ id, emoji: d.emoji, ko: d.ko, st: 'base', w: 1, live: L, exam: { n: e.n || 0, m: e.m ?? null } }); }
  for (const v of SB_VARS) { const it = s.items?.[v.id] || {}, L = live(v.id); rows.push({ id: v.id, emoji: v.emoji, ko: v.ko, st: it.st || 'test', w: weightOf(it), live: L, exam: { n: it.ex?.n || 0, m: it.ex?.m ?? null } }); }
  for (const r of rows) { const b = r.live.n >= 5 ? r.live.m : r.exam.m; r.score = fin(b) ? r3(b * r.w) : null; }
  return rows.sort((a, b) => (b.w > 0) - (a.w > 0) || (b.score ?? -1e9) - (a.score ?? -1e9) || (b.exam.m ?? -1e9) - (a.exam.m ?? -1e9));
}
export function studyCardHtml({ s = null, esc = id0, now = Date.now(), top = 8 } = {}) {
  const S = sbNorm(s || sbLoad()), d = S.days?.[kstDay(now)] || {}, tc = topCause(S.aut, now);
  const head = `<p class="note">🎓 유진 공부: 오늘 공부 ${d.study || 0} · 합격 ${d.pass || 0} · 벤치 ${d.bench || 0} · 가장 많이 진 원인: ${tc ? esc(`${tc.ko} (${tc.n}번)`) : '아직 없음'}${S.runAt ? ` · 마지막 공부 ${new Date(S.runAt + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ')}` : ' · 아직 공부 전 (쉴 때 하루 한 번)'}</p>`;
  const R = studyRank(S).slice(0, top);
  const stKo = r => (r.st === 'base' ? '🟢 실전 기술' : ST_KO[r.st] || r.st);
  const rows = R.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(`${r.emoji} ${r.ko}`)}</td><td>${esc(stKo(r))}</td><td>${r.live.n ? `${r.live.n}번 ${pc(r.live.m)}` : '—'}</td><td>${r.exam.n ? `${r.exam.n}번 ${pc(r.exam.m)}` : '—'}</td></tr>`).join('');
  const fl = SB_FILTERS.map(x => { const it = S.items[x.id] || {}; return `${x.emoji} ${x.ko.replace(' 필터', '')} ${ST_KO[it.st] || '🧪시험대'}${it.ex?.why ? ` (${it.ex.why})` : ''}`; }).join(' · ');
  const vc = SB_VARS.reduce((a, v) => { const k = S.items[v.id]?.st || 'test'; a[k] = (a[k] || 0) + 1; return a; }, {});
  const dwN = Object.keys(S.dw || {}).length;
  return head
    + `<table class="sb"><tr><th>#</th><th>기술</th><th>상태</th><th>실전</th><th>시험(최근 7일)</th></tr>${rows}</table>`
    + `<p class="note">필터: ${esc(fl)}</p>`
    + `<p class="note">변형 ${SB_VARS.length}개: 🟢 ${vc.full || 0} · 🌗 ${vc.half || 0} · 🪑 ${vc.bench || 0} · 🧪 ${vc.test || 0}${dwN ? ` · 🔁 오답노트로 줄인 자리 ${dwN}개` : ''} · 시험 = 최근 7일(배우기엔 안 씀) · 합격하면 반무게부터 · 실전 20번 성적이 확실히 좋으면 온무게</p>`;
}
