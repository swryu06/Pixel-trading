// 🔥 v228.x 승우 공격 성향 · 🪙 애매하면 작게 사기 (대표님 결정 '1,2' · ⚙ aceAggr 'live' 기본 · 'off' 예전 지시문·확신 기준 60)
//  1 🔥 승우 지시문에 짧은 원칙 한 줄 (고정 문장 · 캐시 그대로): 관망도 비용 (놓친 기회) · 비용 뺀 기대 수익이 + 면 산다 · 애매하면 관망 말고 작게 사기
//    + 최종 확신 기준 minConfidence 60 → 50 (한 번만 옮김 · agV1 · 직접 바꾼 값은 그대로 · ⚙ 끄면 50 → 60 · 다시 켜면 60 → 50)
//  2 🪙 관망하려면 위험 신호 코드(AG_CODES = 회의 risk_codes 목록) 하나 이상 필요
//    승우가 관망인데 코드가 하나도 없고 · 코드 관문(HARD 막음 hardNo · 비용 뺀 기대 수익 > 0)을 다 넘으면 → 작게 사기 ×0.3 (꼬리표 ai.ag)
//    키운 배수(🤝 조합·🗳 표·크기 배수)와 안 겹침 · 다른 줄이기와는 작은 쪽 하나 · 매수 직전 관문(확신·🎚·늦음·비용·브레이커)은 엔진 그대로
//    순서: 승우 자기 결정(👔 거절권만·매수 늘리기)이 먼저 → 🪙 → 그 뒤 🗣 사는 쪽 의견·⚖ 정찰 구제는 안 붙음 (한 회의 한 길만)
//  자동 되돌리기는 이번에 안 넣음 (대표님이 고른 건 1·2) · 카드엔 최근 15건 합만 보여 줌
//  가벼운 모듈 · 엔진에는 simpass installSp 자리에서 붙음 · engine.js·broker.js·notify.js·exitx.js·labhr.js 안 바꿈 · 서버 → 폰 숫자 5개
import { load, save } from './store.js';
import { dvMult, DV } from './wfloor.js';
import { isScalp } from './sim.js';

export const AG = Object.freeze({ st: 'aceAggrSt', k: 0.3, conf: 50, conf0: 60, n: 15, days: 8 });
// 관망에 댈 수 있는 위험 신호 (agents RISKS 키와 같음 · 승우 양식 enum)
export const AG_CODES = Object.freeze(['sell_pressure', 'chasing_top', 'no_volume', 'notice', 'thin_book', 'btc_drop', 'data_conflict', 'resistance', 'downtrend']);
const fin = Number.isFinite;
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const sg = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : ''}${(+v).toFixed(2)}`);
const won = v => Math.round(+v || 0).toLocaleString();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const kd = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const obj0 = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const tOpen = t => Date.parse(t?.opened || '') || +t?.openedAt || Date.parse(t?.at || '') || 0;
const jTrades = () => { try { const t = load('journal', []); return Array.isArray(t) ? t : []; } catch { return []; } };

export const agMode = cfg => (cfg?.aceAggr === 'off' ? 'off' : 'live');
export const agLive = cfg => agMode(cfg) === 'live';
export const agState = () => { try { return obj0(load(AG.st, null)); } catch { return {}; } };
const putAg = s => { try { save(AG.st, s); } catch { /* 기록만 */ } return s; };

// ── 1 🔥 지시문 (고정 문장 · sm: 🤏 small_buy 칸이 있을 때) ───────────────
//  cv: 🪙 코드 전환이 있는 결재 (회의 승우) · 대기 작전 결재는 전환이 없어 그 말은 뺌
export const AG_STANCE = (sm, cv = true) => ` 🔥 공격 원칙: 관망도 비용입니다 (놓친 기회). 비용을 뺀 기대 수익이 플러스면 삽니다. 애매하면 관망 말고 ${sm ? 'small_buy(작게 사기)' : '크기를 줄인 매수'}를 고르세요. 관망(HOLD·reject)은 risk_codes 에서 데이터로 확인된 위험 신호를 하나 이상 골라야만 됩니다${cv ? ' (못 고르면 코드가 작은 크기 매수로 바꿉니다)' : ''}.`;
export const agPrompt = (cfg, sm, cv = true) => (agLive(cfg) ? AG_STANCE(sm, cv) : '');

// ── 2 🪙 관망 → 작게 사기 (순수) ───────────────────────────────────────
export const agCodes = a => [...new Set((Array.isArray(a?.risk_codes) ? a.risk_codes : []).filter(c => AG_CODES.includes(c)))];
// 승우가 '관망'인가: HOLD · 또는 코드 없는 반대를 enforceRisk 가 낮은 확신 매수로 넘겼는데 🎚 기준 아래라 곧 관망이 될 것
export const agHeld = (a, bar) => !!a && (a.decision === 'HOLD' || (a.forced === 'HOLD' && a.decision === 'BUY' && !!bar && fin(+bar.min) && !(+a.confidence >= +bar.min)));
// 바꿔도 되나 → '' 이면 됨 · o: { cfg, a, bar, hard: hardNo 결과, ev: 비용 뺀 기대 수익 %, skip, veto, cf, unread, busy: 다른 길이 이미 잡음 }
export function agWhyNot(o = {}) {
  const a = o.a;
  if (agMode(o.cfg) === 'off') return '끔';
  if (o.cfg?.mode === 'hand') return '직접 주문';
  if (o.skip || o.veto || o.cf) return '승우 결재 아님';
  if (!agHeld(a, o.bar)) return '관망 아님';
  if (o.unread) return '답을 못 읽음';
  if (o.busy || a.am || a.amS || a.dv || a.av) return '다른 길';
  if (o.rest) return '👔 거절권만 쉼';
  const c = agCodes(a); if (c.length) return `위험 신호 ${c.join('·')}`;
  if (o.hard) return `막음 ${o.hard}`;
  if (!(fin(+o.ev) && +o.ev > 0)) return `기대 수익 ${fin(+o.ev) ? sg(+o.ev) : '—'}%`;
  return '';
}
// 바꾸기 (a 를 고침) · cap: 위원회 크기 상한
export function agApply(a, { bar, cap = 1 } = {}) {
  const c0 = +a.confidence;
  a.decision = 'BUY'; if (a.verdict) a.verdict = 'approve';
  a.confidence = Math.max(fin(c0) ? c0 : 0, +bar?.need || 0);
  a.noCal = true; a.forced = a.forced || 'ag'; a.ag = 1; a.agK = AG.k; a.risk_codes = [];
  a.size_multiplier = Math.max(0.25, Math.min(+a.size_multiplier > 0 ? +a.size_multiplier : 1, cap > 0 ? Math.min(1, cap) : 1));
  return a;
}
export const agSay = nm => `🪙 승우 관망 → 작게 사기 ×${AG.k} ${nm}: 관망 이유 없음`;
// 셈 (하루 · 8일)
const dayOf = (st, now) => { const D = st.d = obj0(st.d), d = kd(now); const x = D[d] = obj0(D[d]); st.d = Object.fromEntries(Object.keys(D).sort().slice(-AG.days).map(k => [k, D[k]])); return st.d[d]; };
export function agTake(now = Date.now()) { const st = agState(), x = dayOf(st, now); x.n = (+x.n || 0) + 1; putAg(st); return x.n; }
export function agMarkBuy(now = Date.now()) { const st = agState(), x = dayOf(st, now); x.b = (+x.b || 0) + 1; putAg(st); return x.b; }
// 회의 결과 꼬리표 (산다는 결론만): ag = 🪙 바꾼 것 (×0.3) · agS = 🔥 공격 원칙이 켜진 채 승우가 스스로 산 것 (기록·카드만)
export function agRes(R, o = {}) {
  if (!R || R.decision !== 'BUY' || o.bh) return R;
  if (o.a?.ag) return { ...R, ag: 1, agK: AG.k, ai: { ...(R.ai || {}), ag: 1 } };
  const x = o.a || {};
  if (o.on && !o.skip && !x.forced && !x.am && !x.dv && !x.av && !x.adW) return { ...R, ai: { ...(R.ai || {}), agS: 1 } }; // 승우 자기 매수만 (코드가 바꾼 매수 · 다른 길 꼬리표는 뺌)
  return R;
}

// ── 엔진에 붙이기 (simpass installSp 자리) ──────────────────────────────
// 주문 직전: 키운 배수 빼기 (평소 크기 × 0.3 위로 안 감 · 🗣 dvCap 과 같은 셈)
export function agCap(pd, cfg = {}) {
  if (!pd || !pd.ai?.ag || pd.agDone) return null;
  pd.agDone = 1;
  const u0 = (+pd.cbx > 1 ? +pd.cbx : 1) * (+pd.vs?.r > 1 ? +pd.vs.r : 1) * (+pd.sizeK > 1 ? +pd.sizeK : 1) * (+pd.ai?.dwk > 1 ? +pd.ai.dwk : 1);
  if (!(u0 > 1 + 1e-9)) return null;
  const rt = ((+cfg.feePct || 0) + (+cfg.slippagePct || 0)) * 2;
  if (pd.dca && +pd.dca.S > 0) {
    const S = +pd.dca.S, S1 = Math.floor(S / u0), f = S1 / S;
    pd.dca = { ...pd.dca, S: S1, k1: Math.floor(+pd.dca.k1 * f), k2: Math.floor(+pd.dca.k2 * f) }; pd.krw = Math.floor(+pd.krw * f);
    pd.maxLossKRW = Math.min(+pd.maxLossKRW || Infinity, Math.round(S1 * ((+pd.stopPct || 0) + rt) / 100));
    return { krw: S1, tot: S };
  }
  const tot = (+pd.krw || 0) + (+pd.split?.rest || 0); if (!(tot > 0)) return null;
  const krw = Math.floor(tot / u0);
  if (pd.split?.rest > 0) { const first = Math.floor(pd.krw * krw / tot); pd.split.rest = Math.floor(krw - first); pd.krw = first; } else pd.krw = krw;
  pd.maxLossKRW = Math.min(+pd.maxLossKRW || Infinity, Math.round(krw * ((+pd.stopPct || 0) + rt) / 100));
  return { krw, tot };
}
export function agInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.agInst) return;
  P.agInst = 1;
  const wrap = (k, fn) => { const o = P[k]; if (typeof o !== 'function') return; P[k] = function (...a) { return fn.call(this, o, a); }; };
  wrap('s2SizeX', function (o, a) {
    const x = o.apply(this, a), res = a[0];
    if (!res?.ag) return x;
    try {
      const cfg = this.cfg || {}, sb = res.board?.find?.(b => b?.market === res.market), need = fin(+res.need) ? +res.need : null;
      const sc = isScalp(cfg) && cfg.scoreSize !== false && !res.probe && !res.sizeX && sb && fin(+sb.total) && need != null && (+sb.total < need + DV.starM || (typeof this.starOn === 'function' && !this.starOn())) ? DV.scoreCut : 1; // ⭐ 미만 ×0.5 가 뒤에서 걸릴 것 (그와 작은 쪽 하나 · 🗣 와 같은 셈)
      const m = dvMult(AG.k, { g: res.guard?.size_multiplier, xi: x?.m, sc });
      if (!(m > 0 && m < 1)) return x;
      return { m, why: [x?.m > 0 && x.m < 1 ? x.why : '', `🪙 승우 관망 → 작게 사기 ×${AG.k} (다른 줄이기와 작은 쪽)`].filter(Boolean).join(' · ') };
    } catch { return x; }
  });
  wrap('propose', async function (o, a) {
    const res = a[0];
    if (res?.ag && !agLive(this.cfg)) { try { this.ui?.say?.('GUARD', `🪙 ${res.name || res.market}: 작게 사기 전환이 꺼져 안 삽니다`); } catch { /* 말만 */ } return 'conf'; }
    const out = await o.apply(this, a);
    try { if (res?.ag && (out === 'buy' || out === 'probe')) agMarkBuy(); } catch { /* 셈만 */ }
    return out;
  });
  // 회의 중 올라 ⏱ 대기 작전으로 바뀌면 ×0.3·꼬리표가 안 따라감 → 대기로 안 바꿈 (🗣 dv · 👔 am 과 같은 방식)
  wrap('lateCheck', function (o, a) {
    const res = a[0];
    if (res?.ag) { const a2 = [...a]; a2[1] = a2[1] ?? Date.now(); a2[2] = { ...(a2[2] || {}), noWait: true }; return o.apply(this, a2); }
    return o.apply(this, a);
  });
  // 🔧 검토: 오토는 시작할 때 확신 기준을 적어 둠(st.auto.minConf) → 예전 60 으로 켜 둔 오토(서버 늘 켬)는 50 이 안 먹음
  //  🔥 실전 · ⚙ 기준이 50(기본) · 오토 기준이 예전 기본 60(또는 50) 일 때만 ⚙ 기준을 따름 (직접 고른 70·80·90 은 그대로)
  wrap('needConf', function (o, a) {
    const v = o.apply(this, a);
    try { const m = +this.st?.auto?.minConf; if (this.autoOn && agLive(this.cfg) && +this.cfg?.minConfidence === AG.conf && (m === AG.conf0 || m === AG.conf) && typeof this.baseConf === 'function') return this.baseConf(); } catch { /* 예전 그대로 */ }
    return v;
  });
  wrap('approveNow', async function (o, a) {
    try { const pd = this.st?.pending; if (pd?.ai?.ag && !pd.agDone) { const r = agCap(pd, this.cfg); if (r) this.log?.(`🪙 ${pd.name || pd.market}: 작게 사기 전환은 키운 배수 없이 → ${won(r.tot)}원 → ${won(r.krw)}원`, 'ACE'); } } catch { /* 크기 그대로 */ }
    return o.apply(this, a);
  });
}

// ── 요약 (서버 → 폰 · 숫자 5개) · 카드 줄 ────────────────────────────────
// [상태 0 꺼짐·2 실전, 오늘 전환, 오늘 산 것, 최근 n건, 합 %] · 최근 = 🔥 원칙으로 산 것(agS) + 🪙 전환(ag) · 지금 모드만
export function agSum(cfg = {}, now = Date.now(), o = {}) {
  const T = Array.isArray(o.trades) ? o.trades : jTrades(), mode = cfg.mode || 'dry', x = obj0(obj0((o.st || agState()).d)[kd(now)]);
  const xs = T.filter(t => t && !t.gone && (t.ai?.ag || t.ai?.agS) && (t.mode || 'dry') === mode && fin(+t.pct)).sort((a, b) => tOpen(a) - tOpen(b)).slice(-AG.n).map(t => +t.pct);
  return [agLive(cfg) ? 2 : 0, +x.n || 0, +x.b || 0, xs.length, xs.length ? r2(xs.reduce((a, b) => a + b, 0)) : null];
}
export function agIn(x) {
  if (!Array.isArray(x)) return null;
  const c = v => Math.max(0, Math.round(fin(+v) ? +v : 0));
  return [c(x[0]) === 2 ? 2 : 0, c(x[1]), c(x[2]), Math.min(AG.n, c(x[3])), x[4] == null || !fin(+x[4]) ? null : +x[4]];
}
export function agLine(x) {
  if (!x) return '';
  const [p, n, b, k, s] = x;
  return `🔥 승우 공격: ${p === 2 ? '실전' : '꺼짐'} · 작게 사기 전환 오늘 ${n || 0}${b ? ` (산 것 ${b})` : ''} · 최근 ${k || 0}건${fin(s) ? ` 합 ${sg(s)}%` : ''}`;
}
export const AG_RULE = `🔥 승우는 '관망도 비용 · 비용 뺀 기대 수익 + 면 산다 · 애매하면 작게' 로 정하고 최종 확신 기준은 ${AG.conf} (끄면 ${AG.conf0}). 🪙 관망인데 위험 신호 코드가 없고 HARD 막음이 없고 비용 뺀 기대 수익이 + 면 작게 사기 ×${AG.k} (키운 배수 없음 · 같은 회의 🗣·⚖ 구제는 안 붙음).`;
export function agCard(x) {
  const t = agLine(x);
  return t ? `<p class="note">${esc(t)}</p><p class="note muted">${esc(AG_RULE)}</p>` : '';
}
