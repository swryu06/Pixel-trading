// 🩳 그림자 숏 (기록만 · 이 앱은 숏(공매도·코인 빌려 팔기)을 절대 안 함 · AI 0원)
//  점수판 TEAM 줄 중 🔍 다인이 '안 사기'·'🪝 대기'로 본 후보, 또는 점수 ≤ −문턱 후보를
//  "그때 빌려서 팔았다면" 결과로 채점만 함: 점수판 xr(규칙대로 팔았으면)과 똑같은 규칙을 위아래만 뒤집어
//  (손절은 위 · 목표는 아래 · 20분 점검 · +1R 본전선 · 점검 뒤 최저가 추적 · 60분 정리) · 같은 5분봉 · 비용(왕복)과 빌리는 이자(연 BORROW_APR% · 들고 있던 분만큼) 뺌
//  봉은 점수판 xr 채점(journal.js scoreTeamExit)이 이미 받은 것을 같이 씀 · 숏만 남은 코인은 한 번에 SHORT.extraPerRun 개까지만 더 받음
//  기록: TEAM 줄에 sx { r: 비용·이자 뺀 %, w: 어디서 끝났나, m: 몇 분, b: 1(빌릴 수 있는 큰 코인 예시 목록) } · 봉이 끝내 모자라면 sx: null
//  이 파일은 다른 모듈을 안 읽음 (journal.js 가 읽음 → 순환 import 없음)
const fin = Number.isFinite;
const rnd = (v, d) => (+(+v).toFixed(d)) || 0;
// 빌리는 이자 (연 %, 예시 · 빗썸 대여 서비스 공지로 확인 필요) · 숏만 남은 코인 봉 더 받기 한도 · 묶음(같은 코인 60분 안 첫 번만)
export const BORROW_APR = 10;
export const SHORT = { extraPerRun: 2, minBars: 11, clusterMin: 60, check: 4, maxBars: 12, keep: 0 }; // 4봉 = 20분 점검 · 12봉 = 60분 (5분봉 · 점수판 xr 과 같음)
// 빌릴 수 있는 큰 코인 (예시 목록 · 빗썸 공지로 확인 필요)
export const BORROWABLE = Object.freeze(['BTC', 'ETH', 'XRP', 'SOL', 'DOGE', 'ADA', 'SUI', 'PEPE', 'ONDO', 'USDT', 'LINK', 'AVAX', 'NEAR', 'TRX', 'BCH', 'DOT']);
export const BORROW_NOTE = '예시 목록 · 빗썸 공지로 확인 필요';
export const borrowable = m => BORROWABLE.includes(String(m || '').replace(/^KRW-/, ''));
// 들고 있던 분만큼 이자 (%): 연 apr% × 분 / (365일 × 24시간 × 60분)
export const borrowFee = (min, apr = BORROW_APR) => (fin(min) && min > 0 && fin(apr) && apr > 0 ? (apr * min) / 525600 : 0);
// 대상: 🔍 다인 '안 사기'(N)·'🪝 대기'(W) 또는 점수 ≤ −문턱 · 손절·목표·가격이 있는 점수판 줄
const nb = p => (fin(p?.needBase) ? p.needBase : p?.need); // 📏 v169 기본 문턱 (🧮 nbOf 와 같음 · 브레이크가 올린 기준이 아님)
export const shortWhyOf = p => (p?.ip && (p.ip.v === 'N' || p.ip.v === 'W') ? 'ip' : fin(p?.total) && fin(nb(p)) && nb(p) > 0 && p.total <= -nb(p) ? 'low' : null);
export const shortWant = p => p?.src === 'TEAM' && !p.ai0 && !p.expired && fin(p.sp) && p.sp > 0 && fin(p.tp) && p.tp > 0 && fin(p.price) && p.price > 0 && !!shortWhyOf(p);

// 📐 analog.js exitWhy(기본 규칙)를 위아래만 뒤집은 것 (같은 순서): 손절(같은 봉이면 손절 먼저 · 시가가 위면 시가) · 목표 ·
//  +1R(가격이 손절 폭만큼 내려감)이면 손절선을 본전(비용 포함)으로 · 20분(4봉) 점검에서 수익 keep 미만이면 정리, 넘으면 최저가 추적(손절의 절반, 0.3~0.8%) · 60분이면 정리
//  돌려줌 { r: 숏 수익 %(비용 전), why, min } · why: gap · stop · be · trail · target · check · time · none
export function shortWhy(entry, next, stopPct, targetPct, o = {}) {
  const check = o.check ?? SHORT.check, max = o.maxBars ?? SHORT.maxBars, keep = o.keep ?? SHORT.keep, barMin = o.barMin ?? 5;
  const lo = entry * (1 - targetPct / 100), be = entry * (1 - (o.rt || 0) / 100), trail = Math.max(0.3, Math.min(0.8, stopPct / 2));
  const stop0 = entry * (1 + stopPct / 100), beAt = entry * (1 - stopPct * (o.beR ?? 1) / 100);
  const ret = px => (1 - px / entry) * 100, at = j => (j + 1) * barMin;
  let stop = stop0, checked = false, trough = Infinity;
  const n = Math.min(max, next?.length || 0);
  for (let j = 0; j < n; j++) {
    const k = next[j];
    if (k.open >= stop) return { r: ret(k.open), why: stop === stop0 ? 'gap' : checked ? 'trail' : 'be', min: at(j) };
    if (k.high >= stop) return { r: stop === stop0 ? -stopPct : ret(stop), why: stop === stop0 ? 'stop' : checked ? 'trail' : 'be', min: at(j) };
    if (k.low <= lo) return { r: targetPct, why: 'target', min: at(j) };
    if (checked) { trough = Math.min(trough, k.low); stop = Math.min(stop, trough * (1 + trail / 100)); continue; }
    if (j + 1 === check) {
      if (ret(k.close) < keep) return { r: ret(k.close), why: 'check', min: at(j) };
      checked = true; trough = k.close; stop = Math.min(stop, k.close <= be ? be : stop, k.close * (1 + trail / 100));
      continue;
    }
    if (k.low <= beAt && stop > be) stop = be;
  }
  const last = n ? next[n - 1] : null;
  return last ? { r: ret(last.close), why: 'time', min: at(n - 1) } : { r: 0, why: 'none', min: 0 };
}
// 줄 하나 채점: w = 회의 뒤 60분 5분봉 (점수판 xr 과 같은 칸) · cs = 받은 봉 전부 (봉 칸이 끝났는지 보려고)
//  돌려줌: { r, w, m, b? } · null (칸이 끝났는데 봉이 모자람 → 다시 안 봄) · undefined (아직 → 다음에)
export function shortScore(p, w, cs = w, apr = BORROW_APR) {
  if (!shortWant(p)) return undefined;
  const t0 = Date.parse(p.at);
  if (!((w?.length || 0) >= SHORT.minBars)) {
    const lastT = cs?.length ? cs[cs.length - 1]?.t : null;
    return fin(lastT) && fin(t0) && lastT >= t0 + 60 * 60e3 ? null : undefined; // 거래가 없어 봉이 빈 코인: 더 기다려도 안 채워짐
  }
  const x = shortWhy(p.price, w, p.sp, p.tp, { rt: p.rt || 0 });
  if (x.why === 'none') return undefined;
  const net = x.r - (p.rt || 0) - borrowFee(x.min, apr);
  return { r: rnd(net, 3), w: x.why, m: x.min, ...(borrowable(p.market) ? { b: 1 } : {}) };
}

// ── 성적 (순수) ─────────────────────────────────────────────────────────────
const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const sdv = a => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };
const tOf = a => { if (a.length < 2) return null; const s = sdv(a), m = mean(a); return s > 0 ? Math.max(-99, Math.min(99, m / (s / Math.sqrt(a.length)))) : m > 0 ? 99 : m < 0 ? -99 : 0; };
// 채점된 줄 → 같은 코인 60분 안은 첫 번만 (시간 순)
export function shortRows(list = []) {
  const rows = [];
  for (const p of list || []) {
    if (p?.src !== 'TEAM' || p.ai0 || !p.sx || !fin(p.sx.r)) continue; // 🔧 v178: ai0 뺌 (store 를 안 읽는 파일이라 직접)
    const t = Date.parse(p.at); if (!fin(t)) continue;
    rows.push({ t, m: p.market, r: p.sx.r, w: p.sx.w, b: !!p.sx.b, k: shortWhyOf(p) || 'low' });
  }
  rows.sort((a, b) => a.t - b.t || (a.m < b.m ? -1 : a.m > b.m ? 1 : 0));
  const first = new Map(), out = [];
  for (const r of rows) { const t0 = first.get(r.m); if (t0 != null && r.t - t0 < SHORT.clusterMin * 60e3) continue; first.set(r.m, r.t); out.push(r); }
  return out;
}
const grp = rs => { const xs = rs.map(r => r.r); return { n: xs.length, mean: xs.length ? rnd(mean(xs), 3) : null, win: xs.length ? Math.round(xs.filter(x => x > 0).length / xs.length * 100) : null, t: xs.length >= 2 ? rnd(tOf(xs), 2) : null }; };
// { all, bor(빌릴 수 있는 코인만), ip(다인 안 사기·대기), low(점수 ≤ −문턱), wait(채점 기다림), why: { 끝난 곳: 수 } }
export function shortStats(list = []) {
  const rows = shortRows(list), why = {};
  for (const r of rows) why[r.w] = (why[r.w] || 0) + 1;
  const wait = (list || []).filter(p => shortWant(p) && p.sx === undefined).length;
  return { all: grp(rows), bor: grp(rows.filter(r => r.b)), ip: grp(rows.filter(r => r.k === 'ip')), low: grp(rows.filter(r => r.k === 'low')), wait, why };
}

// ── 📸 · 📋 한 줄 · 기록 탭 카드 ────────────────────────────────────────────
const sg = v => (v == null ? '—' : `${v > 0 ? '+' : ''}${v}`);
const pc = v => (v == null ? '—' : `${sg(v)}%`);
export function shortKit(list = []) {
  const s = shortStats(list);
  return ['기록만', s.all.n ? `${s.all.n}묶음 ${pc(s.all.mean)} · 빌릴 수 있는 코인 ${s.bor.n}묶음 ${pc(s.bor.mean)}` : `채점 전 (대기 ${s.wait}건)`];
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const cls = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
const WHY_KO = { stop: '손절', gap: '시작부터 손절 위', be: '본전선', trail: '추적 손절', target: '목표', check: '20분 점검', time: '60분' };
export function shortCard(list = []) {
  const s = shortStats(list);
  const cell = (h, g) => `<div><span>${h}</span><b class="${cls(g.mean)}">${pc(g.mean)}</b><span>${g.n}묶음 · 이긴 비율 ${g.win ?? '—'}% · t ${g.t ?? '—'}</span></div>`;
  const head = `<p><b>이 앱은 숏(코인 빌려서 팔기)을 하지 않아요.</b> 여기는 "그때 빌려서 팔았다면" 기록만이에요 (매매 안 바뀜 · AI 0원).</p>`;
  const body = s.all.n
    ? `<div class="grid3">${cell('전체', s.all)}${cell('빌릴 수 있는 코인만', s.bor)}<div><span>채점 대기</span><b>${s.wait}</b><span>건</span></div></div>`
      + `<table class="sb"><tr><th>왜 골랐나</th><th>묶음</th><th>평균</th><th>이긴 비율</th><th>t</th></tr>`
      + [['🔍 다인 안 사기·🪝 대기', s.ip], ['점수 ≤ −문턱', s.low]].map(([k, g]) => `<tr><td>${esc(k)}</td><td>${g.n}</td><td class="${cls(g.mean)}">${pc(g.mean)}</td><td>${g.win ?? '—'}%</td><td>${g.t ?? '—'}</td></tr>`).join('') + '</table>'
      + `<p class="note">끝난 곳: ${esc(Object.entries(s.why).map(([w, n]) => `${WHY_KO[w] || w} ${n}`).join(' · ') || '—')}</p>`
    : `<p class="empty">아직 채점된 기록이 없어요${s.wait ? ` (채점 대기 ${s.wait}건)` : ''}. 회의 1시간쯤 뒤 점수판 채점 때 같이 채점돼요.</p>`;
  return head + body
    + `<p class="note">대상: 🔍 감사관 다인이 '안 사기'·'🪝 대기'로 본 후보 또는 점수판 점수가 −문턱 이하인 후보. 점수판 "규칙대로 팔았으면"과 같은 규칙을 위아래로 뒤집어(손절은 위 · 목표는 아래 · 20분 점검 · 60분) 같은 5분봉으로 셈. 왕복 비용과 빌리는 이자(연 ${BORROW_APR}% · 들고 있던 분만큼)를 뺐어요. 같은 코인 60분 안은 첫 번만. 평균이 +여도 실제 대여 조건(이자 · 수수료 · 강제 상환)은 다를 수 있어요.</p>`
    + `<p class="note">빌릴 수 있는 코인 (${esc(BORROW_NOTE)}): ${esc(BORROWABLE.join(' '))}</p>`;
}
