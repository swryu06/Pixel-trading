// 📐 v196 기록 탭 '📐 차트 자리 성적' 카드 아래 자리마다 펼치는 작은 카드 (코드 · AI 0원)
//  규칙표(살 때 · 팔 때 · 손절) · 작은 차트(🟢 산 곳 · 🟡 이긴 거래 · 🔴 진 거래) · 칸(최대 손실 % · 이긴 거래 % · 거래 n번) · 합격 표시 · '계산 0.2초'
//  펼칠 때만 그림 (차트는 받아 둔 5분봉 90일 중 그 자리 거래가 가장 많은 코인(없으면 BTC) 하나로 시험을 다시 돌림 · 읽기만 · 한 번 센 것은 기억)
import { SETUPS, SU, suState, statOf, allArr, coinArr, backtest, capOf, stopCapOf, suExitOk, evFloor } from './setups.js';
import { SX_RULES } from './setupsx.js';
import { S2_IDS, S2_RULES, S2_STOPS, S2_SHORT } from './setups2.js'; // 📚 v208 매매법 공부
import { s2Badge, s2Bad } from './s2live.js'; // 🟢 v208 바로 실전 표시

const fin = Number.isFinite;
const SELL = '목표: 다음 저항 (손절 폭 × 1.5↑) · 20분 점검 · 60분이면 정리 · +min(기록으로 정한 R, max(0.6R, 비용 × 2.5)) 가면 손절선을 산 값 + 비용으로';
// 살 때 (예전 9개는 여기 · 새 8개는 setupsx SX_RULES) · 손절 (무효선)
export const SU_RULES = Object.freeze({
  pb: ['1시간 오름·옆 · EMA20 까지 눌림', 'EMA20 위 반등 양봉 (캔들 또는 강한 마감)'], bo: ['거래대금 2배↑ 돌파 뒤 돌파선까지 되돌림', '돌파선 지키고 양봉'],
  sr: ['저점 꼭지 2번↑ 지지 또는 박스 바닥', '아래꼬리 반등'], os: ['RSI 30↓ → 오름 (다이버전스 가점)', '양봉 반등'],
  sq: ['볼린저 폭 60봉 최저', '위 밴드 돌파 · 거래대금 1.5배↑'], fl: ['상승 뒤 좁은 수렴 · 거래 줄어듦', '수렴 위로 돌파 양봉'],
  vw: ['VWAP 아래 → 위로 0.1 ATR↑ 마감', '거래대금 1.3배↑ 양봉'], gc: ['EMA9 > EMA21 교차', '1시간 내림 아님'], vs: ['거래대금 3배↑ 첫 양봉', '바닥에서 2 ATR 안'],
  ...SX_RULES, ...S2_RULES,
});
export const SU_STOPS = Object.freeze({
  pb: '눌림 저점·EMA20 − 0.3 ATR 아래', bo: '돌파선 − 0.3 ATR 아래', sr: '지지 − 0.2 ATR 아래', os: '최근 저점 − 0.2 ATR', sq: '가운데 선·봉 저점 − 0.1 ATR', fl: '수렴 바닥 − 0.1 ATR',
  vw: '3봉 저점 − 0.1 ATR', gc: '6봉 저점 − 0.1 ATR', vs: '첫 양봉 아래 30% − 0.1 ATR', md: '7봉 저점 − 0.1 ATR', ic: '기준선·구름 위·봉 저점 − 0.1 ATR', fb: '되돌림 저점·78.6% − 0.1 ATR',
  st: '뒤집힌 봉·앞 봉 저점과 슈퍼트렌드 선 중 가까운 쪽 − 0.1 ATR', mr: '2봉 저점 − 0.2 ATR', rb: '눌림 저점·EMA34 − 0.2 ATR', sx: '5봉 저점 − 0.15 ATR', sp: '빠진 꼬리 − 0.2 ATR',
  ...S2_STOPS,
});
const stopNote = (cap, sc = cap) => `최소 max(0.5 ATR, 왕복 비용 × 2) · 손실 한도 ${cap}%보다 멀면 안 삼 · 무효선이 ${sc}%보다 멀고 슈퍼트렌드 선이 그 안이면 그 선 · 올리기만 · 🪤 5분봉 마감이 아래일 때만 (비상 손절선은 바로)`;

// 자리 하나 성적 (5분 90일 · 전체 코인) → 합격: 믿을 만함(코인 5개·100번↑) & 기준선 뺀 기대 ≥ 기대 문턱 (💪 매수 강도 · 보통 +0.08%)
export function subStat(id, st = suState(), m = evFloor()) {
  const a = allArr(st, id), b = allArr(st, '_b'), s = statOf(a), bm = b[0] ? b[2] / b[0] : 0;
  const trusted = !st?.leak && a.coins >= SU.minCoins && a[0] >= SU.minAll, ev = s.n ? +(s.m - Math.max(0, bm)).toFixed(3) : null;
  return { ...s, avg: s.m, ev, trusted, pass: trusted && fin(ev) && ev >= m - 1e-9, m }; // avg: 비용 뺀 평균 (📚 공부 중 표시)
}
// 📚 v208 공부 중 표시: '📚 공부 중 n번 · 평균 x%' (1년 시험 5분봉 · 전체 코인 · 비용 뺀 평균)
export const studyTag = x => `📚 공부 중 ${x?.n || 0}번${fin(x?.avg) && x?.n ? ` · 평균 ${x.avg > 0 ? '+' : ''}${x.avg}%` : ''}`;
// 📚 매매법 수: 🔧 v208 검사: n = 📚 공부 자리(S2) 중 아직 증명 전 · m = 전체 자리 중 증명(합격)
export function studyCount(st = suState(), m = evFloor()) {
  let ok = 0, sn = 0, bad = 0; const s2 = new Set(S2_IDS);
  for (const { id } of SETUPS) { const p = subStat(id, st, m).pass; if (p) ok++; else if (s2.has(id)) sn++; if (s2.has(id) && s2Bad(st, id).bad) bad++; }
  return { n: sn, m: ok, all: SETUPS.length, live: S2_IDS.length - bad, bad }; // 🟢 v208 live: 실전 중인 새 매매법 · bad: 1년 시험 손해라 뺀 것
}
// 직무표는 자주 그려짐 → 1분 메모 (큰 성적 JSON 을 매번 다시 읽지 않게) · st 를 주면 메모 안 씀
let SL_MEMO = { at: -Infinity, txt: '' };
export const _slReset = () => { SL_MEMO = { at: -Infinity, txt: '' }; };
export function studyLine(st = null, now = Date.now()) {
  if (!st && now - SL_MEMO.at < 60e3) return SL_MEMO.txt;
  const k = studyCount(st || suState()), txt = `🟢 새 매매법 ${k.live}개 실전${k.bad ? ` · ${k.bad}개 뺌` : ''} · ${k.m}개 증명`;
  if (!st) SL_MEMO = { at: now, txt };
  return txt;
}
// 📚 직원 수첩 (AI 고정 지시문 · 캐시): 지금 증명된(합격) 자리만 이름 + 한 줄 규칙 · 기대 높은 순 4개 · 140자 안
//  6시간에 한 번만 다시 만듦 (그 사이엔 같은 글 → 1시간 캐시 안 깸) · 증명된 자리가 없으면 '' (지시문 예전 그대로)
export const PB = Object.freeze({ max: 4, chars: 100, toks: 120, everyH: 6 }); // 🔧 v208 검사: 100자 + 넉넉히 센 토큰 120 안
// 넉넉한 토큰 어림 (실제보다 크게): 한글 한 글자 1.5 · 이모지 등 BMP 밖 3 · 그 밖 비ASCII 1.5 · ASCII 0.5 (영문·숫자·기호·띄어쓰기)
export function tokEst(s) { let k = 0; for (const ch of String(s ?? '')) { const cp = ch.codePointAt(0); k += cp > 0xffff ? 3 : cp >= 0x80 ? 1.5 : 0.5; } return Math.ceil(k); }
const PB_SHORT = Object.freeze({
  pb: 'EMA20 눌림 뒤 반등 양봉', bo: '거래대금 돌파 뒤 되돌림 지킴', sr: '두 번 지킨 지지에서 아래꼬리', os: 'RSI30↓에서 오름', sq: '좁은 볼린저 위로 돌파',
  fl: '급등 뒤 좁은 수렴 돌파', vw: 'VWAP 아래→위 거래대금', gc: 'EMA9>21 교차', vs: '거래대금 3배 첫 양봉', md: 'MACD 0 아래 반전', ic: '일목 구름 위·전환>기준',
  fb: '피보 0.5~0.618 되돌림 반전', st: '슈퍼트렌드 위로', mr: '볼린저 하단+RSI 반등', rb: 'EMA 리본 21 눌림', sx: '스토캐스틱RSI 0.2↓ 교차', sp: '지지 아래 꼬리 뒤 회복',
  ...S2_SHORT,
});
let PB_MEMO = { at: -Infinity, txt: '' };
export const _pbReset = () => { PB_MEMO = { at: -Infinity, txt: '' }; };
export function pbText(st = suState(), m = evFloor()) {
  const xs = SETUPS.map(({ id, ko }) => ({ id, ko, x: subStat(id, st, m) })).filter(r => r.x.pass).sort((a, b) => b.x.ev - a.x.ev || (a.id < b.id ? -1 : 1)).slice(0, PB.max);
  if (!xs.length) return '';
  let out = '📚 증명된 매매법(1년 시험 합격):';
  for (const r of xs) { const k = ` ${r.ko.replace(/^\S+\s/, '')}=${PB_SHORT[r.id] || ''};`; if ((out + k).length > PB.chars || tokEst(out + k) > PB.toks) break; out += k; }
  return out.replace(/;$/, '');
}
export function suPlaybook(now = Date.now(), st = null) {
  try {
    if (now - PB_MEMO.at < PB.everyH * 3600e3) return PB_MEMO.txt;
    PB_MEMO = { at: now, txt: pbText(st || suState()) };
    return PB_MEMO.txt;
  } catch { return ''; }
}
// 펼친 카드 아래 비어 있는 몸통 (펼칠 때 채움)
// 🟢 v208 공부 자리 17개: '🟢 실전 (첫 20번 절반 · n/20)' · '⛔ 1년 시험 손해라 뺌' (+ 공부 성적 n번·평균)
export function suSubs(st = suState(), esc = s => String(s ?? ''), trades = [], mode = '') {
  return `<div class="su-subs">${SETUPS.map(({ id, ko }) => { const x = subStat(id, st), s2 = S2_IDS.includes(id) ? s2Badge(id, st, trades, mode) : ''; return `<details class="su-sub" data-su="${id}"><summary>${esc(ko)} <span class="su-badge ${s2 ? (s2.startsWith('🟢') ? 'ok' : 'no') : x.pass ? 'ok' : 'no'}">${s2 ? esc(s2) : x.pass ? '합격' : '아직 합격선 아래'}</span>${s2 ? ` <small class="su-s2">${esc(studyTag(x).replace('📚 공부 중', '시험'))}</small>` : ''}</summary><div class="su-body"></div></details>`; }).join('')}</div>`;
}
// 🪤 종가 확인 손절이 한 일 (실제 매매 기록 · 어느 길로 팔았는지 · 꼬리 무시 횟수)
export function fdSummary(trades = []) {
  const t = (trades || []).filter(x => x?.su && x.fd), by = { close: 0, hard: 0, stop: 0 }; let wk = 0;
  for (const x of t) { if (x.fd.p && x.fd.p in by) by[x.fd.p]++; wk += x.fd.wk || 0; }
  return { n: t.length, ...by, wk };
}
// 몸통 글 (차트는 따로 그림)
export function suSubBody(id, { st = suState(), cfg = {}, trades = [], esc = s => String(s ?? ''), ms = null, coin = '' } = {}) {
  const r = SU_RULES[id] || ['—', ''], x = subStat(id, st), cap = capOf(cfg), mine = (trades || []).filter(t => t.su === id), fd = fdSummary(mine), ex = suExitOk(st);
  const tile = (k, v) => `<div class="su-tile"><span>${k}</span><b>${v}</b></div>`;
  return `<div class="su-rules"><div class="su-box buy"><b>살 때</b>${esc(r[0])}<br>${esc(r[1])}</div><div class="su-box sell"><b>팔 때</b>${esc(SELL)}</div><div class="su-box stop"><b>손절</b>${esc(SU_STOPS[id] || '무효선 아래')}<br><small>${esc(stopNote(cap, stopCapOf(cfg)))}</small></div></div>`
    + `<canvas class="su-chart" width="320" height="110" aria-label="자리 차트"></canvas><p class="su-leg"><span class="g">●</span> 산 곳 <span class="y">●</span> 이긴 거래 <span class="r">●</span> 진 거래${coin ? ` · ${esc(coin.replace(/^KRW-/, ''))} 5분봉 90일` : ''}</p>`
    + `<div class="su-tiles">${tile('최대 손실 %', fin(x.ml) ? `${x.ml}%` : '—')}${tile('이긴 거래 %', fin(x.w) ? `${x.w}%` : '—')}${tile('거래 n번', `${x.n || 0}번`)}</div>`
    + `<p class="su-foot"><span class="su-badge ${x.pass ? 'ok' : 'no'}">${x.pass ? '합격' : '아직 합격선 아래'}</span> 기대 ${fin(x.ev) ? `${x.ev > 0 ? '+' : ''}${x.ev}%` : '—'} (합격선 +${x.m}% · 코인 ${SU.minCoins}개·${SU.minAll}번↑) ${fin(ms) ? `<span class="chip su-ms">계산 ${(ms / 1000).toFixed(1)}초</span>` : ''}</p>`
    + (fd.n ? `<p class="note">🪤 실제 ${fd.n}번: 마감 손절 ${fd.close} · 비상 손절 ${fd.hard} · 바로 손절 ${fd.stop} · 꼬리 무시 ${fd.wk}번</p>` : '')
    + `<p class="note">🪤 새 매도 시험: ${ex.ci != null ? `예전 ${ex.ci}% → 새 ${ex.cc}% (${ex.n}번 · ${ex.ok ? '씀' : '예전으로'})` : `${ex.why || ''} (${ex.n || 0}번)`}</p>`;
}
// 그 자리 거래가 가장 많은 코인
export function bestCoin(id, st = suState()) { let best = null, bn = 0; for (const m of Object.keys(st?.coins || {})) { const n = coinArr(st, m, id)[0]; if (n > bn) { bn = n; best = m; } } return best; }
// 받아 둔 5분봉으로 그 자리 시험을 다시 (화면용 · 읽기만) → { S, list, ms, m }
//  🔧 v196 검사: 코인이 없으면 BTC · 같은 코인·같은 성적 시각·같은 설정이면 다시 안 셈(기억) · 250봉마다 쉼 (화면이 안 멈추게)
const SUB_MEMO = new Map();
export const suSubMemo = SUB_MEMO;
export async function suSubData(cache, id, cfg = {}, st = suState(), now = Date.now()) {
  const t0 = (globalThis.performance || Date).now(), m = bestCoin(id, st) || 'KRW-BTC';
  if (!cache?.load) return { S: null, list: [], ms: null, m };
  const rt = ((cfg.feePct ?? 0.04) + (cfg.slippagePct ?? 0.05)) * 2, key = [id, m, st?.coins?.[m]?.at || 0, capOf(cfg, false), stopCapOf(cfg), cfg.fakeDropStop !== 'off', rt].join('|');
  const hit = SUB_MEMO.get(key); if (hit) return { ...hit, ms: hit.ms, memo: true };
  const S = await cache.load(m, 5, now, false).catch(() => null); if (!S?.n) return { S: null, list: [], ms: null, m };
  const tr = { id };
  await backtest({ ...S, u: 5 }, rt, { cap: stopCapOf(cfg), buyCap: capOf(cfg, false) /* 🔧 1년 시험과 같게 */, cc: cfg.fakeDropStop !== 'off', pats: false, trades: tr, yieldEvery: 250 });
  const out = { S, list: tr.list || [], ms: (globalThis.performance || Date).now() - t0, m };
  if (SUB_MEMO.size >= 6) SUB_MEMO.delete(SUB_MEMO.keys().next().value); // 기억은 6개까지 (봉이 커서)
  SUB_MEMO.set(key, out);
  return out;
}
// 작은 차트: 받아 둔 봉 전체(5분 90일)를 n칸으로 줄인 종가 선 + 모든 거래의 산 곳 🟢 · 결과 🟡/🔴 (산 값 × (1 + 수익률))
//  🔧 v196 검사: 예전엔 마지막 600봉(이틀)만 그려 점이 거의 안 보였음
export function suChartPts(S, list, n = 600) {
  if (!S?.n) return null;
  const t0 = S.t[0], t1 = S.t[S.n - 1], line = [], step = Math.max(1, Math.ceil(S.n / n));
  for (let a = 0; a < S.n; a += step) { const b = Math.min(S.n, a + step) - 1; line.push([S.t[b], S.c[b]]); }
  const idx = t => { let lo = 0, hi = S.n - 1; while (lo < hi) { const md = (lo + hi) >> 1; if (S.t[md] < t) lo = md + 1; else hi = md; } return lo; };
  const dots = (list || []).filter(x => x.t >= t0 && x.t <= t1).map(x => { const i = idx(x.t), p = S.o[i]; return { t: x.t, p, q: p * (1 + x.net / 100), win: x.net > 0 }; });
  return { t0, t1, line, dots };
}
export function drawSuChart(cv, pts) {
  const g = cv?.getContext?.('2d'); if (!g) return false;
  const W = cv.width, H = cv.height; g.clearRect(0, 0, W, H);
  if (!pts?.line?.length) { g.fillStyle = '#9a8b7a'; g.font = '12px sans-serif'; g.fillText('받아 둔 차트가 없어요', 8, H / 2); return false; }
  const ys = [...pts.line.map(x => x[1]), ...pts.dots.flatMap(d => [d.p, d.q])], lo = Math.min(...ys), hi = Math.max(...ys), sp = hi - lo || 1, dt = pts.t1 - pts.t0 || 1;
  const X = t => 4 + (t - pts.t0) / dt * (W - 8), Y = p => H - 4 - (p - lo) / sp * (H - 8);
  g.strokeStyle = '#8a7a68'; g.lineWidth = 1; g.beginPath(); pts.line.forEach(([t, p], k) => (k ? g.lineTo(X(t), Y(p)) : g.moveTo(X(t), Y(p)))); g.stroke();
  const dot = (x, y, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill(); };
  for (const d of pts.dots) { dot(X(d.t), Y(d.p), '#2e9e57'); dot(X(d.t) + 3, Y(d.q), d.win ? '#e0b020' : '#d0453b'); }
  return true;
}
