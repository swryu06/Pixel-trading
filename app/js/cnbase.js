// 🤝 v228.x 바탕 크기별 (대표님 결정 1 · "이번 비트코인은 샀어야지"): 합의 기대 = 바탕 + 직원 몫 합
//  바탕 = 최근 30일 회의 후보의 결과 평균 (규칙대로 팔았으면 · 비용 뺀 값 · 채점 끝난 줄만 → 엿보기 없음)
//  예전: 모든 코인이 바탕 하나 (작은 코인 손해가 비트코인 같은 대형 코인 합의까지 끌어내림)
//  지금 (⚙ baseBySize 'live' 기본 · 'off' 예전 그대로): 대형(bigcap.js 대형 목록 · 시총 15위 안)과 그 외를 따로 셈
//   · 그 무리 채점 끝난 줄이 20개↑ → 그 무리 바탕 · 모자라면 전체 바탕의 절반
//   · 이 값이 점수판 합의(cn)라서 합의 가점·토너먼트·토론 값·합의 카드가 모두 같은 값을 씀 (보여 주기만이 아님)
//  가벼운 모듈 (bigcap 만) · 모델은 tourney.js 가 6시간마다 배울 때 같이 저장 (cnModel.mb)
import { isBigCap } from './bigcap.js';

export const CB = Object.freeze({ minN: 20, half: 0.5 });
const fin = Number.isFinite;
const rnd = (v, d) => (+(+v).toFixed(d)) || 0;
export const cbMode = cfg => (cfg?.baseBySize === 'off' ? 'off' : 'live');

// 배우기 (순수): rows [{ m, y }] (그날 전 채점 끝난 줄만 넘길 것) · lo·hi: 결과 자르기 (consensus CS) → { big: { n, m0 }, oth: { n, m0 } }
export function cbTrain(rows, { lo = -Infinity, hi = Infinity, big = isBigCap } = {}) {
  const a = { big: [0, 0], oth: [0, 0] }, seen = new Map(); // 코인마다 한 번만 물음 (시총 순위 읽기가 줄마다 돌지 않게)
  for (const r of rows || []) {
    if (!r || !fin(r.y) || !r.m) continue;
    let b = seen.get(r.m);
    if (b === undefined) { try { b = !!big(r.m); } catch { b = false; } seen.set(r.m, b); }
    const x = a[b ? 'big' : 'oth']; x[0]++; x[1] += Math.max(lo, Math.min(hi, r.y));
  }
  const g = ([n, s]) => ({ n, m0: n ? rnd(s / n, 4) : null });
  return { big: g(a.big), oth: g(a.oth) };
}
// 고르기 (순수): m { m0 (전체 바탕), mb } · 코인 → { b, k: 'big'|'oth'|'half', n } | null (⚙ 끔 · 바탕 없음)
export function cbPick(m, market, cfg = {}, big = isBigCap) {
  if (cbMode(cfg) === 'off' || !m || !fin(m.m0)) return null;
  let b = false; try { b = !!big(market); } catch { b = false; }
  const k = b ? 'big' : 'oth', x = m.mb?.[k];
  if (x && fin(x.m0) && +x.n >= CB.minN) return { b: +x.m0, k, n: +x.n };
  return { b: rnd(m.m0 * CB.half, 4), k: 'half', n: fin(+x?.n) ? +x.n : 0 };
}
// 이름 (카드 '🧮 합의' 줄)
export const cbLabel = (k, n) => (k === 'big' ? `바탕(대형 n=${n})` : k === 'oth' ? `바탕(그 외 n=${n})` : k === 'half' ? '바탕 절반(자료 부족)' : '바탕');
