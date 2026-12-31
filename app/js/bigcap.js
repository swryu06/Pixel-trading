// 🏦 대형 코인은 늘 진짜 승우(AI)가 판단 (대표님 결정)
//  대형 코인 = 아래 고정 목록 + 받아 둔 시총(mcap.js · 빗썸 원화 코인 중) 순위 15위 안
//  대형 코인이면: 🤖 코드 점수 1점 이하 거르기(lowcut) · 🤖 코드 판정(acecode · 🗳⚖ votesize) · 🧑‍⚖️ 오늘 승우 결재 한도로 승우를 빼지 않음
//  안전장치는 그대로: 코드 리스크 규칙 · 다인 '안 사기' · 하루 예산 멈춤 · 매수 확신 기준(엔진 propose)
import { mcapRank } from './mcap.js';

export const BIG_CAP = Object.freeze({
  list: Object.freeze(['KRW-BTC', 'KRW-ETH', 'KRW-XRP', 'KRW-SOL', 'KRW-BNB', 'KRW-DOGE', 'KRW-ADA', 'KRW-TRX', 'KRW-LINK', 'KRW-AVAX', 'KRW-DOT', 'KRW-SUI', 'KRW-TON', 'KRW-BCH', 'KRW-XLM']),
  rank: 15,
});
export const BIG_SAY = '🏦 대형 코인이라 승우가 직접 봐요';
const mk = m => { const s = String(m || '').toUpperCase(); return s.startsWith('KRW-') ? s : `KRW-${s}`; };
// rank: 시험·호출자가 순위를 이미 알면 넘김 (없으면 받아 둔 시총에서 읽음)
export function isBigCap(market, rank) {
  if (!market) return false;
  const m = mk(market);
  if (BIG_CAP.list.includes(m)) return true;
  let r = rank;
  if (r === undefined) { try { r = mcapRank(m); } catch { r = null; } }
  return Number.isFinite(r) && r >= 1 && r <= BIG_CAP.rank;
}
