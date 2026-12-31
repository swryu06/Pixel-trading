// 🔁 비슷한 장면 오답노트 (⚡스캘핑, 코드 계산 · AI 0원)
//  회의 점수판 기록(TEAM)마다 남긴 "이미 오른 정도"(rk: 15분 상승 · 1시간 범위 위치 · 거래대금 배수)로
//  지금과 비슷했던 지난 장면을 찾고, 그때 이 AI 직원이 준 점수(민재·기찬·영민) 또는 판정(도현·승우)과
//  "우리 매도 규칙대로 팔았으면"(xr, 비용 뺌) 결과를 후보마다 한 줄로 보여 줌 → 같은 장면에서 같은 실수를 되풀이하지 않게
//  표본이 적으면(비슷한 장면 8번 미만 · 높게 준/BUY 한 장면 4번 미만) 안 보여 줌
import { preds } from './journal.js';
import { fxOf, FX } from './scorelearn.js';

// last: 최근 TEAM 기록 몇 개로 · K: 가까운 장면 최대 · maxD: 이보다 먼 장면은 안 비슷함(표준편차 단위 거리)
// minN: 비슷한 장면 최소 · minHi: 높게 준(BUY 한) 장면 최소 · maxC: 한 지시문에 후보 최대 · sdMin: 표준편차 바닥(다 비슷할 때 거리 폭주 방지)
export const SCENE = { last: 800, K: 20, maxD: 1.5, minN: 8, minHi: 4, maxC: 5, sdMin: { R15: 0.2, POS: 0.05, VALX: 0.2 } };
export const JUDGES = new Set(['ZEN', 'ACE']); // 판정(BUY/그 밖)으로 나눔. 나머지(애널리스트)는 원래 점수(parts)로 나눔
export const SCENE_HEAD = '🔁 비슷한 장면 오답노트 (당신의 지난 판단 결과. 평균 = 우리 매도 규칙대로 팔았으면 낸 수익(비용 뺌). 표본이 적어 운일 수 있으니 참고만, 지금 데이터가 다르면 데이터를 따르세요):';

const mean = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
const keyOf = p => `${p.at}|${p.market}`;
const usable = f => FX.every(k => f[k] != null);

// 기록 → 비슷한 장면 찾기용 묶음 { pool: [{ at, market, z, xr, parts, v: { ZEN, ACE } }], sd, n }
//  회의마다 한 번만 계산: 기록 길이 · 마지막 시각 · 채점된 수·합이 같으면 지난 결과 그대로 (채점(xr)만 늘어도 다시 계산)
let memo = { key: '', v: null };
export function sceneIndex(list = preds()) {
  let settled = 0, sum = 0;
  for (const p of list) if (p?.src === 'TEAM' && Number.isFinite(p.xr)) { settled++; sum += p.xr; }
  const key = `${list.length}|${list.at(-1)?.at ?? ''}|${settled}|${sum.toFixed(4)}`;
  if (memo.v && memo.key === key) return memo.v;
  const rows = [];
  for (const p of list) {
    if (p?.src !== 'TEAM' || !p.parts || !Number.isFinite(p.xr) || !p.rk) continue;
    const f = fxOf(p.rk);
    if (usable(f)) rows.push({ p, f });
  }
  const use = rows.slice(-SCENE.last);
  const sd = Object.fromEntries(FX.map(k => { const xs = use.map(r => r.f[k]), m = mean(xs); return [k, Math.max(SCENE.sdMin[k], Math.sqrt(mean(xs.map(x => (x - m) ** 2))))]; }));
  // 도현·승우 판정은 같은 회의(같은 시각·같은 코인) 기록으로 붙임. 규칙이 바꾼 판정(forced)·코드가 채운 확신(noCal)·승우 대신 코드가 정한 판정(code)은
  //  본인 판단이 아니라 뺌 (대기 작전 결재 기록은 시각이 달라 안 붙음)
  const want = new Set(use.map(r => keyOf(r.p))), vd = new Map();
  for (const p of list) {
    if ((p?.src !== 'ZEN' && p?.src !== 'ACE') || p.forced || p.noCal || p.code || !p.verdict) continue;
    const k = keyOf(p);
    if (want.has(k)) { if (!vd.has(k)) vd.set(k, {}); vd.get(k)[p.src] = p.verdict; }
  }
  const pool = use.map(({ p, f }) => ({ at: p.at, market: p.market, z: FX.map(k => f[k] / sd[k]), xr: p.xr, parts: p.parts, v: vd.get(keyOf(p)) || {} }));
  memo = { key, v: { pool, sd, n: pool.length } };
  return memo.v;
}
export function _resetScenes() { memo = { key: '', v: null }; }

// 지금 장면(rk)과 가까운 지난 장면 K개 (maxD 안쪽만). at: 이번 회의 기록은 뺌 · only: 쓸 장면만 (예: 그 직원이 판정한 장면)
//  minN 개 못 되면 null (비슷한 장면이 적으면 말하지 않음)
export function neighbors(rk, idx = sceneIndex(), { at = null, only = null, K = SCENE.K, maxD = SCENE.maxD, minN = SCENE.minN } = {}) {
  const f = fxOf(rk);
  if (!idx?.pool?.length || !usable(f)) return null;
  const z = FX.map(k => f[k] / idx.sd[k]), near = [];
  for (const r of idx.pool) {
    if ((at && r.at === at) || (only && !only(r))) continue;
    const d = Math.hypot(...r.z.map((v, i) => v - z[i]));
    if (d <= maxD) near.push([d, r]);
  }
  near.sort((a, b) => a[0] - b[0]);
  const out = near.slice(0, K).map(x => x[1]);
  return out.length >= minN ? out : null;
}

const pc = v => { const r = +v.toFixed(2); return (r > 0 ? '+' : '') + r.toFixed(2) + '%'; };
const sg1 = v => { const r = +(+v).toFixed(1); return (r > 0 ? '+' : '') + r.toFixed(1); };
const grp = a => ({ n: a.length, avg: a.length ? mean(a.map(r => r.xr)) : null, win: a.filter(r => r.xr > 0).length });
// ❌ 높게 준(BUY 한) 쪽이 손해이면서 반대쪽보다 나쁨 = 실수 패턴 · ✅ 이득이면서 반대쪽보다 좋음
export const sceneMark = (hi, lo) => hi.avg < 0 && (!lo.n || hi.avg < lo.avg) ? ' ❌' : hi.avg > 0 && (!lo.n || hi.avg > lo.avg) ? ' ✅' : '';
export const sceneTxt = rk => `15분 ${sg1(rk.r15)}% · 1시간 범위 ${Math.round(+rk.pos)}% · 거래대금 ${(+rk.valX).toFixed(1)}배`;
const scoreOf = (r, a) => { const v = r.parts?.[a]; return v == null || v === '' ? NaN : +v; };

// 애널리스트(민재·기찬·영민 등) 한 줄: 비슷한 장면을 이 직원 원래 점수로 나눔 (+1점 이상 / 0점 이하)
//  🔧 v178: 이 직원 점수가 있는 장면만 가까운 K자리를 다툼 (AI 직원이 안 본 줄(ai0)·그 직원이 없던 회의는 점수가 없어 나눌 수 없는데 자리만 차지했음)
export function analystLine(agent, name, rk, idx = sceneIndex(), opt = {}) {
  const only0 = opt.only, nb = neighbors(rk, idx, { ...opt, only: r => Number.isFinite(scoreOf(r, agent)) && (!only0 || only0(r)) });
  if (!nb) return '';
  const hi = grp(nb.filter(r => scoreOf(r, agent) >= 1)), lo = grp(nb.filter(r => scoreOf(r, agent) <= 0));
  if (hi.n < SCENE.minHi) return '';
  return `🔁 ${name}: 지금(${sceneTxt(rk)})과 비슷한 장면 ${nb.length}번 — 당신이 +1점 이상 준 ${hi.n}번 평균 ${pc(hi.avg)} (이득 ${hi.win}/${hi.n}), ${lo.n ? `0점 이하 준 ${lo.n}번 ${pc(lo.avg)}` : '0점 이하 준 적 없음'}${sceneMark(hi, lo)}`;
}
// 도현(판정)·승우(최종) 한 줄: 이 직원이 판정한 비슷한 장면을 BUY / 그 밖(안 삼)으로 나눔
export function judgeLine(agent, name, rk, idx = sceneIndex(), opt = {}) {
  const nb = neighbors(rk, idx, { ...opt, only: r => !!r.v?.[agent] });
  if (!nb) return '';
  const hi = grp(nb.filter(r => r.v[agent] === 'BUY')), lo = grp(nb.filter(r => r.v[agent] !== 'BUY'));
  if (hi.n < SCENE.minHi) return '';
  return `🔁 ${name}: 지금(${sceneTxt(rk)})과 비슷한 장면에서 당신이 BUY 한 ${hi.n}번 평균 ${pc(hi.avg)} (이득 ${hi.win}/${hi.n}), ${lo.n ? `안 산 ${lo.n}번 ${pc(lo.avg)}` : '안 산 적 없음'}${sceneMark(hi, lo)}`;
}
// 후보들([{ name, rk }], 후보 순서대로) → 줄 목록. 판정 직원은 심사하는 후보 하나만, 애널리스트는 최대 maxC 개
export function sceneLines(agent, items, idx = sceneIndex(), opt = {}) {
  if (!items?.length || !idx?.n) return [];
  if (JUDGES.has(agent)) { const it = items[0]; return [judgeLine(agent, it.name, it.rk, idx, opt)].filter(Boolean); }
  return items.slice(0, SCENE.maxC).map(it => analystLine(agent, it.name, it.rk, idx, opt)).filter(Boolean);
}
// 지시문 덩어리 (줄이 없으면 '' → 비용 0). 바뀌는 부분이라 부르는 쪽이 dyn() 으로 감쌈
export const sceneBlock = lines => lines?.length ? `${SCENE_HEAD}\n${lines.join('\n')}` : '';
