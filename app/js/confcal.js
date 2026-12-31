// 🎯 v206 확신도 눈금 맞추기 (코드 · AI 0원 · 그림자 먼저)
//  채점된 줄(산 거래 실제 % + 🎚 관문에 막힌 👻 '샀다면' · 비용 뺀 %)로 '확신도 몇 점이면 실제로 얼마 남았나'를 잼
//   · 5점 칸마다 평균 → 칸이 작으면 min(전체 평균, 0) 쪽으로 당김(줄 k=8개 무게 · 문턱 위 실제 거래가 낮은 칸을 0 위로 끌어올리지 않게)
//     → 점수가 높을수록 평균이 같거나 커지게 이웃 칸을 합침(단조 · PAV)
//   · 평균이 0 이상이 되는 첫 칸 = 눈금 0점(x0) → 지금 문턱과의 차이 d = x0 − 문턱 (±10 안 · x0 는 💪 확신도 바닥 45 아래로 안 감) · 맞춘 확신도 = 원래 확신도 − d
//  모드(모의 dry/실전 live) 따로 · 지금 쓰는 식(예전 식/새 식)의 관문 값에 씀 (식이 바뀌면 처음부터)
//  🔧 확신도 새 식(confOf2) 학습과 겹치지 않음: 줄의 값은 늘 '원래' 값 (맞춘 값으로 문턱을 다시 배우지 않음)
//  그림자: 맞춘 값을 원래 값 옆에 적기만 하고 판단은 원래 값
//  바꿈(증명 · 🔧 v206 검토: 같은 줄로 고르고 검사하지 않음):
//   · 줄 40개↑ · 오래된 2/3 로 d 를 맞추고 최근 1/3 로 검사 (v189 이중 시험처럼 앞·뒤가 같은 방향이어야)
//   · 바뀌는 칸(문턱과 x0 사이) 전체 15줄↑ · 최근 1/3 에 6줄↑ · 표준오차는 날짜 평균으로 (같은 날 줄끼리 묶임)
//   · 문턱을 낮추는 쪽: 바뀌는 칸 평균 앞 > 0 · 뒤 > 0 · 뒤 t ≥ 1.5 / 높이는 쪽: 앞 < 0 · 뒤 < 0 · 뒤 t ≤ −1.5
//   · 최근 1/3 에서 맞춘 판단 평균 ≥ 0 · ≥ 원래 판단 평균 + 맞춘 판단 표준오차 (👻 '샀다면'은 낙관적이라 여유를 둠)
//   · 줄이 10개 늘 때만 다시 판정 (문턱이 바뀌었다고 다시 보지 않음 → 볼 때마다 운이 좋을 기회를 늘리지 않음)
//  🔧 v206 검토: 켠 때의 문턱(thr)과 x0 를 저장 · 관문의 문턱이 그 값과 다르면(🌵 가뭄 완화 · 🛡 안전망 · 자동 맞춤 cfT · 💪 매수 강도 단계) 그 판단엔 눈금을 안 씀
//   · 가뭄 완화를 뺀 기본 문턱(cfT·강도)이 바뀌면 눈금을 그림자로 내림 (줄이 10개 늘면 새 문턱으로 다시 판정) → 다른 문턱 조정과 겹쳐 세지 않음
//  되돌림: 바꾼 뒤 '맞춘 값 덕분에만 산' 거래 20건↑ · 평균 + 표준오차 < 0 → 원래 값으로 (그 뒤 줄로 다시 셈)
//  🧠 v226.17 승우 모델이 바뀌면(aceEra: Fable → Opus 5.6) 확신도 크기(눈금)가 달라질 수 있음 → 보수적으로 처음부터 (켜져 있던 눈금도 그림자로 · 그 뒤 줄로만 다시)
import { load, save, aceEraAt } from './store.js';
import { cgRows } from './confgate.js';
import { BS } from './buystr.js';

const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const r3 = x => Math.round(x * 1000) / 1000;
export const CC = Object.freeze({ key: 'confCal', bin: 5, lo: 30, hi: 90, k: 8, minRows: 40, minBand: 15, minBandT: 6, tMin: 1.5, every: 10, backN: 20, maxD: 10, fitFrac: 2 / 3 });

const ms = xs => { const n = xs.length; if (!n) return { n: 0, m: null, se: null }; const m = xs.reduce((s, x) => s + x, 0) / n, se = n >= 2 ? Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1) / n) : null; return { n, m: r3(m), se: se == null ? null : r3(se) }; };
const kday = t => new Date(t + 9 * 3600e3).toISOString().slice(0, 10);
// 날짜 평균 → { n(줄), days, m(날짜 평균의 평균), se(날짜 사이) }
export function dms(rs = []) {
  const by = new Map();
  for (const r of rs) { const d = fin(r.at) ? kday(r.at) : '?'; (by.get(d) || by.set(d, []).get(d)).push(r.pct); }
  const ds = [...by.values()].map(xs => xs.reduce((s, x) => s + x, 0) / xs.length), k = ds.length;
  if (!k) return { n: 0, days: 0, m: null, se: null };
  const m = ds.reduce((s, x) => s + x, 0) / k, se = k >= 2 ? Math.sqrt(ds.reduce((s, x) => s + (x - m) ** 2, 0) / (k - 1) / k) : null;
  return { n: rs.length, days: k, m: r3(m), se: se == null ? null : r3(se) };
}
const tOf = x => (fin(x.se) && x.se > 0 && fin(x.m) ? x.m / x.se : 0); // 날짜가 1개뿐·흔들림 0 → 0 (아직 모름)
const binOf = v => clamp(Math.floor(v / CC.bin) * CC.bin, CC.lo, CC.hi - CC.bin);

// 칸 맞추기: rows [{ cf, pct }] → { bins: [{ lo, n, m, wr, ev, w }], m0, n }
//  ev = 당긴 평균을 단조로 맞춘 값(%) · w = 당긴 승률을 단조로 맞춘 값(%)
export function calFit(rows = []) {
  const xs = (rows || []).filter(r => fin(r?.cf) && fin(r?.pct));
  if (!xs.length) return { bins: [], m0: null, n: 0 };
  const m0 = xs.reduce((s, r) => s + r.pct, 0) / xs.length, w0 = xs.filter(r => r.pct > 0).length / xs.length, p0 = Math.min(m0, 0);
  const by = new Map();
  for (const r of xs) { const b = binOf(r.cf); (by.get(b) || by.set(b, []).get(b)).push(r.pct); }
  const bins = [...by.entries()].sort((a, b) => a[0] - b[0]).map(([lo, ps]) => {
    const n = ps.length, m = ps.reduce((s, x) => s + x, 0) / n, wr = ps.filter(x => x > 0).length / n;
    return { lo, n, m: r3(m), wr: r3(wr), sm: (n * m + CC.k * p0) / (n + CC.k), sw: (n * wr + CC.k * w0) / (n + CC.k) };
  });
  const ev = pav(bins.map(b => b.sm), bins.map(b => b.n + CC.k)), wv = pav(bins.map(b => b.sw), bins.map(b => b.n + CC.k));
  return { bins: bins.map((b, i) => ({ lo: b.lo, n: b.n, m: b.m, wr: b.wr, ev: r3(ev[i]), w: Math.round(wv[i] * 100) })), m0: r3(m0), n: xs.length };
}
// 이웃 칸 합치기 (단조 증가 · 무게 평균)
export function pav(ys = [], ws = []) {
  const st = [];
  ys.forEach((y, i) => {
    st.push({ y, w: ws[i] ?? 1, c: 1 });
    while (st.length > 1 && st.at(-2).y > st.at(-1).y + 1e-12) { const b = st.pop(), a = st.pop(), w = a.w + b.w; st.push({ y: (a.y * a.w + b.y * b.w) / w, w, c: a.c + b.c }); }
  });
  return st.flatMap(b => Array(b.c).fill(b.y));
}
// 이 확신도의 칸 값 { ev, w } (칸이 없으면 가까운 칸)
export function calAt(fit, v) {
  if (!fit?.bins?.length || !fin(v)) return null;
  const lo = binOf(v); let b = fit.bins[0];
  for (const x of fit.bins) if (x.lo <= lo) b = x;
  return { ev: b.ev, w: b.w };
}
// 눈금 0점: 단조 평균이 0 이상이 되는 첫 칸 → d = x0 − 문턱 (±10 · x0 ≥ 💪 확신도 바닥) · 0 이상 칸이 없으면 +10 (가장 엄하게) · 칸이 없으면 0
export function calShift(fit, thr, floor = BS.confMin) {
  if (!fit?.bins?.length || !fin(thr)) return 0;
  const b = fit.bins.find(x => x.ev >= 0);
  const x0 = b ? (b === fit.bins[0] ? Math.min(b.lo, thr) : b.lo) : thr + CC.maxD;
  return Math.round(clamp(x0 - thr, Math.max(-CC.maxD, Math.min(0, floor - thr)), CC.maxD));
}
// 판정: 오래된 2/3 로 d · 최근 1/3 로 검사 → { ok, why, d, x0, fit(전체 · 보여 주기), a(맞춘 판단 · 최근), r(원래 판단 · 최근), band(전체), bf(앞), bt(뒤), n }
export function calJudge(rows = [], thr = 60) {
  const xs = (rows || []).filter(r => fin(r?.cf) && fin(r?.pct)).sort((a, b) => (a.at || 0) - (b.at || 0));
  const nF = Math.floor(xs.length * CC.fitFrac), old = xs.slice(0, nF), rec = xs.slice(nF);
  const fit = calFit(xs), d = calShift(calFit(old), thr);
  const lo = Math.min(thr, thr + d), hi = Math.max(thr, thr + d), inB = r => r.cf >= lo && r.cf < hi;
  const band = ms(xs.filter(inB).map(r => r.pct)), bf = dms(old.filter(inB)), bt = dms(rec.filter(inB));
  const A = dms(rec.filter(r => r.cf >= thr + d)), R = dms(rec.filter(r => r.cf >= thr));
  const t = tOf(bt), tt = t.toFixed(1);
  let ok = false, why;
  if (xs.length < CC.minRows) why = `채점된 줄 ${xs.length}/${CC.minRows}`;
  else if (!d) why = `눈금이 문턱 ${thr}과 같음 (바꿀 것 없음)`;
  else if (band.n < CC.minBand) why = `바뀌는 칸(${lo}~${hi - 1}) ${band.n}/${CC.minBand}줄`;
  else if (bt.n < CC.minBandT) why = `최근 1/3 의 바뀌는 칸 ${bt.n}/${CC.minBandT}줄 (검사할 줄 모자람)`;
  else if (d < 0 && !(bf.m > 0 && bt.m > 0 && t >= CC.tMin)) why = `문턱 아래 칸 앞 ${bf.m}% · 뒤 ${bt.m}% (날짜 t ${tt} · 덜 막아도 되는지 아직 모름)`;
  else if (d > 0 && !(bf.m < 0 && bt.m < 0 && t <= -CC.tMin)) why = `문턱 바로 위 칸 앞 ${bf.m}% · 뒤 ${bt.m}% (날짜 t ${tt} · 더 막아야 하는지 아직 모름)`;
  else if (!(A.m >= 0)) why = `최근 맞춘 판단 평균 ${A.m}% < 0`;
  else if (R.n && !(A.m >= R.m + (A.se ?? 0))) why = `최근 맞춘 판단 ${A.m}% < 원래 판단 ${R.m}% + 표준오차 ${A.se ?? 0}`;
  else { ok = true; why = `${d < 0 ? '문턱 아래' : '문턱 바로 위'} 칸 앞 ${bf.m}% · 뒤 ${bt.m > 0 ? '+' : ''}${bt.m}% (${bt.n}줄 · 날짜 t ${tt}) · 최근 맞춘 판단 ${A.m}% ≥ 원래 ${R.m ?? '-'}% + ${A.se ?? 0}`; }
  return { ok, why, d, x0: thr + d, fit, a: A, r: R, band, bf, bt, n: xs.length };
}
// 바꾼 뒤: 맞춘 값 덕분에만 산 거래 (cfc = [원래, 맞춘, 문턱, 눈금을 관문에 썼나] · 원래 < 문턱 ≤ 맞춘 · 썼음 1)
export function calBack(trades = [], mode = null, since = 0) {
  const okM = m => !mode || (m || 'dry') === mode, tAt = t => Date.parse(t.opened || t.at) || 0;
  const r = ms((trades || []).filter(t => okM(t.mode) && t.mode !== 'hand' && !t.gone && fin(t.pct) && Array.isArray(t.cfc) && t.cfc[3] === 1 && t.cfc[0] < t.cfc[2] && t.cfc[1] >= t.cfc[2] && tAt(t) > since).map(t => t.pct));
  return { r, back: r.n >= CC.backN && r.m + (r.se ?? 0) < 0 };
}
export const calAll = () => { try { const s = load(CC.key, null); return s && typeof s === 'object' ? s : {}; } catch { return {}; } };
export const calSt = (mode = 'dry') => calAll()[mode || 'dry'] || {};
export const calOn = (mode = 'dry', f = 1) => { const s = calSt(mode); return !!s.on && (s.f || 1) === f && fin(s.d); };
// 관문 값: 원래 v · 이번 판단의 문턱 thr → { cv(맞춘 값), d, on, held, ev, w } (모르면 cv = v)
//  🔧 v206 검토: 켠 때의 문턱과 다르면(🌵 완화 중 등) 이번엔 안 씀 (held) · 바닥: 맞춘 값으로 통과해도 원래 값 ≥ 💪 확신도 바닥
export function calOf(v, mode = 'dry', f = 1, thr = null) {
  if (!fin(v)) return null;
  const s = calSt(mode), same = (s.f || 1) === f, on0 = !!s.on && same && fin(s.d), on = on0 && (thr == null || s.thr === thr) && (v - s.d < thr || v >= BS.confMin || thr == null);
  const d = on ? s.d : same && fin(s.sd) ? s.sd : 0, at = same && s.fit ? calAt(s.fit, v) : null;
  return { cv: clamp(v - d, 0, 100), d, on, ...(on0 && !on ? { held: 1 } : {}), ...(at ? { ev: at.ev, w: at.w } : {}) };
}
// 10분마다 (cgTick): 그림자 d 갱신 · 증명되면 바꿈 · 바꾼 뒤 나쁘면 되돌림 → { changed, on, why } | null
//  thr: 🌵 가뭄 완화·🛡 안전망을 뺀 기본 문턱 (💪 매수 강도 · 자동 맞춤 cfT)
export function calMaybe(trades, ghosts, mode = 'dry', thr = 60, nf = false, now = Date.now()) {
  if (mode === 'hand' || !fin(thr)) return null;
  const f = nf ? 2 : 1, all = calAll(); let cur = all[mode] || {};
  if ((cur.f || 1) !== f) cur = { since: now, f }; // 식이 바뀌면 처음부터 (그 뒤 줄로)
  const era = aceEraAt();
  if (era > 0 && !(cur.since >= era)) { // 🧠 v226.17 승우 모델 바뀜 → 처음부터 (모델 바뀐 시각 뒤 줄로만)
    const why = '🧠 승우 모델이 바뀌어 눈금을 처음부터 다시 모음';
    save(CC.key, { ...all, [mode]: { on: false, at: now, since: era, why, f } });
    return { changed: !!cur.on, on: false, why };
  }
  const rows = cgRows(trades, ghosts, mode, nf).filter(r => !(r.at <= (cur.since || 0)));
  const keep = cur.since ? { since: cur.since } : {};
  if (cur.on) {
    if (cur.thr !== thr) { // 기본 문턱이 바뀜 → 그림자로 (다른 문턱 조정과 겹쳐 세지 않게) · 줄이 10개 늘면 새 문턱으로 다시 판정
      const why = `기본 문턱이 ${cur.thr} → ${thr}로 바뀌어 눈금을 그림자로 내림 (줄 ${CC.every}개 늘면 다시 판정)`;
      save(CC.key, { ...all, [mode]: { on: false, at: now, why, sd: cur.d, fit: cur.fit, n: cur.n ?? rows.length, thr, f, ...keep } });
      return { changed: true, on: false, why };
    }
    const k = calBack(trades, mode, cur.at || 0);
    if (!k.back) return { changed: false, on: true, why: cur.why || '' };
    const why = `맞춘 값 덕분에만 산 ${k.r.n}건 평균 ${k.r.m}% → 원래 확신도로 되돌림`;
    save(CC.key, { ...all, [mode]: { on: false, at: now, since: now, why, back: 1, f } });
    return { changed: true, on: false, why };
  }
  if (fin(cur.n) && rows.length < cur.n + CC.every) return { changed: false, on: false, why: cur.why || '' }; // 🔧 v206 검토: 줄이 10개 늘 때만 (문턱이 바뀌어도 다시 안 봄)
  const j = calJudge(rows, thr);
  const slim = { bins: j.fit.bins.map(b => ({ lo: b.lo, n: b.n, ev: b.ev, w: b.w })) };
  save(CC.key, { ...all, [mode]: { on: j.ok, at: now, why: j.why, sd: j.d, ...(j.ok ? { d: j.d, x0: j.x0 } : {}), fit: slim, n: j.n, thr, band: j.band, f, ...keep } });
  return { changed: j.ok, on: j.ok, why: j.why };
}
export function calLine(mode = 'dry') {
  const s = calSt(mode), dd = d => (d > 0 ? `+${d}` : `${d}`);
  if (s.on) return `🎯 확신도 눈금 사용 중: 원래 확신도 ${s.x0 ?? s.thr + s.d}↑면 통과 (문턱 ${s.thr} ${dd(s.d)}점 · 문턱이 ${s.thr}일 때만 · ${s.why || ''})`;
  return `🎯 확신도 눈금 그림자 (판단은 원래 값${fin(s.sd) && s.sd ? ` · 맞추면 문턱 ${dd(s.sd)}점` : ''}${s.why ? ` · ${s.why}` : ' · 줄 모으는 중'})`;
}
