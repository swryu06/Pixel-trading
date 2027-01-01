// 🎯 v228.69 목표가에 미리 매도 걸어두기 (코드 · AI 0원 · ⚙ tpLimit 'auto' 기본 = 그림자 → 증명 뒤 실전 · 'shadow' 기록만 · 'off' 끔)
//  예전: 목표가는 5초 점검·빠른 감시가 본 뒤 시장가로 팖 → 슬리피지 · 꼬리만 찍고 내려오면 놓침
//  실전(증명 뒤 · 실전 보유만): 목표가가 진짜 파는 자리인 보유(mfetgt tgtExit + 🏃·📦·📈·나눠 사기·🐘·🗜·직접 주문·절반 익절·잠금·더 사는 중 뺌)에
//        목표가를 빗썸 호가 단위로 올림(목표 이상 · 아래로는 절대 안 감)한 값에 전량 지정가 매도를 미리 걺 → pos.tl = { id, px, qty, at }
//  다른 매도(손절·추적·시간·회의·킬·정리·유의·수동·절반…)는 모두 engine.close 를 지남 → 그 앞에서 걸린 주문을 먼저 취소하고 끝(취소·체결)을 확인한 뒤에만 팖
//        취소 결과를 모르면 팔지 않고 10초 뒤 다시 (두 번 안 팖) · 그사이 다 팔렸으면 '목표가' 로 기록하고 다시 안 팖
//        일부만 팔렸으면: 팔린 양은 '목표가' 일부 매도로 기록(평소 일부 매도 길) → 남은 양은 원래 이유로 시장가 (가장 단순하고 장부가 안 어긋남)
//  목표가 바뀜(학습 목표·더 사기 평균·잠금 등) → 취소 뒤 새 목표가로 다시 걺 (60초에 한 번까지) · 더 사기 주문 전에도 먼저 취소
//  체결 확인: 5초마다 (한 번에 3개까지) · 값이 걸린 값 이상이면 바로 · 다 팔림 → 평소 매도 길(일지·손익·텔레그램)로 '목표가' 기록
//  다시 켜짐: 첫 점검에서 빗썸 대기 주문과 기록(st.tlReg)을 맞춤 → 보유가 있으면 다시 붙임 · 없으면 취소(고아) · 잔고 비교는 걸린 코인을 문제로 안 봄
//  그림자: 모든 해당 보유(가상 포함)에서 '걸었다면' 을 채점 (값이 걸린 값 + 1틱 이상 거래됐거나, 걸린 값을 2번 이상 찍음 = 체결로 봄)
//        걸었다면 − 실제 (같은 수수료 · 지정가는 슬리피지 없음) · 증명: 30번↑ · 평균 > 0 · t > 1 · '닿기만 하고 손절로 끝난' 경우 0
//        되돌림: 실전 최근 20번 합(실제 − 목표가에서 시장가였다면) < 0 → 3일 그림자 · 고아 주문·두 번 판 것 발견 → 바로 끄고 GUARD 알림
//  저장 'tpLimitLog' · 어떤 오류도 매매로 안 던짐 (매도 길 오류는 '다시 시도' 로)
import { refOk } from './labrf.js'; // 🧮 v228.92 증명 심판 (보류면 그림자 그대로 · 다음에 다시)
import { load, save, srvView, roWatch } from './store.js';
import { Broker, noFill, unknownErr } from './broker.js';
import { tickAt, tickDec, tickLearnErr } from './tickat.js'; // 🎯 v228.118 호가 단위 배우기
import { tgtExit, laneOf } from './mfetgt.js';
import { isDeskPos, isSqzhPos, isTkPos } from './risk.js';

export const TL = Object.freeze({
  key: 'tpLimitLog', keep: 600, proofN: 30, tMin: 1, actN: 20, offMs: 3 * 864e5, pollMs: 5e3, pollNowMs: 1500, pollMax: 3,
  replaceMs: 60e3, graceMs: 6e3, graceStepMs: 1500, cancelTries: 3, cancelMs: 400, freeTries: 5, freeMs: 600, minKRW: 5000,
  touchN: 2, upMax: 0.25, unkMs: 30e3, failMs: 5 * 60e3, proofEveryMs: 60e3, saveMs: 10e3, bootRetryMs: 30e3, regMax: 60,
});
export const TL_MODES = Object.freeze(['auto', 'shadow', 'off']);
export const tlModeOf = cfg => (TL_MODES.includes(cfg?.tpLimit) ? cfg.tpLimit : 'auto');
const fin = Number.isFinite;
const r2 = x => +(+x).toFixed(2), r3 = x => +(+x).toFixed(3);
const sg = x => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(r2(x))}%`;
const kday = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const nEq = (a, b) => Math.abs(+a - +b) <= 1e-9 * Math.max(1, Math.abs(+a), Math.abs(+b));
const dSleep = ms => new Promise(r => setTimeout(r, ms));
const unk = msg => Object.assign(new Error(msg), { unknown: true });
export const fmtPx = p => (+p >= 100 ? Math.round(+p).toLocaleString('en-US') : String(+(+p).toPrecision(6)));

// 목표가 → 빗썸 호가 단위로 올린 값 (목표 이상 · 아래로는 절대 안 감) · 단위가 너무 커서 0.25% 넘게 올라가면 0 (안 검)
//  🎯 v228.118 코인(m)을 주면 표 · 빗썸 오류에서 배운 칸 · 호가 목록 칸 사이 중 가장 넓은 칸 (tickAt)
export function tlPrice(tg, m = '') {
  tg = +tg; if (!(tg > 0)) return 0;
  const tk = x => tickAt(m, x);
  const t = tk(tg); let px = Math.ceil(tg / t - 1e-9) * t;
  const t2 = tk(px); if (t2 !== t) px = Math.ceil(px / t2 - 1e-9) * t2; // 단위 경계 (999.9 → 1000)
  const d = tickDec(tk(px));
  px = +px.toFixed(d);
  if (px < tg) px = +(px + tk(px)).toFixed(d); // 소수 반올림으로 목표 밑이 되면 한 칸 위
  return (px / tg - 1) * 100 > TL.upMax ? 0 : px;
}

// 미리 걸 수 있는 보유 (목표가에 닿으면 정말 그 자리에서 전부 파는 것만)
export const tlElig = (p, cfg = {}) => !!p && p.mode !== 'hand' && !p.srv && +p.target > 0 && +p.qty > 0 && +p.entry > 0 && tgtExit(p)
  && !p.ride && !p.ran && !p.big4 && !p.dca && !p.ssp && !isSqzhPos(p) && !p.sqh && !p.partialDone && !p.halfDone && !p.locked && !p.sellAgain
  && !(p.lad && ['wait', 'buy'].includes(p.lad.st)) && !p.dka?.pend && !p.closedWhy
  && !(!p.scalp && !isDeskPos(p) && +cfg.partialTakePct > 0 && +cfg.partialTakePct < 100); // 스윙 절반 익절이면 목표가에서 절반만 팖

// ── 빗썸 주문 (순수 · api 만) ───────────────────────────────────────────
const fillOf = (o, px) => {
  const tr = Array.isArray(o?.trades) ? o.trades : [], vol = tr.reduce((s, t) => s + +t.volume, 0) || +o?.executed_volume || 0;
  return { fv: vol, ff: tr.reduce((s, t) => s + +t.funds, 0) || +o?.executed_funds || vol * (+o?.price > 0 ? +o.price : px), fe: +o?.paid_fee || 0 };
};
const putFin = (t, o) => Object.assign(t, { fin: 1, st: o.state, ...fillOf(o, t.px) });
const ordHit = (o, t) => o && o.side === 'ask' && (!o.market || o.market === t.m) && nEq(o.price, t.px) && Math.abs(+o.volume - t.qty) <= 1e-8 + t.qty * 1e-6 && !(Date.parse(o.created_at) < +t.at - 5e3);
// uuid 를 모르는 주문 (시간 초과): 빗썸 대기 → 완료·취소 목록에서 같은 값·양·시각 · 못 읽으면 throw
export async function findTl(api, t) {
  for (const state of ['wait', 'done', 'cancel']) {
    const os = await api.orders({ market: t.m, state, limit: 100 });
    const o = (Array.isArray(os) ? os : []).find(x => ordHit(x, t) && (state === 'wait' || +x.executed_volume > 0 || x.trades?.length));
    if (o) return { ...o, state: o.state || state };
  }
  return null;
}
const BUYING = new Map(); // 🔧 검사 2: 지금 사는 중인 코인 (실전 broker.buy 앞뒤) → 그사이 새로 걸지 않음 (잔고 '산 뒤 − 산 전' 이 묶인 코인으로 어긋나지 않게)
const CLR = new WeakMap(), PLC = new WeakMap(); // 취소 중 (같은 주문을 두 곳이 동시에 취소하지 않게) · 거는 중
// 걸린 주문 취소 → 끝(취소·체결) 확인 → t 에 체결량 (fin=1) · 확인 못 하면 throw (unknown: 팔지 말고 다음에)
export function clearTl(api, t, { sleep = dSleep, now = Date.now() } = {}) {
  if (!t || t.fin) return Promise.resolve(t);
  if (CLR.has(t)) return CLR.get(t);
  const p = (async () => {
    if (PLC.has(t)) { try { await PLC.get(t); } catch { /* 결과 모름 → 아래에서 목록으로 */ } }
    if (t.fin) return t;
    if (!t.id || t.id === '?') {
      let o; try { o = await findTl(api, t); } catch { throw unk('🎯 걸어 둔 목표가 매도를 빗썸 목록에서 못 읽었어요'); }
      if (!o) { if (now - (+t.at || 0) < TL.unkMs) throw unk('🎯 걸어 둔 목표가 매도가 아직 빗썸 목록에 안 보여요'); Object.assign(t, { fin: 1, st: 'none', fv: 0, ff: 0, fe: 0 }); return t; }
      t.id = String(o.uuid);
      if (o.state === 'done' || o.state === 'cancel') return putFin(t, o);
    }
    for (let i = 0; i < TL.cancelTries; i++) {
      if (i) await sleep(TL.cancelMs);
      try { await api.cancel(t.id); } catch { /* 이미 끝났을 수 있음 */ }
      let x = null; try { x = await api.order(t.id); } catch { x = null; }
      if (x && (x.state === 'done' || x.state === 'cancel')) return putFin(t, x);
    }
    throw unk('🎯 걸어 둔 목표가 매도 취소를 아직 확인 못 했어요');
  })().finally(() => CLR.delete(t));
  CLR.set(t, p);
  return p;
}
// 체결 확인만 (취소 안 함): 끝났으면 fin · 일부 체결이면 pv·pAt
export async function pollTl(api, t, now = Date.now()) {
  if (!t || t.fin || PLC.has(t) || CLR.has(t)) return t;
  if (!t.id || t.id === '?') {
    let o; try { o = await findTl(api, t); } catch { return t; }
    if (!o) { if (now - (+t.at || 0) >= TL.unkMs) Object.assign(t, { fin: 1, st: 'none', fv: 0, ff: 0, fe: 0 }); return t; }
    t.id = String(o.uuid);
    if (o.state === 'done' || o.state === 'cancel') return putFin(t, o);
    return t;
  }
  let x; try { x = await api.order(t.id); } catch { return t; }
  if (x?.state === 'done' || x?.state === 'cancel') return putFin(t, x);
  const v = fillOf(x, t.px).fv; if (v > 0) { t.pv = v; t.pAt ||= now; }
  return t;
}

// ── 그림자 (순수) ──────────────────────────────────────────────────────
export function tlSeeInit(p) { const px = tlPrice(p.target, p.market); return px ? { o: p.openedAt, e: +p.entry, px, tk: tickAt(p.market, px), tn: 0, hit: 0, tch: 0 } : null; }
// 값 하나: 걸린 값 + 1틱 이상 거래 = 체결 · 걸린 값을 touchN 번 찍음 = 체결로 봄 (거래량 대신)
export function tlSee(k, px, now = Date.now(), tg = 0) {
  if (!k || k.end || !(px > 0)) return k;
  if (px >= k.px - 1e-12) { if (!k.tch) { k.tch = now; k.tg = +tg || k.px; } }
  if (k.fAt) return k;
  if (px >= k.px + k.tk - 1e-12) { k.hit = 1; k.fAt = now; } else if (px >= k.px - 1e-12 && ++k.tn >= TL.touchN) k.fAt = now;
  return k;
}
// 거래 끝 → 줄 · 같은 수수료(빗썸 지정가·시장가 같음) · 지정가는 슬리피지 없음
//  그림자: d = 걸었다면 − 실제 (체결로 봤으면 걸린 값 · 아니면 실제와 같음) · rk = 닿기만 했는데 손절로 끝남
//  실전: dl = 실제 − 목표가에서 시장가였다면 (목표가에 닿았을 때만 · 아니면 0)
export function tlRow(k, { exit, why = '', feePct = 0.04, slipPct = 0.1, act = false, at = Date.now(), m = '', ln = '' } = {}) {
  if (!k || !(exit > 0) || !(k.e > 0)) return null;
  const f = Math.max(0, +feePct || 0) / 100, nf = x => x * (1 - f) / (k.e * (1 + f)) * 100;
  if (act) {
    const x = k.lim && k.fx > 0 ? k.fx : exit, cf = (k.tg || k.px) * (1 - Math.max(0, +slipPct || 0) / 100);
    return { at, m, ln, act: 1, lim: k.lim ? 1 : 0, dl: k.tch ? r3(nf(x) - nf(cf)) : 0, why: String(why).slice(0, 12) };
  }
  const fill = !!k.fAt;
  return { at, m, ln, act: 0, fill: fill ? 1 : 0, hit: k.hit ? 1 : 0, d: fill ? r3(nf(k.px) - nf(exit)) : 0, ...(fill && !k.hit && /stop/.test(String(why)) ? { rk: 1 } : {}), why: String(why).slice(0, 12) };
}

// ── 저장 · 증명 ────────────────────────────────────────────────────────
const blank = () => ({ v: 1, rows: [], st: {} });
export function tlLoad() {
  try { const v = load(TL.key, null); if (!v || typeof v !== 'object') return blank(); return { ...blank(), ...v, rows: Array.isArray(v.rows) ? v.rows : [], st: v.st && typeof v.st === 'object' ? v.st : {} }; } catch { return blank(); }
}
export function tlSave(v) { try { v.rows = v.rows.slice(-TL.keep); save(TL.key, v); } catch { /* 기록만 */ } return v; }
export function tStat(xs) {
  const n = xs.length; if (n < 2) return { n, mean: n ? r3(xs[0]) : 0, t: 0 };
  const mean = xs.reduce((a, b) => a + b, 0) / n, sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1));
  return { n, mean: r3(mean), t: sd > 1e-9 ? r2(mean / (sd / Math.sqrt(n))) : (mean > 0 ? 99 : 0) };
}
// 📐 v228.111 기술 길(ln 'tk:…') 줄은 tplimit 자기 증명·되돌림에서 뺌 (기술 길은 증명과 상관없이 늘 걺)
export const tlOwn = r => !!r && !String(r.ln || '').startsWith('tk');
export const tlShadow = rows => (rows || []).filter(r => tlOwn(r) && !r.act && fin(r.d));
// → 'live' | 'revert' | 'off' | null
export function tlProof(v, mode = 'auto', now = Date.now()) {
  const S = (v.st ||= {});
  if (mode !== 'auto') { if (S.live) { S.live = 0; return 'off'; } return null; }
  if (S.live) {
    const A = (v.rows || []).filter(r => tlOwn(r) && r.act && fin(r.dl) && r.at >= (S.liveAt || 0)).slice(-TL.actN), sum = A.reduce((a, r) => a + r.dl, 0);
    if (A.length >= TL.actN && sum < 0) { Object.assign(S, { live: 0, offUntil: now + TL.offMs, why: 'revert', at: now, rsum: r3(sum) }); return 'revert'; }
    return null;
  }
  if (now < (+S.offUntil || 0)) return null;
  const sh = tlShadow(v.rows), ts = tStat(sh.map(r => r.d)), rk = sh.filter(r => r.rk).length;
  S.last = { ...ts, rk };
  if (ts.n >= TL.proofN && ts.mean > 0 && ts.t > TL.tMin && !rk && refOk('tpLimit', () => ({ rows: sh.filter(r => fin(r.d)).map(r => ({ m: r.m, at: r.at, v: r.d })) }), { ko: '🎯 목표가 미리 걸기', now })) { Object.assign(S, { live: 1, liveAt: now, why: 'proof', at: now }); return 'live'; }
  return null;
}
export const tlLive = (v, cfg) => tlModeOf(cfg) === 'auto' && !!v?.st?.live && !(Date.now() < (+v.st.offUntil || 0));

// ── 보여 주기 ─────────────────────────────────────────────────────────
// 보유 카드 (폰 · 서버 보기 둘 다: p.tl = { px, qty })
export function tlLine(p) { const t = p?.tl; return t && +t.px > 0 && !t.fin ? `🎯 목표 매도 걸림 ${fmtPx(t.px)}` : ''; }
// 📋 장치 현황판 한 줄
export function tlBoard(cfg, v = tlLoad(), now = Date.now()) {
  const md = tlModeOf(cfg); if (md === 'off') return '🎯 목표가 미리 걸기: ⚙ 끔';
  const S = v.st || {};
  if (md === 'auto' && S.live) {
    const n = S.day?.d === kday(now) ? +S.day.n || 0 : 0, A = (v.rows || []).filter(r => tlOwn(r) && r.act && fin(r.dl) && r.at >= (S.liveAt || 0)).slice(-TL.actN);
    return `🎯 목표가 미리 걸기: 실전 · 오늘 체결 ${n}${A.length ? ` · 최근 ${A.length}번 합 ${sg(A.reduce((a, r) => a + r.dl, 0))}` : ''}`;
  }
  const sh = tlShadow(v.rows), ts = tStat(sh.map(r => r.d)), rk = sh.filter(r => r.rk).length;
  const off = now < (+S.offUntil || 0) ? ` · ↩ ${S.why === 'revert' ? '되돌림' : '사고로 끔'} ~${kday(+S.offUntil).slice(5)}` : '';
  return `🎯 목표가 미리 걸기: 그림자 ${Math.min(ts.n, TL.proofN)}/${TL.proofN}${ts.n > TL.proofN ? ` (${ts.n})` : ''} · 걸었으면 ${sg(ts.mean)}${rk ? ` · ⚠ 닿고 손절 ${rk}` : ''}${md === 'shadow' ? ' · ⚙ 그림자만' : ''}${off}`;
}

// ── 엔진 메서드 ────────────────────────────────────────────────────────
const quiet = () => { try { return srvView() || roWatch(); } catch { return false; } };
const hasOwn = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
// 다른 곳이 broker.sell 을 바꿔 끼운 채 close 를 불렀으면(🆘 폰이 판 것 · 끄기) 기다린 뒤에도 그 매도로 (close 는 broker.sell 을 바로 부름)
function withSell(b, ov, fn) {
  if (!b || !ov || b.sell === ov) return fn();
  const own = hasOwn(b, 'sell'), s0 = b.sell; b.sell = ov;
  try { return fn(); } finally { if (own) b.sell = s0; else delete b.sell; }
}
export const methods = {
  tlV() { return (this._tlV ||= tlLoad()); },
  tlSaveLater(now = Date.now(), force = false) { if (!force && now - (this._tlSv || 0) < TL.saveMs) { this._tlDirty = 1; return; } this._tlSv = now; this._tlDirty = 0; tlSave(this.tlV()); },
  tlSleep(ms) { return (this._tlSleep || dSleep)(ms); },
  tlNow() { return this._tlNowF ? this._tlNowF() : Date.now(); },
  tlActing() { return this.cfg?.mode === 'live' && tlLive(this.tlV(), this.cfg); },
  // 🤝 같은 코인 두 몫이면 안 검 (걸린 지정가 체결이 두 몫에 나눠 적히지 않게)
  tlOk(p) { return tlElig(p, this.cfg) && !((this.lotsOf?.(p.market, p.mode) || []).length > 1); },
  // 걸 값·양·팔 이유 (📐 v228.111 기술 길은 techrun 이 바꿔 끼움: 나눠 팔기 자리에 나눠 팔 양 'partial')
  tlWant(p) { return { px: tlPrice(p.target, p.market), qty: +p.qty, why: 'target' }; },
  tlReg() { return (this.st.tlReg = Array.isArray(this.st.tlReg) ? this.st.tlReg : []); },
  tlUnreg(id, pid) { if (!this.st) return; this.st.tlReg = this.tlReg().filter(r => !(r.pid === pid && (r.u === id || r.u === '?' || id === '?'))); },
  // 같은 코인 · 걸린 주문이 있는 실전 보유 (🤝 두 몫이면 둘 다 먼저 취소)
  tlMates(pos) { return pos?.market ? (this.st?.positions || []).filter(p => p.market === pos.market && p.mode === 'live' && !p.srv && p.tl) : []; },
  // 그림자 값 하나 (빠른 감시 앞 · 5초 점검)
  tlSeeOne(p, px, now = Date.now()) {
    try {
      if (!p || p.srv || p.mode === 'hand' || quiet() || tlModeOf(this.cfg) === 'off') return;
      let k = p.tls;
      if (!k || k.o !== p.openedAt) { if (!this.tlOk(p)) return; k = p.tls = tlSeeInit(p); if (!k) return; (this._tlP ||= new Map()).set(p.id, p); }
      if (k.end) return;
      if (!this.tlOk(p)) { k.end = now; return; } // 목표가가 파는 자리가 아니게 됨 (실전이면 여기서 취소) → 그 뒤는 실제와 같음
      this._tlP?.set(p.id, p);
      const w = tlPrice(p.target, p.market);
      if (!k.fAt && w && w !== k.px) { k.px = w; k.tk = tickAt(p.market, w); k.tn = 0; } // 목표 바뀜: 새 값으로 다시 걸었다고 봄
      tlSee(k, +px, now, +p.target);
    } catch { /* 기록만 */ }
  },
  // 걸기 (실전 보유 · 증명 뒤만)
  async tlPlace(p, px, now = Date.now(), qty = +p.qty, why = 'target', again = 0) {
    const m = p.market, q = +qty > 0 ? +qty : +p.qty, name = p.name || m.slice(4);
    const t = { id: '?', m, px, qty: q, at: now, ...(why !== 'target' ? { why } : {}) }, r = { u: '?', m, pid: p.id, px, q, at: now };
    p.tl = t; p.tlAt = now; this.st.tlReg = [...this.tlReg(), r].slice(-TL.regMax); this.save?.(); // 보내기 전에 기록 (꺼져도 다음에 찾아 맞춤)
    const pr = (async () => this.api.sellLimit(m, px, q))(); PLC.set(t, pr);
    let o;
    try { o = await pr; } catch (e) {
      if (unknownErr(e)) { this.log?.(`🎯 ${name} 목표가 매도 결과를 몰라요 → 빗썸 목록에서 찾아 맞춤`); return t; }
      delete p.tl; this.tlUnreg('?', p.id);
      // 🎯 v228.118 '호가단위를 잘못 입력 : 50' → 그 칸을 배우고 새 값으로 바로 한 번 더 (목표 위로 0.25% 안일 때만 · tlWant 가 배운 칸으로 다시 계산)
      const tk = !again ? tickLearnErr(m, e, px, now) : 0;
      if (tk) {
        let W = null; try { W = this.tlWant(p); } catch { W = null; }
        const same = (W?.why || 'target') === why, npx = same ? +W?.px || 0 : 0, nq = +W?.qty > 0 ? +W.qty : q; // 팔 이유가 바뀌었으면 (나눠 팔기 ↔ 전부) 다시 안 걺 → 다음 차례에
        if (npx > 0 && !nEq(npx, px) && npx * nq >= TL.minKRW) {
          for (const x of this.st.positions || []) if (x.market === m && x.tlNo) delete x.tlNo; // 원인을 고쳤으니 5분 기다림 지움
          const t2 = await this.tlPlace(p, npx, now, nq, why, 1);
          if (t2) this.log?.(`🎯 ${name} 호가 단위 ${tk}원 배움 → 다시 걸었어요`);
          return t2;
        }
      }
      p.tlNo = now + TL.failMs; this.save?.();
      this.log?.(`🎯 ${name} 목표가 매도를 못 걸었어요 (${String(e?.message || e).slice(0, 60)}) · 5분 뒤 다시`); return null;
    } finally { PLC.delete(t); }
    if (p.tlNo) delete p.tlNo;
    if (o?.uuid) { t.id = String(o.uuid); r.u = t.id; for (const x of this.tlReg()) if (x.pid === p.id && x.u === '?' && x.at === now) x.u = t.id; }
    if (p.tls) p.tls.act = 1;
    this.save?.();
    if (!p.tlSaid) { p.tlSaid = 1; this.ui?.say?.('WATCH', `🎯 ${name}: ${t.why === 'partial' ? `나눠 팔기 자리 ${fmtPx(px)}원에 ${Math.round(q / +p.qty * 100)}%` : `목표가 ${fmtPx(px)}원에 전량`} 매도를 미리 걸었어요 (다른 매도 전엔 꼭 먼저 취소).`); }
    return t;
  },
  // 🔧 검사 2: 지금 걸면 잔고 맞추기가 어긋나는 때 (더 사는 중 · 그 코인 사는 중 · 결과 모르는 주문 · 다른 주문이 도는 중) → 이번엔 안 검
  tlHold(p) { return !!p.adding || (BUYING.get(p.market) || 0) > 0 || (this.st.orderIntents || []).some(x => x?.market === p.market) || !!this.broker?.busy?.(); },
  tlDrop(p) { const t = p?.tl; if (!t) return; delete p.tl; this.tlUnreg(t.id, p.id); this.save?.(); },
  // 걸린 지정가로 팔린 양을 평소 매도 길로 기록 (close 가 broker.sell 대신 이 체결을 받음 · 다 팔렸으면 '목표가' · 일부면 일부 매도)
  tlBook(p, c0) {
    const t = p?.tl; if (!t?.fin || !(t.fv > 0) || !this.st.positions.some(x => x.id === p.id)) return Promise.resolve(false);
    const b = this.broker, q = Math.min(t.fv, +p.qty), k = q / t.fv;
    const f = { proceeds: (t.ff - t.fe) * k, avg: t.ff / t.fv, fee: t.fe * k, qty: q, uuid: t.id, tl: 1 };
    let used = 0;
    if (p.tls) Object.assign(p.tls, { lim: 1, fx: f.avg, act: 1 });
    for (const r of this.tlReg()) if (r.pid === p.id && (r.u === t.id || r.u === '?')) r.bk = 1; // 기록 중 (꺼져도 고아로 안 봄)
    const own = hasOwn(b, 'sell'), s0 = b.sell;
    b.sell = async function (st, x, ...a) { if (!used && x && x.id === p.id) { used = 1; t.bk = 1; return f; } return s0.call(this, st, x, ...a); };
    let pr; try { pr = c0.call(this, p, t.why || 'target', t.px, 1); } finally { if (own) b.sell = s0; else delete b.sell; }
    return Promise.resolve(pr).then(() => {
      if (used) {
        delete p.tl; this.tlUnreg(t.id, p.id);
        const v = this.tlV(), S = v.st, d = kday(this.tlNow()); if (S.day?.d !== d) S.day = { d, n: 0 }; S.day.n++; this.tlSaveLater(this.tlNow(), true);
        this.save?.();
      } else if (!t.bk && !this.st.positions.some(x => x.id === p.id)) this.tlIncident('double', `${p.name || p.market} 목표가 지정가가 팔렸는데 보유는 다른 길로 이미 정리됨 (두 번 판 것일 수 있음)`);
      return !!used;
    });
  },
  // 다른 매도 전: 걸린 주문 취소 확인 · 풀린 코인이 잔고에 보일 때까지 (못 하면 throw → 팔지 않고 다시)
  async tlFree(p) {
    const t = p.tl; if (!t || !(t.st === 'cancel') || !this.api?.accounts) return;
    const need = (+p.qty - (+t.fv || 0)) * 0.999; if (!(need > 0)) return;
    for (let i = 0; i < TL.freeTries; i++) {
      if (i) await this.tlSleep(TL.freeMs);
      let acc; try { acc = await this.api.accounts(); } catch { continue; }
      const a = (acc || []).find(x => x.currency === p.market.slice(4)); if (+a?.balance >= need) return;
    }
    throw unk('🎯 취소한 목표가 매도의 코인이 아직 잔고에 안 풀렸어요');
  },
  // 목표가 매도(5초 점검·빠른 감시가 목표가를 봄): 걸린 지정가가 받도록 잠깐 기다림 (그 뒤엔 예전처럼 취소 → 시장가)
  async tlGrace(p) {
    const t = p.tl, n = Math.ceil(TL.graceMs / TL.graceStepMs);
    for (let i = 0; i < n && !t.fin; i++) {
      await pollTl(this.api, t, this.tlNow());
      if (t.fin) break;
      const px = +this.prices?.[p.market]; if (px > 0 && px < t.px * 0.997) break; // 값이 멀어짐 → 바로 정리
      await this.tlSleep(TL.graceStepMs);
    }
  },
  tlIncident(kind, msg) {
    try {
      const v = this.tlV(), S = v.st, now = this.tlNow();
      Object.assign(S, { live: 0, offUntil: now + TL.offMs, why: kind, at: now, inc: (+S.inc || 0) + 1 });
      this.tlSaveLater(now, true);
      this.ui?.say?.('GUARD', `🎯 목표가 미리 걸기 사고: ${msg} → 바로 끄고 3일 동안 그림자만 (빗썸 앱에서 확인해 주세요).`);
    } catch { /* 알림만 */ }
  },
  // 다시 켜짐: 빗썸 대기 주문 ↔ 기록 (다시 붙임 · 고아 취소) → 다 봤으면 true
  async tlBoot() {
    const reg = this.tlReg(), ps = this.st.positions || [];
    let again = 0;
    const ms = [...new Set([...reg.map(r => r.m), ...ps.filter(p => p.tl && p.mode === 'live' && !p.srv).map(p => p.market)].filter(m => typeof m === 'string'))];
    for (const m of ms) {
      let w; try { w = await this.api.orders({ market: m, state: 'wait', limit: 100 }); } catch { return false; }
      const asks = (Array.isArray(w) ? w : []).filter(o => o?.side === 'ask' && (!o.market || o.market === m));
      for (const r of reg.filter(x => x.m === m)) {
        const p = ps.find(x => x.id === r.pid && x.mode === 'live'), tt = { id: r.u, m, px: r.px, qty: r.q, at: r.at };
        const o = asks.find(x => (r.u !== '?' ? x.uuid === r.u : ordHit(x, tt)));
        if (p?.tl && (p.tl.id === r.u || p.tl.id === '?')) { if (o) { p.tl.id = String(o.uuid); r.u = p.tl.id; } continue; } // 다시 붙임 (체결은 다음 확인이)
        if (r.bk) { r.x = 1; continue; } // 기록 도중 꺼짐 (우리가 판 것)
        if (o) {
          try { await clearTl(this.api, Object.assign(tt, { id: String(o.uuid) }), { sleep: ms2 => this.tlSleep(ms2), now: this.tlNow() }); } catch { continue; } // 다음에 다시
          if (tt.fv > 0) this.tlIncident('double', `${m.slice(4)} 보유가 없는데 걸린 목표가 매도가 ${r2(tt.fv)}개 팔림`);
          else this.tlIncident('orphan', `${m.slice(4)} 보유가 없는데 목표가 매도가 빗썸에 남아 있어 취소했어요`);
        } else if (r.u === '?' && this.tlNow() - (+r.at || 0) < TL.unkMs) { again = 1; continue; } // 🔧 검사 2: 방금 보낸 결과 모름 → 빗썸 목록에 늦게 보일 수 있음 (지우면 고아로 남음) · 다음에 다시
        else if (r.u !== '?') {
          let x = null; try { x = await this.api.order(r.u); } catch { continue; }
          if (x?.state === 'wait') continue; // 목록엔 없지만 아직 걸림 → 다음에
          if (x && fillOf(x, r.px).fv > 0 && !p) this.tlIncident('double', `${m.slice(4)} 목표가 매도가 팔렸는데 보유는 다른 길로 이미 정리됨`);
        }
        r.x = 1;
      }
    }
    this.st.tlReg = this.tlReg().filter(r => !r.x);
    this.save?.();
    return !again; // 방금 보낸 것이 남았으면 30초 뒤 다시 맞춤
  },
  // 걸린 주문 하나 정리 (점검이 부름): 취소 확인 → 팔렸으면 평소 매도 길로 '목표가' · 아니면 기록 지움
  async tlSettle(p) {
    const t = p.tl; if (!t) return;
    if (!t.fin) await clearTl(this.api, t, { sleep: ms => this.tlSleep(ms), now: this.tlNow() });
    if (t.fv > 0) await this.close(p, t.why || 'target', t.px); else this.tlDrop(p);
  },
  // 🧱 v228.265 일부만 팔려 남은 양이 못 파는 크기(5,000원 밑)면 취소하지 않고 걸린 채 둠 (취소하면 조각만 남음)
  //  손절·트레일링 등 다른 매도는 예전 그대로 먼저 취소 · 같은 코인 두 몫이면 예전 그대로
  tlKeep(p) {
    const t = p?.tl; if (!t || t.fin || !(t.pv > 0) || (this.lotsOf?.(p.market, p.mode) || []).length > 1) return false;
    const px = +this.prices?.[p.market] || t.px, left = +p.qty - t.pv;
    return left > 1e-8 && left * Math.min(px, t.px) < TL.minKRW * 1.01;
  },
  // 🔁 v228.265 이번에 체결을 물어볼 것 (한 번에 pollMax 개): 오래 못 물어본 것부터 · 값이 목표에 닿은 것은 15초 앞당김 (앞 3개만 계속 보지 않게)
  tlPick(now = Date.now()) {
    const hot = p => +this.prices?.[p.market] >= p.tl.px, at = p => +p.tl.pt || 0;
    return new Set((this.st.positions || []).filter(p => p.mode === 'live' && !p.srv && p.tl && !p.tl.fin && !this.closing?.has(p.id) && now - at(p) >= (hot(p) ? TL.pollNowMs : TL.pollMs))
      .map(p => [p.id, at(p) - (hot(p) ? 15e3 : 0)]).sort((a, b) => a[1] - b[1]).slice(0, TL.pollMax).map(x => x[0]));
  },
  // 5초 점검: 걸기 · 다시 걸기 · 체결 확인 · 못 걸 보유는 취소
  async tlManage(now = Date.now()) {
    const acting = this.tlActing(), pick = this.tlPick(now);
    for (const p of [...(this.st.positions || [])]) {
      if (p.mode !== 'live' || p.srv || this.closing?.has(p.id) || !this.st.positions.includes(p)) continue;
      const t = p.tl, want = acting && this.tlOk(p) && !(now < (+p.tlNo || 0)), W = want ? this.tlWant(p) : null, wpx = W ? +W.px || 0 : 0, wq = W ? +W.qty || 0 : 0, ww = W?.why || 'target';
      try {
        if (t) {
          if (t.fin) { await this.tlSettle(p); continue; }
          const stale = !want || !wpx || !nEq(t.px, wpx) || Math.abs(t.qty - wq) > 1e-8 + wq * 1e-6 || (t.why || 'target') !== ww;
          if (stale && !this.tlKeep(p) && (!want || !wpx || now - (+t.at || 0) >= TL.replaceMs)) { await this.tlSettle(p); continue; } // 못 걸 보유는 바로 · 목표 바뀜은 60초에 한 번
          if (pick.has(p.id)) {
            t.pt = now; await pollTl(this.api, t, now);
            if (t.fin || (t.pv > 0 && now - (+t.pAt || now) >= TL.graceMs && !this.tlKeep(p))) await this.close(p, t.why || 'target', t.px); // 다 팔림 · 일부만 팔린 채 오래 → 남은 양 취소 뒤 시장가 (평소 규칙)
          }
          continue;
        }
        if (want && wpx && wq > 0 && now - (+p.tlAt || 0) >= TL.replaceMs && wq * wpx >= TL.minKRW && !this.tlHold(p)) await this.tlPlace(p, wpx, now, wq, ww);
      } catch { /* 다음 점검에 다시 */ }
    }
  },
  async tlTick(now = Date.now()) {
    try {
      if (quiet() || this.roOn || !this.st) return;
      for (const p of this.st.positions || []) this.tlSeeOne(p, this.prices?.[p.market], now);
      if (this._tlBusy) return;
      const any = (this.st.positions || []).some(p => p.tl && !p.srv) || this.tlReg().length;
      if ((this.cfg?.mode === 'live' || any) && this.api?.order && this.api?.orders) {
        this._tlBusy = 1;
        try {
          if (!this._tlBooted && now - (this._tlBootAt || 0) >= TL.bootRetryMs) { this._tlBootAt = now; if (await this.tlBoot()) this._tlBooted = 1; }
          if (this._tlBooted) await this.tlManage(now);
        } finally { this._tlBusy = 0; }
      }
      if (now - (this._tlPf || 0) >= TL.proofEveryMs) { this._tlPf = now; this.tlProofNow(now); }
      if (this._tlDirty) this.tlSaveLater(now);
    } catch { /* 기록만 */ }
  },
  tlProofNow(now = Date.now(), v = this.tlV()) {
    const r = tlProof(v, tlModeOf(this.cfg), now), S = v.st;
    if (r === 'live') this.ui?.say?.('WATCH', `🎯 목표가 미리 걸기 증명 (그림자 ${S.last?.n}번 · 걸었으면 평균 ${sg(S.last?.mean)} · t ${S.last?.t}) → 이제 실전 보유는 목표가에 지정가 매도를 미리 걸어요 (다른 매도 전엔 꼭 먼저 취소).`);
    if (r === 'revert') this.ui?.say?.('WATCH', `🎯 목표가 미리 걸기 실전 최근 ${TL.actN}번이 목표가 시장가보다 ${sg(S.rsum)} 못해서 3일 동안 그림자로 돌아갑니다.`);
    if (r) this.tlSaveLater(now, true);
    return r;
  },
  // 거래 끝 (누적 기록 앞): 그림자 줄 · 실전 줄
  tlClose(t, now = Date.now()) {
    try {
      const pos = t && t.pid != null ? this._tlP?.get(t.pid) : null;
      if (!pos || pos.srv || quiet()) return;
      this._tlP.delete(t.pid);
      const k = pos.tls; if (!k || t.gone || t.mode === 'hand' || !(+t.exit > 0) || tlModeOf(this.cfg) === 'off') return;
      if (k.lim) t.tl = 1; // 일지: 걸어 둔 지정가로 팔림
      if (!k.act && Math.abs(+pos.entry / k.e - 1) > 1e-4) return; // 더 사기로 평균이 바뀜 (그림자에서 뺌)
      const r = tlRow(k, { exit: +t.exit, why: t.restWhy || t.why, feePct: this.cfg?.feePct, slipPct: this.cfg?.slippagePct, act: !!k.act, at: now, m: t.market, ln: laneOf(pos) });
      if (!r) return;
      const v = this.tlV(); v.rows.push(r); this.tlProofNow(now, v); this.tlSaveLater(now, true);
    } catch { /* 기록만 */ }
  },
};

// 더 사기 주문 전: 그 코인에 걸린 목표가 매도를 먼저 취소 (걸린 코인 때문에 잔고 기록이 어긋나지 않게)
//  다 취소됐으면 그대로 삼 · 그사이 팔렸거나 결과를 모르면 이번엔 안 삼 (nofill · 팔린 양은 다음 점검이 '목표가' 로 기록)
async function buyGuard(b, st, market) {
  if (!b.live || typeof b._st !== 'function') return;
  const s = b._st(st), ps = (s?.positions || []).filter(p => p.market === market && p.mode === 'live' && !p.srv && p.tl);
  if (!ps.length) return;
  for (const p of ps) {
    try { await clearTl(b.api, p.tl, { sleep: b._tlSleep || dSleep }); } catch { throw noFill(new Error(`🎯 ${market.slice(4)} 걸어 둔 목표가 매도 취소를 아직 확인 못 해서 이번엔 안 삼`)); }
    if (p.tl.fv > 0) throw noFill(new Error(`🎯 ${market.slice(4)} 걸어 둔 목표가 매도가 팔려서 이번엔 안 삼`));
    const id = p.tl.id; delete p.tl; s.tlReg = (Array.isArray(s.tlReg) ? s.tlReg : []).filter(r => !(r.pid === p.id && (r.u === id || r.u === '?')));
  }
  b._save?.();
  // 취소한 코인이 잔고(쓸 수 있는 양)에 풀릴 때까지 (바로 읽으면 묶인 채 보여 '산 뒤 − 산 전' · 대표님 기준량이 어긋남) · 안 풀리면 이번엔 안 삼
  const need = (s?.positions || []).filter(p => p.market === market && p.mode === 'live' && !p.srv).reduce((a, p) => a + (+p.qty || 0), 0) * 0.999;
  if (!(need > 0) || typeof b.api?.accounts !== 'function') return;
  for (let i = 0; i < TL.freeTries; i++) {
    if (i) await (b._tlSleep || dSleep)(TL.freeMs);
    let acc; try { acc = await b.api.accounts(); } catch { continue; }
    const a = (acc || []).find(x => x.currency === market.slice(4)); if (+a?.balance >= need) return;
  }
  throw noFill(new Error(`🎯 ${market.slice(4)} 취소한 목표가 매도의 코인이 아직 잔고에 안 풀려서 이번엔 안 삼`));
}

// 설치 (mfetgt installMfe 안에서 한 번 · engine.js·broker.js 는 안 바꿈)
//  매도 길 하나: Engine.prototype.close (모든 매도가 지남 → broker.sell) · 더 사기: Broker.prototype.buy
export function installTpLimit(P) {
  if (P.__tpl) return; P.__tpl = 1;
  Object.assign(P, methods);
  const c0 = P.close, cRaw = P.__close0 || c0, t0 = P.tick, f0 = P.fastCheck, a0 = P.addCum, u0 = P.unrealized, x0 = P.exitAct, b0 = P.balanceCheck, r0 = P.reload;
  P.close = async function (pos, why, px, fraction = 1, ...a) {
    const b = this.broker, ov = hasOwn(b, 'sell') ? b.sell : null;
    let real = pos, ms = [];
    try { real = (this.st?.positions || []).find(p => p.id === pos?.id) || pos; ms = this.tlMates(real); } catch { ms = []; }
    if (!ms.length || quiet() || this.roOn || real.mode === 'hand' || real.adding || real.srv || !(this.st.positions || []).includes(real)) return c0.call(this, pos, why, px, fraction, ...a);
    if (this.closing?.has(real.id)) return c0.call(this, pos, why, px, fraction, ...a); // 이미 파는 중 (예전 그대로)
    if (ms.some(p => this.closing?.has(p.id))) { if (!real.sellAgain && fraction >= 1) { real.sellAgain = { why, at: Date.now() }; this.save?.(); } return; } // 같은 코인 다른 몫을 정리 중 → 곧 다시
    this.closing ||= new Set();
    const tgt = (why === 'target' && fraction >= 1) || (why === 'partial' && isTkPos(real));
    if ((tgt || why === 'partial') && this.tlKeep(real)) return; // 🧱 v228.265 목표가에 거의 다 팔리고 못 파는 크기만 남음 → 걸린 지정가가 마저 받게 둠 (체결은 5초 점검이 봄)
    for (const p of ms) this.closing.add(p.id);
    let err = null, keep = false;
    try {
      if (tgt && real.tl && !real.tl.fin) { await this.tlGrace(real); keep = this.tlKeep(real); } // 📐 v228.111 나눠 팔기 자리 지정가도 받을 틈
      if (!keep) for (const p of ms) await clearTl(this.api, p.tl, { sleep: x => this.tlSleep(x), now: this.tlNow() });
      if (!keep && real.tl && why !== 'sos') await this.tlFree(real); // 🆘 폰이 이미 판 것 (장부만): 코인은 안 돌아옴 → 기다리지 않음
    } catch (e) { err = e; } finally { for (const p of ms) this.closing.delete(p.id); }
    if (err) {
      if (!real.sellAgain) real.sellAgain = { why, at: Date.now(), ...(fraction < 1 ? { frac: fraction } : {}) };
      (this.sellFailAt ||= {})[real.id] = Date.now();
      this.save?.();
      if (Date.now() - (real.tlWarn || 0) > 60e3) { real.tlWarn = Date.now(); this.ui?.say?.('WATCH', `${real.name || real.market} ${String(err.message || err).slice(0, 80)} → 팔지 않고 곧 다시 (두 번 안 팖)`); }
      try { this.exitFailed?.(real, err); } catch { /* 알림만 */ }
      if (why === 'sos') { delete real.sellAgain; throw err; } // 🆘 장부만: 못 맞췄다고 폰에 알림 (폰이 다시 보냄 · 다시 팔기 없음)
      return;
    }
    if (keep) { this.save?.(); return; }
    // 걸린 지정가로 팔린 것부터 기록 (같은 코인 다른 몫도) · 안 팔렸으면 기록만 지움
    let bkPart = false;
    for (const p of [...ms.filter(x => x !== real), real]) {
      if (!p.tl?.fin) continue;
      if (p.tl.fv > 0) { const pw = p.tl.why; let ok = false; try { ok = await this.tlBook(p, cRaw); } catch { /* 다음에 */ } if (ok && p === real && pw === 'partial') bkPart = true; } else this.tlDrop(p);
    }
    if (!this.st.positions.some(p => p.id === real.id)) return; // 목표가 지정가로 다 팔림 → 다시 안 팖
    if (bkPart && why === 'partial') return; // 📐 v228.111 나눠 팔기 자리 지정가로 이미 팔림 (엔진이 나눠 팔기로 적음) → 또 안 팖
    if (real.tl) { if (why === 'sos') throw unk('🎯 걸어 둔 목표가 매도 체결을 아직 기록 못 했어요'); return; } // 기록 못 함 → 다음에 (두 번 안 팖)
    return withSell(b, ov, () => c0.call(this, real, why, px, fraction, ...a)); // 원래 매도 (남은 양)
  };
  if (t0) P.tick = function (...a) { try { this.tlTick()?.catch?.(() => {}); } catch { /* 기록만 */ } return t0.apply(this, a); };
  if (f0) P.fastCheck = function (pos, px, ...a) { try { this.tlSeeOne(pos, px); if (px > pos?.stop && px >= pos.target && this.tlKeep(pos)) return undefined; } catch { /* 기록만 */ } return f0.call(this, pos, px, ...a); };
  // 🧱 v228.265 조각이 목표가에 걸려 기다리는 동안: 같은 '목표가 도달' 말·매도 회의를 되풀이하지 않음 (손절 등은 그대로)
  if (x0) P.exitAct = async function (pos, why, ...a) { if ((why === 'target' || why === 'partial') && this.tlKeep(pos)) return undefined; return x0.call(this, pos, why, ...a); };
  // 평가 손익: 걸린 지정가로 이미 팔린 것을 아는 양은 지금 값이 아니라 팔린 값으로 (없는 손실이 하루 손실 한도에 안 들어가게)
  if (u0) P.unrealized = function () {
    let add = 0;
    for (const p of this.st?.positions || []) { const t = p.tl, v = Math.min(+p.qty || 0, +t?.fv || +t?.pv || 0), px = +(this.prices?.[p.market] || p.entry); if (v > 0 && t.px > 0 && px > 0) add += v * (t.px - px) * (1 - (+this.cfg.feePct || 0) / 100); }
    return u0.call(this) + add;
  };
  if (a0) P.addCum = function (t, ...a) { try { this.tlClose(t); } catch { /* 기록만 */ } return a0.call(this, t, ...a); };
  // 💾 잔고 비교: 목표가 매도에 묶인 코인은 '잔고' 에 안 보임 → 그 코인은 이번 비교에서 뺌 (대표님 기준량을 잘못 낮추거나 알림 안 하게)
  if (b0) P.balanceCheck = async function (...a) {
    // 🔧 검사 2: 취소했지만 아직 안 풀린 것(fin) · 비교하는 사이 새로 걸 수 있는 보유(실전 중 · 걸 수 있음)도 뺌
    let act = false; try { act = this.tlActing(); } catch { act = false; }
    const ms = [...new Set((this.st?.positions || []).filter(p => p.mode === 'live' && !p.srv && (p.tl || (act && this.tlOk(p)))).map(p => p.market))], base = this.st?.coinBase, held = {};
    if (!ms.length || !base) return b0.apply(this, a);
    for (const m of ms) if (base[m]) { held[m] = base[m]; delete base[m]; }
    try { return await b0.apply(this, a); } finally { const b2 = (this.st.coinBase ||= {}); let ch = 0; for (const [m, x] of Object.entries(held)) if (!b2[m]) { b2[m] = x; ch = 1; } if (ch) this.save?.(); }
  };
  if (r0) P.reload = function (...a) { this._tlBooted = 0; this._tlBootAt = 0; return r0.apply(this, a); }; // 다시 읽으면 빗썸과 다시 맞춤
  const B = Broker.prototype;
  if (!B.__tpl) {
    B.__tpl = 1;
    const by0 = B.buy;
    B.buy = async function (st, market, ...a) {
      if (!this.live) return by0.call(this, st, market, ...a);
      BUYING.set(market, (BUYING.get(market) || 0) + 1); // 취소 확인 전부터 사기 끝까지 (그사이 다시 걸지 않음)
      try { await buyGuard(this, st, market); return await by0.call(this, st, market, ...a); } finally { const n = (BUYING.get(market) || 1) - 1; if (n > 0) BUYING.set(market, n); else BUYING.delete(market); }
    };
  }
}
