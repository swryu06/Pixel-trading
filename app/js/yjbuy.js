// 🚀 v228.220 유진·하준 매수 확대 확정 (대표님 확정 · 바로 실전 · 코드 · AI 0원 · 손절·일일 손실·비상 정지·한 코인 한도·보유 수·연패 쉼은 그대로)
//  이미 있던 것 (안 바꿈): 유진 매수 체결 55%↑ + 1시간 거래대금 위 40개 + 첫 단계 ×0.25 (yjfinal.js) · ×0.25 → ×0.5 → ×1 자동 증액 (techlanes.js tkJudge)
//  ① 유진 쿨다운 예외 (📐 기술 길만): 손절 뒤 30분 쉬는 중이어도 10분은 지났고 · 5분 거래대금 3배↑(3천만 원↑)·오르는 중이면 ×0.25 로 삼 · 손절 한 번에 한 번만
//  ② 하준 돌파 즉시: 최근 10분에 끝난 봉들의 고점을 넘었으면 5초 뒤 두 번째 확인을 안 기다리고 ×0.25 (나머지 거름은 다 통과해야)
//  ③ 하준 봉 진행 중: 찾은 뒤 체결 기록 4분이 다 안 모였어도, 급등 전 1분봉 평소의 3배↑ + 돌파 + 나머지 거름 통과면 ×0.25
//  ④ 기록: 산 것마다 종류를 적음 → 유진·하준 각각 30번 끝나면 텔레그램 한 번 (승률·손익비만 · 바꾸기 전 30번과 나란히 · 종류별)
//  ⚙ yhMore 'on' | 'off'(①②③ 예전 · 기록은 계속)
import { load, save } from './store.js';
import { YG2, coolFrom, isYjCoin } from './yjguard.js';
import { isTkVia } from './techlanes.js';
import { volSurge, isSurge } from './buymore.js';
import { tgSend } from './notify.js';

const fin = Number.isFinite;
export const YB = Object.freeze({ key: 'yjBuyLog', coolMin: 10 * 60e3, small: 0.25, half: 0.5, x: 3, hiMs: 10 * 60e3, minKrw: 6000, need: 30, keep: 400, everyMs: 60e3 });
export const YB_KO = Object.freeze({ s0: '유진 ×0.25', s1: '유진 ×0.5', s2: '유진 ×1', cool: '유진 쿨다운 예외', bo: '하준 돌파 즉시', mid: '하준 봉 진행 중', h2: '하준 두 번 확인' });
export const ybOn = cfg => cfg?.yhMore === 'on';

// 기록 { from, rows: [[보유 id, 종류, 코인, 산 시각]], sent: { yj, ha } }
export const ybSt = () => { let s = null; try { s = load(YB.key, null); } catch { s = null; } s = s && typeof s === 'object' && !Array.isArray(s) ? s : {}; return { ...s, from: +s.from || 0, rows: Array.isArray(s.rows) ? s.rows.filter(x => Array.isArray(x) && x[0]) : [], sent: s.sent && typeof s.sent === 'object' ? s.sent : {} }; };
const put = s => { try { save(YB.key, s); } catch { /* 다음에 */ } };
export function ybMark(eng, id, kind, m, now = Date.now()) {
  if (!id || !YB_KO[kind]) return false; const s = ybSt(); if (s.rows.some(x => x[0] === id)) return false;
  s.from ||= now; s.rows = [...s.rows, [id, kind, m, now]].slice(-YB.keep); put(s);
  try { eng?.log?.(`📒 매수 종류: ${YB_KO[kind]} · ${String(m).replace(/^KRW-/, '')}`); } catch { /* 기록만 */ } return true;
}

// ① 쉬는 중인 코인을 예외로 사도 되나 (via: 📐 기술 길만)
export function ybCool(eng, m, trades, now = Date.now(), via = null) {
  if (!ybOn(eng?.cfg) || (via && !isTkVia(via))) return false;
  let end = 0; for (const t of (Array.isArray(trades) ? trades : []).slice(-YG2.scan)) if (t?.market === m && isYjCoin(t.via) && /stop/.test(String(t.restWhy || t.why || '')) && +t.pct < 0) { const at = Date.parse(t.at); if (fin(at) && at <= now + 60e3 && at > end) end = at; }
  if (!end || now - end < YB.coolMin) return false;                                      // 언제 손절했는지 모르면 예외 없음
  if (ybSt().rows.some(x => x[1] === 'cool' && x[2] === m && now - x[3] < 60 * 60e3)) return false; // 한 시간에 한 번 = 손절 한 번에 한 번
  const s = volSurge(eng.polls, m, now); return isSurge(s) && s.up > 0;
}
// 지금 30분 쉼에 걸려 있나 (걸려 있을 때만 예외를 봄)
export const ybResting = (R, trades, m, now = Date.now()) => +R?.coinAt?.[m] > now || coolFrom(trades, m, now, YG2.coolMs) > 0;

// ② 최근 10분 안에 끝난 1분봉들의 고점을 넘었나
export function ybBreak(bars, px, now = Date.now(), buf = []) { // buf 체결: 5초 전까지의 값도 넘어야 (봉이 막 바뀐 틈 막기)
  const L = (bars || []).filter(b => b.at > now - YB.hiMs && b.at + 60e3 <= now); if (L.length < 3 || !(px > 0)) return false;
  if (!(px > Math.max(...L.map(b => +b.h)))) return false;
  for (const x of buf || []) if (x.p > px && x.t > now - YB.hiMs && x.t < now - 5e3) return false;
  return true;
}
// 작게 사는 크기: ×0.25 · 최소 주문 밑이면 6,000원까지만 (×0.5 는 안 넘음) · est1 = ×1 일 때 어림 금액
export const ybSize = est1 => (est1 > 0 ? Math.min(YB.half, Math.max(YB.small, YB.minKrw / est1)) : YB.small);

// ── ④ 승률·손익비 ──
const who = t => (t.via === 'hunt' ? 'ha' : 'yj'), opened = t => Date.parse(t?.opened) || 0;
export function ybRr(xs) { // 손익비 = 평균 이익 ÷ 평균 손실
  const w = xs.filter(x => x > 0), l = xs.filter(x => x < 0), av = a => a.reduce((s, x) => s + x, 0) / a.length;
  return { n: xs.length, w: w.length, rr: w.length && l.length ? Math.round(av(w) / -av(l) * 100) / 100 : null };
}
export function ybStat(trades, st = ybSt(), mode = 'live') {
  const T = (Array.isArray(trades) ? trades : []).filter(t => t && isYjCoin(t.via) && !t.gone && fin(t.pct) && (t.mode || 'dry') === mode && opened(t) > 0), k = new Map(st.rows.map(r => [r[0], r[1]])), o = { from: st.from, sent: { ...st.sent } };
  for (const p of ['yj', 'ha']) { const A = T.filter(t => who(t) === p), aft = st.from ? A.filter(t => opened(t) >= st.from - 60e3) : []; o[p] = { n: aft.length, old: ybRr(A.filter(t => !aft.includes(t)).slice(-YB.need).map(t => t.pct)), now: ybRr(aft.slice(0, YB.need).map(t => t.pct)) }; }
  o.kinds = Object.keys(YB_KO).map(id => ({ id, ...ybRr(T.filter(t => k.get(t.pid) === id).map(t => t.pct)) })).filter(x => x.n);
  return o;
}
const f = x => (x.n ? `승률 ${Math.round(x.w / x.n * 100)}% · 손익비 ${x.rr ?? '—'} (${x.n}번)` : '기록 없음'), NM = { yj: '유진', ha: '하준' };
export const ybText = (o, p) => [`📒 ${NM[p]} 매수 확대 30번 비교`, `바꾸기 전: ${f(o[p].old)}`, `바꾼 뒤: ${f(o[p].now)}`, ...o.kinds.filter(x => YB_KO[x.id].startsWith(NM[p])).map(x => `· ${YB_KO[x.id].slice(3)}: ${f(x)}`)].join('\n');
export function ybTick(eng, trades, now = Date.now(), send = tgSend) {
  let s = ybSt(); if (!s.from) { s.from = now; put(s); }
  if (eng?.cfg?.mode !== 'live') return 0; // 실전만 셈
  const o = ybStat(trades, s); let n = 0;
  for (const p of ['yj', 'ha']) if (!s.sent[p] && o[p].n >= YB.need && send(ybText(o, p), `yjbuy:${p}:${s.from}`, eng?.cfg)) { s = ybSt(); s.sent = { ...s.sent, [p]: now }; put(s); n++; try { eng?.log?.(ybText(o, p).replace(/\n/g, ' / ')); } catch { /* 기록만 */ } }
  return n;
}
export function ybInstall(eng, { on = () => true, trades = () => [], setI = setInterval } = {}) {
  if (!eng || eng._ybI) return false; eng._ybI = 1; const go = () => { try { if (on() && !eng.roOn) ybTick(eng, trades()); } catch { /* 다음 분 */ } };
  setI(go, YB.everyMs); return true;
}
// 서버 → 폰 (숫자만)
export const ybSum = (cfg, trades) => { const o = ybStat(trades, ybSt(), cfg?.mode), z = x => [x.n, x.w, x.rr]; return { on: ybOn(cfg) ? 1 : 0, yj: [o.yj.n, z(o.yj.old), z(o.yj.now)], ha: [o.ha.n, z(o.ha.old), z(o.ha.now)], k: o.kinds.map(x => [x.id, ...z(x)]) }; };
export function ybIn(v) {
  if (!v || typeof v !== 'object') return null; const i = x => Math.max(0, Math.min(1e5, Math.floor(+x) || 0)), z = a => (Array.isArray(a) ? { n: i(a[0]), w: Math.min(i(a[0]), i(a[1])), rr: a[2] != null && fin(+a[2]) ? Math.min(999, Math.abs(+a[2])) : null } : { n: 0, w: 0, rr: null }), p = a => (Array.isArray(a) ? { n: i(a[0]), old: z(a[1]), now: z(a[2]) } : { n: 0, old: z(), now: z() });
  return { on: v.on ? 1 : 0, yj: p(v.yj), ha: p(v.ha), kinds: (Array.isArray(v.k) ? v.k : []).filter(x => Array.isArray(x) && Object.hasOwn(YB_KO, x[0])).slice(0, 8).map(x => ({ id: x[0], ...z(x.slice(1)) })) };
}
export function ybCard(o) {
  if (!o) return ''; const c = x => `<td>${x.n}번</td><td>${x.n ? `${Math.round(x.w / x.n * 100)}%` : '—'}</td><td>${x.rr ?? '—'}</td>`, r = (ko, x) => `<tr><td>${ko}</td>${c(x)}</tr>`;
  return `<p class="note">📒 매수 확대 비교 (유진 ${Math.min(o.yj.n, YB.need)}/${YB.need}번 · 하준 ${Math.min(o.ha.n, YB.need)}/${YB.need}번 · 차면 텔레그램)${o.on ? '' : ' · ⚙ 끔'}</p><table class="sb"><tr><th></th><th>거래</th><th>승률</th><th>손익비</th></tr>${r('유진 전', o.yj.old)}${r('유진 뒤', o.yj.now)}${r('하준 전', o.ha.old)}${r('하준 뒤', o.ha.now)}${o.kinds.map(x => r(YB_KO[x.id], x)).join('')}</table>`;
}
