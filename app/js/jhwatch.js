// 📡 v228.45 지훈 업그레이드 (AI 0원 · 새 요청 거의 0 · 그림자 → 증명 → 실전 · 자동 되돌림)
//  👀 jhUp 업비트 먼저 보기: 보유 코인이 업비트에서 30초 안 X%↑ 먼저 빠졌는데 빗썸은 절반도 안 따라옴 → 기록 · 1분·3분 뒤 빗썸 채점
//     (업비트 가격은 이미 15초마다 받는 업비트 선행 기록 this.up 을 그대로 씀 · 새 요청 없음)
//     증명: 25건↑ · 3분 뒤 빗썸 평균 하락 > 왕복 비용/2 · t > 1.5 (X 는 0.4~1.0% 중 통과한 가장 작은 값) → 손절선을 현재가 −0.3% 로 올림 (또는 매도 회의) · 시장가 매도는 안 함
//  📊 jhCal 결정 성적 보정: 매도 회의 채점(sellmeets)을 결정 × (손익 · 1분 흐름 · 보유 시간) 칸으로 나눠
//     12건↑ 평균 < −0.1% · t < −1 이면 그 칸 결정을 '손절선 올림'으로 바꾼 길을 그림자로 채점 → 15건↑ 이기면 실전 (손절선은 올리기만 · 규칙 매도는 안 건드림)
//  ⚡ jhFlow 체결 흐름: 빗썸 실시간 시세(웹소켓 · 체결량·매수/매도 쪽이 같이 옴)로 보유 코인 30초 매도 비중 ≥ 75% + 거래 ≥ 평소 3배 → 'flow-dump'
//     증명: 25건↑ · t > 1.5 → 손절선을 최근 30초 저가 아래로 올림 (지금 손절선보다 낮추지 않음)
//  ⚙ jhUp · jhCal · jhFlow: 'auto'(기본: 증명 전 그림자) | 'shadow' | 'off'
//  실전 15번 합이 손해면 그림자로 되돌림 (그 뒤 기록으로 다시 증명)
import { refOk } from './labrf.js'; // 🧮 v228.92 증명 심판
import { load, save, srvView } from './store.js';
import { roundTripPct, isDeskPos } from './risk.js';
import { holdAlt, kindOf, SELL } from './sellmeet.js';
import { trades, keptExit, soldAlt, sellMeets } from './journal.js';

export const JH = Object.freeze({
  up: { xs: [0.4, 0.5, 0.6, 0.8, 1.0], x0: 0.6, winMs: 35e3, follow: 0.5, freshMs: 20e3 },
  flow: { winMs: 30e3, keepMs: 10 * 60e3, baseMinMs: 3 * 60e3, sell: 0.75, volX: 3, minN: 5, minKRW: 1e6, maxN: 4000, evalMs: 2000, lowPad: 0.15 },
  cal: { minN: 12, diff: -0.1, t: -1, shN: 15, raisePct: 0.3, scoreMin: 20, everyMs: 120e3, mkMax: 3, simH: 3, waitH: 24 },
  proofN: 25, proofT: 1.5, gapMs: 60e3, raisePct: 0.3, hz: [60e3, 180e3], hzWin: 15e3, revN: 15, logMax: 300, fetchMs: 10e3, gradeMs: 5e3, proveMs: 60e3,
});
export const JH_KEYS = Object.freeze({ st: 'jhSt', up: 'jhUpLog', flow: 'jhFlowLog', cal: 'jhCalLog' });
const fin = Number.isFinite;
const r2 = x => Math.round(x * 100) / 100;
export const jhMode = (cfg, k) => (['auto', 'shadow', 'off'].includes(cfg?.[k]) ? cfg[k] : 'auto');
export const jhState = () => { const s = load(JH_KEYS.st, null); return s && typeof s === 'object' ? s : {}; };
const jhSave = s => save(JH_KEYS.st, s);
const logOf = k => { const v = load(JH_KEYS[k], []); return Array.isArray(v) ? v : []; };
const logPut = (k, xs) => save(JH_KEYS[k], xs.slice(-JH.logMax));

// t 값: { n, mean, t }
export function tst(xs) {
  const v = xs.filter(fin), n = v.length;
  if (!n) return { n: 0, mean: null, t: null };
  const m = v.reduce((a, b) => a + b, 0) / n;
  if (n < 2) return { n, mean: r2(m), t: null };
  const sd = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1));
  return { n, mean: r2(m), t: sd > 0 ? r2(m / (sd / Math.sqrt(n))) : m > 0 ? 99 : m < 0 ? -99 : 0 };
}
// 신호 뒤 빗썸 하락 % (+ 면 내려감) · h: 60 | 180
export const dropAt = (r, h = 180) => { const p = h === 60 ? r.p60 : r.p180; return p > 0 && r.px > 0 ? (1 - p / r.px) * 100 : null; };

// ── 👀 업비트 먼저 빠짐: h = UpbitLead.h ([{ at, up:{m:px}, bt:{m:px} }]) · btNow = 빗썸 지금 가격 (없으면 마지막 기록)
export function upDropSig(h, m, btNow, now = Date.now(), P = JH.up) {
  const last = h?.at?.(-1);
  if (!last || now - last.at > P.freshMs || !(last.up?.[m] > 0)) return null;
  const win = h.filter(x => now - x.at <= P.winMs && x.up?.[m] > 0 && x.bt?.[m] > 0);
  if (win.length < 2) return null;
  const ref = win.reduce((a, x) => (x.up[m] > a.up[m] ? x : a), win[0]);
  if (ref === last || ref.at >= last.at) return null;
  const ud = (1 - last.up[m] / ref.up[m]) * 100, bn = btNow > 0 ? btNow : last.bt?.[m], bd = bn > 0 ? (1 - bn / ref.bt[m]) * 100 : null;
  if (!(ud >= P.xs[0]) || bd == null || bd >= ud * P.follow) return null;
  return { ud: r2(ud), bd: r2(bd), px: bn, sec: Math.round((last.at - ref.at) / 1e3) };
}
// 증명: X 마다 (3분 뒤 빗썸 하락 평균 > 왕복/2 · t > 1.5 · 25건↑) → 통과한 가장 작은 X · 1분 뒤 평균으로 할 일(손절선 / 회의)
export function upProof(rows, rt = 0, cut = 0, P = JH) {
  const g = rows.filter(r => r.at > cut && dropAt(r) != null), by = {};
  let x = null;
  for (const X of P.up.xs) {
    const sub = g.filter(r => r.ud >= X), s = tst(sub.map(r => dropAt(r))), s1 = tst(sub.map(r => dropAt(r, 60)));
    const ok = s.n >= P.proofN && s.mean > rt / 2 && s.t > P.proofT;
    by[X] = { ...s, m60: s1.mean, ok };
    if (ok && x == null) x = X;
  }
  const b = by[x ?? P.up.x0];
  return { x, n: g.length, by, look: b, how: x != null && by[x].m60 != null && by[x].m60 > rt / 2 ? 'stop' : 'meet' };
}

// ── ⚡ 체결 흐름: ring = [[ms, 금액, 매도쪽 1|0, 가격]] · since = 실시간이 이 코인을 받기 시작한 시각
export function flowPush(ring, t, now = Date.now(), P = JH.flow) {
  const px = +t?.price, v = +t?.vol;
  if (!(px > 0) || !(v > 0) || (t.ab !== 'BID' && t.ab !== 'ASK')) return ring;
  ring.push([t.at || now, px * v, t.ab === 'ASK' ? 1 : 0, px]);
  while (ring.length && (now - ring[0][0] > P.keepMs || ring.length > P.maxN)) ring.shift();
  return ring;
}
export function flowNow(ring, now = Date.now(), since = 0, P = JH.flow) {
  const s0 = +since > 0 ? +since : 0, xs = (ring || []).filter(([t]) => t <= now && now - t <= P.keepMs && t >= s0);
  if (!xs.length) return null;
  const start = Math.max(xs[0][0], s0), span = now - P.winMs - start;
  if (span < P.baseMinMs) return null; // 평소를 알려면 앞쪽 3분↑
  const w = xs.filter(([t]) => now - t <= P.winMs), b = xs.filter(([t]) => now - t > P.winMs);
  if (w.length < P.minN) return null;
  const v30 = w.reduce((s, x) => s + x[1], 0), sell = w.reduce((s, x) => s + x[1] * x[2], 0), base = b.reduce((s, x) => s + x[1], 0) / (span / P.winMs);
  const sr = v30 > 0 ? sell / v30 : 0, vx = base > 0 ? v30 / base : null, lo = Math.min(...w.map(x => x[3]));
  return { sr: r2(sr), vx: vx == null ? null : r2(vx), v30: Math.round(v30), n: w.length, lo, px: w.at(-1)[3], dump: sr >= P.sell && vx != null && vx >= P.volX && v30 >= P.minKRW };
}
export function flowProof(rows, cut = 0, P = JH) {
  const g = rows.filter(r => r.at > cut && dropAt(r) != null), s = tst(g.map(r => dropAt(r))), s1 = tst(g.map(r => dropAt(r, 60)));
  return { ...s, m60: s1.mean, ok: s.n >= P.proofN && s.mean > 0 && s.t > P.proofT };
}
// 실전 되돌림: 실전으로 한 신호(act) 최근 15건의 3분 뒤 하락 합이 0 미만 (손절선을 올려 아낀 것보다 잃은 게 많음)
export function revDue(rows, since = 0, P = JH) {
  const g = rows.filter(r => r.act && r.at > since && dropAt(r) != null).slice(-P.revN);
  return g.length >= P.revN && g.reduce((s, r) => s + dropAt(r), 0) < 0;
}

// ── 📊 결정 성적 보정
const SELLS = new Set(['sell', 'half']);
export const GRP = { sell: 'sell', half: 'sell', run: 'run', more: 'run', hold: 'hold', stop: 'stop' };
export const MAP = { sell: 'stop', run: 'stop', hold: 'stop' }; // 손절선 올림으로만 바꿈 (손절선을 내리거나 더 사는 일 없음)
export const G_KO = { sell: '팔기', run: '더 들고 가기', hold: '그대로', stop: '손절선 올림' };
export const P_KO = { loss: '손실 중', small: '조금 이익', big: '큰 이익' };
export const pnlB = p => (!fin(+p) ? 'small' : +p < 0 ? 'loss' : +p < 1 ? 'small' : 'big');
export function calKeys(g, pnl, jx = {}) {
  const b = `${g}|${pnlB(pnl)}`;
  return [b, ...(jx?.tr ? [`${b}|t${jx.tr}`] : []), ...(jx?.ag ? [`${b}|a${jx.ag}`] : [])];
}
export const keyKo = k => { const [g, p, x] = String(k).split('|'); return `${G_KO[g] || g} · ${P_KO[p] || p}${x === 'tu' ? ' · 1분 오름' : x === 'td' ? ' · 1분 내림' : x === 'as' ? ' · 10분 안' : x === 'al' ? ' · 10분 넘게' : ''}`; };
// 채점된 매도 회의 → 칸마다 { n, mean, t } (값 = 그 결정 − 다른 길 %, + 면 결정이 나았음)
export function calStats(list = []) {
  const out = {}, put = (k, d) => (out[k] ||= []).push(d);
  for (const m of list) {
    if (!m || m.code || m.good == null) continue;
    const v = fin(m.rp) ? m.rp : m.ret20; if (!fin(v)) continue;
    const a = m.want || m.act, g = GRP[a]; if (!g) continue;
    const d = SELLS.has(a) ? -v : v;
    for (const k of calKeys(g, m.pnlPct, m.jx)) put(k, d);
  }
  return Object.fromEntries(Object.entries(out).map(([k, xs]) => [k, tst(xs)]));
}
export const calBad = (s, P = JH.cal) => !!s && s.n >= P.minN && s.mean != null && s.mean < P.diff && s.t != null && s.t < P.t;
// 이 결정에 걸린 나쁜 칸 (t 가 가장 낮은 것)
export function calPick(stats, g, pnl, jx) {
  if (!MAP[g]) return null;
  const ks = calKeys(g, pnl, jx).filter(k => calBad(stats[k]));
  return ks.sort((a, b) => stats[a].t - stats[b].t)[0] || null;
}
// 그림자 → 실전: 그림자로 채점한 바꾼 길이 원래보다 15건↑ 평균 이김 · 실전 15건 합 < 0 → 되돌림
export function calProof(rows, k, cut = 0, P = JH.cal) {
  const s = tst(rows.filter(r => r.k === k && !r.live && r.at > cut && fin(r.d)).map(r => r.d));
  return { ...s, ok: s.n >= P.shN && s.mean > 0 };
}
export function calRev(rows, k, since = 0, P = JH) {
  const g = rows.filter(r => r.k === k && r.live && r.at > since && fin(r.d)).slice(-P.revN);
  return g.length >= P.revN && g.reduce((s, r) => s + r.d, 0) < 0;
}
// 매도 회의 맥락 (1분 흐름 · 보유 시간)
export function calCtx(data = {}) {
  const ks = Array.isArray(data?.last10x1m) ? data.last10x1m.slice(0, 3) : [], hm = +data?.heldMin;
  return { ...(ks.length ? { tr: ks.reduce((s, k) => s + (+k.chgPct || 0), 0) >= 0 ? 'u' : 'd' } : {}), ...(fin(hm) ? { ag: hm < 10 ? 's' : 'l' } : {}) };
}
const barsOf = cs => (cs || []).map(k => ({ t: String(k.candle_date_time_kst).replace(' ', 'T'), open: +k.opening_price, high: +k.high_price, low: +k.low_price, close: +k.trade_price })).sort((a, b) => (a.t < b.t ? -1 : 1));

// ── 상태 글 (저장소만 읽음 → ☁️ 서버 모드 폰도 서버 기록으로 같게 보임)
const sg = v => (v == null ? '—' : `${v > 0 ? '−' : v < 0 ? '+' : ''}${Math.abs(v)}%`); // 하락 % → 가격 변화 표시
const MODE_KO = { off: '꺼짐', shadow: '그림자만' };
export function jhUpText(cfg = {}, now = Date.now()) {
  const md = jhMode(cfg, 'jhUp'); if (md === 'off') return '👀 업비트 먼저 보기: 꺼짐';
  const st = jhState().up || {}, rows = logOf('up'), p = upProof(rows, roundTripPct({ feePct: 0.04, slippagePct: 0.05, ...cfg }), st.cut || 0), l = p.look || {};
  const on = md === 'auto' && st.on;
  return `👀 업비트 먼저 보기: ${on ? `실전 (업비트 ${st.x ?? JH.up.x0}%↑ 먼저 빠지면 ${st.how === 'meet' ? '매도 회의' : '손절선 올림'})` : MODE_KO[md] || '그림자 (증명 전)'} · 신호 ${rows.length}건 · 채점 ${p.n} · 3분 뒤 빗썸 ${sg(l.mean)} t ${l.t ?? '—'} (${JH.proofN}건↑ · t>${JH.proofT})${st.was ? ' · 되돌린 적 있음' : ''}`;
}
export function jhFlowText(cfg = {}) {
  const md = jhMode(cfg, 'jhFlow'); if (md === 'off') return '⚡ 체결 흐름: 꺼짐';
  const st = jhState().flow || {}, rows = logOf('flow'), p = flowProof(rows, st.cut || 0), on = md === 'auto' && st.on;
  return `⚡ 체결 흐름: ${on ? '실전 (매도 쏠림이면 손절선을 30초 저가 아래로)' : MODE_KO[md] || '그림자 (증명 전)'} · 쏠림 ${rows.length}건 · 채점 ${p.n} · 3분 뒤 ${sg(p.mean)} t ${p.t ?? '—'}${st.was ? ' · 되돌린 적 있음' : ''}`;
}
export function jhCalLines(cfg = {}) {
  const md = jhMode(cfg, 'jhCal'); if (md === 'off') return ['📊 결정 성적 보정: 꺼짐'];
  let stats = {}; try { stats = calStats(sellMeets()); } catch { stats = {}; }
  const cal = jhState().cal || {}, rows = logOf('cal'), bad = Object.keys(stats).filter(k => calBad(stats[k]) && MAP[k.split('|')[0]]);
  if (!bad.length) return [`📊 결정 성적 보정: ${md === 'shadow' ? '그림자만 · ' : ''}바꿀 칸 없음 (매도 회의 채점 ${Object.values(stats).reduce((s, x) => Math.max(s, x.n), 0)}건)`];
  return bad.map(k => { const [g] = k.split('|'), c = cal[k] || {}, p = calProof(rows, k, c.cut || 0), on = md === 'auto' && c.on;
    return `📊 보정: ${G_KO[g]}→${G_KO[MAP[g]]} (근거 ${stats[k].n}건) · ${keyKo(k)} · ${on ? '실전' : `그림자 ${p.n}/${JH.cal.shN}건 ${p.mean == null ? '' : `${p.mean > 0 ? '+' : ''}${p.mean}%`}`}`; });
}
export function jhLines(cfg = {}) { const out = []; for (const f of [() => jhUpText(cfg), () => jhCalLines(cfg), () => jhFlowText(cfg)]) { try { out.push(...[].concat(f())); } catch { /* 그 줄만 빠짐 */ } } return out; }
export function jhSheetHtml(cfg = {}, esc = s => String(s)) {
  try { return `<h4>📡 지훈 업그레이드</h4>${jhLines(cfg).map(t => `<p class="note">${esc(t)}</p>`).join('')}`; } catch { return ''; }
}
// 📋 장치 현황판 줄 (levers.js)
export function jhLever(k, cfg = {}) {
  const md = jhMode(cfg, k), st = jhState(), rt = roundTripPct({ feePct: 0.04, slippagePct: 0.05, ...cfg });
  if (k === 'jhCal') {
    const cal = st.cal || {}, on = md === 'auto' && Object.values(cal).some(c => c?.on), rows = logOf('cal');
    return { mode: md, on, was: Object.values(cal).some(c => c?.was), ev: { B: 0, n: rows.filter(r => fin(r.d)).length, mean: null, t: null, crit: null, minDays: 0, minN: JH.cal.shN, dir: 1, unit: '건', txt: jhCalLines(cfg)[0] }, at: null, look: '' };
  }
  const s = (k === 'jhUp' ? st.up : st.flow) || {}, rows = logOf(k === 'jhUp' ? 'up' : 'flow'), p = k === 'jhUp' ? upProof(rows, rt, s.cut || 0).look || {} : flowProof(rows, s.cut || 0);
  return { mode: md, on: md === 'auto' && !!s.on, was: !!s.was, ev: { B: p.n || 0, n: p.n || 0, mean: p.mean ?? null, t: p.t ?? null, crit: JH.proofT, minDays: 0, minN: JH.proofN, dir: 1, unit: '건' }, at: s.on ? s.at || null : null, look: '' };
}

// ── 엔진 메서드 (Object.assign) · 어떤 오류도 매매로 안 던짐
const held = (eng, m) => (eng.st?.positions || []).filter(p => p.market === m && p.mode !== 'hand' && !isDeskPos(p) && !eng.closing?.has?.(p.id));
// 정한 계획 보유 (코드 매수·🐘 4시간·나눠 사기): 매도 회의·손절선 올림 안 함
const planned = p => !!(p?.own || p?.big4 || p?.dca);
const quiet = eng => !!eng.roOn || srvView();
export const jhMethods = {
  // 위험을 줄이는 쪽으로만: 손절선 올림 (현재가 바로 아래까지 · 지금보다 낮추지 않음)
  jhRaise(pos, ns, px, why) {
    if (!(ns > (pos.stop || 0)) || !(ns < px * 0.999)) return false;
    pos.stop = Math.round(ns * 1e4) / 1e4; this.save?.();
    try { this.ui?.say?.('WATCH', `${why} ${pos.name || pos.market}: 손절선을 ${Math.round(pos.stop).toLocaleString()}원으로 올렸어요 (지금 ${Math.round(px).toLocaleString()}원).`); } catch { /* 말만 */ }
    return true;
  },
  // 👀 업비트 기록이 들어올 때마다 (upbitPoll 뒤)
  jhUpSee(now = Date.now()) {
    const md = jhMode(this.cfg, 'jhUp'), up = this.up;
    if (md === 'off' || quiet(this) || !up?.h?.length || this.cfg.upbit === false) return 0;
    const ms = [...new Set((this.st?.positions || []).map(p => p.market))];
    if (!ms.length) return 0;
    const st = jhState(), S = st.up || {}, live = md === 'auto' && S.on, seen = (this.jhUpAt ||= {});
    let n = 0; const rows = [];
    for (const m of ms) {
      if (now - (seen[m] || 0) < JH.gapMs) continue;
      const ps = held(this, m); if (!ps.length) continue;
      const fresh = this.pxAt?.[m] && now - this.pxAt[m].at <= 10e3 ? this.prices?.[m] : 0;
      const s = upDropSig(up.h, m, fresh, now); if (!s) continue;
      seen[m] = now;
      const r = { at: now, m, pid: ps[0].id, px: s.px, ud: s.ud, bd: s.bd, sec: s.sec, st: ps[0].stop };
      if (live && s.ud >= (S.x ?? JH.up.x0)) {
        const p0 = ps.find(p => !planned(p));
        if (S.how === 'meet' && p0 && this.sellMeetOn?.() && !this.sellBusy?.has(p0.id) && now - (p0.lastMeet || 0) >= SELL.cooldownMin * 60e3 && this.sellMeeting) {
          r.act = 'meet'; this.sellMeeting(p0, `👀 업비트가 ${s.sec}초 새 먼저 ${s.ud}% 빠짐 (빗썸은 −${Math.max(0, s.bd)}%)`, s.px).catch?.(() => {});
        } else for (const p of ps) if (!planned(p) && this.jhRaise(p, s.px * (1 - JH.raisePct / 100), s.px, `👀 업비트가 ${s.sec}초 새 먼저 ${s.ud}% 빠짐 →`)) r.act = 'stop';
        if (!r.act) r.act = 'none';
      }
      rows.push(r); n++;
    }
    if (rows.length) { logPut('up', [...logOf('up'), ...rows]); this.jhNoPend = false; }
    return n;
  },
  // ⚡ 실시간 체결 한 건 (onRtTick 뒤 · 보유 코인만 넣음)
  jhRtSee(t, now = Date.now()) {
    const m = t?.market; if (!m || jhMode(this.cfg, 'jhFlow') === 'off') return;
    if (!(this.st?.positions || []).some(p => p.market === m)) { if (this.jhFl?.[m]) delete this.jhFl[m]; return; }
    const k = `${t.ts}|${t.price}|${t.vol}|${t.ab}`, K = (this.jhFlK ||= {});
    if (t.ts && K[m] === k) return; K[m] = k; // 다시 구독할 때 오는 같은 체결은 한 번만
    flowPush(((this.jhFl ||= {})[m] ||= []), t, now);
    const ev = (this.jhFlEv ||= {});
    if (now - (ev[m] || 0) >= JH.flow.evalMs) { ev[m] = now; this.jhFlowEval(m, now); }
  },
  jhFlowEval(m, now = Date.now()) {
    const md = jhMode(this.cfg, 'jhFlow'); if (md === 'off' || quiet(this)) return null;
    const seen = (this.jhFlAt ||= {}); if (now - (seen[m] || 0) < JH.gapMs) return null;
    const f = flowNow(this.jhFl?.[m], now, this.rt?.subSince?.[m] || 0); if (!f?.dump) return null;
    const ps = held(this, m); if (!ps.length) return null;
    seen[m] = now;
    const S = jhState().flow || {}, px = this.prices?.[m] > 0 ? this.prices[m] : f.px;
    const r = { at: now, m, pid: ps[0].id, px, sr: f.sr, vx: f.vx, lo: f.lo, st: ps[0].stop };
    if (md === 'auto' && S.on) { r.act = 'none'; for (const p of ps) if (!planned(p) && this.jhRaise(p, f.lo * (1 - JH.flow.lowPad / 100), px, `⚡ 30초 체결 ${Math.round(f.sr * 100)}%가 매도 · 평소 ${f.vx}배 →`)) r.act = 'stop'; }
    logPut('flow', [...logOf('flow'), r]); this.jhNoPend = false;
    return r;
  },
  // 1분·3분 뒤 빗썸 가격 채점 (5초 점검마다 · 낡은 코인만 한 번에 조회 · 10초 간격)
  async jhGrade(now = Date.now()) {
    if (quiet(this) || now - (this.jhGrAt || 0) < JH.gradeMs) return 0;
    this.jhGrAt = now;
    if (this.jhNoPend && now - (this.jhPrAt || 0) < JH.proveMs) return 0; // 채점 기다리는 기록 없음 → 저장소 안 읽음 (폰 가볍게)
    const logs = { up: logOf('up'), flow: logOf('flow') }, need = new Set(), fresh = m => (this.pxAt?.[m] && now - this.pxAt[m].at <= 10e3 && this.prices?.[m] > 0 ? this.prices[m] : 0);
    let ch = 0;
    const pass = () => { for (const k of ['up', 'flow']) for (const r of logs[k]) for (const [h, f] of [[JH.hz[0], 'p60'], [JH.hz[1], 'p180']]) {
      if (r[f] !== undefined || now - r.at < h) continue;
      if (now - r.at > h + JH.hzWin) { r[f] = null; ch++; continue; } // 늦은 값은 다른 시점이라 버림 (폰 잠듦 등)
      const p = fresh(r.m); if (p > 0) { r[f] = p; ch++; } else need.add(r.m);
    } };
    pass();
    if (need.size && now - (this.jhFetchAt || 0) >= JH.fetchMs && this.api?.ticker) {
      this.jhFetchAt = now;
      try { const ts = await this.api.ticker([...need].slice(0, 20)); for (const t of ts || []) if (+t.trade_price > 0) (this.jhPx ||= {})[t.market] = +t.trade_price; } catch { /* 다음에 */ }
      for (const k of ['up', 'flow']) for (const r of logs[k]) for (const [h, f] of [[JH.hz[0], 'p60'], [JH.hz[1], 'p180']]) if (r[f] === undefined && now - r.at >= h && now - r.at <= h + JH.hzWin && this.jhPx?.[r.m] > 0) { r[f] = this.jhPx[r.m]; ch++; }
      this.jhPx = {};
    }
    if (ch) { logPut('up', logs.up); logPut('flow', logs.flow); }
    this.jhNoPend = !['up', 'flow'].some(k => logs[k].some(r => r.p60 === undefined || r.p180 === undefined));
    if (ch || now - (this.jhPrAt || 0) >= JH.proveMs) { this.jhPrAt = now; this.jhProve(now); }
    return ch;
  },
  // 증명 · 되돌림 (그림자 ↔ 실전)
  jhProve(now = Date.now()) {
    const st = jhState(), rt = roundTripPct(this.cfg || {}), say = t => { try { this.ui?.say?.('WATCH', t); } catch { /* 말만 */ } };
    let ch = false;
    { const S = (st.up ||= {}), rows = logOf('up');
      if (jhMode(this.cfg, 'jhUp') === 'auto') {
        if (S.on && revDue(rows, S.at || 0)) { Object.assign(S, { on: false, cut: now, was: 1 }); ch = true; say('👀 업비트 먼저 보기: 실전 15번 합이 손해라 그림자로 되돌려요 (다시 증명).'); }
        else if (!S.on) { const p = upProof(rows, rt, S.cut || 0), b = p.x != null ? p.by?.[p.x] : null; if (p.x != null && refOk('jhUp', () => ({ t: b?.t, df: (b?.n || 0) - 1, n: b?.n, rows: rows.filter(r => r.at > (S.cut || 0) && r.ud >= p.x && dropAt(r) != null).map(r => ({ m: r.m, at: r.at, v: dropAt(r) })) }), { ko: '👀 지훈 업비트 먼저', now })) { Object.assign(S, { on: true, at: now, x: p.x, how: p.how }); ch = true; say(`👀 업비트 먼저 보기 증명: 업비트가 ${p.x}%↑ 먼저 빠지면 빗썸이 3분 뒤 평균 −${p.by[p.x].mean}% (t ${p.by[p.x].t}, ${p.by[p.x].n}건) → 이제 ${p.how === 'meet' ? '매도 회의를 엽니다' : '손절선을 바로 올립니다'}.`); } }
      } }
    { const S = (st.flow ||= {}), rows = logOf('flow');
      if (jhMode(this.cfg, 'jhFlow') === 'auto') {
        if (S.on && revDue(rows, S.at || 0)) { Object.assign(S, { on: false, cut: now, was: 1 }); ch = true; say('⚡ 체결 흐름: 실전 15번 합이 손해라 그림자로 되돌려요 (다시 증명).'); }
        else if (!S.on) { const p = flowProof(rows, S.cut || 0); if (p.ok && refOk('jhFlow', () => ({ t: p.t, df: (p.n || 0) - 1, n: p.n, rows: rows.filter(r => r.at > (S.cut || 0) && dropAt(r) != null).map(r => ({ m: r.m, at: r.at, v: dropAt(r) })) }), { ko: '⚡ 지훈 체결 흐름', now })) { Object.assign(S, { on: true, at: now }); ch = true; say(`⚡ 체결 흐름 증명: 매도 쏠림 뒤 3분 평균 −${p.mean}% (t ${p.t}, ${p.n}건) → 이제 손절선을 30초 저가 아래로 올립니다.`); } }
      } }
    { const C = (st.cal ||= {}), rows = logOf('cal');
      if (jhMode(this.cfg, 'jhCal') === 'auto') for (const k of new Set(rows.map(r => r.k))) {
        const c = (C[k] ||= {});
        if (c.on && calRev(rows, k, c.at || 0)) { Object.assign(c, { on: false, cut: now, was: 1 }); ch = true; say(`📊 보정 되돌림: ${keyKo(k)} 실전 15번 합이 손해라 원래 결정대로 (다시 증명).`); }
        else if (!c.on) { const p = calProof(rows, k, c.cut || 0); if (p.ok && refOk(`jhCal:${k}`, () => ({ t: p.t, df: p.n - 1, rows: rows.filter(r => r.k === k && !r.live && r.at > (c.cut || 0) && fin(r.d)).map(r => ({ m: r.m, at: r.at, v: r.d })) }), { ko: '📊 지훈 보정', now })) { Object.assign(c, { on: true, at: now }); ch = true; say(`📊 보정 실전: ${keyKo(k)} → 손절선 올림 (그림자 ${p.n}건 평균 +${p.mean}%).`); } }
      } }
    if (ch) jhSave(st);
    return ch;
  },
  // 📊 매도 회의 결정 뒤 (engine-sell.js) · a 를 그대로 또는 바꿔서 돌려줌 · jx = 칸 맥락 (sellmeets 에 같이 적음)
  jhCalHook(a, { dec, sig, cur, px, data } = {}, now = Date.now()) {
    if (!a || !cur) return a;
    const jx = calCtx(data), a2 = { ...a, jx }, md = jhMode(this.cfg, 'jhCal');
    // 센 신호(목표·시간)는 손절선 올림으로 바꾸면 다음 점검에 규칙 매도라 그림자와 다름 → 약한 신호만
    if (md === 'off' || !dec || a.want || kindOf(sig) !== 'soft' || !MAP[GRP[a.act]] || quiet(this) || !(px > 0)) return a2;
    const now2 = now, ttl = 60e3;
    if (!this.jhCalC || now2 - this.jhCalC.at > ttl) { let s = {}; try { s = calStats(sellMeets()); } catch { s = {}; } this.jhCalC = { at: now2, s }; }
    const stats = this.jhCalC.s, g = GRP[a.act], pnl = (px / cur.entry - 1) * 100, k = calPick(stats, g, pnl, jx);
    if (!k) return a2;
    const rt = roundTripPct(this.cfg || {}), c = (jhState().cal || {})[k] || {}, live = md === 'auto' && !!c.on, sold = SELLS.has(a.act);
    const ns = Math.max(cur.stop || 0, px * (1 - JH.cal.raisePct / 100));
    let alt = null;
    try {
      if (!live || !sold) {
        alt = live ? holdAlt(sig, cur, px, rt, now) : holdAlt('x', cur, px, rt, now); // 실전: 원래 결정 길 · 그림자: 바꾼 길 (그대로 + 손절선 올림)
        if (alt && !live) { alt.from.stop = +Math.max(alt.from.stop, ns).toFixed(4); if (kindOf(sig) === 'target') alt.from.noTarget = true; }
      }
    } catch { alt = null; }
    if (!alt && !(live && sold)) return a2; // 채점할 길이 없음 (스캘핑 아님 등)
    logPut('cal', [...logOf('cal'), { at: now, m: cur.market, pid: cur.id, px, k, from: a.act, live: live ? 1 : 0, sold: sold ? 1 : 0, ...(alt ? { alt } : {}) }]);
    if (!live) return { ...a2, jc: { k, sh: 1 } };
    const na = ns > (cur.stop || 0) && ns < px * 0.999 ? { act: 'stop', stop: ns } : { act: 'hold' };
    return { ...na, want: a.act, jx, jc: { k }, note: `📊 보정: ${G_KO[g]}→${G_KO.stop} (근거 ${stats[k].n}건)` };
  },
  // 📊 보정 기록 채점 (2분마다 · 1분봉은 코인마다 한 번 · 한 번에 3개 코인)
  async jhCalScore(now = Date.now()) {
    if (quiet(this) || now - (this.jhCsAt || 0) < JH.cal.everyMs || !this.api?.candles) return 0;
    this.jhCsAt = now;
    const rows = logOf('cal'), P = JH.cal, due = rows.filter(r => !fin(r.d) && r.d !== null && now - r.at >= P.scoreMin * 60e3);
    if (!due.length) return 0;
    const byPid = {}; for (const t of trades()) if (t.pid && !t.gone) byPid[t.pid] = t;
    const raw = {}, mks = [...new Set(due.filter(r => r.alt).map(r => r.m))].slice(0, P.mkMax);
    for (const m of mks) { try { raw[m] = barsOf(await this.api.candles(m, 1, 200)); } catch { raw[m] = null; } }
    let n = 0;
    for (const r of due) {
      const kept = () => { if (r.sold && !r.live) return 0; const t = byPid[r.pid]; const x = t ? keptExit(t, r.at) : undefined; return x > 0 ? (x / r.px - 1) * 100 : x === null || now - r.at > P.waitH * 3600e3 ? null : undefined; };
      const sim = () => { if (!r.alt) return 0; if (!(r.m in raw)) return undefined; const b = raw[r.m]; if (!b) return undefined; const x = soldAlt(b, r.alt, r.at); return x ? (x.px / r.px - 1) * 100 : x === null || now - r.at > P.simH * 3600e3 ? null : undefined; };
      if (now - r.at > 48 * 3600e3) { r.d = null; n++; continue; } // 이틀 넘게 못 채점 → 버림
      const a = kept(); if (a === undefined) continue; if (a === null) { r.d = null; n++; continue; }
      const b = sim(); if (b === undefined) continue; if (b === null) { r.d = null; n++; continue; }
      r.d = r2(r.live ? a - b : b - a); n++; // 바꾼 길 − 원래 길
    }
    if (n) { logPut('cal', rows); this.jhProve(now); }
    return n;
  },
};

// 엔진에 붙임 (한 번만 · engine.js 는 그대로): onRtTick · upbitPoll · tick 뒤에 기록만 더함
export function jhInstall(proto) {
  if (!proto || proto.jhInstalled) return proto;
  Object.assign(proto, jhMethods);
  const wrap = (name, after) => { const f0 = proto[name]; if (typeof f0 !== 'function') return; proto[name] = Object.assign(function (...a) { const out = f0.apply(this, a); try { after.call(this, out, a); } catch { /* 📡 v228.45 기록만 */ } return out; }, f0); };
  wrap('onRtTick', function (ok, [t]) { if (ok !== false) this.jhRtSee(t, Date.now()); });
  wrap('upbitPoll', function (p) { Promise.resolve(p).then(() => this.jhUpSee(Date.now()), () => {}).catch(() => {}); });
  wrap('tick', function (p) { Promise.resolve(p).then(() => Promise.all([this.jhGrade(Date.now()), this.jhCalScore(Date.now())]), () => {}).catch(() => {}); });
  proto.jhInstalled = true;
  return proto;
}
