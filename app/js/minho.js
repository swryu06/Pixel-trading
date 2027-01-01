// 🛡 v228.267 민호 = 코드 (대표님 확정 규칙 · 실전 · AI 0원) ⚙ minhoCode 'code'(기본) | 'haiku' 예전 민호
//  위험 = 코드 점검표의 큰 위험 5가지 중 걸린 개수: 매도 쏠림 · 호가 얇음 · 꼭대기 추격 · 하락 추세 · BTC 급락 (codecrew.js SERIOUS)
//   극단 수치  → 0원 (minho_block)
//   0개        → 그대로 · 태오 동의나 강한 신호면 ×1.5 (taeo_1_5x · 6,000원이면 9,000원)
//   1개        → 기준 금액 8,000원 이상이면 ×0.7 (minho_1risk_07x) · 그 아래(6,000원 매수)는 안 삼 (minho_1risk_hold)
//   2개 이상   → 6,000원 (minho_2risk_6k)
//  금액은 주문 직전 한 곳에서만: 배율 → 최소 금액 하한 → 1회 주문 한도 (그 뒤 코인 합계 한도 lotGate·현금·minsell 은 예전 그대로)
//  안 사는 것은 주문을 내기 전에 끝남 → 하루 횟수·서킷 브레이커에 안 셈
//  📰 기찬 뉴스 경고는 위험 개수에 안 넣음 (큰 악재는 서진이 따로 막음) → 경고가 있었는지(nw)와 셌는지(nc)만 기록
//  안 바꾸는 것: 절대 차단 4개 · 손절선 · 하루 손실 한도 · 비상 정지 (engine.js 는 안 바꿈 · 밖에서 감쌈)
import { mcOn } from './meetcode.js';
import { SERIOUS } from './codecrew.js';
import { roundTripPct } from './risk.js';

export const MN_TAG = Object.freeze({ block: 'minho_block', hold: 'minho_1risk_hold', r07: 'minho_1risk_07x', r2: 'minho_2risk_6k', up: 'taeo_1_5x', ok: 'minho_0risk' });
export const MH = Object.freeze({ up: 1.5, one: 0.7, oneMin: 8000, two: 6000, spread: 0.25, drop5: -3, btc15: -2, buy: 15, buyN: 20 });
export const MN_KO = Object.freeze({ minho_block: '극단 수치 차단', minho_1risk_hold: '위험 1개 · 보류', minho_1risk_07x: '위험 1개 · ×0.7', minho_2risk_6k: '위험 2개↑ · 6,000원', taeo_1_5x: '태오·강한 신호 ×1.5', minho_0risk: '위험 0개 · 그대로' });
const fin = v => typeof v === 'number' && Number.isFinite(v), won = n => Math.round(+n || 0).toLocaleString('ko-KR');
export const mnOn = cfg => cfg?.minhoCode !== 'haiku' && mcOn(cfg);

// 최소 금액 하한 = minsell.js msFloor 와 같은 셈 (불러오면 파일끼리 서로 물려서 따로 둠 · 시험이 같은지 봄)
export const mnFloor = sp => Math.max(6000, Math.ceil(5150 / (1 - Math.min(50, Math.max(0, +sp || 0)) / 100)));

// 극단 수치 (순수) → '' | 이유 · 체결은 3분 20건 이상일 때만 (몇 건뿐인 0%를 극단으로 안 봄)
export function mnExtreme({ spread = null, r5 = null, btc15 = null, buy = null, n = null } = {}, C = MH) {
  if (fin(spread) && spread >= C.spread) return `호가 차이 ${spread}% (${C.spread}% 이상)`;
  if (fin(r5) && r5 <= C.drop5) return `5분에 ${r5}% 급락 (${C.drop5}% 이하)`;
  if (fin(btc15) && btc15 <= C.btc15) return `비트코인 15분 ${btc15}% 급락 (${C.btc15}% 이하)`;
  if (fin(buy) && fin(n) && n >= C.buyN && buy <= C.buy) return `시장가 매수 체결 ${buy}%뿐 (${C.buy}% 이하)`;
  return '';
}
// 회의 한 번 → { t 꼬리표, n 위험 수, c 걸린 코드, x 극단 이유, u 태오 동의, nw 뉴스 경고, nc 위험에 셌나 }
export function mnJudge({ pick = {}, codes = [], spread = null, btc15 = null, boost = false, nw = false } = {}) {
  const c = [...new Set(codes)].filter(k => SERIOUS.includes(k)), n = c.length;
  const x = mnExtreme({ spread: spread ?? pick.book?.spreadPct, r5: pick.sf?.ret5m, btc15, buy: pick.tape?.buyPct, n: pick.tape?.n }), u = !n && !x && boost ? 1 : 0;
  return { t: x ? MN_TAG.block : n >= 2 ? MN_TAG.r2 : n ? MN_TAG.r07 : u ? MN_TAG.up : MN_TAG.ok, n, c: c.join(','), ...(x ? { x } : {}), ...(u ? { u } : {}), nw: nw ? 1 : 0, nc: 0 };
}
export const mnSay = (name, h, ko = k => k) => `${name}: ${h.x ? `${h.x} → 안 사요` : h.n >= 2 ? `위험 ${h.n}개 (${ko(h.c.split(','))}) → 6,000원만` : h.n ? `위험 1개 (${ko(h.c.split(','))}) → ${won(MH.oneMin)}원 이상이면 ×${MH.one}, 6,000원짜리면 보류` : `큰 위험이 없어요${h.u ? ` · 태오 동의 ×${MH.up}` : ''}`}${h.nw ? ' · 기찬 뉴스 경고 있음 (위험 개수엔 안 셈)' : ''}. 코드 계산, AI 0원`;
// 6,000원으로 살 것이 정해진 회의에서 위험 1개 → 보류
export const mnHold = (h, small) => !!h && h.n === 1 && !h.x && !!small;

// 주문 직전 금액 (순수 · p 를 고침) → '' | 안 사는 이유 · cap: 1회 주문 한도
export function mnFix(p, cap = Infinity, C = MH) {
  const h = p?.ai?.mh; if (!h || !(+p.krw > 0)) return '';
  const tot = Math.max(+p.krw + (+p.split?.rest || 0), +p.dca?.S || 0), put = (krw, t) => { if (krw !== tot) { delete p.split; delete p.dca; p.krw = krw; } p.ai = { ...p.ai, mh: { ...h, t, b: Math.round(tot), k: Math.round(krw) } }; return ''; };
  const no = (t, why) => { p.ai = { ...p.ai, mh: { ...h, t, b: Math.round(tot), k: 0 } }; return why; };
  if (h.x) return no(MN_TAG.block, `민호: ${h.x}`);
  const lim = krw => Math.min(Math.max(krw, mnFloor(p.stopPct)), Math.max(tot, cap)); // ② 최소 금액 하한 → ③ 1회 주문 한도 (원래 금액은 이미 한도 안)
  if (h.n >= 2) return put(Math.min(tot, C.two), MN_TAG.r2);
  if (h.n === 1) return tot >= C.oneMin ? put(lim(Math.floor(tot * C.one)), MN_TAG.r07) : no(MN_TAG.hold, `민호: 위험 1개 · 기준 금액 ${won(tot)}원이 ${won(C.oneMin)}원보다 작아 보류`);
  if (h.u && !p.ai.ksh && !p.topUp) { const to = lim(Math.floor(tot * C.up)); if (to > tot) return put(to, MN_TAG.up); } // 연패 중 절반·가진 코인 더 사기는 안 키움
  return put(tot, MN_TAG.ok);
}
// 1회 주문 한도 (sizePlan 과 같은 셈: 한 번 손실 한도 · 남은 하루 손실 · 한 코인 한도 · 현금)
export function mnCap(e, p, cash) {
  const c = e.cfg, eq = Math.min(e.equity(), c.capitalKRW * 2), left = (e.st.day?.startEquity || e.equity()) * c.dailyLossPct / 100 + (+e.st.day?.realized || 0) + (+e.dayUnreal?.() || 0);
  const v = Math.floor(Math.min(Math.min(eq * c.riskPerTradePct / 100, left) / (((+p.stopPct || 0) + roundTripPct(c)) / 100), eq * c.maxPositionPct / 100, cash * 0.995)); return fin(v) && v > 0 ? v : 0;
}
export function mnInstall(Engine, { tag = () => {} } = {}) {
  const P = Engine?.prototype; if (!P || P.__mnIn) return; P.__mnIn = 1;
  const wrap = (k, f) => { const o = P[k]; if (typeof o === 'function') P[k] = Object.assign(function (...a) { return f.call(this, o, a); }, o); };
  wrap('scalpGo', function (o, a) { try { if (a[1]) a[1].mh = a[0]?.approved && a[0].mh ? a[0].mh : null; } catch { /* 꼬리표만 */ } return o.apply(this, a); });
  wrap('propose', function (o, a) { const r = a[0]; try { if (r?.pick?.mh && /^w(ait|break)$/.test(r.via || '')) r.ai = { ...(r.ai || {}), mh: r.pick.mh }; } catch { /* 꼬리표만 */ } return o.apply(this, a); });
  wrap('approveNow', async function (o, a) {
    const pd = this.st?.pending; if (!pd?.ai?.mh || !mnOn(this.cfg) || this.cfg.mode === 'hand') return o.apply(this, a);
    let cap = 0; if (pd.ai.mh.u) { try { cap = mnCap(this, pd, await this.broker.cashKRW(this.st)); } catch { cap = 0; } } // 못 읽으면 안 키움
    this.mnAp = { id: pd.id, m: pd.market, cap, no: '' }; try { return await o.apply(this, a); } finally { this.mnAp = null; }
  });
  wrap('closeAsk', function (o, a) {
    const p = o.apply(this, a), A = this.mnAp; if (!A || !p || p.id !== A.id || !a[0] || a[0] === '반려') return p;
    const b = p.krw; A.no = mnFix(p, A.cap); const h = p.ai.mh;
    if (p.krw !== b && fin(p.stopPct)) p.maxLossKRW = Math.round(p.krw * (p.stopPct + roundTripPct(this.cfg)) / 100);
    try { tag(p.market, { mh: h.t, b: h.b, k: h.k }); } catch { /* 기록만 */ }
    if (!A.no && h.k !== h.b) { try { this.ui?.say?.('CONS', `🛡 ${p.name}: ${MN_KO[h.t]} → ${won(h.b)}원에서 ${won(h.k)}원으로 삽니다.`); } catch { /* 말만 */ } }
    return p;
  });
  wrap('blockOrd', function (o, a) { const A = this.mnAp; return A?.no && A.m === a[1] ? A.no : o.apply(this, a); }); // 주문·횟수·브레이커 전에 멈춤
}
// 꼬리표별 끝난 진짜 거래 (순수)
export function mnStat(trades, mode) {
  const g = {}; for (const t of Array.isArray(trades) ? trades : []) { const k = t?.ai?.mh?.t; if (!k || t.mode !== mode || t.gone || t.pct == null || !fin(+t.pct)) continue; const s = (g[k] ||= { n: 0, w: 0, s: 0 }); s.n++; if (+t.pct > 0) s.w++; s.s += +t.pct; }
  return Object.fromEntries(Object.entries(g).map(([k, s]) => [k, { n: s.n, win: Math.round(s.w / s.n * 100), per: Math.round(s.s / s.n * 1000) / 10 }]));
}
// 실험실 표: 꼬리표별 후보 1시간 뒤 · 진짜 거래
export function mnHtml(c = {}, trades = [], mode = 'live') {
  const T = mnStat(trades, mode), f = a => (a ? `${a.n}번 · ${a.win}% · ${a.per > 0 ? '+' : ''}${a.per}원` : '—');
  return `<table class="zt"><tr><th>민호 코드 (v228.267)</th><th>후보 1시간 뒤</th><th>진짜 거래</th></tr>${Object.entries(MN_KO).map(([k, ko]) => `<tr><td>${ko}</td><td>${f(c['mh:' + k])}</td><td>${f(T[k])}</td></tr>`).join('')}</table><p class="note">횟수 · 승률 · 1만원당. 기찬 뉴스 경고가 있던 후보: ${f(c['mn:nw'])} (경고는 위험 개수에 안 세고 기록만).</p>`;
}
