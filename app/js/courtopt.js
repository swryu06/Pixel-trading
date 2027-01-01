// 🧮 v228.245 청문회실 비교 엔진 (보기만 · 실전 규칙 안 바꿈 · AI 0원)
//  유진이 판 실전 거래마다 산 뒤 4시간의 빗썸 1분봉을 한 번 받아 숫자 78개로 줄여 두고 → 손절폭 × 추적 스탑 × 보유시간 216개를 한꺼번에 비교
//  손절은 '원래 손절'보다 절대 안 넓어짐 · 한 봉 안에서는 저가를 먼저 봄 (나쁜 쪽)
//  판사 검사: ① 부트스트랩 1,000번 → 운일 확률 10% 이하만 10,000번으로 최종 (이웃 거래끼리 묶어 다시 뽑기) → 216개를 다 시험했을 때 '운으로 나온 1등'보다 확실히 나은가
//   ② 앞 절반·뒤 절반 둘 다 나은가  ③ 매매수 유지율  · 순서 섞기 1,000번은 최대 낙폭 확인용으로만 (합계는 순서와 상관없어 운을 못 거름)
//  견주는 값: 실제 손익과 '같은 계산법으로 센 원래 손절·목표(60분)' 중 더 좋은 쪽 (계산법 차이로 좋아 보이는 것 막기)
import { load, save, roWatch } from './store.js';
import { dwBars } from './yjdipwait.js';

export const OPT_CONFIG = Object.freeze({
  sl: Object.freeze([0.3, 0.4, 0.5, 0.6, 0.8, 0]),    // 손절폭 % (0 = 원래 손절)
  tr: Object.freeze([0.3, 0.4, 0.6, 0.8, 1, 0]),      // 고점에서 이만큼 내려오면 팖 % (0 = 추적 없이 원래 목표)
  hold: Object.freeze([20, 40, 60, 90, 120, 240]),    // 최대 보유 분
  costPct: 0.13, baseHold: 60,                        // 왕복 비용 % · 견줄 '원래 방식'의 보유 분
  boot: 1000, boot2: 10000, near: 0.1, block: 5, pMax: 0.05, shuffle: 1000,    // 다시 뽑기 수(1차 · 2차) · 1차가 이 아래면 2차로 · 묶음 · 운일 확률 한도 · 순서 섞기 수
  minN: 60, minGain: 1, keepMin: 80, top: 3,          // 판결에 필요한 거래 수 · 1만원당 적어도 이만큼(원) 나음 · 매매수 유지율 %
  everyMs: 30e3, tries: 3, pages: 3, gapMin: 30, keep: 400, redo: 25, evalMs: 3600e3, seed: 20270101,
});
export const OPT_KEY = 'courtOpt', OPT_ROWS = 'courtOptRows', ROT_CUT = Date.UTC(2026, 11, 30, 18); // 무덤칸 사유를 굳힌 시각
const C0 = OPT_CONFIG, M = 60e3, fin = Number.isFinite, arr = v => (Array.isArray(v) ? v : []), obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0);
const ld = (k, d) => { try { return load(k, d); } catch { return d; } };
export const optLoad = () => obj(ld(OPT_KEY, null)), optRows = () => obj(ld(OPT_ROWS, null));
const openAt = t => Date.parse(t.opened || '') || Date.parse(t.at || '') - (+t.holdMin || 0) * M;
export const optTrades = T => { const seen = new Set(); return arr(T).filter(t => t?.mode === 'live' && !t.gone && t.pct != null && fin(+t.pct) && (/^tk:/.test(t.via || '') || t.via === 'desk' || t.via === 'sqzh') && t.pid && !seen.has(t.pid) && seen.add(t.pid)).map(t => ({ id: t.pid, m: t.market, a: openAt(t), c: Date.parse(t.at), e: +t.entry, sl: +t.stopPct0, tg: +t.targetPct0, d: +t.pct })); };

// ── 거래 하나 → [코인, 산 시각, 실제 %, [나간 분, %×1000] × 36, 보유시간별 종가 %×1000 × 6] | null
export function optRow(t, B, C = C0) {
  if (!(t?.e > 0) || !(t.sl > 0) || !(t.tg > 0) || !(t.a > 0)) return null;
  const m0 = Math.floor(t.a / M) * M, end = t.a + C.hold.at(-1) * M, X = arr(B).filter(b => b.at > m0 && b.at + M <= end), g = v => (v / t.e - 1) * 100;
  if (!X.length || X[0].at - t.a > C.gapMin * M || end - X.at(-1).at > C.gapMin * M) return null;
  const x = [], k = v => Math.round(v * 1000);
  for (const s of C.sl) for (const tr of C.tr) {
    let st = -(s > 0 ? Math.min(s, t.sl) : t.sl), pk = 0, out = [0, 0];
    for (const b of X) {
      const min = Math.ceil((b.at + M - t.a) / M);
      if (g(b.l) <= st) { out = [min, k(Math.min(st, g(b.o)))]; break; }
      if (!tr && g(b.h) >= t.tg) { out = [min, k(t.tg)]; break; }
      if (tr) { pk = Math.max(pk, g(b.h)); st = Math.max(st, pk - tr); }
    }
    x.push(...out);
  }
  return [t.m, t.a, t.d, x, C.hold.map(h => k(g((X.filter(b => b.at + M <= t.a + h * M).at(-1) || X[0]).c)))];
}
export const optCombos = (C = C0) => C.sl.flatMap((s, i) => C.tr.flatMap((t, j) => C.hold.map((h, l) => ({ s, t, h, q: i * C.tr.length + j, l }))));
export const optName = c => `${c.s ? `손절 ${c.s}%` : '원래 손절'} · ${c.t ? `추적 ${c.t}%` : '원래 목표'} · ${c.h}분`;
// 조합의 거래 하나 → [비용 뺀 %, 들고 있던 분]
const cell = (r, c, C) => { const m = r[3][c.q * 2], hit = m > 0 && m <= c.h; return [(hit ? r[3][c.q * 2 + 1] : r[4][c.l]) / 1000 - C.costPct, hit ? m : c.h]; };
// 씨앗이 같으면 같은 결과 (다시 열어도 판결이 안 흔들림)
export const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const mddOf = xs => { let s = 0, p = 0, d = 0; for (const x of xs) { s += x; p = Math.max(p, s); d = Math.max(d, p - s); } return d; };
const stat = xs => { const w = xs.filter(x => x > 0), l = xs.filter(x => x < 0), m = mean(xs), sd = xs.length > 1 ? Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1)) : 0; return { per: r1(m * 100), win: xs.length ? r2(w.length / xs.length) : 0, rr: w.length && l.length ? r2(mean(w) / -mean(l)) : null, sh: sd > 0 ? r2(m / sd) : 0, mdd: Math.round(mddOf(xs) * 100) }; };
// 같은 코인을 아직 들고 있어 못 샀을 거래를 뺀 비율 %
function keepPct(R, H) { const end = {}; let n = 0; R.forEach((r, i) => { if (r[1] < (end[r[0]] || 0)) return; n++; end[r[0]] = r[1] + H[i] * M; }); return R.length ? r1(n / R.length * 100) : 0; }

// ── 공통 검증 (비교 엔진·유진 ML 이 같이 씀): 후보 N개를 다 시험했을 때 '운으로 나온 1등' 분포
//  stat(뽑은 거래 번호들, out): 후보마다 '지금보다 나은 정도' → { g: 실제 값, p(k): 운일 확률, luck: 아무 효과 없어도 1등이 닿는 값 }
export async function bootMax(n, N, stat, C = C0, pause = () => null) {
  const rnd = rng(C.seed), idx = Int32Array.from({ length: n }, (_, i) => i), g = new Float64Array(N), out = new Float64Array(N), mx = new Float64Array(C.boot); stat(idx, g);
  for (let b = 0; b < C.boot; b++) {
    if (b % (C.nap || 50) === (C.nap || 50) - 1) await pause();
    for (let i = 0, j = 0; i < n; i++) idx[i] = j = i === 0 || rnd() < 1 / C.block ? Math.floor(rnd() * n) : (j + 1) % n;
    stat(idx, out); let m = -Infinity; for (let k = 0; k < N; k++) m = Math.max(m, out[k] - g[k]); mx[b] = m;
  }
  const s = [...mx].sort((a, b) => a - b); return { g, p: k => (s.filter(x => x >= g[k]).length + 1) / (C.boot + 1), luck: s[Math.min(C.boot - 1, Math.floor(C.boot * (1 - C.pMax)))] };
}

// 🔬 v228.248 2단계 심사: 1차 1,000번에서 운일 확률 10% 이하인 후보만 2차 10,000번으로 최종 판정 (통과선 5% 그대로)
//  2차도 '다 시험한 후보 중 1등' 분포로 셈 → 유력한 것만 골라 보느라 기준이 느슨해지지 않음 · 씨앗이 달라 1차와 따로 뽑음
export async function boot2(n, N, stat, C = C0, pause = () => null) {
  const A = await bootMax(n, N, stat, C, pause), near = k => A.p(k) <= C.near; if (!(C.boot2 > C.boot) || ![...A.g.keys()].some(near)) return { ...A, two: () => 0 };
  const B = await bootMax(n, N, stat, { ...C, boot: C.boot2, seed: C.seed + 101, nap: 200 }, pause); return { g: A.g, p: k => (near(k) ? B : A).p(k), luck: B.luck, two: k => (near(k) ? 1 : 0) };
}
export const luckTx = (p, two) => `운일 확률 ${two ? (p * 100).toFixed(1) : Math.round(p * 100)}%${two ? ' (1만 번 확인)' : ''}`;

// ── 216개 비교 + 판결 (pause: 매매를 안 막게 중간중간 쉼)
export async function optEval(rows, C = C0, { pause = () => null, now = Date.now() } = {}) {
  const R = arr(rows).filter(r => Array.isArray(r) && r[3]?.length === C.sl.length * C.tr.length * 2 && r[4]?.length === C.hold.length).sort((a, b) => a[1] - b[1]), n = R.length;
  if (n < C.minN) return { at: now, n, few: 1 };
  const K = optCombos(C), N = K.length, V = K.map(c => R.map(r => cell(r, c, C))), act = R.map(r => r[2]), bi = K.findIndex(c => !c.s && !c.t && c.h === C.baseHold), base = V[bi].map(v => v[0]);
  const useB = mean(base) > mean(act), ref = useB ? base : act, D = new Float64Array(n * N);
  for (let k = 0; k < N; k++) for (let i = 0; i < n; i++) D[i * N + k] = V[k][i][0] - ref[i];
  const J = await boot2(n, N, (ix, o) => { o.fill(0); for (const i of ix) for (let k = 0, q = i * N; k < N; k++) o[k] += D[q + k]; for (let k = 0; k < N; k++) o[k] /= n; }, C, pause), g = J.g, rnd = rng(C.seed + 1);
  const h = n >> 1, half = (xs, a, z) => mean(xs.slice(a, z)) * 100, ord = [...g.keys()].sort((a, b) => g[b] - g[a]), luck = r1(J.luck * 100);
  const top = [];
  for (const k of ord.slice(0, C.top)) {
    const xs = V[k].map(v => v[0]), s = stat(xs), d1 = half(xs, 0, h) - half(ref, 0, h), d2 = half(xs, h) - half(ref, h), q = { ...K[k], ...s, gain: r1(g[k] * 100), p: Math.round(J.p(k) * 1e4) / 1e4, two: J.two(k), h1: r1(half(xs, 0, h)), h2: r1(half(xs, h)), d1: r1(d1), d2: r1(d2), keep: keepPct(R, V[k].map(v => v[1])) };
    const Y = [...xs], dd = []; for (let b = 0; b < C.shuffle; b++) { for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [Y[i], Y[j]] = [Y[j], Y[i]]; } dd.push(mddOf(Y)); } await pause();
    q.mdd95 = Math.round(dd.sort((a, b) => a - b)[Math.floor(C.shuffle * 0.95)] * 100);
    q.no = [q.gain < C.minGain ? `지금보다 나은 게 1만원당 ${q.gain}원뿐` : '', q.p > C.pMax ? luckTx(q.p, q.two) : '', !(d1 > 0) ? '앞 절반에서 더 나쁨' : '', !(d2 > 0) ? '뒤 절반에서 더 나쁨' : '', q.keep < C.keepMin ? `매매수 ${q.keep}%만 남음` : ''].filter(Boolean);
    q.ok = q.no.length ? 0 : 1; top.push(q);
  }
  // 앞 절반에서만 고른 1등이 뒤 절반에서도 통하나
  const fk = [...g.keys()].sort((a, b) => half(V[b].map(v => v[0]), 0, h) - half(V[a].map(v => v[0]), 0, h))[0], fx = V[fk].map(v => v[0]);
  return { at: now, n, N, top, luck, ref: useB ? 'base' : 'act', act: { ...stat(act), h1: r1(half(act, 0, h)), h2: r1(half(act, h)) }, base: stat(base), is: { ...K[fk], h1: r1(half(fx, 0, h)), h2: r1(half(fx, h)), r2: r1(half(ref, h)) } };
}

// ── 🪦 '3연패 코인 48시간 격리'를 버린 사유 (굳힌 시각까지의 일지에서 한 번 세어 저장 · 코드에 숫자 안 적음)
export function rotStat(T, cut = ROT_CUT) {
  const L = optTrades(T).filter(t => t.c <= cut).sort((a, b) => a.c - b.c), q = [], rest = [];
  for (const t of L) { const H = L.filter(x => x.m === t.m && x.c <= t.a).slice(-3); (H.length === 3 && H.every(x => x.d < 0) && t.a - H[2].c < 48 * 3600e3 ? q : rest).push(t.d); }
  return q.length && rest.length ? { n: q.length, per: r1(mean(q) * 100), rn: rest.length, rper: r1(mean(rest) * 100) } : null;
}
const sg = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}원`;
export const rotText = (x = optLoad().rot) => (x?.n ? `실제 기록: 격리로 빠질 ${x.n}건이 1만원당 ${sg(x.per)}으로 나머지 ${x.rn}건 ${sg(x.rper)}보다 나았음 → 실전 미적용 확정` : '');

// ── 시세 받기 (30초에 거래 하나 · 새 거래부터) + 다 모이면 비교
const Q = { at: 0, busy: false, bad: {}, ev: 0 }; export const optReset = () => { Object.assign(Q, { at: 0, busy: false, bad: {}, ev: 0 }); };
const kst = t => new Date(t + 9 * 3600e3).toISOString().slice(0, 19) + '+09:00', off = e => roWatch() || !!e?.roOn, nap = () => new Promise(r => setTimeout(r, 0));
export async function optTick(eng, trades, now = Date.now(), C = C0) {
  if (Q.busy || now - Q.at < C.everyMs || off(eng) || !eng?.api?.candles) return ''; Q.at = now; Q.busy = true;
  try {
    const st = optLoad(), all = trades(); if (!st.rot) { const rot = rotStat(all); if (rot) { save(OPT_KEY, { ...st, rot }); return 'rot'; } }
    const T = optTrades(all).slice(-C.keep), R = optRows(), H = C.hold.at(-1) * M, W = T.filter(t => R[t.id] === undefined && now - t.a - H > 2 * M), t = W.at(-1), n = T.filter(x => Array.isArray(R[x.id])).length, old = +st.res?.n || 0;
    if (n >= C.minN && (st.res?.last !== T.filter(x => Array.isArray(R[x.id])).at(-1)?.id || n !== old) && (!W.length || n - old >= C.redo) && now - Q.ev >= (W.length ? 0 : C.evalMs)) {
      Q.ev = now; const L = T.filter(x => Array.isArray(R[x.id])), res = await optEval(L.map(x => R[x.id]), C, { pause: nap, now }); if (off(eng)) return '';
      save(OPT_KEY, { ...optLoad(), res: { ...res, last: L.at(-1).id }, wait: W.length }); return 'eval';
    }
    if ((st.wait ?? -1) !== W.length || st.rows !== n) save(OPT_KEY, { ...optLoad(), wait: W.length, rows: n });
    if (!t) return '';
    let row = 0, err = 0;
    if (t.e > 0 && t.sl > 0 && t.tg > 0) {
      try {
        const by = new Map(); let to = Math.floor((t.a + H) / M) * M + M;
        for (let i = 0; i < C.pages && to > t.a; i++) { const p = dwBars(await eng.api.candles(t.m, 1, 200, kst(to))); if (!p.length) break; for (const b of p) by.set(b.at, b); const a = Math.min(...p.map(b => b.at)); if (!(a < to)) break; to = a; }
        row = optRow(t, [...by.values()].sort((a, b) => a.at - b.at), C);
      } catch { row = null; err = 1; }
      if (!row) { Q.bad[t.id] = (Q.bad[t.id] || 0) + (err ? 0.05 : 1); // 연결 오류는 거의 안 셈 (30분 넘게 끊겨야 포기)
        if (Q.bad[t.id] < C.tries) return 'retry'; row = 0; }
    }
    if (off(eng)) return '';
    const ids = new Set(T.map(x => x.id)), keep = Object.fromEntries(Object.entries(optRows()).filter(([k]) => ids.has(k))); keep[t.id] = row; save(OPT_ROWS, keep); return 'row';
  } finally { Q.busy = false; }
}
export function optInstall(eng, { on = () => true, trades = () => [], setI = setInterval } = {}) {
  if (!eng || eng.__optOn) return false; eng.__optOn = true;
  const t = setI(() => { if (on()) optTick(eng, trades).catch(() => {}); }, 10e3); t?.unref?.(); return true;
}

// ── 화면 (⚖ 탭)
const cls = v => (v > 0.05 ? 'zup' : v < -0.05 ? 'zdn' : ''), hm = t => new Date(t + 9 * 3600e3).toISOString().slice(5, 16).replace('-', '/').replace('T', ' ');
export function optHtml(esc = s => String(s), st = optLoad()) {
  try {
    const r = st.res, w = +st.wait || 0, hd = '<div class="zc opt"><h3>🧮 손절·추적·보유시간 비교 <small>유진 · 보기만</small></h3>', wait = w ? `<p class="note">지난 거래 시세를 받는 중이에요. ${+st.rows || 0}건 끝 · ${w}건 남음 (30초에 하나)</p>` : '';
    if (!r?.top) return `${hd}${wait || `<p class="note">4시간이 지난 유진 거래가 ${C0.minN}건 모이면 비교해요.</p>`}</div>`;
    const td = v => `<td class="${cls(v)}">${sg(v)}</td>`, tr = (k, x) => `<tr><td>${k}</td>${td(x.per)}<td>${Math.round(x.win * 100)}%</td><td>${x.rr ?? '—'}</td><td>−${x.mdd.toLocaleString()}원</td><td>${x.sh}</td></tr>`, ok = r.top.filter(x => x.ok).length;
    return `${hd}<p class="cl"><b>판사</b>${ok ? `${r.N}개 중 1~${r.top.length}등을 검사해 ${ok}개가 통과했어요. 실전은 안 바꿔요.` : `1~${r.top.length}등 모두 ❌ 기각. 지금 방식을 그대로 둬요.`}</p>${wait}
<table class="zt"><tr><th>거래 ${r.n}건</th><th>1만원당</th><th>승률</th><th>손익비</th><th>최대 낙폭</th><th>샤프</th></tr>${tr('실제', r.act)}${tr('원래 방식 계산', r.base)}${r.top.map((x, i) => tr(`${i + 1}등`, x)).join('')}</table>
${r.top.map((x, i) => `<details data-k="op${i}"><summary><span class="cs"><small>${i + 1}등 ${x.ok ? '✅ 통과' : '❌ 기각'}</small><b>${esc(optName(x))}</b></span></summary><p class="note">${x.ok ? '검사를 모두 통과' : `기각 이유: ${esc(x.no.join(' · '))}`}<br>지금보다 ${sg(x.gain)} · ${luckTx(x.p, x.two)} · 매매수 ${x.keep}% 유지<br>앞 절반 ${sg(x.h1)} (지금보다 ${sg(x.d1)}) · 뒤 절반 ${sg(x.h2)} (${sg(x.d2)})<br>순서를 ${C0.shuffle.toLocaleString()}번 섞었을 때 나쁜 쪽 최대 낙폭 −${x.mdd95.toLocaleString()}원</p></details>`).join('')}
<p class="note">${r.N}개를 시험하면 아무 효과가 없어도 1등이 ${sg(r.luck)}까지 좋아 보일 수 있어요. 그보다 나아야 통과해요.</p><p class="note">앞 절반에서만 고른 1등(${esc(optName(r.is))})은 뒤 절반에서 ${sg(r.is.h2)}, 견준 방식은 ${sg(r.is.r2)}이었어요.</p><p class="note">${hm(r.at)} 계산 · 왕복 비용 ${C0.costPct}% 뺌 · 낙폭은 매번 1만원씩 샀을 때 · 손절은 원래보다 안 넓혀요.</p></div>`;
  } catch { return ''; }
}
