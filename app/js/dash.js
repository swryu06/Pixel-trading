// 📱 v174 화면 업그레이드 (보여 주기만 · 매매 판단은 하나도 안 바꿈 · AI 0원 · 새 요청 0)
//  🔮 이때 샀다면 · 📍 차트 매매 표시(이유) · 📈 자산 곡선 · 📅 손익 달력 · 💼 보유 코인 카드
//  index.html 은 안 건드리고 시작할 때 화면에 덧붙임 (다른 버전과 합치기 쉽게)
import * as S from './store.js';
import * as J from './journal.js';
import { SHRINK_FLOOR } from './store.js';
import { EXIT_LABEL } from './engine-rules.js';
import { roundTripPct, beLine, plNote } from './risk.js'; // 🔒 v228.66 plNote
import { SCALP } from './sim.js';
import { SKIP } from './backup.js';
import { sspPx } from './scalpsplit.js'; // 🔧 v226.26 고침 1: ✂ 카드 값 (싼 코인도 0원 아님)
import { tTag } from './shortid.js'; // 🧾 v226.11 검사: 번호 글자 한 곳 (서버는 ☁T-12)
// 🐘 v187 나눠 사기 보유 한 줄 (bigdca.js dcaHoldKo 와 같은 글 · 가벼운 화면 모듈이라 여기 둠)
// ✂ v226.26 스캘핑 나눠 사기: 실전으로 반만 샀고 나머지를 기다리는 중 (scalpsplit.js 와 같은 자리 값)
const sspHoldKo = (p, now = Date.now()) => (p?.ssp?.live && p.ssp.st === 'wait' && now < p.ssp.until ? ` · ✂ 반 들고 있음 · 나머지 ${sspPx(p.ssp.trig)}원 아래 대기 (${Math.max(1, Math.ceil((p.ssp.until - now) / 60e3))}분 남음)` : '');
const dcaHoldKo = p => (p?.dca ? ` · 🐘 나눠 사기 ${p.dca.filled || 1}/3 · 평균 ${Math.round(p.entry).toLocaleString()}원${p.dca.stop && p.dca.stop !== 'done' ? ' (더 안 삼)' : ''}` : '');

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KST = 9 * 3600e3;
export const kstDay = ms => new Date(ms + KST).toISOString().slice(0, 10);
export const kstHM = ms => new Date(ms + KST).toISOString().slice(11, 16);
const ms = v => (typeof v === 'number' ? v : Date.parse(v));
const won = n => Math.round(n || 0).toLocaleString('ko-KR');
const sg = (v, d = 2) => (v == null || !Number.isFinite(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(d));
const sgWon = v => (v > 0 ? '+' : v < 0 ? '−' : '') + won(Math.abs(v));
const cls = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
const modeOf = m => (m === 'live' || m === 'hand' ? m : 'dry');

// ── 📈 자산 곡선 ───────────────────────────────────────────────
// 저장: pt.eqsnap = [{ t, m(모드), c(누적 실현 손익), o(보유 평가 손익), a(그날 AI 비용), d(a 가 어느 날 값인지), e?(실전 빗썸 계좌 총액) }]
//  촘촘함: 2시간 안 전부 · 48시간 안 15분 · 35일 안 1시간 · 그 전은 하루 1개 · 최대 1500개 (백업에 들어감 · 키 없음)
export const EQ = { key: 'eqsnap', everyMin: 15, sameH: 6, fineH: 48, hourD: 35, get max() { return S.room(1500, 4000); }, floor: 400 }; // 💽 v180 큰 저장소면 4000
SHRINK_FLOOR[EQ.key] ??= EQ.floor; // 💾 폰이 꽉 차도 400개(약 2주) 밑으로는 안 줄임 (store.js 를 안 건드리고 여기서 등록)
for (const k of ['iftrail', 'dashUi']) SKIP.add(k); // 🔮 가격 흔적(다시 쌓임) · 화면 탭 기억은 백업에 안 넣음 (backup.js 를 안 건드리고 등록)
export function compactSnaps(list, now = Date.now()) {
  const keep = [], seen = new Set();
  const arr = (Array.isArray(list) ? list : []).filter(x => x && Number.isFinite(x.t)).sort((a, b) => a.t - b.t);
  // 뒤(최신)부터: 칸마다 마지막 것만
  for (let i = arr.length - 1; i >= 0; i--) {
    const x = arr[i], age = now - x.t;
    const slot = age <= 2 * 3600e3 ? 'r' + x.t : age <= EQ.fineH * 3600e3 ? 'f' + Math.floor(x.t / (EQ.everyMin * 60e3)) : age <= EQ.hourD * 86400e3 ? 'h' + Math.floor(x.t / 3600e3) : 'd' + kstDay(x.t);
    const k = (x.m || 'dry') + slot;
    if (seen.has(k)) continue;
    seen.add(k); keep.push(x);
  }
  return keep.reverse().slice(-EQ.max);
}
// 지금 값을 넣을까? (15분마다 · 실현 손익이 바뀌면 바로 · 값이 그대로면 6시간마다만)
export function snapDue(last, cur, now = Date.now()) {
  if (!last || last.m !== cur.m) return true;
  if (Math.round(last.c) !== Math.round(cur.c)) return true;
  if (now - last.t < EQ.everyMin * 60e3) return false;
  const same = Math.round(last.o) === Math.round(cur.o) && Math.round(last.a || 0) === Math.round(cur.a || 0);
  return !same || now - last.t >= EQ.sameH * 3600e3;
}
export function addSnap(list, cur, now = Date.now()) {
  const l = Array.isArray(list) ? list : [];
  const last = [...l].reverse().find(x => x.m === cur.m);
  if (!snapDue(last, cur, now)) return null;
  return compactSnaps([...l, { ...cur, t: now }], now);
}
// 저장 순간의 AI 비용: 그날(한국 시각) 값일 때만 (엔진이 멈춘 채 자정을 넘기면 어제 값이 남아 있음 → 0)
export const snapAi = s => (s?.a > 0 && (s.d == null || s.d === kstDay(s.t)) ? s.a : 0);
// 날마다 AI 비용: 저장된 직원별 비용(30일) · 기록 안 그날 값 중 큰 쪽
export function dayAiMap(snaps = [], aicost = {}) {
  const out = {};
  for (const [d, m] of Object.entries(aicost || {})) out[d] = Object.values(m || {}).reduce((a, k) => a + (+k || 0), 0);
  for (const s of snaps) { const a = snapAi(s); if (a > 0) { const d = kstDay(s.t); out[d] = Math.max(out[d] || 0, a); } }
  return out;
}
// 점들: 끝난 거래 시점(일지로 거꾸로 셈) + 저장한 순간들. pnl = 누적 실현 + 보유 평가, net = pnl − 곡선 시작 뒤 AI 비용
//  cNow: 지금 누적 실현 손익 (엔진 cumOf) · oNow: 지금 보유 평가 손익 (null = 시세가 아직 없음 → 앞 저장 값을 이어 씀)
export function equitySeries({ trades = [], snaps = [], mode = 'dry', cNow = 0, oNow = 0, aicost = {}, now = Date.now(), base = 0 } = {}) {
  const md = modeOf(mode);
  const ts = trades.filter(t => modeOf(t.mode) === md && Number.isFinite(t.pnl) && Number.isFinite(ms(t.at))).sort((a, b) => ms(a.at) - ms(b.at));
  const sn = snaps.filter(s => modeOf(s.m) === md && Number.isFinite(s.t) && s.t <= now).sort((a, b) => a.t - b.t);
  const pts = [];
  // 거래 점: 그 거래 뒤 실현 = 지금 누적 − 그 뒤 거래 합 (일지 1000건 전 거래도 누적에 들어 있어 맞음)
  //  저장 순간이 시작된 뒤 거래는 저장(실현이 바뀌면 1분 안에 저장)이 이미 잡으므로 점을 안 찍음 (평가 손익 없이 찍히면 곡선이 튐)
  const snap0 = sn.length ? sn[0].t : Infinity;
  let after = 0;
  for (let i = ts.length - 1; i >= 0; i--) { if (ms(ts[i].at) < snap0) pts.push({ t: ms(ts[i].at), r: cNow - after, o: null, k: 'trade' }); after += ts[i].pnl; }
  if (ts.length && ms(ts[0].at) < snap0) pts.push({ t: ms(ts[0].at) - 60e3, r: cNow - after, o: null, k: 'start' });
  for (const s of sn) pts.push({ t: s.t, r: s.c, o: s.o || 0, k: 'snap', e: s.e });
  pts.push({ t: now, r: cNow, o: Number.isFinite(oNow) ? oNow : null, k: 'now' });
  pts.sort((a, b) => a.t - b.t || (a.k === 'snap') - (b.k === 'snap'));
  // 평가 손익: 저장 순간 값, 거래 점은 바로 앞 저장 순간 값을 이어 씀 (거래로 끝난 코인 몫은 뺄 수 없어 0으로)
  let lastO = 0;
  const day = dayAiMap(sn, aicost);
  for (const p of pts) { if (p.o == null) p.o = p.k === 'trade' ? 0 : lastO; else lastO = p.o; }
  // AI 비용 누적: 곡선 첫날부터 (그 전날까지 날 합 + 그날은 그 시각까지 본 값) · 시간 순으로 한 번만 훑음
  const d0 = kstDay(pts[0].t), days = Object.keys(day).filter(d => d >= d0).sort();
  const snapA = sn.map(s => [s.t, kstDay(s.t), snapAi(s)]), dNow = kstDay(now);
  let di = 0, sum = 0, si = 0, curD = '', curA = 0;
  for (const p of pts) {
    const d = kstDay(p.t);
    while (di < days.length && days[di] < d) sum += day[days[di++]];
    if (d !== curD) { curD = d; curA = 0; }
    while (si < snapA.length && snapA[si][0] <= p.t) { const [, sd, v] = snapA[si++]; if (sd === d) curA = Math.max(curA, v); }
    const a = p.t >= now - 1 && d === dNow ? Math.max(curA, day[d] || 0) : curA;
    p.pnl = Math.round(p.r + p.o); p.ai = Math.round(sum + a); p.eq = base + p.pnl; p.net = base + p.pnl - p.ai;
  }
  return pts.map(({ t, pnl, ai, eq, net, k, e }) => ({ t, pnl, ai, eq, net, k, ...(e ? { e } : {}) }));
}
// 범위 자르기: 시작 시각 바로 앞 값을 첫 점으로 이어 붙임
export const RANGES = [['1d', '1일', 1], ['7d', '7일', 7], ['30d', '30일', 30], ['all', '전체', 0]];
export function sliceRange(pts, key = '7d', now = Date.now()) {
  const r = RANGES.find(x => x[0] === key) || RANGES[1];
  if (!r[2] || !pts.length) return pts.slice();
  const from = now - r[2] * 86400e3, before = pts.filter(p => p.t < from).at(-1), inn = pts.filter(p => p.t >= from);
  return before ? [{ ...before, t: from }, ...inn] : inn;
}
// 최대 낙폭: 앞선 최고 자산에서 가장 많이 내려간 폭 (원 · %)
export function maxDrawdown(pts, k = 'eq') {
  let peak = -Infinity, pT = null, dd = 0, ddPct = 0, at = null, from = null;
  for (const p of pts) {
    const v = p[k]; if (!Number.isFinite(v)) continue;
    if (v > peak) { peak = v; pT = p.t; }
    const d = peak - v;
    if (d > dd) { dd = d; ddPct = peak > 0 ? d / peak * 100 : 0; at = p.t; from = pT; }
  }
  return { krw: Math.round(dd), pct: +ddPct.toFixed(2), from, at };
}
export function rangeSummary(pts) {
  if (!pts.length) return null;
  const a = pts[0], b = pts.at(-1), dd = maxDrawdown(pts);
  return { pnl: b.pnl - a.pnl, ai: b.ai - a.ai, net: (b.pnl - a.pnl) - (b.ai - a.ai), eq: b.eq, pct: a.eq > 0 ? +((b.eq / a.eq - 1) * 100).toFixed(2) : null, dd };
}

// ── 📅 손익 달력 ───────────────────────────────────────────────
// 한 달 칸: 일요일 시작 · 날마다 손익(수수료 포함 실현) · 거래 수 · 이긴 수 · AI 비용
export function monthCells(trades, mode, ym, aicost = {}) {
  const md = modeOf(mode), [y, m] = ym.split('-').map(Number);
  const first = Date.UTC(y, m - 1, 1), nDays = new Date(Date.UTC(y, m, 0)).getUTCDate(), lead = new Date(first).getUTCDay();
  const by = {};
  for (const t of trades) {
    if (modeOf(t.mode) !== md || !Number.isFinite(t.pnl) || !Number.isFinite(ms(t.at))) continue;
    const d = kstDay(ms(t.at)); if (d.slice(0, 7) !== ym) continue;
    const o = (by[d] ||= { pnl: 0, n: 0, win: 0 }); o.pnl += t.pnl; o.n++; if (t.pnl > 0) o.win++;
  }
  const days = [];
  for (let i = 1; i <= nDays; i++) {
    const d = `${ym}-${String(i).padStart(2, '0')}`, o = by[d] || { pnl: 0, n: 0, win: 0 };
    const ai = Math.round(Object.values(aicost?.[d] || {}).reduce((a, k) => a + (+k || 0), 0));
    days.push({ d, day: i, pnl: Math.round(o.pnl), n: o.n, win: o.win, ai, ...(o.n ? { wr: Math.round(o.win / o.n * 100) } : {}) }); // 📅 v228.18 그날 승률 (이긴 수 ÷ 거래 수 · 수수료 포함 손익 > 0 = 이김)
  }
  const traded = days.filter(x => x.n);
  const maxAbs = Math.max(1, ...traded.map(x => Math.abs(x.pnl)));
  for (const x of days) x.lv = x.n ? Math.min(4, Math.max(1, Math.ceil(Math.abs(x.pnl) / maxAbs * 4))) : 0;
  const nAll = traded.reduce((a, x) => a + x.n, 0), wAll = traded.reduce((a, x) => a + x.win, 0);
  return { ym, lead, days, total: days.reduce((a, x) => a + x.pnl, 0), n: nAll, win: wAll, ...(nAll ? { wr: Math.round(wAll / nAll * 100) } : {}), up: traded.filter(x => x.pnl > 0).length, dn: traded.filter(x => x.pnl < 0).length, ai: days.reduce((a, x) => a + x.ai, 0) };
}
export const shiftMonth = (ym, k) => { const [y, m] = ym.split('-').map(Number), d = new Date(Date.UTC(y, m - 1 + k, 1)); return d.toISOString().slice(0, 7); };
// 그날 거래 목록 (시각 · 코인 · 손익 % · 이유)
export function dayTrades(trades, mode, d) {
  const md = modeOf(mode);
  return trades.filter(t => modeOf(t.mode) === md && Number.isFinite(ms(t.at)) && kstDay(ms(t.at)) === d).sort((a, b) => ms(a.at) - ms(b.at))
    .map(t => ({ hm: kstHM(ms(t.at)), name: t.name || String(t.market || '').replace('KRW-', ''), no: t.no, pct: t.pct, pnl: t.pnl, why: EXIT_LABEL[t.why] || t.why || '', via: J.ENTRY_LABEL[t.via] || '', hold: t.holdMin }));
}

// ── 🔮 이때 샀다면 ─────────────────────────────────────────────
// 회의 점수판 줄(TEAM) 중 최근 것: 같은 코인 60분 안은 한 번으로 · 산 것(그 뒤 2시간 안 실제로 삼) / 안 산 것
//  지금 = (지금가 ÷ 회의 가격 − 1) − 왕복 비용 · 규칙대로 = 그때 추천 손절·목표·20분 점검·60분으로 판 값(xr, 비용 뺌)
// 🔀 v175 합침: 회의 후보 10 중 AI 직원이 안 본 줄(ai0 · 코드 점수만 · 회의·토론·매수 안 함)은 회의 ● · 🔮 · 가격 흔적에서 뺌
export const teamRow = p => S.isEvidenceTeam(p);
export const IFB = { hours: 24, clusterMin: 60, boughtMin: 120, max: 12, trailMin: 5, trailH: 12, trailMk: 40 };
export function ifBoughtRows({ preds = [], trades = [], positions = [], priceOf = () => 0, trail = {}, now = Date.now(), cfgRt = 0, hours = IFB.hours, cfg = {} } = {}) {
  const rows = preds.filter(p => teamRow(p) && p.price > 0 && now - ms(p.at) <= hours * 3600e3 && ms(p.at) <= now).sort((a, b) => ms(a.at) - ms(b.at));
  const cl = [];
  for (const p of rows) {
    const t = ms(p.at), c = cl.find(x => x.market === p.market && t - x.last <= IFB.clusterMin * 60e3);
    if (c) { c.last = t; c.n++; c.best = Math.max(c.best, p.total ?? -99); continue; }
    cl.push({ market: p.market, name: p.name || p.market.replace('KRW-', ''), p, at: t, last: t, n: 1, best: p.total ?? -99 });
  }
  const opened = [
    ...trades.map(t => ({ market: t.market, t: Number.isFinite(ms(t.opened)) ? ms(t.opened) : ms(t.at) - (t.holdMin || 0) * 60e3, pct: t.pct, done: true })),
    ...positions.map(p => ({ market: p.market, t: p.openedAt, pct: null, done: false, pos: p })),
  ];
  // 산 것: 그 매수 바로 앞(2분 여유) 묶음 하나에만 붙임 (뒤 묶음 매수를 앞 묶음이 가져가지 않게)
  const owner = o => cl.filter(c => c.market === o.market && c.at - 2 * 60e3 <= o.t).sort((a, b) => b.at - a.at)[0];
  const buys = new Map();
  for (const o of opened) { const c = owner(o); if (c && o.t <= c.last + IFB.boughtMin * 60e3 && !buys.has(c)) buys.set(c, o); }
  return cl.map(c => {
    const p = c.p, rt = Number.isFinite(p.rt) ? p.rt : cfgRt;
    const buy = buys.get(c);
    const px = priceOf(c.market);
    const nowPct = px > 0 ? +((px / p.price - 1) * 100 - rt).toFixed(2) : null;
    const age = now - c.at;
    const rule = Number.isFinite(p.xr) ? p.xr : null, ruleWait = p.xr === null && Number.isFinite(p.sp) && age < J.XR.maxAgeH * 3600e3;
    let real = null;
    if (buy?.done) real = buy.pct;
    else if (buy?.pos && px > 0) real = holdView(buy.pos, px, cfg, now).net; // 보유 중: 💼 보유 코인 카드와 같은 값 (실제 수수료만 뺌)
    const spark = sparkPts(trail[c.market], c.at, p.price, now, px);
    return { market: c.market, name: c.name, at: c.at, n: c.n, price: p.price, total: p.total, need: p.need, verdict: p.verdict, bought: !!buy, held: !!buy && !buy.done, real, nowPct, rule, ruleWait, rt, spark };
  }).sort((a, b) => b.at - a.at);
}
// 미니 선: 회의 가격 0% 에서 시작 · 저장한 5분 가격 · 지금 (% 값만)
//  회의 뒤 첫 가격이 20분 넘게 비면(앱이 꺼졌거나 12시간 흔적 밖) 없는 움직임을 직선으로 그리지 않게 선을 안 그림
export function sparkPts(trail, at, price, now, px) {
  const out = [[at, 0]];
  for (const [t, v] of trail || []) if (t > at && t <= now && v > 0) out.push([t, (v / price - 1) * 100]);
  if (px > 0) out.push([now, (px / price - 1) * 100]);
  if (out.length < 2 || out[1][0] - at > 4 * IFB.trailMin * 60e3) return [];
  return out;
}
export function ifSummary(rows) {
  const avg = xs => (xs.length ? +(xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(2) : null);
  const nw = rows.map(r => r.nowPct).filter(Number.isFinite), ru = rows.map(r => r.rule).filter(Number.isFinite);
  return { n: rows.length, now: avg(nw), nNow: nw.length, rule: avg(ru), nRule: ru.length };
}
// 가격 흔적: 최근 회의 코인만 5분마다 · 12시간 · 40코인까지 (새 요청 없이 이미 받은 시세에서)
export function trailAdd(trail, markets, priceOf, now = Date.now()) {
  const out = {};
  for (const [m, xs] of Object.entries(trail || {})) {
    const kept = (xs || []).filter(([t]) => now - t <= IFB.trailH * 3600e3);
    if (kept.length) out[m] = kept;
  }
  for (const m of markets) {
    const px = priceOf(m); if (!(px > 0)) continue;
    const xs = (out[m] ||= []);
    if (!xs.length || now - xs.at(-1)[0] >= IFB.trailMin * 60e3 - 5e3) xs.push([now, +px.toPrecision(8)]);
  }
  const ks = Object.keys(out).sort((a, b) => (out[b].at(-1)?.[0] || 0) - (out[a].at(-1)?.[0] || 0));
  for (const k of ks.slice(IFB.trailMk)) delete out[k];
  return out;
}

// ── 📍 차트 매매 표시 ───────────────────────────────────────────
// 회의 ●(같은 코인 60분 안은 한 번 · 🔮 와 같은 묶음) · 매수 ▲(가격) · 매도 ▼(수익률) · 누르면 한 줄 이유
//  ● 색: 묶음 안에 매수 판정이 한 번이라도 있으면 초록 (🗜 압축 풀림 노란 점과 헷갈리지 않게) · 아니면 회색
const barOf = (t, unit) => { const s = Math.floor((t + KST) / 1000); return s - s % (unit * 60); };
const fmtP = v => (v >= 1000 ? Math.round(v).toLocaleString('ko-KR') : v >= 10 ? (+v).toFixed(2) : v >= 1 ? (+v).toFixed(3) : String(+(+v).toPrecision(4)));
const VERD = { BUY: '매수', HOLD: '관망', AVOID: '회피', UP: '오름', DOWN: '내림', FLAT: '보합' };
export function chartEvents({ trades = [], preds = [], held = [], market, unit = 5, from = 0, to = Infinity, colors = {} } = {}) {
  const C = { up: '#ff5a6e', dn: '#5c9bff', buy: '#d99a00', meet: '#a9aec8', meetBuy: '#5ee07a', ...colors };
  const out = [], inR = s => s >= from && s <= to;
  // 회의 ●: TEAM 줄 · 같은 회의의 도현(ZEN)·승우(ACE) 판정을 같이
  const mine = preds.filter(p => p?.market === market && Number.isFinite(ms(p.at)));
  const team = mine.filter(teamRow).sort((a, b) => ms(a.at) - ms(b.at));
  const cl = [];
  for (const p of team) { // 🔮 이때 샀다면과 같은 묶음: 앞 회의에서 60분 안이면 이어 붙임
    const t = ms(p.at), c = cl.at(-1);
    if (c && t - c.last <= IFB.clusterMin * 60e3) { c.last = t; c.all.push(p); } else cl.push({ at: t, last: t, all: [p] });
  }
  for (const c of cl) {
    const s = barOf(c.at, unit); if (!inR(s)) continue;
    const p = c.all.find(q => q.verdict === 'BUY') || c.all[0], t = ms(p.at); // 매수 판정이 있으면 그 회의 이유를 보여 줌
    const z = mine.find(q => q.src === 'ZEN' && q.at === p.at), a = mine.find(q => q.src === 'ACE' && q.at === p.at);
    const go = p.verdict === 'BUY';
    const why = `● ${kstHM(t)} 회의 · 점수 ${sg(p.total, 1)} (기준 ${p.need ?? '—'}) → ${VERD[p.verdict] || p.verdict || '—'}${z ? ` · 다인 ${VERD[z.verdict] || z.verdict}${z.conf ? ' ' + z.conf : ''}` : ''}${a ? ` · 승우 ${VERD[a.verdict] || a.verdict}${a.conf ? ` · 매수 확신 ${a.conf}%` : ''}` : ''}${Number.isFinite(p.xr) ? ` · 규칙대로 팔았다면 ${sg(p.xr)}%` : ''}${c.all.length > 1 ? ` · 60분 안 회의 ${c.all.length}번` : ''}`;
    out.push({ m: { time: s, position: 'belowBar', color: go ? C.meetBuy : C.meet, shape: 'circle', size: 0.5, text: '' }, why, kind: 'meet' });
  }
  for (const p of held || []) {
    if (p?.market !== market || !p.openedAt) continue;
    const s = barOf(p.openedAt, unit); if (!inR(s)) continue;
    out.push({ m: { time: s, position: 'belowBar', color: C.buy, shape: 'arrowUp', text: fmtP(p.entry) }, why: `▲ ${kstHM(p.openedAt)} 매수 ${fmtP(p.entry)}원 (보유 중)${p.via ? ` · ${J.ENTRY_LABEL[p.via] || p.via}` : ''}${p.thesis ? ` · ${String(p.thesis).slice(0, 60)}` : ''}`, kind: 'buy' });
  }
  for (const t of trades) {
    if (t?.market !== market || !t.at) continue;
    const end = ms(t.at), start = Number.isFinite(ms(t.opened)) ? ms(t.opened) : end - (t.holdMin || 0) * 60e3;
    const bs = barOf(start, unit), be = barOf(end, unit);
    if (inR(bs)) out.push({ m: { time: bs, position: 'belowBar', color: C.buy, shape: 'arrowUp', text: t.entry ? fmtP(t.entry) : '매수' }, why: `▲ ${kstHM(start)} 매수${t.entry ? ` ${fmtP(t.entry)}원` : ''}${t.via ? ` · ${J.ENTRY_LABEL[t.via] || t.via}` : ''}${t.thesis ? ` · ${String(t.thesis).slice(0, 60)}` : ''}`, kind: 'buy' });
    if (inR(be)) out.push({ m: { time: be, position: 'aboveBar', color: (t.pnl ?? 0) >= 0 ? C.up : C.dn, shape: 'arrowDown', text: `${sg(t.pct)}%` }, why: `▼ ${kstHM(end)} ${EXIT_LABEL[t.why] || t.why || '매도'} ${sg(t.pct)}% (${sgWon(t.pnl || 0)}원 · 비용 뺌)${t.exit ? ` · ${fmtP(t.exit)}원` : ''} · ${t.holdMin ?? '—'}분 보유`, kind: 'sell' });
  }
  return out.sort((a, b) => a.m.time - b.m.time);
}
// 누른 곳의 표시 이유: 화면 좌표를 알면 손가락 폭(가로 ±hitPx)에서 가장 가까운 봉의 표시 · 모르면 누른 봉 ±1봉
export const HIT_PX = 16;
export function eventsAt(evs, time, unit = 5, { x, xOf, hitPx = HIT_PX } = {}) {
  if (Number.isFinite(x) && typeof xOf === 'function') {
    let best = null, bd = Infinity;
    for (const e of evs) { const ex = xOf(e.m.time); if (!Number.isFinite(ex)) continue; const d = Math.abs(ex - x); if (d < bd) { bd = d; best = e.m.time; } }
    if (best != null && bd <= hitPx) return evs.filter(e => e.m.time === best);
    if (best != null) return [];
  }
  if (!Number.isFinite(time)) return [];
  const exact = evs.filter(e => e.m.time === time);
  if (exact.length) return exact;
  const near = evs.filter(e => Math.abs(e.m.time - time) <= unit * 60);
  return near;
}

// ── 💼 보유 코인 카드 ───────────────────────────────────────────
// 지금 수익률 · 손절~목표 사이 지금 가격 막대 · 들고 있는 시간 / 시간 한도 · 지금 걸린 매도 규칙 (위치 값을 바꾸지 않음)
export function holdView(p, px, cfg = {}, now = Date.now(), minutesLeft = null) {
  const cur = px > 0 ? px : p.entry, fee = cfg.feePct ?? 0.04;
  const pct = (cur / p.entry - 1) * 100;
  const net = ((p.qty * cur * (1 - fee / 100) - p.cost + (p.partPnl || 0)) / (p.origCost || p.cost || 1)) * 100;
  const lo = Math.min(p.stop, cur), hi = Math.max(p.target || cur, cur);
  const span = hi - lo || 1, posOf = v => Math.max(0, Math.min(1, (v - lo) / span));
  const heldMin = Math.max(0, Math.floor((now - (p.openedAt || now)) / 60e3) || 0);
  let limit = null, rule = '';
  const R = p.entry - (p.initStop || p.stop);
  if (p.scalp) {
    limit = p.maxMin || SCALP.maxMin;
    const { be } = beLine(p, cfg);
    if (p.big4?.sw) rule = p.big4.c24 ? `🌊 스윙 · ${p.big4.c24 === 1 ? '24시간 뒤 +1% 안 되면 정리 · ' : ''}최대 72시간` : `🌊 스윙 · 목표 +${p.big4.tp}% · 최대 72시간`; else if (p.big4) rule = `🐘 4시간 계획 · 목표 +${p.big4.tp}% · +${p.big4.be ?? 0.6}% 넘으면 본전${p.beDone ? ' (🛟 본전 보호 중)' : ''} · ${limit}분 정리${dcaHoldKo(p)}`; // 🔧 v186 검사: 20분 점검·BE+ 없음 · 🐘 v187 나눠 사기 몇 차 · 평균
    else if (p.ran) rule = `🏃 목표 넘어 더 들고 감 · 최고가에서 빠지면 팖`;
    else if (p.checked) rule = `📈 점검 통과 · 최고가 −${+(p.trailPct || 0.5).toFixed(2)}% 추적`;
    else if (p.extendUntil && now < p.extendUntil) rule = `⏳ ${Math.ceil((p.extendUntil - now) / 60e3)}분 더 보기`;
    else if (heldMin < SCALP.checkMin) rule = `⏱ ${SCALP.checkMin - heldMin}분 뒤 20분 점검 (${(p.keepPct ?? SCALP.keepPct) > 0 ? `+${p.keepPct ?? SCALP.keepPct}%` : (p.keepPct ?? SCALP.keepPct) < 0 ? `${p.keepPct}%` : '본전'} 못 넘으면 정리)${p.stop >= be - 1e-9 ? ' · 🛟 본전 보호 중' : ''}`;
    else rule = '⏱ 20분 점검 중';
    rule += sspHoldKo(p, now); // ✂ v226.26
  } else {
    limit = cfg.timeStopMin > 0 ? cfg.timeStopMin : null;
    if (p.partialDone) rule = `📈 절반 익절 뒤 최고가 −${+(p.trailPct || 1.5).toFixed(2)}% 추적`;
    else if (p.stop >= p.entry) rule = '🛟 본전 보호 중 · 목표 대기';
    else if (limit) rule = `⏱ ${limit}분 넘어 0.5R(${fmtP(p.entry + 0.5 * R)}원) 못 가면 ${cfg.meetOne === 'on' ? '매도 회의' : '시간 손절'}`;
    else rule = '손절 · 목표 기다림';
  }
  { const pn = plNote(p, cfg); if (pn) rule += ` · ${pn}`; } // 🔒 v228.66 보유 이익 잠금
  if (p.mode === 'hand') rule = '✋ 직접 주문 · 신호 오면 빗썸 앱에서 팔기';
  if (p.sellAsk) rule = `🚨 지금 팔기 (${EXIT_LABEL[p.sellAsk.why] || p.sellAsk.why})`;
  if (p.exitFail?.alarmAt) rule = '🚨 손절 매도가 안 됨 · 빗썸 앱 확인';
  if (minutesLeft != null && minutesLeft >= 0 && (limit == null || minutesLeft < limit - heldMin)) rule += ` · 반납까지 ${minutesLeft}분`;
  return {
    name: p.name || p.market.replace('KRW-', ''), market: p.market, pct: +pct.toFixed(2), net: +net.toFixed(2), krw: Math.round(p.qty * cur * (1 - fee / 100) - p.cost + (p.partPnl || 0)),
    cur, entry: p.entry, stop: p.stop, target: p.target, at: posOf(cur), entryAt: posOf(p.entry), stopAt: posOf(p.stop), targetAt: posOf(p.target || hi),
    toStop: +((cur / p.stop - 1) * 100).toFixed(2), toTarget: p.target ? +((p.target / cur - 1) * 100).toFixed(2) : null,
    heldMin, limit, timeFrac: limit ? Math.min(1, heldMin / limit) : null, rule, ran: !!p.ran,
  };
}

// ── 시세가 새것인지 ─────────────────────────────────────────────
// 보유 코인(그 모드) 시세를 모두 최근 2분 안에 받았을 때만 평가 손익을 믿음 (앱을 막 켜면 시세가 비어 산 가격으로 셈 → 곡선이 튐)
export const PX_FRESH_MS = 120e3;
export function pricesFresh(positions = [], mode, seen = {}, prices = {}, now = Date.now(), maxMs = PX_FRESH_MS) {
  return (positions || []).filter(p => modeOf(p.mode || mode) === modeOf(mode)).every(p => prices[p.market] > 0 && now - (seen[p.market] || 0) <= maxMs);
}
// engine.prices 에 값이 들어온 시각을 따로 적음 (엔진 코드를 안 바꾸고 · 값은 그대로)
export function watchPrices(engine, clock = Date.now) {
  const seen = {};
  if (!engine || !engine.prices || typeof Proxy !== 'function') return seen;
  const raw = engine.prices;
  for (const k of Object.keys(raw)) seen[k] = 0;
  engine.prices = new Proxy(raw, { set(o, k, v) { o[k] = v; if (+v > 0) seen[k] = clock(); return true; } });
  return seen;
}

// ── 그리기 (SVG · 화면용) ───────────────────────────────────────
export function sparkSvg(pts, w = 84, h = 26) {
  if (!pts || pts.length < 2) return `<svg class="spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"><line x1="0" y1="${h / 2}" x2="${w}" y2="${h / 2}" class="z"/></svg>`;
  const t0 = pts[0][0], t1 = pts.at(-1)[0] || t0 + 1, vs = pts.map(p => p[1]);
  const lo = Math.min(0, ...vs), hi = Math.max(0, ...vs), sp = hi - lo || 1;
  const X = t => ((t - t0) / ((t1 - t0) || 1)) * (w - 2) + 1, Y = v => h - 2 - ((v - lo) / sp) * (h - 4);
  const d = pts.map(([t, v], i) => `${i ? 'L' : 'M'}${X(t).toFixed(1)},${Y(v).toFixed(1)}`).join('');
  const end = vs.at(-1);
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"><line x1="0" y1="${Y(0).toFixed(1)}" x2="${w}" y2="${Y(0).toFixed(1)}" class="z"/><path d="${d}" class="${end >= 0 ? 'u' : 'd'}"/><rect x="${(X(t1) - 2).toFixed(1)}" y="${(Y(end) - 2).toFixed(1)}" width="4" height="4" class="${end >= 0 ? 'u' : 'd'}f"/></svg>`;
}
export function equitySvg(pts, w = 340, h = 150) {
  if (!pts || pts.length < 2) return '<p class="empty">아직 점이 모자라요. 거래가 끝나거나 15분이 지나면 쌓여요.</p>';
  const t0 = pts[0].t, t1 = pts.at(-1).t || t0 + 1;
  const vs = pts.flatMap(p => [p.eq, p.net]);
  let lo = Math.min(...vs), hi = Math.max(...vs); if (hi - lo < 1) { hi += 1; lo -= 1; }
  const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
  const L = 4, Rr = w - 4, T = 8, B = h - 16;
  const X = t => L + ((t - t0) / ((t1 - t0) || 1)) * (Rr - L), Y = v => B - ((v - lo) / (hi - lo)) * (B - T);
  // 계단선 (자산은 거래 순간에 바뀜 → 픽셀 계단)
  const step = k => pts.map((p, i) => (i ? `H${X(p.t).toFixed(1)}V${Y(p[k]).toFixed(1)}` : `M${X(p.t).toFixed(1)},${Y(p[k]).toFixed(1)}`)).join('');
  const base = pts[0].eq, dd = maxDrawdown(pts);
  const ddSeg = dd.krw > 0 && dd.from != null ? `<rect x="${X(dd.from).toFixed(1)}" y="${T}" width="${Math.max(2, X(dd.at) - X(dd.from)).toFixed(1)}" height="${B - T}" class="ddz"/>` : '';
  const fmtK = v => { const a = Math.abs(v); return (v < 0 ? '−' : '') + (a >= 1e8 ? (a / 1e8).toFixed(2) + '억' : a >= 1e4 ? Math.round(a / 1e4).toLocaleString('ko-KR') + '만' : won(a)); };
  const lab = t => (t1 - t0 > 2 * 86400e3 ? kstDay(t).slice(5).replace('-', '/') : kstHM(t));
  return `<svg class="eqsvg" viewBox="0 0 ${w} ${h}" role="img" aria-label="자산 곡선">${ddSeg}`
    + `<line x1="${L}" y1="${Y(base).toFixed(1)}" x2="${Rr}" y2="${Y(base).toFixed(1)}" class="b0"/>`
    + `<path d="${step('net')}" class="net"/><path d="${step('eq')}" class="eq ${pts.at(-1).eq >= base ? 'u' : 'd'}"/>`
    + `<text x="${L + 2}" y="${T + 9}" class="lb">${fmtK(hi - pad)}</text><text x="${L + 2}" y="${B - 3}" class="lb">${fmtK(lo + pad)}</text>`
    + `<text x="${L}" y="${h - 3}" class="lb">${lab(t0)}</text><text x="${Rr}" y="${h - 3}" class="lb" text-anchor="end">${lab(t1)}</text></svg>`;
}

// ── 화면 붙이기 ────────────────────────────────────────────────
export function setupDash({ engine, doc = globalThis.document, now0 = Date.now } = {}) {
  if (!doc?.querySelector) return { tick() {} };
  const mk = (tag, attrs = {}, html = '') => { const el = doc.createElement(tag); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v); el.innerHTML = html; return el; };
  const ui = S.load('dashUi', {}) || {};
  const st = { range: ui.range || '7d', ym: '', day: '', ifTab: ui.ifTab || 'no' };
  const saveUi = () => S.save('dashUi', { range: st.range, ifTab: st.ifTab });
  // 사무실: 판정 상자(·관망 이유) 아래 💼 보유 코인 카드
  const hold = mk('div', { id: 'holdcards', class: 'holdcards hide' });
  const anchor = doc.getElementById('v-why') || doc.querySelector('#tab-office .verdict');
  anchor?.after(hold);
  // 트레이딩 탭: 오늘·누적 아래 📈 자산 곡선 · 📅 손익 달력 / 최근 분석 후보 아래 🔮 이때 샀다면
  const today = doc.getElementById('today')?.closest('.card');
  const eqCard = mk('div', { class: 'px card dash', id: 'eqcard-box' }, '<h2>📈 자산 곡선</h2><div id="eqcard"></div>');
  const calCard = mk('div', { class: 'px card dash', id: 'calcard-box' }, '<h2>📅 손익 달력</h2><div id="calcard"></div>');
  today?.after(eqCard); eqCard.after(calCard);
  const board = doc.getElementById('board')?.closest('.card');
  const ifCard = mk('div', { class: 'px card dash', id: 'ifcard-box' }, '<h2>🔮 이때 샀다면</h2><div id="ifcard"></div>');
  board?.after(ifCard);
  const $ = id => doc.getElementById(id);
  const trade = $('tab-trade');

  const mode = () => modeOf(engine.cfg.mode);
  const pxSeen = watchPrices(engine, now0);
  const fresh = md => pricesFresh(engine.st.positions, md, pxSeen, engine.prices || {}, now0());
  const setHtml = (el, html) => { if (el && el.__h !== html) { el.innerHTML = html; el.__h = html; } }; // 같으면 안 바꿈 (누르는 중인 버튼·읽기 초점이 안 날아감)
  let cache = null; // 큰 카드 한 번 그릴 때 일지·비용을 한 번만 읽음
  const data = () => cache || { trades: J.trades(), aicost: S.load('aicost', {}) };
  const pollPx = () => engine.polls?.at?.(-1)?.px || {};
  const priceOf = m => engine.prices?.[m] > 0 ? engine.prices[m] : pollPx()[m] > 0 ? pollPx()[m] : 0;

  // 📈 자산 곡선
  const drawEq = () => {
    const box = $('eqcard'); if (!box) return;
    const now = now0(), md = mode();
    const { trades, aicost } = data(), cNow = engine.cumOf?.(md)?.pnl || 0, oRaw = engine.openPnl?.(md) || 0;
    // 가상: 지금 가상 자산(오늘·누적 카드와 같은 값)에 끝을 맞춤 · 실전: 기준 금액 + 앱 손익
    const dryEq = md === 'dry' && Number.isFinite(engine.appEquity?.()) ? engine.appEquity() : null;
    const base = dryEq != null ? dryEq - cNow - oRaw : engine.cfg.capitalKRW || 0;
    const pts = equitySeries({ trades, snaps: S.load(EQ.key, []), mode: md, cNow, oNow: fresh(md) ? oRaw : null, aicost, now, base });
    const r = sliceRange(pts, st.range, now), s = rangeSummary(r);
    const acct = md === 'live' ? engine.acctFresh?.() : null;
    const head = `${md === 'dry' ? '가상 ' : ''}앱 몫 자산 <b>${won(dryEq ?? pts.at(-1)?.eq)}원</b>${s?.pct != null ? ` <span class="${cls(s.pct)}">${sg(s.pct)}%</span>` : ''}${acct?.total ? `<br><small class="muted">빗썸 계좌 전체 ${won(acct.total)}원</small>` : ''}`;
    setHtml(box, `<div class="seg eqseg">${RANGES.map(([k, t]) => `<button type="button" data-rg="${k}" class="${k === st.range ? 'on' : ''}">${t}</button>`).join('')}</div>`
      + `<p class="eqhead">${head}</p>`
      + equitySvg(r)
      + (s ? `<div class="grid3 eqnums"><div><span>기간 손익</span><b class="${cls(s.pnl)}">${sgWon(s.pnl)}원</b></div><div><span>AI 뺀 순수익</span><b class="${cls(s.net)}">${sgWon(s.net)}원</b></div><div><span>최대 낙폭</span><b class="${s.dd.krw ? 'dn' : ''}">${s.dd.krw ? '−' + won(s.dd.krw) : '0'}원</b><span>${s.dd.krw ? `−${s.dd.pct}%` : '없음'}</span></div></div>` : '')
      + `<p class="note"><i class="lg eq"></i>자산(실현+평가) <i class="lg net"></i>AI 비용 뺀 순수익 <i class="lg ddz"></i>최대 낙폭 구간. 수수료 포함 · ${dryEq != null ? '끝은 지금 가상 자산에 맞춤' : `기준 ${won(engine.cfg.capitalKRW)}원 + 앱 손익이라 입출금엔 안 흔들려요`}.</p>`);
  };
  // 📅 손익 달력
  const drawCal = () => {
    const box = $('calcard'); if (!box) return;
    const now = now0(), md = mode();
    if (!st.ym) st.ym = kstDay(now).slice(0, 7);
    const { trades, aicost: aic } = data(), c = monthCells(trades, md, st.ym, aic), td = kstDay(now);
    const cells = [...Array(c.lead).fill('<div class="cd e"></div>'), ...c.days.map(x => `<button type="button" class="cd ${x.n ? (x.pnl > 0 ? 'u' : x.pnl < 0 ? 'd' : 'z') + x.lv : ''}${x.d === td ? ' td' : ''}${x.d === st.day ? ' sel' : ''}" data-d="${x.d}"><b>${x.day}</b>${x.n ? `<small>${x.pnl >= 0 ? '+' : '−'}${Math.abs(x.pnl) >= 1e4 ? Math.round(Math.abs(x.pnl) / 1e3) / 10 + '만' : won(Math.abs(x.pnl))}</small><i>${x.n}건</i><em class="${x.wr >= 50 ? 'up' : 'dn'}">${x.wr}%</em>` : ''}</button>`)]; // 📅 v228.18 그날 승률
    let list = '';
    if (st.day && st.day.slice(0, 7) === st.ym) {
      const ts = dayTrades(trades, md, st.day), dc = c.days.find(x => x.d === st.day);
      list = `<div class="calday"><p><b>${st.day.slice(5).replace('-', '/')}</b> · ${ts.length}건${dc?.n ? ` · 승률 ${dc.wr}% (${dc.win}승 ${dc.n - dc.win}패)` : ''} · <b class="${cls(dc?.pnl)}">${sgWon(dc?.pnl || 0)}원</b>${dc?.ai ? ` · AI ${won(dc.ai)}원 · 순 <b class="${cls(dc.pnl - dc.ai)}">${sgWon(dc.pnl - dc.ai)}원</b>` : ''}</p>`
        + (ts.map(t => `<div class="row"><span>${t.hm} ${esc(t.name)}${t.no ? ` <small class="sid">${tTag(t.no)}</small>` : ''} <small class="muted">${esc(t.why)}${t.via ? ' · ' + esc(t.via) : ''}${t.hold != null ? ` · ${t.hold}분` : ''}</small></span><b class="${cls(t.pct)}">${sg(t.pct)}%</b></div>`).join('') || '<p class="empty">이날 거래 없음</p>') + '</div>';
    }
    setHtml(box, `<div class="calnav"><button type="button" data-mv="-1" aria-label="지난달">◀</button><b>${st.ym.replace('-', '년 ')}월</b><button type="button" data-mv="1" aria-label="다음 달">▶</button></div>`
      + `<p class="calsum">${c.n}건${c.n ? ` · 승률 ${c.wr}%` : ''} · <b class="${cls(c.total)}">${sgWon(c.total)}원</b> · 번 날 ${c.up} · 잃은 날 ${c.dn}${c.ai ? ` · AI ${won(c.ai)}원` : ''}</p>`
      + `<div class="calgrid">${['일', '월', '화', '수', '목', '금', '토'].map(d => `<div class="wd">${d}</div>`).join('')}${cells.join('')}</div>`
      + (list || '<p class="note">날짜를 누르면 그날 거래가 나와요. 빨강 = 번 날 · 파랑 = 잃은 날 (진할수록 큼 · 수수료 포함).</p>'));
  };
  // ⚡ v183 예측 기록은 바뀐 때만 다시 풂 (5초마다 5MB 파싱 안 함 · 읽기만 하는 계산용)
  let pv = -1, pc = null;
  const predsNow = () => { const v = S.keyVer('preds'); if (v !== pv || !pc) { pv = v; pc = J.preds(); } return pc; };
  // 🔮 이때 샀다면
  const drawIf = () => {
    const box = $('ifcard'); if (!box) return;
    const now = now0(), md = mode();
    const rows = ifBoughtRows({ preds: predsNow(), trades: data().trades.filter(t => modeOf(t.mode) === md), positions: (engine.st.positions || []).filter(p => modeOf(p.mode || engine.cfg.mode) === md), priceOf, trail: S.load('iftrail', {}), now, cfgRt: roundTripPct(engine.cfg), cfg: engine.cfg });
    const yes = rows.filter(r => r.bought), no = rows.filter(r => !r.bought), list = st.ifTab === 'yes' ? yes : no, s = ifSummary(list);
    const cell = (v, wait) => (Number.isFinite(v) ? `<b class="${cls(v)}">${sg(v)}%</b>` : `<b class="muted">${wait ? '채점 중' : '—'}</b>`);
    setHtml(box, `<div class="seg"><button type="button" data-if="yes" class="${st.ifTab === 'yes' ? 'on' : ''}">산 것 ${yes.length}</button><button type="button" data-if="no" class="${st.ifTab === 'no' ? 'on' : ''}">안 산 것 ${no.length}</button></div>`
      + (s.n ? `<p class="ifsum">평균 · 그때 샀다면 지금 ${cell(s.now)} · 규칙대로 ${cell(s.rule)} <small>(${s.nNow}·${s.nRule}개)</small></p>` : '')
      + (list.slice(0, IFB.max).map(r => `<div class="ifrow"><div class="ifn"><b>${esc(r.name)}</b><small>${kstHM(r.at)} · ${sg(r.total, 1)}점/${r.need ?? '—'}${r.n > 1 ? ` · 회의 ${r.n}번` : ''}</small></div>${sparkSvg(r.spark)}<div class="ifv"><span>지금 ${cell(r.nowPct)}</span><span>규칙 ${cell(r.rule, r.ruleWait)}</span>${r.bought ? `<span>실제 ${cell(r.real)}${r.held ? '<small>보유</small>' : ''}</span>` : ''}</div></div>`).join('') || `<p class="empty">최근 ${IFB.hours}시간 ${st.ifTab === 'yes' ? '산' : '안 산'} 회의 후보가 없어요.</p>`)
      + (list.length > IFB.max ? `<p class="muted">최근 ${IFB.max}개만 보여요 (평균은 ${list.length}개 전부).</p>` : '')
      + `<p class="note">그때 회의 가격에 샀다면 지금 몇 %인지(왕복 비용 뺌)와, 그때 정한 손절·목표·20분 점검·60분 규칙대로 팔았다면 몇 %였는지(비용 뺌, 65분 뒤 채점)예요. 산 것의 '실제'는 판 결과, 들고 있으면 💼 보유 코인 카드와 같은 값이에요. 같은 코인 60분 안 회의는 한 번으로 셉니다. 보여 주기만 해요.</p>`);
  };
  // 💼 보유 코인 카드 (매초 · 가벼움)
  let holdSig = '';
  const drawHold = () => {
    const ps = engine.st.positions || [], now = now0();
    hold.classList.toggle('hide', !ps.length);
    if (!ps.length) { if (holdSig) { hold.innerHTML = ''; holdSig = ''; } return; }
    const ph = engine.ph?.(), left = ph && !ph.always && ph.phase !== 'off' ? ph.minutesLeft : null;
    const html = ps.map(p => {
      const v = holdView(p, priceOf(p.market), engine.cfg, now, left);
      const pc = x => (x * 100).toFixed(1) + '%';
      return `<div class="px hold"><div class="hh"><b>${esc(v.name)}${p.no ? ` <small class="sid">${tTag(p.no)}</small>` : ''}</b><span class="hp ${cls(v.net)}">${sg(v.net)}%</span></div>`
        + `<div class="hs"><span>${fmtP(v.cur)}원 · <b class="${cls(v.krw)}">${sgWon(v.krw)}원</b></span><span class="muted">수수료 전 ${sg(v.pct)}%</span></div>`
        + `<div class="hbar" role="img" aria-label="손절과 목표 사이 지금 가격"><i class="fill ${v.cur >= v.entry ? 'u' : 'd'}" style="left:${pc(Math.min(v.entryAt, v.at))};width:${pc(Math.abs(v.at - v.entryAt))}"></i><i class="mk en" style="left:${pc(v.entryAt)}"></i><i class="mk now" style="left:${pc(v.at)}"></i></div>`
        + `<div class="hl"><span class="dn">손절 ${fmtP(v.stop)} <small>(${sg(-v.toStop)}%)</small></span><span class="up">목표 ${v.target ? fmtP(v.target) : '—'} <small>${v.toTarget != null ? `(${sg(v.toTarget)}%)` : ''}</small></span></div>`
        + `<div class="ht"><span>⏱ ${v.heldMin}분${v.limit ? ` / ${v.limit}분` : ''}</span>${v.limit ? `<div class="tbar"><i style="width:${pc(v.timeFrac)}"></i></div>` : ''}${p.cbx > 1 ? `<span>✖ 조합 ×${+p.cbx}</span>` : ''}</div>` // 🔀 v175 조합 ×1.5 로 산 크기면 한 칸
        + `<p class="hr">${esc(v.rule)}</p></div>`;
    }).join('');
    if (html !== holdSig) { hold.innerHTML = html; holdSig = html; }
  };
  // 클릭 (한 번만 걸어 둠)
  eqCard.addEventListener('click', ev => { const b = ev.target.closest?.('[data-rg]'); if (!b) return; st.range = b.dataset.rg; saveUi(); drawEq(); });
  calCard.addEventListener('click', ev => {
    const mv = ev.target.closest?.('[data-mv]'); if (mv) { st.ym = shiftMonth(st.ym, +mv.dataset.mv); st.day = ''; return drawCal(); }
    const d = ev.target.closest?.('[data-d]'); if (d) { st.day = st.day === d.dataset.d ? '' : d.dataset.d; drawCal(); }
  });
  ifCard.addEventListener('click', ev => { const b = ev.target.closest?.('[data-if]'); if (!b) return; st.ifTab = b.dataset.if; saveUi(); drawIf(); });

  let slowAt = 0, snapAt = 0, trailAt = 0;
  const tick = () => {
    const now = now0();
    try { drawHold(); } catch { /* 화면 보조 */ }
    // 💾 자산 기록 (1분마다 확인 · 15분·거래 때 저장)
    if (now - snapAt >= 60e3) {
      try {
        const md = mode(), acct = md === 'live' ? engine.acctFresh?.() : null;
        // 보유 코인 시세가 2분 안에 안 들어왔으면(앱을 막 켰거나 엔진이 멈춤) 저장 안 함 → 다음 확인 때 다시
        if (fresh(md)) {
          snapAt = now;
          const dd = engine.st.day?.date || '', today = kstDay(now); // 엔진이 멈춘 채 자정을 넘기면 어제 AI 비용이 남아 있음 → 0
          const cur = { m: md, c: Math.round(engine.cumOf?.(md)?.pnl || 0), o: Math.round(engine.openPnl?.(md) || 0), a: dd === today ? Math.round(engine.st.day?.aiKRW || 0) : 0, d: today, ...(acct?.total ? { e: Math.round(acct.total) } : {}) };
          const next = addSnap(S.load(EQ.key, []), cur, now); if (next) S.save(EQ.key, next);
        }
      } catch { snapAt = now; /* 기록 보조 */ }
    }
    // 🔮 가격 흔적: 최근 회의 코인 (5분마다 · 이미 받은 시세만)
    if (now - trailAt >= IFB.trailMin * 60e3) {
      trailAt = now;
      try {
        const ms12 = IFB.trailH * 3600e3, mk = [...new Set(predsNow().filter(p => teamRow(p) && now - ms(p.at) <= ms12).map(p => p.market))];
        if (mk.length || Object.keys(S.load('iftrail', {})).length) S.save('iftrail', trailAdd(S.load('iftrail', {}), mk, priceOf, now));
      } catch { /* 기록 보조 */ }
    }
    // 트레이딩 탭이 보일 때만 큰 카드 (5초마다)
    if (trade?.classList.contains('on') && now - slowAt >= 5e3) {
      slowAt = now;
      try { cache = { trades: J.trades(), aicost: S.load('aicost', {}) }; } catch { cache = null; }
      for (const f of [drawEq, drawCal, drawIf]) { try { f(); } catch (e) { /* 하나가 망가져도 나머지는 */ } }
      cache = null;
    }
  };
  return { tick, drawEq, drawCal, drawIf, drawHold, state: st };
}
