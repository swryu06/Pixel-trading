// 🗣 v188 토론 항상 열기 (⚙ openDebate · 기본 켬 · 끄면 예전 그대로)
//  분석 직원 6명은 분석·합의만 → 점수 관문(기준·🛑·🎯·🏆·🌫·🎲·🤝)은 참고만 · 토론(강혁·동헌) → 도현 → 리스크 팀 → 다인 → 승우 순서는 그대로
//  · 🗣 v190 바닥: 점수 > 0 또는 합의 4/6↑ 인 후보만 (없으면 관망)
//  · 후보: 점수판 줄 (ai0 빼고) 을 합의 순위 + 점수 순위 합으로 → 앞 5개만 보고, 그중 최대 3개를 차례로 심사 (통과하면 멈춤)
//  · ♻ 20분 안 같은 코인 · 가격 ±1% 안 · 지난 결론이 매수 통과가 아니면 토론 생략 (AI 0원 · 칸을 안 씀)
//  · 🗣 도현에게 토론자 숫자 적중 한 줄 (각자 8개 이상일 때만 · 10분 기억)
//  · 🚪 옛 점수 관문 그림자: 점수판 줄마다 og(옛 관문이면 토론 갔나 1/0) → 기록 탭 카드에서 결과("규칙대로 팔았으면", 비용 뺌)로 비교
import { preds, trades } from './journal.js';
import { REPLAY, clusterRows, tCrit } from './numbers.js';
import { kstDay, SIDES } from './debatestats.js';
import { nameOf } from './names.js';

export const OPEN = { floorK: 4, top: 3, pool: 5, reuseMin: 20, reusePct: 1, accN: 8, accTtlMin: 10, minN: 8, minDays: 3, sureDays: 5, sureP: 0.025 };
// 엔진이 켠 회의에서만 (ctx.openDebate === true · ⚙ openDebate 끔이면 false)
export const openOn = ctx => ctx?.openDebate === true && ctx?.cfg?.openDebate !== false;
const fin = Number.isFinite;
// 🗣 v190 토론 바닥: 점수 합계 > 0 이거나 분석 직원 6명 중 4명↑ 산다 (합의 cnK · 합의가 없으면 점수만) → 둘 다 아니면 토론 안 함 (기록·og 는 그대로)
export const odFloor = (b, K = OPEN) => !!b && ((fin(b.total) && b.total > 0) || (fin(b.cnK) && b.cnK >= K.floorK));
export const floorNote = b => `토론 안 함: 점수 ≤ 0 · 합의 ${fin(b?.cnK) ? b.cnK : '—'}/6`;

// 📊 순위: 합의 순위(합의 기대 cn 큰 순 · cn 없는 줄은 뒤에서 점수 순) + 점수 순위(total 큰 순) → 합이 작을수록 앞
//  같으면 cn 큰 쪽 → total 큰 쪽 → 코인 이름 순 (늘 같은 순서)
const cnV = b => (fin(b?.cn) ? b.cn : -Infinity), tV = b => (fin(b?.total) ? b.total : -Infinity);
const byName = (a, b) => (a.market < b.market ? -1 : a.market > b.market ? 1 : 0);
export function openRank(board = []) {
  const rows = (board || []).filter(b => b && !b.ai0 && !b.pre);
  const cnO = rows.slice().sort((a, b) => (fin(b.cn) - fin(a.cn)) || cnV(b) - cnV(a) || tV(b) - tV(a) || byName(a, b));
  const scO = rows.slice().sort((a, b) => tV(b) - tV(a) || cnV(b) - cnV(a) || byName(a, b));
  const rk = new Map(rows.map(b => [b.market, cnO.indexOf(b) + scO.indexOf(b) + 2]));
  return rows.slice().sort((a, b) => rk.get(a.market) - rk.get(b.market) || cnV(b) - cnV(a) || tV(b) - tV(a) || byName(a, b)).map(b => Object.assign(b, { ork: rk.get(b.market) }));
}

// ♻ 20분 재사용: memo { [market]: { at, price, verdict, pass } } (엔진이 들고 있음 · 이 탭에서만)
export function reuseOf(memo, market, price, now = Date.now(), K = OPEN) {
  const r = memo?.[market];
  if (!r || r.pass || !(r.price > 0) || !(price > 0) || !(now - r.at >= 0) || now - r.at > K.reuseMin * 60e3) return null;
  return Math.abs(price / r.price - 1) * 100 < K.reusePct ? r : null;
}
export function rememberDebate(memo, market, price, verdict, pass, now = Date.now(), K = OPEN) {
  if (!memo || !market || !(price > 0)) return;
  for (const [m, r] of Object.entries(memo)) if (!(now - r.at <= K.reuseMin * 60e3)) delete memo[m]; // 오래된 것 지움
  memo[market] = { at: now, price, verdict: String(verdict || '관망'), pass: !!pass };
}

// 🗣 토론자 숫자 적중 (도현 예측 기록의 dc · ✅ 수 / 주장 수) · 한 번 훑기
export function debateAcc(list = []) {
  const o = { B: { ok: 0, n: 0 }, R: { ok: 0, n: 0 } };
  for (const p of list || []) {
    if ((p?.src !== 'ZEN' && p?.src !== 'DEB') || !Array.isArray(p.dc)) continue; // 🧑‍⚖️ v191 'DEB' 줄도
    for (const d of p.dc) if (d && o[d.w] && [1, 0, -1].includes(d.ok)) { o[d.w].n++; if (d.ok === 1) o[d.w].ok++; }
  }
  return o;
}
export function accLine(acc, K = OPEN) {
  const part = w => { const s = acc?.[w]; return s && s.n >= K.accN ? `${nameOf(SIDES[w].who)} ${Math.round(s.ok / s.n * 100)}% (${s.n})` : ''; };
  const ps = ['B', 'R'].map(part).filter(Boolean);
  return ps.length ? `🗣 최근 숫자 토론 적중: ${ps.join(' · ')}` : '';
}
// 10분 기억 (예측 기록 2만 줄을 회의마다 훑지 않게)
let accMemo = null;
export function accCached(now = Date.now(), get = preds, K = OPEN) {
  if (accMemo && now - accMemo.at >= 0 && now - accMemo.at < K.accTtlMin * 60e3) return accMemo.line;
  let line = ''; try { line = accLine(debateAcc(get()), K); } catch { line = ''; }
  accMemo = { at: now, line };
  return line;
}
export const accReset = () => { accMemo = null; };

// 📊 도현·승우 참고 한 줄 (점수 관문은 참고만)
export function refLine(b, need, o = {}) {
  if (!b) return '';
  const ev = fin(b.ev) ? ` · 기대 ${b.ev > 0 ? '+' : ''}${b.ev}%` : '';
  const bk = o.brake > 0 ? ` · 🛑 브레이크 +${o.brake}` : '';
  return `📊 참고: 점수 ${b.total} / 기준 ${need}${ev}${bk} (점수 관문은 참고만 · 판단은 근거로)`;
}

// ── 🚪 옛 점수 관문 그림자 비교 (기록 탭 · 읽기만 · AI 0원) ─────────────────────
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const r3 = v => (v == null || !fin(v) ? null : +v.toFixed(3) || 0), r2 = v => (v == null || !fin(v) ? null : +v.toFixed(2) || 0);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// list: 예측 기록 · od(토론 항상 열기 회의) · dj(심사함) · og(옛 관문이면 토론 갔나) · xr(규칙대로 팔았으면 · 비용 뺌)
export function ogStats(list = [], K = OPEN) {
  const rows = [];
  let pend = 0;
  for (const p of list || []) {
    if (p?.src !== 'TEAM' || !p.od || !p.dj || p.ai0 || (p.og !== 0 && p.og !== 1)) continue;
    const t = Date.parse(p.at);
    if (!fin(p.xr) || !fin(t)) { if (p.xr === null && !p.expired) pend++; continue; }
    rows.push({ t, m: p.market, og: p.og, y: p.xr, w: clamp(p.xr, REPLAY.lo, REPLAY.hi), day: kstDay(t) });
  }
  rows.sort((a, b) => a.t - b.t || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0));
  const R = clusterRows(rows, REPLAY.clusterMin);
  const grp = g => { const a = R.filter(r => r.og === g); return { n: a.length, mean: r3(mean(a.map(r => r.w))), win: a.length ? Math.round(a.filter(r => r.y > 0).length / a.length * 100) : null }; };
  const g1 = grp(1), g0 = grp(0);
  const days = new Map();
  for (const r of R) { const d = days.get(r.day) || { a: [], b: [] }; (r.og === 0 ? d.a : d.b).push(r.w); days.set(r.day, d); }
  const ds = [...days.values()].filter(d => d.a.length && d.b.length).map(d => mean(d.a) - mean(d.b));
  let t = null;
  if (ds.length >= K.minDays) { const m = mean(ds), sd = Math.sqrt(ds.reduce((s, x) => s + (x - m) ** 2, 0) / (ds.length - 1)); t = sd > 1e-9 ? r2(clamp(m / (sd / Math.sqrt(ds.length)), -99, 99)) : null; }
  const sure = t != null && ds.length >= K.sureDays && Math.abs(t) >= (tCrit(K.sureP, ds.length - 1) ?? Infinity);
  const enough = g0.n >= K.minN && g1.n >= K.minN && ds.length >= K.minDays;
  const verdict = !enough || !sure ? '아직 자료 부족' : t > 0 ? '새 방식이 낫다' : '옛 관문이 낫다';
  return { g1, g0, t, days: ds.length, sure, verdict, pend, n: R.length };
}
// 실제로 산 것 (토론 항상 열기 회의에서 · 거래 일지 od)
export function ogBuys(list = []) {
  const grp = g => { const a = (list || []).filter(x => x?.od && x.og === g && fin(x.pct)); return { n: a.length, mean: a.length ? r2(mean(a.map(x => x.pct))) : null, win: a.length ? Math.round(a.filter(x => x.pct > 0).length / a.length * 100) : null }; };
  return { g1: grp(1), g0: grp(0) };
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const cls = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
const pc = v => (v == null ? '—' : `${v > 0 ? '+' : ''}${(+v).toFixed(2)}%`);
export function ogCard(list = preds(), tr = trades(), cfg = {}) {
  const s = ogStats(list), b = ogBuys(tr), off = cfg?.openDebate === false;
  const head = `<p><b>${off ? '⚙ 토론 항상 열기 꺼짐 (예전 점수 관문)' : '🗣 토론 항상 열기 켜짐'}</b> · 채점 ${s.n}번${s.pend ? ` · 채점 대기 ${s.pend}번` : ''}<br><small class="muted">토론한 후보를 "옛 점수 관문이었어도 토론 갔나"로 나눠 결과("규칙대로 팔았으면", 비용 뺌)를 비교해요. 같은 코인 60분 안은 첫 번만 · t 는 하루씩 묶어서 (AI 0원)</small></p>`;
  const row = (nm, g) => `<div class="row"><span>${nm}</span><small>${g.n}번 · 평균 <b class="${cls(g.mean)}">${pc(g.mean)}</b>${g.win != null ? ` · 남은 비율 ${g.win}%` : ''}</small></div>`;
  const buy = (nm, g) => `<div class="row"><span>${nm}</span><small>${g.n}번${g.n ? ` · 평균 <b class="${cls(g.mean)}">${pc(g.mean)}</b> · 이긴 비율 ${g.win}%` : ''}</small></div>`;
  return head + row('옛 관문도 토론했을 후보', s.g1) + row('옛 관문이 막았을 후보 (새로 토론)', s.g0)
    + `<div class="row"><span>판단</span><small><b>${esc(s.verdict)}</b>${s.t != null ? ` (t ${s.t} · ${s.days}일${s.sure ? ' · 확실' : ''})` : ''}</small></div>`
    + `<h3>실제로 산 것</h3>` + buy('옛 관문도 통과', b.g1) + buy('옛 관문이면 못 샀을 것', b.g0)
    + `<p class="note">각 쪽 ${OPEN.minN}번 · ${OPEN.minDays}일부터 셈. '새 방식이 낫다'·'옛 관문이 낫다'는 ${OPEN.sureDays}일 넘고 날짜 수에 맞는 기준을 넘을 때만 말해요.</p>`;
}
