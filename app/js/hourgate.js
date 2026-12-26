// 🕒 v173 시간대 성적 → 나쁜 시간 새 매수 쉼 (민호 CONS · 코드 · AI 0원 · 증명된 때만)
//  자료: 점수판(TEAM) 줄 중 실제 기준을 넘은 후보(total ≥ need · 회의가 살 후보)의 "규칙대로 팔았으면"(xr · 비용 뺌)
//   + 실제 거래(일지 · 산 시각 · 수수료 포함 %) · 같은 코인 60분 안은 첫 번만 (회의 줄과 그 회의로 산 거래는 한 번) · −2~+2.5로 자름
//  한국 시각 3시간 칸 8개 (00~03 · 03~06 · … · 21~24시). 한국 날짜가 닫히면 그날을 한 번 요약 ('hourDaily' · 날짜 다시 안 읽음)
//  나쁜 칸 증명 (v169 점수판과 같은 방식): 그 칸 날짜 8일↑ · 묶음 20개↑ · 그 칸 날짜 평균 < 0 ·
//   같은 날 나머지 칸 평균보다 나쁨(날짜 짝 차이 평균 < 0 · 날짜 t ≤ −기준) · 기준 = max(2, 한쪽 p 0.003 ÷ 칸 8개) · 새 날짜로 2번 연속
//  ⚙ hourGate 자동: 증명된 칸 시간엔 새 매수만 쉼 (모든 매수 길이 engine.block(코인)을 거침 → 회의·빠른 돌파·대기 작전 모두 안 삼).
//   회의는 그대로 열려 점수판 줄이 계속 쌓임 (= 기록만 회의 · 그 칸을 다시 검사) · 보유 감시·손절·매도·보유 코인 알림은 그대로
//   대표님 근무 시간(schedule.js · 매매 시간 제한 없음)과 따로 · 그 위에 더하는 쉼 (근무 시간을 늘리거나 바꾸지 않음)
//  다시 열기: 증명이 한 번이라도 풀림 · 또는 쉰 뒤 새 날짜 3일↑ 그 칸 평균 ≥ 0 이 2번 연속 / 그림자: 계산·기록만 / 끔: 기록도 안 함
import { load, save, storeIssue, isEvidenceTeam, keyVer } from './store.js';
import { preds, trades as jTrades } from './journal.js';
import { tCrit, clusterRows } from './numbers.js';
import { dayT, kstDay, dayAdd, BAR, sgn } from './scorebar.js';

const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const rnd = (v, d) => (+(+v).toFixed(d)) || 0;
const r2 = v => (v == null || !fin(v) ? null : rnd(v, 2)), r3 = v => (v == null || !fin(v) ? null : rnd(v, 3));
const dayEnd = d => Date.parse(d + 'T00:00:00Z') - 9 * 3600e3 + 86400e3;

export const HOUR = { n: 8, w: 3, lo: BAR.lo, hi: BAR.hi, clusterMin: 60, minDays: 8, minN: 20, looks: 2, closeDays: 3, p: BAR.p, tMin: BAR.tMin, waitH: BAR.waitH, keep: 180, everyMin: 10, hist: 30 };
export const HOUR_MODES = ['auto', 'shadow', 'off'];
export const hourMode = cfg => (HOUR_MODES.includes(cfg?.hourGate) ? cfg.hourGate : 'auto');
export const DAILY_KEY = 'hourDaily', STATE_KEY = 'hourBar';
export const blockOf = ms => Math.floor(new Date(ms + 9 * 3600e3).getUTCHours() / HOUR.w); // 한국 시각 3시간 칸 0~7
export const blockLab = b => `${b * HOUR.w}~${(b + 1) * HOUR.w}시`; // '0~3시' (칩·알림·카드 같은 모양)
export const hourCrit = B => Math.max(HOUR.tMin, (B >= 2 ? tCrit(HOUR.p / HOUR.n, B - 1) : null) ?? 99);

// 줄 모으기 (순수): 점수판 기준 넘은 후보 + 실제 거래 → [{ t, m, w }] 시각 순 · AI 직원이 안 본 줄(ai0 · 회의가 못 사는 줄)은 뺌
const passRow = p => isEvidenceTeam(p) && fin(p.total) && fin(p.need) && p.total >= p.need;
export function hourRows(list = [], tl = []) {
  const out = [];
  for (const p of list || []) { if (!passRow(p) || !fin(p.xr) || p.expired) continue; const t = Date.parse(p.at); if (fin(t)) out.push({ t, m: p.market, w: clamp(p.xr, HOUR.lo, HOUR.hi) }); }
  for (const x of tl || []) { if (!x || x.gone || !fin(x.pct) || x.mode === 'hand' || x.via === 'recon' || x.recon) continue; const t = Date.parse(x.opened || x.at); if (fin(t) && typeof x.market === 'string') out.push({ t, m: x.market, w: clamp(x.pct, HOUR.lo, HOUR.hi) }); }
  return out.sort((a, b) => a.t - b.t || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0));
}
// 하루 요약 (순수): 그날 줄 → { b: { 칸: [n, Σ, Σ²] } }
export function summarizeHourDay(rows = []) {
  const b = {};
  for (const x of clusterRows(rows, HOUR.clusterMin)) { const k = blockOf(x.t), c = b[k] || (b[k] = [0, 0, 0]); c[0]++; c[1] = rnd(c[1] + x.w, 4); c[2] = rnd(c[2] + x.w * x.w, 4); }
  return Object.keys(b).length ? { b } : {};
}
const goodRec = x => x && typeof x.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.d) && x.r && typeof x.r === 'object';
export const hourDaily = () => { try { const a = load(DAILY_KEY, []); return Array.isArray(a) ? a.filter(goodRec) : []; } catch { return []; } };
export const hourState = () => { try { const s = load(STATE_KEY, null); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
const pending = (list, d) => (list || []).some(p => passRow(p) && p.xr === null && !p.expired && kstDay(Date.parse(p.at)) === d);
// 닫힌 날 채우기 (순수 · 날짜 다시 안 읽음): 처음 켤 땐 가장 오래된 날 건너뜀 (보관 정리로 잘렸을 수 있음)
export function rollHour(list, tl, days = [], last = null, now = Date.now(), held = []) { // held: 아직 보유 중인 포지션의 산 시각 (그날 산 게 남아 있으면 기다림)
  const today = kstDay(now), by = new Map();
  for (const x of hourRows(list, tl)) { const d = kstDay(x.t); if (!by.has(d)) by.set(d, []); by.get(d).push(x); }
  const ks = [...by.keys()].sort(), out = (days || []).filter(goodRec).sort((a, b) => (a.d < b.d ? -1 : 1)).filter((x, i, a) => !i || a[i - 1].d !== x.d);
  let L = typeof last === 'string' ? last : null, stop = null;
  if (!L) {
    if (!ks.length) return { days: out, last: null, added: [], stop: null };
    L = ks[0] < today ? ks[0] : dayAdd(today, -1);
    if (out.length && out.at(-1).d > L) L = out.at(-1).d;
  }
  const added = [];
  for (const d of ks) {
    if (d <= L || d >= today) continue;
    const end = dayEnd(d);
    if (now < end || ((pending(list, d) || (held || []).some(t => fin(t) && kstDay(t) === d)) && now < end + HOUR.waitH * 3600e3)) { stop = d; break; }
    const r = summarizeHourDay(by.get(d));
    if (Object.keys(r).length) { out.push({ d, r }); added.push(d); }
    L = d;
  }
  if (!stop) { const y = dayAdd(today, -1); if (y > L) L = y; }
  return { days: out.slice(-HOUR.keep), last: L, added, stop };
}
export function hourAll(list = preds(), tl = jTrades(), days = hourDaily(), last = hourState().last) {
  const L = typeof last === 'string' ? last : null, by = new Map();
  for (const x of hourRows(list, tl)) { const d = kstDay(x.t); if (L ? d <= L : days.some(y => y.d >= d)) continue; if (!by.has(d)) by.set(d, []); by.get(d).push(x); }
  return [...days.filter(x => !L || x.d <= L), ...[...by.keys()].sort().map(d => ({ d, r: summarizeHourDay(by.get(d)), roll: true }))];
}
// 칸 하나 검사 (순수): 그 칸 날짜 평균 · 같은 날 나머지 칸과 짝 차이 · from 이 날 뒤만
export function hourTest(recs, b, from = null) {
  const ds = [], df = []; let n = 0;
  for (const x of recs || []) {
    if (from && x.d <= from) continue;
    const cs = x.r?.b; if (!cs) continue;
    const c = cs[b]; if (!(Array.isArray(c) && c[0] > 0 && fin(c[1]))) continue;
    const mb = c[1] / c[0]; ds.push(mb); n += c[0];
    let on = 0, os = 0; for (const [k, v] of Object.entries(cs)) if (+k !== b && Array.isArray(v) && v[0] > 0 && fin(v[1])) { on += v[0]; os += v[1]; }
    if (on > 0) df.push(mb - os / on);
  }
  const A = dayT(ds), P = dayT(df), crit = r2(hourCrit(P.B)), enough = A.B >= HOUR.minDays && n >= HOUR.minN && P.B >= HOUR.minDays;
  return { n, B: A.B, mean: r3(A.m), t: r2(A.t), pB: P.B, pm: r3(P.m), pt: r2(P.t), crit, enough, bad: enough && A.m < 0 && P.m < 0 && P.t != null && P.t <= -crit };
}
// 하루 한 번 (순수): 칸 하나 → { s, change } · 이 칸 새 날짜가 없으면 확인으로 안 셈
export function hourStep(s0, recs, b, now = Date.now()) {
  const s = { off: false, up: 0, dn: 0, seen: null, ...(s0 && typeof s0 === 'object' ? s0 : {}) }, ld = recs?.length ? recs.at(-1).d : null;
  const fresh = (recs || []).some(x => (!s.seen || x.d > s.seen) && x.r?.b?.[b]);
  if (!ld || !fresh) return { s, change: null };
  s.seen = ld;
  const T = hourTest(recs, b);
  s.look = { day: kstDay(now), B: T.B, n: T.n, m: T.mean, pB: T.pB, pm: T.pm, pt: T.pt, crit: T.crit, bad: T.bad };
  let change = null;
  if (!s.off) {
    s.up = T.bad ? Math.min(HOUR.looks, (s.up || 0) + 1) : 0;
    if (s.up >= HOUR.looks) change = { b, kind: 'hoff', B: T.B, n: T.n, m: T.mean, pm: T.pm, pt: T.pt, crit: T.crit };
  } else {
    const A = hourTest(recs, b, typeof s.from === 'string' ? s.from : null);
    s.look.aB = A.B; s.look.aM = A.mean;
    s.dn = A.B >= HOUR.closeDays && A.mean >= 0 ? Math.min(HOUR.looks, (s.dn || 0) + 1) : 0;
    if (!T.bad) change = { b, kind: 'hon', why: 'proof', B: T.B, n: T.n, m: T.mean, pm: T.pm, pt: T.pt, crit: T.crit };
    else if (s.dn >= HOUR.looks) change = { b, kind: 'hon', why: 'after', B: A.B, n: A.n, m: A.mean };
  }
  if (change) Object.assign(s, { off: change.kind === 'hoff', up: 0, dn: 0, from: ld, at: now });
  return { s, change };
}
// 엔진 틱 (10분마다 · 하루 한 번 확인) → { added, changes } | null
export function hourTick(cfg, now = Date.now(), { list = null, tl = null, held = [] } = {}) {
  const mode = hourMode(cfg), st = hourState(), today = kstDay(now);
  if (mode === 'off') { if (st.bl) { delete st.bl; save(STATE_KEY, st); } return null; } // ⚙ 끔 → 증명 기록 지움 (다시 켜면 새로 2번)
  if (!list && (storeIssue.bad?.preds || storeIssue.bigHold)) return null; // 🛡 점수판 기록이 깨진 동안은 날짜를 닫지 않음
  if (st.chk === today && st.v === 1) return null;
  const R = rollHour(list || preds(), tl || jTrades(), hourDaily(), st.last, now, held);
  if (R.added.length) save(DAILY_KEY, R.days);
  st.v = 1; st.last = R.last;
  if (!R.last || R.last < dayAdd(today, -1)) { save(STATE_KEY, st); return { added: R.added, changes: [], wait: true }; }
  st.bl = st.bl && typeof st.bl === 'object' ? st.bl : {};
  const changes = [];
  for (let b = 0; b < HOUR.n; b++) {
    const { s, change } = hourStep(st.bl[b], R.days, b, now);
    st.bl[b] = s;
    if (change) { changes.push({ ...change, mode }); st.hist = [{ at: now, day: today, ...change, mode }, ...(st.hist || [])].slice(0, HOUR.hist); }
  }
  st.chk = today;
  save(STATE_KEY, st);
  return { added: R.added, changes, wait: false };
}
// 지금 새 매수를 쉬나: ⚙ 자동 · 지금 시각 칸이 증명돼 쉬는 중 → { b, lab, why } | null
export function hourPause(cfg, now = Date.now(), st = hourState()) {
  if (hourMode(cfg) !== 'auto') return null;
  const b = blockOf(now), s = st.bl?.[b];
  return s?.off === true ? { b, lab: blockLab(b), why: hourMsg(b), chip: hourChip(b) } : null;
}
// ⚡ v178 1초 화면: 시간대 기록(hourBar)을 매초 폰에서 다시 읽지 않음 (분 · ⚙ · 그 기록을 저장한 횟수가 같으면 지난 값 · 칸은 분 단위로 바뀜)
let hpMemo = { k: null, v: null };
export function hourPauseNow(cfg, now = Date.now()) {
  const k = `${Math.floor(now / 60e3)}|${hourMode(cfg)}|${keyVer(STATE_KEY)}`;
  if (hpMemo.k !== k) hpMemo = { k, v: hourPause(cfg, now) };
  return hpMemo.v;
}
export const hourMsg = b => `🕒 이 시간대 새 매수 쉼 (${blockLab(b)} · 증명)`;
export const hourChip = b => `🕒 ${blockLab(b)} 쉼`; // 위 칩은 짧게 (긴 문장은 아래 줄·카드)
export function hourText(c) {
  const sh = c.mode && c.mode !== 'auto', lab = blockLab(c.b);
  if (c.kind === 'hoff') return `🕒 ${lab} 새 매수 ${sh ? '쉼 증명됨 (그림자: 그대로 삼)' : '쉼'}: 이 시간 후보가 ${c.B}일간 ${sgn(c.m)}% · 같은 날 다른 시간보다 ${sgn(c.pm)}% (t ${sgn(c.pt)} ≤ −${c.crit} · ${HOUR.looks}번 연속) · 보유 감시·손절·매도는 그대로`;
  return `🕒 ${lab} 새 매수 ${sh ? '쉼 증명 풀림 (그림자)' : '다시 함'}: ${c.why === 'after' ? `쉰 뒤 ${c.B}일 ${sgn(c.m)}% (나쁘지 않음 · ${HOUR.looks}번 연속)` : `증명 풀림 (${c.B}일 ${sgn(c.m)}% · 다른 시간보다 ${sgn(c.pm)}%)`}`;
}

// ── 화면 ─────────────────────────────────────────────────────────────────
const pc = v => (v == null || !fin(+v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(rnd(v, 2))}%`);
export function hourKit(cfg = {}, now = Date.now()) {
  const mode = hourMode(cfg);
  if (mode === 'off') return ['⚙ 끔', '기록 안 함'];
  const st = hourState(), offs = Object.entries(st.bl || {}).filter(([, s]) => s?.off === true).map(([b]) => blockLab(+b));
  const recs = hourAll(), N = recs.length;
  return [offs.length ? `${mode === 'auto' ? '✓ 쉼' : '증명됨 (그림자)'}: ${offs.join('·')}` : '기록만 (증명 전)', N ? `날짜 ${N}일 · 지금 ${blockLab(blockOf(now))}` : '아직 기록 없음'];
}
export function hourCard(cfg = {}, now = Date.now()) {
  const mode = hourMode(cfg);
  if (mode === 'off') return '<p class="empty">⚙ 끔: 기록도 안 해요.</p>';
  const st = hourState(), recs = hourAll(), cur = blockOf(now);
  const cells = Array.from({ length: HOUR.n }, (_, b) => {
    const T = hourTest(recs, b), off = st.bl?.[b]?.off === true, s = off ? (mode === 'auto' ? '🕒 쉼' : '쉼 (그림자)') : T.bad ? `나쁨 ${st.bl?.[b]?.up || 0}/${HOUR.looks}` : T.enough ? '보통' : '기록 중';
    const cls = T.mean > 0 ? 'up' : T.mean < 0 ? 'dn' : '';
    return `<div${b === cur ? ' class="on"' : ''}><span>${blockLab(b)}${b === cur ? ' ◀' : ''}</span><b class="${cls}">${pc(T.mean)}</b><span>${T.n}묶음 · ${T.B}일 · ${s}</span></div>`;
  }).join('');
  const h = (st.hist || [])[0], p = hourPause(cfg, now, st);
  return `<p><b>상태</b> ${p ? esc(p.why) : '지금 시간대는 그대로 삽니다'}${mode === 'shadow' ? ' · 그림자 (계산·기록만)' : ''}</p><div class="grid4 hourstrip">${cells}</div>`
    + (h ? `<p class="note">마지막 변경 ${esc(h.day)}: ${esc(hourText(h))}</p>` : '')
    + `<p class="note">회의가 살 후보(기준 넘음)의 "규칙대로 팔았으면"(비용 뺌) + 실제 거래를 한국 시각 3시간 칸으로 봐요 (같은 코인 60분 안은 한 번). 쉼 증명 = ${HOUR.minDays}일↑ · ${HOUR.minN}묶음↑ · 평균 − · 같은 날 다른 시간보다 확실히 나쁨 · ${HOUR.looks}번 연속. 쉬는 동안도 회의는 열려 기록이 쌓이고, 보유 감시·손절·매도는 그대로예요. 근무 시간 설정과는 따로예요 (AI 0원).</p>`;
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ── 엔진 메서드 ──────────────────────────────────────────────────────────
export const methods = {
  hourPaused(now = Date.now(), raw = false) { try { const w = hourPause(this.cfg, now)?.why || ''; return w && !raw && this.softLet?.('hour', now) ? '' : w; } catch { return ''; } }, // 🟠 v228.43 raw: 쉼 그대로 (🌵 가뭄 셈) · 아니면 ⚙ softGate 자동이면 안 막음 (주문 때 ×0.5)
  hourTick(now = Date.now()) {
    if (this.hrLm !== hourMode(this.cfg)) this.hourModeSay();
    if (now - (this.hourPolled || 0) < HOUR.everyMin * 60e3) return null;
    this.hourPolled = now;
    let r = null;
    try { r = hourTick(this.cfg, now, { held: (this.st?.positions || []).filter(p => p.mode !== 'hand').map(p => p.openedAt) }); } catch { return null; }
    for (const c of r?.changes || []) { const t = hourText(c); if (c.mode === 'auto') this.ui.say('CONS', t); else this.log(t, 'CONS'); }
    return r;
  },
  // ⚙ 그림자에서 쉼이 증명된 채로 자동으로 바꾸면 그때부터 실제로 쉼 → 민호가 한 줄
  hourModeSay() {
    const mode = hourMode(this.cfg); this.hrLm = mode;
    try {
      const s = hourState(), offs = Object.entries(s.bl || {}).filter(([, x]) => x?.off === true).map(([b]) => blockLab(+b));
      if (mode === 'auto' && offs.length && s.lm && s.lm !== 'auto') this.ui.say('CONS', `🕒 증명된 쉬는 시간대(${offs.join('·')})를 지금부터 실제로 쉽니다 (⚙ 자동 · 보유 감시·손절·매도는 그대로).`);
      if (s.lm !== mode && mode !== 'off') save(STATE_KEY, { ...s, lm: mode });
    } catch { /* 알림만 */ }
  },
};
