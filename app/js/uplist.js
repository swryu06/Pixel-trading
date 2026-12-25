// 📢 v204 업비트 상장 공지 매매 (실전 · 작게 · 코드만 · AI 0원)
//  업비트가 새 상장(원화·BTC·USDT 어느 마켓이든)을 공지하고 그 코인이 빗썸 원화에 있으면 바로 삼:
//   · 공지 10분 안 · 공지 번호로 한 번만 · 코인마다 한 번만 · 유의 종목 아님 · 업비트 공지 막힘(유의·종료) 아님 · 스테이블 아님
//   · 호가 차이 ≤ 0.4% · 10분 전보다 +8% 넘게 이미 오르지 않음 (모르면 안 삼)
//   · 크기 ×0.5 · 손절 −2% (손실 한도 안) · 익절 +3% / +6% 사다리 + 나머지 추적 (📈 분할 익절 3단계 own) · 최대 2시간
//   · 매수 유형 'upListing' (🧭 성적 나쁘면 자동으로 쉼) · 안전 길은 codebuy.js (브레이커·하루 손실·보유 수 등 그대로)
//  공지 주소·전달 서버 경로는 예전 그대로 (/upbit/notices · 새 경로 없음)
import { bookImbalance, normCandles } from './ta.js';
import { isStable, warnNote } from './market.js';
import { roundTripPct } from './risk.js';
import { capOf } from './setups.js';
import { tp3Plan } from './tp3.js';
import * as J from './journal.js';
import * as S from './store.js';
import { noticeSyms } from './upbit.js';

export const UL = Object.freeze({ freshMin: 10, spMax: 0.4, upMax: 8, lookMin: 10, sizeK: 0.5, stopPct: 2, t1: 3, t2: 6, maxMin: 120, keepIds: 300, keepLog: 40, key: 'ulState' });
export const ulOn = cfg => !!cfg && cfg.upListing !== 'off';
J.ENTRY_LABEL.upListing ||= '📢 상장 공지 매매';

const LIST_RE = /디지털\s*자산\s*추가|신규\s*거래\s*지원|(?:원화|KRW|BTC|USDT)\s*마켓\s*(?:디지털\s*자산\s*)?추가|마켓\s*추가/i;
const NOT_RE = /해제|종료|유의|입출금|이벤트|에어\s*드랍|연기|변경|재개|중단|점검|철회|취소|일시|지연|유예|주의|사칭|피싱|사기|경고|입금|출금/; // 🔧 v204 검사: 피싱·사칭 경고 공지도 상장 아님
// 상장 공지인가 (제목만)
export const ulKind = title => { const t = String(title || ''); return LIST_RE.test(t) && !NOT_RE.test(t) ? 'listing' : null; };
// 🔧 v204 검사: 마켓 이름 기호는 코인 아님 · 🔧 v209: 읽기는 upbit.js noticeSyms 하나 (엔진 공지 처리와 같음)
export const ulSyms = noticeSyms;
const listOf = j => [j?.data?.notices, j?.data?.list, j?.data?.items, j?.notices, j?.list, j?.data].find(Array.isArray) || [];
// 공지 목록 → [{ id, title, at, syms }] (상장만 · 기호가 있는 것만)
export function ulParse(j) {
  const out = [];
  for (const n of listOf(j)) {
    const title = String(n?.title || n?.subject || '');
    if (!ulKind(title)) continue;
    const atS = n.first_listed_at || n.listed_at || n.created_at || n.start_date || n.date; // 🔧 v204 검사: 처음 올린 시각 먼저 (고친 공지는 listed_at 만 새로 바뀜)
    const syms = ulSyms(title);
    if (!syms.length) continue;
    out.push({ id: String(n.id ?? title), title, at: Date.parse(atS) || null, syms });
  }
  return out;
}
// 10분 전 대비 지금 몇 % (1분봉 오름차순 · 모르면 null)
export function ulUp(bars, px, P = UL) {
  const xs = (bars || []).filter(b => b.close > 0);
  if (xs.length < 3 || !(px > 0)) return null;
  const ref = xs.length > P.lookMin ? xs.at(-1 - P.lookMin) : xs[0];
  return Math.round((px / ref.close - 1) * 10000) / 100;
}
// 🔧 v204 검사: 공지 직전 가격 대비 지금(up) · 공지 뒤 최고가(peak) (1분봉 오름차순 · 봉 시각 KST · 모르면 null)
//  공지 전에 닫힌 마지막 봉의 종가가 기준 · 빈 봉이 있어도 그 봉이 공지 전 마지막 체결
export function ulMove(bars, px, at, P = UL) {
  const xs = (bars || []).map(b => ({ ...b, ms: Date.parse(String(b.t) + '+09:00') })).filter(b => b.close > 0 && Number.isFinite(b.ms));
  if (!xs.length || !(px > 0) || !(at > 0)) return null;
  // 🔧 v209 검사: 기준은 공지 전에 다 닫힌 봉의 종가 (공지가 든 봉의 종가·고가는 공지 뒤 급등을 이미 담음) · 없으면 공지가 든 봉의 시가
  const pre = xs.filter(b => b.ms + 60e3 <= at).at(-1), cont = xs.find(b => b.ms <= at && b.ms + 60e3 > at);
  const ref = pre ? pre.close : cont?.open > 0 ? cont.open : null;
  if (!ref) return null;
  const peak = Math.max(px, ...xs.filter(b => b.ms + 60e3 > at).map(b => b.high > 0 ? b.high : b.close));
  const r = x => Math.round((x / ref - 1) * 10000) / 100;
  return { up: r(px), peak: r(peak) };
}
export const ulBlank = () => ({ ids: [], done: {}, log: [], n: { seen: 0, buy: 0 } });
export function ulLoad() {
  let g; try { g = S.load(UL.key, null); } catch { g = null; }
  if (!g || typeof g !== 'object' || Array.isArray(g)) g = ulBlank();
  g.ids = Array.isArray(g.ids) ? g.ids : []; g.done ||= {}; g.log = Array.isArray(g.log) ? g.log : []; g.n ||= { seen: 0, buy: 0 };
  if (!g.q || typeof g.q !== 'object' || Array.isArray(g.q)) g.q = {};
  return g;
}
export function ulBoardText(g, cfg = {}) {
  if (!ulOn(cfg)) return '📢 상장 공지 매매: 꺼짐 (설정)';
  const last = g?.log?.at(-1);
  return `📢 상장 공지 매매 (코드 · 작게): 본 공지 ${g?.n?.seen || 0}건 → 산 ${g?.n?.buy || 0}번${last ? ` · 마지막: ${last.name || last.m} ${last.r}` : ''}`;
}

export const methods = {
  // upbitNotices 끝에서 (공지 원본 j): 새 상장 공지 → 바로 삼 (한 번에 하나씩 · 기다림)
  async ulNotices(j, now = Date.now()) {
    if (!ulOn(this.cfg) || this.cfg.mode === 'hand') return [];
    const g = ulLoad(), out = [], jobs = [];
    const bm = new Set(await this.krwMarkets(now).catch(() => []));
    const fresh = n => n.at && now - n.at <= UL.freshMin * 60e3 && n.at <= now + 5 * 60e3;
    for (const n of ulParse(j)) {
      if (g.ids.includes(n.id)) continue;
      g.ids.push(n.id);
      if (!fresh(n)) continue; // 10분 넘은 공지(앱을 처음 켰을 때 등)는 지나감
      g.n.seen++;
      for (const sym of n.syms) { const m = `KRW-${sym}`; if (bm.has(m) && !g.done[m] && !jobs.some(x => x.m === m)) jobs.push({ m, n }); }
    }
    // 🔧 v209 검사: 잠시 막혀 못 산 코인(다른 매수 중 · 회의 매수 중 · 브레이커 등)은 공지 10분 안에서 다음 확인 때 다시 해 봄
    for (const [m, n] of Object.entries(g.q)) {
      if (g.done[m] || !fresh(n) || !bm.has(m)) { delete g.q[m]; continue; }
      if (!jobs.some(x => x.m === m)) jobs.push({ m, n, again: 1 });
    }
    for (const { m, n, again } of jobs) {
      let r;
      try { r = await this.ulTry(m, n, now, g); } catch (e) { r = `확인 실패: ${e.message}`; }
      if (g.done[m]) delete g.q[m]; else g.q[m] = { id: n.id, title: n.title, at: n.at };
      const name = this.names?.[m] || m.slice(4);
      g.log.push({ at: now, m, name, r }); out.push({ m, r });
      this.log?.(`📢 ${name} 업비트 상장 공지${again ? ' (다시)' : ''} → ${r}`);
    }
    g.ids = g.ids.slice(-UL.keepIds); g.log = g.log.slice(-UL.keepLog);
    try { S.save(UL.key, g); } catch { /* 기록만 */ }
    return out;
  },
  // 코인 하나: 거름 → 삼 → 글
  async ulTry(m, n, now, g) {
    if (isStable(m)) { g.done[m] = now; return '스테이블 코인 (안 삼)'; }
    if (this.st.upBlock?.[m] > now) return '업비트 유의·종료 공지 (안 삼)';
    const warned = warnNote((await this.api.warnings?.().catch(() => null)) || null); // 🩹 v226.15 유의 기억도 갱신
    if (!warned) return '빗썸 유의 종목 목록을 못 받음 (안 삼)';
    if (warned.some(w => w.market === m)) { g.done[m] = now; return '빗썸 유의 종목 (안 삼)'; } // 🔧 v209 다시 해도 소용없는 거절은 끝냄
    const ob = (await this.api.orderbook([m]).catch(() => null))?.[0], u = ob?.orderbook_units?.[0], sp = bookImbalance(ob)?.spreadPct;
    if (!Number.isFinite(sp) || !(+u?.ask_price > 0)) return '호가를 못 받음 (안 삼)';
    if (sp > UL.spMax) return `호가 차이 ${sp}% > ${UL.spMax}% (안 삼)`;
    const ask = +u.ask_price;
    const mv = ulMove(normCandles(await this.api.candles(m, 1, 20).catch(() => [])), ask, n.at); // 🔧 v204 검사: 공지 직전 가격 기준 + 공지 뒤 최고가
    if (mv == null) return '공지 전 가격을 모름 (안 삼)';
    const up = mv.up;
    if (up > UL.upMax) { g.done[m] = now; return `공지 뒤 이미 +${up}% (추격 안 함)`; }
    if (mv.peak > UL.upMax) { g.done[m] = now; return `공지 뒤 이미 +${mv.peak}% 까지 갔다 내려옴 (안 삼)`; }
    const rt = roundTripPct(this.cfg), stopPct = Math.min(UL.stopPct, capOf(this.cfg)), name = this.names?.[m] || m.slice(4);
    const r = await this.codeBuy({ m, name, px: ask, stopPct, targetPct: UL.t2, sizeK: this.laneK?.('upListing', UL.sizeK) ?? UL.sizeK, via: 'upListing', tag: '📢', who: 'NOVA',
      text: `📢 업비트 상장 공지 "${n.title}" → 빗썸 ${name} 코드로 바로 삽니다 (공지 뒤 ${up > 0 ? '+' : ''}${up}% · 호가 ${sp}% · 익절 +${UL.t1}%/+${UL.t2}% · 최대 2시간)`,
      thesis: `📢 업비트 상장 공지: ${n.title}`,
      extra: f => ({ tp3: tp3Plan({ cost: f.cost, t1Pct: UL.t1, t2Pct: UL.t2, rt, stopPct, own: true, maxMin: UL.maxMin }), ul: { id: n.id } }) }, now,
      () => { g.done[m] = now; }); // 🔧 v209 검사: 코인마다 한 번만 — 실제로 사기로 정해 횟수를 셌을 때만 (잠시 막힌 '안 삼'은 다시 해 봄)
    if (!r?.pos) return `안 삼 (${r?.no || '모름'})`;
    g.n.buy++;
    this.upListings = (this.upListings || []).filter(l => l.market !== m); // 같은 코인 상장 회의는 안 엶 (이미 삼)
    (this.listSeen ||= {})[m] = now;
    return `삼 (${Math.round(r.pos.cost).toLocaleString()}원)`;
  },
  // 🔧 v204 검사: tick 을 막지 않게 (기다리지 않음 · 하나씩 · 도는 중이면 이번 공지는 다음 확인 때 다시 봄: 공지 번호는 끝날 때 저장)
  ulKick(j, now = Date.now()) {
    if (this.ulP) return null;
    this.ulP = Promise.resolve().then(() => this.ulNotices(j, now)).catch(() => []).finally(() => { this.ulP = null; });
    return this.ulP;
  },
  ulInfo() { try { return ulLoad(); } catch { return null; } },
};
