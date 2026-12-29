// ⚖ v228.195 지훈 파는 방법 고르기 (대표님 승인: 실전) — 처음 목표가에 닿았을 때 3가지의 기대값 비교
//   ① a 전부 팔기  ② b 절반 팔고 나머지는 본전 손절 (최고가 따라 올림)  ③ c 5분 더 보고 팔기 (본전 손절)
//  재는 법: 목표가에 닿은 매매마다 그 뒤 1분봉으로 셋을 다 굴려 봄 + 지금 방식(매도 회의·규칙)이 실제로 받은 값
//   지난 매도 회의 기록도 가져와 채움 (1분에 하나) · 끝까지 못 보면 버림
//  바꾸는 때: 20번↑ 쌓이고 지금 방식보다 평균이 확실히(t > 1.5) 높은 방법이 있을 때만 그 방법 → 없으면 지금 방식 그대로
//   바꾼 뒤에도 5번에 1번은 지금 방식으로 (계속 비교) · b·c 로 판 최근 15번이 '전부 팔기'보다 나쁘면 3일 쉼
//  건드리지 않는 것: 손절·급락·유의 종목·시간 정리 · 유진 코인(데스크·기술·🗜) · 자리·차트·4시간·3단계 계획 보유 · 직접 주문 · 걸어 둔 지정가
//  기다리는 동안에도 손절선은 본전 위로 올리기만 함 · 엔진 본문 안 바꿈 (main.js exInstall)
//  ⚙ exitEv 'auto'(기본) | 'shadow' 비교만 | 'off' · 저장 'exitEvSt'
import { load, save } from './store.js';
import { roundTripPct, isDeskPos, isTkPos, isSqzhPos, plMode, PLX } from './risk.js';
import * as J from './journal.js';

export const XE = Object.freeze({
  key: 'exitEvSt', waitMs: 5 * 60e3, minN: 20, t: 1.5, keep: 120, qMax: 80, ageMs: 45 * 864e5, exploreN: 5, revN: 15, offMs: 3 * 864e5,
  slip: 0.05, bufPct: 0.05, minHalf: 6000, limDef: 60, limMax: 180, everyMs: 60e3, dropMs: 6 * 3600e3, bfMax: 60, trLo: 0.8, trHi: 3,
});
export const XE_MODES = Object.freeze(['auto', 'shadow', 'off']);
export const xeMode = cfg => (XE_MODES.includes(cfg?.exitEv) ? cfg.exitEv : 'auto');
export const XE_KO = Object.freeze({ a: '전부 팔기', b: '절반 팔고 나머지는 본전에 손절', c: '5분 더 보고 팔기' });
const fin = Number.isFinite, r3 = x => Math.round(x * 1e3) / 1e3, KS = ['a', 'b', 'c'];
const kstIso = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19) + '+09:00';
const clampTr = x => Math.min(XE.trHi, Math.max(XE.trLo, x));

export function xeLoad() {
  const v = load(XE.key, null), o = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  return { q: Array.isArray(o.q) ? o.q : [], rows: Array.isArray(o.rows) ? o.rows : [], off: +o.off || 0, offAt: +o.offAt || 0, n: +o.n || 0, bf: o.bf ? 1 : 0, last: o.last && typeof o.last === 'object' ? o.last : {} };
}
const put = v => { try { if (v.rows.length > XE.keep) v.rows.splice(0, v.rows.length - XE.keep); if (v.q.length > XE.qMax) v.q.splice(0, v.q.length - XE.qMax); save(XE.key, v); } catch { /* 기록만 */ } };

// 이 보유의 첫 익절을 지훈이 고를 수 있나
export function xeOk(eng, pos) {
  return !!pos && pos.entry > 0 && pos.qty > 0 && pos.mode !== 'hand' && !pos.ran && !pos.partialDone && !pos.halfDone
    && pos.via !== 'desk' && !String(pos.via || '').startsWith('tk:') && !isDeskPos(pos) && !isTkPos(pos) && !isSqzhPos(pos) && !pos.dk && !pos.tk && !pos.big4 && !pos.dca && !pos.tp3 && !pos.grid && !pos.cs && !pos.su && !pos.tl && !pos.scout
    && !eng.rideOn?.(pos);
}
// 1분봉으로 b·c 굴리기 → 처음 값 px 대비 % (a = 0) · o = { px, at, e, st 지금 손절선, be 본전, tr 추적 %, y 이익 잠금 몫, lim 남은 분 }
export function xeWalk(bars, o) {
  const B = bars.filter(k => k.t >= o.at - 1).sort((x, y) => x.t - y.t); if (!B.length) return null;
  const s0 = o.be < o.px * (1 - XE.bufPct / 100) ? Math.max(o.st, o.be) : o.st, g = p => (p / o.px - 1) * 100, slp = 1 - XE.slip / 100;
  const run = (end, trail) => {
    let stop = s0, mx = o.px, last = null;
    for (const k of B) {
      if (k.t >= end) break;
      if (k.l <= stop) return Math.min(stop, k.o) * slp;
      last = k; mx = Math.max(mx, k.h);
      if (trail) { const up = Math.max(mx * (1 - o.tr / 100), o.y > 0 ? o.e + o.y * (mx - o.e) : 0); stop = Math.max(stop, Math.min(up, k.c * (1 - XE.bufPct / 100))); }
    }
    return last && last.t + 60e3 >= end - 5 * 60e3 ? last.c : null; // 끝까지 못 봄 (봉 5분 넘게 모자람)
  };
  const c = run(o.at + XE.waitMs, false), rest = run(o.at + o.lim * 60e3, true);
  return c == null || rest == null ? null : { a: 0, b: r3(o.half === 0 ? 0 : g(rest) / 2), c: r3(g(c)) };
}
const stat = xs => { const n = xs.length; if (!n) return { n, m: 0, t: 0 }; const m = xs.reduce((s, x) => s + x, 0) / n, sd = Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / Math.max(1, n - 1)); return { n, m, t: n > 1 && sd > 1e-9 ? m / (sd / Math.sqrt(n)) : 0 }; };
// 고르기: 같은 매매끼리 (방법 − 지금 방식) · 종류 k: t 스캘핑 목표가 · p 그 밖 첫 익절
export function xePick(rows, k, now = Date.now()) {
  const R = rows.filter(r => r.k === k && !r.lv && fin(r.z) && now - r.at <= XE.ageMs), n = R.length;
  const ev = Object.fromEntries(KS.map(x => [x, r3(stat(R.map(r => r[x])).m)])), z = r3(stat(R.map(r => r.z)).m);
  if (n < XE.minN) return { n, ev, z, pick: null };
  let best = null;
  for (const x of KS) { const s = stat(R.map(r => r[x] - r.z)); if (s.m > 0 && s.t > XE.t && (!best || s.m > best.m)) best = { x, m: s.m, t: s.t }; }
  return { n, ev, z, pick: best?.x || null, ...(best ? { m: r3(best.m), t: Math.round(best.t * 100) / 100 } : {}) };
}
// 실전 b·c 최근 15번 합이 '전부 팔기'(0)보다 나쁨 → 쉼
export function xeRevert(v, now = Date.now()) {
  if (v.off > now) return null;
  const L = v.rows.filter(r => (r.lv === 'b' || r.lv === 'c') && fin(r.z) && r.at > v.offAt).slice(-XE.revN); if (L.length < XE.revN) return null;
  const s = r3(L.reduce((a, r) => a + r.z, 0)); if (s >= 0) return null;
  v.off = now + XE.offMs; v.offAt = now; return s;
}
// 실제로 받은 값: 닿은 뒤 판 것들의 평균 (나눠 판 것 포함) → px 대비 %
export function xeReal(pos, trade, px, at) {
  let q = +pos.qty || 0, s = q * (+trade.exit || 0);
  if (!(s > 0)) return null;
  for (const [t, p, n] of pos.outs || []) if (t >= at - 1e3 && p > 0 && n > 0) { q += n; s += p * n; }
  return r3((s / q / px - 1) * 100);
}
// 지난 매도 회의(목표가) 기록 → 채점 줄
export function xeBackfill(meets, trades, cfg, now = Date.now()) {
  const by = new Map(trades.filter(t => t?.pid && !t.gone).map(t => [String(t.pid), t])), seen = new Set(), rt = roundTripPct(cfg), out = [];
  for (const m of meets) {
    const at = Date.parse(m?.at), pid = String(m?.pid || ''), T = by.get(pid);
    if (m?.sig !== 'target' || !T || seen.has(pid) || !(+m.px > 0) || !(+T.entry > 0) || !(+T.exit > 0) || !(+T.stopPct0 > 0) || !(now - at < XE.ageMs) || T.su || T.cs || T.dk || String(T.via || '').startsWith('tk:') || T.via === 'desk') continue;
    seen.add(pid);
    const g = (+T.exit / +m.px - 1) * 100, held = (at - Date.parse(T.opened)) / 60e3, e = +T.entry;
    out.push({ pid, k: 't', m: m.market, at, px: +m.px, e, st: e * (1 - T.stopPct0 / 100), be: e * (1 + rt / 100), tr: clampTr(+T.stopPct0), y: plMode(cfg) === 'on' ? PLX.y : 0, lim: Math.max(6, Math.min(XE.limMax, XE.limDef - (fin(held) ? held : 0))), z: r3(T.why === 'meethalf' && m.act === 'half' ? g / 2 : g) });
  }
  return out.slice(-XE.bfMax);
}

const say = (eng, t) => { try { eng.ui?.say?.('WATCH', t); } catch { /* 말만 */ } };
export function xeInstall(eng, { on = () => true, trades = () => J.trades(), meets = () => load('sellmeets', []) } = {}) {
  if (!eng || eng.__xeOn || typeof eng.sellMeeting !== 'function' || typeof eng.exitAct !== 'function') return false;
  eng.__xeOn = true;
  const live = () => { try { return on() && xeMode(eng.cfg) !== 'off'; } catch { return false; } };
  const waiting = pos => !!pos?.xw && Date.now() < pos.xw.until;
  // 첫 익절 자리: 채점 줄을 넣고, 증명된 방법이 있으면 그대로 함 → true (했음) | false (지금 방식대로)
  const first = async (self, pos, k, px) => {
    if (pos.xe || !live() || !xeOk(self, pos) || self.sellBusy?.has(pos.id) || self.closing?.has(pos.id) || pos.adding || pos.sellAgain) return false;
    const now = Date.now(), cfg = self.cfg, be = pos.entry * (1 + roundTripPct(cfg) / 100);
    if (!(px > be)) return false;
    const half = pos.qty * px / 2 >= XE.minHalf, max = pos.scalp ? +pos.maxMin || XE.limDef : +cfg.timeStopMin || XE.limDef;
    const it = { pid: String(pos.id), k, m: pos.market, at: now, px, e: pos.entry, st: +pos.stop || 0, be, tr: clampTr((1 - (pos.initStop || pos.stop) / pos.entry) * 100), y: plMode(cfg) === 'on' ? PLX.y : 0,
      lim: Math.max(6, Math.min(XE.limMax, max - (now - pos.openedAt) / 60e3)), ...(half ? {} : { half: 0 }) };
    const v = xeLoad(), p = xePick(v.rows, k, now);
    let use = xeMode(cfg) === 'auto' && !(v.off > now) ? p.pick : null;
    if (use) { v.n++; if (v.n % XE.exploreN === 0) use = null; } // 5번에 1번은 지금 방식 (계속 비교)
    if (use === 'b' && !half) use = 'a'; // 절반이 6,000원 밑 → 나눠 못 팖
    if (use) it.lv = use;
    pos.xe = use || 1; v.q.push(it); put(v);
    if (!use) return false;
    say(self, `⚖ ${pos.name || pos.market} 목표가 도달: 지난 ${p.n}번 비교에서 가장 나은 '${XE_KO[use]}'로 합니다 (닿은 값 대비 평균 ① 전부 0% · ② 절반 ${p.ev.b}% · ③ 5분 ${p.ev.c}% · 예전 방식 ${p.z}%).`);
    pos.noteDone = now; (pos.met ||= {}).target = true;
    const lift = () => { if (be < px * (1 - XE.bufPct / 100) && be > (pos.stop || 0)) pos.stop = be; pos.locked = true; }; // 올리기만
    if (use === 'c') { lift(); pos.xw = { until: now + XE.waitMs }; self.save?.(); return true; }
    if (use === 'a') { await self.close(pos, 'target', px); return true; }
    const q0 = pos.qty;
    await self.close(pos, 'partial', px, 0.5);
    if (self.st.positions.includes(pos) && pos.qty < q0 * 0.999) { lift(); pos.partialDone = true; pos.peak = Math.max(px, pos.peak || 0); pos.trailPct = it.tr; if (pos.scalp) { pos.ran = true; pos.checked = true; } self.save?.(); }
    return true;
  };
  const sm0 = eng.sellMeeting;
  eng.sellMeeting = async function (pos, sig, px, pre) {
    if (sig === 'target') {
      if (waiting(pos)) return null;
      let did = false; try { did = await first(this, pos, 't', px); } catch (e) { try { this.log?.(`⚖ 파는 방법 고르기 오류: ${e?.message}`); } catch { /* 그대로 */ } did = !!pos?.xw || pos?.partialDone || !!this.closing?.has(pos?.id) || !this.st.positions.includes(pos); }
      if (did) return { act: 'code', code: true };
    }
    return sm0.call(this, pos, sig, px, pre);
  };
  const x0 = eng.exitAct;
  eng.exitAct = async function (pos, why, px, was) {
    if ((why === 'partial' || why === 'target') && pos) {
      if (waiting(pos)) return undefined;
      if (!pos.scalp) { let did = false; try { did = await first(this, pos, 'p', px); } catch { did = !!pos.xw || pos.partialDone || !this.st.positions.includes(pos); } if (did) return undefined; }
    }
    return x0.call(this, pos, why, px, was);
  };
  const w0 = eng.wallClose;
  eng.wallClose = function (pos, trade, ...a) {
    try {
      if (pos?.xe && trade) {
        if (pos.xe !== 1) trade.xe = pos.xe;
        const v = xeLoad(), it = v.q.find(x => x.pid === String(pos.id) && x.z == null); if (it) { it.z = xeReal(pos, trade, it.px, it.at); put(v); }
      }
    } catch { /* 채점만 */ }
    return typeof w0 === 'function' ? w0.call(this, pos, trade, ...a) : undefined;
  };
  const t0 = eng.tick;
  if (typeof t0 === 'function') eng.tick = async function (...a) {
    try { return await t0.apply(this, a); } finally {
      // 5분이 끝난 보유 팔기 (⚙ 를 꺼도 이미 기다리던 것은 끝냄)
      try { if (on() && !this.roOn) for (const pos of [...this.st.positions]) if (pos.xw && !waiting(pos) && !this.closing?.has(pos.id) && !this.sellBusy?.has(pos.id) && !pos.adding && !pos.sellAgain) { const px = this.prices?.[pos.market]; if (px > 0) { say(this, `⚖ ${pos.name || pos.market} 5분 더 봤어요 (${((px / pos.entry - 1) * 100).toFixed(2)}%). 이제 팝니다.`); delete pos.xw; pos.noteDone = Date.now(); await this.close(pos, px >= pos.target ? 'target' : 'meetsell', px); } } } catch { /* 다음 점검 */ }
      try { if (live() && !this.roOn) xeTick(this, { trades, meets }).catch(() => {}); } catch { /* 채점만 */ }
    }
  };
  return true;
}
const barsOf = raw => (Array.isArray(raw) ? raw : []).map(k => ({ t: Date.parse(String(k?.candle_date_time_kst || '').slice(0, 19) + '+09:00'), o: +k?.opening_price, h: +k?.high_price, l: +k?.low_price, c: +k?.trade_price })).filter(b => fin(b.t) && b.o > 0 && b.h > 0 && b.l > 0 && b.c > 0);
// 1분에 하나: 봉이 다 지난 줄 채점 · 처음 한 번 지난 기록 가져오기
export async function xeTick(eng, { trades = () => J.trades(), meets = () => [] } = {}, now = Date.now()) {
  if (eng.__xeBusy || now - (eng.__xeAt || 0) < XE.everyMs || !eng.api?.candles) return null;
  eng.__xeAt = now; eng.__xeBusy = true;
  try {
    let v = xeLoad();
    if (!v.bf) { v.q.unshift(...xeBackfill(meets() || [], trades() || [], eng.cfg, now)); v.bf = 1; put(v); }
    const done = it => now >= it.at + (it.lim + 2) * 60e3, dead = it => done(it) && it.z == null && now - it.at > XE.dropMs && !eng.st?.positions?.some(p => String(p.id) === it.pid);
    const it = v.q.find(x => done(x) && (x.z != null || dead(x))); if (!it) return null;
    let w = null, err = false;
    if (it.z != null) try { w = xeWalk(barsOf(await eng.api.candles(it.m, 1, 200, kstIso(it.at + Math.min(195, it.lim + 2) * 60e3))), it); } catch { err = true; }
    v = xeLoad(); const i = v.q.findIndex(x => x.pid === it.pid && x.at === it.at); if (i < 0) return null;
    if (err && (v.q[i].er = (+v.q[i].er || 0) + 1) < 3) { v.q.push(...v.q.splice(i, 1)); put(v); return null; } // 조회 실패: 뒤로 보내고 세 번까지
    v.q.splice(i, 1);
    if (w) {
      v.rows.push({ at: it.at, k: it.k, m: it.m, ...w, z: it.z, ...(it.lv ? { lv: it.lv } : {}) }); v.rows.sort((a, b) => a.at - b.at);
      const s = xeRevert(v, now);
      if (s != null) say(eng, `⚖ 파는 방법 고르기: 최근 ${XE.revN}번이 '전부 팔기'보다 합 ${s}% 나빠서 3일 동안 예전 방식으로 돌립니다.`);
      const p = xePick(v.rows, it.k, now), was = v.last[it.k] || null;
      if (xeMode(eng.cfg) === 'auto' && p.pick !== was) { v.last[it.k] = p.pick; say(eng, p.pick ? `⚖ 파는 방법 비교 ${p.n}번: '${XE_KO[p.pick]}'가 예전 방식보다 평균 +${p.m}%p 나아서 이제 이걸로 팝니다.` : `⚖ 파는 방법 비교 ${p.n}번: 확실히 나은 방법이 없어 예전 방식으로 팝니다.`); }
    }
    put(v); return w;
  } finally { eng.__xeBusy = false; }
}
export const xePhase = (cfg, now = Date.now(), v = xeLoad()) => { const m = xeMode(cfg); return m !== 'auto' ? m : v.off > now ? 'rest' : ['t', 'p'].some(k => xePick(v.rows, k, now).pick) ? 'live' : 'shadow'; };
export function xeProg(cfg, now = Date.now(), v = xeLoad()) { if (xeMode(cfg) === 'off') return null; const p = xePick(v.rows, 't', now), q = xePick(v.rows, 'p', now), x = q.n > p.n ? q : p; return { n: x.n, need: XE.minN, ...(x.t != null ? { t: x.t, tNeed: XE.t, m: x.m, mNeed: 0 } : {}), noEta: 1 }; }
