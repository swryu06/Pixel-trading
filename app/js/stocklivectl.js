// 🔴 v228.176 주식 실전 켜기 고침 (대표님 현장: 실전 켜기 두 번 → 앱 다시 열면 🟢 모의 · 장부 맞추기 단추 사라짐)
//  ① 실전 단추 칸(LIVE_SRV_KEYS)은 ☁️ 서버 모드에서 서버 것: 폰 📤 설정 보내기 · 서버 모드 켜기 넘기기 · ⚙ 저장 diff 로는 안 바뀜
//     카드 단추 패치(그 칸만 담은 패치)만 바꿈 · 단추 패치는 폰 설정에도 적어 둠 (폰은 그래도 주문 길 없음)
//  ② 서버가 실전 켜짐이면 '서버 모드 끄기' 에 확인 한 번 더
//  ③ 폰 카드는 서버 상태 (st 'sl' · 키·토큰 없음 · 숫자·짧은 글만)
//  ④ 켜는 길 단계마다 텔레그램 한 번 (바뀔 때만)
//  이 파일은 주문·한도·막기를 안 바꿈 (보여 주기·설정 칸 지키기만)
import { yjsViewIn } from './yjsdata.js'; // 📈 v228.184 유진 주식 두뇌 상태 (숫자·짧은 글·종목 이름만)
import { botIn } from './krbotview.js'; // 🐍 v228.189 파이썬봇 상태 (숫자만)
import { ssIn } from './stkscore.js'; import { krViewIn } from './stockkr.js'; // 🇰🇷 v228.183 국내 3칸 상태 (숫자·종목·짧은 글만)
export const LIVE_SRV_KEYS = Object.freeze(['stockLive', 'stockLiveAdopt', 'stockAiResume', 'stockLiveDeps']);
const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);

// 📤 폰 → 서버 통째 설정에서 실전 칸 뺌 (사본)
export function ctlStrip(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return {};
  const c = { ...o };
  for (const k of LIVE_SRV_KEYS) delete c[k];
  return c;
}
// 서버가 받은 설정 패치: 실전 칸만 담은 패치(카드 단추)면 그대로 · 다른 칸과 섞이면(통째 보내기·저장 diff) 실전 칸은 뺌
//  → { inc, ctl: 받은 실전 칸 {k:v} | null, dropped: [뺀 칸] }
export function ctlGuard(inc) {
  if (!inc || typeof inc !== 'object' || Array.isArray(inc)) return { inc: {}, ctl: null, dropped: [] };
  const ks = Object.keys(inc), hit = ks.filter(k => LIVE_SRV_KEYS.includes(k));
  if (!hit.length) return { inc, ctl: null, dropped: [] };
  if (hit.length === ks.length) return { inc, ctl: Object.fromEntries(hit.map(k => [k, inc[k]])), dropped: [] };
  const out = { ...inc }; for (const k of hit) delete out[k];
  return { inc: out, ctl: null, dropped: hit };
}
// 서버 모드 켜기 넘기기 · 사본 되살리기 (adopt): 서버 설정에 실전 칸이 이미 있으면 서버 값 그대로 (없으면 받은 값)
export function ctlKeep(inc, curRaw) {
  let cur = null; try { cur = typeof curRaw === 'string' ? JSON.parse(curRaw) : curRaw; } catch { cur = null; }
  const out = { ...(inc || {}) };
  if (!cur || typeof cur !== 'object' || Array.isArray(cur)) return out;
  for (const k of LIVE_SRV_KEYS) if (own(cur, k)) out[k] = cur[k]; // 서버에 칸이 없으면 받은 값
  return out;
}

// ── ③ 서버 → 폰 실전 상태 (작게 · 키·토큰 없음)
const S_ = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').replace(/\b(Bearer|Basic)\s+\S+/gi, '$1 …').replace(/(?=[A-Za-z0-9_+/=-]*\d)(?=[A-Za-z0-9_+/=-]*[A-Za-z])[A-Za-z0-9_+/=-]{32,}/g, '…').slice(0, n) : ''); // 🔒 검토: 오류 글에 토큰 모양(긴 글자열·Bearer)이 섞여도 지움
const N_ = v => (Number.isFinite(+v) && v !== null && v !== '' ? Math.round(+v * 100) / 100 : null);
const T_ = v => (Number.isFinite(+v) && +v > 0 ? Math.round(+v) : 0);
const MASK_RE = /^[0-9*xX\- ]{1,24}$/;
const SYM_RE = /^[A-Z]{1,6}$/;
export function slIn(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const c = o.check && typeof o.check === 'object' ? o.check : null;
  const mask = c && typeof c.acctMask === 'string' && MASK_RE.test(c.acctMask) ? c.acctMask : '';
  const ords = Array.isArray(o.lastOrders) ? o.lastOrders.slice(0, 5).filter(x => x && typeof x === 'object' && SYM_RE.test(String(x.sym || ''))).map(x => ({ side: x.side === 'BUY' ? 'BUY' : 'SELL', sym: String(x.sym), at: T_(x.at), usd: N_(x.usd), qty: N_(x.qty), status: S_(x.status, 16) })) : [];
  return {
    on: o.on === true, isLive: o.isLive === true && o.on === true,
    need: S_(o.need, 160), err: S_(o.err, 120), path: o.path === false ? false : true,
    check: c ? { ok: c.ok === true, why: S_(c.why, 120), acctMask: mask, usd: N_(c.usd), krw: N_(c.krw), at: T_(c.at) } : null,
    block: S_(o.block, 160), blockCode: S_(o.blockCode, 16).replace(/[^a-z]/g, ''),
    adoptDone: o.adoptDone === true, adoptWait: o.adoptWait === true,
    lastOrders: ords, nextAt: T_(o.nextAt), lastAt: T_(o.lastAt), mkt: S_(o.mkt, 30),
    extra: N_(o.extra) || 0, fxNeed: N_(o.fxNeed) || 0, base: S_(o.base, 120),
    okAt: T_(o.okAt), since: T_(o.since), mis: Math.min(9, Math.max(0, Math.round(+o.mis || 0))), led: ledIn(o.led), tax: taxIn(o.tax),
 mk: mkIn(o.mk), // 📈 v228.182 차트 표시 (날짜·종목·사고팖만)
    kr: krViewIn(o.kr), // 🇰🇷 v228.183 국내 3칸
    yjs: (() => { try { return yjsViewIn(o.yjs); } catch { return null; } })(), // 📈 v228.184 유진 주식 두뇌 (데이터 점검)
    sc: ssIn(o.sc), // 📊 v228.209 주식 성적표
    bot: botIn(o.bot), // 🐍 v228.189 파이썬봇
  };
}
// 📈 v228.182 작은 차트 🤖 태민 ▲ · 📡 지훈 ▼ 표시: 장부 거래 → [[날짜, 종목, 'b'|'s'], …] (최근 40 · 날짜·종목·사고팖만 · 값·수량·주문 번호 없음)
const D_RE = /^\d{4}-\d{2}-\d{2}$/;
export const MK_MAX = 40;
export function mkOut(st) {
  const tr = Array.isArray(st?.trades) ? st.trades : [];
  return tr.filter(x => x && D_RE.test(String(x.d || '')) && (x.side === 'buy' || x.side === 'sell')).map(x => [String(x.d), String(x.sym || 'SPXL'), x.side === 'buy' ? 'b' : 's']).filter(x => SYM_RE.test(x[1])).slice(-MK_MAX);
}
export function mkIn(a) {
  if (!Array.isArray(a)) return [];
  return a.slice(-MK_MAX).filter(x => Array.isArray(x) && D_RE.test(String(x[0])) && SYM_RE.test(String(x[1])) && (x[2] === 'b' || x[2] === 's')).map(x => [String(x[0]), String(x[1]), x[2]]);
}
// 🔴 v228.177 실전 장부 숫자 (지갑 3개 · 종목 수량·평단·값 · 넣은 돈) · 숫자·종목 이름만
const Q_ = v => (Number.isFinite(+v) && v !== null && v !== '' && +v >= 0 ? Math.round(+v * 1e6) / 1e6 : 0);
const W_ = ['vault', 'core', 'swing'];
function ledIn(l) {
  if (!l || typeof l !== 'object' || Array.isArray(l)) return null;
  const wal = Object.fromEntries(W_.map(w => [w, { v: N_(l.wal?.[w]?.v) || 0, cash: N_(l.wal?.[w]?.cash) || 0 }]));
  const hold = (Array.isArray(l.hold) ? l.hold.slice(0, 6) : []).filter(h => h && typeof h === 'object' && SYM_RE.test(String(h.sym || '')) && W_.includes(h.w)).map(h => ({ w: h.w, sym: String(h.sym), qty: Q_(h.qty), avg: Q_(h.avg), px: Q_(h.px) }));
  return { at: T_(l.at), tot: N_(l.tot) || 0, dep: N_(l.dep) || 0, lev: N_(l.lev) || 0, wal, hold };
}
function taxIn(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const y = Math.round(+x.y); if (!(y >= 2020 && y <= 2100)) return null;
  return { y, usd: N_(x.usd) || 0, krw: Number.isFinite(+x.krw) ? Math.round(+x.krw) : 0, n: Math.max(0, Math.round(+x.n || 0)) };
}
// 서버 앱: stkMock 에서 만든 것 등록 (srvhost stSlice 'sl' 가 부름 · 2초 기억 · 오류면 null)
let viewFn = null, viewC = { at: 0, v: null };
export function setLiveView(f) { viewFn = typeof f === 'function' ? f : null; viewC = { at: 0, v: null }; }
export function liveViewOut(now = Date.now()) {
  if (!viewFn) return null;
  if (viewC.at && now - viewC.at < 2000 && now >= viewC.at) return viewC.v;
  let v = null; try { v = slIn(viewFn(now)); } catch { v = null; }
  viewC = { at: now, v }; return v;
}
// 폰 카드용: 서버 상태 → 카드 장부 모양 (liveLines 가 읽는 칸만)
export function slLedger(sl) {
  if (!sl) return null;
  const orders = {}; sl.lastOrders.forEach((o, i) => { orders[`o${i}`] = { ...o }; });
  return { v: 2, srvView: true, live: { on: sl.isLive, block: sl.block ? { code: sl.blockCode || 'srv', why: sl.block } : null, extra: sl.extra, fxNeed: sl.fxNeed, orders, okAt: sl.okAt || 0, since: sl.since || 0, mis: sl.mis || 0, ...(sl.lastAt ? { last: { at: sl.lastAt, mkt: sl.mkt } } : {}) } };
}
export function slCheck(sl, mine = null) {
  const a = sl?.check ? { ok: sl.check.ok, why: sl.check.why, acct: { mask: sl.check.acctMask }, at: sl.check.at } : null;
  if (mine && (+mine.at || 0) > (+a?.at || 0)) return mine;
  return a;
}
export function slNeed(sl) {
  if (!sl || !sl.on || sl.isLive) return '';
  if (sl.path === false) return '서버 토스 길 없음 (서버 sudo srv-install 필요)';
  return sl.need || (sl.err ? `토스 오류: ${sl.err}` : '') || '서버가 확인 중';
}

// 🔴 검토: 폰 카드 단추 직후 (서버 상태 'sl' 이 아직 옛 값) → 방금 보낸 값을 잠깐 덮어 보임 · 서버가 따라오면(또는 90초 지나면) null → 서버 값 그대로 · 보여 주기만
export function slPend(sv, pend, t = Date.now()) {
  if (!sv || !pend || !pend.p || typeof pend.p !== 'object') return null;
  const p = pend.p, age = t - (+pend.at || 0);
  if (!(age >= 0 && age < 90e3)) return null;
  if (typeof p.stockLive === 'boolean' && sv.on !== p.stockLive) return { ...sv, on: p.stockLive, isLive: false, need: p.stockLive ? '실전 켜기 보냄 · 서버가 받는 중' : '', adoptWait: false, ...(p.stockLive ? {} : { block: '', blockCode: '' }) };
  if ((p.stockLiveAdopt || p.stockAiResume) && sv.on && !sv.isLive && age < 30e3) return { ...sv, need: p.stockLiveAdopt ? '🧾 장부 맞추기 보냄 · 서버가 처리 중' : '▶ 다시 시작 보냄 · 서버가 확인 중' };
  return null;
}

// ── ② 서버 모드 끄기 확인
export const SL_OFF_ASK = '📈 주식 실전이 켜져 있어요 · 서버 모드를 끄면 주식 실전 주문이 멈춰요 (보유 주식은 그대로) · 계속할까요?';

// ── ① 서버에서 실전이 대표님 '실전 끄기' 말고 꺼지면 텔레그램 (서버 앱만 · 30초마다)
export const OFF_KEYS = Object.freeze({ seen: 'stockLiveSeen', own: 'stockLiveOwnOff' });
export function offWatchStep({ cur, seen = null, ownAt = 0, now = Date.now() }) {
  const on = cur === true, was = !!seen?.on, at = +seen?.at || 0;
  let msg = '';
  if (was && !on && !(+ownAt >= at && +ownAt > 0)) msg = '🟢 주식 실전 꺼짐 (대표님 실전 끄기 단추가 아님 · 서버 설정이 바뀜) · 다시 켜려면 카드 🔴 실전 켜기';
  return { seen: { on, at: now }, msg };
}

// ── ④ 켜는 길 단계 알림 (바뀔 때만) → { key, msg } · 같은 key 면 안 보냄
export function gateMsg(kind, why = '') {
  const w = String(why || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (kind === 'check') return { key: `check|${w.slice(0, 40)}`, msg: `🔑 토스 확인 ✗ ${w || '확인 안 됨'}` };
  if (kind === 'adopt') return { key: 'adopt', msg: '⏳ 장부 맞추기를 눌러 주세요 (카드 🧾 토스 잔고로 장부 맞추기)' };
  if (kind === 'base') return { key: 'base', msg: `⏳ 모의 장부가 일봉을 아직 못 받음 (${w || '받는 중'})` };
  if (kind === 'snap') return { key: 'snap', msg: `⏳ 토스 잔고 조회 실패 (${w || '다시 시도'})` };
  if (kind === 'live') return { key: 'live', msg: '🔴 실전 시작' };
  return { key: '', msg: '' };
}
