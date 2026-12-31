// 📈 유진 주식 전략 과거 시험 (7단계 · 주문 없음 · 앱과 같은 yjsstrat.js·yjsrisk.js 를 그대로 씀)
//  쓰는 법: node scripts/yj-backtest.mjs <1분봉 폴더> [--json 결과파일]   · 폴더 안 파일: { mc:'KR'|'US', sym, b:[[시작초,o,h,l,c,v],…] }
//  가정: 신호 봉이 끝난 다음 봉 시가 + 호가차 반 + 미끄러짐에 삼 · 한 봉 안에 손절·목표가 같이 닿으면 손절로 봄 · 🇰🇷 호가차 = 1호가 · 🇺🇸 3bp · 그 시각 거래대금 위 20종목만 봄
//  못 거르는 것: 지금 인기 종목으로 고른 목록이라 결과가 실제보다 좋게 나올 수 있음 (생존 편향) · 기간이 짧음 (야후 1분봉 = 최근 29일)
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import os from 'node:os';
import { YJT, yjtPropose, yjtExit, yjtTick, yjtRound } from '../app/js/yjsstrat.js';
import { YJR, yjrCheck, yjrBook } from '../app/js/yjsrisk.js';
import { yjiPrep, yjiDirection } from '../app/js/yjsind.js';
import { yjsDefaultSession, YJS_PROXY } from '../app/js/yjsdata.js';
import { YJC } from '../app/js/yjsscan.js';
const MIN = 60e3, TOP = 20, FX = 1400;
const DF = { KR: new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }), US: new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }) };
const day = (mc, t) => DF[mc].format(t);
// 한 장: 종목마다 분 칸에 맞춘 봉 (거래 없는 분 = 앞 종가·거래량 0)
function session(mc, d, files) {
  const sess = yjsDefaultSession(mc, d); if (!sess) return null;
  const N = Math.round((sess.e - sess.s) / MIN), out = {};
  for (const f of files) {
    const m = new Map(); for (const [t, ...x] of f.b) { const e = t * 1e3 + MIN; if (e > sess.s && e <= sess.e) m.set(Math.round((e - sess.s) / MIN), x); }
    if (m.size < N * 0.7) continue;
    const B = []; let pc = null, val = 0; const cum = [];
    for (let i = 1; i <= N; i++) {
      let x = m.get(i); if (!x) { if (pc == null) { B.length = 0; break; } x = [pc, pc, pc, pc, 0]; }
      const [o, h, l, c, v] = x; B.push([sess.s + i * MIN, o, Math.max(o, h, l, c), Math.min(o, h, l, c), c, v]); pc = c; val += c * v; cum.push(val);
    }
    if (B.length === N) out[f.sym.replace(/\.K[SQ]$/, '')] = { B, cum };
  }
  return { sess, N, S: out };
}
function runDay({ mc, d, files }) {
  const X = session(mc, d, files); if (!X) return { tr: [], sig: 0 };
  const { sess, N, S } = X, prox = YJS_PROXY[mc].find(s => S[s]), syms = Object.keys(S).filter(s => !YJS_PROXY[mc].includes(s)), tr = [], why = {}, pos = {}, cool = {};
  const half = (px, m = mc) => (m === 'KR' ? yjtTick('KR', px) / 2 : px * 1.5e-4), spr = px => half(px) * 2 / px * 1e4;
  const C = YJT[mc], k = mc === 'US' ? FX : 1, close = (s, p, i, px, w) => { const f = Math.max(yjtRound(mc, (px - half(px)) * (1 - YJT.slip), -1), 1e-4), net = (p.qty * f * (1 - C.fee - C.tax) - p.paid) * k; tr.push({ mc, d, sym: s, setup: p.setup, score: p.score, t0: p.at, t1: sess.s + i * MIN, net, pct: net / (p.paid * k) * 100, r: (f - p.entry) / (p.entry - p.stop0), why: w, mfe: p.hi / p.entry * 100 - 100, mae: p.lo / p.entry * 100 - 100 }); delete pos[s]; cool[s] = i; };
  for (let i = YJT.minBars; i < N; i++) { // i = 끝난 봉 수 · 지금 = sess.s + i분
    const now = sess.s + i * MIN;
    let dir = null; if (prox) { const v = yjiDirection(yjiPrep(S[prox].B.slice(0, i), sess, now), sess).v; dir = { sym: prox, ema: v.ema, vw: v.vwap }; }
    for (const s of Object.keys(pos)) { // 방금 끝난 봉 i 안에서
      const p = pos[s], b = S[s].B[i - 1]; if (b[0] <= p.at) continue;
      if (p.next) { close(s, p, i, b[1], p.next); continue; } // 앞 봉 끝 판단 → 이 봉 시가
      p.lo = Math.min(p.lo, b[3]);
      const h = half(b[1]);
      if (b[3] - h <= p.stop) { close(s, p, i, Math.min(b[1], p.stop + h), p.stop > p.stop0 ? 'be' : 'stop'); continue; }
      p.hi = Math.max(p.hi, b[2]);
      if (b[2] - h >= p.target) { close(s, p, i, Math.max(b[1], p.target + h), 'target'); continue; }
      const hiX = yjtExit({ pos: p, px: Math.min(b[2] - h, p.target * 0.99999), t: now }); p.stop = Math.max(p.stop, hiX.stop); // 봉 고가로 본전선 올림 → 다음 봉부터
      const x = yjtExit({ pos: { ...p, stop: Math.min(p.stop, (b[4] - h) * 0.99999) }, px: b[4] - h, t: now, bars: S[s].B.slice(0, i), sess, ct: now, dir }); if (x.exit) p.next = x.why;
    }
    if (now >= sess.e - C.lastEntryMin * MIN) continue;
    const L = YJC[mc], top = syms.filter(s => S[s].cum[i - 1] >= L.minValue).sort((a, b) => S[b].cum[i - 1] - S[a].cum[i - 1]).slice(0, TOP);
    for (const s of top) {
      if (pos[s] || i - (cool[s] ?? -99) < 30) continue;
      const B = S[s].B, px = B[i - 1][4]; if (px < L.pxMin || px > L.pxMax || spr(px) > YJR.maxSprBp[mc]) continue;
      const r = yjtPropose({ mc, sym: s, bars: B.slice(0, i), sess, ct: now, t: now, dir, sprBp: spr(px), maxSprBp: YJR.maxSprBp[mc] });
      if (!r.ok) { why[r.why] = (why[r.why] || 0) + 1; continue; }
      const o = B[i][1], q = { bid: o - half(o), ask: o + half(o), askQty: 1e9, rx: now }, eq = YJR.capKRW, bk = { ...yjrBook(0), usd: YJR.capKRW / 2 / FX, day: 'x', sod: eq };
      const c = yjrCheck({ p: r.p, bk, eq, day: 'x', t: now, q, phase: 'regular', elig: true, lag: 0, fx: FX, costs: { fee: C.fee, tax: C.tax, slip: YJT.slip } });
      if (!c.ok) { why['r_' + c.why] = (why['r_' + c.why] || 0) + 1; continue; }
      const f = yjtRound(mc, q.ask * (1 + YJT.slip), 1);
      pos[s] = { mc, setup: r.p.setup, score: r.p.score, at: now, qty: c.qty, entry: f, stop0: r.p.stop, stop: r.p.stop, target: r.p.target, vwap0: r.p.vwap, paid: c.qty * f * (1 + C.fee), sessE: sess.e, hi: f, lo: f };
    }
  }
  return { tr, why };
}
export function stats(T) {
  const n = T.length, W = T.filter(x => x.net > 0), s = a => a.reduce((z, x) => z + x.net, 0), g = -s(T.filter(x => x.net <= 0));
  const m = n ? T.reduce((a, x) => a + x.pct, 0) / n : 0, sd = n > 1 ? Math.sqrt(T.reduce((a, x) => a + (x.pct - m) ** 2, 0) / (n - 1)) : 0;
  return { n, win: n ? +(W.length / n * 100).toFixed(1) : 0, pf: g > 0 ? +(s(W) / g).toFixed(2) : null, pct: +m.toFixed(3), t: sd ? +(m / sd * Math.sqrt(n)).toFixed(2) : 0, net: Math.round(s(T)), r: n ? +(T.reduce((a, x) => a + x.r, 0) / n).toFixed(2) : 0, hold: n ? +(T.reduce((a, x) => a + x.t1 - x.t0, 0) / n / MIN).toFixed(0) : 0 };
}
// 규칙대로 한 번에 하나 + 연패면 쉼 (실제 모의와 가장 가까움 · streak/restMs 로 규칙 비교)
export function oneAtATime(T, { streak = YJR.lossStreak, restMs = YJR.streakRestMs } = {}) {
  let end = 0, d = '', st = 0; const o = [];
  for (const x of T.slice().sort((a, b) => a.t0 - b.t0 || b.score - a.score)) { const k = x.mc + x.d; if (k !== d) { d = k; st = 0; end = 0; } if (x.t0 < end) continue; o.push(x); st = x.net < 0 ? st + 1 : 0; end = x.t1; if (st >= streak) { end += restMs; st = 0; } }
  return o;
}
if (!isMainThread) parentPort.on('message', j => (j ? parentPort.postMessage(runDay(j)) : process.exit(0)));
else if (process.argv[1]?.endsWith('yj-backtest.mjs')) {
  const dir = process.argv[2]; if (!dir) { console.log('쓰는 법: node scripts/yj-backtest.mjs <1분봉 폴더>'); process.exit(1); }
  // 메모리 아끼기: 봉은 숫자 배열 하나로 · 하루치씩만 일꾼에게
  const F = [], J = [];
  for (const f of readdirSync(dir).filter(f => f.endsWith('.json'))) {
    const o = JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')), a = new Float64Array(o.b.length * 6), ds = {};
    o.b.forEach((b, i) => { a.set(b, i * 6); const d = day(o.mc, b[0] * 1e3); if (!ds[d]) ds[d] = [i, i + 1]; else ds[d][1] = i + 1; }); F.push({ mc: o.mc, sym: o.sym, a, ds });
  }
  for (const mc of ['KR', 'US']) for (const d of [...new Set(F.filter(f => f.mc === mc).flatMap(f => Object.keys(f.ds)))].sort()) J.push({ mc, d });
  const make = j => ({ ...j, files: F.filter(f => f.mc === j.mc && f.ds[j.d]).map(f => { const [x, y] = f.ds[j.d], b = []; for (let i = x; i < y; i++) b.push([...f.a.subarray(i * 6, i * 6 + 6)]); return { sym: f.sym, b }; }) });
  const Q = [...J], R = [], n = Math.min(3, Math.max(1, os.cpus().length - 1));
  await Promise.all(Array.from({ length: n }, () => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url)); const go = () => { const j = Q.shift(); w.postMessage(j ? make(j) : null); }; w.on('message', m => { R.push(m); go(); }); w.on('error', no); w.on('exit', ok); go(); })));
  const T = R.flatMap(r => r.tr).sort((a, b) => a.t0 - b.t0), why = {}; for (const r of R) for (const [k, v] of Object.entries(r.why || {})) why[k] = (why[k] || 0) + v;
  const show = (n, a) => { const s = stats(a); console.log(`${n.padEnd(26)} ${String(s.n).padStart(5)}건 승률 ${s.win}% PF ${s.pf} 건당 ${s.pct}% (t ${s.t}) 평균R ${s.r} 합 ${s.net}원 보유 ${s.hold}분`); };
  for (const mc of ['KR', 'US']) {
    const A = T.filter(x => x.mc === mc), ds = [...new Set(J.filter(j => j.mc === mc).map(j => j.d))], cut = ds[Math.floor(ds.length * 0.6)];
    console.log(`\n== ${mc} ${ds.length}일 (${ds[0]} ~ ${ds.at(-1)}) · 앞 60% / 뒤 40% (${cut}~)`);
    show('전체 신호', A); show(' 앞 (연구)', A.filter(x => x.d < cut)); show(' 뒤 (안 본 자료)', A.filter(x => x.d >= cut)); show('한 번에 하나 (실제 규칙)', oneAtATime(A)); show(' 예전: 2연패면 그날 끝', oneAtATime(A, { streak: 2, restMs: 864e5 }));
    for (const k of 'ABCD') show(` 모양 ${k}`, A.filter(x => x.setup === k));
    for (const k of [...new Set(A.map(x => x.why))]) show(`  청산 ${k}`, A.filter(x => x.why === k));
  }
  console.log('\n거른 까닭', Object.entries(why).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(' · '));
  const ix = process.argv.indexOf('--json'); if (ix > 0) writeFileSync(process.argv[ix + 1], JSON.stringify(T));
}
