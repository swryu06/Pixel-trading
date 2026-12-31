// 🛎 v228.x 회의 매수 바닥 (대표님: "회의 루트는 맨날 작전만 세우고 관망만 하고 매수는 전혀 없어 · 아예 안 사면 비용만 나가고 재미도 없어")
//  예전: 회의가 하루 종일 '관망'·'확신 기준 아래'·'기대<비용' 같은 조심 관문(SOFT)에만 걸려도 한 번도 안 삼 → AI 비용만 나감
//  지금 (⚙ meetFloor 'live' 기본 · 'off' = 예전 그대로):
//   · 근무 시간에 회의 길(정기·대기 작전·👔·⏳·📝·🔍 구조 · 코드 길 빼고)이 90분 동안 실제로 하나도 못 샀으면
//     → 그다음 회의에서 승우가 사자 쪽이었던 후보(매수·작게 사기·기준 아래 매수 의견, 또는 관망+작전인데 기대 수익 > 0)가
//       조심 관문에만 걸렸으면 그중 기대 수익이 가장 좋은 하나를 ×0.3 으로 삼 (키우기 없음 · 다른 키우기 무시)
//     → 회의 작전(⏳)이 가격에 못 닿고 끝났는데 값이 작전 가격 0.4% 안이고 손절선 위면 그 작전도 같은 규칙
//   · 보통 길(propose → approve)로 삼 → 막는 관문(HARD: 브레이커·하루 한도·보유 수·한 코인 한도·최소 주문·손절 너무 멂·호가 차이·🛡 보호·쉬는 시간 등)은 그대로
//     넘기는 관문(SOFT)만: 승우 확신 기준 · 🎚 확신도 · 🧨 진짜 하락 30분 · 😴 매매법 쉼 · 🔍 다인 거부 · 늦은 신호 · 💸 배운 비용 문턱(기본 0.1%는 그대로) · 회의 중 관문 닫힘
//   · 한도: 45분에 1번 · 하루 8번 · 같은 코인 3시간 1번 · 호가 차이 반 ≤ 0.12% · 손절 ≤ 1.2% (비용만큼 최소 손절은 괜찮음) · 목표 − 비용 ≥ 손절 × 1.2 (아니면 건너뜀)
//   · 스스로 지키기: 꼬리표 pos.ai.mf = 1 · 최근 바닥 매수 8건(5건↑) 합 < −1.5% → 하루 쉼 → 다시 (그 뒤 거래만 셈) · 오늘 바닥 매수 손실 ≥ 자산 0.3% → 오늘은 그만
//  가벼운 모듈 (store 만) · 엔진에는 simpass installSp 자리에서 붙음 · engine.js·broker.js·notify.js 안 바꿈
import { load, save } from './store.js';

export const MF = Object.freeze({
  idleMs: 90 * 60e3, gapMs: 45 * 60e3, day: 8, coinMs: 3 * 3600e3, k: 0.3, minKRW: 6000,
  spHalf: 0.12, stopMax: 1.2, rr: 1.2, near: 0.4, n: 8, minN: 5, sumMin: -1.5, offMs: 86400e3, dayLossPct: 0.3,
  poolMs: 40 * 60e3, st: 'meetFloorSt', dayKey: 'meetFloorDay',
});
// 회의 길 (코드 길 🎯·🔥·🗜·📐·⚡ 빼고) · 👔 승우 더 사기 · ⏳ 조건부 · 📝 다인 더 사기는 회의 via 그대로 (꼬리표만 다름)
export const MEET_VIA = Object.freeze(['meet', 'manual', 'breakout', 'upbit', 'binance', 'listing', 'news', 'theme', 'big', 'remeet', 'instant', 'surge', 'wait', 'wbreak', 'timing', 'rescue', 'scout']);
// 조심 관문(SOFT) 이름: 승우가 '매수'라고 했는데 엔진이 여기서만 멈췄으면 바닥 후보
export const SOFT_BUY = Object.freeze({ conf: '승우 확신 기준', lowconf: '🎚 확신도', rdrop: '🧨 진짜 하락 30분', s2rest: '😴 매매법 쉼', late: '늦은 신호', latewait: '늦은 신호 대기', fee: '💸 기대<비용', insp: '🔍 다인 거부' });
const SOFT_HOLD = Object.freeze({ ace: '승우 관망', entryoff: '⏱ 타이밍 쉼' });
const fin = Number.isFinite;
const r2 = v => Math.round(v * 100) / 100;
const sg = v => `${v > 0 ? '+' : ''}${(+v).toFixed(2)}`;
const won = v => Math.round(+v || 0).toLocaleString();
const kd = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 16).replace('-', '/').replace('T', ' ');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const mfMode = cfg => (cfg?.meetFloor === 'off' ? 'off' : 'live');
export const isMeetVia = via => MEET_VIA.includes(via || 'meet');

// ── 상태 { buys: [{ at, m }], rest?: { until, at, n, s }, from, off?: { d, why } } ─────
let ST = null;
export function mfState() {
  if (ST) return ST;
  try { const s = load(MF.st, null); ST = s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { ST = {}; }
  if (!Array.isArray(ST.buys)) ST.buys = [];
  return ST;
}
const stSave = () => { try { if (ST) { ST.buys = ST.buys.slice(-40); save(MF.st, ST); } } catch { /* 저장 못 해도 매매 그대로 */ } };
export const _mfReset = () => { ST = null; };

// ── 거래 (닫힌 일지 + 보유) ─────
const jTrades = () => { try { const t = load('journal', []); return Array.isArray(t) ? t : []; } catch { return []; } };
const tOpen = t => Date.parse(t?.opened || '') || +t?.openedAt || 0;
const mOk = (t, mode) => !mode || (t?.mode || 'dry') === mode;
// 마지막 회의 길 실제 매수 시각 (코드 길 빼고 · 같은 거래 방식)
export function lastMeetBuy(trades = [], positions = [], mode = null) {
  let a = 0;
  for (const t of trades || []) if (t && !t.gone && isMeetVia(t.via) && mOk(t, mode)) a = Math.max(a, tOpen(t));
  for (const p of positions || []) if (p && isMeetVia(p.via) && mOk(p, mode)) a = Math.max(a, +p.openedAt || 0);
  return a;
}
const floorTr = (trades, mode) => (trades || []).filter(t => t && !t.gone && t.ai?.mf && mOk(t, mode) && fin(+t.pct));

// ── 스스로 지키기 (순수에 가깝게: st 를 고침) → 새로 한 말 ─────
export function mfGuard(st, trades = [], { now = Date.now(), eq = 0, mode = null } = {}) {
  const says = [];
  if (st.rest && !(now < +st.rest.until)) { st.from = +st.rest.until; delete st.rest; says.push('🛎 회의 매수 바닥: 하루 쉼 끝 → 다시 실전 (그 뒤 거래만 셈)'); }
  const xs = floorTr(trades, mode);
  if (!st.rest) {
    const last = xs.filter(t => tOpen(t) >= (+st.from || 0)).sort((a, b) => tOpen(a) - tOpen(b)).slice(-MF.n), s = last.reduce((a, t) => a + +t.pct, 0);
    if (last.length >= MF.minN && s < MF.sumMin) { st.rest = { until: now + MF.offMs, at: now, n: last.length, s: r2(s) }; says.push(`↩ 🛎 회의 매수 바닥: 최근 ${last.length}건 합 ${sg(s)}% < ${MF.sumMin}% → 하루 쉼`); }
  }
  const d = kd(now), lost = -xs.filter(t => kd(Date.parse(t.at || '') || tOpen(t)) === d).reduce((a, t) => a + (+t.pnl || 0), 0);
  if (eq > 0 && lost >= eq * MF.dayLossPct / 100 && st.off?.d !== d) { st.off = { d, why: `오늘 바닥 매수 손실 ${won(lost)}원 ≥ 자산 ${MF.dayLossPct}%` }; says.push(`🛎 회의 매수 바닥: ${st.off.why} → 오늘은 그만`); }
  return says;
}
// 지금 상태: 'off' · 'rest'(하루 쉼) · 'day'(오늘 손실 한도) · 'live'
export function mfPhase(cfg, now = Date.now(), st = mfState()) {
  if (mfMode(cfg) === 'off') return 'off';
  if (st.rest && now < +st.rest.until) return 'rest';
  if (st.off?.d === kd(now)) return 'day';
  return 'live';
}

// ── 후보 (순수): 회의 결과 res + 엔진 결과 out → 바닥 후보 또는 null ─────
export const leanBuy = res => !!res && (res.decision === 'BUY' || !!res.bh || res.ace?.bar?.from === 'BUY' || !!res.ace?.amS || res.ace?.decision === 'SMALL_BUY');
export function mfCand(res, out, cfg = {}, { price = null } = {}) {
  if (!res || typeof res !== 'object' || res.extra || res.bigIn || res.mf || res.s4 || res.ag) return null; // 🪙 v228.x 작게 사기 전환(ag) 후보는 다른 구제 길이 다시 안 삼 // 💪 v228.x 압도적 합의 매수(×1)는 바닥 ×0.3 과 안 겹침
  const pick = res.pick, px = +(price ?? pick?.ticker?.price);
  if (!pick || !(px > 0) || !res.plan || !res.guard || !res.zen || !res.ace || !Array.isArray(res.debate) || !res.analysts) return null;
  const buy = res.decision === 'BUY';
  const gate = buy ? SOFT_BUY[out] : res.reason === 'ace' ? SOFT_HOLD[out] : null;
  if (!gate) return null; // 막는 관문(HARD)이나 승우 앞에서 끝난 회의(다인 관망·리스크 위원회)는 아님
  if (res.amW?.live) return { no: '👔 조건 주문이 이미 지켜봄' }; // 🔧 검사: 바닥으로 산 뒤 그 조건 주문이 ➕ 더 사면 ×0.3 이 아니게 됨 (설치 순서와 무관하게 막음)
  const sp0 = +pick.book?.spreadPct;
  if (!fin(sp0)) return { no: '호가 차이 모름' };
  if (sp0 / 2 > MF.spHalf + 1e-9) return { no: `호가 차이 반 ${r2(sp0 / 2)}% > ${MF.spHalf}%` };
  const rt = ((+cfg.feePct || 0) + (+cfg.slippagePct || 0)) * 2 + sp0;
  const st = +res.plan.stop_price, tg = +res.plan.target_price;
  if (!(st > 0 && st < px)) return { no: '손절선 없음' };
  const sp = Math.max((px - st) / px * 100, rt); // 비용만큼은 최소 손절 (괜찮음)
  if (sp > MF.stopMax + 1e-9) return { no: `손절 −${r2(sp)}% > ${MF.stopMax}%` };
  const tp = tg > px ? (tg - px) / px * 100 : 0;
  if (tp - rt < sp * MF.rr - 1e-9) return { no: `목표 − 비용 ${r2(tp - rt)}% < 손절×${MF.rr}` };
  const p = Math.max(0, Math.min(1, (+res.ace.confidence || 0) / 100)), ev = r2(p * (tp - rt) - (1 - p) * (sp + rt));
  const lean = leanBuy(res);
  if (!lean && !(res.wait && ev > 0)) return { no: '승우가 사자 쪽 아님' };
  return { res, out, gate, ev, sp: r2(sp), tp: r2(tp), rt: r2(rt) };
}
// 바닥 매수용 회의 결과 (승우 매수 · ×0.3 은 주문 직전에 · 위로 키우는 배수 없음)
export function mfRes(c, { price = null, now = Date.now() } = {}) {
  const r = c.res, pk = { ...r.pick, mf: 1, ...(price > 0 ? { ticker: { ...r.pick.ticker, price }, seenAt: now } : {}) };
  const sm = +r.guard.size_multiplier;
  // 🔧 검사: 다른 '더 사기' 장치 꼬리표(👔 am·📝 ad·⏳ acd·👔 av 거절권)는 뗌 → 그 장치의 하루 한도·증명 성적에 안 섞이고, 그 장치가 연습 중이라 'conf' 로 되돌리지 않음 (크기는 아래 ×0.3 이 정함)
  const { wait, extras, others, sizeX, extra, am, amK, amW, amP, acd, ad, adF, adX, forceProbe, dpz, ...x } = r;
  const { am: _a1, ad: _a2, adF: _a3, adX: _a4, dp: _a5, dpk: _a6, ...ai0 } = r.ai || {}; // 🏅 v228.175 검토: 고득점 다인 통과 꼬리표(dp)도 뗌 (×0.3 하나만 · dp 성적에 안 섞임)
  const { av, am: _c1, amS, ...ace0 } = r.ace || {};
  return { ...x, pick: pk, decision: 'BUY', mf: 1, strong: false, ace: { ...ace0, decision: 'BUY' }, guard: { ...r.guard, approve: true, size_multiplier: Math.max(0.25, Math.min(1, sm > 0 ? sm : 1)) }, ai: { ...ai0, mf: 1 }, via: r.via || undefined, ...(r.cfd && typeof r.cfd === 'object' ? { cfd: { ...r.cfd, ...(Array.isArray(r.cfd.cc) ? { cc: [...r.cfd.cc] } : {}) } } : {}) }; // 🎚 cfd 는 복사 (회의 결과를 안 건드림)
}

// ── 지금 바닥 매수를 해도 되나 (엔진 this) → '' 면 됨 ─────
export function mfWhyNot(eng, now = Date.now(), { trades = null } = {}) {
  const cfg = eng?.cfg || {};
  if (mfMode(cfg) === 'off') return '⚙ 끔';
  if (cfg.mode === 'hand' || !(eng.autoOn || eng.scalpAuto)) return '자동 매수 아님';
  let ph = null; try { ph = eng.ph?.(); } catch { ph = null; }
  if (ph?.phase !== 'trade') return '근무 시간 아님';
  if (eng.busyFloor) return '바닥 매수 중';
  const st = mfState(), T = trades || jTrades(), mode = cfg.mode || 'dry';
  let eq = 0; try { eq = +eng.equity?.() || 0; } catch { eq = 0; }
  const says = mfGuard(st, T, { now, eq, mode }); if (says.length) { stSave(); for (const t of says) { try { eng.ui?.say?.('ACE', t); } catch { /* 말만 */ } } }
  const p = mfPhase(cfg, now, st);
  if (p === 'rest') return `하루 쉼 (최근 ${st.rest.n}건 합 ${sg(st.rest.s)}%)`;
  if (p === 'day') return st.off.why;
  const since = Math.max(+eng.mfSince || now, lastMeetBuy(T, eng.st?.positions || [], mode));
  if (now - since < MF.idleMs) return `회의 매수 ${Math.floor((now - since) / 60e3)}분 전 (${MF.idleMs / 60e3}분 안)`;
  const bs = st.buys.filter(b => b && (b.md || mode) === mode);
  const lastB = bs.reduce((a, b) => Math.max(a, +b.at || 0), 0);
  if (now - lastB < MF.gapMs) return `바닥 매수 ${Math.floor((now - lastB) / 60e3)}분 전 (${MF.gapMs / 60e3}분에 1번)`;
  if (bs.filter(b => kd(+b.at) === kd(now)).length >= MF.day) return `오늘 바닥 매수 ${MF.day}번 다 씀`;
  if (eng.st?.pending || eng.buyN > 0) return '다른 주문 대기 중';
  return '';
}
const coinRecent = (m, now, mode) => mfState().buys.some(b => b?.m === m && (b.md || mode) === mode && now - +b.at < MF.coinMs);

// ── 하루 깔때기 (회의마다 한 번) ─────
export function mfDay(now = Date.now()) {
  let d = null; try { d = load(MF.dayKey, null); } catch { d = null; }
  if (!d || typeof d !== 'object' || d.d !== kd(now)) d = { d: kd(now), m: 0, ace: 0, zen: 0, conf: 0, fee: 0, etc: 0 };
  return d;
}
// 🔎 v228.216 승우 사자 뒤 안 산 이유 (대표님: "43건이 어떤 이유로 몇 건씩") · 회의 결과 기록(outcomes)에서 셈 → 오늘 앞 회의도 나옴
export const DROP_KO = Object.freeze({ conf: '확신 기준·확신도 모자람', size: '금액이 최소 주문보다 작음', wall: '목표 앞 매도벽', fee: '기대 수익 < 비용', spr: '호가 차이 큼', sufar: '손절이 너무 멂', autopsy: '손실 부검 규칙', rdrop: '진짜 하락 30분 쉼', s2rest: '매매법 쉼', late: '늦은 신호', confirm: '확인하는 사이 밀림', dip: '눌림 가격에 안 와서 취소', insp: '다인 감사가 막음', cash: '예수금 모자람', busy: '다른 주문 중', nofill: '주문·대기 걸었지만 안 사짐', oth: '그 밖' });
const DROP_OF = Object.freeze({ size: 'size', wallno: 'wall', fee: 'fee', spr: 'spr', sufar: 'sufar', autopsy: 'autopsy', rdrop: 'rdrop', s2rest: 's2rest', late: 'late', latewait: 'late', driftwait: 'late', confirm: 'confirm', autdip: 'dip', chasewait: 'dip', cash: 'cash', busy: 'busy' });
// 'block'(한도·시간)은 말한 이유로 나눔 (이 버전부터 적음)
export const BLK_KO = Object.freeze({ slot: '보유 자리(슬롯) 꽉 참', cash: '예수금 모자람', loss: '하루 손실 한도', cnt: '하루 매수 횟수 한도', held: '이미 가진 코인', news: '공지·유의·악재', time: '쉬는 시간대', oth: '한도·시간 (자세히 안 적힘)' });
export function blkOf(t) {
  const s = String(t || '');
  return /동시 보유|보유 한도|보유 수/.test(s) ? 'slot' : /현금|예수금|잔고|잔액/.test(s) ? 'cash' : /손실/.test(s) ? 'loss' : /매수 한도|번을 다|거래 한도/.test(s) ? 'cnt' : /들고 있|보유라|이미 보유|몫이 다/.test(s) ? 'held' : /공지|유의|악재|거래지원/.test(s) ? 'news' : /시간|마감|쉼|쉬는/.test(s) ? 'time' : 'oth';
}
// 순수: d 오늘 셈 · outs 오늘 회의 결과 줄 · nb 회의에서 바로 산 수 · b 실제 매수 → [[이유, 건수]] (많은 것부터 · 합 = 사자 − 매수)
export function mfDrops(d, outs = [], { b = 0, nb = 0 } = {}) {
  const left0 = Math.max(0, (+d?.ace || 0) - b); if (!left0) return [];
  const c = {}, add = (k, n) => { if (n > 0) c[k] = (c[k] || 0) + n; };
  let blk = 0, bo = 0;
  for (const o of outs) { if (!o?.meet) continue; if (o.reason === 'block') blk++; else if (o.reason === 'buy' || o.reason === 'probe') bo++; else if (Object.hasOwn(DROP_OF, o.reason)) add(DROP_OF[o.reason], 1); }
  add('conf', +d.conf || 0); add('insp', +d.dv || 0);
  let bk = 0; for (const [k, n] of Object.entries(d.bk || {})) if (Object.hasOwn(BLK_KO, k) && +n > 0) { const m = Math.min(+n, blk - bk); add(`b_${k}`, m); bk += Math.max(0, m); }
  add('b_oth', blk - bk); add('nofill', bo - nb);
  let left = left0; const L = [];
  for (const [k, n] of Object.entries(c).sort((x, y) => y[1] - x[1])) { const m = Math.min(n, left); if (m > 0) { L.push([k, m]); left -= m; } }
  if (left > 0) L.push(['oth', left]);
  return L;
}
const dropKo = k => (k.startsWith('b_') ? BLK_KO[k.slice(2)] : DROP_KO[k]) || '그 밖';
export const mfDropText = dr => (Array.isArray(dr) && dr.length ? dr.map(([k, n]) => `${dropKo(k)} ${n}건`).join(' · ') : '');
export function mfCount(res, out, now = Date.now(), why = '') {
  if (!res) return null;
  const d = mfDay(now);
  d.m++;
  if (leanBuy(res)) { d.ace++; if (out === 'block') { const k = blkOf(why); d.bk = { ...(d.bk || {}), [k]: (+d.bk?.[k] || 0) + 1 }; } else if (out === 'insp') d.dv = (+d.dv || 0) + 1; } // 🔎 v228.216
  if (out === 'buy' || out === 'probe') { /* 실제 매수는 일지·보유로 셈 */ } else if (out === 'zen') d.zen++;
  else if (out === 'conf' || out === 'lowconf' || res.bh || res.ace?.bar?.from === 'BUY') d.conf++;
  else if (out === 'fee') d.fee++;
  else d.etc++;
  try { save(MF.dayKey, d); } catch { /* 보기만 */ }
  return d;
}

// ── 바닥 매수 시도 (엔진 this) ─────
const pool = eng => (eng.mfPool ||= new Map());
async function tryFloor(eng, cands, { now = Date.now(), src = 'meet', price = null } = {}) {
  const mode = eng.cfg?.mode || 'dry';
  const ok = cands.filter(c => c && c.res && !coinRecent(c.res.market, now, mode) && !(eng.st?.positions || []).some(p => p.market === c.res.market)
    && c.res.market !== eng.st?.reMeet?.market && c.res.market !== eng.st?.pending?.market); // 🔧 검사: 🔁 재회의 코인은 늘 막힘 → 다른 후보를 고름
  if (!ok.length) return null;
  ok.sort((a, b) => b.ev - a.ev);
  const c = ok[0], res2 = mfRes(c, { price, now }), nm = res2.name || res2.market;
  const T = jTrades(), mins = Math.floor((now - Math.max(+eng.mfSince || now, lastMeetBuy(T, eng.st?.positions || [], mode))) / 60e3);
  const passed = [...new Set([c.gate, '확신 기준·🎚 확신도·늦은 신호·배운 비용 문턱'])].join(' · ');
  try { eng.ui?.say?.('ACE', `🛎 ${nm}: 회의가 ${mins}분째 못 사서 작게 삽니다 (×${MF.k} · 넘긴 관문: ${passed}${src === 'wait' ? ' · ⏳ 작전 끝 무렵 가격 근처' : ''})`); } catch { /* 말만 */ }
  eng.busyFloor = true;
  let out = '';
  try {
    eng.mfNc = 1; const pr = eng.propose(res2); eng.mfNc = 0; // 확신 기준은 propose 첫 줄(동기)에서만 읽음
    out = (await pr) || 'buy';
  } catch (e) { eng.mfNc = 0; out = 'err'; try { eng.log?.(`🛎 ${nm}: 바닥 매수 오류 ${e.message}`, 'GUARD'); } catch { /* 말만 */ } } finally { eng.busyFloor = false; }
  const bought = out === 'buy' || out === 'probe';
  if (bought) {
    const st = mfState(); st.buys.push({ at: now, m: res2.market, md: mode, src }); stSave();
    try { for (const w of [...(eng.st?.waits || [])]) if (w?.market === res2.market) eng.st.waits = eng.st.waits.filter(x => x !== w); eng.save?.(); } catch { /* 작전은 그대로 */ }
    // 🔧 검사: 같은 코인을 지켜보던 👔 조건 주문 · ⏳ 조건부 · ⏳ 한 봉 더 보기도 끝 (바닥 매수 뒤 ➕ 더 사기·코드 몫으로 겹치지 않게)
    try { for (const o of [...(eng.amOn || [])]) if (o?.m === res2.market && !o.done) eng.amEnd?.(o, 'floor', now); } catch { /* 기록만 */ }
    try { for (const o of [...(eng.acOn || [])]) if (o?.m === res2.market && !o.done) eng.acEnd?.(o, 'floor', now); } catch { /* 기록만 */ }
    try { if (Array.isArray(eng.nmW)) eng.nmW = eng.nmW.filter(w => w?.m !== res2.market); } catch { /* 기록만 */ }
  } else try { eng.ui?.say?.('GUARD', `🛎 ${nm}: 바닥 매수도 막는 관문에 걸려 안 삽니다 (${out})`); } catch { /* 말만 */ }
  eng.mfLast = { at: now, m: res2.market, out, src };
  return out;
}
// 회의 뒤 (buyStep 끝): 이번 회의 후보들 → 바닥 후보 (+ 작전 끝 무렵을 위해 기억)
export async function mfAfterMeet(eng, res, out, now = Date.now()) {
  const cfg = eng?.cfg || {};
  if (mfMode(cfg) === 'off' || !res) return null;
  const list = [[res, out]];
  for (const o of res.others || []) if (o && o !== res) list.push([o, o.reason || '']);
  const cs = [];
  for (const [r, o] of list) { const c = mfCand(r, o, cfg); if (c?.res) { cs.push(c); if (r.wait) pool(eng).set(r.market, { at: now, res: r, out: o }); } }
  for (const [k, v] of pool(eng)) if (now - v.at > MF.poolMs) pool(eng).delete(k);
  if (!cs.length) return null;
  const why = mfWhyNot(eng, now);
  if (why) return null;
  return tryFloor(eng, cs, { now, src: 'meet' });
}
// 작전이 못 닿고 끝남: 값이 작전 가격 0.4% 안 · 손절선 위 → 그 작전을 세운 회의 후보로
export async function mfAfterWaits(eng, gone, now = Date.now()) {
  const cfg = eng?.cfg || {};
  if (mfMode(cfg) === 'off' || !gone?.length) return null;
  const xs = gone.filter(w => w && pool(eng).has(w.market) && now - pool(eng).get(w.market).at <= MF.poolMs);
  if (!xs.length || mfWhyNot(eng, now)) return null;
  let ts = []; try { ts = await eng.api.ticker(xs.map(w => w.market)); } catch { return null; }
  const px = Object.fromEntries((ts || []).map(t => [t.market, +t.trade_price]));
  const cs = [];
  for (const w of xs) {
    const p = px[w.market], e = +w.entry, pl = pool(eng).get(w.market), stop = +(w.plan?.stop_price || pl.res.plan?.stop_price);
    if (!(p > 0 && e > 0 && p > stop)) continue;
    const near = w.kind === 'breakout' ? p >= e * (1 - MF.near / 100) : p <= e * (1 + MF.near / 100);
    if (!near) continue;
    const c = mfCand(pl.res, pl.out, cfg, { price: p }); if (c?.res) cs.push({ ...c, px: p });
  }
  if (!cs.length || mfWhyNot(eng, now)) return null;
  cs.sort((a, b) => b.ev - a.ev);
  pool(eng).delete(cs[0].res.market);
  return tryFloor(eng, [cs[0]], { now, src: 'wait', price: cs[0].px });
}

// ── 주문 직전 크기 ×0.3 (키운 배수는 빼고 · 줄이기만) ─────
export function mfShrink(pd, cfg = {}) {
  if (!pd || !pd.ai?.mf || pd.mfDone) return null;
  pd.mfDone = 1;
  const tot = Math.max((+pd.krw || 0) + (+pd.split?.rest || 0), +pd.dca?.S || 0); // 🐘 나눠 사기 계획이면 전체(S) 기준
  const u0 = (+pd.cbx > 1 ? +pd.cbx : 1) * (+pd.vs?.r > 1 ? +pd.vs.r : 1) * (+pd.sizeK > 1 ? +pd.sizeK : 1);
  let krw = Math.floor(tot * MF.k / u0);
  if (krw < MF.minKRW) krw = Math.min(tot, MF.minKRW); // 혼자 팔 수 있는 최소 (평소 크기보다 크게는 안 함)
  if (!(krw > 0)) return null;
  delete pd.split; delete pd.dca; // 🔧 검사: 🐘 dca 가 남으면 approveNow 가 p.krw = dca.S (전체) 로 되돌리거나 2·3차를 더 삼
  pd.krw = krw;
  const rt = ((+cfg.feePct || 0) + (+cfg.slippagePct || 0)) * 2;
  pd.maxLossKRW = Math.round(krw * ((+pd.stopPct || 0) + rt) / 100);
  pd.ai = { ...pd.ai, mf: 1, mfk: tot > 0 ? r2(krw / tot) : 1 };
  try { const q = Array.isArray(pd.humanQA) ? pd.humanQA[0] : null; if (q && typeof q.q === 'string') q.q += ` · 🛎 회의 매수 바닥 ×${MF.k} (${won(krw)}원)`; } catch { /* 글만 */ }
  return { krw, tot };
}

// ── 엔진에 붙이기 (simpass installSp 자리) ─────
export function mfInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.mfInst) return;
  P.mfInst = 1;
  const wrap = (k, fn) => { const o = P[k]; if (typeof o !== 'function') return; P[k] = function (...a) { return fn.call(this, o, a); }; };
  const isMf = r => !!r?.mf || !!r?.wm; // 🔓 v228.x ⚖ 가중 회의 점수 구제 매수(abmeet wm)도 같은 조심 관문만 넘김
  // 넘기는 관문 (바닥 매수 후보에만)
  wrap('needConf', function (o, a) { return this.mfNc ? 0 : o.apply(this, a); });
  wrap('v196Pre', function (o, a) {
    const r = o.apply(this, a);
    if (!isMf(a[0])) return r;
    try { const cf = a[0].cfd; if (cf?.cgr) { delete cf.cgr; if (Array.isArray(cf.cc)) cf.cc = cf.cc.slice(0, 4); } } catch { /* 표시만 */ } // 🔧 검사: 🔓 확신도 구제 꼬리표(cfc[4])는 뗌 → 바닥 매수가 구제 성적(15건 합 · 3일 쉼)에 안 섞임
    return ['rdrop', 's2rest', 'lowconf'].includes(r) ? '' : r;
  });
  wrap('inspVeto', function (o, a) { return isMf(a[0]) ? null : o.apply(this, a); });
  wrap('lateCheck', function (o, a) { return isMf(a[0]) ? Promise.resolve(null) : o.apply(this, a); });
  wrap('gateGone', function (o, a) { return isMf(a[0]) ? '' : o.apply(this, a); });
  wrap('feeMinFor', function (o, a) { return a[0]?.mf || a[0]?.wm ? 0 : o.apply(this, a); }); // 💸 배운 문턱만 넘김 (기본 0.1% 는 feeGate 가 그대로)
  // 회의 끝: 깔때기 셈 + 바닥 매수
  wrap('buyStep', async function (o, a) {
    const out = await o.apply(this, a);
    const now = Date.now();
    try { mfSinceTick(this, now); const mo = this.meetOut; mfCount(a[0], out, now, mo?.m0 && mo.m0 === a[0]?.market ? mo.ko0 : mo?.ko); } catch { /* 보기만 */ }
    // 🔓 v228.x ⚖ 가중 회의 점수 (abmeet · 🔎 관문 셈 · 그림자 줄 · 실전 구제): 🛎 바닥보다 먼저 · 한 회의에 구제 매수는 하나만 (⚖ 가 사면 🛎 안 함 → 겹치지 않음)
    let took = null;
    try { if (typeof this.abAfterMeet === 'function') took = await this.abAfterMeet(a[0], out, now); } catch { took = null; }
    try { if (!(out === 'buy' || out === 'probe') && !(took === 'buy' || took === 'probe')) await mfAfterMeet(this, a[0], out, now); } catch { /* 예전 그대로 */ }
    return out;
  });
  // 작전 끝 (못 닿음)
  wrap('checkWaitsNow', async function (o, a) {
    const now = a[0] ?? Date.now(), before = [...(this.st?.waits || [])];
    const r = await o.apply(this, a);
    try {
      const left = this.st?.waits || [], gone = before.filter(w => !left.includes(w) && now > +w.expiresAt && !w.touch && !w.hit);
      if (gone.length && !r && !this.busy && !this.st?.pending) {
        this.busy = true; try { await mfAfterWaits(this, gone, now); } finally { this.busy = false; }
      }
    } catch { /* 예전 그대로 */ }
    return r;
  });
  wrap('approveNow', async function (o, a) {
    try { const pd = this.st?.pending; if (pd?.ai?.mf && !pd.mfDone) { const r = mfShrink(pd, this.cfg); if (r) this.log?.(`🛎 ${pd.name || pd.market}: 바닥 매수 ×${MF.k} → ${won(r.tot)}원 → ${won(r.krw)}원`, 'ACE'); } } catch { /* 크기 그대로 */ }
    return o.apply(this, a);
  });
  wrap('v175Tick', function (o, a) { const r = o.apply(this, a); try { mfSinceTick(this, Date.now()); } catch { /* 기록만 */ } return r; });
}
// 근무 시작 시각 (근무 밖이면 0 · 재시작하면 처음부터 90분)
export function mfSinceTick(eng, now = Date.now()) {
  let ph = null; try { ph = eng.ph?.(); } catch { ph = null; }
  if (ph?.phase === 'trade') { if (!(+eng.mfSince > 0)) eng.mfSince = now; } else eng.mfSince = 0;
}

// ── 요약 (서버 → 폰 · 숫자만) ─────
export function mfSum(cfg = {}, now = Date.now(), o = {}) {
  const st = mfState(), mode = cfg?.mode || 'dry', T = Array.isArray(o.trades) ? o.trades : jTrades(), P = Array.isArray(o.positions) ? o.positions : [];
  const d = mfDay(now), today = kd(now);
  let wl = []; try { wl = Array.isArray(o.waitLog) ? o.waitLog : load('waitLog', []); } catch { wl = []; }
  const wt = (wl || []).filter(r => r && kd(+r.at || 0) === today);
  const live = wt.filter(r => !r.sh);
  const opened = [...T.filter(t => t && !t.gone && mOk(t, mode)), ...P.filter(p => p && mOk(p, mode))].filter(t => isMeetVia(t.via) && kd(tOpen(t)) === today);
  const fx = floorTr(T, mode), last = fx.sort((a, b) => tOpen(a) - tOpen(b)).slice(-20), s = last.reduce((a, t) => a + +t.pct, 0);
  const lb = lastMeetBuy(T, P, mode);
  return {
    ph: mfPhase(cfg, now, st), ...(st.rest && now < +st.rest.until ? { u: +st.rest.until, rn: st.rest.n, rs: st.rest.s } : {}), ...(st.off?.d === today ? { ow: String(st.off.why).slice(0, 60) } : {}),
    m: d.m, ace: d.ace, zen: d.zen, conf: d.conf, fee: d.fee, etc: d.etc,
    w: live.length, wf: live.filter(r => ['fill', 'buy'].includes(r.out)).length, we: live.filter(r => ['exp', 'tmo'].includes(r.out)).length, wsh: wt.length - live.length,
    b: opened.length, fb: opened.filter(t => t.ai?.mf).length,
    ...(() => { try { const outs = (Array.isArray(o.outs) ? o.outs : load('outcomes', [])).filter(x => x && kd(+x.at || 0) === today); const dr = mfDrops(d, outs, { b: opened.length, nb: opened.filter(t => !t.ai?.mf && !['wait', 'wbreak'].includes(t.via)).length }); return dr.length ? { dr } : {}; } catch { return {}; } })(), // 🔎 v228.216
    rn: last.length, ra: last.length ? r2(s / last.length) : 0, rsum: r2(s),
    ...(lb > 0 ? { ago: Math.max(0, Math.floor((now - lb) / 60e3)) } : {}),
  };
}
export function mfIn(x) {
  if (!x || typeof x !== 'object') return null;
  const n = v => (fin(+v) ? +v : 0), c = v => Math.max(0, Math.round(n(v)));
  return { ph: ['live', 'rest', 'day', 'off'].includes(x.ph) ? x.ph : 'live', ...(n(x.u) > 0 ? { u: n(x.u), rn: c(x.rn), rs: n(x.rs) } : {}), ...(typeof x.ow === 'string' ? { ow: x.ow.slice(0, 60) } : {}),
    m: c(x.m), ace: c(x.ace), zen: c(x.zen), conf: c(x.conf), fee: c(x.fee), etc: c(x.etc), w: c(x.w), wf: c(x.wf), we: c(x.we), wsh: c(x.wsh), b: c(x.b), fb: c(x.fb),
    ...(Array.isArray(x.dr) ? { dr: x.dr.filter(y => Array.isArray(y) && (Object.hasOwn(DROP_KO, String(y[0])) || (/^b_/.test(String(y[0])) && Object.hasOwn(BLK_KO, String(y[0]).slice(2)))) && c(y[1]) > 0).slice(0, 24).map(y => [String(y[0]), c(y[1])]) } : {}),
    rn: c(x.rn), ra: n(x.ra), rsum: n(x.rsum), ...(fin(+x.ago) ? { ago: c(x.ago) } : {}) };
}
const phKo = x => (x.ph === 'off' ? '⚙ 끔' : x.ph === 'rest' ? `하루 쉼${x.u ? ` ~${md(x.u)}` : ''} (최근 ${x.rn}건 합 ${sg(x.rs)}%)` : x.ph === 'day' ? `오늘 그만 (${x.ow || '손실 한도'})` : '실전');
export function mfFunnel(x) {
  if (!x) return '';
  return `회의 ${x.m}번 → 승우 사자 ${x.ace} → 다인 관망 ${x.zen} · 확신도 막힘 ${x.conf} · 기대<비용 ${x.fee} · 기타 ${x.etc} → 작전 ${x.w} (체결 ${x.wf} · 만료 ${x.we}${x.wsh ? ` · 👻 ${x.wsh}` : ''}) → 실제 매수 ${x.b} (바닥 매수 ${x.fb})`;
}
// 사무실 한 줄 (짧게)
export function mfLine(x) {
  if (!x) return '';
  return `🛎 오늘 회의 ${x.m} → 승우 사자 ${x.ace} → 실제 매수 ${x.b} (바닥 ${x.fb})${fin(x.ago) ? ` · 마지막 회의 매수 ${x.ago}분 전` : ''}${x.ph !== 'live' ? ` · 바닥 ${phKo(x)}` : ''}`;
}
// 기록 탭 카드
export function mfCard(x) {
  if (!x) return '<p class="empty">아직 기록이 없어요.</p>';
  const res = x.rn ? `${x.rn}건 · 평균 ${sg(x.ra)}% · 합계 ${sg(x.rsum)}%` : '아직 없음';
  const dt = mfDropText(x.dr), dn = dt ? x.dr.reduce((s, y) => s + y[1], 0) : 0;
  return `<p class="mfun">${esc(mfFunnel(x))}</p>` +
    (dt ? `<p class="note">🔎 승우가 사자 했는데 안 산 ${dn}건: ${esc(dt)}</p>` : '') +
    `<p class="note">🛎 회의 매수 바닥: ${esc(phKo(x))} · 회의 길이 ${MF.idleMs / 60e3}분 못 사면 조심 관문에만 걸린 승우 사자 후보 1개를 ×${MF.k} (45분 1번 · 하루 ${MF.day}번 · 같은 코인 3시간)${fin(x.ago) ? ` · 마지막 회의 매수 ${x.ago}분 전` : ''}</p>` +
    `<p class="note">바닥 매수 결과 (최근 20건): ${esc(res)} · 최근 ${MF.n}건 합 < ${MF.sumMin}% 면 하루 쉼 · 오늘 손실 ≥ 자산 ${MF.dayLossPct}% 면 오늘 그만</p>`;
}
