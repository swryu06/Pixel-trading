// 🧪 v228.228 실험실 기록 (읽기 전용 셈 · 주문 없음 · AI 0원 · 실패해도 매매 그대로)
//  techLaneLog 는 신호마다 최근 120줄만 남아 옛 연습이 지워짐 → 날짜 칸으로 누적 (신호·방식별)
//  유진 진짜 거래(yjlLog)마다: 살 때 BTC 1시간봉 흐름·변동성 · 산 지 20분 뒤 % (배팅 4모드·20분 정리 비교용)
//  기록 키는 zlabSt 하나 (거래 기록·설정·보유는 읽기만)
import { load, save, roWatch } from './store.js';
import { rowUnpack, TK, TECH_BY } from './techlanes.js';
import { mtGet, sma, ema } from './mtf.js';
export const ZR = Object.freeze({ key: 'zlabSt', everyMs: 5 * 60e3, p20Ms: 15e3, days: 60, needN: 100, needDays: 7, feeGap: 0.03, smallMax: 0.1, minKrw: 5000, waitMs: 6e3,
  volLo: 0.8, volHi: 1.2, last: 15 });
const fin = Number.isFinite, num = v => v != null && fin(+v), obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const r3 = x => Math.round(x * 1e3) / 1e3;
export const zDay = ms => new Date(+ms + 9 * 3600e3).toISOString().slice(0, 10);
export const zlLoad = () => { let v; try { v = load(ZR.key, null); } catch { v = null; } v = obj(v); return { s: obj(v.s), seen: Array.isArray(v.seen) ? v.seen : [], hl: obj(v.hl), bt: obj(v.bt), p20: obj(v.p20) }; };
export const zlRows = () => { const a = load(TK.logKey, []); return Array.isArray(a) ? a.map(rowUnpack).filter(Boolean) : []; };

// ── 누적 (순수): 채점 끝난 연습 줄만 · 진짜 거래(s 0)·과거 봉(p)·미체결·호가 단위 손해 줄은 안 셈 · 같은 줄은 한 번만
const keyOf = r => `${r.i}${r.v}${Math.round(r.a / 60e3).toString(36)}${r.m}`;
export function zlAcc(st, rows) {
  const seen = new Set(st.seen), s = { ...st.s }, now = []; let ch = 0;
  for (const r of rows || []) {
    if (!r || !r.s || r.p || r.k || !r.f || !num(r.d) || !TECH_BY[r.i] || !(r.a > 0)) continue;
    const k = keyOf(r); now.push(k); if (seen.has(k)) continue;
    seen.add(k); ch++;
    const id = `${r.i}|${r.v}`, o = s[id] = { ...s[id], d: { ...s[id]?.d } }, day = zDay(r.a), b = (o.d[day] || [0, 0, 0, 0]).slice();
    b[0]++; if (r.d > 0) { b[1]++; b[2] = r3(b[2] + r.d); } else b[3] = r3(b[3] - r.d);
    o.d[day] = b; o.t0 = Math.min(o.t0 || Infinity, r.a);
    const ds = Object.keys(o.d).sort(); for (const d of ds.slice(0, -ZR.days)) delete o.d[d];
  }
  const live = new Set(now); // 기록에서 이미 밀려난 줄 이름은 지움 (다시 올 일 없음)
  return { st: { ...st, s, seen: [...seen].filter(k => live.has(k)) }, ch };
}
// 성적 { n, win(0~1), rr(손익비), per(1만원당 원), days, h1, h2 }
export function zlStat(o) {
  const ds = Object.keys(obj(o?.d)).sort(), a = ds.map(k => o.d[k]), sum = (xs, i) => xs.reduce((q, x) => q + (+x[i] || 0), 0);
  const n = sum(a, 0), w = sum(a, 1), W = sum(a, 2), L = sum(a, 3), l = n - w, h = Math.floor(a.length / 2), net = xs => { const k = sum(xs, 0); return k ? (sum(xs, 2) - sum(xs, 3)) / k * 100 : null; };
  return { n, w, win: n ? w / n : null, rr: w && l && L > 0 ? (W / w) / (L / l) : null, per: n ? (W - L) / n * 100 : null, days: ds.length, t0: o?.t0 || null, h1: h ? net(a.slice(0, h)) : null, h2: h ? net(a.slice(h)) : null };
}
// % 목록 성적
export function zlOf(ds) {
  const x = (ds || []).filter(num).map(Number), w = x.filter(v => v > 0), l = x.filter(v => v <= 0), av = a => (a.length ? a.reduce((p, q) => p + q, 0) / a.length : 0);
  return { n: x.length, w: w.length, win: x.length ? w.length / x.length : null, rr: w.length && l.length && av(l) < 0 ? av(w) / -av(l) : null, per: x.length ? av(x) * 100 : null };
}
// 기록 오류 없는 날이 이어진 수 (기록이 하나도 없는 날·오류 난 날에서 끊김)
export function zlClean(hl, now = Date.now()) { let n = 0; for (let t = now; n < 400; t -= 864e5) { const h = hl?.[zDay(t)]; if (!h) { if (t === now) continue; break; } if (h[1] > 0) break; n++; } return n; }

// ── 실전 전환 체크리스트 (순수) · ok: true 통과 · false 아직 · null 기록 없음 → 전부 통과해도 '제안 가능' 표시만 (자동으로 실전이 되지 않음)
export function zlCheck(s, { clean = 0, fee = null, small = null } = {}) {
  const c = [
    { ko: '오류 없는 날', ok: clean >= ZR.needDays, txt: `${Math.min(clean, ZR.needDays)}/${ZR.needDays}일` },
    { ko: '수수료 오차', ok: fee == null ? null : fee <= ZR.feeGap, txt: fee == null ? '기록 없음' : `${fee.toFixed(3)}%p` },
    { ko: '5,000원 미만', ok: small == null ? null : small <= ZR.smallMax, txt: small == null ? '기록 없음' : `${Math.round(small * 100)}%` },
    { ko: '건수', ok: s.n >= ZR.needN && s.days >= ZR.needDays, txt: `${s.n}/${ZR.needN}번 · ${s.days}/${ZR.needDays}일` },
    { ko: '수익', ok: s.per > 0 && s.h1 > 0 && s.h2 > 0, txt: s.per == null ? '기록 없음' : s.per > 0 ? (s.h1 > 0 && s.h2 > 0 ? '앞뒤 모두 +' : '한쪽만 +') : '손해' },
  ];
  return { c, ok: c.every(x => x.ok === true) };
}
// 실제 수수료 − 설정 수수료 차이 (유진 진짜 거래 최근 50번: 값 차이 % − 비용 뺀 %)
export function zlFee(notes, cfg = {}) {
  const x = (notes || []).filter(n => num(n.ex) && num(n.d)).slice(-50).map(n => n.ex - n.d); if (x.length < 10) return null;
  return Math.abs(x.reduce((a, b) => a + b, 0) / x.length - 2 * (num(cfg.feePct) ? +cfg.feePct : 0.04));
}
// 최근 이틀 유진이 최소 금액에 걸려 못 산 비율
export function zlSmall(blk, notes, now = Date.now()) {
  const t = now - 2 * 864e5, a = (blk || []).filter(r => r?.g === 'y' && r.t > t && /최소 ?(주문|금액)|[56],000원/.test(r.w)).length, b = (notes || []).filter(n => n.a > t).length;
  return a + b >= 10 ? a / (a + b) : null;
}

// ── 유진 배팅 4모드 (순수): 같은 거래를 금액만 바꿔 다시 셈 · 서로 안 곱하고 위에서부터 맞는 1개 · 지금 금액 × 배수
export const MODES = Object.freeze({ now: '지금 방식', auto: '4모드 자동 선택', osc: '오스카 그라인드', am: '안티 마틴게일', ot: '1-3-2-6 변형', fix: '고정 비율' });
const AM = [0.8, 1, 1.25, 1.5], OT = [0.7, 1.2, 1, 1.5];
export const stakeOf = n => (num(n?.d) && Math.abs(+n.d) >= 0.02 && num(n.kr) && n.kr ? Math.abs(n.kr / n.d * 100) : null);
// 살 때 이미 끝난 봉만 → [정배열 1|0, 변동성 배수] | null
export function btcAt(bars, t) {
  const b = (bars || []).filter(x => x.at + 3600e3 <= t); if (b.length < 120 || t - (b.at(-1).at + 3600e3) > 2 * 3600e3) return null;
  const c = b.map(x => x.c), e = ema(c, 7).at(-1), m = sma(c, 25).at(-1), l = sma(c, 99).at(-1);
  const tr = b.map((x, i) => (i ? Math.max(x.h, c[i - 1]) - Math.min(x.l, c[i - 1]) : x.h - x.l)), at = sma(tr, 14).map((v, i) => (v == null ? null : v / c[i])).filter(v => v != null), s = at.slice(-168).sort((p, q) => p - q), md = s[Math.floor(s.length / 2)];
  return md > 0 ? [e > m && m > l ? 1 : 0, r3(at.at(-1) / md)] : null;
}
export function zlMode(T, force = 'auto', { cap = Infinity } = {}) {
  const S = { osc: [0.7, 0], am: 0, ot: 0 }, pend = [], hist = [], use = {}; let cum = 0, pk = 0, dd = 0, vol = 0, small = 0, n = 0, w = 0, cur = null;
  const settle = t => {
    pend.sort((a, b) => a.c - b.c);
    while (pend.length && pend[0].c <= t) {
      const p = pend.shift(), win = p.d > 0; hist.push(p.d); if (p.k > 0) { cum += p.k * p.d / 100; pk = Math.max(pk, cum); dd = Math.max(dd, pk - cum); n++; if (win) w++; }
      if (p.m === 'osc') { S.osc[1] += p.d * S.osc[0]; if (S.osc[1] >= 0) S.osc = [0.7, 0]; else if (win) S.osc[0] = Math.min(1.2, S.osc[0] + 0.15); }
      else if (p.m === 'am') S.am = win ? Math.min(3, S.am + 1) : 0; else if (p.m === 'ot') S.ot = win ? (S.ot + 1) % 4 : 0;
    }
  };
  for (const x of [...T].sort((a, b) => a.a - b.a)) {
    settle(x.a); let m = force;
    if (force === 'auto') { const r = hist.slice(-ZR.last), full = r.length >= ZR.last, s = r.reduce((p, q) => p + q, 0); m = (full && s < 0) || x.vr < ZR.volLo ? 'osc' : x.up && full && s > 0 ? (x.vr > ZR.volHi ? 'ot' : 'am') : 'fix'; }
    if (m !== cur) { if (m === 'osc') S.osc = [0.7, 0]; else if (m === 'am' || m === 'ot') S[m] = 0; cur = m; }
    const mul = m === 'osc' ? S.osc[0] : m === 'am' ? AM[S.am] : m === 'ot' ? OT[S.ot] : 1;
    let k = Math.min(x.krw * mul, Math.max(cap, 0)); if (k < ZR.minKrw) { small++; k = 0; } // 5,000원 미만은 못 산 것으로 셈
    use[m] = (use[m] || 0) + 1; vol += k; pend.push({ c: x.c, d: x.d, k, m });
  }
  settle(Infinity);
  return { n, win: n ? w / n : null, pnl: Math.round(cum), dd: Math.round(dd), small, per: vol ? cum / vol * 1e4 : null, use };
}
// 🎲 v228.234 쿼터 켈리 비교 (순수 · 기록만): 살 때 이미 끝난 최근 30번으로 1/4 켈리 · 기대수익이 마이너스거나 30번이 안 되면 6,000원 · 위 16,000원
export const QK = Object.freeze({ n: 30, lo: 6000, hi: 16000 });
export function qkSize(h, seed) {
  const x = zlOf(h.slice(-QK.n)); if (h.length < QK.n || !(x.per > 0) || !(x.rr > 0)) return QK.lo;
  const l = h.slice(-QK.n).filter(d => d <= 0), al = l.length ? -l.reduce((a, b) => a + b, 0) / l.length : 0, q = (x.win - (1 - x.win) / x.rr) / 4;
  return q > 0 && al > 0 && seed > 0 ? Math.max(QK.lo, Math.min(QK.hi, Math.round(seed * q / (al / 100)))) : QK.lo;
}
export function qkSum(T, sizeOf) { // T 산 순서 · sizeOf(거래, 그때까지 끝난 손익% 들)
  const X = [...T].sort((a, b) => a.a - b.a), E = [...T].sort((a, b) => a.c - b.c), K = new Map(), h = []; let j = 0, vol = 0, max = 0;
  for (const x of X) { while (j < E.length && E[j].c <= x.a) h.push(E[j++].d); const k = sizeOf(x, h); K.set(x, k); vol += k; max = Math.max(max, k); }
  let cum = 0, pk = 0, dd = 0; for (const x of E) { cum += K.get(x) * x.d / 100; pk = Math.max(pk, cum); dd = Math.max(dd, pk - cum); }
  return { n: X.length, pnl: Math.round(cum), per: vol ? cum / vol * 1e4 : null, dd: Math.round(dd), max: Math.round(max) };
}
export const betTrades = notes => (notes || []).map(n => ({ a: n.a, c: n.c, d: +n.d, krw: stakeOf(n) })).filter(x => x.a > 0 && x.c >= x.a && num(x.d) && x.krw > 0);
export const modeTrades = (notes, bt) => (notes || []).map(n => ({ a: n.a, c: n.c, d: +n.d, krw: stakeOf(n), up: bt?.[n.id]?.[0], vr: bt?.[n.id]?.[1] })).filter(x => x.a > 0 && x.c >= x.a && num(x.d) && x.krw > 0 && num(x.vr));

// ── 무덤에서 되살린 연습 6개 (순수): 유진 진짜 거래를 '그 규칙이었다면' 으로 다시 셈 · 저장된 숫자로 셀 수 있는 만큼만 (어림)
export const PX = Object.freeze({
  // 도중에 목표를 찍었으면 목표에 다 판 것 · 목표 전에 익절·추적으로 판 것은 판 뒤 30분 안에 목표를 찍었으면 목표, 못 찍었으면 본전에 팔린 것으로 낮게 셈 · 손절·시간 정리는 그대로
  tg100: { ko: '목표 100% 익절', f: (n, c) => { if (!num(n.tg)) return null; if (num(n.x) && n.x >= n.tg) return n.tg - c.fee; if (n.w !== 'target' && n.w !== 'trailstop') return +n.d; return !num(n.ph) ? null : n.ph >= n.tg ? n.tg - c.fee : 0; } },
  min06: { ko: '목표 0.6% 미만 제외', f: n => (!num(n.tg) ? null : n.tg < 0.6 ? 'skip' : +n.d) },
  rr12: { ko: '손익비 1.2배', f: n => (!num(n.tg) || !(n.sl > 0) ? null : n.tg / n.sl < 1.2 ? 'skip' : +n.d) },
  ts20: { ko: '20분 타임 스탑', f: (n, c) => (!(n.h > 20) ? +n.d : num(c.p20[n.id]) ? c.p20[n.id] - c.fee : null) },
  half: { ko: '고정 절반 익절 (+0.6%)', f: (n, c) => (!num(n.x) ? null : n.x >= 0.6 ? 0.5 * (0.6 - c.fee) + 0.5 * n.d : +n.d) },
  // 같은 코인 2연패 뒤 3시간 쉬었다면 (쉰 거래는 연패에 안 셈)
  cd2: { ko: '2연패 3시간 쉬기', f: (n, c) => { const p = c.took.filter(q => q.m === n.m && q.c <= n.a).sort((a, b) => a.c - b.c).slice(-2), no = p.length === 2 && p.every(q => q.d <= 0) && n.a - p[1].c < 3 * 3600e3; if (!no) c.took.push(n); return no ? 'skip' : +n.d; } },
  // +0.35% 찍으면 본절(+0.15%) 방어 · 빗썸 1분봉으로 센 값 (yjquit.js)
  be35: { ko: '+0.35% 본절', f: (n, c) => { const r = c.qu[n.id]; return Array.isArray(r) ? r[3] ?? +n.d : null; } },
});
export function pxCalc(id, notes, { p20 = {}, cfg = {}, from = 0, qu = {} } = {}) {
  const P = PX[id]; if (!P) return null;
  const c = { p20, qu, took: [], fee: 2 * (num(cfg.feePct) ? +cfg.feePct : 0.04) }, base = [], alt = [], h = []; let skip = 0, t0 = 0, t1 = 0;
  if (id === 'ts20' && !Object.keys(p20 || {}).length) notes = []; // 20분 값을 적기 전이면 견줄 것이 없음
  for (const n of [...(notes || [])].filter(x => x && num(x.d) && x.c > 0).sort((a, b) => (id === 'cd2' ? a.a - b.a : a.c - b.c))) {
    if (n.c >= from) { const v = P.f(n, c, h); if (v != null) { base.push(+n.d); t0 ||= n.c; t1 = n.c; if (v === 'skip') skip++; else alt.push(v); } }
    h.push(+n.d);
  }
  return { ko: P.ko, base: zlOf(base), alt: zlOf(alt), skip, t0, t1 };
}

// ── 엔진 옆에서 읽기만 (15초마다 20분 값 · 5분마다 누적) ──
const R = { at: 0, p20: 0, busy: false, tmp: {} };
export const zlReset = () => { R.at = 0; R.p20 = 0; R.busy = false; R.tmp = {}; };
const notesNow = () => { const a = load('yjlLog', []); return Array.isArray(a) ? a : []; };
export async function zlTick(eng, now = Date.now()) {
  if (roWatch() || eng?.roOn) return false;
  if (now - R.p20 >= ZR.p20Ms) {
    R.p20 = now;
    for (const p of eng.st?.positions || []) {
      const t = +p?.openedAt, e = +p?.entry, px = +eng.prices?.[p?.market];
      if (p?.id && t > 0 && e > 0 && px > 0 && now - t >= 20 * 60e3 && now - t < 21 * 60e3 && R.tmp[p.id] == null) R.tmp[p.id] = r3((px / e - 1) * 100);
    }
  }
  if (R.busy || now - R.at < ZR.everyMs) return false;
  R.busy = true; R.at = now; let st = null, err = 0, ch = 0; const day = zDay(now);
  try {
    st = zlLoad();
    try { const a = zlAcc(st, zlRows()); st = a.st; ch += a.ch; } catch { err = 1; }
    try {
      const N = notesNow(), ids = new Set([...N.map(n => n.id), ...(eng.st?.positions || []).map(p => p.id)]);
      for (const [k, v] of Object.entries(R.tmp)) { if (st.p20[k] == null) { st.p20[k] = v; ch++; } if (!(eng.st?.positions || []).some(p => p.id === k)) delete R.tmp[k]; }
      const miss = N.filter(n => n?.id && st.bt[n.id] == null && now - n.a < 4 * 864e5);
      if (miss.length && eng.api?.candles) {
        let to; const b = await Promise.race([mtGet(eng.api, 'KRW-BTC', 60, 200, now), new Promise(r => { to = setTimeout(() => r(null), ZR.waitMs); })]).finally(() => clearTimeout(to));
        for (const n of miss) { const v = b ? btcAt(b.done, n.a) : null; if (v) { st.bt[n.id] = v; ch++; } }
      }
      for (const o of [st.bt, st.p20]) for (const k of Object.keys(o)) if (!ids.has(k)) { delete o[k]; ch++; }
    } catch { err = 1; }
  } catch { err = 1; } finally { R.busy = false; }
  if (!st || roWatch() || eng.roOn) return false; // 그사이 보기만 창이 됐으면 안 씀
  const h = st.hl[day]; if (!h || err) { st.hl[day] = [1, (h?.[1] || 0) + err]; ch++; for (const d of Object.keys(st.hl).sort().slice(0, -30)) delete st.hl[d]; }
  if (ch) save(ZR.key, { v: 1, at: now, ...st });
  return true;
}
export function zlInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.__zl || typeof P.tick !== 'function') return; P.__zl = 1;
  const t0 = P.tick; P.tick = function (...a) { try { zlTick(this).catch(() => {}); } catch { /* 기록만 */ } return t0.apply(this, a); };
}
