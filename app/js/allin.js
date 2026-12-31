// 🚀 거래량 늘리기 (대표님 "7,9 빼고 ㄱ" · 코드 · AI 0원) — 새 매수 길마다 ×0.5 · 하루 한도 · 일지 꼬리표(trade.ai) · 자동 되돌리기 · ⚙ 끄기
//  ① ⏳ 대기 작전: 잠깐 막힘(시간대 쉼·BTC 급락·시장 폭·한도 등)이면 접지 않고 둠 (⚙ waitKeep) · 새 매수 멈춤·브레이커 제한/정지·깨진 저장만 접음
//  ② ⏳ 막혀서 못 산 대기 가격: 다시 줄에 넣음 (3번까지 · 끝 시각은 그대로) · 채점은 막힌 시도를 뺌
//  ③ 🛡 서진(NEUT) 오류·시간 초과 → 짧게 한 번 더 (그래도 안 되면 기각)
//  ④ 😴 유진 쉼 → 🧪 맛보기 ×0.5 (데스크 3일 쉼: 코인마다 하루 2번 · 유형 쉼: 유형마다 하루 3번) · 맛보기 최근 10번 합계 < 0 → 그 길 맛보기 3일 끔
//  ⑤ 🎯 유진 기대 관문: 본전(0.6R)·30분 시간 청산을 넣은 기대 · 비용 ×1.5 → ×1.0 (나쁜 시간 ×2 그대로) · 관문 전 그림자(ev:0) · 실전 20번↑ t < −1.5 → ×1.5 로
//  ⑥ ⏳ 눌림 대기 그림자 (⚙ dipWait 'shadow'): 가격이 와도 주문 없이 기록만 → 가격 온 30묶음↑ · 비용 뺀 평균 > 0 · t > 0 이면 실전(×0.5 · 하루 3번) · 실전 15번↑ t < −1 → 그림자로
//  ⑧ 🌊 시장 폭 20~30% 막힘 → '샀다면' 유령(brd) → 30건↑ t > 0 이면 기준 20% (그 구간 매수 ×0.5 · 하루 10번) · 실전 15번↑ t < −1 → 30% 로
import { refOk } from './labrf.js'; // 🧮 v228.92 증명 심판
import { load, save } from './store.js';

export const AI = Object.freeze({
  key: 'allin', logKeep: 30,
  reblkMax: 3, rbMs: 5 * 60e3,
  probe: Object.freeze({ k: 0.5, deskDay: 2, laneDay: 3, last: 10, minN: 5, offDays: 3 }),
  ev: Object.freeze({ netK: 1.0, oldK: 1.5, openMax: 45, rowKeep: 600, minN: 20, revT: -1.5, minRows: 20, gapMs: 30 * 60e3 }),
  dip: Object.freeze({ minN: 30, demN: 15, demT: -1, day: 3, k: 0.5 }),
  brd: Object.freeze({ lo: 20, hi: 30, stopPct: 0.8, targetPct: 1.4, minN: 30, demN: 15, demT: -1, day: 10, k: 0.5, bandKeep: 200, buyKeep: 200, matchMs: 3 * 60e3 }),
});
const fin = Number.isFinite, r3 = x => +(+x).toFixed(3), r2 = x => +(+x).toFixed(2);
export const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
export function aiLoad() { try { const v = load(AI.key, null); return v && typeof v === 'object' ? v : {}; } catch { return {}; } }
export function aiSave(v) { try { if (Array.isArray(v.log)) v.log = v.log.slice(-AI.logKeep); save(AI.key, v); } catch { /* 기록만 */ } return v; }
// 자동 되돌리기 기록 (📋 장치 현황판 · 깔때기에서 보임)
export function aiNote(v, k, txt, now = Date.now()) { (v.log ||= []).push({ at: now, k, t: String(txt).slice(0, 160) }); }

// t (한쪽 표본): 평균 ÷ (표준편차/√n)
export function tstat(xs = []) {
  const n = xs.length; if (!n) return { n: 0, mean: null, t: null };
  const m = xs.reduce((s, x) => s + x, 0) / n, sd = n > 1 ? Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1)) : 0;
  const t = n < 2 ? 0 : sd > 1e-9 ? m / (sd / Math.sqrt(n)) : m > 1e-9 ? 99 : m < -1e-9 ? -99 : 0;
  return { n, mean: r3(m), t: r2(Math.max(-99, Math.min(99, t))) };
}
// 시각 묶음(30분 안 = 한 묶음 · 묶음 평균) → t
export function clusterStat(items = [], gap = AI.ev.gapMs) {
  const xs = items.filter(x => fin(x?.t) && fin(x?.net)).sort((a, b) => a.t - b.t), out = []; let c = null;
  for (const x of xs) { if (!c || x.t - c.t >= gap) { c = { t: x.t, s: 0, k: 0 }; out.push(c); } c.s += x.net; c.k++; }
  return { ...tstat(out.map(c => c.s / c.k)), rows: xs.length };
}
const openedMs = t => Date.parse(t?.opened || t?.at) || 0;
const pctOf = t => (fin(t?.pct) ? t.pct : null);

// ── ① 대기 작전을 접어야 하는 '진짜' 막힘 (새 매수 멈춤 · 브레이커 제한·정지 · 깨진 저장) ─────────────
export function waitHard({ kill = false, brake = '', bad = [] } = {}) {
  if (kill) return '⏸ 새 매수 멈춤';
  if (['constrained', 'stopped'].includes(brake)) return `서킷 브레이커 ${brake === 'stopped' ? '정지' : '제한'} 단계`;
  if (bad?.length) return '💾 저장된 기록이 깨짐';
  return '';
}

// ── ② 막혀서 못 산 대기: 다시 줄에 넣을지 (끝 시각 전 · 3번까지)
export function reblk(w, now = Date.now()) {
  if (!w) return false;
  if (now > (w.expiresAt || 0)) return false;
  if ((w.reblk || 0) >= AI.reblkMax) return false;
  w.reblk = (w.reblk || 0) + 1; w.rbAt = now; return true;
}

// ── ④ 🧪 쉼 맛보기 ───────────────────────────────────────────────────────
//  lane: 'desk'(유진 3일 쉼 · 코인마다) · 그 밖(유형 쉼 entryOff · 유형마다)
const pKey = (lane, m) => (lane === 'desk' ? `desk:${m}` : `lane:${lane}`);
export function probeOk(cfg = {}, lane, m = '', now = Date.now(), v = aiLoad()) {
  if (cfg.restProbe === false) return { ok: false, why: '⚙ 쉼 맛보기 끔' };
  if (cfg.mode === 'hand') return { ok: false, why: '직접 주문 모드' };
  const off = v.probe?.off?.[lane];
  if (off > now) return { ok: false, why: `🧪 맛보기 손해라 ${kstDay(off).slice(5)}까지 끔` };
  const d = v.probe?.day === kstDay(now) ? v.probe.n || {} : {}, cap = lane === 'desk' ? AI.probe.deskDay : AI.probe.laneDay, used = d[pKey(lane, m)] || 0;
  if (used >= cap) return { ok: false, why: `🧪 맛보기 오늘 ${cap}번 다 씀` };
  return { ok: true, k: AI.probe.k, used, cap };
}
export function probeUse(lane, m = '', now = Date.now(), by = 1) {
  const v = aiLoad(), day = kstDay(now);
  if (v.probe?.day !== day) v.probe = { ...(v.probe || {}), day, n: {} };
  const k = pKey(lane, m); v.probe.n[k] = Math.max(0, (v.probe.n[k] || 0) + by);
  aiSave(v); return v.probe.n[k];
}
// 맛보기 성적: 그 길 맛보기 거래(trade.ai.rp · ai.lane) 최근 10번 (5번↑) 합계 < 0 → 3일 끔 (끈 뒤 거래로만 다시 셈)
export function probeTick(trades = [], now = Date.now(), v = aiLoad()) {
  const by = {};
  for (const t of trades) if (t?.ai?.rp && t.ai.lane && fin(t.pct) && !t.gone) (by[t.ai.lane] ||= []).push(t);
  const says = []; let ch = false;
  for (const [lane, T0] of Object.entries(by)) {
    const since = v.probe?.offAt?.[lane] || 0, T = T0.filter(t => openedMs(t) > since).sort((a, b) => openedMs(a) - openedMs(b)).slice(-AI.probe.last);
    if (T.length < AI.probe.minN) continue;
    const sum = r2(T.reduce((s, t) => s + t.pct, 0));
    if (sum < 0) {
      v.probe ||= {}; (v.probe.off ||= {})[lane] = now + AI.probe.offDays * 86400e3; (v.probe.offAt ||= {})[lane] = now;
      const txt = `🧪 ${lane === 'desk' ? '유진 쉼' : lane} 맛보기 최근 ${T.length}번 합계 ${sum}% → 맛보기 ${AI.probe.offDays}일 끔 (자동 되돌리기)`;
      aiNote(v, 'probe', txt, now); says.push(txt); ch = true;
    }
  }
  if (ch) aiSave(v);
  return says;
}

// ── ⑤ 🎯 유진 기대 관문 ─────────────────────────────────────────────────
//  예전: 목표 못 가면 전부 손절(−s). 실제 매도: 0.6R 오르면 본전(+비용)으로 손절을 올림 · 30분 지나면 시장가로 팖
//  rows(그 코인 그림자 · 체결된 것)가 20줄↑ 이면 목표 아닌 줄의 실제 평균(비용 전)을 씀 · 아니면 랜덤 걸음 근사:
//   0.6R 를 손절보다 먼저 볼 확률 1/(1+0.6) → 목표 못 간 것 중 그 몫은 본전(≈0) · 나머지 중 30분 시간 청산 몫은 손절의 절반
export function expNetX(p, s, tg, rt, rows = [], beR = 0.6, timeShare = 0.2) {
  const R = (rows || []).filter(r => r && r.fill && fin(r.net) && r.why && r.why !== 'target');
  if (R.length >= AI.ev.minRows) {
    const lossG = Math.max(-s, R.reduce((a, r) => a + r.net + (fin(r.rt) ? r.rt : rt), 0) / R.length); // 비용 전 · 손절보다 나쁠 순 없음
    return r3(tg * p + lossG * (1 - p) - rt);
  }
  const arm = 1 / (1 + beR), saved = (1 - p) > 1e-9 ? Math.max(0, Math.min(1, (arm - p) / (1 - p))) : 0;
  const rest = 1 - saved, timeK = Math.min(1, timeShare);
  const lossG = -s * rest * (1 - timeK * 0.5);
  return r3(tg * p + lossG * (1 - p) - rt);
}
// 비용 배수: ⚙ deskEvLoose 끔 · 되돌림 → 1.5 · 아니면 1.0 · 실전(이 변경 뒤 데스크 거래) 20번↑ 묶음 t < −1.5 → 되돌림 (말 한 번)
export function deskNetK(cfg = {}, trades = [], now = Date.now(), v = aiLoad()) {
  if (cfg.deskEvLoose === false) return { k: AI.ev.oldK, why: '⚙ 끔' };
  if (v.ev?.rev) return { k: AI.ev.oldK, why: v.ev.rev.why || '되돌림' };
  let ch = false;
  if (!v.ev?.at) { v.ev = { ...(v.ev || {}), at: now }; ch = true; }
  const T = trades.filter(t => t?.via === 'desk' && !t.hot && !t.gone && fin(t.pct) && openedMs(t) >= v.ev.at);
  const st = clusterStat(T.map(t => ({ t: openedMs(t), net: t.pct })));
  if (T.length >= AI.ev.minN && fin(st.t) && st.t < AI.ev.revT) {
    const why = `실전 ${T.length}번 (${st.n}묶음) 평균 ${st.mean}% · t ${st.t} < ${AI.ev.revT}`;
    v.ev.rev = { at: now, why }; aiNote(v, 'ev', `🎯 유진 기대 관문 비용 ×${AI.ev.netK} → ×${AI.ev.oldK} 되돌림 (${why})`, now); aiSave(v);
    return { k: AI.ev.oldK, why, say: `🎯 유진 기대 관문: ${why} → 비용 ×${AI.ev.oldK} 로 되돌립니다 (자동 되돌리기)` };
  }
  if (ch) aiSave(v);
  return { k: AI.ev.netK, why: `실전 ${T.length}/${AI.ev.minN}번${fin(st.t) && T.length ? ` · t ${st.t}` : ''}`, n: T.length, t: st.t };
}

// ── ⑥ ⏳ 눌림 대기 그림자 → 실전 ──────────────────────────────────────────
//  ⚙ dipWait: true → 실전(대표님이 켬) · 'shadow' → 그림자 · false/없음 → ⚙ dipShadow 끔이 아니면 그림자 · 그림자가 증명되면 자동 실전(×0.5)
//  🟢 v228.x 대표님 "그냥 사라고": ⚙ dipGo 켬(기본) → 회의·승우 눌림 대기도 실전 (평소 계획 크기 · ×0.5 승격 길·하루 3번 한도 안 씀 · 평소보다 안 키움)
//     ⚙ 눌림 대기 '끔'(dipWait false + dipShadow false)을 고른 것은 그대로 끔 · ⚙ dipGo 끄면 예전 그대로 (그림자 → 증명 → ×0.5)
export function dipMode(cfg = {}, v = aiLoad()) {
  if (cfg.dipWait === true) return 'live';
  if (cfg.dipGo !== false && !(cfg.dipWait === false && cfg.dipShadow === false)) return 'live';
  const sh = cfg.dipWait === 'shadow' || cfg.dipShadow !== false;
  if (!sh) return 'off';
  return v.dip?.live ? 'auto' : 'shadow';
}
// rows: waitLog (sh:1 · 채점된 full) · rows.rt 그 코인 실제 왕복 · trades: 실전 눌림(ai.dw)
export function dipTick(cfg = {}, rows = [], trades = [], now = Date.now(), v = aiLoad(), cl = null) {
  const md = dipMode(cfg, v);
  if (md === 'off' || md === 'live') return { md };
  if (md === 'shadow') {
    // 🔧 v228.31 검사: 가격이 실제로 온 그림자(out 'fill' · fp)만 · full 은 이미 그 코인 왕복 비용을 뺀 값이라 평균 > 0 (예전: 안 온 줄 0 까지 섞고 비용을 한 번 더 빼서 거의 못 넘음)
    const since = v.dip?.was || 0, R = rows.filter(e => e?.sh && e.kind === 'wait' && e.out === 'fill' && +e.fp > 0 && fin(e.full) && e.at > since);
    const ms = cl ? cl(R, e => e.full) : R.map(e => e.full), st = tstat(ms), cost = R.length ? r3(R.reduce((s, e) => s + (fin(e.rt) ? e.rt : 0), 0) / R.length) : null;
    const ok = st.n >= AI.dip.minN && st.t > 0 && st.mean > 0;
    if (!ok) return { md, n: st.n, mean: st.mean, t: st.t, cost };
    if (!refOk('dipWait', { t: st.t, df: st.n - 1, n: st.n, rows: R.map(e => ({ m: e.m || e.market, at: e.at, v: e.full })) }, { ko: '⏳ 눌림 대기', now })) return { md, n: st.n, mean: st.mean, t: st.t, cost, ref: 1 }; // 🧮 v228.92 심판 보류 → 그림자 그대로
    v.dip = { live: now, why: `그림자 ${st.n}묶음 평균 ${st.mean}% (비용 ${cost}% 뺀 뒤) · t ${st.t}` }; aiNote(v, 'dip', `⏳ 눌림 대기 그림자 증명 → 실전 ×${AI.dip.k} (${v.dip.why})`, now); aiSave(v);
    return { md: 'auto', n: st.n, mean: st.mean, t: st.t, cost, say: `⏳ 눌림 대기 그림자 ${v.dip.why} → 실전으로 올립니다 (×${AI.dip.k} · 하루 ${AI.dip.day}번 · 실전 ${AI.dip.demN}번↑ t < ${AI.dip.demT} 면 다시 그림자)` };
  }
  const T = trades.filter(t => t?.ai?.dw && fin(t.pct) && !t.gone && openedMs(t) >= (v.dip?.live || 0)), st = tstat(T.map(pctOf));
  if (T.length >= AI.dip.demN && st.t < AI.dip.demT) {
    const why = `실전 ${T.length}번 평균 ${st.mean}% · t ${st.t} < ${AI.dip.demT}`;
    v.dip = { live: 0, was: now, why }; aiNote(v, 'dip', `⏳ 눌림 대기 실전 → 그림자로 되돌림 (${why})`, now); aiSave(v);
    return { md: 'shadow', n: T.length, t: st.t, say: `⏳ 눌림 대기: ${why} → 다시 그림자로 (자동 되돌리기)` };
  }
  return { md, n: T.length, mean: st.mean, t: st.t };
}
export function dayCapOk(v, k, cap, now = Date.now()) { const d = v.days?.[k]; return !(d && d.day === kstDay(now) && d.n >= cap); }
export function dayCapUse(k, now = Date.now()) {
  const v = aiLoad(), day = kstDay(now), d = (v.days ||= {})[k];
  v.days[k] = d && d.day === day ? { day, n: d.n + 1 } : { day, n: 1 }; aiSave(v); return v.days[k].n;
}
export const dayCapN = (v, k, now = Date.now()) => (v.days?.[k]?.day === kstDay(now) ? v.days[k].n : 0);

// ── ⑧ 🌊 시장 폭 20~30% ─────────────────────────────────────────────────
export function brdMin(cfg = {}, v = aiLoad()) { return cfg.brdBand !== false && v.brd?.on ? AI.brd.lo : AI.brd.hi; }
export const inBand = (pct, cfg = {}, v = aiLoad()) => fin(pct) && pct >= AI.brd.lo && pct < AI.brd.hi && brdMin(cfg, v) === AI.brd.lo;
// 막힌 순간 유령(kind brd · 채점된 pct) · 실전(trade.ai.brd)
export function brdTick(cfg = {}, ghosts = [], trades = [], now = Date.now(), v = aiLoad()) {
  if (cfg.brdBand === false) return { on: false };
  if (!v.brd?.on) {
    const since = v.brd?.was || 0, G = ghosts.filter(g => g?.kind === 'brd' && fin(g.pct) && g.at > since);
    const st = clusterStat(G.map(g => ({ t: g.at, net: g.pct })));
    if (!(st.n >= AI.brd.minN && st.t > 0)) return { on: false, n: st.n, rows: G.length, mean: st.mean, t: st.t };
    v.brd = { ...(v.brd || {}), on: now, why: `막힌 순간 유령 ${G.length}건 (${st.n}묶음) 평균 ${st.mean}% · t ${st.t}` };
    aiNote(v, 'brd', `🌊 시장 폭 기준 ${AI.brd.hi}% → ${AI.brd.lo}% (${v.brd.why})`, now); aiSave(v);
    return { on: true, n: st.n, mean: st.mean, t: st.t, say: `🌊 시장 폭 20~30%에서 막혔던 순간 ${v.brd.why} → 기준을 ${AI.brd.lo}%로 낮춥니다 (그 구간 매수 ×${AI.brd.k} · 하루 ${AI.brd.day}번)` };
  }
  const T = trades.filter(t => t?.ai?.brd && fin(t.pct) && !t.gone && openedMs(t) >= v.brd.on), st = tstat(T.map(pctOf));
  if (T.length >= AI.brd.demN && st.t < AI.brd.demT) {
    const why = `20~30% 구간 실전 ${T.length}번 평균 ${st.mean}% · t ${st.t} < ${AI.brd.demT}`;
    v.brd = { ...v.brd, on: 0, was: now, why }; aiNote(v, 'brd', `🌊 시장 폭 기준 ${AI.brd.lo}% → ${AI.brd.hi}% 되돌림 (${why})`, now); aiSave(v);
    return { on: false, n: T.length, t: st.t, say: `🌊 ${why} → 기준을 ${AI.brd.hi}%로 되돌립니다 (자동 되돌리기)` };
  }
  return { on: true, n: T.length, mean: st.mean, t: st.t };
}
// 구간 매수 기록 (보유를 닫을 때 trade.ai.brd 꼬리표 · 같은 코인 3분 안)
export function brdBuy(m, now = Date.now()) {
  const v = aiLoad(), b = (v.brd ||= {});
  b.buys = [...(b.buys || []), { at: now, m }].slice(-AI.brd.buyKeep);
  const day = kstDay(now); b.day = b.day === day ? b.day : day; b.n = (b.dayN === day ? b.n || 0 : 0) + 1; b.dayN = day;
  aiSave(v); return b.n;
}
export const brdDayN = (v = aiLoad(), now = Date.now()) => (v.brd?.dayN === kstDay(now) ? v.brd.n || 0 : 0);
export function brdOf(pos, v = aiLoad()) {
  const t0 = +pos?.openedAt || 0; if (!t0 || !pos?.market) return false;
  return (v.brd?.buys || []).some(b => b.m === pos.market && Math.abs(b.at - t0) <= AI.brd.matchMs);
}

// ── 📋 장치 현황판 · 깔때기 한 줄 (읽기만)
export function allinRows(cfg = {}, now = Date.now(), v = aiLoad()) {
  const pOff = Object.entries(v.probe?.off || {}).filter(([, u]) => u > now).map(([k]) => k);
  const dm = dipMode(cfg, v);
  return [
    { key: 'waitKeep', ko: '⏳ 잠깐 막힘엔 대기 유지', on: cfg.waitKeep !== false, txt: cfg.waitKeep !== false ? '켜짐 (멈춤·브레이커·깨진 저장만 접음)' : '⚙ 끔' },
    { key: 'neutRetry', ko: '🛡 서진 한 번 더', on: true, txt: '오류·시간 초과면 짧게 한 번 더 (잘림·또 실패면 기각)' },
    { key: 'restProbe', ko: '🧪 쉼 맛보기 ×0.5', on: cfg.restProbe !== false, txt: cfg.restProbe === false ? '⚙ 끔' : `데스크 코인 하루 ${AI.probe.deskDay} · 유형 하루 ${AI.probe.laneDay}${pOff.length ? ` · 자동 끔: ${pOff.join('·')}` : ''}` },
    { key: 'deskEv', ko: '🎯 유진 기대 관문 비용 ×1.0', on: cfg.deskEvLoose !== false && !v.ev?.rev, txt: cfg.deskEvLoose === false ? '⚙ 끔 (×1.5)' : v.ev?.rev ? `되돌림 ×1.5 (${v.ev.rev.why})` : '본전·30분 청산 반영 · 실전 20번↑ t < −1.5 면 ×1.5' },
    { key: 'dipShadow', ko: '⏳ 눌림 대기 그림자', on: dm === 'auto' || dm === 'live', txt: dm === 'off' ? '⚙ 끔' : dm === 'live' ? '⚙ 실전' : dm === 'auto' ? `자동 실전 ×0.5 (${v.dip?.why || ''})` : `그림자 (가격 온 30묶음↑ · 비용 뺀 평균 > 0 · t > 0 이면 실전)${v.dip?.was ? ` · 되돌린 이유: ${v.dip.why}` : ''}` },
    { key: 'brdBand', ko: '🌊 시장 폭 20~30% 유령', on: cfg.brdBand !== false && !!v.brd?.on, txt: cfg.brdBand === false ? '⚙ 끔' : v.brd?.on ? `기준 20% (${v.brd.why})` : `기준 30% · 유령 30건↑ t > 0 이면 20%${v.brd?.was ? ` · 되돌린 이유: ${v.brd.why}` : ''}` },
  ];
}
export const allinLog = (v = aiLoad()) => (v.log || []).slice(-10).reverse();
// 📋 장치 현황판 · 📉 깔때기 카드 (보기만)
const escD = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
export function allinHtml(cfg = {}, now = Date.now(), esc = escD) {
  const v = aiLoad(), rows = allinRows(cfg, now, v), lg = allinLog(v);
  const day = kstDay(now), pn = v.probe?.day === day ? Object.entries(v.probe.n || {}).map(([k, n]) => `${k.replace(/^lane:|^desk:KRW-/, '')} ${n}`).join(' · ') : '';
  return `<div class="card-sub"><b>🚀 거래량 늘리기 (×0.5 · 하루 한도 · 자동 되돌리기)</b><ul>${rows.map(r => `<li>${r.on ? '🟢' : '⚪'} ${esc(r.ko)} — ${esc(r.txt)}</li>`).join('')}</ul>`
    + `<p class="note">오늘 🧪 맛보기 ${esc(pn || '0')} · ⏳ 눌림 실전 ${dayCapN(v, 'dip', now)}/${AI.dip.day} · 🌊 20~30% 구간 매수 ${brdDayN(v, now)}/${AI.brd.day}</p>`
    + (lg.length ? `<p class="note">자동 바뀜: ${lg.map(x => `${esc(new Date(x.at + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' '))} ${esc(x.t)}`).join(' · ')}</p>` : '') + '</div>';
}
