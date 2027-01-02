// 🎴 v228.292 매도 회의 분석팀 카드 (민재·재윤·기찬·영민) · 실전: 네 명의 유지·정리 표가 됨 (⚙ 직원 카드 투표를 끄면 예전 표)
//  이 파일은 직접 팔거나 손절선을 바꾸지 않음 · 하드 손절은 이 길을 안 거치고 바로 나감 · 자료는 2.5초까지만 기다리고 못 받은 사람은 예전 표 · AI 0원
import { roWatch } from './store.js';
import { s4Book, s4Put } from './shadow4.js';
import { histOf, strOf, crowdHot, vibeCard } from './crew4.js';
import { gcRule, novaCard } from './gichan.js';
import { bookImbalance } from './ta.js';
import { laneWarn } from './market.js';
const num = v => typeof v === 'number' && Number.isFinite(v), pos = v => (num(v) && v > 0 ? v : null), r2 = v => Math.round(v * 100) / 100, arr = v => (Array.isArray(v) ? v : []), avg = L => L.reduce((a, b) => a + b, 0) / L.length, cl = v => Math.max(-1, Math.min(1, v)), t20 = s => String(s).slice(0, 20), sg = v => `${v > 0 ? '+' : ''}${v}%`;
export const SC = Object.freeze({ keep: 300, sameMs: 3 * 60e3, y: Object.freeze([[30 * 60e3, 15 * 60e3], [3600e3, 30 * 60e3]]), near: 0.3, out: -0.4, val: [20e8, 100e8], sp: [0.1, 0.25], thin: -0.5, crowd: 0.6, str: 250, panic: -4, cost: 0.18, waitMs: 2500, neg: 0.5 });
// 값들(최신이 어느 쪽이든 평균이라 상관없음)의 평균보다 지금 값이 위면 1 · 아래면 −1 · 모자라면 null
export const dirOf = (px, L) => { const v = arr(L).filter(x => pos(x)); return pos(px) && v.length >= 5 ? (px > avg(v) ? 1 : px < avg(v) ? -1 : 0) : null; };
// 민재: 5개 시간대 + 지지·저항 · 점수 + 면 들고 가기 좋음 · 손절선(−1.2%)과 목표가는 말하지도 바꾸지도 않음
export function taroExit({ entry, px, heldMs = null, tf = {}, sup = null, res = null, cost = SC.cost } = {}) {
  const K = ['m1', 'm5', 'h1', 'h4', 'd1'].map(k => tf[k]).filter(num), held = num(heldMs) ? Math.round(heldMs / 60e3) : null, o = (exit_bias, key_level, reason, score) => ({ exit_bias, score, key_level: pos(key_level), reason: t20(reason), sup: pos(sup), res: pos(res), ...(held == null ? {} : { held }) });
  if (!pos(px) || !pos(entry) || K.length < 3) return o('HOLD', null, '차트 자료 모자람', null);
  const s = r2(avg(K)), net = (px / entry - 1) * 100 - cost, up = K.filter(v => v > 0).length;
  if (pos(sup) && px < sup) return o('EXIT', sup, '하루 지지선이 깨짐', s); if (s <= SC.out) return o('EXIT', sup, `${K.length}개 중 ${up}개만 상승`, s);
  if (net > 0 && pos(res) && res >= px && (res / px - 1) * 100 <= SC.near) return o('TRIM', res, '바로 위가 막히는 가격', s); if (net > 0 && s < 0) return o('TRIM', res, '번 상태인데 힘이 약함', s);
  return o('HOLD', sup, `${K.length}개 중 ${up}개 상승`, s);
}
// 재윤: 호가·체결강도·호가 차이·하루 거래대금 (차트는 안 봄 · 팔라고 하지 않음)
export function dianaExit({ imb = null, str = null, sp = null, val = null } = {}) {
  const K = [num(imb) ? cl(imb) : null, num(str) && str >= 0 ? cl((str - 100) / 100) : null, num(sp) && sp >= 0 ? (sp <= SC.sp[0] ? 1 : sp <= SC.sp[1] ? 0 : -1) : null, pos(val) ? (val >= SC.val[1] ? 1 : val >= SC.val[0] ? 0 : -1) : null].filter(num);
  if (K.length < 2) return { liq_state: null, score: null, reason: '호가 자료 모자람' }; const o = (liq_state, reason) => ({ liq_state, score: r2(avg(K)), reason: t20(reason) });
  if (num(sp) && sp > SC.sp[1]) return o('DRYING', `호가 차이 ${r2(sp)}%`); if (pos(val) && val < SC.val[0]) return o('DRYING', `하루 거래 ${Math.round(val / 1e8)}억뿐`); if (num(imb) && imb <= SC.thin) return o('DRYING', '사려는 물량이 적음');
  if ((num(imb) && imb >= SC.crowd) || (num(str) && str >= SC.str)) return o('CROWDED', '사는 쪽으로 몰림'); return o('HEALTHY', '팔기 쉬움');
}
// 기찬: 기사 꼬리표·유의·5분 등락 → veto_hold = 들고 가면 안 됨 (기록) · 애매한 기사도 AI 에 안 물음
export function novaExit({ arts = [], warn = '', hv = '', r5 = null, now = Date.now() } = {}) {
  const c = novaCard({ news: hv ? { verdict: 'BLOCK_BAD_NEWS' } : gcRule(arr(arts), now), hv, arts, warn, veto: hv ? 'BAD_NEWS' : warn && !/못 읽음/.test(warn) ? 'WARNING' : '', now }), neg = c.tag === 'NEG', drop = neg && num(r5) && r5 <= -1;
  return { tag: c.tag, impact: drop ? r2(Math.min(1, c.impact + 0.2)) : c.impact, veto_hold: !!(c.veto_flag || (drop && c.impact >= 0.5 && !c.rumor)), reason: t20(drop ? `${c.reason.slice(0, 9)} · 5분 ${sg(r2(r5))}` : c.reason) };
}
// 영민: 1시간 등락·체결 쏠림·심리 · 점수 + 면 들고 가기 좋음 (과열·공포는 −) · 팔라고 하지 않음
export function vibeExit({ up60 = null, str = null, mood = null } = {}) {
  const q = mood || {}, hot = crowdHot(q, up60), v = vibeCard({ c: q, up60, hot }), flow = num(str) && str >= 0 ? cl((str - 100) / 100) : null, K = [v.score, flow].filter(num), o = (regime, score, reason) => ({ regime, score: score == null ? null : r2(cl(score)), reason: t20(reason) });
  if (!num(up60) && !K.length) return o(null, null, '심리 자료 모자람');
  if (num(up60) && up60 >= 6) return o('OVERHEAT', -Math.min(1, up60 / 10), `1시간 ${sg(r2(up60))} 급등`); if (hot) return o('OVERHEAT', -0.6, hot);
  if (num(up60) && up60 <= SC.panic) return o('PANIC', -Math.min(1, -up60 / 10), `1시간 ${sg(r2(up60))} 급락`); if (num(q.fg) && q.fg <= 10 && num(str) && str < 70) return o('PANIC', -0.6, '극단적 공포 · 던지는 중');
  return o('NEUTRAL', K.length ? avg(K) : null, '치우침 없음');
}
const px2 = a => arr(a).map(k => +k?.trade_price).filter(v => v > 0);
// 카드 넷 → 네 명의 표 { ok: 유지 · false 정리, why } · 자료가 없는 사람은 예전 표 그대로
export function cardCalls(old, c) {
  if (!c) return old; const { tv, dv, nv, vv } = c, o = { ...old };
  if (tv?.score != null) o.TARO = { ok: tv.exit_bias === 'HOLD', why: tv.reason }; if (dv?.liq_state) o.DIANA = { ok: dv.liq_state !== 'DRYING', why: dv.reason };
  if (nv && old.NOVA?.ok !== false) o.NOVA = { ok: !(nv.veto_hold || (nv.tag === 'NEG' && nv.impact >= SC.neg)), why: nv.reason }; if (vv?.regime) o.VIBE = { ok: vv.regime === 'NEUTRAL', why: vv.reason }; return o;
}
// 자료 받기 → 카드 넷 (실패하면 그 칸만 결측)
//  snap: { m, pid, entry, px, opened, act, sig, stop, hv, mood, arts, f }
const AT = new Map(); export const scReset = () => AT.clear();
export async function scCards(eng, snap, now = Date.now()) {
  const api = eng?.api, m = snap.m, T = f => { let t; return Promise.race([Promise.resolve().then(f).catch(() => null), new Promise(q => { t = setTimeout(() => q(null), SC.waitMs); })]).finally(() => clearTimeout(t)); }, [c1, c5, c60, h, ob, tk, ti, warn] = await Promise.all([T(() => api.candles(m, 1, 21)), T(() => api.candles(m, 5, 21)), T(() => api.candles(m, 60, 25)), T(() => histOf(api, m, now)), T(() => api.orderbook([m])), T(() => api.ticks(m, 200)), T(() => api.ticker([m])), T(() => laneWarn(api, m, now))]);
  const px = pos(snap.px), bk = bookImbalance(arr(ob)[0] || null), str = tk ? strOf(tk, now) : null, H = arr(c60).slice(0, -1), lo = H.map(k => +k?.low_price).filter(v => v > 0), hi = H.map(k => +k?.high_price).filter(v => v > 0), hc = px2(c60), up60 = hc.length >= 2 && px ? (px / hc.at(-2) - 1) * 100 : null, five = px2(c1), r5 = num(snap.f?.r5) ? snap.f.r5 : five.length >= 6 && px ? (px / five.at(-6) - 1) * 100 : null;
  return {
    tv: taroExit({ entry: snap.entry, px, heldMs: now - snap.opened, tf: { m1: dirOf(px, px2(c1).slice(-10)), m5: dirOf(px, px2(c5).slice(-10)), h1: dirOf(px, hc.slice(-10)), h4: dirOf(px, h?.c4), d1: dirOf(px, arr(h?.d1).map(x => x?.[1]).slice(-10)) }, sup: lo.length >= 12 ? Math.min(...lo) : null, res: hi.length >= 12 ? Math.max(...hi) : null }),
    dv: dianaExit({ imb: bk?.imbalance, str, sp: bk?.spreadPct, val: +arr(ti)[0]?.acc_trade_price_24h || null }), nv: novaExit({ arts: arr(snap.arts), warn: warn == null ? '유의 목록을 못 읽음' : warn, hv: snap.hv || '', r5, now }), vv: vibeExit({ up60, str, mood: snap.mood }), x: { str, bid: pos(+arr(ob)[0]?.orderbook_units?.[0]?.bid_price) } };
}
// 기록 한 줄 (보유마다 3분에 한 번) · act: 실제 결정 · a0: 예전 표였다면 · use: 카드를 표로 썼나
export function scPut(snap, cards, now = Date.now()) {
  if (roWatch() || !snap?.m || !cards || now - (AT.get(snap.pid) || 0) < SC.sameMs) return null; AT.set(snap.pid, now); while (AT.size > 60) AT.delete(AT.keys().next().value);
  const row = { t: now, m: snap.m, pid: snap.pid, px: pos(snap.px), act: snap.act, sig: snap.sig || null, ...(snap.a0 ? { a0: snap.a0 } : {}), ...(snap.use ? { use: 1 } : {}), ...cards, ...(snap.room || {}) }, b = s4Book(); b.sl.forEach((r, i) => { if (i < b.sl.length - 80 && r.x) for (const [k, f] of KEEP) { if (r[k]) r[k] = { [f]: r[k][f], ...(r[k].shadow_action ? { shadow_action: r[k].shadow_action } : {}) }; delete r.x; delete r.bl; delete r.br; } }); /* 자세한 값은 최근 80건만 (저장 공간) */ b.sl.push(row); s4Put(b, now); return row;
}
export const scSee = async (eng, snap, now = Date.now()) => (roWatch() || !snap?.m || now - (AT.get(snap.pid) || 0) < SC.sameMs ? null : scPut(snap, await scCards(eng, snap, now), now)); // 표로 안 쓴 회의(목표가·꺼 둠)는 끝난 뒤에 기록만
// 30분·1시간 뒤 값 채우기 (그 시세가 있을 때만) → 바뀌었나 · 값 변화만 봄 (비용 없음: 이미 가진 코인)
export function scTick(rows, px, now = Date.now()) { let ch = false; for (const r of arr(rows)) SC.y.forEach(([ms, late], i) => { r.y ||= [null, null]; if (r.y[i] != null || !pos(r.px) || now < r.t + ms || now > r.t + ms + late) return; const p = +px?.[r.m]; if (p > 0) { r.y[i] = r2((p / r.px - 1) * 100); ch = true; } }); return ch; }
const KO = { tv: ['민재', 'exit_bias', { EXIT: '정리', TRIM: '일부 정리', HOLD: '유지' }], dv: ['재윤', 'liq_state', { HEALTHY: '튼튼함', DRYING: '마름', CROWDED: '쏠림' }], nv: ['기찬', 'tag', { NEG: '악재', MACRO: '매크로', POS: '호재', NONE: '없음' }], vv: ['영민', 'regime', { OVERHEAT: '과열', NEUTRAL: '보통', PANIC: '공포' }], ds: ['도윤', 'exit_tag', { tp_hit: '목표 도달', stagnant: '정체', reversal: '꺾임', HOLD: '유지' }], ro: ['태오', 'vote', { HOLD: '유지', TRIM: '일부 정리', EXIT: '정리' }], rs: ['민호', 'vote', { HOLD: '유지', TRIM: '일부 정리', EXIT: '정리' }], rn: ['서진', 'conclusion', { HOLD: '유지', EXIT_SOON: '곧 정리', EXIT: '정리' }], ch: ['승우', 'choice', { SELL_ALL: '전량 매도', TRAILING: '추적 손절', BREAKEVEN_STOP: '본전 손절', HOLD: '유지', TRIM_50: '절반 익절' }] };
const KEEP = Object.entries(KO).map(([k, v]) => [k, v[1]]);
export const scStat = rows => Object.entries(KO).flatMap(([k, [who, f, M]]) => Object.entries(M).map(([v, ko]) => { const L = arr(rows).filter(r => r?.[k]?.[f] === v), y = i => { const Y = L.map(r => r.y?.[i]).filter(num); return Y.length ? r2(avg(Y)) : null; }; return { who, v, ko, n: L.length, sold: L.filter(r => r.act === 'EXIT_ALL').length, y30: y(0), y60: y(1) }; }));
// 새 표와 예전 표가 다른 결정을 낸 회의
export const scDiff = rows => { const L = arr(rows).filter(r => r.use && r.a0), D = L.filter(r => (r.act === 'EXIT_ALL') !== (r.a0 === 'EXIT_ALL')), g = f => { const A = D.filter(f), Y = A.map(r => r.y?.[0]).filter(num); return { n: A.length, y: Y.length ? r2(avg(Y)) : null }; }; return { n: L.length, sell: g(r => r.act === 'EXIT_ALL'), keep: g(r => r.act !== 'EXIT_ALL') }; };
export function scHtml(rows = s4Book().sl) { const p = v => (v == null ? '–' : sg(v)), L = arr(rows), D = scDiff(L), H = L.filter(r => r.ch?.shadow_action === 'TRIM_50'), HY = H.map(r => r.y?.[0]).filter(num); return `<details data-k="c55"><summary>매도 회의 직원 의견 · ${L.length}건</summary>${L.length ? `<table class="zt"><tr><th>직원</th><th>의견</th><th>건수</th><th>실제로 팖</th><th>30분 뒤</th><th>1시간 뒤</th></tr>${scStat(L).filter(x => x.n).map(x => `<tr><td>${x.who}</td><td>${x.ko}</td><td>${x.n}</td><td>${x.sold}</td><td>${p(x.y30)}</td><td>${p(x.y60)}</td></tr>`).join('')}</table>` : '<p class="empty">아직 없어요. 매도 회의가 열리면 쌓여요.</p>'}${D.n ? `<table class="zt"><tr><th>예전 표와 다른 결정</th><th>건수</th><th>30분 뒤</th></tr><tr><td>새 표만 팖</td><td>${D.sell.n}</td><td>${p(D.sell.y)}</td></tr><tr><td>예전 표만 팖</td><td>${D.keep.n}</td><td>${p(D.keep.y)}</td></tr></table>` : ''}${H.length ? `<table class="zt"><tr><th>절반 익절 못 한 것 (금액이 작음)</th><th>건수</th><th>30분 뒤</th></tr><tr><td>팔았다면</td><td>${H.length}</td><td>${p(HY.length ? r2(avg(HY)) : null)}</td></tr></table>` : ''}<p class="note">세 명이 정리거나, 2:2인데 서진도 정리거나, 도윤이 강제면 팔아요. 손절은 회의를 안 기다려요. 판 뒤가 마이너스면 잘 판 거예요.</p></details>`; }
