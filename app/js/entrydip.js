// 🩺 v228.89 매수 직후 빠짐 진단 (대표님: 최근 12번 승률 17~25% · 본전 보호 시점 표가 다 마이너스 → 사는 자리가 나쁨)
//  기록만 · 매매는 안 바꿈 · AI 0원 · 빗썸 1분봉만 (새 주소 없음)
//  · 산 거래마다 (보유 중 · 끝난 거래 모두): 산 값 기준 1·3·5분 안 가장 깊이 빠진 % (MAE) · 가장 높이 오른 % (MFE) · 5분 안 처음 손절선 닿음
//    산 뒤 6분이 지나면 1분봉을 한 번 받아 계산 (산 시각이 든 봉은 산 값~종가로 자름: 사기 전 고가·저가를 안 씀 · 미래 보기 없음)
//  · 꼬리표는 일지 거래에 이미 있는 값: 산 길(via · 🪝 추격 대기 ch · 🔥 급등 hot · ➕ 유진 추가 매수) · 한국 시각 3시간 칸 · 확신 점수 칸 ·
//    호가 차이(산 직후 호가 1번 읽어 기록 spr · 예전 거래는 🚧 문턱 기록의 같은 코인·시각 호가) · 추격 자리(sit: 급등·과열·VWAP 멀리·늦은 돌파 / 🪝) · 산 이유(thesis)
//  · 지난 7일 끝난 거래로 표: 전체 · 길별 · 시간대별 · 추격/보통 · 호가 차이 · 점수 — 나쁜 칸 먼저 · 5건 넘는 가장 나쁜 칸 한 줄
//  · 예전 거래도 (7일 안) 1분에 2개씩 1분봉으로 채움 · 저장 pt.entryDip { r: { key: { t, d:[1,3,5분], u:[..], s } | { t, x: 실패 수 } } } (최근 400개)
//  · 서버가 계산 → stSlice 'ed' → 폰 (viewer) 은 보기만
import { load, save } from './store.js';
import { kstTo, barMs } from './entry.js';
import { normCandles, bookImbalance } from './ta.js';
import { upGateLog, spOf } from './upgate.js';
import * as J from './journal.js';

export const ED = Object.freeze({ key: 'entryDip', keep: 400, days: 7, perMin: 2, waitMin: 6, tries: 3, ks: [1, 3, 5], cover: 4, sprMin: 3, sprPer: 2, gateWin: 3, dipCut: -0.3, minN: 5, rows: 8, gMax: 14, bars: 30 });
const fin = Number.isFinite;
const r3 = x => Math.round(x * 1000) / 1000;
const r2 = x => Math.round(x * 100) / 100;
const STOPW = new Set(['stop', 'trailstop', 'bestop']);
const CHASE = new Set(['surge', 'overheat', 'far_vwap', 'late_breakout']);
// 산 길(via) → 칸 (거칠게 묶음 · 5건 넘게 모이도록 · 같은 칸은 한 줄로 셈)
const LANE_ID = {
  meet: 'meet', remeet: 'meet', instant: 'meet', early: 'meet', box: 'meet', breakout: 'meet', surge: 'meet', manual: 'meet',
  timing: 'meet', rescue: 'meet', big: 'meet', theme: 'meet', listing: 'meet', probe: 'meet',
  news: 'news', binance: 'binance', upbit: 'upbit', lead: 'lead', btclead: 'btclead',
  desk: 'desk', hunt: 'hunt', sqzh: 'sqzh', fast: 'fast',
  wait: 'wait', wbreak: 'wait', chartSig: 'code', codeLane: 'code', nearMiss: 'code',
  grid: 'grid', newlist: 'list', upListing: 'list', reentry: 'reentry', chase: 'chase', add: 'add',
};
const LANE_KO = {
  meet: '🗣 회의·승우', news: '📰 뉴스', binance: '🌍 바이낸스 선행', upbit: '📈 업비트 선행', lead: '⚡ 선행 코드 매수', btclead: '₿ 비트 따라잡기',
  desk: '🎯 유진 매수', tk: '🎯 유진 기술 📐', hunt: '🔥 하준 급등', sqzh: '🗜 유진 히스토그램', fast: '⚡ 지훈 빠른 돌파', wait: '⏳ 눌림·돌파 대기', code: '📐 민재 코드',
  grid: '▦ 그리드', list: '🆕 상장', reentry: '🔁 재진입', chase: '🪝 추격 대기', add: '➕ 보유 추가 매수',
};
export const DIMS = Object.freeze({ lane: '산 길', hour: '시간대', chase: '추격', sp: '호가 차이', sc: '점수' });

// ── 꼬리표 (순수 · 일지 거래 하나)
export function edLane(t, adds = null) {
  if (t?.ch) return 'chase';
  if (adds && adds.has(String(t?.pid))) return 'add';
  const v = String(t?.via || 'meet');
  if (v === 'desk' && t?.hot) return 'hunt';
  if (v.startsWith('tk:')) return 'tk'; // 📐 v228.108 유진 기술별 매수 길 (유진 데스크 매수와 따로 한 줄)
  return LANE_ID[v] || 'meet';
}
export const laneKo = k => LANE_KO[k] || LANE_KO.meet;
export function edHour(ms) { const h = new Date(ms + 9 * 3600e3).getUTCHours(), a = h - (h % 3); return `${String(a).padStart(2, '0')}~${String(a + 3).padStart(2, '0')}시`; }
export const edChase = t => (t?.ch || t?.hot || (Array.isArray(t?.sit) && t.sit.some(s => CHASE.has(s))) ? '추격 자리' : '보통 자리');
export const SP_NONE = '호가 기록 없음';
// 호가 차이 % (숫자 · 없으면 null) → 칸
export const edSp = sp => (sp != null && sp !== '' && fin(+sp) && +sp >= 0 ? (+sp < 0.1 ? '0.1% 아래' : +sp <= 0.25 ? '0.1~0.25%' : '0.25% 넘음') : SP_NONE);
// 예전 거래: 🚧 문턱 기록에서 같은 코인 · 산 시각 3분 전~산 시각 사이 마지막 신호의 호가 (없으면 null)
export function gateSp(gl, market, openedMs) {
  if (!Array.isArray(gl) || !market || !fin(openedMs)) return null;
  let best = null;
  for (const e of gl) if (e && e.m === market && fin(+e.at) && +e.at <= openedMs + 30e3 && +e.at >= openedMs - ED.gateWin * 60e3 && (!best || +e.at > +best.at)) { const v = spOf(e); if (fin(v)) best = e; }
  return best ? spOf(best) : null;
}
export const edSc = t => (fin(t?.conf) ? (t.conf < 65 ? '65 아래' : t.conf < 80 ? '65~79' : '80 이상') : '코드 매수');
export const edKey = t => String(t?.pid ?? `${t?.opened || ''}${t?.market || ''}`);

// ── 경로 (순수): 1분봉(normCandles 꼴) · 산 값 · 산 시각 → { d:[1,3,5분 MAE %], u:[MFE %], s: 5분 안 손절선 닿음 } | null
export function edPath(bars, entry, openedMs, stopPct = 0) {
  if (!(entry > 0) || !fin(openedMs) || !Array.isArray(bars) || !bars.length) return null;
  const xs = bars.map(b => ({ ...b, ms: barMs(b) })).filter(b => fin(b.ms) && b.high > 0 && b.low > 0 && b.ms + 60e3 > openedMs).sort((a, b) => a.ms - b.ms)
    .map(b => (b.ms <= openedMs ? { ...b, high: Math.max(entry, b.close), low: Math.min(entry, b.close) } : b)); // 산 시각이 든 봉: 산 값~종가만
  if (!xs.some(b => b.ms >= openedMs + ED.cover * 60e3)) return null; // 산 뒤 4분 넘는 봉이 없으면 덜 받은 것 → 다시 (3번까지)
  const d = [], u = [];
  for (const k of ED.ks) {
    const w = xs.filter(b => b.ms <= openedMs || b.ms + 30e3 <= openedMs + k * 60e3); // 봉 가운데가 k분 안 (±30초)
    const lo = w.length ? Math.min(entry, ...w.map(b => b.low)) : entry, hi = w.length ? Math.max(entry, ...w.map(b => b.high)) : entry; // 그 사이 봉이 없으면 체결 없음 = 제자리
    d.push(r3((lo / entry - 1) * 100)); u.push(r3((hi / entry - 1) * 100));
  }
  const s = stopPct > 0 && d[ED.ks.length - 1] <= -stopPct + 1e-9 ? 1 : 0;
  return { d, u, s };
}

// ── 저장
export function edLoad() {
  try { const v = load(ED.key, null); if (v && typeof v === 'object' && v.r && typeof v.r === 'object') return { r: v.r }; } catch { /* 새로 */ }
  return { r: {} };
}
export function edSave(v, now = Date.now()) {
  try {
    const old = now - (ED.days + 2) * 86400e3, es = Object.entries(v.r || {}).filter(([, x]) => x && fin(+x.t) && +x.t >= old).sort((a, b) => b[1].t - a[1].t).slice(0, ED.keep);
    v.r = Object.fromEntries(es); save(ED.key, v);
  } catch { /* 기록만 */ }
  return v;
}

// 🔧 v228.92 평균 단가가 섞인 보유 (✂ 나머지 매수 · 물타기 2번째 체결 · 실전 나눠 사기 나머지)
const blended = p => !!(p?.splitDone || +p?.dca?.filled > 1 || p?.ssp?.st === 'done');
// 할 일 (순수): 보유 중 + 7일 안 끝난 거래 중 기록 없는 것 (산 뒤 6분 지난 것만 · 최근 것 먼저)
//  🔧 v228.92 산 값 e = 산 직후 기록한 첫 체결 값 e0 (없으면 entry) · 나머지 매수·물타기·유진 추가로 평균이 섞였는데 e0 가 없으면 skip (섞인 평균으로 재면 빠짐이 작게 보임)
export function edTodo({ positions = [], trades = [], v = edLoad(), now = Date.now(), mode = 'live', adds = null } = {}) {
  const from = now - ED.days * 86400e3, ready = ms => fin(ms) && ms >= from && now - ms >= ED.waitMin * 60e3, out = [], seen = new Set();
  const want = (key, x, mix) => {
    const r = v.r[key]; if (seen.has(key) || (r && (r.d || +r.x >= ED.tries))) return; seen.add(key);
    const e0 = +r?.e0 > 0 ? +r.e0 : null, added = !!adds?.has?.(key);
    out.push({ key, ...x, ...(e0 ? { e: e0 } : (mix || added) ? { skip: 1 } : {}), n: +r?.x || 0 });
  };
  for (const p of positions || []) {
    if (!p?.market || !(+p.entry > 0) || p.recon || p.orphan) continue;
    const ms = +p.openedAt; if (!ready(ms)) continue;
    const e = +p.entry, s0 = +v.r[String(p.id)]?.e0 > 0 ? +v.r[String(p.id)].e0 : e;
    want(String(p.id), { m: p.market, e, at: ms, sp: p.initStop > 0 ? r3((1 - p.initStop / s0) * 100) : 0 }, blended(p));
  }
  for (const t of trades || []) {
    if (!t?.market || !(+t.entry > 0) || t.gone || t.recon || t.orphan || (t.mode || 'dry') !== mode) continue;
    const ms = Date.parse(t.opened); if (!ready(ms)) continue;
    want(edKey(t), { m: t.market, e: +t.entry, at: ms, sp: +t.stopPct0 > 0 ? +t.stopPct0 : 0 }, !!(t.split || +t.dca > 1 || t.ssp === 2));
  }
  return out.sort((a, b) => b.at - a.at);
}

// ── 지난 7일 셈 (순수)
const grp = () => ({ n: 0, w: 0, net: 0, dip: 0, mae: 0, mfe: 0, sl: 0 });
const addG = (g, t, r) => { g.n++; if (+t.pct > 0) g.w++; g.net += +t.pct || 0; if (r.d[1] <= ED.dipCut) g.dip++; g.mae += r.d[1]; g.mfe += r.u[1]; if (r.s) g.sl++; };
const outG = (k, g) => ({ k, n: g.n, win: g.n ? Math.round(g.w / g.n * 100) : 0, net: g.n ? r2(g.net / g.n) : 0, dip: g.n ? Math.round(g.dip / g.n * 100) : 0 });
export const worstFirst = (a, b) => b.dip - a.dip || a.net - b.net || b.n - a.n;
export function edSum({ trades = [], cfg = {}, now = Date.now(), v = edLoad(), adds = null, gl = null } = {}) {
  const mode = cfg.mode === 'live' ? 'live' : cfg.mode === 'hand' ? 'hand' : 'dry', from = now - ED.days * 86400e3;
  const T = (trades || []).filter(t => t && (t.mode || 'dry') === mode && !t.gone && !t.recon && !t.orphan && (Date.parse(t.at) || 0) >= from && fin(+t.pct) && +t.entry > 0);
  const all = grp(), G = { lane: {}, hour: {}, chase: {}, sp: {}, sc: {} }, rows = [];
  let pend = 0;
  for (const t of T) {
    const r0 = v.r[edKey(t)];
    if (!r0?.d || r0.d.length !== ED.ks.length) { if (!(+r0?.x >= ED.tries)) pend++; continue; } // 🔧 v228.92 포기한 것(x ≥ 3번)은 대기로 안 셈
    const hold = +t.holdMin, st = STOPW.has(String(t.restWhy || t.why)) && fin(hold) && hold <= 5;
    const r = { ...r0, s: r0.s || (st ? 1 : 0) }, om = Date.parse(t.opened) || Date.parse(t.at);
    addG(all, t, r);
    const ks = { lane: edLane(t, adds), hour: edHour(om), chase: edChase(t), sp: edSp(fin(r0.spr) ? r0.spr : fin(+t.sp) && t.sp !== '' && t.sp != null ? +t.sp : gateSp(gl, t.market, om)), /* 🛠 v228.106 산 직후 호가 → 산 때 잰 호가(거래 sp · 📏 측정) → 🚧 문턱 기록 */ sc: edSc(t) };
    for (const [dk, k] of Object.entries(ks)) addG(G[dk][k] ||= grp(), t, r);
    rows.push({ at: om, nm: String(t.name || String(t.market).slice(4)).slice(0, 14), ln: ks.lane, d3: r.d[1], u3: r.u[1], s: r.s, pct: r2(+t.pct), why: String(t.thesis || '').replace(/\s+/g, ' ').slice(0, 40) });
  }
  const groups = {};
  for (const dk of Object.keys(G)) groups[dk] = Object.entries(G[dk]).map(([k, g]) => outG(k, g)).sort(worstFirst).slice(0, ED.gMax);
  let worst = null;
  for (const dk of Object.keys(groups)) for (const g of groups[dk]) if (g.n >= ED.minN && (!worst || worstFirst(g, worst) < 0)) worst = { dim: dk, ...g };
  const n = all.n;
  return { n, pend, mode, dip3: n ? Math.round(all.dip / n * 100) : 0, mae3: n ? r2(all.mae / n) : 0, mfe3: n ? r2(all.mfe / n) : 0, sl5: n ? Math.round(all.sl / n * 100) : 0,
    win: n ? Math.round(all.w / n * 100) : 0, net: n ? r2(all.net / n) : 0, groups, worst, rows: rows.sort((a, b) => a.d3 - b.d3).slice(0, ED.rows) };
}
const addsOf = () => { try { const a = load('deskAdd', null)?.adds; return new Set((Array.isArray(a) ? a : []).filter(x => x && !x.pend && x.id != null).map(x => String(x.id))); } catch { return new Set(); } };
let cache = null;
export function edSumC(cfg = {}, now = Date.now()) { // 서버 페이지에서 30초 묶음 (stSlice 가 자주 부름)
  if (cache && now - cache.at < 30e3 && cache.mode === cfg.mode) return cache.v;
  const v = edSum({ trades: J.trades(), cfg, now, adds: addsOf(), gl: (() => { try { return upGateLog(); } catch { return null; } })() });
  cache = { at: now, mode: cfg.mode, v };
  return v;
}
export const edDirty = () => { cache = null; };

// ── 폰으로 (숫자·정해진 이름만 · 작게)
const okK = { lane: k => !!LANE_KO[k], hour: k => /^\d\d~\d\d시$/.test(k), chase: k => ['추격 자리', '보통 자리'].includes(k), sp: k => ['0.1% 아래', '0.1~0.25%', '0.25% 넘음', SP_NONE].includes(k), sc: k => ['65 아래', '65~79', '80 이상', '코드 매수'].includes(k) };
export function edIn(x) {
  if (!x || typeof x !== 'object' || !x.groups || typeof x.groups !== 'object') return null;
  const i = (n, lo = -1e9, hi = 1e9) => (fin(+n) ? Math.max(lo, Math.min(hi, Math.round(+n))) : 0), f = (n, lim = 100) => (fin(+n) ? Math.max(-lim, Math.min(lim, r2(+n))) : 0);
  const g = dk => (Array.isArray(x.groups[dk]) ? x.groups[dk] : []).filter(o => okK[dk](String(o?.k))).slice(0, ED.gMax).map(o => ({ k: String(o.k), n: i(o.n, 0), win: i(o.win, 0, 100), net: f(o.net), dip: i(o.dip, 0, 100) }));
  const groups = Object.fromEntries(Object.keys(DIMS).map(dk => [dk, g(dk)]));
  const w = x.worst && DIMS[x.worst.dim] && okK[x.worst.dim](String(x.worst.k)) ? { dim: x.worst.dim, k: String(x.worst.k), n: i(x.worst.n, 0), win: i(x.worst.win, 0, 100), net: f(x.worst.net), dip: i(x.worst.dip, 0, 100) } : null;
  return { n: i(x.n, 0), pend: i(x.pend, 0), mode: ['live', 'hand', 'dry'].includes(x.mode) ? x.mode : 'dry', dip3: i(x.dip3, 0, 100), mae3: f(x.mae3), mfe3: f(x.mfe3), sl5: i(x.sl5, 0, 100), win: i(x.win, 0, 100), net: f(x.net),
    groups, worst: w, rows: (Array.isArray(x.rows) ? x.rows : []).slice(0, ED.rows).map(r => ({ at: i(r?.at, 0), nm: String(r?.nm || '').slice(0, 14), ln: LANE_KO[r?.ln] ? r.ln : 'meet', d3: f(r?.d3), u3: f(r?.u3), s: r?.s ? 1 : 0, pct: f(r?.pct), why: String(r?.why || '').slice(0, 40) })) };
}
const nameOf = (dim, k) => (dim === 'lane' ? laneKo(k) : dim === 'hour' ? `${k} 산 것` : dim === 'sc' ? `점수 ${k}` : dim === 'sp' ? (k === SP_NONE ? k : `호가 차이 ${k}`) : k);
export function edVerdict(s) {
  if (!s?.n) return '';
  if (!s.worst) return `아직 5건 넘는 칸이 없어요 (진단 ${s.n}건)`;
  return `가장 새는 곳: ${nameOf(s.worst.dim, s.worst.k)} · 3분 안 빠짐 ${s.worst.dip}% (${s.worst.n}건 · 평균 ${s.worst.net > 0 ? '+' : ''}${s.worst.net}%)`;
}
const pc = n => `${n > 0 ? '+' : ''}${n}%`;
// 📋 장치 현황판 한 줄
export function edLine(x) {
  const s = edIn(x); if (!s) return '';
  if (!s.n) return `🩺 매수 직후 진단: 아직 없음${s.pend ? ` (1분봉 받는 중 ${s.pend}건)` : ''}`;
  return `🩺 매수 직후 (7일 ${s.n}건): 3분 안 −0.3% 빠짐 ${s.dip3}% · MAE ${pc(s.mae3)} · MFE ${pc(s.mfe3)} · 5분 안 손절 ${s.sl5}%${s.worst ? ` · ${edVerdict(s)}` : ''}`;
}
// 📸 kit 줄 [상태, 숫자]
export function edKit(x) { const s = edIn(x); if (!s) return null; return [s.n ? `3분 빠짐 ${s.dip3}%` : '모으는 중', s.n ? `${s.n}건 · 5분 손절 ${s.sl5}% · ${edVerdict(s)}` : `대기 ${s.pend}건`]; }
export function edCardHtml(x, esc = s => String(s)) {
  const s = edIn(x); if (!s) return '<p class="empty">아직 기록이 없어요.</p>';
  if (!s.n) return `<p class="empty">지난 ${ED.days}일 진단된 거래가 없어요${s.pend ? ` (1분봉 받는 중 ${s.pend}건 · 1분에 2건씩)` : ''}${s.mode === 'dry' ? ' (연습 모드)' : ''}.</p>`;
  const head = `<div class="grid3"><div><span>3분 안 −0.3% 빠짐</span><b class="${s.dip3 >= 50 ? 'dn' : ''}">${s.dip3}%</b><span>${s.n}건${s.pend ? ` · 대기 ${s.pend}` : ''}</span></div><div><span>3분 평균 빠짐 / 오름</span><b><span class="dn">${esc(pc(s.mae3))}</span> / <span class="up">${esc(pc(s.mfe3))}</span></b><span>MAE / MFE</span></div><div><span>5분 안 손절</span><b>${s.sl5}%</b><span>승률 ${s.win}% · 평균 ${esc(pc(s.net))}</span></div></div>`;
  const tb = dk => (s.groups[dk].length ? `<h3>${esc(DIMS[dk])}별</h3><table class="sb"><tr><th>칸</th><th>건</th><th>승률</th><th>평균</th><th>3분 빠짐</th></tr>${s.groups[dk].map(g => `<tr${s.worst && s.worst.dim === dk && s.worst.k === g.k ? ' style="font-weight:bold"' : ''}><td>${esc(dk === 'lane' ? laneKo(g.k) : g.k)}</td><td>${g.n}</td><td>${g.win}%</td><td class="${g.net > 0 ? 'up' : g.net < 0 ? 'dn' : ''}">${esc(pc(g.net))}</td><td>${g.dip}%</td></tr>`).join('')}</table>` : '');
  const ls = s.rows.map(r => `<li>${esc(new Date(r.at + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' '))} ${esc(r.nm)} · ${esc(laneKo(r.ln))} · 3분 ${esc(pc(r.d3))}/${esc(pc(r.u3))}${r.s ? ' · 5분 안 손절' : ''} · 결과 ${esc(pc(r.pct))}${r.why ? ` · <small class="muted">${esc(r.why)}</small>` : ''}</li>`).join('');
  return head + `<p class="note"><b>${esc(edVerdict(s))}</b></p>` + ['lane', 'hour', 'chase', 'sp', 'sc'].map(tb).join('')
    + (ls ? `<details><summary>산 뒤 가장 많이 빠진 ${s.rows.length}건</summary><ul class="mini">${ls}</ul></details>` : '')
    + `<p class="note">산 값 기준 1분봉 (산 시각이 든 봉은 산 뒤 값만). 3분 빠짐 = 3분 안 −0.3% 이상 내려간 비율 · 표는 나쁜 칸 먼저. 기록만 하고 매매는 안 바꿔요${s.mode === 'dry' ? ' (연습 모드)' : ''}.</p>`;
}

// ── 엔진 고리 (main.js · 어떤 오류도 매매로 안 던짐)
export function edInstall(eng, o = {}) {
  if (!eng || eng.__edOn || typeof eng.tick !== 'function') return false;
  eng.__edOn = true;
  const grade = o.grade || (() => true), t0 = eng.tick;
  eng.tick = async function (...a) { try { return await t0.apply(this, a); } finally { try { if (grade() && !this.roOn) { edSpr(this).catch(() => {}); edTick(this).catch(() => {}); } } catch { /* 기록만 */ } } };
  return true;
}
// 1분에 2개: 산 뒤 6분 지난 보유·거래 → 1분봉 1번씩
export async function edTick(eng, now = Date.now()) {
  if (eng.__edBusy || now - (eng.__edAt || 0) < 60e3 || !eng.api?.candles) return null;
  eng.__edAt = now; eng.__edBusy = true;
  try {
    const v = edLoad(), mode = eng.cfg?.mode === 'live' ? 'live' : eng.cfg?.mode === 'hand' ? 'hand' : 'dry';
    const all = edTodo({ positions: eng.st?.positions || [], trades: J.trades(), v, now, mode, adds: addsOf() });
    const skip = all.filter(x => x.skip), due = all.filter(x => !x.skip).slice(0, ED.perMin);
    if (!due.length && !skip.length) return null;
    const got = skip.map(it => [it, null, true]); // 🔧 v228.92 첫 체결 값을 모르는 평균 단가 거래 → 받지 않고 끝냄 (대기로 안 남김)
    for (const it of due) {
      let p = null;
      try { const raw = await eng.api.candles(it.m, 1, ED.bars, kstTo(it.at + (ED.waitMin + 1) * 60e3)); if (Array.isArray(raw) && raw.length) p = edPath(normCandles(raw), it.e, it.at, it.sp); } catch { p = null; }
      got.push([it, p]);
    }
    const w = edLoad(); // 기다리는 동안 호가 기록(edSpr)이 들어왔을 수 있어 다시 읽고 합침
    for (const [it, p, sk] of got) {
      const o = w.r[it.key] || {}, keep = { ...(fin(o.spr) ? { spr: o.spr } : {}), ...(fin(o.e0) ? { e0: o.e0 } : {}), ...(Array.isArray(o.dep) ? { dep: o.dep } : {}) }; // 산 직후 호가·첫 체결 값·1호가 벽(🛠 v228.106)은 남김
      w.r[it.key] = p ? { ...keep, t: it.at, ...p } : { ...keep, t: it.at, x: sk ? ED.tries : it.n + 1, ...(sk ? { mix: 1 } : {}) };
    }
    edSave(w, now); cache = null;
    return due.length + skip.length;
  } finally { eng.__edBusy = false; }
}
// 산 직후 호가 차이: 새 보유가 보이면 (산 뒤 3분 안) 호가 1번 → 기록 spr (틱마다 보되 한 번에 2개 · 같은 보유는 한 번만)
export async function edSpr(eng, now = Date.now()) {
  if (eng.__edSpBusy || !eng.api?.orderbook) return null;
  const seen = eng.__edSpSeen ||= new Set();
  const due = (eng.st?.positions || []).filter(p => p?.market && p.id != null && !p.recon && !p.orphan && !seen.has(String(p.id)) && fin(+p.openedAt) && now - +p.openedAt >= 0 && now - +p.openedAt < ED.sprMin * 60e3).slice(0, ED.sprPer);
  if (!due.length) return null;
  eng.__edSpBusy = true;
  try {
    const got = [];
    for (const p of due) {
      seen.add(String(p.id));
      const e0 = +p.entry > 0 && !blended(p) ? +p.entry : null; // 🔧 v228.92 첫 체결 값 (나중 추가·나머지 매수로 평균이 바뀌기 전)
      let sp = null;
      try { const [ob] = (await eng.api.orderbook([p.market])) || []; const v = bookImbalance(ob)?.spreadPct; if (fin(v)) sp = r3(v); } catch { /* 모르면 '호가 기록 없음' */ }
      if (sp != null || e0 != null) got.push([String(p.id), +p.openedAt, sp, e0]);
    }
    if (seen.size > 200) { const a = [...seen].slice(-100); seen.clear(); a.forEach(k => seen.add(k)); }
    if (!got.length) return 0;
    const v = edLoad();
    for (const [k, at, sp, e0] of got) v.r[k] = { ...(v.r[k] || { t: at }), ...(sp != null ? { spr: sp } : {}), ...(e0 != null ? { e0 } : {}) };
    edSave(v, now); cache = null;
    return got.length;
  } finally { eng.__edSpBusy = false; }
}
// 🛠 v228.106 길이 산 순간 이미 읽은 호가를 바로 적음 (📦 그리드 등 · 산 뒤 3분 안 호가를 못 읽어도 '호가 기록 없음' 안 됨) · dep: 1호가 [매수벽 원, 매도벽 원]
export function edSprPut(id, openedAt, sp, o = {}) {
  if (id == null || !fin(+sp) || +sp < 0) return false;
  try {
    const v = edLoad(), k = String(id), x = v.r[k] || { t: fin(+openedAt) ? +openedAt : Date.now() };
    v.r[k] = { ...x, spr: r3(+sp), ...(Array.isArray(o.dep) && o.dep.every(d => fin(+d) && +d >= 0) ? { dep: o.dep.slice(0, 2).map(d => Math.round(+d)) } : {}), ...(fin(+o.e0) && +o.e0 > 0 && !fin(x.e0) ? { e0: +o.e0 } : {}) };
    edSave(v); cache = null;
    if (o.eng?.__edSpSeen) o.eng.__edSpSeen.add(k); // 같은 보유를 산 뒤 호가로 또 안 읽음
    return true;
  } catch { return false; }
}
