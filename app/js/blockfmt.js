// 🚧 v228.223 막힌 매수 요약 (순수 계산 · 저장소·코인 코드 안 읽음 → 주식 장부와 코인 일지가 안 섞임)
export const BC = Object.freeze({ key: 'blkCntLog', keep: 1500, sameMs: 3600e3, dayMs: 24 * 3600e3, top: 3, whyN: 34 });
export const BC_WHO = Object.freeze({ m: '회의', y: '유진', h: '하준' });
const fin = Number.isFinite;

// 이유 글 → 묶음 이름 (순수): 괄호·그림·숫자를 빼서 '손절 1.3% 한도 1.2%' 와 '손절 1.4% …' 를 한 이유로
const PAREN = /\([^()]*\)/g, PIC = /[\p{Extended_Pictographic}\uFE0F\u200D]/gu;
const NUM = /[+\-−]?\d[\d,.]*\s*(?:%p|%|원|만|배|번|초|분|시간|점|칸|개|건|회)?/g, SIGN = /[\u003C\u003E≥≤×~→+−]/g;
const EDGE = /^[\s·:—,.-]+|[\s·:—,.-]+$/g;
export function bcWhy(s) {
  let t = String(s ?? '').replace(PAREN, ' ').replace(PAREN, ' ').replace(PIC, ' ').replace(NUM, ' ').replace(SIGN, ' ').replace(/\s+/g, ' ');
  t = t.replace(/(?:\s*[·:—]\s*){2,}/g, ' · ').replace(EDGE, '').trim();
  return (t || '이유 기록 없음').slice(0, BC.whyN).trim();
}
const top3 = xs => { const c = new Map(); for (const w of xs) c.set(w, (c.get(w) || 0) + 1); return [...c].sort((a, b) => b[1] - a[1]).slice(0, BC.top).map(([w, n]) => ({ w, n })); };
const topKo = t => t.map((x, i) => `${i + 1}) ${x.w} ${x.n}건`).join(' · ');
export function bcCoin(rows, now = Date.now()) {
  const R = (rows || []).filter(r => r.t > now - BC.dayMs && r.t <= now), by = { m: 0, y: 0, h: 0 };
  for (const r of R) if (r.g in by) by[r.g]++;
  return { n: R.length, by, top: top3(R.map(r => r.w)) };
}
// 주식: kr = 국내 장부 상태 · us = 미국 실전 장부 (읽기만) → 막힌 매수
export function bcStock(kr, us, now = Date.now(), tagKo = {}) {
  const raw = [], from = now - BC.dayMs, inDay = t => +t > from && +t <= now;
  const act = kr?.day?.live && kr?.bk?.live ? 'live' : 'shadow';
  for (const j of Array.isArray(kr?.journal) ? kr.journal : []) if (j?.mode === act && inDay(j.at) && ['skip', 'block', 'reject'].includes(j.ev) && j.side !== 'SELL') raw.push({ t: +j.at, m: `KR:${j.t}`, w: tagKo[j.tag] ? String(tagKo[j.tag]).slice(0, BC.whyN) : bcWhy(j.why || j.tag) });
  for (const o of Object.values(us?.live?.orders || {})) if (o?.status === 'REJECTED' && String(o.side).toLowerCase() === 'buy' && inDay(o.at)) raw.push({ t: +o.at, m: `US:${o.sym}`, w: '토스 거절' });
  const b = us?.live?.block; if (b && +b.at <= now) raw.push({ t: Math.max(from + 1, +b.at || 0), m: 'US', w: `아이 주문 멈춤 · ${bcWhy(b.why)}` });
  raw.sort((a, c) => a.t - c.t);
  const last = new Map(), R = raw.filter(r => { const k = `${r.m}|${r.w}`, a = last.get(k); if (a != null && r.t - a < BC.sameMs) return false; last.set(k, r.t); return true; });
  return { n: R.length, top: top3(R.map(r => r.w)) };
}
export const bcCoinLine = c => `🚧 코인 막힌 매수 ${c.n}건 (24시간 · 회의 ${c.by.m} · 유진 ${c.by.y} · 하준 ${c.by.h})${c.top.length ? `: ${topKo(c.top)}` : ''}`;
export const bcStockLine = c => `🚧 주식 막힌 매수 ${c.n}건 (24시간)${c.top.length ? `: ${topKo(c.top)}` : ''}`;
// 💰 쉬는 돈: 원화 = 토스에서 살 수 있는 원화 (마지막으로 읽은 값) · 모르면 모른다고 (달러는 위 '대기 현금' 줄 그대로)
export const bcKrw = (krw, at = '') => `💰 대기 현금 (원화) ${fin(krw) && krw >= 0 ? `${Math.round(krw).toLocaleString('en-US')}원${at ? ` · ${at} 기준` : ''}` : '— (토스 확인 전)'}`;

