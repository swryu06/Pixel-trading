// 🏁 v228.209 유진 최종 규칙 (대표님 승인 · 실전 바로 적용 · 코드 · AI 0원 · 주문 잠금·일일 손실 한도·비상 정지·장부 분리·주문 크기 한도는 안 건드림)
//  ① 진입: 최근 1시간 거래대금 위 40개 + 최근 1분 시장가 매수 체결 55%↑ 일 때만 삼 (못 보면 안 삼) · 유진의 모든 길 ⚙ tkFlow55
//  ② 목표·손절 ×1.25 + 금액 ×0.8 (잃는 돈은 그대로) · 5번 연속 손실 또는 최근 10번 합계 −3% 이하면 예전 폭으로 자동 복구 + 텔레그램 ⚙ yjWide (끔 → 켬 하면 다시 시작)
//  ③ 만기 예외의 추세 재기 (yjhold.js 에 적어 둠) ⚙ yjHold
//  ④ 같은 코인 3연패 → 30분 안 삼 · 그 뒤 또 지면 또 30분 (v228.240 대표님 "연속손실코인 제한 30분" · 예전 24·72시간 · 이기면 풀림 · 거래 일지에서 셈 → 다시 켜도 유지) ⚙ yjBlack
//  ⑤ 집중 15: 유진이 번 코인 → 전담 코인 → 거래대금 순 15개는 평소 금액 · 먼저 삼 / 나머지·많이 출렁이는 코인은 ×0.5 ⚙ yjFocus
//  ⑥ v228.256 유진 기술 매수 첫 단계 ×0.25 → ×0.5 (대표님 결정) · 최근 10번 합계 −3% 이하 또는 20번 모인 뒤 최근 20번 합계 마이너스면 ×0.25 로 자동 복구 + 텔레그램 ⚙ yjHalf (끔 → 켬 하면 다시 시작) · 한도·손절은 그대로
import { load, save } from './store.js';
import { isYjCoin, hourVal, buyShare, hourSwing, flowRows, YG2 } from './yjguard.js';
import { isStable } from './market.js';
import { normCandles } from './ta.js';
import { tgSend } from './notify.js';
import { ttOn } from './twotier.js';
import { trendOf, yhSet, yhOn, yhTrend } from './yjhold.js';

const fin = Number.isFinite, H = 3600e3;
export const YF = Object.freeze({ key: 'yjFinSt', top: 40, pass: 55, waitMs: 1500, wide: 1.25, lossN: 5, sumN: 10, sumMax: -3, keep: 200, blackN: 3, blackMs: H / 2,
  focus: 15, half: 0.5, minKrw: 6000, provN: 3, provMs: 30 * 24 * H, swN: 30, tickMs: 20e3, soonMs: 3 * 60e3 });
export const yfSt = () => { let s = null; try { s = load(YF.key, null); } catch { s = null; } s = s && typeof s === 'object' && !Array.isArray(s) ? s : {}; return { ...s, wd: Array.isArray(s.wd) ? s.wd.filter(x => Array.isArray(x) && x[0]) : [] }; };
const put = s => { try { save(YF.key, s); } catch { /* 다음에 */ } };
const tms = t => Date.parse(t?.at) || 0;
// 유진 코인 거래 (판 시각 순 · 같은 모드만)
export const yfMine = (trades, mode = null) => (Array.isArray(trades) ? trades : []).filter(t => t && isYjCoin(t.via) && !t.gone && fin(t.pct) && tms(t) > 0 && (!mode || !t.mode || t.mode === mode)).sort((a, b) => tms(a) - tms(b));

// ④ 연패 코인 { until, n } | null
export function blackOf(trades, m, now = Date.now(), mode = null) {
  const T = yfMine(trades, mode).filter(t => t.market === m); let n = 0;
  for (let i = T.length - 1; i >= 0 && T[i].pct < 0; i--) n++;
  if (n < YF.blackN) return null;
  const until = tms(T.at(-1)) + YF.blackMs; return until > now ? { until, n } : null;
}
export const blackList = (trades, now = Date.now(), mode = null) => [...new Set(yfMine(trades, mode).filter(t => now - tms(t) < YF.blackMs).map(t => t.market))].map(m => ({ m, ...blackOf(trades, m, now, mode) })).filter(x => x.n);

// ① 1시간 거래대금 위 40개 (자료가 20분 안 모였으면 null → 순위는 안 봄)
export function topSet(eng, now = Date.now()) {
  const P = (eng?.polls || []).at(-1); if (!P) return null;
  if (eng.__yfTop?.p === P) return eng.__yfTop.L;
  let L = null; try { const v = hourVal(eng.polls, now); if (v) L = Object.entries(v).filter(([m, x]) => /^KRW-/.test(m) && !isStable(m) && x > 0).sort((a, b) => b[1] - a[1]).slice(0, YF.top).map(([m]) => m); } catch { L = null; }
  eng.__yfTop = { p: P, L }; return L;
}
const cnt = new Map(); // 같은 코인·이유는 1분에 한 번만 셈
const count = (k, m) => { try { const c = `${k}|${m}`, t = Date.now(); if (t - (cnt.get(c) || 0) < 60e3) return; cnt.set(c, t); if (cnt.size > 300) cnt.delete(cnt.keys().next().value); const s = yfSt(), d = new Date(Date.now() + 9 * H).toISOString().slice(0, 10); if (s.d !== d) { s.d = d; s.no = {}; } s.no = { ...(s.no || {}), [k]: (+s.no?.[k] || 0) + 1 }; put(s); } catch { /* 셈만 */ } };
// 사기 전 관문 → { no: '' | 이유, b: 매수 체결 %, k: 이유 이름 (🚦 v228.258 'black' 연속 손실 쉼만 막고 나머지는 6,000원) }
//  o.pass: 이 길의 매수 체결 기준 % · o.b: 방금 이미 본 60초 매수 체결 % (🔥🔒 v228.211 하준: 60% 하나로 · 다시 안 물음)
export async function yfGate(eng, m, trades, now = Date.now(), o = {}) {
  const pass = +o.pass > 0 ? +o.pass : YF.pass;
  const c = eng?.cfg || {};
  if (c.yjBlack === 'on') { const b = blackOf(trades, m, now, c.mode); if (b) { count('black', m); return { k: 'black', no: `🚫 ${b.n}번 연속 손실 코인 쉼 (${Math.max(1, Math.ceil((b.until - now) / 60e3))}분 남음)` }; } }
  if (c.tkFlow55 !== 'on') return { no: '' };
  const T = topSet(eng, now); if (T?.length && !T.includes(m)) { count('top', m); return { k: 'top', no: `1시간 거래대금 ${YF.top}위 밖` }; }
  if (Number.isFinite(o.b)) { if (o.b < pass) { count('flow', m); return { k: 'flow', no: `매수 체결 ${o.b}% < ${pass}%`, b: o.b }; } return { no: '', b: o.b }; }
  if (typeof eng.api?.ticks !== 'function') return { no: '' };
  const C = (eng.__yfC ||= new Map()), c0 = C.get(m); // 방금(5초 안) 본 코인은 다시 안 물음 (요청 아낌)
  let b = null, tm = null; if (c0 && Date.now() - c0.at < 5e3) b = c0.b; else { try { b = buyShare(await Promise.race([eng.api.ticks(m, 200), new Promise(r => { tm = setTimeout(() => r(null), YF.waitMs); })]), Date.now()); } catch { b = null; } finally { clearTimeout(tm); } C.set(m, { at: Date.now(), b }); if (C.size > 100) C.delete(C.keys().next().value); }
  if (b == null) { count('unk', m); return { k: 'unk', no: '최근 1분 체결이 모자라거나 못 봄', b }; }
  if (b < pass) { count('flow', m); return { k: 'flow', no: `매수 체결 ${b}% < ${pass}%`, b }; }
  return { no: '', b };
}

// ② 넓힌 폭
export const wideOn = cfg => cfg?.yjWide === 'on' && !yfSt().back;
export const widen = (tg, sl, cap = Infinity) => { const t = Math.round(tg * YF.wide * 100) / 100, s = Math.round(sl * YF.wide * 100) / 100; return tg > 0 && sl > 0 && s <= cap + 1e-9 ? { tg: t, sl: s, k: 1 / YF.wide } : null; };
export function estKrw(eng, sl, k, rt) { // 살 금액 어림 (최소 주문 밑으로 줄이지 않으려고)
  const c = eng?.cfg || {}; let eq = 0; try { eq = +eng.equity() || 0; } catch { eq = 0; } if (!(eq > 0) || !(sl > 0)) return NaN;
  const a = eq * (+c.riskPerTradePct || 0) / (sl + rt), b = eq * (+c.maxPositionPct || 100) / 100; return Math.min(a > 0 ? a : b, b) * k;
}
export function markWide(id, tg0, sl0) { if (!id) return; const s = yfSt(); if (s.wd.some(x => x[0] === id)) return; s.wd = [...s.wd, [id, tg0, sl0]].slice(-YF.keep); put(s); }
export function wideStat(trades, st = yfSt()) {
  const ids = new Set(st.wd.map(x => x[0])), T = yfMine(trades).filter(t => ids.has(t.pid)), p = T.map(t => t.pct), sum = a => a.reduce((s, x) => s + x, 0), L = p.slice(-YF.sumN);
  const why = p.length >= YF.lossN && p.slice(-YF.lossN).every(x => x < 0) ? `${YF.lossN}번 연속 손실` : L.length >= YF.sumN && sum(L) <= YF.sumMax ? `최근 ${YF.sumN}번 합계 ${sum(L).toFixed(2)}%` : '';
  return { n: p.length, w: p.filter(x => x > 0).length, s: sum(p), why };
}
// 되돌릴 때가 됐나 (매분 · 사기 바로 전)
export function wideCheck(eng, trades, send = tgSend, now = Date.now()) {
  const s = yfSt();
  if (eng?.cfg?.yjWide !== 'on') { if (s.back || s.wd.length) { delete s.back; s.wd = []; put(s); } return false; } // 끄면 기록을 비움 → 다시 켜면 새로 시작
  if (!s.back) {
    const why = wideStat(trades, s).why; if (!why) return false;
    s.back = { at: now, why }; put(s);
    try { eng.ui?.say?.('DESK', `↩ 넓힌 목표·손절 ${why} → 예전 폭으로 되돌렸어요`); } catch { /* 말만 */ }
  }
  if (!s.back.tg && send(`↩ 유진 목표·손절을 예전 폭으로 되돌렸어요\n이유: ${s.back.why}\n이제부터 사는 코인은 예전 목표·손절과 예전 금액이에요.\n다시 쓰려면 ⚙ '유진 목표·손절 넓히기'를 껐다가 1분 뒤 켜 주세요.`, `yjfin:back:${s.back.at}`, eng.cfg)) { const z = yfSt(); if (z.back) { z.back.tg = 1; put(z); } }
  return true;
}

// ⑥ 첫 단계 ×0.5
export const YS = Object.freeze({ k: 2, cutN: 10, cut: -3, n: 20 });
export const halfOn = cfg => cfg?.yjHalf === 'on' && !yfSt().hb;
export function markHalf(id) { if (!id) return; const s = yfSt(), h = Array.isArray(s.h5) ? s.h5 : []; if (h.includes(id)) return; s.h5 = [...h, id].slice(-YF.keep); put(s); }
export function halfStat(trades, st = yfSt(), mode = null) { // 같은 모드(실전·모의) 거래만
  const ids = new Set(Array.isArray(st.h5) ? st.h5 : []), p = yfMine(trades, mode).filter(t => ids.has(t.pid)).map(t => t.pct), sum = a => a.reduce((s, x) => s + x, 0), a = sum(p.slice(-YS.cutN)), b = sum(p.slice(-YS.n));
  const why = p.length && a <= YS.cut + 1e-9 ? `최근 ${Math.min(p.length, YS.cutN)}번 합계 ${a.toFixed(2)}%` : p.length >= YS.n && b < -1e-9 ? `최근 ${YS.n}번 합계 ${b.toFixed(2)}%` : '';
  return { n: p.length, w: p.filter(x => x > 0).length, s: sum(p), why };
}
// 되돌릴 때가 됐나 (20초마다 · 사기 바로 전)
export function halfCheck(eng, trades, send = tgSend, now = Date.now()) {
  for (const p of eng?.st?.positions || []) if (p?.tk?.h5 && isYjCoin(p.via)) markHalf(p.id); // 응답이 늦어 나중에 잔고로 확인된 매수도 셈
  const s = yfSt();
  if (eng?.cfg?.yjHalf !== 'on') { if (s.hb || s.h5?.length) { delete s.hb; s.h5 = []; put(s); } return false; }
  if (!s.hb) {
    const why = halfStat(trades, s, eng.cfg.mode).why; if (!why) return false;
    s.hb = { at: now, why }; put(s);
    try { eng.ui?.say?.('DESK', `↩ 유진 ×0.5 매수 ${why} → ×0.25 로 되돌렸어요`); } catch { /* 말만 */ }
  }
  if (!s.hb.tg && send(`↩ 유진 코인 매수 크기를 ×0.5 → ×0.25 로 되돌렸어요\n이유: ${s.hb.why}\n다시 쓰려면 ⚙ '유진 매수 크기 ×0.5'를 껐다가 1분 뒤 켜 주세요.`, `yjfin:half:${s.hb.at}`, eng.cfg)) { const z = yfSt(); if (z.hb) { z.hb.tg = 1; put(z); } }
  return true;
}
// 이번 매수의 키움 몫: 첫 단계(lv 0)만 ×2 → 0.25 가 0.5 로 · 증명된 단계·쿨다운 예외·새 규칙 연습(skip)은 그대로 · 모르면 1
export function halfK(eng, trades, lv, skip = false) { try { return !skip && !(+lv > 0) && !halfCheck(eng, trades) && halfOn(eng?.cfg) ? YS.k : 1; } catch { return 1; } }

// ⑤ 집중 15
export function swingLine(rows, trades) { // 많이 출렁이던 위 1/3 이 손해고 나머지보다 나쁘면 그 선 (30번 모인 뒤)
  const by = new Map(yfMine(trades).filter(t => t.pid).map(t => [t.pid, t.pct])), X = (rows || []).filter(r => fin(r[2]) && by.has(r[0])).map(r => [r[2], by.get(r[0])]).sort((a, b) => b[0] - a[0]); if (X.length < YF.swN) return null;
  const n = Math.floor(X.length / 3), av = a => a.reduce((s, x) => s + x[1], 0) / a.length, hi = av(X.slice(0, n)); return hi < 0 && hi < av(X.slice(n)) ? X[n - 1][0] : null;
}
export function coinStat(trades, mode = null, now = Date.now(), ms = YF.provMs) {
  const M = new Map(); for (const t of yfMine(trades, mode)) { if (now - tms(t) > ms) continue; const o = M.get(t.market) || { m: t.market, n: 0, w: 0, s: 0 }; o.n++; o.s += t.pct; if (t.pct > 0) o.w++; M.set(t.market, o); }
  return [...M.values()].sort((a, b) => b.s - a.s);
}
export function focusOf(trades, { top = [], desk = [], mode = null, now = Date.now() } = {}) {
  const ok = m => top.includes(m) && !blackOf(trades, m, now, mode), S = coinStat(trades, mode, now), lose = new Set(S.filter(c => c.n >= YF.provN && c.s < 0).map(c => c.m)), out = [];
  const add = (L, k) => { for (const m of L) if (out.length < YF.focus && ok(m) && !out.some(x => x.m === m)) out.push({ m, k }); };
  add(S.filter(c => c.n >= YF.provN && c.w / c.n >= 0.5 && c.s > 0).map(c => c.m), 'win'); add(desk.filter(m => !lose.has(m)), 'desk'); add(top.filter(m => !lose.has(m)), 'top'); return out;
}
export function focusNow(eng, trades, U = [], now = Date.now()) {
  if (eng?.cfg?.yjFocus !== 'on') return null;
  const c = eng.__yfFo; if (c && now - c.at < 60e3 && c.n === trades?.length) return c;
  let top = topSet(eng, now) || []; if (!top.length) top = U.slice(0, YF.top); if (!top.length) return null;
  let desk = []; try { desk = eng.deskCoins?.() || []; } catch { desk = []; }
  const L = focusOf(trades, { top, desk, mode: eng.cfg.mode, now }); eng.__yfFo = { at: now, n: trades?.length, L, set: new Set(L.map(x => x.m)), line: swingLine(flowRows(), trades) };
  try { const s = yfSt(), key = L.map(x => x.m + x.k).join(); if (s.fo !== key) { s.fo = key; s.foL = L.map(x => [x.m.slice(4), x.k]); put(s); } } catch { /* 화면만 */ }
  return eng.__yfFo;
}
// 크기 몫 (est: 평소 살 금액 · 줄여서 최소 주문 밑이 되면 최소 주문 만큼만 줄임)
export function focusK(F, m, swing, est) {
  if (!F || (F.set.has(m) && !(F.line != null && swing >= F.line))) return 1;
  return est > 0 ? Math.min(1, Math.max(YF.half, YF.minKrw / est)) : YF.half;
}

// ③ 만기가 다가온 유진 보유의 추세를 재 둠
export async function holdScan(eng, now = Date.now()) {
  if (eng?.cfg?.yjHold !== 'on') return 0; let n = 0;
  for (const p of eng.st?.positions || []) {
    if (!yhOn(p, eng.cfg) || now - p.openedAt < (+p.tk?.mm || +p.maxMin || (p.via === 'desk' ? 30 : 60)) * 60e3 - YF.soonMs) continue;
    const px = +eng.prices?.[p.market]; if (!(px > p.entry)) { yhSet(p.market, { at: now, ok: false, why: '본전 아래' }); continue; }
    const R = eng.__tk?.B?.[p.market]; let B = R && now - R.at <= 90e3 ? R.bars : null;
    if (!B) { const C = (eng.__yfB ||= {}), c = C[p.market]; if (c && now - c.at < 60e3) B = c.bars; else { try { B = normCandles((await eng.api.candles(p.market, 1, 60)) || []); C[p.market] = { at: now, bars: B }; for (const k of Object.keys(C)) if (now - C[k].at > 10 * 60e3) delete C[k]; } catch { B = null; } } }
    if (!B) continue;
    const was = yhTrend(p.market, now), t = trendOf(B, px); yhSet(p.market, { at: Date.now(), ...t }); n++;
    if (t.ok && !was && !p.yx) { try { eng.log?.(`⏳ ${p.name || p.market}: 본전 위 · ${t.why} → 만기가 돼도 120분까지 따라가요`); } catch { /* 기록만 */ } }
  }
  return n;
}
export function yfInstall(eng, { on = () => true, trades = () => [], setI = setInterval } = {}) {
  if (!eng || eng._yfI) return false; eng._yfI = 1; let busy = false;
  setI(async () => { if (busy || !on() || eng.roOn) return; busy = true; try { wideCheck(eng, trades()); halfCheck(eng, trades()); await holdScan(eng); } catch { /* 다음 번 */ } finally { busy = false; } }, YF.tickMs);
  return true;
}

// ── 카드
const pc = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%`, cl = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
export function depthStat(rows, trades) { // [보유 id, 체결 %, 1시간 폭, 매수 1~3호가 ÷ 주문]
  const by = new Map((trades || []).filter(t => t?.pid && !t.gone && fin(t.pct)).map(t => [t.pid, t.pct])), z = () => ({ n: 0, w: 0, s: 0 }), o = [z(), z(), z()];
  for (const r of rows || []) { if (!(r[3] > 0) || !by.has(r[0])) continue; const v = by.get(r[0]), k = o[r[3] >= 20 ? 2 : r[3] >= 10 ? 1 : 0]; k.n++; k.s += v; if (v > 0) k.w++; }
  return o;
}
export function yfCard(cfg, trades = [], esc = s => String(s), now = Date.now()) {
  const s = yfSt(), W = wideStat(trades, s), Z = halfStat(trades, s, cfg?.mode), B = cfg?.yjBlack === 'on' ? blackList(trades, now, cfg?.mode) : [], today = new Date(now + 9 * H).toISOString().slice(0, 10), no = s.d === today ? s.no || {} : {}, D = depthStat(flowRows(), trades);
  const row = (ko, o) => `<tr><td>${ko}</td><td>${o.n}번</td><td>${o.n ? `${Math.round(o.w / o.n * 100)}%` : '—'}</td><td class="${cl(o.s)}">${o.n ? pc(o.s / o.n) : '—'}</td></tr>`;
  return `<p class="note">🏁 매수 관문 (1시간 거래대금 위 ${YF.top}개 + 매수 체결 ${YF.pass}%↑): ${cfg?.tkFlow55 === 'on' ? `켬 · 오늘 ${ttOn(cfg) ? '걸림 (🚦 6,000원으로 통과)' : '막음'}: 체결 ${+no.flow || 0} · 체결 모름 ${+no.unk || 0} · 순위 밖 ${+no.top || 0}` : '끔'}`
    + `<br>↔ 목표·손절 ×${YF.wide} (금액 ×0.8): ${cfg?.yjWide !== 'on' ? '끔' : s.back ? `↩ 예전 폭으로 되돌림 (${esc(s.back.why)})` : `켬 · ${W.n}번 합계 ${pc(W.s)}`}`
    + `<br>⬆ 첫 단계 매수 크기 ×0.5 (원래 ×0.25): ${cfg?.yjHalf !== 'on' ? '끔' : s.hb ? `↩ ×0.25 로 되돌림 (${esc(s.hb.why)})` : `켬 · ${Z.n}번 합계 ${pc(Z.s)}`}`
    + `<br>⏳ 만기 예외 (본전 위 + 추세 → 120분까지): ${cfg?.yjHold === 'on' ? '켬' : '끔'}`
    + `<br>🚫 연패로 쉬는 코인: ${cfg?.yjBlack !== 'on' ? '끔' : B.map(b => `${esc(b.m.slice(4))} (${b.n}연패 · ${Math.max(1, Math.ceil((b.until - now) / 60e3))}분)`).join(' · ') || '없음'}`
    + `<br>🎯 집중 ${YF.focus}: ${cfg?.yjFocus !== 'on' ? '끔' : (s.foL || []).map(([m, k]) => `${k === 'win' ? '⭐' : ''}${esc(m)}`).join(' · ') || '고르는 중'} (⭐ 유진이 번 코인 · 나머지는 금액 절반)</p>`
    + `<table class="sb"><tr><th>살 때 매수 호가</th><th>거래</th><th>승률</th><th>평균</th></tr>${row('주문의 5~10배', D[0])}${row('10~20배', D[1])}${row('20배 이상', D[2])}</table>`;
}
