// 🙋 v228.257 회의 매수 늘리기 (대표님 "회의 매수수가 현저히 적어" · 실전 · 코드 · AI 0원) ⚙ meetEase 'on' | 'off'(예전)
//  ① 찬성 2명도 삼: 점수는 기준을 넘고 모자란 것이 '찬성 3명' 하나뿐이고 호가 차이 0.1% 이하면 6,000원 (예전엔 거절)
//     그대로 거절: 리스크 기각(큰 악재·얇은 호가·매도벽) · 점수 미달 · 헌재 0점 · 재윤·하준 둘만 찬성 · 추격 매수 · 가진 코인·겹치는 코인
//  ② 심사 순서: 한 회의 심사 자리 3개를 2관문(점수·찬성·헌재)을 지날 수 있는 후보부터 씀 (같은 쪽끼리는 예전 순서 그대로 · 후보 수·자리 수 그대로)
//  ↩ 스스로 지키기: ① 로 산 거래(ai.ks2)만 따로 셈 → 최근 10건(6건↑) 합 −1.5% 이하면 하루 쉼 · 30건부터 최근 30건 합이 마이너스면 멈춤(껐다 켜면 다시) + 텔레그램
//  안 바꾸는 것: 손절선 · 보유 수 · 한 코인 한도 · 하루 손실 한도 · 비상 정지 · 주문 직전 점검
import { load, save, roWatch } from './store.js';
import { tgRisk } from './notify.js';

export const KE = Object.freeze({ key: 'ksEaseSt', buy: 2, spread: 0.1, n: 10, minN: 6, sumMin: -1.5, offMs: 864e5, stopN: 30 });
const fin = Number.isFinite, arr = v => (Array.isArray(v) ? v : []), sg = v => `${v > 0 ? '+' : ''}${v}`;
export const keSt = () => { let s; try { s = load(KE.key, null); } catch { s = null; } return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; };
export const keSet = cfg => cfg?.meetEase !== 'off';                                  // ② 순서
export const keOn = (cfg, now = Date.now(), st = keSt()) => keSet(cfg) && cfg?.meetSmall === 'on' && !st.stop && !(+st.until > now); // ① (6,000원으로 줄이는 장치가 꺼져 있으면 안 씀)
// 모자란 것이 찬성 1명뿐인가 (순수)
export const keOk = ({ adj, need, buy, one, levi, spread }) => fin(adj) && fin(need) && adj >= need && buy === KE.buy && !one && fin(levi) && levi !== 0 && fin(spread) && spread <= KE.spread;
// ② 지날 수 있는 후보 먼저 (순서만 · 순수)
export const keOrder = (cands, ok) => { const a = [], b = []; for (const c of arr(cands)) { let y = false; try { y = !!ok(c); } catch { y = false; } (y ? a : b).push(c); } return [...a, ...b]; };
export function keStat(trades, mode, from = 0) {
  const at = t => Date.parse(t.at) || 0, T = arr(trades).filter(t => t?.ai?.ks2 && t.mode === mode && !t.gone && t.pct != null && fin(+t.pct) && at(t) >= from).sort((x, y) => at(x) - at(y)).map(t => +t.pct);
  const S = x => Math.round(x.reduce((a, b) => a + b, 0) * 100) / 100, L = T.slice(-KE.n), Z = T.slice(-KE.stopN), last = S(L);
  return { n: T.length, sum: S(T), last, rest: L.length >= KE.minN && last <= KE.sumMin, stop: Z.length >= KE.stopN && S(Z) < 0, z: S(Z) };
}
// 틱: 쉼·멈춤 (한 번 알림) · 끄면 처음부터
export function keTick(eng, now = Date.now(), { tg = tgRisk } = {}) {
  if (roWatch() || eng?.roOn) return null; const st = keSt();
  if (!keSet(eng?.cfg)) { if (st.since) save(KE.key, {}); return null; }
  if (!st.since) { save(KE.key, { since: now, from: now }); return null; }
  if (st.stop || +st.until > now) return null;
  let T; try { T = load('journal', []); } catch { return null; }
  const mode = eng.cfg.mode || 'dry', all = keStat(T, mode, st.since), x = keStat(T, mode, +st.from || st.since); let t = '';
  if (all.stop) { save(KE.key, { ...st, stop: now }); t = `🙋 찬성 2명 매수를 멈췄어요: 최근 ${KE.stopN}건 합계 ${sg(all.z)}%. 찬성 3명 규칙으로 돌아갔어요. 다시 쓰려면 ⚙ 설정 → 🙋 회의 매수 늘리기를 껐다가 1분 뒤 켜세요`; }
  else if (x.rest) { save(KE.key, { ...st, until: now + KE.offMs, from: now }); t = `🙋 찬성 2명 매수를 하루 쉬어요: 최근 ${Math.min(x.n, KE.n)}건 합계 ${sg(x.last)}%. 내일 이 시간에 저절로 다시 켜져요`; }
  if (t) { try { eng.ui?.say?.('GUARD', t); } catch { /* 말만 */ } try { tg(t, `ksease|${st.since}|${now}`, eng.cfg); } catch { /* 알림만 */ } }
  return t || null;
}
export function keLine(cfg, trades, now = Date.now()) {
  if (!keSet(cfg)) return ''; const st = keSt(), x = keStat(trades, cfg.mode || 'dry', st.since || 0);
  return `<p class="note">🙋 찬성 2명 매수 (6,000원): ${st.stop ? '⚠ 성적이 나빠 멈춤' : +st.until > now ? '⏸ 하루 쉬는 중' : cfg.meetSmall === 'on' ? '● 실전' : '꺼짐 (6,000원 장치가 꺼져 있음)'} · ${x.n}건${x.n ? ` · 합계 ${sg(x.sum)}%` : ''}</p>`;
}
