// 🤝 v228.x 바탕 크기별 (대표님 결정 1 · "이번 비트코인은 샀어야지"): 합의 기대 = 바탕 + 직원 몫 합
//  바탕 = 최근 30일 회의 후보의 결과 평균 (규칙대로 팔았으면 · 비용 뺀 값 · 채점 끝난 줄만 → 엿보기 없음)
//  예전: 모든 코인이 바탕 하나 (작은 코인 손해가 비트코인 같은 대형 코인 합의까지 끌어내림)
//  지금 (⚙ baseBySize 'live' 기본 · 'off' 예전 그대로): 대형(bigcap.js 대형 목록 · 시총 15위 안)과 그 외를 따로 셈
//   · 그 무리 채점 끝난 줄이 20개↑ → 그 무리 바탕 · 모자라면 전체 바탕의 절반
//   · 이 값이 점수판 합의(cn)라서 합의 가점·토너먼트·토론 값·합의 카드가 모두 같은 값을 씀 (보여 주기만이 아님)
//  가벼운 모듈 (bigcap 만) · 모델은 tourney.js 가 6시간마다 배울 때 같이 저장 (cnModel.mb)
//  🔓 v228.x 바탕 출처별 (대표님 결정 1 · ⚙ baseBySrc 'live' 기본): 후보가 들어온 AI 자리 출처(점수판 줄 so)별 바탕이 먼저
//   출처: 'n' 보통 · 'y' 🎯 유진·🔥 · 'j' 💪 강한 코인 · 's' ⏳ 시완 · 'u' 🚪 막힘 풀기 · 'b' 📉 낮춘 기준 · 'q' 🪑 바꾼 자리 (seatorg·seatq·meet3 꼬리표 · 회의 때 snap.sgM)
//   같은 30일 채점 끝난 줄 · 그 출처 20줄↑ → 출처 바탕 · 모자라면 크기별 → 절반 (바탕은 하나만: 출처 → 크기 → 절반 순)
import { isBigCap } from './bigcap.js';

export const CB = Object.freeze({ minN: 20, half: 0.5, bandN: 15 });
// 🚀 v228.219 바탕 점수 구간별 (⚙ buyMore): +5점↑ · +3.5~5 · 그 아래 · 구간 15줄↑ 이면 가장 먼저 (5점↑ 이 모자라면 3.5↑ 전체)
export const cbBand = t => (!Number.isFinite(t) ? null : t >= 5 - 1e-9 ? 'b5' : t >= 3.5 - 1e-9 ? 'b3' : 'b0');
export const CB_BD_KO = Object.freeze({ b5: '+5점↑', b3: '+3.5~5점', hi: '+3.5점↑', b0: '+3.5점 아래' });
const fin = Number.isFinite;
const rnd = (v, d) => (+(+v).toFixed(d)) || 0;
export const cbMode = cfg => (cfg?.baseBySize === 'off' ? 'off' : 'live');
export const cbSrcMode = cfg => (cfg?.baseBySrc === 'off' ? 'off' : 'live');
export const CB_SRC = Object.freeze(['n', 'y', 'j', 's', 'u', 'b', 'q']);
export const CB_SRC_KO = Object.freeze({ n: '보통', y: '유진', j: '💪 강한', s: '시완', u: '🚪 막힘 풀기', b: '📉 낮춘 기준', q: '🪑 바꾼 자리' });
// 회의 자리 꼬리표 (snap.sgM: o = 출신 · q = 바꾼 자리) → 출처 글자 | null (자리 밖 후보)
export function soOf(M, market) {
  if (!M || typeof M !== 'object' || !market) return null;
  if (M.q && typeof M.q === 'object' && M.q[market]) return 'q';
  const o = M.o && typeof M.o === 'object' ? M.o[market] : null;
  return CB_SRC.includes(o) ? o : null;
}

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
  const src = {}; // 🔓 출처별 (줄에 so 가 있는 것만 · 예전 줄은 없음)
  for (const r of rows || []) { if (!r || !fin(r.y) || !CB_SRC.includes(r.so)) continue; const x = (src[r.so] ||= [0, 0]); x[0]++; x[1] += Math.max(lo, Math.min(hi, r.y)); }
  const bd = {}; // 🚀 v228.219 점수 구간별 (줄에 sc 가 있는 것만)
  for (const r of rows || []) { const k = r && fin(r.y) ? cbBand(r.sc) : null; if (!k) continue; for (const q of k === 'b0' ? ['b0'] : [k, 'hi']) { const x = (bd[q] ||= [0, 0]); x[0]++; x[1] += Math.max(lo, Math.min(hi, r.y)); } }
  const E = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, g(v)]));
  return { big: g(a.big), oth: g(a.oth), src: E(src), ...(Object.keys(bd).length ? { bd: E(bd) } : {}) };
}
// 고르기 (순수): m { m0 (전체 바탕), mb } · 코인 → { b, k: 'big'|'oth'|'half', n } | null (⚙ 끔 · 바탕 없음)
//  so: 이 후보의 자리 출처 (soOf) → 출처 20줄↑ 이면 { b, k: 'src', s, n } (⚙ baseBySrc 끔이면 안 봄 · 크기별이 꺼져 있어도 출처는 봄)
export function cbPick(m, market, cfg = {}, big = isBigCap, so = null, score = null) {
  if (!m || !fin(m.m0)) return null;
  const bk = cfg?.buyMore === 'off' ? null : cbBand(score);
  for (const s of bk ? (bk === 'b5' ? ['b5', 'hi'] : bk === 'b3' ? ['b3', 'hi'] : ['b0']) : []) { const x = m.mb?.bd?.[s]; if (x && fin(x.m0) && +x.n >= CB.bandN) return { b: +x.m0, k: 'band', s, n: +x.n }; }
  if (so && cbSrcMode(cfg) !== 'off' && CB_SRC.includes(so)) { const x = m.mb?.src?.[so]; if (x && fin(x.m0) && +x.n >= CB.minN) return { b: +x.m0, k: 'src', s: so, n: +x.n }; }
  if (cbMode(cfg) === 'off') return null;
  let b = false; try { b = !!big(market); } catch { b = false; }
  const k = b ? 'big' : 'oth', x = m.mb?.[k];
  if (x && fin(x.m0) && +x.n >= CB.minN) return { b: +x.m0, k, n: +x.n };
  return { b: rnd(m.m0 * CB.half, 4), k: 'half', n: fin(+x?.n) ? +x.n : 0 };
}
// 이름 (카드 '🧮 합의' 줄)
export const cbLabel = (k, n, s) => (k === 'band' ? `바탕(${CB_BD_KO[s] || '점수 구간'} n=${n})` : k === 'src' ? `바탕(출처 ${CB_SRC_KO[s] || s || '?'} n=${n})` : k === 'big' ? `바탕(대형 n=${n})` : k === 'oth' ? `바탕(그 외 n=${n})` : k === 'half' ? '바탕 절반(자료 부족)' : '바탕');
