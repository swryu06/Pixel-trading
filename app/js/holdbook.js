// 🔭 v228.89 관망 성적표 (코드 · AI 0원 · 기록만 · 매매·관문·기준은 안 바꿈)
//  왜: 대표님 — 📉 점수 진단에서 승우 관망 92% · '바로 위 저항' 48% → 68%. 관망이 정말 돈을 지켰는지 숫자로 보자
//  기록 (회의 끝날 때 · 엔진 v175Res 고리): AI 직원이 본 회의 후보 줄 중 사지 않은 것 (승우 관망 · 도현 관망 · 리스크 팀 반대 · 다인 감사 ·
//   점수 기준 아래 · 회의 못 감 · 매수 판정인데 매수 직전 관문에서 막힘). AI 밖 줄(ai0)은 안 셈 (회의 후보가 아님)
//   코인 · 시각 · 기준 가격(매수가 썼을 값 = 현재가 + 호가 차이 절반 ≈ 매도 1호가) · 시완 손절·목표 · 이유 꼬리표 (여러 개)
//   이유 꼬리표: 승우 위험 코드 → 없으면 도현 → 리스크 팀 반대 코드 (📉 점수 진단과 같은 RISK_KO) + below_bar · gate · insp · more · nocode
//   같은 코인 60분 안 다시 본 회의는 한 줄만 (🔧 v228.92 채점 60분 창이 겹치지 않게) (재회의·다시 훑기로 건수가 부풀지 않게) · 🔧 더 센 줄(AI 판정 > 회의 못 감·기준 아래 · 매수 > 관망)이 오면 바꿈 · 매수 줄은 안 버림 (lv 만 합침)
//  채점 (🔧 10분마다 엔진 v175Tick · 65분 뒤 · 16시간 안 · 한 번에 코인 24개): 🔧 진입 = 회의 끝 뒤 첫 5분봉 시가 + 호가 차이 절반 (회의 동안 오른 값을 안 놓침) · 그 뒤 5분봉으로 🔮 이때 샀다면(xr)과 같은 매도 규칙(analog exitWhy:
//   손절·목표·20분 점검·본전·추적) → 30분 · 60분 (봉 수 말고 시각으로 자름) 수익 − 왕복 비용 (⚙ 수수료 + 미끄러짐 × 2) · 60분 안 최고 상승 (비용 전)
//   그때 실제로 샀으면 (회의 뒤 30분 안 매수 · 보유) 관망 줄에서 빼고 b · 실제 거래 % x 를 남김 (🧱 되돌림용)
//  보관: 7일 · 🔧 하루 120줄 (넘치면 못 채점·회의 못 감 줄부터 버림) + 그림자 s 300줄 · 실전 영향 lv 120줄 30일은 따로 (줄 약 120바이트 → 약 150KB) · 새로고침해도 남음 · 서버가 계산해 폰엔 요약만 (stSlice hb · 1.5KB 안)
//  카드: 전체 n · 관망이 맞음 % (60분 순수익 ≤ 0) · 놓친 돈 평균 (+ 인 줄 평균) · 이유별 n · 맞음% · 평균 · t · 산 거래 평균과 비교
import { load, save } from './store.js';
import { exitWhy } from './analog.js';
import { RISK_KO } from './scorediag.js';
import { RS, rsJudge, rsLive, rsMode, rsPhase, rsState, rsProof, rsRevert, rsStep, rtOf, codeWall, tOf, kstDay, rsMemoReset } from './rsoft.js';
import { rlMode, rlLiveSet, rlHits, rlQ, rlStep, rlMark, rlSum, rlState } from './risklearn.js'; // 🛡 v228.99 리스크팀 규칙 공부 (줄에 코드 규칙 rh·rn·q·rl · 채점 뒤 한 걸음)

export const HB = Object.freeze({ key: 'holdBook', days: 7, dayCap: 120, sCap: 300, lvCap: 120, lvDays: 30, dedupMin: 60, gradeMin: 65, maxAgeH: 16, perRun: 24, tickMs: 10 * 60e3, minBars: 6, boughtMin: 30, minN: 10, t: 1.5, maxTags: 6, slimRows: 10, slimMax: 1500, memoMs: 15e3 });
export const HB_KO = Object.freeze({ ...RISK_KO, below_bar: '점수 기준 아래', gate: '매수 직전 관문', insp: '다인 감사', more: '회의 못 감', nocode: '이유 없음' });
const fin = Number.isFinite;
const DAY = 86400e3;
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null);
const r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const sg = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : ''}${(+v).toFixed(2)}%`);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');
const TAG_RE = /^[a-z_]{2,16}$/;

export const hbRows = () => { try { const s = load(HB.key, null); return Array.isArray(s?.rows) ? s.rows.filter(r => r && typeof r === 'object' && typeof r.m === 'string' && fin(r.at)) : []; } catch { return []; } };
// 🛡 v228.99 리스크팀 규칙 공부: 규칙 하나뿐인 관망 줄 q 는 그림자처럼 따로 (sCap · 30일) · 약해진 규칙으로 산 줄 rl 은 lv 와 같이 (⚙ 끔이면 이 칸이 없어 예전 그대로)
// 🔧 7일 · 하루 dayCap 줄 (넘치면 못 채점 → 회의 못 감·기준 아래 → 오래된 것부터 버림) · 그림자 s · 실전 영향 lv 줄은 따로 (증명·되돌림이 일반 줄에 밀려 사라지지 않게)
const dropW = r => (r.gx ? 0 : r.k === 'more' || r.k === 'bar' ? 1 : 2);
export function hbPrune(rows, now = Date.now()) {
  const L = r => r.lv || r.rl;
  const ok = rows.filter(r => r.at <= now + 60e3 && now - r.at <= (L(r) || r.q ? HB.lvDays : HB.days) * DAY).sort((a, b) => a.at - b.at);
  const lv = ok.filter(L).slice(-HB.lvCap), sh = ok.filter(r => r.s && !L(r)).slice(-HB.sCap), qq = ok.filter(r => r.q && !r.s && !L(r)).slice(-HB.sCap);
  const byD = {};
  for (const r of ok) if (!L(r) && !r.s && !r.q) (byD[kstDay(r.at)] ||= []).push(r);
  const gen = Object.values(byD).flatMap(a => (a.length <= HB.dayCap ? a : [...a].sort((x, y) => dropW(y) - dropW(x) || y.at - x.at).slice(0, HB.dayCap)));
  return [...lv, ...sh, ...qq, ...gen].sort((a, b) => a.at - b.at);
}
const hbSave = (rows, now) => { save(HB.key, { v: 1, rows: hbPrune(rows, now) }); slim = null; };

// ── 기록 (순수 부분) ─────────────────────────────────────────────────
const codesOf = a => (Array.isArray(a) ? a.filter(c => typeof c === 'string' && TAG_RE.test(c)) : []);
// 회의 결과 한 후보 → { k(종류), c(이유 꼬리표) }
export function hbWhy(r, b, need) {
  if (!r) return fin(b?.total) && fin(need) && b.total < need ? { k: 'bar', c: ['below_bar'] } : { k: 'more', c: ['more'] };
  if (r.decision === 'BUY') return { k: 'buy', c: [] };
  const rs = String(r.reason || 'hold');
  let c = [];
  if (r.ace && codesOf(r.ace.risk_codes).length) c = codesOf(r.ace.risk_codes);
  else if (r.zen && codesOf(r.zen.risk_codes).length) c = codesOf(r.zen.risk_codes);
  else if (rs === 'risk') { const t = r.guard?.team || {}; c = [...new Set(['AGGR', 'NEUT', 'CONS'].flatMap(k => (t[k]?.approve === false ? codesOf(t[k].risk_codes) : [])))]; }
  if ((r.ace?.rsc || r.zen?.rsc) && !c.includes('resistance')) c = ['resistance', ...c]; // 🧱 실전이 저항을 뺐는데도 관망 (다른 위험 · 거절권 못 씀)
  const rlc = [...codesOf(r.ace?.rlc), ...codesOf(r.zen?.rlc)].filter(x => !c.includes(x)); if (rlc.length) c = [...new Set(rlc), ...c]; // 🛡 v228.99 실전이 약한 규칙을 뺐는데도 관망
  if (rs === 'weak' || r.bh || r.ace?.bar) c = [...c, 'below_bar']; // 🔧 승우 매수 의견이 🎚 기준 아래라 관망 (barHold) → '이유 없음' 이 아니라 기준 아래
  if (['insp', 'orc', 'zocap'].includes(rs)) c = [...c, 'insp'];
  if (!c.length) c = ['nocode'];
  return { k: rs.slice(0, 8), c: [...new Set(c)].slice(0, HB.maxTags) };
}
// 매수가 썼을 기준 가격: 현재가 + 호가 차이 절반 (≈ 매도 1호가) · 🔧 회의 앞 값이라 채점은 회의 끝 뒤 첫 봉 시가 + hs 를 씀 (px 는 봉이 없을 때만)
const halfSp = pick => { const sp = +pick?.book?.spreadPct; return fin(sp) && sp > 0 ? sp / 2 : 0; };
export const refPx = (pick, b) => { const p = +(pick?.ticker?.price ?? b?.price); return p > 0 ? +(p * (1 + halfSp(pick) / 100)).toPrecision(8) : null; };
// 회의 한 번 → 새 줄들 (같은 회의 안 같은 코인은 한 줄 · 앞 회의와의 중복은 hbMerge)
export function hbMeetRows(res, snap, cfg = {}, rows = [], now = Date.now()) {
  if (!res || !Array.isArray(res.board)) return [];
  const need = fin(res.need) ? res.need : fin(res.needBase) ? res.needBase : null;
  const byM = new Map();
  for (const r of [res, ...(res.others || []), ...(res.extras || [])]) if (r?.market && r.decision && r.reason !== 'error' && !byM.has(r.market)) byM.set(r.market, r);
  const rt = r3(rtOf(cfg)), live = rsLive(cfg, now), out = [], rlOn = rlMode(cfg) !== 'off', rlL = rlOn ? rlLiveSet(cfg, now) : null;
  for (const b of res.board) {
    if (!b || b.pre || b.ai0 || typeof b.market !== 'string' || out.some(x => x.m === b.market)) continue;
    const pick = (snap?.picks || []).find(p => p.market === b.market) || null, r = byM.get(b.market) || null;
    const px = refPx(pick, b); if (!px) continue;
    const W = hbWhy(r, b, need), sp = +(b.plan?.sp ?? pick?.sim?.stopPct), tp = +(b.plan?.tp ?? pick?.sim?.targetPct), hs = halfSp(pick);
    let J = null; try { J = pick ? rsJudge(pick, cfg) : null; } catch { J = null; }
    const row = { m: b.market, at: now, px, rt, k: W.k, c: W.c, ...(cfg.mode === 'live' || cfg.mode === 'hand' ? { md: cfg.mode } : {}) /* 📈 v228.x 승우 성적표: 모드 (가상은 칸 없음) */, ...(hs > 0 ? { hs: r3(hs) } : {}), ...(fin(sp) && sp > 0 ? { sp: r3(sp) } : {}), ...(fin(tp) && tp > 0 ? { tp: r3(tp) } : {}) };
    if (J?.known) row.rj = [J.rp, J.rn, J.lim, J.weak ? 1 : 0];
    if (W.k !== 'buy' && W.c.length === 1 && W.c[0] === 'resistance' && J?.weak) row.s = 1; // 🧱 저항 완화 그림자 매수
    if (W.k === 'buy' && live && J?.weak && (r?.ace?.rsc || r?.zen?.rsc || codeWall(pick))) row.lv = 1; // 🧱 실전 완화가 이 매수에 닿음
    if (rlOn) { // 🛡 v228.99 코드 리스크 팀 규칙 (약하게 바꾸기 전) · 이유 하나뿐인 규칙 q · 약해진 규칙으로 산 rl
      let h = null; try { h = rlHits(b.rk); } catch { h = null; }
      if (h?.rh.length) row.rh = h.rh;
      if (h?.rn.length) row.rn = h.rn;
      const q = W.k !== 'buy' && h ? rlQ(W.c, h.rh) : null; if (q) row.q = q; // 코드 리스크 팀이 본 걸 모르면(점수판 rk 없음) 어느 규칙에도 안 셈
      if (W.k === 'buy' && rlL.size) { const rl = [...new Set([...(h?.rh?.length === 1 ? h.rh : []), ...codesOf(r?.ace?.rlc), ...codesOf(r?.zen?.rlc)])].filter(c => rlL.has(c)); if (rl.length) row.rl = rl; } // 코드는 유일한 걸림일 때만 풀림
    }
    out.push(row);
  }
  return out;
}
// 🔧 HB.dedupMin(60분) 안 같은 코인: 더 센 줄로 바꿈 (매수 3 > AI 판정 2 > 회의 못 감·기준 아래 1 · 그림자 s +0.5) · 매수 줄끼리는 lv 만 합침 · 같은 세기면 첫 줄 → { rows, n }
const rankOf = r => (r.k === 'buy' ? 3 : r.k === 'more' || r.k === 'bar' ? 1 : 2) + (r.s ? 0.5 : 0);
export function hbMerge(rows, add, now = Date.now()) {
  const out = [...rows]; let n = 0;
  for (const x of add) {
    const i = out.findIndex(y => y.m === x.m && !y.g && !y.gx && Math.abs(x.at - y.at) < HB.dedupMin * 60e3);
    if (i < 0) { out.push(x); n++; continue; }
    const y = out[i];
    if (x.k === 'buy' && y.k === 'buy') { let u = null; if (x.lv && !y.lv) u = { ...y, lv: 1 }; if (x.rl && !y.rl) u = { ...(u || y), rl: x.rl }; if (u) { out[i] = u; n++; } continue; } // 🛡 v228.99 rl 도 합침
    if (rankOf(x) > rankOf(y)) { out[i] = x; n++; }
  }
  return { rows: out, n };
}
// 엔진 고리: 회의 끝 (v175Res) · 실패해도 회의·매매 그대로
export function hbMeet(res, snap, cfg = {}, now = Date.now()) {
  try {
    const rows = hbRows(), M = hbMerge(rows, hbMeetRows(res, snap, cfg, rows, now), now);
    if (M.n) hbSave(M.rows, now);
    return M.n;
  } catch { return 0; }
}

// ── 채점 ─────────────────────────────────────────────────────────────
const kstMs = s => Date.parse(String(s).replace(' ', 'T') + '+09:00');
// 5분봉 (회의 끝 뒤 · 60분 안) → [30분 순수익, 60분 순수익, 60분 최고 상승] · 봉 모자람 → null
//  🔧 진입 = 첫 봉 시가 + 호가 차이 절반 (회의 앞 값 px 는 봉 시가가 없을 때만) · 30분은 시각으로 자름 (거래 없는 코인 빈 봉이 창을 늘리지 않게)
export function hbOutcome(row, w) {
  if (!Array.isArray(w) || w.length < HB.minBars) return null;
  const o = +w[0].open, px = o > 0 ? o * (1 + (fin(row.hs) ? row.hs : 0) / 100) : row.px;
  if (!(px > 0)) return null;
  const rt = fin(row.rt) ? row.rt : 0, plan = fin(row.sp) && fin(row.tp);
  const t30 = fin(row.at) && fin(w[0].t) ? row.at + 30 * 60e3 : null;
  const w60 = w, w30 = t30 != null ? w.filter(k => k.t < t30) : w.slice(0, 6);
  if (!w30.length) return null;
  const ex = bars => (plan ? exitWhy(px, bars, row.sp, row.tp, { rt, maxBars: bars.length }).r : (bars.at(-1).close / px - 1) * 100);
  const up = (Math.max(...w60.map(k => k.high)) / px - 1) * 100;
  return [r3(ex(w30) - rt), r3(ex(w60) - rt), r2(up)];
}
// 그때 실제로 샀나 (회의 −2분 ~ +30분 안 매수 · 보유 중 포함) → { b, x }
export function hbBought(row, trades = [], positions = [], o = {}) {
  const lo = row.at - 2 * 60e3, hi = row.at + HB.boughtMin * 60e3, vOk = x => !(o.via instanceof Set) || o.via.has(x?.via || 'meet'); // 💪 v228.91 via: 이 길로 산 것만 (없으면 다)
  const t = trades.find(t => t && !t.gone && t.market === row.m && vOk(t) && (o => fin(o) && o >= lo && o <= hi)(Date.parse(t.opened)));
  if (t) return { b: 1, ...(fin(+t.pct) ? { x: r3(+t.pct) } : {}), ...(t.ai?.am || t.ai?.ad || t.ai?.adX ? { am: 1 } : {}) }; // 📝 v228.126 다인·승우 더 사기도 · 👔 v228.111 승우 매수 늘리기로 산 것 (저항 완화·규칙 공부 되돌림에 안 섞음)
  const p = positions.find(p => p && p.market === row.m && vOk(p) && fin(+p.openedAt) && +p.openedAt >= lo && +p.openedAt <= hi);
  return p ? { b: 1, ...(p.ai?.am || p.ai?.ad || p.ai?.adX ? { am: 1 } : {}) } : null;
}
// 실제 거래 평균 (7일 · 같은 모드 · 직접 매매·지운 것 빼고)
export function boughtAvg(trades = [], mode = 'dry', now = Date.now()) {
  const m = mode === 'live' ? 'live' : 'dry';
  const xs = trades.filter(t => t && !t.gone && t.mode !== 'hand' && (t.mode || 'dry') === m && fin(+t.pct) && now - Date.parse(t.at) <= HB.days * DAY).map(t => +t.pct);
  return { n: xs.length, m: r3(mean(xs)) };
}
const jTrades = () => { try { const t = load('journal', []); return Array.isArray(t) ? t : []; } catch { return []; } };
const jPos = () => { try { const p = load('state', {})?.positions; return Array.isArray(p) ? p : []; } catch { return []; } };
// 🔧 10분마다 엔진 v175Tick 이 부름 (예전: 30분 예측 채점 · 한 번에 8개라 밀림) · api.candles(m, 5, 200) · 채점한 줄 수 · 한 번에 하나만
//  o.say: 🧱 실전·되돌림 한 줄을 사무실에 (없으면 hbSayDrain 으로 꺼낼 때까지 모아 둠)
let busy = null, pend = [];
export const hbSayDrain = () => { const a = pend; pend = []; return a; };
export function hbGrade(api, cfg = {}, now = Date.now(), o = {}) {
  if (busy) return busy;
  busy = hbGrade0(api, cfg, now, o).finally(() => { busy = null; });
  return busy;
}
async function hbGrade0(api, cfg, now, o) {
  const rows = hbRows();
  const trades = o.trades || jTrades(), pos = o.positions || jPos();
  let n = 0;
  // 산 것 표시 (채점 전이라도 · 거래가 닫히면 x 채움)
  for (const r of rows) {
    if (r.b && fin(r.x)) continue;
    if (now - r.at < 2 * 60e3) continue;
    const B = hbBought(r, trades, pos);
    if (B) {
      if (!r.b || (B.x != null && r.x !== B.x)) { const { am: _am, ...B1 } = B; Object.assign(r, B1); n++; }
      if (!r.lv && !B.am && r.rj?.[3] === 1 && r.at >= (rsState().liveAt || 0) && rsLive(cfg, r.at)) { r.lv = 1; n++; } // 🔧 v228.92 대기 계획 매수 등 완화된 후보를 산 것도 되돌림에 셈
      if (!r.rl && !B.am && r.rh) { const rl = rlMark(r, cfg); if (rl) { r.rl = rl; n++; } } // 🛡 v228.99 약해진 규칙이 걸린 후보를 회의 뒤에 산 것도 되돌림에 셈
    }
    else if (r.k === 'buy' && now - r.at >= HB.boughtMin * 60e3 && !r.c.includes('gate')) { r.c = ['gate']; n++; } // 매수 판정인데 안 삼 → 매수 직전 관문
  }
  const due = rows.filter(r => !r.g && !r.gx && now - r.at >= HB.gradeMin * 60e3);
  const byM = {};
  for (const r of due) { if (now - r.at > HB.maxAgeH * 3600e3) { r.gx = 1; n++; continue; } (byM[r.m] ||= []).push(r); }
  for (const [m, list] of Object.entries(byM).slice(0, HB.perRun)) {
    let cs;
    try { cs = (await api.candles(m, 5, 200)).map(k => ({ t: kstMs(k.candle_date_time_kst), open: +k.opening_price, high: +k.high_price, low: +k.low_price, close: +k.trade_price })).filter(k => fin(k.t) && k.close > 0).sort((a, b) => a.t - b.t); } catch { continue; }
    for (const r of list) {
      const w = cs.filter(k => k.t >= r.at && k.t < r.at + 60 * 60e3);
      const g = hbOutcome(r, w);
      if (g) { r.g = g; n++; }
    }
  }
  if (n) { const cur = hbRows(), keep = new Map(rows.map(r => [`${r.m}|${r.at}`, r])); hbSave(cur.map(r => { const k = keep.get(`${r.m}|${r.at}`); return k ? (r.lv && !k.lv ? { ...k, lv: 1, ...(r.rl && !k.rl ? { rl: r.rl } : {}) } : r.rl && !k.rl ? { ...k, rl: r.rl } : k) : r; }), now); } // 🔧 v228.92 채점 중 회의가 붙인 lv 는 남김 // 채점 중 새로 들어온 회의 줄도 남김
  try { const s = rsStep(cfg, hbRows(), boughtAvg(trades, cfg.mode, now).m, now); if (s) { slim = null; if (o.say) o.say(s.say); else pend = [...pend, s.say].slice(-5); } } catch { /* 기록만 */ }
  try { for (const t of rlStep(cfg, hbRows(), boughtAvg(trades, cfg.mode, now).m, now)) { rlSlimV = null; if (o.say) o.say(t); else pend = [...pend, t].slice(-5); } } catch { /* 기록만 */ } // 🛡 v228.99
  return n;
}
// 엔진 v175Tick 고리 (10분마다 · 기다리지 않음 · 실패해도 매매 그대로)
export function hbTick(eng, now = Date.now()) {
  try {
    if (!eng?.api?.candles || now - (eng.hbAt || 0) < HB.tickMs) return null;
    eng.hbAt = now;
    return hbGrade(eng.api, eng.cfg || {}, now, { say: t => { try { eng.ui?.say?.('GUARD', t); } catch { /* 말만 */ } } }).catch(() => 0);
  } catch { return null; }
}

// ── 요약 (순수 · 서버가 계산 → 폰) ─────────────────────────────────────
export function hbSum(cfg = {}, now = Date.now(), rows = hbRows(), trades = jTrades()) {
  const xs = rows.filter(r => !r.b && now - r.at <= HB.days * DAY && fin(r.g?.[1]));
  const v = xs.map(r => r.g[1]), miss = v.filter(x => x > 0);
  const tags = {};
  for (const r of xs) for (const c of new Set(r.c || [])) (tags[c] ||= []).push(r.g[1]);
  const per = Object.entries(tags).map(([k, a]) => [k, a.length, Math.round(a.filter(x => x <= 0).length / a.length * 100), r3(mean(a)), tOf(a)]).sort((a, b) => b[1] - a[1]).slice(0, HB.slimRows);
  const B = boughtAvg(trades, cfg.mode, now), st = rsState(), ph = rsPhase(now, st);
  const P = rsProof(rows, st.since || 0, B.m), R = rsRevert(rows, st.liveAt || 0);
  const wait = rows.filter(r => !r.b && !r.g && !r.gx && now - r.at <= HB.maxAgeH * 3600e3).length;
  return {
    n: v.length, ok: v.length ? Math.round(v.filter(x => x <= 0).length / v.length * 100) : null, ms: r3(mean(miss)), m: r3(mean(v)),
    m30: r3(mean(xs.map(r => r.g[0]).filter(fin))), up: r2(mean(xs.map(r => r.g[2]).filter(fin))), w: wait, bn: B.n, bm: B.m, r: per,
    p: { md: rsMode(cfg), ph, n: P.n, d: P.days, m: P.m, t: P.t, h1: P.h1, h2: P.h2, vs: P.vsLive ? 1 : 0, ln: R.n, lm: R.m, lt: R.t, ...(fin(st.until) && ph === 'rest' ? { u: st.until } : {}) },
  };
}
// 서버 stSlice 는 자주 부름 → 15초 기억 (기록·채점하면 지움)
let slim = null;
export const hbSlimReset = () => { slim = null; };
export function hbSlim(cfg = {}, now = Date.now(), o = {}) {
  const key = `${rsMode(cfg)}|${cfg?.mode || ''}`;
  if (!o.force && slim && slim.key === key && now - slim.at < HB.memoMs && now >= slim.at) return slim.v;
  let v = null;
  try { const s = hbSum(cfg, now, hbRows(), Array.isArray(o.trades) ? o.trades : jTrades()); v = JSON.stringify(s).length <= HB.slimMax ? s : { ...s, r: s.r.slice(0, 4) }; } catch { v = null; }
  slim = { at: now, key, v };
  return v;
}
// 폰에서 받기 (검사 · 크기 제한)
const nOr = v => (v != null && fin(+v) ? +v : null);
export function hbIn(M) {
  if (!M || typeof M !== 'object' || !fin(+M.n)) return null;
  const r = (Array.isArray(M.r) ? M.r : []).slice(0, HB.slimRows).filter(x => Array.isArray(x) && TAG_RE.test(String(x[0]))).map(x => [String(x[0]), Math.max(0, Math.round(+x[1] || 0)), nOr(x[2]), nOr(x[3]), nOr(x[4])]);
  const p = M.p && typeof M.p === 'object' ? M.p : {};
  return {
    n: Math.max(0, Math.round(+M.n)), ok: nOr(M.ok), ms: nOr(M.ms), m: nOr(M.m), m30: nOr(M.m30), up: nOr(M.up), w: Math.max(0, Math.round(+M.w || 0)), bn: Math.max(0, Math.round(+M.bn || 0)), bm: nOr(M.bm), r,
    p: { md: ['auto', 'off', 'on'].includes(p.md) ? p.md : 'auto', ph: ['shadow', 'live', 'rest'].includes(p.ph) ? p.ph : 'shadow', n: Math.max(0, Math.round(+p.n || 0)), d: Math.max(0, Math.round(+p.d || 0)), m: nOr(p.m), t: nOr(p.t), h1: nOr(p.h1), h2: nOr(p.h2), vs: p.vs ? 1 : 0, ln: Math.max(0, Math.round(+p.ln || 0)), lm: nOr(p.lm), lt: nOr(p.lt), ...(fin(+p.u) ? { u: +p.u } : {}) },
  };
}

// ── 글 (📋 줄 · 카드) ─────────────────────────────────────────────────
const ko = k => HB_KO[k] || k;
// 이유 한 줄 판정 (쉬운 말)
export function hbVerdict(row) {
  const [k, n, , m, t] = row;
  if (n < HB.minN) return `${ko(k)} 관망: 모으는 중 (${n}/${HB.minN})`;
  if (m > 0 && t > HB.t) return `${ko(k)} 관망이 돈을 놓침 (t ${t} > ${HB.t})`;
  if (m <= 0) return `${ko(k)} 관망은 잘 거름`;
  return `${ko(k)} 관망은 아직 애매 (t ${t ?? '—'})`;
}
const rsTxt = (p, now = Date.now()) => {
  const nums = `평균 ${sg(p.m)} · t ${p.t ?? '—'}`;
  if (p.md === 'off') return `⚙ 끔 (예전 규칙 · 그림자 ${p.n}건 기록만) · ${nums}`;
  if (p.md === 'on') return `⚙ 켬 (늘 실전) · 완화로 산 거래 ${p.ln}건 ${sg(p.lm)}`;
  if (p.ph === 'rest') return `↩ 쉼 ~${fin(p.u) ? md(p.u) : '—'} (예전 규칙)`;
  if (p.ph === 'live') return `🟢 실전 · 완화로 산 거래 ${p.ln}/${RS.revN}건 ${sg(p.lm)} · t ${p.lt ?? '—'}`;
  return `${p.n}/${RS.minN} · ${p.d}/${RS.minDays}일 · ${nums}`;
};
export const HB_WAIT = '🔭 관망 성적표: 서버 값 기다리는 중';
export function hbLines(cfg = {}, now = Date.now(), sv = null, srv = false) {
  if (srv && !sv) return [HB_WAIT]; // 🔧 서버 보기: 서버 값이 없으면 폰 기록으로 대신하지 않음
  const S = sv ? hbIn(sv) : hbSum(cfg, now);
  if (!S) return [];
  return [
    `🔭 관망 성적표 (7일): ${S.n}건${S.n ? ` · 관망이 맞음 ${S.ok}% · 놓친 돈 평균 ${sg(S.ms)} · 산 거래 평균 ${sg(S.bm)} (${S.bn}건)` : ' · 채점 기다리는 중'}${S.w ? ` · 채점 대기 ${S.w}` : ''}`,
    `🧱 저항 완화 연습 ${rsTxt(S.p, now)}`,
  ];
}
export const hbHtml = (cfg, now = Date.now(), sv = null, srv = false) => { try { return hbLines(cfg, now, sv, srv).map(l => `<p class="note holdbook">${esc(l)}</p>`).join(''); } catch { return ''; } };
export const HB_RULE = `회의에 올랐지만 사지 않은 후보를 7일 모아, 그때 샀다면 우리 매도 규칙(손절·목표·20분 점검)으로 30분·60분에 얼마였는지 비용(수수료+미끄러짐 왕복) 빼고 채점해요. 60분 순수익이 0 이하면 '관망이 맞음'. 진입은 회의 끝 뒤 첫 5분봉 시가. 같은 코인 ${HB.dedupMin}분 안 다시 본 회의는 한 번만 셈. 기록만 하고 매매는 안 바꿔요.`;
export const RS_RULE = `🧱 저항 완화 연습: '바로 위 저항'은 위 저항이 목표(또는 비용×${RS.rtX})보다 가깝고 ${RS.touch}번↑ 닿은 단단한 줄이거나, 가까운 큰 매도벽일 때만 막아요. 그 외(멀거나 약한 저항)로만 관망한 후보를 그림자로 채점해서 ${RS.minN}건↑ · ${RS.minDays}일↑ · 평균 + · t > ${RS.t} · 앞뒤 절반 + · 산 거래 평균보다 안 나쁘면 실전 (약한 저항만 남은 승우 기각 → ×0.5 매수). 실전 뒤 완화로 산 거래 ${RS.revN}건↑ 평균 − · t < ${RS.revT} 면 ${RS.offDays}일 예전 규칙. 꼭대기 추격·유동성·공지·예산·손절은 그대로.`;
export function hbCard(cfg = {}, now = Date.now(), sv = null, srv = false) {
  if (srv && !sv) return '<p class="empty">서버 값 기다리는 중</p>';
  const S = sv ? hbIn(sv) : hbSum(cfg, now);
  if (!S) return '<p class="empty">아직 기록이 없어요</p>';
  const cls = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
  const L = [];
  if (!S.n) L.push(`<p class="note"><b>아직 채점된 관망이 없어요</b>${S.w ? ` (채점 대기 ${S.w}건 · 회의 65분 뒤 채점)` : ' (회의가 쌓이면 65분 뒤부터 채점)'}</p>`);
  else {
    L.push(`<p class="note"><b>관망 ${S.n}건 · 관망이 맞음 ${S.ok}% · 놓친 돈 평균 <span class="up">${sg(S.ms)}</span></b></p>`);
    L.push(`<p class="note">그때 샀다면 평균: 30분 <span class="${cls(S.m30)}">${sg(S.m30)}</span> · 60분 <span class="${cls(S.m)}">${sg(S.m)}</span> · 60분 안 최고 ${sg(S.up)} (비용 전) · 실제로 산 거래 평균 <span class="${cls(S.bm)}">${sg(S.bm)}</span> (${S.bn}건)</p>`);
    if (S.r.length) {
      L.push(`<table class="sb"><tr><th>이유</th><th>건수</th><th>맞음</th><th>평균</th><th>t</th></tr>${S.r.map(x => `<tr><td>${esc(ko(x[0]))}</td><td>${x[1]}</td><td>${x[2] ?? '—'}%</td><td class="${cls(x[3])}">${sg(x[3])}</td><td>${x[4] ?? '—'}</td></tr>`).join('')}</table>`);
      L.push(`<p class="note">${S.r.slice(0, 4).map(x => esc(hbVerdict(x))).join(' · ')}</p>`);
    }
  }
  L.push(`<p class="note"><b>🧱 저항 완화 연습 ${esc(rsTxt(S.p, now))}</b>${S.p.ph === 'shadow' && S.p.md === 'auto' ? ` · 앞·뒤 ${sg(S.p.h1)} · ${sg(S.p.h2)}${S.p.vs ? '' : ' · ⚠ 산 거래 평균보다 낮음'}` : ''}</p>`);
  L.push(`<p class="note muted">${esc(HB_RULE)}</p><p class="note muted">${esc(RS_RULE)}</p>`);
  return L.join('');
}
export { rsMemoReset };

// 🛡 v228.99 리스크팀 규칙 성적 (관망 성적표 줄 · 실제 거래 평균으로 · 서버 stSlice rl · 1.5KB 안 · 15초 기억)
export const rlSumNow = (cfg = {}, now = Date.now(), trades = jTrades()) => rlSum(cfg, now, hbRows(), boughtAvg(trades, cfg.mode, now).m);
let rlSlimV = null;
export const rlSlimReset = () => { rlSlimV = null; };
export function rlSlim(cfg = {}, now = Date.now(), o = {}) {
  const key = `${rlMode(cfg)}|${cfg?.mode || ''}|${JSON.stringify(rlState()).length}`;
  if (!o.force && rlSlimV && rlSlimV.key === key && now - rlSlimV.at < HB.memoMs && now >= rlSlimV.at) return rlSlimV.v;
  let v = null;
  try { const s = rlSumNow(cfg, now, Array.isArray(o.trades) ? o.trades : jTrades()); v = JSON.stringify(s).length <= 1500 ? s : { ...s, r: s.r.slice(0, 4) }; } catch { v = null; }
  rlSlimV = { at: now, key, v };
  return v;
}
