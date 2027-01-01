// 🛟 v228.204 유진 안전 보완 (대표님 승인 1~5 · 코드 · AI 0원 · 주문 잠금·하루 손실 한도·비상 정지·장부 분리·절반 익절·트레일링·하드 손절은 안 건드림)
//  ① 신호 OFF: 스토캐스틱 · 매수벽 · 볼린저 하단 · 전고점 돌파 · ADX → 실제로 안 삼 (연습 채점은 그대로 · 나중에 다시 볼 수 있게) ⚙ tkOffSig
//  ② 손절 쿨다운 30분: 메모리 + 코인 거래 일지(journal)에서 다시 읽음 → 앱이 새로 켜져도 안 지워짐 (주식봇 trades.db 와 안 섞음)
//  ③ 감시 코인: 오늘 누적 → 최근 1시간 거래대금 위 40개 (1분마다 받는 전체 시세의 차이 · 요청 0 · 자료가 20분 안 되면 예전 순서) ⚙ tkRot
//  ④ 체결 강도: 살 때 최근 1분 시장가 매수 비율을 적기만 함 (55%↑ / 아래로 나눠 결과 비교 · 막지 않음 · 매수를 기다리게 하지 않음)
//  ⑤ BTC 15분 −0.7% 급락 시작 때 유진 보유분(📐 기술 · 🎯 데스크) 손절선을 남은 거리의 절반만큼 올림 (보유마다 한 번 · 내리지 않음 · 나머지 반도 안 더 삼) ⚙ tkBtcTight
//  ⑥ v228.205 급등 추격 막기: 최근 5분 +2%↑ 또는 15분 +4%↑ 오른 코인은 안 삼 (연습 채점은 그대로 · 봉이 없거나 낡으면 안 막음) ⚙ tkSurge
import { load, save } from './store.js';
import { isTkVia, TECH_BY } from './techlanes.js';
import { isDeskPos, isSqzhPos } from './risk.js';

const fin = Number.isFinite;
export const YG2 = Object.freeze({ off: Object.freeze(['stoch', 'wall', 'bb', 'hh', 'adx']), hourMs: 3600e3, minMs: 20 * 60e3, gapMs: 90e3, scan: 80, coolMs: 30 * 60e3, key: 'yjFlowF', keep: 400, winMs: 60e3, minTicks: 5, pass: 55, need: 30, k: 0.5 });
export const offOn = cfg => cfg?.tkOffSig === 'on';
export const rotOn = cfg => cfg?.tkRot === 'h1';
export const tightOn = cfg => cfg?.tkBtcTight === 'on';

// ① 안 사는 이유 ('' = 해당 없음)
export const offNo = (cfg, id) => (offOn(cfg) && YG2.off.includes(id) ? '꺼 둔 신호 (연습만)' : '');

// ② 거래 일지에서 이 코인의 마지막 기술 길 손절 → 쉬는 끝 시각 (없으면 0)
export function coolFrom(trades, m, now, ms) {
  const T = Array.isArray(trades) ? trades : [];
  for (let i = T.length - 1, n = 0; i >= 0 && n < YG2.scan; i--, n++) {
    const t = T[i]; if (!t || t.market !== m || !isTkVia(t.via) || !/stop/.test(String(t.restWhy || t.why || '')) || +t.pct >= 0 /* 🏁 v228.209 번 거래는 안 쉼 */) continue;
    const at = Date.parse(t.at); if (fin(at) && at <= now + 60e3) return at + ms > now ? at + ms : 0;
  }
  return 0;
}
export const coolAt = (mem, trades, m, now, ms) => { let j = 0; try { j = coolFrom(trades, m, now, ms); } catch { j = 0; } const a = Math.max(+mem?.[m] || 0, j); return a > 0 ? { ...mem, [m]: a } : mem || {}; };

// ⏸ v228.206 손절 쿨다운 통합 (대표님 승인): 📐 기술 · 🎯 데스크 · 🗜 히스토그램 어느 길이든 손절로 진 코인은 모든 길에서 30분 안 삼
//  거래 일지에서 읽어 앱을 다시 켜도 유지 · 막는 쪽만 늘어남 (예전 15분·오늘·3일 쉼은 그대로) · 가진 코인 매도는 상관없음
export const isYjCoin = via => via === 'desk' || via === 'sqzh' || via === 'hunt' || isTkVia(via);
export function yjCoolNo(trades, m, now = Date.now(), ms = YG2.coolMs) {
  const T = Array.isArray(trades) ? trades : [];
  for (let i = T.length - 1, n = 0; i >= 0 && n < YG2.scan; i--, n++) {
    const t = T[i]; if (!t || t.market !== m || !isYjCoin(t.via) || !/stop/.test(String(t.restWhy || t.why || '')) || !(+t.pct < 0)) continue;
    const at = Date.parse(t.at); if (fin(at) && at <= now + 60e3) return at + ms > now ? `😴 손절 뒤 30분 쉼 (${Math.max(1, Math.ceil((at + ms - now) / 60e3))}분 남음)` : '';
  }
  return '';
}

// 🌙 v228.231 새벽 0~3시(한국 0:00~2:59) 유진 새 매수는 6,000원으로 (대표님 결정 · 📐 기술 · 🎯 데스크 · 🗜 히스토그램 · 하준·회의는 그대로) ⚙ yjNight
//  막지 않음 (매매수 그대로) · 6,000원인 까닭: 5,000원에 사면 조금만 내려도 빗썸 최소 주문 아래라 손절을 못 함 · 보유 감시·손절·익절은 그대로
export const NIGHT_KRW = 6000;
export const nightOn = cfg => cfg?.yjNight === 'on';
export const nightSmall = (cfg, via, now = Date.now()) => nightOn(cfg) && via !== 'hunt' && isYjCoin(via) && new Date(now + 9 * 3600e3).getUTCHours() < 3;

// ⑥ 오른 폭 % { u5, u15 } · 봉 = 1분봉(t 는 한국 시각 · 시작) → 5분·15분 전에 이미 끝난 마지막 봉의 종가와 지금 값 비교 · 봉이 없거나 2분 넘게 낡으면 null
export const SG = Object.freeze({ m5: 2, m15: 4, staleMs: 120e3, key: 'yjSurgeF', keep: 200, sameMs: 10 * 60e3 });
export function runUp(b, px, now) {
  const B = b?.bars; if (!Array.isArray(B) || !B.length || !(px > 0) || !(now - +b.at <= SG.staleMs)) return null;
  const at = min => { for (let i = B.length - 1; i >= 0; i--) { const t = Date.parse(String(B[i]?.t).slice(0, 19) + '+09:00'); if (fin(t) && t + 60e3 <= now - min * 60e3) return +B[i].c > 0 ? (px / +B[i].c - 1) * 100 : null; } return null; };
  const u5 = at(5), u15 = at(15); return u5 == null && u15 == null ? null : { u5, u15 };
}
export const surgeRows = () => { try { const a = load(SG.key, []); return Array.isArray(a) ? a.filter(x => Array.isArray(x) && x[0] > 0) : []; } catch { return []; } };
// 안 사는 이유 ('' = 해당 없음 · 기록만이면 적고 '') · 같은 코인은 10분에 한 번만 적음 [시각, 코인, 신호, 5분%, 15분%, 막음 1|0]
export function surgeNo(cfg, R, s, now = Date.now()) {
  if (cfg?.tkSurge !== 'on' && cfg?.tkSurge !== 'shadow') return '';
  let u = null; try { u = runUp(R?.B?.[s.m], +R?.ob?.[s.m]?.bid, now); } catch { u = null; }
  if (!u || !(u.u5 >= SG.m5 || u.u15 >= SG.m15)) return '';
  const on = cfg.tkSurge === 'on', r = v => (v == null ? null : Math.round(v * 100) / 100);
  try { const L = surgeRows(); if (!L.some(x => x[1] === s.m && now - x[0] < SG.sameMs)) save(SG.key, [...L, [now, s.m, s.id, r(u.u5), r(u.u15), on ? 1 : 0]].slice(-SG.keep)); } catch { /* 기록만 */ }
  return on ? (u.u5 >= SG.m5 ? `급등 추격 안 함 (5분 +${u.u5.toFixed(1)}%)` : `급등 추격 안 함 (15분 +${u.u15.toFixed(1)}%)`) : '';
}

// ③ 최근 1시간 거래대금 { m: 원 } (자료가 모자라면 null) · 누적값이 줄면(자정에 0부터) 그 뒤 값만 더함
export function hourVal(polls, now) {
  const P = (polls || []).filter(p => p?.acc && fin(p.at) && p.at <= now + 1e3 && now - p.at <= YG2.hourMs + YG2.gapMs).sort((a, b) => a.at - b.at);
  if (P.length < 2 || P.at(-1).at - P[0].at < YG2.minMs) return null;
  const out = {};
  for (const m of Object.keys(P.at(-1).acc)) {
    let s = 0, last = null;
    for (const p of P) { const v = +p.acc[m]; if (!(v >= 0)) continue; if (last != null) s += v >= last ? v - last : v; last = v; }
    out[m] = s;
  }
  return out;
}
// 고를 순서에 쓸 거래대금 (끔·모자람 → 예전 누적값)
export const rotAcc = (cfg, polls, acc, now) => { if (!rotOn(cfg)) return acc; try { return hourVal(polls, now) || acc; } catch { return acc; } };

// ④ 최근 1분 시장가 매수 비율 % (체결 5개 미만이면 null)
export function buyShare(ticks, now) {
  const X = (Array.isArray(ticks) ? ticks : []).filter(k => k && now - +k.timestamp <= YG2.winMs && +k.timestamp <= now + 2e3 && +k.trade_price > 0 && +k.trade_volume > 0);
  if (X.length < YG2.minTicks) return null;
  const v = k => +k.trade_price * +k.trade_volume, a = X.reduce((s, k) => s + v(k), 0), b = X.filter(k => k.ask_bid === 'BID').reduce((s, k) => s + v(k), 0);
  return Math.round(b / a * 100);
}
export const flowRows = () => { try { const a = load(YG2.key, []); return Array.isArray(a) ? a.filter(x => Array.isArray(x) && x[0]) : []; } catch { return []; } };
// 사기 직전에 부름 (기다리지 않음) → 산 뒤 mark(보유 id)
// 📋 v228.207 사기 전 1시간 폭 % (고가 ÷ 저가 − 1 · 1분봉 30개↑ · 기록만)
export function hourSwing(b, now = Date.now()) {
  const B = (Array.isArray(b?.bars) ? b.bars : []).slice(-60).filter(x => +x?.h > 0 && +x?.l > 0); if (B.length < 30 || !(now - +b.at <= 180e3)) return null;
  return Math.round((Math.max(...B.map(x => +x.h)) / Math.min(...B.map(x => +x.l)) - 1) * 1e4) / 100;
}
export function flowProbe(eng, m, now = Date.now(), vol = null, b0 = null) { // b0: 🏁 v228.209 관문이 방금 본 값 (다시 안 물음)
  let p = null; try { p = b0 != null ? Promise.resolve(b0) : eng?.api?.ticks ? Promise.resolve(eng.api.ticks(m, 200)).then(t => buyShare(t, now), () => null) : null; } catch { p = null; }
  return { mark: (id, dx = null) => ((p || vol != null || dx > 0) && id ? Promise.resolve(p).then(b => { if (b == null && vol == null && !(dx > 0)) return; const R = flowRows(); if (!R.some(x => x[0] === id)) save(YG2.key, [...R, dx > 0 ? [id, b ?? null, vol, Math.round(dx * 10) / 10] : vol == null ? [id, b] : [id, b ?? null, vol]].slice(-YG2.keep)); }).catch(() => {}) : null) }; // [보유 id, 체결 %, 1시간 폭 %]
}
export function flowStat(rows, trades) {
  const by = new Map((trades || []).filter(t => t?.pid && !t.gone && fin(+t.pct)).map(t => [t.pid, +t.pct])), z = () => ({ n: 0, w: 0, s: 0 }), hi = z(), lo = z();
  for (const [id, b] of rows || []) { if (b == null || !by.has(id)) continue; const o = b >= YG2.pass ? hi : lo, v = by.get(id); o.n++; o.s += v; if (v > 0) o.w++; }
  return { hi, lo };
}

// ⑤ 급락 시작 → 유진 보유분 손절선 올림 · 올린 보유들
export function tighten(positions, px) {
  const out = [];
  for (const p of positions || []) {
    if (!p || p.scalp || p.btcTight || p.mode === 'hand' || p.srv || !(isTkVia(p.via) || isDeskPos(p) || isSqzhPos(p) /* 🏁 v228.209 빠져 있던 히스토그램 보유도 */)) continue;
    const v = +px?.[p.market]; if (!(p.stop > 0 && v > p.stop)) continue;
    const ns = p.stop + (v - p.stop) * YG2.k; if (!(ns > p.stop && ns < v)) continue;
    p.stop = ns; p.btcTight = true; if (p.tk) p.tk.adNo = 1; out.push(p); // 나머지 반도 안 더 삼
  }
  return out;
}
export function ygInstall2(eng, { on = () => true } = {}) {
  if (!eng || eng._yg2 || typeof eng.btcWatch !== 'function') return false; eng._yg2 = 1;
  const w0 = eng.btcWatch;
  eng.btcWatch = function (...a) {
    const was = !!this.btcCrash, r = w0.apply(this, a);
    try {
      if (!was && this.btcCrash && on() && tightOn(this.cfg)) {
        const L = tighten(this.st?.positions, this.polls?.at?.(-1)?.px);
        if (L.length) { this.save?.(); this.ui?.say?.('DESK', `🛟 BTC 급락 → 유진 보유 ${L.map(p => p.name || p.market).join(' · ')} 손절선을 남은 거리 절반만큼 올렸어요`); }
      }
    } catch { /* 예전 손절선 그대로 */ }
    return r;
  };
  return true;
}

// ── 카드 (기록 탭) ────────────────────────────────────────────────────────
const pc = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%`;
export function ygCard2(cfg, trades = [], now = Date.now()) {
  const sn = surgeRows().filter(x => now - x[0] < 86400e3).length;
  const { hi, lo } = flowStat(flowRows(), trades), row = (ko, o) => `<tr><td>${ko}</td><td>${o.n}/${YG2.need}번</td><td>${o.n ? `${Math.round(o.w / o.n * 100)}%` : '—'}</td><td class="${o.s > 0 ? 'up' : o.s < 0 ? 'dn' : ''}">${o.n ? pc(o.s / o.n) : '—'}</td></tr>`;
  return `<p class="note">${offOn(cfg) ? `⛔ ${cfg.twoTier === 'on' && cfg.yjAlways === 'on' ? '6,000원만 사는 약한 신호' : '안 사는 신호 (연습만)'}: ${YG2.off.map(k => TECH_BY[k]?.ko || k).join(' · ')}` : '⛔ 신호 끄기: 안 씀'}<br>🔄 감시 코인: ${rotOn(cfg) ? '최근 1시간 거래대금 위 40개' : '오늘 누적 거래대금 위 40개'}<br>⏸ 손절한 코인 30분 쉼: 유진의 모든 매수 길에 같이 (앱이 새로 켜져도 유지)<br>🌙 새벽 0~3시 새 매수: ${nightOn(cfg) ? '6,000원으로 작게 (안 막음)' : '평소 크기'}<br>🛟 BTC 급락 때 손절선 올리기: ${tightOn(cfg) ? '켬' : '끔'}<br>🚀 급등 추격 막기 (5분 +${SG.m5}% · 15분 +${SG.m15}%): ${cfg?.tkSurge === 'on' ? `켬 · 최근 24시간 ${sn}번 막음` : cfg?.tkSurge === 'shadow' ? `기록만 · 최근 24시간 ${sn}번` : '끔'}</p>`
    + `<table class="sb"><tr><th>살 때 1분 매수 체결</th><th>거래</th><th>승률</th><th>평균</th></tr>${row(`${YG2.pass}% 이상`, hi)}${row(`${YG2.pass}% 아래`, lo)}</table><p class="note">${cfg?.tkFlow55 === 'on' ? `지금은 ${YG2.pass}% 이상일 때만 사요. 아래 줄은 관문을 켜기 전 기록이에요.` : `체결 비율은 적기만 하고 매수를 막지 않아요. 양쪽 ${YG2.need}번씩 모이면 비교해요.`}</p>`;
}
