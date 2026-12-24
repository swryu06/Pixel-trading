// 📏 v223 합의 몫 눈금 점검 (기록 탭 · 코드 · AI 0원 · 보여 주기만 · 매매·관문·기준은 안 바꿈)
//  대표님: "합의 5/7 인데 기대가 늘 − 다. 몫이 너무 작게 나오나?" → 최근 3일 vs 그 전 7일 (한국 날짜)
//  재료 (이미 쌓이는 기록): 점수판 TEAM 줄 (AI 직원이 본 줄 · parts·knn = 직원 7명 숫자 · cn = 그때 낸 합의 기대)
//   · 직원별 몫은 기록에 없어서 지금 배운 합의 모델(무게·칸 평균)로 같은 숫자를 다시 셈 (그때 무게와 조금 다를 수 있음 → 카드에 적음)
//  회의 = 같은 시각(at)의 TEAM 줄 묶음 · 그 회의 합의 1등(cn 큰 줄)의 합의 기대(다시 셈)가 0을 넘었나 (합의 가점 cnbStrong 과 같은 셈: 기대 > 0 · 5명↑)
//   배운 모델: 기대 = 바탕(m0 · 비용 이미 뺀 평소 평균) + 몫 합 → 넘으려면 몫 합 > −바탕 · 임시 셈(모델 없음)만 몫 합 − 비용
//  줄어드는 원인 (1등 줄 · 중간값): 눈금 당김 (칸 줄이 적어 평균 쪽으로 당김 k) · 무게 (1 보다 작은 무게) · 바탕(임시 셈이면 비용) · 드리프트 줄임(합의 셈엔 없음)
//  한 번 훑기 (30,000줄 < 400ms)
import { votesOf, csVote, costOf, cnModel, cnModel6, c67Use, CS, CS_STAFF, NS6 } from './consensus.js';

const fin = Number.isFinite;
export const CG = Object.freeze({ recent: 3, prior: 7, minRounds: 5 });
const kday = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const dayAdd = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const bk = x => (x > 0 ? 2 : x < 0 ? 0 : 1);
const med = xs => { if (!xs.length) return null; const a = Float64Array.from(xs).sort(), h = a.length >> 1; return a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2; };
const r2 = x => (fin(x) ? Math.round(x * 100) / 100 : null);
const sg = x => (fin(x) ? `${x > 0 ? '+' : x < 0 ? '−' : '±'}${Math.abs(x).toFixed(2)}` : '—');
const pc = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '—');

// 줄 하나 → 1등 줄 분해 (순수): 몫 합 · 눈금 당김으로 줄어든 양 · 무게로 줄어든 양
export function shrinkOf(M, v) {
  if (!M || !Array.isArray(M.e) || !Array.isArray(M.w) || !fin(M.m0) || !Array.isArray(v)) return null;
  const ns = M.e.length; let s = 0, un = 0, uw = 0;
  for (let a = 0; a < ns; a++) {
    const b = bk(v[a]), e = +M.e[a]?.[b], w = fin(+M.w[a]) && +M.w[a] > 0 ? +M.w[a] : 1; if (!fin(e)) continue;
    const c = +(M.nb?.[a]?.[b]) || 0, raw = c > 0 ? (e * (c + CS.k) - CS.k * M.m0) / c : M.m0; // 당기기 전 칸 평균
    s += w * (e - M.m0); un += w * (raw - M.m0); uw += e - M.m0;
  }
  return { s, cal: un - s, wt: uw - s };
}

// 계산 (순수) · o: { now, cfg, model(없으면 저장된 모델 · null 이면 임시) }
export function cnGauge(preds = [], o = {}) {
  const now = o.now ?? Date.now(), t = kday(now), r0 = dayAdd(t, -(CG.recent - 1)), p0 = dayAdd(r0, -CG.prior);
  const six = 'six' in o ? !!o.six : (() => { try { return c67Use() === NS6; } catch { return false; } })();
  const M0 = 'model' in o ? o.model : (() => { try { return six ? cnModel6() : cnModel(); } catch { return null; } })();
  const ns = six ? NS6 : CS_STAFF.length, M = M0?.e?.length === ns ? M0 : null, cost = costOf(o.cfg || {}); // 6명이면 모델이 없어도 지금 회의처럼 앞 6명 표로 (임시 셈)
  const W = { r: { rounds: new Map(), g: CS_STAFF.slice(0, ns).map(() => []), n: 0 }, p: { rounds: new Map(), g: CS_STAFF.slice(0, ns).map(() => []), n: 0 } };
  const dayMemo = new Map();
  for (const p of Array.isArray(preds) ? preds : []) {
    if (!p || p.src !== 'TEAM' || p.ai0 || p.pre || !fin(+p.cn) || p.cn === null) continue;
    const ts = typeof p.at === 'number' ? p.at : Date.parse(p.at); if (!fin(ts)) continue;
    const ds = Math.floor((ts + 9 * 3600e3) / 864e5); let d = dayMemo.get(ds); if (d === undefined) { d = kday(ts); dayMemo.set(ds, d); }
    const w = d >= r0 && d <= t ? 'r' : d >= p0 && d < r0 ? 'p' : null; if (!w) continue;
    const v0 = votesOf(p), v = ns === NS6 ? v0.slice(0, NS6) : v0, c = csVote(M, v, cost); if (!c) continue;
    const X = W[w]; X.n++;
    for (let a = 0; a < ns; a++) X.g[a].push(Math.abs(c.g[a]));
    const k = String(p.at), cur = X.rounds.get(k);
    if (!cur || +p.cn > cur.cn) X.rounds.set(k, { cn: +p.cn, v, s: c.g.reduce((x, y) => x + y, 0), k: c.k, ev: c.ev });
  }
  const one = X => {
    const R = [...X.rounds.values()], sums = R.map(x => x.s), over = R.filter(x => x.ev > 0).length, strong = R.filter(x => x.ev > 0 && x.k >= 5).length;
    const sh = M ? R.map(x => shrinkOf(M, x.v)).filter(Boolean) : [];
    const staff = {}; CS_STAFF.slice(0, ns).forEach((k, a) => { const m = med(X.g[a]); if (m != null) staff[k] = r2(m); });
    return { N: R.length, rows: X.n, over, sumMed: r2(med(sums)), sumHi: r2(sums.length ? Math.max(...sums) : null), cnMed: r2(med(R.map(x => x.cn))), k5: R.filter(x => x.k >= 5).length, strong,
      staff, cal: r2(med(sh.map(x => x.cal))), wt: r2(med(sh.map(x => x.wt))) };
  };
  return { r0, p0, t, cost: r2(cost), raw: !M, six: ns === NS6, m0: M ? r2(M.m0) : null, need: r2(M ? -M.m0 : cost), r: one(W.r), p: one(W.p) };
}

// 필요한 몫 합 글 (배운 모델: −바탕 · 임시: 비용)
const needTx = G => (G.raw ? `비용 ${G.cost.toFixed(2)}` : `${G.need.toFixed(2)} (= −바탕 · 바탕 ${sg(G.m0)})`);
// 가장 큰 원인 (순수): 몫 합 중간값이 필요한 몫 합에 모자란 만큼을 무엇이 가장 많이 깎았나
export function gaugeCause(G) {
  const R = G.r; if (R.N < CG.minRounds) return null;
  if (fin(R.sumMed) && R.sumMed > G.need) return { k: 'none', txt: `몫 합 중간값 ${sg(R.sumMed)} 가 필요한 몫 합 ${needTx(G)} 보다 커요 (몫이 작아서 막힌 건 아님)` };
  const cs = [G.raw ? { k: 'cost', mag: G.cost, txt: `비용 ${G.cost.toFixed(2)}% (왕복 수수료 + 미끄러짐 · 임시 셈) · 몫 합 중간값 ${sg(R.sumMed)}` }
    : { k: 'base', mag: -G.m0, txt: `바탕 ${sg(G.m0)}% (평소 평균 결과 · 비용 이미 뺀 값) · 몫 합 중간값 ${sg(R.sumMed)}` }];
  if (fin(R.cal)) cs.push({ k: 'cal', mag: R.cal, txt: `눈금 당김: 칸마다 줄이 적어 평균 쪽으로 당겨 몫 합이 ${sg(-R.cal)} 줄어듦` });
  if (fin(R.wt)) cs.push({ k: 'wt', mag: R.wt, txt: `직원 무게: 1 보다 작은 무게로 몫 합이 ${sg(-R.wt)} 줄어듦` });
  cs.sort((a, b) => b.mag - a.mag);
  return cs[0];
}

// 카드 HTML (esc · nameOf)
export function cnGaugeCard(preds, o = {}) {
  const esc = o.esc || (s => String(s ?? '')), nameOf = o.nameOf || (k => k);
  const G = cnGauge(preds, o), { r, p } = G, L = [];
  if (r.N < CG.minRounds) {
    L.push(`<p class="note"><b>기록 쌓는 중</b> (최근 3일 합의 회의 ${r.N}/${CG.minRounds}번 · 그 전 7일 ${p.N}번)</p>`);
    if (!r.N && !p.N) return L.join('');
  } else {
    L.push(`<p class="note"><b>합의 기대가 0을 넘은 회의: ${r.over}/${r.N} (${pc(r.over, r.N)})</b> · 그 전 7일 ${p.over}/${p.N} (${pc(p.over, p.N)}) · 그중 5명↑ 산다(합의 가점 조건) ${p.strong} → ${r.strong}번</p>`);
    const c = gaugeCause(G); if (c) L.push(`<p class="note"><b>가장 큰 원인: ${esc(c.txt)}</b></p>`);
  }
  L.push(`<p class="note muted">최근 3일(${esc(G.r0)}~) vs 그 전 7일 · 합의 회의 ${r.N} vs ${p.N}번 · 줄 ${r.rows} vs ${p.rows} · 넘어야 할 몫 합 ${needTx(G)}${G.raw ? '' : ` · 비용 ${G.cost.toFixed(2)}%는 바탕에 이미 들어 있음`}</p>`);
  L.push(`<p class="note">🧮 회의 1등 몫 합 중간값 ${sg(p.sumMed)} → ${sg(r.sumMed)} · 가장 큰 값 ${sg(r.sumHi)} · 1등 합의 기대 중간값 ${sg(p.cnMed)} → ${sg(r.cnMed)}% · 5명↑ 산다 ${p.k5} → ${r.k5}번</p>`);
  const ks = Object.keys({ ...p.staff, ...r.staff });
  L.push(`<p class="note">👥 직원 몫 크기 (|몫| 중간값 · 그 전→최근): ${ks.length ? esc(ks.map(k => `${nameOf(k)} ${fin(p.staff[k]) ? p.staff[k].toFixed(2) : '—'}→${fin(r.staff[k]) ? r.staff[k].toFixed(2) : '—'}`).join(' · ')) : '기록 없음'}</p>`);
  L.push(`<p class="note">🔎 줄어드는 몫 (1등 줄 중간값 · 최근): 눈금 당김 ${fin(r.cal) ? sg(-r.cal) : '—'} · 무게 ${fin(r.wt) ? sg(-r.wt) : '—'} · ${G.raw ? `비용 −${G.cost.toFixed(2)}` : `바탕(평소 평균 · 비용 뺀 값) ${sg(G.m0)}`} · 드리프트 줄임: 합의 셈엔 없음</p>`);
  L.push(`<p class="note muted">${G.raw ? '⚠ 배운 합의 모델이 아직 없어 임시 셈(점수 × 0.1%)으로 봤어요. ' : ''}${G.six ? '6명 합의(하준 뺌)로 봤어요. ' : ''}직원별 몫은 기록에 없어서 지금 무게로 다시 셌어요 (그때와 조금 다를 수 있음). 보여 주기만 해요.</p>`);
  return L.join('');
}
