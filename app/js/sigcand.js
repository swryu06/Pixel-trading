// 🎯 v228.x 신호 후보 (⚙ sigCand 'live' 기본 · 'off' · 대표님 결정 5)
//  왜: 회의 후보 30분 −0.18% vs 안 고른 코인 −0.01% → 후보 고르기가 신호와 따로 놂
//  회의 후보(candidates 10) 중 최대 4자리를 10분 안 신호가 난 코인에게:
//   🎯 유진 신호 (검사 통과 · 실전 신호) · 🔥 집중 코인 (meet3 yjHotOf 와 같은 셈) · 🗜 스퀴즈 막 풀림 (5분봉 2개 안) · 🔥↘ 눌림 자리 (급등 뒤 첫 눌림 10분 안)
//   깊게 본 코인(scored)만 · 겹침 없음 · 기존 거르기 그대로: 공지·유의(훑기 전에 빠짐) · 얇은·신규 코인 · 호가 차이 0.5% 넘음 · 업비트 공지 · 🛡 보호 장치 · 보유 중
//   그런 코인이 있을 때만 채움 (없으면 예전 후보 그대로) · 들어갈 자리가 모자라면 끝의 보통 후보(부름·강함·시완 추천·고른 코인 아님)를 뺌
//   꼬리표 sgc (신호 종류) → 시완 채점 줄 w 'sn' (🎲 고른 이유별 성적이 따로 셈 · 'sg' 는 예전부터 💪 강한 코인이라 'sn')
//   AI 자리(seatq) 규칙은 그대로 · 후보로만 셈
//  ↩ 자동 쉼: 신호 후보 30분(비용 뺌) 최근 60줄(30↑) 평균 < 같은 기간 다른 회의 후보 평균 − 0.1%p → 3일 쉼 (예전 후보) → 다시 실전 (그 뒤 줄만 셈)
//  가벼운 모듈 · 새 요청·새 시계 없음 (엔진 v175Wide · v175Tick 자리에서 붙음) · engine.js·broker.js·notify.js·exitx.js·labhr.js 안 바꿈
import { load, save } from './store.js';
import { simcal, trades as jTrades } from './journal.js';
import { protectTrades, coinHits } from './risk.js';
import { yjHotOf } from './meet3.js';

export const SC = Object.freeze({ st: 'sigCandSt', max: 4, win: 10 * 60e3, sqBars: 1, spMax: 0.5, n: 60, minN: 30, gap: 0.1, offMs: 3 * 86400e3, tickMs: 10 * 60e3, rtDef: 0.2 });
export const SC_KO = Object.freeze({ sig: '🎯 유진 신호', hot: '🔥 집중', sq: '🗜 스퀴즈', pb: '🔥↘ 눌림' });
const fin = Number.isFinite;
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);
const sg = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : ''}${(+v).toFixed(2)}`);
const obj0 = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const mean = a => a.reduce((s, v) => s + v, 0) / a.length;

export const scMode = cfg => (cfg?.sigCand === 'off' ? 'off' : 'live');
export const scState = () => { try { return obj0(load(SC.st, null)); } catch { return {}; } };
const putSc = s => { try { save(SC.st, s); } catch { /* 기록만 */ } return s; };
const resting = (st, now) => !!st?.rest && now < +st.rest.until;
export const scPhase = (cfg, now = Date.now(), st = scState()) => (scMode(cfg) === 'off' ? 'off' : resting(st, now) ? 'rest' : 'live');
export const scLive = (cfg, now = Date.now()) => scPhase(cfg, now) === 'live';

// ── 고르기 (순수) ────────────────────────────────────────────────────
// 스캔이 본 스퀴즈: 막 풀림 · 5분봉 2개 안 (≈10분)
export const sqFresh = s => !!(s?.sim?.squeeze?.fired && fin(+s.sim.squeeze.agoBars) && +s.sim.squeeze.agoBars <= SC.sqBars);
// 예전 후보에서 뺄 수 있는 보통 후보 (부름·강함·시완 추천·고른 코인·넓게 바꿈·신호 후보는 안 뺌)
const plain = p => !p.focus && !p.sgInj && !p.sgc && !p.spx && !p.fav && !p.sim?.ri;
// picks: 지금 후보 · scored: 깊게 본 코인 · o: { kind(m) → 'sig'|'hot'|'pb'|'' , ok(m) → 보유·공지·보호 아님, spOk(m), max, cap }
//  → { picks, add: [{ p, k }], out: [빠진 후보] }
export function scPick(picks, scored, cfg = {}, o = {}) {
  const P = Array.isArray(picks) ? [...picks] : [], none = { picks: P, add: [], out: [] };
  if (scMode(cfg) === 'off' || !Array.isArray(scored) || !scored.length) return none;
  const max = Math.max(0, Math.min(SC.max, o.max ?? SC.max)), cap = Math.max(+cfg.candidates || 0, o.cap ?? 0, 1);
  const have = new Set(P.map(p => p.market)), kindOf = m => { try { return String(o.kind?.(m) || ''); } catch { return ''; } };
  const okOf = (m, s) => { try { return typeof o.ok === 'function' ? !!o.ok(m, s) : true; } catch { return false; } };
  const spOk = m => { try { return typeof o.spOk === 'function' ? !!o.spOk(m) : true; } catch { return false; } };
  const seen = new Set(), cand = [];
  for (const s of scored) {
    if (!s?.market || seen.has(s.market) || have.has(s.market)) continue; seen.add(s.market);
    if (s.thin || s.listing || !/^KRW-/.test(s.market)) continue;
    const k = kindOf(s.market) || (sqFresh(s) ? 'sq' : '');
    if (!k || !spOk(s.market) || !okOf(s.market, s)) continue;
    cand.push({ p: s, k });
  }
  const ord = { sig: 0, pb: 1, sq: 2, hot: 3 };
  cand.sort((a, b) => (ord[a.k] ?? 9) - (ord[b.k] ?? 9)); // 같은 종류는 스캔 순위 그대로
  const add = cand.slice(0, max);
  if (!add.length) return none;
  let free = Math.max(0, cap - P.length);
  const out = [];
  const keep = [];
  for (const x of add) {
    if (free > 0) { free--; keep.push(x); continue; }
    let i = -1; for (let j = P.length - 1; j >= 0; j--) if (plain(P[j])) { i = j; break; }
    if (i < 0) break;
    out.push(P.splice(i, 1)[0]); keep.push(x);
  }
  for (const x of keep) { x.p.sgc = x.k; P.push(x.p); }
  return { picks: P, add: keep, out };
}
export const scSay = r => (r?.add?.length ? `🎯 신호 후보 ${r.add.map(x => `${x.p.name || x.p.market}(${SC_KO[x.k] || x.k})`).join(', ')}를 회의 후보에 넣어요${r.out.length ? ` (빠진 보통 후보: ${r.out.map(p => p.name || p.market).join(', ')})` : ''} · 10분 안 신호 · AI 자리·기준은 그대로` : '');

// ── 엔진 쪽 신호 종류 (유진·🔥·눌림) · 거르기 (보유·업비트 공지·보호 장치) ────────
export function dipZone(eng, m, now = Date.now()) {
  try { const hs = eng?.huntS?.(); return (hs?.dw || []).some(w => w && w.m === m && (w.st === 'zone' || w.st === 'trig') && fin(+(w.zAt || w.at)) && now - +(w.zAt || w.at) <= SC.win && now >= +(w.zAt || w.at) - 60e3); } catch { return false; }
}
export function scKind(eng, m, now = Date.now()) {
  let k = ''; try { k = yjHotOf(eng, m, now); } catch { k = ''; }
  return k || (dipZone(eng, m, now) ? 'pb' : '');
}
// 🔧 검토: 🔁 30분 안 안 사기로 했고 가격 그대로인 코인도 뺌 (engine-rules recentlyNo 와 같은 셈 · 엔진이 스캔 뒤 빼는 코인이 보통 후보 자리를 뺏고 사라지지 않게)
const NO_MS = 30 * 60e3;
export function scNoAgain(rec, s, now = Date.now()) {
  const r = rec?.[s?.market], px = +s?.f?.price;
  if (!r || r.pass || now - r.at > NO_MS || !(r.px > 0) || !(px > 0)) return false;
  const k = s.su?.id ? `${s.su.id}@${s.su.bar ?? ''}` : null; if (k && k !== (r.su ?? null)) return false;
  return Math.abs(px / r.px - 1) * 100 < Math.max(0.5, (s.f?.atrPct || r.atr || 1) / 2);
}
export function scOk(eng, prot = null, now = Date.now()) {
  const held = new Set((eng?.st?.positions || []).map(p => p?.market)), ub = eng?.st?.upBlock || {};
  const rec = eng?.cfg?.noAgain !== false ? eng?.st?.recentNo || null : null;
  return (m, s = null) => !held.has(m) && !(ub[m] > now) && !(rec && s && (() => { try { return scNoAgain(rec, s, now); } catch { return false; } })()) && !(prot && prot(m));
}

// ── ↩ 자동 쉼 (순수: rows 를 받음) ─────────────────────────────────────
const netOf = r => (fin(r?.ret30) ? r.ret30 - (fin(r.rt) ? r.rt : SC.rtDef) : null);
const atOf = r => Date.parse(r?.at) || 0;
// → { n, m(신호 후보), o(다른 회의 후보), no }
export function scCmp(rows = simcal(), from = 0) {
  const R = (rows || []).filter(r => r && !r.expired && r.picked && r.w && atOf(r) >= from && netOf(r) != null);
  const sn = R.filter(r => r.w === 'sn').sort((a, b) => atOf(a) - atOf(b)).slice(-SC.n);
  if (!sn.length) return { n: 0, m: null, o: null, no: 0 };
  const t0 = atOf(sn[0]), oth = R.filter(r => r.w !== 'sn' && atOf(r) >= t0);
  return { n: sn.length, m: r3(mean(sn.map(netOf))), o: oth.length ? r3(mean(oth.map(netOf))) : null, no: oth.length };
}
export function scStep(cfg, { now = Date.now(), rows = null } = {}) {
  if (scMode(cfg) === 'off') return [];
  const st = { ...scState() }, says = [];
  if (st.rest && !(now < +st.rest.until)) { st.from = +st.rest.until; delete st.rest; putSc(st); says.push('🎯 신호 후보: 3일 쉼 끝 → 다시 실전 (그 뒤 줄만 셈)'); }
  if (!fin(st.from)) { st.from = now; putSc(st); return says; }
  if (st.rest) return says;
  const C = scCmp(rows || simcal(), +st.from || 0);
  if (C.n >= SC.minN && C.o != null && C.m < C.o - SC.gap) {
    st.rest = { until: now + SC.offMs, at: now, n: C.n, m: C.m, o: C.o }; putSc(st);
    says.push(`↩ 🎯 신호 후보: 최근 ${C.n}줄 30분 ${sg(C.m)}% < 다른 후보 ${sg(C.o)}% − ${SC.gap}%p → 3일 쉼 (예전 후보)`);
  }
  return says;
}
// 🎲 카드 한 줄 (candscene csSum 이 붙임): [단계 0 끔·1 쉼·2 실전, 줄 수, 신호 평균, 그 외 평균]
export function scBrief(cfg = {}, rows = null, now = Date.now()) {
  try { const st = scState(), ph = scPhase(cfg, now, st), C = scCmp(rows || simcal(), +st.from || 0); return [{ off: 0, rest: 1, live: 2 }[ph], C.n, C.m, C.o]; } catch { return null; }
}

// ── 엔진에 붙이기 (simpass installSp 자리) ──────────────────────────────
// 🛡 보호 장치에 걸린 코인 (엔진이 스캔 뒤 빼는 것과 같은 셈 · 꺼진 규칙은 안 막음)
export const scProt = eng => { if (eng?.cfg?.protect === false) return null; const done = protectTrades(jTrades(), eng?.cfg || {}), off = (() => { try { return eng?.protOff?.() || {}; } catch { return {}; } })(); return m => coinHits(done, m).some(h => !off[h.rule]); };
export function scInstall(Engine, { prot = scProt } = {}) {
  const P = Engine?.prototype; if (!P || P.scInst) return;
  P.scInst = 1;
  const wrap = (k, fn) => { const o = P[k]; if (typeof o !== 'function') return; P[k] = function (...a) { return fn.call(this, o, a); }; };
  // 스캔에 넘기는 1단계 자료에 신호 종류·거르기 (실전일 때만 · 그림자 스캔(ghost)은 market.js 가 안 씀)
  wrap('v175Wide', function (o, a) {
    const w = o.apply(this, a);
    try {
      const now = Date.now();
      if (w && typeof w === 'object' && scLive(this.cfg || {}, now)) {
        const eng = this;
        let pf; const pOk = m => { if (pf === undefined) { try { pf = prot ? prot(eng) : null; } catch { pf = null; } } return !!(pf && pf(m)); }; // 🛡 보호 장치 셈은 신호 코인이 처음 나올 때 한 번만 (그림자 스캔·신호 없는 스캔은 일지 안 읽음)
        w.sgc = { kind: m => scKind(eng, m, Date.now()), ok: scOk(eng, pOk, now) };
      }
    } catch { /* 예전 그대로 */ }
    return w;
  });
  wrap('v175Tick', function (o, a) {
    const r = o.apply(this, a);
    try { const now = Date.now(); if (now - (this.scAt || 0) >= SC.tickMs) { this.scAt = now; for (const t of scStep(this.cfg || {}, { now })) { try { this.ui?.say?.('SIM', t); } catch { /* 말만 */ } } } } catch { /* 기록만 */ }
    return r;
  });
}
