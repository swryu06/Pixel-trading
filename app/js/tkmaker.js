// 💱 v228.133 유진 지정가 먼저 (🎯 유진 기술 길 · 되돌림·지지·호가·다른 시장 묶음만 · 돌파·추세는 예전 그대로)
//  대표님 결정 "1 괜찮아": 매수호가(호가가 3칸↑ 벌어져 있으면 한 칸 위)에 지정가 → ⚙ tkMakerSec 초(기본 20) 기다림 → 취소 확인
//   → 안 사지면 안 삼 (시장가로 안 쫓음 · 값이 +0.3% 넘게 달아났으면 '못 삼·달아남'으로 기록) · 조금 사지면 산 만큼만 보유 (계획 % 그대로)
//  ⚙ tkMaker 'auto'(기본): 그림자 먼저 → 증명(30줄↑ · 평균 차이 > 0 · t > 1.5 · 🧮 심판 'tk:maker')되면 실전 → 실전 최근 20번 평균 차이 < 0 이면 그림자로 되돌림 (다시 증명)
//   'shadow' 기록만 · 'off' 끔 · 실전이 아니면 예전 방식(지정가 30초 · 조금 사지면 남은 돈 마저 삼) 그대로
//  그림자 채점 (미래 안 봄): 신호 때 정한 값 p · 매도호가 k · 계획 → ① 신호 뒤 T초 체결(체결 목록 · 한 번 조회 · 1분 한도)에 p 아래 거래가 있었나
//   (한 칸 위면 p 이하) · 체결 목록이 신호 때까지 못 닿으면 '모름'(증명에서 뺌) ② 신호 다음 1분봉부터 같은 계획으로
//   지정가판(p · 안 사지면 0) vs 시장가판(k × (1 + 미끄러짐 0.05%)) 비용 뺀 % → 차이 = 지정가판 − 시장가판
//  실전 줄: 사진 몫 q · 아낀 값 sv = 시장가판 값 ÷ 산 평균 − 1 · 안 사진 몫은 −시장가판 → 차이 = q × sv − (1 − q) × 시장가판
//  안전: 걸린 주문 id·코인·값은 저장 (앱이 다시 켜지면 취소 확인) · 새 매수 멈춤·서킷 브레이커가 걸리면 기다리는 중에도 바로 취소 · 시장가·매도호가 지정가로 안 쫓음
import { load, save, roWatch } from './store.js';
import { refOk } from './labrf.js';
import { tickReal } from './tickfix.js';

const fin = Number.isFinite, r3 = x => Math.round(x * 1e3) / 1e3, r2 = x => Math.round(x * 100) / 100;
export const MK = Object.freeze({
  key: 'tkMakerSt', fams: Object.freeze(['dip', 'sup', 'book', 'mkt']), secs: Object.freeze([10, 15, 20, 30]), T: 20, run: 0.3,
  proofN: 30, proofT: 1.5, revN: 20, keep: 400, keepE: 400, lateMs: 90e3, tkMin: 4, topMax: 7000, freshMs: 90e3, obMs: 120e3, expMin: 40,
});
export const mkMode = cfg => (['auto', 'shadow', 'off'].includes(cfg?.tkMaker) ? cfg.tkMaker : 'auto');
export const mkSec = cfg => (MK.secs.includes(+cfg?.tkMakerSec) ? +cfg.tkMakerSec : MK.T);
export const mkFam = fam => MK.fams.includes(fam);

// ── 저장 ─────────────────────────────────────────────────────────────
let S = null;
export function mkLoad() {
  if (S) return S;
  let v = null; try { v = load(MK.key, null); } catch { v = null; }
  v = v && typeof v === 'object' ? v : {};
  S = { rows: Array.isArray(v.rows) ? v.rows.filter(r => r && fin(+r.a) && r.m) : [], e: Array.isArray(v.e) ? v.e.filter(Array.isArray) : [], live: v.live ? 1 : 0, liveAt: +v.liveAt || 0, rev: +v.rev || 0, from: +v.from || 0, pend: v.pend && typeof v.pend === 'object' ? v.pend : null, B: [], at: 0, ch: 0 };
  return S;
}
export const mkReset = () => { S = null; CUR = null; };
export function mkSave(s = mkLoad(), force = false, now = Date.now()) {
  if (!force && now - (s.at || 0) < 30e3) { s.ch = 1; return false; }
  s.at = now; s.ch = 0;
  try { if (roWatch()) return false; } catch { /* 그대로 */ }
  s.rows = s.rows.slice(-MK.keep); s.e = s.e.slice(-MK.keepE);
  try { save(MK.key, { rows: s.rows, e: s.e, live: s.live, liveAt: s.liveAt, rev: s.rev, from: s.from, pend: s.pend }); return true; } catch { return false; }
}

// ── 값 고르기 (순수): 매수호가 · 호가가 3칸↑ 벌어져 있으면 한 칸 위 (여전히 매도호가 아래) ──────────────
export function mkPrice(bid, ask, tick = 0) {
  const t = +tick > 0 ? +tick : tickReal(bid, 0);
  if (!(bid > 0)) return null;
  const inside = ask > bid && ask - bid > 2 * t + 1e-12, p = inside ? +(bid + t).toPrecision(12) : bid;
  return { p: inside && p < ask ? p : bid, inside: inside && p < ask ? 1 : 0 };
}
// 체결 목록 → 사졌나 (1 · 0 · null 모름): 신호 a ~ a+T초 체결 중 p 아래(한 칸 위면 p 이하) · 목록이 a 까지 못 닿으면서 안 닿았으면 모름
//  strict(그림자 채점): 목록이 신호 때까지 못 닿으면 사진 게 보여도 모름 (뒤쪽만 보이면 사진 줄만 남고 못 산 줄이 빠져 지정가 쪽으로 기움)
export function mkFillOf(ticks, a, T, p, inside = 0, strict = false) {
  const xs = (ticks || []).map(k => ({ t: +k.t, p: +k.p })).filter(k => fin(k.t) && k.p > 0);
  if (!xs.length) return null;
  const oldest = Math.min(...xs.map(k => k.t));
  if (strict && oldest > a) return null;
  const end = a + T * 1e3, win = xs.filter(k => k.t >= a && k.t <= end);
  if (win.some(k => (inside ? k.p <= p : k.p < p))) return 1;
  return oldest <= a ? 0 : null;
}
// 같은 계획 결과 (순수 · (A) 한 번에: 손절 → 목표 → 시간) · 봉이 모자라면 null
export function mkOut(Sb, j0, e, plan, cost = { fee: 0.04, slip: 0.05 }) {
  if (!Sb?.n || !(e > 0) || !(j0 >= 0) || !(plan?.sl > 0) || !(plan?.tg > 0)) return null;
  const mm = Math.max(1, Math.round(+plan.mm || 30)), end = j0 + mm - 1; if (end >= Sb.n) return null;
  const fee = cost.fee / 100, slip = cost.slip / 100, tg = e * (1 + plan.tg / 100), sl = e * (1 - plan.sl / 100), d = x => r3((x * (1 - fee) / (e * (1 + fee)) - 1) * 100);
  for (let k = j0; k <= end; k++) {
    if (Sb.l[k] <= sl) return d(sl * (1 - slip));
    if (k > j0 && Sb.h[k] > tg) return d(tg);
    if (k === end) return d(Sb.c[k] * (1 - slip));
  }
  return null;
}
const j0Of = (Sb, j0t) => { if (!Sb?.n) return -2; let j = -1; for (let k = Sb.n - 1; k >= 0 && Sb.t[k] >= j0t; k--) j = k; return j >= 0 && Sb.t[j] === j0t ? j : j >= 0 ? -3 : -1; };

// ── 그림자 줄 (신호마다 · 돌파·추세 아님) ──────────────────────────────
//  s: 신호 { id, m, at, j0t } · ob: { bid, ask, at, tk } · plan: { tg, sl, mm }
export function mkSeen(cfg, s, fam, ob, plan, now = Date.now(), st = mkLoad()) {
  if (mkMode(cfg) === 'off' || !mkFam(fam) || !s?.m || !(s.at > 0) || now - s.at > MK.freshMs) return null;
  if (!ob || !(ob.bid > 0) || !(ob.ask >= ob.bid) || now - (+ob.at || 0) > MK.obMs || !(plan?.tg > 0) || !(plan?.sl > 0)) return null;
  if (st.rows.some(r => !r.L && r.i === s.id && r.m === s.m && Math.abs(r.a - s.at) < 60e3)) return null;
  const pr = mkPrice(ob.bid, ob.ask, ob.tk); if (!pr) return null;
  // 미래 안 봄: 지정가는 지금(now) 건다고 보고 체결은 now ~ now+T초 · 결과 채점은 지금 다음 1분봉부터
  const T = mkSec(cfg), r = { a: now, m: s.m, i: s.id, p: pr.p, in: pr.inside, k: ob.ask, tg: plan.tg, sl: plan.sl, mm: plan.mm || 30, j0t: Math.max(s.j0t ?? 0, Math.floor(now / 60e3) + 1), T };
  st.rows.push(r); st.ch = 1;
  return r;
}
// 체결 조회 한도 (1분 MK.tkMin 번)
export function mkBudget(st, now = Date.now()) { st.B = (st.B || []).filter(t => now - t < 60e3 && t <= now); if (st.B.length >= MK.tkMin) return false; st.B.push(now); return true; }
// 틱마다: 사졌나 조회 1번 (예산 안) · 봉으로 채점 · 늦은 줄은 끝냄
export async function mkStep(eng, getS, now = Date.now(), cost = { fee: 0.04, slip: 0.05 }, st = mkLoad()) {
  const due = st.rows.find(r => !r.L && r.f === undefined && now >= r.a + r.T * 1e3 + 1e3);
  if (due) {
    if (now > due.a + due.T * 1e3 + MK.lateMs) { due.f = null; st.ch = 1; }
    else if (eng?.api?.ticks && mkBudget(st, now)) {
      try { const ts = (await eng.api.ticks(due.m, 200)) || []; due.f = mkFillOf(ts.map(k => ({ t: +k.timestamp, p: +k.trade_price })), due.a, due.T, due.p, due.in, true); } catch { due.f = null; }
      st.ch = 1;
    }
  }
  for (const r of st.rows) {
    if (r.r || r.x) continue;
    if (now > r.a + (r.mm + MK.expMin) * 60e3) { r.x = 1; st.ch = 1; continue; }
    if (!r.L && (r.f === undefined || r.f === null)) { if (r.f === null) { r.x = 1; st.ch = 1; } continue; }
    const Sb = getS(r.m), j = j0Of(Sb, r.j0t); if (j === -3) { r.x = 1; st.ch = 1; continue; } if (j < 0) continue;
    const slip = cost.slip, mt = mkOut(Sb, j, r.k * (1 + slip / 100), r, cost); if (mt == null) continue;
    if (r.L) { // 산 몫은 실제 산 값(e)으로 같은 계획 결과 (사진 뒤 내려간 것도 셈) · 안 사진 몫은 0 → 차이 = q × 지정가판 − 시장가판
      const q = +r.q || 0, e = +r.e > 0 ? +r.e : null, mk = q > 0 ? (e ? mkOut(Sb, j, e, r, cost) : null) : 0;
      if (mk == null && q > 0 && e) continue;
      r.mt = mt; r.d = r3(q > 0 && mk != null ? q * mk - mt : q * (+r.sv || 0) - (1 - q) * mt); if (mk != null && q > 0) r.mk = mk;
    }
    else { const mk = r.f ? mkOut(Sb, j, r.p, r, cost) : 0; if (mk == null) continue; r.mt = mt; r.mk = mk; r.d = r3(mk - mt); }
    r.r = 1; st.ch = 1;
  }
  if (st.ch) mkSave(st, false, now);
  return st;
}

// ── 증명 · 되돌림 ───────────────────────────────────────────────────────
const stat = xs => { const n = xs.length; if (!n) return { n: 0, mean: null, t: null }; const m = xs.reduce((a, x) => a + x, 0) / n, sd = n > 1 ? Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (n - 1)) : 0; return { n, mean: r3(m), t: sd > 0 ? r2(m / (sd / Math.sqrt(n))) : null }; };
export const mkShadowRows = (st = mkLoad()) => st.rows.filter(r => !r.L && r.r && fin(r.d) && r.a >= (st.from || 0));
export const mkLiveRows = (st = mkLoad()) => st.rows.filter(r => r.L && r.r && fin(r.d) && r.a >= (st.liveAt || 0));
export function mkProof(st = mkLoad()) { const rs = mkShadowRows(st), s = stat(rs.map(r => r.d)); return { ...s, ok: s.n >= MK.proofN && s.mean > 0 && s.t > MK.proofT, fill: rs.length ? Math.round(rs.filter(r => r.f).length / rs.length * 100) : null }; }
// 5분마다: 그림자 → 실전 (🧮 심판) · 실전 최근 20번 평균 < 0 → 그림자로 (다시 증명)
export function mkJudge(cfg, now = Date.now(), st = mkLoad(), say = null) {
  if (mkMode(cfg) !== 'auto') return st.live ? 'live(쉼)' : 'shadow';
  if (!st.live) {
    const P = mkProof(st);
    if (P.ok && refOk('tk:maker', () => ({ rows: mkShadowRows(st).map(r => ({ m: r.m, at: r.a, v: r.d })) }), { ko: '💱 유진 지정가 먼저', now })) {
      st.live = 1; st.liveAt = now; mkSave(st, true, now);
      try { say?.(`💱 유진 지정가 먼저: 증명됨 (${P.n}번 · 평균 차이 +${P.mean}%p · t ${P.t}) → 되돌림·지지·호가·다른 시장 매수는 지정가 ${mkSec(cfg)}초만 (안 사지면 안 삼)`); } catch { /* 말만 */ }
      return 'live';
    }
    return 'shadow';
  }
  const L = mkLiveRows(st).slice(-MK.revN), s = stat(L.map(r => r.d));
  if (s.n >= MK.revN && s.mean < 0) {
    st.live = 0; st.rev = now; st.from = now; mkSave(st, true, now);
    try { say?.(`💱 유진 지정가 먼저: 실전 최근 ${s.n}번 평균 차이 ${s.mean}%p < 0 → 예전 방식으로 되돌림 (그림자에서 다시 증명)`); } catch { /* 말만 */ }
    return 'shadow';
  }
  return 'live';
}
export const mkLiveOn = (cfg, st = mkLoad()) => mkMode(cfg) === 'auto' && !!st.live;
export const mkUse = (cfg, fam, st = mkLoad()) => mkFam(fam) && mkLiveOn(cfg, st);

// ── 실전 주문 (지금 걸린 것 하나) ────────────────────────────────────────
let CUR = null;
export const mkCur = () => CUR;
// 🧱 v228.265 조금만 사져 못 파는 크기(5,000원 밑)일 때만: 모자란 만큼 한 번 더 사는 동안 '지정가만' 을 비켜 줌
//  비상 정지·하루 손실·한도 같은 다른 확인은 그대로 지남 · 한 주문에 한 번 · topMax 원까지만
export async function mkTop(m, fn) {
  const c = CUR; if (!c || c.m !== m) return fn();
  if (c.topped) throw onlyErr('이미 한 번 채움');
  c.topped = 1; c.top = 1;
  try { return await fn(); } finally { c.top = 0; }
}
const brake = eng => !!(eng?.st?.kill || eng?.brakeLevel === 'constrained' || eng?.brakeLevel === 'stopped');
export function mkBegin(eng, o, now = Date.now(), st = mkLoad()) {
  CUR = { m: o.m, p: o.p, a0: +o.ask > 0 ? +o.ask : 0, ask: 0, at: now, uuid: null, vol: 0, placed: 0, cx: 0, tries: 0 };
  st.pend = { m: o.m, p: o.p, at: now }; mkSave(st, true, now);
  if (eng?.broker?.live) mkWatch(eng);
  return CUR;
}
export function mkEndCur(st = mkLoad(), now = Date.now()) { CUR = null; if (st.pend) { st.pend = null; mkSave(st, true, now); } }
// 기다리는 동안 1초마다: 새 매수 멈춤·서킷 브레이커 → 걸린 주문 바로 취소 (브로커가 취소 확인 · 산 만큼만)
function mkWatch(eng, every = 1000) {
  const c = CUR;
  const go = async () => {
    if (CUR !== c) return;
    if (brake(eng) && c.uuid && !c.cx) { c.cx = 1; try { await mkApi(eng).cancel?.(c.uuid); } catch { /* 브로커가 다시 취소 확인 */ } try { eng.log?.(`💱 ${c.m.slice(4)}: 새 매수 멈춤·브레이커 → 걸린 매수 지정가 취소`); } catch { /* 기록만 */ } }
    const h = setTimeout(go, every); h?.unref?.();
  };
  const h = setTimeout(go, every); h?.unref?.();
}
const mkApi = eng => eng?.broker?.api || eng?.api || {};
const onlyErr = w => Object.assign(new Error(`🎯 지정가만: ${w}`), { status: 400, kind: 'mkonly', makerMiss: true });
// 엔진에 붙이기: ① 지정가가 걸린 뒤엔 남은 돈 안 쫓음 (주문 직전 확인이 막음) ② 걸린 주문 id 저장 ③ 시장가·매도호가 지정가로 안 쫓음 ④ 다시 켜지면 걸린 주문 취소 확인
export function mkInstall(eng) {
  if (!eng || eng.__mkOn) return false;
  eng.__mkOn = true;
  const o0 = eng.orderNo;
  if (typeof o0 === 'function') eng.orderNo = function (m, plan = {}) { if (plan?.maker?.yj && CUR && CUR.m === m && CUR.placed && !CUR.top) return '🎯 지정가만 (남은 돈은 안 쫓음)'; return o0.call(this, m, plan); };
  const api = mkApi(eng);
  if (api && !api.__mkW) {
    api.__mkW = 1;
    const bl = api.buyLimit, bm = api.buyMarketKRW, ob = api.orderbook;
    // 걸린 동안 그 코인 호가를 읽으면 매도호가를 적어 둠 (첫 지정가가 매도호가 이상이면 = 매수호가 대기가 아니라 바로 사는 길 → 막음)
    if (typeof ob === 'function') api.orderbook = async function (ms, ...a) {
      const r = await ob.call(this, ms, ...a), c = CUR;
      try { if (c) for (const o of Array.isArray(r) ? r : []) { const one = [].concat(ms); if (o?.market ? o.market !== c.m : !(one.length === 1 && one[0] === c.m)) continue; const k = +o?.orderbook_units?.[0]?.ask_price; if (k > 0) c.ask = k; } } catch { /* 적기만 */ }
      return r;
    };
    if (typeof bl === 'function') api.buyLimit = async function (m, px, vol, ...a) {
      const c = CUR;
      if (!c || c.m !== m) return bl.call(this, m, px, vol, ...a);
      if (c.tries++ > 0 || c.placed) throw onlyErr('매도호가로 안 쫓음'); // 첫 주문(매수호가 지정가)만 · 그 뒤 매도호가 지정가는 막음
      const ak = c.ask || c.a0; if (ak > 0 && +px >= ak) throw onlyErr('매도호가 지정가 안 씀'); // 호가를 못 읽어 넘어간 매도호가 지정가(바로 삼)도 막음
      c.placed = 1; c.vol = +vol || 0; c.p = +px || c.p;
      { const st = mkLoad(); if (st.pend && CUR === c) { st.pend.p = c.p; st.pend.vol = c.vol; st.pend.at0 = Date.now(); mkSave(st, true); } } // 보내기 전에 값 저장 (보낸 뒤 꺼져도 다시 켜질 때 그 값으로 찾음)
      const r = await bl.call(this, m, px, vol, ...a);
      if (r?.uuid && CUR === c) { c.uuid = r.uuid; const st = mkLoad(); if (st.pend) { st.pend.uuid = r.uuid; st.pend.vol = c.vol; st.pend.p = c.p; mkSave(st, true); } }
      return r;
    };
    if (typeof bm === 'function') api.buyMarketKRW = async function (m, krw, ...a) { if (CUR && CUR.m === m && !(CUR.top && +krw <= MK.topMax)) throw onlyErr('시장가로 안 쫓음'); return bm.call(this, m, krw, ...a); };
  }
  { let n = 0; const go = () => mkBoot(eng).then(x => { if (x === 'retry' && ++n < 10) { const h = setTimeout(go, 60e3); h?.unref?.(); } }).catch(() => {}); go(); } // 확인 못 하면 1분 뒤 다시 (10번)
  return true;
}
// 다시 켜짐: 저장된 걸린 주문 → 취소 확인 (id 가 있으면 그 주문 · 없으면 그 코인 매수 대기 중 그 값·그 뒤 것) · 체결분은 브로커 잔고 맞추기가 보유로
export async function mkBoot(eng, { tries = 3, ms = 700, sleep = t => new Promise(r => setTimeout(r, t)) } = {}) {
  const st = mkLoad(), p = st.pend; if (!p) return null;
  const api = mkApi(eng); let ok = !eng?.broker?.live;
  if (!ok && api.cancel) {
    let ids = p.uuid ? [p.uuid] : [];
    if (!ids.length && api.orders) { try { ids = ((await api.orders({ market: p.m, state: 'wait', limit: 20 })) || []).filter(o => o.side === 'bid' && Math.abs(+o.price / p.p - 1) < 1e-6 && Date.parse(o.created_at) >= p.at - 60e3).map(o => o.uuid); } catch { ids = null; } }
    if (ids) {
      ok = true;
      for (const id of ids) {
        let done = false;
        for (let i = 0; i < tries && !done; i++) { try { await api.cancel(id); } catch { /* 이미 끝났을 수 있음 */ } await sleep(ms); try { const x = await api.order?.(id); done = !api.order || x?.state === 'done' || x?.state === 'cancel'; } catch { done = false; } }
        ok = ok && done;
      }
    }
  }
  if (!ok) return 'retry';
  if (st.pend !== p) return 'ok'; // 그사이 새 주문이 걸렸으면 그 기록은 그대로
  st.pend = null; st.e.push([Date.now(), 'tk', 4, null, '']); mkSave(st, true);
  try { eng?.log?.(`💱 다시 켜짐: ${String(p.m).slice(4)} 걸려 있던 매수 지정가를 취소 확인했어요 (사진 몫은 잔고 맞추기가 보유로)`); } catch { /* 기록만 */ }
  return 'ok';
}
// 모의: T초 뒤 체결 목록에 p 아래(한 칸 위면 이하) 거래가 있었어야 사짐 · 그사이 새 매수 멈춤이면 안 삼
export async function mkPaperFill(eng, m, p, inside, t0, T, sleep = ms => new Promise(r => setTimeout(r, ms))) {
  await sleep(T * 1e3);
  if (brake(eng)) return false;
  try { const ts = (await eng.api.ticks(m, 100)) || []; return mkFillOf(ts.map(k => ({ t: +k.timestamp, p: +k.trade_price })), t0, T, p, inside) === 1; } catch { return false; }
}
// 실전 줄 + 성적표 줄 (모든 🎯 기술 매수 시도 · 예전 방식도): kind 0 사짐 · 1 못 삼 · 2 못 삼·달아남 · 3 조금 사짐
export function mkAfter(o, now = Date.now(), st = mkLoad()) {
  const { r, via, px, ask, plan, j0t, live, m, id, run } = o;
  if (!r || !(r.pos || r.miss)) return null;
  let kind = 0, q = 1, slip = null;
  if (r.pos) { const avg = +r.pos.entry; if (avg > 0 && px > 0) slip = r3((avg / px - 1) * 100); const v = +o.vol; if (live && v > 0 && +r.pos.qty > 0) q = Math.min(1, +r.pos.qty / v); if (q < 0.999) kind = 3; }
  else { kind = run ? 2 : 1; q = 0; }
  st.e.push([now, String(via || 'tk').slice(0, 16), kind, slip, r.pos?.id ? String(r.pos.id) : '', o.md === 'live' ? 'live' : 'dry']); // [시각, 길, 결과, 슬리피지%, 보유 id, 모드]
  if (live && ask > 0 && plan) {
    const sv = r.pos && +r.pos.entry > 0 ? r3((ask * (1 + (o.slip ?? 0.05) / 100) / +r.pos.entry - 1) * 100) : 0;
    st.rows.push({ a: now, m, i: id, L: 1, q: r3(q), sv, ...(r.pos && +r.pos.entry > 0 ? { e: +r.pos.entry } : {}), k: ask, p: px, tg: plan.tg, sl: plan.sl, mm: plan.mm || 30, j0t: j0t ?? Math.floor(now / 60e3) + 1, T: o.T || MK.T });
  }
  mkSave(st, true, now);
  return { kind, q, slip };
}
export const mkEnt = () => { try { return mkLoad().e; } catch { return []; } };

// ── 화면 (서버 → 폰 작게) ───────────────────────────────────────────────
export function mkView(cfg = {}, now = Date.now(), st = mkLoad()) {
  const md = mkMode(cfg), P = mkProof(st), L = stat(mkLiveRows(st).slice(-MK.revN).map(r => r.d)), wk = now - 7 * 864e5;
  const e7 = st.e.filter(x => x[0] >= wk);
  const cnt = k => e7.filter(x => x[2] === k).length;
  return { md, on: md === 'auto' && st.live ? 1 : 0, s: mkSec(cfg), n: P.n, m: P.mean, t: P.t, fr: P.fill, ln: L.n, lm: L.mean, f: cnt(0), p: cnt(3), x: cnt(1), r: cnt(2), rev: st.rev || 0 };
}
export function mkIn(x) {
  if (!x || typeof x !== 'object') return null;
  const nn = v => (v == null || v === '' || !fin(+v) ? null : +v), nz = v => Math.max(0, Math.round(nn(v) || 0));
  return { md: ['auto', 'shadow', 'off'].includes(x.md) ? x.md : 'auto', on: x.on ? 1 : 0, s: MK.secs.includes(+x.s) ? +x.s : MK.T, n: nz(x.n), m: nn(x.m), t: nn(x.t), fr: nn(x.fr), ln: nz(x.ln), lm: nn(x.lm), f: nz(x.f), p: nz(x.p), x: nz(x.x), r: nz(x.r), rev: nz(x.rev) };
}
const sg = v => (v == null ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}`);
export function mkLine(v) {
  if (!v) return '';
  if (v.md === 'off') return '💱 지정가 먼저: 끔 (예전 지정가 30초)';
  const st = v.on ? `실전 ${v.s}초 (최근 ${v.ln}번 차이 ${sg(v.lm)}%p)` : `${v.md === 'shadow' ? '기록만' : '그림자'} ${Math.min(v.n, MK.proofN)}/${MK.proofN} · 차이 ${sg(v.m)}%p · t ${v.t ?? '—'}${v.fr != null ? ` · 사질 확률 ${v.fr}%` : ''}`;
  return `💱 지정가 먼저: ${st} · 7일 사짐 ${v.f} · 조금 ${v.p} · 못 삼 ${v.x} · 달아남 ${v.r}`;
}
