// 🆕 v203 신규 상장 감시 (코드 · AI 0원 · 빗썸 공개 자료만 · 새 주소 없음)
//  찾기: 스캔마다 받는 원화 마켓 목록을 지난번 목록과 비교 → 새로 생긴 마켓 (처음 켠 날은 다 '본 것'으로만 기록)
//        (빗썸 공지 제목을 이미 받은 경우 '원화 마켓 추가' 제목도 씀 · 지금은 따로 받지 않음)
//  3일 동안 지켜봄: 상장 뒤 30분은 안 삼 · 1호가 차이 ≤ 0.3% · 경고·유의 아님 · 1분봉·5분봉 자리(믿을 만한 성적 · 기대 수익 ≥ 문턱)
//   → 회의 없이 코드가 확인 + 평소 매수 관문(block · 쉬는 중 · 현금 · 하루 손실) → 크기 ×0.5 · 손절 더 좁게(×0.7, 최소 0.5%·비용×2) · 꼬리표 'listing'
//  ⚙ newListing: 끄면 감시·매수 안 함
import { load, save } from './store.js';
import { normCandles, bookImbalance } from './ta.js';
import { depthOf } from './thincoin.js';
import { liveSetup, suState, suWorth, evFloor, capOf, stopCapOf, SU, SU_KO } from './setups.js';
import { liveSetupTF, tfState } from './setupstf.js';
import { SCALP, isScalp } from './sim.js';
import { roundTripPct } from './risk.js';

const fin = Number.isFinite;
const r2 = x => +(+x).toFixed(2);
export const LST = Object.freeze({ key: 'listingSeen', days: 3, skipMin: 30, spMax: 0.3, size: 0.5, stopK: 0.7, maxWatch: 8, everySec: 60, coinMin: 3, keepKnown: 3000, maxDay: 1, evAdd: 0.1, atrK: 1, staleH: 24 });
// 🔧 v203 검사: ⚙ 고른 코인만(coinMode 'only')이면 안 함 · 스테이블 코인 뺌 · 코인당 하루 1번 · 성적이 이 코인 것이 아니라 기대 문턱 +0.1% · 손절은 그 봉 ATR 아래로 안 좁힘
export const lstOn = cfg => cfg?.newListing !== false && isScalp(cfg) && cfg?.mode !== 'hand' && cfg?.coinMode !== 'only';
const STABLE_L = new Set(['USDT', 'USDC', 'DAI', 'TUSD', 'BUSD', 'USDE', 'USDS', 'FDUSD', 'PYUSD', 'USD1', 'USDP']);
const kday = now => new Date(now + 9 * 3600e3).toISOString().slice(0, 10);
export const lstCount = (st, m, now = Date.now()) => (st?.lstDay?.d === kday(now) ? st.lstDay.n?.[m] || 0 : 0);
export function lstBump(st, m, now = Date.now()) { const d = kday(now); if (st.lstDay?.d !== d) st.lstDay = { d, n: {} }; st.lstDay.n[m] = (st.lstDay.n[m] || 0) + 1; }
export function lstUnbump(st, m, now = Date.now()) { const d = st?.lstDay; if (d?.d === kday(now) && d.n?.[m] > 0) d.n[m] -= 1; } // 🔧 v209
export const lstState = () => { try { const s = load(LST.key, null); return s && typeof s === 'object' && Array.isArray(s.known) ? s : { known: [], watch: {} }; } catch { return { known: [], watch: {} }; } };

// 원화 마켓 목록 → 새 마켓 기록 (돌려줌: 새로 찾은 마켓들) · warned: 경고·주의 마켓 Set
export function listingStep(st, markets, now = Date.now(), warned = new Set()) {
  const cur = (markets || []).map(x => x?.market).filter(m => /^KRW-/.test(m || ''));
  st.watch ||= {};
  if (!cur.length) return [];
  // 처음 · 또는 오래(24시간↑) 목록을 못 봤으면(설정을 껐다 켬 · 앱 꺼짐): 다 본 것으로만 (그 사이 상장된 코인이 한꺼번에 '새 코인'이 되지 않게)
  for (const [m, w] of Object.entries(st.watch)) if (now - w.at > LST.days * 86400e3 || !cur.includes(m)) delete st.watch[m];
  if (!st.known?.length || !(now - (st.at || 0) <= LST.staleH * 3600e3)) { st.known = [...new Set([...(st.known || []), ...cur])].slice(-LST.keepKnown); st.at = now; return []; }
  const known = new Set(st.known), fresh = cur.filter(m => !known.has(m) && !STABLE_L.has(m.slice(4)));
  for (const m of fresh) st.watch[m] = { at: now, src: 'list' };
  for (const x of markets || []) if (st.watch[x?.market] && (warned.has(x.market) || (x.market_warning && x.market_warning !== 'NONE'))) st.watch[x.market].warn = 1;
  for (const m of warned) if (st.watch[m]) st.watch[m].warn = 1;
  st.known = [...new Set([...st.known, ...cur])].slice(-LST.keepKnown); st.at = now;
  return fresh;
}
// 빗썸 공지 제목 → 원화 마켓 추가 심볼 (예: "[마켓 추가] 아무코인(ABC) 원화 마켓 추가")
export function listingNotice(titles = []) {
  const out = [];
  for (const t of titles || []) {
    const s = String(t || '');
    if (!/(원화|KRW)\s*마켓\s*추가|신규\s*(거래\s*지원|상장)/.test(s) || /종료|폐지|연기|취소|유의/.test(s)) continue;
    for (const m of s.matchAll(/\(([A-Z0-9]{2,12})\)/g)) out.push(`KRW-${m[1]}`);
  }
  return [...new Set(out)];
}
// 지금 살 수 있나 (''이면 됨)
export function listingOk(w, { now = Date.now(), sp = null, warn = false } = {}) {
  if (!w) return '감시 코인 아님';
  if (now - w.at < LST.skipMin * 60e3) return `상장 ${LST.skipMin}분 안 (${Math.round((now - w.at) / 60e3)}분)`;
  if (now - w.at > LST.days * 86400e3) return '3일 지남';
  if (warn || w.warn) return '경고·유의 종목';
  if (!(fin(sp) && sp <= LST.spMax)) return `1호가 차이 ${fin(sp) ? r2(sp) : '?'}% > ${LST.spMax}%`;
  return '';
}
// 더 좁은 손절: 자리 손절 × 0.7 (최소 0.5% · 왕복 비용 × 2) · 목표는 손절 × 1.7 이상
export function listingPlan(su, rt) {
  const lo = Math.max(SCALP.stopMin, SU.rtK * (fin(rt) ? rt : SU.rt0), fin(su.atrPct) ? LST.atrK * su.atrPct : 0); // 🔧 v203 검사: 그 봉 ATR × 1 아래로는 안 좁힘 (소음 손절 방지)
  const stopPct = r2(Math.max(lo, Math.min(SCALP.stopMax, su.stopPct * LST.stopK)));
  const targetPct = r2(Math.max(stopPct * SCALP.targetMult, Math.min(su.targetPct || 0, SCALP.targetMax), rt * 3));
  return { stopPct, targetPct };
}
// 1분봉·5분봉 자리 중 기대 수익 높은 것 (믿을 만한 성적만)
export function listingSetup(b1, b5, { rt, market, cap, buyCap, now = Date.now(), m = evFloor() + LST.evAdd } = {}) {
  const xs = [];
  try { xs.push(liveSetupTF(b1, 1, { at: now, rt, st: tfState(), market, cap, buyCap })); } catch { /* 없음 */ }
  try { const s5 = liveSetup(b5, { at: now, rt, st: suState(), market, cap, buyCap }); if (s5?.rd) return null; if (s5?.trusted) xs.push(s5); } catch { /* 없음 */ }
  return xs.filter(x => suWorth(x, m)).sort((a, b) => b.ev - a.ev)[0] || null;
}

// 스캔(market.js)이 받은 마켓 목록으로 (요청 0 · 저장까지) → 새 마켓들
export function lstSeenStore(markets, warned = new Set(), now = Date.now()) {
  const st = lstState(), fresh = listingStep(st, markets, now, warned);
  save(LST.key, st);
  return fresh;
}
export const lstNote = fresh => `🆕 새로 상장된 원화 코인: ${fresh.map(m => m.slice(4)).join(', ')} → 3일 동안 지켜봐요 (첫 ${LST.skipMin}분은 안 삼 · 크기 ×${LST.size} · 손절 더 좁게).`;
export const lstWatching = (now = Date.now(), st = lstState()) => Object.keys(st.watch || {}).filter(m => now - st.watch[m].at <= LST.days * 86400e3);

export const methods = {
  lstSeen(markets, warned, now = Date.now()) {
    if (!lstOn(this.cfg)) return [];
    const fresh = lstSeenStore(markets, warned, now);
    if (fresh.length) this.ui?.say?.('SIM', lstNote(fresh));
    return fresh;
  },
  lstWatch(now = Date.now()) {
    if (!lstOn(this.cfg)) return [];
    return lstWatching(now).slice(0, LST.maxWatch);
  },
  // 1분마다 감시 코인 하나 (코인마다 3분에 한 번): 호가 1번 · 1분봉 1번 · 5분봉 1번
  async lstTick(now = Date.now()) {
    if (!lstOn(this.cfg) || this.lstRun || now - (this.lstAt || 0) < LST.everySec * 1e3) return null;
    const st = lstState(), seen = (this.lstChk ||= {});
    const m = Object.keys(st.watch || {}).find(k => !(now - (seen[k] || 0) < LST.coinMin * 60e3) && !listingOk(st.watch[k], { now, sp: 0 }) && !this.st.positions.some(p => p.market === k) && lstCount(this.st, k, now) < LST.maxDay);
    if (!m) return null;
    this.lstAt = now; this.lstRun = true; seen[m] = now;
    try {
      const name = this.names?.[m] || m.slice(4);
      if (this.codeNo?.(m, now, 'newlist')) return null;
      const ob = await this.api.orderbook([m]).catch(() => null), sp = bookImbalance(ob?.[0])?.spreadPct, u = ob?.[0]?.orderbook_units?.[0];
      const no = listingOk(st.watch[m], { now, sp });
      if (no) { this.log?.(`🆕 ${name}: 신규 상장 매수 안 함 (${no})`); return null; }
      const b1 = normCandles(await this.api.candles(m, 1, 200)), b5 = normCandles(await this.api.candles(m, 5, 200));
      const rt = roundTripPct(this.cfg) + (fin(sp) ? Math.max(0, sp - 0.04) : 0), su = listingSetup(b1, b5, { rt, market: m, cap: stopCapOf(this.cfg), buyCap: capOf(this.cfg), now });
      if (!su) return null;
      const px = +u?.ask_price > 0 ? +u.ask_price : su.price, p = listingPlan(su, rt);
      if (p.stopPct > su.stopPct + 1e-9) return null; // 넓어지면 시험 성적과 달라짐 → 안 삼
      const r = await this.codeBuy({ m, name, px, last: +b1.at(-1)?.close, depth: depthOf(ob?.[0]), stopPct: p.stopPct, targetPct: p.targetPct, size: this.laneK?.('newlist', LST.size) ?? LST.size, via: 'newlist', tag: 'listing', su: su.id, spread: sp,
        thesis: `🆕 신규 상장 ${Math.round((now - st.watch[m].at) / 3600e3)}시간째 · 📐 ${SU_KO[su.id] || su.id} 기대 ${su.ev > 0 ? '+' : ''}${su.ev}% · 손절 좁게 −${p.stopPct}%` }, now, () => { lstBump(this.st, m, now); return () => lstUnbump(this.st, m, now); }); // 🔧 v209 안 사졌으면(nofill) 코인별 횟수 되돌림
      return r?.pos ? r : null; // 🔀 v204 codeBuy 는 { pos } | { no }
    } catch (e) { this.log?.(`🆕 신규 상장 확인 실패: ${e.message}`); return null; } finally { this.lstRun = false; }
  },
};
