// 📝 v228.67 놓친 수익 오답노트 (승우 결재 · 대표님 '승인률 높이기' 4번)
//  최근 승우 관망 중 '규칙대로 샀으면' 돈이 된 것(점수판 TEAM xr ≥ 비용 뺀 +0.5%)과 승인했는데 손해 난 것(xr < 0)을
//  양쪽 다(한쪽만이면 안 씀 · 헐거워지지 않게) 3~4줄로 승우 지시문 '가끔 바뀌는' 칸에 (캐시 · 1시간에 한 번만 다시 만듦 · 짧게)
//  🎲 A/B: 회의 번호 짝수 = 노트 · 홀수 = 없음 (같은 회의 후보는 같은 칸) · 줄마다 칸(arm) 기록
//  ✅ 증명: 칸마다 회의 40번↑ · 노트 칸 회의당 승인 xr 합 > 없음 칸 · 승인 평균도 안 나쁨 · t > 0.5 → 100% 노트
//  ↩ 되돌림: 노트 칸 승인 최근 20건 합 < 0 이고 없음 칸 최근 20건 합보다 나쁘면 3일 쉼 → 다시 A/B
//  비밀·키는 안 넣음 (코인 이름·숫자만)
import { refOk } from './labrf.js'; // 🧮 v228.92 증명 심판
import { load, save } from './store.js';
import { RISK_KO } from './scorediag.js';

export const AN = Object.freeze({ keep: 400, win: 0.5, days: 7, perKind: 2, refreshMs: 3600e3, minMeet: 40, t: 0.5, revN: 20, offDays: 3, nearMs: 30 * 60e3, maxChars: 520, st: 'aceNoteSt', log: 'aceNoteLog' });
const fin = Number.isFinite, r2 = x => Math.round(x * 100) / 100;
const pc = v => (fin(v) ? `${v > 0 ? '+' : ''}${r2(v)}%` : '—');
const tOf = x => (typeof x === 'number' ? x : Date.parse(x) || 0);
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');

export const anMode = cfg => (cfg?.aceNote === 'off' ? 'off' : 'auto');
export const anState = () => { try { const s = load(AN.st, {}); return s && typeof s === 'object' ? s : {}; } catch { return {}; } };
export const anLog = () => { try { const a = load(AN.log, []); return Array.isArray(a) ? a : []; } catch { return []; } };
const anRest = (now, st) => st.ph === 'rest' && fin(st.until) && now < st.until;

// ── 같이 쓰는 채점 (📊 체결 힘 · ⏳ 조건부도 씀)
// 점수판 TEAM 줄의 xr (같은 회의 at · 같은 코인) → Map
export function teamXrMap(preds = []) {
  const m = new Map();
  for (const p of preds || []) if (p?.src === 'TEAM' && fin(p.xr)) m.set(`${tOf(p.at)}|${p.market}`, p.xr);
  return m;
}
// 승우 줄 + 같은 회의 TEAM xr (코드 판정 빼고 · 채점된 것만) → [{ t, m, v: 'BUY'|'HOLD', xr, c, codes }]
export function aceXr(preds = [], xm = teamXrMap(preds)) {
  const out = [];
  for (const p of preds || []) {
    if (p?.src !== 'ACE' || p.code || !['BUY', 'HOLD'].includes(p.verdict)) continue;
    const t = tOf(p.at), x = xm.get(`${t}|${p.market}`);
    if (fin(x)) out.push({ t, m: p.market, v: p.verdict, xr: x, ...(fin(p.conf) ? { c: Math.round(p.conf) } : {}), ...(Array.isArray(p.codes) && p.codes.length ? { codes: p.codes.slice(0, 3) } : {}) });
  }
  return out;
}
// 결재 시각 at 바로 앞 회의(30분 안)의 같은 코인 TEAM xr (회의 at 은 결재보다 앞) · 없으면 null
//  코인별 시각 순 목록을 한 번 만들어 둠 (같은 기록 배열이면 다시 안 만듦)
const IDX = new WeakMap();
function teamIdx(preds) {
  const c = IDX.get(preds); if (c && c.n === preds.length) return c.m; // 길이가 바뀌면(새 줄) 다시
  const m = new Map();
  for (const p of preds || []) if (p?.src === 'TEAM' && fin(p.xr)) { if (!m.has(p.market)) m.set(p.market, []); m.get(p.market).push({ t: tOf(p.at), xr: p.xr }); }
  for (const a of m.values()) a.sort((x, y) => x.t - y.t);
  if (preds && typeof preds === 'object') IDX.set(preds, { n: preds.length, m });
  return m;
}
export function teamXrNear(preds = [], m, at, win = AN.nearMs) {
  const a = teamIdx(preds).get(m); if (!a) return null;
  let best = null;
  for (let i = a.length - 1; i >= 0; i--) { const r = a[i]; if (r.t > at + 5e3) continue; if (at - r.t <= win) best = r; break; }
  return best ? best.xr : null;
}
export function tStat(xs) {
  const n = xs.length; if (n < 2) return null;
  const m = xs.reduce((s, x) => s + x, 0) / n, v = xs.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1);
  return v > 0 ? m / Math.sqrt(v / n) : (m > 0 ? Infinity : m < 0 ? -Infinity : 0);
}
const mean = xs => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
// 두 묶음 평균 차 t (Welch)
export function tDiff(a, b) {
  if (a.length < 2 || b.length < 2) return null;
  const va = a.reduce((s, x) => s + (x - mean(a)) ** 2, 0) / (a.length - 1), vb = b.reduce((s, x) => s + (x - mean(b)) ** 2, 0) / (b.length - 1);
  const se = Math.sqrt(va / a.length + vb / b.length);
  const d = mean(a) - mean(b);
  return se > 0 ? d / se : (d > 0 ? Infinity : d < 0 ? -Infinity : 0);
}

// ── 노트 글
const nm = m => String(m || '').replace(/^KRW-/, '');
const codeTxt = cs => (cs?.length ? ` · 위험 ${cs.map(c => RISK_KO[c] || c).join('·')}` : '');
// 최근 7일 → { miss: [...], loss: [...] } (최근 것부터 각 2개)
export function anPick(preds = [], now = Date.now(), P = AN) {
  const rows = aceXr(preds).filter(r => now - r.t <= P.days * 86400e3 && r.t <= now).sort((a, b) => b.t - a.t);
  const miss = rows.filter(r => r.v === 'HOLD' && r.xr >= P.win).slice(0, P.perKind), loss = rows.filter(r => r.v === 'BUY' && r.xr < 0).slice(0, P.perKind);
  return { miss, loss };
}
// 노트 글 (양쪽 다 있어야 · 없으면 '')
export function anNotes(preds = [], now = Date.now(), P = AN) {
  const { miss, loss } = anPick(preds, now, P);
  if (!miss.length || !loss.length) return '';
  const L = [...miss.map(r => `· ❌ 놓침: ${nm(r.m)} 관망(확신 ${r.c ?? '—'}${codeTxt(r.codes)}) → 규칙대로 샀으면 ${pc(r.xr)}`), ...loss.map(r => `· ❌ 손해: ${nm(r.m)} 승인(확신 ${r.c ?? '—'}) → ${pc(r.xr)}`)];
  const s = `📝 놓친 수익 오답노트 (최근 실제 채점 · 비용 뺌): 타이밍·체결 숫자만으로 관망해 놓친 매수와, 승인했다가 손해 난 매수를 똑같이 조심하세요. 규칙이 아니라 참고입니다.\n${L.join('\n')}`;
  return s.slice(0, P.maxChars);
}
// 1시간에 한 번만 다시 만듦 (지시문 캐시가 그대로 읽히게)
export function anText(preds = () => [], now = Date.now(), st = anState()) {
  if (st.txtAt && now - st.txtAt < AN.refreshMs && typeof st.txt === 'string') return st.txt;
  let txt = ''; try { txt = anNotes(typeof preds === 'function' ? preds() : preds, now); } catch { txt = ''; }
  try { save(AN.st, { ...anState(), txt, txtAt: now }); } catch { /* 글만 */ }
  return txt;
}
// 이번 회의 칸: 1 노트 · 0 없음 (끔·쉼 → 0 · 증명 뒤 1 · A/B 는 회의 번호 짝수)
export function anArm(cfg, mno, now = Date.now(), st = anState()) {
  if (anMode(cfg) === 'off' || anRest(now, st)) return 0;
  if (st.ph === 'live') return 1;
  return Number.isInteger(mno) && mno > 0 && mno % 2 === 0 ? 1 : 0;
}
// 지금 A/B 시험 중인가 (켬 · 쉼 아님 · 증명 전) → 기록 줄 ab 1 (증명에 씀)
export const anAB = (cfg, now = Date.now(), st = anState()) => anMode(cfg) !== 'off' && !anRest(now, st) && st.ph !== 'live';
// 기록 (결재마다 · ok 1 = 최종 승인)
export function anMark(row, now = Date.now()) {
  if (!row?.m) return;
  try { const a = anLog(); a.push({ at: now, m: row.m, ...(Number.isInteger(row.mno) && row.mno > 0 ? { mno: row.mno } : {}), arm: row.arm ? 1 : 0, ok: row.ok ? 1 : 0, ...(row.ab ? { ab: 1 } : {}) }); save(AN.log, a.slice(-AN.keep)); } catch { /* 기록만 */ }
}
// 칸별 성적: 회의(mno)마다 승인 xr 합 (승인이 채점 안 됐으면 그 회의 아직 뺌) · 승인 xr 목록
export function anStats(preds = [], log = anLog(), { abOnly = true } = {}) {
  const out = { 1: { meet: [], appr: [] }, 0: { meet: [], appr: [] } }, byM = new Map();
  for (const r of log || []) { if (!Number.isInteger(r?.mno) || (abOnly && !r.ab)) continue; const k = `${r.arm}|${r.mno}`; if (!byM.has(k)) byM.set(k, []); byM.get(k).push(r); }
  for (const [k, rs] of byM) {
    const arm = +k.split('|')[0]; let sum = 0, ok = true;
    for (const r of rs) if (r.ok) { const x = teamXrNear(preds, r.m, r.at); if (!fin(x)) { ok = false; break; } sum += x; out[arm].appr.push({ at: r.at, xr: x }); }
    if (ok) out[arm].meet.push(sum);
  }
  for (const a of [0, 1]) out[a].appr.sort((x, y) => x.at - y.at);
  return out;
}
export function anProofOk(s, P = AN) {
  const A = s[1], B = s[0];
  if (A.meet.length < P.minMeet || B.meet.length < P.minMeet) return false;
  const pa = mean(A.meet), pb = mean(B.meet), t = tDiff(A.meet, B.meet);
  const ma = mean(A.appr.map(x => x.xr)), mb = mean(B.appr.map(x => x.xr));
  return pa > pb && fin(t) && t > P.t && !(fin(ma) && fin(mb) && ma < mb);
}
// 🔁 점검 (회의마다): 증명되면 100% · 되돌리면 3일 쉼 · 끝나면 다시 A/B → { say } 한 번
export function anTick(cfg, preds = () => [], now = Date.now()) {
  if (anMode(cfg) === 'off') return null;
  const st = anState();
  if (anRest(now, st)) return null;
  if (st.ph === 'rest') { save(AN.st, { ...st, ph: 'ab', from: st.until }); return { say: `📝 승우 오답노트 쉼 끝 → 다시 A/B (회의 번호 짝수만 노트)` }; }
  let P = []; try { P = typeof preds === 'function' ? preds() : preds || []; } catch { P = []; }
  const s = anStats(P);
  if (st.ph !== 'live') {
    if (!anProofOk(s)) return null;
    if (!refOk('aceNote', { t: tDiff(s[1].meet, s[0].meet), df: s[1].meet.length + s[0].meet.length - 2, n: s[1].meet.length }, { ko: '📝 승우 오답노트', now })) return null; // 🧮 v228.92 심판 보류 → A/B 그대로 (회의 단위 · 코인·절반 규칙 n/a)
    save(AN.st, { ...st, ph: 'live', at: now });
    return { say: `📝 승우 오답노트 A/B 증명: 노트 칸 회의당 승인 xr ${pc(mean(s[1].meet))} > 없음 칸 ${pc(mean(s[0].meet))} (각 ${s[1].meet.length}·${s[0].meet.length}회의) → 모든 회의에 노트` };
  }
  const all = anStats(P, anLog(), { abOnly: false });
  const A = all[1].appr.filter(x => x.at >= (st.at || 0)).slice(-AN.revN), B = s[0].appr.slice(-AN.revN);
  const sa = A.reduce((x, y) => x + y.xr, 0), sb = B.reduce((x, y) => x + y.xr, 0);
  if (A.length < AN.revN || !(sa < 0) || !(sa < sb)) return null;
  const until = now + AN.offDays * 86400e3;
  save(AN.st, { ...st, ph: 'rest', until, offAt: now, sum: r2(sa) });
  return { until, say: `↩ 📝 승우 오답노트: 노트 승인 최근 ${AN.revN}건 xr 합 ${pc(sa)} < 0 · 없음 칸 ${pc(sb)}보다 나빠 ${AN.offDays}일 쉼 (${md(until)} 뒤 다시 A/B)` };
}
// 📋 장치 현황판 한 줄
export function anLine(cfg, preds = [], now = Date.now()) {
  if (anMode(cfg) === 'off') return '📝 승우 놓친 수익 오답노트: ⚙ 끔';
  const st = anState(), s = anStats(preds);
  const ph = anRest(now, st) ? `↩ 쉬는 중 ~${md(st.until)}` : st.ph === 'live' ? '✅ 증명 → 모든 회의' : `🎲 A/B (짝수 회의만 노트) · 증명까지 회의 ${AN.minMeet}번씩`;
  const k = a => `${s[a].meet.length}회의 · 회의당 승인 xr ${pc(mean(s[a].meet))} · 승인 ${s[a].appr.length}건 평균 ${pc(mean(s[a].appr.map(x => x.xr)))}`;
  const has = !!(st.txt && st.txt.length);
  return `📝 승우 놓친 수익 오답노트: ${ph} · 노트 칸 ${k(1)} · 없음 칸 ${k(0)} · 지금 노트 ${has ? `${st.txt.split('\n').length - 1}줄` : '없음 (놓침·손해 둘 다 있어야)'}`;
}
