// ⚖ v228.x 직원 무게 바닥 · 🗣 승우 관망 때 사는 쪽 의견 한 번 더 (대표님 결정 · 코드 + Haiku 한 번)
//  왜 (📉 점수 진단 최근 3일): 배운 직원 무게가 크게 줄어(영민 ×1.42→×0.41 · 헌재 ×0.97→×0.38 · 민재 ×1.38→×0.84 · 하준 ×0.50→×0.42)
//   점수판 합계가 작아짐 → 기준(평균 1.79)을 넘는 후보 16% · 승우 관망 99%
//  ⚖ 무게 바닥 (⚙ wFloor 'live' 기본 · wFloorX 0.7): 점수판 합계에 곱하는 직원 무게만 쓸 때 ×0.7 아래면 ×0.7 로 (저장된 학습 값은 그대로)
//   · 0 (🎓 발언권 정지)은 그대로 0 · ⚖️ 무게 합계 유지(wgtkeep)가 켜져 있으면 그 맞춘 무게 위에서 (보통 ×0.8↑ 라 그대로)
//   · 그림자 셈: 회의마다 바닥 있는 합계와 없는 합계를 둘 다 내서 '바닥 덕분에 기준을 넘은 후보'(wfP) · '바닥 때문에 못 넘은 후보'(wfF) 를 셈
//     (끔·쉬는 중이면 '바닥이 있었다면 넘었을 후보'(wfS) 로 기록만)
//   · 산 거래 꼬리표 pos.ai.wf = 1 (바닥 덕분에 넘은 후보를 산 것만) · 최근 10건(5건↑) 합 < 0 → 3일 쉼 (예전 무게 그대로) → 다시 실전 (그 뒤 거래만 셈)
//  🗣 사는 쪽 의견 (⚙ devil 'live' 기본): 승우가 관망(HOLD)일 때 한 번만
//   조건: (a) 점수판 합계 ≥ 기준 − 1.0 (b) 데이터로 확인된 HARD 위험 없음 (공지·BTC 급락·호가 얇음·하락 추세 · 고점 추격·저항은 타이밍이라 됨)
//         (c) 쉬는 중 아님 (d) 한 회의 1번 · 하루 30번 · AI 하루 예산 안
//   → Haiku 가 같은 자료의 숫자만으로 '가장 강한 매수 근거' (자료에 없는 숫자가 든 줄은 코드가 버림) → 승우에게 그 글을 붙여 한 번 더 (같은 모델·깊이)
//   → 승우가 사면 크기 ×0.5 (작게 사기면 ×0.3 · 위로 안 감 · 키우는 배수와 안 겹침 · 다른 줄이기와는 작은 쪽 하나) · 꼬리표 pos.ai.dv = 1
//   · 최근 10건(5건↑) 합 < 0 → 3일 쉼 · 비용은 💸 승우 줄 '🗣 사는 쪽' (장부 ACE_DV)
//  가벼운 모듈 · 엔진에는 simpass installSp 자리에서 붙음 · engine.js·broker.js·notify.js·exitx.js·labhr.js 안 바꿈 · 서버 → 폰 숫자만
import { load, save } from './store.js';
import { isScalp } from './sim.js';

export const WF = Object.freeze({ st: 'wfSt', x: 0.7, lo: 0.3, hi: 1, n: 10, minN: 5, offMs: 3 * 86400e3, days: 8, mkMax: 40, tickMs: 10 * 60e3 });
export const DV = Object.freeze({ st: 'dvaSt', k: 0.5, kS: 0.3, near: 1.0, perDay: 30, n: 10, minN: 5, offMs: 3 * 86400e3, days: 8, maxTokens: 2000, timeoutMs: 30e3, lines: 5, lineMax: 160, starM: 1.5, scoreCut: 0.5 });
export const DV_HARD = Object.freeze(['notice', 'btc_drop', 'thin_book', 'downtrend']); // chasing_top · resistance 는 타이밍이라 됨
export const DV_BILL = 'ACE_DV';
const fin = Number.isFinite;
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const sg = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : ''}${(+v).toFixed(2)}`);
const won = v => Math.round(+v || 0).toLocaleString();
export const kd = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const tOpen = t => Date.parse(t?.opened || '') || +t?.openedAt || Date.parse(t?.at || '') || 0;
const jTrades = () => { try { const t = load('journal', []); return Array.isArray(t) ? t : []; } catch { return []; } };
const obj0 = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

// ── ⚙ 모드 · 상태 ─────────────────────────────────────────────────────
export const wfMode = cfg => (cfg?.wFloor === 'off' ? 'off' : 'live');
export const wfX = cfg => { const v = +cfg?.wFloorX; return fin(v) && v > 0 ? Math.max(WF.lo, Math.min(WF.hi, v)) : WF.x; };
export const dvMode = cfg => (cfg?.devil === 'off' ? 'off' : 'live');
export const wfState = () => { try { return obj0(load(WF.st, null)); } catch { return {}; } };
export const dvState = () => { try { return obj0(load(DV.st, null)); } catch { return {}; } };
const putWf = s => { try { save(WF.st, s); } catch { /* 기록만 */ } return s; };
const putDv = s => { try { save(DV.st, s); } catch { /* 기록만 */ } return s; };
const resting = (st, now) => !!st?.rest && now < +st.rest.until;
export const wfPhase = (cfg, now = Date.now(), st = wfState()) => (wfMode(cfg) === 'off' ? 'off' : resting(st, now) ? 'rest' : 'live');
export const dvPhase = (cfg, now = Date.now(), st = dvState()) => (dvMode(cfg) === 'off' ? 'off' : resting(st, now) ? 'rest' : 'live');
export const wfLive = (cfg, now = Date.now()) => wfPhase(cfg, now) === 'live';
export const dvLive = (cfg, now = Date.now()) => dvPhase(cfg, now) === 'live';

// ── ⚖ 바닥 (순수) ─────────────────────────────────────────────────────
// 쓸 때만: 0 < w < x → x (0 = 발언권 정지 그대로 · 숫자 아님 그대로)
export const wfClamp = (w, x = WF.x) => (fin(+w) && w !== null && w !== '' && +w > 0 && +w < x ? x : w);
// 점수판 줄에 바닥 몫 표시 · 기준과 비교 (needB: 줄 → 그 줄의 기준) · live: 지금 합계에 바닥이 들어가 있나
//  줄 칸: wfD (바닥 있는 합계 − 없는 합계 · 직원 칸만) · wfP 바닥 덕분에 넘음 · wfF 바닥 때문에 못 넘음 · wfS 끔/쉼이라 기록만 (바닥이면 넘었을 것)
export function wfMark(board, needB, live) {
  const out = { up: [], dn: [], sh: [] };
  for (const b of Array.isArray(board) ? board : []) {
    delete b.wfP; delete b.wfF; delete b.wfS;
    if (!b || b.ai0 || !fin(+b.wfD) || !fin(+b.total)) continue;
    const nd = +needB(b); if (!fin(nd)) continue;
    const on = +b.total, off = live ? +(on - b.wfD).toFixed(2) : +(on + b.wfD).toFixed(2); // live: on = 바닥 · off = 없는 · 아니면 반대
    const withF = live ? on : off, noF = live ? off : on;
    if (withF >= nd && noF < nd) { if (live) { b.wfP = 1; out.up.push(b.market); } else { b.wfS = 1; out.sh.push(b.market); } }
    else if (live && withF < nd && noF >= nd) { b.wfF = 1; out.dn.push(b.market); }
  }
  return out;
}
// 하루 칸에 셈 (코인은 하루 한 번 · 8일)
export function wfNote(m, now = Date.now()) {
  if (!m || !(m.up.length || m.dn.length || m.sh.length)) return false;
  const st = wfState(), d = kd(now), D = st.d = obj0(st.d), x = D[d] = obj0(D[d]);
  for (const k of ['up', 'dn', 'sh']) { const a = Array.isArray(x[k]) ? x[k] : []; for (const mk of m[k]) if (typeof mk === 'string' && !a.includes(mk) && a.length < WF.mkMax) a.push(mk); x[k] = a; }
  const keep = Object.keys(D).sort().slice(-WF.days); st.d = Object.fromEntries(keep.map(k => [k, D[k]]));
  putWf(st); return true;
}

// ── ↩ 자동 쉼 (순수 · 둘 다 같은 규칙) ─────────────────────────────────
const tagTr = (trades, tag, mode) => (trades || []).filter(t => t && !t.gone && t.ai?.[tag] && (!mode || (t.mode || 'dry') === mode) && fin(+t.pct));
export function restGuard(st, trades, { tag, n, minN, offMs, ko, now = Date.now(), mode = null }) {
  const says = [];
  if (st.rest && !(now < +st.rest.until)) { st.from = +st.rest.until; delete st.rest; says.push(`${ko}: 3일 쉼 끝 → 다시 실전 (그 뒤 거래만 셈)`); }
  if (!st.rest) {
    const last = tagTr(trades, tag, mode).filter(t => tOpen(t) >= (+st.from || 0)).sort((a, b) => tOpen(a) - tOpen(b)).slice(-n), s = last.reduce((a, t) => a + +t.pct, 0);
    if (last.length >= minN && s < 0) { st.rest = { until: now + offMs, at: now, n: last.length, s: r2(s) }; says.push(`↩ ${ko}: 최근 ${last.length}건 합 ${sg(s)}% < 0 → 3일 쉼`); }
  }
  return says;
}
export const WF_KO = '⚖ 무게 바닥', DV_KO = '🗣 사는 쪽 의견';
export function wfStep(cfg, { now = Date.now(), trades = jTrades() } = {}) {
  const mode = cfg?.mode || 'dry', says = [];
  if (wfMode(cfg) !== 'off') { const st = wfState(), s = restGuard(st, trades, { tag: 'wf', n: WF.n, minN: WF.minN, offMs: WF.offMs, ko: WF_KO, now, mode }); if (s.length) { putWf(st); says.push(...s.map(t => (t.startsWith('↩') ? `${t} (예전 무게 그대로)` : t))); } }
  if (dvMode(cfg) !== 'off') { const st = dvState(), s = restGuard(st, trades, { tag: 'dv', n: DV.n, minN: DV.minN, offMs: DV.offMs, ko: DV_KO, now, mode }); if (s.length) { putDv(st); says.push(...s.map(t => (t.startsWith('↩') ? `${t} (승우 관망 그대로)` : t))); } }
  return says;
}

// ── 🗣 사는 쪽 의견 (순수 부분) ─────────────────────────────────────────
// 부를 수 있나 → '' 이면 됨 · o: { cfg, total, need, codes[], mno, now, budget(bool) }
export function dvWhyNot(o = {}, st = dvState()) {
  const cfg = o.cfg || {}, now = o.now ?? Date.now();
  const ph = dvPhase(cfg, now, st); if (ph === 'off') return '끔'; if (ph === 'rest') return '3일 쉼';
  if (cfg.mode === 'hand') return '직접 주문';
  if (!fin(+o.total) || !fin(+o.need)) return '점수 없음';
  if (+o.total < +o.need - DV.near - 1e-9) return `점수 ${o.total} < 기준 ${o.need} − ${DV.near}`;
  const hard = [...new Set((o.codes || []).filter(c => DV_HARD.includes(c)))]; if (hard.length) return `위험 ${hard.join('·')}`;
  if (fin(+o.mno) && +st.mno === +o.mno) return '이 회의 이미 함';
  const d = kd(now), n = +st.d?.[d]?.n || 0; if (n >= DV.perDay) return `오늘 ${DV.perDay}번 다 씀`;
  if (o.budget) return 'AI 하루 예산 다 씀';
  return '';
}
// 부른 것 셈 (한 회의 · 하루)
export function dvTake(mno, now = Date.now()) {
  const st = dvState(), d = kd(now), D = st.d = obj0(st.d), x = D[d] = obj0(D[d]);
  x.n = (+x.n || 0) + 1; if (fin(+mno)) st.mno = +mno;
  st.d = Object.fromEntries(Object.keys(D).sort().slice(-DV.days).map(k => [k, D[k]]));
  putDv(st); return x.n;
}
export function dvMarkBuy(now = Date.now()) { const st = dvState(), d = kd(now), D = st.d = obj0(st.d), x = D[d] = obj0(D[d]); x.b = (+x.b || 0) + 1; putDv(st); }
// 새 지시문 (Haiku · 늘 같은 글 → 캐시)
export const DV_SYS = '당신은 코인 단타 회의의 \'사는 쪽 의견\' 담당입니다. 최종 결정자 승우가 방금 관망(HOLD)을 골랐습니다. 아래 자료만 보고 이 코인을 지금 사야 하는 가장 강한 근거를 씁니다. 규칙: (1) 숫자는 자료에 그대로 있는 것만 씁니다. 새 숫자를 만들거나 계산·추정하지 않습니다. (2) 근거마다 자료의 이름과 숫자를 같이 적습니다. (3) 위험을 숨기거나 거짓으로 줄이지 않습니다. 사는 쪽 근거가 약하면 weak 를 true 로 둡니다. (4) points 는 3~5줄, 한 줄에 근거 하나, 짧은 한국어.';
export const DV_SCHEMA = Object.freeze({ type: 'object', properties: { points: { type: 'array', items: { type: 'string' } }, weak: { type: 'boolean' } }, required: ['points', 'weak'], additionalProperties: false });
export const dvUser = data => `자료 (승우가 본 것과 같음):\n${String(data || '')}\n\n이 코인을 지금 사야 하는 가장 강한 근거를 자료의 숫자로만 쓰세요.`;
// 숫자 근거 확인: 줄 안의 숫자가 모두 자료에 있어야 남김 (자료에 없는 숫자 = 지어낸 숫자 → 그 줄 버림 · 숫자 없는 줄도 버림)
const numsOf = s => (String(s).match(/[-+]?\d[\d,]*(?:\.\d+)?/g) || []).map(x => x.replace(/,/g, '').replace(/^\+/, ''));
export function dvGround(points, data) {
  const D = String(data || ''), have = new Set(numsOf(D).flatMap(x => [x, x.replace(/^-/, ''), String(+x)]));
  const out = [];
  for (const p of Array.isArray(points) ? points : []) {
    if (typeof p !== 'string') continue;
    const t = p.replace(/\s+/g, ' ').trim().slice(0, DV.lineMax); if (!t) continue;
    const ns = numsOf(t);
    if (!ns.length) continue;
    if (ns.every(x => have.has(x) || have.has(x.replace(/^-/, '')) || have.has(String(+x)))) out.push(t);
    if (out.length >= DV.lines) break;
  }
  return out;
}
// 승우에게 붙이는 글 (새 글 · user 끝에만 → 원래 지시문·캐시 그대로)
export const dvAsk = lines => `\n\n🗣 사는 쪽 의견 (반대 의견 담당 · 위 자료의 숫자만 씀 · 참고만):\n${lines.map(l => `- ${l}`).join('\n')}\n\n이 의견까지 듣고 마지막으로 한 번 정하세요: 매수 · 작게 사기 · 관망. 데이터로 확인된 위험이 남아 있으면 관망 그대로도 됩니다. 사면 코드가 크기를 절반 이하로 줄입니다 (기준·검사·손절은 그대로).`;
export const dvSay = (nm, out) => `🗣 ${nm}: 승우 관망 → 사는 쪽 근거 듣고 다시 → ${out}`;
// 승우 관망 뒤 (agents judge · aceMore 뒤 · barHold 앞): 사면 { j, av2, k, say } · 아니면 null (a 는 안 고침 · 고치기는 부르는 쪽)
//  o: { cfg, a, nm, total, need, codes, mno, now, budget, data, haiku(req) → {json,usd?}, ask(req) → {json}, aReq, pct, parse(j), reapply(j), ground(j), say(t) }
export async function dvRun(o = {}) {
  const cfg = o.cfg || {}, now = o.now ?? Date.now(), nm = o.nm || '', say = t => { try { o.say?.(t); } catch { /* 말만 */ } };
  if (!o.a || o.a.decision !== 'HOLD' || typeof o.haiku !== 'function' || typeof o.ask !== 'function' || !o.aReq) return null;
  const why = dvWhyNot({ cfg, total: o.total, need: o.need, codes: o.codes, mno: o.mno, now, budget: !!o.budget });
  if (why) return null;
  dvTake(o.mno, now);
  let pts = [];
  try { const r = await o.haiku({ system: DV_SYS, user: dvUser(o.data), schema: DV_SCHEMA }); const j = r?.json; if (j && !j.weak) pts = dvGround(j.points, o.data); } catch { pts = []; }
  if (!pts.length) { say(dvSay(nm, '자료 숫자로 된 사는 근거가 없어 관망 그대로')); return null; }
  let j = null;
  try { const r = await o.ask({ ...o.aReq, user: `${o.aReq.user}${dvAsk(pts)}` }); j = r?.json && typeof r.json === 'object' ? { ...r.json } : null; } catch { j = null; }
  if (!j) { say(dvSay(nm, '답을 못 받아 관망 그대로')); return null; }
  if (typeof o.pct === 'function') j.confidence = o.pct(j.confidence);
  try { o.parse?.(j); } catch { /* 그대로 */ }
  const asked = j.verdict ? j.verdict !== 'reject' : j.decision === 'BUY';
  let av2 = null; try { av2 = o.reapply ? o.reapply(j) : null; } catch { av2 = null; }
  const hard2 = (Array.isArray(j.risk_codes) ? j.risk_codes : []).filter(c => DV_HARD.includes(c)); // 🔧 검사: 다시 답한 승우가 HARD 위험을 적었으면 안 삼
  if (!asked || j.decision !== 'BUY' || j.forced || av2?.unread || hard2.length) { say(dvSay(nm, hard2.length ? `위험 ${[...new Set(hard2)].join('·')} → 관망 그대로` : '관망 그대로')); return null; }
  try { const gA = o.ground?.(j); if (gA?.a) Object.assign(j, gA.a); } catch { /* 확신 그대로 */ }
  const k = j.amS ? Math.min(DV.k, DV.kS) : DV.k;
  return { j, av2, k, pts, say: dvSay(nm, `${j.amS ? '작게 사기' : '매수'} ×${k} (확신 ${Math.round(+j.confidence || 0)}% · 기준·검사 그대로)`) };
}
// 회의 결과에 꼬리표 (agents 마지막 return 자리): 산다는 결론일 때만
export function wfRes(R, o = {}) {
  if (!R || R.decision !== 'BUY' || o.bh) return R;
  const ai = {};
  if (o.top?.wfP) ai.wf = 1;
  if (o.a?.dv) ai.dv = 1;
  if (!Object.keys(ai).length) return R;
  return { ...R, ...(ai.dv ? { dv: 1, dvK: +o.a.dvK > 0 ? Math.min(DV.k, +o.a.dvK) : DV.k } : {}), ai: { ...(R.ai || {}), ...ai } };
}

// ── 엔진에 붙이기 (simpass installSp 자리) ──────────────────────────────
// 크기 (순수): 다른 줄이기와 '작은 쪽 하나' → 이 s2 배수를 고름 (승우·위원회 크기 g · 안쪽 s2 배수 xi · ⭐ 미만 ×0.5 예상 sc)
export function dvMult(k, { g = 1, xi = 1, sc = 1 } = {}) {
  const G = fin(+g) && g > 0 && g < 1 ? +g : 1, X = fin(+xi) && xi > 0 && xi < 1 ? +xi : 1, S = fin(+sc) && sc > 0 && sc < 1 ? +sc : 1;
  const other = G * X * S, want = Math.min(k, other);
  return +(want / (G * S)).toFixed(4);
}
// 주문 직전: 키운 배수(🤝 조합·🗳 표·크기 배수) 빼기 (평소 크기 × k 위로 안 감)
export function dvCap(pd, cfg = {}) {
  if (!pd || !pd.ai?.dv || pd.dvDone) return null;
  pd.dvDone = 1;
  const u0 = (+pd.cbx > 1 ? +pd.cbx : 1) * (+pd.vs?.r > 1 ? +pd.vs.r : 1) * (+pd.sizeK > 1 ? +pd.sizeK : 1) * (+pd.ai?.dwk > 1 ? +pd.ai.dwk : 1);
  if (!(u0 > 1 + 1e-9)) return null;
  const rt = ((+cfg.feePct || 0) + (+cfg.slippagePct || 0)) * 2;
  if (pd.dca && +pd.dca.S > 0) {
    const S = +pd.dca.S, S1 = Math.floor(S / u0), f = S1 / S;
    pd.dca = { ...pd.dca, S: S1, k1: Math.floor(+pd.dca.k1 * f), k2: Math.floor(+pd.dca.k2 * f) }; pd.krw = Math.floor(+pd.krw * f);
    pd.maxLossKRW = Math.min(+pd.maxLossKRW || Infinity, Math.round(S1 * ((+pd.stopPct || 0) + rt) / 100));
    return { krw: S1, tot: S };
  }
  const tot = (+pd.krw || 0) + (+pd.split?.rest || 0); if (!(tot > 0)) return null;
  const krw = Math.floor(tot / u0);
  if (pd.split?.rest > 0) { const first = Math.floor(pd.krw * krw / tot); pd.split.rest = Math.floor(krw - first); pd.krw = first; } else pd.krw = krw;
  pd.maxLossKRW = Math.min(+pd.maxLossKRW || Infinity, Math.round(krw * ((+pd.stopPct || 0) + rt) / 100));
  return { krw, tot };
}
export function wfInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.wfInst) return;
  P.wfInst = 1;
  const wrap = (k, fn) => { const o = P[k]; if (typeof o !== 'function') return; P[k] = function (...a) { return fn.call(this, o, a); }; };
  wrap('s2SizeX', function (o, a) {
    const x = o.apply(this, a), res = a[0];
    if (!res?.dv) return x;
    try {
      const k = +res.dvK > 0 ? Math.min(DV.k, +res.dvK) : DV.k, cfg = this.cfg || {};
      const sb = res.board?.find?.(b => b?.market === res.market), need = fin(+res.need) ? +res.need : null;
      const sc = isScalp(cfg) && cfg.scoreSize !== false && !res.probe && !res.sizeX && sb && fin(+sb.total) && need != null && (+sb.total < need + DV.starM || (typeof this.starOn === 'function' && !this.starOn())) ? DV.scoreCut : 1; // ⭐ 미만 ×0.5 가 뒤에서 걸릴 것 (그와 작은 쪽 하나)
      const m = dvMult(k, { g: res.guard?.size_multiplier, xi: x?.m, sc });
      if (!(m > 0 && m < 1)) return x;
      return { m, why: [x?.m > 0 && x.m < 1 ? x.why : '', `🗣 사는 쪽 의견 듣고 산 것 ×${k} (다른 줄이기와 작은 쪽)`].filter(Boolean).join(' · ') };
    } catch { return x; }
  });
  wrap('propose', async function (o, a) {
    const res = a[0];
    if (res?.dv && !dvLive(this.cfg)) { try { this.ui?.say?.('GUARD', `🗣 ${res.name || res.market}: 사는 쪽 의견 매수가 ${dvMode(this.cfg) === 'off' ? '꺼져' : '3일 쉼이라'} 안 삽니다`); } catch { /* 말만 */ } return 'conf'; }
    const out = await o.apply(this, a);
    try { if (res?.dv && (out === 'buy' || out === 'probe')) dvMarkBuy(); } catch { /* 셈만 */ }
    return out;
  });
  // 🔧 검사: 사는 쪽 의견 매수가 회의 중 올라 ⏱ 대기 작전으로 바뀌면 작전엔 ×0.5·꼬리표가 안 따라감 → 대기로 안 바꿈 (👔 am · 📝 ad 와 같은 방식)
  wrap('lateCheck', function (o, a) {
    const res = a[0];
    if (res?.dv) { const a2 = [...a]; a2[1] = a2[1] ?? Date.now(); a2[2] = { ...(a2[2] || {}), noWait: true }; return o.apply(this, a2); }
    return o.apply(this, a);
  });
  wrap('approveNow', async function (o, a) {
    try { const pd = this.st?.pending; if (pd?.ai?.dv && !pd.dvDone) { const r = dvCap(pd, this.cfg); if (r) this.log?.(`🗣 ${pd.name || pd.market}: 사는 쪽 의견 매수는 키운 배수 없이 → ${won(r.tot)}원 → ${won(r.krw)}원`, 'ACE'); } } catch { /* 크기 그대로 */ }
    return o.apply(this, a);
  });
  wrap('v175Tick', function (o, a) {
    const r = o.apply(this, a);
    try { const now = Date.now(); if (now - (this.wfAt || 0) >= WF.tickMs) { this.wfAt = now; for (const t of wfStep(this.cfg || {}, { now })) { try { this.ui?.say?.('ACE', t); } catch { /* 말만 */ } } } } catch { /* 기록만 */ }
    return r;
  });
}

// ── 요약 (서버 → 폰 · 숫자만 · 작게) · 카드 줄 ─────────────────────────
const PH = { off: 0, rest: 1, live: 2 };
export function wfSum(cfg = {}, now = Date.now(), o = {}) {
  const T = Array.isArray(o.trades) ? o.trades : jTrades(), d = kd(now), mode = cfg.mode || 'dry';
  const ws = o.wf || wfState(), ds = o.dv || dvState(), W = obj0(ws.d?.[d]), V = obj0(ds.d?.[d]);
  const L = (st, tag, n) => { const xs = tagTr(T, tag, mode).filter(t => tOpen(t) >= (+st.from || 0)).sort((a, b) => tOpen(a) - tOpen(b)).slice(-n).map(t => +t.pct); return [xs.length, xs.length ? r2(xs.reduce((a, b) => a + b, 0)) : null]; };
  const len = v => (Array.isArray(v) ? v.length : 0);
  return {
    f: [PH[wfPhase(cfg, now, ws)], wfX(cfg), len(W.up), len(W.dn), len(W.sh), ...L(ws, 'wf', WF.n)],
    v: [PH[dvPhase(cfg, now, ds)], +V.n || 0, +V.b || 0, ...L(ds, 'dv', DV.n)],
  };
}
export function wfIn(x) {
  if (!x || typeof x !== 'object') return null;
  const c = v => Math.max(0, Math.round(fin(+v) ? +v : 0)), nn = v => (v == null || !fin(+v) ? null : +v);
  const f = Array.isArray(x.f) ? x.f : [], v = Array.isArray(x.v) ? x.v : [];
  return { f: [c(f[0]) % 3, fin(+f[1]) ? Math.max(WF.lo, Math.min(WF.hi, +f[1])) : WF.x, c(f[2]), c(f[3]), c(f[4]), c(f[5]), nn(f[6])], v: [c(v[0]) % 3, c(v[1]), c(v[2]), c(v[3]), nn(v[4])] };
}
const PH_KO = ['꺼짐', '3일 쉼', '실전'];
export function wfLines(x) {
  if (!x) return [];
  const [fp, fx, up, dn, sh, fn, fs] = x.f || [], [vp, vn, vb, dn2, ds] = x.v || [];
  return [
    `⚖ 무게 바닥 ×${fx} (${PH_KO[fp ?? 2]}): 덕분에 기준 넘은 후보 오늘 ${up || 0}${dn ? ` · 바닥 때문에 못 넘음 ${dn}` : ''}${fp !== 2 && sh ? ` · 바닥이면 넘었을 후보 ${sh} (기록만)` : ''} · 산 거래 최근 ${fn || 0}건${fin(fs) ? ` 합 ${sg(fs)}%` : ''}`,
    `🗣 사는 쪽 의견 (${PH_KO[vp ?? 2]}): 오늘 ${vn || 0}/${DV.perDay}번 · 매수로 바뀜 ${vb || 0} · 산 거래 최근 ${dn2 || 0}건${fin(ds) ? ` 합 ${sg(ds)}%` : ''}`,
  ];
}
export const WF_RULE = `⚖ 점수판 합계에 쓰는 직원 무게가 ×${WF.x} 아래면 ×${WF.x} 로 씁니다 (저장된 학습은 그대로). 🗣 승우가 관망이고 점수가 기준 − ${DV.near} 이상 · 공지·BTC 급락·호가 얇음·하락 추세가 없으면 Haiku 가 자료 숫자로만 사는 근거를 쓰고 승우가 한 번 더 정합니다 (사면 ×${DV.k} · 한 회의 1번 · 하루 ${DV.perDay}번). 둘 다 산 거래 최근 ${WF.n}건(${WF.minN}건↑) 합 < 0 이면 3일 쉽니다.`;
export function wfCard(x) {
  if (!x) return '';
  return wfLines(x).map(l => `<p class="note">${esc(l)}</p>`).join('') + `<p class="note muted">${esc(WF_RULE)}</p>`;
}
// 📉 점수 진단 한 줄: 무게 바닥 ×0.7 (원래 ×0.41)
export function wfDiagLine(wr = {}, cfg = {}, nameOf = k => k) {
  const x = wfX(cfg), on = wfMode(cfg) !== 'off';
  const lows = Object.entries(obj0(wr)).filter(([, v]) => fin(+v) && +v > 0 && +v < x).sort((a, b) => a[1] - b[1]);
  if (!lows.length) return `⚖ 무게 바닥 ×${x}${on ? '' : ' (꺼짐)'}: 바닥 아래 직원 없음`;
  return `⚖ ${lows.slice(0, 4).map(([k, v]) => `${nameOf(k)} 무게 바닥 ×${x} (원래 ×${(+v).toFixed(2)})`).join(' · ')}${on ? '' : ' · 꺼짐 (원래 무게로 셈)'}`;
}
