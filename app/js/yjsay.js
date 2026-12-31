// 🎯 v228.199 유진이 산 코인을 판 말은 유진이 함 (대표님: "유진이가 판거는 유진이가 대사치게해") · 말하는 사람 이름만 바꿈 (매도 규칙·주문 그대로 · AI 0원)
//  예전: 절반 익절·판 결과는 다인(BLITZ), 손절·목표 도달은 지훈(WATCH)이 말했음 → 유진 보유(via desk)면 DESK
import { isDeskPos } from './risk.js';
const FROM = ['BLITZ', 'WATCH'], SELL = /팔|매도|익절|손절|목표가|정리|수수료 포함|기록했습니다/, BUY = /개를 평균 .*샀습니다/, KEEP = 200;
const mine = p => isDeskPos(p) || (!!p && p.via === 'desk' && p.mode !== 'hand');
export function yjWho(who, text, { nos = new Set(), pos = [] } = {}) {
  const t = String(text || ''); if (!FROM.includes(who) || BUY.test(t) || !SELL.test(t)) return who;
  const m = t.match(/T-(\d+)/); if (m) return nos.has(+m[1]) ? 'DESK' : who;
  const f = t.match(/^(.+?) 매도 실패/); if (!f) return who; // 번호 없는 줄은 이것뿐
  const P = pos.filter(p => p?.name === f[1]); return P.length && P.every(mine) ? 'DESK' : who;
}
// ui.say 맨 바깥을 감쌈 (☁️ 서버가 폰에 보내는 말도 바뀐 이름으로) · 판 뒤에는 보유가 없으니 번호를 기억해 둠
export function yjSayInstall(engine, ui = engine?.ui) {
  const s0 = ui?.say; if (typeof s0 !== 'function' || s0.__yj) return false;
  const nos = new Set(), see = () => { for (const p of engine.st?.positions || []) if (mine(p) && +p.no > 0) nos.add(+p.no); while (nos.size > KEEP) nos.delete(nos.values().next().value); };
  try { see(); } catch { /* 다음 말에 */ }
  const w = function (who, text, ...a) { let k = who; try { see(); k = yjWho(who, text, { nos, pos: engine.st?.positions || [] }); } catch { k = who; } return s0.call(this, k, text, ...a); };
  if (s0.__fwd) w.__fwd = s0.__fwd; w.__yj = 1; ui.say = w; return true;
}
