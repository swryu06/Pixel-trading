// 🤖 v226.32 코드 점수 1점 이하는 AI 안 부름 (대표님 결정 · 코드 · AI 0원)
//  회의 후보(토론·승우까지 갈 후보) 중 점수판 '코드 점수'(줄 cs = 합계 − AI 직원 몫 · v226.22 · 화면 '코드 ○점 · AI 직원 ±○점'의 그 숫자)가
//  기준(기본 1점) 이하면 강혁·동헌 토론 · 도현 · 승우를 안 부르고 코드가 관망(HOLD)으로 정함 → 그 후보는 다음 후보로 (🗣 토론 항상 열기면 '최대 3개' 자리는 차지 → 원래 심사 안 했을 4·5번째 후보가 대신 오지 않음 · 고침 2)
//   · 회의 후보가 다 걸리면 토론·승우 AI 0원 (분석 직원은 예전 그대로 · 재사용 규칙 그대로) · 결과 reason 'lowcut'
//   · 기준 위 후보 · 회의를 안 거치는 매수(코드 길·유진 등) · 남은 후보의 다인 감사·🎲 표본 감사는 그대로
//   · 거른 후보는 심사(judge)에 안 들어가 다인 감사·🎲 표본 감사도 안 함 (표본 감사도 승우를 부르므로 · 기록은 아래 그림자로)
//   · 코드가 정한 관망이라 ⏸ HOLD 간판 없음 (승우 판정이 없음 · aceHoldPop 은 승우 관망만)
//  🕯 그림자: 거른 후보의 점수판 기록 줄(TEAM)에 lc:1 · lcs(코드 점수) → 관망 후보와 같은 채점(우리 매도 규칙대로 팔았으면 xr · 비용 뺌)
//   비교: 기준 위로 심사했는데 안 산 후보 줄 lcA:1
//   ⚡ 채점(xr)은 점수판 줄에 계획(plan · ⚡ 스캘핑만)이 있을 때만 붙음 → 스윙에선 그림자 성적·자동 낮추기 없음 (현황판 줄에 표시 · 고침 3)
//  📉 자동 낮추기 (⚙ lowCut 'auto' · 내리기만 · 올리지 않음): 최근 거른 후보 20건↑ · 3일↑ 의 평균 xr 이
//   💪 매수 강도 기대 문턱(비용 뺀 '살 만함' 기준 · bsKnobs.ev · 🌵 완화 안 한 값)보다 확실히(평균 − 2 표준오차) 크거나, 기준 위 관망 묶음보다 확실히(2 표준오차) 나으면 1 → 0.5 (저장 · SIM 이 한 번 알림)
import { load, save } from './store.js';
import { costByAgent, cacheByAgent } from './journal.js';
import { bsKnobs } from './buystr.js';

export const LC = { cut: 1, low: 0.5, minN: 20, minDays: 3, last: 60, key: 'lowCutSt', chkMin: 10, keepDays: 30, avgDays: 7, bar0: 0.15, z: 2 };
export const LC_WHO = ['BULL', 'BEAR', 'ACE']; // 강혁·동헌·승우 (도현은 도현 빼기가 아닐 때만 더함)
const fin = Number.isFinite;
const r2 = x => Math.round(x * 100) / 100, r3 = x => Math.round(x * 1000) / 1000;
export const lcDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const lcMode = cfg => (cfg?.lowCut === 'off' ? 'off' : 'auto');
export const lcState = () => { try { const s = load(LC.key, {}); return s && typeof s === 'object' ? s : {}; } catch { return {}; } };
// 지금 기준 (끔이면 null): 기본 1점 · 자동으로 낮췄으면 0.5점
export function lcCut(cfg, st = lcState()) { if (lcMode(cfg) === 'off') return null; return st?.cut === LC.low ? LC.low : LC.cut; }
// 점수판 줄의 코드 점수 (cs) · 없으면 null (AI 직원이 안 본 줄 ai0 는 회의에 안 옴)
export const lcScore = b => (b && fin(b.cs) ? b.cs : null);
export const isLowCut = (b, cut) => cut != null && fin(cut) && lcScore(b) != null && lcScore(b) <= cut + 1e-9;
const fmt = x => String(r2(x));
export const lcWhy = (b, cut) => `🤖 코드 점수 ${fmt(lcScore(b))}점 ≤ ${fmt(cut)} → AI 안 부름`;

// 💸 직원 한 번 부를 때 평균 비용 (최근 7일 실제 비용 ÷ 실제 부른 수 · 기록 없으면 0)
export function perCall(who, now = Date.now()) {
  const from = lcDay(now - (LC.avgDays - 1) * 86400e3);
  let krw = 0, n = 0;
  try { krw = (costByAgent(from).find(x => x[0] === who) || [, 0])[1] || 0; } catch { krw = 0; }
  try { n = cacheByAgent(from)?.[who]?.n || 0; } catch { n = 0; }
  return n > 0 && krw > 0 ? krw / n : 0;
}
// 후보 하나를 거르면 아끼는 돈 (강혁·동헌·승우 + 도현 빼기가 아니면 도현)
// 📝 v229 zo: 도현 빼기 회의면 다인 계획(INSP) + 리스크 팀 Haiku 셋(AGGR·NEUT·CONS)도 아낌
export function lcSaveKrw(zen = false, now = Date.now(), pc = perCall, zo = false) { return [...LC_WHO, ...(zen ? ['ZEN'] : []), ...(zo ? ['INSP', 'AGGR', 'NEUT', 'CONS'] : [])].reduce((s, w) => s + (+pc(w, now) || 0), 0); }

// 오늘 몇 번 · 얼마 아꼈나 (날짜별 · 30일)
export function lcRecord(n, krw, now = Date.now()) {
  if (!(n > 0)) return;
  const st = lcState(), d = lcDay(now), days = { ...(st.days || {}) }, x = days[d] || { n: 0, krw: 0 };
  days[d] = { n: x.n + n, krw: Math.round((x.krw || 0) + (+krw || 0)) };
  for (const k of Object.keys(days).sort().slice(0, Math.max(0, Object.keys(days).length - LC.keepDays))) delete days[k];
  save(LC.key, { ...st, days });
}

const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const vari = a => { const m = mean(a); return a.length > 1 ? a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1) : 0; };
// 거른 후보 성적 (그림자 · 우리 매도 규칙대로 팔았으면 · 비용 뺌) · 기준 위 관망 묶음
export function lcStats(list = [], { bar = LC.bar0 } = {}) {
  const rows = (list || []).filter(p => p?.src === 'TEAM' && !p.expired && fin(p.xr));
  const cut = rows.filter(p => p.lc === 1).slice(-LC.last), up = rows.filter(p => p.lcA === 1).slice(-LC.last);
  const xs = cut.map(p => p.xr), ys = up.map(p => p.xr), days = new Set(cut.map(p => lcDay(Date.parse(p.at)))).size;
  const m = mean(xs), mu = mean(ys);
  const se = xs.length > 1 && ys.length > 1 ? Math.sqrt(vari(xs) / xs.length + vari(ys) / ys.length) : null;
  const enough = xs.length >= LC.minN && days >= LC.minDays, se1 = xs.length > 1 ? Math.sqrt(vari(xs) / xs.length) : null;
  const overBar = enough && se1 != null && m - LC.z * se1 > bar, overUp = enough && ys.length >= LC.minN && se != null && se > 0 && m - mu > LC.z * se;
  return { n: xs.length, days, avg: m == null ? null : r3(m), win: xs.length ? Math.round(xs.filter(x => x > 0).length / xs.length * 100) : null, upN: ys.length, upAvg: mu == null ? null : r3(mu), bar, enough, lower: overBar || overUp, why: overBar ? 'bar' : overUp ? 'up' : '' };
}
const barOf = cfg => { try { const e = bsKnobs(cfg || {}, { relax: false }).ev; return fin(e) ? e : LC.bar0; } catch { return LC.bar0; } };
// 📉 자동 낮추기 점검 (10분에 한 번 · 내리기만): 낮췄으면 { say } 한 번 돌려줌
export function lcTick(cfg, list, now = Date.now()) {
  if (lcMode(cfg) === 'off') return null;
  const st = lcState();
  if (st.cut === LC.low) return null;
  if (fin(st.chk) && now - st.chk < LC.chkMin * 60e3 && now >= st.chk) return null;
  let g; try { g = lcStats(typeof list === 'function' ? list() : list, { bar: barOf(cfg) }); } catch { g = null; }
  if (!g?.lower) { save(LC.key, { ...st, chk: now }); return null; }
  save(LC.key, { ...st, chk: now, cut: LC.low, at: now, said: 1, why: g.why, g: { n: g.n, days: g.days, avg: g.avg, upAvg: g.upAvg, bar: g.bar } });
  return { cut: LC.low, g, say: `🤖 1점 이하 후보가 생각보다 잘 올라서 기준을 0.5점으로 낮춥니다 (거른 후보 ${g.n}건 · ${g.days}일 · 규칙대로 팔았으면 평균 ${g.avg > 0 ? '+' : ''}${g.avg}% · ${g.why === 'bar' ? `살 만함 기준 +${g.bar}% 넘음` : `기준 위 관망 ${g.upAvg}%보다 확실히 나음`})` };
}

// 📋 장치 현황판 한 줄
export function lcLine(cfg, list = [], now = Date.now()) {
  const st = lcState(), d = st.days?.[lcDay(now)] || { n: 0, krw: 0 }, cut = lcCut(cfg, st);
  let g = null; try { g = lcStats(list, { bar: barOf(cfg) }); } catch { g = null; }
  const sw = cfg?.style === 'swing'; // 고침 3: 채점(xr)은 ⚡ 스캘핑 계획이 있는 줄만 → 스윙에선 성적·자동 낮추기 없음 (거르기는 그대로)
  const perf = !g?.n ? `거른 후보 성적: ${sw ? '⚡ 스캘핑에서만 채점 (스윙은 채점·자동 낮추기 안 함)' : '아직 채점 전'}` : `거른 후보 성적: ${g.n}건 · 평균 ${g.avg > 0 ? '+' : ''}${g.avg}% · 이긴 비율 ${g.win}% (규칙대로 팔았으면 · 비용 뺌)${g.upN ? ` · 기준 위 관망 ${g.upN}건 ${g.upAvg > 0 ? '+' : ''}${g.upAvg}%` : ''}`;
  const head = `🤖 1점 이하 코드 판정${cut == null ? ' (⚙ 끔)' : cut !== LC.cut ? ` (지금 ${fmt(cut)}점 이하)` : ''}`;
  return `${head}: 오늘 ${d.n}회 · AI 약 ${Math.round(d.krw || 0).toLocaleString()}원 아낌 · ${perf}${st.cut === LC.low ? ' · 📉 잘 올라서 0.5점으로 낮춤 (다시 안 올림)' : cut == null ? '' : ` · ${LC.minN}건·${LC.minDays}일↑ 잘 오르면 0.5점으로`}`;
}
export const lcHtml = (cfg, list, now = Date.now()) => { try { return `<p class="note lowcut">${esc(lcLine(cfg, list, now))}</p>`; } catch { return ''; } };
