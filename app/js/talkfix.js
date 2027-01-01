// 🗣 v228.253 토론팀 고침 지킴이 (⚙ talkFix · 계산은 meetcode.js · AI 0원)
//  동헌: 매도벽을 위험 개수에서 뺌 (벽 기각은 서진·승우, 목표 낮추기는 다인이 그대로) · 강혁: 매수 힘 3개가 모두 맞고 후보 3개가 다 있으면 2번째(중간) 목표
//  v228.254: 1분봉 윗꼬리는 70% 이상만 · 윗꼬리 하나뿐이면 75% 크기 · 강혁 목표 최소폭 = 0.8% 와 왕복 비용 3배 중 큰 쪽 → 규칙이 바뀌어 비교도 처음부터 다시 (ver)
//  예전 규칙과 크기나 목표가 달라진 승인만 적음 → 1시간 동안 값을 따라가 예전 목표·크기와 새 목표·크기의 손익을 같이 잼
//  20건부터 새 쪽이 나쁘면 경고 + 되돌리기 검토 표시 (10건마다 다시 · 자동으로 안 되돌림) · 본전·익절 따라가기 같은 다른 파는 규칙은 안 넣은 어림값
import { load, save, roWatch } from './store.js';
import { MEET_CONFIG, talkOn } from './meetcode.js';
import { tgRisk } from './notify.js';
export const TF = Object.freeze({ key: 'talkFixSt', ver: 2, n: 20, again: 10, keep: 200, endMin: 60, dropMin: 90, everyMs: 20e3 });
const fin = v => typeof v === 'number' && Number.isFinite(v), arr = v => (Array.isArray(v) ? v : []), r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, sg = v => `${v > 0 ? '+' : ''}${v}`;
export const tfBook = () => { let v; try { v = load(TF.key, null); } catch { v = null; } return { at: +v?.at || 0, step: +v?.step || 0, ver: +v?.ver || 0, rows: arr(v?.rows) }; };
// 평소 크기에 견준 배수 (6,000원만 살 때는 그 비율)
const sizeOf = (V, krw) => (!V || V.verdict === 'REJECT' ? 0 : V.minOnly ? Math.min(1, MEET_CONFIG.risk.minKRW / Math.max(MEET_CONFIG.risk.minKRW, +krw || 30000)) : V.k);
// 결재 때: 예전 규칙과 달라졌나 → 줄 | null
export function tfRow(J, V) {
  if (!J?.tk || !J.old || !V?.v0) return null; const o = J.old.plan, p = J.plan, x0 = r3(sizeOf(V.v0, J.R0?.orderKRW)), x1 = r3(sizeOf(V, J.R0?.orderKRW));
  if (!(J.px > 0) || !(p?.stop > 0) || (x0 === x1 && o.target === p.target)) return null;
  return { m: J.m, px: J.px, st: p.stop, t0: o.target, t1: p.target, x0, x1 };
}
export function tfAdd(r, now = Date.now()) { if (!r || roWatch()) return; const b = tfBook(); save(TF.key, { ...b, rows: [...b.rows, { t: now, ...r }].slice(-TF.keep) }); }
// 값 한 번 (순수): 손절 · 예전 목표 · 새 목표 · 60분 중 먼저 닿은 것으로 끝
export function tfStep(rows, px, now, cost = 0.18) {
  let ch = false; const out = rows.map(r => {
    if (r.x || (r.y0 !== undefined && r.y1 !== undefined)) return r; const p = +px?.[r.m] || 0, late = now - r.t;
    if (late > TF.dropMin * 60e3) { ch = true; return { ...r, x: 1 }; } if (!(p > 0)) return r;
    const end = (y, tg) => (y !== undefined ? y : p <= r.st ? r2((p / r.px - 1) * 100 - cost) : p >= tg ? r2((tg / r.px - 1) * 100 - cost) : late >= TF.endMin * 60e3 ? r2((p / r.px - 1) * 100 - cost) : undefined), y0 = end(r.y0, r.t0), y1 = end(r.y1, r.t1);
    if (y0 === r.y0 && y1 === r.y1) return r; ch = true; return { ...r, ...(y0 === undefined ? {} : { y0 }), ...(y1 === undefined ? {} : { y1 }) };
  }); return ch ? out : rows;
}
// 평소 크기 1만원당 원: 예전 규칙 vs 새 규칙
export function tfSum(b) {
  const R = arr(b?.rows).filter(r => !r.x && r.t >= b.at && fin(r.y0) && fin(r.y1)), m = f => (R.length ? r2(R.reduce((s, r) => s + f(r), 0) / R.length * 100) : null), old = m(r => r.x0 * r.y0), now = m(r => r.x1 * r.y1);
  return { n: R.length, old, now, size: R.filter(r => r.x0 !== r.x1).length, tgt: R.filter(r => r.t0 !== r.t1).length, wait: arr(b?.rows).filter(r => !r.x && !(fin(r.y0) && fin(r.y1))).length, review: R.length >= TF.n && now < old };
}
export function tfTick(eng, now = Date.now(), { tg = tgRisk } = {}) {
  if (roWatch() || eng?.roOn) return; let b = tfBook(); const on = talkOn(eng?.cfg);
  if (on !== !!b.at || (on && b.ver !== TF.ver)) { b = { ...b, at: on ? now : 0, step: 0, ver: TF.ver }; save(TF.key, b); }
  const q = arr(eng?.polls).at(-1), c = eng?.cfg || {}, rows = tfStep(b.rows, q && now - q.at <= 90e3 ? q.px : null, now, 2 * ((+c.feePct || 0) + (+c.slippagePct || 0))); if (rows !== b.rows) { b = { ...b, rows }; save(TF.key, b); }
  if (!on) return; const s = tfSum(b), st = s.n >= TF.n ? Math.floor((s.n - TF.n) / TF.again) + 1 : 0; if (st <= b.step) return;
  save(TF.key, { ...b, step: st }); if (!s.review) return;
  const t = `🗣 토론팀 새 규칙 되돌리기 검토: 달라진 ${s.n}건이 1만원당 ${sg(s.now)}원, 예전 규칙이면 ${sg(s.old)}원 (1시간 어림값). 되돌리려면 ⚙ 설정 → 🗣 토론팀 새 규칙 → 끔`;
  try { eng.ui?.say?.('GUARD', t); } catch { /* 말만 */ } try { tg(t, `talkfix|${b.at}|${st}`, c); } catch { /* 알림만 */ }
}
export function tfInstall(Engine) {
  const P = Engine?.prototype; if (!P || P.__tfIn || typeof P.tick !== 'function') return; P.__tfIn = 1; let at = 0; const o = P.tick;
  P.tick = Object.assign(function (...a) { try { const n = Date.now(); if (n - at >= TF.everyMs) { at = n; tfTick(this, n); } } catch { /* 기록만 */ } return o.apply(this, a); }, o);
}
export function tfHtml(b, { on, art = '', badge = '' } = {}) {
  const s = tfSum(b), c = v => (v > 0 ? 'zup' : v < 0 ? 'zdn' : ''), w = v => (v == null ? '—' : `${sg(v)}원`);
  return `<div class="zc"><div class="zh">${art}<h3>🗣 토론팀 새 규칙</h3>${badge}</div>${on ? '' : '<p class="note">지금 꺼져 있어요. 예전 규칙으로 계산해요.</p>'}${s.review ? '<p class="note zmsg">⚠ 되돌리기 검토: 예전 규칙보다 나빠요.</p>' : ''}${s.n ? `<table class="zt"><tr><th>달라진 ${s.n}건</th><th>1만원당</th></tr><tr><td>예전 규칙이면</td><td class="${c(s.old)}">${w(s.old)}</td></tr><tr><td>새 규칙</td><td class="${c(s.now)}">${w(s.now)}</td></tr></table><p class="note">크기가 달라진 것 ${s.size}건 · 목표가 달라진 것 ${s.tgt}건</p>` : '<p class="empty">모으는 중이에요. 새 규칙 때문에 크기나 목표가 달라진 승인만 쌓여요.</p>'}<p class="note">첫 점검까지 ${Math.min(s.n, TF.n)}/${TF.n}건 · 결과 기다리는 것 ${s.wait}건. 예전보다 나쁘면 텔레그램으로 알려요. 1시간 동안 값을 따라가 잰 어림값이에요. 되돌리기: ⚙ 설정 → 🗣 토론팀 새 규칙.</p></div>`;
}
