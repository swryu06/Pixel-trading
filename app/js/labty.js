// 📍 v228.82 B1 태윤 · 손절 위치 (코드 · AI 0원 · ⚙ labTy 'auto' 기본 = 그림자 → 증명 → 실전 · 'shadow' 기록만 · 'off' 끔)
//  ① 꼬리 털림 배우기: 처음 손절선에서 팔린 거래마다 1분봉으로 "판 뒤 3분 안에 손절선 아래 꼬리 → 30분 안에 산 값 위로 회복" 이었나 셈
//  ② 후보 손절선: 산 값 아래 가까운 둥근 값(호가 자리) · 산 전 60분 저점 무리(스윙 저점 둘↑ 0.15% 안 · 60분 최저) 바로 아래 k × ATR(1분 14)
//     · k 칸 [0.1 · 0.25 · 0.5] · 처음 손절 폭보다 25% 넘게 넓히지 않음 (못 맞추면 후보 없음) · 좁히지 않음
//     · 크기는 같은 비율로 줄임 (크기 × 손절 폭 = 같은 원 손실) → q = 처음 폭 ÷ 새 폭
//  ③ 그림자 채점 (판 뒤 31분↑ · 1분봉): Δ = q × '새 손절선이었다면' % − 실제 % (원래 계획 금액 대비 %)
//     · 처음 손절선에서 팔린 거래: 판 때부터 새 손절선 · 목표 · 30분으로 다시 걸어 봄 · 그 밖: 같은 매도를 작은 크기로 (q × 실제 %)
//  ④ 증명: 고른 k 의 줄 30↑ · 평균 > 0 · t > 1 → 'auto' 면 실전 (그림자 = 증명 전 · 증명 = 30줄↑ 인데 아직 통과 못 함)
//  ⑤ 실전: 회의 결재 매수의 주문 직전(cashFit 고리 · 보유가 생기기 전 → 다른 잠금 장치보다 먼저)에 처음 손절 폭만 넓히고 금액을 q 배로 줄임
//     · 유진 데스크 보유는 안 건드림 (🛑 yjStop 이 처음 손절선 주인) · 🔬 부검 넓힘 · 📝 계획서 실전 · 🐘 4시간 · 나눠 사기 · ➕ 더 사기 · ✋ 손으로 도 안 건드림
//  ⑥ 되돌리기: 실전 최근 20번 Δ(실제 − 원래 손절선이었다면) 합 < 0 → 3일 그림자 (그 뒤 다시 증명대로)
//  저장 'tyStopSt' (증명 상태 · 💾 백업 LEVER_KEYS) · 어떤 오류도 매매로 안 던짐
import { refLive } from './labrf.js'; // 🧮 v228.92 증명 심판
import { load, save } from './store.js';
import { tgSend } from './notify.js';
import { fromS, rpBars, rpClip } from './replay.js';
import { kstTo } from './entry.js';
import { setLabStatus, labStats, LAB_OFF } from './lab.js';

export const TY = Object.freeze({
  key: 'tyStopSt', ks: [0.1, 0.25, 0.5], widen: 0.25, near: 0.5, cl: 0.0015, preMin: 60, postMin: 30, wickMin: 3, minN: 30, tMin: 1, revN: 20, offMs: 3 * 864e5,
  rt: 0.18, keep: 400, doneKeep: 600, gradeMin: 31, maxAgeMs: 3 * 864e5, perTick: 3, gapMs: 3000, loopMs: 60e3, pendKeep: 60, minKRW: 5000, liveWaitMs: 2500,
});
export const TY_MODES = Object.freeze(['auto', 'shadow', 'off']);
export const tyModeOf = cfg => (TY_MODES.includes(cfg?.labTy) ? cfg.labTy : 'auto');
const fin = Number.isFinite, r3 = x => +(+x).toFixed(3), r4 = x => +(+x).toFixed(4);

export function tyLoad() {
  try { const v = load(TY.key, null); if (v && typeof v === 'object') return { rows: Array.isArray(v.rows) ? v.rows : [], done: Array.isArray(v.done) ? v.done : [], pend: v.pend && typeof v.pend === 'object' ? v.pend : {}, off: +v.off || 0, revAt: +v.revAt || 0, ...(v.say ? { say: v.say } : {}) }; } catch { /* 새로 */ }
  return { rows: [], done: [], pend: {}, off: 0, revAt: 0 };
}
export function tySave(v) {
  try {
    if (v.rows.length > TY.keep) v.rows.splice(0, v.rows.length - TY.keep);
    if (v.done.length > TY.doneKeep) v.done.splice(0, v.done.length - TY.doneKeep);
    const ks = Object.keys(v.pend); if (ks.length > TY.pendKeep) for (const k of ks.sort((a, b) => (+v.pend[a].at || 0) - (+v.pend[b].at || 0)).slice(0, ks.length - TY.pendKeep)) delete v.pend[k];
    save(TY.key, v);
  } catch { /* 기록만 */ }
  return v;
}

// ── 값 도구 (순수)
export function tyAtr(B, n = 14) {
  const a = (B || []).slice(-(n + 1)); if (a.length < 3) return 0;
  let s = 0, k = 0; for (let i = 1; i < a.length; i++) { s += Math.max(a[i].h - a[i].l, Math.abs(a[i].h - a[i - 1].c), Math.abs(a[i].l - a[i - 1].c)); k++; }
  return k ? s / k : 0;
}
export const tyStep = px => (px > 0 ? 10 ** (Math.floor(Math.log10(px)) - 1) / 2 : 0); // 둥근 값 간격 (1,234원 → 50원)
// 자리: [{ L, src: 'round'|'swing'|'low' }]
export function tyLevels(B, e) {
  const out = [], lows = [];
  const a = (B || []).filter(b => fin(+b.l) && b.l > 0);
  for (let i = 2; i < a.length - 2; i++) { const l = a[i].l; if (l <= a[i - 1].l && l <= a[i - 2].l && l <= a[i + 1].l && l <= a[i + 2].l) lows.push(l); }
  lows.sort((x, y) => x - y);
  for (let i = 0; i < lows.length;) { let j = i; while (j + 1 < lows.length && lows[j + 1] - lows[i] <= lows[i] * TY.cl) j++; if (j > i) out.push({ L: lows[i], src: 'swing' }); i = j + 1; }
  if (a.length) out.push({ L: Math.min(...a.map(b => b.l)), src: 'low' });
  const st = tyStep(e);
  if (st > 0) for (let L = Math.floor(e / st) * st, n = 0; L > 0 && n < 40; L -= st, n++) if (L < e) out.push({ L: +L.toFixed(10), src: 'round' });
  return out;
}
// 후보 손절선 (산 값 e · 처음 손절 폭 sp0 % · 산 전 1분봉 · k) → { s1, sp1, q, L, src } | null
export function tyCand(e, sp0, pre, k) {
  if (!(e > 0) || !(sp0 > 0) || !(k >= 0)) return null;
  const s0 = e * (1 - sp0 / 100), d0 = e - s0, atr = tyAtr(pre); if (!(atr > 0)) return null;
  let best = null;
  for (const { L, src } of tyLevels(pre, e)) {
    if (!(L < e) || L > s0 + TY.near * d0 || L < s0 - TY.widen * d0) continue;
    const s1 = L - k * atr;
    if (!(s1 < s0) || s0 - s1 > TY.widen * d0 + 1e-12 || !(s1 > 0)) continue;
    if (!best || Math.abs(L - s0) < Math.abs(best.L - s0)) best = { L, src, s1 };
  }
  if (!best) return null;
  const sp1 = (1 - best.s1 / e) * 100;
  return { s1: best.s1, sp1: r4(sp1), q: r4(sp0 / sp1), L: best.L, src: best.src, atr: r4(atr) };
}
// 1분봉 걷기: i0 부터 endT 전까지 · 손절 먼저 · 목표 · 끝이면 마지막 종가 → 비용 뺀 %
export function tyWalk(B, i0, e, stop, tg, endT, rt = TY.rt) {
  let x = null;
  for (let i = Math.max(0, i0); i < B.length && B[i].t < endT; i++) {
    const b = B[i];
    if (stop > 0 && b.l <= stop) { x = Math.min(stop, b.o); break; }
    if (tg > 0 && b.h >= tg) { x = Math.max(tg, b.o); break; }
    x = b.c;
  }
  return x > 0 ? (x / e - 1) * 100 - rt : null;
}
const idxAt = (B, t) => { let i = 0; while (i < B.length && B[i].t < t) i++; return i; };
const isInitStop = (T, s0) => T.raw.why === 'stop' && !T.raw.be && T.x <= s0 * 1.003;
// 거래 하나 채점 (T = rpTrade 모양 · B = 산 60분 전 ~ 판 뒤 30분 1분봉) → 줄 | null
export function tyGrade(T, B, { live = null, ks = TY.ks } = {}) {
  if (!T || !Array.isArray(B) || B.length < 10 || !(T.sp > 0)) return null;
  const pre = B.filter(b => b.t + 60e3 <= T.o).slice(-TY.preMin), endT = T.c + TY.postMin * 60e3;
  const ie = idxAt(B, Math.floor(T.o / 60e3) * 60e3 + 60e3), ic = idxAt(B, Math.floor(T.c / 60e3) * 60e3);
  const tg = T.tg > 0 ? T.e * (1 + T.tg / 100) : 0;
  const row = { pid: T.raw.pid ?? null, m: T.m, c: T.c, sp0: r3(T.sp) };
  if (live) { // 실전 줄: 실제 손절 폭(T.sp) = 넓힌 폭 · 원래 폭 live.sp0 · 크기 q
    const s0 = T.e * (1 - live.sp0 / 100), s1 = T.e * (1 - T.sp / 100), q = +live.q || 1;
    const lowB = B.slice(ie, ic).reduce((m, b) => Math.min(m, b.l), Infinity);
    const hitS0 = (T.raw.why === 'stop' && !T.raw.be && T.x <= s1 * 1.003) || lowB <= s0;
    const cf = hitS0 ? (s0 / T.e - 1) * 100 - TY.rt : T.pct;
    return { ...row, sp0: r3(live.sp0), lv: 1, k: live.k, q: r4(q), dl: r4(q * T.pct - cf) };
  }
  const s0 = T.e * (1 - T.sp / 100), init = isInitStop(T, s0);
  let hunt = 0;
  if (init) {
    const wick = B.filter(b => b.t >= T.c - TY.wickMin * 60e3 && b.t <= T.c + TY.wickMin * 60e3).some(b => b.l < s0);
    const back = B.filter(b => b.t > T.c && b.t <= T.c + TY.postMin * 60e3).some(b => b.h > T.e);
    hunt = wick && back ? 1 : 0;
  }
  const d = {};
  for (const k of ks) {
    const cd = tyCand(T.e, T.sp, pre, k); if (!cd) continue;
    let alt;
    if (init) { const p = tyWalk(B, ic, T.e, cd.s1, tg, endT); if (p == null) continue; alt = cd.q * p; } else alt = cd.q * T.pct;
    d[k] = r4(alt - T.pct);
  }
  return { ...row, ...(init ? { st: 1 } : {}), hunt, d };
}

// ── 증명 · 단계 (순수)
export function tyProof(rows = [], ks = TY.ks) {
  const sh = rows.filter(r => r && !r.lv && r.d && typeof r.d === 'object');
  const by = ks.map(k => { const xs = sh.map(r => r.d[k]).filter(x => fin(+x)).map(Number), s = labStats(xs); return { k, n: s.n, mean: r4(s.mean), t: +s.t.toFixed(2) }; });
  const ok = by.filter(b => b.n >= TY.minN);
  const best = (ok.length ? ok : by).slice().sort((a, b) => b.mean - a.mean || b.n - a.n)[0] || { k: TY.ks[0], n: 0, mean: 0, t: 0 };
  return { by, best, pass: best.n >= TY.minN && best.mean > 0 && best.t > TY.tMin };
}
export function tyStage(cfg = {}, v = tyLoad(), now = Date.now(), pr = tyProof(v.rows)) {
  const md = tyModeOf(cfg);
  if (md === 'off') return { md, stage: 'off', pr };
  if (v.off > now) return { md, stage: 'rev', pr };
  if (pr.pass && md === 'auto' && !refLive('labTy', true, () => ({ rows: v.rows.filter(r => r && !r.lv && r.d && fin(+r.d[pr.best.k])).map(r => ({ m: r.m, at: +r.c || +r.at || 0, v: +r.d[pr.best.k] })) }), { ko: '📍 태윤 손절 위치', now })) return { md, stage: 'proof', pr, ref: 1 }; // 🧮 v228.92 심판 보류 → 증명 중 그대로
  if (pr.pass) return { md, stage: md === 'auto' ? 'live' : 'proven', pr };
  if (md === 'auto') refLive('labTy', false);
  return { md, stage: pr.best.n >= TY.minN ? 'proof' : 'shadow', pr };
}
// 되돌리기: 되돌린 뒤 실전 줄 최근 20번 합 < 0 → 3일 그림자
export function tyRevert(v, now = Date.now()) {
  const L = v.rows.filter(r => r?.lv && fin(+r.dl) && +r.c > (+v.revAt || 0)).slice(-TY.revN);
  if (L.length < TY.revN) return false;
  const sum = L.reduce((s, r) => s + +r.dl, 0);
  if (sum >= 0) return false;
  v.off = now + TY.offMs; v.revAt = now; v.say = { at: now, t: `📍 태윤 손절 위치: 실전 최근 ${TY.revN}번 합 ${sum.toFixed(2)}% < 0 → 3일 그림자로 되돌림` };
  return true;
}
const STAGE_KO = { off: '꺼짐', rev: '3일 쉼 (되돌림)', live: '실전', proven: '증명됨 (⚙ 기록만)', proof: '증명 중', shadow: '그림자' };

// ── 실전 고리: 회의 결재 매수 주문 직전 (p = 결재 기다리던 매수) · 고쳤으면 기록 돌려줌
export function tyEligible(p, cfg = {}) {
  if (!p || cfg.mode === 'hand' || !(p.krw > 0) || !(p.stopPct > 0) || !(p.price > 0)) return false;
  if (p.via === 'desk' || p.dk || p.topUp || p.big4 || p.bigIn || p.dca || p.split || p.sp0 || p.rp?.live || p.ty) return false; // 다른 장치가 처음 손절선·크기 주인
  return true;
}
export function tyApply(p, pre, k, cfg = {}) {
  if (!tyEligible(p, cfg)) return null;
  const cd = tyCand(+p.price, +p.stopPct, pre, k); if (!cd) return null;
  const sp1 = +cd.sp1.toFixed(2), krw = Math.floor(p.krw * +p.stopPct / sp1); // 금액 × 손절 폭 = 같은 원 손실 (주문에 쓰는 둘째 자리 폭으로)
  if (!(sp1 > +p.stopPct) || krw < TY.minKRW) return null;
  const was = { sp0: +p.stopPct, krw0: p.krw };
  p.stopPct = sp1; p.krw = krw;
  if (fin(+p.maxLossKRW)) p.maxLossKRW = Math.round(krw * (p.stopPct + TY.rt) / 100);
  p.ty = { sp0: was.sp0, q: r4(was.sp0 / p.stopPct), k };
  return { ...was, sp1: p.stopPct, krw, q: p.ty.q, L: cd.L, src: cd.src };
}

// ── 1분봉 받기 (저장 먼저 · 없으면 빗썸 봉 · 한도 안)
const sleep0 = ms => new Promise(r => setTimeout(r, ms));
export async function tyBars(eng, m, from, to, { req = { n: 0 }, maxReq = 6, gapMs = TY.gapMs, sleep = sleep0, clip = true } = {}) {
  const w = { from, to };
  try { const tf = eng?.tfCache; if (tf && (await tf.init()) !== false) { const B = fromS(await tf.load(m, 1, to, false), w); if (B?.length) return B; } } catch { /* 빗썸 봉 */ }
  const api = eng?.api; if (!api?.candles) return null;
  let got = [], t = to;
  for (let p = 0; p < 2 && t > from && req.n < maxReq; p++) {
    if (req.n) await sleep(gapMs);
    req.n++;
    let raw = null; try { raw = await api.candles(m, 1, 200, kstTo(t)); } catch { raw = null; }
    const b = rpBars(raw); if (!b.length) break;
    got = [...b.filter(x => x.t < t), ...got]; t = b[0].t;
  }
  return clip ? rpClip(got, w) : got.filter(b => b.t >= from - 60e3 && b.t < to);
}

// ── 1분마다 (서버 페이지 · 서버 없는 폰): 채점 · 증명 · 되돌림
const rpT = t => { const o = Date.parse(t?.opened), c = Date.parse(t?.at), e = +t?.entry, x = +t?.exit; if (!t || t.gone || t.mode === 'hand' || !t.market || !fin(o) || !fin(c) || c < o || !(e > 0) || !(x > 0)) return null; return { m: t.market, o, c, e, x, sp: +t.stopPct0 > 0 ? +t.stopPct0 : 0, tg: +t.targetPct0 > 0 ? +t.targetPct0 : 0, pct: +t.pct, raw: t }; };
export const tyTradeOk = t => !!t && !(t.via === 'desk' && t.dk) && !t.sp0 && !t.big && !t.dca && !t.ssp && !t.gone && t.mode !== 'hand';
export async function tyTick(eng, { now = Date.now(), trades = [], bars = tyBars, send = tgSend } = {}) {
  const cfg = eng?.cfg || {};
  if (tyModeOf(cfg) === 'off') { tyStatus(cfg); return null; }
  if (eng.__tyBusy) return null;
  eng.__tyBusy = true;
  try {
    const v = tyLoad(), done = new Set(v.done), req = { n: 0 };
    let n = 0;
    for (const t of Array.isArray(trades) ? trades : []) {
      if (n >= TY.perTick) break;
      const id = `${t?.pid ?? ''}:${t?.at}`; if (done.has(id) || !tyTradeOk(t)) continue;
      const T = rpT(t); if (!T || !(T.sp > 0)) continue;
      if (now - T.c < TY.gradeMin * 60e3) continue;
      if (now - T.c > TY.maxAgeMs) { done.add(id); v.done.push(id); continue; }
      n++;
      const B = await bars(eng, T.m, T.o - TY.preMin * 60e3, T.c + TY.postMin * 60e3, { req, clip: false });
      if (!B?.length) { if (req.n >= 6) break; continue; }
      const live = t.pid != null ? v.pend[t.pid] : null;
      const r = tyGrade(T, B, { live });
      done.add(id); v.done.push(id); if (live) delete v.pend[t.pid];
      if (r) v.rows.push(r);
    }
    const rev = tyRevert(v, now);
    tySave(v);
    if (rev && v.say) { try { eng.ui?.say?.('GUARD', v.say.t); } catch { /* 말만 */ } try { send(v.say.t, `ty:rev:${v.revAt}`, cfg); } catch { /* 알림만 */ } }
    tyStatus(cfg, v, now);
    return v;
  } finally { eng.__tyBusy = false; }
}
export function tyStatus(cfg, v = tyLoad(), now = Date.now()) {
  const z = tyStage(cfg, v, now);
  if (z.stage === 'off') return setLabStatus('stop', 'off', LAB_OFF);
  const h = v.rows.filter(r => r.st), hn = h.filter(r => r.hunt).length;
  return setLabStatus('stop', 'work', `🟢 근무 중 · ${STAGE_KO[z.stage]} ${z.pr.best.n}/${TY.minN}${h.length ? ` · 털림 ${hn}/${h.length}` : ''}`);
}
// 고리 달기: 결재 매수 주문 직전 cashFit 을 감쌈 (실전일 때만 손절 폭·금액을 고침) + 1분 채점
export function tyInstall(eng, { on = () => true, trades = () => [], every = TY.loopMs, setI = setInterval, bars = tyBars } = {}) {
  if (!eng || eng.__tyOn) return false;
  eng.__tyOn = true;
  const cf0 = eng.cashFit;
  eng.cashFit = async function (p, ...a) {
    try {
      const z = tyStage(this.cfg, tyLoad(), Date.now());
      if (z.stage === 'live' && tyEligible(p, this.cfg)) {
        const now = Date.now();
        const pre = await Promise.race([bars(this, p.market, now - TY.preMin * 60e3, now, { maxReq: 1, clip: false }), new Promise(r => setTimeout(() => r(null), TY.liveWaitMs))]);
        const x = pre?.length ? tyApply(p, pre.filter(b => b.t + 60e3 <= now), z.pr.best.k, this.cfg) : null;
        if (x) {
          const v = tyLoad(); v.pend[p.id] = { sp0: x.sp0, q: x.q, k: z.pr.best.k, at: now }; tySave(v);
          try { this.ui?.say?.('GUARD', `📍 ${p.name || p.market}: 꼬리 털림 자리(${x.src === 'round' ? '둥근 값' : '저점 무리'}) 아래로 처음 손절을 −${x.sp0}% → −${x.sp1}% 넓히고 금액을 ${x.krw0.toLocaleString()}원 → ${x.krw.toLocaleString()}원으로 줄여요 (같은 원 손실 · 태윤 증명됨)`); } catch { /* 말만 */ }
        }
      }
    } catch { /* 고치지 못하면 원래 계획 그대로 */ }
    return typeof cf0 === 'function' ? cf0.call(this, p, ...a) : '';
  };
  const go = () => { try { if (on() && !eng.roOn) tyTick(eng, { trades: trades(), bars }).catch(() => {}); } catch { /* 다음 분 */ } };
  setI(go, every); setTimeout(go, 40e3)?.unref?.();
  return true;
}

// ── 📋 요약 (서버 → 폰)
export function tySum(cfg = {}, v = tyLoad(), now = Date.now()) {
  const z = tyStage(cfg, v, now);
  if (z.stage === 'off') return { on: 0 };
  const h = v.rows.filter(r => r.st), L = v.rows.filter(r => r.lv && fin(+r.dl)).slice(-TY.revN);
  return { on: 1, md: z.md, sg: z.stage, k: z.pr.best.k, n: z.pr.best.n, mean: z.pr.best.mean, t: z.pr.best.t, hs: h.length, hh: h.filter(r => r.hunt).length, ln: L.length, ls: r4(L.reduce((s, r) => s + +r.dl, 0)), off: v.off > now ? v.off : 0 };
}
export function tyIn(x) {
  if (!x || typeof x !== 'object') return null;
  if (!x.on) return { on: 0 };
  const n = a => (fin(+a) ? +a : 0);
  return { on: 1, md: TY_MODES.includes(x.md) ? x.md : 'auto', sg: STAGE_KO[x.sg] ? x.sg : 'shadow', k: n(x.k), n: Math.round(n(x.n)), mean: n(x.mean), t: n(x.t), hs: Math.round(n(x.hs)), hh: Math.round(n(x.hh)), ln: Math.round(n(x.ln)), ls: n(x.ls), off: n(x.off) };
}
export function tyLines(x) {
  const v = tyIn(x); if (!v) return [];
  if (!v.on) return ['📍 태윤 손절 위치: 꺼짐'];
  const sgn = a => `${a >= 0 ? '+' : '−'}${Math.abs(a).toFixed(3)}%`;
  return [`📍 태윤 손절 위치: ${STAGE_KO[v.sg]} · k ${v.k}×ATR 줄 ${v.n}/${TY.minN} · 평균 ${sgn(v.mean)} · t ${v.t.toFixed(2)}${v.hs ? ` · 꼬리 털림 ${v.hh}/${v.hs}` : ''}${v.ln ? ` · 실전 ${v.ln}번 합 ${sgn(v.ls)}` : ''}${v.off ? ` · ${new Date(v.off + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ')}까지 그림자` : ''} (넓혀도 +25%까지 · 금액 줄여 같은 원 손실 · 유진 데스크 제외)`];
}
export function tyHtml(x, esc = s => String(s)) { try { const L = tyLines(x); return L.length ? `<p class="note">${L.map(esc).join('<br>')}</p>` : ''; } catch { return ''; } }
