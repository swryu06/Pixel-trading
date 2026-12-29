// 🤝 v228.84 분석 직원 코드+Haiku 해석 (대표님 결정 "A ㄱㄱ": 코드가 계산 → Haiku 깊게가 해석)
//  대상: 📈 민재(차트 · 📐 학습 공식 포함 지금 코드 점수) · 💰 재윤(돈 흐름) · 📉 헌재(파생) · 🔢 하준(체결)은 그대로 코드 (실시간)
//  1) 코드 직원이 지금처럼 후보마다 숫자·코드 점수를 계산 → 직원마다 회의 한 번 Haiku 깊게 (effort high · 생각 adaptive)
//     받는 것: 코드가 계산한 숫자(작은 JSON) + 코드 점수 + 걸린 규칙 + BTC 상황 (봉 자료는 안 보냄)
//     내는 것: 후보마다 { 점수(코드와 같은 −2~+2) · 한 줄 의견 } · 지표를 새로 계산하지 말고 숫자 사이 관계를 해석하라고 함
//     엄격한 JSON 모양 · 검사 · 점수는 −2~+2 · 0.25 단위로 자름
//  2) 세 직원 요청은 코드 숫자가 나오자마자 같이 시작 (다른 분석 직원과 나란히) · 30초 시간 초과 · 실패·이상한 답 → 그 회의는 코드 점수 (다시 안 부름)
//     🟢 실전 직원이 있을 때만 회의가 기다림 · 모두 연습이면 안 기다리고 답이 오면 기록에 나중에 붙임 (mxLater) · 재회의는 짝 기록 안 함
//  3) ⚙ mixA: 'auto'(기본) · 'shadow'(연습만) · 'off'
//     🧪 연습: 매매는 코드 점수 그대로 · Haiku 점수는 같은 회의 후보 옆에 기록만 (점수판 parts MXT·MXD·MXL)
//     증명(직원마다): 같은 회의 짝 비교 (📈 민재 AI vs 코드 taropromo 와 같은 돈 기준: 규칙대로 팔았으면 xr · 비용 뺌 ·
//      회의 평균 빼고 · 표준 점수 × 결과 = 실력 · d = Haiku 실력 − 코드 실력 · t 는 2시간 칸)
//      → 짝 회의 30번↑ · 2시간 칸 20개↑ · 평균 > 0 · t > 1.5 · 앞·뒤 절반 모두 + 이면 그 직원 🟢 실전 ('auto' 일 때만)
//     🟢 실전: 점수판엔 Haiku 점수 (짝 기록으로 코드 점수 크기에 맞춤 → 코드와 같은 환산·무게) · 실패한 회의는 코드 · 코드 점수도 늘 같이 기록 (비교 계속)
//     ↩ 되돌림: 실전 뒤 짝 회의 20번↑ · 칸 10개↑(최근 40번까지)이 평균 < 0 · t < −1 → 그 직원만 3일 코드 → 다시 🧪 연습 (그 뒤 회의만 셈)
//  4) 비용: 직원별 장부 TAROH·DIANAH·LEVIH (비용표 '민재 해석 (Haiku)' 등) · 이 기능 하루 1,500원 (부르기 전 예상 비용을 잡음 · 하루에 나눠 씀) · AI 하루 예산 · 연습은 곁 일 몫
//  5) 📐 민재 학습(tarolearn)은 코드 입력(ti)·코드 점수(TC)로만 배움 → Haiku 점수는 안 섞임 (MXT 칸에만)
import { refOk } from './labrf.js'; // 🧮 v228.92 증명 심판
import { load, save, isEvidenceTeam } from './store.js';
import { preds } from './journal.js';
import { meetStat } from './scorelearn.js';
import { taroMap, taroScale } from './taropromo.js';
import { budgetOut, withTimeout } from './dainplan.js';
import { aiSideOut } from './risk.js';

export const MXA = Object.freeze({
  model: 'claude-haiku-5-5', effort: 'high', think: 'adaptive', maxTokens: 8000, timeoutMs: 30e3,
  capKRW: 1500, estKRW: 6, paceLead: 0.1, minN: 30, minB: 20, t: 1.5, revN: 20, revB: 10, revT: -1, revLast: 40, offDays: 3, blockH: 2,
  maxCand: 10, st: 'mixaSt', last: 'mixaLast', memoMs: 60e3,
});
export const MX_WHO = Object.freeze(['TARO', 'DIANA', 'LEVI']);
export const MX_KO = Object.freeze({ TARO: '민재', DIANA: '재윤', LEVI: '헌재' });
export const MX_ICON = Object.freeze({ TARO: '📈', DIANA: '💰', LEVI: '📉' });
export const MX_ROLE = Object.freeze({ TARO: '차트', DIANA: '돈 흐름', LEVI: '파생' });
export const MX_BILL = Object.freeze({ TARO: 'TAROH', DIANA: 'DIANAH', LEVI: 'LEVIH' }); // 비용 장부 (직원별)
export const MX_RBILL = Object.freeze({ TARO: 'TAROR', DIANA: 'DIANAR', LEVI: 'LEVIR' }); // 🤝 v228.100 합의·재정리 장부 (mixre.js · 하루 한도는 이 기능과 같이 씀)
export const MX_PART = Object.freeze({ TARO: 'MXT', DIANA: 'MXD', LEVI: 'MXL' }); // 점수판 parts: Haiku 원래 점수
export const MX_CODE = Object.freeze({ TARO: 'TC', DIANA: 'DIANA', LEVI: 'LEVI' }); // 점수판 parts: 코드 점수 (짝)
export const MX_BIT = Object.freeze({ TARO: 1, DIANA: 2, LEVI: 4 }); // parts.MXU: 실전으로 Haiku 점수를 쓴 직원
const SHORT = { TARO: 'T', DIANA: 'D', LEVI: 'L' };
const LONG = { T: 'TARO', D: 'DIANA', L: 'LEVI' };

const fin = Number.isFinite;
const num = v => (v == null || v === '' || typeof v === 'boolean' || !fin(+v) ? null : +v);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const quarter = x => Math.round(clamp(x, -2, 2) * 4) / 4;
const mean = a => a.reduce((s, x) => s + x, 0) / (a.length || 1);
const rms = a => Math.sqrt(mean(a.map(x => x * x)));
const r3 = x => +(+x).toFixed(3);
const sg = v => (v == null || !fin(+v) ? '—' : (v > 0 ? '+' : '') + v);
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');
const kstDay = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ⚙ 모드: 'auto'(기본 · 증명되면 실전) · 'shadow'(늘 연습 · 기록만) · 'off'(안 부름 · 0원)
export const mxMode = cfg => (cfg?.mixA === 'off' ? 'off' : cfg?.mixA === 'shadow' ? 'shadow' : 'auto');
export const mxState = () => { try { const s = load(MXA.st, {}); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
// 직원 상태: 'shadow'(🧪 연습) · 'live'(🟢 실전) · 'rest'(↩ 3일 코드)
export function mxPhase(who, now = Date.now(), st = mxState()) {
  const s = st?.[who] || {};
  if (s.ph === 'rest' && fin(s.until) && now < s.until) return 'rest';
  return s.ph === 'live' ? 'live' : 'shadow';
}
export const mxLive = (cfg, who, now = Date.now(), st = mxState()) => mxMode(cfg) === 'auto' && mxPhase(who, now, st) === 'live';

let fly = 0; // 💸 보냈지만 아직 비용이 안 적힌 요청 (예상 비용 합)
export const mxFly = () => fly;
export const mxFlyAdd = d => { fly = Math.max(0, fly + (+d || 0)); return fly; }; // 🤝 v228.100 합의·재정리도 같은 '아직 안 적힌 비용'을 씀
// 💸 이 기능 오늘 비용 (세 직원 장부 합)
export function mxCost(now = Date.now(), who = null) {
  if (!who) { try { const d = load('aicost', {})?.[kstDay(now)] || {}; return MX_WHO.reduce((s, w) => s + (+d[MX_BILL[w]] || 0) + (+d[MX_RBILL[w]] || 0), 0); } catch { return 0; } } // 🤝 v228.100 하루 한도 = 해석 + 합의·재정리 장부 합 (who: 그 직원 해석 장부만 · 예전 그대로)
  try { const d = load('aicost', {})?.[kstDay(now)] || {}; return (who ? [who] : MX_WHO).reduce((s, w) => s + (+d[MX_BILL[w]] || 0), 0); } catch { return 0; }
}
// ⏳ 하루 나눠 쓰기: 한국 하루가 지난 만큼 (+ 앞당김 paceLead) 까지만 · 아침에 다 쓰고 남은 하루 0번이 되지 않게
export function mxPace(now = Date.now()) {
  const f = ((now + 9 * 3600e3) % 86400e3) / 86400e3;
  return Math.round(MXA.capKRW * Math.min(1, f + MXA.paceLead));
}
// 안 부를 이유 ('' 이면 부름) · live: 실전 (곁 일 몫은 안 봄) · cost: 오늘 쓴 돈 + 아직 안 끝난 요청 예상 비용
export function mxSkip({ cfg, day = {}, keyOk = false, now = Date.now(), cost = mxCost(now) + fly, live = false } = {}) {
  if (mxMode(cfg) === 'off') return '끔';
  if (!keyOk) return '키 없음';
  if (budgetOut(day, cfg)) return '오늘 AI 예산 다 씀';
  if (!live && +cfg?.aiDailyBudgetKRW > 0) { let w = ''; try { w = aiSideOut(day, cfg); } catch { w = ''; } if (w) return '곁 일 몫 다 씀'; } // 예산 0 = 안 막음 (budgetOut 과 같음)
  if (cost + MXA.estKRW > MXA.capKRW) return `오늘 ${MXA.capKRW.toLocaleString()}원 다 씀`; // 한 번 더 부르면 넘음 → 안 부름 (예상 비용 미리 잡음)
  if (cost + MXA.estKRW > mxPace(now)) return '하루 나눠 쓰는 중';
  return '';
}

// ── 1) 보내는 자료: 코드가 계산한 숫자만 (봉 · 배열 · 긴 글 없음) ─────────────
const KEYS = {
  TARO: { ret5m: '5분 %', ret15m: '15분 %', up10: '최근 10분 양봉 수', valX: '5분 거래대금 ÷ 평소', pos: '1시간 범위 위치 %', ema: '5분봉 EMA20 위(1/0)', macd: '5분봉 MACD 히스토그램', rsi: '5분봉 RSI', down1h: '1시간 하락 추세(1/0)', vw: '1시간 VWAP 거리 %', r30: '30분 %', atr: '5분봉 ATR %', bo: '1시간 박스 상단 대비 %', sp: '호가 차이 %', q: '15분봉 차트 점수' },
  DIANA: { imb: '호가 쏠림(+면 매수벽)', spread: '호가 차이 %', valX: '5분 거래대금 ÷ 평소', ret5m: '5분 %', volZ: '거래량 z', chg: '24시간 %', kimchi: '김프 %', btcK: 'BTC 김프 %' },
  LEVI: { fund: '펀딩비 %', oi: '미결제약정 4시간 %', ls: '롱숏 계정 비율', taker: '테이커 매수÷매도 4시간', ret: '1시간 %' },
};
const rnd = v => { const a = Math.abs(v); return +v.toFixed(a >= 100 ? 1 : a >= 1 ? 3 : 4); };
// 숫자 칸만 (참·거짓은 1/0 · 이름표에 있는 칸만 · 없으면 뺌)
export function mxNums(who, inp) {
  if (!inp || typeof inp !== 'object') return {};
  const out = {};
  for (const k of Object.keys(KEYS[who] || {})) {
    const v = inp[k];
    if (typeof v === 'boolean') out[k] = v ? 1 : 0;
    else if (typeof v === 'number' && fin(v)) out[k] = rnd(v);
  }
  return out;
}
const short = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
// 직원 하나 자료: { btc, cands: [{ m, n, code, hits, x }] }
export function mxCompact(who, rep, ctx = {}) {
  const pk = new Map((ctx.snap?.picks || []).map(p => [p.market, p]));
  const cands = (rep?.items || []).filter(i => typeof i?.market === 'string' && num(i.score) != null).slice(0, MXA.maxCand)
    .map(i => ({ m: i.market, n: short(pk.get(i.market)?.name || i.market.replace(/^KRW-/, ''), 16), code: +num(i.score), hits: (Array.isArray(i.evidence) ? i.evidence : []).slice(0, 3).map(e => short(e, 48)), x: mxNums(who, i.inp) }));
  const b15 = num(ctx.btc15), bk = num(ctx.snap?.market?.btcKimchi);
  return { btc: { ...(b15 != null ? { r15: rnd(b15) } : {}), ...(bk != null ? { kimp: rnd(bk) } : {}) }, cands };
}
const WHY = {
  TARO: '차트(1분·5분봉 힘 · 거래대금 · 과열 · 추세)',
  DIANA: '돈 흐름(호가 차이 · 거래대금 몰림 · 김프)',
  LEVI: '파생(바이낸스 선물 펀딩비 · 미결제약정 · 롱숏 · 테이커)',
};
export function mxPrompt(who, data) {
  const legend = Object.entries(KEYS[who] || {}).map(([k, t]) => `${k}=${t}`).join(', ');
  const system = `당신은 ${MX_KO[who]}(${MX_ROLE[who]} 애널리스트)의 해석 담당입니다. 코드가 이미 계산한 ${WHY[who]} 숫자와 코드 점수(code), 걸린 규칙(hits)을 받습니다.\n`
    + '지표를 새로 계산하거나 숫자를 지어내지 마세요. 주어진 숫자들 사이의 관계(예: 거래대금이 늘며 오르는지, 과열인데 추격인지, 숫자끼리 서로 맞는지 어긋나는지)를 해석하세요.\n'
    + '같은 회의 후보 중 앞으로 20~40분 안에 비용(왕복 약 0.2%)을 빼고 더 오를 코인일수록 높게 줍니다. 코인마다 score(−2~+2, 코드 점수와 같은 척도, 0.25 단위)와 view(한국어 한 문장, 30자 안팎, 숫자 하나 이상)를 냅니다.\n'
    + '코드 점수가 맞다고 보면 같은 점수를 주세요. 모든 후보에 답하고 market 은 받은 m 그대로 씁니다.';
  const user = `숫자 뜻: ${legend}${data?.btc && Object.keys(data.btc).length ? ', btc.r15=BTC 15분 %, btc.kimp=BTC 김프 %' : ''}\n자료(JSON): ${JSON.stringify(data)}`;
  return { system, user };
}
export const MX_SCHEMA = Object.freeze({
  type: 'object', additionalProperties: false, required: ['items'],
  properties: { items: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['market', 'score', 'view'], properties: { market: { type: 'string' }, score: { type: 'number' }, view: { type: 'string' } } } } },
});
// 답 검사: 받은 후보만 · 점수 숫자 · −2~+2 · 0.25 단위 · 의견 60자 · 하나도 없으면 null
export function mxParse(j, markets = []) {
  if (!j || typeof j !== 'object' || !Array.isArray(j.items)) return null;
  const ok = new Set(markets), out = {};
  for (const it of j.items) {
    const m = typeof it?.market === 'string' ? it.market.trim() : '';
    if (!ok.has(m) || out[m]) continue;
    const s = num(it.score); if (s == null) continue;
    out[m] = { s: quarter(s), v: short(it.view, 60) };
  }
  return Object.keys(out).length ? out : null;
}

// ── 2) 부르기: 직원마다 한 번 · 30초 · 실패하면 { ok: false } (다시 안 부름) ────────
export async function mxAsk(llm, who, rep, ctx = {}, { live = false, timeoutMs = MXA.timeoutMs } = {}) {
  const data = mxCompact(who, rep, ctx);
  if (!data.cands.length) return { ok: false, why: '후보 없음' };
  const { system, user } = mxPrompt(who, data);
  try {
    const r = await withTimeout(llm.ask({ system, user, schema: MX_SCHEMA, model: MXA.model, effort: MXA.effort, think: MXA.think, maxTokens: MXA.maxTokens, timeoutMs, who, bill: MX_BILL[who], ...(live ? {} : { side: true }) }), timeoutMs + 2e3);
    const map = mxParse(r?.json, data.cands.map(c => c.m));
    return map ? { ok: true, map } : { ok: false, why: '이상한 답' };
  } catch (e) {
    return { ok: false, why: e?.timeout || /시간 초과|timed? ?out/i.test(String(e?.message || '')) ? '시간 초과' : short(e?.message || e || '오류', 40) };
  }
}
// 회의 시작: 세 직원 요청을 같이 시작 (기다리지 않음) → { TARO: Promise, … } · 쉬는 직원·끔은 안 부름
//  reps: 코드 직원 결과 { TARO: 민재 코드 · DIANA · LEVI } (코드 점수를 점수판에 쓰는 직원만)
export function mxStart(llm, ctx = {}, reps = {}, { keyOk = false, now = Date.now(), timeoutMs = MXA.timeoutMs, st = mxState() } = {}) {
  if (mxMode(ctx.cfg) === 'off') return null;
  const out = {};
  let cost = mxCost(now) + fly;
  for (const who of MX_WHO) {
    const rep = reps[who]; if (!rep?.items?.length) continue;
    const ph = mxPhase(who, now, st);
    if (ph === 'rest') { out[who] = Promise.resolve({ ok: false, why: `↩ 쉼 ~${md(st[who].until)}`, skip: 1, rest: 1 }); continue; }
    const live = mxLive(ctx.cfg, who, now, st);
    const why = mxSkip({ cfg: ctx.cfg, day: ctx.day, keyOk, now, cost, live });
    if (why) { out[who] = Promise.resolve({ ok: false, why, skip: 1, live }); continue; }
    cost += MXA.estKRW; fly += MXA.estKRW; // 💸 부르기 전에 예상 비용을 잡음 (한 회의 세 요청이 한도를 넘지 않게)
    let back = false; const done = () => { if (!back) { back = true; fly = Math.max(0, fly - MXA.estKRW); } };
    out[who] = mxAsk(llm, who, rep, ctx, { live, timeoutMs }).then(r => { done(); return { ...r, live }; }, e => { done(); return { ok: false, why: short(e?.message || e, 40), live }; });
  }
  return Object.keys(out).length ? out : null;
}
// 이번 회의에 🟢 실전 직원이 있나 (없으면 회의는 안 기다림)
export const mxAnyLive = (cfg, ps, now = Date.now(), st = mxState()) => !!ps && Object.keys(ps).some(w => mxLive(cfg, w, now, st));
// 🧪 연습만인 회의: 답이 오면 점수판(board parts)과 이미 적힌 기록(preds)에 MXT·MXD·MXL 를 나중에 붙임 · 매매는 기다리지 않음
//  t0: 회의 시작 (그 뒤에 적힌 TEAM 줄 · 이 회의 후보만)
let pend = null;
export const mxPending = () => pend;
export function mxLateRec(board, mx, t0 = 0) {
  if (!mx || !board?.length) return 0;
  mxParts(board, mx);
  const ms = new Set(board.map(b => b?.market)), at0 = fin(t0) ? t0 : 0;
  let n = 0;
  try {
    const L = load('preds', []);
    if (!Array.isArray(L)) return 0;
    // 이 회의 줄 = 회의 시작 뒤 이 후보들의 가장 이른 TEAM 줄 (같은 at) · 뒤에 온 재회의 줄은 안 건드림 (같은 답을 두 번 세지 않게)
    const hit = [];
    for (let i = L.length - 1; i >= Math.max(0, L.length - 1500); i--) {
      const p = L[i], t = Date.parse(p?.at);
      if (!fin(t) || t < at0 || p?.src !== 'TEAM' || !ms.has(p.market) || !p.parts || typeof p.parts !== 'object') continue;
      hit.push([t, p]);
    }
    if (!hit.length) return 0;
    const first = Math.min(...hit.map(x => x[0]));
    for (const [t, p] of hit) {
      if (t !== first) continue;
      for (const who of MX_WHO) { const h = mx[who]?.ok ? mx[who].map?.[p.market] : null; if (h) { p.parts[MX_PART[who]] = h.s; n++; } }
    }
    if (n) save('preds', L);
  } catch { /* 기록만 */ }
  return n;
}
export function mxLater(ps, board, t0, show = null) {
  if (!ps) return null;
  const p = mxDone(ps).then(m => { try { show?.(m); } catch { /* 말만 */ } try { mxLateRec(board, m, t0); } catch { /* 기록만 */ } return m; }).catch(() => null);
  pend = p;
  return p;
}
// 기다리기 (각 요청은 이미 시간 초과가 있음 · 던지지 않음)
export async function mxDone(ps) {
  if (!ps) return null;
  const ks = Object.keys(ps), vs = await Promise.all(ks.map(k => Promise.resolve(ps[k]).catch(e => ({ ok: false, why: short(e?.message || e, 40) }))));
  return Object.fromEntries(ks.map((k, i) => [k, vs[i]]));
}

// ── 3) 짝 기록 · 증명 ────────────────────────────────────────────────
// 같은 회의 짝: [{ at, rows: [{ m, y(xr), h(Haiku), c(코드) }] }] (후보 2개 이상 · 시간 순)
export function mxPairs(who, list = preds()) {
  const hk = MX_PART[who], ck = MX_CODE[who], g = new Map();
  for (const p of list || []) {
    if (!isEvidenceTeam(p) || !p.parts || !fin(p.xr)) continue; // AI 직원이 안 본 후보(ai0) 줄은 뺌 (taropromo 와 같음)
    const h = num(p.parts[hk]), c = num(p.parts[ck]);
    if (h == null || c == null) continue;
    if (!g.has(p.at)) g.set(p.at, []);
    g.get(p.at).push({ m: p.market, y: +p.xr, h, c });
  }
  return [...g].filter(([, rows]) => rows.length >= 2).map(([at, rows]) => ({ at, rows })).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}
// 짝 증거 (taropromo 와 같은 돈 기준): from·until 사이 회의 · last: 최근 회의 수
export function mxEvidence(who, list = preds(), { from = 0, until = Infinity, last = 0 } = {}) {
  let P = mxPairs(who, list).filter(g => { const t = Date.parse(g.at); return fin(t) && t >= (from || 0) && t < until; });
  if (last > 0) P = P.slice(-last);
  const G = P.map(g => {
    const my = mean(g.rows.map(r => r.y)), mh = mean(g.rows.map(r => r.h)), mc = mean(g.rows.map(r => r.c));
    return { at: g.at, rows: g.rows.map(r => ({ y: r.y - my, h: r.h - mh, c: r.c - mc })) };
  });
  const all = G.flatMap(g => g.rows), sH = rms(all.map(r => r.h)), sC = rms(all.map(r => r.c));
  const skill = (rows, k, s) => (s > 1e-9 ? mean(rows.map(r => (r[k] / s) * r.y)) : 0); // 점수가 늘 같으면 실력 0
  const meets = G.map(g => ({ at: g.at, d: r3(skill(g.rows, 'h', sH) - skill(g.rows, 'c', sC)) }));
  const s = meetStat(meets, MXA.blockH);
  return { n: meets.length, blocks: s.m, mean: s.mean, t: s.t, h1: s.h1, h2: s.h2 };
}
export const mxPass = ev => !!ev && ev.n >= MXA.minN && ev.blocks >= MXA.minB && ev.mean > 0 && ev.t > MXA.t && ev.h1 > 0 && ev.h2 > 0;
export const mxBad = ev => !!ev && ev.n >= MXA.revN && ev.blocks >= MXA.revB && ev.mean < 0 && ev.t < MXA.revT;
// 🔁 점검 (회의마다 · 바뀌면 { say: [{ who, text }] })
export function mxTick(cfg, list = null, now = Date.now()) {
  const mode = mxMode(cfg);
  if (mode === 'off') return null;
  let st = mxState(), dirty = false, L = null;
  const ls = () => { if (L) return L; try { L = typeof list === 'function' ? list() : list || preds(); } catch { L = []; } return L; };
  const say = [];
  for (const who of MX_WHO) {
    const s = st[who] || {}, nm = `${MX_ICON[who]} ${MX_KO[who]}`;
    if (s.ph === 'rest') {
      if (fin(s.until) && now < s.until) continue;
      st = { ...st, [who]: { ph: 'shadow', from: fin(s.until) ? s.until : now } }; dirty = true;
      say.push({ who, text: `🤝 ${nm} 해석: 3일 쉼 끝 → 다시 🧪 연습 (그 뒤 회의만 셈)` });
      continue;
    }
    if (mode !== 'auto') continue; // 연습만: 상태 안 바꿈
    if (s.ph === 'live') {
      const ev = mxEvidence(who, ls(), { from: fin(s.at) ? s.at : 0, last: MXA.revLast });
      if (!mxBad(ev)) continue;
      const until = now + MXA.offDays * 86400e3;
      st = { ...st, [who]: { ph: 'rest', until, offAt: now, n: ev.n, mean: ev.mean, t: ev.t } }; dirty = true;
      say.push({ who, text: `↩ 🤝 ${nm} 해석: 실전 뒤 짝 회의 ${ev.n}번 (${ev.blocks}칸) 평균 ${sg(ev.mean)} · t ${ev.t} → ${MXA.offDays}일 코드 점수 (${md(until)} 뒤 다시 연습)` });
      continue;
    }
    const ev = mxEvidence(who, ls(), { from: fin(s.from) ? s.from : 0 });
    if (!mxPass(ev)) continue;
    if (!refOk(`mixa:${who}`, { t: ev.t, df: ev.blocks - 1, n: ev.n, h: [ev.h1, ev.h2] }, { ko: `🤝 ${MX_KO[who]} 해석`, now })) continue; // 🧮 v228.92 심판 보류 → 연습 그대로 (짝 회의 단위 · 코인 규칙 n/a)
    st = { ...st, [who]: { ph: 'live', at: now, from: s.from ?? null, n: ev.n, mean: ev.mean, t: ev.t } }; dirty = true;
    say.push({ who, text: `🟢 🤝 ${nm} 해석이 코드보다 잘 골라 실전 (짝 회의 ${ev.n}번 · ${ev.blocks}칸 · 평균 ${sg(ev.mean)} · t ${ev.t} · 앞뒤 절반 모두 +) → 점수판에 Haiku 점수` });
  }
  if (dirty) save(MXA.st, st);
  return say.length ? { say } : null;
}

// ── 실전: 점수판에 넣을 값 ───────────────────────────────────────────
// Haiku 점수 → 코드 점수 크기 표 (짝 기록 · 같은 순위 자리의 코드 점수 평균 · taroMap) · 표 없으면 Haiku 점수 그대로
export function mxMapOf(who, list = preds()) {
  const rows = mxPairs(who, list).flatMap(g => g.rows).slice(-600).map(r => ({ a: r.c, c: r.h }));
  return rows.length >= 20 ? taroMap(rows) : null;
}
export const mxScale = (tab, h) => clamp(taroScale(tab, h), -2, 2);
// 한 직원 결과 → 점수판용 복사본 (Haiku 답이 있는 후보만 점수·의견을 바꿈 · 나머지는 코드) · 원래 rep 는 안 건드림
export function mxApply(rep, res, tab = null) {
  if (!rep?.items || !res?.ok || !res.map) return null;
  let k = 0;
  const items = rep.items.map(i => { const h = res.map[i.market]; if (!h) return i; k++; return { ...i, score: mxScale(tab, h.s), view: h.v || i.view, mx: 1 }; });
  return k ? { ...rep, items, mx: 1 } : null;
}
// 실전 직원만 바꾼 결과 { TARO?, DIANA?, LEVI?, live: Set }
export function mxUse(cfg, mx, reps = {}, { now = Date.now(), st = mxState(), list = null } = {}) {
  const out = { live: new Set() };
  if (!mx || mxMode(cfg) !== 'auto') return out;
  let L = null; const ls = () => { if (L) return L; try { L = list || preds(); } catch { L = []; } return L; };
  for (const who of MX_WHO) {
    const r = mx[who]; if (!r?.ok || !r.live || !mxLive(cfg, who, now, st)) continue;
    let tab = null; try { tab = mxMapOf(who, ls()); } catch { tab = null; }
    const u = mxApply(reps[who], r, tab);
    if (u) { out[who] = u; out.live.add(who); }
  }
  return out;
}
// 점수판 기록: Haiku 원래 점수(MXT·MXD·MXL) · 실전 직원 표시(MXU) · 재윤·헌재 칸은 늘 코드 점수 (짝 · 성적표 · 환산표가 코드로 배움)
//  rec: false = 재회의 (아까 해석이라 MXT·MXD·MXL 은 안 적음 · 실전 표시·코드 칸만)
export function mxParts(board, mx, code = {}, live = new Set(), { rec = true } = {}) {
  if (!mx) return;
  const sc = (r, m) => num((r?.items || []).find(i => i.market === m)?.score) ?? 0;
  for (const b of board || []) {
    if (!b?.parts) continue;
    let u = 0;
    for (const who of MX_WHO) {
      const h = mx[who]?.ok ? mx[who].map?.[b.market] : null;
      if (h && rec) b.parts[MX_PART[who]] = h.s;
      if (live.has(who) && h) u |= MX_BIT[who];
      if (live.has(who) && who !== 'TARO' && code[who]) b.parts[who] = sc(code[who], b.market);
    }
    if (u) b.parts.MXU = u;
  }
}
// 재회의용 (작게: 점수·의견만)
export const mxKeep = mx => (mx ? Object.fromEntries(Object.entries(mx).filter(([, r]) => r?.ok && r.map).map(([k, r]) => [k, { ok: true, live: !!r.live, map: r.map }])) : null);
// 회의 기록 한 줄 (직원 말): "🤝 Haiku 해석 (🧪 연습 · 점수판은 코드): 비트 +1 (코드 +0.5) 거래대금 3배에 상승 · …"
export function mxSay(who, r, ctx = {}, rep = null) {
  if (!r) return '';
  const tag = r.live ? '🟢 실전 · 점수판에 씀' : '🧪 연습 · 점수판은 코드';
  if (!r.ok) return r.skip && !r.live ? '' : `🤝 Haiku 해석 못 함 (${r.why || '답 없음'}) → 이번엔 코드 점수`;
  const nm = m => (ctx.snap?.picks || []).find(p => p.market === m)?.name || String(m).replace(/^KRW-/, '');
  const code = m => num((rep?.items || []).find(i => i.market === m)?.score);
  const xs = Object.entries(r.map).sort((a, b) => Math.abs(b[1].s) - Math.abs(a[1].s)).slice(0, 3)
    .map(([m, h]) => `${nm(m)} ${sg(h.s)}${code(m) != null && code(m) !== h.s ? ` (코드 ${sg(code(m))})` : ''} ${h.v}`.trim());
  return `🤝 Haiku 해석 (${tag}): ${xs.join(' · ') || '답 없음'}`;
}
export function mxNote(who, r, ctx = {}, rep = null) {
  if (!r?.ok) return null;
  const nm = m => (ctx.snap?.picks || []).find(p => p.market === m)?.name || String(m).replace(/^KRW-/, '');
  const code = m => num((rep?.items || []).find(i => i.market === m)?.score);
  return { h: `🤝 Haiku 깊게 해석 (${r.live ? '🟢 실전 · 점수판에 씀' : '🧪 연습 · 기록만'}) · 코드 숫자만 보고 해석`, items: Object.entries(r.map).map(([m, h]) => ({ t: `${nm(m)} Haiku ${sg(h.s)}점 · 코드 ${sg(code(m))}점`, sub: h.v })) };
}
// 카드용: 마지막 회의 한 줄 의견 (직원마다 3개 · 짧게)
export function mxSaveLast(mx, ctx = {}, now = Date.now()) {
  if (!mx) return;
  const nm = m => (ctx.snap?.picks || []).find(p => p.market === m)?.name || String(m).replace(/^KRW-/, '');
  const v = {};
  for (const who of MX_WHO) { const r = mx[who]; if (r?.ok) v[SHORT[who]] = Object.entries(r.map).sort((a, b) => b[1].s - a[1].s).slice(0, 3).map(([m, h]) => [short(nm(m), 12), h.s, short(h.v, 40)]); }
  if (Object.keys(v).length) save(MXA.last, { at: now, v });
}
const lastOf = () => { try { const x = load(MXA.last, null); return x && typeof x === 'object' ? x : null; } catch { return null; } };

// ── ☁️ 서버 → 폰 (작게) ─────────────────────────────────────────────
let memo = { at: 0, v: null };
export function mxSlim(cfg, now = Date.now(), { list = null, force = false } = {}) {
  if (!force && memo.v && now - memo.at < MXA.memoMs && memo.mode === mxMode(cfg)) return memo.v;
  const st = mxState(), s = {};
  let L = null; const ls = () => { if (L) return L; try { L = list || preds(); } catch { L = []; } return L; };
  for (const who of MX_WHO) {
    const ph = mxPhase(who, now, st), x = st[who] || {};
    let ev = { n: 0, blocks: 0, mean: null, t: null };
    try { ev = ph === 'live' ? mxEvidence(who, ls(), { from: fin(x.at) ? x.at : 0, last: MXA.revLast }) : ph === 'shadow' ? mxEvidence(who, ls(), { from: fin(x.from) ? x.from : 0 }) : ev; } catch { /* 숫자만 */ }
    s[SHORT[who]] = { p: ph, n: ev.n || 0, b: ev.blocks || 0, ...(fin(ev.mean) ? { a: ev.mean } : {}), ...(fin(ev.t) ? { t: ev.t } : {}), ...(fin(ev.h1) ? { h1: ev.h1 } : {}), ...(fin(ev.h2) ? { h2: ev.h2 } : {}), ...(ph === 'rest' ? { u: x.until } : {}), c: Math.round(mxCost(now, who)) };
  }
  const lv = lastOf();
  const v = { m: mxMode(cfg), s, ...(lv?.v ? { v: lv.v, at: lv.at } : {}) };
  memo = { at: now, v, mode: mxMode(cfg) };
  return v;
}
export const mxMemoReset = () => { memo = { at: 0, v: null }; };
// 폰에서 받기 (검사 · 크기 제한)
export function mxIn(M) {
  if (!M || typeof M !== 'object') return null;
  const s = {};
  for (const k of ['T', 'D', 'L']) {
    const x = M.s?.[k]; if (!x || typeof x !== 'object') continue;
    s[k] = { p: ['shadow', 'live', 'rest'].includes(x.p) ? x.p : 'shadow', n: Math.max(0, Math.round(+x.n || 0)), b: Math.max(0, Math.round(+x.b || 0)), ...(fin(+x.a) && x.a !== null ? { a: +x.a } : {}), ...(fin(+x.t) && x.t !== null ? { t: +x.t } : {}), ...(fin(+x.h1) && x.h1 !== null ? { h1: +x.h1 } : {}), ...(fin(+x.h2) && x.h2 !== null ? { h2: +x.h2 } : {}), ...(fin(+x.u) && x.u !== null ? { u: +x.u } : {}), c: Math.max(0, Math.round(+x.c || 0)) };
  }
  const v = {};
  if (M.v && typeof M.v === 'object') for (const k of ['T', 'D', 'L']) if (Array.isArray(M.v[k])) v[k] = M.v[k].slice(0, 3).filter(r => Array.isArray(r)).map(r => [short(r[0], 12), num(r[1]) ?? 0, short(r[2], 40)]);
  return { m: ['auto', 'shadow', 'off'].includes(M.m) ? M.m : 'auto', s, ...(Object.keys(v).length ? { v, ...(fin(+M.at) ? { at: +M.at } : {}) } : {}) };
}

// ── 📋 장치 현황판 줄 · 카드 ─────────────────────────────────────────
const stateTxt = (x, mode, now) => {
  if (!x) return `🧪 연습 0/${MXA.minN} · 0/${MXA.minB}칸`;
  if (x.p === 'rest') return `↩ 쉼 ~${fin(x.u) ? md(x.u) : '—'} (코드)`;
  const nums = `평균 ${sg(x.a)} · t ${x.t ?? '—'}`;
  if (x.p === 'live') return mode === 'auto' ? `🟢 실전 · 실전 뒤 ${x.n}번 (${x.b || 0}칸) ${nums}` : `🟢 증명됨 · ⚙ 연습만이라 코드 · ${nums}`;
  return `🧪 연습 ${x.n}/${MXA.minN} · ${x.b || 0}/${MXA.minB}칸 · ${nums}`;
};
export function mxLines(cfg, now = Date.now(), sv = null) {
  const mode = mxMode(cfg);
  if (mode === 'off') return ['🤝 코드+Haiku 해석 (민재·재윤·헌재): ⚙ 끔 (코드 점수만 · 0원)'];
  const S = sv ? mxIn(sv) : mxSlim(cfg, now);
  if (!S) return [];
  const cost = MX_WHO.reduce((t, w) => t + (S.s[SHORT[w]]?.c || 0), 0);
  return [
    ...MX_WHO.map(w => `🤝 ${MX_ICON[w]} ${MX_KO[w]} 해석: ${stateTxt(S.s[SHORT[w]], mode, now)}`),
    `🤝 해석 오늘 ₩${cost.toLocaleString()}/${MXA.capKRW.toLocaleString()} · ${mode === 'shadow' ? '⚙ 연습만' : `짝 ${MXA.minN}번↑ · 2시간 칸 ${MXA.minB}개↑ · t > ${MXA.t} · 앞뒤 절반 + 면 실전`}`,
  ];
}
export const mxHtml = (cfg, now = Date.now(), sv = null) => { try { return mxLines(cfg, now, sv).map(l => `<p class="note mixa">${esc(l)}</p>`).join(''); } catch { return ''; } };
export const MX_RULE = `코드가 숫자를 계산하고 Haiku 깊게가 그 숫자를 해석해요. 같은 회의 후보 중 실제로 더 오른 코인(비용 뺌)을 누가 더 잘 골랐는지 비교해서, 짝 회의 ${MXA.minN}번↑ · 2시간 칸 ${MXA.minB}개↑ · t > ${MXA.t} · 앞뒤 절반 모두 + 면 그 직원만 실전. 실전 뒤 ${MXA.revN}번↑ (${MXA.revB}칸↑) 평균 − · t < ${MXA.revT} 이면 ${MXA.offDays}일 코드로 돌아가요.`;
export function mxCard(cfg, now = Date.now(), sv = null) {
  const re = arguments.length > 3 && arguments[3] && typeof arguments[3] === 'object' ? arguments[3] : null; if (re) return mxCard(cfg, now, sv).split('</div>').map((x, i) => (i < MX_WHO.length && re[MX_WHO[i]] ? `${x}<small class="mixre">${esc(re[MX_WHO[i]])}</small>` : x)).join('</div>'); // 🤝 v228.100 re: 직원마다 합의·재정리 두 번째 줄 (mixre.js mrRows)
  const mode = mxMode(cfg), S = sv ? mxIn(sv) : mxSlim(cfg, now);
  if (!S) return '<p class="empty">아직 기록이 없어요</p>';
  const cls = v => (v > 0 ? 'up' : v < 0 ? 'dn' : '');
  const head = mode === 'off' ? '⚙ 끔: 코드 점수만 (Haiku 안 부름 · 0원)' : mode === 'shadow' ? '⚙ 연습만: 매매는 코드 점수 · Haiku 해석은 기록만' : '자동: 직원마다 증명되면 실전';
  const rows = MX_WHO.map(w => {
    const x = S.s[SHORT[w]] || { p: 'shadow', n: 0 }, lv = S.v?.[SHORT[w]] || [];
    return `<div><span>${esc(`${MX_ICON[w]} ${MX_KO[w]}`)}</span><b class="${cls(x.a)}">${esc(stateTxt(x, mode, now))}</b><span>${esc(`앞·뒤 ${sg(x.h1)} · ${sg(x.h2)} · 오늘 ₩${(x.c || 0).toLocaleString()}`)}</span>${lv.length ? `<small class="muted">${esc(lv.map(r => `${r[0]} ${sg(r[1])} ${r[2]}`).join(' / '))}</small>` : ''}</div>`;
  }).join('');
  return `<p><b>${esc(head)}</b></p><div class="grid3">${rows}</div><p class="note">${esc(MX_RULE)} 하준(체결)은 실시간이라 코드 그대로. 하루 ${MXA.capKRW.toLocaleString()}원까지 (하루에 나눠 씀) · AI 하루 예산을 넘으면 안 불러요.</p>`;
}
export { LONG as MX_LONG };
