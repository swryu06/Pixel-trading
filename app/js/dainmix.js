// 📝 v228.102 다인 코드+하이쿠 같이 쓰기 (대표님 결정: "다인 코드+하이쿠 같이 쓰기")
//  ⚙ dainMix: 'auto'(기본 · 그림자 → 증명 → 🧮 심판 → 실전) · 'shadow'(기록만) · 'off'(예전 그대로 · 칸 없는 옛 설정 조각도 'off')
//  ⚙ dainHk 가 'off'(또는 dainAi 켬)면 이 길은 아무것도 안 함 (Haiku 계획이 없음)
//  1) 회의마다 코드 계획(dainPlanCode)과 Haiku 계획(dainhk 그림자 · 또는 실전)을 같이 봄
//  2) 비슷함 = 결정이 같고 · 손절% · 목표% · 크기가 서로 30% 안 (상대 차이) → 섞은 계획 = 손절%·목표%·크기 중간값 (결정 그대로 · 확신 평균)
//     → 그 뒤 예전 안전장치 그대로 (dainPlanOf: 최소 손절 · 목표 ≥ 비용 바닥 · 크기 범위 → 리스크 팀·민호 크기 컷 · 승우)
//  3) 다름 → Haiku 한 번 더 (회의마다 묶어서 한 번) · 두 계획 + 이유 + 핵심 숫자 → { decision, stop_pct, target_pct, size_mult, why } 엄격한 JSON
//     검사·조임 · 20초 · 실패하면 지금 실전 계획 그대로
//  4) 그림자: 섞은/다시 정리한 계획을 dainHkLog 같은 줄에 (x · xk · xw) · 같은 채점(같은 진입 · 같은 봉 · 미래 안 봄 · dainhk dhSim)
//     증명 (지금 실전 계획과 비교): 20쌍↑ · 평균 더 높음 · 결과 다른 쌍에서 55%↑ 이김 · 짝 차이 t > 1 · 앞·뒤 절반 모두 + → 🧮 심판 → 실전
//     실전: 회의가 섞은/다시 정리한 계획을 씀 (다시 정리는 실전일 때만 최대 20초 기다림)
//     되돌림: 실전 최근 15번 실제 거래 합 < 같은 창 예전 실전 계획 그림자 합 → 3일 쉼 → 그 뒤 쌍만 다시 셈
//  5) 비용: 다인 Haiku 장부(INSPH · 하루 1,000원)를 같이 씀 · 부르기 전에 예상 비용을 잡음 · 넘으면 안 부름 ('cap' 기록)
import { refOk } from './labrf.js'; // 🧮 증명 심판
import { load, save } from './store.js';
import { DH, dhMode, dhLog, dhCost, dhSkip, dhLive, dhPlan, dhDay, dhSim, dhWindow, dhBars, dhScoreRow } from './dainhk.js';

export const DX = Object.freeze({
  st: 'dainMixSt', sim: 0.3, timeoutMs: 20e3, estKRW: 4, batchMs: 1500, maxItems: 6,
  minPairs: 20, winPct: 55, t: 1, revN: 15, offDays: 3,
  model: 'claude-haiku-5-5', effort: 'medium', think: 'adaptive', maxTokens: 4000,
  stopLo: 0.1, stopHi: 10, tgtHi: 30, sizeLo: 0.25, sizeHi: 1,
});
const fin = Number.isFinite;
// ⏱ 시간 초과 (dainplan.js 와 같은 모양 · 그 파일은 안 불러옴: journal → 이 파일 순환 피함)
function withTimeout(p, ms) {
  let t = null;
  const to = new Promise((_, rej) => { t = setTimeout(() => rej(Object.assign(new Error(`시간 초과 (${Math.round(ms / 1000)}초)`), { timeout: true })), ms); });
  return Promise.race([Promise.resolve(p).finally(() => clearTimeout(t)), to]).finally(() => clearTimeout(t));
}
const r2 = x => +(+x).toFixed(2);
const r3 = x => +(+x).toFixed(3);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const short = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const md = ms => new Date(ms + 9 * 3600e3).toISOString().slice(5, 10).replace('-', '/');
const pc = v => (fin(v) ? `${v > 0 ? '+' : ''}${v}%` : '—');

// ⚙ 모드 ('off' 면 예전 그대로 · 다인 Haiku 계획이 꺼져 있으면 늘 'off')
export function dxMode(cfg) {
  const m = dhMode(cfg);
  if (m === 'off' || m === 'ai') return 'off';
  return ['auto', 'shadow'].includes(cfg?.dainMix) ? cfg.dainMix : 'off';
}
export const dxState = () => { try { const s = load(DX.st, {}); return s && typeof s === 'object' && !Array.isArray(s) ? s : {}; } catch { return {}; } };
export function dxPhase(st = dxState(), now = Date.now()) {
  if (st.ph === 'rest' && fin(st.until) && now < st.until) return 'rest';
  return st.ph === 'live' ? 'live' : 'shadow';
}
export const dxLive = (cfg, now = Date.now(), st = dxState()) => dxMode(cfg) === 'auto' && dxPhase(st, now) === 'live';

// ── 1) 계획 → % (진입 기준: 대기는 대기 값 · 아니면 회의 가격) ─────────────────────
export function dxPct(p, px) {
  if (!p || !(px > 0) || !['BUY', 'HOLD', 'WAIT'].includes(p.d)) return null;
  const ref = p.d === 'WAIT' && +p.e > 0 ? +p.e : px, s = +p.s, t = +p.t;
  const sp = s > 0 && s < ref ? (1 - s / ref) * 100 : null, tp = t > ref ? (t / ref - 1) * 100 : null;
  return { d: p.d, sp, tp, z: fin(+p.z) && +p.z > 0 ? +p.z : 1, f: p.f != null && fin(+p.f) ? +p.f : null, e: p.d === 'WAIT' && +p.e > 0 ? +p.e : null };
}
export const dxRel = (a, b) => (a === b ? 0 : Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b)));
// 비슷한가: 결정이 같고 · 손절%·목표%·크기가 서로 30% 안 (관망끼리는 숫자를 안 봄)
export function dxSimilar(c, h, px) {
  const a = dxPct(c, px), b = dxPct(h, px);
  if (!a || !b || a.d !== b.d) return false;
  if (a.d === 'HOLD') return true;
  if (![a.sp, a.tp, b.sp, b.tp].every(fin)) return false;
  const ok = (x, y) => dxRel(x, y) <= DX.sim + 1e-9; // 경계 30% 는 비슷 (소수 오차)
  return ok(a.sp, b.sp) && ok(a.tp, b.tp) && ok(a.z, b.z);
}
// 중간값 → dainPlanOf 가 읽는 답 모양 (가격 · 원)
export function dxMid(c, h, px) {
  const a = dxPct(c, px), b = dxPct(h, px);
  if (!a || !b || a.d !== b.d) return null;
  const e = a.d === 'WAIT' ? (a.e && b.e ? (a.e + b.e) / 2 : a.e || b.e) : px, ref = e > 0 ? e : px;
  const mid = (x, y) => (fin(x) && fin(y) ? (x + y) / 2 : fin(x) ? x : fin(y) ? y : null);
  const sp = mid(a.sp, b.sp), tp = mid(a.tp, b.tp), z = (a.z + b.z) / 2, f = fin(a.f) && fin(b.f) ? Math.round((a.f + b.f) / 2) : fin(a.f) ? a.f : b.f;
  return { decision: a.d, ...(a.d === 'WAIT' && e > 0 ? { entry: e } : {}), ...(fin(sp) ? { stop: ref * (1 - sp / 100) } : {}), ...(fin(tp) ? { target: ref * (1 + tp / 100) } : {}), size: r3(z), ...(fin(f) ? { confidence: f } : {}), sp: fin(sp) ? r3(sp) : null, tp: fin(tp) ? r3(tp) : null };
}

// ── 2) 다시 정리 (Haiku 한 번 · 회의마다 묶음) ─────────────────────────────
export const DX_SCHEMA = Object.freeze({
  type: 'object', additionalProperties: false, required: ['plans'],
  properties: { plans: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['m', 'decision', 'stop_pct', 'target_pct', 'size_mult', 'why'],
    properties: { m: { type: 'string' }, decision: { type: 'string', enum: ['BUY', 'HOLD', 'WAIT'] }, stop_pct: { type: 'number' }, target_pct: { type: 'number' }, size_mult: { type: 'number' }, why: { type: 'string' } } } } },
});
const side = (p, px, why) => { const q = dxPct(p, px) || {}; return { decision: q.d || 'HOLD', stop_pct: fin(q.sp) ? r2(q.sp) : null, target_pct: fin(q.tp) ? r2(q.tp) : null, size: fin(q.z) ? q.z : 1, ...(q.e ? { wait_price: q.e } : {}), ...(fin(q.f) ? { confidence: q.f } : {}), why: short(why, 200) }; };
export function dxPrompt(items) {
  const system = '당신은 코인 매매 계획 담당 다인입니다. 같은 후보에 대해 코드 계획과 Haiku 계획이 서로 다릅니다. 두 계획과 각자의 이유, 핵심 숫자를 보고 하나의 최종 계획으로 정리하세요. '
    + '새 가격을 지어내지 말고 두 계획의 숫자 사이(또는 근거가 분명한 쪽)에서 고르세요. stop_pct 는 진입보다 아래 손절 폭(%), target_pct 는 진입보다 위 목표 폭(%)이며 왕복 비용보다 커야 합니다. '
    + `size_mult 는 ${DX.sizeLo}~${DX.sizeHi}. decision 은 BUY · HOLD · WAIT 중 하나. why 는 한 줄 한국어. 후보마다 m 을 그대로 돌려주세요. JSON 만.`;
  const user = JSON.stringify({ items: items.map(it => ({ m: it.m, name: short(it.name, 16), px: it.px, round_trip_cost_pct: fin(+it.rt) ? +it.rt : null, code: side(it.c, it.px, it.cw), haiku: side(it.h, it.px, it.hw) })) });
  return { system, user };
}
// 답 검사 · 조임 → { [m]: { decision, sp, tp, z, why } } (이상한 칸은 그 후보만 버림)
export function dxParse(j, items = []) {
  const ok = new Map(items.map(it => [it.m, it])), out = {};
  for (const p of Array.isArray(j?.plans) ? j.plans : []) {
    const it = ok.get(p?.m); if (!it || out[p.m]) continue;
    if (!['BUY', 'HOLD', 'WAIT'].includes(p.decision)) continue;
    // 🛡 결정은 두 계획 중 하나만 (둘 다 안 산다는데 BUY · 아무도 안 낸 WAIT 를 새로 만들지 않음)
    const a = dxPct(it.c, it.px), b = dxPct(it.h, it.px), allow = [a?.d, b?.d].filter(Boolean);
    if (!allow.includes(p.decision)) continue;
    let sp = +p.stop_pct, tp = +p.target_pct, z = +p.size_mult;
    if (p.decision === 'HOLD') { // 관망은 숫자를 안 씀 (채점 0) → 0·빈 칸이면 코드 계획 숫자
      if (!(fin(sp) && sp > 0)) sp = fin(a?.sp) ? a.sp : fin(b?.sp) ? b.sp : 1;
      if (!(fin(tp) && tp > 0)) tp = fin(a?.tp) ? a.tp : fin(b?.tp) ? b.tp : 2;
      if (!(fin(z) && z > 0)) z = 1;
    }
    if (!fin(sp) || !fin(tp) || !fin(z) || sp <= 0 || tp <= 0 || z <= 0) continue;
    if (sp > DX.stopHi * 3 || tp > DX.tgtHi * 3 || z > 100) continue; // 말이 안 되는 숫자
    const zz = z > 1 && z <= 100 && z / 100 <= 1 ? z / 100 : z; // 50 → ×0.5
    out[p.m] = { decision: p.decision, sp: r3(Math.min(DX.stopHi, Math.max(DX.stopLo, sp))), tp: r3(Math.min(DX.tgtHi, tp)), z: r3(Math.min(DX.sizeHi, Math.max(DX.sizeLo, zz))), why: short(p.why, 80) };
  }
  return out;
}
// 정리 답 → dainPlanOf 가 읽는 답 모양
export function dxJ(r, it) {
  if (!r || !it) return null;
  const a = dxPct(it.c, it.px) || {}, b = dxPct(it.h, it.px) || {};
  const e = r.decision === 'WAIT' ? (b.e && a.e ? (a.e + b.e) / 2 : b.e || a.e || null) : it.px, ref = e > 0 ? e : it.px;
  const f = fin(a.f) && fin(b.f) ? Math.round((a.f + b.f) / 2) : fin(b.f) ? b.f : a.f;
  return { decision: r.decision, ...(r.decision === 'WAIT' && e > 0 ? { entry: e } : {}), stop: ref * (1 - r.sp / 100), target: ref * (1 + r.tp / 100), size: r.z, ...(fin(f) ? { confidence: f } : {}), sp: r.sp, tp: r.tp, why: r.why };
}

// 💸 오늘 이 길이 쓴 돈 (dainMixSt.c · 예상 또는 실제) · 날아가는 몫
let flyKRW = 0, tune = { batchMs: DX.batchMs, timeoutMs: DX.timeoutMs };
export function dxTune(o = {}) { tune = { ...tune, ...o }; flyKRW = 0; Q.clear(); }
export function dxCostToday(now = Date.now(), st = dxState()) { return st.c?.d === dhDay(now) ? +st.c.k || 0 : 0; }
function addCost(krw, now) { try { const st = dxState(), d = dhDay(now), k = (st.c?.d === d ? +st.c.k || 0 : 0) + krw; save(DX.st, { ...st, c: { d, k: r2(k) } }); } catch { /* 기록만 */ } }
function cntAdd(k) { try { const st = dxState(); save(DX.st, { ...st, cnt: { ...(st.cnt || {}), [k]: (+st.cnt?.[k] || 0) + 1 } }); } catch { /* 기록만 */ } }
// 안 부를 이유 ('' 이면 부름 · 'cap' 이면 한도)
export function dxSkip({ cfg, day = {}, keyOk = false, now = Date.now(), live = false } = {}) {
  const why = dhSkip({ cfg, day, keyOk, now, cost: dhCost(now) + flyKRW + DX.estKRW, live });
  return why && /원 다 씀$/.test(why) && !/예산/.test(why) ? 'cap' : why;
}

// 묶음 (회의 번호마다): 그림자는 잠깐 모아 한 번 · 실전은 바로 (같은 회의에 모인 것도 같이)
const Q = new Map();
// 🛡 어떤 오류도 회의를 멈추지 않음: 답 못 받은 후보는 'err' 로 풀어 줌 (실전 회의가 영원히 안 기다리게)
async function flush(key) {
  const b = Q.get(key); if (!b) return;
  try { await flush0(key, b); } catch (e) { for (const it of b.items) { try { it.res({ k: 'err', why: short(e?.message || e || '오류', 40) }); } catch { /* 이미 풀림 */ } } }
}
async function flush0(key, b) {
  Q.delete(key); if (b.timer) clearTimeout(b.timer);
  const items = b.items.slice(0, DX.maxItems), rest = b.items.slice(DX.maxItems);
  for (const it of rest) it.res({ k: 'skip', why: '한 회의 후보가 너무 많음' });
  const o = b.o, now = o.now ?? Date.now(), live = items.some(it => it.live);
  const why = dxSkip({ cfg: o.cfg, day: o.day, keyOk: o.keyOk, now, live });
  if (why) { for (const it of items) it.res(why === 'cap' ? { k: 'cap', why: `오늘 ${DH.capKRW.toLocaleString()}원 다 씀` } : { k: 'skip', why }); return; }
  flyKRW += DX.estKRW;
  let back = false; const done = () => { if (!back) { back = true; flyKRW = Math.max(0, flyKRW - DX.estKRW); } };
  try {
    const { system, user } = dxPrompt(items);
    const r = await withTimeout(o.llm.ask({ system, user, schema: DX_SCHEMA, model: DX.model, effort: DX.effort, think: DX.think, maxTokens: DX.maxTokens, timeoutMs: tune.timeoutMs, who: 'INSP', bill: DH.who, ...(live ? {} : { side: true }) }), tune.timeoutMs);
    done(); addCost(+r?.usd > 0 ? +r.usd * (+o.cfg?.usdKrw || 1450) : DX.estKRW, now);
    const map = dxParse(r?.json, items);
    for (const it of items) { const x = map[it.m]; it.res(x ? { k: 're', j: dxJ(x, it), why: x.why } : { k: 'err', why: '이상한 답' }); }
  } catch (e) {
    done(); if (+e?.usd > 0) addCost(+e.usd * (+o.cfg?.usdKrw || 1450), now);
    const w = e?.timeout ? '시간 초과' : short(e?.message || e || '오류', 40);
    for (const it of items) it.res({ k: 'err', why: w });
  }
}
export function dxQueue(it, o = {}) {
  return new Promise(res => {
    const key = `${it.mno || 0}`;
    let b = Q.get(key);
    if (!b) { b = { items: [], o, timer: null }; Q.set(key, b); }
    b.items.push({ ...it, res });
    if (it.live || tune.batchMs <= 0) { flush(key); return; }
    if (!b.timer) b.timer = setTimeout(() => flush(key), tune.batchMs);
  });
}

// ── 3) 정하기: 비슷하면 중간값 · 다르면 다시 정리 · clampJ = 예전 안전장치 (dainPlanOf) ──
//  it: { m, name, mno, px, rt, c, h (dhPlan 모양), cw, hw (이유) } · → { k: 'mid'|'re'|'cap'|'err'|'skip', d?, why? }
export async function dxDecide(it, { llm, cfg, day, keyOk, live = false, now = Date.now(), clampJ } = {}) {
  if (dxMode(cfg) === 'off' || !it?.c || !it?.h || it.h.err) return { k: 'skip', why: '두 계획 없음' };
  const fix = j => { try { const d = clampJ ? clampJ(j) : null; return d?.ok ? d : null; } catch { return null; } };
  if (dxSimilar(it.c, it.h, it.px)) {
    const j = dxMid(it.c, it.h, it.px), d = j && fix(j);
    return d ? { k: 'mid', d, j } : { k: 'err', why: '중간값 계산 못 함' };
  }
  if (!llm?.ask) return { k: 'skip', why: '키 없음' };
  const r = await dxQueue({ ...it, live }, { llm, cfg, day, keyOk, now });
  if (r.k !== 're') return r;
  const d = fix(r.j);
  return d ? { k: 're', d, j: r.j, why: r.why } : { k: 'err', why: '정리 답이 안전장치에 안 맞음' };
}
// 기록 칸 (dainHkLog 같은 줄): x 섞은 계획 · xk 종류 · xw 이유
export const dxRec = r => (r?.d ? { x: dhPlan(r.d), xk: r.k, ...(r.why ? { xw: short(r.why, 60) } : {}) } : { xk: r?.k || 'err', ...(r?.why ? { xw: short(r.why, 40) } : {}) });
export function dxFill(id, patch) {
  try {
    const a = dhLog(), r = a.find(x => x.id === id); if (!r || !patch) return false;
    Object.assign(r, patch); save(DH.log, a.slice(-DH.keep));
    if (patch.xk === 'mid' || patch.xk === 're' || patch.xk === 'cap') cntAdd(patch.xk);
    return true;
  } catch { return false; }
}
// 회의 줄 (실전일 때)
export function dxSay(r, name = '') {
  if (!r) return '';
  const d = r.d, nums = d ? `${d.decision} · 손절 −${d.sp}% · 목표 +${d.tp}% · 크기 ×${d.size}` : '';
  if (r.k === 'mid') return `📝 다인${name ? ` ${name}` : ''}: 코드·하이쿠 비슷 → 중간값 (${nums})`;
  if (r.k === 're') return `📝 다인${name ? ` ${name}` : ''}: 코드·하이쿠 다름 → 다시 정리: ${nums}${r.why ? ` · ${short(r.why, 60)}` : ''}`;
  return `📝 다인${name ? ` ${name}` : ''}: 코드·하이쿠 같이 못 씀 (${r.k === 'cap' ? `오늘 ${DH.capKRW.toLocaleString()}원 다 씀` : r.why || '오류'}) → 지금 계획 그대로`;
}

// 📈 채점 (dainhk 채점 바로 뒤 · journal scorePredictions): 코드·Haiku 쌍이 채점된 줄만 · 같은 창(dhWindow) · 같은 봉(dhBars) · 같은 시뮬(dhSim)
//  dhScoreRow 가 그 봉으로 코드·Haiku 를 다시 돌려 이미 적힌 점수와 같을 때만 적음 (같은 진입·같은 봉 확인 · 미래 안 봄)
export function dxScoreRow(row, cs, win) {
  if (!row?.x || row.x.err || !row.sc || !win) return null;
  const k = dhScoreRow(row, cs, win); if (!k || k.cr !== row.sc.cr || k.hr !== row.sc.hr) return null;
  const x = dhSim(row.x, row.px, dhBars(cs, row.at, win.end));
  return fin(x) ? x : null;
}
const kstMs = s => Date.parse(String(s).replace(' ', 'T') + '+09:00');
export async function dxScore(api, trades = [], now = Date.now(), held = []) {
  const due = dhLog().filter(r => r?.sc && fin(r.sc.cr) && r.sc.xr === undefined && r.x && !r.x.err);
  if (!due.length) return 0;
  const byM = {}, out = {};
  for (const r of due) { const w = dhWindow(r, trades, now, held); if (w) (byM[r.m] ||= []).push([r, w]); }
  for (const [m, list] of Object.entries(byM)) {
    let cs; try { cs = (await api.candles(m, 5, 200)).map(k => ({ t: kstMs(k.candle_date_time_kst), open: +k.opening_price, high: +k.high_price, low: +k.low_price, close: +k.trade_price })); } catch { continue; }
    for (const [r, w] of list) { const x = dxScoreRow(r, cs, w); if (x != null) out[r.id] = x; }
  }
  const b = dhLog(); let n = 0;
  for (const r of b) {
    if (!r?.sc || r.sc.xr !== undefined || !r.x) continue;
    if (out[r.id] !== undefined) { r.sc.xr = out[r.id]; n++; } else if (now - r.at > (DH.maxAgeH + 1) * 3600e3) r.sc.xr = null;
  }
  save(DH.log, b.slice(-DH.keep));
  return n;
}

// ── 4) 성적 · 증명 · 되돌림 ───────────────────────────────────────────────
const bkOf = (r, base) => (base === 'lb' ? (r.lb === 'hk' ? 'hr' : 'cr') : base);
//  base: 'cr' 코드 · 'hr' Haiku · 'lb' 줄마다 그때 실전이던 계획
export function dxStats(log = dhLog(), { from = 0, base = 'cr' } = {}) {
  const S = log.filter(r => r?.sc && fin(r.sc.xr) && fin(r.sc[bkOf(r, base)]) && r.at >= (from || 0)).sort((a, b) => a.at - b.at);
  const D = S.map(r => r.sc.xr - r.sc[bkOf(r, base)]), n = S.length;
  const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
  const md0 = mean(D), sd = n > 1 ? Math.sqrt(D.reduce((s, x) => s + (x - md0) ** 2, 0) / (n - 1)) : 0;
  const diff = D.filter(x => Math.abs(x) > 1e-6), win = diff.filter(x => x > 0).length, k = Math.floor(n / 2);
  const kinds = log.filter(r => r?.xk && r.at >= (from || 0));
  return {
    n, x: n ? r3(mean(S.map(r => r.sc.xr))) : null, b: n ? r3(mean(S.map(r => r.sc[bkOf(r, base)]))) : null,
    diff: diff.length, win, winPct: diff.length ? Math.round(win / diff.length * 100) : null,
    t: n > 1 && sd > 0 ? r2(md0 / (sd / Math.sqrt(n))) : n > 1 && md0 > 0 ? 99 : 0,
    h1: n >= 2 ? r3(mean(D.slice(0, k))) : null, h2: n >= 2 ? r3(mean(D.slice(k))) : null,
    sim: kinds.filter(r => r.xk === 'mid').length, re: kinds.filter(r => r.xk === 're').length, cap: kinds.filter(r => r.xk === 'cap').length,
  };
}
export const dxPass = g => !!g && g.n >= DX.minPairs && fin(g.x) && fin(g.b) && g.x > g.b && g.diff > 0 && g.win / g.diff >= DX.winPct / 100 && g.t > DX.t && g.h1 > 0 && g.h2 > 0;
// 실전 뒤 섞은 계획으로 실제 산 최근 15번 vs 같은 창 예전 실전 계획 그림자
export function dxRevert(log = dhLog(), from = 0) {
  const T = log.filter(r => r?.sc && r.live === 'mix' && r.sc.real && fin(r.sc.xr) && fin(r.sc[bkOf(r, 'lb')]) && r.at >= (from || 0)).sort((a, b) => a.at - b.at).slice(-DX.revN);
  const xs = r3(T.reduce((s, r) => s + r.sc.xr, 0)), bs = r3(T.reduce((s, r) => s + r.sc[bkOf(r, 'lb')], 0));
  return { n: T.length, xs, bs, off: T.length >= DX.revN && xs < bs };
}
export const dxBase = (cfg, now = Date.now()) => (dhLive(cfg, now) ? 'hr' : 'cr');
// 🔁 점검 (회의마다 · 바뀌면 { say } 한 번)
export function dxTick(cfg, now = Date.now()) {
  const mode = dxMode(cfg); if (mode === 'off') return null;
  const st = dxState(), ph = dxPhase(st, now);
  if (ph === 'rest') return null;
  if (st.ph === 'rest') { save(DX.st, { ...st, ph: 'shadow', from: st.until }); return null; } // 3일 지남 → 그 뒤 쌍만
  if (ph === 'shadow') {
    if (mode !== 'auto') return null;
    const base = dxBase(cfg, now), g = dxStats(dhLog(), { from: st.from || 0, base });
    if (!dxPass(g)) return null;
    if (!refOk('dainMix', () => ({ rows: dhLog().filter(r => r?.sc && fin(r.sc.xr) && fin(r.sc[base]) && r.at >= (st.from || 0)).map(r => ({ m: r.m, at: r.at, v: r.sc.xr - r.sc[base] })) }), { ko: '📝 다인 코드+하이쿠', now })) return null;
    save(DX.st, { ...dxState(), ph: 'live', at: now, b: base, g: { n: g.n, x: g.x, b: g.b, w: g.winPct, t: g.t } });
    return { ph: 'live', say: `🤝 다인 코드+하이쿠 같이 쓰기 실전 (${g.n}쌍 · 같이 ${pc(g.x)} vs 지금 ${pc(g.b)} · 다른 쌍 ${g.winPct}% 이김 · t ${g.t})` };
  }
  if (mode !== 'auto') return null;
  const rv = dxRevert(dhLog(), st.at || 0);
  if (!rv.off) return null;
  save(DX.st, { ...dxState(), ph: 'rest', until: now + DX.offDays * 86400e3, offAt: now, rv });
  return { ph: 'rest', say: `↩ 다인 코드+하이쿠 최근 ${rv.n}번 합 ${pc(rv.xs)} < 예전 계획 그림자 ${pc(rv.bs)} → ${DX.offDays}일 예전 계획으로` };
}

// ── 5) 화면 (다인 줄 · 📋 · 서버 조각) ─────────────────────────────────────
export function dxSlim(cfg, now = Date.now()) {
  const st = dxState(), ph = dxPhase(st, now), g = dxStats(dhLog(), { from: ph === 'live' ? 0 : st.from || 0, base: ph === 'live' ? 'lb' : dxBase(cfg, now) });
  return { p: ph, n: g.n, x: g.x, b: g.b, w: g.winPct, sim: g.sim, re: g.re, c: Math.round(dxCostToday(now, st)), ...(ph === 'rest' && fin(st.until) ? { u: st.until } : {}) };
}
const numOr = (v, d = null) => (v != null && fin(+v) ? +v : d);
export const dxIn = M => (M && typeof M === 'object' && ['shadow', 'live', 'rest'].includes(M.p) ? { p: M.p, n: numOr(M.n, 0), x: numOr(M.x), b: numOr(M.b), w: numOr(M.w), sim: numOr(M.sim, 0), re: numOr(M.re, 0), c: numOr(M.c, 0), ...(numOr(M.u) != null ? { u: +M.u } : {}) } : null);
export function dxLine(cfg, now = Date.now(), sv = null) {
  const mode = dxMode(cfg);
  if (mode === 'off') return dhMode(cfg) === 'off' || dhMode(cfg) === 'ai' ? '🤝 코드+하이쿠 같이: ⚙ 다인 Haiku 계획이 꺼져 안 씀' : '🤝 코드+하이쿠 같이: ⚙ 끔';
  const S = (sv && dxIn(sv)) || dxSlim(cfg, now);
  const tag = S.p === 'live' && mode === 'auto' ? '🟢 실전' : S.p === 'rest' ? `↩ 쉼${S.u ? ` ~${md(S.u)}` : ''}` : mode === 'shadow' ? '⚙ 그림자만' : '그림자';
  return `🤝 코드+하이쿠 같이: ${tag} ${S.n}/${DX.minPairs} · 평균 ${pc(S.x)} vs 지금 ${pc(S.b)} · 이긴 ${S.w ?? '—'}% · 비슷 ${S.sim} / 다시 정리 ${S.re} · 오늘 ₩${(S.c || 0).toLocaleString()}`;
}
export const dxHtml = (cfg, now = Date.now(), sv = null) => { try { return `<p class="note dainmix">${esc(dxLine(cfg, now, sv))}</p>`; } catch { return ''; } };
