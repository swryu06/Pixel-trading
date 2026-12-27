// 🔭 v228.89 관망 성적표 (코드 · AI 0원 · 기록만 · 매매·관문·기준은 안 바꿈)
//  왜: 대표님 — 📉 점수 진단에서 승우 관망 92% · '바로 위 저항' 48% → 68%. 관망이 정말 돈을 지켰는지 숫자로 보자
//  기록 (회의 끝날 때 · 엔진 v175Res 고리): AI 직원이 본 회의 후보 줄 중 사지 않은 것 (승우 관망 · 도현 관망 · 리스크 팀 반대 · 다인 감사 ·
//   점수 기준 아래 · 회의 못 감 · 매수 판정인데 매수 직전 관문에서 막힘). AI 밖 줄(ai0)은 안 셈 (회의 후보가 아님)
//   코인 · 시각 · 기준 가격(매수가 썼을 값 = 현재가 + 호가 차이 절반 ≈ 매도 1호가) · 시완 손절·목표 · 이유 꼬리표 (여러 개)
//   이유 꼬리표: 승우 위험 코드 → 없으면 도현 → 리스크 팀 반대 코드 (📉 점수 진단과 같은 RISK_KO) + below_bar · gate · insp · more · nocode
//   같은 코인 30분 안 다시 본 회의는 첫 줄만 (재회의·다시 훑기로 건수가 부풀지 않게)
//  채점 (예측 채점 때 · 65분 뒤 · 16시간 안 · 한 번에 코인 8개): 회의 뒤 5분봉으로 🔮 이때 샀다면(xr)과 같은 매도 규칙(analog exitWhy:
//   손절·목표·20분 점검·본전·추적) → 30분 · 60분 수익 − 왕복 비용 (⚙ 수수료 + 미끄러짐 × 2) · 60분 안 최고 상승 (비용 전)
//   그때 실제로 샀으면 (회의 뒤 30분 안 매수 · 보유) 관망 줄에서 빼고 b · 실제 거래 % x 를 남김 (🧱 되돌림용)
//  보관: 7일 · 900줄 (줄 약 120바이트 → 약 110KB) · 새로고침해도 남음 · 서버가 계산해 폰엔 요약만 (stSlice hb · 1.5KB 안)
//  카드: 전체 n · 관망이 맞음 % (60분 순수익 ≤ 0) · 놓친 돈 평균 (+ 인 줄 평균) · 이유별 n · 맞음% · 평균 · t · 산 거래 평균과 비교
import { load, save } from './store.js';
import { exitWhy } from './analog.js';
import { RISK_KO } from './scorediag.js';
import { RS, rsJudge, rsLive, rsMode, rsPhase, rsState, rsProof, rsRevert, rsStep, rtOf, codeWall, tOf, kstDay, rsMemoReset } from './rsoft.js';

export const HB = Object.freeze({ key: 'holdBook', days: 7, cap: 900, dedupMin: 30, gradeMin: 65, maxAgeH: 16, perRun: 8, bars30: 6, bars60: 12, boughtMin: 30, minN: 10, t: 1.5, maxTags: 6, slimRows: 10, slimMax: 1500, memoMs: 15e3 });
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
// 7일 · 900줄만 (오래된 것부터 버림)
export function hbPrune(rows, now = Date.now()) {
  const keep = rows.filter(r => now - r.at <= HB.days * DAY && r.at <= now + 60e3).sort((a, b) => a.at - b.at);
  return keep.slice(-HB.cap);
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
  if (rs === 'weak') c = [...c, 'below_bar'];
  if (['insp', 'orc', 'zocap'].includes(rs)) c = [...c, 'insp'];
  if (!c.length) c = ['nocode'];
  return { k: rs.slice(0, 8), c: [...new Set(c)].slice(0, HB.maxTags) };
}
// 매수가 썼을 기준 가격: 현재가 + 호가 차이 절반 (≈ 매도 1호가)
export const refPx = (pick, b) => { const p = +(pick?.ticker?.price ?? b?.price), sp = +pick?.book?.spreadPct; return p > 0 ? +(p * (1 + (fin(sp) && sp > 0 ? sp / 200 : 0))).toPrecision(8) : null; };
// 회의 한 번 → 새 줄들 (같은 코인 30분 안 줄이 이미 있으면 안 넣음)
export function hbMeetRows(res, snap, cfg = {}, rows = [], now = Date.now()) {
  if (!res || !Array.isArray(res.board)) return [];
  const need = fin(res.need) ? res.need : fin(res.needBase) ? res.needBase : null;
  const byM = new Map();
  for (const r of [res, ...(res.others || []), ...(res.extras || [])]) if (r?.market && r.decision && r.reason !== 'error' && !byM.has(r.market)) byM.set(r.market, r);
  const rt = r3(rtOf(cfg)), live = rsLive(cfg, now), out = [];
  const recent = m => rows.some(x => x.m === m && Math.abs(now - x.at) < HB.dedupMin * 60e3) || out.some(x => x.m === m);
  for (const b of res.board) {
    if (!b || b.pre || b.ai0 || typeof b.market !== 'string' || recent(b.market)) continue;
    const pick = (snap?.picks || []).find(p => p.market === b.market) || null, r = byM.get(b.market) || null;
    const px = refPx(pick, b); if (!px) continue;
    const W = hbWhy(r, b, need), sp = +(b.plan?.sp ?? pick?.sim?.stopPct), tp = +(b.plan?.tp ?? pick?.sim?.targetPct);
    let J = null; try { J = pick ? rsJudge(pick, cfg) : null; } catch { J = null; }
    const row = { m: b.market, at: now, px, rt, k: W.k, c: W.c, ...(fin(sp) && sp > 0 ? { sp: r3(sp) } : {}), ...(fin(tp) && tp > 0 ? { tp: r3(tp) } : {}) };
    if (J?.known) row.rj = [J.rp, J.rn, J.lim, J.weak ? 1 : 0];
    if (W.k !== 'buy' && W.c.length === 1 && W.c[0] === 'resistance' && J?.weak) row.s = 1; // 🧱 저항 완화 그림자 매수
    if (W.k === 'buy' && live && J?.weak && (r?.ace?.rsc || r?.zen?.rsc || codeWall(pick))) row.lv = 1; // 🧱 실전 완화가 이 매수에 닿음
    out.push(row);
  }
  return out;
}
// 엔진 고리: 회의 끝 (v175Res) · 실패해도 회의·매매 그대로
export function hbMeet(res, snap, cfg = {}, now = Date.now()) {
  try {
    const rows = hbRows(), add = hbMeetRows(res, snap, cfg, rows, now);
    if (add.length) hbSave([...rows, ...add], now);
    return add.length;
  } catch { return 0; }
}

// ── 채점 ─────────────────────────────────────────────────────────────
const kstMs = s => Date.parse(String(s).replace(' ', 'T') + '+09:00');
// 5분봉 (회의 뒤) → [30분 순수익, 60분 순수익, 60분 최고 상승] · 봉 모자람 → null
export function hbOutcome(row, w) {
  if (!Array.isArray(w) || w.length < HB.bars60 - 1 || !(row.px > 0)) return null;
  const rt = fin(row.rt) ? row.rt : 0, plan = fin(row.sp) && fin(row.tp);
  const w60 = w.slice(0, HB.bars60), w30 = w.slice(0, HB.bars30);
  const ex = (bars, max) => (plan ? exitWhy(row.px, bars, row.sp, row.tp, { rt, maxBars: max }).r : (bars.at(-1).close / row.px - 1) * 100);
  const up = (Math.max(...w60.map(k => k.high)) / row.px - 1) * 100;
  return [r3(ex(w30, HB.bars30) - rt), r3(ex(w60, HB.bars60) - rt), r2(up)];
}
// 그때 실제로 샀나 (회의 −2분 ~ +30분 안 매수 · 보유 중 포함) → { b, x }
export function hbBought(row, trades = [], positions = []) {
  const lo = row.at - 2 * 60e3, hi = row.at + HB.boughtMin * 60e3;
  const t = trades.find(t => t && !t.gone && t.market === row.m && (o => fin(o) && o >= lo && o <= hi)(Date.parse(t.opened)));
  if (t) return { b: 1, ...(fin(+t.pct) ? { x: r3(+t.pct) } : {}) };
  const p = positions.find(p => p && p.market === row.m && fin(+p.openedAt) && +p.openedAt >= lo && +p.openedAt <= hi);
  return p ? { b: 1 } : null;
}
// 실제 거래 평균 (7일 · 같은 모드 · 직접 매매·지운 것 빼고)
export function boughtAvg(trades = [], mode = 'dry', now = Date.now()) {
  const m = mode === 'live' ? 'live' : 'dry';
  const xs = trades.filter(t => t && !t.gone && t.mode !== 'hand' && (t.mode || 'dry') === m && fin(+t.pct) && now - Date.parse(t.at) <= HB.days * DAY).map(t => +t.pct);
  return { n: xs.length, m: r3(mean(xs)) };
}
const jTrades = () => { try { const t = load('journal', []); return Array.isArray(t) ? t : []; } catch { return []; } };
const jPos = () => { try { const p = load('state', {})?.positions; return Array.isArray(p) ? p : []; } catch { return []; } };
// 예측 채점(journal scorePredictions)이 부름 · api.candles(m, 5, 200) · 채점한 줄 수
export async function hbGrade(api, cfg = {}, now = Date.now(), o = {}) {
  const rows = hbRows(); if (!rows.length) return 0;
  const trades = o.trades || jTrades(), pos = o.positions || jPos();
  let n = 0;
  // 산 것 표시 (채점 전이라도 · 거래가 닫히면 x 채움)
  for (const r of rows) {
    if (r.b && fin(r.x)) continue;
    if (now - r.at < 2 * 60e3) continue;
    const B = hbBought(r, trades, pos);
    if (B) { if (!r.b || (B.x != null && r.x !== B.x)) { Object.assign(r, B); n++; } }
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
  if (n) hbSave(rows, now);
  try { const s = rsStep(cfg, rows, boughtAvg(trades, cfg.mode, now).m, now); if (s) o.say?.(s.say); } catch { /* 기록만 */ }
  return n;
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
  try { const s = hbSum(cfg, now); v = JSON.stringify(s).length <= HB.slimMax ? s : { ...s, r: s.r.slice(0, 4) }; } catch { v = null; }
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
export function hbLines(cfg = {}, now = Date.now(), sv = null) {
  const S = sv ? hbIn(sv) : hbSum(cfg, now);
  if (!S) return [];
  return [
    `🔭 관망 성적표 (7일): ${S.n}건${S.n ? ` · 관망이 맞음 ${S.ok}% · 놓친 돈 평균 ${sg(S.ms)} · 산 거래 평균 ${sg(S.bm)} (${S.bn}건)` : ' · 채점 기다리는 중'}${S.w ? ` · 채점 대기 ${S.w}` : ''}`,
    `🧱 저항 완화 연습 ${rsTxt(S.p, now)}`,
  ];
}
export const hbHtml = (cfg, now = Date.now(), sv = null) => { try { return hbLines(cfg, now, sv).map(l => `<p class="note holdbook">${esc(l)}</p>`).join(''); } catch { return ''; } };
export const HB_RULE = `회의에 올랐지만 사지 않은 후보를 7일 모아, 그때 샀다면 우리 매도 규칙(손절·목표·20분 점검)으로 30분·60분에 얼마였는지 비용(수수료+미끄러짐 왕복) 빼고 채점해요. 60분 순수익이 0 이하면 '관망이 맞음'. 같은 코인 ${HB.dedupMin}분 안 다시 본 회의는 한 번만 셈. 기록만 하고 매매는 안 바꿔요.`;
export const RS_RULE = `🧱 저항 완화 연습: '바로 위 저항'은 위 저항이 목표(또는 비용×${RS.rtX})보다 가깝고 ${RS.touch}번↑ 닿은 단단한 줄이거나, 가까운 큰 매도벽일 때만 막아요. 그 외(멀거나 약한 저항)로만 관망한 후보를 그림자로 채점해서 ${RS.minN}건↑ · ${RS.minDays}일↑ · 평균 + · t > ${RS.t} · 앞뒤 절반 + · 산 거래 평균보다 안 나쁘면 실전. 실전 뒤 완화로 산 거래 ${RS.revN}건↑ 평균 − · t < ${RS.revT} 면 ${RS.offDays}일 예전 규칙. 꼭대기 추격·유동성·공지·예산·손절은 그대로.`;
export function hbCard(cfg = {}, now = Date.now(), sv = null) {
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
