// 🛠 v228.106 AI 자리 코인 출신 확인 (대표님: "🩺 보미가 '회의 AI 자리 코인 뒤 성적 n14 −0.58% t −4.45' 라는데 💪·🚪 가 나쁜 코인을 넣은 거 아냐?")
//  회의 AI 자리(5개)에 앉은 코인마다 어디서 왔는지 회의 기록(💪 sgBook 'c' 줄)에 꼬리표 o:
//   'n' 보통 (예전 규칙으로도 자리) · 'j' 💪 강한 코인 더하기 (market.js 후보 더하기 sgInj) · 'u' 🚪 막힘 풀기 (하락분 빼고 닿음 · 강한 코인 자리 2개)
//   · 'b' 📉 낮춘 기준(0.75)으로만 닿음 (barLow · 보여 주기만)
//  표: 출신 · 줄 수 · 60분 뒤 평균(규칙대로 팔았으면 · 왕복 비용 뺌 = 💪 채점 g[1]) · t (7일)
//  ↩ 자동 기록만으로: 'j' 또는 'u' 자리가 보통 자리보다 나쁨 (12줄↑ · Welch t ≤ −1.5 · 평균 < 0) → 그 몫만 3일 '기록만'(그림자)
//   · 'j' 쉼: 💪 강한 코인 후보 더하기를 안 함 (🚪 막힘 풀기 길만 · 💪 AI 자리가 증명된 실전이면 그쪽 되돌림이 따로 봄) · 더했을 코인은 그림자 줄(k 'o')로 채점
//   · 'u' 쉼: 하락분 빼기(A)·강한 코인 자리 2개를 안 함 (위험 회피 장 기준 1.5(B)는 그대로) · 받았을 자리는 그림자 줄(k 'o')로 채점
//   · 보통 자리는 절대 안 막음 (자리 수·순서·매수 기준 그대로) · 텔레그램 없음 (카드에 한 줄) · 켤 때(1분 안) 저장된 줄로 바로 한 번 봄
//   · 3일 뒤 다시 켬 (그 뒤 줄만 셈) · ⚙ meetUnblock 'auto' 일 때만 (on = 되돌림 없음 · off = 막힘 풀기 자체가 꺼짐)
import { load, save } from './store.js';

export const SO = Object.freeze({ key: 'seatOrgSt', minN: 12, t: -1.5, offDays: 3, days: 7, blD: 0.25 });
export const SO_O = Object.freeze(['n', 'j', 'u', 'b']);
export const SO_KO = Object.freeze({ n: '보통 자리', j: '💪 강한 코인 더하기', u: '🚪 막힘 풀기 자리', b: '📉 낮춘 기준으로 닿음' });
export const SO_PARTS = Object.freeze(['j', 'u']);
const fin = Number.isFinite, DAY = 864e5;
const r2 = v => (fin(v) ? Math.round(v * 100) / 100 : null), r3 = v => (fin(v) ? Math.round(v * 1000) / 1000 : null);
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');
const pc = v => (fin(v) ? `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}%` : '—');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const stat = xs => { const n = xs.length, m = n ? xs.reduce((a, b) => a + b, 0) / n : null, v = n > 1 ? xs.reduce((a, b) => a + (b - m) ** 2, 0) / (n - 1) : null; return { n, m, v }; };

// ── 꼬리표 (agents 가 AI 자리 고를 때 · 순수): list = 자리 코인 (pick 객체) → { market: 'n'|'j'|'u'|'b' }
//  rows: 회의 전 점검 줄 { p, best0, b0o?, ubA? } · min: 가장 낮은 기준 · old0: 🚪 예전 값으로 고른 자리 (켜졌을 때만) · bl: 📉 낮춘 기준 실전
//  seats0: 🚪 가 고른 자리 (old0 비교는 이 안의 코인만 · 💪 강한 순서(alt)로만 들어온 코인을 🚪 로 잘못 적지 않게)
export function soOrigins(list = [], { rows = null, min = 1, old0 = null, seats0 = null, bl = false } = {}) {
  const out = {};
  for (const p of list || []) {
    if (!p?.market) continue;
    const r = rows ? rows.find(x => x.p === p) : null, b0 = r ? (r.b0o ?? r.best0) : null;
    out[p.market] = p.sgInj ? 'j'
      : (Array.isArray(old0) && (!Array.isArray(seats0) || seats0.includes(p)) && !old0.includes(p)) || (r && r.ubA > 0 && fin(b0) && b0 < min) ? 'u'
        : bl && r && fin(b0) && b0 < min + SO.blD ? 'b' : 'n';
  }
  return out;
}

// ── 상태 { j: { ph: 'on'|'rest', until, cut, n, m, bm, t, at }, u: { … } }
export const soState = () => { try { const s = load(SO.key, {}); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
export const soRest = (part, now = Date.now(), st = soState()) => { const x = st?.[part]; return !!x && x.ph === 'rest' && fin(x.until) && now < x.until; };
// 이 몫을 실전으로 써도 되나 (쉬는 중이 아니면 true · 상태를 못 읽으면 true = 예전 그대로)
//  cfg 를 주면 meetUnblock 'auto' 일 때만 쉼을 따름 ('on' = 되돌림 없음 · 쉬는 중에 'on' 으로 바꿔도 바로 실전)
export const soLive = (part, now = Date.now(), st, cfg) => { try { if (cfg && cfg.meetUnblock !== 'auto') return true; return !soRest(part, now, st ?? soState()); } catch { return true; } };

// ── 줄 (💪 sgBook) · 채점된 것만 (g[1] = 60분 뒤 · 규칙대로 · 비용 뺌)
export const soBook = () => { try { const s = load('sgBook', null); return Array.isArray(s?.rows) ? s.rows.filter(r => r && typeof r === 'object' && fin(r.at)) : []; } catch { return []; } };
const graded = r => fin(r?.g?.[1]);
const seatRow = r => (r.k === 'c' || (r.k === 'o' && r.s)) && typeof r.o === 'string';
// 출신별 표 (7일): [[o, n, 평균, t]] (줄 없는 출신도 0 으로)
export function soTable(rows = [], now = Date.now()) {
  const R = rows.filter(r => seatRow(r) && graded(r) && now - r.at <= SO.days * DAY && r.at <= now + 60e3);
  return SO_O.map(o => { const S = stat(R.filter(r => r.o === o).map(r => r.g[1])); return [o, S.n, r3(S.m), S.n > 1 && S.v > 0 ? r2(S.m / Math.sqrt(S.v / S.n)) : null]; });
}
// 비교 (순수): part 자리 (실전 'c' + 쉬는 동안 그림자 'o') vs 보통 자리 ('c' · 'n') · since 뒤
export function soCheck(rows = [], part = 'j', since = 0) {
  const R = rows.filter(r => seatRow(r) && graded(r) && r.at >= since);
  const A = stat(R.filter(r => r.o === part).map(r => r.g[1])), B = stat(R.filter(r => r.k === 'c' && r.o === 'n' && !r.lv).map(r => r.g[1])); // 보통 자리 = 실전 영향(lv) 없는 줄만
  let t = null, t0 = null;
  if (A.n >= 2) {
    t0 = A.v > 0 ? r2(A.m / Math.sqrt(A.v / A.n)) : A.m < 0 ? -Infinity : A.m > 0 ? Infinity : 0;
    if (B.n >= 2) { const se = Math.sqrt((A.v || 0) / A.n + (B.v || 0) / B.n); t = se > 0 ? r2((A.m - B.m) / se) : A.m < B.m ? -Infinity : A.m > B.m ? Infinity : 0; }
  }
  const bad = A.n >= SO.minN && fin(A.m) && A.m < 0 && (B.n >= 2 ? t != null && t <= SO.t && A.m < B.m : t0 != null && t0 <= SO.t);
  return { n: A.n, m: r3(A.m), bn: B.n, bm: r3(B.m), t, t0, bad };
}
// 한 걸음 (채점 뒤 · 켤 때 한 번): 쉼 끝 → 다시 켬 (그 뒤 줄만) · 나쁨 → 3일 기록만 → { say[] } | null (텔레그램 안 보냄 · 카드 글)
export function soTick(cfg, rows = soBook(), now = Date.now()) {
  if (cfg?.meetUnblock !== 'auto') return null;
  const st = soState(), say = []; let dirty = false;
  for (const p of SO_PARTS) {
    const x = st[p] && typeof st[p] === 'object' ? st[p] : {};
    if (x.ph === 'rest') {
      if (fin(x.until) && now < x.until) continue;
      st[p] = { ph: 'on', cut: fin(x.until) ? Math.min(x.until, now) : now, last: { n: x.n, m: x.m, bm: x.bm, t: x.t, at: x.at } }; dirty = true;
      say.push(`${SO_KO[p]}: 3일 기록만 끝 → 다시 실전 (그 뒤 자리만 셈)`);
      continue;
    }
    const r = soCheck(rows, p, fin(x.cut) ? x.cut : 0);
    if (!r.bad) continue;
    const until = now + SO.offDays * DAY;
    st[p] = { ph: 'rest', until, at: now, cut: now, n: r.n, m: r.m, bm: r.bm, t: fin(r.t) ? r.t : fin(r.t0) ? r.t0 : null }; dirty = true;
    say.push(`↩ ${SO_KO[p]} 자리 ${r.n}줄 60분 뒤 평균 ${pc(r.m)} < 보통 자리 ${r.bn}줄 ${pc(r.bm)} (t ${fin(r.t) ? r.t : r.t0}) → ${SO.offDays}일 기록만 (${md(until)} 뒤 다시 · 보통 자리는 그대로)`);
  }
  if (dirty) { try { save(SO.key, st); } catch { /* 다음 번 */ } }
  return say.length ? { say } : null;
}

// ── ☁️ 서버 → 폰 (숫자만) · { r: [[o,n,m,t]], j?: { u, n, m, bm, t }, u?: … }
export function soSlim(cfg, now = Date.now(), rows = soBook(), st = soState()) {
  if (cfg?.meetUnblock === 'off') return undefined;
  const out = { r: soTable(rows, now) };
  for (const p of SO_PARTS) if (soRest(p, now, st)) { const x = st[p]; out[p] = { u: +x.until, n: Math.round(+x.n || 0), m: r3(+x.m), bm: r3(+x.bm), t: r2(+x.t) }; }
  return out;
}
export function soIn(x) {
  if (!x || typeof x !== 'object' || !Array.isArray(x.r)) return null;
  const nOr = v => (v != null && v !== '' && fin(+v) ? +v : null);
  const out = { r: x.r.slice(0, 4).filter(a => Array.isArray(a) && SO_O.includes(a[0])).map(a => [a[0], Math.max(0, Math.round(+a[1] || 0)), nOr(a[2]), nOr(a[3])]) };
  for (const p of SO_PARTS) { const y = x[p]; if (y && typeof y === 'object' && fin(+y.u)) out[p] = { u: +y.u, n: Math.max(0, Math.round(+y.n || 0)), m: nOr(y.m), bm: nOr(y.bm), t: nOr(y.t) }; }
  return out;
}
// 카드 글 · 표
export function soNotes(s, now = Date.now()) {
  if (!s) return [];
  return SO_PARTS.filter(p => s[p] && s[p].u > now).map(p => `↩ ${SO_KO[p]}: 기록만 ~${md(s[p].u)} (${s[p].n}줄 평균 ${pc(s[p].m)} < 보통 ${pc(s[p].bm)} · t ${s[p].t ?? '—'}) · 보통 자리는 그대로`);
}
export function soLine(s) {
  if (!s?.r?.length) return '';
  return `🪑 AI 자리 출신 (7일 · 60분 뒤 · 비용 뺌): ${s.r.filter(a => a[1] > 0).map(a => `${SO_KO[a[0]]} ${a[1]}줄 ${pc(a[2])}${a[3] != null ? ` t ${a[3]}` : ''}`).join(' · ') || '아직 꼬리표 붙은 자리 없음'}`;
}
export function soHtml(s, now = Date.now()) {
  if (!s?.r) return '';
  const cls = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
  const tb = `<table class="sb"><tr><th>AI 자리 출신</th><th>줄</th><th>60분 뒤 평균</th><th>t</th></tr>${s.r.map(([o, n, m, t]) => `<tr><td>${esc(SO_KO[o] || o)}</td><td>${n}</td><td class="${cls(m)}">${esc(pc(m))}</td><td>${t ?? '—'}</td></tr>`).join('')}</table>`;
  return tb + soNotes(s, now).map(l => `<p class="note">${esc(l)}</p>`).join('') + `<p class="note muted">${esc(`💪 채점과 같은 방법 (그때 샀다면 규칙대로 팔아 60분 · 왕복 비용 뺌 · 실제 거래 아님) · 💪 더하기·🚪 자리가 보통 자리보다 나쁘면 (${SO.minN}줄↑ · t ≤ ${SO.t} · 평균 < 0) 그 몫만 ${SO.offDays}일 기록만 · 보통 자리는 안 막음`)}</p>`;
}
