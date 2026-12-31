// ✖ v175 잘 맞는 조합 ×1.5 (코드 · AI 0원 · ⚙ combo15 자동/그림자/끔 · 엄격한 증명)
//  조합 = 시장 분위기(위험 선호 · 중립 · 위험 회피) × 점수대(v169: 통과 기준~+1.5 · ⭐ +1.5↑)
//  증거 = 📏 하루 요약(scoreDaily · 닫힌 날만 · 같은 코인 60분 안은 한 번 · 비용 뺀 '규칙대로 팔았으면')
//  켜기 (더 엄격): 날짜 15일↑ · 묶음 30개↑ · 날짜 평균 > 0 · 날짜 t ≥ 기준(barCrit 유의수준 ÷ 조합 3개) · 앞뒤 절반 모두 + · 2번 연속
//  끄기 (빨리): 켠 뒤 새 날짜 4일↑에서 평균 + 아님 2번 연속 · 또는 ×1.5 로 산 거래가 2번 연속 손실 → 바로 ×1 (그날부터 다시 셈)
//  실전: 그 조합 후보를 살 때 크기 ×1.5 · 하루 최대 3번 · 한 번 손실 한도 · 한 종목 한도 · 현금(sizePlan)은 절대 안 넘음
//   (크기 배수가 이미 1 이상이면 더 안 키움 · 줄어 있던 크기만 최대 ×1.5 → 최종 배수 ≤ 1)
//  그림자: ×1.5 가 실제로 붙었을 거래(cbe)만 '×1.5 였다면' 더 벌었을/잃었을 몫(손익 × 0.5)을 카드에 셈
//  🔧 v178: ⭐ 점수대 조합은 뺌 (⭐ 후보는 크기가 이미 평소라 ×1.5 가 붙을 일이 없음 → 조합 3개 · 유의수준 ÷ 3)
//   🛑 브레이크가 그 분위기 기준을 올렸거나 ⭐ 가산점이 꺼져 있으면 ×1 (손해로 증명된 점수대 · 꺼진 ⭐ 를 조합이 되돌리지 않게)
//   최소 크기 바닥·계획 크기 때문에 ×1.5 를 붙여도 금액이 같으면 ×1 (하루 3번·연속 손실에 안 셈) · 맛보기 크기 정리(orphan)·수동 정리(gone) 거래는 안 셈
import { refOk, refDay } from './labrf.js'; // 🧮 v228.92 증명 심판 (보류면 꺼진 그대로 · 다음 날 다시)
import { load, save } from './store.js';
import { dailyLoad, poolOf, RBANDS, REGS, REG_KO, barCrit, kstDay, dayAdd, BAR } from './scorebar.js';
import { halves } from './proof175.js';
import { tCrit } from './numbers.js';
import { riskCrit } from './famcrit.js'; // 📋 v176 더 사게 하는 장치끼리 나눈 기준 (켠 뒤엔 자기 끄기 규칙 closeDays)

const fin = Number.isFinite;
const rnd = (v, d) => (+(+v).toFixed(d)) || 0;
export const CB = { x: 1.5, minDays: 15, minN: 30, looks: 2, closeDays: 4, closeWin: 20, perDay: 3, lossRun: 2, bands: ['pass'] };
export const CB_KEY = 'combo175';
export const CB_MODES = ['auto', 'shadow', 'off'];
export const cbMode = cfg => (CB_MODES.includes(cfg?.combo15) ? cfg.combo15 : 'auto');
export const COMBOS = REGS.flatMap(g => CB.bands.map(b => `${g}:${b}`));
export const BAND_KO = { pass: '통과 (기준~+1.5)', star: '⭐ (기준 +1.5↑)' };
export const comboKo = k => { const [g, b] = String(k).split(':'); return `${REG_KO[g] || g} · ${BAND_KO[b] || b}`; };
const cellsOf = b => RBANDS.find(x => x.id === b)?.cells || [];
// 후보 → 조합 (합계 − 기본 기준)
export function comboOf(regime, total, needBase) {
  if (!REGS.includes(regime) || !fin(total) || !fin(needBase)) return null;
  const rel = total - needBase;
  return rel >= 0 && rel < 1.5 ? `${regime}:pass` : null; // 🔧 v178: ⭐(+1.5↑)는 조합 아님
}
// 조합 3개(분위기 3 × 통과 점수대)를 같이 보므로 기준을 3으로 나눈 유의수준으로 (우연히 하나라도 켜지는 일을 줄임 · 기본 기준보다 늘 같거나 엄격)
export const comboCrit = B => riskCrit(B, Math.max(barCrit(B), (B >= 2 ? tCrit(BAR.p / COMBOS.length, B - 1) : null) ?? 99), COMBOS.length); // 📋 v176 전체 기준 (조합 3개로 나눈 몫)
// 증명 (순수): recs 하루 요약 · from 이 날 뒤만 · win 최근 날짜 수
export function comboTest(recs, key, from = null, win = 0) {
  const [g, b] = key.split(':'), P = poolOf(recs, g, cellsOf(b), from, win), crit = rnd(comboCrit(P.B), 2);
  const [h1, h2] = halves(P); // 앞뒤 절반 모두 + (한쪽 날짜에 몰린 우연 거름)
  const ok = P.B >= CB.minDays && P.n >= CB.minN && P.mean > 0 && P.t != null && P.t >= crit && h1 > 0 && h2 > 0;
  const bad = P.B >= CB.closeDays && !(P.mean > 0);
  return { ok, bad, chk: { n: P.n, B: P.B, m: P.mean, t: P.t, crit, h1, h2 } };
}
export const cbState = () => { try { const s = load(CB_KEY, null); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
// ×1.5 로 산 거래 (켠 뒤) 마지막 lossRun 개가 다 손실이면 true
const realX = t => t?.cbx && !t.orphan && !t.gone; // 🔧 v178: 정리용(orphan)·수동 정리(gone) 거래는 ×1.5 거래로 안 셈
export function lossRun(trades, key, since = 0) {
  const xs = (trades || []).filter(t => t?.cb === key && realX(t) && fin(t.pct) && Date.parse(t.at) >= since);
  return xs.length >= CB.lossRun && xs.slice(-CB.lossRun).every(t => t.pct < 0);
}
// 10분마다 (새로 닫힌 날이 있을 때 증명 검사 · 거래 손실은 늘 확인) → 바뀐 것
export function comboTick(cfg, trades = [], now = Date.now(), recs = dailyLoad()) {
  const mode = cbMode(cfg); if (mode === 'off') return { changes: [], st: cbState() };
  const st = cbState(), ld = recs.at(-1)?.d, changes = [];
  st.c ||= {};
  const fresh = ld && (!st.seen || ld > st.seen);
  if (fresh) st.seen = ld;
  for (const k of COMBOS) {
    const s = { on: false, up: 0, dn: 0, from: null, at: 0, ...(st.c[k] || {}) };
    if (s.on && lossRun(trades, k, s.at)) { Object.assign(s, { on: false, up: 0, dn: 0, from: dayAdd(kstDay(now), -1), at: now }); changes.push({ key: k, kind: 'close', why: 'loss' }); st.c[k] = s; continue; }
    if (fresh) {
      const T = s.on ? comboTest(recs, k, s.from, CB.closeWin) : comboTest(recs, k, s.from);
      s.chk = { day: kstDay(now), ok: T.ok, bad: T.bad, ...T.chk };
      if (!s.on) { s.dn = 0; s.up = T.ok ? s.up + 1 : 0; if (s.up >= CB.looks && refOk(`combo:${k}`, refDay(T.chk), { ko: `×1.5 조합 ${k}`, now })) { Object.assign(s, { on: true, up: 0, from: ld, at: now }); changes.push({ key: k, kind: 'open', ...T.chk }); } }
      else { s.up = 0; s.dn = T.bad ? s.dn + 1 : 0; if (s.dn >= CB.looks) { Object.assign(s, { on: false, dn: 0, from: ld, at: now }); changes.push({ key: k, kind: 'close', why: 'proof', ...T.chk }); } }
    }
    st.c[k] = s;
  }
  if (changes.length) st.hist = [...changes.map(c => ({ at: now, day: kstDay(now), mode, ...c })), ...(st.hist || [])].slice(0, 30);
  save(CB_KEY, st);
  return { changes: changes.map(c => ({ ...c, mode })), st };
}
// 오늘 ×1.5 로 산 수 (거래 일지 + 보유 중)
export const todayX = (trades, positions, now = Date.now()) => {
  const d = kstDay(now), t = x => kstDay(Date.parse(x?.opened || x?.at) || x?.openedAt || 0);
  return (trades || []).filter(x => realX(x) && t(x) === d).length + (positions || []).filter(x => realX(x) && kstDay(x.openedAt || 0) === d).length;
};
// 매수 직전 (엔진): 이 후보 크기 배수 → { key, x(실제 곱할 값), ex(켜져 있고 ⚙ 자동이면 곱했을 값 · 그림자 셈용), shadow, why } | null
//  brake: 🛑 브레이크가 이 분위기 기준을 올림 · starOff: ⭐ 가산점이 꺼짐 (둘 다 → ×1)
//  baseG: 점수대 크기(⭐ 미만 ×0.5)로 줄인 몫만 (엔진 scoreCut) → ×x ≤ 1/baseG (점수대 몫만 되돌림 · 한도 위로는 안 키움)
//  risk: 다른 위험 줄이기(⚠ 산 직후 손절 · 🤝 일치도 · 위험 크기 · 승우·태오 크기 등)가 걸림 → ×1 (따로 증명된 줄이기를 되돌리지 않음)
export function comboX(cfg, { regime, total, needBase, baseG = 1, probe = false, held = false, risk = false, nToday = 0, brake = false, starOff = false } = {}, st = cbState()) {
  const mode = cbMode(cfg); if (mode === 'off') return null;
  const key = comboOf(regime, total, needBase); if (!key) return null;
  const on = st?.c?.[key]?.on === true, ko = comboKo(key);
  // 켜져 있고 ⚙ 자동이었다면 붙었을 배수 (아래 막는 조건이 하나라도 있으면 1)
  const x = Math.floor(Math.max(1, Math.min(CB.x, 1 / Math.max(baseG, 1e-6))) * 1000) / 1000; // 내림 (반올림으로 한도 위로 안 가게)
  const stop = brake ? `🛑 브레이크가 ${REG_KO[regime] || regime} 기준을 올려서` : starOff ? '⭐ 가산점이 꺼져 있어서' : probe || held ? `${probe ? '맛보기' : '추가 매수'}라` : risk ? '다른 위험 줄이기가 걸려' : !(x > 1) ? '크기가 이미 한도라' : '';
  const ex = stop ? 1 : x;
  if (!on) return { key, x: 1, ex, shadow: false };
  if (mode !== 'auto') return { key, x: 1, ex, shadow: true, why: `✖ ${ko} 조합 ×${CB.x} (⚙ 그림자: 실제론 ×1)` };
  if (stop) return { key, x: 1, ex, shadow: true, why: `✖ ${ko} 조합이지만 ${stop} ×1` };
  if (nToday >= CB.perDay) return { key, x: 1, ex: 1, shadow: true, why: `✖ ${ko} 조합이지만 오늘 ×${CB.x} ${CB.perDay}번을 다 써서 ×1` };
  return { key, x, ex, shadow: false, why: `✖ 잘 맞는 조합 ${ko} ×${x} (증명됨 · 한도 안)` };
}
// 🔧 v178 매수 크기를 정한 뒤 (순수): 실제로 금액이 커졌나 → { cbx(실제 배수) } | { same: true }(바닥·계획 크기·현금 때문에 ×1) | { cbe(켜졌다면 붙었을 실제 배수) } | {}
//  krw: 정한 금액 · krwAt(k): 지금 배수에 k 를 더 곱해 다시 정한 금액 (sizePlan · 바닥·현금·한도 그대로)
export function comboFit(cx, krw, krwAt) {
  const r3 = r => Math.floor(r * 1000) / 1000;
  if (!cx?.key || !(krw > 0)) return {};
  if (cx.x > 1) { const k1 = krwAt(1 / cx.x), r = k1 > 0 ? krw / k1 : 0; return r > 1 + 1e-6 ? { cbx: Math.min(cx.x, r3(r)) } : { same: true }; }
  if (cx.ex > 1) { const kx = krwAt(cx.ex), r = kx / krw; return r > 1 + 1e-6 ? { cbe: Math.min(cx.ex, r3(r)) } : {}; }
  return {};
}
// 카드: 조합마다 '×1.5 였다면' 몫 (실제 ×1.5 로 산 거래 cbx = 실제로 더 번 몫 · ×1.5 가 붙었을 거래 cbe = 손익 × (cbe − 1))
//  🔧 v178: 맛보기·추가 매수·위험 줄이기·하루 한도·최소 크기 때문에 어차피 ×1 이었을 거래(cb 만)는 안 셈 · 정리용·수동 정리 거래도 안 셈
export function comboPnl(trades) {
  const out = {};
  for (const t of trades || []) {
    if (!t?.cb || !fin(t.pnl) || t.orphan || t.gone || !(+t.cbx > 1 || +t.cbe > 1)) continue;
    const o = (out[t.cb] ||= { n: 0, x: 0, extra: 0 }); o.n++; if (+t.cbx > 1) o.x++;
    o.extra += +t.cbx > 1 ? t.pnl * (1 - 1 / +t.cbx) : t.pnl * (+t.cbe - 1);
  }
  for (const o of Object.values(out)) o.extra = Math.round(o.extra);
  return out;
}
export const cbText = c => (c.kind === 'open' ? `✖ 잘 맞는 조합 켬: ${comboKo(c.key)} (${c.B}일 · ${c.n}묶음 · 날짜 평균 +${c.m}% · t ${c.t} ≥ ${c.crit}) → 그 조합 후보는 크기 ×${CB.x} (하루 ${CB.perDay}번 · 한도 안)`
  : `✖ 조합 ${comboKo(c.key)} ×${CB.x} 끔: ${c.why === 'loss' ? `×${CB.x} 거래가 ${CB.lossRun}번 연속 손실` : '켠 뒤 새 날짜 평균이 + 아님'} → ×1 로`);
