// 🤝 v228.100 코드+하이쿠 합의·재정리 (대표님 결정: "같으면 더 믿기 · 엇갈리면 다시 정리") · 📈 민재 · 💰 재윤 · 📉 헌재 (mixa.js 위에 얹음)
//  지금 쓰는 점수(base) = 코드 점수 · 🤝 해석(mixA)이 그 직원 🟢 실전이면 Haiku 점수(코드 크기로 맞춤) · 후보마다:
//  1) 같은 쪽 (코드·Haiku 부호 같음 · 둘 다 |점수| ≥ 0.25): base × (1 + 가점) · 가점 = min(0.25, 0.25 × min(|코드|,|Haiku|) ÷ 2) · 크기 그대로 · ±2 안
//  2) 엇갈림 (부호 반대 · 또는 한쪽이 0 이고 0.5↑ 차이): 직원마다 회의 한 번 Haiku 한 번 더 (엇갈린 후보를 한 요청에 묶음)
//     받는 것: 코드 숫자 JSON · 코드 점수 · 걸린 규칙 · 처음 Haiku 점수 · 한 줄 의견 → 둘을 견줘 마지막 { score −2~+2 (0.25 단위) · why 한국어 한 줄 } 엄격한 JSON
//     20초 시간 초과 · 이상한 답 · 실패 → base (다시 안 부름) · 세 직원 요청은 처음 Haiku 답이 오자마자 나란히 시작
//     ⏱ 그 직원 합의·재정리가 🟢 실전일 때만 회의가 기다림 · 아니면 답이 오면 기록에 나중에 붙임 (mxLater 와 같음)
//  3) 🧪 연습 (기본): 합친 점수를 후보 옆에 기록만 (점수판 parts MCT·MCD·MCL) · 매매는 지금 점수 그대로
//     증명(직원마다): 같은 회의 짝 (mixa 와 같은 돈 기준: xr 비용 뺌 · 회의 평균 빼고 · 표준 점수 × 결과 · 2시간 칸)
//      d = 합친 점수 실력 − 지금 쓰는 점수 실력 → 짝 회의 30번↑ · 칸 20개↑ · 평균 > 0 · t > 1.5 · 앞뒤 절반 모두 + → 🧮 심판(refOk) → 그 직원만 🟢 실전
//     ↩ 되돌림: 실전 뒤 짝 회의 20번↑ (칸 10개↑ · 최근 40번) 평균 < 0 · t < −1 → 3일 base → 다시 🧪 연습 (그 뒤 회의만 셈)
//  4) 비용: 🤝 해석의 하루 1,500원을 같이 씀 (부르기 전 예상 비용 · 장부 TAROR·DIANAR·LEVIR) · 한도면 안 부르고 'cap' 기록 (base)
//  5) ⚙ mixRe: 'auto'(기본 · 연습 → 증명 → 실전) · 'shadow'(기록만) · 'off'(더 안 부름 · 예전 그대로)
import { refOk } from './labrf.js';
import { load, save, isEvidenceTeam } from './store.js';
import { preds } from './journal.js';
import { meetStat } from './scorelearn.js';
import { withTimeout } from './dainplan.js';
import { MXA, MX_WHO, MX_KO, MX_ICON, MX_PART, MX_CODE, MX_BIT, MX_RBILL, mxMode, mxLive, mxSkip, mxCost, mxFly, mxFlyAdd, mxCompact, mxMapOf, mxScale, mxApply } from './mixa.js';

export const MRE = Object.freeze({
  timeoutMs: 20e3, estKRW: 6, maxTokens: 6000, agreeMin: 0.25, gap: 0.5, bonusMax: 0.25,
  minN: 30, minB: 20, t: 1.5, revN: 20, revB: 10, revT: -1, revLast: 40, offDays: 3, blockH: 2,
  st: 'mixreSt', last: 'mixreLast', memoMs: 60e3,
});
export const MR_PART = Object.freeze({ TARO: 'MCT', DIANA: 'MCD', LEVI: 'MCL' }); // 점수판 parts: 합친 점수
export const MR_BILL = MX_RBILL;
const SHORT = { TARO: 'T', DIANA: 'D', LEVI: 'L' };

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
const short = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

// ⚙ 모드 · 상태 ('shadow' 🧪 · 'live' 🟢 · 'rest' ↩ 3일 base)
export const mrMode = cfg => (cfg?.mixRe === 'off' ? 'off' : cfg?.mixRe === 'shadow' ? 'shadow' : 'auto');
export const mrState = () => { try { const s = load(MRE.st, {}); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
export function mrPhase(who, now = Date.now(), st = mrState()) {
  const s = st?.[who] || {};
  if (s.ph === 'rest' && fin(s.until) && now < s.until) return 'rest';
  return s.ph === 'live' ? 'live' : 'shadow';
}
// 실전: ⚙ auto · 🤝 해석이 켜짐 (첫 Haiku 가 없으면 합칠 것이 없음) · 그 직원 🟢
export const mrLive = (cfg, who, now = Date.now(), st = mrState()) => mrMode(cfg) === 'auto' && mxMode(cfg) !== 'off' && mrPhase(who, now, st) === 'live';

// ── 1) 합치기 계산 ───────────────────────────────────────────────────
// 'agree' 같은 쪽 · 'dis' 엇갈림 · 'mid' 그 사이 (base 그대로)
export function mrKind(c, h) {
  if (!fin(c) || !fin(h)) return 'mid';
  if (c * h > 0 && Math.abs(c) >= MRE.agreeMin && Math.abs(h) >= MRE.agreeMin) return 'agree';
  if (c * h < 0) return 'dis';
  if (Math.sign(c) !== Math.sign(h) && Math.abs(c - h) >= MRE.gap) return 'dis';
  return 'mid';
}
export const mrBonus = (c, h) => Math.min(MRE.bonusMax, MRE.bonusMax * Math.min(Math.abs(c), Math.abs(h)) / 2);
export const mrAgree = (base, c, h) => r3(clamp(base * (1 + mrBonus(c, h)), -2, 2));

// ── 2) 다시 정리 요청 (직원마다 엇갈린 후보를 한 번에) ─────────────────────
const WHY = { TARO: '차트', DIANA: '돈 흐름', LEVI: '파생' };
export function mrPrompt(who, data) {
  const system = `당신은 ${MX_KO[who]}(${WHY[who]} 애널리스트)의 마지막 정리 담당입니다. 같은 후보에 대해 코드 점수(code)와 처음 Haiku 해석 점수(h, 의견 hv)가 서로 엇갈렸습니다.\n`
    + '코드가 계산한 숫자(x)와 걸린 규칙(hits)을 다시 보고, 두 판단 가운데 숫자가 더 받쳐 주는 쪽을 따져 하나로 정리하세요. 지표를 새로 계산하거나 숫자를 지어내지 마세요.\n'
    + '앞으로 1시간 안에 비용(왕복 약 0.2%)을 빼고 더 오를 코인일수록 높게 줍니다. 코인마다 score(−2~+2, 코드 점수와 같은 척도, 0.25 단위)와 why(한국어 한 줄, 30자 안팎)를 냅니다.\n'
    + '모든 후보에 답하고 market 은 받은 m 그대로 씁니다.';
  const user = `자료(JSON): ${JSON.stringify(data)}`;
  return { system, user };
}
export const MR_SCHEMA = Object.freeze({
  type: 'object', additionalProperties: false, required: ['items'],
  properties: { items: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['market', 'score', 'why'], properties: { market: { type: 'string' }, score: { type: 'number' }, why: { type: 'string' } } } } },
});
// 답 검사: 받은 후보만 · 숫자 · −2~+2 · 0.25 단위 · 한 줄 60자 · 하나도 없으면 null
export function mrParse(j, markets = []) {
  if (!j || typeof j !== 'object' || !Array.isArray(j.items)) return null;
  const ok = new Set(markets), out = {};
  for (const it of j.items) {
    const m = typeof it?.market === 'string' ? it.market.trim() : '';
    if (!ok.has(m) || out[m]) continue;
    const s = num(it.score); if (s == null) continue;
    out[m] = { s: quarter(s), w: short(it.why, 60) };
  }
  return Object.keys(out).length ? out : null;
}
export async function mrAsk(llm, who, data, { live = false, timeoutMs = MRE.timeoutMs } = {}) {
  if (!data?.cands?.length) return { ok: false, why: '후보 없음' };
  const { system, user } = mrPrompt(who, data);
  try {
    const r = await withTimeout(llm.ask({ system, user, schema: MR_SCHEMA, model: MXA.model, effort: MXA.effort, think: MXA.think, maxTokens: MRE.maxTokens, timeoutMs, who, bill: MR_BILL[who], ...(live ? {} : { side: true }) }), timeoutMs + 2e3);
    const map = mrParse(r?.json, data.cands.map(c => c.m));
    return map ? { ok: true, map } : { ok: false, why: '이상한 답' };
  } catch (e) {
    return { ok: false, why: e?.timeout || /시간 초과|timed? ?out/i.test(String(e?.message || '')) ? '시간 초과' : short(e?.message || e || '오류', 40) };
  }
}

// 하루 엇갈림 수 (카드용 · 한국 날짜)
function bumpDis(who, n, now) {
  if (!n) return;
  try { const o = load(MRE.last, {}) || {}, d = kstDay(now), x = o.d === d && o.n && typeof o.n === 'object' ? o.n : {}; x[SHORT[who]] = (+x[SHORT[who]] || 0) + n; save(MRE.last, { d, n: x, at: now }); } catch { /* 숫자만 */ }
}
export function mrDisToday(who, now = Date.now()) { try { const o = load(MRE.last, {}) || {}; return o.d === kstDay(now) ? +o.n?.[SHORT[who]] || 0 : 0; } catch { return 0; } }

// 한 직원: 처음 Haiku 답(r) → 후보마다 합친 점수 { m: { s, b, k: 'agree'|'mid'|'re'|'fb'|'cap'|'none', f?, w? } }
//  base: 그 직원 🤝 해석이 실전이고 답이 실전이면 Haiku 점수(코드 크기로 맞춤 · mxUse 와 같은 셈) · 아니면 코드 점수
export async function mrRun(llm, who, r, rep, ctx = {}, { keyOk = true, now = Date.now(), timeoutMs = MRE.timeoutMs, list = null, st = mrState() } = {}) {
  const live = mrLive(ctx.cfg, who, now, st);
  if (!r?.ok || !r.map || !rep?.items?.length) return { ok: false, why: r?.why || 'Haiku 해석 없음', live };
  let tab = null, baseRep = rep;
  if (r.live && mxLive(ctx.cfg, who, now)) { try { tab = mxMapOf(who, list || preds()); } catch { tab = null; } baseRep = mxApply(rep, r, tab) || rep; }
  const hx = baseRep !== rep;
  const bOf = new Map(baseRep.items.map(i => [i.market, num(i.score) ?? 0]));
  const map = {}, dis = [];
  for (const i of rep.items) {
    const m = i.market; if (typeof m !== 'string') continue;
    const c = num(i.score) ?? 0, b = bOf.get(m) ?? c, h = r.map[m];
    if (!h) { map[m] = { s: b, b, k: 'none' }; continue; }
    const k = mrKind(c, h.s);
    if (k === 'agree') map[m] = { s: mrAgree(b, c, h.s), b, k };
    else { map[m] = { s: b, b, k: k === 'dis' ? 'fb' : 'mid' }; if (k === 'dis') dis.push(m); }
  }
  let re = '';
  if (dis.length) {
    bumpDis(who, 1, now);
    const why = mxSkip({ cfg: ctx.cfg, day: ctx.day, keyOk, now, cost: mxCost(now) + mxFly(), live });
    if (why) { re = 'cap'; for (const m of dis) map[m].k = 'cap'; }
    else {
      const all = mxCompact(who, rep, ctx), ds = new Set(dis);
      const data = { btc: all.btc, cands: all.cands.filter(x => ds.has(x.m)).map(x => ({ ...x, h: r.map[x.m].s, hv: short(r.map[x.m].v, 60) })) };
      mxFlyAdd(MRE.estKRW);
      let a; try { a = await mrAsk(llm, who, data, { live, timeoutMs }); } finally { mxFlyAdd(-MRE.estKRW); }
      re = a.ok ? 're' : 'fb';
      if (a.ok) for (const m of dis) { const f = a.map[m]; if (f) map[m] = { s: r3(hx ? mxScale(tab, f.s) : f.s), b: map[m].b, k: 're', f: f.s, w: f.w }; }
      if (!a.ok) re = `fb:${a.why || '실패'}`;
    }
  }
  return { ok: true, live, map, dis: dis.length, re };
}
// 회의 시작: 처음 Haiku 답(mxP)이 오는 대로 직원마다 이어서 (기다리지 않음) → { TARO: Promise, … } · ⚙ 끔 → null (예전 그대로)
export function mrStart(llm, ctx = {}, mxP = null, reps = {}, { keyOk = false, now = Date.now(), timeoutMs = MRE.timeoutMs } = {}) {
  if (!mxP || mrMode(ctx.cfg) === 'off' || mxMode(ctx.cfg) === 'off') return null;
  const out = {}, st = mrState();
  for (const who of MX_WHO) {
    if (!mxP[who] || !reps[who]?.items?.length) continue;
    if (mrPhase(who, now, st) === 'rest') { out[who] = Promise.resolve({ ok: false, why: `↩ 쉼 ~${md(st[who].until)}`, rest: 1 }); continue; }
    out[who] = Promise.resolve(mxP[who]).then(r => mrRun(llm, who, r, reps[who], ctx, { keyOk, now, timeoutMs, st })).catch(e => ({ ok: false, why: short(e?.message || e, 40) }));
  }
  return Object.keys(out).length ? out : null;
}
export const mrAnyLive = (cfg, ps, now = Date.now(), st = mrState()) => !!ps && Object.keys(ps).some(w => mrLive(cfg, w, now, st));
// ⏱ 나누기: 🟢 실전 직원만 회의가 기다림 (now) · 🧪 연습·↩ 쉼 직원은 기다리지 않고 나중에 기록 (later) · 없으면 null
export function mrSplit(cfg, ps, now = Date.now(), st = mrState()) {
  if (!ps) return { now: null, later: null };
  const a = {}, b = {};
  for (const [w, p] of Object.entries(ps)) { let lv = false; try { lv = mrLive(cfg, w, now, st); } catch { lv = false; } (lv ? a : b)[w] = p; }
  return { now: Object.keys(a).length ? a : null, later: Object.keys(b).length ? b : null };
}
export async function mrDone(ps) {
  if (!ps) return null;
  const ks = Object.keys(ps), vs = await Promise.all(ks.map(k => Promise.resolve(ps[k]).catch(e => ({ ok: false, why: short(e?.message || e, 40) }))));
  return Object.fromEntries(ks.map((k, i) => [k, vs[i]]));
}
// 🟢 실전 직원만: 점수판용 복사본 (합친 점수 · 원래 rep 는 안 건드림) → { TARO?, DIANA?, LEVI?, live: Set }
//  reps: 지금 쓰는 점수 rep (🤝 해석 실전이면 그 결과) · 다르면 바꿈
export function mrUse(cfg, mr, reps = {}, { now = Date.now(), st = mrState() } = {}) {
  const out = { live: new Set() };
  if (!mr || mrMode(cfg) !== 'auto') return out;
  for (const who of MX_WHO) {
    const r = mr[who]; if (!r?.ok || !r.live || !mrLive(cfg, who, now, st) || !reps[who]?.items) continue;
    let k = 0;
    const items = reps[who].items.map(i => { const x = r.map?.[i.market]; if (!x || !fin(x.s)) return i; k++; return { ...i, score: x.s, ...(x.k === 're' && x.w ? { view: x.w } : {}), mr: 1 }; });
    out.live.add(who);
    if (k) out[who] = { ...reps[who], items, mr: 1 };
  }
  return out;
}
// 점수판 기록: 합친 점수 MCT·MCD·MCL · 실전 표시 MRU · 실전이면 재윤·헌재 칸은 코드 점수 그대로 (짝 · 성적표 · 환산표가 코드로 배움)
export function mrParts(board, mr, code = {}, live = new Set(), { rec = true } = {}) {
  if (!mr) return;
  const sc = (r, m) => num((r?.items || []).find(i => i.market === m)?.score) ?? 0;
  for (const b of board || []) {
    if (!b?.parts) continue;
    let u = 0;
    for (const who of MX_WHO) {
      const x = mr[who]?.ok ? mr[who].map?.[b.market] : null;
      if (x && rec && fin(x.s)) b.parts[MR_PART[who]] = x.s;
      if (live.has(who) && x) { u |= MX_BIT[who]; if (who !== 'TARO' && code[who]) b.parts[who] = sc(code[who], b.market); }
    }
    if (u) b.parts.MRU = u;
  }
}
export const mrKeep = mr => (mr ? Object.fromEntries(Object.entries(mr).filter(([, r]) => r?.ok && r.map).map(([k, r]) => [k, { ok: true, live: !!r.live, map: Object.fromEntries(Object.entries(r.map).map(([m, x]) => [m, { s: x.s, k: x.k }])) }])) : null);
// 🧪 연습: 답이 오면 점수판·이미 적힌 기록에 MCT·MCD·MCL 를 나중에 붙임 (mixa mxLateRec 와 같은 줄 찾기)
let pend = null;
export const mrPending = () => pend;
export function mrLateRec(board, mr, t0 = 0) {
  if (!mr || !board?.length) return 0;
  mrParts(board, mr);
  const ms = new Set(board.map(b => b?.market)), at0 = fin(t0) ? t0 : 0;
  let n = 0;
  try {
    const L = load('preds', []);
    if (!Array.isArray(L)) return 0;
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
      for (const who of MX_WHO) { const x = mr[who]?.ok ? mr[who].map?.[p.market] : null; if (x && fin(x.s)) { p.parts[MR_PART[who]] = x.s; n++; } }
    }
    if (n) save('preds', L);
  } catch { /* 기록만 */ }
  return n;
}
export function mrLater(ps, board, t0, show = null) {
  if (!ps) return null;
  const p = mrDone(ps).then(m => { try { show?.(m); } catch { /* 말만 */ } try { mrLateRec(board, m, t0); } catch { /* 기록만 */ } return m; }).catch(() => null);
  pend = p;
  return p;
}
// 회의 기록 한 줄 (엇갈림이 있을 때만): "🤝 합의·재정리 (🧪 연습): 엇갈림 2개 → 비트 코드 +1 · Haiku −1 → +0.5 거래대금이 받쳐 줌"
export function mrSay(who, r, ctx = {}) {
  if (!r?.ok || !r.dis) return '';
  const tag = r.live ? '🟢 실전 · 점수판에 씀' : '🧪 연습 · 기록만';
  if (r.re === 'cap') return `🤝 합의·재정리 (${tag}): 엇갈림 ${r.dis}개 · 오늘 한도라 다시 안 물음 → 지금 점수`;
  if (String(r.re).startsWith('fb')) return `🤝 합의·재정리 (${tag}): 엇갈림 ${r.dis}개 · 다시 정리 못 함 (${String(r.re).slice(3) || '실패'}) → 지금 점수`;
  const nm = m => (ctx.snap?.picks || []).find(p => p.market === m)?.name || String(m).replace(/^KRW-/, '');
  const xs = Object.entries(r.map).filter(([, x]) => x.k === 're').slice(0, 3).map(([m, x]) => `${nm(m)} ${sg(x.b)} → ${sg(x.s)} ${x.w || ''}`.trim());
  return `🤝 합의·재정리 (${tag}): 엇갈림 ${r.dis}개 다시 정리 · ${xs.join(' · ') || '답 없음'}`;
}

// ── 3) 짝 기록 · 증명 ────────────────────────────────────────────────
// 지금 쓰는 점수 (기록에서): 🤝 해석 실전 표시(MXU)가 있으면 Haiku 점수 · 아니면 코드 점수
const baseOf = (who, parts) => ((+parts.MXU & MX_BIT[who]) && num(parts[MX_PART[who]]) != null ? num(parts[MX_PART[who]]) : num(parts[MX_CODE[who]]));
export function mrPairs(who, list = preds()) {
  const ck = MR_PART[who], g = new Map();
  for (const p of list || []) {
    if (!isEvidenceTeam(p) || !p.parts || !fin(p.xr)) continue;
    const h = num(p.parts[ck]), c = baseOf(who, p.parts);
    if (h == null || c == null) continue;
    if (!g.has(p.at)) g.set(p.at, []);
    g.get(p.at).push({ m: p.market, y: +p.xr, h, c });
  }
  return [...g].filter(([, rows]) => rows.length >= 2).map(([at, rows]) => ({ at, rows })).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}
export function mrEvidence(who, list = preds(), { from = 0, until = Infinity, last = 0 } = {}) {
  let P = mrPairs(who, list).filter(g => { const t = Date.parse(g.at); return fin(t) && t >= (from || 0) && t < until; });
  if (last > 0) P = P.slice(-last);
  const G = P.map(g => {
    const my = mean(g.rows.map(r => r.y)), mh = mean(g.rows.map(r => r.h)), mc = mean(g.rows.map(r => r.c));
    return { at: g.at, rows: g.rows.map(r => ({ y: r.y - my, h: r.h - mh, c: r.c - mc })) };
  });
  const all = G.flatMap(g => g.rows), sH = rms(all.map(r => r.h)), sC = rms(all.map(r => r.c));
  const skill = (rows, k, s) => (s > 1e-9 ? mean(rows.map(r => (r[k] / s) * r.y)) : 0);
  const meets = G.map(g => ({ at: g.at, d: r3(skill(g.rows, 'h', sH) - skill(g.rows, 'c', sC)) }));
  const s = meetStat(meets, MRE.blockH);
  return { n: meets.length, blocks: s.m, mean: s.mean, t: s.t, h1: s.h1, h2: s.h2 };
}
export const mrPass = ev => !!ev && ev.n >= MRE.minN && ev.blocks >= MRE.minB && ev.mean > 0 && ev.t > MRE.t && ev.h1 > 0 && ev.h2 > 0;
export const mrBad = ev => !!ev && ev.n >= MRE.revN && ev.blocks >= MRE.revB && ev.mean < 0 && ev.t < MRE.revT;
// 🔁 점검 (회의마다 · 바뀌면 { say: [{ who, text }] })
export function mrTick(cfg, list = null, now = Date.now()) {
  const mode = mrMode(cfg);
  if (mode === 'off') return null;
  let st = mrState(), dirty = false, L = null;
  const ls = () => { if (L) return L; try { L = typeof list === 'function' ? list() : list || preds(); } catch { L = []; } return L; };
  const say = [];
  for (const who of MX_WHO) {
    const s = st[who] || {}, nm = `${MX_ICON[who]} ${MX_KO[who]}`;
    if (s.ph === 'rest') {
      if (fin(s.until) && now < s.until) continue;
      st = { ...st, [who]: { ph: 'shadow', from: fin(s.until) ? s.until : now } }; dirty = true;
      say.push({ who, text: `🤝 ${nm} 합의·재정리: 3일 쉼 끝 → 다시 🧪 연습 (그 뒤 회의만 셈)` });
      continue;
    }
    if (mode !== 'auto') continue;
    if (s.ph === 'live') {
      const ev = mrEvidence(who, ls(), { from: fin(s.at) ? s.at : 0, last: MRE.revLast });
      if (!mrBad(ev)) continue;
      const until = now + MRE.offDays * 86400e3;
      st = { ...st, [who]: { ph: 'rest', until, offAt: now, n: ev.n, mean: ev.mean, t: ev.t } }; dirty = true;
      say.push({ who, text: `↩ 🤝 ${nm} 합의·재정리: 실전 뒤 짝 회의 ${ev.n}번 (${ev.blocks}칸) 평균 ${sg(ev.mean)} · t ${ev.t} → ${MRE.offDays}일 지금 점수 (${md(until)} 뒤 다시 연습)` });
      continue;
    }
    const ev = mrEvidence(who, ls(), { from: fin(s.from) ? s.from : 0 });
    if (!mrPass(ev)) continue;
    if (!refOk(`mixre:${who}`, { t: ev.t, df: ev.blocks - 1, n: ev.n, h: [ev.h1, ev.h2] }, { ko: `🤝 ${MX_KO[who]} 합의·재정리`, now })) continue; // 🧮 심판 보류 → 연습 그대로
    st = { ...st, [who]: { ph: 'live', at: now, from: s.from ?? null, n: ev.n, mean: ev.mean, t: ev.t } }; dirty = true;
    say.push({ who, text: `🟢 🤝 ${nm} 합의·재정리가 지금 점수보다 잘 골라 실전 (짝 회의 ${ev.n}번 · ${ev.blocks}칸 · 평균 ${sg(ev.mean)} · t ${ev.t} · 앞뒤 절반 모두 +) → 점수판에 합친 점수` });
  }
  if (dirty) save(MRE.st, st);
  return say.length ? { say } : null;
}

// ── ☁️ 서버 → 폰 (작게) · 🤝 카드 두 번째 줄 ───────────────────────────
// 💸 그 직원 합의·재정리 장부 오늘 비용
export function mrCost(now = Date.now(), who = 'TARO') { try { return +(load('aicost', {})?.[kstDay(now)] || {})[MR_BILL[who]] || 0; } catch { return 0; } }
let memo = { at: 0, v: null };
export function mrSlim(cfg, now = Date.now(), { list = null, force = false } = {}) {
  if (!force && memo.v && now - memo.at < MRE.memoMs && memo.mode === mrMode(cfg)) return memo.v;
  const st = mrState(), s = {};
  let L = null; const ls = () => { if (L) return L; try { L = list || preds(); } catch { L = []; } return L; };
  for (const who of MX_WHO) {
    const ph = mrPhase(who, now, st), x = st[who] || {};
    let ev = { n: 0, blocks: 0, mean: null, t: null };
    try { ev = ph === 'live' ? mrEvidence(who, ls(), { from: fin(x.at) ? x.at : 0, last: MRE.revLast }) : ph === 'shadow' ? mrEvidence(who, ls(), { from: fin(x.from) ? x.from : 0 }) : ev; } catch { /* 숫자만 */ }
    s[SHORT[who]] = { p: ph, n: ev.n || 0, b: ev.blocks || 0, ...(fin(ev.mean) ? { a: ev.mean } : {}), ...(fin(ev.t) ? { t: ev.t } : {}), ...(ph === 'rest' ? { u: x.until } : {}), x: mrDisToday(who, now), c: Math.round(mrCost(now, who)) };
  }
  const v = { m: mrMode(cfg), s };
  memo = { at: now, v, mode: mrMode(cfg) };
  return v;
}
export const mrMemoReset = () => { memo = { at: 0, v: null }; };
export function mrIn(M) {
  if (!M || typeof M !== 'object') return null;
  const s = {}, n0 = v => Math.max(0, Math.round(+v || 0));
  for (const k of ['T', 'D', 'L']) {
    const x = M.s?.[k]; if (!x || typeof x !== 'object') continue;
    s[k] = { p: ['shadow', 'live', 'rest'].includes(x.p) ? x.p : 'shadow', n: n0(x.n), b: n0(x.b), ...(x.a !== null && fin(+x.a) ? { a: +x.a } : {}), ...(x.t !== null && fin(+x.t) ? { t: +x.t } : {}), ...(x.u !== null && fin(+x.u) ? { u: +x.u } : {}), x: n0(x.x), c: n0(x.c) };
  }
  return { m: ['auto', 'shadow', 'off'].includes(M.m) ? M.m : 'auto', s };
}
const stTxt = (x, mode) => {
  if (x?.p === 'rest') return `↩ 쉼 ~${fin(x.u) ? md(x.u) : '—'} (지금 점수)`;
  if (x?.p === 'live') return mode === 'auto' ? `🟢 실전 ${x.n}번` : `🟢 증명됨 · ⚙ 연습만`;
  return `🧪 연습 ${x?.n || 0}/${MRE.minN}`;
};
// 직원마다 "합의·재정리: 상태 n/30 · 평균 · t · 엇갈림 n회 · 오늘 ₩" (⚙ 끔이면 한 줄 끔)
export function mrRows(cfg, now = Date.now(), sv = null) {
  try {
    const mode = sv ? mrIn(sv)?.m || mrMode(cfg) : mrMode(cfg);
    if (mrMode(cfg) === 'off') return Object.fromEntries(MX_WHO.map(w => [w, '합의·재정리: ⚙ 끔 (예전 그대로)']));
    const S = sv ? mrIn(sv) : mrSlim(cfg, now);
    if (!S) return null;
    return Object.fromEntries(MX_WHO.map(w => { const x = S.s[SHORT[w]] || { p: 'shadow', n: 0 }; return [w, `합의·재정리: ${stTxt(x, mode)} · 평균 ${sg(x.a)} · t ${x.t ?? '—'} · 엇갈림 ${x.x || 0}회 · 오늘 ₩${(x.c || 0).toLocaleString()}`]; }));
  } catch { return null; }
}
