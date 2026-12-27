// 🎯 v228.121 유진 시간 손절 줄이기 — 엔진 고리 (techrun.js 가 부름 · 계산은 tktime.js · engine.js·broker.js·notify.js·exitx.js 안 바꿈)
//  · 항목 상태 저장 'tkTimeSt' (켜짐·꺼짐 · 예전과 비교 짝 · 7일 사건 수)
//  · 계획: 맞춤 계획 → ①② 목표 (pos.tk.tt 로 산 때 켜진 항목을 붙임 → risk.js 가 ①④ 시간 끝을 판단)
//  · ⑤ 확인 대기 (R.cfp) → 다음 1분봉이 양봉이면 신호를 다시 냄 (cf: 1) · 음봉·추격·2봉 → 안 삼
//  · 짝 채점 (R.ttq): 같은 신호로 새 방식 vs 예전 방식 (항목 하나만 바꿔서) → 달라진 거래만 짝으로 저장
import { TT, TT_KO, ttSt0, ttItOn, ttTarget, ttMove, ttCfScan, ttSim, ttJudge, ttPairAdd, ttEvAdd, ttView as ttViewP, ttRelabel } from './tktime.js';
import { load, save, roWatch } from './store.js';

const fin = Number.isFinite;
let ST = null;
export function ttLoad() {
  if (ST) return ST;
  let v = null; try { v = load(TT.key, null); } catch { v = null; }
  ST = v && typeof v === 'object' && !Array.isArray(v) ? { ...ttSt0(), ...v, it: v.it && typeof v.it === 'object' ? v.it : {}, pr: v.pr && typeof v.pr === 'object' ? v.pr : {}, ev: Array.isArray(v.ev) ? v.ev : [] } : ttSt0();
  return ST;
}
export function ttReset() { ST = null; MK.clear(); }
export function ttSave(st = ttLoad()) { try { if (roWatch()) return; } catch { /* 보기만 아님 */ } try { save(TT.key, { it: st.it, pr: st.pr, ev: st.ev }); } catch { /* 기록만 */ } }
export const ttOn = (i, now = Date.now()) => ttItOn(ttLoad(), i, now);
// 산 때 켜진 항목 (pos.tk.tt) → risk.js tkExit · 일지 이름
export const ttTag = (now = Date.now()) => ({ tt: { i1: ttOn(1, now) ? 1 : 0, i2: ttOn(2, now) ? 1 : 0, be: ttOn(4, now) ? 1 : 0, i5: ttOn(5, now) ? 1 : 0 } });

// ①② 계획 목표 바꾸기 (plan: 맞춤·되돌림·상한까지 거친 계획) → { ...plan, tg, tt: { fam, tg0, mv, f1, f2 } }
export function ttPlanFor(plan, fam, px, seen, S, cost = { fee: 0.04, slip: 0.05 }, now = Date.now(), fl = null) {
  if (!plan || !(+plan.sl > 0)) return plan;
  const f1 = fl ? !!fl.f1 : ttOn(1, now), f2 = fl ? !!fl.f2 : ttOn(2, now), mv = (() => { try { return ttMove(S); } catch { return null; } })();
  const rt = 2 * ((+cost?.fee || 0) + (+cost?.slip || 0));
  const tg = ttTarget({ fam, sl: +plan.sl, tg0: +plan.tg, mv, px: +px, seen: +seen || 0, rt, f1, f2 });
  return { ...plan, tg, tt: { fam, tg0: +plan.tg, mv, f1: f1 ? 1 : 0, f2: f2 ? 1 : 0, px: +px, sk: +seen || 0, rt } };
}
// 항목 하나를 켜고/끈 목표 (짝 채점용)
const tgWith = (pl, f1, f2) => (pl?.tt ? ttTarget({ fam: pl.tt.fam, sl: +pl.sl, tg0: pl.tt.tg0, mv: pl.tt.mv, px: pl.tt.px, seen: pl.tt.sk, rt: pl.tt.rt, f1, f2 }) : +pl.tg);

// ── ⑤ 확인 대기 ───────────────────────────────────────────────────────
//  addSig 고리: 돌파 아닌 기술 신호를 바로 사지 않고 걸어 둠 → true 면 거기서 끝 (신호 쉼 10분은 addSig 가 이미 셈)
export function ttArm(R, s, now = Date.now()) {
  if (!s || s.cf || s.rt || s.brk || !ttOn(5, now) || !(s.e > 0)) return false;
  const j0t = s.j0t ?? Math.floor(s.at / 60e3) + 1;
  (R.cfp ||= []).push({ ...s, j0t, sp: +s.e });
  return true;
}
// 새 닫힌 봉 (코인 m) → 걸어 둔 확인 대기 결과 · planOf(s) → 그 자리 계획 (짝 채점) · 돌려줌: 결과 목록
export function ttCfResolve(R, m, S, now = Date.now(), planOf = null) {
  const keep = [], out = [], st = ttLoad(); let ch = 0;
  for (const p of R.cfp || []) {
    if (p.m !== m) { keep.push(p); continue; }
    const r = ttCfScan(S, p.j0t, p.sp), late = now > (p.j0t + TT.cfBars + 3) * 60e3, k = r.k || (late ? 'exp' : '');
    if (!k) { keep.push(p); continue; }
    ttEvAdd(st, k === 'buy' ? 'cf' : k === 'red' ? 'cfr' : k === 'chase' ? 'cfc' : 'cfx', now); ch = 1;
    out.push({ ...p, k });
    if (k === 'buy') R.sig.push({ ...p, at: (S.t[r.j] + 1) * 60e3, e: S.c[r.j], c: S.c[r.j], j0t: S.t[r.j] + 1, cf: 1, why: `${p.why} → ✅ 다음 봉 양봉` });
    // 짝 (⑤): 예전(신호 때 삼) vs 새(확인 뒤 삼 · 안 샀으면 0)
    let pl = null; try { pl = planOf ? planOf(p) : null; } catch { pl = null; }
    if (pl) (R.ttq ||= []).push({ q: 5, m, a: p.at, e: p.sp, j0t: p.j0t, plan: pl, cj: k === 'buy' ? S.t[r.j] : null, ce: k === 'buy' ? S.c[r.j] : 0, exp: now + (pl.mm + TT.beMin + 40) * 60e3 });
  }
  R.cfp = keep; if (ch) st.dirty = 1;
  return out;
}
// 라이브 매수 직전 (확인 뒤 다시 낸 신호): 신호 값보다 +0.4% 넘게 올랐으면 안 삼
export function ttNo(s, ob) {
  if (!s?.cf || !(+s.sp > 0) || !(+ob?.bid > 0)) return '';
  return +ob.bid > s.sp * (1 + TT.chase / 100) ? `확인 뒤 +${TT.chase}% 넘게 올라 안 삼` : '';
}

// ── 짝 채점 (①②④ · ⑤) ───────────────────────────────────────────────
export function ttQueue(R, s, plan, now = Date.now()) {
  if (!plan?.tt || !(s?.e > 0)) return;
  (R.ttq ||= []).push({ q: 0, m: s.m, a: s.at, e: s.e, j0t: s.j0t ?? Math.floor(s.at / 60e3) + 1, plan, exp: now + (plan.mm + TT.beMin + 30) * 60e3 });
  if (R.ttq.length > 300) R.ttq.splice(0, R.ttq.length - 300);
}
const idx = (S, t) => { for (let k = S.n - 1; k >= 0 && S.t[k] >= t; k--) if (S.t[k] === t) return k; return -1; };
const dOf = r => (r && r.fill ? r.d : 0);
export function ttResolve(R, now = Date.now(), cost = { fee: 0.04, slip: 0.05 }) {
  const st = ttLoad(), keep = []; let ch = 0;
  for (const q of R.ttq || []) {
    const S = R.B?.[q.m]?.S; let done = false;
    if (S?.n && S.t[S.n - 1] === q.sn && now < q.exp) { keep.push(q); continue; } // 새 봉 없음 → 다음에
    if (S?.n) {
      q.sn = S.t[S.n - 1];
      const j0 = idx(S, q.j0t), min = Math.round(q.a / 60e3), m = String(q.m).replace(/^KRW-/, ''), pl = q.plan, be = ttOn(4, now);
      if (j0 >= 0 || S.t[S.n - 1] > q.j0t) {
        if (q.q === 5) {
          const a = j0 >= 0 ? ttSim(S, j0, q.e, pl, { be, cost }) : { fill: 0 };
          let b = { fill: 0 };
          if (q.cj != null) { const j1 = idx(S, q.cj + 1); b = j1 >= 0 ? ttSim(S, j1, q.ce, pl, { be, cost }) : S.t[S.n - 1] > q.cj + 1 ? { fill: 0 } : null; }
          if (a && b) { if (ttPairAdd(st, 5, min, m, dOf(b), dOf(a))) ch = 1; done = true; }
        } else if (j0 >= 0) {
          const f1 = ttOn(1, now), f2 = ttOn(2, now);
          const sim = (x1, x2, b4) => ttSim(S, j0, q.e, { ...pl, tg: tgWith(pl, x1, x2) }, { be: b4, cost });
          const v = { n1: sim(1, f2, be), o1: sim(0, f2, be), n2: sim(f1, 1, be), o2: sim(f1, 0, be), n4: sim(f1, f2, 1), o4: sim(f1, f2, 0) };
          if (Object.values(v).every(Boolean)) {
            for (const [i, a, b] of [[1, v.n1, v.o1], [2, v.n2, v.o2], [4, v.n4, v.o4]]) if (ttPairAdd(st, i, min, m, dOf(a), dOf(b))) ch = 1;
            done = true;
          }
        } else done = true; // 첫 봉이 없음 (거래 없는 분) → 버림
      }
    }
    if (!done && now < q.exp) keep.push(q);
  }
  R.ttq = keep;
  if (ch) st.dirty = 1;
  return ch;
}

// ── 틱마다: 본전 지정가 알림 · 확인 대기 정리 · 판단 (1분) · 저장 ─────────────
const MK = new Map(); // 판 거래 이름표 (pos id → { i1, tk, be, tg })
export function ttMark(pos) {
  const k = pos?.tk; if (!k?.tt || !pos.id) return;
  const o = MK.get(pos.id); // 🔧 검사: 사건 수는 보유 하나에 한 번 (본전 지정가 일부 체결 → 나머지 매도도 같은 이름표)
  MK.set(pos.id, { i1: k.tt.i1 ? 1 : 0, tk: k.tt.tk ? 1 : 0, be: k.be || o?.be ? 1 : 0, bp: +k.be?.px || +o?.bp || 0, tg: +pos.target || 0, ...(o?.c ? { c: o.c } : {}) });
  if (MK.size > 300) MK.delete(MK.keys().next().value);
}
// addCum 고리: 일지에 쓰기 전 이름 바꾸기 + 사건 수
export function ttOnTrade(t, now = Date.now()) {
  const mk = t && t.pid != null ? MK.get(t.pid) : null; if (!mk) return '';
  // 🔧 검사: 지우지 않음 (일부 체결 기록 뒤 같은 매도의 나머지도 이름표를 받게 · 300개에서 오래된 것부터 빠짐) · 사건은 한 번만 셈
  const st = ttLoad(), w = ttRelabel(t, mk);
  if (!mk.c && (w || mk.be)) {
    mk.c = 1;
    if (w === 'tktake') ttEvAdd(st, 'tk', now);
    if (mk.be) ttEvAdd(st, w === 'tkbe' ? 'bef' : /stop/.test(String(t.why)) ? 'bes' : 'bet', now);
    st.dirty = 1;
  }
  if (w) t.why = w;
  return w;
}
export function ttTick(eng, R, now = Date.now(), isTk = () => false) {
  const st = ttLoad(), say = x => { try { eng.ui?.say?.('DESK', x); } catch { /* 말만 */ } };
  for (const p of eng.st?.positions || []) {
    if (!isTk(p) || !p.tk?.tt) continue;
    ttMark(p);
    const b = p.tk.be;
    if (b && typeof b === 'object' && !b.said) {
      b.said = 1; ttEvAdd(st, 'be', now); st.dirty = 1;
      say(`🎯 유진 · ⏱→본전 지정가 ${p.name || String(p.market).slice(4)}: 시간 끝 ${fin(+b.n0) ? `${b.n0 > 0 ? '+' : ''}${b.n0}%` : ''} → ${+b.px}원 10분 (손절선 그대로)`);
      try { eng.save?.(); } catch { /* 다음에 */ }
    }
  }
  const L = (R.cfp || []).filter(p => now > (p.j0t + TT.cfBars + 10) * 60e3); // 봉을 못 받은 확인 대기 → 2봉 지남
  if (L.length) { R.cfp = R.cfp.filter(p => !L.includes(p)); for (const _ of L) ttEvAdd(st, 'cfx', now); st.dirty = 1; }
  if (now - (+R.ttJ || 0) >= 60e3) {
    R.ttJ = now;
    for (const e of ttJudge(st, now)) {
      st.dirty = 1;
      const line = `🎯 유진 · ${TT_KO[e.i]}: ${e.kind === 'off' ? '3일 끔 (예전 방식)' : '다시 켬'} · ${e.why}`;
      say(line); try { eng.log?.(line); } catch { /* 기록만 */ }
    }
  }
  if (st.dirty && now - (+st.at || 0) > 30e3) { st.at = now; st.dirty = 0; ttSave(st); }
}
// 화면 칸 (최근 실전 기술 보유 목표 평균)
export function ttViewOf(eng, now = Date.now(), trades = []) {
  const xs = (trades || []).filter(t => typeof t?.via === 'string' && t.via.startsWith('tk:') && Date.parse(t.at) >= now - 864e5 && +t.targetPct0 > 0).map(t => +t.targetPct0);
  return ttViewP(ttLoad(), now, xs.length ? [Math.round(xs.reduce((a, x) => a + x, 0) / xs.length * 100) / 100, xs.length] : null);
}
