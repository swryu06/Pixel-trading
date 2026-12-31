// 🚀 v228.219 회의 매수 더 사기 (대표님 확정 · 바로 실전 · 코드 · AI 0원)
//  ① AI 판단(다인·서진·승우 관망, 확신 부족)은 막지 않고 ×0.5 로 삼 · 막는 것은 코드 결함 3가지(큰 악재·얇은 호가·목표 앞 매도벽)와 손절·한도·손익 규칙만
//  ② 태오 ×1.5: 합의 5점↑ · 찬성 5명↑ · 결함 없음일 때만 · 1회 주문 한도(평소 크기)를 절대 못 넘음 · 손절 나면 자동으로 ×1 + 텔레그램
//  ③ 4.5점↑ 시장가(호가가 얇으면 매도호가 지정가 먼저) · 회의 지정가는 20초 → 안 사지면 지금 값으로 한 번 (기대가 남아 있을 때만)
//  ④ 자리가 꽉 찼을 때 강한 신호면 정체 보유를 먼저 정리 (5점↑ 유진 15분↑ · 4.5점↑ 회의 보유 25분↑)
//  ⑤ 손절 뒤 30분 쉬기 예외: 5.5점↑ · 찬성 5명↑ · 5분 거래대금 급증 → ×0.5
//  ⑥ 즉시 회의 신호: 1시간 거래대금 상위 40개 중 5분 거래대금 급증 · 체결 강도 급등
//  ⑦ 최근 예측이 거꾸로인 직원·지표의 점수 무게 ×0.5
//  그대로: 손절선 · 하루 손실 한도 · 비상 정지 · 브레이커 · 보유 수 · 한 코인 한도 · 최소 주문 · 손절 너무 멂 · 가격 대기 규칙
//  ↩ 스스로 지키기: ×0.5 매수 최근 10건(6건↑) 합 < −1.5% → 하루 쉼
//  ⚙ buyMore 'on' | 'off'(예전) · aggr15 'on' | 'off'(태오 ×1 까지 · 껐다 켜면 자동 브레이크도 풀림)
import { load, save } from './store.js';
import { isScalp } from './sim.js';
import { roundTripPct, openSlots, isTkPos, isDeskPos, isSqzhPos } from './risk.js';
import { riskTeamCode, blitzPlan } from './codecrew.js';
import { ncFatal } from './neutcap.js';
import { s4Res } from './strong4.js';
import { staleSkip } from './stale.js';
import { flowSigs } from './flow.js';
import { pickBuy, EP } from './execpick.js';
import { tgSend } from './notify.js';

export const BM = Object.freeze({
  k: 0.5, small: 3.5, coinMs: 2 * 3600e3, n: 10, minN: 6, sumMin: -1.5, offMs: 86400e3,
  up: 1.5, upScore: 5, buy: 5, fast: 5.5, cool: 5.5, mkt: 4.5, T: 20,
  yjScore: 5, yjMin: 15, slotScore: 4.5, slotMin: 25, band: 0.3,
  top: 40, volX: 3, volMin: 3e7, volUp: 0.2, pollMs: 3 * 60e3,
  wK: 0.5, wMinN: 100, wDays: 30, wMemoMs: 30 * 60e3, st: 'buyMoreSt',
});
const fin = Number.isFinite, r2 = v => Math.round(v * 100) / 100, won = v => Math.round(+v || 0).toLocaleString('ko-KR');
export const bmOn = cfg => !!cfg && cfg.buyMore !== 'off' && cfg.mode !== 'hand';

// ── 상태 { buys: [{ at, m, md }], rest?, from, br?: { at, why }, upFrom } ─────
let ST = null;
export function bmState() {
  if (ST) return ST;
  try { const s = load(BM.st, null); ST = s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { ST = {}; }
  if (!Array.isArray(ST.buys)) ST.buys = [];
  return ST;
}
const stSave = () => { try { ST.buys = ST.buys.slice(-60); save(BM.st, ST); } catch { /* 저장 못 해도 매매 그대로 */ } };
export const _bmReset = () => { ST = null; WM = null; };
const jTrades = () => { try { const t = load('journal', []); return Array.isArray(t) ? t : []; } catch { return []; } };
const tOpen = t => Date.parse(t?.opened || '') || +t?.openedAt || Date.parse(t?.at || '') || 0;
const mine = (T, k, mode, from) => (T || []).filter(t => t && !t.gone && t.ai?.[k] && (t.mode || 'dry') === mode && fin(+t.pct) && tOpen(t) >= from);

// ── ↩ ×0.5 매수 스스로 지키기 → 새로 한 말 | '' ─────
export function bmGuard(st, T, cfg, now = Date.now()) {
  if (st.rest) { if (now < +st.rest.until) return ''; st.from = +st.rest.until; delete st.rest; }
  const last = mine(T, 'bm', cfg?.mode || 'dry', +st.from || 0).sort((a, b) => tOpen(a) - tOpen(b)).slice(-BM.n), s = last.reduce((a, t) => a + +t.pct, 0);
  if (last.length < BM.minN || !(s < BM.sumMin)) return '';
  st.rest = { until: now + BM.offMs, n: last.length, s: r2(s) };
  return `↩ 🚀 ×${BM.k} 회의 매수: 최근 ${last.length}건 합 ${r2(s)}% → 하루 쉼 (승률 방어)`;
}

// ── ② 태오 ×1.5 ─────
const isStop = t => +t.pct < 0 && /stop/i.test(`${t.why || ''} ${t.restWhy || ''}`);
// 최근 3회 중 2회 손절 (연속 2회 포함) → 이유 | ''
export function upBad(T, mode, from = 0) {
  const last = mine(T, 'u15', mode, from).sort((a, b) => (Date.parse(a.at) || 0) - (Date.parse(b.at) || 0)).slice(-3), n = last.filter(isStop).length;
  return n >= 2 ? `최근 ${last.length}회 중 ${n}회 손절` : '';
}
export function upTick(cfg, now = Date.now(), T = null, send = tgSend) {
  const st = bmState();
  if (cfg?.aggr15 === 'off') { if (st.br || !(st.upFrom > 0)) { delete st.br; } st.upFrom = now; return ''; }
  if (st.br) return '';
  const why = upBad(T || jTrades(), cfg?.mode || 'dry', +st.upFrom || 0); if (!why) return '';
  st.br = { at: now, why }; stSave();
  const t = `🛑 태오 ×${BM.up} 자동 브레이크: ${why} → 태오 주문 크기 상한을 ×1.0 으로 낮췄어요 (다시 켜기: 설정에서 '태오 ×1.5'를 껐다 켜기)`;
  try { send(t, `aggr15-${now}`, cfg); } catch { /* 알림만 */ }
  return t;
}
// 코드로 확인된 결함 3가지 → 글 | '' · 손익 비율이 안 맞음은 rr
export function bmCheck({ pick, plan, hv = '', cfg = {}, btc15 = null } = {}) {
  try {
    const v = riskTeamCode(pick, true, false, { plan, rt: roundTripPct(cfg) + (+pick?.book?.spreadPct > 0 ? +pick.book.spreadPct : 0), btc15, re: 1 });
    return { fatal: ncFatal({ hv, code: v.CONS?.onCodes, pick, target: plan?.target_price }), rr: v.NEUT?.rrNo === 'hard' ? '손익 비율이 안 맞음' : '' };
  } catch (e) { return { fatal: `코드 점검 실패 (${String(e?.message || e).slice(0, 30)})`, rr: '' }; } // 확인 못 하면 막음
}
const ge = (v, x) => fin(+v) && v !== null && Math.round(+v * 100) / 100 >= x;
export function up15Ok({ cfg, score, buy, hv = '', pick, plan, btc15 = null }) {
  if (!bmOn(cfg) || cfg.aggr15 === 'off' || !ge(score, BM.upScore) || !(+buy >= BM.buy) || bmState().br || upBad(jTrades(), cfg.mode || 'dry', +bmState().upFrom || 0)) return false;
  return !bmCheck({ pick, plan, hv, cfg, btc15 }).fatal;
}
// 압도적 신호 지름길 (토론·AI 리스크 팀 생략) 후보
export const bmFast = (cfg, top) => bmOn(cfg) && ge(top?.total, BM.fast) && +top?.cnK >= BM.buy;

// ── ⑦ 예측이 거꾸로인 직원·지표 (최근 30일 순위 실력) ─────
let WM = null;
export function lowSkill(R = {}) { return Object.keys(R).filter(k => { const x = R[k]; return x && fin(x.ic) && +x.n >= BM.wMinN && (x.ic < 0 || x.status === 'low' || x.status === 'mute'); }); }
export const bmWeight = (low, k) => ((low || []).includes(k === 'TARO_CODE' ? 'TARO' : k) ? BM.wK : 1);
export function bmLow(cfg, rank, list, now = Date.now()) {
  if (!bmOn(cfg)) return [];
  if (WM && now - WM.at < BM.wMemoMs && now >= WM.at) return WM.low;
  let low = []; try { low = lowSkill(rank(list().filter(p => now - (typeof p.at === 'number' ? p.at : Date.parse(p.at)) <= BM.wDays * 86400e3))); } catch { low = []; }
  WM = { at: now, low }; return low;
}

// ── ⑥ 5분 거래대금 급증 (1분 시세 기록 · 요청 0) → { x 배, v5 원, up % } | null ─────
export function volSurge(polls, m, now = Date.now()) {
  const h = (polls || []).filter(p => now - p.at <= 61 * 60e3 && p.at <= now + 5e3 && fin(p.acc?.[m])), last = h.at(-1);
  if (!last || now - last.at > BM.pollMs) return null;
  let v5 = 0, vb = 0, i0 = -1;
  for (let i = 1; i < h.length; i++) { const a = h[i].acc[m], b = h[i - 1].acc[m], d = a >= b ? a - b : a; if (last.at - h[i - 1].at <= 5.5 * 60e3) { v5 += d; if (i0 < 0) i0 = i - 1; } else vb += d; }
  if (i0 < 1) return null;
  const m5 = (last.at - h[i0].at) / 60e3, mb = (h[i0].at - h[0].at) / 60e3; if (!(m5 >= 3) || !(mb >= 10) || !(vb > 0)) return null;
  const p0 = +h[i0].px?.[m], p1 = +last.px?.[m];
  return { x: r2(v5 / m5 / (vb / mb)), v5: Math.round(v5), up: p0 > 0 && p1 > 0 ? r2((p1 / p0 - 1) * 100) : null };
}
export const isSurge = s => !!s && s.x >= BM.volX && s.v5 >= BM.volMin;

// ── ④ 정체 보유: 자리 비울 하나 ─────
export function bmVictim(positions, pxOf, score, cfg = {}, now = Date.now()) {
  const rt = roundTripPct(cfg), band = Math.max(BM.band, rt), out = [];
  for (const p of positions || []) {
    const px = +pxOf(p.market); if (!(px > 0) || !(p.entry > 0) || p.mode === 'hand' || !p.auto) continue;
    const yj = isTkPos(p) || isDeskPos(p) || isSqzhPos(p), age = (now - +p.openedAt) / 60e3;
    if (!ge(score, yj ? BM.yjScore : BM.slotScore) || !(age >= (yj ? BM.yjMin : BM.slotMin)) || Math.abs(px / p.entry - 1) * 100 > band) continue;
    if (p.big4 || p.dca || p.hodl || p.via === 'hunt' || p.dk?.hot || p.adding || p.split || p.sellAgain || p.partialDone || p.halfDone || p.ran || p.locked || (p.stop > 0 && p.stop >= p.entry)) continue;
    if (yj ? p.target > p.entry && px >= p.entry + 0.7 * (p.target - p.entry) : staleSkip(p, px, cfg)) continue;
    out.push({ p, px, yj, age });
  }
  return out.sort((a, b) => b.yj - a.yj || b.age - a.age)[0] || null;
}

// ── ① 막힌 후보 → ×0.5 매수 결과 | { no } ─────
const HOLDS = ['zen', 'ace', 'insp', 'risk', 'orc'], OUTS = ['conf', 'lowconf', 'insp'];
export const bmRow = res => (Array.isArray(res?.board) ? res.board.find(b => b?.market === res.market) : null);
export function bmTry(eng, res, now = Date.now()) {
  const cfg = eng?.cfg || {}, no = w => ({ no: w });
  if (!bmOn(cfg) || !isScalp(cfg) || !res?.market || !res.pick || res.extra || res.bigIn || res.mf || res.bm || res.s4) return no('');
  if (res.decision !== 'BUY' && !HOLDS.includes(res.reason)) return no('');
  const row = bmRow(res), sc = +row?.total, px = +res.pick.ticker?.price; if (!fin(sc) || !(sc > 0) || !(px > 0)) return no('');
  const st = bmState(), mode = cfg.mode || 'dry';
  const g = bmGuard(st, jTrades(), cfg, now); if (g) { stSave(); eng.ui?.say?.('ACE', g); }
  if (st.rest) return no('성적이 나빠 하루 쉼');
  if ((eng.st?.positions || []).some(p => p.market === res.market)) return no('이미 보유');
  if (st.buys.some(b => b.m === res.market && b.md === mode && now - b.at < BM.coinMs)) return no('같은 코인 2시간 안');
  const ok = p => +p?.stop_price > 0 && +p.stop_price < px && +p.target_price > px;
  let plan = [res.plan, res.bmP].find(ok); if (!plan) { try { plan = blitzPlan(res.pick, true); } catch { plan = null; } }
  if (!ok(plan)) return no('계획 없음');
  const c = bmCheck({ pick: res.pick, plan, hv: row.hv || res.pick.hv || '', cfg, btc15: eng.btc15?.() ?? null });
  if (c.fatal || c.rr) return no(c.fatal || c.rr);
  const r = s4Res({ ...res, plan }, {}); delete r.s4; delete r.ai.s4; delete r.reason;
  r.pick = { ...res.pick, bm: 1 }; r.ai.bm = 1; r.bm = 1; r.guard.size_multiplier = BM.k;
  r.zen = { key_evidence: [], ...r.zen, thesis: r.zen?.thesis || `합의 점수 ${sc}점 · 코드로 확인된 결함 없음`, invalidation: r.zen?.invalidation || '손절가 이탈' };
  r.debate = Array.isArray(r.debate) ? r.debate : []; r.analysts ||= {};
  return { res: r, sc };
}
const WHO = { zen: '다인 관망', ace: '승우 관망', insp: '다인 감사 반대', orc: '다인 거절 예측', risk: '리스크 팀 반대', conf: '승우 확신 부족', lowconf: '확신도 부족' };

// ── 엔진에 붙이기 (simpass 설치 자리) ─────
export function bmInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.bmInst) return;
  P.bmInst = 1;
  const wrap = (k, fn) => { const o = P[k]; if (typeof o !== 'function') return; P[k] = Object.assign(function (...a) { return fn.call(this, o, a); }, o); };
  // ×0.5 후보에만: AI 확신·다인 거부·배운 비용 문턱을 넘김 (가격 대기 · 진짜 하락 · 손절 멂은 그대로)
  wrap('needConf', function (o, a) { return this.bmNc ? 0 : o.apply(this, a); });
  wrap('v196Pre', function (o, a) { const r = o.apply(this, a); return a[0]?.bm && r === 'lowconf' ? '' : r; });
  wrap('inspVeto', function (o, a) { return a[0]?.bm ? null : o.apply(this, a); });
  wrap('feeMinFor', function (o, a) { return a[0]?.bm ? 0 : o.apply(this, a); });
  wrap('propose', async function (o, a) {
    const res = a[0];
    try {
      if (bmOn(this.cfg) && res?.guard && res.market) {
        const row = bmRow(res), sc = +row?.total, g = res.guard, meet = res.decision === 'BUY' && !res.mf && !res.wm && !res.extra && !res.forceProbe;
        if (meet && row && g.size_multiplier > 0 && g.size_multiplier < BM.k) g.size_multiplier = BM.k; // AI 배율은 ×0.5 ~ ×1.5
        if (this.bmCool?.[res.market] && row && ge(sc, BM.cool) && +row.cnK >= BM.buy && isSurge(volSurge(this.polls, res.market))) {
          this.bmGo = { m: res.market, until: Date.now() + 60e3 }; g.size_multiplier = Math.min(BM.k, +g.size_multiplier || 1); res.ai = { ...(res.ai || {}), bm: 1 };
          this.ui?.say?.('GUARD', `🔥 ${res.name}: 손절 뒤 쉬는 중이지만 합의 ${sc}점 · 찬성 ${row.cnK}명 · 거래대금 급증이라 ×${BM.k} 로 다시 들어갑니다`);
        }
        const u = +g.size_multiplier > 1 && !!g.team?.AGGR?.up15;
        if (u) { res.ai = { ...(res.ai || {}), u15: 1 }; delete res.dw5; }
        if (res.plan) res.plan = { ...res.plan, ...(fin(sc) ? { bmS: r2(sc) } : {}), ...(u ? { up15: 1 } : {}) };
      }
    } catch { /* 예전 크기 */ }
    const k = this.bmNc; this.bmNc = res?.bm ? 1 : 0; let pr;
    try { pr = o.apply(this, a); } finally { this.bmNc = k; } // 확신 기준은 propose 첫 줄(동기)에서만 읽음
    return pr;
  });
  // 주문 직전 (×1.5 는 risk.js sizePlan 이 평소 크기 = 1회 한도까지만): 이 주문의 점수·손절·목표를 주문 방식 고르기에 넘김
  wrap('closeAsk', function (o, a) {
    try {
      const pd = this.st?.pending;
      if (pd && a[0] && a[0] !== '반려') {
        this.bmOrd = bmOn(this.cfg) && !pd.topUp && pd.scalp ? { id: pd.id, s: +pd.plan?.bmS, sp: +pd.stopPct, tp: +pd.targetPct } : null;
      }
    } catch { /* 주문 그대로 */ }
    return o.apply(this, a);
  });
  wrap('approveNow', async function (o, a) { try { return await o.apply(this, a); } finally { this.bmGo = null; this.bmOrd = null; } });
  wrap('makerPre', function (o, a) { const r = o.apply(this, a); if (r?.plan && ge(a[0]?.plan?.bmS, BM.mkt) && bmOn(this.cfg)) { const { plan, ...x } = r; return x; } return r; });
  // ③ 주문 방식
  wrap('epBuy', function (o, a) {
    const pk = o.apply(this, a), q = this.bmOrd, [, krw, , plan, ob] = a;
    if (!pk || !q || plan?.posId !== q.id) return pk;
    if (ge(q.s, BM.mkt)) return ['lim', 'split'].includes(pk.sty) ? { ...(pickBuy({ krw, ob, plan, urgent: true }) || pk), why: `합의 ${q.s}점 바로 체결` } : pk;
    if (pk.sty !== 'lim') return pk;
    try {
      const b = this.broker, self = this; // 20초 안에 안 사지면 지금 값으로 한 번 · 처음 목표까지 남은 폭 − 비용 ≥ 손절 폭인 데까지만 (최대 ⚙ 승인 뒤 허용 폭)
      if (b && !b.bmMk && typeof b._makerBuy === 'function') {
        const m0 = b._makerBuy; b.bmMk = 1;
        b._makerBuy = function (mk, w, it, seen, x, p0, pl = {}) {
          const n = self.bmOrd; if (n && pl?.posId === n.id && pl.maxMove === EP.runCap) pl = { ...pl, maxMove: bmMove(n, self.cfg) };
          return m0.call(this, mk, w, it, seen, x, p0, pl);
        };
      }
    } catch { /* 예전 폭 */ }
    return { ...pk, T: Math.min(pk.T, BM.T) };
  });
  // ⑤ 손절 뒤 쉬기 예외 (회의 후보에서 안 빼고, 점수·거래대금이 되면 주문도 통과)
  wrap('ghostOf', function (o, a) { if (this.bmCut) this.bmP = a[0]?.market || null; return o.apply(this, a); });
  wrap('protOff', function (o, a) {
    const off = o.apply(this, a), e = this; if (!bmOn(this.cfg) || off?.cool) return off;
    e.bmCut = 1; e.bmP = null; queueMicrotask(() => { e.bmCut = 0; e.bmP = null; }); // 후보 빼기 고리(동기) 안에서만
    return Object.create(off || {}, { cool: { get() { const m = e.bmP; if (!m || !isSurge(volSurge(e.polls, m))) return false; (e.bmCool ||= {})[m] = Date.now(); return true; } } });
  });
  wrap('protNow', function (o, a) {
    this.bmP = null; const r = o.apply(this, a), g = this.bmGo; this.bmP = null;
    return g && a[0] === g.m && Date.now() < g.until ? r.map(h => (h.rule === 'cool' ? { ...h, off: true } : h)) : r;
  });
  wrap('v175Wide', function (o, a) {
    const w = o.apply(this, a);
    try { if (w?.sp?.blk?.length && bmOn(this.cfg)) { const ub = this.st?.upBlock || {}, now = Date.now(); w.sp.blk = w.sp.blk.filter(m => ub[m] > now || !isSurge(volSurge(this.polls, m, now)) || this.protNow(m).some(h => !h.off && ['week'].includes(h.rule))); } } catch { /* 예전 그대로 */ }
    return w;
  });
  // ④ 자리가 꽉 차도 비울 정체 보유가 있으면 회의를 엶 (다른 막는 규칙은 그대로 다시 봄)
  P.bmFull = function () { return openSlots([...(this.st?.positions || []), ...(this.pendBids?.() || [])]) >= +this.cfg.maxOpen; };
  P.bmSpot = function (score, now = Date.now()) { return bmOn(this.cfg) && isScalp(this.cfg) ? bmVictim(this.st?.positions, m => this.prices?.[m], score, this.cfg, now) : null; };
  wrap('block', function (o, a) {
    const r = o.apply(this, a);
    if ((a[1] && !a[4]) || !/^동시 보유/.test(r) || !this.bmSpot(BM.yjScore)) return r;
    const c = this.cfg; this.cfg = { ...c, maxOpen: 99 }; try { return o.apply(this, a); } finally { this.cfg = c; }
  });
  P.bmRoom = async function (res) {
    const row = bmRow(res), sc = +row?.total;
    if (!row || !ge(sc, BM.slotScore) || !this.bmFull() || (this.st.positions || []).some(p => p.market === res.market)) return false;
    if (res.decision !== 'BUY' && !HOLDS.includes(res.reason)) return false;
    const c = bmCheck({ pick: res.pick, plan: res.plan || res.bmP || blitzPlan(res.pick, true), hv: row.hv || '', cfg: this.cfg, btc15: this.btc15?.() ?? null }); if (c.fatal || c.rr) return false;
    if (res.decision !== 'BUY' && bmTry(this, res).no) return false;
    const pn = this.protNow(res.market); if (pn.some(h => !h.off)) return false; // 어차피 못 사는 코인이면 안 비움
    const v = this.bmSpot(sc); if (!v) return false;
    this.ui?.say?.('WATCH', `🔁 ${res.name}: 합의 ${sc}점인데 자리가 꽉 차서, ${Math.round(v.age)}분째 제자리인 ${v.p.name || v.p.market}(${v.yj ? '유진' : '회의'})을 먼저 정리합니다`);
    await this.close(v.p, 'stale', v.px);
    if (this.st.positions.includes(v.p) && v.p.sellAgain?.why === 'stale') delete v.p.sellAgain;
    return !this.bmFull();
  };
  wrap('buyStep', async function (o, a) {
    const res0 = a[0], all = [res0, ...(Array.isArray(res0?.others) ? res0.others : [])].filter(r => r?.market), now = Date.now();
    const on = bmOn(this.cfg) && isScalp(this.cfg), n0 = new Set((this.st?.positions || []).map(p => p.id));
    if (on) { try { for (const r of [...all].sort((x, y) => (+bmRow(y)?.total || 0) - (+bmRow(x)?.total || 0))) if (await this.bmRoom(r)) break; } catch { /* 자리 그대로 */ } }
    const out = await o.apply(this, a);
    try {
      const pd = this.st?.pending;
      if (!on || out === 'buy' || out === 'probe' || (pd && pd.status !== 'done') || (this.st?.positions || []).some(p => !n0.has(p.id))) return out;
      const c = all.map(r => ({ r, sc: +bmRow(r)?.total || 0 })).filter(x => x.r.decision !== 'BUY' || (x.r === res0 && OUTS.includes(out))).sort((x, y) => y.sc - x.sc);
      for (const { r } of c) {
        if ((this.st?.waits || []).some(w => w?.market === r.market)) continue; // 🪝 가격 대기를 건 코인은 그 가격에서 삼 (대기 규칙 그대로)
        const x = bmTry(this, r, now);
        if (!x.res) { if (x.no) this.log?.(`🚀 ${r.name || r.market}: ×${BM.k} 매수 안 함 (${x.no})`, 'GUARD'); continue; }
        this.ui?.say?.('ACE', `🚀 ${r.name || r.market} ${x.sc}점: ${WHO[r.decision === 'BUY' ? out : r.reason] || 'AI 반대'}이지만 코드로 확인된 큰 결함이 없어 ${this.cfg.meetSmall === 'on' && !ge(x.sc, 4) ? '6,000원만' : `×${BM.k} 로`} 삽니다 (손절선 그대로)`);
        const o2 = (await this.propose(x.res)) || 'buy';
        if (o2 === 'buy' || o2 === 'probe') {
          const m = r.market; bmState().buys.push({ at: now, m, md: this.cfg.mode || 'dry' }); stSave();
          for (const y of all) if (y.market === m) { delete y.acd; delete y.amW; y.wait = null; } // 같은 코인 가격 대기는 이미 샀으니 안 검
          try { for (const w of [...(this.acOn || [])]) if (w?.m === m && !w.done) this.acEnd?.(w, 'bm'); } catch { /* 표시만 */ }
          try { for (const w of [...(this.amOn || [])]) if (w?.m === m && !w.done) this.amEnd?.(w, 'bm'); } catch { /* 표시만 */ }
          if (Array.isArray(this.st?.waits)) { this.st.waits = this.st.waits.filter(w => w?.market !== m); this.save?.(); }
          this.bmLast = { at: now, m }; return o2;
        }
        if (o2 === 'latewait') return out; // 가격 대기로 바뀜
      }
    } catch (e) { this.log?.(`🚀 ×${BM.k} 매수 확인 오류: ${e?.message || e}`, 'GUARD'); }
    return out;
  });
  // ⑥ 즉시 회의 신호 (지킴·시간당 횟수·예산은 예전 그대로)
  wrap('imSigs', function (o, a) {
    const out = o.apply(this, a);
    try { if (bmOn(this.cfg)) out.push(...this.bmSigs(a[0] ?? Date.now())); } catch { /* 다음에 */ }
    return out;
  });
  P.bmSigs = function (now = Date.now()) {
    const at = this.polls?.at?.(-1)?.at || 0, px = m => this.prices?.[m] ?? this.polls?.at(-1)?.px?.[m] ?? null;
    if (this.bmTop?.at !== at) {
      const hv = this.hourValues?.(now) || {}, ms = Object.entries(hv).sort((x, y) => y[1] - x[1]).slice(0, BM.top).map(x => x[0]);
      this.bmTop = { at, ms, vol: ms.map(m => ({ m, ...(volSurge(this.polls, m, now) || {}) })).filter(s => isSurge(s) && s.up >= BM.volUp) };
    }
    const seen = new Set(this.imWatchMs?.() || []), T = this.bmTop;
    return [...T.vol.map(s => ({ src: 'vol', m: s.m, vx: s.x, p1: s.up, px: px(s.m), score: s.x })), ...flowSigs(this.imFl || {}, T.ms.filter(m => !seen.has(m)), now, undefined, this.rt?.subSince || {})];
  };
  wrap('v175Tick', function (o, a) {
    const r = o.apply(this, a);
    try { const now = Date.now(); if (now - (this.bmAt || 0) >= 30e3) { this.bmAt = now; const t = upTick(this.cfg, now); if (t) this.ui?.say?.('AGGR', t); } } catch { /* 다음에 */ }
    return r;
  });
}
// 정정 주문 때 허용할 오름 폭 % (예전 0.3 ~ 최대 ⚙ approvalMaxMovePct)
export const bmMove = (q, cfg = {}) => { const hi = Math.max(EP.runCap, +cfg.approvalMaxMovePct || 0), left = q.tp - roundTripPct(cfg) - q.sp; return fin(left) ? r2(Math.max(EP.runCap, Math.min(hi, left))) : EP.runCap; };
