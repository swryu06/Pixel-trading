// 🚪 v228.250 시완 실전 2가지 (대표님 결정 · 코드 · AI 0원 · 손절·한도·주문 크기 그대로)
//  ① 추격 매수 상시 차단: 30분 +1% 초과 · 1시간 VWAP +0.8% 초과 · 5분봉 RSI 68 이상이면 정기 회의 후보에서 뺌 (예전: 최근 성적이 나쁠 때만)
//     · 예전 회의 문턱과 같은 범위: 정기 회의만 · 기대 문턱을 넘은 📐 차트 자리는 안 뺌 · ⚙ 회의 문턱 끔이면 이것도 끔 · '1시간 하락 추세'는 예전 조건부 문턱이 그대로 맡음
//  ② 심사 3번째 자리 분산: 1·2위는 그대로 · 3위만 남은 후보 중 1·2위와 최근 1시간 5분봉 움직임이 가장 덜 겹치는 코인
import { GATE } from './meetgate.js';
import { suOn, suWorth } from './setups.js';
import { ttMeet } from './twotier.js'; // 🚦 v228.258
const num = v => v != null && Number.isFinite(+v);
export function hotWhy(p, P = GATE) {
  const sf = p?.sf || {}, r = sf.m5?.rsi14;
  if (num(sf.ret30m) && sf.ret30m > P.ret30Max) return `30분 +${sf.ret30m}%`;
  if (num(sf.vsVwap60mPct) && sf.vsVwap60mPct > P.vwapMax) return `1시간 VWAP +${sf.vsVwap60mPct}%`;
  return num(r) && r >= P.rsiMax ? `RSI ${r}` : '';
}
// 결재 때 다시 봄 (코드 결재 1관문 · 회의 종류와 상관없이): 걸린 이유 | ''
export function hotNow(p, cfg = {}) { if (cfg.meetGate === false) return ''; try { if (suOn(cfg) && suWorth(p?.su)) return ''; } catch { /* 예외 없음 */ } return hotWhy(p); }
// 회의 전 (AI 부르기 전): ctx.snap.picks 에서 뺌 → [[후보, { kind, why }]] (vetoPicks 와 같은 모양)
export function chaseCut(ctx, io) {
  const cfg = ctx?.cfg || {}; if (ttMeet(cfg) && cfg.aceSign !== 'haiku' && cfg.meetCode === 'on') return []; // 🚦 v228.258 안 빼고 결재 때 6,000원으로 (회의 직원이 코드일 때만)
  if (cfg.meetGate === false || !ctx.snap?.scalpRef || ctx.prior || ctx.dpr?.via !== 'meet') return [];
  const seat = p => { try { return suOn(cfg) && suWorth(p.su); } catch { return false; } };
  const cut = ctx.snap.picks.map(p => [p, hotWhy(p)]).filter(([p, w]) => w && !seat(p));
  if (!cut.length) return [];
  const s = new Set(cut.map(x => x[0])); ctx.snap.picks = ctx.snap.picks.filter(p => !s.has(p));
  io?.say?.('SIM', `🚪 추격 매수 차단: ${cut.map(([p, w]) => `${p.name}(${w})`).join(', ')}은 이미 많이 올라 회의에서 뺍니다.${ctx.snap.picks.length ? '' : ' 남은 후보가 없어 AI 회의를 열지 않아요 (AI 0원).'}`);
  return cut.map(([p, w]) => [p, { kind: 'gate', why: `추격 매수 차단 · ${w}` }]);
}

export const MIX = Object.freeze({ min: 60, need: 8 }); // 최근 60분 · 같은 시각 5분봉 수익률 8개↑ 있어야 비교
const ms = t => Date.parse(String(t).slice(0, 19) + '+09:00');
export function hourRets(bars, now = Date.now()) {
  const m = new Map(), xs = (bars || []).slice(-MIX.min / 5 - 4);
  for (let i = 1; i < xs.length; i++) { const t = ms(xs[i].t), a = +xs[i - 1].close, b = +xs[i].close; if (t - ms(xs[i - 1].t) === 300e3 && a > 0 && b > 0 && t + 300e3 <= now && t >= now - (MIX.min + 5) * 60e3) m.set(t, b / a - 1); } // 끝난 봉만 · 빠진 봉은 건너뜀
  return m;
}
export function corrOf(A, B) {
  const k = [...A.keys()].filter(t => B.has(t)); if (k.length < MIX.need) return null;
  const a = k.map(t => A.get(t)), b = k.map(t => B.get(t)), mean = x => x.reduce((s, v) => s + v, 0) / x.length, ma = mean(a), mb = mean(b);
  let xy = 0, xx = 0, yy = 0; for (let i = 0; i < k.length; i++) { const p = a[i] - ma, q = b[i] - mb; xy += p * q; xx += p * p; yy += q * q; }
  return xx > 1e-14 && yy > 1e-14 ? xy / Math.sqrt(xx * yy) : null; // 안 움직인 코인은 비교 불가
}
// cands: 심사 순서 · isCut: 자리를 안 쓰는 후보 · grp: 묶음(코드 점수 1 넘는 후보 먼저 규칙을 지키게 같은 묶음에서만)
export function mixThird(cands, { barsOf, isCut = () => false, grp = () => 0, now = Date.now() } = {}) {
  const live = (cands || []).filter(b => !isCut(b)); if (live.length < 4 || typeof barsOf !== 'function') return { cands, rec: null };
  const R = new Map(), ret = b => { if (!R.has(b)) { let x = null; try { x = barsOf(b.market); } catch { x = null; } R.set(b, hourRets(x, now)); } return R.get(b); };
  const [a, b, third] = live, sc = c => { const x = corrOf(ret(c), ret(a)), y = corrOf(ret(c), ret(b)); return x == null || y == null ? null : Math.max(x, y); };
  const c0 = sc(third); if (c0 == null) return { cands, rec: null }; // 원래 3위를 못 재면 점수순 그대로
  let best = third, bc = c0;
  for (const c of live.slice(3)) { if (grp(c) !== grp(third)) continue; const v = sc(c); if (v != null && v < bc) { best = c; bc = v; } }
  if (best === third) return { cands, rec: null };
  const out = cands.filter(x => x !== best); out.splice(out.indexOf(third), 0, best);
  return { cands: out, rec: { from: third, to: best, c0: +c0.toFixed(2), c1: +bc.toFixed(2) } };
}
