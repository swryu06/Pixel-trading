// ⏳📊📝 v228.67 👔 승우 승인률 올리기 (대표님 1·2·4): 📋 장치 현황판 세 줄 묶음 (폰 · ☁️ 서버 → 폰 같은 글)
//  ⏳ 조건부 승인 (acecond.js) · 📊 체결 힘 먼저 (aceflow.js) · 📝 놓친 수익 오답노트 (acenote.js)
//  점수판 기록을 훑어 무거우니 1분에 한 번만 다시 셈 (설정이 바뀌면 바로)
import { preds as jPreds, trades as jTrades } from './journal.js';
import { acLine } from './acecond.js';
import { afLine } from './aceflow.js';
import { anLine } from './acenote.js';

let memo = null;
export function auBoard(cfg = {}, preds = null, trades = null, now = Date.now(), ttl = 60e3) {
  const key = [cfg?.aceCond, cfg?.aceFlow, cfg?.aceNote].join('|');
  if (memo && memo.key === key && now - memo.at < ttl && now >= memo.at) return memo.txt;
  let P = preds, T = trades;
  try { if (!Array.isArray(P)) P = jPreds(); } catch { P = []; }
  try { if (!Array.isArray(T)) T = jTrades(); } catch { T = []; }
  const L = [];
  for (const f of [() => acLine(cfg, P, T, now), () => afLine(cfg, P, T, now), () => anLine(cfg, P, now)]) { try { L.push(f()); } catch { /* 줄 하나만 빠짐 */ } }
  const txt = L.join('\n');
  memo = { key, at: now, txt };
  return txt;
}
export const _auReset = () => { memo = null; };
