// 🛡 v228.254 민호·태오 성적 (기록만 · 실전 매매는 안 바꿈 · AI 를 더 부르지 않음)
//  리스크팀이 본 후보마다 한 줄: 민호 AI 의견 · 같은 후보의 코드 점검표 의견(회의가 이미 계산한 것) · 태오 조건 → 1시간 뒤 결과(비용 뺀 %) + 진짜로 샀으면 그 거래 성적
//  태오 조건은 자동 브레이크·설정과 상관없이 조건만 봄 · '비트코인보다 1.5%p 강함'은 1시간 기준을 따로 (태오 조건은 1시간·4시간 중 큰 쪽)
//  오래된 줄은 칸별 합계(tot)로 접어서 누적 · 판정은 같은 시간 회의끼리 묶어 다시 뽑기 (남은 줄로만)
import { load, save, roWatch } from './store.js';
import { MEET_CONFIG, calc_aggressive_boost } from './meetcode.js';
import { hrLink } from './courttune.js';
export const RE = Object.freeze({ key: 'riskExpLog', keep: 1000, gradeMin: 60, dropMin: 90, linkMs: 5 * 60e3, everyMs: 30e3, side: 30, all: 100, boot: 1000, rs: 1.5 });
const fin = v => typeof v === 'number' && Number.isFinite(v), arr = v => (Array.isArray(v) ? v : []), r2 = v => Math.round(v * 100) / 100;
export const reBook = () => { let v; try { v = load(RE.key, null); } catch { v = null; } return { since: +v?.since || 0, rows: arr(v?.rows), tot: v?.tot && typeof v.tot === 'object' && !Array.isArray(v.tot) ? v.tot : {} }; };

// 회의에서 한 줄 (순수) · vc: 민호 답 (haiku 가 있으면 AI) · cv: 민호 코드 점검표 · V: 서진 결론
export function reRow(J, vc, cv, V, now = Date.now()) {
  if (!J?.m || !(J.px > 0) || !cv) return null; const b = J.bin || {}, C = MEET_CONFIG.boost, yes = x => (x ? 1 : 0), max = [b.rs1h, b.rs4h].filter(fin);
  return { at: now, m: J.m, px: J.px, ai: vc?.haiku ? yes(vc.approve !== false) : null, ...(vc?.haiku ? {} : { f: String(vc?.fb || '') }), ...(vc?.mh ? { mh: vc.mh.t, mn: vc.mh.n, mc: vc.mh.c, nw: vc.mh.nw, nc: vc.mh.nc } : {}) /* 🛡 v228.267 꼬리표 · 위험 수 · 뉴스 경고(nw)와 위험에 셌나(nc) */, cd: yes(cv.approve !== false), v: { PASS: 'P', REDUCE: 'R', REJECT: 'X' }[V?.verdict] || '',
    on: yes(calc_aggressive_boost(b).on), r1: fin(b.rs1h) ? b.rs1h : null, rs: max.length ? yes(Math.max(...max) >= C.rsPct) : null, fl: fin(b.vol) && fin(b.buy1) ? yes(b.vol >= C.volX && b.buy1 >= C.buyPct) : null, rr: fin(b.rr) ? yes(b.rr >= C.rr) : null, h: fin(b.s60) ? yes(b.s60 === 1) : null };
}
// 줄 → 들어갈 칸 (값 모르는 조건은 어느 쪽에도 안 셈)
const PAIR = { on: r => r.on, r1: r => (fin(r.r1) ? (r.r1 >= RE.rs ? 1 : 0) : null), rs: r => r.rs, fl: r => r.fl, rr: r => r.rr, h: r => r.h, ai: r => r.ai, cd: r => (r.ai == null ? null : r.cd) }; // ai·cd: AI 가 답한 같은 후보끼리만 비교
const put = (T, k, y) => { const a = (T[k] ||= [0, 0, 0]); a[0]++; if (y > 0) a[1]++; a[2] = Math.round((a[2] + y) * 1e4) / 1e4; };
export function reAdd(T, r) {
  if (fin(r.y)) for (const [k, f] of Object.entries(PAIR)) { const s = f(r); if (s === 0 || s === 1) put(T, k + s, r.y); }
  if (fin(r.y) && r.mh) { put(T, `mh:${r.mh}`, r.y); if (r.nw) put(T, 'mn:nw', r.y); }
  if (fin(r.t?.pct)) { if (r.ai != null) put(T, `tai${r.ai}`, r.t.pct); else put(T, 'tcd', r.t.pct); const s = PAIR.r1(r); if (s != null) put(T, `tr1${s}`, r.t.pct); }
  return T;
}
export function reTrim(b) { if (b.rows.length <= RE.keep) return b; const cut = b.rows.length - RE.keep, tot = structuredClone(b.tot); for (const r of b.rows.slice(0, cut)) reAdd(tot, r); return { ...b, rows: b.rows.slice(cut), tot }; }
export function reNote(J, vc, cv, V, now = Date.now()) { const r = roWatch() ? null : reRow(J, vc, cv, V, now); if (!r) return; const b = reBook(); save(RE.key, reTrim({ ...b, since: b.since || now, rows: [...b.rows, r] })); }
// 회의 뒤에 정해진 것(보류·실제 금액)을 그 후보 줄에 덧붙임 (30분 안 마지막 줄)
export function reTag(m, o, now = Date.now()) { if (roWatch()) return false; const b = reBook(), i = b.rows.findLastIndex(r => r.m === m && r.mh && now - r.at < 30 * 60e3 && !fin(r.y)); if (i < 0) return false; const rows = b.rows.slice(); rows[i] = { ...rows[i], ...o }; save(RE.key, { ...b, rows }); return true; }
// 1시간 뒤 결과 (순수) · 90분까지 값을 못 보면 x
export function reGrade(rows, px, now, cost = 0.18) {
  let ch = false; const out = rows.map(r => { const a = now - r.at; if (fin(r.y) || r.x || a < RE.gradeMin * 60e3) return r; if (a > RE.dropMin * 60e3) { ch = true; return { ...r, x: 1 }; } const p = +px?.[r.m]; if (!(p > 0)) return r; ch = true; return { ...r, y: r2((p / r.px - 1) * 100 - cost) }; });
  return ch ? out : rows;
}
let LAT = 0; export const _reReset = () => { LAT = 0; SC = { k: '', r: null }; };
export function reTick(eng, now = Date.now()) {
  if (roWatch() || eng?.roOn) return; const b = reBook(); if (!b.rows.length) return; const c = eng?.cfg || {}, q = arr(eng?.polls).at(-1);
  let rows = reGrade(b.rows, q && now - q.at <= 90e3 ? q.px : null, now, 2 * ((+c.feePct || 0) + (+c.slippagePct || 0)));
  if (now - LAT >= RE.linkMs || now < LAT) { LAT = now; const R = rows.map(r => ({ ...r })); let T = []; try { T = load('journal', []); } catch { T = []; } if (hrLink(R, T, c.mode || 'dry')) rows = R; } // 진짜 거래와 짝 (같은 코인 · 결재 15분 안)
  if (rows !== b.rows) save(RE.key, { ...b, rows });
}
// 맞음 쪽이 아닌 쪽보다 나은가 (차이의 90% 범위)
export function reJudge(rows, k) {
  const f = PAIR[k], R = rows.filter(r => fin(r.y) && (f(r) === 0 || f(r) === 1)), n = R.filter(r => f(r) === 1).length; if (R.length < RE.all || n < RE.side || R.length - n < RE.side) return null;
  const B = new Map(); for (const r of R) { const h = Math.floor(r.at / 36e5), b = B.get(h) || [0, 0, 0, 0], i = f(r) ? 0 : 2; b[i] += r.y; b[i + 1]++; B.set(h, b); }
  const G = [...B.values()], g = []; let s = 12345; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < RE.boot; i++) { const a = [0, 0, 0, 0]; for (let j = 0; j < G.length; j++) { const x = G[Math.floor(rnd() * G.length)]; for (let q = 0; q < 4; q++) a[q] += x[q]; } if (a[1] && a[3]) g.push(a[0] / a[1] - a[2] / a[3]); }
  if (!g.length) return null; g.sort((x, y) => x - y); const lo = g[Math.floor(g.length * 0.05)], hi = g[Math.floor(g.length * 0.95)]; return lo > 0 ? 1 : hi < 0 ? -1 : 0;
}
let SC = { k: '', r: null };
export function reSum(b = reBook()) {
  const k = `${b.since}|${b.rows.length}|${b.rows.at(-1)?.at}|${b.rows.filter(r => fin(r.y)).length}|${b.rows.filter(r => r.t).length}`; if (SC.k === k) return SC.r;
  const T = structuredClone(b.tot); for (const r of b.rows) reAdd(T, r); const c = {}; for (const [n, a] of Object.entries(T)) c[n] = { n: a[0], win: Math.round(a[1] / a[0] * 100), per: Math.round(a[2] / a[0] * 1000) / 10 };
  SC = { k, r: { since: b.since, c, j: Object.fromEntries(Object.keys(PAIR).map(x => [x, reJudge(b.rows, x)])), wait: b.rows.filter(r => !fin(r.y) && !r.x).length, fb: b.rows.filter(r => r.ai == null && r.f !== 'fast' && r.f !== 'code').length, fast: b.rows.filter(r => r.f === 'fast').length } }; return SC.r;
}
export function reInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.__reIn || typeof P.tick !== 'function') return; P.__reIn = 1; let at = 0; const o = P.tick;
  P.tick = Object.assign(function (...a) { try { const n = Date.now(); if (n - at >= RE.everyMs) { at = n; reTick(this, n); } } catch { /* 기록만 */ } return o.apply(this, a); }, o);
}
export function reHtml(s, { art = '', badge = '', top = '' } = {}) {
  const c = k => s.c[k], cell = a => (a ? `<td>${a.n}번 · ${a.win}%</td><td class="${a.per > 0 ? 'zup' : a.per < 0 ? 'zdn' : ''}">${a.per > 0 ? '+' : ''}${a.per}원</td>` : '<td>—</td><td>—</td>');
  const row = (ko, a) => `<tr><td>${ko}</td>${cell(a)}</tr>`, head = t => `<tr><th>${t}</th><th>횟수 · 승률</th><th>1만원당</th></tr>`;
  const say = (k, yes, no) => (s.j[k] == null ? `⏳ 더 모아야 해요 (전체 ${RE.all}번 · 양쪽 ${RE.side}번씩)` : s.j[k] > 0 ? `✅ ${yes}` : s.j[k] < 0 ? `❌ ${no}` : '➖ 아직 운일 수 있어요'), any = Object.keys(s.c).length;
  const two = (ko, k) => row(`${ko} 맞음`, c(k + 1)) + row('아님', c(k + 0));
  return `<div class="zc"><div class="zh">${art}<h3>🛡 민호·태오 성적</h3>${badge}</div>${top}${any ? `<table class="zt">${head('민호 (1시간 뒤)')}${row('AI 반대', c('ai0'))}${row('AI 찬성', c('ai1'))}${row('코드 반대', c('cd0'))}${row('코드 찬성', c('cd1'))}</table><p class="note">민호 AI: ${say('ai', '나쁜 후보를 가려내요.', '반대로 골라요.')}<br>코드 점검표: ${say('cd', '나쁜 후보를 가려내요.', '반대로 골라요.')}</p>
<table class="zt">${head('태오 조건 (1시간 뒤)')}${two(`BTC보다 ${RE.rs}%p 강함`, 'r1')}${two('조건 전부', 'on')}</table><p class="note">비트코인보다 강함(1시간 기준): ${say('r1', '맞을 때 더 나아요.', '맞을 때 더 나빠요.')}</p>
<details><summary>태오의 다른 조건</summary><table class="zt">${head('조건')}${two('BTC 강함(4시간도)', 'rs')}${two('거래량·체결', 'fl')}${two('손익비 1.5배', 'rr')}${two('1시간 추세', 'h')}</table></details>
<table class="zt">${head('진짜로 산 것')}${row('민호 AI 반대', c('tai0'))}${row('민호 AI 찬성', c('tai1'))}${row('AI 없이 코드로', c('tcd'))}${row('BTC보다 강함', c('tr11'))}${row('강하지 않음', c('tr10'))}</table>` : '<p class="empty">모으는 중이에요. 리스크팀이 후보를 보면 1시간 뒤 결과가 쌓여요.</p>'}<p class="note">기록만 해요. 실전 매매는 그대로이고 AI 도 더 안 불러요. 결과 기다리는 것 ${s.wait}번 · AI 가 실패해 코드로 대신한 것 ${s.fb}번 · 점수가 높아 AI 를 안 부른 것 ${s.fast}번. 같은 후보를 두고 AI 와 코드를 비교해요.</p></div>`;
}
