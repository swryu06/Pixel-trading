// ⏳ v228.127 대표님 '승우가 매수 대기하는거지? 맞으면 대기 목록에 추가해줘' · '매수 막힌 이유'
//  1) 👔 승우 조건 주문 (acemore amOn: 4 ⏳ 저항 강함 · 7 🧱 다인 매도벽 → 넘으면 사) · ⏳ 승우 조건부 (acecond acOn)
//     → 차트 탭 대기 목록 · 차트 칩·선에 보기만 (st.waits 에 안 넣음 → 엔진·구조 매수·대기 검사 그대로)
//     서버: stSlice aw (≤ AW.max 줄 · ≤ AW.maxB 바이트) → 폰 viewer st.awView · 폰 혼자면 엔진 amOn·acOn 에서 같은 셈
//  2) 회의 buyStep 안에서 propose 가 막히면(block 등) 그때 나온 GUARD 말 한 줄을 회의 결과(meetOut.ko)에 붙임
//     → 합의 카드 '🔍 왜 안 샀나 관문: …' 이 '이유 기록 없음 (block)' 대신 진짜 이유 (engine.js 안 바꿈 · 말만 엿들음 · 매매 그대로)
import { AM } from './acemore.js';
import { acText } from './acecond.js';
import { BUY_OUT } from './whynot.js';

export const AW = Object.freeze({ max: 6, maxB: 900, nameN: 20, tN: 40, koN: 80 });
const MKT_RE = /^KRW-[A-Z0-9]{1,20}$/;
const fin = Number.isFinite;
const pos = v => (fin(+v) && +v > 0 ? +(+v).toPrecision(8) : 0);
const won = v => (+v).toLocaleString('ko-KR', { maximumFractionDigits: 8 });
const escH = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hhmm = ms => { const d = new Date(+ms + 9 * 3600e3); return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };
const left = (u, now) => Math.max(0, Math.round((+u - now) / 60e3));

// 엔진 → 줄 [{ m, n, g:'4'|'7'|'c', a(넘으면 사 원), b(눌리면 사 원), t(가격 아닌 조건 글), u(끝 시각), l(실전 1) }] (순수 · 보기만)
export function awOf(eng, now = Date.now()) {
  const out = [];
  for (const x of Array.isArray(eng?.amOn) ? eng.amOn : []) {
    if (!x || x.done || !MKT_RE.test(String(x.m || '')) || !x.w || !(now <= +x.w.until)) continue;
    const a = pos(x.w.brk), b = pos(x.w.sup); if (!a && !b) continue;
    out.push({ m: x.m, n: String(x.n || x.m.slice(4)).slice(0, AW.nameN), g: String(x.w.g) === '7' ? '7' : '4', ...(a ? { a } : {}), ...(b ? { b } : {}), u: Math.round(+x.w.until), l: x.live ? 1 : 0 });
  }
  for (const x of Array.isArray(eng?.acOn) ? eng.acOn : []) {
    if (!x || x.done || !MKT_RE.test(String(x.m || '')) || !x.c || !(now <= +x.until)) continue;
    const k = x.c.k, a = k === 'priceAbove' ? pos(x.c.v) : 0, b = k === 'pullbackTo' ? pos(x.c.v) : 0;
    const t = a || b ? '' : String(acText(x.c) || '').replace(/\s*삼 \(\d+분\)$/, '').slice(0, AW.tN); if (!a && !b && !t) continue;
    out.push({ m: x.m, n: String(x.n || x.m.slice(4)).slice(0, AW.nameN), g: 'c', ...(a ? { a } : {}), ...(b ? { b } : {}), ...(t ? { t } : {}), u: Math.round(+x.until), l: x.live ? 1 : 0 });
  }
  return awFit(out.sort((p, q) => p.u - q.u));
}
const awFit = rows => { let r = rows.slice(0, AW.max); while (r.length && JSON.stringify(r).length > AW.maxB) r = r.slice(0, -1); return r; };
// 서버 값 → 폰 (검사 · 모르는 값 버림)
export function awIn(M) {
  if (!Array.isArray(M)) return null;
  return awFit(M.filter(x => x && typeof x === 'object' && MKT_RE.test(String(x.m || '')) && fin(+x.u) && +x.u > 0).map(x => {
    const a = pos(x.a), b = pos(x.b), t = typeof x.t === 'string' ? x.t.slice(0, AW.tN) : '';
    return { m: x.m, n: String(x.n || x.m.slice(4)).slice(0, AW.nameN), g: ['4', '7', 'c'].includes(String(x.g)) ? String(x.g) : '4', ...(a ? { a } : {}), ...(b ? { b } : {}), ...(t ? { t } : {}), u: Math.round(+x.u), l: x.l ? 1 : 0 };
  }).filter(x => x.a || x.b || x.t));
}
export const awLive = (rows, now = Date.now()) => (Array.isArray(rows) ? rows : []).filter(x => x && !(now > +x.u));
const who = g => (g === '7' ? '🧱 다인 매도벽 조건' : g === 'c' ? '승우 조건부' : '승우 조건');
// '👔 승우 조건 · 넘으면 사 2,158,000 · 거래량 ×1.2 · 눌리면 2,100,000 · 남은 12분'
export function awText(x, now = Date.now()) {
  if (!x) return '';
  const p = [`👔 ${who(x.g)}`];
  if (x.a) p.push(`넘으면 사 ${won(x.a)}`), x.g !== 'c' && p.push(`거래량 ×${AM.brkVol}`);
  if (x.b) p.push(`${x.g === 'c' ? '내려오면 사' : '눌리면'} ${won(x.b)}`);
  if (x.t) p.push(x.t);
  p.push(`남은 ${left(x.u, now)}분`);
  if (!x.l) p.push('👻 연습');
  return p.join(' · ');
}
// 차트 탭 대기 목록 줄 (#waits 와 같은 모양)
export function awHtml(rows, now = Date.now(), esc = escH) {
  return awLive(rows, now).map(x => `<div class="row aw"><span>👔 ${esc(x.n)} <span class="muted">${esc(awText(x, now).replace(/^👔 /, ''))}</span></span><b>${x.a ? `${won(x.a)}원 <small class="muted">넘으면</small>` : x.b ? `${won(x.b)}원 <small class="muted">눌리면</small>` : '<small class="muted">조건</small>'}</b></div>`).join('');
}
// 차트 선 [값, 색, 이름] (보유 코인이면 안 그림 · 부르는 쪽이 pos 확인)
export const AW_COL = Object.freeze({ a: '#ff9f1c', b: '#c08cff' });
export function awLines(rows, m, now = Date.now()) {
  const L = [];
  for (const x of awLive(rows, now)) {
    if (x.m !== m) continue;
    if (x.a) L.push([x.a, AW_COL.a, `👔 넘으면 사 ~${hhmm(x.u)}`]);
    if (x.b) L.push([x.b, AW_COL.b, `👔 ${x.g === 'c' ? '내려오면' : '눌리면'} 사 ~${hhmm(x.u)}`]);
  }
  return L;
}
// 차트 칩: chartCoins 결과에 '승우 조건' 칩 (보유·대기·결재 칩 뒤 · 후보·SIM·비트코인 앞) · 이미 있는 코인은 태그만 덧붙임(보유면 그대로)
//  max 넘으면 SIM → 태그 없음 → 후보 → 승우 조건 순으로 뒤에서부터 뺌 (보던 코인 keep 은 남김 · chartCoins 와 같은 순서)
export function awChip(coins, rows, max = Infinity, keep = null, now = Date.now()) {
  const out = Array.isArray(coins) ? [...coins] : [];
  for (const x of awLive(rows, now)) {
    const c = out.find(y => y?.market === x.m);
    if (c) { if (c.tag !== '보유' && !c.w) out[out.indexOf(c)] = { ...c, w: '승우 조건' }; continue; }
    let i = out.findIndex(y => ['후보', 'SIM', ''].includes(y?.tag)); if (i < 0) i = out.length;
    out.splice(i, 0, { market: x.m, name: x.n, tag: '승우 조건' });
  }
  for (const t of ['SIM', '', '후보', '승우 조건']) for (let i = out.length - 1; i >= 0 && out.length > max; i--) if (out[i].tag === t && out[i].market !== keep) out.splice(i, 1);
  return out;
}

// ── 2) 막힌 이유 ─────────────────────────────────────────────
// GUARD 말들 → 이 코인 이유 한 줄 (이름·코인이 든 마지막 말 · 없으면 코인 이름이 앞에 없는 마지막 말)
//  🔧 점검: '🤝 솔라나: …' 처럼 다른 코인 이름이 앞에 붙은 말은 안 씀 (맞는 줄이 없으면 '')
const wnOther = s => /^(?:[^\s\p{L}\p{N}]{1,4}\s)?(?!보호[:：]|선발대[:：])[^\s:：]{1,20}[:：]/u.test(s); // 🔧 검토: 앞은 그림 글자만 ('매수 실패:' 같은 말은 아님) · '🛡 보호:'·'🚩 선발대:' 는 코인 이름 아님 // 앞 '➕ 비트코인: ' · 뒤 '(…)' 떼고 짧게 (wnShort)
export function wnPick(lines, res) {
  const L = (Array.isArray(lines) ? lines : []).map(s => String(s ?? '').replace(/\s+/g, ' ').trim()).filter(Boolean); if (!L.length) return '';
  const nm = String(res?.name || ''), sym = String(res?.market || '').replace(/^KRW-/, '');
  const hit = [...L].reverse().find(s => (nm && s.includes(nm)) || (sym && s.includes(sym))) || [...L].reverse().find(s => !wnOther(s));
  return hit ? wnShort(hit, nm) : '';
}
export function wnShort(s, nm = '') {
  let t = String(s ?? '').replace(/\s+/g, ' ').trim();
  if (nm) { const i = t.indexOf(nm); if (i >= 0 && i <= 4) { const r = t.slice(i + nm.length).replace(/^\s*(?:[:：]|은|는|이|가)?\s*/, ''); if (r) t = r; } }
  t = t.replace(/^매수 제안을 막았습니다:\s*/, '').replace(/\s*\([^()]*\)\s*\.?$/, '').replace(/[.。]$/, '').trim();
  return t.length > AW.koN ? `${t.slice(0, AW.koN - 1)}…` : t;
}
// 회의 결과에 이유 붙이기 (순수 · 이미 있는 ko 는 그대로 · 산 것은 안 붙임)
export function wnAttach(mo, ko) {
  if (!mo || typeof mo !== 'object' || !ko) return mo;
  const k = m => (m && typeof ko[m] === 'string' && ko[m]) || '';
  if (mo.m && !mo.ko && !BUY_OUT.has(mo.r) && !mo.t && k(mo.m)) mo.ko = k(mo.m);
  if (mo.m0 && !mo.ko0 && !BUY_OUT.has(mo.r0) && k(mo.m0)) mo.ko0 = k(mo.m0);
  if (Array.isArray(mo.x)) for (const y of mo.x) if (y && y.m && !y.ko && !BUY_OUT.has(y.r) && k(y.m)) y.ko = k(y.m);
  return mo;
}
const LIVE = new Set();
const hookSay = ui => {
  try {
    if (!ui || typeof ui.say !== 'function' || ui.say.wnH) return;
    const s0 = ui.say;
    const f = function (w, t, ...r) { try { if (w === 'GUARD' && LIVE.size && typeof t === 'string') for (const c of LIVE) if (c.L.length < 40) c.L.push(t); } catch { /* 엿듣기만 */ } return s0.call(this, w, t, ...r); };
    f.wnH = 1; ui.say = f;
  } catch { /* 말 그대로 */ }
};
export function wnInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.wnInst) return;
  P.wnInst = 1;
  const b0 = P.buyStep, p0 = P.propose;
  if (typeof p0 === 'function') P.propose = async function (...a) {
    const cap = this.wnCap; if (!cap || !LIVE.has(cap)) return p0.apply(this, a);
    hookSay(this.ui);
    const i0 = cap.L.length; let out;
    try { out = await p0.apply(this, a); return out; } finally { try { const res = a[0]; if (res?.market && !BUY_OUT.has(out)) { const ko = wnPick(cap.L.slice(i0), res); if (ko) cap.ko[res.market] = ko; } } catch { /* 기록만 */ } }
  };
  if (typeof b0 === 'function') P.buyStep = async function (...a) {
    const cap = { L: [], ko: {} }, prev = this.wnCap; this.wnCap = cap; LIVE.add(cap);
    try { const out = await b0.apply(this, a); try { wnAttach(this.meetOut, cap.ko); } catch { /* 그림만 */ } return out; } finally { LIVE.delete(cap); this.wnCap = prev; }
  };
}
