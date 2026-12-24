// 🗣 숫자 토론 성적 (AI 0원 · 읽기만 · 매매는 안 바꿈)
//  도현 예측 기록의 dc(강혁·동헌 숫자 주장 + 코드 검산 ✅1 ❌0 ⚪-1)를 같은 회의(at · 코인)의 점수판 기록 xr("규칙대로 팔았으면", 비용 뺌)과 짝지음
//  · 사람마다: 숫자 토론 판정 수 · ✅/❌/⚪ 개수
//  · ✅ 주장이 결과를 맞혔나: ✅ 주장을 낸 회의 vs 안 낸 회의 평균 (강혁은 + 쪽, 동헌은 − 쪽이면 맞음)
//  · 숫자마다 (같은 숫자 ✅ 주장 8번 이상): 그 숫자로 ✅ 주장한 회의 vs 나머지
//  같은 코인 60분 안 재회의는 첫 번만 · 평균은 −2~+2.5%로 잘라서 · t 는 하루(한국 시간) 단위로 묶어서 (하루 안 회의끼리는 닮아서)
//  '확실' = 날짜 sureDays 이상 + |t| ≥ 날짜 수에 맞는 기준 (양쪽 5% · 자유도 날짜−1: 3일이면 4.3 · 10일이면 2.26) — 날짜가 적을 때 t 2 는 우연이 많음
import { preds } from './journal.js';
import { CAT, REPLAY, clusterRows, tCrit } from './numbers.js';
import { nameOf } from './names.js';

export const DSTAT = { clusterMin: REPLAY.clusterMin, minN: 8, lo: REPLAY.lo, hi: REPLAY.hi, minDays: 3, sureDays: 5, sureP: 0.025 };
// 확실한가: 날짜 sureDays 이상 · |t| ≥ 양쪽 5% 기준(자유도 날짜−1)
export const sureOf = c => !!c && c.t != null && c.days >= DSTAT.sureDays && Math.abs(c.t) >= (tCrit(DSTAT.sureP, c.days - 1) ?? Infinity);
export const SIDES = { B: { who: 'BULL', sign: 1, ko: '사자' }, R: { who: 'BEAR', sign: -1, ko: '사지 말자' } };
const fin = Number.isFinite;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const r3 = v => (v == null || !fin(v) ? null : +v.toFixed(3) || 0), r2 = v => (v == null || !fin(v) ? null : +v.toFixed(2) || 0);
export const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
export const okDc = d => d && (d.w === 'B' || d.w === 'R') && typeof d.k === 'string' && [1, 0, -1].includes(d.ok);
// ✅ 주장에 쓴 숫자 키 (두 숫자 함께면 둘 다 · a 는 키 글자 · 예전 기록은 { k, op, t })
export const keysOf = d => { const a = typeof d.a === 'string' ? d.a : typeof d.a?.k === 'string' ? d.a.k : null; return [d.k, ...(a ? [a] : [])]; };

// 안(with) · 밖(out) 비교: 평균 · 차이 · 하루 묶음 t (두 쪽이 다 있는 날의 하루 차이들로) · 맞음(사람 방향과 같은 부호)
export function compare(rows, isIn, sign, K = DSTAT) {
  const A = rows.filter(isIn), B = rows.filter(r => !isIn(r));
  const mA = mean(A.map(r => r.w)), mB = mean(B.map(r => r.w));
  const days = new Map();
  for (const r of rows) { const g = days.get(r.day) || { a: [], b: [] }; (isIn(r) ? g.a : g.b).push(r.w); days.set(r.day, g); }
  const ds = [...days.values()].filter(g => g.a.length && g.b.length).map(g => mean(g.a) - mean(g.b));
  let t = null;
  if (ds.length >= K.minDays) { const m = mean(ds), sd = Math.sqrt(ds.reduce((s, x) => s + (x - m) ** 2, 0) / (ds.length - 1)); t = sd > 1e-9 ? r2(clamp(m / (sd / Math.sqrt(ds.length)), -99, 99)) : null; } // 하루 차이가 다 같으면(흩어짐 0) t 없음
  const contrast = A.length && B.length ? r3(mA - mB) : null;
  return { n: A.length, mean: r3(mA), nOut: B.length, meanOut: r3(mB), contrast, t, days: ds.length, right: contrast == null || contrast === 0 ? null : Math.sign(contrast) === sign };
}

// list: 예측 기록 (journal preds) · 순수 함수
//  → { all: 숫자 토론 판정 수, n: 채점된 판정 수(묶은 뒤), pend, by: { B, R: { who, all, claims, ok, wrong, none, okPct, any, metrics: [...] } } }
export function debateStats(list = [], opts = {}) {
  const K = { ...DSTAT, ...opts }, team = new Map(), zen = [];
  for (const p of list || []) {
    if (p?.src === 'TEAM') team.set(`${p.at}|${p.market}`, p);
    else if ((p?.src === 'ZEN' || p?.src === 'DEB') && Array.isArray(p.dc)) zen.push(p); // 🧑‍⚖️ v191 도현 빼기 뒤엔 'DEB' 줄 (같은 dc)
  }
  const rows = [];
  let pend = 0; // 채점 대기: 점수판 기록이 아직 xr 없음 (기한 지난 것·계획 없는 후보는 안 셈)
  for (const p of zen) {
    const tm = team.get(`${p.at}|${p.market}`), y = tm && !tm.expired ? tm.xr : null, t = Date.parse(p.at);
    if (!fin(y) || !fin(t)) { if (tm && !tm.expired && tm.xr === null) pend++; continue; }
    rows.push({ t, m: p.market, y, w: clamp(y, K.lo, K.hi), day: kstDay(t), dc: p.dc.filter(okDc) });
  }
  rows.sort((a, b) => a.t - b.t || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0));
  const R = clusterRows(rows, K.clusterMin), by = {};
  for (const [w, sd] of Object.entries(SIDES)) {
    const mine = zen.flatMap(p => p.dc.filter(d => okDc(d) && d.w === w));
    const ok = mine.filter(d => d.ok === 1).length, wrong = mine.filter(d => d.ok === 0).length, none = mine.filter(d => d.ok === -1).length;
    const okKeys = r => new Set(r.dc.filter(d => d.w === w && d.ok === 1).flatMap(keysOf));
    const metrics = [];
    const ks = new Set(R.flatMap(r => [...okKeys(r)]));
    for (const k of ks) {
      if (!CAT[k]) continue;
      const c = compare(R, r => okKeys(r).has(k), sd.sign, K);
      if (c.n >= K.minN && c.nOut > 0) metrics.push({ k, ko: CAT[k].ko, ...c });
    }
    metrics.sort((a, b) => b.n - a.n || (a.k < b.k ? -1 : 1));
    by[w] = { who: sd.who, all: zen.length, claims: mine.length, ok, wrong, none, okPct: mine.length ? Math.round(ok / mine.length * 100) : null, any: compare(R, r => okKeys(r).size > 0, sd.sign, K), metrics };
  }
  return { all: zen.length, n: R.length, pend, by };
}
// 📸 한 장 요약 · 📋 직무표 한 줄: 판정 수 · 주장 수 · ✅ 비율 (두 사람 합)
export function debateSummary(list = preds()) {
  const s = debateStats(list), b = s.by.B, r = s.by.R, claims = b.claims + r.claims, ok = b.ok + r.ok;
  return { all: s.all, n: s.n, claims, ok, okPct: claims ? Math.round(ok / claims * 100) : null };
}

// ── 🗣 숫자 토론 성적 카드 (기록 탭) ──────────────────────────────────────────
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const cls = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
const pc = v => (v == null ? '—' : `${v > 0 ? '+' : ''}${(+v).toFixed(2)}%`);
const verdictOf = c => (c.right == null ? '판단 전' : c.right ? '맞음' : '틀림') + (c.t != null ? ` (t ${c.t} · ${c.days}일${sureOf(c) ? ' · 확실' : ''})` : '');
export function debateCard(list = preds(), cfg = {}) {
  const s = debateStats(list), off = cfg?.debateNumeric === false;
  const head = `<p><b>숫자 토론 ${s.all}번</b> · 채점 ${s.n}번${s.pend > 0 ? ` · 채점 대기 ${s.pend}번` : ''}${off ? ' · ⚙ 지금 꺼짐 (예전 토론)' : ''}<br><small class="muted">강혁(사자)·동헌(사지 말자)이 서로 안 보고 숫자표·직원 분석만 보고 낸 숫자 근거를 코드가 검산해요 (✅ 맞음 · ❌ 틀림 · ⚪ 자료 없음). 채점은 "규칙대로 팔았으면"(비용 뺌) · 같은 코인 60분 안 재회의는 첫 번만 · 평균은 −2~+2.5%로 잘라서 (AI 0원)</small></p>`;
  if (!s.all) return head + '<p class="empty">아직 숫자 토론 기록이 없어요. 토론까지 간 회의가 생기면 여기서 봐요.</p>';
  const part = w => {
    const p = s.by[w], sd = SIDES[w], a = p.any;
    const ms = p.metrics.length ? p.metrics.slice(0, 8).map(m => `<div class="row"><span>${esc(m.ko)} <small class="muted">${esc(m.k)}</small></span><small>✅ ${m.n}번 <b class="${cls(m.mean)}">${pc(m.mean)}</b> · 나머지 ${m.nOut}번 ${pc(m.meanOut)} → ${esc(verdictOf(m))}</small></div>`).join('')
      : `<p class="empty">숫자별 성적은 같은 숫자로 ✅ 주장이 ${DSTAT.minN}번 넘게 쌓이면 보여요.</p>`;
    return `<h3>${esc(nameOf(sd.who))} (${sd.ko})</h3>`
      + `<div class="row"><span>숫자 주장</span><small>${p.claims}개 · ✅ ${p.ok} · ❌ ${p.wrong} · ⚪ ${p.none}${p.okPct != null ? ` (✅ ${p.okPct}%)` : ''}</small></div>`
      + `<div class="row"><span>✅ 주장이 결과를 맞혔나</span><small>${a.n && a.nOut ? `✅ 낸 회의 ${a.n}번 <b class="${cls(a.mean)}">${pc(a.mean)}</b> · 안 낸 회의 ${a.nOut}번 ${pc(a.meanOut)} → ${esc(verdictOf(a))}` : `채점된 회의가 아직 모자라요 (✅ 낸 ${a.n} · 안 낸 ${a.nOut})`}</small></div>`
      + ms;
  };
  return head + part('B') + part('R') + `<p class="note">강혁은 ✅ 주장 뒤 결과가 나머지보다 좋아야, 동헌은 나빠야 "맞음"이에요. t 는 하루(한국 시간)씩 묶어서 ${DSTAT.minDays}일부터 셈. '확실'은 ${DSTAT.sureDays}일부터, 날짜 수에 맞는 기준을 넘을 때만 (날짜가 적을수록 기준이 높아요: 5일 2.8 · 10일 2.3). 숫자별은 두 숫자 함께 주장이면 둘 다에 넣어요.</p>`;
}
